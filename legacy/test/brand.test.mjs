import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PAGES_URL, RAW_URL } from "../lib/registry.mjs";

const read = name => readFile(new URL("../" + name,import.meta.url));
const assets = {
  "site/favicon.svg": "c32fe7ab8cae",
  "site/favicon.png": "3404354d61f7",
  "site/favicon.ico": "55b03f1982da",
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
  assert.doesNotMatch((await read("site/favicon.svg")).toString(), /<rect\b/, "browser icon retains a transparent background");
  const png = await read("site/favicon.png");
  assert.equal(png[25], 3, "the approved fallback PNG is indexed");
  const transparency = png.indexOf("tRNS");
  assert.ok(transparency > 29, "the fallback PNG includes palette transparency");
  const alphaCount = png.readUInt32BE(transparency - 4);
  assert.ok(png.subarray(transparency + 4, transparency + 4 + alphaCount).includes(0), "the fallback palette includes fully transparent pixels");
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

test("the live chrome uses the six approved colors and accessible action pairs", async () => {
  const css = (await read("dist/styles.css")).toString();
  const palette = {ink:"101010", paper:"FFFFFF", graphite:"242424", stone:"666666", mist:"F5F5F5", cobalt:"315BFF"};
  for (const [role, hex] of Object.entries(palette))
    assert.match(css, new RegExp(`--outcraft-${role}:\\s*#${hex}\\s*;`, "i"));
  const luminance = hex => hex.match(/../g)
    .map(value => Number.parseInt(value,16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((sum, value, i) => sum + value * [.2126,.7152,.0722][i], 0);
  for (const [shade, backdrop] of [
    ["cobalt","paper"], ["cobalt","mist"], ["stone","paper"], ["stone","mist"],
  ]) {
    const values = [shade, backdrop].map(role => luminance(palette[role])).sort((a,b) => a-b);
    assert.ok((values[1] + .05) / (values[0] + .05) >= 4.5, `${shade} on ${backdrop}`);
  }
});

test("the header crops the approved mark without changing its artwork", async () => {
  const original = (await read("site/brand/logo.svg")).toString();
  const crop = (await read("dist/brand/logo-header.svg")).toString();
  const body = svg => svg.slice(svg.indexOf(">") + 1);
  assert.equal(body(crop), body(original));
  const html = (await read("dist/index.html")).toString();
  assert.match(html, /class="brand-wordmark" src="brand\/logo-header-lockup\.svg"/);
  const lockup = (await read("dist/brand/logo-header-lockup.svg")).toString();
  const paths = svg => [...svg.matchAll(/<path[^>]*\/>/g)].map(match => match[0]);
  const approvedPaths = paths(original);
  const lockupPaths = paths(lockup);
  assert.deepEqual(lockupPaths.slice(0, approvedPaths.length), approvedPaths);
  assert.equal(lockupPaths.length, approvedPaths.length + 2, "append only the two lowercase suffix outlines");
  assert.deepEqual([...new Set(lockup.match(/#[a-f0-9]{6}/gi))], ["#101010"]);
  assert.match(lockup, /Inter Display ExtraBold 800/);
  assert.match((await read("dist/brand/inter-ofl.txt")).toString(), /SIL OPEN FONT LICENSE/);
  assert.match(html, /aria-label="Star Outcraft UI on GitHub"[\s\S]{0,230}<svg[^>]*width="20" height="20"[^>]*aria-hidden="true"/);
  assert.match((await read("dist/brand/github-octicons-license.txt")).toString(), /MIT License/);
});
