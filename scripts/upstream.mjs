import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { classify, slug } from "../lib/taxonomy.mjs";

const string = (value, limit = 520) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";
const list = value => [...new Set(Array.isArray(value) ? value.map(item => string(item, 220)).filter(Boolean) : [])];
const pathname = value => value.replace(/\.md$/, "");
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const encodePath = value => value.split("/").map(encodeURIComponent).join("/");
const entities = value => value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#(?:039|39);|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const titleCase = value => value.split("-").map(word => word[0]?.toUpperCase() + word.slice(1)).join(" ");

export function https(url, base) {
  if (typeof url !== "string" || !url.trim()) return null;
  try {
    const result = new URL(url, base);
    return result.protocol === "https:" && !result.username && !result.password ? result.href : null;
  } catch {
    return null;
  }
}

export async function request(url, { optional = false } = {}) {
  const api = new URL(url).hostname === "api.github.com";
  const headers = { "User-Agent": "ybc-ui-components/1.0" };
  if (api && process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(25_000), headers, redirect: api ? "error" : "follow" });
      if (optional && response.status === 404) return null;
      if (response.ok) return response;
      if (response.status < 500 && response.status !== 429) throw new Error(`${response.status} ${url}`);
      lastError = new Error(`${response.status} ${url}`);
    } catch (error) {
      lastError = error;
    }
    if (!attempt) await new Promise(resolve => setTimeout(resolve, 350));
  }
  throw lastError;
}
const json = async (url, optional) => (await request(url, { optional }))?.json();

const git = promisify(execFile);

async function gitEvidence(repo, needPaths) {
  const url = `https://github.com/${repo}.git`;
  let directory;
  try {
    let sha;
    let paths;
    if (needPaths) {
      directory = await mkdtemp(join(tmpdir(), "ybc-upstream-"));
      const options = { cwd: directory, timeout: 80_000, maxBuffer: 16 * 1024 * 1024 };
      await git("git", ["clone", "--depth=1", "--filter=blob:none", "--no-checkout", "--quiet", url, "."], options);
      sha = (await git("git", ["rev-parse", "HEAD"], options)).stdout.trim();
      const tree = await git("git", ["ls-tree", "-r", "-t", "--name-only", "-z", "HEAD"], options);
      paths = new Set(tree.stdout.split("\0"));
    } else {
      sha = (await git("git", ["ls-remote", url, "HEAD"], { timeout: 25_000 })).stdout.split(/\s/)[0];
    }
    if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error(`Could not pin ${repo}`);
    for (const path of ["LICENSE", "LICENSE.md", "LICENSE.txt", "LICENCE", "LICENCE.md"]) {
      if (paths && !paths.has(path)) continue;
      const response = await request(`https://raw.githubusercontent.com/${repo}/${sha}/${path}`, { optional: true });
      if (!response) continue;
      const text = await response.text();
      const id = /permission is hereby granted, free of charge/i.test(text) && !/commons clause/i.test(text) ? "MIT" : null;
      return { sha, paths, license: { id, url: `https://github.com/${repo}/blob/${sha}/${path}` } };
    }
    return { sha, paths };
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
  }
}

const evidenceCache = new Map();
async function evidence(repo, needPaths) {
  if (!repo) return {};
  if (!evidenceCache.has(repo)) evidenceCache.set(repo, (async () => {
    const api = `https://api.github.com/repos/${repo}`;
    try {
      if (!process.env.GITHUB_TOKEN) return await gitEvidence(repo, needPaths);
      const [head, lic] = await Promise.all([json(`${api}/commits/HEAD`), json(`${api}/license`, true)]);
      const sha = head.sha;
      const tree = needPaths ? await json(`${api}/git/trees/${head.commit.tree.sha}?recursive=1`) : null;
      if (tree?.truncated) return await gitEvidence(repo, needPaths);
      return {
        sha,
        paths: tree && new Set(tree.tree.map(item => item.path)),
        license: lic && {
          id: lic.license.spdx_id === "NOASSERTION" ? null : lic.license.spdx_id,
          url: `https://github.com/${repo}/blob/${sha}/${encodePath(lic.path)}`,
        },
      };
    } catch (error) {
      if (!process.env.GITHUB_TOKEN) throw error;
      return gitEvidence(repo, needPaths);
    }
  })());
  return evidenceCache.get(repo);
}

