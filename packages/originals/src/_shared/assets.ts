/**
 * Where an Original's bundled assets (renders, maps, posters) are served from.
 * Default: the Outcraft site, which sends CORS headers for /assets/*. Self-host by copying
 * /assets/originals/<slug>/ (and /assets/originals/series/, which several share) and setting `globalThis.OUTCRAFT_ASSET_BASE = "https://your.cdn"`
 * (or "" to serve them from the same origin) before mounting.
 */
const DEFAULT_BASE = "https://ybc-ui-components.vercel.app";

export function assetUrl(slug: string, file: string): string {
  const base = (globalThis as { OUTCRAFT_ASSET_BASE?: string }).OUTCRAFT_ASSET_BASE ?? DEFAULT_BASE;
  return `${base.replace(/\/$/, "")}/assets/originals/${slug}/${file}`;
}
