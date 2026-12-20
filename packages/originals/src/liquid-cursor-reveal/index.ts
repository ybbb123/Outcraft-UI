import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, SDF, type PingPong } from "@outcraft/gl";
import { FIT, subject } from "../_shared/subject";

const schema = {
  source: p.select("sculpture", ["sculpture", "images"] as const, { label: "Source", group: "Layers", description: "sculpture: the built-in bust and chrome helmet. images: your own top and hidden images." }),
  top: p.image("", { label: "Top image", group: "Layers", description: "What you see first (images source)." }),
  hidden: p.image("", { label: "Hidden image", group: "Layers", description: "What the liquid reveals (images source)." }),
  brush: p.number(0.09, { min: 0.02, max: 0.25, step: 0.005, label: "Brush", group: "Liquid" }),
  persist: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Persistence", group: "Liquid", description: "How long the trail lasts before it heals." }),
  drip: p.number(0.35, { min: 0, max: 1.5, step: 0.01, label: "Drip", group: "Liquid", description: "The trail runs downward under gravity." }),
  wobble: p.number(0.5, { min: 0, max: 1.5, step: 0.01, label: "Edge wobble", group: "Liquid" }),
  rim: p.number(0.8, { min: 0, max: 2, step: 0.01, label: "Meniscus", group: "Liquid", description: "The bright lip along the liquid edge." }),
  skin: p.color("#e8e2d8", { label: "Bust", group: "Sculpture" }),
  chrome: p.color("#c9d2e6", { label: "Chrome", group: "Sculpture" }),
  accent: p.color("#315bff", { label: "Visor glow", group: "Sculpture" }),
  background: p.color("#0c0c10", { label: "Background", group: "Sculpture" }),
  follow: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Head turn", group: "Sculpture", description: "How far the bust turns toward the cursor." }),
};
type Params = ParamsOf<typeof schema>;

const MASK = `${HEADER}
in vec2 vUv; out vec4 o;
uniform sampler2D uMask; uniform vec2 uA, uB, uTexel; uniform float uDt, uBrush, uDecay, uDrip, uAspect, uActive;
float segment(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0); return length(pa - ba * h); }
void main() {
  vec2 src = vUv + vec2(0.0, uDrip * uDt * 0.08);
  float m = texture(uMask, src).r;
  float n = texture(uMask, src + vec2(uTexel.x, 0.0)).r + texture(uMask, src - vec2(uTexel.x, 0.0)).r + texture(uMask, src + vec2(0.0, uTexel.y)).r + texture(uMask, src - vec2(0.0, uTexel.y)).r;
  m = mix(m, n * 0.25, 0.18);
  vec2 asp = vec2(uAspect, 1.0);
  float d = segment(vUv * asp, uA * asp, uB * asp);
  float add = exp(-d * d / (uBrush * uBrush)) * uActive;
  m = max(m * uDecay, min(1.0, m + add * 0.9));
  o = vec4(m, 0.0, 0.0, 1.0);
}`;

