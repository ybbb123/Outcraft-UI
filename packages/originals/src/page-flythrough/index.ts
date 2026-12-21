import { bridge, defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER } from "@outcraft/gl";

const schema = {
  drive: p.select("tour", ["tour", "scroll", "wheel"] as const, { label: "Drive", group: "Camera", description: "tour: glides from section to section on its own. scroll: page scroll flies the camera (make the host tall, e.g. 400vh). wheel: the wheel or trackpad over the section flies it." }),
  path: p.select("zigzag", ["straight", "zigzag", "spiral"] as const, { label: "Path", group: "Camera" }),
  spacing: p.number(1400, { min: 600, max: 3000, step: 50, label: "Depth between sections", group: "Camera", description: "In CSS pixels along the z axis." }),
  perspective: p.number(900, { min: 400, max: 2000, step: 10, label: "Lens", group: "Camera", description: "CSS perspective; lower is wider and more dramatic." }),
  dwell: p.number(2.4, { min: 0.5, max: 8, step: 0.1, label: "Dwell", group: "Tour", description: "Seconds spent on each section." }),
  travel: p.number(1.3, { min: 0.4, max: 4, step: 0.05, label: "Travel", group: "Tour", description: "Seconds to fly between sections." }),
  tilt: p.number(0.5, { min: 0, max: 1.5, step: 0.01, label: "Cursor tilt", group: "Camera" }),
  stars: p.number(1, { min: 0, max: 2, step: 0.01, label: "Star field", group: "Space" }),
  streak: p.number(1, { min: 0, max: 3, step: 0.01, label: "Warp streaks", group: "Space", description: "How far stars stretch with camera speed." }),
  background: p.color("#06060a", { label: "Space", group: "Space" }),
  glow: p.color("#315bff", { label: "Nebula", group: "Space" }),
  rail: p.boolean(true, { label: "Chapter rail", group: "Space" }),
};
type Params = ParamsOf<typeof schema>;

const FRAGMENT = `${HEADER}${HASH}
in vec2 vUv; out vec4 o;
uniform vec2 uRes, uPan; uniform float uCam, uVel, uStars, uStreak, uTime;
uniform vec3 uBg, uGlow;

// One depth layer of stars: a jittered point per cell, stretched radially by camera speed.
float layer(vec2 uv, float seed, float stretch) {
  vec2 base = floor(uv);
  vec2 dir = normalize(uv + 1e-4), perp = vec2(-dir.y, dir.x);
  float sum = 0.0;
  // Neighbouring cells too, so glows and streaks cross cell borders without seams.
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 cell = base + vec2(i, j);
    vec3 h = hash33(vec3(cell, seed));
    if (h.z < 0.72) continue;
    vec2 d = uv - (cell + 0.5 + (h.xy - 0.5) * 0.7);
    vec2 q = vec2(dot(d, perp), dot(d, dir) / (1.0 + stretch));
    float r2 = dot(q, q);
    sum += (0.0009 / (r2 + 0.0004)) * (h.z - 0.72) * 3.0 * smoothstep(1.2, 0.3, sqrt(r2));
  }
  return sum;
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0) - uPan * 0.15;
  vec3 col = uBg;
  // Nebula: a soft glow that drifts with the path.
  float neb = exp(-dot(p - vec2(0.25, -0.1), p - vec2(0.25, -0.1)) * 2.2) + 0.6 * exp(-dot(p + vec2(0.4, 0.2), p + vec2(0.4, 0.2)) * 3.0);
  col += uGlow * neb * 0.09;
  float stretch = min(abs(uVel) * uStreak * 6.0, 24.0);
  float s = 0.0;
  const float L = 5.0;
  for (float i = 0.0; i < L; i++) {
    float depth = fract(i / L + uCam * 0.35);
    float scale = mix(26.0, 1.2, depth);
    float fade = smoothstep(0.0, 0.25, depth) * smoothstep(1.0, 0.85, depth);
    s += layer(p * scale, i * 17.13, stretch * depth) * fade;
  }
  col += vec3(0.85, 0.9, 1.0) * s * uStars;
  col *= 1.0 - 0.45 * dot(vUv - 0.5, vUv - 0.5);
  o = vec4(col + (hash12(vUv * uRes + uTime) - 0.5) / 255.0, 1.0);
}`;

