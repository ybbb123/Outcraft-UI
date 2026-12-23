import { bridge, defineOriginal, layoutBox, p, rgb, type ParamsOf } from "@outcraft/core";
import { HEADER, HASH, cssMatrix, frame as frameMatrix, m4, multiply, perspective, rotationX, v3, view, type Geometry, type V3 } from "@outcraft/gl";

const schema = {
  drive: p.select("tour", ["tour", "scroll", "wheel"] as const, { label: "Drive", group: "Camera", description: "tour: glides from chapter to chapter on its own. scroll: page scroll drives the camera (wrap the Original in a tall element, e.g. 500vh, and make the Original itself sticky and 100vh). wheel: the wheel or trackpad over the section drives it." }),
  path: p.select("sweep", ["sweep", "serpent", "straight"] as const, { label: "Road", group: "Camera", description: "sweep: long banked curves that rise and fall. serpent: tighter switchbacks. straight: one long runway." }),
  spacing: p.number(1900, { min: 1000, max: 4000, step: 50, label: "Chapter distance", group: "Camera", description: "Road length between chapters, in CSS pixels." }),
  lens: p.number(1100, { min: 600, max: 2000, step: 10, label: "Lens", group: "Camera", description: "CSS perspective. Panels arrive at exactly 1:1 size, so text stays crisp at any lens." }),
  pitch: p.number(16, { min: 0, max: 40, step: 0.5, unit: "°", label: "Look down", group: "Camera", description: "Camera angle onto the road at each chapter. Panels lean back to match, so they still land face-on and crisp." }),
  crane: p.number(1, { min: 0, max: 2, step: 0.01, label: "Crane", group: "Camera", description: "How high the camera lifts and looks down at the road between chapters." }),
  dwell: p.number(3, { min: 0.5, max: 10, step: 0.1, label: "Dwell", group: "Tour", description: "Seconds spent at each chapter." }),
  travel: p.number(2.2, { min: 0.6, max: 5, step: 0.05, label: "Travel", group: "Tour", description: "Seconds to fly between chapters." }),
  tilt: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Cursor look", group: "Camera" }),
  colors: p.text("#315bff, #7b3dff, #ff5a2e, #0f9d6b, #b02cd6, #1f7cff", { label: "Chapter colours", group: "Road", maxLength: 200, description: "Comma-separated hex colours, one per chapter (cycled). A section's own data-oc-color wins." }),
  background: p.color("#050507", { label: "Space", group: "Road" }),
  lines: p.color("#ffffff", { label: "Linework", group: "Scenery" }),
  scenery: p.number(0.55, { min: 0, max: 1, step: 0.01, label: "Wireframe city", group: "Scenery", description: "Strength of the line-drawn architecture along the road." }),
  markings: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Road markings", group: "Road" }),
  notes: p.boolean(true, { label: "Annotations", group: "Panels", description: "Elements with data-oc-note=\"…\" get a label and a leader line beside their panel." }),
  nav: p.boolean(true, { label: "Chapter index", group: "Panels" }),
};
type Params = ParamsOf<typeof schema>;

/** The road: a periodic centre line with a banked frame. Mirrored exactly in GLSL below. */
const PATH_GLSL = /* glsl */ `
uniform float uW, uAx, uAy, uBank;
vec3 pathP(float s) { return vec3(uAx * (sin(uW * s) + 0.3 * sin(2.0 * uW * s + 1.3)), uAy * sin(uW * s + 0.6), -s); }
vec3 pathD(float s) { return vec3(uAx * uW * (cos(uW * s) + 0.6 * cos(2.0 * uW * s + 1.3)), uAy * uW * cos(uW * s + 0.6), -1.0); }
void basis(float s, out vec3 T, out vec3 R, out vec3 U) {
  T = normalize(pathD(s));
  R = normalize(cross(T, vec3(0.0, 1.0, 0.0)));
  U = cross(R, T);
  float r = clamp(-uAx * uW * uW * (sin(uW * s) + 1.2 * sin(2.0 * uW * s + 1.3)) * uBank, -0.3, 0.3);
  vec3 R2 = R * cos(r) + U * sin(r);
  U = cross(R2, T); R = R2;
}
`;

const ROAD_VERTEX = `${HEADER}${PATH_GLSL}
in vec2 position;
uniform mat4 uProj, uView; uniform float uS0, uSpan, uHalf;
out float vS; out float vV; out float vDist;
void main() {
  float s = uS0 + uSpan * position.x * position.x;
  vec3 T, R, U; basis(s, T, R, U);
  vec3 p = pathP(s) + R * position.y * uHalf;
  vec4 v = uView * vec4(p, 1.0);
  vS = s; vV = position.y; vDist = -v.z;
  gl_Position = uProj * v;
}`;

