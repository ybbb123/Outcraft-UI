// Independently authored, dependency-free utility and background demos.
const names = ["Atlas drawings","Lobby lighting","Material samples"];
const icon = ["↗","◉","◇"];
const pictures = {
 scene:'<svg viewBox="0 0 260 122" aria-hidden="true"><defs><pattern id="lines" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" fill="none" stroke="#d5caad" stroke-width="0.5"/></pattern></defs><rect width="260" height="122" fill="url(#lines)"/><g class="contours"></g></svg>',
};
const templates = {
 "order-board": '<small>STUDIO / QUEUE</small><h2>Work in order.</h2><ol aria-label="Project queue"></ol><p class="hint">Drag a row or use ↑ and ↓.</p><span class="sr" aria-live="polite"></span>',
 "milestone-meter": '<small>ATLAS / RELEASE</small><h2>Publication check</h2><output aria-live="polite"></output><div class="milestones"></div><button class="advance" type="button">Next check →</button>',
 "tool-harbor": '<small>STUDIO / WORKSPACE</small><section id="harbor-panel" role="tabpanel" tabindex="0"></section><nav aria-label="Workspace tools" role="tablist"><button role="tab" aria-controls="harbor-panel" id="harbor-notes">Notes</button><button role="tab" aria-controls="harbor-panel" id="harbor-files">Files</button><button role="tab" aria-controls="harbor-panel" id="harbor-activity">Activity</button></nav>',
 "survey-lines": '<small>SURVEY / FIELD NOTE</small><h2>Where the rain goes.</h2><div class="survey-art">'+pictures.scene+'</div><button type="button" class="survey-mode" aria-pressed="false">Show water routes</button>',
};
export function renderStudio(root,id) {
 const markup=templates[id];
 if(!markup)return false;
 root.innerHTML='<main class="studio-original '+id+'">'+markup+'</main>';
 const el=root.firstElementChild;
 if(id==='order-board'){
  const list=el.querySelector('ol'), live=el.querySelector('[aria-live]');
  const order=[0,1,2]; let dragging=null;
  const draw=()=>{
   list.innerHTML=order.map((v,i)=>'<li draggable="true" data-card="'+v+'"><i aria-hidden="true">'+icon[v]+'</i><span>'+names[v]+'</span><button aria-label="Move '+names[v]+' up" data-d="-1" '+(!i?'disabled':'')+'>↑</button><button aria-label="Move '+names[v]+' down" data-d="1" '+(i===order.length-1?'disabled':'')+'>↓</button></li>').join('');
  };
  function move(a,b,direction){
   if(a===b||!order.includes(a)||!order.includes(b))return;
   const from=order.indexOf(a), to=order.indexOf(b);
   order.splice(to,0,order.splice(from,1)[0]);draw();
   if(direction){let row=list.querySelector('[data-card="'+a+'"]');(row.querySelector('[data-d="'+direction+'"]:not(:disabled)')||row.querySelector('button:not(:disabled)'))?.focus();}
   live.textContent=names[a]+' is now number '+(to+1);
  }
  list.addEventListener('click',e=>{const button=e.target.closest('button');if(!button)return;const n=+button.closest('li').dataset.card;move(n,order[order.indexOf(n)+Number(button.dataset.d)],button.dataset.d)});
  list.addEventListener('dragstart',e=>{const row=e.target.closest('li');if(!row)return;dragging=+row.dataset.card;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','reorder');});
  list.addEventListener('dragover',e=>{if(dragging!==null&&e.target.closest('li'))e.preventDefault()});
  list.addEventListener('drop',e=>{const row=e.target.closest('li');if(dragging===null||!row)return;e.preventDefault();move(dragging,+row.dataset.card);dragging=null});
  list.addEventListener('dragend',()=>dragging=null);draw();
 }
 if(id==='milestone-meter'){
  const stages=[['Rights review','Confirm the illustration can be published.'],['Proof reading','Check the labels and figure references.'],['Ready to publish','All release checks have been completed.']];
  const output=el.querySelector('output'), button=el.querySelector('.advance');let index=0;
  const update=()=>{const [title,note]=stages[index];output.classList.remove('swap');void output.offsetWidth;output.innerHTML='<b>'+title+'</b><span>'+note+'</span>';output.classList.add('swap');el.querySelector('.milestones').innerHTML=stages.map((_,i)=>'<i class="'+(i<=index?'done':'')+'" aria-hidden="true"></i>').join('');button.textContent=index===2?'Restart checks':'Next check →';};
  button.addEventListener('click',()=>{index=(index+1)%stages.length;update()});update();
 }
 if(id==='tool-harbor'){
  const panels=[['Meeting notes','Decide which materials to bring to the site visit.'],['Project files','Survey map · Notes v3 · Reference sketches'],['Latest activity','Mira added a new drawing to the project.']];
  const buttons=[...el.querySelectorAll('[role=tab]')], panel=el.querySelector('[role=tabpanel]');
  function show(i,focus){buttons.forEach((button,n)=>{button.tabIndex=i===n?0:-1;button.setAttribute('aria-selected',String(i===n))});panel.setAttribute('aria-labelledby',buttons[i].id);panel.innerHTML='<h2>'+panels[i][0]+'</h2><p>'+panels[i][1]+'</p>';if(focus)buttons[i].focus()}
  buttons.forEach((button,i)=>{button.addEventListener('click',()=>show(i,false));button.addEventListener('keydown',event=>{let to={ArrowRight:(i+1)%3,ArrowLeft:(i+2)%3,Home:0,End:2}[event.key];if(to===undefined)return;event.preventDefault();show(to,true)})});show(0,false);
 }
 if(id==='survey-lines'){
  const svg=el.querySelector('.contours');
  svg.innerHTML=Array.from({length:9},(_,i)=>'<ellipse cx="'+(127+i*2)+'" cy="66" rx="'+(14+i*12)+'" ry="'+(6+i*6)+'" transform="rotate(-20 128 66)"/>').join('')+'<path class="water-route" d="M134 61Q111 70 108 82T66 111L32 121M110 79Q92 72 76 77T45 91"/>';
  const button=el.querySelector('button');button.addEventListener('click',()=>{const pressed=button.getAttribute('aria-pressed')!=='true';button.setAttribute('aria-pressed',String(pressed));button.textContent=pressed?'Hide water routes':'Show water routes';el.classList.toggle('show-water',pressed)});
 }
 return true;
}
