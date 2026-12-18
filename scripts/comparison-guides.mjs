import { mkdir, writeFile } from "node:fs/promises";

const home = "https://ybc-ui-components.vercel.app/";
const guides = [
  ["accordion", "Accordion", "Compare disclosure components for FAQs, settings, and other expandable sections. Try keyboard navigation and check which framework and primitive your project already uses.", "shadcn/accordion", "shadcn-base/accordion"],
  ["dialog", "Dialog", "Compare modal dialogs before choosing a library. Open and dismiss each demo, then check keyboard focus, the overlay, and the source requirements.", "shadcn/dialog", "base-ui/dialog"],
  ["file-upload", "File Upload", "Compare plain file selection and richer upload controls. Check keyboard selection, multiple files, and how you will handle validation and uploads in your app.", "chakra/file-upload", "mantine/file-input"],
];

const entities = {"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"};
const html = value => String(value).replace(/[&<>"']/g, c => entities[c]);

export async function buildComparisonGuides(dist, live, names) {
  const routes = [];
  for (const [family, title, intro, first, second] of guides) {
    const rows = live.filter(row => row.family === family && row.kind === "component");
    if (!rows.some(row => row.id === first) || !rows.some(row => row.id === second)) continue;
    const path = `compare/${family}/`;
    routes.push(path);
    const listed = rows.map(row => {
      const library = names.get(row.library) ?? row.library;
      const pair = new URLSearchParams({ component: row.id, view: "compare", against: row.id === first ? second : first });
      const metadata = [row.framework, row.license.id === "NOASSERTION" ? "License unverified" : row.license.id].filter(Boolean).join(" · ");
      return `<li><div><strong>${html(library)}</strong><span>${html(metadata)}</span></div><a href="../../?${html(pair)}" aria-label="Compare ${html(library)} ${html(row.title)}">Compare</a></li>`;
    }).join("");
    const featuredPair = new URLSearchParams({ component: first, view: "compare", against: second });
    await mkdir(new URL(path, dist), { recursive: true });
    await writeFile(new URL(path + "index.html", dist), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Compare ${title} components · Outcraft UI</title>
<meta name="description" content="${html(intro)}"><link rel="canonical" href="${home + path}">
<link rel="icon" href="../../favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="../../comparison-guide.css">
</head><body><header><a href="../../"><img src="../../brand/logo-header-lockup.svg" alt="Outcraft UI" width="128"></a><a href="../../">Browse library</a></header>
<main><p class="eyebrow">Live component comparisons</p><h1>Compare ${title} components</h1><p class="intro">${html(intro)}</p>
<a class="primary" href="../../?${html(featuredPair)}">Open side-by-side demos <span aria-hidden="true">↗</span></a>
<h2>${rows.length} live implementations</h2><ul>${listed}</ul></main></body></html>`);
  }
  const list = [home, ...routes.map(path => home + path)].map(url => `  <url><loc>${url}</loc></url>`).join("\n");
  await writeFile(new URL("sitemap.xml", dist), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${list}\n</urlset>\n`);
}
