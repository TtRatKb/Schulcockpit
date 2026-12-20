/* V0.33.53 – LEB preparation directly in the private course roster. */
(function(){
'use strict';
const C=SC_LEB_ROSTER_V3353,base=SC_LEB_COMPETENCIES_V3334,I=SC_ILE_V3355;
let flow=null,ticket=0,busy=false;
const PAGE='lebRosterV3354';
const safe=x=>esc(String(x??'')),recordKey=cid=>'__sc_leb_comp_v3334__:'+cid;
const today=()=>iso(new Date()),course=()=>cls(flow?.cid);
const ratingClass=s=>s==='E'?'#dcefe1':s==='TE'?'#f8eaca':s==='NNE'?'#f6dddd':'#e9e5e9';
const label=s=>({E:'Erreicht',TE:'Teilweise erreicht',NNE:'Noch nicht erreicht',NB:'Kann nicht beurteilt werden',ENTW:'Entwertet',open:'Offen'}[s]||s);
const chips=s=>'<span style="display:inline-block;background:'+ratingClass(s)+';color:#292524;border-radius:6px;padding:3px 8px;font-weight:650" title="'+safe(label(s))+'">'+safe(s)+'</span>';
function same(f){return flow===f&&view===PAGE&&f.year===state.settings.schoolYear;}
function ileCatalog(cid){const c=cls(cid);return c?I.catalog(c.subject,v202Grade(c),state.settings.schoolYear):[];}
function projection(c){return c.ile?{target:(a,k,r)=>I.target(a,k,r,c.catalog,C.fingerprint),link:(a,k,r)=>I.link(a,k,r,C.fingerprint)}:null;}
function context(cid,mode='house'){
 const c=cls(cid),year=state.settings.schoolYear,ile=mode==='ile'&&ileCatalog(cid).length>0,catalog=ile?ileCatalog(cid):v204AllCourseCurriculum(c),seqs=v190PlanningSequences(cid,year);
 const lessons=(state.lessons||[]).filter(l=>l.classId===cid&&l.date&&v190YearFromDate(l.date)===v190NormYear(year));
 const evidence=(state.competencyEvidenceV3333||[]).filter(e=>e.classId===cid&&(!e.schoolYear||v190NormYear(e.schoolYear)===v190NormYear(year)));
 return {catalog,ile,coverage:C.coverage(catalog,seqs,lessons,evidence),evidence,exams:(state.assessments||[]).filter(a=>a.classId===cid&&a.date&&v190YearFromDate(a.date)===v190NormYear(year)&&(!ile||I.inSemester(a.date)))};
}
async function load(f){
 const n=++ticket;
 try{
  const c=context(f.cid,f.mode);
  const [roster,raw]=await Promise.all([v200PrivateGet(v235Key(f.cid)),v200PrivateGet(recordKey(f.cid))]);
  if(!same(f)||n!==ticket)return;
  f.roster=roster?.schema==='schulcockpit.private-class-roster.v1'&&roster.classId===f.cid?roster.roster:[];
  if(raw?.schema&&raw.schema!=='schulcockpit.private-leb-competencies.v1')throw Error('Unbekanntes Format privater LEB-Daten.');
  f.rec=raw?.schema==='schulcockpit.private-leb-competencies.v1'?raw:base.blank(f.cid);C.validate(f.rec);
  if(f.rec.classId!==f.cid)throw Error('Privater Datensatz gehört zu einem anderen Kurs.');
  f.ctx=c;f.examRows=[];f.replacementRows=[];f.mappingRows=[];f.issues={unlinked:0,open:0,variant:0,unmapped:0};f.loadError='';
  if(f.rec.activated){
   for(const a of c.exams){
    const p=await v200PrivateGet(a.id);
    if(!same(f)||n!==ticket)return;
    f.mappingRows.push(...C.mappingRows(a,p,c.catalog,projection(c)));
    const r=C.examRows(a,p,f.roster,c.catalog,SC_GRADING_V267.compute,v200StatusFor,projection(c));
    f.examRows.push(...r.rows);for(const k of Object.keys(f.issues))f.issues[k]+=r.issues[k];
    if(c.ile&&window.SchulcockpitReplacementV3356){
     const key='__sc_replacement_v3356__:'+a.id,raw=await v200PrivateGet(key);
     if(!same(f)||n!==ticket)return;
     if(raw?.classId===f.cid&&raw.sourceAssessmentId===a.id&&raw.replacementRubricV3356){
      const R=window.SchulcockpitReplacementV3356,rec=R.validateRecord(raw.replacementRubricV3356);
      f.replacementRows.push(...R.competencyRows(rec.template,rec.students,f.roster,c.catalog).map(x=>({...x,date:a.date,title:a.title||rec.template.title,assessmentId:a.id})));
     }
    }
   }
  }
  f.liveByKey=new Map();for(const r of f.examRows){const k=r.competencyId+'|'+r.studentId,ls=f.liveByKey.get(k)||[];ls.push(r);f.liveByKey.set(k,ls);}
  if(f.sid===null)f.sid=f.roster.find(s=>s.participatesV258!==false)?.id||f.roster[0]?.id||'';
  f.loading=false;render();
 }catch(e){if(same(f)&&n===ticket){f.loading=false;f.loadError=e.message||String(e);render();}}
}
function open(cid,sid=null,evidence=false){
 if(!cls(cid))return alert('Bitte einen Fachkurs auswählen.');
 const mode=ileCatalog(cid).length?'ile':'house';
 const f={cid,year:state.settings.schoolYear,sid,comp:'',mode,filter:mode==='ile'?'all':'relevant',date:today(),repeat:new Set(),recheckEdit:new Map(),loading:true,...(evidence?{ws:{kind:'list'},returnView:'evaluations'}:{})};
 flow=f;modal=null;view=PAGE;render();window.scrollTo(0,0);void load(f);
}
function live(f,cid,sid){return f.liveByKey?.get(cid+'|'+sid)||[];}
function evid(f,cid,sid){return C.evidenceRows(f.rec,f.ctx.evidence,sid,cid,live(f,cid,sid),f.ctx.exams);}
function sheetRows(f,cid,sid){return C.worksheetRows(f.rec,f.year,f.mode,sid,cid);}
function available(f){
 return f.ctx.catalog.filter(c=>{
  if(f.ctx.ile||f.filter==='all')return true;
  const x=f.ctx.coverage.get(c.id)||{};
  return x.taught||x.secured||x.heldHint||x.proof||f.examRows.some(r=>r.competencyId===c.id)||f.roster.some(s=>C.finalAssessment(f.rec,f.year,c.id,s.id)||C.manual(f.rec,f.year,c.id,s.id).length||evid(f,c.id,s.id).length||sheetRows(f,c.id,s.id).length);
 });
}
function coverageLabel(f,c){
 const x=f.ctx.coverage.get(c.id)||{};
 const labels=[];
 if(f.ctx.ile&&(f.replacementRows||[]).some(r=>r.competencyId===c.id))return 'ILE · Ersatzleistungsnachweis vorhanden';
 if(f.ctx.ile)return f.examRows.some(r=>r.competencyId===c.id)?'ILE · Klassenarbeits-Teilnachweis vorhanden':'ILE · verbindliche Bewertung, Unterrichtsstand separat prüfen';
 if(x.secured)labels.push('Im Unterricht gesichert');
 else if(x.taught)labels.push('Ist: bearbeitet');
 else if(x.heldHint)labels.push('Gehalten laut Soll · bitte prüfen');
 else if(x.planned)labels.push('Eingeplant');
 else labels.push('Keine Unterrichtszuordnung');
 if(x.proof)labels.push('Nachweis durchgeführt');
 if(f.examRows.some(r=>r.competencyId===c.id))labels.push('Klassenarbeit vorhanden');
 return labels.join(' · ');
}
function topic(f,c){return c.topicTitle||c.topic||f.ctx.coverage.get(c.id)?.topics?.join(' / ')||c.category||'Weitere Kompetenzen';}
function options(f,cs){
 const groups=new Map();for(const c of cs){const t=topic(f,c);if(!groups.has(t))groups.set(t,[]);groups.get(t).push(c);}
 return [...groups].map(([t,list])=>'<optgroup label="'+safe(t)+'">'+list.map(c=>'<option value="'+safe(c.id)+'" '+(c.id===f.comp?'selected':'')+'>'+safe(c.text)+'</option>').join('')+'</optgroup>').join('');
}
function proofHistory(f,c,s){
 const exam=live(f,c.id,s.id),ev=evid(f,c.id,s.id),ws=sheetRows(f,c.id,s.id),rr=(f.replacementRows||[]).filter(r=>r.competencyId===c.id&&r.studentId===s.id);
 return '<div class="v3379-history">'+
 exam.map(r=>'<div>'+chips(r.status)+' <small>'+safe(r.date)+' · '+safe(r.title)+(r.variant?' · '+safe(r.variant):'')+' · Teilnachweis<br>'+safe(r.rubricText)+'</small></div>').join('')+
 ev.map(r=>'<div>'+chips(r.status)+' <small>'+safe(r.date||'Ohne Datum')+' · '+safe(r.title)+' · '+safe(r.scope)+(r.stale?' · früherer Nachweis, bitte prüfen':'')+'</small></div>').join('')+
 rr.map(r=>'<div>'+chips(r.status)+' <small>'+safe(r.date)+' · '+safe(r.title)+' · Ersatzleistung, Kompetenzvorschlag<br>'+safe(r.sectionTitle)+' · '+safe(Math.round(r.pct*10)/10)+' %'+(r.reason?' · '+safe(r.reason):'')+'</small></div>').join('')+
 ws.map(r=>'<div>'+chips(r.status==='absent'?'Abwesend':r.status==='not_assessable'?'NB':r.status==='open'?'Offen':r.status)+' <small>'+safe(r.date)+' · '+safe(r.title)+' · '+safe(C.evidenceLabel(r))+' · '+safe(r.scope)+'<br>'+safe(r.task)+(r.pct!==undefined?' · '+safe(r.value)+' / '+safe(r.max)+' P. ('+safe(Math.round(r.pct*10)/10)+' %)':'')+'</small></div>').join('')+
 (!exam.length&&!ev.length&&!ws.length&&!rr.length?'<span class="muted">Keine Nachweise</span>':'')+'</div>';
}
function revisions(r){return r.revisions?.length?'<details><summary>Korrekturverlauf</summary>'+r.revisions.map(x=>'<small>'+safe(x.date)+' · '+safe(x.status)+'</small><br>').join('')+'</details>':'';}
function recheckHistory(f,c,s,editing=true){
 const k=c.id+'|'+s.id,repeating=f.repeat.has(k),edit=f.recheckEdit.get(k),manual=C.manual(f.rec,f.year,c.id,s.id).filter(r=>r.kind==='recheck');
 return '<div class="v3379-history">'+manual.map((r,i)=>'<div>'+chips(r.status)+' <small>'+safe(r.date)+' · Nachprüfung '+(i+1)+'</small>'+(editing?'<button type="button" class="text-button small" data-v3379-recheck-edit="'+safe(k+'|'+r.id)+'" '+(busy?'disabled':'')+'>Korrigieren</button>':'')+revisions(r)+'</div>').join('')+
 (!manual.length?'<span class="muted">–</span>':'')+
 (editing?(repeating?'<div><small>'+ (edit?'Nachprüfung korrigieren':'Neue Nachprüfung · Ergebnis anklicken')+'</small><div class="v3379-rates">'+C.statuses.map(st=>'<button type="button" class="secondary small" data-v3379-recheck="'+safe(k+'|'+st)+'" '+(busy?'disabled':'')+' title="'+safe(label(st))+'">'+st+'</button>').join('')+'</div></div>':'')+'<button type="button" class="text-button" data-v3353-repeat="'+safe(k)+'" '+(busy?'disabled':'')+'>'+ (repeating?'Abbrechen':'+ Nachprüfung')+'</button>':'')+'</div>';
}
function finalHistory(f,c,s,editing=true){
 const k=c.id+'|'+s.id,final=C.finalAssessment(f.rec,f.year,c.id,s.id),legacy=C.manual(f.rec,f.year,c.id,s.id).filter(r=>r.kind==='initial');
 return '<div class="v3379-history">'+(editing?'<div class="v3379-rates">'+(f.ctx.ile?I.statuses:C.statuses).map(st=>'<button type="button" class="secondary small" data-v3353-rate="'+safe(k+'|'+st)+'" aria-label="'+safe('LEB: '+label(st))+'" aria-pressed="'+(final?.status===st?'true':'false')+'" '+(busy?'disabled':'')+' style="'+(final?.status===st?'background:'+ratingClass(st)+';color:#292524;font-weight:700;':'')+'" title="'+safe(label(st))+'">'+safe(st==='open'?'Offen':st)+'</button>').join('')+'</div>':final?chips(final.status):'<span class="muted">Offen</span>')+
 (final?'<small>'+safe(final.date)+' · LEB festgelegt</small>'+revisions(final):'<small>LEB noch nicht festgelegt</small>')+
 legacy.map(r=>'<div><small>Frühere eigene Bewertung: </small>'+chips(r.status)+' <small>'+safe(r.date)+'</small>'+revisions(r)+'</div>').join('')+'</div>';
}
function row(f,c,s,individual){
 const rowTitle=individual?'<strong>'+safe(c.text)+'</strong><br><small>'+safe(coverageLabel(f,c))+'</small>':'<strong>'+safe(s.name)+'</strong>';
 return '<tr><td>'+rowTitle+'</td><td data-v3379-proofs>'+proofHistory(f,c,s)+'</td><td data-v3379-rechecks>'+recheckHistory(f,c,s)+'</td><td data-v3379-final>'+finalHistory(f,c,s)+'</td></tr>';
}
function table(f,cs,students){
 if(f.sid){
  const s=students.find(x=>x.id===f.sid);if(!s)return '<p>Kind nicht in der ausgewählten Kursliste.</p>';
  const groups=new Map();for(const c of cs){const t=topic(f,c);if(!groups.has(t))groups.set(t,[]);groups.get(t).push(c);}
  return '<div style="overflow:auto"><table class="v235-table v3354-competencies"><thead><tr><th>Kompetenz</th><th>Überprüfungen / Nachweise</th><th>Nachprüfungen</th><th>LEB-Endbewertung</th></tr></thead><tbody>'+[...groups].map(([t,list])=>'<tr><th colspan="4" style="text-align:left;background:var(--panel,#f5f0f3)">'+safe(t)+'</th></tr>'+list.map(c=>row(f,c,s,true)).join('')).join('')+'</tbody></table></div>';
 }
 const comp=cs.find(c=>c.id===f.comp)||cs[0];if(!comp)return '';
 f.comp=comp.id;
 return '<p><strong>'+safe(comp.text)+'</strong><br><small>'+safe(coverageLabel(f,comp))+'</small></p><div style="overflow:auto"><table class="v235-table v3354-competencies"><thead><tr><th>Kind</th><th>Überprüfungen / Nachweise</th><th>Nachprüfungen</th><th>LEB-Endbewertung</th></tr></thead><tbody>'+students.map(s=>row(f,comp,s,false)).join('')+'</tbody></table></div>';
}
function body(f){
 if(!f||f.loading)return '<p>Private Klassenliste und Klassenarbeiten werden lokal geladen …</p>';
 if(f.loadError)return '<p class="warnbox">'+safe(f.loadError)+'</p><button class="secondary" data-v3353-refresh>Erneut laden</button>';
 if(!f.roster.length)return '<p>Für diesen Fachkurs ist noch keine lokale Klassenliste angelegt.</p>';
 if(!f.rec.activated)return '<p>Individuelle Leistungsdaten werden ausschließlich im privaten lokalen Speicher verarbeitet. Die schulische Freigabe und sichere private Sicherung sind Voraussetzung.</p><p><label><input type="checkbox" data-v3353-device> Nutzung personenbezogener Leistungsdaten für Gerät und schulische Situation geprüft.</label></p><p><label><input type="checkbox" data-v3353-backup-confirm> Ich sichere und lösche diese Daten getrennt und geschützt.</label></p><button class="primary" data-v3353-activate>Private Kompetenzbewertung aktivieren</button>';
 if(f.ws)return worksheetPage(f);
 const students=f.roster.filter(s=>s.participatesV258!==false||s.id===f.sid),cs=available(f);
 if(f.sid&&!students.some(s=>s.id===f.sid))f.sid='';
 if(!cs.some(c=>c.id===f.comp))f.comp=cs[0]?.id||'';
 const warnings=Object.values(f.issues).reduce((a,b)=>a+b,0);
 const nav=students.filter(s=>s.participatesV258!==false||s.id===f.sid),idx=nav.findIndex(s=>s.id===f.sid);
 return '<div class="v3354-toolbar"><label>Bewertungsgrundlage<select data-v3355-mode style="display:block"><option value="house" '+(!f.ctx.ile?'selected':'')+'>Hauscurriculum</option>'+(ileCatalog(f.cid).length?'<option value="ile" '+(f.ctx.ile?'selected':'')+'>ILE · 1. Halbjahr 2026/27</option>':'')+'</select></label>'+(f.ctx.ile?'<p class="microcopy">Alle verbindlichen ILE-Kompetenzen in Originalreihenfolge. NB = kann nicht beurteilt werden; ENTW = entwertet; Offen = noch nicht eingetragen.</p>':'<p class="microcopy">Hauscurriculum · '+(ileCatalog(f.cid).length?'bisherige Kompetenzbewertungen bleiben getrennt erhalten.':'kein bestätigter ILE-Katalog für diesen Kurs / dieses Schuljahr hinterlegt.')+'</p>')+'</div>'+(f.mapping?mappingPanel(f):'')+'<p>Klassenarbeitsergebnisse erscheinen automatisch aus gespeicherten, vollständig bewerteten und eindeutig verknüpften Rasterzeilen. Sie sind einzelne Teilnachweise, keine automatische LEB-Gesamtentscheidung. Unterrichtsplanung allein ist keine Bewertung. Die LEB-Endbewertung entscheidest du ausdrücklich, auch auf Grundlage deiner Unterrichtsbeobachtungen.</p>'+
 '<div class="v3354-student-nav"><button type="button" class="secondary" data-v3354-prev '+(idx<=0||busy?'disabled':'')+' aria-label="Vorheriges Kind">←</button><label>Kind / Ansicht<select data-v3353-student style="display:block"><option value="">Eine Kompetenz · ganze Klasse</option>'+f.roster.map(s=>'<option value="'+safe(s.id)+'" '+(s.id===f.sid?'selected':'')+'>'+safe(s.name)+(s.participatesV258===false?' (nicht regulär)':'')+'</option>').join('')+'</select></label><button type="button" class="secondary" data-v3354-next '+(idx<0||idx>=nav.length-1||busy?'disabled':'')+' aria-label="Nächstes Kind">→</button><strong>'+(idx>=0?(idx+1)+' / '+nav.length:'Klassenansicht')+'</strong></div>'+
 '<div class="v3354-toolbar">'+(f.ctx.ile?'':'<label>Kompetenzen<select data-v3353-filter style="display:block"><option value="relevant" '+(f.filter==='relevant'?'selected':'')+'>Bisher bearbeitet / geprüft</option><option value="all" '+(f.filter==='all'?'selected':'')+'>Alle verbindlichen Kompetenzen</option></select></label>')+
 '<label>Bewertungsdatum<input type="date" data-v3353-date value="'+safe(f.date)+'" style="display:block"></label><button class="secondary" data-v3354-mapping>Klassenarbeiten zuordnen'+(f.mappingRows?.filter(x=>!x.target&&!x.confirmed).length?' · '+f.mappingRows.filter(x=>!x.target&&!x.confirmed).length+' offen / ohne Zuordnung':'')+'</button><button class="primary" data-v3361-open>Kompetenznachweise</button><button class="secondary" data-v3353-refresh>Aktualisieren</button><button class="secondary" data-v3353-backup>Privat sichern</button><button class="secondary" data-v3353-print>LEB-Übersicht drucken</button></div>'+
 (!f.sid&&cs.length?'<label>Kompetenz auswählen<select data-v3353-comp style="display:block;width:100%;margin:6px 0">'+options(f,cs)+'</select></label>':'')+
 '<p class="microcopy">'+f.examRows.length+' aktuelle Klassenarbeits-Teilnachweise · '+cs.length+' angezeigte Kompetenzen. '+(warnings?'Nicht automatisch übernommene Einträge: '+f.issues.unlinked+' nicht eindeutig zugeordnet, '+f.issues.open+' ausstehend/abwesend, '+f.issues.variant+' Fassung/LE prüfen, '+f.issues.unmapped+' ohne passende Curriculum-ID oder Schwellen.':'')+'</p>'+
 '<p data-v3353-status role="status" aria-live="polite" class="microcopy">'+safe(f.message||'')+'</p>'+
 (cs.length?table(f,cs,students):'<p class="warnbox">Noch keine als bearbeitet oder geprüft erkennbaren Kompetenzen. Wähle „Alle verbindlichen Kompetenzen“, um unabhängig von der Unterrichtsdokumentation zu bewerten.</p>')+(idx>=0?'<div class="v3354-student-nav v3354-bottom-nav"><button class="secondary" data-v3354-prev '+(idx<=0||busy?'disabled':'')+'>← Vorheriges Kind</button><strong>'+(idx+1)+' / '+nav.length+'</strong><button class="secondary" data-v3354-next '+(idx>=nav.length-1||busy?'disabled':'')+'>Nächstes Kind →</button></div>':'');
}
function mappingPanel(f){
 const exams=f.ctx.exams.filter(a=>f.mappingRows.some(r=>r.examId===a.id));
 if(!exams.length)return '<section class="v3354-mapping"><h3>Klassenarbeiten zuordnen</h3><p>Noch keine importierten Rasterzeilen verfügbar.</p></section>';
 if(!exams.some(a=>a.id===f.mapExam))f.mapExam=exams[0].id;
 const rows=f.mappingRows.filter(r=>r.examId===f.mapExam);
 return '<section class="v3354-mapping"><h3>Klassenarbeitsraster ↔ '+(f.ctx.ile?'ILE':'Hauscurriculum')+'</h3><p>Ordne jede Rasterzeile einmal für die ganze Klasse zu. Die Originalformulierungen und Punkte bleiben erhalten; ein Rasterergebnis ist ein Teilnachweis, keine automatische LEB-Endbewertung. Ein leeres Ziel bedeutet keine automatische Übernahme.</p><label>Klassenarbeit<select data-v3354-map-exam>'+exams.map(a=>'<option value="'+safe(a.id)+'" '+(a.id===f.mapExam?'selected':'')+'>'+safe(a.date)+' · '+safe(a.title||a.type)+'</option>').join('')+'</select></label>'+
 rows.map((r,i)=>'<div class="v3354-map-row"><div><strong>'+safe(r.text)+'</strong><small>'+safe(r.variantLabel)+' · '+(r.confirmed?(r.target?'Manuell bestätigt':'Bewusst nicht übernommen'):r.target?'Bisherige Importzuordnung':'Noch nicht zugeordnet')+'</small></div><label>'+(f.ctx.ile?'ILE-Kompetenz':'Curriculumkompetenz')+'<select data-v3354-map-row="'+i+'"><option value="">Nicht automatisch übernehmen</option>'+options({...f,comp:r.target},f.ctx.catalog)+'</select></label></div>').join('')+
 '<button class="primary" data-v3354-map-save '+(busy?'disabled':'')+'>Zuordnungen für die Klasse speichern</button></section>';
}
async function saveMappings(){
 if(busy||!flow?.mapping)return;
 const f=flow,a=f.ctx.exams.find(x=>x.id===f.mapExam);
 if(!a||!same(f))throw Error('Klassenarbeit nicht verfügbar.');
 const rows=f.mappingRows.filter(r=>r.examId===a.id),changes=[];
 for(const el of document.querySelectorAll('[data-v3354-map-row]')){
  const row=rows[Number(el.dataset.v3354MapRow)];if(!row)throw Error('Rasterzeile nicht eindeutig.');
  if(el.value!==row.target)changes.push({row,target:el.value});
 }
 if(!changes.length){alert('Keine geänderten Zuordnungen.');return;}
 busy=true;const field=f.ctx.ile?'ileRubricLinksV3355':'lebCurriculumLinksV3354',old=a[field];
 try{
  const fresh=await v200PrivateGet(a.id);
  if(!same(f)||!state.assessments.includes(a))throw Error('Kurs oder Prüfung geändert. Bitte erneut laden.');
  const ctx=context(f.cid,f.mode),current=C.mappingRows(a,fresh,ctx.catalog,projection(ctx));
  let entries=old;
  for(const {row,target} of changes){
   const match=current.find(x=>x.variantKey===row.variantKey&&x.rubricId===row.rubricId&&x.fingerprint===row.fingerprint&&x.target===row.target);
   if(!match)throw Error('Raster oder Zuordnung geändert. Bitte aktualisieren.');
   entries=(f.ctx.ile?I.setLink:C.setMapping)({...a,[field]:entries},row,target,f.ctx.catalog);
  }
  a[field]=entries;await saveState();
  f.message='Zuordnungen gespeichert. Klassenarbeitsergebnisse wurden neu zugeordnet.';f.loading=true;await load(f);
 }catch(e){if(old===undefined)delete a[field];else a[field]=old;throw e;}finally{busy=false;if(same(f))render();}
}

function newSheet(f){
 const d=today(),date=f.ctx.ile&&!I.inSemester(d)?'2027-01-31':d;
 return {kind:'new',raw:'',draft:{title:'',kind:'worksheet',date,reachedMinPct:70,partialMinPct:50,items:[{title:'Aufgabe 1',competencyId:'',mode:'points',max:5,coverageScope:'partial'}]},dirty:false};
}
function openSheet(f,id){
 const sheet=C.worksheets(f.rec,f.year,f.mode).find(w=>w.id===id);
 if(!sheet)throw Error('Nachweis nicht verfügbar.');
 f.ws={kind:'scores',id,changes:new Map(),dirty:false,focusFirst:true};
}
function sheetStudents(f){return f.roster.filter(s=>s.participatesV258!==false);}
function wsButton(action,title,klass='secondary'){return '<button type="button" class="'+klass+'" data-v3361-action="'+action+'" '+(busy?'disabled':'')+'>'+safe(title)+'</button>';}
function wsField(label,key,value,type='text',extra=''){
 return '<label>'+safe(label)+'<input type="'+type+'" data-v3361-field="'+key+'" value="'+safe(value??'')+'" '+extra+' style="display:block;width:100%;box-sizing:border-box"></label>';
}
function worksheetPage(f){
 const w=f.ws,all=C.worksheets(f.rec,f.year,f.mode);
 const header='<div class="section-head"><div><h3>Leistungs- / Kompetenznachweise</h3><p>Arbeitsblätter, Classtime-Checks, Mappen und Unterrichtsbeobachtungen – unabhängig von Klassenarbeiten.</p></div>'+wsButton('back','← LEB-Übersicht')+'</div>';
 if(w.kind==='classtime')return header+classtimePage(f,w);

 if(w.kind==='list')return header+'<div class="v3354-toolbar"><label>Bewertungsgrundlage<select data-v3355-mode><option value="house" '+(!f.ctx.ile?'selected':'')+'>Hauscurriculum</option>'+(ileCatalog(f.cid).length?'<option value="ile" '+(f.ctx.ile?'selected':'')+'>ILE · 1. Halbjahr 2026/27</option>':'')+'</select></label>'+wsButton('new','+ Neuer Nachweis','primary')+'<label class="upload-button">Classtime-Excel importieren<input type="file" data-v3379-classtime accept=".xlsx"></label><button class="secondary" data-v3353-backup>Privat sichern</button></div><div style="display:grid;gap:8px;margin-top:12px">'+(all.slice().reverse().map(a=>'<div class="v3354-map-row"><div><strong>'+safe(a.title)+'</strong><br><small>'+safe(C.evidenceLabel(a))+' · '+safe(a.date)+' · '+a.items.length+' Aufgabe(n) · '+Object.keys(a.results).length+' Kinder mit Einträgen</small></div><button class="secondary" data-v3361-sheet="'+safe(a.id)+'">Ergebnisse eintragen / prüfen</button></div>').join('')||'<p class="muted">Noch keine Kompetenznachweise angelegt.</p>')+'</div>';
 if(w.kind==='new'){
  const d=w.draft;
  return header+'<div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0">'+wsButton('list','← Nachweise')+wsButton('prompt','ChatGPT-Prompt kopieren')+'</div>'+
   '<details '+(w.showImport?'open':'')+'><summary>ChatGPT-Antwort importieren (optional)</summary><p>Prompt und Arbeitsblatt ohne personenbezogene Daten an ChatGPT geben. Die Antwort hier einfügen, prüfen und bei Bedarf anpassen.</p><textarea data-v3361-raw rows="6" style="width:100%;box-sizing:border-box" placeholder="Antwort mit SCHULCOCKPIT_WORKSHEET_EVIDENCE">'+safe(w.raw)+'</textarea>'+wsButton('import','Vorschlag prüfen / ins Formular übernehmen')+'</details>'+
   '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:16px 0">'+('<label>Nachweisart<select data-v3361-field="kind" style="display:block;width:100%">'+Object.entries(C.evidenceKinds).filter(([k])=>k!=='classtime').map(([k,l])=>'<option value="'+k+'" '+(d.kind===k?'selected':'')+'>'+safe(l)+'</option>').join('')+'</select></label>')+wsField('Titel','title',d.title,'text','maxlength="200"')+wsField('Datum','date',d.date,'date')+wsField('E ab %','reachedMinPct',d.reachedMinPct,'number','min="0" max="100" step="0.01"')+wsField('TE ab %','partialMinPct',d.partialMinPct,'number','min="0" max="100" step="0.01"')+'</div><p class="microcopy">Vorgeschlagene Schwellen: E ab 70 %, TE ab 50 %. Du kannst sie ändern. Jede Aufgabe ist ein eigener Teilnachweis; keine automatische Gesamtbewertung.</p>'+
   d.items.map((it,i)=>'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;padding:12px 0;border-top:1px solid var(--border,#ddd)">'+
    '<label>Aufgabe '+(i+1)+'<input data-v3361-item="'+i+'|title" value="'+safe(it.title)+'" maxlength="200" style="display:block;width:100%"></label>'+
    '<label>Kompetenz<select data-v3361-item="'+i+'|competencyId" style="display:block;width:100%"><option value="">Bitte auswählen …</option>'+options({...f,comp:it.competencyId},f.ctx.catalog)+'</select></label>'+
    '<label>Bewertungsart<select data-v3361-item="'+i+'|mode"><option value="points" '+(it.mode==='points'?'selected':'')+'>Punkte</option><option value="status" '+(it.mode==='status'?'selected':'')+'>E / TE / NNE</option></select></label>'+
    (it.mode==='points'?'<label>Max. Punkte<input type="number" min="0.01" max="10000" step="0.01" data-v3361-item="'+i+'|max" value="'+safe(it.max??'')+'" style="display:block;width:100%"></label>':'')+
    '<label>Reichweite<select data-v3361-item="'+i+'|coverageScope"><option value="partial" '+(it.coverageScope!=='full'?'selected':'')+'>Teilfähigkeit</option><option value="full" '+(it.coverageScope==='full'?'selected':'')+'>Gesamte Kompetenz</option></select></label><div><button class="danger-lite small" data-v3361-remove="'+i+'" '+(d.items.length<=1?'disabled':'')+'>Entfernen</button></div></div>').join('')+
   '<div style="display:flex;gap:8px;flex-wrap:wrap">'+wsButton('add','+ Aufgabe / Kriterium')+wsButton('create','Nachweis speichern & bewerten','primary')+'</div>';
 }
 const a=all.find(x=>x.id===w.id);if(!a)return header+'<p>Nachweis nicht mehr verfügbar.</p>';
 const students=sheetStudents(f);
 const value=(s,it)=>{const k=JSON.stringify([s.id,it.id]);return w.changes.has(k)?w.changes.get(k).value:a.results[s.id]?.[it.id]??null;};
 const statOptions=(v,pointsMode)=>[['',pointsMode?'Punkte / offen':'Offen'],...(pointsMode?[]:[['E','E'],['TE','TE'],['NNE','NNE']]),['absent','Abwesend'],['not_assessable','Nicht beurteilbar']].map(([k,t])=>'<option value="'+k+'" '+(v===k?'selected':'')+'>'+t+'</option>').join('');
 const result=(it,v)=>{try{return C.worksheetResult(a,it,v)?.status||'';}catch{return 'Ungültig';}};
 return header+'<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0">'+wsButton('list','← Nachweise')+wsButton('save','Ergebnisse speichern','primary')+'</div><h3>'+safe(a.title)+'</h3><p>'+safe(a.date)+' · E ab '+safe(a.reachedMinPct)+' % · TE ab '+safe(a.partialMinPct)+' %</p><p class="microcopy">Enter speichert die aktuelle Punktzahl und springt zur nächsten offenen Punktezelle desselben Kindes, dann zum nächsten Kind. 0 Punkte zählen als bewertet. Andere Eingaben mit „Ergebnisse speichern“ übernehmen.</p>'+
  '<div style="overflow:auto;max-height:65vh"><table class="v235-table" style="min-width:100%;width:max-content"><thead><tr><th style="position:sticky;left:0;background:var(--panel,#fff)">Kind</th>'+a.items.map(it=>'<th style="min-width:150px;max-width:230px;white-space:normal">'+safe(it.title)+'<br><small>'+safe(f.ctx.catalog.find(c=>c.id===it.competencyId)?.text||it.competencyId)+'</small>'+(it.mode==='points'?'<br>'+safe(it.max)+' P.':'')+'</th>').join('')+'</tr></thead><tbody>'+
  students.map((s,si)=>'<tr><th style="position:sticky;left:0;background:var(--panel,#fff);text-align:left">'+safe(s.name)+'</th>'+a.items.map((it,ii)=>{
   const v=value(s,it),k=si+'|'+ii,exception=['absent','not_assessable'].includes(v),p=it.mode==='points';
   return '<td style="vertical-align:top">'+(p?'<input type="number" step="0.01" min="0" max="'+safe(it.max)+'" data-v3361-score="'+k+'" style="width:85px" value="'+safe(typeof v==='number'?v:'')+'" '+(exception?'disabled':'')+' placeholder="–"> / '+safe(it.max)+'<br>':'')+
    '<select data-v3361-status="'+k+'" style="max-width:150px">'+statOptions(typeof v==='string'?v:'',p)+'</select>'+(p?'<small data-v3361-result="'+k+'" style="display:block">'+safe(result(it,v))+'</small>':'')+'</td>';
  }).join('')+'</tr>').join('')+'</tbody></table></div><p data-v3361-dirty role="status">'+(w.dirty?'Ungespeicherte Änderungen':'')+'</p>'+wsButton('save','Ergebnisse speichern','primary');
}
function classtimeStatus(f,w){
 try{const r=C.classtimeDraft(w.preview,w.draft,w.questionMap,w.studentMap,f.ctx.catalog,f.year,f.mode,sheetStudents(f));return r.imported+' Punktwerte · '+r.open+' offene Zellen · '+r.ignored+' übersprungene Teilnehmer';}
 catch(e){return e.message;}
}
function classtimePage(f,w){
 const d=w.draft,p=w.preview,studentOptions='<option value="">Bitte zuordnen …</option><option value="ignore">Nicht übernehmen</option>'+sheetStudents(f).map(s=>'<option value="'+safe(s.id)+'">'+safe(s.name)+'</option>').join('');
 const comp=target=>'<option value="">Nicht übernehmen</option>'+options({...f,comp:target},f.ctx.catalog);
 return '<div class="v3354-toolbar">'+wsButton('list','← Nachweise')+'<strong>Classtime · Import prüfen</strong></div><p>Es werden nur zugeordnete, numerische Punktwerte übernommen. Leere oder ungültige Zellen bleiben offen; 0 Punkte bleiben 0. Alles bleibt lokal.</p>'+
 '<div class="v3379-fields">'+wsField('Titel','title',d.title,'text','maxlength="200"')+wsField('Datum','date',d.date,'date')+wsField('E ab %','reachedMinPct',d.reachedMinPct,'number','min="0" max="100" step="0.01"')+wsField('TE ab %','partialMinPct',d.partialMinPct,'number','min="0" max="100" step="0.01"')+'</div>'+
 '<h4>Fragen mit Kompetenzen verbinden</h4><label>Alle Fragen derselben Kompetenz zuordnen <select data-v3379-all-comp><option value="">Bitte auswählen …</option>'+options({...f,comp:''},f.ctx.catalog)+'</select></label>'+
 '<div class="v3379-import-list">'+p.questions.map(q=>'<div class="v3354-map-row"><div><strong>'+safe(q.title)+'</strong><small>'+safe(q.max)+' P.</small></div><select data-v3379-q="'+safe(q.id)+'">'+comp(w.questionMap[q.id])+'</select></div>').join('')+'</div>'+
 (p.skippedColumns?'<p class="microcopy">'+p.skippedColumns+' nicht numerisch bewertbare bzw. 0-Punkte-Spalte(n) werden nicht übernommen.</p>':'')+
 '<h4>Teilnehmerzuordnung prüfen</h4><p class="microcopy">Nur eindeutige vollständige Namensübereinstimmungen sind vorausgewählt. Andere Zeilen selbst zuordnen oder bewusst überspringen.</p><div class="v3379-import-list">'+p.rows.map(r=>'<div class="v3354-map-row"><div><strong>'+safe(r.name)+'</strong><small>'+r.cells.filter(x=>x!==null).length+' / '+r.cells.length+' numerische Werte</small></div><select data-v3379-person="'+safe(r.id)+'">'+studentOptions+'</select></div>').join('')+'</div>'+
 '<p data-v3379-import-status role="status">'+safe(classtimeStatus(f,w))+'</p>'+wsButton('create-classtime','Zuordnung bestätigen & Punkte übernehmen','primary');
}
async function readClasstime(f,file){
 if(busy||!same(f)||!file)return;
 if(!/\.xlsx$/i.test(file.name))throw Error('Bitte eine Classtime-Excel-Datei (.xlsx) auswählen.');
 if(file.size>30*1024*1024)throw Error('Excel-Datei ist zu groß.');
 const prior=f.ws;busy=true;
 try{
  const parsed=await v200ParseXlsx(file),d=v200DetectClasstime(parsed),preview=C.classtimePreview(parsed,d,v200QuestionColumns({parsed,detection:d}),sheetStudents(f),v210StrictScore);
  if(!same(f)||f.ws!==prior)return;
  f.ws={kind:'classtime',preview,draft:{title:file.name.replace(/\.xlsx$/i,'').slice(0,200),date:newSheet(f).draft.date,reachedMinPct:70,partialMinPct:50},questionMap:{},studentMap:Object.fromEntries(preview.rows.map(r=>[r.id,r.proposedId])),dirty:true};
 }finally{busy=false;if(same(f))render();}
}
function worksheetDirty(f){return !f.ws?.dirty||confirm('Ungespeicherte Nachweis-Eingaben verwerfen?');}
function wsNumber(v){return v.trim()===''?null:Number(v);}
function wsScoreFields(){return [...document.querySelectorAll('[data-v3361-score]')];}
function wsFocus(el){if(!el)return;el.focus();el.select();}
function wsNextScore(input){
 const cells=wsScoreFields(),i=cells.indexOf(input),row=input.dataset.v3361Score.split('|')[0];
 const open=el=>el!==input&&!el.disabled&&!el.readOnly&&!el.validity.badInput&&el.value.trim()==='';
 const after=cells.slice(i+1),before=cells.slice(0,i);
 return after.find(el=>el.dataset.v3361Score.split('|')[0]===row&&open(el))
  ||before.find(el=>el.dataset.v3361Score.split('|')[0]===row&&open(el))
  ||after.find(open)||before.find(open);
}
async function wsEnter(f,input){
 if(busy||!same(f)||f.ws?.kind!=='scores'||input.disabled)return;
 const w=f.ws,a=C.worksheets(f.rec,f.year,f.mode).find(x=>x.id===w.id),k=input.dataset.v3361Score;
 const [si,ii]=k.split('|').map(Number),student=sheetStudents(f)[si],it=a?.items[ii];
 if(!student||it?.mode!=='points')return;
 const val=input.validity.badInput?NaN:wsNumber(input.value);
 const status=document.querySelector('[data-v3361-dirty]');
 try{C.worksheetResult(a,it,val);}catch(err){
  input.setAttribute('aria-invalid','true');if(status)status.textContent=err.message;wsFocus(input);return;
 }
 input.removeAttribute('aria-invalid');
 wsChange(f,k,val);
 const key=JSON.stringify([student.id,it.id]),change=w.changes.get(key);
 if(change){
  busy=true;
  const fields=wsScoreFields(),readonly=fields.map(el=>el.readOnly);
  const selects=[...document.querySelectorAll('[data-v3361-status]')],disabled=selects.map(el=>el.disabled);
  fields.forEach(el=>{el.readOnly=true;});selects.forEach(el=>{el.disabled=true;});
  if(status)status.textContent='Punkte werden lokal gespeichert …';
  try{
   const next=await mutate(f,(rec,roster)=>C.saveWorksheetResults(rec,w.id,[change],roster));
   if(!same(f)||f.ws!==w)return;
   f.rec=next;window.SchulcockpitLebV3334?.adoptPrivate?.(next);w.changes.delete(key);w.dirty=w.changes.size>0;
  }catch(err){
   if(same(f)&&f.ws===w){input.setAttribute('aria-invalid','true');if(status)status.textContent='Nicht gespeichert: '+(err.message||err);wsFocus(input);}
   return;
  }finally{busy=false;fields.forEach((el,i)=>{el.readOnly=readonly[i];});selects.forEach((el,i)=>{el.disabled=disabled[i];});}
 }
 if(!same(f)||f.ws!==w||!input.isConnected)return;
 const next=wsNextScore(input),open=wsScoreFields().some(el=>!el.disabled&&(el.value.trim()===''||!el.validity.valid));
 if(status)status.textContent=(w.dirty?'Weitere ungespeicherte Änderungen. ':'')+(next?'Punktzahl lokal gespeichert.':open?'Keine weitere offene Punktezelle.':'Alle Punktezellen bearbeitet.');
 if(next)wsFocus(next);
}
function wsChange(f,k,val){
 const w=f.ws,a=C.worksheets(f.rec,f.year,f.mode).find(x=>x.id===w.id),[si,ii]=k.split('|').map(Number),s=sheetStudents(f)[si],it=a?.items[ii];
 if(!s||!it)throw Error('Aufgabe oder Kind nicht verfügbar.');
 const key=JSON.stringify([s.id,it.id]),before=a.results[s.id]?.[it.id]??null;
 if(val===before)w.changes.delete(key);else w.changes.set(key,{studentId:s.id,itemId:it.id,before,value:val});
 w.dirty=w.changes.size>0;
 const label=document.querySelector('[data-v3361-dirty]');if(label)label.textContent=w.dirty?'Ungespeicherte Änderungen':'';
 const result=document.querySelector('[data-v3361-result="'+k+'"]');
 if(result){try{result.textContent=C.worksheetResult(a,it,val)?.status||'';}catch{result.textContent='Ungültig';}}
}
async function wsAction(f,action){
 if(busy||!same(f))return;
 if(action==='back'||action==='list'){
  if(!worksheetDirty(f))return;f.ws=action==='list'?{kind:'list'}:null;render();return;
 }
 if(action==='new'){f.ws=newSheet(f);render();return;}
 const w=f.ws;
 if(action==='prompt'){
  const prompt=C.worksheetPrompt(f.ctx.catalog,f.year,f.mode,w.draft.date);
  try{await navigator.clipboard.writeText(prompt);alert('Prompt kopiert. Arbeitsblatt ohne Schülerdaten beifügen.');}catch{w.showImport=true;render();const area=document.querySelector('[data-v3361-raw]');if(area){const t=document.createElement('textarea');t.value=prompt;t.readOnly=true;t.rows=8;t.style.width='100%';area.before(t);t.select();}}
  return;
 }
 if(action==='import'){const d=C.worksheetImport(w.raw,f.ctx.catalog,f.year,f.mode);w.draft={...d,kind:d.kind&&d.kind!=='classtime'?d.kind:w.draft.kind||'worksheet'};w.dirty=true;w.showImport=true;render();return;}
 if(action==='add'){if(w.draft.items.length>=30)throw Error('Maximal 30 Aufgaben.');w.draft.items.push({title:'Aufgabe '+(w.draft.items.length+1),competencyId:'',mode:'points',max:5,coverageScope:'partial'});w.dirty=true;render();return;}
 if(action==='create-classtime'){
  const draft=C.classtimeDraft(w.preview,w.draft,w.questionMap,w.studentMap,f.ctx.catalog,f.year,f.mode,sheetStudents(f));
  if(!confirm(draft.imported+' Punktwerte übernehmen; '+draft.open+' bleiben offen, '+draft.ignored+' Teilnehmer werden übersprungen. Nur diese neue Kompetenzüberprüfung wird gespeichert.'))return;
  busy=true;
  try{
   const id=uid('classtime-check'),next=await mutate(f,(rec,roster)=>C.addClasstime(rec,draft,id,roster.filter(s=>s.participatesV258!==false)));
   if(same(f)){f.rec=next;window.SchulcockpitLebV3334?.adoptPrivate?.(next);openSheet(f,id);f.message='Classtime-Kompetenznachweis gespeichert.';}
  }finally{busy=false;if(same(f))render();}
  return;
 }
 if(action!=='create'&&action!=='save')return;
 busy=true;
 try{
  if(action==='create'){
   const def=C.worksheetDefinition(w.draft,f.ctx.catalog,f.year,f.mode),id=uid('worksheet');
   const next=await mutate(f,rec=>C.addWorksheet(rec,def,id));
   if(!same(f))return;
   f.rec=next;window.SchulcockpitLebV3334?.adoptPrivate?.(next);openSheet(f,id);
  }else{
   const next=await mutate(f,(rec,roster)=>C.saveWorksheetResults(rec,w.id,[...w.changes.values()],roster));
   if(!same(f))return;
   f.rec=next;window.SchulcockpitLebV3334?.adoptPrivate?.(next);openSheet(f,w.id);f.message='Arbeitsblatt-Ergebnisse gespeichert.';
  }
 }finally{busy=false;if(same(f))render();}
}
function wireWorksheets(f,error){
 document.querySelector('[data-v3361-open]')?.addEventListener('click',()=>{if(busy)return;f.ws={kind:'list'};render();});
 for(const b of document.querySelectorAll('[data-v3361-action]'))b.addEventListener('click',()=>void wsAction(f,b.dataset.v3361Action).catch(error));
 for(const b of document.querySelectorAll('[data-v3361-sheet]'))b.addEventListener('click',()=>{if(busy)return;try{openSheet(f,b.dataset.v3361Sheet);render();}catch(e){error(e);}});
 const w=f.ws;if(!w)return;
 document.querySelector('[data-v3379-classtime]')?.addEventListener('change',e=>{const file=e.target.files?.[0];if(file)void readClasstime(f,file).catch(error);});
 if(w.kind==='classtime'){
  const refresh=()=>{const el=document.querySelector('[data-v3379-import-status]');if(el)el.textContent=classtimeStatus(f,w);};
  for(const el of document.querySelectorAll('[data-v3361-field]'))el.addEventListener('input',()=>{w.draft[el.dataset.v3361Field]=el.type==='number'?wsNumber(el.value):el.value;refresh();});
  for(const el of document.querySelectorAll('[data-v3379-q]'))el.addEventListener('change',()=>{w.questionMap[el.dataset.v3379Q]=el.value;refresh();});
  for(const el of document.querySelectorAll('[data-v3379-person]')){el.value=w.studentMap[el.dataset.v3379Person]||'';el.addEventListener('change',()=>{w.studentMap[el.dataset.v3379Person]=el.value;refresh();});}
  document.querySelector('[data-v3379-all-comp]')?.addEventListener('change',e=>{if(!e.target.value)return;for(const q of w.preview.questions)w.questionMap[q.id]=e.target.value;render();});
 }
 if(w.kind==='new'){
  document.querySelector('[data-v3361-raw]')?.addEventListener('input',e=>{w.raw=e.target.value;w.dirty=true;w.showImport=true;});
  for(const el of document.querySelectorAll('[data-v3361-field]'))el.addEventListener(el.tagName==='SELECT'?'change':'input',()=>{w.draft[el.dataset.v3361Field]=el.type==='number'?wsNumber(el.value):el.value;w.dirty=true;if(el.dataset.v3361Field==='kind'&&['portfolio','observation'].includes(el.value)&&w.draft.items.length===1&&w.draft.items[0].title==='Aufgabe 1'&&!w.draft.items[0].competencyId){w.draft.items[0].mode='status';w.draft.items[0].title=el.value==='portfolio'?'Mappe':'Beobachtung';render();}});
  for(const el of document.querySelectorAll('[data-v3361-item]'))el.addEventListener(el.tagName==='SELECT'?'change':'input',()=>{const [i,k]=el.dataset.v3361Item.split('|');w.draft.items[i][k]=k==='max'?wsNumber(el.value):el.value;w.dirty=true;if(k==='mode')render();});
  for(const b of document.querySelectorAll('[data-v3361-remove]'))b.addEventListener('click',()=>{if(w.draft.items.length>1){w.draft.items.splice(Number(b.dataset.v3361Remove),1);w.dirty=true;render();}});
 }
 if(w.kind==='scores'){
  for(const el of wsScoreFields()){
   el.addEventListener('input',()=>{if(!busy){el.removeAttribute('aria-invalid');const val=el.validity.badInput?NaN:wsNumber(el.value);wsChange(f,el.dataset.v3361Score,val);}});
   el.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();if(!e.repeat)void wsEnter(f,el).catch(error);});
  }
  if(w.focusFirst){w.focusFirst=false;queueMicrotask(()=>{if(same(f)&&f.ws===w)wsFocus(wsScoreFields().find(el=>!el.disabled&&el.value.trim()===''));});}
  for(const el of document.querySelectorAll('[data-v3361-status]'))el.addEventListener('change',()=>{if(busy)return;const k=el.dataset.v3361Status,p=document.querySelector('[data-v3361-score="'+k+'"]');if(p){p.disabled=!!el.value;p.value='';}wsChange(f,k,el.value||null);});
 }
}

