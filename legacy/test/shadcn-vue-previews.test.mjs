import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import fixtures from "../dist/shadcn-vue-demos.mjs";
import { example } from "../dist/examples.mjs";

test("New York v4 Vue previews bundle exact local components without publisher frames",async()=>{
 const read=path=>readFile(new URL(path,import.meta.url));
 const data=JSON.parse(await read("../dist/data/catalogue.json"));
 const rows=new Map(data.components.filter(row=>row.library==="shadcn-vue").map(row=>[row.id,row]));
 for(const name of ["command","resizable","carousel"])assert.equal(fixtures["shadcn-vue/"+name],name);
 assert.ok(Object.keys(fixtures).length>=30);
 for(const [id,name] of Object.entries(fixtures)){
   const row=rows.get(id);
   assert.ok(row,id);
   const markup=example(row);
   assert.ok(markup?.includes("/demos/shadcn-vue/"+name+".mjs"),id);
   assert.doesNotMatch(markup,/<iframe\b/);
   assert.ok((await read("../dist/demos/shadcn-vue/"+name+".mjs")).length>0);
 }
 assert.match(String(await read("../dist/demos/shadcn-vue/LICENSE.txt")),/MIT License/);
});
