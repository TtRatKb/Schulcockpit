/* V0.33.43 – view-only correction order. Move existing nodes, never marks or rubric items. */
(function(){
'use strict';
const scoreSelector='[data-v210-grid-score],[data-v3316-score]';
const storageKey=(year,exam,kind)=>'schulcockpit.correctionOrder.v3343:'+JSON.stringify([year,exam,kind]);
function normalize(original,saved){
 const known=new Set(original),used=new Set(),out=[];
 for(const id of Array.isArray(saved)?saved:[]){
  if(known.has(id)&&!used.has(id)){used.add(id);out.push(id);}
 }
 return out.concat(original.filter(id=>!used.has(id)));
}
function move(order,id,target){
 const from=order.indexOf(id),to=order.indexOf(target);
 if(from<0||to<0||from===to)return order.slice();
 const next=order.slice();next.splice(from,1);next.splice(to,0,id);return next;
}
function idOf(td){
 const input=td.querySelector(scoreSelector),raw=input?.dataset.v210GridScore||input?.dataset.v3316Score||'',sep=raw.indexOf('|');
 return sep<0?'':raw.slice(sep+1);
}
function snapshot(table){
 const head=table.tHead?.rows?.[0],headers=head?[...head.cells].slice(1):[];
 const rows=[...table.tBodies].flatMap(body=>[...body.rows]);
 if(!headers.length||!rows.length)return null;
 const ids=[...rows[0].cells].slice(1).map(idOf);
 if(ids.length!==headers.length||ids.some(id=>!id)||new Set(ids).size!==ids.length)return null;
 for(const row of rows)if(row.cells.length!==ids.length+1||ids.some((id,i)=>idOf(row.cells[i+1])!==id))return null;
 if(headers.some((h,i)=>h.dataset.v3343Item&&h.dataset.v3343Item!==ids[i]))return null;
 const cols=[...table.querySelectorAll(':scope > colgroup > col')];
 if(cols.length!==ids.length+1)return null;
 return {ids,head,headers,rows,cols};
}
function reorder(table,wanted){
 const s=snapshot(table);if(!s)return false;
 const order=normalize(s.ids,wanted);
 if(order.every((id,i)=>id===s.ids[i]))return true;
 const indices=order.map(id=>s.ids.indexOf(id));
 // All rows were validated before modifying any node. Keep input/button nodes
 // and handlers, including unsaved values, pending write references and tooltips.
 const active=document.activeElement,inside=table.contains(active);
 const selection=inside&&active instanceof HTMLInputElement&&active.type==='text'?[active.selectionStart,active.selectionEnd]:null;
 function arrange(parent,nodes){
  indices.forEach((old,i)=>{
   const node=nodes[old],current=parent.children[i+1];
   if(node!==current)parent.insertBefore(node,current||null);
  });
 }
 arrange(s.head,s.headers);
 for(const row of s.rows)arrange(row,[...row.cells].slice(1));
 arrange(s.cols[0].parentElement,s.cols.slice(1));
 if(inside&&active.isConnected&&document.activeElement!==active){
  active.focus({preventScroll:true});
  if(selection)active.setSelectionRange(...selection);
 }
 return true;
}
function install(table,{year,exam,kind='standard',items,storage=localStorage}){
 if(table.dataset.v3343Ready)return false;
 const s=snapshot(table),original=(items||[]).map(i=>i.id);
 if(!s||original.length!==s.ids.length||original.some((id,i)=>id!==s.ids[i]))return false;
 const key=storageKey(year,exam,kind);
 let saved=[];try{saved=JSON.parse(storage.getItem(key)||'[]');}catch{}
 const byId=new Map(items.map(i=>[i.id,i])),section=table.closest('.v221-score-section');
 if(!section)return false;
 table.dataset.v3343Ready='1';
 const toolbar=document.createElement('div');toolbar.className='v3343-toolbar';
 toolbar.innerHTML='<span>Spalten an den Griffen verschieben · Enter folgt der sichtbaren Reihenfolge.</span><button type="button" class="secondary" data-v3343-bonus>Bonusaufgaben nach hinten</button><button type="button" class="text-button" data-v3343-reset>Originalreihenfolge</button><small data-v3343-status role="status" aria-live="polite"></small>';
 table.closest('.v221-matrix-wrap').before(toolbar);
 const status=toolbar.querySelector('[data-v3343-status]');
 function apply(order,reset=false){
  if(!reorder(table,order)){status.textContent='Spalten konnten nicht sicher zugeordnet werden.';return false;}
  try{
   if(reset)storage.removeItem(key);else storage.setItem(key,JSON.stringify(order));
   status.textContent=reset?'Originalreihenfolge wiederhergestellt.':'Korrekturreihenfolge in diesem Browser gespeichert.';
  }catch{status.textContent='Reihenfolge nur für diese Ansicht geändert (Browser-Speicher nicht verfügbar).';}
  return true;
 }
 function current(){return snapshot(table)?.ids||[];}
 let dragging=null;
 function clear(){dragging=null;for(const h of s.headers)h.classList.remove('v3343-drop','v3343-dragging');}
 s.headers.forEach((head,i)=>{
  const id=s.ids[i],item=byId.get(id);
  head.dataset.v3343Item=id;
  const button=document.createElement('button');button.type='button';button.className='v3343-grip';button.draggable=true;
  button.textContent='⠿';button.title='Spalte ziehen oder mit Pfeil links/rechts verschieben';
  button.setAttribute('aria-label',(item.label||id)+' verschieben (Pfeil links/rechts)');
  head.prepend(button);
  button.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   const ids=current(),i=ids.indexOf(id),target=ids[i+(e.key==='ArrowLeft'?-1:1)];
   if(target&&apply(move(ids,id,target)))button.focus({preventScroll:true});
  });
  button.addEventListener('dragstart',e=>{
   dragging=id;head.classList.add('v3343-dragging');
   e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','Schulcockpit-Spalte');
  });
  button.addEventListener('dragend',clear);
  head.addEventListener('dragover',e=>{if(!dragging||dragging===id)return;e.preventDefault();e.dataTransfer.dropEffect='move';head.classList.add('v3343-drop');});
  head.addEventListener('dragleave',()=>head.classList.remove('v3343-drop'));
  head.addEventListener('drop',e=>{
   if(!dragging)return;e.preventDefault();e.stopPropagation();
   const ids=current(),from=dragging;clear();apply(move(ids,from,id));
  });
 });
 toolbar.querySelector('[data-v3343-bonus]').addEventListener('click',()=>{
  const ids=current(),isBonus=id=>{const item=byId.get(id);return window.SchulcockpitGradeMirrorV3320Core.mode(item)==='bonus';};
  apply(ids.filter(id=>!isBonus(id)).concat(ids.filter(isBonus)));
 });
 toolbar.querySelector('[data-v3343-reset]').addEventListener('click',()=>apply(original,true));
 // Restore only after all existing table decorators and event handlers ran.
 // The canonical rubric order remains untouched for every other workflow.
 reorder(table,normalize(original,saved));
 return true;
}
window.SchulcockpitCorrectionOrderV3343={normalize,move,install,reorder,storageKey};
const oldWire=wire;
wire=function(){
 oldWire();
 if(view!=='evaluation'||v200Eval?.step!==4)return;
 const a=v200Assessment(v200Eval.assessmentId),p=v200Eval.privateData;
 if(!a||!p)return;
 const kind=window.SchulcockpitExamTabsV338?.activeKind(a)||'standard';
 const file=kind==='standard'?null:window.SchulcockpitExamTabsV338?.available(a)?.find(f=>f.key===kind);
 const items=kind==='standard'?a.evaluationV200?.analysis?.items:p.variantAnalysesV317?.[file?.fileKey]?.items;
 const table=document.querySelector('.v214-evaluation-workspace .v221-matrix');
 if(table&&items)install(table,{year:state.settings.schoolYear,exam:a.id,kind,items});
};
const previous=render;
render=function(){previous();const brand=document.querySelector('.brand small');if(brand)brand.textContent=state.settings.schoolYear+' · V0.33.43';};
render();
})();
