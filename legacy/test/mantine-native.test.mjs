import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";

test("Mantine native capabilities resolve only for the two exact reviewed entries and stay off the iframe path", async () => {
  const dist = new URL("../dist/",import.meta.url);
  const read = name => readFile(new URL(name,dist),"utf8");
  const {example,hasLocalPreview} = await import(new URL("examples.mjs",dist));
  const {isMantineCapabilityPreview,isNativePreview,createNativePreview} = await import(new URL("native-preview.mjs",dist));
  const expected = ["mantine/copy-button","mantine/download-trigger"];
  for (const catalogue of ["data/gallery-entry.json","data/gallery.json","data/catalogue.json"]) {
    const {components} = JSON.parse(await read(catalogue));
    const actual = components.filter(isMantineCapabilityPreview).sort((a,b)=>a.id.localeCompare(b.id));
    assert.deepEqual(actual.map(row=>row.id),expected);
    for (const row of actual) {
      assert.ok(isNativePreview(row));
      assert.ok(hasLocalPreview(row));
      assert.equal(example(row),null);
      assert.equal(isNativePreview({...row,library:"shoelace"}),false);
      assert.equal(isNativePreview({...row,install:{...row.install,version:"10.0.0"}}),false);
      assert.equal(isNativePreview({...row,license:{id:"custom"}}),false);
      assert.equal(createNativePreview({...row,name:"some-other-name"}),null);
    }
  }
  const app = await read("app.mjs");
  assert.match(app,/setAttribute\("sandbox", "allow-scripts"\)/);
  assert.doesNotMatch(app,/allow-same-origin|allow-downloads|clipboard-write/);
  const host = await read("native-preview.mjs");
  assert.doesNotMatch(host,/(readText|postMessage|addEventListener\("message")/);
  assert.match(host,/import\("\.\/demos\/pinned\/mantine\/native-capabilities\.mjs"\)/);
  const source = await readFile(new URL("../data/preview-sources/mantine/native-capabilities.tsx",import.meta.url),"utf8");
  assert.match(source,/event\.nativeEvent\.isTrusted/);
  assert.match(source,/navigator\.userActivation/);
  assert.doesNotMatch(source,/(readText|postMessage|window\.location|URLSearchParams|document\.querySelector)/);
  const notice = await read("demos/pinned/mantine/native-capabilities-NOTICE.txt");
  assert.ok(notice.includes("@mantine/core@9.9.1"));
  assert.ok(notice.includes("@mantine/hooks@9.9.1"));
});
