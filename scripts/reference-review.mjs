// Local review fixture. Captures the independent implementation, not the
// publisher website. Match and review a separately observed publisher state.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdir, writeFile, readFile, realpath} from 'node:fs/promises';
import {dirname, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repo=dirname(dirname(fileURLToPath(import.meta.url)));
const [moduleName, exportName, output, ...sizes]=process.argv.slice(2);
if (!/^[\w-]+\.mjs$/.test(moduleName??'') || !/^[$\w]+$/.test(exportName??'') || !output) {
  throw Error('Usage: node scripts/reference-review.mjs MODULE.mjs EXPORT OUTPUT [WIDTHxHEIGHT...]');
}
const dimensions=(sizes.length?sizes:['665x493','375x493']).map(size=>{
  const m=/^(\d{3,4})x(\d{3,4})$/.exec(size);
  if(!m || +m[1]<240 || +m[1]>2000 || +m[2]<160 || +m[2]>1600) throw Error('Invalid fixture viewport: '+size);
  return {width:+m[1],height:+m[2]};
});
const local=resolve(repo,'site/demos/originals');
const target=await realpath(resolve(local,moduleName));
if(!target.startsWith((await realpath(local))+sep)) throw Error('Fixture must be a first-party demo');
const code=await readFile(target);
const pw=process.env.OUTCRAFT_PLAYWRIGHT;
const {chromium}=await import(pw?pathToFileURL(resolve(pw)).href:'playwright-core');
const out=resolve(output);
await mkdir(out,{recursive:true});
const server=createServer((req,res)=>{
  if(req.url==='/'){
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; connect-src 'none'"});
    res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,main{width:100%;height:100%;margin:0}main{display:grid;place-items:center}</style><main></main><script type="module">import { ${exportName} as render } from './fixture.mjs'; const dispose = await render(document.querySelector('main')); if(typeof dispose==='function')addEventListener('pagehide',dispose,{once:true}); document.documentElement.dataset.ready='true';</script></html>`);
  }else if(req.url==='/fixture.mjs'){
    res.writeHead(200,{'content-type':'text/javascript; charset=utf-8'});res.end(code);
  }else{res.writeHead(404);res.end();}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
let browser;
try{
  const executablePath=process.env.OUTCRAFT_CHROMIUM;
  browser=await chromium.launch(executablePath?{executablePath}:{});
  const states=[];
  for(const viewport of dimensions){
    const phone=viewport.width<480;
    const page=await browser.newPage({viewport,deviceScaleFactor:2,isMobile:phone,hasTouch:phone,locale:'en-US'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.locator('html[data-ready=true]').waitFor({timeout:3500});
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));});
    const stem=`${viewport.width}x${viewport.height}`;
    await page.screenshot({path:resolve(out,stem+'-initial.png')});
    states.push({viewport,deviceScaleFactor:2,touch:phone,initial:stem+'-initial.png',errors});
    await page.close();
  }
  await writeFile(resolve(out,'captures.json'),JSON.stringify({moduleName,exportName,states,status:'initial captures only; no publisher or interaction parity asserted'},null,2)+'\n');
  if(states.some(s=>s.errors.length))process.exitCode=1;
} finally {
  await browser?.close(); server.close();
}
