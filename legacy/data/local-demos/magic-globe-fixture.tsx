import { Component, type ReactNode, useEffect, useRef, useState } from "react";
import type { COBEOptions } from "cobe";
import { Globe } from "@/registry/magicui/globe";

const config: COBEOptions = {
  width: 400, height: 400, devicePixelRatio: 2, phi: 0, theta: 0.3,
  dark: 0, diffuse: 0.48, mapSamples: 9600, mapBrightness: 1.35, mapBaseBrightness: 0,
  baseColor: [0.62, 0.74, 0.92], markerColor: [0.98, 0.37, 0.17],
  glowColor: [0.38, 0.49, 0.78],
  markers: [
    {location:[1.3521,103.8198],size:0.08},
    {location:[35.6895,139.6917],size:0.06},
    {location:[51.5072,-0.1276],size:0.06},
    {location:[40.7128,-74.006],size:0.08},
  ],
  onRender: () => {},
};

class GlobeBoundary extends Component<{ children: ReactNode; onError: () => void }, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function GlobeFixture() {
  const [state,setState]=useState<"checking" | "loading" | "live" | "fallback">("checking");
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const probe=document.createElement("canvas");
    const gl=probe.getContext("webgl2") || probe.getContext("webgl") || probe.getContext("experimental-webgl");
    if (gl && "getExtension" in gl) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      setState("loading");
    } else setState("fallback");
  },[]);
  useEffect(()=>{
    if (state!=="loading") return;
    const canvas=host.current?.querySelector("canvas");
    const miniature=document.createElement("canvas");
    miniature.width=24; miniature.height=24;
    const painter=miniature.getContext("2d",{willReadFrequently:true});
    if(!canvas || !painter){setState("fallback");return;}
    const absent=()=>setState("fallback");
    canvas.addEventListener("webglcontextlost",absent,{once:true});
    let run=0; const until=performance.now()+5500;
    const sample=()=>{
      painter.clearRect(0,0,24,24);
      if (canvas.width>0 && canvas.height>0) {
        painter.drawImage(canvas,0,0,24,24);
        const bytes=painter.getImageData(0,0,24,24).data;
        // Only actual lit pixels in the center count. A blank canvas, a
        // black shader interior with a colored rim, or mount success does not.
        let lit=0;
        for(let y=6;y<18;y++) for(let x=6;x<18;x++){
          const i=4*(24*y+x);
          if(bytes[i+3]>120 && Math.max(bytes[i],bytes[i+1],bytes[i+2])>48) lit++;
        }
        if(lit>76){setState("live");return;}
      }
      if(performance.now()>until){absent();return;}
      run=requestAnimationFrame(sample);
    };
    run=requestAnimationFrame(sample);
    return ()=>{cancelAnimationFrame(run);canvas.removeEventListener("webglcontextlost",absent);};
  },[state]);
  useEffect(()=>{
    if(state!=="live") return;
    const canvas=host.current?.querySelector("canvas");
    const absent=()=>setState("fallback");
    canvas?.addEventListener("webglcontextlost",absent,{once:true});
    return ()=>canvas?.removeEventListener("webglcontextlost",absent);
  },[state]);
  const ready=()=>{
    const stylesheet=document.querySelector<HTMLLinkElement>("link[rel=stylesheet]");
    const send=()=>parent.postMessage("outcraft-preview-ready","*");
    if(stylesheet?.sheet) send();
    else stylesheet?.addEventListener("load",send,{once:true});
  };
  useEffect(()=>{if(state==="live")ready();},[state]);
  return <div ref={host} data-magic-globe-state={state} style={{ width:"min(74vw, 77dvh, 305px)",aspectRatio:"1",position:"relative",background:"#101628",borderRadius:16,overflow:"hidden",color:"white"}}>
    {(state==="loading" || state==="live") && <GlobeBoundary onError={()=>setState("fallback")}><Globe config={config}/></GlobeBoundary>}
    {state==="fallback" && <><img onLoad={ready} alt="Still from the Magic UI globe preview" src={new URL("./media/magic-globe-fallback.webp",import.meta.url).href} style={{ width:"100%",height:"100%",objectFit:"cover" }}/><span style={{position:"absolute",bottom:8,left:8,right:8,textAlign:"center",background:"#101628",borderRadius:6,fontSize:11,padding:4}}>Static preview · WebGL unavailable</span></>}
  </div>;
}
