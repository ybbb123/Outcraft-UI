import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, type PingPong, type Texture } from "@outcraft/gl";
import { FIT } from "../_shared/subject";
import { assetUrl } from "../_shared/assets";

const SLUG = "liquid-cursor-reveal";

const schema = {
  source: p.select("sculpture", ["sculpture", "images"] as const, { label: "Source", group: "Layers", description: "sculpture: the built-in helmet study, plaster over the finished livery. images: your own top and hidden images (same framing)." }),
  top: p.image("", { label: "Top image", group: "Layers", description: "What you see first (images source)." }),
  hidden: p.image("", { label: "Hidden image", group: "Layers", description: "What the liquid reveals (images source)." }),
  brush: p.number(0.085, { min: 0.02, max: 0.25, step: 0.005, label: "Brush", group: "Liquid" }),
  persist: p.number(0.62, { min: 0, max: 1, step: 0.01, label: "Persistence", group: "Liquid", description: "How long the trail lasts before it heals. 1 keeps it, like a scratch card." }),
  flow: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Flow", group: "Liquid", description: "How much the liquid creeps and curls after it is painted." }),
  drip: p.number(0.25, { min: 0, max: 1.5, step: 0.01, label: "Drip", group: "Liquid", description: "The trail runs downward under gravity." }),
  wobble: p.number(0.55, { min: 0, max: 1.5, step: 0.01, label: "Edge wobble", group: "Liquid" }),
  refraction: p.number(1, { min: 0, max: 2, step: 0.01, label: "Refraction", group: "Liquid", description: "How strongly the meniscus bends and splits the layer beneath." }),
  rim: p.number(0.9, { min: 0, max: 2, step: 0.01, label: "Meniscus", group: "Liquid", description: "The glossy lip along the liquid edge." }),
  follow: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Parallax", group: "Scene", description: "How far the sculpture shifts in depth toward the cursor." }),
  size: p.number(1, { min: 0.5, max: 1.2, step: 0.01, label: "Subject size", group: "Scene" }),
  background: p.color("#ebe9e4", { label: "Background", group: "Scene" }),
};
type Params = ParamsOf<typeof schema>;

const MASK = `${HEADER}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uMask; uniform vec2 uA, uB, uTexel; uniform float uDt, uBrush, uDecay, uDrip, uFlow, uAspect, uActive, uTime, uSpeed;
float segment(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0); return length(pa - ba * h); }
void main() {
  // Creep: advect the existing liquid along slow curl noise, and let it run down.
  vec2 q = vUv * vec2(uAspect, 1.0) * 3.0;
  vec2 curlv = vec2(snoise(vec3(q, uTime * 0.25)), snoise(vec3(q + 17.3, uTime * 0.25)));
  vec2 src = vUv - curlv * uFlow * uDt * 0.02 + vec2(0.0, uDrip * uDt * 0.07);
  float m = texture(uMask, src).r;
  float n = texture(uMask, src + vec2(uTexel.x, 0.0)).r + texture(uMask, src - vec2(uTexel.x, 0.0)).r + texture(uMask, src + vec2(0.0, uTexel.y)).r + texture(uMask, src - vec2(0.0, uTexel.y)).r;
  m = mix(m, n * 0.25, 0.16);
  vec2 asp = vec2(uAspect, 1.0);
  float d = segment(vUv * asp, uA * asp, uB * asp);
  // Faster strokes paint a wider, thinner ribbon.
  float r = uBrush * (1.0 + min(uSpeed, 3.0) * 0.25);
  float add = exp(-d * d / (r * r)) * uActive * (0.75 + 0.25 / (1.0 + uSpeed));
  m = max(m * uDecay, min(1.0, m + add));
  o = vec4(m, 0.0, 0.0, 1.0);
}`;

