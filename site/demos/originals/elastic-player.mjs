// Original fixture for the observed Player layout, with original artwork and audio.
let instances = 0;
export function renderElasticPlayer(root) {
  const ns = "ep-" + ++instances;
  const life = new AbortController(), opts = {signal:life.signal};
  const icon = path => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  const play = icon('M8 5.6c0-1.1 1.2-1.7 2.1-1.1l9 6c1 .7 1 2.3 0 3l-9 6c-.9.6-2.1 0-2.1-1.1z');
  const pause = icon('M7 4h3v16H7zM14 4h3v16h-3z');
  const seek = (name, max, value) => '<div class="ep-range" role="slider" tabindex="0" aria-label="'+name+'" aria-valuemin="0" aria-valuemax="'+max+'" aria-valuenow="'+value+'"><div class="ep-rail"><i></i></div></div>';
  root.innerHTML=`<style>
body:has(.ep-card){background:#0d0d0e;color:#f4f4f5}
.ep-card,.ep-card *{box-sizing:border-box}
.ep-card{width:min(336px,calc(100dvw - 30px));height:264px;border:1px solid #29292b;border-radius:24px;padding:18px;color:#f4f4f5;background:linear-gradient(#1d1d1f,#151517);box-shadow:inset 0 1px #ffffff09,0 12px 27px #0006;font:14px/1.35 system-ui,sans-serif}
.ep-header{height:64px;display:flex;align-items:center;gap:13px}.ep-album{display:block;width:64px;height:64px;border-radius:12px;overflow:hidden;flex:none}
.ep-title{font-weight:620;font-size:16px}.ep-subtitle,.ep-time{color:#a5a5aa}.ep-subtitle{margin-top:3px}
.ep-position{margin-top:18px}.ep-time{display:flex;justify-content:space-between;margin-top:0;font-size:12px;font-variant-numeric:tabular-nums}
.ep-transport{display:flex;align-items:center;justify-content:center;gap:13px;margin-top:12px}.ep-transport button{width:52px;height:52px;color:inherit;border:1px solid transparent;background:none;border-radius:16px;display:grid;place-items:center;cursor:pointer;padding:0}
.ep-transport .ep-play{border-color:#ffffff13;background:linear-gradient(#3c3c3f,#242426);box-shadow:inset 0 1px #ffffff19}
.ep-transport button:hover{background-color:#fff1}.ep-transport button:focus-visible,.ep-range:focus-visible{outline:2px solid #c7c7d0;outline-offset:1px}
.ep-volume{display:grid;grid-template-columns:18px minmax(0,1fr) 18px;align-items:center;gap:12px;margin-top:18px}.ep-volume svg{width:18px;height:18px;opacity:.57}
.ep-range{display:grid;align-items:center;height:20px;cursor:grab;touch-action:pan-y;border-radius:20px}
.ep-rail{position:relative;height:5px;border-radius:20px;background:#313134;transform:scaleX(var(--scale,1));transform-origin:var(--origin,50%) center;transition:height .18s ease}.ep-rail i{display:block;width:var(--progress);height:100%;background:#b6b6b9;border-radius:inherit}
.ep-range:hover .ep-rail,.ep-range[data-active] .ep-rail{height:10px}.ep-range:active{cursor:grabbing}
@media(prefers-reduced-motion:reduce){.ep-rail{transition:none}}
</style><div class="ep-card">
<div class="ep-header"><svg class="ep-album" viewBox="0 0 64 64" aria-hidden="true"><defs>
<linearGradient id="${ns}-sky"><stop stop-color="#091630"/><stop offset=".5" stop-color="#203b72"/><stop offset="1" stop-color="#17213d"/></linearGradient>
<filter id="${ns}-cloud"><feTurbulence type="fractalNoise" baseFrequency=".043 .09" numOctaves="3" seed="11"/><feColorMatrix type="matrix" values="0 0 0 0 .29 0 0 0 0 .43 0 0 0 0 .72 0 0 0 2 -1.06"/></filter>
</defs><rect width="64" height="64" fill="url(#${ns}-sky)"/><rect width="64" height="64" filter="url(#${ns}-cloud)"/><path d="M0 56Q14 48 31 53T64 48V64H0Z" fill="#0c142f" opacity=".63"/></svg>
<div><div class="ep-title">Cirrus</div><div class="ep-subtitle">Open Skies</div></div></div>
<div class="ep-position">${seek('Seek',217,0)}<div class="ep-time" aria-hidden="true"><span>0:00</span><span>−3:37</span></div></div>
<div class="ep-transport"><button type="button" aria-label="Previous">${icon('M4 5v14M20 6.1v11.8c0 .9-1 1.4-1.7.9l-8.7-5.9a1.1 1.1 0 0 1 0-1.8l8.7-5.9c.7-.5 1.7 0 1.7.9z')}</button><button type="button" class="ep-play" aria-label="Play">${play}</button><button type="button" aria-label="Next">${icon('M20 5v14M4 6.1v11.8c0 .9 1 1.4 1.7.9l8.7-5.9a1.1 1.1 0 0 0 0-1.8L5.7 5.2c-.7-.5-1.7 0-1.7.9z')}</button></div>
<div class="ep-volume">${icon('M3 10h3l4-4v12l-4-4H3zM14 9a4 4 0 0 1 0 6')}${seek('Volume',100,64)}${icon('M2 10h3l4-4v12l-4-4H2zM13 9a4 4 0 0 1 0 6m3-8a7 7 0 0 1 0 10')}</div></div>`;
  const [seekEl, volumeEl] = root.querySelectorAll('.ep-range'), [back, go, next] = root.querySelectorAll('.ep-transport button');
  const [elapsed, left] = root.querySelectorAll('.ep-time span');
  const duration=217, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let playing=false, position=0, volume=64, started=0, animation=0, audio, gain, buffer, source;
  const time=()=>playing ? clamp((performance.now()-started)/1000,0,duration) : position;
  function stamp(t){const s=Math.floor(t);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
  function paint() {
    const t=time(); elapsed.textContent=stamp(t); left.textContent='−'+stamp(duration-t);
    for (const [el,value,max] of [[seekEl,t,duration],[volumeEl,volume,100]]) {
      el.style.setProperty('--progress',100*value/max+'%');
      el.setAttribute('aria-valuenow',String(Math.round(value*4)/4));
      el.setAttribute('aria-valuetext',el===seekEl?stamp(t)+' of '+stamp(duration):volume+' percent');
    }
  }
  function haltSound(){ if(!source)return; source.stop(); source.disconnect(); source=null; }
  function sound(){
    try{
      if(!audio) {
        audio=new AudioContext(); gain=audio.createGain(); gain.connect(audio.destination);
        const rate=audio.sampleRate, seconds=8;
        buffer=audio.createBuffer(1,seconds*rate,rate); const samples=buffer.getChannelData(0);
        const chord=[130.813,164.814,195.998,246.942], pi=Math.PI*2;
        for(let i=0;i<samples.length;i++){
          const t=i/rate; let v=0;
          for(let j=0;j<4;j++) {
            const f=chord[j],a=(.52+.35*Math.sin(pi*(t/8+j*.13)))*.026;
            v+=a*(Math.sin(pi*f*t)+.21*Math.sin(pi*(f*2+.43)*t));
          }
          samples[i]=v*Math.min(1,t/.13,(seconds-t)/.13);
        }
      }
      haltSound(); gain.gain.value=volume/100; source=audio.createBufferSource(); source.buffer=buffer; source.loop=true;
      source.connect(gain); source.start(0,time()%buffer.duration); audio.resume().catch(()=>{});
    }catch { /* Controls remain functional without Web Audio. */ }
  }
  function tick(){animation=0;paint();if(!playing)return;if(time()>=duration) toggle(false);else animation=requestAnimationFrame(tick);}
  function toggle(on) {
    position=time(); playing=on;
    if(on){if(position>=duration)position=0;started=performance.now()-position*1000;sound();}
    else haltSound();
    go.innerHTML=on?pause:play;go.setAttribute('aria-label',on?'Pause':'Play');
    cancelAnimationFrame(animation);tick();
  }
  function setTime(t,restart=true){position=clamp(t,0,duration);started=performance.now()-position*1000;if(playing&&restart)sound();paint();}
  function setVolume(v){volume=clamp(Math.round(v),0,100); if(gain)gain.gain.value=volume/100;paint();}
  const reset=()=>setTime(0);
  back.addEventListener('click',reset,opts); next.addEventListener('click',reset,opts);
  go.addEventListener('click',()=>toggle(!playing),opts);
  const disposers=[];
  function bind(el,max,get,write,commit){
    let pid=null,frame=0,stretch=0;
    const rail=el.firstElementChild;
    function scale(n){rail.style.setProperty('--scale',1+n/Math.max(1,el.clientWidth));}
    function drag(e){const r=el.getBoundingClientRect(),dx=e.clientX-r.left,w=r.width,over=dx<0?dx:dx>w?dx-w:0;
      write(clamp(dx/w,0,1)*max);stretch=reduced.matches?0:50*(1-Math.exp(-Math.abs(over)/42));rail.style.setProperty('--origin',over<0?'100%':over>0?'0%':'50%');scale(stretch);}
    el.addEventListener('pointerdown', e=>{if(e.button!==0||pid!==null)return;pid=e.pointerId;el.setPointerCapture(pid);el.dataset.active='';cancelAnimationFrame(frame);drag(e);},opts);
    el.addEventListener('pointermove', e=>{if(e.pointerId===pid)drag(e);},opts);
    for(const name of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,e=>{
      if(e.pointerId!==pid)return;
      pid=null;delete el.dataset.active;commit?.();
      const initial=stretch, start=performance.now();
      const settle=now=>{const t=(now-start)/1000;scale(t<.42?initial*Math.exp(-11*t)*Math.cos(12*t):0);if(t<.42)frame=requestAnimationFrame(settle);};
      if(initial)frame=requestAnimationFrame(settle);else scale(0);
    },opts);
    el.addEventListener('keydown',e=>{const delta={ArrowUp:1,ArrowRight:1,ArrowLeft:-1,ArrowDown:-1,PageUp:10,PageDown:-10,Home:-max,End:max};if(!Object.hasOwn(delta,e.key))return;e.preventDefault();write(clamp(get()+delta[e.key],0,max));commit?.();},opts);
    disposers.push(()=>cancelAnimationFrame(frame));
  }
  bind(seekEl,duration,time,t=>setTime(t,false),()=>{if(playing)sound();});
  bind(volumeEl,100,()=>volume,setVolume);
  paint();return()=>{life.abort();cancelAnimationFrame(animation);disposers.forEach(clean=>clean());haltSound();audio?.close().catch(()=>{});};
}
