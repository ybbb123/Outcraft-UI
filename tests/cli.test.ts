import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM without types
import { main } from "../packages/cli/src/cli.mjs";
// @ts-expect-error plain ESM without types
import { target, transform } from "../packages/cli/src/project.mjs";
// @ts-expect-error plain ESM without types
import { createRegistry } from "../packages/cli/src/registry.mjs";

const registry = join(import.meta.dirname, "../apps/web/public/r");
let dir: string, out: string[];
const run = (...args: string[]) => main([...args, "--cwd", dir, "--registry", registry, "-y"], { log: (s: string) => out.push(s) });

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "outcraft-cli-"));
  out = [];
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, "package.json"), JSON.stringify({ dependencies: { next: "16", react: "19" }, devDependencies: { typescript: "5" } }));
  writeFileSync(join(dir, "tsconfig.json"), `{ "compilerOptions": { /* alias */ "paths": { "@/*": ["./src/*"], } } }`);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("sections", () => {
  const picture = () => join(dir, "public/outcraft/house/wide.webp");

  it("installs the section, its effect, its README and its pictures", async () => {
    await run("init");
    await run("add", "house");
    const code = readFileSync(join(dir, "src/components/outcraft/sections/house/index.tsx"), "utf8");
    expect(code).toContain('from "../../thermal-lens/engine"');
    expect(code).toContain('from "@/lib/outcraft/react"');
    expect(code).not.toContain("@outcraft/");
    for (const f of ["thermal-lens/engine.ts", "sections/base.css", "sections/house/README.md"]) expect(existsSync(join(dir, "src/components/outcraft", f))).toBe(true);
    expect(readFileSync(picture()).equals(readFileSync(join(registry, "../outcraft/house/wide.webp")))).toBe(true);
    expect(out.join("\n")).toContain('import { HouseSection } from "@/components/outcraft/sections/house"');
    expect(out.join("\n")).toContain("src/components/outcraft/sections/house/README.md");
    out = [];
    await run("diff");
    expect(out.join("\n")).toContain("Your copies match");
  });

  it("never replaces your own pictures unless told to", async () => {
    await run("init");
    await run("add", "house");
    writeFileSync(picture(), "mine");
    await run("add", "house");
    await run("update", "house");
    expect(readFileSync(picture(), "utf8")).toBe("mine");
    out = [];
    await run("diff");
    expect(out.join("\n")).toContain("your own picture");
    await run("update", "house", "--overwrite");
    expect(readFileSync(picture(), "utf8")).not.toBe("mine");
  });

  it("writes nothing on a dry run, and puts pictures in public when an older outcraft.json has no folder for them", async () => {
    writeFileSync(join(dir, "outcraft.json"), JSON.stringify({ framework: "vite", paths: { components: "src/ui", lib: "src/lib/outcraft" }, aliases: {} }));
    await run("add", "house", "--dry-run");
    expect(existsSync(join(dir, "src/ui"))).toBe(false);
    expect(existsSync(picture())).toBe(false);
    await run("add", "house");
    expect(existsSync(picture())).toBe(true);
  });

  it("downloads over HTTP, and leaves the project alone when a picture arrives damaged", async () => {
    let damaged = true;
    const server = createServer((req, res) => {
      const file = join(registry, "..", req.url!);
      if (!existsSync(file)) { res.statusCode = 404; return res.end(); }
      const body = readFileSync(file);
      if (damaged && req.url!.endsWith("tall.webp")) body[100]! ^= 1;
      res.end(body);
    });
    await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
    const over = (...args: string[]) => main([...args, "--cwd", dir, "--registry", `http://127.0.0.1:${(server.address() as AddressInfo).port}/r`, "-y"], { log: (s: string) => out.push(s) });
    try {
      await expect(over("add", "house")).rejects.toThrow(/tall\.webp arrived damaged.*Nothing was written/);
      expect(existsSync(join(dir, "src/components"))).toBe(false);
      expect(existsSync(join(dir, "public"))).toBe(false);
      damaged = false;
      await over("add", "house");
      expect(readFileSync(picture()).equals(readFileSync(join(registry, "../outcraft/house/wide.webp")))).toBe(true);
    } finally { server.close(); }
  });

  it("refuses pictures from another site or outside the public folder", async () => {
    const asset = { path: "outcraft/x.webp", bytes: 3, sha256: "0".repeat(64) };
    await expect(createRegistry("https://example.com/r").bytes({ ...asset, url: "https://elsewhere.test/x.webp" })).rejects.toThrow(/another site/);
    const config = { paths: { components: "c", lib: "l" } };
    for (const path of ["../x.webp", "outcraft/../../x.webp", "..\\x.webp", "/etc/x"]) expect(() => target("/p", config, { path, root: "public" })).toThrow(/outside/);
    expect(target("/p", config, { path: "outcraft/x.webp", root: "public" })).toBe(join("/p", "public/outcraft/x.webp"));
  });

  it("lists sections first", async () => {
    await run("list");
    expect(out.join("\n")).toMatch(/Sections[\s\S]*relaunch[\s\S]*Originals[\s\S]*Kit/);
    out = [];
    await run("list", "sections");
    expect(out.join("\n")).not.toContain("Originals");
  });
});

