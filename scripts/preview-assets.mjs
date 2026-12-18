import { readFile, writeFile } from "node:fs/promises";
import { posix } from "node:path";

// Generated bundles have static / relative import edges named chunk-*.mjs.
// Add exact first-hop and shared runtime bytes to the iframe's own preload
// queue, rather than fetching a copy into the catalogue's execution context.
export async function buildPreviewAssets(dist, rows, example) {
  const root = new URL("demos/", dist).href;
  const records = {};
  const inspect = new Map();
  const modules = async path => {
    if (!inspect.has(path)) inspect.set(path, (async () => {
      const input = await readFile(new URL(path, root), "utf8").catch(() => "");
      const deps = [...input.matchAll(/(?:from\s*|\bimport\s*)["'](\.\/?(?:[\w.-]+\/)*chunk-[a-zA-Z0-9_-]+\.mjs)["']/g)]
        .map(m => posix.normalize(posix.join(posix.dirname(path), m[1])))
        .filter(dep => !dep.startsWith("../") && dep !== path);
      return { deps: [...new Set(deps)], bytes: input.length };
    })());
    return inspect.get(path);
  };
  for (const row of rows) {
    const html = example(row);
    const source = html?.match(/<script type="module"[^>]* src="([^"]+\.mjs)"/)?.[1];
    if (!source?.startsWith(root)) continue;
    // Packages already carrying optimized hints keep them. No extra blanket
    // preloads for all their dependencies.
    if (html.includes('rel="modulepreload"')) continue;
    const path = source.slice(root.length);
    if (!/^(?:[a-z0-9_.-]+\/)*[a-z0-9_.-]+\.mjs$/i.test(path)) continue;
    const seen = new Set();
    let current = (await modules(path)).deps;
    for (let depth = 0; depth < 3 && current.length && seen.size < 24; depth++) {
      const upcoming = [];
      for (const dep of current) {
        if (seen.has(dep)) continue;
        seen.add(dep);
        upcoming.push(...(await modules(dep)).deps);
      }
      current = upcoming;
    }
    const chunks = [...seen];
    const sizes = new Map(await Promise.all(chunks.map(async dep => [dep,(await modules(dep)).bytes])));
    // Early delivery of the substantial runtime chunks has more impact than
    // broad preloading of every leaf. Let the browser discover small leaves.
    const hints = chunks.filter(dep => sizes.get(dep) >= 4096)
      .sort((a,b) => sizes.get(b) - sizes.get(a)).slice(0, 4);
    if (hints.length) records[path] = hints;
  }
  // Compact repeated package graphs shared by multiple fixture entries.
  const dictionary = [];
  const variants = new Map();
  const entries = Object.fromEntries(Object.entries(records).map(([path, hints]) => {
    const key = JSON.stringify(hints);
    if (!variants.has(key)) { variants.set(key, dictionary.length); dictionary.push(hints); }
    return [path, variants.get(key)];
  }));
  await writeFile(new URL("preview-assets.mjs", dist),
    'export default ' + JSON.stringify([entries, dictionary]) + ';\n');
}
