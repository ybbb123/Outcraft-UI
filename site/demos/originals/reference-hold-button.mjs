// Independent recreation of the public default Delete fixture.
export function renderReferenceHoldButton(root,{holdTime=2000,releaseTime=200,resetAfter=1200}={}){
  const life=new AbortController(), opts={signal:life.signal};
  root.innerHTML=`<style>
.hold-stage{display:grid;place-items:center;width:100%;height:100%;background:#0d0d0e;font:500 15px/15px Geist,system-ui,sans-serif}
.hold-action{width:165.89px;height:44px;border:0;border-radius:14px;padding:0;background:#27272a;color:#f5f5f5;position:relative;isolation:isolate;display:grid;place-items:center;overflow:hidden;cursor:pointer;touch-action:none;user-select:none;font:inherit;transition:scale .15s ease}
.hold-action[data-pressed]{scale:.97}.hold-action:focus-visible{outline:2px solid #f5f5f5;outline-offset:4px}.hold-fill{height:100%;position:absolute;inset:0 auto 0 0;background:#dc3745;box-shadow:0 0 12px #dc374577;pointer-events:none}
.hold-fill::after{content:"";position:absolute;width:8px;height:100%;right:-5px;top:0;background:inherit;clip-path:polygon(0 0,100% 0,86% 18%,40% 36%,30% 56%,70% 73%,94% 89%,100% 100%,0 100%);}
.hold-fill[hidden]{display:none}.hold-label{position:relative;display:flex;align-items:center;gap:8px;pointer-events:none}
.hold-label svg{width:17px;height:17px}.hold-sr{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden;white-space:nowrap}
@media(prefers-reduced-motion:reduce){.hold-action{transition:none}.hold-action[data-pressed]{scale:1}}
</style><div class="hold-stage"><button class="hold-action" type="button" aria-label="Hold to delete"><span class="hold-fill" aria-hidden="true" hidden></span><span class="hold-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16m-11 0V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg><span>Hold to delete</span></span><span class="hold-sr" aria-live="polite"></span></button></div>`;
  const b=root.querySelector('.hold-action'),fill=root.querySelector('.hold-fill'),label=root.querySelector('.hold-label span'), announce=root.querySelector('.hold-sr');
  b.title='Press and hold for '+holdTime/1000+' seconds to confirm';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let input=null, frame=0, timer=0, progress=0, complete=false;
  function render(value){
    progress=value;fill.hidden=value<=0;fill.style.width=value*100+'%';
  }
  function reset(){
    input=null;complete=false;delete b.dataset.pressed;render(0);
    label.textContent='Hold to delete';b.setAttribute('aria-label','Hold to delete');announce.textContent='';
  }
  function start(token){
    if(input!==null||complete)return;
    input=token; const started=performance.now();
    cancelAnimationFrame(frame);render(0);b.dataset.pressed='';
    function tick(t){
      if(input!==token)return;
      const p=Math.min(1,(t-started)/holdTime);if(!reduced.matches||p===1)render(p);
      if(p<1){frame=requestAnimationFrame(tick);return;}
      complete=true;delete b.dataset.pressed;label.textContent='Deleted';b.setAttribute('aria-label','Deleted');announce.textContent='Demo confirmed; nothing was deleted.';
      timer=setTimeout(reset,resetAfter);
    }
    frame=requestAnimationFrame(tick);
  }
  function end(token){
    if(token!==input)return;
    input=null;delete b.dataset.pressed;
    if(complete)return;
    cancelAnimationFrame(frame);
    const initial=progress, started=performance.now();
    if(reduced.matches){render(0);return;}
    function decay(t){const p=Math.min(1,(t-started)/releaseTime);render(initial*(1-p)**2);if(p<1)frame=requestAnimationFrame(decay);}
    frame=requestAnimationFrame(decay);
  }
  b.addEventListener('pointerdown',e=>{if(e.button!==0)return;b.setPointerCapture(e.pointerId);start(e.pointerId);},opts);
  for(const type of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(type,e=>end(e.pointerId),opts);
  b.addEventListener('keydown',e=>{if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();if(!e.repeat)start(e.key);},opts);
  b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();end(e.key);}},opts);
  b.addEventListener('blur',()=>{if(input!==null)end(input);},opts);
  return ()=>{life.abort();cancelAnimationFrame(frame);clearTimeout(timer);};
}
