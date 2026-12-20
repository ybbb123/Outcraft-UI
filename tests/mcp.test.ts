import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error untyped ESM module
import { createMcpServer } from "../packages/mcp/lib/mcp.mjs";
import { createSearch } from "../packages/archive/src/search.mjs";

// A tiny offline archive so the legacy tools are exercised without the network.
const catalogue = {
  schemaVersion: 1, syncedAt: "2026-12-01T00:00:00.000Z", wordfile: "words-000000000000.json",
  libraries: [{ id: "demo", name: "Demo UI", framework: "React", license: { id: "MIT" }, count: 1 }],
  components: [{
    id: "demo/date-picker", library: "demo", name: "date-picker", title: "Date Picker", description: "Pick a date",
    category: "Forms", family: "date-picker", terms: "calendar", framework: "React", kind: "component",
    dependencies: [], devDependencies: [], registryDependencies: [], files: [], docs: "https://example.com",
    preview: { url: "https://example.com" }, source: { url: "https://example.com" }, license: { id: "MIT" },
  }],
};

let client: Client;
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const res = await client.callTool({ name, arguments: args });
  return res as { isError?: boolean; structuredContent: any };
};

beforeAll(async () => {
  const registry = createSearch(catalogue);
  const server = createMcpServer(async () => registry);
  const [a, b] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test", version: "1.0.0" });
  await Promise.all([server.connect(a), client.connect(b)]);
});

describe("mcp", () => {
  it("keeps every legacy tool and adds the Originals and Kit tools", async () => {
    const { tools } = await client.listTools();
    const names = tools.map(t => t.name).sort();
    expect(names).toEqual(["get_component", "get_install_plan", "get_kit_component", "get_original", "get_preset", "list_kit", "list_libraries", "list_originals", "search_components", "suggest_originals"]);
    for (const t of tools) expect(t.annotations?.readOnlyHint).toBe(true);
  });

  it("lists six Originals with install commands", async () => {
    const { structuredContent } = await call("list_originals");
    expect(structuredContent.originals).toHaveLength(6);
    for (const o of structuredContent.originals) expect(o.install).toMatch(/^npx outcraft@latest add [a-z-]+$/);
  });

  it("suggests a sensible Original for an intent", async () => {
    const fluid = await call("suggest_originals", { intent: "organic fluid background you can paint", limit: 1 });
    expect(fluid.structuredContent.suggestions[0].slug).toBe("fluid-canvas");
    const transition = await call("suggest_originals", { intent: "page transition between routes", limit: 1 });
    expect(transition.structuredContent.suggestions[0].slug).toBe("portal-transition");
  });

  it("returns a full schema and resolved presets", async () => {
    const original = await call("get_original", { slug: "ferrofluid" });
    expect(Object.keys(original.structuredContent.schema).length).toBeGreaterThan(4);
    const preset = await call("get_preset", { slug: "fluid-canvas", name: "aurora" });
    expect(preset.structuredContent.params.curl).toBe(40);
    expect(preset.structuredContent.jsx).toBe('<FluidCanvas preset="aurora" />');
    const missing = await call("get_preset", { slug: "fluid-canvas", name: "nope" });
    expect(missing.isError).toBe(true);
  });

  it("still answers the archive tools", async () => {
    const search = await call("search_components", { query: "date picker" });
    expect(search.structuredContent.items[0].id).toBe("demo/date-picker");
    const libs = await call("list_libraries");
    expect(libs.structuredContent.libraries[0].id).toBe("demo");
  });
});

describe("kit tools", () => {
  it("finds the dropdown and returns its install and keyboard map", async () => {
    const found = await call("list_kit", { query: "dropdown" });
    expect(found.structuredContent.results[0].slug).toBe("select");
    const sc = (await call("get_kit_component", { slug: "select" })).structuredContent;
    expect(sc.install).toBe("npx outcraft@latest add select");
    expect(sc.keyboard.length).toBeGreaterThan(3);
    expect((await call("list_kit", { category: "ai" })).structuredContent.kit).toHaveLength(12);
  });
});
