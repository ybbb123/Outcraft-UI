// outcraft: add Sections, Originals and Kit components to a project as source you own.
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { CONFIG, detect, loadConfig, target, transform } from "./project.mjs";
import { DEFAULT_REGISTRY, canonical, createRegistry, sha256 } from "./registry.mjs";

const VERSION = "0.2.0";
const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = code => s => (tty ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const c = { dim: paint(2), bold: paint(1), blue: paint(34), green: paint(32), yellow: paint(33), red: paint(31) };

const HELP = `
  ${c.bold("outcraft")} ${c.dim(VERSION)}  Sections, Originals and Kit, as source you own.

  ${c.bold("Usage")}
    npx outcraft init                    Set up outcraft.json for this project
    npx outcraft add <name…>             Add items and everything they need
    npx outcraft list [sections|originals|kit]  Show what you can add
    npx outcraft diff [name…]            Compare your copies with the registry
    npx outcraft update <name…>          Replace your copies with the registry's (keeps your own pictures)
    npx outcraft preset <original> [preset]  Print a preset's params

  ${c.bold("Options")}
    --registry <url|path>   Registry to read (default ${DEFAULT_REGISTRY})
    --cwd <path>            Project folder (default: current folder)
    --overwrite             Replace files that differ, your own pictures included
    --yes, -y               Accept defaults without asking
    --dry-run               Show what would change, write nothing

  ${c.bold("Examples")}
    npx outcraft add relaunch            ${c.dim("# a finished section, with its pictures")}
    npx outcraft add select command
    npx outcraft add fluid-canvas
    npx outcraft add kit                 ${c.dim("# the whole Kit")}
`;

function parse(argv) {
  const flags = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--registry" || a === "--cwd") flags[a.slice(2)] = argv[++i];
    else if (a.startsWith("--registry=") || a.startsWith("--cwd=")) { const [k, v] = a.slice(2).split("="); flags[k] = v; }
    else if (a === "-y" || a === "--yes") flags.yes = true;
    else if (a === "--overwrite") flags.overwrite = true;
    else if (a === "--dry-run") flags.dryRun = true;
    else if (a === "-h" || a === "--help") flags.help = true;
    else if (a === "-v" || a === "--version") flags.version = true;
    else if (a.startsWith("-")) throw new Error(`Unknown option ${a}. Run \`npx outcraft --help\`.`);
    else flags._.push(a);
  }
  return flags;
}

export async function main(argv, io = { log: console.log }) {
  const flags = parse(argv);
  if (flags.version) { io.log(VERSION); return 0; }
  const [command, ...rest] = flags._;
  if (!command || flags.help) { io.log(HELP); return 0; }
  const cwd = flags.cwd ? resolve(flags.cwd) : process.cwd();
  const config = await loadConfig(cwd);
  const registry = createRegistry(flags.registry ?? process.env.OUTCRAFT_REGISTRY ?? config?.registry ?? DEFAULT_REGISTRY, cwd);
  const ctx = { cwd, flags, registry, config, io };
  switch (command) {
    case "init": return init(ctx);
    case "add": return add({ ...ctx, flags: { ...flags, pictures: !!flags.overwrite } }, rest);
    case "update": return add({ ...ctx, flags: { ...flags, overwrite: true, pictures: !!flags.overwrite } }, rest);
    case "list": case "ls": return list(ctx, rest[0]);
    case "diff": return diff(ctx, rest);
    case "preset": return preset(ctx, rest);
    default: throw new Error(`Unknown command "${command}". Run \`npx outcraft --help\`.`);
  }
}

async function init({ cwd, flags, io, config: existing }) {
  if (existing && !flags.overwrite) { io.log(`\n  ${CONFIG} already exists. Pass --overwrite to write it again.\n`); return 0; }
  const found = await detect(cwd);
  const config = found.config;
  if (!flags.yes && process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ask = async (q, d) => (await rl.question(`  ${q} ${c.dim(`(${d})`)} `)).trim() || d;
    config.paths.components = await ask("Components folder", config.paths.components);
    config.paths.lib = await ask("Runtime folder", config.paths.lib);
    rl.close();
  }
  if (!found.react) io.log(c.yellow("\n  React was not found in package.json. Originals also run without React through their mount() API, but Kit needs React 18 or later."));
  if (!flags.dryRun) await writeFile(join(cwd, CONFIG), `${JSON.stringify(config, null, 2)}\n`);
  io.log(`
  ${c.green("✓")} Wrote ${CONFIG} for ${c.bold(found.framework)}
    components → ${config.paths.components}
    runtime    → ${config.paths.lib}
    pictures   → ${config.paths.public}${config.aliases.lib ? `\n    imports    → ${config.aliases.lib}` : c.dim("\n    no path alias found; imports will be relative")}

  Next: ${c.blue("npx outcraft add relaunch")}  or  ${c.blue("npx outcraft list")}
`);
  return 0;
}

