"use client";
import { useEffect } from "react";

// Anything that scrolls on its own, or takes the wheel for itself, keeps native scrolling.
const NATIVE = "[data-lenis-prevent], .panel, .code, pre, textarea, [role=dialog], [role=listbox], [role=menu]";

/** Lenis for the whole site. It moves the real scroll position, so sticky stages and scroll-driven Originals just follow. */
export function SmoothScroll() {
  useEffect(() => {
    const quiet = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: { destroy(): void } | null = null, gone = false;
    const sync = async () => {
      lenis?.destroy(); lenis = null;
      if (quiet.matches) return;
      const { default: Lenis } = await import("lenis");
      if (gone || quiet.matches || lenis) return;
      lenis = new Lenis({
        autoRaf: true, lerp: 0.08, wheelMultiplier: 0.8, anchors: { offset: -84 },
        prevent: node => node.matches?.(NATIVE) || document.body.style.overflow === "hidden" || document.documentElement.style.overflow === "hidden",
      });
    };
    void sync();
    quiet.addEventListener("change", sync);
    return () => { gone = true; quiet.removeEventListener("change", sync); lenis?.destroy(); };
  }, []);
  return null;
}
