import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER } from "@outcraft/gl";
import { FIT } from "../_shared/subject";
import { assetUrl } from "../_shared/assets";
import { isVideo, videoSource, type VideoSource } from "../_shared/video";

const SLUG = "dot-matrix-reveal";

const schema = {
  image: p.image("", { label: "Image or video", group: "Subject", description: "What the dots resolve into: an image, or a muted looping video (.mp4, .webm). Leave empty for the built-in pendant render." }),
  fit: p.select("cover", ["cover", "contain"] as const, { label: "Fit", group: "Subject" }),
  trigger: p.select("visible", ["visible", "loop", "scroll", "hover"] as const, { label: "Trigger", group: "Reveal", description: "visible: once, when it scrolls into view. loop: resolve, hold, dissolve. scroll: tied to page scroll. hover: resolves while hovered." }),
  duration: p.number(3.2, { min: 0.8, max: 10, step: 0.1, unit: "s", label: "Duration", group: "Reveal" }),
  order: p.select("center", ["center", "top", "bottom", "left", "scatter"] as const, { label: "Order", group: "Reveal", description: "Where the image resolves first." }),
  spread: p.number(0.5, { min: 0, max: 1.5, step: 0.01, label: "Wave width", group: "Reveal", description: "0 resolves everywhere at once; higher values roll a wave across." }),
  finish: p.select("image", ["image", "dots"] as const, { label: "Finish", group: "Reveal", description: "image: the LED wall melts into the full-resolution picture. dots: it stays a crisp LED wall." }),
  cell: p.number(7, { min: 3, max: 40, step: 0.5, unit: "px", label: "Dot pitch", group: "Dots" }),
  dot: p.color("#c9b8ff", { label: "Phosphor", group: "Dots", description: "Colour of the first sparks and the glow before true colour comes through." }),
  glow: p.number(0.9, { min: 0, max: 2, step: 0.01, label: "Bloom", group: "Dots" }),
  sparkle: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Sparkle", group: "Dots", description: "Twinkling dots before the reveal starts." }),
  background: p.color("#030305", { label: "Background", group: "Dots" }),
  lens: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Cursor lens", group: "Interaction", description: "After the reveal, the cursor turns nearby pixels back into dots." }),
};
type Params = ParamsOf<typeof schema>;

