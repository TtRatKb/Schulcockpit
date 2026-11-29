/* V0.33.46 – local identity presentation and safe repair of verified unanswered tasks. */
(function(){
'use strict';
const fields='[data-v210-grid-score],[data-v3316-score]';
function linkedName(student,record){
 if(!student?.classStudentId||!record?.roster)return '';
 const matches=record.roster.filter(x=>x.id===student.classStudentId);
 return matches.length===1?String(matches[0].name||'').trim():'';
}
const rec=()=>typeof v235Current==='function'?v235Current():null;
const priorReport=v200StudentReport;
v200StudentReport=function(p,an,student){
 const report=priorReport(p,an,student),name=linkedName(student,rec());
 return name&&report?.student?{...report,student:{...report.student,name}}:report;
};
const priorPrint=v234PrintName;
v234PrintName=function(report){
 const st=(v200Eval?.privateData?.roster||[]).find(x=>x.id===report?.student?.id);
 return linkedName(st,rec())||priorPrint(report);
};
const priorNameEditor=v234NameEditor;
v234NameEditor=function(p){
 const html=priorNameEditor(p),root=document.createElement('div');root.innerHTML=html;
 const el=root.querySelector('[data-v234-print-name]'),st=(p?.roster||[]).find(x=>x.id===el?.dataset.v234Student),name=linkedName(st,rec());
 if(name&&el){el.value=name;el.setAttribute('value',name);el.readOnly=true;el.removeAttribute('data-v234-print-name');const note=root.querySelector('.v234-name-editor small');if(note)note.textContent='Verbindlicher Name aus der verknüpften Klassenliste.';}
 return root.innerHTML;
};
function markNames(p){
 const record=rec();if(!record)return;
 const byId=new Map((p?.roster||[]).map(x=>[x.id,x]));
 for(const row of document.querySelectorAll('.v221-matrix tbody tr')){
  const el=row.querySelector(fields),key=el?.dataset.v210GridScore||el?.dataset.v3316Score||'',sep=key.indexOf('|');
  const student=byId.get(key.slice(0,sep)),name=linkedName(student,record),cell=row.querySelector('.v221-person');
  if(!name||!cell)continue;
  const title=cell.querySelector('strong');if(title)title.textContent=name;
  cell.title=name;
 }
}
function planZeros(p,an){
 const ct=p?.classtime,core=window.SchulcockpitGroupedV3338;
 if(!ct?.reviewedV210||!ct.detection?.verifiedV210||!an?.items||!core)return [];
 const cols=v200QuestionColumns(ct),byIndex=new Map(cols.map(c=>[String(c.index),c])),mapping=ct.mapping||{};
 const items=an.items.filter(i=>['classtime','classtime_bonus'].includes(i.source));
 const split=core.plan(items,cols,mapping,ct.groupPartsV3338||{});if(!split.ok)return [];
 const counts=new Map();for(const i of split.direct){const k=String(mapping[i.id]);counts.set(k,(counts.get(k)||0)+1);}
 const rows=ct.detection.studentRows||[],result=[];
 for(const st of p.roster||[]){
  if((p.participationV210?.[st.id]||'present')!=='present'||(p.activeVariantV300?.[st.id]||'standard')!=='standard'||p.examFileV317?.[st.id]||st.rowIndex==null)continue;
  if((p.makeupBatchesV300||[]).some(b=>b.importedAt&&Object.values(b.linksV300||{}).includes(st.id)))continue;
  const matches=rows.filter(r=>r.rowIndex===st.rowIndex&&v200Norm(r.name)===v200Norm(st.name));if(matches.length!==1)continue;
  const src=matches[0],rawRow=ct.parsed?.sheets?.[ct.detection.sheetIndex]?.rows?.[src.rowIndex]||[];
  for(const it of split.direct){
   const col=byIndex.get(String(mapping[it.id])),key=it.source==='classtime_bonus'?'bonusScores':'scores';
   if(!col||counts.get(String(col.index))!==1||it.excludedV3338||p.gradingOverridesV267?.[st.id]?.[it.id]?.mode==='exclude'||ct.regradeV336?.[it.id])continue;
   if(Number(col.max)!==Number(it.source==='classtime_bonus'?it.bonusMax:it.regularMax))continue;
   const current=p[key]?.[st.id]?.[it.id];
   const origin=key==='scores'?p.scoreSourcesV211?.[st.id]?.[it.id]:p.bonusOriginsV213?.[st.id]?.[it.id];
   if(current!==null&&current!==undefined&&String(current).trim()!==''||origin==='manual'||origin==='excel-makeup-v300')continue;
   if(core.verifiedUnanswered(ct.parsed,ct.detection,col,src,rawRow[col.index]))result.push({studentId:st.id,itemId:it.id,key});
  }
 }
 return result;
}
let busy=false;
async function repair(){
 if(busy)return;
 const p=v200Eval?.privateData,an=v200EvalAnalysis(),id=v200Eval?.assessmentId;
 if(!p||!an)return;
 const entries=planZeros(p,an);
 if(!entries.length){alert('Keine eindeutig unbeantworteten, noch offenen digitalen Aufgaben gefunden.');return;}
 if(!confirm(entries.length+' eindeutig unbeantwortete digitale Aufgabe(n) mit 0 Punkten ergänzen? Vorhandene Punkte, Papieraufgaben und ungeklärte Antworten bleiben unverändert.'))return;
 busy=true;
 try{
  if(typeof v221Queue==='function'&&typeof v221SaveAllVisible==='function'){
   if(!await v221Queue(v221SaveAllVisible))throw Error('Bitte zuerst die offenen Eingaben prüfen.');
  }
  const current=v200Eval?.privateData;
  if(v200Eval?.assessmentId!==id||!current)throw Error('Prüfung gewechselt.');
  const latest=planZeros(current,v200EvalAnalysis()),approved=new Set(entries.map(x=>JSON.stringify(x)));
  const next=structuredClone(current);
  let count=0;
  for(const x of latest){
   if(!approved.has(JSON.stringify(x)))continue;
   (next[x.key]||={});(next[x.key][x.studentId]||={})[x.itemId]=0;
   const origins=x.key==='scores'?'scoreSourcesV211':'bonusOriginsV213';
   (next[origins]||={});(next[origins][x.studentId]||={})[x.itemId]='unanswered';
   count++;
  }
  if(count){await v200PrivatePut(next);v200Eval.privateData=next;render();}
  alert(count+' fehlende digitale Bewertung(en) mit 0 ergänzt.');
 }catch(e){alert('Nicht übernommen: '+(e.message||e));}
 finally{busy=false;}
}
const priorWire=wire;
wire=function(){
 priorWire();
 if(view!=='evaluation'||v200Eval?.step!==4)return;
 const p=v200Eval.privateData;
 markNames(p);
 const a=v200Assessment(v200Eval.assessmentId);
 if((window.SchulcockpitExamTabsV338?.activeKind(a)||'standard')!=='standard')return;
 const target=document.querySelector('.v3320-overview');
 if(!target||target.querySelector('[data-v3346-repair]')||!p?.classtime?.reviewedV210)return;
 const button=document.createElement('button');button.type='button';button.className='secondary small';button.dataset.v3346Repair='';
 button.textContent='Unbeantwortete Classtime-Aufgaben ergänzen';
 button.addEventListener('click',()=>void repair());target.append(button);
};
const previous=render;
render=function(){previous();const brand=document.querySelector('.brand small');if(brand)brand.textContent=state.settings.schoolYear+' · V0.33.46';};
window.SchulcockpitCorrectionV3346={linkedName,planZeros};
render();
})();
