import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER } from "@outcraft/gl";
import { poster } from "../_shared/posters";
import { FIT, subject } from "../_shared/subject";

const schema = {
  subject: p.select("type", ["type", "landscape", "art", "product", "portrait"] as const, { label: "Built-in subject", group: "Subject" }),
  text: p.text("SLIT\\nSCAN", { label: "Text", group: "Subject", maxLength: 40, description: "For the type subject. Use \\n for a line break." }),
  image: p.image("", { label: "Image", group: "Subject" }),
  axis: p.select("rows", ["rows", "columns", "radial", "cursor"] as const, { label: "Slit", group: "Time", description: "Which way time is smeared: each row, column or ring of the frame shows a different moment." }),
  lag: p.number(1.2, { min: 0.1, max: 3.5, step: 0.05, label: "Time span", group: "Time", description: "Seconds of history spread across the frame." }),
  drive: p.select("scroll", ["scroll", "pointer", "drift"] as const, { label: "Motion", group: "Time", description: "What moves the picture: page scroll, the cursor, or a slow drift. Scroll and pointer fall back to drift when idle." }),
  amount: p.number(1, { min: 0, max: 3, step: 0.01, label: "Motion amount", group: "Time" }),
  twist: p.number(0.4, { min: 0, max: 2, step: 0.01, label: "Twist", group: "Time", description: "Rotation and zoom mixed into the motion." }),
  smear: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Smear", group: "Look", description: "Motion blur between neighbouring moments." }),
  scanline: p.boolean(true, { label: "Scan line", group: "Look", description: "A faint line marking 'now'." }),
  background: p.color("#0b0b0e", { label: "Background", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const HISTORY = 256, RATE = 60;

const FRAGMENT = `${HEADER}${HASH}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uTex, uHist;
uniform vec2 uRes, uPointer;
uniform float uHead, uLag, uAxis, uSmear, uScan, uTexAspect;
uniform vec3 uBg;

vec2 mirror(vec2 uv) { return 1.0 - abs(1.0 - mod(uv, 2.0)); }

vec3 at(float delay) {
  float idx = uHead - delay * ${RATE}.0;
  vec4 h = texture(uHist, vec2((idx + 0.5) / ${HISTORY}.0, 0.5));
  float aspect = uRes.x / uRes.y;
  vec2 c = (vUv - 0.5) * vec2(aspect, 1.0);
  float cs = cos(h.w), sn = sin(h.w);
  c = mat2(cs, -sn, sn, cs) * c / h.z;
  vec2 uv = c / vec2(aspect, 1.0) + 0.5 + h.xy;
  vec2 t = fitUv(uv, aspect, uTexAspect, 0.0);
  return texture(uTex, mirror(t)).rgb;
}

void main() {
  float aspect = uRes.x / uRes.y;
  float k;
  if (uAxis < 0.5) k = 1.0 - vUv.y;
  else if (uAxis < 1.5) k = vUv.x;
  else if (uAxis < 2.5) k = length((vUv - 0.5) * vec2(aspect, 1.0)) / 0.75;
  else k = length((vUv - uPointer) * vec2(aspect, 1.0)) / 0.9;
  float d = clamp(k, 0.0, 1.0) * uLag;
  float dStep = uSmear * 0.06;
  vec3 col = at(d) * 0.5 + (at(max(d - dStep, 0.0)) + at(d + dStep)) * 0.25;
  // 'Now' is where the delay is zero.
  if (uScan > 0.5) {
    float px = 1.5 / uRes.y;
    float line = 1.0 - smoothstep(0.0, px * 1.5, abs(k) * (uAxis < 1.5 ? 1.0 : 0.75));
    if (uAxis > 1.5) line = 1.0 - smoothstep(0.0, 0.004, k);
    col = mix(col, vec3(1.0), line * 0.35);
  }
  o = vec4(col + (hash12(vUv * uRes) - 0.5) / 255.0, 1.0);
}`;

const AXES = { rows: 0, columns: 1, radial: 2, cursor: 3 } as const;

export const slitScanScroll = defineOriginal({
  slug: "slit-scan-scroll",
  name: "Slit-Scan Scroll",
  tagline: "Every row of the picture lives a moment in the past.",
  description:
    "The photographic slit-scan, live. The picture moves with page scroll, the cursor or a slow drift, and every row (or column, ring, or distance from the cursor) shows it a little later than the last, so motion bends and stretches the image like time-lapse rubber and settles back in a sweep when it stops. It stores motion, not frames, so seconds of history cost almost nothing.",
  medium: "WebGL2 · motion-history buffer · time-displaced sampling",
  version: "1.0.0",
  tags: {
    mood: ["experimental", "editorial", "hypnotic", "cinematic"],
    capability: ["image", "typography", "time", "shader"],
    interaction: ["scroll", "cursor", "ambient"],
    use: ["editorial hero", "music release", "art direction", "portfolio", "scroll story"],
  },
  cost: "low",
  schema,
  presets: {
    rows: {},
    columns: { axis: "columns", subject: "landscape" },
    vortex: { axis: "radial", twist: 1.4, subject: "art", lag: 2 },
    "cursor time": { axis: "cursor", drive: "pointer", lag: 1.8, subject: "portrait" },
    "long exposure": { lag: 3.2, smear: 1, amount: 0.6, scanline: false },
  },
  reducedMotion: "static",
  fallback: "repeating-linear-gradient(180deg, #0b0b0e 0 6px, #1b1d2a 6px 12px)",
  guidance: {
    summary: "Slit-scan time displacement: rows of the image show different moments as it moves with scroll or cursor.",
    use: ["Editorial and art-directed heroes", "Music and fashion pages", "Scroll stories where motion should feel physical"],
    avoid: ["Images that must stay legible while moving", "Busy layouts with lots of overlaid text"],
    notes: ["drive: scroll reads the page's own scroll; in a fixed preview it drifts on its own.", "Bold type and high-contrast images show the effect best.", "Reduced motion: the still picture."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    let params: Params = initial;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const subj = subject(ctx);
    const hist = gl.texture({ float: true, filter: "linear", wrap: "repeat", width: HISTORY, height: 1 });
    const data = new Float32Array(HISTORY * 4);
    for (let i = 0; i < HISTORY; i++) data[i * 4 + 2] = 1;
    let head = 0, acc = 0, width = 1, height = 1;
    let ox = 0, oy = 0, zoom = 1, rot = 0, vx = 0, vy = 0;
    let lastScroll = typeof window !== "undefined" ? window.scrollY : 0, idle = 10, t = 0;
    const res = new Float32Array(2), ptr = new Float32Array([0.5, 0.5]);
    const sync = () => subj.sync(params.image, `${params.subject}|${params.text}`, () =>
      poster(params.subject, 1400, 1100, { text: params.text, seed: params.subject === "art" ? 5 : 2 }));
    sync();

    return {
      resize(w, h) { width = w; height = h; },
      update(next, changed) { params = next; if (changed.some(k => k === "image" || k === "subject" || k === "text")) sync(); },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 20);
        t += dt;
        const pt = frame.pointer;
        // Motion source.
        let tx = 0, ty = 0;
        const sy = window.scrollY, ds = sy - lastScroll;
        lastScroll = sy;
        if (params.drive === "scroll" && Math.abs(ds) > 0.5) { vy += (ds / Math.max(1, window.innerHeight)) * 1.6 * params.amount; idle = 0; }
        if (params.drive === "pointer" && pt.inside && pt.idle < 0.3) {
          tx = (pt.x - 0.5) * 0.5 * params.amount; ty = (pt.y - 0.5) * -0.5 * params.amount; idle = 0;
        }
        idle += dt;
        const drift = Math.min(1, Math.max(0, (idle - 1.5) / 1.5)) * (ctx.reducedMotion ? 0 : 1);
        // Fast enough that the time span across the frame reads as visible bending.
        tx += Math.sin(t * 0.9) * 0.18 * params.amount * drift;
        ty += Math.sin(t * 0.61 + 1) * 0.14 * params.amount * drift;
        // Scroll adds momentum that decays; pointer and drift are springs.
        oy += vy * dt * 6; vy *= Math.exp(-dt * 3);
        ox += (tx - ox) * (1 - Math.exp(-dt * 4));
        oy += (ty - oy) * (1 - Math.exp(-dt * 1.5)) * (params.drive === "scroll" ? 0.35 : 1);
        const tw = params.twist;
        zoom = 1 + (Math.sin(t * 0.31) * 0.06 * drift + Math.abs(vy) * 0.08) * tw;
        rot = (Math.sin(t * 0.19) * 0.08 * drift + (ox * 0.4)) * tw;
        // Write history at a fixed rate so the time span is frame-rate independent.
        acc += dt;
        while (acc >= 1 / RATE) {
          acc -= 1 / RATE;
          head = (head + 1) % HISTORY;
          data[head * 4] = ox; data[head * 4 + 1] = oy; data[head * 4 + 2] = zoom; data[head * 4 + 3] = rot;
        }
        hist.upload(data, HISTORY, 1);
        res[0] = width; res[1] = height;
        ptr[0] = ptr[0]! + (pt.x - ptr[0]!) * (1 - Math.exp(-dt * 8)); ptr[1] = ptr[1]! + (pt.y - ptr[1]!) * (1 - Math.exp(-dt * 8));
        ctx.output();
        program.use().uniforms({
          uTex: subj.texture, uHist: hist, uRes: res, uPointer: ptr, uHead: head, uLag: Math.min(params.lag, (HISTORY - 4) / RATE),
          uAxis: AXES[params.axis], uSmear: params.smear, uScan: params.scanline ? 1 : 0, uTexAspect: subj.aspect, uBg: rgb(params.background),
        });
        gl.fullscreen();
      },
    };
  },
});
