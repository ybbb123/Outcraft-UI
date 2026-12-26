// An installed item must be whole: every relative import in its files lands on a file it, or something it requires, ships.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { describe, expect, it } from "vitest";
import items from "../packages/mcp/data/items.json";

interface Item { name: string; kind: string; assets?: Array<{ path: string; url: string; bytes: number; sha256: string }>; requires: string[]; files: Array<{ path: string; root: string; content: string }> }
const all = Object.fromEntries(Object.values(items.items as unknown as Record<string, Item>).map(i => [i.name, i]));

const shipped = (name: string, seen = new Set<string>()): string[] => {
  if (seen.has(name) || !all[name]) return [];
  seen.add(name);
  return [...all[name].files.map(f => f.path), ...all[name].requires.flatMap(r => shipped(r, seen))];
};

describe("registry items", () => {
  it("ship every file their Originals and Sections import", () => {
    const missing: string[] = [];
    for (const item of Object.values(all)) {
      if (item.kind !== "original" && item.kind !== "section") continue;
      const have = new Set(shipped(item.name));
      for (const f of item.files) for (const [, to] of f.content.matchAll(/(?:from|import) "(\.{1,2}\/[^"]+)"/g)) {
        const at = posix.join(posix.dirname(f.path), to!);
        if (![at, `${at}.ts`, `${at}.tsx`, `${at}/index.ts`, `${at}/index.tsx`].some(p => have.has(p))) missing.push(`${f.path} → ${to}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("describe each section's pictures truthfully, and name only pictures that ship", () => {
    const list = Object.values(all).filter(i => i.kind === "section");
    expect(list).toHaveLength(8);
    for (const s of list) {
      const code = s.files.map(f => f.content).join("\n");
      expect(code).not.toContain("@outcraft/originals");
      expect(code).not.toContain("/assets/");
      if (s.assets) expect(code).toContain(`"/outcraft/${s.name}`);
      for (const a of s.assets ?? []) {
        const bytes = readFileSync(join(import.meta.dirname, "../apps/web/public/r", a.url));
        expect([bytes.length, createHash("sha256").update(bytes).digest("hex")]).toEqual([a.bytes, a.sha256]);
      }
      expect(s.files.some(f => f.path === `sections/${s.name}/README.md` && f.content.includes("Make your own"))).toBe(true);
    }
  });
});
