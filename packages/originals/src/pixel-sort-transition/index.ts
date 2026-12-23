import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, type Texture } from "@outcraft/gl";
import { makeCanvas } from "../_shared/canvas";
import { imageList, trackProgress } from "../_shared/series";

const schema = {
  images: p.text("", { label: "Images", group: "Content", maxLength: 4000, description: "Comma-separated image URLs, up to 8. Empty uses the built-in series." }),
  drive: p.select("auto", ["auto", "click", "scroll"] as const, { label: "Drive", group: "Motion", description: "auto: a slideshow. click: waits for a click. scroll: scrubs through a pinned track." }),
  hold: p.number(2.2, { min: 0.5, max: 12, step: 0.1, unit: "s", label: "Hold", group: "Motion" }),
  duration: p.number(2.8, { min: 0.8, max: 8, step: 0.1, unit: "s", label: "Transition", group: "Motion" }),
  front: p.select("drift", ["drift", "sweep", "center", "together"] as const, { label: "Front", group: "Sort", description: "The order in which columns let go." }),
  stagger: p.number(0.5, { min: 0, max: 0.85, step: 0.01, label: "Stagger", group: "Sort", description: "How far apart the first and last column start." }),
  linger: p.number(0.12, { min: 0, max: 0.6, step: 0.01, label: "Linger", group: "Sort", description: "How long the picture rests as pure sorted light in the middle." }),
  direction: p.select("up", ["up", "down", "left", "right"] as const, { label: "Light rises", group: "Sort", description: "Where the brightest pixels gather." }),
  trail: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Trails", group: "Look", description: "Moving pixels stretch into streaks." }),
  grain: p.number(1, { min: 0.5, max: 3, step: 0.1, label: "Pixel size", group: "Look" }),
  glow: p.number(0.35, { min: 0, max: 1, step: 0.01, label: "Glow", group: "Look", description: "Pixels in flight burn a little brighter." }),
  background: p.color("#08080a", { label: "Background", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

/** When each column starts, and its own 0..1 progress. Shared by the pixels and the still picture behind them. */
const FRONT = /* glsl */ `
uniform float uT, uStagger, uFront, uSeed;
float noise1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash11(i + uSeed), hash11(i + 1.0 + uSeed), f); }
float progress(float lane, float index) {
  float d;
  if (uFront < 0.5) d = noise1(lane * 4.0) * 0.62 + noise1(lane * 19.0 + 40.0) * 0.26 + hash11(index + uSeed) * 0.12;
  else if (uFront < 1.5) d = lane * 0.86 + hash11(index + uSeed) * 0.14;
  else if (uFront < 2.5) d = abs(lane - 0.5) * 1.75 + hash11(index + uSeed) * 0.12;
  else d = 0.0;
  return clamp((uT - d * uStagger) / (1.0 - uStagger), 0.0, 1.0);
}`;

const PIXEL_VERTEX = /* glsl */ `#version 300 es
precision highp float; precision highp int;
layout(location = 0) in vec2 position;
${HASH}${FRONT}
uniform sampler2D uA, uB; uniform vec2 uGrid; uniform float uTrail, uLinger, uAxis, uFlip, uGlow;
out vec3 vCol; out float vA; out vec2 vP;
float ease(float x) { return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) * 0.5; }
float place(float q, float a, float slot, float b, float own) {
  float m = 0.5 - uLinger * 0.5;
  // Each pixel leaves and lands on its own curve, but all of them start at 0 and finish at 1 together.
  return q < 0.5 ? mix(a, slot, ease(pow(min(q / m, 1.0), own))) : mix(slot, b, ease(1.0 - pow(1.0 - clamp((q - 1.0 + m) / m, 0.0, 1.0), own)));
}
void main() {
  int across = int(uGrid.x), lane = gl_InstanceID % across, rank = gl_InstanceID / across;
  float u = (float(lane) + 0.5) / uGrid.x, q = progress(u, float(lane));
  if (q <= 0.0 || q >= 1.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
  vec4 a = texelFetch(uA, ivec2(lane, rank), 0), b = texelFetch(uB, ivec2(lane, rank), 0);
  float slot = (float(rank) + 0.5) / uGrid.y;
  if (uFlip > 0.5) slot = 1.0 - slot;
  float own = 0.75 + 0.7 * hash12(vec2(lane, rank));
  float y = place(q, a.w, slot, b.w, own), y0 = place(max(q - 0.018, 0.0), a.w, slot, b.w, own);
  float cell = 1.0 / uGrid.y, v = y - y0;
  float len = cell * 1.25 + abs(v) * uTrail * 1.6;
  vec2 at = vec2(u + (position.x - 0.5) * 1.04 / uGrid.x, y - v * uTrail * 0.8 + (position.y - 0.5) * len);
  // Same rank, same brightness: the hand-over between pictures happens where their light already matches.
  vCol = mix(a.rgb, b.rgb, smoothstep(0.38, 0.62, q));
  float hot = uGlow * min(abs(v) * 26.0, 1.0);
  vCol += vCol * (1.0 - vCol) * hot * 1.6;   // lifts the middle, never clips to white
  vA = mix(1.0, 0.55, min(abs(v) * 30.0, 1.0) * uTrail);
  vP = position;
  if (uAxis > 0.5) at = vec2(at.y, at.x);
  gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0);
}`;
const PIXEL_FRAGMENT = `${HEADER}
in vec3 vCol; in float vA; in vec2 vP; out vec4 o;
void main() { o = vec4(vCol, 1.0) * vA; }`;

const STILL = `${HEADER}${HASH}${FRONT}
in vec2 vUv; out vec4 o;
uniform sampler2D uTa, uTb; uniform vec3 uBg; uniform vec2 uAspects; uniform float uStage, uAxis, uLanes;
vec2 cover(vec2 uv, float ta) { return (uv - 0.5) * (uStage > ta ? vec2(1.0, ta / uStage) : vec2(uStage / ta, 1.0)) + 0.5; }
void main() {
  float x = uAxis > 0.5 ? vUv.y : vUv.x, i = floor(x * uLanes), q = progress((i + 0.5) / uLanes, i);
  vec3 a = texture(uTa, cover(vUv, uAspects.x)).rgb, b = texture(uTb, cover(vUv, uAspects.y)).rgb;
  // The picture's own soft colour stays as a bed under the moving pixels, so nothing falls through to black.
  vec3 bed = mix(textureLod(uTa, cover(vUv, uAspects.x), 6.5).rgb, textureLod(uTb, cover(vUv, uAspects.y), 6.5).rgb, smoothstep(0.3, 0.7, q));
  bed = mix(uBg, bed, 0.72);
  vec3 col = q <= 0.0 ? a : q >= 1.0 ? b : bed;
  o = vec4(col + (hash12(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

const FRONTS = { drift: 0, sweep: 1, center: 2, together: 3 } as const;

interface Picture { tex: Texture; sorted: Texture; img: HTMLImageElement | null; aspect: number; key: string }

export const pixelSortTransition = defineOriginal({
  slug: "pixel-sort-transition",
  name: "Pixel Sort Transition",
  tagline: "One picture comes apart into sorted light, and the same pixels build the next.",
  description:
    "Nothing fades. Every column of the picture lets go, its pixels sort themselves by brightness into a clean ramp of light, and then the same pixels travel on to build the next picture, each one landing where that picture needs its brightness. Hundreds of thousands of pixels move on their own curves, the sort is exact, and the whole thing can be scrubbed backwards by scrolling.",
  medium: "WebGL2 · exact per-column sort · rank-matched pixel transport · instancing",
  version: "2.0.0",
  tags: {
    mood: ["experimental", "bold", "cinematic", "music"],
    capability: ["image", "transition", "particles", "gallery"],
    interaction: ["ambient", "click", "scroll"],
    use: ["portfolio slideshow", "music release", "fashion lookbook", "art direction", "hero carousel"],
  },
  cost: "medium",
  schema,
  presets: {
    aurora: {},
    sweep: { front: "sweep", stagger: 0.7, linger: 0, duration: 3.4 },
    "light table": { linger: 0.45, duration: 5, stagger: 0.25, trail: 0.2 },
    sideways: { direction: "right", front: "center", stagger: 0.6 },
    mosaic: { grain: 3, trail: 0, glow: 0, front: "together", duration: 2.2 },
  },
  reducedMotion: "static",
  fallback: "linear-gradient(0deg, #2a0a18, #c2314f 45%, #ffb3c4)",
  guidance: {
    summary: "A slideshow where each picture's own pixels sort into light and rebuild the next picture.",
    use: ["Portfolio and lookbook slideshows", "Music and fashion heroes", "Pinned scroll sections between two strong pictures"],
    avoid: ["Fast UI transitions (it is a show piece, 2–4 seconds)", "Pictures that carry text"],
    notes: [
      "Pairs with different brightness travel furthest; similar pictures morph almost in place.",
      "drive: scroll needs a tall wrapper with data-oc-track around a sticky stage.",
      "Click advances in every drive except scroll. outcraft:change fires on the host with { index }.",
      "Images must be CORS-enabled, because their pixels are read. Reduced motion cuts between pictures.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl, host = ctx.element;
    let params: Params = initial;
    const pixels = gl.program(PIXEL_VERTEX, PIXEL_FRAGMENT), still = gl.program(FULLSCREEN_VERTEX, STILL);
    const quad = gl.geometry([{ location: 0, data: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), size: 2 }], 4, raw.TRIANGLE_STRIP);
    let pictures: Picture[] = [], listKey: string | null = null, disposed = false;
    let width = 1, height = 1, lanes = 1, ranks = 1, current = 0, t = 0, moving = false, rest = 0, presses = -1, seed = 1;

    function load() {
      if (params.images === listKey) return;
      listKey = params.images;
      for (const q of pictures) { q.tex.dispose(); q.sorted.dispose(); }
      current = 0; t = 0; moving = false; rest = 0;
      pictures = imageList(params.images).map(src => {
        const pic: Picture = { tex: gl.texture({ flipY: true, mipmaps: true }), sorted: gl.texture({ float: true, filter: "nearest" }), img: null, aspect: 1.6, key: "" };
        pic.tex.upload(new Uint8Array([20, 20, 24, 255]), 1, 1);
        ctx.loadImage(src).then(img => {
          if (disposed || !pictures.includes(pic)) return;
          pic.img = img; pic.aspect = img.naturalWidth / Math.max(1, img.naturalHeight); pic.tex.upload(img); ctx.invalidate();
        }).catch(() => {
          // A picture that won't load drops out of the show instead of stopping it.
          const at = pictures.indexOf(pic);
          if (disposed || at < 0 || pictures.length < 2) return;
          pictures.splice(at, 1); pic.tex.dispose(); pic.sorted.dispose();
          if (at < current) current--;
          current %= pictures.length; t = 0; moving = false; ctx.invalidate();
        });
        return pic;
      });
    }
    load();

    const vertical = () => params.direction === "up" || params.direction === "down";
    /** Sort every lane of a picture by brightness: rank → colour and where that pixel came from. */
    function prepare(pic: Picture): boolean {
      if (!pic.img) return false;
      const v = vertical(), key = `${lanes}x${ranks}${v}`;
      if (pic.key === key) return true;
      const W = v ? lanes : ranks, H = v ? ranks : lanes;
      const { ctx: c } = makeCanvas(W, H);
      const s = Math.max(width / pic.img.naturalWidth, height / pic.img.naturalHeight), dw = (pic.img.naturalWidth * s * W) / width, dh = (pic.img.naturalHeight * s * H) / height;
      c.imageSmoothingQuality = "high";
      c.drawImage(pic.img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      let px: Uint8ClampedArray;
      try { px = c.getImageData(0, 0, W, H).data; } catch { return false; }
      const out = new Float32Array(lanes * ranks * 4), keys = new Float64Array(ranks);
      for (let l = 0; l < lanes; l++) {
        for (let r = 0; r < ranks; r++) {
          // Canvas rows run down, UV runs up.
          const i = (v ? (H - 1 - r) * W + l : (H - 1 - l) * W + r) * 4;
          keys[r] = Math.round((px[i]! * 0.299 + px[i + 1]! * 0.587 + px[i + 2]! * 0.114) * 64) * 4096 + r;
        }
        keys.sort();
        for (let r = 0; r < ranks; r++) {
          const from = keys[r]! % 4096, i = (v ? (H - 1 - from) * W + l : (H - 1 - l) * W + from) * 4, k = (r * lanes + l) * 4;
          out[k] = px[i]! / 255; out[k + 1] = px[i + 1]! / 255; out[k + 2] = px[i + 2]! / 255; out[k + 3] = (from + 0.5) / ranks;
        }
      }
      pic.sorted.upload(out, lanes, ranks);
      pic.key = key;
      return true;
    }
    function layout() {
      const base = { low: 300, medium: 520, high: 760 }[ctx.quality] / params.grain, a = width / height;
      const w = Math.round(a >= 1 ? base : base * a), h = Math.round(a >= 1 ? base / a : base);
      [lanes, ranks] = vertical() ? [Math.max(8, w), Math.max(8, h)] : [Math.max(8, h), Math.max(8, w)];
    }
    const announce = () => host.dispatchEvent(new CustomEvent("outcraft:change", { bubbles: true, detail: { index: current } }));
    const grid = new Float32Array(2), aspects = new Float32Array(2);

    return {
      resize(w, h) { width = w; height = h; layout(); },
      update(next) { params = next; load(); layout(); },
      frame(frame) {
        const n = pictures.length;
        if (!n) return;
        const dt = Math.min(frame.delta, 1 / 30);
        let from = current % n, to = (current + 1) % n;
        const clicked = presses >= 0 && frame.pointer.presses !== presses && frame.pointer.inside;
        presses = frame.pointer.presses;
        const track = params.drive === "scroll" ? trackProgress(host) : null;
        if (track !== null && n > 1) {
          // Each picture gets a rest at either end of its stretch of track.
          const x = track * (n - 1), i = Math.min(n - 2, Math.floor(x));
          if (i !== current) { current = i; announce(); }
          from = i; to = i + 1; t = Math.max(0, Math.min(1, (x - i - 0.12) / 0.76)); if (ctx.reducedMotion) t = Math.round(t); moving = t > 0 && t < 1; seed = i + 1;
        } else if (n > 1) {
          rest += dt;
          if (!moving && (clicked || (params.drive !== "click" && rest > params.hold))) { moving = true; t = 0; seed = 1 + ((current * 7.31) % 97); }
          else if (moving && clicked) t = Math.max(t, 0.82);
          if (moving) {
            t += dt / params.duration;
            if (t >= 1 || ctx.reducedMotion) { current = to; from = to; to = (to + 1) % n; t = 0; moving = false; rest = 0; announce(); }
          }
        }
        const a = pictures[from]!, b = pictures[to]!;
        // Sorting is the only heavy step; doing it during the rest keeps the transition itself smooth.
        const ready = prepare(a) && prepare(b);
        if (!ready && track === null) t = 0;
        const shared = { uT: ready ? t : t > 0.5 ? 1 : 0, uStagger: params.front === "together" ? 0 : params.stagger, uFront: FRONTS[params.front], uSeed: seed, uAxis: vertical() ? 0 : 1 };
        aspects[0] = a.aspect; aspects[1] = b.aspect; grid[0] = lanes; grid[1] = ranks;
        ctx.output();
        still.use().uniforms({ ...shared, uTa: a.tex, uTb: b.tex, uBg: rgb(params.background), uAspects: aspects, uStage: width / height, uLanes: lanes });
        gl.fullscreen();
        if (!ready || t <= 0 || t >= 1) return;
        raw.enable(raw.BLEND); raw.blendFunc(raw.ONE, raw.ONE_MINUS_SRC_ALPHA);
        pixels.use().uniforms({ ...shared, uA: a.sorted, uB: b.sorted, uGrid: grid, uTrail: params.trail, uLinger: params.linger, uFlip: params.direction === "down" || params.direction === "left" ? 1 : 0, uGlow: params.glow });
        quad.instances = lanes * ranks;
        quad.draw();
        raw.disable(raw.BLEND);
      },
      dispose() { disposed = true; },
    };
  },
});
