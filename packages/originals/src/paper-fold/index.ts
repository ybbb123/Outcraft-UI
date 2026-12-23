import { bridge, defineOriginal, p, rgb, type ParamsOf, type Tracked } from "@outcraft/core";
import { assetUrl } from "../_shared/assets";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, SDF } from "@outcraft/gl";

const schema = {
  fold: p.select("map", ["map", "letter", "accordion"] as const, { label: "Fold", group: "Paper", description: "map: a packet that opens downward, crease after crease. letter: folded in thirds, both flaps open. accordion: zigzag pleats that stretch out." }),
  folds: p.number(4, { min: 2, max: 10, step: 1, label: "Panels", group: "Paper", description: "How many panels each element folds into. Letter always uses three." }),
  trigger: p.select("reveal", ["reveal", "scroll", "hover"] as const, { label: "Unfold", group: "Motion", description: "reveal: unfolds as each element enters the viewport. scroll: follows scroll position. hover: rests with one flap lifted and opens on hover." }),
  duration: p.number(1.9, { min: 0.5, max: 5, step: 0.05, unit: "s", label: "Duration", group: "Motion" }),
  overlap: p.number(0.45, { min: 0, max: 0.9, step: 0.01, label: "Overlap", group: "Motion", description: "0 finishes each crease before the next begins; higher lets them flow together." }),
  stagger: p.number(0.22, { min: 0, max: 1.5, step: 0.01, unit: "s", label: "Stagger", group: "Motion" }),
  loop: p.boolean(true, { label: "Refold", group: "Motion", description: "Fold back up and open again after a pause (for showcases)." }),
  shading: p.number(0.7, { min: 0, max: 1.2, step: 0.01, label: "Panel shading", group: "Look" }),
  crease: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Crease marks", group: "Look", description: "Faint lines the folds leave in the flat sheet." }),
  desk: p.color("#dcd5c6", { label: "Desk", group: "Look" }),
  shadow: p.number(0.7, { min: 0, max: 1.5, step: 0.01, label: "Shadow", group: "Look" }),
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
  float grain = snoise(vec3(p * 0.8, 0.0)) * 0.006 + (hash12(floor(p * 1.5)) - 0.5) * 0.012;
  vec3 col = uDesk * (1.035 + grain - 0.13 * dot(vUv - vec2(0.3, 0.85), vUv - vec2(0.3, 0.85)));
  float light = 1.0;
  for (int i = 0; i < ${MAX}; i++) {
    vec4 r = uRects[i];
    if (r.z <= 0.0) continue;
    vec2 hs = r.zw * 0.5, c = r.xy + hs;
    // A tight contact line that never leaves, and a wide soft shadow that grows as the paper rises.
    float lift = uLift[i], near = sdRoundBox(p - c - vec2(0.6, 1.4), hs, 3.0), blur = 9.0 + lift * 34.0;
    float far = sdRoundBox(p - c - vec2(3.0 + lift * 16.0, 6.0 + lift * 26.0), hs - blur * 0.22, 4.0);
    light *= 1.0 - (1.0 - smoothstep(-1.0, 4.5, near)) * 0.20 * uShadow;
    float g = 1.0 - smoothstep(-blur * 0.7, blur, far);
    light *= 1.0 - g * g * 0.27 * uShadow;
  }
  col *= mix(vec3(0.42, 0.36, 0.34), vec3(1.0), light);
  o = vec4(col + (hash12(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

function demoMarkup() {
  const sans = "font-family:var(--font-sans, ui-sans-serif, system-ui)", serif = "font-family:'Instrument Serif','Iowan Old Style',Palatino,Georgia,serif;font-weight:400";
  const label = "font:500 11px/1 var(--font-mono, ui-monospace),SFMono-Regular,Menlo,monospace;letter-spacing:.02em;opacity:.62";
  const sheet = `box-sizing:border-box;border-radius:3px;${sans};position:relative;overflow:hidden`;
  const stop = (time: string, name: string) => `<div style="display:flex;justify-content:space-between;padding:9px 0;border-top:1px solid rgba(255,255,255,.18)"><span>${name}</span><span style="font-variant-numeric:tabular-nums;opacity:.7">${time}</span></div>`;
  return `
<div data-oc-demo style="position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);grid-template-rows:auto 1fr;gap:clamp(14px,2.6vw,34px);width:min(100%,980px);margin:auto;height:fit-content;max-height:100%;padding:clamp(18px,4vw,44px);box-sizing:border-box;align-items:stretch">
  <article data-oc-part style="${sheet};grid-row:span 2;background:#fbf7ee;color:#1c1a17;display:flex;flex-direction:column">
    <div style="height:clamp(120px,24vw,250px);background:#ff8a66 url('${assetUrl("series", "arches.webp")}') 50% 62%/cover"></div>
    <div style="padding:clamp(16px,2.6vw,30px)">
      <div style="${label}">Open studios, spring</div>
      <h3 style="margin:12px 0 0;${serif};font-size:clamp(26px,4vw,50px);line-height:1;letter-spacing:-.015em">Everything worth keeping arrives folded.</h3>
      <p style="margin:14px 0 0;font-size:14px;line-height:1.55;color:#5b554b;max-width:46ch">Maps, letters, tickets, the instructions in the box. We open them slowly, one crease at a time.</p>
    </div>
  </article>
  <div data-oc-part style="${sheet};background:#ff4e1a;color:#fff6ea;padding:clamp(14px,2vw,24px)">
    <div style="${label};opacity:.85">Admit one</div>
    <div style="margin-top:14px;${serif};font-size:clamp(24px,3.2vw,40px);line-height:1">The Paper Mill</div>
    <div style="margin-top:14px;font-size:13px;line-height:1.5">Saturday 12 June<br>Doors at seven</div>
  </div>
  <div data-oc-part style="${sheet};background:#12372c;color:#f1f3e6;padding:clamp(14px,2vw,24px);font-size:13px">
    <div style="${label};margin-bottom:14px">The route</div>
    ${stop("18:10", "Harbour steps")}${stop("18:35", "Old print works")}${stop("19:00", "The paper mill")}
  </div>
</div>`;
}

interface Hinge { el: HTMLDivElement; lit: HTMLDivElement; cast: HTMLDivElement; back: HTMLDivElement; dir: 1 | -1; panel: number; order: number }
interface Folded { item: Tracked; wrap: HTMLDivElement; hinges: Hinge[]; creases: HTMLDivElement; f: number; start: number; n: number; base: number; hs: number; lift: number; top: number; bottom: number; key: string }

/** Starts from rest, swings, and lands softly: paper has almost no weight, so it never bounces. */
const swing = (x: number) => { const t = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - Math.pow(t, 1.7), 2.6); };

export const paperFold = defineOriginal({
  slug: "paper-fold",
  name: "Paper Fold",
  tagline: "Your sections arrive folded like a map and open crease by crease.",
  description:
    "Each element starts as a neat folded packet and opens one crease at a time: a flap lifts off the stack, shows the paper's plain back as it swings over, and lands flat with its shadow closing underneath. Panels hang from one another on real hinges, so the sheet never stretches or tears. When it is open the panels step aside and the live element is handed back, fully interactive, with only faint creases left behind.",
  medium: "DOM bridge · nested CSS 3D hinge chain · WebGL desk and shadows",
  version: "2.0.0",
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
    letter: { fold: "letter", duration: 1.8, overlap: 0.3 },
    accordion: { fold: "accordion", folds: 6, duration: 1.8, overlap: 0.6 },
    "on scroll": { trigger: "scroll", loop: false },
    hover: { trigger: "hover", loop: false, fold: "letter" },
    night: { desk: "#1d1c20", shadow: 1.2, folds: 5 },
  },
  reducedMotion: "static",
  fallback: "#dcd5c6",
  fallbackDemo: () => demoMarkup(),
  guidance: {
    summary: "Real page elements arrive as folded packets and open crease by crease, then become live again.",
    use: ["Editorial and storytelling sections", "Invitations, tickets, menus and itineraries", "A crafted reveal for cards"],
    avoid: ["Elements taller than the viewport", "Content that changes while folding (it unfolds a snapshot, then shows the live element)"],
    notes: [
      "Direct children (or [data-oc-part]) each unfold on their own, staggered.",
      "While folding, the panels are clones; the real element is hidden but keeps its layout, so nothing shifts.",
      "The back of the paper takes the element's own background colour; give each part a solid one.",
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
      c.removeAttribute("id"); c.removeAttribute("data-oc-part");
      c.querySelectorAll("[id], [data-oc-part]").forEach(n => { n.removeAttribute("id"); n.removeAttribute("data-oc-part"); });
      const cs = getComputedStyle(el);
      c.style.cssText += `;position:absolute;left:0;top:0;margin:0;width:${w}px;height:${h}px;box-sizing:border-box;color:${cs.color};font:${cs.font};visibility:visible;transform:none;clip-path:none`;
      c.setAttribute("inert", "");
      return c;
    }

    const div = (css: string) => { const d = document.createElement("div"); d.style.cssText = css; return d; };
    /** The first solid background up the tree: what the plain side of this sheet looks like. */
    function paperOf(el: HTMLElement) {
      for (let e: HTMLElement | null = el; e && e !== host; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && c !== "transparent" && !/,\s*0\)$/.test(c)) return c; }
      return "#fbf7ee";
    }

    function rebuild() {
      const before = folded;
      folded = dom.items.slice(0, MAX).map(item => {
        const b = item.box, n = params.fold === "letter" ? 3 : params.folds, hs = b.h / n, base = params.fold === "letter" ? 1 : 0, paper = paperOf(item.el);
        const radius = getComputedStyle(item.el).borderRadius;
        const wrap = div(`position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;perspective:${Math.round(Math.max(1500, b.w * 3))}px;perspective-origin:50% 40%`);
        const stage = div("position:absolute;inset:0;transform-style:preserve-3d");
        wrap.appendChild(stage);
        const hinges: Hinge[] = [];
        const panel = (i: number, dir: 1 | -1, parent: HTMLElement, offset: number, order: number): Hinge => {
          // Half a pixel of overlap hides the seam between neighbours.
          const el = div(`position:absolute;left:0;top:${offset}px;width:${b.w}px;height:${hs}px;transform-style:preserve-3d;transform-origin:50% ${dir > 0 ? 0 : hs}px`);
          const front = div(`position:absolute;left:0;top:0;width:${b.w}px;height:${hs + (i < n - 1 ? 0.6 : 0)}px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden`);
          const clip = div(`position:absolute;left:0;top:${-i * hs}px;width:${b.w}px;height:${b.h}px;border-radius:${radius};overflow:hidden`);
          clip.appendChild(cloneOf(item.el, b.w, b.h));
          const cast = div("position:absolute;inset:0;opacity:0"), lit = div("position:absolute;inset:0");
          front.append(clip, cast, lit);
          const back = div(`position:absolute;inset:0;background:${paper};transform:rotateX(180deg);backface-visibility:hidden;-webkit-backface-visibility:hidden`);
          const backShade = div("position:absolute;inset:0");
          back.appendChild(backShade);
          el.append(front, back);
          parent.appendChild(el);
          const h: Hinge = { el, lit, cast, back: backShade, dir, panel: i, order };
          hinges.push(h);
          return h;
        };
        panel(base, 1, stage, base * hs, -1);
        let below: HTMLElement = hinges[0]!.el, above = below;
        for (let i = base + 1; i < n; i++) below = panel(i, 1, below, hs, params.fold === "letter" ? 0 : i - 1).el;
        for (let i = base - 1; i >= 0; i--) above = panel(i, -1, above, -hs, 1).el;
        // What the folds leave behind once the live element is back.
        const lines = Array.from({ length: n - 1 }, (_, i) => `linear-gradient(180deg, transparent, rgba(0,0,0,.10) 45%, rgba(255,255,255,.35) 55%, transparent) 0 ${(i + 1) * hs - 2}px / 100% 4px no-repeat`);
        const creases = div(`position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;background:${lines.join(",")};opacity:0`);
        layer.append(wrap, creases);
        io?.observe(item.el);
        const old = before.find(f => f.item.el === item.el);
        return { item, wrap, hinges, creases, f: old?.f ?? 0, start: old?.start ?? -1, n, base, hs, lift: 0, top: 0, bottom: b.h, key: keyOf(item) };
      });
      for (const f of before) { f.wrap.remove(); f.creases.remove(); }
    }
    const keyOf = (item: Tracked) => `${item.box.x},${item.box.y},${item.box.w},${item.box.h},${params.folds},${params.fold}`;

    function pose(f: Folded) {
      const open = f.f >= 0.9995;
      f.wrap.style.display = open ? "none" : "block";
      f.creases.style.opacity = open ? String(params.crease) : "0";
      if (open) { dom.restore(f.item.el); f.lift = 0; f.top = 0; f.bottom = f.item.box.h; return; }
      dom.style(f.item.el, { visibility: "hidden" });
      const joints = f.n - 1, accordion = params.fold === "accordion";
      const span = 1 / (1 + (joints - 1) * (1 - params.overlap));
      const S = params.shading, world = new Map<number, number>([[f.base, 0]]), y = new Map<number, number>([[f.base, f.base * f.hs]]);
      let lo = f.base * f.hs, hi = lo + f.hs, lift = 0;
      // The accordion opens in pairs, so every other crease stays on the desk.
      const pleat = (i: number) => { const pairs = Math.ceil(f.n / 2), k = Math.floor(i / 2), sp = 1 / (1 + (pairs - 1) * (1 - params.overlap)); return (1 - swing((f.f - k * sp * (1 - params.overlap)) / sp)) * 84 * (i % 2 ? -1 : 1) * (f.n % 2 && i === f.n - 1 ? 0 : 1); };
      for (const h of f.hinges) {
        const i = h.panel;
        let local: number, a: number;
        if (accordion) { a = pleat(i); local = i ? a - pleat(i - 1) : a; }
        else if (i === f.base) { a = 0; local = 0; }
        else {
          const e = swing((f.f - h.order * span * (1 - params.overlap)) / span);
          // Zigzag for a map, inward flaps for a letter. A hair short of flat keeps the stack in order.
          local = (1 - e) * (params.fold === "letter" ? 179 : i % 2 ? 179.2 : -179.2) * h.dir;
          a = (world.get(i - h.dir) ?? 0) + local;
        }
        world.set(i, a);
        const rad = (a * Math.PI) / 180, folded = Math.abs(local) > 90 && !accordion ? 1 : 0;
        h.el.style.transform = `translateZ(${(folded * 0.8 * (i % 2 || params.fold === "letter" ? 1 : -1)).toFixed(2)}px) rotateX(${local.toFixed(3)}deg)`;
        const from = y.get(i - h.dir), start = i === f.base ? f.base * f.hs : (from ?? 0) + (h.dir > 0 ? Math.cos(((world.get(i - 1) ?? 0) * Math.PI) / 180) * f.hs : 0);
        const end = h.dir > 0 ? start + Math.cos(rad) * f.hs : start - Math.cos(rad) * f.hs;
        y.set(i, h.dir > 0 ? start : end);
        lo = Math.min(lo, start, end); hi = Math.max(hi, start, end);
        lift = Math.max(lift, Math.abs(Math.sin(rad)));
        // The lamp is above and behind the top edge: faces tipped up to it brighten, those tipped away fall off.
        const tilt = Math.sin(rad) * h.dir, away = Math.max(tilt, 0), toward = Math.max(-tilt, 0);
        h.lit.style.background = `linear-gradient(${h.dir > 0 ? 180 : 0}deg, rgba(20,12,8,${((away * 0.42 + toward * 0.05) * S).toFixed(3)}), rgba(20,12,8,${((away * 0.3 + toward * 0.16) * S).toFixed(3)}))`;
        h.back.style.background = `rgba(20,12,8,${((0.05 + toward * 0.3 + away * 0.1) * S).toFixed(3)})`;
        // A flap in the air shades the panel it is hinged to.
        const parent = f.hinges.find(q => q.panel === i - h.dir);
        if (parent && !accordion && i !== f.base) {
          const over = Math.abs(local) > 90 ? 1 : Math.sin((Math.abs(local) * Math.PI) / 180);
          parent.cast.style.background = `linear-gradient(${h.dir > 0 ? 0 : 180}deg, rgba(20,12,8,.5), rgba(20,12,8,0) ${Math.round(28 + 70 * over)}%)`;
          parent.cast.style.opacity = (over * over * S * (Math.abs(local) > 178 ? 0 : 0.8)).toFixed(3);
        }
      }
      f.top = lo; f.bottom = hi; f.lift = lift;
    }

    return {
      update(next, changed) {
        params = next;
        if (changed.includes("trigger") || changed.includes("loop") || changed.includes("fold")) { cycleStart = clock; for (const f of folded) { f.start = -1; f.f = 0; } }
      },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 20);
        clock += dt;
        const items = dom.items.slice(0, MAX);
        const stale = items.length !== folded.length || items.some((it, i) => folded[i]?.key !== keyOf(it) || folded[i]?.item.el !== it.el);
        if (stale) rebuild();
        if (ctx.reducedMotion) { for (const f of folded) { f.f = 1; pose(f); } }
        else {
          const vh = window.innerHeight || 1;
          const cycle = params.duration + params.stagger * folded.length + 3.4, closing = params.loop && params.trigger === "reveal" && clock - cycleStart > cycle;
          if (closing && clock - cycleStart > cycle + params.duration * 0.75 + params.stagger * folded.length * 0.5 + 0.7) { cycleStart = clock; for (const f of folded) f.start = -1; }
          folded.forEach((f, i) => {
            if (params.trigger === "scroll") {
              const r = f.item.el.getBoundingClientRect();
              f.f += (Math.min(1, Math.max(0, (vh * 0.96 - r.top) / (vh * 0.6))) - f.f) * (1 - Math.exp(-dt * 9));
            } else if (params.trigger === "hover") {
              const goal = hovered === f.item.el ? 1 : 0.16;
              f.f += Math.sign(goal - f.f) * Math.min(Math.abs(goal - f.f), (dt / params.duration) * 1.2);
            } else if (closing) f.f = Math.max(0, Math.min(f.f, 1 - (clock - cycleStart - cycle - (folded.length - 1 - i) * params.stagger * 0.5) / (params.duration * 0.75)));
            else {
              if (f.start < 0 && (seen.has(f.item.el) || !io)) f.start = Math.max(clock, cycleStart) + 0.35 + i * params.stagger;
              if (f.start >= 0) f.f = Math.min(1, Math.max(f.f < 1 && clock < f.start ? 0 : f.f, (clock - f.start) / params.duration));
            }
            if (f.f > 0.9994) f.f = 1;
            pose(f);
          });
        }
        rects.fill(0); lifts.fill(0);
        folded.forEach((f, i) => {
          const b = f.item.box;
          rects.set([b.x, b.y + f.top, b.w, f.bottom - f.top], i * 4);
          lifts[i] = 0.06 + f.lift * 0.94;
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