async function needConfig(ctx) {
  if (ctx.config) return ctx.config;
  const { config } = await detect(ctx.cwd);
  ctx.io.log(c.dim(`  No ${CONFIG} yet, using detected defaults. Run \`npx outcraft init\` to keep them.`));
  return config;
}

async function plan(ctx, names) {
  const config = await needConfig(ctx);
  const items = await ctx.registry.resolve(names);
  const runtime = new Set(items.filter(i => i.kind === "runtime").map(i => i.name));
  // Every runtime package is addressable even when only some are being installed now.
  for (const name of ["core", "gl", "motion", "react", "kit-core"]) runtime.add(name);
  const writes = [];
  for (const item of items) {
    for (const file of item.files) {
      const dest = target(ctx.cwd, config, file);
      const content = transform(file.content, { cwd: ctx.cwd, config, file, runtime });
      const current = existsSync(dest) ? await readFile(dest, "utf8") : null;
      writes.push({ item: item.name, dest, content, state: current === null ? "new" : current === content ? "same" : "changed" });
    }
    // Pictures are compared by hash, so nothing is downloaded until it is needed.
    for (const asset of item.assets ?? []) {
      const dest = target(ctx.cwd, config, { ...asset, root: "public" });
      const current = existsSync(dest) ? sha256(await readFile(dest)) : null;
      writes.push({ item: item.name, dest, asset, state: current === null ? "new" : current === asset.sha256 ? "same" : "changed" });
    }
  }
  return { config, items, writes };
}

async function add(ctx, names) {
  if (!names.length) throw new Error("Name what to add, e.g. `npx outcraft add select`. Run `npx outcraft list` to see everything.");
  const { config, items, writes } = await plan(ctx, names);
  const { io, flags, cwd } = ctx;
  const written = [], kept = [];
  for (const w of writes) {
    if (w.state === "same") continue;
    (w.state === "changed" && !(w.asset ? flags.pictures : flags.overwrite) ? kept : written).push(w);
  }
  // Every picture is in hand before the first file is written, so a lost connection leaves the project as it was.
  const wanted = written.filter(w => w.asset);
  if (wanted.length && !flags.dryRun) {
    io.log(c.dim(`  Downloading ${size(wanted)}…`));
    const queue = [...wanted];
    await Promise.all(Array.from({ length: 4 }, async () => { for (let w; (w = queue.shift());) w.content = await ctx.registry.bytes(w.asset); }));
  }
  if (!flags.dryRun) for (const w of written) { await mkdir(dirname(w.dest), { recursive: true }); await writeFile(w.dest, w.content); }
  const requested = new Set(names.map(canonical));
  io.log("");
  for (const item of items) {
    const files = written.filter(w => w.item === item.name), code = files.filter(w => !w.asset), media = files.filter(w => w.asset);
    const said = [code.length ? `${code.length} file${code.length > 1 ? "s" : ""}` : "", media.length ? size(media) : ""].filter(Boolean).join(", ");
    const mark = files.length ? c.green("✓") : c.dim("·");
    const label = requested.has(item.name) ? c.bold(item.title ?? item.name) : c.dim(item.title ?? item.name);
    io.log(`  ${mark} ${label}${files.length ? c.dim(`  ${said}`) : c.dim("  up to date")}`);
  }
  if (kept.length) {
    io.log(c.yellow(`\n  Kept ${kept.length} file${kept.length > 1 ? "s" : ""} you changed:`));
    for (const w of kept) io.log(`    ${relative(cwd, w.dest)}`);
    io.log(c.dim(kept.every(w => w.asset) ? "  Add --overwrite to put ours back." : "  Run `npx outcraft diff` to compare, or add --overwrite to replace them."));
  }
  if (flags.dryRun) io.log(c.dim("\n  Dry run: nothing was written."));
  const usage = items.filter(i => requested.has(i.name)).map(i => i.meta?.usage ?? i.meta?.example).filter(Boolean).map(u => usageFor(u, config));
  if (usage.length && !flags.dryRun) io.log(`\n  ${c.bold("Use it")}\n${usage.map(u => u.split("\n").map(l => `    ${c.blue(l)}`).join("\n")).join("\n\n")}`);
  if (items.some(i => i.kind === "section")) {
    const react = (await detect(cwd).catch(() => null))?.react, major = Number(/^\D{0,2}(\d+)/.exec(react ?? "")?.[1] ?? 18);
    if (!react || major < 18) io.log(c.yellow(`\n  ${react ? `This project has React ${major}.` : "React was not found in package.json."} Sections need React 18 or later.`));
  }
  const readmes = items.filter(i => requested.has(i.name) && i.meta?.readme);
  if (readmes.length && !flags.dryRun) io.log(`\n  ${c.bold("Make it yours")}\n${readmes.map(i => `    ${relative(cwd, target(cwd, config, { path: i.meta.readme, root: "components" }))}`).join("\n")}`);
  if (items.some(i => requested.has(i.name) && i.kind !== "section") && written.some(w => !w.asset && w.content.includes("OUTCRAFT_ASSET_BASE"))) io.log(c.dim("\n  The built-in pictures load from the Outcraft site. Pass your own images, or host copies and set globalThis.OUTCRAFT_ASSET_BASE."));
  io.log("");
  return 0;
}

