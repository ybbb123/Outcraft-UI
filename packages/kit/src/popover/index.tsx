"use client";
import { cx, Portal, useAnchor, useControllable, useDismiss, useFocusTrap, useOcId, usePresence, mergeRefs, type Align, type Side } from "@outcraft/kit-core";
import { useRef } from "react";
import { cloneTrigger } from "../_shared/trigger";
import "../base.css";
import "./style.css";

export interface PopoverProps {
  /** The element that toggles the popover, usually a Button. */
  trigger: React.ReactElement;
  children: React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: Side;
  align?: Align;
  offset?: number;
  /** Show a small arrow pointing at the trigger. */
  arrow?: boolean;
  /** Accessible name for the dialog surface. */
  "aria-label"?: string;
  className?: string;
}

/** Non-modal floating panel anchored to its trigger. Focus moves in, Escape or an outside click closes, focus returns. */
export function Popover({ trigger, children, open, defaultOpen = false, onOpenChange, side = "bottom", align = "center", offset = 8, arrow, className, ...aria }: PopoverProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange);
  const anchor = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useOcId("popover");
  const presence = usePresence<HTMLDivElement>(isOpen);
  useAnchor(anchor, panel, presence.mounted, { side, align, offset: arrow ? offset + 4 : offset, arrow: arrow ? 12 : 0 });
  useDismiss(panel, isOpen, () => setOpen(false), { ignore: [anchor] });
  useFocusTrap(panel, isOpen, { restore: true });

  return (
    <>
      {cloneTrigger(trigger, anchor, {
        "aria-haspopup": "dialog",
        "aria-expanded": isOpen,
        "aria-controls": isOpen ? id : undefined,
        onClick: () => setOpen(!isOpen),
      })}
      {presence.mounted && (
        <Portal>
          <div ref={mergeRefs(panel, presence.ref)} id={id} role="dialog" aria-label={aria["aria-label"]} className={cx("oc-pop oc-popover", className)} data-arrow={arrow || undefined}>
            {children}
            {arrow && <span className="oc-popover__arrow" aria-hidden="true" />}
          </div>
        </Portal>
      )}
    </>
  );
}
export default Popover;
