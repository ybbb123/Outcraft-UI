import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { categories, slug } from "../lib/taxonomy.mjs";
import { SCHEMA_VERSION } from "../lib/search.mjs";
import { sources } from "../data/sources.mjs";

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
    components.push(row);
  }
}
components.sort((a, b) => (priority.get(a.id) ?? 999) - (priority.get(b.id) ?? 999) ||
  a.title.localeCompare(b.title, "en") || order.get(a.library) - order.get(b.library) || a.id.localeCompare(b.id, "en"));

const words = JSON.parse(gunzipSync(Buffer.from(await readFile(new URL("data/words.json.gz.b64", root), "utf8"), "base64")));
const modelJson = JSON.stringify(words);
const wordfile = `words-${createHash("sha256").update(modelJson).digest("hex").slice(0, 12)}.json`;
const libraries = snapshots.map(({ library, rows }) => ({ ...library, order: order.get(library.id), count: rows.length }));
const syncedAt = libraries.map(library => library.syncedAt).sort().at(-1);
const catalogue = { schemaVersion: SCHEMA_VERSION, syncedAt, wordfile, libraries, components };
for (const row of components) {
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(row.id) || slug(row.family) !== row.family) throw new Error(`Invalid identity ${row.id}`);
}
await mkdir(new URL("data/", dist), { recursive: true });
await cp(new URL("site/", root), dist, { recursive: true });
await cp(new URL("lib/", root), new URL("lib/", dist), { recursive: true });
await Promise.all([
  writeFile(new URL("data/catalogue.json", dist), JSON.stringify(catalogue)),
  writeFile(new URL(`data/${wordfile}`, dist), modelJson),
  writeFile(new URL("data/sync-state.json", dist), JSON.stringify({ schemaVersion: SCHEMA_VERSION, snapshots })),
  writeFile(new URL(".nojekyll", dist), ""),
]);
await import("./demos.mjs");
const groups = new Set(components.map(row => `${row.kind}/${row.family}`));
console.log(`Built ${components.length} implementations in ${groups.size} groups from ${libraries.length} libraries.`);
