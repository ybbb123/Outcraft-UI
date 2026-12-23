// Bundles only authored, allowlisted fixtures; the sync metadata is not executable.
import { mkdir, copyFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { build } from "esbuild";
import fixtures from "../data/base-ui-demos/fixtures.mjs";
const out="dist/demos/base-ui";
const temp=await mkdtemp(".base-previews-");
const entries={}, manifest={};
try {
 await mkdir(out,{recursive:true});
 for(const [name,jsx] of Object.entries(fixtures)){
  const names=new Set([...jsx.matchAll(/<([A-Z][A-Za-z]*)/g)].map(hit=>hit[1]));
  names.delete("ToastExample");
  const toast=name==="toast" ? `function ToastExample(){const manager=Toast.useToastManager();return <><button className="b" onClick={()=>manager.add({title:"Changes saved", description:"Your team can see the latest draft."})}>Show notification</button><Toast.Portal><Toast.Viewport><Toast.ContentWrap /></Toast.Viewport></Toast.Portal></>}`.replace("<Toast.ContentWrap />",`{manager.toasts.map(toast=><Toast.Root key={toast.id} toast={toast} className="box toast"><Toast.Content><Toast.Title/><Toast.Description/><Toast.Close aria-label="Dismiss notification" className="b">Dismiss</Toast.Close></Toast.Content></Toast.Root>)}`) : "";
  const file=temp+"/"+name+".tsx";
  await writeFile(file,`import { useEffect,useState } from "react";import {createRoot} from "react-dom/client";import { ${[...names]} } from "@base-ui/react";${toast}
    function Demo(){const [state,set]=useState(null),[q,query]=useState("");
      useEffect(()=>{const ready=()=>{if(document.querySelector(".frame")?.firstElementChild&&document.querySelector("link[rel=stylesheet]")?.sheet)parent.postMessage("outcraft-preview-ready","*")};if(document.readyState==="complete")ready();else window.addEventListener("load",ready,{once:true})},[]);
      return <main className="frame">${jsx}</main>;
    } createRoot(document.querySelector("#root")).render(<Demo/>);`);
  entries[name]=file;manifest["base-ui/"+name]=name;
 }
 await build({entryPoints:entries,outdir:out,bundle:true,format:"esm",splitting:true,jsx:"automatic",minify:true,outExtension:{".js":".mjs"}});
 await copyFile("data/base-ui-demos/style.css",out+"/frame.css");
 await copyFile("node_modules/@base-ui/react/LICENSE",out+"/LICENSE.txt");
 await writeFile("dist/base-ui-demos.mjs","export default "+JSON.stringify(manifest)+";\n");
} finally {await rm(temp,{recursive:true,force:true});}
