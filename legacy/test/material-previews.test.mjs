import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import assets from "../dist/material-demos.mjs";
import { example } from "../dist/examples.mjs";
test("Material UI previews are exact indexed local assets with MIT attribution",async()=>{
  const src = new URL("../dist/",import.meta.url);
  const read = path => readFile(new URL(path,src),"utf8");
  const { components }=JSON.parse(await read("data/catalogue.json"));
  assert.ok(Object.keys(assets).length >= 53);
  const notice=await read("demos/pinned/material-ui/LICENSE.txt");
  assert.match(notice,/MIT License|Permission is hereby granted/i);
  for(const [id,a] of Object.entries(assets)){
    const matches=components.filter(row=>row.id===id);
    assert.equal(matches.length,1,id);
    assert.equal(matches[0].install.version,"9.6.0");
    assert.doesNotMatch(example(matches[0]),/https?:|<iframe/);
    for(const path of [a.js,...a.css])assert.ok((await read("demos/pinned/"+path)).length>10,path);
  }
});
