/* V0.33.60 – future course planning, explicit replacements, review and restart-safe local drafts. */
(function(){
'use strict';
const C=SC_COURSE_DELTA_V3348;let flow=null,busy=false,draftTimer=null,
 draftQueue=Promise.resolve(),restoreTicket=0;
const DRAFT_PREFIX='__sc_course_delta_v3352__:';
const safe=x=>esc(String(x??''));
const draftKey=(cid,year)=>DRAFT_PREFIX+cid+'|'+v190NormYear(year);
function draftWarning(err){
 console.warn('Kursdelta-Entwurf nicht gespeichert:',err);
 if(!flow)return;
 flow.error='Der aktuelle Entwurf konnte nicht lokal gespeichert werden. Bitte den Importtext vor dem Schließen separat sichern.';
 render();
}
function draftSnapshot(){return flow?{schema:'schulcockpit.course-delta.draft.v1',
 savedAt:new Date().toISOString(),cid:flow.cid,year:flow.year,raw:String(flow.raw||''),
 originalToken:flow.originalToken||''}:null;}
function persistDraft(value=draftSnapshot()){
 if(!value)return draftQueue;
 draftQueue=draftQueue.catch(()=>{}).then(async()=>{
  const raw=JSON.stringify(value);
  if(raw.length>2*1024*1024)throw Error('Kursdelta-Entwurf überschreitet 2 MB.');
  await fileStorePut(draftKey(value.cid,value.year),new File([raw],
   'Kursdelta-Entwurf.json',{type:'application/json'}));
 }).catch(draftWarning);
 return draftQueue;
}
function scheduleDraft(){
 if(draftTimer)clearTimeout(draftTimer);
 const value=draftSnapshot();
 draftTimer=setTimeout(()=>{draftTimer=null;void persistDraft(value);},250);
}
async function restoreDraft(ticket){
 try{
  await draftQueue.catch(()=>{});
  if(!flow||ticket!==restoreTicket)return;
  const rec=await fileStoreGet(draftKey(flow.cid,flow.year));
  if(!rec?.blob||!flow||ticket!==restoreTicket)return;
  const data=JSON.parse(await rec.blob.text());
  if(data.schema!=='schulcockpit.course-delta.draft.v1'||data.cid!==flow.cid||
    v190NormYear(data.year)!==flow.year||typeof data.raw!=='string')return;
  flow.raw=data.raw;flow.preview=null;flow.checkedPayload=null;
  const changed=data.originalToken!==C.token(current());
  flow.notice=changed?
   'Entwurf wiederhergestellt. Der Kursplan hat sich seitdem geändert; bitte den Importblock anhand des neuen Prompts prüfen und erneut validieren.':
   'Lokalen Entwurf vom '+new Date(data.savedAt).toLocaleString('de-DE')+' fortgesetzt.';
  render();
 }catch(e){console.warn('Kursdelta-Entwurf konnte nicht gelesen werden:',e);}
}
function input(cid,year){
 const c=cls(cid),y=v190NormYear(year),sequences=v190PlanningSequences(cid,y),unitIds=new Set(sequences.flatMap(q=>(q.plan||[]).map(u=>u.id)));
 return {courseId:cid,schoolYear:y,today:iso(new Date()),sequences,
  lessons:(state.lessons||[]).filter(l=>l.classId===cid&&(l.date&&v190YearFromDate(l.date)===y||unitIds.has(l.planReference?.unitId))),
  slots:v190CourseSlots(cid,y),catalog:c?v204AllCourseCurriculum(c):[],
  evidence:(state.competencyEvidenceV3333||[]).filter(e=>e.classId===cid&&(!e.schoolYear||v190NormYear(e.schoolYear)===y))};
}
function current(){return flow&&input(flow.cid,flow.year);}
function prompt(i){
 const c=cls(i.courseId);
 const unitIds=new Set(i.sequences.flatMap(q=>(q.plan||[]).map(u=>u.id)));
 const blockedSlots=i.lessons.filter(l=>C.history(l)||(!unitIds.has(l.planReference?.unitId)&&C.hasWork(l))).map(l=>l.date+'|'+Number(l.slot));
 const ctx={course:[c?.subject,c?.name].filter(Boolean).join(' '),courseId:i.courseId,schoolYear:i.schoolYear,today:i.today,
  slots:i.slots.filter(s=>s.date>=i.today&&!blockedSlots.includes(s.date+'|'+Number(s.slot))).map(s=>({date:s.date,slot:s.slot,period:s.period||''})),
  sequences:i.sequences.map(q=>({sequenceId:q.id,title:q.title,units:(q.plan||[]).filter(u=>!u.skippedThisYearV201).map(u=>{
   const ls=i.lessons.filter(l=>l.planReference?.unitId===u.id),locked=C.protectedUnit(u,ls,i.today)||!!u.plannedDate&&!i.slots.some(s=>s.date===u.plannedDate&&(!u.plannedSlotV272||Number(s.slot)===Number(u.plannedSlotV272)));
   return {unitId:u.id,date:u.plannedDate||'',slot:u.plannedSlotV272||null,title:u.title,content:u.content||'',objective:u.objective||'',material:u.material||'',competencyIds:u.competencyIdsV202||[],protected:locked,prepared:ls.some(C.prepared),linkedMaterial:!!(u.materialLinksV184?.length||ls.some(l=>l.materials?.length||l.printPlan?.length)),linkedEvidence:i.evidence.some(e=>e.unitId===u.id||ls.some(l=>l.id===e.lessonId))};
  })})),
  competencies:i.catalog.map(c=>({id:c.id,text:c.text,category:c.category||'',topic:c.topicTitle||''}))};
 return '# Schulcockpit – Reihenstunden eines Fachkurses reihenübergreifend ändern\n\n'+
 'Du erhältst den aktuellen Sollplan für EINEN Fachkurs mit allen Reihen, regulären Fachterminen und verbindlichen Kompetenz-IDs. Warte auf meine konkreten Änderungswünsche. Plane nicht ungefragt das ganze Schuljahr neu. Antworte nach meinem Auftrag mit einer kurzen Erläuterung und genau einem Änderungsblock.\n\n'+
 'Zulässige Operationen (kombinierbar, über verschiedene Reihen hinweg):\n'+
 '- insert: Neue Stunde an exakt einem angegebenen Fachtermin (date und slot aus slots) in einer vorhandenen Reihe (sequenceId) anlegen. Der Import schiebt dort belegte offene Stunden über Reihengrenzen hinweg nach hinten bis zur nächsten freien Lücke; keine zusätzlichen move-Operationen nötig. Wenn das Schuljahr voll ist, bleiben überschüssige alte Stunden ohne Termin aktiv.\n'+
 '- update: Inhalt einer bestehenden zukünftigen, nicht geschützten Stunde anhand sequenceId und unitId ändern, auch wenn sie vorbereitet ist. Nur tatsächlich zu ändernde Felder angeben; nicht genannte Soll-Felder bleiben erhalten. Termin bleibt bestehen. Bereits vorhandene Detailplanung wird zur erneuten Prüfung markiert. Geänderte Materiallisten mit vorhandenen Verknüpfungen werden als neue Fassung geplant, die alte bleibt geparkt.\n'+
 '- move: Eine bestehende zukünftige Stunde anhand sequenceId und unitId auf einen freien Fachtermin (date, slot) verschieben. Dateien, Kopierentscheidungen und Nachweise bleiben bei der Stunde.\n'+
 '- swap: Zwei belegte zukünftige Fachtermine tauschen. sequenceId/unitId der Ausgangsstunde und date/slot des Zieltermins angeben. Das andere Soll-Thema wird automatisch an den bisherigen Termin verschoben. Nicht zusätzlich eine zweite Tauschoperation angeben.\n'+
 '- replace: Bestehende zukünftige Stunde anhand sequenceId und unitId durch eine neue Stunde am selben Termin ersetzen. changes mit vollständigem neuen Thema, Inhalt und Ziel angeben. Alte Fassung inklusive Vorbereitung bleibt ohne Termin archiviert.\n'+
 '- remove: Eine ausdrücklich nicht mehr benötigte zukünftige Stunde anhand sequenceId und unitId aus der aktiven Planung nehmen (archiviert, nicht endgültig gelöscht), auch wenn sie vorbereitet ist. Kein automatisches Nachrücken.\n'+
 'Verwende insert, wenn bisherige Themen später behandelt werden sollen, swap bei Tausch, move für einen freien Termin, replace für ein anderes Thema und update für Änderungen am bestehenden Thema. Vorbereitung, Materialverknüpfungen und geplante Nachweise sind keine Sperren. Vergangene, bereits gehaltene/ausgefallene Stunden und feste Prüfungs-/Schultermine nicht ändern. Keine Termine außerhalb der Liste und keine erfundenen IDs. Pro bestehender Stunde maximal eine Operation (ein Tausch umfasst beide Stunden). Neue Stunden brauchen title, content, objective und möglichst passende competencyIds. Weitere optionale Felder: material (Dateinamen oder Buchseiten, eine Zeile pro Hinweis), notes, homework. Keine Schülerdaten. Nur tatsächliche Kompetenz-IDs aus dem Kontext. Keine Nachweise als erbracht ausgeben.\n\n'+
 'Antwortformat: <SCHULCOCKPIT_COURSE_PLAN_DELTA> gefolgt von validem JSON, danach </SCHULCOCKPIT_COURSE_PLAN_DELTA>. schema, courseId, schoolYear, baseToken exakt übernehmen. operations enthält nur die gewünschten Aktionen, ohne Platzhalter.\n'+
 JSON.stringify({schema:'schulcockpit.course-plan-delta.v1',courseId:i.courseId,schoolYear:i.schoolYear,baseToken:C.token(i),operations:[]},null,2)+'\n\n'+
 'Beispielformen (nur Struktur, keine Beispiel-IDs übernehmen):\n'+
 JSON.stringify([{op:'insert',sequenceId:'vorhandene Reihen-ID',date:'YYYY-MM-DD',slot:1,changes:{title:'...',content:'...',objective:'...',material:'...',competencyIds:[]}},{op:'update',sequenceId:'vorhandene Reihen-ID',unitId:'vorhandene Stunden-ID',changes:{title:'...',content:'...'}},{op:'move',sequenceId:'vorhandene Reihen-ID',unitId:'vorhandene Stunden-ID',date:'YYYY-MM-DD',slot:1},{op:'swap',sequenceId:'vorhandene Reihen-ID',unitId:'vorhandene Stunden-ID',date:'YYYY-MM-DD',slot:1},{op:'replace',sequenceId:'vorhandene Reihen-ID',unitId:'vorhandene Stunden-ID',changes:{title:'...',content:'...',objective:'...'}},{op:'remove',sequenceId:'vorhandene Reihen-ID',unitId:'vorhandene Stunden-ID'}],null,2)+'\n\n'+
 'AKTUELLER KURSPLAN (nur Kontext, nicht als Antwort wiederholen):\n'+JSON.stringify(ctx,null,2);
}
function open(cid,year){
 const i=input(cid,year);
 if(!i.sequences.length)return alert('Bitte zuerst mindestens eine Reihe für diesen Fachkurs anlegen.');
 if(!i.slots.some(s=>s.date>=i.today))return alert('Für diesen Kurs sind keine zukünftigen regulären Fachtermine hinterlegt.');
 const ticket=++restoreTicket;
 flow={cid,year:i.schoolYear,raw:'',preview:null,originalToken:C.token(i),prompt:prompt(i),error:'',notice:''};
 modal={type:'courseDeltaV3348'};render();
 void restoreDraft(ticket);
}
function capture(){const el=document.querySelector('[data-v3348-raw]');if(el&&flow)flow.raw=el.value;}
// Textarea HTML parsing may strip an initial newline or normalize CRLF. Compare the actual parsed payload, not its surrounding prose or formatting.
function payload(raw){return JSON.stringify(SC_DELTA_V3337.block(raw,'SCHULCOCKPIT_COURSE_PLAN_DELTA'));}
function samePreview(checked,next,raw,checkedPayload){return !!checked&&checked.baseToken===next.baseToken&&payload(raw)===checkedPayload&&JSON.stringify(checked.changes)===JSON.stringify(next.changes)&&JSON.stringify(checked.sequences)===JSON.stringify(next.sequences)&&JSON.stringify(checked.lessons)===JSON.stringify(next.lessons);}
function modalPage(){
 const c=cls(flow?.cid),p=flow?.preview;
 return '<div class="modal-backdrop" data-action="modal-close"><section class="modal modal-xwide" data-modal-stop><header class="modal-header"><div><span class="eyebrow">REIHENÜBERGREIFENDE PLANUNGSÄNDERUNGEN</span><h2>'+safe(c?.subject)+' '+safe(c?.name)+' · '+safe(flow?.year)+'</h2></div><button class="icon-button" data-action="modal-close">×</button></header><div class="modal-body">'+
 '<p>Kopiere den allgemeinen Prompt in ChatGPT und beschreibe dort, was du bis zu einem bestimmten Datum unterrichten möchtest. Die Antwort kann zukünftige Stunden einschieben, verschieben, tauschen, ändern, ersetzen oder aus der aktiven Planung nehmen – auch wenn sie vorbereitet sind. Keine vollständige Neuplanung erforderlich.</p>'+
 '<div class="v200-actions"><button type="button" class="primary" data-v3348-copy>ChatGPT-Prompt kopieren</button><button type="button" class="secondary" data-v3348-renew>Aktuellen Prompt neu erstellen</button></div>'+
 '<details><summary>Prompt anzeigen / manuell kopieren</summary><textarea rows="8" readonly data-v3348-prompt style="display:block;width:100%;box-sizing:border-box;margin:10px 0;font-family:monospace">'+safe(flow?.prompt)+'</textarea></details>'+
 '<label style="display:block;margin:16px 0 10px">ChatGPT-Antwort zurückimportieren<textarea rows="12" style="display:block;width:100%;min-height:220px;box-sizing:border-box;margin-top:8px;font-family:monospace;font-size:13px;resize:vertical" data-v3348-raw placeholder="Komplette Antwort mit SCHULCOCKPIT_COURSE_PLAN_DELTA einfügen …">'+safe(flow?.raw)+'</textarea></label>'+
 '<button type="button" class="secondary" data-v3348-check>Änderungen prüfen und Vorschau anzeigen</button>'+
 (flow?.notice?'<p class="okbox" role="status">'+safe(flow.notice)+'</p>':'')+
 (flow?.error?'<p class="warnbox" role="alert">'+safe(flow.error)+'</p>':'')+
 (p?'<section class="detail-section" data-v3348-preview><h3>'+p.changes.length+' betroffene Soll-Stunden</h3><p>Geparkte Stunden behalten ihre Inhalte und Dateien. Beim Verschieben und Tauschen bleiben die IDs, Materialien und Nachweise erhalten. Bei einem Ersatz bleibt die alte Fassung separat erhalten.</p><div style="overflow:auto;max-height:420px"><table class="v329-preview"><thead><tr><th>Änderung</th><th>Reihe / Thema</th><th>Bisher</th><th>Danach</th></tr></thead><tbody>'+
 p.changes.map(r=>'<tr><td>'+safe(r.action)+(r.edited&&r.action!=='Inhalt ändern'?' · Inhalt ändern':'')+'</td><td><small>'+safe(r.sequence)+'</small><br>'+safe(r.title)+(r.edited&&r.oldTitle!==r.title?'<br><small>Vorher: '+safe(r.oldTitle)+'</small>':'')+(r.notice?'<br><small>'+safe(r.notice)+'</small>':'')+'</td><td>'+safe(r.from||'–')+(r.fromSlot?' · '+r.fromSlot+'. Block':'')+'</td><td>'+safe(r.to||'Ohne Termin')+(r.slot?' · '+r.slot+'. Block':'')+'</td></tr>').join('')+
 '</tbody></table></div></section>':'')+
 '<p class="microcopy">Nur bestätigte Änderungen werden gespeichert. Auch vorbereitete zukünftige Stunden sind bearbeitbar. Gehaltene, vergangene und feste Prüfungstermine bleiben geschützt.</p><div class="v200-actions"><button class="danger-lite" data-v3348-discard>Entwurf verwerfen …</button><button class="secondary" data-action="modal-close">Später fortsetzen</button><button class="primary" data-v3348-apply '+(!p?'disabled style="opacity:.5;cursor:not-allowed"':'')+'>Geprüfte Änderungen übernehmen</button></div></div></section></div>';
}
function check(){capture();flow.preview=null;flow.checkedPayload=null;flow.error='';try{flow.preview=C.preview(flow.raw,current());flow.checkedPayload=payload(flow.raw);}catch(e){flow.error=e.message||String(e);}render();}
async function apply(){
 if(busy||!flow?.preview)return;
 capture();const i=current(),p=C.preview(flow.raw,i);
 if(!samePreview(flow.preview,p,flow.raw,flow.checkedPayload))throw Error('Der geprüfte Änderungsblock oder die resultierende Planung hat sich tatsächlich geändert. Bitte Vorschau erneut prüfen.');
 if(!confirm(p.changes.length+' betroffene Soll-Stunden übernehmen? Vorherige Inhalte werden nicht endgültig gelöscht.'))return;
 const old={sequences:state.sequences,lessons:state.lessons};
 busy=true;
 try{
  const qs=new Map(p.sequences.map(q=>[q.id,q])),ls=new Map(p.lessons.map(l=>[l.id,l]));
  state.sequences=state.sequences.map(q=>qs.get(q.id)||q);
  state.lessons=state.lessons.map(l=>ls.get(l.id)||l);
  const existing=new Set(state.lessons.map(l=>l.id));state.lessons.push(...p.lessons.filter(l=>!existing.has(l.id)));
  await saveState();
  const count=p.changes.length,key=draftKey(flow.cid,flow.year);
  if(draftTimer){clearTimeout(draftTimer);draftTimer=null;}
  await draftQueue.catch(()=>{});await fileStoreDelete(key);
  flow=null;modal=null;render();
  alert('Änderungen erfolgreich gespeichert: '+count+' betroffene Soll-Stunden. Reihenplanung und Stundenkarten wurden aktualisiert.');
 }catch(e){
  state.sequences=old.sequences;state.lessons=old.lessons;await saveState().catch(()=>{});throw e;
 }finally{busy=false;}
}
const oldModal=modalHtml;modalHtml=function(){return modal?.type==='courseDeltaV3348'?modalPage():oldModal();};
const oldWire=wire;wire=function(){oldWire();
 for(const b of document.querySelectorAll('[data-v3348-open]'))b.addEventListener('click',()=>open(b.dataset.v3348Open,b.dataset.v3348Year||v190PlanningYear()));
 document.querySelector('[data-v3348-copy]')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(flow.prompt);alert('Prompt kopiert. Jetzt in ChatGPT einfügen und deine Änderungswünsche beschreiben.');}catch{const el=document.querySelector('[data-v3348-prompt]');el.closest('details').open=true;el.select();}});
 document.querySelector('[data-v3348-renew]')?.addEventListener('click',()=>{capture();const i=current();flow.prompt=prompt(i);flow.originalToken=C.token(i);flow.preview=null;flow.error='';flow.notice='Prompt und Basistoken wurden auf den aktuellen Kursplan aktualisiert.';scheduleDraft();render();});
 const rawEl=document.querySelector('[data-v3348-raw]');if(rawEl&&flow)rawEl.value=flow.raw;
 document.querySelector('[data-v3348-check]')?.addEventListener('click',check);
 document.querySelector('[data-v3348-raw]')?.addEventListener('input',()=>{capture();flow.preview=null;flow.checkedPayload=null;flow.notice='';scheduleDraft();const b=document.querySelector('[data-v3348-apply]');if(b){b.disabled=true;b.style.opacity='.5';}const v=document.querySelector('[data-v3348-preview]');if(v)v.hidden=true;});
 document.querySelector('[data-v3348-discard]')?.addEventListener('click',async()=>{
  if(!confirm('Diesen lokalen Kursdelta-Entwurf wirklich verwerfen?'))return;
  const key=draftKey(flow.cid,flow.year);if(draftTimer){clearTimeout(draftTimer);draftTimer=null;}
  await draftQueue.catch(()=>{});await fileStoreDelete(key);flow=null;modal=null;render();
 });
 document.querySelector('[data-v3348-apply]')?.addEventListener('click',async e=>{e.currentTarget.disabled=true;try{await apply();}catch(err){flow.error=err.message||String(err);flow.preview=null;render();}finally{const b=document.querySelector('[data-v3348-apply]');if(b)b.disabled=!flow?.preview;}});
};
function button(cid,y){return '<button type="button" class="secondary" data-v3348-open="'+safe(cid)+'" data-v3348-year="'+safe(y)+'">Stunden mit ChatGPT einschieben / ändern</button>';}
const oldSeq=sequencePanel;sequencePanel=function(q){const h=oldSeq(q);return q?h+'<section class="detail-section"><h3>Stunden reihenübergreifend ändern</h3>'+button(q.classId,v190SeqYear(q))+'</section>':h;};
const oldView=sequencesView;sequencesView=function(){return oldView().replace(/(<button[^>]*data-v184-open-course="([^"]+)"[^>]*>[\s\S]*?<\/button>)/g,(m,all,cid)=>all+button(cid,v190PlanningYear()));};
const priorReady=concretePlanReadyV12;
concretePlanReadyV12=function(l){return !C.needsReview(l||{})&&priorReady(l);};
const priorCard=coursePrepRowV14;
coursePrepRowV14=function(l){
 const h=priorCard(l);if(!C.needsReview(l))return h;
 return h.replace('</article>','<p class="warnbox">Soll-Inhalt geändert · bisherige Detailplanung und PPT bitte prüfen und erneut bestätigen.</p></article>');
};
const oldRender=render;render=function(){oldRender();const b=document.querySelector('.brand small');if(b)b.textContent=state.settings.schoolYear+' · V0.33.60';};
window.SchulcockpitCourseDeltaV3348={input,prompt,open,payload,samePreview,draftKey,
 flushDraft:async()=>{if(draftTimer){clearTimeout(draftTimer);draftTimer=null;await persistDraft();}await draftQueue;}};
render();
})();
