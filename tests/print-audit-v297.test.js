const assert=require('node:assert/strict');
const core=require('../schulcockpit-print-audit-v297-core.js');
const materials=[
 {id:'m1',title:'Fachbegriffe Division',variants:[{id:'v1',fileName:'Fachbegriffe.pdf',fileKey:'a'}]},
 {id:'m2',title:'Halbschriftliche Division',variants:[{id:'v2',fileName:'Division.pdf',fileKey:'b'}]},
 {id:'mold',title:'Altes Arbeitsblatt',variants:[{id:'oldv',fileName:'Altes AB.docx',fileKey:'c',_v183obsolete:true}]}
];
const records=Object.fromEntries(materials.map(m=>[m.id,m]));
const course={id:'c',subject:'Mathematik',name:'5f'};
const p=(materialId,variantId,id,other={})=>({id,materialId,variantId,count:28,needed:true,mode:'bw',alreadyPrinted:false,...other});
const l1={id:'l1',classId:'c',date:'2026-11-09',materials:['m1','m2','mold'],
 printPlan:[p('m1','v1','p1'),p('m2','v2','p2'),p('mold','oldv','p3'),
  p('m1','v1','p4',{_v183removed:true}),p('m1','v1','p5',{alreadyPrinted:true})]};
const l2={id:'l2',classId:'c',date:'2026-11-10',materials:['m1'],
 printPlan:[p('m1','v1','p6',{count:12,mode:'color'})]};
const cancelled={id:'cancel',classId:'c',date:'2026-11-11',materials:['m1'],
 executionV180:{type:'cancelled'},printPlan:[p('m1','v1','p7')]};
const resource=(l)=>['l1','hidden'].includes(l.id)?[{hint:'Fachbegriffe',type:'print',
 bundleItemsV176:[{materialId:'m1',variantId:'v1'}],bundleV176:{}},
 {hint:'Halbschriftlich',type:'print',
 bundleItemsV176:[{materialId:'m2',variantId:'v2'}],bundleV176:{}}]:[];
const resolve={material:id=>records[id],variant:(id,vid)=>records[id]?.variants.find(v=>v.id===vid),
 course:()=>course,hasFile:v=>v.fileKey!=='b',isActive:()=>true,resources:resource};
const audit=core.resolveJobs([l1,l2,cancelled],resolve);
assert.deepEqual(audit.available.map(x=>x.plan.id),['p1','p6']);
assert.deepEqual(audit.missing.map(x=>x.plan.id),['p2']);
assert.equal(audit.excluded.filter(x=>x.reason.includes('Alte Materialfassung')).length,1);
assert(!audit.open.some(x=>x.plan.id==='p3'),'obsolete must not be advertised in ZIP');
assert(!audit.open.some(x=>x.plan.id==='p4'),'marked removed should not be printed');
assert(!audit.open.some(x=>x.plan.id==='p5'),'already printed excluded');
assert(!audit.open.some(x=>x.plan.id==='p7'),'cancelled lesson excluded');
const hidden={...l1,id:'hidden',printPlan:[p('m1','v1','hidden')]};
const a2=core.resolveJobs([hidden],{...resolve,isActive:()=>false});
assert.equal(a2.open.length,0);
assert.equal(a2.excluded.length,1);
const duplicates=core.uniqueNames([audit.available[0],audit.available[0],audit.available[1]]);
assert.equal(new Set(duplicates.map(x=>x.name)).size,3);
assert(duplicates[0].name.startsWith('SW/2026-11-09_5f/'));
assert(duplicates[2].name.startsWith('FARBE/2026-11-10_5f/'));
assert(duplicates[0].name.endsWith('.pdf'));
const nextWeek={id:'next',classId:'c',date:'2026-11-16',materials:['m1'],
 printPlan:[p('m1','v1','next')]};
