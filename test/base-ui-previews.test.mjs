import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import bundled from "../dist/base-ui-demos.mjs";
import { example } from "../dist/examples.mjs";

test("Base UI entries point to their own bundled primitive, not a similarly named shadcn demo",async()=>{
  const read = (path) => readFile(new URL(path, import.meta.url));
  const catalogue=JSON.parse(await read("../dist/data/catalogue.json"));
  const baseRows=catalogue.components.filter(row=>row.library==="base-ui");
  const rows = new Map(baseRows.map(row=>[row.id,row]));
  assert.ok(Object.keys(bundled).length>=30);
  for(const [id,file] of Object.entries(bundled)){
    const row=rows.get(id);
    assert.ok(row,id);
    assert.equal(id,"base-ui/"+file);
    assert.ok(example(row).includes("/demos/base-ui/"+file+".mjs"),id);
    assert.ok((await read("../dist/demos/base-ui/"+file+".mjs")).length>0,id);
  }
  assert.match(String(await read("../dist/demos/base-ui/LICENSE.txt")),/MIT License/);
});
