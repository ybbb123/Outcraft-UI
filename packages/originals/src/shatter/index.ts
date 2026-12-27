import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, type Geometry, type Texture } from "@outcraft/gl";
import { imageList } from "../_shared/series";
import { softShadow } from "../_shared/soft-shadow";
import { FIT } from "../_shared/subject";

const schema = {
  images: p.text("", { label: "Images", group: "Pictures", maxLength: 4000, description: "Comma-separated image URLs, up to 8. Empty uses the built-in series." }),
  after: p.select("next", ["next", "mend", "clear"] as const, { label: "Then", group: "Pictures", description: "next: the glass falls away and the next picture is behind it. mend: the pieces fly back together. clear: nothing is behind it but your own page." }),
  shards: p.number(130, { min: 20, max: 240, step: 1, label: "Shards", group: "Break" }),
  force: p.number(1, { min: 0.2, max: 3, step: 0.01, label: "Force", group: "Break" }),
  spin: p.number(1, { min: 0, max: 3, step: 0.01, label: "Spin", group: "Break" }),
  thickness: p.number(1, { min: 0.2, max: 4, step: 0.05, label: "Glass thickness", group: "Break" }),
  gravity: p.number(1, { min: 0, max: 2.5, step: 0.01, label: "Gravity", group: "Break" }),
  hang: p.number(0.9, { min: 0, max: 6, step: 0.1, unit: "s", label: "Hang time", group: "Timing", description: "How long the pieces float in slow motion before they fall or fly back." }),
  mode: p.select("loop", ["loop", "click", "manual"] as const, { label: "Trigger", group: "Timing", description: "loop: breaks on its own every few seconds, and on click. click: only when pressed. manual: only when you change Broken." }),
  broken: p.boolean(false, { label: "Broken", group: "Timing", description: "For manual: on breaks the glass, off plays it backwards until it is whole." }),
  at: p.vec2([0.5, 0.5], { min: 0, max: 1, label: "Blow lands at", group: "Timing", description: "For manual: where the cracks start, from the left and from the top." }),
  rest: p.number(2.2, { min: 0.5, max: 12, step: 0.1, unit: "s", label: "Rest", group: "Timing", description: "Time on each picture before the loop breaks it." }),
  edge: p.color("#8fe0cf", { label: "Glass edge", group: "Look", description: "Colour of the cut edges, where glass shows its own tint." }),
  gloss: p.number(0.8, { min: 0, max: 2, step: 0.01, label: "Reflections", group: "Look" }),
  shadow: p.number(0.7, { min: 0, max: 1, step: 0.01, label: "Shadow", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const VERTEX = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;    // stage position, stage heights
layout(location = 1) in vec4 aUv;     // picture uv, distance to the cut, face kind (0 front, 1 back, 2 edge)
layout(location = 2) in vec4 aNormal; // world normal, bevel tilt
uniform float uAspect, uCam; uniform vec2 uDrop;
out vec4 vUv; out vec4 vN; out vec3 vP;
void main() {
  float s = uCam / max(uCam - aPos.z, 0.25);
  vec2 q = aPos.xy * s;
  // As a shadow it slides away from the lamp the further the piece has come forward.
  if (uDrop.x != 0.0) q = aPos.xy + uDrop * (0.012 + max(aPos.z, 0.0) * 0.5);
  vUv = aUv; vN = aNormal; vP = aPos;
  gl_Position = vec4(q.x / (uAspect * 0.5), q.y / 0.5, 0.0, 1.0);
}`;

const GLASS = `${HEADER}${FIT}
in vec4 vUv; in vec4 vN; in vec3 vP; out vec4 o;
uniform sampler2D uTex; uniform float uTexAspect, uAspect, uGloss, uFlat; uniform vec3 uEdge;
// A dark studio with two long softboxes and a window: what the pieces catch as they turn.
float studio(vec3 r) {
  float a = smoothstep(0.22, 0.05, abs(r.x * 0.8 + r.y * 0.6 - 0.62)) * smoothstep(-0.1, 0.4, r.z);
  float b = smoothstep(0.10, 0.02, abs(r.x + 0.55)) * smoothstep(0.7, 0.2, abs(r.y));
  vec2 w = abs(vec2(r.x - 0.1, r.y - 0.75)); float c = smoothstep(0.26, 0.2, w.x) * smoothstep(0.16, 0.1, w.y) * step(0.0, r.z);
  return a * 0.8 + b * 0.7 + c;
}
void main() {
  if (uFlat > 0.5) { o = vec4(1.0); return; }
  vec3 n = normalize(vN.xyz), v = normalize(vec3(-vP.xy, 2.4 - vP.z));
  vec2 t = fitUv(vUv.xy, uAspect, uTexAspect, 0.0);
  float kind = vUv.w;
  if (kind > 1.5) {
    // The cut edge: bright, tinted, with the picture's colour carried through it.
    vec3 c = textureLod(uTex, t, 5.0).rgb;
    float l = 0.5 + 0.6 * abs(dot(n, normalize(vec3(-0.4, 0.7, 0.6))));
    o = vec4(mix(uEdge, c, 0.35) * l + studio(reflect(-v, n)) * 0.5 * uGloss, 1.0); return;
  }
  if (kind > 0.5) n = -n;
  float cut = vUv.z, px = fwidth(cut) + 1e-5;
  // Glass bends the print as it tilts; the three colours part company a little.
  vec2 bend = n.xy * 0.02;
  vec3 col = vec3(texture(uTex, t + bend).r, texture(uTex, t + bend * 1.35).g, texture(uTex, t + bend * 1.7).b);
  if (kind > 0.5) col = col * 0.8 + uEdge * 0.07;
  float lit = dot(n, normalize(vec3(-0.35, 0.55, 0.9))) / normalize(vec3(-0.35, 0.55, 0.9)).z;
  col *= clamp(0.62 + 0.38 * lit, 0.5, 1.25);
  float fres = 0.06 + 0.94 * pow(1.0 - max(dot(n, v), 0.0), 5.0), tilt = smoothstep(0.0, 0.12, 1.0 - n.z);
  col += studio(reflect(-v, n)) * uGloss * (0.14 + fres) * tilt;
  // A ground bevel along every cut: one side catches the lamp, the other loses it.
  float bevel = 1.0 - smoothstep(0.0, max(0.0042, px * 1.4), cut), line = 1.0 - smoothstep(0.0, px * 1.3, cut);
  col = mix(col, col * (1.0 + vN.w * 0.75) + uEdge * max(vN.w, 0.0) * 0.32, bevel);
  col += uEdge * line * (0.16 + 0.35 * max(vN.w, 0.0));
  o = vec4(col, 1.0);
}`;

const PICTURE = `${HEADER}${HASH}${FIT}
in vec2 vUv; out vec4 o; uniform sampler2D uTex, uSoft; uniform float uTexAspect, uAspect, uShadow, uZoom, uClear;
void main() {
  // With your page behind it there is no picture to darken, so the shadow is a dark film over the page.
  if (uClear > 0.0) { float a = texture(uSoft, vUv).r * uShadow * uClear * 0.54; o = vec4(vec3(0.10, 0.02, 0.07) * a, a); return; }
  vec3 c = texture(uTex, fitUv((vUv - 0.5) / uZoom + 0.5, uAspect, uTexAspect, 0.0)).rgb;
  float s = texture(uSoft, vUv).r * uShadow;
  o = vec4(c * mix(vec3(1.0), vec3(0.20, 0.18, 0.24), s) + (hash12(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

type Point = [number, number];
interface Shard { poly: Point[]; cx: number; cy: number; vx: number; vy: number; vz: number; ax: number; ay: number; az: number; spin: number; delay: number; z: number; alt: number[] }

/** Clip a convex polygon to the half-plane closer to `a` than to `b`. */
function clip(poly: Point[], ax: number, ay: number, bx: number, by: number) {
  const nx = bx - ax, ny = by - ay, c = (bx * bx + by * by - ax * ax - ay * ay) / 2, out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i]!, p1 = poly[(i + 1) % poly.length]!, d0 = p0[0] * nx + p0[1] * ny - c, d1 = p1[0] * nx + p1[1] * ny - c;
    if (d0 <= 0) out.push(p0);
    if ((d0 <= 0) !== (d1 <= 0)) { const t = d0 / (d0 - d1); out.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t]); }
  }
  return out;
}
const smooth = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * x * (x * (x * 6 - 15) + 10); };
const CAM = 2.4, MAX_VERTS = 240 * 14 * 9;

export const shatter = defineOriginal({
  slug: "shatter",
  name: "Shatter",
  tagline: "Tap the glass. The picture breaks, hangs in the air, and falls away to the next.",
  description:
    "The picture is printed on a sheet of real glass. Tap it and cracks run out from your finger in rings and rays, the way glass actually fails; the pieces lift toward you in slow motion, turning in the studio lights with thick green edges, then drop out of frame and leave the next picture behind them, or fly back and mend without a seam.",
  medium: "WebGL2 · radial fracture · extruded glass shards · studio reflections · soft shadows",
  version: "2.1.0",
  tags: {
    mood: ["dramatic", "bold", "cinematic", "playful"],
    capability: ["image", "3d", "transition", "gallery"],
    interaction: ["click", "touch", "ambient"],
    use: ["launch hero", "campaign", "error or 404 page", "reveal moment", "game and music"],
  },
  cost: "low",
  schema,
  presets: {
    glass: {},
    mend: { after: "mend", hang: 1.6 },
    "bullet time": { hang: 3.5, force: 0.8, spin: 0.5, shards: 200 },
    "plate glass": { shards: 44, thickness: 3.2, spin: 0.7, force: 0.8 },
    "zero gravity": { gravity: 0, hang: 2.4, after: "mend", spin: 1.4 },
    "on click": { mode: "click" },
    "your page behind": { after: "clear", shards: 60, thickness: 2 },
  },
  reducedMotion: "static",
  fallback: "linear-gradient(135deg, #ff8fb0, #c2314f 55%, #0f3d2e)",
  guidance: {
    summary: "A picture on glass that shatters from the point you tap and falls away to the next picture, or mends.",
    use: ["Launch and campaign heroes", "Playful 404 pages", "A dramatic step between two states or pictures"],
    avoid: ["Content that must stay readable at all times", "Frequent automatic breaks on calm pages (use mode: click)"],
    notes: ["Tap anywhere: the cracks start there.", "outcraft:change fires on the host with { index } when a new picture is revealed.", "outcraft:break fires with { index } as the glass gives way.", "after: clear needs one picture. It leaves the canvas empty, so put your real content under it and give the canvas pointer-events: none.", "mode: manual lets a button break the glass (broken: true, at: where) and put it back (broken: false).", "Images must be CORS-enabled when hosted elsewhere.", "Reduced motion: a tap simply shows the next picture."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl, host = ctx.element;
    let params: Params = initial;
    const glass = gl.program(VERTEX, GLASS), picture = gl.program(FULLSCREEN_VERTEX, PICTURE), soft = softShadow(ctx, 260);
    const pos = new Float32Array(MAX_VERTS * 3), uv = new Float32Array(MAX_VERTS * 4), nor = new Float32Array(MAX_VERTS * 4);
    const geometry: Geometry = gl.geometry([{ location: 0, data: pos, size: 3, dynamic: true }, { location: 1, data: uv, size: 4, dynamic: true }, { location: 2, data: nor, size: 4, dynamic: true }], 0, raw.TRIANGLES);
    interface Pic { tex: Texture; aspect: number; ready: boolean }
    let pics: Pic[] = [], key: string | null = null, disposed = false, shards: Shard[] = [], aspect = 1.6, current = 0, breaking = false, t = 0, idle = 0, presses = -1, last = 0, gone = false, back = false, asked = false;
    const drop = new Float32Array(2);

    function load() {
      if (params.images === key) return;
      key = params.images; current = 0; breaking = gone = back = false;
      for (const q of pics) q.tex.dispose();
      pics = imageList(params.images).map(src => {
        const pic: Pic = { tex: gl.texture({ flipY: true, mipmaps: true }), aspect: 1.6, ready: false };
        pic.tex.upload(new Uint8Array([24, 24, 28, 255]), 1, 1);
        ctx.loadImage(src).then(img => { if (disposed || !pics.includes(pic)) return; pic.tex.upload(img); pic.aspect = img.naturalWidth / Math.max(1, img.naturalHeight); pic.ready = true; ctx.invalidate(); }).catch(() => {});
        return pic;
      });
    }
    load();

    /** Glass fails in rays from the blow, joined by rings: small splinters at the centre, long blades further out. */
    function fracture(x: number, y: number) {
      const hw = aspect / 2 + 0.002, hh = 0.502, seeds: Point[] = [], rnd = ctx.random, far = Math.hypot(Math.abs(x) + hw, Math.abs(y) + hh);
      const rays = Math.max(7, Math.round(Math.sqrt(params.shards) * 1.25)), rings = Math.max(3, Math.ceil(params.shards / rays * 1.5)), twist = rnd() * 6.28;
      for (let k = 0; k < rings; k++) {
        const r = 0.02 + far * Math.pow((k + 0.5) / rings, 1.75);
        for (let j = 0; j < rays; j++) {
          const a = twist + ((j + (k % 2) * 0.32 + (rnd() - 0.5) * 0.62) / rays) * Math.PI * 2, q = r * (0.82 + rnd() * 0.36), sx = x + Math.cos(a) * q, sy = y + Math.sin(a) * q;
          if (Math.abs(sx) < hw && Math.abs(sy) < hh && seeds.length < 240) seeds.push([sx, sy]);
        }
      }
      shards = [];
      last = 0;
      seeds.forEach(([ax, ay], i) => {
        let poly: Point[] = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
        for (let j = 0; j < seeds.length && poly.length; j++) if (j !== i) poly = clip(poly, ax, ay, seeds[j]![0], seeds[j]![1]);
        if (poly.length < 3 || poly.length > 13) poly = poly.slice(0, 13);
        if (poly.length < 3) return;
        let cx = 0, cy = 0;
        for (const q of poly) { cx += q[0]; cy += q[1]; }
        cx /= poly.length; cy /= poly.length;
        const alt = poly.map((a, m) => { const b = poly[(m + 1) % poly.length]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return Math.abs((b[0] - a[0]) * (cy - a[1]) - (b[1] - a[1]) * (cx - a[0])) / l; });
        const dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy) + 0.03, near = Math.exp(-d * 2.2), f = params.force, size = Math.sqrt(alt.reduce((a, b) => a + b, 0) / alt.length);
        // It tumbles about an axis across its path; big pieces turn slowly, splinters whirl.
        const axis: [number, number, number] = [-dy / d + (rnd() - 0.5) * 0.9, dx / d + (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.7], al = Math.hypot(...axis) || 1;
        const delay = d * 0.16 + rnd() * 0.03;
        last = Math.max(last, delay);
        shards.push({ poly, cx, cy, alt, vx: (dx / d) * f * (0.25 + 0.75 * near) * (0.6 + rnd() * 0.8), vy: (dy / d) * f * (0.25 + 0.75 * near) * (0.6 + rnd() * 0.8) + 0.12 * f, vz: f * (0.35 + 1.5 * near) * (0.5 + rnd()), ax: axis[0] / al, ay: axis[1] / al, az: axis[2] / al, spin: ((0.9 + rnd() * 2.2) * 0.32) / Math.max(size, 0.1), delay, z: 0 });
      });
    }
    const tell = (name: string) => host.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: { index: current } }));
    function hit(x: number, y: number) { fracture(x, y); breaking = true; back = false; t = 0; tell("outcraft:break"); }
    const over = () => last + params.hang + (params.after === "mend" ? 1.2 : params.gravity > 0.2 ? 1.25 : 1.6);

    /** Each piece's own clock: a sharp crack, slow motion while it hangs, then real time again. */
    function flight(local: number) {
      if (local <= 0) return 0;
      const open = 0.2 * (1 - Math.exp(-local * 11)) + 0.075 * Math.min(local, params.hang), after = local - params.hang;
      if (after <= 0) return open;
      return params.after === "mend" ? open * (1 - smooth(after / 1.15)) : open + after * after * 1.15 + after * 0.075;
    }
    function build(): number {
      const H = 0.0085 * params.thickness;
      let v = 0;
      const order = shards.map(s => { const q = flight(t - s.delay); s.z = s.vz * q; return [s, q] as const; }).sort((a, b) => a[0].z - b[0].z);
      const put = (x: number, y: number, z: number, cut: number, kind: number, nx: number, ny: number, nz: number, tilt: number) => {
        pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
        uv[v * 4 + 2] = cut; uv[v * 4 + 3] = kind;
        nor[v * 4] = nx; nor[v * 4 + 1] = ny; nor[v * 4 + 2] = nz; nor[v * 4 + 3] = tilt; v++;
      };
      for (const [s, q] of order) {
        const g = params.gravity * 1.9 * q * q, X = s.cx + s.vx * q, Y = s.cy + s.vy * q - g, Z = s.z;
        if (Y < -1.6 || Z > CAM - 0.3) continue;
        const ang = s.spin * params.spin * q * 3.4, c = Math.cos(ang), sn = Math.sin(ang), k = 1 - c, { ax, ay, az } = s;
        const m0 = c + ax * ax * k, m1 = ax * ay * k - az * sn, m2 = ax * az * k + ay * sn, m3 = ay * ax * k + az * sn, m4 = c + ay * ay * k, m5 = ay * az * k - ax * sn, m6 = az * ax * k - ay * sn, m7 = az * ay * k + ax * sn, m8 = c + az * az * k;
        const at = (p0: Point, h: number, cut: number, kind: number, nx: number, ny: number, nz: number, tilt: number) => {
          const lx = p0[0] - s.cx, ly = p0[1] - s.cy;
          uv[v * 4] = p0[0] / aspect + 0.5; uv[v * 4 + 1] = p0[1] + 0.5;
          put(m0 * lx + m1 * ly + m2 * h + X, m3 * lx + m4 * ly + m5 * h + Y, m6 * lx + m7 * ly + m8 * h + Z, cut, kind, nx, ny, nz, tilt);
        };
        const n = s.poly.length, mid: Point = [s.cx, s.cy], facing = m2 * -X + m5 * -Y + m8 * (CAM - Z) > 0;
        // Convex, so drawing only the faces that look at you needs no depth buffer.
        for (let i = 0; i < n; i++) {
          const a = s.poly[i]!, b = s.poly[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = (b[1] - a[1]) / l, ey = -(b[0] - a[0]) / l;
          const nx = m0 * ex + m1 * ey, ny = m3 * ex + m4 * ey, nz = m6 * ex + m7 * ey;
          if (q > 0.002 && nx * (-X) + ny * (-Y) + nz * (CAM - Z) > 0) { at(a, 0, 1, 2, nx, ny, nz, 0); at(b, 0, 1, 2, nx, ny, nz, 0); at(b, -H, 1, 2, nx, ny, nz, 0); at(a, 0, 1, 2, nx, ny, nz, 0); at(b, -H, 1, 2, nx, ny, nz, 0); at(a, -H, 1, 2, nx, ny, nz, 0); }
        }
        for (let i = 0; i < n; i++) {
          const a = s.poly[i]!, b = s.poly[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = (b[1] - a[1]) / l, ey = -(b[0] - a[0]) / l, sign = facing ? 1 : -1;
          const tilt = ((m0 * ex + m1 * ey) * -0.5 + (m3 * ex + m4 * ey) * 0.86) * Math.min(1, 0.55 + q * 4), h = facing ? 0 : -H, kind = facing ? 0 : 1;
          at(mid, h, s.alt[i]!, kind, m2, m5, m8, tilt * sign); at(a, h, 0, kind, m2, m5, m8, tilt * sign); at(b, h, 0, kind, m2, m5, m8, tilt * sign);
        }
      }
      geometry.count = v;
      geometry.write(0, pos.subarray(0, v * 3)); geometry.write(1, uv.subarray(0, v * 4)); geometry.write(2, nor.subarray(0, v * 4));
      return v;
    }

    return {
      resize(w, h) {
        if (Math.abs(w / h - aspect) > 0.001) { if (breaking && params.after === "clear") gone = !back; breaking = back = false; shards = []; }
        aspect = w / h;
      },
      update(next) { params = next; load(); },
      frame(frame) {
        const n = pics.length, dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer, pressed = presses >= 0 && pt.presses !== presses && pt.inside;
        presses = pt.presses;
        const clear = params.after === "clear", manual = params.mode === "manual", ready = pics[current % n]!.ready;
        const reveal = () => { if (params.after === "next" && n > 1) { current = (current + 1) % n; tell("outcraft:change"); } };
        const strike = () => manual ? hit((params.at[0] - 0.5) * aspect, 0.5 - params.at[1]) : hit((pt.x - 0.5) * aspect, pt.y - 0.5);
        const mendNow = () => { if (!shards.length) fracture((params.at[0] - 0.5) * aspect, 0.5 - params.at[1]); gone = false; breaking = back = true; t = over(); };
        if (!clear) gone = back = false;
        if (ctx.reducedMotion) {
          breaking = false;
          if (clear) gone = manual ? params.broken : pressed ? !gone : gone; else if (pressed) reveal();
        } else if (!breaking) {
          idle += dt;
          if (gone) { if (manual ? !params.broken : params.mode === "loop" && idle > params.rest) mendNow(); }
          else if (!ready && (clear || manual)) idle = 0;
          else if (manual) { if (params.broken && (clear || !asked)) strike(); asked = params.broken; }
          else if (pressed) strike();
          else if (params.mode === "loop" && idle > params.rest) hit((ctx.random() - 0.5) * aspect * 0.55, (ctx.random() - 0.35) * 0.5);
        } else if (back) {
          // Backwards: quick up from the floor, slow while they gather, then the last crack closes with a snap.
          t -= dt * (t > last + params.hang ? 1.5 : t > 0.5 ? 1.9 : 0.8);
          if (manual && params.broken) back = false;
          else if (t <= 0) { breaking = back = false; idle = 0; tell("outcraft:change"); }
        } else {
          t += dt; asked = params.broken;
          if (manual && clear && !params.broken) back = true;
          else if (t > over() || (params.after === "next" && pressed && !manual && t > 0.5)) {
            breaking = false; idle = 0; gone = clear;
            if (clear) tell("outcraft:change"); else reveal();
            if (pressed && !manual && !clear) strike();
          }
        }
        const a = pics[current % n]!, b = breaking && params.after === "next" ? pics[(current + 1) % n]! : a, verts = breaking ? build() : 0;
        // Nothing of ours left to draw: the page shows through.
        if (clear && !breaking && (gone || !ready)) { ctx.output(); gl.clear(); return; }
        raw.disable(raw.CULL_FACE);
        const uniforms = { uTex: a.tex, uTexAspect: a.aspect, uAspect: aspect, uEdge: rgb(params.edge), uGloss: params.gloss, uCam: CAM };
        drop[0] = 0.55; drop[1] = -0.75;
        soft.render(aspect, () => { if (verts && params.shadow > 0) { glass.use().uniforms({ ...uniforms, uDrop: drop, uFlat: 1 }); geometry.draw(); } });
        drop.fill(0);
        ctx.output();
        // The next picture drifts forward as the glass clears, so the space behind has depth.
        const settle = breaking && params.after === "next" ? 1.08 - 0.08 * smooth(t / (params.hang + 1.2)) : 1, empty = breaking && params.after === "mend";
        picture.use().uniforms({ uTex: b.tex, uTexAspect: b.aspect, uAspect: aspect, uSoft: soft.texture, uShadow: params.shadow, uZoom: settle, uClear: clear && breaking ? 1 : 0 });
        if (empty) gl.clear(0.035, 0.035, 0.045, 1); else gl.fullscreen();
        if (verts) { glass.use().uniforms({ ...uniforms, uDrop: drop, uFlat: 0 }); geometry.draw(); }
      },
      dispose() { disposed = true; },
    };
  },
});
