import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

globalThis.matchMedia ??= () => ({matches:false});
const { needsRetinaPoster } = await import("../site/poster-frame.mjs");
const { default: posters } = await import("../site/retina-poster-manifest.mjs");

test("retina poster selection uses device pixels and canonical contain width", () => {
  assert.equal(needsRetinaPoster(360,220,2,288),true);
  assert.equal(needsRetinaPoster(600,120,2,512),false);
  assert.equal(needsRetinaPoster(360,220,1,288),false);
  assert.equal(needsRetinaPoster(0,220,2,288),false);
});

test("the optional retina tier keeps full genuine DPR2 cells and bounded transfers",async()=>{
  assert.ok(Object.keys(posters).length > 0 && Object.keys(posters).length <= 160);
  let transfer=0;
  for(const [id,[file,...crop]] of Object.entries(posters)){
    assert.match(id,/^[a-z0-9-]+\/[a-z0-9-]+$/);
    assert.match(file,/^(?:retina-[a-f0-9]{12}|fixture-[a-f0-9]{16})\.webp$/);
    assert.deepEqual(crop,[0,0,1024,576,1024,576]);
    const raw=await readFile(new URL("../dist/posters/"+file,import.meta.url));
    assert.equal(raw.subarray(8,12).toString(),"WEBP");
    assert.ok(raw.length<=24000);
    transfer+=raw.length;
  }
  assert.ok(transfer<=1_300_000);
});
