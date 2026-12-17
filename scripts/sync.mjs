import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { gunzipSync, gzipSync } from "node:zlib";
import { getArgs } from "./utils.mjs";
import { sources } from "../data/sources.mjs";
import { syncSource } from "./upstream.mjs";

const root = new URL("../data/snapshots/", import.meta.url);
await mkdir(root, { recursive: true });
const args = getArgs();
const now = new Date().toISOString();
const prior = new Map();
for (const name of await readdir(root)) {
  if (name.endsWith(".json.gz.b64")) {
    const snapshot = JSON.parse(gunzipSync(Buffer.from(await readFile(new URL(name, root), "utf8"), "base64")));
    prior.set(snapshot.library.id, snapshot);
  }
}

if (args.previous) {
  try {
    const controller = new URL(args.previous);
    const sources = [
      "https://raw.githubusercontent.com/ybbb123/ybc-ui-components/catalogue-data/sync-state.json.gz",
      "https://ybbb123.github.io/Outcraft-UI/data/sync-state.json",
      "https://raw.githubusercontent.com/ybbb123/Outcraft-UI/catalogue-data/sync-state.json.gz",
    ];
    if (!sources.includes(controller.href)) throw new Error("Unrecognized previous snapshot URL");
    const response = await fetch(controller, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const previous = controller.pathname.endsWith(".gz") ?
      JSON.parse(gunzipSync(Buffer.from(await response.arrayBuffer()), { maxOutputLength: 20_000_000 })) :
      await response.json();
    if (previous.schemaVersion !== 1 || !Array.isArray(previous.snapshots)) throw new Error("Unsupported previous data format");
    for (const snapshot of previous.snapshots) {
      const current = prior.get(snapshot.library.id);
      if (!current || current.library.syncedAt < snapshot.library.syncedAt) prior.set(snapshot.library.id, snapshot);
    }
  } catch (error) {
    console.warn(`Using checked-in fallback state (${error.message})`);
  }
}

const selected = typeof args.source === "string" ? sources.filter(source => source.id === args.source) : sources;
if (!selected.length) throw new Error("Unknown source");
const results = [];
const pending = [...selected];
await Promise.all(Array.from({ length: Math.min(5, pending.length) }, async () => {
  while (pending.length) {
    const source = pending.shift();
    const old = prior.get(source.id);
    try {
      const snapshot = await syncSource(source, now);
      if (old && snapshot.rows.length < old.rows.length * 0.7 && !args["allow-shrink"]) {
        throw new Error(`Inventory shrank from ${old.rows.length} to ${snapshot.rows.length}`);
      }
      prior.set(source.id, snapshot);
      results.push({ id: source.id, status: "ok", count: snapshot.rows.length });
      console.log(`${source.id}: ${snapshot.rows.length} components`);
    } catch (error) {
      results.push({ id: source.id, status: old ? "stale" : "unavailable", count: old?.rows.length ?? 0 });
      console.warn(`::warning title=Upstream ${source.id}::${error.message}`);
    }
  }
}));
if (!results.some(result => result.status === "ok")) throw new Error("No upstream succeeded. Keeping previously published data.");

for (const source of sources) {
  if (!prior.has(source.id)) continue;
  const snapshot = prior.get(source.id);
  const payload = gzipSync(Buffer.from(JSON.stringify(snapshot))).toString("base64");
  const name = `${source.id}.json.gz.b64`;
  const temporary = `.sync-${createHash("sha1").update(name).digest("hex")}-${process.pid}`;
  await writeFile(new URL(temporary, root), `${payload}\n`);
  await rename(new URL(temporary, root), new URL(name, root));
}
await writeFile(new URL("../data/sync-report.json", import.meta.url), `${JSON.stringify({ syncedAt: now, sources: results.sort((a,b) => a.id.localeCompare(b.id)) }, null, 2)}\n`);
if (args.strict && results.some(result => result.status !== "ok")) process.exitCode = 1;
