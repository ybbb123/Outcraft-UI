import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import posters from "../site/preview-posters.mjs";
import canvas from "../site/canvas-posters.mjs";
import authored from "../site/thumbnail-manifest.mjs";

test("poster atlas entries are exact hosted IDs with local bounded WebP pages", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const {components} = JSON.parse(await readFile(new URL("data/gallery.json",dist),"utf8"));
  const ids = new Set(components.map(c=>c.id));
  assert.deepEqual(components.filter(({id}) => !authored[id] && !posters[id]).map(({id}) => id), [], "every hosted preview needs real scroll artwork");
  const checked = new Set();
  for(const [id,[file,x,y,w,h]] of Object.entries(posters)){
    assert.ok(ids.has(id),id);
    assert.match(file,/^[a-z0-9-]+-[a-f0-9]{10}\.webp$/);
    assert.ok(x>=0&&y>=0&&x+288<=w&&y+162<=h,id);
    if(checked.has(file))continue;
    checked.add(file);
    const bytes=await readFile(new URL("posters/"+file,dist));
    assert.equal(bytes.toString("ascii",0,4),"RIFF",file);
    assert.equal(bytes.toString("ascii",8,12),"WEBP",file);
    assert.ok(bytes.length<=50_000,file);
  }
  assert.ok(checked.size>=10,"keep authentic artwork available beyond the first screen");
});

test("reframed authored stills keep exact hosted identities and bounded image sheets", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const {components} = JSON.parse(await readFile(new URL("data/gallery.json",dist),"utf8"));
  const {isNativePreview} = await import("../dist/native-preview.mjs");
  const byId = new Map(components.map(row => [row.id, row]));
  assert.ok(Object.keys(canvas).length >= 40);
  assert.ok(canvas["magic-ui/retro-grid"]);
  assert.equal(canvas["magic-ui/animated-beam"], undefined);
  assert.equal(canvas["daisy-ui/timeline"], undefined);
  for (const [id, [file, x, y, w, h]] of Object.entries(canvas)) {
    assert.ok(authored[id] && byId.has(id) && !isNativePreview(byId.get(id)), id);
    assert.match(file, /^canvas-[a-f0-9]{10}\.webp$/);
    assert.ok(x % 288 === 0 && y % 162 === 0 && x + 288 <= w && y + 162 <= h, id);
    const bytes = await readFile(new URL("posters/" + file, dist));
    assert.equal(bytes.subarray(8, 12).toString(), "WEBP");
    assert.ok(bytes.byteLength < 50_000, id);
  }
  const html = await readFile(new URL("index.html",dist),"utf8");
  assert.match(html, /canvas-still[^>]+retro-grid-canvas\.webp/);
});

test("desktop sidebar lead posters preserve full-size, clipped 512×288 fixture pixels", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const { default: sharp } = await import("../dist/category-poster-manifest.mjs");
  const { components } = JSON.parse(await readFile(new URL("data/gallery.json", dist)));
  const live = new Set(components.map(row => row.id));
  assert.ok(Object.keys(sharp).length >= 45);
  const checked = new Set();
  for (const [id, [file, x, y, width, height, tileWidth, tileHeight]] of Object.entries(sharp)) {
    assert.ok(live.has(id), id);
    assert.match(file, /^category-[a-f0-9]{10}\.webp$/);
    assert.deepEqual([tileWidth, tileHeight], [512, 288], id);
    assert.ok(x >= 0 && y >= 0 && x + tileWidth <= width && y + tileHeight <= height, id);
    if (checked.has(file)) continue;
    checked.add(file);
    const bytes = await readFile(new URL("posters/" + file, dist));
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP", file);
    assert.ok(bytes.length <= 50_000, file);
  }
  assert.ok(checked.size <= 15, "Keep the retained category lead sheets bounded");
});
