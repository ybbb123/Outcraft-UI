"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Icon } from "./Icon";

// One switch for every film on the page.
let paused = false;
const watchers = new Set<() => void>();
const subscribe = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; };
const usePaused = () => useSyncExternalStore(subscribe, () => paused, () => false);

/** A recording of the real section being used. It plays while it is on screen, and stays a still for anyone who asked for less motion. */
export function Film({ slug, alt }: { slug: string; alt: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const off = usePaused();
  useEffect(() => {
    const el = video.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let seen = false;
    const sync = () => { if (seen && !off && !calm.matches) void el.play().catch(() => {}); else el.pause(); };
    const io = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; sync(); }, { threshold: 0.35 });
    io.observe(el);
    calm.addEventListener("change", sync);
    return () => { io.disconnect(); calm.removeEventListener("change", sync); };
  }, [off]);
  return <video ref={video} className="film" src={`/films/${slug}.mp4`} poster={`/films/${slug}.jpg`} muted loop playsInline preload="none" {...(alt ? { "aria-label": alt } : { "aria-hidden": true })} />;
}

export function FilmSwitch({ className = "btn btn--sm btn--ghost" }: { className?: string }) {
  const off = usePaused();
  return (
    <button type="button" className={`${className} film-switch`} onClick={() => { paused = !paused; watchers.forEach(f => f()); }}>
      <Icon name={off ? "play" : "pause"} /> {off ? "Play the films" : "Pause the films"}
    </button>
  );
}
