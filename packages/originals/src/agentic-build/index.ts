import { bridge, defineOriginal, p, rgb, type Box, type ParamsOf, type Tracked } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HEADER, SDF } from "@outcraft/gl";

const schema = {
  agents: p.number(3, { min: 1, max: 6, step: 1, label: "Agents", group: "Swarm", description: "How many cursors build the page together." }),
  names: p.text("Nova, Atlas, Echo, Kite, Juno, Pike", { label: "Names", group: "Swarm", maxLength: 120 }),
  speed: p.number(1, { min: 0.3, max: 3, step: 0.05, label: "Speed", group: "Swarm" }),
  trigger: p.select("visible", ["visible", "load", "click"] as const, { label: "Start", group: "Timing", description: "visible: when the section scrolls into view. click: on the first press." }),
  loop: p.boolean(true, { label: "Rebuild", group: "Timing", description: "Tear down and build again after a pause. Turn off for production pages." }),
  hold: p.number(4, { min: 1, max: 15, step: 0.5, label: "Pause", group: "Timing" }),
  guides: p.boolean(true, { label: "Snap guides", group: "Look" }),
  labels: p.boolean(true, { label: "Size labels", group: "Look" }),
  palette: p.select("studio", ["studio", "mono", "neon", "cobalt"] as const, { label: "Agent colours", group: "Look" }),
  demo: p.select("dark", ["dark", "light"] as const, { label: "Demo page", group: "Look", description: "Only used when you place no elements inside: a built-in landing page to build." }),
};
type Params = ParamsOf<typeof schema>;

const MAX_BOXES = 8, MAX_AGENTS = 6;
const PALETTES: Record<Params["palette"], string[]> = {
  studio: ["#315bff", "#ff5c39", "#12b886", "#b44dff", "#f5a400", "#00a6c8"],
  mono: ["#f5f5f5", "#c9c9c9", "#9a9a9a", "#e0e0e0", "#b5b5b5", "#ffffff"],
  neon: ["#00f0ff", "#ff2bd6", "#b6ff00", "#ffe600", "#7c4dff", "#ff6b2c"],
  cobalt: ["#315bff", "#5b7cff", "#8fa6ff", "#2340d8", "#6f8bff", "#a9bbff"],
};

