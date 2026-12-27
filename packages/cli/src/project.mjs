// Works out where files go in the user's project and how imports must be written.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, join, posix, relative, sep } from "node:path";

export const CONFIG = "outcraft.json";

async function readJson(path) {
  try {
    const text = await readFile(path, "utf8");
    // tsconfig allows comments and trailing commas.
    return JSON.parse(text.replace(/\/\*[\s\S]*?\*\/|("(?:\\.|[^"\\])*")|\/\/.*$/gm, (m, str) => str ?? "").replace(/,(\s*[}\]])/g, "$1"));
  } catch { return null; }
}

export async function detect(cwd) {
  const pkg = await readJson(join(cwd, "package.json"));
  if (!pkg) throw new Error("No package.json here. Run outcraft from your project's root folder.");
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const framework = deps.next ? "next" : deps["@react-router/dev"] || deps["@remix-run/react"] ? "react-router" : deps.vite ? "vite" : deps.react ? "react" : "unknown";
  const tsconfig = (await readJson(join(cwd, "tsconfig.json"))) ?? (await readJson(join(cwd, "jsconfig.json")));
  const paths = tsconfig?.compilerOptions?.paths ?? {};
  const baseUrl = tsconfig?.compilerOptions?.baseUrl ?? ".";
  const src = existsSync(join(cwd, "src")) && framework !== "react-router" ? "src" : framework === "react-router" && existsSync(join(cwd, "app")) ? "app" : existsSync(join(cwd, "src")) ? "src" : "";

  // Find an alias such as "@/*" or "~/*" that points at the source folder.
  let alias = null;
  for (const [key, targets] of Object.entries(paths)) {
    if (!key.endsWith("/*") || !Array.isArray(targets)) continue;
    const target = posix.normalize(posix.join(baseUrl, String(targets[0]).replace(/\/\*$/, "")));
    if (target === (src || ".")) { alias = key.slice(0, -2); break; }
  }
  const at = p => (src ? `${src}/${p}` : p);
  return {
    framework,
    react: deps.react ?? null,
    typescript: !!tsconfig && !!deps.typescript,
    config: {
      $schema: "https://outcraft-ui.vercel.app/r/config.schema.json",
      framework,
      paths: { components: at("components/outcraft"), lib: at("lib/outcraft"), public: "public" },
      aliases: alias ? { lib: `${alias}/lib/outcraft`, components: `${alias}/components/outcraft` } : {},
      ...(framework === "next" ? { rsc: true } : {}),
    },
  };
}

export async function loadConfig(cwd) {
  const config = await readJson(join(cwd, CONFIG));
  return config;
}

/** Where an item file or picture lands. Projects set up before sections existed have no public path. */
export function target(cwd, config, file) {
  const base = file.root === "lib" ? config.paths.lib : file.root === "public" ? config.paths.public ?? "public" : config.paths.components;
  const path = posix.normalize(file.path);
  if (path.startsWith("..") || posix.isAbsolute(path) || /[\\:]/.test(path)) throw new Error(`Refusing to write outside the project: ${file.path}`);
  return join(cwd, base, path);
}

/**
 * Rewrites `@outcraft/<runtime>` imports to the user's lib folder, through the
 * alias when there is one and a relative path otherwise. Strips "use client"
 * outside frameworks that understand it.
 */
export function transform(content, { cwd, config, file, runtime }) {
  const dest = target(cwd, config, file);
  const toLib = name => {
    if (config.aliases?.lib) return `${config.aliases.lib}/${name}`;
    let rel = relative(dirname(dest), join(cwd, config.paths.lib, name)).split(sep).join("/");
    if (!rel.startsWith(".")) rel = `./${rel}`;
    return rel;
  };
  let out = content.replace(/((?:from|import)\s*\(?\s*)(["'])@outcraft\/([a-z-]+)(\/[^"']*)?\2/g, (match, lead, quote, name, rest) =>
    runtime.has(name) ? `${lead}${quote}${toLib(name)}${rest ?? ""}${quote}` : match);
  if (!config.rsc) out = out.replace(/^["']use client["'];?\r?\n/, "");
  return out;
}
