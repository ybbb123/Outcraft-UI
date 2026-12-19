// Independently authored imagery and carousel choreography; no external runtime.
export function renderSpecimenShelf(root) {
  root.innerHTML=`<style>
.ss{background:#141b22;color:#faf1e2;width:100%;border-radius:18px;padding:13px 15px;font:12px system-ui;overflow:hidden}.ss-head,.ss-nav{display:flex;align-items:center;justify-content:space-between;gap:8px}.ss-head b{letter-spacing:.14em;font-size:10px}.ss-num{color:#a9c5b9;font:11px monospace}.ss-view{position:relative;display:grid;place-items:center;height:clamp(122px,52dvh,183px);perspective:540px;touch-action:pan-y;overflow:hidden;cursor:grab}.ss-view:active{cursor:grabbing}.ss-card{position:absolute;width:105px;height:110px;border-radius:12px;border:1px solid #ffffff42;display:grid;place-items:center;transform:translateX(calc(var(--o) * 80px)) translateZ(calc(var(--d) * -65px)) rotateY(calc(var(--o) * -30deg));transition:transform .52s cubic-bezier(.22,.7,.2,1),opacity .37s;opacity:var(--a);box-shadow:0 12px 25px #0006;z-index:var(--z);pointer-events:none}.ss-card svg{width:82px;height:82px}.ss-title{font-weight:650;font-size:13px}.ss-sub{font-size:10px;color:#b7c5bf;margin-top:2px}.ss button{background:#232e37;color:#fbf4e8;border:1px solid #626c74;border-radius:9px;min-width:43px;min-height:37px;font:16px system-ui;cursor:pointer}.ss button:focus-visible,.ss-view:focus-visible{outline:2px solid #ffdea8;outline-offset:-2px}.ss-keys{display:flex;gap:5px}@media(prefers-reduced-motion:reduce){.ss-card{transition:none}}
</style><section class="ss" aria-label="Specimen Shelf carousel"><div class="ss-head"><b>SPECIMEN SHELF</b><span class="ss-num"></span></div><div class="ss-view" tabindex="0" aria-label="Browse specimens with arrow keys or swipe"></div><div class="ss-nav"><div aria-live="polite"><div class="ss-title"></div><div class="ss-sub"></div></div><div class="ss-keys"><button type="button" aria-label="Previous specimen">←</button><button type="button" aria-label="Next specimen">→</button></div></div></section>`;
  const items=[
    ["Helio","01 · ceramic lens","#794836","#ffad6b",'<circle cx="50" cy="47" r="33" fill="url(#ss-0)"/><circle cx="50" cy="47" r="19" fill="#52243c"/><circle cx="50" cy="47" r="13" fill="#f3966c"/><circle cx="43" cy="39" r="5" fill="#ffe2bc"/>'],
    ["Brine","02 · coastal glass","#2d5c64","#9ce5d0",'<path d="m25 21 52 9 6 38-31 18-36-14-3-30z" fill="url(#ss-1)"/><path d="m25 21 21 31 31-22M46 52l6 34M16 72l30-20 37 16" fill="none" stroke="#d8ffff" opacity=".65" stroke-width="2"/>'],
    ["Ember","03 · forged alloy","#655344","#f7d16f",'<path d="m49 12 31 14 5 43-37 18-34-20 3-38z" fill="url(#ss-2)"/><path d="M49 12 48 87m-31-58 31 18 32-21m-66 41 34-20 37 22" fill="none" stroke="#3e2933" opacity=".65" stroke-width="2"/>'],
    ["Noct","04 · violet composite","#4b416e","#d0b9fd",'<path d="M35 14h31l19 19v29L65 83H32L14 64V36z" fill="url(#ss-3)"/><path d="m35 14 1 24-22 22m52-46-5 25 24 23M36 38l25 1 3 25-28 1zM36 65 32 83m32-19 1 19" stroke="#ddd1ff" stroke-width="2" fill="none" opacity=".7"/>']
  ];
  const view=root.querySelector(".ss-view"),title=root.querySelector(".ss-title"),sub=root.querySelector(".ss-sub"),count=root.querySelector(".ss-num");let at=0,start=null;
  const cards=items.map(([, ,bg,color,shape],i)=>{
    const el=document.createElement("div");el.className="ss-card";el.style.background=bg;el.setAttribute("aria-hidden","true");
    el.innerHTML=`<svg viewBox="0 0 100 100"><defs><linearGradient id="ss-${i}" x2="85%" y2="100%"><stop stop-color="#fff5db"/><stop offset=".43" stop-color="${color}"/><stop offset="1" stop-color="#301f4c"/></linearGradient></defs><ellipse cx="50" cy="90" rx="30" ry="5" fill="#151b21" opacity=".32"/>${shape}</svg>`;view.append(el);return el;
  });
  function change(i){
    at=(i+items.length)%items.length;
    cards.forEach((el,j)=>{
      let o=(j-at+items.length)%items.length;if(o>1)o-=items.length;
      const d=Math.abs(o);
      for(const [k,v] of Object.entries({o,d,a:d>1?0:d===1?.76:1,z:4-d}))el.style.setProperty("--"+k,v);
    });
    [title.textContent,sub.textContent]=items[at];count.textContent=String(at+1).padStart(2,"0")+" / "+String(items.length).padStart(2,"0");
  }
  const [previous,next]=root.querySelectorAll(".ss button");
  previous.addEventListener("click",()=>change(at-1));next.addEventListener("click",()=>change(at+1));
  view.addEventListener("keydown",event=>{
    const key=event.key;if(!["ArrowLeft","ArrowRight","Home","End"].includes(key))return;
    event.preventDefault();change(key==="Home"?0:key==="End"?items.length-1:at+(key==="ArrowLeft"?-1:1));
  });
  view.addEventListener("pointerdown",event=>{
    if(!event.isPrimary||event.button!==0)return;
    start={id:event.pointerId,x:event.clientX,y:event.clientY};view.setPointerCapture(event.pointerId);
  });
  view.addEventListener("pointerup",event=>{
    if(start?.id!==event.pointerId)return;
    const dx=event.clientX-start.x,dy=event.clientY-start.y;start=null;
    if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy)*1.3)change(at+(dx<0?1:-1));
  });
  view.addEventListener("pointercancel",()=>{start=null;});
  change(0);return true;
}
