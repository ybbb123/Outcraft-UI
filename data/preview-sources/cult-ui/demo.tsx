import { useId } from "react";
import { DynamicIslandProvider, DynamicIsland, useDynamicIslandSize } from "./dynamic-island";

function Island() {
  const {state,dispatch}=useDynamicIslandSize();const id=useId();
  const open = state.size === "compactLong";
  return <div className="grid w-full justify-items-stretch gap-4"><DynamicIsland id={id} style={{maxWidth:"100%"}}><div className="grid h-full place-items-center px-2 text-xs font-semibold text-white">{open ? "Now playing · Lo-fi" : "Now playing"}</div></DynamicIsland><button type="button" className="demo-button justify-self-center" onClick={() => dispatch({type:"SET_SIZE",newSize:open ? "compact" : "compactLong"})} aria-expanded={open} aria-controls={id}>{open ? "Collapse" : "Expand"}</button></div>;
}
export default function Demo(){ return <DynamicIslandProvider initialSize="compact"><Island /></DynamicIslandProvider>; }