const RENDER = `${HEADER}${HASH}${NOISE}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uMask, uTop, uHidden, uND;
uniform vec2 uRes, uTexel, uTilt;
uniform float uTime, uImages, uTopAspect, uHiddenAspect, uWobble, uRim, uRefract, uSize, uHasND;
uniform vec3 uBg;

// Sculpture: contain-fit, centred, with a little headroom; images: cover.
vec2 place(vec2 uv, float aspect) {
  if (uImages > 0.5) return fitUv(uv, uRes.x / uRes.y, aspect, 0.0);
  float sa = uRes.x / uRes.y;
  vec2 p = (uv - vec2(0.5, 0.47)) * vec2(sa, 1.0) / (uSize * min(1.0, sa * 1.3)); // smaller on tall screens, so it is never cropped
  p.x /= aspect;
  return p * vec2(1.0, 1.0) + 0.5;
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
    float d0 = texture(uND, base).b;
    uvT = base - uTilt * (d0 - 0.45) * 0.035;
    float d1 = texture(uND, uvT).b;
    uvT = base - uTilt * (d1 - 0.45) * 0.035;
  }
  vec4 nd = uHasND > 0.5 ? texture(uND, uvT) : vec4(0.5, 0.5, 0.5, 0.0);

  // The liquid surface.
  float m = texture(uMask, vUv).r;
  float wob = snoise(vec3(vUv * vec2(aspect, 1.0) * 6.0, uTime * 0.4)) * 0.14 * uWobble;
  float level = m + wob * smoothstep(0.0, 0.35, m);
  float reveal = smoothstep(0.47, 0.53, level);
  vec2 e = uTexel * 1.5;
  float gx = texture(uMask, vUv + vec2(e.x, 0.0)).r - texture(uMask, vUv - vec2(e.x, 0.0)).r;
  float gy = texture(uMask, vUv + vec2(0.0, e.y)).r - texture(uMask, vUv - vec2(0.0, e.y)).r;
  vec2 grad = vec2(gx, gy);
  float lip = exp(-pow((level - 0.5) * 16.0, 2.0)) * smoothstep(0.02, 0.2, m);

  // Refraction: the meniscus acts as a lens; the object's own normals bend it further.
  vec2 bend = grad * 0.05 * uRefract + (nd.xy - 0.5) * 0.012 * uRefract * (0.4 + lip);
  vec2 uvH = uImages > 0.5 ? place(vUv, uHiddenAspect) : uvT;
  float split = 0.004 * uRefract * (0.3 + lip * 1.4);
  vec4 hR = layer(uHidden, uvH - bend * 1.0 - grad * split * 40.0);
  vec4 hG = layer(uHidden, uvH - bend);
  vec4 hB = layer(uHidden, uvH - bend * 1.0 + grad * split * 40.0);
  vec4 hidden = vec4(hR.r, hG.g, hB.b, hG.a);
  vec4 top = layer(uTop, uvT);

  vec3 bg = backdrop(vUv);
  // Soft contact shadow from the subject's own coverage, blurred via mips.
  float sh = 0.0;
  if (uImages < 0.5) {
    sh = textureLod(uTop, uvT + vec2(0.0, 0.035), 5.5).a * 0.22 + textureLod(uTop, uvT + vec2(0.0, 0.012), 3.5).a * 0.12;
    bg *= 1.0 - sh;
  }
  vec3 topC = mix(bg, top.rgb, top.a);
  vec3 hidC = mix(bg, hidden.rgb, hidden.a);
  vec3 col = mix(topC, hidC, reveal);

  // Glossy lip: treat the mask as a height field and catch a key light on it.
  vec3 N = normalize(vec3(-grad * 9.0, 1.0));
  vec3 L = normalize(vec3(-0.45, 0.6, 0.66));
  float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 48.0);
  float inner = exp(-pow((level - 0.6) * 12.0, 2.0)) * smoothstep(0.02, 0.2, m);
  // Over bare background the liquid is only a faint sheen; over the subject it is a full lens.
  float onSubject = max(top.a, hidden.a) * 0.8 + 0.2;
  col += vec3(1.0) * spec * lip * uRim * 0.9 * onSubject;
  col += vec3(1.0) * lip * uRim * 0.05 * onSubject;
  col *= 1.0 - inner * 0.14 * uRim * onSubject;
  o = vec4(col + (hash12(vUv * uRes + fract(uTime)) - 0.5) / 255.0, 1.0);
}`;

