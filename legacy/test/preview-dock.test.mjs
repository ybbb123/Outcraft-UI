import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
test("first-paint frames are born inside their permanent native-dialog host", async () => {
  const [html, bootstrap, code] = await Promise.all([
    read("dist/index.html"), read("scripts/entry-preview-bootstrap.mjs"), read("site/app.mjs")
  ]);
  assert.match(html, /class="first-look"[^>]*\bdata-entry-doc=[\s\S]+?class="preview-slot"><dialog class="preview-dock">[\s\S]+?class="stage has-preview-still"/);
  assert.match(bootstrap, /card\.querySelector\("\.stage"\)\.append\(frame\)/);
  assert.match(code, /panel\.showModal\(\)/);
  assert.match(code, /const preview = live \? activeDock\?\.stage/);
});
test("docks retain the scripts-only preview sandbox and never reparent the live frame", async () => {
  const [dock, app] = await Promise.all([read("site/preview-dock.mjs"), read("site/app.mjs")]);
  assert.match(app, /view\.setAttribute\("sandbox", "allow-scripts"\)/);
  assert.match(app, /event\.origin === "null" && event\.data === "outcraft-preview-ready"/);
  assert.doesNotMatch(dock, /(?:moveBefore|adoptNode|allow-same-origin|srcdoc)/);
  assert.match(dock, /Math\.min\(w\/width,h\/height\)/);
});
