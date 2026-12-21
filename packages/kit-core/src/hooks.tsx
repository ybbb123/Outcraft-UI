"use client";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { place, toRect, type Placement, type PlaceOptions } from "./anchor";
import { useIsoLayoutEffect } from "./presence";

/** Join class names, skipping falsy values. */
export const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

/** Controlled or uncontrolled state with one API. */
export function useControllable<T>(value: T | undefined, defaultValue: T, onChange?: (v: T) => void) {
  const [inner, setInner] = useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : inner;
  const ref = useRef(current);
  ref.current = current;
  const cb = useRef(onChange);
  cb.current = onChange;
  const set = useCallback((next: T | ((prev: T) => T)) => {
    const v = typeof next === "function" ? (next as (p: T) => T)(ref.current) : next;
    if (Object.is(v, ref.current)) return;
    if (!controlled) setInner(v);
    cb.current?.(v);
  }, [controlled]);
  return [current, set] as const;
}

/** Stable id with an optional prefix, SSR-safe. */
export function useOcId(prefix = "oc", provided?: string) {
  const id = useId().replace(/:/g, "");
  return provided ?? `${prefix}-${id}`;
}

const subscribeNone = () => () => {};
/** True after hydration; false during SSR and the hydration pass. */
export function useMounted() {
  return useSyncExternalStore(subscribeNone, () => true, () => false);
}

/** Render children into document.body (or a container) once mounted. */
interface Scope { theme?: string; dir?: string; style?: string }

function readScope(marker: HTMLElement): Scope {
  const themed = marker.closest<HTMLElement>("[data-oc-theme]");
  const style = themed?.getAttribute("style")?.split(";").filter(rule => rule.trim().startsWith("--oc-")).join(";");
  return { theme: themed?.dataset.ocTheme, dir: marker.closest<HTMLElement>("[dir]")?.dir || undefined, style: style || undefined };
}

/**
 * Renders children into document.body. Popups leave their place in the tree, so
 * the nearest theme scope (data-oc-theme plus any --oc-* overrides) and text
 * direction are carried across; a dark panel inside a light page stays dark.
 */
export function Portal({ children, container }: { children: React.ReactNode; container?: HTMLElement | null }) {
  const mounted = useMounted();
  const marker = useRef<HTMLSpanElement>(null);
  const [scope, setScope] = useState<Scope>({});
  useIsoLayoutEffect(() => {
    const el = marker.current;
    if (!el || container) return;
    const sync = () => setScope(prev => {
      const next = readScope(el);
      return prev.theme === next.theme && prev.dir === next.dir && prev.style === next.style ? prev : next;
    });
    sync();
    const themed = el.closest("[data-oc-theme]"), directed = el.closest("[dir]");
    const mo = new MutationObserver(sync);
    for (const node of new Set([themed, directed])) if (node) mo.observe(node, { attributes: true, attributeFilter: ["data-oc-theme", "dir", "style"] });
    return () => mo.disconnect();
  }, [mounted, container]);
  if (!mounted) return null;
  if (container) return createPortal(children, container);
  const css = scope.style ? Object.fromEntries(scope.style.split(";").map(rule => { const i = rule.indexOf(":"); return [rule.slice(0, i).trim(), rule.slice(i + 1).trim()]; })) : undefined;
  return (
    <>
      <span ref={marker} hidden data-oc-portal-anchor="" />
      {createPortal(
        <div data-oc-portal="" data-oc-theme={scope.theme} dir={scope.dir} style={{ display: "contents", ...css }}>{children}</div>,
        document.body,
      )}
    </>
  );
}

/** Merge several refs into one callback ref. */
export function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (value: T | null) => {
    for (const r of refs) {
      if (typeof r === "function") r(value);
      else if (r) (r as React.RefObject<T | null>).current = value;
    }
  };
}

/**
 * Keep a floating element placed against its anchor while open. Writes
 * `left/top`, `--oc-origin`, `--oc-anchor-width`, `--oc-available-height` and
 * `data-side` straight to the element, so scrolling never re-renders React.
 */
export function useAnchor(
  anchor: React.RefObject<HTMLElement | null>,
  floating: React.RefObject<HTMLElement | null>,
  open: boolean,
  options: PlaceOptions & { matchWidth?: boolean; point?: { x: number; y: number } | null } = {},
) {
  const opts = useRef(options);
  opts.current = options;
  const [placement, setPlacement] = useState<Placement | null>(null);
  const update = useCallback(() => {
    const a = anchor.current, f = floating.current;
    if (!f || (!a && !opts.current.point)) return;
    const pt = opts.current.point;
    const ar = pt ? { x: pt.x, y: pt.y, width: 0, height: 0 } : toRect(a!.getBoundingClientRect());
    if (opts.current.matchWidth && !pt) f.style.setProperty("--oc-anchor-width", `${ar.width}px`);
    const size = { width: f.offsetWidth, height: f.offsetHeight };
    const dir = (a ?? f).closest<HTMLElement>("[dir]")?.dir === "rtl" ? "rtl" : "ltr";
    const p = place(ar, size, { width: document.documentElement.clientWidth, height: window.innerHeight }, { dir, ...opts.current });
    f.style.left = `${p.x}px`;
    f.style.top = `${p.y}px`;
    f.style.setProperty("--oc-origin", `${p.origin.x}px ${p.origin.y}px`);
    f.style.setProperty("--oc-available-height", `${Math.floor(p.available.height)}px`);
    f.style.setProperty("--oc-arrow", `${p.arrow}px`);
    f.dataset.side = p.side;
    setPlacement(prev => (prev && prev.side === p.side ? prev : p));
  }, [anchor, floating]);

  useIsoLayoutEffect(() => {
    if (!open) return;
    update();
    const f = floating.current;
    const ro = new ResizeObserver(update);
    if (f) ro.observe(f);
    if (anchor.current) ro.observe(anchor.current);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open, update]);

  return { placement, update };
}

/** Polite or assertive screen-reader announcement through a shared live region. */
export function announce(message: string, politeness: "polite" | "assertive" = "polite") {
  if (typeof document === "undefined") return;
  const id = `oc-live-${politeness}`;
  let region = document.getElementById(id);
  if (!region) {
    region = document.createElement("div");
    region.id = id;
    region.setAttribute("aria-live", politeness);
    region.setAttribute("aria-atomic", "true");
    Object.assign(region.style, { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" });
    document.body.appendChild(region);
  }
  region.textContent = "";
  setTimeout(() => { region!.textContent = message; }, 30);
}

/** Run a callback on a media query, SSR-safe. */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    cb => { const m = window.matchMedia(query); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Fire `fn` after `ms` while `active`, paused while the tab is hidden or `paused` is true. */
export function usePausableTimer(active: boolean, ms: number, fn: () => void, paused = false) {
  const cb = useRef(fn);
  cb.current = fn;
  const left = useRef(ms);
  useEffect(() => { left.current = ms; }, [ms, active]);
  useEffect(() => {
    if (!active || paused || ms === Infinity) return;
    let start = performance.now();
    let t = window.setTimeout(() => cb.current(), left.current);
    const onVis = () => {
      if (document.hidden) { clearTimeout(t); left.current -= performance.now() - start; }
      else { start = performance.now(); t = window.setTimeout(() => cb.current(), left.current); }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearTimeout(t);
      left.current -= performance.now() - start;
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [active, paused, ms]);
}
