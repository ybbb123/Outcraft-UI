import { createSearch, SCHEMA_VERSION } from "./search.mjs";

export const PAGES_URL = "https://ybbb123.github.io/ybc-ui-components/";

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

export function remoteRegistry(base = PAGES_URL, mirror) {
  let active = base;
  async function read(file, host) {
    const response = await fetch(new URL(`data/${file}`, host), { signal: AbortSignal.timeout(7_000), redirect: "error" });
    if (!response.ok) throw new Error(`Catalogue returned HTTP ${response.status}`);
    return response.json();
  }
  return createLoader(async file => {
    if (file !== "catalogue.json") return read(file, active);
    try {
      const manifest = await read(file, base);
      active = base;
      return manifest;
    } catch (error) {
      if (!mirror) throw error;
      const manifest = await read(file, mirror);
      active = mirror;
      return manifest;
    }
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

export function installationPlan(registry, id) {
  const row = getComponent(registry, id);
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
    complete: pending.length === 0 && unresolved.size === 0,
    upstreamManifest: row.source.manifest ?? null,
  };
}
