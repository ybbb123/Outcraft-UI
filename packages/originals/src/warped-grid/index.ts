import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE } from "@outcraft/gl";

const schema = {
  mode: p.select("plane", ["plane", "flat", "tunnel"] as const, { label: "Space", group: "Grid", description: "plane: a floor running to the horizon. flat: a sheet facing you. tunnel: a corridor you travel down." }),
  density: p.number(14, { min: 4, max: 40, step: 1, label: "Density", group: "Grid" }),
  lineWidth: p.number(1.1, { min: 0.4, max: 4, step: 0.05, unit: "px", label: "Line width", group: "Grid" }),
  dots: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Intersections", group: "Grid", description: "Brightness of the points where lines cross." }),
  mass: p.number(1, { min: 0, max: 3, step: 0.01, label: "Cursor mass", group: "Gravity", description: "How hard the cursor bends space." }),
  ripple: p.number(1, { min: 0, max: 3, step: 0.01, label: "Ripple", group: "Gravity", description: "Strength of the waves a click sends out." }),
  drift: p.number(0.5, { min: 0, max: 2, step: 0.01, label: "Drift", group: "Motion", description: "Ambient swell and the speed of travel." }),
  line: p.color("#7f9cff", { label: "Lines", group: "Look" }),
  accent: p.color("#ff5fd2", { label: "Strain colour", group: "Look", description: "Where space is stretched hardest, lines heat toward this colour." }),
  background: p.color("#04050b", { label: "Background", group: "Look" }),
  glow: p.number(0.8, { min: 0, max: 2, step: 0.01, label: "Glow", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const WELLS = 8;

const FRAGMENT = `${HEADER}${HASH}${NOISE}
in vec2 vUv; out vec4 o;
uniform vec2 uRes, uPointer;
uniform float uTime, uMode, uDensity, uWidth, uDots, uMass, uRipple, uDrift, uGlow, uPointerOn, uTravel;
uniform vec4 uWells[${WELLS}]; // xy position, z age (s), w strength
uniform vec3 uLine, uAccent, uBg;

// Warp a point in grid space by every mass: a soft gravitational lens plus click ripples.
vec2 warp(vec2 q, vec2 pointer, out float strain) {
  vec2 d = q - pointer;
  float r2 = dot(d, d);
  vec2 off = -d * uMass * uPointerOn * 0.9 / (r2 + 0.35);
  strain = uMass * uPointerOn / (r2 * 1.5 + 0.4);
  for (int i = 0; i < ${WELLS}; i++) {
    vec4 w = uWells[i];
    if (w.w <= 0.0) continue;
    vec2 e = q - w.xy;
    float r = length(e) + 1e-4;
    // A ring travelling outward, damped with age and distance.
    float front = r - w.z * 4.0;
    float wave = sin(front * 5.0) * exp(-front * front * 0.8) * exp(-w.z * 0.9) * w.w * uRipple;
    off += e / r * wave * 0.35;
    off -= e * w.w * 0.35 * exp(-w.z * 0.6) / (r * r + 0.5);
    strain += abs(wave) * 1.2;
  }
  // Ambient swell.
  float t = uTime * uDrift;
  off += vec2(snoise(vec3(q * 0.18, t * 0.15)), snoise(vec3(q * 0.18 + 7.3, t * 0.15))) * 0.35 * uDrift;
  return q + off;
}

float gridLine(vec2 g, float width) {
  vec2 fw = fwidth(g);
  vec2 a = abs(fract(g - 0.5) - 0.5) / max(fw, 1e-4);
  return 1.0 - min(min(a.x, a.y) / width, 1.0);
}
float gridDot(vec2 g, float size) {
  vec2 fw = fwidth(g);
  vec2 a = abs(fract(g - 0.5) - 0.5) / max(fw, 1e-4);
  return 1.0 - smoothstep(size * 0.6, size * 1.6, length(a));
}

void main() {
  vec2 frag = vUv * uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  vec2 ptr = (uPointer - 0.5) * vec2(aspect, 1.0);
  vec2 q; vec2 qp; float fog = 1.0;

  if (uMode < 0.5) {
    // Perspective floor: intersect the view ray with a plane below the camera.
    float horizon = 0.12;
    float y = horizon - p.y;
    if (y <= 0.002) { vec3 sky = uBg + uLine * 0.05 * exp(-abs(p.y - horizon) * 9.0) * uGlow; o = vec4(sky, 1.0); return; }
    float z = 1.0 / y;
    q = vec2(p.x * z, z + uTravel) * 1.6;
    float py = horizon - ptr.y; float pz = 1.0 / max(py, 0.02);
    qp = vec2(ptr.x * pz, pz + uTravel) * 1.6;
    fog = exp(-z * 0.11);
  } else if (uMode < 1.5) {
    // Flat: density counts cells across the height.
    q = p * 7.0;
    qp = ptr * 7.0;
  } else {
    // Tunnel: angle around, depth along.
    float r = length(p) + 1e-3;
    // A whole number of spokes after density scaling, so the seam at ±π closes cleanly.
    float spokes = max(4.0, floor(12.0 * uDensity / 14.0 + 0.5)) * 14.0 / uDensity;
    float a = atan(p.y, p.x) / 6.28318 * spokes;
    q = vec2(a, 1.2 / r + uTravel);
    // atan(0, 0) is undefined (NaN on some GPUs), so nudge a centred pointer off the axis.
    vec2 pc = length(ptr) < 1e-3 ? vec2(1e-3, 0.0) : ptr;
    qp = vec2(atan(pc.y, pc.x) / 6.28318 * spokes, 1.2 / length(pc) + uTravel);
    fog = smoothstep(0.0, 0.35, r);
  }

  float strain;
  vec2 g = warp(q, qp, strain) * (uDensity / 14.0);
  float w = uWidth * min(2.0, uRes.y / 900.0 + 0.6);
  float l = gridLine(g, w);
  float halo = gridLine(g, w * 5.0) * 0.25 * uGlow;
  float d = gridDot(g, w * 1.8) * uDots;
  float heat = clamp(strain * 0.6, 0.0, 1.0);
  vec3 lineCol = mix(uLine, uAccent, heat);
  vec3 col = uBg + lineCol * (l + halo + d * 1.4) * fog;
  // Vignette and a breath of grain.
  col *= 1.0 - 0.35 * dot(vUv - 0.5, vUv - 0.5);
  col += (hash12(frag + uTime) - 0.5) / 255.0;
  o = vec4(col, 1.0);
}`;

const MODES = { plane: 0, flat: 1, tunnel: 2 } as const;

export const warpedGrid = defineOriginal({
  slug: "warped-grid",
  name: "Warped Grid",
  tagline: "A field of lines that bends around your cursor like spacetime.",
  description:
    "An analytic grid rendered per pixel with derivative-based anti-aliasing, warped by a soft gravitational lens at the cursor, by click masses that ring out in damped waves, and by an ambient noise swell. Three spaces: a perspective floor running to the horizon, a flat sheet, and a tunnel you travel down. Stretched regions heat toward an accent colour, so the strain is visible.",
  medium: "WebGL2 · analytic AA grid · gravitational lensing · damped waves",
  version: "1.0.0",
  tags: {
    mood: ["futuristic", "technical", "calm", "cosmic"],
    capability: ["shader", "physics", "3d"],
    interaction: ["cursor", "click", "touch", "ambient"],
    use: ["hero background", "section divider", "event page", "developer tools", "AI product"],
  },
  cost: "low",
  schema,
  presets: {
    horizon: {},
    blueprint: { mode: "flat", line: "#ffffff", accent: "#9fd0ff", background: "#0b2a6b", density: 18, dots: 0.3, glow: 0.4 },
    wormhole: { mode: "tunnel", line: "#9b7bff", accent: "#ffd36b", drift: 0.9, density: 16 },
    paper: { mode: "flat", line: "#1b1b1b", accent: "#315bff", background: "#f4f2ee", glow: 0, dots: 0.2, lineWidth: 0.8 },
    "neon floor": { mode: "plane", line: "#00e5ff", accent: "#ff2bd6", background: "#05010d", glow: 1.4, drift: 1 },
  },
  reducedMotion: "slow",
  fallback: "linear-gradient(#7f9cff22 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, #7f9cff22 1px, #04050b 1px) 0 0 / 32px 32px",
  guidance: {
    summary: "A gravitational grid background: lines bend around the cursor and ripple on click.",
    use: ["Hero backgrounds for technical, AI or developer products", "Event and launch pages", "Behind short headlines where motion should feel physical but calm"],
    avoid: ["Behind long body text (lines compete with text)", "Dense data UIs"],
    notes: ["Cost is one full-screen pass with no textures, so it is safe on phones.", "Set drift to 0 for a still grid that only reacts to the cursor.", "Clicks queue up to eight masses; older ones fade on their own."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const res = new Float32Array(2), ptr = new Float32Array(2);
    const wells = new Float32Array(WELLS * 4);
    let width = 1, height = 1, presses = 0, next = 0, travel = 0, hover = 0;
    const smooth = { x: 0.5, y: 0.5 };

    return {
      resize(w, h) { width = w; height = h; },
      update(n) { params = n; },
      frame(frame) {
        const dt = frame.delta, ptrIn = frame.pointer;
        const k = 1 - Math.exp(-dt * 6);
        smooth.x += (ptrIn.x - smooth.x) * k;
        smooth.y += (ptrIn.y - smooth.y) * k;
        hover += ((ptrIn.inside ? 1 : 0) - hover) * (1 - Math.exp(-dt * 3));
        travel += dt * params.drift * 0.6 * (params.mode === "flat" ? 0 : 1);
        if (ptrIn.presses !== presses) {
          presses = ptrIn.presses;
          const i = next++ % WELLS;
          wells[i * 4] = -1; wells[i * 4 + 3] = 1; wells[i * 4 + 2] = 0;
          // Resolved to grid space in the shader's own terms: store pointer UV; the shader warps relative to its mapping.
          wells[i * 4] = ptrIn.x; wells[i * 4 + 1] = ptrIn.y;
        }
        for (let i = 0; i < WELLS; i++) {
          if (wells[i * 4 + 3]! <= 0) continue;
          wells[i * 4 + 2]! += dt;
          if (wells[i * 4 + 2]! > 6) wells[i * 4 + 3] = 0;
        }
        res[0] = width; res[1] = height;
        ptr[0] = smooth.x; ptr[1] = smooth.y;
        ctx.output();
        program.use().uniforms({
          uRes: res, uPointer: ptr, uTime: frame.time, uMode: MODES[params.mode], uDensity: params.density,
          uWidth: params.lineWidth * frame.dpr, uDots: params.dots, uMass: params.mass, uRipple: params.ripple,
          uDrift: params.drift, uGlow: params.glow, uPointerOn: hover, uTravel: travel,
          uWells: mapWells(wells, params.mode, width / height, travel, params.density),
          uLine: rgb(params.line), uAccent: rgb(params.accent), uBg: rgb(params.background),
        });
        gl.fullscreen();
      },
    };
  },
});

// Wells are stored in pointer UV; convert them into the same grid space the shader warps in.
const mapped = new Float32Array(WELLS * 4);
function mapWells(src: Float32Array, mode: keyof typeof MODES, aspect: number, travel: number, density: number) {
  const spokes = (Math.max(4, Math.round((12 * density) / 14)) * 14) / density;
  for (let i = 0; i < WELLS; i++) {
    const x = (src[i * 4]! - 0.5) * aspect, y = src[i * 4 + 1]! - 0.5;
    let qx = x, qy = y;
    if (mode === "plane") { const z = 1 / Math.max(0.12 - y, 0.02); qx = x * z * 1.6; qy = (z + travel) * 1.6; }
    else if (mode === "flat") { qx = x * 7; qy = y * 7; }
    else { const r = Math.hypot(x, y) + 1e-3; qx = (Math.atan2(y, x) / (Math.PI * 2)) * spokes; qy = 1.2 / r + travel; }
    mapped[i * 4] = qx; mapped[i * 4 + 1] = qy; mapped[i * 4 + 2] = src[i * 4 + 2]!; mapped[i * 4 + 3] = src[i * 4 + 3]!;
  }
  return mapped;
}
