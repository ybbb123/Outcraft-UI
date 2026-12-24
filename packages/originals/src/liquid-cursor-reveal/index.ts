import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, type PingPong, type Texture } from "@outcraft/gl";
import { FIT } from "../_shared/subject";
import { assetUrl } from "../_shared/assets";

const SLUG = "liquid-cursor-reveal";

const schema = {
  source: p.select("sculpture", ["sculpture", "images"] as const, { label: "Source", group: "Layers", description: "sculpture: the built-in bust, with a helmet hidden on it. images: your own top and hidden images (same framing)." }),
  top: p.image("", { label: "Top image", group: "Layers", description: "What you see first (images source)." }),
  hidden: p.image("", { label: "Hidden image", group: "Layers", description: "What the liquid reveals (images source). An .mp4 or .webm plays on a muted loop." }),
  fit: p.select("cover", ["cover", "contain"] as const, { label: "Fit", group: "Layers", description: "cover fills the frame. contain keeps the whole cut-out, placed by Size, X and Y (images source)." }),
  inset: p.number(1, { min: 0.1, max: 1, step: 0.001, label: "Hidden width", group: "Layers", description: "Width of the hidden layer as a share of the top image, centred. Below 1, only that part changes (contain fit)." }),
  brush: p.number(0.13, { min: 0.03, max: 0.3, step: 0.005, label: "Brush", group: "Liquid", description: "Size of the blob, as a share of the height." }),
  linger: p.number(1.1, { min: 0, max: 6, step: 0.05, unit: "s", label: "Linger", group: "Liquid", description: "Seconds until a stroke has fully closed again. 0 keeps every stroke, like a scratch card." }),
  stretch: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Stretch", group: "Liquid", description: "Fast strokes swell; slow ones stay fine." }),
  wobble: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Wobble", group: "Liquid", description: "How irregular the outline is, and how readily a trail pinches into drops." }),
  drip: p.number(0, { min: 0, max: 1.5, step: 0.01, label: "Drip", group: "Liquid", description: "Lets the trail run downward." }),
  open: p.number(0, { min: 0, max: 1, step: 0.01, label: "Open", group: "Liquid", description: "Floods the frame from the subject outward. Animate 0 to 1 to reveal everything, from a button for example." }),
  lip: p.number(0, { min: 0, max: 2, step: 0.01, label: "Glossy lip", group: "Liquid", description: "0 is a clean cut. Higher adds a wet, refracting edge." }),
  trail: p.number(0.07, { min: 0, max: 1, step: 0.005, label: "Trail tint", group: "Scene", description: "How strongly the liquid colours the empty background." }),
  behind: p.color("#0a0a0a", { label: "Behind", group: "Scene", description: "The colour the liquid uncovers where there is no picture." }),
  hint: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Hint", group: "Scene", description: "The faint clear outline of what is hidden (built-in sculpture)." }),
  follow: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Parallax", group: "Scene", description: "How far the sculpture shifts in depth toward the cursor." }),
  size: p.number(1, { min: 0.5, max: 4, step: 0.001, label: "Subject size", group: "Scene" }),
  x: p.number(0.5, { min: 0, max: 1, step: 0.001, label: "Subject X", group: "Scene", description: "Centre of the picture across the frame (contain fit)." }),
  y: p.number(0.5, { min: 0, max: 1, step: 0.001, label: "Subject Y", group: "Scene", description: "Centre of the picture down the frame (contain fit)." }),
  background: p.color("#eceae5", { label: "Background", group: "Scene" }),
};
type Params = ParamsOf<typeof schema>;

/**
 * The mask is a height, not an opacity: a stroke stamps a cone, every cone sinks at a steady rate, and the liquid is
 * wherever the surface is still above the waterline. So strokes close from the outside in, with a hard edge, and always finish.
 */
