import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER } from "@outcraft/gl";
import { splitLines } from "../_shared/canvas";
import { assetUrl } from "../_shared/assets";
import { isVideo, videoSource, type VideoSource } from "../_shared/video";

const SLUG = "dot-matrix-reveal";

const schema = {
  image: p.image("", { label: "Image or video", group: "Subject", description: "What the dots resolve into: an image, or a muted looping video (.mp4, .webm). Leave empty for the built-in pendant render." }),
  fit: p.select("cover", ["cover", "contain"] as const, { label: "Fit", group: "Subject" }),
  headline: p.text("A small light\\nfor long days", { label: "Headline", group: "Text", maxLength: 80, description: "Wipes in line by line at the end, as real text. Use \\n for a line break; empty for none." }),
  caption: p.text("It glows when something matters, and keeps quiet when nothing does.", { label: "Caption", group: "Text", maxLength: 160 }),
  trigger: p.select("visible", ["visible", "loop", "scroll", "hover"] as const, { label: "Trigger", group: "Reveal", description: "visible: once, when it scrolls into view. loop: resolve, hold, dissolve. scroll: tied to page scroll. hover: resolves while hovered." }),
  duration: p.number(3.6, { min: 0.8, max: 10, step: 0.1, unit: "s", label: "Duration", group: "Reveal" }),
  order: p.select("bottom", ["bottom", "top", "left", "center", "scatter"] as const, { label: "Fills from", group: "Reveal", description: "Where the first dots light up." }),
  spread: p.number(0.5, { min: 0, max: 1.5, step: 0.01, label: "Ragged edge", group: "Reveal", description: "How uneven and flickering the filling edge is." }),
  pull: p.number(1, { min: 0, max: 1, step: 0.01, label: "Pull back", group: "Reveal", description: "How far the camera starts in close before it eases back." }),
  finish: p.select("image", ["image", "dots"] as const, { label: "Finish", group: "Reveal", description: "image: patches flip from dots to the full-resolution picture. dots: it stays an LED panel." }),
  cell: p.number(6, { min: 3, max: 40, step: 0.5, unit: "px", label: "Dot pitch", group: "Dots" }),
  glow: p.number(1, { min: 0, max: 2, step: 0.01, label: "Bloom", group: "Dots" }),
  dot: p.color("#7a4dff", { label: "Bloom above", group: "Dots" }),
  ember: p.color("#ff4f9a", { label: "Bloom below", group: "Dots" }),
  horizon: p.number(1, { min: 0, max: 1.5, step: 0.01, label: "Horizon glow", group: "Dots", description: "The dotted light that rises from the lower edges at the end. Dark backgrounds only." }),
  background: p.color("#040406", { label: "Background", group: "Dots" }),
  lens: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Cursor lens", group: "Interaction", description: "After the reveal, the cursor turns nearby pixels back into dots." }),
};
type Params = ParamsOf<typeof schema>;

