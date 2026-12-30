// Satellite tiles travel in packs (map/<level><group>.webp: images one after another, then a json index [tile, offset, length] and its size). Unpacking and decoding happen here, off the main thread.
import {get} from './net.js';
const PACK={e:6,p:1000,h:8,a:6,b:6,c:1000,lp:1000,lh:4,la:4,lb:3,lm:7,lc:1000,np:1000,nh:1000,na:2,nb:1000,nm:6,nc:1000,nw:1000}, packs=new Map(), WHOLE=new Set(['wtn','tll','hfa','dxb','bcn','dub','cph','oxf','vie','lis']); // cities in one pack
function pack(n) { let p=packs.get(n); if (p) packs.delete(n);
  else p=get(new URL('../map/'+n+'.webp',import.meta.url)).then(b=>{ const m=new Map(), e=b.byteLength-4, l=new DataView(b).getUint32(e,true); for (const [t,o,k] of JSON.parse(new TextDecoder().decode(new Uint8Array(b,e-l,l)))) {const v=new Uint8Array(b,o,k);m.set(t,new Blob([v],{type:v[4]===102&&v[5]===116?'image/avif':'image/webp'}));}; return m; }).catch(e=>{ packs.delete(n); throw e; });
  p.catch(()=>packs.delete(n)); packs.set(n,p); if (packs.size>8) packs.delete(packs.keys().next().value); return p; }
// city tiles are named <city>:<level>_<i>_<j> and packed by city or by columns four tiles wide
export async function decode(k) { let b; if (k.includes(':')) { const [c,t]=k.split(':'),[l,i,j]=t.split('_'); b=(await pack(l==='r'?c+'r':l==='k'?c+'k':WHOLE.has(c)?c+'q':c+'q'+(i>>2))).get(t); } else { const [l,i]=k.split('_'); b=(await pack(l+Math.floor(i/PACK[l]))).get(k); } try { return await createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'}); } catch(e) { return createImageBitmap(b); } }
// the page gets finished pixels: some browsers put off the decoding of a picture until the moment it is drawn
let cv=null,cx=null;
function raw(im) { if (typeof OffscreenCanvas==='undefined'||cx===0) return im; try { const w=im.width,h=im.height; if (!cv||cv.width!==w||cv.height!==h) { cv=new OffscreenCanvas(w,h); cx=cv.getContext('2d',{willReadFrequently:true,alpha:false}); if(!cx){cx=0;return im;} } cx.drawImage(im,0,0); const d=cx.getImageData(0,0,w,h).data; im.close(); return {data:new Uint8Array(d.buffer),width:w,height:h}; } catch(e) { cx=0; return im; } }
if (typeof document==='undefined') onmessage=async ({data:k})=>{ try { const im=raw(await decode(k)); postMessage([k,im],[im.data?im.data.buffer:im]); } catch(e) { postMessage([k,null]); } };
