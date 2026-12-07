/* V0.33.59 – late material linking uses the selected file and permits a confirmed file-specific print classification correction. */
(function(){
'use strict';
let target=null,busy=false;
const key=h=>v184NormName(h);
const local=v=>!!v&&!v._v183obsolete&&hasStoredFile(v);
const readyVariants=m=>[...(m?.variants||[])].filter(local).sort((a,b)=>Number(b.id===m.primaryVariantIdV183)-Number(a.id===m.primaryVariantIdV183)||Number(b.type==='standard')-Number(a.type==='standard')||Number(a.type==='solution')-Number(b.type==='solution'));
const originalPrintCheck=isPrintVariantV176;
isPrintVariantV176=function(v,m){
 // A confirmed correction belongs to this file, not to the material group or
 // its other variants. Solutions retain their existing special protection.
 return v?.type!=='solution'&&((v?.printClassificationV3359?.fileName===v?.fileName&&v?.printClassificationV3359?.fileKey===v?.fileKey&&!!v?.fileKey)||originalPrintCheck(v,m));
};
function selectedVariant(m,opt){
 if(!m||!opt)return null;
 const matches=readyVariants(m).filter(v=>opt.variantId?v.id===opt.variantId:v.fileName===opt.fileName);
 return matches.length===1&&(!opt.fileName||matches[0].fileName===opt.fileName)?matches[0]:null;
}
function confirmPrint(v,m,mode,ask){
 if(mode==='none'||isPrintVariantV176(v,m))return true;
 if(v.type==='solution')throw Error('Die ausgewählte Datei „'+v.fileName+'“ ist als Lösungsfassung gekennzeichnet. Bitte prüfe die Dateiauswahl oder korrigiere die Fassung im Materialeditor; Lösungen werden nicht automatisch als Klassensatz freigegeben.');
 if(!ask('„'+v.fileName+'“ ist bisher als digitales oder Lehrkraftmaterial eingestuft.\n\nDiese konkrete Datei trotzdem als Druckmaterial freigeben und mit dem gewählten Kopiermodus verknüpfen? Andere Fassungen und vorhandene Kopieraufträge bleiben unverändert.'))return false;
 v.printClassificationV3359={fileName:v.fileName,fileKey:v.fileKey};
 return true;
}
function candidates(q){
 const course=cls(q.classId),out=[],seen=new Set();
 for(const e of v184CurrentCourseCatalog(q.classId)){
  if(e.hubV238?.isPreferred===false&&!e.hubV238?.promoted)continue;
  const m=state.materials.find(x=>x.catalogId===e.catalogId);
  const v=selectedVariant(m,{fileName:e.fileName});
  if(!catalogAvailableV17(e)&&!v)continue;
  out.push({id:'c:'+e.catalogId,label:e.fileName,fileName:e.fileName,names:[e.fileName].filter(Boolean),scope:'course'});
  if(m)seen.add(m.id);
 }
 for(const m of state.materials||[]){
  if(seen.has(m.id)||m.catalogId||m.hubV237?.status==='excluded')continue;
  const variants=readyVariants(m);if(!variants.length)continue;
  const h=m.hubV237||{},assign=m.assignments||[];
  const scoped=assign.some(a=>a.classId===q.classId)||h.courseId===q.classId||
   (!h.courseId&&h.subject===(v202SubjectKey(course)==='mathematik'?'Mathematik':'Religion')&&Number(h.grade)===v202Grade(course));
  const unassigned=!assign.length&&!h.courseId&&!h.subject&&!h.grade;
  if(!scoped&&!unassigned)continue;
  for(const v of variants)out.push({id:'m:'+m.id+':'+v.id,materialId:m.id,variantId:v.id,fileName:v.fileName,label:v.fileName||m.title,names:[v.fileName,...(variants.length===1?[m.title]:[])].filter(Boolean),scope:scoped?'course':'unassigned'});
 }
 return out.sort((a,b)=>a.label.localeCompare(b.label,'de'));
}
function exact(h,options){
 const hits=options.filter(c=>c.scope==='course'&&c.names.some(n=>key(n)===key(h)));
 return hits.length===1?hits[0].id:'';
}
function entries(u){
 const out=new Map(),add=(r)=>{const k=key(r.title);if(k&&!out.has(k))out.set(k,r);};
 for(const r of u.pendingMaterialReferencesV184||[])if(['file','digital','source'].includes(r.kind||'file'))add({...r,kind:r.kind||'file',pending:true});
 const refs=new Set((u.referenceMaterialsV184||[]).map(r=>key(r.title)));
 for(const h of rawResourceLinesV14({planReference:{material:u.material||''}})){
  if(refs.has(key(h))||['reference','activity','ignore'].includes(inferredResourceTypeV14(h))||/^https?:/i.test(h))continue;
  add({title:h,kind:inferredResourceTypeV14(h)==='digital'?'digital':'file'});
 }
 for(const x of u.materialLinksV184||[])add({title:x.hintV3347||x.displayTitle||x.canonical,kind:x.kind||'file'});
 return [...out.values()];
}
function linkFor(u,h){return (u.materialLinksV184||[]).find(x=>[x.hintV3347,x.displayTitle,x.canonical].some(n=>n&&key(n)===key(h)));}
function linkReady(x){return !!x&&local(variant(x.materialId,x.variantId));}
function history(l){return !l||v182IsHeld(l)||v182IsCanceled(l)||l.status==='cancelled'||!!l.actualV270?.savedAt||!!l.executionV180?.type;}
function cardHas(l,h,x){
 if(!l)return linkReady(x);
 const b=resourceBundleV176(l,h);
 return !!b?.items?.some(i=>local(variant(i.materialId,i.variantId)))||!!(x&&resourceBundleV176(l,x.canonical)?.items?.some(i=>i.materialId===x.materialId&&i.variantId===x.variantId&&local(variant(i.materialId,i.variantId))));
}
function status(q,u,l){return entries(u).filter(r=>{
 if(l&&(v183HiddenHint(l,r.title)||l.resourceManualV183?.[resourceKeyV14(r.title)]?.cleared))return false;
 const x=linkFor(u,r.title);
 return !linkReady(x)||!cardHas(l,r.title,x);
 });}
function button(q,u,l){
 if(!q||!u||l&&history(l))return '';
 const n=status(q,u,l).length;
 if(!n)return '';
 return '<button type="button" class="secondary small" data-v3347-open="'+esc(encodeURIComponent(JSON.stringify([q.id,u.id,l?.id||''])))+'">Material verknüpfen · '+n+' offen</button>';
}
function rowsFor(t){
 const q=seq(t?.qid),u=q?.plan?.find(x=>x.id===t.uid),l=t?.lid?lesson(t.lid):null;
 if(!q||!u||t?.lid&&(!l||l.classId!==q.classId||l.planReference?.unitId!==u.id||history(l)))return null;
 return {q,u,l};
}
function page(){
 const ctx=rowsFor(target);
 if(!ctx)return '<div class="modal-backdrop" data-action="modal-close"><section class="modal">Stunde nicht mehr verfügbar.</section></div>';
 const {q,u,l}=ctx,opts=candidates(q),pending=status(q,u,l);
 return '<div class="modal-backdrop" data-action="modal-close"><section class="modal modal-wide" data-modal-stop><header class="modal-header"><div><span class="eyebrow">MATERIALHUB ↔ REIHENPLAN</span><h2>'+esc(u.title)+'</h2><p>Später hochgeladene Dateien hier verbindlich zuordnen.</p></div><button class="icon-button" data-action="modal-close">×</button></header><div class="modal-body"><p>Vorschläge werden erst mit deiner Bestätigung gespeichert. Buchseiten, ausgeblendete Materialien und vorhandene Kopierentscheidungen bleiben unverändert.</p>'+
 (pending.length?pending.map((r,i)=>{
 const prior=linkFor(u,r.title),suggest=exact(r.title,opts),ranked=opts.filter(c=>c.scope==='course').map(c=>({...c,score:Math.max(...c.names.map(n=>similarityV16(r.title,n)))})).sort((a,b)=>b.score-a.score||a.label.localeCompare(b.label));
 const ordered=[...ranked,...opts.filter(c=>c.scope==='unassigned')];
 const current=prior&&opts.find(c=>(c.id==='c:'+prior.catalogId&&c.fileName===variant(prior.materialId,prior.variantId)?.fileName)||(c.materialId===prior.materialId&&c.variantId===prior.variantId));const selected=current?.id||suggest||'';
 return '<section class="detail-section"><strong>'+esc(r.title)+'</strong><p class="microcopy">'+(linkReady(prior)?'Datei im Reihenplan vorhanden, noch nicht an dieser Karte verknüpft.':'Noch keine lokal verfügbare Datei verbindlich zugeordnet.')+'</p>'+
 '<label>Passende Datei<select data-v3347-file="'+i+'"><option value="">Bitte auswählen …</option>'+
 ordered.map(c=>'<option value="'+esc(c.id)+'" '+(selected===c.id?'selected':'')+'>'+esc((c.id===suggest?'Exakt · ':c.scope==='unassigned'?'Noch keinem Fach zugeordnet · ':'')+c.label)+'</option>').join('')+'</select></label>'+
 '<label>Verwendung <select data-v3347-mode="'+i+'">'+[['bw','Schwarz-Weiß kopieren'],['color','Farbig kopieren'],['none','Nur digital / keine Kopien']].map(([v,n])=>'<option value="'+v+'" '+(v===(r.printMode||prior?.printMode||(r.kind==='file'?'bw':'none'))?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
 '<button type="button" class="primary" data-v3347-apply="'+i+'" '+(!opts.length?'disabled':'')+'>Datei verknüpfen</button></section>';
 }).join(''):'<p>Alle aktiven Dateihinweise sind bereits verknüpft.</p>')+
 (!opts.length&&pending.length?'<p class="warnbox">Keine lokal verfügbaren Dateien für diesen Fachkurs gefunden. Bitte die Datei im Materialhub dem Fach und Jahrgang zuordnen.</p>':'')+
 '<div class="v200-actions"><button class="secondary" data-action="modal-close">Fertig</button></div></div></section></div>';
}
function attach(l,x,h,mode){
 if(history(l)||l.v180MovedFrom||v183HiddenHint(l,h)||l.resourceManualV183?.[resourceKeyV14(h)]?.cleared)return false;
 const m=mat(x.materialId),v=variant(x.materialId,x.variantId);if(!local(v)||!m)return false;
 const old=resourceBundleV176(l,h);
 const existing=(l.printPlan||[]).find(p=>p.materialId===m.id&&p.variantId===v.id);
 const override=l.resourceOverrides?.[resourceKeyV14(h)];
 const requestedType=mode==='none'?'digital':'print';
 // A new explicit link may correct an unlinked, misclassified hint.
 // Existing prepared packages and explicit non-file choices remain protected.
 if(!existing&&override&&override!==requestedType&&(old?.items?.length||!['digital','print'].includes(override)))return false;
 if(old?.items?.some(i=>i.materialId!==m.id||i.variantId!==v.id))return false; // Never replace a prepared package.
 if(old?.reusedV183||old?.deferred)return false;
 if(!rawResourceLinesV14(l).some(n=>resourceKeyV14(n)===resourceKeyV14(h))){
  l.customResourceHintsV176=l.customResourceHintsV176||[];l.customResourceHintsV176.push(h);
 }
 const b=resourceBundleV176(l,h,true);b.items=b.items||[];
 if(!b.items.some(i=>i.materialId===m.id&&i.variantId===v.id))b.items.push({id:uid('bundle'),materialId:m.id,variantId:v.id});
 b.complete=true;b._v183Manual=true;
 l.materials=l.materials||[];if(!l.materials.includes(m.id))l.materials.push(m.id);
 l.resourceManualV183=l.resourceManualV183||{};l.resourceManualV183[resourceKeyV14(h)]={materialId:m.id,variantId:v.id};
 l.printPlan=l.printPlan||[];
 if(!existing)setResourceTypeV14(l,h,requestedType);
 if(!existing&&mode!=='none'&&resourceTypeV14(l,h)==='print'&&isPrintVariantV176(v,m)){
  const p=ensurePlan(l,m.id,v.id);p.needed=true;p.mode=mode;p.count=x.copies==='class'?Number(cls(l.classId)?.students)||0:Number(x.copies)||0;p.alreadyPrinted=!!x.reuse;p._v184configured=true;
 }
 return true;
}
async function apply(index,selection,mode){
 if(busy)return;
 const ctx=rowsFor(target);if(!ctx)throw Error('Stunde nicht mehr verfügbar.');
 const {q,u,l}=ctx,r=status(q,u,l)[index],opt=candidates(q).find(c=>c.id===selection);
 if(!r||!opt||!['bw','color','none'].includes(mode))throw Error('Bitte eine passende verfügbare Datei auswählen.');
 const prior=linkFor(u,r.title);
 if(prior&&linkReady(prior)){
  const same=(opt.materialId===prior.materialId&&opt.variantId===prior.variantId)||(selection==='c:'+prior.catalogId&&opt.fileName===variant(prior.materialId,prior.variantId)?.fileName);
  if(!same)throw Error('Diese Datei ist bereits in der Reihe verknüpft. Bestehende Zuordnung bitte bewusst im Materialeditor ändern.');
 }
 const snapshot={sequences:structuredClone(state.sequences),lessons:structuredClone(state.lessons),materials:structuredClone(state.materials),catalog:structuredClone(state.materialCatalog||[])};
 const oldKeys=new Set(storedFileKeys);busy=true;
 try{
  const hit=await v184EnsureSelectedMaterial({selected:selection},q.classId,q.id,u.id);
  const m=hit?.material,v=selectedVariant(m,opt);
  if(!m||!v)throw Error('Die ausgewählte Datei „'+opt.label+'“ ist nicht eindeutig lokal verfügbar. Es wird keine andere Fassung ersatzweise verknüpft.');
  if(prior&&linkReady(prior)&&(prior.materialId!==m.id||prior.variantId!==v.id))throw Error('Die bereits verknüpfte Fassung stimmt nicht mit der ausgewählten Datei überein.');
  if(!confirmPrint(v,m,mode,message=>window.confirm(message)))throw Error('Druckfreigabe abgebrochen. Keine Änderung gespeichert.');
  const x={materialId:m.id,variantId:v.id,catalogId:m.catalogId||hit.catalogId||'',canonical:v.fileName||m.title,displayTitle:r.title,hintV3347:r.title,kind:mode==='none'?(r.kind||'file'):'file',printMode:mode,copies:r.copies??prior?.copies??'class',reuse:r.reuse??prior?.reuse??false};
  const links=u.materialLinksV184||[];
  u.materialLinksV184=links.filter(y=>y!==prior).concat(x);
  u.pendingMaterialReferencesV184=(u.pendingMaterialReferencesV184||[]).filter(y=>key(y.title)!==key(r.title));
  if(!rawResourceLinesV14({planReference:{material:u.material||''}}).some(h=>key(h)===key(r.title)))u.material=[u.material,r.title].filter(Boolean).join('\n');
  let linked=0,skipped=0;
  for(const card of state.lessons||[]){
   if(card.classId!==q.classId||card.sequenceId!==q.id||card.planReference?.unitId!==u.id||history(card))continue;
   if(card!==l&&(concretePlanReadyV12(card)||card.teacherChoiceV3331?.chosenAt||card.manualPlanReadyV177||card.presentationReady)){skipped++;continue;}
   if(attach(card,x,r.title,mode))linked++;else skipped++;
  }
  await saveState();render();
  if(skipped)alert('In der Reihe gespeichert. '+linked+' offene Stundenkarte(n) ergänzt. '+skipped+' geschützte oder abweichende Karte(n) nicht verändert – bei Bedarf einzeln im Materialeditor prüfen.');
 }catch(e){
  state.sequences=snapshot.sequences;state.lessons=snapshot.lessons;state.materials=snapshot.materials;state.materialCatalog=snapshot.catalog;
  // Only remove the newly created material copy, never the catalog original.
  for(const k of [...storedFileKeys])if(!oldKeys.has(k)&&k.startsWith('material-')){await fileStoreDelete(k).catch(()=>{});storedFileKeys.delete(k);}
  await saveState().catch(()=>{});throw e;
 }finally{busy=false;}
}
function context(l){const q=seq(l?.sequenceId),u=q?.plan?.find(x=>x.id===l?.planReference?.unitId);return {q,u};}
const oldSeq=sequencePanel;
sequencePanel=function(q){
 const html=oldSeq(q);if(!q)return html;
 const rows=(q.plan||[]).filter(u=>status(q,u,null).length).map(u=>'<p>'+esc(u.plannedDate||'Ohne Datum')+' · '+esc(u.title)+' '+button(q,u,null)+'</p>');
 return rows.length?html+'<section class="detail-section"><h3>Material aus dem Materialhub nachträglich verknüpfen</h3>'+rows.join('')+'</section>':html;
};
const oldCard=lessonMaterialCardV14;
lessonMaterialCardV14=function(l){const h=oldCard(l),{q,u}=context(l),b=button(q,u,l);return b?h.replace('<div class="lesson-material-body-v176">','<div class="lesson-material-body-v176">'+b):h;};
const oldRow=coursePrepRowV14;
coursePrepRowV14=function(l){const h=oldRow(l),{q,u}=context(l),b=button(q,u,l);return b?h.replace('</article>',b+'</article>'):h;};
const oldWizard=wizardPlanStepV14;
wizardPlanStepV14=function(l){const h=oldWizard(l),{q,u}=context(l),b=button(q,u,l);return b?h.replace('<h3>Material in dieser Stunde</h3>','<h3>Material in dieser Stunde</h3>'+b):h;};
const oldModal=modalHtml;modalHtml=function(){return modal?.type==='materialLinkV3347'?page():oldModal();};
const oldWire=wire;wire=function(){oldWire();
 for(const el of document.querySelectorAll('[data-v3347-open]'))el.addEventListener('click',()=>{const [qid,uid,lid]=JSON.parse(decodeURIComponent(el.dataset.v3347Open));target={qid,uid,lid};modal={type:'materialLinkV3347'};render();});
 for(const el of document.querySelectorAll('[data-v3347-apply]'))el.addEventListener('click',async()=>{const i=Number(el.dataset.v3347Apply),sel=document.querySelector('[data-v3347-file="'+i+'"]')?.value,mode=document.querySelector('[data-v3347-mode="'+i+'"]')?.value;el.disabled=true;try{await apply(i,sel,mode);}catch(e){alert('Nicht gespeichert: '+(e.message||e));}finally{el.disabled=false;}});
};
const oldRender=render;render=function(){oldRender();const b=document.querySelector('.brand small');if(b)b.textContent=state.settings.schoolYear+' · V0.33.47';};
window.SchulcockpitLateMaterialV3347={entries,exact,status,attach,selectedVariant,confirmPrint,candidates};
render();
})();
