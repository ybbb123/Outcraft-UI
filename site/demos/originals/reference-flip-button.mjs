// Independently authored from the public rendered Flip Button reference.
const transforms={
  top:['translateY(-50%) rotateX(-90deg)','translateY(50%) rotateX(90deg)'],
  bottom:['translateY(50%) rotateX(90deg)','translateY(-50%) rotateX(-90deg)'],
  left:['translateX(-50%) rotateY(90deg)','translateX(50%) rotateY(-90deg)'],
  right:['translateX(50%) rotateY(-90deg)','translateX(-50%) rotateY(90deg)'],
};
export function renderReferenceFlipButton(root,{from='top',tapScale=.97}={}){
  const life=new AbortController(),opts={signal:life.signal};
  root.innerHTML=`<style>
.ofb-stage{width:100%;height:100%;display:grid;place-items:center;background:#fff;font:500 14px/20px Outfit,system-ui,sans-serif}
.ofb-control{position:relative;isolation:isolate;display:grid;min-width:106.3125px;height:40px;border:0;padding:0;border-radius:10px;background:none;color:#0a0a0a;cursor:pointer;perspective:360px;transition:scale 230ms cubic-bezier(.16,1.35,.43,1);font:inherit;touch-action:manipulation}
.ofb-control:active{scale:var(--press,.97)}
.ofb-control span{grid-area:1/1;pointer-events:none;display:grid;place-items:center;padding:0 16px;white-space:nowrap;border-radius:inherit;transition:transform 450ms cubic-bezier(.2,1.38,.41,1),opacity 220ms ease-out}
.ofb-front{background:#0a0a0a;color:#fafafa}
.ofb-back{background:#f5f5f5;color:#0a0a0a;opacity:0;transform:var(--enter)}
.ofb-control:is([data-over],:focus-visible) .ofb-front{opacity:0;transform:var(--exit)}
.ofb-control:is([data-over],:focus-visible) .ofb-back{opacity:1;transform:none}
.ofb-control:focus-visible{outline:2px solid #555;outline-offset:3px}
@media(prefers-reduced-motion:reduce){.ofb-control:active{scale:1}.ofb-control span{transform:none!important;transition:opacity .18s ease}}
</style><section class="ofb-stage"><button type="button" class="ofb-control" aria-label="Flip preview"><span class="ofb-front" aria-hidden="true">Front</span><span class="ofb-back" aria-hidden="true">Back Button</span></button></section>`;
  const b=root.querySelector('button'),[enter,exit]=Object.hasOwn(transforms,from)?transforms[from]:transforms.top;
  b.style.setProperty('--enter',enter);b.style.setProperty('--exit',exit);
  if(Number.isFinite(tapScale)&&tapScale>=.5&&tapScale<=1.5)b.style.setProperty('--press',String(tapScale));
  b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')b.setAttribute('data-over','');},opts);
  b.addEventListener('pointerleave',()=>b.removeAttribute('data-over'),opts);
  return ()=>life.abort();
}
