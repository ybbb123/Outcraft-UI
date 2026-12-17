// Bundle local, reviewed fixtures; synced metadata is never executable.
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { build } from "esbuild";
import { writePreviewNotices } from "./preview-notices.mjs";

const pin = "9.9.1";
const demoBundles = [
  {kind:"core",file:"demo"},
  {kind:"core",file:"core-extra"},
  {kind:"dates",file:"dates"},
  {kind:"charts",file:"charts"},
];
export async function buildMantineDemos(target) {
  const rows = JSON.parse(gunzipSync(Buffer.from(await readFile("data/snapshots/mantine.json.gz.b64","utf8"),"base64"))).rows;
  const dest = resolve(target,"mantine");
  await mkdir(dest,{recursive:true});
  const assets={};
  for (const {kind,file} of demoBundles) {
    const npmPackage = "@mantine/" + kind;
    const installed = JSON.parse(await readFile(resolve("node_modules",npmPackage,"package.json"),"utf8"));
    if (installed.version !== pin || installed.license !== "MIT") throw new Error("Unexpected Mantine package version/license: " + npmPackage);
    const fixture = resolve("data/preview-sources/mantine",file+".tsx");
    const source = await readFile(fixture,"utf8");
    const eligible = new Set(rows.filter(row => row.install?.package === npmPackage && row.install?.version === pin).map(row => row.name));
    const names = [...source.matchAll(/^\s*case '([a-z0-9-]+)':/gm)].map(([,name]) => name);
    if (!names.length || new Set(names).size !== names.length || names.some(name => !eligible.has(name) || assets["mantine/"+name])) {
      throw new Error("Mantine fixture identity or npm version no longer matches catalogue for "+npmPackage);
    }
    const {metafile} = await build({entryPoints:[fixture],outdir:dest,bundle:true,minify:true,format:"esm",
      outExtension:{".js":".mjs"},jsx:"automatic",target:"es2022",legalComments:"eof",metafile:true});
    if (file === "demo") await cp(resolve("node_modules",npmPackage,"LICENSE"),resolve(dest,"LICENSE.txt"));
    else await writePreviewNotices(dest,file,metafile.inputs);

    for (const name of names) {
      await writeFile(resolve(dest,name+".mjs"),`import {start} from "./${file}.mjs"; start(${JSON.stringify(name)});\n`);
      assets["mantine/"+name] = {js:"mantine/"+name+".mjs",css:["mantine/"+file+".css"]};
    }
  }
  // Two reviewed headless Mantine primitives requiring a user gesture and
  // the secure top-level origin; not part of the generic frame manifest.
  const native = resolve("data/preview-sources/mantine/native-capabilities.tsx");
  const {metafile} = await build({entryPoints:[native],outdir:dest,bundle:true,minify:true,format:"esm",
    outExtension:{".js":".mjs"},jsx:"automatic",target:"es2022",legalComments:"eof",metafile:true});
  await writePreviewNotices(dest,"native-capabilities",metafile.inputs);
  return assets;
}
