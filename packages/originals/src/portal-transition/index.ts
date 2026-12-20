import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { COLOR, FULLSCREEN_VERTEX, HASH, HEADER, NOISE, type Texture } from "@outcraft/gl";
import { ease } from "@outcraft/motion";
import { FONT_STACKS, fitFont, makeCanvas } from "../_shared/canvas";

const schema = {
  effect: p.select("ink", ["ink", "dissolve", "shatter", "warp"] as const, { label: "Effect", group: "Transition" }),
  progress: p.number(0, { min: 0, max: 1, step: 0.001, label: "Progress", group: "Transition", description: "Drive this yourself (scroll, route change, slider) with auto off." }),
  auto: p.boolean(true, { label: "Auto play", group: "Transition", description: "Loop A → B → A. Clicks also trigger a transition from the click point." }),
  duration: p.number(1.4, { min: 0.3, max: 4, step: 0.05, unit: "s", label: "Duration", group: "Transition" }),
  hold: p.number(1.6, { min: 0, max: 6, step: 0.1, unit: "s", label: "Hold", group: "Transition" }),
  edgeColor: p.color("#ffb36b", { label: "Edge glow", group: "Look" }),
  edgeWidth: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Edge width", group: "Look" }),
  scale: p.number(1, { min: 0.3, max: 3, step: 0.01, label: "Pattern scale", group: "Look" }),
  imageA: p.image("", { label: "Image A", group: "Scenes" }),
  imageB: p.image("", { label: "Image B", group: "Scenes" }),
  labelA: p.text("Before", { label: "Label A", group: "Scenes", maxLength: 24, description: "Used when no image is set." }),
  labelB: p.text("After", { label: "Label B", group: "Scenes", maxLength: 24 }),
  colorA: p.color("#101010", { label: "Scene A", group: "Scenes" }),
  colorB: p.color("#315bff", { label: "Scene B", group: "Scenes" }),
};
type Params = ParamsOf<typeof schema>;
const EFFECTS = { ink: 0, dissolve: 1, shatter: 2, warp: 3 } as const;

