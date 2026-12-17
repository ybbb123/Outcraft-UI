import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import { mantineVariants } from "../scripts/mantine-fixtures.mjs";

test("Mantine core fixture inventory is complete without capability or documentation lookalikes", async () => {
  const dist = new URL("../dist/",import.meta.url);
  const report = JSON.parse(await readFile(new URL("data/preview-coverage.json",dist),"utf8"));
  const {components} = JSON.parse(await readFile(new URL("data/catalogue.json",dist),"utf8"));
  const {example} = await import(new URL("examples.mjs",dist));
  const { default: demos } = await import(new URL("pinned-demos.mjs",dist));
  const core = components.filter(row=>row.library==="mantine" && row.install?.package==="@mantine/core");
  assert.equal(core.length,129);
  assert.equal(core.filter(row=>example(row)).length,127);
  const fixturePath = new URL("../data/preview-sources/mantine/core-extra.tsx",import.meta.url);
  const extra = mantineVariants(await readFile(fixturePath,"utf8"),fixturePath.pathname);
  const bundled = core.filter(row=>extra.has(row.name) && demos[row.id]);
  assert.equal(bundled.length,33);
  for (const row of bundled) {
    assert.equal(row.install.version,"9.9.1",row.id);
    assert.equal(row.license.id,"MIT",row.id);
    const asset = demos[row.id];
    const entry = await readFile(new URL("demos/pinned/"+asset.js,dist),"utf8");
    assert.ok(entry.includes("(" + JSON.stringify(row.name) + ");"),row.id);
    assert.match(asset.css[0],/^mantine\/styles\/core-[a-f0-9]{16}\.css$/);
    assert.match(asset.preload[0],/^mantine\/runtime-cache\/shared-[A-Z0-9]+\.mjs$/);
  }
  for (const id of ["mantine/copy-button","mantine/download-trigger"]) {
    assert.ok(!report.missingByReason.browserCapabilityBlocked.includes(id));
    assert.ok(!example(core.find(row=>row.id===id)));
  }
  assert.ok(report.missingByReason.documentationOnly.includes("mantine/getting-started"));
  assert.equal(report.libraries.find(row=>row.id==="mantine").hosted,171);
  const notice = await readFile(new URL("demos/pinned/mantine/component-fixtures-NOTICE.txt",dist),"utf8");
  const runtime = await readFile(new URL("demos/pinned/mantine/react-runtime-NOTICE.txt",dist),"utf8");
  assert.ok(notice.includes("@mantine/core@9.9.1"));
  assert.ok(runtime.includes("react@"));
});
