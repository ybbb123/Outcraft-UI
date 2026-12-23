// Optional repo workbench tool. Build first. Use an installed Playwright and
// Chromium; this does not install them, contact publishers, or browse accounts.
import { createServer } from "node:http";
import { mkdir, readFile, realpath, stat, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const dest = resolve(process.argv[2] || "preview-captures");
const match = new RegExp(process.argv[3] || ".*");
const dist = await realpath("dist"), distUrl = pathToFileURL(dist + sep).href;
const { chromium } = process.env.PREVIEW_PLAYWRIGHT
  ? await import(pathToFileURL(resolve(process.env.PREVIEW_PLAYWRIGHT)).href)
  : await import("playwright-core");
const { example } = await import(distUrl + "examples.mjs");
const { default: authored } = await import(distUrl + "thumbnail-manifest.mjs");
const { components } = JSON.parse(await readFile(dist + "/data/gallery.json","utf8"));
const { isNativePreview } = await import(distUrl + "native-preview.mjs");
// Opt into recapturing existing authored gallery stills on the same canvas
// as their frames. Keep special responsive art and reviewed native controls.
const ratio = Number(process.env.PREVIEW_DPR ?? 1);
if (![1, 2].includes(ratio)) throw new Error("PREVIEW_DPR must be 1 or 2");
const toDo = components.filter(r => match.test(r.id) && example(r) &&
  (ratio === 2 || (process.env.PREVIEW_AUTHORED_ONLY
    ? authored[r.id] && !isNativePreview(r) && !["magic-ui/animated-beam", "daisy-ui/timeline"].includes(r.id)
    : !authored[r.id])));
await mkdir(dest,{recursive:true});
const mime={".mjs":"text/javascript",".js":"text/javascript",".json":"application/json",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".webm":"video/webm",".png":"image/png",".gif":"image/gif"};
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,"http://127.0.0.1").pathname;
    if(path==="/__capture"){
      res.writeHead(200,{"Content-Type":"text/html"}).end("<!doctype html><title>Local preview capture</title>");
      return;
    }
    const file=resolve(dist,"."+decodeURIComponent(path));
    if(!file.startsWith(dist+sep)){res.writeHead(403).end();return;}
    const body=await readFile(file);
    res.writeHead(200,{"Access-Control-Allow-Origin":"*","Content-Type":mime[extname(file)]||"application/octet-stream"}).end(body);
  }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://127.0.0.1:"+server.address().port+"/";
const result=[],failures=[];
try {
  while(toDo.length){
    const batch=toDo.splice(0,10);
    const browser=await chromium.launch({executablePath:process.env.PREVIEW_CHROMIUM||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--renderer-process-limit=2"]});
    try {
      const ctx=await browser.newContext({viewport:{width:512,height:288},deviceScaleFactor:ratio,locale:"en-US"});
      await ctx.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
      const page=await ctx.newPage();
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      for(const row of batch){
        if(!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(row.id))continue;
        const filename=resolve(dest,row.id.replace("/","--")+".png");
        if(!process.env.PREVIEW_FORCE && (await stat(filename).catch(()=>null))?.size>300){result.push(row.id);continue;}
        try{
          errors.length=0;
          await page.goto(base+"__capture",{waitUntil:"domcontentloaded",timeout:6000});
          await page.evaluate(html=>{
            window.previewReady=false;
            window.addEventListener("message",e=>{if(e.source===frame.contentWindow&&e.data==="outcraft-preview-ready")window.previewReady=true;});
            const frame=document.createElement("iframe");
            frame.setAttribute("sandbox","allow-scripts");frame.style.cssText="position:absolute;inset:0;width:100%;height:100%;border:0";
            frame.srcdoc=html;document.body.append(frame);
          },example(row).replaceAll(distUrl,base));
          await page.waitForFunction(()=>window.previewReady===true,{},{timeout:5500});
          await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
          await page.waitForTimeout(Number(process.env.PREVIEW_PAINT_MS) || 140);
          if(errors.length)throw new Error(errors.join("; "));
          await page.screenshot({path:filename,timeout:6000});
          result.push(row.id);
        }catch(error){failures.push({id:row.id,error:String(error).slice(0,280)});}
      }
    }finally{await browser.close().catch(()=>{});}
  }
}finally{server.close();}
await writeFile(dest+"/capture-results.json",JSON.stringify({result,failures},null,2));
console.log(JSON.stringify({capturedOrReused:result.length,failures},null,2));
if(failures.length)process.exitCode=1;
