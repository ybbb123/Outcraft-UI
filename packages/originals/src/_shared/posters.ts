/**
 * Procedural artwork: striking default subjects for image-driven Originals, drawn at runtime
 * so nothing ships as a binary asset. Every function returns a canvas ready for texture upload.
 */
import { prng } from "@outcraft/core";
import { FONT_STACKS, makeCanvas } from "./canvas";

export type PosterKind = "product" | "type" | "landscape" | "portrait" | "art";

const PALETTES = [
  ["#0b0b12", "#315bff", "#8fb3ff", "#f5f5f5"],
  ["#140b05", "#f2600c", "#ffb36b", "#fff1e0"],
  ["#06110d", "#0f9f6e", "#7af0c2", "#eafff7"],
  ["#12061a", "#7c4dff", "#ff6bd6", "#fde9ff"],
  ["#f4f2ee", "#101010", "#e5326b", "#315bff"],
  ["#0d0d0d", "#e8e2d4", "#c9a25b", "#ffffff"],
] as const;

export interface PosterOptions {
  text?: string;
  seed?: number;
  /** Override the palette: background, primary, secondary, ink. */
  palette?: readonly [string, string, string, string];
}

export function poster(kind: PosterKind, width: number, height: number, options: PosterOptions = {}) {
  const { canvas, ctx } = makeCanvas(width, height);
  const rand = prng(options.seed ?? 7);
  const pal = options.palette ?? PALETTES[(options.seed ?? 0) % PALETTES.length]!;
  const [bg, a, b, ink] = pal;
  const w = canvas.width, h = canvas.height, m = Math.min(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (kind === "product") drawProduct(ctx, w, h, pal, options.text ?? "Ship faster");
  else if (kind === "type") {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, a); g.addColorStop(1, b);
    ctx.fillStyle = g;
    const lines = (options.text ?? "LIQUID\nMATTER").split(/\\n|\n/);
    let size = h / (lines.length * 0.95 + 0.4);
    ctx.font = `800 ${size}px ${FONT_STACKS.sans}`;
    const widest = Math.max(...lines.map(l => ctx.measureText(l).width));
    if (widest > w * 0.9) size *= (w * 0.9) / widest;
    ctx.font = `800 ${size}px ${FONT_STACKS.sans}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    lines.forEach((l, i) => ctx.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 0.92));
    ctx.font = `500 ${m / 42}px ${FONT_STACKS.mono}`;
    ctx.fillStyle = ink; ctx.globalAlpha = 0.6; ctx.textAlign = "left";
    ctx.fillText("OUTCRAFT — ORIGINALS", w * 0.05, h * 0.07);
    ctx.textAlign = "right"; ctx.fillText(`Nº ${String(options.seed ?? 1).padStart(3, "0")}`, w * 0.95, h * 0.07);
    ctx.globalAlpha = 1;
  } else if (kind === "landscape") {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, b); sky.addColorStop(0.55, a); sky.addColorStop(1, bg);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ink; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(w * 0.68, h * 0.36, m * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    for (let layer = 0; layer < 5; layer++) {
      const base = h * (0.52 + layer * 0.1), amp = h * (0.08 - layer * 0.01);
      ctx.fillStyle = mixHex(bg, a, 0.75 - layer * 0.17);
      ctx.beginPath(); ctx.moveTo(0, h);
      const phase = rand() * 10;
      for (let x = 0; x <= w; x += w / 80) ctx.lineTo(x, base - Math.sin(x / w * 6 + phase) * amp - Math.sin(x / w * 17 + phase * 2) * amp * 0.3);
      ctx.lineTo(w, h); ctx.fill();
    }
  } else if (kind === "portrait") {
    drawPortrait(ctx, w, h, pal);
  } else {
    drawArt(ctx, w, h, pal, rand);
  }
  return canvas;
}

function drawProduct(ctx: CanvasRenderingContext2D, w: number, h: number, pal: readonly string[], title: string) {
  const [bg, a, b, ink] = pal as [string, string, string, string];
  const dark = luminanceOf(bg) < 0.4;
  const card = dark ? "#16161c" : "#ffffff", line = dark ? "#2a2a33" : "#e6e6e6", text = dark ? "#f5f5f5" : "#101010";
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, Math.max(w, h) * 0.6);
  glow.addColorStop(0, mixHex(bg, a, 0.35)); glow.addColorStop(1, bg);
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  // App window.
  const x = w * 0.12, y = h * 0.14, W = w * 0.76, H = h * 0.74, r = Math.min(W, H) * 0.03;
  ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = h * 0.06; ctx.shadowOffsetY = h * 0.02;
  round(ctx, x, y, W, H, r); ctx.fillStyle = card; ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = line; ctx.fillRect(x, y + H * 0.08, W, 1.5);
  ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + W * 0.03 + i * W * 0.025, y + H * 0.04, H * 0.012, 0, 7); ctx.fill(); });
  // Sidebar.
  ctx.fillStyle = dark ? "#1c1c23" : "#f6f6f6"; ctx.fillRect(x, y + H * 0.08 + 1.5, W * 0.2, H * 0.92 - 1.5);
  for (let i = 0; i < 6; i++) { ctx.fillStyle = i === 1 ? a : line; round(ctx, x + W * 0.025, y + H * (0.14 + i * 0.07), W * (i === 1 ? 0.14 : 0.11), H * 0.028, H * 0.01); ctx.fill(); }
  // Headline + KPI cards + chart.
  const cx = x + W * 0.25;
  ctx.fillStyle = text; ctx.font = `700 ${H * 0.065}px ${FONT_STACKS.sans}`; ctx.textBaseline = "top";
  ctx.fillText(title, cx, y + H * 0.13);
  for (let i = 0; i < 3; i++) {
    const kx = cx + i * W * 0.245, ky = y + H * 0.26;
    round(ctx, kx, ky, W * 0.225, H * 0.17, H * 0.02); ctx.fillStyle = dark ? "#1f1f27" : "#fafafa"; ctx.fill();
    ctx.strokeStyle = line; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = i === 0 ? a : text; ctx.font = `700 ${H * 0.05}px ${FONT_STACKS.sans}`;
    ctx.fillText(["98.2%", "1.4s", "312k"][i]!, kx + W * 0.018, ky + H * 0.065);
    ctx.fillStyle = line; ctx.fillRect(kx + W * 0.018, ky + H * 0.035, W * 0.08, H * 0.014);
  }
  const gx = cx, gy = y + H * 0.48, gw = W * 0.715, gh = H * 0.44;
  round(ctx, gx, gy, gw, gh, H * 0.02); ctx.fillStyle = dark ? "#1f1f27" : "#fafafa"; ctx.fill(); ctx.strokeStyle = line; ctx.stroke();
  const fill = ctx.createLinearGradient(0, gy, 0, gy + gh);
  fill.addColorStop(0, hexA(a, 0.45)); fill.addColorStop(1, hexA(a, 0));
  ctx.beginPath(); ctx.moveTo(gx, gy + gh);
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, v = 0.55 - t * 0.35 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.03;
    pts.push([gx + t * gw, gy + gh * (0.15 + v * 0.7)]);
  }
  pts.forEach(([px, py]) => ctx.lineTo(px, py)); ctx.lineTo(gx + gw, gy + gh); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  ctx.beginPath(); pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.strokeStyle = a; ctx.lineWidth = Math.max(2, H * 0.006); ctx.stroke();
  ctx.fillStyle = b; ctx.beginPath(); ctx.arc(pts[17]![0], pts[17]![1], H * 0.012, 0, 7); ctx.fill();
  void ink;
}

function drawPortrait(ctx: CanvasRenderingContext2D, w: number, h: number, pal: readonly string[]) {
  const [bg, a, b, ink] = pal as [string, string, string, string];
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, mixHex(bg, a, 0.25)); g.addColorStop(1, bg);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h * 0.46, s = Math.min(w, h);
  // Shoulders, neck, head: soft-lit volumes.
  const body = ctx.createRadialGradient(cx - s * 0.1, h * 0.8, 0, cx, h * 0.95, s * 0.6);
  body.addColorStop(0, mixHex(b, ink, 0.25)); body.addColorStop(1, mixHex(bg, a, 0.5));
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(cx, h * 1.02, s * 0.42, s * 0.28, 0, Math.PI, 0); ctx.fill();
  ctx.fillRect(cx - s * 0.07, cy + s * 0.12, s * 0.14, s * 0.22);
  const head = ctx.createRadialGradient(cx - s * 0.08, cy - s * 0.1, s * 0.02, cx, cy, s * 0.26);
  head.addColorStop(0, mixHex(b, ink, 0.55)); head.addColorStop(0.7, mixHex(b, a, 0.35)); head.addColorStop(1, mixHex(a, bg, 0.4));
  ctx.fillStyle = head; ctx.beginPath(); ctx.ellipse(cx, cy, s * 0.17, s * 0.225, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hexA(bg, 0.5);
  for (const dx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + dx * s * 0.065, cy - s * 0.02, s * 0.03, s * 0.014, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = hexA(bg, 0.25); ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.11, s * 0.045, s * 0.012, 0, 0, 7); ctx.fill();
}

function drawArt(ctx: CanvasRenderingContext2D, w: number, h: number, pal: readonly string[], rand: () => number) {
  const [bg, a, b, ink] = pal as [string, string, string, string];
  const style = Math.floor(rand() * 4);
  const m = Math.min(w, h);
  if (style === 0) {
    // Concentric suns.
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, bg);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 6; i > 0; i--) { ctx.fillStyle = mixHex(b, ink, i / 7); ctx.beginPath(); ctx.arc(w / 2, h * 0.58, m * 0.06 * i, 0, 7); ctx.fill(); }
  } else if (style === 1) {
    // Bauhaus blocks.
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = [a, b, ink, bg][i % 4]!;
      const x = rand() * w * 0.8, y = rand() * h * 0.8, s = m * (0.15 + rand() * 0.35);
      if (i % 3 === 0) { ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 2, 0, 7); ctx.fill(); }
      else if (i % 3 === 1) ctx.fillRect(x, y, s, s * 0.6);
      else { ctx.beginPath(); ctx.moveTo(x, y + s); ctx.lineTo(x + s / 2, y); ctx.lineTo(x + s, y + s); ctx.fill(); }
    }
  } else if (style === 2) {
    // Stripes with a bend.
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 ? a : b; ctx.beginPath();
      ctx.moveTo(0, (i / 14) * h);
      ctx.bezierCurveTo(w * 0.3, (i / 14) * h + h * 0.2, w * 0.7, (i / 14) * h - h * 0.2, w, (i / 14) * h);
      ctx.lineTo(w, ((i + 1) / 14) * h); ctx.bezierCurveTo(w * 0.7, ((i + 1) / 14) * h - h * 0.2, w * 0.3, ((i + 1) / 14) * h + h * 0.2, 0, ((i + 1) / 14) * h);
      ctx.fill();
    }
  } else {
    // Soft mesh gradient.
    for (let i = 0; i < 5; i++) {
      const x = rand() * w, y = rand() * h, r = m * (0.4 + rand() * 0.5);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hexA([a, b, ink][i % 3]!, 0.85)); g.addColorStop(1, hexA(bg, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  }
  ctx.fillStyle = luminanceOf(bg) > 0.5 ? "#101010" : "#ffffff";
  ctx.globalAlpha = 0.75; ctx.font = `600 ${m / 22}px ${FONT_STACKS.sans}`; ctx.textBaseline = "bottom";
  ctx.fillText(["Field Notes", "Study in Form", "Bent Light", "Afterglow"][style]!, m * 0.06, h - m * 0.05);
  ctx.globalAlpha = 1;
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
function parse(hex: string) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const; }
function mixHex(x: string, y: string, t: number) {
  const a = parse(x), b = parse(y);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * t)).join(",")})`;
}
function hexA(hex: string, alpha: number) { return `rgba(${parse(hex).join(",")},${alpha})`; }
function luminanceOf(hex: string) { const [r, g, b] = parse(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
