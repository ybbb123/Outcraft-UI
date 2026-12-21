"use client";
import { cx, Portal, useControllable, useDismiss, useFocusTrap, useOcId, usePresence, useScrollLock, springs } from "@outcraft/kit-core";
import { useRef } from "react";
import { Close } from "../_shared/icons";
import { cloneTrigger } from "../_shared/trigger";
import "../base.css";
import "./style.css";

export interface SheetProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactElement;
  side?: "right" | "left" | "bottom";
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  /** Drag the panel towards its edge to dismiss, with velocity. Default true. */
  draggable?: boolean;
  className?: string;
}

/** Edge panel. Drag it away like a physical sheet: a fast flick or passing 40% closes it, otherwise it springs back. */
export function Sheet({ open, defaultOpen = false, onOpenChange, trigger, side = "right", title, description, children, footer, draggable = true, className }: SheetProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange);
  const panel = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement>(null);
  const drag = useRef<{ start: number; last: number; t: number; v: number; size: number } | null>(null);
  const id = useOcId("sheet");
  const presence = usePresence<HTMLDivElement>(isOpen, { spring: springs.panel });
  useScrollLock(isOpen);
  useFocusTrap(panel, isOpen);
  useDismiss(panel, isOpen, () => setOpen(false), { onFocusOutside: false });

  const axis = side === "bottom" ? "y" : "x";
  const sign = side === "left" ? -1 : 1;
  const coord = (e: React.PointerEvent) => (axis === "y" ? e.clientY : e.clientX);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!draggable || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("input,textarea,select,button,a,[data-no-drag]")) return;
    const el = panel.current!;
    drag.current = { start: coord(e), last: coord(e), t: performance.now(), v: 0, size: axis === "y" ? el.offsetHeight : el.offsetWidth };
    el.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const now = performance.now(), c = coord(e);
    d.v = ((c - d.last) / Math.max(1, now - d.t)) * 1000;
    d.last = c; d.t = now;
    let offset = (c - d.start) * sign;
    if (offset < 0) offset = -Math.sqrt(-offset) * 3; // rubber band past the open position
    panel.current!.style.setProperty("--oc-drag", `${offset * sign}px`);
    panel.current!.dataset.dragging = "";
  };
  const onPointerUp = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const el = panel.current!;
    const offset = (d.last - d.start) * sign;
    delete el.dataset.dragging;
    el.style.setProperty("--oc-drag", "0px");
    if (offset > d.size * 0.4 || d.v * sign > 600) setOpen(false);
  };

  return (
    <>
      {trigger && cloneTrigger(trigger, triggerRef, { "aria-haspopup": "dialog", "aria-expanded": isOpen, onClick: () => setOpen(true) })}
      {presence.mounted && (
        <Portal>
          <div ref={presence.ref} className="oc-sheet-root" data-side={side}>
            <div className="oc-sheet__scrim" aria-hidden="true" />
            <div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${id}-title`}
              aria-describedby={description ? `${id}-desc` : undefined}
              className={cx("oc-sheet", className)}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              {side === "bottom" && <div className="oc-sheet__handle" aria-hidden="true" />}
              <header className="oc-sheet__header">
                <h2 id={`${id}-title`} className="oc-sheet__title">{title}</h2>
                {description && <p id={`${id}-desc`} className="oc-sheet__desc">{description}</p>}
              </header>
              <div className="oc-sheet__body">{children}</div>
              {footer && <footer className="oc-sheet__footer">{footer}</footer>}
              <button type="button" className="oc-sheet__close oc-focus" aria-label="Close" onClick={() => setOpen(false)}><Close /></button>
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}
export default Sheet;
