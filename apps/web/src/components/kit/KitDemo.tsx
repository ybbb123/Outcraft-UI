"use client";
import { aiDemos } from "./aiDemos";
import { demos } from "./demos";

const all: Record<string, () => React.ReactElement> = { ...demos, ...aiDemos };

/** Live demo for one Kit component, by slug. */
export function KitDemo({ slug }: { slug: string }) {
  const Demo = all[slug];
  return Demo ? <Demo /> : null;
}