const ROAD_FRAGMENT = `${HEADER}${HASH}
in float vS; in float vV; in float vDist; out vec4 o;
uniform vec3 uCols[12]; uniform float uN, uSpacing, uHalf, uFar, uMarks;
vec3 chapter(float c) {
  float i = floor(c), f = fract(c);
  int a = int(mod(i, uN)), b = int(mod(i + 1.0, uN));
  return mix(uCols[a], uCols[b], smoothstep(0.45, 0.85, f));
}
float hair(float d, float w) { return 1.0 - smoothstep(w * 0.5, w * 0.5 + fwidth(d) * 1.2, abs(d)); }
void main() {
  vec3 col = chapter(vS / uSpacing);
  float lat = vV * uHalf;
  // Paper-like surface: lighter towards the centre, a soft sheen down the middle.
  col *= mix(0.78, 1.04, 1.0 - vV * vV);
  float m = 0.0;
  m += hair(abs(vV) - 0.985, 0.01) * 0.9;                                   // edge hairlines
  m += hair(abs(vV) - 0.94, 0.004) * step(0.5, fract(vS / 46.0)) * 0.55;    // dashed inner edge
  float tick = hair(fract(vS / 240.0) - 0.5, 0.004) * step(0.9, abs(vV));    // measurement ticks
  float major = hair(fract(vS / 1200.0) - 0.5, 0.0012) * step(0.8, abs(vV));
  m += tick * 0.6 + major * 0.9;
  m += hair(fract(lat / 160.0 + 0.5) - 0.5, 0.012) * 0.09;                   // faint lanes
  m += hair(fract(vS / 160.0) - 0.5, 0.012) * 0.07;
  col = mix(col, vec3(1.0), clamp(m * uMarks, 0.0, 1.0) * 0.65);
  float fog = smoothstep(uFar * 0.35, uFar, vDist) ;
  float a = (1.0 - fog) * smoothstep(20.0, 160.0, vDist);
  o = vec4(col * a + (hash12(gl_FragCoord.xy) - 0.5) / 255.0, a);
}`;

const LINE_VERTEX = `${HEADER}${PATH_GLSL}
in vec4 position; // anchor s, lateral, up, along
uniform mat4 uProj, uView; uniform float uShift;
out float vDist;
void main() {
  float s = position.x + uShift;
  vec3 T, R, U; basis(s, T, R, U);
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 p = pathP(s) + normalize(vec3(R.x, 0.0, R.z)) * position.y + up * position.z + T * position.w;
  vec4 v = uView * vec4(p, 1.0);
  vDist = -v.z;
  gl_Position = uProj * v;
}`;

const LINE_FRAGMENT = `${HEADER}
in float vDist; out vec4 o;
uniform vec3 uLine; uniform float uAlpha, uFar;
void main() {
  float a = uAlpha * (1.0 - smoothstep(uFar * 0.3, uFar, vDist)) * smoothstep(40.0, 400.0, vDist);
  o = vec4(uLine * a, a);
}`;

