// Kit catalogue for agents: what each component is for, how to install it,
// its keyboard map and accessibility notes, and a minimal example.
import kitData from "../data/kit.json" with { type: "json" };

const data = kitData;
export const kit = data.kit;

const words = s => s.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 1);

export function listKit({ category } = {}) {
  return kit.filter(k => !category || k.category === category).map(k => ({
    slug: k.slug, name: k.name, category: k.category, summary: k.summary, exports: k.exports, install: k.install, gzip: k.size.total,
  }));
}

export function getKitComponent(slug) {
  return kit.find(k => k.slug === slug) ?? null;
}

/** Rank Kit components for a need such as "dropdown with search" or "chat input with attachments". */
export function findKit(query, limit = 5) {
  const q = words(query);
  return kit.map(k => {
    const hay = words([k.slug, k.name, k.summary, k.craft, ...k.keywords, ...k.exports].join(" "));
    const keys = new Set(words(k.keywords.join(" ") + " " + k.slug + " " + k.name));
    let score = 0;
    for (const w of q) {
      if (keys.has(w)) score += 3;
      else if (hay.some(h => h.startsWith(w) || w.startsWith(h) && h.length > 3)) score += 1;
    }
    return { k, score };
  }).filter(r => r.score > 0).sort((a, b) => b.score - a.score).slice(0, limit)
    .map(({ k }) => ({ slug: k.slug, name: k.name, summary: k.summary, install: k.install, example: k.example }));
}
