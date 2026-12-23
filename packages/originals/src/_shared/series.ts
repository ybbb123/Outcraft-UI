/** Image lists: the visitor's comma-separated URLs, or six original pictures rendered for Outcraft. */
import { assetUrl } from "./assets";

export const SERIES = ["petals", "arches", "chrome", "paper", "glass", "dunes"] as const;
export const seriesUrl = (i: number) => assetUrl("series", `${SERIES[((i % SERIES.length) + SERIES.length) % SERIES.length]}.webp`);
export function imageList(text: string, max = 8, count = SERIES.length): string[] {
  const own = text.split(",").map(s => s.trim()).filter(Boolean).slice(0, max);
  return own.length ? own : Array.from({ length: Math.min(count, SERIES.length) }, (_, i) => seriesUrl(i));
}

/**
 * Scroll progress through a tall track: the nearest ancestor marked `data-oc-track`, or the parent when it is
 * clearly taller than the viewport (a sticky stage). Null when there is no track, so callers can use deltas instead.
 */
export function trackProgress(host: HTMLElement): number | null {
  const vh = window.innerHeight || 1;
  const track = host.closest<HTMLElement>("[data-oc-track]") ?? (host.parentElement && host.parentElement !== document.body && getComputedStyle(host).position === "sticky" ? host.parentElement : null);
  if (!track) return null;
  const r = track.getBoundingClientRect(), span = r.height - vh;
  return span > vh * 0.4 ? Math.max(0, Math.min(1, -r.top / span)) : null;
}
