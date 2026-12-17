import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import posters from "../site/preview-posters.mjs";
import authored from "../site/thumbnail-manifest.mjs";

test("poster atlas entries are exact hosted IDs with local bounded WebP pages", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const {components} = JSON.parse(await readFile(new URL("data/gallery.json",dist),"utf8"));
  const ids = new Set(components.map(c=>c.id));
  assert.deepEqual(components.filter(({id}) => !authored[id] && !posters[id]).map(({id}) => id), [], "every hosted preview needs real scroll artwork");
  const checked = new Set();
  for(const [id,[file,x,y,w,h]] of Object.entries(posters)){
    assert.ok(ids.has(id),id);
    assert.match(file,/^[a-z0-9-]+-[a-f0-9]{10}\.webp$/);
    assert.ok(x>=0&&y>=0&&x+288<=w&&y+162<=h,id);
    if(checked.has(file))continue;
    checked.add(file);
    const bytes=await readFile(new URL("posters/"+file,dist));
    assert.equal(bytes.toString("ascii",0,4),"RIFF",file);
    assert.equal(bytes.toString("ascii",8,12),"WEBP",file);
    assert.ok(bytes.length<=50_000,file);
  }
  assert.ok(checked.size>=10,"keep authentic artwork available beyond the first screen");
});
