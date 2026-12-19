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
  const rows = new Map(full.rows.map(row=>[row[0],row]));
  const originals = new Map(catalogue.components.filter(row=>row.authorship==="first-party-original").map(row=>[row.id,row]));
  let linked=0;
  for(const [id,,,,live,url,alternative] of full.rows){
    assert.ok(!live||url===null,id);
    assert.ok(!url||url.startsWith("https://"),id);
    if(alternative){
      linked++;
      const [originalId,originalTitle]=alternative;
      assert.ok(!live&&rows.get(originalId)?.[4],id);
      assert.ok(originals.get(originalId)?.alternativesFor.includes(id),id);
      assert.equal(originalTitle,originals.get(originalId)?.title,id);
    }
  }
  assert.equal(linked,coverage.playableViaAlternative);
  assert.equal(coverage.playableListings,coverage.hosted+linked);
  assert.equal(coverage.noHostedOrAlternative,coverage.indexed-coverage.playableListings);
  assert.deepEqual(rows.get("react-bits/depth-carousel")[6],["ybc-originals/specimen-shelf","Specimen Shelf"]);
  assert.equal(rows.get("material-ui/init-color-scheme-script")[4],true);
  assert.equal(rows.get("react-bits/fluid-glass")[6],null);
});
