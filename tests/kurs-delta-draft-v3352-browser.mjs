import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),port=19352;
const profile=await mkdtemp(join(tmpdir(),'sc-v3352-'));
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox',
 '--disable-gpu','--remote-debugging-port='+port,'--remote-allow-origins=*',
 '--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let ws,id=0;const pending=new Map(),exceptions=[];
const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;
 pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
const evaluate=async expression=>{const r=(await send('Runtime.evaluate',
 {expression,returnByValue:true,awaitPromise:true})).result;
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;};
try{
 let target;for(let i=0;i<100&&!target;i++){try{target=(await(await fetch(
  'http://127.0.0.1:'+port+'/json')).json()).find(x=>x.type==='page');}catch{}await sleep(100);}
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);
  pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m);}
  if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.navigate',{url:'http://127.0.0.1:8768/index.html'});let rrReleaseReady=false;for(let rrWait=0;rrWait<200&&!rrReleaseReady;rrWait++){rrReleaseReady=await evaluate("document.readyState==='complete'&&typeof window.SchulcockpitReplacementWorkspaceV3356==='object'&&document.querySelector('.brand small')?.textContent.includes('V0.33.56')");if(!rrReleaseReady)await sleep(100);}if(!rrReleaseReady)throw Error('Release V0.33.56 did not finish loading.');
 let ready=false;for(let i=0;i<200&&!ready;i++){ready=await evaluate("typeof SchulcockpitCourseDeltaV3348==='object'&&v186Ready");if(!ready)await sleep(100);}
 if(!ready){const loaded=await evaluate("[...document.scripts].slice(-8).map(x=>x.src)");throw Error('V3348 nicht geladen; '+JSON.stringify({loaded,exceptions}));}
 const first=await evaluate(`(async()=>{
  await fileStorePut('__v3352_old_state__',new File([JSON.stringify(state)],'old.json',{type:'application/json'}));
  state.settings.schoolYear='2026/27';state.classes=[{id:'draft-r5',subject:'Religion',name:'5x'}];
  state.timetable=[{id:'draft-tt',classId:'draft-r5',weekday:4,slot:1,period:'1. Block'}];
  state.sequences=[{id:'draft-q',classId:'draft-r5',title:'Vertrauen',schoolYearV190:'2026/27',
   startDate:'2026-12-10',plan:[{id:'draft-u',title:'Psalm 23',plannedDate:'2026-12-10',plannedSlotV272:1}]}];
  state.lessons=[];state.assessments=[];await saveState();
  SchulcockpitCourseDeltaV3348.open('draft-r5','2026/27');
  const raw='Antwort vor Neustart <SCHULCOCKPIT_COURSE_PLAN_DELTA>{"schema":"schulcockpit.course-plan-delta.v1"}</SCHULCOCKPIT_COURSE_PLAN_DELTA>';
  const el=document.querySelector('[data-v3348-raw]');el.value=raw;el.dispatchEvent(new Event('input',{bubbles:true}));
  await SchulcockpitCourseDeltaV3348.flushDraft();
  const key=SchulcockpitCourseDeltaV3348.draftKey('draft-r5','2026/27'),saved=await fileStoreGet(key);
  return {saved:!!saved?.blob,raw};
 })()`);
 if(!first.saved)throw Error('Kursdelta-Entwurf wurde nicht gespeichert.');
 await evaluate("window.__scV3352BeforeReload=true");
 await send('Page.reload');
 let reloaded=false;
 for(let i=0;i<200&&!reloaded;i++){try{reloaded=await evaluate("!window.__scV3352BeforeReload&&document.readyState==='complete'&&typeof SchulcockpitCourseDeltaV3348==='object'&&v186Ready");}catch{}if(!reloaded)await sleep(100);}
 if(!reloaded)throw Error('Kursdelta nach Reload nicht bereit: '+JSON.stringify(exceptions));
 const second=await evaluate(`(async()=>{
  SchulcockpitCourseDeltaV3348.open('draft-r5','2026/27');
  for(let i=0;i<100&&!document.querySelector('[data-v3348-raw]')?.value.includes('Antwort vor Neustart');i++)
   await new Promise(r=>setTimeout(r,30));
  const restored=document.querySelector('[data-v3348-raw]')?.value.includes('Antwort vor Neustart');
  const resumed=document.querySelector('.modal .okbox[role="status"]')?.textContent.includes('Entwurf');
  modal=null;state.sequences[0].plan[0].title='Geänderter Basisplan';await saveState();
  SchulcockpitCourseDeltaV3348.open('draft-r5','2026/27');
  for(let i=0;i<100&&!document.querySelector('.modal .okbox[role="status"]')?.textContent.includes('Kursplan hat sich');i++)
   await new Promise(r=>setTimeout(r,30));
  const stale=document.querySelector('.modal .okbox[role="status"]')?.textContent.includes('Kursplan hat sich');
  const rawKept=document.querySelector('[data-v3348-raw]')?.value.includes('Antwort vor Neustart');
  const oldConfirm=window.confirm;window.confirm=()=>true;document.querySelector('[data-v3348-discard]').click();
  const key=SchulcockpitCourseDeltaV3348.draftKey('draft-r5','2026/27');
  for(let i=0;i<100&&(await fileStoreGet(key))?.blob;i++)await new Promise(r=>setTimeout(r,30));
  const removed=!(await fileStoreGet(key))?.blob;window.confirm=oldConfirm;
  const backup=await fileStoreGet('__v3352_old_state__');state=JSON.parse(await backup.blob.text());
  await saveState();await fileStoreDelete('__v3352_old_state__');render();
  return {restored,resumed,stale,rawKept,removed,closed:modal===null,
   version:document.querySelector('.brand small').textContent};
 })()`);
 if(!Object.values(second).every(Boolean)||!second.version.includes('V0.33.56')){
  console.log('::error title=V3352 browser result::'+JSON.stringify(second));throw Error(JSON.stringify(second));
 }
 console.log('V3352 browser: course delta draft survives reload, detects stale base and discards cleanly OK');
}catch(error){console.log('::error title=V3352 browser exception::'+String(error?.stack||error));throw error;
}finally{ws?.close();chrome.kill('SIGTERM');await new Promise(r=>chrome.once('exit',r));
 await sleep(200);await rm(profile,{recursive:true,force:true});}
