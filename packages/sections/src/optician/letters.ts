/**
 * Eye-chart letters. Each one is drawn on a square five units wide with a line exactly one unit thick,
 * which is what makes a sight test fair. [width, the middle of the line as an SVG path, y down].
 */
const LETTERS: Record<string, [number, string]> = {
  A: [5, "M.42 5.4L2.5-.7L4.58 5.4M1.2 3.5H3.8"], B: [5, "M.5 .5H3.5a1 1 0 0 1 0 2H.5M3.5 2.5a1 1 0 0 1 0 2H.5V0"], C: [5, "M4.14 1.35A2 2 0 1 0 4.14 3.65"],
  D: [5, "M.5 .5H2.5a2 2 0 0 1 0 4H.5Z"], E: [5, "M5 .5H.5V4.5H5M.5 2.5H4.6"], F: [5, "M5 .5H.5V5M.5 2.5H4.4"], G: [5, "M4.14 1.35A2 2 0 1 0 4.5 2.6H2.7"],
  H: [5, "M.5 0V5M4.5 0V5M.5 2.5H4.5"], I: [1, "M.5 0V5"], J: [4.4, "M3.9 0V2.8A1.7 1.7 0 0 1 .5 2.8"], K: [5, "M.5 0V5M4.7-.3L.8 3.1M2 2.1L4.65 5.4"], L: [4.6, "M.5 0V4.5H4.6"],
  M: [5.6, "M.5 5V-.4L2.8 3.4L5.1-.4V5"], N: [5, "M.5 5V-.6L4.5 5.6V0"], O: [5, "M2.5 .5a2 2 0 0 1 0 4a2 2 0 0 1 0-4Z"], P: [5, "M.5 5V.5H3.3a1.2 1.2 0 0 1 0 2.4H.5"],
  Q: [5, "M2.5 .5a2 2 0 0 1 0 4a2 2 0 0 1 0-4ZM2.9 2.9L5.2 5.2"], R: [5, "M.5 5V.5H3.4a1.1 1.1 0 0 1 0 2.2H.5M2.5 2.7L4.5 5.4"], S: [5, "M4.5 1.5a1 1 0 0 0-1-1H1.5a1 1 0 0 0 0 2H3.5a1 1 0 0 1 0 2H1.5a1 1 0 0 1-1-1"],
  T: [5, "M0 .5H5M2.5 .5V5"], U: [5, "M.5 0V2.5a2 2 0 0 0 4 0V0"], V: [5, "M.42-.4L2.5 5.7L4.58-.4"], W: [6.8, "M.4-.4L1.85 5.5L3.4-.2L4.95 5.5L6.4-.4"], X: [5, "M.2-.4L4.8 5.4M4.8-.4L.2 5.4"],
  Y: [5, "M.3-.4L2.5 2.8L4.7-.4M2.5 2.6V5"], Z: [5, "M0 .5H4.1L.9 4.5H5"],
  0: [4.2, "M2.1 .5a1.6 1.6 0 0 1 1.6 1.6V2.9a1.6 1.6 0 0 1-3.2 0V2.1A1.6 1.6 0 0 1 2.1 .5Z"], 1: [2.2, "M-.2 1.7L1.7 .4V5"], 2: [4.2, "M.5 1.8a1.55 1.3 0 0 1 3.1 .1C3.6 3 .7 3.3 .6 4.5H4.2"], 3: [4.2, "M.1 .5H3.4L1.9 2.2H2.4a1.15 1.15 0 0 1 0 2.3H1.7A1.2 1.2 0 0 1 .5 3.4"],
  4: [4.4, "M3.2 5V-.3L.6 3.4H4.4"], 5: [4.2, "M3.9 .5H.8L.6 2.2H2.4a1.15 1.15 0 0 1 0 2.3H1.7A1.2 1.2 0 0 1 .5 3.6"], 6: [4.2, "M3.4 .3C1.4 .5 .5 1.7 .5 3a1.6 1.5 0 0 0 3.2 0a1.6 1.5 0 0 0-3.2 0"], 7: [4, "M0 .5H3.3L1.4 5.3"],
  8: [4.2, "M2.1 .5a1 1 0 0 1 0 2a1 1 0 0 1 0-2ZM2.1 2.5a1.5 1 0 0 1 0 2a1.5 1 0 0 1 0-2Z"], 9: [4.2, "M.8 4.7C2.8 4.5 3.7 3.3 3.7 2A1.6 1.5 0 0 0 .5 2A1.6 1.5 0 0 0 3.7 2"],
  ".": [1, "M0 4.5H1"], ",": [1, "M.6 4V5L.2 6"], ":": [1, "M0 1.5H1M0 4.5H1"], "’": [1, "M.6 0V.9L.2 1.9"], "?": [4.2, "M.5 1.7a1.6 1.3 0 1 1 2.6 .9C2.4 2.9 2.1 3 2.1 3.6M1.6 4.6H2.6"], "-": [2.4, "M0 2.5H2.4"],
  "£": [4.4, "M3.9 1.6A1.3 1.3 0 0 0 1.4 1.8V3.2C1.4 4 1.1 4.5 .3 4.5H4.4M.2 2.7H3.3"], "€": [4.6, "M4.3 1.2A1.9 2 0 1 0 4.3 3.8M0 2H3.2M0 3.1H3.2"], "$": [5, "M4.5 1.5a1 1 0 0 0-1-1H1.5a1 1 0 0 0 0 2H3.5a1 1 0 0 1 0 2H1.5a1 1 0 0 1-1-1M2.5-.6V5.6"], " ": [2.4, ""],
};
const GAP = 1.3;

/** How wide the words are when the letters are 1 tall. */
export const widthOf = (text: string) => [...text].reduce((sum, c) => sum + (LETTERS[c]?.[0] ?? 2.4) + GAP, -GAP) / 5;

/** Letters `size` tall, with their top left corner at x, y. */
export function drawLetters(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y); c.scale(size / 5, size / 5); c.lineWidth = 1; c.lineCap = "butt"; c.lineJoin = "miter"; c.miterLimit = 12;
  for (const char of text) {
    const [w, path] = LETTERS[char] ?? LETTERS[" "]!, low = /[,$]/.test(char);
    c.save(); c.beginPath(); c.rect(-0.02, char === "$" ? -0.6 : 0, w + 0.04, low ? 6 : 5); c.clip();
    c.stroke(new Path2D(path)); c.restore();
    c.translate(w + GAP, 0);
  }
  c.restore();
}
