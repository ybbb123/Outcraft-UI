// Clean-room recreation of the public Basic / Line slider demo.
// The icons are independently drawn paths; there are no publisher assets.
export function renderElasticBasic(root){
  const life=new AbortController(),opts={signal:life.signal};
  root.innerHTML=`<style>
body:has(.el-basic){background:#0d0d0e;color:#f4f4f5}
.el-basic{width:min(300px,calc(100dvw - 30px));display:grid;grid-template-columns:18px minmax(0,1fr) 18px;grid-template-rows:18px 34px;column-gap:12px;row-gap:4px;align-items:center;color:#f4f4f5;font:13px/18px system-ui,sans-serif}
.el-value{grid-column:2;text-align:center;color:#99999d;font-variant-numeric:tabular-nums}
.el-icon{grid-row:2;opacity:.68;display:block;width:18px;height:18px}
.el-basic>.el-icon:last-child{grid-column:3}
.el-hit{grid-column:2;grid-row:2;height:34px;display:grid;align-items:center;touch-action:pan-y;cursor:grab;outline-offset:-8px;border-radius:30px}
.el-hit:active{cursor:grabbing}.el-hit:focus-visible{outline:2px solid #bcbcc1}
.el-track{height:6px;position:relative;border-radius:40px;background:#f4f4f52e;opacity:.7;transform:scaleX(var(--stretch,1));transform-origin:var(--anchor,50%) 50%;transition:height .21s ease,opacity .21s ease}
.el-hit:hover .el-track,.el-hit[data-dragging=true] .el-track{height:12px;opacity:1}
.el-fill{display:block;position:absolute;inset:0 auto 0 0;width:var(--fill,50%);background:#f4f4f5;border-radius:40px}
@media(prefers-reduced-motion:reduce){.el-track{transition:none}}
</style><div class="el-basic">
  <div class="el-value" aria-hidden="true">50</div>
  <svg class="el-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round"><path d="M3 8h3l4-3.5v11L6 12H3z"/><path d="M13 7.6a3.3 3.3 0 0 1 0 4.8"/></svg>
  <div class="el-hit" tabindex="0" role="slider" aria-label="Slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"><div class="el-track"><span class="el-fill"></span></div></div>
  <svg class="el-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round"><path d="M2 8h3l4-3.5v11L5 12H2z"/><path d="M12 7.6a3.3 3.3 0 0 1 0 4.8M15 5.5a6.3 6.3 0 0 1 0 9"/></svg>
</div>`;
  const el=root.querySelector(".el-hit"),track=el.firstElementChild,value=root.querySelector(".el-value");
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  let current=50,drag=null,frame=0,stretch=0,side=0;
  const clamp=(x,low,high)=>Math.max(low,Math.min(x,high));
  function paint(){
    track.style.setProperty("--fill",current+"%");
    track.style.setProperty("--stretch",String(1+(side*stretch)/Math.max(1,el.clientWidth)));
    track.style.setProperty("--anchor",side<0?"100%":side>0?"0%":"50%");
    el.setAttribute("aria-valuenow",String(current));value.textContent=current;
  }
  function at(e){
    const r=el.getBoundingClientRect(),x=e.clientX-r.left;
    current=Math.round(clamp(x/r.width*100,0,100));
    const excess=x<0?x:x>r.width?x-r.width:0;
    side=Math.sign(excess);stretch=side*50*(1-Math.exp(-Math.abs(excess)/42));paint();
  }
  function stop(e){
    if(drag!==e.pointerId)return;
    drag=null;el.dataset.dragging="false";cancelAnimationFrame(frame);
    if(reduce.matches||!stretch){stretch=0;paint();return;}
    const initial=stretch,start=performance.now();
    function relax(now){
      frame=0;if(!el.isConnected)return;
      const t=(now-start)/1000;
      stretch=t<.42?Math.exp(-11*t)*Math.cos(12*t)*initial:0;
      paint();if(t<.42)frame=requestAnimationFrame(relax);
    }
    frame=requestAnimationFrame(relax);
  }
  el.addEventListener("pointerdown",e=>{
    if(e.button!==0||drag!==null)return;
    cancelAnimationFrame(frame);stretch=0;drag=e.pointerId;el.dataset.dragging="true";
    el.setPointerCapture(e.pointerId);at(e);
  },opts);
  el.addEventListener("pointermove",e=>{if(e.pointerId===drag)at(e);},opts);
  for(const name of ["pointercancel","pointerup","lostpointercapture"])el.addEventListener(name,stop,opts);
  el.addEventListener("keydown",e=>{
    const change={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,Home:-100,End:100,PageUp:10,PageDown:-10};
    if(!Object.hasOwn(change,e.key))return;
    e.preventDefault();cancelAnimationFrame(frame);stretch=0;current=clamp(current+change[e.key],0,100);paint();
  },opts);
  paint();return()=>{life.abort();cancelAnimationFrame(frame);};
}
