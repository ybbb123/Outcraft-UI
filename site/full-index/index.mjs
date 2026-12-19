const select=(selector)=>document.querySelector(selector);
const q=select("#search"),library=select("#library"),availability=select("#availability");
const results=select("#results"),status=select("#count"),pages=select("#pages"),pageLabel=select("#page");
const previous=select("#previous"),next=select("#next");
const inputs=[q,library,availability];
const value=(tag,text,className)=>{const e=document.createElement(tag);e.textContent=text;if(className)e.className=className;return e;};
const size=30;
const fmt=(n)=>n.toLocaleString("en");
let page=0,rows=[],totalLive=0;
function rewriteLocation(){
  const href=new URL(location.href);
  for(const [name,data] of [["q",q.value.trim()],["library",library.value],["availability",availability.value],["page",page?String(page+1):""]]){
    if(data)href.searchParams.set(name,data);else href.searchParams.delete(name);
  }
  if(href.href!==location.href)history.replaceState(null,"",href);
}
function render(){
  const terms=q.value.trim().toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const matches=rows.filter(r=>(!library.value||r.library===library.value)&&
    (!availability.value||((availability.value==="live")===r.live))&&terms.every(t=>r.search.includes(t)));
  const last=Math.max(0,Math.ceil(matches.length/size)-1);
  page=Math.min(page,last);
  const foundLive=matches.reduce((n,r)=>n+Number(r.live),0);
  status.textContent=(matches.length===rows.length
    ? fmt(rows.length)+" indexed · "+fmt(totalLive)+" live demos · "+fmt(rows.length-totalLive)+" publisher only"
    : fmt(matches.length)+" results · "+fmt(foundLive)+" live demos · "+fmt(matches.length-foundLive)+" publisher only");
  const fragment=document.createDocumentFragment();
  for(const item of matches.slice(page*size,(page+1)*size)){
    const li=value("li",""),details=value("div","");
    const meta=value("p","","meta");
    meta.append(value("span",item.name),value("span",item.live?"Live demo":"Publisher only","badge"+(item.live?" live":"")));
    details.append(value("h2",item.title),meta);li.append(details);
    if(item.url){
      const link=value("a",item.live?"Run demo":"Publisher ↗","open");
      link.href=item.url;
      link.setAttribute("aria-label",(item.live?"Run demo for ":"Open publisher page for ")+item.title);
      if(!item.live){link.target="_blank";link.rel="noopener noreferrer";}
      li.append(link);
    }
    fragment.append(li);
  }
  if(!matches.length)fragment.append(value("li","No matches. Try a shorter search or clear a filter.","empty"));
  results.replaceChildren(fragment);
  pages.hidden=last===0;
  pageLabel.textContent="Page "+(page+1)+" of "+(last+1);
  previous.disabled=page===0;next.disabled=page===last;
  rewriteLocation();
}
function step(delta){page+=delta;render();status.scrollIntoView({block:"start",behavior:"instant"});}
try{
  const response=await fetch(new URL("../data/full-index.json",import.meta.url));
  if(!response.ok)throw Error("index unavailable");
  const data=await response.json();
  rows=data.rows.map(([id,title,description,name,live,publisher])=>{
    const lib=id.split("/")[0];
    let url=null;
    if(live)url=new URL("../?component="+encodeURIComponent(id),import.meta.url).href;
    else if(publisher){const u=new URL(publisher);if(u.protocol==="https:"&&!u.username&&!u.password)url=u.href;}
    return {library:lib,title,name,live,url,search:[id,title,name,description].join(" ").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ")};
  });
  totalLive=rows.reduce((n,row)=>n+Number(row.live),0);
  for(const [id,label] of data.libraries)library.add(new Option(label,id));
  const params=new URLSearchParams(location.search);
  q.value=params.get("q")?.slice(0,160)||"";
  library.value=params.get("library")||"";if(library.selectedIndex<0)library.value="";
  availability.value=params.get("availability")||"";if(availability.selectedIndex<0)availability.value="";
  page=Math.max(0,Math.trunc(Number(params.get("page"))) - 1 || 0);
  for(const input of inputs)input.addEventListener("input",()=>{page=0;render();});
  previous.addEventListener("click",()=>step(-1));next.addEventListener("click",()=>step(1));
  render();
}catch{
  status.textContent="The index couldn’t load. Refresh to try again.";
}
