import type { Metadata } from "next";
import Link from "next/link";
import { CopyChip } from "@/components/CopyButton";
import { Icon } from "@/components/Icon";
import { KitDemo } from "@/components/kit/KitDemo";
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
          <p>{total} components built to the same standard as the Originals. Everything on this page is live: open the menus, type, drag.</p>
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

      {order.map(cat => {
        const label = kitCategories.find(([c]) => c === cat)?.[1] ?? cat;
        const items = entries.filter(e => e.category === cat);
        return (
          <section key={cat} className="kit-section wrap" aria-labelledby={`kit-${cat}`}>
            <div className="kit-section__head">
              <h2 id={`kit-${cat}`}>{label}</h2>
              <p>{intros[cat]}</p>
            </div>
            <div className="kit-grid">
              {items.map(e => (
                <article key={e.slug} className="kit-card" data-wide={e.slug === "prompt-input" || e.slug === "command" || undefined}>
                  <div className="kit-card__stage" data-slug={e.slug}><KitDemo slug={e.slug} /></div>
                  <div className="kit-card__meta">
                    <div>
                      <h3><Link href={`/kit/${e.slug}`}>{e.slug === "prompt-input" ? "Prompt input, in a working agent chat" : e.name}</Link></h3>
                      <p>{e.summary}</p>
                    </div>
                    {e.size && <span className="kit-card__size tabular">{formatKB(e.size.total)}</span>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
