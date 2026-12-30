// Downloads that survive a weak connection: several tries with growing pauses, and an error that says what went wrong.
const nap=t=>new Promise(r=>setTimeout(r,t));
import {AT} from './blobs.js';
const onSite=!/^(127\.|localhost)/.test(globalThis.location?.hostname||'');
// the same picture through an <img>, in case the store refuses a plain download
async function viaImg(u) { const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);
  const b=await new Promise(r=>c.toBlob(r,'image/png'));c.width=c.height=0;if(!b)throw new Error('пустая картинка');return b; }
// NET: bytes of the first load, for the loading line
export const NET={got:0,all:0,busy:0,on:null};
// reads piece by piece: a connection that stands still for 15 s is given up and tried again
async function read(r,alive) { if(!r.body?.getReader)return r.arrayBuffer();const R=r.body.getReader(),L=[];let n=0;try{for(;;){const{done,value}=await R.read();if(done)break;L.push(value);n+=value.length;NET.got+=value.length;alive();NET.on?.();}}catch(e){NET.got-=n;throw e;}const o=new Uint8Array(n);let k=0;for(const p of L){o.set(p,k);k+=p.length;}return o.buffer; }
// every second try goes the old way, in case the app holds back fetch
const viaX=(u,alive)=>new Promise((ok,no)=>{const x=new XMLHttpRequest();let n=0;x.open('GET',u);x.responseType='arraybuffer';x.timeout=60000;x.onprogress=e=>{NET.got+=e.loaded-n;n=e.loaded;alive();NET.on?.();};x.onload=()=>x.status&&x.status>=400?no(new Error('ответ сервера '+x.status)):ok(x.response);x.onerror=x.ontimeout=()=>{NET.got-=n;no(new Error('сеть'));};x.send();});
export async function get(u,as='arrayBuffer',tries=5) { let why;const id=onSite&&AT[String(u).split('/').slice(-2).join('/')],alt=as==='blob'&&globalThis.document;if(id)u='/_blob/'+id;
  for(let i=0;i<tries;i++){ const c=new AbortController();let t=setTimeout(()=>c.abort(),25000);const alive=()=>{clearTimeout(t);t=setTimeout(()=>c.abort(),15000);};NET.busy++;
    try{if(i%2&&globalThis.document&&globalThis.XMLHttpRequest){const x=await viaX(u,alive);clearTimeout(t);NET.busy--;return as==='arrayBuffer'?x:as==='json'?JSON.parse(new TextDecoder().decode(x)):new Blob([x]);}const r=await fetch(u,{signal:c.signal,cache:i?'reload':'default'});if(!r.ok)throw new Error('ответ сервера '+r.status);const q=await read(r,alive);clearTimeout(t);NET.busy--;return as==='arrayBuffer'?q:as==='json'?JSON.parse(new TextDecoder().decode(q)):new Blob([q],{type:r.headers.get('content-type')||''});}
    catch(e){clearTimeout(t);NET.busy--;why=e;if(alt)try{return await viaImg(u);}catch(q){}if(i<tries-1)await nap(400*2**i);} }
  const e=new Error(String(u).split('/').pop()+': '+(why?.name==='AbortError'?'слишком долгая загрузка':/ответ сервера/.test(why?.message)?why.message:'нет связи'));e.net=1;throw e; }
export const json=u=>get(u,'json');
