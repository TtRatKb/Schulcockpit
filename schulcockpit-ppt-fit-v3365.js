/* V0.33.65 – preserve picture proportions and classroom-readable work slides.
 * The user's master is not changed. Only generated slide parts are adjusted. */
(function(){
'use strict';
const P='http://schemas.openxmlformats.org/presentationml/2006/main',A='http://schemas.openxmlformats.org/drawingml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',REL='http://schemas.openxmlformats.org/package/2006/relationships';
const first=(node,ns,name)=>node?.getElementsByTagNameNS(ns,name)[0]||null;
const children=(node,ns,name)=>Array.from(node?.children||[]).filter(el=>el.namespaceURI===ns&&el.localName===name);
const textLines=x=>(Array.isArray(x)?x:[x]).flatMap(v=>String(v??'').split(/\r?\n/)).map(v=>v.trim()).filter(Boolean);
function fitBox(box,w,h){
 if(!box||![box.x,box.y,box.cx,box.cy,w,h].every(Number.isFinite)||box.cx<=0||box.cy<=0||w<=0||h<=0)return null;
 const scale=Math.min(box.cx/w,box.cy/h),cx=Math.max(1,Math.min(box.cx,Math.round(w*scale))),cy=Math.max(1,Math.min(box.cy,Math.round(h*scale)));
 return {x:Math.round(box.x+(box.cx-cx)/2),y:Math.round(box.y+(box.cy-cy)/2),cx,cy};
}
function needsLargeTask(values){
 return values.some(v=>{
  const lines=textLines(v);
  return lines.length>1||lines.some(s=>s.length>90||s.split(/\s+/).some(word=>word.length>40));
 });
}
function reflowTasks(physical,layouts){
 const names=new Map([...layouts].map(([name,id])=>[id,name]));
 return physical.map(s=>{
  const name=names.get(s.layout)||'',hit=name.match(/^arbeitsauftrag schritte - (h\d+)$/i);
  if(!hit)return s;
  const ph=s.ph||[],stepFields=[13,14,15,16].map(idx=>ph.find(p=>p.idx===idx)?.text||[]);
  if(!needsLargeTask(stepFields))return s;
  const target=layouts.get('arbeitsauftrag - '+hit[1].toLowerCase())??[...layouts].find(([k])=>/^arbeitsauftrag - h\d+$/i.test(k))?.[1];
  if(target==null)return s;
  const info=[17,18,19].map((idx,i)=>({...ph.find(p=>p.idx===idx),idx:14+i,type:'',text:textLines(ph.find(p=>p.idx===idx)?.text)}));
  return {...s,layout:target,ph:[...ph.filter(p=>p.idx<13||p.idx>19),{idx:13,type:'body',text:stepFields.flatMap(textLines)},...info]};
 });
}
function layoutBox(doc,idx){
 const shapes=Array.from(doc.getElementsByTagNameNS(P,'sp')).concat(Array.from(doc.getElementsByTagNameNS(P,'pic')));
 for(const shape of shapes){
  const ph=first(shape,P,'ph');
  if(ph?.getAttribute('type')!=='pic'||ph.getAttribute('idx')!==String(idx))continue;
  const sp=children(shape,P,'spPr')[0],xf=children(sp,A,'xfrm')[0],off=children(xf,A,'off')[0],ext=children(xf,A,'ext')[0];
  if(!off||!ext)return null;
  const b={x:Number(off.getAttribute('x')),y:Number(off.getAttribute('y')),cx:Number(ext.getAttribute('cx')),cy:Number(ext.getAttribute('cy'))};
  return Number.isFinite(b.x)&&Number.isFinite(b.y)&&b.cx>0&&b.cy>0?b:null;
 }
 return null;
}
function applyBox(doc,pic,b){
 const sp=children(pic,P,'spPr')[0];if(!sp)return false;
 const old=children(sp,A,'xfrm')[0];
 const xf=doc.createElementNS(A,'a:xfrm'),off=doc.createElementNS(A,'a:off'),ext=doc.createElementNS(A,'a:ext');
 off.setAttribute('x',String(b.x));off.setAttribute('y',String(b.y));ext.setAttribute('cx',String(b.cx));ext.setAttribute('cy',String(b.cy));
 xf.append(off,ext);if(old)sp.replaceChild(xf,old);else sp.insertBefore(xf,sp.firstChild);
 return true;
}
async function dimensions(bytes,mime){
 const blob=new Blob([bytes],{type:mime});
 if(typeof createImageBitmap==='function'){
  try{const img=await createImageBitmap(blob);try{return [img.width,img.height];}finally{img.close();}}catch(e){/* older browser/image decoder: try the native image element */}
 }
 const url=URL.createObjectURL(blob);
 try{return await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve([img.naturalWidth,img.naturalHeight]);img.onerror=()=>reject(Error('Bildimpuls kann nicht gelesen werden.'));img.src=url;});}
 finally{URL.revokeObjectURL(url);}
}
async function adjustImages(entries){
 const files=new Map(entries),parser=new DOMParser(),dec=new TextDecoder(),enc=new TextEncoder(),cache=new Map();
 const parse=key=>{const bytes=files.get(key);return bytes?parser.parseFromString(dec.decode(bytes),'application/xml'):null;};
 for(const [path] of files){
  const match=path.match(/^ppt\/slides\/slide(\d+)\.xml$/);
  if(!match)continue;
  const doc=parse(path),rels=parse('ppt/slides/_rels/slide'+match[1]+'.xml.rels');
  if(!doc||!rels)continue;
  const rel=Array.from(rels.getElementsByTagNameNS(REL,'Relationship'));
  const lt=rel.find(x=>x.getAttribute('Type')===R+'/slideLayout')?.getAttribute('Target')||'';
  if(!/^\.\.\/slideLayouts\/slideLayout\d+\.xml$/.test(lt))continue;
  const layout=parse('ppt/'+lt.slice(3));if(!layout)continue;
  let changed=false;
  for(const pic of doc.getElementsByTagNameNS(P,'pic')){
   const ph=first(pic,P,'ph'),blip=first(pic,A,'blip');
   if(ph?.getAttribute('type')!=='pic'||!blip)continue;
   const rid=blip.getAttributeNS(R,'embed'),target=rel.find(x=>x.getAttribute('Id')===rid&&x.getAttribute('Type')===R+'/image')?.getAttribute('Target')||'';
   if(!/^\.\.\/media\/sc_generated_\d+\.(png|jpe?g)$/i.test(target))continue;
   const key='ppt/'+target.slice(3),bytes=files.get(key),box=layoutBox(layout,ph.getAttribute('idx'));
   if(!bytes||!box)continue;
   if(!cache.has(key))cache.set(key,await dimensions(bytes,/\.png$/i.test(key)?'image/png':'image/jpeg'));
   const fitted=fitBox(box,...cache.get(key));
   if(fitted&&applyBox(doc,pic,fitted))changed=true;
  }
  if(changed){
   const body=new XMLSerializer().serializeToString(doc).replace(/^\s*(?:<\?xml\s+[^?]*\?>\s*)+/i,'');
   files.set(path,enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+body));
  }
 }
 return [...files];
}
const api={fitBox,needsLargeTask,reflowTasks,layoutBox,adjustImages};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
const oldPhysical=v13PhysicalSlides;
v13PhysicalSlides=async function(l,layoutMap){return reflowTasks(await oldPhysical(l,layoutMap),layoutMap);};
const oldZip=v13ZipWrite;
v13ZipWrite=async function(entries){return oldZip(await adjustImages(entries));};
window.SchulcockpitPptFitV3365=api;
})();
