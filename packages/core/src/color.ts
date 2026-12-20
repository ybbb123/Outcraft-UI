/** Hex → linear-ish RGB floats, cached so engines can call it every frame without allocating. */
const cache = new Map<string, Float32Array>();

export function rgb(hex: string): Float32Array {
  let out = cache.get(hex);
  if (out) return out;
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.replace(/./g, c => c + c);
  const n = parseInt(h.slice(0, 6), 16) || 0;
  out = new Float32Array([((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
  if (cache.size > 512) cache.clear();
  cache.set(hex, out);
  return out;
}

/** Relative luminance (sRGB), 0..1. */
export function luminance(hex: string) {
  const [r, g, b] = rgb(hex) as unknown as [number, number, number];
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** Mulberry32 — tiny, fast, deterministic PRNG. */
export function prng(seed: number) {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