const FRAGMENT = `${HEADER}${SDF}
out vec4 o;
uniform vec2 uRes; uniform float uDpr, uTime, uGuides;
uniform vec4 uBox[${MAX_BOXES}];   // x, y, w, h in CSS px (y down)
uniform vec4 uState[${MAX_BOXES}]; // alpha, fill flash, colour index, settled (0 dashed, 1 solid)
uniform vec4 uCaret[${MAX_AGENTS}]; // x, y, h, alpha
uniform vec3 uCol[${MAX_AGENTS}];

vec4 over(vec4 top, vec4 under) { return top + under * (1.0 - top.a); }

void main() {
  vec2 p = vec2(gl_FragCoord.x / uDpr, uRes.y - gl_FragCoord.y / uDpr);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < ${MAX_BOXES}; i++) {
    vec4 s = uState[i];
    if (s.x <= 0.002) continue;
    vec4 b = uBox[i];
    vec3 c = uCol[int(s.z)];
    vec2 hs = max(b.zw * 0.5, vec2(0.5));
    vec2 q = p - (b.xy + hs);
    float d = sdRoundBox(q, hs, 2.0);
    // Marching ants while dragging, a solid hairline once placed.
    float along = (p.x - b.x) + (p.y - b.y);
    float dash = mix(step(0.45, fract(along / 9.0 - uTime * 1.6)), 1.0, s.w);
    float line = (1.0 - smoothstep(0.6, 1.4, abs(d))) * dash;
    float fill = step(d, 0.0) * (0.05 + s.y * 0.14);
    // Corner handles.
    vec2 k = abs(q) - hs;
    float handle = step(max(abs(k.x), abs(k.y)), 3.5) * (1.0 - s.w * 0.6);
    float handleCore = step(max(abs(k.x), abs(k.y)), 2.2);
    vec4 col = vec4(c, 1.0) * clamp(line + fill, 0.0, 1.0);
    col = mix(col, vec4(mix(c, vec3(1.0), handleCore), 1.0), handle);
    // Snap guides: dotted lines running out from the box edges while it is being drawn.
    float g = uGuides * (1.0 - s.w);
    if (g > 0.0) {
      float dots = step(0.5, fract((p.x + p.y) / 6.0));
      float gx = min(abs(p.x - b.x), abs(p.x - b.x - b.z));
      float gy = min(abs(p.y - b.y), abs(p.y - b.y - b.w));
      float guide = max(1.0 - smoothstep(0.3, 0.9, gx), 1.0 - smoothstep(0.3, 0.9, gy)) * dots * step(0.5, d);
      col = over(col, vec4(c, 1.0) * guide * 0.3 * g);
    }
    acc = over(col * s.x, acc);
  }
  for (int i = 0; i < ${MAX_AGENTS}; i++) {
    vec4 cr = uCaret[i];
    if (cr.w <= 0.002) continue;
    float blink = step(0.5, fract(uTime * 1.8)) * 0.6 + 0.4;
    vec2 q = p - vec2(cr.x, cr.y + cr.z * 0.5);
    float bar = step(abs(q.x), 0.9) * step(abs(q.y), cr.z * 0.5);
    acc = over(vec4(uCol[i], 1.0) * bar * cr.w * blink, acc);
  }
  o = acc;
}`;

type Kind = "type" | "block";
interface Task { item: Tracked; kind: Kind; slot: number; lines: Box[]; chars: number; }
interface Agent {
  x: number; y: number; fromX: number; fromY: number; toX: number; toY: number;
  phase: "idle" | "travel" | "drag" | "build" | "park";
  t: number; dur: number; task: Task | null; colour: number;
  cursor: HTMLDivElement; tag: HTMLSpanElement; size: HTMLSpanElement;
  caret: [number, number, number, number];
}

const TEXT_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "SPAN", "LI", "BLOCKQUOTE", "LABEL", "SMALL", "STRONG", "EM", "FIGCAPTION", "DT", "DD"]);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

function kindOf(el: HTMLElement): Kind {
  const hint = el.dataset.ocBuild;
  if (hint === "type" || hint === "block") return hint;
  return TEXT_TAGS.has(el.tagName) && (el.textContent ?? "").trim().length > 0 ? "type" : "block";
}

const CURSOR_SVG = (c: string) =>
  `<svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true"><path d="M1.5 1.5 L1.5 16.2 L5.6 12.4 L8.4 18.6 L11.2 17.4 L8.5 11.3 L14.2 11.3 Z" fill="${c}" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

function demoMarkup(theme: "dark" | "light") {
  const ink = theme === "dark" ? "#f4f4f6" : "#101014";
  const soft = theme === "dark" ? "rgba(244,244,246,.62)" : "rgba(16,16,20,.62)";
  const line = theme === "dark" ? "rgba(255,255,255,.1)" : "rgba(16,16,20,.1)";
  const card = theme === "dark" ? "rgba(255,255,255,.04)" : "rgba(16,16,20,.03)";
  const bg = theme === "dark" ? "#0b0b0e" : "#fafaf8";
  const font = `font-family:var(--font-sans, ui-sans-serif, system-ui, sans-serif);`;
  return `
