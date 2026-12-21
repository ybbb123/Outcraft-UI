"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createSearch } from "@outcraft/archive/search";
import { ARCHIVE_DATA_URL, ARCHIVE_GALLERY_URL, archiveComponentUrl } from "@/lib/site";
import { Icon } from "./Icon";

type Row = { id: string; library: string; name: string; title?: string; description?: string; category?: string; framework?: string; docs?: string };
type Hit = { row: Row; variants?: string[] };
type Engine = { find(o: { query: string; limit: number; offset?: number }): { total: number; hits: Hit[]; correctedQuery?: string; nextOffset: number | null }; libraries: Map<string, { name: string }> };

let cached: Promise<Engine> | null = null;
function load() {
  cached ??= fetch(ARCHIVE_DATA_URL)
    .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(data => createSearch(data, undefined) as Engine)
    .catch(e => { cached = null; throw e; });
  return cached;
}

export function ArchiveSearch() {
  const initial = useSearchParams().get("q") ?? "";
  const [query, setQuery] = useState(initial);
  const [limit, setLimit] = useState(24);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { load().then(setEngine, () => setError(true)); }, []);
  useEffect(() => {
    setLimit(24);
    const t = setTimeout(() => history.replaceState(null, "", query ? `?q=${encodeURIComponent(query)}` : location.pathname), 300);
    return () => clearTimeout(t);
  }, [query]);

  const result = useMemo(() => engine?.find({ query, limit }) ?? null, [engine, query, limit]);

  return (
    <div className="wrap" style={{ paddingBottom: 96 }}>
      <div className="notice">
        <Icon name="external" style={{ width: 18, height: 18, flex: "none", marginTop: 2, color: "var(--cobalt)" }} />
        <p>
          The Archive is read-only and no longer curated. Results link to each library’s own docs. For the full visual
          gallery with live previews, <a href={ARCHIVE_GALLERY_URL}>open the original Archive gallery</a>.
          {" "}For new work, start with the <Link href="/originals">Originals</Link>.
        </p>
      </div>

      <div className="filters">
        <label className="search">
          <Icon name="search" />
          <span className="sr-only">Search the Archive</span>
          <input ref={input} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search 1,617 components: “date picker”, “marquee”, “toast”" autoFocus={Boolean(initial)} />
        </label>
      </div>

      {error ? (
        <p role="alert">The Archive index couldn’t be loaded. <button type="button" className="btn btn--sm btn--ghost" onClick={() => { setError(false); load().then(setEngine, () => setError(true)); }}>Try again</button></p>
      ) : !result ? (
        <p style={{ color: "var(--stone)" }} aria-live="polite">Loading the index…</p>
      ) : (
        <>
          <p style={{ color: "var(--stone)", fontSize: "0.9rem", marginBottom: 12 }} aria-live="polite">
            {result.correctedQuery ? <>Showing results for “{result.correctedQuery}”. </> : null}
            {result.total.toLocaleString("en")} {query ? "matches" : "entries, variants grouped"}
          </p>
          <ul className="results">
            {result.hits.map(({ row, variants }) => (
              <li key={row.id} className="result">
                <a href={archiveComponentUrl(row.id, query)}>
                  <h3>{row.title || row.name}</h3>
                </a>
                <p>{row.description || row.category}</p>
                <div className="result__meta">
                  <span>{engine!.libraries.get(row.library)?.name ?? row.library}</span>
                  <span>{[row.framework, variants && variants.length > 1 ? `${variants.length} variants` : null].filter(Boolean).join(" · ")}</span>
                </div>
              </li>
            ))}
          </ul>
          {result.nextOffset !== null ? (
            <div style={{ display: "flex", justifyContent: "center", paddingTop: 28 }}>
              {limit < 60
                ? <button type="button" className="btn btn--ghost" onClick={() => setLimit(l => Math.min(60, l + 24))}>Show more</button>
                : <p style={{ color: "var(--stone)" }}>Refine the search to see more, or browse everything in the <a href={ARCHIVE_GALLERY_URL}>Archive gallery</a>.</p>}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
