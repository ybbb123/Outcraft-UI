import { originals } from "@outcraft/originals";
import { sections } from "@outcraft/sections/meta";

export { sections };
export type { SectionMeta } from "@outcraft/sections/meta";

/** The site lists an effect only when a section is designed around it. Every other effect keeps its Studio and install name. */
export const listed = sections.map(s => originals.find(o => o.slug === s.effect)!);

export const getSection = (slug: string) => sections.find(s => s.slug === slug);
export const sectionHref = (slug: string) => `/sections/${slug}`;
/** Trail is a whole page with its own scrolling, so it is shown as a film wherever other work shares the page. */
export const isWholePage = (slug: string) => slug === "trail";