const FRAGMENT = `${HEADER}${HASH}
in vec2 vUv; out vec4 o;
uniform sampler2D uTex;
uniform vec2 uRes, uPointer, uAnchor, uFocus, uSpan;
uniform float uFill, uFlare, uFlip, uRise, uSpread, uOrder, uPitch, uGlow, uLens, uTexAspect, uScale, uTexH, uTime, uLight, uReady;
uniform vec3 uAbove, uBelow, uBg;

// Screen to picture: uFocus of the picture sits at uAnchor of the screen, uScale picture-heights per screen-height.
vec2 place(vec2 uv) { return uFocus + (uv - uAnchor) * vec2(uRes.x / uRes.y, 1.0) / uScale / vec2(uTexAspect, 1.0); }
vec3 src(vec2 uv, float lod) {
  vec2 t = place(uv), e = smoothstep(vec2(0.0), vec2(0.004), t) * smoothstep(vec2(0.0), vec2(0.004), 1.0 - t);
  vec4 c = textureLod(uTex, t, lod);
  return mix(uBg, c.rgb + uBg * (1.0 - c.a), e.x * e.y * uReady);
}
float light(vec3 c) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return uLight > 0.5 ? 1.0 - l : max(l - dot(uBg, vec3(0.333)), 0.0); }
float orderAt(vec2 uv) {
  float y = clamp((uv.y - uSpan.x) / (uSpan.y - uSpan.x), 0.0, 1.0);
  if (uOrder < 0.5) return y;
  if (uOrder < 1.5) return 1.0 - y;
  if (uOrder < 2.5) return uv.x;
  if (uOrder < 3.5) return clamp(length((uv - uAnchor) * vec2(uRes.x / uRes.y, 1.0)) * 1.2, 0.0, 1.0);
  return hash12(floor(uv * uRes / (uPitch * 5.0)));
}
/** One LED: a short upright bar with round ends. */
float bar(vec2 g, vec2 size) {
  vec2 q = abs(fract(g) - 0.5) * size - (size * vec2(0.27, 0.36) - 0.18 * size.x);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.18 * size.x;
  return 1.0 - smoothstep(-0.6, 0.6, d);
}

void main() {
  vec2 px = vUv * uRes, size = vec2(uPitch, uPitch * 1.5), id = floor(px / size), cuv = (id + 0.5) * size / uRes;
  float lens = uLens * exp(-pow(length((vUv - uPointer) * vec2(uRes.x / uRes.y, 1.0)) / 0.13, 2.0));
  float texel = uTexH / (uRes.y * uScale), cellLod = log2(max(1.0, uPitch * texel));

  // Filling: a level rises through the picture. Every column has its own height, and cells near the edge flicker.
  float tick = floor(uTime * 22.0), h = hash12(id), at = orderAt(cuv);
  float jag = (hash12(vec2(id.x, tick * 0.37)) - 0.5) * 0.16 * uSpread + (hash12(vec2(floor(id.x / 5.0), 3.0)) - 0.5) * 0.1 * uSpread;
  float level = uFill * 1.24 - 0.12 - at + jag * step(uFill, 0.999);
  float lit = smoothstep(-0.03 - 0.07 * uSpread, 0.02, level);
  lit = max(step(1.0 - lit, hash12(id + tick)) , step(0.02, level)) * step(0.001, uFill);
  float front = exp(-pow(level * 16.0, 2.0)) * step(uFill, 0.999);

  // The panel: even grey light, brighter where it is still filling.
  vec3 cell = src(cuv, cellLod);
  float e = light(cell), on = smoothstep(0.03, 0.16, e);
  float grey = on * mix(0.42, 0.62, h) * (0.55 + 0.45 * min(1.0, e * 1.6)) * (1.0 + front * 1.5);
  float led = bar(px / size, size);
  vec3 hot = mix(vec3(0.93, 0.9, 1.0), cell / max(max(cell.r, max(cell.g, cell.b)), 1e-3), 0.55) * on * (0.4 + e * 1.3);
  vec3 dots = uLight > 0.5 ? mix(uBg, cell, led * lit) : uBg + mix(vec3(grey) * vec3(0.94, 0.92, 1.0), hot, uFlare) * lit * mix(led, 1.0, uFlare * 0.42 * smoothstep(0.3, 0.9, e));

  // Before anything is lit, the shape is only just there.
  dots += uLight > 0.5 ? vec3(0.0) : light(src(vUv, cellLod + 2.0)) * 0.03 * (1.0 - uFill) * vec3(0.9, 0.9, 1.0);

  // Bloom: the blurred picture, violet thrown upward and pink thrown down.
  float up = 0.0, down = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = float(i), lod = cellLod + 2.2 + k, r = 0.012 * exp2(k);
    up += light(src(vUv - vec2(0.0, r), lod)) * (0.5 - k * 0.1);
    down += light(src(vUv + vec2(0.0, r), lod)) * (0.5 - k * 0.1);
  }
  float power = uGlow * (0.16 * uFill + uFlare * 0.95) * (0.7 + 0.3 * led) * (uLight > 0.5 ? 0.0 : 1.0);
  vec3 bloom = (uAbove * up + uBelow * down) * power;

  // Resolving: whole patches flip from LEDs to the picture, top first, crumbling at their edges.
  float patch1 = hash12(floor(id / vec2(4.0, 2.0)) + 7.0), order = (1.0 - vUv.y) * 0.55 + patch1 * 0.33 + h * 0.12;
  float flip = smoothstep(order - 0.02, order + 0.02, uFlip * 1.06 - 0.03) * (1.0 - step(0.5, lens + (h - 0.5) * 0.5) * step(0.999, uFlip));
  vec3 col = mix(dots + bloom, src(vUv, max(0.0, log2(texel) - 0.3)) + bloom * 0.25, flip);

  // The horizon: light rising from the lower corners, carried by the same LEDs.
  if (uRise > 0.0 && uLight < 0.5) {
    vec2 c = (vUv - vec2(0.5, 1.12)) * vec2(1.0, 0.98);
    float d = length(c * vec2(0.92, 1.0)) - 1.36 + uRise * 0.52 - 0.17 * exp(-pow((vUv.x - 0.5) * 3.4, 2.0)) * uRise;
    float band = smoothstep(0.0, 0.42, d);
    vec3 sky = mix(vec3(0.0), uAbove * vec3(0.32, 0.28, 0.75), smoothstep(-0.32, 0.12, d));
    sky = mix(sky, mix(uAbove, uBelow, 0.55) * 0.8, smoothstep(0.02, 0.24, d));
    sky = mix(sky, uBelow, smoothstep(0.2, 0.36, d));
    sky = mix(sky, vec3(1.0, 0.86, 0.8), smoothstep(0.34, 0.52, d));
    float dotted = mix(0.75, 0.22 + 1.35 * bar(px / size, size), smoothstep(0.0, 0.22, band));
    float over = 1.0 - smoothstep(0.02, 0.2, light(src(vUv, max(0.0, log2(texel)))));
    col += sky * dotted * min(uRise, 1.5) * over * 0.85;
  }
  o = vec4(col + (hash12(px + fract(uTime) * 91.0) - 0.5) / 255.0, 1.0);
}`;

