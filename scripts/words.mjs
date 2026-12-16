import { createReadStream } from "node:fs";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { createGunzip, gunzipSync, gzipSync } from "node:zlib";
import { tokens } from "../lib/search.mjs";

const input = process.argv[2];
if (!input) throw new Error("Pass the path to GloVe 6B 50d .txt or .gz");
const dir = new URL("../data/snapshots/", import.meta.url);
const preferred = new Set();
for (const file of await readdir(dir)) {
  if (!file.endsWith(".json.gz.b64")) continue;
  const snapshot = JSON.parse(gunzipSync(Buffer.from(await readFile(new URL(file, dir), "utf8"), "base64")));
  for (const row of snapshot.rows) for (const word of tokens(`${row.title} ${row.name} ${row.terms} ${row.description}`)) preferred.add(word);
}
const queryTerms = "keyboarding accessible accessibility focus search crop picture numeric keypad verify navigation website checkout buying shopping basket bidirectional toast notification hover transform interactive effects background hero typography cards text motion responsive grid upload file attachment alert warn destructive pressing press choosing choose picker pick preview contrast organize organization dismiss focus dynamic schedules booking appointment flick rotation depth transparency animated animation looping shine magic glow aurora gradient spotlight rainbow click visual visualizing visualization chart dashboard performance progress placeholder loading empty display sorting photos slideshow flipping node hierarchical scrolling drag swipe command shortcut wizard sign login authentication copy lock action control menu keywords exact ordering resizing panel tabs subscription tier plans compact dark mode".split(" ");
for (const word of queryTerms) preferred.add(word);
const inputStream = createReadStream(input);
const lineReader = createInterface({ input: input.endsWith(".gz") ? inputStream.pipe(createGunzip()) : inputStream, crlfDelay: Infinity });
const words = [];
const packed = [];
let common = 0;
for await (const line of lineReader) {
  if (!/^[a-z][a-z0-9]+ /.test(line)) continue;
  const split = line.indexOf(" ");
  const word = line.slice(0, split);
  if (common >= 2500 && !preferred.has(word)) continue;
  common += 1;
  const vector = line.slice(split + 1).trim().split(/\s+/).map(Number);
  if (vector.length !== 50 || vector.some(value => !Number.isFinite(value))) continue;
  words.push(word);
  const norm = Math.hypot(...vector) || 1;
  for (const value of vector) packed.push(128 + Math.round(value / norm * 120));
}
if (words.length < 2000) throw new Error("Unexpectedly small vocabulary");
const encoded = JSON.stringify({ model: "Stanford GloVe 6B 50d", dimensions: 50, words, vectors: Buffer.from(packed).toString("base64") });
await writeFile(new URL("../data/words.json.gz.b64", import.meta.url), `${gzipSync(Buffer.from(encoded)).toString("base64")}\n`);
console.log(`Packed ${words.length} word vectors.`);
