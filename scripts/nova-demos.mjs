// Reviewed, checked-in MIT publisher modules only. No downloaded code at build time.
import { cp, mkdir, mkdtemp, readFile, rm, writeFile, copyFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import { compile } from "tailwindcss";
const variants = ["radix", "base"];
const names = ["alert","alert-dialog","avatar","card","collapsible","empty","kbd","label","popover","progress","radio-group","skeleton","table","toggle","tooltip"];
const source = resolve("data/nova");
const dest = resolve("dist/demos/nova");
const work = await mkdtemp(resolve(".nova-"));
try {
  await cp(source,work,{recursive:true});
  await mkdir(dest,{recursive:true});
  const entries = {};
  const tokens = new Set((await readFile(work+"/fixtures.tsx","utf8")).split(/[\s"`<>]+/));
  await writeFile(work + "/utils.ts", 'import {clsx} from "clsx"; import {twMerge} from "tailwind-merge"; export const cn=(...values)=>twMerge(clsx(values));');
  for (const variant of variants) {
    for (const name of [...names,"button"]) {
      const path = work + "/" + variant + "/" + name + ".tsx";
      const upstream = await readFile(path,"utf8");
      for (const token of upstream.split(/[\s"`<>]+/)) tokens.add(token);
      await writeFile(path,upstream.replaceAll('from "cn"','from "../utils"').replaceAll('from "@/registry/bases/'+variant+'/ui/','from "./'));
    }
    for (const name of names) {
      const key = variant + "-" + name;
      const entry = work + "/" + key + ".tsx";
      entries[key] = entry;
      await writeFile(entry,`import * as C from "./${variant}/${name}";import {Button} from "./${variant}/button";import {fixtures} from "./fixtures";import {createRoot} from "react-dom/client";import {useEffect} from "react";
      let root=document.getElementById("root");const fixture=fixtures[${JSON.stringify(name)}]; const Demo=()=>fixture(C,{Button},${variant==="base"});function Example(){useEffect(()=>{const ready=()=>{if(root.firstElementChild && document.querySelector("link[rel=stylesheet]")?.sheet) parent.postMessage("ybc-preview-ready","*")};if(document.readyState==="complete")ready();else window.addEventListener("load",ready,{once:true});},[]);return <Demo/>};createRoot(root).render(<Example/>);`);

    }
  }
  const styles = await readFile(work+"/nova.css","utf8");
  // Exact upstream sections; we don't compile unrelated application styles.
  const wanted = new Set([...names.filter(name=>name!=="collapsible"),"button"].map(name=>name.replaceAll("-"," ").toLowerCase()));
  const scoped = styles.replace(/^\.style-nova\s*\{|\}\s*$/g,"").split(/(?=\/\* MARK:)/).filter(section=>wanted.has(section.match(/MARK: (.*?) \*\//)?.[1]?.toLowerCase()));
  if (scoped.length !== wanted.size) throw Error("Missing reviewed Nova style section");
  const css = await compile((await readFile("node_modules/tailwindcss/index.css", "utf8"))+"\n"+(await readFile(work+"/tw-animate.css","utf8"))+"\n"+(await readFile(work+"/shadcn-utils.css","utf8"))+"\n"+(await readFile(work+"/theme.css","utf8"))+"\n.style-nova {"+scoped.join("\n")+"}");
  await writeFile(dest + "/frame.css", css.build([...tokens].filter(token=>token.length<800)));
  await build({entryPoints:entries,outdir:dest,format:"esm",bundle:true,splitting:true,jsx:"automatic",minify:true,outExtension:{".js":".mjs"}});
  await Promise.all([
    copyFile(work+"/LICENSE.txt",dest+"/LICENSE-shadcn.txt"),
    copyFile(work+"/TW-ANIMATE-LICENSE.txt",dest+"/LICENSE-tw-animate-css.txt"),
    copyFile("node_modules/@base-ui/react/LICENSE",dest+"/LICENSE-base-ui.txt"),
  ]);
  await writeFile("dist/nova-demos.mjs",`export default ${JSON.stringify(variants.flatMap(k=>names.map(n=>[(k==="radix"?"shadcn":"shadcn-base")+"/"+n,k+"-"+n])).reduce((acc,[id,file])=>({...acc,[id]:file}),{}))};\n`);
} finally { await rm(work,{recursive:true,force:true}); }
