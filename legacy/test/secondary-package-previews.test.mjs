import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import pinned from "../dist/pinned-demos.mjs";
import material from "../dist/material-demos.mjs";

test("secondary publisher fixtures are exact catalog IDs with explicit origins", async () => {
  const dist = new URL("../dist/", import.meta.url);
  const read = path => readFile(new URL(path, dist), "utf8");
  const rows = new Map(JSON.parse(await read("data/catalogue.json")).components.map(row => [row.id,row]));
  for (const id of ["chakra/navigation-menu","chakra/tour","chakra/calendar","chakra/command","chakra/password-input","chakra/prose","chakra/toggle-tip","chakra/rich-text-editor","material-ui/masonry","material-ui/menubar","material-ui/number-field","material-ui/timeline","material-ui/transfer-list"]) {
    assert.ok(rows.has(id), id);
    const fixture = (id.startsWith("chakra/") ? pinned : material)[id];
    assert.ok(fixture && (await read("demos/pinned/"+fixture.js)).length > 400, id);
  }
  for (const id of ["chakra/navigation-menu","chakra/tour"]) assert.equal(rows.get(id).install.method,"source");
  assert.match(rows.get("chakra/password-input").install.command, /snippet add password-input$/);
  assert.match(rows.get("material-ui/number-field").source.url, /NumberField.tsx$/);
  assert.match(rows.get("material-ui/transfer-list").source.access, /composition/);
  assert.match(rows.get("material-ui/masonry").install.command, /@mui\/lab/);
  for (const notice of ["chakra/tiptap-LICENSE.txt","chakra/heroicons-LICENSE.txt","chakra/lucide-icons-LICENSE.txt","chakra/react-icons-LICENSE.txt","material-ui/lab-LICENSE.txt","material-ui/icons-material-LICENSE.txt"]) {
    assert.match(await read("demos/pinned/"+notice), /copyright/i, notice);
  }
});
