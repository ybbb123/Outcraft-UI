import { bridge, defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE } from "@outcraft/gl";
import { FONT_STACKS, fitFont, makeCanvas, splitLines } from "../_shared/canvas";

const MAX = 14;
const schema = {
  text: p.text("Outcraft", { label: "Magnet lettering", group: "Magnets", maxLength: 40, description: "Letters cut from a magnet under the sheet. Use \\n for a line break. Elements marked data-charge replace it." }),
  font: p.select("sans", ["sans", "serif", "mono"] as const, { label: "Font", group: "Magnets" }),
  cursor: p.select("bar", ["bar", "pole", "off"] as const, { label: "Cursor magnet", group: "Magnets", description: "What you hold under the sheet: a bar magnet with two ends, or a single pole. Click to flip it over." }),
  strength: p.number(1, { min: 0, max: 3, step: 0.01, label: "Cursor strength", group: "Magnets" }),
  roam: p.number(0.6, { min: 0, max: 2, step: 0.01, label: "Roam", group: "Magnets", description: "How the magnet drifts by itself while nobody holds it. 0 leaves only the lettering." }),
  spacing: p.number(6.5, { min: 4, max: 60, step: 0.5, unit: "px", label: "Spacing", group: "Filings" }),
  length: p.number(12, { min: 4, max: 60, step: 0.5, unit: "px", label: "Length", group: "Filings" }),
  thickness: p.number(1.7, { min: 0.6, max: 12, step: 0.1, unit: "px", label: "Thickness", group: "Filings" }),
  shape: p.select("filing", ["filing", "needle"] as const, { label: "Shape", group: "Filings", description: "Steel slivers, or compass needles with one painted end." }),
  gather: p.number(0.35, { min: 0, max: 1, step: 0.01, label: "Gather", group: "Filings", description: "Filings pile up where the field is strong and thin out to dust where it is weak." }),
  friction: p.number(0.45, { min: 0, max: 1, step: 0.01, label: "Friction", group: "Filings", description: "Low swings and overshoots like a compass; high creeps like sand." }),
  steel: p.color("#3a3c44", { label: "Metal", group: "Look" }),
  tint: p.color("#ff5a1f", { label: "Pole tint", group: "Look", description: "Colour picked up near a pole, or the painted end of a needle." }),
  tintAmount: p.number(1, { min: 0, max: 1, step: 0.01, label: "Tint amount", group: "Look" }),
  background: p.color("#0b0b0e", { label: "Sheet", group: "Look" }),
  shine: p.number(1.2, { min: 0, max: 2, step: 0.01, label: "Shine", group: "Look" }),
  shadow: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Shadow", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

/** The field at a point, in CSS px: point poles plus the lettering's own potential. zw.z = pull straight up. */
const FIELD = /* glsl */ `
uniform vec4 uPoles[${MAX}]; uniform float uCount, uText; uniform vec2 uSize; uniform sampler2D uLetters;
vec3 field(vec2 p) {
  float S = min(uSize.x, uSize.y);
  vec2 b = vec2(0.0); float up = 0.0;
  for (int i = 0; i < ${MAX}; i++) {
    if (float(i) >= uCount) break;
    vec4 c = uPoles[i];
    vec2 d = (p - c.xy) / S; float r2 = dot(d, d), core = c.w / S;
    // A pole sits a little under the sheet, so the field turns upright right above it.
    b += c.z * d / (r2 + core * core);
    up += abs(c.z) * core * 0.9 / (r2 + core * core);
  }
  if (uText > 0.0) {
    vec2 uv = vec2(p.x, uSize.y - p.y) / uSize, e = 1.5 / vec2(textureSize(uLetters, 0));
    float l = texture(uLetters, uv - vec2(e.x, 0)).r, r = texture(uLetters, uv + vec2(e.x, 0)).r;
    float d = texture(uLetters, uv - vec2(0, e.y)).r, u = texture(uLetters, uv + vec2(0, e.y)).r;
    b += vec2(l - r, u - d) * 60.0 * uText;
    up += pow(max(texture(uLetters, uv).r, 0.0), 2.0) * 16.0 * uText;
  }
  return vec3(b, up);
}`;

// State per filing: heading, spin, how far it stands up, how strongly it is held.
const SIM = `${HEADER}${HASH}${FIELD}
in vec2 vUv; out vec4 o;
uniform sampler2D uState; uniform vec2 uGrid, uKick; uniform float uDt, uFriction, uWave, uFlip, uReset;
void main() {
  ivec2 id = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uState, id, 0);
  vec2 h = hash22(vec2(id) + 3.7);
  vec2 p = (vec2(id) + 0.5 + (h - 0.5) * 0.9) / uGrid * uSize; p.y = uSize.y - p.y;
  vec3 f = field(p);
  float m = length(f.xy), hold = m / (m + 0.9);
  // Turning the magnet over sweeps outward from where it happened.
  float flipped = uFlip * (distance(p, uKick) < uWave ? 1.0 : -1.0);
  float want = atan(f.y * flipped, f.x * flipped) + (h.x - 0.5) * 0.5 * (1.0 - hold);
  if (uReset > 0.5) { o = vec4(want, 0.0, f.z / (f.z + m + 0.6), hold); return; }
  float a = s.x, w = s.y;
  float stiff = mix(150.0, 60.0, uFriction) * (0.12 + hold) * (0.7 + 0.6 * h.y);
  float damp = mix(1.6, 15.0, uFriction) + hold * 3.0;
  float turn = sin(want - a) + 0.35 * sin((want - a) * 0.5) * sign(cos((want - a) * 0.5));
  w += (turn * stiff - w * damp) * uDt; w = clamp(w, -40.0, 40.0);
  a += w * uDt; a = mod(a + 3.14159265, 6.2831853) - 3.14159265;
  float k = 1.0 - exp(-uDt * 9.0);
  o = vec4(a, w, mix(s.z, f.z / (f.z + m + 0.6), k), mix(s.w, hold, k));
}`;

const VERTEX = /* glsl */ `#version 300 es
precision highp float; precision highp int;
layout(location = 0) in vec2 position;
${HASH}
uniform sampler2D uState; uniform vec2 uGrid, uSize; uniform float uLength, uThick, uShadow, uDpr, uNeedle, uGather;
out vec2 vP; out vec3 vDir; out float vHalf, vRad, vHold, vTone, vLift;
void main() {
  int across = int(uGrid.x); ivec2 id = ivec2(gl_InstanceID % across, gl_InstanceID / across);
  vec4 s = texelFetch(uState, id, 0);
  vec2 h = hash22(vec2(id) + 3.7); float h2 = hash12(vec2(id) + 9.1);
  vec2 p = (vec2(id) + 0.5 + (h - 0.5) * 0.9 * (1.0 - uNeedle)) / uGrid * uSize; p.y = uSize.y - p.y;
  float up = s.z * (1.0 - uNeedle * 0.75);
  float el = up * 1.25;                                  // elevation off the sheet
  vec2 dir = vec2(cos(s.x), sin(s.x));
  vDir = vec3(dir * cos(el), sin(el));
  // Filings are a mix of splinters and dust; the field gathers them into longer chains.
  float near = smoothstep(uGather * 0.62, uGather * 0.62 + 0.38, s.w + (h.y - 0.5) * 0.16);
  float gather = mix(mix(1.0, h2 > 0.55 ? 0.16 : 0.42, uGather), 1.0, near);
  float size = mix((0.45 + 0.95 * h2 * h2 + 0.45 * s.w) * gather, 1.0, uNeedle);
  float L = uLength * size * 0.5;
  vHalf = L * cos(el); vRad = uThick * 0.5 * mix((0.75 + 0.5 * h.y) * mix(0.6, 1.0, gather), 1.0, uNeedle) * (1.0 + up * 0.5);
  vHold = s.w; vTone = h.y; vLift = sin(el);
  float pad = 1.5 + uShadow * 3.0;
  vP = position * vec2(vHalf + vRad + pad, vRad + pad);
  vec2 at = p + dir * vP.x + vec2(-dir.y, dir.x) * vP.y;
  if (uShadow > 0.5) at += vec2(1.0, 1.6) * (uThick * 0.55 + L * sin(el) * 0.7);
  vec2 clip = at / uSize * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

const DRAW = `${HEADER}
in vec2 vP; in vec3 vDir; in float vHalf, vRad, vHold, vTone, vLift; out vec4 o;
uniform float uShadow, uDpr, uShine, uNeedle, uTint, uShadowAmt; uniform vec3 uSteel, uAccent, uSheet;
void main() {
  float t = clamp(abs(vP.x) / max(vHalf, 0.01), 0.0, 1.0);
  // Splinters taper; compass needles are long diamonds.
  float r = vRad * mix(1.0 - 0.55 * t * t, max(1.0 - t, 0.0) * 1.6 + 0.02, uNeedle);
  float d = length(vec2(max(abs(vP.x) - vHalf, 0.0), vP.y)) - r;
  if (uShadow > 0.5) {
    float a = smoothstep(2.6, -1.2, d) * uShadowAmt * 0.42;
    o = vec4(uSheet * uSheet * 0.12 * a, a); return;
  }
  float a = clamp(0.5 - d * uDpr, 0.0, 1.0);
  if (a <= 0.0) discard;
  // A thin cylinder: light runs along it wherever it is square to the lamp.
  float across = clamp(vP.y / max(r, 0.2), -1.0, 1.0);
  vec3 side = normalize(vec3(-vDir.y, vDir.x, 0.0)), top = cross(side, vDir); top *= sign(top.z + 1e-4);
  vec3 n = normalize(side * across + top * sqrt(max(1.0 - across * across, 0.0)));
  vec3 L = normalize(vec3(-0.5, -0.75, 0.85)), H = normalize(L + vec3(0.0, 0.0, 1.0));
  float diff = max(dot(n, L), 0.0), th = dot(vDir, H);
  float spec = pow(sqrt(max(1.0 - th * th, 0.0)), 60.0) * pow(max(dot(n, H), 0.0), 6.0);
  vec3 base = mix(uSteel, uAccent, uNeedle > 0.5 ? step(0.0, vP.x) : uTint * smoothstep(0.35, 0.95, vHold));
  base *= uNeedle > 0.5 ? (vP.y > 0.0 ? 0.78 : 1.0) : 0.72 + 0.56 * vTone;
  vec3 col = base * (0.55 + 0.75 * diff) + vec3(1.0, 0.98, 0.94) * spec * uShine * (uNeedle > 0.5 ? 0.18 : 0.62);
  if (uNeedle > 0.5) { float pin = length(vP) - vRad * 0.42; col = mix(vec3(0.86, 0.78, 0.6) * (0.7 + 0.5 * smoothstep(1.0, -2.0, vP.x + vP.y)), col, smoothstep(-0.5, 0.5, pin * uDpr)); }
  o = vec4(col, 1.0) * a;
}`;

const SHEET = `${HEADER}${HASH}${NOISE}
in vec2 vUv; out vec4 o; uniform vec3 uSheet; uniform float uDpr;
void main() {
  vec2 q = gl_FragCoord.xy / uDpr;
  float fibre = snoise(vec3(q * vec2(0.35, 0.06), 1.0)) * 0.5 + snoise(vec3(q * 0.9, 4.0)) * 0.5;
  float light = 1.03 - 0.16 * dot(vUv - vec2(0.3, 0.75), vUv - vec2(0.3, 0.75));
  o = vec4(uSheet * light + fibre * 0.008 + (hash12(gl_FragCoord.xy) - 0.5) * 0.012, 1.0);
}`;

export const fieldLines = defineOriginal({
  slug: "field-lines",
  name: "Field Lines",
  tagline: "Thousands of steel filings, combed by the magnet under your cursor.",
  description:
    "A sheet of paper scattered with iron filings, and a magnet moving underneath. Every sliver is a small piece of steel with its own weight: it swings toward the real magnetic field, overshoots, settles, stands on end above a pole and catches the light when it turns square to the lamp. Lettering cut from a magnet writes itself in the filings, and any element on the page can be a pole too.",
  medium: "WebGL2 · GPU torsion simulation · magnetic field solve · anisotropic steel",
  version: "2.0.0",
  tags: {
    mood: ["tactile", "scientific", "editorial", "precise"],
    capability: ["particles", "simulation", "type", "layout-aware"],
    interaction: ["cursor", "click", "touch", "ambient"],
    use: ["hero", "wordmark", "feature diagram", "science brand", "section background"],
  },
  cost: "medium",
  schema,
  presets: {
    ember: {},
    filings: { steel: "#1b1c20", background: "#ece8df", tintAmount: 0, shine: 0.6, gather: 1, length: 13 },
    copper: { steel: "#c4622d", background: "#100d0c", shine: 1.5, tint: "#ffd9a0", tintAmount: 0.35, gather: 0.5, shadow: 0.7 },
    compass: { shape: "needle", text: "", spacing: 34, length: 29, thickness: 7.5, friction: 0.12, steel: "#f4f1ea", tint: "#e8391d", background: "#1d3a34", cursor: "pole", shine: 0.6, roam: 1 },
    cobalt: { steel: "#1736d8", tint: "#1736d8", background: "#f2efe8", shine: 0.35, gather: 1, length: 13 },
    bare: { text: "", roam: 1, strength: 1.6, steel: "#1b1c20", background: "#ece8df", tintAmount: 0, shine: 0.6, gather: 1 },
  },
  reducedMotion: "static",
  fallback: "radial-gradient(circle at 50% 50%, #ff5a1f, #3a1a10 35%, #0b0b0e 65%)",
  guidance: {
    summary: "Iron filings that spell a word in a magnetic field and swing toward the cursor's magnet.",
    use: ["Heroes for hardware, research, energy and design brands", "A short word or initials as a wordmark", "Making page elements feel connected: mark them data-charge"],
    avoid: ["Behind paragraphs of text", "Long phrases: one or two short words read best"],
    notes: [
      "Give any child data-charge=\"+\", \"-\" or a strength such as \"+2\" and it becomes a pole that follows layout; the lettering then steps aside.",
      "Clicking flips the magnet over, and the change sweeps outward.",
      "The lettering is drawn, not DOM text: keep a real heading in the page for screen readers.",
      "Reduced motion: the filings are drawn settled and still.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl, host = ctx.element;
    let params: Params = initial;
    const sim = gl.program(FULLSCREEN_VERTEX, SIM), draw = gl.program(VERTEX, DRAW), sheet = gl.program(FULLSCREEN_VERTEX, SHEET);
    const quad = gl.geometry([{ location: 0, data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 }], 4, raw.TRIANGLE_STRIP);
    const state = gl.pingPong(4, 4, { float: true, filter: "nearest" });
    const letters = gl.texture({ float: true, channels: 1 });
    letters.upload(new Float32Array([0]), 1, 1);
    const dom = bridge(host, { selector: "[data-charge]" });
    const poles = new Float32Array(MAX * 4), size = new Float32Array(2), grid = new Float32Array(2), kick = new Float32Array(2);
    let W = 1, H = 1, hasText = false, lettersKey = "", reset = 2, presses = -1, flip = 1, wave = 1e5, carry = 0;
    let mx = 0, my = 0, angle = 0.4, held = 0, first = true;

    /** The lettering's potential: a mask blurred at three widths, so the field reaches out from each edge. */
    function buildLetters() {
      const key = `${params.text}|${params.font}|${Math.round(W)}x${Math.round(H)}`;
      if (key === lettersKey) return;
      lettersKey = key;
      const lines = splitLines(params.text);
      hasText = lines.length > 0;
      if (!hasText) return;
      const w = 640, h = Math.max(32, Math.round((w * H) / W));
      const { ctx: c } = makeCanvas(w, h);
      const family = FONT_STACKS[params.font], weight = params.font === "serif" ? 400 : 700;
      const px = fitFont(c, lines, family, weight, w * 0.86, h * 0.62);
      c.font = `${weight} ${px}px ${family}`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = "#fff";
      const top = h / 2 - (lines.length * px * 0.95) / 2;
      lines.forEach((line, i) => c.fillText(line, w / 2, top + px * 0.95 * (i + 0.8)));
      const data = c.getImageData(0, 0, w, h).data, mask = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[(h - 1 - y) * w + x] = data[(y * w + x) * 4 + 3]! / 255;
      const blur = (src: Float32Array, r: number) => {
        let a = src, b = new Float32Array(w * h);
        for (let pass = 0; pass < 4; pass++) {
          const alongX = pass % 2 === 0, n = alongX ? w : h, m = alongX ? h : w, step = alongX ? 1 : w, line = alongX ? w : 1;
          const out = pass === 0 ? b : new Float32Array(w * h);
          for (let j = 0; j < m; j++) {
            let sum = 0;
            for (let i = -r; i <= r; i++) if (i >= 0 && i < n) sum += a[j * line + i * step]!;
            for (let i = 0; i < n; i++) {
              out[j * line + i * step] = sum / (2 * r + 1);
              if (i + r + 1 < n) sum += a[j * line + (i + r + 1) * step]!;
              if (i - r >= 0) sum -= a[j * line + (i - r) * step]!;
            }
          }
          a = out; b = out;
        }
        return a;
      };
      const near = blur(mask, 2), mid = blur(mask, 9), far = blur(mask, 34), out = new Float32Array(w * h);
      for (let i = 0; i < out.length; i++) out[i] = near[i]! * 0.42 + mid[i]! * 0.33 + far[i]! * 0.55;
      letters.upload(out, w, h);
    }
    function layout() {
      const cap = { low: 16000, medium: 42000, high: 80000 }[ctx.quality];
      const gap = Math.max(params.spacing, Math.sqrt((W * H) / cap));
      const c = Math.max(2, Math.round(W / gap)), r = Math.max(2, Math.round(H / gap));
      if (c !== grid[0] || r !== grid[1]) { grid[0] = c; grid[1] = r; state.resize(c, r); reset = 2; }
    }
    document.fonts?.ready.then(() => { lettersKey = ""; reset = Math.max(reset, ctx.reducedMotion ? 2 : 0); ctx.invalidate(); });

    return {
      update(next, changed) { params = next; if (changed.includes("shape")) reset = 2; ctx.invalidate(); },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 20), pt = frame.pointer;
        W = frame.width / frame.dpr; H = frame.height / frame.dpr;
        const S = Math.min(W, H), t = frame.time;
        size[0] = W; size[1] = H;
        layout();
        poles.fill(0);
        let n = 0;
        for (const item of dom.items) {
          if (n >= MAX - 2) break;
          const v = item.el.dataset.charge ?? "", num = parseFloat(v.replace("+", ""));
          const q = Number.isFinite(num) && num !== 0 ? num : v.trim().startsWith("-") ? -1 : 1, b = item.box;
          poles.set([b.x + b.w / 2, b.y + b.h / 2, q * 0.6, Math.max(14, Math.min(b.w, b.h) * 0.6)], n++ * 4);
        }
        if (!n) buildLetters();
        const text = n ? 0 : hasText ? 1 : 0;

        if (presses >= 0 && pt.presses !== presses && pt.inside) { flip = -flip; wave = 0; kick[0] = pt.x * W; kick[1] = (1 - pt.y) * H; }
        presses = pt.presses;
        wave += dt * Math.max(W, H) * 1.1;
        // The magnet: carried by the pointer, otherwise wandering by itself.
        const on = params.cursor !== "off";
        held += ((pt.inside ? 1 : 0) - held) * (1 - Math.exp(-dt * 5));
        const tx = pt.inside ? pt.x * W : W * (0.5 + 0.36 * Math.sin(t * 0.31 + 0.8)), ty = pt.inside ? (1 - pt.y) * H : H * (0.5 + 0.3 * Math.sin(t * 0.47 + 2.2));
        const ease = first ? 1 : 1 - Math.exp(-dt * (pt.inside ? 14 : 1.6)), px = mx, py = my;
        first = false;
        mx += (tx - mx) * ease; my += (ty - my) * ease;
        const vx = (mx - px) / Math.max(dt, 1e-3), vy = (my - py) / Math.max(dt, 1e-3), speed = Math.hypot(vx, vy);
        // A bar magnet trails behind the hand and turns slowly at rest.
        if (speed > 60) { let d = Math.atan2(vy, vx) - angle; d = Math.atan2(Math.sin(d), Math.cos(d)); angle += d * (1 - Math.exp(-dt * Math.min(speed / 90, 7))); }
        angle += dt * 0.35;
        const power = on ? params.strength * (held + (1 - held) * Math.min(params.roam, 1)) * (text ? 0.62 : 0.9) : 0;
        if (power > 0.001) {
          const core = S * 0.045;
          if (params.cursor === "bar") {
            const reach = S * 0.13, dx = Math.cos(angle) * reach, dy = Math.sin(angle) * reach;
            poles.set([mx + dx, my + dy, power, core], n++ * 4); poles.set([mx - dx, my - dy, -power, core], n++ * 4);
          } else poles.set([mx, my, power, core], n++ * 4);
        }

        const field = { uPoles: poles, uCount: n, uText: text, uSize: size, uLetters: letters };
        const shared = { ...field, uGrid: grid, uKick: kick, uWave: wave, uFlip: flip, uFriction: params.friction };
        carry = Math.min(carry + dt, 1 / 20);
        const still = ctx.reducedMotion || reset > 0;
        for (let i = 0; still ? i < 1 : carry >= 1 / 120; i++) {
          gl.bind(state.write);
          sim.use().uniforms({ ...shared, uState: state.read, uDt: 1 / 120, uReset: still ? 1 : 0 });
          gl.fullscreen(); state.swap(); carry -= 1 / 120;
        }
        if (reset > 0) reset--;

        const needle = params.shape === "needle" ? 1 : 0, bg = rgb(params.background);
        ctx.output();
        sheet.use().uniforms({ uSheet: bg, uDpr: frame.dpr });
        gl.fullscreen();
        raw.enable(raw.BLEND); raw.blendFunc(raw.ONE, raw.ONE_MINUS_SRC_ALPHA);
        quad.instances = grid[0]! * grid[1]!;
        for (const pass of params.shadow > 0 ? [1, 0] : [0]) {
          draw.use().uniforms({
            uState: state.read, uGrid: grid, uSize: size, uLength: params.length, uThick: params.thickness, uShadow: pass, uDpr: frame.dpr, uNeedle: needle, uGather: params.gather,
            uShine: params.shine, uTint: params.tintAmount, uShadowAmt: params.shadow, uSteel: rgb(params.steel), uAccent: rgb(params.tint), uSheet: bg,
          });
          quad.draw();
        }
        raw.disable(raw.BLEND);
      },
      dispose() { dom.dispose(); },
    };
  },
});
