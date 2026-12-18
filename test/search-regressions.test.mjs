import assert from "node:assert/strict";
import test from "node:test";
import { createSearch, SCHEMA_VERSION } from "../lib/search.mjs";

const row = (id, title, terms = "", name = title) => ({
  id: `example/${id}`, library: "example", family: id, title, terms, name,
  kind: "component", description: "", license: { id: "MIT" },
});
const catalogue = components => ({
  schemaVersion: SCHEMA_VERSION, libraries: [{ id: "example", name: "Example" }], components,
});

test("alphanumeric and non-Latin queries do not match all components", () => {
  const registry = createSearch(catalogue([
    row("3d-card", "3D Card", "", "3d-card"), row("card", "Card"),
    row("button", "Button", "按钮"),
  ]));
  const ids = query => registry.find({ query }).hits.map(({ row }) => row.family);
  assert.deepEqual(ids("3D"), ["3d-card"]);
  assert.equal(ids("3D card")[0], "3d-card");
  assert.deepEqual(ids("按钮"), ["button"]);
  for (const query of ["表格", "123", "+", "the"]) assert.deepEqual(ids(query), []);
  assert.equal(ids(" ").length, 3);
});

test("keyword pagination stays stable when the semantic model arrives mid-search", () => {
  const registry = createSearch(catalogue([
    row("a", "Keyboard", "launcher"), row("b", "Shortcut Palette", "launcher"),
  ]));
  const query = { query: "launcher", limit: 1 };
  const first = registry.find(query);
  assert.equal(first.hits[0].row.family, "a");
  registry.setModel({
    dimensions: 2,
    words: ["launcher", "keyboard", "palette", "shortcut"],
    vectors: Buffer.from([255, 128, 128, 255, 255, 128, 255, 128]).toString("base64"),
  });
  assert.equal(registry.find(query).hits[0].row.family, "b");
  assert.equal(registry.find({ ...query, offset: first.nextOffset, semantic: false }).hits[0].row.family, "b");
});

test("editorial browse order is stable across pages and never changes query ranking", () => {
  const registry = createSearch(catalogue([
    row("a", "Card"), row("b", "Card stack"), row("c", "Card grid"),
    { ...row("d", "Card variant"), family: "a" },
  ]));
  const browseOrder = new Map([["example/c", 0], ["example/d", 1]]);
  const first = registry.find({ browseOrder, limit: 2 });
  assert.deepEqual(first.hits.map(hit => hit.row.id), ["example/c", "example/d"]);
  assert.deepEqual(first.hits[1].variants, ["example/d", "example/a"]);
  const second = registry.find({ browseOrder, limit: 2, offset: first.nextOffset });
  assert.deepEqual(second.hits.map(hit => hit.row.id), ["example/b"]);
  assert.equal(registry.find().hits[0].row.id, "example/a");
  assert.deepEqual(registry.find({ query: "card", browseOrder }), registry.find({ query: "card" }));
});

test("unknown single-word typo falls back to an unambiguous component name", () => {
  const registry = createSearch(catalogue([
    row("accordion", "Accordion"), row("switch", "Switch"), row("slider", "Slider"),
    row("button", "Button"), row("butter", "Butter"),
  ]));
  for (const query of ["accordian", "acordion", "accoridon"]) {
    const result = registry.find({ query });
    assert.equal(result.correctedQuery, "accordion");
    assert.deepEqual(result.hits.map(hit => hit.row.family), ["accordion"]);
    assert.equal(result.strong, 1);
  }
  assert.equal(registry.find({ query: "accord" }).correctedQuery, undefined);
  assert.equal(registry.find({ query: "accordion" }).correctedQuery, undefined);
  assert.equal(registry.find({ query: "butten" }).total, 0, "ambiguous correction");
  assert.equal(registry.find({ query: "accordian", library: "other" }).total, 0);
});

test("compound searches require corroboration instead of matching one word or visual-demo copy", () => {
  const registry = createSearch(catalogue([
    row("popover", "ProductsSolutionsPricingInsightsAutomationsReportsDocumentationPopover", "", "popover"),
    row("card", "Card"), row("radio-card", "Radio Card"),
    row("file-upload", "File Upload", "files picker drag dropzone"),
    row("month-picker", "Month picker"),
  ]));
  assert.equal(registry.find({ query: "pricing cards" }).total, 0);
  assert.equal(registry.find({ query: "pricing popover" }).total, 0);
  assert.deepEqual(registry.find({ query: "file picker with drag and drop" }).hits.map(hit => hit.row.family), ["file-upload"]);
  assert.equal(registry.find({ query: "radio card" }).hits[0].row.family, "radio-card");
});
