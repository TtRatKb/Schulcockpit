/* V0.33.60 – future planning remains editable; preserve history and prepared revisions. */
const SC_COURSE_DELTA_V3348=(function(){
'use strict';
const copy=x=>JSON.parse(JSON.stringify(x)),key=s=>s.date+'|'+Number(s.slot),
 text=(v,max)=>{if(typeof v!=='string'||v.length>max)throw Error('Ungültiges Textfeld im Änderungsblock.');return v.trim();};
const fields={title:500,content:12000,objective:4000,material:5000,notes:3000,homework:3000};
function history(l){return l.status==='done'||l.status==='cancelled'||!!l.executionV180?.type||!!l.actualV270?.savedAt||!!l.heldAtV182||!!l.reflectionV182?.completedAt;}
function needsReview(l){const r=l.courseDeltaReviewV3360;return !!r&&String(l.aiImportAt||'')===r.aiImportAt&&String(l.manualPlanAtV177||'')===r.manualPlanAt;}
function prepared(l){return !!(!needsReview(l)&&(l.aiImportAt||l.manualPlanReadyV177||(l.phasePlan?.length&&l.slides?.length)||l.presentationReady));}
function hasMaterial(l){return !!(l.materials?.length||l.printPlan?.length||l.customResourceHintsV176?.length||Object.keys(l.resourceBundlesV176||{}).length);}
function hasWork(l){return !!(history(l)||prepared(l)||l.courseDeltaReviewV3360||l.source==='manual'||l.manualPinnedV272||l.teacherChoiceV3331?.chosenAt||l.v180MovedFrom||l.presentationBlobKeyV180||l.notes||l.reflectionV182?.note||l.carryoverV275||hasMaterial(l)||['phasePlan','slides','prepTasks','plannedSteps','completedSteps'].some(k=>l[k]?.length));}
function protectedUnit(u,ls,today){return !!(u.plannedDate&&u.plannedDate<today||ls.some(l=>history(l)||l.date&&l.date<today));}
function token(i){return SC_DELTA_V3337.hash([i.courseId,i.schoolYear,i.today,i.sequences,i.lessons,i.slots,i.catalog,i.evidence]);}
function preview(raw,i){
 const x=SC_DELTA_V3337.block(raw,'SCHULCOCKPIT_COURSE_PLAN_DELTA');
 if(x.schema!=='schulcockpit.course-plan-delta.v1'||x.courseId!==i.courseId||x.schoolYear!==i.schoolYear||x.baseToken!==token(i))throw Error('Antwort gehört zu einem anderen Kurs, Schuljahr oder älteren Planungsstand. Bitte aktuellen Prompt kopieren.');
 if(!Array.isArray(x.operations)||!x.operations.length||x.operations.length>60)throw Error('Bitte 1–60 konkrete Änderungsoperationen angeben.');
 const seqs=copy(i.sequences),cards=copy(i.lessons),qmap=new Map(seqs.map(q=>[q.id,q])),units=new Map(),old=new Map(),occupied=new Map(),blocked=new Set(),changes=new Set(),edited=new Set(),removed=new Set(),created=new Set(),touched=new Set(),reason=new Map(),unavailable=new Set(),notices=new Map();
 const slots=i.slots.filter(s=>s.date>=i.today).slice().sort((a,b)=>a.date.localeCompare(b.date)||a.slot-b.slot),slotmap=new Map(slots.map((s,j)=>[key(s),j]));
 if(slots.length!==slotmap.size)throw Error('Doppelte Fachtermine im Stundenplan.');
 const linked=id=>cards.filter(l=>l.planReference?.unitId===id);
 const evidence=id=>i.evidence.some(e=>e.unitId===id||linked(id).some(l=>l.id===e.lessonId));
 for(const q of seqs)for(const u of q.plan||[]){
  if(!u.id||units.has(u.id))throw Error('Fehlende oder doppelte Soll-Stunden-ID.');
  units.set(u.id,{q,u});old.set(u.id,{date:u.plannedDate||'',slot:Number(u.plannedSlotV272)||0,title:u.title||'',qid:q.id});
 }
 for(const l of cards){
  const j=slotmap.get(key(l));if(j===undefined)continue;
  if(history(l)||(!units.has(l.planReference?.unitId)&&hasWork(l)))blocked.add(j);
 }
 for(const {q,u} of units.values()){
  if(u.skippedThisYearV201||!u.plannedDate||u.plannedDate<i.today)continue;
  let candidates=slots.map((s,j)=>({s,j})).filter(x=>x.s.date===u.plannedDate);
  const own=linked(u.id).filter(l=>l.date===u.plannedDate);
  const exactSlot=Number(u.plannedSlotV272)|| (own.length===1?Number(own[0].slot):0);
  if(exactSlot)candidates=candidates.filter(x=>Number(x.s.slot)===exactSlot);
  if(!candidates.length){unavailable.add(u.id);continue;}
  if(candidates.length!==1)throw Error('Termin nicht eindeutig: '+u.title+' · '+u.plannedDate+'. Bitte zuerst die bestehende Zuordnung prüfen.');
  const j=candidates[0].j;if(occupied.has(j))throw Error('Doppelte Soll-Belegung: '+u.plannedDate+'.');
  occupied.set(j,u.id);
  if(protectedUnit(u,linked(u.id),i.today))blocked.add(j);
 }
 const allowed=new Set(i.catalog.map(c=>c.id));
 function patch(u,c,insert=false){
  if(!c||typeof c!=='object'||Array.isArray(c))throw Error('Stundeninhalt fehlt.');
  for(const k of Object.keys(c))if(!Object.hasOwn(fields,k)&&k!=='competencyIds')throw Error('Unbekanntes Änderungsfeld: '+k);
  for(const [k,max] of Object.entries(fields))if(Object.hasOwn(c,k))u[k]=text(c[k],max);
  if(Object.hasOwn(c,'competencyIds')){
   if(!Array.isArray(c.competencyIds)||c.competencyIds.some(id=>!allowed.has(id)))throw Error('Unbekannte oder fachfremde Kompetenz-ID.');
   u.competencyIdsV202=[...new Set(c.competencyIds)];
  }
  if(!u.title)throw Error('Stundenthema fehlt.');
  if(insert&&(!u.content||!u.objective))throw Error('Neue Stunden brauchen Inhalt und Ziel.');
 }
 function editable(op){
  const hit=units.get(op.unitId);
  if(!hit||hit.q.id!==op.sequenceId||hit.u.skippedThisYearV201)throw Error('Zielstunde nicht eindeutig aktiv.');
  if(protectedUnit(hit.u,linked(hit.u.id),i.today))throw Error('Vergangene oder gehaltene Stunden sind geschützt: '+hit.u.title);
  if(unavailable.has(hit.u.id))throw Error('Der Termin ist kein regulärer freier Fachtermin (z. B. Klassenarbeit oder Schulveranstaltung): '+hit.u.title);
  return hit;
 }
 const seen=new Set(),insertions=[];
 let serial=0;
 function allocate(q,changeset,base=null){
  let id;do{id='unit-delta-'+token(i)+'-'+(++serial);}while(units.has(id));
  const u={id,title:'',hours:base?.hours||'1',plannedDate:'',content:'',objective:'',material:'',notes:'',homework:'',competencyIdsV202:[]};
  if(base){for(const k of Object.keys(fields))u[k]=base[k]||'';u.competencyIdsV202=copy(base.competencyIdsV202||[]);}
  patch(u,changeset,!base);q.plan=q.plan||[];q.plan.push(u);units.set(id,{q,u});created.add(id);changes.add(id);touched.add(q.id);return u;
 }
 function position(id){return [...occupied].find(([,v])=>v===id)?.[0];}
 function park(q,u,why){
  u.parkedFromV275={date:u.plannedDate||'',slot:u.plannedSlotV272||0,reason:why};
  u.skippedThisYearV201=true;u.plannedDate='';delete u.plannedSlotV272;
  const j=position(u.id);if(j!==undefined)occupied.delete(j);
  removed.add(u.id);changes.add(u.id);touched.add(q.id);reason.set(u.id,why);
  const notes=[];
  if(linked(u.id).some(hasWork))notes.push('Dateien, Vorbereitung und Kopierentscheidungen bleiben auf der geparkten Stundenkarte erhalten.');
  if(evidence(u.id))notes.push('Verknüpfte Nachweise bleiben bei der geparkten ursprünglichen Stunde erhalten.');
  if(notes.length)notices.set(u.id,notes.join(' '));
 }
 function place(q,u,j,why){
  const prev=position(u.id);if(prev!==undefined)occupied.delete(prev);
  if(occupied.has(j)||blocked.has(j))throw Error('Zieltermin ist nicht frei: '+slots[j]?.date);
  occupied.set(j,u.id);u.plannedDate=slots[j].date;u.plannedSlotV272=slots[j].slot;delete u.overflowV280;
  changes.add(u.id);touched.add(q.id);reason.set(u.id,why);
 }
 function replaceUnit(q,u,op,base){
  const j=position(u.id),original=copy(u);
  if(j!==undefined&&blocked.has(j))throw Error('Geschützter Fachtermin: '+u.title);
  park(q,u,'Alte Fassung parken');
  const next=allocate(q,op.changes,base?original:null);
  next.replacesUnitV3360=u.id;u.replacedByUnitV3360=next.id;
  reason.set(next.id,'Neue Fassung (Ersatz)');
  if(j!==undefined)place(q,next,j,'Neue Fassung (Ersatz)');
  notices.set(next.id,'Bisherige Vorbereitung, Dateien und Kopieraufträge bleiben in der alten Fassung. Neue Fassung separat vorbereiten.');
 }
 for(const op of x.operations){
  if(!op||typeof op!=='object')throw Error('Ungültige Operation.');
  if(op.op==='insert'){
   const q=qmap.get(op.sequenceId),j=slotmap.get(key({date:op.date,slot:op.slot}));
   if(!q||j===undefined||blocked.has(j))throw Error('Einschub braucht eine vorhandene Reihe und einen freien regulären Fachtermin: '+op.date);
   if(insertions.some(a=>a.j===j))throw Error('Zwei neue Stunden am selben Fachtermin.');
   insertions.push({op,q,j});continue;
  }
  if(!['update','remove','move','swap','replace'].includes(op.op)||seen.has(op.unitId))throw Error('Unbekannte oder doppelte Änderungsoperation.');
  seen.add(op.unitId);const {q,u}=editable(op);
  if(op.op==='update'){
   if(!Object.keys(op.changes||{}).length)throw Error('Leere Änderung.');
   const prior=copy(u),next=copy(u);patch(next,op.changes);
   const materialChanged=String(next.material||'')!==String(prior.material||'');
   if(materialChanged&&(u.materialLinksV184?.length||u.pendingMaterialReferencesV184?.length||u.referenceMaterialsV184?.length||linked(u.id).some(hasMaterial))){
    replaceUnit(q,u,op,true);continue;
   }
   patch(u,op.changes);u.previousPlanV3348=[...(u.previousPlanV3348||[]),{title:prior.title,content:prior.content,objective:prior.objective,material:prior.material,notes:prior.notes,homework:prior.homework,competencyIdsV202:prior.competencyIdsV202}];
   edited.add(u.id);reason.set(u.id,'Inhalt ändern');
   const substantive=['title','content','objective','material','competencyIdsV202'].some(k=>JSON.stringify(prior[k]??'')!==JSON.stringify(u[k]??''));
   const work=linked(u.id);
   if(substantive&&work.some(l=>prepared(l)||l.presentationBlobKeyV180||l.courseDeltaReviewV3360)){
    for(const l of work){
     if(!prepared(l)&&!l.presentationBlobKeyV180&&!l.courseDeltaReviewV3360)continue;
     l.courseDeltaReviewV3360={previousTitle:l.title||prior.title,aiImportAt:String(l.aiImportAt||''),manualPlanAt:String(l.manualPlanAtV177||'')};
     l.manualPlanReadyV177=false;l.presentationReady=false;l.status='open';
    }
    notices.set(u.id,'Vorhandene Detailplanung und PPT-Datei bleiben erhalten, müssen für den geänderten Inhalt aber erneut bestätigt werden.');
   }
   if(evidence(u.id))notices.set(u.id,[notices.get(u.id),'Verknüpfte Nachweise bleiben unverändert; ihre inhaltliche Passung prüfen.'].filter(Boolean).join(' '));
  }else if(op.op==='remove'){
   park(q,u,'Aus aktiver Planung nehmen');
  }else if(op.op==='replace'){
   replaceUnit(q,u,op,false);continue;
  }else{
   const j=slotmap.get(key({date:op.date,slot:op.slot})),from=position(u.id);
   if(j===undefined||blocked.has(j)||from!==undefined&&blocked.has(from))throw Error('Bitte einen ungeschützten regulären Fachtermin wählen: '+op.date);
   if(j===from)throw Error('Die Stunde liegt bereits am gewählten Termin.');
   const other=occupied.get(j);
   if(op.op==='move'){
    if(other)throw Error('Zieltermin ist belegt. Bitte swap (Tausch) oder einen freien Termin verwenden.');
    place(q,u,j,'Stunde verschieben');
   }else{
    if(from===undefined||!other)throw Error('Tauschen benötigt zwei belegte zukünftige Fachtermine.');
    const hit=units.get(other);editable({sequenceId:hit.q.id,unitId:other});
    if(seen.has(other))throw Error('Die Tauschstunde wurde bereits ausdrücklich geändert.');
    seen.add(other);occupied.delete(from);occupied.delete(j);
    place(q,u,j,'Stunde tauschen');place(hit.q,hit.u,from,'Stunde tauschen');
   }
  }
  changes.add(u.id);touched.add(q.id);
 }
 for(const insertion of insertions.sort((a,b)=>a.j-b.j)){
  const {op,q,j}=insertion;
  const u=allocate(q,op.changes),id=u.id;insertion.id=id;reason.set(id,'Neue Stunde einschieben');
  // Displace along real course slots only until a gap is reached. Skip locked
  // slots. Existing unrelated gaps, past hours and undated drafts stay intact.
  let carry=id;
  for(let k=j;k<slots.length&&carry;k++){
   if(blocked.has(k))continue;
   const displaced=occupied.get(k);occupied.set(k,carry);
   const row=units.get(carry);row.u.plannedDate=slots[k].date;row.u.plannedSlotV272=slots[k].slot;delete row.u.overflowV280;
   changes.add(carry);touched.add(row.q.id);
   if(!created.has(carry))reason.set(carry,'Nach hinten verschieben');
   carry=displaced;
  }
  if(carry){
   const row=units.get(carry);row.u.overflowV280={fromDate:old.get(carry)?.date||row.u.plannedDate||'',reason:'Kursweiter Einschub'};row.u.plannedDate='';delete row.u.plannedSlotV272;
   changes.add(carry);touched.add(row.q.id);reason.set(carry,'Überhang · ohne Termin');
  }
 }
 // New insertions are chronological; an earlier insertion never moves a
 // later requested new unit away from its explicitly chosen target.
 for(const {j,id} of insertions)if(occupied.get(j)!==id)throw Error('Einschübe kollidieren miteinander.');
 const changesList=[];
 for(const id of changes){
  const {q,u}=units.get(id),before=old.get(id),dest=u.plannedDate?slots.find(s=>s.date===u.plannedDate&&Number(s.slot)===Number(u.plannedSlotV272)):null;
  if(!dest&&u.plannedDate&&!created.has(id)&&!removed.has(id)){
   // Undated edits need no card; dated legacy edits use their confirmed slot.
   const index=[...occupied].find(([,v])=>v===id)?.[0];if(index!==undefined)u.plannedSlotV272=slots[index].slot;
  }
  const s=u.plannedDate?slots.find(s=>s.date===u.plannedDate&&Number(s.slot)===Number(u.plannedSlotV272)):null;
  const existing=linked(id);
  if(existing.some(l=>history(l)||l.date&&l.date<i.today))throw Error('Geschützte Stundenkarte würde geändert: '+u.title);
  if(existing.filter(l=>!!l.date).length>1)throw Error('Mehrere aktive Stundenkarten für '+u.title+'. Bitte zuerst abgleichen.');
  for(const l of existing){
   if(!l.date&&existing.some(x=>x.date))continue;
   if(existing.length>1&&!existing.some(x=>x.date))throw Error('Mehrere undatierte Entwürfe für '+u.title+'. Bitte einzeln zuordnen.');
   if(!s){
    if(l.date){l.scheduleParkedV275={...(l.scheduleParkedV275||{}),previousDate:l.date,previousSlot:l.slot,reason:reason.get(id)};l.date='';if(l.planReference)l.planReference.plannedDate='';}
   }else{
    if(l.date!==s.date&&l.presentationReady&&l.presentationSourceV177==='generated'){l.presentationReady=false;l.pptNeedsDateRefreshV311={oldDate:l.date,changedAt:i.today+'T12:00:00'};}
    l.date=s.date;l.slot=s.slot;l.period=s.period||'';l.timetableId=s.timetableId||'';l.sequenceId=q.id;l.unit=q.title;
    if(edited.has(id)){l.title=u.title;l.objective=u.objective||'';}
    l.planReference=edited.has(id)?{...l.planReference,unitId:id,title:u.title,plannedDate:s.date,content:u.content||'',objective:u.objective||'',material:u.material||'',notes:u.notes||'',autoMatched:false}:{...l.planReference,plannedDate:s.date};
    delete l.scheduleParkedV275;
   }
  }
  if(s&&!existing.length){
   let lid='lesson-'+id;while(cards.some(l=>l.id===lid))lid+='-new';
   cards.push({id:lid,classId:i.courseId,kind:'course',source:'timetable',date:s.date,slot:s.slot,period:s.period||'',timetableId:s.timetableId||'',status:'open',title:u.title,objective:u.objective||'',sequenceId:q.id,unit:q.title,planReference:{unitId:id,title:u.title,plannedDate:s.date,content:u.content||'',objective:u.objective||'',material:u.material||'',notes:u.notes||'',autoMatched:false},plannedSteps:[],completedSteps:[],phasePlan:[],slides:[],prepTasks:[],materials:[],printPlan:[]});
  }
  changesList.push({id,sequence:q.title,title:u.title,oldTitle:before?.title||'',from:before?.date||'',fromSlot:before?.slot||0,to:u.plannedDate||'',slot:u.plannedSlotV272||0,action:reason.get(id),edited:edited.has(id),notice:notices.get(id)||''});
 }
 // Only resolve collisions at the modified destinations. Blank legacy cards
 // are parked intact, never removed; unrelated/manual cards block the import.
 const affected=new Set(changesList.filter(r=>r.to).map(r=>key({date:r.to,slot:r.slot})));
 for(const k of affected){
  const here=cards.filter(l=>l.date&&key(l)===k),canonical=here.filter(l=>changes.has(l.planReference?.unitId));
  if(canonical.length!==1)throw Error('Stundenkarten nicht eindeutig am '+k);
  for(const l of here)if(l!==canonical[0]){
   if(hasWork(l)||units.has(l.planReference?.unitId))throw Error('Andere nicht eindeutig zugeordnete Stundenkarte am '+k+'. Bitte diese Karte zuerst mit ihrem Soll-Thema verbinden.');
   l.scheduleParkedV275={...(l.scheduleParkedV275||{}),previousDate:l.date,previousSlot:l.slot,reason:'Durch kursweiten Einschub ersetzt'};l.date='';if(l.planReference)l.planReference.plannedDate='';
  }
 }
 for(const q of seqs)if(touched.has(q.id)){
  const active=(q.plan||[]).filter(u=>!u.skippedThisYearV201&&u.plannedDate).sort((a,b)=>a.plannedDate.localeCompare(b.plannedDate)||Number(a.plannedSlotV272||0)-Number(b.plannedSlotV272||0));
  let j=0;q.plan=q.plan.map(u=>!u.skippedThisYearV201&&u.plannedDate?active[j++]:u);
  if(active.length){q.startDate=active[0].plannedDate;q.endDate=active[active.length-1].plannedDate;}
 }
 return {sequences:seqs,lessons:cards,changes:changesList.sort((a,b)=>(a.to||a.from||'9999').localeCompare(b.to||b.from||'9999')||a.slot-b.slot),baseToken:token(i)};
}
return {token,preview,history,prepared,hasWork,protectedUnit,needsReview};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SC_COURSE_DELTA_V3348;
