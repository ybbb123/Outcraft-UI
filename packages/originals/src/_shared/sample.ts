/**
 * Point-cloud samplers used by particle Originals. All return xyz triples in a
 * world space where the visible area is [-halfW, halfW] × [-halfH, halfH] at z = 0.
 */

export interface Frame2D {
  halfW: number;
  halfH: number;
}

/** Rasterise text and return opaque pixel coordinates (normalised to the fitted box). */
export function rasterText(text: string, font: string, weight = 800) {
  const lines = text.split(/\\n|\n/).map(l => l.trim()).filter(Boolean);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const size = 220;
  ctx.font = `${weight} ${size}px ${font}`;
  const widths = lines.map(l => ctx.measureText(l).width);
  const lineHeight = size * 1.02;
  const w = Math.ceil(Math.max(1, ...widths) + size * 0.2);
  const h = Math.ceil(lineHeight * lines.length + size * 0.2);
  // Keep the raster under ~1.2 MP regardless of text length.
  const scale = Math.min(1, Math.sqrt(1_200_000 / (w * h)));
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  ctx.scale(scale, scale);
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  lines.forEach((line, i) => ctx.fillText(line, w / 2, size * 0.1 + lineHeight * (i + 0.5)));
  return pixels(ctx, canvas.width, canvas.height, (_r, _g, _b, a) => a > 127);
}

/** Sample an image by luminance (bright pixels become points, weighted). */
export function rasterImage(img: HTMLImageElement, invert = false) {
  const canvas = document.createElement("canvas");
  const max = 480;
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  canvas.width = Math.max(1, Math.round(img.naturalWidth * s));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * s));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return pixels(ctx, canvas.width, canvas.height, (r, g, b, a, rand) => {
    const l = ((0.299 * r + 0.587 * g + 0.114 * b) / 255) * (a / 255);
    return (invert ? 1 - l : l) > rand * 0.9 + 0.08;
  });
}

function pixels(ctx: CanvasRenderingContext2D, w: number, h: number, keep: (r: number, g: number, b: number, a: number, rand: number) => boolean) {
  const data = ctx.getImageData(0, 0, w, h).data;
  const out: number[] = [];
  let seed = 1234567;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (keep(data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!, rand())) out.push(x, y);
    }
  }
  return { points: out, width: w, height: h };
}

/** Fit raster points into the frame and fill `count` xyzw slots (w = per-particle random). */
export function fillFromRaster(raster: { points: number[]; width: number; height: number }, frame: Frame2D, count: number, out: Float32Array, random: () => number, fill = 0.82, depth = 0.08) {
  const n = raster.points.length / 2;
  const scale = Math.min((frame.halfW * 2 * fill) / raster.width, (frame.halfH * 2 * fill) / raster.height);
  const px = scale;
  for (let i = 0; i < count; i++) {
    const j = n > 0 ? Math.floor(random() * n) : 0;
    const x = n > 0 ? raster.points[j * 2]! : 0;
    const y = n > 0 ? raster.points[j * 2 + 1]! : 0;
    out[i * 4] = (x - raster.width / 2 + random()) * px;
    out[i * 4 + 1] = -(y - raster.height / 2 + random()) * px;
    out[i * 4 + 2] = (random() - 0.5) * depth;
    out[i * 4 + 3] = random();
  }
}

export function fillShape(shape: string, frame: Frame2D, count: number, out: Float32Array, random: () => number) {
  const r = Math.min(frame.halfW, frame.halfH) * 0.72;
  for (let i = 0; i < count; i++) {
    let x = 0, y = 0, z = 0;
    const u = random(), v = random();
    if (shape === "sphere") {
      // Fibonacci sphere with slight shell thickness.
      const k = i + 0.5;
      const phi = Math.acos(1 - (2 * k) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * k;
      const rr = r * (0.96 + 0.04 * u);
      x = Math.cos(theta) * Math.sin(phi) * rr;
      y = Math.sin(theta) * Math.sin(phi) * rr;
      z = Math.cos(phi) * rr;
    } else if (shape === "ring") {
      const a = u * Math.PI * 2, b = v * Math.PI * 2;
      const R = r * 0.78, t = r * 0.22 * Math.sqrt(random());
      x = (R + t * Math.cos(b)) * Math.cos(a);
      y = t * Math.sin(b);
      z = (R + t * Math.cos(b)) * Math.sin(a);
      // Tilt the ring toward the viewer.
      const c = Math.cos(1.1), s = Math.sin(1.1);
      const y2 = y * c - z * s; z = y * s + z * c; y = y2;
    } else {
      // Galaxy: logarithmic spiral arms with a dense core.
      const arms = 3;
      const arm = Math.floor(random() * arms);
      const d = Math.pow(u, 1.6);
      const a = d * 7 + (arm / arms) * Math.PI * 2;
      const spread = (1 - d) * 0.18 + 0.04;
      x = Math.cos(a) * d * r * 1.25 + (random() - 0.5) * spread * r;
      z = Math.sin(a) * d * r * 1.25 + (random() - 0.5) * spread * r;
      y = (random() - 0.5) * spread * r * 0.5;
      const c = Math.cos(0.9), s = Math.sin(0.9);
      const y2 = y * c - z * s; z = y * s + z * c; y = y2;
    }
    out[i * 4] = x;
    out[i * 4 + 1] = y;
    out[i * 4 + 2] = z;
    out[i * 4 + 3] = random();
  }
}
