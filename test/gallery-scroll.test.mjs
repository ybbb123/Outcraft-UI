import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const dist = new URL("../dist/", import.meta.url);
const read = async path => readFile(new URL(path, dist), "utf8");

test("desktop gallery ships pinned Lenis without its iframe-blocking stylesheet", async () => {
  const [html, app, scroll, vendor, license] = await Promise.all([
    "index.html", "app.mjs", "gallery-scroll.mjs", "vendor/lenis-1.3.31.mjs", "vendor/lenis-LICENSE.txt",
  ].map(read));
  assert.match(app, /prefers-reduced-motion: no-preference/);
  assert.match(app, /import\("\.\/gallery-scroll\.mjs"\)/);
  assert.match(scroll, /import Lenis from "\.\/vendor\/lenis-1\.3\.31\.mjs"/);
  assert.match(scroll, /surface\.addEventListener\("wheel", nativeBurst, \{ passive: true/);
  assert.doesNotMatch(html, /lenis\.(css|js|mjs)/i);
  assert.match(vendor, /1\.3\.31/);
  assert.ok(Buffer.byteLength(vendor) < 24_000);
  assert.match(license, /MIT License/i);
});
