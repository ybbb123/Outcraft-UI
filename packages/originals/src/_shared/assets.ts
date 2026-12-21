/**
 * Where an Original's bundled assets (renders, maps, posters) are served from.
 * Default: the Outcraft site, which sends CORS headers for /assets/*. Self-host by copying
 * /assets/originals/<slug>/ and setting `globalThis.OUTCRAFT_ASSET_BASE = "https://your.cdn"`
 * (or "" to serve them from the same origin) before mounting.
 */
const DEFAULT_BASE = "https://ybc-ui-components.vercel.app";

export function assetUrl(slug: string, file: string): string {
  const g = globalThis as { OUTCRAFT_ASSET_BASE?: string; location?: { hostname: string } };
  let base = DEFAULT_BASE;
  if (typeof g.OUTCRAFT_ASSET_BASE === "string") base = g.OUTCRAFT_ASSET_BASE;
  else {
    const host = g.location?.hostname ?? "";
    if (host === "localhost" || host === "127.0.0.1" || host.startsWith("ybc-ui-components")) base = "";
  }
  return `${base.replace(/\/$/, "")}/assets/originals/${slug}/${file}`;
}
