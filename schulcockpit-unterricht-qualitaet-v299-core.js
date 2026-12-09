/* V0.29.9 – keep researched/teacher-proposed image briefs across lesson
 * import and browser reloads by storing them in the existing notes field.
 * No remote image fetching and no fabricated image licences.
 */
const SC_LESSON_QUALITY_V299=(function(){
'use strict';
function str(x,max=450){return String(x||'').trim().slice(0,max);}
function enrich(raw,normalized){
 const slides=(raw?.slides||[]),out=normalized;
 if(!Array.isArray(out?.slides))return out;
 let offset=0;
 for(let i=0;i<out.slides.length;i++){
  const sl=out.slides[i];
  let source=slides[offset]||{};
  if(str(source.title)!==str(sl.title)){
   const next=slides.findIndex((x,n)=>n>=offset&&str(x?.title)===str(sl.title));
   if(next>=0)source=slides[next],offset=next;
  }
  offset++;
  const hint=str(source.imageSuggestion||source.imageSearch||source.imageIdea,300);
  if(!hint)continue;
  const link=str(source.imageSource||source.imageUrl||'',450);
  const direct=str(source.imageDirectUrl||'',450);
  const rights=str(source.imageLicense||source.imageRights||'',200);
  const alt=str(source.imageAlt||'',250);
  const questions=(Array.isArray(sl.content)?sl.content:[]).map(x=>str(x,200)).filter(Boolean).join(' · ').slice(0,400);
  const location='Folie '+(i+1)+' („'+(sl.title||'Bildimpuls')+'“) – Bildvorschlag: '+hint;
  const appendix='\n[BILDVORSCHLAG – NICHT AUTOMATISCH EINGEFÜGT]\n'+location+
   (alt?'\nBeschreibung: '+alt:'')+
   (link?'\nQuelle/Link (durch Lehrkraft prüfen): '+link:'')+
   (direct?'\nBilddatei-Link: '+direct:'')+
   (rights?'\nRechteangabe (prüfen): '+rights:'')+
   (questions?'\nBeobachtungsfragen: '+questions:'')+
   '\nVor dem Unterricht ein rechtlich nutzbares PNG/JPG in den Materialhub legen und auf der Folie ergänzen.';
  sl.notes=(str(sl.notes,Math.max(0,2000-appendix.length))+appendix).trim().slice(0,2000);
  if(/bildimpuls|^bild$/.test(sl.type)&&!sl.imageMaterial){
   // An unresolvable imageMaterial makes the existing Momiji generator abort.
   // A text slide has space for manually inserting the future visual and notes
   // record exactly where it belongs.
   sl.type='text';
   sl.content=['Bildimpuls vorbereiten – Bild auf dieser Folie ergänzen',...((sl.content||[]).filter(Boolean))];
  }
 }
 return out;
}
function inspect(pkg,course){
 const grade=Number(course?.grade)||Number(String(course?.name||'').match(/(?:^|\D)(1[0-3]|[5-9])(?=[a-zA-Z]?\b|\D|$)/)?.[1])||0;
 const explicitTop=course?.explicitTop===true;
 const phases=pkg?.phases||[],slides=pkg?.slides||[],issues=[];
 const work=phases.filter(x=>/erarbeitung|übung/i.test(x.phase||''));
 const workSlides=slides.filter(s=>/arbeitsauftrag/i.test(s.type||''));
 const isWork=s=>/arbeitsauftrag/i.test(s?.type||'');
 const bonus=/schon\s+fertig|zusatzaufgabe|freiwillig|vertiefungsaufgabe/i;
 if(slides.some((s,i)=>i>0&&isWork(s)&&isWork(slides[i-1])))
  issues.push('Zwei Arbeitsauftragsfolien direkt nacheinander: gleichzeitig gültige Aufträge auf EINER einfrierbaren Whiteboard-Folie bündeln.');
 for(const s of workSlides){
  const steps=Array.isArray(s.steps)?s.steps:[], content=Array.isArray(s.content)?s.content:[];
  if(/schritte/i.test(s.type||'')&&steps.length&& (steps.length!==4||!bonus.test(steps[3]||'')))
   issues.push('Vierteilige Arbeitsauftragsfolie: das vierte Feld muss die sichtbare Schon-fertig-Zusatzaufgabe enthalten; bei weniger Pflichtschritten das einfache Layout nutzen.');
  else if(!/schritte/i.test(s.type||'')&&content.length&&!bonus.test(content.join(' ')))
   issues.push('Arbeitsauftrag ohne sichtbare Schon-fertig-Zusatzaufgabe für schnelle Lernende.');
 }
 if(grade>=8&&!explicitTop&&slides.some(s=>/top.?flop|top oder flop/i.test(s.type||'')))
  issues.push('Top oder Flop ist ab Jahrgang 8 bei automatischer Methodenwahl nicht vorgesehen. Bitte Einstieg prüfen.');
 if(work.length>2)issues.push('Mehr als zwei Erarbeitungs-/Übungsphasen. Prüfe, ob ein zusammenhängender Arbeitsblock sinnvoller ist.');
 if(workSlides.length>Math.max(1,work.length))
  issues.push('Mehr Aufgabenfolien als Erarbeitungsphasen. Für gleichzeitig benötigte Arbeitsaufträge genügt eine Folie pro Phase.');
 if(slides.filter(s=>/top.?flop/i.test(s.type||'')).length===2)
  issues.push('Genau zwei Top-/Flop-Aussagen. Das ist kein Pflichtformat – prüfe, ob ein anderer Einstieg oder ein sinnvoller längerer Block besser wäre.');
 if(slides.some(s=>/bildimpuls/i.test(s.type||'')&&!s.imageMaterial))
  issues.push('Ein Bildimpuls enthält noch keine verknüpfte PNG/JPG-Datei. Der bestehende PPT-Export braucht ein echtes lokales Bild.');
 return issues;
}
function safeUrl(x){try{const u=new URL(String(x||'').trim());return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
function imageBrief(sl){
 const notes=String(sl?.notes||'');
 if(!notes.includes('[BILDVORSCHLAG')&&!/bildimpuls|^bild$/i.test(sl?.type||''))return null;
 const get=prefix=>notes.split('\n').find(x=>x.startsWith(prefix))?.slice(prefix.length).trim()||'';
 return {hint:notes.split('\n').find(x=>x.includes('– Bildvorschlag:'))?.split('– Bildvorschlag:')[1]?.trim()||sl.title||'Bildimpuls',
 source:safeUrl(get('Quelle/Link (durch Lehrkraft prüfen): ')),direct:safeUrl(get('Bilddatei-Link: ')),
 rights:get('Rechteangabe (prüfen): '),questions:get('Beobachtungsfragen: ')};
}
function imageFormat(bytes){
 if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return 'png';
 if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'jpg';
 return '';
}
return {enrich,inspect,imageBrief,imageFormat,safeUrl};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SC_LESSON_QUALITY_V299;