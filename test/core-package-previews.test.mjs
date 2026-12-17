import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {example} from "../dist/examples.mjs";
test("every pinned Headless UI and Radix Themes fixture corresponds to an indexed implementation",async()=>{
  const catalogue=JSON.parse(await readFile(new URL("../dist/data/catalogue.json",import.meta.url),"utf8"));
  for(const [library,minimum] of [["headless-ui",15],["radix-themes",56]]){
    const rows=catalogue.components.filter(c=>c.library===library&&example(c));
    assert.ok(rows.length>=minimum,library);
    for(const row of rows){
      assert.match(example(row),new RegExp("/core/"+library+"-"+row.name+"\\.mjs"));
      const code=await readFile(new URL("../dist/demos/core/"+library+"-"+row.name+".mjs",import.meta.url));
      assert.ok(code.length>50,row.id);
    }
  }
});
