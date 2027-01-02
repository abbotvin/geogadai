// Ground: satellite tiles on a quadtree, water, runways, extruded buildings with shadows, trees, airport lights.
// World frame: x = metres east of 13.5E, z = metres south of 52.27N, y = metres above sea level.
import {get,json} from './net.js';
import * as T from '../three.module.min.js';
import {MEM,by,reuse,giveBack,dropFree} from './mem.js';
import {ATMO} from './atmo.js';
import {GLOW} from './glow.js';
export const K = 6371000*Math.PI/180, KX = K*Math.cos(52.27*Math.PI/180);
// north of 54 degrees the map bends smoothly, so that the ground around Arlanda keeps its true shape
const KN=K*Math.cos(59.5*Math.PI/180);
export const ll = (lon,lat) => { const z=-(lat-52.27)*K,t=Math.max(0,Math.min(1,(-200000-z)/440000)),k=t*t*(3-2*t); return [((lon-13.5)-k*(4.43-4.43*KX/KN))/((1-k)/KX+k/KN),z]; };
// w: optional width to shrink to while decoding, which keeps tablet video memory small
// some pictures are AVIF inside: the type follows the bytes, not the name
export async function pic(u) { const f=await get(u,'blob'),y=/\.webp/.test(u)?new Uint8Array(await f.slice(4,8).arrayBuffer()):[0];return y[0]===102&&y[1]===116&&y[2]===121?new Blob([f],{type:'image/avif'}):f; }
export async function img(u,w) { const b=await pic(u), o={premultiplyAlpha:'none',colorSpaceConversion:'none'}; if (w) { o.resizeWidth=w; o.resizeQuality='high'; } try { const i=await createImageBitmap(b,o); if (w&&i.width>w*1.01) { const c=document.createElement('canvas'); c.width=w; c.height=Math.round(i.height*w/i.width); const g=c.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(i,0,0,c.width,c.height); i.close(); return c; } return i; } catch(e) { return await createImageBitmap(b); } }
export async function bytes(u,len) { const i=await img(u), c=document.createElement('canvas'); c.width=i.width; c.height=i.height; const g=c.getContext('2d',{willReadFrequently:true}); const o=new Uint8Array(i.width*i.height*3); let k=0;
  g.drawImage(i,0,0); for (let y=0;y<i.height;y+=256) { const h=Math.min(256,i.height-y), d=g.getImageData(0,y,i.width,h).data; for (let p=0;p<d.length;p+=4) { o[k++]=d[p]; o[k++]=d[p+1]; o[k++]=d[p+2]; } }
  c.width=c.height=0; return {w:i.width,h:i.height,d:len?o.slice(0,len):o}; }
let wk=null; const waits=new Map();
// if the browser refuses the worker, the same code decodes on the page itself
async function local(k) { const w=waits.get(k); waits.delete(k); if (!w) return; try { w[0](await (await import('./tiles-worker.js')).decode(k)); } catch(e) { w[1](e); } }
function noWorker() { wk='off'; for (const k of [...waits.keys()]) local(k); }
export function tileImage(k) { if (!wk) try { wk=new Worker(new URL('./tiles-worker.js',import.meta.url),{type:'module'}); wk.onerror=noWorker; wk.onmessage=({data:[k,im]})=>{ const w=waits.get(k); waits.delete(k); if (w) im?w[0](im):w[1](new Error(k)); }; } catch(e) { wk='off'; }
  return new Promise((ok,no)=>{ waits.set(k,[ok,no]); if (wk==='off') local(k); else wk.postMessage([k,MEM.lite&&MEM.lv?704:0]); }); }
export const LIT = ATMO+/* glsl */`
uniform sampler2D tCS,tPS; uniform vec4 uShO,uBm; uniform float uSnow; uniform mat4 uPSM; uniform float uPSon;
float unpk(vec4 v){return dot(v,vec4(255./256./16777216.,255./256./65536.,255./65536.,255./256.));}
float cloudSh(vec3 p){vec2 u=(p.xz-uShO.xy)/uShO.z+.5;vec2 e=abs(u-.5);float k=smoothstep(.5,.42,max(e.x,e.y));return mix(.76,texture(tCS,u).r,k*(1.-.72*smoothstep(3500.,20000.,length(p.xz))));}
float planeSh(vec3 p){if(uPSon<.01)return 1.;vec4 q=uPSM*vec4(p,1.);vec3 u=q.xyz/q.w;if(any(lessThan(u.xy,vec2(0.)))||any(greaterThan(u.xy,vec2(1.))))return 1.;float s=0.;float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.28;for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.)*uPSon*.0011,t=float(i)*2.4+a;s+=step(min(u.z,1.)-.004,unpk(texture(tPS,u.xy+vec2(cos(t),sin(t))*r)));}return s/12.;}
uniform vec4 uLL;uniform vec3 uLD; // landing lamps: place from the camera and strength, direction
${GLOW}uniform vec4 uBc,uBd; // blast: centre from the camera, radius; seconds since, 1 when a wall was hit, seed
float bh3(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float bn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bh3(i),bh3(i+vec3(1,0,0)),f.x),mix(bh3(i+vec3(0,1,0)),bh3(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh3(i+vec3(0,0,1)),bh3(i+vec3(1,0,1)),f.x),mix(bh3(i+vec3(0,1,1)),bh3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float blastD(vec3 p){vec3 d=p-uBc.xyz;float l=length(d)/uBc.w;if(l>3.6)return 9.;d+=uBd.z*17.;return l+(bn3(d*.13)-.5)*.75+(bn3(d*.55)-.5)*.34+(bn3(d*2.1)-.5)*.16;}
vec3 burn(vec3 a,vec3 p,out vec3 em){em=vec3(0.);if(uBc.w<=0.)return a;float l=blastD(p);if(l>3.)return a;float t=uBd.x,k=min(1.,t*2.5),L=dot(a,vec3(.3,.5,.2));
  if(uSnow>.5)a=mix(a,mix(vec3(.085,.07,.05),vec3(.2,.2,.2),bn3((p-uBc.xyz)*.9)*.6),smoothstep(2.5,1.7,l)*smoothstep(.12,.3,L)*min(1.,t*.7+.2));
  a=mix(a,a*.3+vec3(.012,.0105,.009),smoothstep(2.3,.95,l)*.62*k);float c=smoothstep(1.15,.6,l)*k;a=mix(a,vec3(.011,.0105,.01)*(.7+bn3((p-uBc.xyz)*3.1)),c*.96);
  float g=bn3((p-uBc.xyz)*6.1+vec3(0.,t*.12,0.)),g2=bn3((p-uBc.xyz)*.42);em=vec3(1.,.17,.015)*smoothstep(1.,.5,l)*smoothstep(.55,.85,g2)*pow(g,9.)*34.*(.25+.75*exp(-t*.3))*(.7+.3*sin(t*5.+g*40.))*smoothstep(260.,60.,length(p));return a;}
vec3 lit(vec3 alb,vec3 n,vec3 p,float sh,float ao){vec3 em;alb=burn(alb,p,em);vec3 sun=sunT(RG+.06,uSun.y)*SUNE;vec3 sky=texture(tIrr,vec2(.25,.5)).rgb;sky=mix(sky,vec3(dot(sky,vec3(.3,.5,.2)))*vec3(1.02,1.,.96),.42);float nl=max(dot(n,uSun),0.);vec3 bm=vec3(0.);if(uBm.w>0.){vec3 d=uBm.xyz-p;float l2=dot(d,d);bm=vec3(1.,.42,.12)*uBm.w*(max(dot(n,d)/sqrt(l2+1.),0.)*.85+.15)/(l2+90.);}if(uLL.w>0.){vec3 d=uLL.xyz-p;float l2=dot(d,d);vec3 v=d/sqrt(l2+1.);bm+=vec3(1.,.95,.84)*uLL.w*smoothstep(.9,.985,-dot(v,uLD))*(max(dot(n,v),0.)*.7+.3)/(l2+500.);}
  return em+alb/PI*(bm+sun*nl*sh+sky*ao*(.55+.45*n.y)+(sun*max(uSun.y,0.)*sh+sky)*.09*(.5-.5*n.y));}
// rain: standing water mirrors the sky and the aeroplane. w: how wet, pd: how deep, r: ripples
uniform float uWet;uniform sampler2D tRf;uniform vec3 uRf;
vec3 shine(vec3 c,vec3 p,float w,float pd,vec2 r){float d=length(p);w*=smoothstep(7000.,1500.,d);if(w<.01)return c;vec3 V=-p/d,n=normalize(vec3(r.x,1.,r.y)*vec3(mix(.045,.014,pd),1.,mix(.045,.014,pd)));float F=.03+.97*pow(1.-max(dot(n,V),0.),4.2);vec3 R=reflect(-V,n);R.y=abs(R.y)+.02;vec3 s=skyL(normalize(R))*.75;if(uRf.z>.5){vec4 q=texture(tRf,gl_FragCoord.xy*uRf.xy+n.xz*vec2(.5,1.1));s=mix(s,q.rgb*.85,clamp(q.a,0.,1.));F=mix(F,max(F,.3),clamp(q.a,0.,1.));}return mix(c,s,F*w*mix(.62,.95,pd));}
float pool(float a,float b,float c){return smoothstep(.47,.64,a*.62+b*.16+c*.22);}
float curve(vec2 p){return dot(p,p)/(2.*6371000.);}
`;
// runway paint: analytic markings, shared by both worlds
export const RWF=/* glsl */`float box(vec2 p,vec2 b,vec2 w){vec2 d=(b-abs(p))/w+.5;return clamp(d.x,0.,1.)*clamp(d.y,0.,1.);}
float digit(vec2 p,float row,vec2 w){if(abs(p.x)>9.||abs(p.y)>9.)return 0.;vec2 u=p/18.+.5;return textureGrad(tNum,vec2(u.x,(row+u.y)/12.),vec2(w.x/18.,0.),vec2(0.,w.y/216.)).r;}
`, RWP=/* glsl */`float rz=0.;for(int i=0;i<4;i++){vec2 q=vP.xz-uR[i].xy,u=uR[i].zw;float L=uRD[i].x,W=uRD[i].y;vec2 s=vec2(dot(q,u),dot(q,vec2(-u.y,u.x)));vec2 w=vec2(fwidth(s.x),fwidth(s.y))+.02;if(abs(s.x)>L+90.||abs(s.y)>W+12.)continue;rz=1.;
    float on=box(s,vec2(L,W),w);float f=L-abs(s.x),sd=s.x<0.?1.:-1.,y=s.y*sd,x=f;float m=0.;vec2 ww=w;
    m=max(m,box(vec2(0.,abs(s.y)-(W-1.)),vec2(1.,.45),vec2(1.,w.y)));                                        // edge lines
    float c=mod(s.x,50.)-25.;if(f>95.)m=max(m,box(vec2(c,s.y),vec2(15.,.45),w));
    {float yy=abs(y);float b=mod(yy-1.5,3.6)-1.8;if(yy>1.6&&yy<W-2.)m=max(m,box(vec2(x-21.,b),vec2(15.,.9),w));}
    m=max(m,box(vec2(x-3.,y),vec2(.9,W-1.),w));
    m=max(m,box(vec2(x-430.,abs(y)-(W*.36)),vec2(27.,4.),w));
    for(int z=1;z<6;z++){if(z==3)continue;float zx=float(z)*150.;float nb=z<2?3.:z<4?2.:1.;float yy=abs(y)-W*.36;float b=mod(yy+4.5,3.)-1.5;if(abs(yy)<nb*1.5)m=max(m,box(vec2(x-zx,b),vec2(11.2,.9),w));}
    m=max(m,digit(vec2(y,x-58.),s.x<0.?uRN[i].x:uRN[i].y,w.yx)*.95);
    float rub=exp(-pow((x-420.)/230.,2.))*exp(-pow(abs(abs(y)-3.9)/2.6,2.))*.8+exp(-y*y/60.)*.16;rub*=.75+.5*texture(tD,vec2(s.x/160.,s.y/3.)).g;
    float crk=smoothstep(.02+w.x,.0,abs(mod(s.x,7.5)-3.75)-.03)*.18*exp(-dist/120.);
    vec3 asp=land*(1.-.12*(d1.a-.5));asp*=1.-crk;asp*=1.-min(rub,.8)*.72;
    m*=.8+.35*(d2.r-.5);vec3 rc=mix(asp,vec3(.62,.62,.6),clamp(m*(1.-rub*.45),0.,1.)*.92);
    land=mix(land,rc,on);rough=mix(rough,.62,on);mark=max(mark,on);
  }`;
