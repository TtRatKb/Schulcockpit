const assert=require('node:assert/strict');const C=require('../schulcockpit-ersatzleistungen-v3356-core.js');const f={"schema":"schulcockpit.replacement-rubric.v1","origin":"provided","title":"Test","resultMode":"weighted-grade","sections":[{"id":"A","title":"A","weight":40,"criteria":[{"id":"A1","label":"Test","shortLabel":"Test","type":"scale","levels":[{"id":"g","label":"Gut","shortLabel":"G"},{"id":"s","label":"Schlecht","shortLabel":"S"}],"phrases":[{"level":"g","text":"Gut."}]}]},{"id":"B","title":"B","weight":60,"criteria":[{"id":"B1","label":"Text","type":"points","max":10}]}]};const t=C.validate(f);const b=C.blank();assert.equal(C.progress(t,b).complete,false);b.values={A1:'g',B1:0};b.grades={A:'2',B:'3'};assert.equal(C.progress(t,b).complete,false);b.finalGrade='3';assert.equal(C.progress(t,b).complete,true);assert.ok(Math.abs(C.weighted(t,b)-2.6)<1e-8);b.status='missing';assert.equal(C.progress(t,b).complete,false);assert.throws(()=>C.validate({...f,sections:[{...f.sections[0],weight:50},f.sections[1]]}));assert.throws(()=>C.validate({...f,sections:[f.sections[0],f.sections[0]]}));assert.equal(C.parse('\n'+JSON.stringify(f)).title,'Test');const l=C.addPhrase([],t.sections[0].criteria[0],'g','Eigen.');assert.equal(C.suggestions(t.sections[0].criteria[0],'s',l).length,0);assert.equal(C.suggestions(t.sections[0].criteria[0],'g',l).length,2);assert.equal(C.validateRecord({...C.record(),template:t,students:{S1:b}}).students.S1.values.B1,0);assert.equal(C.pages(t,1200,700).length,1);assert.equal(C.pages(t,600,700).length,2);console.log('Ersatzleistungen: OK');
// V0.33.58 – synthetic G/M/S data, no mutation before explicit acceptance.
const levels=[{id:'g',label:'Gut',shortLabel:'G'},{id:'m',label:'Mittel',shortLabel:'M'},{id:'s',label:'Schlecht',shortLabel:'S'}];
const tt=C.validate({...f,sections:['A','B'].map((id,i)=>({id,title:id,weight:i?60:40,criteria:Array.from({length:7},(_,j)=>({id:id+(j+1),label:'Kriterium '+j,type:'scale',levels}))}))});
const bb=C.blank();for(const [id,vals] of Object.entries({A:['g','g','m','m','m','g','s'],B:['g','g','g','m','g','g','g']}))vals.forEach((v,i)=>bb.values[id+(i+1)]=v);
const before=JSON.stringify(bb),ss=C.gradeSuggestions(tt,bb);
assert.deepEqual(ss.sections,{A:'3',B:'1'});assert.equal(ss.finalGrade,'2');assert.ok(Math.abs(ss.weighted-1.8)<1e-8);assert.equal(JSON.stringify(bb),before);
delete bb.values.A7;assert.equal(C.gradeSuggestions(tt,bb).finalGrade,'');assert.equal(C.gradeSuggestions(tt,bb).sections.A,undefined);bb.values.A7='s';
bb.grades.A='4';bb.finalGrade='3';C.applySuggestions(tt,bb);assert.deepEqual(bb.grades,{A:'4',B:'1'});assert.equal(bb.finalGrade,'3');assert.equal(C.progress(tt,bb).complete,true);
bb.status='missing';assert.equal(C.gradeSuggestions(tt,bb).canApply,false);assert.equal(C.gradeSuggestions(tt,bb).finalGrade,'');assert.equal(C.gradeSuggestions(t,b).canApply,false);
assert.equal(C.gradeSuggestions(t,{...C.blank(),values:{A1:'g',B1:10}}).finalGrade,'');
console.log('V0.33.58 G/M/S suggestions and preservation of manual grades: OK');

