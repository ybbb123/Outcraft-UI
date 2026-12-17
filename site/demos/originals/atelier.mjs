// Original, offline samples; no publisher source, imagery, or live feeds.
const projects=[['Trail atlas','Mapping','Map a gentler route from the ridge to the river.'],['Colour index','Design','Compare four fabric swatches under morning light.'],['Harbor notes','Writing','Summarize yesterday’s review in three bullets.']];
const dispatches=[['8:40 am','Lookout reopened','The north platform has reopened after a volunteer cleanup.','Morning field note'],['12:15 pm','A bench for the shade','The garden team moved a spare bench beneath the rain tree.','Midday field note']];
export function renderAtelier(root,id){
 const wrap=document.createElement('article');wrap.className='atelier '+id;root.append(wrap);
 if(id==='terrain-board'){
  wrap.innerHTML='<header><span>FIELD KIT / 03</span><h2>Terrain board</h2></header><div class="terrain-grid"><button data-panel="0" aria-pressed="true"><i aria-hidden="true"></i><b>Ridge contours</b><small>Elevation study</small></button><button data-panel="1" aria-pressed="false"><b>24 mm</b><small>Rainfall</small></button><button data-panel="2" aria-pressed="false"><b>06:42</b><small>Sunrise</small></button></div><p aria-live="polite">Three contour bands mark the steepest section.</p>';
  const descriptions=['Three contour bands mark the steepest section.','Rainfall was recorded over the previous 24 hours.','The east ridge catches the first light.'];
  wrap.addEventListener('click',e=>{const button=e.target.closest('[data-panel]');if(!button)return;wrap.querySelectorAll('[data-panel]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));wrap.querySelector('p').textContent=descriptions[+button.dataset.panel]});
 }else if(id==='catalog-scout'){
  wrap.innerHTML='<header><span>ARCHIVE / 03</span><h2>Catalog Scout</h2></header><button class="scout-trigger" type="button">Find an item <kbd>/</kbd></button><p aria-live="polite">Three project records, searchable offline.</p><dialog><form method="dialog"><button aria-label="Close search">×</button></form><label>Search projects<input type="search" /></label><span class="scout-count" role="status"></span><ul></ul></dialog>';
  const launch=wrap.querySelector('.scout-trigger'), dialog=wrap.querySelector('dialog'), input=wrap.querySelector('input'), list=wrap.querySelector('ul'), count=wrap.querySelector('.scout-count');
  function show(){if(dialog.open)return;dialog.showModal();input.value='';filter();input.focus()}
  function filter(){const match=projects.filter(row=>row.slice(0,2).join(' ').toLowerCase().includes(input.value.trim().toLowerCase()));list.replaceChildren();for(const row of match){const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.textContent=row[0]+' · '+row[1];b.onclick=()=>{wrap.querySelector('p').textContent=row[2];dialog.close()};li.append(b);list.append(li)}count.textContent=match.length===0?'No projects match.':match.length+' found';}
  launch.onclick=show;input.oninput=filter;dialog.addEventListener('close',()=>launch.focus());
  document.addEventListener('keydown',e=>{if(e.key==='/'&&!dialog.open&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();show()}});
  input.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();list.querySelector('button')?.focus()}else if(e.key==='Enter'){e.preventDefault();list.querySelector('button')?.click()}});
  list.addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();const row=e.target.closest('li');(e.key==='ArrowDown'?row?.nextElementSibling?.firstChild:row?.previousElementSibling?.firstChild??input)?.focus()});
 }else if(id==='dispatch-card'){
  wrap.innerHTML='<header><span>OFFLINE / FICTIONAL UPDATES</span><h2>Garden Dispatch</h2></header><div class="dispatch-body" aria-live="polite"></div><div class="dispatch-actions"><button type="button" class="dispatch-next">Next note</button><button type="button" class="dispatch-save" aria-pressed="false">Save note</button></div>';
  const saved=new Set();let i=0;const next=wrap.querySelector('.dispatch-next'),save=wrap.querySelector('.dispatch-save'),body=wrap.querySelector('.dispatch-body');
  function paint(){const [time,title,content,kind]=dispatches[i];body.innerHTML='<i aria-hidden="true">G</i><div><small>'+kind+' · '+time+'</small><b>'+title+'</b><p>'+content+'</p></div>';save.setAttribute('aria-pressed',String(saved.has(i)));save.textContent=saved.has(i)?'Saved':'Save note';next.textContent=i===0?'Next note':'First note'}
  next.onclick=()=>{i=(i+1)%dispatches.length;paint()};save.onclick=()=>{if(saved.has(i))saved.delete(i);else saved.add(i);paint()};paint();
 }else {wrap.remove();return false}
 return true;
}
