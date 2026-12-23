import { defineOriginal, p, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER } from "@outcraft/gl";
import { assetUrl } from "../_shared/assets";
import { fitFont, FONT_STACKS, makeCanvas, splitLines } from "../_shared/canvas";
import { createFluid } from "../_shared/fluid";

const SLUG = "liquid-distortion";

const schema = {
  image: p.image("", { label: "Image", group: "Subject", description: "Covers the stage. Empty uses the built-in satin." }),
  text: p.text("Stay\\nliquid", { label: "Text", group: "Subject", maxLength: 60, description: "Set over the image and distorted with it. Use \\n for a line break; empty for none." }),
  font: p.select("serif", ["serif", "sans", "mono"] as const, { label: "Typeface", group: "Subject" }),
  ink: p.color("#ffffff", { label: "Text colour", group: "Subject" }),
  background: p.color("#0c0c10", { label: "Background", group: "Subject", description: "Shown while the image loads, and behind transparent images." }),
  strength: p.number(0.45, { min: 0, max: 2.5, step: 0.01, label: "Push", group: "Liquid", description: "How far a stroke carries the picture." }),
  radius: p.number(0.09, { min: 0.03, max: 0.3, step: 0.005, label: "Brush", group: "Liquid" }),
  gel: p.number(0.3, { min: 0, max: 2, step: 0.01, label: "Gel", group: "Liquid", description: "Thickness of the clear layer each stroke leaves behind." }),
  viscosity: p.number(0.72, { min: 0, max: 1, step: 0.01, label: "Viscosity", group: "Liquid", description: "Low: watery, keeps swirling. High: stops with your hand, like honey." }),
  swirl: p.number(0.04, { min: 0, max: 1, step: 0.01, label: "Swirl", group: "Liquid" }),
  heal: p.number(1.4, { min: 0, max: 2, step: 0.01, label: "Heal", group: "Liquid", description: "How quickly the picture pulls itself back together. 0 keeps every stroke." }),
  dispersion: p.number(0.2, { min: 0, max: 2, step: 0.01, label: "Dispersion", group: "Look", description: "Splits colour where the gel bends light hardest." }),
  gloss: p.number(0.25, { min: 0, max: 2, step: 0.01, label: "Gloss", group: "Look" }),
  ambient: p.boolean(true, { label: "Move when idle", group: "Liquid", description: "The picture breathes very slightly until someone touches it." }),
};
type Params = ParamsOf<typeof schema>;

/** xy: where this pixel's picture came from (UV offset). z: gel thickness. Both ride the flow. */
const CARRY = `${HEADER}
in vec2 vUv; out vec4 o;
uniform sampler2D uField, uV; uniform vec2 uTexel, uFrom, uTo; uniform float uDt, uHeal, uDry, uAspect, uRadius, uDeposit, uTension;
void main() {
  vec2 step1 = -uDt * texture(uV, vUv).xy * uTexel;
  // Midpoint tracing keeps tight curls round.
  vec2 step2 = -uDt * texture(uV, vUv + step1 * 0.5).xy * uTexel;
  vec2 q = vUv + step2, e = 1.6 / vec2(textureSize(uField, 0));
  vec4 s = texture(uField, q);
  // Surface tension: wrinkles relax into broad, rounded forms while the bulk keeps its shape.
  vec4 around = 0.25 * (texture(uField, q + vec2(e.x, 0.0)) + texture(uField, q - vec2(e.x, 0.0)) + texture(uField, q + vec2(0.0, e.y)) + texture(uField, q - vec2(0.0, e.y)));
  s.z = mix(s.z, around.z, uTension);
  s.xy = mix(s.xy, around.xy, uTension * 0.7);
  s.xy = (s.xy + step2) * exp(-uHeal * uDt);
  vec2 k = vec2(uAspect, 1.0), p = (vUv - uFrom) * k, d = (uTo - uFrom) * k;
  p -= d * clamp(dot(p, d) / max(dot(d, d), 1e-8), 0.0, 1.0);
  float r = dot(p, p) / (uRadius * uRadius);
  // A bead with a rounded shoulder; it tops up toward full rather than piling up without limit.
  float bead = sqrt(max(1.0 - r * 0.8, 0.0));
  s.z = max(s.z * exp(-uDry * uDt), mix(s.z, bead, uDeposit));
  o = s;
}`;