const FRAGMENT = `${HEADER}${HASH}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uTex;
uniform vec2 uRes, uPointer;
uniform float uProgress, uSpread, uOrder, uPitch, uGlow, uLens, uPointerOn, uTexAspect, uContain, uTexW, uTime, uFinish, uSparkle, uLight, uReady;
uniform vec3 uDot, uBg;

float orderAt(vec2 uv) {
  vec2 a = vec2(uRes.x / uRes.y, 1.0);
  if (uOrder < 0.5) return clamp(length((uv - 0.5) * a) / (0.5 * length(a)), 0.0, 1.0);
  if (uOrder < 1.5) return 1.0 - uv.y;
  if (uOrder < 2.5) return uv.y;
  if (uOrder < 3.5) return uv.x;
  return hash12(floor(uv * uRes / (uPitch * 6.0)));
}
vec3 src(vec2 uv, float lod) {
  vec2 t = fitUv(uv, uRes.x / uRes.y, uTexAspect, uContain);
  float k = inside01(t) * uReady;
  return textureLod(uTex, t, lod).rgb * k + uBg * (1.0 - k);
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

void main() {
  vec2 px = vUv * uRes;
  float local = clamp(uProgress * (1.0 + uSpread) - uSpread * orderAt(vUv), 0.0, 1.0);
  float lens = uLens * uPointerOn * exp(-pow(length((vUv - uPointer) * vec2(uRes.x / uRes.y, 1.0)) / 0.15, 2.0));
  local = min(local, 1.0 - lens * 0.55);

  // The reveal in stages: sparks, a blurred glow mass, a crisp LED wall, then the picture.
  float mass = smoothstep(0.04, 0.42, local);
  float sharp = smoothstep(0.3, 0.8, local);
  float merge = uFinish * smoothstep(0.8, 1.0, local);

  vec2 id = floor(px / uPitch);
  vec2 centre = (id + 0.5) * uPitch;
  vec2 cuv = centre / uRes;
  float cellLod = log2(max(1.0, uPitch * uTexW / uRes.x));
  float lod = mix(cellLod + 4.5, cellLod, sharp);
  vec3 c = src(cuv, lod);
  float lum = luma(c);
  float ink = uLight > 0.5 ? 1.0 - lum : lum; // on light backgrounds, dots carry the dark

  float d = length(px - centre) / uPitch;
  float aa = 1.2 / uPitch;
  float r = mix(0.06, 0.47, sqrt(clamp(ink * 1.15, 0.0, 1.0))) * mix(0.55, 1.0, mass) + merge * 0.32;
  float disc = 1.0 - smoothstep(r - aa, r + aa, d);
  float core = exp(-d * d * 18.0);
  vec3 boosted = c * (1.0 + 0.35 * (1.0 - sharp)) + 0.03;
  vec3 tint = mix(uDot * (0.25 + ink), boosted, smoothstep(0.15, 0.7, local));
  vec3 dotCol = uLight > 0.5 ? mix(uBg, c * 0.85, disc) : uBg + tint * (disc * (0.75 + 0.35 * core)) * mass;

  // Sparks: a few cells twinkle before (and while) the mass arrives.
  float h = hash12(id), tw = 0.5 + 0.5 * sin(uTime * (2.0 + h * 5.0) + h * 40.0);
  float spark = step(1.0 - 0.07 * uSparkle, h) * pow(tw, 6.0) * (1.0 - smoothstep(0.2, 0.55, local));
  float sd = 1.0 - smoothstep(0.12, 0.22, d);
  dotCol += uDot * spark * sd * 1.4;

  // Bloom: the blurred picture glowing behind the dots, strongest mid-reveal.
  vec3 bloom = src(vUv, cellLod + 3.5) * uGlow * mass * (1.0 - merge) * (0.35 + 0.4 * (1.0 - sharp));
  vec3 col = dotCol + (uLight > 0.5 ? vec3(0.0) : bloom * 0.45);

  // Finish: dots melt into the full-resolution image.
  vec3 full = src(vUv, 0.0);
  col = mix(col, full, smoothstep(0.35, 1.0, merge));
  o = vec4(col + (hash12(px + fract(uTime) * 91.0) - 0.5) / 255.0, 1.0);
}`;

