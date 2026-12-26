/**
 * Procedural 3D objects and model loading for particle Originals.
 * Every sampler fills `count` xyzw slots (w = per-particle random) centred on the origin,
 * sized to radius `r`.
 */

export type ObjectShape = "torus-knot" | "helix" | "dna" | "cube" | "spiral-shell" | "wave";

type Rand = () => number;
type Vec3 = [number, number, number];

const tilt = (x: number, y: number, z: number, a: number): Vec3 => {
  const c = Math.cos(a), s = Math.sin(a);
  return [x, y * c - z * s, y * s + z * c];
};

/** Point on a tube of radius `t` around a curve, using a numeric frame. */
function onTube(curve: (u: number) => Vec3, u: number, t: number, angle: number): Vec3 {
  const e = 1e-3;
  const a = curve(u), b = curve(u + e);
  let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
  const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
  // Any vector not parallel to the tangent gives a stable normal.
  let nx = -ty, ny = tx, nz = 0;
  if (Math.abs(tz) > 0.9) { nx = 0; ny = -tz; nz = ty; }
  const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
  const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
  const c = Math.cos(angle) * t, s = Math.sin(angle) * t;
  return [a[0] + nx * c + bx * s, a[1] + ny * c + by * s, a[2] + nz * c + bz * s];
}

export function fillObject(shape: ObjectShape, r: number, count: number, out: Float32Array, random: Rand) {
  for (let i = 0; i < count; i++) {
    const u = random(), v = random(), w = random();
    let p: Vec3;
    switch (shape) {
      case "torus-knot": {
        const P = 2, Q = 3, s = r * 0.36;
        const knot = (k: number): Vec3 => {
          const a = k * Math.PI * 2;
          const q = 2 + Math.cos(Q * a);
          return [q * Math.cos(P * a) * s, q * Math.sin(P * a) * s, -Math.sin(Q * a) * s];
        };
        p = onTube(knot, u, r * 0.11 * Math.sqrt(w), v * Math.PI * 2);
        p = tilt(p[0], p[1], p[2], 0.5);
        break;
      }
      case "helix": {
        const turns = 4.5, h = r * 2.1;
        const coil = (k: number): Vec3 => [Math.cos(k * turns * Math.PI * 2) * r * 0.55, (k - 0.5) * h, Math.sin(k * turns * Math.PI * 2) * r * 0.55];
        p = onTube(coil, u, r * 0.12 * Math.sqrt(w), v * Math.PI * 2);
        p = tilt(p[0], p[1], p[2], 0.25);
        break;
      }
      case "dna": {
        const turns = 2.4, h = r * 2.2, R = r * 0.42;
        const strand = (k: number, phase: number): Vec3 => {
          const a = k * turns * Math.PI * 2 + phase;
          return [Math.cos(a) * R, (k - 0.5) * h, Math.sin(a) * R];
        };
        if (w < 0.72) {
          // Two backbones, half a turn apart.
          const phase = random() < 0.5 ? 0 : Math.PI;
          p = onTube(k => strand(k, phase), u, r * 0.07 * Math.sqrt(random()), v * Math.PI * 2);
        } else {
          // Base-pair rungs at regular steps along the helix.
          const rungs = 34, k = (Math.floor(u * rungs) + 0.5) / rungs;
          const a = strand(k, 0), b = strand(k, Math.PI), t = v;
          const j = (random() - 0.5) * r * 0.035;
          p = [a[0] + (b[0] - a[0]) * t + j, a[1] + j, a[2] + (b[2] - a[2]) * t + j];
        }
        p = tilt(p[0], p[1], p[2], 0.35);
        // Lie the molecule on a diagonal so it reads in landscape frames.
        const c = Math.cos(-0.9), s = Math.sin(-0.9);
        p = [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
        break;
      }
      case "cube": {
        const h = r * 0.62;
        if (w < 0.35) {
          // Edges, slightly thickened so they glow.
          const edge = Math.floor(random() * 12), t = (u * 2 - 1) * h;
          const a = (edge & 1 ? 1 : -1) * h, b = (edge & 2 ? 1 : -1) * h, j = () => (random() - 0.5) * r * 0.02;
          const axis = Math.floor(edge / 4);
          p = axis === 0 ? [t, a + j(), b + j()] : axis === 1 ? [a + j(), t, b + j()] : [a + j(), b + j(), t];
        } else {
          // Faces.
          const face = Math.floor(random() * 6), s = face & 1 ? 1 : -1;
          const a = (u * 2 - 1) * h, b = (v * 2 - 1) * h, axis = face >> 1;
          p = axis === 0 ? [s * h, a, b] : axis === 1 ? [a, s * h, b] : [a, b, s * h];
        }
        // Stand it on a corner-ish angle.
        p = tilt(p[0], p[1], p[2], 0.6);
        const c = Math.cos(0.7), s2 = Math.sin(0.7);
        p = [p[0] * c + p[2] * s2, p[1], -p[0] * s2 + p[2] * c];
        break;
      }
      case "spiral-shell": {
        // A logarithmic seashell (nautilus-like) swept tube that widens as it winds.
        const k = Math.pow(u, 0.7), a = k * Math.PI * 5.2, grow = Math.exp(0.24 * a) / Math.exp(0.24 * Math.PI * 5.2);
        const R = r * 1.05 * grow, t = r * 0.42 * grow;
        const ang = v * Math.PI * 2;
        p = [Math.cos(a) * (R + Math.cos(ang) * t * Math.sqrt(w)) - r * 0.2, Math.sin(a) * (R + Math.cos(ang) * t * Math.sqrt(w)), Math.sin(ang) * t * Math.sqrt(w)];
        p = tilt(p[0], p[1], p[2], 0.4);
        break;
      }
      case "wave": {
        // A rippling sheet: reads as terrain or sound.
        const x = (u * 2 - 1) * r * 1.5, z = (v * 2 - 1) * r * 0.9;
        const y = Math.sin(x * 2.4 / r) * Math.cos(z * 3.1 / r) * r * 0.22 + Math.sin(Math.hypot(x, z) * 5 / r) * r * 0.06;
        p = tilt(x, y, z, 0.55);
        break;
      }
    }
    out[i * 4] = p[0];
    out[i * 4 + 1] = p[1];
    out[i * 4 + 2] = p[2];
    out[i * 4 + 3] = random();
  }
}

/** Rasterise an SVG path (`d` attribute) as a filled silhouette, for raster sampling. */
export function rasterPath(d: string) {
  const nums = (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    minX = Math.min(minX, nums[i]!); maxX = Math.max(maxX, nums[i]!);
    minY = Math.min(minY, nums[i + 1]!); maxY = Math.max(maxY, nums[i + 1]!);
  }
  if (!Number.isFinite(minX)) { minX = 0; minY = 0; maxX = 24; maxY = 24; }
  const w = Math.max(1, maxX - minX), h = Math.max(1, maxY - minY);
  const scale = 420 / Math.max(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * scale) + 8;
  canvas.height = Math.ceil(h * scale) + 8;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.translate(4, 4); ctx.scale(scale, scale); ctx.translate(-minX, -minY);
  ctx.fillStyle = "#fff";
  try { ctx.fill(new Path2D(d), "evenodd"); } catch { /* invalid path: empty raster */ }
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const points: number[] = [];
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) if (data[(y * canvas.width + x) * 4 + 3]! > 127) points.push(x, y);
  return { points, width: canvas.width, height: canvas.height };
}

