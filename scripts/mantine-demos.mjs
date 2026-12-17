// Bundle local, reviewed fixtures; synced metadata is never executable.
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve, basename } from "node:path";
import { createHash } from "node:crypto";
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
  const runtimeDir = resolve(dest,"runtime-cache");
  await mkdir(runtimeDir,{recursive:true});
  // React and ReactDOM are shared across frames as a static asset, not as
  // live state. Each isolated iframe still mounts an independent React tree.
  const contents = [...runtimeModules].map(([module,name]) =>
    "import " + name + " from " + JSON.stringify(module) + ";\nexport { " + name + " };").join("\n");
  const {metafile} = await build({...buildOptions,stdin:{contents,resolveDir:process.cwd()},
    outdir:runtimeDir,entryNames:"shared-[hash]"});
  const shared = basename(Object.keys(metafile.outputs).find(path=>path.endsWith(".mjs")) ?? "");
  if (!/^shared-[A-Z0-9]+\.mjs$/.test(shared)) throw new Error("Missing hashed Mantine React runtime");
  // A tab opened before deployment may still have the previous demo
  // manifest or an entry importing a runtime adapter. Keep those URLs viable.
  const previousDir=resolve(dest,"runtime"),require=createRequire(import.meta.url);
  await mkdir(previousDir,{recursive:true});
  await cp(resolve(runtimeDir,shared),resolve(previousDir,shared));
  await Promise.all([...runtimeModules].map(async ([module,name])=>{
    const names=Object.keys(require(module)).filter(key=>/^[a-zA-Z_$][\w$]*$/.test(key)&&key!=="default");
    await writeFile(resolve(previousDir,name+".mjs"),
      "import { "+name+" as runtime } from "+JSON.stringify("./"+shared)+";\n"+
      "export default runtime;\nexport const {"+names.join(",")+"}=runtime;\n");
  }));
  await writePreviewNotices(dest,"react-runtime",metafile.inputs);
  return "mantine/runtime-cache/"+shared;
}

// Keep the shared core cascade in one immutable asset instead of downloading
// it once for every package (and twice for core). Package CSS stays after it.
async function buildSharedStyles(dest, sourceRoot, name, imports) {
  const folder=resolve(dest,"styles");
  await mkdir(folder,{recursive:true});
  const {metafile,outputFiles}=await build({...buildOptions,stdin:{
    contents:imports.map(css=>"@import "+JSON.stringify(css)+";").join("\n"),
    loader:"css",resolveDir:sourceRoot,
  },outfile:resolve(folder,name+".css"),write:false});
  const css=outputFiles.find(file=>file.path.endsWith(".css"));
  if (!css) throw new Error("Missing Mantine stylesheet: "+name);
  const digest=createHash("sha256").update(css.contents).digest("hex").slice(0,16);
  const filename=name+"-"+digest+".css";
  await writeFile(resolve(folder,filename),css.contents);
  await writePreviewNotices(dest,name+"-styles",metafile.inputs);
  return "mantine/styles/"+filename;
}