const VTX = /* glsl */`
uniform vec4 uP; uniform vec2 uW; uniform sampler2D tH,tHF,tHW,tHL,tHN,tHA; uniform float uWst,uNth; uniform float uCamY,uSkirt; out vec3 vP; out vec2 vL,vWd; out vec3 vN;
float curve(vec2 p){return dot(p,p)/(2.*6371000.);}
float hg0(vec2 w){vec2 a=(w-vec2(-61440.,-40960.))/vec2(655360.,81920.),b=(w-vec2(-340000.,-307200.))/vec2(1228800.,614400.);
  float f=textureLod(tHF,b,0.).r;
  if(uWst>.5&&w.x<-310000.){f=mix(f,textureLod(tHW,(w-vec2(-1126400.,-307200.))/vec2(819200.,614400.),0.).r,clamp((-310000.-w.x)/25000.,0.,1.));vec2 c=(w-vec2(-983040.,40960.))/vec2(102400.,81920.),g=min(c,1.-c)*vec2(102400.,81920.);float q=clamp(min(g.x,g.y)/3000.,0.,1.);if(q>0.)f=mix(f,textureLod(tHL,c,0.).r,q);return f;}
  vec2 e=min(a,1.-a)*vec2(655360.,81920.);float k=clamp(min(e.x,e.y)/3000.,0.,1.);return k>0.?mix(f,textureLod(tH,a,0.).r,k):f;}
float hgt(vec2 w){if(uNth<.5||w.y>-285000.)return hg0(w);float t=clamp((-285000.-w.y)/20000.,0.,1.),f=textureLod(tHN,(w-vec2(-1126400.,-942080.))/vec2(2048000.,656000.),0.).r;if(t<1.)return mix(hg0(w),f,t);vec2 c=(w-vec2(260478.,-861578.))/81920.,g=min(c,1.-c)*81920.;float q=clamp(min(g.x,g.y)/3000.,0.,1.);return q>0.?mix(f,textureLod(tHA,c,0.).r,q):f;}
void main(){vec2 l=position.xz;vL=l;vec2 r=uP.xy+l*uP.z,w=uW+l*uP.z;vWd=w;float h=hgt(w);float s=max(80.,uP.z/24.);float hx=hgt(w+vec2(s,0.))-hgt(w-vec2(s,0.)),hz=hgt(w+vec2(0.,s))-hgt(w-vec2(0.,s));vN=normalize(vec3(-hx,2.*s,-hz));
  vP=vec3(r.x,h-uCamY-curve(r)-position.y*uP.z*.02,r.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const FRG = LIT+/* glsl */`
