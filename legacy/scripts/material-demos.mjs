// Explicit local fixtures, never sourced from synced descriptions or docs-page JS.
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { build } from "esbuild";

const groups = {
  rest: "masonry menubar number-field timeline transfer-list",
  inputs: "autocomplete button button-group checkbox chip floating-action-button radio-button rating select slider switch text-field textarea-autosize toggle-button",
  display: "alert avatar badge box card container css-baseline divider grid image-list list no-ssr paper progress skeleton stack table typography use-media-query",
  navigation: "accordion app-bar bottom-navigation breadcrumbs link pagination stepper tabs",
  overlays: "backdrop click-away-listener dialog drawer menu modal popover popper portal snackbar speed-dial tooltip",
};
export async function buildMaterialDemos(target) {
  const assets = {};
  const src = resolve("data/material-demos");
  const outdir = resolve(target, "material-ui");
  const { rows } = JSON.parse(gunzipSync(Buffer.from(await readFile("data/snapshots/material-ui.json.gz.b64", "utf8"), "base64")));
  const catalog = new Set(rows.map(r => r.name));
  await mkdir(outdir,{recursive:true});
  await cp(resolve(src,"frame.css"),resolve(outdir,"frame.css"));
  await cp(resolve("node_modules/@mui/material/LICENSE"),resolve(outdir,"LICENSE.txt"));
  for (const title of ["lab", "icons-material"]) await cp(resolve("node_modules/@mui",title,"LICENSE"),resolve(outdir,title+"-LICENSE.txt"));
  const entries = new Map();
  for (const [group, ids] of Object.entries(groups)) for (const id of ids.split(" ")) {
    if (!catalog.has(id)) throw new Error("Unknown Material UI row: " + id);
    entries.set(id,{group});
    assets["material-ui/"+id] = {js:"material-ui/"+id+".mjs",css:["material-ui/frame.css"]};
  }
  await build({
    entryPoints:[...entries.keys()].map(id=>({in:"material-frame:"+id,out:id})),
    outdir, outExtension:{".js":".mjs"}, bundle:true, minify:true, splitting:true,
    format:"esm", jsx:"automatic",legalComments:"linked",
    plugins:[{name:"local-material-fixture",setup(b){
      b.onResolve({filter:/^material-frame:/},args=>({path:args.path,namespace:"material-fixture"}));
      b.onLoad({filter:/.*/,namespace:"material-fixture"},args=>{
        const id=args.path.slice("material-frame:".length);
        const {group}=entries.get(id);
        return {loader:"tsx",resolveDir:src,contents:`
          import {useEffect} from "react";
          import {createRoot} from "react-dom/client";
          import {ThemeProvider, createTheme} from "@mui/material/styles";
          import {demo_${id.replaceAll("-","_")} as Demo} from "./${group}";
          const theme=createTheme({typography:{fontFamily:"system-ui,sans-serif"}});
          function Frame(){
            useEffect(()=>{const frame=requestAnimationFrame(()=>parent.postMessage("outcraft-preview-ready","*"));return ()=>cancelAnimationFrame(frame)},[]);
            return <ThemeProvider theme={theme}><main className="material-fixture" data-group=${JSON.stringify(group)} data-fixture=${JSON.stringify(id)}><Demo/></main></ThemeProvider>;
          }
          createRoot(document.getElementById("root")).render(<Frame/>);
        `};
      });
    }}]
  });
  return assets;
}

const assets = await buildMaterialDemos(resolve("dist/demos/pinned"));
await writeFile("dist/material-demos.mjs", `export default ${JSON.stringify(assets)};\n`);
