// No registry or network code is evaluated. This builds a fixed, reviewed set from ibelick/motion-primitives.
import {cp,mkdir,readFile,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {build} from "esbuild";
import {compile} from "tailwindcss";
import {gunzipSync} from "node:zlib";

const revision="120f64f6ca60348e251f929e9c81f11ccbe45eda";
const ids=("accordion animated-background animated-group animated-number border-trail carousel cursor dialog disclosure dock glow-effect image-comparison in-view magnetic morphing-dialog morphing-popover progressive-blur scroll-progress spinning-text spotlight text-effect text-loop text-morph text-roll text-scramble text-shimmer-wave text-shimmer tilt toolbar-dynamic transition-panel infinite-slider sliding-number toolbar-expandable").split(" ");
const src=resolve("data/motion-primitive-demos");
const outdir=resolve("dist/demos/pinned/motion-primitives");
const {rows}=JSON.parse(gunzipSync(Buffer.from(await readFile("data/snapshots/motion-primitives.json.gz.b64","utf8"),"base64")));
const known=new Set(rows.filter(row=>row.source.revision===revision).map(r=>r.name));
if(ids.some(id=>!known.has(id)))throw Error("Motion Primitives fixture identity or pin changed.");
await mkdir(outdir,{recursive:true});
await cp(src+"/LICENSE.txt",outdir+"/LICENSE.txt");
for(const notice of ["REACT-SPECTRUM-LICENSE","REACT-SPECTRUM-NOTICE","REACT-USE-MEASURE-LICENSE","DEBOUNCE-LICENSE"]) await cp(src+"/vendor/"+notice+".txt",outdir+"/"+notice+".txt");
const base=await readFile("data/preview-sources/base.css","utf8");
const theme=await readFile("node_modules/tailwindcss/index.css","utf8");
const sources=await Promise.all(ids.flatMap(id=>[src+"/demos/"+id+".tsx",src+"/core/"+id+".tsx"]).map(file=>readFile(file,"utf8")));
const tokens=sources.join("\n").split(/[\s"`<>]+/).filter(x=>x.length<900);
const css=await compile(theme+"\n"+base+"\n#root{grid-template-columns:minmax(0,1fr)}.frame-motion-primitives[data-id=infinite-slider]{width:min(244px,100%);overflow:hidden}.frame-motion-primitives{width:min(100%,272px);position:relative;margin:auto}.frame-motion-primitives[data-id=toolbar-dynamic],.frame-motion-primitives[data-id=dock],.frame-motion-primitives[data-id=toolbar-expandable]{min-height:120px}.frame-motion-primitives[data-id=toolbar-dynamic]>div{left:50%;translate:-50%}.frame-motion-primitives[data-id=toolbar-dynamic] [style*='300px']{max-width:calc(100vw - 22px)}");
await writeFile(outdir+"/frame.css",css.build(tokens));
await build({
 entryPoints:ids.map(id=>({in:"motion-primitive-frame:"+id,out:id})),outdir,
 outExtension:{".js":".mjs"},bundle:true,minify:true,splitting:true,format:"esm",jsx:"automatic",legalComments:"linked",
 alias:{"react-use-measure":src+"/vendor/react-use-measure.ts","debounce":src+"/vendor/debounce.cjs","@/components/core":src+"/core","@/lib/utils":src+"/lib/utils.ts","@/hooks":src+"/hooks"},
 plugins:[{name:"reviewed-motion-primitive-fixture",setup(b){
   b.onResolve({filter:/^motion-primitive-frame:/},args=>({path:args.path,namespace:"motion-primitive-frame"}));
   b.onLoad({filter:/.*/,namespace:"motion-primitive-frame"},args=>{
     const id=args.path.slice("motion-primitive-frame:".length);
     return {loader:"tsx",resolveDir:src,contents:`
       import {useEffect} from "react";
       import {createRoot} from "react-dom/client";
       import {MotionConfig} from "motion/react";
       import Demo from "./demos/${id}";
       function Frame(){
        useEffect(()=>{const f=requestAnimationFrame(()=>parent.postMessage("outcraft-preview-ready","*"));return()=>cancelAnimationFrame(f)},[]);
        return <MotionConfig reducedMotion="user"><main className="frame-motion-primitives" data-id=${JSON.stringify(id)}><Demo/></main></MotionConfig>;
       }
       createRoot(document.getElementById("root")).render(<Frame/>);
     `};
   });
 }}]
});
const assets=Object.fromEntries(ids.map(id=>["motion-primitives/"+id,{js:"motion-primitives/"+id+".mjs",css:["motion-primitives/frame.css"]}]));
await writeFile("dist/motion-primitive-demos.mjs",`export default ${JSON.stringify(assets)};\n`);
