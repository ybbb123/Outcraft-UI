import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";

test("Chakra's native DownloadTrigger is exact, local, and separate from sandboxed demos", async () => {
  const dist = new URL("../dist/",import.meta.url);
  const read = file=>readFile(new URL(file,dist),"utf8");
  const {isChakraDownloadPreview,isNativePreview,createNativePreview} = await import(new URL("native-preview.mjs",dist));
  const {example,hasLocalPreview} = await import(new URL("examples.mjs",dist));
  for (const asset of ["data/catalogue.json","data/gallery.json","data/gallery-entry.json"]) {
    const data = JSON.parse(await read(asset));
    const exact = data.components.filter(isChakraDownloadPreview);
    assert.deepEqual(exact.map(row=>row.id),["chakra/download-trigger"]);
    const row = exact[0];
    assert.equal(row.install.version,"3.38.0");
    assert.equal(row.install.package,"@chakra-ui/react");
    assert.equal(row.license.id,"MIT");
    assert.ok(hasLocalPreview(row));
    assert.equal(example(row),null);
    assert.equal(isNativePreview({...row,install:{...row.install,version:"3.38.1"}}),false);
    assert.equal(createNativePreview({...row,name:"download-different"}),null);
  }
  const notices = await read("demos/pinned/chakra/native-download-NOTICE.txt");
  assert.ok(notices.includes("@chakra-ui/react@3.38.0"));
  assert.ok(notices.includes("@ark-ui/react@5.40.0"));
  assert.ok(notices.includes("@zag-js/file-utils@"));
  const site = await read("native-preview.mjs");
  assert.match(site,/import\("\.\/demos\/pinned\/chakra\/native-download\.mjs"\)/);
  const source = await readFile(new URL("../data/chakra-demos/native-download.tsx",import.meta.url),"utf8");
  assert.match(source,/nativeEvent\.isTrusted/);
  assert.match(source,/event\.preventDefault/);
  assert.match(source,/container: shadow/);
  assert.doesNotMatch(source,/postMessage|URLSearchParams|fetch\(/);
  const app = await read("app.mjs");
  assert.match(app,/setAttribute\("sandbox", "allow-scripts"\)/);
  assert.doesNotMatch(app,/allow-same-origin|allow-downloads|clipboard-write/);
});
