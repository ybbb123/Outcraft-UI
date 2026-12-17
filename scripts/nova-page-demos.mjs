// Whole-page previews use the publisher's original modules in the existing
// opaque sandbox. Nothing from a network registry is executable at build time.
import { access, appendFile, copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { delimiter, dirname, resolve, sep } from "node:path";
import { build } from "esbuild";
import { compile } from "tailwindcss";

const root=resolve("data/nova-pages");
const nova=resolve("data/nova");
const vendored=resolve(root,"source");
const out=resolve("dist/demos/nova-pages");
const req=createRequire(import.meta.url);
const extra=(process.env.NODE_PATH||"").split(delimiter).filter(Boolean).map(value=>resolve(value));
const manifest=JSON.parse(await readFile(resolve(root,"verified.json"),"utf8"));
const temp=await mkdtemp(resolve(".nova-pages-"));
const appFile=(kind,variant,name)=>resolve(vendored,variant,kind,name);
const pkg=(name)=>req.resolve(name,{paths:[resolve("."),...extra.map(dir=>dirname(dir))]});

// Derive notices from exact inputs to the browser bundle, including any
// nested version used by this lane rather than the package at the repo root.
async function publishNotices(meta) {
  const notices = resolve(out,"licenses"), found = new Map();
  await mkdir(notices,{recursive:true});
  for (const input of Object.keys(meta.inputs)) {
    const path=resolve(input), marker=sep+"node_modules"+sep, offset=path.lastIndexOf(marker);
    if(offset<0) continue;
    const segments=path.slice(offset+marker.length).split(sep);
    const keep=segments[0].startsWith("@")?2:1;
    // Scope starts at the real node_modules package root. Packages can
    // contain subpath package.json files used only for Node module exports.
    const current=resolve(path.slice(0,offset+marker.length),...segments.slice(0,keep));
    const pkg=JSON.parse(await readFile(resolve(current,"package.json"),"utf8"));
    if(pkg.name && pkg.version) found.set(pkg.name+"@"+pkg.version,{...pkg,dir:current});
  }
  const manifest=[],missing=[];
  for (const pkg of [...found.values()].sort((a,b)=>a.name.localeCompare(b.name))) {
    const sid = pkg.name.replaceAll(/[^a-z0-9-]/gi,"-")+"-"+pkg.version;
    const texts=(await readdir(pkg.dir)).filter(name=>/^(?:licen[cs]e|notice)(?:[-._]|$)/i.test(name));
    if (!texts.length && pkg.name.startsWith("@radix-ui/") && pkg.license==="MIT" &&
        pkg.repository?.url==="git+https://github.com/radix-ui/primitives.git") {
      // Some small packages in the same MIT monorepo omit LICENSE from npm.
      // Keep the notice shipped by that repository's installed umbrella package.
      await copyFile(resolve("node_modules/radix-ui/LICENSE"), resolve(notices,sid+"-LICENSE"));
      texts.push("LICENSE");
    } else {
      if (!texts.length) { missing.push(pkg.name+"@"+pkg.version+" "+JSON.stringify(pkg.repository??{})); continue; }
      for (const name of texts) await copyFile(resolve(pkg.dir,name),resolve(notices,sid+"-"+name));
    }
    manifest.push({package:pkg.name, version:pkg.version, license:pkg.license??null, files:texts.map(name=>sid+"-"+name)});
  }
  if(missing.length) throw Error("Missing browser-bundle notices: "+missing.join("; "));
  await copyFile(resolve(nova,"TW-ANIMATE-LICENSE.txt"),resolve(notices,"tw-animate-css-LICENSE.txt"));
  await writeFile(resolve(notices,"manifest.json"),JSON.stringify(manifest,null,2)+"\n");
}

async function resolveSource(base) {
  for(const path of [base,base+".tsx",base+".ts",base+".json",resolve(base,"index.tsx")]){
    try{await access(path);return path;}catch{}
  }
}

try {
  await mkdir(out,{recursive:true});
  const icons=JSON.parse(await readFile(resolve(root,"icon-names.json"),"utf8"));
  const iconModule = names => `import {${names.join(",")}} from "lucide-react";
    const supported = {${names.join(",")}};
    export function IconPlaceholder({lucide,tabler,hugeicons,phosphor,remix,...props}) {
      const Icon=supported[lucide]; if(!Icon) throw Error("Unreviewed Nova block icon: "+lucide);
      return <Icon {...props}/>;
    }`;
  await writeFile(resolve(temp,"icons.tsx"),iconModule(icons));
  await writeFile(resolve(temp,"auth-icons.tsx"),iconModule(["GalleryVerticalEndIcon"]));
  await writeFile(resolve(temp,"utils.ts"),'import {clsx} from "clsx";import {twMerge} from "tailwind-merge";export const cn=(...values)=>twMerge(clsx(values));');

  const entryPoints = {}, mapping = {};
  for(const [variant,names] of Object.entries(manifest)){
    if(!["base","radix"].includes(variant)) throw Error("Invalid Nova block variant");
    for(const name of names){
      if(!/^(?:login-0[1-5]|signup-0[1-5]|sidebar(?:-(?:0[1-9]|1[0-6]))?|dashboard-01|chart|example|form|message-scroller|questionnaire)$/.test(name)) throw Error("Invalid Nova page entry: "+name);
      const key=variant+"-"+name, auth=/^(login|signup)-/.test(name), localForm=name==="form"||name==="questionnaire";
      const path=resolve(temp,key+".tsx");
      let content;
      if(name==="sidebar"){
        const eg=resolve(root,"examples",variant,"sidebar-demo.tsx");
        content=`import AppSidebar from ${JSON.stringify(eg)};
          import {SidebarProvider,SidebarInset,SidebarTrigger} from "@/registry/bases/${variant}/ui/sidebar";
          function Demo(){return <SidebarProvider><AppSidebar/><SidebarInset><header className="flex min-h-12 items-center gap-3 border-b px-3"><SidebarTrigger/><strong>Workspace</strong></header><p className="p-4 text-sm text-muted-foreground">Open the sidebar to browse the sample workspace.</p></SidebarInset></SidebarProvider>}`;
      } else if(name==="form"){
        const recipe=await readFile(resolve(root,"recipes/form-rhf-demo.tsx"),"utf8");
        const file=resolve(temp,"form-"+variant+".tsx");
        await writeFile(file,recipe.replaceAll("@/registry/new-york-v4/ui/","@/registry/bases/"+variant+"/ui/"));
        content=`import Recipe from ${JSON.stringify(file)};
          import {Toaster} from "@/registry/bases/${variant}/ui/sonner";
          function Demo(){return <main className="nova-native-fixture" data-native="form"><Recipe/><Toaster position="bottom-center"/></main>}`;
      } else if(name==="message-scroller"||name==="questionnaire"){
        const scroller=name==="message-scroller";
        const file=resolve(root,"examples",variant,scroller?"message-scroller-opening-position.tsx":"questionnaire-demo.tsx");
        const component=scroller?"MessageScrollerOpeningPosition":"QuestionnaireDemo";
        content=`import {${component} as Recipe} from ${JSON.stringify(file)};
          ${scroller?"":`import {Toaster} from "@/registry/bases/${variant}/ui/sonner";`}
          function Demo(){return <main className="nova-native-fixture"><Recipe/>${scroller?"":'<Toaster position="bottom-center"/>'}</main>}`;
      } else if(name==="example"){
        const file=appFile("components",variant,"example.tsx");
        content=`import {useState} from "react";import {ExampleWrapper,Example as PublisherExample} from ${JSON.stringify(file)};
          import {Button} from "@/registry/bases/${variant}/ui/button";
          function Demo(){const [checked,setChecked]=useState(false);return <ExampleWrapper><PublisherExample title="Release notes" className="p-4!"><Button onClick={()=>setChecked(v=>!v)}>{checked?"Reviewed":"Mark reviewed"}</Button></PublisherExample><PublisherExample title="Preview settings" className="p-4!"><p className="text-sm text-muted-foreground">The same examples stack on a narrow screen.</p></PublisherExample></ExampleWrapper>}`;
      } else if(name==="chart"){
        const chart=appFile("blocks",variant,"dashboard-01/components/chart-area-interactive.tsx");
        content=`import {ChartAreaInteractive} from ${JSON.stringify(chart)};
          function Demo(){return <div className="nova-block-chart"><ChartAreaInteractive/></div>}`;
      } else {
        const page=appFile("blocks",variant,name+"/page.tsx");
        content=`import Demo from ${JSON.stringify(page)};`;
      }
      entryPoints[key]=path;
      mapping[(variant==="base"?"shadcn-base/":"shadcn/")+name]=key;
      await writeFile(path,content+`
        import {createRoot} from "react-dom/client";import {useEffect,useState} from "react";
        import {TooltipProvider} from "@/registry/bases/${variant}/ui/tooltip";
        const auth=${auth}, localForm=${localForm};
        const root=document.getElementById("root");
        function Example(){
          const [note,setNote]=useState(auth?"Local demo · use sample details only":"");
          useEffect(()=>{
            if(auth)for(const el of root.querySelectorAll("form,input"))el.autocomplete="off";
            const submitLocally=(form,control)=>{
              if(form.reportValidity())form.dispatchEvent(new SubmitEvent("submit",{
                bubbles:true,cancelable:true,...(control?{submitter:control}:{})
              }));
            };
            const redirect=(event)=>{
              const a=event.target.closest?.("a[href]");
              if(a){event.preventDefault();setNote("Links are disabled in this local demo.");return;}
              if(localForm){
                const control=event.target.closest?.("button,input[type=submit]");
                if(control?.type==="submit"&&control.form){
                  event.preventDefault();submitLocally(control.form,control);
                }
              }
              if(!auth)return;
              const button=event.target.closest?.("form button");
              if(button?.type==="submit"&&button.form.reportValidity()){
                event.preventDefault();setNote("Demo only. Nothing was submitted.");
              }else if(button?.type==="button"){event.preventDefault();setNote("Demo only. Sign-in is disabled.");}
            };
            const submit=(event)=>{event.preventDefault();if(auth)setNote("Demo only. Nothing was submitted.");};
            const key=(event)=>{
              if(localForm&&event.key==="Enter"&&event.target.matches?.("form input")){
                event.preventDefault();submitLocally(event.target.form);
              }
              if(auth&&event.key==="Enter"&&event.target.matches?.("form input")&&event.target.form.reportValidity()){
                event.preventDefault();setNote("Demo only. Nothing was submitted.");
              }
            };
            document.addEventListener("click",redirect,true);
            document.addEventListener("auxclick",redirect,true);
            document.addEventListener("submit",submit,true);
            document.addEventListener("keydown",key,true);
            const ready=()=>{if(root.firstElementChild&&document.querySelector("link[rel=stylesheet]")?.sheet)parent.postMessage("ybc-preview-ready","*")};
            if(document.readyState==="complete")ready();else window.addEventListener("load",ready,{once:true});
            return ()=>{
              document.removeEventListener("click",redirect,true);document.removeEventListener("auxclick",redirect,true);
              document.removeEventListener("submit",submit,true);document.removeEventListener("keydown",key,true);
            };
          },[]);
          return <><TooltipProvider><Demo/></TooltipProvider><output className="nova-page-status" role="status">{note}</output></>;
        }
        createRoot(root).render(<Example/>);`);
    }
  }

  // Only shipped MIT TSX is loaded. Keep its source bytes unchanged; use the
  // out-of-origin sample assets and memory-only toggle when bundling it.
  const buildAdapter={name:"nova-page-offline",setup(build){
    build.onResolve({filter:/^(?:cn|@\/lib\/utils)$/},()=>({path:resolve(temp,"utils.ts")}));
    build.onResolve({filter:/^@\/app\/\(create\)\/components\/icon-placeholder$/},args=>({path:resolve(temp,/\/blocks\/(?:login|signup)-/.test(args.importer)?"auth-icons.tsx":"icons.tsx")}));
    build.onResolve({filter:/^(?:react|react-dom)(?:\/.*)?$/},args=>({path:req.resolve(args.path)}));
    build.onResolve({filter:/^zod$/},args=>(args.importer.startsWith(root+sep)||args.importer.startsWith(resolve(temp,"form-")))?{path:pkg("zod-nova")}:undefined);
    build.onResolve({filter:/^@\/(registry\/bases\/|styles\/)/},async ({path})=>{
      const expression=/^@\/(?:registry\/bases\/|styles\/)(base|radix)(?:-(?:nova|rhea))?\/(.+)$/;
      const hit=path.match(expression);
      if(!hit)return{errors:[{text:"Unknown upstream Nova block alias "+path}]};
      const [,variant,file]=hit;
      const candidates=[resolve(vendored,variant,file)];
      if(file.startsWith("ui/"))candidates.push(resolve(nova,variant,file.slice(3)));
      for(const candidate of candidates){const local=await resolveSource(candidate);if(local)return{path:local};}
      return {errors:[{text:"Unreviewed Nova source "+path}]};
    });
    build.onLoad({filter:/\.[jt]sx?$/},async ({path})=>{
      if(![root,nova].some(prefix=>path.startsWith(prefix+sep)))return;
      let text=await readFile(path,"utf8");
      if(/\/ui\/sidebar\.tsx$/.test(path)){
        const cookie=/^\s*document\.cookie = .*$/m;
        if(!cookie.test(text))throw Error("Unexpected Nova Sidebar persistence code");
        text=text.replace(cookie,"\n      // Preview frames intentionally keep sidebar preference in memory only.");
      }
      if (path.endsWith("/base/blocks/dashboard-01/components/chart-area-interactive.tsx")) {
        const marker="value={timeRange}";
        if(!text.includes(marker)) throw Error("Unrecognized Nova chart range selector");
        // Base UI Select uses item labels to present its selected value.
        text=text.replace(marker,'items={[{value:"90d",label:"Last 3 months"},{value:"30d",label:"Last 30 days"},{value:"7d",label:"Last 7 days"}]} '+marker);
      }
      if (path.endsWith("/sidebar-16/components/site-header.tsx")) {
        const toggle='onClick={toggleSidebar}';
        if(!text.includes(toggle)) throw Error("Unrecognized Nova top-bar sidebar toggle");
        text=text.replace(toggle,'aria-label="Toggle Sidebar" '+toggle);
      }
      text=text
        .replaceAll('src="/placeholder.svg"','src={new URL("./workspace.svg",import.meta.url).href}')
        .replaceAll('alt="Image"','alt="Decorative workspace illustration"')
        .replaceAll('"/avatars/shadcn.jpg"','new URL("./person.svg",import.meta.url).href');
      return{contents:text,loader:path.endsWith(".tsx")?"tsx":"ts",resolveDir:dirname(path)};
    });
  }};

  const result=await build({entryPoints,outdir:out,format:"esm",bundle:true,splitting:true,jsx:"automatic",minify:true,metafile:true,outExtension:{".js":".mjs"},nodePaths:extra,plugins:[buildAdapter]});
  // Route auth alone to its small stylesheet (and only its own input graph).
  // Deep sidebar/dashboard styles load on demand, not on every auth card.
  const inputs = result.metafile.inputs;
  const authInputs = new Set(), visit = input => {
    if (authInputs.has(input) || !inputs[input]) return;
    authInputs.add(input);
    for (const entry of inputs[input].imports) if (!entry.external) visit(entry.path);
  };
  for(const input of Object.keys(inputs)) {
    if(Object.entries(entryPoints).some(([key,path])=>/-(login|signup)-/.test(key)&&resolve(input)===path))visit(input);
  }
  const tokensFor=async paths=>{
    const tokens=new Set();
    for(const input of paths){
      const path=resolve(input);
      if(![root,nova,temp].some(base=>path.startsWith(base+sep))||!(/\.[jt]sx?$/.test(path)))continue;
      for(const token of (await readFile(path,"utf8")).split(/[\s"`<>]+/))if(token.length<800)tokens.add(token);
    }
    return [...tokens];
  };
  const fullStyle=await readFile(resolve(nova,"nova.css"),"utf8");
  const sections=new Set(["alert","badge","button","card","checkbox","field","input","input group","label","separator","textarea","tooltip"]);
  const authStyle=".style-nova {"+fullStyle.replace(/^\.style-nova\s*\{|\}\s*$/g,"")
    .split(/(?=\/\* MARK:)/).filter(part=>sections.has(part.match(/MARK: (.*?) \*\//)?.[1]?.toLowerCase())).join("\n")+"}";
  const cssParts=await Promise.all([
    readFile("node_modules/tailwindcss/index.css","utf8"),readFile(resolve(nova,"tw-animate.css"),"utf8"),
    readFile(resolve(nova,"shadcn-utils.css"),"utf8"),readFile(resolve(nova,"theme.css"),"utf8"),
    readFile(resolve(root,"frame.css"),"utf8"),
  ]);
  const writeStyle=async (name,style,paths)=>{
    const css=await compile([...cssParts,style].join("\n"));
    await writeFile(resolve(out,name),css.build(await tokensFor(paths)));
  };
  await writeStyle("frame.css",authStyle,authInputs);
  if (Object.keys(mapping).some(id=>!/\/(login|signup)-/.test(id))) await writeStyle("pages.css",fullStyle,Object.keys(inputs));
  await publishNotices(result.metafile);
  await Promise.all(["workspace.svg","person.svg"].map(name=>copyFile(resolve(root,name),resolve(out,name))));
  await copyFile(resolve(nova,"LICENSE.txt"),resolve(out,"LICENSE-shadcn.txt"));
  await appendFile("dist/nova-demos.mjs",`export const novaPages=${JSON.stringify(mapping)};\n`);
}finally{await rm(temp,{recursive:true,force:true});}
