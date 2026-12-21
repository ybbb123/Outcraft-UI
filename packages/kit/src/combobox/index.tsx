"use client";
import { cx, fuzzy, Portal, mergeRefs, useAnchor, useControllable, useDismiss, useGlide, useOcId, usePresence } from "@outcraft/kit-core";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "../_shared/icons";
import { scrollIntoList, useActiveList } from "../_shared/useList";
import { useField } from "../field";
import "../base.css";
import "../field/style.css";
import "./style.css";

export interface ComboboxOption { value: string; label: string; description?: string; keywords?: string[]; disabled?: boolean }

export interface ComboboxProps {
  options: ComboboxOption[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  placeholder?: string;
  /** Shown when nothing matches. */
  empty?: React.ReactNode;
  disabled?: boolean;
  "aria-label"?: string;
  name?: string;
  className?: string;
  /** Custom filter; defaults to fuzzy matching on label and keywords. */
  filter?: (query: string, option: ComboboxOption) => number;
}

/** Type to filter, arrows to move, Enter to pick. Matches rank by prefix, then word start, then fuzzy. */
export function Combobox({ options, value, defaultValue = null, onValueChange, placeholder = "Search…", empty = "No matches", disabled, name, className, filter, ...aria }: ComboboxProps) {
  const field = useField();
  const [current, setCurrent] = useControllable<string | null>(value === undefined ? undefined : value, defaultValue, onValueChange);
  const selected = options.find(o => o.value === current) ?? null;
  const [query, setQuery] = useState(selected?.label ?? "");
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const glide = useRef<HTMLSpanElement>(null);
  const rows = useRef<Array<HTMLDivElement | null>>([]);
  const id = useOcId("combo", field?.id);

  const results = useMemo(() => {
    if (!dirty || !query.trim()) return options;
    const score = filter ?? ((q: string, o: ComboboxOption) => Math.max(fuzzy(q, o.label), ...(o.keywords ?? []).map(k => fuzzy(q, k) * 0.9)));
    return options.map(o => ({ o, s: score(query, o) })).filter(r => r.s > 0).sort((a, b) => b.s - a.s).map(r => r.o);
  }, [options, query, dirty, filter]);

  const nav = useActiveList(results, { loop: true });
  const presence = usePresence<HTMLDivElement>(open);
  useAnchor(wrap, pop, presence.mounted, { side: "bottom", align: "start", offset: 6, matchWidth: true });
  useDismiss(pop, open, () => close(), { ignore: [wrap] });
  useGlide(list, glide, open ? rows.current[nav.active] : null, { axis: "y" });

  useEffect(() => { if (!dirty) setQuery(selected?.label ?? ""); }, [selected?.label, dirty]);
  useEffect(() => { if (open) nav.setActive(dirty ? (results.length ? 0 : -1) : Math.max(0, results.findIndex(o => o.value === current))); }, [results, open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { scrollIntoList(rows.current[nav.active]); }, [nav.active]);

  function close() { setOpen(false); setDirty(false); setQuery(selected?.label ?? ""); }
  const choose = (o: ComboboxOption | undefined) => {
    if (!o || o.disabled) return;
    setCurrent(o.value);
    setQuery(o.label);
    setDirty(false);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" && !open) { e.preventDefault(); setOpen(true); return; }
    if (e.key === "Enter" && open) { e.preventDefault(); choose(results[nav.active]); return; }
    if (e.key === "Escape") { if (open) { e.preventDefault(); close(); } else if (query) { setQuery(""); setCurrent(null); } return; }
    if (e.key === "Tab" && open) { close(); return; }
    if (open && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "PageDown" || e.key === "PageUp")) nav.onKeyDown(e);
  };

  return (
    <div ref={wrap} className={cx("oc-input oc-combobox", className)} data-disabled={disabled || undefined} data-open={open || undefined}>
      <input
        ref={mergeRefs(input)}
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open && nav.active >= 0 ? `${id}-opt-${nav.active}` : undefined}
        aria-label={aria["aria-label"]}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        className="oc-input__control"
        placeholder={placeholder}
        value={query}
        disabled={disabled ?? field?.disabled}
        autoComplete="off"
        spellCheck={false}
        onChange={e => { setQuery(e.target.value); setDirty(true); setOpen(true); }}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      <button type="button" tabIndex={-1} aria-hidden="true" className="oc-combobox__toggle" onClick={() => { setOpen(!open); input.current?.focus(); }}>
        <ChevronDown />
      </button>
      {name && <input type="hidden" name={name} value={current ?? ""} />}
      {presence.mounted && (
        <Portal>
          <div ref={mergeRefs(pop, presence.ref)} className="oc-pop">
            <div ref={list} role="listbox" id={`${id}-list`} aria-label={aria["aria-label"]} aria-labelledby={field?.labelId} className="oc-list">
              <span ref={glide} className="oc-glide" aria-hidden="true" />
              {results.map((o, i) => (
                <div key={o.value} ref={el => { rows.current[i] = el; }} id={`${id}-opt-${i}`} role="option"
                  aria-selected={o.value === current} aria-disabled={o.disabled || undefined}
                  className="oc-item" onPointerDown={e => e.preventDefault()}
                  onPointerMove={() => { if (!o.disabled && nav.active !== i) nav.setActive(i); }} onClick={() => choose(o)}>
                  <span className="oc-item__label"><Highlight text={o.label} query={dirty ? query : ""} />{o.description && <span className="oc-item__desc">{o.description}</span>}</span>
                  <Check className="oc-item__check" style={{ visibility: o.value === current ? "visible" : "hidden" }} />
                </div>
              ))}
              {results.length === 0 && <div className="oc-combobox__empty" role="status">{empty}</div>}
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}

/** Bold the matched characters. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase();
  if (!q) return <>{text}</>;
  const t = text.toLowerCase();
  const at = t.indexOf(q);
  if (at >= 0) return <>{text.slice(0, at)}<mark className="oc-mark">{text.slice(at, at + q.length)}</mark>{text.slice(at + q.length)}</>;
  const out: React.ReactNode[] = [];
  let qi = 0;
  for (let i = 0; i < text.length; i++) {
    if (qi < q.length && t[i] === q[qi]) { out.push(<mark key={i} className="oc-mark">{text[i]}</mark>); qi++; }
    else out.push(text[i]);
  }
  return <>{out}</>;
}
export default Combobox;
