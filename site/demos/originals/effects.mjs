// Original geometry, styles, and logic for the Outcraft demos. Nothing is imported
// from the reference publishers. No external runtime, media, or permissions.
const root = document.querySelector("#root");
const id = root?.dataset.effect;
const controls = (...labels) => '<div class="controls">' + labels.map((label,i) => '<button type="button" data-action="'+i+'">'+label+'</button>').join("") + '</div>';
const label = (name,note) => '<div class="caption"><h2>'+name+'</h2><p>'+note+'</p></div>';
const panel = (classes,inner,attrs="") => '<section class="panel '+classes+'" '+attrs+'>'+inner+'</section>';
const svg = (body) => '<svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+body+'</svg>';
const rect = '<rect x="28" y="20" width="264" height="120" rx="23" pathLength="900" fill="none" stroke-width="2.6"';
const art = '<defs><linearGradient id="hills" x2="1" y2="1"><stop stop-color="#9bcddf"/><stop offset="1" stop-color="#4f477c"/></linearGradient></defs><path fill="url(#hills)" d="M0 77 90 26 157 102l61-63 102 72v49H0z"/><path fill="#211a49" d="m0 130 71-35 48 47 67-50 32 23 58-31 44 29v47H0z"/><circle fill="#fbd8ae" cx="225" cy="38" r="14"/>';
const demos = {
  "gradient-tide": panel("tide",label("Gradient Tide","A quiet color field")) + controls("Cool","Warm"),
  "cursor-lantern": panel("lantern",label("Cursor Lantern","Move to reveal the grid"),'tabindex="0" aria-label="Move the pointer or use arrow keys to move the light"') + controls("Center light"),
  "depth-deck": panel("depth",'<div>'+svg(art)+label("After the rain","FIELD NOTE NO. 02")+'</div>','tabindex="0" aria-label="Move pointer or use arrow keys to tilt the card"') + controls("Reset tilt"),
  "kinetic-heading": panel("kinetic",'<div class="caption"><h2 aria-label="Motion Lab">'+[..."Motion Lab"].map((v,i)=>'<span aria-hidden="true" style="--i:'+i+'">'+(v===" "?"&nbsp;":v)+'</span>').join("")+'</h2><p>Type, with a beat</p></div>') + controls("Replay"),
  "circuit-trace": panel("circuit",svg(rect+' stroke="#716ca4"/>'+rect+' class="pulse" stroke="#80edd3"/>')+label("Circuit Trace","Signal on the line")) + controls("Pause","Restart"),
  "mosaic-sweep": panel("mosaic",'<div class="tiles" aria-hidden="true">'+Array.from({length:56},()=>'<i></i>').join("")+'</div>'+label("Mosaic Sweep","A patterned ripple")) + controls("Send wave"),
  "elastic-rail": panel("elastic",'<div class="rail" role="group" aria-label="Preview mode"><button type="button" data-mode="0" aria-pressed="true">Overview</button><button type="button" data-mode="1" aria-pressed="false">Details</button><button type="button" data-mode="2" aria-pressed="false">History</button></div>'),
  "orbit-signals": panel("orbit",svg('<ellipse cx="160" cy="80" rx="86" ry="45" stroke="#59708f" fill="none"/><ellipse cx="160" cy="80" rx="59" ry="59" stroke="#485b7a" fill="none"/><g class="sats"><circle cx="246" cy="80" r="6" fill="#80edd3"/><circle cx="107" cy="56" r="5" fill="#bbaffd"/><circle cx="160" cy="139" r="4" fill="#ffcb94"/></g>')+label("Orbit Signals","Three nodes"))+controls("Reverse orbit"),
};
if (Object.hasOwn(demos,id)) {
  root.innerHTML = demos[id];
  const display = root.querySelector(".panel");
  let x=50,y=50,step=0;
  const pointer = (a,b) => {
    x=Math.min(100,Math.max(0,a)); y=Math.min(100,Math.max(0,b));
    display.style.setProperty("--x",x+"%");display.style.setProperty("--y",y+"%");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      display.style.setProperty("--rx",((50-y)*.24).toFixed(2)+"deg");
      display.style.setProperty("--ry",((x-50)*.33).toFixed(2)+"deg");
    }
  };
  if (["cursor-lantern","depth-deck"].includes(id)) {
    let frame=0,pending;
    display.addEventListener("pointermove",event=>{
      pending=[event.clientX,event.clientY];
      if(frame)return;
      frame=requestAnimationFrame(()=>{const r=display.getBoundingClientRect();pointer((pending[0]-r.x)/r.width*100,(pending[1]-r.y)/r.height*100);frame=0;});
    },{passive:true});
    display.addEventListener("keydown",event=>{const d={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[event.key];if(d){event.preventDefault();pointer(x+d[0],y+d[1]);}});
  }
  const restart = element => {
    if (!element) return;
    for(const animation of element.getAnimations({subtree:true})) animation.currentTime=0;
  };
  const wave = () => {
    const origin=(6+step++*19)%56;
    root.querySelectorAll(".tiles i").forEach((el,i)=>{
      el.style.setProperty("--d",Math.abs(i%14-origin%14)+Math.abs((i/14|0)-(origin/14|0)));
      el.classList.add("lit");
    });
    restart(display);
  };
  if (id==="mosaic-sweep") wave();
  root.addEventListener("click",event=>{
    const button=event.target.closest("button");
    if(!button)return;
    if(id==="gradient-tide"){
      const warm=button.dataset.action==="1";display.classList.toggle("warm",warm);
      root.querySelectorAll("[data-action]").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
    }else if(id==="cursor-lantern"||id==="depth-deck") pointer(50,50);
    else if(id==="kinetic-heading") restart(display);
    else if(id==="circuit-trace"){
      if(button.dataset.action==="0"){const paused=display.classList.toggle("paused");button.textContent=paused?"Resume":"Pause";}
      else restart(display);
    }else if(id==="mosaic-sweep") wave();
    else if(id==="elastic-rail"){root.querySelector(".rail").style.setProperty("--segment",button.dataset.mode);root.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));}
    else if(id==="orbit-signals") {const backwards=display.classList.toggle("backwards");button.setAttribute("aria-pressed",String(backwards));}
  });
  const ready=()=>{if(document.querySelector("link")?.sheet && root.firstElementChild) parent.postMessage("ybc-preview-ready","*");};
  if(document.readyState==="complete")ready();else addEventListener("load",ready,{once:true});
} else if (root && ["revision-wipe","waypoint-story","field-lens"].includes(id)) {
  import("./controls.mjs").then(({renderControl}) => renderControl(root,id)).then((ready) => {
    if (ready && root.firstElementChild) parent.postMessage("ybc-preview-ready","*");
  }).catch(() => { /* The catalogue's preview loader handles a failed asset. */ });
}
if(root && ["order-board","milestone-meter","tool-harbor","survey-lines"].includes(id)){
  const sheet=document.createElement("link");sheet.rel="stylesheet";sheet.href=new URL("./studio.css",import.meta.url);
  const loaded=new Promise(resolve=>{sheet.addEventListener("load",()=>resolve(true),{once:true});sheet.addEventListener("error",()=>resolve(false),{once:true})});
  document.head.append(sheet);
  Promise.all([loaded,import("./studio.mjs")]).then(([ok,{renderStudio}])=>{
    if(ok&&renderStudio(root,id))parent.postMessage("ybc-preview-ready","*");
  }).catch(()=>{});
}

