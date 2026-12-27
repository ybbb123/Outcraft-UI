import { defineOriginal, p, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER } from "@outcraft/gl";
import { assetUrl } from "../_shared/assets";
import { FONT_STACKS, makeCanvas } from "../_shared/canvas";
import { FIT } from "../_shared/subject";

const SLUG = "thermal-lens";

const schema = {
  image: p.image("", { label: "Image", group: "Subject", description: "The visible-light picture. Empty uses the built-in still life." }),
  heat: p.image("", { label: "Heat map", group: "Subject", description: "Greyscale image registered to Image. Black is Coldest, white is Hottest. Without one, temperature is guessed from brightness." }),
  coldest: p.number(0, { min: -60, max: 100, step: 1, label: "Coldest °C", group: "Subject", description: "The temperature black stands for in the heat map." }),
  hottest: p.number(100, { min: -20, max: 500, step: 1, label: "Hottest °C", group: "Subject", description: "The temperature white stands for in the heat map." }),
  tour: p.text("", { label: "Tour", group: "Camera", maxLength: 400, description: "Where the camera goes when nobody is holding it, as distances from the left and top of the picture, 0 to 1: \"0.2 0.4, 0.7 0.6\". One place keeps it there. Changing this moves the camera until the cursor next moves." }),
  mode: p.select("lens", ["lens", "full"] as const, { label: "View", group: "Camera", description: "lens: a viewfinder that follows the cursor. full: the whole stage is thermal." }),
  size: p.number(0.26, { min: 0.06, max: 0.5, step: 0.005, label: "Lens size", group: "Camera" }),
  clearBelow: p.number(0, { min: 0, max: 0.6, step: 0.01, label: "Keep clear below", group: "Camera", description: "Share of the stage, from the bottom, that the frame stays out of, so it never slides under your text. The crosshair still follows inside the frame." }),
  palette: p.select("iron", ["iron", "rainbow", "white hot", "black hot", "arctic", "lava"] as const, { label: "Palette", group: "Camera" }),
  autoRange: p.boolean(true, { label: "Auto range", group: "Camera", description: "Rescales the colours to whatever is in view, like a real camera. Faint heat appears when nothing hot is in frame." }),
  rangeFrom: p.number(2, { min: -60, max: 200, step: 1, label: "Range from °C", group: "Camera", description: "With Auto range off: the temperature that gets the darkest colour." }),
  rangeTo: p.number(95, { min: -40, max: 500, step: 1, label: "Range to °C", group: "Camera", description: "With Auto range off: the temperature that gets the brightest colour." }),
  resolution: p.number(240, { min: 60, max: 480, step: 10, label: "Sensor lines", group: "Camera" }),
  noise: p.number(0.4, { min: 0, max: 1, step: 0.01, label: "Sensor noise", group: "Camera" }),
  detail: p.number(0.45, { min: 0, max: 1, step: 0.01, label: "Edge detail", group: "Camera", description: "Etches contours from the visible picture into the thermal one, so small things stay readable." }),
  readout: p.boolean(true, { label: "Readout", group: "Camera", description: "Spot temperature, hottest point and colour scale." }),
  unit: p.select("C", ["C", "F"] as const, { label: "Unit", group: "Camera" }),
  touch: p.number(1, { min: 0, max: 2, step: 0.01, label: "Touch heat", group: "Heat", description: "Your cursor is a warm finger: it leaves heat on whatever it crosses." }),
  cooling: p.number(0.35, { min: 0.05, max: 2, step: 0.01, label: "Cooling", group: "Heat" }),
  dim: p.number(0.35, { min: 0, max: 1, step: 0.01, label: "Dim surround", group: "Look" }),
  accent: p.color("#ffffff", { label: "Readout colour", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

/** Contact heat: a warm fingertip's trail, diffusing into the surface and cooling. */
const CONTACT = `${HEADER}
in vec2 vUv; out vec4 o;
uniform sampler2D uHeat; uniform vec2 uTexel, uFrom, uTo; uniform float uDt, uRadius, uAmount, uCool, uAspect;
void main() {
  float c = texture(uHeat, vUv).r;
  float n = 0.25 * (texture(uHeat, vUv + vec2(uTexel.x, 0.0)).r + texture(uHeat, vUv - vec2(uTexel.x, 0.0)).r
          + texture(uHeat, vUv + vec2(0.0, uTexel.y)).r + texture(uHeat, vUv - vec2(0.0, uTexel.y)).r);
  float h = mix(c, n, 0.12) * exp(-uCool * uDt);
  vec2 k = vec2(uAspect, 1.0), p = (vUv - uFrom) * k, d = (uTo - uFrom) * k;
  p -= d * clamp(dot(p, d) / max(dot(d, d), 1e-8), 0.0, 1.0);
  h += (1.0 - h) * exp(-dot(p, p) / (uRadius * uRadius)) * uAmount;
  o = vec4(clamp(h, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;

const RENDER = `${HEADER}${HASH}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uTex, uMap, uContact, uHud, uRamp;
uniform vec2 uRes, uLens, uHalf, uRange, uHudAt, uHudHalf;
uniform float uAspect, uTexAspect, uHasMap, uLines, uNoise, uDetail, uDim, uTime, uFull, uShow, uCorner, uReady, uHudOn, uBody;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
/** Surface temperature, 0..1 from coldest to hottest, including the heat a finger left behind. */
float tempAt(vec2 uv) {
  vec2 t = fitUv(uv, uAspect, uTexAspect, 0.0);
  float base = uHasMap > 0.5 ? texture(uMap, t).r : 0.16 + 0.62 * luma(textureLod(uTex, t, 2.0).rgb);
  return mix(base, max(base, uBody), texture(uContact, uv).r);
}
void main() {
  vec2 t = fitUv(vUv, uAspect, uTexAspect, 0.0);
  vec3 scene = texture(uTex, t).rgb;
  vec2 d = (vUv - uLens) * vec2(uAspect, 1.0);
  vec2 half_ = uHalf * mix(0.86, 1.0, uShow);
  vec2 q = abs(d) - half_ + uCorner;
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uCorner;
  float px = 1.0 / uRes.y;
  float inside = uFull > 0.999 ? 1.0 : (1.0 - smoothstep(-px, px, sd)) * uShow;

  // Outside: the room, dimmed, with the instrument's soft shadow on it.
  float shadow = exp(-max(sd + 0.01, 0.0) * 14.0) * uShow * (1.0 - uFull);
  vec3 col = scene * (1.0 - uDim * uShow) * (1.0 - 0.45 * shadow);

  if (inside > 0.0) {
    // The germanium optic: a little barrel distortion toward the frame edge.
    vec2 n = d / uHalf;
    vec2 look = uLens + d * (1.0 - (1.0 - uFull) * 0.05 * dot(n, n)) / vec2(uAspect, 1.0);
    // Resample on the sensor grid; neighbouring photosites blend, as the camera's own upscaler does.
    vec2 cells = vec2(uAspect, 1.0) * uLines, g = look * cells - 0.5, i = floor(g), f = g - i;
    f = f * f * (3.0 - 2.0 * f);
    float T = 0.0;
    for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
      vec2 c = i + vec2(x, y);
      float v = tempAt((c + 0.5) / cells);
      // Noise is per photosite: shimmer, plus fixed column streaks the calibration never quite removes.
      v += ((hash12(c + floor(uTime * 24.0) * 17.3) - 0.5) * 0.022 + (hash12(vec2(c.x, 3.0)) - 0.5) * 0.009) * uNoise * (uRange.y - uRange.x) * 2.2;
      T += v * (x == 0 ? 1.0 - f.x : f.x) * (y == 0 ? 1.0 - f.y : f.y);
    }
    float k = (T - uRange.x) / max(uRange.y - uRange.x, 0.01);
    k = (1.0 - exp(-1.1 * clamp(k, 0.0, 1.0))) / (1.0 - exp(-1.1));
    vec2 lt = fitUv(look, uAspect, uTexAspect, 0.0);
    float edge = luma(textureLod(uTex, lt, 0.0).rgb) - luma(textureLod(uTex, lt, 3.0).rgb);
    vec3 heat = texture(uRamp, vec2(k * 0.996 + 0.002, 0.5)).rgb;
    heat *= 1.0 + clamp(edge * 4.0, -0.45, 0.45) * uDetail * uReady;
    heat *= 1.0 - (1.0 - uFull) * 0.28 * smoothstep(0.5, 1.6, dot(n, n));
    vec2 huv = (vUv - uHudAt) * vec2(uAspect, 1.0) / uHudHalf * 0.5 + 0.5;
    vec4 hud = texture(uHud, huv) * uHudOn * step(max(abs(huv.x - 0.5), abs(huv.y - 0.5)), 0.5);
    heat = heat * (1.0 - hud.a) + hud.rgb;
    col = mix(col, heat, inside);
  }
  // A thin machined bezel with a light side and a dark side.
  if (uFull < 0.999) {
    float ring = (1.0 - smoothstep(0.6 * px, 1.8 * px, abs(sd))) * uShow * (1.0 - uFull);
    vec2 nn = normalize(d + 1e-5);
    col = mix(col, vec3(mix(0.16, 0.92, smoothstep(-0.7, 0.9, dot(nn, vec2(-0.5, 0.86))))), ring);
  }
  o = vec4(col + (hash12(vUv * uRes + 3.0) - 0.5) / 255.0, 1.0);
}`;

const RAMPS: Record<Params["palette"], string[]> = {
  iron: ["#000010", "#1b0a5c", "#6a0f8f", "#b41f78", "#e2482f", "#f68a12", "#fdc62a", "#fffbe0"],
  rainbow: ["#04001f", "#1b1f9e", "#0a7fd1", "#10b7a0", "#4fce3a", "#e9e21e", "#f7801c", "#e3201c", "#ffe9f0"],
  "white hot": ["#050506", "#3a3b3f", "#86888c", "#cfd0d2", "#ffffff"],
  "black hot": ["#ffffff", "#cfd0d2", "#86888c", "#3a3b3f", "#050506"],
  arctic: ["#02071c", "#0c2c74", "#1c6fd0", "#5fc1ea", "#e9f7f4", "#ffd079", "#ff8a1f"],
  lava: ["#07060b", "#26202c", "#5a2230", "#a3202a", "#e94a18", "#ffb020", "#fff4c8"],
};
/** Places worth looking at in the built-in still life (image UV, y up), for the idle tour. */
const TOUR = [[0.22, 0.52], [0.27, 0.18], [0.56, 0.5], [0.8, 0.44], [0.62, 0.44]] as const;

export const thermalLens = defineOriginal({
  slug: SLUG,
  name: "Thermal Lens",
  tagline: "Hold an infrared camera over the picture and see what is still warm.",
  description:
    "A working thermal viewfinder. Under it, every surface shows its temperature: the kettle that just boiled, the ice, the ring a cup left behind, a handprint nobody can see in visible light. The camera rescales its colours to whatever is in frame, tracks the hottest point and reads the spot under the crosshair, with real sensor grain. Your cursor is a warm finger, so it leaves its own fading trail.",
  medium: "WebGL2 · registered heat map · auto-ranging sensor · diffusing contact heat",
  version: "2.1.0",
  tags: {
    mood: ["technical", "mysterious", "playful", "cinematic"],
    capability: ["image", "simulation", "shader", "reveal"],
    interaction: ["cursor", "touch", "hover", "ambient"],
    use: ["portfolio", "product detail", "hardware launch", "campaign", "easter egg"],
  },
  cost: "low",
  schema,
  presets: {
    iron: {},
    "white hot": { palette: "white hot", dim: 0.5 },
    spectrum: { palette: "rainbow", size: 0.36 },
    "full frame": { mode: "full", cooling: 0.2 },
    arctic: { palette: "arctic", mode: "full", autoRange: false },
    "night scope": { palette: "lava", noise: 0.9, resolution: 140, dim: 0.75 },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(circle at 30% 45%, #fdc62a, #e2482f 14%, #6a0f8f 34%, #1b0a5c 60%, #000010)",
  guidance: {
    summary: "A thermal-camera viewfinder over an image, with real temperatures and a warm-finger trail.",
    use: ["Hardware and product launches (show the hidden layer)", "Portfolios and campaign pages", "Before-and-after stories where the second layer is a surprise"],
    avoid: ["As the only way to see key content", "Tiny thumbnails"],
    notes: ["Supply heat, a greyscale map registered to image, for truthful results, and say what black and white stand for with coldest and hottest. Without it, brighter areas read as warmer.", "mode: full opens the viewfinder until the whole stage is thermal; the reading then follows the cursor.", "For keyboards and lists, set tour to one place: the camera goes there and stays until the cursor moves.", "The host fires outcraft:reading about 12 times a second with { x, y, celsius, by }: x and y from the left and top of the picture, by is visitor, aim or tour.", "Images must be CORS-enabled, because the readout samples them.", "The built-in pair loads from the Outcraft site; self-host via globalThis.OUTCRAFT_ASSET_BASE."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const contactProgram = gl.program(FULLSCREEN_VERTEX, CONTACT), render = gl.program(FULLSCREEN_VERTEX, RENDER);
    const contact = gl.pingPong(8, 8, { float: true, channels: 1 });
    const scene = gl.texture({ flipY: true, mipmaps: true }), map = gl.texture({ flipY: true }), hud = gl.texture({ flipY: true }), ramp = gl.texture({});
    const grey = new Uint8Array([46, 44, 42, 255]);
    scene.upload(grey, 1, 1); map.upload(grey, 1, 1); hud.upload(new Uint8Array(4), 1, 1);

    let aspectTex = 1.6, ready = 0, hasMap = false, wantScene = "", wantMap: string | null = null, disposed = false;
    // A small CPU copy of the heat map feeds the numbers on the readout.
    let PW = 1, PH = 1;
    let probe: Float32Array | null = null;
    const measure = (img: HTMLImageElement, isMap: boolean) => {
      const r = img.naturalWidth / Math.max(1, img.naturalHeight), k = 640 / Math.max(r, 1 / r, 1);
      PW = Math.max(8, Math.round(r > 1 ? 640 : k)); PH = Math.max(8, Math.round(r > 1 ? k : 640));
      const { canvas, ctx: c } = makeCanvas(PW, PH);
      c.drawImage(img, 0, 0, canvas.width, canvas.height);
      try {
        const px = c.getImageData(0, 0, PW, PH).data, out = new Float32Array(PW * PH);
        for (let i = 0; i < out.length; i++) {
          const l = (px[i * 4]! * 0.299 + px[i * 4 + 1]! * 0.587 + px[i * 4 + 2]! * 0.114) / 255;
          out[i] = isMap ? px[i * 4]! / 255 : 0.16 + 0.62 * l;
        }
        probe = out;
      } catch { probe = null; /* tainted canvas: no numbers, the picture still works */ }
    };
    function load() {
      const src = params.image || assetUrl(SLUG, "scene.webp");
      const heat = params.heat || (params.image ? "" : assetUrl(SLUG, "heat.webp"));
      if (src !== wantScene) {
        wantScene = src; ready = 0;
        ctx.loadImage(src).then(img => {
          if (disposed || wantScene !== src) return;
          scene.upload(img); aspectTex = img.naturalWidth / Math.max(1, img.naturalHeight); ready = 1;
          if (!wantMap) measure(img, false);
          ctx.invalidate();
        }).catch(() => {});
      }
      if (heat !== wantMap) {
        wantMap = heat; hasMap = false; probe = null;
        if (heat) ctx.loadImage(heat).then(img => {
          if (disposed || wantMap !== heat) return;
          map.upload(img); hasMap = true; measure(img, true); ctx.invalidate();
        }).catch(() => {});
      }
    }
    load();

    function paintRamp() {
      const { canvas, ctx: c } = makeCanvas(256, 1), g = c.createLinearGradient(0, 0, 256, 0), stops = RAMPS[params.palette];
      stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
      c.fillStyle = g; c.fillRect(0, 0, 256, 1);
      ramp.upload(canvas);
    }
    paintRamp();

    let width = 1, height = 1, cw = 8, ch = 8, dpr = 1, show = 0, lo = -1, hi = -1, spot = 0.21, grow = initial.mode === "full" ? 1 : 0, stops: [number, number][] = [], aimed = false, held = 0, lastHud = -1, lastTold = -1;
    let plate: ReturnType<typeof makeCanvas> | null = null;
    const hot = { x: 0, y: 0, t: 0 };
    const lens = new Float32Array([0.3, 0.5]), aim = new Float32Array([0.3, 0.5]), hudAt = new Float32Array(2), hudHalf = new Float32Array(2), from = new Float32Array(2), to = new Float32Array(2), res = new Float32Array(2), half = new Float32Array(2), range = new Float32Array(2), texel = new Float32Array(2);
    let px = 0.5, py = 0.5, wasInside = false, seenX = -1, seenY = -1, seenPresses = 0, rested = 1e3, finger = false, pressX = 0, pressY = 0, lift = 0, offset = 0;
    const host = ctx.element;
    const onKind = (e: PointerEvent) => { finger = e.pointerType === "touch"; };
    host.addEventListener("pointerdown", onKind, { passive: true, capture: true });
    host.addEventListener("pointermove", onKind, { passive: true, capture: true });
    const span = () => Math.max(1, params.hottest - params.coldest);
    const norm = (c: number) => (c - params.coldest) / span();
    const clamp = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
    function readTour() {
      const n = (params.tour.match(/-?\d*\.?\d+/g) ?? []).map(Number);
      stops = [];
      for (let i = 0; i + 1 < n.length; i += 2) stops.push([n[i]!, 1 - n[i + 1]!]);
    }
    readTour();

    const cover = (): [number, number] => { const r = width / height / aspectTex; return r > 1 ? [1, 1 / r] : [r, 1]; };
    const tempAt = (u: number, v: number) => {
      if (!probe) return 0.21;
      const [sx, sy] = cover();
      const x = Math.max(0, Math.min(PW - 1, Math.round(((u - 0.5) * sx + 0.5) * PW - 0.5))), y = Math.max(0, Math.min(PH - 1, Math.round((0.5 - (v - 0.5) * sy) * PH - 0.5)));
      return probe[y * PW + x]!;
    };
    const celsius = (t: number) => params.coldest + t * span();
    const degrees = (t: number) => { const c = celsius(t); return (params.unit === "F" ? c * 1.8 + 32 : c).toFixed(1).replace("-", "\u2212"); };

    function drawHud() {
      // The readout is sized in stage pixels so its type stays constant whatever the lens size.
      const u = Math.max(1, dpr), W = Math.round(hudHalf[0]! * 2 * height), H = Math.round(hudHalf[1]! * 2 * height), full = grow > 0.5;
      if (W < 8 || H < 8) return;
      if (!plate || plate.canvas.width !== W || plate.canvas.height !== H) plate = makeCanvas(W, H);
      const { canvas, ctx: c } = plate;
      const pad = 16 * u, small = 10.5 * u, big = 21 * u;
      c.clearRect(0, 0, W, H);
      c.fillStyle = params.accent; c.strokeStyle = params.accent; c.lineWidth = 1.25 * u; c.textBaseline = "top";
      c.shadowColor = "rgba(0,0,0,0.55)"; c.shadowBlur = 5 * u;
      // Crosshair, open in the middle.
      const cx = full ? W / 2 : ((aim[0]! - lens[0]!) * width / 2 / (hudHalf[0]! * height) + 0.5) * W, cy = full ? H / 2 : (0.5 - (aim[1]! - lens[1]!) / hudHalf[1]! / 2) * H;
      c.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { c.moveTo(cx + dx * 5 * u, cy + dy * 5 * u); c.lineTo(cx + dx * 15 * u, cy + dy * 15 * u); }
      c.stroke();
      // In the full view there is no frame to write in, so the reading sits beside the crosshair, on whichever side has room.
      const flip = full && hudAt[0]! > 0.8, tx = full ? cx + (flip ? -24 : 24) * u : pad, ty = full ? cy - big * 0.5 : pad * 0.9;
      c.font = `500 ${big}px ${FONT_STACKS.mono}`;
      const wide = flip ? c.measureText(degrees(spot)).width + 24 * u : 0;
      c.textAlign = "left";
      c.fillText(degrees(spot), tx - wide, ty);
      const w = c.measureText(degrees(spot)).width;
      c.font = `500 ${small}px ${FONT_STACKS.mono}`;
      c.fillText(`°${params.unit}`, tx - wide + w + 4 * u, ty + 3 * u);
      if (full) { hud.upload(canvas); return; }
      // Colour scale with its live limits.
      if (H > 150 * u) {
        const bw = 6 * u, bx = W - pad - bw, by = pad + small * 1.7, bh = H - pad * 2 - small * 3.4, g = c.createLinearGradient(0, by + bh, 0, by), stops = RAMPS[params.palette];
        stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
        c.textAlign = "right";
        c.fillText(degrees(hi), W - pad, pad); c.fillText(degrees(lo), W - pad, H - pad - small);
        c.save(); c.shadowBlur = 0; c.fillStyle = g; c.beginPath(); c.roundRect(bx, by, bw, bh, bw / 2); c.fill();
        c.globalAlpha = 0.6; c.lineWidth = u; c.stroke(); c.restore();
        const at = by + bh * (1 - Math.max(0, Math.min(1, (spot - lo) / (hi - lo))));
        c.beginPath(); c.moveTo(bx - 4 * u, at); c.lineTo(bx - 9 * u, at - 3.5 * u); c.lineTo(bx - 9 * u, at + 3.5 * u); c.fill();
      }
      // The hottest point in frame, tagged when it is worth a look.
      if (hot.t > spot + 4 / span()) {
        const hx = ((hot.x - lens[0]!) * (width / height) / half[0]! * 0.5 + 0.5) * W, hy = (0.5 - ((hot.y - lens[1]!) / half[1]!) * 0.5) * H, s = 5 * u;
        if (hx > pad && hx < W - pad * 3 && hy > pad * 2.6 && hy < H - pad) {
          c.beginPath(); c.moveTo(hx, hy - s); c.lineTo(hx + s, hy); c.lineTo(hx, hy + s); c.lineTo(hx - s, hy); c.closePath(); c.stroke();
          c.textAlign = "left"; c.fillText(degrees(hot.t), hx + s + 5 * u, hy - small / 2);
        }
      }
      hud.upload(canvas);
    }

    return {
      resize(w, h) {
        width = w; height = h;
        cw = Math.max(32, Math.round(w / 6)); ch = Math.max(32, Math.round(h / 6));
        contact.resize(cw, ch); lastHud = -1;
      },
      update(next, changed) {
        params = next;
        if (changed.includes("image") || changed.includes("heat")) load();
        if (changed.includes("palette")) paintRamp();
        if (changed.includes("tour")) { readTour(); aimed = stops.length === 1; }
        lastHud = -1;
      },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer, aspect = width / height, calm = ctx.reducedMotion;
        dpr = frame.dpr;
        const k = (r: number) => 1 - Math.exp(-dt * r);
        // Who holds the camera: the visitor, until they leave it alone; then whoever set the tour.
        const moved = Math.abs(pt.x - seenX) + Math.abs(pt.y - seenY) > 1e-4 || pt.presses !== seenPresses;
        if (pt.presses !== seenPresses) { pressX = pt.x; pressY = pt.y; lift = 0; }
        if (moved && seenX >= 0) { aimed = false; rested = 0; } else rested += frame.delta;
        seenX = pt.x; seenY = pt.y; seenPresses = pt.presses;
        const active = !aimed && rested < (pt.inside || finger ? 8 : 1.2);

        half[1] = Math.min(params.size, (aspect * 0.46) / 1.3); half[0] = half[1]! * 1.3;
        let tx = pt.x, ty = pt.y;
        if (active) {
          // A dragged lens rides above the finger, so the hand does not cover it. A tap aims exactly.
          if (finger && grow < 0.5) {
            if (pt.down) lift = Math.max(lift, Math.min(1, Math.max(0, Math.hypot((pt.x - pressX) * width, (pt.y - pressY) * height) - 8) / 60));
            ty += lift * (half[1]! + 30 / height);
          }
        } else {
          // Idle: the camera is carried from one place to the next, and lingers at each.
          const s = calm || stops.length === 1 ? 0 : frame.time / 3.4, i = Math.floor(s), f = Math.min(1, (s - i) * 2.2), e = f * f * (3 - 2 * f);
          const [sx, sy] = cover();
          const stop = (n: number): [number, number] => {
            const q = stops.length ? stops[n % stops.length]! : params.image ? [0.5 + Math.cos(n * 2.4) * 0.26, 0.5 + Math.sin(n * 1.7) * 0.22] : TOUR[n % TOUR.length]!;
            return [(q[0]! - 0.5) / sx + 0.5, (q[1]! - 0.5) / sy + 0.5];
          };
          const a = stop(i), b = stop(i + 1), hand = calm || aimed ? 0 : 1;
          tx = a[0] + (b[0] - a[0]) * e + Math.sin(frame.time * 1.1) * 0.004 * hand; ty = a[1] + (b[1] - a[1]) * e + Math.sin(frame.time * 1.7) * 0.005 * hand;
        }
        // The frame never leaves the stage; past that point the crosshair goes on alone, inside the frame.
        const wants = params.mode === "full" ? 1 : 0, mx = (half[0]! + 12 / height) / aspect, my = half[1]! + 12 / height;
        tx = clamp(tx, 0, 1); ty = clamp(ty, 0, 1);
        const jump = frame.index === 0 || calm ? 1 : 0, follow = k(active ? 16 : 5);
        aim[0] = aim[0]! + (tx - aim[0]!) * (jump || follow); aim[1] = aim[1]! + (ty - aim[1]!) * (jump || follow);
        show += (ready - show) * (calm ? 1 : k(5));

        // Between the lens and the full view, the frame itself opens until it has passed the edges.
        grow = jump ? wants : wants ? Math.min(1, grow + dt / 1.1) : Math.max(0, grow - dt / 0.8);
        const fx = clamp(aim[0]!, mx, 1 - mx), fy = clamp(aim[1]!, Math.min(my + params.clearBelow, 1 - my), 1 - my), off = Math.abs(fx - aim[0]!) + Math.abs(fy - aim[1]!), slid = Math.abs(off - offset) > 0.0015;
        const g = grow * grow * grow * (grow * (6 * grow - 15) + 10), full = grow > 0.5, still = grow === 0 || grow === 1;
        half[0] = half[0]! + (aspect * 0.5 + 0.03 - half[0]!) * g; half[1] = half[1]! + (0.53 - half[1]!) * g;
        lens[0] = fx + (0.5 - fx) * g; lens[1] = fy + (0.5 - fy) * g;
        if (full) { hudHalf[0] = Math.min(aspect, 280 / height) / 2; hudHalf[1] = Math.min(1, 90 / height) / 2; hudAt.set(aim); } else { hudHalf.set(half); hudAt.set(lens); }

        // The finger.
        if (pt.inside !== wasInside) { px = pt.x; py = pt.y; }
        wasInside = pt.inside;
        from[0] = px; from[1] = py; to[0] = pt.x; to[1] = pt.y; px = pt.x; py = pt.y;
        const touching = pt.inside && pt.idle < 8;
        held = touching ? held + (1 - held) * k(1.6 * params.touch) : held * (1 - k(3));
        texel[0] = 1 / cw; texel[1] = 1 / ch;
        if (dt > 0) {
          gl.pass(contactProgram, contact.write, { uHeat: contact.read, uTexel: texel, uFrom: from, uTo: to, uDt: dt, uRadius: 0.026, uAmount: touching ? k((pt.down ? 14 : 7) * params.touch) : 0, uCool: params.cooling, uAspect: aspect });
          contact.swap();
        }

        // Meter what is in frame.
        const cxL = lens[0]!, cyL = lens[1]!, body = clamp(norm(34.5), 0, 1), c1 = 1 / span();
        let min = 1, max = 0;
        for (let j = 0; j < 14; j++) for (let i = 0; i < 18; i++) {
          const u = cxL + (((i + 0.5) / 18) * 2 - 1) * half[0]! / aspect, v = cyL + (((j + 0.5) / 14) * 2 - 1) * half[1]!;
          if (u < 0 || u > 1 || v < 0 || v > 1) continue;
          const t = tempAt(u, v);
          if (t < min) min = t;
          if (t > max) { max = t; hot.x = u; hot.y = v; }
        }
        hot.t = max;
        if (!params.autoRange || max < min) { min = norm(params.rangeFrom) + 0.01; max = Math.max(norm(params.rangeTo), min + 0.02) - 0.01; }
        if (touching && params.autoRange && params.touch > 0) max = Math.max(max, norm(20) + 15 * c1 * Math.min(1, held * 2));
        if (params.autoRange && max - min < 12 * c1) { const mid = (max + min) / 2; min = mid - 5 * c1; max = mid + 7 * c1; }
        if (lo < 0 && hi < 0) { lo = min - 0.01; hi = max + 0.01; }
        lo += (min - 0.01 - lo) * k(3.2); hi += (max + 0.01 - hi) * k(3.2);
        const under = tempAt(aim[0]!, aim[1]!);
        const seen = under + (Math.max(under, body) - under) * Math.min(1, held);
        spot += (seen - spot) * k(9);

        if (frame.time - lastTold > 0.08 || frame.time < lastTold) {
          lastTold = frame.time;
          if (probe) { const [sx, sy] = cover(); host.dispatchEvent(new CustomEvent("outcraft:reading", { bubbles: true, detail: { x: (aim[0]! - 0.5) * sx + 0.5, y: 0.5 - (aim[1]! - 0.5) * sy, celsius: celsius(under), by: active ? "visitor" : aimed ? "aim" : "tour" } })); }
        }
        if (params.readout && still && (lastHud < 0 || frame.time - lastHud > 0.08 || frame.time < lastHud || slid)) {
          offset = off;
          lastHud = frame.time; drawHud();
        }
        res[0] = width; res[1] = height; range[0] = lo; range[1] = hi;
        ctx.output();
        render.use().uniforms({
          uTex: scene, uMap: map, uContact: contact.read, uHud: hud, uRamp: ramp, uRes: res, uLens: lens, uHalf: half, uRange: range,
          uAspect: aspect, uTexAspect: aspectTex, uHasMap: hasMap ? 1 : 0, uLines: params.resolution, uNoise: params.noise, uDetail: params.detail,
          uDim: params.dim, uTime: frame.time, uFull: g, uShow: show, uCorner: 0.028 * (1 - g), uReady: ready, uBody: body,
          uHudAt: hudAt, uHudHalf: hudHalf, uHudOn: params.readout && still ? show : 0,
        });
        gl.fullscreen();
      },
      dispose() { disposed = true; host.removeEventListener("pointerdown", onKind, { capture: true }); host.removeEventListener("pointermove", onKind, { capture: true }); },
    };
  },
});
