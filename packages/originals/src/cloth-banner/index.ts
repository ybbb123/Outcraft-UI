import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { HEADER, type Geometry } from "@outcraft/gl";
import { poster } from "../_shared/posters";
import { subject } from "../_shared/subject";

const schema = {
  subject: p.select("type", ["type", "art", "landscape", "product"] as const, { label: "Built-in print", group: "Print" }),
  text: p.text("OUTCRAFT\\nSUMMER 27", { label: "Text", group: "Print", maxLength: 40 }),
  image: p.image("", { label: "Image", group: "Print" }),
  hang: p.select("banner", ["banner", "flag", "sheet"] as const, { label: "Hang", group: "Cloth", description: "banner: pinned along the top. flag: on a pole at the left. sheet: held at four corners." }),
  wind: p.number(0.6, { min: 0, max: 2, step: 0.01, label: "Wind", group: "Air" }),
  gusts: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Gusts", group: "Air" }),
  weight: p.number(1, { min: 0.3, max: 2.5, step: 0.01, label: "Weight", group: "Cloth", description: "Heavier cloth hangs straighter and swings slower." }),
  stiffness: p.number(0.6, { min: 0.1, max: 1, step: 0.01, label: "Stiffness", group: "Cloth" }),
  push: p.number(1, { min: 0, max: 3, step: 0.01, label: "Cursor push", group: "Air" }),
  sheen: p.number(0.5, { min: 0, max: 1.5, step: 0.01, label: "Sheen", group: "Look", description: "Satin highlight on the folds." }),
  background: p.color("#0c0c10", { label: "Background", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const COLS = 44, ROWS = 28;

const VERTEX = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec3 aNormal;
uniform float uAspect;
out vec2 vUv; out vec3 vN; out float vZ;
void main() {
  float cam = 3.0, s = cam / (cam - aPos.z);
  gl_Position = vec4(aPos.x * s / (uAspect * 0.5), aPos.y * s / 0.5, 0.0, 1.0);
  vUv = aUv; vN = aNormal; vZ = aPos.z;
}`;

const FRAGMENT = `${HEADER}
in vec2 vUv; in vec3 vN; in float vZ; out vec4 o;
uniform sampler2D uTex; uniform float uSheen; uniform vec3 uBg;
void main() {
  vec3 n = normalize(vN);
  bool front = gl_FrontFacing;
  if (!front) n = -n;
  vec3 tex = texture(uTex, vUv).rgb;
  // Woven texture: a fine cross-hatch modulating the print.
  float weave = 0.94 + 0.06 * sin(vUv.x * 900.0) * sin(vUv.y * 600.0);
  vec3 l = normalize(vec3(-0.4, 0.6, 0.8));
  float diff = max(dot(n, l), 0.0) * 0.62 + 0.46;
  // Anisotropic satin sheen along the folds.
  vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, h), 0.0), 18.0) * uSheen;
  vec3 col = tex * weave * diff + spec * 0.35;
  if (!front) col = mix(col * 0.55, uBg, 0.25);
  o = vec4(col, 1.0);
}`;

export const clothBanner = defineOriginal({
  slug: "cloth-banner",
  name: "Cloth Banner",
  tagline: "Your print on real cloth, moving in the wind and swaying from your cursor.",
  description:
    "A woven banner simulated as a Verlet mass-spring grid: it hangs from a top rail, a flag pole or four corners, ripples in gusting wind and parts around the cursor like a hand brushing fabric. Folds are lit with soft diffuse light and a satin sheen, and you see the darker back when it turns over.",
  medium: "Verlet cloth (CPU) · per-vertex normals · lit textured mesh",
  version: "1.0.0",
  tags: {
    mood: ["tactile", "festive", "warm", "editorial"],
    capability: ["simulation", "image", "typography", "3d"],
    interaction: ["cursor", "touch", "ambient"],
    use: ["event and festival", "campaign hero", "fashion and textiles", "announcement banner", "sports and clubs"],
  },
  cost: "low",
  schema,
  presets: {
    banner: {},
    flag: { hang: "flag", wind: 1.2, gusts: 0.9, subject: "art" },
    sheet: { hang: "sheet", wind: 0.4, push: 2, subject: "landscape" },
    silk: { weight: 0.5, stiffness: 0.35, sheen: 1.2, wind: 0.9 },
    canvas: { weight: 2, stiffness: 0.95, sheen: 0.1, wind: 0.5 },
  },
  reducedMotion: "static",
  fallback: "linear-gradient(180deg, #1c1d26, #0c0c10)",
  guidance: {
    summary: "A printed cloth banner, flag or sheet simulated in wind; the cursor pushes the fabric.",
    use: ["Event, festival and sports pages", "Campaign and fashion heroes", "A playful announcement"],
    avoid: ["Text that must be read while it moves (keep prints bold and short)", "Tiny containers"],
    notes: ["image: any CORS-enabled image becomes the print.", "The simulation is a 44×28 grid on the CPU; it costs well under a millisecond.", "Reduced motion: the cloth settles and stays still."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl;
    let params: Params = initial;
    const program = gl.program(VERTEX, FRAGMENT);
    const subj = subject(ctx);
    const sync = () => subj.sync(params.image, `${params.subject}|${params.text}`, () => poster(params.subject, 1400, 900, params.subject === "type"
      // Natural canvas with ink-to-cobalt type: reads on dark and light pages alike.
      ? { text: params.text, seed: 8, palette: ["#efe9dd", "#101010", "#315bff", "#101010"] }
      : { text: params.text, seed: 1 }));
    sync();

    const N = COLS * ROWS;
    const P = new Float32Array(N * 3), prev = new Float32Array(N * 3), rest = new Float32Array(N * 3), normals = new Float32Array(N * 3);
    const pinned = new Uint8Array(N);
    const tris = (COLS - 1) * (ROWS - 1) * 2;
    const vPos = new Float32Array(tris * 9), vUv = new Float32Array(tris * 6), vN = new Float32Array(tris * 9);
    // UVs never change: write them once.
    {
      let k = 0;
      for (let y = 0; y < ROWS - 1; y++) for (let x = 0; x < COLS - 1; x++) {
        for (const [i, j] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y], [x + 1, y + 1], [x, y + 1]] as const) {
          vUv[k++] = i / (COLS - 1); vUv[k++] = 1 - j / (ROWS - 1);
        }
      }
    }
    const geometry: Geometry = gl.geometry([
      { location: 0, data: vPos, size: 3, dynamic: true },
      { location: 1, data: vUv, size: 2 },
      { location: 2, data: vN, size: 3, dynamic: true },
    ], tris * 3, raw.TRIANGLES);
    let aspect = 1, w = 1, h = 1, hangKey = "", t = 0;
    const springs: [number, number, number][] = [];

    function layout() {
      const key = `${params.hang}|${aspect.toFixed(3)}`;
      if (key === hangKey) return;
      hangKey = key;
      // Cloth sized to the frame, keeping the print's aspect.
      const cw = Math.min(aspect * 0.78, 0.78 * (subj.aspect || 1.5)), ch = cw / (subj.aspect || 1.5);
      w = cw; h = Math.min(ch, 0.8);
      const x0 = -w / 2, y0 = params.hang === "sheet" ? h / 2 : 0.42;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x;
        rest[i * 3] = x0 + (x / (COLS - 1)) * w; rest[i * 3 + 1] = y0 - (y / (ROWS - 1)) * h; rest[i * 3 + 2] = 0;
        P.set([rest[i * 3]!, rest[i * 3 + 1]!, 0], i * 3); prev.set([rest[i * 3]!, rest[i * 3 + 1]!, 0], i * 3);
        pinned[i] = params.hang === "banner" ? (y === 0 && x % 4 === 0 ? 1 : 0)
          : params.hang === "flag" ? (x === 0 && (y === 0 || y === ROWS - 1 || y % 6 === 0) ? 1 : 0)
          : ((x === 0 || x === COLS - 1) && (y === 0 || y === ROWS - 1) ? 1 : 0);
      }
      springs.length = 0;
      const link = (a: number, b: number) => springs.push([a, b, Math.hypot(rest[a * 3]! - rest[b * 3]!, rest[a * 3 + 1]! - rest[b * 3 + 1]!)]);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x;
        if (x < COLS - 1) link(i, i + 1);
        if (y < ROWS - 1) link(i, i + COLS);
        if (x < COLS - 2) link(i, i + 2); // bending
        if (y < ROWS - 2) link(i, i + COLS * 2);
      }
    }

    function simulate(dt: number, px: number, py: number, pin: number) {
      const g = -0.9 * params.weight;
      const damping = 0.985;
      const gust = 0.6 + 0.4 * Math.sin(t * 0.7) * Math.sin(t * 1.9 + 1) * params.gusts;
      for (let i = 0; i < N; i++) {
        if (pinned[i]) continue;
        const k = i * 3;
        const x = P[k]!, y = P[k + 1]!, z = P[k + 2]!;
        // Wind pushes into the cloth with travelling turbulence.
        const turb = Math.sin(x * 6 + t * 3.1) * Math.cos(y * 5 - t * 2.3) * params.gusts;
        let ax = params.wind * gust * (params.hang === "flag" ? 1.8 : 0.25), ay = g, az = params.wind * (turb * 0.9 + gust * 0.35);
        // The cursor: a soft push away from the hand.
        const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
        // A hand-sized push: strongest under the cursor, gone a short way off.
        if (pin > 0) { const f = params.push * pin * Math.exp(-d2 / 0.012); az -= f * 3.2; ax += dx * f * 6; ay += dy * f * 6; }
        ax /= params.weight; az /= params.weight;
        const nx = x + (x - prev[k]!) * damping + ax * dt * dt;
        const ny = y + (y - prev[k + 1]!) * damping + ay * dt * dt;
        const nz = z + (z - prev[k + 2]!) * damping + az * dt * dt;
        prev[k] = x; prev[k + 1] = y; prev[k + 2] = z;
        P[k] = nx; P[k + 1] = ny; P[k + 2] = nz;
      }
      const iters = Math.round(3 + params.stiffness * 9);
      for (let it = 0; it < iters; it++) {
        for (const [a, b, len] of springs) {
          const ka = a * 3, kb = b * 3;
          const dx = P[kb]! - P[ka]!, dy = P[kb + 1]! - P[ka + 1]!, dz = P[kb + 2]! - P[ka + 2]!;
          const d = Math.hypot(dx, dy, dz) || 1e-6;
          const diff = (d - len) / d * 0.5;
          const wa = pinned[a] ? 0 : 1, wb = pinned[b] ? 0 : 1, sum = wa + wb || 1;
          P[ka] = P[ka]! + dx * diff * (wa / sum) * 2; P[ka + 1] = P[ka + 1]! + dy * diff * (wa / sum) * 2; P[ka + 2] = P[ka + 2]! + dz * diff * (wa / sum) * 2;
          P[kb] = P[kb]! - dx * diff * (wb / sum) * 2; P[kb + 1] = P[kb + 1]! - dy * diff * (wb / sum) * 2; P[kb + 2] = P[kb + 2]! - dz * diff * (wb / sum) * 2;
        }
      }
    }

    function upload() {
      normals.fill(0);
      const tri = (a: number, b: number, c: number) => {
        const ax = P[b * 3]! - P[a * 3]!, ay = P[b * 3 + 1]! - P[a * 3 + 1]!, az = P[b * 3 + 2]! - P[a * 3 + 2]!;
        const bx = P[c * 3]! - P[a * 3]!, by = P[c * 3 + 1]! - P[a * 3 + 1]!, bz = P[c * 3 + 2]! - P[a * 3 + 2]!;
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        for (const i of [a, b, c]) { normals[i * 3] = normals[i * 3]! + nx; normals[i * 3 + 1] = normals[i * 3 + 1]! + ny; normals[i * 3 + 2] = normals[i * 3 + 2]! + nz; }
      };
      for (let y = 0; y < ROWS - 1; y++) for (let x = 0; x < COLS - 1; x++) {
        const i = y * COLS + x;
        tri(i, i + COLS, i + 1); tri(i + 1, i + COLS, i + COLS + 1);
      }
      let k = 0, m = 0;
      for (let y = 0; y < ROWS - 1; y++) for (let x = 0; x < COLS - 1; x++) {
        const i = y * COLS + x;
        for (const j of [i, i + 1, i + COLS, i + 1, i + COLS + 1, i + COLS]) {
          vPos[k] = P[j * 3]!; vPos[k + 1] = P[j * 3 + 1]!; vPos[k + 2] = P[j * 3 + 2]!;
          const nx = normals[j * 3]!, ny = normals[j * 3 + 1]!, nz = normals[j * 3 + 2]!, l = Math.hypot(nx, ny, nz) || 1;
          vN[m] = nx / l; vN[m + 1] = ny / l; vN[m + 2] = -nz / l;
          k += 3; m += 3;
        }
      }
      geometry.write(0, vPos); geometry.write(2, vN);
    }

    let settled = 0;
    return {
      resize(cw, chh) { aspect = cw / chh; layout(); },
      update(next, changed) {
        params = next;
        if (changed.some(k => k === "image" || k === "subject" || k === "text")) { sync(); hangKey = ""; }
        if (changed.includes("hang")) hangKey = "";
      },
      frame(frame) {
        layout();
        const pt = frame.pointer;
        const dt = Math.min(frame.delta, 1 / 30);
        t += dt;
        const px = (pt.x - 0.5) * aspect, py = pt.y - 0.5;
        // Reduced motion: let it settle under gravity alone, then hold still.
        const sub = ctx.reducedMotion ? (settled++ < 1 ? 120 : 0) : 2;
        const wind = params.wind;
        if (ctx.reducedMotion) params = { ...params, wind: 0, gusts: 0 };
        for (let i = 0; i < sub; i++) simulate(1 / 120, px, py, !ctx.reducedMotion && pt.inside ? 1 : 0);
        if (ctx.reducedMotion) params = { ...params, wind };
        upload();
        ctx.output();
        const bg = rgb(params.background);
        gl.clear(bg[0], bg[1], bg[2], 1);
        raw.disable(raw.CULL_FACE);
        program.use().uniforms({ uTex: subj.texture, uAspect: aspect, uSheen: params.sheen, uBg: bg });
        geometry.draw();
      },
      dispose() { geometry.dispose(); },
    };
  },
});
