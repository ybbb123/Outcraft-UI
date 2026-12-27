import { bridge, defineOriginal, layoutBox, p, type Box, type ParamsOf } from "@outcraft/core";
import { HEADER } from "@outcraft/gl";

const schema = {
  agents: p.number(0, { min: 0, max: 48, step: 1, label: "Agents", group: "Swarm", description: "How many cursors build the page together. 0 scales the crew to the page (about one agent per four elements)." }),
  names: p.text("Nova, Atlas, Echo, Kite, Juno, Pike, Rhea, Sol, Vega, Iris, Orin, Lux", { label: "Names", group: "Swarm", maxLength: 400, description: "Comma-separated. Reused with a number when there are more agents than names." }),
  speed: p.number(1, { min: 0.3, max: 3, step: 0.05, label: "Speed", group: "Swarm" }),
  trigger: p.select("visible", ["visible", "load", "click"] as const, { label: "Start", group: "Timing", description: "visible: when the section scrolls into view. click: on the first press." }),
  loop: p.boolean(true, { label: "Rebuild", group: "Timing", description: "Tear down and build again after a pause. Turn off for production pages." }),
  rewind: p.boolean(false, { label: "Rebuild on return", group: "Timing", description: "Scrolling back above the section resets it, so it builds again the next time it comes into view." }),
  build: p.number(0, { min: 0, max: 9999, step: 1, label: "Build number", group: "Timing", description: "Change it to build again, for example after swapping the content." }),
  hold: p.number(4, { min: 1, max: 15, step: 0.5, label: "Pause", group: "Timing" }),
  guides: p.boolean(true, { label: "Snap guides", group: "Look" }),
  labels: p.boolean(true, { label: "Size labels", group: "Look" }),
  hud: p.boolean(true, { label: "Progress", group: "Look", description: "A small build-progress readout at the bottom of the section." }),
  palette: p.select("studio", ["studio", "mono", "neon", "cobalt"] as const, { label: "Agent colours", group: "Look" }),
  demo: p.select("dark", ["dark", "light"] as const, { label: "Demo page", group: "Look", description: "Only used when you place no elements inside: a built-in landing page to build." }),
};
type Params = ParamsOf<typeof schema>;

const PALETTES: Record<Params["palette"], string[]> = {
  studio: ["#315bff", "#ff5c39", "#12b886", "#b44dff", "#f5a400", "#00a6c8", "#ff3d8b", "#7a8cff"],
  mono: ["#f5f5f5", "#c9c9c9", "#9a9a9a", "#e0e0e0", "#b5b5b5", "#ffffff"],
  neon: ["#00f0ff", "#ff2bd6", "#b6ff00", "#ffe600", "#7c4dff", "#ff6b2c"],
  cobalt: ["#315bff", "#5b7cff", "#8fa6ff", "#2340d8", "#6f8bff", "#a9bbff"],
};

