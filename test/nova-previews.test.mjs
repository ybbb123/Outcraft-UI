import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import novaDemos from "../dist/nova-demos.mjs";
import { example, previewVariant } from "../dist/examples.mjs";

test("pinned Nova variants have separate catalogue entries and local bundles",async()=>{
  const catalogue = JSON.parse(await readFile(new URL("../dist/data/catalogue.json", import.meta.url)));
  const expected = ["alert","alert-dialog","avatar","card","collapsible","empty","kbd","label","popover","progress","radio-group","skeleton","table","toggle","tooltip"];
  const shared = ["aspect-ratio","breadcrumb","button-group","direction","dropdown-menu","field","hover-card","input-group","item","native-select","pagination","scroll-area","select","sheet","spinner","toggle-group"];
  const parity = ["accordion","badge","button","carousel","checkbox","command","dialog","input","resizable","separator","slider","switch","tabs","textarea","toast"];
  const paired=["attachment","bubble","calendar","code-block","combobox","context-menu","data-table","date-picker","drawer","input-otp","marker","menubar","message","navigation-menu","sonner","trace"];
  assert.equal(Object.keys(novaDemos).length, 2 * (expected.length + shared.length + paired.length) + parity.length + 1);
  for(const [library, variant] of [["shadcn","radix"],["shadcn-base","base"]]) {
    for(const name of [...expected,...shared,...paired,...(variant==="base"?parity:["accordion"])]){
      const id=library+"/"+name;
      const row=catalogue.components.find(row=>row.id===id);
      assert.ok(row,id);
      assert.equal(novaDemos[id],variant+"-"+name);
      assert.equal(previewVariant(row),variant+"-nova",id);
      assert.ok(example(row).includes("/nova/"+variant+"-"+name+".mjs"),id);
      assert.ok(example(row).includes("style-nova"),id);
      assert.ok((await readFile(new URL("../dist/demos/nova/"+novaDemos[id]+".mjs",import.meta.url))).length>0,id);
    }
  }
});

test("Nova publisher source and dependency notices remain available offline", async () => {
  const source = new URL("../data/nova/", import.meta.url);
  const pin = JSON.parse(await readFile(new URL("source-pin.json",source),"utf8"));
  assert.equal(pin.commit,"e6e247e855b0a72d056db5645541a39399ddf6da");
  for(const [path,hash] of Object.entries(pin.sha256)){
    assert.equal(createHash("sha256").update(await readFile(new URL(path,source))).digest("hex"),hash,path);
  }
  for(const [id,entry] of Object.entries(novaDemos)){
    const name=id.split("/")[1], variant=entry.startsWith("radix-")?"radix":"base";
    const recipe = {"date-picker":"date-picker-basic","data-table":"data-table-demo"}[name];
    const source = recipe ? "publisher-examples/"+variant+"/"+recipe+".tsx" : variant+"/"+name+".tsx";
    assert.match(pin.sha256[source],/^[a-f0-9]{64}$/,id);
  }
  for(const name of ["shadcn","base-ui","radix-ui","lucide","cmdk","embla","react-resizable-panels","tw-animate-css","react-day-picker","input-otp","vaul","sonner","next-themes","date-fns","date-fns-tz","date-fns-jalali","tanstack-react-table","tanstack-table-core","tanstack-react-store","tanstack-store"]){
    const notice=await readFile(new URL("../dist/demos/nova/LICENSE-"+name+".txt",import.meta.url),"utf8");
    assert.ok(notice.includes("Permission is hereby granted"),name);
  }
});
