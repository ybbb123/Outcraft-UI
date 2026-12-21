"use client";
import { cx, Portal, useControllable, useDismiss, useFocusTrap, useOcId, usePresence, useScrollLock, mergeRefs, springs } from "@outcraft/kit-core";
import { useRef } from "react";
import { Close } from "../_shared/icons";
import { cloneTrigger } from "../_shared/trigger";
import "../base.css";
import "./style.css";

export interface DialogProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional element that opens the dialog. */
  trigger?: React.ReactElement;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Buttons row, aligned to the end. */
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  /** "alertdialog" blocks outside clicks and is announced as urgent. */
  role?: "dialog" | "alertdialog";
  /** Hide the close button in the corner. */
  hideClose?: boolean;
  /** Element to focus first; defaults to the first field or button. */
  initialFocus?: React.RefObject<HTMLElement | null>;
  className?: string;
}

/** Modal dialog: traps focus, locks scroll, restores focus to the trigger, closes on Escape. */
export function Dialog({ open, defaultOpen = false, onOpenChange, trigger, title, description, children, footer, size = "md", role = "dialog", hideClose, initialFocus, className }: DialogProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange);
  const panel = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement>(null);
  const id = useOcId("dialog");
  const presence = usePresence<HTMLDivElement>(isOpen, { spring: springs.panel });
  useScrollLock(isOpen);
  useFocusTrap(panel, isOpen, { initial: initialFocus });
  useDismiss(panel, isOpen, () => setOpen(false), { onFocusOutside: false, onPointerOutside: role === "dialog" });

  return (
    <>
      {trigger && cloneTrigger(trigger, triggerRef, { "aria-haspopup": "dialog", "aria-expanded": isOpen, onClick: () => setOpen(true) })}
      {presence.mounted && (
        <Portal>
          <div ref={presence.ref} className="oc-dialog-root">
            <div className="oc-dialog__scrim" aria-hidden="true" />
            <div
              ref={mergeRefs(panel)}
              role={role}
              aria-modal="true"
              aria-labelledby={`${id}-title`}
              aria-describedby={description ? `${id}-desc` : undefined}
              className={cx("oc-dialog", className)}
              data-size={size}
            >
              <header className="oc-dialog__header">
                <h2 id={`${id}-title`} className="oc-dialog__title">{title}</h2>
                {description && <p id={`${id}-desc`} className="oc-dialog__desc">{description}</p>}
              </header>
              {children && <div className="oc-dialog__body">{children}</div>}
              {footer && <footer className="oc-dialog__footer">{footer}</footer>}
              {!hideClose && (
                <button type="button" className="oc-dialog__close oc-focus" aria-label="Close" onClick={() => setOpen(false)}>
                  <Close />
                </button>
              )}
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}
export default Dialog;
