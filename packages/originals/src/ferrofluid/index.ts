import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER } from "@outcraft/gl";
import { Spring } from "@outcraft/motion";

const schema = {
  strength: p.number(1, { min: 0, max: 1.6, step: 0.01, label: "Magnet strength", group: "Field", description: "Below about 0.35 the surface only swells; past that, spikes break out, as in the real liquid." }),
  radius: p.number(0.62, { min: 0.35, max: 1, step: 0.01, label: "Pool size", group: "Field" }),
  spikeHeight: p.number(0.6, { min: 0.1, max: 1.2, step: 0.01, label: "Spike height", group: "Field" }),
  density: p.number(5.4, { min: 2.5, max: 9, step: 0.1, label: "Spike density", group: "Field" }),
  drag: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Viscosity", group: "Field", description: "How far the pool trails behind the magnet." }),
  pulse: p.number(0, { min: 0, max: 160, step: 1, unit: "bpm", label: "Pulse", group: "Field", description: "Rhythmic surges, in beats per minute. 0 disables." }),
  roam: p.boolean(true, { label: "Roaming magnet", group: "Field", description: "The magnet wanders on its own while the pointer is away." }),
  reach: p.number(1, { min: 0, max: 1, step: 0.01, label: "Reach", group: "Field", description: "How far from the middle the pointer can pull the pool. Lower it to keep the pool clear of your text." }),
  background: p.color("#d9d7d2", { label: "Surface", group: "Light" }),
  key: p.color("#ffffff", { label: "Key light", group: "Light" }),
  rimA: p.color("#ffffff", { label: "Left strip", group: "Light" }),
  rimB: p.color("#ffb98a", { label: "Right strip", group: "Light" }),
  gloss: p.number(0.9, { min: 0, max: 1, step: 0.01, label: "Gloss", group: "Light" }),
  film: p.number(0.25, { min: 0, max: 1, step: 0.01, label: "Oil film", group: "Light", description: "A thin-film tint on the reflections, like oil on water." }),
  tilt: p.number(0.42, { min: 0.1, max: 1, step: 0.01, label: "Camera tilt", group: "Camera", description: "0 = grazing view, 1 = top-down." }),
};
type Params = ParamsOf<typeof schema>;

