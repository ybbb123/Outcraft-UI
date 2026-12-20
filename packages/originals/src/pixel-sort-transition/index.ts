import { defineOriginal, p, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, type PingPong } from "@outcraft/gl";
import { poster, type PosterKind } from "../_shared/posters";
import { FIT } from "../_shared/subject";

const schema = {
  images: p.text("", { label: "Images", group: "Content", maxLength: 4000, description: "Comma-separated image URLs to cycle through. Empty uses the built-in series." }),
  interval: p.number(3.5, { min: 1, max: 15, step: 0.5, label: "Hold", group: "Timing", description: "Seconds each image is shown before the next transition." }),
  duration: p.number(1.8, { min: 0.4, max: 5, step: 0.05, label: "Transition", group: "Timing" }),
  direction: p.select("down", ["down", "up", "right", "left"] as const, { label: "Sort direction", group: "Sort" }),
  threshold: p.number(0.25, { min: 0, max: 0.9, step: 0.01, label: "Threshold", group: "Sort", description: "Only pixels brighter than this are sorted; darker pixels hold their place and break the streaks." }),
  passes: p.number(12, { min: 2, max: 64, step: 1, label: "Passes per frame", group: "Sort", description: "Sorting work per frame: more is faster melting and more GPU." }),
  front: p.select("noise", ["noise", "wipe", "center"] as const, { label: "Front", group: "Sort", description: "The shape of the boundary where sorting starts." }),
  fit: p.select("cover", ["cover", "contain"] as const, { label: "Fit", group: "Content" }),
};
type Params = ParamsOf<typeof schema>;

// One odd-even transposition pass: each pixel compares with its partner along the sort axis
// and the pair swaps if out of order, but only inside the active region and above the threshold.
const SORT = `${HEADER}${HASH}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uState; uniform vec2 uTexel, uAxis; uniform float uParity, uFront, uThreshold, uShape, uSeed;
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float activeAt(vec2 uv) {
  float k;
  if (uShape < 0.5) k = dot(uv, abs(uAxis)) + snoise(vec3(uv * 3.0, uSeed)) * 0.18 + snoise(vec3(uv.yx * 18.0, uSeed)) * 0.04;
  else if (uShape < 1.5) k = dot(uv, abs(uAxis));
  else k = length(uv - 0.5) * 1.4;
  return step(k, uFront);
}
void main() {
  vec2 px = floor(vUv / uTexel);
  float pos = dot(px, abs(uAxis));
  float even = mod(pos + uParity, 2.0);
  vec2 dir = abs(uAxis) * (even < 0.5 ? 1.0 : -1.0);
  vec2 partnerUv = vUv + dir * uTexel;
  vec4 self = texture(uState, vUv), other = texture(uState, partnerUv);
  bool inside = partnerUv.x > 0.0 && partnerUv.x < 1.0 && partnerUv.y > 0.0 && partnerUv.y < 1.0;
  float a = lum(self.rgb), b = lum(other.rgb);
  // Spans: runs along the axis that sort independently, so streaks have varied lengths and breaks.
  float across = dot(px, abs(uAxis.yx));
  float th = uThreshold + (hash12(vec2(across, uSeed)) - 0.5) * 0.25;
  float spanA = step(0.0, snoise(vec3(across * 0.07, pos * 0.012, uSeed)));
  float spanB = step(0.0, snoise(vec3(across * 0.07, dot(floor(partnerUv / uTexel), abs(uAxis)) * 0.012, uSeed)));
  bool sortable = inside && spanA == spanB && spanA > 0.5 && activeAt(vUv) > 0.5 && activeAt(partnerUv) > 0.5 && a > th && b > th;
  // 'Lower' slot along the axis keeps the brighter pixel when the axis is positive.
  bool lower = even < 0.5;
  bool swap = sortable && (lower == (uAxis.x + uAxis.y > 0.0) ? a < b : a > b);
  o = swap ? other : self;
}`;

