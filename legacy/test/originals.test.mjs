import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {originals} from "../site/demos/originals/catalogue.mjs";
import {example} from "../dist/examples.mjs";

test("Outcraft Originals are separate first-party rows and only load our own assets",async()=>{
  const dist=new URL("../dist/",import.meta.url);
  const {components}=JSON.parse(await readFile(new URL("data/gallery.json",dist)));
  const authored=components.filter(row=>row.authorship==="first-party-original");
  const report=JSON.parse(await readFile(new URL("data/preview-coverage.json",dist)));
  assert.ok(authored.length>=8);
  assert.equal(report.originalsHosted,authored.length);
  assert.equal(report.upstreamHosted+report.originalsHosted,report.hosted);
  assert.ok(report.originalAlternatives.length >= 8);
  const exactHosted = new Set(components.map(r=>r.id));
  for(const {indexedId,originalId} of report.originalAlternatives){
    assert.ok(!exactHosted.has(indexedId),indexedId);
    assert.ok(exactHosted.has(originalId),originalId);
  }
  for(const row of authored){
    assert.equal(row.library,"outcraft-originals",row.id);
    assert.ok(Object.hasOwn(originals,row.name),row.id);
    assert.equal(row.license.id,"MIT",row.id);
    const frame=example(row);
    assert.match(frame,new RegExp('data-effect="'+row.name+'"'));
    assert.match(frame,/\/demos\/originals\/effects\.mjs/);
    assert.doesNotMatch(frame,/https?:|<iframe|load publisher/i);
  }
});

test("independent utility alternatives are indexed as our own source, not upstream coverage", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const {components} = JSON.parse(await readFile(new URL("data/gallery.json", dist)));
  const report = JSON.parse(await readFile(new URL("data/preview-coverage.json", dist)));
  const utility = {
    "revision-wipe": ["aceternity/compare", "Data display"],
    "waypoint-story": ["aceternity/carousel", "Navigation"],
    "field-lens": ["aceternity/lens", "Data display"],
  };
  for (const [slug,[indexedId,category]] of Object.entries(utility)) {
    const originalId = "outcraft-originals/" + slug;
    const row = components.find(entry => entry.id === originalId);
    assert.equal(row.authorship, "first-party-original");
    assert.equal(row.category, category);
    assert.match(row.source.raw, /site\/demos\/originals\/controls\.mjs$/);
    assert.equal(row.license.scope, "Outcraft-authored");
    assert.ok(report.originalAlternatives.some(alt => alt.originalId === originalId && alt.indexedId === indexedId));
    assert.ok(!components.some(entry => entry.id === indexedId));
  }
  const fixture = await readFile(new URL("demos/originals/controls.mjs", dist), "utf8");
  assert.doesNotMatch(fixture, /https?:|fetch\(/);
});
