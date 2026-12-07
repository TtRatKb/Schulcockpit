'use strict';const assert=require('node:assert/strict'),D=require('../schulcockpit-delta-v3337-core.js');
const lesson={id:'l1',classId:'r5',date:'2026-11-30',slot:1,planReference:{unitId:'u1'},teacherChoiceV3331:{chosenAt:'x'}};
const raw=x=>'<SCHULCOCKPIT_LESSON_DELTA>\n'+JSON.stringify(x)+'\n</SCHULCOCKPIT_LESSON_DELTA>';
const pkg={schema:'schulcockpit.lesson-delta.v1',lessonId:'l1',classId:'r5',baseToken:D.lessonToken(lesson),changes:{title:'Bibel',summary:'Texte vergleichen',competencyIds:['c1']}};
assert.equal(D.lessonPreview(raw(pkg),lesson,[{id:'c1'}]).ready,true);
assert.equal(D.lessonPreview(raw({...pkg,baseToken:'old'}),lesson,[{id:'c1'}]).ready,false);
assert.equal(D.lessonPreview(raw({...pkg,lessonId:'other'}),lesson,[{id:'c1'}]).ready,false);
assert.equal(D.lessonPreview(raw({...pkg,changes:{...pkg.changes,competencyIds:['invented']}}),lesson,[{id:'c1'}]).ready,false);
const input={courseId:'r5',schoolYear:'2026/27',catalog:[{id:'c1'}],sequences:[{id:'q1',plan:[{id:'u1',competencyIdsV202:[]}]}],lessons:[lesson],evidence:[]};
const c={schema:'schulcockpit.competency-delta.v1',courseId:'r5',schoolYear:'2026/27',baseToken:D.courseToken(input),additions:[{sequenceId:'q1',unitId:'u1',competencyIds:['c1'],evidence:[{competencyId:'c1',lessonId:'l1',task:'Erkläre den Aufbau.',coverageScope:'partial'}]}]};
const p=D.competencyPreview('<SCHULCOCKPIT_COMPETENCY_DELTA>'+JSON.stringify(c)+'</SCHULCOCKPIT_COMPETENCY_DELTA>',input);assert.equal(p.ready,true);const out=D.applyCompetency(p,input,()=> 'e1');assert.deepEqual(out.sequences[0].plan[0].competencyIdsV202,['c1']);assert.equal(out.evidence[0].status,'planned');assert.equal(input.sequences[0].plan[0].competencyIdsV202.length,0);
assert.equal(D.competencyPreview('<SCHULCOCKPIT_COMPETENCY_DELTA>'+JSON.stringify({...c,baseToken:'stale'})+'</SCHULCOCKPIT_COMPETENCY_DELTA>',input).ready,false);
console.log('delta-v3337: exact target, stale-token, unknown-ID, preview and non-destructive apply OK');

