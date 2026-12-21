import { bridge, defineOriginal, p, rgb, type ParamsOf, type Tracked } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, SDF } from "@outcraft/gl";

const schema = {
  folds: p.number(5, { min: 2, max: 12, step: 1, label: "Folds", group: "Paper", description: "Panels per element, like an accordion map." }),
  depth: p.number(0.92, { min: 0.3, max: 1, step: 0.01, label: "Fold depth", group: "Paper", description: "How tightly it is folded at the start (1 is flat-packed)." }),
  trigger: p.select("reveal", ["reveal", "scroll", "hover"] as const, { label: "Unfold", group: "Motion", description: "reveal: unfolds as each element enters the viewport. scroll: follows scroll position. hover: half-open, opens fully on hover." }),
  duration: p.number(1.1, { min: 0.3, max: 3, step: 0.05, label: "Duration", group: "Motion" }),
  stagger: p.number(0.18, { min: 0, max: 1, step: 0.01, label: "Stagger", group: "Motion" }),
  loop: p.boolean(true, { label: "Refold", group: "Motion", description: "Fold back up and open again after a pause (for showcases)." }),
  shading: p.number(0.6, { min: 0, max: 1.2, step: 0.01, label: "Crease shading", group: "Look" }),
  desk: p.color("#e6e1d6", { label: "Desk", group: "Look" }),
  shadow: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Shadow", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const MAX = 8;

const FRAGMENT = `${HEADER}${HASH}${NOISE}${SDF}
in vec2 vUv; out vec4 o;
uniform vec2 uRes; uniform float uDpr, uShadow; uniform vec3 uDesk;
uniform vec4 uRects[${MAX}]; // x, y, w, h (CSS px, y down)
uniform float uLift[${MAX}];
void main() {
  vec2 p = vec2(gl_FragCoord.x / uDpr, uRes.y - gl_FragCoord.y / uDpr);
  float grain = snoise(vec3(p * 0.9, 0.0)) * 0.012 + snoise(vec3(p * 0.05, 3.0)) * 0.02;
  vec3 col = uDesk * (1.0 + grain);
  float shade = 0.0;
  for (int i = 0; i < ${MAX}; i++) {
    vec4 r = uRects[i];
    if (r.z <= 0.0) continue;
    float lift = uLift[i];
    vec2 hs = r.zw * 0.5;
    // A lifted, folded sheet casts a wider, softer, slightly offset shadow.
    float blur = 6.0 + lift * 26.0;
    vec2 c = r.xy + hs + vec2(0.0, 4.0 + lift * 14.0);
    float d = sdRoundBox(p - c, hs, 4.0);
    shade = max(shade, (1.0 - smoothstep(-blur * 0.6, blur, d)) * (0.18 + lift * 0.22));
  }
  col *= 1.0 - shade * uShadow;
  col *= 1.0 - 0.18 * dot(vUv - 0.5, vUv - 0.5);
  o = vec4(col + (hash12(vUv * uRes) - 0.5) / 255.0, 1.0);
}`;

function demoMarkup() {
  const paper = "background:#fbf8f2;color:#1b1a18;border-radius:6px;padding:22px 24px;box-sizing:border-box;font-family:var(--font-sans, ui-sans-serif, system-ui);box-shadow:inset 0 0 0 1px rgba(27,26,24,.06)";
  const label = "font:500 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.08em;text-transform:uppercase;color:#8a8378";
  return `
<div data-oc-demo style="position:absolute;inset:0;display:grid;grid-template-columns:1.25fr 1fr;gap:clamp(14px,2.4vw,28px);padding:clamp(20px,5vw,56px);box-sizing:border-box;align-items:start">
  <article data-oc-part style="${paper};grid-row:span 2">
    <div style="${label}">Field notes · No. 14</div>
    <h3 style="margin:12px 0 0;font-family:'Iowan Old Style',Palatino,Georgia,serif;font-size:clamp(22px,3vw,34px);line-height:1.08;font-weight:600;letter-spacing:-.01em">Everything worth keeping arrives folded.</h3>
    <p style="margin:12px 0 0;font-size:14px;line-height:1.6;color:#4a463f">Maps, letters, tickets, the instructions in the box. We open them slowly, crease by crease, and the page remembers each one. This section unfolds the same way.</p>
    <p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#4a463f">Every panel here is the real element, so text stays selectable and links work the moment it lies flat.</p>
  </article>
  <div data-oc-part style="${paper}">
    <div style="${label}">Admit one</div>
    <div style="margin-top:10px;font-size:clamp(18px,2.2vw,26px);font-weight:600;letter-spacing:-.02em">Outcraft Atelier</div>
    <div style="margin-top:6px;font-size:13px;color:#6b665d">Sat 12 June · Doors 19:00</div>
  </div>
  <div data-oc-part style="${paper}">
    <div style="${label}">Route</div>
    <div style="margin-top:10px;display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:13px;color:#4a463f"><b>01</b>Harbour steps<b>02</b>Old print works<b>03</b>The paper mill</div>
  </div>
</div>`;
}

interface Folded { item: Tracked; wrap: HTMLDivElement; strips: { el: HTMLDivElement; shade: HTMLDivElement }[]; f: number; target: number; start: number; seen: boolean; key: string; }

const easeOutBack = (t: number) => { const c = 1.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

export const paperFold = defineOriginal({
  slug: "paper-fold",
  name: "Paper Fold",
  tagline: "Your sections arrive folded like a map and open crease by crease.",
  description:
    "Each element unfolds like an accordion map: the real content is sliced into panels that hinge open in 3D with crease shading, a slight overshoot as the paper settles, and a soft shadow on the desk that tightens as the sheet lies flat. When it is open the panels step aside and the live element is handed back, fully interactive.",
  medium: "DOM bridge · sliced live clones with CSS 3D hinges · WebGL desk and shadows",
  version: "1.0.0",
  tags: {
    mood: ["crafted", "editorial", "tactile", "warm"],
    capability: ["dom", "3d", "reveal", "scroll"],
    interaction: ["scroll", "hover", "ambient"],
    use: ["editorial section", "invitation and events", "menus and itineraries", "case study reveal", "print and stationery brands"],
  },
  cost: "low",
  dom: "under",
  schema,
  presets: {
    map: {},
    letter: { folds: 3, depth: 0.85, duration: 1.4 },
    accordion: { folds: 9, depth: 0.98, duration: 1.6, stagger: 0.25 },
    "on scroll": { trigger: "scroll", loop: false },
    hover: { trigger: "hover", loop: false, depth: 0.5 },
  },
  reducedMotion: "static",
  fallback: "#e6e1d6",
  fallbackDemo: () => demoMarkup(),
  guidance: {
    summary: "Unfolds real page elements like an accordion-folded paper map, panel by panel, then hands them back.",
    use: ["Editorial and storytelling sections", "Invitations, tickets, menus and itineraries", "A crafted reveal for cards"],
    avoid: ["Elements taller than the viewport", "Content that changes while folding (it unfolds a snapshot, then shows the live element)"],
    notes: [
      "Direct children (or [data-oc-part]) each unfold on their own, staggered.",
      "While folding, the panels are clones; the real element is hidden but keeps its layout, so nothing shifts.",
      "IDs are stripped from clones, and clones are inert and hidden from assistive tech.",
      "Reduced motion: elements are shown flat immediately.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const host = ctx.element;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const content = host.querySelector<HTMLElement>("[data-outcraft-content]") ?? host;
    let demo: HTMLElement | null = null;
    if (![...content.children].some(c => c instanceof HTMLElement && c.tagName !== "CANVAS" && !c.hasAttribute("data-oc-overlay"))) {
      const t = document.createElement("template");
      t.innerHTML = demoMarkup();
      demo = t.content.firstElementChild as HTMLElement;
      content.appendChild(demo);
    }
    const dom = bridge(host);
    const layer = document.createElement("div");
    layer.setAttribute("data-oc-overlay", "");
    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:4";
    host.appendChild(layer);

    let folded: Folded[] = [];
    let clock = 0, cycleStart = 0, hovered: HTMLElement | null = null;
    const rects = new Float32Array(MAX * 4), lifts = new Float32Array(MAX), res = new Float32Array(2);
    const seen = new WeakSet<Element>();
    const io = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) seen.add(e.target); }, { threshold: 0.3 })
      : null;
    const onOver = (e: PointerEvent) => { hovered = folded.find(f => f.item.el.contains(e.target as Node))?.item.el ?? null; };
    host.addEventListener("pointerover", onOver);
    const onLeave = () => { hovered = null; };
    host.addEventListener("pointerleave", onLeave);

    function cloneOf(el: HTMLElement, w: number, h: number) {
      const c = el.cloneNode(true) as HTMLElement;
      c.removeAttribute("id");
      c.querySelectorAll("[id]").forEach(n => n.removeAttribute("id"));
      const cs = getComputedStyle(el);
      c.style.cssText += `;position:absolute;left:0;top:0;margin:0;width:${w}px;height:${h}px;box-sizing:border-box;color:${cs.color};font:${cs.font};visibility:visible;transform:none;clip-path:none`;
      c.setAttribute("inert", "");
      return c;
    }

    function rebuild() {
      for (const f of folded) f.wrap.remove();
      const items = dom.items.slice(0, MAX);
      folded = items.map((item, i) => {
        const b = item.box, n = params.folds, hs = b.h / n;
        const wrap = document.createElement("div");
        wrap.style.cssText = `position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;perspective:${Math.max(800, b.h * 3)}px;perspective-origin:50% 0%;transform-style:preserve-3d`;
        const strips = Array.from({ length: n }, (_, s) => {
          const el = document.createElement("div");
          el.style.cssText = `position:absolute;left:0;top:0;width:${b.w}px;height:${b.h}px;clip-path:inset(${s * hs}px 0 ${b.h - (s + 1) * hs - 0.5}px 0);transform-origin:50% ${s * hs}px;will-change:transform;backface-visibility:hidden`;
          el.appendChild(cloneOf(item.el, b.w, b.h));
          const shade = document.createElement("div");
          shade.style.cssText = "position:absolute;inset:0;pointer-events:none";
          el.appendChild(shade);
          wrap.appendChild(el);
          return { el, shade };
        });
        layer.appendChild(wrap);
        io?.observe(item.el);
        const prev = folded.find(f => f.item.el === item.el);
        return { item, wrap, strips, f: prev?.f ?? 0, target: 0, start: prev?.start ?? -1, seen: false, key: `${b.x},${b.y},${b.w},${b.h},${n}`, index: i } as Folded;
      });
    }

    function pose(f: Folded) {
      const b = f.item.box, n = f.strips.length, hs = b.h / n;
      const theta = (1 - f.f) * params.depth * (Math.PI / 2) * 0.98;
      const cos = Math.cos(theta), sin = Math.sin(theta);
      f.strips.forEach(({ el, shade }, i) => {
        const y = i * hs * cos - i * hs, z = i % 2 ? hs * sin : 0;
        el.style.transform = `translate3d(0, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${((i % 2 ? -1 : 1) * theta * 180) / Math.PI}deg)`;
        // Panels tipped toward the light brighten; those facing down fall into the crease.
        const a = sin * params.shading;
        shade.style.background = i % 2
          ? `linear-gradient(180deg, rgba(0,0,0,${(a * 0.5).toFixed(3)}), rgba(0,0,0,${(a * 0.28).toFixed(3)}))`
          : `linear-gradient(180deg, rgba(255,255,255,${(a * 0.12).toFixed(3)}), rgba(0,0,0,${(a * 0.16).toFixed(3)}))`;
      });
      const open = f.f >= 0.999;
      f.wrap.style.display = open ? "none" : "block";
      if (open) dom.restore(f.item.el);
      else dom.style(f.item.el, { visibility: "hidden" });
    }

    return {
      update(next, changed) {
        params = next;
        if (changed.includes("folds")) for (const f of folded) f.key = "";
        if (changed.includes("trigger") || changed.includes("loop")) { cycleStart = clock; for (const f of folded) { f.start = -1; f.f = 0; } }
      },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 20);
        clock += dt;
        const items = dom.items.slice(0, MAX);
        const stale = items.length !== folded.length || items.some((it, i) => folded[i]?.key !== `${it.box.x},${it.box.y},${it.box.w},${it.box.h},${params.folds}` || folded[i]?.item.el !== it.el);
        if (stale) rebuild();
        if (ctx.reducedMotion) { for (const f of folded) { f.f = 1; pose(f); } }
        else {
          const vh = window.innerHeight || 1;
          const cycle = params.duration + params.stagger * folded.length + 3.2;
          if (params.loop && params.trigger === "reveal" && clock - cycleStart > cycle + 1.2) { cycleStart = clock; for (const f of folded) f.start = -1; }
          folded.forEach((f, i) => {
            if (params.trigger === "scroll") {
              const r = f.item.el.getBoundingClientRect();
              const target = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.55)));
              f.f += (target - f.f) * (1 - Math.exp(-dt * 8));
            } else if (params.trigger === "hover") {
              const target = hovered === f.item.el ? 1 : 0.35;
              f.f += (target - f.f) * (1 - Math.exp(-dt * 7));
              if (Math.abs(f.f - 1) < 0.002) f.f = 1;
            } else {
              if (f.start < 0 && (seen.has(f.item.el) || !io)) f.start = Math.max(clock, cycleStart) + i * params.stagger;
              const looping = params.loop && clock - cycleStart > cycle;
              if (looping) f.f = Math.max(0, f.f - dt * 2.2);
              else if (f.start >= 0) f.f = Math.min(1, Math.max(0, clock - f.start) / params.duration);
            }
            const shown = params.trigger === "reveal" && !(params.loop && clock - cycleStart > cycle) ? easeOutBack(f.f) : f.f;
            const keep = f.f;
            f.f = f.f >= 1 ? 1 : Math.min(1.04, shown);
            pose(f);
            f.f = keep;
          });
        }
        rects.fill(0); lifts.fill(0);
        folded.forEach((f, i) => {
          const b = f.item.box, h = b.h * Math.cos((1 - f.f) * params.depth * (Math.PI / 2) * 0.98);
          rects.set([b.x, b.y, b.w, h], i * 4);
          lifts[i] = 1 - f.f;
        });
        res[0] = frame.width / frame.dpr; res[1] = frame.height / frame.dpr;
        ctx.output();
        program.use().uniforms({ uRes: res, uDpr: frame.dpr, uShadow: params.shadow, uDesk: rgb(params.desk), uRects: rects, uLift: lifts });
        gl.fullscreen();
      },
      dispose() {
        io?.disconnect();
        host.removeEventListener("pointerover", onOver);
        host.removeEventListener("pointerleave", onLeave);
        dom.dispose();
        layer.remove();
        demo?.remove();
      },
    };
  },
});
