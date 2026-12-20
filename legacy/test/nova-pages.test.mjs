import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {novaPages} from "../dist/nova-demos.mjs";
import {example,previewVariant} from "../dist/examples.mjs";
const source=new URL("../data/nova-pages/",import.meta.url);
const dist=new URL("../dist/",import.meta.url);
const json=async(path,base=dist)=>JSON.parse(await readFile(new URL(path,base),"utf8"));

test("Nova page fixtures preserve pinned upstream bytes and their exact indexed variant identities",async()=>{
  const pin=await json("source-pin.json",source);
  const allowed=await json("verified.json",source);
  assert.equal(pin.commit,"e6e247e855b0a72d056db5645541a39399ddf6da");
  for(const [path,sha] of Object.entries(pin.sha256)){
    assert.equal(createHash("sha256").update(await readFile(new URL(path,source))).digest("hex"),sha,path);
  }
  const rows=new Map((await json("data/gallery.json")).components.map(r=>[r.id,r]));
  assert.deepEqual(Object.keys(novaPages).sort(),Object.entries(allowed).flatMap(([v,names])=>names.map(n=>(v==="base"?"shadcn-base/":"shadcn/")+n)).sort());
  for(const [id,file] of Object.entries(novaPages)){
    const row=rows.get(id);
    assert.ok(row,id);
    const [library,name]=id.split("/");
    const variant=library==="shadcn-base"?"base":"radix";
    assert.equal(file,variant+"-"+name,id);
    assert.match(previewVariant(row),new RegExp("^"+variant+"-nova$"),id);
    const markup=example(row);
    assert.ok(markup.includes("/nova-pages/"+file+".mjs"),id);
    assert.ok(!markup.includes("https://")&&!markup.includes("<iframe"),id);
  }
});

test("Nova page browser assets are local and include notices for every bundled package",async()=>{
  const assets=new URL("demos/nova-pages/",dist);
  for(const art of ["person.svg","workspace.svg"]){
    const svg=await readFile(new URL(art,assets),"utf8");
    assert.match(svg,/^<svg/);
    assert.doesNotMatch(svg,/(?:href=|@import|<script)/);
  }
  const licenses=await json("licenses/manifest.json",assets);
  for(const name of ["react","@base-ui/react","radix-ui",...(Object.keys(novaPages).some(id=>id.endsWith("/dashboard-01"))?["recharts","@dnd-kit/core","zod"]:[]),...(Object.keys(novaPages).some(id=>id.endsWith("/form"))?["@hookform/resolvers","react-hook-form","@shadcn/react"]:[])]){
    assert.ok(licenses.some(pkg=>pkg.package===name),name);
  }
  for(const {package:name,files} of licenses){
    const texts=await Promise.all(files.map(file=>readFile(new URL("licenses/"+file,assets),"utf8")));
    assert.ok(texts.every(text=>text.trim().length>0),name+" has a blank notice");
    assert.ok(texts.some(text=>text.length>100),name+" does not include its full license");
  }
});

test("Radix Preview 03 hosts only the four pinned scripted cards and original local attachment assets",async()=>{
  if(!("shadcn/preview-03" in novaPages))return;
  assert.ok(!("shadcn-base/preview-03" in novaPages));
  const pin=await json("source-pin.json",source);
  const block="source/radix/blocks/preview-03/";
  const required=["simple-chat","group-chat","reasoning-chat","files-chat"];
  for(const name of required){
    const path=block+"cards/"+name+".tsx";
    assert.equal(pin.showcaseUpstreamPaths[path],"apps/v4/registry/bases/radix/blocks/preview-03/cards/"+name+".tsx");
  }
  const rows=new Map((await json("data/gallery.json")).components.map(row=>[row.id,row]));
  assert.match(example(rows.get("shadcn/preview-03")),/\/nova-pages\/showcase\.css/);
  assert.doesNotMatch(example(rows.get("shadcn/form")),/showcase\.css/);
  const assets=new URL("demos/nova-pages/",dist);
  for(const name of ["project-map","workspace-review"]){
    const svg=await readFile(new URL(name+".svg",assets),"utf8");
    assert.match(svg,/^<svg /);
    assert.doesNotMatch(svg,/(?:href=|@import|<script)/);
    const pdf=await readFile(new URL(name+".pdf",assets));
    assert.equal(pdf.subarray(0,5).toString(),"%PDF-");
  }
  const notices=await json("licenses/manifest.json",assets);
  const provider=notices.find(pkg=>pkg.package==="@ai-sdk/provider-utils");
  assert.equal(provider.version,"5.0.0-canary.44");
  assert.equal(provider.license,"Apache-2.0");
  assert.equal(provider.files.length,2);
  const workflow=notices.find(pkg=>pkg.package==="@workflow/serde");
  assert.equal(workflow.version,"4.1.0");
  assert.equal(workflow.files.length,2);
  assert.ok(workflow.files.some(file=>file.endsWith("REPOSITORY-LICENSE.txt")));
});

test("both Nova boards preserve all original cards and use only local fonts and guarded controls",async()=>{
  if(!("shadcn/preview" in novaPages))return;
  const allow=await json("verified.json",source);
  const pin=await json("source-pin.json",source);
  const rows=new Map((await json("data/gallery.json")).components.map(row=>[row.id,row]));
  for(const variant of ["base","radix"])for(const [name,cardCount] of [["preview",31],["preview-02",33]]){
    const id=(variant==="base"?"shadcn-base/":"shadcn/")+name;
    assert.ok(allow[variant].includes(name),id);
    const prefix="source/"+variant+"/blocks/"+name+"/";
    assert.equal(Object.keys(pin.showcaseUpstreamPaths).filter(path=>path.startsWith(prefix+"cards/")).length,cardCount,id);
    assert.match(example(rows.get(id)),/\/nova-pages\/boards\.css/);
    const js=await readFile(new URL("demos/nova-pages/"+variant+"-"+name+".mjs",dist),"utf8");
    assert.doesNotMatch(js,/getUserMedia\(|images\.unsplash\.com|https:\/\/ledger\.app\/connect/,id);
  }
  const font=await readFile(new URL("demos/nova-pages/geist.woff2",dist));
  assert.equal(font.subarray(0,4).toString(),"wOF2");
  const license=await readFile(new URL("demos/nova-pages/licenses/Geist-OFL.txt",dist),"utf8");
  assert.match(license,/SIL OPEN FONT LICENSE/i);
});