async function list({ registry, io }, filter) {
  const index = await registry.index();
  const kinds = { sections: ["section"], originals: ["original"], kit: ["kit"] }[filter] ?? ["section", "original", "kit"];
  for (const kind of kinds) {
    const items = index.items.filter(i => i.kind === kind && i.name !== "kit");
    if (!items.length) continue;
    io.log(`\n  ${c.bold({ section: "Sections", original: "Originals", kit: "Kit" }[kind])}  ${c.dim(String(items.length))}`);
    const groups = Map.groupBy ? Map.groupBy(items, i => i.category ?? "") : new Map([["", items]]);
    for (const [category, group] of groups) {
      if (kind === "kit" && category) io.log(c.dim(`   ${category}`));
      for (const i of group) io.log(`    ${i.name.padEnd(18)} ${c.dim(i.headline ?? firstSentence(i.description))}`);
    }
  }
  io.log(`\n  ${c.dim("Add one with")} npx outcraft add <name>\n`);
  return 0;
}

const firstSentence = s => { const t = (s ?? "").split(/(?<=\.)\s/)[0]; return t.length > 72 ? `${t.slice(0, 71)}…` : t; };

async function diff(ctx, names) {
  const config = await needConfig(ctx);
  if (!names.length) {
    // Everything the user has installed: folders under components, components/kit and components/sections.
    const index = await ctx.registry.index();
    names = index.items.filter(i => i.kind !== "runtime" && i.name !== "kit" && i.name !== "kit-base")
      .filter(i => existsSync(join(ctx.cwd, config.paths.components, ({ kit: "kit/", section: "sections/" }[i.kind] ?? "") + i.name))).map(i => i.name);
    if (!names.length) { ctx.io.log("\n  Nothing from Outcraft is installed here yet.\n"); return 0; }
  }
  const { writes } = await plan(ctx, names);
  const changed = writes.filter(w => w.state !== "same");
  if (!changed.length) { ctx.io.log(`\n  ${c.green("✓")} Your copies match the registry.\n`); return 0; }
  for (const w of changed) {
    ctx.io.log(`\n  ${w.state === "new" ? c.green("+ missing") : c.yellow("~ differs")}  ${relative(ctx.cwd, w.dest)}${w.asset && w.state === "changed" ? c.dim("  your own picture") : ""}`);
    if (w.state === "changed" && !w.asset) {
      const mine = (await readFile(w.dest, "utf8")).split("\n"), theirs = w.content.split("\n");
      for (const line of lineDiff(mine, theirs).slice(0, 40)) ctx.io.log(`    ${line}`);
    }
  }
  ctx.io.log(c.dim("\n  `npx outcraft update <name>` takes the registry's version. Your own pictures stay unless you add --overwrite.\n"));
  return 0;
}

/** "6 pictures, 1.6 MB" */
function size(writes) {
  const n = writes.length, sound = writes.every(w => /\.(mp3|wav|ogg)$/.test(w.dest)), bytes = writes.reduce((s, w) => s + w.asset.bytes, 0);
  return `${n} ${sound ? "sound" : "picture"}${n > 1 ? "s" : ""}, ${bytes < 1_000_000 ? `${Math.ceil(bytes / 1000)} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`}`;
}

/** Small LCS diff, enough to show what changed in one component file. */
function lineDiff(a, b) {
  const n = a.length, m = b.length;
  if (n * m > 4_000_000) return [c.dim(`(${n} → ${m} lines; too large to show)`)];
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { i++; j++; }
    else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) out.push(c.green(`+ ${b[j++]}`));
    else out.push(c.red(`- ${a[i++]}`));
  }
  return out;
}

async function preset({ registry, io }, [slug, name]) {
  if (!slug) throw new Error("Name an Original, e.g. `npx outcraft preset fluid-canvas`.");
  const item = await registry.item(slug);
  if (!item || item.kind !== "original") throw new Error(`"${slug}" is not an Original.`);
  const catalogue = await registry.item("originals");
  const entry = catalogue?.originals?.find(o => o.slug === slug);
  if (!entry) throw new Error("The registry has no catalogue.");
  const names = Object.keys(entry.presets);
  if (!name) { io.log(`\n  ${c.bold(entry.name)} presets: ${names.join(", ")}\n`); return 0; }
  const params = entry.presets[name];
  if (!params) throw new Error(`${entry.name} has no preset "${name}". It has: ${names.join(", ")}.`);
  io.log(JSON.stringify({ original: slug, version: entry.version, params }, null, 2));
  return 0;
}

/** Usage snippets are written for `@/components/outcraft`; match the project's own alias or path. */
function usageFor(snippet, config) {
  const base = config?.aliases?.components
    ?? `./${String(config?.paths?.components ?? "components/outcraft").replace(/^src\//, "")}`;
  return snippet.replaceAll("@/components/outcraft", base);
}
