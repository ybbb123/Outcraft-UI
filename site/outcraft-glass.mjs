/* Outcraft Glass — independently implemented, dependency-free optical prototype.
   Displacement = rounded-rectangle normal + curved bevel + Snell refraction.
   Small local lenses work using ordinary SVG filters; Chromium can additionally
   bend the real composited backdrop. No screenshots, canvas readback or iframe access. */
const SVG_NS = "http://www.w3.org/2000/svg";
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function buildOptics(width, height, radius, strength = 12, maxSize = 320) {
  width = Math.max(2, width); height = Math.max(2, height);
  radius = clamp(radius, 1, Math.min(width, height) / 2);
  const size = Math.min(1, maxSize / Math.max(width, height));
  const w = Math.max(2, Math.round(width * size));
  const h = Math.max(2, Math.round(height * size));
  const displacement = new Uint8ClampedArray(w * h * 4);
  const rim = new Uint8ClampedArray(w * h * 4);
  const bevel = Math.min(15, radius * .8, Math.min(width, height) * .28);
  const ior = 1.47, scale = strength * 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = (x + .5) * width / w - width / 2;
    const py = (y + .5) * height / h - height / 2;
    const qx = Math.abs(px) - (width / 2 - radius);
    const qy = Math.abs(py) - (height / 2 - radius);
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
    const length = Math.hypot(ox, oy);
    const distance = length + Math.min(Math.max(qx, qy), 0) - radius;
    const d = -distance, j = (y * w + x) * 4;
    displacement[j] = displacement[j+1] = 128; displacement[j+2] = 128; displacement[j+3] = 255;
    if (d < 0 || d > bevel) continue;
    const nx = Math.sign(px) * (length > 0 ? ox / length : qx > qy ? 1 : 0);
    const ny = Math.sign(py) * (length > 0 ? oy / length : qx > qy ? 0 : 1);
    const edge = 1 - clamp(d / bevel, 0, 1);
    const slope = edge / Math.sqrt(Math.max(.055, 1 - edge * edge));
    const incident = Math.atan(slope);
    const refracted = Math.asin(Math.sin(incident) / ior);
    const displacementPx = clamp(strength * 1.37 * Math.tan(incident - refracted) * smooth(edge), 0, strength);
    displacement[j] = Math.round(255 * clamp(.5 - nx * displacementPx / scale, 0, 1));
    displacement[j+1] = Math.round(255 * clamp(.5 - ny * displacementPx / scale, 0, 1));
    // Directional Fresnel-like rim and a softly darkened inner contact edge.
    const fresnel = .04 + .96 * Math.pow(1 - Math.cos(incident), 5);
    const facing = clamp((-nx - ny) * .707, -1, 1);
    const bright = Math.pow(Math.max(0, facing), 3) * .68 + Math.max(0, -facing) * .23;
    const hairline = Math.exp(-Math.pow((d - 1.1) / 1.4, 2));
    const contact = Math.exp(-Math.pow((d - 4.2) / 2.5, 2));
    const light = (hairline * (.24 + bright) + fresnel * .30);
    const dark = contact * (1 - Math.max(0, facing)) * .13;
    const luminance = light > dark ? 255 : 16;
    rim[j] = rim[j+1] = rim[j+2] = luminance;
    rim[j+3] = Math.round(255 * clamp(Math.abs(light - dark), 0, .88));
  }
  return {w, h, displacement, rim, scale};
}

