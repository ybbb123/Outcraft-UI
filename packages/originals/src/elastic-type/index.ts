import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { HEADER, type Geometry, type Texture } from "@outcraft/gl";
import { FONT_STACKS, fitFont, makeCanvas, splitLines, type FontKey } from "../_shared/canvas";

const schema = {
  text: p.text("ELASTIC", { label: "Text", group: "Type", maxLength: 80, description: "Phrases separated by “/” cycle on an interval. Use \\n for line breaks." }),
  font: p.select("sans", ["sans", "serif", "mono"] as const, { label: "Font", group: "Type" }),
  weight: p.number(800, { min: 300, max: 900, step: 100, label: "Weight", group: "Type" }),
  style: p.select("rubber", ["rubber", "solid", "outline", "stripes"] as const, { label: "Style", group: "Type", description: "rubber: thick, glossy letters that stretch and catch the light. The others are flat." }),
  interval: p.number(3.5, { min: 1, max: 12, step: 0.1, unit: "s", label: "Phrase interval", group: "Type" }),
  ink: p.color("#ff4b1f", { label: "Ink", group: "Look" }),
  background: p.color("#f4e9dc", { label: "Background", group: "Look" }),
  transparent: p.boolean(false, { label: "Transparent", group: "Look" }),
  gloss: p.number(0.8, { min: 0, max: 2, step: 0.01, label: "Gloss", group: "Look", description: "Shine on rubber letters." }),
  aberration: p.number(0.6, { min: 0, max: 2, step: 0.01, label: "Chromatic split", group: "Look", description: "Colour fringing proportional to how fast the type is moving." }),
  stiffness: p.number(0.3, { min: 0.05, max: 1, step: 0.01, label: "Stiffness", group: "Physics" }),
  wobble: p.number(0.72, { min: 0, max: 1, step: 0.01, label: "Wobble", group: "Physics", description: "Lower damping → longer, jellier oscillation." }),
  radius: p.number(0.28, { min: 0.05, max: 0.6, step: 0.01, label: "Cursor radius", group: "Physics" }),
  force: p.number(1.6, { min: 0, max: 3, step: 0.01, label: "Cursor force", group: "Physics" }),
  wave: p.number(0.15, { min: 0, max: 1, step: 0.01, label: "Idle wave", group: "Physics" }),
};
type Params = ParamsOf<typeof schema>;

const VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec2 position;
layout(location = 1) in vec2 uv;
layout(location = 2) in vec2 velocity;
out vec2 vUv; out vec2 vVel; out vec2 vP;
void main() { vUv = uv; vP = position; vVel = velocity; gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAGMENT = `${HEADER}
in vec2 vUv; in vec2 vVel; in vec2 vP; out vec4 o;
uniform sampler2D uA, uB;
uniform float uMix, uAberration, uTransparent, uStyle, uTime, uGloss, uAspect, uBody;
uniform vec3 uInk, uBg;
float glyph(vec2 uv) { return mix(texture(uA, uv).a, texture(uB, uv).a, uMix); }
float soft(vec2 uv, float lod) { return mix(textureLod(uA, uv, lod).a, textureLod(uB, uv, lod).a, uMix); }
// Mip levels read through a ring of taps: a smooth blur of the letters for the price of a few samples.
float wide(vec2 uv, float r, float lod) {
  float s = soft(uv, lod) * 2.0;
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854 + 0.3; s += soft(uv + vec2(cos(a) / uAspect, sin(a)) * r, lod); }
  return s / 10.0;
}
float height(vec2 uv) { return wide(uv, uBody * 0.045, uBody * 14.0) * 0.45 + wide(uv, uBody * 0.12, uBody * 14.0 + 1.0) * 0.55; }
void rubber() {
  float a = glyph(vUv), e = uBody * 0.05;
  // Stretch is how much the sheet has grown here; pulled rubber thins, pales and flattens.
  mat2 J = mat2(dFdx(vUv), dFdy(vUv)), P = mat2(dFdx(vP), dFdy(vP));
  float area = abs(determinant(P)) / max(abs(determinant(J)), 1e-9) * 0.25, pull = clamp(area - 1.0, -0.6, 1.5);
  vec2 g = vec2(height(vUv + vec2(e / uAspect, 0.0)) - height(vUv - vec2(e / uAspect, 0.0)), -(height(vUv + vec2(0.0, e)) - height(vUv - vec2(0.0, e))));
  vec3 n = normalize(vec3(-g * (2.4 - pull * 0.8) - vVel * vec2(0.05, 0.05), 1.0)), l = normalize(vec3(-0.4, 0.75, 0.7)), hv = normalize(l + vec3(0.0, 0.0, 1.0));
  float lit = max(dot(n, l), 0.0) / l.z, h = height(vUv);
  vec3 base = uInk * (1.0 + clamp(pull, -0.3, 0.8) * 0.3);
  vec3 col = base * (0.42 + 0.58 * lit) + base * base * smoothstep(0.9, 0.4, h) * 0.18;
  float spec = pow(max(dot(n, hv), 0.0), 90.0), sheen = pow(1.0 - n.z, 1.4);
  // A long softbox overhead gives the shine an edge.
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n); float box = smoothstep(0.30, 0.42, r.y) * smoothstep(0.92, 0.74, r.y) * smoothstep(0.75, 0.45, abs(r.x));
  col += (spec * 0.55 + box * 0.34 + sheen * 0.10) * uGloss;
  vec2 drop = vec2(-0.22 / uAspect, -0.42) * uBody;
  float sh = wide(vUv + drop, uBody * 0.20, uBody * 14.0 + 1.6) * 0.62 + wide(vUv + drop * 0.35, uBody * 0.06, uBody * 14.0) * 0.3;
  vec3 shade = mix(uBg * 0.42, uInk * 0.5, 0.3), bg = mix(uBg, shade, clamp(sh, 0.0, 1.0) * 0.72);
  o = uTransparent > 0.5 ? vec4(mix(shade * sh * 0.5, col, a), mix(sh * 0.5, 1.0, a)) : vec4(mix(bg, col, a), 1.0);
}
void main() {
  if (uStyle > 2.5) { rubber(); return; }
  vec2 shift = vVel * uAberration * 0.012;
  vec3 a = vec3(glyph(vUv + shift), glyph(vUv), glyph(vUv - shift));
  if (uStyle > 1.5) {
    float stripe = smoothstep(0.35, 0.65, abs(fract((vUv.y + vUv.x * 0.2) * 70.0 - uTime * 0.6) * 2.0 - 1.0));
    a *= mix(0.25, 1.0, stripe);
  }
  vec3 col = mix(uBg, uInk, a);
  // Colour the fringe: where channels disagree, saturate toward cyan/magenta.
  float split = abs(a.r - a.b);
  col += vec3(-0.15, 0.05, 0.25) * (a.r - a.b) * min(1.0, split * 2.0);
  float alpha = 1.0;
  if (uTransparent > 0.5) { alpha = max(a.r, max(a.g, a.b)); col = mix(uInk, col, 1.0 - alpha) * alpha; }
  o = vec4(col, alpha);
}`;

const STYLES = { solid: 0, outline: 1, stripes: 2, rubber: 3 } as const;

export const elasticType = defineOriginal({
  slug: "elastic-type",
  name: "Elastic Type",
  tagline: "Typography with mass, momentum and a sense of humour.",
  description:
    "Words cast in thick, glossy rubber on a spring-mass membrane, lit from above and throwing a soft shadow. Each vertex is pulled home by a spring, coupled to its neighbours and pushed by the cursor, so letters bulge, ripple and wobble back. Velocity drives a chromatic split, and phrases swap with a shockwave.",
  medium: "WebGL2 · spring-mass membrane · relief-lit rubber type",
  version: "2.0.0",
  tags: {
    mood: ["playful", "bold", "kinetic", "editorial", "experimental"],
    capability: ["physics", "typography", "mesh", "shader"],
    interaction: ["cursor", "drag", "touch", "click"],
    use: ["hero headline", "brand wordmark", "poster", "event page", "404 page"],
  },
  cost: "low",
  schema,
  presets: {
    rubber: {},
    liquorice: { ink: "#17151a", background: "#e9e4ff", gloss: 1.4, text: "STRETCH" },
    bubblegum: { stiffness: 0.25, wobble: 0.9, force: 1.6, text: "JELLY", ink: "#ff5fa8", background: "#ffe3ee", gloss: 1.1 },
    poster: { style: "solid", ink: "#101010", background: "#f3f1ec" },
    midnight: { style: "solid", ink: "#f4f4f4", background: "#0a0a0b", aberration: 1.1 },
    cobalt: { ink: "#ffffff", background: "#315bff", style: "stripes", text: "MAKE IT\\nMOVE" },
    serif: { style: "solid", font: "serif", weight: 400, text: "Softly / Sincerely / Yours", ink: "#2a1d14", background: "#efe6d8", wobble: 0.8 },
    outline: { style: "outline", text: "OUTLINE", ink: "#111111", background: "#ffffff" },
  },
  reducedMotion: "static",
  fallback: "#f4e9dc",
  guidance: {
    summary: "Spring-mass typography that bulges, ripples and wobbles under the cursor.",
    use: ["Bold one-word hero headlines and wordmarks", "Playful brands, events and posters", "Rotating taglines with a satisfying swap"],
    avoid: ["Body copy or long sentences", "Serious or regulated contexts where playfulness undercuts trust"],
    notes: [
      "The canvas is decorative. Render the same words as a real heading (visually hidden or as the label prop).",
      "CPU cost is tiny (≈6k vertices); safe for several instances, including on mobile.",
      "Short, heavy words (≤ 8 characters per line) look best.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const program = gl.program(VERTEX, FRAGMENT);
    const texA: Texture = gl.texture({ flipY: false, mipmaps: true });
    const texB: Texture = gl.texture({ flipY: false, mipmaps: true });
    let front = texA, back = texB, mix = 1;
    let geometry: Geometry | null = null;
    let cols = 0, rows = 0, n = 0;
    let rest = new Float32Array(0), pos = new Float32Array(0), vel = new Float32Array(0), vAttr = new Float32Array(0), scratch = new Float32Array(0);
    let width = 1, height = 1, phrase = 0, clock = 0, lastPresses = 0, dirty = true;
    let prevX = 0.5, prevY = 0.5, body = 0.3;

    function phrases() { return params.text.split("/").map(s => s.trim()).filter(Boolean); }

    function build() {
      const aspect = width / height;
      cols = Math.round(Math.min(120, Math.max(40, 80 * Math.sqrt(aspect))));
      rows = Math.max(20, Math.round(cols / aspect));
      n = (cols + 1) * (rows + 1);
      rest = new Float32Array(n * 2); pos = new Float32Array(n * 2); vel = new Float32Array(n * 2);
      vAttr = new Float32Array(n * 2); scratch = new Float32Array(n * 2);
      const uv = new Float32Array(n * 2);
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
        const k = j * (cols + 1) + i;
        const u = i / cols, v = j / rows;
        rest[k * 2] = pos[k * 2] = u * 2 - 1;
        rest[k * 2 + 1] = pos[k * 2 + 1] = 1 - v * 2;
        uv[k * 2] = u; uv[k * 2 + 1] = v;
      }
      const indices = new Uint32Array(cols * rows * 6);
      let t = 0;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
        indices[t++] = a; indices[t++] = c; indices[t++] = b;
        indices[t++] = b; indices[t++] = c; indices[t++] = d;
      }
      geometry?.dispose();
      geometry = gl.geometry([
        { location: 0, data: pos, size: 2, dynamic: true },
        { location: 1, data: uv, size: 2 },
        { location: 2, data: vAttr, size: 2, dynamic: true },
      ], indices.length, gl.gl.TRIANGLES, indices);
    }

    function paint(target: Texture, text: string) {
      const scale = Math.min(1, 2048 / Math.max(width, height));
      const w = Math.round(width * scale), h = Math.round(height * scale);
      const { canvas, ctx: c } = makeCanvas(w, h);
      const lines = splitLines(text);
      const family = FONT_STACKS[params.font as FontKey];
      const size = fitFont(c, lines, family, params.weight, w * 0.84, h * 0.78, 0.92);
      c.font = `${params.weight} ${size}px ${family}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      const lh = size * 0.92;
      lines.forEach((line, i) => {
        const y = h / 2 + (i - (lines.length - 1) / 2) * lh + size * 0.04;
        if (params.style === "outline") {
          c.lineWidth = Math.max(3, size * 0.06);
          c.strokeStyle = "#fff";
          c.lineJoin = "round";
          c.strokeText(line, w / 2, y);
          // Keep only the outside of the stroke, so overlapping strokes in the font never show.
          c.globalCompositeOperation = "destination-out"; c.fillText(line, w / 2, y); c.globalCompositeOperation = "source-over";
        } else {
          c.fillStyle = "#fff";
          c.fillText(line, w / 2, y);
        }
      });
      body = size / h;
      target.upload(canvas);
    }

    function repaint(swap: boolean) {
      dirty = false;
      const list = phrases();
      const text = list.length ? list[phrase % list.length]! : " ";
      if (swap) {
        const t = front; front = back; back = t;
        paint(back, text);
        mix = 0;
        shock(0.5, 0.5, 0.9);
      } else {
        paint(back, text);
        paint(front, text);
        mix = 1;
      }
    }

    function shock(x: number, y: number, strength: number) {
      const aspect = width / height;
      const cx = x * 2 - 1, cy = y * 2 - 1;
      for (let k = 0; k < n; k++) {
        const dx = (rest[k * 2]! - cx) * aspect, dy = rest[k * 2 + 1]! - cy;
        const d = Math.hypot(dx, dy) + 1e-4;
        const f = strength * Math.exp(-d * 3.2) * 0.9;
        vel[k * 2] = vel[k * 2]! + (dx / d) * f / aspect;
        vel[k * 2 + 1] = vel[k * 2 + 1]! + (dy / d) * f;
      }
    }

    /**
     * Rubber stiffens as it stretches. Neighbouring points may not move apart by more than a share of the
     * distance between them, so however hard the cursor hits, the sheet can never fold through itself.
     */
    function limitStrain(aspect: number, dt: number) {
      const row = cols + 1, limit = 0.62 * (2 / rows), inv = 1 / Math.max(dt, 1 / 240);
      const pull = (a: number, b: number) => {
        const ax = a * 2, bx = b * 2;
        const dx = (pos[bx]! - rest[bx]! - pos[ax]! + rest[ax]!) * aspect, dy = pos[bx + 1]! - rest[bx + 1]! - pos[ax + 1]! + rest[ax + 1]!;
        const d = Math.hypot(dx, dy);
        if (d <= limit) return;
        const f = 0.5 * (1 - limit / d), cx = (dx * f) / aspect, cy = dy * f;
        pos[ax] = pos[ax]! + cx; pos[ax + 1] = pos[ax + 1]! + cy; pos[bx] = pos[bx]! - cx; pos[bx + 1] = pos[bx + 1]! - cy;
        vel[ax] = vel[ax]! + cx * inv; vel[ax + 1] = vel[ax + 1]! + cy * inv; vel[bx] = vel[bx]! - cx * inv; vel[bx + 1] = vel[bx + 1]! - cy * inv;
      };
      for (let it = 0; it < 4; it++) {
        // Alternate the sweep direction so a hard hit spreads evenly.
        for (let q = 0; q < n; q++) {
          const k = it % 2 ? n - 1 - q : q;
          if (k % row < cols) pull(k, k + 1);
          if (k + row < n) pull(k, k + row);
        }
      }
    }

    function simulate(dt: number, time: number, ptr: { x: number; y: number; vx: number; vy: number; down: boolean; inside: boolean; idle: number }) {
      const aspect = width / height;
      const k = 40 + params.stiffness * 260;
      const damping = 2 + (1 - params.wobble) * 22;
      const coupling = 150;
      const r = params.radius;
      const px = ptr.x * 2 - 1, py = ptr.y * 2 - 1;
      const dragX = (ptr.x - prevX) * 2, dragY = (ptr.y - prevY) * 2;
      prevX = ptr.x; prevY = ptr.y;
      const hovering = ptr.inside && ptr.idle < 0.6;
      const speed = Math.min(4, Math.hypot(ptr.vx, ptr.vy));
      const steps = 2, h = dt / steps;
      for (let s = 0; s < steps; s++) {
        // Neighbour average (membrane coupling) into scratch.
        for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
          const idx = j * (cols + 1) + i;
          let ax = 0, ay = 0, c = 0;
          if (i > 0) { ax += pos[(idx - 1) * 2]! - rest[(idx - 1) * 2]!; ay += pos[(idx - 1) * 2 + 1]! - rest[(idx - 1) * 2 + 1]!; c++; }
          if (i < cols) { ax += pos[(idx + 1) * 2]! - rest[(idx + 1) * 2]!; ay += pos[(idx + 1) * 2 + 1]! - rest[(idx + 1) * 2 + 1]!; c++; }
          if (j > 0) { ax += pos[(idx - cols - 1) * 2]! - rest[(idx - cols - 1) * 2]!; ay += pos[(idx - cols - 1) * 2 + 1]! - rest[(idx - cols - 1) * 2 + 1]!; c++; }
          if (j < rows) { ax += pos[(idx + cols + 1) * 2]! - rest[(idx + cols + 1) * 2]!; ay += pos[(idx + cols + 1) * 2 + 1]! - rest[(idx + cols + 1) * 2 + 1]!; c++; }
          scratch[idx * 2] = ax / c; scratch[idx * 2 + 1] = ay / c;
        }
        for (let idx = 0; idx < n; idx++) {
          const ix = idx * 2, iy = ix + 1;
          const ox = pos[ix]! - rest[ix]!, oy = pos[iy]! - rest[iy]!;
          let fx = -k * ox + coupling * (scratch[ix]! - ox) - damping * vel[ix]!;
          let fy = -k * oy + coupling * (scratch[iy]! - oy) - damping * vel[iy]!;
          if (params.wave > 0) {
            fy += Math.sin(rest[ix]! * 3.2 + time * 2.1) * params.wave * 1.6;
            fx += Math.cos(rest[iy]! * 2.7 + time * 1.7) * params.wave * 0.6;
          }
          if (hovering) {
            const dx = (pos[ix]! - px) * aspect, dy = pos[iy]! - py;
            const d2 = dx * dx + dy * dy;
            const fall = Math.exp(-d2 / (r * r));
            if (ptr.down) {
              // Grab: drag the membrane along with the pointer.
              fx += (dragX / Math.max(h * steps, 1e-3)) * fall * 9;
              fy += (dragY / Math.max(h * steps, 1e-3)) * fall * 9;
            } else {
              const d = Math.sqrt(d2) + 1e-4;
              const push = params.force * fall * (6 + speed * 14);
              fx += (dx / d) * push / aspect;
              fy += (dy / d) * push;
              fx += ptr.vx * fall * params.force * 6;
              fy += ptr.vy * fall * params.force * 6;
            }
          }
          vel[ix] = vel[ix]! + fx * h; vel[iy] = vel[iy]! + fy * h;
          pos[ix] = pos[ix]! + vel[ix]! * h; pos[iy] = pos[iy]! + vel[iy]! * h;
        }
      }
      limitStrain(aspect, dt);
      for (let idx = 0; idx < n * 2; idx++) vAttr[idx] = vel[idx]!;
    }

    document.fonts?.ready.then(() => { dirty = true; ctx.invalidate(); });

    return {
      resize(w, h) {
        const rebuild = Math.abs(w / h - width / height) > 0.02 || !geometry;
        width = w; height = h;
        if (rebuild) build();
        dirty = true;
      },
      update(next, changed) {
        params = next;
        if (changed.some(k => k === "text" || k === "font" || k === "weight" || k === "style")) { phrase = 0; clock = 0; dirty = true; }
      },
      frame(frame) {
        if (!geometry) return;
        if (dirty) repaint(false);
        const dt = Math.min(frame.delta, 1 / 30);
        const ptr = frame.pointer;
        if (phrases().length > 1 && dt > 0) {
          clock += dt;
          if (clock > params.interval) { clock = 0; phrase++; repaint(true); }
        }
        if (ptr.presses !== lastPresses) { lastPresses = ptr.presses; shock(ptr.x, ptr.y, 0.8); }
        mix = Math.min(1, mix + dt * 3.5);
        if (dt > 0) {
          simulate(dt, frame.time, ptr);
          geometry.write(0, pos);
          geometry.write(2, vAttr);
        }
        ctx.output();
        const bg = rgb(params.background);
        if (params.transparent) gl.clear(0, 0, 0, 0); else gl.clear(bg[0], bg[1], bg[2], 1);
        program.use().uniforms({
          uA: front, uB: back, uMix: mix, uAberration: params.aberration,
          uTransparent: params.transparent ? 1 : 0, uStyle: STYLES[params.style], uTime: frame.time, uGloss: params.gloss, uAspect: width / height, uBody: body * 0.5,
          uInk: rgb(params.ink), uBg: bg,
        });
        geometry.draw();
      },
      dispose() { texA.dispose(); texB.dispose(); },
    };
  },
});
