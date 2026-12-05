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
return {statuses,key,manual,validate,rate,coverage,examAnalysis,examRows,evidenceRows,mappingRows,setMapping,targetFor,mappingFor,fingerprint};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SC_LEB_ROSTER_V3353;
