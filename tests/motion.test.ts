import { describe, expect, it } from "vitest";
import { Spring, cubicBezier, remap, springCurve, springPresets, stagger } from "../packages/motion/src/index";

describe("motion", () => {
  it("springs settle on their target", () => {
    const s = new Spring(0, springPresets.snappy);
    s.target = 1;
    for (let i = 0; i < 240; i++) s.step(1 / 60);
    expect(s.value).toBeCloseTo(1, 3);
  });

  it("spring curve starts at 0 and ends near 1", () => {
    const config = Object.values(springPresets)[0]!;
    expect(springCurve(config, 0)).toBeCloseTo(0, 5);
    expect(springCurve(config, 4)).toBeCloseTo(1, 2);
  });

  it("cubic bezier matches its endpoints", () => {
    const f = cubicBezier(0.2, 0, 0, 1);
    expect(f(0)).toBeCloseTo(0, 5);
    expect(f(1)).toBeCloseTo(1, 5);
    expect(f(0.5)).toBeGreaterThan(0.5);
  });

  it("remap clamps and stagger stays in 0..1", () => {
    expect(remap(2, 0, 1, 0, 10)).toBe(10);
    for (let i = 0; i < 5; i++) for (const t of [0, 0.3, 1]) {
      const v = stagger(t, i, 5);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});
