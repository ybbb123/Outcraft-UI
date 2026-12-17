// The first visit only needs fields read by the gallery and inspector.
// The durable gallery.json and MCP catalogue preserve publisher metadata.
export function toGalleryEntry(r) {
  return {
    id:r.id, library:r.library, name:r.name, title:r.title, description:r.description,
    category:r.category, family:r.family, terms:r.terms, framework:r.framework, kind:r.kind,
    authorship:r.authorship, alternativesFor:r.alternativesFor,
    preview:{variant:r.preview.variant},
    aliases:r.aliases?.length?r.aliases.map(a=>({id:a.id})):undefined,
    docs:r.docs, source:{manifest:r.source.manifest,raw:r.source.raw,url:r.source.url},
    license:{id:r.license.id,url:r.license.url},
    install:{method:r.install.method,command:r.install.command,base:r.install.base,setup:r.install.method==="recipe"?r.install.setup:undefined},
    dependencies:r.dependencies?.length?r.dependencies:undefined,
    devDependencies:r.devDependencies?.length?r.devDependencies:undefined,
    registryDependencies:r.registryDependencies?.length?r.registryDependencies:undefined,
    registryVariants:r.registryVariants,
  };
}
