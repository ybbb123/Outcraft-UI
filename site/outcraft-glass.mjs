/* Outcraft Glass v2. Original optics, inspired by curved-edge lensing:
   a shallow clear center and rapidly changing surface normals at the curved rim.
   No iframe readback, dependency, or continuous GPU loop. */
const SVG_NS = "http://www.w3.org/2000/svg";
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function buildOptics(width, height, radius, strength = 30, maxSize = 1440) {
  width = Math.max(2, width); height = Math.max(2, height);
  radius = clamp(radius, 1, Math.min(width, height) / 2);
  const size = Math.min(1, maxSize / Math.max(width, height), Math.sqrt(210000/(width*height)));
  const w = Math.max(2, Math.round(width * size)), h = Math.max(2, Math.round(height * size));
  const displacement = new Uint8ClampedArray(w*h*4);
  const rim = new Uint8ClampedArray(w*h*4);
  const edgeMask = new Uint8ClampedArray(w*h*4);
  const bevel = Math.min(23, radius*.95, Math.min(width,height)*.35);
  const scale = strength*2;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const px=(x+.5)*width/w-width/2, py=(y+.5)*height/h-height/2;
    const qx=Math.abs(px)-(width/2-radius), qy=Math.abs(py)-(height/2-radius);
    const ox=Math.max(qx,0), oy=Math.max(qy,0), len=Math.hypot(ox,oy);
    const d=radius-len-Math.min(Math.max(qx,qy),0), j=(y*w+x)*4;
    displacement[j]=displacement[j+1]=displacement[j+2]=128; displacement[j+3]=255;
    if (d<0 || d>bevel) continue;
    const nx=Math.sign(px)*(len>0?ox/len:qx>qy?1:0);
    const ny=Math.sign(py)*(len>0?oy/len:qx>qy?0:1);
    // A rounded optical shoulder with a smoothly vanishing displacement at
    // the inner boundary. Gather nearby scene pixels toward the curved edge.
    const t=clamp(d/bevel,0,1);
    const slope=(1-t)/Math.sqrt(Math.max(.014,1-(1-t)**2));
    const incident=Math.atan(slope);
    const refraction=Math.asin(Math.sin(incident)/1.50);
    const shift=clamp(strength*1.8*Math.tan(incident-refraction)*(1-smooth(t)),0,strength);
    displacement[j]=Math.round(255*clamp(.5-nx*shift/scale,0,1));
    displacement[j+1]=Math.round(255*clamp(.5-ny*shift/scale,0,1));
    edgeMask[j]=edgeMask[j+1]=edgeMask[j+2]=255;
    edgeMask[j+3]=Math.round(255*(1-smooth((t-.27)/.66)));
    // Two grazing specular lobes, separated by a fine contact shadow.
    // The shape itself defines the highlight; no opaque painted-on border.
    const lightFacing=clamp((-nx*.58-ny*.82),-1,1);
    const fresnel=.04+.96*Math.pow(1-Math.cos(incident),5);
    const spec=Math.pow(Math.max(0,lightFacing),4)*.80+Math.pow(Math.max(0,-lightFacing),6)*.51;
    const line=Math.exp(-Math.pow((d-1.15)/.84,2));
    const inner=Math.exp(-Math.pow((d-3.9)/2.15,2));
    const bright=line*(.10+spec)+fresnel*.26;
    const dark=inner*(.055+.10*Math.max(0,-lightFacing));
    const v=bright-dark;
    rim[j]=rim[j+1]=rim[j+2]=v>=0?255:18;
    rim[j+3]=Math.round(255*clamp(Math.abs(v),0,.94));
  }
  return {w,h,displacement,rim,edgeMask,scale};
}
function rasterURL(w,h,bytes) {
  const canvas=document.createElement("canvas"); canvas.width=w; canvas.height=h;
  const ctx=canvas.getContext("2d"); if(!ctx) return null;
  const data=ctx.createImageData(w,h); data.data.set(bytes); ctx.putImageData(data,0,0);
  return canvas.toDataURL("image/png");
}
function svgNode(tag,props={}) {
  const n=document.createElementNS(SVG_NS,tag);
  for(const [k,v] of Object.entries(props))n.setAttribute(k,String(v));
  return n;
}
const maps=new Map();
function cachedOptics(w,h,radius,strength) {
  const key=[w,h,radius,strength].map(Math.round).join(":");
  if(maps.has(key))return maps.get(key);
  const data=buildOptics(w,h,radius,strength);
  const value={...data,mapURL:rasterURL(data.w,data.h,data.displacement),
    rimURL:rasterURL(data.w,data.h,data.rim),edgeURL:rasterURL(data.w,data.h,data.edgeMask)};
  if(maps.size>=12)maps.delete(maps.keys().next().value);
  maps.set(key,value); return value;
}
let defs,uniqueID=0;
function initDefs() {
  if(defs)return defs;
  const root=svgNode("svg",{"aria-hidden":"true",width:0,height:0});
  root.style.cssText="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  defs=svgNode("defs"); root.append(defs); document.body.append(root); return defs;
}
function installFilter(el,width,height,radius,strength,centerBlur=0) {
  const {mapURL,rimURL,edgeURL,scale}=cachedOptics(width,height,radius,strength);
  if(rimURL)el.style.setProperty("--og-rim-image",'url("'+rimURL+'")');
  if(!mapURL)return;
  const previous=el._outcraftOpticalFilter;
  const filter=svgNode("filter",{id:"outcraft-optical-"+(++uniqueID),
    filterUnits:"userSpaceOnUse",primitiveUnits:"userSpaceOnUse",x:0,y:0,width,height,
    "color-interpolation-filters":"sRGB"});
  initDefs().append(filter); el._outcraftOpticalFilter=filter;
  const image=(href,result)=>svgNode("feImage",{href,x:0,y:0,width,height,preserveAspectRatio:"none",result});
  filter.append(image(mapURL,"optical-map"));
  // A sharp refracting shoulder and diffused interior. The old prototype
  // blurred the entire displaced surface, erasing the lensing at the rim.
  let source="SourceGraphic";
  if(centerBlur>0 && edgeURL) {
    filter.append(image(edgeURL,"edge"),
      svgNode("feGaussianBlur",{in:"SourceGraphic",stdDeviation:centerBlur,edgeMode:"duplicate",result:"soft"}),
      svgNode("feComposite",{in:"SourceGraphic",in2:"edge",operator:"in",result:"sharp-rim"}),
      svgNode("feComposite",{in:"soft",in2:"edge",operator:"out",result:"soft-center"}),
      svgNode("feComposite",{in:"sharp-rim",in2:"soft-center",operator:"arithmetic",k2:1,k3:1,result:"combined"}));
    source="combined";
  }
  filter.append(svgNode("feDisplacementMap",{in:source,in2:"optical-map",scale,xChannelSelector:"R",yChannelSelector:"G"}));
  el.style.setProperty("--og-optics",'url("#'+filter.id+'")');
  previous?.remove();
}
const reducedMotion=typeof matchMedia==="function"?matchMedia("(prefers-reduced-motion: reduce)"):{matches:true};
const reduceOptics=typeof matchMedia==="function"?matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)"):{matches:true};
function chromiumBackdrop() {
  const ua=navigator.userAgent||"";
  return /(?:Chrome|Chromium|Edg)\//.test(ua)&&!/(?:CriOS|EdgiOS|FxiOS)/.test(ua)&&CSS.supports("backdrop-filter",'url("#og-test")');
}
function idle(fn) { if("requestIdleCallback" in window)requestIdleCallback(fn,{timeout:500});else setTimeout(fn,40); }
function createMaterial(host,strength,mobileOnly=false) {
  if(!host)return null;
  host.classList.add("og-glass-host");
  const layer=document.createElement("span"); layer.className="og-material";
  layer.setAttribute("aria-hidden","true"); layer.inert=true;
  layer.hidden=mobileOnly&&!matchMedia("(max-width:635px)").matches;
  const backdrop=document.createElement("span"); backdrop.className="og-material-backdrop";
  const mirror=document.createElement("span"); mirror.className="og-material-mirror";
  const scene=document.createElement("span"); scene.className="og-mirror-scene"; mirror.append(scene);
  const tint=document.createElement("span");tint.className="og-material-tint";
  const rim=document.createElement("span");rim.className="og-material-rim";
  layer.append(backdrop,mirror,tint,rim); host.prepend(layer);
  let pending=false,last="";
  const clear=document.documentElement.dataset.outcraftGlass==="clear";
  function refresh() {
    pending=false;
    if(reduceOptics.matches || (mobileOnly&&!matchMedia("(max-width:635px)").matches)) {layer.hidden=true;return;}
    layer.hidden=false;
    const {width,height}=layer.getBoundingClientRect();
    if(width<2||height<2)return;
    const w=Math.round(width),h=Math.round(height),radius=parseFloat(getComputedStyle(host).borderTopLeftRadius)||26;
    const key=[w,h,radius].join(":");if(key===last)return;last=key;
    installFilter(layer,w,h,radius,strength,clear?0.75:5.6);
  }
  function queue(){if(!pending){pending=true;idle(refresh);}}
  if("ResizeObserver" in window)new ResizeObserver(queue).observe(host);
  else window.addEventListener("resize",queue,{passive:true});
  if(mobileOnly)matchMedia("(max-width:635px)").addEventListener("change",queue);
  reduceOptics.addEventListener?.("change",queue);
  host.addEventListener("pointermove",e=>{
    if(reducedMotion.matches)return;
    const r=host.getBoundingClientRect();
    rim.style.setProperty("--og-light-x",clamp((e.clientX-r.left)/r.width*100,0,100)+"%");
    rim.style.setProperty("--og-light-y",clamp((e.clientY-r.top)/r.height*100,0,100)+"%");
  },{passive:true});
  if(mobileOnly)new MutationObserver(()=>{if(!host.contains(layer)){host.prepend(layer);queue();}}).observe(host,{childList:true});
  queue();
  return {host,layer,scene,fragments:new Map()};
}
export function springProgress(t) {
  // Underdamped finite spring: a slight overshoot, no perpetual animation.
  return t >= 1 ? 1 : t <= 0 ? 0 : 1 - Math.exp(-7.8*t) * Math.cos(11.5*t);
}
function mountSelection(track) {
  if (!track || track.classList.contains("og-lens-track")) return;
  track.classList.add("og-lens-track");
  const lens = document.createElement("span");
  lens.className = "og-lens"; lens.hidden = true; lens.setAttribute("aria-hidden","true");
  const optics = document.createElement("span");
  optics.className = "og-lens-optics";
  const source = document.createElement("span");
  source.className = "og-lens-source";
  source.setAttribute("aria-hidden","true"); source.inert = true;
  optics.append(source); lens.append(optics); track.prepend(lens);
  let previousTarget = null, previousW = 0, previousH = 0, animation, sourceAnimation;
  // Only clone the few owned navigation controls. An aligned visual mirror
  // moves inversely to the lens, so the content really bends at its rim in Safari.
  function syncSource(parent) {
    const copies = [];
    for (const button of track.querySelectorAll(":scope > button")) {
      const rect = button.getBoundingClientRect(), style = getComputedStyle(button);
      if (!rect.width || !rect.height) continue;
      const copy = document.createElement("span");
      copy.className="og-lens-copy";
      Object.assign(copy.style,{
        width:button.offsetWidth+"px",height:button.offsetHeight+"px",
        left:button.offsetLeft+"px",top:button.offsetTop+"px",
        justifyContent:style.justifyContent, gap:style.gap, padding:style.padding,
        fontFamily:style.fontFamily,fontSize:style.fontSize,fontWeight:style.fontWeight,
        lineHeight:style.lineHeight,letterSpacing:style.letterSpacing
      });
      for (const child of button.childNodes) {
        const cloned = child.cloneNode(true);
        if (cloned.nodeType === 1) {
          const originals = [child,...child.querySelectorAll("*")];
          const copies = [cloned,...cloned.querySelectorAll("*")];
          copies.forEach((n,i)=>{
            if (getComputedStyle(originals[i]).display==="none") n.style.display="none";
            for (const attr of [...n.attributes]) if (/^(id|data-icon|role|tabindex|name|aria-|on)/i.test(attr.name)) n.removeAttribute(attr.name);
          });
        }
        copy.append(cloned);
      }
      copies.push(copy);
    }
    source.replaceChildren(...copies);
  }
  function update(animate = false) {
    const active = track.querySelector(":scope > button[aria-pressed='true'], :scope > button.active");
    if (!active || !active.offsetWidth) {
      animation?.cancel(); sourceAnimation?.cancel(); lens.classList.remove("og-moving"); lens.hidden = true; track.removeAttribute("data-og-active"); previousTarget=null; return;
    }
    const parent = track.getBoundingClientRect();
    const previous = lens.hidden ? null : lens.getBoundingClientRect();
    const x = active.offsetLeft, y = active.offsetTop;
    const w = active.offsetWidth, h = active.offsetHeight;
    const target = "translate3d("+x+"px,"+y+"px,0)";
    if (previousTarget === target && previousW === w && previousH === h) return;
    syncSource(parent);
    animation?.cancel(); sourceAnimation?.cancel(); lens.classList.remove("og-moving");
    lens.hidden=false; track.setAttribute("data-og-active","");
    lens.style.width=w+"px"; lens.style.height=h+"px"; lens.style.transform=target;
    source.style.transform="translate3d("+(-x)+"px,"+(-y)+"px,0)";
    if ((w!==previousW || h!==previousH) && !reduceOptics.matches) {
      idle(() => {
        if (lens.hidden || lens.offsetWidth!==w || lens.offsetHeight!==h) return;
        installFilter(optics,w,h,Math.min(w,h)/2,15,.35);
        const rim = optics.style.getPropertyValue("--og-rim-image");
        if (rim) lens.style.setProperty("--og-rim-image",rim);
      });
    }
    previousTarget = target; previousW=w; previousH=h;
    if (!animate || !previous || reducedMotion.matches || reduceOptics.matches || typeof lens.animate !== "function") return;
    const sx=previous.left-parent.left-track.clientLeft+track.scrollLeft;
    const sy=previous.top-parent.top-track.clientTop+track.scrollTop;
    const sw=previous.width/w, sh=previous.height/h;
    const horizontal = Math.abs(x-sx)>=Math.abs(y-sy);
    const invertedFrames=[];
    const frames = Array.from({length:21},(_,i)=>{
      const t=i/20, p=springProgress(t);
      const pulse=Math.sin(Math.PI*Math.min(t*2,1))*.075;
      const tx=sx+(x-sx)*p,ty=sy+(y-sy)*p;
      const a=sw+(1-sw)*p+(horizontal?pulse:-pulse*.4);
      const b=sh+(1-sh)*p+(horizontal?-pulse*.4:pulse);
      invertedFrames.push({offset:t,transform:"scale("+(1/a)+","+(1/b)+") translate3d("+(-tx)+"px,"+(-ty)+"px,0)"});
      return {offset:t,transform:"translate3d("+tx+"px,"+ty+"px,0) scale("+a+","+b+")"};
    });
    lens.classList.add("og-moving");
    animation=lens.animate(frames,{duration:420,easing:"linear",fill:"none"});
    animation.onfinish=()=>lens.classList.remove("og-moving");
    sourceAnimation=source.animate(invertedFrames,{duration:420,easing:"linear",fill:"none"});
  }
  let queued = false;
  const deferUpdate = () => {
    if (!queued) { queued=true; requestAnimationFrame(()=>{queued=false;update(true);}); }
  };
  const observer = new MutationObserver(deferUpdate);
  for(const button of track.querySelectorAll(":scope > button"))
    observer.observe(button,{attributes:true,attributeFilter:["class","aria-pressed"],childList:true,characterData:true,subtree:true});
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(()=>update(false));
    ro.observe(track);
    for(const button of track.querySelectorAll(":scope > button")) ro.observe(button);
  } else window.addEventListener("resize",()=>update(false),{passive:true});
  update();
}