/* One instanced quad per mark: marquees, carets, guides and click rings, all in CSS px. */
const MAX_MARKS = 640;
const VERTEX = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 position;
layout(location = 1) in vec4 aBox;   // x, y, w, h (CSS px, y down)
layout(location = 2) in vec4 aState; // alpha, fill, settled, type (0 box, 1 caret, 2 guide, 3 ring)
layout(location = 3) in vec3 aColor;
uniform vec2 uRes;
out vec2 vP; flat out vec4 vBox; flat out vec4 vState; flat out vec3 vColor;
void main() {
  float pad = aState.w == 0.0 ? 8.0 : aState.w == 3.0 ? 2.0 : 1.0;
  vec2 lo = aBox.xy - pad, hi = aBox.xy + aBox.zw + pad;
  vec2 p = mix(lo, hi, position * 0.5 + 0.5);
  vP = p; vBox = aBox; vState = aState; vColor = aColor;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `${HEADER}
in vec2 vP; flat in vec4 vBox; flat in vec4 vState; flat in vec3 vColor; out vec4 o;
uniform float uTime;
float sdRoundBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  float type = vState.w, alpha = vState.x;
  vec4 col = vec4(0.0);
  if (type == 0.0) {
    vec2 hs = max(vBox.zw * 0.5, vec2(0.5));
    vec2 q = vP - (vBox.xy + hs);
    float d = sdRoundBox(q, hs, 2.0);
    float along = (vP.x - vBox.x) + (vP.y - vBox.y);
    float dash = mix(step(0.45, fract(along / 9.0 - uTime * 1.6)), 1.0, vState.z);
    float line = (1.0 - smoothstep(0.55, 1.35, abs(d))) * dash;
    float fill = step(d, 0.0) * vState.y;
    col = vec4(vColor, 1.0) * clamp(line + fill, 0.0, 1.0);
    vec2 k = abs(q) - hs;
    float hd = max(abs(k.x), abs(k.y));
    float handle = (1.0 - smoothstep(3.2, 3.9, hd)) * (1.0 - vState.z * 0.7);
    float core = 1.0 - smoothstep(1.9, 2.5, hd);
    col = mix(col, vec4(mix(vColor, vec3(1.0), core), 1.0), handle);
  } else if (type == 1.0) {
    float blink = mix(1.0, step(0.5, fract(uTime * 1.8)) * 0.7 + 0.3, vState.z);
    col = vec4(vColor, 1.0) * blink;
  } else if (type == 2.0) {
    float t = vBox.z > vBox.w ? vP.x : vP.y;
    col = vec4(vColor, 1.0) * step(0.5, fract(t / 6.0)) * 0.55;
  } else {
    vec2 c = vBox.xy + vBox.zw * 0.5;
    float r = vBox.z * 0.5, d = abs(length(vP - c) - r * 0.92);
    col = vec4(vColor, 1.0) * (1.0 - smoothstep(0.6, 1.8, d));
  }
  o = col * alpha;
}`;

type Kind = "type" | "block" | "image" | "control";
interface Task {
  el: HTMLElement; kind: Kind; parent: Task | null; done: boolean; claimed: boolean;
  box: Box; lines: Box[]; chars: number; order: number;
}
interface Agent {
  x: number; y: number; ax: number; ay: number; bx: number; by: number; cx1: number; cy1: number; cx2: number; cy2: number; ox: number; oy: number;
  phase: "enter" | "idle" | "wait" | "travel" | "drag" | "build" | "park" | "gone";
  t: number; dur: number; task: Task | null; colour: string; rgb: [number, number, number]; seed: number;
  name: string; cursor: HTMLDivElement; size: HTMLSpanElement; caret: [number, number, number, number];
}

const TEXT_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "LI", "BLOCKQUOTE", "LABEL", "SMALL", "FIGCAPTION", "DT", "DD", "TD", "TH", "CODE", "PRE"]);
const MEDIA_TAGS = new Set(["IMG", "SVG", "VIDEO", "PICTURE", "CANVAS", "IFRAME"]);
const CONTROL_TAGS = new Set(["BUTTON", "INPUT", "SELECT", "TEXTAREA"]);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

const CURSOR_SVG = (c: string) =>
  `<svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,.3))"><path d="M1.5 1.5 L1.5 16.2 L5.6 12.4 L8.4 18.6 L11.2 17.4 L8.5 11.3 L14.2 11.3 Z" fill="${c}" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
const inkOn = (c: [number, number, number]) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.6 ? "#111" : "#fff");

/** Has paint of its own (background, border, shadow), so it is worth drawing before its children. */
function paints(el: HTMLElement) {
  const cs = getComputedStyle(el);
  const bg = cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent";
  return bg || cs.backgroundImage !== "none" || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0 || cs.boxShadow !== "none";
}
const hasOwnText = (el: HTMLElement) => [...el.childNodes].some(n => n.nodeType === 3 && (n.textContent ?? "").trim().length > 0);

function kindOf(el: HTMLElement): Kind {
  const hint = el.dataset.ocBuild;
  if (hint === "type" || hint === "block" || hint === "image" || hint === "control") return hint;
  if (MEDIA_TAGS.has(el.tagName)) return "image";
  if (CONTROL_TAGS.has(el.tagName) || (el.tagName === "A" && paints(el))) return "control";
  if ((TEXT_TAGS.has(el.tagName) || el.tagName === "A" || el.tagName === "SPAN") && (el.textContent ?? "").trim()) return paints(el) ? "control" : "type";
  return "block";
}

function demoMarkup(theme: "dark" | "light") {
  const dark = theme === "dark";
  const ink = dark ? "#f4f4f6" : "#101014";
  const soft = dark ? "rgba(244,244,246,.6)" : "rgba(16,16,20,.6)";
  const line = dark ? "rgba(255,255,255,.1)" : "rgba(16,16,20,.1)";
  const card = dark ? "rgba(255,255,255,.035)" : "#fff";
  const bg = dark ? "#0b0b0e" : "#f6f6f3";
  const font = "font-family:var(--font-sans, ui-sans-serif, system-ui, sans-serif);";
  const icon = (c: string) => `<div style="width:28px;height:28px;border-radius:8px;background:${c}"></div>`;
  return `