const ORDERS = { bottom: 0, top: 1, left: 2, center: 3, scatter: 4 } as const;
/** Progress through one stage of the reveal, eased at both ends. */
const stage = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const linear = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));

export const dotMatrixReveal = defineOriginal({
  slug: SLUG,
  name: "Dot Matrix Reveal",
  tagline: "A dark panel fills with light, flares, and resolves into the real thing.",
  description:
    "A shape waits in the dark, barely there. Upright LEDs light it from the bottom up behind a ragged, flickering edge, and it sits for a moment as an even grey panel. Then it flares white, blooming violet above and pink below, and patch by patch the dots flip to the full-resolution picture. The camera eases back, a dotted glow rises from the horizon and the headline wipes in, as real text. Afterwards the cursor is a lens that turns pixels back into dots. The built-in subject is an original pendant rendered in Blender.",
  medium: "WebGL2 · mip-mapped LED cells · split bloom · staged reveal · DOM headline",
  version: "3.0.0",
  tags: {
    mood: ["premium", "cinematic", "technical", "retro-future"],
    capability: ["image", "reveal", "shader"],
    interaction: ["scroll", "hover", "cursor", "ambient"],
    use: ["product hero", "launch reveal", "screenshot showcase", "section intro", "loading state"],
  },
  cost: "low",
  schema,
  presets: {
    pendant: {},
    "led panel": { finish: "dots", cell: 9, glow: 1.2 },
    "scroll story": { trigger: "scroll" },
    amber: { dot: "#ff7a1a", ember: "#ffc24a", horizon: 0.6 },
    quiet: { horizon: 0, glow: 0.5, spread: 0.2, headline: "", caption: "" },
    loop: { trigger: "loop" },
  },
  reducedMotion: "static",
  fallback: "radial-gradient(circle at 50% 50%, #c9b8ff 0 1.2px, transparent 1.6px) 0 0 / 9px 9px, #030305",
  guidance: {
    summary: "Reveals a product shot or image from a glowing LED dot matrix: it fills from the bottom, flares, resolves, then a headline wipes in.",
    use: ["Revealing a product render in a hero", "Launch pages that build anticipation", "Section intros tied to scroll", "Image cards that resolve on hover"],
    avoid: ["Images with fine text the user must read during the animation", "Many simultaneous reveals (one per viewport)"],
    notes: [
      "Pass your product image; it is mip-mapped so large images stay smooth. A bright subject on black or transparent looks best: the light traces whatever is bright.",
      "The headline and caption are real text over the canvas, so they can be selected and read aloud. Leave them empty to bring your own.",
      "trigger: scroll ties progress to the element's travel through the viewport, so it rewinds when you scroll back.",
      "The built-in pendant render loads from the Outcraft site; self-host via globalThis.OUTCRAFT_ASSET_BASE.",
      "Reduced motion shows the resolved image immediately. Keep a real <img> with alt text if the image carries meaning.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const tex = gl.texture({ flipY: true, mipmaps: true, premultiply: true });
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
    const res = new Float32Array(2), ptr = new Float32Array(2), anchor = new Float32Array(2), focus = new Float32Array(2), span = new Float32Array(2);

    // The words. Each line sits in its own window and slides up into it.
    const copy = document.createElement("div");
    copy.setAttribute("data-oc-overlay", "");
    copy.style.cssText = "position:absolute;inset:auto 0 0 0;height:47%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 6%;pointer-events:none;box-sizing:border-box;font-family:inherit";
    let lines: HTMLElement[] = [];
    const write = () => {
      copy.replaceChildren(); lines = [];
      const add = (text: string, css: string) => {
        const row = document.createElement("span"), inner = document.createElement("span");
        row.style.cssText = "display:block;overflow:hidden;padding:0 .08em .12em;margin-bottom:-.12em";
        inner.style.cssText = "display:block;user-select:text;" + css; inner.textContent = text;
        row.append(inner); lines.push(inner); return row;
      };
      const size = (n: string) => `font-size:${n};`;
      const head = document.createElement("p"); head.style.cssText = `margin:0;${size("clamp(1.5rem, min(5.4cqw, 8.6cqh), 4.4rem)")}line-height:1.06;letter-spacing:-.035em;font-weight:500`;
      for (const l of splitLines(params.headline)) head.append(add(l, ""), " ");
      if (lines.length) copy.append(head);
      if (params.caption.trim()) { const c = document.createElement("p"); c.style.cssText = `margin:1.1em 0 0;max-width:34em;${size("clamp(.8rem, 1.5cqw, 1.05rem)")}line-height:1.5;opacity:.86`; c.append(add(params.caption.trim(), "")); copy.append(c); }
    };
    write();
    const hadContainer = ctx.element.style.containerType;
    if (!hadContainer) ctx.element.style.containerType = "size";
    ctx.element.append(copy);
    const speak = (t: number, light: number) => {
      copy.style.color = light ? "#111114" : "#f6f4fb";
      copy.style.visibility = t > 0 ? "visible" : "hidden";
      lines.forEach((l, i) => { const k = 1 - Math.pow(1 - linear(i * 0.16, i * 0.16 + 0.5, t), 3); l.style.transform = k >= 1 ? "" : `translateY(${(1 - k) * 112}%)`; });
    };
    let width = 1, height = 1, progress = ctx.reducedMotion ? 1 : 0, clock = 0, seen = false, scale = 1;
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
        if (changed.includes("headline") || changed.includes("caption")) write();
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
        const t = progress, bg = rgb(params.background), sa = width / height, own = !params.image;
        const dark = 0.2126 * bg[0]! + 0.7152 * bg[1]! + 0.0722 * bg[2]! <= 0.5;
        const back = stage(0.68, 0.97, t), words = lines.length > 0;
        if (own) {
          // The pendant: close and centred at first, then smaller, with room for the words below.
          const fit = Math.min(1, sa * 0.86), close = 1 + 0.85 * params.pull;
          scale = (close + ((words ? 1 : 1.2) - close) * back) * fit;
          focus[0] = 0.5; focus[1] = 0.4 + 0.02 * back;
          anchor[0] = 0.5; anchor[1] = 0.49 + (words ? 0.19 : 0.0) * back;
          span[0] = anchor[1] - 0.24 * scale; span[1] = 1;
        } else {
          const cover = params.fit === "contain" ? Math.min(1, sa / aspect) : Math.max(1, sa / aspect);
          scale = cover * (1 + 0.14 * params.pull * (1 - back));
          focus[0] = focus[1] = anchor[0] = anchor[1] = 0.5; span[0] = 0; span[1] = 1;
        }
        const settled = params.finish === "dots" ? 0.35 : 0;
        ctx.output();
        program.use().uniforms({
          uTex: tex, uRes: res, uPointer: ptr, uAnchor: anchor, uFocus: focus, uSpan: span, uScale: scale,
          uFill: linear(0.03, 0.33, t), uFlare: stage(0.36, 0.45, t) * (1 - stage(0.6, 0.78, t) * (1 - settled)),
          uFlip: params.finish === "image" ? linear(0.5, 0.74, t) : 0, uRise: back * params.horizon,
          uSpread: params.spread, uOrder: ORDERS[params.order], uPitch: params.cell * frame.dpr, uGlow: params.glow,
          uLens: frame.pointer.inside && t > 0.98 && params.trigger !== "hover" ? params.lens : 0,
          uTexAspect: aspect, uTexH: tex.width / aspect, uTime: frame.time, uLight: dark ? 0 : 1, uReady: ready,
          uAbove: rgb(params.dot), uBelow: rgb(params.ember), uBg: bg,
        });
        speak(linear(0.76, 1, t), dark ? 0 : 1);
        gl.fullscreen();
      },
      dispose() { disposed = true; dropVideo(); io?.disconnect(); copy.remove(); if (!hadContainer) ctx.element.style.containerType = ""; },
    };
  },
});
