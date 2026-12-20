import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { COLOR, FULLSCREEN_VERTEX, HEADER, NOISE } from "@outcraft/gl";
import { Spring } from "@outcraft/motion";

const schema = {
  strength: p.number(1, { min: 0, max: 2, step: 0.01, label: "Magnet strength", group: "Field" }),
  radius: p.number(0.62, { min: 0.3, max: 2, step: 0.01, label: "Field radius", group: "Field" }),
  spikeHeight: p.number(0.7, { min: 0.1, max: 1.2, step: 0.01, label: "Spike height", group: "Field" }),
  density: p.number(4.6, { min: 3, max: 12, step: 0.1, label: "Spike density", group: "Field" }),
  pulse: p.number(0, { min: 0, max: 160, step: 1, unit: "bpm", label: "Pulse", group: "Field", description: "Rhythmic surges, in beats per minute. 0 disables." }),
  rimA: p.color("#315bff", { label: "Rim light A", group: "Light" }),
  rimB: p.color("#ff5fa2", { label: "Rim light B", group: "Light" }),
  key: p.color("#ffffff", { label: "Key light", group: "Light" }),
  background: p.color("#030304", { label: "Background", group: "Light" }),
  gloss: p.number(0.85, { min: 0, max: 1, step: 0.01, label: "Gloss", group: "Light" }),
  tilt: p.number(0.42, { min: 0.1, max: 1, step: 0.01, label: "Camera tilt", group: "Camera", description: "0 = grazing view, 1 = top-down." }),
  roam: p.boolean(true, { label: "Roaming magnet", group: "Field", description: "The magnet wanders on its own while the pointer is away." }),
};
type Params = ParamsOf<typeof schema>;

const FRAGMENT = `${HEADER}${NOISE}${COLOR}
in vec2 vUv; out vec4 o;
uniform vec2 uRes, uMagnet;
uniform vec3 uCamPos, uRimA, uRimB, uKey, uBg;
uniform float uTime, uStrength, uRadius, uHeight, uDensity, uGloss, uSteps, uFocal;

float field(vec2 c) {
  vec2 d = c - uMagnet;
  return uStrength * exp(-dot(d, d) / (uRadius * uRadius));
}

// Height of the fluid surface: a mound under the magnet plus a hexagonal lattice of cones.
float height(vec2 p) {
  float f = field(p);
  vec2 q = p * uDensity;
  const vec2 r = vec2(1.0, 1.7320508);
  vec2 a = mod(q, r) - r * 0.5;
  vec2 b = mod(q - r * 0.5, r) - r * 0.5;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  vec2 center = p - g / uDensity;
  float s = smoothstep(0.05, 0.75, field(center)) * uStrength;
  float cone = max(0.0, 1.0 - length(g) / (0.5 * (0.45 + 0.55 * clamp(s, 0.0, 1.0))));
  float spike = pow(s, 1.4) * uHeight * pow(cone, 2.3);
  float mound = 0.22 * f * exp(-dot(p - uMagnet, p - uMagnet) * 0.6);
  float ripple = 0.012 * snoise(vec3(p * 1.6, uTime * 0.25));
  return mound + spike + ripple;
}

vec3 normalAt(vec2 p) {
  float e = 0.0025;
  float hx = height(p + vec2(e, 0.0)) - height(p - vec2(e, 0.0));
  float hz = height(p + vec2(0.0, e)) - height(p - vec2(0.0, e));
  return normalize(vec3(-hx, 2.0 * e, -hz));
}

// Studio environment: dark room, two coloured rim strips and an overhead softbox.
vec3 env(vec3 d) {
  vec3 c = uBg * 0.6;
  float up = max(d.y, 0.0);
  c += uKey * smoothstep(0.86, 0.97, up) * 1.4;
  float az = atan(d.z, d.x);
  float band = smoothstep(0.45, 0.05, abs(d.y - 0.2));
  c += uRimA * band * smoothstep(1.3, 0.0, abs(az - 2.4)) * 2.4;
  c += uRimB * band * smoothstep(1.3, 0.0, abs(az - 0.6)) * 2.4;
  c += mix(uRimA, uRimB, d.x * 0.5 + 0.5) * 0.14 * smoothstep(-0.1, 0.6, d.y);
  c += uKey * 0.08 * smoothstep(0.5, 0.0, abs(az + 1.6)) * smoothstep(0.4, 0.1, abs(d.y - 0.3));
  return c;
}

void main() {
  vec2 ndc = (vUv * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);
  vec3 ro = uCamPos;
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 rd = normalize(fw * uFocal + rt * ndc.x + up * ndc.y);

  vec3 col = uBg;
  float maxH = uHeight * uStrength + 0.3;
  if (rd.y < 0.0) {
    float t = (ro.y - maxH) / -rd.y;
    t = max(t, 0.0);
    float hit = -1.0;
    vec3 pos;
    int steps = int(uSteps);
    for (int i = 0; i < 140; i++) {
      if (i >= steps) break;
      pos = ro + rd * t;
      float dh = pos.y - height(pos.xz);
      if (dh < 0.0015) { hit = t; break; }
      t += max(dh * 0.38, 0.0015);
      if (t > 40.0) break;
    }
    if (hit > 0.0) {
      // Refine with a few bisection steps.
      float t0 = hit - 0.02, t1 = hit;
      for (int i = 0; i < 5; i++) {
        float tm = 0.5 * (t0 + t1);
        vec3 pm = ro + rd * tm;
        if (pm.y - height(pm.xz) > 0.0) t0 = tm; else t1 = tm;
      }
      pos = ro + rd * t1;
      vec3 n = normalAt(pos.xz);
      vec3 r = reflect(rd, n);
      float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
      vec3 refl = env(r);
      vec3 base = vec3(0.008);
      float h = pos.y;
      float ao = clamp(0.35 + h * 2.4, 0.0, 1.0);
      vec3 l = normalize(vec3(0.2, 1.0, 0.3));
      float spec = pow(max(dot(r, l), 0.0), mix(20.0, 220.0, uGloss));
      col = base + refl * mix(0.35, 1.0, fres) * mix(0.45, 1.0, uGloss) * ao + uKey * spec * uGloss * 1.4;
      float dist = length(pos.xz);
      col = mix(col, uBg, smoothstep(5.0, 11.0, t1));
      col *= 1.0 - 0.15 * smoothstep(1.5, 4.0, dist);
    }
  }
  col = aces(col * 1.1);
  col += dither(gl_FragCoord.xy);
  o = vec4(col, 1.0);
}`;

