import {cp,mkdir,readFile,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {gunzipSync} from "node:zlib";
import {build} from "esbuild";

// Static, reviewed IDs; publisher metadata is never executed.
const ids="accordion alert-dialog aspect-ratio avatar checkbox collapsible context-menu dialog dropdown-menu form hover-card label menubar navigation-menu one-time-password-field password-toggle-field popover progress radio-group scroll-area select separator slider switch tabs toast toggle toggle-group toolbar tooltip".split(" ");
const src=resolve("data/radix-demos"),outdir=resolve("dist/demos/pinned/radix");
const {rows}=JSON.parse(gunzipSync(Buffer.from(await readFile("data/snapshots/radix.json.gz.b64","utf8"),"base64")));
const catalog=new Set(rows.map(r=>r.name));
const version=JSON.parse(await readFile("node_modules/radix-ui/package.json","utf8")).version;
const pkg=JSON.parse(await readFile("package.json","utf8"));
if(version!==pkg.devDependencies["radix-ui"]||ids.some(x=>!catalog.has(x))) throw Error("Unmatched Radix revision or catalog ID.");
await mkdir(outdir,{recursive:true});
await cp(resolve(src,"frame.css"),resolve(outdir,"frame.css"));
await cp(resolve("node_modules/radix-ui/LICENSE"),resolve(outdir,"LICENSE.txt"));
await build({
 entryPoints:ids.map(id=>({in:"radix-frame:"+id,out:id})),
 outdir,outExtension:{".js":".mjs"},bundle:true,minify:true,splitting:true,format:"esm",jsx:"automatic",legalComments:"linked",
 plugins:[{name:"reviewed-radix-fixture",setup(b){
  b.onResolve({filter:/^radix-frame:/},args=>({path:args.path,namespace:"radix-frame"}));
  b.onLoad({filter:/.*/,namespace:"radix-frame"},args=>{
   const id=args.path.slice("radix-frame:".length);
   return {loader:"tsx",resolveDir:src,contents:`
   import {useEffect} from "react";
   import {createRoot} from "react-dom/client";
   import {demo_${id.replaceAll("-","_")} as Demo} from "./demo";
   function Frame(){
    useEffect(()=>{const f=requestAnimationFrame(()=>parent.postMessage("outcraft-preview-ready","*"));return ()=>cancelAnimationFrame(f)},[]);
    return <main><Demo/></main>;
   }
   createRoot(document.getElementById("root")).render(<Frame/>);
   `};
  });
 }}]
});
const entries=Object.fromEntries(ids.map(id=>["radix/"+id,{js:"radix/"+id+".mjs",css:["radix/frame.css"]}]));
await writeFile("dist/radix-demos.mjs",`export default ${JSON.stringify(entries)};\n`);
