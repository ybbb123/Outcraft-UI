"use client";
import { Portal, useAnchor, useOcId, usePresence, mergeRefs, type Side } from "@outcraft/kit-core";
import { useEffect, useRef, useState } from "react";
import { cloneTrigger } from "../_shared/trigger";
import "../base.css";
import "./style.css";

export interface TooltipProps {
  content: React.ReactNode;
  /** One focusable element. */
  children: React.ReactElement;
  side?: Side;
  /** Hover delay before the first tooltip, ms. Once one is open, neighbours open instantly. */
  delay?: number;
  /** Keyboard shortcut shown at the end, e.g. "⌘K". */
  shortcut?: string;
}

// Shared "warm" window: after a tooltip closes, the next one skips its delay.
let warmUntil = 0;

/** A label that appears on hover or keyboard focus. Never put interactive content inside. */
export function Tooltip({ content, children, side = "top", delay = 500, shortcut }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(0);
  const id = useOcId("tip");
  const presence = usePresence<HTMLDivElement>(open, { spring: { stiffness: 700, damping: 46, mass: 1 } });
  useAnchor(anchor, tip, presence.mounted, { side, offset: 6 });

  const show = (instant = false) => {
    clearTimeout(timer.current);
    if (instant || performance.now() < warmUntil) setOpen(true);
    else timer.current = window.setTimeout(() => setOpen(true), delay);
  };
  const hide = () => {
    clearTimeout(timer.current);
    if (open) warmUntil = performance.now() + 400;
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <>
      {cloneTrigger(children, anchor, {
        "aria-describedby": open ? id : undefined,
        onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") show(); },
        onPointerLeave: hide,
        onPointerDown: hide,
        onFocus: (e: React.FocusEvent) => { if ((e.target as HTMLElement).matches(":focus-visible")) show(true); },
        onBlur: hide,
      })}
      {presence.mounted && (
        <Portal>
          <div ref={mergeRefs(tip, presence.ref)} id={id} role="tooltip" className="oc-pop oc-tooltip">
            {content}
            {shortcut && <kbd className="oc-tooltip__kbd">{shortcut}</kbd>}
          </div>
        </Portal>
      )}
    </>
  );
}
export default Tooltip;
