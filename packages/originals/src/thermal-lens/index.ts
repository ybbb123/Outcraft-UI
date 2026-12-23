import { defineOriginal, p, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER } from "@outcraft/gl";
import { assetUrl } from "../_shared/assets";
import { FONT_STACKS, makeCanvas } from "../_shared/canvas";
import { FIT } from "../_shared/subject";

const SLUG = "thermal-lens";

const schema = {
  image: p.image("", { label: "Image", group: "Subject", description: "The visible-light picture. Empty uses the built-in still life." }),
  heat: p.image("", { label: "Heat map", group: "Subject", description: "Greyscale image registered to Image: black is 0 °C, white is 100 °C. Without one, temperature is guessed from brightness." }),
  mode: p.select("lens", ["lens", "full"] as const, { label: "View", group: "Camera", description: "lens: a viewfinder that follows the cursor. full: the whole stage is thermal." }),
  size: p.number(0.26, { min: 0.14, max: 0.5, step: 0.005, label: "Lens size", group: "Camera" }),
  palette: p.select("iron", ["iron", "rainbow", "white hot", "black hot", "arctic", "lava"] as const, { label: "Palette", group: "Camera" }),
  autoRange: p.boolean(true, { label: "Auto range", group: "Camera", description: "Rescales the colours to whatever is in view, like a real camera. Faint heat appears when nothing hot is in frame." }),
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
uniform vec2 uRes, uLens, uHalf, uRange;
uniform float uAspect, uTexAspect, uHasMap, uLines, uNoise, uDetail, uDim, uTime, uFull, uShow, uCorner, uReady, uHudOn;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
/** Surface temperature, 0..1 = 0..100 C, including the heat a finger left behind. */
float tempAt(vec2 uv) {
  vec2 t = fitUv(uv, uAspect, uTexAspect, 0.0);
  float base = uHasMap > 0.5 ? texture(uMap, t).r : 0.16 + 0.62 * luma(textureLod(uTex, t, 2.0).rgb);
  return mix(base, max(base, 0.345), texture(uContact, uv).r);
}
void main() {
  vec2 t = fitUv(vUv, uAspect, uTexAspect, 0.0);
  vec3 scene = texture(uTex, t).rgb;
  vec2 d = (vUv - uLens) * vec2(uAspect, 1.0);
  vec2 half_ = uHalf * mix(0.86, 1.0, uShow);
  vec2 q = abs(d) - half_ + uCorner;
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uCorner;
  float px = 1.0 / uRes.y;
  float inside = uFull > 0.5 ? 1.0 : (1.0 - smoothstep(-px, px, sd)) * uShow;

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
    vec2 huv = d / uHalf * 0.5 + 0.5;
    vec4 hud = texture(uHud, huv) * uHudOn;
    heat = heat * (1.0 - hud.a) + hud.rgb;
    col = mix(col, heat, inside);
  }
  // A thin machined bezel with a light side and a dark side.
  if (uFull < 0.5) {
    float ring = (1.0 - smoothstep(0.6 * px, 1.8 * px, abs(sd))) * uShow;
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
  version: "2.0.0",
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
    notes: ["Supply heat, a greyscale map registered to image (black 0 °C, white 100 °C), for truthful results. Without it, brighter areas read as warmer.", "mode: full turns the whole stage thermal; the cursor still leaves heat.", "Images must be CORS-enabled, because the readout samples them.", "The built-in pair loads from the Outcraft site; self-host via globalThis.OUTCRAFT_ASSET_BASE."],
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
    const PW = 160, PH = 100;
    let probe: Float32Array | null = null;
    const measure = (img: HTMLImageElement, isMap: boolean) => {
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

    let width = 1, height = 1, cw = 8, ch = 8, dpr = 1, show = 0, lo = 0.05, hi = 0.95, spot = 0.21, held = 0, lastHud = -1;
    let plate: ReturnType<typeof makeCanvas> | null = null;
    const hot = { x: 0, y: 0, t: 0 };
    const lens = new Float32Array([0.3, 0.5]), from = new Float32Array(2), to = new Float32Array(2), res = new Float32Array(2), half = new Float32Array(2), range = new Float32Array(2), texel = new Float32Array(2);
    let px = 0.5, py = 0.5, wasInside = false;

    const cover = (): [number, number] => { const r = width / height / aspectTex; return r > 1 ? [1, 1 / r] : [r, 1]; };
    const tempAt = (u: number, v: number) => {
      if (!probe) return 0.21;
      const [sx, sy] = cover();
      const x = Math.max(0, Math.min(PW - 1, Math.round(((u - 0.5) * sx + 0.5) * PW - 0.5))), y = Math.max(0, Math.min(PH - 1, Math.round((0.5 - (v - 0.5) * sy) * PH - 0.5)));
      return probe[y * PW + x]!;
    };
    const degrees = (t: number) => (params.unit === "F" ? t * 180 + 32 : t * 100).toFixed(1);

    function drawHud() {
      // The readout is sized in stage pixels so its type stays constant whatever the lens size.
      const u = Math.max(1, dpr), W = Math.round(half[0]! * 2 * height), H = Math.round(half[1]! * 2 * height);
      if (W < 8 || H < 8) return;
      if (!plate || plate.canvas.width !== W || plate.canvas.height !== H) plate = makeCanvas(W, H);
      const { canvas, ctx: c } = plate;
      const pad = 16 * u, small = 10.5 * u, big = 21 * u;
      c.clearRect(0, 0, W, H);
      c.fillStyle = params.accent; c.strokeStyle = params.accent; c.lineWidth = 1.25 * u; c.textBaseline = "top";
      c.shadowColor = "rgba(0,0,0,0.55)"; c.shadowBlur = 5 * u;
      // Crosshair, open in the middle.
      const cx = W / 2, cy = H / 2;
      c.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { c.moveTo(cx + dx * 5 * u, cy + dy * 5 * u); c.lineTo(cx + dx * 15 * u, cy + dy * 15 * u); }
      c.stroke();
      c.textAlign = "left"; c.font = `500 ${big}px ${FONT_STACKS.mono}`;
      c.fillText(degrees(spot), pad, pad * 0.9);
      const w = c.measureText(degrees(spot)).width;
      c.font = `500 ${small}px ${FONT_STACKS.mono}`;
      c.fillText(`°${params.unit}`, pad + w + 4 * u, pad * 0.9 + 3 * u);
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
      if (hot.t > spot + 0.04) {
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
        lastHud = -1;
      },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 30), pt = frame.pointer, aspect = width / height, full = params.mode === "full";
        dpr = frame.dpr;
        const k = (r: number) => 1 - Math.exp(-dt * r);
        const active = pt.inside && pt.idle < 8;
        let tx = pt.x, ty = pt.y;
        if (!active) {
          // Idle: the camera is carried from one warm (or cold) thing to the next, and lingers at each.
          const s = frame.time / 3.4, i = Math.floor(s), f = Math.min(1, (s - i) * 2.2), e = f * f * (3 - 2 * f);
          const [sx, sy] = cover();
          const stop = (n: number): [number, number] => {
            const q = params.image ? [0.5 + Math.cos(n * 2.4) * 0.26, 0.5 + Math.sin(n * 1.7) * 0.22] : TOUR[n % TOUR.length]!;
            return [Math.max(0.12, Math.min(0.88, (q[0]! - 0.5) / sx + 0.5)), Math.max(0.12, Math.min(0.88, (q[1]! - 0.5) / sy + 0.5))];
          };
          const a = stop(i), b = stop(i + 1);
          tx = a[0] + (b[0] - a[0]) * e + Math.sin(frame.time * 1.1) * 0.004; ty = a[1] + (b[1] - a[1]) * e + Math.sin(frame.time * 1.7) * 0.005;
        }
        if (frame.index === 0) { lens[0] = tx; lens[1] = ty; }
        lens[0] = lens[0]! + (tx - lens[0]!) * k(active ? 16 : 5); lens[1] = lens[1]! + (ty - lens[1]!) * k(active ? 16 : 5);
        show += (ready - show) * k(5);
        if (full) { half[0] = aspect / 2; half[1] = 0.5; } else {
          half[1] = Math.min(params.size, (aspect * 0.46) / 1.3); half[0] = half[1] * 1.3;
        }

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
        const cxL = full ? 0.5 : lens[0]!, cyL = full ? 0.5 : lens[1]!;
        let min = 1, max = 0;
        for (let j = 0; j < 14; j++) for (let i = 0; i < 18; i++) {
          const u = cxL + (((i + 0.5) / 18) * 2 - 1) * half[0]! / aspect, v = cyL + (((j + 0.5) / 14) * 2 - 1) * half[1]!;
          if (u < 0 || u > 1 || v < 0 || v > 1) continue;
          const t = tempAt(u, v);
          if (t < min) min = t;
          if (t > max) { max = t; hot.x = u; hot.y = v; }
        }
        hot.t = max;
        if (!params.autoRange || max < min) { min = 0.02; max = 0.95; }
        if (touching && params.autoRange) max = Math.max(max, 0.2 + 0.15 * Math.min(1, held * 2));
        if (max - min < 0.12) { const mid = (max + min) / 2; min = mid - 0.05; max = mid + 0.07; }
        lo += (min - 0.01 - lo) * k(3.2); hi += (max + 0.01 - hi) * k(3.2);
        const under = tempAt(cxL, cyL);
        const seen = under + (Math.max(under, 0.345) - under) * Math.min(1, held);
        spot += (seen - spot) * k(9);
        if (full) { lens[0] = lens[1] = 0.5; }

        if (params.readout && (lastHud < 0 || frame.time - lastHud > 0.08 || frame.time < lastHud)) {
          lastHud = frame.time; drawHud();
        }
        res[0] = width; res[1] = height; range[0] = lo; range[1] = hi;
        ctx.output();
        render.use().uniforms({
          uTex: scene, uMap: map, uContact: contact.read, uHud: hud, uRamp: ramp, uRes: res, uLens: lens, uHalf: half, uRange: range,
          uAspect: aspect, uTexAspect: aspectTex, uHasMap: hasMap ? 1 : 0, uLines: params.resolution, uNoise: params.noise, uDetail: params.detail,
          uDim: full ? 0 : params.dim, uTime: frame.time, uFull: full ? 1 : 0, uShow: show, uCorner: 0.028, uReady: ready, uHudOn: params.readout ? show : 0,
        });
        gl.fullscreen();
      },
      dispose() { disposed = true; },
    };
  },
});