/** Triangle soup in model space. */
export interface Mesh { positions: Float32Array; indices: Uint32Array | null }

const meshCache = new Map<string, Promise<Mesh>>();

/** Load an .obj or .glb/.gltf-binary mesh. Uncompressed geometry only (no Draco/meshopt). */
export function loadMesh(url: string): Promise<Mesh> {
  let promise = meshCache.get(url);
  if (!promise) {
    promise = fetch(url).then(async res => {
      if (!res.ok) throw new Error(`Model ${url}: HTTP ${res.status}`);
      const buffer = await res.arrayBuffer();
      const magic = new Uint32Array(buffer, 0, 1)[0];
      return magic === 0x46546c67 ? parseGlb(buffer) : parseObj(new TextDecoder().decode(buffer));
    });
    meshCache.set(url, promise);
    promise.catch(() => meshCache.delete(url));
  }
  return promise;
}

function parseObj(text: string): Mesh {
  const verts: number[] = [], tris: number[] = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("v ")) {
      const [, x, y, z] = line.trim().split(/\s+/);
      verts.push(Number(x), Number(y), Number(z));
    } else if (line.startsWith("f ")) {
      const ids = line.trim().split(/\s+/).slice(1).map(t => {
        const n = parseInt(t, 10);
        return n < 0 ? verts.length / 3 + n : n - 1;
      });
      for (let i = 1; i + 1 < ids.length; i++) tris.push(ids[0]!, ids[i]!, ids[i + 1]!);
    }
  }
  return { positions: new Float32Array(verts), indices: tris.length ? new Uint32Array(tris) : null };
}

