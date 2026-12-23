import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createSearch } from "../lib/search.mjs";

const data = name => readFile(new URL("../dist/data/" + name + ".json", import.meta.url),"utf8").then(JSON.parse);

test("the compact gallery includes only approved names for mapped, non-hosted publisher records", async () => {
  const [gallery,entry,coverage,full] = await Promise.all(["gallery","gallery-entry","preview-coverage","catalogue"].map(data));
  const indexed = new Map(full.components.map(row => [row.id,row]));
  const live = new Set(gallery.components.map(row => row.id));
  const expected = new Set(coverage.originalAlternatives.map(({indexedId}) => indexedId));
  assert.deepEqual(new Set(Object.keys(entry.originalAlternativeTitles)),expected);
  for(const [id,pair] of Object.entries(entry.originalAlternativeTitles)){
    const source=indexed.get(id);
    assert.ok(source && !live.has(id),id);
    assert.deepEqual(pair,[source.title, full.libraries.find(lib=>lib.id===source.library).name],id);
  }
  assert.equal(entry.components.length,live.size);
  assert.ok(Object.keys(entry.originalAlternativeTitles).length > 0);
  assert.ok(Buffer.byteLength(JSON.stringify(entry.originalAlternativeTitles)) < 2500);
  assert.equal(full.originalAlternativeTitles,undefined);
});

test("known publisher terms surface explicitly labeled originals without widening filters", async () => {
  const [entry,full] = await Promise.all(["gallery-entry","catalogue"].map(data));
  const search=createSearch(entry);
  for(const query of ["aurora","React Bits Aurora","react-bits/aurora","Aurora Background Aceternity UI"]){
    const hit=search.find({query,semantic:false}).hits.find(hit=>hit.row.id==="outcraft-originals/gradient-tide");
    assert.equal(hit?.tier,"match",query);
    assert.equal(hit?.row.library,"outcraft-originals",query);
    assert.match(hit?.originalAlternative?.id ?? "",/\/aurora(?:-background)?$/,query);
    assert.deepEqual(hit.variants,["outcraft-originals/gradient-tide"],query);
  }
  assert.equal(search.find({query:"react bits aurora",library:"outcraft-originals"}).hits[0]?.row.id,"outcraft-originals/gradient-tide");
  for(const params of [{library:"react-bits"},{library:"magic-ui"},{framework:"Vue"},{license:"Apache-2.0"},{saved:new Set()}])
    assert.ok(!search.find({query:"aurora",...params}).hits.some(hit=>hit.row.id==="outcraft-originals/gradient-tide"));
  assert.ok(!search.find({query:"react bits",limit:60}).hits.some(hit=>hit.originalAlternative));
  assert.ok(!search.find({library:"outcraft-originals",limit:60}).hits.some(hit=>hit.originalAlternative));
  assert.ok(!search.find({query:"gradient tide"}).hits[0]?.originalAlternative);
  const tabs=search.find({query:"tabs",limit:60}).hits;
  const original=tabs.findIndex(hit=>hit.row.id==="outcraft-originals/elastic-rail");
  assert.ok(original>0,"keep the independent alternative visible even in a shared family");
  assert.equal(tabs[original].originalAlternative.id,"aceternity/tabs");
  assert.equal(tabs[0].row.name,"tabs");
  const publisher=createSearch(full).find({query:"aurora",limit:60}).hits;
  assert.ok(publisher.some(hit=>hit.row.id==="react-bits/aurora" || hit.variants.includes("react-bits/aurora")));
  assert.ok(!publisher.some(hit=>hit.originalAlternative),"full catalogue stays a publisher search, not the gallery fallback");
});