function rasterURL(w, h, bytes) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const data = ctx.createImageData(w, h);
  data.data.set(bytes); ctx.putImageData(data, 0, 0);
  return canvas.toDataURL("image/png");
}
function svgNode(tag, props = {}) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(props)) n.setAttribute(key, String(value));
  return n;
}
const maps = new Map();
function cachedOptics(w, h, radius, strength) {
  const key = [w,h,radius,strength].map(Math.round).join(":");
  if (maps.has(key)) return maps.get(key);
  const data = buildOptics(w,h,radius,strength);
  const value = {...data, mapURL:rasterURL(data.w,data.h,data.displacement), rimURL:rasterURL(data.w,data.h,data.rim)};
  // Cache is bounded; only a few navigation surfaces are ever registered.
  if (maps.size >= 16) maps.delete(maps.keys().next().value);
  maps.set(key,value);
  return value;
}
let defs, uniqueID = 0;
function initDefs() {
  if (defs) return defs;
  const root = svgNode("svg", {"aria-hidden":"true", width:0,height:0});
  root.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  defs = svgNode("defs"); root.append(defs); document.body.append(root); return defs;
}
function installFilter(el, width, height, radius, strength, spectral = false) {
  const {mapURL,rimURL,scale} = cachedOptics(width,height,radius,strength);
  if (rimURL) el.style.setProperty("--og-rim-image", 'url("' + rimURL + '")');
  if (!mapURL) return;
  const previous = el._outcraftOpticalFilter;
  const filter = svgNode("filter",{id:"outcraft-optical-" + (++uniqueID),x:"0%",y:"0%",width:"100%",height:"100%","color-interpolation-filters":"sRGB"});
  initDefs().append(filter); el._outcraftOpticalFilter = filter;
  const image = svgNode("feImage",{href:mapURL,x:0,y:0,width,height,preserveAspectRatio:"none",result:"optical-map"});
  const bend = (factor, result) => svgNode("feDisplacementMap",{in:"SourceGraphic",in2:"optical-map",scale:scale*factor,xChannelSelector:"R",yChannelSelector:"G",result});
  if (spectral) {
    // Three inexpensive samples of the small, controlled local optical surface.
    const nodes = [image];
    const matrices = [
      "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0",
      "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0",
      "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0"
    ];
    [0.95,1,1.05].forEach((factor,i) => {
      nodes.push(bend(factor,"bend"+i));
      nodes.push(svgNode("feColorMatrix",{in:"bend"+i,type:"matrix",values:matrices[i],result:"channel"+i}));
    });
    nodes.push(svgNode("feBlend",{in:"channel0",in2:"channel1",mode:"screen",result:"rg"}));
    nodes.push(svgNode("feBlend",{in:"rg",in2:"channel2",mode:"screen"}));
    filter.replaceChildren(...nodes);
  } else filter.replaceChildren(image,bend(1,"refracted"));
  el.style.setProperty("--og-optics",'url("#'+filter.id+'")');
  // WebKit caches prior output by id: a new id on a genuine resize forces refresh.
  previous?.remove();
}
const reducedMotion = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : {matches:true};
const reduceOptics = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)") : {matches:true};
function chromiumBackdrop() {
  const ua = navigator.userAgent || "";
  return /(?:Chrome|Chromium|Edg)\//.test(ua) && !/(?:CriOS|EdgiOS|FxiOS)/.test(ua)
    && CSS.supports("backdrop-filter",'url("#og-test")');
}
function idle(fn) { if ("requestIdleCallback" in window) requestIdleCallback(fn,{timeout:1500}); else setTimeout(fn,150); }
function observeSurface(el, strength, mobileOnly = false) {
  if (!el) return;
  let pending = false, last = "";
  function refresh() {
    pending = false;
    if (reduceOptics.matches || (mobileOnly && !matchMedia("(max-width:635px)").matches)) return;
    const {width,height} = el.getBoundingClientRect();
    if (width < 2 || height < 2) return;
    const w = Math.round(width), h = Math.round(height);
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius)||18;
    const key = [w,h,radius].join(":");
    if (key === last) return;
    last = key;
    // One lens map per shape, generated only on size changes, never per scroll frame.
    installFilter(el,w,h,radius,strength);
  }
  function queue() { if (!pending) { pending = true; idle(refresh); } }
  if ("ResizeObserver" in window) new ResizeObserver(queue).observe(el);
  else window.addEventListener("resize",queue,{passive:true});
  queue();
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
      animation?.cancel(); sourceAnimation?.cancel(); lens.hidden = true; track.removeAttribute("data-og-active"); previousTarget=null; return;
    }
    const parent = track.getBoundingClientRect();
    const previous = lens.hidden ? null : lens.getBoundingClientRect();
    const x = active.offsetLeft, y = active.offsetTop;
    const w = active.offsetWidth, h = active.offsetHeight;
    const target = "translate3d("+x+"px,"+y+"px,0)";
    syncSource(parent);
    if (previousTarget === target && previousW === w && previousH === h) return;
    animation?.cancel(); sourceAnimation?.cancel();
    lens.hidden=false; track.setAttribute("data-og-active","");
    lens.style.width=w+"px"; lens.style.height=h+"px"; lens.style.transform=target;
    source.style.transform="translate3d("+(-x)+"px,"+(-y)+"px,0)";
    if ((w!==previousW || h!==previousH) && !reduceOptics.matches) {
      idle(() => {
        if (lens.hidden || lens.offsetWidth!==w || lens.offsetHeight!==h) return;
        installFilter(optics,w,h,Math.min(w,h)/2,7,true);
        const rim = optics.style.getPropertyValue("--og-rim-image");
        if (rim) lens.style.setProperty("--og-rim-image",rim);
      });
    }
    previousTarget = target; previousW=w; previousH=h;
    if (!animate || !previous || reducedMotion.matches || typeof lens.animate !== "function") return;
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
    animation=lens.animate(frames,{duration:420,easing:"linear",fill:"none"});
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
function initGlass() {
  if (!document.documentElement.hasAttribute("data-outcraft-glass")) return;
  const root = document.documentElement;
  if (chromiumBackdrop()) root.classList.add("og-live-refraction");
  function setScroll() { root.classList.toggle("og-has-scrolled",window.scrollY>8); }
  window.addEventListener("scroll",setScroll,{passive:true}); setScroll();
  mountSelection(document.querySelector(".segment"));
  mountSelection(document.querySelector('aside nav[aria-label="Collections"]'));
  idle(()=>{
    observeSurface(document.querySelector("body > header"),14);
    observeSurface(document.getElementById("filters"),11);
    observeSurface(document.getElementById("star-prompt"),10);
    observeSurface(document.getElementById("categories"),10,true);
  });
}
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",initGlass,{once:true});
  else initGlass();
}