<div data-oc-demo style="${font}position:absolute;inset:0;background:${bg};color:${ink};padding:clamp(18px,3.6vw,44px);box-sizing:border-box;display:flex;flex-direction:column;gap:clamp(12px,2.2vh,22px);overflow:hidden">
  <header style="display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;border-bottom:1px solid ${line}">
    <b style="font-size:15px;letter-spacing:-.01em">◆ Lumen</b>
    <nav style="display:flex;gap:20px;font-size:13px;color:${soft}"><span>Product</span><span>Pricing</span><span>Docs</span></nav>
  </header>
  <div style="display:grid;grid-template-columns:1.15fr .85fr;gap:clamp(14px,3vw,36px);align-items:center;flex:1;min-height:0">
    <div style="display:flex;flex-direction:column;gap:clamp(10px,1.8vh,18px)">
      <span style="align-self:flex-start;font-size:12px;padding:5px 10px;border:1px solid ${line};border-radius:999px;color:${soft}">New · Agents that ship</span>
      <h1 style="margin:0;font-size:clamp(26px,4.6vw,58px);line-height:1.02;letter-spacing:-.035em;max-width:13ch;font-weight:650">Describe it. Watch it get built.</h1>
      <p style="margin:0;font-size:clamp(13px,1.4vw,16px);line-height:1.5;color:${soft};max-width:44ch">A crew of agents drafts the layout, writes the copy and wires every section while you watch.</p>
      <div style="display:flex;gap:10px">
        <a href="#" style="background:#315bff;color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;font-weight:500;text-decoration:none">Start building</a>
        <a href="#" style="border:1px solid ${line};color:${ink};padding:10px 16px;border-radius:10px;font-size:14px;text-decoration:none">See a demo</a>
      </div>
    </div>
    <div style="border-radius:16px;border:1px solid ${line};background:${card};padding:12px;display:grid;gap:10px">
      <div style="aspect-ratio:16/10;border-radius:10px;background:radial-gradient(120% 90% at 20% 10%,#7a8cff 0%,#315bff 35%,#101a4a 75%)"></div>
      <div style="display:flex;gap:8px"><div style="flex:1;height:8px;border-radius:4px;background:${line}"></div><div style="width:30%;height:8px;border-radius:4px;background:${line}"></div></div>
    </div>
  </div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">
    ${[["Layout", "#315bff", "Grids and spacing, measured."], ["Copy", "#ff5c39", "Headlines typed in place."], ["Ship", "#12b886", "Handed back as real HTML."]].map(([t, c, d]) => `<div style="border:1px solid ${line};background:${card};border-radius:14px;padding:14px;display:grid;gap:8px">${icon(c!)}<div style="font-size:15px;font-weight:600">${t}</div><div style="font-size:13px;color:${soft}">${d}</div></div>`).join("")}
  </div>