function page(){
 const f=flow,c=course();return '<section class="panel v3354-leb-page"><header class="v3354-header"><div><span class="eyebrow">PRIVATE LEB-VORBEREITUNG · '+safe(f?.year)+'</span><h2>'+safe(c?.subject)+' '+safe(c?.name)+' · Kompetenzen bewerten</h2></div><button class="secondary" data-v3354-back>← '+(f?.returnView==='evaluations'?'Auswertung & Rückgabe':'Klassenlisten')+'</button></header><div class="v3354-body">'+body(f)+'</div></section>';
}
// One read/write transaction against the existing private LEB record.
// Re-read both records to avoid silently overwriting new exam links or ratings.
async function mutate(f,fn){
 const db=await v200PrivateOpen();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(V200_PRIVATE_STORE,'readwrite'),store=tx.objectStore(V200_PRIVATE_STORE);
  let result,error;
  const q=store.get(recordKey(f.cid));q.onsuccess=()=>{
   const r=store.get(v235Key(f.cid));r.onsuccess=()=>{
    try{
     if(!same(f))throw Error('Kurs wurde gewechselt.');
     const rec=q.result||base.blank(f.cid);
     if(rec.schema!=='schulcockpit.private-leb-competencies.v1'||rec.classId!==f.cid)throw Error('Privater Datensatz nicht eindeutig.');
     const roster=r.result;if(roster?.schema!=='schulcockpit.private-class-roster.v1'||roster.classId!==f.cid)throw Error('Klassenliste nicht vorhanden.');
     C.validate(rec);fn(rec,roster.roster);C.validate(rec);rec.updatedAt=new Date().toISOString();store.put(rec);result=rec;
    }catch(e){error=e;tx.abort();}
   };
  };
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(error||tx.error||Error('Speichern fehlgeschlagen.'));tx.onabort=()=>reject(error||tx.error||Error('Speichern abgebrochen.'));
 });}finally{db.close();}
}
async function activate(){
 const f=flow;if(!document.querySelector('[data-v3353-device]')?.checked||!document.querySelector('[data-v3353-backup-confirm]')?.checked)throw Error('Bitte beide Datenschutzbestätigungen bewusst setzen.');
 const activated=await mutate(f,rec=>{rec.activated=true;rec.approval={deviceApproved:true,confirmedAt:new Date().toISOString()};});window.SchulcockpitLebV3334?.adoptPrivate?.(activated);f.loading=true;render();await load(f);
}
async function rate(el,recheck=false){
 if(busy)return;
 const f=flow,[cid,sid,status]=(recheck?el.dataset.v3379Recheck:el.dataset.v3353Rate).split('|'),k=cid+'|'+sid;
 if(!f.ctx.catalog.some(c=>c.id===cid))throw Error('Kompetenz nicht im Kurskatalog.');
 const scroll=window.scrollY;busy=true;el.disabled=true;
 try{
  const next=await mutate(f,(rec,roster)=>{
   if(!roster.some(s=>s.id===sid))throw Error('Kind nicht mehr in der Kursliste.');
   const data={year:f.year,competencyId:cid,studentId:sid,status,date:f.date,now:new Date().toISOString()};
   if(recheck){const id=f.recheckEdit.get(k);if(id)C.editRecheck(rec,{...data,date:C.manual(rec,f.year,cid,sid).find(x=>x.id===id)?.date||f.date,id});else C.rate(rec,{...data,recheck:true,id:uid('leb-rating')});}
   else C.setFinal(rec,data);
  });
  if(!same(f))return;
  f.rec=next;window.SchulcockpitLebV3334?.adoptPrivate?.(next);
  if(recheck){f.repeat.delete(k);f.recheckEdit.delete(k);}
  f.message=(recheck?'Nachprüfung':'LEB-Endbewertung')+' gespeichert: '+status+'.';
 }finally{busy=false;if(same(f)){render();window.scrollTo(0,scroll);}}
}
async function backup(){
 const f=flow;if(!f?.rec?.activated||!confirm('Diese Sicherung enthält individuelle Kompetenzbewertungen. Nur geschützt speichern, nicht in ChatGPT hochladen?'))return;
 downloadText('SENSIBEL_LEB_Kompetenzen_'+v200SafeName(course()?.name)+'.json',JSON.stringify({schema:'schulcockpit.private-leb-competencies.backup.v1',classId:f.cid,data:await v200PrivateGet(recordKey(f.cid))},null,2),'application/json');
}
const oldView=viewHtml;viewHtml=function(){return view===PAGE?page():oldView();};
const oldTitle=pageTitle;pageTitle=function(){return view===PAGE?'Kompetenzen / LEB':oldTitle();};
const oldWire=wire;wire=function(){
 oldWire();
 const error=e=>alert('Kompetenzbewertung: '+(e.message||e));
 if(view!==PAGE)return;
 wireWorksheets(flow,error);
 document.querySelector('[data-v3354-back]')?.addEventListener('click',()=>{if(busy||!worksheetDirty(flow))return;const back=flow.returnView||'rosters';flow=null;view=back;render();window.scrollTo(0,0);});
 for(const [sel,d] of [['prev',-1],['next',1]])for(const button of document.querySelectorAll('[data-v3354-'+sel+']'))button.addEventListener('click',()=>{if(busy)return;const nav=flow.roster.filter(s=>s.participatesV258!==false||s.id===flow.sid),i=nav.findIndex(s=>s.id===flow.sid);if(nav[i+d]){flow.sid=nav[i+d].id;flow.repeat.clear();flow.recheckEdit.clear();render();document.querySelector('.v3354-leb-page')?.scrollIntoView({block:'start'});}});
 document.querySelector('[data-v3354-mapping]')?.addEventListener('click',()=>{if(busy)return;flow.mapping=!flow.mapping;render();if(flow.mapping)document.querySelector('.v3354-mapping')?.scrollIntoView({block:'start'});});
 document.querySelector('[data-v3354-map-exam]')?.addEventListener('change',e=>{flow.mapExam=e.target.value;render();});
 document.querySelector('[data-v3354-map-save]')?.addEventListener('click',()=>void saveMappings().catch(error));
 document.querySelector('[data-v3355-mode]')?.addEventListener('change',e=>{if(busy)return;flow.mode=e.target.value==='ile'&&ileCatalog(flow.cid).length?'ile':'house';flow.comp='';flow.filter=flow.mode==='ile'?'all':'relevant';flow.mapping=false;flow.repeat.clear();flow.recheckEdit.clear();flow.loading=true;render();void load(flow);});
 document.querySelector('[data-v3353-activate]')?.addEventListener('click',()=>void activate().catch(error));
 document.querySelector('[data-v3353-refresh]')?.addEventListener('click',()=>{if(busy)return;flow.loading=true;render();void load(flow);});
 document.querySelector('[data-v3353-backup]')?.addEventListener('click',()=>void backup().catch(error));
 document.querySelector('[data-v3353-print]')?.addEventListener('click',print);
 for(const [sel,k] of [['student','sid'],['filter','filter'],['comp','comp']])document.querySelector('[data-v3353-'+sel+']')?.addEventListener('change',e=>{if(busy)return;flow[k]=e.target.value;flow.repeat.clear();flow.recheckEdit.clear();render();if(k==='sid')document.querySelector('.v3354-leb-page')?.scrollIntoView({block:'start'});});
 document.querySelector('[data-v3353-date]')?.addEventListener('change',e=>{flow.date=e.target.value;});
 for(const b of document.querySelectorAll('[data-v3353-repeat]'))b.addEventListener('click',()=>{const k=b.dataset.v3353Repeat;if(flow.repeat.has(k)){flow.repeat.delete(k);flow.recheckEdit.delete(k);}else flow.repeat.add(k);const scroll=window.scrollY;render();window.scrollTo(0,scroll);});
 for(const b of document.querySelectorAll('[data-v3353-rate]'))b.addEventListener('click',()=>void rate(b).catch(error));
 for(const b of document.querySelectorAll('[data-v3379-recheck]'))b.addEventListener('click',()=>void rate(b,true).catch(error));
 for(const b of document.querySelectorAll('[data-v3379-recheck-edit]'))b.addEventListener('click',()=>{if(busy)return;const [cid,sid,id]=b.dataset.v3379RecheckEdit.split('|'),k=cid+'|'+sid;flow.repeat.add(k);flow.recheckEdit.set(k,id);render();});
};
function print(){
 const f=flow;if(!f?.rec?.activated||busy)return;
 const students=f.roster.filter(s=>f.sid?s.id===f.sid:s.participatesV258!==false),cs=available(f);
 const popup=window.open('','_blank');if(!popup)return alert('Druckfenster konnte nicht geöffnet werden.');
 const html=students.map(s=>'<section class="person"><h1>'+safe(s.name)+'</h1><p>'+safe(course()?.subject)+' '+safe(course()?.name)+' · '+safe(f.year)+'</p><p>Teilnachweise, Nachprüfungen und ausdrücklich festgelegte LEB-Endbewertung.</p>'+cs.map(c=>'<div class="row"><div><strong>'+safe(topic(f,c))+'</strong><br>'+safe(c.text)+'<br><small>'+safe(coverageLabel(f,c))+'</small></div>'+('<div><strong>Nachweise</strong>'+proofHistory(f,c,s)+'</div><div><strong>Nachprüfungen</strong>'+recheckHistory(f,c,s,false)+'</div><div><strong>LEB-Endbewertung</strong>'+finalHistory(f,c,s,false)+'</div>')+'</div>').join('')+'</section>').join('');
 popup.document.write('<!doctype html><meta charset="utf-8"><title>Private LEB-Übersicht</title><style>body{font:12px system-ui;margin:22px;color:#222}.person{break-before:page}.person:first-child{break-before:auto}.row{display:grid;grid-template-columns:32% 28% 20% 20%;gap:8px;padding:8px 0;border-bottom:1px solid #bbb;break-inside:avoid}h1{font-size:18px}</style>'+html);popup.document.close();popup.print();
}
function addButton(target,text,onClick){
 const b=document.createElement('button');b.type='button';b.className='secondary small';b.textContent=text;b.dataset.v3353Entry='1';b.addEventListener('click',onClick);target.append(b);
}
const oldRender=render;render=function(){
 const navScroll=document.querySelector('.sidebar')?.scrollTop||0;
 oldRender();
 const sidebar=document.querySelector('.sidebar');if(sidebar)sidebar.scrollTop=navScroll;
 if(view===PAGE){document.querySelector('[data-view="'+(flow?.returnView||'rosters')+'"]')?.classList.add('active');}
 if(view==='rosters'){
  const c=document.getElementById('v248-course'),panel=document.querySelector('.v248-private');
  if(c&&panel){
   const head=panel.querySelector('.section-head');
   if(head&&!head.querySelector('[data-v3353-entry]'))addButton(head,'Kompetenzen der Klasse',()=>open(c.value));
   for(const r of panel.querySelectorAll('.v248-student')){
    const name=r.querySelector('[data-v248-rename]');if(name&&!r.querySelector('[data-v3353-entry]'))addButton(r.querySelector('.v248-flags')||r,'Kompetenzen',()=>open(c.value,name.dataset.v248Rename));
   }
  }
 }
 if(view==='competenciesV3331'){
  const p=document.querySelector('.v3334-private .section-head')||document.querySelector('.v3334-private');
  if(p&&!p.querySelector('[data-v3353-entry]'))addButton(p,'Direkte LEB-Bewertung',()=>open(state.settings.competencyCourseV3331));
 }
 const brand=document.querySelector('.brand small');if(brand)brand.textContent=state.settings.schoolYear+' · V0.33.61';
};
window.SchulcockpitLebRosterV3353={open,context,openEvidence:cid=>open(cid,null,true)};
render();
})();

