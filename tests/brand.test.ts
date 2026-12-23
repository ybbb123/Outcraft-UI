// Outcraft is its own system: no other component library's name, CLI or
// registry format may appear in our code, copy or docs. The frozen legacy
// catalogue is the only exception.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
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

  // Everything tracked, the archive included. Packed images and hashes hold every three-letter run by chance.
  it("carries no trace of the old name or the old line", () => {
    const old = ["y", "bc"].join(""), line = /can.?t write/i;
    const packed = /\.(b64|webp|png|jpe?g|ico|woff2?|glb|mp4|gif)$|preview-image-packs/;
    const hits: string[] = [];
    for (const file of execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 }).split("\n")) {
      if (!file || file === "tests/brand.test.ts" || !existsSync(join(root, file))) continue;
      if (file.toLowerCase().includes(old)) hits.push(file);
      if (packed.test(file)) continue;
      const text = readFileSync(join(root, file), "utf8").replace(/sha\d+-[\w+/=]+/g, "").replace(/\b[0-9a-f]{8,}\b/g, "");
      if (new RegExp(`(^|[^a-z])${old}([^a-z]|$)`, "im").test(text)) hits.push(`${file}: old name`);
      if (line.test(text)) hits.push(`${file}: old line`);
    }
    expect(hits).toEqual([]);
  });
});
