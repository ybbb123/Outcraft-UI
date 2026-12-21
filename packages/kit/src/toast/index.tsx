"use client";
import { announce, cx, Portal, usePausableTimer } from "@outcraft/kit-core";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Close } from "../_shared/icons";
import "../base.css";
import "./style.css";

export interface ToastOptions {
  description?: React.ReactNode;
  variant?: "default" | "success" | "error" | "loading";
  /** ms; Infinity keeps it until dismissed. Default 4000, errors 7000. */
  duration?: number;
  action?: { label: string; onClick: () => void };
  id?: string;
}
interface ToastItem extends ToastOptions { id: string; title: React.ReactNode; createdAt: number; leaving?: boolean }

let items: ToastItem[] = [];
const listeners = new Set<() => void>();
const emit = () => { items = [...items]; listeners.forEach(l => l()); };
let counter = 0;

function add(title: React.ReactNode, options: ToastOptions = {}) {
  const id = options.id ?? `t${++counter}`;
  const existing = items.findIndex(t => t.id === id);
  const item: ToastItem = { ...options, id, title, createdAt: Date.now() };
  if (existing >= 0) items[existing] = item; else items.unshift(item);
  if (typeof title === "string") announce(title, options.variant === "error" ? "assertive" : "polite");
  emit();
  return id;
}

/** Show a toast from anywhere. Returns its id so it can be updated or dismissed. */
export const toast = Object.assign(add, {
  success: (title: React.ReactNode, o?: ToastOptions) => add(title, { ...o, variant: "success" }),
  error: (title: React.ReactNode, o?: ToastOptions) => add(title, { ...o, variant: "error" }),
  loading: (title: React.ReactNode, o?: ToastOptions) => add(title, { ...o, variant: "loading", duration: Infinity }),
  dismiss: (id?: string) => { items = items.map(t => (!id || t.id === id ? { ...t, leaving: true } : t)); emit(); },
  /** Track a promise: loading, then success or error, in one toast. */
  promise<T>(p: Promise<T>, m: { loading: React.ReactNode; success: React.ReactNode | ((v: T) => React.ReactNode); error: React.ReactNode | ((e: unknown) => React.ReactNode) }) {
    const id = add(m.loading, { variant: "loading", duration: Infinity });
    p.then(v => add(typeof m.success === "function" ? (m.success as (v: T) => React.ReactNode)(v) : m.success, { id, variant: "success" }),
      e => add(typeof m.error === "function" ? (m.error as (e: unknown) => React.ReactNode)(e) : m.error, { id, variant: "error" }));
    return p;
  },
});

const remove = (id: string) => { items = items.filter(t => t.id !== id); emit(); };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

export interface ToasterProps {
  position?: "bottom-right" | "bottom-center" | "bottom-left" | "top-right" | "top-center" | "top-left";
  /** How many stay visible in the collapsed stack. */
  visible?: number;
}

/** Mount once near the root. Stacks toasts; hovering or focusing expands the stack and pauses timers. */
export function Toaster({ position = "bottom-right", visible = 3 }: ToasterProps) {
  const list = useSyncExternalStore(subscribe, () => items, () => items);
  const [expanded, setExpanded] = useState(false);
  const heights = useRef(new Map<string, number>());
  const [, force] = useState(0);
  const top = position.startsWith("top");

  return (
    <Portal>
      <section aria-label="Notifications" tabIndex={-1} className="oc-toaster" data-position={position} data-expanded={expanded || undefined}
        onPointerEnter={() => setExpanded(true)} onPointerLeave={() => setExpanded(false)}
        onFocus={() => setExpanded(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setExpanded(false); }}>
        <ol className="oc-toaster__list">
          {list.map((t, i) => {
            let offset = 0;
            for (let k = 0; k < i; k++) offset += (heights.current.get(list[k]!.id) ?? 64) + 8;
            return (
              <ToastRow key={t.id} item={t} index={i} offset={offset} visible={visible} expanded={expanded} top={top}
                frontHeight={heights.current.get(list[0]?.id ?? "") ?? 64}
                onHeight={h => { if (heights.current.get(t.id) !== h) { heights.current.set(t.id, h); force(n => n + 1); } }} />
            );
          })}
        </ol>
      </section>
    </Portal>
  );
}

