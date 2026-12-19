import { createRequire } from "node:module";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { materializePreviewImages } from "./materialize-preview-images.mjs";
import { buildPreviewAssets } from "./preview-assets.mjs";
import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { categories, slug } from "../lib/taxonomy.mjs";
import { SCHEMA_VERSION, unpackGalleryEntry } from "../lib/search.mjs";
import { sources } from "../data/sources.mjs";
import { extendCatalogue } from "../data/preview-expansion.mjs";
import { labelSecondaryPublisherSource } from "../data/secondary-publisher-sources.mjs";
import { extendOriginals } from "../data/first-party-originals.mjs";
import { previewCoverage } from "./preview-coverage.mjs";
import { galleryEntries, splitGalleryEntries } from "./gallery-entry.mjs";
import { entryPreviewBootstrap } from "./entry-preview-bootstrap.mjs";
import { buildComparisonGuides } from "./comparison-guides.mjs";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);
const snapshotsDir = new URL("data/snapshots/", root);
const available = new Set(await readdir(snapshotsDir));
const snapshots = [];
const order = new Map(sources.map(({ id }, position) => [id, position]));
for (const source of sources) {
  const name = `${source.id}.json.gz.b64`;
  if (!available.has(name)) continue;
  const data = await readFile(new URL(name, snapshotsDir), "utf8");
  snapshots.push(JSON.parse(gunzipSync(Buffer.from(data, "base64"))));
}
if (!snapshots.length) throw new Error("No upstream snapshots are available");

const featured = [
  "shadcn/accordion", "shadcn/button", "magic-ui/animated-beam", "magic-ui/bento-grid",
  "shadcn/command", "shadcn/dialog", "shadcn/calendar", "shadcn/data-table",
  "shadcn/dashboard-01", "magic-ui/marquee", "shadcn/avatar", "shadcn/slider",
];
const priority = new Map(featured.map((id, position) => [id, position]));
const components = [];
const fingerprints = new Map();
const ids = new Set();

for (const snapshot of snapshots) {
  for (const { fingerprint, ...row } of snapshot.rows) {
    if (ids.has(row.id)) throw new Error(`Duplicate stable id ${row.id}`);
    ids.add(row.id);
    if (!new Set(categories).has(row.category) || !row.source?.url || !row.license?.id || !row.install?.command) {
      throw new Error(`Incomplete row ${row.id}`);
    }
    const signature = fingerprint && `${snapshot.library.repository}/${row.family}/${row.license.id}/${fingerprint}`;
    const canonical = signature && fingerprints.get(signature);
    if (canonical && canonical.library === row.library) {
      (canonical.aliases ??= []).push({ id: row.id, title: row.title, source: row.source.url });
      continue;
    }
    if (signature) fingerprints.set(signature, row);
    if (["shadcn","shadcn-base"].includes(row.library)) {
      const recipe = row.install.method === "recipe";
      if (recipe && row.name === "data-table" && !row.registryDependencies.includes("input")) {
        row.registryDependencies.push("input");
      }
      if (recipe && row.name === "date-picker" && !row.dependencies.includes("date-fns")) {
        row.dependencies.push("date-fns");
      }
      const names = recipe ? row.registryDependencies.join(" ") : row.name;
      row.install.command = "npx shadcn@latest add " + names +
        (recipe && row.dependencies.length ? " && npm install " + row.dependencies.join(" ") : "");
      row.install.base = row.library === "shadcn" ? "radix" : "base";
      if (row.library === "shadcn-base" || row.name === "sidebar") {
        row.preview.embed = null;
        delete row.preview.variant;
      }
    }
    if (row.library === "aceternity" && row.license?.url === "https://ui.aceternity.com/terms-and-conditions") {
      row.license.url = "https://ui.aceternity.com/terms";
    }
    labelSecondaryPublisherSource(row);
    components.push(row);
  }
}
components.sort((a, b) => (priority.get(a.id) ?? 999) - (priority.get(b.id) ?? 999) ||
  a.title.localeCompare(b.title, "en") || order.get(a.library) - order.get(b.library) || a.id.localeCompare(b.id, "en"));