const SKY_FRAGMENT = `${HEADER}${HASH}
in vec2 vUv; out vec4 o;
uniform vec3 uBg, uTint;
void main() {
  vec3 col = uBg + uTint * 0.07 * smoothstep(0.1, 1.0, vUv.y) + uTint * 0.05 * exp(-pow((vUv.y - 0.45) * 5.0, 2.0));
  o = vec4(col + (hash12(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

const SKY_VERTEX = `${HEADER}
in vec2 position; out vec2 vUv;
void main() { vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }`;

/** Deterministic line-drawn architecture for one period of road, as (s, lateral, up, along) vertex pairs. */
function buildScenery(period: number, half: number, rand: () => number): Float32Array {
  const out: number[] = [];
  const seg = (s: number, a: V3, b: V3) => out.push(s, a[0], a[1], a[2], s, b[0], b[1], b[2]);
  const box = (s: number, x: number, y: number, z: number, w: number, h: number, d: number, floors: number) => {
    const xs = [x - w / 2, x + w / 2], zs = [z - d / 2, z + d / 2];
    for (const a of xs) for (const c of zs) seg(s, [a, y, c], [a, y + h, c]);
    for (let f = 0; f <= floors; f++) {
      const yy = y + (h * f) / floors;
      seg(s, [xs[0]!, yy, zs[0]!], [xs[1]!, yy, zs[0]!]); seg(s, [xs[1]!, yy, zs[0]!], [xs[1]!, yy, zs[1]!]);
      seg(s, [xs[1]!, yy, zs[1]!], [xs[0]!, yy, zs[1]!]); seg(s, [xs[0]!, yy, zs[1]!], [xs[0]!, yy, zs[0]!]);
    }
  };
  const lattice = (s: number, x: number, y: number, z: number, r: number, h: number, sides: number, rings: number, twist: number) => {
    for (let k = 0; k <= rings; k++) {
      const yy = y + (h * k) / rings, rr = r * (1 - 0.35 * (k / rings));
      for (let i = 0; i < sides; i++) {
        const a0 = (i / sides) * Math.PI * 2 + k * twist, a1 = ((i + 1) / sides) * Math.PI * 2 + k * twist;
        seg(s, [x + Math.cos(a0) * rr, yy, z + Math.sin(a0) * rr], [x + Math.cos(a1) * rr, yy, z + Math.sin(a1) * rr]);
        if (k < rings) {
          const r2 = r * (1 - 0.35 * ((k + 1) / rings)), a2 = a0 + twist;
          seg(s, [x + Math.cos(a0) * rr, yy, z + Math.sin(a0) * rr], [x + Math.cos(a2) * r2, y + (h * (k + 1)) / rings, z + Math.sin(a2) * r2]);
        }
      }
    }
  };
  const dome = (s: number, x: number, y: number, z: number, r: number) => {
    for (let la = 1; la <= 5; la++) {
      const t = (la / 6) * (Math.PI / 2), rr = Math.cos(t) * r, yy = y + Math.sin(t) * r;
      for (let i = 0; i < 18; i++) {
        const a0 = (i / 18) * Math.PI * 2, a1 = ((i + 1) / 18) * Math.PI * 2;
        seg(s, [x + Math.cos(a0) * rr, yy, z + Math.sin(a0) * rr], [x + Math.cos(a1) * rr, yy, z + Math.sin(a1) * rr]);
      }
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      for (let la = 0; la < 6; la++) {
        const t0 = (la / 6) * (Math.PI / 2), t1 = ((la + 1) / 6) * (Math.PI / 2);
        seg(s, [x + Math.cos(a) * Math.cos(t0) * r, y + Math.sin(t0) * r, z + Math.sin(a) * Math.cos(t0) * r], [x + Math.cos(a) * Math.cos(t1) * r, y + Math.sin(t1) * r, z + Math.sin(a) * Math.cos(t1) * r]);
      }
    }
  };
  const mast = (s: number, x: number, y: number, z: number, h: number) => {
    seg(s, [x, y, z], [x, y + h, z]);
    for (let k = 1; k < 6; k++) { const yy = y + (h * k) / 6, w = 60 * (1 - k / 7); seg(s, [x - w, yy, z], [x + w, yy, z]); }
    seg(s, [x - 120, y, z], [x, y + h * 0.6, z]); seg(s, [x + 120, y, z], [x, y + h * 0.6, z]);
  };
  const count = Math.round(period / 520);
  for (let k = 0; k < count; k++) {
    for (const side of [-1, 1]) {
      if (rand() < 0.22) continue;
      const s = (k / count) * period + rand() * 300;
      const x = side * (half + 260 + rand() * 1400);
      const y = -160 - rand() * 380;
      const kind = rand();
      if (kind < 0.42) box(s, x, y, 0, 180 + rand() * 340, 400 + rand() * 1500, 180 + rand() * 340, 4 + Math.floor(rand() * 12));
      else if (kind < 0.62) lattice(s, x, y, 0, 120 + rand() * 180, 700 + rand() * 900, 6 + Math.floor(rand() * 4), 6 + Math.floor(rand() * 6), 0.18 + rand() * 0.3);
      else if (kind < 0.78) dome(s, x, y, 0, 220 + rand() * 300);
      else if (kind < 0.9) { box(s, x, y, 0, 520, 160, 520, 1); box(s, x, y + 160, 0, 360, 160, 360, 1); box(s, x, y + 320, 0, 200, 260, 200, 3); }
      else mast(s, x, y, 0, 1100 + rand() * 900);
    }
  }
  return new Float32Array(out);
}

function demoMarkup() {
  const sans = "font-family:var(--font-sans, ui-sans-serif, system-ui, sans-serif);";
  const panel = `${sans}box-sizing:border-box;width:min(880px, 82%);background:#fbfbfa;color:#101010;border-radius:22px;padding:clamp(20px,3.4vw,38px);box-shadow:0 1px 0 rgba(255,255,255,.6) inset, 0 40px 120px rgba(0,0,0,.35);`;
  const h = "margin:12px 0 0;font-size:clamp(28px,4.4vw,56px);line-height:.98;letter-spacing:-.035em;font-weight:650";
  const body = "margin:14px 0 0;color:#555;font-size:15px;line-height:1.5;max-width:46ch";
  const tile = (bg: string, label: string, note = "") => `<div ${note ? `data-oc-note="${note}"` : ""} style="border-radius:14px;overflow:hidden;background:#fff;border:1px solid #ececec"><div style="aspect-ratio:4/3;background:${bg}"></div><div style="padding:10px 12px;font-size:13px;color:#333">${label}</div></div>`;
  const btn = (label: string, primary: boolean, note = "") => `<a href="#" ${note ? `data-oc-note="${note}"` : ""} style="display:inline-block;text-decoration:none;padding:11px 18px;border-radius:999px;font-size:14px;font-weight:500;${primary ? "background:#101010;color:#fff" : "background:#efefef;color:#101010"}">${label}</a>`;
  return `
<section data-oc-demo data-oc-title="Arrive" style="${panel}">
  <h2 style="${h}">A page you travel through.</h2>
  <p style="${body}">Every panel on this road is live HTML. It stands up as you arrive, and you can click it, select it and tab through it.</p>
  <div style="margin-top:22px;display:flex;gap:10px">${btn("Start the tour", true, "Real link, not a picture")}${btn("Skip ahead", false)}</div>
</section>
<section data-oc-demo data-oc-title="Compose" style="${panel}">
  <h2 style="${h}">Lay out chapters, not slides.</h2>
  <div style="margin-top:20px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px">
    ${tile("linear-gradient(135deg,#7b3dff,#ff5a2e)", "Hero frames", "Any markup you like")}
    ${tile("radial-gradient(circle at 30% 30%,#ffd37a,#ff5a2e 60%,#3a0f05)", "Product detail")}
    ${tile("linear-gradient(160deg,#0f9d6b,#0a2e3f)", "Field notes", "Images load lazily")}
  </div>
</section>
<section data-oc-demo data-oc-title="Annotate" style="${panel}">
  <h2 style="${h}">Point at what matters.</h2>
  <p style="${body}" data-oc-note="data-oc-note draws this label">Mark any element with a note and a leader line runs from it to a label beside the panel, in the same 3D space.</p>
  <ul style="margin:18px 0 0;padding:0;list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:8px 20px;font-size:14px;color:#333">
    <li>Chapter colour on the road</li><li>Crisp text at arrival</li><li>Keyboard and wheel</li><li data-oc-note="Respects reduced motion">Stands still on request</li>
  </ul>
</section>
<section data-oc-demo data-oc-title="Tune" style="${panel}">
  <h2 style="${h}">One road, many moods.</h2>
  <p style="${body}">Change the curve, the lens, the crane and the colours. The road, the scenery and your panels share one camera.</p>
  <div style="margin-top:18px;display:flex;gap:8px;flex-wrap:wrap">${["#315bff", "#7b3dff", "#ff5a2e", "#0f9d6b", "#b02cd6"].map(c => `<span style="width:34px;height:34px;border-radius:50%;background:${c}"></span>`).join("")}</div>
</section>
<section data-oc-demo data-oc-title="Land" style="${panel}text-align:center">
  <h2 style="${h}">Bring your own sections.</h2>
  <p style="${body};margin-left:auto;margin-right:auto">Place them inside the Original. Each one becomes a chapter.</p>
  <div style="margin-top:22px">${btn("Copy install command", true, "Clickable at arrival")}</div>
</section>`;
}

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function parseColors(list: string): string[] {
  const out = list.split(",").map(s => s.trim()).filter(s => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s));
  return out.length ? out : ["#315bff"];
}

