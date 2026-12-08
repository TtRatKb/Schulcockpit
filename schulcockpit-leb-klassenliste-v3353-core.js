/* V0.33.53 – direct, private competency assessments and read-only exam projection. */
const SC_LEB_ROSTER_V3353=(function(){
'use strict';
const statuses=['E','TE','NNE'],key='manualAssessmentsV3353';
const ILE=typeof SC_ILE_V3355!=='undefined'?SC_ILE_V3355:typeof module!=='undefined'&&module.exports?require('./schulcockpit-ile-v3355-core.js'):null;
const allowed=(cid,status,year)=>statuses.includes(status)||(year==='2026/27'&&ILE?.isId(cid)&&ILE.statuses.includes(status));
const ids=u=>[...(u?.competencyIdsV202||[]),...(u?.competencyIds||[]),...(u?.methodIds||[])];
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
const yearOk=y=>/^\d{4}\/\d{2}$/.test(y);
function manual(rec,year,cid,sid){return rec?.[key]?.[year]?.[cid]?.[sid]||[];}
function validate(rec){
 validateWorksheets(rec);
 const root=rec?.[key];if(root===undefined)return true;
 if(!root||typeof root!=='object'||Array.isArray(root))throw Error('Ungültige private Kompetenzhistorie.');
 for(const [year,comps] of Object.entries(root)){
  if(!yearOk(year)||!comps||typeof comps!=='object'||Array.isArray(comps))throw Error('Ungültiges Bewertungsjahr.');
  for(const [cid,students] of Object.entries(comps)){
   if(!cid||!students||typeof students!=='object'||Array.isArray(students))throw Error('Ungültige Kompetenz.');
   for(const [sid,entries] of Object.entries(students)){
    if(!sid||!Array.isArray(entries)||!entries.length||entries.length>1000)throw Error('Ungültige Nachprüfungen.');
    const seen=new Set();
    for(const e of entries){
     if(!e.id||seen.has(e.id)||!allowed(cid,e.status,year)||!validDate(e.date)||!['initial','recheck'].includes(e.kind))throw Error('Ungültige Einzelbewertung.');
     seen.add(e.id);
     if(e.revisions!==undefined&&(!Array.isArray(e.revisions)||e.revisions.some(r=>!allowed(cid,r.status,year)||!validDate(r.date))))throw Error('Ungültige Bewertungshistorie.');
    }
   }
  }
 }
 return true;
}
function rate(rec,{year,competencyId,studentId,status,date,recheck=false,id,now}){
 if(!rec?.activated||!yearOk(year)||!competencyId||!studentId||!allowed(competencyId,status,year)||!validDate(date)||!id||!now)throw Error('Private Bewertung nicht freigegeben oder ungültig.');
 for(const k of [year,competencyId,studentId])if(['__proto__','constructor','prototype'].includes(k))throw Error('Ungültige ID.');
 const all=rec[key]||=( {} ),ys=all[year]||={},cs=ys[competencyId]||={},rows=cs[studentId]||=[];
 const last=rows[rows.length-1];
 if(!last||recheck)rows.push({id,status,date,kind:recheck?'recheck':'initial',updatedAt:now,revisions:[]});
 else if(last.status!==status||last.date!==date){
  last.revisions=[...(last.revisions||[]),{status:last.status,date:last.date,changedAt:now}];last.status=status;last.date=date;last.updatedAt=now;
 }
 validate(rec);return rec;
}
function coverage(catalog,sequences,lessons,evidence){
 const units=new Map(),seqNames=new Map();
 for(const q of sequences){seqNames.set(q.id,q.title);for(const u of q.plan||[])if(!u.skippedThisYearV201)units.set(u.id,{u,q});}
 const result=new Map(catalog.map(c=>[c.id,{planned:false,heldHint:false,taught:false,secured:false,proof:false,topics:[]}]));
 const add=(id,field,topic)=>{const x=result.get(id);if(!x)return;x[field]=true;if(topic&&!x.topics.includes(topic))x.topics.push(topic);};
 for(const {q,u} of units.values())for(const id of ids(u))add(id,'planned',q.title);
 for(const l of lessons){
  if(l.status==='cancelled'||['cancel','cancelled','substitute'].includes(l.executionV180?.type))continue;
  const a=l.actualV270,hit=units.get(l.planReference?.unitId),topic=hit?.q.title||seqNames.get(l.sequenceId)||'';
  if(a?.savedAt){
   for(const id of a.coveredIds||[])add(id,'taught',topic);
   for(const id of a.securedIds||[]){add(id,'taught',topic);add(id,'secured',topic);}
  }else if(l.status==='done'||l.heldAtV182){for(const id of ids(hit?.u))add(id,'heldHint',topic);}
 }
 for(const e of evidence)if(e.status==='done'&&!e.assessmentId)add(e.competencyId,'proof','');
 return result;
}
// Resolve only confirmed course IDs and a unique, consistent assessment variant.
function examAnalysis(exam,p,s){
 const variant=String(p.activeVariantV300?.[s.id]||'standard'),explicit=String(p.examFileV317?.[s.id]||'');
 const assigned=(exam.files||[]).filter(f=>['alternative','inclusion','inclusion_makeup'].includes(f.roleV316)&&f.fileKey&&(p.examFileAssignmentsV316?.[f.fileKey]||[]).includes(s.classStudentId));
 const fileKey=explicit||(variant.startsWith('file:')?variant.slice(5):'');
 if(explicit&&variant.startsWith('file:')&&explicit!==variant.slice(5))return null;
 if(fileKey){if(!assigned.some(f=>f.fileKey===fileKey))return null;const an=p.variantAnalysesV317?.[fileKey];return an?{an,variant:'Sonderfassung',variantKey:'file:'+fileKey}:null;}
 if(assigned.length)return null;
 if(variant!=='standard'){const an=p.variantAnalysesV300?.[variant];return an?{an,variant:'Sonderfassung',variantKey:'makeup:'+variant}:null;}
 return exam.evaluationV200?.analysis?{an:exam.evaluationV200.analysis,variant:'',variantKey:'standard'}:null;
}
// The LEB link is a teacher-confirmed projection only; never edit the exam rubric or its scores.
function fingerprint(r){
 const s=JSON.stringify([r.id,String(r.text||''),String(r.curriculumCompetencyId||'')]);let h=2166136261;
 for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
 return (h>>>0).toString(36);
}
function mappingFor(exam,variantKey,r){
 const entries=exam.lebCurriculumLinksV3354||[];
 return entries.find(x=>x.variantKey===variantKey&&x.rubricId===r.id&&x.fingerprint===fingerprint(r))||null;
}
function targetFor(exam,variantKey,r){
 const m=mappingFor(exam,variantKey,r);
 return m?m.competencyId:r.curriculumCompetencyId||'';
}
function mappingRows(exam,p,catalog,project=null){
 const known=new Set(catalog.map(c=>c.id)),out=[];
 const add=(an,variantKey,variantLabel)=>{
  for(const r of an?.competencies||[]){
   if(!r.id||an.competencies.filter(x=>x.id===r.id).length!==1)continue;
   const target=project?project.target(exam,variantKey,r):targetFor(exam,variantKey,r),override=project?project.link(exam,variantKey,r):mappingFor(exam,variantKey,r);
   out.push({examId:exam.id,variantKey,variantLabel,rubricId:r.id,text:r.text||r.id,fingerprint:fingerprint(r),original:r.curriculumCompetencyId||'',target:known.has(target)?target:'',confirmed:!!override,invalid:!!target&&!known.has(target)});
  }
 };
 add(exam.evaluationV200?.analysis,'standard','Reguläre Fassung');
 for(const [k,an] of Object.entries(p.variantAnalysesV317||{}))add(an,'file:'+k,'Sonderfassung · '+((exam.files||[]).find(f=>f.fileKey===k)?.name||k));
 for(const [k,an] of Object.entries(p.variantAnalysesV300||{}))if(k!=='standard')add(an,'makeup:'+k,'Nachschreibfassung');
 return out;
}
function setMapping(exam,row,target,catalog){
 if(row.examId!==exam.id||typeof target!=='string'||(target&&!catalog.some(c=>c.id===target)))throw Error('Ungültige Curriculum-Zuordnung.');
 const entries=(exam.lebCurriculumLinksV3354||[]).filter(x=>x.variantKey!==row.variantKey||x.rubricId!==row.rubricId);
 entries.push({variantKey:row.variantKey,rubricId:row.rubricId,fingerprint:row.fingerprint,competencyId:target});
 return entries;
}
function examRows(exam,p,roster,catalog,compute,statusFor,project=null){
 const byId=new Map(roster.map(s=>[s.id,s])),known=new Set(catalog.map(c=>c.id)),counts=new Map(),rows=[],issues={unlinked:0,open:0,variant:0,unmapped:0};
 for(const s of p.roster||[])if(s.classStudentId)counts.set(s.classStudentId,(counts.get(s.classStudentId)||0)+1);
 for(const s of p.roster||[]){
  const member=byId.get(s.classStudentId);
  if(!member||counts.get(s.classStudentId)!==1){issues.unlinked++;continue;}
  if((p.participationV210?.[s.id]||'present')!=='present'){issues.open++;continue;}
  const resolved=examAnalysis(exam,p,s);
  if(!resolved||member.learningSupport&&!resolved.variant){issues.variant++;continue;}
  const {an,variant,variantKey}=resolved;
  const hi=an.thresholds?.reachedMinPct,lo=an.thresholds?.partialMinPct;
  if(hi===null||lo===null||hi===''||lo===''||!Number.isFinite(Number(hi))||!Number.isFinite(Number(lo))||Number(lo)<0||Number(hi)>100||Number(lo)>Number(hi)){issues.unmapped++;continue;}
  if(!an.items?.length||!an.competencies?.length){issues.open++;continue;}
  const score=it=>({paper:p.paperScores,classtime:p.scores,paper_bonus:p.bonusScores,classtime_bonus:p.bonusScores}[it.source]?.[s.id]?.[it.id]??null);
  const report=compute(an.items,an.competencies,score,p.gradingOverridesV267?.[s.id]||{},true,an.thresholds,statusFor);
  if(!report.complete||!(report.totalMax>0)){issues.open++;continue;}
  for(const r of report.competencies||[]){
   const original=an.competencies.find(x=>x.id===r.id);if(!original){issues.unmapped++;continue;}const target=project?project.target(exam,variantKey,original):targetFor(exam,variantKey,original);if(!known.has(target)){issues.unmapped++;continue;}
   if(!(r.regularMax>0)||!Number.isFinite(r.pct))continue;
   const status={'erreicht':'E','teilweise erreicht':'TE','noch nicht erreicht':'NNE'}[r.status];
   if(!status)continue;
   rows.push({studentId:member.id,competencyId:target,status,date:exam.date||'',examId:exam.id,rubricId:r.id,title:exam.title||exam.type||'Klassenarbeit',rubricText:r.text||r.id,variant,variantKey,pct:r.pct});
  }
 }
 return {rows,issues};
}
function evidenceRows(rec,evidence,sid,cid,live,exams=[]){
 const out=[];
 for(const e of evidence){
  if(e.competencyId!==cid||e.status!=='done')continue;
  const r=rec?.ratings?.[e.id]?.[sid];if(!r)continue;
  // Live exam results already appear individually. Never count them twice.
  if(e.assessmentId&&live.some(x=>x.examId===e.assessmentId&&x.rubricId===e.rubricCompetencyId))continue;
  if(e.assessmentId){const a=exams.find(x=>x.id===e.assessmentId),r=a?.evaluationV200?.analysis?.competencies?.find(x=>x.id===e.rubricCompetencyId);if(r&&mappingFor(a,'standard',r))continue;}
  for(const v of [...(r.history||[]),r])if(statuses.includes(v.status))out.push({status:v.status,date:v.date||'',title:e.task||'Nachweis',scope:e.coverageScope==='full'?'gesamte Kompetenz':'Teilfähigkeit',stale:!!e.assessmentId||!!e.reviewReason,note:v.note||''});
 }
 return out;
}

const worksheetKey='worksheetEvidenceV3361';
const safeId=v=>typeof v==='string'&&v.length>0&&v.length<=250&&!['__proto__','prototype','constructor'].includes(v);
const clean=(v,n)=>{if(typeof v!=='string'||!v.trim()||v.length>n)throw Error('Titel oder Aufgabenbezeichnung fehlt bzw. ist zu lang.');return v.trim();};
const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const points=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=10000&&Math.abs(v*100-Math.round(v*100))<1e-7;
function worksheetDate(d,year){
 if(!validDate(d)||!yearOk(year))return false;
 const n=new Date(d+'T12:00:00Z');if(!Number.isFinite(n.getTime())||n.toISOString().slice(0,10)!==d)return false;
 const y=Number(year.slice(0,4));return d>=y+'-08-01'&&d<=(y+1)+'-07-31';
}
function worksheetDefinition(input,catalog,year,mode){
 if(!plain(input)||!['house','ile'].includes(mode)||!worksheetDate(input.date,year)||mode==='ile'&&!ILE?.inSemester(input.date))throw Error('Datum liegt nicht im gewählten Bewertungszeitraum.');
 const title=clean(input.title,200),hi=input.reachedMinPct,lo=input.partialMinPct;
 if(!points(hi)||!points(lo)||hi>100||lo>hi||hi===lo)throw Error('Bitte gültige Schwellen für E und TE eingeben (E > TE).');
 if(!Array.isArray(input.items)||!input.items.length||input.items.length>30)throw Error('Bitte 1–30 Aufgaben/Kriterien anlegen.');
 const known=new Set(catalog.map(c=>c.id)),items=input.items.map((it,i)=>{
  if(!plain(it)||!safeId(it.competencyId)||!known.has(it.competencyId))throw Error('Aufgabe '+(i+1)+': Kompetenz nicht im ausgewählten Katalog.');
  if(!['points','status'].includes(it.mode))throw Error('Aufgabe '+(i+1)+': Bewertungsart fehlt.');
  if(it.mode==='points'&&(!points(it.max)||it.max<=0))throw Error('Aufgabe '+(i+1)+': positive Maximalpunktzahl erforderlich.');
  return {id:'A'+(i+1),title:clean(it.title,200),competencyId:it.competencyId,mode:it.mode,max:it.mode==='points'?it.max:null,coverageScope:it.coverageScope==='full'?'full':'partial'};
 });
 return {title,date:input.date,schoolYear:year,catalogMode:mode,reachedMinPct:hi,partialMinPct:lo,items};
}
function worksheetResult(w,it,value){
 if(value===null||value===undefined||value==='')return null;
 if(['absent','not_assessable'].includes(value))return {status:value};
 if(it.mode==='status'){if(!statuses.includes(value))throw Error('Ungültiger Kompetenzstatus.');return {status:value};}
 if(!points(value)||value>it.max)throw Error('Punkte müssen zwischen 0 und '+it.max+' liegen (maximal zwei Nachkommastellen).');
 const pct=value/it.max*100;return {status:pct+1e-9>=w.reachedMinPct?'E':pct+1e-9>=w.partialMinPct?'TE':'NNE',pct};
}
function validateWorksheets(rec){
 const list=rec?.[worksheetKey];if(list===undefined)return true;
 if(!Array.isArray(list)||list.length>2000)throw Error('Ungültige Arbeitsblatt-Nachweise.');
 const ids=new Set();
 for(const w of list){
  if(!plain(w)||!safeId(w.id)||ids.has(w.id)||!plain(w.results))throw Error('Ungültiger Arbeitsblatt-Nachweis.');
  ids.add(w.id);
  const def=worksheetDefinition(w,w.items?.map(it=>({id:it.competencyId}))||[],w.schoolYear,w.catalogMode);
  if(w.items.some((it,i)=>it.id!==def.items[i].id))throw Error('Ungültige Aufgaben-ID.');
  for(const [sid,row] of Object.entries(w.results)){
   if(!safeId(sid)||!plain(row))throw Error('Ungültiger Schülerbezug.');
   for(const [aid,v] of Object.entries(row)){
    const it=w.items.find(x=>x.id===aid);if(!it||!worksheetResult(w,it,v))throw Error('Ungültiges Aufgaben-Ergebnis.');
   }
  }
 }
 return true;
}
function worksheets(rec,year,mode){return (rec?.[worksheetKey]||[]).filter(w=>w.schoolYear===year&&w.catalogMode===mode);}
function addWorksheet(rec,def,id){
 if(!rec?.activated||!safeId(id))throw Error('Private Kompetenzbewertung nicht freigegeben.');
 const list=rec[worksheetKey]||=[];
 if(list.some(w=>w.id===id))throw Error('Nachweis-ID bereits vorhanden.');
 list.push({...def,id,results:{}});validateWorksheets(rec);return rec;
}
function saveWorksheetResults(rec,id,changes,roster){
 if(!rec?.activated)throw Error('Private Kompetenzbewertung nicht freigegeben.');
 const w=(rec[worksheetKey]||[]).find(x=>x.id===id);if(!w)throw Error('Nachweis nicht mehr vorhanden.');
 const known=new Set(roster.map(s=>s.id)),seen=new Set();
 for(const c of changes){
  const it=w.items.find(it=>it.id===c.itemId),k=JSON.stringify([c.studentId,c.itemId]);
  if(!it||!safeId(c.studentId)||!known.has(c.studentId)||seen.has(k))throw Error('Aufgabe oder Kind nicht eindeutig.');
  seen.add(k);
  if((w.results[c.studentId]?.[it.id]??null)!==c.before)throw Error('Ergebnis wurde zwischenzeitlich geändert. Bitte neu laden.');
  worksheetResult(w,it,c.value);
 }
 for(const c of changes){
  if(c.value===null){if(w.results[c.studentId]){delete w.results[c.studentId][c.itemId];if(!Object.keys(w.results[c.studentId]).length)delete w.results[c.studentId];}}
  else (w.results[c.studentId]||={})[c.itemId]=c.value;
 }
 validateWorksheets(rec);return rec;
}
function worksheetRows(rec,year,mode,sid,cid){
 const out=[];
 for(const w of worksheets(rec,year,mode))for(const it of w.items){
  if(it.competencyId!==cid)continue;
  const value=w.results[sid]?.[it.id],r=worksheetResult(w,it,value);
  if(!r)continue;
  out.push({...r,date:w.date,title:w.title,task:it.title,scope:it.coverageScope==='full'?'gesamte Kompetenz':'Teilfähigkeit',value,max:it.max,worksheetId:w.id});
 }
 return out;
}
function worksheetImport(raw,catalog,year,mode){
 const m=String(raw||'').match(/<SCHULCOCKPIT_WORKSHEET_EVIDENCE>\s*([\s\S]*?)\s*<\/SCHULCOCKPIT_WORKSHEET_EVIDENCE>/i);
 if(!m)throw Error('Datenblock SCHULCOCKPIT_WORKSHEET_EVIDENCE fehlt.');
 let x;try{x=JSON.parse(m[1]);}catch{throw Error('Ungültiges JSON im Datenblock.');}
 if(x.schema!=='schulcockpit.worksheet-evidence.v1')throw Error('Falsches Nachweisformat.');
 return worksheetDefinition(x,catalog,year,mode);
}
function worksheetPrompt(catalog,year,mode,date){
 return 'Erstelle aus dem Arbeitsblatt bzw. meiner Beschreibung einen einzelnen Kompetenznachweis für Schulcockpit. Warte auf das Material. Keine Schülernamen, Schülerdaten, Bewertungen oder erfundenen Ergebnisse. Ordne jede beurteilbare Aufgabe einer passenden vorhandenen Kompetenz-ID zu; mehrere Aufgaben dürfen dieselbe Kompetenz belegen. Nur tatsächlich geprüfte Kompetenzen, standardmäßig Teilfähigkeit. Wenn Punkte auf dem Blatt stehen, übernimm sie; sonst schlage nachvollziehbare Maximalpunkte vor oder nutze mode status für direkte E/TE/NNE-Bewertung. Frag bei wesentlichen Unklarheiten nach. Schwellen sind Vorschläge, ich bestätige sie im Schulcockpit.\nBewertungszeitraum: '+year+' · '+mode+' · Datum '+date+' (bei anderem Datum ausdrücklich anpassen).\nAntworte mit genau einem Datenblock <SCHULCOCKPIT_WORKSHEET_EVIDENCE> und </SCHULCOCKPIT_WORKSHEET_EVIDENCE>, gültiges JSON, diese Struktur: '+JSON.stringify({schema:'schulcockpit.worksheet-evidence.v1',title:'Arbeitsblatt – Titel',date,reachedMinPct:70,partialMinPct:50,items:[{title:'Aufgabe 1',competencyId:'ID aus Katalog',mode:'points',max:5,coverageScope:'partial'},{title:'Beobachtung',competencyId:'ID aus Katalog',mode:'status',max:null,coverageScope:'partial'}]},null,2)+'\nVerbindlicher Katalog:\n'+JSON.stringify(catalog.map(c=>({id:c.id,text:c.text})),null,2);
}

return {statuses,key,manual,validate,rate,coverage,examAnalysis,examRows,evidenceRows,mappingRows,setMapping,targetFor,mappingFor,fingerprint,worksheetKey,worksheetDefinition,worksheetResult,validateWorksheets,worksheets,addWorksheet,saveWorksheetResults,worksheetRows,worksheetImport,worksheetPrompt};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SC_LEB_ROSTER_V3353;
