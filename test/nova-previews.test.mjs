import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import novaDemos from "../dist/nova-demos.mjs";
import { example, previewVariant } from "../dist/examples.mjs";

test("pinned Nova variants have separate catalogue entries and local bundles",async()=>{
  const catalogue = JSON.parse(await readFile(new URL("../dist/data/catalogue.json", import.meta.url)));
  const expected = ["alert","alert-dialog","avatar","card","collapsible","empty","kbd","label","popover","progress","radio-group","skeleton","table","toggle","tooltip"];
  for(const [library, variant] of [["shadcn","radix"],["shadcn-base","base"]]) {
    for(const name of expected){
      const id=library+"/"+name;
      const row=catalogue.components.find(row=>row.id===id);
      assert.ok(row,id);
      assert.equal(novaDemos[id],variant+"-"+name);
      assert.equal(previewVariant(row),variant+"-nova",id);
      assert.ok(example(row).includes("/nova/"+variant+"-"+name+".mjs"),id);
      assert.ok(example(row).includes("style-nova"),id);
      assert.ok((await readFile(new URL("../dist/demos/nova/"+novaDemos[id]+".mjs",import.meta.url))).length>0,id);
    }
  }
});