// WebKit and Firefox do not support SVG displacement as a backdrop filter.
// Refract an aligned, inert replica of only the host-owned pixels that can be
// represented safely: rendered text, control glyphs and actual visible stills.
// The live/sandboxed iframe region is NEVER duplicated, accessed or substituted.
const copyProps=("display position box-sizing width height min-width min-height max-width max-height " +
  "flex flex-basis flex-direction flex-grow flex-shrink align-items align-self justify-content gap column-gap row-gap " +
  "grid-template-columns grid-template-rows grid-column grid-row place-items " +
  "margin padding border border-radius background background-size background-position color font-family font-size " +
  "font-weight line-height letter-spacing white-space text-align overflow text-overflow opacity visibility " +
  "transform transform-origin object-fit object-position vertical-align fill stroke stroke-width").split(" ");
const SAFE_TAGS=new Set(["SPAN","DIV","P","H1","H2","H3","A","BUTTON","IMG","STRONG","B","SMALL",
  "I","EM","LABEL","SVG","PATH","RECT","G","CIRCLE","LINE","POLYLINE","POLYGON","ELLIPSE","TITLE"]);
function visualClone(node) {
  if(node.nodeType===3)return document.createTextNode(node.textContent);
  if(node.nodeType!==1 || !SAFE_TAGS.has(node.tagName.toUpperCase()))return null;
  const style=getComputedStyle(node);
  if(style.display==="none" || style.visibility==="hidden" || node.hidden)return null;
  if(node.tagName==="IMG" && (!node.complete || !node.naturalWidth ||
      new URL(node.currentSrc||node.src,location.href).origin!==location.origin))return null;
  const clone=node.namespaceURI===SVG_NS?document.createElementNS(SVG_NS,node.localName):document.createElement(
    node.tagName==="A"||node.tagName==="BUTTON"?"span":node.localName);
  // Keep geometric SVG data and already-loaded, same-origin image sources only.
  for(const a of node.attributes)if(/^(viewBox|d|points|x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|width|height|fill|stroke|stroke-linecap|stroke-linejoin|stroke-width|focusable)$/i.test(a.name))clone.setAttribute(a.name,a.value);
  if(node.tagName==="IMG"){clone.src=node.currentSrc||node.src;clone.alt="";clone.decoding="async";}
  for(const prop of copyProps)clone.style.setProperty(prop,style.getPropertyValue(prop));
  clone.style.pointerEvents="none";
  for(const child of node.childNodes){const copy=visualClone(child);if(copy)clone.append(copy);}
  return clone;
}
function containsRect(a,b,margin=0) {
  return a.left<b.right+margin && a.right>b.left-margin && a.top<b.bottom+margin && a.bottom>b.top-margin;
}
function displayed(node) {
  if(!node||!node.isConnected||node.hidden)return false;
  const c=getComputedStyle(node);return c.display!=="none"&&c.visibility!=="hidden"&&c.opacity!=="0";
}
function previewHasLiveFrame(stage) {
  return [...stage.querySelectorAll("iframe")].some(x=>displayed(x)&&x.getBoundingClientRect().width>0);
}
function buildFragment(node,rect,stage=false) {
  const fragment=document.createElement("span");
  fragment.className="og-mirror-fragment";
  fragment.style.width=rect.width+"px"; fragment.style.height=rect.height+"px";
  fragment.style.background=stage?getComputedStyle(node).backgroundColor:"var(--surface)";
  if(stage) {
    fragment.style.borderRadius=getComputedStyle(node).borderRadius;
    // Mirror only actual visible stills (not a stale poster over a running iframe).
    for(const img of node.querySelectorAll("img.preview-still")) {
      if(!displayed(img))continue;
      const b=img.getBoundingClientRect(); if(!b.width || !b.height)continue;
      const copy=visualClone(img);if(!copy)continue;
      Object.assign(copy.style,{position:"absolute",left:(b.left-rect.left)+"px",top:(b.top-rect.top)+"px",
        width:b.width+"px",height:b.height+"px",maxWidth:"none",maxHeight:"none",margin:"0",transform:"none"});
      fragment.append(copy);
    }
  } else {
    const copy=visualClone(node);
    if(copy){Object.assign(copy.style,{position:"relative",left:"0",top:"0",margin:"0",
      width:rect.width+"px",height:rect.height+"px",transform:"none"});fragment.append(copy);}
  }
  return fragment;
}
function setupSceneMirrors(surfaces) {
  const realBackdrop=chromiumBackdrop();
  const candidates=new Set(), cards=document.getElementById("cards");
  let queued=false;
  const io=typeof IntersectionObserver==="function"?new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting)candidates.add(e.target);else candidates.delete(e.target);
    schedule();
  },{rootMargin:"100px"}):null;
  function watchCards(){
    if(!cards)return;
    for(const n of candidates)if(!n.isConnected)candidates.delete(n);
    for(const n of cards.querySelectorAll(":scope > article"))if(!n._ogObserved){
      n._ogObserved=true; if(io)io.observe(n); else candidates.add(n);
    }
    schedule();
  }
  function render() {
    queued=false;
    if(reduceOptics.matches)return;
    const staticNodes=[...document.querySelectorAll("#catalogue > .bar h1,#catalogue > .bar p,#catalogue > footer")];
    const nodes=[...staticNodes];
    for(const card of candidates)if(card.isConnected){
      const stage=card.querySelector(".stage"),info=card.querySelector(".info");
      if(stage)nodes.push(stage);if(info)nodes.push(info);
    }
    // Read layout once, then write mirrors. Work is proportional to visible
    // cards, never the total catalogue or the number of running previews.
    const geometry=nodes.filter(displayed).map(node=>({node,rect:node.getBoundingClientRect(),stage:node.classList.contains("stage")}));
    for(const s of surfaces) {
      if(!s||s.layer.hidden||!displayed(s.host))continue;
      const lens=s.layer.getBoundingClientRect();
      if(!lens.width||!lens.height)continue;
      const wanted=new Set();
      let live=false;
      for(const item of geometry) {
        const {node,rect,stage}=item;
        if(s.host.contains(node)||!containsRect(rect,lens,24))continue;
        if(stage && previewHasLiveFrame(node)) {live=true;continue;}
        if(realBackdrop)continue;
        wanted.add(node);
        const signature=[Math.round(rect.width),Math.round(rect.height),stage?Array.from(node.querySelectorAll("img.preview-still")).filter(displayed).map(i=>[i.currentSrc,i.complete,i.naturalWidth].join(":")).join("|"):node.innerText].join("/");
        let entry=s.fragments.get(node);
        if(!entry||entry.signature!==signature){
          entry?.fragment.remove();
          const fragment=buildFragment(node,rect,stage);
          s.scene.append(fragment);entry={fragment,signature};s.fragments.set(node,entry);
        }
        entry.fragment.style.transform="translate3d("+(rect.left-lens.left)+"px,"+(rect.top-lens.top)+"px,0)";
      }
      for(const [node,entry] of s.fragments)if(!wanted.has(node)){entry.fragment.remove();s.fragments.delete(node);}
      s.layer.toggleAttribute("data-live-media",live);
    }
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(render);}}
  watchCards();
  if(cards)new MutationObserver(watchCards).observe(cards,{childList:true});
  // Still loading and iframe readiness may change while the page is stationary.
  if(cards){cards.addEventListener("load",schedule,true);
    new MutationObserver(schedule).observe(cards,{subtree:true,attributeFilter:["class"]});}
  window.addEventListener("scroll",schedule,{passive:true,capture:true});
  window.addEventListener("resize",schedule,{passive:true});
  document.addEventListener("click",schedule,{passive:true});
  for(const surface of surfaces)if(surface&&"ResizeObserver" in window)new ResizeObserver(schedule).observe(surface.host);
  schedule();
}
function initGlass() {
  if(!document.documentElement.hasAttribute("data-outcraft-glass"))return;
  const root=document.documentElement;
  if(chromiumBackdrop())root.classList.add("og-live-refraction");
  function setScroll(){root.classList.toggle("og-has-scrolled",window.scrollY>8);}
  window.addEventListener("scroll",setScroll,{passive:true});setScroll();
  // Only floating controls, with no nested stack of glass coatings.
  const surfaces=[
    createMaterial(document.querySelector("body > header"),34),
    createMaterial(document.getElementById("filters"),34),
    createMaterial(document.getElementById("star-prompt"),29),
    createMaterial(document.getElementById("categories"),32,true)
  ];
  mountSelection(document.querySelector(".segment"));
  mountSelection(document.querySelector('aside nav[aria-label="Collections"]'));
  setupSceneMirrors(surfaces);
}
if(typeof document!=="undefined"){
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initGlass,{once:true});
  else initGlass();
}