const RENDER = `${HEADER}${HASH}${NOISE}${SDF}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uMask, uTop, uHidden;
uniform vec2 uRes, uTexel;
uniform float uTime, uImages, uTopAspect, uHiddenAspect, uWobble, uRim, uYaw, uPitch;
uniform vec3 uSkin, uChrome, uAccent, uBg;

float sdEllipsoid(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float sdBox3(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }

vec3 headSpace(vec3 p) { vec3 pivot = vec3(0.0, -0.25, 0.0); return rotX(uPitch) * rotY(uYaw) * (p - pivot) + pivot; }

float body(vec3 p) {
  float neck = sdCapsule(p, vec3(0.0, -0.12, -0.03), vec3(0.0, -0.6, -0.06), 0.13);
  float chest = sdEllipsoid(p - vec3(0.0, -0.78, -0.08), vec3(0.78, 0.26, 0.36));
  return smin(neck, chest, 0.16);
}

// The face: a calm, idealised bust.
vec2 face(vec3 q) {
  vec3 p = headSpace(q);
  float d = sdEllipsoid(p - vec3(0.0, 0.16, -0.02), vec3(0.3, 0.38, 0.33));
  d = smin(d, sdEllipsoid(p - vec3(0.0, -0.06, 0.05), vec3(0.22, 0.21, 0.26)), 0.1);       // jaw
  d = smin(d, sdEllipsoid(p - vec3(0.0, 0.22, 0.24), vec3(0.24, 0.06, 0.08)), 0.06);        // brow
  d = smin(d, sdEllipsoid(p - vec3(0.0, 0.07, 0.31), vec3(0.04, 0.09, 0.07)), 0.03);        // nose
  d = smin(d, sdEllipsoid(p - vec3(0.0, -0.07, 0.285), vec3(0.075, 0.025, 0.045)), 0.02);   // lips
  d = smin(d, sdEllipsoid(p - vec3(0.0, -0.17, 0.25), vec3(0.08, 0.06, 0.07)), 0.05);       // chin
  vec3 e = vec3(abs(p.x), p.yz);
  d = smax(d, -sdEllipsoid(e - vec3(0.1, 0.135, 0.3), vec3(0.055, 0.035, 0.05)), 0.03);    // eye sockets
  d = smin(d, sdEllipsoid(e - vec3(0.1, 0.13, 0.272), vec3(0.04, 0.026, 0.03)), 0.01);     // lids
  d = smin(d, sdEllipsoid(e - vec3(0.3, 0.12, -0.02), vec3(0.035, 0.08, 0.055)), 0.03);    // ears
  float b = body(q);
  return vec2(smin(d, b, 0.08), 0.0);
}

// The hidden layer: a chrome helmet with a dark visor, on the same shoulders.
vec2 helmet(vec3 q) {
  vec3 p = headSpace(q);
  float shell = sdEllipsoid(p - vec3(0.0, 0.17, 0.0), vec3(0.37, 0.45, 0.4));
  shell = smin(shell, sdEllipsoid(p - vec3(0.0, -0.06, 0.07), vec3(0.3, 0.22, 0.33)), 0.1);
  vec3 e = vec3(abs(p.x), p.yz);
  float pod = sdCapsule(e, vec3(0.34, 0.1, -0.02), vec3(0.4, 0.1, -0.02), 0.085);           // ear pods
  shell = smin(shell, pod, 0.04);
  float fin = sdBox3(p - vec3(0.0, 0.55, -0.06), vec3(0.018, 0.05, 0.3), 0.015);              // crest
  shell = smin(shell, fin, 0.05);
  float collar = sdCapsule(q, vec3(0.0, -0.32, -0.03), vec3(0.0, -0.42, -0.04), 0.2);
  float b = smin(body(q), collar, 0.06);
  float d = smin(shell, b, 0.05);
  // Material: 1 chrome, 2 visor glass, 3 suit.
  vec3 hp = p - vec3(0.0, 0.15, 0.0);
  float facing = hp.z / max(length(hp.xz), 1e-3);
  float visor = smoothstep(0.35, 0.45, facing) * (1.0 - smoothstep(0.06, 0.075, abs(p.y - 0.115 + hp.x * hp.x * 0.5)));
  float m = b < shell - 0.01 ? 3.0 : (visor > 0.5 ? 2.0 : 1.0);
  return vec2(d, m);
}

vec2 map(vec3 p, float which) { return which < 0.5 ? face(p) : helmet(p); }

vec3 normalAt(vec3 p, float which) {
  vec2 k = vec2(1.0, -1.0) * 0.0015;
  return normalize(k.xyy * map(p + k.xyy, which).x + k.yyx * map(p + k.yyx, which).x + k.yxy * map(p + k.yxy, which).x + k.xxx * map(p + k.xxx, which).x);
}

vec3 env(vec3 d) {
  // A photographic studio: dark floor, bright graded sky, a horizon line chrome can catch.
  vec3 col = mix(uBg * 0.5, vec3(0.78, 0.8, 0.86), smoothstep(-0.05, 0.9, d.y));
  col = mix(col, vec3(0.05), smoothstep(0.0, -0.25, d.y));
  col += vec3(2.4) * exp(-pow(length(d.xy - vec2(-0.55, 0.55)) * 2.6, 2.0));                    // softbox key
  col += vec3(1.6) * exp(-pow((d.x - 0.75) * 7.0, 2.0)) * smoothstep(-0.2, 0.6, d.y);           // strip light
  col += uAccent * 1.2 * exp(-pow((d.y + 0.05) * 10.0, 2.0)) * step(d.z, 0.2);                  // horizon glow
  return col;
}

vec3 shade(vec3 ro, vec3 rd, float which, out float hit) {
  float t = 1.4; hit = 0.0;
  // Bounding sphere: skip empty sky fast.
  float b = dot(ro, rd), c = dot(ro, ro) - 1.15;
  float h = b * b - c;
  vec3 bg = uBg + vec3(0.06) * (1.0 - length(vUv - vec2(0.5, 0.55)) * 1.3);
  if (h < 0.0) return bg;
  t = max(0.0, -b - sqrt(h));
  vec2 r = vec2(0.0);
  for (int i = 0; i < 80; i++) {
    vec3 p = ro + rd * t;
    r = map(p, which);
    if (r.x < 0.0008) { hit = 1.0; break; }
    t += r.x * 0.9;
    if (t > 4.0) break;
  }
  if (hit < 0.5) return bg;
  vec3 p = ro + rd * t, n = normalAt(p, which);
  float ao = 0.0;
  for (int i = 1; i <= 4; i++) { float s = 0.03 * float(i); ao += (s - map(p + n * s, which).x) / s; }
  ao = clamp(1.0 - ao * 0.22, 0.0, 1.0);
  vec3 l = normalize(vec3(-0.6, 0.7, 0.6));
  float fres = pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
  if (which < 0.5) {
    // Marble: wrapped diffuse, soft sheen, cool rim.
    float diff = max(dot(n, l) * 0.5 + 0.5, 0.0);
    vec3 col = uSkin * (0.18 + 0.95 * diff * diff) * ao;
    col += pow(max(dot(reflect(rd, n), l), 0.0), 24.0) * 0.18;
    col += vec3(0.55, 0.62, 0.8) * fres * 0.5;
    return col;
  }
  vec3 refl = env(reflect(rd, n));
  if (r.y > 2.5) return uChrome * 0.08 * ao + refl * 0.12 + fres * 0.3;                // suit
  if (r.y > 1.5) return refl * 0.35 * vec3(0.6, 0.7, 1.0) + uAccent * 0.15 + fres * 0.8; // visor glass
  return mix(uChrome * refl, refl, fres) * mix(0.55, 1.0, ao);                          // chrome
}

vec3 layerImage(sampler2D tex, float aspect) {
  vec2 t = fitUv(vUv, uRes.x / uRes.y, aspect, 0.0);
  return texture(tex, t).rgb;
}

void main() {
  float m = texture(uMask, vUv).r;
  float n = snoise(vec3(vUv * vec2(uRes.x / uRes.y, 1.0) * 5.0, uTime * 0.35)) * 0.16 * uWobble;
  float level = m + n * smoothstep(0.0, 0.3, m);
  float reveal = smoothstep(0.46, 0.54, level);
  vec3 ro = vec3(0.0, -0.02, 2.35);
  vec2 sp = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  // The liquid lens: the reveal is seen slightly refracted through the meniscus.
  float gx = texture(uMask, vUv + vec2(uTexel.x * 2.0, 0.0)).r - texture(uMask, vUv - vec2(uTexel.x * 2.0, 0.0)).r;
  float gy = texture(uMask, vUv + vec2(0.0, uTexel.y * 2.0)).r - texture(uMask, vUv - vec2(0.0, uTexel.y * 2.0)).r;
  vec2 bend = vec2(gx, gy) * 0.06;
  vec3 top, under;
  float hit;
  if (uImages > 0.5) {
    top = layerImage(uTop, uTopAspect);
    vec2 t = fitUv(vUv - bend, uRes.x / uRes.y, uHiddenAspect, 0.0);
    under = texture(uHidden, t).rgb;
  } else {
    top = reveal < 0.995 ? shade(ro, normalize(vec3(sp, -1.55)), 0.0, hit) : vec3(0.0);
    under = reveal > 0.005 ? shade(ro, normalize(vec3(sp - bend, -1.55)), 1.0, hit) : vec3(0.0);
  }
  vec3 col = mix(top, under, reveal);
  // Meniscus: a bright lip and a thin shadow just inside it.
  float edge = exp(-pow((level - 0.5) * 22.0, 2.0)) * smoothstep(0.02, 0.2, m);
  float inner = exp(-pow((level - 0.6) * 14.0, 2.0)) * smoothstep(0.02, 0.2, m);
  col += vec3(0.95, 0.97, 1.0) * edge * uRim * 0.55;
  col *= 1.0 - inner * 0.25 * uRim;
  o = vec4(col + (hash12(vUv * uRes + uTime) - 0.5) / 255.0, 1.0);
}`;