const words = JSON.parse(gunzipSync(Buffer.from(await readFile(new URL("data/words.json.gz.b64", root), "utf8"), "base64")));
const modelJson = JSON.stringify(words);
const wordfile = `words-${createHash("sha256").update(modelJson).digest("hex").slice(0, 12)}.json`;
const libraries = snapshots.map(({ library, rows }) => ({ ...library, order: order.get(library.id), count: rows.length }));
extendCatalogue(components, libraries);
extendOriginals(components, libraries);
const syncedAt = libraries.map(library => library.syncedAt).sort().at(-1);
const catalogue = { schemaVersion: SCHEMA_VERSION, syncedAt, wordfile, libraries, components };
for (const row of components) {
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(row.id) || slug(row.family) !== row.family) throw new Error(`Invalid identity ${row.id}`);
}
await mkdir(new URL("data/", dist), { recursive: true });
await cp(new URL("site/", root), dist, { recursive: true });
await materializePreviewImages(root, dist);
await cp(new URL("lib/", root), new URL("lib/", dist), { recursive: true });
await Promise.all([
  writeFile(new URL("data/catalogue.json", dist), JSON.stringify(catalogue)),
  writeFile(new URL(`data/${wordfile}`, dist), modelJson),
  writeFile(new URL("data/sync-state.json", dist), JSON.stringify({ schemaVersion: SCHEMA_VERSION, snapshots })),
  writeFile(new URL(".nojekyll", dist), ""),
]);
await import("./demos.mjs");
await import("./shadcn-vue-demos.mjs");
await import("./pinned-demos.mjs");
await import("./core-package-demos.mjs");
await import("./material-demos.mjs");
await import("./nova-demos.mjs");
await import("./nova-page-demos.mjs");
await import("./radix-demos.mjs");
await import("./base-ui-demos.mjs");
await import("./motion-primitive-demos.mjs");
// Run MUI's actual pinned SSR component at build time. No network or request data.
const loadMUI = createRequire(import.meta.url);
const { createElement } = loadMUI("react");
const { renderToStaticMarkup } = loadMUI("react-dom/server");
const InitColorSchemeScript = loadMUI("@mui/material/InitColorSchemeScript").default;
const muiInit = renderToStaticMarkup(createElement(InitColorSchemeScript,{defaultMode:"light"}));
await writeFile(new URL("mui-init-generated.mjs", dist), "export default "+JSON.stringify(muiInit)+";\n");
const { example, hasLocalPreview } = await import(new URL("examples.mjs", dist));
const { browseIds } = await import(new URL("browse-order.mjs", dist));
const { default: stills } = await import(new URL("thumbnail-manifest.mjs", dist));
const { responsiveArt } = await import(new URL("preview-art.mjs", dist));
const live = components.filter(hasLocalPreview);
await buildPreviewAssets(dist, live, example);
// One compiled catalogue entry. Truly interactive package demos stay separate
// and load inside their existing sandboxes. Keep this entry at the site root
// because the modules resolve stable relative asset URLs from import.meta.url.
const { outputFiles: [galleryApp] } = await build({
  absWorkingDir: fileURLToPath(dist), entryPoints: ["app.mjs"], bundle: true,
  write: false, minify: true, format: "esm", target: ["es2022"],
  external: ["./gallery-scroll.mjs", "./demos/copy-button.mjs",
    "./demos/pinned/chakra/native-download.mjs", "./demos/pinned/mantine/native-capabilities.mjs"],
});
const bundleHash = createHash("sha256").update(galleryApp.contents).digest("hex").slice(0, 12);
const bundleName = `outcraft-app-${bundleHash}.mjs`;
await writeFile(new URL(bundleName,dist), galleryApp.contents);
const coverage = previewCoverage(catalogue, live);
await writeFile(new URL("data/preview-coverage.json", dist), JSON.stringify(coverage));
const libNames = new Map(libraries.map(lib => [lib.id, lib.name]));
// Separate, opt-in discovery: never fetch these publisher records during gallery startup.
const hostedIds = new Set(live.map(row => row.id));
const originalsById = new Map(live.filter(row=>row.authorship==="first-party-original").map(row=>[row.id,row.title]));
const alternativeByIndexedId = new Map();
for(const {indexedId,originalId} of coverage.originalAlternatives){
  if(!originalsById.has(originalId) || hostedIds.has(indexedId)) throw Error("Invalid playable alternative: "+indexedId);
  if(!alternativeByIndexedId.has(indexedId)) alternativeByIndexedId.set(indexedId,[originalId,originalsById.get(originalId)]);
}
const safePublisherUrl = (...urls) => {
  for (const value of urls) {
    try { const url = new URL(value); if (url.protocol === "https:" && !url.username && !url.password) return url.href; }
    catch { /* No usable URL for this field. */ }
  }
  return null;
};
await writeFile(new URL("data/full-index.json", dist), JSON.stringify({
  libraries: [...libNames.entries()].sort((a,b)=>a[0]==="ybc-originals"?-1:b[0]==="ybc-originals"?1:a[1].localeCompare(b[1],"en")),
  rows: [...components].sort((a,b)=>a.title.localeCompare(b.title,"en") || a.id.localeCompare(b.id,"en")).map(row => [
    row.id,row.title,row.description ?? "",libNames.get(row.library),hostedIds.has(row.id),
    hostedIds.has(row.id) ? null : safePublisherUrl(row.preview?.url, row.docs, row.source?.url),
    alternativeByIndexedId.get(row.id) ?? null,
  ]),
}));
await buildComparisonGuides(dist, live, libNames);
const liveLibraries = new Set(live.map(row => row.library));
const gallery = { ...catalogue, libraries: libraries.filter(lib => liveLibraries.has(lib.id)),
  components: live, indexedCount: components.length };
