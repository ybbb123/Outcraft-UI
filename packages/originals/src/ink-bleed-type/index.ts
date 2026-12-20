import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, type PingPong } from "@outcraft/gl";
import { makeCanvas } from "../_shared/canvas";

const schema = {
  text: p.text("Ink remembers\\nevery hand.", { label: "Text", group: "Type", maxLength: 80, description: "Use \\n for a line break." }),
  font: p.select("serif", ["serif", "sans", "script", "mono"] as const, { label: "Face", group: "Type" }),
  size: p.number(0.16, { min: 0.05, max: 0.4, step: 0.005, label: "Size", group: "Type", description: "Cap height as a share of the frame height." }),
  write: p.number(3.2, { min: 0.5, max: 10, step: 0.1, label: "Writing time", group: "Ink", description: "Seconds for the pen to lay down the whole text." }),
  bleed: p.number(0.35, { min: 0, max: 1.5, step: 0.01, label: "Bleed", group: "Ink", description: "How far wet ink travels along the paper fibres." }),
  dry: p.number(0.5, { min: 0.05, max: 2, step: 0.01, label: "Drying", group: "Ink" }),
  rings: p.number(0.7, { min: 0, max: 2, step: 0.01, label: "Edge darkening", group: "Ink", description: "Pigment pooling at the drying edge, like a coffee ring." }),
  brush: p.select("ink", ["ink", "water", "off"] as const, { label: "Cursor", group: "Ink", description: "ink: drag to write. water: drag to re-wet and push ink around." }),
  loop: p.boolean(true, { label: "New sheet", group: "Ink", description: "Start over on a fresh sheet after a pause." }),
  ink: p.color("#141a2e", { label: "Ink", group: "Look" }),
  paper: p.color("#f3eee4", { label: "Paper", group: "Look" }),
  grain: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Paper grain", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const SIM = `${HEADER}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uState, uMask;
uniform vec2 uTexel, uPointer, uPrev; uniform float uDt, uFront, uBleed, uDry, uRings, uAspect, uBrush, uBrushOn, uClear;
float fibre(vec2 uv) {
  // Long, thin paper fibres: stretched noise in two crossing directions.
  float a = snoise(vec3(uv * vec2(180.0, 22.0), 1.0)), b = snoise(vec3(uv * vec2(24.0, 170.0), 4.0));
  return clamp(0.55 + 0.45 * max(a, b), 0.15, 1.0);
}
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0); return length(pa - ba * h); }
void main() {
  if (uClear > 0.5) { o = vec4(0.0); return; }
  vec4 s = texture(uState, vUv);
  vec4 l = texture(uState, vUv - vec2(uTexel.x, 0.0)), r = texture(uState, vUv + vec2(uTexel.x, 0.0));
  vec4 d = texture(uState, vUv - vec2(0.0, uTexel.y)), u = texture(uState, vUv + vec2(0.0, uTexel.y));
  float f = fibre(vUv * vec2(uAspect, 1.0));
  // Water wicks into neighbours along the fibres; ink travels only where it is wet.
  float water = s.g + uBleed * f * 0.24 * ((l.g + r.g + d.g + u.g) * 0.25 - s.g);
  float ink = s.r + uBleed * f * 0.22 * min(1.0, s.g * 3.0) * ((l.r + r.r + d.r + u.r) * 0.25 - s.r);
  // The pen: the mask is laid down as the writing front sweeps across it.
  float m = texture(uMask, vUv).r;
  float laid = m * smoothstep(uFront, uFront - 0.02, texture(uMask, vUv).g);
  water += laid * uDt * 2.6;
  ink += laid * uDt * 2.2;
  // The cursor brush.
  vec2 asp = vec2(uAspect, 1.0);
  float b = exp(-pow(seg(vUv * asp, uPrev * asp, uPointer * asp) / 0.012, 2.0)) * uBrushOn;
  water += b * uDt * 9.0;
  ink += b * uDt * 6.0 * uBrush;
  // Drying deposits pigment, faster where the wet edge is steep (pooling at the rim).
  float grad = length(vec2(r.g - l.g, u.g - d.g));
  float evap = uDry * uDt * 0.35;
  float dep = ink * evap * (1.0 + uRings * grad * 24.0);
  ink = max(ink - dep, 0.0);
  water = max(water - evap * 0.7, 0.0);
  o = vec4(min(ink, 1.6), min(water, 1.5), s.b + dep, 1.0);
}`;

const RENDER = `${HEADER}${HASH}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uState; uniform vec2 uRes; uniform vec3 uInk, uPaper; uniform float uGrain, uTime;
void main() {
  vec4 s = texture(uState, vUv);
  vec2 q = vUv * vec2(uRes.x / uRes.y, 1.0);
  float tooth = snoise(vec3(q * 260.0, 0.0)) * 0.5 + snoise(vec3(q * 34.0, 2.0)) * 0.5;
  vec3 paper = uPaper * (1.0 - uGrain * 0.035 * (tooth + 0.5));
  // Granulation: pigment settles into the paper's tooth.
  float pig = s.b * (0.8 + 0.4 * smoothstep(-0.6, 0.6, -tooth)) + s.r * 0.55;
  pig = 1.0 - exp(-pig * 2.4);
  vec3 col = mix(paper, uInk, clamp(pig, 0.0, 1.0));
  col *= 1.0 - min(s.g, 1.0) * 0.06; // wet paper darkens slightly
  o = vec4(col + (hash12(vUv * uRes + uTime) - 0.5) / 255.0, 1.0);
}`;

const FACES: Record<Params["font"], string> = {
  serif: 'italic 600 {px}px "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
  sans: '600 {px}px var(--font-sans, "Helvetica Neue", Arial, sans-serif)',
  script: '400 {px}px "Snell Roundhand", "Brush Script MT", "Segoe Script", cursive',
  mono: '500 {px}px ui-monospace, "SF Mono", Menlo, monospace',
};

export const inkBleedType = defineOriginal({
  slug: "ink-bleed-type",
  name: "Ink Bleed Type",
  tagline: "Type written in wet ink that creeps along the paper fibres.",
  description:
    "Your headline is laid down by an invisible pen, then the ink does what ink does: it wicks along the fibres of the sheet, pools and darkens at the drying edge, and settles into the paper's tooth. Drag across the page to write, or switch the brush to water and push the wet ink around.",
  medium: "WebGL2 · water and pigment simulation · fibre-anisotropic wicking",
  version: "1.0.0",
  tags: {
    mood: ["organic", "editorial", "warm", "crafted"],
    capability: ["typography", "simulation", "shader"],
    interaction: ["drag", "touch", "ambient"],
    use: ["editorial hero", "stationery and print brands", "wedding and invitation", "poetry and publishing", "manifesto"],
  },
  cost: "medium",
  schema,
  presets: {
    letter: {},
    sumi: { font: "sans", text: "墨", size: 0.36, ink: "#0b0b0b", paper: "#efe9dc", bleed: 1.1, rings: 1.2, write: 2 },
    signature: { font: "script", text: "With love,\\nOutcraft", size: 0.15, write: 4.5, bleed: 0.4 },
    blueprint: { font: "mono", ink: "#f2f6ff", paper: "#163a8a", grain: 0.3, rings: 0.3, text: "SPEC 01\\nDRAFT" },
    "wet page": { bleed: 1.4, dry: 0.15, rings: 1.6, brush: "water" },
  },
  reducedMotion: "static",
  fallback: "#f3eee4",
  guidance: {
    summary: "A headline written in wet ink that bleeds along paper fibres; the cursor writes or re-wets.",
    use: ["Editorial and publishing heroes", "Craft, stationery and print brands", "Invitations and personal sites"],
    avoid: ["Long passages (it is for a few words)", "Interfaces that need crisp text for reading (render real text alongside)"],
    notes: ["Keep the text short: one to six words per line, up to three lines.", "The real headline should also exist in the DOM for accessibility; this is the visual.", "Reduced motion: the finished, dried text."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    if (!gl.caps.floatTargets) throw new Error("Ink Bleed Type requires float render targets");
    let params: Params = initial;
    const sim = gl.program(FULLSCREEN_VERTEX, SIM);
    const render = gl.program(FULLSCREEN_VERTEX, RENDER);
    const maskTex = gl.texture({ flipY: true });
    let state: PingPong | null = null;
    let width = 1, height = 1, sw = 1, sh = 1, clock = 0, clear = true, maskKey = "";
    const texel = new Float32Array(2), ptr = new Float32Array(2), prev = new Float32Array(2), res = new Float32Array(2);

    // Mask: R = text coverage, G = writing order (0 → 1 along the lines, left to right).
    function buildMask() {
      const key = `${params.text}|${params.font}|${params.size}|${sw}x${sh}`;
      if (key === maskKey) return;
      maskKey = key;
      const { canvas, ctx: c } = makeCanvas(sw, sh);
      const lines = params.text.split("\\n").join("\n").split("\n").slice(0, 4);
      let px = sh * params.size * 1.35;
      c.font = FACES[params.font].replace("{px}", String(px));
      const widest = Math.max(...lines.map(l => c.measureText(l).width), 1);
      if (widest > sw * 0.86) { px *= (sw * 0.86) / widest; c.font = FACES[params.font].replace("{px}", String(px)); }
      const lh = px * 1.12, top = sh / 2 - (lh * (lines.length - 1)) / 2;
      const order = c.createImageData(sw, sh);
      const text = makeCanvas(sw, sh);
      text.ctx.font = c.font; text.ctx.textAlign = "center"; text.ctx.textBaseline = "middle"; text.ctx.fillStyle = "#fff";
      lines.forEach((l, i) => text.ctx.fillText(l, sw / 2, top + i * lh));
      const cov = text.ctx.getImageData(0, 0, sw, sh).data;
      const widths = lines.map(l => text.ctx.measureText(l).width);
      const total = widths.reduce((a, b) => a + b, 0) || 1;
      for (let y = 0; y < sh; y++) {
        const li = Math.max(0, Math.min(lines.length - 1, Math.round((y - top) / lh)));
        const start = widths.slice(0, li).reduce((a, b) => a + b, 0);
        const x0 = sw / 2 - widths[li]! / 2;
        for (let x = 0; x < sw; x++) {
          const k = (y * sw + x) * 4;
          const along = Math.min(1, Math.max(0, (start + (x - x0)) / total));
          order.data[k] = cov[k]!; order.data[k + 1] = Math.round(along * 255); order.data[k + 2] = 0; order.data[k + 3] = 255;
        }
      }
      c.putImageData(order, 0, 0);
      maskTex.upload(canvas);
    }

    return {
      resize(w, h) {
        width = w; height = h;
        sw = Math.max(64, Math.round(w / 2)); sh = Math.max(64, Math.round(h / 2));
        if (!state) state = gl.pingPong(sw, sh, { float: true }); else state.resize(sw, sh);
        clear = true; clock = 0;
      },
      update(next, changed) {
        params = next;
        if (changed.some(k => k === "text" || k === "font" || k === "size")) { clear = true; clock = 0; }
      },
      frame(frame) {
        if (!state) return;
        buildMask();
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer;
        clock += dt;
        const settle = params.write + 6 / params.dry;
        if (params.loop && clock > settle + 2.5) { clear = true; clock = 0; }
        prev[0] = ptr[0]!; prev[1] = ptr[1]!;
        ptr[0] = pt.x; ptr[1] = pt.y;
        if (clear) { prev[0] = ptr[0]; prev[1] = ptr[1]; }
        texel[0] = 1 / sw; texel[1] = 1 / sh;
        const brushOn = params.brush !== "off" && pt.inside && (pt.down || params.brush === "water") && pt.idle < 0.2 ? 1 : 0;
        // Reduced motion: lay the whole text down and dry it in one go.
        const steps = ctx.reducedMotion ? 1 : 2;
        const front = ctx.reducedMotion ? 1.05 : Math.min(1.05, clock / params.write);
        for (let i = 0; i < steps; i++) {
          gl.pass(sim, state.write, {
            uState: state.read, uMask: maskTex, uTexel: texel, uPointer: ptr, uPrev: prev, uDt: ctx.reducedMotion ? 2 : dt / steps,
            uFront: front, uBleed: params.bleed, uDry: ctx.reducedMotion ? 4 : params.dry, uRings: params.rings, uAspect: width / height,
            uBrush: params.brush === "ink" ? 1 : 0, uBrushOn: brushOn, uClear: clear ? 1 : 0,
          }, sw, sh);
          state.swap();
          clear = false;
        }
        res[0] = width; res[1] = height;
        ctx.output();
        render.use().uniforms({ uState: state.read, uRes: res, uInk: rgb(params.ink), uPaper: rgb(params.paper), uGrain: params.grain, uTime: frame.time });
        gl.fullscreen();
      },
    };
  },
});
