"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../Icon";
import { KitDemo } from "./KitDemo";

export interface KitItem { slug: string; name: string; summary: string; size: string | null; words: string }
export interface KitGroup { id: string; label: string; intro: string; items: KitItem[] }

/** The Kit index: every component live, narrowed by category and search. The choice lives in the URL. */
export function KitBrowser({ groups }: { groups: KitGroup[] }) {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const start = useRef<HTMLDivElement>(null), read = useRef(false);
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  useEffect(() => {
    const q = new URLSearchParams(location.search), c = q.get("category");
    if (c && groups.some(g => g.id === c)) setCategory(c);
    if (q.get("q")) setQuery(q.get("q")!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!read.current) { read.current = true; return; }
    const q = new URLSearchParams();
    if (category !== "all") q.set("category", category);
    if (query.trim()) q.set("q", query.trim());
    const s = q.toString();
    history.replaceState(history.state, "", location.pathname + (s ? `?${s}` : ""));
  }, [category, query]);

  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = useMemo(() => new Set(groups.flatMap(g => g.items.filter(i => (category === "all" || g.id === category) && terms.every(t => i.words.includes(t))).map(i => i.slug))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups, category, query]);

  function choose(id: string) {
    setCategory(id);
    // Deep in the page, a shorter list would leave you looking at the footer.
    // Measured from a marker above the bar: a stuck bar reports where it is stuck.
    const top = (start.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 63;
    if (window.scrollY > top) requestAnimationFrame(() => window.scrollTo({ top }));
  }

  return (
    <>
      <div ref={start} />
      <div className="kit-bar">
        <div className="kit-bar__inner wrap">
          <div className="pills" role="group" aria-label="Filter by category">
            {[{ id: "all", label: "All", n: total }, ...groups.map(g => ({ id: g.id, label: g.label, n: g.items.length }))].map(c => (
              <button key={c.id} type="button" className="pill" aria-pressed={category === c.id} onClick={() => choose(c.id)}>
                {c.label} <span className="pill__n tabular">{c.n}</span>
              </button>
            ))}
          </div>
          <label className="search">
            <Icon name="search" />
            <span className="sr-only">Search the Kit</span>
            <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search the Kit" />
          </label>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{shown.size} components shown</p>

      {groups.map(g => (
        <section key={g.id} className="kit-section wrap" aria-labelledby={`kit-${g.id}`} hidden={!g.items.some(i => shown.has(i.slug))}>
          <div className="kit-section__head">
            <h2 id={`kit-${g.id}`}>{g.label}</h2>
            <p>{g.intro}</p>
          </div>
          <div className="kit-grid">
            {g.items.map(i => (
              // Hidden rather than removed, so a half-typed demo is as you left it.
              <article key={i.slug} className="kit-card" hidden={!shown.has(i.slug)} data-wide={i.slug === "prompt-input" || i.slug === "command" || undefined}>
                <div className="kit-card__stage" data-slug={i.slug}><KitDemo slug={i.slug} /></div>
                <div className="kit-card__meta">
                  <div>
                    <h3><Link href={`/kit/${i.slug}`}>{i.slug === "prompt-input" ? "Prompt input, in a working agent chat" : i.name}</Link></h3>
                    <p>{i.summary}</p>
                  </div>
                  {i.size && <span className="kit-card__size tabular">{i.size}</span>}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
      {shown.size === 0 && (
        <div className="wrap" style={{ paddingBottom: 96 }}>
          <p style={{ fontSize: "var(--step-1)" }}>Nothing in the Kit matches “{query}”{category === "all" ? "" : ` in ${groups.find(g => g.id === category)!.label}`}.</p>
          <p style={{ marginTop: 14 }}><button type="button" className="btn btn--sm btn--ghost" onClick={() => { setQuery(""); setCategory("all"); }}>Show everything</button></p>
        </div>
      )}
    </>
  );
}