const RENDER = `${HEADER}${HASH}
in vec2 vUv; out vec4 o;
uniform sampler2D uField, uTex; uniform float uAspect, uGel, uDisp, uGloss;
float gel(vec2 uv) { return smoothstep(0.02, 0.95, texture(uField, uv).z); }
void main() {
  vec2 off = texture(uField, vUv).xy;
  float h = gel(vUv);
  vec2 e = 1.5 / vec2(textureSize(uField, 0));
  vec2 g = vec2(gel(vUv + vec2(e.x, 0.0)) - gel(vUv - vec2(e.x, 0.0)), gel(vUv + vec2(0.0, e.y)) - gel(vUv - vec2(0.0, e.y))) * 0.5;
  vec2 g2 = vec2(gel(vUv + vec2(e.x * 3.0, 0.0)) - gel(vUv - vec2(e.x * 3.0, 0.0)), gel(vUv + vec2(0.0, e.y * 3.0)) - gel(vUv - vec2(0.0, e.y * 3.0))) / 6.0;
  g = mix(g, g2, 0.65) / e.y;          // slope per stage height
  vec3 n = normalize(vec3(-g * 0.09 * uGel, 1.0));
  vec2 bend = n.xy * 0.1 * uGel / vec2(uAspect, 1.0);

  // Spectral refraction: nine wavelengths, each bent a little further than the last.
  vec3 sum = vec3(0.0), wsum = vec3(0.0);
  float j = hash12(gl_FragCoord.xy) / 9.0;
  float split = uDisp * 0.55;
  vec2 shear = off * 0.05 * uDisp;
  for (int i = 0; i < 9; i++) {
    float t = float(i) / 9.0 + j;
    vec3 w = clamp(1.0 - abs(t - vec3(0.15, 0.5, 0.85)) * vec3(2.6), 0.0, 1.0);
    vec2 uv = vUv + off - bend * (1.0 + (t - 0.5) * split) + shear * (t - 0.5);
    uv = 1.0 - abs(1.0 - mod(uv, 2.0));  // mirror at the edges, so strokes never drag in a border
    sum += texture(uTex, uv).rgb * w; wsum += w;
  }
  vec3 col = sum / wsum;

  // Studio reflections on the gel: one long window, one small strip, and a rim at grazing slopes.
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  float window = smoothstep(0.05, 0.0, abs(r.x + 0.42) - 0.13) * smoothstep(0.06, 0.0, abs(r.y - 0.46) - 0.26);
  float strip = smoothstep(0.05, 0.0, abs(r.x - 0.6) - 0.05) * smoothstep(0.08, 0.0, abs(r.y + 0.2) - 0.32);
  float fres = pow(1.0 - n.z, 1.6);
  float wet = smoothstep(0.0, 0.25, h);
  col *= 1.0 - fres * 0.75 * wet * min(uGel, 1.0);
  col += (window * 0.75 + strip * 0.3 + fres * 0.4 * smoothstep(-0.2, 0.7, n.y)) * uGloss * wet;
  col += h * 0.018 * uGloss;
  o = vec4(col + (hash12(gl_FragCoord.xy + 7.0) - 0.5) / 255.0, 1.0);
}`;