// V0.33.62 – each submitted component is tracked separately; no retrospective automatic grade changes.
{
 const p=C.deliveryDefaults(),active={...p,enabled:true};
 const b=C.blank();b.grades={A:'2',B:'3'};
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
 assert.equal(C.gradeSuggestions(t,b).finalGrade,'3');
 assert.equal(C.gradeSuggestions(t,b,active).finalGrade,'');
 b.delivery={A:{status:'onTime',days:0},B:{status:'onTime',days:0}};
 close(C.deliveryAdjustment(t,b,active).delta,-0.10);
 close(C.gradeSuggestions(t,b,active).adjusted,2.50);
 assert.equal(C.gradeSuggestions(t,b,p).adjusted,2.6);
 b.delivery.B={status:'late',days:2};
 close(C.deliveryAdjustment(t,b,active).delta,0.15);
 close(C.gradeSuggestions(t,b,active).adjusted,2.75);
 b.delivery.A={status:'late',days:2};
 close(C.deliveryAdjustment(t,b,active).delta,0.40);
 b.delivery.B={status:'late',days:10};
 close(C.deliveryAdjustment(t,b,active).delta,0.50);
 b.delivery.A={status:'excused',days:0};b.delivery.B={status:'excused',days:0};
 assert.equal(C.deliveryAdjustment(t,b,active).delta,0);
 b.delivery.B={status:'missing',days:0};
 assert.equal(C.gradeSuggestions(t,b,active).finalGrade,'');
 b.delivery.B={status:'late',days:2};b.finalGrade='2';
 C.applySuggestions(t,b,active);assert.equal(b.finalGrade,'2');
 assert.deepEqual(b.grades,{A:'2',B:'3'});
 const r={...C.record(),template:t,deliveryPolicy:active,students:{S1:b}};
 assert.deepEqual(C.validateRecord(r).deliveryPolicy,active);
 assert.deepEqual(C.validateRecord(r).students.S1.delivery,b.delivery);
 assert.equal(C.validateRecord({...C.record(),template:t}).deliveryPolicy,undefined);
 assert.throws(()=>C.deliveryEntry({status:'late',days:0}));
 assert.throws(()=>C.deliveryEntry({status:'late',days:1.5}));
 assert.throws(()=>C.deliveryPolicy({...p,cap:2}));
 assert.throws(()=>C.validateRecord({...r,students:{S1:{...b,delivery:{X:{status:'onTime',days:0}}}}}));
 b.grades={A:'1',B:'1'};b.delivery={A:{status:'onTime',days:0},B:{status:'onTime',days:0}};
 assert.equal(C.gradeSuggestions(t,b,active).adjusted,1);
 b.grades={A:'6',B:'6'};b.delivery={A:{status:'late',days:10},B:{status:'late',days:10}};
 assert.equal(C.gradeSuggestions(t,b,active).adjusted,6);
 console.log('V0.33.62: separate deadlines, excused/unknown/missing, combined cap, old grade preservation and roundtrip OK');
}

// V0.33.67: explicit checks and legacy one-point criteria preserve raw values and open state.
{
 const t=C.validate({...f,resultMode:'none',sections:[{id:'P',title:'Seiten',criteria:[{id:'P1',label:'Seite 1 vorhanden',type:'checkbox'},{id:'P2',label:'Seite 2 vorhanden',type:'points',max:1}]}]});
 const [a,z]=C.criteria(t),b=C.blank();
 assert.equal(C.isCheck(a),true);assert.equal(C.isCheck(z),true);
 assert.equal(C.validValue(a,0),true);assert.equal(C.validValue(a,1),true);assert.equal(C.validValue(a,0.5),false);assert.equal(C.validValue(a,undefined),false);
 assert.equal(C.validValue(z,0.5),true);assert.equal(C.progress(t,b).n,0);
 b.values={P1:0,P2:1};assert.equal(C.progress(t,b).complete,false); // missing page remains pending
 assert.deepEqual(C.validateRecord({...C.record(),template:t,students:{S1:b}}).students.S1.values,{P1:0,P2:1});
 b.values.P2=0.5;assert.equal(C.validateRecord({...C.record(),template:t,students:{S1:b}}).students.S1.values.P2,0.5);
 assert.throws(()=>C.validate({...t,sections:[{...t.sections[0],criteria:[{...a,max:2}]}]}));
 console.log('V3367 checkbox values, open state, legacy partial points and backup compatibility OK');
}

