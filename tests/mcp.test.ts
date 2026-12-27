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
    expect(names).toEqual(["add", "compose", "get_component", "get_install_plan", "get_item", "get_kit_component", "get_original", "get_preset", "get_theme", "list_kit", "list_libraries", "list_originals", "list_sections", "search_components", "suggest", "suggest_originals"]);
    for (const t of tools) expect(t.annotations?.readOnlyHint).toBe(true);
  });

  it("lists every Original with install commands", async () => {
    const { structuredContent } = await call("list_originals");
    expect(structuredContent.originals.length).toBe(18);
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

describe("section tools", () => {
  it("lists the eight sections with what each is for and when not to use it", async () => {
    const { sections } = (await call("list_sections")).structuredContent;
    expect(sections).toHaveLength(8);
    for (const s of sections) { expect(s.avoid.length).toBeGreaterThan(0); expect(s.install).toBe(`npx outcraft@latest add ${s.slug}`); }
  });

  it("offers a section only where its subject fits", async () => {
    const first = async (intent: string) => (await call("suggest", { intent })).structuredContent.sections[0]?.slug;
    // What someone would say, and "trailer" is not a trail.
    expect(await first("we've started again")).toBe("relaunch");
    expect(await first("a trailer for our film")).not.toBe("trail");
    expect(await first("wireless speaker launch page")).toBe("bass");
    expect(await first("glasses shop homepage")).toBe("optician");
    expect(await first("we rebranded and need an announcement")).toBe("relaunch");
    expect(await first("calm fintech landing page")).toBeUndefined();
    const page = (await call("compose", { brief: "landing page for a music festival" })).structuredContent;
    expect(page.finishedSections[0]).toMatchObject({ slug: "festival", install: "npx outcraft@latest add festival" });
  });

  it("returns a section's code, where its pictures are and where they go", async () => {
    const sc = (await call("add", { names: ["watch"], framework: "vite", alias: "" })).structuredContent;
    expect(sc.files.find((f: any) => f.path === "src/components/outcraft/sections/watch/index.tsx").content).toContain('from "../../../../lib/outcraft/react"');
    expect(sc.downloads).toHaveLength(6);
    expect(sc.downloads[0]).toMatchObject({ path: "public/outcraft/watch/top.webp", url: "https://outcraft-ui.vercel.app/outcraft/watch/top.webp" });
    expect(sc.notes[0]).toContain("downloads");
    expect((await call("add", { names: ["select"] })).structuredContent.downloads).toBeUndefined();
    const item = (await call("get_item", { name: "watch" })).structuredContent;
    expect(item.make.length).toBeGreaterThan(2);
    expect(item.pictures[0].shows).toContain("watch");
  });
});

describe("v3 tools", () => {
  it("add and get_item accept everyday names", async () => {
    const added = (await call("add", { names: ["dropdown"] })).structuredContent;
    expect(added.files.some((f: { path: string }) => f.path.endsWith("kit/select/index.tsx"))).toBe(true);
    expect((await call("get_item", { name: "modal" })).structuredContent.slug).toBe("dialog");
  });

  it("suggests Originals and Kit side by side", async () => {
    const sc = (await call("suggest", { intent: "dropdown with search" })).structuredContent;
    expect(sc.kit[0].slug).toBe("select");
    const live = (await call("suggest", { intent: "cursors building the page live like an agent", kind: "original", limit: 1 })).structuredContent;
    expect(live.originals[0].slug).toBe("agentic-build");
    expect(live.kit).toBeUndefined();
  });

  it("gets any item with what it installs", async () => {
    const original = (await call("get_item", { name: "spiral-gallery" })).structuredContent;
    expect(original.kind).toBe("original");
    expect(original.installs).toEqual(["gl", "core", "motion", "react", "spiral-gallery"]);
    expect(Object.keys(original.schema).length).toBeGreaterThan(3);
    const select = (await call("get_item", { name: "select" })).structuredContent;
    expect(select.keyboard.length).toBeGreaterThan(3);
    expect(select.installs).toContain("kit-base");
    expect((await call("get_item", { name: "selct" })).isError).toBe(true);
  });

  it("rebrands the theme with readable derived tokens", async () => {
    const sc = (await call("get_theme", { accent: "#ffcc00", radius: 12 })).structuredContent;
    expect(sc.tokens.light["--oc-accent"]).toBe("#ffcc00");
    expect(sc.tokens.light["--oc-on-accent"]).toBe("#101010");
    expect(sc.tokens.light["--oc-accent-ink"]).not.toBe("#ffcc00");
    expect(sc.tokens.scale["--oc-radius"]).toBe("12px");
    expect(sc.css).toContain('[data-oc-theme="dark"]');
    expect(sc.warnings.length).toBe(1);
    expect((await call("get_theme", { accent: "blue" })).isError).toBe(true);
  });

  it("returns the files the CLI would write, imports rewritten", async () => {
    const sc = (await call("add", { names: ["select"], framework: "vite", alias: "" })).structuredContent;
    expect(sc.command).toBe("npx outcraft@latest add select");
    expect(sc.installs).toEqual(["motion", "kit-core", "kit-base", "field", "select"]);
    const select = sc.files.find((f: any) => f.path === "src/components/outcraft/kit/select/index.tsx");
    expect(select.content).toContain('from "../../../../lib/outcraft/kit-core"');
    expect(select.content).not.toMatch(/^"use client"/);
    expect(JSON.parse(sc.config.content).framework).toBe("vite");
    const skip = (await call("add", { names: ["shatter"], skip: ["core", "gl", "motion", "react"] })).structuredContent;
    expect(skip.files.every((f: any) => f.path.startsWith("src/components/outcraft/"))).toBe(true);
    expect(skip.files[0].content).toContain('"@/lib/outcraft/core"');
    expect(new Set(skip.files.map((f: any) => f.path)).size).toBe(skip.files.length);
  });

  it("composes a page with one heavy effect at most", async () => {
    const page = (await call("compose", { brief: "landing page for an AI code review tool, calm and premium" })).structuredContent;
    const roles = page.sections.map((s: any) => s.role);
    expect(roles[0]).toBe("nav");
    expect(roles).toContain("hero");
    expect(roles).toContain("pricing");
    expect(roles).not.toContain("chat");
    const effects = page.sections.filter((s: any) => s.original);
    expect(effects.length).toBeGreaterThan(0);
    expect(effects.length).toBeLessThanOrEqual(3);
    expect(effects.filter((s: any) => s.original.cost === "high").length).toBeLessThanOrEqual(1);
    expect(page.install).toMatch(/^npx outcraft@latest add /);
    const lost = (await call("compose", { brief: "playful 404 page" })).structuredContent;
    expect(lost.sections.map((s: any) => s.role)).toEqual(["nav", "error"]);
    const app = (await call("compose", { brief: "AI chat assistant app" })).structuredContent;
    expect(app.sections.find((s: any) => s.role === "chat").kit).toContain("prompt-input");
  });
});
