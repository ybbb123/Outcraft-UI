/**
 * Minimal 3D math for Originals that place things in space. Column-major 4×4 matrices
 * (the layout WebGL and CSS `matrix3d()` both expect). Allocation-free when given `out`.
 */

export type V3 = [number, number, number];
export type M4 = Float32Array;

export const v3 = {
  add: (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s],
  addScaled: (a: V3, b: V3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a: V3) => Math.hypot(a[0], a[1], a[2]),
  norm: (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};

export const m4 = () => identity(new Float32Array(16));

export function identity(out: M4): M4 {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}

/** out = a · b */
export function multiply(out: M4, a: M4, b: M4): M4 {
  const r = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let row = 0; row < 4; row++) {
    r[c * 4 + row] = a[row]! * b[c * 4]! + a[4 + row]! * b[c * 4 + 1]! + a[8 + row]! * b[c * 4 + 2]! + a[12 + row]! * b[c * 4 + 3]!;
  }
  out.set(r);
  return out;
}

/** A frame matrix from basis vectors and an origin (local → world). */
export function frame(out: M4, x: V3, y: V3, z: V3, o: V3): M4 {
  out[0] = x[0]; out[1] = x[1]; out[2] = x[2]; out[3] = 0;
  out[4] = y[0]; out[5] = y[1]; out[6] = y[2]; out[7] = 0;
  out[8] = z[0]; out[9] = z[1]; out[10] = z[2]; out[11] = 0;
  out[12] = o[0]; out[13] = o[1]; out[14] = o[2]; out[15] = 1;
  return out;
}

/** View matrix (world → camera) for a camera at `eye` looking along `dir` with approximate `up`. */
export function view(out: M4, eye: V3, dir: V3, up: V3): M4 {
  const f = v3.norm(dir);
  const s = v3.norm(v3.cross(f, up));
  const u = v3.cross(s, f);
  out[0] = s[0]; out[4] = s[1]; out[8] = s[2];
  out[1] = u[0]; out[5] = u[1]; out[9] = u[2];
  out[2] = -f[0]; out[6] = -f[1]; out[10] = -f[2];
  out[3] = out[7] = out[11] = 0;
  out[12] = -v3.dot(s, eye); out[13] = -v3.dot(u, eye); out[14] = v3.dot(f, eye); out[15] = 1;
  return out;
}

/** Perspective projection from a focal factor `f` (1 / tan(fovY / 2)). */
export function perspective(out: M4, f: number, aspect: number, near: number, far: number): M4 {
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

export function rotationX(out: M4, a: number): M4 {
  identity(out);
  const c = Math.cos(a), s = Math.sin(a);
  out[5] = c; out[6] = s; out[9] = -s; out[10] = c;
  return out;
}

export function transformPoint(m: M4, p: V3): V3 {
  const w = m[3]! * p[0] + m[7]! * p[1] + m[11]! * p[2] + m[15]!;
  return [
    (m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2] + m[12]!) / w,
    (m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2] + m[13]!) / w,
    (m[2]! * p[0] + m[6]! * p[1] + m[10]! * p[2] + m[14]!) / w,
  ];
}

/**
 * CSS `matrix3d()` that places an element (local CSS px, y down) with the world matrix
 * `model`, seen by a camera `viewM`, inside a container with `perspective: lens px`.
 * The same `viewM` with `perspective(f = 2 · lens / height)` in WebGL lines up exactly.
 */
export function cssMatrix(viewM: M4, model: M4, lens: number): string {
  const vm = multiply(new Float32Array(16), viewM, model);
  // S · VM · S with S = diag(1, -1, 1), then translate z by the lens.
  const m = vm;
  m[1] = -m[1]!; m[5] = -m[5]!; m[9] = -m[9]!; m[13] = -m[13]!; // left S: negate row 1
  m[4] = -m[4]!; m[5] = -m[5]!; m[6] = -m[6]!; m[7] = -m[7]!;    // right S: negate column 1
  // T(0, 0, lens): row 2 += lens · row 3
  for (let c = 0; c < 4; c++) m[c * 4 + 2] = m[c * 4 + 2]! + lens * m[c * 4 + 3]!;
  let out = "matrix3d(";
  for (let i = 0; i < 16; i++) out += (i ? "," : "") + (Math.abs(m[i]!) < 1e-9 ? 0 : +m[i]!.toFixed(6));
  return out + ")";
}