/* Course-wide planning: synthetic future cards with real prep/material/evidence. */
{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const C=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../schulcockpit-kurs-delta-v3348-core.js'),'utf8')+'\nSC_COURSE_DELTA_V3348',{SC_DELTA_V3337:D});
 const dates=['2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-14'];
 const unit=(id,date,extra={})=>({id,title:id,content:'Inhalt '+id,objective:'Ziel '+id,material:'AB '+id,plannedDate:date,plannedSlotV272:1,...extra});
 const lesson=(u,extra={})=>({id:'l-'+u.id,classId:'r',sequenceId:'q',date:u.plannedDate,slot:1,status:'open',title:u.title,planReference:{unitId:u.id,title:u.title,material:u.material,plannedDate:u.plannedDate},...extra});
 const past=unit('past','2026-12-04'),a=unit('a',dates[0],{materialLinksV184:[{materialId:'ma',variantId:'va'}]}),b=unit('b',dates[1]),held=unit('held',dates[2]),exam=unit('exam','2026-12-15');
 const la=lesson(a,{materials:['ma'],printPlan:[{materialId:'ma',variantId:'va',count:27,alreadyPrinted:true}],resourceBundlesV176:{ab:{items:[{materialId:'ma',variantId:'va'}]}}});
 const lb=lesson(b,{aiImportAt:'old',manualPlanReadyV177:true,manualPlanAtV177:'old-confirm',presentationReady:true,presentationSourceV177:'generated',presentationBlobKeyV180:'ppt-b',slides:[{title:'Original'}],phasePlan:[{title:'Phase'}]});
 const i={courseId:'r',schoolYear:'2026/27',today:'2026-12-07',sequences:[{id:'q',title:'R',plan:[past,a,b,held,exam]}],lessons:[lesson(past),la,lb,lesson(held,{status:'done'})],slots:dates.map(date=>({date,slot:1,timetableId:'t'})),catalog:[{id:'c'}],evidence:[{id:'ev-a',lessonId:la.id,status:'planned'},{id:'ev-b',lessonId:lb.id,status:'planned'}]};
 const before=JSON.stringify(i);
 const op=(op,unitId,extra={})=>({op,sequenceId:'q',unitId,...extra});
 const go=(...operations)=>C.preview('<SCHULCOCKPIT_COURSE_PLAN_DELTA>'+JSON.stringify({schema:'schulcockpit.course-plan-delta.v1',courseId:i.courseId,schoolYear:i.schoolYear,baseToken:C.token(i),operations})+'</SCHULCOCKPIT_COURSE_PLAN_DELTA>',i);
 const find=(p,id)=>p.sequences[0].plan.find(u=>u.id===id),card=(p,id)=>p.lessons.find(l=>l.id===id);
 assert.equal(C.prepared(la),false,'worksheet and copy plan are not full preparation');assert.equal(C.prepared(lb),true);
 const updated=go(op('update','a',{changes:{title:'Fußball neu',material:a.material}}));
 assert.equal(find(updated,'a').title,'Fußball neu');assert.equal(card(updated,'l-a').date,dates[0]);assert.equal(card(updated,'l-a').printPlan[0].alreadyPrinted,true);assert.equal(find(updated,'a').materialLinksV184[0].materialId,'ma');assert(updated.changes[0].notice.includes('Nachweise'));
 const prepared=go(op('update','b',{changes:{content:'Neuer Inhalt'}}));const changed=card(prepared,'l-b');
 assert.equal(C.needsReview(changed),true);assert.equal(C.prepared(changed),false);assert.equal(changed.presentationReady,false);
 assert.equal(changed.presentationBlobKeyV180,'ppt-b');assert.equal(changed.slides[0].title,'Original');assert.equal(changed.phasePlan[0].title,'Phase');assert.equal(C.needsReview({...changed,manualPlanAtV177:'new'}),false);
 const swap=go(op('swap','a',{date:dates[1],slot:1}));assert.equal(card(swap,'l-a').date,dates[1]);assert.equal(card(swap,'l-b').date,dates[0]);assert.equal(card(swap,'l-b').presentationBlobKeyV180,'ppt-b');assert.equal(card(swap,'l-a').printPlan[0].count,27);
 const move=go(op('move','b',{date:dates[4],slot:1}));assert.equal(card(move,'l-b').date,dates[4]);assert.equal(card(move,'l-b').slides[0].title,'Original');
 const remove=go(op('remove','b'));assert.equal(find(remove,'b').skippedThisYearV201,true);assert.equal(card(remove,'l-b').date,'');assert.equal(card(remove,'l-b').presentationBlobKeyV180,'ppt-b');
 const replace=go(op('replace','b',{changes:{title:'Ersatz',content:'Neu',objective:'Neues Ziel'}}));const newUnit=replace.sequences[0].plan.find(u=>u.replacesUnitV3360==='b');assert(newUnit);
 assert.equal(find(replace,'b').skippedThisYearV201,true);assert.equal(card(replace,'l-b').date,'');assert.equal(card(replace,'l-b').presentationBlobKeyV180,'ppt-b');
 const fresh=replace.lessons.find(l=>l.planReference.unitId===newUnit.id);assert.equal(fresh.date,dates[1]);assert.equal(fresh.materials.length,0);assert.equal(fresh.presentationBlobKeyV180,undefined);
 const revision=go(op('update','a',{changes:{material:'Neues AB'}}));const newA=revision.sequences[0].plan.find(u=>u.replacesUnitV3360==='a');assert(newA);assert.equal(newA.material,'Neues AB');assert.equal(newA.title,a.title);assert.equal(find(revision,'a').materialLinksV184[0].materialId,'ma');assert.equal(card(revision,'l-a').printPlan[0].alreadyPrinted,true);assert.equal(card(revision,'l-a').date,'');
 const inserted=go({op:'insert',sequenceId:'q',date:dates[0],slot:1,changes:{title:'Neu',content:'Inhalt',objective:'Ziel'}});
 assert.equal(card(inserted,'l-a').date,dates[1]);assert.equal(card(inserted,'l-b').date,dates[3]);assert.equal(card(inserted,'l-held').date,dates[2]);assert.equal(card(inserted,'l-b').presentationBlobKeyV180,'ppt-b');
 for(const id of ['past','held','exam'])for(const action of ['update','remove','replace','move','swap'])assert.throws(()=>go(op(action,id,{date:dates[4],slot:1,changes:{title:'Neu',content:'Inhalt',objective:'Ziel'}})),/geschützt|kein regulärer/);
 assert.throws(()=>go(op('swap','a',{date:dates[2],slot:1})),/ungeschützten/);
 assert.equal(JSON.stringify(i),before,'preview never mutates source plan, cards, or evidence');
 console.log('V3360 future course delta: prepared update, move/swap/remove/replace, preserved material/PPT/evidence and protected history OK');
}
