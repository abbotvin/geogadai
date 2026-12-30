// Volumetric clouds: ray-marched cumulus deck with multiple-scattering approximation, temporal accumulation, shadow map and a camera probe.
import * as T from '../three.module.min.js';
import {ATMO, Pass, rt} from './atmo.js';
const NOISE = /* glsl */`
vec3 h33(vec3 p,float per){p=mod(p,per);uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z);uvec3 r=n*uvec3(1597334673u,3812015801u,2798796415u);r^=r>>16;r*=uvec3(2246822519u);r^=r>>13;return vec3(r)*(1./4294967295.);}
float worley(vec3 p,float per){p*=per;vec3 i=floor(p),f=p-i;float m=1.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),o=h33(i+g,per)*.9+.05+g-f;m=min(m,dot(o,o));}return 1.-clamp(sqrt(m),0.,1.);}
float gn(vec3 p,float per){p*=per;vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
#define G(a) dot(h33(i+a,per)*2.-1.,f-a)
return mix(mix(mix(G(vec3(0,0,0)),G(vec3(1,0,0)),u.x),mix(G(vec3(0,1,0)),G(vec3(1,1,0)),u.x),u.y),mix(mix(G(vec3(0,0,1)),G(vec3(1,0,1)),u.x),mix(G(vec3(0,1,1)),G(vec3(1,1,1)),u.x),u.y),u.z);}
float rm(float v,float a,float b,float c,float d){return c+(v-a)/(b-a)*(d-c);}
`;
// P = world period of every cloud texture, so coordinates can be wrapped without a seam
export const PER = 98304;
export const CLOUD = /* glsl */`
uniform sampler3D tN; uniform sampler2D tW; uniform vec4 uC;   // base, top (m), coverage, density
uniform vec3 uCO;      // camera position wrapped to the period, y = camera height (m)
uniform float uCi;     // cirrus amount
uniform vec2 uCW;      // camera position, not wrapped: the cirrus pattern has no period
float sat(float x){return clamp(x,0.,1.);}
float hOf(vec3 p){return uCO.y+p.y+dot(p.xz,p.xz)/(2.*6371000.);}
vec2 weather(vec2 q){return textureLod(tW,q/${PER}.0,0.).rg;}
float gC;
float puff(vec3 p,float h,bool fine,float lod);
// overcast: under the puffs lies an unbroken layer, so nothing of the ground shows from above
float dens(vec3 p,float h,bool fine,float lod){float d=puff(p,h,fine,lod);if(uC.z>1.){float hf=(h-uC.x)/(uC.y-uC.x);if(hf>0.&&hf<.6){vec2 q=p.xz+uCO.xz;float w=weather(q*1.7).g,n=textureLod(tN,vec3(q.x,h*1.4,q.y)/1900.,lod*.5).r;float s=smoothstep(.0,.1,hf-.05*n)*(1.-smoothstep(.0,.13,hf-.11-.2*w-.2*(n-.4)));gC=max(gC,s);d=max(d,s*uC.w*.72);}}return d;}
float puff(vec3 p,float h,bool fine,float lod){gC=0.;
  float hf=(h-uC.x)/(uC.y-uC.x);if(hf<0.||hf>1.)return 0.;
  vec2 q=p.xz+uCO.xz;vec2 w=weather(q);
  float cov=sat((w.r-(1.-min(uC.z,.9)))/max(.001,.42));if(cov<=.002)return 0.;
  float top=mix(.2,1.,sat(w.g*1.15-.08))*mix(.5,1.,cov);
  float g=smoothstep(0.,.055,hf)*(1.-smoothstep(top*.45,top,hf));if(g<=0.)return 0.;
  vec3 n=vec3(q.x,h*1.1,q.y);
  float b=textureLod(tN,n/${(PER/18).toFixed(4)},lod).r;
  float d=sat((b*(.35+.65*g)*g-(1.-cov)*.62-.13)/.3);if(d<=0.)return 0.;gC=d;
  if(fine){float e1=textureLod(tN,n/${(PER/24).toFixed(4)}+vec3(0.,.3,0.),lod*.5).g,e2=textureLod(tN,n/${(PER/92).toFixed(4)},lod+.3).g;
    float w1=mix(e1,e2,.46*exp2(-lod*.6));w1=smoothstep(.12,.88,w1);float er=mix(w1*.75,1.-w1,sat(hf*7.));float k=.78*(1.-d*.55);
    d=sat((d-er*k)/(1.-er*k));}
  return d*uC.w*mix(.55,1.35,hf);}
`;
export class Clouds {
  constructor(r, atmo) {
    this.r = r; this.a = atmo; const N = 128;
    // 3-D noise: r = perlin-worley shape, g = high-frequency worley
    this.t3 = new T.WebGL3DRenderTarget(N,N,N); Object.assign(this.t3.texture,{format:T.RGBAFormat,type:T.UnsignedByteType,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,wrapR:T.RepeatWrapping,generateMipmaps:false});
    this.uz = {uZ:{value:0}};
    this.pN = new Pass('precision highp float;'+NOISE+`uniform float uZ;in vec2 vUv;out vec4 o;void main(){vec3 p=vec3(vUv,uZ);float f=0.,a=.5,s=0.;for(int i=0;i<5;i++){f+=a*gn(p,4.*exp2(float(i)));s+=a;a*=.55;}f=clamp(f/s*1.15+.5,0.,1.);
      float w1=worley(p,4.),w2=worley(p,8.),w3=worley(p,16.),w4=worley(p,32.);float wf=w1*.55+w2*.3+w3*.15;float pw=rm(f,0.,1.,wf*.55,1.);pw=clamp(rm(pw,(1.-(w2*.6+w3*.27+w4*.13))*.32,1.,0.,1.),0.,1.);
      float hi=w3*.4+w4*.35+worley(p,48.)*.25;o=vec4(pw,clamp(hi*1.25-.12,0.,1.),0.,1.);}`, this.uz);
    this.slice = 0; this.N = N;
    this.tw = rt(1024,1024,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
    this.pW = new Pass('precision highp float;'+NOISE+`in vec2 vUv;out vec4 o;void main(){vec3 p=vec3(vUv,.37);float a=0.,s=0.,k=.5;for(int i=0;i<5;i++){a+=k*gn(p+vec3(0,0,float(i)*.13),6.*exp2(float(i)));s+=k;k*=.6;}a=a/s;
      float big=gn(vec3(vUv,.71),3.)+.5*gn(vec3(vUv,.11),6.);float w=worley(vec3(vUv,.5),30.)*.6+worley(vec3(vUv,.2),60.)*.4;
      float c=.5+a*.75+big*.42+(w-.55)*.55;float t=.5+gn(vec3(vUv,.9),18.)*.9+gn(vec3(vUv,.3),42.)*.5;o=vec4(clamp(c,0.,1.),clamp(t,0.,1.),0.,1.);}`, {});
    this.u = { tN:{value:this.t3.texture}, tW:{value:this.tw.texture}, uC:{value:new T.Vector4(1200,3300,.55,.05)}, uCO:{value:new T.Vector3()}, uCi:{value:.6}, uCW:{value:new T.Vector2()} };
    const A = atmo.u;
    this.sh = rt(384,384); this.uShO = {value:new T.Vector4()};           // shadow map origin (camera-relative) and size
    this.pSh = new Pass(ATMO+CLOUD+`uniform vec4 uShO;in vec2 vUv;out vec4 o;void main(){vec2 g=(vUv-.5)*uShO.z+uShO.xy;float od=0.;const float n=9.;float sy=max(uSun.y,.05);for(float i=.5;i<n;i++){float h=mix(uC.x,uC.y,i/n);vec3 p=vec3(g.x,h-uCO.y,g.y)+vec3(uSun.x,0.,uSun.z)*(h/sy);float d=p.x*p.x+p.z*p.z;od+=dens(p,h,false,1.);}od*=(uC.y-uC.x)/n/sy;o=vec4(exp(-od*.35)*.94+.06);}`, {...A,...this.u,uShO:this.uShO});
    this.pr = rt(2,1,{type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    // probe: x0 = smoothed density round the camera, x1 = sun visibility at the aircraft
    this.pPr = new Pass(ATMO+CLOUD+`in vec2 vUv;out vec4 o;void main(){if(vUv.x<.5){float d=0.;for(int i=0;i<8;i++){float a=float(i)*.7854;vec3 p=vec3(cos(a),sin(a*2.3)*.4,sin(a))*22.;d+=dens(p,hOf(p),true,0.);}o=vec4(d/8.);}else{float od=0.;for(float i=.5;i<14.;i++){float t=i*i*18.;vec3 p=uSun*t;od+=dens(p,hOf(p),true,0.)*36.*i;}o=vec4(exp(-od*.4));}}`, {...A,...this.u});
    this.probe = new Float32Array(8); this.busy = false; this.frame = 0;
    this.um = {...A,...this.u, uIV:{value:new T.Matrix4()}, tDepth:{value:null}, uNF:{value:new T.Vector2()}, uF:{value:0}, uSteps:{value:64}, uRes:{value:new T.Vector2()}, uLight:{value:new T.Vector3()}};
    this.pC = new Pass(ATMO+CLOUD+`
layout(location=0) out vec4 o;layout(location=1) out vec4 oD;in vec2 vUv;
uniform mat4 uIV;uniform sampler2D tDepth;uniform vec2 uNF,uRes;uniform float uF;uniform int uSteps;
float hg(float c,float g){return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// distances to a shell of height h (m) – numerically safe, metres
vec2 shell(float dy,float h){float R=6371000.,r=R+uCO.y,b=r*dy,c=(uCO.y-h)*(2.*R+uCO.y+h),D=b*b-c;if(D<0.)return vec2(-1.);D=sqrt(D);float q=b>=0.?-b-D:-b+D;float t0=q,t1=c/q;return t0<t1?vec2(t0,t1):vec2(t1,t0);}
float shadowOD(vec3 p,float lod){float od=0.,t=0.,s=38.;for(int i=0;i<6;i++){vec3 q=p+uSun*(t+s*.5);float h=hOf(q);if(h>uC.y)break;od+=dens(q,h,i<2,lod+float(i)*.4)*s;t+=s;s*=1.9;}return od;}
void main(){
  vec4 q=uIV*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w);
  float z=textureLod(tDepth,vUv,0.).r;vec4 fw=uIV*vec4(0,0,1,1);vec3 f=normalize(fw.xyz/fw.w);
  float lin=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)),tS=z>=1.?1e9:lin/dot(d,f);
  float t0=0.,t1=0.;vec2 a=shell(d.y,uC.x),b=shell(d.y,uC.y);float h=uCO.y;
  if(h<uC.x){if(a.y<0.||(a.x<0.&&a.y<0.)){t1=0.;}t0=a.x>0.?1e9:a.y;t1=b.y;vec2 g=shell(d.y,0.);if(g.x>0.)t1=0.;}
  else if(h>uC.y){if(b.x>0.){t0=b.x;t1=a.x>0.?a.x:b.y;}}
  else{t0=0.;t1=a.x>0.?a.x:b.y;}
  const float FAR=130000.;t1=min(t1,min(tS,FAR));
  vec3 L=vec3(0.);float Tr=1.,wd=0.,ws=0.;
  if(t1>t0){
    float c=dot(d,uSun),j=fract(ign(gl_FragCoord.xy)+uF*.61803399);
    float len=t1-t0;
    // steps grow with distance; empty space is skipped with long strides
    float t=t0,ds=0.;int empty=0;
    vec3 sun=sunT(RG+(uC.x*.35+uC.y*.65)*.001,uSun.y)*SUNE;
    vec3 up=texture(tIrr,vec2(.25,.5)).rgb/PI,all=texture(tIrr,vec2(.75,.5)).rgb;
    vec3 gnd=(sunT(RG+.05,uSun.y)*SUNE*max(uSun.y,0.)*mix(1.,.45,uC.z)+up*PI)*vec3(.085,.09,.07)/PI+uNt*uTown*vec3(.021,.013,.0065);
    float qk=64./float(uSteps);
    t+=j*max(42.*qk,t0*.017*qk);
    for(int i=0;i<uSteps*2;i++){
      ds=max(42.,t*.017)*qk*(empty>3?2.4:1.);if(t>t1||Tr<.012)break;
      vec3 p=d*t;float hh=hOf(p),lod=clamp(log2(ds/110.),0.,4.);float de=dens(p,hh,t<45000.&&empty<=3,lod),gc=gC;
      if(gc>0.){
        if(empty>3){t-=ds*.55;empty=0;continue;}empty=0;if(de>0.0002){
        float od=shadowOD(p,lod),hf=sat((hh-uC.x)/(uC.y-uC.x));
        vec3 S=vec3(0.);float at=1.,co=1.,ec=1.;
        for(int k=0;k<3;k++){float ph=mix(hg(c,.78*ec),hg(c,-.22*ec),.32)+(k==0?.12*hg(c,.96):0.);S+=co*ph*exp(-od*at);at*=.36;co*=.62;ec*=.5;}
        float pw=mix(1.,1.-exp(-(de*170.+od*.9)),.55*sat(.6-c*.4));
        vec3 amb=mix(gnd*.9+all*.35,up*.95+all*.25,smoothstep(0.,.75,hf))*mix(.45,1.,hf)*exp(-de*4.);
        vec3 Li=sun*S*pw*2.7+amb*1.05;
        float st=exp(-de*ds);L+=Tr*Li*(1.-st);wd+=Tr*(1.-st)*t;ws+=Tr*(1.-st);Tr*=st;}
      }else empty++;
      t+=ds;
    }
    float fade=1.-smoothstep(85000.,FAR,ws>0.?wd/ws:0.);L*=fade;Tr=mix(1.,Tr,fade);
  }
  float dist=ws>0.?wd/ws:min(t0>0.&&t1>t0?t0:60000.,60000.);
  // cirrus sheet at 10.4 km
  if(uCi>0.){vec2 s=shell(d.y,10400.);float t=h<10400.?s.y:s.x;if(t>0.&&t<tS&&t<420000.&&(h>10400.||d.y>-.02)){vec2 x=(d.xz*t+uCW);vec2 r=vec2(x.x*.94+x.y*.34,-x.x*.34+x.y*.94);
    vec2 wv=textureLod(tW,r/vec2(${PER}.0*.5),0.).rg-.5;vec2 fr=r+wv*vec2(3800.,1500.);
    float big=textureLod(tW,r/vec2(${PER}.0*2.,${PER}.0*1.)+.3,0.).r,f1=textureLod(tN,vec3(fr/vec2(52000.,6400.),.31),0.).r,f2=textureLod(tN,vec3(fr/vec2(21000.,1900.),.63),0.).r,f3=textureLod(tN,vec3(fr/vec2(7800.,1100.),.12),0.).r;
    float ci=smoothstep(.38,.78,big)*(smoothstep(.3,.95,f1)*.65+smoothstep(.35,1.,f2)*.45*f1+f3*.16*f2)*uCi;ci*=exp(-t/160000.)*smoothstep(0.,2500.,t);float tau=ci*.55/max(abs(d.y),.12);float al=1.-exp(-tau);float c=dot(d,uSun);
    vec3 Ls=sunT(RG+10.4,uSun.y)*SUNE*(hg(c,.72)*.55+.055)+texture(tIrr,vec2(.75,.5)).rgb*.7;
    if(h<10400.){L+=Tr*Ls*al;}else L=L*(1.-al)+Ls*al;if(ws<=0.)dist=min(t,60000.);Tr*=1.-al;}}
  o=vec4(L,Tr);oD=vec4(dist*.001,0.,0.,1.);
}`, this.um);
    // temporal resolve
    this.ur = {tCur:{value:null},tCurD:{value:null},tHis:{value:null},uIV:this.um.uIV,uPV:{value:new T.Matrix4()},uMv:{value:new T.Vector3()},uPx:{value:new T.Vector2()},uK:{value:.1}};
    this.pR = new Pass(`precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D tCur,tCurD,tHis;uniform mat4 uIV,uPV;uniform vec3 uMv;uniform vec2 uPx;uniform float uK;
void main(){vec4 c=texture(tCur,vUv);float d=texture(tCurD,vUv).r;vec4 m1=vec4(0.),m2=vec4(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 q=vec2(x,y)*uPx*1.5;vec4 s=texture(tCur,vUv+q);m1+=s;m2+=s*s;d=min(d,texture(tCurD,vUv+q).r);}
m1/=9.;vec4 sg=sqrt(max(m2/9.-m1*m1,0.));vec4 q=uIV*vec4(vUv*2.-1.,1.,1.);vec3 p=normalize(q.xyz/q.w)*d*1000.+uMv;vec4 r=uPV*vec4(p,1.);vec2 uv=r.xy/r.w*.5+.5;
if(r.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){o=mix(c,m1,.6);return;}vec4 h=texture(tHis,uv);vec4 k=sg*1.6+vec4(vec3(.012),.012);h=clamp(h,m1-k,m1+k);o=mix(h,c,uK);}`, this.ur);
  }
  // spreads noise generation over several calls; returns progress 0..1
  build(n) { const r=this.r; if (this.slice===0) { this.pW.run(r,this.tw); }
    for (let i=0;i<n&&this.slice<this.N;i++,this.slice++) { this.uz.uZ.value=(this.slice+.5)/this.N; this.pN.run(r,this.t3,this.slice); }
    if (this.slice===this.N) { const gl=r.getContext(), t=r.properties.get(this.t3.texture).__webglTexture; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_3D,t); gl.generateMipmap(gl.TEXTURE_3D); this.slice++; }
    return Math.min(1,this.slice/this.N); }
  size(w,h) { this.w=w; this.h=h; for (const k of ['cur','a0','a1']) this[k]?.dispose();
    this.cur = rt(w,h,{count:2}); this.a0 = rt(w,h); this.a1 = rt(w,h); this.um.uRes.value.set(w,h); this.ur.uPx.value.set(1/w,1/h); this.fresh = true; }
  shadow() { const s=52000; this.uShO.value.set(0,0,s,0); this.pSh.run(this.r,this.sh); this.shPos = this.camW.clone(); }
  update(cam, camW, depth, near, far, iv) {
    this.camW = camW; const m=v=>((v%PER)+PER)%PER; this.u.uCO.value.set(m(camW.x),camW.y,m(camW.z));this.u.uCW.value.set(camW.x,camW.z);
    this.um.uIV.value.copy(iv); this.um.tDepth.value=depth; this.um.uNF.value.set(near,far); this.um.uF.value=this.frame%1024;
    if (this.frame%(this.slow||6)===0||!this.shPos) this.shadow();
    this.uShO.value.set(this.shPos.x-camW.x, this.shPos.z-camW.z, 52000, 0);
    this.sound();
    this.pC.run(this.r,this.cur);
    const vp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    this.ur.tCur.value=this.cur.textures[0]; this.ur.tCurD.value=this.cur.textures[1]; this.ur.tHis.value=this.a0.texture;
    if (this.pvp) { this.ur.uPV.value.copy(this.pvp); this.ur.uMv.value.subVectors(camW,this.pw); } else this.ur.uPV.value.copy(vp);
    this.ur.uK.value = this.fresh?1:Math.max(.09,this.rush||0); this.fresh=false; this.pR.run(this.r,this.a1); [this.a0,this.a1]=[this.a1,this.a0];
    this.pvp=vp; this.pw=camW.clone(); this.frame++;
    return this.a0.texture; }
  // the probe comes back a few frames later through a buffer of its own; nothing here waits for the graphics chip
  sound() { const g=this.r.getContext(),w=this.wt;
    if (w) { const q=g.clientWaitSync(w.s,0,0); if (q===g.TIMEOUT_EXPIRED&&w.n++<240) return; g.deleteSync(w.s); this.wt=null; const pb=w.b;
      if (q===g.ALREADY_SIGNALED||q===g.CONDITION_SATISFIED) { const b=new Float32Array(8); g.bindBuffer(g.PIXEL_PACK_BUFFER,pb); g.getBufferSubData(g.PIXEL_PACK_BUFFER,0,b); g.bindBuffer(g.PIXEL_PACK_BUFFER,null); if (b.every(Number.isFinite)) this.probe=b; } g.deleteBuffer(pb); }
    if (this.frame%4) return;
    this.pPr.run(this.r,this.pr); this.r.setRenderTarget(this.pr);
    const b=g.createBuffer(); g.bindBuffer(g.PIXEL_PACK_BUFFER,b); g.bufferData(g.PIXEL_PACK_BUFFER,32,g.STREAM_READ);
    g.readPixels(0,0,2,1,g.RGBA,g.FLOAT,0); g.bindBuffer(g.PIXEL_PACK_BUFFER,null);
    const s=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0); if (s) this.wt={s,b,n:0}; else g.deleteBuffer(b); g.flush(); }
}
