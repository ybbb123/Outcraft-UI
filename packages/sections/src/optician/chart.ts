import { drawLetters, widthOf } from "./letters";

/** The words on the chart. Change these and it sets itself again. Capitals, figures and . , : ? ’ - £ € $ only. */
export const WORDS = {
  first: "BETTER", red: "WITH,", green: ["OR", "WITHOUT?"],
  redNote: "LETTERS SHARPER ON RED? YOU MAY BE SHORT-SIGHTED.", greenNote: "SHARPER ON GREEN? YOU MAY BE LONG-SIGHTED.",
  small: ["AN EYE TEST TAKES 25 MINUTES AND COSTS £30.", "WE CUT YOUR LENSES HERE, WHILE YOU HAVE A COFFEE.", "OPEN TUESDAY TO SATURDAY, 9 TO 6. BRING YOUR OLD PAIR.", "IF YOU CAN READ THIS LINE WITHOUT THE GLASSES, YOU DON’T NEED US."],
};
export type Words = typeof WORDS;
export const COLOURS = { paper: "#fbfbf8", ink: "#0c0c0b", red: "#ff4a2e", green: "#1fbf73" };

/** Draws the whole page as an eye chart: every line smaller than the last, over the red and green panels of a sight test. */
export function drawChart(canvas: HTMLCanvasElement, w: number, h: number, dpr: number, words: Words) {
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const c = canvas.getContext("2d");
  if (!c) return;
  c.scale(dpr, dpr);
  const { paper, ink, red, green } = COLOURS, tall = w <= h;
  c.fillStyle = paper; c.fillRect(0, 0, w, h);
  const panel = (x: number, y: number, pw: number, ph: number, colour: string) => {
    c.fillStyle = colour; c.fillRect(x, y, pw, ph);
    // Lit from behind: the middle of each panel is brighter than its edges.
    const g = c.createRadialGradient(x + pw / 2, y + ph / 2, 0, x + pw / 2, y + ph / 2, Math.hypot(pw, ph) / 2);
    g.addColorStop(0, "rgb(255 255 255 / .16)"); g.addColorStop(0.6, "rgb(255 255 255 / 0)"); g.addColorStop(1, "rgb(0 0 0 / .1)");
    c.fillStyle = g; c.fillRect(x, y, pw, ph); c.strokeStyle = ink;
  };
  const line = (text: string, x: number, y: number, size: number) => { c.strokeStyle = ink; drawLetters(c, text, x, y, size); };
  const fit = (text: string, width: number, most = 1e9) => Math.min(most, width / widthOf(text));
  const centred = (text: string, y: number, size: number) => line(text, (w - widthOf(text) * size) / 2, y, size);

  if (!tall) {
    const m = w * 0.034, bar = Math.max(84, h * 0.115), inner = w - m * 2;
    const top = fit(words.first, inner, h * 0.27), y1 = Math.min(m, h * 0.06);
    line(words.first, m, y1, top);
    const py = y1 + top + y1, foot = h - bar, sizes = [0.032, 0.0245, 0.0185, 0.0135].map(s => s * h), gap = h * 0.021;
    const smallH = sizes.reduce((a, b) => a + b, 0) + gap * 3, ph = foot - smallH - gap * 1.6 - py;
    panel(0, py, w / 2, ph, red); panel(w / 2, py, w / 2, ph, green);
    const half = w / 2 - m * 2, note = Math.max(7, h * 0.0135), room = ph - m * 1.7 - note, big = Math.min(fit(words.red, half), room);
    const oy = py + m * 0.8;
    line(words.red, m, oy, big);
    const second = fit(words.green[1]!, half, room * 0.4), firstSize = Math.min(room - second - m * 0.7, second * 1.7);
    line(words.green[0]!, w / 2 + m, oy, firstSize); line(words.green[1]!, w / 2 + m, oy + firstSize + m * 0.55, second);
    line(words.redNote, m, py + ph - m * 0.6 - note, Math.min(note, half / widthOf(words.redNote))); line(words.greenNote, w / 2 + m, py + ph - m * 0.6 - note, Math.min(note, half / widthOf(words.redNote)));
    let y = py + ph + gap * 1.6;
    words.small.forEach((text, i) => { const s = fit(text, inner, sizes[i]); centred(text, y, s); y += sizes[i]! + gap; });
  } else {
    const m = w * 0.06, inner = w - m * 2, bar = Math.max(150, Math.min(170, h * 0.17)), cut = Math.ceil(words.first.length / 2);
    // A chart may break a word anywhere. On a phone that keeps the letters huge; a tablet has room for the whole word.
    const rows = w / h > 0.6 ? [words.first] : [words.first.slice(0, cut), words.first.slice(cut)], top = Math.min(...rows.map(row => fit(row, inner)), h * 0.15);
    let y = m;
    for (const row of rows) { line(row, m, y, top); y += top + m * 0.7; }
    y += m * 0.3;
    // Narrow screens break each small line in two, near the middle, so it can stay big enough to read.
    const small = words.small.map((text, i) => {
      const cost = (j: number) => Math.abs(j - text.length / 2) + (/[,.]/.test(text[j - 1]!) ? -8 : /\d/.test(text[j - 1]!) ? 6 : 0);
      const at = [...text].reduce((best, ch, j) => (ch === " " && (!best || cost(j) < cost(best)) ? j : best), 0), rows = [text.slice(0, at), text.slice(at + 1)];
      return { rows, size: Math.min([0.0165, 0.015, 0.0135, 0.0105][i]! * h, ...rows.map(r => fit(r, inner))) };
    });
    const gap = h * 0.0155, smallH = small.reduce((sum, s) => sum + s.size * 2.55 + gap, 0) + gap * 0.9;
    const ph = (h - bar - smallH - y) / 2, room = ph - m * 1.8, note = Math.min(inner / widthOf(words.redNote), h * 0.0125);
    panel(0, y, w, ph, red); line(words.red, m, y + m * 0.75, Math.min(fit(words.red, inner), room - note)); line(words.redNote, m, y + ph - m * 0.55 - note, note); y += ph;
    panel(0, y, w, ph, green);
    const second = fit(words.green[1]!, inner, (room - note) * 0.5), first = Math.min(room - note - second - m * 0.5, second * 1.5);
    line(words.green[0]!, m, y + m * 0.75, first); line(words.green[1]!, m, y + m * 0.75 + first + m * 0.5, second); line(words.greenNote, m, y + ph - m * 0.55 - note, note);
    y += ph + gap * 1.2;
    for (const { rows, size } of small) { centred(rows[0]!, y, size); centred(rows[1]!, y + size * 1.55, size); y += size * 2.55 + gap; }
  }
}
