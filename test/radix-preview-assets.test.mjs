import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import assets from "../dist/radix-demos.mjs";
import {example} from "../dist/examples.mjs";
test("Radix previews cover all indexed Radix primitives with local assets",async()=>{
 const read=path=>readFile(new URL("../dist/"+path,import.meta.url),"utf8");
 const {components}=JSON.parse(await read("data/catalogue.json"));
 const rows=components.filter(r=>r.library==="radix");
 assert.deepEqual(Object.keys(assets).sort(),rows.map(r=>r.id).sort());
 assert.match(await read("demos/pinned/radix/LICENSE.txt"),/MIT License|Permission is hereby granted/);
 for(const r of rows){
  assert.doesNotMatch(example(r),/https?:|<iframe/);
  for(const path of [assets[r.id].js,...assets[r.id].css]) assert.ok((await read("demos/pinned/"+path)).length>10,path);
 }
});
