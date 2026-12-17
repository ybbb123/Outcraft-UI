import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";

test("only the first two vetted previews boot before catalogue hydration", async () => {
  const html=await readFile(new URL("../dist/index.html",import.meta.url),"utf8");
  const embedded=[...html.matchAll(/data-entry="([^"]+)" data-entry-doc="([^"]+)"/g)];
  assert.deepEqual(embedded.map(([,id])=>id),["magic-ui/animated-beam","daisy-ui/timeline"]);
  assert.ok(embedded.every(([,id,src])=>src.includes("demos/")&&!src.includes("file:")), "use relative deploy-local demo assets");
  assert.match(html,/setAttribute\("sandbox", "allow-scripts"\)/);
  assert.match(html,/event\.origin !== "null"/);
});