// V3368: page presence, completion and explicit barred make-up are distinct.
{
 const t=C.validate({...f,resultMode:'none',sections:[{id:'P',title:'Seiten',criteria:[{id:'P1',label:'Seite 1 vorhanden',type:'checkbox'},{id:'P2',label:'Seite 2 vorhanden',type:'points',max:1},{id:'P3',label:'Seite 3 vorhanden',type:'checkbox'},{id:'P4',label:'Inhalt',type:'points',max:3},{id:'P5',label:'Andere Ja-Nein-Frage',type:'checkbox'}]}]});
 const [a,z,m,p,q]=C.criteria(t),b=C.blank();
 assert.equal(C.reworkRows(t,b).length,5);
 b.values={P1:0,P4:2,P5:0};C.setPageWork(z,b,'unfinished');C.setPageWork(m,b,'noMakeup');
 assert.equal(b.values.P2,1);assert.equal(b.values.P3,0);
 assert.deepEqual(C.reworkRows(t,b).map(r=>[r.id,r.state]),[['P1','missing'],['P2','unfinished'],['P3','noMakeup']]);
 assert.equal(C.progress(t,b).pending,2);assert.equal(C.progress(t,b).complete,false);
 const r=C.validateRecord({...C.record(),template:t,students:{S1:b}});assert.deepEqual(r.students.S1.pageWork,{P2:'unfinished',P3:'noMakeup'});
 assert.throws(()=>C.validateRecord({...r,students:{S1:{...b,values:{...b.values,P2:0}}}}));
 C.clearPageWork(b,'P2');b.values.P1=1;assert.equal(C.progress(t,b).complete,true);
 assert.equal(C.reworkRows(t,b)[0].state,'noMakeup');C.setPageWork(m,b,'noMakeup');assert.equal(b.values.P3,undefined);assert.equal(C.progress(t,b).complete,false);
 assert.equal(C.pageState(z,{...b,values:{P2:0.5}}),'partialPoints');
 assert.throws(()=>C.setPageWork(q,b,'unfinished'));
 console.log('V3368 page work, no-makeup, open/assessed and record validation OK');
}

// V3371: safe rubric revision preserves existing page statuses, archives obsolete values.
{
 const rubric=C.validate({...f,resultMode:'none',sections:[{id:'P',title:'Hirten',criteria:[{id:'P1',label:'Seite 1 vorhanden',type:'checkbox',trackPageWork:true},{id:'P2',label:'Seite 2 vorhanden',type:'points',max:1},{id:'P3',label:'Gefühle',type:'points',max:3},{id:'P4',label:'Tipp als Pflicht',type:'points',max:3},{id:'P5',label:'Format',type:'points',max:3}]}]});
 const b=C.blank();b.values={P3:2,P4:1,P5:3};b.notes={P3:'beibehalten',P5:'alt'};C.setPageWork(C.criteria(rubric)[0],b,'unfinished');C.setPageWork(C.criteria(rubric)[1],b,'noMakeup');
 const r=C.validateRecord({...C.record(),template:rubric,students:{S1:b}}),before=JSON.stringify(r);
 const next=C.clone(rubric);next.sections[0].criteria=next.sections[0].criteria.filter(c=>c.id!=='P4');next.sections[0].criteria.find(c=>c.id==='P5').label='Format eigenständig ausgestaltet';next.sections[0].criteria.push({id:'P6',label:'Gedankliche Tiefe',type:'points',max:3});
 const p=C.revisionPlan(r,next);assert.deepEqual(p.kept,['P1','P2','P3']);assert.deepEqual(p.changed,['P5']);assert.deepEqual(p.removed,['P4']);assert.deepEqual(p.added,['P6']);
 const revised=C.revise(r,next,'2026-12-12T12:00:00Z');
 assert.equal(JSON.stringify(r),before);assert.deepEqual(revised.students.S1.values,{P3:2,P1:1,P2:0});assert.deepEqual(revised.students.S1.pageWork,b.pageWork);assert.deepEqual(revised.students.S1.notes,{P3:'beibehalten'});
 assert.deepEqual(revised.revisionsV3371[0].snapshot.students.S1.values,b.values);assert.deepEqual(C.validateRecord(JSON.parse(JSON.stringify(revised))),revised);
 assert.deepEqual(C.reworkRows(revised.template,revised.students.S1).filter(x=>x.state!=='open').map(x=>x.state),['unfinished','noMakeup']);
 const bad=C.clone(next);bad.sections[0].criteria.shift();assert.throws(()=>C.revise(r,bad,'now'),/Seitenkriterium/);
 const second=C.revise(revised,next,'now');assert.equal(second.revisionsV3371.length,2);assert.equal(second.revisionsV3371[1].snapshot.revisionsV3371,undefined);
 console.log('V3371: rubric revision preserves page work, values, archive and backup');
}

