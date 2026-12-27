// Sizes measured by scripts/registry.mjs, read at build time. Server components only.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface SectionSize { js: number; css: number; total: number; effect: number; pictures: number }

export function sectionSize(slug: string): SectionSize | null {
  const file = join(process.cwd(), "public/r/sections.json");
  if (!existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, "utf8")) as { sections: Array<{ slug: string; size: SectionSize }> };
  return data.sections.find(s => s.slug === slug)?.size ?? null;
}
