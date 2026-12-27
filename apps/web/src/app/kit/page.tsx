import type { Metadata } from "next";
import Link from "next/link";
import { CopyChip } from "@/components/CopyButton";
import { Icon } from "@/components/Icon";
import { KitBrowser } from "@/components/kit/KitBrowser";
import { formatKB, kitCategories, kitEntries } from "@/lib/kit";

export const metadata: Metadata = {
  title: "Kit",
  description: "Accessible React components with spring motion and zero runtime dependencies, including components for AI apps. Every one is live on this page.",
};

const order = ["ai", "selection", "overlays", "inputs", "layout"] as const;
const intros: Record<string, string> = {
  ai: "The parts of an AI product that every team rebuilds, and most get subtly wrong: composer, streaming, reasoning, tools, sources.",
  selection: "Dropdowns, menus and the ⌘K palette. Full keyboard support, typeahead, and a highlight that glides instead of blinking.",
  overlays: "Dialogs, sheets, popovers, tooltips and toasts that open from where you clicked and close without losing your place.",
  inputs: "Controls with honest feedback: presses that land in under 100 ms and thumbs that keep their momentum.",
  layout: "Quiet building blocks for everything around them.",
};

export default function KitIndex() {
  const entries = kitEntries();
  const total = entries.length;
  const largest = Math.max(...entries.map(e => e.size?.total ?? 0));
  return (
    <>
      <header className="page-head wrap">
        <h1>The Kit</h1>
        <div className="page-head__aside">
          <p>{total} everyday components. The Kit has retired from the catalogue, so nothing new is coming, but everything here still works and still installs. Outcraft now makes <Link href="/sections">finished sections</Link>.</p>
          <div className="page-head__actions">
            <CopyChip light text="npx outcraft@latest add kit" label="Copy install command for the whole Kit">npx outcraft add kit</CopyChip>
            <Link className="btn btn--sm btn--ghost" href="/kit/remix">Remix the theme <Icon name="arrow" /></Link>
          </div>
        </div>
      </header>

      <div className="wrap kit-facts" aria-label="Kit at a glance">
        <div><strong>0</strong><span>runtime dependencies</span></div>
        <div><strong>{largest ? `≤ ${formatKB(largest)}` : "≤ 4 KB"}</strong><span>gzip per component, CSS included</span></div>
        <div><strong>WAI-ARIA</strong><span>patterns, keyboard-tested in a real browser</span></div>
        <div><strong>Springs</strong><span>that keep their velocity when you change your mind</span></div>
      </div>

      <KitBrowser groups={order.map(id => ({
        id,
        label: kitCategories.find(([c]) => c === id)?.[1] ?? id,
        intro: intros[id]!,
        items: entries.filter(e => e.category === id).map(e => ({
          slug: e.slug, name: e.name, summary: e.summary, size: e.size ? formatKB(e.size.total) : null,
          words: JSON.stringify([e.slug, e.name, e.summary, e.keywords]).toLowerCase(),
        })),
      }))} />
    </>
  );
}
