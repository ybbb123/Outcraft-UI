// Builds the Outcraft registry from the packages themselves. Everything an installer,
// an agent or the website needs is generated here, never written by hand:
//
//   apps/web/public/r/index.json          every item, one line each
//   apps/web/public/r/<name>.json         one item: files (raw source), requirements, metadata
//   apps/web/public/r/schema.json         JSON Schema for items
//   apps/web/public/r/originals.json      Originals catalogue (schemas, presets, guidance, sizes)
//   apps/web/public/r/kit.json            Kit catalogue (keyboard maps, a11y notes, examples, sizes)
//   apps/web/public/r/sections.json       Sections catalogue (idea, when not to use it, picture instructions)
//   apps/web/public/r/preset.schema.json  JSON Schema for exported presets
//   apps/web/public/llms.txt              LLM-readable index
//   apps/web/public/r/theme.json          Kit design tokens (light, dark, scale)
//   packages/mcp/data/{sections,originals,kit,items,theme}.json  bundled for the MCP server
//
// Item files keep their source imports (`@outcraft/core`, `../select`). The CLI
// rewrites `@outcraft/<runtime>` to the user's lib alias when it writes them.
// Pictures are listed with a size, a hash and an address relative to this folder;
// the CLI downloads them into the project's public folder.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "apps/web/public/r");
const SITE = process.env.OUTCRAFT_SITE_URL ?? "https://outcraft-ui.vercel.app";
const REPO = "https://github.com/ybbb123/Outcraft-UI";
const VERSION = JSON.parse(await readFile(join(root, "packages/cli/package.json"), "utf8")).version;
const tmp = join(root, "node_modules/.cache/outcraft");
const RUNTIME = {
  core: { requires: ["gl"], title: "Outcraft core", description: "Schema system, Original definitions and the shared GPU host." },
  gl: { requires: [], title: "Outcraft GL", description: "Tiny typed WebGL2 toolkit: one shared context, tracked resources, GLSL chunks." },
  motion: { requires: [], title: "Outcraft motion", description: "Frame-rate independent springs, easing, keyframe tracks and scroll progress." },
  react: { requires: ["core"], title: "Outcraft React adapter", description: "createOriginalComponent and hooks for Originals." },
  "kit-core": { requires: ["motion"], title: "Kit core", description: "Headless behaviour for the Kit: anchor positioning, layers, focus, presence springs, list navigation." },
};
export const installCommand = name => `npx outcraft@latest add ${name}`;

const read = path => readFile(join(root, path), "utf8");
const componentName = name => name.replace(/[^A-Za-z0-9]+/g, "");
const camel = slug => slug.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const kb = n => `${(n / 1024).toFixed(1)} KB`;

async function bundle(entry, platform = "neutral") {
  const file = join(tmp, `${Math.random().toString(36).slice(2)}.mjs`);
  await build({ entryPoints: [entry], bundle: true, format: "esm", platform, outfile: file, logLevel: "error", external: ["react", "react-dom", "react/*"] });
  return import(pathToFileURL(file).href);
}

async function gzipSize(entry, external) {
  const result = await build({
    entryPoints: [entry], bundle: true, minify: true, format: "esm", platform: "browser",
    write: false, external, logLevel: "error", jsx: "automatic", loader: { ".css": "empty" },
  });
  return gzipSync(result.outputFiles[0].contents, { level: 9 }).length;
}

