import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createSearch, unpackGalleryBrowse } from "../lib/search.mjs";
import { createLoader, currentInstallationPlan, getComponent, installationPlan } from "../lib/registry.mjs";
import { mcpHandler } from "../lib/mcp.mjs";
import { https } from "../scripts/upstream.mjs";

const read = async file => JSON.parse(await readFile(new URL(`../dist/data/${file}`, import.meta.url), "utf8"));
const catalogue = await read("catalogue.json");
const words = await read(catalogue.wordfile);
const registry = createSearch(catalogue, words);

test("all shipped entries have unique stable IDs and valid upstream metadata", () => {
  assert.ok(catalogue.libraries.length >= 14);
  assert.ok(catalogue.components.length >= 1200);
  assert.equal(catalogue.components.length, registry.items.size);
  for (const item of catalogue.components) {
    assert.ok(registry.libraries.has(item.library));
    assert.ok(registry.categories.includes(item.category));
    assert.match(item.id, /^[a-z0-9-]+\/[a-z0-9-]+$/);
    assert.ok(item.install.command || (item.install.method === "copy-demo" && item.install.starter));
    assert.ok(item.source.url.startsWith("https://"));
    assert.ok(item.license.id);
    if (item.docs) assert.ok(item.docs.startsWith("https://"));
    if (item.preview.embed) assert.equal(new URL(item.preview.embed).origin, "https://ui.shadcn.com");
    for (const url of [item.preview.url, item.preview.image]) {
      if (url) assert.doesNotMatch(url, /\/(?:null|undefined)$/);
    }
  }
  assert.equal(https(undefined, "https://test.example"), null);
  assert.equal(https("javascript:alert(1)", "https://test.example"), null);
});

test("hybrid queries find correct families while retaining exact search and filters", () => {
  assert.equal(registry.find({ query: "accordion" }).hits[0].row.family, "accordion");
  assert.equal(registry.find({ query: "keyboard shortcuts quick launcher" }).hits[0].row.family, "command");
  assert.ok(registry.find({ query: "sortable filterable grid rows" }).hits.slice(0, 5).some(hit => hit.row.family === "data-table"));
  assert.ok(registry.find({ query: "brief success notification" }).hits.slice(0, 5).some(hit => hit.row.family === "toast"));
  const unfiltered = registry.find({ query: "modal" });
  assert.ok(unfiltered.hits[0].variants.length > 1);
  const filtered = registry.find({ library: "shadcn-vue", framework: "Vue", license: "MIT", kind: "component" });
  assert.ok(filtered.total > 20);
  assert.ok(filtered.hits.every(({ row }) => row.library === "shadcn-vue"));
  assert.equal(registry.find({ query: "qxzyqzxqkx" }).total, 0);
  const first = registry.find({ limit: 10 });
  const second = registry.find({ limit: 10, offset: first.nextOffset });
  const ids = [...first.hits, ...second.hits].map(hit => hit.row.id);
  assert.equal(new Set(ids).size, 20);
});

test("related implementations and dependency resolution retain original references", () => {
  const component = getComponent(registry, "shadcn/dialog");
  assert.ok(component.related.some(row => row.library === "base-ui"));
  assert.match(component.source.manifest, /dialog\.json$/);
  assert.equal(component.license.id, "MIT");
  const plan = installationPlan(registry, "shadcn/dashboard-01");
  assert.ok(plan.registryItems.includes("shadcn/sidebar"));
  assert.ok(plan.dependencies.some(name => name.startsWith("@tanstack/react-table")));
  assert.equal(installationPlan(registry, "invalid/value"), null);
});

test("npm plans include documented styling setup without claiming a verified install", () => {
  for (const [id, command] of [
    ["material-ui/button", "npm install @mui/material @emotion/react @emotion/styled"],
    ["chakra/button", "npm install @chakra-ui/react @emotion/react"],
  ]) {
    const plan = installationPlan(registry, id);
    assert.equal(plan.install.command, command);
    assert.equal(plan.complete, true);
    assert.equal(plan.installationVerified, false);
  }
});

test("installation plans can read missing requirements from the exact upstream item", async t => {
  const id = "animate-ui/backgrounds-bubble";
  const expected = registry.items.get(id).source.manifest;
  const mock = t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url.href, expected);
    return new Response(JSON.stringify({ type: "registry:ui", dependencies: ["motion"], registryDependencies: [] }));
  });
  const plan = await currentInstallationPlan(registry, id, true);
  assert.equal(mock.mock.callCount(), 1);
  assert.equal(plan.dependencyScope, "live upstream item manifest");
  assert.deepEqual(plan.dependencies, ["motion"]);
  assert.equal(plan.complete, true);
});

test("cache coalesces requests and continues serving previous data on refresh failure", async () => {
  let calls = 0;
  let time = 1;
  let fail = false;
  const load = createLoader(async file => {
    calls++;
    if (fail) throw Error("upstream unavailable");
    return read(file);
  }, { ttl: 2, now: () => time });
  const [a, b] = await Promise.all([load(), load()]);
  assert.equal(a, b);
  assert.equal(calls, 2);
  time = 4;
  fail = true;
  assert.equal(await load(), a);
  assert.equal(calls, 3);
});

