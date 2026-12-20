import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";
import test from "node:test";

const dist = new URL("../dist/", import.meta.url);
const read = (file) => readFile(new URL(file, dist), "utf8");

test("first-view payload includes only hosted examples; full catalogue is preserved", async () => {
  const { hasLocalPreview } = await import("../dist/examples.mjs");
  const fullSource = await read("data/catalogue.json");
  const entrySource = await read("data/gallery-entry.json");
  const gallery = JSON.parse(await read("data/gallery.json"));
  const full = JSON.parse(fullSource);
  const transport = JSON.parse(entrySource);
  const { unpackGalleryEntry } = await import("../dist/lib/search.mjs");
  const entry = unpackGalleryEntry(transport);
  assert.ok(transport.dependencySets.length < entry.components.length / 3);
  assert.equal(unpackGalleryEntry(entry),entry,"already-expanded data remains compatible");
  assert.equal(entry.indexedCount, full.components.length);
  assert.equal(entry.wordfile, full.wordfile);
  assert.deepEqual(gallery.components, full.components.filter(hasLocalPreview));
  assert.deepEqual(entry.components.map(row=>row.id),gallery.components.map(row=>row.id));
  const byId=new Map(gallery.components.map(row=>[row.id,row]));
  for (const row of entry.components) {
    const fullRow=byId.get(row.id);
    assert.equal(row.source.url,fullRow.source.url);
    assert.equal(row.install.command,fullRow.install.command);
    assert.equal(row.preview.variant,fullRow.preview.variant);
    for (const field of ["dependencies","devDependencies","registryDependencies"])
      assert.deepEqual(row[field] ?? [],fullRow[field] ?? [],row.id+" "+field);
    assert.equal(hasLocalPreview(row),true,row.id);
  }
  assert.ok(gzipSync(entrySource).length < gzipSync(fullSource).length / 3);
  const html = await read("index.html");
  assert.match(html, /rel="canonical" href="https:\/\/ybc-ui-components\.vercel\.app\//);
  assert.match(html, /href="data\/gallery-browse\.json" as="fetch"/);
  assert.doesNotMatch(html, /href="data\/catalogue\.json" as="fetch"/);
  const { browseIds } = await import("../dist/browse-order.mjs");
  assert.deepEqual([...html.matchAll(/data-entry="([^"]+)"/g)].map(match => match[1]), browseIds.slice(0, 4));
});

test("preview coverage assigns every exact ID once without counting index-only variants", async () => {
  const dir = new URL("../dist/data/", import.meta.url);
  const read = async name => JSON.parse(await readFile(new URL(name + ".json", dir), "utf8"));
  const [report, gallery, catalogue] = await Promise.all(["preview-coverage", "gallery", "catalogue"].map(read));
  const hosted = new Set(gallery.components.map(({id}) => id));
  const missing = report.libraries.flatMap(lib => lib.missing);
  assert.equal(report.indexed, catalogue.components.length);
  assert.equal(report.hosted, hosted.size);
  assert.equal(report.unhosted, missing.length);
  assert.deepEqual(new Set(Object.values(report.missingByReason).flat()), new Set(missing));
  assert.deepEqual(new Set(missing), new Set(catalogue.components.filter(({id}) => !hosted.has(id)).map(({id}) => id)));
  for (const lib of report.libraries) assert.equal(lib.indexed, lib.hosted + lib.missing.length, lib.id);
});

test("the first visible Beam is animated without component JS and honours reduced motion", async () => {
  const html = await read("index.html");
  assert.match(html, /prefers-reduced-motion: no-preference[^>]+beam-entry-phone\.svg/);
  assert.match(html, /prefers-reduced-motion: no-preference[^>]+beam-entry-desktop\.svg/);
  assert.match(html, /src="thumbnails\/magic-ui--animated-beam\.webp"/);
  assert.match(html, /timeline-stable-narrow\.webp/);
  assert.match(html, /timeline-stable-wide\.webp/);
  for (const device of ["phone", "desktop"]) {
    const art = await read("thumbnails/beam-entry-" + device + ".svg");
    assert.equal([...art.matchAll(/<animate attributeName="[xy][12]"/g)].length, 12);
    assert.doesNotMatch(art, /<script\b|<image\b/i);
    assert.ok(gzipSync(art).length < 10_000);
  }
});

test("the eager Timeline gets its exact built stylesheet after first-look asset discovery", async () => {
  const html = await read("index.html");
  const css = await read("demos/timeline.css");
  const template = `<template id="entry-timeline-style"><style>${css}</style></template>`;
  assert.ok(html.indexOf(template) > html.lastIndexOf('class="first-look"'), "posters come before the inert CSS");
  assert.match(html, /card\.dataset\.entry === "daisy-ui\/timeline" && stylesheet/);
  assert.match(html, /frame\.setAttribute\("sandbox", "allow-scripts"\)/);
  const gallery = JSON.parse(await read("data/gallery.json"));
  const row = gallery.components.find(item => item.id === "daisy-ui/timeline");
  const { example } = await import("../dist/examples.mjs");
  assert.match(example(row), /<link[^>]+href="[^"]*\/timeline\.css"/);
});
