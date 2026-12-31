// How much video memory this device gives the game. lv 0 is normal; every time the browser takes the picture away the level goes up by one and stays there.
export const MEM={lv:0,lite:false};
const by=(a,b,c)=>MEM.lv>1?c:MEM.lv?b:a;
export {by};
// Satellite tiles come and go all the time. Their textures are not thrown away but filled again: tablets free video memory late, and a stream of new textures piles up.
const FREE=new Map();
export function reuse(im) { const t=im.data&&FREE.get(im.width+'x'+im.height)?.pop();if(!t)return null;t.image={data:im.data,width:im.width,height:im.height};t.needsUpdate=true;return t; }
export function giveBack(t) { const i=t?.image;if(!t)return;if(t.isDataTexture&&i?.width>=512){const k=i.width+'x'+i.height,L=FREE.get(k)||[];if(L.length<(MEM.lite?1:4)){L.push(t);FREE.set(k,L);return;}}t.dispose(); }
export function dropFree() { for(const L of FREE.values())for(const t of L)t.dispose();FREE.clear(); }
