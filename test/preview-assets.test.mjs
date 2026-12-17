import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import thumbnails from "../site/thumbnail-manifest.mjs";

test("gallery stills resolve to built WebP files for real bundled examples", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const catalogue = JSON.parse(await readFile(new URL("data/catalogue.json", dist), "utf8"));
  const { default: react, html } = await import("../dist/demos.mjs");
  assert.ok(Object.keys(thumbnails).length >= 12);
  let bytes = 0;
  for (const [id, name] of Object.entries(thumbnails)) {
    const entry = catalogue.components.find((row) => row.id === id);
    assert.ok(entry && (html[id] || entry.library === "magic-ui" && react.has(entry.name)), id);
    assert.match(name, /^[a-z0-9-]+\.webp$/);
    const data = await readFile(new URL("thumbnails/" + name, dist));
    assert.equal(data.toString("ascii", 0, 4), "RIFF", id);
    assert.equal(data.toString("ascii", 8, 12), "WEBP", id);
    bytes += data.length;
  }
  assert.ok(bytes < 160_000, "keep the checked-in thumbnail batch light");
});

test("first-view demos and font use the compact built assets", async () => {
  const { example } = await import("../dist/examples.mjs");
  const dist = new URL("../dist/", import.meta.url);
  const timeline = example({ id: "daisy-ui/timeline", library: "daisy-ui" });
  assert.match(timeline, /\/demos\/timeline\.css/);
  assert.doesNotMatch(timeline, /\/demos\/daisy\.css/);
  const css = await readFile(new URL("demos/timeline.css", dist), "utf8");
  assert.match(css, /\.timeline-vertical/);
  assert.ok(css.length < 25_000);
  const picker = example({ id: "shoelace/color-picker", library: "shoelace" });
  assert.match(picker, /\/demos\/color-picker\.mjs/);
  assert.doesNotMatch(picker, /shoelace-autoloader/);
  assert.ok((await readFile(new URL("demos/color-picker.mjs", dist))).length > 1000);
  const face = await readFile(new URL("font.css", dist), "utf8");
  assert.match(face, /src:url\(geist\.woff2\)/);
  assert.ok(face.length < 1024);
  assert.equal((await readFile(new URL("geist.woff2", dist))).toString("ascii", 0, 4), "wOF2");
});
