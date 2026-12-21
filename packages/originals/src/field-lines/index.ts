import { bridge, defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER } from "@outcraft/gl";

const schema = {
  lines: p.number(14, { min: 4, max: 40, step: 1, label: "Lines per charge", group: "Field" }),
  flow: p.number(0.6, { min: 0, max: 3, step: 0.01, label: "Flow", group: "Field", description: "Speed of the pulses travelling along each line." }),
  cursor: p.select("positive", ["positive", "negative", "off"] as const, { label: "Cursor charge", group: "Field", description: "The cursor is a charge too. Click to flip its sign." }),
  equipotentials: p.number(0.25, { min: 0, max: 1, step: 0.01, label: "Equipotentials", group: "Field", description: "Faint rings of equal potential." }),
  lineWidth: p.number(1, { min: 0.4, max: 3, step: 0.05, label: "Line width", group: "Look" }),
  positive: p.color("#ff6b3d", { label: "Positive", group: "Look" }),
  negative: p.color("#3d7bff", { label: "Negative", group: "Look" }),
  background: p.color("#09090c", { label: "Background", group: "Look" }),
  glow: p.number(0.7, { min: 0, max: 2, step: 0.01, label: "Charge glow", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const MAX = 12;

const FRAGMENT = `${HEADER}${HASH}
in vec2 vUv; out vec4 o;
uniform vec2 uRes; uniform float uDpr, uTime, uLines, uFlow, uEq, uWidth, uGlow, uCount;
uniform vec4 uCharges[${MAX}]; // x, y in CSS px (y down), charge, radius
uniform vec3 uPos, uNeg, uBg;

void main() {
  vec2 p = vec2(gl_FragCoord.x / uDpr, uRes.y - gl_FragCoord.y / uDpr);
  float psi = 0.0, phi = 0.0, glow = 0.0, scale = min(uRes.x, uRes.y);
  vec2 e = vec2(0.0);
  for (int i = 0; i < ${MAX}; i++) {
    if (float(i) >= uCount) break;
    vec4 c = uCharges[i];
    // Whole lines per charge keep the stream function continuous across atan's branch cut.
    c.z = floor(c.z * uLines + 0.5) / uLines;
    if (c.z == 0.0) continue;
    vec2 d = (p - c.xy) / scale;
    float r2 = dot(d, d) + 1e-6;
    // Stream function: its contours are exactly the field lines of point charges in the plane.
    psi += c.z * atan(d.y, d.x) / 6.28318;
    phi -= c.z * 0.5 * log(r2);
    e += c.z * d / r2;
    float rr = sqrt(r2) * scale;
    glow += exp(-max(rr - c.w, 0.0) / (18.0 + c.w * 0.3)) * sign(c.z);
  }
  float n = psi * uLines;
  // Analytic pixel footprint: |grad psi| = |E| / 2pi. fwidth would spike on atan's branch cut and draw a false line.
  float fw = uLines * length(e) / (6.28318 * scale) * 1.4;
  float line = 1.0 - smoothstep(0.0, fw * uWidth * 1.2, abs(fract(n + 0.5) - 0.5));
  // Pulses travel along the lines, from + to -.
  float pulse = 0.35 + 0.65 * smoothstep(0.55, 1.0, fract(phi * 0.9 - uTime * uFlow));
  float strength = clamp(length(e) * 0.06, 0.0, 1.0);
  float eq = 1.0 - smoothstep(0.0, fwidth(phi * 3.0) * 1.2, abs(fract(phi * 3.0 + 0.5) - 0.5));
  vec3 tint = mix(uNeg, uPos, smoothstep(-2.0, 2.0, phi));
  vec3 col = uBg;
  col += tint * line * pulse * mix(0.35, 1.0, strength);
  col += tint * eq * uEq * 0.18;
  col += uPos * max(glow, 0.0) * uGlow * 0.5 + uNeg * max(-glow, 0.0) * uGlow * 0.5;
  col *= 1.0 - 0.3 * dot(vUv - 0.5, vUv - 0.5);
  o = vec4(col + (hash12(vUv * uRes + uTime) - 0.5) / 255.0, 1.0);
}`;

function demoMarkup() {
  const chip = (sign: string, label: string, x: number, y: number) =>
    `<div data-oc-demo data-charge="${sign}" style="position:absolute;left:${x}%;top:${y}%;transform:translate(-50%,-50%);font:500 13px/1 var(--font-sans,ui-sans-serif,system-ui);color:#f4f4f6;background:rgba(16,16,22,.82);border:1px solid rgba(255,255,255,.14);padding:10px 14px;border-radius:999px;white-space:nowrap;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)">${sign === "+" ? "＋" : "－"} ${label}</div>`;
  return chip("+", "Design", 24, 34) + chip("-", "Code", 72, 30) + chip("+", "Agents", 58, 72) + chip("-", "Ship", 28, 74);
}

export const fieldLines = defineOriginal({
  slug: "field-lines",
  name: "Field Lines",
  tagline: "Your page elements become charges. The field between them is drawn live.",
  description:
    "Mark elements with data-charge=\"+\" or \"-\" and they become point charges; the exact electric field lines between them are drawn per pixel from the stream function, with pulses flowing from positive to negative and faint equipotential rings. The cursor is a charge too: move it to bend the whole field, click to flip its sign. Elements stay fully interactive above it.",
  medium: "WebGL2 · analytic stream function · DOM charges via the bridge",
  version: "1.0.0",
  tags: {
    mood: ["technical", "scientific", "elegant", "playful"],
    capability: ["dom", "math", "shader", "background"],
    interaction: ["cursor", "click", "layout"],
    use: ["integrations section", "connections diagram", "feature map", "developer tools", "hero background"],
  },
  cost: "low",
  dom: "under",
  schema,
  presets: {
    dipole: {},
    blueprint: { positive: "#9ec5ff", negative: "#9ec5ff", background: "#0b2a6b", equipotentials: 0.5, glow: 0.3 },
    dense: { lines: 28, lineWidth: 0.7, flow: 1.2 },
    paper: { positive: "#c2410c", negative: "#1d4ed8", background: "#f4f1ea", glow: 0.25 },
    "still field": { flow: 0, cursor: "off", equipotentials: 0.6 },
  },
  reducedMotion: "static",
  fallback: "radial-gradient(40% 50% at 30% 40%, #2a1410, transparent), radial-gradient(40% 50% at 70% 60%, #0f1a33, transparent), #09090c",
  fallbackDemo: () => demoMarkup(),
  guidance: {
    summary: "Draws the electric field between page elements (data-charge=\"+\" / \"-\") and the cursor.",
    use: ["Integration or 'how it connects' sections", "Feature maps where items relate", "A living background behind a small set of chips or cards"],
    avoid: ["More than 12 charges", "Dense text over the busiest part of the field"],
    notes: [
      "Each element with data-charge becomes a charge; without any, direct children alternate + and −.",
      "data-charge can carry a strength, e.g. data-charge=\"+2\".",
      "Charges follow layout changes automatically (resize, reflow, added elements).",
      "Reduced motion: the field is drawn still.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const host = ctx.element;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const content = host.querySelector<HTMLElement>("[data-outcraft-content]") ?? host;
    let demo: HTMLElement[] = [];
    const own = [...content.children].filter(c => c instanceof HTMLElement && c.tagName !== "CANVAS" && !c.hasAttribute("data-oc-overlay"));
    if (own.length === 0) {
      const t = document.createElement("template");
      t.innerHTML = demoMarkup();
      demo = [...t.content.children] as HTMLElement[];
      content.append(...demo);
      // The demo chips are positioned against the content box.
      if (getComputedStyle(content).position === "static") content.style.position = "relative";
    }
    const hasCharges = () => host.querySelector("[data-charge]") !== null;
    const dom = bridge(host, { selector: hasCharges() ? "[data-charge]" : undefined });
    const charges = new Float32Array(MAX * 4), res = new Float32Array(2);
    let sign = 1, lastPresses = 0, cx = 0, cy = 0, cursorOn = 0;

    return {
      update(next, changed) { params = next; if (changed.includes("cursor")) sign = 1; },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 20), pt = frame.pointer;
        if (pt.presses !== lastPresses) { lastPresses = pt.presses; sign = -sign; }
        const W = frame.width / frame.dpr, H = frame.height / frame.dpr;
        charges.fill(0);
        let n = 0;
        for (const item of dom.items) {
          if (n >= MAX - 1) break;
          const raw = item.el.dataset.charge;
          let q = n % 2 === 0 ? 1 : -1;
          if (raw) { const v = parseFloat(raw.replace("+", "")); q = Number.isFinite(v) && v !== 0 ? v : raw.trim().startsWith("-") ? -1 : 1; }
          const b = item.box;
          charges.set([b.x + b.w / 2, b.y + b.h / 2, q, Math.min(b.w, b.h) / 2], n * 4);
          n++;
        }
        // The cursor charge eases in and out as the pointer enters and leaves.
        const want = params.cursor !== "off" && pt.inside ? 1 : 0;
        cursorOn += (want - cursorOn) * (1 - Math.exp(-dt * 6));
        cx += (pt.x * W - cx) * (1 - Math.exp(-dt * 12)); cy += ((1 - pt.y) * H - cy) * (1 - Math.exp(-dt * 12));
        if (cursorOn > 0.01) {
          const base = params.cursor === "negative" ? -1 : 1;
          charges.set([cx, cy, base * sign * cursorOn, 6], n * 4);
          n++;
        }
        res[0] = W; res[1] = H;
        ctx.output();
        program.use().uniforms({
          uRes: res, uDpr: frame.dpr, uTime: frame.time, uLines: params.lines, uFlow: ctx.reducedMotion ? 0 : params.flow,
          uEq: params.equipotentials, uWidth: params.lineWidth * frame.dpr, uGlow: params.glow, uCount: n, uCharges: charges,
          uPos: rgb(params.positive), uNeg: rgb(params.negative), uBg: rgb(params.background),
        });
        gl.fullscreen();
      },
      dispose() { dom.dispose(); for (const el of demo) el.remove(); },
    };
  },
});
