// Bundle only local reviewed fixtures; nothing in synced metadata is executable.
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { build } from "esbuild";
export async function buildMantineDemos(target) {
  const fixture = resolve("data/preview-sources/mantine/demo.tsx");
  const source = await readFile(fixture, "utf8");
  const rows = JSON.parse(gunzipSync(Buffer.from(await readFile("data/snapshots/mantine.json.gz.b64","utf8"),"base64"))).rows;
  const pin = "9.9.1";
  const eligible = new Set(rows.filter(row => row.install?.package === "@mantine/core" && row.install?.version === pin).map(row=>row.name));
  const names = [...source.matchAll(/^case '([a-z0-9-]+)':/gm)].map(([,name])=>name);
  if (!names.length || new Set(names).size !== names.length || names.some(name=>!eligible.has(name))) throw new Error("Mantine fixture identity or npm version no longer matches catalogue");
  const dest = resolve(target,"mantine");
  await mkdir(dest,{recursive:true});
  await build({entryPoints:[fixture],outdir:dest,bundle:true,minify:true,format:"esm",outExtension:{".js":".mjs"},jsx:"automatic",target:"es2022",legalComments:"eof"});
  await cp(resolve("node_modules/@mantine/core/LICENSE"),resolve(dest,"LICENSE.txt"));
  const assets={};
  for(const name of names){
    await writeFile(resolve(dest,name+".mjs"),`import {mount} from "./demo.mjs"; mount(${JSON.stringify(name)});\n`);
    assets["mantine/"+name]={js:"mantine/"+name+".mjs",css:["mantine/demo.css"]};
  }
  return assets;
}