const FRAGMENT = `${HEADER}${HASH}
in vec2 vUv; out vec4 o;
uniform vec2 uRes, uMagnet, uBody, uTail;
uniform vec3 uCamPos, uRimA, uRimB, uKey, uBg;
uniform float uTime, uStrength, uRadius, uHeight, uDensity, uGloss, uFilm, uFocal, uRing, uRingAmp;
uniform int uSteps, uBounce;

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

// Exact distance to a cone with round ends: base at the origin, axis a (unit), height h.
float roundCone(vec3 p, vec3 a, float h, float r1, float r2) {
  float y = dot(p, a), x = length(p - a * y);
  float b = (r1 - r2) / h, c = sqrt(max(1.0 - b * b, 1e-4));
  float k = dot(vec2(x, y), vec2(-b, c));
  if (k < 0.0) return length(vec2(x, y)) - r1;
  if (k > c * h) return length(vec2(x, y - h)) - r2;
  return dot(vec2(x, y), vec2(c, b)) - r1;
}

// One spike of the crown at lattice point q (stereographic, so spacing stays even over the dome).
float spikeAt(vec3 v, vec2 q, float R, float lift) {
  vec2 s = q / uDensity;
  float m = dot(s, s), reach = sqrt(m) * 1.75;
  // Rosensweig threshold: a spike exists only where the local field beats surface tension.
  float field = lift * exp(-reach * reach * 0.95) + uRingAmp * exp(-pow((reach - uRing) * 5.0, 2.0));
  float amp = smoothstep(0.26, 0.95, field) * (0.6 + 0.4 * field);
  amp *= 1.0 + 0.045 * sin(uTime * 4.0 + dot(q, vec2(3.1, 4.7)));
  float h = max(amp * uHeight, 0.004);
  vec3 axis = vec3(2.0 * s.x, 1.0 - m, 2.0 * s.y) / (1.0 + m);
  float base = min(0.8 * R / uDensity, h * 0.5 + 0.01);
  return roundCone(v - axis * (R - base * 0.8), axis, h + base * 0.8, base, 0.011);
}

/* The liquid is one distance field: a puddle with a rounded meniscus that trails the magnet, and a
   dome drawn up over the magnet. Spikes grow along the dome's own radii, so they fan outward the way
   field lines do instead of standing straight up. */
bool gExact = false; // shadows and occlusion need true distances, not the march's loose bound
float liquid(vec3 p) {
  float shore = smin(length(p.xz - uBody) - uRadius, length(p.xz - uTail) - uRadius * 0.62, 0.5);
  const float T = 0.07;
  float pool = length(max(vec2(shore + T, p.y), 0.0)) + min(max(shore + T, p.y), 0.0) - T;

  float lift = clamp(uStrength, 0.0, 1.6);
  float R = uRadius * (0.86 + 0.12 * lift);
  float sink = R * (1.02 - 0.5 * smoothstep(0.0, 1.1, lift));
  vec3 v = p - vec3(uMagnet.x, -sink, uMagnet.y);
  float l = length(v);
  float dome = smin(l - R, pool, 0.16);
  // Far from the crown, a plain bound on the tallest spike keeps the march fast.
  float peak = uHeight * 1.7;
  if (!gExact && l - R > peak + 0.1) return min(l - R - peak, pool);
  vec3 d = v / max(l, 1e-4);
  if (d.y < -0.4) return dome;
  // The three lattice points around this direction (a triangular lattice, as the instability forms).
  vec2 q = d.xz / (1.0 + d.y) * uDensity;
  vec2 sk = vec2(q.x + q.y * 0.57735, q.y * 1.1547);
  vec2 c = floor(sk), fr = sk - c;
  vec2 mid = fr.x > fr.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  float k = 0.24 * R / uDensity, s = 1e3;
  for (int i = 0; i < 3; i++) {
    vec2 g = c + (i == 0 ? vec2(0.0) : i == 1 ? mid : vec2(1.0));
    s = smin(s, spikeAt(v, vec2(g.x - 0.5 * g.y, g.y * 0.866025), R, lift), k);
  }
  return smin(dome, s, k * 2.4);
}

vec3 normalAt(vec3 p, float e) {
  const vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * liquid(p + k.xyy * e) + k.yyx * liquid(p + k.yyx * e) + k.yxy * liquid(p + k.yxy * e) + k.xxx * liquid(p + k.xxx * e));
}

// gNear: how close a ray that missed came, in pixels, for anti-aliased silhouettes.
float gNear, gNearT;
float march(vec3 ro, vec3 rd, float t, float tMax, int steps, float pix) {
  gNear = 1e3; gNearT = 0.0;
  for (int i = 0; i < 160; i++) {
    if (i >= steps) break;
    vec3 p = ro + rd * t;
    float d = liquid(p);
    if (d < pix * t * 0.4) return t;
    float px = d / (pix * t);
    if (px < gNear) { gNear = px; gNearT = t; }
    t += d * 0.86;
    if (t > tMax || p.y < -0.02) break;
  }
  return -1.0;
}

float box(vec2 p, vec2 b, float soft) {
  vec2 d = abs(p) - b;
  return 1.0 - smoothstep(-soft, soft, length(max(d, 0.0)) + min(max(d.x, d.y), 0.0));
}

// The studio, seen only in reflection: a big overhead softbox with a cross-bar, and two tall strips.
vec3 studio(vec3 d) {
  vec3 c = uBg * mix(0.05, 0.3, smoothstep(0.7, -0.15, d.y));
  if (d.y > 0.02) {
    vec2 top = d.xz / d.y;
    c += uKey * 2.6 * box(top - vec2(-0.15, -0.95), vec2(0.95, 0.42), 0.06) * (0.75 + 0.25 * smoothstep(-0.9, 0.8, top.x));
  }
  c += uKey * 0.22 * smoothstep(0.25, 1.0, d.y);
  float az = atan(d.x, -d.z), el = d.y;
  c += uRimA * 3.0 * box(vec2(az + 1.75, el - 0.36), vec2(0.32, 0.34), 0.05);
  c += uRimB * 3.0 * box(vec2(az - 1.65, el - 0.32), vec2(0.22, 0.32), 0.04);
  c += uKey * 0.5 * box(vec2(az - 0.1, el - 0.16), vec2(0.75, 0.05), 0.05);
  return c;
}

float occlusion(vec3 p, vec3 n) {
  float a = 0.0, w = 1.0; gExact = true;
  for (int i = 1; i <= 5; i++) { float h = 0.05 * float(i) * float(i) * 0.6; a += w * max(h - liquid(p + n * h), 0.0) / h; w *= 0.62; }
  gExact = false;
  return clamp(1.0 - a * 0.3, 0.0, 1.0);
}

vec3 surface(vec2 xz, bool shadows) {
  vec2 q = xz - vec2(-0.3, 0.1);
  vec3 c = uBg * (0.4 + 0.72 * exp(-dot(q, q) * 0.12));
  if (shadows) {
    vec3 p = vec3(xz.x, 0.0, xz.y);
    float ao = occlusion(p, vec3(0.0, 1.0, 0.0));
    // Area-light shadow, falling away from the overhead key.
    vec3 l = normalize(vec3(0.42, 1.0, -0.3));
    float sh = 1.0, t = 0.03; gExact = true;
    t += 0.05 * hash12(gl_FragCoord.xy);
    for (int i = 0; i < 22; i++) { float d = liquid(p + l * t); sh = min(sh, 0.5 + 3.2 * d / t); t += clamp(d * 0.6, 0.025, 0.12); if (t > 1.9) break; }
    sh = smoothstep(0.0, 1.0, sh); gExact = false;
    c *= mix(0.12, 1.0, ao) * mix(0.42, 1.0, clamp(sh, 0.0, 1.0));
  }
  return c;
}

vec3 shade(vec3 p, vec3 rd, float t) {
  vec3 n = normalAt(p, 0.0016 * t);
  vec3 r = reflect(rd, n);
  float ndv = max(dot(n, -rd), 0.0);
  float fres = 0.09 + 0.91 * pow(1.0 - ndv, 5.0);
  vec3 seen;
  float occl = occlusion(p, n);
  // The table fades into the backdrop across the horizon, so near-level reflections stay clean.
  vec3 table = surface(p.xz + r.xz * (p.y / max(-r.y, 0.05)), false) * mix(0.25, 1.0, occl);
  seen = mix(table, studio(r), smoothstep(-0.22, 0.06, r.y));
  // Neighbouring spikes in the reflection: a widening cone rather than a hard mirror ray, because
  // needles reflected in needles are far thinner than a pixel.
  float open = 1.0, bt = 0.1;
  vec3 from = p + n * 0.02;
  for (int i = 0; i < 40; i++) {
    if (i >= uBounce) break;
    float d = liquid(from + r * bt);
    open = min(open, (d + 0.01) / bt * 9.0);
    bt += clamp(d * 0.85, 0.02, 0.2);
    if (open < 0.01 || bt > 1.3) break;
  }
  seen *= mix(0.24, 1.0, smoothstep(0.0, 1.0, max(open, 0.0)));
  // Thin film: a soft interference tint that turns with the viewing angle.
  vec3 film = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + ndv * 1.35 + n.x * 0.2));
  seen *= mix(vec3(1.0), 0.45 + 1.1 * film, uFilm * (0.35 + 0.65 * ndv));
  float body = mix(0.18, 1.0, uGloss);
  vec3 col = vec3(0.0035, 0.0034, 0.004) + seen * (fres * 1.4 + 0.34) * body;
  col += uKey * pow(max(dot(n, normalize(vec3(-0.2, 1.0, 0.25))), 0.0), 3.0) * 0.028 * (1.0 - uGloss * 0.7);
  return col * mix(0.35, 1.0, occl);
}

void main() {
  vec2 ndc = (vUv * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);
  vec3 target = vec3(0.0, 0.16, 0.0);
  vec3 fw = normalize(target - uCamPos);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 rd = normalize(fw * uFocal + rt * ndc.x + up * ndc.y);
  vec3 ro = uCamPos;
  float pix = 2.0 / (uRes.y * uFocal);

  // The set is a cyclorama: the surface runs away into the backdrop without a horizon line.
  vec3 wall = uBg * 0.4;
  float ground = rd.y < -1e-3 ? -ro.y / rd.y : 1e4;
  float top = uHeight * 1.15 + uRadius * 0.7;
  float enter = rd.y < -1e-3 ? max((ro.y - top) / -rd.y, 0.0) : 0.0;
  vec3 col;
  float hit = march(ro, rd, enter, min(ground + 0.05, 14.0), uSteps, pix);
  float near = gNear, nearT = gNearT;
  if (hit > 0.0) col = shade(ro + rd * hit, rd, hit);
  else {
    vec2 xz = (ro + rd * min(ground, 60.0)).xz;
    float away = smoothstep(2.5, 11.0, ground);
    // Only the surface near the pool needs its shadow marched.
    bool close = length(xz - uMagnet) < uRadius * 2.0 + uHeight + 1.6 || length(xz - uTail) < uRadius + 0.8;
    col = away < 1.0 ? mix(surface(xz, close), wall, away) : wall;
    if (near < 1.4) col = mix(col, shade(ro + rd * nearT, rd, nearT), smoothstep(1.4, 0.2, near));
  }
  float v = dot(vUv - 0.5, vUv - 0.5);
  col *= 1.04 - v * 0.45;
  // Keep the surface colour true and roll off only the highlights.
  vec3 over = max(col - 0.82, 0.0) / 0.18;
  col = min(col, 0.82) + 0.18 * (1.0 - exp(-over));
  o = vec4(col + (hash12(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

const STEPS = { low: 80, medium: 120, high: 160 } as const;
const BOUNCE = { low: 0, medium: 18, high: 30 } as const;
const FOCAL = 2.1, LOOK_Y = 0.16;

export const ferrofluid = defineOriginal({
  slug: "ferrofluid",
  name: "Ferrofluid",
  tagline: "Black magnetic liquid on a studio table. It rises, and spikes, under your cursor.",
  description:
    "A puddle of ferrofluid under studio light. Your pointer is the magnet: the pool swells and slides after it, and once the field passes the real liquid's threshold a hexagonal crown of spikes breaks out, fanning along the field lines. Softboxes, neighbouring spikes and the table itself show up in the reflections. Click to send a surge through the crown.",
  medium: "WebGL2 · raymarched liquid · Rosensweig threshold · softbox reflections",
  version: "2.1.0",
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
    noir: { background: "#1b1b1e", rimA: "#dfe8ff", rimB: "#ffffff", film: 0.15 },
    vermilion: { background: "#ff4a1c", rimA: "#ffe9dc", rimB: "#ffd0a8", film: 0.1 },
    cobalt: { background: "#2348ff", rimA: "#d7e2ff", rimB: "#9fd0ff", film: 0.2 },
    oil: { background: "#c9c6d4", film: 1, spikeHeight: 0.4, density: 3.4 },
    urchin: { density: 6.5, spikeHeight: 0.8, radius: 0.55, background: "#e6e2da" },
    pulse: { background: "#141417", pulse: 96, rimA: "#ff5a3c", rimB: "#5b8bff" },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(26% 24% at 50% 56%, #0a0a0c 70%, transparent 72%), radial-gradient(70% 70% at 45% 50%, #d9d7d2, #8d8b87)",
  guidance: {
    summary: "Studio-lit black ferrofluid that slides after the cursor and breaks into a crown of spikes.",
    use: ["Hero sections for launches, music or premium brands, on light or dark", "A showcase moment people screen-record and share"],
    avoid: ["Several instances on one page — raymarching is GPU-heavy"],
    notes: [
      "Raymarch steps and reflection bounces scale with the device tier, and resolution drops automatically on slow GPUs.",
      "background is the table and the backdrop, so match it to your page. Place headlines in the top third, clear of the spikes.",
      "pulse > 0 adds rhythmic surges without microphone access.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const res = new Float32Array(2), magnet = new Float32Array(2), body = new Float32Array(2), tail = new Float32Array(2), cam = new Float32Array(3);
    const mx = new Spring(0, { stiffness: 60, damping: 13 }), mz = new Spring(0, { stiffness: 60, damping: 13 });
    const power = new Spring(0, { stiffness: 46, damping: 7 });
    let width = 1, height = 1, lastPresses = -1, ring = 9;

    function camera() {
      const tilt = params.tilt;
      const angle = 0.18 + tilt * 1.25; // elevation in radians
      // Narrow stages step back so the pool always fits.
      const dist = 3.35 * Math.max(1, 1.15 / Math.max(0.3, width / height));
      cam[0] = 0; cam[1] = LOOK_Y + Math.sin(angle) * dist; cam[2] = Math.cos(angle) * dist;
    }

    /** Intersect a pointer ray with the y = 0 plane (same camera as the shader). */
    function pointerToPlane(x: number, y: number) {
      const aspect = width / height;
      const nx = (x * 2 - 1) * aspect, ny = y * 2 - 1;
      const fw = [-cam[0]!, LOOK_Y - cam[1]!, -cam[2]!];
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
      resize(w, h) { width = w; height = h; camera(); },
      update(next, changed) { params = next; if (changed.includes("tilt")) camera(); },
      frame(frame) {
        const ptr = frame.pointer;
        const dt = frame.delta || 1 / 60;
        const t = frame.time;
        let tx = 0, tz = 0, target = 0.9;
        const hit = ptr.inside && ptr.idle < 4 ? pointerToPlane(ptr.x, ptr.y) : null;
        const limit = Math.min(2.2, 1.25 * (width / height));
        if (hit) { tx = Math.max(-limit, Math.min(limit, hit[0])) * params.reach; tz = Math.max(-1.6, Math.min(1.3, hit[1])) * params.reach; target = ptr.down ? 1.3 : 1; }
        else if (params.roam) {
          tx = Math.sin(t * 0.41) * Math.min(0.5, limit * 0.4); tz = Math.sin(t * 0.29 + 1.4) * 0.25;
          target = 0.94 + 0.16 * Math.sin(t * 0.7);
        }
        if (lastPresses >= 0 && ptr.presses !== lastPresses) { ring = 0; power.impulse(2.2); }
        lastPresses = ptr.presses;
        ring = Math.min(9, ring + dt * 1.9);
        if (params.pulse > 0) {
          const beat = (t * params.pulse) / 60;
          target = target * 0.72 + Math.pow(0.5 + 0.5 * Math.cos(beat * Math.PI * 2), 5) * 0.5;
        }
        if (frame.index === 0) { mx.snap(tx); mz.snap(tz); power.snap(0.2); body[0] = tail[0] = tx; body[1] = tail[1] = tz; }
        mx.set(tx); mz.set(tz); power.set(target);
        magnet[0] = mx.step(dt); magnet[1] = mz.step(dt);
        // The pool is dragged by the magnet, and its tail by the pool.
        const visc = 1 - params.drag * 0.85;
        const kb = 1 - Math.exp(-dt * 14 * visc), kt = 1 - Math.exp(-dt * 4.5 * visc);
        for (let i = 0; i < 2; i++) { body[i] = body[i]! + (magnet[i]! - body[i]!) * kb; tail[i] = tail[i]! + (body[i]! - tail[i]!) * kt; }
        const strength = Math.max(0, power.step(dt)) * params.strength;
        res[0] = width; res[1] = height;
        ctx.output();
        program.use().uniforms({
          uRes: res, uMagnet: magnet, uBody: body, uTail: tail, uCamPos: cam, uTime: t, uStrength: strength,
          uRadius: params.radius, uHeight: params.spikeHeight, uDensity: params.density, uGloss: params.gloss, uFilm: params.film,
          uSteps: STEPS[ctx.quality], uBounce: BOUNCE[ctx.quality], uFocal: FOCAL, uRing: ring, uRingAmp: ring < 3 ? 0.55 * Math.exp(-ring * 1.4) : 0,
          uRimA: rgb(params.rimA), uRimB: rgb(params.rimB), uKey: rgb(params.key), uBg: rgb(params.background),
        });
        gl.fullscreen();
      },
    };
  },
});
