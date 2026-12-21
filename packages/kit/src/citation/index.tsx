"use client";
import { Portal, useAnchor, useOcId, usePresence, mergeRefs } from "@outcraft/kit-core";
import { useRef, useState } from "react";
import "../base.css";
import "./style.css";

export interface Source { title: string; url: string; snippet?: string; favicon?: string }

export interface CitationProps {
  /** 1-based number shown in the chip. */
  index: number;
  source: Source;
}

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

/** Inline numbered citation. Hover or focus previews the source; the chip itself links to it. */
export function Citation({ index, source }: CitationProps) {
  const [open, setOpen] = useState(false);
  const chip = useRef<HTMLAnchorElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const id = useOcId("cite");
  const presence = usePresence<HTMLDivElement>(open);
  useAnchor(chip, card, presence.mounted, { side: "top", offset: 6 });
  const show = () => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(true), 180); };
  const hide = () => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(false), 120); };
  return (
    <>
      <a ref={chip} href={source.url} target="_blank" rel="noreferrer" className="oc-cite oc-focus"
        aria-label={`Source ${index}: ${source.title}`} aria-describedby={open ? id : undefined}
        onPointerEnter={show} onPointerLeave={hide} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
        {index}
      </a>
      {presence.mounted && (
        <Portal>
          <div ref={mergeRefs(card, presence.ref)} id={id} role="tooltip" className="oc-pop oc-cite__card" onPointerEnter={show} onPointerLeave={hide}>
            <div className="oc-cite__host">
              {source.favicon && <img src={source.favicon} alt="" width={14} height={14} />}
              {host(source.url)}
            </div>
            <div className="oc-cite__title">{source.title}</div>
            {source.snippet && <p className="oc-cite__snippet">{source.snippet}</p>}
          </div>
        </Portal>
      )}
    </>
  );
}

/** A row of source cards for the end of an answer. */
export function Sources({ sources }: { sources: Source[] }) {
  return (
    <ol className="oc-sources" aria-label="Sources">
      {sources.map((s, i) => (
        <li key={s.url}>
          <a href={s.url} target="_blank" rel="noreferrer" className="oc-sources__item oc-focus">
            <span className="oc-sources__n">{i + 1}</span>
            <span className="oc-sources__text"><span className="oc-sources__title">{s.title}</span><span className="oc-sources__host">{host(s.url)}</span></span>
          </a>
        </li>
      ))}
    </ol>
  );
}
export default Citation;
