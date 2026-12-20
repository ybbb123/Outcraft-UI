import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { previewModulePreloads } from "../scripts/preview-module-preloads.mjs";

test("preview preloads are recurring static transitive imports, not direct, dynamic or external", () => {
  const chunk = (fileName, imports, isEntry = false) => ({type:"chunk",fileName,imports,isEntry,dynamicImports:["chunk-lazy.mjs"]});
  const assets = [
    chunk("a.mjs",["chunk-ab.mjs","https://elsewhere.test/x.mjs"],true),
    chunk("b.mjs",["chunk-ab.mjs"],true),
    chunk("c.mjs",["chunk-leaf.mjs"],true),
    chunk("chunk-ab.mjs",["chunk-leaf.mjs","chunk-missing.mjs"]),
    chunk("chunk-leaf.mjs",["chunk-ab.mjs"]),
    chunk("chunk-lazy.mjs",[]),
  ];
  assert.deepEqual(previewModulePreloads(Object.fromEntries(assets.map(a=>[a.fileName,a]))),{
    files:["chunk-leaf.mjs"],hints:{a:1,b:1},
  });
});

test("built Vue preload hints select only bundled modules", async () => {
  const out = new URL("../dist/",import.meta.url);
  const {default: entries, preloads} = await import(new URL("shadcn-vue-demos.mjs",out));
  assert.ok(preloads.files.length > 0 && preloads.files.length <= 10);
  const available = new Set(Object.values(entries));
  for(const [entry,mask] of Object.entries(preloads.hints)){
    assert.ok(available.has(entry),entry);
    assert.ok(Number.isInteger(mask) && mask > 0 && mask < 1 << preloads.files.length,entry);
  }
  for(const file of preloads.files){
    assert.match(file,/^chunk-[A-Za-z0-9_-]+\.mjs$/);
    assert.ok((await readFile(new URL("demos/shadcn-vue/"+file,out))).length > 0,file);
  }
});
