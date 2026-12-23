import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, type Texture } from "@outcraft/gl";
import { assetUrl } from "../_shared/assets";
import { focusable } from "../_shared/focusable";
import { isVideo, videoSource, type VideoSource } from "../_shared/video";

const SLUG = "spiral-gallery";

const schema = {
  images: p.text("", { label: "Images", group: "Content", maxLength: 4000, description: "Comma-separated image or video URLs (.mp4, .webm), up to 24. Empty uses the built-in series of rendered still lifes." }),
  count: p.number(12, { min: 4, max: 24, step: 1, label: "Works", group: "Content", description: "How many works before the series repeats." }),
  format: p.select("landscape", ["landscape", "square", "portrait"] as const, { label: "Format", group: "Content" }),
  drive: p.select("drag", ["drag", "scroll", "auto"] as const, { label: "Drive", group: "Motion", description: "drag: grab and fling (it also drifts). scroll: page scroll turns the spiral. auto: a slow, endless turn." }),
  speed: p.number(0.35, { min: 0, max: 2, step: 0.01, label: "Drift", group: "Motion" }),
  flex: p.number(1, { min: 0, max: 2, step: 0.01, label: "Paper flex", group: "Motion", description: "How much the cards curl and flutter as the spiral picks up speed." }),
  focus: p.boolean(true, { label: "Click to open", group: "Motion", description: "Clicking a work flies it to the front. Click again or press Escape to put it back." }),
  view: p.select("outside", ["outside", "overview", "inside"] as const, { label: "View", group: "Shape", description: "outside: close to the spiral. overview: step back and see all of it. inside: stand in the middle." }),
  fullView: p.boolean(true, { label: "Full view button", group: "Shape", description: "A small button that steps back to show the whole spiral, and returns." }),
  radius: p.number(1.04, { min: 0.6, max: 2, step: 0.01, label: "Radius", group: "Shape" }),
  rise: p.number(0.225, { min: 0, max: 0.8, step: 0.01, label: "Rise", group: "Shape", description: "Vertical climb per work. 0 makes a flat ring." }),
  spacing: p.number(0.78, { min: 0.3, max: 1.4, step: 0.01, label: "Spacing", group: "Shape", description: "Angle between works, in radians." }),
  cardWidth: p.number(0.8, { min: 0.3, max: 1.4, step: 0.01, label: "Card width", group: "Shape" }),
  lean: p.number(0.17, { min: -0.6, max: 0.6, step: 0.01, label: "Lean", group: "Shape", description: "Tips the whole spiral sideways, in radians." }),
  corner: p.number(0.035, { min: 0, max: 0.2, step: 0.005, label: "Corners", group: "Look" }),
  background: p.color("#050506", { label: "Background", group: "Look" }),
  grid: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Grid", group: "Look", description: "The faint drafting grid behind the works." }),
  fog: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Depth fade", group: "Look" }),
  blur: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Depth of field", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const HALF = 13, SEG_X = 28, SEG_Y = 10, BUILT_IN = 12, MAX_WORKS = 24;
const RATIO: Record<Params["format"], number> = { landscape: 4 / 3, square: 1, portrait: 4 / 5 };

/** Mirrored by `place()` below, which the pointer uses to find the card under it. */
const VERTEX = /* glsl */ `#version 300 es
precision highp float;
in vec2 position;
uniform float uRel, uRadius, uRise, uStep, uAspect, uInside, uCam, uF, uFlex, uTime, uLift, uFocus, uFocusW;
uniform vec2 uCard, uTilt, uRoll;
out vec2 vUv; out float vDepth; out vec3 vNormal; out float vFacing;
void main() {
  // Cards stay level while the spiral leans: each turns against the lean, the opposite way round at the back.
  float level = -0.85 * uRoll.y * cos(uRel * uStep) * (1.0 - uFocus);
  vec2 q = (position - 0.5) * uCard;
  q = vec2(q.x * cos(level) - q.y * sin(level), q.x * sin(level) + q.y * cos(level)) / uCard;
  float a = uRel * uStep + q.x * uCard.x / uRadius;
  float edge = q.x * q.x * 4.0;
  // Paper: the trailing edges lift off the cylinder with speed, and a small flutter runs along them.
  float curl = uFlex * edge * 0.16 + sin(uTime * 1.3 + uRel * 1.7 + q.x * 3.0 + q.y * 2.0) * 0.012 * (0.4 + abs(uFlex));
  float r = uRadius + curl + uLift * 0.12;
  float y = uRel * uRise + q.y * uCard.y + uFlex * q.x * q.y * 0.12;
  vec3 p = vec3(sin(a) * r, y, cos(a) * r);
  if (uInside > 0.5) p = vec3(p.x, p.y, -p.z);
  p = vec3(p.x, p.y * uTilt.x - p.z * uTilt.y, p.y * uTilt.y + p.z * uTilt.x);
  p.xy = vec2(p.x * uRoll.x - p.y * uRoll.y, p.x * uRoll.y + p.y * uRoll.x);
  // Opened: a flat sheet in front of the camera, still bowing a little on its way there.
  float bow = sin(uFocus * 3.14159) * 0.25;
  vec3 flatP = vec3(q * uCard, uCam - uFocusW + bow * (edge - 0.3));
  p = mix(p, flatP, uFocus);
  float w = uCam - p.z;
  // Facing from the cylinder itself, so the turn from front to back is smooth rather than per triangle.
  vec3 n = vec3(sin(a), 0.0, cos(a));
  vec3 toCam = normalize(vec3(0.0, 0.0, uCam) - vec3(sin(a) * r, 0.0, (uInside > 0.5 ? -1.0 : 1.0) * cos(a) * r));
  vFacing = uInside > 0.5 ? 1.0 : dot(n, toCam);
  vNormal = normalize(n + vec3(-0.35 * uFlex * q.x, 0.0, 0.0)) * (vFacing < 0.0 ? -1.0 : 1.0);
  if (uInside > 0.5) vNormal = vec3(-n.x, 0.0, n.z);
  vDepth = w; vUv = vec2(position.x, position.y);
  gl_Position = vec4(p.x * uF / uAspect, p.y * uF, 0.0, w);
}`;

const FRAGMENT = `${HEADER}
in vec2 vUv; in float vDepth; in vec3 vNormal; in float vFacing; out vec4 o;
uniform sampler2D uTex;
uniform vec2 uCard; uniform vec3 uBg;
uniform float uCorner, uFog, uInside, uTexAspect, uReady, uFocus, uDim, uLift, uBlur, uNear, uFar;
void main() {
  float ratio = uCard.x / uCard.y;
  vec2 q = (vUv - 0.5) * vec2(ratio, 1.0);
  vec2 b = vec2(ratio, 1.0) * 0.5;
  vec2 k = abs(q) - b + uCorner;
  float d = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - uCorner;
  float aa = fwidth(d);
  float alpha = 1.0 - smoothstep(-aa * 1.5, 0.0, d);
  if (alpha <= 0.003) discard;

  // object-fit: cover.
  vec2 s = uTexAspect > ratio ? vec2(ratio / uTexAspect, 1.0) : vec2(1.0, uTexAspect / ratio);
  vec2 uv = (vUv - 0.5) * s + 0.5;
  float back = (1.0 - smoothstep(-0.06, 0.06, vFacing)) * (1.0 - uFocus);
  float depth = smoothstep(uNear, uFar, vDepth) * (1.0 - uFocus);
  vec3 tex = texture(uTex, uv, depth * uBlur * 3.0).rgb;
  vec3 col = mix(vec3(0.5) * (0.35 + uBg), tex, uReady);

  // One soft key from the upper left; the sheet's own curvature catches it.
  float key = max(dot(normalize(vNormal), normalize(vec3(-0.35, 0.45, 0.82))), 0.0);
  col *= mix(0.42 + 0.72 * key, 1.0, uFocus);
  col += pow(key, 40.0) * 0.07 * (1.0 - uFocus);
  col *= 1.0 - back * 0.6;
  col *= 1.0 + uLift * 0.12;
  col = mix(col, uBg, clamp(depth * uFog + uDim * (1.0 - uFocus) * 0.72, 0.0, 1.0));
  o = vec4(col, 1.0) * alpha;
}`;

const BACKDROP = `${HEADER}${HASH}
in vec2 vUv; out vec4 o;
uniform vec2 uRes, uShift; uniform vec3 uBg; uniform float uGrid, uPitch;
float lines(vec2 p, float pitch) {
  vec2 g = abs(fract(p / pitch - 0.5) - 0.5) * pitch;
  return 1.0 - smoothstep(0.0, 1.2, min(g.x, g.y));
}
void main() {
  vec2 c = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float lum = dot(uBg, vec3(0.2126, 0.7152, 0.0722));
  vec3 ink = lum > 0.5 ? vec3(0.0) : vec3(1.0);
  vec2 p = vUv * uRes + uShift;
  float g = lines(p, uPitch) * 0.55 + lines(p, uPitch * 4.0) * 0.45;
  vec3 col = mix(uBg, ink, g * uGrid * 0.24 * exp(-dot(c, c) * 1.9));
  o = vec4(col + (hash12(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

interface Work { tex: Texture; aspect: number; ready: number; video: VideoSource | null }

const mod = (a: number, m: number) => ((a % m) + m) % m;

export const spiralGallery = defineOriginal({
  slug: SLUG,
  name: "Spiral Gallery",
  tagline: "Your work on sheets of paper, winding through space. Grab it, fling it, open one.",
  description:
    "Image and video cards climb a helix as one continuous ribbon. Grab it and it follows your hand exactly; let go and it carries on, the sheets curling at the edges with speed and settling as it slows. Backs show through dimmed, far cards fall out of focus, and a drafting grid sits behind it all. Click a work and it peels off the spiral and flattens in front of you. The built-in series is twelve original still lifes rendered in Blender.",
  medium: "WebGL2 · bending sheets on a helix · exact drag tracking · depth of field",
  version: "2.1.0",
  tags: {
    mood: ["editorial", "cinematic", "elegant", "playful"],
    capability: ["3d", "image", "video", "gallery"],
    interaction: ["drag", "scroll", "click", "hover", "keyboard", "touch"],
    use: ["portfolio", "gallery", "case studies", "product range", "lookbook"],
  },
  cost: "medium",
  schema,
  presets: {
    helix: {},
    airy: { radius: 1.3, rise: 0.3, spacing: 0.72, lean: 0.1 },
    ring: { rise: 0, spacing: 0.62, radius: 1.6, lean: 0.14, cardWidth: 0.8 },
    tower: { rise: 0.52, spacing: 0.95, radius: 0.95, cardWidth: 0.9 },
    overview: { view: "overview", spacing: 0.6, rise: 0.24 },
    inside: { view: "inside", radius: 1.7, rise: 0.12, spacing: 0.62, cardWidth: 0.9, lean: 0 },
    paper: { background: "#f2f0ec", fog: 0.75, grid: 0.8 },
  },
  reducedMotion: "slow",
  fallback: "linear-gradient(90deg, #0d0d10 10%, #26262e 50%, #0d0d10 90%)",
  guidance: {
    summary: "A 3D spiral of paper-like image and video cards you can grab, fling, scroll or open.",
    use: ["Portfolios and case-study indexes", "Lookbooks and product ranges", "Gallery heroes with 6–24 works"],
    avoid: ["More than 24 works (it repeats the set)", "Several video cards on phones (each one decodes at once)"],
    notes: [
      "images: comma-separated URLs, CORS-enabled. .mp4 and .webm play muted and looped.",
      "Clicking a card dispatches `outcraft:select` on the host with { index }, so you can route to a page; set focus: false to handle the click yourself.",
      "drive: scroll turns the spiral with page scroll, so the section can sit in normal page flow.",
      "Keyboard: arrow keys step one work, Escape closes an open one. List the works as real links nearby, because the canvas is decorative.",
      "The built-in series loads from the Outcraft site; self-host via globalThis.OUTCRAFT_ASSET_BASE.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl;
    const host = ctx.element;
    let params: Params = initial;
    const program = gl.program(VERTEX, FRAGMENT);
    const backdrop = gl.program(FULLSCREEN_VERTEX, BACKDROP);

    // There is no depth buffer, so a sheet that curves past its own silhouette is drawn column by
    // column from its far edge to its near one: one mesh per direction.
    const mesh = (flip: boolean) => {
      const verts: number[] = [];
      for (let c = 0; c < SEG_X; c++) for (let j = 0; j < SEG_Y; j++) {
        const i = flip ? SEG_X - 1 - c : c;
        const x0 = i / SEG_X, x1 = (i + 1) / SEG_X, y0 = j / SEG_Y, y1 = (j + 1) / SEG_Y;
        verts.push(x0, y0, x1, y0, x0, y1, x1, y0, x1, y1, x0, y1);
      }
      return gl.geometry([{ location: 0, data: new Float32Array(verts), size: 2 }], verts.length / 2);
    };
    const leftFirst = mesh(false), rightFirst = mesh(true);

    let works: Work[] = [], built = "", disposed = false;
    const release = () => {
      for (const w of works) {
        w.tex.dispose();
        w.video?.dispose();
      }
      works = [];
    };
    function build() {
      const key = `${params.images}|${params.count}`;
      if (key === built) return;
      built = key;
      release();
      const own = params.images.split(",").map(s => s.trim()).filter(Boolean).slice(0, MAX_WORKS);
      const list = own.length ? own : Array.from({ length: Math.min(BUILT_IN, params.count) }, (_, i) => assetUrl(SLUG, `work-${String(i).padStart(2, "0")}.webp`));
      works = list.map(src => {
        const work: Work = { tex: gl.texture({ flipY: true, mipmaps: true }), aspect: 4 / 3, ready: 0, video: null };
        work.tex.upload(new Uint8Array([40, 40, 46, 255]), 1, 1);
        if (isVideo(src)) work.video = videoSource(ctx, src, () => ctx.invalidate());
        else {
          ctx.loadImage(src).then(img => {
            if (disposed || built !== key) return;
            work.tex.upload(img);
            work.aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
            work.ready = 1;
            ctx.invalidate();
          }).catch(() => {});
        }
        return work;
      });
    }
    build();

    let width = 1, height = 1, phase = 0, velocity = 0, flex = 0, tilt = 0.12, roll = params.lean, cam = 4;
    let grabbed = false, travelled = 0, lastX = 0, lastY = 0, presses = -1;
    let hover: number | null = null, open: number | null = null, shown: number | null = null, focusT = 0, step = 0;
    const lifts = new Map<number, number>();
    const F = 2.35;

    const cardSize = (): [number, number] => {
      const ratio = RATIO[params.format];
      const w = params.cardWidth * Math.min(1, 0.72 + ratio * 0.21);
      return [w, w / ratio];
    };
    /** Screen position (NDC) and depth of a point on the card at `rel`. Mirrors the vertex shader without the flex. */
    const place = (rel: number, qx: number, qy: number, card: [number, number], stepAngle: number) => {
      const R = params.radius, level = -0.85 * Math.sin(roll) * Math.cos(rel * stepAngle), cl = Math.cos(level), sl = Math.sin(level);
      const px = qx * card[0], py = qy * card[1], a = rel * stepAngle + (px * cl - py * sl) / R;
      let x = Math.sin(a) * R, y = rel * params.rise + px * sl + py * cl, z = Math.cos(a) * R;
      if (params.view === "inside") z = -z;
      const ct = Math.cos(tilt), st = Math.sin(tilt), y1 = y * ct - z * st; z = y * st + z * ct; y = y1;
      const cr = Math.cos(roll), sr = Math.sin(roll), x1 = x * cr - y * sr; y = x * sr + y * cr; x = x1;
      const w = cam - z;
      return { x: (x * F) / w / (width / height), y: (y * F) / w, w };
    };
    const pick = (order: number[], px: number, py: number, card: [number, number], stepAngle: number): number | null => {
      for (let i = order.length - 1; i >= 0; i--) {
        const idx = order[i]!, rel = idx - phase;
        const c = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => place(rel, x!, y!, card, stepAngle));
        if (c.some(v => v.w < 0.1)) continue;
        let sign = 0, inside = true;
        for (let e = 0; e < 4 && inside; e++) {
          const m = c[e]!, n = c[(e + 1) % 4]!;
          const s = Math.sign((n.x - m.x) * (py - m.y) - (n.y - m.y) * (px - m.x));
          if (sign === 0) sign = s; else if (s !== 0 && s !== sign) inside = false;
        }
        if (inside) return idx;
      }
      return null;
    };

    const onKey = (e: KeyboardEvent) => {
      const by = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (by) { if (open !== null) open = null; step += by; e.preventDefault(); }
      else if (e.key === "Escape" && open !== null) { open = null; e.preventDefault(); }
      else if ((e.key === "Enter" || e.key === " ") && e.target === host) { typed = true; if (open !== null) open = null; else select(Math.round(phase)); }
    };
    // The host counts Enter as a press too; that one is not a hand on the spiral.
    let typed = false;
    const unfocus = focusable(host, "Gallery. Arrow keys browse, Enter opens a work."), cursor = host.style.cursor;
    host.addEventListener("keydown", onKey);
    function select(idx: number) {
      host.dispatchEvent(new CustomEvent("outcraft:select", { bubbles: true, detail: { index: mod(idx, works.length) } }));
      if (params.focus) { open = idx; shown = idx; }
    }

    // The button steps back from the spiral; everything else about it stays as it was.
    let wide = false;
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("data-oc-overlay", "");
    button.style.cssText = "position:absolute;left:16px;top:16px;min-height:36px;padding:0 14px;border:0;border-radius:10px;font:500 13px/1 inherit;font-family:inherit;cursor:pointer";
    const label = () => {
      button.textContent = wide ? "Close view" : "Full view";
      const [r, g, b] = rgb(params.background), light = 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.5;
      button.style.background = light ? "#111114" : "#f5f5f6"; button.style.color = light ? "#f5f5f6" : "#111114";
      button.style.display = params.fullView && params.view === "outside" ? "" : "none";
    };
    const onPress = (e: Event) => e.stopPropagation();
    const onClick = () => { wide = !wide; open = null; label(); ctx.invalidate(); };
    button.addEventListener("pointerdown", onPress); button.addEventListener("click", onClick);
    label();
    host.append(button);

    const res = new Float32Array(2), shift = new Float32Array(2), tiltV = new Float32Array(2), rollV = new Float32Array(2), cardV = new Float32Array(2);
    return {
      resize(w, h) { width = w; height = h; },
      update(next, changed) {
        params = next;
        build(); label();
        if (changed.includes("drive") || changed.includes("focus")) open = null;
      },
      frame(frame) {
        if (!works.length) return;
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer;
        const k = (rate: number) => 1 - Math.exp(-dt * rate);
        const inside = params.view === "inside", aspect = width / height;
        const card = cardSize();
        // A flat ring must close on itself, so its spacing snaps to a whole number of cards.
        const flat = params.rise * ((Math.PI * 2) / params.spacing) < card[1] * 0.9;
        const perTurn = Math.max(3, Math.round((Math.PI * 2) / params.spacing));
        const stepAngle = flat ? (Math.PI * 2) / perTurn : params.spacing;
        // Narrow stages step back so a whole card always fits.
        const fit = Math.max(1, 1.05 / Math.max(0.3, aspect));
        const camGoal = inside ? params.radius * 0.35 : params.radius + (params.view === "overview" || (wide && !inside) ? 5.2 : 2.7) * fit;
        cam += (camGoal - cam) * (frame.index < 2 ? 1 : k(4));

        // Motion. Dragging moves the front of the spiral exactly with the pointer.
        const before = phase;
        const frontW = inside ? params.radius + cam : cam - params.radius;
        const ux = ((params.radius * stepAngle * F) / Math.max(frontW, 0.2)) * 0.5, uy = ((params.rise * F) / Math.max(frontW, 0.2)) * 0.5;
        const pressed = pt.presses !== presses && presses >= 0 && !typed;
        presses = pt.presses; typed = false;
        if (pressed && pt.inside) { grabbed = true; travelled = 0; lastX = pt.x; lastY = pt.y; }
        const released = grabbed && !pt.down;
        if (params.drive === "scroll") {
          const r = host.getBoundingClientRect(), vh = window.innerHeight || 1;
          const target = ((vh - r.top) / (vh + r.height)) * works.length + step;
          phase += (target - phase) * k(6);
        }
        if (grabbed && pt.down) {
          const dx = (pt.x - lastX) * aspect, dy = pt.y - lastY;
          lastX = pt.x; lastY = pt.y;
          travelled += Math.hypot(dx, dy);
          if (travelled > 0.012 && open !== null) open = null;
          if (params.drive === "drag" && open === null) {
            const d = -(dx * ux + dy * uy) / Math.max(ux * ux + uy * uy, 1e-4);
            phase += d;
            if (dt > 0) velocity += (Math.max(-14, Math.min(14, d / dt)) - velocity) * 0.35;
          }
        } else if (params.drive !== "scroll") {
          if (Math.abs(step) > 0.001) { const s = step * k(7); phase += s; step -= s; velocity *= 1 - k(8); }
          else {
            const drift = open !== null || hover !== null ? 0 : params.speed * 0.3;
            velocity += (drift - velocity) * k(1.5);
            phase += velocity * dt;
          }
        }
        const speed = dt > 0 ? (phase - before) / dt : 0;
        flex += (Math.max(-1.6, Math.min(1.6, speed * 0.22)) * params.flex - flex) * k(7);
        tilt += ((inside ? 0 : 0.12 + (pt.inside ? (pt.y - 0.5) * -0.12 : 0)) - tilt) * k(3);
        roll += (params.lean + (pt.inside ? (pt.x - 0.5) * 0.06 : 0) - roll) * k(3);

        // Painter's order: farthest first; an opened card always last.
        const base = Math.round(phase), span = flat ? Math.floor(perTurn / 2) : HALF;
        const order: number[] = [];
        for (let i = -span; i <= span; i++) {
          if (flat && i === -span && perTurn % 2 === 0) continue;
          const c = place(base + i - phase, 0, 0, card, stepAngle);
          if (Math.abs(c.y) < 2.2 || c.w < 0.6) order.push(base + i);
        }
        const depth = new Map(order.map(i => [i, place(i - phase, 0, 0, card, stepAngle).w]));
        order.sort((a, b) => depth.get(b)! - depth.get(a)!);

        hover = pt.inside && !grabbed && open === null ? pick(order, pt.x * 2 - 1, pt.y * 2 - 1, card, stepAngle) : null;
        host.style.cursor = grabbed ? "grabbing" : hover !== null && params.focus ? "pointer" : params.drive === "drag" ? "grab" : "";
        if (released) {
          grabbed = false;
          if (travelled < 0.012) {
            if (open !== null) open = null;
            else { const hit = pick(order, pt.x * 2 - 1, pt.y * 2 - 1, card, stepAngle); if (hit !== null) select(hit); }
          }
        }
        focusT += ((open !== null ? 1 : 0) - focusT) * k(5.5);
        if (open === null && focusT < 0.002) { focusT = 0; shown = null; }
        if (shown !== null) {
          const at = order.indexOf(shown);
          if (at >= 0) order.splice(at, 1);
          order.push(shown);
        }

        for (const w of works) {
          const v = w.video?.el;
          if (!v || v.readyState < 2) continue;
          w.tex.upload(v);
          w.aspect = v.videoWidth / Math.max(1, v.videoHeight);
          w.ready = 1;
        }

        const bg = rgb(params.background);
        res[0] = width; res[1] = height;
        const pitch = Math.max(14, height / 46);
        shift[0] = phase * pitch * 0.6; shift[1] = phase * pitch * 0.25;
        ctx.output();
        backdrop.use().uniforms({ uRes: res, uShift: shift, uBg: bg, uGrid: params.grid, uPitch: pitch });
        gl.fullscreen();

        raw.enable(raw.BLEND);
        raw.blendFunc(raw.ONE, raw.ONE_MINUS_SRC_ALPHA);
        tiltV[0] = Math.cos(tilt); tiltV[1] = Math.sin(tilt);
        rollV[0] = Math.cos(roll); rollV[1] = Math.sin(roll);
        cardV[0] = card[0]; cardV[1] = card[1];
        // The distance at which an opened card fills most of the stage.
        const focusW = Math.max((card[1] * F) / 1.56, (card[0] * F) / (1.72 * aspect));
        const near = inside ? params.radius * 0.9 : cam - params.radius * 0.8, far = inside ? params.radius * 2.4 : cam + params.radius * 1.15;
        for (const idx of order) {
          const work = works[mod(idx, works.length)]!;
          const lift = (lifts.get(idx) ?? 0) + ((idx === hover ? 1 : 0) - (lifts.get(idx) ?? 0)) * k(10);
          if (lift > 0.002) lifts.set(idx, lift); else lifts.delete(idx);
          program.use().uniforms({
            uRel: idx - phase, uRadius: params.radius, uRise: params.rise, uStep: stepAngle, uAspect: aspect, uInside: inside ? 1 : 0,
            uCam: cam, uF: F, uFlex: flex, uTime: frame.time, uLift: lift, uFocus: idx === shown ? focusT : 0, uFocusW: focusW,
            uCard: cardV, uTilt: tiltV, uRoll: rollV, uTex: work.tex, uBg: bg, uCorner: params.corner, uFog: params.fog,
            uTexAspect: work.aspect, uReady: work.ready, uDim: focusT, uBlur: params.blur, uNear: near, uFar: far,
          });
          const turn = mod((idx - phase) * stepAngle + Math.PI, Math.PI * 2) - Math.PI;
          (turn > 0 !== inside ? rightFirst : leftFirst).draw();
        }
        raw.disable(raw.BLEND);
      },
      dispose() {
        disposed = true;
        release();
        button.remove();
        host.style.cursor = cursor;
        unfocus();
        host.removeEventListener("keydown", onKey);
      },
    };
  },
});
