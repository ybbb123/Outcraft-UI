"use client";
/**
 * Presence: mount, spring in, spring out, unmount. The spring writes its value to
 * the element as `--oc-p` (0 → 1) and the component's CSS derives opacity,
 * scale and offset from it. Because the spring keeps its velocity, reversing
 * mid-flight continues smoothly from where it is, which CSS keyframes cannot do.
 * Under reduced motion the value snaps.
 */
import { Spring, type SpringConfig } from "@outcraft/motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export const springs = {
  /** Popovers, menus, tooltips: fast attack, no visible overshoot. */
  pop: { stiffness: 520, damping: 38, mass: 1 },
  /** Dialogs and sheets: a little more weight. */
  panel: { stiffness: 340, damping: 32, mass: 1 },
  /** Toggles and thumbs: a hint of overshoot reads as physical. */
  toggle: { stiffness: 600, damping: 30, mass: 1 },
} as const satisfies Record<string, SpringConfig>;

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

export interface PresenceOptions {
  spring?: SpringConfig;
  /** CSS custom property to write, default `--oc-p`. */
  property?: string;
  onSettled?: (open: boolean) => void;
}

export function usePresence<T extends HTMLElement = HTMLElement>(open: boolean, options: PresenceOptions = {}) {
  const [mounted, setMounted] = useState(open);
  const node = useRef<T | null>(null);
  const spring = useRef<Spring | null>(null);
  const frame = useRef(0);
  const opts = useRef(options);
  opts.current = options;
  const property = options.property ?? "--oc-p";

  if (open && !mounted) setMounted(true);

  const write = useCallback((v: number) => {
    const el = node.current;
    if (!el) return;
    el.style.setProperty(property, v.toFixed(4));
    el.dataset.state = open ? "open" : "closed";
  }, [open, property]);

  useIsoLayoutEffect(() => {
    if (!mounted) return;
    const s = (spring.current ??= new Spring(0, opts.current.spring ?? springs.pop));
    s.target = open ? 1 : 0;
    if (prefersReducedMotion()) s.snap(s.target);
    write(s.value);
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;
      write(s.step(dt));
      if (!s.resting) frame.current = requestAnimationFrame(tick);
      else {
        write(s.target);
        opts.current.onSettled?.(open);
        if (!open) setMounted(false);
      }
    };
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [open, mounted, write]);

  const ref = useCallback((el: T | null) => {
    node.current = el;
    if (el && spring.current) write(spring.current.value);
    else if (el) el.style.setProperty(property, "0");
  }, [write, property]);

  return { mounted, ref, node };
}

/** A spring-driven scalar for thumbs, indicators and meters. Returns a ref to write into. */
export function useSpringValue(target: number, apply: (value: number) => void, config: SpringConfig = springs.toggle) {
  const spring = useRef<Spring | null>(null);
  const frame = useRef(0);
  const applyRef = useRef(apply);
  applyRef.current = apply;
  useIsoLayoutEffect(() => {
    const s = (spring.current ??= new Spring(target, config).snap(target));
    s.target = target;
    if (prefersReducedMotion()) s.snap(target);
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;
      applyRef.current(s.step(dt));
      if (!s.resting) frame.current = requestAnimationFrame(tick);
    };
    applyRef.current(s.value);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [target]);
}
