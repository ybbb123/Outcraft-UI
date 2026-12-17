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
  for(const {files} of licenses)for(const file of files){
    const text=await readFile(new URL("licenses/"+file,assets),"utf8");
    assert.ok(text.length>100,file);
  }
});
