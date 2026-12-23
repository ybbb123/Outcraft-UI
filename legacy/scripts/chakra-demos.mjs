// Build authored examples against the official Chakra UI npm release. Do not
// ingest registry code or try to synthesize a demo for an unlisted ID.
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import { writePreviewNotices } from "./preview-notices.mjs";

const groups = {
  "exact-source": ["navigation-menu","tour"],
  rest: ["calendar","command","password-input","prose","toggle-tip","rich-text-editor"],
  special: ["date-input","date-picker","overlay-manager","toast","tree-view"],
  more: ["bleed","checkbox-card","client-only","empty-state","fieldset","icon-button","link-overlay","qr-code","portal","radiomark","scroll-area","timeline","tooltip","listbox","pagination","tags-input","steps","select","menu","clipboard","drawer","hover-card","file-upload","skip-nav","marquee","carousel","combobox","radio-card","splitter","action-bar","color-picker","environment-provider","code-block","floating-panel"],
  core: ["absolute-center","aspect-ratio","badge","blockquote","box","center","code","container","em","flex","float","for","format-byte","format-number","grid","group","heading","highlight","icon","image","kbd","link","list","locale-provider","mark","presence","separator","show","simple-grid","skeleton","spinner","stack","status","tag","text","theme","visually-hidden","wrap","tabs","accordion"],
  controls: ["alert","avatar","breadcrumb","button","card","checkbox","checkmark","close-button","collapsible","color-swatch","data-list","dialog","editable","field","input","native-select","number-input","pin-input","popover","progress","progress-circle","radio","rating","segmented-control","slider","stat","switch","table","textarea"],
};

export async function buildChakraDemos(working, target, assets) {
  const source = resolve("data/chakra-demos");
  const output = resolve(target, "chakra");
  const folder = resolve(working, "chakra");
  await cp(source, folder, { recursive: true });
  await mkdir(output, { recursive: true });
  for (const file of ["LICENSE.txt","heroicons-LICENSE.txt","lucide-icons-LICENSE.txt"]) await cp(resolve(source,file),resolve(output,file));
  await cp(resolve("node_modules/react-icons/LICENSE"), resolve(output, "react-icons-LICENSE.txt"));
  await cp(resolve(source, "frame.css"), resolve(output, "frame.css"));
  await cp(resolve("node_modules/@tiptap/core/LICENSE.md"),resolve(output,"tiptap-LICENSE.txt"));
  const entryPoints = {};
  for (const [group, names] of Object.entries(groups)) {
    for (const name of names) {
      entryPoints[name] = resolve(folder, name + ".tsx");
      await writeFile(entryPoints[name], `
        import { useEffect } from "react";
        import { createRoot } from "react-dom/client";
        import { ChakraProvider, defaultSystem } from "@chakra-ui/react";
        import group from "./${group}";
        ${group === "exact-source" ? 'import renderSystem from "./upstream/source/system";' : "const renderSystem = defaultSystem;"}
        const Demo = group[${JSON.stringify(name)}];
        function Frame() {
          useEffect(() => {
            let observer;
            const ready = () => {
              const subtree = document.querySelector("#root [data-chakra-demo]");
              const rendered = subtree?.firstElementChild &&
                (!${name === "rich-text-editor"} || subtree.querySelector(".tiptap[contenteditable]"));
              if (rendered && [...document.querySelectorAll('link[rel=stylesheet]')].every(link => link.sheet)) {
                observer?.disconnect();
                parent.postMessage("outcraft-preview-ready", "*");
              } else if (!observer && subtree) {
                observer = new MutationObserver(ready);
                observer.observe(subtree,{childList:true,attributes:true,subtree:true});
              }
            };
            if (document.readyState === "complete") ready();
            else window.addEventListener("load", ready, {once:true});
            return () => { observer?.disconnect(); window.removeEventListener("load", ready); };
          }, []);
          return <ChakraProvider value={renderSystem}><main data-chakra-demo=${JSON.stringify(name)}><Demo/></main></ChakraProvider>;
        }
        createRoot(document.getElementById("root")).render(<Frame/>);
      `);
      assets["chakra/" + name] = { js: "chakra/" + name + ".mjs", css: ["chakra/frame.css"] };
    }
  }
  await build({ entryPoints, outdir: output, entryNames:"[name]", chunkNames:"chunks/[name]-[hash]",
    alias:{"compositions/ui":resolve(folder,"upstream/rich-text")},
    outExtension:{".js":".mjs"}, bundle:true, minify:true, splitting:true, format:"esm", jsx:"automatic",
    define:{"process.env.NODE_ENV":'"production"'},
  });

  // Do not put this trusted top-level fixture in the iframe demo manifest.
  for (const [pkg,version] of [["@chakra-ui/react","3.38.0"],["@ark-ui/react","5.40.0"]]) {
    const meta = JSON.parse(await readFile(resolve("node_modules",pkg,"package.json"),"utf8"));
    if (meta.version !== version || meta.license !== "MIT") throw new Error("Unexpected native download package: "+pkg);
  }
  const {metafile} = await build({entryPoints:[resolve(source,"native-download.tsx")],outdir:output,
    outExtension:{".js":".mjs"},bundle:true,minify:true,format:"esm",jsx:"automatic",target:"es2022",
    legalComments:"eof",metafile:true,define:{"process.env.NODE_ENV":'"production"'}});
  const inputs = Object.fromEntries(Object.values(metafile.outputs)
    .flatMap(file=>Object.entries(file.inputs).filter(([,info])=>info.bytesInOutput>0)));
  await writePreviewNotices(output,"native-download",inputs);
}
