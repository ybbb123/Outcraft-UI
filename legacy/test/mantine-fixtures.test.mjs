import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import {mantineVariants} from "../scripts/mantine-fixtures.mjs";

test("Mantine specialization preserves the selected body and rejects fallthrough", () => {
  const source = `function demo(id) {
    switch(id) {
      case "input": {const count=2; return count;}
      case "chart": return (22);
      default: return null;
    }
  }
  function start(id){return demo(id);}`;
  const cases=mantineVariants(source,"test.tsx");
  assert.deepEqual([...cases.keys()],["input","chart"]);
  assert.match(cases.get("input"),/case "input": \{const count=2; return count;\}/);
  assert.doesNotMatch(cases.get("input"),/case "chart"/);
  assert.match(cases.get("chart"),/start\("chart"\)/);
  assert.throws(()=>mantineVariants(source.replace("return count;","count;"),"fallthrough.tsx"),/without changing behavior/);
});

test("all Mantine iframe entries use a real local preview and the hashed React runtime", async () => {
  const dist=new URL("../dist/",import.meta.url);
  const {default: manifest}=await import(new URL("pinned-demos.mjs",dist));
  const marks=Object.entries(manifest).filter(([id])=>id.startsWith("mantine/"));
  assert.equal(marks.length,169);
  const sizes=new Map(), runtime=new Set(), css=new Set();
  for(const [id, entry] of marks){
    assert.match(entry.js,/^mantine\/entries\/[a-z0-9-]+-[A-Z0-9]+\.mjs$/,id);
    assert.equal(entry.preload.length,1,id);
    assert.match(entry.preload[0],/^mantine\/runtime-cache\/shared-[A-Z0-9]+\.mjs$/);
    runtime.add(entry.preload[0]);
    css.add(entry.css[0]);
    const content=await readFile(new URL("demos/pinned/"+entry.js,dist));
    sizes.set(id,content.length);
    const text=content.toString();
    assert.ok(text.includes("../runtime-cache/"+entry.preload[0].split("/").at(-1)),id);
    assert.ok(!text.includes("./runtime/"),"do not fetch legacy runtime adapters for "+id);
  }
  assert.equal(runtime.size,1);
  assert.equal(css.size,1);
  assert.ok((await readFile(new URL("demos/pinned/"+[...css][0],dist))).length>1000);
  for(const legacy of ["demo.css","core-extra.css","dates.css","charts.css","runtime/react.mjs","pie-chart.mjs"]){
    assert.ok((await readFile(new URL("demos/pinned/mantine/"+legacy,dist))).length>0,legacy);
  }
  assert.ok((await readFile(new URL("demos/pinned/"+[...runtime][0],dist))).length<300_000);
  assert.ok(sizes.get("mantine/pill")<90_000);
  assert.ok(sizes.get("mantine/phone-input")<250_000);
  assert.ok(sizes.get("mantine/pie-chart")<480_000);
});