export const liquidCursorReveal = defineOriginal({
  slug: "liquid-cursor-reveal",
  name: "Liquid Cursor Reveal",
  tagline: "Paint a liquid trail across a face and find the helmet underneath.",
  description:
    "Two worlds share one frame. A raymarched marble bust turns toward the cursor; wherever you drag, a liquid mask spreads, drips and slowly heals, and through it you see the same figure in a chrome helmet with a glowing visor, refracted by the trail's meniscus. Bring your own pair of images to reveal anything beneath anything.",
  medium: "WebGL2 · raymarched SDF sculpture · liquid mask simulation · refraction",
  version: "1.0.0",
  tags: {
    mood: ["cinematic", "mysterious", "luxurious", "futuristic"],
    capability: ["raymarching", "3d", "reveal", "simulation"],
    interaction: ["cursor", "touch", "drag"],
    use: ["hero", "campaign", "portfolio", "product reveal", "before and after"],
  },
  cost: "high",
  schema,
  presets: {
    chrome: {},
    gold: { chrome: "#f2c46b", accent: "#ff6b2c", background: "#100b06", skin: "#efe7dc" },
    obsidian: { skin: "#2a2a30", chrome: "#ffffff", accent: "#7c4dff", background: "#050507" },
    "quick heal": { persist: 0.15, drip: 0.1, brush: 0.12 },
    "slow drip": { persist: 0.92, drip: 1.1, wobble: 0.9 },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(40% 55% at 50% 45%, #e8e2d8, #8a8a92 60%, #0c0c10 85%)",
  guidance: {
    summary: "A liquid cursor trail that reveals a hidden layer: a chrome-helmeted bust by default, or your own two images.",
    use: ["Hero moments that reward exploration", "Before/after or concept/final comparisons", "Fashion, music and campaign sites", "Portfolio covers"],
    avoid: ["Anything that must be read without interaction", "Low-end phones as the main audience (raymarching is GPU-heavy; images source is much cheaper)"],
    notes: [
      "images source: pass top and hidden images of the same framing; the trail refracts the hidden one.",
      "The sculpture renders only the layers each pixel needs, so cost scales with how much is revealed.",
      "Set persist to 1 for a permanent scratch-card; lower values heal back to the top layer.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    if (!gl.caps.floatTargets) throw new Error("Liquid Cursor Reveal requires float render targets");
    let params: Params = initial;
    const maskProgram = gl.program(FULLSCREEN_VERTEX, MASK);
    const render = gl.program(FULLSCREEN_VERTEX, RENDER);
    const top = subject(ctx, { mipmaps: false }), hidden = subject(ctx, { mipmaps: false });
    let mask: PingPong | null = null;
    let width = 1, height = 1, mw = 1, mh = 1, yaw = 0, pitch = 0;
    const a = new Float32Array([0.5, 0.5]), b = new Float32Array([0.5, 0.5]), res = new Float32Array(2), texel = new Float32Array(2);
    const blank = () => { const c = document.createElement("canvas"); c.width = c.height = 2; return c; };
    const sync = () => { top.sync(params.top, "blank", blank); hidden.sync(params.hidden, "blank", blank); };
    sync();
    let autoT = 0;

    return {
      resize(w, h) {
        width = w; height = h; mw = Math.max(32, Math.round(w / 3)); mh = Math.max(32, Math.round(h / 3));
        if (!mask) mask = gl.pingPong(mw, mh, { float: true, channels: 1 }); else mask.resize(mw, mh);
      },
      update(next, changed) { params = next; if (changed.includes("top") || changed.includes("hidden")) sync(); },
      frame(frame) {
        if (!mask) return;
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer;
        a[0] = b[0]!; a[1] = b[1]!;
        // Before anyone touches it, a ghost stroke draws a slow figure-eight to show what it does.
        const ghost = !pt.inside && pt.presses === 0 && pt.idle > 2;
        if (ghost) { autoT += dt; b[0] = 0.5 + Math.sin(autoT * 0.7) * 0.2; b[1] = 0.52 + Math.sin(autoT * 1.4) * 0.1; }
        else { b[0] = pt.x; b[1] = pt.y; }
        const k = 1 - Math.exp(-dt * 3);
        yaw += (((pt.inside ? pt.x : 0.5) - 0.5) * 0.9 * params.follow - yaw) * k;
        pitch += (((pt.inside ? pt.y : 0.5) - 0.5) * -0.35 * params.follow - pitch) * k;
        texel[0] = 1 / mw; texel[1] = 1 / mh;
        if (dt > 0) {
          const decay = Math.exp(-dt * (1 - params.persist) * 2.2);
          gl.pass(maskProgram, mask.write, {
            uMask: mask.read, uA: a, uB: b, uTexel: texel, uDt: dt, uBrush: params.brush, uDecay: params.persist >= 0.999 ? 1 : decay,
            uDrip: params.drip, uAspect: width / height, uActive: pt.inside || ghost ? 1 : 0,
          }, mw, mh);
          mask.swap();
        }
        res[0] = width; res[1] = height;
        ctx.output();
        render.use().uniforms({
          uMask: mask.read, uTop: top.texture, uHidden: hidden.texture, uRes: res, uTexel: texel, uTime: frame.time,
          uImages: params.source === "images" ? 1 : 0, uTopAspect: top.aspect, uHiddenAspect: hidden.aspect,
          uWobble: params.wobble, uRim: params.rim, uYaw: yaw, uPitch: pitch,
          uSkin: rgb(params.skin), uChrome: rgb(params.chrome), uAccent: rgb(params.accent), uBg: rgb(params.background),
        });
        gl.fullscreen();
      },
    };
  },
});
