import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PAGES_URL, RAW_URL } from "../lib/registry.mjs";

const read = name => readFile(new URL("../" + name,import.meta.url));
const assets = {
  "site/favicon.svg": "e2ad9547d143",
  "site/favicon.png": "905cb19e9c91",
  "site/apple-touch-icon.png": "7cb2ac161c5b",
  "site/brand/lockup-dark.svg": "f0cd8cd509f1",
  "site/brand/lockup-light.svg": "a2c25a03092c",
  "site/brand/logo.svg": "79dc1d96d26f",
  "site/brand/social.png": "6cb8d925ebdf",
};

test("Outcraft uses the approved brand exports and an uncropped social card", async () => {
  for (const [name,digest] of Object.entries(assets)) {
    assert.equal(createHash("sha256").update(await read(name)).digest("hex").slice(0,12),digest,name);
  }
  const card = await read("site/brand/social-card.png");
  assert.equal(card.readUInt32BE(16),1200);
  assert.equal(card.readUInt32BE(20),630);
  const icon = await read("site/favicon.ico");
  assert.equal(icon.readUInt16LE(2),1);
  assert.equal(icon.readUInt16LE(4),3);
  const html = (await read("dist/index.html")).toString();
  assert.match(html,/<title>Outcraft UI/);
  assert.match(html,/aria-label="Outcraft UI home"/);
  assert.match(html,/Good isn’t good enough\./);
  assert.match(html,/<meta property="og:image" content="https:\/\/ybc-ui-components\.vercel\.app\/brand\/social-card\.png"\s*\/>/);
});

test("the renamed GitHub destinations retain Vercel, the legacy CLI and exact component URLs", async () => {
  assert.equal(PAGES_URL,"https://ybbb123.github.io/Outcraft-UI/");
  assert.equal(RAW_URL,"https://raw.githubusercontent.com/ybbb123/Outcraft-UI/catalogue-data/");
  const config = JSON.parse(await read("package.json"));
  assert.equal(config.bin["outcraft-ui-mcp"],config.bin["ybc-ui-mcp"]);
  const catalogue = JSON.parse(await read("dist/data/catalogue.json"));
  const original = catalogue.components.find(({id}) => id === "ybc-originals/revision-wipe");
  assert.ok(original,"legacy originals IDs must remain exact");
  assert.equal(original.preview.url,"https://ybc-ui-components.vercel.app/?component=ybc-originals%2Frevision-wipe");
  assert.match(original.source.url,/^https:\/\/github\.com\/ybbb123\/Outcraft-UI\//);
  assert.match(original.source.raw,/^https:\/\/raw\.githubusercontent\.com\/ybbb123\/Outcraft-UI\//);
  const code = (await read("site/app.mjs")).toString();
  assert.match(code,/https:\/\/ybc-ui-components\.vercel\.app\/mcp/);
});