export const pageFlythrough = defineOriginal({
  slug: "page-flythrough",
  name: "Page Fly-through",
  tagline: "Your sections stand up on a road through space, and the camera drives you from one to the next.",
  description:
    "A banked, curving road runs through a line-drawn city, its surface washed in each chapter's colour. Your real sections lie flat on it in the distance and stand up as the camera arrives, landing at exactly 1:1 so text stays crisp and every link works. Between chapters the camera cranes up to show the road ahead. Leader-line annotations and a chapter index come from plain data attributes. Road and HTML share one camera matrix, so they never drift.",
  medium: "CSS matrix3d on real sections · WebGL road and line scenery sharing one camera",
  version: "2.0.0",
  tags: {
    mood: ["cinematic", "editorial", "immersive", "bold"],
    capability: ["dom", "3d", "scroll", "storytelling"],
    interaction: ["scroll", "wheel", "keyboard", "ambient"],
    use: ["launch page", "product release", "story section", "case study", "event site"],
  },
  cost: "medium",
  dom: "under",
  schema,
  presets: {
    road: {},
    "scroll story": { drive: "scroll" },
    serpent: { path: "serpent", crane: 1.3, colors: "#ff5a2e, #b02cd6, #315bff, #0f9d6b" },
    runway: { path: "straight", crane: 0.6, scenery: 0.8 },
    mono: { colors: "#1b1b1f, #26262c, #202026", markings: 0.9, scenery: 0.7 },
    daylight: { background: "#e9e9e6", lines: "#1a1a1a", scenery: 0.5, colors: "#315bff, #ff5a2e, #0f9d6b" },
  },
  reducedMotion: "static",
  fallback: "linear-gradient(180deg, #050507 0%, #0b1240 100%)",
  fallbackDemo: () => `<div style="position:absolute;inset:0;display:grid;place-items:center;padding:6%">${demoMarkup().split("</section>")[0]}</section></div>`,
  guidance: {
    summary: "Real page sections standing on a curving 3D road; the camera drives from chapter to chapter, with line-drawn scenery and annotations.",
    use: ["Product launches and release notes told as chapters", "Feature tours with 3–8 sections", "Case studies and event pages"],
    avoid: ["Long-form reading inside a panel", "More than about 10 chapters", "Pages that must work without JavaScript (the sections still render, just flat)"],
    notes: [
      "Each direct child (or each [data-oc-part]) becomes one chapter panel. Keep panels card-sized (width ≤ 900px). Light panels read best on the coloured road.",
      "data-oc-title names a chapter in the index; data-oc-color sets its road colour; data-oc-note on any element inside adds a leader-line annotation.",
      "drive: scroll: wrap the Original in a tall track (e.g. <div style=\"height:500vh\">) and make the Original position: sticky; top: 0; height: 100vh. The track's scroll drives the camera.",
      "Panels arrive at 1:1 scale facing the camera, so text is crisp; in flight they are live DOM in CSS 3D.",
      "Reduced motion: no travel. Each section stands still in front of you, and the nav, arrow keys, scroll or a press outside its content cut to the next.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl;
    let params: Params = initial;
    const host = ctx.element;
    const content = host.querySelector<HTMLElement>("[data-outcraft-content]") ?? host;

    const road = gl.program(ROAD_VERTEX, ROAD_FRAGMENT);
    const lineProgram = gl.program(LINE_VERTEX, LINE_FRAGMENT);
    const sky = gl.program(SKY_VERTEX, SKY_FRAGMENT);
    const SEGMENTS = 320;
    const strip = new Float32Array((SEGMENTS + 1) * 4);
    for (let i = 0; i <= SEGMENTS; i++) { const u = i / SEGMENTS; strip.set([u, -1, u, 1], i * 4); }
    const roadGeometry = gl.geometry([{ location: 0, data: strip, size: 2 }], (SEGMENTS + 1) * 2, raw.TRIANGLE_STRIP);
    let scenery: Geometry | null = null;
    let sceneryKey = "";

    let demo: HTMLElement[] = [];
    const ownChildren = () => [...content.children].filter(c => c instanceof HTMLElement && c.tagName !== "CANVAS" && !c.hasAttribute("data-oc-overlay") && !c.hasAttribute("data-oc-demo"));
    if (ownChildren().length === 0) {
      const t = document.createElement("template");
      t.innerHTML = demoMarkup();
      demo = [...t.content.children] as HTMLElement[];
      content.append(...demo);
    }
    const dom = bridge(host);

    const nav = document.createElement("nav");
    nav.setAttribute("data-oc-overlay", "");
    nav.setAttribute("aria-label", "Chapters");
    nav.style.cssText = "position:absolute;left:clamp(14px,2.4vw,28px);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:6px;z-index:4;font:500 11px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.06em;text-transform:uppercase";
    host.appendChild(nav);

    interface Panel { el: HTMLElement; overlay: HTMLElement | null; w: number; h: number; }
    let panels: Panel[] = [];
    let built = -1;
    let c = 0, cTarget = 0, phaseT = 0, panX = 0, panY = 0;
    const GUTTER = 240;

    // Path parameters (shared with the shaders).
    let W = 1, H = 1, n = 1, L = 1, w = 1, Ax = 0, Ay = 0, bank = 0, half = 600;
    const pathP = (s: number): V3 => [Ax * (Math.sin(w * s) + 0.3 * Math.sin(2 * w * s + 1.3)), Ay * Math.sin(w * s + 0.6), -s];
    const basis = (s: number) => {
      const T = v3.norm([Ax * w * (Math.cos(w * s) + 0.6 * Math.cos(2 * w * s + 1.3)), Ay * w * Math.cos(w * s + 0.6), -1]);
      let R = v3.norm(v3.cross(T, [0, 1, 0]));
      let U = v3.cross(R, T);
      const r = Math.min(0.3, Math.max(-0.3, -Ax * w * w * (Math.sin(w * s) + 1.2 * Math.sin(2 * w * s + 1.3)) * bank));
      R = v3.add(v3.scale(R, Math.cos(r)), v3.scale(U, Math.sin(r)));
      U = v3.cross(R, T);
      return { T, R, U };
    };

    function configure() {
      W = Math.max(1, dom.width); H = Math.max(1, dom.height);
      n = Math.max(1, panels.length);
      L = n * params.spacing;
      const k = params.path === "serpent" ? Math.max(1, n) : Math.max(1, Math.round(n / 2));
      w = (Math.PI * 2 * k) / L;
      const scale = params.path === "straight" ? 0 : params.path === "serpent" ? 0.55 : 1;
      Ax = Math.max(W, 900) * 0.42 * scale;
      Ay = Math.max(H, 700) * 0.22 * scale;
      bank = Ax > 0 ? 0.14 / (Ax * w * w * 2.2) : 0;
      half = Math.max(...panels.map(pn => pn.w), 600) * 0.6 + 60;
      const key = `${L}|${half}`;
      if (key !== sceneryKey) {
        sceneryKey = key;
        scenery?.dispose();
        let seed = 1337;
        const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
        const data = buildScenery(L, half, rand);
        scenery = gl.geometry([{ location: 0, data, size: 4 }], data.length / 4, raw.LINES);
      }
    }

    function layout() {
      const items = dom.items;
      if (items.length === built && items.every((it, i) => it.el === panels[i]?.el)) return;
      built = items.length;
      for (const pn of panels) pn.overlay?.remove();
      for (const pn of panels) if (!items.some(it => it.el === pn.el)) { dom.restore(pn.el); pn.el.removeAttribute("inert"); }
      // The host keeps its own position (it may be sticky); an inner wrapper is ours to stretch over the stage.
      dom.style(content, {
        ...(content === host ? {} : { position: "absolute", inset: "0", transform: "none" }), overflow: "hidden",
        perspective: `${params.lens}px`, "perspective-origin": "50% 50%", "transform-style": "preserve-3d",
      });
      panels = items.map(item => {
        dom.style(item.el, {
          position: "absolute", left: "50%", top: "50%", margin: "0", width: item.el.style.width || "min(880px, 82%)",
          "box-sizing": "border-box", "transform-origin": "0 0", "will-change": "transform, opacity", "backface-visibility": "hidden",
          transform: "none", opacity: "0", visibility: "hidden", "pointer-events": "none", "z-index": "0",
        });
        return { el: item.el, overlay: null, w: item.el.offsetWidth, h: item.el.offsetHeight };
      });
      buildNotes();
      buildNav();
      configure();
    }

    function buildNotes() {
      for (const pn of panels) {
        pn.overlay?.remove();
        pn.overlay = null;
        if (!params.notes) continue;
        const notes = [...pn.el.querySelectorAll<HTMLElement>("[data-oc-note]")];
        if (!notes.length) continue;
        const ov = document.createElement("div");
        ov.setAttribute("data-oc-overlay", "");
        ov.setAttribute("aria-hidden", "true");
        const ow = pn.w + GUTTER * 2;
        ov.style.cssText = `position:absolute;left:50%;top:50%;width:${ow}px;height:${pn.h}px;transform-origin:0 0;pointer-events:none;opacity:0;font:500 12px/1.3 var(--font-sans, ui-sans-serif, system-ui, sans-serif);color:#fff;backface-visibility:hidden`;
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("width", String(ow)); svg.setAttribute("height", String(pn.h));
        svg.style.cssText = "position:absolute;inset:0;overflow:visible";
        ov.appendChild(svg);
        notes.forEach((el, i) => {
          const b = layoutBox(el, pn.el);
          const side = params.nav || b.x + b.w / 2 > pn.w * 0.4 ? 1 : -1;
          const ax = GUTTER + (side > 0 ? b.x + b.w : b.x), ay = b.y + Math.min(b.h / 2, 18);
          const lx = side > 0 ? GUTTER + pn.w + 36 : GUTTER - 36, ly = Math.max(10, Math.min(pn.h - 10, ay - 26 + (i % 3) * 14));
          const path = document.createElementNS(svgNS, "path");
          path.setAttribute("d", `M${ax} ${ay} L${ax + side * 18} ${ly} L${lx} ${ly}`);
          path.setAttribute("fill", "none"); path.setAttribute("stroke", "rgba(255,255,255,.75)"); path.setAttribute("stroke-width", "1");
          const dot = document.createElementNS(svgNS, "circle");
          dot.setAttribute("cx", String(ax)); dot.setAttribute("cy", String(ay)); dot.setAttribute("r", "2.5"); dot.setAttribute("fill", "#fff");
          svg.append(path, dot);
          const label = document.createElement("div");
          label.textContent = el.getAttribute("data-oc-note");
          label.style.cssText = `position:absolute;top:${ly - 9}px;${side > 0 ? `left:${lx + 6}px` : `right:${ow - lx + 6}px;text-align:right`};width:${GUTTER - 52}px;text-shadow:0 1px 8px rgba(0,0,0,.35)`;
          ov.appendChild(label);
        });
        content.appendChild(ov);
        pn.overlay = ov;
      }
    }

    const titleOf = (el: HTMLElement, i: number) => el.getAttribute("data-oc-title") ?? el.querySelector("h1,h2,h3")?.textContent?.trim().slice(0, 28) ?? `Chapter ${i + 1}`;
    function buildNav() {
      nav.textContent = "";
      if (!params.nav) return;
      panels.forEach((pn, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = titleOf(pn.el, i);
        b.style.cssText = "all:unset;cursor:pointer;display:flex;align-items:center;gap:8px;color:rgba(255,255,255,.42);transition:color .25s ease";
        const tick = document.createElement("span");
        tick.style.cssText = "display:inline-block;width:6px;height:1px;background:currentColor;transition:width .3s cubic-bezier(.2,.8,.2,1)";
        b.prepend(tick);
        b.addEventListener("click", () => go(i - mod(Math.round(c), n)));
        nav.appendChild(b);
      });
    }

    const mod = (a: number, m: number) => ((a % m) + m) % m;

    function go(by: number) {
      if (ctx.reducedMotion) ctx.invalidate();
      if (params.drive === "tour") { cTarget = Math.round(c) + by; phaseT = 0; return; }
      const to = Math.min(n - 1, Math.max(0, Math.round(cTarget) + by));
      if (params.drive !== "scroll") { cTarget = to; return; }
      // The page's own scroll position is the truth here, so move that.
      const { top, span } = trackOf();
      window.scrollTo({ top: window.scrollY + top + (to / Math.max(1, n - 1)) * span, behavior: ctx.reducedMotion ? "auto" : "smooth" });
    }
    const trackOf = () => {
      const track = host.closest<HTMLElement>("[data-oc-track]") ?? host.parentElement ?? host;
      const r = track.getBoundingClientRect();
      return { top: r.top, span: Math.max(1, r.height - (window.innerHeight || 1)) };
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== host && (e.target as Element).closest?.("input,textarea,select,[contenteditable]")) return;
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "PageDown") go(1);
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
      else return;
      e.preventDefault();
    };
    let wheelAcc = 0, wheelFrom = 0, lastWheel = 0;
    const onWheel = (e: WheelEvent) => {
      if (params.drive !== "wheel") return;
      if (ctx.reducedMotion) {
        // Whole chapters only: one per push of the wheel, and the page scrolls on at either end.
        const to = Math.min(n - 1, Math.max(0, cTarget + Math.sign(e.deltaY)));
        if (to === cTarget) return;
        e.preventDefault(); e.stopPropagation();
        if (e.timeStamp - lastWheel > 350) { cTarget = to; ctx.invalidate(); lastWheel = e.timeStamp; }
        return;
      }
      if (wheelAcc === 0) wheelFrom = Math.round(cTarget);
      const next = Math.min(n - 1, Math.max(0, cTarget + e.deltaY / 900));
      if (next === cTarget) return;
      // Ours now: neither the page nor a smooth-scroll library on it should move too.
      e.preventDefault(); e.stopPropagation();
      wheelAcc = 0.25;
      cTarget = next;
    };
    // Without motion nothing travels: chapters change in place, by nav, keys, wheel, scroll or a press beside the content.
    const onPress = (e: MouseEvent) => { if (ctx.reducedMotion && !(e.target as Element).closest?.("a,button,input,select,textarea,label")) go(1); };
    host.addEventListener("keydown", onKey);
    host.addEventListener("click", onPress);
    host.addEventListener("wheel", onWheel, { passive: false });

    const proj = m4(), viewM = m4(), model = m4(), rot = m4();
    const cols = new Float32Array(36);

    // Rest pose for chapter `i` (unbounded index; the road repeats every n chapters).
    const panelS = (i: number) => i * params.spacing;
    const heightOf = (i: number) => panels[mod(i, n)]?.h ?? 400;
    const LIFT = 26;
    const rest = (i: number) => {
      const s = panelS(i);
      const { T, U } = basis(s);
      const phi = (params.pitch * Math.PI) / 180, h = heightOf(i);
      const centre = v3.add(v3.addScaled(pathP(s), U, LIFT), v3.add(v3.scale(U, Math.cos(phi) * h / 2), v3.scale(T, Math.sin(phi) * h / 2)));
      const dir = v3.sub(v3.scale(T, Math.cos(phi)), v3.scale(U, Math.sin(phi)));
      const up = v3.add(v3.scale(U, Math.cos(phi)), v3.scale(T, Math.sin(phi)));
      const eye = v3.addScaled(centre, dir, -params.lens);
      const sb = s - params.lens * Math.cos(phi);
      const b = basis(sb);
      const hc = v3.dot(v3.sub(eye, pathP(sb)), b.U);
      const onPath = v3.addScaled(pathP(sb), b.U, hc);
      return { eye, dir, up, err: v3.sub(eye, onPath), hc };
    };

    return {
      update(next, changed) {
        const prev = params;
        params = next;
        if (changed.some(k => k === "lens" || k === "nav" || k === "notes")) built = -1;
        if (changed.some(k => k === "path" || k === "spacing")) configure();
        if (changed.includes("drive") && prev.drive !== next.drive) { c = cTarget = 0; phaseT = 0; }
      },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 20);
        layout();

        if (panels.length) {
          if (dom.width !== W || dom.height !== H) { for (const pn of panels) { pn.w = pn.el.offsetWidth; pn.h = pn.el.offsetHeight; } configure(); buildNotes(); }
          // Advance the camera.
          if (params.drive === "tour") {
            phaseT += dt;
            const base = Math.round(cTarget);
            if (phaseT > params.dwell) {
              const f = Math.min(1, (phaseT - params.dwell) / params.travel);
              c = base + smoother(f);
              if (f >= 1) { cTarget = base + 1; c = cTarget; phaseT = 0; }
            } else c += (base - c) * (1 - Math.exp(-dt * 5));
          } else if (params.drive === "scroll") {
            const { top, span } = trackOf();
            const t = Math.min(1, Math.max(0, -top / span));
            cTarget = t * (n - 1);
            c += (cTarget - c) * (1 - Math.exp(-dt * 6));
          } else {
            wheelAcc = Math.max(0, wheelAcc - dt);
            // After the wheel settles, glide on to the chapter it was heading for: even one notch is a decision.
            if (wheelAcc === 0 && cTarget !== Math.round(cTarget)) {
              const moved = cTarget - wheelFrom;
              cTarget = Math.min(n - 1, Math.max(0, Math.abs(moved) < 0.08 ? wheelFrom : moved > 0 ? Math.max(wheelFrom + 1, Math.round(cTarget)) : Math.min(wheelFrom - 1, Math.round(cTarget))));
            }
            const goal = cTarget;
            c += (goal - c) * (1 - Math.exp(-dt * 4));
          }
          if (ctx.reducedMotion) c = cTarget = Math.round(cTarget);

          // Camera pose: exact rest poses at chapters, the road (and a crane) in between.
          const i0 = Math.floor(c), f = c - i0, e = smoother(f), bump = Math.sin(Math.PI * f);
          const r0 = rest(i0), r1 = rest(i0 + 1);
          const sc = panelS(i0) + (panelS(i0 + 1) - panelS(i0)) * f - params.lens * Math.cos((params.pitch * Math.PI) / 180);
          const b = basis(sc);
          const hc = r0.hc + (r1.hc - r0.hc) * e;
          let eye = v3.addScaled(pathP(sc), b.U, hc + bump * H * 0.55 * params.crane);
          eye = v3.add(eye, v3.lerp(r0.err, r1.err, e));
          let dir = v3.norm(v3.lerp(r0.dir, r1.dir, e));
          dir = v3.norm(v3.addScaled(dir, b.U, -0.42 * bump * params.crane));
          const pt = frame.pointer;
          const tx = pt.inside ? (pt.x - 0.5) * params.tilt : 0, ty = pt.inside ? (pt.y - 0.5) * params.tilt : 0;
          panX += (tx - panX) * (1 - Math.exp(-dt * 3)); panY += (ty - panY) * (1 - Math.exp(-dt * 3));
          dir = v3.norm(v3.add(dir, v3.add(v3.scale(b.R, panX * 0.09), v3.scale(b.U, panY * 0.06))));
          const up = v3.norm(v3.lerp(r0.up, r1.up, e));
          view(viewM, eye, dir, up);
          const far = params.spacing * 3.6;
          perspective(proj, (2 * params.lens) / H, W / H, 10, far * 1.4);

          // Panels.
          const loop = params.drive === "tour";
          const active = mod(Math.round(c), n);
          panels.forEach((pn, j) => {
            const idx = loop ? j + n * Math.ceil((c - 0.6 - j) / n) : j;
            const a = idx - c;
            const s = panelS(idx);
            const { T, R, U } = basis(s);
            const stand = 1 - smoothstep(0.12, 1.5, a);
            frameMatrix(model, R, U, v3.scale(T, -1), v3.addScaled(pathP(s), U, LIFT * stand));
            const lean = (params.pitch * Math.PI) / 180;
            multiply(model, model, rotationX(rot, -((1 - stand) * (Math.PI / 2) * 0.96 + stand * lean)));
            const vis = a < -0.45 || a > 3.4 ? 0 : Math.min(smoothstep(-0.45, -0.12, a), smoothstep(3.4, 2.2, a));
            const m = cssMatrix(viewM, model, params.lens);
            const st = pn.el.style;
            st.setProperty("transform", `${m} translate(-50%, -100%)`);
            st.setProperty("opacity", vis.toFixed(3));
            st.setProperty("visibility", vis < 0.01 ? "hidden" : "visible");
            // Depth order by distance to the camera.
            const d = v3.len(v3.sub(pathP(s), eye));
            st.setProperty("z-index", String(Math.max(1, 100000 - Math.round(d / 4))));
            const live = vis > 0.6 && stand > 0.85;
            st.setProperty("pointer-events", live ? "auto" : "none");
            if (Math.abs(a) < 0.5) pn.el.removeAttribute("inert"); else pn.el.setAttribute("inert", "");
            if (pn.overlay) {
              const ov = pn.overlay.style;
              const show = vis * smoothstep(0.55, 0.12, Math.abs(a)) * stand;
              ov.setProperty("transform", `${m} translate3d(-50%, -100%, 1px)`);
              ov.setProperty("opacity", show.toFixed(3));
              ov.setProperty("z-index", String(Math.max(1, 100001 - Math.round(d / 4))));
              ov.setProperty("visibility", show < 0.01 ? "hidden" : "visible");
            }
          });
          nav.style.display = W < 860 ? "none" : "flex";
          [...nav.children].forEach((el, i) => {
            const on = i === active;
            (el as HTMLElement).style.color = on ? "#fff" : "rgba(255,255,255,.42)";
            ((el as HTMLElement).firstElementChild as HTMLElement).style.width = on ? "18px" : "6px";
            if (on) el.setAttribute("aria-current", "step"); else el.removeAttribute("aria-current");
          });

          // Chapter colours.
          const list = panels.map((pn, j) => pn.el.getAttribute("data-oc-color") ?? parseColors(params.colors)[j % parseColors(params.colors).length]!);
          for (let k = 0; k < 12; k++) cols.set(rgb(list[k % list.length]!), k * 3);
        }

        ctx.output();
        const bg = rgb(params.background);
        const tint = !panels.length ? bg : cols.subarray((mod(Math.round(c), n) % 12) * 3, (mod(Math.round(c), n) % 12) * 3 + 3);
        sky.use().uniforms({ uBg: bg, uTint: tint });
        gl.fullscreen();
        if (!panels.length) return;

        const pathUniforms = { uW: w, uAx: Ax, uAy: Ay, uBank: bank, uProj: proj, uView: viewM };
        const far = params.spacing * 3.6;
        raw.enable(raw.BLEND);
        raw.blendFunc(raw.ONE, raw.ONE_MINUS_SRC_ALPHA);
        const camS = c * params.spacing - params.lens;
        road.use().uniforms({ ...pathUniforms, uS0: camS - 200, uSpan: far + 400, uHalf: half, uCols: cols, uN: Math.min(12, n), uSpacing: params.spacing, uFar: far, uMarks: params.markings });
        roadGeometry.draw();
        if (scenery && params.scenery > 0) {
          lineProgram.use().uniforms({ ...pathUniforms, uLine: rgb(params.lines), uAlpha: params.scenery * 0.6, uFar: far * 1.2 });
          const k0 = Math.floor((camS - 600) / L);
          for (let k = k0; k <= k0 + Math.ceil((far * 1.3) / L) + 1; k++) {
            lineProgram.uniforms({ uShift: k * L });
            scenery.draw();
          }
        }
        raw.disable(raw.BLEND);
      },
      dispose() {
        host.removeEventListener("keydown", onKey);
        host.removeEventListener("wheel", onWheel);
        host.removeEventListener("click", onPress);
        for (const pn of panels) { pn.overlay?.remove(); pn.el.removeAttribute("inert"); }
        dom.dispose();
        nav.remove();
        for (const el of demo) el.remove();
      },
    };
  },
});