<div data-oc-demo style="${font}position:absolute;inset:0;background:${bg};color:${ink};padding:clamp(20px,4vw,48px);box-sizing:border-box;display:flex;flex-direction:column;gap:clamp(14px,2.4vh,26px);overflow:hidden">
  <div data-oc-part data-oc-build="block" style="display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;border-bottom:1px solid ${line}">
    <b style="font-size:15px;letter-spacing:-.01em">◆ Lumen</b>
    <span style="display:flex;gap:22px;font-size:13px;color:${soft}">Product <span>Pricing</span> <span>Docs</span></span>
  </div>
  <span data-oc-part style="align-self:flex-start;font-size:12px;padding:5px 10px;border:1px solid ${line};border-radius:999px;color:${soft}">New · Agents that ship</span>
  <h1 data-oc-part style="margin:0;font-size:clamp(28px,5.4vw,64px);line-height:1.02;letter-spacing:-.035em;max-width:14ch;font-weight:600">Describe it. Watch it get built.</h1>
  <p data-oc-part style="margin:0;font-size:clamp(14px,1.5vw,17px);line-height:1.5;color:${soft};max-width:46ch">A team of agents drafts the layout, writes the copy and wires every section while you watch.</p>
  <div data-oc-part data-oc-build="block" style="display:flex;gap:10px">
    <span style="background:#315bff;color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;font-weight:500">Start building</span>
    <span style="border:1px solid ${line};padding:10px 16px;border-radius:10px;font-size:14px">See a demo</span>
  </div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:auto">
    ${["Layout", "Copy", "Ship"].map((t, i) => `<div data-oc-part data-oc-build="block" style="border:1px solid ${line};background:${card};border-radius:14px;padding:14px;min-height:clamp(60px,12vh,120px)"><div style="font-size:12px;color:${soft}">0${i + 1}</div><div style="font-size:15px;margin-top:6px;font-weight:500">${t}</div></div>`).join("")}
  </div>
