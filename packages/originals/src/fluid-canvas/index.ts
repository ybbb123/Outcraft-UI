import { defineOriginal, luminance, p, rgb, type ParamsOf } from "@outcraft/core";
import { COLOR, FULLSCREEN_VERTEX, HEADER } from "@outcraft/gl";
import { createFluid } from "../_shared/fluid";
import { seriesUrl } from "../_shared/series";

const schema = {
  mode: p.select("dye", ["dye", "reveal", "distort"] as const, { label: "Mode", group: "Look", description: "dye: coloured fluid. reveal: the image appears wherever fluid flows. distort: the image is pushed around by the flow." }),
  colorA: p.color("#315bff", { label: "Colour A", group: "Look" }),
  colorB: p.color("#ff4fa3", { label: "Colour B", group: "Look" }),
  colorC: p.color("#00d1b2", { label: "Colour C", group: "Look" }),
  background: p.color("#05060a", { label: "Background", group: "Look" }),
  transparent: p.boolean(false, { label: "Transparent", group: "Look", description: "Output alpha so the fluid can float over page content." }),
  image: p.image("", { label: "Image", group: "Look", description: "Image URL used by reveal and distort modes. Empty uses a built-in picture." }),
  intensity: p.number(1.5, { min: 0.2, max: 3, step: 0.01, label: "Ink density", group: "Look" }),
  shading: p.number(0.8, { min: 0, max: 1, step: 0.01, label: "Gloss shading", group: "Look" }),
  curl: p.number(28, { min: 0, max: 60, step: 1, label: "Vorticity", group: "Flow", description: "Swirl strength — higher values curl into eddies." }),
  dissipation: p.number(0.22, { min: 0, max: 4, step: 0.01, label: "Ink fade", group: "Flow" }),
  velocityDissipation: p.number(0.25, { min: 0, max: 4, step: 0.01, label: "Flow drag", group: "Flow" }),
  splatRadius: p.number(0.22, { min: 0.03, max: 1, step: 0.01, label: "Brush size", group: "Input" }),
  splatForce: p.number(6000, { min: 500, max: 16000, step: 100, label: "Brush force", group: "Input" }),
  ambient: p.boolean(true, { label: "Ambient motion", group: "Input", description: "Emit gentle splats while nobody is interacting." }),
  pressureIterations: p.number(20, { min: 6, max: 50, step: 1, label: "Pressure iterations", group: "Simulation", advanced: true }),
};

type Params = ParamsOf<typeof schema>;

const FRAG = `${HEADER}in vec2 vUv; out vec4 o;\n`;

const SPLAT = `${FRAG}
uniform sampler2D uDye; uniform float uAspect, uRadius; uniform vec3 uColor; uniform vec2 uFrom, uTo;
void main() {
  vec2 s = vec2(uAspect, 1.0), p = (vUv - uFrom) * s, d = (uTo - uFrom) * s;
  p -= d * clamp(dot(p, d) / max(dot(d, d), 1e-8), 0.0, 1.0);
  o = vec4(texture(uDye, vUv).rgb + exp(-dot(p, p) / (uRadius * uRadius)) * uColor, 1.0);
}`;

// The solver grid is coarse; reading it with a cubic filter keeps its cells out of the ink.
const CUBIC = /* glsl */ `
vec2 flowAt(sampler2D t, vec2 uv) {
  vec2 n = vec2(textureSize(t, 0)), p = uv * n - 0.5, f = fract(p); p -= f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, a = (p - 0.5 + w1 / g0) / n, b = (p + 1.5 + w3 / g1) / n;
  return g0.y * (g0.x * texture(t, a).xy + g1.x * texture(t, vec2(b.x, a.y)).xy) + g1.y * (g0.x * texture(t, vec2(a.x, b.y)).xy + g1.x * texture(t, b).xy);
}`;
const ADVECT = `${FRAG}${CUBIC}
uniform sampler2D uV, uDye; uniform vec2 uTexel, uDyeTexel; uniform float uDt, uFade;
void main() {
  // Trace back along the curve of the flow, not along a straight line.
  vec2 mid = vUv - 0.5 * uDt * flowAt(uV, vUv) * uTexel, at = vUv - uDt * flowAt(uV, mid) * uTexel;
  vec3 c = texture(uDye, at).rgb;
  // Give back a little of the sharpness each resampling takes, never past what was there.
  vec3 l = texture(uDye, at - vec2(uDyeTexel.x, 0)).rgb, r = texture(uDye, at + vec2(uDyeTexel.x, 0)).rgb, d = texture(uDye, at - vec2(0, uDyeTexel.y)).rgb, u = texture(uDye, at + vec2(0, uDyeTexel.y)).rgb;
  c = clamp(c + (4.0 * c - l - r - d - u) * 0.05, min(c, min(min(l, r), min(d, u))), max(c, max(max(l, r), max(d, u))));
  o = vec4(max(c / (1.0 + uFade * uDt), 0.0), 1.0);
}`;

