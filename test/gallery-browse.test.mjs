import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { createSearch, unpackGalleryBrowse, unpackGalleryEntry } from "../dist/lib/search.mjs";
import { example, hasLocalPreview } from "../dist/examples.mjs";
import { isNativePreview } from "../dist/native-preview.mjs";
import { browseOrder } from "../dist/browse-order.mjs";

const read = (name) => readFile(new URL("../dist/data/" + name, import.meta.url), "utf8");
const source = await read("gallery-entry.json");
const previous = unpackGalleryEntry(JSON.parse(source));
const compact = await read("gallery-browse.json");
const browse = unpackGalleryBrowse(JSON.parse(compact));

test("browse payload excludes all source metadata and round-trips details and exact previews", async () => {
  assert.deepEqual(browse.components.map(row => row.id), previous.components.map(row => row.id));
  assert.deepEqual(browse.originalAlternativeTitles, previous.originalAlternativeTitles);
  assert.ok(gzipSync(compact).length < 0.6 * gzipSync(source).length, "maintain at least a 40% first-fetch reduction");
  const chunks = Object.fromEntries(await Promise.all(Object.entries(browse.detailFiles).map(async ([library, file]) => {
    const raw = await read("gallery-details/" + file);
    const hash = createHash("sha256").update(raw).digest("hex").slice(0, 12);
    assert.equal(file, library + "-" + hash + ".json");
    return [library, JSON.parse(raw)];
  })));
  for (const [i, row] of browse.components.entries()) {
    const full = previous.components[i];
    assert.equal(row.source, undefined, row.id);
    assert.equal(row.install?.command, undefined, row.id);
    assert.equal(row.license.url, undefined, row.id);
    assert.deepEqual({ ...row, ...chunks[row.library][row.id] }, full, row.id);
    assert.equal(hasLocalPreview(row), true, row.id);
    assert.equal(example(row), example(full), row.id);
    assert.equal(isNativePreview(row), isNativePreview(full), row.id);
  }
  assert.equal(Object.values(chunks).reduce((n, chunk) => n + Object.keys(chunk).length, 0), browse.components.length);
});

test("small startup rows preserve lexical, semantic, and filtered gallery rankings", async () => {
  const queries = ["","date picker","animated beam","react bits aurora","keyboard shortcuts quick launcher","select",
    "chart","phone input","skeleton","color picker","dialog","nav","typing effect","API","sidebar","loading",
    "toast","checkout","calendar","registration","progress","file tree","商品","카드","shader","carousel",
    "sticky scroll","input otp","a"];
  const filters = [{}, {library:"mantine"}, {framework:"Vue"}, {category:"Motion"}, {kind:"block",offset:24},
    {group:false,limit:60}, {saved:new Set(["magic-ui/animated-beam","mantine/phone-input"])}, {license:"MIT"}, {browseOrder}];
  const before = createSearch(previous), after = createSearch(browse);
  const view = ({ hits, ...rest }) => ({ ...rest, hits: hits.map(({ row, ...hit }) => ({ ...hit, id: row.id })) });
  for (const semantic of [false, true]) {
    if (semantic) {
      const model = JSON.parse(await read(browse.wordfile));
      before.setModel(model);
      after.setModel(model);
    }
    for (const query of queries) for (const filter of filters) {
      const input = { query, ...filter, semantic };
      assert.deepEqual(view(after.find(input)), view(before.find(input)), JSON.stringify(input));
    }
  }
});
