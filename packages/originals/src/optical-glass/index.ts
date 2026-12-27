import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { COLOR, FULLSCREEN_VERTEX, HASH, HEADER, NOISE, SDF, type Program, type RenderTarget, type Texture } from "@outcraft/gl";
import { Spring } from "@outcraft/motion";
import { FONT_STACKS, fitFont, makeCanvas, splitLines, type FontKey } from "../_shared/canvas";
import { DEFOCUS, GLASSES } from "./glasses";

const schema = {
  shape: p.select("blobs", ["blobs", "lens", "pill", "panel", "glasses"] as const, { label: "Glass shape", group: "Glass" }),
  size: p.number(0.26, { min: 0.08, max: 0.6, step: 0.01, label: "Size", group: "Glass" }),
  bevel: p.number(0.55, { min: 0.05, max: 1, step: 0.01, label: "Bevel", group: "Glass", description: "How far the curved edge reaches inward." }),
  frames: p.select("round", ["round", "square", "cat-eye"] as const, { label: "Frames", group: "Glasses", description: "Only for the glasses." }),
  frameA: p.color("#17140f", { label: "Frame colour", group: "Glasses" }),
  frameB: p.color("#17140f", { label: "Frame fleck", group: "Glasses", description: "A second colour gives tortoiseshell." }),
  wear: p.boolean(false, { label: "Put them on", group: "Glasses", description: "The glasses come up to your eyes and the whole view is seen through them." }),
  home: p.vec2([0.5, 0.5], { min: 0, max: 1, label: "Resting place", group: "Glasses", description: "Where they lie until someone picks them up. They stay where they are left." }),
  refraction: p.number(0.9, { min: 0, max: 3, step: 0.01, label: "Refraction", group: "Optics" }),
  dispersion: p.number(0.45, { min: 0, max: 1.5, step: 0.01, label: "Dispersion", group: "Optics", description: "Chromatic aberration — splits light into spectra at the edges." }),
  blur: p.number(0, { min: 0, max: 1, step: 0.01, label: "Page out of focus", group: "Optics", description: "Defocuses everything except what is seen through the glass." }),
  frost: p.number(0, { min: 0, max: 1, step: 0.01, label: "Frost", group: "Optics" }),
  iridescence: p.number(0.35, { min: 0, max: 1, step: 0.01, label: "Iridescence", group: "Optics" }),
  caustics: p.number(0.6, { min: 0, max: 1.5, step: 0.01, label: "Caustics", group: "Optics" }),
  tint: p.color("#ffffff", { label: "Tint", group: "Optics" }),
  text: p.text("LIGHT\\nBENDS", { label: "Backdrop text", group: "Backdrop", maxLength: 40 }),
  font: p.select("sans", ["sans", "serif", "mono"] as const, { label: "Font", group: "Backdrop" }),
  image: p.image("", { label: "Backdrop image", group: "Backdrop", description: "Replaces the typographic backdrop." }),
  backgroundA: p.color("#f2efe9", { label: "Backdrop", group: "Backdrop" }),
  backgroundB: p.color("#d9d4ff", { label: "Backdrop glow", group: "Backdrop" }),
  ink: p.color("#111111", { label: "Ink", group: "Backdrop" }),
  speed: p.number(0.6, { min: 0, max: 2, step: 0.01, label: "Drift speed", group: "Motion" }),
};
type Params = ParamsOf<typeof schema>;
const SHAPES = { blobs: 0, lens: 1, pill: 2, panel: 3, glasses: 4 } as const;
const FRAMES = { round: 0, square: 1, "cat-eye": 2 } as const;

