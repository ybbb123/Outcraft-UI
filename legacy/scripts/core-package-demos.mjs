// Build allowlisted, authored fixtures with the installed, pinned upstream packages.
// The synced catalogue is never a source of executable code.
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { headless } from "../data/package-demos/headless.mjs";
import { themes } from "../data/package-demos/themes.mjs";
const out = "dist/demos/core/";
const temp = await mkdtemp(".core-demos-");
const lanes = [
  {library:"headless-ui",source:"@headlessui/react",alias:"H",fixture:headless,style:["headless.css"]},
  {library:"radix-themes",source:"@radix-ui/themes",alias:"T",fixture:themes,style:["radix-themes.css","themes.css"]},
];
const mapped = {};
try {
  await mkdir(out,{recursive:true});
  for(const {library,source,alias,fixture,style} of lanes){
    const entryPoints = {};
    for(const [name,jsx] of Object.entries(fixture)){
      const id=library+"-"+name;
      const jsxView=alias==="T"?'<T.Theme accentColor="iris" className="pkg-theme"><section className="frame">'+jsx+'</section></T.Theme>':'<section className="frame">'+jsx+'</section>';
      const file=temp+"/"+id+".tsx";
      await writeFile(file,`import { useState,useEffect } from "react";import {createRoot} from "react-dom/client";import * as ${alias} from "${source}";function Demo(){const [state,set]=useState(null),[q,query]=useState("");useEffect(()=>{const ready=()=>{if(document.querySelector(".frame")?.firstElementChild&&[...document.querySelectorAll("link[rel=stylesheet]")].every(x=>x.sheet))parent.postMessage("outcraft-preview-ready","*")};if(document.readyState==="complete")ready();else window.addEventListener("load",ready,{once:true})},[]);return(${jsxView})}createRoot(document.querySelector("#root")).render(<Demo/>);`);
      entryPoints[id]=file;
      mapped[library+"/"+name]={js:id+".mjs",style};
    }
    await build({entryPoints,outdir:out,bundle:true,format:"esm",minify:true,splitting:true,jsx:"automatic",chunkNames:library+"-[hash]",outExtension:{".js":".mjs"},logLevel:"warning"});
    await copyFile("node_modules/"+source+"/LICENSE",out+library+"-license.txt");
  }
  await Promise.all([copyFile("data/package-demos/headless.css",out+"headless.css"),copyFile("data/package-demos/themes.css",out+"themes.css"),copyFile("node_modules/@radix-ui/themes/styles.css",out+"radix-themes.css")]);
  await writeFile("dist/core-package-demos.mjs","export default "+JSON.stringify(mapped)+";\n");
} finally {await rm(temp,{recursive:true,force:true});}
