import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import assets from "../dist/shadcn-vue-demos.mjs";
import { blockEntries } from "../data/shadcn-vue-demos/block-entries.mjs";
import { example } from "../dist/examples.mjs";

test("exact shadcn-vue blocks stay in their own local, licensed preview lane",async()=>{
 const read=path=>readFile(new URL(path,import.meta.url));
 const data=JSON.parse(await read("../dist/data/catalogue.json"));
 const vue=new Map(data.components.filter(row=>row.library==="shadcn-vue").map(row=>[row.id,row]));
 assert.equal(new Set(blockEntries).size,34);
 for(const name of blockEntries){
   const id="shadcn-vue/"+name, row=vue.get(id);
   assert.ok(row,id);
   assert.equal(assets[id],name,id);
   const markup=example(row);
   assert.ok(markup?.includes("/demos/shadcn-vue/"+name+".mjs"),id);
   assert.doesNotMatch(markup,/<iframe\b/);
   const bundle=await read("../dist/demos/shadcn-vue/"+name+".mjs");
   assert.ok(bundle.length>100,id);
 }
 assert.match(String(await read("../dist/demos/shadcn-vue/LICENSE-dnd-kit.txt")),/MIT License/);
});