const FRAGMENT = `${HEADER}${HASH}${COLOR}${NOISE}${SDF}
in vec2 vUv; out vec4 o;
uniform sampler2D uScene, uSoft;
uniform float uSoftOn;
uniform vec2 uRes, uLens, uSceneScale;
uniform vec4 uOrbit; // two satellites xy, xy
uniform float uTime, uSize, uBevel, uRefraction, uDispersion, uFrost, uIrid, uCaustics, uShape, uSamples;
uniform vec3 uTint, uBgA, uBgB;

float field(vec2 p) {
  float r = uSize;
  if (uShape < 0.5) {
    float d = sdCircle(p - uLens, r);
    d = smin(d, sdCircle(p - uOrbit.xy, r * 0.55), r * 0.6);
    d = smin(d, sdCircle(p - uOrbit.zw, r * 0.38), r * 0.5);
    return d;
  }
  if (uShape < 1.5) return sdCircle(p - uLens, r);
  if (uShape < 2.5) return sdRoundBox(p - uLens, vec2(r * 1.7, r * 0.62), r * 0.62);
  return sdRoundBox(p - uLens, vec2(r * 1.45, r * 1.0), r * 0.28);
}

vec3 scene(vec2 uv) {
  vec2 q = (uv - 0.5) * uSceneScale + 0.5;
  return texture(uScene, clamp(q, 0.0, 1.0)).rgb;
}

vec3 sceneBlur(vec2 uv, float radius, float turn) {
  if (radius < 1e-4) return scene(uv);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 2.39996 + turn;
    float rr = sqrt((float(i) + 0.5) / 8.0) * radius;
    acc += scene(uv + vec2(cos(a), sin(a)) * rr);
  }
  return acc / 8.0;
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y - 0.5);
  float d = field(p);
  float px = 1.5 / uRes.y;

  // Background with soft shadow and a focused caustic ring cast by the glass.
  vec2 lightDir = normalize(vec2(-0.35, 0.6));
  float dShadow = field(p + lightDir * uSize * 0.22);
  float dCaustic = field(p - lightDir * uSize * 0.12);
  vec3 bg = uSoftOn > 0.5 ? texture(uSoft, vUv).rgb : scene(vUv);
  bg *= 1.0 - 0.22 * smoothstep(uSize * 0.5, -uSize * 0.2, dShadow) * step(0.0, d);
  float ring = exp(-pow(dCaustic / (uSize * 0.07), 2.0));
  float caustic = ring * uCaustics * step(0.0, d) * (0.6 + 0.4 * snoise(vec3(p * 9.0, uTime * 0.6)));
  bg += caustic * mix(vec3(1.0), iridescence(dCaustic * 6.0 + uTime * 0.1), 0.35) * 0.55;

  if (d > px) { o = vec4(bg + dither(gl_FragCoord.xy), 1.0); return; }

  // Height profile: a dome that rises across the bevel width, flat on top.
  float bevel = max(uSize * uBevel, 1e-3);
  float t = clamp(-d / bevel, 0.0, 1.0);
  float slope = (1.0 - t) / sqrt(max(1.0 - (1.0 - t) * (1.0 - t), 1e-3));
  vec2 e = vec2(1.0 / uRes.y, 0.0);
  vec2 grad = normalize(vec2(field(p + e.xy) - field(p - e.xy), field(p + e.yx) - field(p - e.yx)) + 1e-6);
  vec3 n = normalize(vec3(grad * min(slope, 6.0) * 0.5, 1.0));

  // Refraction with spectral dispersion (more samples on better hardware).
  vec2 offset = -n.xy * uRefraction * 0.08;
  float blur = uFrost * 0.02;
  vec3 col = vec3(0.0);
  vec3 wsum = vec3(0.0);
  int samples = int(uSamples);
  float jitter = hash12(gl_FragCoord.xy);
  for (int i = 0; i < 16; i++) {
    if (i >= samples) break;
    float k = samples > 1 ? (float(i) + jitter) / float(samples) : 0.5;
    vec3 w = clamp(vec3(1.0 - abs(k - 0.0) * 2.2, 1.0 - abs(k - 0.5) * 2.2, 1.0 - abs(k - 1.0) * 2.2), 0.0, 1.0);
    if (samples == 1) w = vec3(1.0);
    float spread = 1.0 + (k - 0.5) * uDispersion * 0.6;
    vec2 uv = vUv + vec2(offset.x / aspect, offset.y) * spread;
    col += sceneBlur(uv, blur, (jitter + float(i) * 0.37) * 6.2832) * w;
    wsum += w;
  }
  col /= max(wsum, vec3(1e-4));
  col *= uTint;

  // Fresnel rim, thin-film iridescence and two specular highlights.
  float fres = pow(1.0 - n.z, 3.0);
  vec3 film = iridescence(fres * 1.4 + t * 0.35 + uTime * 0.05);
  col = mix(col, col * film * 1.6, uIrid * fres * 0.9);
  vec3 l1 = normalize(vec3(-0.5, 0.7, 0.8)), l2 = normalize(vec3(0.6, -0.4, 0.6));
  float s1 = pow(max(dot(reflect(-l1, n), vec3(0.0, 0.0, 1.0)), 0.0), 60.0);
  float s2 = pow(max(dot(reflect(-l2, n), vec3(0.0, 0.0, 1.0)), 0.0), 24.0);
  // The room in the glass: a tall softbox to the left, a window up high, both bent round the bevel.
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  float box = smoothstep(0.13, 0.06, abs(r.x + 0.62 + r.y * 0.12)) * smoothstep(0.62, 0.3, abs(r.y - 0.05));
  vec2 pane = abs(vec2(r.x - 0.34, r.y - 0.62)); float win = smoothstep(0.2, 0.15, pane.x) * smoothstep(0.15, 0.1, pane.y) * smoothstep(0.008, 0.02, pane.x) * smoothstep(0.005, 0.015, pane.y);
  col += (box * 0.55 + win * 0.75) * mix(vec3(1.0), film, 0.25);
  // Light gathers on the side away from the lamp, the way thick glass glows from within.
  col += col * smoothstep(0.1, 0.9, dot(normalize(n.xy + 1e-5), vec2(0.5, -0.85))) * (1.0 - t) * uCaustics * 0.55;
  col += s1 * 0.9 + s2 * 0.18 * film;
  col += fres * 0.18;
  // Thin dark edge line sells the thickness.
  col *= 1.0 - 0.35 * smoothstep(px * 3.0, 0.0, abs(d)) ;

  float edge = smoothstep(px, -px, d);
  o = vec4(mix(bg, col, edge) + dither(gl_FragCoord.xy), 1.0);
}`;