describe("outcraft CLI", () => {
  it("init detects Next.js, the src folder and the @ alias", async () => {
    await run("init");
    const config = JSON.parse(readFileSync(join(dir, "outcraft.json"), "utf8"));
    expect(config).toMatchObject({ framework: "next", rsc: true, paths: { components: "src/components/outcraft", lib: "src/lib/outcraft" }, aliases: { lib: "@/lib/outcraft" } });
  });

  it("add resolves requirements and rewrites runtime imports", async () => {
    await run("init");
    await run("add", "select");
    const select = readFileSync(join(dir, "src/components/outcraft/kit/select/index.tsx"), "utf8");
    expect(select).toContain('from "@/lib/outcraft/kit-core"');
    expect(select).not.toContain("@outcraft/");
    for (const f of ["kit/base.css", "kit/_shared/useList.ts", "kit/field/index.tsx"]) expect(existsSync(join(dir, "src/components/outcraft", f))).toBe(true);
    for (const f of ["kit-core/index.ts", "motion/index.ts"]) expect(existsSync(join(dir, "src/lib/outcraft", f))).toBe(true);
  });

  it("keeps files the user changed unless asked to overwrite", async () => {
    await run("init");
    await run("add", "badge");
    const file = join(dir, "src/components/outcraft/kit/badge/index.tsx");
    writeFileSync(file, readFileSync(file, "utf8") + "\n// mine\n");
    await run("add", "badge");
    expect(readFileSync(file, "utf8")).toContain("// mine");
    await run("update", "badge");
    expect(readFileSync(file, "utf8")).not.toContain("// mine");
  });

  it("suggests close names for typos", async () => {
    await expect(run("add", "selct")).rejects.toThrow(/Did you mean select/);
  });

  it("accepts everyday names like dropdown", async () => {
    await run("init");
    await run("add", "dropdown");
    expect(existsSync(join(dir, "src/components/outcraft/kit/select/index.tsx"))).toBe(true);
  });

  it("prints usage that matches a project without an alias", async () => {
    writeFileSync(join(dir, "tsconfig.json"), "{}");
    await run("init");
    await run("add", "fluid-canvas");
    const text = out.join("\n");
    expect(text).toContain('from "./components/outcraft/fluid-canvas"');
    expect(text).not.toContain("@/components");
  });

  it("installs Originals with the GPU runtime", async () => {
    await run("init");
    await run("add", "ferrofluid");
    expect(readFileSync(join(dir, "src/components/outcraft/ferrofluid/index.tsx"), "utf8")).toContain('from "@/lib/outcraft/react"');
    expect(existsSync(join(dir, "src/lib/outcraft/gl/index.ts"))).toBe(true);
  });

  it("writes relative imports without an alias and drops 'use client' outside RSC", () => {
    const config = { paths: { components: "src/components/outcraft", lib: "src/lib/outcraft" }, aliases: {} };
    const result = transform('"use client";\nimport { cx } from "@outcraft/kit-core";\nimport x from "react";\n', {
      cwd: "/p", config, file: { path: "kit/button/index.tsx", root: "components" }, runtime: new Set(["kit-core"]),
    });
    expect(result).toBe('import { cx } from "../../../../lib/outcraft/kit-core";\nimport x from "react";\n');
  });

  it("refuses paths that escape the project", () => {
    const config = { paths: { components: "c", lib: "l" }, aliases: { lib: "@/l" } };
    expect(() => transform("", { cwd: "/p", config, file: { path: "../../etc/x", root: "components" }, runtime: new Set() })).toThrow(/outside/);
  });
});
