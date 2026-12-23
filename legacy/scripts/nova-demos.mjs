// Reviewed, checked-in MIT publisher modules only. No downloaded code at build time.
import { cp, mkdir, mkdtemp, readFile, rm, writeFile, copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { build } from "esbuild";
import { compile } from "tailwindcss";
const variants = ["radix", "base"];
const existing = ["alert","alert-dialog","avatar","card","collapsible","empty","kbd","label","popover","progress","radio-group","skeleton","table","toggle","tooltip"];
const shared = ["aspect-ratio","breadcrumb","button-group","direction","dropdown-menu","field","hover-card","input-group","item","native-select","pagination","scroll-area","select","sheet","spinner","toggle-group"];
const baseParity = ["accordion","badge","button","carousel","checkbox","command","dialog","input","resizable","separator","slider","switch","tabs","textarea","toast"];
const paired = ["attachment","bubble","calendar","code-block","combobox","context-menu","drawer","input-otp","marker","menubar","message","navigation-menu","sonner","trace"];
const recipes = {
  "date-picker": ["date-picker-basic","DatePickerSimple"],
  "data-table": ["data-table-demo","DataTableDemo"],
};
const byVariant = {radix: ["accordion",...existing,...shared,...paired,...Object.keys(recipes)], base: [...existing,...shared,...baseParity,...paired,...Object.keys(recipes)]};
const iconNames = ["CheckIcon","SearchIcon","ChevronDownIcon","ChevronUpIcon","XIcon","ChevronLeftIcon","ChevronRightIcon","MoreHorizontalIcon","CircleCheckIcon","InfoIcon","TriangleAlertIcon","OctagonXIcon","Loader2Icon","CopyIcon","MinusIcon"];
const source = resolve("data/nova");
const dest = resolve("dist/demos/nova");
// Resolve notices from the packages actually bundled. A separate Vue adapter
// may still use table-core v8 at the root while the React recipe uses v9.
const req = createRequire(import.meta.url);
const fromTable = createRequire(req.resolve("@tanstack/react-table"));
const fromCalendar = createRequire(req.resolve("react-day-picker"));
const notice = (requireFrom, name, file = "LICENSE") =>
  resolve(dirname(requireFrom.resolve(name+"/package.json")),file);
const work = await mkdtemp(resolve(".nova-"));
try {
  await cp(source,work,{recursive:true});
  await mkdir(dest,{recursive:true});
  const entries = {};
  const tokens = new Set((await readFile(work+"/fixtures.tsx","utf8")).split(/[\s"`<>]+/));
  for (const token of (await readFile(work+"/expansion.tsx","utf8")).split(/[\s"`<>]+/)) tokens.add(token);
  // Resolve the publisher's icon placeholder to the exact selected Lucide set.
  // Registry source remains byte-for-byte unchanged on disk.
  for (const token of (await readFile(work+"/paired-fixtures.tsx","utf8")).split(/[\s"`<>]+/)) tokens.add(token);
  await writeFile(work + "/icons.tsx", `import { ${iconNames.join(",")} } from "lucide-react";
    const supported={${iconNames.join(",")}};
    export function IconPlaceholder({lucide,tabler,hugeicons,phosphor,remix, ...props}) {
      const Icon=supported[lucide]; if (!Icon) throw new Error("Unreviewed Nova icon: " + lucide);
      return <Icon {...props}/>;
    }`);
  await writeFile(work + "/utils.ts", 'import {clsx} from "clsx"; import {twMerge} from "tailwind-merge"; export const cn=(...values)=>twMerge(clsx(values));');
  for (const variant of variants) {
    const names = byVariant[variant];
    for (const name of new Set([...names.filter(name=>!recipes[name]),"button","input","textarea","separator","checkbox"])) {
      const path = work + "/" + variant + "/" + name + ".tsx";
      const upstream = await readFile(path,"utf8");
      for (const token of upstream.split(/[\s"`<>]+/)) tokens.add(token);
      await writeFile(path,upstream.replaceAll('from "@/app/(create)/components/icon-placeholder"','from "../icons"').replaceAll('from "cn"','from "../utils"').replaceAll('from "@/registry/bases/'+variant+'/ui/','from "./'));
    }
    for (const name of names) {
      const recipe = recipes[name];
      let setup;
      if (recipe) {
        const [filename, demo] = recipe;
        const path = work+"/publisher-examples/"+variant+"/"+filename+".tsx";
        const source = await readFile(path,"utf8");
        for (const token of source.split(/[\s"`<>]+/)) tokens.add(token);
        let local = source.replaceAll('from "@/styles/'+variant+'-nova/ui/','from "../../'+variant+'/');
        if (name === "data-table") {
          // Keep the publisher's real TanStack sorting/filtering/selection.
          // Remove only its unrelated example Actions column: it has two
          // non-functional placeholders and asks an opaque frame to copy data.
          const actions = /  columnHelper\.display\(\{\n    id: "actions",[\s\S]+?^  \}\),\n/m;
          if (!actions.test(local)) throw Error("Unrecognized pinned Nova table actions");
          local = local.replace(actions,"");
        }
        await writeFile(path,local);
        setup = `import {${demo} as PublisherDemo} from "./publisher-examples/${variant}/${filename}";const Demo=()=> <div className="nova-published-recipe" data-recipe="${name}"><PublisherDemo/></div>;`;
      } else {
        const [module, exported] = name === "sonner" ? ["sonner-fixture","paired"]
          : existing.includes(name) ? ["fixtures","fixtures"]
          : paired.includes(name) ? ["paired-fixtures","paired"] : ["expansion","expansion"];
        setup = `import * as C from "./${variant}/${name}";import {Button} from "./${variant}/button";import {${exported} as fixtures} from "./${module}";const fixture=fixtures[${JSON.stringify(name)}];const Demo=()=>fixture(C,{Button},${variant==="base"});`;
      }
      const key = variant + "-" + name;
      const entry = work + "/" + key + ".tsx";
      entries[key] = entry;
      await writeFile(entry,`${setup}import {createRoot} from "react-dom/client";import {useEffect} from "react";
      let root=document.getElementById("root");function Example(){useEffect(()=>{const ready=()=>{if(root.firstElementChild && document.querySelector("link[rel=stylesheet]")?.sheet) parent.postMessage("outcraft-preview-ready","*")};if(document.readyState==="complete")ready();else window.addEventListener("load",ready,{once:true});},[]);return <Demo/>};createRoot(root).render(<Example/>);`);

    }
  }
  const styles = await readFile(work+"/nova.css","utf8");
  // Exact upstream sections; we don't compile unrelated application styles.
  const wanted = new Set([...Object.values(byVariant).flat().filter(name=>!["collapsible","aspect-ratio","direction","spinner","sonner",...Object.keys(recipes)].includes(name)),"input","textarea","separator"].map(name=>name.replaceAll("-"," ").toLowerCase()));
  const scoped = styles.replace(/^\.style-nova\s*\{|\}\s*$/g,"").split(/(?=\/\* MARK:)/).filter(section=>wanted.has(section.match(/MARK: (.*?) \*\//)?.[1]?.toLowerCase()));
  if (scoped.length !== wanted.size) throw Error("Missing reviewed Nova style section");
  const css = await compile((await readFile("node_modules/tailwindcss/index.css", "utf8"))+"\n"+(await readFile(work+"/tw-animate.css","utf8"))+"\n"+(await readFile(work+"/shadcn-utils.css","utf8"))+"\n"+(await readFile(work+"/theme.css","utf8"))+"\n.style-nova {"+scoped.join("\n")+"}");
  await writeFile(dest + "/frame.css", css.build([...tokens].filter(token=>token.length<800)));
  await build({entryPoints:entries,outdir:dest,format:"esm",bundle:true,splitting:true,jsx:"automatic",minify:true,outExtension:{".js":".mjs"}});
  await Promise.all([
    copyFile(work+"/LICENSE.txt",dest+"/LICENSE-shadcn.txt"),
    copyFile(work+"/TW-ANIMATE-LICENSE.txt",dest+"/LICENSE-tw-animate-css.txt"),
    copyFile("node_modules/@base-ui/react/LICENSE",dest+"/LICENSE-base-ui.txt"),
    copyFile("node_modules/lucide-react/LICENSE",dest+"/LICENSE-lucide.txt"),
    copyFile("node_modules/radix-ui/LICENSE",dest+"/LICENSE-radix-ui.txt"),
    copyFile("data/local-demos/shadcn/EMBLA-LICENSE.md",dest+"/LICENSE-embla.txt"),
    copyFile("node_modules/react-day-picker/LICENSE",dest+"/LICENSE-react-day-picker.txt"),
    copyFile("data/nova/INPUT-OTP-LICENSE.txt",dest+"/LICENSE-input-otp.txt"),
    copyFile("node_modules/vaul/LICENSE.md",dest+"/LICENSE-vaul.txt"),
    copyFile("node_modules/sonner/LICENSE.md",dest+"/LICENSE-sonner.txt"),
    copyFile("node_modules/next-themes/license.md",dest+"/LICENSE-next-themes.txt"),
    copyFile("node_modules/date-fns/LICENSE.md",dest+"/LICENSE-date-fns.txt"),
    ...["react-table","table-core","react-store","store"].map(pkg =>
      copyFile(notice(fromTable,"@tanstack/"+pkg),dest+"/LICENSE-tanstack-"+pkg+".txt")),
    copyFile(notice(fromCalendar,"@date-fns/tz","LICENSE.md"),dest+"/LICENSE-date-fns-tz.txt"),
    copyFile(notice(fromCalendar,"date-fns-jalali","LICENSE.md"),dest+"/LICENSE-date-fns-jalali.txt"),
    copyFile("node_modules/cmdk/LICENSE.md",dest+"/LICENSE-cmdk.txt"),
    copyFile("node_modules/react-resizable-panels/LICENSE.md",dest+"/LICENSE-react-resizable-panels.txt"),
  ]);
  await writeFile("dist/nova-demos.mjs",`export default ${JSON.stringify(variants.flatMap(k=>byVariant[k].map(n=>[(k==="radix"?"shadcn":"shadcn-base")+"/"+n,k+"-"+n])).reduce((acc,[id,file])=>({...acc,[id]:file}),{}))};\n`);
} finally { await rm(work,{recursive:true,force:true}); }
