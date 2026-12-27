/**
 * Finds the parts of a page in a picture of it: bands of one background colour, and the blocks lying on them.
 * Works on a small copy (about 320 pixels wide) and answers in that copy's pixels.
 */
export type Rgb = [number, number, number];
export interface Block { x: number; y: number; w: number; h: number; /** Solid to its own edges, like a card or a photo. */ solid: boolean }
export interface Band { y: number; h: number; color: Rgb; blocks: Block[] }
export interface Pixels { data: Uint8ClampedArray; width: number; height: number }

const far = (d: Uint8ClampedArray, i: number, c: Rgb) => Math.max(Math.abs(d[i]! - c[0]), Math.abs(d[i + 1]! - c[1]), Math.abs(d[i + 2]! - c[2]));
const median = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]!;

export function slice({ data, width: W, height: H }: Pixels, most = 110): Band[] {
  // The colour of each row is what both its ends agree on; a row whose ends differ belongs to the picture above it.
  const rows: (Rgb | null)[] = [];
  for (let y = 0; y < H; y++) {
    const ends = [1, 2, 3, 4, W - 5, W - 4, W - 3, W - 2].map(x => (y * W + x) * 4);
    const c = [0, 1, 2].map(k => median(ends.map(i => data[i + k]!))) as Rgb;
    rows.push(ends.every(i => far(data, i, c) < 14) ? c : null);
  }
  const small = Math.max(8, Math.round(W * 0.045)), cuts = [0];
  let last = rows.find(r => r) ?? [255, 255, 255] as Rgb;
  for (let y = 1; y < H; y++) {
    const c = rows[y];
    if (!c || Math.max(...c.map((v, k) => Math.abs(v - last[k]!))) < 10) continue;
    // A real change of background holds for a while; a rule across the page does not.
    let held = 0;
    for (let j = y; j < Math.min(H, y + small); j++) { const n = rows[j]; if (n && Math.max(...n.map((v, k) => Math.abs(v - c[k]!))) < 10) held++; }
    if (held < Math.min(small, H - y) * 0.9) continue;
    if (y - cuts.at(-1)! >= small) cuts.push(y);
    last = c;
  }
  const bands: Band[] = cuts.map((y, i) => {
    const h = (cuts[i + 1] ?? H) - y, own = rows.slice(y, y + h).filter(r => r) as Rgb[];
    const color = own.length ? [0, 1, 2].map(k => median(own.map(c => c[k]!))) as Rgb : [128, 128, 128] as Rgb;
    return { y, h, color, blocks: [] };
  });

  // Blocks are what is left when the empty strips between things are taken away. Wider strips give fewer blocks.
  const inked = new Uint8Array(W * H);
  for (const b of bands) for (let i = b.y * W; i < (b.y + b.h) * W; i++) inked[i] = far(data, i * 4, b.color) > 16 ? 1 : 0;
  for (let gap = Math.max(3, Math.round(W * 0.014)); ; gap = Math.ceil(gap * 1.5)) {
    let count = 0;
    for (const b of bands) { b.blocks = []; cut(inked, W, { x: 0, y: b.y, w: W, h: b.h }, gap, true, 0, b.blocks); count += b.blocks.length; }
    if (count <= most || gap > W / 4) break;
  }
  return bands;
}

interface Box { x: number; y: number; w: number; h: number }
function cut(ink: Uint8Array, W: number, box: Box, gap: number, across: boolean, tries: number, out: Block[]): void {
  const runs = (box: Box, rows: boolean, gap: number) => {
    const n = rows ? box.h : box.w, m = rows ? box.w : box.h, found: [number, number][] = [];
    let from = -1, empty = 0;
    for (let i = 0; i <= n; i++) {
      let any = false;
      if (i < n) for (let j = 0; j < m && !any; j++) any = ink[rows ? (box.y + i) * W + box.x + j : (box.y + j) * W + box.x + i] === 1;
      if (any) { if (from < 0) from = i; empty = 0; }
      else if (from >= 0 && (++empty >= gap || i === n)) { found.push([from, i - empty + 1]); from = -1; empty = 0; }
    }
    return found;
  };
  const found = runs(box, across, gap);
  if (!found.length) return;
  const parts = found.map(([a, b]) => across ? { ...box, y: box.y + a, h: b - a } : { ...box, x: box.x + a, w: b - a });
  const settled = parts.length === 1 && tries > 0;
  for (const part of parts) {
    // Two looks in a row that find nothing to separate, and it is one thing.
    if (!settled && tries < 7) { cut(ink, W, part, gap, !across, parts.length === 1 ? tries + 1 : 0, out); continue; }
    if (part.w * part.h < 6) continue;
    let edge = 0, sides = 0;
    for (let x = 0; x < part.w; x++) { edge += ink[part.y * W + part.x + x]! + ink[(part.y + part.h - 1) * W + part.x + x]!; sides += 2; }
    for (let y = 0; y < part.h; y++) { edge += ink[(part.y + y) * W + part.x]! + ink[(part.y + y) * W + part.x + part.w - 1]!; sides += 2; }
    out.push({ ...part, solid: edge / sides > 0.82 && part.h > W * 0.045 && part.w > W * 0.07 });
  }
}
