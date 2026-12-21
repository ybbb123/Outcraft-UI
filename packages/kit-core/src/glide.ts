"use client";
/**
 * Glide: one indicator that travels between items (menu highlight, tab
 * underline, segmented thumb) on springs, instead of each item fading its own
 * background. It keeps velocity, so fast keyboard travel reads as one continuous
 * motion. Writes transform and size straight to the indicator element.
 */
import { Spring } from "@outcraft/motion";
import { useEffect, useRef } from "react";
import { prefersReducedMotion, useIsoLayoutEffect } from "./presence";

const GLIDE = { stiffness: 700, damping: 48, mass: 1 };

export function useGlide(
  container: React.RefObject<HTMLElement | null>,
  indicator: React.RefObject<HTMLElement | null>,
  active: HTMLElement | null | undefined,
  options: { axis?: "x" | "y" | "both"; inset?: number } = {},
) {
  const springs = useRef<[Spring, Spring, Spring, Spring] | null>(null);
  const frame = useRef(0);
  const shown = useRef(false);
  const axis = options.axis ?? "both";
  const inset = options.inset ?? 0;

  const measure = () => {
    const c = container.current, el = active;
    if (!c || !el) return null;
    const cr = c.getBoundingClientRect(), r = el.getBoundingClientRect();
    return [r.left - cr.left + c.scrollLeft + inset, r.top - cr.top + c.scrollTop + inset, r.width - inset * 2, r.height - inset * 2] as const;
  };

  useIsoLayoutEffect(() => {
    const ind = indicator.current;
    if (!ind) return;
    const m = measure();
    if (!m) { ind.style.opacity = "0"; shown.current = false; return; }
    const s = (springs.current ??= [new Spring(m[0], GLIDE), new Spring(m[1], GLIDE), new Spring(m[2], GLIDE), new Spring(m[3], GLIDE)]);
    const jump = !shown.current || prefersReducedMotion();
    s.forEach((sp, i) => (jump ? sp.snap(m[i]!) : sp.set(m[i]!)));
    if (axis === "x") s[1].snap(m[1]), s[3].snap(m[3]);
    if (axis === "y") s[0].snap(m[0]), s[2].snap(m[2]);
    shown.current = true;
    ind.style.opacity = "1";
    const write = () => {
      ind.style.transform = `translate3d(${s[0].value}px, ${s[1].value}px, 0)`;
      ind.style.width = `${s[2].value}px`;
      ind.style.height = `${s[3].value}px`;
    };
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;
      s.forEach(sp => sp.step(dt));
      write();
      if (!s.every(sp => sp.resting)) frame.current = requestAnimationFrame(tick);
    };
    write();
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  });

  // Re-measure on container resize so the indicator follows layout changes.
  useEffect(() => {
    const c = container.current;
    if (!c) return;
    const ro = new ResizeObserver(() => {
      const m = measure(), s = springs.current, ind = indicator.current;
      if (!m || !s || !ind) return;
      s.forEach((sp, i) => sp.snap(m[i]!));
      ind.style.transform = `translate3d(${m[0]}px, ${m[1]}px, 0)`;
      ind.style.width = `${m[2]}px`;
      ind.style.height = `${m[3]}px`;
    });
    ro.observe(c);
    return () => ro.disconnect();
  }, [active]);
}
