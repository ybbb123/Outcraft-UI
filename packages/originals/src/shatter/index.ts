import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { HEADER, type Geometry } from "@outcraft/gl";
import { poster } from "../_shared/posters";
import { FIT, subject } from "../_shared/subject";

const schema = {
  subject: p.select("type", ["type", "product", "art", "landscape", "portrait"] as const, { label: "Built-in subject", group: "Subject" }),
  text: p.text("BREAK\\nTHROUGH", { label: "Text", group: "Subject", maxLength: 40 }),
  image: p.image("", { label: "Image", group: "Subject" }),
  shards: p.number(90, { min: 20, max: 200, step: 1, label: "Shards", group: "Break" }),
  force: p.number(1, { min: 0.2, max: 3, step: 0.01, label: "Force", group: "Break" }),
  spin: p.number(1, { min: 0, max: 3, step: 0.01, label: "Spin", group: "Break" }),
  hang: p.number(1.6, { min: 0, max: 8, step: 0.1, label: "Hang time", group: "Timing", description: "Seconds the pieces float before they reassemble." }),
  mode: p.select("loop", ["loop", "click"] as const, { label: "Trigger", group: "Timing", description: "loop: breaks on its own every few seconds (and on click). click: only when pressed." }),
  edge: p.color("#d6e4ff", { label: "Edge light", group: "Look" }),
  back: p.color("#15161c", { label: "Back face", group: "Look" }),
  background: p.color("#0a0a0d", { label: "Background", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const VERTEX = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec3 aBary;
layout(location = 3) in vec2 aShade; // light, crack glow
out vec2 vUv; out vec3 vBary; out vec2 vShade;
void main() { vUv = aUv; vBary = aBary; vShade = aShade; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAGMENT = `${HEADER}${FIT}
in vec2 vUv; in vec3 vBary; in vec2 vShade; out vec4 o;
uniform sampler2D uTex; uniform float uTexAspect, uAspect; uniform vec3 uEdge, uBack, uBg;
void main() {
  vec2 t = fitUv(vUv, uAspect, uTexAspect, 0.0);
  vec3 col = mix(uBg, texture(uTex, t).rgb, inside01(t));
  float light = vShade.x;
  if (light < 0.0) col = uBack * (0.6 - light * 0.6); // seeing the back of the shard
  else col *= 0.55 + 0.6 * light;
  // The cell border is the fan edge opposite the centre vertex.
  float rim = 1.0 - smoothstep(0.0, fwidth(vBary.x) * 1.6, vBary.x);
  col += uEdge * rim * vShade.y * 1.2;
  col += uEdge * pow(max(light, 0.0), 24.0) * 0.6;
  o = vec4(col, 1.0);
}`;

interface Shard { cx: number; cy: number; poly: [number, number][]; dx: number; dy: number; dz: number; ax: number; ay: number; az: number; spin: number; delay: number; tri: number; z: number; }

// Clip a convex polygon to the half-plane closer to `a` than to `b`.
function clip(poly: [number, number][], ax: number, ay: number, bx: number, by: number) {
  const nx = bx - ax, ny = by - ay, c = (bx * bx + by * by - ax * ax - ay * ay) / 2;
  const out: [number, number][] = [];
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i]!, p1 = poly[(i + 1) % poly.length]!;
    const d0 = p0[0] * nx + p0[1] * ny - c, d1 = p1[0] * nx + p1[1] * ny - c;
    if (d0 <= 0) out.push(p0);
    if ((d0 <= 0) !== (d1 <= 0)) { const t = d0 / (d0 - d1); out.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t]); }
  }
  return out;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const shatter = defineOriginal({
  slug: "shatter",
  name: "Shatter",
  tagline: "Click and the picture cracks into glass, hangs in the air, and mends.",
  description:
    "The subject is cut into Voronoi shards. A click (or the loop) sends a crack out from that point: the pieces nearest it break first and fly outward, tumbling in 3D with lit faces, glowing edges and dark backs, hang weightless for a moment, then fall back into place perfectly. Pieces are depth-sorted every frame, so it stays correct from any angle.",
  medium: "WebGL2 · Voronoi fracture · CPU rigid-body choreography · depth-sorted shards",
  version: "1.0.0",
  tags: {
    mood: ["dramatic", "bold", "cinematic", "playful"],
    capability: ["image", "typography", "3d", "transition"],
    interaction: ["click", "touch", "ambient"],
    use: ["launch hero", "campaign", "error or 404 page", "reveal moment", "game and music"],
  },
  cost: "low",
  schema,
  presets: {
    glass: {},
    fine: { shards: 180, force: 0.7, spin: 0.6 },
    chunks: { shards: 28, force: 1.4, spin: 1.6 },
    "slow motion": { force: 0.5, spin: 0.4, hang: 4 },
    "on click": { mode: "click", subject: "product" },
  },
  reducedMotion: "static",
  fallback: "linear-gradient(135deg, #1a1c26, #0a0a0d)",
  guidance: {
    summary: "Breaks an image or headline into 3D glass shards from the click point, then reassembles it.",
    use: ["Launch and campaign heroes", "Playful 404 pages", "A dramatic reveal between states"],
    avoid: ["Content that must stay readable at all times", "Frequent automatic breaks on calm pages (use mode: click)"],
    notes: ["Click anywhere to break it from that point.", "Up to about 200 shards stays cheap: geometry is tiny and sorted on the CPU.", "Reduced motion: the intact picture."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl;
    let params: Params = initial;
    const program = gl.program(VERTEX, FRAGMENT);
    const subj = subject(ctx);
    let shards: Shard[] = [];
    let geometry: Geometry | null = null;
    let pos = new Float32Array(0), uv = new Float32Array(0), bary = new Float32Array(0), shade = new Float32Array(0);
    let width = 1, height = 1, aspect = 1, built = "", phase: "rest" | "break" = "rest", t = 0, idle = 0, lastPresses = 0;
    let impactX = 0, impactY = 0;
    const sync = () => subj.sync(params.image, `${params.subject}|${params.text}`, () => poster(params.subject, 1400, 1000, { text: params.text, seed: 6 }));
    sync();

    function build() {
      const key = `${params.shards}|${aspect.toFixed(3)}`;
      if (key === built) return;
      built = key;
      const n = params.shards, hw = aspect / 2;
      const seeds: [number, number][] = [];
      // Jittered grid plus a denser cluster near the centre, like real glass.
      for (let i = 0; i < n; i++) {
        const r = Math.pow(ctx.random(), i < n * 0.35 ? 1.6 : 0.8) * 0.75, a = ctx.random() * Math.PI * 2;
        seeds.push([Math.max(-hw, Math.min(hw, Math.cos(a) * r * aspect * 0.75)), Math.max(-0.5, Math.min(0.5, Math.sin(a) * r * 0.75))]);
      }
      shards = [];
      let tris = 0;
      for (let i = 0; i < n; i++) {
        let poly: [number, number][] = [[-hw, -0.5], [hw, -0.5], [hw, 0.5], [-hw, 0.5]];
        const [ax, ay] = seeds[i]!;
        for (let j = 0; j < n && poly.length; j++) if (j !== i) poly = clip(poly, ax, ay, seeds[j]![0], seeds[j]![1]);
        if (poly.length < 3) continue;
        let cx = 0, cy = 0;
        for (const q of poly) { cx += q[0]; cy += q[1]; }
        cx /= poly.length; cy /= poly.length;
        const axis = [ctx.random() - 0.5, ctx.random() - 0.5, ctx.random() - 0.5];
        const al = Math.hypot(axis[0]!, axis[1]!, axis[2]!) || 1;
        shards.push({ cx, cy, poly, dx: 0, dy: 0, dz: 0, ax: axis[0]! / al, ay: axis[1]! / al, az: axis[2]! / al, spin: (ctx.random() * 2 - 1), delay: 0, tri: tris, z: 0 });
        tris += poly.length;
      }
      const verts = tris * 3;
      pos = new Float32Array(verts * 2); uv = new Float32Array(verts * 2); bary = new Float32Array(verts * 3); shade = new Float32Array(verts * 2);
      geometry?.dispose();
      geometry = gl.geometry([
        { location: 0, data: pos, size: 2, dynamic: true },
        { location: 1, data: uv, size: 2, dynamic: true },
        { location: 2, data: bary, size: 3, dynamic: true },
        { location: 3, data: shade, size: 2, dynamic: true },
      ], verts, raw.TRIANGLES);
    }

    function breakAt(x: number, y: number) {
      impactX = x; impactY = y; phase = "break"; t = 0;
      for (const s of shards) {
        const dx = s.cx - x, dy = s.cy - y, d = Math.hypot(dx, dy) + 0.05;
        s.delay = d * 0.22;
        // Outward, strongest near the impact, but the pieces stay in frame to hang there.
        const f = Math.min(0.55, 0.1 + 0.05 / d) * params.force;
        s.dx = (dx / d) * f * (0.6 + ctx.random() * 0.6);
        s.dy = (dy / d) * f * (0.6 + ctx.random() * 0.6);
        // Toward the camera, but never through it.
        s.dz = Math.min(1.1, (0.25 + ctx.random() * 0.55) * params.force * (0.5 + 0.5 * Math.min(1, 0.3 / d)));
      }
    }

    const cam = 3;
    function emit() {
      const breakDur = 0.9, hang = params.hang, back = 1.2;
      const total = breakDur + hang + back;
      // Back to front by depth: painter's order without a depth buffer.
      const order = shards.map(s => {
        const lt = phase === "rest" ? 0 : Math.max(0, t - s.delay);
        let e = 0;
        if (phase === "break") {
          if (lt < breakDur + hang) e = easeOut(Math.min(1, lt / breakDur)) + Math.min(lt, breakDur + hang) * 0.04;
          else e = (1 + (breakDur + hang) * 0.04) * (1 - easeInOut(Math.min(1, (lt - breakDur - hang) / back)));
        }
        s.z = s.dz * e;
        return { s, e };
      }).sort((a, b) => a.s.z - b.s.z);
      let v = 0;
      const crack = phase === "break" ? Math.max(0, 1 - Math.abs(t - 0.15) / 0.35) : 0;
      for (const { s, e } of order) {
        const ang = s.spin * params.spin * e * 2.4;
        const c = Math.cos(ang), sn = Math.sin(ang), k = 1 - c;
        const { ax, ay, az } = s;
        // Rodrigues rotation matrix.
        const m = [c + ax * ax * k, ax * ay * k - az * sn, ax * az * k + ay * sn, ay * ax * k + az * sn, c + ay * ay * k, ay * az * k - ax * sn, az * ax * k - ay * sn, az * ay * k + ax * sn, c + az * az * k];
        const nz = m[8]!, nx = m[2]!, ny = m[5]!;
        const light = nz < 0 ? nz : Math.max(0, nx * -0.35 + ny * 0.45 + nz * 0.82);
        const glow = crack * Math.max(0, 1 - Math.hypot(s.cx - impactX, s.cy - impactY) * 1.4) + (e > 0.02 ? 0.5 : 0);
        const tx = s.cx + s.dx * e, ty = s.cy + s.dy * e - e * e * 0.05, tz = s.z;
        const put = (px: number, py: number, b0: number, b1: number, b2: number) => {
          const lx = px - s.cx, ly = py - s.cy;
          const wx = m[0]! * lx + m[1]! * ly + tx, wy = m[3]! * lx + m[4]! * ly + ty, wz = m[6]! * lx + m[7]! * ly + tz;
          const sc = cam / Math.max(0.8, cam - wz);
          pos[v * 2] = (wx * sc) / (aspect / 2); pos[v * 2 + 1] = (wy * sc) / 0.5;
          uv[v * 2] = px / aspect + 0.5; uv[v * 2 + 1] = py + 0.5;
          bary[v * 3] = b0; bary[v * 3 + 1] = b1; bary[v * 3 + 2] = b2;
          shade[v * 2] = light; shade[v * 2 + 1] = glow;
          v++;
        };
        for (let i = 0; i < s.poly.length; i++) {
          const a = s.poly[i]!, b = s.poly[(i + 1) % s.poly.length]!;
          put(s.cx, s.cy, 1, 0, 0); put(a[0], a[1], 0, 1, 0); put(b[0], b[1], 0, 0, 1);
        }
      }
      if (phase === "break" && t > total + Math.max(...shards.map(s => s.delay))) { phase = "rest"; idle = 0; }
    }

    return {
      resize(w, h) { width = w; height = h; aspect = w / h; build(); },
      update(next, changed) {
        params = next;
        if (changed.some(k => k === "image" || k === "subject" || k === "text")) sync();
        if (changed.includes("shards")) { phase = "rest"; build(); }
      },
      frame(frame) {
        build();
        if (!geometry) return;
        const dt = Math.min(frame.delta, 1 / 20), pt = frame.pointer;
        const pressed = pt.presses !== lastPresses;
        lastPresses = pt.presses;
        if (!ctx.reducedMotion) {
          if (pressed && phase === "rest") breakAt((pt.x - 0.5) * aspect, pt.y - 0.5);
          idle += dt;
          if (params.mode === "loop" && phase === "rest" && idle > 2.4) breakAt((ctx.random() - 0.5) * aspect * 0.5, (ctx.random() - 0.5) * 0.5);
          if (phase === "break") t += dt;
        }
        emit();
        for (let i = 0; i < 4; i++) geometry.write(i, [pos, uv, bary, shade][i]!);
        ctx.output();
        const bg = rgb(params.background);
        gl.clear(bg[0], bg[1], bg[2], 1);
        raw.disable(raw.CULL_FACE);
        program.use().uniforms({ uTex: subj.texture, uTexAspect: subj.aspect, uAspect: width / height, uEdge: rgb(params.edge), uBack: rgb(params.back), uBg: bg });
        geometry.draw();
      },
      dispose() { geometry?.dispose(); },
    };
  },
});
