const assert=require('node:assert/strict');
const core=require('../schulcockpit-unterricht-qualitaet-v299-core.js');
const normalized={slides:[{type:'bildimpuls',title:'Aussagebild',content:[],notes:'Leitfrage an die Klasse',
 imageMaterial:''},{type:'arbeitsauftrag',title:'Auftrag',content:['Bearbeite AB'],notes:''}]};
const raw={slides:[
 {type:'bildimpuls',title:'Aussagebild',imageMaterial:'',imageSuggestion:'Karikatur über Perspektiven',
  imageSource:'https://example.org/karikatur',imageLicense:'Rechte noch prüfen',
  imageAlt:'Zwei kontrastierende Perspektiven'},
 {type:'arbeitsauftrag',title:'Auftrag',content:['Bearbeite AB']}]};
const pkg=core.enrich(raw,normalized);
assert.equal(pkg.slides[0].type,'text','missing image must not break Momiji render');
assert.match(pkg.slides[0].notes,/Karikatur über Perspektiven/);
assert.match(pkg.slides[0].notes,/https:\/\/example.org\/karikatur/);
assert.match(pkg.slides[0].notes,/Rechte noch prüfen/);
assert.match(pkg.slides[0].content.join(''),/Bildimpuls vorbereiten/);
assert.equal(pkg.slides[1].type,'arbeitsauftrag');
assert.equal(pkg.slides[1].notes,'');
const warnings=core.inspect({phases:[
 {phase:'Erarbeitung'},{phase:'Übung'},{phase:'Erarbeitung'}],
 slides:[{type:'arbeitsauftrag'},{type:'arbeitsauftrag'},{type:'arbeitsauftrag'},{type:'arbeitsauftrag'},
 {type:'topflop'},{type:'topflop'}]});
assert(warnings.some(s=>/Mehr als zwei/.test(s)));
assert(warnings.some(s=>/Mehr Aufgabenfolien/.test(s)));
assert(warnings.some(s=>/zwei Top/.test(s)));
const ready=core.enrich({slides:[{title:'Bild',imageSuggestion:'Lichtbrechung',imageSource:''}]},
 {slides:[{type:'text',title:'Bild',content:['Impuls'],notes:''}]});
assert.match(ready.slides[0].notes,/BILDVORSCHLAG/);
assert.equal(core.inspect({phases:[{phase:'Einstieg'},{phase:'Erarbeitung'},{phase:'Sicherung'}],
 slides:[{type:'arbeitsauftrag'},{type:'sicherung'}]}).length,0);
assert(!JSON.stringify(pkg).includes('data:image'),'no remote image bytes faked');
assert(core.inspect({slides:[{type:'arbeitsauftrag',content:['Seite 1']},{type:'arbeitsauftrag',content:['Seite 2']}]})
 .some(s=>/direkt nacheinander/.test(s)));
assert(core.inspect({slides:[{type:'arbeitsauftrag_schritte',steps:['a','b','c','d']}]})
 .some(s=>/vierte Feld/.test(s)));
assert(!core.inspect({phases:[{phase:'Erarbeitung'}],slides:[{type:'arbeitsauftrag_schritte',steps:['a','b','c','Schon fertig? Begründe ein weiteres Beispiel.']}]})
 .some(s=>/Zusatzaufgabe/.test(s)));
assert(core.inspect({slides:[{type:'topflop'}]},{name:'8a'}).some(s=>/Jahrgang 8/.test(s)));
assert(!core.inspect({slides:[{type:'topflop'}]},{name:'8a',explicitTop:true}).some(s=>/Jahrgang 8/.test(s)));
console.log('Lesson-quality: coherent phases warnings and safe image briefs in notes OK');
assert.equal(core.imageFormat(Uint8Array.from([137,80,78,71,13,10,26,10])),'png');
assert.equal(core.imageFormat(Uint8Array.from([255,216,255])),'jpg');
assert.equal(core.imageFormat(Uint8Array.from([1,2,3])),'');
assert.equal(core.safeUrl('javascript:alert(1)'),'');
assert.equal(core.imageBrief(pkg.slides[0]).source,'https://example.org/karikatur');
assert.equal(core.imageBrief(pkg.slides[1]),null);
