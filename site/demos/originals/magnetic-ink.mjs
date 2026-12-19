// An independently implemented scalar field. No external assets or renderer.
export function renderMagneticInk(root) {
  root.innerHTML = `<style>
.mi{position:relative;isolation:isolate;width:min(100%,480px);height:clamp(160px,72dvh,270px);overflow:hidden;border:1px solid #323653;border-radius:18px;background:radial-gradient(ellipse at center,#283245 0%,#121525 48%,#070913 85%);color:#f4f1ff;font:12px system-ui}
.mi canvas{width:100%;height:100%;display:block;touch-action:pan-y;outline-offset:-5px;cursor:crosshair}
.mi canvas[hidden],.mi button[hidden]{display:none}
.mi :focus-visible{outline:2px solid #b9f4ef}
.mi-head,.mi-foot{position:absolute;left:16px;right:16px;pointer-events:none;display:flex;justify-content:space-between;align-items:center;gap:8px}
.mi-head{top:13px}.mi-foot{bottom:10px;color:#deddf0}.mi strong{font-size:11px;letter-spacing:.13em;font-weight:650}
.mi-tag{font:10px ui-monospace,monospace;color:#b9f4ef}
.mi button{pointer-events:auto;border:1px solid #626989;border-radius:999px;padding:7px 12px;color:inherit;background:#151a2c;cursor:pointer;font:inherit}
.mi-flat{position:absolute;inset:22%;border-radius:48% 52% 59% 41%;background:radial-gradient(ellipse at 36% 32%,#f1fff2 2%,#5caaa6 14%,#172749 35%,#0c1024 55%,#8979d2 85%);box-shadow:0 12px 32px #0009}
</style><div class="mi"><div class="mi-flat" aria-hidden="true"></div><canvas tabindex="0" aria-label="Magnetic Ink. Move the pointer, touch, or press arrow keys to pull the liquid metal. Home recenters."></canvas><div class="mi-head"><strong>MAGNETIC INK</strong><span class="mi-tag">OUTCRAFT / LAB</span></div><div class="mi-foot"><span>Touch, hover or use arrows</span><button type="button">Reset</button></div></div>`;
  const stage=root.querySelector(".mi"),canvas=stage.querySelector("canvas"),reset=stage.querySelector("button");
  let ctx;
  try { ctx=canvas.getContext("2d",{alpha:true}); } catch { /* no canvas */ }
  if (!ctx) {
    canvas.hidden=true; reset.hidden=true; stage.querySelector(".mi-foot span").textContent="Static surface";
    return true;
  }
  stage.querySelector(".mi-flat").hidden=true;
  const W=canvas.width=224,H=canvas.height=128,image=ctx.createImageData(W,H),pixels=image.data;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  let x=0,y=0,tx=0,ty=0,frame=0,visible=true,touch=null,last=0;
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  function draw(time) {
    const t=time/1000,span=stage.clientWidth/Math.max(1,stage.clientHeight);
    const wells=[[-.24+Math.sin(t*.73)*.12,Math.cos(t*.64)*.12,.24],[.19+Math.cos(t*.9)*.12,.08+Math.sin(t*.8)*.12,.25],[x*.88,y*.88,.18],[x*1.32,y*1.32,.09]];
    const phase=.33*Math.sin(t);
    for(let j=0,i=0;j<H;j++){
      const Y=(j/H-.5)*2;
      for(let k=0;k<W;k++,i+=4){
        const X=(k/W-.5)*span*2;
        let f=0,dx=0,dy=0;
        for(let a=0;a<4;a++){
          const point=wells[a],u=X-point[0],v=Y-point[1],inv=1/(u*u+v*v+.18),weighted=point[2]*inv;
          f+=weighted;dx-=u*weighted*inv;dy-=v*weighted*inv;
        }
        const alpha=clamp((f-1.47)*16,0,1);
        pixels[i+3]=alpha*255;
        if(!alpha)continue;
        const d=Math.sqrt(dx*dx+dy*dy+1),nx=-dx/d,ny=-dy/d,nz=1/d;
        const s=.5+.5*Math.sin(4.7*nx-5.8*ny+2.1*nz+phase);
        const shine=s**8,rim=(1-nz)**1.35,vein=.5+.5*Math.cos(22*nx+10*ny);
        pixels[i]=20+108*shine+82*rim+23*vein;
        pixels[i+1]=25+188*shine+49*rim+15*vein;
        pixels[i+2]=50+173*shine+136*rim+27*vein;
      }
    }
    ctx.putImageData(image,0,0);
  }
  function schedule(){if(!frame&&!motion.matches&&visible&&!document.hidden)frame=requestAnimationFrame(tick);}
  function tick(now){
    frame=0;
    if(motion.matches||!visible||document.hidden)return;
    if(now-last>=32){x+=(tx-x)*.18;y+=(ty-y)*.18;draw(now);last=now;}
    schedule();
  }
  function aim(a,b){
    tx=clamp(a,-.8,.8);ty=clamp(b,-.57,.57);
    if(motion.matches){x=tx;y=ty;draw(0);}else schedule();
  }
  function track(event){
    const r=canvas.getBoundingClientRect(), half=Math.max(1,r.height/2);
    aim((event.clientX-r.left-r.width/2)/half,(event.clientY-r.top-r.height/2)/half);
  }
  canvas.addEventListener("pointerdown",event=>{
    if(event.pointerType==="touch"){touch=event.pointerId;canvas.setPointerCapture(event.pointerId);}
    track(event);
  });
  canvas.addEventListener("pointermove",event=>{if(event.pointerType!=="touch"||touch===event.pointerId)track(event);});
  function stop(event){if(event.pointerId===touch)touch=null;}
  for(const name of ["pointerup","lostpointercapture","pointercancel"])canvas.addEventListener(name,stop);
  canvas.addEventListener("keydown",event=>{
    const directions={ArrowLeft:[-.14,0],ArrowRight:[.14,0],ArrowUp:[0,-.14],ArrowDown:[0,.14]};
    if(event.key==="Home"){event.preventDefault();aim(0,0);}
    else if(Object.hasOwn(directions,event.key)){event.preventDefault();const [dx,dy]=directions[event.key];aim(tx+dx,ty+dy);}
  });
  reset.addEventListener("click",()=>aim(0,0));
  function sync(){cancelAnimationFrame(frame);frame=0;if(motion.matches){x=tx;y=ty;draw(0);}else schedule();}
  motion.addEventListener("change",sync);
  document.addEventListener("visibilitychange",sync);
  new ResizeObserver(()=>{draw(motion.matches?0:performance.now());schedule();}).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule();}).observe(stage);
  draw(0);schedule();
  return true;
}
