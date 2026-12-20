"use client";
import { move, typeahead } from "@outcraft/kit-core";
import { useCallback, useRef, useState } from "react";

export interface ListItemInfo { label: string; disabled?: boolean }

/**
 * Active-descendant list navigation shared by Select, Menu, Combobox and the
 * Command palette. DOM focus stays on one element; the active row is tracked
 * here and exposed through aria-activedescendant.
 */
export function useActiveList(items: ListItemInfo[], options: { loop?: boolean; typeahead?: boolean } = {}) {
  const [active, setActive] = useState(-1);
  const ta = useRef({ buffer: "", at: 0 });
  const disabled = useCallback((i: number) => !!items[i]?.disabled, [items]);

  const onKeyDown = (e: React.KeyboardEvent): boolean => {
    const n = items.length;
    let next: number | null = null;
    switch (e.key) {
      case "ArrowDown": next = active < 0 ? move(-1, "first", n, disabled) : move(active, 1, n, disabled, options.loop ?? true); break;
      case "ArrowUp": next = active < 0 ? move(-1, "last", n, disabled) : move(active, -1, n, disabled, options.loop ?? true); break;
      case "Home": next = move(-1, "first", n, disabled); break;
      case "End": next = move(-1, "last", n, disabled); break;
      case "PageDown": next = Math.min(n - 1, Math.max(0, active) + 8); if (disabled(next)) next = move(next, 1, n, disabled, false); break;
      case "PageUp": next = Math.max(0, active - 8); if (disabled(next)) next = move(next, -1, n, disabled, false); break;
      default:
        if (options.typeahead && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key !== " " || ta.current.buffer)) {
          const hit = typeahead(ta.current, e.key, performance.now(), items.map(i => i.label), active, disabled);
          if (hit >= 0) next = hit;
          else return e.key !== " ";
        }
    }
    if (next === null) return false;
    e.preventDefault();
    setActive(next);
    return true;
  };

  /** True while a typeahead buffer is being typed, so Space extends it instead of selecting. */
  const typing = () => performance.now() - ta.current.at < 1000 && ta.current.buffer.length > 0;
  return { active, setActive, onKeyDown, typing };
}

/** Scroll the active row into view within its list without moving the page. */
export function scrollIntoList(el: HTMLElement | null | undefined) {
  if (!el) return;
  // Walk up to the nearest scrollable list and adjust only its scrollTop; scrollIntoView would also scroll the page.
  let box = el.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  if (!box || box === document.body || box === document.documentElement) return;
  const b = box.getBoundingClientRect(), r = el.getBoundingClientRect(), pad = 5;
  if (r.top < b.top + pad) box.scrollTop -= b.top + pad - r.top;
  else if (r.bottom > b.bottom - pad) box.scrollTop += r.bottom - (b.bottom - pad);
}