async function cssGzip(paths) {
  const text = (await Promise.all(paths.map(p => readFile(p, "utf8")))).join("\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
  return gzipSync(text, { level: 9 }).length;
}

async function filesIn(dir, base, root_) {
  const files = [];
  for (const name of (await readdir(dir)).sort()) {
    const full = join(dir, name);
    if ((await stat(full)).isDirectory()) continue;
    if (!/\.(tsx?|css)$/.test(name) || name === "meta.ts") continue;
    files.push({ path: `${base}/${name}`, root: root_, content: await readFile(full, "utf8") });
  }
  return files;
}

/** Runtime packages the given source files import. */
function runtimeImports(files) {
  const found = new Set();
  for (const f of files) for (const m of f.content.matchAll(/from "@outcraft\/([a-z-]+)"/g)) if (m[1] in RUNTIME) found.add(m[1]);
  return [...found];
}

/** Sibling kit folders a component imports (`../select`, `../field/style.css`). */
function kitImports(files, self) {
  const found = new Set();
  for (const f of files) for (const m of f.content.matchAll(/(?:from |import |@import )"\.\.\/([a-z-]+)(?:\/[^"]*)?"/g)) if (m[1] !== self && m[1] !== "_shared") found.add(m[1]);
  return [...found];
}

function item({ name, kind, title, description, requires = [], files, assets, meta = {} }) {
  return { $schema: `${SITE}/r/schema.json`, name, kind, title, description, version: VERSION, requires, dependencies: {}, files, ...(assets?.length ? { assets } : {}), meta };
}

/** A section's pictures and sound, which must be exactly the ones its catalogue entry describes. */
async function assetsOf(s) {
  const dir = join(root, "apps/web/public/outcraft", s.slug);
  const have = existsSync(dir) ? (await readdir(dir)).filter(f => !f.startsWith(".")).sort() : [];
  const listed = s.pictures.map(p => p.file).sort();
  if (have.join() !== listed.join()) throw new Error(`${s.slug}: the catalogue lists [${listed}] but ${relative(root, dir)} holds [${have}]`);
  return Promise.all(s.pictures.map(async p => {
    const bytes = await readFile(join(dir, p.file));
    return { path: `outcraft/${s.slug}/${p.file}`, url: `../outcraft/${s.slug}/${p.file}`, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
  }));
}

const sectionUsage = s => `import { ${s.component} } from "@/components/outcraft/sections/${s.slug}";\n\n<${s.component} />`;

/** The README that lands beside each section: what it is for, and how to make it yours. */
function sectionReadme(s) {
  const list = lines => lines.map(l => `- ${l}`).join("\n"), media = s.pictures.some(p => p.file.endsWith(".mp3")) ? "sound" : "pictures";
  return `# ${s.name}

**${s.headline}**

${s.idea}

## Use it for

${list(s.use)}

## Don’t use it when

${list(s.avoid)}

## What the visitor does

- **By hand:** ${s.gesture}.
- **The button that does the same job:** ${s.button}.
- **Reduced motion, or no WebGL:** ${s.without}

Give it the full width of the page. It sets its own height, colours and type.

## Change the words

They are in ${s.words}.

## Make your own ${media}

${s.make.map((m, i) => `${i + 1}. ${m}`).join("\n")}
${s.pictures.length ? `
Put yours in \`public/outcraft/${s.slug}/\` under the same names, or anywhere else and pass the address: \`${s.slug === "bass" ? `<${s.component} music="/your/loop.mp3" />` : `<${s.component} files="/your/folder" />`}\`. If your site lives under a sub-path, pass the address with that path in front.

| File | Size of ours | What it shows |
| --- | --- | --- |
${s.pictures.map(p => `| ${p.file} | ${p.size} | ${p.shows} |`).join("\n")}
` : ""}${s.source ? `
The scripts that made ours: ${REPO}/tree/main/assets-src/${s.source}
` : ""}
Ours are original work under the MIT licence, like the code, and free to keep. The names and places in them are made up.
`;
}

function originalWrapper(o) {
  const name = componentName(o.name), engine = camel(o.slug);
  return `"use client";
// ${o.name}: ${o.tagline}
// Tune it live at ${SITE}/originals/${o.slug}
import { createOriginalComponent } from "@outcraft/react";
import { ${engine} } from "./engine";

export const ${name} = createOriginalComponent(${engine});
export { ${engine} };
export default ${name};
`;
}

function originalUsage(o) {
  const name = componentName(o.name), preset = Object.keys(o.presets)[0];
  return `import { ${name} } from "@/components/outcraft/${o.slug}";\n\n<div style={{ position: "relative", height: "100svh" }}>\n  <${name}${preset ? ` preset="${preset}"` : ""} />\n</div>`;
}

function llms(sections, originals, kitCatalogue) {
  const lines = [
    "# Outcraft UI",
    "",
    "> Outcraft is three things that install as source you own: Sections, finished website sections each designed around one effect, with their own layout, words, pictures and phone version; Originals, real-time GPU effects (particles, fluids, glass, ferrofluid, kinetic type, transitions) that coding agents cannot write from scratch, and Kit, premium accessible React components with spring motion and zero runtime dependencies, including components for AI apps.",
    "",
    "Install anything with `npx outcraft@latest add <name>` (run `npx outcraft@latest init` once first). Sections land in `components/outcraft/sections/<name>` with a README on making them yours, and their pictures in `public/outcraft/<name>`. Originals land in `components/outcraft/<slug>`, Kit components in `components/outcraft/kit/<name>`, the shared runtime in `lib/outcraft`. Originals fill their parent: give the parent a size, and keep real text in the DOM because canvases are decorative and aria-hidden. Kit components are themed by `--oc-*` CSS custom properties; set `data-oc-theme=\"dark\"` on an ancestor for dark mode.",
    "",
    `MCP server (streamable HTTP): ${SITE}/mcp. Start with compose (a page brief becomes a section plan with the Original and Kit components for each section and one install command) or suggest (one goal). Then list_sections for the finished sections, get_item for any item's schema, guidance or keyboard map, get_preset for ready params, get_theme to turn a brand colour into Kit tokens, and add to receive the exact files the CLI would write when you cannot run a shell. Also list_originals, get_original, list_kit, get_kit_component, suggest_originals, and the archive tools search_components, get_component, get_install_plan, list_libraries.`,
    "",
    "Originals marked DOM-driven (Agentic Build, Page Fly-through, Paper Fold) animate the real elements you put inside them and then hand them back, so text stays selectable and links work. With no children they show a built-in demo.",
    "",
    "## Sections",
    "",
  ];
  for (const s of sections) {
    lines.push(`### ${s.name} (\`${s.slug}\`): ${s.headline}`, "", s.idea, "",
      `- Use for: ${s.use.join("; ")}`,
      `- Avoid when: ${s.avoid.join("; ")}`,
      `- The visitor: ${s.gesture}. Button that does the same job: ${s.button}.`,
      `- Reduced motion or no WebGL: ${s.without}`,
      `- Built around: ${s.effect}. ${s.pictures.length ? `${s.pictures.length} file${s.pictures.length > 1 ? "s" : ""} of pictures or sound, ${kb(s.size.pictures)}` : "No pictures"}`,
      `- Install: \`${s.install}\``,
      "");
  }
  lines.push("## Originals", "");
  for (const o of originals) {
    lines.push(`### ${o.name} (\`${o.slug}\`)`, "", `${o.tagline} ${o.description}`, "",
      `- Use for: ${o.guidance.use.join("; ")}`,
      `- Avoid: ${o.guidance.avoid.join("; ")}`,
      `- GPU cost: ${o.cost}; ${o.size.gzip} bytes gzipped plus the shared runtime`,
      `- Presets: ${Object.keys(o.presets).join(", ")}`,
      `- Props: ${Object.entries(o.schema).map(([k, p]) => `${k} (${p.type}${p.type === "select" ? `: ${p.options.join("|")}` : ""}, default ${JSON.stringify(p.default)})`).join(", ")}`,
      `- Install: \`${installCommand(o.slug)}\``,
      `- Studio: ${SITE}/originals/${o.slug}`,
      "");
  }
  lines.push("## Kit", "");
  for (const k of kitCatalogue) {
    lines.push(`### ${k.name} (\`${k.slug}\`)`, "", `${k.summary} ${k.craft}`, "",
      `- Exports: ${k.exports.join(", ")}`,
      ...(k.keyboard ? [`- Keyboard: ${k.keyboard.map(([a, b]) => `${a}: ${b}`).join("; ")}`] : []),
      `- Accessibility: ${k.a11y.join("; ")}`,
      `- Install: \`${installCommand(k.slug)}\``,
      "", "```tsx", k.example, "```", "");
  }
  lines.push("## Optional", "",
    `- [Sections catalogue](${SITE}/r/sections.json): idea, when not to use it, and how to make the pictures`,
    `- [Originals catalogue](${SITE}/r/originals.json): schemas, presets, guidance and measured sizes`,
    `- [Kit catalogue](${SITE}/r/kit.json): keyboard maps, accessibility notes, examples and measured sizes`,
    `- [Kit theme tokens](${SITE}/r/theme.json): light, dark and scale custom properties`,
    `- [Docs](${SITE}/docs)`,
    `- [Archive of third-party components](${SITE}/archive): frozen, searchable through the MCP`, "");
  return lines.join("\n");
}

