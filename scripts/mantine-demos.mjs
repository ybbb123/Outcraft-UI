// Bundle local, reviewed fixtures; synced metadata is never executable.
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve, basename } from "node:path";
import { createRequire } from "node:module";
import { gunzipSync } from "node:zlib";
import { build } from "esbuild";
import { mantineVariants } from "./mantine-fixtures.mjs";
import { writePreviewNotices } from "./preview-notices.mjs";

const pin = "9.9.1";
const demoBundles = [
  {kind:"core",file:"demo"},
  {kind:"core",file:"core-extra"},
  {kind:"dates",file:"dates"},
  {kind:"charts",file:"charts"},
];
const runtimeModules = new Map([
  ["react","react"], ["react-dom","dom"], ["react-dom/client","client"],
  ["react/jsx-runtime","jsx"], ["react/jsx-dev-runtime","jsxdev"],
]);
const buildOptions = { bundle:true,minify:true,format:"esm",outExtension:{".js":".mjs"},
  jsx:"automatic",target:"es2022",legalComments:"eof",metafile:true };

async function buildRuntime(dest) {
  const require = createRequire(import.meta.url);
  const runtimeDir = resolve(dest,"runtime");
  await mkdir(runtimeDir,{recursive:true});
  // React and ReactDOM are shared across frames as a static asset, not as
  // live state. Each isolated iframe still mounts an independent React tree.
  const contents = [...runtimeModules].map(([module,name]) =>
    "import " + name + " from " + JSON.stringify(module) + ";\nexport { " + name + " };").join("\n");
  const {metafile} = await build({...buildOptions,stdin:{contents,resolveDir:process.cwd()},
    outdir:runtimeDir,entryNames:"shared-[hash]"});
  const shared = basename(Object.keys(metafile.outputs).find(path=>path.endsWith(".mjs")) ?? "");
  if (!/^shared-[A-Z0-9]+\.mjs$/.test(shared)) throw new Error("Missing hashed Mantine React runtime");
  await Promise.all([...runtimeModules].map(async ([module,name]) => {
    const names = Object.keys(require(module)).filter(key=>/^[a-zA-Z_$][\w$]*$/.test(key) && key !== "default");
    await writeFile(resolve(runtimeDir,name+".mjs"),
      "import { "+name+" as runtime } from "+JSON.stringify("./"+shared)+";\n"+
      "export default runtime;\nexport const {"+names.join(",")+"}=runtime;\n");
  }));
  await writePreviewNotices(dest,"react-runtime",metafile.inputs);
  return "mantine/runtime/"+shared;
}

export async function buildMantineDemos(target) {
  const rows = JSON.parse(gunzipSync(Buffer.from(await readFile("data/snapshots/mantine.json.gz.b64","utf8"),"base64"))).rows;
  const dest = resolve(target,"mantine");
  const sourceRoot = resolve("data/preview-sources/mantine");
  await mkdir(dest,{recursive:true});
  const preload = await buildRuntime(dest);
  const variants = new Map();
  const assets = {};
  for (const {kind,file} of demoBundles) {
    const npmPackage = "@mantine/" + kind;
    const installed = JSON.parse(await readFile(resolve("node_modules",npmPackage,"package.json"),"utf8"));
    if (installed.version !== pin || installed.license !== "MIT") throw new Error("Unexpected Mantine package version/license: " + npmPackage);
    const path = resolve(sourceRoot,file+".tsx");
    const source = await readFile(path,"utf8");
    const eligible = new Set(rows.filter(row => row.install?.package === npmPackage && row.install?.version === pin).map(row => row.name));
    for (const [name,code] of mantineVariants(source,path)) {
      if (!eligible.has(name) || variants.has(name)) throw new Error("Mantine fixture identity or npm version no longer matches catalogue: "+name);
      variants.set(name, {code,resolveDir:dirname(path)});
      assets["mantine/"+name] = {js:"mantine/"+name+".mjs",css:["mantine/"+file+".css"],preload:[preload]};
    }
    const imports = ["@mantine/core/styles.css","./style.css",...(kind === "core" ? [] : [npmPackage+"/styles.css"])];
    const {metafile} = await build({...buildOptions,stdin:{contents:imports.map(css=>"@import "+JSON.stringify(css)+";").join("\n"),
      loader:"css",resolveDir:sourceRoot},outfile:resolve(dest,file+".css")});
    if (kind !== "core") await writePreviewNotices(dest,file+"-styles",metafile.inputs);
  }
  const {metafile: compiled} = await build({...buildOptions,outdir:dest,
    entryPoints:Object.fromEntries([...variants.keys()].map(name=>[name,"mantine-fixture:"+name])),
    plugins:[{name:"audited-mantine-fixtures",setup(b){
      b.onResolve({filter:/^mantine-fixture:/},({path})=>({path:path.slice("mantine-fixture:".length),namespace:"mantine-fixture"}));
      b.onLoad({filter:/.*/,namespace:"mantine-fixture"},({path})=>{
        const fixture=variants.get(path);
        if (!fixture) throw new Error("Unknown Mantine fixture: "+path);
        return {contents:fixture.code,loader:"tsx",resolveDir:fixture.resolveDir};
      });
      b.onResolve({filter:/^react(?:-dom)?(?:\/.*)?$/},({path,kind})=>{
        const name=runtimeModules.get(path);
        if (!name) return null;
        return kind === "require-call" ? {path:name,namespace:"mantine-react-interop"} :
          {path:"./runtime/"+name+".mjs",external:true};
      });
      // Some dependencies still require React from CommonJS. Bundle a tiny
      // ESM bridge so this never becomes a runtime require() in the browser.
      b.onLoad({filter:/.*/,namespace:"mantine-react-interop"},({path})=>{
        const spec=JSON.stringify("mantine-runtime-external:"+path);
        return {contents:"export * from "+spec+"; export {default} from "+spec+";"};
      });
      b.onResolve({filter:/^mantine-runtime-external:/},({path})=>
        ({path:"./runtime/"+path.slice("mantine-runtime-external:".length)+".mjs",external:true}));
      b.onResolve({filter:/^(?:@mantine\/(?:core|dates|charts)\/styles|\.\/style)\.css$/},
        ({path})=>({path,namespace:"mantine-styles-in-link"}));
      b.onLoad({filter:/.*/,namespace:"mantine-styles-in-link"},()=>({contents:"",loader:"js"}));
    }}]});
  await cp(resolve("node_modules/@mantine/core/LICENSE"),resolve(dest,"LICENSE.txt"));
  await writePreviewNotices(dest,"component-fixtures",compiled.inputs);
  // Two reviewed headless Mantine primitives requiring a user gesture and
  // the secure top-level origin; not part of the generic frame manifest.
  const native = resolve(sourceRoot,"native-capabilities.tsx");
  const {metafile} = await build({...buildOptions,entryPoints:[native],outdir:dest});
  await writePreviewNotices(dest,"native-capabilities",metafile.inputs);
  return assets;
}
