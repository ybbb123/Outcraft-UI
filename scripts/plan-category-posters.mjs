// Print the first six card IDs for each unfiltered sidebar category.
// Run after npm run build: node scripts/plan-category-posters.mjs > plan.json
import { readFile } from "node:fs/promises";
import { createSearch, unpackGalleryBrowse } from "../lib/search.mjs";
import { cataloguePriority, featured, featuredOrder } from "../dist/examples.mjs";
import { isNativePreview } from "../dist/native-preview.mjs";
import { galleryCanvasStills } from "../dist/thumbnail-manifest.mjs";
import { responsiveArt } from "../dist/preview-art.mjs";

const data = unpackGalleryBrowse(JSON.parse(await readFile(new URL("../dist/data/gallery-browse.json", import.meta.url), "utf8")));
const order = new Map([...new Set([...cataloguePriority, ...data.components.map(row => row.id)])].map((id, index) => [id, index]));
data.components.sort((a, b) => order.get(a.id) - order.get(b.id));
const registry = createSearch(data);
const groups = Object.fromEntries(registry.categories.filter(category => category !== "Featured").map(category => [
  category, registry.find({ category, limit: 6 }).hits.map(({row}) => ({
    id: row.id,
    skip: galleryCanvasStills.includes(row.id) ? "existing exact canvas image"
      : row.id === "daisy-ui/timeline" || Object.hasOwn(responsiveArt, row.id) ? "exact responsive artwork"
      : row.id === "magic-ui/retro-grid" || row.id === "shoelace/color-picker" ? "exact first-look canvas image"
      : isNativePreview(row) ? "native preview"
      : row.library === "ybc-originals" ? "first-party capture may predate current branding" : "",
  })),
]));
const featuredIds = new Set(featured);
groups.Featured = registry.find({ saved: featuredIds, browseOrder: featuredOrder, limit: 6 }).hits.map(({row}) => ({
  id: row.id,
  skip: galleryCanvasStills.includes(row.id) || Object.hasOwn(responsiveArt, row.id) ||
    row.id === "magic-ui/retro-grid" || row.id === "shoelace/color-picker"
    ? "exact first-look or responsive artwork"
    : isNativePreview(row) ? "native preview" : row.library === "ybc-originals" ? "first-party capture may predate current branding" : "",
}));

console.log(JSON.stringify(groups, null, 2));
