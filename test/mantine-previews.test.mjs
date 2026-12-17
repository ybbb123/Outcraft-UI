import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";

test("Mantine extensions render exact local package fixtures with matching notice files", async () => {
  const dist = new URL("../dist/",import.meta.url);
  const {components} = JSON.parse(await readFile(new URL("data/catalogue.json",dist),"utf8"));
  const {example} = await import(new URL("examples.mjs",dist));
  const {default: demos} = await import(new URL("pinned-demos.mjs",dist));
  for (const [kind,count,peer] of [["dates",20,"dayjs"],["charts",22,"recharts"]]) {
    const rows = components.filter(row => row.library === "mantine" && row.install?.package === "@mantine/"+kind && row.name !== "getting-started");
    assert.equal(rows.length,count);
    for (const row of rows) {
      assert.equal(row.install.version,"9.9.1",row.id);
      const html = example(row);
      assert.ok(html?.includes("/pinned/"+demos[row.id].js),row.id);
      assert.match(html,new RegExp("/pinned/mantine/styles/"+kind+"-[a-f0-9]{16}\\.css"),row.id);
      assert.ok(!html.includes("<iframe"),row.id);
      const entry = await readFile(new URL("demos/pinned/"+demos[row.id].js,dist),"utf8");
      assert.ok(entry.includes("(" + JSON.stringify(row.name) + ");"),row.id);
      assert.match(html,/rel="modulepreload" href="[^"]*\/mantine\/runtime-cache\/shared-[A-Z0-9]+\.mjs"/);
    }
    const notice = await readFile(new URL("demos/pinned/mantine/component-fixtures-NOTICE.txt",dist),"utf8");
    assert.ok(notice.includes("@mantine/"+kind+"@9.9.1"));
    assert.ok(notice.includes(peer+"@"));
    if (kind === "charts") {
      assert.ok(notice.includes("victory-vendor@"));
      assert.ok(notice.includes("d3-scale"));
    }
  }
  const docs = components.find(row => row.id === "mantine/getting-started");
  assert.ok(docs);
  assert.ok(!example(docs));
});
