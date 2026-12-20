import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, NOISE, type PingPong } from "@outcraft/gl";
import { poster } from "../_shared/posters";
import { FIT, subject } from "../_shared/subject";

const schema = {
  subject: p.select("type", ["type", "landscape", "art", "product"] as const, { label: "Built-in subject", group: "Subject", description: "Used when no image is set." }),
  text: p.text("LIQUID\\nMATTER", { label: "Text", group: "Subject", maxLength: 60, description: "For the type subject. Use \\n for a line break." }),
  image: p.image("", { label: "Image", group: "Subject" }),
  fit: p.select("cover", ["cover", "contain"] as const, { label: "Fit", group: "Subject" }),
  strength: p.number(1, { min: 0, max: 3, step: 0.01, label: "Strength", group: "Liquid", description: "How far a stroke drags the picture." }),
  radius: p.number(0.12, { min: 0.03, max: 0.4, step: 0.005, label: "Brush", group: "Liquid" }),
  viscosity: p.number(0.6, { min: 0.05, max: 1, step: 0.01, label: "Viscosity", group: "Liquid", description: "Low: watery and fast. High: thick, like honey." }),
  heal: p.number(0.5, { min: 0, max: 2, step: 0.01, label: "Heal", group: "Liquid", description: "How quickly the picture settles back. 0 keeps every stroke." }),
  melt: p.number(0.25, { min: 0, max: 1.5, step: 0.01, label: "Ambient melt", group: "Liquid", description: "Slow flow even when nobody touches it." }),
  chroma: p.number(0.6, { min: 0, max: 2, step: 0.01, label: "Chromatic edge", group: "Look" }),
  sheen: p.number(0.7, { min: 0, max: 2, step: 0.01, label: "Sheen", group: "Look", description: "Specular light on the moving surface." }),
  background: p.color("#0a0a0c", { label: "Background", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const SIM = `${HEADER}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uState;
uniform vec2 uPointer, uPointerVel, uTexel;
uniform float uDt, uRadius, uStrength, uDamp, uHeal, uMelt, uTime, uAspect, uActive;
void main() {
  // No self-advection: on its own, without a pressure solve, velocity carrying itself forms shocks that tear the
  // image. The field is damped and diffused in place; the curl term supplies the flowing look.
  vec4 s = texture(uState, vUv);
  vec4 n = texture(uState, vUv + vec2(uTexel.x, 0.0)) + texture(uState, vUv - vec2(uTexel.x, 0.0))
         + texture(uState, vUv + vec2(0.0, uTexel.y)) + texture(uState, vUv - vec2(0.0, uTexel.y));
  s = mix(s, n * 0.25, 0.45);
  // Offsets drift along the local flow, which reads as liquid without the instability.
  s.zw = mix(s.zw, texture(uState, vUv - s.xy * uDt * 0.5).zw, 0.5);
  vec2 vel = s.xy * uDamp;
  vec2 d = (vUv - uPointer) * vec2(uAspect, 1.0);
  float w = exp(-dot(d, d) / (uRadius * uRadius));
  vel += uPointerVel * w * uStrength * uActive * 0.45;
  vec3 c = curl(vec3(vUv * vec2(uAspect, 1.0) * 1.6, uTime * 0.07));
  vel += c.xy * uMelt * 0.05;
  vec2 off = s.zw + vel * uDt * 0.35;
  off *= exp(-uHeal * uDt);
  // Soft-limit the offset so heavy strokes stretch instead of tearing.
  off = off / (1.0 + length(off) * 2.5);
  o = vec4(clamp(vel, -3.0, 3.0), off);
}`;

const RENDER = `${HEADER}${HASH}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uState, uTex;
uniform vec2 uRes, uTexel;
uniform float uTexAspect, uContain, uChroma, uSheen;
uniform vec3 uBg;
vec3 pick(vec2 uv) {
  vec2 t = fitUv(uv, uRes.x / uRes.y, uTexAspect, uContain);
  return mix(uBg, texture(uTex, t).rgb, inside01(t));
}
void main() {
  vec2 off = texture(uState, vUv).zw;
  float m = length(off);
  vec2 ca = off * uChroma * 0.12;
  vec3 col = vec3(pick(vUv - off - ca).r, pick(vUv - off).g, pick(vUv - off + ca).b);
  // Surface normal from the offset field's slope: light skates across moving liquid.
  float l = length(texture(uState, vUv + vec2(uTexel.x, 0.0)).zw), r = length(texture(uState, vUv - vec2(uTexel.x, 0.0)).zw);
  float u = length(texture(uState, vUv + vec2(0.0, uTexel.y)).zw), b = length(texture(uState, vUv - vec2(0.0, uTexel.y)).zw);
  vec3 n = normalize(vec3((r - l) * 40.0, (b - u) * 40.0, 1.0));
  float spec = pow(max(dot(n, normalize(vec3(-0.4, 0.6, 1.0))), 0.0), 48.0) * smoothstep(0.0, 0.03, m);
  col += spec * uSheen * 0.9;
  col *= 1.0 - smoothstep(0.02, 0.25, m) * 0.12 * (1.0 - n.z);
  o = vec4(col + (hash12(vUv * uRes) - 0.5) / 255.0, 1.0);
}`;

export const liquidDistortion = defineOriginal({
  slug: "liquid-distortion",
  name: "Liquid Distortion",
  tagline: "Drag a finger through the picture and it flows like liquid.",
  description:
    "A self-advecting velocity field, painted by the cursor and stirred by slow curl noise, accumulates a displacement field that smears the subject like paint on wet glass. Viscosity sets how thick it feels, heal sets how fast it settles back, and the displacement's own slope lights a moving specular sheen with chromatic edges.",
  medium: "WebGL2 · semi-Lagrangian advection · displacement field · specular sheen",
  version: "1.0.0",
  tags: {
    mood: ["sensual", "playful", "editorial", "fluid"],
    capability: ["image", "typography", "simulation", "shader"],
    interaction: ["cursor", "touch", "drag", "ambient"],
    use: ["hero image", "editorial cover", "portfolio", "fashion", "music release"],
  },
  cost: "medium",
  schema,
  presets: {
    mercury: {},
    honey: { viscosity: 0.92, heal: 0.25, subject: "landscape", sheen: 1.1, chroma: 0.3 },
    watercolour: { viscosity: 0.25, heal: 0.08, subject: "art", melt: 0.6, chroma: 0.2, sheen: 0.2 },
    vinyl: { subject: "type", text: "SIDE\\nA", strength: 1.6, chroma: 1.4, sheen: 1.4, background: "#050505" },
    "still life": { melt: 0, heal: 1.2, viscosity: 0.5 },
  },
  reducedMotion: "static",
  fallback: "linear-gradient(135deg, #315bff, #8fb3ff 50%, #0a0a0c)",
  guidance: {
    summary: "Turns an image or headline into a liquid surface the cursor can smear.",
    use: ["Editorial and fashion heroes", "Album and release pages", "Portfolio covers", "Big type that invites play"],
    avoid: ["Images with text that must stay readable", "Small thumbnails (the brush is relative to the surface)"],
    notes: ["Set heal to 0 to make strokes permanent (a finger-painting toy).", "The simulation runs at quarter resolution; the image is sampled at full resolution, so it stays sharp.", "Reduced motion shows the still subject; strokes still work but do not flow on their own."],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    if (!gl.caps.floatTargets) throw new Error("Liquid Distortion requires float render targets");
    let params: Params = initial;
    const sim = gl.program(FULLSCREEN_VERTEX, SIM);
    const render = gl.program(FULLSCREEN_VERTEX, RENDER);
    const subj = subject(ctx);
    let state: PingPong | null = null;
    let width = 1, height = 1, sw = 1, sh = 1;
    const res = new Float32Array(2), texel = new Float32Array(2), ptr = new Float32Array(2), pvel = new Float32Array(2);
    let lastX = 0.5, lastY = 0.5;

    const sync = () => subj.sync(params.image, `${params.subject}|${params.text}`, () =>
      poster(params.subject, 1600, 1100, { text: params.text, seed: params.subject === "art" ? 3 : 0 }));
    sync();

    return {
      resize(w, h) {
        width = w; height = h;
        sw = Math.max(32, Math.round(w / 4)); sh = Math.max(32, Math.round(h / 4));
        if (!state) state = gl.pingPong(sw, sh, { float: true, filter: "linear" });
        else state.resize(sw, sh);
      },
      update(next, changed) {
        params = next;
        if (changed.some(k => k === "image" || k === "subject" || k === "text")) sync();
      },
      frame(frame) {
        if (!state) return;
        const dt = Math.min(frame.delta, 1 / 30);
        const pt = frame.pointer;
        // Pointer velocity in UV/s, from position deltas so touch and mouse behave the same.
        const vx = dt > 0 ? (pt.x - lastX) / dt : 0, vy = dt > 0 ? (pt.y - lastY) / dt : 0;
        lastX = pt.x; lastY = pt.y;
        ptr[0] = pt.x; ptr[1] = pt.y;
        pvel[0] = Math.max(-3, Math.min(3, vx)); pvel[1] = Math.max(-3, Math.min(3, vy));
        texel[0] = 1 / sw; texel[1] = 1 / sh;
        if (dt > 0) {
          gl.pass(sim, state.write, {
            uState: state.read, uPointer: ptr, uPointerVel: pvel, uTexel: texel, uDt: dt,
            uRadius: params.radius, uStrength: params.strength, uDamp: Math.exp(-(1.05 - params.viscosity) * 6 * dt) ** 1,
            uHeal: params.heal, uMelt: ctx.reducedMotion ? 0 : params.melt, uTime: frame.time, uAspect: width / height,
            uActive: pt.inside && pt.idle < 0.2 ? 1 : 0,
          }, sw, sh);
          state.swap();
        }
        res[0] = width; res[1] = height;
        ctx.output();
        render.use().uniforms({
          uState: state.read, uTex: subj.texture, uRes: res, uTexel: texel,
          uTexAspect: subj.aspect, uContain: params.fit === "contain" ? 1 : 0,
          uChroma: params.chroma, uSheen: params.sheen, uBg: rgb(params.background),
        });
        gl.fullscreen();
      },
    };
  },
});
