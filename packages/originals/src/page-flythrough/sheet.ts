/**
 * The sheet: a page tipped back into a curve. `s` is distance along the page away from the reader (up the page),
 * in CSS pixels. The near end lies like a floor, the far end stands up like a wall, and at `t = 0` it is flat.
 * GLSL and TypeScript run the same closed form, so WebGL and CSS agree to the pixel.
 */
export interface Pose {
  /** Stage size, lens (camera distance) and camera shift, in CSS pixels. */
  W: number; H: number; lens: number; pan: number;
  /** Tilt of the floor and of the far wall, radians. Both 0 when flat. */
  floor: number; wall: number; near: number;
  /** Screen height of the anchor line and how far the camera stands back. */
  anchor: number; back: number;
}

const sinc = (x: number) => (Math.abs(x) < 1e-4 ? 1 : Math.sin(x) / x);

/** Distances along the page, in stage heights, where the floor starts and stops bending. */
export const FAR = [0.22, 1.85] as const, NEAR = [0.6, 1.15] as const;

function run(s: number, a: number, b: number, from: number, to: number): [number, number] {
  const m = Math.min(s, from);
  let y = m * Math.cos(a), z = m * Math.sin(a);
  if (s > from) {
    const u = Math.min(s, to) - from, d = (((b - a) / (to - from)) * u) / 2;
    y += u * sinc(d) * Math.cos(a + d); z += u * sinc(d) * Math.sin(a + d);
  }
  if (s > to) { y += (s - to) * Math.cos(b); z += (s - to) * Math.sin(b); }
  return [y, z];
}

/** Height (up) and depth (toward the reader) of the point `s` along the sheet. */
export function sheetAt(p: Pose, s: number): [number, number] {
  const [y, z] = s >= 0 ? run(s, p.floor, p.wall, FAR[0] * p.H, FAR[1] * p.H) : run(-s, p.floor, p.near, NEAR[0] * p.H, NEAR[1] * p.H);
  const k = s >= 0 ? 1 : -1;
  return [p.H / 2 - p.anchor + k * y, -k * z - p.back];
}

export const SHEET_GLSL = /* glsl */ `
uniform vec4 uStage; // width, height, lens, pan
uniform vec3 uTilt;  // floor, wall, near
uniform vec2 uCam;   // anchor, back
float sinc(float x) { return abs(x) < 1e-4 ? 1.0 : sin(x) / x; }
vec2 run(float s, float a, float b, float from, float to) {
  float m = min(s, from); vec2 r = m * vec2(cos(a), sin(a));
  if (s > from) { float u = min(s, to) - from, d = (b - a) / (to - from) * u * 0.5; r += u * sinc(d) * vec2(cos(a + d), sin(a + d)); }
  if (s > to) r += (s - to) * vec2(cos(b), sin(b));
  return r;
}
vec2 sheetAt(float s) {
  vec2 r = s >= 0.0 ? run(s, uTilt.x, uTilt.y, ${FAR[0]} * uStage.y, ${FAR[1]} * uStage.y) : -run(-s, uTilt.x, uTilt.z, ${NEAR[0]} * uStage.y, ${NEAR[1]} * uStage.y);
  return vec2(uStage.y * 0.5 - uCam.x + r.x, -r.y - uCam.y);
}
/** World point (x from the centre, y up, z toward the reader) to clip space. */
vec4 project(vec3 p) {
  float w = (uStage.z - p.z) / uStage.z;
  return vec4((p.x - uStage.w + uStage.w * w) * 2.0 / uStage.x, p.y * 2.0 / uStage.y, 0.0, w);
}`;

export type Point = [x: number, y: number, z: number];
export const projectClip = (p: Pose, [x, y, z]: Point): [number, number, number, number] => {
  const w = (p.lens - z) / p.lens;
  return [((x - p.pan + p.pan * w) * 2) / p.W, (y * 2) / p.H, 0, w];
};
/** World point to stage pixels, with its scale. */
export const projectPx = (p: Pose, [x, y, z]: Point) => {
  const w = (p.lens - z) / p.lens;
  return { x: p.W / 2 + p.pan + (x - p.pan) / w, y: p.H / 2 - y / w, k: 1 / w };
};

/**
 * The `matrix3d()` that carries a block from where it lies in the page (`ox`, `oy` in stage pixels) onto the sheet:
 * its top edge on `top`, its bottom edge on `bottom`. The perspective is inside the matrix, so no ancestor needs any.
 */
export function blockMatrix(p: Pose, h: number, top: Point, bottom: Point, ox: number, oy: number): string {
  const cx = p.W / 2 + p.pan - ox, cy = p.H / 2 - oy;
  const w0 = (p.lens - top[2]) / p.lens, wv = -(bottom[2] - top[2]) / h / p.lens;
  const n = [1, 0, 0, 0, cx * wv + (bottom[0] - top[0]) / h, cy * wv - (bottom[1] - top[1]) / h, 0, wv, 0, 0, 1, 0, cx * w0 + top[0] - p.pan, cy * w0 - top[1], 0, w0];
  return `matrix3d(${n.map(v => (Math.abs(v) < 1e-9 ? 0 : +v.toFixed(7))).join(",")})`;
}