const ORDERS = { center: 0, top: 1, bottom: 2, left: 3, scatter: 4 } as const;
const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const dotMatrixReveal = defineOriginal({
  slug: SLUG,
  name: "Dot Matrix Reveal",
  tagline: "An LED wall of glowing dots that sparks, blooms and resolves into the real thing.",
  description:
    "The frame starts dark, with a few dots twinkling. A soft glow mass gathers where the subject is, then sharpens into a crisp LED wall where each dot takes its size from brightness and its colour from the picture, with bloom behind it, rolling across the frame as a wave. Finally the dots melt into the full-resolution image (or stay a wall, if you prefer). After the reveal, the cursor becomes a lens that turns nearby pixels back into dots. The built-in subject is an original pendant rendered in Blender.",
  medium: "WebGL2 · mip-mapped LED cell sampling · bloom · staged reveal",
  version: "2.0.0",
  tags: {
    mood: ["premium", "cinematic", "technical", "retro-future"],
    capability: ["image", "reveal", "shader"],
    interaction: ["scroll", "hover", "cursor", "ambient"],
    use: ["product hero", "launch reveal", "screenshot showcase", "section intro", "loading state"],
  },
  cost: "low",
  schema,
  presets: {
    phosphor: {},
    "led wall": { finish: "dots", cell: 9, glow: 1.2 },
    "scroll story": { trigger: "scroll", spread: 1.1, order: "bottom" },
    amber: { dot: "#ffae42", order: "scatter", spread: 0.9 },
    paper: { background: "#f4f2ee", glow: 0, sparkle: 0, order: "left", finish: "dots", cell: 6 },
    loop: { trigger: "loop" },
  },
  reducedMotion: "static",
  fallback: "radial-gradient(circle at 50% 50%, #c9b8ff 0 1.2px, transparent 1.6px) 0 0 / 9px 9px, #030305",
  guidance: {
    summary: "Reveals a product shot or image from a glowing LED dot matrix: sparks, bloom, a crisp wall, then the picture.",
    use: ["Revealing a product render in a hero", "Launch pages that build anticipation", "Section intros tied to scroll", "Image cards that resolve on hover"],
    avoid: ["Images with fine text the user must read during the animation", "Many simultaneous reveals (one per viewport)"],
    notes: [
      "Pass your product image; it is mip-mapped so large images stay smooth. Dark backgrounds with a bright subject look best.",
      "trigger: scroll ties progress to the element's travel through the viewport, so it rewinds when you scroll back.",
      "The built-in pendant render loads from the Outcraft site; self-host via globalThis.OUTCRAFT_ASSET_BASE.",
      "Reduced motion shows the resolved image immediately. Keep a real <img> with alt text if the image carries meaning.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const tex = gl.texture({ flipY: true, mipmaps: true });
    tex.upload(new Uint8Array([3, 3, 5, 255]), 1, 1);
    let aspect = 1.6, ready = 0, shown = "", disposed = false;
    let video: VideoSource | null = null;
    const dropVideo = () => { video?.dispose(); video = null; };
    const uploadVideo = () => {
      const v = video?.el;
      if (!v || v.readyState < 2) return;
      tex.upload(v);
      aspect = v.videoWidth / Math.max(1, v.videoHeight);
      ready = 1;
    };
    const res = new Float32Array(2), ptr = new Float32Array(2);
    let width = 1, height = 1, progress = ctx.reducedMotion ? 1 : 0, clock = 0, seen = false;
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) seen = true; }, { threshold: 0.3 }) : null;
    io?.observe(ctx.element);
    if (!io) seen = true;

    const sync = () => {
      const src = params.image || assetUrl(SLUG, "product.webp");
      if (src === shown) return;
      shown = src;
      dropVideo();
      if (isVideo(src)) { video = videoSource(ctx, src, () => { uploadVideo(); ctx.invalidate(); }); return; }
      ctx.loadImage(src).then(img => {
        if (disposed || shown !== src) return;
        tex.upload(img);
        aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        ready = 1;
        ctx.invalidate();
      }).catch(() => {});
    };
    sync();

    return {
      resize(w, h) { width = w; height = h; },
      update(next, changed) {
        params = next;
        if (changed.includes("image")) sync();
        if (changed.includes("trigger")) { progress = 0; clock = 0; }
      },
      frame(frame) {
        const dt = frame.delta;
        if (video && !video.el.paused) uploadVideo();
        const ease = (target: number, speed: number) => { progress += (target - progress) * (1 - Math.exp(-dt * speed)); };
        // Wait for the picture before starting, so the reveal never plays over nothing.
        if (ctx.reducedMotion) progress = 1;
        else if (params.trigger === "visible") { if (seen && ready) progress = Math.min(1, progress + dt / params.duration); }
        else if (params.trigger === "loop") {
          if (ready) clock = (clock + dt) % (params.duration * 2 + 4);
          const t = clock / params.duration, hold = 2.5 / params.duration;
          progress = t < 1 ? t : t < 1 + hold ? 1 : Math.max(0, 1 - (t - 1 - hold) * 1.4);
        } else if (params.trigger === "scroll") {
          const r = ctx.element.getBoundingClientRect(), vh = window.innerHeight || 1;
          ease(Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.9))), 10);
        } else ease(frame.pointer.inside ? 1 : 0, (3 / params.duration) * 2);

        res[0] = width; res[1] = height;
        ptr[0] = frame.pointer.x; ptr[1] = frame.pointer.y;
        const lensOn = frame.pointer.inside && progress > 0.98 && params.trigger !== "hover" ? 1 : 0;
        const bg = rgb(params.background);
        const light = 0.2126 * bg[0]! + 0.7152 * bg[1]! + 0.0722 * bg[2]! > 0.5 ? 1 : 0;
        ctx.output();
        program.use().uniforms({
          uTex: tex, uRes: res, uPointer: ptr, uProgress: smoothstep(0, 1, progress) * 0.15 + progress * 0.85,
          uSpread: params.spread, uOrder: ORDERS[params.order], uPitch: params.cell * frame.dpr, uGlow: params.glow,
          uLens: params.lens, uPointerOn: lensOn, uTexAspect: aspect, uContain: params.fit === "contain" ? 1 : 0, uTexW: tex.width,
          uTime: frame.time, uFinish: params.finish === "image" ? 1 : 0, uSparkle: params.sparkle, uLight: light, uReady: ready,
          uDot: rgb(params.dot), uBg: bg,
        });
        gl.fullscreen();
      },
      dispose() { disposed = true; dropVideo(); io?.disconnect(); },
    };
  },
});
