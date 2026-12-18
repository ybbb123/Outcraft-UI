import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { test } from "node:test";
import sharp from "../dist/sharp-poster-manifest.mjs";
import retina from "../dist/retina-poster-manifest.mjs";
import assets from "../dist/preview-assets.mjs";

test("preview packets are built as validated immutable images, not browser data payloads", async () => {
  assert.ok(Object.keys(sharp).length >= 850);
  assert.ok(Object.keys(retina).length >= 135);
  const cover = new Set([...Object.keys(sharp), ...Object.keys(retina)]);
  const { components } = JSON.parse(await readFile(new URL("../dist/data/gallery.json", import.meta.url)));
  const hosted = new Set(components.map(row => row.id));
  assert.ok([...cover].every(id => hosted.has(id)));
  const assets = new Map([...Object.values(sharp), ...Object.values(retina)].map(x => [x[0],x]));
  await Promise.all([...assets].map(async ([file,spec]) => {
    if (!file.startsWith("fixture-")) return;
    const raw = await readFile(new URL("../dist/posters/" + file, import.meta.url));
    assert.equal(file, "fixture-" + createHash("sha256").update(raw).digest("hex").slice(0,16) + ".webp");
    assert.deepEqual(spec.slice(1,3), [0,0]);
    assert.ok(raw.length <= 24_000);
  }));
});
test("sandbox runtime hints match an existing local bundle graph and are capped", async () => {
  const [entries,hints] = assets;
  assert.ok(Object.keys(entries).length > 50);
  await Promise.all([...new Set(hints.flat())].map(async path => {
    assert.match(path,/^(?:[\w.-]+\/)*chunk-[\w-]+\.mjs$/);
    assert.ok((await stat(new URL("../dist/demos/" + path,import.meta.url))).size >= 4096);
  }));
  assert.ok(hints.every(group => group.length <= 4));
});
test("the gallery shell uses its compiled entry and exposes labeled overflow controls", async () => {
  const html = await readFile(new URL("../dist/index.html",import.meta.url),"utf8");
  const file = html.match(/<script type="module" src="(outcraft-app-[0-9a-f]{12}\.mjs)"/)?.[1];
  assert.ok(file);
  const app = await readFile(new URL("../dist/" + file,import.meta.url));
  assert.equal(file, "outcraft-app-" + createHash("sha256").update(app).digest("hex").slice(0,12) + ".mjs");
  assert.match(html,/aria-label="Scroll categories right" aria-controls="browse-navigation"/);
  assert.match(html,/aria-label="Scroll categories left" aria-controls="browse-navigation"/);
});
