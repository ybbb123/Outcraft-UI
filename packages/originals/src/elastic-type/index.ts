import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { HEADER, type Geometry, type Texture } from "@outcraft/gl";
import { FONT_STACKS, fitFont, makeCanvas, splitLines, type FontKey } from "../_shared/canvas";

const schema = {
  text: p.text("ELASTIC", { label: "Text", group: "Type", maxLength: 80, description: "Phrases separated by “/” cycle on an interval. Use \\n for line breaks." }),
  font: p.select("sans", ["sans", "serif", "mono"] as const, { label: "Font", group: "Type" }),
  weight: p.number(800, { min: 300, max: 900, step: 100, label: "Weight", group: "Type" }),
  style: p.select("solid", ["solid", "outline", "stripes"] as const, { label: "Style", group: "Type" }),
  interval: p.number(3.5, { min: 1, max: 12, step: 0.1, unit: "s", label: "Phrase interval", group: "Type" }),
  ink: p.color("#101010", { label: "Ink", group: "Look" }),
  background: p.color("#f3f1ec", { label: "Background", group: "Look" }),
  transparent: p.boolean(false, { label: "Transparent", group: "Look" }),
  aberration: p.number(0.6, { min: 0, max: 2, step: 0.01, label: "Chromatic split", group: "Look", description: "Colour fringing proportional to how fast the type is moving." }),
  stiffness: p.number(0.5, { min: 0.05, max: 1, step: 0.01, label: "Stiffness", group: "Physics" }),
  wobble: p.number(0.55, { min: 0, max: 1, step: 0.01, label: "Wobble", group: "Physics", description: "Lower damping → longer, jellier oscillation." }),
  radius: p.number(0.22, { min: 0.05, max: 0.6, step: 0.01, label: "Cursor radius", group: "Physics" }),
  force: p.number(1, { min: 0, max: 3, step: 0.01, label: "Cursor force", group: "Physics" }),
  wave: p.number(0.15, { min: 0, max: 1, step: 0.01, label: "Idle wave", group: "Physics" }),
};
type Params = ParamsOf<typeof schema>;

const VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec2 position;
layout(location = 1) in vec2 uv;
layout(location = 2) in vec2 velocity;
out vec2 vUv; out vec2 vVel;
void main() { vUv = uv; vVel = velocity; gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAGMENT = `${HEADER}
in vec2 vUv; in vec2 vVel; out vec4 o;
uniform sampler2D uA, uB;
uniform float uMix, uAberration, uTransparent, uStyle, uTime;
uniform vec3 uInk, uBg;
float glyph(vec2 uv) { return mix(texture(uA, uv).a, texture(uB, uv).a, uMix); }
void main() {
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

const STYLES = { solid: 0, outline: 1, stripes: 2 } as const;

export const elasticType = defineOriginal({
  slug: "elastic-type",
  name: "Elastic Type",
  tagline: "Typography with mass, momentum and a sense of humour.",
  description:
    "Words printed onto a spring-mass membrane. Each vertex is pulled home by a spring, coupled to its neighbours and pushed by the cursor, so letters bulge, ripple and wobble back. Velocity drives a chromatic split, and phrases swap with a shockwave.",
  medium: "WebGL2 · spring-mass membrane · canvas typography",
  version: "1.0.0",
  tags: {
    mood: ["playful", "bold", "kinetic", "editorial", "experimental"],
    capability: ["physics", "typography", "mesh", "shader"],
    interaction: ["cursor", "drag", "touch", "click"],
    use: ["hero headline", "brand wordmark", "poster", "event page", "404 page"],
  },
  cost: "low",
  schema,
  presets: {
    poster: {},
    midnight: { ink: "#f4f4f4", background: "#0a0a0b", aberration: 1.1 },
    cobalt: { ink: "#ffffff", background: "#315bff", style: "stripes", text: "MAKE IT\\nMOVE" },
    serif: { font: "serif", weight: 400, text: "Softly / Sincerely / Yours", ink: "#2a1d14", background: "#efe6d8", wobble: 0.8 },
    jelly: { stiffness: 0.25, wobble: 0.9, force: 1.6, text: "JELLY" },
    outline: { style: "outline", text: "OUTLINE", ink: "#111111", background: "#ffffff" },
  },
  reducedMotion: "static",
  fallback: "#f3f1ec",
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
    let prevX = 0.5, prevY = 0.5;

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
          c.lineWidth = Math.max(2, size * 0.035);
          c.strokeStyle = "#fff";
          c.lineJoin = "round";
          c.strokeText(line, w / 2, y);
        } else {
          c.fillStyle = "#fff";
          c.fillText(line, w / 2, y);
        }
      });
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

    function simulate(dt: number, time: number, ptr: { x: number; y: number; vx: number; vy: number; down: boolean; inside: boolean; idle: number }) {
      const aspect = width / height;
      const k = 40 + params.stiffness * 260;
      const damping = 2 + (1 - params.wobble) * 22;
      const coupling = 60;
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
          uTransparent: params.transparent ? 1 : 0, uStyle: STYLES[params.style], uTime: frame.time,
          uInk: rgb(params.ink), uBg: bg,
        });
        geometry.draw();
      },
      dispose() { texA.dispose(); texB.dispose(); },
    };
  },
});
