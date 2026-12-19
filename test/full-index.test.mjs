import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = async name => JSON.parse(await readFile(new URL("../dist/data/"+name,import.meta.url),"utf8"));
test("full index exposes all indexed implementations without treating publisher records as hosted",async()=>{
  const [full,catalogue,coverage]=await Promise.all([read("full-index.json"),read("catalogue.json"),read("preview-coverage.json")]);
  assert.equal(full.libraries[0][0],"ybc-originals");
  assert.deepEqual(new Set(full.rows.map(([id])=>id)),new Set(catalogue.components.map(r=>r.id)));
  assert.equal(full.rows.length,coverage.indexed);
  assert.equal(full.rows.filter(row=>row[4]).length,coverage.hosted);
  assert.ok(full.rows.some(([id,,,,live,url])=>id==="react-bits/fluid-glass"&&!live&&url?.startsWith("https://")));
  for(const [id,,,,live,url] of full.rows){
    assert.ok(!live||url===null,id);
    assert.ok(!url||url.startsWith("https://"),id);
  }
});