// V3372: sentence counts are one criterion, page gates and explicit no-makeup.
{
 const levels=[{id:'E',label:'Erfüllt'},{id:'TE',label:'Teilweise erfüllt'},{id:'NNE',label:'Noch nicht erfüllt'}].map(l=>({...l,shortLabel:l.id}));
 const link={id:'ile-2627-h1-r5-05',text:'Du kannst existenzielle Herausforderungen benennen.',presenceId:'P1',reachedMinPct:70,partialMinPct:50};
 const t=C.validate({...f,resultMode:'none',sections:[{id:'P',title:'Hirten',competencyLink:link,criteria:[{id:'P1',label:'Seite vorhanden',type:'points',max:1},{id:'P2',label:'Mindestens drei Sätze vorhanden',type:'points',max:1,sentenceMinimum:3},{id:'P3',label:'Herausforderung',type:'scale',levels}]}]});
 const b=C.blank(),g=t.sections[0];b.values={P1:1,P2:1/3,P3:'E'};
 assert.equal(C.sentenceCount(b.values.P2),1);assert.equal(C.competencyProposal(t,g,b).status,'TE');
 b.values.P2=2/3;assert.equal(C.competencyProposal(t,g,b).status,'E');
 b.values.P2=0;assert.equal(C.competencyProposal(t,g,b),null);assert.equal(C.progress(t,b).complete,false);assert.equal(C.reworkRows(t,b).find(r=>r.id==='P2').state,'open');
 b.values.P2=1;assert.equal(C.competencyProposal(t,g,b).status,'E');
 C.setPageWork(g.criteria[0],b,'unfinished');assert.equal(C.competencyProposal(t,g,b),null);
 C.setPageWork(g.criteria[0],b,'noMakeup');assert.equal(C.competencyProposal(t,g,b).status,'NNE');
 const r=C.validateRecord({...C.record(),template:t,students:{S1:b}});assert.equal(r.template.sections[0].competencyLink.id,link.id);assert.equal(r.template.sections[0].criteria[1].sentenceMinimum,3);
 assert.equal(C.competencyRows(t,r.students,[{id:'S1'}],[{id:link.id,text:link.text}]).length,1);
 assert.equal(C.competencyRows(t,r.students,[{id:'S1'}],[{id:link.id,text:'wrong'}]).length,0);
 assert.equal(C.competencyRows(t,r.students,[{id:'S1',learningSupport:true}],[{id:link.id,text:link.text}]).length,0);
 const prior=C.clone(t);delete prior.sections[0].competencyLink;delete prior.sections[0].criteria[1].sentenceMinimum;
 const old=C.validateRecord({...C.record(),template:prior,students:{S1:b}});assert.equal(C.revisionPlan(old,t).kept.length,3);assert.deepEqual(C.revise(old,t,'now').students.S1.pageWork,b.pageWork);
 console.log('V3372 sentence counts and ILE proposals: OK');
}

