// Builds the Outcraft registry from the packages themselves. Everything an installer,
// an agent or the website needs is generated here, never written by hand:
//
//   apps/web/public/r/index.json          every item, one line each
//   apps/web/public/r/<name>.json         one item: files (raw source), requirements, metadata
//   apps/web/public/r/schema.json         JSON Schema for items
//   apps/web/public/r/originals.json      Originals catalogue (schemas, presets, guidance, sizes)
//   apps/web/public/r/kit.json            Kit catalogue (keyboard maps, a11y notes, examples, sizes)
//   apps/web/public/r/preset.schema.json  JSON Schema for exported presets
//   apps/web/public/llms.txt              LLM-readable index
//   packages/mcp/data/{originals,kit}.json  bundled for the MCP server
//
// Item files keep their source imports (`@outcraft/core`, `../select`). The CLI
// rewrites `@outcraft/<runtime>` to the user's lib alias when it writes them.
import { build } from "esbuild";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "apps/web/public/r");
const SITE = process.env.OUTCRAFT_SITE_URL ?? "https://ybc-ui-components.vercel.app";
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

function item({ name, kind, title, description, requires = [], files, meta = {} }) {
  return { $schema: `${SITE}/r/schema.json`, name, kind, title, description, version: VERSION, requires, dependencies: {}, files, meta };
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

function llms(originals, kitCatalogue) {
  const lines = [
    "# Outcraft UI",
    "",
    "> Outcraft is two things that install as source you own: Originals, real-time GPU effects (particles, fluids, glass, ferrofluid, kinetic type, transitions) that coding agents cannot write from scratch, and Kit, premium accessible React components with spring motion and zero runtime dependencies, including components for AI apps.",
    "",
    "Install anything with `npx outcraft@latest add <name>` (run `npx outcraft@latest init` once first). Originals land in `components/outcraft/<slug>`, Kit components in `components/outcraft/kit/<name>`, the shared runtime in `lib/outcraft`. Originals fill their parent: give the parent a size, and keep real text in the DOM because canvases are decorative and aria-hidden. Kit components are themed by `--oc-*` CSS custom properties; set `data-oc-theme=\"dark\"` on an ancestor for dark mode.",
    "",
    `MCP server (streamable HTTP): ${SITE}/mcp. Tools: suggest_originals, list_originals, get_original, get_preset, list_kit, get_kit_component, plus the archive tools search_components, get_component, get_install_plan, list_libraries.`,
    "",
    "## Originals",
    "",
  ];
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
    `- [Originals catalogue](${SITE}/r/originals.json): schemas, presets, guidance and measured sizes`,
    `- [Kit catalogue](${SITE}/r/kit.json): keyboard maps, accessibility notes, examples and measured sizes`,
    `- [Docs](${SITE}/docs)`,
    `- [Archive of third-party components](${SITE}/archive): frozen, searchable through the MCP`, "");
  return lines.join("\n");
}

const itemSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  $id: `${SITE}/r/schema.json`,
  title: "Outcraft registry item",
  type: "object",
  required: ["name", "kind", "version", "files"],
  properties: {
    name: { type: "string", pattern: "^[a-z0-9-]+$" },
    kind: { enum: ["original", "kit", "runtime", "theme"] },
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
    meta: { type: "object" },
  },
};

async function main() {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await mkdir(tmp, { recursive: true });
  const index = [];
  const write = async it => {
    await writeFile(join(out, `${it.name}.json`), JSON.stringify(it, null, 2));
    index.push({ name: it.name, kind: it.kind, title: it.title, description: it.description, requires: it.requires, ...(it.meta.category ? { category: it.meta.category } : {}) });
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
    const source = await read(`packages/originals/src/${o.slug}/index.ts`);
    const usesShared = source.includes("../_shared/");
    const gzip = await gzipSize(join(root, "packages/originals/src", o.slug, "index.ts"), ["@outcraft/*", "react", "react/*"]);
    const size = { gzip, runtimeGzip: originalsRuntime, budget: 20_480, withinBudget: gzip <= 20_480 };
    const entry = {
      slug: o.slug, name: o.name, component: componentName(o.name), tagline: o.tagline, description: o.description,
      medium: o.medium, version: o.version, tags: o.tags, cost: o.cost, reducedMotion: o.reducedMotion, guidance: o.guidance,
      schema: Object.fromEntries(Object.entries(o.schema).map(([k, v]) => [k, { ...v }])),
      presets: o.presets, install: installCommand(o.slug), studio: `${SITE}/originals/${o.slug}`, usage: originalUsage(o), size,
    };
    originalsCatalogue.push(entry);
    const files = [
      { path: `${o.slug}/engine.ts`, root: "components", content: source },
      { path: `${o.slug}/index.tsx`, root: "components", content: originalWrapper(o) },
      ...(usesShared ? shared : []),
    ];
    await write(item({
      name: o.slug, kind: "original", title: o.name, description: `${o.tagline} ${o.description}`,
      requires: ["core", "gl", "motion", "react"], files,
      meta: { category: "original", tags: o.tags, cost: o.cost, size, studio: entry.studio, usage: entry.usage, guidance: o.guidance },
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
  await writeFile(join(out, "originals.json"), JSON.stringify({ version: 1, site: SITE, runtime: { gzip: originalsRuntime, coreGzip: runtimeSizes.core }, originals: originalsCatalogue }, null, 2));
  await writeFile(join(out, "kit.json"), JSON.stringify({ version: 1, site: SITE, runtime: { kitCoreGzip: runtimeSizes["kit-core"], motionGzip: runtimeSizes.motion }, kit: kitCatalogue }, null, 2));
  await writeFile(join(out, "preset.schema.json"), JSON.stringify({
    $schema: "http://json-schema.org/draft-07/schema#", title: "Outcraft preset", type: "object", required: ["original", "params"],
    properties: { original: { enum: originalsCatalogue.map(o => o.slug) }, version: { type: "string" }, params: { type: "object" } },
  }, null, 2));
  await writeFile(join(root, "apps/web/public/llms.txt"), llms(originalsCatalogue, kitCatalogue));
  await mkdir(join(root, "packages/mcp/data"), { recursive: true });
  await writeFile(join(root, "packages/mcp/data/originals.json"), JSON.stringify({ version: 1, site: SITE, originals: originalsCatalogue }));
  await writeFile(join(root, "packages/mcp/data/kit.json"), JSON.stringify({ version: 1, site: SITE, kit: kitCatalogue }));

  console.log(`runtime: ${Object.entries(runtimeSizes).map(([k, v]) => `${k} ${kb(v)}`).join(", ")} (gzip)`);
  for (const o of originalsCatalogue) console.log(`original ${o.slug.padEnd(18)} ${kb(o.size.gzip)}${o.size.withinBudget ? "" : "  OVER BUDGET"}`);
  for (const k of kitCatalogue) console.log(`kit      ${k.slug.padEnd(18)} ${kb(k.size.total)} (js ${kb(k.size.js)} + css ${kb(k.size.css)})${k.size.withinBudget ? "" : "  OVER BUDGET"}`);
  console.log(`${index.length} items → ${relative(root, out)}/`);
}

main().catch(error => { console.error(error); process.exit(1); });
