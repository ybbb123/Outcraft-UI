import {isChakraDownloadPreview,isMantineCapabilityPreview} from "../site/native-preview.mjs";

// The first visit only needs fields read by the gallery and inspector.
// The durable gallery.json and MCP catalogue preserve publisher metadata.
export function galleryEntries(rows) {
  const dependencySets = [], indexes = new Map();
  const store = (items) => {
    if (!items?.length) return null;
    const signature = JSON.stringify(items);
    if (!indexes.has(signature)) {
      indexes.set(signature, dependencySets.length);
      dependencySets.push(items);
    }
    return indexes.get(signature);
  };
  return { components: rows.map(row => toGalleryEntry(row, store)), dependencySets };
}

function toGalleryEntry(r, store) {
  const dep = [r.dependencies, r.devDependencies, r.registryDependencies].map(store);
  const nativePin = (isMantineCapabilityPreview(r) || isChakraDownloadPreview(r)) ? {package:r.install.package,version:r.install.version} : {};
  return {
    id:r.id, library:r.library, name:r.name, title:r.title, description:r.description,
    category:r.category, family:r.family, terms:r.terms, framework:r.framework, kind:r.kind,
    authorship:r.authorship, alternativesFor:r.alternativesFor,
    preview:{variant:r.preview.variant},
    aliases:r.aliases?.length?r.aliases.map(a=>({id:a.id})):undefined,
    // source.raw is left to the per-library detail files: the current gallery reads
    // it from there, and clients cached on this file predate the field.
    docs:r.docs, source:{manifest:r.source.manifest,url:r.source.url},
    license:{id:r.license.id,url:r.license.url},
    install:{method:r.install.method,command:r.install.command,base:r.install.base,setup:["recipe","copy-demo"].includes(r.install.method)?r.install.setup:undefined,...nativePin},
    ...(r.install.method === "copy-demo" ? { files:r.files, install:r.install } : {}),
    dep:dep.some(i => i !== null)?dep:undefined,
    registryVariants:r.registryVariants,
  };
}

// Keep the previous entry file for cached clients. The current gallery fetches
// only what search, filters, labels and exact local preview dispatch need.
const browseKeys = [
  "id","library","name","title","description","category","family","terms","framework","kind",
  "authorship","alternativesFor","preview","aliases","license","install",
];

export function splitGalleryEntries(entry) {
  const details = new Map();
  const components = entry.components.map(row => {
    const { source, docs, license, install, registryVariants, dependencies, devDependencies, registryDependencies } = row;
    const chunk = details.get(row.library) ?? {};
    chunk[row.id] = { source, docs, license, install, registryVariants, dependencies, devDependencies, registryDependencies, ...(install.method === "copy-demo" ? { files: row.files } : {}) };
    details.set(row.library, chunk);
    const summary = {
      ...row,
      license: { id: license.id },
      install: install.package && install.version
        ? { method: install.method, package: install.package, version: install.version }
        : undefined,
    };
    const tuple = browseKeys.map(key => summary[key] === undefined ? 0 : summary[key]);
    while (tuple.at(-1) === 0) tuple.pop();
    return tuple;
  });
  return { browse: { ...entry, browseKeys, components }, details };
}
