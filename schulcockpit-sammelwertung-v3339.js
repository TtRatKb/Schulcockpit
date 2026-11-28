/* V0.33.39: local, explicit aggregation of unscored identical-competency tasks. */
(function(){
'use strict';
const C=window.SchulcockpitAggregateV3339Core;
let busy=false;
async function change({columns=[],mapping={},parts={},rules={},batchId='',linked=null,replacements=null,restoreId=''}={}){
 if(busy)return;
 const a=v200Assessment(v200Eval?.assessmentId),p=v200Eval?.privateData,an=a?.evaluationV200?.analysis;
 if(!a||!p||!an?.items?.length)throw Error('Reguläres Aufgabenraster fehlt.');
 if(a.itemDraftV334||a.itemDraftV216)throw Error('Bitte zuerst den Aufgabenplan vollständig speichern.');
 if(Object.keys(a.lebEvidenceLinksV3335||{}).length)throw Error('Diese Klausur wurde bereits mit LEB-Nachweisen verknüpft. Das Raster bleibt geschützt.');
 const batch=batchId?(p.makeupBatchesV300||[]).find(b=>b.id===batchId):null;
 if(batchId&&(!batch||batch.importedAt||(batch.variantV300||'standard')!=='standard'))
  throw Error('Gesamtwertung ist nur für die noch nicht importierte reguläre Prüfungsfassung möglich.');
 const plan=restoreId?C.restore(an.items,restoreId,p):C.prepare(an.items,columns,mapping,p);
 const desc=restoreId?'Ursprüngliche Teilaufgaben wiederherstellen? Es werden keine Punkte verändert.':
  'Als gemeinsame Aufgabe werten?\n\n'+plan.groups.map(g=>g.column.label+' · '+g.column.max+' P.\n'+g.item.groupedOriginalItemsV3339.map(i=>i.label||i.id).join(', ')).join('\n\n')+
  '\n\nDie Teilaufgaben haben dieselbe Prüfkompetenz und dieselbe Wertungsart. Nur die Gesamtpunktzahl wird bewertet; keine fiktiven Einzelpunkte. Originale Teilaufgaben bleiben gespeichert. Vor Punkteübernahme kannst du die Zusammenfassung rückgängig machen.';
 if(!confirm(desc))return;
 const oldItems=an.items,review=a.competencySelectionV204?.teacherReviewedV205,next=structuredClone(p);
 const clean=(m,assign=false)=>C.cleanMapping(m,plan.groups,assign);
 if(next.classtime){
  const ct=next.classtime;
  ct.mapping=clean(ct.mapping);
  ct.regradeV336=clean(ct.regradeV336);
  ct.regradeDraftV336=clean(ct.regradeDraftV336);
  ct.groupPartsV3338=clean(ct.groupPartsV3338);
  const old=ct.mapDraftV218||{};
  ct.mapDraftV218={...old,mapping:clean(batchId?old.mapping||ct.mapping:mapping,!batchId&&!restoreId),rules:batchId?old.rules||ct.rulesV210||{}:rules,groupPartsV3338:clean(batchId?old.groupPartsV3338:parts)};
  ct.reviewedV210=false;
 }
 for(const b of next.makeupBatchesV300||[]){
  if(b.importedAt||(b.variantV300||'standard')!=='standard')continue;
  const current=b.id===batchId;
  b.mappingV300=clean(current?mapping:b.mappingV300,current&&!restoreId);
  b.groupPartsV3338=clean(current?parts:b.groupPartsV3338);
  if(current&&linked)b.linksV300=linked;
  if(current&&replacements)b.replacementsV300=replacements;
 }
 busy=true;let privateWritten=false;
 try{
  await v200PrivatePut(next);privateWritten=true;
  an.items=plan.items;if(a.competencySelectionV204)a.competencySelectionV204.teacherReviewedV205=false;
  await saveState();
  if(v200Eval?.assessmentId===a.id){v200Eval.privateData=next;render();}
 }catch(e){
  an.items=oldItems;if(a.competencySelectionV204)a.competencySelectionV204.teacherReviewedV205=review;
  if(privateWritten){try{await v200PrivatePut(p);await saveState();}catch{throw Error('Speicherfehler beim Zurücksetzen. Bitte gesicherten Stand prüfen, keine weiteren Änderungen.');}}
  throw e;
 }finally{busy=false;}
}
window.SchulcockpitAggregateV3339={change};
const previous=render;render=function(){previous();const brand=document.querySelector('.brand small');if(brand)brand.textContent=state.settings.schoolYear+' · V0.33.39';};render();
})();
