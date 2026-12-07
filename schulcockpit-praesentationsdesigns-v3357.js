/* V0.33.57 – season-specific presentation templates, stored locally. */
(function(root){
'use strict';
const KEY='presentationDesignsV3357';
const LEGACY='__ppt_master__';
const PREFIX='__ppt_design_v3357__';
const SEASONS=[
 {id:'winter',season:'Fuyu · 冬',name:'Yuki',months:'Dezember – Februar'},
 {id:'spring',season:'Haru · 春',name:'Sakura',months:'März – Mai'},
 {id:'summer',season:'Natsu · 夏',name:'Fūrin',months:'Juni – August'},
 {id:'autumn',season:'Aki · 秋',name:'Momiji',months:'September – November'}
];
const ids=SEASONS.map(s=>s.id);
const options=['legacy',...ids];
const accept='.potx,.pptx,application/vnd.openxmlformats-officedocument.presentationml.template,application/vnd.openxmlformats-officedocument.presentationml.presentation';
function seasonForDate(date){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date||''));
 if(!m)return null;
 const n=Number(m[2]),d=Number(m[3]),y=Number(m[1]);
 if(n<1||n>12||d<1||d>new Date(Date.UTC(y,n,0)).getUTCDate())return null;
 return n===12||n<=2?'winter':n<=5?'spring':n<=8?'summer':'autumn';
}
function normalize(settings){
 const source=settings&&settings[KEY]||{},raw=source.slots||{},slots={};
 for(const s of SEASONS){
  const r=raw[s.id]||{};
  slots[s.id]={name:typeof r.name==='string'&&r.name.trim()?r.name.trim().slice(0,100):s.name,
   fileKey:typeof r.fileKey==='string'&&r.fileKey.startsWith(PREFIX)?r.fileKey:'',
   fileName:typeof r.fileName==='string'?r.fileName:''};
 }
 return {mode:['auto',...options].includes(source.mode)?source.mode:'auto',
  fallback:options.includes(source.fallback)?source.fallback:'legacy',slots};
}
function requested(config,date){return config.mode==='auto'?seasonForDate(date):config.mode;}
function ordered(config,date){
 const req=requested(config,date);
 return [...new Set([req,config.fallback].filter(Boolean))];
}
function info(settings,config,id,keys){
 if(id==='legacy')return {id,key:LEGACY,name:'Standardmaster',fileName:settings?.powerPointMasterName||'',known:!!settings?.powerPointMasterName||!!keys?.has(LEGACY)};
 const slot=config.slots[id];
 return slot?{id,key:slot.fileKey,name:slot.name,fileName:slot.fileName,known:!!slot.fileKey}:null;
}
function choose(settings,date,keys){
 const cfg=normalize(settings),req=requested(cfg,date);
 for(const id of ordered(cfg,date)){
  const item=info(settings,cfg,id,keys);
  if(item?.known&&item.key)return {...item,requested:req,fallback:id!==req};
 }
 return {id:null,key:'',name:'',fileName:'',requested:req,fallback:false};
}
function normLayout(s){return String(s||'').replace(/[–—]/g,'-').replace(/\s+/g,' ').trim().toLowerCase();}
const signatures=(()=>{
 const map=new Map(),all=[1,2,3,4,5,6,7,8,9,10,11],sig=s=>s.split(' ').filter(Boolean).sort().join(' ');
 const add=(name,ns,ph)=>ns.forEach(n=>map.set(normLayout(name+' - H'+String(n).padStart(2,'0')),sig(ph)));
 const common='3:ftr 10:dt 4:sldNum';
 map.set('title slide',sig('1:subTitle 10:dt 11:ftr 4:sldNum'));
 add('Thema',[2,4,11],'10:dt 11:body 12:body 13:body 14:body 15:body 16:body 17:body 18:body 19:body 20:body 21:body');
 add('Top/Flop Titel',[1,2,5,6,7,11],common);
 add('Top/Flop Aufgabe',[1,2,4,5,6,7],common+' 11:obj');
 add('Top/Flop Top',[1,2,4,5,6,7],common+' 11:obj');
 add('Top/Flop Flop',[1,2,4,5,6,7],common+' 11:obj 12:obj');
 add('Fehlerdetektiv',[1,2,3,4,5,6,7],common+' 11:obj');
 add('Textfeld',all,common+' 11:obj');map.set('textfeld - h05',sig('3:ftr 11:obj'));
 add('Bildimpuls',all.filter(n=>n!==9),common+' 13:pic');
 add('Arbeitsauftrag',all,common+' 13:body 14:obj 15:obj 16:obj');
 add('Arbeitsauftrag Schritte',all.filter(n=>n!==3),common+' 13:body 14:body 15:body 16:body 17:obj 18:obj 19:obj');
 add('Sicherung',all,common+' 13:body 14:body 15:body');
 add('Sicherung diskursiv',[1,2,4,5,6,7,8,9,11],common);
 add('Exit',all,common+' 13:body 14:body');
 all.forEach(n=>map.set('h'+String(n).padStart(2,'0'),''));
 return map;
})();
function checkManifest(actual){
 const seen=new Map();
 for(const x of actual){
  const name=normLayout(x.name);
  if(seen.has(name))throw Error('Doppelter Layoutname: '+x.name);
  seen.set(name,(x.placeholders||[]).slice().sort().join(' '));
 }
 for(const [name,sig] of signatures){
  if(!seen.has(name))throw Error('Layout fehlt: '+name);
  if(seen.get(name)!==sig)throw Error('Platzhalter stimmen nicht überein: '+name);
 }
 if(seen.size!==signatures.size)throw Error('Die Vorlage enthält zusätzliche Layouts. Erwartet: '+signatures.size+'.');
 return seen.size;
}
async function validateFile(file){
 if(!/\.(potx|pptx)$/i.test(file?.name||''))throw Error('Bitte eine .potx- oder .pptx-Datei auswählen.');
 if(!file.size)throw Error('Die Datei ist leer.');
 const zip=await JSZip.loadAsync(await file.arrayBuffer());
 const required=['[Content_Types].xml','ppt/presentation.xml','ppt/_rels/presentation.xml.rels','ppt/slideMasters/slideMaster1.xml','ppt/notesMasters/notesMaster1.xml'];
 for(const path of required)if(!zip.file(path))throw Error('PowerPoint-Bestandteil fehlt: '+path);
 const ns='http://schemas.openxmlformats.org/presentationml/2006/main',parser=new DOMParser();
 async function parse(path){
  const doc=parser.parseFromString(await zip.file(path).async('string'),'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw Error('Beschädigtes XML: '+path);
  return doc;
 }
 for(const path of required.slice(1))await parse(path);
 const ct=await parse('[Content_Types].xml');
 const main=[...ct.getElementsByTagNameNS('*','Override')].find(x=>x.getAttribute('PartName')==='/ppt/presentation.xml');
 if(!/^application\/vnd\.openxmlformats-officedocument\.presentationml\.(template|presentation)\.main\+xml$/.test(main?.getAttribute('ContentType')||''))throw Error('Keine gültige PowerPoint-Vorlage oder Präsentation.');
 const actual=[];
 for(const path of Object.keys(zip.files).filter(p=>/^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(p))){
  const doc=await parse(path),slide=doc.getElementsByTagNameNS(ns,'cSld')[0];
  const rel=path.replace('slideLayouts/','slideLayouts/_rels/')+'.rels';
  if(!zip.file(rel))throw Error('Layout-Verknüpfung fehlt: '+path);
  await parse(rel);
  if(!slide?.getAttribute('name'))throw Error('Layout ohne Namen: '+path);
  actual.push({name:slide.getAttribute('name'),placeholders:[...doc.getElementsByTagNameNS(ns,'ph')].map(p=>(p.getAttribute('idx')||'0')+':'+(p.getAttribute('type')||'obj'))});
 }
 return checkManifest(actual);
}
function choice(date){return choose(state.settings,date,storedFileKeys);}
async function masterRecord(date){
 const settings=state.settings,cfg=normalize(settings),preferred=choice(date);
 for(const id of ordered(cfg,date)){
  const item=info(settings,cfg,id,storedFileKeys);
  if(!item?.key)continue;
  const rec=await fileStoreGet(item.key);
  if(rec?.blob){
   if(preferred.key&&preferred.key!==item.key)alert('Die ausgewählte Vorlage ist lokal nicht mehr verfügbar. Es wird der konfigurierte Ersatzmaster verwendet: '+(rec.name||item.name)+'.');
   return rec;
  }
 }
 throw Error('Für diesen Unterrichtstermin ist keine PowerPoint-Vorlage hinterlegt. Unter Einrichten → Präsentationsdesigns kannst du die Jahreszeit oder einen Ersatzmaster auswählen.');
}
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function escape(s){return String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));}
function summary(date){const c=choice(date);return c.key?c.name+' · '+(c.fileName||'Vorlage')+(c.fallback?' (Ersatzmaster)':''):'Keine passende Vorlage hinterlegt';}
function settingsHtml(){
 const cfg=normalize(state.settings),current=choice(today()),label=id=>id==='legacy'?'Bisheriger Standardmaster':cfg.slots[id].name+' ('+SEASONS.find(s=>s.id===id).season+')';
 const opts=(values,selected)=>values.map(id=>'<option value="'+id+'"'+(id===selected?' selected':'')+'>'+escape(id==='auto'?'Automatisch nach Unterrichtsdatum':label(id))+'</option>').join('');
 const cards=SEASONS.map(s=>{
  const slot=cfg.slots[s.id];
  return '<article class="sc-ppt-design-card"><div class="section-head"><div><span class="eyebrow">'+escape(s.months)+'</span><h3>'+escape(s.season)+'</h3></div><span class="pipeline-chip '+(slot.fileKey?'ok':'open')+'">'+(slot.fileKey?'Hinterlegt':'Offen')+'</span></div>'+
   '<label>Designname<input type="text" maxlength="100" data-sc-ppt-design-name="'+s.id+'" value="'+escape(slot.name)+'"></label>'+
   '<p class="muted sc-ppt-design-filename">'+escape(slot.fileName||'Noch keine Vorlage')+'</p>'+
   '<div class="hero-actions"><label class="upload-button">'+(slot.fileKey?'Vorlage ersetzen':'Vorlage auswählen')+'<input type="file" id="sc-ppt-design-'+s.id+'" data-sc-ppt-design-file="'+s.id+'" accept="'+accept+'" hidden></label>'+
   (slot.fileKey?'<button type="button" class="danger-lite" data-sc-ppt-design-remove="'+s.id+'">Entfernen</button>':'')+'</div></article>';
 }).join('');
 return '<section class="panel sc-ppt-designs" id="sc-ppt-designs"><div class="section-head"><div><span class="eyebrow">POWERPOINT</span><h2>Präsentationsdesigns</h2></div></div>'+
  '<p>Die Vorlage wird beim Erstellen nach dem Datum der Unterrichtsstunde ausgewählt. Bereits erzeugte Präsentationen bleiben unverändert.</p>'+
  '<div class="sc-ppt-design-controls"><label>Auswahl<select data-sc-ppt-design-mode>'+opts(['auto',...options],cfg.mode)+'</select></label>'+
  '<label>Ersatzmaster, falls keine Vorlage passt<select data-sc-ppt-design-fallback>'+opts(options,cfg.fallback)+'</select></label></div>'+
  '<p class="microcopy">Heute: '+escape(current.key?summary(today()):'Noch keine passende Vorlage')+'. Bisheriger Standardmaster: '+escape(state.settings.powerPointMasterName||'nicht hinterlegt')+'.</p>'+
  '<div class="sc-ppt-design-grid">'+cards+'</div><p class="microcopy">.potx und .pptx mit den 119 Momiji-kompatiblen Layouts. Dateien bleiben lokal im Browser. Bei einem Gerätewechsel die vollständige .scbackup-Sicherung verwenden.</p><p data-sc-ppt-design-status role="status" aria-live="polite"></p></section>';
}
let busy=false;
async function commit(next){
 const previous=state.settings[KEY];state.settings[KEY]=next;
 try{await saveState();}catch(e){if(state.settings[KEY]===next){if(previous===undefined)delete state.settings[KEY];else state.settings[KEY]=previous;}throw e;}
}
async function cleanup(key){
 if(!key||!key.startsWith(PREFIX))return;
 if(Object.values(normalize(state.settings).slots).some(s=>s.fileKey===key))return;
 try{await fileStoreDelete(key);storedFileKeys.delete(key);}catch(e){console.warn('Alte Vorlage blieb lokal erhalten.',e);}
}
async function mutate(fn,message){
 if(busy)return;
 if(typeof v186Ready!=='undefined'&&!v186Ready){alert('Bitte zuerst die lokalen Daten vollständig laden lassen.');return;}
 busy=true;
 const panel=document.getElementById('sc-ppt-designs');
 panel?.querySelectorAll('input,button,select').forEach(el=>el.disabled=true);
 const status=panel?.querySelector('[data-sc-ppt-design-status]');if(status)status.textContent=message||'Wird gespeichert …';
 try{await fn();}catch(e){console.error(e);alert('Präsentationsdesign konnte nicht gespeichert werden: '+(e.message||e));}
 finally{busy=false;render();}
}
if(typeof document!=='undefined'){
 document.addEventListener('change',e=>{
  const t=e.target,d=t?.dataset;if(!d)return;
  if(d.scPptDesignFile&&ids.includes(d.scPptDesignFile)){
   const f=t.files?.[0],id=d.scPptDesignFile;if(!f)return;
   void mutate(async()=>{
    await validateFile(f);
    const cfg=normalize(state.settings),old=cfg.slots[id].fileKey,key=PREFIX+id+'_'+uid('master');
    await fileStorePut(key,f);storedFileKeys.add(key);
    cfg.slots[id]={...cfg.slots[id],fileKey:key,fileName:f.name};
    await commit(cfg);await cleanup(old);
   },'Vorlage wird geprüft und lokal gespeichert …');
  }else if(d.scPptDesignName&&ids.includes(d.scPptDesignName)){
   const id=d.scPptDesignName,value=t.value.trim().slice(0,100);
   void mutate(async()=>{const cfg=normalize(state.settings);cfg.slots[id].name=value||SEASONS.find(s=>s.id===id).name;await commit(cfg);});
  }else if('scPptDesignMode' in d&&['auto',...options].includes(t.value)){
   const value=t.value;void mutate(async()=>{const cfg=normalize(state.settings);cfg.mode=value;await commit(cfg);});
  }else if('scPptDesignFallback' in d&&options.includes(t.value)){
   const value=t.value;void mutate(async()=>{const cfg=normalize(state.settings);cfg.fallback=value;await commit(cfg);});
  }
 });
 document.addEventListener('click',e=>{
  const button=e.target.closest?.('[data-sc-ppt-design-remove]');if(!button||busy)return;
  const id=button.dataset.scPptDesignRemove;if(!ids.includes(id))return;
  if(!confirm('Diese saisonale Vorlage aus dem lokalen Speicher entfernen? Bereits erstellte Präsentationen bleiben erhalten.'))return;
  void mutate(async()=>{const cfg=normalize(state.settings),old=cfg.slots[id].fileKey;cfg.slots[id]={...cfg.slots[id],fileKey:'',fileName:''};await commit(cfg);await cleanup(old);});
 });
}

function installVersion(version='0.33.57'){
 const previous=render;
 render=function(){previous();const mark=document.querySelector('.brand small');if(mark)mark.textContent=state.settings.schoolYear+' · V'+version;};
 const mark=document.querySelector('.brand small');if(mark)mark.textContent=state.settings.schoolYear+' · V'+version;
}
const api={installVersion,KEY,LEGACY,PREFIX,SEASONS,seasonForDate,normalize,choose,signatures,checkManifest,validateFile,choice,masterRecord,summary,settingsHtml};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SC_PPT_DESIGNS_V3357=api;
})(typeof globalThis!=='undefined'?globalThis:this);
