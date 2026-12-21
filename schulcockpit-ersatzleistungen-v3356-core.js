/* V0.33.56 – validated replacement rubric and feedback primitives. */
const SC_REPLACEMENT_V3356=(function replacementCore(){
'use strict';
const SCHEMA='schulcockpit.replacement-rubric.v1',RECORD='schulcockpit.private-replacement.v1';
const clone=o=>JSON.parse(JSON.stringify(o));
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
const dict=v=>v&&typeof v==='object'&&!Array.isArray(v);
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(v)&&!['constructor','prototype'].includes(v);
function str(v,max=500,empty=false){if(typeof v!=='string'||v.length>max||(!empty&&!v.trim()))throw Error('Ungültiger oder zu langer Text.');return v.trim();}
function parse(raw){
 let s=String(raw||'').trim();
 const m=s.match(/<SCHULCOCKPIT_REPLACEMENT_IMPORT>\s*([\s\S]*?)\s*<\/SCHULCOCKPIT_REPLACEMENT_IMPORT>/);
 if(m)s=m[1];else{const f=s.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);if(f)s=f[1];}
 return validate(JSON.parse(s));
}
function validate(o){
 if(!dict(o)||o.schema!==SCHEMA)throw Error('Unbekanntes Bewertungsraster-Schema.');
 if(!['provided','proposed'].includes(o.origin)||!['none','weighted-grade'].includes(o.resultMode))throw Error('Herkunft oder Ergebnisart fehlt.');
 if(!Array.isArray(o.sections)||!o.sections.length||o.sections.length>20)throw Error('1–20 Bewertungsbereiche erforderlich.');
 const ids=new Set(),take=v=>{if(!id(v)||ids.has(v))throw Error('Bewertungs-IDs müssen eindeutig sein.');ids.add(v);return v;};
 let count=0,sum=0;
 const sections=o.sections.map(g=>{
  if(!dict(g)||!Array.isArray(g.criteria)||!g.criteria.length)throw Error('Leerer Bewertungsbereich.');
  const weight=o.resultMode==='weighted-grade'?g.weight:null;
  if(o.resultMode==='weighted-grade'&&(!Number.isFinite(weight)||weight<=0||weight>100))throw Error('Ungültige Gewichtung.');
  sum+=weight||0;
  const group={id:take(g.id),title:str(g.title,180),weight,criteria:[]};
  group.criteria=g.criteria.map(c=>{
   count++;if(!dict(c))throw Error('Ungültiges Kriterium.');
   const x={id:take(c.id),label:str(c.label,700),shortLabel:str(c.shortLabel||c.label,180),type:c.type,phrases:[]};
   if(c.type==='scale'){
    if(!Array.isArray(c.levels)||c.levels.length<2||c.levels.length>6)throw Error('2–6 Bewertungsstufen erforderlich.');
    const seen=new Set();x.levels=c.levels.map(l=>{if(!dict(l)||!id(l.id)||seen.has(l.id))throw Error('Doppelte oder ungültige Stufe.');seen.add(l.id);return {id:l.id,label:str(l.label,100),shortLabel:str(l.shortLabel||l.label,25)};});
   }else if(c.type==='points'){
    if(!Number.isFinite(c.max)||c.max<=0||c.max>10000)throw Error('Ungültige Maximalpunktzahl.');x.max=c.max;
   }else if(c.type==='checkbox'){if(c.max!==undefined&&c.max!==1)throw Error('Ankreuzkriterien verwenden 0 oder 1.');x.max=1;}else if(c.type!=='text')throw Error('Unbekannter Kriterientyp.');
   if(c.trackPageWork===true){if(!isCheck(x))throw Error('Seiten-Nacharbeit benötigt ein Ankreuz- oder 1-Punkt-Kriterium.');x.trackPageWork=true;}
   if(c.sentenceMinimum!==undefined){
    if(c.sentenceMinimum!==3||x.type!=='points'||x.max!==1||x.trackPageWork)throw Error('Satzanzahl benötigt ein 1-Punkt-Kriterium mit Mindestanzahl 3.');
    x.sentenceMinimum=3;
   }
   if(c.phrases!==undefined){
    if(!Array.isArray(c.phrases)||c.phrases.length>60)throw Error('Zu viele Textbausteine.');
    x.phrases=c.phrases.map(p=>{
     if(!dict(p)||typeof p.level!=='string'||(p.level!==''&&!x.levels?.some(l=>l.id===p.level)))throw Error('Textbaustein ohne gültige Bewertungsstufe.');
     return {level:p.level,text:str(p.text,250)};
    });
   }
   return x;
  });
  if(g.competencyLink!==undefined){
   const l=g.competencyLink;
   if(!dict(l)||!id(l.id)||!Number.isFinite(l.reachedMinPct)||!Number.isFinite(l.partialMinPct)||l.reachedMinPct>100||l.partialMinPct<0||l.partialMinPct>=l.reachedMinPct)throw Error('Ungültige Kompetenzzuordnung oder Schwellen.');
   if(l.presenceId!==undefined&&!group.criteria.some(c=>c.id===l.presenceId&&isPageCheck(c)&&!c.sentenceMinimum))throw Error('Ungültiges Seitenkriterium für Kompetenzzuordnung.');
   const extra=l.extraIds??[];
   if(!Array.isArray(extra)||extra.length>150||new Set(extra).size!==extra.length||extra.some(x=>!id(x)))throw Error('Ungültige zusätzliche Kriterien.');
   const weights=l.weights??{},bonus=l.bonusIds??[],bonusMaxPct=l.bonusMaxPct??10;
   if(l.requireExtraEvidence!==undefined&&(typeof l.requireExtraEvidence!=='boolean'||l.requireExtraEvidence&&!extra.length))throw Error('Zusatznachweis benötigt Kriterien aus anderen Bereichen.');
   if(!dict(weights)||Object.entries(weights).some(([k,w])=>!id(k)||!Number.isFinite(w)||w<=0||w>100))throw Error('Ungültige Kriteriengewichtung.');
   if(!Array.isArray(bonus)||new Set(bonus).size!==bonus.length||bonus.some(x=>!id(x))||!Number.isFinite(bonusMaxPct)||bonusMaxPct<0||bonusMaxPct>100)throw Error('Ungültige Zusatzkriterien.');
   group.competencyLink={id:l.id,text:str(l.text,700),reachedMinPct:l.reachedMinPct,partialMinPct:l.partialMinPct,...(l.presenceId?{presenceId:l.presenceId}:{}),...(extra.length?{extraIds:extra}:{}),...(Object.keys(weights).length?{weights:{...weights}}:{}),...(bonus.length?{bonusIds:bonus,bonusMaxPct}:{}),...(l.requireExtraEvidence?{requireExtraEvidence:true}:{})};
  }
  return group;
 });
 const targets=new Set();
 for(const g of sections.filter(g=>g.competencyLink)){
  const l=g.competencyLink;
  if(targets.has(l.id))throw Error('Eine Kompetenz darf nur einem Bereich zugeordnet werden.');
  targets.add(l.id);
  if((l.extraIds||[]).some(id=>!sections.some(h=>h.id!==g.id&&h.criteria.some(c=>c.id===id&&!isPageCheck(c)&&c.type!=='text'))))throw Error('Zusatzkriterium nicht in einem anderen Bewertungsbereich gefunden.');
  if(!g.criteria.some(c=>c.id!==l.presenceId&&c.type!=='text'&&(!isPageCheck(c)||c.sentenceMinimum||!c.trackPageWork)))throw Error('Kompetenzbereich braucht bewertbare Kriterien.');
  const itemIds=[...g.criteria.filter(c=>c.id!==l.presenceId&&c.type!=='text').map(c=>c.id),...(l.extraIds||[])];
  if([...Object.keys(l.weights||{}),...(l.bonusIds||[])].some(id=>!itemIds.includes(id))||!itemIds.some(id=>!l.bonusIds?.includes(id)))throw Error('Gewichtung/Zusatz muss auf bewertbare Kriterien verweisen; mindestens ein Pflichtkriterium ist erforderlich.');
 }
 if(count>150)throw Error('Maximal 150 Kriterien.');
 if(o.resultMode==='weighted-grade'&&Math.abs(sum-100)>1e-8)throw Error('Gewichtungen müssen zusammen 100 % ergeben.');
 return {schema:SCHEMA,origin:o.origin,title:str(o.title,180),resultMode:o.resultMode,sections};
}
const blank=()=>({values:{},notes:{},sectionNotes:{},grades:{},finalGrade:'',status:'present'});
const record=()=>({schema:RECORD,rev:0,template:null,students:{},library:[]});
function criteria(t){return t.sections.flatMap(g=>g.criteria);}
function isCheck(c){return c.type==='checkbox'||c.type==='points'&&c.max===1;}
function isPageCheck(c){return isCheck(c)&&(c.trackPageWork===true||/seite|faltbuch|vorhanden|vollständigkeit|enthalten/i.test(c.label+' '+c.shortLabel));}
// In linked sections the explicit presence ID identifies the page. A criterion
// asking whether a heading, phrase, etc. is "vorhanden" is not a second page.
// Explicit or numbered additional page checks in older rubrics remain usable.
function isSectionPageCheck(g,c){
 if(c.sentenceMinimum||!isPageCheck(c))return false;
 const presence=g.competencyLink?.presenceId;
 return !presence||presence===c.id||c.trackPageWork===true||/^(?:seite|s\.)\s*\d+/i.test(c.shortLabel);
}
function pageState(c,b){
 if(!isPageCheck(c))return '';
 const v=b.values[c.id],flag=b.pageWork?.[c.id];
 if(flag==='unfinished'&&v===1)return 'unfinished';
 if(flag==='noMakeup'&&v===0)return 'noMakeup';
 if(flag==='excused'&&v===0)return 'excused';
 if(v===0)return 'missing';
 if(v===1)return 'done';
 return validValue(c,v)?'partialPoints':'open';
}
function clearPageWork(b,cid){if(b.pageWork){delete b.pageWork[cid];if(!Object.keys(b.pageWork).length)delete b.pageWork;}}
function setPageWork(c,b,status){
 if(!isPageCheck(c)||!['unfinished','noMakeup','excused'].includes(status))throw Error('Ungültiger Seitenstatus.');
 if(b.pageWork?.[c.id]===status){clearPageWork(b,c.id);delete b.values[c.id];return b;}
 (b.pageWork||={})[c.id]=status;b.values[c.id]=status==='unfinished'?1:0;return b;
}
// Display only the task or page, not the positively worded rubric check.
function reworkDisplayLabels(t){
 // Use the explicitly linked page title, never its rubric question or scoring instructions.
 const sectionTitle=s=>{
  const title=String(s).replace(/^\s*\d+[.)]\s*/,'').trim();
  const m=title.match(/^(.+?)\s+[–—-]\s+.+?\s*\(Faltheft\s+(S\.\s*[^)]+)\)$/i);
  return m?m[1]+' ('+m[2]+')':title.replace(/\(Faltheft\s+(S\.\s*[^)]+)\)/i,'($1)');
 };
 // Unlinked rubrics may check several individual pages in one section. Retain
 // explicit page numbers/objects, but never fall back to the full criterion prose.
 const shortObject=s=>{
  const v=String(s||'').trim().split(/[?;=]/,1)[0].replace(/[!.]+$/,'').replace(/\s+(?:vorhanden(?:\s+und\s+fertig)?|da|enthalten|abgegeben|fertig)$/i,'').trim();
  if(!v||v.length>48||/^(?:seite(?:n)?(?:\s*\/\s*stern)?|stern|bereich|falt(?:heft|buch)(?:teil)?|vollständigkeit)$/i.test(v)||/\b(?:vorhanden|fehlt|da|enthalten|abgegeben)\b/i.test(v))return '';
  return v;
 };
 const items=[];
 for(const g of t.sections){
  const checks=g.criteria.filter(c=>isSectionPageCheck(g,c)),section=sectionTitle(g.title);
  for(const [i,c] of checks.entries()){
   const linked=g.competencyLink?.presenceId===c.id;
   const numbered=[c.shortLabel,c.label].map(shortObject).find(s=>/^(?:seite|s\.|stern|teil)\s*\d+(?:\s*[–-]\s*\d+)?$/i.test(s));
   const short=shortObject(c.shortLabel);
   const specific=!linked&&(numbered||(checks.length>1&&short));
   const label=specific||section;
   items.push({id:c.id,label,section,specific:!!specific,index:i+1,linked});
  }
 }
 const counts=new Map();
 for(const x of items)counts.set(x.label,(counts.get(x.label)||0)+1);
 return new Map(items.map(x=>[x.id,counts.get(x.label)>1&&!x.linked?(x.specific&&x.section!==x.label?x.section+' · '+x.label:x.section+' · Teil '+x.index):x.label]));
}
function sectionGate(g,b){
 const c=g.criteria.find(c=>c.id===g.competencyLink?.presenceId);return c?pageState(c,b):'done';
}
function omittedByPage(g,c,b){
 const gate=sectionGate(g,b);
 // A final absence of the entire linked page supersedes every detail, including
 // checkboxes and legacy one-point criteria erroneously recognized as page checks.
 return c.id!==g.competencyLink?.presenceId&&['excused','noMakeup'].includes(gate)?gate:'';
}
function reworkRows(t,b){
 const rows=[];
 for(const g of t.sections)for(const c of g.criteria){
  if(omittedByPage(g,c,b))continue;
  const state=c.sentenceMinimum&&!b.pageWork?.[c.id]?sentenceCount(b.values[c.id])===null?'open':'done':isSectionPageCheck(g,c)?pageState(c,b):validValue(c,b.values[c.id])?'done':'open';
  if(['missing','unfinished','noMakeup','open'].includes(state))rows.push({id:c.id,section:g.title,label:c.label,state,note:b.notes[c.id]||''});
 }
 return rows;
}
function validValue(c,v){if(c.type==='checkbox')return v===0||v===1;if(c.type==='scale')return c.levels.some(l=>l.id===v);if(c.type==='points')return typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=c.max;return typeof v==='string'&&!!v.trim();}
function grade(v){return ['1','2','3','4','5','6'].includes(v);}
function weighted(t,b){return t.resultMode==='weighted-grade'&&t.sections.every(g=>grade(b.grades[g.id]))?t.sections.reduce((n,g)=>n+Number(b.grades[g.id])*g.weight/100,0):null;}
// V0.33.58: Suggestions only. G/M/S is an explicitly disclosed, non-binding
// linear grade scale; unfamiliar rubrics and incomplete sections stay open.
function roundedGrade(n){return Number.isFinite(n)&&n>=1&&n<=6?String(Math.min(6,Math.floor(n+0.5+1e-9))):'';}
function sectionSuggestion(g,b){
 if(b.status!=='present'||!g.criteria.length)return '';
 const points={G:1,M:3.5,S:6},values=[];
 for(const c of g.criteria){
  if(c.type!=='scale'||c.levels.length!==3||!validValue(c,b.values[c.id]))return '';
  const labels=c.levels.map(l=>String(l.shortLabel).trim().toUpperCase());
  if(new Set(labels).size!==3||!labels.every(l=>own(points,l)))return '';
  const level=c.levels.find(l=>l.id===b.values[c.id]);
  values.push(points[String(level.shortLabel).trim().toUpperCase()]);
 }
 return roundedGrade(values.reduce((a,n)=>a+n,0)/values.length);
}
// V0.33.62: explicit, optional deadline tracking; never a new rubric criterion.
const deliveryDefaults=()=>({enabled:false,bonus:0.05,perDay:0.10,cap:0.50});
function deliveryPolicy(p){
 if(!dict(p)||typeof p.enabled!=='boolean'||!['bonus','perDay','cap'].every(k=>typeof p[k]==='number'&&Number.isFinite(p[k])&&p[k]>=0&&p[k]<=1&&Math.abs(p[k]*100-Math.round(p[k]*100))<1e-7))throw Error('Fristregel: bitte Werte von 0 bis 1 mit höchstens zwei Nachkommastellen eingeben.');
 return {enabled:p.enabled,bonus:p.bonus,perDay:p.perDay,cap:p.cap};
}
function deliveryEntry(v){
 if(!dict(v)||!['onTime','late','excused','missing'].includes(v.status))throw Error('Ungültiger Abgabestatus.');
 if(v.status==='late'&&(!Number.isInteger(v.days)||v.days<1||v.days>3650))throw Error('Bitte 1–3650 anrechenbare Verspätungstage eintragen.');
 return {status:v.status,days:v.status==='late'?v.days:0};
}
function deliveryAdjustment(t,b,p=deliveryDefaults()){
 p=deliveryPolicy(p);const entries=t.sections.map(g=>b.delivery?.[g.id]),complete=entries.every(x=>x&&x.status!=='missing');
 if(!complete)return {complete:false,bonus:0,penalty:0,delta:null};
 const bonus=Math.min(p.cap,entries.filter(x=>x.status==='onTime').length*p.bonus);
 const penalty=Math.min(p.cap,entries.reduce((n,x)=>n+(x.status==='late'?x.days*p.perDay:0),0));
 return {complete:true,bonus,penalty,delta:Math.round((penalty-bonus)*100)/100};
}
function gradeSuggestions(t,b,policy=deliveryDefaults()){
 const sections={};
 if(t.resultMode!=='weighted-grade'||b.status!=='present')return {sections,weighted:null,finalGrade:'',canApply:false};
 for(const g of t.sections){const s=sectionSuggestion(g,b);if(s)sections[g.id]=s;}
 const effective={...sections,...b.grades};
 const weight=weighted(t,{...b,grades:effective}),timing=deliveryAdjustment(t,b,policy);
 const adjusted=weight===null||policy.enabled&&!timing.complete?null:Math.max(1,Math.min(6,weight+(policy.enabled?timing.delta:0)));
 const finalGrade=roundedGrade(adjusted===null?NaN:adjusted);
 return {sections,weighted:weight,adjusted,timing,finalGrade,canApply:t.sections.some(g=>!grade(b.grades[g.id])&&own(sections,g.id))||(!grade(b.finalGrade)&&!!finalGrade)};
}
function applySuggestions(t,b,policy=deliveryDefaults()){
 const s=gradeSuggestions(t,b,policy);
 for(const g of t.sections)if(!grade(b.grades[g.id])&&own(s.sections,g.id))b.grades[g.id]=s.sections[g.id];
 if(!grade(b.finalGrade)&&s.finalGrade)b.finalGrade=s.finalGrade;
 return b;
}
// The existing one-point value stays compatible: 1 = at least three, 0 = old
// "no", count unknown. Fractions represent one or two sentences, not extra points.
function sentenceCount(v){return v===1?3:v===1/3?1:v===2/3?2:null;}
function competencyNotRated(t,g,b){
 const l=g.competencyLink;if(!l)return false;
 if(sectionGate(g,b)==='excused')return true;
 return !!l.requireExtraEvidence&&t.sections.filter(h=>h.id!==g.id&&h.criteria.some(c=>l.extraIds.includes(c.id))).every(h=>sectionGate(h,b)==='excused');
}
function competencyProposal(t,g,b){
 const l=g.competencyLink;if(!l||b.status!=='present')return null;
 const page=sectionGate(g,b);
 if(page==='noMakeup')return {status:'NNE',pct:0,reason:'Keine Nacharbeit · nicht bearbeitet'};
 if(page!=='done')return null;
 if(competencyNotRated(t,g,b))return null;
 const items=[...g.criteria.filter(c=>c.id!==l.presenceId&&c.type!=='text').map(c=>({c,h:g})),...(l.extraIds||[]).map(id=>{const h=t.sections.find(s=>s.criteria.some(c=>c.id===id));return {h,c:h.criteria.find(c=>c.id===id)};})];
 let total=0,baseWeight=0,bonusTotal=0,bonusWeight=0,n=0;
 for(const {c,h} of items){
  const gate=sectionGate(h,b),w=l.weights?.[c.id]??1,bonus=l.bonusIds?.includes(c.id);
  if(gate==='excused')continue;
  if(gate!=='done'&&gate!=='noMakeup')return null;
  let points=0;
  if(gate==='done'){
   const v=b.values[c.id];if(!validValue(c,v))return null;
   if(c.sentenceMinimum){if(sentenceCount(v)===null)return null;points=v;}
   else if(c.type==='scale'){const level=c.levels.find(x=>x.id===v),k=String(level.shortLabel).toUpperCase();if(!['E','TE','NNE'].includes(k))return null;points=({E:1,TE:0.5,NNE:0})[k];}
   else if(isCheck(c)||c.type==='points')points=v/c.max;
   else return null;
  }
  if(bonus){bonusTotal+=points*w;bonusWeight+=w;}else{total+=points*w;baseWeight+=w;}
  n++;
 }
 if(!baseWeight)return null;
 const pct=Math.min(100,total/baseWeight*100+(bonusWeight?bonusTotal/bonusWeight*(l.bonusMaxPct??10):0));
 return {status:pct+1e-9>=l.reachedMinPct?'E':pct+1e-9>=l.partialMinPct?'TE':'NNE',pct,n,reason:''};
}
function competencyRows(t,students,roster,catalog){
 if(!t)return [];
 const valid=new Map(catalog.map(c=>[c.id,c.text])),rows=[];
 for(const s of roster){
  if(s.learningSupport||s.participatesV258===false||!own(students,s.id))continue;
  const b=students[s.id];
  for(const g of t.sections){const l=g.competencyLink;if(!l||valid.get(l.id)!==l.text)continue;const p=competencyProposal(t,g,b);if(p)rows.push({...p,studentId:s.id,competencyId:l.id,sectionId:g.id,sectionTitle:g.title});}
 }
 return rows;
}
function progress(t,b){
 const all=criteria(t),n=t.sections.reduce((sum,g)=>sum+g.criteria.filter(c=>omittedByPage(g,c,b)||validValue(c,b.values[c.id])&&(!c.sentenceMinimum||sentenceCount(b.values[c.id])!==null||!!b.pageWork?.[c.id])).length,0);
 const pending=reworkRows(t,b).filter(r=>r.state==='missing'||r.state==='unfinished').length;
 const complete=b.status==='present'&&n===all.length&&!pending&&(t.resultMode!=='weighted-grade'||(weighted(t,b)!==null&&grade(b.finalGrade)));
 return {n,total:all.length,pending,complete,started:n>0||Object.values(b.notes).some(Boolean)||Object.values(b.sectionNotes).some(Boolean)||Object.values(b.grades).some(Boolean)||!!b.finalGrade};
}
function normalized(s){return String(s||'').trim().toLocaleLowerCase('de-DE').replace(/\s+/g,' ');}
function addPhrase(lib,c,level,text,generic=false){
 text=str(text,250);const tag=generic?'':normalized(c.label);
 const l={tag,level:generic?'':String(level||''),levelLabel:generic?'':normalized(c.levels?.find(x=>x.id===level)?.label||''),text,count:0};
 if(lib.some(p=>p.tag===l.tag&&p.levelLabel===l.levelLabel&&normalized(p.text)===normalized(text)))return lib;
 if(lib.length>=1500)throw Error('Textbaustein-Speicher voll.');
 return [...lib,l];
}
function suggestions(c,level,lib){
 const label=normalized(c.levels?.find(x=>x.id===level)?.label||''),tag=normalized(c.label);
 const saved=lib.filter(p=>!p.tag||(p.tag===tag&&(!p.levelLabel||p.levelLabel===label))).sort((a,b)=>(b.count||0)-(a.count||0));
 const out=[],seen=new Set();
 for(const p of [...saved,...c.phrases.filter(p=>!p.level||p.level===level)]){const k=normalized(p.text);if(!seen.has(k)){seen.add(k);out.push(p);}}
 return out;
}
function validateRecord(r){
 if(!dict(r)||r.schema!==RECORD||!Number.isSafeInteger(r.rev)||r.rev<0||!dict(r.students)||!Array.isArray(r.library)||r.library.length>1500)throw Error('Ungültiges privates Raster-Backup.');
 const t=r.template===null?null:validate(r.template);
 if(!t&&Object.keys(r.students).length)throw Error('Bewertungen ohne Raster.');
 const all=t?criteria(t):[],groups=t?.sections||[],students={};
 for(const [sid,b] of Object.entries(r.students)){
  if(!id(sid)||!dict(b)||!['present','missing','excluded'].includes(b.status)||!dict(b.values)||!dict(b.notes)||!dict(b.sectionNotes)||!dict(b.grades))throw Error('Ungültiger Bewertungsdatensatz.');
  const next=blank();next.status=b.status;
  for(const [k,v] of Object.entries(b.values)){const c=all.find(x=>x.id===k);if(!c||!validValue(c,v))throw Error('Ungültiger Bewertungswert.');next.values[k]=v;}
  for(const [k,v] of Object.entries(b.notes)){if(!all.some(x=>x.id===k))throw Error('Unbekannter Bemerkungsschlüssel.');next.notes[k]=str(v,4000,true);}
  for(const [k,v] of Object.entries(b.sectionNotes)){if(!groups.some(x=>x.id===k))throw Error('Unbekannter Bereich.');next.sectionNotes[k]=str(v,4000,true);}
  for(const [k,v] of Object.entries(b.grades)){if(t.resultMode!=='weighted-grade'||!groups.some(x=>x.id===k)||!grade(v))throw Error('Ungültige Teilnote.');next.grades[k]=v;}
  if(b.finalGrade!==''&&(t.resultMode!=='weighted-grade'||!grade(b.finalGrade)))throw Error('Ungültige Gesamtnote.');
  if(b.pageWork!==undefined){
   if(!dict(b.pageWork))throw Error('Ungültige Seitenstatus.');
   next.pageWork={};
   for(const [k,v] of Object.entries(b.pageWork)){
    const c=all.find(x=>x.id===k);
    if(!c||!isPageCheck(c)||!['unfinished','noMakeup','excused'].includes(v)||next.values[k]!==(v==='unfinished'?1:0))throw Error('Seitenstatus passt nicht zum Kriterium.');
    next.pageWork[k]=v;
   }
  }
  if(b.delivery!==undefined){
   if(!dict(b.delivery))throw Error('Ungültige Abgabehistorie.');
   next.delivery={};
   for(const [k,v] of Object.entries(b.delivery)){if(!groups.some(x=>x.id===k))throw Error('Unbekannter Abgabebereich.');next.delivery[k]=deliveryEntry(v);}
  }
  next.finalGrade=b.finalGrade;students[sid]=next;
 }
 const library=r.library.map(p=>{if(!dict(p)||!Number.isSafeInteger(p.count)||p.count<0)throw Error('Ungültiger Textbaustein.');return {tag:str(p.tag,700,true),level:str(p.level,80,true),levelLabel:str(p.levelLabel,100,true),text:str(p.text,250),count:p.count};});
 const out={schema:RECORD,rev:r.rev,template:t,students,library};
 if(r.deliveryPolicy!==undefined)out.deliveryPolicy=deliveryPolicy(r.deliveryPolicy);
 if(r.revisionsV3371!==undefined){
  if(!Array.isArray(r.revisionsV3371)||r.revisionsV3371.length>20)throw Error('Ungültiges Rasterarchiv.');
  out.revisionsV3371=r.revisionsV3371.map(h=>{
   if(!dict(h)||!dict(h.snapshot)||own(h.snapshot,'revisionsV3371'))throw Error('Ungültige archivierte Fassung.');
   return {at:str(h.at,40),snapshot:validateRecord(h.snapshot)};
  });
 }
 return out;
}
// V3371: retain unchanged assessment values by stable ID and exact semantic definition.
function revisionPlan(r,proposed){
 const old=r.template,next=validate(proposed);
 if(!old)throw Error('Kein bestehendes Raster.');
 if(old.resultMode!==next.resultMode)throw Error('Ergebnisart darf bei einer laufenden Bewertung nicht geändert werden.');
 if(old.sections.some(g=>!next.sections.some(n=>n.id===g.id&&n.weight===g.weight)))throw Error('Bestehende Bereiche und Gewichte müssen erhalten bleiben.');
 if(next.resultMode==='weighted-grade'&&next.sections.length!==old.sections.length)throw Error('Gewichtete Bereiche müssen unverändert bleiben.');
 const indexed=t=>new Map(t.sections.flatMap(g=>g.criteria.map(c=>[c.id,{c,g}])));
 const a=indexed(old),b=indexed(next),kept=[],changed=[],removed=[],added=[];
 const signature=x=>JSON.stringify([x.g.id,x.c.label,x.c.type,x.c.max??null,isPageCheck(x.c),x.c.levels?.map(l=>[l.id,l.label])||[]]);
 for(const [id,x] of a){
  const y=b.get(id),same=y&&signature(x)===signature(y);
  if(isPageCheck(x.c)&&!same)throw Error('Seitenkriterium „'+x.c.label+'“ muss mit seiner ID, Bedeutung, Bewertungsart und seinem Bereich erhalten bleiben, damit die Nacharbeit unverändert bleibt.');
  if(same)kept.push(id);else if(y)changed.push(id);else removed.push(id);
 }
 for(const id of b.keys())if(!a.has(id))added.push(id);
 const affected=new Set([...changed,...removed]),students=Object.values(r.students);
 const count=ids=>students.reduce((n,s)=>n+ids.filter(id=>own(s.values,id)||own(s.notes,id)).length,0);
 return {template:next,kept,changed,removed,added,retainedEntries:count(kept),archivedEntries:count([...affected]),hasGrades:students.some(s=>Object.keys(s.grades).length||s.finalGrade)};
}
function revise(r,proposed,at){
 const old=validateRecord(r),p=revisionPlan(old,proposed);
 if((old.revisionsV3371||[]).length>=20)throw Error('Rasterarchiv hat 20 Fassungen erreicht. Bitte private Sicherung erstellen; keine Fassung wird automatisch gelöscht.');
 const snapshot=clone(old);delete snapshot.revisionsV3371;
 const next=clone(old);next.template=p.template;
 for(const s of Object.values(next.students))for(const id of [...p.changed,...p.removed]){delete s.values[id];delete s.notes[id];}
 next.revisionsV3371=[...(old.revisionsV3371||[]),{at,snapshot}];
 return validateRecord(next);
}
function pages(t,w,h){
 const wide=w>=970,rows=h>=650?7:h>=520?5:3;
 const chunks=t.sections.flatMap(g=>{const out=[];for(let i=0;i<g.criteria.length;i+=rows)out.push({group:g,criteria:g.criteria.slice(i,i+rows),last:i+rows>=g.criteria.length});return out;});
 const out=[];for(let i=0;i<chunks.length;i+=wide?2:1)out.push(chunks.slice(i,i+(wide?2:1)));return out;
}
return {SCHEMA,RECORD,clone,own,parse,validate,blank,record,criteria,isCheck,isPageCheck,isSectionPageCheck,pageState,clearPageWork,setPageWork,reworkRows,reworkDisplayLabels,sectionGate,omittedByPage,validValue,weighted,gradeSuggestions,applySuggestions,deliveryDefaults,deliveryPolicy,deliveryEntry,deliveryAdjustment,progress,addPhrase,suggestions,validateRecord,revisionPlan,revise,sentenceCount,competencyProposal,competencyNotRated,competencyRows,pages};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SC_REPLACEMENT_V3356;
if(typeof window!=='undefined')window.SchulcockpitReplacementV3356=SC_REPLACEMENT_V3356;

