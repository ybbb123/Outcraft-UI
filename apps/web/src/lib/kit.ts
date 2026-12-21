// Kit data for server components: the catalogue from @outcraft/kit/meta plus
// sizes measured by scripts/registry.mjs (read at build time when present).
import { kit, KIT_CATEGORIES, type KitCategory, type KitMeta } from "@outcraft/kit/meta";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface KitSize { js: number; css: number; total: number; budget: number; withinBudget: boolean }
export type KitEntry = KitMeta & { size: KitSize | null; requires: string[] };

function measured(): Record<string, { size: KitSize; requires: string[] }> {
  const file = join(process.cwd(), "public/r/kit.json");
  if (!existsSync(file)) return {};
  const data = JSON.parse(readFileSync(file, "utf8")) as { kit: Array<{ slug: string; size: KitSize; requires: string[] }> };
  return Object.fromEntries(data.kit.map(k => [k.slug, k]));
}

export function kitEntries(): KitEntry[] {
  const sizes = measured();
  return kit.map(k => ({ ...k, size: sizes[k.slug]?.size ?? null, requires: sizes[k.slug]?.requires ?? [] }));
}

export function kitBySlug(slug: string) {
  return kitEntries().find(k => k.slug === slug) ?? null;
}

export const kitCategories = Object.entries(KIT_CATEGORIES) as Array<[KitCategory, string]>;
export const formatKB = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