/** The Kit's design tokens, read from base.css: light, dark and the shared scale. */
function themeTokens(css) {
  const block = selector => {
    const start = css.indexOf(selector);
    if (start < 0) throw new Error(`base.css has no ${selector} block`);
    const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
    return Object.fromEntries([...body.matchAll(/(--oc-[a-z0-9-]+)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
  };
  return {
    version: 1,
    attribute: "data-oc-theme",
    modes: ["light", "dark", "auto"],
    light: block(':root, [data-oc-theme="light"]'),
    dark: block('[data-oc-theme="dark"] {'),
    scale: block(":root {\n  --oc-font"),
    notes: [
      "Every Kit component reads only these custom properties, so a theme is a block of values.",
      "Set data-oc-theme=\"dark\" on any ancestor for dark, or \"auto\" to follow the system.",
      "Override on :root (or any subtree) to rebrand; --oc-accent drives focus rings, selection and primary buttons.",
    ],
  };
}

const itemSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  $id: `${SITE}/r/schema.json`,
  title: "Outcraft registry item",
  type: "object",
  required: ["name", "kind", "version", "files"],
  properties: {
    name: { type: "string", pattern: "^[a-z0-9-]+$" },
    kind: { enum: ["section", "original", "kit", "runtime", "theme"] },
    title: { type: "string" },
    description: { type: "string" },
    version: { type: "string" },
    requires: { type: "array", items: { type: "string" }, description: "Other registry items installed first." },
    dependencies: { type: "object", additionalProperties: { type: "string" }, description: "npm packages; Outcraft items currently need none." },
    files: {
      type: "array",
      items: {
        type: "object", required: ["path", "root", "content"],
        properties: {
          path: { type: "string", description: "Relative to the root folder chosen in outcraft.json." },
          root: { enum: ["components", "lib"] },
          content: { type: "string" },
        },
      },
    },
    assets: {
      type: "array", description: "Pictures, film and sound, downloaded into the project's public folder.",
      items: {
        type: "object", required: ["path", "url", "bytes", "sha256"],
        properties: {
          path: { type: "string", description: "Relative to the public folder chosen in outcraft.json." },
          url: { type: "string", description: "Relative to the registry folder." },
          bytes: { type: "integer" },
          sha256: { type: "string", pattern: "^[0-9a-f]{64}$" },
        },
      },
    },
    meta: { type: "object" },
  },
};

async function main() {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await mkdir(tmp, { recursive: true });
  const index = [];
  const bundled = {};
  const write = async it => {
    if (bundled[it.name]) throw new Error(`Two registry items are called "${it.name}".`);
    bundled[it.name] = it;
    await writeFile(join(out, `${it.name}.json`), JSON.stringify(it, null, 2));
    index.push({ name: it.name, kind: it.kind, title: it.title, description: it.description, requires: it.requires, ...(it.meta.category ? { category: it.meta.category } : {}), ...(it.meta.headline ? { headline: it.meta.headline } : {}) });
  };

  // ── Runtime ──
  const runtimeSizes = {};
  for (const [pkg, info] of Object.entries(RUNTIME)) {
    const files = await filesIn(join(root, "packages", pkg, "src"), pkg, "lib");
    const entry = ["index.ts", "index.tsx"].map(f => join(root, "packages", pkg, "src", f)).find(existsSync);
    runtimeSizes[pkg] = await gzipSize(entry, ["@outcraft/*", "react", "react/*", "react-dom"]);
    await write(item({ name: pkg, kind: "runtime", ...info, files, meta: { gzip: runtimeSizes[pkg] } }));
  }
  const originalsRuntime = ["core", "gl", "motion", "react"].reduce((s, k) => s + runtimeSizes[k], 0);

  // ── Originals ──
  const { originals } = await bundle(join(root, "packages/originals/src/index.ts"));
  const shared = await filesIn(join(root, "packages/originals/src/_shared"), "_shared", "components");
  const originalsCatalogue = [];
  for (const o of originals) {
    // index.ts becomes engine.ts beside the React wrapper; anything else in the folder ships under its own name.
    const own = (await filesIn(join(root, "packages/originals/src", o.slug), o.slug, "components"))
      .map(f => f.path === `${o.slug}/index.ts` ? { ...f, path: `${o.slug}/engine.ts` } : f);
    const usesShared = own.some(f => f.content.includes("../_shared/"));
    const gzip = await gzipSize(join(root, "packages/originals/src", o.slug, "index.ts"), ["@outcraft/*", "react", "react/*"]);
    const size = { gzip, runtimeGzip: originalsRuntime, budget: 40_960, withinBudget: gzip <= 40_960 };
    const entry = {
      slug: o.slug, name: o.name, component: componentName(o.name), tagline: o.tagline, description: o.description,
      medium: o.medium, version: o.version, tags: o.tags, cost: o.cost, reducedMotion: o.reducedMotion, guidance: o.guidance,
      schema: Object.fromEntries(Object.entries(o.schema).map(([k, v]) => [k, { ...v }])),
      presets: o.presets, install: installCommand(o.slug), studio: `${SITE}/originals/${o.slug}`, usage: originalUsage(o), size,
    };
    originalsCatalogue.push(entry);
    const files = [
      ...own,
      { path: `${o.slug}/index.tsx`, root: "components", content: originalWrapper(o) },
      ...(usesShared ? shared : []),
    ];
    await write(item({
      name: o.slug, kind: "original", title: o.name, description: `${o.tagline} ${o.description}`,
      requires: ["core", "gl", "motion", "react"], files,
      meta: { category: "original", tags: o.tags, cost: o.cost, size, studio: entry.studio, usage: entry.usage, guidance: o.guidance },
    }));
  }

  // ── Sections ──
  const { sections } = await bundle(join(root, "packages/sections/src/meta.ts"));
  const sectionsSrc = join(root, "packages/sections/src");
  const sectionBase = await filesIn(sectionsSrc, "sections", "components");
  const sectionsCatalogue = [];
  for (const s of sections) {
    const dir = join(sectionsSrc, s.slug), assets = await assetsOf(s);
    if (!originalsCatalogue.some(o => o.slug === s.effect)) throw new Error(`${s.slug} is built around "${s.effect}", which is not an Original`);
    // The installed effect sits two folders up: components/outcraft/<effect>/engine.ts.
    const own = (await filesIn(dir, `sections/${s.slug}`, "components"))
      .map(f => ({ ...f, content: f.content.replaceAll(`"@outcraft/originals/${s.effect}"`, `"../../${s.effect}/engine"`) }));
    const js = await gzipSize(join(dir, "index.tsx"), ["@outcraft/*", "react", "react/*", "react-dom"]);
    const css = await cssGzip(own.filter(f => f.path.endsWith(".css")).map(f => join(sectionsSrc, f.path.replace(/^sections\//, ""))));
    const size = { js, css, total: js + css, effect: originalsCatalogue.find(o => o.slug === s.effect).size.gzip, pictures: assets.reduce((n, a) => n + a.bytes, 0) };
    const entry = { ...s, install: installCommand(s.slug), usage: sectionUsage(s), size };
    sectionsCatalogue.push(entry);
    await write(item({
      name: s.slug, kind: "section", title: s.name, description: `${s.headline} ${s.idea}`, requires: [s.effect], assets,
      files: [...own, { path: `sections/${s.slug}/README.md`, root: "components", content: sectionReadme(s) }, ...sectionBase],
      meta: { category: "section", headline: s.headline, effect: s.effect, use: s.use, avoid: s.avoid, size, usage: entry.usage, readme: `sections/${s.slug}/README.md` },
    }));
  }

  // ── Kit ──
  const { kit } = await bundle(join(root, "packages/kit/src/meta.ts"));
  const kitSrc = join(root, "packages/kit/src");
  const base = [
    { path: "kit/base.css", root: "components", content: await read("packages/kit/src/base.css") },
    ...(await filesIn(join(kitSrc, "_shared"), "kit/_shared", "components")),
  ];
  await write(item({
    name: "kit-base", kind: "theme", title: "Kit base", requires: ["kit-core"], files: base,
    description: "Design tokens (light, dark, auto), shared surfaces and helpers used by every Kit component.",
    meta: { gzip: await cssGzip([join(kitSrc, "base.css")]) },
  }));
  const kitCatalogue = [];
  for (const k of kit) {
    const dir = join(kitSrc, k.slug);
    if (!existsSync(dir)) throw new Error(`meta lists ${k.slug} but ${relative(root, dir)} is missing`);
    const files = await filesIn(dir, `kit/${k.slug}`, "components");
    const siblings = kitImports(files, k.slug);
    const requires = ["kit-base", ...runtimeImports(files).filter(r => r !== "kit-core"), ...siblings];
    const js = await gzipSize(join(dir, "index.tsx"), ["@outcraft/*", "react", "react/*", "react-dom"]);
    const css = await cssGzip(files.filter(f => f.path.endsWith(".css")).map(f => join(kitSrc, f.path.replace(/^kit\//, ""))));
    const size = { js, css, total: js + css, budget: 4096 + 1536, withinBudget: js + css <= 4096 + 1536 };
    const entry = { ...k, install: installCommand(k.slug), docs: `${SITE}/kit/${k.slug}`, requires, size };
    kitCatalogue.push(entry);
    await write(item({ name: k.slug, kind: "kit", title: k.name, description: `${k.summary} ${k.craft}`, requires, files, meta: { category: k.category, exports: k.exports, docs: entry.docs, example: k.example, size } }));
  }
  await write(item({ name: "kit", kind: "kit", title: "Entire Kit", description: "Every Kit component.", requires: kit.map(k => k.slug), files: [] }));

  // ── Catalogues and indexes ──
  await writeFile(join(out, "index.json"), JSON.stringify({ name: "outcraft", homepage: SITE, version: VERSION, items: index }, null, 2));
  await writeFile(join(out, "schema.json"), JSON.stringify(itemSchema, null, 2));
  await writeFile(join(out, "sections.json"), JSON.stringify({ version: 1, site: SITE, sections: sectionsCatalogue }, null, 2));
  await writeFile(join(out, "originals.json"), JSON.stringify({ version: 1, site: SITE, runtime: { gzip: originalsRuntime, coreGzip: runtimeSizes.core }, originals: originalsCatalogue }, null, 2));
  await writeFile(join(out, "kit.json"), JSON.stringify({ version: 1, site: SITE, runtime: { kitCoreGzip: runtimeSizes["kit-core"], motionGzip: runtimeSizes.motion }, kit: kitCatalogue }, null, 2));
  await writeFile(join(out, "preset.schema.json"), JSON.stringify({
    $schema: "http://json-schema.org/draft-07/schema#", title: "Outcraft preset", type: "object", required: ["original", "params"],
    properties: { original: { enum: originalsCatalogue.map(o => o.slug) }, version: { type: "string" }, params: { type: "object" } },
  }, null, 2));
  await writeFile(join(out, "config.schema.json"), JSON.stringify({
    $schema: "http://json-schema.org/draft-07/schema#", title: "outcraft.json", type: "object", required: ["paths"],
    properties: {
      framework: { enum: ["next", "vite", "react-router", "react", "unknown"] },
      paths: {
        type: "object", required: ["components", "lib"],
        properties: { components: { type: "string", description: "Folder for Sections, Originals and Kit components." }, lib: { type: "string", description: "Folder for the shared runtime." }, public: { type: "string", description: "Folder your site serves files from, for the sections' pictures. Default: public." } },
      },
      aliases: { type: "object", properties: { components: { type: "string" }, lib: { type: "string" } }, description: "Import aliases, such as @/lib/outcraft. Empty for relative imports." },
      rsc: { type: "boolean", description: "Keep \"use client\" directives (Next.js App Router)." },
      registry: { type: "string", description: "Registry base URL or folder. Defaults to the public registry." },
    },
  }, null, 2));
  await writeFile(join(root, "apps/web/public/llms.txt"), llms(sectionsCatalogue, originalsCatalogue, kitCatalogue));
  await mkdir(join(root, "packages/mcp/data"), { recursive: true });
  await writeFile(join(root, "packages/mcp/data/sections.json"), JSON.stringify({ version: 1, site: SITE, sections: sectionsCatalogue }));
  await writeFile(join(root, "packages/mcp/data/originals.json"), JSON.stringify({ version: 1, site: SITE, originals: originalsCatalogue }));
  await writeFile(join(root, "packages/mcp/data/kit.json"), JSON.stringify({ version: 1, site: SITE, kit: kitCatalogue }));
  // Every item with its files, so the MCP `add` tool answers offline with exactly what the CLI would write.
  await writeFile(join(root, "packages/mcp/data/items.json"), JSON.stringify({ version: VERSION, site: SITE, items: bundled }));
  const theme = themeTokens(await read("packages/kit/src/base.css"));
  await writeFile(join(out, "theme.json"), JSON.stringify(theme, null, 2));
  await writeFile(join(root, "packages/mcp/data/theme.json"), JSON.stringify(theme));

  console.log(`runtime: ${Object.entries(runtimeSizes).map(([k, v]) => `${k} ${kb(v)}`).join(", ")} (gzip)`);
  for (const s of sectionsCatalogue) console.log(`section  ${s.slug.padEnd(18)} ${kb(s.size.total)} + effect ${kb(s.size.effect)}, pictures ${kb(s.size.pictures)}`);
  for (const o of originalsCatalogue) console.log(`original ${o.slug.padEnd(18)} ${kb(o.size.gzip)}${o.size.withinBudget ? "" : "  OVER BUDGET"}`);
  for (const k of kitCatalogue) console.log(`kit      ${k.slug.padEnd(18)} ${kb(k.size.total)} (js ${kb(k.size.js)} + css ${kb(k.size.css)})${k.size.withinBudget ? "" : "  OVER BUDGET"}`);
  console.log(`${index.length} items → ${relative(root, out)}/`);
}

main().catch(error => { console.error(error); process.exit(1); });
