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
    docs:r.docs, source:{manifest:r.source.manifest,raw:r.source.raw,url:r.source.url},
    license:{id:r.license.id,url:r.license.url},
    install:{method:r.install.method,command:r.install.command,base:r.install.base,setup:r.install.method==="recipe"?r.install.setup:undefined,...nativePin},
    dep:dep.some(i => i !== null)?dep:undefined,
    registryVariants:r.registryVariants,
  };
}
