// An installed item must be whole: every relative import in its files lands on a file it, or something it requires, ships.
import { posix } from "node:path";
import { describe, expect, it } from "vitest";
import items from "../packages/mcp/data/items.json";

interface Item { name: string; requires: string[]; files: Array<{ path: string; root: string; content: string }> }
const all = Object.fromEntries(Object.values(items.items as unknown as Record<string, Item>).map(i => [i.name, i]));

const shipped = (name: string, seen = new Set<string>()): string[] => {
  if (seen.has(name) || !all[name]) return [];
  seen.add(name);
  return [...all[name].files.map(f => f.path), ...all[name].requires.flatMap(r => shipped(r, seen))];
};

describe("registry items", () => {
  it("ship every file their Originals import", () => {
    const missing: string[] = [];
    for (const item of Object.values(all)) {
      if (!item.files.some(f => f.path.endsWith("/engine.ts"))) continue;
      const have = new Set(shipped(item.name));
      for (const f of item.files) for (const [, to] of f.content.matchAll(/from "(\.{1,2}\/[^"]+)"/g)) {
        const at = posix.join(posix.dirname(f.path), to!);
        if (![at, `${at}.ts`, `${at}.tsx`, `${at}/index.ts`, `${at}/index.tsx`].some(p => have.has(p))) missing.push(`${f.path} → ${to}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
