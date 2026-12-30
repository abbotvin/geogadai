// Downloads that survive a weak connection: several tries with growing pauses, and an error that says what went wrong.
const nap=t=>new Promise(r=>setTimeout(r,t));
import {AT} from './blobs.js';
const onSite=!/^(127\.|localhost)/.test(globalThis.location?.hostname||'');
// the same picture through an <img>, in case the store refuses a plain download
async function viaImg(u) { const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);
  const b=await new Promise(r=>c.toBlob(r,'image/png'));c.width=c.height=0;if(!b)throw new Error('пустая картинка');return b; }
export async function get(u,as='arrayBuffer',tries=5) { let why;const id=onSite&&AT[String(u).split('/').slice(-2).join('/')],alt=id&&as==='blob'&&globalThis.document;if(id)u='/_blob/'+id;
  for(let i=0;i<tries;i++){ const c=new AbortController(),t=setTimeout(()=>c.abort(),120000);
    try{const r=await fetch(u,{signal:c.signal,cache:i?'reload':'default'});if(!r.ok)throw new Error('ответ сервера '+r.status);const b=await r[as]();clearTimeout(t);return b;}
    catch(e){clearTimeout(t);why=e;if(alt)try{return await viaImg(u);}catch(q){}if(i<tries-1)await nap(400*2**i);} }
  const e=new Error(String(u).split('/').pop()+': '+(why?.name==='AbortError'?'слишком долгая загрузка':/ответ сервера/.test(why?.message)?why.message:'нет связи'));e.net=1;throw e; }
export const json=u=>get(u,'json');