const DISPLAY = `${FRAG}${COLOR}${CUBIC}
uniform sampler2D uDye, uV, uImage;
uniform vec3 uBg;
uniform vec2 uDyeTexel, uTexel, uImageScale;
uniform float uMode, uShading, uIntensity, uTransparent, uLight;
float amount(vec2 uv) { vec3 c = texture(uDye, uv).rgb; return 1.0 - exp(-dot(c, vec3(0.45)) * uIntensity * 1.3); }
vec3 image(vec2 uv) { return texture(uImage, (uv - 0.5) * uImageScale + 0.5).rgb; }
void main() {
  vec3 dye = texture(uDye, vUv).rgb * uIntensity;
  float a = amount(vUv);
  // Thickness as a relief, read at two scales: broad folds and fine filaments.
  vec2 e = uDyeTexel * 1.5, w = uDyeTexel * 7.0;
  vec2 g = vec2(amount(vUv + vec2(e.x, 0)) - amount(vUv - vec2(e.x, 0)), amount(vUv + vec2(0, e.y)) - amount(vUv - vec2(0, e.y))) * 1.6
         + vec2(amount(vUv + vec2(w.x, 0)) - amount(vUv - vec2(w.x, 0)), amount(vUv + vec2(0, w.y)) - amount(vUv - vec2(0, w.y))) * 0.9;
  vec3 n = normalize(vec3(-g * 2.2, 1.0)), l = normalize(vec3(-0.45, 0.65, 0.75)), h = normalize(l + vec3(0, 0, 1));
  float lit = dot(n, l) / l.z, spec = pow(max(dot(n, h), 0.0), 90.0), sheen = pow(1.0 - n.z, 1.5);
  float relief = mix(1.0, clamp(lit, 0.35, 1.6), uShading);
  vec3 col; float alpha = 1.0;
  if (uMode < 0.5) {
    if (uLight > 0.5) {
      // On paper ink absorbs: colours deepen where they overlap instead of glowing.
      float k = max(dye.r, max(dye.g, dye.b)); vec3 hue = dye / max(k, 1e-3);
      col = uBg * exp(-(1.08 - hue) * a * 3.4) * mix(1.0, relief, a * 0.45) + spec * uShading * a * 0.18;
    } else {
      // On black it is lit from inside: rich in the thin veils, bright in the folds.
      vec3 veil = 1.0 - exp(-dye * 1.5), core = dye * dye * 0.10;
      col = uBg + (veil * (0.55 + 0.45 * a) + core / (1.0 + core)) * relief;
      col += (veil * 0.5 + 0.5) * spec * uShading * a * 0.45 + veil * sheen * uShading * 0.9;
    }
    if (uTransparent > 0.5) { vec3 ink = 1.0 - exp(-dye * 1.5); col = ink * relief + spec * uShading * 0.4 * a; alpha = a; }
  } else if (uMode < 1.5) {
    float m = smoothstep(0.06, 0.3, a), rim = m * (1.0 - smoothstep(0.3, 0.6, a));
    col = mix(uBg, image(vUv - g * 0.05) * mix(1.0, relief, 0.35), m) + (spec * 0.6 + rim * 0.10) * uShading * m;
    if (uTransparent > 0.5) { col = image(vUv); alpha = m; }
  } else {
    vec2 v = flowAt(uV, vUv) * uTexel;
    vec2 q = vUv - v * 0.05 - g * 0.03;
    col = vec3(image(q + v * 0.006).r, image(q).g, image(q - v * 0.006).b) * mix(1.0, relief, 0.3 * a) + spec * uShading * 0.5 * a;
  }
  col += dither(gl_FragCoord.xy);
  o = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}`;

const MODES = { dye: 0, reveal: 1, distort: 2 } as const;
const DYE_RES = { low: 512, medium: 900, high: 1280 } as const;

