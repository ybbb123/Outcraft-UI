"use client";
import { useRef, useState } from "react";
import { MenuSurface, type MenuEntry } from "../menu";
import "../base.css";
import "../menu/style.css";

export interface ContextMenuProps {
  items: MenuEntry[];
  /** The region that responds to right-click, long-press and Shift+F10. */
  children: React.ReactNode;
  className?: string;
  "aria-label"?: string;
}

/** Right-click menu that opens at the pointer; long-press on touch; Shift+F10 or the menu key from the keyboard. */
export function ContextMenu({ items, children, className, ...aria }: ContextMenuProps) {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const region = useRef<HTMLDivElement>(null);
  const press = useRef(0);

  const openAt = (x: number, y: number) => setPoint({ x, y });
  return (
    <div ref={region} className={className} style={{ WebkitTouchCallout: "none" }}
      onContextMenu={e => { e.preventDefault(); openAt(e.clientX, e.clientY); }}
      onKeyDown={e => {
        if ((e.shiftKey && e.key === "F10") || e.key === "ContextMenu") {
          e.preventDefault();
          const r = (document.activeElement as HTMLElement)?.getBoundingClientRect() ?? region.current!.getBoundingClientRect();
          openAt(r.left + 8, r.bottom);
        }
      }}
      onPointerDown={e => {
        if (e.pointerType !== "touch") return;
        const { clientX, clientY } = e;
        press.current = window.setTimeout(() => openAt(clientX, clientY), 500);
      }}
      onPointerUp={() => clearTimeout(press.current)}
      onPointerMove={() => clearTimeout(press.current)}
      onPointerCancel={() => clearTimeout(press.current)}>
      {children}
      <MenuSurface items={items} open={!!point} anchor={region} point={point} side="bottom" align="start" label={aria["aria-label"]}
        onClose={() => setPoint(null)} />
    </div>
  );
}
export default ContextMenu;
