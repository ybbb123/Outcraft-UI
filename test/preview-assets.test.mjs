import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import thumbnails from "../site/thumbnail-manifest.mjs";

test("gallery stills resolve to built WebP files for real bundled examples", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const catalogue = JSON.parse(await readFile(new URL("data/catalogue.json", dist), "utf8"));
  const { hasLocalPreview } = await import("../dist/examples.mjs");
  assert.ok(Object.keys(thumbnails).length >= 12);
  let bytes = 0;
  for (const [id, name] of Object.entries(thumbnails)) {
    const entry = catalogue.components.find((row) => row.id === id);
    assert.ok(entry && hasLocalPreview(entry), id);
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


test("locally hosted React examples are pinned and tied to exact catalogue implementations", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const { example } = await import("../dist/examples.mjs");
  const { radix } = await import("../dist/demos.mjs");
  const { components } = JSON.parse(await readFile(new URL("data/catalogue.json", dist), "utf8"));
  const rows = new Map(components.map(row => [row.id, row]));
  for (const name of radix) {
    assert.ok(rows.has("shadcn/" + name), name);
    assert.match(example(rows.get("shadcn/" + name)), new RegExp("shadcn-" + name + "\\.mjs"));
    const base = rows.get("shadcn-base/" + name);
    assert.ok(!base || !example(base)?.includes("shadcn-" + name + ".mjs"), name);
    const module = await readFile(new URL("demos/shadcn-" + name + ".mjs", dist));
    assert.ok(module.length > 100, name);
  }
  assert.ok(radix.length >= 11);
  assert.ok(!radix.includes("accordion"), "no New York Accordion is shipped");
  assert.match(example(rows.get("shadcn/accordion")), /nova\/radix-accordion\.mjs/);
  for (const id of ["carousel", "command", "resizable"]) assert.ok(radix.includes(id), id);
  assert.match(await readFile(new URL("demos/shadcn-license.txt", dist), "utf8"), /MIT License/);
});

test("daisyUI preserves the 68 implemented demos and a locally bundled date picker", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const catalogue = JSON.parse(await readFile(new URL("data/catalogue.json", dist), "utf8"));
  const { example } = await import("../dist/examples.mjs");
  const daisyRows = catalogue.components.filter(row => row.library === "daisy-ui");
  assert.ok(daisyRows.filter(row => example(row)).length >= 68);
  for (const name of ["calendar", "filter", "modal", "validator"]) assert.ok(example(daisyRows.find(row => row.name === name)), name);
  assert.match(example(daisyRows.find(row => row.name === "calendar")), /\/demos\/cally\.mjs/);
});

test("Shoelace Copy Button uses the one fixed native fixture, not a privileged sandbox", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const { components } = JSON.parse(await readFile(new URL("data/catalogue.json", dist), "utf8"));
  const { example } = await import("../dist/examples.mjs");
  const { hasLocalPreview } = await import("../dist/examples.mjs");
  const { isCopyButtonPreview, COPY_SAMPLE } = await import("../dist/native-preview.mjs");
  const rows = components.filter(row => row.library === "shoelace");
  const copy = rows.find(row => row.id === "shoelace/copy-button");
  assert.ok(rows.filter(row => example(row)).length >= 57);
  assert.ok(hasLocalPreview(copy));
  assert.equal(example(copy), null);
  assert.deepEqual(components.filter(isCopyButtonPreview).map(row => row.id), ["shoelace/copy-button"]);
  assert.equal(COPY_SAMPLE, "Hello, Shoelace!");
  assert.ok((await readFile(new URL("demos/copy-button.mjs", dist))).length > 1000);
  const app = await readFile(new URL("app.mjs", dist), "utf8");
  assert.match(app, /setAttribute\("sandbox", "allow-scripts"\)/);
  assert.doesNotMatch(app, /allow-same-origin|clipboard-write/);
});
