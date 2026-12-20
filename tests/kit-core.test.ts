import { describe, expect, it } from "vitest";
import { fuzzy, move, place, typeahead } from "../packages/kit-core/src/index";

const view = { width: 1000, height: 800 };

describe("place", () => {
  it("puts the box below and centred by default", () => {
    const p = place({ x: 400, y: 100, width: 200, height: 40 }, { width: 100, height: 50 }, view);
    expect(p).toMatchObject({ side: "bottom", x: 450, y: 148 });
    expect(p.origin).toEqual({ x: 50, y: 0 });
  });
  it("flips to the top when the bottom has no room", () => {
    const p = place({ x: 400, y: 700, width: 200, height: 40 }, { width: 100, height: 300 }, view);
    expect(p.side).toBe("top");
    expect(p.y).toBe(700 - 8 - 300);
    expect(p.origin.y).toBe(300);
  });
  it("shifts back inside the viewport", () => {
    const p = place({ x: 980, y: 100, width: 20, height: 20 }, { width: 200, height: 50 }, view, { align: "start" });
    expect(p.x).toBe(1000 - 8 - 200);
    expect(p.origin.x).toBeLessThanOrEqual(200);
  });
  it("swaps start and end in RTL", () => {
    const ltr = place({ x: 400, y: 100, width: 200, height: 40 }, { width: 100, height: 50 }, view, { align: "start" });
    const rtl = place({ x: 400, y: 100, width: 200, height: 40 }, { width: 100, height: 50 }, view, { align: "start", dir: "rtl" });
    expect(ltr.x).toBe(400);
    expect(rtl.x).toBe(500);
  });
  it("reports the space left for max-height", () => {
    const p = place({ x: 0, y: 500, width: 100, height: 40 }, { width: 100, height: 100 }, view);
    expect(p.available.height).toBe(800 - 540 - 16);
  });
});

describe("list navigation", () => {
  const labels = ["Apple", "Avocado", "Banana", "Blueberry", "Cherry"];
  it("cycles through items with a repeated letter", () => {
    const s = { buffer: "", at: 0 };
    expect(typeahead(s, "a", 1000, labels, -1)).toBe(0);
    expect(typeahead(s, "a", 1100, labels, 0)).toBe(1);
    expect(typeahead(s, "a", 1200, labels, 1)).toBe(0);
  });
  it("matches a typed prefix and resets after a pause", () => {
    const s = { buffer: "", at: 0 };
    typeahead(s, "b", 1000, labels, 0);
    expect(typeahead(s, "l", 1100, labels, 2)).toBe(3);
    expect(typeahead(s, "c", 5000, labels, 3)).toBe(4);
  });
  it("skips disabled items and loops", () => {
    const disabled = (i: number) => i === 1;
    expect(move(0, 1, 5, disabled)).toBe(2);
    expect(move(4, 1, 5, disabled)).toBe(0);
    expect(move(0, -1, 5)).toBe(4);
    expect(move(0, -1, 5, undefined, false)).toBe(0);
    expect(move(-1, "first", 5, i => i === 0)).toBe(1);
    expect(move(-1, "last", 5)).toBe(4);
  });
  it("ranks prefix over word start over scattered", () => {
    const prefix = fuzzy("set", "Settings");
    const word = fuzzy("set", "Reset settings");
    const scattered = fuzzy("set", "Select theme");
    expect(prefix).toBeGreaterThan(word);
    expect(word).toBeGreaterThan(scattered);
    expect(scattered).toBeGreaterThan(0);
    expect(fuzzy("xyz", "Settings")).toBe(0);
  });
});
