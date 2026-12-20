"use client";
import { cx, Portal, mergeRefs, useAnchor, useControllable, useDismiss, useGlide, useOcId, usePresence, type Align, type Side } from "@outcraft/kit-core";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight } from "../_shared/icons";
import { cloneTrigger } from "../_shared/trigger";
import { scrollIntoList, useActiveList } from "../_shared/useList";
import "../base.css";
import "./style.css";

export type MenuEntry =
  | { type?: "item"; label: string; onSelect?: () => void; icon?: React.ReactNode; shortcut?: string; disabled?: boolean; danger?: boolean; href?: string }
  | { type: "checkbox"; label: string; checked: boolean; onCheckedChange: (v: boolean) => void; shortcut?: string; disabled?: boolean }
  | { type: "submenu"; label: string; icon?: React.ReactNode; items: MenuEntry[]; disabled?: boolean }
  | { type: "separator" }
  | { type: "label"; label: string };

const actionable = (e: MenuEntry): e is Exclude<MenuEntry, { type: "separator" } | { type: "label" }> => e.type !== "separator" && e.type !== "label";

export interface MenuProps {
  trigger: React.ReactElement;
  items: MenuEntry[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: Side;
  align?: Align;
  "aria-label"?: string;
  className?: string;
}

/** Action menu: opens on click, Enter, Space or ArrowDown; typeahead; submenus open on hover or ArrowRight. */
export function Menu({ trigger, items, open, defaultOpen = false, onOpenChange, side = "bottom", align = "start", className, ...aria }: MenuProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange);
  const anchor = useRef<HTMLElement>(null);
  const [focusLast, setFocusLast] = useState(false);
  return (
    <>
      {cloneTrigger(trigger, anchor, {
        "aria-haspopup": "menu",
        "aria-expanded": isOpen,
        onClick: () => setOpen(!isOpen),
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setFocusLast(e.key === "ArrowUp"); setOpen(true); }
        },
      })}
      <MenuSurface items={items} open={isOpen} anchor={anchor} side={side} align={align} focusLast={focusLast}
        onClose={(restore) => { setOpen(false); setFocusLast(false); if (restore) anchor.current?.focus(); }} className={className} label={aria["aria-label"]} />
    </>
  );
}

export interface MenuSurfaceProps {
  items: MenuEntry[];
  open: boolean;
  anchor: React.RefObject<HTMLElement | null>;
  point?: { x: number; y: number } | null;
  side?: Side;
  align?: Align;
  focusLast?: boolean;
  onClose: (restoreFocus: boolean) => void;
  /** For submenus: close only this level. */
  onBack?: () => void;
  depth?: number;
  /** Shared by every level of one menu tree, so clicks in a submenu count as inside. */
  rootId?: string;
  className?: string;
  label?: string;
}