</div>`;
}

export const agenticBuild = defineOriginal({
  slug: "agentic-build",
  name: "Agentic Build",
  tagline: "A crew of named cursors builds your real page, element by element.",
  description:
    "Agents split up your section, take the nearest unbuilt element, and fly to it on hand-like paths that slow down and overshoot a little as they land. They drag out marquees with snap guides and live size labels, draw each container before what sits inside it, type headings and copy in place, wipe images in and click buttons into life. It is your actual DOM: nothing moves, nothing shifts, and every element is handed back untouched when the build is done. From 1 to 48 agents, or sized to the page automatically.",
  medium: "Recursive DOM build plan · visibility + clip-path reveals · instanced WebGL marquees, guides and carets",
  version: "2.1.0",
  tags: {
    mood: ["playful", "technical", "futuristic", "confident"],
    capability: ["dom", "typography", "reveal", "storytelling"],
    interaction: ["scroll", "ambient", "click"],
    use: ["AI product hero", "builder and no-code tools", "agency site", "launch page", "demo section"],
  },
  cost: "low",
  dom: "over",
  schema,
  presets: {
    studio: {},
    solo: { agents: 1, speed: 1.4, names: "Claude" },
    swarm: { agents: 24, speed: 1.5, palette: "neon" },
    "light page": { demo: "light", palette: "cobalt" },
    "scroll story": { loop: false, rewind: true, hud: false },
    minimal: { guides: false, labels: false, hud: false, palette: "mono" },
  },
  reducedMotion: "static",
  fallback: "transparent",
  fallbackDemo: () => demoMarkup("dark"),
  guidance: {
    summary: "Animates a crew of AI agent cursors building the real page: marquees, size labels, typing, image wipes. 1–48 agents.",
    use: ["Heroes for AI, agent and builder products", "A 'how it works' section that shows work happening", "Launch pages and demos"],
    avoid: ["Content people need immediately on every visit (use trigger: visible and loop: false)", "Very long pages: wrap one section, not the whole page"],
    notes: [
      "Put your section's markup inside the component. It walks the whole subtree: containers with their own paint are drawn first, then the text, images and controls inside them.",
      "Mark pieces with data-oc-part to choose the build steps yourself; data-oc-build=\"type|block|image|control\" overrides how one is built; data-oc-skip leaves an element (and its children) alone.",
      "Elements keep their real layout the whole time (visibility and clip-path only): no layout shift, and links work as soon as they are placed.",
      "The host dispatches `outcraft:building` { elements, agents } when a build starts, `outcraft:piece` { element, agent, seconds } as each element is finished, and `outcraft:built` { elements, seconds } at the end.",
      "To build a new version of the section, change your markup or class and the build number together.",
      "Reduced motion: everything is shown immediately, with no cursors.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl;
    let params: Params = initial;
    const host = ctx.element;
    const program = gl.program(VERTEX, FRAGMENT);
        const boxData = new Float32Array(MAX_MARKS * 4), stateData = new Float32Array(MAX_MARKS * 4), colorData = new Float32Array(MAX_MARKS * 3);
    const geometry = gl.geometry([
      { location: 0, data: new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), size: 2 },
      { location: 1, data: boxData, size: 4, divisor: 1, dynamic: true },
      { location: 2, data: stateData, size: 4, divisor: 1, dynamic: true },
      { location: 3, data: colorData, size: 3, divisor: 1, dynamic: true },
    ], 6);
    let marks = 0;
    const mark = (x: number, y: number, w: number, h: number, alpha: number, fill: number, settled: number, type: number, c: [number, number, number]) => {
      if (marks >= MAX_MARKS || alpha <= 0.002) return;
      boxData.set([x, y, w, h], marks * 4);
      stateData.set([alpha, fill, settled, type], marks * 4);
      colorData.set(c, marks * 3);
      marks++;
    };

    const content = host.querySelector<HTMLElement>("[data-outcraft-content]") ?? host;
    let demo: HTMLElement | null = null;
    const hasOwn = () => [...content.children].some(c => c instanceof HTMLElement && c.tagName !== "CANVAS" && !c.hasAttribute("data-oc-overlay") && !c.hasAttribute("data-oc-demo"));
    const syncDemo = () => {
      demo?.remove(); demo = null;
      if (hasOwn()) return;
      const wrap = document.createElement("div");
      wrap.innerHTML = demoMarkup(params.demo);
      demo = wrap.firstElementChild as HTMLElement;
      content.appendChild(demo);
    };
    syncDemo();
    const dom = bridge(host, { selector: ":scope > [data-oc-never]" });

    const overlay = document.createElement("div");
    overlay.setAttribute("data-oc-overlay", "");
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:4;overflow:hidden;contain:strict";
    host.appendChild(overlay);
    const hud = document.createElement("div");
    hud.style.cssText = "position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:7px 12px 7px 10px;border-radius:999px;background:rgba(12,12,16,.72);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#fff;font:500 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.02em;opacity:0;transition:opacity .4s ease;white-space:nowrap;box-shadow:0 0 0 1px rgba(255,255,255,.08)";
    const hudDots = document.createElement("span");
    hudDots.style.cssText = "display:flex";
    const hudText = document.createElement("span");
    const hudBar = document.createElement("span");
    hudBar.style.cssText = "position:relative;width:64px;height:3px;border-radius:2px;background:rgba(255,255,255,.18);overflow:hidden";
    const hudFill = document.createElement("span");
    hudFill.style.cssText = "position:absolute;inset:0;transform-origin:0 50%;transform:scaleX(0);background:#fff";
    hudBar.appendChild(hudFill);
    hud.append(hudDots, hudText, hudBar);
    overlay.appendChild(hud);

    let tasks: Task[] = [];
    let agents: Agent[] = [];
    let started = false, finishedAt = -1, clock = 0, buildStart = 0, doneCount = 0;
    const fading: { box: Box; t: number; c: [number, number, number] }[] = [];
    const rings: { x: number; y: number; t: number; c: [number, number, number] }[] = [];
    let seen = params.trigger === "load";
    let shifted = false, onControl = false;

    // The page may re-render while it is being built: forget parts that left, and follow parts that moved.
    const mutations = typeof MutationObserver !== "undefined" ? new MutationObserver(() => { shifted = true; }) : null;
    mutations?.observe(content, { childList: true, subtree: true });
    function reconcile() {
      shifted = false;
      for (const t of tasks) {
        if (t.done) continue;
        if (t.el.isConnected) t.box = layoutBox(t.el, host);
        else if (!t.claimed) { t.done = true; doneCount++; }
      }
    }
    const onDown = (e: Event) => { onControl = !!(e.target as Element).closest?.("a,button,input,select,textarea,label,summary"); };
    host.addEventListener("pointerdown", onDown, true);

    const io = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(entries => {
          for (const e of entries) {
            if (e.isIntersecting) { seen = true; continue; }
            // Scrolled back above the section: reset so it builds again next time.
            // Done here, not in a frame: frames stop off-screen, and a fast jump could skip one.
            if (params.rewind && started && e.boundingClientRect.top > 0) { rewind(); seen = false; }
          }
        }, { threshold: [0, 0.3] })
      : null;
    io?.observe(host);
    if (!io) seen = true;

    function discover(): Task[] {
      const root = content;
      const out: Task[] = [];
      const explicit = [...root.querySelectorAll<HTMLElement>("[data-oc-part]")];
      const make = (el: HTMLElement, parent: Task | null): Task => {
        const kind = kindOf(el);
        const t: Task = { el, kind, parent, done: false, claimed: false, box: layoutBox(el, host), lines: [], chars: (el.textContent ?? "").trim().length, order: out.length };
        out.push(t);
        return t;
      };
      if (explicit.length) {
        for (const el of explicit) {
          let parent: Task | null = null;
          for (let i = out.length - 1; i >= 0; i--) if (out[i]!.el.contains(el)) { parent = out[i]!; break; }
          make(el, parent);
        }
        return out;
      }
      const walk = (el: HTMLElement, parent: Task | null, depth: number) => {
        if (el.hasAttribute("data-oc-skip") || el.hasAttribute("data-oc-overlay") || el.tagName === "CANVAS" && el.parentElement === host) return;
        if (el.offsetWidth === 0 && el.offsetHeight === 0 && el.getClientRects().length === 0) return;
        const children = [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
        const isRoot = el === root || el.hasAttribute("data-oc-demo");
        const kind = kindOf(el);
        const leaf = !children.length || kind === "image" || kind === "control" || (kind === "type" && !children.some(c => getComputedStyle(c).display.includes("block") || getComputedStyle(c).display === "flex" || getComputedStyle(c).display === "grid")) || depth > 7;
        if (leaf && !isRoot) { if (el.offsetWidth > 1 && el.offsetHeight > 1) make(el, parent); return; }
        let me = parent;
        if (!isRoot && (paints(el) || hasOwnText(el))) me = make(el, parent);
        for (const c of children) walk(c, me, depth + 1);
      };
      walk(root, null, 0);
      return out;
    }

    function hideAll() {
      for (const t of tasks) {
        // Register opacity and filter with their authored values so restore() hands them back.
        dom.style(t.el, { opacity: t.el.style.getPropertyValue("opacity"), filter: t.el.style.getPropertyValue("filter") });
        dom.style(t.el, { visibility: "hidden", "clip-path": "inset(0 100% 100% 0)" });
      }
    }
    function showAll() {
      dom.restore();
      for (const a of agents) { a.cursor.style.opacity = "0"; a.size.style.opacity = "0"; }
      hud.style.opacity = "0";
    }

    function makeAgents() {
      for (const a of agents) { a.cursor.remove(); a.size.remove(); }
      const list = params.names.split(",").map(s => s.trim()).filter(Boolean);
      const palette = PALETTES[params.palette];
      const count = params.agents > 0 ? params.agents : Math.min(24, Math.max(3, Math.round(tasks.length / 4)));
      const W = host.clientWidth, H = host.clientHeight;
      agents = Array.from({ length: count }, (_, i) => {
        const colour = palette[i % palette.length]!;
        const rgb = hexRgb(colour);
        const cursor = document.createElement("div");
        cursor.style.cssText = "position:absolute;left:0;top:0;will-change:transform;opacity:0;transition:opacity .35s ease";
        cursor.innerHTML = CURSOR_SVG(colour);
        const tag = document.createElement("span");
        const name = list.length ? list[i % list.length]! + (i >= list.length ? ` ${Math.floor(i / list.length) + 1}` : "") : `Agent ${i + 1}`;
        tag.textContent = name;
        tag.style.cssText = `position:absolute;left:14px;top:17px;white-space:nowrap;font:500 11px/1 var(--font-sans,ui-sans-serif,system-ui);color:${inkOn(rgb)};background:${colour};padding:4px 7px;border-radius:7px 7px 7px 2px;box-shadow:0 2px 10px rgba(0,0,0,.18)`;
        cursor.appendChild(tag);
        const size = document.createElement("span");
        size.style.cssText = `position:absolute;left:0;top:0;white-space:nowrap;font:500 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:${inkOn(rgb)};background:${colour};padding:3px 5px;border-radius:4px;opacity:0;will-change:transform`;
        overlay.append(size, cursor);
        // Enter from just outside the edges, spread around them.
        const a = (i / count) * Math.PI * 2 + 0.7;
        const x = W / 2 + Math.cos(a) * (W * 0.62), y = H / 2 + Math.sin(a) * (H * 0.62);
        return { x, y, ax: x, ay: y, bx: x, by: y, cx1: x, cy1: y, cx2: x, cy2: y, ox: 0, oy: 0, phase: "idle", t: 0, dur: 0, task: null, colour, rgb, seed: ctx.random(), name, cursor, size, caret: [0, 0, 0, 0] } satisfies Agent;
      });
      hudDots.textContent = "";
      for (const a of agents.slice(0, 6)) {
        const d = document.createElement("span");
        d.style.cssText = `width:8px;height:8px;border-radius:50%;background:${a.colour};margin-left:-2px;box-shadow:0 0 0 1.5px rgba(12,12,16,.9)`;
        hudDots.appendChild(d);
      }
    }

    const tell = (type: string, detail: Record<string, unknown>) => host.dispatchEvent(new CustomEvent(`outcraft:${type}`, { bubbles: true, detail }));
    function plan() {
      dom.restore();
      tasks = discover();
      hideAll();
      fading.length = 0; rings.length = 0;
      finishedAt = -1; doneCount = 0; buildStart = clock;
      makeAgents();
      for (const a of agents) { a.phase = "idle"; a.task = null; a.cursor.style.opacity = "1"; }
      hud.style.opacity = params.hud ? "1" : "0";
      tell("building", { elements: tasks.length, agents: agents.length });
    }

    function rewind() {
      started = false;
      dom.restore(); hideAll();
      for (const a of agents) a.cursor.style.opacity = "0";
      hud.style.opacity = "0";
    }

    function start() { started = true; plan(); }

    /** A hand-like move: Fitts-law timing, a curved path and a small overshoot that settles. */
    function moveTo(a: Agent, x: number, y: number, phase: Agent["phase"], targetSize = 40) {
      const dx = x - a.x, dy = y - a.y, D = Math.hypot(dx, dy) || 1;
      const bend = (a.seed - 0.5) * 0.5 + (Math.sin(clock * 3.1 + a.seed * 9) * 0.12);
      const nx = -dy / D, ny = dx / D;
      a.ax = a.x; a.ay = a.y; a.bx = x; a.by = y;
      a.cx1 = a.x + dx * 0.3 + nx * D * bend; a.cy1 = a.y + dy * 0.3 + ny * D * bend;
      a.cx2 = a.x + dx * 0.75 + nx * D * bend * 0.4; a.cy2 = a.y + dy * 0.75 + ny * D * bend * 0.4;
      const over = Math.min(12, D * 0.04);
      a.ox = (dx / D) * over; a.oy = (dy / D) * over;
      a.phase = phase; a.t = 0;
      a.dur = (0.16 + 0.12 * Math.log2(1 + D / Math.max(16, targetSize))) / params.speed;
    }
    function follow(a: Agent, f: number) {
      const s = Math.min(1, f / 0.86), e = easeInOut(s), u = 1 - e;
      const bx = a.bx + a.ox, by = a.by + a.oy;
      a.x = u * u * u * a.ax + 3 * u * u * e * a.cx1 + 3 * u * e * e * a.cx2 + e * e * e * bx;
      a.y = u * u * u * a.ay + 3 * u * u * e * a.cy1 + 3 * u * e * e * a.cy2 + e * e * e * by;
      if (f > 0.86) { const k = easeOut((f - 0.86) / 0.14); a.x = bx - a.ox * k; a.y = by - a.oy * k; }
    }

    const available = (t: Task) => !t.done && !t.claimed && (!t.parent || t.parent.done);
    function assign(a: Agent) {
      let best: Task | null = null, bestD = Infinity;
      for (const t of tasks) {
        if (!available(t)) continue;
        // Nearest work first, with a nudge towards reading order so the page fills top-down.
        const d = Math.hypot(t.box.x - a.x, t.box.y - a.y) + t.order * 6;
        if (d < bestD) { bestD = d; best = t; }
      }
      if (!best) {
        if (tasks.some(t => !t.done && !t.claimed)) {
          // Waiting on a container to be drawn: drift nearby.
          if (a.phase !== "wait") { moveTo(a, a.x + (ctx.random() - 0.5) * 60, a.y + (ctx.random() - 0.5) * 40, "wait"); a.dur = 0.6 / params.speed; }
          return;
        }
        const W = host.clientWidth, H = host.clientHeight;
        const ang = Math.atan2(a.y - H / 2, a.x - W / 2);
        moveTo(a, W / 2 + Math.cos(ang) * W * 0.7, H / 2 + Math.sin(ang) * H * 0.7, "park");
        a.dur = 0.9 / params.speed;
        return;
      }
      best.claimed = true;
      best.box = layoutBox(best.el, host);
      if (best.kind === "type") {
        dom.style(best.el, { visibility: "visible", "clip-path": "inset(0 100% 100% 0)" });
        best.lines = dom.lines(best.el);
        dom.style(best.el, { visibility: "hidden" });
      }
      a.task = best;
      moveTo(a, best.box.x, best.box.y, "travel", Math.min(best.box.w, best.box.h));
    }

    function revealType(task: Task, f: number): [number, number, number] {
      const b = task.box;
      const lines = task.lines.length ? task.lines : [{ x: b.x, y: b.y, w: b.w, h: b.h }];
      const total = lines.reduce((s, l) => s + l.w, 0) || 1;
      // Quantise to characters, so it reads as typing rather than a wipe.
      const steps = Math.max(1, task.chars);
      let remaining = (Math.floor(f * steps + 0.0001) / steps) * total, li = 0;
      while (li < lines.length - 1 && remaining > lines[li]!.w) { remaining -= lines[li]!.w; li++; }
      const line = lines[li]!;
      const xc = line.x + Math.min(line.w, remaining) - b.x;
      // Tight headlines have line boxes that overlap: share the overlap, so no line is cut or shown early.
      const seam = (i: number) => { const p = lines[i - 1]!, n = lines[i]!; return (Math.max(p.y + p.h, n.y) + Math.min(p.y + p.h, n.y)) / 2 - b.y; };
      const top = li ? seam(li) : line.y - b.y, bottom = li < lines.length - 1 ? seam(li + 1) : line.y + line.h - b.y + 3;
      const W = Math.max(b.w, line.x + line.w - b.x) + 6;
      task.el.style.setProperty("clip-path", `polygon(-6px -6px, ${W}px -6px, ${W}px ${top}px, ${xc}px ${top}px, ${xc}px ${bottom}px, -6px ${bottom}px)`);
      return [line.x + Math.min(line.w, remaining), line.y, line.h];
    }

    function complete(a: Agent, task: Task) {
      dom.restore(task.el);
      task.done = true;
      doneCount++;
      fading.push({ box: { ...task.box }, t: 1, c: a.rgb });
      if (task.kind === "control") rings.push({ x: a.x, y: a.y, t: 0, c: a.rgb });
      a.task = null; a.phase = "idle";
      tell("piece", { element: task.el, agent: a.name, seconds: clock - buildStart });
    }

    function step(dt: number) {
      clock += dt;
      const W = host.clientWidth, H = host.clientHeight;
      marks = 0;
      for (const a of agents) {
        a.t += dt;
        const f = clamp01(a.t / a.dur);
        const task = a.task;
        a.caret[3] = 0;
        let sizeOn = false;
        if (a.phase === "idle") assign(a);
        else if (a.phase === "wait") { follow(a, f); if (f >= 1) { a.phase = "idle"; assign(a); } }
        else if (a.phase === "park") { follow(a, f); if (f >= 1) { a.phase = "gone"; a.cursor.style.opacity = "0"; } }
        else if (a.phase === "travel" && task) {
          follow(a, f);
          if (f >= 1) {
            const b = task.box;
            moveTo(a, b.x + b.w, b.y + b.h, "drag", 24);
            a.dur = (0.28 + Math.min(0.45, (b.w + b.h) / 2600)) / params.speed;
            a.cx1 = a.ax; a.cy1 = a.ay; a.cx2 = a.bx; a.cy2 = a.by; a.ox = a.oy = 0;
          }
        } else if (a.phase === "drag" && task) {
          const b = task.box, e = easeInOut(f);
          a.x = b.x + b.w * e; a.y = b.y + b.h * e;
          const w = a.x - b.x, h = a.y - b.y;
          mark(b.x, b.y, w, h, 1, 0.06, 0, 0, a.rgb);
          if (params.guides) {
            mark(0, a.y - 0.5, W, 1, 0.8, 0, 0, 2, a.rgb);
            mark(a.x - 0.5, 0, 1, H, 0.8, 0, 0, 2, a.rgb);
          }
          if (params.labels) {
            sizeOn = true;
            a.size.textContent = `${Math.round(w)} × ${Math.round(h)}`;
            a.size.style.transform = `translate(${Math.round(b.x + w / 2)}px, ${Math.round(b.y + h + 7)}px) translateX(-50%)`;
          }
          if (task.kind !== "type") {
            dom.style(task.el, { visibility: "visible" });
            task.el.style.setProperty("clip-path", `inset(0 ${((1 - e) * 100).toFixed(2)}% ${((1 - e) * 100).toFixed(2)}% 0)`);
            task.el.style.setProperty("opacity", (0.25 + 0.75 * e).toFixed(3));
          }
          if (f >= 1) {
            a.phase = "build"; a.t = 0;
            a.dur = task.kind === "type" ? Math.min(3.2, 0.25 + task.chars * 0.03) / params.speed : task.kind === "image" ? 0.5 / params.speed : 0.22 / params.speed;
            if (task.kind === "type") dom.style(task.el, { visibility: "visible" });
          }
        } else if (a.phase === "build" && task) {
          const b = task.box;
          mark(b.x, b.y, b.w, b.h, 1, task.kind === "type" ? 0.05 * (1 - f) : 0.22 * (1 - f), 1, 0, a.rgb);
          if (task.kind === "type") {
            const [cx, cy, ch] = revealType(task, f);
            a.caret = [cx + 1, cy, ch, 1];
            const k = 1 - Math.exp(-dt * 20);
            a.x += (cx + 4 - a.x) * k; a.y += (cy + ch + 2 - a.y) * k;
          } else if (task.kind === "image") {
            // A scan from the top, like a render finishing.
            task.el.style.setProperty("clip-path", "none");
            task.el.style.setProperty("filter", `saturate(${(0.2 + 0.8 * f).toFixed(2)}) brightness(${(1.35 - 0.35 * f).toFixed(2)})`);
            mark(b.x, b.y + b.h * easeInOut(f) - 1, b.w, 2, 0.9 * (1 - f * f), 0, 0, 2, a.rgb);
          } else {
            task.el.style.setProperty("clip-path", "none");
            const k = 1 - Math.exp(-dt * 10);
            a.x += (b.x + b.w * 0.5 - a.x) * k; a.y += (b.y + b.h * 0.55 - a.y) * k;
          }
          if (f >= 1) complete(a, task);
        }
        if (a.caret[3] > 0) mark(a.caret[0], a.caret[1], 1.6, a.caret[2], 1, 0, 1, 1, a.rgb);
        a.size.style.opacity = sizeOn ? "1" : "0";
        a.cursor.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px)`;
      }
      for (let i = fading.length - 1; i >= 0; i--) {
        const fb = fading[i]!;
        fb.t -= dt * 1.5;
        if (fb.t <= 0) { fading.splice(i, 1); continue; }
        mark(fb.box.x, fb.box.y, fb.box.w, fb.box.h, fb.t * fb.t, 0, 1, 0, fb.c);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]!;
        r.t += dt * 2.2;
        if (r.t >= 1) { rings.splice(i, 1); continue; }
        const rad = 6 + easeOut(r.t) * 26;
        mark(r.x - rad, r.y - rad, rad * 2, rad * 2, 1 - r.t, 0, 0, 3, r.c);
      }

      const total = tasks.length || 1;
      hudText.textContent = finishedAt >= 0 ? `Built in ${(finishedAt - buildStart).toFixed(1)}s · ${tasks.length} elements` : `${agents.length} agents building · ${doneCount}/${tasks.length}`;
      hudFill.style.transform = `scaleX(${(doneCount / total).toFixed(3)})`;
      const busy = tasks.some(t => !t.done);
      if (!busy && finishedAt < 0) {
        finishedAt = clock;
        tell("built", { elements: tasks.length, seconds: finishedAt - buildStart });
      }
      if (finishedAt >= 0 && clock - finishedAt > 1.8) hud.style.opacity = "0";
      if (finishedAt >= 0 && params.loop && clock - finishedAt > params.hold + 1) plan();
    }

    let lastPresses = 0;
    const res = new Float32Array(2);
    return {
      resize() { dom.invalidate(); for (const t of tasks) if (!t.done) t.box = layoutBox(t.el, host); },
      update(next, changed) {
        params = next;
        if (changed.includes("demo")) { dom.restore(); syncDemo(); }
        if (!next.hud) hud.style.opacity = "0";
        if (started && changed.some(k => ["agents", "names", "palette", "demo", "trigger", "build"].includes(k))) plan();
      },
      frame(frame) {
        if (ctx.reducedMotion) {
          if (started) { showAll(); started = false; }
          ctx.output(); gl.clear(0, 0, 0, 0);
          return;
        }
        const pressed = frame.pointer.presses !== lastPresses;
        lastPresses = frame.pointer.presses;
        if (!started && (params.trigger === "click" ? pressed : seen)) start();
        // Building again hides the page, so a click does it only on the demo or when clicks are the trigger, never on a control.
        if (started && pressed && finishedAt >= 0 && !onControl && (demo || params.trigger === "click")) plan();
        if (started && shifted) reconcile();
        if (started) step(Math.min(frame.delta, 1 / 20));
        res[0] = frame.width / frame.dpr; res[1] = frame.height / frame.dpr;
        ctx.output();
        gl.clear(0, 0, 0, 0);
        if (!started || marks === 0) return;
        geometry.write(1, boxData.subarray(0, marks * 4));
        geometry.write(2, stateData.subarray(0, marks * 4));
        geometry.write(3, colorData.subarray(0, marks * 3));
        geometry.instances = marks;
        raw.enable(raw.BLEND);
        raw.blendFunc(raw.ONE, raw.ONE_MINUS_SRC_ALPHA);
        program.use().uniforms({ uRes: res, uTime: frame.time });
        geometry.draw();
        raw.disable(raw.BLEND);
      },
      dispose() {
        io?.disconnect();
        mutations?.disconnect();
        host.removeEventListener("pointerdown", onDown, true);
        dom.dispose();
        overlay.remove();
        demo?.remove();
      },
    };
  },
});
