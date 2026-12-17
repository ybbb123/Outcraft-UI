// Bundle local, reviewed fixtures; synced metadata is never executable.
import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { build } from "esbuild";

const pin = "9.9.1";
const demoBundles = [
  {kind:"core",file:"demo"},
  {kind:"core",file:"core-extra"},
  {kind:"dates",file:"dates"},
  {kind:"charts",file:"charts"},
];
const licenses = new Set(["0BSD", "MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0"]);

// Include full copyright/license texts for every dependency actually present in
// the extension output, not just the library you're previewing.
async function extensionNotices(dest, file, inputs) {
  const directories = new Set();
  for (const input of Object.keys(inputs)) {
    const normalized = "/" + input;
    const idx = normalized.lastIndexOf("/node_modules/");
    if (idx < 0) continue;
    const base = normalized.slice(1, idx + "/node_modules/".length);
    const name = normalized.slice(idx + "/node_modules/".length).match(/^(@[^/]+\/)?[^/]+/)?.[0];
    if (name) directories.add(resolve(base, name));
  }
  const entries = [];
  for (const dir of [...directories].sort()) {
    const {name, version, license} = JSON.parse(await readFile(resolve(dir,"package.json"),"utf8"));
    if (typeof license !== "string" || !license.split(" AND ").every(term => licenses.has(term))) throw new Error(`Unreviewed license in Mantine ${file}: ${name}@${version} (${license})`);
    const files = (await readdir(dir)).filter(entry => /^(licen[cs]e|copying|notice)(\.[a-z0-9]+)?$/i.test(entry));
    if (!files.some(entry => /^licen[cs]e|^copying/i.test(entry))) throw new Error(`Missing license notice: ${name}@${version}`);
    for (const entry of files.sort()) entries.push(`--- ${name}@${version} (${license}): ${entry} ---\n${await readFile(resolve(dir,entry),"utf8")}`);
  }
  await writeFile(resolve(dest,file+"-NOTICE.txt"), entries.join("\n\n"));
}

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
    else await extensionNotices(dest,file,metafile.inputs);

    for (const name of names) {
      await writeFile(resolve(dest,name+".mjs"),`import {start} from "./${file}.mjs"; start(${JSON.stringify(name)});\n`);
      assets["mantine/"+name] = {js:"mantine/"+name+".mjs",css:["mantine/"+file+".css"]};
    }
  }
  return assets;
}
