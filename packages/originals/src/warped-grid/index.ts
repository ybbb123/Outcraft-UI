import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { HEADER } from "@outcraft/gl";

const schema = {
  pattern: p.select("lines", ["lines", "checker", "dots"] as const, { label: "Pattern", group: "Grid", description: "What is printed on the sheet." }),
  density: p.number(22, { min: 6, max: 48, step: 1, label: "Density", group: "Grid", description: "Cells across the height." }),
  lineWidth: p.number(1, { min: 0.5, max: 4, step: 0.05, unit: "px", label: "Line width", group: "Grid" }),
  major: p.number(4, { min: 0, max: 10, step: 1, label: "Major lines", group: "Grid", description: "Every nth line is drawn heavier. 0 keeps them all equal." }),
  force: p.select("pull", ["pull", "push", "twist"] as const, { label: "Cursor force", group: "Force", description: "pull gathers the sheet, push magnifies it, twist winds it up." }),
  strength: p.number(0.28, { min: 0, max: 1, step: 0.01, label: "Strength", group: "Force" }),
  reach: p.number(0.18, { min: 0.08, max: 0.6, step: 0.01, label: "Reach", group: "Force", description: "Radius of the cursor's pull, as a share of the height." }),
  ripple: p.number(0.25, { min: 0, max: 2, step: 0.01, label: "Click ripple", group: "Force" }),
  tension: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Tension", group: "Material", description: "Tight sheets snap and ring; loose ones wallow." }),
  damping: p.number(0.85, { min: 0, max: 1, step: 0.01, label: "Damping", group: "Material", description: "High: eases back without a wobble. Low: rings like a drum skin." }),
  idle: p.boolean(true, { label: "Move when idle", group: "Material", description: "A slow, wandering pull keeps the sheet alive until the pointer arrives." }),
  line: p.color("#17171b", { label: "Ink", group: "Look" }),
  accent: p.color("#17171b", { label: "Strain", group: "Look", description: "Ink shifts toward this colour where the sheet is stretched or squeezed. Match it to the ink for a single-colour grid." }),
  background: p.color("#f3f1ec", { label: "Background", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

/** Displacement, sampled with a cubic B-spline so a coarse simulation still draws smooth curves. */
const FIELD = /* glsl */ `
uniform sampler2D uField; uniform vec2 uHalf, uNodes, uScale;
vec2 disp(vec2 p) {
  vec2 st = (p / uHalf * 0.5 + 0.5) * (uNodes - 1.0);
  vec2 i = floor(st), f = st - i;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (i - 0.5 + w1 / g0) / uNodes, b = (i + 1.5 + w3 / g1) / uNodes;
  return (textureLod(uField, a, 0.0).xy * g0.x + textureLod(uField, vec2(b.x, a.y), 0.0).xy * g1.x) * g0.y
       + (textureLod(uField, vec2(a.x, b.y), 0.0).xy * g0.x + textureLod(uField, b, 0.0).xy * g1.x) * g1.y;
}
float strainAt(vec2 p) {
  const float e = 0.012;
  vec2 dx = (disp(p + vec2(e, 0.0)) - disp(p - vec2(e, 0.0))) / (2.0 * e);
  vec2 dy = (disp(p + vec2(0.0, e)) - disp(p - vec2(0.0, e))) / (2.0 * e);
  return sqrt(dot(dx, dx) + dot(dy, dy));
}`;

const LINE_VERTEX = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 position; // t along the line, side
layout(location = 1) in vec3 aLine; // offset, axis, major
out float vSide, vStrain, vMajor, vWidth;
uniform float uWidth, uPx;
${FIELD}
vec2 at(float t) {
  vec2 p = aLine.y < 0.5 ? vec2(aLine.x, t * uHalf.y) : vec2(t * uHalf.x, aLine.x);
  return p + disp(p);
}
void main() {
  float t = position.x;
  vec2 a = at(t - 0.004), b = at(t + 0.004), p = at(t);
  vec2 dir = normalize(b - a + 1e-6);
  float w = uWidth * (aLine.z > 0.5 ? 1.9 : 1.0);
  p += vec2(-dir.y, dir.x) * position.y * (w * 0.5 + 1.0) * uPx;
  vSide = position.y * (w * 0.5 + 1.0); vWidth = w; vMajor = aLine.z;
  vec2 rest = aLine.y < 0.5 ? vec2(aLine.x, t * uHalf.y) : vec2(t * uHalf.x, aLine.x);
  vStrain = strainAt(rest);
  gl_Position = vec4(p * uScale, 0.0, 1.0);
}`;

const LINE_FRAGMENT = `${HEADER}
in float vSide, vStrain, vMajor, vWidth; out vec4 o;
uniform vec3 uInk, uAccent;
void main() {
  float a = clamp(vWidth * 0.5 + 0.5 - abs(vSide), 0.0, 1.0) * min(vWidth, 1.0);
  float heat = smoothstep(0.12, 0.95, vStrain);
  a *= mix(vMajor > 0.5 ? 0.9 : 0.42, 1.0, heat);
  o = vec4(mix(uInk, uAccent, heat), 1.0) * a;
}`;

const SHEET_VERTEX = /* glsl */ `#version 300 es
precision highp float;
in vec2 position;
out vec2 vRest; out float vStrain;
${FIELD}
void main() {
  vRest = position * uHalf; vStrain = strainAt(vRest);
  gl_Position = vec4((vRest + disp(vRest)) * uScale, 0.0, 1.0);
}`;

const SHEET_FRAGMENT = `${HEADER}
in vec2 vRest; in float vStrain; out vec4 o;
uniform vec3 uInk, uAccent; uniform float uDensity, uDots;
void main() {
  vec2 g = vRest * uDensity;
  float a;
  if (uDots > 0.5) {
    vec2 c = fract(g) - 0.5;
    float d = length(c), w = fwidth(length(g - floor(g) - 0.5));
    w = max(length(vec2(dFdx(g.x), dFdy(g.y))), 1e-4) * 0.75;
    a = 1.0 - smoothstep(-w, w, d - 0.17 - 0.2 * smoothstep(0.0, 1.0, vStrain));
  } else {
    // Box-filtered checker: exact coverage per pixel, so squeezed cells fade to grey instead of moiré.
    vec2 w = max(fwidth(g), 1e-4);
    vec2 i = 2.0 * (abs(fract((g - 0.5 * w) * 0.5) - 0.5) - abs(fract((g + 0.5 * w) * 0.5) - 0.5)) / w;
    a = 0.5 - 0.5 * i.x * i.y;
  }
  o = vec4(mix(uInk, uAccent, smoothstep(0.12, 0.95, vStrain)), 1.0) * a;
}`;

const NY = 40, SEGMENTS = 180, OVERSCAN = 1.3, STEP = 1 / 240;

export const warpedGrid = defineOriginal({
  slug: "warped-grid",
  name: "Warped Grid",
  tagline: "A flat, perfect grid, printed on something elastic.",
  description:
    "A front-facing grid drawn on a simulated elastic sheet. The cursor gathers it, magnifies it or winds it up; grab it and drag to stretch it by hand; let go and it eases flat again. By default it barely leans toward the pointer; turn up Strength and turn down Damping for a sheet that rings. Lines are real geometry at a constant width, so they stay crisp however hard the sheet is pulled.",
  medium: "WebGL2 · spring-mass sheet · cubic-smoothed line geometry",
  version: "2.1.0",
  tags: {
    mood: ["technical", "calm", "playful", "editorial"],
    capability: ["physics", "shader"],
    interaction: ["cursor", "drag", "click", "touch", "ambient"],
    use: ["hero background", "section divider", "event page", "developer tools", "AI product"],
  },
  cost: "low",
  schema,
  presets: {
    drafting: {},
    midnight: { background: "#08090d", line: "#c9d2ea", accent: "#c9d2ea" },
    checker: { pattern: "checker", density: 14, force: "push", strength: 0.4, reach: 0.28 },
    twist: { force: "twist", reach: 0.3, strength: 0.35, background: "#ff4a1c", line: "#ffffff", accent: "#ffffff", major: 0, density: 28 },
    blueprint: { background: "#1238c9", line: "#dfe7ff", accent: "#ffffff", major: 5, density: 30 },
    halftone: { pattern: "dots", density: 34, force: "push", reach: 0.24, background: "#e9e4d8" },
    lively: { strength: 0.8, reach: 0.24, ripple: 1, damping: 0.2, accent: "#ff3d14" },
  },
  reducedMotion: "slow",
  fallback: "linear-gradient(#17171b2e 1px, transparent 1px) 0 0 / 36px 36px, linear-gradient(90deg, #17171b2e 1px, #f3f1ec 1px) 0 0 / 36px 36px",
  guidance: {
    summary: "A flat, front-facing elastic grid that leans gently toward the cursor and settles.",
    use: ["Hero backgrounds for technical, AI or developer products", "Event and launch pages", "Behind short headlines where motion should feel physical but calm"],
    avoid: ["Behind long body text (lines compete with text)", "Dense data UIs"],
    notes: ["The simulation is a few thousand nodes and the drawing is plain geometry, so it is safe on phones.", "Turn off Move when idle for a still grid that only reacts to the visitor.", "The checker pattern is high contrast; keep it away from text and use it at section scale."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl;
    let params: Params = initial;
    const lines = gl.program(LINE_VERTEX, LINE_FRAGMENT), sheet = gl.program(SHEET_VERTEX, SHEET_FRAGMENT);
    const field = gl.texture({ float: true, channels: 2, filter: "linear" });

    // The sheet, in units of stage height. Displacement u, velocity v, both interleaved xy.
    let nx = 2, u = new Float32Array(0), v = new Float32Array(0), halfX = 1, width = 1, height = 1;
    const halfY = 0.5 * OVERSCAN;
    const strip = new Float32Array((SEGMENTS + 1) * 4);
    for (let i = 0; i <= SEGMENTS; i++) strip.set([(i / SEGMENTS) * 2 - 1, -1, (i / SEGMENTS) * 2 - 1, 1], i * 4);
    let grid: ReturnType<typeof gl.geometry> | null = null, gridKey = "";
    const quads: number[] = [];
    const MX = 128, MY = 80;
    for (let j = 0; j < MY; j++) for (let i = 0; i < MX; i++) {
      const x0 = (i / MX) * 2 - 1, x1 = ((i + 1) / MX) * 2 - 1, y0 = (j / MY) * 2 - 1, y1 = ((j + 1) / MY) * 2 - 1;
      quads.push(x0, y0, x1, y0, x0, y1, x1, y0, x1, y1, x0, y1);
    }
    const mesh = gl.geometry([{ location: 0, data: new Float32Array(quads), size: 2 }], quads.length / 2);

    function rebuildLines() {
      const key = `${halfX}|${params.density}|${params.major}`;
      if (key === gridKey) return;
      gridKey = key;
      grid?.dispose();
      const data: number[] = [], cell = 1 / params.density;
      const add = (axis: number, half: number) => {
        const n = Math.floor(half / cell);
        for (let i = -n; i <= n; i++) data.push(i * cell, axis, params.major > 0 && i % params.major === 0 ? 1 : 0);
      };
      add(0, halfX); add(1, halfY);
      grid = gl.geometry([
        { location: 0, data: strip, size: 2 },
        { location: 1, data: new Float32Array(data), size: 3, divisor: 1 },
      ], (SEGMENTS + 1) * 2, raw.TRIANGLE_STRIP);
      grid.instances = data.length / 3;
    }

    const cursor = { x: 0, y: 0, on: 0 }, grab = { x: 0, y: 0, dx: 0, dy: 0, on: 0 };
    let presses = -1, held = false, carry = 0;
    const half = new Float32Array(2), nodes = new Float32Array(2), scale = new Float32Array(2);

    function simulate(steps: number) {
      const h = (2 * halfY) / (NY - 1);
      const stiff = 0.35 + params.tension * 2.2;            // wave speed, in stage heights per second
      const spread = (stiff * stiff) / (h * h), home = 14 + params.tension * 60, drag = 1.2 + params.damping * 16;
      const r2 = params.reach * params.reach, twist = params.force === "twist", push = params.force === "push";
      const gain = params.strength * (push ? 1.15 : twist ? 2.6 : 0.86);
      for (let s = 0; s < steps; s++) {
        for (let j = 1; j < NY - 1; j++) for (let i = 1; i < nx - 1; i++) {
          const k = (j * nx + i) * 2;
          const x = (i / (nx - 1)) * 2 * halfX - halfX, y = (j / (NY - 1)) * 2 * halfY - halfY;
          let ax = spread * (u[k - 2]! + u[k + 2]! + u[k - nx * 2]! + u[k + nx * 2]! - 4 * u[k]!) - home * u[k]! - drag * v[k]!;
          let ay = spread * (u[k - 1]! + u[k + 3]! + u[k - nx * 2 + 1]! + u[k + nx * 2 + 1]! - 4 * u[k + 1]!) - home * u[k + 1]! - drag * v[k + 1]!;
          // The cursor pulls each point toward where a perfect lens would put it.
          if (cursor.on > 0.002) {
            const dx = x - cursor.x, dy = y - cursor.y, w = Math.exp(-(dx * dx + dy * dy) / (2 * r2));
            if (w > 0.002) {
              let tx: number, ty: number;
              if (twist) { const a = gain * w; const c = Math.cos(a) - 1, n = Math.sin(a); tx = dx * c - dy * n; ty = dx * n + dy * c; }
              else { const f = (push ? 1 : -1) * gain * w; tx = dx * f; ty = dy * f; }
              const hold = 900 * cursor.on * Math.min(1, w * 6);
              ax += hold * (tx - u[k]!); ay += hold * (ty - u[k + 1]!);
              ax -= 44 * cursor.on * w * v[k]!; ay -= 44 * cursor.on * w * v[k + 1]!;
            }
          }
          if (grab.on > 0.002) {
            const dx = x - grab.x, dy = y - grab.y, w = Math.exp(-(dx * dx + dy * dy) / (r2 * 1.1));
            if (w > 0.002) { const hold = 2600 * grab.on * w; ax += hold * (grab.dx * w - u[k]!); ay += hold * (grab.dy * w - u[k + 1]!); }
          }
          v[k] = v[k]! + ax * STEP; v[k + 1] = v[k + 1]! + ay * STEP;
        }
        for (let k = 0; k < u.length; k++) u[k] = u[k]! + v[k]! * STEP;
      }
    }

    return {
      resize(w, h) {
        width = w; height = h;
        halfX = halfY * (w / h);
        const n = Math.max(8, Math.min(120, Math.round(NY * (w / h))));
        if (n !== nx) { nx = n; u = new Float32Array(nx * NY * 2); v = new Float32Array(nx * NY * 2); }
      },
      update(next) { params = next; },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer, aspect = width / height;
        const px = (pt.x - 0.5) * aspect, py = pt.y - 0.5;
        const present = pt.inside && (held || pt.idle < 6);
        let gx = px, gy = py, goal = present ? 1 : 0;
        if (!present && params.idle) {
          const t = frame.time * 0.2;
          gx = Math.sin(t * 1.1) * Math.min(0.42, aspect * 0.28); gy = Math.sin(t * 1.7 + 0.8) * 0.2; goal = 0.85;
        }
        const follow = 1 - Math.exp(-dt * (present ? 8 : 2));
        if (cursor.on < 0.01) { cursor.x = gx; cursor.y = gy; }
        cursor.x += (gx - cursor.x) * follow; cursor.y += (gy - cursor.y) * follow;

        if (presses >= 0 && pt.presses !== presses && pt.inside) {
          held = true; grab.x = px; grab.y = py;
          // A click is a sharp radial kick; the sheet itself carries it outward as a wave.
          for (let j = 1; j < NY - 1; j++) for (let i = 1; i < nx - 1; i++) {
            const dx = (i / (nx - 1)) * 2 * halfX - halfX - px, dy = (j / (NY - 1)) * 2 * halfY - halfY - py;
            const r = Math.hypot(dx, dy) + 1e-4, ring = Math.exp(-Math.pow((r - 0.1) / 0.06, 2)) * params.ripple * 1.9, k = (j * nx + i) * 2;
            v[k] = v[k]! + (dx / r) * ring; v[k + 1] = v[k + 1]! + (dy / r) * ring;
          }
        }
        presses = pt.presses;
        if (!pt.down) held = false;
        if (held) {
          const dx = px - grab.x, dy = py - grab.y, d = Math.hypot(dx, dy), max = params.reach * (0.25 + params.strength * 0.85);
          // Resists more the further it is pulled, and never far enough to fold over itself.
          const k = d > 1e-4 ? (max * (1 - Math.exp(-d / max))) / d : 0;
          grab.dx = dx * k; grab.dy = dy * k;
        }
        const pulling = held && Math.hypot(px - grab.x, py - grab.y) > 0.015;
        grab.on = pulling ? 1 : grab.on * Math.exp(-dt * 60);
        cursor.on += ((pulling ? 0 : goal) - cursor.on) * (1 - Math.exp(-dt * (pulling ? 30 : 5)));

        carry = Math.min(carry + dt, STEP * 10);
        const steps = Math.floor(carry / STEP);
        carry -= steps * STEP;
        simulate(steps);
        field.upload(u, nx, NY);

        rebuildLines();
        half[0] = halfX; half[1] = halfY; nodes[0] = nx; nodes[1] = NY; scale[0] = 2 / aspect; scale[1] = 2;
        const bg = rgb(params.background);
        ctx.output();
        raw.clearColor(bg[0]!, bg[1]!, bg[2]!, 1);
        raw.clear(raw.COLOR_BUFFER_BIT);
        raw.enable(raw.BLEND);
        raw.blendFunc(raw.ONE, raw.ONE_MINUS_SRC_ALPHA);
        const shared = { uField: field, uHalf: half, uNodes: nodes, uScale: scale, uInk: rgb(params.line), uAccent: rgb(params.accent) };
        if (params.pattern === "lines") {
          lines.use().uniforms({ ...shared, uWidth: params.lineWidth * frame.dpr, uPx: 1 / height });
          grid!.draw();
        } else {
          sheet.use().uniforms({ ...shared, uDensity: params.density, uDots: params.pattern === "dots" ? 1 : 0 });
          mesh.draw();
        }
        raw.disable(raw.BLEND);
      },
    };
  },
});
