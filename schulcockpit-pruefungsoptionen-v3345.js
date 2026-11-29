/* V0.33.45 – output settings are not exam edits. */
(function(){
'use strict';
const fields={parent:'parentSignatureRequiredV204',teacher:'teacherSignatureAutoV204'};
const pending=new Set();
const value=(a,kind)=>kind==='parent'?a[fields.parent]!==false:!!a[fields.teacher];
async function saveOption(a,kind,checked,persist){
 const field=fields[kind];
 if(!a||!a.id||!Object.prototype.hasOwnProperty.call(fields,kind)||typeof checked!=='boolean')throw Error('Ungültige Rückgabeoption.');
 const had=Object.prototype.hasOwnProperty.call(a,field),old=a[field];
 if(had&&old===checked)return;
 a[field]=checked;
 try{await persist();}
 catch(e){if(had)a[field]=old;else delete a[field];throw e;}
}
function exam(){
 return (state.assessments||[]).find(a=>a.id===v200Eval?.assessmentId)||null;
}
function refresh(a,message=''){
 if(exam()?.id!==a.id)return;
 for(const el of document.querySelectorAll('[data-v3345-signature]')){
  const kind=el.dataset.v3345Signature;
  if(Object.prototype.hasOwnProperty.call(fields,kind)){
   el.checked=value(a,kind);el.disabled=pending.has(a.id);
  }
 }
 for(const el of document.querySelectorAll('[data-v3345-signature-status]'))el.textContent=message;
}
async function change(el){
 const a=exam(),kind=el.dataset.v3345Signature,checked=el.checked;
 if(!a||!Object.prototype.hasOwnProperty.call(fields,kind))return;
 if(pending.has(a.id)){refresh(a);return;}
 pending.add(a.id);
 let message='Rückgabeoption lokal gespeichert.';
 try{
  const work=saveOption(a,kind,checked,saveState);
  refresh(a,'Wird gespeichert …');
  await work;
 }catch(e){
  message='Nicht gespeichert: '+(e?.message||String(e));
  alert(message);
 }finally{
  pending.delete(a.id);refresh(a,message);
 }
}
function early(a){
 return '<section class="detail-section v204-pdf-options"><span class="eyebrow">RÜCKGABE · OPTIONAL</span>'+
  '<h3>Kompetenzbogen vorbereiten</h3><div class="v204-return-options">'+
  '<label><input type="checkbox" data-v3345-signature="parent" '+(value(a,'parent')?'checked':'')+
  '> Unterschriftsfeld für Eltern / Erziehungsberechtigte anzeigen</label></div>'+
  '<p class="microcopy">Standardmäßig eingeschaltet. Du kannst die Option jederzeit auch bei der fertigen Rückgabe ändern. Die Prüfungsanalyse und alle Punkte bleiben unverändert.</p>'+
  '<p class="microcopy" data-v3345-signature-status role="status" aria-live="polite"></p></section>';
}
const priorStep2=v200Step2;
v200Step2=function(a,priv){return (a?early(a):'')+priorStep2(a,priv);};
const priorWire=wire;
wire=function(){
 priorWire();
 const a=exam();if(!a)return;
 for(const el of document.querySelectorAll('[data-v3345-signature]')){
  el.disabled=pending.has(a.id);
  el.onchange=()=>void change(el);
 }
};
const priorRender=render;
render=function(){
 priorRender();
 const brand=document.querySelector('.brand small');
 if(brand)brand.textContent=state.settings.schoolYear+' · V0.33.45';
};
window.SchulcockpitOutputOptionsV3345={value,saveOption};
render();
})();
