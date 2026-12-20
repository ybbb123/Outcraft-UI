import { gunzipSync } from "node:zlib";
import { createSearch, SCHEMA_VERSION } from "../../archive/src/search.mjs";

export const PAGES_URL = "https://ybbb123.github.io/Outcraft-UI/";
export const RAW_URL = "https://raw.githubusercontent.com/ybbb123/Outcraft-UI/catalogue-data/";

export function createLoader(loadJson, { ttl = 300_000, now = Date.now } = {}) {
  let saved;
  let expires = 0;
  let inflight;
  return async () => {
    if (saved && now() < expires) return saved;
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        const catalogue = await loadJson("catalogue.json");
        if (catalogue.schemaVersion !== SCHEMA_VERSION || !/^words-[a-f0-9]{12}\.json$/.test(catalogue.wordfile)) {
          throw new Error("Unrecognized catalogue or semantic data");
        }
        let model;
        try {
          model = await loadJson(catalogue.wordfile);
        } catch (error) {
          if (saved) throw error;
          console.warn("Semantic index unavailable. Serving keyword search until it recovers.");
        }
        saved = createSearch(catalogue, model);
        expires = now() + (model ? ttl : 30_000);
      } catch (error) {
        if (!saved) throw error;
        expires = now() + 30_000;
        console.warn("Catalogue refresh failed. Serving the previous in-memory snapshot.");
      }
      return saved;
    })();
    try {
      return await inflight;
    } finally {
      inflight = undefined;
    }
  };
}

export function remoteRegistry(base = PAGES_URL, mirror, raw = RAW_URL) {
  let readActive;
  async function read(file, host, compressed = false) {
    const path = compressed ? `${file}.gz` : `data/${file}`;
    const response = await fetch(new URL(path, host), { signal: AbortSignal.timeout(7_000), redirect: "error" });
    if (!response.ok) throw new Error(`Catalogue returned HTTP ${response.status}`);
    if (!compressed) return response.json();
    return JSON.parse(gunzipSync(Buffer.from(await response.arrayBuffer()), { maxOutputLength: 20_000_000 }));
  }
  const hosts = [file => read(file, base), file => read(file, raw, true)];
  if (mirror) hosts.push(file => read(file, mirror));
  return createLoader(async file => {
    if (file !== "catalogue.json") return readActive(file);
    let lastError;
    for (const candidate of hosts) {
      try {
        const catalogue = await candidate(file);
        if (catalogue.schemaVersion !== SCHEMA_VERSION) throw new Error("Unsupported catalogue schema");
        readActive = candidate;
        return catalogue;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  });
}

export function summary(row) {
  return {
    id: row.id, title: row.title, description: row.description, library: row.library, category: row.category,
    framework: row.framework, kind: row.kind, license: row.license.id, preview: row.preview.url,
    docs: row.docs, source: row.source.url,
  };
}

export function getComponent(registry, id) {
  const row = registry.items.get(id) ?? [...registry.items.values()].find(item => item.aliases?.some(alias => alias.id === id));
  if (!row) return null;
  const related = [...registry.items.values()].filter(item => item.id !== row.id && item.kind === row.kind && item.family === row.family);
  return { ...row, related: related.slice(0, 16).map(summary) };
}

export function installationPlan(registry, id, rootMetadata) {
  const existing = getComponent(registry, id);
  const row = existing && { ...existing, ...rootMetadata };
  const incompleteMetadata = row?.source.manifest && !row.files.length && !rootMetadata;
  if (!row) return null;
  const visited = new Set();
  const pending = [row];
  const dependencies = new Set();
  const devDependencies = new Set();
  const links = new Set();
  const unresolved = new Set();
  while (pending.length && visited.size < 50) {
    const item = pending.shift();
    if (visited.has(item.id)) continue;
    visited.add(item.id);
    for (const value of item.dependencies) dependencies.add(value);
    for (const value of item.devDependencies) devDependencies.add(value);
    for (const dependency of item.registryDependencies ?? []) {
      const related = registry.items.get(`${item.library}/${dependency}`);
      if (related) pending.push(related);
      else if (/^https:\/\//.test(dependency)) links.add(dependency);
      else unresolved.add(dependency);
    }
  }
  return {
    id: row.id,
    install: row.install,
    license: row.license,
    dependencyScope: row.dependencyScope,
    dependencies: [...dependencies].sort(),
    devDependencies: [...devDependencies].sort(),
    registryItems: [...visited].filter(value => value !== row.id),
    externalRegistryLinks: [...links],
    unresolvedRegistryDependencies: [...unresolved],
    complete: !incompleteMetadata && pending.length === 0 && unresolved.size === 0,
    installationVerified: false,
    ...(row.install.method === "copy-demo" ? { demoFiles: row.files.map(file => ({ file, url: new URL(file, new URL("./demos/originals/", row.preview.url)).href })) } : {}),
    upstreamManifest: row.source.manifest ?? null,
  };
}

export async function currentInstallationPlan(registry, id, refresh = false) {
  const row = registry.items.get(id);
  const manifest = row?.source.manifest;
  if (!manifest || (!refresh && row.files.length)) return installationPlan(registry, id);

  const upstream = new URL(registry.libraries.get(row.library).feed);
  const url = new URL(manifest);
  if (url.protocol !== "https:" || url.origin !== upstream.origin ||
      new URL(".", url).href !== new URL(".", upstream).href) return installationPlan(registry, id);

  let reader;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000), redirect: "error" });
    if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
    reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 512_000) throw new Error("Upstream manifest is too large");
      chunks.push(value);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!/^registry:/.test(data.type ?? "")) throw new Error("Unexpected upstream manifest");
    const list = key => Array.isArray(data[key]) ? data[key].filter(value => typeof value === "string").slice(0, 100) : row[key];
    return installationPlan(registry, id, {
      dependencies: list("dependencies"),
      devDependencies: list("devDependencies"),
      registryDependencies: list("registryDependencies"),
      dependencyScope: "live upstream item manifest",
    });
  } catch {
    const plan = installationPlan(registry, id);
    return { ...plan, liveManifestUnavailable: true };
  } finally {
    await reader?.cancel().catch(() => {});
  }
}