// V3374: work orders must refer to pages, not positively phrased presence checks.
{
 const t=C.validate({...f,resultMode:'none',sections:[
  {id:'M',title:'2. Maria – Angst und Vertrauen (Faltheft S. 3–4)',criteria:[{id:'m1',label:'Seite vorhanden',type:'checkbox'}]},
  {id:'J',title:'3. Josef – Stern der Unterstützung (Faltheft S. 5–6)',criteria:[{id:'j1',label:'Seite/Stern da',type:'points',max:1,trackPageWork:true}]},
  {id:'P',title:'Weitere Seiten',criteria:[{id:'p1',label:'Seite 1 vorhanden',type:'checkbox'},{id:'p2',label:'Seite 2 vorhanden',type:'points',max:1}]},
  {id:'Q',title:'Zusatz',criteria:[{id:'q1',label:'Seite 1 vorhanden',type:'checkbox'}]}
 ]});
 const before=JSON.stringify(t),labels=C.reworkDisplayLabels(t);
 assert.equal(labels.get('m1'),'Maria (S. 3–4)');
 assert.equal(labels.get('j1'),'Josef (S. 5–6)');
 assert.equal(labels.get('p1'),'Weitere Seiten · Seite 1');
 assert.equal(labels.get('p2'),'Seite 2');
 assert.equal(labels.get('q1'),'Zusatz · Seite 1');
 assert.equal(JSON.stringify(t),before);
 console.log('V3374: concise unambiguous work-order labels, no rubric mutation');
}

// V3375: actual long-form presence questions from the folded-book rubric.
{
 const t=C.validate({...f,resultMode:'none',sections:[
  {id:'H',title:'1. Hirten – Leben mit Herausforderungen (Faltheft S. 1–2)',criteria:[{id:'h',label:'Faltheftteil zu den Hirten vorhanden? 1 = vorhanden, 0 = fehlt. Bei begründetem Fehlen zunächst als fehlenden Nachweis klären, nicht automatisch als Leistungsversagen werten',shortLabel:'Seite vorhanden',type:'points',max:1}]},
  {id:'M',title:'2. Maria – Angst und Vertrauen (Faltheft S. 3–4)',criteria:[{id:'m',label:'Faltheftteil zu Maria vorhanden? 1 = vorhanden, 0 = fehlt',shortLabel:'Seite vorhanden',type:'points',max:1}]},
  {id:'J',title:'3. Josef – Stern der Unterstützung (Faltheft S. 5–6)',criteria:[{id:'j',label:'Faltheftteil zu Josef mit Stern der Unterstützung vorhanden? 1 = vorhanden, 0 = fehlt',shortLabel:'Seite/Stern da',type:'points',max:1}]}
 ]});
 const before=JSON.stringify(t),labels=C.reworkDisplayLabels(t);
 assert.deepEqual([...labels.values()],['Hirten (S. 1–2)','Maria (S. 3–4)','Josef (S. 5–6)']);
 const b=C.blank();b.values={h:0,m:0,j:1};C.setPageWork(t.sections[0].criteria[0],b,'noMakeup');C.setPageWork(t.sections[2].criteria[0],b,'unfinished');
 assert.deepEqual(C.reworkRows(t,b).map(r=>[labels.get(r.id),r.state]),[['Hirten (S. 1–2)','noMakeup'],['Maria (S. 3–4)','missing'],['Josef (S. 5–6)','unfinished']]);
 assert.equal(JSON.stringify(t),before);
 console.log('V3375: actual long rubric questions never leak into work-order labels');
}


