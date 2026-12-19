import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { example } from "../dist/examples.mjs";

const unpack = async name => JSON.parse(gunzipSync(Buffer.from(await readFile(new URL("../data/" + name + ".json.gz.b64", import.meta.url),"utf8"),"base64")));
test("reviewed Magic UI expansion has licensed provenance, unmodified copy source, and real local assets", async () => {
  const baseline = await unpack("magic-demos");
  const { revision, license, entries } = await unpack("magic-preview-expansion");
  const catalogue = JSON.parse(await readFile(new URL("../dist/data/catalogue.json", import.meta.url)));
  const byId = new Map(catalogue.components.map(row=>[row.id,row]));
  assert.match(revision,/^[a-f0-9]{40}$/);
  assert.equal(license,"LICENSE.md");
  assert.match(await readFile(new URL("../dist/demos/LICENSE.txt",import.meta.url),"utf8"),/^MIT License/);
  assert.ok(Object.keys(entries).length>=32);
  for (const [name,[component,fixture]] of Object.entries(entries)) {
    assert.ok(!Object.hasOwn(baseline,name),name);
    const row = byId.get("magic-ui/" + name);
    assert.equal(row.library,"magic-ui");
    assert.equal(row.license.id,"MIT");
    assert.match(example(row), new RegExp("/" + name + "\\.mjs"));
    assert.ok((await readFile(new URL("../dist/demos/" + name + ".mjs",import.meta.url))).length > 100);
    assert.deepEqual(JSON.parse(await readFile(new URL("../dist/demos/" + name + ".json",import.meta.url))),component.files);
    const fixtureSource = fixture.files[0].content.replaceAll("http://www.w3.org/2000/svg", "");
    assert.ok(!fixtureSource.includes("http://") && !fixtureSource.includes("https://"),name);
  }
});

test("only Client Tweet Card uses a labeled offline fixture; server Tweet Card remains source-only", async () => {
  const out=new URL("../dist/",import.meta.url);
  const data=JSON.parse(await readFile(new URL("data/catalogue.json",out),"utf8"));
  const coverage=JSON.parse(await readFile(new URL("data/preview-coverage.json",out),"utf8"));
  const magic=coverage.libraries.find(row=>row.id==="magic-ui");
  const client="magic-ui/client-tweet-card", server="magic-ui/tweet-card";
  assert.ok(!magic.missing.includes(client));
  assert.ok(magic.missing.includes(server));
  assert.ok(coverage.missingByReason.externalDataRequired.includes(server));
  assert.match(example(data.components.find(row=>row.id===client)),/client-tweet-card\.mjs/);
  assert.equal(example(data.components.find(row=>row.id===server)),null);
  const fixture=await readFile(new URL("../data/local-demos/magic-tweets/client-fixture.tsx",import.meta.url),"utf8");
  assert.match(fixture,/Fictional fixture/);
  assert.match(fixture,/data:application\/json/);
  assert.doesNotMatch(fixture.replaceAll("http://www.w3.org/2000/svg",""),/https?:\/\//);
  for (const [file,marker] of [["svg-dotted-map",/^MIT License/],["canvas-confetti",/^ISC License/],["react-tweet",/Permission is hereby granted/]]) {
    assert.match(await readFile(new URL("demos/magic-license-notices/"+file+".txt",out),"utf8"),marker);
  }
});

test("Magic Globe serves pinned publisher source and the labeled local photo fallback", async () => {
  const local = new URL("../data/local-demos/", import.meta.url);
  const output = new URL("../dist/demos/", import.meta.url);
  const registry = JSON.parse(await readFile(new URL("magic-globe-registry.json",local),"utf8"));
  assert.equal(registry.name,"globe");
  assert.equal(registry.files[0].path,"registry/magicui/globe.tsx");
  assert.deepEqual(JSON.parse(await readFile(new URL("globe.json",output),"utf8")),registry.files);
  const fixture = await readFile(new URL("magic-globe-fixture.tsx",local),"utf8");
  assert.match(fixture,/mapBaseBrightness: 0/);
  assert.match(fixture,/getImageData/);
  assert.match(fixture,/Static preview · WebGL unavailable/);
  assert.doesNotMatch(fixture,/https?:/);
  const still=await readFile(new URL("media/magic-globe-fallback.webp",output));
  assert.equal(still.subarray(8,12).toString(),"WEBP");
  assert.ok(still.length>2000 && still.length<30000);
  for(const name of ["cobe","phenomenon"]) assert.match(await readFile(new URL(`magic-license-notices/${name}.txt`,output),"utf8"),/MIT License|Permission is hereby granted/i);
});
