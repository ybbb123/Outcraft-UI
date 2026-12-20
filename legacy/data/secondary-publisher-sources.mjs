// Explicit origin overrides for pinned documented compositions, never inferred
// from synced text. The catalog distinguishes npm components and docs recipes.
const chakraPin = "293136e2a890547e88bb65cf7b3edac71842dd07";
const muiPin = "26b275fd1c8b1ea161031674f217c2cbf9b981eb";
const overrides = {
  "chakra/navigation-menu": {path:"packages/react/src/components/navigation-menu",revision:chakraPin,access:"upstream source build; not exported by @chakra-ui/react@3.38.0",sourceOnly:true,extra:["@ark-ui/react@5.40.0"]},
  "chakra/tour": {path:"packages/react/src/components/tour",revision:chakraPin,access:"upstream source build; not exported by @chakra-ui/react@3.38.0",sourceOnly:true,extra:["@ark-ui/react@5.40.0"]},
  "chakra/calendar": {path:"packages/react/src/components/date-picker",revision:chakraPin,access:"upstream inline DatePicker variant"},
  "chakra/password-input": {path:"apps/compositions/src/ui/password-input.tsx",revision:chakraPin,access:"upstream CLI snippet",command:"npx @chakra-ui/cli snippet add password-input",extra:["react-icons@5.7.0"]},
  "chakra/prose": {path:"apps/compositions/src/ui/prose.tsx",revision:chakraPin,access:"upstream CLI snippet",command:"npx @chakra-ui/cli snippet add prose"},
  "chakra/rich-text-editor": {path:"apps/compositions/src/ui/rich-text-editor.tsx",revision:chakraPin,access:"upstream CLI snippet",command:"npx @chakra-ui/cli snippet add rich-text-editor",extra:["react-icons@5.7.0","@tiptap/react@3.35.2","@tiptap/starter-kit@3.35.2"]},
  "chakra/toggle-tip": {path:"apps/compositions/src/ui/toggle-tip.tsx",revision:chakraPin,access:"upstream CLI snippet",command:"npx @chakra-ui/cli snippet add toggle-tip",extra:["react-icons@5.7.0"]},
  "material-ui/masonry": {path:"packages/mui-lab/src/Masonry",revision:muiPin,access:"upstream MUI Lab component",command:"npm install @mui/lab @mui/material @emotion/react @emotion/styled",extra:["@mui/lab@9.0.0-beta.11"]},
  "material-ui/timeline": {path:"packages/mui-lab/src/Timeline",revision:muiPin,access:"upstream MUI Lab component",command:"npm install @mui/lab @mui/material @emotion/react @emotion/styled",extra:["@mui/lab@9.0.0-beta.11"]},
  "material-ui/menubar": {path:"docs/data/material/components/menubar/demos/Menubar.tsx",revision:muiPin,access:"upstream demo composition (requires source)",extra:["@base-ui/react@1.9.0","@mui/icons-material@9.6.0"]},
  "material-ui/number-field": {path:"docs/data/material/components/number-field/demos/field-demo/NumberField.tsx",revision:muiPin,access:"upstream demo composition (requires source)",extra:["@base-ui/react@1.9.0","@mui/icons-material@9.6.0"]},
  "material-ui/transfer-list": {path:"docs/data/material/components/transfer-list/demos/transfer-list/TransferList.tsx",revision:muiPin,access:"upstream demo composition (requires source)",extra:["@mui/icons-material@9.6.0"]},
};
export function labelSecondaryPublisherSource(row) {
  const entry = overrides[row.id];
  if (!entry || row.source.revision !== entry.revision) return;
  const publisher = row.library === "chakra" ? "chakra-ui/chakra-ui" : "mui/material-ui";
  const view = entry.path.endsWith(".tsx") ? "blob" : "tree";
  Object.assign(row.source, {url:`https://github.com/${publisher}/${view}/${entry.revision}/${entry.path}`,access:entry.access});
  if (entry.sourceOnly) {
    row.install.method = "source";
    row.install.command = `git clone --filter=blob:none https://github.com/${publisher}.git chakra-ui && git -C chakra-ui checkout ${entry.revision}`;
    row.install.notes = "Retrieve publisher source. Not exported by the indexed npm release; requires the upstream source build.";
  } else if (entry.command) row.install.command = entry.command;
  else if (entry.extra && row.library === "material-ui") row.install.command += " " + entry.extra.map(dep=>dep.slice(0,dep.lastIndexOf("@"))).join(" ");
  if (entry.extra) row.dependencies = [...new Set([...row.dependencies,...entry.extra])];
}
