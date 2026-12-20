import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER } from "@outcraft/gl";
import { poster } from "../_shared/posters";
import { FIT, subject } from "../_shared/subject";

const schema = {
  image: p.image("", { label: "Image", group: "Subject", description: "What the dots resolve into. Leave empty for the built-in product shot." }),
  title: p.text("Ship faster", { label: "Product title", group: "Subject", maxLength: 40, description: "Headline inside the built-in product shot." }),
  fit: p.select("cover", ["cover", "contain"] as const, { label: "Fit", group: "Subject" }),
  trigger: p.select("visible", ["visible", "loop", "scroll", "hover"] as const, { label: "Trigger", group: "Reveal", description: "visible: once, when it scrolls into view. loop: resolve, hold, dissolve. scroll: tied to page scroll. hover: resolves while hovered." }),
  duration: p.number(2.6, { min: 0.6, max: 8, step: 0.1, unit: "s", label: "Duration", group: "Reveal" }),
  order: p.select("center", ["center", "top", "left", "scatter"] as const, { label: "Order", group: "Reveal", description: "Where the image sharpens first." }),
  spread: p.number(0.55, { min: 0, max: 1.5, step: 0.01, label: "Wave width", group: "Reveal", description: "0 sharpens everywhere at once; higher values roll a wave across." }),
  cell: p.number(36, { min: 8, max: 96, step: 1, unit: "px", label: "Largest dot", group: "Dots" }),
  dot: p.color("#4d7cff", { label: "Phosphor", group: "Dots", description: "Colour of the dots before the real colour comes through." }),
  glow: p.number(0.8, { min: 0, max: 2, step: 0.01, label: "Glow", group: "Dots" }),
  background: p.color("#05060a", { label: "Background", group: "Dots" }),
  lens: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Cursor lens", group: "Interaction", description: "After the reveal, the cursor turns nearby pixels back into dots." }),
};
type Params = ParamsOf<typeof schema>;

const FRAGMENT = `${HEADER}${HASH}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uTex;
uniform vec2 uRes, uPointer;
uniform float uProgress, uSpread, uOrder, uMaxCell, uLevels, uGlow, uLens, uPointerOn, uTexAspect, uContain, uTexW;
uniform vec3 uDot, uBg;

float orderAt(vec2 uv) {
  vec2 a = vec2(uRes.x / uRes.y, 1.0);
  if (uOrder < 0.5) return clamp(length((uv - 0.5) * a) / (0.5 * length(a)), 0.0, 1.0);
  if (uOrder < 1.5) return 1.0 - uv.y;
  if (uOrder < 2.5) return uv.x;
  return hash12(floor(uv * uRes / uMaxCell));
}

vec3 source(vec2 px, float lod) {
  vec2 t = fitUv(px / uRes, uRes.x / uRes.y, uTexAspect, uContain);
  return textureLod(uTex, t, lod).rgb * inside01(t) + uBg * (1.0 - inside01(t));
}

vec3 layer(vec2 px, float cell, float local) {
  if (cell <= 1.01) return source(px, 0.0);
  vec2 id = floor(px / cell);
  vec2 center = (id + 0.5) * cell;
  float lod = log2(max(1.0, cell * uTexW / uRes.x));
  vec3 c = source(center, lod);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float d = length(px - center) / cell;
  // Dots swell toward full tiles as they shrink, so the last levels merge into a solid image.
  float grow = clamp(1.0 - log2(cell) / uLevels, 0.0, 1.0);
  float r = mix(0.12, 0.48, sqrt(lum)) + grow * grow * 0.3;
  float aa = 1.5 / cell;
  float disc = 1.0 - smoothstep(r - aa, r + aa, d);
  float halo = exp(-d * d * 7.0) * lum * uGlow * (1.0 - grow);
  vec3 tint = mix(uDot * (0.35 + 1.25 * lum), c, smoothstep(0.25, 0.85, local));
  return mix(uBg, tint, disc) + tint * halo * 0.55;
}

void main() {
  vec2 px = vUv * uRes;
  float local = clamp(uProgress * (1.0 + uSpread) - uSpread * orderAt(vUv), 0.0, 1.0);
  local = local * local * (3.0 - 2.0 * local);
  // The cursor lens pulls nearby pixels back toward dots once the image has resolved.
  float lens = uLens * uPointerOn * exp(-pow(length((vUv - uPointer) * vec2(uRes.x / uRes.y, 1.0)) / 0.16, 2.0));
  local *= 1.0 - lens * 0.75;
  float lvl = (1.0 - local) * uLevels;
  float l0 = floor(lvl), f = smoothstep(0.15, 0.85, fract(lvl));
  vec3 col = mix(layer(px, exp2(l0), local), layer(px, exp2(min(l0 + 1.0, uLevels)), local), f);
  // A faint scan band rides the wave front.
  float front = exp(-pow((uProgress * (1.0 + uSpread) - uSpread * orderAt(vUv) - 0.5) * 6.0, 2.0)) * (1.0 - local) * step(0.001, uProgress) * step(uProgress, 0.999);
  col += uDot * front * 0.12 * uGlow;
  o = vec4(col + (hash12(px + fract(uProgress) * 91.0) - 0.5) / 255.0, 1.0);
}`;