// V3378: explicit neutral absence, non-destructive page gating and competence-specific bonus weights.
{
 const levels=[{id:'e',label:'Erreicht',shortLabel:'E'},{id:'te',label:'Teilweise',shortLabel:'TE'},{id:'nne',label:'Nicht erreicht',shortLabel:'NNE'}];
 const scale=id=>({id,label:id,type:'scale',levels});
 const link=(id,presenceId,more={})=>({id,text:id,reachedMinPct:70,partialMinPct:50,...(presenceId?{presenceId}:{}),...more});
 const page={id:'Page',label:'Seite vorhanden',type:'checkbox',trackPageWork:true};
 const raw={schema:C.SCHEMA,origin:'provided',title:'Synthetic assessment',resultMode:'none',sections:[
  {id:'A',title:'A',criteria:[page,scale('Required1'),scale('Required2'),scale('Creative')],competencyLink:link('CompA','Page',{weights:{Required1:2},bonusIds:['Creative'],bonusMaxPct:10})},
  {id:'B',title:'B',criteria:[scale('Order'),scale('Cover')],competencyLink:link('CompB',null,{extraIds:['Creative'],weights:{Creative:2},bonusIds:['Cover'],bonusMaxPct:10})}
 ]};
 const t=C.validate(raw),[a,g]=t.sections,b=C.blank();
 b.values={Page:1,Required1:'e',Required2:'te',Creative:'nne',Order:'e',Cover:'nne'};
 assert.equal(C.competencyProposal(t,a,b).pct,2.5/3*100);
 assert.equal(C.competencyProposal(t,g,b).pct,1/3*100);
 b.values.Creative='e';assert.equal(C.competencyProposal(t,a,b).pct,2.5/3*100+10);assert.equal(C.competencyProposal(t,g,b).pct,100);
 b.values.Required1='te';b.values.Required2='te';b.values.Creative='nne';
 assert.equal(C.competencyProposal(t,a,b).pct,50);b.values.Creative='e';assert.equal(C.competencyProposal(t,a,b).pct,60);
 b.notes.Required1='Preserve';C.setPageWork(a.criteria[0],b,'excused');
 assert.equal(C.pageState(a.criteria[0],b),'excused');assert.equal(C.competencyProposal(t,a,b),null);
 assert.equal(C.competencyProposal(t,g,b).pct,100);assert.equal(C.progress(t,b).complete,true);
 assert.equal(C.reworkRows(t,b).length,0);assert.equal(C.competencyRows(t,{S:b},[{id:'S'}],[{id:'CompA',text:'CompA'},{id:'CompB',text:'CompB'}]).length,1);
 const r=C.validateRecord({...C.record(),template:t,students:{S:b}});assert.equal(r.students.S.notes.Required1,'Preserve');assert.equal(r.students.S.values.Creative,'e');
 assert.deepEqual(C.validateRecord(JSON.parse(JSON.stringify(r))),r);
 C.setPageWork(a.criteria[0],b,'noMakeup');assert.equal(C.competencyProposal(t,a,b).status,'NNE');assert.equal(C.competencyProposal(t,g,b).status,'NNE');
 assert.equal(C.progress(t,b).complete,true);assert.equal(C.reworkRows(t,b)[0].state,'noMakeup');
 C.setPageWork(a.criteria[0],b,'noMakeup');assert.equal(C.progress(t,b).complete,false);b.values.Page=1;
 assert.equal(C.competencyProposal(t,a,b).pct,60);
 const empty=C.blank();empty.values={Order:'e',Cover:'nne'};C.setPageWork(a.criteria[0],empty,'excused');assert.equal(C.progress(t,empty).complete,true);
 const previous=C.clone(raw);delete previous.sections[0].competencyLink.weights;delete previous.sections[0].competencyLink.bonusIds;delete previous.sections[0].competencyLink.bonusMaxPct;
 const revised=C.revise({...C.record(),template:C.validate(previous),students:{S:r.students.S}},raw,'now');
 assert.deepEqual(revised.students.S,r.students.S);assert.equal(revised.template.sections[0].competencyLink.weights.Required1,2);
 for(const invalid of [{weights:{Page:2}},{bonusIds:['unknown']},{bonusIds:['Required1','Required2','Creative']},{bonusMaxPct:101}]){
  const copy=C.clone(raw);Object.assign(copy.sections[0].competencyLink,invalid);assert.throws(()=>C.validate(copy));
 }
 console.log('V3378: weighted core, optional bonus, neutral absence, page completion, archive and backup OK');
}
{
 const level=[{id:'e',label:'Erreicht',shortLabel:'E'},{id:'n',label:'Nicht erreicht',shortLabel:'NNE'}];
 const t=C.validate({schema:C.SCHEMA,origin:'provided',title:'Evidence',resultMode:'none',sections:[
  {id:'A',title:'Page',competencyLink:{id:'Acomp',text:'A',presenceId:'P',reachedMinPct:70,partialMinPct:50},criteria:[{id:'P',label:'Seite vorhanden',type:'checkbox'}, {id:'X',label:'Creative task',type:'scale',levels:level}]},
  {id:'B',title:'Book',competencyLink:{id:'Bcomp',text:'B',extraIds:['X'],requireExtraEvidence:true,reachedMinPct:70,partialMinPct:50},criteria:[{id:'Y',label:'Order',type:'scale',levels:level}]}
 ]});
 const b=C.blank();b.values={Y:'e'};C.setPageWork(t.sections[0].criteria[0],b,'excused');
 assert.equal(C.competencyProposal(t,t.sections[1],b),null);
 C.setPageWork(t.sections[0].criteria[0],b,'noMakeup');assert.equal(C.competencyProposal(t,t.sections[1],b).status,'TE');
}

