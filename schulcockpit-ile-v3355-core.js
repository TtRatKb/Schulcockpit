/* V0.33.55 – ILE programme wording supplied by teacher, 2026-12-05.
 * Scope: school year 2026/27, first semester. Separate from house curriculum.
 */
const SC_ILE_V3355=(function(){
'use strict';
const texts={
 m5:[
 'Du kannst die Addition und Subtraktion anwenden und sie zum Lösen von Sachproblemen nutzen.',
 'Du kannst die Multiplikation und Division anwenden und sie zum Lösen von Sachproblemen nutzen.',
 'Du kannst die Rundungs- und Rechenregeln zum vorteilhaften Rechnen nutzen.',
 'Du kannst Diagramme deuten.',
 'Du kannst Daten auswerten und in Schaubildern darstellen.',
 'Du kannst Kenngrößen bestimmen und deuten.',
 'Du kannst mathematische Werkzeuge (Lineal) sorgfältig anwenden.',
 'Du kannst Lösungen/ Lösungswege übersichtlich darstellen, sie auf Richtigkeit überprüfen und angemessen präsentieren.',
 'Du kannst in Einzel-, Partner- bzw. Gruppenarbeit ergebnisorientiert arbeiten.'
 ],
 r5:[
 'Du kannst biblische Erzählungen von Vertrauen und Angst benennen.',
 'Du kannst erläutern, was dich im Leben unterstützt und wie du andere unterstützen kannst.',
 'Du kannst eigene Zukunftsvorstellungen beschreiben und dich mit den Ansprüchen biblischer Friedensverheißungen auseinandersetzen.',
 'Du kannst Aufbau und Bedeutung Heiliger Schriften erklären.',
 'Du kannst existenzielle Herausforderungen benennen.',
 'Du kannst biblische Texte kreativ gestalten.'
 ],
 r6:[
 'Du kannst Besonderheiten der evangelischen und der katholischen Kirche benennen.',
 'Du kannst Gemeinsamkeiten der evangelischen und katholischen Glaubensausrichtung erklären.',
 'Du kannst liturgische Gegenstände benennen und zuordnen.',
 'Du kannst die Bedeutung von Reformationstag, Advent und Weihnachten erklären.',
 'Du kannst deine Arbeitsergebnisse angemessen vorstellen.',
 'Du kannst Bilder beschreiben und im Ansatz interpretieren.',
 'Du kannst deine Erfahrungen im Umgang mit Weihnachten in verschiedenen Formen ausdrücken, wie Standbilder, Collagen, Rollenspiele.'
 ],
 r7:[
 'Du kannst dir selbstständig Informationen zu einem thematischen Schwerpunkt beschaffen.',
 'Du kannst deinen Mitschüler*innen wichtige Informationen vorstellen.',
 'Du kannst den Ablauf der Reformationsgeschichte beschreiben.',
 'Du kannst die Bedeutung der Reformationsgeschichte für die evangelische Kirche erklären.',
 'Du kannst dich kritisch mit der Reformation auseinandersetzen.',
 'Du kannst erläutern, wie das Gewissen durch Erziehung und Umwelt entwickelt wird.',
 'Du kannst Dilemmasituationen begründet beurteilen.',
 'MPK: Du kannst eine digitale Mappe mit dem Programm Goodnotes in übersichtlicher Form führen.'
 ]};
const sources={m5:'11.13.02',r5:'11.13.21',r6:'11.13.43',r7:'11.13.58'};
const year='2026/27',statuses=['E','TE','NNE','NB','ENTW','open'];
function catalog(subject,grade,schoolYear){
 if(schoolYear!==year)return [];
 const s=String(subject||'').toLowerCase(),k=(s.includes('mathe')?'m':s.includes('relig')||s.trim()==='cru'?'r':'')+String(grade);
 return (texts[k]||[]).map((text,i)=>({id:'ile-2627-h1-'+k+'-'+String(i+1).padStart(2,'0'),text,topicTitle:'ILE · 1. Halbjahr',source:'ILE-Screenshot 2026-12-05 '+sources[k],schoolYear:year,semester:1}));
}
function isId(id){return Object.keys(texts).some(k=>texts[k].some((_,i)=>id==='ile-2627-h1-'+k+'-'+String(i+1).padStart(2,'0')));}
function norm(s){return String(s||'').normalize('NFC').trim().toLowerCase().replace(/^du kannst\s+/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ');}
function exact(text,cat){
 const matches=cat.filter(c=>norm(c.text)===norm(text));return matches.length===1?matches[0].id:'';
}
function link(exam,variantKey,r,fingerprint){
 return (exam.ileRubricLinksV3355||[]).find(x=>x.variantKey===variantKey&&x.rubricId===r.id&&x.fingerprint===fingerprint(r))||null;
}
function target(exam,variantKey,r,cat,fingerprint,courseMap={},houseTarget=''){
 const m=link(exam,variantKey,r,fingerprint);
 if(m)return cat.some(c=>c.id===m.competencyId)?m.competencyId:'';
 const mapped=courseMap[houseTarget];if(mapped&&cat.some(c=>c.id===mapped))return mapped;
 return exact(r.text,cat);
}
function setLink(exam,row,id,cat){
 if(row.examId!==exam.id||typeof id!=='string'||(id&&!cat.some(c=>c.id===id)))throw Error('Ungültige ILE-Zuordnung.');
 return [...(exam.ileRubricLinksV3355||[]).filter(x=>x.variantKey!==row.variantKey||x.rubricId!==row.rubricId),{variantKey:row.variantKey,rubricId:row.rubricId,fingerprint:row.fingerprint,competencyId:id}];
}
function inSemester(date){return typeof date==='string'&&date>='2026-08-01'&&date<='2027-01-31';}
return {catalog,isId,statuses,exact,link,target,setLink,inSemester};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SC_ILE_V3355;