assert.equal(core.resolveJobs([l1],resolve).available.length,1,'only supplied selected week evaluated');
assert.equal(core.resolveJobs([nextWeek],resolve).available.length,1,'other selected week independent');
console.log('Selected-week print ZIP: source identity, missing files, hidden, obsolete, duplicates and file names OK.');

/* V0.33.59: explicitly selected worksheet in a misclassified material group. */
{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const other={id:'teacher',type:'standard',fileName:'Lehrkraft.pdf',fileKey:'teacher-key'};
 const worksheet={id:'sheet',type:'support',fileName:'Forschungsnotiz.pdf',fileKey:'sheet-key'};
 const solution={id:'solution',type:'solution',fileName:'Loesung.pdf',fileKey:'solution-key'};
 const material={id:'group',title:'Materialpaket',resourceType:'teacher',primaryVariantIdV183:other.id,
  assignments:[{classId:'rel6'}],variants:[other,worksheet,solution]};
 const unavailable={id:'obsolete',type:'standard',fileName:'Alt.pdf',fileKey:'old',_v183obsolete:true};
 material.variants.push(unavailable);
 const catalogMaterial={id:'catmaterial',catalogId:'cat1',resourceType:'teacher',title:'Andere Fassung',
  primaryVariantIdV183:'catteacher',variants:[{id:'catteacher',type:'standard',fileName:'Andere-Datei.pdf',fileKey:'c1'},{id:'catsheet',type:'support',fileName:'Katalog-AB.pdf',fileKey:'c2'}]};
 const state={settings:{schoolYear:'2026/27'},materials:[material,catalogMaterial],lessons:[]};
 const norm=s=>String(s||'').trim().toLowerCase();
 const byId=id=>state.materials.find(m=>m.id===id);
 const variant=(mid,vid)=>byId(mid)?.variants.find(v=>v.id===vid);
 const lesson={id:'rel6-lesson',classId:'rel6',date:'2026-12-08',status:'open',materials:[],printPlan:[],
  planReference:{material:'Forschungsnotiz'},resourceOverrides:{forschungsnotiz:'digital'}};
 let i=0;
 const bundle=(l,h,create=false)=>{const k=norm(h);if(create){l.bundles||={};l.bundles[k]||={items:[]};}return l.bundles?.[k];};
 const ctx={state,window:{},document:{querySelectorAll:()=>[],querySelector:()=>null},console,
  v184NormName:norm,resourceKeyV14:norm,hasStoredFile:v=>!!v?.fileKey,
  isPrintVariantV176:(v,m)=>m?.resourceType!=='digital'&&m?.resourceType!=='teacher'&&v?.type!=='solution',
  cls:id=>({id,students:26,subject:'Religion',name:'6a'}),v202SubjectKey:()=> 'religion',v202Grade:()=>6,
  v184CurrentCourseCatalog:()=>[{catalogId:'cat1',fileName:'Katalog-AB.pdf'}],catalogAvailableV17:()=>false,
  v182IsHeld:l=>l.status==='done',v182IsCanceled:()=>false,v183HiddenHint:()=>false,
  mat:byId,variant,resourceBundleV176:bundle,
  rawResourceLinesV14:l=>[...(l.planReference?.material||'').split('\n').filter(Boolean),...(l.customResourceHintsV176||[])],
  setResourceTypeV14:(l,h,t)=>{l.resourceOverrides||={};l.resourceOverrides[norm(h)]=t;},
  resourceTypeV14:(l,h)=>l.resourceOverrides?.[norm(h)]||'print',
  ensurePlan:(l,mid,vid)=>{const p={id:'pp'+(++i),materialId:mid,variantId:vid};l.printPlan.push(p);return p;},
  uid:prefix=>prefix+(++i),sequencePanel:()=>'',lessonMaterialCardV14:()=>'',coursePrepRowV14:()=>'',wizardPlanStepV14:()=>'',modalHtml:()=>'',wire:()=>{},render:()=>{}};
 vm.createContext(ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../schulcockpit-material-nachverknuepfung-v3347.js'),'utf8'),ctx);
 const late=ctx.window.SchulcockpitLateMaterialV3347,opts=late.candidates({classId:'rel6'});
 const chosen=opts.find(o=>o.fileName===worksheet.fileName);
 assert.equal(chosen.id,'m:group:sheet');assert.equal(late.selectedVariant(material,chosen),worksheet);
 assert.equal(late.selectedVariant(catalogMaterial,opts.find(o=>o.id==='c:cat1')).id,'catsheet');
 assert.equal(late.selectedVariant(catalogMaterial,{fileName:'Fehlt.pdf'}),null);
 assert(!opts.some(o=>o.fileName==='Alt.pdf'));
 assert.equal(late.exact('Andere Fassung',opts),'','catalog option must not suggest unrelated primary title');
 assert.equal(late.confirmPrint(worksheet,material,'color',()=>false),false);
 assert.equal(worksheet.printClassificationV3359,undefined);
 assert.equal(late.confirmPrint(worksheet,material,'none',()=>{throw Error('No prompt expected');}),true);
 let prompt='';
 assert.equal(late.confirmPrint(worksheet,material,'color',s=>{prompt=s;return true;}),true);
 assert(prompt.includes('Forschungsnotiz.pdf'));
 assert.equal(ctx.isPrintVariantV176(worksheet,material),true);
 assert.equal(ctx.isPrintVariantV176(other,material),false);
 assert.equal(material.resourceType,'teacher');
 assert.throws(()=>late.confirmPrint(solution,material,'bw',()=>true),/Lösungsfassung/);
 assert.equal(ctx.isPrintVariantV176(solution,material),false);
 assert.equal(ctx.isPrintVariantV176({...worksheet,fileName:'Andere.pdf'},material),false);
 assert.equal(ctx.isPrintVariantV176({...worksheet,fileKey:'different'},material),false);
 const x={materialId:material.id,variantId:worksheet.id,copies:'class',reuse:false};
 assert.equal(late.attach(lesson,x,'Forschungsnotiz','color'),true);
 assert.equal(lesson.resourceOverrides.forschungsnotiz,'print');
 assert.equal(lesson.printPlan.length,1);const job=lesson.printPlan[0];
 assert.equal(job.variantId,'sheet');assert.equal(job.mode,'color');assert.equal(job.count,26);
 assert.equal(job.needed,true);assert.equal(job.alreadyPrinted,false);
 const resolved=core.resolveJobs([lesson],{material:byId,variant,course:ctx.cls,hasFile:ctx.hasStoredFile,isActive:()=>true,
  resources:l=>[{hint:'Forschungsnotiz',type:ctx.resourceTypeV14(l,'Forschungsnotiz'),bundleItemsV176:bundle(l,'Forschungsnotiz').items,bundleV176:bundle(l,'Forschungsnotiz')}]});
 assert.equal(resolved.available.length,1);assert.equal(resolved.available[0].variant.fileName,'Forschungsnotiz.pdf');
 assert(core.uniqueNames(resolved.available)[0].name.startsWith('FARBE/'));
 job.alreadyPrinted=true;job.count=7;
 assert.equal(late.attach(lesson,x,'Forschungsnotiz','bw'),true);
 assert.equal(lesson.printPlan.length,1);assert.equal(job.count,7);assert.equal(job.mode,'color');assert.equal(job.alreadyPrinted,true);
 const held={id:'held',status:'done',printPlan:[]};
 assert.equal(late.attach(held,x,'Forschungsnotiz','color'),false);assert.equal(held.printPlan.length,0);
 const protectedCard={id:'protected',status:'open',classId:'rel6',resourceOverrides:{forschungsnotiz:'ignore'},printPlan:[]};
 assert.equal(late.attach(protectedCard,x,'Forschungsnotiz','color'),false);
 console.log('V3359 late link: exact variant, file-specific print correction, colored print queue, cancellation and protected choices OK');
}
