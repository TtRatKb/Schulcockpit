'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../schulcockpit-notenspiegel-v3320-core.js');
const D=require('../schulcockpit-aufgabenabhaengigkeiten-v3338-core.js');

const analysis={competencies:[{id:'K',text:'Kompetenz'}],items:[
 {id:'A',label:'Grundlage',source:'paper',regularMax:5,competencyId:'K'},
 {id:'B',label:'Transfer',source:'paper',regularMax:5,competencyId:'K',dependsOnItemIds:['A']}
]};
const roster=Array.from({length:10},(_,i)=>({id:'s'+i,name:'Synthetisch '+i}));
const priv={roster,paperScores:{},scores:{},bonusScores:{},gradingOverridesV267:{},participationV210:{}};
for(let i=0;i<10;i++)priv.paperScores['s'+i]={A:i<7?5:0,B:i<7?5:0};
const reports=roster.map(student=>({student})),scoreFor=(p,id,it)=>p.paperScores[id]?.[it.id];

test('configurable warning threshold is strict and accepts zero',()=>{
 const args={reports,analysis,priv,scale:[91,81,66,50,25],scoreFor,grade:8};
 assert.equal(C.summary({...args,warningThreshold:30}).warning,false);
 assert.equal(C.summary({...args,warningThreshold:29}).warning,true);
 assert.equal(C.summary({...args,warningThreshold:0}).warningThreshold,0);
});

test('non-evaluation preview keeps scores and reports dependent tasks',()=>{
 const before=structuredClone(priv.paperScores),draft=C.rule(analysis,'A',{mode:'exclude'},priv);
 assert.equal(C.mode(draft.item),'exclude');
 assert.deepEqual(draft.dependencyWarnings,['Abhängige Teilaufgabe: Transfer']);
 assert.deepEqual(priv.paperScores,before);
 assert.equal(draft.regularMax,5);
});

test('dependency delta rejects foreign IDs and cycles without mutation',()=>{
 const before=structuredClone(analysis),wrap=x=>'<SCHULCOCKPIT_TASK_DEPENDENCIES>'+JSON.stringify(x)+'</SCHULCOCKPIT_TASK_DEPENDENCIES>';
 const ok=D.parse(wrap({schema:'schulcockpit.task-dependencies.v1',items:[{id:'A',taskGroupId:'g'},{id:'B',taskGroupId:'g',dependsOnItemIds:['A']}]}),analysis);
 assert.deepEqual(ok.analysis.items[1].dependsOnItemIds,['A']);assert.deepEqual(analysis,before);
 assert.throws(()=>D.parse(wrap({schema:'schulcockpit.task-dependencies.v1',items:[{id:'B',dependsOnItemIds:['X']}]}),analysis),/fremde/);
 assert.throws(()=>D.parse(wrap({schema:'schulcockpit.task-dependencies.v1',items:[{id:'A',dependsOnItemIds:['B']},{id:'B',dependsOnItemIds:['A']}]}),analysis),/Zyklische/);
});