await writeFile(new URL("data/gallery.json", dist), JSON.stringify(gallery));
// Send only titles of mapped, index-only publisher rows, never their source,
// installation metadata, or contents. This adds no fetch to ordinary search.
const allById = new Map(components.map(row => [row.id, row]));
const originalAlternativeTitles = Object.fromEntries(coverage.originalAlternatives.map(({indexedId}) => {
  const target = allById.get(indexedId);
  return [indexedId, [target.title, libNames.get(target.library)]];
}));
const entry = { ...gallery, ...galleryEntries(live), originalAlternativeTitles };
await writeFile(new URL("data/gallery-entry.json", dist), JSON.stringify(entry));
const { browse, details } = splitGalleryEntries(unpackGalleryEntry(entry));
await mkdir(new URL("data/gallery-details/", dist), { recursive: true });
const detailFiles = Object.fromEntries(await Promise.all([...details].map(async ([library, rows]) => {
  const json = JSON.stringify(rows);
  const hash = createHash("sha256").update(json).digest("hex").slice(0, 12);
  const name = `${library}-${hash}.json`;
  await writeFile(new URL("data/gallery-details/" + name, dist), json);
  return [library, name];
})));
await writeFile(new URL("data/gallery-browse.json", dist), JSON.stringify({ ...browse, detailFiles }));

// Real stills from the same built demos. Inline HTML reserves the real grid
// and paints useful content before the JS or full gallery finishes loading.
const escape = (value) => String(value).replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[ch]);
const liveById = new Map(live.map(row => [row.id, row]));
const initial = browseIds.slice(0, 4);
const eagerlyBoot = new Set(["magic-ui/animated-beam", "daisy-ui/timeline"]);
const fileAssetRoot = new URL("demos/", dist).href;
const opening = initial.map((id, index) => {
  const row = liveById.get(id);
  if (!row || !/^[a-z0-9-]+\.webp$/.test(stills[id] ?? "")) throw Error("First-view still missing: " + id);
  const canvasArt = {
    "magic-ui/retro-grid": "retro-grid-canvas.webp",
    "shoelace/color-picker": "color-picker-canvas.webp",
  }[id];
  const image = `<img class="preview-still${canvasArt ? " canvas-still" : ""}" alt="" decoding="async" width="${canvasArt ? 512 : 760}" height="${canvasArt ? 288 : 450}" ${index === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} src="thumbnails/${canvasArt || stills[id]}" ${responsiveArt[id] ? `data-fit="${row.name}"` : ""} />`;
  const timeline = id === "daisy-ui/timeline";
  const art = timeline
    ? ["wide", "narrow"].map(size => `<img class="preview-still timeline-${size}" alt="" decoding="async" loading="lazy" src="thumbnails/timeline-stable-${size}.webp" />`).join("")
    : responsiveArt[id]
    ? `<picture>${responsiveArt[id].map(([media, file]) => `<source media="${media}" srcset="thumbnails/${file}" />`).join("")}${image}</picture>`
    : image;
  const runtime = index < 2 && eagerlyBoot.has(id) ?
    ' data-entry-doc="' + escape(example(row).replaceAll(fileAssetRoot, "demos/")) + '"' : "";
  return `<article class="first-look" aria-hidden="true" data-entry="${id}"${runtime}>
    <div class="preview-slot"><dialog class="preview-dock"><div class="preview-dock-content"><div class="surface preview-dock-surface">
    <div class="stage has-preview-still"${timeline ? ' data-preview-timeline' : ""}>
      ${art}
    </div>
    </div></div></dialog></div>
    <div class="info"><div class="label"><span class="title">${escape(row.title)}</span><span class="sub">${escape(libNames.get(row.library))}</span></div></div>
  </article>`;
}).join("");
// Place the exact existing Timeline CSS after the first-look image tags, so
// the browser can discover and prioritize those images before reading it.
// If the sheet ever gains relative resources, preserve its external URL.
const timelineCss = await readFile(new URL("demos/timeline.css", dist), "utf8");
const timelineWithExternalRefs = timelineCss.replace(/\burl\(\s*(?:"data:[^"]*"|'data:[^']*'|#[\w.-]+)\s*\)/gi, "");
const timelineInitialStyle = /@import\b|\burl\s*\(|<\/style/i.test(timelineWithExternalRefs)
  ? ""
  : `<template id="entry-timeline-style"><style>${timelineCss}</style></template>\n`;
const indexPath = new URL("index.html", dist);
const entryPage = await readFile(indexPath, "utf8");
await writeFile(indexPath, entryPage
  .replace("<!-- gallery-app -->", `<script type="module" src="${bundleName}"></script>`)
  .replace("<!-- entry-gallery -->", opening + "\n" + timelineInitialStyle + entryPreviewBootstrap)
  .replace("<!-- entry-count -->Loading gallery…", `${live.length.toLocaleString("en")} live implementations · loading gallery…`));
const groups = new Set(components.map(row => `${row.kind}/${row.family}`));
console.log(`Built ${components.length} implementations in ${groups.size} groups from ${libraries.length} libraries.`);