const COMPOSE = `${HEADER}${HASH}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uState, uNext; uniform vec2 uRes; uniform float uMix, uNextAspect, uContain, uCopy;
void main() {
  if (uCopy > 0.5) { vec2 t = fitUv(vUv, uRes.x / uRes.y, uNextAspect, uContain); o = vec4(texture(uNext, t).rgb * inside01(t), 1.0); return; }
  vec3 s = texture(uState, vUv).rgb;
  vec2 t = fitUv(vUv, uRes.x / uRes.y, uNextAspect, uContain);
  vec3 n = texture(uNext, t).rgb * inside01(t);
  // The next image condenses out of the melted streaks, darkest first.
  float l = dot(n, vec3(0.299, 0.587, 0.114));
  float k = smoothstep(l * 0.6, l * 0.6 + 0.4, uMix);
  o = vec4(mix(s, n, k), 1.0);
}`;

const SHOW = `${HEADER}${HASH}
in vec2 vUv; out vec4 o; uniform sampler2D uState; uniform vec2 uRes;
void main() { o = vec4(texture(uState, vUv).rgb + (hash12(vUv * uRes) - 0.5) / 255.0, 1.0); }`;

const SERIES: { kind: PosterKind; text?: string; seed: number }[] = [
  { kind: "landscape", seed: 1 }, { kind: "type", text: "SORT\\nMELT", seed: 3 }, { kind: "art", seed: 7 }, { kind: "portrait", seed: 4 }, { kind: "product", seed: 2 },
];
const AXES: Record<Params["direction"], [number, number]> = { down: [0, -1], up: [0, 1], right: [1, 0], left: [-1, 0] };
const SHAPES = { noise: 0, wipe: 1, center: 2 } as const;

