// Compile audited, checked-in shadcn-vue SFCs only; sync remains metadata-only.
import { cp, copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "vite";
import vue from "@vitejs/plugin-vue";
import { compile } from "tailwindcss";
import { blockEntries } from "../data/shadcn-vue-demos/block-entries.mjs";
import fixtures from "../data/shadcn-vue-demos/fixtures.mjs";
import { previewModulePreloads } from "./preview-module-preloads.mjs";
const source = resolve("data/shadcn-vue-demos");
const out = resolve("dist/demos/shadcn-vue");
const work = await mkdtemp(resolve(".shadcn-vue-"));
const centered = new Set(["alert-dialog","aspect-ratio","avatar","badge","button","button-group","card","carousel","checkbox","collapsible","context-menu","dialog","drawer","dropdown-menu","hover-card","kbd","popover","sheet","spinner","switch","toggle","toggle-group","tooltip"]);
const input = {}, manifest = {};
try {
 await cp(source,work,{recursive:true});
 await mkdir(out,{recursive:true});
 // These publisher examples run in an opaque frame: don't read or write
 // preferences that would throw SecurityError. Work only in the temporary copy.
 const adapt = async (path, replacements) => {
   const file=work+"/"+path;
   let code=await readFile(file,"utf8");
   for(const [before,after] of replacements){
     if(!code.includes(before))throw Error("Pinned preview adaptation marker changed: "+path);
     code=code.replaceAll(before,after);
   }
   await writeFile(file,code);
 };
 await adapt("ui/sidebar/SidebarProvider.vue",[
   ['defaultOpen: !defaultDocument?.cookie.includes(`${SIDEBAR_COOKIE_NAME}=false`)', 'defaultOpen: true'],
   ['document.cookie = `${SIDEBAR_COOKIE_NAME}=${open.value}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`','// Preview preferences stay in Vue state.'],
 ]);
 await adapt("ui/sonner/Sonner.vue",[['useColorMode()', 'useColorMode({ storageKey: null })']]);
 for(const c of ["ChartAreaInteractive","ChartBarInteractive","ChartLineInteractive"]){
   await adapt("charts/"+c+".vue",[['<script setup lang="ts">','<script setup lang="ts">\nimport {ref,computed} from "vue";']]);
 }
 await adapt("charts/ChartDemo.vue",[[':x="(d: Data) => d.month"', ':x="(d: Data) => chartData.indexOf(d)"'],
   [':tick-format="(value: string) => value.slice(0, 3)"', ':tick-format="(value: number) => chartData[value]?.month.slice(0, 3) ?? \'\'" :tick-values="[0,1,2,3,4,5]"'],
 ]);

 const packageRoots = new Set();
 let preloads = { files: [], hints: {} };
 const exports = new Map();
 const tokens = new Set();
 const addTokens = text => {
   for (const token of text.split(/[\s"`<>]+/)) if(token.length<800)tokens.add(token);
 };
 for(const dir of await readdir(work+"/ui")){
   const files=await readdir(work+"/ui/"+dir);
   for(const file of files.filter(name=>/\.(?:vue|ts)$/.test(name))){
     const text=await readFile(work+"/ui/"+dir+"/"+file,"utf8");
     addTokens(text);
     if(file==="index.ts" && dir==="form")exports.set("FormField",dir);
     if(file==="index.ts") for(const hit of text.matchAll(/^export \{ default as (\w+) \} from/gm))exports.set(hit[1],dir);
   }
 }
 await writeFile(work+"/utils.ts",'import {clsx} from "clsx";import {twMerge} from "tailwind-merge";export function cn(...values){return twMerge(clsx(values))}');
 for(const [name,html] of Object.entries(fixtures)){
   addTokens(html);
   const names = new Set([...html.matchAll(/<([A-Z][\w]*)/g)].map(hit=>hit[1]));
   const imports = [...names].map(n=>{
     if(!exports.has(n))throw Error("No vendored publisher export for "+n+" in "+name);
     return `import {${n}} from "./ui/${exports.get(n)}";`;
   }).join("\n");
   const file = work+"/"+name;
   const setup = {
     'code-block':`import {useHighlightedCode} from "./ui/code-block";const numbered=ref(true), code="const count = ref(2);\\nconst total = computed(() => count.value * 2);";const highlighted=useHighlightedCode(code,"typescript");`,
     calendar:'import {CalendarDate} from "@internationalized/date";',
     "range-calendar":'import {CalendarDate} from "@internationalized/date";',
     form:'import {useForm} from "vee-validate";const {validate}=useForm();',
     questionnaire:'const question=ref("priority");const questions=[{name:"priority",required:true,choices:[{value:"search"},{value:"docs"}]},{name:"timing",choices:[{value:"now"}]}];',
     sonner:'import {toast} from "vue-sonner";',
   }[name] ?? "";
   await writeFile(file+".vue",`<script setup lang="ts">
import {ref} from "vue";
${imports}
${setup}
const status=ref(""), percent=ref(30), step=ref(1), tags=ref(["design"]), slider=ref([40]);
</script>
<template><main class="vue-frame" data-align="${centered.has(name)?"center":"stretch"}">${html}</main></template>`);
   await writeFile(file+".js",`import {createApp,nextTick} from "vue";import Demo from "./${name}.vue";createApp(Demo).mount("#root");await nextTick();let attempts=0;const ready=()=>{const hasColors=${name!=="code-block"}||document.querySelector('[data-slot="code-block-line"] span[style*="--shiki-light"]');if(hasColors&&document.querySelector(".vue-frame")?.firstElementChild&&document.querySelector("link[rel=stylesheet]")?.sheet){parent.postMessage("outcraft-preview-ready","*");return}if(++attempts<240)requestAnimationFrame(ready)};if(document.readyState==="complete")ready();else window.addEventListener("load",ready,{once:true});`);
   input[name]=file+".js";
   manifest["shadcn-vue/"+name]=name;
 }
 for(const chart of (await readdir(work+"/charts")).filter(name=>/^Chart[A-Za-z]+\.vue$/.test(name))){
   const name=chart==="ChartDemo.vue"?"chart":chart.replace(/\.vue$/,"").replace(/([a-z])([A-Z])/g,"$1-$2").toLowerCase();
   addTokens(await readFile(work+"/charts/"+chart,"utf8"));
   const file=work+"/"+name+".js";
   await writeFile(file,`import {createApp,nextTick} from "vue";import Demo from "./charts/${chart}";
     const root=document.querySelector("#root");root.classList.add("vue-chart");createApp(Demo).mount(root);
     await nextTick();
     let ticks=0;const ready=()=>{if(document.querySelector('svg[data-vis-xy-container] path,svg[data-vis-single-container] path,[data-vis-xy-container] svg path,[data-vis-single-container] svg path,[data-vis-xy-container] svg rect')&&document.querySelector('link[rel=stylesheet]')?.sheet){parent.postMessage("outcraft-preview-ready","*");return}if(++ticks<180)requestAnimationFrame(ready)};
     if(document.readyState==="complete")ready();else window.addEventListener("load",ready,{once:true});`);
   input[name]=file;manifest["shadcn-vue/"+name]=name;
 }
 // SFCs and the neutral SVG are the exact published block sources at the pinned revision.
 // Local adjustments apply only to the temporary build: protect opaque-frame
 // credentials/navigation, resolve the licensed publisher placeholder, and
 // let the upstream AvatarFallback render instead of republishing a portrait.
 await writeFile(work+"/tsconfig.json",JSON.stringify({compilerOptions:{
   target:"ESNext",module:"ESNext",moduleResolution:"Bundler",baseUrl:".",
   paths:{"@/registry/new-york-v4/ui/*":["ui/*"],"@/registry/new-york-v4/blocks/*":["blocks/*"],"~/registry/new-york-v4/blocks/*":["blocks/*"]},
 }}));
 await adapt("blocks/dashboard-01/components/ChartAreaInteractive.vue",[
   ['<script setup lang="ts">','<script setup lang="ts">\nimport {ref,computed} from "vue";'],
 ]);
 await adapt("blocks/dashboard-01/components/DataTable.vue",[
   ['<script setup lang="ts">','<script setup lang="ts">\nimport {ref,h} from "vue";'],
 ]);
 await adapt("blocks/sidebar-16/components/SiteHeader.vue",[
   ['@click="toggleSidebar"','aria-label="Toggle Sidebar" @click="toggleSidebar"'],
 ]);
 await adapt("blocks/products-01/components/ProductsTable.vue",[
   ['class="flex items-center justify-between gap-4"','class="flex flex-wrap items-center justify-between gap-4"'],
   ['class="flex items-center gap-2 **:data-[slot=button]:size-8','class="flex flex-wrap items-center gap-2 min-w-0 **:data-[slot=button]:size-8'],
 ]);
 const placeholder = "data:image/svg+xml;base64,"+(await readFile(work+"/blocks/placeholder.svg")).toString("base64");
 for(const name of blockEntries){
   const dir=work+"/blocks/"+name;
   for(const f of (await readdir(dir,{recursive:true})).filter(f=>/\.(?:vue|ts)$/.test(f))){
     const path=dir+"/"+f;
     const code=await readFile(path,"utf8");
     addTokens(code);
     const local=code.replaceAll('src="/placeholder.svg"','src="'+placeholder+'"')
       .replaceAll('<AvatarImage :src="user.avatar" :alt="user.name" />','');
     if(local!==code)await writeFile(path,local);
   }
   const file=work+"/"+name+".js";
   await writeFile(file,`import {createApp,nextTick} from "vue";import Demo from "./blocks/${name}/page.vue";import {keepBlockLocal} from "./block-frame.mjs";
     const root=document.querySelector("#root");root.classList.add("vue-block");root.dataset.block=${JSON.stringify(name)};
     createApp(Demo).mount(root);keepBlockLocal();await nextTick();
     let ticks=0;
     const ready=()=>{const hasChart=root.dataset.block!=="dashboard-01"||root.querySelector("[data-vis-xy-container] svg path");if(root.firstElementChild?.textContent?.trim()&&hasChart&&document.querySelector("link[rel=stylesheet]")?.sheet){parent.postMessage("outcraft-preview-ready","*");return}if(++ticks<180)requestAnimationFrame(ready)};
     if(document.readyState==="complete")ready();else window.addEventListener("load",ready,{once:true});`);
   input[name]=file;
   manifest["shadcn-vue/"+name]=name;
 }
 const css=await compile((await readFile("node_modules/tailwindcss/index.css","utf8"))+"\n"+(await readFile("data/nova/tw-animate.css","utf8"))+"\n"+(await readFile(source+"/theme.css","utf8")));
 await writeFile(out+"/frame.css",css.build([...tokens]));
 await build({root:work,configFile:false,publicDir:false,base:"./",logLevel:"warn",
   plugins:[vue(),{name:"outcraft-vue-bundle-notices",generateBundle(_options,bundle){
     preloads = previewModulePreloads(bundle);
     for(const chunk of Object.values(bundle)) if(chunk.type==="chunk"){
       for(const id of Object.keys(chunk.modules)){
         if(!id.startsWith("/"))continue;
         const marker="/node_modules/";
         const pos=id.lastIndexOf(marker);
         if(pos===-1)continue;
         const segments=id.slice(pos+marker.length).split("/");
         const count=segments[0].startsWith("@")?2:1;
         packageRoots.add(id.slice(0,pos+marker.length)+segments.slice(0,count).join("/"));
       }
     }
   }}],resolve:{alias:{"@/registry/new-york-v4/ui":work+"/ui","@/registry/new-york-v4/blocks":work+"/blocks","~/registry/new-york-v4/blocks":work+"/blocks",cn:work+"/utils.ts"}},
   build:{target:"esnext",outDir:out,emptyOutDir:false,rollupOptions:{input,output:{entryFileNames:"[name].mjs",chunkFileNames:"chunk-[hash].mjs",assetFileNames:"[name]-[hash][extname]"}}}
 });
 await Promise.all([
   copyFile(source+"/LICENSE.txt",out+"/LICENSE.txt"),
   copyFile("node_modules/reka-ui/LICENSE",out+"/LICENSE-reka.txt"),
   copyFile("node_modules/@lucide/vue/LICENSE",out+"/LICENSE-lucide.txt"),
   copyFile("data/nova/TW-ANIMATE-LICENSE.txt",out+"/LICENSE-tw-animate.txt"),
   copyFile("data/local-demos/shadcn/EMBLA-LICENSE.md",out+"/LICENSE-embla.txt"),
   copyFile(source+"/blocks/DND-KIT-LICENSE.txt",out+"/LICENSE-dnd-kit.txt"),
   ...["dnd-kit-vue","@tabler/icons-vue","@tanstack/vue-table"].map(name=>copyFile("node_modules/"+name+"/LICENSE",out+"/LICENSE-"+name.replace(/[^a-z0-9-]/g,"-").replace(/^-/,"")+".txt")),
   ...["@unovis/vue","@unovis/ts","vee-validate","vue-input-otp","vue-sonner","@internationalized/date"].map(name=>copyFile("node_modules/"+name+"/LICENSE",out+"/LICENSE-"+name.replace(/[\/@]+/g,"-").replace(/^-/,"")+".txt"))
 ]);
 // Archive notices for package code actually emitted, including chart dependencies.
 const notices = [];
 for(const root of [...packageRoots].sort()){
   const metadata=JSON.parse(await readFile(root+"/package.json","utf8"));
   if(metadata.private && !metadata.license)continue;
   const names=(await readdir(root)).filter(name=>/^(?:licen[cs]e|notice|copying|copyright)(?:[. _-].*)?$/i.test(name)).sort();
   const texts=[];
   for(const name of names){
     const value=await readFile(root+"/"+name,"utf8").catch(error=>{if(error.code==="EISDIR")return "";throw error});
     if(value)texts.push(name+"\n"+value.trim());
   }
   notices.push(metadata.name+" "+metadata.version+" ("+(metadata.license??"see notice")+")\n"+texts.join("\n\n"));
 }
 if(notices.length)await writeFile(out+"/THIRD-PARTY-NOTICES.txt",notices.join("\n\n---\n\n")+"\n");
 await writeFile("dist/shadcn-vue-demos.mjs","export default "+JSON.stringify(manifest)+";\nexport const preloads = "+JSON.stringify(preloads)+";\n");
} finally {await rm(work,{recursive:true,force:true});}