/** The floating list shared by Menu, ContextMenu and submenus. */
export function MenuSurface({ items, open, anchor, point, side = "bottom", align = "start", focusLast, onClose, onBack, depth = 0, rootId, className, label }: MenuSurfaceProps) {
  const pop = useRef<HTMLDivElement>(null);
  const glide = useRef<HTMLSpanElement>(null);
  const rows = useRef<Array<HTMLDivElement | null>>([]);
  const id = useOcId("menu");
  const tree = rootId ?? id;
  const flat = items.map(e => (actionable(e) ? { label: e.label, disabled: e.disabled } : { label: "", disabled: true }));
  const nav = useActiveList(flat, { typeahead: true, loop: true });
  const [sub, setSub] = useState<number | null>(null);
  const subTimer = useRef(0);
  const presence = usePresence<HTMLDivElement>(open);
  const subAnchor = useRef<HTMLElement | null>(null);
  useAnchor(anchor, pop, presence.mounted, { side, align, offset: depth ? -4 : point ? 2 : 6, point: point ?? null });
  // The root closes the whole tree; a submenu layer only answers Escape, by stepping back one level.
  useDismiss(pop, open, reason => (depth === 0 ? onClose(reason === "escape") : reason === "escape" && onBack?.()), depth === 0
    ? { ignore: [anchor], insideSelector: `[data-oc-menu-tree="${tree}"]` }
    : { onPointerOutside: false, onFocusOutside: false });
  useGlide(pop, glide, open ? rows.current[nav.active] : null, { axis: "y", inset: 0 });

  useEffect(() => {
    if (!open) { setSub(null); return; }
    nav.setActive(focusLast ? flat.length - 1 - [...flat].reverse().findIndex(f => !f.disabled) : flat.findIndex(f => !f.disabled));
    pop.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => { scrollIntoList(rows.current[nav.active]); }, [nav.active]);
  useEffect(() => () => clearTimeout(subTimer.current), []);

  const activate = (i: number) => {
    const e = items[i];
    if (!e || !actionable(e) || e.disabled) return;
    if (e.type === "submenu") { subAnchor.current = rows.current[i] ?? null; setSub(i); return; }
    if (e.type === "checkbox") { e.onCheckedChange(!e.checked); return; }
    e.onSelect?.();
    if (e.href) window.location.assign(e.href);
    onClose(true);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (sub !== null) return;
    const rtl = pop.current?.closest<HTMLElement>("[dir]")?.dir === "rtl";
    const into = rtl ? "ArrowLeft" : "ArrowRight", out = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === "Enter" || (e.key === " " && !nav.typing())) { e.preventDefault(); activate(nav.active); return; }
    if (e.key === into && items[nav.active]?.type === "submenu") { e.preventDefault(); activate(nav.active); return; }
    if ((e.key === out || e.key === "Escape") && depth > 0) { e.preventDefault(); e.stopPropagation(); onBack?.(); return; }
    if (e.key === "Tab") { e.preventDefault(); onClose(false); return; }
    nav.onKeyDown(e);
  };

  if (!presence.mounted) return null;
  return (
    <Portal>
      <div ref={mergeRefs(pop, presence.ref)} role="menu" id={id} data-oc-menu-tree={tree} aria-label={label} tabIndex={-1} className={cx("oc-pop oc-list oc-menu", className)} data-icons={items.some(e => (actionable(e) && "icon" in e && e.icon) || e.type === "checkbox") || undefined}
        aria-activedescendant={nav.active >= 0 ? `${id}-${nav.active}` : undefined} onKeyDown={onKeyDown}
        onPointerLeave={() => { if (sub === null) nav.setActive(-1); }}>
        <span ref={glide} className="oc-glide" aria-hidden="true" />
        {items.map((e, i) => {
          if (e.type === "separator") return <div key={i} role="separator" className="oc-sep" />;
          if (e.type === "label") return <div key={i} className="oc-group-label" role="presentation">{e.label}</div>;
          const role = e.type === "checkbox" ? "menuitemcheckbox" : "menuitem";
          return (
            <div key={i} ref={el => { rows.current[i] = el; }} id={`${id}-${i}`} role={role}
              aria-checked={e.type === "checkbox" ? e.checked : undefined}
              aria-haspopup={e.type === "submenu" ? "menu" : undefined}
              aria-expanded={e.type === "submenu" ? sub === i : undefined}
              aria-disabled={e.disabled || undefined}
              data-danger={(e.type === undefined || e.type === "item") && e.danger ? "" : undefined}
              className="oc-item"
              onPointerMove={() => {
                if (e.disabled) return;
                if (nav.active !== i) nav.setActive(i);
                clearTimeout(subTimer.current);
                if (e.type === "submenu") { if (sub !== i) subTimer.current = window.setTimeout(() => { subAnchor.current = rows.current[i] ?? null; setSub(i); }, 120); }
                else if (sub !== null) subTimer.current = window.setTimeout(() => setSub(null), 260);
              }}
              onClick={() => activate(i)}>
              {e.type === "checkbox" ? <Check className="oc-item__icon" style={{ visibility: e.checked ? "visible" : "hidden" }} /> : "icon" in e && e.icon ? <span className="oc-item__icon">{e.icon}</span> : null}
              <span className="oc-item__label">{e.label}</span>
              {"shortcut" in e && e.shortcut && <kbd className="oc-item__hint">{e.shortcut}</kbd>}
              {e.type === "submenu" && <ChevronRight className="oc-item__hint oc-menu__chevron" />}
            </div>
          );
        })}
        {sub !== null && items[sub]?.type === "submenu" && (
          <MenuSurface items={(items[sub] as { items: MenuEntry[] }).items} open anchor={subAnchor} side="right" align="start" depth={depth + 1} rootId={tree}
            onClose={onClose} onBack={() => { setSub(null); pop.current?.focus(); }} />
        )}
      </div>
    </Portal>
  );
}
export default Menu;