const MASK = `${HEADER}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uMask; uniform vec2 uA, uB, uTexel; uniform float uDt, uBrush, uSink, uDrip, uAspect, uWobble, uTime;
void main() {
  vec2 q = vUv * vec2(uAspect, 1.0);
  vec2 creep = vec2(snoise(vec3(q * 2.4, uTime * 0.3)), snoise(vec3(q * 2.4 + 17.3, uTime * 0.3))) * 0.012 * uWobble;
  float live = step(1e-5, uSink);          // a scratch card neither creeps nor softens
  vec2 src = vUv - uDt * creep * live + vec2(0.0, uDrip * uDt * 0.07);
  float n = 0.25 * (texture(uMask, src + vec2(uTexel.x, 0.0)).r + texture(uMask, src - vec2(uTexel.x, 0.0)).r + texture(uMask, src + vec2(0.0, uTexel.y)).r + texture(uMask, src - vec2(0.0, uTexel.y)).r);
  float m = mix(texture(uMask, src).r, n, 0.2 * live);
  // Some places sink faster than others, never slower, so the trail pinches into drops and Linger stays a promise.
  m -= uSink * uDt * (1.0 + uWobble * 0.9 * (0.5 + 0.5 * snoise(vec3(q * 3.1, uTime * 0.15))));
  float stamp = 0.0;
  if (uBrush > 0.0) {
    vec2 a = uA * vec2(uAspect, 1.0), b = uB * vec2(uAspect, 1.0), pa = q - a, ba = b - a;
    float d = length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0.0, 1.0));
    stamp = 1.0 - d / (uBrush * 2.0);
  }
  o = vec4(max(max(m, stamp), 0.0), 0.0, 0.0, 1.0);
}`;

const RENDER = `${HEADER}${HASH}${NOISE}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uMask, uTop, uHidden, uND, uGlass;
uniform vec2 uRes, uTexel, uTilt;
uniform float uTime, uImages, uTopAspect, uHiddenAspect, uWobble, uLip, uTrail, uHint, uSize, uHasND;
uniform vec3 uBg, uBehind;
uniform vec2 uAt;
uniform float uContain, uInset, uFilm, uReady, uOpen;

// Sculpture: contain-fit, centred, with a little headroom; images: cover, or contain around uAt.
vec2 place(vec2 uv, float aspect) {
  float sa = uRes.x / uRes.y;
  if (uContain > 0.5) return (uv - vec2(uAt.x, 1.0 - uAt.y)) * vec2(sa / aspect, 1.0) / (uSize * min(1.0, sa / aspect)) + 0.5;
  if (uImages > 0.5) return fitUv(uv, sa, aspect, 0.0);
  float k = uSize * 1.07 * min(1.0, sa * 1.05);             // smaller on tall screens, so it is never cropped
  vec2 p = (uv - vec2(0.5, 0.0)) * vec2(sa, 1.0) / k;       // stands on the bottom edge
  p.x /= aspect;
  return p + vec2(0.5, 0.0);
}
vec4 layer(sampler2D t, vec2 uv) {
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  return texture(t, uv) * inside;
}
vec3 backdrop(vec2 uv) {
  vec3 bg = uBg * (1.0 + 0.06 * (1.0 - length((uv - vec2(0.5, 0.62)) * vec2(1.2, 1.0))));
  return bg;
}

void main() {
  float aspect = uRes.x / uRes.y;
  // Parallax: shift by depth toward the cursor (two steps, so the silhouette moves too).
  vec2 base = place(vUv, uTopAspect);
  vec2 uvT = base;
  if (uHasND > 0.5) {
    // Read soft depth: a hard step at the silhouette would tear it.
    float d0 = textureLod(uND, base, 4.0).b;
    uvT = base - uTilt * (d0 - 0.45) * 0.035;
    float d1 = textureLod(uND, uvT, 4.0).b;
    uvT = base - uTilt * (d1 - 0.45) * 0.035;
  }

  // The liquid: everything above the waterline, cut with a one-pixel edge.
  float m = texture(uMask, vUv).r;
  if (uOpen > 0.0) {
    vec2 q = (vUv - (uContain > 0.5 ? vec2(uAt.x, 1.0 - uAt.y) : vec2(0.5))) * vec2(aspect, 1.0);
    float far = length(vec2(max(uAt.x, 1.0 - uAt.x) * aspect, max(uAt.y, 1.0 - uAt.y))) + 0.35;
    m = max(m, clamp(0.5 + (uOpen * far - 0.02 - length(q) - snoise(vec3(q * 2.2, uTime * 0.4)) * 0.09 * uWobble) * 1.6, 0.0, 1.0));
  }
  float level = m + snoise(vec3(vUv * vec2(aspect, 1.0) * 3.4, uTime * 0.35)) * 0.09 * uWobble * smoothstep(0.3, 0.55, m) - 0.5;
  float w = max(fwidth(level), 1e-4);
  float reveal = smoothstep(-w, w, level);
  vec2 e = uTexel * 1.5;
  vec2 grad = vec2(texture(uMask, vUv + vec2(e.x, 0.0)).r - texture(uMask, vUv - vec2(e.x, 0.0)).r, texture(uMask, vUv + vec2(0.0, e.y)).r - texture(uMask, vUv - vec2(0.0, e.y)).r);
  float edge = exp(-pow(level * 14.0, 2.0)) * min(uLip, 1.0);

  // With a lip the edge is a small lens; without one the layers simply line up.
  vec2 uvH = uImages < 0.5 ? uvT : uContain < 0.5 ? place(vUv, uHiddenAspect) : (uvT - 0.5) / uInset * vec2(1.0, uHiddenAspect / uTopAspect) + 0.5, bend = grad * 0.5 * edge * uLip;
  vec4 hidden = layer(uHidden, uvH - bend);
  hidden.r = mix(hidden.r, layer(uHidden, uvH - bend * 1.5).r, edge);
  hidden.b = mix(hidden.b, layer(uHidden, uvH - bend * 0.5).b, edge);
  vec4 top = layer(uTop, uvT);
  if (uImages > 0.5) {
    // Film, or a detail cropped from the frame, borrows the cut-out of the picture above. Where nothing is hidden, nothing changes.
    if (uFilm > 0.5 || uContain * uInset > 0.0 && uInset < 1.0) hidden *= top.a;
    vec2 q = step(vec2(0.0), uvH) * step(uvH, vec2(1.0));
    hidden = mix(top, hidden, q.x * q.y * uReady);
  }

  vec3 bg = backdrop(vUv);
  if (uImages < 0.5) bg *= 1.0 - textureLod(uTop, uvT + vec2(0.0, 0.02), 6.0).a * 0.12;
  vec3 wet = mix(bg, uBehind, uTrail);
  vec3 topC = top.rgb + bg * (1.0 - top.a);
  if (uImages < 0.5) {
    float g = texture(uGlass, uvT).r * step(0.0, uvT.y) * uHint;
    float lum = dot(bg, vec3(0.333));
    topC = mix(topC, vec3(lum > 0.5 ? 0.42 : 1.0), g * 0.55);
  }
  vec3 col = mix(topC, hidden.rgb + wet * (1.0 - hidden.a), reveal);

  vec3 N = normalize(vec3(-grad * 9.0, 1.0));
  float spec = pow(max(dot(reflect(-normalize(vec3(-0.45, 0.6, 0.66)), N), vec3(0.0, 0.0, 1.0)), 0.0), 40.0);
  col += (spec * 0.8 + 0.06) * edge * uLip;
  o = vec4(col + (hash12(vUv * uRes + fract(uTime)) - 0.5) / 255.0, 1.0);
}`;

