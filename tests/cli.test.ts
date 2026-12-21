import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM without types
import { main } from "../packages/cli/src/cli.mjs";
// @ts-expect-error plain ESM without types
import { transform } from "../packages/cli/src/project.mjs";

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