const packageCache = new Map();
function packageInfo(name) {
  if (!packageCache.has(name)) packageCache.set(name, json(`https://registry.npmjs.org/${encodeURIComponent(name)}/latest`));
  return packageCache.get(name);
}

function linkEntries(text) {
  const markdown = [...text.matchAll(/^\s*(?:[-*]\s+)?\[([^\]\n]+)\]\(([^)\s]+)\)(?::\s*(.*))?/gm)]
    .map(([, title, href, description]) => ({ href, title, description }));
  const html = [...text.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map(([, href, title]) => ({ href: entities(href), title: entities(title.replace(/<[^>]+>/g, "")) }));
  const sitemap = [...text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, href]) => ({ href: entities(href) }));
  return [...markdown, ...html, ...sitemap];
}

function sourceLicense(config, metadata) {
  const verified = metadata.license?.id;
  const custom = config.license?.startsWith("LicenseRef-");
  return {
    id: (custom && metadata.license?.url ? config.license : verified) ?? "NOASSERTION",
    url: metadata.license?.url ?? (config.id === "aceternity" ? "https://ui.aceternity.com/terms-and-conditions" : null),
    scope: custom ? "custom" : verified ? "upstream repository" : "unverified",
  };
}

function common(config, name, title, description, kind) {
  const theme = classify(name, { fallback: config.category, kind });
  const family = kind === "block" ? slug(name) : theme.family;
  return {
    id: `${config.id}/${slug(name)}`,
    library: config.id,
    name,
    title: string(title, 130) || theme.title || titleCase(name),
    description: string(description),
    category: kind === "block" && theme.category === "Other" ? "Layout" : theme.category,
    family,
    terms: theme.terms,
    framework: config.framework,
    kind,
  };
}

async function sitemapUrls(config) {
  if (!config.sitemap) return new Map();
  const response = await request(new URL(config.sitemap, config.homepage), { optional: true });
  const xml = await response?.text() ?? "";
  return new Map([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].flatMap(([, loc]) => {
    const url = https(entities(loc), config.homepage);
    if (!url || new URL(url).origin !== new URL(config.homepage).origin) return [];
    const path = new URL(url).pathname.replace(/\/$/, "");
    const tail = path.split("/").at(-1);
    return [[tail, url], [path.split("/").slice(2).join("-"), url]];
  }));
}

function upstreamManifest(config, name) {
  return new URL(`${encodeURIComponent(name)}.json`, config.feed).href;
}