const FRAGMENT = `${HEADER}${HASH}${NOISE}${COLOR}
in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB;
uniform vec2 uRes, uScaleA, uScaleB, uOrigin;
uniform float uProgress, uEffect, uTime, uEdge, uPattern;
uniform vec3 uEdgeColor;

vec3 sampleA(vec2 uv) { return texture(uA, (uv - 0.5) * uScaleA + 0.5).rgb; }
vec3 sampleB(vec2 uv) { return texture(uB, (uv - 0.5) * uScaleB + 0.5).rgb; }

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 uv = vUv;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float t = uProgress;
  vec3 col;
  float edgeW = 0.008 + uEdge * 0.06;

  if (uEffect < 0.5) {
    // Ink: a domain-warped bloom spreading from the origin.
    vec2 o2 = vec2(uOrigin.x * aspect, uOrigin.y);
    float maxD = length(max(abs(o2), abs(vec2(aspect, 1.0) - o2))) + 0.35;
    float warp = fbm(vec3(p * 2.6 * uPattern, uTime * 0.15), 4) * 0.28 + fbm(vec3(p * 9.0 * uPattern, 3.1), 2) * 0.05;
    float d = length(p - o2) + warp;
    float r = t * maxD * 1.05;
    float m = smoothstep(r, r - 0.012, d);
    float band = smoothstep(edgeW, 0.0, abs(d - r)) * step(0.001, t) * step(t, 0.999);
    col = mix(sampleA(uv), sampleB(uv + (p - o2) * band * 0.04), m);
    col += uEdgeColor * (band * 0.35 + pow(band, 6.0) * 0.9);
  } else if (uEffect < 1.5) {
    // Dissolve: noise threshold with a burning rim.
    float n = fbm(vec3(p * 3.0 * uPattern, 1.7), 5) * 0.5 + 0.5;
    n = mix(n, hash12(floor(gl_FragCoord.xy / 2.0)), 0.06);
    float th = t * (1.0 + edgeW * 2.0) - edgeW;
    float m = smoothstep(th + 0.005, th - 0.005, n);
    float band = smoothstep(edgeW, 0.0, n - th) * (1.0 - m) * step(0.001, t);
    col = mix(sampleA(uv), sampleB(uv), m);
    col = mix(col, uEdgeColor * 1.6, band * 0.85);
    col += uEdgeColor * pow(band, 3.0) * 1.2;
  } else if (uEffect < 2.5) {
    // Shatter: Voronoi shards tip away in a wave from the origin, revealing B.
    vec2 g = p * 7.0 * uPattern;
    vec2 cell = floor(g);
    float best = 9.0; vec2 site = vec2(0.0); vec2 id = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = cell + vec2(x, y);
      vec2 s = c + hash22(c);
      float dd = length(g - s);
      if (dd < best) { best = dd; site = s; id = c; }
    }
    vec2 siteUv = vec2(site.x / (7.0 * uPattern) / aspect, site.y / (7.0 * uPattern));
    float delay = length((siteUv - uOrigin) * vec2(aspect, 1.0)) * 0.55 + hash12(id) * 0.25;
    float lt = clamp((t * 1.8 - delay) / 0.6, 0.0, 1.0);
    lt = lt * lt * (3.0 - 2.0 * lt);
    float shrink = 1.0 - lt;
    vec2 local = uv - siteUv;
    float ang = (hash12(id + 7.0) - 0.5) * 2.5 * lt;
    mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
    vec2 src = siteUv + rot * local / max(shrink, 1e-3) + vec2(0.0, -lt * lt * 0.25);
    // Is this pixel still covered by the shrinking shard?
    vec2 gs = vec2(src.x * aspect, src.y) * 7.0 * uPattern;
    float covered = step(length(gs - site), best + 0.0001) * step(0.001, shrink);
    float inShard = covered * step(length(local), 2.0 / (7.0 * uPattern));
    vec3 a = sampleA(src) * (1.0 - lt * 0.5);
    vec3 b = sampleB(uv);
    col = mix(b, a, inShard * step(lt, 0.999));
    float rim = lt * (1.0 - lt) * 4.0 * smoothstep(0.08, 0.0, abs(length(gs - site) - best));
    col += uEdgeColor * rim * 0.6 * inShard;
    col = mix(col, sampleA(uv), step(t, 0.0005));
    col = mix(col, b, step(0.9995, t));
  } else {
    // Warp: tunnel zoom into the origin while B unfolds out of it.
    vec2 o2 = uOrigin;
    vec2 d = uv - o2;
    float e = ease_inOut(t);
    float swirl = sin(t * 3.14159) * 1.6;
    float r = length(d * vec2(aspect, 1.0));
    float a = swirl * exp(-r * 2.0);
    mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));
    vec2 ua = o2 + rot * d / (1.0 + e * 6.0);
    vec2 ub = o2 + rot * d * (1.0 + (1.0 - e) * 5.0);
    vec3 ca = vec3(0.0), cb = vec3(0.0);
    for (int i = 0; i < 6; i++) {
      float k = float(i) / 5.0 * sin(t * 3.14159) * 0.06;
      ca += sampleA(ua - d * k);
      cb += sampleB(ub - d * k * 0.5);
    }
    ca /= 6.0; cb /= 6.0;
    float m = smoothstep(0.35, 0.65, e + (r - 0.4) * 0.15 * sin(t * 3.14159));
    col = mix(ca, cb, m);
    col += uEdgeColor * sin(t * 3.14159) * exp(-r * 6.0) * uEdge * 0.8;
  }
  o = vec4(col + dither(gl_FragCoord.xy), 1.0);
}`.replace("float e = ease_inOut(t);", "float e = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;");

