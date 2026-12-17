// Coverage is by exact catalogue ID (not by component family or screenshot).
// A built adapter is a candidate for browser QA, not a claim that every
// interaction, device, theme, or publisher variant has been verified.
export function previewCoverage(catalogue, liveRows) {
  const liveIds = new Set(liveRows.map(({id}) => id));
  const byLibrary = new Map(catalogue.libraries.map(({id,name}) =>
    [id, {id, name, hosted: 0, indexed: 0, missing: []}]));
  for (const {id, library} of catalogue.components) {
    const state = byLibrary.get(library);
    if (!state) throw new Error(`Missing library for ${id}`);
    state.indexed += 1;
    if (liveIds.has(id)) state.hosted += 1;
    else state.missing.push(id);
  }
  for (const row of byLibrary.values()) row.missing.sort();
  return {
    indexed: catalogue.components.length,
    hosted: liveIds.size,
    unhosted: catalogue.components.length - liveIds.size,
    libraries: [...byLibrary.values()]
      .filter(({indexed}) => indexed)
      .sort((a,b) => a.id.localeCompare(b.id, "en")),
  };
}