function registryEntry(config, item, metadata, urls, legacy) {
  if (!/^[\w-]{1,150}$/.test(item.name ?? "")) return null;
  const name = item.name.replace(config.suffix ?? /$^/, "");
  const key = slug(name);
  const kind = item.type === "registry:block" ? "block" : "component";
  const knownDocs = urls.get(config.aliases?.[key]) ?? urls.get(item.name) ?? urls.get(key) ?? urls.get(name);
  if ((config.exclude?.test(item.name) && (!knownDocs || new URL(knownDocs).pathname.startsWith("/blocks/categories/"))) || (config.pick && !config.pick.test(item.name))) return null;
  if (config.id === "animate-ui" && /^icons-/.test(item.name)) return null;
  const docs = https(item.meta?.links?.docs ?? knownDocs ?? (kind === "block" && config.demoStyle ? "/blocks" : config.docs?.replace("{name}", key)), config.homepage);
  const manifest = upstreamManifest(config, item.name);
  const image = https(item.meta?.image ?? item.image, config.homepage);
  const demoName = kind === "block" ? name : `${name}-demo`;
  const configuredDemo = legacy.has(demoName) ? https(`/view/${config.demoStyle}/${demoName}`, config.homepage) : null;
  const demo = https(item.meta?.links?.preview, config.homepage);
  const license = sourceLicense(config, metadata);
  return {
    ...common(config, name, item.title, item.description, kind),
    dependencies: list(item.dependencies),
    devDependencies: list(item.devDependencies),
    registryDependencies: list(item.registryDependencies),
    dependencyScope: "registry manifest",
    files: Array.isArray(item.files) ? item.files.flatMap(file => typeof file.path === "string" ? [{ path: string(file.path, 250), ...(file.target && { target: string(file.target, 250) }), type: string(file.type, 50) }] : []) : [],
    docs,
    preview: { url: demo ?? (kind === "block" ? configuredDemo : docs) ?? docs, embed: configuredDemo, image, variant: configuredDemo ? config.demoStyle : null },
    source: { url: manifest, manifest, access: config.linkOnly ? "upstream only" : "registry manifest", revision: metadata.sha ?? null },
    license,
    install: { method: "shadcn", command: `npx ${config.cli ?? "shadcn"}@latest add "${manifest}"`, setup: item.name !== "index" && (item.meta?.links?.docs || config.homepage === "https://ui.shadcn.com") ? https("/docs/installation", config.homepage) : config.homepage },
    fingerprint: item.files?.length && item.files.every(file => typeof file.content === "string") ?
      hash(item.files.map(file => file.content)) : null,
  };
}

async function fromRegistry(config, metadata) {
  const [feed, urls, legacyFeed] = await Promise.all([
    json(config.feed), sitemapUrls(config),
    config.demoStyle ? json(new URL(`/r/styles/${config.demoStyle}/registry.json`, config.homepage).href) : null,
  ]);
  const legacy = new Set(legacyFeed?.items?.map(item => item.name));
  const items = Array.isArray(feed) ? feed : feed.items;
  if (!Array.isArray(items)) throw new Error("Registry manifest lacks an items array");
  const result = new Map();
  for (const item of items) {
    if (!["registry:ui", "registry:component", "registry:block"].includes(item?.type)) continue;
    const entry = registryEntry(config, item, metadata, urls, legacy);
    if (entry && !result.has(entry.id)) result.set(entry.id, entry);
  }
  if (config.demoStyle) {
    const base = config.id === "shadcn-base" ? "base" : "radix";
    for (const [name, title, description, dependencies, registryDependencies] of [
      ["date-picker", "Date Picker", "A date picker built from a calendar and popover, with single-date and range examples.", [], ["calendar", "popover", "button"]],
      ["data-table", "Data Table", "A sortable, filterable data grid with pagination, column visibility, and row selection.", ["@tanstack/react-table"], ["table", "button", "dropdown-menu", "checkbox"]],
    ]) {
      const id = `${config.id}/${name}`;
      if (result.has(id)) continue;
      const docs = `${config.homepage}/docs/components/${base}/${name}`;
      const primitives = registryDependencies.map(dep => upstreamManifest(config, dep));
      result.set(id, {
        ...common(config, name, title, description, "component"),
        dependencies, devDependencies: [], registryDependencies,
        dependencyScope: "upstream documentation recipe",
        files: [], docs, preview: { url: docs, embed: null, image: null },
        source: { url: docs, access: "upstream example code", revision: metadata.sha },
        license: sourceLicense(config, metadata),
        install: { method: "recipe", command: `npx shadcn@latest add ${primitives.map(url => `"${url}"`).join(" ")}`, setup: docs },
      });
    }
  }
  if (config.id === "react-bits") {
    for (const item of items) {
      if (config.pick.test(item.name ?? "")) continue;
      const variant = /-(JS|TS)(?:-(CSS|TW))?$/.exec(item.name ?? "");
      if (!variant) continue;
      const entry = result.get(`${config.id}/${slug(item.name.slice(0, variant.index))}`);
      if (!entry) continue;
      (entry.registryVariants ??= []).push({
        name: item.name, manifest: upstreamManifest(config, item.name),
        dependencies: list(item.dependencies), registryDependencies: list(item.registryDependencies),
      });
    }
  }
  return [...result.values()];
}

