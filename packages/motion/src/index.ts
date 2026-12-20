/**
 * @outcraft/motion — frame-rate independent motion primitives.
 * Pure functions and tiny stateful objects; no DOM, no timers, no allocation per step.
 */

export const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number) => (a === b ? 0 : (v - a) / (b - a));
export const remap = (v: number, a: number, b: number, c: number, d: number, clamped = true) =>
  lerp(c, d, clamped ? clamp(invLerp(a, b, v)) : invLerp(a, b, v));
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp(invLerp(a, b, v));
  return t * t * (3 - 2 * t);
};

/**
 * Exponential smoothing that behaves identically at 30, 60 or 144 fps.
 * `lambda` ≈ how many "e-folds" per second (higher = snappier).
 */
export const damp = (current: number, target: number, lambda: number, dt: number) =>
  lerp(current, target, 1 - Math.exp(-lambda * dt));

export interface SpringConfig {
  /** Stiffness (k). */
  stiffness?: number;
  /** Damping (c). */
  damping?: number;
  mass?: number;
  /** Below this distance and speed the spring snaps to rest. */
  precision?: number;
}

export const springPresets = {
  gentle: { stiffness: 120, damping: 14, mass: 1 },
  snappy: { stiffness: 420, damping: 30, mass: 1 },
  wobbly: { stiffness: 180, damping: 8, mass: 1 },
  slow: { stiffness: 60, damping: 16, mass: 1 },
} as const satisfies Record<string, SpringConfig>;

/**
 * A damped harmonic oscillator integrated with sub-stepped semi-implicit Euler.
 * Stable for any `dt` (large frames are split into ≤ 1/240 s steps).
 */
export class Spring {
  value: number;
  velocity = 0;
  target: number;
  stiffness: number;
  damping: number;
  mass: number;
  precision: number;

  constructor(value = 0, config: SpringConfig = springPresets.gentle) {
    this.value = value;
    this.target = value;
    this.stiffness = config.stiffness ?? 120;
    this.damping = config.damping ?? 14;
    this.mass = config.mass ?? 1;
    this.precision = config.precision ?? 1e-4;
  }

  get resting() {
    return Math.abs(this.velocity) < this.precision && Math.abs(this.target - this.value) < this.precision;
  }

  set(target: number) {
    this.target = target;
    return this;
  }

  /** Jump to a value with no motion. */
  snap(value: number) {
    this.value = this.target = value;
    this.velocity = 0;
    return this;
  }

  /** Add an instantaneous velocity kick. */
  impulse(v: number) {
    this.velocity += v;
    return this;
  }

  step(dt: number) {
    if (this.resting) {
      this.value = this.target;
      this.velocity = 0;
      return this.value;
    }
    const steps = Math.max(1, Math.ceil(Math.min(dt, 0.1) * 240));
    const h = Math.min(dt, 0.1) / steps;
    for (let i = 0; i < steps; i++) {
      const force = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
      this.velocity += (force / this.mass) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }
}

/** Analytic spring response, x(t) for a unit step from 0 → 1. Useful for CSS/linear() export. */
export function springCurve(config: SpringConfig, t: number) {
  const k = config.stiffness ?? 120, c = config.damping ?? 14, m = config.mass ?? 1;
  const w0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  if (zeta === 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  const r1 = -w0 * (zeta - Math.sqrt(zeta * zeta - 1));
  const r2 = -w0 * (zeta + Math.sqrt(zeta * zeta - 1));
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}

/** Sample a spring into a CSS `linear()` easing string, settling within `duration` seconds. */
export function springToCSS(config: SpringConfig, duration = 1, samples = 40) {
  const points: string[] = [];
  for (let i = 0; i <= samples; i++) points.push(springCurve(config, (i / samples) * duration).toFixed(4).replace(/\.?0+$/, "") || "0");
  return `linear(${points.join(", ")})`;
}

/** Cubic-bezier easing identical to CSS `cubic-bezier()`, solved with Newton + bisection. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) return sampleY(t);
      const d = slopeX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0, hi = 1;
    t = x;
    while (hi - lo > 1e-6) {
      if (sampleX(t) < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return sampleY(t);
  };
}

export const ease = {
  linear: (t: number) => t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outExpo: (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutExpo: (t: number) => (t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2),
  /** Outcraft house curve — fast attack, long graceful settle. */
  craft: cubicBezier(0.16, 1, 0.3, 1),
} as const;

/** Stagger helper: progress of item `i` of `n` given overall progress `t` and overlap 0..1. */
export function stagger(t: number, i: number, n: number, overlap = 0.6) {
  if (n <= 1) return clamp(t);
  const span = 1 / (n - (n - 1) * overlap);
  const start = i * span * (1 - overlap);
  return clamp((t - start) / span);
}

export interface Keyframe {
  at: number;
  value: number;
  ease?: (t: number) => number;
}

/** Evaluate a piecewise keyframe track at time/progress `t`. Keyframes must be sorted by `at`. */
export function track(keys: readonly Keyframe[], t: number) {
  if (keys.length === 0) return 0;
  const first = keys[0]!;
  if (t <= first.at) return first.value;
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i]!;
    if (t <= b.at) {
      const a = keys[i - 1]!;
      const local = invLerp(a.at, b.at, t);
      return lerp(a.value, b.value, (b.ease ?? ease.inOutCubic)(local));
    }
  }
  return keys[keys.length - 1]!.value;
}

/**
 * Scroll progress of an element through the viewport, 0 when its top meets the
 * viewport bottom, 1 when its bottom meets the viewport top. Pure: pass rects in.
 */
export function viewProgress(rectTop: number, rectHeight: number, viewportHeight: number) {
  return clamp((viewportHeight - rectTop) / (viewportHeight + rectHeight));
}
