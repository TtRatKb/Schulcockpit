/* V0.33.56 – private compact rubric workspace. */
(function replacementUI(){
'use strict';
const C=window.SchulcockpitReplacementV3356,KEY='replacementRubricV3356',PAGE='replacement-rubric-v3356';
const recordKey=id=>'__sc_replacement_v3356__:'+id;
let flow=null,openToken=0;
const e=esc, q=(s,r=document)=>r.querySelector(s), qa=(s,r=document)=>[...r.querySelectorAll(s)];
const current=()=>flow&&view===PAGE?flow:null;
const own=(o,k)=>C.own(o,k);
const value=(f,sid)=>own(f.rec.students,sid)?f.rec.students[sid]:C.blank();
const active=(f)=>f.roster.find(s=>s.id===f.sid);
const criterion=(f)=>f.rec.template&&C.criteria(f.rec.template).find(c=>c.id===f.cid);
const button=(text,attrs='',cls='secondary')=>'<button type="button" class="'+cls+'" '+attrs+'>'+e(text)+'</button>';
function download(name,data){const url=URL.createObjectURL(data);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function setStatus(f,text,error=false){f.status=text;f.error=error;const el=current()===f?q('[data-rr-status]'):null;if(el){el.textContent=text;el.classList.toggle('rr-error',error);}}
async function persist(f,snapshot,expected){
 const db=await v200PrivateOpen();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(V200_PRIVATE_STORE,'readwrite'),store=tx.objectStore(V200_PRIVATE_STORE),read=store.get(recordKey(f.id));let err;
  read.onsuccess=()=>{try{
   const record=read.result||{assessmentId:recordKey(f.id),classId:f.a.classId,sourceAssessmentId:f.id};
   if(record.classId!==f.a.classId||record.sourceAssessmentId!==f.id)throw Error('Privater Rasterdatensatz nicht eindeutig.');
   if((record[KEY]?.rev||0)!==expected)throw Error('Der Bewertungsbogen wurde in einem anderen Fenster geändert. Bitte lokale Sicherung erstellen und neu öffnen.');
   record[KEY]=C.validateRecord({...snapshot,rev:expected+1});record.updatedAt=new Date().toISOString();store.put(record);
  }catch(x){err=x;tx.abort();}};
  tx.oncomplete=()=>resolve(expected+1);tx.onabort=()=>reject(err||tx.error||Error('Speichern abgebrochen.'));tx.onerror=()=>reject(err||tx.error);
 });}finally{db.close();}
}
function dirty(f){
 f.edit++;setStatus(f,'Speichert …');
 if(f.pending)return f.pending;
 f.pending=(async()=>{
  while(f.saved<f.edit){
   const rev=f.edit,snap=C.clone(f.rec);
   f.rec.rev=await persist(f,snap,f.rec.rev);f.saved=rev;
  }
  setStatus(f,'Lokal gespeichert ✓');
 })().catch(err=>{setStatus(f,'Nicht gespeichert: '+err.message,true);return false;}).finally(()=>{f.pending=null;});
 return f.pending;
}
async function flush(f){
 if(f.pending)await f.pending;
 if(f.saved<f.edit){await dirty(f);}
 return f.saved===f.edit;
}
async function open(id){
 const a=v200Assessment(id);if(!a)return;
 if(current()&&!await flush(flow))return;
 const token=++openToken;
 try{
  const [rec,roster]=await Promise.all([v200PrivateGet(recordKey(id)),v200PrivateGet(v235Key(a.classId))]);
  if(token!==openToken)return;
  if(rec[KEY]&&(rec.classId!==a.classId||rec.sourceAssessmentId!==id))throw Error('Raster gehört nicht zum gewählten Fachkurs.');
  const data=rec[KEY]?C.validateRecord(rec[KEY]):C.record();
  const members=roster?.schema==='schulcockpit.private-class-roster.v1'&&roster.classId===a.classId?roster.roster:[];
  v235ValidRoster(members);
  const list=members.filter(s=>v235Participates(s)||own(data.students,s.id));
  const f={id,a,rec:data,roster:list,sid:list[0]?.id||'',cid:'',page:0,mode:data.template?'correct':'setup',edit:0,saved:0,pending:null,status:'Lokal · keine Schülerdaten an ChatGPT',error:false,others:[],preview:null,files:[],context:'',draft:'',showAll:false};
  if(data.template)f.cid=C.criteria(data.template)[0].id;
  flow=f;modal=null;view=PAGE;render();
  const others=await Promise.all((state.assessments||[]).filter(x=>x.id!==id).map(async x=>{try{const p=await v200PrivateGet(recordKey(x.id));return p[KEY]?{id:x.id,rec:C.validateRecord(p[KEY])}:null;}catch{return null;}}));
  f.others=others.filter(Boolean);if(current()===f&&f.mode==='setup')paint(f);
 }catch(err){alert('Bewertungsraster konnte nicht geöffnet werden: '+err.message);}
}
function studentProgress(f,s){return C.progress(f.rec.template,value(f,s.id));}
function statusLabel(f,s){const b=value(f,s.id);if(b.status==='missing')return 'Nicht abgegeben';if(b.status==='excluded')return 'Nicht gewertet';const p=studentProgress(f,s);return p.complete?'Fertig':p.started?'Begonnen':'Offen';}
function prompt(f){
 const sample={schema:C.SCHEMA,origin:'provided',title:'Titel',resultMode:'weighted-grade',sections:[{id:'A',title:'Bereich',weight:100,criteria:[{id:'A1',label:'Originalwortlaut',shortLabel:'Kurzbezeichnung',type:'scale',levels:[{id:'gut',label:'gut',shortLabel:'G'},{id:'mittel',label:'mittel',shortLabel:'M'},{id:'schlecht',label:'schlecht',shortLabel:'S'}],phrases:[{level:'gut',text:'Klar und nachvollziehbar.'},{level:'mittel',text:'Teilweise nachvollziehbar.'},{level:'schlecht',text:'Noch nicht nachvollziehbar.'}]}]}]};
 return 'Schulcockpit – Bewertungsbogen für eine Ersatzleistung\n\nLies ausschließlich die anonymen Aufgaben/Vorlagen in diesem Paket. Erstelle KEINE individuelle Schülerbewertung. Keine Namen oder persönlichen Angaben in der Antwort. Bei vorhandenem Raster: origin=provided, erhalte sämtliche Originalkriterien, Reihenfolge, Stufen und Gewichte; shortLabel darf sie für die Korrektur kürzen. Weitere Bemerkungen je Bereich werden automatisch angeboten. Bei Entwurf aus Aufgaben: origin=proposed, nur angekündigte bzw. aus den Aufgaben belegbare Kriterien verwenden, Rückfragen bei fehlender Grundlage. Kurze konkrete, wertschätzende Textbausteine (2–4 je Stufe), ohne Behauptungen über konkrete Schüler. Keine Noten aus qualitativen Stufen erfinden. resultMode=weighted-grade nur bei belegten Teilnotengewichten (Summe 100), sonst none. Stufen frei definierbar (2–6 pro Kriterium); für Klasse 5–7 bei entsprechendem Auftrag E/TE/NNE. Für reine Ja/Nein- bzw. Vorhanden/Nicht-vorhanden-Kriterien (z. B. jede Faltbuchseite vorhanden) immer type=checkbox mit max=1 verwenden, keine numerischen Eingabefelder und keine levels; 1=ja, 0=nein, leer=noch nicht geprüft. Für Seiten-/Vollständigkeitskriterien zusätzlich trackPageWork=true setzen; Schulcockpit verwaltet unfertige Seiten, nicht erlaubte Nacharbeit und entschuldigte fehlende Nachweise separat. Keine individuellen Seitenstatus im Import vorgeben. Alternativ type=points mit max>0 für echte Punkteskalen oder type=text (Freitext). Keine levels bei points/text/checkbox; phrases.level="" für allgemeine Bausteine. Alle IDs eindeutig und stabil. Ausschließlich einen gültigen JSON-Block zwischen SCHULCOCKPIT_REPLACEMENT_IMPORT-Markern ausgeben, keine Beispielwerte übernehmen.\n\nAnonymer Zusatzauftrag:\n'+f.context+'\n\nStruktur:\n<SCHULCOCKPIT_REPLACEMENT_IMPORT>\n'+JSON.stringify(sample,null,2)+'\n</SCHULCOCKPIT_REPLACEMENT_IMPORT>'+competencyPrompt(f);
}
async function zip(f){
 if(!f.files.length&&!f.context.trim())throw Error('Bitte leeren Bewertungsbogen oder anonymen Arbeitsauftrag ergänzen.');
 if(!confirm('Nur leere Bewertungsbögen, Aufgabenstellungen und anonymen Kontext exportieren. Keine Schülerarbeiten, Namen oder Leistungsdaten. Sind alle ausgewählten Dateien und der Zusatzauftrag frei von personenbezogenen Daten?'))return;
 const z=new JSZip();z.file('PROMPT.txt',prompt(f));
 f.files.forEach((file,i)=>z.file('Quellen/'+(i+1)+'_'+file.name.replace(/[\\/]/g,'_'),file));
 download('Schulcockpit_Bewertungsraster_ChatGPT.zip',await z.generateAsync({type:'blob'}));
}
function competencyPrompt(f){
 const c=cls(f.a.classId),cat=c&&SC_ILE_V3355.inSemester(f.a.date)?SC_ILE_V3355.catalog(c.subject,v202Grade(c),state.settings.schoolYear):[];
 return '\nOptional: Satzmindestanzahl drei mit bestehendem type=points, max=1 und sentenceMinimum=3; keine zusätzlichen Satzanzahl-Kriterien. Für passende Kompetenzbereiche darf competencyLink mit id, text (exakt aus dem folgenden Katalog), presenceId (ID des vorhandenen Seitenkriteriums, optional), reachedMinPct=70 und partialMinPct=50 ergänzt werden. extraIds (optional) benennt ausgewählte bewertbare Kriterien anderer Bereiche für eine übergreifende Kompetenz. Optional: weights als Objekt mit Kriteriums-ID und positivem Faktor (Standard 1), bonusIds als Liste tatsächlicher Zusatzkriterien (nur positiver Beitrag, nicht im Pflicht-Nenner), bonusMaxPct als maximaler Zusatz in Prozentpunkten (Standard 10). Die Angaben gelten pro Kompetenz, auch für extraIds; mindestens ein Pflichtkriterium bleibt notwendig. requireExtraEvidence=true setzt bei übergreifenden Kompetenzen mindestens einen nicht entschuldigt fehlenden Nachweis aus extraIds voraus. Keine Gewichtung ohne fachliche Grundlage erfinden. Keine erfundenen IDs. Nur tatsächliche Kompetenzbezüge verwenden, nicht jede Kompetenz erzwingen. Schwellen sind Vorschläge.\nILE-Katalog für diesen Kurs/Zeitraum: '+JSON.stringify(cat.map(c=>({id:c.id,text:c.text})))+'\n';
}
function revisionPrompt(f){
 return 'Überarbeite das folgende bestehende Schulcockpit-Bewertungsraster nach meinem Änderungsauftrag. Keine individuellen Bewertungen oder Schülerdaten. Gib das vollständige Raster als gültiges JSON im selben Schema zurück. Alle unveränderten Kriterien-IDs, Wortlaute, Typen und Stufen beibehalten; shortLabel und Textbausteine dürfen angepasst werden. Bestehende Seiten-/Vollständigkeitskriterien unverändert erhalten (auch ID und Bereich), sie tragen die Nacharbeitsstatus. Bestehende Bereichs-IDs, Gewichte und Ergebnisart erhalten. Geänderte inhaltliche Kriterien dürfen mit derselben ID korrigiert werden, deren alte Ergebnisse werden archiviert und neu bewertet; entfallende Pflichtkriterien entfernen; neue Kriterien mit neuen eindeutigen IDs ergänzen. Keine neuen, nicht angekündigten Pflichtaufgaben erfinden. Qualität der tatsächlichen Aufgaben altersangemessen differenzieren. Nur JSON, keine Leistungsdaten. Bestehende competencyLink- und sentenceMinimum-Angaben beibehalten, sofern nicht ausdrücklich geändert.\n'+competencyPrompt(f)+'\nÄnderungsauftrag:\n'+f.context+'\n\nBestehendes Raster:\n'+JSON.stringify(f.rec.template,null,2);
}
function revisionPreview(f){
 try{
  const p=C.revisionPlan(f.rec,f.preview),old=C.criteria(f.rec.template),next=C.criteria(p.template);
  const items=(ids,arr)=>ids.map(id=>e(arr.find(c=>c.id===id)?.label||id)).join(' · ');
  const changedLinks=p.template.sections.filter(g=>JSON.stringify(g.competencyLink)!==JSON.stringify(f.rec.template.sections.find(h=>h.id===g.id)?.competencyLink));
  return '<div class="rr-revision-preview"><h4>Änderungen an bestehender Bewertung</h4><p>'+p.kept.length+' unveränderte Kriterien · '+p.retainedEntries+' vorhandene Bewertungen/Bemerkungen bleiben erhalten. Alle Seiten- und Nacharbeitsstatus bleiben erhalten.</p>'+
   '<p><strong>Neu (offen):</strong> '+(items(p.added,next)||'–')+'<br><strong>Geändert (neu prüfen):</strong> '+(items(p.changed,next)||'–')+'<br><strong>Entfällt (archiviert):</strong> '+(items(p.removed,old)||'–')+'</p>'+
   (changedLinks.length?'<p><strong>Kompetenzberechnung geändert:</strong> '+changedLinks.map(g=>e(g.title)).join(' · ')+'. Die ILE-Vorschläge werden aus den erhaltenen Einzelbewertungen neu berechnet. Bereits manuell eingetragene ILE-Bewertungen werden nicht überschrieben.</p>':'')+
   '<p>'+p.archivedEntries+' bisherige kriterienspezifische Einträge werden nur im lokalen Archiv aufbewahrt. '+(p.hasGrades?'Bereits eingetragene Teil-/Gesamtnoten bleiben bestehen und müssen fachlich geprüft werden. ':'')+'Eine vollständige bisherige Fassung wird automatisch privat gesichert.</p>'+
   button('Änderungen übernehmen & weiter korrigieren','data-rr-action="revise"','primary')+'</div>';
 }catch(err){return '<p class="rr-error">'+e(err.message)+'</p>';}
}
function setup(f){
 const used=Object.keys(f.rec.students).length>0;
 return '<section class="rr-setup">'+(f.rec.template?'<h3>Bestehendes Raster sicher überarbeiten</h3><p>Unveränderte Bewertungen und alle Seitenstatus bleiben erhalten. Geänderte oder entfernte Kriterien werden privat archiviert; neue Kriterien bleiben offen. Trage unten deinen anonymen Änderungsauftrag ein oder verwende den Prompt mit deiner Aufgabenbeschreibung.</p>'+button('Änderungsprompt herunterladen','data-rr-action="revisionPrompt"','primary')+button('Nur Raster-JSON herunterladen','data-rr-action="templateExport"')+(f.rec.revisionsV3371?.length?'<small> '+f.rec.revisionsV3371.length+' alte Fassung(en) im privaten Backup enthalten.</small>':''):'')+'<h3>1 · Bewertungsraster vorbereiten</h3><p>Leeren Bewertungsbogen oder Aufgabenstellung auswählen. Keine personenbezogenen Daten.</p>'+
 '<label class="upload-button">Vorlage / Aufgaben auswählen<input data-rr-files type="file" accept=".docx,.doc,.pdf,.xlsx,.xls,.png,.jpg,.jpeg,.txt,.md" multiple></label><small>'+e(f.files.map(x=>x.name).join(' · '))+'</small>'+
 '<textarea data-rr-context placeholder="Optional: anonymer Auftrag, Fach, Jahrgang und bereits vereinbarte Kriterien">'+e(f.context)+'</textarea>'+
 button('ZIP mit ChatGPT-Prompt herunterladen','data-rr-action="zip"','primary')+
 '<h3>2 · JSON importieren</h3><label class="upload-button">JSON-Datei auswählen<input data-rr-jsonfile type="file" accept=".json,.txt,.md"></label><textarea data-rr-draft placeholder="ChatGPT-JSON hier einfügen">'+e(f.draft)+'</textarea>'+
 button('Import prüfen','data-rr-action="preview"')+
 (f.others.some(x=>x.rec.template)?'<label>Vorhandenes Raster wiederverwenden <select data-rr-reuse><option value="">Auswählen …</option>'+f.others.filter(x=>x.rec.template).map(x=>'<option value="'+e(x.id)+'">'+e(x.rec.template.title)+'</option>').join('')+'</select></label>':'')+
 (f.preview?'<div class="rr-preview"><strong>'+e(f.preview.title)+' · '+(f.preview.origin==='provided'?'Übernommene Vorlage':'Entwurf')+'</strong><p>'+C.criteria(f.preview).length+' Kriterien · '+(f.preview.resultMode==='weighted-grade'?'Gewichtete Teilnoten':'Keine automatische Gesamtnote')+'</p>'+
 f.preview.sections.map(g=>'<h4>'+e(g.title)+(g.weight===null?'':' · '+g.weight+' %')+'</h4>'+(g.competencyLink?'<p>ILE-Zuordnung: '+e(g.competencyLink.text)+' · '+(linkedCompetency(f,g)?'bestätigter Katalogtreffer':'für diesen Kurs/Zeitraum nicht gültig')+' · E ab '+g.competencyLink.reachedMinPct+' %, TE ab '+g.competencyLink.partialMinPct+' %'+(g.competencyLink.weights?' · Kriterien mit höherem Gewicht: '+e(Object.entries(g.competencyLink.weights).map(([id,w])=>(C.criteria(f.preview).find(c=>c.id===id)?.shortLabel||id)+' ×'+w).join(', ')):'')+(g.competencyLink.bonusIds?' · Zusatz (max. +'+g.competencyLink.bonusMaxPct+' Prozentpunkte): '+e(g.competencyLink.bonusIds.map(id=>C.criteria(f.preview).find(c=>c.id===id)?.shortLabel||id).join(', ')):'')+(g.competencyLink.extraIds?' · Bereichsübergreifend: '+e(g.competencyLink.extraIds.map(id=>C.criteria(f.preview).find(c=>c.id===id)?.shortLabel||id).join(', ')):'')+'</p>':'')+'<ol>'+g.criteria.map(c=>'<li>'+e(c.label)+' — '+e(c.levels?.map(x=>x.label).join(' / ')||(C.isCheck(c)?'Ankreuzen (Ja / Nein)':c.type==='points'?c.max+' Punkte':'Freitext'))+'</li>').join('')+'</ol>').join('')+
 (used?revisionPreview(f):button('Raster bestätigen & korrigieren','data-rr-action="apply"','primary'))+'</div>':'')+
 (f.rec.template?button('Zur Korrektur','data-rr-action="correct"'):'')+'<details><summary>Private Sicherung wiederherstellen</summary><p>Nur für diese Prüfung; vorhandene Bewertungen werden nicht überschrieben.</p><label class="upload-button">Privates Raster-Backup auswählen<input data-rr-restore type="file" accept=".json"></label></details></section>';
}
function gradeSelect(f,g,b){const proposed=C.gradeSuggestions(f.rec.template,b).sections[g.id];return (proposed?'<small title="G = 1 · M = 3,5 · S = 6; Kriterien gleich gewichtet">Vorschlag: '+e(proposed)+'</small> ':'')+ '<select aria-label="Teilnote '+e(g.title)+'" data-rr-grade="'+e(g.id)+'"><option value="">–</option>'+['1','2','3','4','5','6'].map(n=>'<option '+(b.grades[g.id]===n?'selected':'')+'>'+n+'</option>').join('')+'</select>';}
function criterionWeightLabel(g,c){
 const l=g.competencyLink;
 return l?.bonusIds?.includes(c.id)?' · Zusatz':(l?.weights?.[c.id]??1)!==1?' · ×'+l.weights[c.id]:'';
}
function row(f,c,b,g){
 const v=b.values[c.id],selected=f.cid===c.id,mark=b.notes[c.id]?' · ✎':'';
 const omitted=C.omittedByPage(g,c,b),tag=criterionWeightLabel(g,c);
 let controls='';
 if(omitted)controls='<small class="rr-omitted">'+(omitted==='excused'?'Nicht gewertet':'Seite nicht bearbeitet')+'</small>';
 else if(c.sentenceMinimum){
  const count=C.sentenceCount(v),no=v!==undefined&&count!==3;
  controls='<button type="button" class="rr-rate '+(count===3?'on':'')+'" data-rr-check="'+e(c.id)+'" data-value="1" aria-pressed="'+(count===3)+'" title="Mindestens drei Sätze">Ja ✓</button><button type="button" class="rr-rate '+(no?'on':'')+'" data-rr-sentence-no="'+e(c.id)+'" aria-pressed="'+no+'" title="Weniger als drei Sätze">Nein</button>'+
   (no?[1,2].map(n=>'<button type="button" class="rr-rate '+(count===n?'on':'')+'" data-rr-check="'+e(c.id)+'" data-value="'+(n/3)+'" aria-pressed="'+(count===n)+'">'+n+(n===1?' Satz':' Sätze')+'</button>').join(''):'');
 }
 else if(c.type==='scale')controls=c.levels.map((l,i)=>'<button type="button" class="rr-rate '+(v===l.id?'on':'')+'" data-rr-rate="'+e(c.id)+'" data-level="'+e(l.id)+'" data-index="'+i+'" title="'+e(l.label)+'" aria-label="'+e(c.label+': '+l.label)+'" aria-pressed="'+(v===l.id)+'">'+e(l.shortLabel)+'</button>').join('');
 else if(C.isCheck(c)&&!(c.type==='points'&&(f.partialPointId===c.id||typeof v==='number'&&v!==0&&v!==1))){
  const page=C.isSectionPageCheck(g,c),ps=page?C.pageState(c,b):'',presence=c.type==='checkbox'||page||/vorhanden|vollständigkeit|enthalten|abgegeben/i.test(c.label);
  controls=[{n:1,mark:'✓',label:page?'Vorhanden und fertig':presence?'Vorhanden / Ja':'1 Punkt',index:0},{n:0,mark:'✕',label:page?'Fehlt – nacharbeiten':presence?'Fehlt / Nein':'0 Punkte',index:2}].map(x=>'<button type="button" class="rr-rate '+(v===x.n&&!['unfinished','noMakeup','excused'].includes(ps)?'on':'')+'" data-rr-check="'+e(c.id)+'" data-value="'+x.n+'" data-index="'+x.index+'" aria-pressed="'+(v===x.n&&!['unfinished','noMakeup','excused'].includes(ps))+'" aria-label="'+e(c.label+': '+x.label)+'" title="'+e(x.label)+'">'+x.mark+'</button>').join('');
  if(page)controls+=[{state:'unfinished',mark:'◐',label:'Vorhanden, aber noch nicht fertig – beenden',index:1},{state:'noMakeup',mark:'⊘',label:'Trotz ausreichender Gelegenheit nicht bearbeitet – keine weitere Nacharbeit (NNE)',index:2},...(g.competencyLink?.presenceId===c.id?[{state:'excused',mark:'–',label:'Entschuldigt / keine ausreichende Bearbeitungsmöglichkeit – nicht gewertet',index:3}]:[])].map(x=>'<button type="button" class="rr-rate rr-page-work '+(ps===x.state?'on':'')+'" data-rr-page-work="'+e(c.id)+'" data-state="'+x.state+'" data-index="'+x.index+'" aria-pressed="'+(ps===x.state)+'" aria-label="'+e(c.label+': '+x.label)+'" title="'+e(x.label)+'">'+x.mark+'</button>').join('');
  if(c.type==='points')controls+='<button type="button" class="rr-rate" data-rr-partial="'+e(c.id)+'" title="Teilpunkte eingeben" aria-label="'+e(c.label+': Teilpunkte eingeben')+'">…</button>';
 }
 else if(c.type==='points')controls='<input class="rr-points" type="number" min="0" max="'+c.max+'" step="any" value="'+(v??'')+'" data-rr-points="'+e(c.id)+'" aria-label="'+e(c.label)+'"> / '+c.max+(C.isCheck(c)?'<button type="button" class="rr-rate" data-rr-checkmode="'+e(c.id)+'" title="Zu Ankreuzfeldern wechseln">✓ / ✕</button>':'');
 else controls=button(v?'Text ✓':'Text','data-rr-select="'+e(c.id)+'"');
 return '<div class="rr-row '+(selected?'selected':'')+'"><button class="rr-label" type="button" data-rr-select="'+e(c.id)+'" title="'+e(c.label)+'">'+e(c.shortLabel+tag+mark)+'</button><div class="rr-rates">'+controls+'</div></div>';
}
function linkedCompetency(f,g){
 const c=cls(f.a.classId),l=g.competencyLink;if(!c||!l||!SC_ILE_V3355.inSemester(f.a.date))return null;
 return SC_ILE_V3355.catalog(c.subject,v202Grade(c),state.settings.schoolYear).find(c=>c.id===l.id&&c.text===l.text)||null;
}
function competencySummary(f,g,b){
 if(!g.competencyLink)return '';
 const linked=linkedCompetency(f,g),p=linked&&C.competencyProposal(f.rec.template,g,b),excused=C.competencyNotRated(f.rec.template,g,b);
 return '<div class="rr-competency" style="padding:4px 7px;border-top:1px solid #ccc;font-size:12px;line-height:1.35" data-rr-competency="'+e(g.id)+'"><strong>ILE-Vorschlag: '+e(linked?(excused?'Nicht gewertet':p?p.status+' · '+Math.round(p.pct*10)/10+' %':'offen'):'Zuordnung prüfen')+'</strong><br><span title="'+e(g.competencyLink.text)+'">'+e(g.competencyLink.text)+'</span>'+(p?.reason?' · '+e(p.reason):'')+(g.competencyLink.extraIds?.length?' · '+g.competencyLink.extraIds.length+' Kriterien aus anderen Bereichen':'')+(g.competencyLink.bonusIds?.length?' · Zusatz bis +'+g.competencyLink.bonusMaxPct+' Prozentpunkte':'')+'</div>';
}
function group(f,chunk,b){
 const g=chunk.group;
 return '<section class="rr-group"><header><strong title="'+e(g.title)+'">'+e(g.title)+'</strong><small>'+(g.weight===null?'':g.weight+' %')+'</small></header>'+chunk.criteria.map(c=>row(f,c,b,g)).join('')+
 (chunk.last?competencySummary(f,g,b)+'<div class="rr-group-end"><button type="button" class="rr-label" data-rr-section="'+e(g.id)+'">Weitere Bemerkungen'+(b.sectionNotes[g.id]?' · ✎':'')+'</button>'+(f.rec.template.resultMode==='weighted-grade'?'<label>Teilnote '+gradeSelect(f,g,b)+'</label>':'')+'</div>':'')+'</section>';
}
function library(f){return [...f.rec.library,...f.others.flatMap(x=>x.rec.library)];}
function notePanel(f,b){
 const c=criterion(f),g=f.rec.template.sections.find(x=>x.id===f.cid);
 if(!c&&!g)return '<section class="rr-note">Kriterium anklicken, um eine Bemerkung zu ergänzen.</section>';
 const level=c?b.values[c.id]:'',isText=c?.type==='text',note=c?(isText?(b.values[c.id]||''):(b.notes[c.id]||'')):(b.sectionNotes[g.id]||'');
 const all=c?C.suggestions(c,level,library(f)):library(f).filter(x=>!x.tag);
 const phrases=all.slice(0,f.showAll?18:4);
 return '<section class="rr-note"><div class="rr-note-head"><strong title="'+e(c?.label||g.title)+'">'+e(c?.shortLabel||g.title+' · Weitere Bemerkungen')+'</strong><small>'+e(c?.levels?.find(x=>x.id===level)?.label||'')+'</small></div>'+
 '<div class="rr-phrases">'+phrases.map((p,i)=>button('+ '+p.text,'data-rr-phrase="'+i+'"')).join('')+(all.length>4?button(f.showAll?'Weniger':'Mehr …','data-rr-action="more"'):'')+'</div>'+
 '<div class="rr-note-edit"><textarea data-rr-note rows="2" maxlength="4000" placeholder="Individuelle Bemerkung …">'+e(note)+'</textarea>'+button('☆ Baustein','data-rr-action="savePhrase"')+button('☆ Allgemein','data-rr-action="saveGeneric"')+'</div></section>';
}
function deadlinePolicy(f){return f.rec.deliveryPolicy||C.deliveryDefaults();}
const deliveryLabel=v=>!v?'Offen':v.status==='onTime'?'Pünktlich':v.status==='late'?v.days+' anrechenbare Tage verspätet':v.status==='excused'?'Entschuldigt / neutral':'Noch nicht abgegeben';
const decimal=n=>Number(n).toFixed(2).replace('.',',');
function deliveryPanel(f,b){
 const t=f.rec.template,p=deadlinePolicy(f),proposed=C.gradeSuggestions(t,b,p),timing=C.deliveryAdjustment(t,b,p);
 const active=p.enabled?'Aktiv für neue Notenvorschläge':'Nur dokumentieren · ohne Noteneinfluss';
 const config='<details><summary>Fristregel für diese gesamte Ersatzleistung · '+e(active)+'</summary><p>Nur nach Prüfung der angekündigten Kriterien und schulischen Bewertungsgrundsätze aktivieren. Entschuldigte Verzögerungen bleiben neutral. Anrechenbare Tage je Teil selbst eintragen (einheitliche Zählweise). Die Abzüge addieren sich, sind insgesamt begrenzt; fachliche Teilnoten bleiben unverändert.</p><div style="display:flex;flex-wrap:wrap;gap:12px;align-items:end">'+
 '<label><input type="checkbox" data-rr-deadline-enabled '+(p.enabled?'checked':'')+'> In Notenvorschlag einbeziehen</label>'+
 [['bonus','Pünktlich: Bonus je Teil'],['perDay','Verspätet: Abschlag je Tag und Teil'],['cap','Max. Gesamtabzug (Notenstufen)']].map(([k,l])=>'<label>'+e(l)+'<br><input type="number" min="0" max="1" step="0.01" value="'+p[k]+'" data-rr-deadline-policy="'+k+'" style="width:85px"></label>').join('')+
 button('Fristregel speichern','data-rr-action="saveDeadlinePolicy"')+'</div><small>Bonus und Abzug sind Notenwerte, keine Aufgabenpunkte. Keine Änderung bereits eingetragener Noten.</small></details>';
 return '<section class="rr-note" style="gap:8px"><div class="rr-note-head"><strong>Abgabepünktlichkeit · getrennt je Bereich</strong>'+button('Einklappen','data-rr-action="delivery"')+'</div>'+
 '<div style="display:flex;flex-wrap:wrap;gap:12px">'+t.sections.map(g=>{const v=b.delivery?.[g.id];return '<div style="flex:1;min-width:190px"><strong>'+e(g.title)+'</strong><br><select data-rr-delivery-status="'+e(g.id)+'" aria-label="Abgabestatus '+e(g.title)+'">'+[['','Offen'],['onTime','Pünktlich'],['late','Verspätet'],['excused','Entschuldigt / neutral'],['missing','Noch nicht abgegeben']].map(([k,l])=>'<option value="'+k+'" '+((v?.status||'')===k?'selected':'')+'>'+l+'</option>').join('')+'</select> '+(v?.status==='late'?'<label><input data-rr-delivery-days="'+e(g.id)+'" type="number" min="1" max="3650" step="1" value="'+v.days+'" style="width:65px"> Tage</label>':'')+'</div>';}).join('')+'</div>'+
 '<small>'+e(p.enabled?(timing.complete?'Bonus −'+decimal(timing.bonus)+' · Abzug +'+decimal(timing.penalty)+(proposed.adjusted!==null&&proposed.adjusted!==undefined?' · Notenwert mit Fristregel: '+decimal(proposed.adjusted):''):'Noch nicht für alle Bereiche erfasst; kein Gesamtnotenvorschlag mit Fristregel.'):'Abgabedaten werden nur dokumentiert. Keine Notenänderung.')+'</small>'+config+'</section>';
}
const workLabels={missing:'Fehlt – nacharbeiten',unfinished:'Vorhanden – beenden',noMakeup:'Trotz ausreichender Gelegenheit nicht bearbeitet – keine weitere Nacharbeit',open:'Noch nicht kontrolliert / bewertet'};
function workLegend(t){return t.sections.some(g=>g.criteria.some(c=>C.isSectionPageCheck(g,c)))?'<p class="rr-work-legend"><strong>Seiten:</strong> ✓ fertig · ✕ fehlt (nacharbeiten) · ◐ unfertig (beenden) · ⊘ trotz Gelegenheit nicht bearbeitet (keine weitere Nacharbeit; ILE: NNE)'+(t.sections.some(g=>g.competencyLink?.presenceId)?' · – entschuldigt / nicht gewertet':'')+'</p>':'';}
function workOverview(f,printing=false){
 const t=f.rec.template,labels=C.reworkDisplayLabels(t);
 const list=f.roster.filter(s=>value(f,s.id).status==='present').map(s=>({s,rows:C.reworkRows(t,value(f,s.id)).filter(r=>['missing','unfinished','noMakeup'].includes(r.state))})).filter(x=>x.rows.length);
 const short=r=>labels.get(r.id)||r.section;
 const part=(x,st)=>{
  const rows=x.rows.filter(r=>r.state===st);if(!rows.length)return '';
  return '<div class="rr-work-line" data-rr-work-category="'+st+'">'+(st==='missing'?'<small>Fehlt: </small>':st==='unfinished'?'<small>Beenden: </small>':'')+rows.map(r=>printing?e(short(r)):'<button class="rr-work-link" type="button" title="'+e(r.section+' · '+r.label)+'" data-rr-work-student="'+e(x.s.id)+'" data-rr-work-criterion="'+e(r.id)+'">'+e(short(r))+'</button>').join('<span class="rr-work-sep">, </span>')+'</div>';
 };
 const need=list.filter(x=>x.rows.some(r=>r.state!=='noMakeup')).length,blocked=list.filter(x=>x.rows.some(r=>r.state==='noMakeup')).length;
 return '<section class="rr-setup rr-work-overview"><div class="rr-note-head"><h3>Nacharbeit · '+e(cls(f.a.classId)?.name||'')+'</h3>'+(printing?'':button('Liste drucken / PDF','data-rr-action="printWork"','primary')+button('Checkliste drucken','data-rr-action="printChecklist"')+button('Weiter korrigieren','data-rr-action="correct"'))+'</div>'+
 (printing?'<p>'+e(t.title)+' · Stand: '+e(new Date().toLocaleDateString('de-DE'))+'</p>':'')+'<p class="rr-work-summary">'+need+' mit Nacharbeit · '+blocked+' trotz Anwesenheit nicht bearbeitet</p>'+
 (list.length?'<table class="rr-work-table"><colgroup><col style="width:25%"><col style="width:40%"><col style="width:35%"></colgroup><thead><tr><th>Kind</th><th>Nacharbeiten / beenden</th><th>Trotz Gelegenheit nicht bearbeitet<br><small>Keine Nacharbeit · NNE</small></th></tr></thead><tbody>'+list.map(x=>'<tr'+(printing?'':' data-rr-work-child="'+e(x.s.id)+'"')+'><th scope="row">'+(printing?e(x.s.name):'<button class="rr-work-link" type="button" data-rr-jump="'+e(x.s.id)+'">'+e(x.s.name)+'</button>')+'</th><td>'+(part(x,'missing')+part(x,'unfinished')||'–')+'</td><td>'+(part(x,'noMakeup')||'–')+'</td></tr>').join('')+'</tbody></table>':'<p>Keine eingetragenen Nacharbeiten oder ausgeschlossenen Seiten.</p>')+'</section>';
}
function correct(f){
 if(!f.rec.template)return setup(f);
 if(!f.roster.length)return '<p>Bitte zuerst die lokale Klassenliste des Fachkurses anlegen.</p>'+button('Zur Klassenverwaltung','data-rr-action="rosters"');
 const s=active(f)||f.roster[0],b=value(f,s.id),p=studentProgress(f,s),index=f.roster.indexOf(s),done=f.roster.filter(x=>studentProgress(f,x).complete).length;
 const pages=C.pages(f.rec.template,window.innerWidth,window.innerHeight);f.page=Math.max(0,Math.min(f.page,pages.length-1));
 const policy=deadlinePolicy(f),proposed=C.gradeSuggestions(f.rec.template,b,policy);
 return '<div class="rr-student"><button type="button" data-rr-action="prev" '+(index===0?'disabled':'')+'>←</button><select data-rr-student aria-label="Kind">'+f.roster.map(x=>'<option value="'+e(x.id)+'" '+(x.id===s.id?'selected':'')+'>'+e(x.name)+' · '+statusLabel(f,x)+'</option>').join('')+'</select><button type="button" data-rr-action="next" '+(index===f.roster.length-1?'disabled':'')+'>→</button><span>'+p.n+'/'+p.total+' Kriterien · '+done+'/'+f.roster.length+' fertig</span><select data-rr-part aria-label="Abgabestatus">'+[['present','Abgegeben'],['missing','Nicht abgegeben'],['excluded','Nicht gewertet']].map(([k,l])=>'<option value="'+k+'" '+(b.status===k?'selected':'')+'>'+l+'</option>').join('')+'</select>'+button('Abgaben · '+f.rec.template.sections.filter(g=>b.delivery?.[g.id]).length+'/'+f.rec.template.sections.length,'data-rr-action="delivery"')+'</div>'+(f.deliveryOpen?deliveryPanel(f,b):'')+
 (b.status!=='present'?'<div class="rr-inactive">Nicht in die Bewertung einbezogen. Bereits vorhandene Eingaben bleiben erhalten.</div>':
 workLegend(f.rec.template)+'<div class="rr-matrix" style="--rr-columns:'+pages[f.page].length+'">'+pages[f.page].map(ch=>group(f,ch,b)).join('')+'</div>'+ (pages.length>1?'<div class="rr-paging">'+button('← Bereich','data-rr-action="pagePrev" '+(f.page===0?'disabled':''))+'<span>Ansicht '+(f.page+1)+' / '+pages.length+'</span>'+button('Bereich →','data-rr-action="pageNext" '+(f.page===pages.length-1?'disabled':''))+'</div>':'')+notePanel(f,b))+
 '<footer class="rr-bottom">'+(b.status==='present'&&f.rec.template.resultMode==='weighted-grade'?'<span title="Vorhandene Teilnoten, sonst berechnete Vorschläge">Gewichteter Wert: <strong>'+(proposed.weighted?.toFixed(2).replace('.',',')??'–')+'</strong></span>'+(policy.enabled?'<span>Mit Fristregel: <strong>'+(proposed.adjusted===null||proposed.adjusted===undefined?'offen':decimal(proposed.adjusted))+'</strong></span>':'')+'<label>Gesamtnote '+(proposed.finalGrade?'<small>Vorschlag: '+e(proposed.finalGrade)+'</small> ':'')+'<select data-rr-final><option value="">–</option>'+['1','2','3','4','5','6'].map(n=>'<option '+(b.finalGrade===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+(proposed.canApply?button('Vorschläge übernehmen','data-rr-action="applyGrades" title="G = 1 · M = 3,5 · S = 6; bestehende Noten bleiben erhalten"'):'')+(policy.enabled&&proposed.finalGrade&&b.finalGrade&&proposed.finalGrade!==b.finalGrade?button('Fristvorschlag übernehmen','data-rr-action="applyDeadlineGrade"'):''):'')+
 '<span class="rr-spacer"></span>'+button('Nacharbeit','data-rr-action="work"')+button('Checkliste drucken','data-rr-action="printChecklist"')+button('Rückgabe','data-rr-action="return"')+button('Fertig & weiter →','data-rr-action="finish" '+((p.complete||b.status!=='present')?'':'disabled'),'primary')+'</footer>';
}
function returns(f){
 const complete=f.roster.filter(s=>studentProgress(f,s).complete);
 return '<section class="rr-setup"><h3>Rückgabe · '+complete.length+' fertige Bewertungen</h3>'+'<label>Druckversion <select data-rr-pdf-mode><option value="color">Farbig</option><option value="mono">Schwarz-Weiß</option></select></label>'+button('Alle fertigen Bögen als PDF','data-rr-action="printAll" '+(complete.length?'':'disabled'),'primary')+button('Nacharbeitsübersicht','data-rr-action="work"')+
 '<div class="rr-return-list">'+f.roster.map(s=>'<div><button type="button" data-rr-jump="'+e(s.id)+'">'+e(s.name)+'</button><span>'+statusLabel(f,s)+'</span>'+button('PDF','data-rr-print="'+e(s.id)+'" '+(studentProgress(f,s).complete?'':'disabled'))+'</div>').join('')+'</div>'+button('Weiter korrigieren','data-rr-action="correct"')+'</section>';
}
function body(f){return '<header class="rr-top"><div><strong>'+e(f.rec.template?.title||f.a.title||'Ersatzleistung')+'</strong><small> · '+e((cls(f.a.classId)?.subject||'')+' '+(cls(f.a.classId)?.name||''))+'</small></div><div>'+button('Einrichten','data-rr-action="setup"')+button('Sichern','data-rr-action="backup"')+button('Schließen ×','data-rr-action="close"')+'</div></header>'+
 '<div class="rr-status" role="status" data-rr-status>'+e(f.status)+'</div>'+
 (f.error?button('Speichern erneut versuchen','data-rr-action="retry"'):'')+
 (f.mode==='setup'?setup(f):f.mode==='return'?returns(f):f.mode==='work'?workOverview(f):correct(f));}
function page(){return flow?'<div class="rr-shell" data-rr-root>'+body(flow)+'</div>':'<p>Kein Bewertungsbogen geöffnet.</p>';}
function paint(f){if(current()!==f)return;const root=q('[data-rr-root]');if(!root)return;root.innerHTML=body(f);window.SchulcockpitDropV284?.enhance();}
function update(f,fn,repaint=true){if(!active(f))return;const b=C.clone(value(f,f.sid));fn(b);f.rec.students[f.sid]=b;dirty(f);if(repaint)paint(f);else refreshProgress(f);}
function refreshProgress(f){
 const s=active(f);if(!s||!f.rec.template)return;
 const p=studentProgress(f,s),b=value(f,s.id),done=f.roster.filter(x=>studentProgress(f,x).complete).length;
 const counter=q('.rr-student span'),finish=q('[data-rr-action="finish"]'),option=q('[data-rr-student]')?.selectedOptions?.[0];
 if(counter)counter.textContent=p.n+'/'+p.total+' Kriterien · '+done+'/'+f.roster.length+' fertig';
 if(finish)finish.disabled=!(p.complete||b.status!=='present');
 if(option)option.textContent=s.name+' · '+statusLabel(f,s);
}
function select(f,cid){f.cid=cid;f.showAll=false;paint(f);}
function switchStudent(f,sid){if(f.sid!==sid){f.sid=sid;f.page=0;f.cid=C.criteria(f.rec.template)[0]?.id||'';f.partialPointId='';f.showAll=false;}paint(f);}
function navigate(f,delta){const i=f.roster.findIndex(s=>s.id===f.sid),s=f.roster[i+delta];if(s)switchStudent(f,s.id);else if(delta>0){f.mode='return';paint(f);}}
function noteValue(f,b){const c=criterion(f);return c?(c.type==='text'?b.values[c.id]||'':b.notes[c.id]||''):b.sectionNotes[f.cid]||'';}
function changeNote(f,b,raw){
 const c=criterion(f),s=raw.slice(0,4000);
 if(c?.type==='text'){if(s.trim())b.values[c.id]=s;else delete b.values[c.id];}
 else if(c){b.notes[c.id]=s;}else{b.sectionNotes[f.cid]=s;}
}
function rate(f,cid,l){const g=f.rec.template.sections.find(g=>g.criteria.some(c=>c.id===cid)),c=g?.criteria.find(x=>x.id===cid);if(!c||!C.validValue(c,l)||C.omittedByPage(g,c,value(f,f.sid)))return;f.cid=cid;f.showAll=false;update(f,b=>{const marked=!!b.pageWork?.[cid];C.clearPageWork(b,cid);if(!marked&&b.values[cid]===l)delete b.values[cid];else b.values[cid]=l;});q('[data-rr-select="'+cid+'"]')?.focus();}
function printSheet(win,title,body,extraCSS=''){
 if(!win)throw Error('Bitte Pop-ups für die Druckvorschau erlauben.');
 win.document.open();win.document.write('<!doctype html><html lang="de"><meta charset="utf-8"><title>'+e(title)+'</title><style>@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font:11pt Arial,sans-serif;color:#111;margin:0}h1{font-size:17pt;margin:0 0 6px}h2,h3{font-size:13pt;margin:8px 0 4px}p{margin:4px 0 8px}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #999;padding:5px 7px;text-align:left;vertical-align:top;overflow-wrap:anywhere}thead{display:table-header-group}thead th{background:#eee}tr{break-inside:avoid}small{font-size:9pt}.rr-work-line small{font-weight:bold;font-size:inherit}.rr-work-summary{font-weight:bold}.rr-work-overview h3{font-size:17pt;margin:0}button{margin:0 0 10px;padding:6px 12px}@media print{button{display:none}}'+extraCSS+'</style><button onclick="window.print()">Drucken / PDF speichern</button>'+body+'</html>');win.document.close();win.focus();
}
function checklistHtml(f){
 const t=f.rec.template;
 const sections=t.sections.map(g=>{
  const list=g.criteria.map(c=>{
   // The presence criterion is a simple task, not the teacher's decision rule.
   const isPresence=g.competencyLink?.presenceId===c.id||(!g.competencyLink&&c.trackPageWork===true&&!c.sentenceMinimum);
   const text=isPresence?'Die Seite / der Bereich ist vorhanden und fertig.':c.sentenceMinimum?'Ich habe mindestens drei eigene Sätze geschrieben.':c.label;
   return '<li><span class="rr-print-box" aria-hidden="true"></span><span>'+e(text)+'</span></li>';
  }).join('');
  return '<section class="rr-print-section"><h2>'+e(g.title)+'</h2>'+(g.competencyLink?'<p class="rr-print-comp">'+e(g.competencyLink.text)+'</p>':'')+'<ul>'+list+'</ul></section>';
 }).join('');
 return '<h1>Meine Checkliste</h1><p>'+e(t.title)+'</p><p>Name: ______________________________ &nbsp; Datum: ______________</p><p>Prüfe jede Aufgabe. Setze einen Haken, wenn du sie erfüllt hast. Was fehlt oder noch nicht gelungen ist, kannst du gezielt bearbeiten oder verbessern. Beachte die mit der Lehrkraft vereinbarte Nacharbeit.</p><div class="rr-print-checklist">'+sections+'</div>';
}
// V3376: print-only layout, matching the pastel classwork reports (V233).
// Do not recompute or replace saved grades; use the existing competency proposal.
// V3377: compact native A4 PDF, sharing classwork PDF primitives.
function pdfRating(c,b,g){
 const omitted=C.omittedByPage(g,c,b);if(omitted)return [omitted==='excused'?'Nicht gewertet':'Seite fehlt',''];
 const v=b.values[c.id];
 if(c.sentenceMinimum){const n=C.sentenceCount(v);return [n===3?'Ja · 3+ Sätze':n?'Nein · '+n+(n===1?' Satz':' Sätze'):v===0?'Nein · Anzahl offen':'Offen',n===3?'E':n?'TE':''];}
 if(C.isSectionPageCheck(g,c)){
  const s=C.pageState(c,b);
  if(s==='done')return ['Vorhanden / fertig','E'];
  if(s==='missing')return ['Fehlt – nacharbeiten','NNE'];
  if(s==='unfinished')return ['Vorhanden – beenden','TE'];
  if(s==='noMakeup')return ['Nicht bearbeitet – keine Nacharbeit','NNE'];
  if(s==='excused')return ['Entschuldigt / nicht gewertet',''];
 }
 if(c.type==='scale'){
  const l=c.levels.find(l=>l.id===v),k=String(l?.shortLabel||'').trim().toUpperCase();
  return [l?.label||'Offen',['E','G','GUT'].includes(k)?'E':['TE','M','MITTEL'].includes(k)?'TE':['NNE','S','SCHLECHT'].includes(k)?'NNE':''];
 }
 if(c.type==='checkbox')return v===1?['Ja','E']:v===0?['Nein','NNE']:['Offen',''];
 if(c.type==='points')return [v===undefined||v===null?'Offen':v233Number(v)+' / '+v233Number(c.max)+' P.',''];
 return ['',''];
}
function replacementPdfPages(f,s,mono=false){
 const t=f.rec.template,b=value(f,s.id),course=cls(f.a.classId),p=v233Colors({printSettingsV233:{mode:mono?'mono':'color'}});
 const X=30,R=565,W=R-X,cols=[166,88,281],floor=62;
 const date=v233Date(f.a.date),name=s.name;
 const wrap=(v,w,sz,font='F1')=>String(v??'').split(/\r?\n/).flatMap(x=>v233Wrap(x,w,sz,font));
 function layout(sz){
  const lh=sz*1.24,pad=sz<=8.5?1.5:sz<=9?2:3.2,blocks=[];
  const block=(kind,lines,h,other={})=>blocks.push({kind,lines,h,...other});
  if(t.resultMode==='weighted-grade')block('grade',wrap('Gesamtnote: '+b.finalGrade,W-18,sz+3,'F2'),(sz+3)*1.24+9);
  for(const g of t.sections){
   const heading=g.title+(g.weight===null?'':' · '+g.weight+' %');
   const lines=wrap(heading,W-16,sz+1,'F2');
   block('group',lines,lines.length*(sz+1)*1.24+8,{heading});
   if(g.competencyLink){
    const l=linkedCompetency(f,g),r=l&&C.competencyProposal(t,g,b),rating=!l?'Zuordnung prüfen':C.competencyNotRated(t,g,b)?'Nicht gewertet':r?r.status+' · '+v233Number(r.pct)+' %':'Offen';
    const cl=wrap(g.competencyLink.text+(r?.reason?' · '+r.reason:''),W-112,sz);
    const rl=wrap(rating,90,sz,'F2');
    block('competency',[cl,rl],Math.max(cl.length,rl.length)*lh+2*pad,{tone:r?.status||'',heading});
   }
   for(const c of g.criteria){
    const v=b.values[c.id],note=C.omittedByPage(g,c,b)?'':[c.type==='text'?v||'':'',b.notes[c.id]||''].filter(Boolean).join('\n'),rating=pdfRating(c,b,g);
    const label=g.competencyLink?.presenceId===c.id?'Seite vorhanden und fertig':(c.shortLabel||c.label)+criterionWeightLabel(g,c);
    const lines=[wrap(label,cols[0]-12,sz),wrap(rating[0],cols[1]-12,sz,'F2'),wrap(note,cols[2]-12,sz)];
    const n=Math.max(...lines.map(l=>l.length));
    for(let i=0;i<n;i+=32){
     const chunk=lines.map(l=>l.slice(i,i+32));block('row',chunk,Math.max(...chunk.map(l=>l.length))*lh+2*pad,{tone:rating[1],heading});
    }
   }
   if(b.sectionNotes[g.id]){
    const lines=wrap('Weitere Rückmeldung: '+b.sectionNotes[g.id],W-18,sz);
    for(let i=0;i<lines.length;i+=32){const chunk=lines.slice(i,i+32);block('note',chunk,chunk.length*lh+2*pad,{heading});}
   }
   const foot=[b.delivery?.[g.id]?'Abgabe: '+deliveryLabel(b.delivery[g.id]):'',t.resultMode==='weighted-grade'?'Teilnote: '+b.grades[g.id]:''].filter(Boolean).join('     ·     ');
   if(foot){const lines=wrap(foot,W-16,sz,'F2');block('foot',lines,lines.length*lh+2*pad,{heading});}
  }
  if(t.sections.some(g=>g.competencyLink)){const lines=wrap('E = erreicht · TE = teilweise erreicht · NNE = noch nicht erreicht. Kompetenzvorschläge aus dieser Ersatzleistung.',W-4,sz);block('legend',lines,lines.length*lh+8);}
  const title=wrap(t.title,W,18,'F4'),meta=wrap(name+'   ·   Klasse '+(course?.name||'')+(date?'   ·   '+date:''),W,10,'F2');
  const top=760-title.length*21-meta.length*13;
  return {sz,lh,pad,blocks,title,meta,top,total:blocks.reduce((n,x)=>n+x.h+(x.kind==='group'?5:0),0)};
 }
 let L;
 for(const sz of [10,9.5,9,8.5]){L=layout(sz);if(L.top-L.total>=floor)break;}
 if(L.top-L.total<floor)L=layout(9.5);
 const pages=[];let out,y;
 function begin(cont=false){
  out=[];pages.push(out);v233Fill(out,X,813,43,4,p.accent);
  v233Text(out,X,796,'ERSATZLEISTUNG · '+(course?.subject||''),9,'F2',p.muted);
  v233Text(out,R,796,state.settings.schoolYear||'',9,'F2',p.muted,'right');
  let yy=777;
  for(const line of L.title){v233Text(out,X,yy,line,18,'F4',p.ink);yy-=21;}
  for(const line of L.meta){v233Text(out,X,yy,line,10,'F2',p.ink);yy-=13;}
  if(cont){v233Text(out,X,yy,'Deine Rückmeldung · Fortsetzung',8,'F2',p.muted);yy-=12;}
  v233Line(out,X,yy+4,R,yy+4,p.line);y=yy-2;
  v233Fill(out,X,y-15,W,15,p.soft);v233Text(out,X+6,y-10,'Kriterium',8,'F2',p.muted);v233Text(out,X+cols[0]+6,y-10,'Bewertung',8,'F2',p.muted);v233Text(out,X+cols[0]+cols[1]+6,y-10,'Rückmeldung',8,'F2',p.muted);y-=15;
 }
 begin();
 const drawLines=(lines,x,top,font='F1',size=L.sz,col=p.ink,step=L.lh)=>lines.forEach((v,i)=>v233Text(out,x,top-L.pad-size-i*step,v,size,font,col));
 for(const k of L.blocks){
  const gap=k.kind==='group'?5:0;
  if(y-k.h-gap<floor){
   begin(true);
   if(k.kind!=='group'&&k.heading){
    const lines=wrap(k.heading+' (Fortsetzung)',W-16,L.sz+1,'F2'),h=lines.length*(L.sz+1)*1.24+8;
    v233Fill(out,X,y-h,W,h,p.soft);drawLines(lines,X+8,y,'F2',L.sz+1,p.ink,(L.sz+1)*1.24);y-=h;
   }
  }
  y-=gap;const low=y-k.h;
  if(k.kind==='grade'){v233Fill(out,X,low,W,k.h,p.soft);v233Fill(out,X,low,3,k.h,p.accent);drawLines(k.lines,X+9,y,'F2',L.sz+3,p.ink,(L.sz+3)*1.24);}
  else if(k.kind==='group'){v233Fill(out,X,low,W,k.h,p.dark);drawLines(k.lines,X+8,y,'F2',L.sz+1,p.white,(L.sz+1)*1.24);}
  else if(k.kind==='row'){
   v233Fill(out,X,low,W,k.h,p.stripe);v233Fill(out,X+cols[0],low,cols[1],k.h,p[k.tone]||p.soft);
   let x=X;
   for(let j=0;j<3;j++){drawLines(k.lines[j],x+6,y,j===1?'F2':'F1');v233Line(out,x,low,x,y,p.line,.45);x+=cols[j];}
   v233Line(out,R,low,R,y,p.line,.45);v233Line(out,X,low,R,low,p.line,.45);
  }else if(k.kind==='competency'){
   v233Fill(out,X,low,W,k.h,p.soft);v233Fill(out,R-104,low,104,k.h,p[k.tone]||p.soft);drawLines(k.lines[0],X+6,y);drawLines(k.lines[1],R-98,y,'F2');
  }else if(k.kind==='note'||k.kind==='foot'){v233Fill(out,X,low,W,k.h,k.kind==='note'?p.praise:p.soft);drawLines(k.lines,X+8,y,k.kind==='foot'?'F2':'F1');}
  else drawLines(k.lines,X+2,y,'F1',L.sz,p.muted);
  y=low;
 }
 v233Line(out,X,41,X+230,41,p.muted,.6);v233Text(out,X,29,'Kürzel / Unterschrift der Fachlehrkraft',8,'F1',p.muted);
 if(f.a.parentSignatureRequiredV204===true){v233Line(out,R-222,41,R,41,p.muted,.6);v233Text(out,R-222,29,'Unterschrift eines Erziehungsberechtigten',8,'F1',p.muted);}
 if(pages.length>1)pages.forEach((page,i)=>v233Text(page,R,15,(i+1)+' / '+pages.length,7.5,'F1',p.muted,'right'));
 return pages.map(p=>p.join(''));
}
function exportReplacementPdf(f,list,mono=false){
 if(!list.length)return;
 const pages=list.flatMap(s=>replacementPdfPages(f,s,mono));
 const bytes=v233PdfFromPages(pages,null);
 const name=(list.length===1?list[0].name+' ':'')+f.rec.template.title+' – Rückgabebögen';
 download(v200SafeName(name)+'.pdf',new Blob([bytes],{type:'application/pdf'}));
}
async function action(f,a,el){
 if(f.revising)return;
 if(a==='revisionPrompt'||a==='templateExport'){
  if(!f.rec.template)return;
  if(!confirm('Nur die Rasterstruktur und ggf. der anonyme Änderungsauftrag werden exportiert, keine Schülerbewertungen. Bitte prüfen, dass Titel, Kriterien und Zusatzauftrag keine personenbezogenen Daten enthalten.'))return;
  download(a==='revisionPrompt'?'Schulcockpit_Raster_Aenderungsprompt.txt':'Schulcockpit_Raster.json',new Blob([a==='revisionPrompt'?revisionPrompt(f):JSON.stringify(f.rec.template,null,2)],{type:a==='revisionPrompt'?'text/plain':'application/json'}));return;
 }
 if(a==='revise'){
  if(!f.preview||!await flush(f)||current()!==f)return;
  const proposed=f.preview,p=C.revisionPlan(f.rec,proposed);
  if(!confirm('Raster ändern? '+p.retainedEntries+' unveränderte Einträge bleiben erhalten, '+p.archivedEntries+' betroffene Einträge werden archiviert. Seitenstatus bleiben unverändert.'))return;
  const next=C.revise(f.rec,proposed,new Date().toISOString());
  f.revising=true;setStatus(f,'Rasterrevision wird lokal gespeichert …');
  try{
   f.pending=persist(f,next,f.rec.rev);next.rev=await f.pending;
   f.rec=next;f.preview=null;f.draft='';f.mode='correct';f.page=0;f.cid=C.criteria(next.template)[0].id;f.showAll=false;setStatus(f,'Rasterrevision lokal gespeichert ✓');paint(f);
  }finally{f.pending=null;f.revising=false;}
  return;
 }
 if(a==='zip')return zip(f);
 if(a==='preview'){f.preview=C.parse(f.draft);paint(f);return;}
 if(a==='apply'){if(Object.keys(f.rec.students).length)throw Error('Bewertung hat bereits begonnen.');if(!f.preview)throw Error('Zuerst Import prüfen.');f.rec.template=C.validate(f.preview);f.cid=C.criteria(f.rec.template)[0].id;f.page=0;f.mode='correct';dirty(f);paint(f);return;}
 if(a==='setup'||a==='correct'||a==='return'||a==='work'){if((a==='return'||a==='work')&&!f.rec.template)return;if(!await flush(f))return;f.mode=a;paint(f);return;}
 if(a==='close'||a==='rosters'){if(!await flush(f))return;flow=null;view=a==='close'?'evaluations':'rosters';render();return;}
 if(a==='retry'){await flush(f);paint(f);return;}
 if(a==='delivery'){f.deliveryOpen=!f.deliveryOpen;paint(f);return;}
 if(a==='saveDeadlinePolicy'){
  const enabled=!!q('[data-rr-deadline-enabled]')?.checked,p={enabled};
  for(const k of ['bonus','perDay','cap']){const el=q('[data-rr-deadline-policy="'+k+'"]');if(!el||el.value===''||!el.validity.valid)throw Error('Bitte gültige Fristwerte eintragen.');p[k]=Number(el.value);}
  const checked=C.deliveryPolicy(p);
  if(enabled&&!confirm('Fristregel für alle Kinder dieser Ersatzleistung bei neuen Notenvorschlägen berücksichtigen? Nur aktivieren, wenn die Regel fachlich und schulisch zulässig sowie transparent ist. Bestehende Noten bleiben erhalten.'))return;
  f.rec.deliveryPolicy=checked;dirty(f);paint(f);return;
 }
 if(a==='applyDeadlineGrade'){
  const b=value(f,f.sid),p=deadlinePolicy(f),proposed=C.gradeSuggestions(f.rec.template,b,p);
  if(!p.enabled||!proposed.finalGrade||!confirm('Gesamtnote '+b.finalGrade+' bewusst durch Fristvorschlag '+proposed.finalGrade+' ersetzen? Teilnoten bleiben erhalten.'))return;
  update(f,b=>{b.finalGrade=proposed.finalGrade;});return;
 }
 if(a==='applyGrades'){update(f,b=>C.applySuggestions(f.rec.template,b,deadlinePolicy(f)));return;}
 if(a==='backup'){if(!confirm('Private Sicherung enthält Leistungsdaten. Nicht in ChatGPT hochladen.'))return;if(!await flush(f))return;download('SENSIBEL_Ersatzleistung_'+v200SafeName(f.a.title)+'.json',new Blob([JSON.stringify({schema:'schulcockpit.private-replacement.backup.v1',assessmentId:f.id,classId:f.a.classId,data:f.rec},null,2)],{type:'application/json'}));return;}
 if(a==='prev'||a==='next'||a==='finish'){if(a==='finish'&&value(f,f.sid).status==='present'&&!studentProgress(f,active(f)).complete)return;if(!await flush(f))return;navigate(f,a==='prev'?-1:1);return;}
 if(a==='pagePrev'||a==='pageNext'){f.page+=a==='pagePrev'?-1:1;const pages=C.pages(f.rec.template,window.innerWidth,window.innerHeight);f.cid=pages[f.page]?.[0]?.criteria[0]?.id||f.cid;f.showAll=false;paint(f);return;}
 if(a==='more'){f.showAll=!f.showAll;paint(f);return;}
 if(a==='savePhrase'||a==='saveGeneric'){
  const input=q('[data-rr-note]'),c=criterion(f),b=value(f,f.sid),s=input?.value||'',selected=s.slice(input?.selectionStart||0,input?.selectionEnd||0).trim()||s.trim();
  if(!selected)throw Error('Bitte einen kurzen Satz schreiben oder markieren.');
  if(!confirm('Diesen Text dauerhaft wiederverwenden? Keine Namen oder individuellen persönlichen Angaben speichern.'))return;
  f.rec.library=C.addPhrase(f.rec.library,c||{label:''},c?b.values[c.id]:'',selected,a==='saveGeneric'||!c);dirty(f);paint(f);return;
 }
 if(a==='printWork'||a==='printChecklist'){
  if(!f.rec.template)return;
  const win=window.open('','_blank');if(!win)throw Error('Bitte Pop-ups für die Druckvorschau erlauben.');
  if(!await flush(f)||current()!==f){win.close();return;}
  if(a==='printWork')printSheet(win,'Nacharbeitsliste',workOverview(f,true));
  else printSheet(win,'Checkliste',checklistHtml(f),'.rr-print-checklist{column-count:2;column-gap:8mm}.rr-print-section{break-inside:auto;margin:0 0 10px}.rr-print-section h2{break-after:avoid;border-bottom:1px solid #999;padding-bottom:3px}.rr-print-comp{font-size:10pt;margin-bottom:5px}.rr-print-section ul{padding:0;margin:0;list-style:none}.rr-print-section li{display:flex;align-items:flex-start;gap:6px;margin:0 0 5px;break-inside:avoid;font-size:10pt;line-height:1.28}.rr-print-box{display:inline-block;flex:0 0 11px;height:11px;border:1px solid #333;margin-top:2px}');
  return;
 }
 if(a==='printAll'){const mono=q('[data-rr-pdf-mode]')?.value==='mono';if(await flush(f)&&current()===f)exportReplacementPdf(f,f.roster.filter(s=>studentProgress(f,s).complete),mono);}
}
function bind(f){
 const root=q('[data-rr-root]');if(!root||root.dataset.bound)return;root.dataset.bound='1';root.tabIndex=-1;queueMicrotask(()=>{if(current()===f&&document.activeElement===document.body)root.focus();});
 const guard=fn=>Promise.resolve().then(fn).catch(err=>{setStatus(f,err.message,true);alert(err.message);});
 root.addEventListener('click',ev=>{
  if(f.revising)return;
  const b=ev.target.closest('button');if(!b||b.disabled)return;
  if(b.hasAttribute('data-rr-action'))return void guard(()=>action(f,b.dataset.rrAction,b));
  if(b.hasAttribute('data-rr-page-work')){const cid=b.dataset.rrPageWork,g=f.rec.template.sections.find(x=>x.criteria.some(c=>c.id===cid)),c=g?.criteria.find(x=>x.id===cid);if(c&&C.isSectionPageCheck(g,c)&&!C.omittedByPage(g,c,value(f,f.sid))){f.cid=cid;f.showAll=false;update(f,x=>C.setPageWork(c,x,b.dataset.state));q('[data-rr-select="'+cid+'"]')?.focus();}return;}
  if(b.hasAttribute('data-rr-work-student'))return void guard(async()=>{if(!await flush(f))return;const sid=b.dataset.rrWorkStudent,cid=b.dataset.rrWorkCriterion;if(!f.roster.some(s=>s.id===sid))return;const pages=C.pages(f.rec.template,window.innerWidth,window.innerHeight),i=pages.findIndex(p=>p.some(ch=>ch.criteria.some(c=>c.id===cid)));if(i<0)return;f.sid=sid;f.cid=cid;f.page=i;f.mode='correct';f.showAll=false;paint(f);q('[data-rr-select="'+cid+'"]')?.focus();});
  if(b.hasAttribute('data-rr-sentence-no')){const cid=b.dataset.rrSentenceNo,c=C.criteria(f.rec.template).find(x=>x.id===cid);if(c?.sentenceMinimum){f.cid=cid;update(f,x=>{const v=x.values[cid];C.clearPageWork(x,cid);if(v!==undefined&&C.sentenceCount(v)!==3)delete x.values[cid];else x.values[cid]=0;});}return;}
  if(b.hasAttribute('data-rr-check')){const cid=b.dataset.rrCheck,c=C.criteria(f.rec.template).find(x=>x.id===cid);if(C.isCheck(c||{}))rate(f,cid,Number(b.dataset.value));return;}
  if(b.hasAttribute('data-rr-partial')){f.partialPointId=b.dataset.rrPartial;paint(f);q('[data-rr-points="'+f.partialPointId+'"]')?.focus();return;}
  if(b.hasAttribute('data-rr-checkmode')){const cid=b.dataset.rrCheckmode,v=value(f,f.sid).values[cid];if(typeof v==='number'&&v!==0&&v!==1){setStatus(f,'Teilpunkte sind vorhanden. Bitte den Wert zuerst auf 0, 1 oder leer ändern.',true);return;}f.partialPointId='';paint(f);return;}
  if(b.hasAttribute('data-rr-rate'))return rate(f,b.dataset.rrRate,b.dataset.level);
  if(b.hasAttribute('data-rr-select'))return select(f,b.dataset.rrSelect);
  if(b.hasAttribute('data-rr-section'))return select(f,b.dataset.rrSection);
  if(b.hasAttribute('data-rr-jump'))return void guard(async()=>{if(await flush(f)){f.mode='correct';switchStudent(f,b.dataset.rrJump);}});
  if(b.hasAttribute('data-rr-print'))return void guard(async()=>{const mono=q('[data-rr-pdf-mode]')?.value==='mono';if(await flush(f)&&current()===f){const s=f.roster.find(x=>x.id===b.dataset.rrPrint);if(s&&studentProgress(f,s).complete)exportReplacementPdf(f,[s],mono);}});
  if(b.hasAttribute('data-rr-phrase')){
   const c=criterion(f),v=value(f,f.sid),all=c?C.suggestions(c,v.values[c.id],library(f)):library(f).filter(x=>!x.tag);
   const p=all[Number(b.dataset.rrPhrase)];if(!p)return;
   if(f.rec.library.includes(p))p.count++;else if(p.tag!==undefined){const existing=f.rec.library.find(x=>x.text===p.text&&x.tag===p.tag&&x.levelLabel===p.levelLabel);if(existing)existing.count++;else if(f.rec.library.length<1500)f.rec.library.push({...p,count:1});}
   update(f,x=>changeNote(f,x,[noteValue(f,x),p.text].filter(Boolean).join(' ')));return;
  }
 });
 root.addEventListener('input',ev=>{
  if(f.revising)return;
  const t=ev.target;
  if(t.matches('[data-rr-context]'))f.context=t.value;
  if(t.matches('[data-rr-draft]')){f.draft=t.value;f.preview=null;const old=q('.rr-preview',root);if(old)old.remove();}
  if(t.matches('[data-rr-note]'))update(f,b=>changeNote(f,b,t.value),false);
 });
 root.addEventListener('change',ev=>{
  if(f.revising)return;
  const t=ev.target;
  if(t.matches('[data-rr-files]')){f.files=[...t.files];paint(f);}
  if(t.matches('[data-rr-jsonfile]')&&t.files?.length)void guard(async()=>{f.draft=await t.files[0].text();f.preview=C.parse(f.draft);paint(f);});
  if(t.matches('[data-rr-restore]'))void guard(async()=>{if(!t.files?.length)return;if(f.rec.template||Object.keys(f.rec.students).length||f.rec.library.length)throw Error('Wiederherstellung nur in einen leeren Rasterdatensatz möglich.');const payload=JSON.parse(await t.files[0].text());if(payload.schema!=='schulcockpit.private-replacement.backup.v1'||payload.assessmentId!==f.id||payload.classId!==f.a.classId)throw Error('Dieses Backup gehört nicht zu dieser Prüfung und diesem Kurs.');const restored=C.validateRecord(payload.data);if(!confirm('Private Rasterbewertung aus der Sicherung übernehmen?'))return;restored.rev=f.rec.rev;f.rec=restored;f.cid=restored.template?C.criteria(restored.template)[0].id:'';await dirty(f);if(f.saved===f.edit)f.mode=restored.template?'correct':'setup';paint(f);});
  if(t.matches('[data-rr-reuse]')){const x=f.others.find(x=>x.id===t.value);if(x){f.preview=C.clone(x.rec.template);f.draft=JSON.stringify(f.preview,null,2);paint(f);}}
  if(t.matches('[data-rr-student]'))void guard(async()=>{const sid=t.value;if(await flush(f))switchStudent(f,sid);});
  if(t.matches('[data-rr-delivery-status]')){
   const gid=t.dataset.rrDeliveryStatus;if(!f.rec.template.sections.some(g=>g.id===gid))return;
   update(f,b=>{b.delivery||={};if(!t.value)delete b.delivery[gid];else b.delivery[gid]=C.deliveryEntry({status:t.value,days:b.delivery[gid]?.days||1});});
  }
  if(t.matches('[data-rr-delivery-days]')){
   const gid=t.dataset.rrDeliveryDays;if(value(f,f.sid).delivery?.[gid]?.status!=='late')return;
   try{const entry=C.deliveryEntry({status:'late',days:Number(t.value)});update(f,b=>{b.delivery[gid]=entry;});}catch(err){alert(err.message);paint(f);}
  }
  if(t.matches('[data-rr-part]'))update(f,b=>{b.status=t.value;});
  if(t.matches('[data-rr-grade]'))update(f,b=>{if(t.value)b.grades[t.dataset.rrGrade]=t.value;else delete b.grades[t.dataset.rrGrade];});
  if(t.matches('[data-rr-final]'))update(f,b=>{b.finalGrade=t.value;});
  if(t.matches('[data-rr-points]')){const c=C.criteria(f.rec.template).find(c=>c.id===t.dataset.rrPoints),v=t.value===''?null:Number(t.value);if(v!==null&&!C.validValue(c,v)){alert('Punktzahl außerhalb des zulässigen Bereichs.');paint(f);return;}update(f,b=>{C.clearPageWork(b,c.id);if(v===null)delete b.values[c.id];else b.values[c.id]=v;});}
  // Do not rerender on textarea blur: that would swallow button clicks and text selections.
 });
 root.addEventListener('keydown',ev=>{
  if(f.mode!=='correct'||!active(f)||value(f,f.sid).status!=='present'||ev.target.matches('input,textarea,select')||ev.altKey||ev.ctrlKey||ev.metaKey)return;
  const c=criterion(f),all=C.criteria(f.rec.template);
  if(c?.type==='scale'&&/^[1-6]$/.test(ev.key)){const level=c.levels[Number(ev.key)-1];if(level){ev.preventDefault();rate(f,c.id,level.id);q('[data-rr-select="'+c.id+'"]')?.focus();}}
  if(['ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();const next=all[all.indexOf(c)+(ev.key==='ArrowDown'?1:-1)];if(next){const pages=C.pages(f.rec.template,window.innerWidth,window.innerHeight);f.page=pages.findIndex(p=>p.some(ch=>ch.criteria.some(x=>x.id===next.id)));select(f,next.id);q('[data-rr-select="'+next.id+'"]')?.focus();}}
 });
}
const prevView=viewHtml;viewHtml=function(){return view===PAGE?page():prevView();};
const prevTitle=pageTitle;pageTitle=function(){return view===PAGE?'Ersatzleistung · Bewertungsraster':prevTitle();};
const prevWire=wire;wire=function(){
 prevWire();
 if(view===PAGE&&flow){bind(flow);return;}
 if(view==='evaluations')for(const el of qa('[data-v214-open]')){
  if(el.parentElement.querySelector('[data-rr-open]'))continue;
  const b=document.createElement('button');b.type='button';b.className='secondary';b.dataset.rrOpen=el.dataset.v214Open;b.textContent='Bewertungsraster / Ersatzleistung';b.onclick=()=>void open(b.dataset.rrOpen);el.insertAdjacentElement('afterend',b);
 }
 if(view==='evaluation'&&v200Eval?.assessmentId){
  const host=q('.v214-workspace-head');if(host&&!q('[data-rr-open]',host)){const b=document.createElement('button');b.type='button';b.className='secondary';b.dataset.rrOpen=v200Eval.assessmentId;b.textContent='Bewertungsraster / Ersatzleistung';b.onclick=()=>void open(b.dataset.rrOpen);host.append(b);}
 }
};
const prevRender=render;render=function(){prevRender();const el=q('.brand small');if(el)el.textContent=state.settings.schoolYear+' · V0.33.73';};
window.SchulcockpitReplacementWorkspaceV3356={open,recordKey};
window.addEventListener('resize',()=>{const f=current();if(f?.mode==='correct'&&!document.activeElement?.matches('[data-rr-note],[data-rr-points]'))paint(f);});
window.addEventListener('beforeunload',ev=>{if(flow&&(flow.revising||flow.saved<flow.edit)){ev.preventDefault();ev.returnValue='';}});
render();
})();