/** The parts of a glTF file this reader uses. */
interface Gltf {
  accessors: Array<{ bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string }>;
  bufferViews: Array<{ byteOffset?: number; byteStride?: number }>;
  meshes?: Array<{ primitives?: Array<{ attributes?: { POSITION?: number }; indices?: number }> }>;
}

function parseGlb(buffer: ArrayBuffer): Mesh {
  const view = new DataView(buffer);
  let offset = 12, json: Gltf | null = null, bin: ArrayBuffer | null = null;
  while (offset < view.byteLength) {
    const length = view.getUint32(offset, true), type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, start, length)));
    else if (type === 0x004e4942) bin = buffer.slice(start, start + length);
    offset = start + length;
  }
  if (!json || !bin) throw new Error("GLB without JSON or BIN chunk");
  const positions: number[] = [], indices: number[] = [];
  const read = (accessorIndex: number) => {
    const acc = json!.accessors[accessorIndex]!, bv = json!.bufferViews[acc.bufferView ?? 0]!;
    const comps = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>)[acc.type] ?? 1;
    const ctor = ({ 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array } as Record<number, typeof Float32Array | typeof Uint32Array | typeof Uint16Array | typeof Uint8Array>)[acc.componentType] ?? Float32Array;
    const stride = bv.byteStride ?? 0, base = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    const out: number[] = [];
    if (!stride || stride === comps * ctor.BYTES_PER_ELEMENT) {
      const arr = new ctor(bin!, base, acc.count * comps);
      for (let i = 0; i < arr.length; i++) out.push(arr[i]!);
    } else {
      const dv = new DataView(bin!);
      for (let i = 0; i < acc.count; i++) for (let c = 0; c < comps; c++) out.push(dv.getFloat32(base + i * stride + c * 4, true));
    }
    return out;
  };
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      if (prim.attributes?.POSITION === undefined) continue;
      const base = positions.length / 3;
      const pos = read(prim.attributes.POSITION);
      positions.push(...pos);
      if (prim.indices !== undefined) for (const i of read(prim.indices)) indices.push(base + i);
      else for (let i = 0; i < pos.length / 3; i++) indices.push(base + i);
    }
  }
  return { positions: new Float32Array(positions), indices: indices.length ? new Uint32Array(indices) : null };
}

/** Area-weighted surface sampling of a mesh, normalised to radius `r`. */
export function fillMesh(mesh: Mesh, r: number, count: number, out: Float32Array, random: Rand) {
  const P = mesh.positions;
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < P.length; i += 3) {
    minX = Math.min(minX, P[i]!); maxX = Math.max(maxX, P[i]!);
    minY = Math.min(minY, P[i + 1]!); maxY = Math.max(maxY, P[i + 1]!);
    minZ = Math.min(minZ, P[i + 2]!); maxZ = Math.max(maxZ, P[i + 2]!);
  }
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
  const s = (2 * r) / Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1e-6);
  const idx = mesh.indices;
  const tris = idx ? idx.length / 3 : 0;
  if (!tris) {
    // Point cloud only: sample vertices.
    const n = P.length / 3;
    for (let i = 0; i < count; i++) {
      const j = Math.floor(random() * n) * 3;
      out[i * 4] = (P[j]! - cx) * s; out[i * 4 + 1] = (P[j + 1]! - cy) * s; out[i * 4 + 2] = (P[j + 2]! - cz) * s; out[i * 4 + 3] = random();
    }
    return;
  }
  const cdf = new Float64Array(tris);
  let total = 0;
  for (let t = 0; t < tris; t++) {
    const a = idx![t * 3]! * 3, b = idx![t * 3 + 1]! * 3, c = idx![t * 3 + 2]! * 3;
    const ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!;
    const vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!;
    total += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    cdf[t] = total;
  }
  for (let i = 0; i < count; i++) {
    const target = random() * total;
    let lo = 0, hi = tris - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid]! < target) lo = mid + 1; else hi = mid; }
    const a = idx![lo * 3]! * 3, b = idx![lo * 3 + 1]! * 3, c = idx![lo * 3 + 2]! * 3;
    let u = random(), v = random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    for (let k = 0; k < 3; k++) {
      const value = P[a + k]! + (P[b + k]! - P[a + k]!) * u + (P[c + k]! - P[a + k]!) * v;
      out[i * 4 + k] = (value - (k === 0 ? cx : k === 1 ? cy : cz)) * s;
    }
    out[i * 4 + 3] = random();
  }
}
