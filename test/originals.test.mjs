import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {originals} from "../site/demos/originals/catalogue.mjs";
import {example} from "../dist/examples.mjs";

test("YBC Originals are separate first-party rows and only load our own assets",async()=>{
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
    assert.equal(row.library,"ybc-originals",row.id);
    assert.ok(Object.hasOwn(originals,row.name),row.id);
    assert.equal(row.license.id,"MIT",row.id);
    const frame=example(row);
    assert.match(frame,new RegExp('data-effect="'+row.name+'"'));
    assert.match(frame,/\/demos\/originals\/effects\.mjs/);
    assert.doesNotMatch(frame,/https?:|<iframe|load publisher/i);
  }
});