if(root && ["terrain-board","catalog-scout","dispatch-card"].includes(id)){
  const sheet=document.createElement("link");sheet.rel="stylesheet";sheet.href=new URL("./atelier.css",import.meta.url);
  const loaded=new Promise(resolve=>{sheet.addEventListener("load",()=>resolve(true),{once:true});sheet.addEventListener("error",()=>resolve(false),{once:true})});
  document.head.append(sheet);
  Promise.all([loaded,import("./atelier.mjs")]).then(([ok,{renderAtelier}])=>{
    if(ok&&renderAtelier(root,id))parent.postMessage("ybc-preview-ready","*");
  }).catch(()=>{});
}

const loadStandalone = {
  "magnetic-ink": () => import("./magnetic-ink.mjs").then(m=>m.renderMagneticInk),
  "specimen-shelf": () => import("./specimen-shelf.mjs").then(m=>m.renderSpecimenShelf),
  "elastic-basic": () => import("./elastic-basic.mjs").then(m=>m.renderElasticBasic),
};
if (root && Object.hasOwn(loadStandalone,id)) {
  const css=document.querySelector('link[rel="stylesheet"]');
  const styleReady=css?.sheet?Promise.resolve(true):new Promise(resolve=>{
    css?.addEventListener("load",()=>resolve(true),{once:true});
    css?.addEventListener("error",()=>resolve(false),{once:true});
  });
  Promise.all([styleReady,loadStandalone[id]()]).then(([ok,render])=>{
    if(!ok)return;
    const mounted=render(root);
    if(!mounted)return;
    if(typeof mounted==="function")addEventListener("pagehide",mounted,{once:true});
    parent.postMessage("ybc-preview-ready","*");
  }).catch(()=>{ /* The catalogue handles a failed local asset. */ });
}
