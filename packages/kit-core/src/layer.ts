"use client";
/**
 * Layers, focus and scroll: the behaviour every overlay shares.
 *
 * - useDismiss: a stack of open layers. Only the topmost reacts to Escape, an
 *   outside pointer or focus leaving it, so a menu inside a dialog closes alone.
 * - useFocusTrap: keeps Tab inside a modal, focuses the first sensible element on
 *   open and returns focus to the trigger on close.
 * - useScrollLock: ref-counted body lock that keeps the scrollbar gutter, so the
 *   page never shifts sideways.
 */
import { useEffect, useRef } from "react";

interface Layer { id: number; el: () => HTMLElement | null; dismiss: (reason: DismissReason) => void; inside: (t: Node) => boolean }
export type DismissReason = "escape" | "outside" | "focus";

const stack: Layer[] = [];
let nextId = 1;
let listening = false;

const top = () => stack[stack.length - 1];

function onKey(e: KeyboardEvent) {
  if (e.key !== "Escape" || e.defaultPrevented) return;
  const layer = top();
  if (!layer) return;
  e.preventDefault();
  e.stopPropagation();
  layer.dismiss("escape");
}
function onPointer(e: PointerEvent) {
  const layer = top();
  if (!layer) return;
  const target = e.target as Node;
  if (!layer.inside(target)) layer.dismiss("outside");
}
function onFocus(e: FocusEvent) {
  const layer = top();
  if (!layer || !(e.target instanceof Node)) return;
  if (!layer.inside(e.target)) layer.dismiss("focus");
}

function listen(on: boolean) {
  const m = on ? "addEventListener" : "removeEventListener";
  document[m]("keydown", onKey as EventListener, true);
  document[m]("pointerdown", onPointer as EventListener, true);
  document[m]("focusin", onFocus as EventListener, true);
  listening = on;
}

export interface DismissOptions {
  /** Elements that count as inside (usually the trigger). */
  ignore?: Array<React.RefObject<HTMLElement | null>>;
  /** Close when focus leaves the layer, default true. Modals keep focus trapped instead. */
  onFocusOutside?: boolean;
  onPointerOutside?: boolean;
  /** Elements matching this selector also count as inside (nested portalled layers such as submenus). */
  insideSelector?: string;
}

export function useDismiss(
  ref: React.RefObject<HTMLElement | null>,
  open: boolean,
  onDismiss: (reason: DismissReason) => void,
  options: DismissOptions = {},
) {
  const cb = useRef(onDismiss);
  cb.current = onDismiss;
  const opts = useRef(options);
  opts.current = options;
  useEffect(() => {
    if (!open) return;
    const layer: Layer = {
      id: nextId++,
      el: () => ref.current,
      inside: t => !!ref.current?.contains(t) || !!opts.current.ignore?.some(r => r.current?.contains(t)) || (!!opts.current.insideSelector && t instanceof Element && !!t.closest(opts.current.insideSelector)),
      dismiss: reason => {
        if (reason === "focus" && opts.current.onFocusOutside === false) return;
        if (reason === "outside" && opts.current.onPointerOutside === false) return;
        cb.current(reason);
      },
    };
    stack.push(layer);
    if (!listening) listen(true);
    return () => {
      const i = stack.indexOf(layer);
      if (i >= 0) stack.splice(i, 1);
      if (stack.length === 0 && listening) listen(false);
    };
  }, [open, ref]);
}

const TABBABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),[contenteditable="true"]';

export function tabbables(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(el => !el.closest("[inert]") && el.getClientRects().length > 0);
}

export function useFocusTrap(
  ref: React.RefObject<HTMLElement | null>,
  active: boolean,
  options: { initial?: React.RefObject<HTMLElement | null>; restore?: boolean } = {},
) {
  const opts = useRef(options);
  opts.current = options;
  useEffect(() => {
    if (!active) return;
    const root = ref.current;
    if (!root) return;
    const previous = document.activeElement as HTMLElement | null;
    const first = opts.current.initial?.current ?? root.querySelector<HTMLElement>("[data-autofocus]") ?? tabbables(root)[0] ?? root;
    if (first === root && !root.hasAttribute("tabindex")) root.tabIndex = -1;
    first.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const list = tabbables(root);
      if (list.length === 0) { e.preventDefault(); return; }
      const a = list[0]!, b = list[list.length - 1]!;
      if (e.shiftKey && (document.activeElement === a || document.activeElement === root)) { e.preventDefault(); b.focus(); }
      else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
    };
    root.addEventListener("keydown", onKey);
    return () => {
      root.removeEventListener("keydown", onKey);
      if (opts.current.restore !== false && previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [active, ref]);
}

let locks = 0;
let saved: { overflow: string; paddingRight: string } | null = null;

export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const body = document.body;
    if (locks++ === 0) {
      const gap = window.innerWidth - document.documentElement.clientWidth;
      saved = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
      body.style.overflow = "hidden";
      if (gap > 0) body.style.paddingRight = `${gap}px`;
    }
    return () => {
      if (--locks === 0 && saved) {
        body.style.overflow = saved.overflow;
        body.style.paddingRight = saved.paddingRight;
        saved = null;
      }
    };
  }, [active]);
}
