"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { defaults, type Schema } from "@outcraft/core";
import { originals } from "@outcraft/originals";
import { OriginalCanvas } from "@outcraft/react";
import { COST_LABEL, studioHref } from "@/lib/site";
import { Icon } from "./Icon";

const LIGHT = new Set(["optical-glass", "elastic-type", "liquid-cursor-reveal", "warped-grid", "ink-bleed-type", "cloth-banner", "paper-fold", "ferrofluid"]);
// Only moods shared by two or more works make useful filters; the rest stay searchable.
const moodCounts = originals.flatMap(o => o.tags.mood).reduce<Record<string, number>>((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {});
const moods = Object.keys(moodCounts).filter(k => moodCounts[k]! > 1).sort();

function haystack(o: (typeof originals)[number]) {
  return [o.name, o.tagline, o.description, o.medium, ...Object.values(o.tags).flat(), o.guidance.summary, ...o.guidance.use]
    .join(" ").toLowerCase();
}

export function Explore() {
  const [query, setQuery] = useState("");
  const [mood, setMood] = useState<string | null>(null);
  const index = useMemo(() => originals.map(o => [o, haystack(o)] as const), []);
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = index
    .filter(([o, text]) => (!mood || o.tags.mood.includes(mood)) && terms.every(t => text.includes(t)))
    .map(([o]) => o);

  return (
    <>
      <div className="filters wrap">
        <label className="search">
          <Icon name="search" />
          <span className="sr-only">Search Originals</span>
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Try “hero background”, “playful”, “page transition”" />
        </label>
        <div className="pills" role="group" aria-label="Filter by mood">
          <button type="button" className="pill" aria-pressed={mood === null} onClick={() => setMood(null)}>All</button>
          {moods.map(m => (
            <button key={m} type="button" className="pill" aria-pressed={mood === m} onClick={() => setMood(mood === m ? null : m)}>
              {m[0]!.toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">{shown.length} Originals shown</p>
      {shown.length ? (
        <div className="gallery">
          {shown.map(o => {
            const first = Object.keys(o.presets)[0];
            const params = { ...defaults(o.schema as Schema), ...(first ? o.presets[first] : {}), ...o.presets["show reel"] };
            return (
              <Link key={o.slug} href={studioHref(o.slug)} className="card">
                <div className="card__work" style={LIGHT.has(o.slug) ? { background: "var(--mist)" } : undefined}>
                  <OriginalCanvas original={o} params={params as never} context="shared" interactive />
                </div>
                <div className="card__meta">
                  <div>
                    <h2>{o.name} <span className="card__arrow" aria-hidden="true">→</span></h2>
                    <p>{o.tagline}</p>
                  </div>
                  <span className="cost">{COST_LABEL[o.cost]} GPU load</span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="wrap" style={{ padding: "48px 0 96px" }}>
          <p style={{ fontSize: "var(--step-1)" }}>Nothing matches “{query}”{mood ? ` in ${mood}` : ""}.</p>
          <p style={{ color: "var(--stone)", marginTop: 8 }}>
            The Archive holds 1,617 third-party components. <Link href={`/archive?q=${encodeURIComponent(query)}`}>Search it instead</Link>.
          </p>
        </div>
      )}
    </>
  );
}
