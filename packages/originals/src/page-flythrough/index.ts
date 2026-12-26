import { bridge, defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { HASH, HEADER, type Geometry } from "@outcraft/gl";
import { demoMarkup } from "./demo";
import { landscape, type Land } from "./land";
import { blockMatrix, projectClip, projectPx, SHEET_GLSL, sheetAt, type Point, type Pose } from "./sheet";

const schema = {
  open: p.boolean(false, { label: "3D view", group: "View", description: "Start in 3D, or switch from your own control. Visitors use the button." }),
  button: p.select("bottom-left", ["bottom-left", "bottom-right", "top-right", "none"] as const, { label: "Button", group: "View" }),
  label: p.text("3D view", { label: "Button label", group: "View", maxLength: 24 }),
  back: p.text("Back", { label: "Label in 3D", group: "View", maxLength: 24 }),
  time: p.number(0.75, { min: 0.2, max: 4, step: 0.05, unit: "s", label: "Switch time", group: "View" }),
  tilt: p.number(60, { min: 20, max: 74, step: 1, unit: "°", label: "Tilt", group: "Camera", description: "How far the near end of the page lies down." }),
  distance: p.number(0.42, { min: 0, max: 4, step: 0.01, label: "Distance", group: "Camera", description: "How far the camera steps back." }),
  curve: p.number(1, { min: 0, max: 1, step: 0.01, label: "Curve", group: "Camera", description: "1 stands the far end up like a wall, 0 leaves the page a flat slope." }),
  look: p.number(0.5, { min: 0, max: 1.5, step: 0.01, label: "Cursor look", group: "Camera" }),
  raise: p.number(26, { min: 0, max: 80, step: 1, unit: "px", label: "Slab height", group: "Page", description: "How far cards stand off the page." }),
  extrude: p.number(1, { min: 0, max: 2, step: 0.01, label: "Heading depth", group: "Page" }),
  notes: p.boolean(true, { label: "Notes", group: "Page", description: "Leader-line labels from data-oc-note." }),
  index: p.boolean(true, { label: "Section index", group: "Page" }),
  map: p.image("", { label: "Land picture", group: "Land", description: "For a page that is a map: the same map, with the country around it. It rises by the heights below." }),
  heights: p.image("", { label: "Heights", group: "Land", description: "How high the ground is: dark is low, light is high. Red and green together may hold 16 bits." }),
  light: p.image("", { label: "Light", group: "Land", description: "Baked sun and shadow. Mid grey changes nothing." }),
  relief: p.number(0.3, { min: 0, max: 1, step: 0.01, label: "Relief", group: "Land", description: "How far white stands above black, in page heights." }),
  landTall: p.number(1, { min: 1, max: 4, step: 0.01, label: "Land height", group: "Land", description: "Height of the picture, in page heights. Its width follows." }),
  landTop: p.number(0, { min: 0, max: 2, step: 0.01, label: "Land above", group: "Land", description: "How much of the picture lies above the top of the page, in page heights." }),
  ground: p.number(0.3, { min: 0, max: 0.8, step: 0.01, label: "Ground line", group: "Land", description: "How far down the window the ground under you sits. More leaves more sky." }),
  trail: p.color("#e0103a", { label: "Route", group: "Land", description: "Colour of the line drawn along an SVG path marked data-oc-route." }),
  backdrop: p.select("space", ["space", "none"] as const, { label: "Backdrop", group: "Around it", description: "None leaves the canvas clear, so your own sky shows behind." }),
  space: p.color("#0b0c0e", { label: "Space", group: "Around it" }),
  lines: p.color("#dfe6e2", { label: "Lines", group: "Around it" }),
  grid: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Grid", group: "Around it" }),
  objects: p.number(0.7, { min: 0, max: 1, step: 0.01, label: "Line objects", group: "Around it" }),
  reel: p.boolean(false, { label: "Show reel", group: "View", advanced: true, description: "For previews: scrolls slowly by itself inside a fixed-height host until someone presses it." }),
};
type Params = ParamsOf<typeof schema>;

const BAND_VERTEX = `${HEADER}${SHEET_GLSL}
in vec2 position; // across, along
uniform vec4 uBand; // left, right (from the centre), start, end (along the sheet)
out vec2 vAt; out float vDepth;
void main() {
  float s = mix(uBand.z, uBand.w, position.y), x = mix(uBand.x, uBand.y, position.x);
  vec2 yz = sheetAt(s);
  vAt = vec2(x, s); vDepth = -yz.y;
  gl_Position = project(vec3(x, yz));
}`;

const BAND_FRAGMENT = `${HEADER}
in vec2 vAt; in float vDepth; out vec4 o;
uniform vec4 uStage, uBand; uniform vec3 uColor, uLine; uniform float uT;
void main() {
  float e = min(vAt.x - uBand.x, uBand.y - vAt.x) / fwidth(vAt.x);
  // A little light falls off toward the reader; the edge catches a hairline.
  vec3 col = uColor * (1.0 - uT * 0.13 * smoothstep(0.35, -0.7, vAt.y / uStage.y));
  col = mix(col, uLine, (1.0 - smoothstep(0.8, 1.8, e)) * uT * 0.55);
  o = vec4(col, 1.0);
}`;

const GRID_FRAGMENT = `${HEADER}${HASH}
in vec2 vAt; in float vDepth; out vec4 o;
uniform vec4 uStage; uniform vec3 uLine; uniform float uT, uGrid, uShift;
float rule(float v, float pitch) { float g = abs(fract(v / pitch - 0.5) - 0.5) * pitch; return 1.0 - smoothstep(0.0, 1.3, g / max(fwidth(v), 1e-4)); }
void main() {
  float unit = 84.0, y = vAt.y + uShift;
  float fine = max(rule(vAt.x, unit), rule(y, unit)), bold = max(rule(vAt.x, unit * 5.0), rule(y, unit * 5.0));
  float a = (fine * 0.11 + bold * 0.2) * uGrid * uT * exp(-pow(vAt.x / uStage.x * 0.95, 2.0)) * (1.0 - smoothstep(1.4, 3.6, vAt.y / uStage.y));
  o = vec4(uLine, 1.0) * a;
}`;

const SHAPE_VERTEX = `${HEADER}
in vec4 position; in vec4 color; in vec2 soft;
out vec4 vColor; out vec2 vSoft;
void main() { gl_Position = position; vColor = color; vSoft = soft; }`;

const SHAPE_FRAGMENT = `${HEADER}
in vec4 vColor; in vec2 vSoft; out vec4 o;
void main() {
  vec2 k = smoothstep(0.0, 0.16, min(vSoft, 1.0 - vSoft));
  o = vec4(vColor.rgb, 1.0) * vColor.a * (vSoft.x < -0.5 ? 1.0 : k.x * k.y);
}`;

const SOLID_VERTEX = `${HEADER}${SHEET_GLSL}
in vec3 position;
uniform vec3 uAt, uTurn; uniform float uSize;
void main() {
  vec3 q = position * uSize;
  q.xz = mat2(cos(uTurn.y), sin(uTurn.y), -sin(uTurn.y), cos(uTurn.y)) * q.xz;
  q.yz = mat2(cos(uTurn.x), sin(uTurn.x), -sin(uTurn.x), cos(uTurn.x)) * q.yz;
  gl_Position = project(uAt + q);
}`;

const LINE_FRAGMENT = `${HEADER}
out vec4 o; uniform vec3 uLine; uniform float uAlpha;
void main() { o = vec4(uLine, 1.0) * uAlpha; }`;

/** Line-drawn solids, each a list of segment end points in a unit box. */
function solids(): Float32Array[] {
  const out: number[][] = [];
  const tau = Math.PI * 2;
  const make = (fn: (seg: (a: number[], b: number[]) => void) => void) => { const v: number[] = []; fn((a, b) => v.push(...a, ...b)); out.push(v); };
  // Icosahedron.
  make(seg => {
    const g = (1 + Math.sqrt(5)) / 2, n = Math.hypot(1, g), v: number[][] = [];
    for (const a of [-1, 1]) for (const b of [-g, g]) v.push([0, a / n, b / n], [a / n, b / n, 0], [b / n, 0, a / n]);
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (Math.hypot(v[i]![0]! - v[j]![0]!, v[i]![1]! - v[j]![1]!, v[i]![2]! - v[j]![2]!) < 1.1) seg(v[i]!, v[j]!);
  });
  // Torus.
  make(seg => {
    const at = (i: number, j: number) => { const a = (i / 26) * tau, b = (j / 9) * tau, r = 0.72 + 0.26 * Math.cos(b); return [Math.cos(a) * r, 0.26 * Math.sin(b), Math.sin(a) * r]; };
    for (let i = 0; i < 26; i++) for (let j = 0; j < 9; j++) { seg(at(i, j), at(i + 1, j)); seg(at(i, j), at(i, j + 1)); }
  });
  // Spiral stair.
  make(seg => {
    const at = (i: number, r: number) => { const a = (i / 18) * tau; return [Math.cos(a) * r, i / 24 - 0.9, Math.sin(a) * r]; };
    for (let i = 0; i < 43; i++) { seg(at(i, 0.62), at(i + 1, 0.62)); seg(at(i, 0.16), at(i + 1, 0.16)); seg(at(i, 0.16), at(i, 0.62)); }
  });
  // Vase, turned on a lathe.
  make(seg => {
    const at = (i: number, j: number) => { const a = (i / 14) * tau, y = j / 12, r = 0.2 + 0.36 * Math.sin(y * 2.7 + 0.25) ** 2 + 0.1 * y * y; return [Math.cos(a) * r, y * 1.8 - 0.9, Math.sin(a) * r]; };
    for (let j = 0; j <= 12; j++) for (let i = 0; i < 14; i++) { seg(at(i, j), at(i + 1, j)); if (j < 12) seg(at(i, j), at(i, j + 1)); }
  });
  // Nested frames.
  make(seg => {
    for (const r of [0.85, 0.55, 0.28]) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) for (const s of [-r, r]) for (const u of [-r, r]) {
      const p0 = [0, 0, 0], p1 = [0, 0, 0], c = 3 - a - b; p0[a] = -r; p1[a] = r; p0[b] = p1[b] = s; p0[c] = p1[c] = u; seg(p0, p1);
    }
  });
  return out.map(v => new Float32Array(v));
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mod = (a: number, m: number) => ((a % m) + m) % m;
const STEPS = 380, SLABS = 48, OWN = "data-oc-overlay";
const CUBE = `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.5 14 4.8v6.4L8 14.5 2 11.2V4.8zM2 4.8l6 3.3 6-3.3M8 8.1v6.4"/></svg>`;

type Color = [number, number, number, number];
function css(color: string): Color {
  const m = color.match(/[\d.]+/g)?.map(Number) ?? [];
  // color(srgb r g b / a) is already 0–1.
  const k = color.startsWith("color(") ? 1 : 255;
  return m.length < 3 ? [0, 0, 0, 0] : [m[0]! / k, m[1]! / k, m[2]! / k, m[3] ?? 1];
}
const over = (a: Color, b: Color): Color => [a[0] * a[3] + b[0] * (1 - a[3]), a[1] * a[3] + b[1] * (1 - a[3]), a[2] * a[3] + b[2] * (1 - a[3]), 1];

interface Block { el: HTMLElement; x: number; y: number; w: number; h: number; slab: boolean; color: Color; ink: Color; on: boolean }
interface Section { el: HTMLElement; title: string; x: number; y: number; w: number; h: number; color: Color }
interface Sign { x: number; y: number; at: number; beside: boolean; label: HTMLButtonElement }
interface Note { text: string; x: number; y: number; w: number; block: Block; label: HTMLElement }

export const pageFlythrough = defineOriginal({
  slug: "page-flythrough",
  name: "Page Fly-through",
  tagline: "An ordinary page, until someone presses the button and it tips back into space.",
  description:
    "Your page scrolls as it always did. Press the button and, in under a second, it lies back into a long curved sheet: what you were reading stays in front of you, and the rest climbs away behind it. Cards lift off as slabs, headings gain depth, notes grow leader lines and an index draws itself down the side. It is still your real page, so you can go on scrolling, follow links, select text and fill in the form. Press Back and it lies flat again exactly where you were.",
  medium: "Projective CSS matrices on real sections · WebGL sheet, slabs and line work on the same curve",
  version: "3.1.0",
  tags: {
    mood: ["cinematic", "editorial", "immersive", "bold"],
    capability: ["dom", "3d", "scroll", "storytelling"],
    interaction: ["click", "scroll", "cursor", "keyboard"],
    use: ["launch page", "product release", "long page", "case study", "event site"],
  },
  cost: "medium",
  dom: "under",
  surface: "viewport",
  schema,
  presets: {
    page: {},
    "in space": { open: true },
    steep: { open: true, tilt: 70, distance: 0.6, raise: 40 },
    blueprint: { open: true, space: "#0c2a5b", lines: "#cfe0ff", grid: 0.9, objects: 0.9 },
    daylight: { open: true, space: "#dcdcd6", lines: "#1c1f1d", grid: 0.7 },
    "show reel": { open: true, reel: true },
  },
  reducedMotion: "static",
  fallback: "transparent",
  fallbackDemo: () => `<div style="position:absolute;inset:0;overflow:auto">${demoMarkup()}</div>`,
  guidance: {
    summary: "Wraps a normal scrolling page and adds a button that tips it back into a curved 3D sheet, with every link, field and scroll position kept.",
    use: ["Launch and release pages with several coloured sections", "Case studies and catalogues", "Any long page that deserves a second way to look at it"],
    avoid: ["Pages with one short section", "Sections whose look depends on background images (the sheet carries solid colours)"],
    notes: [
      "Wrap your sections and leave the height alone: the page scrolls as usual. Give it a fixed height instead and it scrolls inside.",
      "Each direct child is a section. Its background colour becomes a band of the sheet; override with data-oc-color.",
      "data-oc-title names a section in the index, data-oc-note adds a leader-line label, data-oc-slab makes any element one raised slab. Elements with a background, border or shadow become slabs by themselves.",
      "A page that is a map can rise into the land it shows: set map, heights and light, mark the flat picture's words and buttons data-oc-flat (they fade away), an SVG path data-oc-route (it is drawn up the hill) and any point data-oc-sign=\"Name|note\" (it grows a sign that takes you there; data-oc-beside puts the sign next to the point instead of above it).",
      "Open it from your own control with the open prop, and listen for `outcraft:toggle` on the host ({ open }).",
      "Nothing is copied or moved in the page, so focus, forms, video and text selection carry on. Tall single blocks stay flat rather than bending: split them if they look stiff.",
      "An ancestor with overflow: hidden stops the stage from sticking. Use overflow: clip there.",
      "Reduced motion switches at once, without travel. Without WebGL the page simply stays a page.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx, raw = gl.gl, host = ctx.element;
    let params: Params = initial;

    // ——— The page. Vanilla hosts may put sections straight in the host; they get the wrapper React provides.
    let content = host.querySelector<HTMLElement>(":scope > [data-outcraft-content]"), wrapped = false;
    const canvas = host.querySelector<HTMLCanvasElement>(":scope > canvas[data-outcraft]")!;
    if (!content) {
      wrapped = true;
      content = document.createElement("div");
      content.setAttribute("data-outcraft-content", "");
      content.append(...[...host.childNodes].filter(n => n !== canvas));
      host.append(content);
    }
    const page = content, ownBackground = page.style.background;
    let demo: HTMLElement | null = null;
    if (!page.firstElementChild) {
      page.insertAdjacentHTML("beforeend", demoMarkup());
      demo = page.lastElementChild as HTMLElement;
    }
    const dom = bridge(host);

    // Canvas, page and chrome share one grid cell as tall as the page; the first and last stick to the window.
    const chrome = document.createElement("div");
    chrome.setAttribute(OWN, "");
    chrome.style.cssText = "grid-area:1/1;position:sticky;top:0;align-self:start;min-width:0;z-index:5;pointer-events:none;overflow:clip;font:500 11px/1.25 ui-monospace,SFMono-Regular,Menlo,monospace";
    chrome.innerHTML = `<svg width="100%" height="100%" style="position:absolute;inset:0;overflow:visible" fill="none" aria-hidden="true"><path stroke-width="1"/><path stroke-width="1" stroke-opacity=".45"/></svg><div data-marks aria-hidden="true"></div><div data-signs role="group" aria-label="Stops" style="visibility:hidden"></div><nav aria-label="Sections" style="position:absolute;left:clamp(12px,1.6vw,24px);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:2px;pointer-events:auto"></nav><button type="button" style="position:absolute;display:inline-flex;align-items:center;gap:8px;min-height:38px;padding:0 14px 0 12px;border:0;border-radius:10px;font:500 13px/1 var(--font-sans,ui-sans-serif,system-ui,sans-serif);cursor:pointer;pointer-events:auto;box-shadow:0 1px 2px #0003,0 6px 20px #0002">${CUBE}<span></span></button>`;
    // Holds the page's length while the page itself hangs in the window.
    const length = document.createElement("div");
    length.setAttribute(OWN, ""); length.setAttribute("aria-hidden", "true");
    length.style.cssText = "grid-area:1/1;width:1px;height:0;visibility:hidden;pointer-events:none";
    host.append(length, chrome);
    const [leaders, threads] = [...chrome.querySelectorAll("path")] as [SVGPathElement, SVGPathElement];
    const marks = chrome.querySelector<HTMLElement>("[data-marks]")!, nav = chrome.querySelector("nav")!, button = chrome.querySelector("button")!, posts = chrome.querySelector<HTMLElement>("[data-signs]")!;
    dom.style(host, { display: "grid", "grid-template-columns": "minmax(0,1fr)" });
    dom.style(page, { "grid-area": "1/1", "align-self": "start", "min-width": "0", height: "auto", position: "relative", "z-index": "1" });
    canvas.style.cssText = "grid-area:1/1;position:sticky;top:0;align-self:start;width:100%;display:block;visibility:hidden;pointer-events:none;z-index:0";

    let contained = false, live = false;
    /** A host with a height of its own scrolls inside itself; otherwise the window does the scrolling. */
    function settle() {
      contained = page.offsetHeight > host.clientHeight + 2;
      const held = params.reel && !hands;
      dom.style(host, contained ? { overflow: held ? "hidden" : "hidden auto", "scrollbar-width": "thin", "overscroll-behavior": "auto" } : { overflow: "clip" });
      if (contained && !held) host.setAttribute("data-lenis-prevent", ""); else host.removeAttribute("data-lenis-prevent");
    }
    let hands = false;

    // ——— Measuring. Everything is read from the flat page, so 3D never skews it.
    let sections: Section[] = [], blocks: Block[] = [], notes: Note[] = [], paper: Color = [1, 1, 1, 1];
    let signs: Sign[] = [], route: [number, number][] = [], drawn = 0;
    let land = params.map && params.heights ? landscape(ctx, params) : null;
    const landed = () => land?.state === "ready";
    let total = 1, offset = 0, W = 1, H = 1, dirty = true;
    const touched = new Set<HTMLElement>();
    const kids = (el: Element) => [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !c.hasAttribute(OWN));

    function flatten() {
      for (const el of touched) dom.restore(el);
      touched.clear();
      for (const n of notes) n.label.remove();
      posts.replaceChildren();
      notes = []; blocks = []; sections = []; signs = []; route = [];
      page.style.background = ownBackground;
      dom.style(page, { position: "relative", height: "auto", overflow: "visible", visibility: "" });
      length.style.height = "0";
    }
    const dress = (el: HTMLElement, styles: Record<string, string>) => { touched.add(el); dom.style(el, styles); };

    function measure() {
      const at = host.scrollTop;
      flatten();
      settle();
      host.scrollTop = at;
      dirty = false;
      const base = page.getBoundingClientRect(), hostBox = host.getBoundingClientRect();
      total = base.height; offset = base.top - hostBox.top + host.scrollTop;
      W = Math.max(1, page.offsetWidth); H = Math.max(1, Math.min(total, contained ? host.clientHeight : window.innerHeight));
      const box = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height }; };

      if (landed()) {
        // The land takes the page's place. Only words and buttons are still the page, and they fade.
        for (const el of page.querySelectorAll<HTMLElement>("[data-oc-flat]")) {
          const b = box(el);
          if (b.w < 1 || b.h < 1) continue;
          blocks.push({ el, ...b, slab: false, color: paper, ink: paper, on: true });
          dress(el, { "transform-origin": "0 0", "will-change": "transform", transition: "none", transform: "none", visibility: "visible", opacity: "1" });
        }
        const line = page.querySelector<SVGPathElement>("path[data-oc-route]"), fit = line?.getScreenCTM();
        if (line && fit) for (let i = 0, long = line.getTotalLength(); i <= STEPS; i++) { const q = line.getPointAtLength((i / STEPS) * long).matrixTransform(fit); route.push([q.x - base.left, q.y - base.top]); }
        for (const el of page.querySelectorAll<HTMLElement>("[data-oc-sign]")) {
          const b = box(el), [name, note] = el.getAttribute("data-oc-sign")!.split("|") as [string, string?], y = b.y + b.h / 2;
          const label = document.createElement("button");
          label.type = "button"; label.className = "oc-sign";
          label.style.cssText = "position:absolute;left:0;top:0;width:max-content;pointer-events:auto;cursor:pointer;visibility:hidden";
          label.append(Object.assign(document.createElement("b"), { textContent: name }));
          if (note) label.append(" ", Object.assign(document.createElement("span"), { textContent: note }));
          label.addEventListener("click", () => { goTo(y); toggle(false); });
          posts.append(label);
          const x = b.x + b.w / 2, off = (q: [number, number]) => Math.hypot(q[0] - x, q[1] - y);
          signs.push({ x, y, label, beside: el.hasAttribute("data-oc-beside"), at: route.reduce((m, q, i) => (off(q) < off(route[m]!) ? i : m), 0) });
        }
        dom.style(page, { visibility: "hidden" });
        hang(at);
        return;
      }

      // Where the sections are: the first level that has more than one of them.
      let root = page;
      const chain = [root];
      while (kids(root).length === 1 && kids(kids(root)[0]!).length > 1) chain.push(root = kids(root)[0]!);
      paper = [1, 1, 1, 1];
      const behind: Color[] = [];
      for (let n: HTMLElement | null = root; n; n = n.parentElement) { const c = css(getComputedStyle(n).backgroundColor); behind.push(c); if (c[3] > 0.99) break; }
      for (const c of behind.reverse()) if (c[3] > 0) paper = over(c, paper);
      page.style.background = "transparent";
      for (const el of chain.slice(1)) dress(el, { background: "transparent" });

      const clear = { "background-color": "transparent", "background-image": "none", "border-color": "transparent", "box-shadow": "none", overflow: "visible" };
      const walk = (el: HTMLElement, under: Color, top: boolean) => {
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.position === "fixed") return;
        const b = box(el), fill = css(cs.backgroundColor);
        if (b.w < 1 || b.h < 1) return;
        const paints = fill[3] > 0.02 || cs.backgroundImage !== "none" || cs.boxShadow !== "none" || (parseFloat(cs.borderTopWidth) > 0 && parseFloat(cs.borderLeftWidth) > 0);
        const inner = kids(el), named = el.hasAttribute("data-oc-slab");
        const words = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim());
        const whole = named || !inner.length || words || el.children.length !== inner.length || (paints && !top)
          || inner.some(c => getComputedStyle(c).display.startsWith("inline")) || /^(UL|OL|TABLE|FORM|FIGURE|VIDEO|IFRAME|PICTURE)$/.test(el.tagName) && b.h < H * 0.7;
        if (!whole) { if (top || cs.overflow !== "visible") dress(el, clear); for (const c of inner) walk(c, under, false); return; }
        const slab = named || (paints && b.h > 70 && b.w > 110);
        blocks.push({ el, ...b, slab, color: over(fill, under), ink: css(cs.color), on: true });
        const size = parseFloat(cs.fontSize), deep = Math.round(clamp(size * 0.13, 0, 15) * params.extrude);
        const styles: Record<string, string> = { "transform-origin": "0 0", "will-change": "transform", transition: "none", transform: "none", visibility: "inherit" };
        if (size >= 30 && words && deep > 1 && !slab) {
          const side = over([...css(cs.color).slice(0, 3), 0.42] as Color, over([0.5, 0.5, 0.5, 1], under)).slice(0, 3).map(v => Math.round(v * 255)).join(" ");
          styles["text-shadow"] = [...Array.from({ length: deep }, (_, i) => `${((i + 1) * 0.35).toFixed(1)}px ${i + 1}px 0 rgb(${side})`), `${deep}px ${deep * 1.9}px ${deep}px rgb(0 0 0/.3)`].join(",");
        }
        dress(el, styles);
      };
      const parts = [...page.querySelectorAll<HTMLElement>("[data-oc-part]")];
      for (const el of parts.length ? parts : kids(root)) {
        const cs = getComputedStyle(el), b = box(el);
        if (b.h < 1 || cs.position === "fixed") continue;
        const own = el.getAttribute("data-oc-color"), hex = own && /^#([\da-f]{3}|[\da-f]{6})$/i.test(own) ? rgb(own) : null;
        const color: Color = hex ? [hex[0]!, hex[1]!, hex[2]!, 1] : over(css(cs.backgroundColor), paper);
        sections.push({ el, ...b, color, title: el.getAttribute("data-oc-title") ?? el.querySelector("h1,h2,h3")?.textContent?.trim().slice(0, 24) ?? "" });
        walk(el, color, true);
      }
      if (params.notes) for (const block of blocks) for (const el of [block.el, ...block.el.querySelectorAll<HTMLElement>("[data-oc-note]")]) {
        const text = el.getAttribute("data-oc-note");
        if (!text) continue;
        const label = document.createElement("div");
        label.textContent = text;
        label.style.cssText = "position:absolute;left:0;top:0;width:max-content;max-width:180px;font:600 13px/1.2 var(--font-sans,ui-sans-serif,system-ui,sans-serif);letter-spacing:-.01em;visibility:hidden";
        marks.append(label);
        notes.push({ text, ...box(el), block, label });
      }
      nav.replaceChildren(...sections.filter(s => s.title).map(s => {
        const b = document.createElement("button");
        b.type = "button"; b.textContent = s.title;
        b.style.cssText = "all:unset;cursor:pointer;padding:4px 6px;color:inherit;transition:opacity .2s";
        b.addEventListener("click", () => goTo(s.y));
        b.addEventListener("focus", () => { if (b.matches(":focus-visible")) b.style.outline = "2px solid currentColor"; });
        b.addEventListener("blur", () => { b.style.outline = ""; });
        return b;
      }));

      hang(at);
    }
    /** Hold the page's length, and hang the page itself in the window: scrolling moves only our own numbers. */
    function hang(at: number) {
      length.style.height = `${total}px`;
      dom.style(page, { position: "sticky", top: "0px", height: `${H}px`, overflow: "clip" });
      host.scrollTop = at;
    }

    // ——— Switching.
    let want = params.open, t = want && ctx.reducedMotion ? 1 : 0;
    const relabel = () => {
      button.lastElementChild!.textContent = want ? params.back : params.label;
      button.setAttribute("aria-pressed", String(want));
      button.style.background = "#141517"; button.style.color = "#fff";
      const [v, h] = params.button === "none" ? ["bottom", "left"] : params.button.split("-") as [string, string];
      for (const side of ["left", "right", "top", "bottom"]) button.style.setProperty(side, side === v || side === h ? `calc(16px + var(--oc-inset-${side}, 0px))` : "auto");
      button.style.display = params.button === "none" ? "none" : "inline-flex";
      const lum = rgb(params.space).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i]!, 0);
      chrome.style.color = lum > 0.4 ? "#141517" : "#fff";
    };
    function toggle(next: boolean, tell = true) {
      if (want === next) return;
      want = next;
      relabel();
      if (tell) host.dispatchEvent(new CustomEvent("outcraft:toggle", { bubbles: true, detail: { open: want } }));
      ctx.invalidate();
    }
    /** Brings a point of the page to where a reader looks first. */
    function goTo(y: number, smooth = !ctx.reducedMotion) {
      const flat = flatTop() + y - H * 0.24, behavior: ScrollBehavior = smooth ? "smooth" : "auto";
      if (contained) host.scrollBy({ top: flat, behavior }); else window.scrollBy({ top: flat + chrome.getBoundingClientRect().top, behavior });
    }
    /** Where the top of the flat page lies, in stage pixels. */
    const flatTop = () => host.getBoundingClientRect().top + offset - host.scrollTop - chrome.getBoundingClientRect().top;

    const inside = (el: Element | null) => blocks.find(b => el && b.el.contains(el));
    const onButton = () => toggle(!want);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && want && !e.defaultPrevented) { toggle(false); e.preventDefault(); } };
    const onFocus = (e: FocusEvent) => {
      const b = live ? inside(e.target as Element) : undefined;
      // The browser would scroll to where the element seems to be; put it where it can be read instead.
      if (b && (e.target as Element).matches(":focus-visible")) { const y = flatTop() + b.y; if (y < H * 0.05 || y + Math.min(b.h, H * 0.4) > H * 0.95) goTo(b.y, false); }
    };
    const onLink = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[href^='#']"), id = a?.getAttribute("href")!.slice(1);
      const to = id && !e.defaultPrevented && (live || contained) ? document.getElementById(id) : null;
      if (!to || !page.contains(to)) return;
      e.preventDefault(); e.stopPropagation();
      const s = sections.find(q => q.el === to || q.el.contains(to)), b = inside(to);
      goTo(b ? b.y : s ? s.y : to.getBoundingClientRect().top - page.getBoundingClientRect().top);
    };
    let away = 0;
    // A swipe past a preview is only passing: on a touch screen it takes a tap to stop the reel and scroll inside.
    const onHands = (e: Event) => { if (!hands && e.type === "pointerdown" && (e as PointerEvent).pointerType === "touch") return; take(); };
    const take = () => { away = 0; if (!params.reel || hands) return; hands = true; dirty = true; if (!live) settle(); };
    const onLeave = () => { if (hands) away = 0.001; };
    button.addEventListener("click", onButton);
    host.addEventListener("keydown", onKey);
    host.addEventListener("focusin", onFocus);
    host.addEventListener("click", onLink);
    host.addEventListener("pointerdown", onHands);
    host.addEventListener("click", onHands);
    host.addEventListener("pointerleave", onLeave);
    const stale = () => { dirty = true; if (!live) settle(); ctx.invalidate(); };
    const sizes = new ResizeObserver(() => { const w = page.offsetWidth; if (!live || w !== W || (contained ? host.clientHeight : Math.min(total, window.innerHeight)) !== H) stale(); });
    sizes.observe(host); sizes.observe(page);
    const inner = new ResizeObserver(entries => {
      if (live && entries.some(e => { const s = sections.find(q => q.el === e.target); return s && Math.abs((e.target as HTMLElement).offsetHeight - s.h) > 1.5; })) stale();
    });
    const edits = new MutationObserver(() => { if (live) stale(); });
    edits.observe(page, { childList: true, subtree: true, characterData: true });
    relabel();
    settle();

    // ——— Drawing.
    const band = gl.program(BAND_VERTEX, BAND_FRAGMENT), gridP = gl.program(BAND_VERTEX, GRID_FRAGMENT);
    const shape = gl.program(SHAPE_VERTEX, SHAPE_FRAGMENT), line = gl.program(SOLID_VERTEX, LINE_FRAGMENT);
    const ROWS = 72, strip = new Float32Array((ROWS + 1) * 4);
    for (let i = 0; i <= ROWS; i++) strip.set([0, i / ROWS, 1, i / ROWS], i * 4);
    const ribbon = gl.geometry([{ location: 0, data: strip, size: 2 }], (ROWS + 1) * 2, raw.TRIANGLE_STRIP);
    const buffers = (n: number, mode: number) => {
      const pos = new Float32Array(n * 4), color = new Float32Array(n * 4), soft = new Float32Array(n * 2);
      const at = (name: string) => raw.getAttribLocation(shape.handle, name);
      const g = gl.geometry([{ location: at("position"), data: pos, size: 4, dynamic: true }, { location: at("color"), data: color, size: 4, dynamic: true }, { location: at("soft"), data: soft, size: 2, dynamic: true }], 0, mode);
      return { pos, color, soft, g, n: 0 };
    };
    type Buffer = ReturnType<typeof buffers>;
    const faces = buffers(SLABS * 24, raw.TRIANGLES), rims = buffers(SLABS * 16, raw.LINES), track = land ? buffers(STEPS * 12, raw.TRIANGLES) : null;
    const put = (b: Buffer, c: readonly number[], color: readonly number[], u = -1, v = -1) => { b.pos.set(c, b.n * 4); b.color.set(color, b.n * 4); b.soft.set([u, v], b.n * 2); b.n++; };
    const flush = (b: Buffer) => { b.g.write(0, b.pos); b.g.write(1, b.color); b.g.write(2, b.soft); b.g.count = b.n; if (b.n) b.g.draw(); b.n = 0; };
    const things: Geometry[] = solids().map(data => gl.geometry([{ location: raw.getAttribLocation(line.handle, "position"), data, size: 3 }], data.length / 3, raw.LINES));
    const ticks = Array.from({ length: 12 }, () => { const s = document.createElement("span"); s.style.cssText = "position:absolute;left:0;top:0;opacity:.55;visibility:hidden"; marks.append(s); return s; });
    const place = (el: HTMLElement, x: number, y: number, extra = "") => { el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)${extra}`; el.style.visibility = "visible"; };

    function leave() {
      flatten();
      live = false;
      drawn = 0;
      canvas.style.visibility = marks.style.visibility = nav.style.visibility = posts.style.visibility = "hidden";
      leaders.setAttribute("d", ""); threads.setAttribute("d", "");
      for (const s of ticks) s.style.visibility = "hidden";
      inner.disconnect();
      settle();
    }

    /** One frame of a page that has risen into the land it shows. */
    function country(land: Land, pose: Pose, s0: number, dt: number, ox: number, oy: number) {
      const tall = params.landTall * total, wide = tall * land.aspect, up = params.landTop * total, relief = params.relief * total, rise = clamp((t - 0.12) / 0.88);
      const smooth = (v: number) => { v = clamp(v); return v * v * (3 - 2 * v); };
      const raised = (x: number, y: number) => { const v = (y + up) / tall; return land.height((x - W / 2) / wide + 0.5, v) * relief * smooth(rise * 1.7 - 0.7 * (1 - v)); };
      // The camera climbs with the ground under it: the average of a small patch, so it glides over gullies.
      let ground = 0;
      for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) ground += raised(W / 2 + j * total * 0.03, clamp(s0, 0, total) + i * total * 0.02) / 35;
      const nY = Math.sin(pose.floor), nZ = Math.cos(pose.floor);
      pose = { ...pose, anchor: pose.anchor + nY * ground, back: pose.back + nZ * ground };

      // The curve, looked up instead of worked out: signs and route ask for it thousands of times.
      const N = 256, far = s0 + up, step = tall / N, curve = new Float32Array((N + 2) * 2);
      for (let i = 0; i < N + 2; i++) curve.set(sheetAt(pose, far - i * step), i * 2);
      const spot = (x: number, y: number, lift = 0): Point => {
        const a = clamp((y + up) / step, 0, N), i = a | 0, f = a - i, Y = curve[i * 2]!, Z = curve[i * 2 + 1]!, dY = Y - curve[i * 2 + 2]!, dZ = Z - curve[i * 2 + 3]!, l = Math.hypot(dY, dZ) || 1, h = raised(x, y) + lift;
        return [x - W / 2, Y - dY * f - (dZ / l) * h, Z - dZ * f + (dY / l) * h];
      };
      const px = (q: Point) => projectPx(pose, q);
      /** Does nearer ground stand in front of this point? */
      const hidden = (y: number, q: { x: number; y: number }) => {
        for (let d = total * 0.012, k = 1; k < 26; k++, d *= 1.13) {
          const y2 = y + d * k * 0.5;
          if (y2 > total - 1) return false;
          const flat = clamp((y2 + up) / step, 0, N) | 0, w = (pose.lens - curve[flat * 2 + 1]!) / pose.lens;
          if (w <= 0.15) return false;
          if (px(spot((q.x - W / 2 - pose.pan) * w + pose.pan + W / 2, y2)).y < q.y - 2) return true;
        }
        return false;
      };

      const fade = 1 - smooth(t / 0.3);
      for (const b of blocks) {
        const A = spot(b.x, b.y), Z = spot(b.x, b.y + b.h), pa = px(A), pz = px(Z), on = fade > 0 && pz.y > -40 && pa.y < H + 40 && pa.k > 0 && pz.k > 0;
        if (on) { b.el.style.transform = blockMatrix(pose, b.h, [b.x - W / 2, A[1], A[2]], [b.x - W / 2, Z[1], Z[2]], b.x + ox, b.y + oy); b.el.style.opacity = fade.toFixed(3); }
        if (on !== b.on) { b.on = on; b.el.style.visibility = on ? "visible" : "hidden"; }
      }

      const haze = rgb(params.space), open = params.backdrop === "none";
      if (open) gl.clear(0, 0, 0, 0); else gl.clear(haze[0], haze[1], haze[2], 1);
      raw.enable(raw.BLEND); raw.blendFunc(raw.ONE, raw.ONE_MINUS_SRC_ALPHA);
      land.draw({ uStage: [W, H, pose.lens, pose.pan], uTilt: [pose.floor, pose.wall, pose.near], uCam: [pose.anchor, pose.back], uLand: [wide, tall, -up, s0], uRelief: relief, uRise: rise, uSun: params.light ? 1 : 0, uHaze: [...haze.slice(0, 3)], uClear: open ? 1 : 0 });

      // The route draws itself up the hill. Where ground hides it, it goes thin, as on a drawing.
      if (t === 1) drawn = ctx.reducedMotion || dt === 0 ? 1 : want ? Math.min(1, drawn + dt / 2.6) : drawn;
      const reach = smooth(drawn) * (route.length - 1), colour = rgb(params.trail), show = clamp((t - 0.7) / 0.3);
      if (track && reach > 0) {
        const pts = route.slice(0, Math.ceil(reach) + 1).map(([x, y]) => { const q = px(spot(x, y, total * 0.0012)); return { ...q, dim: hidden(y, q) }; });
        const clip = (x: number, y: number) => [(x / W) * 2 - 1, 1 - (y / H) * 2, 0, 1];
        for (const pass of [0, 1]) for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i]!, b = pts[i + 1]!;
          if (a.k <= 0 || b.k <= 0) continue;
          const dim = a.dim || b.dim, l = Math.hypot(b.x - a.x, b.y - a.y) || 1, half = (r: number) => clamp(r * W * 0.0032, 1.5, 5) * (dim ? 0.5 : 1) + (pass ? 0 : 1.3);
          const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, ha = half(a.k), hb = half(b.k), ex = ((b.x - a.x) / l) * ha * 0.5, ey = ((b.y - a.y) / l) * ha * 0.5;
          const col = pass ? [...colour.slice(0, 3), (dim ? 0.45 : 1) * show] : [1, 1, 1, (dim ? 0 : 0.85) * show];
          const c0 = clip(a.x - ex + nx * ha, a.y - ey + ny * ha), c1 = clip(a.x - ex - nx * ha, a.y - ey - ny * ha), c2 = clip(b.x + ex + nx * hb, b.y + ey + ny * hb), c3 = clip(b.x + ex - nx * hb, b.y + ey - ny * hb);
          for (const c of [c0, c1, c2, c1, c3, c2]) put(track, c, col);
        }
        shape.use(); flush(track);
      }
      raw.disable(raw.BLEND);

      // Signs stand on their spots. Nearest first; one that would cover another grows a taller post.
      const boxes: number[][] = [], post = W < 700 ? 30 : 48;
      let d = "";
      for (const s of [...signs].sort((a, b) => b.y - a.y)) {
        const q = px(spot(s.x, s.y));
        const vis = route.length ? show * clamp((reach - s.at) / 12 + 1) : show, lw = s.label.offsetWidth, lh = s.label.offsetHeight;
        if (vis <= 0 || q.k <= 0 || q.y > H + 10 || q.y < 40 || q.x < 0 || q.x > W) { s.label.style.visibility = "hidden"; continue; }
        const pole = post * (0.4 + 0.6 * smooth(vis)), x = clamp(s.beside ? q.x + pole : q.x - lw / 2, 8, W - lw - 8);
        let y = s.beside ? q.y - lh / 2 : q.y - pole - lh;
        for (const [bx, by, bw, bh] of boxes as [number, number, number, number][]) if (x < bx + bw + 6 && x + lw + 6 > bx && y < by + bh + 6 && y + lh + 6 > by) y = by - lh - 6;
        if (y < 4 || y + lh > H * 0.88) { s.label.style.visibility = "hidden"; continue; }
        boxes.push([x, y, lw, lh]);
        s.label.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        s.label.style.opacity = (vis * clamp((H * 0.88 - y - lh) / 24)).toFixed(2); s.label.style.visibility = "visible";
        d += `M${q.x.toFixed(1)} ${q.y.toFixed(1)}` + (s.beside ? `L${x.toFixed(1)} ${(y + lh / 2).toFixed(1)}` : `V${(y + lh).toFixed(1)}`);
      }
      leaders.setAttribute("d", d); leaders.style.stroke = "currentColor"; leaders.style.opacity = "1";
    }

    let pan = 0, reelAt = 0, height = "";
    const fit = () => { const h = `${Math.min(contained ? host.clientHeight : window.innerHeight, contained ? Infinity : host.clientHeight)}px`; if (h !== height) { height = h; chrome.style.height = canvas.style.height = h; } };
    fit();

    return {
      resize() { fit(); if (live) dirty = true; },
      update(next, changed) {
        params = next;
        if (changed.some(k => k === "map" || k === "heights" || k === "light")) { land = params.map && params.heights ? landscape(ctx, params) : null; stale(); }
        if (changed.includes("open")) toggle(params.open, false);
        if (changed.some(k => k === "notes" || k === "extrude" || k === "reel")) stale();
        relabel();
      },
      frame(frame) {
        fit();
        const dt = frame.delta;
        if (away && (away += dt) > 6) { away = 0; hands = false; dirty = true; }
        const goal = want && land?.state !== "loading" ? 1 : 0;
        t = ctx.reducedMotion || dt === 0 ? goal : goal > t ? Math.min(1, t + dt / params.time) : Math.max(goal, t - dt / params.time);
        ctx.output();
        if (t === 0) { if (live) { leave(); gl.clear(); } return; }
        if (!live || dirty) {
          const fresh = !live;
          measure();
          live = true;
          if (fresh) { canvas.style.visibility = "visible"; marks.style.visibility = posts.style.visibility = ""; for (const s of sections) inner.observe(s.el); }
        }
        if (params.reel && !hands && contained && t === 1 && !ctx.reducedMotion) {
          reelAt = Math.abs(host.scrollTop - reelAt) > 2 ? host.scrollTop : reelAt;
          reelAt += dt * H * 0.08;
          if (reelAt >= total - H) reelAt = 0;
          host.scrollTop = reelAt;
        }

        // All reads first, then all writes.
        const stage = chrome.getBoundingClientRect(), hold = page.getBoundingClientRect(), top = flatTop();
        const ox = hold.left - stage.left, oy = hold.top - stage.top;
        const e = ease(t), rad = Math.PI / 180, small = W < 700;
        pan += ((frame.pointer.inside && !small ? (frame.pointer.x - 0.5) * W * 0.12 * params.look : 0) - pan) * (1 - Math.exp(-dt * 4));
        const y0 = 0.6 * H, raise = params.raise * e * Math.min(1, W / 820);
        const pose: Pose = { W, H, lens: H * 1.25, pan: pan * e, floor: params.tilt * rad * e, wall: (params.tilt + (-4 - params.tilt) * params.curve) * rad * e, near: (params.tilt + (6 - params.tilt) * params.curve) * rad * e, anchor: y0 + 0.12 * H * e, back: H * params.distance * e };
        let s0 = y0 - top; // the page's own y at the anchor line
        // A mountain is seen from below: the ground sits low in the window, and scrolling stops short of the summit.
        // On a short, wide window the page is many windows tall, so the camera stands further off, and the ground lower, to fit it.
        if (landed()) { const far = Math.max(1, total / H / 3.3); pose.back = H * ((1.25 + params.distance) * far - 1.25) * e; pose.anchor = y0 + (params.ground + 0.42 * (far - 1)) * H * e; s0 += (total * 0.4 + s0 * 0.6 - s0) * e; }
        const along = (y: number) => s0 - y;
        if (land && landed()) { country(land, pose, s0, dt, ox, oy); return; }
        const spot = (x: number, y: number, up = 0): Point => {
          const s = along(y), [Y, Z] = sheetAt(pose, s);
          if (!up) return [x - W / 2, Y, Z];
          const [Y2, Z2] = sheetAt(pose, s + 1), l = Math.hypot(Y2 - Y, Z2 - Z) || 1;
          return [x - W / 2, Y - ((Z2 - Z) / l) * up, Z + ((Y2 - Y) / l) * up];
        };
        const px = (q: Point) => projectPx(pose, q);
        const seen = (y: number) => clamp(1 - Math.abs(px(spot(W / 2, y)).y - H / 2) / (H * 0.62), 0, 0.08) / 0.08;

        // Blocks. A chord between two points of the curve, lifted along its own normal.
        const slabs: { b: Block; a: Point; z: Point; na: Point; nz: Point }[] = [];
        for (const b of blocks) {
          const A = spot(b.x, b.y), Z = spot(b.x, b.y + b.h);
          const dY = A[1] - Z[1], dZ = A[2] - Z[2], l = Math.hypot(dY, dZ) || 1, up = b.slab ? raise : 0.5 * e;
          const lift = (q: Point): Point => [q[0], q[1] - (dZ / l) * up, q[2] + (dY / l) * up];
          const na = lift(A), nz = lift(Z), pa = px(na), pz = px(nz);
          const on = pz.y > -40 && pa.y < H + 40 && pa.k > 0 && pz.k > 0;
          if (on) b.el.style.setProperty("transform", blockMatrix(pose, b.h, na, nz, b.x + ox, b.y + oy));
          if (on !== b.on) { b.on = on; b.el.style.setProperty("visibility", on ? "" : "hidden"); }
          if (on && b.slab && slabs.length < SLABS) slabs.push({ b, a: A, z: Z, na, nz });
        }

        // Space, then the page as bands of colour, then the slabs' shadows and sides.
        const space = rgb(params.space), ink = rgb(params.lines);
        gl.clear(space[0], space[1], space[2], 1);
        raw.enable(raw.BLEND); raw.blendFunc(raw.ONE, raw.ONE_MINUS_SRC_ALPHA);
        const common = { uStage: [W, H, pose.lens, pose.pan], uTilt: [pose.floor, pose.wall, pose.near], uCam: [pose.anchor, pose.back], uT: e, uLine: ink };
        if (params.grid > 0) { gridP.use().uniforms({ ...common, uBand: [-W * 2.2, W * 2.2, -H * 1.1, H * 3.8], uGrid: params.grid, uShift: mod(-s0, 420) }); ribbon.draw(); }
        if (params.objects > 0 && !small) {
          line.use();
          for (let k = Math.ceil((s0 - H * 3) / 430); k * 430 < s0 + H * 0.5; k++) {
            const h = mod(Math.sin(k * 127.1) * 43758.5, 1), h2 = mod(h * 91.7, 1), side = k % 2 ? 1 : -1;
            const y = k * 430, at = spot(W / 2 + side * (W * (0.62 + h * 0.34)), y, 60 + h2 * 200), far = along(y) / H;
            line.uniforms({ ...common, uAt: at, uSize: H * (0.09 + 0.09 * h2), uTurn: [0.4 + h, frame.time * 0.16 * side + h * 6, 0], uAlpha: params.objects * 0.62 * e * clamp((3 - far) / 1.2) });
            things[mod(k, things.length)]!.draw();
          }
        }
        band.use();
        for (const s of [{ x: 0, y: 0, w: W, h: total, color: paper }, ...sections]) {
          const a = along(s.y), z = Math.max(along(s.y + s.h), -H * 1.4);
          if (z > H * 4 || a < -H * 1.4) continue;
          // Neighbours overlap by a hair so no seam shows between them.
          band.uniforms({ ...common, uBand: [s.x - W / 2, s.x + s.w - W / 2, z - 0.6, Math.min(a, H * 4)], uColor: s.color.slice(0, 3) });
          ribbon.draw();
        }
        for (const { b, a, z, na, nz } of slabs) {
          const right = (q: Point): Point => [q[0] + b.w, q[1], q[2]], c = (q: Point) => projectClip(pose, q);
          const pad = raise * 1.5, dx = raise * 0.9, ky = (z[1] - a[1]) / b.h, kz = (z[2] - a[2]) / b.h;
          const sh = (u: number, v: number) => c([a[0] - pad + dx + u * (b.w + pad * 2), a[1] + ky * (v * (b.h + pad * 2) - pad * 0.4), a[2] + kz * (v * (b.h + pad * 2) - pad * 0.4)]);
          for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]] as const) put(faces, sh(u, v), [0, 0, 0, 0.42 * e], u, v);
          const wall = (p0: Point, p1: Point, q0: Point, q1: Point, k: number) => { const col = [b.color[0] * k, b.color[1] * k, b.color[2] * k, 1]; for (const q of [p0, p1, q0, p1, q1, q0]) put(faces, c(q), col); };
          wall(nz, right(nz), z, right(z), 0.72); wall(na, nz, a, z, 0.84); wall(right(na), right(nz), right(a), right(z), 0.6);
          const rim = [b.ink[0], b.ink[1], b.ink[2], 0.5 * e];
          for (const [q, r] of [[z, right(z)], [a, z], [right(a), right(z)], [z, nz], [right(z), right(nz)], [a, na], [right(a), right(na)], [nz, right(nz)]] as const) { put(rims, c(q), rim); put(rims, c(r), rim); }
        }
        shape.use(); flush(faces); flush(rims);
        raw.disable(raw.BLEND);

        // Labels, index and measurements, in the page's own space but always upright.
        const show = clamp((t - 0.6) / 0.4);
        marks.style.opacity = nav.style.opacity = String(show);
        const shown = params.index && !small && nav.childElementCount > 1;
        let d = "", n = 0;
        for (const note of notes) {
          const up = note.block.slab ? raise : 0, right = note.x + note.w / 2 >= W * 0.45;
          const q = px(spot(right ? note.x + note.w : note.x, note.y, up)), dir = right ? 1 : -1, vis = small ? 0 : seen(note.y) * show;
          if (vis < 0.02 || q.y < 70 || q.y > H - 30) { note.label.style.visibility = "hidden"; continue; }
          const lw = note.label.offsetWidth, lh = note.label.offsetHeight, ex = q.x + dir * 26, ly = q.y - 26;
          // The words stand out in space, past the edge of the sheet; with no room there, they wait.
          const from = right ? Math.max(ex, px(spot(W, note.y)).x + 14) : Math.min(ex, px(spot(0, note.y)).x - 14), end = from + dir * lw;
          const crowded = shown && Math.min(from, end) < nav.offsetLeft + nav.offsetWidth + 8 && Math.abs(ly - H / 2) < nav.offsetHeight / 2 + lh + 12;
          if (end < 8 || end > W - 8 || crowded) { note.label.style.visibility = "hidden"; continue; }
          d += `M${q.x - 2.5} ${q.y}a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M${q.x} ${q.y}L${ex} ${ly}L${end} ${ly}`;
          place(note.label, Math.min(from, end), ly - lh - 5);
          note.label.style.opacity = vis.toFixed(2);
        }
        leaders.setAttribute("d", d);
        leaders.style.stroke = threads.style.stroke = "currentColor";
        leaders.style.opacity = threads.style.opacity = String(show);
        for (const s of ticks) s.style.visibility = "hidden";
        if (!small) for (let y = Math.max(0, Math.ceil((s0 - H * 2.6) / 500) * 500); y < Math.min(total, s0 + H) && n < ticks.length; y += 500) for (const side of [-1, 1]) {
          const q = px(spot(side < 0 ? 0 : W, y)), s = ticks[n];
          if (!s || q.y < 60 || q.y > H - 20) continue;
          n++;
          const text = String(y);
          if (s.textContent !== text) s.textContent = text;
          place(s, q.x + side * 10, q.y - 7, side < 0 ? " translateX(-100%)" : "");
        }
        nav.style.visibility = shown ? "visible" : "hidden";
        d = "";
        if (shown) {
          const reading = s0 - H * 0.12, active = Math.max(0, sections.findIndex(s => reading < s.y + s.h));
          let i = 0;
          for (const s of sections) {
            if (!s.title) continue;
            const item = nav.children[i++] as HTMLElement, on = s === sections[active];
            item.style.opacity = on ? "1" : ".5";
            if (on) item.setAttribute("aria-current", "true"); else item.removeAttribute("aria-current");
            if (!on) continue;
            const x = nav.offsetLeft + item.offsetLeft + item.offsetWidth + 4, y = nav.offsetTop - nav.offsetHeight / 2 + item.offsetTop + item.offsetHeight / 2;
            for (const { b, na } of slabs.filter(q => q.b.y >= s.y && q.b.y < s.y + s.h).slice(0, 4)) {
              const q = px(na);
              if (q.x > x + 20 && q.y > 40 && q.y < H && b.on) d += `M${x} ${y}C${x + (q.x - x) * 0.45} ${y} ${q.x - (q.x - x) * 0.35} ${q.y} ${q.x} ${q.y}`;
            }
          }
        }
        threads.setAttribute("d", d);
      },
      dispose() {
        button.removeEventListener("click", onButton);
        host.removeEventListener("keydown", onKey);
        host.removeEventListener("focusin", onFocus);
        host.removeEventListener("click", onLink);
        host.removeEventListener("pointerdown", onHands);
        host.removeEventListener("click", onHands);
        host.removeEventListener("pointerleave", onLeave);
        sizes.disconnect(); inner.disconnect(); edits.disconnect();
        flatten();
        host.removeAttribute("data-lenis-prevent");
        chrome.remove(); length.remove();
        demo?.remove();
        dom.dispose();
        if (wrapped) page.replaceWith(...page.childNodes);
      },
    };
  },
});