function ToastRow({ item, index, offset, visible, expanded, top, frontHeight, onHeight }: {
  item: ToastItem; index: number; offset: number; visible: number; expanded: boolean; top: boolean; frontHeight: number; onHeight: (h: number) => void;
}) {
  const el = useRef<HTMLLIElement>(null);
  const [mounted, setMounted] = useState(false);
  const swipe = useRef<{ x: number; t: number } | null>(null);
  const duration = item.duration ?? (item.variant === "error" ? 7000 : 4000);
  usePausableTimer(!item.leaving, duration, () => toast.dismiss(item.id), expanded);
  useLayoutEffect(() => { if (el.current) onHeight(el.current.offsetHeight); });
  useEffect(() => { const r = requestAnimationFrame(() => setMounted(true)); return () => cancelAnimationFrame(r); }, []);
  useEffect(() => {
    if (!item.leaving) return;
    const t = setTimeout(() => remove(item.id), 260);
    return () => clearTimeout(t);
  }, [item.leaving, item.id]);

  const dir = top ? 1 : -1;
  const hidden = index >= visible && !expanded;
  const y = expanded ? offset * dir : index * 10 * dir;
  const scale = expanded ? 1 : 1 - index * 0.05;
  const style = {
    "--y": `${mounted && !item.leaving ? y : 24 * -dir}px`,
    "--s": item.leaving ? 0.96 : scale,
    "--o": !mounted || item.leaving || hidden ? 0 : 1,
    "--h": expanded || index === 0 ? "auto" : `${frontHeight}px`,
    zIndex: 100 - index,
  } as React.CSSProperties;

  return (
    <li ref={el} className={cx("oc-toast")} data-variant={item.variant ?? "default"} data-front={index === 0 || undefined} style={style}
      role={item.variant === "error" ? "alert" : "status"} aria-hidden={hidden || undefined}
      onPointerDown={e => { if (!(e.target as HTMLElement).closest("button")) { swipe.current = { x: e.clientX, t: performance.now() }; e.currentTarget.setPointerCapture(e.pointerId); } }}
      onPointerMove={e => { if (swipe.current) e.currentTarget.style.setProperty("--x", `${e.clientX - swipe.current.x}px`); }}
      onPointerUp={e => {
        const s = swipe.current; swipe.current = null;
        if (!s) return;
        const dx = e.clientX - s.x, v = Math.abs(dx) / Math.max(1, performance.now() - s.t);
        if (Math.abs(dx) > 90 || v > 0.6) { e.currentTarget.style.setProperty("--x", `${Math.sign(dx) * 360}px`); toast.dismiss(item.id); }
        else e.currentTarget.style.setProperty("--x", "0px");
      }}>
      <span className="oc-toast__icon" aria-hidden="true">
        {item.variant === "success" && <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" /><path d="M5 8.2l2 2 4-4.4" /></svg>}
        {item.variant === "error" && <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" /><path d="M8 4.5v4M8 11.2v.1" /></svg>}
        {item.variant === "loading" && <svg viewBox="0 0 16 16" className="oc-spin"><path d="M8 1.5a6.5 6.5 0 1 1-6.5 6.5" /></svg>}
      </span>
      <div className="oc-toast__text">
        <p className="oc-toast__title">{item.title}</p>
        {item.description && <p className="oc-toast__desc">{item.description}</p>}
      </div>
      {item.action && <button type="button" className="oc-toast__action oc-focus" onClick={() => { item.action!.onClick(); toast.dismiss(item.id); }}>{item.action.label}</button>}
      <button type="button" className="oc-toast__close oc-focus" aria-label="Dismiss" onClick={() => toast.dismiss(item.id)}><Close width={12} height={12} /></button>
    </li>
  );
}
export default Toaster;
