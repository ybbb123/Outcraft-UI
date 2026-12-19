// Coverage is by exact catalogue ID (not by component family or screenshot).
// A built adapter is a candidate for browser QA, not a claim that every
// interaction, device, theme, or publisher variant has been verified.
const capabilityBlocked = new Set(["shoelace/copy-button", "magic-ui/globe"]);
const documentationOnly = new Set(["mantine/getting-started"]);
const permissive = new Set(["MIT", "Apache-2.0", "ISC", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "Unlicense", "CC0-1.0"]);
export function previewCoverage(catalogue, liveRows) {
  const liveIds = new Set(liveRows.map(({id}) => id));
  const byLibrary = new Map(catalogue.libraries.map(({id,name}) =>
    [id, {id, name, hosted: 0, indexed: 0, missing: []}]));
  const outstanding = { verifiedLicenseNeeded: [], browserCapabilityBlocked: [], externalDataRequired: [], documentationOnly: [], nonVisualUtility: [], upstreamPlaceholder: [], fixtureNotYetVerified: [] };
  for (const {id, library, license} of catalogue.components) {
    const state = byLibrary.get(library);
    if (!state) throw new Error(`Missing library for ${id}`);
    state.indexed += 1;
    if (liveIds.has(id)) state.hosted += 1;
    else {
      state.missing.push(id);
      if (!permissive.has(license?.id)) outstanding.verifiedLicenseNeeded.push(id);
      else if (capabilityBlocked.has(id)) outstanding.browserCapabilityBlocked.push(id);
      else if (documentationOnly.has(id)) outstanding.documentationOnly.push(id);
      // This SSR script configures theme state before paint; it is not a visual widget.
      else if (id === "material-ui/init-color-scheme-script") outstanding.nonVisualUtility.push(id);
      else if (["magic-ui/tweet-card","magic-ui/client-tweet-card"].includes(id)) outstanding.externalDataRequired.push(id);
      // The pinned Base Preview 03 supplier file returns only a title stub.
      else if (id === "shadcn-base/preview-03") outstanding.upstreamPlaceholder.push(id);
      else outstanding.fixtureNotYetVerified.push(id);
    }
  }
  for (const row of byLibrary.values()) row.missing.sort();
  const originalAlternatives = liveRows.filter(row=>row.authorship==="first-party-original")
    .flatMap(row=>(row.alternativesFor??[]).filter(id=>!liveIds.has(id)).map(id=>({indexedId:id,originalId:row.id})));
  const alternativeCoverage = new Set(originalAlternatives.map(row=>row.indexedId)).size;
  return {
    playableListings: liveIds.size + alternativeCoverage,
    playableViaAlternative: alternativeCoverage,
    noHostedOrAlternative: catalogue.components.length - liveIds.size - alternativeCoverage,
    indexed: catalogue.components.length,
    originalsHosted: liveRows.filter(row=>row.authorship==="first-party-original").length,
    upstreamHosted: liveRows.filter(row=>row.authorship!=="first-party-original").length,
    originalAlternatives,
    hosted: liveIds.size,
    unhosted: catalogue.components.length - liveIds.size,
    missingByReason: Object.fromEntries(Object.entries(outstanding).map(([reason, ids]) => [reason, ids.sort()])),
    libraries: [...byLibrary.values()]
      .filter(({indexed}) => indexed)
      .sort((a,b) => a.id.localeCompare(b.id, "en")),
  };
}
