import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, type PingPong } from "@outcraft/gl";
import { poster } from "../_shared/posters";
import { FIT, subject } from "../_shared/subject";

const schema = {
  image: p.image("", { label: "Image", group: "Subject", description: "Leave empty for the built-in portrait." }),
  fit: p.select("cover", ["cover", "contain"] as const, { label: "Fit", group: "Subject" }),
  mode: p.select("lens", ["lens", "full"] as const, { label: "View", group: "Lens", description: "lens: a thermal window that follows the cursor. full: the whole frame is thermal." }),
  size: p.number(0.22, { min: 0.08, max: 0.5, step: 0.005, label: "Lens size", group: "Lens" }),
  palette: p.select("ironbow", ["ironbow", "rainbow", "white-hot", "arctic"] as const, { label: "Palette", group: "Lens" }),
  dwell: p.number(1, { min: 0, max: 3, step: 0.01, label: "Body heat", group: "Heat", description: "How fast the surface warms where the lens rests." }),
  cooling: p.number(0.35, { min: 0.05, max: 2, step: 0.01, label: "Cooling", group: "Heat" }),
  afterglow: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Afterglow", group: "Heat", description: "Residual warmth visible outside the lens." }),
  hud: p.boolean(true, { label: "Instrument ring", group: "Look" }),
  tint: p.color("#101014", { label: "Surround", group: "Look", description: "Colour the normal view is graded toward, outside the lens." }),
  grade: p.number(0.25, { min: 0, max: 1, step: 0.01, label: "Surround grade", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const HEAT = `${HEADER}
in vec2 vUv; out vec4 o;
uniform sampler2D uHeat; uniform vec2 uTexel, uLens; uniform float uDt, uRadius, uDwell, uCool, uAspect, uActive;
void main() {
  float c = texture(uHeat, vUv).r;
  float n = texture(uHeat, vUv + vec2(uTexel.x, 0.0)).r + texture(uHeat, vUv - vec2(uTexel.x, 0.0)).r
          + texture(uHeat, vUv + vec2(0.0, uTexel.y)).r + texture(uHeat, vUv - vec2(0.0, uTexel.y)).r;
  float h = mix(c, n * 0.25, 0.35);
  vec2 d = (vUv - uLens) * vec2(uAspect, 1.0);
  h += exp(-dot(d, d) / (uRadius * uRadius * 0.35)) * uDwell * uDt * 0.6 * uActive;
  h *= exp(-uCool * uDt);
  o = vec4(clamp(h, 0.0, 1.5), 0.0, 0.0, 1.0);
}`;

const RENDER = `${HEADER}${HASH}${NOISE}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uTex, uHeat;
uniform vec2 uRes, uLens;
uniform float uTexAspect, uContain, uRadius, uPalette, uFull, uAfter, uHud, uGrade, uTime, uShow;
uniform vec3 uTint;

vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0);
  if (uPalette < 0.5) { // ironbow
    vec3 a = vec3(0.02, 0.0, 0.08), b = vec3(0.35, 0.02, 0.55), c = vec3(0.85, 0.12, 0.25), d = vec3(1.0, 0.55, 0.05), e = vec3(1.0, 0.98, 0.75);
    return t < 0.25 ? mix(a, b, t / 0.25) : t < 0.5 ? mix(b, c, (t - 0.25) / 0.25) : t < 0.75 ? mix(c, d, (t - 0.5) / 0.25) : mix(d, e, (t - 0.75) / 0.25);
  }
  if (uPalette < 1.5) return 0.5 + 0.5 * cos(6.28318 * (vec3(0.66, 0.33, 0.0) - t * 0.75 + 0.0));
  if (uPalette < 2.5) return vec3(pow(t, 0.9));
  vec3 a = vec3(0.02, 0.05, 0.2), b = vec3(0.1, 0.45, 0.9), c = vec3(0.75, 0.95, 1.0);
  return t < 0.5 ? mix(a, b, t * 2.0) : mix(b, c, t * 2.0 - 1.0);
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 t = fitUv(vUv, aspect, uTexAspect, uContain);
  vec3 base = texture(uTex, t).rgb * inside01(t);
  float heat = texture(uHeat, vUv).r;
  float lum = dot(base, vec3(0.299, 0.587, 0.114));
  // Apparent temperature: brightness reads as emissivity, edges run warm, sensor noise flickers.
  vec3 bl = textureLod(uTex, t, 3.0).rgb;
  float edge = abs(lum - dot(bl, vec3(0.299, 0.587, 0.114)));
  float temp = lum * 0.55 + edge * 1.4 + heat * 0.75 + 0.08;
  temp += (snoise(vec3(vUv * uRes * 0.02, uTime * 3.0)) * 0.015);
  vec3 thermal = ramp(temp);
  thermal = floor(thermal * 24.0) / 24.0; // sensor quantisation
  vec2 d = (vUv - uLens) * vec2(aspect, 1.0);
  float r = length(d);
  float lens = uFull > 0.5 ? 1.0 : (1.0 - smoothstep(uRadius - 0.004, uRadius, r)) * uShow;
  vec3 surround = mix(base, base * 0.5 + uTint * 0.5, uGrade) + ramp(heat * 0.9) * heat * uAfter * 0.45;
  vec3 col = mix(surround, thermal, lens);
  if (uHud > 0.5 && uFull < 0.5) {
    float px = 1.0 / uRes.y;
    float ring = (1.0 - smoothstep(0.0, 1.5 * px, abs(r - uRadius))) * uShow;
    float ang = atan(d.y, d.x);
    float ticks = step(0.92, fract(ang / 6.28318 * 48.0)) * (1.0 - smoothstep(0.0, 1.5 * px, abs(r - uRadius - 0.012))) * step(r, uRadius + 0.02) * uShow;
    float cross = (1.0 - smoothstep(0.0, px * 1.2, min(abs(d.x), abs(d.y)))) * step(r, uRadius * 0.12) * step(uRadius * 0.04, r) * uShow;
    col = mix(col, vec3(1.0), clamp(ring * 0.8 + ticks * 0.6 + cross * 0.7, 0.0, 1.0));
  }
  o = vec4(col + (hash12(vUv * uRes + uTime) - 0.5) / 255.0, 1.0);
}`;

const PALETTES = { ironbow: 0, rainbow: 1, "white-hot": 2, arctic: 3 } as const;

export const thermalLens = defineOriginal({
  slug: "thermal-lens",
  name: "Thermal Lens",
  tagline: "A heat camera you hold over the page. It warms where it lingers.",
  description:
    "A false-colour thermal view clipped to a lens that follows the cursor. Brightness reads as emissivity, edges run warm and the image is quantised like a real sensor. Wherever the lens rests, a diffusing heat field warms the surface; move away and a faint afterglow cools on its own.",
  medium: "WebGL2 · diffusing heat field · palette mapping · sensor quantisation",
  version: "1.0.0",
  tags: {
    mood: ["technical", "mysterious", "playful", "cinematic"],
    capability: ["image", "simulation", "shader", "reveal"],
    interaction: ["cursor", "touch", "hover"],
    use: ["portfolio", "product detail", "hardware launch", "campaign", "easter egg"],
  },
  cost: "low",
  schema,
  presets: {
    ironbow: {},
    "white hot": { palette: "white-hot", grade: 0.5 },
    arctic: { palette: "arctic", tint: "#0a1a2a", grade: 0.4 },
    "full frame": { mode: "full", palette: "ironbow", dwell: 2 },
    spectrum: { palette: "rainbow", size: 0.3 },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(circle at 50% 45%, #ffd000, #ff3d3d 25%, #5a0a7a 55%, #0a0012 80%)",
  guidance: {
    summary: "A thermal-camera lens over an image; it leaves heat where the cursor lingers.",
    use: ["Hardware and product launches (show the hidden layer)", "Portfolios and campaign pages", "Playful reveals on a portrait or object"],
    avoid: ["As the only way to see key content", "Tiny thumbnails"],
    notes: ["Works best on images with clear subject and background separation.", "mode: full turns the whole frame into a heat map driven by the cursor; pair it with a hover state.", "The lens hides itself when the cursor leaves (touch: it stays where you lifted)."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const heatProgram = gl.program(FULLSCREEN_VERTEX, HEAT);
    const render = gl.program(FULLSCREEN_VERTEX, RENDER);
    const subj = subject(ctx);
    let heat: PingPong | null = null;
    let width = 1, height = 1, hw = 1, hh = 1, show = 0;
    const lens = new Float32Array([0.5, 0.5]), res = new Float32Array(2), texel = new Float32Array(2);
    const sync = () => subj.sync(params.image, "portrait", () => poster("portrait", 1200, 1400, { seed: 1, palette: ["#0e0e12", "#5a4636", "#d9b08c", "#f7efe6"] }));
    sync();

    return {
      resize(w, h) {
        width = w; height = h; hw = Math.max(32, Math.round(w / 4)); hh = Math.max(32, Math.round(h / 4));
        if (!heat) heat = gl.pingPong(hw, hh, { float: true, channels: 1 }); else heat.resize(hw, hh);
      },
      update(next, changed) { params = next; if (changed.includes("image")) sync(); },
      frame(frame) {
        if (!heat) return;
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer;
        const follow = 1 - Math.exp(-dt * 14);
        const idleX = 0.5 + Math.sin(frame.time * 0.4) * 0.22, idleY = 0.5 + Math.sin(frame.time * 0.57) * 0.14;
        const tx = pt.inside ? pt.x : idleX, ty = pt.inside ? pt.y : idleY;
        lens[0] = lens[0]! + (tx - lens[0]!) * follow; lens[1] = lens[1]! + (ty - lens[1]!) * follow;
        show += (1 - show) * (1 - Math.exp(-dt * 5));
        texel[0] = 1 / hw; texel[1] = 1 / hh;
        if (dt > 0) {
          gl.pass(heatProgram, heat.write, { uHeat: heat.read, uTexel: texel, uLens: lens, uDt: dt, uRadius: params.size, uDwell: params.dwell, uCool: params.cooling, uAspect: width / height, uActive: 1 }, hw, hh);
          heat.swap();
        }
        res[0] = width; res[1] = height;
        ctx.output();
        render.use().uniforms({
          uTex: subj.texture, uHeat: heat.read, uRes: res, uLens: lens, uTexAspect: subj.aspect, uContain: params.fit === "contain" ? 1 : 0,
          uRadius: params.size, uPalette: PALETTES[params.palette], uFull: params.mode === "full" ? 1 : 0, uAfter: params.afterglow,
          uHud: params.hud ? 1 : 0, uGrade: params.grade, uTime: frame.time, uShow: show, uTint: rgb(params.tint),
        });
        gl.fullscreen();
      },
    };
  },
});