function demoMarkup() {
  const font = "font-family:var(--font-sans, ui-sans-serif, system-ui, sans-serif);";
  const card = "background:rgba(14,14,20,.88);border:1px solid rgba(255,255,255,.1);border-radius:22px;padding:clamp(22px,4vw,44px);color:#f4f4f6;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 30px 80px rgba(0,0,0,.45);";
  const eyebrow = "font:500 12px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.08em;text-transform:uppercase;color:#8fa6ff";
  return `
<section data-oc-demo data-oc-part style="${font}${card}">
  <div style="${eyebrow}">Chapter 01 · Arrive</div>
  <h2 style="margin:14px 0 0;font-size:clamp(30px,5vw,64px);line-height:1;letter-spacing:-.035em;font-weight:600">Fly through the work.</h2>
  <p style="margin:16px 0 0;color:rgba(244,244,246,.64);font-size:16px;line-height:1.5;max-width:44ch">Every section of this page is real HTML, placed in 3D. Links and buttons work when you arrive.</p>
</section>
<section data-oc-demo data-oc-part style="${font}${card}">
  <div style="${eyebrow}">Chapter 02 · Proof</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:18px">
    ${[["3.2M", "frames rendered"], ["60 fps", "on a phone"], ["0 kB", "of video"]].map(([a, b]) => `<div><div style="font-size:clamp(26px,4vw,48px);font-weight:600;letter-spacing:-.03em">${a}</div><div style="color:rgba(244,244,246,.6);font-size:14px;margin-top:4px">${b}</div></div>`).join("")}
  </div>
</section>
<section data-oc-demo data-oc-part style="${font}${card}">
  <div style="${eyebrow}">Chapter 03 · Voice</div>
  <blockquote style="margin:16px 0 0;font-size:clamp(22px,3.2vw,40px);line-height:1.15;letter-spacing:-.02em">“It felt less like scrolling a page and more like travelling through one.”</blockquote>
  <div style="margin-top:16px;color:rgba(244,244,246,.6);font-size:14px">A visitor, somewhere</div>
</section>
<section data-oc-demo data-oc-part style="${font}${card}text-align:center">
  <div style="${eyebrow}">Chapter 04 · Land</div>
  <h2 style="margin:14px 0 0;font-size:clamp(30px,5vw,60px);line-height:1;letter-spacing:-.035em;font-weight:600">Land here.</h2>
  <a href="#" style="display:inline-block;margin-top:22px;background:#315bff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:500">Get started</a>
</section>`;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

export const pageFlythrough = defineOriginal({
  slug: "page-flythrough",
  name: "Page Fly-through",
  tagline: "Your sections, hung in space. The camera flies from one to the next.",
  description:
    "Each section of your page becomes a panel placed along a path in real 3D space. Page scroll, the wheel or an automatic tour flies the camera through them, the panel you arrive at becomes interactive, and a GPU star field stretches into warp streaks with the camera's speed. It is your real DOM throughout: text stays selectable and links keep working.",
  medium: "CSS 3D transforms on real sections · WebGL star field with velocity streaks",
  version: "1.0.0",
  tags: {
    mood: ["cinematic", "futuristic", "immersive", "bold"],
    capability: ["dom", "3d", "scroll", "storytelling"],
    interaction: ["scroll", "wheel", "keyboard", "ambient"],
    use: ["launch page", "story section", "case study", "portfolio", "event site"],
  },
  cost: "low",
  dom: "under",
  schema,
  presets: {
    tour: {},
    straight: { path: "straight", tilt: 0.2 },
    spiral: { path: "spiral", perspective: 700, streak: 1.6 },
    "scroll story": { drive: "scroll" },
    calm: { stars: 0.4, streak: 0.3, travel: 2.2, glow: "#8a6cff" },
  },
  reducedMotion: "static",
  fallback: "radial-gradient(60% 60% at 60% 45%, #14162a, #06060a)",
  // Without WebGL: the first chapter, flat and centred.
  fallbackDemo: () => `<div style="position:absolute;inset:0;display:grid;place-items:center;padding:6%">${demoMarkup().split("</section>")[0]}</section></div>`,
  guidance: {
    summary: "Places real page sections along a 3D path and flies the camera through them, over a warp-speed star field.",
    use: ["A story or launch section with 3–6 chapters", "Case studies told as a journey", "Event and product reveal pages"],
    avoid: ["Long-form reading (keep each section short)", "More than about 8 sections", "Forms that need sustained attention mid-flight"],
    notes: [
      "Each direct child (or each [data-oc-part]) becomes one panel. Keep panels card-sized.",
      "drive: scroll pins the stage while the host scrolls past: give the host a tall height such as 400vh.",
      "Only the panel you have arrived at receives pointer events; arrow keys and the chapter rail move between panels.",
      "Reduced motion: the sections fall back to normal document flow.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const host = ctx.element;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const content = host.querySelector<HTMLElement>("[data-outcraft-content]") ?? host;

    let demo: HTMLElement[] = [];
    const ownChildren = () => [...content.children].filter(c => c instanceof HTMLElement && c.tagName !== "CANVAS" && !c.hasAttribute("data-oc-overlay") && !c.hasAttribute("data-oc-demo"));
    if (ownChildren().length === 0) {
      const t = document.createElement("template");
      t.innerHTML = demoMarkup();
      demo = [...t.content.children] as HTMLElement[];
      content.append(...demo);
    }
    const dom = bridge(host);

    const rail = document.createElement("div");
    rail.setAttribute("data-oc-overlay", "");
    rail.style.cssText = "position:absolute;right:16px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:10px;z-index:4";
    host.appendChild(rail);

    let cam = 0, base = 0, camVel = 0, index = 0, phaseT = 0, panX = 0, panY = 0, built = -1, wheelTarget = 0, staticMode = false;
    const res = new Float32Array(2), pan = new Float32Array(2);

    const pathAt = (s: number, w: number, h: number) => {
      if (params.path === "straight") return { x: 0, y: 0, rz: 0 };
      if (params.path === "zigzag") {
        const k = Math.sin((s * Math.PI) / 2 + Math.PI / 2);
        return { x: k * w * 0.16, y: Math.sin(s * 1.3) * h * 0.04, rz: -k * 2.5 };
      }
      const a = s * 1.05;
      return { x: Math.cos(a) * w * 0.2, y: Math.sin(a) * h * 0.14, rz: (s * 9) % 360 };
    };

    function layout() {
      const items = dom.items;
      if (items.length === built) return;
      built = items.length;
      dom.style(content, { transform: "none", "transform-style": "preserve-3d", perspective: `${params.perspective}px`, position: "absolute", inset: "0" });
      for (const item of items) {
        dom.style(item.el, {
          position: "absolute", left: "50%", top: "50%", margin: "0",
          width: item.el.style.width || "min(860px, 84%)", "box-sizing": "border-box",
          "will-change": "transform, opacity", "backface-visibility": "hidden", "transform-origin": "50% 50%",
          // Registered so restore() hands back the author's own values; written every frame below.
          transform: "none", opacity: "0", visibility: "hidden", "pointer-events": "none", "z-index": "0",
        });
      }
      rail.textContent = "";
      if (params.rail) {
        items.forEach((_, i) => {
          const b = document.createElement("button");
          b.type = "button";
          b.setAttribute("aria-label", `Go to section ${i + 1}`);
          b.style.cssText = "width:8px;height:8px;padding:0;border:0;border-radius:99px;background:rgba(255,255,255,.3);cursor:pointer;transition:height .3s ease,background .3s ease";
          b.addEventListener("click", () => go(i - (((index % items.length) + items.length) % items.length)));
          rail.appendChild(b);
        });
      }
    }

    function toStatic() {
      staticMode = true;
      dom.restore();
      rail.textContent = "";
      built = -1;
    }

    // Move by a number of panels: the tour wraps forever, the other drives stop at the ends.
    function go(by: number) {
      const n = dom.items.length, S = params.spacing;
      if (params.drive === "tour") { base = Math.round(cam / S + by) * S; phaseT = 0; cam = Math.min(cam, base); return; }
      wheelTarget = Math.min((n - 1) * S, Math.max(0, Math.round(cam / S + by) * S));
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "PageDown") go(1);
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
      else return;
      e.preventDefault();
    };
    const onWheel = (e: WheelEvent) => {
      if (params.drive !== "wheel") return;
      const max = Math.max(0, dom.items.length - 1) * params.spacing;
      const next = Math.min(max, Math.max(0, wheelTarget + e.deltaY * 2.2));
      // Let the page scroll on once the camera reaches either end.
      if (next === wheelTarget) return;
      e.preventDefault();
      wheelTarget = next;
    };
    host.addEventListener("keydown", onKey);
    host.addEventListener("wheel", onWheel, { passive: false });

    return {
      update(next, changed) {
        params = next;
        if (changed.some(k => k === "perspective" || k === "rail")) { built = -1; }
        if (changed.includes("drive")) { cam = base = wheelTarget = 0; phaseT = 0; }
      },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 20);
        if (ctx.reducedMotion) { if (!staticMode) toStatic(); }
        else { staticMode = false; layout(); }
        const items = dom.items, n = items.length;
        const W = dom.width, H = dom.height, S = params.spacing;
        const prev = cam;

        if (!staticMode && n > 0) {
          if (params.drive === "tour") {
            phaseT += dt;
            if (phaseT > params.dwell) {
              const f = Math.min(1, (phaseT - params.dwell) / params.travel);
              cam = base + smooth(f) * S;
              if (f >= 1) { base += S; cam = base; phaseT = 0; }
            } else {
              cam += (base - cam) * (1 - Math.exp(-dt * 6));
            }
            index = Math.round(cam / S);
          } else if (params.drive === "scroll") {
            const r = host.getBoundingClientRect(), vh = window.innerHeight || 1;
            const t = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
            // Keep the stage pinned while the tall host scrolls by.
            dom.style(content, { position: "sticky", top: "0", height: `${Math.min(vh, r.height)}px` });
            cam += (t * (n - 1) * S - cam) * (1 - Math.exp(-dt * 8));
            index = Math.round(cam / S);
          } else {
            cam += (wheelTarget - cam) * (1 - Math.exp(-dt * 7));
            index = Math.round(cam / S);
          }

          camVel += ((cam - prev) / Math.max(dt, 1e-3) / S - camVel) * (1 - Math.exp(-dt * 10));
          const pt = frame.pointer;
          const tx = pt.inside ? (pt.x - 0.5) * params.tilt : 0, ty = pt.inside ? (pt.y - 0.5) * params.tilt : 0;
          panX += (tx - panX) * (1 - Math.exp(-dt * 4)); panY += (ty - panY) * (1 - Math.exp(-dt * 4));

          const s = cam / S;
          const at = pathAt(s, W, H);
          content.style.setProperty("transform", `rotateX(${(-panY * 6).toFixed(2)}deg) rotateY(${(panX * 8).toFixed(2)}deg)`);
          const loop = params.drive === "tour";
          items.forEach((item, i) => {
            // In the tour every panel sits at its slot in an endless loop of n panels.
            let ahead = i * S - cam;
            if (loop) ahead = ((((ahead + 0.5 * S) % (n * S)) + n * S) % (n * S)) - 0.5 * S;
            const zi = cam + ahead;
            const pi = pathAt(zi / S, W, H);
            const a = ahead / S;
            // Full strength at the focus plane; fades as it passes the camera and with distance.
            const near = Math.min(1, Math.max(0, (a + 0.3) / 0.3));
            const far = Math.min(1, Math.max(0, (3.2 - a) / 2.6)) * (a > 0.05 ? 0.85 : 1);
            const op = Math.min(near, far);
            item.el.style.setProperty("transform", `translate(-50%, -50%) translate3d(${(pi.x - at.x).toFixed(1)}px, ${(pi.y - at.y).toFixed(1)}px, ${(-ahead).toFixed(1)}px) rotateZ(${(pi.rz - at.rz).toFixed(2)}deg)`);
            item.el.style.setProperty("opacity", op.toFixed(3));
            // Explicit depth order: some browsers flatten 3D contexts (backdrop filters, overflow) and fall back to DOM order.
            item.el.style.setProperty("z-index", String(1000 - Math.round(ahead / 10)));
            item.el.style.setProperty("visibility", op < 0.01 ? "hidden" : "visible");
            const active = Math.abs(a) < 0.25;
            item.el.style.setProperty("pointer-events", active ? "auto" : "none");
            if (active) item.el.removeAttribute("inert"); else item.el.setAttribute("inert", "");
          });
          [...rail.children].forEach((b, i) => {
            const on = i === ((index % n) + n) % n;
            (b as HTMLElement).style.height = on ? "22px" : "8px";
            (b as HTMLElement).style.background = on ? "#fff" : "rgba(255,255,255,.3)";
          });
        }

        res[0] = frame.width; res[1] = frame.height;
        pan[0] = panX; pan[1] = panY;
        ctx.output();
        program.use().uniforms({
          uRes: res, uPan: pan, uCam: cam / S, uVel: staticMode ? 0 : camVel, uStars: params.stars, uStreak: params.streak,
          uTime: frame.time, uBg: rgb(params.background), uGlow: rgb(params.glow),
        });
        gl.fullscreen();
      },
      dispose() {
        host.removeEventListener("keydown", onKey);
        host.removeEventListener("wheel", onWheel);
        for (const item of dom.items) item.el.removeAttribute("inert");
        dom.dispose();
        rail.remove();
        for (const el of demo) el.remove();
      },
    };
  },
});
