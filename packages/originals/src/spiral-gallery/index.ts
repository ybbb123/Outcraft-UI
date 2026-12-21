import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { HEADER, type Geometry } from "@outcraft/gl";
import { makeCanvas } from "../_shared/canvas";
import { poster, type PosterKind } from "../_shared/posters";

const schema = {
  images: p.text("", { label: "Images", group: "Content", maxLength: 4000, description: "Comma-separated image URLs. Empty uses the built-in series of posters." }),
  count: p.number(16, { min: 6, max: 16, step: 1, label: "Works", group: "Content" }),
  drive: p.select("drag", ["drag", "scroll", "auto"] as const, { label: "Drive", group: "Motion", description: "drag: grab and fling (it also drifts). scroll: page scroll turns the spiral. auto: a slow, endless turn." }),
  speed: p.number(0.35, { min: 0, max: 2, step: 0.01, label: "Drift", group: "Motion" }),
  view: p.select("outside", ["outside", "inside"] as const, { label: "View", group: "Shape", description: "Look at the spiral, or stand inside it." }),
  radius: p.number(1.3, { min: 0.6, max: 2, step: 0.01, label: "Radius", group: "Shape" }),
  rise: p.number(0.26, { min: 0, max: 0.8, step: 0.01, label: "Rise", group: "Shape", description: "Vertical climb per work. 0 makes a flat ring." }),
  spacing: p.number(0.6, { min: 0.3, max: 1.2, step: 0.01, label: "Spacing", group: "Shape", description: "Angle between works, in radians." }),
  cardWidth: p.number(0.55, { min: 0.2, max: 1, step: 0.01, label: "Card width", group: "Shape" }),
  corner: p.number(0.04, { min: 0, max: 0.2, step: 0.005, label: "Corners", group: "Look" }),
  background: p.color("#0b0b0e", { label: "Background", group: "Look" }),
  fog: p.number(0.55, { min: 0, max: 1, step: 0.01, label: "Depth fade", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const SLOTS = 26, SEG = 24, COLS = 4, ROWS = 4, CELL_W = 480, CELL_H = 600;

const VERTEX = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in float aSlot;
uniform float uPhase, uRadius, uRise, uStep, uCardW, uCardH, uAspect, uInside, uCount, uTilt;
out vec2 vUv; out float vFacing; out float vDepth; flat out float vCell;
void main() {
  float idx = floor(uPhase) + aSlot;
  float rel = idx - uPhase;
  float a = rel * uStep + (aPos.x - 0.5) * uCardW;
  float y = rel * uRise + (aPos.y - 0.5) * uCardH;
  vec3 p = vec3(sin(a) * uRadius, y, cos(a) * uRadius);
  if (uInside > 0.5) p.z = -p.z;
  // Tilt the spiral toward the viewer, then place the camera.
  float c = cos(uTilt), s = sin(uTilt);
  p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  float cam = uInside > 0.5 ? 0.0 : uRadius + 2.6;
  float w = cam - p.z;
  float f = uInside > 0.5 ? 1.15 : 2.35;
  gl_Position = vec4(p.x * f / uAspect, p.y * f, 0.0, max(w, 0.05));
  vUv = vec2(aPos.x, 1.0 - aPos.y);
  vFacing = cos(rel * uStep);
  vDepth = w;
  vCell = mod(idx, uCount);
}`;

const FRAGMENT = `${HEADER}
in vec2 vUv; in float vFacing; in float vDepth; flat in float vCell; out vec4 o;
uniform sampler2D uAtlas; uniform float uCorner, uFog, uInside, uCardRatio; uniform vec3 uBg;
void main() {
  vec2 q = abs(vUv - 0.5) * 2.0;
  vec2 r = vec2(uCorner * 2.0 / uCardRatio, uCorner * 2.0);
  vec2 k = max(q - (1.0 - r), 0.0) / r;
  if (length(k) > 1.0) discard;
  vec2 cell = vec2(mod(vCell, ${COLS}.0), floor(vCell / ${COLS}.0));
  vec2 uv = (cell + vec2(gl_FrontFacing ? vUv.x : 1.0 - vUv.x, vUv.y)) / vec2(${COLS}.0, ${ROWS}.0);
  vec3 col = texture(uAtlas, uv).rgb;
  float facing = uInside > 0.5 ? 1.0 : vFacing;
  if (!gl_FrontFacing) col = mix(col, uBg, 0.82);
  col *= mix(0.32, 1.0, smoothstep(-0.6, 0.9, facing));
  float fog = uInside > 0.5 ? smoothstep(0.6, 3.5, vDepth) : smoothstep(2.2, 5.2, vDepth);
  col = mix(col, uBg, fog * uFog);
  o = vec4(col, 1.0);
}`;

const KINDS: PosterKind[] = ["art", "type", "art", "landscape", "art", "product", "art", "type", "art", "landscape", "art", "art", "type", "art", "landscape", "art"];
const WORDS = ["FORM", "NOISE", "LATE\\nLIGHT", "GRAIN"];

export const spiralGallery = defineOriginal({
  slug: "spiral-gallery",
  name: "Spiral Gallery",
  tagline: "Your work, curving through space on an endless spiral.",
  description:
    "Image cards bend along a helix and wind past the camera: drag to fling it with inertia, let page scroll turn it, or let it drift. Each card is a curved surface, not a flat plane; cards turning away dim and fog, and the spiral loops forever so any number of works keeps flowing. Stand outside it, or step inside.",
  medium: "WebGL2 · instanced curved surfaces · texture atlas · painter's sort",
  version: "1.0.0",
  tags: {
    mood: ["editorial", "cinematic", "elegant", "playful"],
    capability: ["3d", "image", "gallery"],
    interaction: ["drag", "scroll", "touch", "ambient"],
    use: ["portfolio", "gallery", "case studies", "product range", "lookbook"],
  },
  cost: "low",
  schema,
  presets: {
    helix: {},
    ring: { rise: 0, spacing: 0.42, radius: 1.5, cardWidth: 0.36 },
    tower: { rise: 0.48, spacing: 0.75, radius: 0.9, cardWidth: 0.62 },
    inside: { view: "inside", radius: 1.6, rise: 0.18, spacing: 0.5, cardWidth: 0.42 },
    paper: { background: "#f2f0ec", fog: 0.75 },
  },
  reducedMotion: "slow",
  fallback: "linear-gradient(90deg, #1a1a22 10%, #2a2a36 50%, #1a1a22 90%)",
  guidance: {
    summary: "A 3D spiral of curved image cards you can fling, scroll or let drift.",
    use: ["Portfolios and case-study indexes", "Lookbooks and product ranges", "Gallery heroes with 6–16 images"],
    avoid: ["Images that need to be read in detail (link each one to a page instead)", "More than 16 works (it repeats the set)"],
    notes: ["images: comma-separated URLs, CORS-enabled; portrait images around 4:5 fit best.", "drive: scroll turns the spiral with page scroll, so the section can sit in normal page flow.", "Keyboard: arrow keys step one work."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const raw = gl.gl;
    let params: Params = initial;
    const program = gl.program(VERTEX, FRAGMENT);
    const atlas = gl.texture({ mipmaps: true, flipY: false });
    const { canvas: atlasCanvas, ctx: actx } = makeCanvas(CELL_W * COLS, CELL_H * ROWS);

    // A curved strip: SEG columns, two triangles each.
    const verts: number[] = [];
    for (let i = 0; i < SEG; i++) {
      const x0 = i / SEG, x1 = (i + 1) / SEG;
      verts.push(x0, 0, x1, 0, x0, 1, x1, 0, x1, 1, x0, 1);
    }
    const order = new Float32Array(SLOTS);
    const geometry: Geometry = gl.geometry([
      { location: 0, data: new Float32Array(verts), size: 2 },
      { location: 1, data: order, size: 1, divisor: 1, dynamic: true },
    ], SEG * 6, raw.TRIANGLES);
    geometry.instances = SLOTS;

    let width = 1, height = 1, phase = 0, velocity = 0, dragging = false, lastX = 0, lastPresses = 0, built = "";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") { velocity += 2.2; e.preventDefault(); }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") { velocity -= 2.2; e.preventDefault(); }
    };
    ctx.element.addEventListener("keydown", onKey);

    function buildAtlas() {
      const key = `${params.images}|${params.count}`;
      if (key === built) return;
      built = key;
      const urls = params.images.split(",").map(s => s.trim()).filter(Boolean);
      for (let i = 0; i < COLS * ROWS; i++) {
        const x = (i % COLS) * CELL_W, y = Math.floor(i / COLS) * CELL_H;
        const kind = KINDS[i % KINDS.length]!;
        actx.drawImage(poster(kind, CELL_W, CELL_H, { seed: i, text: WORDS[i % WORDS.length] }), x, y);
      }
      atlas.upload(atlasCanvas);
      urls.slice(0, COLS * ROWS).forEach((url, i) => {
        ctx.loadImage(url).then(img => {
          if (built !== key) return;
          const x = (i % COLS) * CELL_W, y = Math.floor(i / COLS) * CELL_H;
          // object-fit: cover into the cell.
          const s = Math.max(CELL_W / img.naturalWidth, CELL_H / img.naturalHeight);
          const w = img.naturalWidth * s, h = img.naturalHeight * s;
          actx.save(); actx.beginPath(); actx.rect(x, y, CELL_W, CELL_H); actx.clip();
          actx.drawImage(img, x + (CELL_W - w) / 2, y + (CELL_H - h) / 2, w, h);
          actx.restore();
          atlas.upload(atlasCanvas);
        }).catch(() => {});
      });
    }
    buildAtlas();

    return {
      resize(w, h) { width = w; height = h; },
      update(next) { params = next; buildAtlas(); },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer;
        const count = params.images.trim() ? Math.min(COLS * ROWS, params.images.split(",").filter(s => s.trim()).length) : params.count;
        if (params.drive === "scroll") {
          const r = ctx.element.getBoundingClientRect(), vh = window.innerHeight || 1;
          const target = ((vh - r.top) / (vh + r.height)) * count * 1.2;
          phase += (target - phase) * (1 - Math.exp(-dt * 6));
        } else {
          if (pt.down && pt.inside) {
            if (!dragging || pt.presses !== lastPresses) { dragging = true; lastX = pt.x; lastPresses = pt.presses; }
            const dx = pt.x - lastX; lastX = pt.x;
            const v = dt > 0 ? (-dx * 6) / dt : 0;
            velocity += (v - velocity) * 0.5;
            phase += -dx * 6;
          } else {
            dragging = false;
            const drift = params.drive === "auto" || params.drive === "drag" ? params.speed * 0.25 : 0;
            velocity += (drift - velocity) * (1 - Math.exp(-dt * 1.4));
            phase += velocity * dt;
          }
        }
        // Painter's order: draw the slots farthest from the camera first.
        const base = Math.floor(phase), half = Math.floor(SLOTS / 2);
        const slots = Array.from({ length: SLOTS }, (_, k) => k - half);
        slots.sort((a, b) => Math.cos((base + a - phase) * params.spacing) - Math.cos((base + b - phase) * params.spacing));
        if (params.view === "inside") slots.reverse();
        for (let i = 0; i < SLOTS; i++) order[i] = slots[i]!;
        geometry.write(1, order);

        ctx.output();
        const bg = rgb(params.background);
        gl.clear(bg[0], bg[1], bg[2], 1);
        raw.disable(raw.CULL_FACE);
        program.use().uniforms({
          uPhase: phase, uRadius: params.radius, uRise: params.rise, uStep: params.spacing,
          uCardW: params.cardWidth, uCardH: params.cardWidth * params.radius * 1.25, uAspect: width / height,
          uInside: params.view === "inside" ? 1 : 0, uCount: count, uTilt: params.view === "inside" ? 0 : 0.18,
          uAtlas: atlas, uCorner: params.corner, uFog: params.fog, uBg: bg, uCardRatio: 0.8,
        });
        geometry.draw();
      },
      dispose() { ctx.element.removeEventListener("keydown", onKey); },
    };
  },
});