export const portalTransition = defineOriginal({
  slug: "portal-transition",
  name: "Portal Transition",
  tagline: "Scene changes that feel like a door opening.",
  description:
    "Shader-masked transitions between two scenes: ink blooms that spread from a point along domain-warped noise, dissolves with a burning rim, Voronoi shards that tip away in a wave, and a tunnel warp that falls through one image into the next. Drive progress yourself or let it loop.",
  medium: "WebGL2 · domain-warped noise · Voronoi shards",
  version: "1.0.0",
  tags: {
    mood: ["cinematic", "dramatic", "magical", "editorial"],
    capability: ["shader", "transition", "image-effect", "noise"],
    interaction: ["click", "scroll", "programmatic"],
    use: ["image carousel", "before / after", "route transition", "hero slideshow", "case study"],
  },
  cost: "low",
  schema,
  presets: {
    ink: {},
    ember: { effect: "dissolve", edgeColor: "#ff6a2b", edgeWidth: 0.4, colorA: "#0c0c0c", colorB: "#f2efe9" },
    shatter: { effect: "shatter", edgeColor: "#ffffff", colorA: "#f2efe9", colorB: "#101010", labelA: "Day", labelB: "Night" },
    tunnel: { effect: "warp", edgeColor: "#9fd0ff", colorA: "#315bff", colorB: "#101010", labelA: "Here", labelB: "There" },
    scroll: { auto: false, progress: 0.5, effect: "ink" },
  },
  reducedMotion: "static",
  fallback: "radial-gradient(120% 90% at 70% 40%, #1d2f8f, #0b0d1a 60%, #050507)",
  guidance: {
    summary: "Shader transitions (ink, dissolve, shatter, warp) between two images or scenes.",
    use: ["Hero carousels and before/after comparisons", "Case-study galleries", "Scroll-scrubbed reveals (set auto=false and map scroll to progress)", "Route transitions over a captured screenshot"],
    avoid: ["Transitions users trigger many times a minute — keep durations short there", "Content that must remain readable mid-transition"],
    notes: [
      "With auto=false, animate the progress param (0 → 1) from your own code or scroll position; it is cheap to update every frame.",
      "Images are cover-fitted. Use images with the same aspect ratio for the cleanest result; cross-origin images need CORS.",
      "Under reduced motion the component shows the end state of each transition without animating.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const texA: Texture = gl.texture({ flipY: true });
    const texB: Texture = gl.texture({ flipY: true });
    const scaleA = new Float32Array([1, 1]), scaleB = new Float32Array([1, 1]), res = new Float32Array(2), origin = new Float32Array([0.5, 0.5]);
    let width = 1, height = 1, dirty = true;
    let imgA: HTMLImageElement | null = null, imgB: HTMLImageElement | null = null, srcA = "", srcB = "";
    // Auto-play state machine.
    let phase: "hold" | "run" = "hold", clock = 0, from = 0, to = 1, progress = params.progress, lastPresses = 0;

    function scene(tag: string, label: string, color: string, accent: string, img: HTMLImageElement | null, out: Float32Array) {
      if (img) {
        const iw = img.naturalWidth, ih = img.naturalHeight;
        const ca = width / height, ia = iw / ih;
        if (ca > ia) { out[0] = 1; out[1] = ia / ca; } else { out[0] = ca / ia; out[1] = 1; }
        return img;
      }
      out[0] = 1; out[1] = 1;
      const s = Math.min(1, 1600 / Math.max(width, height));
      const w = Math.round(width * s), h = Math.round(height * s);
      const { canvas, ctx: c } = makeCanvas(w, h);
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
      const g = c.createRadialGradient(w * 0.8, h * 0.15, 0, w * 0.8, h * 0.15, Math.max(w, h));
      g.addColorStop(0, accent + "55");
      g.addColorStop(0.6, accent + "00");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      const light = parseInt(color.slice(1), 16);
      const lum = ((light >> 16) & 255) * 0.299 + ((light >> 8) & 255) * 0.587 + (light & 255) * 0.114;
      const ink = lum > 140 ? "#101010" : "#f5f5f5";
      const family = FONT_STACKS.sans;
      const size = fitFont(c, [label], family, 800, w * 0.8, h * 0.45);
      c.font = `800 ${size}px ${family}`;
      c.fillStyle = ink;
      c.textAlign = "left";
      c.textBaseline = "alphabetic";
      c.fillText(label, w * 0.07, h * 0.88);
      c.font = `500 ${Math.max(11, h / 45)}px ${FONT_STACKS.mono}`;
      c.globalAlpha = 0.6;
      c.fillText("OUTCRAFT — PORTAL TRANSITION", w * 0.07, h * 0.1);
      c.textAlign = "right";
      c.fillText(`SCENE ${tag}`, w * 0.93, h * 0.1);
      c.globalAlpha = 1;
      return canvas;
    }

    function repaint() {
      dirty = false;
      texA.upload(scene("A", params.labelA, params.colorA, params.colorB, imgA, scaleA));
      texB.upload(scene("B", params.labelB, params.colorB, params.colorA, imgB, scaleB));
    }

    function load(which: "A" | "B") {
      const src = which === "A" ? params.imageA : params.imageB;
      if (which === "A") { if (src === srcA) return; srcA = src; imgA = null; } else { if (src === srcB) return; srcB = src; imgB = null; }
      dirty = true;
      if (!src) return;
      ctx.loadImage(src).then(img => {
        if (which === "A" && src === params.imageA) imgA = img;
        else if (which === "B" && src === params.imageB) imgB = img;
        else return;
        dirty = true; ctx.invalidate();
      }).catch(() => {});
    }
    load("A"); load("B");
    document.fonts?.ready.then(() => { dirty = true; ctx.invalidate(); });

    function start(x: number, y: number) {
      origin[0] = x; origin[1] = y;
      from = progress >= 0.5 ? 1 : 0;
      to = 1 - from;
      phase = "run"; clock = 0;
    }

    return {
      resize(w, h) { width = w; height = h; dirty = true; },
      update(next, changed) {
        params = next;
        if (changed.includes("imageA")) load("A");
        if (changed.includes("imageB")) load("B");
        if (changed.some(k => k === "labelA" || k === "labelB" || k === "colorA" || k === "colorB")) dirty = true;
        if (changed.includes("progress") && !params.auto) progress = params.progress;
        if (changed.includes("auto") && params.auto) { phase = "hold"; clock = 0; }
      },
      frame(frame) {
        if (dirty) repaint();
        const ptr = frame.pointer;
        if (ptr.presses !== lastPresses) { lastPresses = ptr.presses; start(ptr.x, ptr.y); }
        const reduced = ctx.reducedMotion;
        if (phase === "run") {
          clock += reduced ? params.duration : frame.delta;
          const k = Math.min(1, clock / params.duration);
          progress = from + (to - from) * ease.inOutCubic(k);
          if (k >= 1) { phase = "hold"; clock = 0; progress = to; }
        } else if (params.auto) {
          clock += reduced ? 0 : frame.delta;
          if (clock > params.hold) {
            const r = ctx.random;
            start(0.3 + r() * 0.4, 0.3 + r() * 0.4);
          }
        } else {
          progress = params.progress;
        }
        res[0] = width; res[1] = height;
        ctx.output();
        program.use().uniforms({
          uA: texA, uB: texB, uRes: res, uScaleA: scaleA, uScaleB: scaleB, uOrigin: origin,
          uProgress: progress, uEffect: EFFECTS[params.effect], uTime: frame.time, uEdge: params.edgeWidth,
          uPattern: params.scale, uEdgeColor: rgb(params.edgeColor),
        });
        gl.fullscreen();
      },
      dispose() { texA.dispose(); texB.dispose(); },
    };
  },
});
