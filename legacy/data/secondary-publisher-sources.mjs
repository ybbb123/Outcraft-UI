// Explicit origin overrides for documented compositions, never inferred from
// synced text. The catalog distinguishes npm components and docs recipes.
// Paths apply at whatever upstream commit the sync indexed (the paths were
// verified to exist there). `sourceOnly` is a claim about one npm release, so it
// holds only while the indexed release is the one it was checked against.
const chakraRelease = "@chakra-ui/react@3.38.0";
const overrides = {
  "chakra/navigation-menu": {path:"packages/react/src/components/navigation-menu",access:"upstream source build; not exported by @chakra-ui/react@3.38.0",sourceOnly:chakraRelease,extra:["@ark-ui/react@5.40.0"]},
  "chakra/tour": {path:"packages/react/src/components/tour",access:"upstream source build; not exported by @chakra-ui/react@3.38.0",sourceOnly:chakraRelease,extra:["@ark-ui/react@5.40.0"]},
  "chakra/calendar": {path:"packages/react/src/components/date-picker",access:"upstream inline DatePicker variant"},
  "chakra/password-input": {path:"apps/compositions/src/ui/password-input.tsx",access:"upstream CLI snippet",command:"npx @chakra-ui/cli snippet add password-input",extra:["react-icons@5.7.0"]},
  "chakra/prose": {path:"apps/compositions/src/ui/prose.tsx",access:"upstream CLI snippet",command:"npx @chakra-ui/cli snippet add prose"},
  "chakra/rich-text-editor": {path:"apps/compositions/src/ui/rich-text-editor.tsx",access:"upstream CLI snippet",command:"npx @chakra-ui/cli snippet add rich-text-editor",extra:["react-icons@5.7.0","@tiptap/react@3.35.2","@tiptap/starter-kit@3.35.2"]},
  "chakra/toggle-tip": {path:"apps/compositions/src/ui/toggle-tip.tsx",access:"upstream CLI snippet",command:"npx @chakra-ui/cli snippet add toggle-tip",extra:["react-icons@5.7.0"]},
  "material-ui/masonry": {path:"packages/mui-lab/src/Masonry",access:"upstream MUI Lab component",command:"npm install @mui/lab @mui/material @emotion/react @emotion/styled",extra:["@mui/lab@9.0.0-beta.11"]},
  "material-ui/timeline": {path:"packages/mui-lab/src/Timeline",access:"upstream MUI Lab component",command:"npm install @mui/lab @mui/material @emotion/react @emotion/styled",extra:["@mui/lab@9.0.0-beta.11"]},
  "material-ui/menubar": {path:"docs/data/material/components/menubar/demos/Menubar.tsx",access:"upstream demo composition (requires source)",extra:["@base-ui/react@1.9.0","@mui/icons-material@9.6.0"]},
  "material-ui/number-field": {path:"docs/data/material/components/number-field/demos/field-demo/NumberField.tsx",access:"upstream demo composition (requires source)",extra:["@base-ui/react@1.9.0","@mui/icons-material@9.6.0"]},
  "material-ui/transfer-list": {path:"docs/data/material/components/transfer-list/demos/transfer-list/TransferList.tsx",access:"upstream demo composition (requires source)",extra:["@mui/icons-material@9.6.0"]},
};
export function labelSecondaryPublisherSource(row) {
  const entry = overrides[row.id];
  const revision = row.source?.revision;
  if (!entry || !revision) return;
  const publisher = row.library === "chakra" ? "chakra-ui/chakra-ui" : "mui/material-ui";
  const view = entry.path.endsWith(".tsx") ? "blob" : "tree";
  Object.assign(row.source, {url:`https://github.com/${publisher}/${view}/${revision}/${entry.path}`,access:entry.access});
  const release = `${row.install.package}@${row.install.version}`;
  if (entry.sourceOnly && release !== entry.sourceOnly)
    console.warn(`${row.id}: indexed ${release}, but its source-only label was checked against ${entry.sourceOnly}. Re-check whether the new release exports it, then update data/secondary-publisher-sources.mjs.`);
  else if (entry.sourceOnly) {
    row.install.method = "source";
    row.install.command = `git clone --filter=blob:none https://github.com/${publisher}.git ${publisher.split("/")[1]} && git -C ${publisher.split("/")[1]} checkout ${revision}`;
    row.install.notes = "Retrieve publisher source. Not exported by the indexed npm release; requires the upstream source build.";
  } else if (entry.command) row.install.command = entry.command;
  else if (entry.extra && row.library === "material-ui") row.install.command += " " + entry.extra.map(dep=>dep.slice(0,dep.lastIndexOf("@"))).join(" ");
  if (entry.extra) row.dependencies = [...new Set([...row.dependencies,...entry.extra])];
}
