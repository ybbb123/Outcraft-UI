// Build authored examples against the official Chakra UI npm release. Do not
// ingest registry code or try to synthesize a demo for an unlisted ID.
import { cp, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";

const groups = {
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
  await cp(resolve(source, "LICENSE.txt"), resolve(output, "LICENSE.txt"));
  await cp(resolve(source, "frame.css"), resolve(output, "frame.css"));
  const entryPoints = {};
  for (const [group, names] of Object.entries(groups)) {
    for (const name of names) {
      entryPoints[name] = resolve(folder, name + ".tsx");
      await writeFile(entryPoints[name], `
        import { useEffect } from "react";
        import { createRoot } from "react-dom/client";
        import { ChakraProvider, defaultSystem } from "@chakra-ui/react";
        import group from "./${group}";
        const Demo = group[${JSON.stringify(name)}];
        function Frame() {
          useEffect(() => {
            const ready = () => {
              if (document.querySelector("#root [data-chakra-demo]")?.firstElementChild &&
                [...document.querySelectorAll('link[rel=stylesheet]')].every(link => link.sheet))
                parent.postMessage("ybc-preview-ready", "*");
            };
            if (document.readyState === "complete") ready();
            else window.addEventListener("load", ready, {once:true});
            return () => window.removeEventListener("load", ready);
          }, []);
          return <ChakraProvider value={defaultSystem}><main data-chakra-demo><Demo/></main></ChakraProvider>;
        }
        createRoot(document.getElementById("root")).render(<Frame/>);
      `);
      assets["chakra/" + name] = { js: "chakra/" + name + ".mjs", css: ["chakra/frame.css"] };
    }
  }
  await build({ entryPoints, outdir: output, entryNames:"[name]", chunkNames:"chunks/[name]-[hash]",
    outExtension:{".js":".mjs"}, bundle:true, minify:true, splitting:true, format:"esm", jsx:"automatic",
    define:{"process.env.NODE_ENV":'"production"'},
  });
}
