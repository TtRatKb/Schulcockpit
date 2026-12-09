/* V0.33.64 – local image assignment in the presentation step. */
(function(){
'use strict';
const core=SC_LESSON_QUALITY_V299,limit=20*1024*1024,busy=new Set(),urls=new Set();
function editable(l){return l&&l.status!=='done';}
function record(sl){
 const name=String(sl.imageMaterial||'');
 const matches=state.materials.filter(m=>m.title===name);
 if(!name||matches.length!==1)return null;
 return (matches[0].variants||[]).find(x=>hasStoredFile(x)&&/\.(png|jpe?g)$/i.test(x.fileName||''))||null;
}
function cards(l){
 if(!editable(l))return '';
 const list=(l.slides||[]).filter(s=>core.imageBrief(s));
 if(!list.length)return '';
 return '<section class="panel sc-image-briefs"><h3>Bildimpulse vorbereiten</h3><p>Bild auswählen oder aus dem Finder ablegen. Es wird lokal gespeichert und der richtigen Folie zugeordnet, ohne Druckauftrag.</p>'+list.map(sl=>{
 const b=core.imageBrief(sl),v=record(sl),id=esc(sl.id),lid=esc(l.id);
 return '<article class="panel sc-image-card"><strong>'+esc(sl.title||'Bildimpuls')+'</strong><p>'+esc(b.hint)+'</p>'+
 (b.source?'<p><a href="'+esc(b.source)+'" target="_blank" rel="noopener noreferrer">Originalquelle öffnen</a></p>':'')+
 (b.direct?'<p><a href="'+esc(b.direct)+'" target="_blank" rel="noopener noreferrer">Bilddatei öffnen</a> · <button class="secondary" data-sc-image-url="'+id+'" data-sc-image-lesson="'+lid+'">Bilddatei übernehmen</button></p>':'')+
 (b.rights?'<p>Rechteangabe (prüfen): '+esc(b.rights)+'</p>':'')+
 (b.questions?'<p>Beobachtungsfragen: '+esc(b.questions)+'</p>':'')+
 '<p>'+(v?'✓ Bild zugeordnet: '+esc(v.fileName):'Bild fehlt – Platzhalter bleibt bis zur Zuordnung.')+'</p>'+
 (v?'<img alt="Vorschau des zugeordneten Bildes" data-sc-image-preview="'+esc(v.fileKey)+'" style="max-width:100%;max-height:180px;object-fit:contain;display:none">':'')+
 '<label class="upload-button">'+(v?'Anderes Bild zuordnen':'PNG/JPG zuordnen')+'<input type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" hidden data-sc-image-upload="'+id+'" data-sc-image-lesson="'+lid+'"></label>'+
 '<div tabindex="0" data-sc-image-paste="'+id+'" data-sc-image-lesson="'+lid+'" class="microcopy">Hier klicken und Bild aus Zwischenablage einfügen (Strg/Cmd+V).</div></article>';
 }).join('')+'</section>';
}
async function assign(l,sl,file){
 if(!editable(l)||!l.slides.includes(sl)||!core.imageBrief(sl))throw Error('Diese Folie ist nicht mehr bearbeitbar.');
 if(!file||!file.size||file.size>limit)throw Error('Bitte ein PNG/JPG bis 20 MB auswählen.');
 const ext=core.imageFormat(new Uint8Array(await file.slice(0,12).arrayBuffer()));
 if(!ext)throw Error('Die Datei ist kein PNG/JPG. Bitte als PNG oder JPG speichern.');
 const blob=new Blob([file],{type:ext==='png'?'image/png':'image/jpeg'});
 const check=URL.createObjectURL(blob);
 try{await new Promise((resolve,reject)=>{const img=new Image();img.onload=resolve;img.onerror=()=>reject(Error('Bilddatei kann nicht geöffnet werden.'));img.src=check;});}finally{URL.revokeObjectURL(check);}
 const mid=uid('mat'),vid=uid('var'),key='material-'+mid+'-'+vid;
 const filename=(String(file.name||'Bildimpuls').replace(/\.[^.]+$/,'')||'Bildimpuls')+'.'+ext;
 const title='Bildimpuls '+mid,b=core.imageBrief(sl);
 const v={id:vid,type:'standard',label:'Standard',available:true,fileName:filename,fileKey:key};
 const material={id:mid,title,kind:'file',source:b.source||'Bildimpuls',pages:'',tasks:'',variants:[v],improvementFlags:[]};
 await fileStorePut(key,new File([blob],filename,{type:blob.type}));
 storedFileKeys.add(key);
 if(!editable(l)||lesson(l.id)!==l||!l.slides.includes(sl)){await fileStoreDelete(key);storedFileKeys.delete(key);throw Error('Stunde wurde zwischenzeitlich geändert; Bild nicht zugeordnet.');}
 const prior={type:sl.type,imageMaterial:sl.imageMaterial,notes:sl.notes,content:sl.content,ready:l.presentationReady};
 state.materials.push(material);
 sl.type='bildimpuls';sl.imageMaterial=title;
 const questions=(sl.content||[]).filter(x=>!String(x).startsWith('Bildimpuls vorbereiten'));
 sl.notes=String(sl.notes||'').replace('[BILDVORSCHLAG – NICHT AUTOMATISCH EINGEFÜGT]','[BILDVORSCHLAG – LOKALE DATEI ZUGEORDNET]').replace(/Vor dem Unterricht ein rechtlich nutzbares PNG\/JPG in den Materialhub legen und auf der Folie ergänzen\./,'Bilddatei lokal zugeordnet.');
 if(questions.length&&!sl.notes.includes('Beobachtungsfragen:'))sl.notes+='\nBeobachtungsfragen: '+questions.join(' · ');
 sl.content=questions;l.presentationReady=false;
 try{await saveState();}catch(e){state.materials=state.materials.filter(m=>m!==material);sl.type=prior.type;sl.imageMaterial=prior.imageMaterial;sl.notes=prior.notes;sl.content=prior.content;l.presentationReady=prior.ready;try{await fileStoreDelete(key);storedFileKeys.delete(key);}catch(cleanupError){console.warn('Bilddatei konnte nicht bereinigt werden',cleanupError);}throw e;}
}
async function run(el,id,loader){
 const l=lesson(el.dataset.scImageLesson),sl=l?.slides?.find(s=>s.id===id);
 if(!sl||!editable(l)||busy.has(id))return;
 busy.add(id);el.disabled=true;
 try{await assign(l,sl,await loader());render();}catch(e){alert('Bild nicht zugeordnet: '+(e.message||e)+' Bitte ggf. die Originaldatei herunterladen und ablegen.');}finally{busy.delete(id);el.disabled=false;}
}
const oldPpt=wizardPptStepV14;
wizardPptStepV14=function(l){const html=oldPpt(l);return html.replace('<div class="wizard-footer-v14">',cards(l)+'<div class="wizard-footer-v14">');};
const oldWire=wire;
wire=function(){
 oldWire();
 document.querySelectorAll('[data-sc-image-upload]').forEach(el=>el.onchange=()=>{const f=el.files?.[0];if(f)run(el,el.dataset.scImageUpload,()=>f);});
 document.querySelectorAll('[data-sc-image-paste]').forEach(el=>el.onpaste=e=>{const f=Array.from(e.clipboardData?.files||[]).find(x=>/^image\//.test(x.type));if(f){e.preventDefault();run(el,el.dataset.scImagePaste,()=>f);}});
 document.querySelectorAll('[data-sc-image-url]').forEach(el=>el.onclick=()=>{
  const l=lesson(el.dataset.scImageLesson),sl=l?.slides?.find(s=>s.id===el.dataset.scImageUrl),url=core.imageBrief(sl)?.direct;
  if(!url)return;
  run(el,el.dataset.scImageUrl,async()=>{
   const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
   if(!r.ok||!r.body)throw Error('Download nicht möglich.');
   const reader=r.body.getReader(),parts=[];let size=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit)throw Error('Bild größer als 20 MB.');parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
   return new File(parts,'Bildimpuls',{type:r.headers.get('content-type')||''});
  });
 });
 document.querySelectorAll('[data-sc-image-preview]').forEach(async el=>{
  try{const r=await fileStoreGet(el.dataset.scImagePreview);if(!r?.blob||!el.isConnected)return;const u=URL.createObjectURL(r.blob);urls.add(u);el.src=u;el.style.display='block';}catch{}
 });
};
const oldRender=render;
render=function(){for(const url of urls)URL.revokeObjectURL(url);urls.clear();oldRender();};
window.SchulcockpitImageBriefV3364={cards,assign};
})();