export const liquidCursorReveal = defineOriginal({
  slug: SLUG,
  name: "Liquid Cursor Reveal",
  tagline: "Paint liquid across a plaster study and find the finished piece beneath it.",
  description:
    "Two renders of one object share a frame, registered to the pixel: a white plaster study of a racing helmet, and the finished helmet in banded livery with an iridescent chrome visor. Wherever you drag, liquid spreads, creeps and heals, and through it you see the finished layer, bent and split by the meniscus and by the helmet's own surface normals. The study shifts in depth toward your cursor. Bring your own pair of images to reveal anything beneath anything.",
  medium: "WebGL2 · Blender-rendered layers with normal and depth maps · liquid mask simulation · chromatic refraction",
  version: "2.0.0",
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
    "after dark": { background: "#0d0d10", rim: 1.2 },
    "scratch card": { persist: 1, flow: 0.2, drip: 0 },
    "quick heal": { persist: 0.15, drip: 0.1, brush: 0.11 },
    "slow drip": { persist: 0.9, drip: 1.1, wobble: 0.9, flow: 1.1 },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(45% 55% at 50% 45%, #ffffff, #ebe9e4 70%)",
  guidance: {
    summary: "A liquid cursor trail that reveals a registered hidden layer: a plaster helmet study over its finished livery by default, or your own two images.",
    use: ["Hero moments that reward exploration", "Before/after, sketch/final or concept/product comparisons", "Fashion, motorsport, music and campaign sites", "Portfolio covers"],
    avoid: ["Anything that must be read without interaction", "Image pairs that are not the same framing (the reveal only works when they line up)"],
    notes: [
      "images source: pass top and hidden images of the same framing and size; the trail refracts the hidden one.",
      "The built-in renders load from the Outcraft site (CORS enabled). To self-host, copy /assets/originals/liquid-cursor-reveal/ and set globalThis.OUTCRAFT_ASSET_BASE.",
      "Set persist to 1 for a permanent scratch card; lower values heal back to the top layer.",
      "Light backgrounds suit the plaster study; 'after dark' for dark pages.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    if (!gl.caps.floatTargets) throw new Error("Liquid Cursor Reveal requires float render targets");
    let params: Params = initial;
    const maskProgram = gl.program(FULLSCREEN_VERTEX, MASK);
    const render = gl.program(FULLSCREEN_VERTEX, RENDER);
    const tex = () => gl.texture({ flipY: true, mipmaps: true });
    const topT = tex(), hiddenT = tex(), ndT = gl.texture({ flipY: true });
    const blank = new Uint8Array([0, 0, 0, 0]);
    for (const t of [topT, hiddenT, ndT]) t.upload(blank, 1, 1);
    let topAspect = 0.8, hiddenAspect = 0.8, hasND = 0;
    let disposed = false;
    let want = "";

    const load = (src: string, t: Texture, onAspect: (a: number) => void, asked = want) =>
      ctx.loadImage(src).then(img => {
        if (disposed || asked !== want) return;
        t.upload(img);
        onAspect(img.naturalWidth / Math.max(1, img.naturalHeight));
        ctx.invalidate();
      }).catch(() => {});
    const sync = () => {
      const sculpture = params.source === "sculpture" || !params.top || !params.hidden;
      const key = sculpture ? "sculpture" : `${params.top}|${params.hidden}`;
      if (key === want) return;
      want = key;
      if (sculpture) {
        hasND = 0;
        void load(assetUrl(SLUG, "top.webp"), topT, a => { topAspect = a; });
        void load(assetUrl(SLUG, "hidden.webp"), hiddenT, a => { hiddenAspect = a; });
        void load(assetUrl(SLUG, "nd.webp"), ndT, () => { hasND = 1; });
      } else {
        hasND = 0;
        void load(params.top, topT, a => { topAspect = a; });
        void load(params.hidden, hiddenT, a => { hiddenAspect = a; });
      }
    };
    sync();

    let mask: PingPong | null = null;
    let width = 1, height = 1, mw = 1, mh = 1, autoT = 0;
    const a = new Float32Array([0.5, 0.5]), b = new Float32Array([0.5, 0.5]), res = new Float32Array(2), texel = new Float32Array(2), tilt = new Float32Array(2);

    return {
      resize(w, h) {
        width = w; height = h; mw = Math.max(32, Math.round(w / 3)); mh = Math.max(32, Math.round(h / 3));
        if (!mask) mask = gl.pingPong(mw, mh, { float: true, channels: 1 }); else mask.resize(mw, mh);
      },
      update(next) { params = next; sync(); },
      frame(frame) {
        if (!mask) return;
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer;
        a[0] = b[0]!; a[1] = b[1]!;
        // Before anyone touches it, a ghost stroke draws a slow loop across the subject.
        const ghost = !pt.inside && pt.presses === 0 && pt.idle > 1.5;
        if (ghost) { autoT += dt; b[0] = 0.5 + Math.sin(autoT * 0.8) * 0.17; b[1] = 0.5 + Math.sin(autoT * 1.6) * 0.12; }
        else { b[0] = pt.x; b[1] = pt.y; }
        const speed = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) / Math.max(dt, 1e-3);
        const k = 1 - Math.exp(-dt * 3);
        tilt[0]! += (((pt.inside ? pt.x : 0.5) - 0.5) * 2 * params.follow - tilt[0]!) * k;
        tilt[1]! += (((pt.inside ? pt.y : 0.5) - 0.5) * 2 * params.follow - tilt[1]!) * k;
        texel[0] = 1 / mw; texel[1] = 1 / mh;
        if (dt > 0) {
          const decay = Math.exp(-dt * (1 - params.persist) * 2.2);
          gl.pass(maskProgram, mask.write, {
            uMask: mask.read, uA: a, uB: b, uTexel: texel, uDt: dt, uBrush: params.brush, uDecay: params.persist >= 0.999 ? 1 : decay,
            uDrip: params.drip, uFlow: params.flow, uAspect: width / height, uActive: pt.inside || ghost ? 1 : 0, uTime: frame.time, uSpeed: speed,
          }, mw, mh);
          mask.swap();
        }
        res[0] = width; res[1] = height;
        ctx.output();
        render.use().uniforms({
          uMask: mask.read, uTop: topT, uHidden: hiddenT, uND: ndT, uRes: res, uTexel: texel, uTilt: tilt, uTime: frame.time,
          uImages: want === "sculpture" ? 0 : 1, uTopAspect: topAspect, uHiddenAspect: hiddenAspect, uHasND: hasND,
          uWobble: params.wobble, uRim: params.rim, uRefract: params.refraction, uSize: params.size, uBg: rgb(params.background),
        });
        gl.fullscreen();
      },
      dispose() { disposed = true; },
    };
  },
});
