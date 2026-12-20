"use client";
import { cx, fuzzy, Portal, useControllable, useDismiss, useFocusTrap, useGlide, useOcId, usePresence, useScrollLock, springs } from "@outcraft/kit-core";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "../_shared/icons";
import { Highlight } from "../combobox";
import { scrollIntoList, useActiveList } from "../_shared/useList";
import "../base.css";
import "../combobox/style.css";
import "./style.css";

export interface CommandItem { id?: string; label: string; hint?: string; keywords?: string[]; icon?: React.ReactNode; shortcut?: string; onSelect: () => void; disabled?: boolean }
export interface CommandGroup { heading: string; items: CommandItem[] }

export interface CommandPaletteProps {
  groups: CommandGroup[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Global shortcut, e.g. "mod+k" (⌘ on Apple, Ctrl elsewhere). Set to null to disable. */
  hotkey?: string | null;
  placeholder?: string;
  empty?: React.ReactNode;
  /** Shown under the list, e.g. keyboard hints. */
  footer?: React.ReactNode;
}

function matchesHotkey(e: KeyboardEvent, hotkey: string) {
  const parts = hotkey.toLowerCase().split("+");
  const key = parts.pop();
  const apple = /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
  const mod = parts.includes("mod");
  return e.key.toLowerCase() === key
    && (mod ? (apple ? e.metaKey : e.ctrlKey) : true)
    && (parts.includes("shift") === e.shiftKey)
    && (parts.includes("alt") === e.altKey);
}

/** ⌘K palette: fuzzy search across groups, ranked results, glide highlight, Enter to run. */
export function CommandPalette({ groups, open, defaultOpen = false, onOpenChange, hotkey = "mod+k", placeholder = "Type a command or search…", empty = "No results", footer }: CommandPaletteProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange);
  const [query, setQuery] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const glide = useRef<HTMLSpanElement>(null);
  const rows = useRef<Array<HTMLDivElement | null>>([]);
  const id = useOcId("cmd");
  const presence = usePresence<HTMLDivElement>(isOpen, { spring: springs.panel });
  useScrollLock(isOpen);
  useFocusTrap(panel, isOpen, { initial: input });
  useDismiss(panel, isOpen, () => setOpen(false), { onFocusOutside: false });

  useEffect(() => {
    if (!hotkey) return;
    const onKey = (e: KeyboardEvent) => { if (matchesHotkey(e, hotkey)) { e.preventDefault(); setOpen(!isOpen); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey, isOpen, setOpen]);
  useEffect(() => { if (!isOpen) setQuery(""); }, [isOpen]);

  const sections = useMemo(() => {
    if (!query.trim()) return groups.map(g => ({ heading: g.heading, items: g.items }));
    const scored = groups.flatMap(g => g.items.map(item => ({ g: g.heading, item, s: Math.max(fuzzy(query, item.label), ...(item.keywords ?? []).map(k => fuzzy(query, k) * 0.85)) })))
      .filter(r => r.s > 0).sort((a, b) => b.s - a.s);
    // Keep the best match on top, then group the rest by their heading in rank order.
    const order: string[] = [];
    for (const r of scored) if (!order.includes(r.g)) order.push(r.g);
    return order.map(h => ({ heading: h, items: scored.filter(r => r.g === h).map(r => r.item) }));
  }, [groups, query]);
  const flat = useMemo(() => sections.flatMap(s => s.items), [sections]);
  const nav = useActiveList(flat, { loop: true });
  useEffect(() => { nav.setActive(flat.findIndex(i => !i.disabled)); }, [flat]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { scrollIntoList(rows.current[nav.active]); }, [nav.active]);
  useGlide(list, glide, isOpen ? rows.current[nav.active] : null, { axis: "y" });

  const run = (item: CommandItem | undefined) => {
    if (!item || item.disabled) return;
    setOpen(false);
    requestAnimationFrame(() => item.onSelect());
  };

  let index = -1;
  return presence.mounted ? (
    <Portal>
      <div ref={presence.ref} className="oc-command-root">
        <div className="oc-dialog__scrim oc-command__scrim" aria-hidden="true" />
        <div ref={panel} role="dialog" aria-modal="true" aria-label="Command palette" className="oc-command">
          <div className="oc-command__search">
            <Search className="oc-command__search-icon" />
            <input ref={input} role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-autocomplete="list"
              aria-activedescendant={nav.active >= 0 ? `${id}-${nav.active}` : undefined}
              className="oc-command__input" placeholder={placeholder} value={query} spellCheck={false} autoComplete="off"
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); run(flat[nav.active]); } else nav.onKeyDown(e); }} />
            <kbd className="oc-command__esc">Esc</kbd>
          </div>
          <div ref={list} role="listbox" id={`${id}-list`} aria-label="Results" className="oc-list oc-command__list">
            <span ref={glide} className="oc-glide" aria-hidden="true" />
            {sections.map(s => (
              <div role="group" aria-label={s.heading} key={s.heading}>
                <div className="oc-group-label" aria-hidden="true">{s.heading}</div>
                {s.items.map(item => {
                  const i = ++index;
                  return (
                    <div key={item.id ?? `${s.heading}-${item.label}`} ref={el => { rows.current[i] = el; }} id={`${id}-${i}`} role="option"
                      aria-selected={i === nav.active} aria-disabled={item.disabled || undefined} className="oc-item oc-command__item"
                      onPointerMove={() => { if (!item.disabled && nav.active !== i) nav.setActive(i); }} onClick={() => run(item)}>
                      {item.icon && <span className="oc-item__icon">{item.icon}</span>}
                      <span className="oc-item__label"><Highlight text={item.label} query={query} />{item.hint && <span className="oc-command__hint"> {item.hint}</span>}</span>
                      {item.shortcut && <kbd className="oc-item__hint">{item.shortcut}</kbd>}
                    </div>
                  );
                })}
              </div>
            ))}
            {flat.length === 0 && <div className="oc-combobox__empty" role="status">{empty}</div>}
          </div>
          {footer !== null && (
            <div className="oc-command__footer" aria-hidden="true">
              {footer ?? <><span><kbd>↑</kbd><kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to run</span></>}
            </div>
          )}
        </div>
      </div>
    </Portal>
  ) : null;
}
export default CommandPalette;
