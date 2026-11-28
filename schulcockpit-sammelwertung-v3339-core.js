/* V0.33.39: lossless *rubric* consolidation before grading; never distribute totals. */
(function(root){
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const digital=i=>['classtime','classtime_bonus'].includes(i?.source);
const max=i=>Number(i.source==='classtime_bonus'?i.bonusMax:i.regularMax);
const fields=['scores','paperScores','bonusScores','gradingOverridesV267','scoreSourcesV211','bonusOriginsV213','groupReviewV3338'];
const present=v=>v!==null&&v!==undefined&&v!=='';
function hasValues(p,ids){
 const set=new Set(ids);
 for(const f of fields)for(const row of Object.values(p?.[f]||{}))
  if(Object.entries(row||{}).some(([id,v])=>set.has(id)&&present(v)))return true;
 for(const attempts of Object.values(p?.examAttemptsV300||{}))for(const attempt of attempts||[])
  for(const f of fields)if(Object.entries(attempt?.data?.[f]||{}).some(([id,v])=>set.has(id)&&present(v)))return true;
 return false;
}
function checkGroup(items,column,all,priv){
 const ids=items.map(i=>i.id),first=items[0];
 if(items.length<2)throw Error('Mindestens zwei Teilaufgaben derselben Q-Frage auswählen.');
 if(!first.competencyId||items.some(i=>i.competencyId!==first.competencyId))
  throw Error(column.label+': verschiedene oder ungeklärte Prüfkompetenzen. Nur echte Lückenpunkte zuordnen.');
 if(items.some(i=>i.source!==first.source||!!i.bonusInsteadV260!==!!first.bonusInsteadV260||i.partialBonusV267||
    (i.learningAreaV267||'')!==(first.learningAreaV267||'')||i.groupedOriginalItemsV3339||
    i.taskGroupId||(i.dependsOnItemIds||[]).length))
  throw Error(column.label+': unterschiedliche Wertungsart, Lernbereiche oder Aufgabenabhängigkeiten. Nicht zusammenfassen.');
 if(all.some(i=>!ids.includes(i.id)&&(i.dependsOnItemIds||[]).some(id=>ids.includes(id))))throw Error(column.label+': andere Aufgabe hängt hiervon ab.');
 if(hasValues(priv,ids))throw Error(column.label+': Teilaufgaben haben bereits gespeicherte Punkte, Regeln oder Historie. Nicht zusammenfassen; einzelne Lücken verwenden.');
 const total=items.reduce((s,i)=>s+max(i),0);
 if(items.some(i=>!Number.isFinite(max(i))||max(i)<=0)||!Number.isFinite(column.max)||Math.abs(total-column.max)>1e-8)
  throw Error(column.label+': die Summe der ursprünglichen Teilaufgaben muss genau '+column.max+' P. ergeben.');
 const item={...clone(first),label:'Sammelaufgabe: '+(first.label||first.id)+' + '+(items.length-1)+' Teilaufgaben',
  taskText:items.map(i=>(i.label||i.id)+(i.taskText?'\n'+i.taskText:'')).join('\n\n'),
  regularMax:first.source==='classtime_bonus'?0:total,bonusMax:first.source==='classtime_bonus'?total:0,
  groupedOriginalItemsV3339:clone(items),groupedQuestionV3339:{label:column.label,max:total}};
 delete item.classtimeAliases;
 return {column,ids,keep:first.id,item};
}
function prepare(items,columns,mapping,priv){
 const byCol=new Map();
 for(const i of items.filter(digital)){
  const raw=mapping?.[i.id];if(raw===null||raw===undefined||raw==='')continue;
  const col=columns.find(c=>String(c.index)===String(raw));if(!col)continue;
  if(!byCol.has(col.index))byCol.set(col.index,{col,rows:[]});byCol.get(col.index).rows.push(i);
 }
 const groups=[...byCol.values()].filter(g=>g.rows.length>1).map(g=>checkGroup(g.rows,g.col,items,priv));
 if(!groups.length)throw Error('Wähle für mindestens zwei zusammengehörige Teilaufgaben dieselbe Q-Spalte.');
 const replacements=new Map(groups.map(g=>[g.keep,g.item])),removed=new Set(groups.flatMap(g=>g.ids.filter(id=>id!==g.keep)));
 return {groups,items:items.filter(i=>!removed.has(i.id)).map(i=>replacements.get(i.id)||i)};
}
function restore(items,id,priv){
 const it=items.find(i=>i.id===id),original=it?.groupedOriginalItemsV3339;
 if(!Array.isArray(original)||original.length<2)throw Error('Keine gesicherte ursprüngliche Teilaufgabenstruktur.');
 const ids=original.map(i=>i.id);
 if(ids[0]!==id||new Set(ids).size!==ids.length||items.some(i=>i.id!==id&&ids.includes(i.id))||hasValues(priv,ids))
  throw Error('Teilaufgaben haben bereits gespeicherte Werte oder widersprüchliche IDs. Nicht zurücksetzen.');
 return {groups:[{ids,keep:null}],items:items.flatMap(i=>i.id===id?clone(original):[i])};
}
function cleanMapping(mapping,groups,assign=false){
 const out={...(mapping||{})};
 for(const g of groups){for(const id of g.ids)delete out[id];if(assign&&g.keep)out[g.keep]=g.column.index;}
 return out;
}
const api={hasValues,prepare,restore,cleanMapping};
root.SchulcockpitAggregateV3339Core=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