export async function buildMantineDemos(target) {
  const rows = JSON.parse(gunzipSync(Buffer.from(await readFile("data/snapshots/mantine.json.gz.b64","utf8"),"base64"))).rows;
  const dest = resolve(target,"mantine");
  const sourceRoot = resolve("data/preview-sources/mantine");
  await mkdir(dest,{recursive:true});
  const preload = await buildRuntime(dest);
  const require=createRequire(import.meta.url);
  const exportNames=new Map([...runtimeModules].map(([module,name])=>[name,
    Object.keys(require(module)).filter(key=>/^[a-zA-Z_$][\w$]*$/.test(key) && key !== "default")
  ]));
  const coreCss = await buildSharedStyles(dest,sourceRoot,"core",["@mantine/core/styles.css","./style.css"]);
  const variants = new Map();
  const assets = {};
  for (const {kind,file} of demoBundles) {
    const npmPackage = "@mantine/" + kind;
    const installed = JSON.parse(await readFile(resolve("node_modules",npmPackage,"package.json"),"utf8"));
    if (installed.version !== pin || installed.license !== "MIT") throw new Error("Unexpected Mantine package version/license: " + npmPackage);
    const path = resolve(sourceRoot,file+".tsx");
    const source = await readFile(path,"utf8");
    const eligible = new Set(rows.filter(row => row.install?.package === npmPackage && row.install?.version === pin).map(row => row.name));
    const css = kind === "core" ? [coreCss] :
      [coreCss,await buildSharedStyles(dest,sourceRoot,kind,[npmPackage+"/styles.css"])];
    const legacyParts=await Promise.all(css.map(path=>readFile(resolve(target,path),"utf8")));
    await writeFile(resolve(dest,file+".css"),legacyParts.join("\n"));
    for (const [name,code] of mantineVariants(source,path)) {
      if (!eligible.has(name) || variants.has(name)) throw new Error("Mantine fixture identity or npm version no longer matches catalogue: "+name);
      variants.set(name, {code,resolveDir:dirname(path)});
      assets["mantine/"+name] = {css,preload:[preload]};
    }

  }
  const {metafile: compiled} = await build({...buildOptions,outdir:dest,entryNames:"entries/[name]-[hash]",
    entryPoints:Object.fromEntries([...variants.keys()].map(name=>[name,"mantine-fixture:"+name])),
    plugins:[{name:"audited-mantine-fixtures",setup(b){
      b.onResolve({filter:/^mantine-fixture:/},({path})=>({path:path.slice("mantine-fixture:".length),namespace:"mantine-fixture"}));
      b.onLoad({filter:/.*/,namespace:"mantine-fixture"},({path})=>{
        const fixture=variants.get(path);
        if (!fixture) throw new Error("Unknown Mantine fixture: "+path);
        return {contents:fixture.code,loader:"tsx",resolveDir:fixture.resolveDir};
      });
      b.onResolve({filter:/^react(?:-dom)?(?:\/.*)?$/},({path})=>{
        const name=runtimeModules.get(path);
        return name ? {path:name,namespace:"mantine-react-binding"} : null;
      });
      // Compile the bridge into each fixture so React, ReactDOM and JSX do not
      // each need a separate network round trip. CommonJS consumers still
      // get a proper esbuild namespace rather than an external require().
      b.onLoad({filter:/.*/,namespace:"mantine-react-binding"},({path})=>{
        const names=exportNames.get(path);
        if (!names) throw new Error("Unknown Mantine runtime binding: "+path);
        return {contents:"import { "+path+" as runtime } from 'mantine-shared-runtime';\n"+
          "export default runtime;\nexport const {"+names.join(",")+"}=runtime;"};
      });
      b.onResolve({filter:/^mantine-shared-runtime$/},()=>
        ({path:"../runtime-cache/"+basename(preload),external:true}));
      b.onResolve({filter:/^(?:@mantine\/(?:core|dates|charts)\/styles|\.\/style)\.css$/},
        ({path})=>({path,namespace:"mantine-styles-in-link"}));
      b.onLoad({filter:/.*/,namespace:"mantine-styles-in-link"},()=>({contents:"",loader:"js"}));
    }}]});
  for (const [path,output] of Object.entries(compiled.outputs)) {
    const name=output.entryPoint?.slice("mantine-fixture:".length);
    const filename=basename(path);
    if (!output.entryPoint?.startsWith("mantine-fixture:") || !variants.has(name) ||
        !filename.startsWith(name+"-") || !/^[a-z0-9-]+-[A-Z0-9]+\.mjs$/.test(filename)) {
      throw new Error("Invalid Mantine entry build: "+path);
    }
    assets["mantine/"+name].js="mantine/entries/"+filename;
    // Older open tabs use the old stable path, with the same fixture body.
    await writeFile(resolve(dest,name+".mjs"),"import "+JSON.stringify("./entries/"+filename)+";\n");
  }
  if(Object.values(assets).some(x=>!x.js)) throw new Error("Missing compiled Mantine preview entry");
  await cp(resolve("node_modules/@mantine/core/LICENSE"),resolve(dest,"LICENSE.txt"));
  await writePreviewNotices(dest,"component-fixtures",compiled.inputs);
  // Two reviewed headless Mantine primitives requiring a user gesture and
  // the secure top-level origin; not part of the generic frame manifest.
  const native = resolve(sourceRoot,"native-capabilities.tsx");
  const {metafile} = await build({...buildOptions,entryPoints:[native],outdir:dest});
  await writePreviewNotices(dest,"native-capabilities",metafile.inputs);
  return assets;
}