export const fluidCanvas = defineOriginal({
  slug: "fluid-canvas",
  name: "Fluid Canvas",
  tagline: "Real fluid dynamics you can paint with.",
  description:
    "Real fluid, solved on the GPU every frame. Ink folds into filaments, thins to veils and catches the light like silk; on paper it absorbs, on black it glows. Use it as living ink, as a mask that reveals an image wherever the fluid flows, or as a flow field that pushes an image around.",
  medium: "WebGL2 · stable-fluids solver · cubic flow sampling · relief-lit ink",
  version: "2.0.0",
  tags: {
    mood: ["organic", "fluid", "playful", "vivid", "dreamy"],
    capability: ["simulation", "shader", "image-effect", "mask"],
    interaction: ["cursor", "touch", "click", "ambient"],
    use: ["hero background", "image reveal", "cursor trail", "landing page", "portfolio"],
  },
  cost: "medium",
  schema,
  presets: {
    ink: {},
    paper: { background: "#f4f1ea", colorA: "#101010", colorB: "#315bff", colorC: "#d6482f", intensity: 1.2, shading: 0.9, dissipation: 0.3 },
    aurora: { background: "#020409", colorA: "#38ffb5", colorB: "#5b6cff", colorC: "#c86bff", curl: 40, intensity: 1.4, shading: 0.4, dissipation: 0.4 },
    reveal: { mode: "reveal", background: "#0b0b0c", splatRadius: 0.42, dissipation: 0.3, shading: 0.5 },
    liquidPoster: { mode: "distort", splatForce: 9000, velocityDissipation: 0.6, shading: 0.6 },
    ember: { background: "#0a0503", colorA: "#ff5a1f", colorB: "#ffb347", colorC: "#ff2e63", curl: 45, dissipation: 0.5, velocityDissipation: 0.4 },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(120% 90% at 30% 40%, #315bff55, transparent 60%), radial-gradient(100% 80% at 75% 65%, #ff4fa355, transparent 60%), #05060a",
  guidance: {
    summary: "Interactive GPU fluid: ink, image reveal or image distortion driven by the cursor.",
    use: ["Hero sections that should feel alive and invite play", "Revealing a product shot or portrait through motion", "Cursor-follow trails on portfolio and creative sites"],
    avoid: ["Behind long-form text without a scrim — contrast changes as ink moves", "Pages already running another full-screen simulation"],
    notes: [
      "Give the host element an explicit height (e.g. 100svh). The canvas fills it.",
      "For text over the fluid set transparent=false and add a subtle scrim, or use the paper preset for dark text.",
      "Reveal/distort images must be CORS-enabled when hosted on another origin.",
      "Costs one simulation per instance; prefer one large instance over many small ones.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    if (!gl.caps.floatTargets) throw new Error("Fluid Canvas requires float render targets");
    let params: Params = initial;
    const splatProgram = gl.program(FULLSCREEN_VERTEX, SPLAT), advect = gl.program(FULLSCREEN_VERTEX, ADVECT), display = gl.program(FULLSCREEN_VERTEX, DISPLAY);
    const fluid = createFluid(ctx, { low: 96, medium: 144, high: 192 });
    const dye = gl.pingPong(8, 8, { float: true, channels: 4 });
    const picture = gl.texture({ flipY: true, mipmaps: true });
    picture.upload(new Uint8Array([20, 20, 26, 255]), 1, 1);
    let width = 1, height = 1, aspect = 1, imageAspect = 1.6, shown: string | null = null, hue = ctx.random() * 3, presses = -1, warm = false, clock = 0, lx = 0, ly = 0, wasInside = false, quiet = 1;
    const dyeTexel = new Float32Array(2), from = new Float32Array(2), to = new Float32Array(2), color = new Float32Array(3), imageScale = new Float32Array(2);

    const palette = (t: number, strength: number) => {
      const cols = [rgb(params.colorA), rgb(params.colorB), rgb(params.colorC)], k = ((t % 3) + 3) % 3, i = Math.floor(k), a = cols[i]!, b = cols[(i + 1) % 3]!, f = k - i, s = f * f * (3 - 2 * f);
      // Linear light, so mixing stays clean rather than muddy.
      for (let c = 0; c < 3; c++) color[c] = Math.pow(a[c]! + (b[c]! - a[c]!) * s, 1.8) * strength;
    };
    /** One brush stroke: pushes the water and leaves ink, along the whole segment. */
    const stroke = (x0: number, y0: number, x1: number, y1: number, vx: number, vy: number, radius: number, ink: number) => {
      const force = params.splatForce * 0.013;
      fluid.push(x0, y0, x1, y1, vx * force, vy * force, radius * 1.25);
      if (ink <= 0) return;
      from[0] = x0; from[1] = y0; to[0] = x1; to[1] = y1;
      palette(hue, ink);
      gl.pass(splatProgram, dye.write, { uDye: dye.read, uAspect: aspect, uRadius: radius, uColor: color, uFrom: from, uTo: to });
      dye.swap();
    };
    const brush = () => params.splatRadius * 0.17;
    /** Two unseen hands: slow, unhurried curves that keep the water moving when nobody is there. */
    const wander = (dt: number, gain: number) => {
      for (let i = 0; i < 2; i++) {
        const t = clock * (0.42 + i * 0.09) + i * 2.4, at = (q: number) => [0.5 + 0.27 * Math.sin(q * 1.0 + i) + 0.08 * Math.sin(q * 2.7), 0.5 + 0.23 * Math.sin(q * 1.31 + i * 1.7) + 0.08 * Math.cos(q * 2.1)] as const;
        const [x1, y1] = at(t), [x0, y0] = at(t - dt * 0.42), vx = (x1 - x0) / Math.max(dt, 1e-3), vy = (y1 - y0) / Math.max(dt, 1e-3);
        const save = hue; hue += i * 1.35;
        stroke(x0, y0, x1, y1, vx * 1.7 * gain, vy * 1.7 * gain, brush() * 1.5, 7 * dt * gain);
        hue = save;
      }
    };
    const step = (dt: number) => {
      fluid.step(dt, { swirl: params.curl * 0.34, drag: params.velocityDissipation, iterations: params.pressureIterations });
      gl.pass(advect, dye.write, { uV: fluid.velocity, uDye: dye.read, uTexel: fluid.texel, uDyeTexel: dyeTexel, uDt: dt, uFade: params.dissipation });
      dye.swap();
    };
    function syncImage() {
      const src = params.image || seriesUrl(0);
      if (src === shown || params.mode === "dye") return;
      shown = src;
      ctx.loadImage(src).then(img => { if (shown !== src) return; picture.upload(img); imageAspect = img.naturalWidth / Math.max(1, img.naturalHeight); ctx.invalidate(); }).catch(() => {});
    }
    syncImage();

    return {
      resize(w, h) {
        // The frame governor nudges the size; the ink on the page must survive that.
        const same = warm && Math.abs(w / h - aspect) < 0.01 && w / width < 2 && width / w < 2;
        width = w; height = h; aspect = w / h;
        if (same) return;
        fluid.resize(w, h);
        const base = Math.min(DYE_RES[ctx.quality], Math.max(w, h)), dw = aspect >= 1 ? base : Math.round(base * aspect), dh = aspect >= 1 ? Math.round(base / aspect) : base;
        dye.resize(dw, dh); dyeTexel[0] = 1 / dw; dyeTexel[1] = 1 / dh;
        warm = false;
      },
      update(next) { params = next; syncImage(); },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer;
        if (!warm) { warm = true; for (let i = 0; i < 380; i++) { clock += 1 / 60; hue += 0.004; wander(1 / 60, 1.2); step(1 / 60); } }
        clock += dt; hue += dt * 0.16;
        if (presses >= 0 && pt.presses !== presses) {
          // A drop lands: a ring of push outward, and a bloom of ink.
          hue += 0.9;
          for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3, r = 0.02; stroke(pt.x + (Math.cos(a) * r) / aspect, pt.y + Math.sin(a) * r, pt.x + (Math.cos(a) * r * 2) / aspect, pt.y + Math.sin(a) * r * 2, Math.cos(a) * 1.5, Math.sin(a) * 1.5, brush() * 0.8, 0.12); }
        }
        presses = pt.presses;
        const moving = pt.inside && pt.idle < 0.12;
        if (pt.inside && wasInside && moving) { const speed = Math.hypot(pt.vx, pt.vy); hue += dt * 0.5; stroke(lx, ly, pt.x, pt.y, pt.vx, pt.vy, brush(), Math.min(0.5, 0.12 + speed * 0.2)); }
        wasInside = pt.inside; lx = pt.x; ly = pt.y;
        quiet += ((params.ambient && pt.idle > 1.2 ? 1 : params.ambient ? 0.15 : 0) - quiet) * (1 - Math.exp(-dt * 1.5));
        if (dt > 0) { if (quiet > 0.01) wander(dt, quiet); step(dt); }

        const r = width / height / imageAspect;
        imageScale[0] = r > 1 ? 1 : r; imageScale[1] = r > 1 ? 1 / r : 1;
        ctx.output();
        display.use().uniforms({
          uDye: dye.read, uV: fluid.velocity, uImage: picture, uTexel: fluid.texel, uDyeTexel: dyeTexel, uImageScale: imageScale, uBg: rgb(params.background),
          uMode: MODES[params.mode], uShading: params.shading, uIntensity: params.intensity, uTransparent: params.transparent ? 1 : 0, uLight: luminance(params.background) > 0.45 ? 1 : 0,
        });
        gl.fullscreen();
      },
    };
  },
});
