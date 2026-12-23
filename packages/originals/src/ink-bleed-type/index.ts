import { defineOriginal, luminance, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, type PingPong } from "@outcraft/gl";
import { FONT_STACKS, makeCanvas } from "../_shared/canvas";

const schema = {
  text: p.text("Ink remembers\\nevery hand.", { label: "Text", group: "Type", maxLength: 80, description: "Use \\n for a line break." }),
  font: p.select("serif", ["serif", "sans", "script", "mono"] as const, { label: "Face", group: "Type" }),
  size: p.number(0.19, { min: 0.05, max: 0.6, step: 0.005, label: "Size", group: "Type", description: "Cap height as a share of the frame height." }),
  write: p.number(3.2, { min: 0.5, max: 10, step: 0.1, label: "Writing time", group: "Ink", description: "Seconds for the pen to lay down the whole text." }),
  bleed: p.number(0.5, { min: 0, max: 1.5, step: 0.01, label: "Bleed", group: "Ink", description: "How far wet ink travels along the paper fibres." }),
  dry: p.number(0.5, { min: 0.05, max: 2, step: 0.01, label: "Drying", group: "Ink" }),
  rings: p.number(0.7, { min: 0, max: 2, step: 0.01, label: "Edge darkening", group: "Ink", description: "Pigment pooling at the drying edge, like a coffee ring." }),
  brush: p.select("ink", ["ink", "water", "off"] as const, { label: "Cursor", group: "Ink", description: "ink: drag to write. water: drag to re-wet and push ink around." }),
  loop: p.boolean(true, { label: "New sheet", group: "Ink", description: "Start over on a fresh sheet after a pause." }),
  ink: p.color("#16235c", { label: "Ink", group: "Look" }),
  halo: p.color("#6f5be8", { label: "Undertone", group: "Look", description: "The lighter dye hiding in the ink. It runs further than the pigment and blooms around it." }),
  paper: p.color("#f3eee4", { label: "Paper", group: "Look" }),
  sheen: p.number(1, { min: 0, max: 2, step: 0.01, label: "Wet sheen", group: "Look" }),
  grain: p.number(0.8, { min: 0, max: 1.5, step: 0.01, label: "Paper grain", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

// State: r = pigment still in the water, g = water, b = pigment held by the paper, a = the lighter dye that runs ahead.
const SIM = `${HEADER}
in vec2 vUv; out vec4 o;
uniform sampler2D uState, uMask;
uniform vec2 uTexel, uPointer, uPrev; uniform float uDt, uFront, uLast, uBleed, uDry, uRings, uAspect, uBrush, uBrushOn, uClear, uFirst;
uniform sampler2D uSheet;
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0); return length(pa - ba * h); }
float written(float front, float order) { return smoothstep(order, order + 0.035, front); }
void main() {
  if (uClear > 0.5) { o = vec4(0.0); return; }
  vec4 s = texture(uState, vUv);
  float k = texture(uSheet, vUv).r, hold = 0.03 + 0.16 * (1.0 - k) / (0.35 + uBleed);
  float dw = 0.0, dp = 0.0, dh = 0.0, edge = 0.0;
  // Capillary flow: water leaves a spot only once it holds more than the fibres there can, and carries pigment along.
  for (int i = 0; i < 4; i++) {
    vec2 e = (i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1)) * uTexel;
    vec4 n = texture(uState, vUv + e);
    float kn = texture(uSheet, vUv + e).r, hn = 0.03 + 0.16 * (1.0 - kn) / (0.35 + uBleed), c = min(k, kn);
    float into = max(n.g - hn, 0.0), out_ = max(s.g - hold, 0.0), flow = (into - out_) * 0.235 * c;
    dw += flow;
    vec4 src = flow > 0.0 ? n : s; float carry = flow / max(src.g, 0.02);
    dp += src.r * carry * 0.7; dh += src.a * carry;
    edge += abs(n.g - s.g);
  }
  float water = s.g + dw, ink = s.r + dp, dye = s.a + dh, fixed_ = s.b;
  if (uFirst > 0.5) {
    vec2 m = texture(uMask, vUv).rg;
    float laid = m.r * max(written(uFront, m.g) - written(uLast, m.g), 0.0);
    water += laid * (0.6 + 2.6 * uBleed); ink += laid * 0.95; dye += laid * 1.1; fixed_ += laid * 0.34;
    vec2 S = vec2(uAspect, 1.0); float d = seg(vUv * S, uPrev * S, uPointer * S);
    float b = smoothstep(0.011, 0.005, d) * uBrushOn, wet = exp(-pow(d / 0.022, 2.0)) * uBrushOn * (1.0 - uBrush);
    water += b * 0.35 * uBrush + wet * 0.12; ink += b * 0.30 * uBrush; dye += b * 0.2 * uBrush; fixed_ += b * 0.25 * uBrush;
    // Clean water lifts some of what had dried.
    float lift = wet * 0.10 * fixed_; ink += lift; dye += lift * 0.5; fixed_ -= lift;
  }
  float evap = uDry * uDt, dry = smoothstep(0.10, 0.0, water);
  // Pigment settles as the water goes, and most of all where the wet edge stands still.
  float dep = max(ink, 0.0) * clamp(evap * (0.12 + 7.0 * dry + uRings * edge * 9.0), 0.0, 1.0);
  o = vec4(max(ink - dep, 0.0), clamp(water - evap * 0.09, 0.0, 4.0), min(fixed_ + dep, 2.4), max(dye, 0.0));
}`;

// The sheet is made once per size, then only read.
const SHEET = `${HEADER}${NOISE}
in vec2 vUv; out vec4 o; uniform float uAspect;
// How readily each spot of the sheet drinks: long fibres in crossing directions, over a cloudy pulp.
float drink(vec2 uv) {
  vec2 q = uv * vec2(uAspect, 1.0); q += 0.006 * vec2(snoise(vec3(q * 9.0, 3.0)), snoise(vec3(q * 9.0, 8.0)));
  float a = 1.0 - abs(snoise(vec3(q * vec2(96.0, 15.0), 1.0))), b = 1.0 - abs(snoise(vec3((q.x + q.y) * 15.0, (q.x - q.y) * 88.0, 4.0))), c = 1.0 - abs(snoise(vec3((q.x * 0.5 - q.y) * 90.0, (q.x + q.y * 0.5) * 14.0, 6.0)));
  float web = pow(max(a, max(b, c)), 7.0);
  return clamp(0.10 + 0.95 * web + 0.22 * snoise(vec3(q * 16.0, 2.0)), 0.03, 1.0);
}
void main() { o = vec4(drink(vUv)); }`;

const RENDER = `${HEADER}${HASH}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uState; uniform vec2 uRes, uTexel; uniform vec3 uInk, uHalo, uPaper; uniform float uGrain, uSheen, uLight;
float sheet(vec2 q) {
  float a = 1.0 - abs(snoise(vec3(q * vec2(96.0, 15.0), 1.0))), b = 1.0 - abs(snoise(vec3((q.x + q.y) * 15.0, (q.x - q.y) * 88.0, 4.0)));
  return max(pow(a, 9.0), pow(b, 9.0)) * 0.5 + snoise(vec3(q * 210.0, 0.0)) * 0.34 + snoise(vec3(q * 38.0, 2.0)) * 0.3;
}
void main() {
  vec4 s = texture(uState, vUv);
  vec2 q = vUv * vec2(uRes.x / uRes.y, 1.0);
  float e = 1.1 / uRes.y, h = sheet(q); vec2 slope = vec2(sheet(q + vec2(e, 0.0)) - h, sheet(q + vec2(0.0, e)) - h);
  // Paper under a raking lamp: tooth, and a slow fall-off across the desk.
  float relief = 1.0 + dot(slope, vec2(0.6, -0.8)) * uGrain * 0.16 + (h - 0.2) * uGrain * 0.022;
  vec3 paper = uPaper * relief * (1.03 - 0.11 * length(vUv - vec2(0.3, 0.75)));
  float body = (s.b + s.r * 0.75) * (1.0 + (0.25 - h) * 0.22 * uGrain), halo = s.a * (1.0 + (0.2 - h) * 0.2 * uGrain);
  // Ink is a filter on the paper, not a coat of paint; pale inks on dark stock are opaque instead.
  vec3 k = -log(clamp(uInk, 0.012, 0.98)), kh = -log(clamp(uHalo, 0.03, 0.985));
  vec3 col = paper * exp(-k * body * 1.05 - kh * halo * 0.9);
  if (uLight > 0.5) col = mix(mix(paper, uHalo, 1.0 - exp(-halo * 1.1)), uInk * mix(1.0, relief, 0.5), 1.0 - exp(-body * 2.4));
  // Still wet: the sheet darkens and the ink stands proud, catching the window.
  float w = s.g, wx = texture(uState, vUv + vec2(uTexel.x * 1.5, 0.0)).g - texture(uState, vUv - vec2(uTexel.x * 1.5, 0.0)).g, wy = texture(uState, vUv + vec2(0.0, uTexel.y * 1.5)).g - texture(uState, vUv - vec2(0.0, uTexel.y * 1.5)).g;
  vec3 n = normalize(vec3(-vec2(wx, wy) * 2.4 - slope * 0.25, 1.0));
  float wet = smoothstep(0.12, 0.5, w);
  col *= 1.0 - smoothstep(0.0, 0.3, w) * 0.07;
  col += pow(max(dot(n, normalize(vec3(-0.42, 0.62, 1.15))), 0.0), 46.0) * wet * uSheen * 0.42;
  o = vec4(col + (hash12(vUv * uRes) - 0.5) / 255.0, 1.0);
}`;

const FACES: Record<Params["font"], string> = {
  serif: 'italic 600 {px}px "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
  sans: `700 {px}px ${FONT_STACKS.sans}`,
  script: '400 {px}px "Snell Roundhand", "Brush Script MT", "Segoe Script", cursive',
  mono: '500 {px}px ui-monospace, "SF Mono", Menlo, monospace',
};

export const inkBleedType = defineOriginal({
  slug: "ink-bleed-type",
  name: "Ink Bleed Type",
  tagline: "Your words in wet ink. It wicks into the fibres and blooms.",
  description:
    "A pen you never see writes your headline stroke by stroke. Then the ink does what ink does: it creeps out along the fibres in fine feathers, its hidden undertone runs ahead and blooms, pigment gathers at the drying edge, and the wet shine slowly goes. Drag to write on the sheet yourself, or switch to clean water and lift what has dried.",
  medium: "WebGL2 · capillary flow through a fibre map · two-dye chromatography · wet sheen",
  version: "2.0.0",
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
    sumi: { font: "sans", text: "墨", size: 0.5, ink: "#0d0d0f", halo: "#6d7480", paper: "#f1ebde", bleed: 1.1, rings: 1.2, write: 2.4 },
    signature: { font: "script", text: "With love,\\nOutcraft", size: 0.2, write: 4.5, bleed: 0.3, ink: "#0f2a5c", halo: "#3f8fe0" },
    vermilion: { text: "Red letter\\nday.", ink: "#b3161b", halo: "#ff9a3d", paper: "#f7f1e6", bleed: 0.7 },
    blueprint: { font: "mono", ink: "#f2f6ff", halo: "#7fb0ff", paper: "#163a8a", grain: 0.5, rings: 0.3, bleed: 0.35, text: "SPEC 01\\nDRAFT" },
    "wet page": { bleed: 1.4, dry: 0.2, rings: 1.6, brush: "water", halo: "#1fa39a" },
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
    const render = gl.program(FULLSCREEN_VERTEX, RENDER), pulp = gl.program(FULLSCREEN_VERTEX, SHEET), sheet = gl.target(4, 4);
    const maskTex = gl.texture({ flipY: true });
    let state: PingPong | null = null;
    let width = 1, height = 1, sw = 1, sh = 1, clock = 0, clear = true, maskKey = "", front = 0, settled = false;
    const texel = new Float32Array(2), ptr = new Float32Array(2), prev = new Float32Array(2), res = new Float32Array(2);

    // Mask: R = text coverage, G = when the pen gets there. The pen enters each letter at its top left and
    // travels through the strokes, so the order is the distance walked inside the letter, not a wipe across it.
    function buildMask() {
      const key = `${params.text}|${params.font}|${params.size}|${sw}x${sh}`;
      if (key === maskKey) return;
      maskKey = key;
      const { canvas, ctx: c } = makeCanvas(sw, sh), face = (px: number) => FACES[params.font].replace("{px}", String(px));
      const lines = params.text.split("\\n").join("\n").split("\n").slice(0, 4);
      let px = sh * params.size * 1.35;
      c.font = face(px);
      const widest = Math.max(...lines.map(l => c.measureText(l).width), 1);
      if (widest > sw * 0.86) { px *= (sw * 0.86) / widest; c.font = face(px); }
      const lh = px * 1.12, top = sh / 2 - (lh * (lines.length - 1)) / 2;
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff";
      lines.forEach((l, i) => c.fillText(l, sw / 2, top + i * lh));
      const image = c.getImageData(0, 0, sw, sh), px8 = image.data, count = sw * sh;
      const dist = new Int32Array(count).fill(-1), queue = new Int32Array(count);
      interface Letter { line: number; x: number; far: number; from: number; to: number }
      const letters: Letter[] = [];
      let tail = 0;
      // Scan by line, then left to right, so letters are found in reading order.
      for (let i = 0; i < lines.length; i++) {
        const y0 = Math.max(0, Math.round(top + (i - 0.5) * lh)), y1 = Math.min(sh, Math.round(top + (i + 0.5) * lh));
        for (let x = 0; x < sw; x++) for (let y = y0; y < y1; y++) {
          const start = y * sw + x;
          if (dist[start] !== -1 || px8[start * 4 + 3]! < 40) continue;
          const from = tail; let head = tail;
          queue[tail++] = start; dist[start] = 0;
          while (head < tail) {
            const at = queue[head++]!, d = dist[at]! + 1, ax = at % sw;
            for (let q = 0; q < 4; q++) {
              if ((q === 0 && ax === sw - 1) || (q === 1 && ax === 0)) continue;
              const b = at + (q === 0 ? 1 : q === 1 ? -1 : q === 2 ? sw : -sw);
              if (b < 0 || b >= count || dist[b] !== -1 || px8[b * 4 + 3]! < 8) continue;
              dist[b] = d; queue[tail++] = b;
            }
          }
          letters.push({ line: i, x, far: Math.max(1, dist[queue[tail - 1]!]!), from, to: tail });
        }
      }
      const total = letters.reduce((a, l) => a + l.far, 0) || 1;
      let walked = 0;
      for (let i = 0; i < count; i++) { px8[i * 4] = px8[i * 4 + 3]!; px8[i * 4 + 1] = 255; px8[i * 4 + 2] = 0; px8[i * 4 + 3] = 255; }
      for (const l of letters) {
        for (let i = l.from; i < l.to; i++) { const at = queue[i]!; px8[at * 4 + 1] = Math.round(((walked + dist[at]!) / total) * 250); }
        walked += l.far;
      }
      c.putImageData(image, 0, 0);
      maskTex.upload(canvas);
    }

    return {
      resize(w, h) {
        // The frame governor nudges the size; a written sheet must survive that.
        const same = state && Math.abs(w / h - width / height) < 0.01 && w / width < 2 && width / w < 2;
        width = w; height = h;
        if (same) return;
        const k = Math.min(1, { low: 640, medium: 1000, high: 1440 }[ctx.quality] / Math.max(w, h));
        sw = Math.max(64, Math.round(w * k)); sh = Math.max(64, Math.round(h * k));
        if (!state) state = gl.pingPong(sw, sh, { float: true }); else state.resize(sw, sh);
        sheet.resize(sw, sh); gl.pass(pulp, sheet, { uAspect: w / h }, sw, sh);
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
        const settle = params.write + 5 / Math.max(0.2, params.dry);
        if (params.loop && !ctx.reducedMotion && clock > settle + 3) { clear = true; clock = 0; }
        prev[0] = ptr[0]!; prev[1] = ptr[1]!;
        ptr[0] = pt.x; ptr[1] = pt.y;
        if (clear) { prev[0] = ptr[0]; prev[1] = ptr[1]; }
        texel[0] = 1 / sw; texel[1] = 1 / sh;
        const brushOn = params.brush !== "off" && pt.inside && (pt.down || params.brush === "water") && pt.idle < 0.2 ? 1 : 0;
        if (clear) { gl.pass(sim, state.write, { uState: state.read, uMask: maskTex, uClear: 1 }, sw, sh); state.swap(); clear = false; front = 0; settled = false; }
        // Several small steps a frame: the wet front has to be able to travel. Reduced motion settles the whole sheet at once.
        const still = ctx.reducedMotion, steps = still ? (settled ? 0 : 160) : ctx.quality === "low" ? 3 : 7, last = front;
        front = still ? 1.1 : Math.min(1.1, (clock / params.write) * 1.05); settled = true;
        if (dt > 0 || still) for (let i = 0; i < steps; i++) {
          gl.pass(sim, state.write, {
            uState: state.read, uMask: maskTex, uSheet: sheet, uTexel: texel, uPointer: ptr, uPrev: prev, uDt: (still ? 6 : dt) / Math.max(1, steps),
            uFront: front, uLast: last, uBleed: params.bleed, uDry: params.dry, uRings: params.rings, uAspect: width / height,
            uBrush: params.brush === "ink" ? 1 : 0, uBrushOn: brushOn, uClear: 0, uFirst: i === 0 ? 1 : 0,
          }, sw, sh);
          state.swap();
        }
        res[0] = width; res[1] = height;
        ctx.output();
        render.use().uniforms({ uState: state.read, uTexel: texel, uRes: res, uInk: rgb(params.ink), uHalo: rgb(params.halo), uPaper: rgb(params.paper), uGrain: params.grain, uSheen: params.sheen, uLight: luminance(params.ink) > luminance(params.paper) ? 1 : 0 });
        gl.fullscreen();
      },
    };
  },
});