</div>`;
}

export const agenticBuild = defineOriginal({
  slug: "agentic-build",
  name: "Agentic Build",
  tagline: "A swarm of cursors builds your real page in front of you.",
  description:
    "Named agent cursors split up the elements of your section, fly to each one, drag out a marquee with live size labels and snap guides, then type headlines in line by line and drop blocks into place. It animates your actual DOM, not a video: every element is revealed in its real layout and handed back untouched when the build is done.",
  medium: "DOM bridge · clip-path reveals · WebGL overlay (marquees, guides, carets)",
  version: "1.0.0",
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
    solo: { agents: 1, speed: 1.3, names: "Claude" },
    swarm: { agents: 6, speed: 1.6, palette: "neon" },
    "light page": { demo: "light", palette: "cobalt" },
    minimal: { guides: false, labels: false, palette: "mono" },
  },
  reducedMotion: "static",
  fallback: "transparent",
  // Without WebGL the built-in demo page still shows, fully built, so the host is never empty.
  fallbackDemo: () => demoMarkup("dark"),
  guidance: {
    summary: "Animates real page elements being built by multiple AI agent cursors (marquee, size labels, typing).",
    use: ["Heroes for AI, agent and builder products", "A 'how it works' section that shows work happening", "Launch pages and demos"],
    avoid: ["Content people need immediately on every visit (use trigger: visible and loop: false)", "Very long pages: wrap one section, not the whole page"],
    notes: [
      "Put your section's markup inside the component. Direct children are built in reading order; mark finer pieces with data-oc-part.",
      "data-oc-build=\"type\" types an element in line by line; \"block\" draws it in. Headings and paragraphs type by default.",
      "Elements keep their real layout the whole time (clip-path only), so there is no layout shift and links work once placed.",
      "With no children it builds a built-in demo landing page.",
      "Reduced motion: everything is shown immediately, with no cursors.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const host = ctx.element;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);

    // Built-in demo when nothing was placed inside.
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
    const dom = bridge(host);

    // Overlay for cursors and labels: crisp DOM text above the GL marquees.
    const overlay = document.createElement("div");
    overlay.setAttribute("data-oc-overlay", "");
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:4;overflow:hidden;contain:strict";
    host.appendChild(overlay);

    const boxes = new Float32Array(MAX_BOXES * 4), states = new Float32Array(MAX_BOXES * 4);
    const carets = new Float32Array(MAX_AGENTS * 4), colours = new Float32Array(MAX_AGENTS * 3), res = new Float32Array(2);
    const slotFade = new Float32Array(MAX_BOXES);
    let agents: Agent[] = [];
    let queue: Task[] = [];
    let started = false, finishedAt = -1, clock = 0, nextSlot = 0;
    let seen = params.trigger === "load";

    const io = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) seen = true; }, { threshold: 0.35 })
      : null;
    io?.observe(host);
    if (!io) seen = true;

    function makeAgents() {
      overlay.textContent = "";
      const names = params.names.split(",").map(s => s.trim()).filter(Boolean);
      const palette = PALETTES[params.palette];
      agents = Array.from({ length: params.agents }, (_, i) => {
        const colour = palette[i % palette.length]!;
        const cursor = document.createElement("div");
        cursor.style.cssText = "position:absolute;left:0;top:0;will-change:transform;opacity:0;transition:opacity .35s ease";
        cursor.innerHTML = CURSOR_SVG(colour);
        const tag = document.createElement("span");
        tag.textContent = names[i % Math.max(1, names.length)] ?? `Agent ${i + 1}`;
        tag.style.cssText = `position:absolute;left:14px;top:17px;white-space:nowrap;font:500 11px/1 var(--font-sans,ui-sans-serif,system-ui);color:#fff;background:${colour};padding:4px 7px;border-radius:7px 7px 7px 2px;box-shadow:0 2px 10px rgba(0,0,0,.18)`;
        if (params.palette === "mono") tag.style.color = "#111";
        cursor.appendChild(tag);
        const size = document.createElement("span");
        size.style.cssText = `position:absolute;left:0;top:0;white-space:nowrap;font:500 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:#fff;background:${colour};padding:3px 5px;border-radius:4px;opacity:0;transition:opacity .2s;will-change:transform`;
        if (params.palette === "mono") size.style.color = "#111";
        overlay.appendChild(size);
        overlay.appendChild(cursor);
        // Enter from just outside the bottom edge, spread across it.
        const x = dom.width * (0.2 + 0.6 * ((i + 0.5) / params.agents)), y = dom.height + 30;
        return { x, y, fromX: x, fromY: y, toX: x, toY: y, phase: "idle", t: 0, dur: 0, task: null, colour: i % MAX_AGENTS, cursor, tag, size, caret: [0, 0, 0, 0] } satisfies Agent;
      });
      const pal = PALETTES[params.palette];
      for (let i = 0; i < MAX_AGENTS; i++) {
        const c = rgb(pal[i % pal.length]!);
        colours[i * 3] = c[0]!; colours[i * 3 + 1] = c[1]!; colours[i * 3 + 2] = c[2]!;
      }
    }

    function hideAll() {
      for (const item of dom.items) dom.style(item.el, { "clip-path": "inset(0 100% 100% 0)", "will-change": "clip-path" });
    }
    function showAll() {
      dom.restore();
      states.fill(0); carets.fill(0);
      for (const a of agents) { a.cursor.style.opacity = "0"; a.size.style.opacity = "0"; }
    }

    function plan() {
      const items = [...dom.items].sort((a, b) => (Math.abs(a.box.y - b.box.y) < 8 ? a.box.x - b.box.x : a.box.y - b.box.y));
      queue = items.map(item => {
        const kind = kindOf(item.el);
        const lines = kind === "type" ? dom.lines(item.el) : [];
        return { item, kind, slot: -1, lines, chars: (item.el.textContent ?? "").trim().length };
      });
      states.fill(0); slotFade.fill(0); nextSlot = 0;
      finishedAt = -1;
      for (const a of agents) { a.phase = "idle"; a.task = null; a.x = a.fromX = a.toX; a.y = a.fromY = a.toY; a.cursor.style.opacity = "1"; }
    }

    function start() {
      started = true;
      makeAgents();
      hideAll();
      plan();
    }

    function go(a: Agent, x: number, y: number, phase: Agent["phase"], dur: number) {
      a.fromX = a.x; a.fromY = a.y; a.toX = x; a.toY = y; a.phase = phase; a.t = 0; a.dur = Math.max(0.05, dur);
    }

    function assign(a: Agent) {
      const task = queue.shift();
      if (!task) {
        // Park beside the work, then fade.
        go(a, a.x + 30, a.y + 40, "park", 0.8);
        return;
      }
      task.slot = nextSlot++ % MAX_BOXES;
      slotFade[task.slot] = 0;
      a.task = task;
      const b = task.item.box;
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      go(a, b.x, b.y, "travel", Math.min(0.95, Math.max(0.3, dist / 1100)) / params.speed);
    }

    function revealType(task: Task, f: number): [number, number, number] {
      // Reveal line by line, left to right; return the caret position in host space.
      const b = task.item.box;
      const lines = task.lines.length ? task.lines : [{ x: b.x, y: b.y, w: b.w, h: b.h }];
      const total = lines.reduce((s, l) => s + l.w, 0) || 1;
      let remaining = f * total, li = 0;
      while (li < lines.length - 1 && remaining > lines[li]!.w) { remaining -= lines[li]!.w; li++; }
      const line = lines[li]!;
      const xc = line.x + Math.min(line.w, remaining) - b.x;
      const top = line.y - b.y, bottom = top + line.h;
      const W = Math.max(b.w, line.x + line.w - b.x) + 4;
      task.item.el.style.setProperty("clip-path", `polygon(-4px -4px, ${W}px -4px, ${W}px ${top}px, ${xc}px ${top}px, ${xc}px ${bottom + 2}px, -4px ${bottom + 2}px)`);
      return [line.x + Math.min(line.w, remaining), line.y, line.h];
    }

    function writeBox(task: Task, x: number, y: number, w: number, h: number, alpha: number, fill: number, colour: number, settled: number) {
      const i = task.slot * 4;
      boxes[i] = x; boxes[i + 1] = y; boxes[i + 2] = w; boxes[i + 3] = h;
      states[i] = alpha; states[i + 1] = fill; states[i + 2] = colour; states[i + 3] = settled;
    }

    function step(dt: number) {
      clock += dt;
      for (const a of agents) {
        a.t += dt;
        const f = clamp01(a.t / a.dur), e = ease(f);
        const task = a.task;
        a.caret[3] = 0;
        a.size.style.opacity = "0";
        if (a.phase === "idle") { assign(a); continue; }
        if (a.phase === "travel" || a.phase === "park") {
          // A slight arc, like a hand moving a mouse.
          const dx = a.toX - a.fromX, dy = a.toY - a.fromY;
          const arc = Math.sin(Math.PI * e) * Math.hypot(dx, dy) * 0.12;
          const len = Math.hypot(dx, dy) || 1;
          a.x = a.fromX + dx * e + (-dy / len) * arc;
          a.y = a.fromY + dy * e + (dx / len) * arc;
          if (a.phase === "park" && f >= 1) a.cursor.style.opacity = "0";
          if (a.phase === "travel" && f >= 1 && task) {
            const b = task.item.box;
            go(a, b.x + b.w, b.y + b.h, "drag", (0.32 + Math.min(0.4, (b.w + b.h) / 2400)) / params.speed);
          }
        } else if (a.phase === "drag" && task) {
          const b = task.item.box;
          a.x = a.fromX + (a.toX - a.fromX) * e; a.y = a.fromY + (a.toY - a.fromY) * e;
          const w = a.x - b.x, h = a.y - b.y;
          writeBox(task, b.x, b.y, w, h, 1, 0, a.colour, 0);
          if (params.labels) {
            a.size.textContent = `${Math.round(w)} × ${Math.round(h)}`;
            a.size.style.opacity = "1";
            // Centred under the box's bottom edge, clear of the cursor at the corner.
            a.size.style.transform = `translate(${Math.round(b.x + w / 2)}px, ${Math.round(b.y + h + 7)}px) translateX(-50%)`;
          }
          if (task.kind === "block") task.item.el.style.setProperty("clip-path", `inset(0 ${(1 - e) * 100}% ${(1 - e) * 100}% 0)`);
          if (f >= 1) {
            a.phase = "build"; a.t = 0;
            a.dur = task.kind === "type" ? Math.min(2.2, 0.35 + task.chars * 0.022) / params.speed : 0.35 / params.speed;
            a.fromX = a.x; a.fromY = a.y;
          }
        } else if (a.phase === "build" && task) {
          const b = task.item.box;
          writeBox(task, b.x, b.y, b.w, b.h, 1, task.kind === "block" ? 1 - f : 0.25 * (1 - f), a.colour, 1);
          if (task.kind === "type") {
            const [cx, cy, ch] = revealType(task, f);
            a.caret = [cx + 1, cy, ch, 1];
            // The cursor rests just below the caret as it types.
            const k = 1 - Math.exp(-dt * 18);
            a.x += (cx + 4 - a.x) * k; a.y += (cy + ch + 2 - a.y) * k;
          } else {
            a.x += (b.x + b.w * 0.55 - a.x) * (1 - Math.exp(-dt * 6));
            a.y += (b.y + b.h * 0.6 - a.y) * (1 - Math.exp(-dt * 6));
          }
          if (f >= 1) {
            dom.restore(task.item.el);
            slotFade[task.slot] = 1;
            a.task = null; a.phase = "idle";
          }
        }
        a.cursor.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px)`;
      }
      // Placed boxes fade their hairline out.
      for (let s = 0; s < MAX_BOXES; s++) {
        if (slotFade[s]! <= 0) continue;
        slotFade[s] = Math.max(0, slotFade[s]! - dt * 1.6);
        states[s * 4] = slotFade[s]! > 0 ? slotFade[s]! : 0;
        states[s * 4 + 1] = 0;
      }
      for (let i = 0; i < MAX_AGENTS; i++) {
        const a = agents[i];
        carets.set(a ? a.caret : [0, 0, 0, 0], i * 4);
      }
      const busy = queue.length > 0 || agents.some(a => a.task || a.phase === "travel" || a.phase === "drag");
      if (!busy && finishedAt < 0) finishedAt = clock;
      if (finishedAt >= 0 && params.loop && clock - finishedAt > params.hold + 1) {
        hideAll();
        plan();
      }
    }

    let lastPresses = 0;
    return {
      resize() { dom.invalidate(); },
      update(next, changed) {
        params = next;
        if (changed.includes("demo")) { dom.restore(); syncDemo(); dom.invalidate(); }
        if (started && changed.some(k => ["agents", "names", "palette", "demo", "trigger"].includes(k))) {
          dom.restore(); start();
        }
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
        // Replay on click once a build has finished.
        if (started && pressed && finishedAt >= 0) { hideAll(); plan(); }
        if (started) step(Math.min(frame.delta, 1 / 20));
        res[0] = frame.width / frame.dpr; res[1] = frame.height / frame.dpr;
        ctx.output();
        gl.clear(0, 0, 0, 0);
        if (!started) return;
        program.use().uniforms({
          uRes: res, uDpr: frame.dpr, uTime: frame.time, uGuides: params.guides ? 1 : 0,
          uBox: boxes, uState: states, uCaret: carets, uCol: colours,
        });
        gl.fullscreen();
      },
      dispose() {
        io?.disconnect();
        dom.dispose();
        overlay.remove();
        demo?.remove();
      },
    };
  },
});