const ORDERS = { center: 0, top: 1, left: 2, scatter: 3 } as const;

export const dotMatrixReveal = defineOriginal({
  slug: "dot-matrix-reveal",
  name: "Dot Matrix Reveal",
  tagline: "A grid of glowing dots that sharpens into the real thing.",
  description:
    "The subject starts as a phosphor dot matrix and resolves level by level: every dot splits into four, swells, takes on true colour and finally merges into the full-resolution image, rolling across the frame as a wave. After the reveal, the cursor becomes a lens that turns nearby pixels back into dots.",
  medium: "WebGL2 · mip-mapped cell sampling · progressive subdivision",
  version: "1.0.0",
  tags: {
    mood: ["technical", "cinematic", "retro-future", "premium"],
    capability: ["image", "reveal", "shader"],
    interaction: ["scroll", "hover", "cursor", "ambient"],
    use: ["product hero", "launch reveal", "screenshot showcase", "section intro", "loading state"],
  },
  cost: "low",
  schema,
  presets: {
    phosphor: {},
    terminal: { dot: "#3dff8a", background: "#020805", order: "top", cell: 28 },
    amber: { dot: "#ffae42", background: "#0a0602", order: "scatter", spread: 0.9 },
    paper: { dot: "#101010", background: "#f4f2ee", glow: 0.2, order: "left" },
    "scroll story": { trigger: "scroll", spread: 1.1, cell: 48 },
  },
  reducedMotion: "static",
  fallback: "radial-gradient(circle at 50% 50%, #4d7cff 0 1.5px, transparent 2px) 0 0 / 18px 18px, #05060a",
  guidance: {
    summary: "Reveals a product shot or image from a glowing dot matrix, wave by wave.",
    use: ["Revealing a product screenshot in a hero", "Launch pages that build anticipation", "Section intros tied to scroll", "Image cards that resolve on hover"],
    avoid: ["Images with fine text the user must read during the animation", "Pages with many simultaneous reveals (one per viewport)"],
    notes: [
      "Pass your product screenshot as image; it is mip-mapped so large images stay smooth.",
      "trigger: scroll ties progress to the element's travel through the viewport, so it rewinds when you scroll back.",
      "Reduced motion shows the resolved image immediately.",
      "Keep a real <img> with alt text in the page if the image carries meaning; the canvas is decorative.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const subj = subject(ctx);
    const res = new Float32Array(2), ptr = new Float32Array(2);
    let width = 1, height = 1, progress = ctx.reducedMotion ? 1 : 0, clock = 0, seen = false;
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) seen = true; }, { threshold: 0.35 }) : null;
    io?.observe(ctx.element);
    if (!io) seen = true;

    const sync = () => subj.sync(params.image, params.title, () => poster("product", 1600, 1000, { text: params.title, seed: 0 }));
    sync();

    return {
      resize(w, h) { width = w; height = h; },
      update(next, changed) {
        params = next;
        if (changed.includes("image") || changed.includes("title")) sync();
        if (changed.includes("trigger")) { progress = 0; clock = 0; }
      },
      frame(frame) {
        const dt = frame.delta;
        const ease = (target: number, speed: number) => { progress += (target - progress) * (1 - Math.exp(-dt * speed)); };
        if (ctx.reducedMotion && params.trigger !== "scroll") progress = 1;
        else if (params.trigger === "visible") { if (seen) progress = Math.min(1, progress + dt / params.duration); }
        else if (params.trigger === "loop") {
          clock = (clock + dt) % (params.duration * 2 + 3);
          const t = clock / params.duration;
          progress = t < 1 ? t : t < 1 + 2 / params.duration ? 1 : Math.max(0, 1 - (t - 1 - 2 / params.duration));
        } else if (params.trigger === "scroll") {
          const r = ctx.element.getBoundingClientRect(), vh = window.innerHeight || 1;
          ease(Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.9))), 10);
        } else ease(frame.pointer.inside ? 1 : 0, 3 / params.duration * 2);

        res[0] = width; res[1] = height;
        ptr[0] = frame.pointer.x; ptr[1] = frame.pointer.y;
        const lensOn = frame.pointer.inside && progress > 0.98 && params.trigger !== "hover" ? 1 : 0;
        ctx.output();
        program.use().uniforms({
          uTex: subj.texture, uRes: res, uPointer: ptr, uProgress: progress,
          uSpread: params.spread, uOrder: ORDERS[params.order], uMaxCell: params.cell * frame.dpr,
          uLevels: Math.log2(params.cell * frame.dpr), uGlow: params.glow, uLens: params.lens, uPointerOn: lensOn,
          uTexAspect: subj.aspect, uContain: params.fit === "contain" ? 1 : 0, uTexW: subj.texture.width,
          uDot: rgb(params.dot), uBg: rgb(params.background),
        });
        gl.fullscreen();
        // Keep animating while the reveal runs or the lens is live.
        if (progress < 1 || lensOn || params.trigger !== "visible") ctx.invalidate();
      },
      dispose() { io?.disconnect(); },
    };
  },
});
