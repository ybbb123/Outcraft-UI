import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const licenses = new Set(["0BSD", "MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0"]);

// Include full copyright/license texts for every dependency actually present in
// the extension output, not just the library you're previewing.
export async function writePreviewNotices(dest, file, inputs) {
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
    if (typeof license !== "string" || !license.split(" AND ").every(term => licenses.has(term))) throw new Error(`Unreviewed license in preview ${file}: ${name}@${version} (${license})`);
    const files = (await readdir(dir)).filter(entry => /^(licen[cs]e|copying|notice)(\.[a-z0-9]+)?$/i.test(entry));
    if (!files.some(entry => /^licen[cs]e|^copying/i.test(entry))) throw new Error(`Missing license notice: ${name}@${version}`);
    for (const entry of files.sort()) entries.push(`--- ${name}@${version} (${license}): ${entry} ---\n${await readFile(resolve(dir,entry),"utf8")}`);
  }
  await writeFile(resolve(dest,file+"-NOTICE.txt"), entries.join("\n\n"));
}
