import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
test("the pinned Base Preview 03 publisher placeholder is indexed but does not earn a live card",async()=>{
  const read=async name=>JSON.parse(await readFile(new URL("../dist/data/"+name+".json",import.meta.url),"utf8"));
  const [full,gallery,coverage]=await Promise.all(["catalogue","gallery","preview-coverage"].map(read));
  const id="shadcn-base/preview-03";
  assert.ok(full.components.some(row=>row.id===id));
  assert.ok(!gallery.components.some(row=>row.id===id));
  assert.deepEqual(coverage.missingByReason.upstreamPlaceholder,[id]);
  assert.ok(!coverage.missingByReason.fixtureNotYetVerified.includes(id));
});
