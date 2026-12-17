import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile,readdir} from "node:fs/promises";
import test from "node:test";

test("the sidebar serves one content-addressed sheet with the reviewed tile order",async()=>{
  const dist=new URL("../dist/",import.meta.url);
  const css=await readFile(new URL("styles.css",dist),"utf8");
  const app=await readFile(new URL("app.mjs",dist),"utf8");
  const asset=css.match(/url\("(library-logos\/sheets\/atlas-([a-f0-9]{12})\.webp)"\)/);
  assert.ok(asset);
  const image=await readFile(new URL(asset[1],dist));
  assert.equal(image.toString("ascii",8,12),"WEBP");
  assert.equal(createHash("sha256").update(image).digest("hex").slice(0,12),asset[2]);
  const files=(await readdir(new URL("library-logos/",dist))).filter(f=>f.endsWith(".png")).sort();
  const labels=[...app.match(/const sidebarAtlasLabels = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map(([,name])=>name+".png");
  assert.deepEqual(labels,files);
  assert.match(css,/#libraries \.library-logo-atlas \{[\s\S]*?background-size: 85px 68px/);
});
