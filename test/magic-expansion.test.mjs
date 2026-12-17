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