in vec3 vP; in vec2 vL,vWd; in vec3 vN; out vec4 o;
uniform sampler2D tA,tB,tD,tNum; uniform vec4 uTA,uTB; uniform float uMix,uTime; uniform vec4 uR[4],uRD[4]; uniform vec2 uRN[4]; uniform vec3 uWD; uniform vec2 uCW; uniform float uNth,uCZ,uRs;
${RWF}void main(){
  vec4 A=texture(tA,uTA.xy+vL*uTA.zw),B=texture(tB,uTB.xy+vL*uTB.zw);vec3 a=mix(A.rgb,B.rgb,uMix)*.5;
  float dist=length(vP);vec3 V=-vP/dist,n=normalize(vN);vec2 wp=vP.xz+uCW;   // uCW = camera xz modulo the detail tiles
  float wat=smoothstep(1.2,1.6,a.b/max(a.g,.0015));
  vec3 land=a;land.b=min(a.b,a.g*1.02);
  // ground under snow in the north: brighter than the picture can hold, never taken for wet asphalt
  float nz=uNth*smoothstep(-380000.,-460000.,vP.z+uCZ);
  // coarse pictures get a ragged edge between wood and snowfield instead of a blur
  if(nz>.01&&uRs>6.){float t=clamp((land.g-.07)/.27,0.,1.),e=(texture(tD,wp/170.).b-.5)*.5+(texture(tD,wp/61.).r-.5)*.45+(texture(tD,wp/23.).g-.5)*.4*exp(-length(vP)/9000.);float w=nz*.8*smoothstep(3.,8.,uRs/max(1.,length(vP)*.0017))*smoothstep(200.,1200.,length(vP))*smoothstep(60000.,12000.,length(vP))*min(1.,5.*t*(1.-t));land=mix(land,mix(vec3(.05,.06,.055),vec3(.43,.44,.455),smoothstep(.36,.62,t+e*.75)),w);}
  float snw=nz*smoothstep(.13,.27,land.g);land*=1.+snw*vec3(.6,.72,.95);
  float gray=(1.-.85*snw)*smoothstep(.16,.03,(max(land.r,land.g)-land.b)/max(max(land.r,land.g),.01));
  // multi-scale detail so the picture never turns to mush close up
  vec4 d1=texture(tD,wp/4.),d2=texture(tD,wp/23.),d3=texture(tD,wp/170.);
  float near=exp(-dist/260.),mid=exp(-dist/2600.);
  float veg=1.-gray;
  float k=1.+veg*((d1.r-.5)*1.1*near+(d2.g-.5)*.4*mid+(d3.b-.5)*.32*exp(-dist/9000.))+gray*((d1.g-.5)*.42*near+(d2.r-.5)*.2*mid);
  land*=mix(max(k,.15),1.,snw*.65);land=mix(land,land*vec3(.93,1.05,.8),veg*near*(d2.r-.4));
  // close to the ground grass shows its own patches of colour and asphalt turns neutral, with worn and renewed strips
  {float lo=exp(-dist/1800.)*(1.-snw),gr=smoothstep(1.02,1.2,land.g/max(land.r,.001))*veg;land=mix(land,land*mix(vec3(.8,1.04,.72),vec3(1.06,1.07,.88),smoothstep(-.2,.2,d3.g-.5+(d2.b-.5)*.45))*1.12,gr*lo*.8);{float l0=dot(land,vec3(.3,.55,.15)),on=0.;for(int i=0;i<4;i++){vec2 q=vP.xz-uR[i].xy;if(abs(dot(q,uR[i].zw))<uRD[i].x+70.&&abs(q.y*uR[i].z-q.x*uR[i].w)<uRD[i].y+9.)on=1.;}land=mix(land,l0*mix(vec3(.72,1.24,.4),vec3(1.,1.1,.5),d3.g)*1.1,(1.-on)*(1.-gr)*smoothstep(.45,.9,veg)*lo*exp(-dist/1500.)*.6);}
   float pl=dot(land,vec3(.3,.55,.15)),as=smoothstep(.45,.8,gray)*lo;land=mix(land,pl*vec3(.98,1.,1.03)*(1.+(d2.g-.5)*.22+(d3.r-.5)*.24),as);}
  // seen from low down: tufts of grass, plough and crop rows on open fields, grain of asphalt
  {vec4 d0=texture(tD,wp/.85);float n0=exp(-dist/55.);land*=1.+(d0.g-.5)*(veg*.75+gray*.3)*n0;
   vec2 cell=floor(wp/460.);float ha=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453)*3.1416;float rw=dot(wp,vec2(cos(ha),sin(ha)))+(d2.g-.5)*1.2;float fr=fwidth(rw);
   float open=smoothstep(.42,.6,d3.r)*veg*smoothstep(.035,.06,max(land.r,land.g))*(1.-smoothstep(1500.,2600.,dist))*(1.-.8*snw);
   float rows=(sin(rw*2.1)*.16*smoothstep(1.4,.5,fr)+(smoothstep(.5+fr,.2,abs(abs(mod(rw,24.)-12.)-1.)))*-.22*smoothstep(6.,2.,fr));land*=1.+rows*open;}
  n=normalize(n+vec3(d1.b-.5,0.,d1.a-.5)*(veg*.9+.12)*near);
  float sh=cloudSh(vP),rough=.9,mark=0.;
  // runways: analytic markings, always crisp
  ${RWP}  float ps=planeSh(vP);sh*=ps;
  float wk=uWet*max(gray,mark)*(1.-wat)*(1.-snw),pd=0.;if(uWet>0.){pd=wk*pool(d3.g,d2.r,d3.b);land*=1.-uWet*.12*(1.-gray)-.42*wk-.12*pd;}
  vec3 col=lit(land,n,vP,sh,1.);
  // broad sheen on asphalt towards the sun
  {vec3 H=normalize(V+uSun);float nh=max(dot(n,H),0.);float al=.33;float D=al*al/(PI*pow(nh*nh*(al*al-1.)+1.,2.));float F=.04+.96*pow(1.-max(dot(V,H),0.),5.);col+=gray*(.4+mark)*sunT(RG+.06,uSun.y)*SUNE*D*F*.18*sh*max(uSun.y,0.);
   float fz=pow(1.-max(dot(n,V),0.),5.);col+=gray*(.35+.65*mark)*fz*.22*skyL(normalize(reflect(-V,vec3(0,1,0))+vec3(0,.04,0)));}
  if(uNt>.5){float hi=max(a.r,a.g),g=max(gray,(1.-snw)*smoothstep(.38,.2,(hi-a.b)/max(hi,.01))*smoothstep(.022,.045,hi)*smoothstep(1.16,1.02,a.g/max(a.r,.001)))*(1.-wat)*(1.-rz);if(g>.02){vec2 lw=vWd+(d3.rg-.5)*70.+(d2.rg-.5)*26.;float ln=texture(tD,vWd/610.).g*.6+d3.b*.4;col+=(land*1.9+.035)*glow(lw,g*mix(.12,1.,smoothstep(.4,.62,ln)),dist);}}
  if(wk>.01)col=shine(col,vP,wk,pd,(texture(tD,wp/2.6+vec2(uTime*.31,uTime*.23)).rg-.5)*exp(-dist/50.)+(d2.ba-.5)*.8*mid);
  if(wat>.001){vec2 wv=vP.xz+uCW;float t=uTime;float fd=exp(-dist/1500.);
    vec3 a1=texture(tD,wv/19.+t*vec2(.021,.013)).bar,a2=texture(tD,wv/47.-t*vec2(.011,-.017)).abr;vec3 nw=normalize(vec3((a1.x+a2.x-1.)*.16*fd,1.,(a1.y+a2.y-1.)*.16*fd));
    vec3 R=reflect(-V,nw);R.y=abs(R.y);float F=.02+.98*pow(1.-max(dot(nw,V),0.),5.);F*=mix(.82,1.,fd);
    vec3 sky=skyL(normalize(R+vec3(0,.015,0)));vec3 H=normalize(V+uSun);float nh=max(dot(nw,H),0.),al=mix(.085,.05,fd);float D=al*al/(PI*pow(nh*nh*(al*al-1.)+1.,2.));
    vec3 deep=lit(vec3(a.r*.8+.006,a.g*.95+.012,a.g*.8+.016)*.75,vec3(0,1,0),vP,sh,1.);
    vec3 w=deep*(1.-F)+sky*F*mix(.75,1.,cloudSh(vP))+sunT(RG+.06,uSun.y)*SUNE*D*(.02+.98*pow(1.-max(dot(V,H),0.),5.))*.25/max(dot(nw,V),.12)*max(uSun.y,.02)*sh;col=mix(col,w,wat);}
  o=vec4(col,1.);
}`;
const LV = { p:{s:640,x:-61440,z:-15360,px:.625}, h:{s:2560,x:-61440,z:-15360,px:2.5}, e:{s:5120,x:-61440,z:-40960,px:5}, a:{s:10240,x:-61440,z:-15360,px:10}, b:{s:20480,x:-61440,z:-40960,px:20}, c:{s:81920,x:-61440,z:-40960,px:80},
  // the way to London: lm and lc along the route, the finer ones around Heathrow
  lp:{s:640,x:-1044480,z:40960,px:.625}, lh:{s:2560,x:-1044480,z:40960,px:2.5}, la:{s:10240,x:-1044480,z:40960,px:10}, lb:{s:20480,x:-1044480,z:40960,px:20}, lm:{s:40960,x:-1044480,z:-40960,px:40}, lc:{s:81920,x:-1044480,z:-40960,px:80},
  // the way to Stockholm, the finer ones around Arlanda
  np:{s:640,x:-1044480,z:-942080,px:.625}, nh:{s:2560,x:-1044480,z:-942080,px:2.5}, na:{s:10240,x:-1044480,z:-942080,px:10}, nb:{s:20480,x:-1044480,z:-942080,px:20}, nm:{s:40960,x:-1064960,z:-942080,px:40}, nc:{s:81920,x:-1064960,z:-942080,px:80},
  // a wide belt on both sides of the northern routes
  nw:{s:163840,x:-1044480,z:-942080,px:160} };
const ORD = ['p','lp','np','h','lh','nh','e','a','la','na','b','lb','nb','lm','nm','c','lc','nc','nw'];
let nTex=null;
export function noiseTex() { if (nTex) return nTex;
    { const n=256,d=new Uint8Array(n*n*4);let s=1234567;const R=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff;for(let c=0;c<4;c++){const acc=new Float32Array(n*n);for(const[z,a]of[[8,.35],[24,.5],[64,.8],[128,.9],[256,.7]]){const g=new Float32Array(z*z).map(R);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n*z,v=y/n*z,i=u|0,j=v|0;let fx=u-i,fy=v-j;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);const q=(a,b)=>g[(b%z)*z+a%z];acc[y*n+x]+=a*((q(i,j)*(1-fx)+q(i+1,j)*fx)*(1-fy)+(q(i,j+1)*(1-fx)+q(i+1,j+1)*fx)*fy);}}for(let i=0;i<n*n;i++)d[i*4+c]=Math.max(0,Math.min(255,(acc[i]/3.25-.5)*2.1*255+127));}
      const t=new T.DataTexture(d,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;nTex=t; }
  return nTex; }
export const TREE=`void tree(float w,out float s,out float h,out float sp){sp=floor(w/1000.);h=mod(floor(w),1000.)*.1;s=fract(w)*8.;/* a wide crown on a narrow plot looks like a broom: such a tree is a round one, or a slim one */if(sp>2.5&&s<h*.36)sp=0.;if(sp<.5&&s<h*.2)sp=1.;if(sp>1.5&&sp<2.5)s=max(s,h*.13);s/=sp>2.5?.5:sp>1.5?.376:sp>.5?.238:.353;}`;
export function numbers(L) { const c=document.createElement('canvas');c.width=256;c.height=L.length?3072:1;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,256,3072);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';L.forEach((s,i)=>{g.save();g.translate(128,i*256+128);g.scale(1,-1);g.font='bold 215px Arial';g.scale(.92,1.12);g.fillText(s,0,8);g.restore();});const t=new T.CanvasTexture(c);t.flipY=false;t.anisotropy=8;return t; }
export class Ground {
  constructor(r, atmo, clouds, base) { this.r=r; this.base=base; this.scene=new T.Scene(); this.sky=atmo; this.tex=new Map(); this.q=[]; this.loading=0; this.maxTex=56; this.lodK=1; this.pool=[]; this.fade=new Map(); this.frame=0; this.chunks=new Map(); this.cells=new Map();
    this.U = {...atmo.u, tCS:{value:clouds.sh.texture}, uShO:clouds.uShO, tPS:{value:(()=>{const t=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);t.needsUpdate=true;return t;})()}, uPSM:{value:new T.Matrix4()}, uPSon:{value:0}, uTime:{value:0}, uCamY:{value:0}, uNight:{value:0}, uBm:{value:new T.Vector4()}, uLL:{value:new T.Vector4()}, uLD:{value:new T.Vector3(0,0,-1)}, uBc:{value:new T.Vector4()}, uBd:{value:new T.Vector4()}, uSnow:{value:0}, uWet:{value:0}, uRf:{value:new T.Vector3()}, tRf:{value:null} };this.U.tRf.value=this.U.tPS.value;
  }
  async load(prog) {
    const B=this.base, r=this.r; const step=(()=>{let n=0;return()=>prog(++n/8)})();
    const hx = this.hx = async (u,k)=>{const b=await bytes(u);const f=new Uint16Array(b.w*b.h);for(let i=0;i<f.length;i++)f[i]=b.d[i*3]*256+b.d[i*3+1];
      this[k]={d:f,w:b.w,h:b.h};this.hill(this[k]);step();};
    const J=json;
    const [tl,far]=await Promise.all([J(B+'d/tiles.json'),img(B+'t/far.webp',0),hx(B+'d/h_cor.webp','hc'),hx(B+'d/h_far.webp','hf')]); this.have=new Set(tl); step();
    this.far=this.up1(far); this.far.isFar=true; step();
    this.bi=await J(B+'d/bld.json'); this.bb=(await bytes(B+'d/bld.png',this.bi.len)).d; this.bm=new Map(this.bi.idx.map(e=>[e[0]+','+e[1],e])); step();
    const tm=async(n,x,z)=>{const b=await bytes(B+'d/tree_'+n+'.webp');const m=new Uint8Array(b.w*b.h);for(let i=0;i<m.length;i++)m[i]=b.d[i*3]>127?1:0;return {m,w:b.w,h:b.h,x,z};}; this.tm=await Promise.all([tm('ber',-20480,-20480),tm('waw',480000,-10240)]); step();
    // detail noise
    this.tD=noiseTex();
    this.tNum=numbers(['06','24','11','29','15','33','09','27','01','19','08','26']);
    // runways: a -> b (first name belongs to a)
    const RW=[['06R',13.4654,52.3447,13.523172,52.35843,60,0,1],['06L',13.4752,52.3654,13.526112,52.377433,45,0,1],['11',20.94672,52.171455,20.983334,52.161178,50,2,3],['15',20.955915,52.178567,20.981035,52.149807,60,4,5]];
    this.rw=RW.map(([n,a,b,c,d,w,i,j])=>{let A=ll(a,b),Bq=ll(c,d);return {n,a:A,b:Bq,w,i,j};});
    const fit=this.fit=(q,L)=>{const dx=q.b[0]-q.a[0],dz=q.b[1]-q.a[1],l=Math.hypot(dx,dz);q.u=[dx/l,dz/l];if(L){q.a=[q.b[0]-q.u[0]*L,q.b[1]-q.u[1]*L];}q.L=L||l;q.c=[(q.a[0]+q.b[0])/2,(q.a[1]+q.b[1])/2];};
    const bearing=(q,o)=>{q.a=ll(o[0],o[1]);};bearing(this.rw[0],[13.502814,52.353597]);bearing(this.rw[1],[13.515854,52.374999]);fit(this.rw[0],4000);fit(this.rw[1],3600);fit(this.rw[2]);fit(this.rw[3]);
    for (const q of this.rw) q.y=this.height(q.c[0],q.c[1]);
    // terrain mesh
    const N=20,p=[],ix=[];for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)p.push(i/N,0,j/N);const id=(i,j)=>j*(N+1)+i;for(let j=0;j<N;j++)for(let i=0;i<N;i++)ix.push(id(i,j),id(i,j+1),id(i+1,j),id(i+1,j),id(i,j+1),id(i+1,j+1));
    const sk=(a)=>{let b0=p.length/3;a.forEach(v=>p.push(p[v*3],1,p[v*3+2]));for(let i=0;i<a.length-1;i++)ix.push(a[i],a[i+1],b0+i,a[i+1],b0+i+1,b0+i,a[i],b0+i,a[i+1],a[i+1],b0+i,b0+i+1);};const R=[...Array(N+1).keys()];sk(R.map(i=>id(i,0)));sk(R.map(i=>id(i,N)));sk(R.map(i=>id(0,i)));sk(R.map(i=>id(N,i)));
    this.g=new T.BufferGeometry();this.g.setAttribute('position',new T.Float32BufferAttribute(p,3));this.g.setIndex(ix);
    const nR=4,v4=()=>Array.from({length:nR},()=>new T.Vector4(1e7,1e7,1,0));
    this.gu={...this.U,uP:{value:new T.Vector4()},uW:{value:new T.Vector2()},tH:{value:this.hc.t},tHF:{value:this.hf.t},tHW:{value:this.hf.t},tHL:{value:this.hf.t},uWst:{value:0},tHN:{value:this.hf.t},tHA:{value:this.hf.t},uNth:{value:0},uCZ:{value:0},uRs:{value:0},uSkirt:{value:1},tA:{value:this.far},tB:{value:this.far},uTA:{value:new T.Vector4()},uTB:{value:new T.Vector4()},uMix:{value:1},tD:{value:this.tD},tNum:{value:this.tNum},uR:{value:v4()},uRD:{value:v4()},uRN:{value:Array.from({length:nR},()=>new T.Vector2())},uWD:{value:new T.Vector3()},uCW:{value:new T.Vector2()}};
    this.gm=new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,vertexShader:VTX,fragmentShader:FRG,uniforms:this.gu});this.farG(FRG,['d1=texture(tD,wp/4.)','d1=vec4(.5)'],['vec4 d0=texture(tD,wp/.85)','vec4 d0=vec4(.5)'],['float ps=planeSh(vP);sh*=ps;','']);
    await this.facades(B,this.lite?256:512);this.initB(); this.initT(); this.initL(); step();
  }
  // everything west of Berlin: far picture and heights, London's surroundings, Heathrow; loaded when a route needs it
  west() { return this.wst||(this.wst=(async()=>{const B=this.base;const [im,,,bi,bb,tb]=await Promise.all([img(B+'t/farw.webp',0),this.hx(B+'d/h_farw.webp','hw'),this.hx(B+'d/h_lon.webp','hl'),json(B+'d/bldw.json'),bytes(B+'d/bldw.png'),bytes(B+'d/tree_lon.webp')]);
      this.farw=this.up1(im);this.gu.tHW.value=this.hw.t;this.gu.tHL.value=this.hl.t;this.gu.uWst.value=1;this.w=1;if(this.lite)this.maxTex=by(22,17,13);
      const a=this.bb,o=a.length,n=new Uint8Array(o+bi.len);n.set(a);n.set(bb.d.subarray(0,bi.len),o);this.bb=n;for(const e of bi.idx){const f=[e[0],e[1],e[2],e[3]+o,e[4]];this.bi.idx.push(f);this.bm.set(f[0]+','+f[1],f);}
      const m=new Uint8Array(tb.w*tb.h);for(let i=0;i<m.length;i++)m[i]=tb.d[i*3]>127?1:0;this.tm.push({m,w:tb.w,h:tb.h,x:-970240,z:74240});
      for(const[n,p,q,w]of[['27L',[-.4340796,51.4649463],[-.4823454,51.4647867],50],['27R',[-.4332975,51.4776791],[-.4850345,51.4775009],50]]){const e={n,a:ll(...p),b:ll(...q),w,i:7,j:6};this.fit(e);e.y=this.height(e.c[0],e.c[1]);this.rw.push(e);this.lights(e);} })().catch(e=>{this.wst=null;throw e;})); }
  // everything north of the Baltic coast under snow: far picture and heights, the route to Stockholm, Arlanda
  north() { return this.nst||(this.nst=(async()=>{const B=this.base;const [im,,,tl,bi,bb,tb]=await Promise.all([img(B+'t/farn.webp',0),this.hx(B+'d/h_farn.webp','hn'),this.hx(B+'d/h_arn.webp','ha'),json(B+'d/tilesn.json'),json(B+'d/bldn.json'),bytes(B+'d/bldn.webp'),bytes(B+'d/tree_arn.webp')]);
      for(const k of tl)this.have.add(k);this.farn=this.up1(im);this.farn.isFar=true;this.gu.tHN.value=this.hn.t;this.gu.tHA.value=this.ha.t;this.gu.uNth.value=1;this.n1=1;if(this.lite)this.maxTex=by(22,17,13);
      const a=this.bb,o=a.length,n=new Uint8Array(o+bi.len);n.set(a);n.set(bb.d.subarray(0,bi.len),o);this.bb=n;for(const e of bi.idx){const f=[e[0],e[1],e[2],e[3]+o,e[4]];this.bi.idx.push(f);this.bm.set(f[0]+','+f[1],f);}
      const m=new Uint8Array(tb.w*tb.h);for(let i=0;i<m.length;i++)m[i]=tb.d[i*3]>127?1:0;this.tm.push({m,w:tb.w,h:tb.h,x:290880,z:-829680});
      for(const[n,p,q,i,j]of[['01L',[17.913225,59.6372556],[17.9237694,59.6664],8,9],['01R',[17.9507444,59.6263972],[17.9587472,59.6484694],8,9],['08',[17.9361333,59.6584194],[17.9791528,59.6638972],10,11]]){const e={n,a:ll(...p),b:ll(...q),w:45,i,j};this.fit(e);e.y=this.height(e.c[0],e.c[1]);this.rw.push(e);this.lights(e);} })().catch(e=>{this.nst=null;throw e;})); }
  // ground further away: the same picture without the detail that only shows from close by
  farG(f,...L) { for(const[a,b]of L){if(!f.includes(a))console.error('far ground '+a);f=f.replace(a,b);}this.gV=new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,vertexShader:this.gm.vertexShader,fragmentShader:f,uniforms:this.gu}); }
  // a big picture goes to video memory at once and its copy in ordinary memory is let go
  up1(im,t) { if(t){t.image=im;t.needsUpdate=true;}else t=this.mk(im);this.r.initTexture(t);t.image={width:im.width,height:im.height,data:null};if(im.close)im.close();else if(im.getContext)im.width=im.height=0;return t; }
  mk(im) { const t=im.data?new T.DataTexture(im.data,im.width,im.height,T.RGBAFormat):new T.Texture(im); t.colorSpace=T.SRGBColorSpace; t.flipY=false; t.generateMipmaps=true; t.minFilter=T.LinearMipmapLinearFilter; t.magFilter=T.LinearFilter; t.anisotropy=8; t.needsUpdate=true; return t; }
  // photographic-looking facade materials: colour, relief and glass mask, 18 layers
  async facades(B,S=512,L=21) { const Q=this.facS?256:512,N=this.facS?'fas':'fac',hi=await img(B+'m/'+N+'_h.webp'); const arr=async(u,srgb)=>{const i=await img(B+u),c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d',{willReadFrequently:true}),d=new Uint8Array(S*S*4*L);for(let k=0;k<L;k++){g.drawImage(i,k%6*Q,(k/6|0)*Q,Q,Q,0,0,S,S);d.set(g.getImageData(0,0,S,S).data,k*S*S*4);if(srgb){g.drawImage(hi,k%6*Q,(k/6|0)*Q,Q,Q,0,0,S,S);const h=g.getImageData(0,0,S,S).data,o=k*S*S*4;for(let n=0;n<h.length;n+=4)d[o+n+3]=h[n];}await 0;}i.close?.();c.width=c.height=0;const t=new T.DataArrayTexture(d,S,S,L);t.format=T.RGBAFormat;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=this.lite?4:8;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;this.r.initTexture(t);t.image={width:S,height:S,depth:L,data:null};return t;};
    // one after the other: together the unpacked pictures would need a lot of memory for a moment
    this.fc=await arr('m/'+N+'_c.webp',1);hi.close?.();this.fn=await arr('m/'+N+'_n.webp',0); }
  // lets go of streets, houses and trees while a city is shown instead
  sleep() { this.zz=true;dropFree();for(const t of[this.far,this.farw,this.farn,this.fc,this.fn,...[this.hc,this.hf,this.hw,this.hl,this.hn,this.ha].map(h=>h?.t)])t?.dispose();for(const e of this.tex.values())e.t?.dispose();this.tex.clear();this.q=[];this.fade.clear();for(const m of this.pool){this.scene.remove(m);}this.pool=[];for(const c of this.chunks.values()){this.scene.remove(c.a,c.s);c.G.dispose();}this.chunks.clear();for(const c of this.cells.values())if(c){this.scene.remove(c.a,c.s);c.g.dispose();}this.cells.clear(); }
  // heights as a picture for the shader; the numbers themselves stay
  hill(H) { const f=H.d,h=new Uint16Array(f.length);for(let i=0;i<f.length;i++)h[i]=T.DataUtils.toHalfFloat(f[i]/4);const t=H.t||new T.DataTexture(null,H.w,H.h,T.RedFormat,T.HalfFloatType);t.image={data:h,width:H.w,height:H.h};t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;this.r.initTexture(t);t.image={width:H.w,height:H.h,data:null};H.t=t; }
  async wake() { if(!this.zz)return;for(const h of[this.hc,this.hf,this.hw,this.hl,this.hn,this.ha])if(h)this.hill(h);const B=this.base,p=(u,t)=>t?img(B+u,0).then(i=>this.up1(i,t)):0;await Promise.all([p('t/far.webp',this.far),p('t/farw.webp',this.farw),p('t/farn.webp',this.farn),this.facades(B,this.lite?256:512)]);this.bu.tFC.value=this.fc;this.bu.tFN.value=this.fn;this.zz=false; }
  height(x,z) { const s=(H,u,v)=>{u=Math.max(0,Math.min(H.w-1.001,u*H.w-.5));v=Math.max(0,Math.min(H.h-1.001,v*H.h-.5));const i=u|0,j=v|0,f=u-i,g=v-j,d=H.d,w=H.w,o=j*w+i;return((d[o]*(1-f)+d[o+1]*f)*(1-g)+(d[o+w]*(1-f)+d[o+w+1]*f)*g)/4;};
    const a=(x+61440)/655360,b=(z+40960)/81920,k=Math.max(0,Math.min(1,Math.min(Math.min(a,1-a)*655360,Math.min(b,1-b)*81920)/3000));if(this.n1&&z<-285000){const t=Math.min(1,(-285000-z)/20000),f=s(this.hn,(x+1126400)/2048000,(z+942080)/656000);if(t<1){this.n1=0;const h=this.height(x,z);this.n1=1;return h*(1-t)+f*t;}const u=(x-260478)/81920,v=(z+861578)/81920,q=Math.max(0,Math.min(1,Math.min(u,1-u,v,1-v)*81920/3000));return q>0?f*(1-q)+s(this.ha,u,v)*q:f;}let F=s(this.hf,(x+340000)/1228800,(z+307200)/614400);
    if(this.w&&x<-310000){const t=Math.min(1,(-310000-x)/25000),u=(x+983040)/102400,v=(z-40960)/81920,q=Math.max(0,Math.min(1,Math.min(Math.min(u,1-u)*102400,Math.min(v,1-v)*81920)/3000));F=F*(1-t)+s(this.hw,(x+1126400)/819200,(z+307200)/614400)*t;return q>0?F*(1-q)+s(this.hl,u,v)*q:F;}
    return k>0?F*(1-k)+s(this.hc,a,b)*k:F; }
  tile(k) { let e=this.tex.get(k); if(e){e.f=this.frame;return e.t?e:null;} e={f:this.frame,t:null};this.tex.set(k,e);this.q.push(k);return null; }
  pump() { if(this.q.length>1)this.q.sort((a,b)=>(this.pr?.get(a)||1e9)-(this.pr?.get(b)||1e9));
    while(this.loading<(this.lite?2:5)&&this.q.length&&!(this.lite&&this.up?.length>1)){const k=this.q.shift(),e=this.tex.get(k);if(!e)continue;if(this.frame-e.f>90){this.tex.delete(k);continue;}this.loading++;
      tileImage(k).then(i=>{this.up=this.up||[];this.up.push([k,i]);}).catch(()=>{e.f=1e12;e.bad=1;}).finally(()=>this.loading--);}
    if(this.up?.length){const[k,i]=this.up.shift(),e=this.tex.get(k);if(e){e.t=reuse(i)||this.mk(i);this.r.initTexture(e.t);if(i.data){e.t.image={width:i.width,height:i.height,data:null};i.data=null;}i.close?.();e.f=this.frame;}}
    if(this.tex.size>this.maxTex){const use=new Set();for(const m of this.pool)if(m.visible&&m.q){if(m.q.A){use.add(m.q.A[1]);use.add(m.q.B[1]);}else use.add(m.q.t);}const l=[...this.tex].filter(([,e])=>e.t&&this.frame-e.f>30&&!use.has(e.t)).sort((a,b)=>a[1].f-b[1].f);for(const[k,e]of l.slice(0,this.tex.size-this.maxTex)){for(const[n,f]of this.fade)if(f.A[1]===e.t||f.B[1]===e.t)this.fade.delete(n);giveBack(e.t);e.t=null;this.tex.delete(k);}} }
  pick(x,z,s,want) { // finest loaded tile that contains the patch
    for(const l of ORD){const L=LV[l];if(L.px<want*.5||s>L.s)continue;const i=Math.floor((x-L.x+.01)/L.s),j=Math.floor((z-L.z+.01)/L.s);if(x+s>L.x+(i+1)*L.s+.1||z+s>L.z+(j+1)*L.s+.1)continue;const k=`${l}_${i}_${j}`;if(!this.have.has(k))continue;const D=this.pd;if(!(this.pr.get(k)<D))this.pr.set(k,D);const e=this.tile(k);if(e)return [k,e.t,(x-L.x-i*L.s)/L.s,(z-L.z-j*L.s)/L.s,s/L.s];}
    if(this.n1&&z<-286700)return ['farn',this.farn,(x+1126400)/2048000,(z+942080)/656000,s/2048000,s/656000];
    if(this.w&&x<-307200)return ['farw',this.farw,(x+1126400)/819200,(z+307200)/614400,s/819200,s/614400];
    return ['far',this.far,(x+340000)/1228800,(z+307200)/614400,s/1228800,s/614400]; }
  update(cam, W, dt, pxRad, alt) {
    this.frame++;const U=this.gu,F=this.frame;this.pr=new Map();const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const out=[],sp=new T.Sphere(),cy=W.y;
    const go=(x,z,s)=>{const cx=x+s/2-W.x,cz=z+s/2-W.z,d2=cx*cx+cz*cz,gy=-cy-d2/12742000+60;sp.center.set(cx,gy,cz);sp.radius=s*.72+260;const vis=fr.intersectsSphere(sp);if(!vis&&s<=20480)return;
      const ex=Math.max(0,Math.abs(cx)-s/2),ez=Math.max(0,Math.abs(cz)-s/2),d=Math.hypot(ex,ez,Math.max(alt,2));if(d>640000)return;
      if(s>640&&d<s*1.15||s===40960&&this.n1&&z<-286700&&d<100000){const h=s/2;go(x,z,h);go(x+h,z,h);go(x,z+h,h);go(x+h,z+h,h);return;}if(vis)out.push([x,z,s,d]);};
    for(let i=this.w||this.n1?-13:-4;i<12;i++)for(let j=this.n1?-11:-3;j<4;j++){const x=-61440+i*81920,z=-40960+j*81920;if(z<-300000){go(x,z,81920);continue;}if(x<(this.w?-1126400:-340000)||x+81920>888800||z<-307200||z+81920>307200)continue;go(x,z,81920);}
    out.sort((a,b)=>a[3]-b[3]);this.n=out.length;
    out.forEach(([x,z,s,d],i)=>{let m=this.pool[i];if(!m){m=new T.Mesh(this.g,this.gm);m.frustumCulled=false;this.pool.push(m);this.scene.add(m);m.onBeforeRender=()=>{const q=m.q;U.uP.value.set(q.x,q.z,q.s,0);U.uW.value.set(q.wx,q.wz);U.tA.value=q.A[1];U.tB.value=q.B[1];const f=(v,a)=>v.set(a[2],a[3],a[4],a[5]||a[4]);f(U.uTA.value,q.A);f(U.uTB.value,q.B);U.uMix.value=q.m;U.uRs.value=(LV[q.B[0].split('_')[0]]||{px:800}).px;m.material.uniformsNeedUpdate=true;};}
      m.visible=true;m.renderOrder=i;m.material=d>1700?this.gV:this.gm;this.pd=d;const t=this.pick(x,z,s,d*pxRad*this.lodK*(this.lite?by(1.25,1.5,1.9):1));const key=x+','+z+','+s;let e=this.fade.get(key);if(!e){e={B:t,A:t,m:1};this.fade.set(key,e);}
      if(e.B[0]!==t[0]){e.A=e.B;e.B=t;e.m=0;}e.m=Math.min(1,e.m+dt*2.5);e.f=F;const fa=e.A[1].isFar||e.A[1]===this.farw,ea=!fa&&this.tex.get(e.A[0]);if(!fa&&!ea?.t){e.A=e.B;e.m=1;}else if(ea&&e.m<1)ea.f=F;
      m.q={x:x-W.x,z:z-W.z,s,wx:x,wz:z,A:e.A,B:e.B,m:e.m};});
    for(let i=out.length;i<this.pool.length;i++)this.pool[i].visible=false;
    if(F%120===0)for(const[k,e]of this.fade)if(F-e.f>60)this.fade.delete(k);
    this.U.uCamY.value=cy;this.U.uTime.value+=dt;U.uCZ.value=W.z;{const w=!!(this.n1&&W.z<-560000);if(w!==!!this.winter){this.winter=w;this.U.uSnow.value=w?1:0;const o=this.tu.tTr.value;this.trT=null;this.tu.tTr.value=this.trees();o.dispose();}}
    U.uCW.value.set(((W.x%15640)+15640)%15640,((W.z%15640)+15640)%15640);
    // the shader draws the four nearest runways
    const near=this.rw.length>4?[...this.rw].sort((a,b)=>Math.hypot(a.c[0]-W.x,a.c[1]-W.z)-Math.hypot(b.c[0]-W.x,b.c[1]-W.z)).slice(0,4):this.rw;near.forEach((q,i)=>{U.uR.value[i].set(q.c[0]-W.x,q.c[1]-W.z,q.u[0],q.u[1]);U.uRD.value[i].set(q.L/2,q.w/2,0,0);U.uRN.value[i].set(q.i,q.j);});
    this.pump();this.updB(W,alt,fr);this.updT(W,alt,cam);this.updL(W,cam);
  }
  // ---- buildings -------------------------------------------------------------------------
  initB(){const V=`in vec4 aD;in vec3 aC;out vec3 vP,vN,vC;out vec4 vD;uniform vec3 uO;`;const S={...this.U,uO:{value:new T.Vector3()},tD:{value:this.tD},tFC:{value:this.fc},tFN:{value:this.fn}};this.bu=S;
    this.bM=new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:S,vertexShader:V+`void main(){vec3 p=position*.05+uO;p.y-=dot(p.xz,p.xz)/(2.*6371000.);vP=p;vN=normal;vC=aC;vD=aD*.05;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:LIT+`in vec3 vP,vN,vC;in vec4 vD;out vec4 o;precision highp sampler2DArray;uniform sampler2DArray tFC,tFN;uniform sampler2D tD;uniform float uNight;float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec3 n=normalize(vN),V=normalize(-vP);if(dot(n,V)<0.)n=-n;float ty=floor(vD.w+.5),dist=length(vP);vec3 a=vC;vec3 em=vec3(0.);float refl=0.;vec4 nz=texture(tD,vec2(vD.x+vP.y*.0,vD.y)/9.);a*=1.+(nz.g-.5)*.22;
        vec3 gN=n;bool wl=abs(n.y)<.4;float idb=fract(dot(floor(vC*97.),vec3(.31,.57,.73)));float hgt=vD.z;float L=wl?(ty==2.?(hgt>70.?(idb<.4?3.:idb<.85?20.:4.):idb<.4?6.:idb<.65?4.:3.):ty==1.?11.:ty==3.?5.:(vD.y<4.&&hgt>9.&&idb>.35?13.:hgt>19.&&idb<.46?19.:idb<.6?5.:idb<.74?2.:idb<.87?0.:8.)):(ty==3.?18.:12.);
        vec2 sz=L==5.?vec2(6.4,6.8):L==6.?vec2(6.,7.):L==3.?vec2(6.,7.6):L==2.?vec2(5.,6.4):L==8.?vec2(7.,9.):L==12.?vec2(16.):L==4.?vec2(6.6,7.2):L==0.?vec2(6.2,6.8):L==13.?vec2(9.,4.):L==19.?vec2(7.2,6.):L==20.?vec2(6.,7.2):vec2(4.);vec2 uv=vec2(vD.x,-vD.y)/sz;vec4 tc=texture(tFC,vec3(uv,L)),tn=texture(tFN,vec3(uv,L));
        vec3 pl=idb<.12?vec3(1.12,.93,.62):idb<.24?vec3(1.1,.82,.68):idb<.34?vec3(.84,.96,.84):idb<.42?vec3(.86,.95,1.05):idb<.5?vec3(1.18,1.14,1.08):vec3(1.);vec3 tint=L==5.?vC*1.55*pl:L==3.||L==20.?mix(vec3(.75,.95,1.1),vec3(.9,1.,.95),idb):L==13.?vec3(.8):L==18.?vec3(.42)+vC*vec3(2.6,4.2,4.6):L==12.?mix(vec3(1.),vC*4.,.6):L==11.?vC*1.7:vec3(.9)+vC*.25;a=tc.rgb*tint*(1.+(nz.g-.5)*.25);vec3 tg=wl?normalize(cross(vec3(0,1,0),n)):vec3(1,0,0),bt=cross(gN,tg);vec2 rl=(tn.rg*2.-1.)*exp(-dist/700.);n=normalize(n+tg*rl.x+bt*rl.y);
        if(wl){float win=ty==1.?0.:smoothstep(.35,.65,tn.b);float id=hh(floor(uv*(L==3.||L==6.||L==20.?vec2(4.,2.):vec2(2.)))+floor(vC.rg*91.));id=mix(id,.45,smoothstep(.12,.4,max(fwidth(uv.x),fwidth(uv.y))*2.));a=mix(a,(L==3.||L==20.?mix(vec3(.05,.07,.085),vec3(.075,.085,.08),idb):vec3(.022,.028,.034))*(1.+id*(L==3.||L==20.?.5:1.6)),win);refl=win;em=vec3(1.,.66,.32)*win*step(.62,id)*uNight*1.1;if(uNt>.5){vec2 qv=uv*2.,kq=exp2(ceil(log2(max(fwidth(qv)*.8,1.))));float hq=hh(floor(qv/kq)+floor(vC.rg*91.)),kk=1./sqrt(kq.x*kq.y),bq=.1+.3*idb*idb;em=mix(vec3(1.,.66,.34),vec3(.95,.95,.9),step(.75,fract(hq*57.)))*win*mix(bq*.7,step(1.-bq*mix(.75,1.,kk),hq)*(.4+.9*fract(hq*77.)),kk);}a*=mix(1.,.78,smoothstep(5.,0.,vD.y));if(ty==1.)a*=.93+.07*sign(sin(vD.x*4.));
          float top=hgt-vD.y,fy=fwidth(vD.y)+.02;if(ty!=1.&&hgt>6.){float co=smoothstep(.75+fy,.75,top);a=mix(a,vC*1.35,co*(1.-win));a*=1.-.5*smoothstep(1.25+fy,.8,top)*smoothstep(.7,.78,top);refl*=1.-co;em*=1.-co;}
          a*=1.-max(0.,texture(tD,vec2(vD.x/1.6,vD.y/48.)).g-.52)*.7*(1.-win);}
        else{vec4 r2=texture(tD,vD.xy/43.);a*=(1.+(nz.r-.5)*.4)*(.74+.52*r2.b);if(ty!=3.){float q=fract(idb*7.31+vC.r*13.);a*=q<.4?vec3(.36,.37,.4):q<.7?vec3(.6,.6,.62):vec3(.85);float em2=smoothstep(.62,.8,r2.r+(nz.b-.5)*.3);a*=1.-.3*em2;}if(ty!=3.)a*=mix(vec3(1.),idb<.3?vec3(1.15,.9,.74):idb<.5?vec3(.74,.78,.82):vec3(1.),.45);}
        if(uSnow>.5){float s=wl?smoothstep(.9,.2,vD.y+nz.g)*.8:.96;a=mix(a,vec3(.6,.655,.74)*(1.+(nz.b-.5)*.12),s);n=normalize(mix(n,gN,s));refl*=1.-s;}
        vec3 c=lit(a,n,vP,cloudSh(vP),mix(.75,1.,clamp(vD.y/12.,0.,1.)));vec3 R=reflect(-V,n);R.y=abs(R.y)+.02;float F=.05+.95*pow(1.-max(dot(n,V),0.),5.);c+=refl*F*skyL(normalize(R));float g=pow(max(dot(R,uSun),0.),220.);c+=refl*g*sunT(RG+.06,uSun.y)*SUNE*1.4*cloudSh(vP);o=vec4(c+em,1.);}`});
    this.bS=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:S,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp,
      vertexShader:`uniform vec3 uO,uSun;out vec3 vP;void main(){vec3 p=position*.05+uO;float h=max(position.y*.05,0.);float k=min(h/max(uSun.y,.05),260.);p.x-=uSun.x*k;p.z-=uSun.z*k;p.y=uO.y+.25;p.y-=dot(p.xz,p.xz)/(2.*6371000.);p*=.9985;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:LIT+`in vec3 vP;out vec4 o;void main(){vec3 s=texture(tIrr,vec2(.25,.5)).rgb,k=sunT(RG+.06,uSun.y)*SUNE*uSun.y;float c=cloudSh(vP);o=vec4(mix(vec3(1.),max((s*1.05)/(s+k*c),vec3(.2)),smoothstep(9000.,6000.,length(vP))),1.);}`});}
  *build(e){const[ci,cj,n,off,len]=e,D=this.bb,C=this.bi.chunk;let o=off;const P=[],N=[],A=[],Cc=[],I=[];const dv=new DataView(D.buffer,D.byteOffset);let v=0;const lin=u=>{u/=255;return(u<=.04045?u/12.92:((u+.055)/1.055)**2.4)/2;};
    const X0=ci*C+C/2,Z0=-(cj*C+C/2),y0=this.height(X0,Z0);
    for(let b=0;b<n;b++){if((b&7)===7)yield;const m=D[o],t=D[o+1],h=dv.getUint16(o+2,true)/10,rn=D[o+7]/255;let c=[lin(D[o+4]),lin(D[o+5]),lin(D[o+6])];o+=8;const q=[];for(let i=0;i<m;i++){q.push([dv.getInt16(o,true)/10,-dv.getInt16(o+2,true)/10]);o+=4;}
      let mx=0,mz=0;q.forEach(p=>{mx+=p[0]/m;mz+=p[1]/m;});const g=this.height(X0+mx,Z0+mz)-y0-.4;const lum=(c[0]+c[1]+c[2])/3;
      let wall,roof;if(t===3){const w=[[.52,.48,.4],[.6,.57,.5],[.42,.36,.28],[.5,.5,.48],[.55,.42,.3]][rn*4.99|0];wall=w;roof=rn*7%1<.55?[.2+.06*rn,.075,.045]:[.1,.095,.09];}else if(t===2){wall=[.2+.12*rn,.22+.12*rn,.25+.12*rn];roof=[.16,.16,.16];}else if(t===1){const k=.3+.3*rn;wall=[k,k,k*1.02];roof=c.map(v=>Math.max(.1,Math.min(.55,v*1.15)));}else{const k=.36+.2*rn;wall=[k*1.04,k,k*.88];roof=c.map(v=>Math.max(.06,Math.min(.4,v)));}
      let s=rn*50;const push=(x,y,z,nx,ny,nz,u,vv,col)=>{P.push(x,y,z);N.push(nx,ny,nz);A.push(u,vv,h,t);Cc.push(col[0],col[1],col[2]);return v++;};
      const gable=t===3&&m===4&&h<14,eh=gable?Math.max(2.6,h*.62):h;
      for(let i=0;i<m;i++){const a=q[i],b2=q[(i+1)%m],dx=b2[0]-a[0],dz=b2[1]-a[1],l=Math.hypot(dx,dz);if(l<.05)continue;const nx=dz/l*-1,nz=dx/l;const s1=s+l;const f=push(a[0],g,a[1],-nx,0,-nz,s,0,wall);push(b2[0],g,b2[1],-nx,0,-nz,s1,0,wall);push(b2[0],g+eh,b2[1],-nx,0,-nz,s1,eh,wall);push(a[0],g+eh,a[1],-nx,0,-nz,s,eh,wall);I.push(f,f+1,f+2,f,f+2,f+3);s=s1;}
      if(gable){const L=(a,b2)=>Math.hypot(a[0]-b2[0],a[1]-b2[1]);let[a,b2,c2,d]=q;if(L(a,b2)<L(b2,c2))[a,b2,c2,d]=[b2,c2,d,a];const M=(p,r)=>[(p[0]+r[0])/2,(p[1]+r[1])/2],r1=M(b2,c2),r0=M(a,d),H=g+h,E=g+eh-.15;
        const quad=(p,r,R,Q)=>{const ux=r[0]-p[0],uz=r[1]-p[1],wx=Q[0]-p[0],wz=Q[1]-p[1],wy=H-E;let nx=uz*wy*-1,ny=uz*wx-ux*wz,nz=ux*wy;if(ny<0){nx=-nx;ny=-ny;nz=-nz;}const l=Math.hypot(nx,ny,nz)||1;const f=push(p[0],E,p[1],nx/l,ny/l,nz/l,0,9,roof);push(r[0],E,r[1],nx/l,ny/l,nz/l,9,9,roof);push(R[0],H,R[1],nx/l,ny/l,nz/l,9,9,roof);push(Q[0],H,Q[1],nx/l,ny/l,nz/l,0,9,roof);I.push(f,f+1,f+2,f,f+2,f+3);};quad(a,b2,r1,r0);quad(c2,d,r0,r1);
        for(const[p,r,Q]of[[b2,c2,r1],[d,a,r0]]){const dx=r[0]-p[0],dz=r[1]-p[1],l=Math.hypot(dx,dz)||1;const f=push(p[0],g+eh,p[1],dz/l,0,-dx/l,0,.8,wall);push(r[0],g+eh,r[1],dz/l,0,-dx/l,0,.8,wall);push(Q[0],H,Q[1],dz/l,0,-dx/l,0,.8,wall);I.push(f,f+1,f+2);}
      }else{const tr=T.ShapeUtils.triangulateShape(q.map(p=>new T.Vector2(p[0],p[1])),[]);const f=v;q.forEach(p=>push(p[0],g+h,p[1],0,1,0,p[0],p[1],roof));tr.forEach(x=>I.push(f+x[0],f+x[1],f+x[2]));}}
    yield;const G=new T.BufferGeometry();const nv=P.length/3,q3=(L,w,k,Z,lo,hi)=>{const o=new Z(nv*4);for(let i=0,a=0;i<nv;i++)for(let j=0;j<w;j++,a++)o[i*4+j]=Math.max(lo,Math.min(hi,Math.round(L[a]*k)));return o;},at=(n,a,w,nz)=>{const b=new T.BufferAttribute(a,w,nz);b.onUpload(function(){this.array=null;});G.setAttribute(n,b);};
    at('position',q3(P,3,20,Int16Array,-32767,32767),4,false);at('normal',q3(N,3,127,Int8Array,-127,127),4,true);at('aD',q3(A,4,20,Int16Array,-32767,32767),4,false);at('aC',q3(Cc,3,255,Uint8Array,0,255),4,true);G.setIndex(I);G.boundingSphere=new T.Sphere(new T.Vector3(),1e3);
    const mk=(mat,ro)=>{const m=new T.Mesh(G,mat);m.frustumCulled=false;m.renderOrder=ro;m.onBeforeRender=()=>{this.bu.uO.value.copy(m.position0);mat.uniformsNeedUpdate=true;};m.position0=new T.Vector3();this.scene.add(m);return m;};
    return {a:mk(this.bM,1100),s:mk(this.bS,1000),x:X0,y:y0,z:Z0,G}; }
  updB(W,alt,fr){const C=this.bi.chunk,R=alt>5000?0:Math.min(11000,6500+alt*3)*(this.bk||1),ci=Math.floor(W.x/C),cj=Math.floor(-W.z/C);
    if(this.wk){const t=performance.now(),lim=this.burst>1?14:1.6;for(;;){const q=this.wk.g.next();if(q.done){this.chunks.set(this.wk.k,q.value);this.wk=null;break;}if(performance.now()-t>lim)break;}}
    if(R&&!this.wk&&(this.burst>1||this.frame%2===0)){let best=null,bd=1e9;for(const e of this.bi.idx){const x=e[0]*C+C/2-W.x,z=-(e[1]*C+C/2)-W.z,d=Math.hypot(x,z);const few=e[2]<12;if(d<(few?26000:R)&&!this.chunks.has(e[0]+','+e[1])&&d<bd){bd=d;best=e;}}if(best)this.wk={k:best[0]+','+best[1],g:this.build(best)};}
    const sp=new T.Sphere();sp.radius=1300;for(const[k,c]of this.chunks){const x=c.x-W.x,z=c.z-W.z,d=Math.hypot(x,z);if(d>32000){this.scene.remove(c.a,c.s);c.G.dispose();this.chunks.delete(k);continue;}c.a.position0.set(x,c.y-W.y,z);c.s.position0.copy(c.a.position0);sp.center.set(x,c.y-W.y,z);const v=fr.intersectsSphere(sp);c.a.visible=v;c.s.visible=v&&d<8000&&this.U.uSun.value.y>.04;}}
  // ---- trees: pictures of real crowns from four heights, with their own normals and shade ------------
  // aT.w: species*1000 + height*10, the fraction holds the crown radius / 8
  initT(){const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);this.tg=g;
    this.tu={...this.U,uO:{value:new T.Vector3()},tD:{value:this.tD},tTr:{value:this.trees()},uFar:{value:1700}};
    this.tMt=new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:this.tu,vertexShader:TREE+`in vec4 aT;uniform vec3 uO;uniform vec4 uBc,uBd;uniform float uFar;out vec3 vP;out vec2 vQ;out vec3 vR,vU,vF;out float vS;flat out vec2 vA;void main(){float s,h,sp;tree(aT.w,s,h,sp);vec3 c=vec3(aT.x,aT.y+h*.5,aT.z)+uO;float L=length(c.xz);s*=smoothstep(uFar,uFar*.86,L);h*=smoothstep(uFar,uFar*.8,L);c.y=aT.y+h*.5+uO.y-dot(c.xz,c.xz)/(2.*6371000.);
      vS=fract(aT.x*.1931+aT.z*.3177);vec3 f=normalize(-c);{f.y=max(0.,f.y)*smoothstep(.12,.45,f.y);vec2 z=vec2(viewMatrix[0][2],viewMatrix[2][2]),e=-c.xz/max(L,.01);z/=max(length(z),.02);z=normalize(mix(e,z,smoothstep(.35,.6,dot(z,e))));f=vec3(z.x*sqrt(max(0.,1.-f.y*f.y)),f.y,z.y*sqrt(max(0.,1.-f.y*f.y)));}vec3 r=normalize(cross(vec3(0,1,0),f)+vec3(1e-5,0,0)),u=cross(f,r);float up=max(f.y,0.);vec3 p=c+(r*position.x*s+u*position.y*mix(h,s,up*up))*.54;if(uBc.w>0.){vec2 e=c.xz-uBc.xz;float d=length(vec3(e.x,max(0.,uBc.y-c.y-h*.5)*.8,e.y))/uBc.w;if(d<2.4){float k=smoothstep(1.75,.8,d+(vS-.5)*.5),a=k*1.42*(1.-exp(-uBd.x*(1.6+vS)))*(1.-.12*exp(-uBd.x)*sin(uBd.x*6.)),y=p.y-c.y+h*.5;vec3 b=vec3(p.x,c.y-h*.5,p.z);float g=step(.42,d);p=mix(c-vec3(0,h,0),b+vec3(normalize(e+.01)*y*sin(a),y*cos(a)+.25*k).xzy,g);}}vP=p;vQ=vec2(position.x*(vS>.5?-1.:1.),position.y);vR=r*(vS>.5?-1.:1.);vU=u;vF=f;float el=degrees(asin(clamp(up,0.,1.)))+(vS-.5)*14.;vA=vec2(sp,el<14.?0.:el<41.?1.:el<67.?2.:3.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:LIT+`in vec3 vP;in vec2 vQ;in vec3 vR,vU,vF;in float vS;flat in vec2 vA;out vec4 o;uniform sampler2D tD,tTr;uniform float uNight;void main(){vec2 q=vQ*.5+.5;q.y=1.-q.y;vec2 u=(vA+clamp(q,.012,.988))*.25;vec4 t=texture(tTr,u);float dist=length(vP);float bl=9.;if(uBc.w>0.){bl=blastD(vP);if(bl<1.75&&uBd.x>.25&&t.b>.12&&bn3((vP-uBc.xyz)*1.9)>.18+.5*smoothstep(.9,1.75,bl))discard;}if(t.a<mix(.5,.3,smoothstep(150.,900.,dist))*(uSnow>.5&&vA.x<1.5?mix(.8,.34,smoothstep(20.,500.,dist)):1.)){if(uSnow<.5&&vA.y<1.5&&abs(vA.x-2.)>.5&&abs(vQ.x)<.030+.022*smoothstep(-.72,-.92,vQ.y)+.012*smoothstep(-.3,-.9,vQ.y)&&vQ.y<-.05&&vQ.y>-.93+.1*vA.y)t=vec4(.5+vQ.x*9.,.5,vQ.y<-.42?.03:.5,1.);else discard;}if(uSnow<.5&&vA.x<2.5)t.b=max(t.b,(.42+.3*texture(tD,vQ*1.3+vS).r)*smoothstep(1.,.45,length(vec2(vQ.x/.27,(vQ.y-.17)/.62))));vec2 nx=t.rg*2.-1.;vec3 n=normalize(vR*nx.x+vU*nx.y+vF*sqrt(max(.04,1.-dot(nx,nx))));
      float wood=smoothstep(.16,.08,t.b),ao=clamp((t.b-.18)/.82,0.,1.);float sd=fract(vS*7.31),sp=vA.x;vec3 al=sp>2.5?mix(vec3(.034,.064,.018),vec3(.046,.078,.022),sd):sp>1.5?mix(vec3(.024,.052,.022),vec3(.036,.066,.026),sd):sp>.5?mix(vec3(.036,.066,.021),vec3(.058,.084,.026),sd):mix(mix(vec3(.022,.05,.015),vec3(.05,.076,.021),sd),vec3(.062,.07,.024),step(.86,fract(vS*31.7))*.7);al*=.72+.62*texture(tD,vQ*.21+vS).g;if(uSnow>.5&&sp<1.5&&wood<.5){al=vec3(.06,.05,.042);ao=.8;}al=mix(al,sp>.5&&sp<1.5&&uSnow>.5?mix(vec3(.3,.29,.27),vec3(.05,.04,.035),sd*.6+step(.05,vQ.y)*.5):vec3(.085,.068,.05)*(.55+.9*texture(tD,vec2(vQ.x*9.,vQ.y*.8)+vS).g),wood);al=mix(al,vec3(.47,.52,.59),uSnow*smoothstep(-.3,.55,n.y+(texture(tD,vQ*.9+vS).g-.5)*1.5)*(sp>1.5?.62+.3*sd:.2));ao=mix(ao,.55,wood);
      float sh=cloudSh(vP);vec3 c=lit(al,n,vP,sh*mix(.12,1.,smoothstep(.05,.75,ao)),.35+.65*ao);c+=al*vec3(1.12,1.2,.62)/PI*sunT(RG+.06,uSun.y)*SUNE*sh*.24*(.35+.65*max(0.,dot(normalize(vP),uSun)))*ao*(1.-wood);/* leaves pass the light of the sky on to each other: a crown in the shade of a house is dim, not black */c+=al*texture(tIrr,vec2(.25,.5)).rgb*.5*(.5+.5*ao);/* street lamps reach the lower half of a crown */c+=al*vec3(1.,.62,.32)*uNight*.16*smoothstep(.9,-.5,vQ.y)*(.4+.6*ao);o=vec4(c,1.);}`});
    this.tSh=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:this.tu,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp,
      vertexShader:TREE+`in vec4 aT;uniform vec3 uO,uSun;uniform vec4 uBc;out vec2 vQ;out vec3 vP;out float vS;void main(){float s,h,sp;tree(aT.w,s,h,sp);s=fract(aT.w)*8.;vec2 d=normalize(uSun.xz+1e-5),e=vec2(-d.y,d.x);float L=min(h/max(uSun.y,.08),70.);vec2 q=position.xy;vec2 g=aT.xz-d*(L*.5+q.y*(L*.5+s*.4))+e*q.x*s;vec3 p=vec3(g.x,aT.y+.3,g.y)+uO;if(uBc.w>0.&&distance(aT.xz+uO.xz,uBc.xz)<uBc.w*1.6)p=vec3(0.,-9e5,0.);p.y-=dot(p.xz,p.xz)/(2.*6371000.);p*=.9985;vP=p;vQ=q;vS=aT.x;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:LIT+`in vec2 vQ;in vec3 vP;in float vS;out vec4 o;uniform sampler2D tD;void main(){if(length(vQ)+(texture(tD,vQ*.3+vS*.13).g-.5)*.5>.9)discard;vec3 s=texture(tIrr,vec2(.25,.5)).rgb,k=sunT(RG+.06,uSun.y)*SUNE*uSun.y;o=vec4(mix(vec3(1.),(s*.75)/(s+k*cloudSh(vP)),smoothstep(1500.,1100.,length(vP))),1.);}`});}
  trees(){if(this.trT)return this.trT;const t=this.trT=new T.DataTexture(new Uint8Array([128,128,120,0]),1,1);(async()=>{const B=this.base||'',[n,a]=await Promise.all([img(B+`m/tree_${this.winter?'s':''}n.webp`),img(B+`m/tree_${this.winter?'s':''}a.webp`)]),S=n.width,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(n,0,0);const d=g.getImageData(0,0,S,S).data;g.drawImage(a,0,0);const e=g.getImageData(0,0,S,S).data;const o=new Uint8Array(d.length);for(let i=0;i<d.length;i+=4){o[i]=d[i];o[i+1]=d[i+1];o[i+2]=d[i+2];o[i+3]=e[i];}c.width=0;if(this.dead)return;
      const q=new T.DataTexture(o,S,S);q.minFilter=T.LinearMipmapLinearFilter;q.magFilter=T.LinearFilter;q.generateMipmaps=true;q.anisotropy=2;q.needsUpdate=true;this.r.initTexture(q);q.image={width:S,height:S,data:null};this.trT=q;this.tu.tTr.value=q;t.dispose();})().catch(()=>{});return t;}
  cell(i,j){const C=320,x0=i*C,z0=j*C,M=this.tm.find(m=>x0>=m.x&&x0+C<=m.x+m.w*10&&z0>=m.z&&z0+C<=m.z+m.h*10);if(!M)return null;const y0=this.height(x0+C/2,z0+C/2),L=[];let s=(i*73856093^j*19349663)>>>0;const R=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};const st=8.2;
    for(let a=0;a<C/st;a++)for(let b=0;b<C/st;b++){const x=(a+R())*st,z=(b+R())*st,r=R(),r2=R();if(x>=C||z>=C)continue;const u=(x0+x-M.x)/10|0,v=(z0+z-M.z)/10|0;if(!M.m[v*M.w+u])continue;if(r<.1)continue;{const sp=z0<-5e5?(s%11<6?2:s%11<9?3:1):s%11<4?2:s%11<6?1:0,h=(9+11*r2)*(sp>2?.85:1);L.push(x,this.height(x0+x,z0+z)-y0,z,sp*1000+Math.floor(h*10)+Math.min(.95,h*(sp===1?.19:sp===2?.2:sp>2?.3:.27)/8*(.85+.3*r)));}}
    if(!L.length)return null;const g=this.tg.clone();g.setAttribute('aT',new T.InstancedBufferAttribute(new Float32Array(L),4));g.instanceCount=L.length/4;const mk=(m,o)=>{const e=new T.Mesh(g,m);e.frustumCulled=false;e.renderOrder=o;e.position0=new T.Vector3();e.onBeforeRender=()=>{this.tu.uO.value.copy(e.position0);m.uniformsNeedUpdate=true;};this.scene.add(e);return e;};return {a:mk(this.tMt,1200),s:mk(this.tSh,1001),g,x:x0,y:y0,z:z0,n:L.length/4};}
  updT(W,alt,cam){const C=320,R=alt>1500?0:this.tR||1500;this.tu.uFar.value=(this.tR||1500)+100;const ci=Math.floor(W.x/C),cj=Math.floor(W.z/C),n=Math.ceil((R+200)/C);const near=this.tm.some(m=>W.x>m.x-3e3&&W.x<m.x+m.w*10+3e3&&W.z>m.z-3e3&&W.z<m.z+m.h*10+3e3);
    if(R&&near){let made=0;for(let r=0;r<=n&&made<2;r++)for(let i=-r;i<=r&&made<2;i++)for(let j=-r;j<=r&&made<2;j++){if(Math.max(Math.abs(i),Math.abs(j))!==r||Math.hypot(i,j)*C>R+300)continue;const k=(ci+i)+','+(cj+j);if(this.cells.has(k))continue;this.cells.set(k,this.cell(ci+i,cj+j));made++;}}
    for(const[k,c]of this.cells){const[i,j]=k.split(',').map(Number);if(!R||Math.hypot(i-ci,j-cj)*C>R+1200){if(c){this.scene.remove(c.a,c.s);c.g.dispose();}this.cells.delete(k);continue;}if(!c)continue;c.a.position0.set(c.x-W.x,c.y-W.y,c.z-W.z);c.s.position0.copy(c.a.position0);c.s.visible=this.U.uSun.value.y>.05&&alt<700;}}
  // ---- airport lights -----------------------------------------------------------------------
  runwayLights(q){const P=[],C=[],S=[],D=[];const add=(q,s,t,y,c,z,dir)=>{const x=q.a[0]+q.u[0]*s-q.u[1]*t,w=q.a[1]+q.u[1]*s+q.u[0]*t;P.push(x-q.c[0]+0,y,w-q.c[1]);C.push(...c);S.push(z);D.push(dir[0],dir[1],dir[2]||0);};
    {const u=q.u,b=[-u[0],-u[1]],W=q.w/2+1.5;const w=[1,.93,.78],no=[0,0];
      for(let s=0;s<=q.L;s+=60)for(const t of[-W,W])add(q,s,t,.4,s>q.L-600?[1,.75,.25]:w,1,no);
      for(let s=15;s<q.L;s+=15)add(q,s,0,.1,s>q.L-300?[1,.15,.1]:s>q.L-900&&(s/15&1)?[1,.15,.1]:w,.55,no);
      for(let t=-W;t<=W;t+=3){add(q,-2,t,.3,[.1,1,.35],1.1,b);add(q,q.L+2,t,.3,[1,.1,.08],1,b);add(q,q.L+2.5,t,.3,[.1,1,.35],1.1,u);add(q,-2.5,t,.3,[1,.1,.08],1,u);}
      for(let s=30;s<900;s+=30)for(const t of[11,12.5,14,-11,-12.5,-14]){add(q,s,t,.1,w,.9,b);add(q,q.L-s,t,.1,w,.9,u);}
      for(const[s0,sg,d]of[[0,-1,b],[q.L,1,u]])for(let k=1;k<=30;k++){const s=s0+sg*k*30;for(const t of[-2,-1,0,1,2])add(q,s,t,1+k*.05,w,1.6,d);if(k===10||k===20)for(let t=4;t<=(k===10?15:11);t+=1.8){add(q,s,t,1,w,1.5,d);add(q,s,-t,1,w,1.5,d);}if(k<9)for(const t of[9,10.5,12]){add(q,s,t,1,[1,.12,.08],1.3,d);add(q,s,-t,1,[1,.12,.08],1.3,d);}}
      [0,1,2,3].forEach(i=>{add(q,400,-(W+15+i*9),1,[1,1,1],3,[b[0],b[1],2.5+i*.33]);add(q,q.L-400,W+15+i*9,1,[1,1,1],3,[u[0],u[1],2.5+i*.33]);});
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aC',new T.Float32BufferAttribute(C,3));g.setAttribute('aS',new T.Float32BufferAttribute(S,1));g.setAttribute('aE',new T.Float32BufferAttribute(D,3));return g;}}
  lights(q){const g=this.runwayLights(q),m=new T.Points(g,this.lM);m.frustumCulled=false;m.renderOrder=2000;m.onBeforeRender=()=>{this.lu.uO.value.set(q.c[0]-this.W.x,q.y-this.W.y,q.c[1]-this.W.z);this.lM.uniformsNeedUpdate=true;};this.scene.add(m);this.lg.push([q,g]);this.lm.push(m);}
  initL(){this.lg=[];this.lm=[];
    this.lu={...this.U,uO:{value:new T.Vector3()},uPx:{value:900},uI:{value:1}};
    this.lM=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:this.lu,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,vertexShader:`in vec3 aC,aE;in float aS;uniform vec3 uO;uniform float uPx,uI,uNt,uNight,uWet;out vec3 vC;out float vK;void main(){vec3 p=position+uO;p.y-=dot(p.xz,p.xz)/(2.*6371000.);float d=length(p);vec3 v=-p/d;float k=1.;vec3 c=aC;if(dot(aE.xy,aE.xy)>.1){k=smoothstep(-.05,.35,dot(v.xz,aE.xy));}if(aE.z>0.){float e=degrees(asin(clamp(v.y,-1.,1.)));c=mix(vec3(1.,.06,.04),vec3(1.,.97,.9),smoothstep(-.05,.05,e-aE.z));}
      float r=uPx*.22*aS/d,m=max(r,1.6);float I=uI*mix(.45+.55*uNight,.22,uNt)*aS*k*clamp(r/m*r/m*30.+.12*exp(-d/9000.),0.,1.);vC=c*I*7.;vK=1.+uWet*2.6;gl_PointSize=min(m*2.2,40.)*vK;gl_Position=projectionMatrix*viewMatrix*vec4(p*.996,1.);if(I<.004)gl_Position=vec4(2.,2.,2.,1.);}`,fragmentShader:`precision highp float;in vec3 vC;in float vK;out vec4 o;void main(){vec2 q=(gl_PointCoord-.5)*2.;float e=smoothstep(1.,.5,q.y);q*=vK;float r=length(q),g=max(exp(-r*r*5.)-.006,0.);if(vK>1.01)g+=.55*(vK-1.)/2.6*exp(-q.x*q.x*11.)*exp(-max(q.y,0.)*.8)*smoothstep(-.1,.4,q.y)*e;o=vec4(vC*g,0.);}`});
    for(const q of this.rw)this.lights(q);}
  updL(W){this.W=W;this.lm.forEach((m,i)=>{const q=this.lg[i][0];m.visible=Math.hypot(q.c[0]-W.x,q.c[1]-W.z)<30000;});}
}