async function fromDocs(config, metadata) {
  const [response, pkg] = await Promise.all([request(config.feed), packageInfo(config.packageName)]);
  const paths = metadata.paths;
  const configOrigin = new URL(config.homepage).origin;
  const items = new Map();
  const links = linkEntries(await response.text());
  for (const link of links) {
    const target = https(link.href, config.homepage);
    if (!target || new URL(target).origin !== configOrigin) continue;
    const match = config.pattern.exec(new URL(target).pathname);
    if (!match) continue;
    const name = match.at(-1);
    if (items.has(name) || /^(overview|installation|introduction|transition|index|package|styles-api)$/.test(name)) continue;
    const [packageName, root] = config.packageGroups?.[match[1]] ?? [config.packageName, config.sourceDir];
    const packageData = packageName === config.packageName ? pkg : await packageInfo(packageName);
    const sourceName = config.sourceNames?.[name] ?? titleCase(name).replaceAll(" ", "");
    const rootCandidates = [`${root}/${sourceName}`, `${root}/${name}`, `${root}/${name}.tsx`, `${root}/${name}.ts`, `${root}/${name}.css`];
    const path = rootCandidates.find(candidate => paths.has(candidate)) ?? root;
    const file = [...paths].filter(value=> (value===path || value.startsWith(path+"/")) && /\.(tsx?|css|js)$/.test(value) && !/test|spec|stories/.test(value))
      .sort((a,b)=>Number(!a.toLowerCase().endsWith("/"+name+".tsx"))-Number(!b.toLowerCase().endsWith("/"+name+".tsx")) || a.length-b.length)[0]
    const raw = file && path!==root ? `https://raw.githubusercontent.com/${config.repo}/${metadata.sha}/${encodePath(file)}` : null
    const branchType = /\.(tsx?|css)$/.test(path) ? "blob" : "tree";
    const sourceUrl = `https://github.com/${config.repo}/${branchType}/${metadata.sha}/${encodePath(path)}`;
    const docs = config.documents ? https(config.documents(target, match), config.homepage) : target.replace(/\.md$/, "/").replace(/(\/(?:react|primitives|themes)\/[^?#]+)\/$/, "$1");
    const dependencies = {...packageData.dependencies, ...packageData.peerDependencies};
    const packageLicense = packageData.license;
    const license = sourceLicense(config, metadata);
    if (typeof packageLicense === "string" && packageLicense !== license.id) {
      license.id = "NOASSERTION";
      license.scope = "package and repository differ";
    }
    const title = string(link.title).replace(/\s+(?:React components?|documentation)$/i, "");
    const details = common(config, name, title, link.description, "component");
    items.set(name, {
      ...details,
      dependencies: Object.entries(dependencies).map(([dep, version]) => `${dep}@${version}`).sort(),
      devDependencies: [],
      registryDependencies: [],
      dependencyScope: `npm package ${packageName}@${packageData.version}`,
      files: [],
      docs,
      preview: { url: pathname(docs), embed: null, image: null },
      source: { raw, url: paths.has(path) ? sourceUrl : `https://github.com/${config.repo}/tree/${metadata.sha}`, access: path === root ? "upstream package tree" : "upstream component", revision: metadata.sha },
      license,
      install: { method: "npm", command: `npm install ${[packageName, ...config.setup ?? []].join(" ")}`, package: packageName, version: packageData.version, setup: config.homepage },
    });
  }
  return [...items.values()];
}

export async function syncSource(config, now) {
  const metadata = await evidence(config.repo, config.adapter === "docs");
  const rows = await (config.adapter === "registry" ? fromRegistry(config, metadata) : fromDocs(config, metadata));
  if (rows.length < 5) throw new Error(`Unexpectedly small inventory (${rows.length})`);
  return {
    library: {
      id: config.id, name: config.name, homepage: config.homepage, feed: config.feed,
      repository: config.repo ? `https://github.com/${config.repo}` : null,
      framework: config.framework, license: sourceLicense(config, metadata), syncedAt: now,
    },
    rows,
  };
}
