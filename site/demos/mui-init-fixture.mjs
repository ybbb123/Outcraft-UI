// The persisted choice is local to this demo and supplied to the actual MUI init
// script via a fixture-only store inside an opaque nested iframe.
const panel=document.querySelector("main"),frame=panel.querySelector("iframe"),buttons=[...panel.querySelectorAll("button")];
let current="light";
function load(mode){
  if(mode!=="light"&&mode!=="dark")return;
  current=mode;
  for(const button of buttons)button.setAttribute("aria-pressed",String(button.dataset.mode===mode));
  frame.srcdoc='<!doctype html><meta charset="utf-8"><script>Object.defineProperty(window,"localStorage",{value:{getItem:key=>key==="mui-mode"?'+JSON.stringify(mode)+':null}});</script>'+
    panel.dataset.script+
    '<style>:root{background:#f0f1f8;color:#23273c;color-scheme:light}:root[data-mui-color-scheme=dark]{background:#222542;color:#f4f2ff;color-scheme:dark}body{margin:0;padding:11px 14px;font:14px system-ui}small{display:block;margin-top:3px}</style><strong id="scheme"></strong><small>Theme applied before this content rendered</small><script>const mode=document.documentElement.getAttribute("data-mui-color-scheme");document.getElementById("scheme").textContent=mode?mode+" mode":"Scheme unavailable";parent.postMessage({kind:"outcraft-mui-fixture",mode},"*")</script>';
}
let announced=false;
window.addEventListener("message",event=>{
  if(event.source===frame.contentWindow && event.origin==="null" && event.data?.kind==="outcraft-mui-fixture" && event.data.mode===current && !announced){
    announced=true;parent.postMessage("ybc-preview-ready","*");
  }
});
for(const button of buttons)button.addEventListener("click",()=>load(button.dataset.mode));
load("light");