const STEPS = { low: 56, medium: 84, high: 120 } as const;
const FOCAL = 1.9;

export const ferrofluid = defineOriginal({
  slug: "ferrofluid",
  name: "Ferrofluid",
  tagline: "A pool of magnetic liquid that rises to meet your cursor.",
  description:
    "A raymarched height field of glossy black liquid. A magnetic field follows the pointer and grows a hexagonal lattice of spikes that sharpen as the field strengthens, lit by a studio environment with coloured rim strips. Click to surge.",
  medium: "WebGL2 · raymarched height field · studio lighting",
  version: "1.0.0",
  tags: {
    mood: ["dark", "luxurious", "uncanny", "cinematic", "tactile"],
    capability: ["raymarching", "3d", "shader", "physics"],
    interaction: ["cursor", "touch", "click", "ambient", "rhythm"],
    use: ["hero background", "product launch", "music / audio brand", "portfolio", "showcase"],
  },
  cost: "high",
  schema,
  presets: {
    studio: {},
    mercury: { rimA: "#bfc7d5", rimB: "#ffffff", key: "#ffffff", background: "#0b0c0f", gloss: 1, spikeHeight: 0.4 },
    neon: { rimA: "#00ffd0", rimB: "#ff2bd6", background: "#020203", density: 7.5, spikeHeight: 0.7 },
    sunset: { rimA: "#ff7a1a", rimB: "#ff2e63", key: "#ffe1b8", background: "#0b0503" },
    pulse: { pulse: 96, strength: 1.2, rimA: "#315bff", rimB: "#9fd0ff" },
    topdown: { tilt: 0.95, density: 8, spikeHeight: 0.35 },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(50% 35% at 50% 60%, #1a1a22, #030304 70%)",
  guidance: {
    summary: "Raymarched glossy ferrofluid whose spikes follow the cursor; dark, luxurious and uncanny.",
    use: ["Dark hero backgrounds for launches, music or premium brands", "A showcase moment people screen-record and share"],
    avoid: ["Light themes (it is a dark, reflective material by nature)", "Several instances on one page — raymarching is GPU-heavy"],
    notes: [
      "Raymarch steps scale with device tier (56/84/120). Pair with the frame-time governor; it lowers resolution automatically on slow GPUs.",
      "Place headlines above the liquid (top third) where the background is darkest.",
      "pulse > 0 adds rhythmic surges without microphone access.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const res = new Float32Array(2), magnet = new Float32Array(2), cam = new Float32Array(3);
    const mx = new Spring(0, { stiffness: 40, damping: 11 }), mz = new Spring(0, { stiffness: 40, damping: 11 });
    const power = new Spring(0, { stiffness: 30, damping: 7 });
    let width = 1, height = 1, lastPresses = 0, surge = 0;

    function camera() {
      const tilt = params.tilt;
      const angle = 0.18 + tilt * 1.25; // elevation in radians
      const dist = 3.7;
      cam[0] = 0; cam[1] = Math.sin(angle) * dist; cam[2] = Math.cos(angle) * dist;
    }

    /** Intersect a pointer ray with the y = 0 plane (same camera as the shader). */
    function pointerToPlane(x: number, y: number) {
      const aspect = width / height;
      const nx = (x * 2 - 1) * aspect, ny = y * 2 - 1;
      const fw = [-cam[0]!, -cam[1]!, -cam[2]!];
      const fl = Math.hypot(fw[0]!, fw[1]!, fw[2]!);
      const f = fw.map(v => v / fl) as [number, number, number];
      // right = normalize(cross(f, up)), up' = cross(right, f)
      let rx = -f[2], rz = f[0];
      const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
      const ux = -rz * f[1], uy = rz * f[0] - rx * f[2], uz = rx * f[1];
      const dx = f[0] * FOCAL + rx * nx + ux * ny, dy = f[1] * FOCAL + uy * ny, dz = f[2] * FOCAL + rz * nx + uz * ny;
      if (dy >= -1e-3) return null;
      const t = -cam[1]! / dy;
      return [cam[0]! + dx * t, cam[2]! + dz * t] as const;
    }

    camera();
    return {
      resize(w, h) { width = w; height = h; },
      update(next, changed) { params = next; if (changed.includes("tilt")) camera(); },
      frame(frame) {
        const ptr = frame.pointer;
        const dt = frame.delta || 1 / 60;
        const t = frame.time;
        let tx = 0, tz = 0, target = 0.75;
        const hit = ptr.inside && ptr.idle < 4 ? pointerToPlane(ptr.x, ptr.y) : null;
        if (hit) { tx = Math.max(-3, Math.min(3, hit[0])); tz = Math.max(-3, Math.min(3, hit[1])); target = ptr.down ? 1.25 : 1; }
        else if (params.roam) { tx = Math.sin(t * 0.37) * 0.8; tz = Math.sin(t * 0.23 + 1.4) * 0.4 - 0.2; target = 0.85 + 0.15 * Math.sin(t * 0.5); }
        if (ptr.presses !== lastPresses) { lastPresses = ptr.presses; surge = 1; power.impulse(3); }
        surge = Math.max(0, surge - dt * 1.5);
        if (params.pulse > 0) {
          const beat = (t * params.pulse) / 60;
          target += Math.pow(Math.max(0, Math.cos(beat * Math.PI * 2)), 12) * 0.45;
        }
        if (frame.index === 0) { mx.snap(tx); mz.snap(tz); power.snap(target); }
        mx.set(tx); mz.set(tz); power.set(target);
        magnet[0] = mx.step(dt); magnet[1] = mz.step(dt);
        const strength = Math.max(0, power.step(dt)) * params.strength;
        res[0] = width; res[1] = height;
        ctx.output();
        program.use().uniforms({
          uRes: res, uMagnet: magnet, uCamPos: cam, uTime: t, uStrength: strength,
          uRadius: params.radius, uHeight: params.spikeHeight, uDensity: params.density, uGloss: params.gloss,
          uSteps: STEPS[ctx.quality], uFocal: FOCAL,
          uRimA: rgb(params.rimA), uRimB: rgb(params.rimB), uKey: rgb(params.key), uBg: rgb(params.background),
        });
        gl.fullscreen();
      },
    };
  },
});
