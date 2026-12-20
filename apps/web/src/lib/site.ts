import type { Original } from "@outcraft/core";

export const SITE_URL = "https://ybc-ui-components.vercel.app";
export const REPO_URL = "https://github.com/ybbb123/Outcraft-UI";
export const MCP_URL = `${SITE_URL}/mcp`;

export const registryUrl = (slug: string) => `${SITE_URL}/r/${slug}.json`;
/** What a person types. The registry item for any name lives at registryUrl(name). */
export const installCommand = (slug: string) => `npx outcraft@latest add ${slug}`;
export const shortInstall = (slug: string) => `npx outcraft add ${slug}`;
export const componentName = (o: Original<any>) => o.name.replace(/[^A-Za-z0-9]+/g, "");
export const studioHref = (slug: string, preset?: string) => `/originals/${slug}${preset ? `?preset=${encodeURIComponent(preset)}` : ""}`;

export const COST_LABEL = { low: "Light", medium: "Moderate", high: "Heavy" } as const;
export const COST_DETAIL = {
  low: "Light GPU load. Fine for several on one page and on phones.",
  medium: "Moderate GPU load. One large instance per view is ideal.",
  high: "Heavy GPU load. Best as a single hero; resolution adapts on slower devices.",
} as const;

/** The frozen third-party catalogue, still published by the legacy Pages workflow. */
export const ARCHIVE_DATA_URL = "https://ybbb123.github.io/Outcraft-UI/data/catalogue.json";
export const ARCHIVE_GALLERY_URL = "https://ybbb123.github.io/Outcraft-UI/";
export const archiveComponentUrl = (id: string, q = "") =>
  `${ARCHIVE_GALLERY_URL}?${new URLSearchParams({ ...(q ? { q } : {}), component: id })}`;
export const ARCHIVE_COUNT = { components: "1,617", libraries: 25 } as const;