export const liquidDistortion = defineOriginal({
  slug: SLUG,
  name: "Liquid Distortion",
  tagline: "Pull a finger through the picture. It swirls, refracts and heals.",
  description:
    "The picture floats on a real fluid. Strokes push an incompressible flow that carries the image and its type into curls, and leave a bead of clear gel behind that bends the light, splits it into colour at the edges and catches a studio window. Then the surface slowly pulls itself back together. The displacement is tracked, not the pixels, so the image stays full resolution however far it is dragged.",
  medium: "WebGL2 · stable-fluids solver · backward-mapped advection · spectral refraction",
  version: "2.1.0",
  tags: {
    mood: ["sensual", "playful", "editorial", "fluid"],
    capability: ["image", "typography", "simulation", "shader"],
    interaction: ["cursor", "touch", "drag", "ambient"],
    use: ["hero image", "editorial cover", "portfolio", "fashion", "music release"],
  },
  cost: "medium",
  schema,
  presets: {
    satin: {},
    honey: { viscosity: 0.95, gel: 0.8, radius: 0.13, heal: 0.6, gloss: 0.5 },
    water: { viscosity: 0.3, gel: 0.2, swirl: 0.12, heal: 1.1, text: "" },
    prism: { dispersion: 1.2, gel: 0.7, gloss: 0.6, text: "Prism", font: "sans" },
    expressive: { strength: 1, radius: 0.11, gel: 1, viscosity: 0.45, swirl: 0.15, heal: 0.6, dispersion: 0.7, gloss: 0.8 },
    "finger paint": { heal: 0, gel: 0, gloss: 0, strength: 1.2 },
  },
  reducedMotion: "slow",
  fallback: "linear-gradient(110deg, #1c2be0, #6a4cff 30%, #ff5a8a 50%, #ff4214 70%, #ffb04a)",
  guidance: {
    summary: "An image and headline on real fluid: strokes swirl it and leave refracting gel that heals.",
    use: ["Editorial and fashion heroes", "Album and release pages", "Portfolio covers", "Big type that invites play"],
    avoid: ["Images with text that must stay readable at all times", "Small thumbnails (the brush is relative to the surface)"],
    notes: ["Set heal to 0 to make strokes permanent (a finger-painting toy).", "The headline is drawn into the canvas: keep the real heading in the DOM for screen readers and search.", "Reduced motion slows the idle strokes; the surface still answers touch.", "Images must be CORS-enabled."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const fluid = createFluid(ctx);
    const carry = gl.program(FULLSCREEN_VERTEX, CARRY), render = gl.program(FULLSCREEN_VERTEX, RENDER);
    const field = gl.pingPong(8, 8, { float: true, channels: 4 });
    const picture = gl.texture({ flipY: true, mipmaps: true });
    let img: HTMLImageElement | null = null, wanted = "", disposed = false;
    let width = 1, height = 1, composedAspect = 0;

    /** The subject is composed at the stage's own aspect, so the headline is never cropped. */
    function compose() {
      const aspect = width / height, long = Math.min(2048, Math.max(width, height, 900));
      const { canvas, ctx: c } = makeCanvas(aspect >= 1 ? long : long * aspect, aspect >= 1 ? long / aspect : long);
      const W = canvas.width, H = canvas.height;
      composedAspect = aspect;
      c.fillStyle = params.background; c.fillRect(0, 0, W, H);
      if (img) {
        const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        c.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
      }
      const lines = splitLines(params.text);
      if (lines.length) {
        const lh = params.font === "serif" ? 0.84 : 0.92, weight = params.font === "serif" ? 400 : params.font === "sans" ? 700 : 500;
        const size = fitFont(c, lines, FONT_STACKS[params.font], weight, W * 0.86, H * 0.8, lh);
        c.font = `${weight} ${size}px ${FONT_STACKS[params.font]}`;
        (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${-size * 0.035}px`;
        c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = params.ink;
        const top = H / 2 - (size * lh * lines.length) / 2 + size * (lh * 0.5 + 0.29);
        lines.forEach((l, i) => c.fillText(l, W / 2, top + i * size * lh));
      }
      picture.upload(canvas);
      ctx.invalidate();
    }
    function load() {
      const src = params.image || assetUrl(SLUG, "satin.webp");
      if (src === wanted) return;
      wanted = src;
      ctx.loadImage(src).then(i => { if (!disposed && wanted === src) { img = i; compose(); } }).catch(() => {});
    }
    load();
    // Web fonts may arrive after the first compose.
    void document.fonts?.ready.then(() => { if (!disposed && composedAspect) compose(); });

    let px = 0.5, py = 0.5, started = false, wasInside = false;
    const from = new Float32Array(2), to = new Float32Array(2);

    return {
      resize(w, h) {
        width = w; height = h;
        fluid.resize(w, h);
        const n = { low: 256, medium: 384, high: 512 }[ctx.quality], a = w / h;
        field.resize(a >= 1 ? Math.round(n * a) : n, a >= 1 ? n : Math.round(n / a));
        if (Math.abs(a / (composedAspect || 1e-3) - 1) > 0.01) compose();
      },
      update(next, changed) {
        params = next;
        if (changed.includes("image")) load();
        if (changed.some(k => k === "text" || k === "font" || k === "ink" || k === "background")) compose();
      },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer, aspect = width / height, brush = params.radius * Math.min(1, aspect * 1.05);
        const touched = pt.inside && pt.idle < 2.5;
        let x = pt.x, y = pt.y, on = touched;
        if (!touched && params.ambient) {
          // The unseen hand: a slow, never-repeating loop that lifts off now and then.
          const t = frame.time * 0.26 + 1.2;
          x = 0.5 + Math.sin(t * 1.0) * 0.3 + Math.sin(t * 2.3) * 0.07; y = 0.5 + Math.sin(t * 1.63 + 0.9) * 0.24;
          on = Math.sin(t * 0.7) > -0.55;
        }
        // Never draw a line from where the last stroke ended to where a new one begins.
        if (!started || touched !== wasInside) { px = x; py = y; }
        started = true; wasInside = touched;
        const dx = x - px, dy = y - py, moved = Math.hypot(dx * aspect, dy);
        if (dt > 0) {
          if (on && moved > 1e-5) {
            // A flick carries no further than a firm stroke: speed above about one stage height a second is compressed.
            const speed = moved / dt, ease = 1 / Math.sqrt(1 + speed * speed);
            const gain = (params.strength * 0.17 * ease * (touched ? 1 : 0.6)) / dt;
            fluid.push(px, py, x, y, (dx / fluid.texel[0]!) * gain, (dy / fluid.texel[1]!) * gain, brush);
          }
          const v = params.viscosity;
          fluid.step(dt, { swirl: params.swirl * 22, drag: 0.5 + v * 7 });
          from[0] = px; from[1] = py; to[0] = x; to[1] = y;
          gl.pass(carry, field.write, {
            uField: field.read, uV: fluid.velocity, uTexel: fluid.texel, uFrom: from, uTo: to, uDt: dt, uAspect: aspect,
            uHeal: params.heal, uDry: 0.25 + params.heal * 0.5, uRadius: brush * 0.8, uTension: 1 - Math.exp(-dt * 34),
            uDeposit: on && params.gel > 0 ? Math.min(1, moved * 60) * (touched ? 1 : 0.35) : 0,
          });
          field.swap();
        }
        px = x; py = y;
        ctx.output();
        render.use().uniforms({ uField: field.read, uTex: picture, uAspect: aspect, uGel: params.gel, uDisp: params.dispersion, uGloss: params.gloss });
        gl.fullscreen();
      },
      dispose() { disposed = true; },
    };
  },
});
