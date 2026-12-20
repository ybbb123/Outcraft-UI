// Pick a compact set of recurring *transitive* imports for preview iframes.
// The browser already discovers direct imports as soon as the entry arrives.
// Use bundler metadata instead of scanning or evaluating generated code.
export function previewModulePreloads(bundle, max = 10) {
  const deepImports = new Map();
  const usage = new Map();
  for (const entry of Object.values(bundle)) {
    if (entry.type !== "chunk" || !entry.isEntry || !/^[a-z0-9-]+\.mjs$/.test(entry.fileName)) continue;
    const seen = new Set([entry.fileName, ...entry.imports]);
    const queue = [...entry.imports];
    const deep = new Set();
    for (let i = 0; i < queue.length; i++) {
      const source = bundle[queue[i]];
      if (source?.type !== "chunk") continue;
      for (const name of source.imports) {
        if (seen.has(name)) continue;
        seen.add(name);
        queue.push(name);
        if (!/^chunk-[A-Za-z0-9_-]+\.mjs$/.test(name) || bundle[name]?.type !== "chunk") continue;
        deep.add(name);
        usage.set(name, (usage.get(name) ?? 0) + 1);
      }
    }
    deepImports.set(entry.fileName.slice(0,-4), deep);
  }
  const files = [...usage].filter(([,count]) => count > 1)
    .sort(([a,ac],[b,bc]) => bc - ac || (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, max).map(([name]) => name);
  const hints = {};
  for (const [entry, imports] of [...deepImports].sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)) {
    const mask = files.reduce((bits,file,i) => imports.has(file) ? bits | (1 << i) : bits, 0);
    if (mask) hints[entry] = mask;
  }
  return { files, hints };
}
