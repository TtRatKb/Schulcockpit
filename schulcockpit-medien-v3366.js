/* V0.33.66 – local media selection, image comparison and PPT hyperlinks.
 * Media metadata lives in the existing slide notes so old data/backup contracts remain valid. */
(function(){
'use strict';
const quality=SC_LESSON_QUALITY_V299,tag='[SC_MEDIA_V3366] ',P='http://schemas.openxmlformats.org/presentationml/2006/main',A='http://schemas.openxmlformats.org/drawingml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',REL='http://schemas.openxmlformats.org/package/2006/relationships';
const str=(v,n=300)=>String(v??'').replace(/[\r\n]+/g,' ').trim().slice(0,n);
const lines=v=>(Array.isArray(v)?v:[]).map(x=>str(x,500)).filter(Boolean);
const parseNote=note=>{try{
 const line=String(note||'').split('\n').find(x=>x.startsWith(tag)),d=line?JSON.parse(line.slice(tag.length)):null;
 if(!d)return null;
 const common={questions:lines(d.questions),title:str(d.title,500)};
 if(d.kind==='link'&&safe(d.url))return {kind:'link',url:safe(d.url),title:str(d.title,160),time:str(d.time,100),questions:common.questions};
 if(d.kind==='image')return {kind:'image',...common};
 if(d.kind==='compare'&&d.second)return {kind:'compare',...common,second:{hint:str(d.second.hint),source:safe(d.second.source),direct:safe(d.second.direct),rights:str(d.second.rights,200),material:str(d.second.material,400)}};
 return null;
 }catch{return null;}};
const cleanNote=note=>String(note||'').split('\n').filter(x=>!x.startsWith(tag)).join('\n').trim();
const withNote=(note,data)=>[cleanNote(note),tag+JSON.stringify(data)].filter(Boolean).join('\n');
const safe=quality.safeUrl;
function normalizeMeta(x){
 const im=x?.image2,link=safe(x?.mediaUrl);
 if(im&&typeof im==='object'){
  const second={hint:str(im.imageSuggestion||im.title||'Zweites Vergleichsbild'),source:safe(im.imageSource),direct:safe(im.imageDirectUrl),rights:str(im.imageLicense,200),material:str(im.imageMaterial,400)};
  return {kind:'compare',second};
 }
 if(link)return {kind:'link',url:link,title:str(x.mediaTitle||x.title||'Medium',160),time:str(x.mediaTime,100)};
 return null;
}
function enrich(raw,pkg){
 let offset=0;
 for(const sl of pkg.slides||[]){
  const src=(raw.slides||[]);let x=src[offset]||{};
  if(str(x.title,500)!==str(sl.title,500)){const n=src.findIndex((v,i)=>i>=offset&&str(v.title,500)===str(sl.title,500));if(n>=0)x=src[offset=n];}
  offset++;
  const data=normalizeMeta(x);if(!data)continue;
  if(data.kind==='compare'&&!quality.imageBrief(sl)&&!sl.imageMaterial){
   sl.type='text';sl.notes=[sl.notes,'[BILDVORSCHLAG – NICHT AUTOMATISCH EINGEFÜGT]','Bildvorschlag: Erstes Vergleichsbild'].filter(Boolean).join('\n');
   sl.content=['Bildimpuls vorbereiten – Bild auf dieser Folie ergänzen',...lines(sl.content)];
  }
  if(data.kind==='link'){
   sl.type='text';
   sl.notes=[sl.notes,'Medium: '+data.title,'Quelle: '+data.url,data.time?'Ausschnitt: '+data.time:''].filter(Boolean).join('\n');
  }
  sl.notes=withNote(sl.notes,data);
 }
 return pkg;
}
const oldNorm=normalizeAiPackage;
normalizeAiPackage=function(raw){return enrich(raw,oldNorm(raw));};
function localImage(name){
 const matches=state.materials.filter(m=>m.title===name);
 if(!name||matches.length!==1)return null;
 const v=(matches[0].variants||[]).find(x=>hasStoredFile(x)&&/\.(png|jpe?g)$/i.test(x.fileName||''));
 return v?{m:matches[0],v}:null;
}
function choices(){
 const counts=new Map();
 for(const m of state.materials)counts.set(m.title,(counts.get(m.title)||0)+1);
 return state.materials.filter(m=>counts.get(m.title)===1).map(m=>({m,v:(m.variants||[]).find(x=>hasStoredFile(x)&&/\.(png|jpe?g)$/i.test(x.fileName||''))})).filter(x=>x.v).sort((a,b)=>a.m.title.localeCompare(b.m.title,'de'));
}
const oldResolve=v13ResolveImage;
v13ResolveImage=async function(sl){
 const hit=localImage(sl.imageMaterial);
 if(!hit)return oldResolve(sl);
 const rec=await fileStoreGet(hit.v.fileKey),ext=rec?.name?.match(/\.(png|jpe?g)$/i)?.[1]?.toLowerCase();
 if(!rec?.blob||!ext)return null;
 return {bytes:new Uint8Array(await rec.blob.arrayBuffer()),ext:ext==='jpeg'?'jpg':ext,name:rec.name};
};
function imageQuestions(sl){
 const q=lines(sl.content).filter(x=>!x.startsWith('Bildimpuls vorbereiten'));
 if(q.length)return q;
 const old=quality.imageBrief(sl)?.questions||'';
 return old?old.split(' · ').filter(Boolean):[];
}
function selected(sl,slot){return slot===2?parseNote(sl.notes)?.second?.material||'':sl.imageMaterial||'';}
function validTarget(l,sl,slot){return l&&l.status!=='done'&&lesson(l.id)===l&&l.slides?.includes(sl)&&(slot===1?!!(quality.imageBrief(sl)||sl.imageMaterial):parseNote(sl.notes)?.kind==='compare');}
async function select(l,sl,slot,name){
 if(!validTarget(l,sl,slot)||!localImage(name))throw Error('Bild oder Folie ist nicht mehr verfügbar.');
 const before={notes:sl.notes,type:sl.type,imageMaterial:sl.imageMaterial,content:sl.content,ready:l.presentationReady};
 if(slot===1){sl.imageMaterial=name;sl.type='bildimpuls';sl.content=imageQuestions(sl);sl.notes=String(sl.notes||'').replace('[BILDVORSCHLAG – NICHT AUTOMATISCH EINGEFÜGT]','[BILDVORSCHLAG – LOKALE DATEI ZUGEORDNET]');}
 else {const data=parseNote(sl.notes);data.second.material=name;sl.notes=withNote(sl.notes,data);}
 l.presentationReady=false;
 try{await saveState();}catch(e){sl.notes=before.notes;sl.type=before.type;sl.imageMaterial=before.imageMaterial;sl.content=before.content;l.presentationReady=before.ready;throw e;}
}
async function uploadSecond(l,sl,file){
 if(!validTarget(l,sl,2)||!file?.size||file.size>20*1024*1024)throw Error('Bitte PNG/JPG bis 20 MB auswählen.');
 const ext=quality.imageFormat(new Uint8Array(await file.slice(0,12).arrayBuffer()));
 if(!ext)throw Error('Ungültige Bilddatei.');
 const blob=new Blob([file],{type:ext==='png'?'image/png':'image/jpeg'});
 await imageSize(blob);
 const id=uid('mat'),vid=uid('var'),key='material-'+id+'-'+vid,title='Bildimpuls '+id;
 const name=(String(file.name||'Bild').replace(/\.[^.]+$/,'')||'Bild')+'.'+ext;
 const mat={id,title,kind:'file',source:parseNote(sl.notes)?.second?.source||'Bildvergleich',pages:'',tasks:'',variants:[{id:vid,type:'standard',label:'Standard',available:true,fileName:name,fileKey:key}],improvementFlags:[]};
 await fileStorePut(key,new File([blob],name,{type:blob.type}));storedFileKeys.add(key);
 state.materials.push(mat);
 try{await select(l,sl,2,title);}catch(e){state.materials=state.materials.filter(m=>m!==mat);try{await fileStoreDelete(key);storedFileKeys.delete(key);}catch{}throw e;}
}
function cards(l){
 if(!l||l.status==='done')return '';
 const list=(l.slides||[]).filter(s=>quality.imageBrief(s)||parseNote(s.notes));
 if(!list.length)return '';
 const options=choices();
 function picker(sl,slot){
  const cur=selected(sl,slot);
  return '<label>Vorhandenes Bild aus Material-Hub auswählen <select data-media-pick="'+esc(sl.id)+'" data-media-slot="'+slot+'" data-media-lesson="'+esc(l.id)+'"><option value="">Bild auswählen …</option>'+options.map(({m,v})=>'<option value="'+esc(m.title)+'" '+(m.title===cur?'selected':'')+'>'+esc(m.title)+' · '+esc(v.fileName)+'</option>').join('')+'</select></label>';
 }
 return '<section class="panel"><h3>Medien &amp; Bildvergleich</h3>'+list.map(sl=>{
  const data=parseNote(sl.notes),q=imageQuestions(sl),head='<article class="panel"><strong>'+esc(sl.title||'Medienimpuls')+'</strong>';
  if(data?.kind==='link')return head+'<p><a href="'+esc(data.url)+'" target="_blank" rel="noopener noreferrer">'+esc(data.title)+' öffnen</a>'+ (data.time?' · '+esc(data.time):'')+'</p><p>Der Link wird in der Präsentation anklickbar.</p></article>';
  const cur=localImage(sl.imageMaterial),second=data?.kind==='compare'?data.second:null;
  return head+(q.length?'<p>'+esc(q.join(' · '))+'</p>':'')+picker(sl,1)+(cur?'':'<p class="muted">Erstes Bild noch nicht zugeordnet.</p>')+
   (second?'<h4>Bild 2 – '+esc(second.hint)+'</h4>'+(second.source?'<p><a href="'+esc(second.source)+'" target="_blank" rel="noopener noreferrer">Originalquelle</a></p>':'')+(second.direct?'<p><a href="'+esc(second.direct)+'" target="_blank" rel="noopener noreferrer">Bilddatei öffnen</a></p>':'')+(second.rights?'<p>'+esc(second.rights)+'</p>':'')+picker(sl,2)+(localImage(second.material)?'<p>✓ '+esc(localImage(second.material).v.fileName)+'</p>':'<p>Bild 2 fehlt noch.</p>')+'<label class="upload-button">Bild 2 als PNG/JPG zuordnen<input type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" hidden data-media-second="'+esc(sl.id)+'" data-media-lesson="'+esc(l.id)+'"></label>':'')+'</article>';
 }).join('')+'</section>';
}
const oldPpt=wizardPptStepV14;
wizardPptStepV14=function(l){return oldPpt(l).replace('<div class="wizard-footer-v14">',cards(l)+'<div class="wizard-footer-v14">');};
const oldWire=wire;
wire=function(){
 oldWire();
 const find=el=>{const l=lesson(el.dataset.mediaLesson);return [l,l?.slides?.find(s=>s.id===(el.dataset.mediaPick||el.dataset.mediaSecond))];};
 document.querySelectorAll('[data-media-pick]').forEach(el=>el.onchange=async()=>{if(!el.value)return;el.disabled=true;try{const [l,sl]=find(el);await select(l,sl,Number(el.dataset.mediaSlot),el.value);render();}catch(e){alert(e.message||e);el.disabled=false;}});
 document.querySelectorAll('[data-media-second]').forEach(el=>el.onchange=async()=>{const f=el.files?.[0];if(!f)return;el.disabled=true;try{const [l,sl]=find(el);await uploadSecond(l,sl,f);render();}catch(e){alert(e.message||e);el.disabled=false;}});
};
const oldPrompt=concretePlanningPromptV12;
concretePlanningPromptV12=function(l){
 return oldPrompt(l)+'\n\n## Medienintegration (optional, verbindliches Format wenn verwendet)\nBildimpuls: konkrete sichtbare Beobachtungsfragen in content, maximal zwei kurze Fragen. Für einen direkten Vergleich genau EINEN bildimpuls mit imageMaterial bzw. imageSuggestion für Bild 1 und zusätzlich image2 als Objekt mit imageMaterial oder imageSuggestion, optional imageSource, imageDirectUrl, imageLicense. Beide Bilder müssen zusammen sinnvoll sein; keine zwei separaten Folien. Video oder Social Media: type="text", title, content mit kurzen Beobachtungsaufträgen, mediaUrl (echter überprüfter HTTPS-Link zum Beitrag), mediaTitle, mediaTime (konkreter Zeitabschnitt falls Video). Keine erfundenen Links. Quelle, Zugang und Rechte prüfen. Nicht mehrere Medienfolien erzwingen.\n';
};
makeBrief=concretePlanningPromptV12;
const oldPhysical=v13PhysicalSlides;
v13PhysicalSlides=async function(l,layoutMap){
 const slides=(l.slides||[]).map(sl=>{
  const data=parseNote(sl.notes),q=imageQuestions(sl);
  if(data?.kind==='compare'&&(!localImage(sl.imageMaterial)||!localImage(data.second.material)))throw Error('Bildvergleich „'+sl.title+'“: Bitte beide Bilder im PowerPoint-Schritt zuordnen.');
  const image=v13SlideKind(sl)==='bild'&&q.length;
  if(!data&&!image)return sl;
  if(data?.kind==='link'||data?.kind==='compare'||image){
   const meta={...(data||{kind:'image'}),questions:q,title:data?.kind==='link'?(data.title||sl.title):sl.title||'Bildimpuls'};
   const extra=data?.kind==='compare'?['Bild 2: '+data.second.hint,data.second.source?'Quelle Bild 2: '+data.second.source:'',data.second.rights?'Rechte Bild 2: '+data.second.rights:''].filter(Boolean).join('\n'):'';
   return {...sl,notes:withNote([cleanNote(sl.notes),extra].filter(Boolean).join('\n'),meta)};
  }
  return sl;
 });
 return oldPhysical({...l,slides},layoutMap);
};
function imageSize(blob){
 if(typeof createImageBitmap==='function')return createImageBitmap(blob).then(img=>{const out=[img.width,img.height];img.close();return out;}).catch(()=>nativeSize(blob));
 return nativeSize(blob);
}
function nativeSize(blob){const url=URL.createObjectURL(blob);return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve([img.naturalWidth,img.naturalHeight]);img.onerror=()=>reject(Error('Bild kann nicht gelesen werden.'));img.src=url;}).finally(()=>URL.revokeObjectURL(url));}
const first=(n,ns,t)=>n?.getElementsByTagNameNS(ns,t)[0]||null;
const xml=(doc)=>v13Bytes(v174SerializeXmlDocument(doc));
const fit=box=>({x:box[0],y:box[1],cx:box[2],cy:box[3]});
function geom(doc,pic,b){
 const ph=first(pic,P,'ph');if(ph)ph.remove();
 const sp=first(pic,P,'spPr'),old=first(sp,A,'xfrm'),xf=doc.createElementNS(A,'a:xfrm'),off=doc.createElementNS(A,'a:off'),ext=doc.createElementNS(A,'a:ext');
 for(const k of ['x','y'])off.setAttribute(k,String(b[k]));
 for(const k of ['cx','cy'])ext.setAttribute(k,String(b[k]));
 xf.append(off,ext);if(old)old.replaceWith(xf);else sp.insertBefore(xf,sp.firstChild);
}
function addText(doc,tree,id,box,txt,size,linkId){
 if(!txt.length)return;
 const parser=new DOMParser(),wrapped=parser.parseFromString('<root xmlns:p="'+P+'" xmlns:a="'+A+'" xmlns:r="'+R+'">'+v13ManualTextXml(id,box,txt,size)+'</root>','application/xml');
 const shape=doc.importNode(wrapped.documentElement.firstElementChild,true);
 for(const rp of shape.getElementsByTagNameNS(A,'rPr')){
  const fill=doc.createElementNS(A,'a:solidFill'),rgb=doc.createElementNS(A,'a:srgbClr');rgb.setAttribute('val',linkId?'2453A0':'20202B');fill.append(rgb);rp.append(fill);
  if(linkId){rp.setAttribute('u','sng');const h=doc.createElementNS(A,'a:hlinkClick');h.setAttributeNS(R,'r:id',linkId);rp.append(h);}
 }
 const body=first(shape,A,'bodyPr');if(body){const autofit=doc.createElementNS(A,'a:normAutofit');body.append(autofit);}
 if(linkId){const nv=first(shape,P,'cNvPr'),h=doc.createElementNS(A,'a:hlinkClick');h.setAttributeNS(R,'r:id',linkId);nv.append(h);}
 tree.append(shape);
}
function addRel(doc,id,type,target,external=false){
 const el=doc.createElementNS(REL,'Relationship');el.setAttribute('Id',id);el.setAttribute('Type',R+'/'+type);el.setAttribute('Target',target);if(external)el.setAttribute('TargetMode','External');doc.documentElement.append(el);
}
function removeBodyPlaceholder(doc){for(const sp of Array.from(doc.getElementsByTagNameNS(P,'sp'))){const ph=first(sp,P,'ph');if(ph?.getAttribute('idx')==='11')sp.remove();}}
async function transform(entries){
 const files=new Map(entries),parser=new DOMParser(),parse=key=>files.has(key)?parser.parseFromString(v13String(files.get(key)),'application/xml'):null,layoutMap=v13LayoutMap(files);
 for(const [path] of [...files]){
  const m=path.match(/^ppt\/notesSlides\/notesSlide(\d+)\.xml$/);if(!m)continue;
  const n=m[1],note=parse(path);if(!note)continue;
  const marker=Array.from(note.getElementsByTagNameNS(A,'t')).find(el=>el.textContent.startsWith(tag));if(!marker)continue;
  const data=parseNote(marker.textContent);if(!data){marker.parentNode.parentNode.remove();files.set(path,xml(note));continue;}
  marker.parentNode.parentNode.remove();
  const spath='ppt/slides/slide'+n+'.xml',rpath='ppt/slides/_rels/slide'+n+'.xml.rels',doc=parse(spath),rels=parse(rpath);if(!doc||!rels)continue;
  const tree=first(doc,P,'spTree');if(!tree)continue;
  let id=Math.max(1,...Array.from(doc.getElementsByTagNameNS(P,'cNvPr')).map(x=>Number(x.getAttribute('id'))||0))+1;
  const lr=Array.from(rels.getElementsByTagNameNS(REL,'Relationship')).find(x=>x.getAttribute('Type')===R+'/slideLayout');
  const current=Number(lr?.getAttribute('Target')?.match(/slideLayout(\d+)/)?.[1]);
  const name=[...layoutMap].find(x=>x[1]===current)?.[0]||'',h=name.match(/h\d+$/i)?.[0];
  const target=layoutMap.get('textfeld - '+h)||[...layoutMap].find(([k])=>/^textfeld - h\d+$/.test(k))?.[1];
  if(!lr||!target)throw Error('Textfeld-Layout für Medienimpuls fehlt.');
  lr.setAttribute('Target','../slideLayouts/slideLayout'+target+'.xml');removeBodyPlaceholder(doc);
  if(data.kind==='link'){
   const link=safe(data.url);if(!link)throw Error('Ungültiger Medienlink.');
   addRel(rels,'rIdMediaLink','hyperlink',link,true);
   addText(doc,tree,id++,[1530000,1180000,9100000,650000],[data.title||'Medienimpuls'],2800);
   addText(doc,tree,id++,[1530000,2000000,9100000,2300000],[...(data.time?['Ausschnitt: '+data.time]:[]),...lines(data.questions)],2300);
   addText(doc,tree,id++,[1530000,4750000,9100000,650000],['▶ Medium öffnen'],2500,'rIdMediaLink');
  }else{
   const pic=first(doc,P,'pic');if(!pic)throw Error('Bildimpuls fehlt im Export.');
   const blip=first(pic,A,'blip'),rid=blip.getAttributeNS(R,'embed'),ir=Array.from(rels.getElementsByTagNameNS(REL,'Relationship')).find(x=>x.getAttribute('Id')===rid);
   const imgKey='ppt/'+String(ir?.getAttribute('Target')||'').replace(/^\.\.\//,''),bytes=files.get(imgKey);if(!bytes)throw Error('Bilddatei fehlt im Export.');
   const size=await imageSize(new Blob([bytes]));
   const compare=data.kind==='compare',boxes=compare?[[1530000,1250000,4380000,3150000],[6200000,1250000,4380000,3150000]]:[[1530000,1320000,5000000,4250000]];
   const box=SchulcockpitPptFitV3365.fitBox(fit(boxes[0]),...size);geom(doc,pic,box);
   if(compare){
    const img=await v13ResolveImage({imageMaterial:data.second.material});if(!img)throw Error('Zweites Vergleichsbild nicht verfügbar.');
    const key='sc_compare_'+n+'.'+img.ext,second=pic.cloneNode(true),nv=first(second,P,'cNvPr');
    nv.setAttribute('id',String(id++));nv.setAttribute('name','Vergleichsbild 2');first(second,A,'blip').setAttributeNS(R,'r:embed','rIdCompareImage');
    const size2=await imageSize(new Blob([img.bytes]));geom(doc,second,SchulcockpitPptFitV3365.fitBox(fit(boxes[1]),...size2));
    tree.append(second);files.set('ppt/media/'+key,img.bytes);addRel(rels,'rIdCompareImage','image','../media/'+key);
    addText(doc,tree,id++,[1530000,4400000,9100000,1250000],lines(data.questions).length?lines(data.questions):['Vergleicht die beiden Bilder.'],2100);
   }else{
    addText(doc,tree,id++,[6800000,1550000,3800000,850000],[data.title||'Bildimpuls'],2600);
    addText(doc,tree,id++,[6800000,2500000,3800000,2900000],lines(data.questions),2200);
   }
  }
  files.set(path,xml(note));files.set(spath,xml(doc));files.set(rpath,xml(rels));
 }
 return [...files];
}
const oldZip=v13ZipWrite;
v13ZipWrite=async function(entries){return oldZip(await transform(entries));};
window.SchulcockpitMediaV3366={parseNote,withNote,normalizeMeta,enrich,select,uploadSecond,cards,transform,imageQuestions};
})();
