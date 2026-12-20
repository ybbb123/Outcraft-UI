import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import assets from "../dist/motion-primitive-demos.mjs";
test("every indexed Motion Primitives ID has built, locally licensed preview assets", async () => {
  const root=new URL("../", import.meta.url);
  const read=p=>readFile(new URL(p,root),"utf8");
  const {rows}=JSON.parse(gunzipSync(Buffer.from(await read("data/snapshots/motion-primitives.json.gz.b64"),"base64")));
  assert.deepEqual(Object.keys(assets).sort(),rows.map(r=>r.id).sort());
  const folder="dist/demos/pinned/";
  assert.match(await read(folder+"motion-primitives/LICENSE.txt"),/MIT License/);
  assert.match(await read(folder+"motion-primitives/REACT-SPECTRUM-LICENSE.txt"),/Apache License/);
  for(const val of Object.values(assets)) {
    for(const name of [val.js,...val.css]) {
      assert.match(name,/^motion-primitives\/[a-z-]+\.(mjs|css)$/);
      assert.ok((await read(folder+name)).length>10,name);
    }
  }
});