export const opticalGlass = defineOriginal({
  slug: "optical-glass",
  name: "Optical Glass",
  tagline: "Physically inspired glass that bends whatever sits behind it.",
  description:
    "Signed-distance glass with a curved bevel profile, refraction, spectral dispersion, thin-film iridescence, frost, Fresnel rims and caustic light cast onto the backdrop. Blobs merge with smooth unions and follow the cursor on springs.",
  medium: "WebGL2 · signed distance fields · spectral refraction",
  version: "1.2.0",
  tags: {
    mood: ["premium", "minimal", "tactile", "calm", "editorial"],
    capability: ["shader", "sdf", "refraction", "image-effect"],
    interaction: ["cursor", "touch", "ambient"],
    use: ["hero background", "product reveal", "cursor lens", "editorial header", "portfolio"],
  },
  cost: "medium",
  schema,
  presets: {
    studio: {},
    noir: { backgroundA: "#0b0b0c", backgroundB: "#1e2a6b", ink: "#f4f4f4", tint: "#eaf0ff", iridescence: 0.5, text: "DEPTH\\nOF FIELD" },
    lens: { shape: "lens", size: 0.22, refraction: 1.6, dispersion: 0.8, bevel: 0.9, caustics: 0.9 },
    frosted: { shape: "panel", frost: 0.65, refraction: 0.5, dispersion: 0.2, size: 0.3, iridescence: 0.15, text: "QUIET\\nINTERFACE" },
    glasses: { shape: "glasses", blur: 0.5, text: "CAN YOU\\nREAD IT", backgroundB: "#ffffff", backgroundA: "#ffffff", refraction: 1, dispersion: 0.4 },
    prism: { shape: "pill", dispersion: 1.4, refraction: 1.2, iridescence: 0.8, backgroundA: "#fdfbf6", backgroundB: "#ffd9c7" },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(40% 50% at 50% 45%, #ffffffcc, #d9d4ff 70%), #f2efe9",
  guidance: {
    summary: "Refractive SDF glass (blobs, lens, pill or panel) over a typographic or image backdrop.",
    use: ["Premium hero backdrops with a tactile, physical feel", "A magnifier that follows the cursor over a product image", "Editorial headers where the glass reveals the headline", "A page that is out of focus until a pair of glasses passes over it"],
    avoid: ["Small cards — refraction needs room to read", "Backdrops with little detail (flat colours show no refraction)"],
    notes: [
      "The backdrop text is drawn into the canvas; also render the real heading in the DOM for accessibility.",
      "Detailed, high-contrast backdrops show refraction best. Images must be CORS-enabled.",
      "With `blur` above 0 the backdrop is out of focus and the glass is where you see it clearly. Anything people must read has to be in the DOM too.",
      "Set `wear` from a button so nobody has to drag the glasses to read the page.",
      "Dispersion samples scale with the device tier (4/9/16).",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    let program: Program | null = null, glasses: Program | null = null, defocus: Program | null = null;
    let soft: RenderTarget | null = null, sharp: RenderTarget | null = null, softDirty = true, softened = -1;
    const scene: Texture = gl.texture({ mipmaps: false, flipY: true });
    let width = 1, height = 1, sceneDirty = true, imageEl: HTMLImageElement | null = null, imageSrc = "";
    const res = new Float32Array(2), lens = new Float32Array(2), orbit = new Float32Array(4), sceneScale = new Float32Array([1, 1]);
    const sx = new Spring(0, { stiffness: 90, damping: 15 }), sy = new Spring(0, { stiffness: 90, damping: 15 });
    const worn = new Spring(0, { stiffness: 46, damping: 13.2 }), tilt = new Spring(0, { stiffness: 70, damping: 11 }), rest = [NaN, NaN], radius = new Float32Array(2);
    let finger = false;
    const onKind = (e: PointerEvent) => { finger = e.pointerType === "touch"; };
    ctx.element.addEventListener("pointerdown", onKind); ctx.element.addEventListener("pointermove", onKind);
    const samples = { low: 4, medium: 9, high: 16 }[ctx.quality];

    function drawScene() {
      sceneDirty = false;
      softDirty = true;
      // Glasses are for reading, so their page keeps every pixel.
      const scale = Math.min(1, (params.shape === "glasses" ? 3072 : 2048) / Math.max(width, height));
      const w = Math.round(width * scale), h = Math.round(height * scale);
      const { canvas, ctx: c } = makeCanvas(w, h);
      const g = c.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, Math.max(w, h) * 0.8);
      g.addColorStop(0, params.backgroundB);
      g.addColorStop(1, params.backgroundA);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      if (imageEl) {
        const s = Math.max(w / imageEl.naturalWidth, h / imageEl.naturalHeight);
        const iw = imageEl.naturalWidth * s, ih = imageEl.naturalHeight * s;
        c.drawImage(imageEl, (w - iw) / 2, (h - ih) / 2, iw, ih);
      } else {
        // Fine grid gives refraction something to bend everywhere.
        c.strokeStyle = params.ink;
        c.globalAlpha = 0.08;
        c.lineWidth = Math.max(1, h / 900);
        const step = h / 24;
        for (let x = (w / 2) % step; x < w; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
        for (let y = (h / 2) % step; y < h; y += step) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        c.globalAlpha = 1;
        const lines = splitLines(params.text);
        const family = FONT_STACKS[params.font as FontKey];
        const weight = params.font === "serif" ? 400 : 800;
        const size = fitFont(c, lines, family, weight, w * 0.86, h * 0.8, 0.9);
        c.font = `${weight} ${size}px ${family}`;
        c.fillStyle = params.ink;
        c.textAlign = "center";
        c.textBaseline = "middle";
        const lh = size * 0.9;
        lines.forEach((line, i) => c.fillText(line, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lh));
      }
      scene.upload(canvas);
    }

    /** Blurs the backdrop once, and again only when it or the amount changes. */
    function soften() {
      const moving = softened !== params.blur && softened >= 0;
      if (!softDirty && !moving) return;
      softDirty = moving; softened = params.blur;
      const h = Math.min(height, 760), w = Math.max(1, Math.round(h * width / height)), taps = moving ? 40 : 96;
      defocus ??= gl.program(FULLSCREEN_VERTEX, DEFOCUS); soft ??= gl.target(w, h); sharp ??= gl.target(w, h); soft.resize(w, h); sharp.resize(w, h);
      const r = params.blur * 0.05, pass = (from: Texture | RenderTarget, to: RenderTarget, size: number, taps: number, linear: number) => {
        radius[0] = size * h / w; radius[1] = size; gl.bind(to);
        defocus!.use().uniforms({ uTex: from, uRadius: radius, uTaps: taps, uLinear: linear, uSpread: 1 - linear }); gl.fullscreen();
      };
      pass(scene, sharp, r, taps, 0); pass(sharp, soft, r * 0.16 + 0.0006, 20, 1);
    }

    function syncImage() {
      if (params.image === imageSrc) return;
      imageSrc = params.image;
      imageEl = null;
      sceneDirty = true;
      if (!imageSrc) return;
      ctx.loadImage(imageSrc).then(img => { if (imageSrc === params.image) { imageEl = img; sceneDirty = true; ctx.invalidate(); } }).catch(() => {});
    }
    syncImage();
    document.fonts?.ready.then(() => { sceneDirty = true; ctx.invalidate(); });

    return {
      resize(w, h) { width = w; height = h; sceneDirty = true; },
      update(next, changed) {
        params = next;
        if (changed.includes("image")) syncImage();
        if (changed.some(k => k === "text" || k === "font" || k === "backgroundA" || k === "backgroundB" || k === "ink" || k === "shape")) sceneDirty = true;
      },
      frame(frame) {
        if (sceneDirty) drawScene();
        const blurred = params.blur > 0.002, shape = params.shape;
        if (blurred) soften();
        const aspect = width / height;
        const t = frame.time * params.speed;
        const ptr = frame.pointer;
        const worns = shape === "glasses", active = ptr.inside && (worns || ptr.idle < 3), size = params.size * Math.min(1, aspect * 0.95);
        const half = Math.min(params.size * 1.4, aspect * 0.475);
        if (worns) {
          // Glasses stay where they were put. A finger holds them from below, so it isn't in the way.
          if (active && (ptr.idle < 0.2 || ptr.down)) { rest[0] = ptr.x; rest[1] = ptr.y + (finger ? half * 0.7 : 0); }
          const [x, y] = rest[0]! >= 0 ? (rest as [number, number]) : params.home;
          sx.set((x - 0.5) * aspect); sy.set(y - 0.5);
        } else {
          sx.set(active ? (ptr.x - 0.5) * aspect : Math.sin(t * 0.7) * aspect * 0.18);
          sy.set(active ? ptr.y - 0.5 : Math.sin(t * 0.9 + 1.3) * 0.12);
        }
        const dt = frame.delta || 1 / 60;
        if (frame.delta === 0 && frame.index === 0) { sx.snap(sx.target); sy.snap(sy.target); }
        lens[0] = sx.step(dt); lens[1] = sy.step(dt);
        const r = size * 1.25;
        orbit[0] = lens[0] + Math.cos(t * 1.1) * r; orbit[1] = lens[1] + Math.sin(t * 1.3) * r * 0.8;
        orbit[2] = lens[0] + Math.cos(t * 0.8 + 2.4) * r * 1.2; orbit[3] = lens[1] + Math.sin(t * 0.7 + 2.4) * r;
        res[0] = width; res[1] = height;
        const softMap = blurred && soft ? soft : scene;
        if (worns) {
          worn.set(params.wear ? 1 : 0); if (ctx.reducedMotion || frame.index === 0) worn.snap(worn.target);
          tilt.set(Math.max(-0.22, Math.min(0.22, -sx.velocity * 0.09)));
          const on = Math.max(0, Math.min(1, worn.step(dt))), lean = tilt.step(dt), ease = on * on * (3 - 2 * on);
          lens[0]! *= 1 - ease; lens[1] = lens[1]! * (1 - ease) + Math.sin(t * 0.9) * 0.002;
          glasses ??= gl.program(FULLSCREEN_VERTEX, GLASSES);
          ctx.output();
          glasses.use().uniforms({
            uScene: scene, uSoft: softMap, uSoftOn: blurred ? 1 : 0, uRes: res, uLens: lens, uSize: half + (aspect * 0.95 - half) * on * on, uTilt: lean * (1 - on), uWear: on,
            uStyle: FRAMES[params.frames], uRefraction: params.refraction, uDispersion: params.dispersion, uIrid: params.iridescence, uTint: rgb(params.tint), uFrameA: rgb(params.frameA), uFrameB: rgb(params.frameB),
          });
          gl.fullscreen();
          return;
        }
        program ??= gl.program(FULLSCREEN_VERTEX, FRAGMENT);
        ctx.output();
        program.use().uniforms({
          uScene: scene, uSoft: softMap, uSoftOn: blurred ? 1 : 0, uRes: res, uLens: lens, uOrbit: orbit, uSceneScale: sceneScale, uTime: t,
          uSize: size, uBevel: params.bevel, uRefraction: params.refraction, uDispersion: params.dispersion,
          uFrost: params.frost, uIrid: params.iridescence, uCaustics: params.caustics, uShape: SHAPES[shape],
          uSamples: samples, uTint: rgb(params.tint), uBgA: rgb(params.backgroundA), uBgB: rgb(params.backgroundB),
        });
        gl.fullscreen();
      },
      dispose() { scene.dispose(); ctx.element.removeEventListener("pointerdown", onKind); ctx.element.removeEventListener("pointermove", onKind); },
    };
  },
});
