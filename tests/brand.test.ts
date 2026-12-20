// Outcraft is its own system: no other component library's name, CLI or
// registry format may appear in our code, copy or docs. The frozen legacy
// catalogue is the only exception.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const SKIP = new Set(["node_modules", ".git", ".next", "dist", "out", "legacy", "test-results", "playwright-report", ".vercel", ".cache"]);
const TEXT = /\.(m?[jt]sx?|json|md|mdx|css|html|txt|ya?ml)$/;

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name) || name === "package-lock.json") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* files(full);
    else if (TEXT.test(name)) yield full;
  }
}

describe("brand", () => {
  it("never mentions shadcn outside the legacy archive", () => {
    const pattern = ["shad", "cn"].join("");
    const hits: string[] = [];
    for (const file of files(root)) {
      if (file.endsWith("brand.test.ts")) continue;
      const text = readFileSync(file, "utf8");
      if (text.toLowerCase().includes(pattern)) hits.push(relative(root, file));
    }
    expect(hits).toEqual([]);
  });
});
