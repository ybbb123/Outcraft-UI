import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { coerce, decodeParams, defaults, diff, encodeParams, p, resolve } from "../packages/core/src/schema";
import { originals } from "../packages/originals/src/index";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const schema = {
  amount: p.number(0.5, { min: 0, max: 1, step: 0.1 }),
  tint: p.color("#315bff"),
  on: p.boolean(true),
  mode: p.select("a", ["a", "b"] as const),
  label: p.text("Hi", { maxLength: 8 }),
  at: p.vec2([0, 0], { min: -1, max: 1 }),
};

describe("schema", () => {
  it("coerces untrusted values into range and type", () => {
    expect(coerce(schema.amount, 9)).toBe(1);
    expect(coerce(schema.amount, "x")).toBe(0.5);
    expect(coerce(schema.mode, "nope")).toBe("a");
    expect(coerce(schema.tint, "#F0A")).toMatch(/^#[0-9a-f]{6}$/);
    expect(coerce(schema.label, "far too long a label").length).toBeLessThanOrEqual(8);
    expect(coerce(schema.at, [5, -5])).toEqual([1, -1]);
  });

  it("drops unknown keys", () => {
    expect(resolve(schema, { amount: 0.2, evil: 1 } as Record<string, unknown>)).not.toHaveProperty("evil");
  });

  it("round-trips params through the URL encoding, storing only the diff", () => {
    const params = { ...defaults(schema), amount: 0.8, mode: "b" as const };
    expect(diff(schema, params)).toEqual({ amount: 0.8, mode: "b" });
    const encoded = encodeParams(schema, params);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeParams(schema, encoded)).toEqual(params);
    expect(encodeParams(schema, defaults(schema))).toBe("");
    expect(decodeParams(schema, "!!garbage")).toEqual(defaults(schema));
  });
});

describe("originals", () => {
  it("are the 21 Originals, with unique slugs and component names", () => {
    expect(originals.map(o => o.slug).sort()).toEqual([
      "agentic-build", "cloth-banner", "dot-matrix-reveal", "elastic-type", "ferrofluid", "field-lines", "fluid-canvas",
      "ink-bleed-type", "liquid-cursor-reveal", "liquid-distortion", "optical-glass", "page-flythrough", "paper-fold",
      "particle-morph", "pixel-sort-transition", "portal-transition", "shatter", "slit-scan-scroll", "spiral-gallery",
      "thermal-lens", "warped-grid",
    ]);
    const names = originals.map(o => o.name.replace(/[^A-Za-z0-9]+/g, ""));
    expect(new Set(names).size).toBe(originals.length);
    for (const n of names) expect(n).toMatch(/^[A-Z][A-Za-z0-9]+$/);
  });

  for (const o of originals) {
    it(`${o.slug}: GLSL avoids reserved words`, () => {
      // Words GLSL ES 3.0 reserves that read like ordinary names; using one fails compilation at runtime only.
      const reserved = /\b(?:float|vec[234]|int|bool|void)\s+(active|input|output|filter|sample|common|partition|half|fixed|interface|union|namespace|cast|template|this|goto|inline|noinline|volatile|public|static|extern|external|long|short|double|unsigned|sizeof|typedef|superp|resource|patch|subroutine)\b/;
      expect(readFileSync(join(root, "packages/originals/src", o.slug, "index.ts"), "utf8")).not.toMatch(reserved);
    });
  }

  for (const o of originals) {
    it(`${o.slug}: presets only use schema keys and survive coercion`, () => {
      expect(Object.keys(o.presets).length).toBeGreaterThan(0);
      for (const [name, preset] of Object.entries(o.presets)) {
        for (const key of Object.keys(preset)) expect(o.schema, `${name}.${key}`).toHaveProperty(key);
        const resolved = resolve(o.schema, preset as Record<string, unknown>) as Record<string, unknown>;
        for (const [key, value] of Object.entries(preset)) {
          expect(resolved[key], `${name}.${key} is out of range`).toEqual(
            typeof value === "string" && value.startsWith("#") ? value.toLowerCase() : value,
          );
        }
      }
      expect(o.guidance.summary.length).toBeGreaterThan(20);
      expect(o.guidance.use.length).toBeGreaterThan(0);
      expect(o.guidance.avoid.length).toBeGreaterThan(0);
    });
  }
});
