const select=(selector)=>document.querySelector(selector);
const q=select("#search"),library=select("#library"),availability=select("#availability");
const results=select("#results"),status=select("#count"),pages=select("#pages"),pageLabel=select("#page");
const previous=select("#previous"),next=select("#next");
const inputs=[q,library,availability];
const value=(tag,text,className)=>{const e=document.createElement(tag);e.textContent=text;if(className)e.className=className;return e;};
const size=30;
const fmt=(n)=>n.toLocaleString("en");
let page=0,rows=[];
const demoUrl=id=>new URL("../?component="+encodeURIComponent(id),import.meta.url).href;
const count=(n,noun,plural=noun+"s")=>fmt(n)+" "+(n===1?noun:plural);
function rewriteLocation(){
  const href=new URL(location.href);
  for(const [name,data] of [["q",q.value.trim()],["library",library.value],["availability",availability.value],["page",page?String(page+1):""]]){
    if(data)href.searchParams.set(name,data);else href.searchParams.delete(name);
  }
  if(href.href!==location.href)history.replaceState(null,"",href);
}
function render(){
  const terms=q.value.trim().toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const filter=availability.value;
  const matches=rows.filter(r=>(!library.value||r.library===library.value)&&
    (!filter||(filter==="playable" ? r.live||r.alternative : filter==="live" ? r.live : filter==="alternative" ? r.alternative : !r.live&&!r.alternative))
    &&terms.every(t=>r.search.includes(t)));
  const last=Math.max(0,Math.ceil(matches.length/size)-1);
  page=Math.min(page,last);
  const foundLive=matches.reduce((n,r)=>n+Number(r.live),0);
  const foundAlternative=matches.reduce((n,r)=>n+Number(Boolean(r.alternative)),0);
  const missing=matches.length-foundLive-foundAlternative;
  status.textContent=(matches.length===rows.length ? fmt(rows.length)+" indexed" : count(matches.length,"result"))+
    " · "+count(foundLive,"hosted demo")+" · "+count(foundAlternative,"Outcraft alternative")+
    " · "+fmt(missing)+" without a demo";
  const fragment=document.createDocumentFragment();
  for(const item of matches.slice(page*size,(page+1)*size)){
    const li=value("li",""),details=value("div","");
    const meta=value("p","","meta");
    const label=item.live?"Hosted demo":item.alternative?"Outcraft alternative":"No hosted demo";
    const styled="badge"+(item.live?" live":item.alternative?" alternative":"");
    meta.append(value("span",item.name),value("span",label,styled));
    details.append(value("h2",item.title),meta);
    if(item.alternative)details.append(value("p","Plays "+item.alternative[1]+" by Outcraft, not the publisher version.","alternative-note"));
    li.append(details);
    const actions=value("div","","entry-actions");
    if(item.live||item.alternative){
      const link=value("a",item.live?"Run demo":"Run alternative","open run");
      link.href=item.live?demoUrl(item.id):demoUrl(item.alternative[0]);
      link.setAttribute("aria-label",item.live?"Run demo for "+item.title:"Run Outcraft alternative for "+item.title);
      actions.append(link);
    }
    if(item.publisher){
      const link=value("a","Publisher ↗","open publisher");
      link.href=item.publisher;link.target="_blank";link.rel="noopener noreferrer";
      link.setAttribute("aria-label","Open publisher page for "+item.title);
      actions.append(link);
    }
    if(actions.childElementCount)li.append(actions);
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
  rows=data.rows.map(([id,title,description,name,live,publisher,alternative])=>{
    const lib=id.split("/")[0];let source=null;
    if(!live&&publisher){const u=new URL(publisher);if(u.protocol==="https:"&&!u.username&&!u.password)source=u.href;}
    const alt=!live && Array.isArray(alternative) && /^ybc-originals\/[a-z0-9-]+$/.test(alternative[0]) ? alternative : null;
    return {id,library:lib,title,name,live,publisher:source,alternative:alt,search:[id,title,name,description,alt?.[1]].join(" ").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ")};
  });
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