export const pixelSortTransition = defineOriginal({
  slug: "pixel-sort-transition",
  name: "Pixel Sort Transition",
  tagline: "Images melt into sorted streaks of light, then condense into the next.",
  description:
    "A real pixel sort, run on the GPU as odd-even transposition passes. A ragged front sweeps across the image and every bright run of pixels behind it sorts by brightness, so the picture melts into streaks along the chosen direction; the next image then condenses out of the streaks, darkest tones first. Cycles through your images, or a built-in series.",
  medium: "WebGL2 · odd-even transposition sort · threshold spans · crossfade",
  version: "1.0.0",
  tags: {
    mood: ["glitch", "experimental", "bold", "music"],
    capability: ["image", "transition", "shader", "gallery"],
    interaction: ["ambient", "click"],
    use: ["portfolio slideshow", "music release", "fashion lookbook", "art direction", "hero carousel"],
  },
  cost: "medium",
  schema,
  presets: {
    melt: {},
    rain: { direction: "down", threshold: 0.1, front: "wipe", passes: 40 },
    sideways: { direction: "right", front: "noise", threshold: 0.35 },
    bloom: { front: "center", direction: "up", threshold: 0.2 },
    gentle: { passes: 8, duration: 3, threshold: 0.5 },
  },
  reducedMotion: "static",
  fallback: "linear-gradient(180deg, #ffb86b, #ff3d7f 40%, #2a0a3a)",
  guidance: {
    summary: "Transitions between images by pixel-sorting them into streaks and condensing the next image out of them.",
    use: ["Portfolio and lookbook slideshows", "Music and fashion heroes", "Any image carousel that should feel art-directed"],
    avoid: ["Product photos that must stay true to colour", "Fast UI transitions (it is a show piece, about 2 seconds)"],
    notes: ["images: comma-separated, CORS-enabled URLs; 2–8 work best.", "Click advances to the next image.", "Reduced motion: the first image, no transitions."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const sort = gl.program(FULLSCREEN_VERTEX, SORT);
    const compose = gl.program(FULLSCREEN_VERTEX, COMPOSE);
    const show = gl.program(FULLSCREEN_VERTEX, SHOW);
    // Nearest filtering: a sort must move whole pixels, never blend them.
    let state: PingPong | null = null;
    const textures = Array.from({ length: 2 }, () => gl.texture({ flipY: true }));
    const aspects = [1, 1];
    let width = 1, height = 1, current = 0, slot = 0, phaseT = 0, transitioning = false, seed = 0, lastPresses = 0, needCopy = true, key = "";
    const res = new Float32Array(2), texel = new Float32Array(2), axis = new Float32Array(2);
    const sources = () => params.images.split(",").map(s => s.trim()).filter(Boolean);
    const count = () => sources().length || SERIES.length;

    function load(index: number, into: number) {
      const urls = sources();
      const s = SERIES[index % SERIES.length]!;
      const p0 = poster(s.kind, 1200, 900, { seed: s.seed, text: s.text });
      textures[into]!.upload(p0); aspects[into] = 1200 / 900;
      const url = urls[index % Math.max(1, urls.length)];
      if (urls.length && url) ctx.loadImage(url).then(img => { textures[into]!.upload(img); aspects[into] = img.naturalWidth / img.naturalHeight; if (into === slot && !transitioning) needCopy = true; }).catch(() => {});
    }
    function reset() {
      key = params.images;
      current = 0; slot = 0; phaseT = 0; transitioning = false;
      load(0, 0); load(1 % count(), 1);
      needCopy = true;
    }
    reset();

    return {
      resize(w, h) {
        width = w; height = h;
        const sw = Math.max(32, Math.round(w / 2)), sh = Math.max(32, Math.round(h / 2));
        if (!state) state = gl.pingPong(sw, sh, { filter: "nearest" }); else state.resize(sw, sh);
        needCopy = true;
      },
      update(next) { params = next; if (params.images !== key) reset(); },
      frame(frame) {
        if (!state) return;
        const dt = Math.min(frame.delta, 1 / 20);
        const sw = state.read.width, sh = state.read.height;
        res[0] = sw; res[1] = sh; texel[0] = 1 / sw; texel[1] = 1 / sh;
        if (needCopy) {
          gl.pass(compose, state.write, { uState: state.read, uNext: textures[slot]!, uRes: res, uMix: 1, uNextAspect: aspects[slot]!, uContain: params.fit === "contain" ? 1 : 0, uCopy: 1 }, sw, sh);
          state.swap(); needCopy = false;
        }
        if (!ctx.reducedMotion) {
          phaseT += dt;
          const pressed = frame.pointer.presses !== lastPresses;
          lastPresses = frame.pointer.presses;
          if (!transitioning && (phaseT > params.interval || pressed)) { transitioning = true; phaseT = 0; seed = Math.random() * 100; }
          if (transitioning) {
            const t = phaseT / params.duration;
            const ax = AXES[params.direction];
            axis[0] = ax[0]; axis[1] = ax[1];
            const front = Math.min(1.3, t * 1.6) * (params.front === "center" ? 1 : 1.25);
            for (let i = 0; i < params.passes; i++) {
              gl.pass(sort, state.write, { uState: state.read, uTexel: texel, uAxis: axis, uParity: (frame.index * params.passes + i) % 2, uFront: front, uThreshold: params.threshold, uShape: SHAPES[params.front], uSeed: seed }, sw, sh);
              state.swap();
            }
            // Second half: the next image condenses out of the streaks.
            const next = 1 - slot;
            const m = Math.max(0, (t - 0.45) / 0.55);
            if (m > 0) {
              gl.pass(compose, state.write, { uState: state.read, uNext: textures[next]!, uRes: res, uMix: Math.min(1, m), uNextAspect: aspects[next]!, uContain: params.fit === "contain" ? 1 : 0, uCopy: 0 }, sw, sh);
              state.swap();
            }
            if (t >= 1) {
              transitioning = false; phaseT = 0;
              current = (current + 1) % count();
              slot = next; needCopy = true;
              load((current + 1) % count(), 1 - slot);
            }
          }
        }
        res[0] = width; res[1] = height;
        ctx.output();
        show.use().uniforms({ uState: state.read, uRes: res });
        gl.fullscreen();
      },
    };
  },
});
