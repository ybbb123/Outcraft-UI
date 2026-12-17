import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { previews } from "../data/preview-expansion.mjs";
import pinned from "../dist/pinned-demos.mjs";
import { example } from "../dist/examples.mjs";

test("each reviewed expansion is indexed once and uses existing local preview assets", async () => {
  const catalogue = JSON.parse(await readFile(new URL("../dist/data/catalogue.json", import.meta.url), "utf8"));
  for (const item of previews) {
    const id = item.library + "/" + item.name;
    const matches = catalogue.components.filter(row => row.id === id);
    assert.equal(matches.length, 1, id);
    const row = matches[0];
    assert.equal(row.source.revision, item.revision);
    assert.match(row.license.url, new RegExp(item.revision + "/"));
    assert.equal(row.preview.embed, null);
    const markup = example(row);
    assert.match(markup, /<script type="module"/);
    assert.doesNotMatch(markup, /https?:|<iframe/);
    const path = "../dist/demos/pinned/";
    const asset = pinned[id];
    for (const file of [asset.js, ...asset.css, id + "/LICENSE.txt", ...(item.notice ? [id + "/NOTICE.txt"] : [])]) {
      assert.ok((await readFile(new URL(path + file, import.meta.url))).length > 10, file);
    }
  }
  assert.equal(Object.keys(pinned).length, previews.length);
});
