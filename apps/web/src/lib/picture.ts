import { slice, type Band, type Rgb } from "./slice";

/** A page as a picture, held in this browser only. */
export interface Picture { canvas: HTMLCanvasElement; name: string }

const WIDE = 1920, TALL = 6300;

function draw(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width)); canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d", { willReadFrequently: false });
  if (!ctx) throw new Error("This browser is out of memory for pictures. Close a few tabs and try again.");
  return { canvas, ctx };
}

export async function readPicture(blob: Blob, name: string): Promise<Picture> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(blob); } catch { throw new Error("That file isn’t a picture this browser can open. Try a PNG or JPG."); }
  if (bitmap.width < 200 || bitmap.height < 120) { bitmap.close(); throw new Error("That picture is very small. Use one at least 200 pixels wide."); }
  const scale = Math.min(1, WIDE / bitmap.width), height = Math.min(TALL, bitmap.height * scale);
  const { canvas, ctx } = draw(bitmap.width * scale, height);
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, bitmap.width * scale, bitmap.height * scale);
  bitmap.close();
  return { canvas, name };
}

/** The top of the page in a given shape, as a blob URL. The caller lets it go. */
export async function topOf({ canvas: from }: Picture, aspect: number): Promise<string> {
  // A page shorter than the frame loses its sides, never its top.
  const w = Math.min(from.width, from.height * aspect), h = w / aspect;
  const { canvas, ctx } = draw(w, h);
  ctx.drawImage(from, (from.width - w) / 2, 0, w, h, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/jpeg", 0.9));
  if (!blob) throw new Error("The picture couldn’t be prepared.");
  return URL.createObjectURL(blob);
}

export interface Piece { left: number; top: number; width: number; height: number; solid: boolean; canvas: HTMLCanvasElement }
export interface Part { color: string; ratio: number; pieces: Piece[] }

/** The page in parts that can move on their own: bands of background, with every block cut out of the picture. */
export function cutUp({ canvas: from }: Picture): Part[] {
  const k = Math.min(1, 320 / from.width), small = draw(from.width * k, from.height * k);
  small.ctx.imageSmoothingQuality = "high";
  small.ctx.drawImage(from, 0, 0, small.canvas.width, small.canvas.height);
  const { width: W, height: H } = small.canvas, bands = slice(small.ctx.getImageData(0, 0, W, H));
  return bands.map(band => ({
    color: `#${band.color.map(v => v.toString(16).padStart(2, "0")).join("")}`,
    ratio: W / band.h,
    pieces: band.blocks.flatMap(b => strips(b, W)).map(b => {
      // A pixel of margin keeps soft edges; the cut-out leaves nothing of the background in it.
      const m = b.whole ? 0 : 1, x = Math.max(0, b.x - m), y = Math.max(band.y, b.y - m), w = Math.min(W, b.x + b.w + m) - x, h = Math.min(band.y + band.h, b.y + b.h + m) - y;
      const { canvas, ctx } = draw(w / k, h / k);
      ctx.drawImage(from, -x / k, -y / k);
      if (!b.solid || b.whole) cutOut(ctx, canvas, band.color);
      return { left: x / W, top: (y - band.y) / band.h, width: w / W, height: h / band.h, solid: b.solid && !b.whole, canvas };
    }),
  }));

  // A picture that fills the page from side to side is cut in strips, so it can bend with the sheet.
  function strips(b: Band["blocks"][number], W: number) {
    if (b.w < W * 0.94 || b.h < W * 0.12) return [{ ...b, whole: false }];
    const n = Math.max(1, Math.round(b.h / (W * 0.13))), at = (i: number) => b.y + Math.round((b.h * i) / n);
    // Each strip reaches a little under the next, so no line of light shows between them once the sheet bends.
    return Array.from({ length: n }, (_, i) => ({ ...b, y: at(i), h: Math.min(b.y + b.h, at(i + 1) + 1) - at(i), whole: true }));
  }
}

/** Takes the background out from behind words, so what is left sits on any light. Over the same colour it looks as it did. */
function cutOut(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, [r, g, b]: Rgb) {
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height), d = image.data, bg = [r, g, b];
  for (let i = 0; i < d.length; i += 4) {
    let a = 0;
    for (let c = 0; c < 3; c++) { const v = d[i + c]! - bg[c]!; a = Math.max(a, v > 0 ? v / (255 - bg[c]!) : -v / bg[c]!); }
    if (a < 0.02) { d[i + 3] = 0; continue; }
    for (let c = 0; c < 3; c++) d[i + c] = bg[c]! + (d[i + c]! - bg[c]!) / a;
    d[i + 3] = a * 255;
  }
  ctx.putImageData(image, 0, 0);
}