test("official MCP client negotiates HTTP, lists tools and calls them", async t => {
  const handler = mcpHandler(async () => registry);
  const server = createServer((req, res) => handler(req, res));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = new URL(`http://127.0.0.1:${server.address().port}/mcp`);
  const client = new Client({ name: "registry-test", version: "1.0.0" });
  t.after(async () => { await client.close(); server.closeAllConnections(); server.close(); });
  await client.connect(new StreamableHTTPClientTransport(url));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(), ["get_component", "get_install_plan", "list_libraries", "search_components"]);
  const found = await client.callTool({ name: "search_components", arguments: { query: "date picker", library: "shadcn", limit: 5 } });
  assert.ok(found.structuredContent.items.some(item => item.id === "shadcn/date-picker"));
  const details = await client.callTool({ name: "get_component", arguments: { id: "shadcn/dialog" } });
  assert.equal(details.structuredContent.license.id, "MIT");
  const plan = await client.callTool({ name: "get_install_plan", arguments: { id: "shadcn/dialog" } });
  assert.ok(plan.structuredContent.install.command.includes("shadcn"));
  const listed = await client.callTool({ name: "list_libraries" });
  assert.equal(listed.structuredContent.libraries.length, catalogue.libraries.length);
  const missing = await client.callTool({ name: "get_component", arguments: { id: "missing/component" } });
  assert.equal(missing.isError, true);
  const forbidden = await fetch(url, { method: "POST", headers: { Origin: "https://untrusted.example", "Content-Type": "application/json" }, body: "{}" });
  assert.equal(forbidden.status, 403);
});

test("shadcn CLI resolves names against the configured project base",()=>{
 for(const [library,base] of [["shadcn","radix"],["shadcn-base","base"]]){
 const rows=catalogue.components.filter(x=>x.library===library)
 assert.ok(rows.length)
 for(const row of rows){
 assert.equal(row.install.base,base)
 assert.match(row.install.command,/^npx shadcn@latest add [a-z0-9-]+/)
 if(base==="base")assert.ok(!row.preview.embed)
 }
 assert.match(registry.items.get(library+"/data-table").install.command, /npm install @tanstack\/react-table/)
 }
})

test("match tiers remain ordered across pages",()=>{
 const params={query:"react date picker",limit:60}
 const page=registry.find(params)
 assert.ok(page.strong>0&&page.strong<page.total)
 assert.equal(registry.find({...params,offset:page.strong-1}).hits[0].tier,"match")
 assert.equal(registry.find({...params,offset:page.strong}).hits[0].tier,"suggestion")
})

test("Featured keeps a deliberate sequence of unique, hosted demos", async () => {
 const { featured, featuredOrder, hasLocalPreview } = await import("../dist/examples.mjs");
 const browse = unpackGalleryBrowse(JSON.parse(await readFile(new URL("../dist/data/gallery-browse.json", import.meta.url), "utf8")));
 const gallery = createSearch(browse);
 assert.equal(new Set(featured).size, featured.length);
 const result = gallery.find({ saved: new Set(featured), browseOrder: featuredOrder });
 assert.deepEqual(result.hits.map(({ row }) => row.id), featured);
 assert.ok(result.hits.every(({ row }) => hasLocalPreview(row)));
});

test("publisher previews only attach to their own implementations", async()=>{
 const {example,featured}=await import("../dist/examples.mjs")
 for(const id of featured)assert.ok(registry.items.has(id),id)
 assert.match(example(registry.items.get("shoelace/switch")),/<sl-switch/)
 assert.match(example(registry.items.get("magic-ui/animated-beam")),/animated-beam.mjs/)
 assert.match(example(registry.items.get("shadcn/switch")),/shadcn-switch\.mjs/)
 assert.match(example(registry.items.get("shadcn-base/switch")),/nova\/base-switch\.mjs/)
 assert.notEqual(example(registry.items.get("shadcn-base/switch")),example(registry.items.get("shadcn/switch")))
})

test("Order Board exposes a real demo handoff with local-relative starter HTML and its required modules", () => {
  const plan = installationPlan(registry, "ybc-originals/order-board");
  assert.equal(plan.install.method, "copy-demo");
  assert.equal(plan.install.command, "");
  assert.match(plan.install.starter, /data-effect="order-board"/);
  assert.match(plan.install.starter, /src="\.\/effects\.mjs"/);
  assert.ok(plan.demoFiles.some(({ file, url }) => file === "studio.mjs" && new URL(url).pathname.endsWith("/demos/originals/studio.mjs")));
  assert.equal(plan.installationVerified, false);
});

test("free-form drag and drop queries prefer the working Chakra File Upload demo", async () => {
  const gallery = await read("gallery.json");
  for (const search of [createSearch(gallery, words), registry]) {
    const found = search.find({ query: "file picker with drag and drop" });
    assert.ok(found.strong);
    assert.equal(found.hits[0].row.id, "chakra/file-upload");
  }
});

test("comparison guides use live variants, retain the pair in links, and appear in the sitemap", async () => {
  const gallery = await read("gallery.json");
  const ids = new Set(gallery.components.map(row => row.id));
  const sitemap = await readFile(new URL("../dist/sitemap.xml", import.meta.url), "utf8");
  for (const family of ["accordion", "dialog", "file-upload"]) {
    const page = await readFile(new URL(`../dist/compare/${family}/index.html`, import.meta.url), "utf8");
    assert.ok(sitemap.includes(`/compare/${family}/</loc>`));
    const hrefs = [...page.matchAll(/href="\.\.\/\.\.\/(\?[^"]+)"/g)];
    assert.ok(hrefs.length > 2);
    for (const [, href] of hrefs) {
      const query = new URLSearchParams(href.replaceAll("&amp;", "&"));
      assert.equal(query.get("view"), "compare");
      assert.notEqual(query.get("component"), query.get("against"));
      assert.ok(ids.has(query.get("component")) && ids.has(query.get("against")));
    }
  }
});
