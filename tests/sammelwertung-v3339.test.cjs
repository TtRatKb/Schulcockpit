const assert=require('node:assert/strict');
const {test}=require('node:test');
const C=require('../schulcockpit-sammelwertung-v3339-core.js');
const items=Array.from({length:6},(_,i)=>({id:'r'+i,label:'Teilaufgabe '+i,source:'classtime',regularMax:2,bonusMax:0,competencyId:'K',taskText:'Text '+i})).concat(Array.from({length:3},(_,i)=>({id:'b'+i,label:'Bonus '+i,source:'classtime_bonus',regularMax:0,bonusMax:2,competencyId:'K'})),[{id:'p',label:'Papier',source:'paper',regularMax:4,competencyId:'J'}]);
const cols=[{index:5,label:'Q5',max:12},{index:6,label:'Q6',max:6}],mapping=Object.fromEntries(items.filter(x=>x.id!=='p').map(x=>[x.id,x.id.startsWith('r')?5:6]));
test('aggregate exactly same competency and valuation; retain all original tasks and totals',()=>{
 const old=structuredClone(items),p={scores:{s:{p:2}}},before=structuredClone(p),result=C.prepare(items,cols,mapping,p);
 assert.equal(result.items.length,3);assert.equal(result.items[0].regularMax,12);assert.equal(result.items[1].bonusMax,6);
 assert.equal(result.items[0].groupedOriginalItemsV3339.length,6);assert.equal(result.items[1].groupedOriginalItemsV3339.length,3);
 assert.deepEqual(C.cleanMapping(mapping,result.groups,true),{r0:5,b0:6});
 assert.deepEqual(items,old);assert.deepEqual(p,before);
 const a=C.restore(result.items,'r0',p);assert.deepEqual(a.items.slice(0,6),old.slice(0,6));
});
test('block different competencies, splits, prior scores including zero, origins and attempt history',()=>{
 for(const altered of [items.map((x,i)=>i===1?{...x,competencyId:'OTHER'}:x),items.map((x,i)=>i===1?{...x,partialBonusV267:{max:1}}:x)])assert.throws(()=>C.prepare(altered,cols,mapping,{}));
 for(const p of [{scores:{s:{r1:0}}},{gradingOverridesV267:{s:{r0:{mode:'bonus'}}}},{examAttemptsV300:{s:[{data:{scores:{r1:2}}}]}}])assert.throws(()=>C.prepare(items,cols,mapping,p),/bereits gespeicherte/);
 assert.throws(()=>C.prepare(items,[{...cols[0],max:11},cols[1]],mapping,{}),/Summe/);
 const r=C.prepare(items,cols,mapping,{});
 assert.throws(()=>C.restore(r.items,'r0',{scores:{s:{r0:10}}}),/gespeicherte/);
});
