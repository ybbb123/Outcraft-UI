/** Small 2D-canvas helpers for building textures (type plates, posters). */

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return { canvas, ctx: canvas.getContext("2d")! };
}

/** Largest font size (px) at which every line fits inside `maxWidth` × `maxHeight`. */
export function fitFont(ctx: CanvasRenderingContext2D, lines: string[], family: string, weight: number | string, maxWidth: number, maxHeight: number, lineHeight = 0.95) {
  let lo = 4, hi = 2000;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    ctx.font = `${weight} ${mid}px ${family}`;
    const wide = Math.max(...lines.map(l => ctx.measureText(l).width));
    const tall = mid * lineHeight * lines.length;
    if (wide <= maxWidth && tall <= maxHeight) lo = mid; else hi = mid;
  }
  return lo;
}

export const FONT_STACKS = {
  sans: "Geist, Inter, ui-sans-serif, system-ui, -apple-system, sans-serif",
  serif: "'Instrument Serif', 'Iowan Old Style', 'Times New Roman', serif",
  mono: "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
} as const;
export type FontKey = keyof typeof FONT_STACKS;

export const splitLines = (text: string) => text.split(/\\n|\n/).map(s => s.trim()).filter(Boolean);