// V3380: a heading saying "vorhanden" is not a second page; all of a final
// missing page is closed, including overlapping old page-work/point values.
{
 const levels=[{id:'e',label:'Erreicht',shortLabel:'E'},{id:'n',label:'Nicht erreicht',shortLabel:'NNE'}];
 const link=(id,presenceId,more={})=>({id,text:id,reachedMinPct:70,partialMinPct:50,...(presenceId?{presenceId}:{}),...more});
 const t=C.validate({schema:C.SCHEMA,origin:'provided',title:'Synthetic absence',resultMode:'none',sections:[
  {id:'J',title:'Jesaja',competencyLink:link('CompJ','P'),criteria:[{id:'P',label:'Faltheftteil vorhanden?',type:'points',max:1},{id:'H',label:'Eine passende Überschrift für das Friedensbild vorhanden?',shortLabel:'Überschrift',type:'points',max:1},{id:'S',label:'Mindestens drei eigene Sätze vorhanden?',type:'points',max:1,sentenceMinimum:3},{id:'X',label:'Bildidee',type:'scale',levels}]},
  {id:'G',title:'Kreativität',competencyLink:link('CompG',null,{extraIds:['X'],requireExtraEvidence:true}),criteria:[{id:'Y',label:'Sorgfalt',type:'scale',levels}]}
 ]});
 const [j,g]=t.sections,[page,heading,sentence,creative]=j.criteria;
 assert(C.isPageCheck(heading),'legacy heuristic was too broad');assert(!C.isSectionPageCheck(j,heading));assert(C.isSectionPageCheck(j,page));
 const b=C.blank();b.values.Y='e';b.notes.H='Bewahren';
 C.setPageWork(page,b,'excused');
 for(const c of [heading,sentence,creative])assert.equal(C.omittedByPage(j,c,b),'excused');
 assert(C.progress(t,b).complete);assert.equal(C.progress(t,b).pending,0);assert.deepEqual(C.reworkRows(t,b),[]);
 assert(C.competencyNotRated(t,j,b));assert(C.competencyNotRated(t,g,b));assert.equal(C.competencyProposal(t,j,b),null);assert.equal(C.competencyProposal(t,g,b),null);
 assert.deepEqual(C.competencyRows(t,{S:b},[{id:'S'}],[{id:'CompJ',text:'CompJ'},{id:'CompG',text:'CompG'}]),[]);
 // A legacy erroneous heading status must not require another click or count when excused.
 C.setPageWork(heading,b,'noMakeup');assert(C.progress(t,b).complete);assert.deepEqual(C.reworkRows(t,b),[]);
 const snap=C.validateRecord({...C.record(),template:t,students:{S:b}});assert.equal(snap.students.S.pageWork.H,'noMakeup');assert.equal(snap.students.S.notes.H,'Bewahren');
 C.setPageWork(page,b,'noMakeup');assert(C.progress(t,b).complete);assert.equal(C.competencyProposal(t,j,b).status,'NNE');assert.equal(C.competencyProposal(t,g,b).pct,50);assert(!C.competencyNotRated(t,g,b));
 assert.deepEqual(C.reworkRows(t,b).map(r=>[r.id,r.state]),[['P','noMakeup']]);
 // Returning to a real page reveals preserved detail values; a missing heading is
 // a normal zero-point detail, not a pending make-up page.
 C.clearPageWork(b,'P');b.values.P=1;b.values.S=1;b.values.X='e';
 assert(C.progress(t,b).complete);assert.equal(C.competencyProposal(t,j,b).pct,2/3*100);assert.deepEqual(C.reworkRows(t,b),[]);
 console.log('V3380: excused full page, false page checks, cross-competence exclusion and completion OK');
}
