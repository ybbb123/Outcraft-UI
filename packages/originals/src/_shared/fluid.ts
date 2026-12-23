/**
 * A stable-fluids velocity solver on the GPU: advection, vorticity confinement and a Jacobi
 * pressure projection. Originals that need real flow share it and carry their own fields along
 * with `velocity`. Velocity is stored in simulation texels per second.
 */
import type { Context } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HEADER, type PingPong, type RenderTarget } from "@outcraft/gl";

const FRAG = `${HEADER}in vec2 vUv; out vec4 o; uniform vec2 uTexel;
#define L vec2(vUv.x - uTexel.x, vUv.y)
#define R vec2(vUv.x + uTexel.x, vUv.y)
#define T vec2(vUv.x, vUv.y + uTexel.y)
#define B vec2(vUv.x, vUv.y - uTexel.y)
`;

const SPLAT = `${FRAG}
uniform sampler2D uV; uniform float uAspect, uRadius; uniform vec2 uFrom, uTo, uForce;
void main() {
  // A capsule, not a dot: fast strokes stay continuous between frames.
  vec2 s = vec2(uAspect, 1.0), p = (vUv - uFrom) * s, d = (uTo - uFrom) * s;
  p -= d * clamp(dot(p, d) / max(dot(d, d), 1e-8), 0.0, 1.0);
  o = vec4(texture(uV, vUv).xy + exp(-dot(p, p) / (uRadius * uRadius)) * uForce, 0.0, 1.0);
}`;
const CURL = `${FRAG}
uniform sampler2D uV;
void main() { o = vec4(0.5 * (texture(uV, R).y - texture(uV, L).y - texture(uV, T).x + texture(uV, B).x), 0.0, 0.0, 1.0); }`;
const CONFINE = `${FRAG}
uniform sampler2D uV, uCurl; uniform float uAmount, uDt;
void main() {
  float c = texture(uCurl, vUv).x;
  vec2 f = 0.5 * vec2(abs(texture(uCurl, T).x) - abs(texture(uCurl, B).x), abs(texture(uCurl, L).x) - abs(texture(uCurl, R).x));
  f = f / (length(f) + 1e-4) * uAmount * c;
  o = vec4(clamp(texture(uV, vUv).xy + f * uDt, -1200.0, 1200.0), 0.0, 1.0);
}`;
const DIVERGENCE = `${FRAG}
uniform sampler2D uV;
void main() {
  vec2 c = texture(uV, vUv).xy;
  float l = L.x < 0.0 ? -c.x : texture(uV, L).x, r = R.x > 1.0 ? -c.x : texture(uV, R).x;
  float t = T.y > 1.0 ? -c.y : texture(uV, T).y, b = B.y < 0.0 ? -c.y : texture(uV, B).y;
  o = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
}`;
const PRESSURE = `${FRAG}
uniform sampler2D uP, uDiv; uniform float uKeep;
void main() {
  o = vec4((uKeep * (texture(uP, L).x + texture(uP, R).x + texture(uP, T).x + texture(uP, B).x) - texture(uDiv, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}`;
const PROJECT = `${FRAG}
uniform sampler2D uP, uV;
void main() { o = vec4(texture(uV, vUv).xy - vec2(texture(uP, R).x - texture(uP, L).x, texture(uP, T).x - texture(uP, B).x), 0.0, 1.0); }`;
const ADVECT = `${FRAG}
uniform sampler2D uV; uniform float uDt, uDrag;
void main() { o = vec4(texture(uV, vUv - uDt * texture(uV, vUv).xy * uTexel).xy / (1.0 + uDrag * uDt), 0.0, 1.0); }`;

export interface Fluid {
  readonly velocity: RenderTarget;
  readonly texel: Float32Array;
  resize(width: number, height: number): void;
  /** Push the fluid along a stroke. Positions in UV, force in texels per second, radius in stage heights. */
  push(x0: number, y0: number, x1: number, y1: number, fx: number, fy: number, radius: number): void;
  step(dt: number, options: { swirl: number; drag: number; iterations?: number }): void;
}

export function createFluid(ctx: Context, base = { low: 96, medium: 128, high: 176 }): Fluid {
  const { gl } = ctx;
  if (!gl.caps.floatTargets) throw new Error("This Original requires float render targets");
  const make = (f: string) => gl.program(FULLSCREEN_VERTEX, f);
  const splat = make(SPLAT), curl = make(CURL), confine = make(CONFINE), divergence = make(DIVERGENCE), pressure = make(PRESSURE), project = make(PROJECT), advect = make(ADVECT);
  const v: PingPong = gl.pingPong(8, 8, { float: true, channels: 2 }), p: PingPong = gl.pingPong(8, 8, { float: true, channels: 1 });
  const div = gl.target(8, 8, { float: true, channels: 1, filter: "nearest" }), crl = gl.target(8, 8, { float: true, channels: 1, filter: "nearest" });
  const texel = new Float32Array(2), from = new Float32Array(2), to = new Float32Array(2), force = new Float32Array(2);
  let aspect = 1, w = 8, h = 8;
  return {
    get velocity() { return v.read; },
    texel,
    resize(width, height) {
      aspect = width / height;
      const n = base[ctx.quality];
      w = aspect >= 1 ? Math.round(n * aspect) : n; h = aspect >= 1 ? n : Math.round(n / aspect);
      v.resize(w, h); p.resize(w, h); div.resize(w, h); crl.resize(w, h);
      texel[0] = 1 / w; texel[1] = 1 / h;
    },
    push(x0, y0, x1, y1, fx, fy, radius) {
      from[0] = x0; from[1] = y0; to[0] = x1; to[1] = y1; force[0] = fx; force[1] = fy;
      gl.pass(splat, v.write, { uTexel: texel, uV: v.read, uAspect: aspect, uRadius: radius, uFrom: from, uTo: to, uForce: force });
      v.swap();
    },
    step(dt, { swirl, drag, iterations = 18 }) {
      gl.pass(curl, crl, { uTexel: texel, uV: v.read });
      gl.pass(confine, v.write, { uTexel: texel, uV: v.read, uCurl: crl, uAmount: swirl, uDt: dt }); v.swap();
      gl.pass(divergence, div, { uTexel: texel, uV: v.read });
      const n = ctx.quality === "low" ? Math.ceil(iterations * 0.6) : iterations;
      for (let i = 0; i < n; i++) { gl.pass(pressure, p.write, { uTexel: texel, uP: p.read, uDiv: div, uKeep: i === 0 ? 0.8 : 1 }); p.swap(); }
      gl.pass(project, v.write, { uTexel: texel, uP: p.read, uV: v.read }); v.swap();
      gl.pass(advect, v.write, { uTexel: texel, uV: v.read, uDt: dt, uDrag: drag }); v.swap();
    },
  };
}