export const liquidCursorReveal = defineOriginal({
  slug: SLUG,
  name: "Liquid Cursor Reveal",
  tagline: "Move across the bust and a helmet surfaces under your cursor, then slips away.",
  description:
    "Two renders of one sitter share a frame, registered to the pixel: a bare plaster bust, and the same bust in a finished helmet with banded livery and a chrome visor. Your cursor leaves a clean-edged pool of liquid that swells with speed, pinches into drops and closes again in about a second, and through it you see the layer beneath. A faint clear outline hints at what is there. Bring your own pair of images to reveal anything beneath anything.",
  medium: "WebGL2 · Blender-rendered layers with normal and depth maps · height-field liquid mask",
  version: "3.1.0",
  tags: {
    mood: ["cinematic", "luxurious", "playful", "editorial"],
    capability: ["reveal", "simulation", "3d", "image"],
    interaction: ["cursor", "touch", "drag"],
    use: ["hero", "campaign", "portfolio", "product reveal", "before and after"],
  },
  cost: "medium",
  schema,
  presets: {
    studio: {},
    "after dark": { background: "#0d0d10", trail: 0.12, behind: "#797979" },
    glossy: { lip: 1.2, linger: 1.6 },
    "scratch card": { linger: 0, wobble: 0.3 },
    droplets: { brush: 0.08, wobble: 1.3, linger: 1.8, drip: 0.5 },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(45% 55% at 50% 45%, #ffffff, #ebe9e4 70%)",
  guidance: {
    summary: "A liquid cursor trail that reveals a registered hidden layer: a helmet on a plaster bust by default, or your own two images.",
    use: ["Hero moments that reward exploration", "Before/after, sketch/final or concept/product comparisons", "Fashion, motorsport, music and campaign sites", "Portfolio covers"],
    avoid: ["Anything that must be read without interaction", "Image pairs that are not the same framing (the reveal only works when they line up)"],
    notes: [
      "images source: pass top and hidden images of the same framing and size; the trail uncovers the hidden one.",
      "The hidden layer can be a looping .mp4 or .webm: a mechanism running, a room at night. It plays muted, pauses off screen and holds still for reduced motion.",
      "With a transparent cut-out as the top image, use fit: contain and place it with size, x and y. If the film only covers part of it, set inset to its share of the width.",
      "The built-in renders load from the Outcraft site (CORS enabled). To self-host, copy /assets/originals/liquid-cursor-reveal/ and set globalThis.OUTCRAFT_ASSET_BASE.",
      "Every stroke closes within Linger seconds. Set linger to 0 for a permanent scratch card.",
      "Light backgrounds suit the plaster; 'after dark' for dark pages.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    if (!gl.caps.floatTargets) throw new Error("Liquid Cursor Reveal requires float render targets");
    let params: Params = initial;
    const maskProgram = gl.program(FULLSCREEN_VERTEX, MASK);
    const render = gl.program(FULLSCREEN_VERTEX, RENDER);
    const tex = () => gl.texture({ flipY: true, mipmaps: true, premultiply: true });
    const topT = tex(), hiddenT = tex(), ndT = tex(), glassT = tex();
    const blank = new Uint8Array([0, 0, 0, 0]);
    for (const t of [topT, hiddenT, ndT, glassT]) t.upload(blank, 1, 1);
    let topAspect = 0.8, hiddenAspect = 0.8, hasND = 0, ready = 0, isFilm = 0;
    let film: HTMLVideoElement | null = null, filmAt = -1, onScreen = true;
    const seen = new IntersectionObserver(entries => {
      onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
      if (!onScreen) film?.pause();
    });
    seen.observe(ctx.element);
    let disposed = false;
    let want = "";

    const load = (src: string, t: Texture, onAspect: (a: number) => void, asked = want) =>
      ctx.loadImage(src).then(img => {
        if (disposed || asked !== want) return;
        t.upload(img);
        onAspect(img.naturalWidth / Math.max(1, img.naturalHeight));
        ctx.invalidate();
      }).catch(() => {});
    const stopFilm = () => {
      if (!film) return;
      film.pause();
      film.removeAttribute("src");
      film.load();
      film = null;
    };
    const play = (src: string) => {
      const v = film = document.createElement("video");
      filmAt = -1;
      v.crossOrigin = "anonymous";
      v.muted = v.loop = v.playsInline = true;
      v.preload = "auto";
      v.src = src;
    };
    const showFilm = (touched: boolean) => {
      if (!film) return;
      // A browser may refuse to start it (low power mode, say); a press lets it try again.
      if (film.paused && onScreen && !ctx.reducedMotion && (filmAt < 0 || touched || film.currentTime > 0)) film.play().catch(() => {});
      if (!film.paused && ctx.reducedMotion) film.pause();
      if (film.readyState < 2 || film.currentTime === filmAt) return;
      filmAt = film.currentTime;
      hiddenT.upload(film);
      hiddenAspect = film.videoWidth / Math.max(1, film.videoHeight);
      isFilm = ready = 1;
    };
    const sync = () => {
      const sculpture = params.source === "sculpture" || !params.top || !params.hidden;
      const key = sculpture ? "sculpture" : `${params.top}|${params.hidden}`;
      if (key === want) return;
      want = key;
      stopFilm();
      if (sculpture) {
        hasND = 0;
        void load(assetUrl(SLUG, "top.webp"), topT, a => { topAspect = a; });
        void load(assetUrl(SLUG, "hidden.webp"), hiddenT, a => { hiddenAspect = a; });
        void load(assetUrl(SLUG, "glass.webp"), glassT, () => {});
        void load(assetUrl(SLUG, "nd.webp"), ndT, () => { hasND = 1; });
      } else {
        hasND = 0;
        void load(params.top, topT, a => { topAspect = a; });
        if (/\.(mp4|webm|mov)([?#]|$)/i.test(params.hidden)) play(params.hidden);
        else void load(params.hidden, hiddenT, a => { hiddenAspect = a; isFilm = 0; ready = 1; });
      }
    };
    sync();

    let mask: PingPong | null = null;
    let width = 1, height = 1, mw = 1, mh = 1, autoT = 0, pace = 0, wasOn = false;
    const a = new Float32Array([0.5, 0.5]), b = new Float32Array([0.5, 0.5]), res = new Float32Array(2), texel = new Float32Array(2), tilt = new Float32Array(2), at = new Float32Array(2);

    return {
      resize(w, h) {
        width = w; height = h; mw = Math.max(32, Math.round(w / 3)); mh = Math.max(32, Math.round(h / 3));
        if (!mask) mask = gl.pingPong(mw, mh, { float: true, channels: 1 }); else mask.resize(mw, mh);
      },
      update(next) { params = next; sync(); },
      frame(frame) {
        if (!mask) return;
        showFilm(frame.pointer.down);
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer, aspect = width / height;
        // Before anyone touches it, a ghost stroke draws a slow loop across the subject.
        const ghost = !pt.inside && pt.idle > 1.5;
        if (ghost) autoT += dt;
        const placed = want !== "sculpture" && params.fit === "contain", cx = placed ? params.x : 0.5, cy = placed ? params.y : 0.62;
        const x = ghost ? cx + Math.sin(autoT * 1.1) * 0.16 / Math.max(1, aspect * 0.8) : pt.x, y = ghost ? cy + Math.sin(autoT * 2.2) * 0.16 : pt.y;
        const on = ghost || (pt.inside && pt.idle < 0.12);
        // A stroke never joins up with one that ended somewhere else.
        if (on && !wasOn) { b[0] = x; b[1] = y; }
        a[0] = b[0]!; a[1] = b[1]!;
        if (on) { b[0] = x; b[1] = y; }
        wasOn = on;
        const speed = dt > 0 ? Math.hypot((b[0]! - a[0]!) * aspect, b[1]! - a[1]!) / dt : 0;
        pace += (speed - pace) * (1 - Math.exp(-dt * 9));
        // Only movement paints. The blob swells with speed, and a cursor at rest paints nothing, so everything closes.
        const flow = Math.min(1, pace / 0.12), brush = on && flow > 0.05 ? params.brush * Math.min(1, aspect) * flow * (1 - params.stretch * 0.35 + params.stretch * 0.55 * Math.min(1.6, pace)) : 0;
        const k = 1 - Math.exp(-dt * 3);
        tilt[0]! += (((pt.inside ? pt.x : 0.5) - 0.5) * 2 * params.follow - tilt[0]!) * k;
        tilt[1]! += (((pt.inside ? pt.y : 0.5) - 0.5) * 2 * params.follow - tilt[1]!) * k;
        texel[0] = 1 / mw; texel[1] = 1 / mh;
        if (dt > 0) {
          gl.pass(maskProgram, mask.write, {
            uMask: mask.read, uA: a, uB: b, uTexel: texel, uDt: dt, uBrush: brush, uAspect: aspect, uTime: frame.time,
            // A fresh stroke stands 0.5 above the waterline, 0.6 where the outline wobbles.
            uSink: params.linger > 0 ? 0.6 / params.linger : 0, uDrip: params.drip, uWobble: params.wobble,
          }, mw, mh);
          mask.swap();
        }
        res[0] = width; res[1] = height; at[0] = params.x; at[1] = params.y;
        ctx.output();
        render.use().uniforms({
          uMask: mask.read, uTop: topT, uHidden: hiddenT, uND: ndT, uGlass: glassT, uRes: res, uTexel: texel, uTilt: tilt, uTime: frame.time,
          uImages: want === "sculpture" ? 0 : 1, uTopAspect: topAspect, uHiddenAspect: hiddenAspect, uHasND: hasND,
          uWobble: params.wobble, uLip: params.lip, uTrail: params.trail, uHint: params.hint, uSize: params.size, uBg: rgb(params.background),
          uBehind: rgb(params.behind), uAt: at, uContain: want !== "sculpture" && params.fit === "contain" ? 1 : 0, uInset: params.inset, uFilm: isFilm, uReady: ready, uOpen: params.open,
        });
        gl.fullscreen();
      },
      dispose() { disposed = true; seen.disconnect(); stopFilm(); },
    };
  },
});
