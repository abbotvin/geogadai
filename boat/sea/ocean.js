// The water: a displaced clipmap round the camera, sky with clouds in it as mirror, wake simulation, foam, shore.
import * as T from '../three.module.min.js';
import {ATMO, Pass, rt} from '../js/atmo.js';
import {CLOUD} from '../js/clouds.js';
import {LIT} from '../js/ground.js';
import {CASC, Sea} from './fft.js';
export const SW = 12288; // side of the shore map in metres
export const SL = -1.3, EDGE = 9.; // sea level under the ground plate; the plate ends where the shore map says EDGE metres
const ENVU = /* glsl */`vec2 envUV(vec3 d){return vec2(atan(d.z,d.x)*.15915494,sqrt(clamp(asin(clamp(d.y,0.,1.))*.63661977,0.,1.))*(127./128.)+.5/128.);}\n`;
export const ENV = ENVU + `uniform sampler2D tEnv;vec3 envL(vec3 d,float s){return textureLod(tEnv,envUV(d),max(0.,log2(s*110.+.6))).rgb;}\n`;
const VTX = /* glsl */`
uniform vec4 uG;uniform vec2 uCM[3];uniform vec3 uLs;uniform float uSL,uTN;uniform sampler2D tD0,tD1,tD2,tWk,tSea;uniform vec4 uWk;uniform vec2 uCam;uniform float uAm;
float shore(vec2 w){vec2 u=w/${SW}.+.5;if(any(lessThan(u,vec2(.001)))||any(greaterThan(u,vec2(.999))))return 1600.;vec2 q=texture(tSea,u).rg;float s=(q.x*256.+q.y)/257.;return s*s*1600.;}
float calm(float sd){return mix(.16,1.,smoothstep(0.,420.,sd))*uAm;}
`;
export class Ocean {
  constructor(R, o) { this.R = R; const r = this.r = R.r, A = R.atmo.u, lite = !!o.lite; this.sea = new Sea(r, lite ? 128 : 256); this.N = lite ? 96 : 128; this.city = o.city; this.scene = new T.Scene(); this.dscene = new T.Group(); this.off0 = new T.Vector3(); this.off1 = new T.Vector3();
    this.env = rt(512, 128, {wrapS:T.RepeatWrapping, minFilter:T.LinearMipmapLinearFilter, generateMipmaps:false}); this.envT = rt(512, 128, {wrapS:T.RepeatWrapping}); this.env.texture.generateMipmaps = true; this.eStrip = 0; this.eFresh = 0;
    // sky with clouds, a strip at a time
    const C = R.clouds; this.pEnv = new Pass(ATMO + CLOUD + /* glsl */`in vec2 vUv;out vec4 o;
float hg(float c,float g){return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5));}
float shd(vec3 p){float od=0.,t=0.,s=60.;for(int i=0;i<4;i++){vec3 q=p+uSun*(t+s*.5);float h=hOf(q);if(h>uC.y)break;od+=dens(q,h,false,1.)*s;t+=s;s*=2.2;}return od;}
void main(){float az=vUv.x*6.2831853,v=(vUv.y-.5/128.)*128./127.,el=max(v*v*1.5707963,.0004);vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));vec3 c=skyL(d);float m=dot(d,uSun);vec3 Ts=sunT(RG+.002,d.y);float r=acos(clamp(m,-1.,1.));c+=Ts*SUNE*(uNt>.5?.0:1.)*(.35*exp(-r*70.)+.06*exp(-r*14.));
  float h0=uCO.y,t0=(uC.x-h0)/max(d.y,.012),t1=min((uC.y-h0)/max(d.y,.012),t0+26000.);vec3 L=vec3(0.);float Tr=1.;if(t0<90000.){vec3 sun=sunT(RG+uC.y*.0007,uSun.y)*SUNE,up=texture(tIrr,vec2(.25,.5)).rgb/PI,all=texture(tIrr,vec2(.75,.5)).rgb,gnd=(sun*max(uSun.y,0.)*.5+up*PI)*vec3(.03,.05,.06)/PI;
    const int N=22;float ds=(t1-t0)/float(N);for(int i=0;i<N;i++){float t=t0+ds*(float(i)+.5);vec3 p=d*t;float hh=hOf(p);float de=dens(p,hh,true,1.6);if(de>.0003){float od=shd(p),hf=sat((hh-uC.x)/(uC.y-uC.x));vec3 S=vec3(0.);float at=1.,co=1.,ec=1.;for(int k=0;k<3;k++){S+=co*mix(hg(m,.78*ec),hg(m,-.22*ec),.32)*exp(-od*at);at*=.36;co*=.62;ec*=.5;}vec3 Li=sun*S*2.4+mix(gnd*.9+all*.35,up*.95+all*.25,smoothstep(0.,.75,hf))*mix(.45,1.,hf);float st=exp(-de*ds);L+=Tr*Li*(1.-st);Tr*=st;if(Tr<.02)break;}}
    float km=t0*.001,a=exp(-km*.035);L=mix(c*(1.-Tr),L,a);}
  o=vec4(c*Tr+L,1.);}`, {...A, ...C.u});
    // foam pattern: strands round bubbles in three sizes
    this.fo = rt(512, 512, {type:T.UnsignedByteType, wrapS:T.RepeatWrapping, wrapT:T.RepeatWrapping, minFilter:T.LinearMipmapLinearFilter}); this.fo.texture.generateMipmaps = true; this.fo.texture.anisotropy = 8;
    new Pass(`precision highp float;in vec2 vUv;out vec4 o;vec2 h2(vec2 p,float n){p=mod(p,n);return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
      vec2 wo(vec2 u,float n){u*=n;vec2 i=floor(u),f=fract(u);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y),c=h2(i+g,n),d=g+c-f;float l=length(d);if(l<a){b=a;a=l;}else b=min(b,l);}return vec2(a,b);}
      float vn(vec2 u,float n){u*=n;vec2 i=floor(u),f=fract(u);f=f*f*(3.-2.*f);return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+1.,n).x,f.x),f.y);}
      float fb(vec2 u,float n){return vn(u,n)*.5+vn(u,n*2.)*.27+vn(u,n*4.)*.14+vn(u,n*8.)*.09;}
      void main(){vec2 w=vec2(fb(vUv,6.),fb(vUv+.37,6.))-.5;vec2 u=vUv+w*.09;vec2 a=wo(u,9.),b=wo(u+.3,23.),c=wo(vUv+w*.03,61.);float n=fb(vUv+.7,5.);
        float lace=max(smoothstep(.20,.0,a.y-a.x)*.95,smoothstep(.24,.0,b.y-b.x)*.75);float fine=smoothstep(.3,.0,c.y-c.x)*.6+(1.-smoothstep(.1,.45,c.x))*.35;o=vec4(clamp(lace*.7+fine*.35+(n-.5)*.9+.08,0.,1.),clamp(fine+(fb(vUv,24.)-.5)*.8,0.,1.),n,fb(vUv+.13,40.));}`, {}).run(r, this.fo);
    // wake: height, speed of the surface, foam, drowned bubbles; the window follows the boat
    const wn = this.wn = lite ? 512 : 1024; this.ws = lite ? 230 : 300; this.wk = [0, 1].map(() => rt(wn, wn)); this.wo = null; for (const w of this.wk) { r.setRenderTarget(w); r.setClearColor(0, 0); r.clear(); }
    this.wu = {tW:{value:null}, uSh:{value:new T.Vector2()}, uC:{value:new T.Vector4()}, uB:{value:new T.Vector4()}, uB0:{value:new T.Vector4()}, uH:{value:new T.Vector4()}, uK:{value:new T.Vector4()}, uDt:{value:.016}, uT:{value:0}, tFo:{value:this.fo.texture}, uSpl:{value:new T.Vector4(0, 0, 1, 0)}};
    this.pW = new Pass(`precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D tW,tFo;uniform vec2 uSh;uniform vec4 uC,uB,uB0,uH,uK,uSpl;uniform float uDt,uT;
      float sq(float x){return x*x;}
      vec4 f(ivec2 p){ivec2 n=textureSize(tW,0);if(p.x<0||p.y<0||p.x>=n.x||p.y>=n.y)return vec4(0.);return texelFetch(tW,p,0);}
      // uC: world of the first cell, cell size; uB: place and heading (cos,sin) now, uB0 before; uH: half length, half width, press depth, planing 0..1; uK: foam power, thrust side, speed, 0
      void main(){ivec2 p=ivec2(gl_FragCoord.xy)+ivec2(uSh);vec4 c=f(p),l=f(p+ivec2(-1,0)),r=f(p+ivec2(1,0)),d=f(p+ivec2(0,-1)),u=f(p+ivec2(0,1)),a=f(p+ivec2(-1,-1)),b=f(p+ivec2(1,-1)),e=f(p+ivec2(-1,1)),g=f(p+ivec2(1,1));
        vec4 av=(l+r+d+u)*.2+(a+b+e+g)*.05;float lap=(av.r-c.r)/(uC.z*uC.z)*4.;c.g+=lap*11.*uDt;c.g+=(av.g-c.g)*.035;c.g*=exp(-uDt*.22);c.r+=c.g*uDt;c.r*=exp(-uDt*.10);
        c.ba=mix(c.ba,av.ba,vec2(.012,.03));
        vec2 w=uC.xy+(gl_FragCoord.xy-.5)*uC.z;float n=texture(tFo,w/7.3+uT*.13).g,n2=texture(tFo,w/19.+uT*.07).b;c.b*=exp(-uDt*(.075+.16*n2));c.b=max(0.,c.b-uDt*.012);c.a*=exp(-uDt*.055);
        // the way of the boat during this step, not only where it is now
        for(int i=0;i<3;i++){float k=(float(i)+1.)/3.;vec2 q=w-mix(uB0.xy,uB.xy,k),h=normalize(mix(uB0.zw,uB.zw,k));float x=dot(q,h),y=dot(q,vec2(-h.y,h.x)),L=uH.x,W=uH.y;if(abs(x)>L*2.5||abs(y)>L*2.)continue;
          float fr=mix(L*.95,L*.15,uH.w),wd=W*(1.-pow(clamp((x+L*.1)/(fr+L*.1),0.,1.),2.4));float in1=smoothstep(.5,-.4,(abs(y)-wd))*smoothstep(-L-.4,-L+.4,x)*step(x,fr);
          float ring=exp(-sq((abs(y)-wd-.45)/.5))*smoothstep(-L-1.,-L*.6,x)*smoothstep(fr+1.,fr-.5,x);float tg=-uH.z*in1+uH.z*.75*ring;float m=max(in1,ring);c.g+=(tg-c.r)*m*uDt*28./3.*3.;c.r=mix(c.r,tg,m*min(1.,uDt*5.));
          float wa=smoothstep(W*.95,W*.35,abs(y-uK.y*(L+x)*.3))*smoothstep(-L-1.6,-L-.2,x)*smoothstep(-L+.7,-L+.2,x);c.b=max(c.b,wa*uK.x*(.62+.5*n));c.a=max(c.a,wa*uK.x);
          float ch=exp(-sq((abs(y)-wd-.35-.10*max(0.,fr-x))/(.28+.09*max(0.,fr-x))))*smoothstep(-L-.8,-L,x)*smoothstep(fr,fr-1.,x);c.b=max(c.b,ch*uK.x*(.35+.75*n)*.95);c.a=max(c.a,ch*uK.x*.5);}
        if(uSpl.w>0.){vec2 q=w-uSpl.xy;float g2=exp(-dot(q,q)/(uSpl.z*uSpl.z));c.b=max(c.b,g2*uSpl.w*(.5+.7*n));c.a=max(c.a,g2*uSpl.w*.8);c.g-=g2*uSpl.w*uDt*20.;}
        vec2 ed=smoothstep(vec2(0.),vec2(.05),vUv)*smoothstep(vec2(1.),vec2(.95),vUv);c.rg*=mix(.96,1.,ed.x*ed.y);c.r=clamp(c.r,-1.5,1.5);c.g=clamp(c.g,-6.,6.);o=c;}`, this.wu);
    // half-size copy of the coast for reflections: colour and distance
    this.cu = {tC:{value:null}, tD:{value:null}, uNF:R.cu.uNF}; this.pCp = new Pass(`precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D tC,tD;uniform vec2 uNF;void main(){float z=texture(tD,vUv).r;o=vec4(min(texture(tC,vUv).rgb,vec3(60.)),z>=1.?0.:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)));}`, this.cu);
    const V2 = () => new T.Vector2(); const U = this.u = {...o.city.U, uG:{value:new T.Vector4()}, uCM:{value:[V2(), V2(), V2()]}, uLs:{value:new T.Vector3(...CASC.map(c => c.L))}, uSL:{value:0}, uTN:{value:this.sea.N}, tD0:{value:null}, tD1:{value:null}, tD2:{value:null}, tS0:{value:null}, tS1:{value:null}, tS2:{value:null}, tWk:{value:null}, tSea:{value:o.city.sea}, uWk:{value:new T.Vector4(0, 0, this.ws, 0)}, uCam:{value:V2()}, uAm:{value:1}, uN:{value:this.N}, tEnv:{value:this.env.texture}, tFo:{value:this.fo.texture}, tRC:{value:null}, uVP:{value:new T.Matrix4()}, uDeep:{value:new T.Vector3(.0018, .0165, .0245)}, uTm:{value:0}, uBt:{value:new T.Vector4(0, 0, 1, 0)}, uBh:{value:new T.Vector4(3, 1, 0, 0)}, uHc:{value:new T.Vector3(.5,.5,.5)}, tNz:{value:o.city.tD}, uRn:{value:0}, uDbg:{value:0}, uOff:{value:new T.Vector3()}, uLa:{value:new T.Vector4()}, uLd:{value:new T.Vector3(1, 0, 0)}};
    U.tSea.value.minFilter = U.tSea.value.magFilter = T.LinearFilter; U.tSea.value.wrapS = U.tSea.value.wrapT = T.ClampToEdgeWrapping; U.tSea.value.generateMipmaps = false; U.tSea.value.needsUpdate = true;
    const vs = VTX + `uniform float uN;uniform vec3 uOff;out vec3 vP;out vec2 vR;out float vH;void main(){vec2 r=uG.yz+position.xz*uG.x;vec2 e=abs(r)/(uG.x*uN*.5);float m=smoothstep(.62,.9,max(e.x,e.y));if(uG.w<.5||true){vec2 od=fract(position.xz*.5)*2.;r-=od*uG.x*m;}
      vR=r;vec2 w=uCam+r;float am=calm(shore(w)),ld=log2(uG.x*uTN)+m;vec3 D=(textureLod(tD0,(uCM[0]+r)/uLs.x,max(0.,ld-log2(uLs.x))).xyz*1.+textureLod(tD1,(uCM[1]+r)/uLs.y,max(0.,ld-log2(uLs.y))).xyz)*am+textureLod(tD2,(uCM[2]+r)/uLs.z,max(0.,ld-log2(uLs.z))).xyz*mix(.5,1.,am);
      if(uG.x<3.){vec2 k=(r-uWk.xy)/uWk.z+.5;if(k.x>0.&&k.y>0.&&k.x<1.&&k.y<1.)D.y+=texture(tWk,k).r;}
      vH=D.y;vP=vec3(r.x+D.x,uSL+D.y-dot(r,r)/(2.*6371000.),r.y+D.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP+uOff,1.);}`;
    this.mat = new T.ShaderMaterial({glslVersion:T.GLSL3, side:T.DoubleSide, uniforms:U, vertexShader:vs, fragmentShader:LIT + ENV + VTX.replace('uniform vec4 uG;', '') + /* glsl */`in vec3 vP;in vec2 vR;in float vH;out vec4 o;uniform sampler2D tS0,tS1,tS2,tFo,tRC,tNz;uniform mat4 uVP;uniform vec3 uDeep;uniform float uTm,uRn,uDbg;uniform vec4 uLa;uniform vec3 uLd;uniform vec4 uBt,uBh;uniform vec3 uHc;
float Ph(float x){return .5+.5*tanh(x*.82+x*x*x*.045);}float ph(float x){return .39894*exp(-.5*x*x);}
float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec4 coast(vec3 p,vec3 R){vec4 q=uVP*vec4(p+R*9000.,1.);if(q.w<=0.)return vec4(0.);vec2 u=q.xy/q.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);vec4 a=texture(tRC,u);if(a.a<=0.)return vec4(0.);q=uVP*vec4(p+R*a.a,1.);vec2 v=q.xy/q.w*.5+.5;vec4 b=texture(tRC,v);if(b.a<=0.)b=a;if(b.a<12.)return vec4(0.);float f=smoothstep(0.,.04,u.x)*smoothstep(1.,.96,u.x)*smoothstep(1.,.9,u.y);vec4 e=aerial(u,b.a*.001);return vec4(b.rgb*apT(e.a)+e.rgb,f);}
// the boat itself seen from the water: an oval cylinder; returns hit, and its outward side
vec3 hull(vec3 p,vec3 R){vec2 f=uBt.zw,g=vec2(-f.y,f.x),S=uBh.xy*vec2(1.04,1.14),q=p.xz-uBt.xy,a=vec2(dot(q,f),dot(q,g))/S,d=vec2(dot(R.xz,f),dot(R.xz,g))/S;float A=dot(d,d),B=dot(a,d),C=dot(a,a)-1.;if(C<0.)return vec3(1.,0.,0.);if(A<1e-9||B>0.)return vec3(0.);float D=B*B-A*C;if(D<=0.)return vec3(0.);float t=(-B-sqrt(D))/A,h=p.y-uSL+R.y*t;vec2 e=(a+d*t)/S;vec2 n=normalize(f*e.x+g*e.y);return vec3(smoothstep(uBh.z,uBh.z*.8,h)*smoothstep(0.,.12,D/A),n);}
// boulders of the bank where the ground plate ends
vec3 bank(vec3 p,float y,vec2 w,float sh){vec3 q=vec3(w.x,y*1.6,w.y);float s=(w.x+w.y)*.7;vec2 a=texture(tFo,vec2(s/9.,y/6.+w.x/31.)).rb,b=texture(tNz,vec2(s/2.3,y/1.7)).rg;float g=a.x*.55+b.x*.45;vec3 c=mix(vec3(.13,.115,.095),vec3(.36,.32,.26),smoothstep(.25,.7,g));c*=mix(.32,1.,smoothstep(.1,.55,y+a.y*.3));return lit(c,normalize(vec3(-p.x,abs(p.x)+abs(p.z),-p.z)/length(p.xz)+vec3(b.x-.5,0.,b.y-.5)*1.3),p,sh,.55+.6*g);}
void main(){vec2 w=uCam+vR;float dist=length(vP);vec3 V=-vP/dist;float sd=shore(uCam+vP.xz);
  if(sd<${EDGE.toFixed(1)}){float st=(-uSL+vP.y+${(-SL).toFixed(2)}-0.)*0.;vec3 q=vP;float up=max(V.y,.0005),ln=min(${(-SL).toFixed(2)}/up,dist*.98),hit=0.;for(int i=1;i<=14;i++){vec3 z=vP+V*ln*float(i)/14.;if(shore(uCam+z.xz)>=${EDGE.toFixed(1)}){float lo=float(i-1),hi=float(i);for(int k=0;k<5;k++){float md=(lo+hi)*.5;if(shore(uCam+(vP+V*ln*md/14.).xz)>=${EDGE.toFixed(1)})hi=md;else lo=md;}hit=1.;q=vP+V*ln*hi/14.;break;}}
    o=vec4(bank(q,q.y-uSL,uCam+q.xz,cloudSh(vP)),1.);return;}
  float am=calm(sd);vec4 s0=texture(tS0,(uCM[0]+vR)/uLs.x),s1=texture(tS1,(uCM[1]+vR)/uLs.y),s2=texture(tS2,(uCM[2]+vR)/uLs.z);float a2=mix(.55,1.,am);
  // cat's paws: gusts roughen the water in patches
  vec3 gz=texture(tFo,(w+uTm*vec2(2.1,1.3))/760.).gba;float gu=.72+.6*smoothstep(.32,.68,gz.y+(texture(tFo,w/2900.).b-.5)*.8);
  vec2 s=(s0.xy+s1.xy)*am+s2.xy*a2*gu;vec2 va=max(vec2(0.),(s0.zw-s0.xy*s0.xy+s1.zw-s1.xy*s1.xy)*am*am+(s2.zw-s2.xy*s2.xy)*a2*a2*gu*gu)+.00012;
  float fm=(texture(tD0,(uCM[0]+vR)/uLs.x).a*1.1+texture(tD1,(uCM[1]+vR)/uLs.y).a*.75)*am*am+texture(tD2,(uCM[2]+vR)/uLs.z).a*.15*am,bub=0.,wkh=0.;
  vec2 k=(vR-uWk.xy)/uWk.z+.5;if(k.x>.0&&k.y>.0&&k.x<1.&&k.y<1.){vec4 c=texture(tWk,k);float e=1./float(textureSize(tWk,0).x);vec2 g=vec2(texture(tWk,k+vec2(e,0.)).r-texture(tWk,k-vec2(e,0.)).r,texture(tWk,k+vec2(0.,e)).r-texture(tWk,k-vec2(0.,e)).r)/(2.*e*uWk.z);float ed=smoothstep(0.,.05,min(min(k.x,1.-k.x),min(k.y,1.-k.y)));g=clamp(g*ed,-1.2,1.2);s+=g;wkh=c.r*ed;fm=max(fm,c.b*ed*1.25+smoothstep(.35,.8,length(g))*.35);bub=c.a*ed;va+=c.b*.012;s*=1.-.35*bub;}
  if(uRn>0.){for(int i=0;i<2;i++){vec2 q=w*(i==0?5.:8.3),c=floor(q),f=fract(q)-.5;float h=h1(c+float(i)*7.),t=fract(uTm*1.9+h);vec2 d=f-(vec2(h1(c+3.1),h1(c+5.7))-.5)*.4;float l=length(d);s+=d/(l+.02)*sin((l-t*.5)*38.)*smoothstep(.09,.0,abs(l-t*.42))*(1.-t)*.5*uRn*exp(-dist/22.);}va+=.004*uRn;}
  // breakers of the shore
  float br=0.;{float q=sd-${EDGE.toFixed(1)},nz=texture(tFo,w/210.).b,ph=q/19.+uTm*.11+nz*2.2,cr=fract(ph);br=smoothstep(.72,.97,cr)*smoothstep(1.,.98,cr)*smoothstep(46.,14.,q)*smoothstep(.35,.62,texture(tFo,w/96.+floor(ph)*.31).b);{float bz=smoothstep(.35,.65,texture(tSea,w/${SW}.+.5).b);br*=bz;q+=(1.-bz)*3.6;}fm=max(fm,br*.9*uAm+smoothstep(4.5,.5,q+nz*2.)*.7);}
  vec2 vh=V.xz/max(length(V.xz),1e-4);float sg=sqrt(dot(va,vh*vh)+1e-6),sv=max(length(V.xz),.02);
  // mean slope of the facets that can be seen from here
  float cz=V.y-dot(s,-V.xz)*-1.*-1.;cz=V.y+dot(-s,V.xz);float mu=clamp(cz/(sg*sv),-3.,9.),P=Ph(mu),pa=max(mu*P+ph(mu),1e-3);vec2 sm=s-vh*sg*min(P/pa,3.5);
  vec3 n=normalize(vec3(-s.x,1.,-s.y)),nm=normalize(vec3(-sm.x,1.,-sm.y));float cv=clamp(dot(nm,V),.0,1.);float F=.02+.98*pow(1.-cv,5.);F*=mix(1.,.92,smoothstep(0.,.3,sg));
  vec3 R=reflect(-V,nm);R.y=abs(R.y)+.004;R=normalize(R);vec3 sky=envL(R,sg*1.3);
  // the coast in the mirror: a few facets each side of the mean
  {vec4 cs=vec4(0.);float W=0.;float j=h1(gl_FragCoord.xy+fract(uTm)*61.)-.5;for(int i=0;i<4;i++){float t=(float(i)-1.5+j)*.8;vec2 st=sm+vh*sg*t;vec3 nn=normalize(vec3(-st.x,1.,-st.y)),r=reflect(-V,nn);if(r.y<.0015)r.y=.0015+abs(r.y)*.3;float wt=exp(-t*t*.5);cs+=vec4(1.)*coast(vP,normalize(r))*vec4(vec3(1.),1.)*wt*vec4(1.);W+=wt;}cs/=W;sky=mix(sky,cs.rgb/max(cs.a,.001),cs.a);}
  float csh=cloudSh(vP),near=0.,hs=0.;vec2 bq=vP.xz-uBt.xy;if(uBh.z>0.&&dot(bq,bq)<uBh.x*uBh.x*25.){near=1.;hs=hull(vP,uSun).x;csh*=1.-hs*.9;}vec3 sun=sunT(RG+.002,uSun.y)*SUNE*csh,skyE=texture(tIrr,vec2(.25,.5)).rgb;vec3 E=sun*max(uSun.y,0.)*(1.-.02-.6*pow(1.-max(uSun.y,0.),5.))+skyE*.93;
  if(near>.5){vec3 hh=vec3(0.);for(int i=0;i<3;i++){vec2 st=sm+vh*sg*(float(i)-1.)*1.1;vec3 r=reflect(-V,normalize(vec3(-st.x,1.,-st.y)));r.y=max(r.y,.004);hh+=hull(vP,r)*vec3(1.,1.,1.);}hh/=3.;vec2 hn=hh.yz/max(length(hh.yz),.01);vec3 hc=uHc/PI*(sunT(RG+.002,uSun.y)*SUNE*cloudSh(vP)*max(dot(normalize(vec3(hn.x,.15,hn.y)),uSun),0.)+skyE*.62);sky=mix(sky,hc,hh.x);}
  // glitter
  vec3 H=normalize(V+uSun);vec2 zh=-H.xz/H.y-s;vec2 vg=va+vec2(.00035);float pz=exp(-.5*dot(zh*zh,1./vg))/(6.2831853*sqrt(vg.x*vg.y)),h2=H.y*H.y;float Fh=.02+.98*pow(1.-max(dot(V,H),0.),5.);float ar=max(sv*sg*pa,.012);vec3 gl=sun*Fh*pz/(4.*ar*h2*h2);gl=min(gl,vec3(900.))*smoothstep(-.01,.02,uSun.y);
  // light coming back out of the water
  float dp=.35+min(sd*.045,16.)+smoothstep(300.,1500.,sd)*14.;float path=dp*(1.+1./max(sqrt(1.-pow(length(V.xz)*.75,2.)),.6));vec3 T=exp(-vec3(.36,.062,.047)*path);float cst=0.;if(dp<7.&&dist<90.){vec2 b=w+vh*dp*.7;float c1=texture(tFo,b/5.1+uTm*.021).r,c2=texture(tFo,b/4.3-uTm*.017).r;cst=pow(min(c1,c2)*1.9,3.)*exp(-dp*.35)*csh;}
  vec3 sand=vec3(.36,.31,.225)*(.8+.4*texture(tNz,w/37.).r)*(1.+cst*1.6);vec3 up=mix(uDeep*(1.+.35*(gz.x-.5)),sand,T*.85);up=mix(up,vec3(.02,.115,.13),.35*smoothstep(900.,60.,sd)*(1.-T.g));
  up=mix(up,vec3(.12,.36,.38),clamp(bub*.75+fm*.10,0.,.85));float fl=max(dot(n,uSun),0.)/max(uSun.y,.12);fl=mix(1.,fl,.75);fl*=mix(1.,.55+.45*nm.y*nm.y+.9*(dot(s,vh)),.8);vec3 Lw=(sun*max(uSun.y,0.)*.9*max(fl,.15)+skyE*.93)*up/PI*.54;
  if(near>.5){vec2 f=uBt.zw,e=vec2(dot(bq,f),dot(bq,vec2(-f.y,f.x)))/uBh.xy;Lw*=mix(.38,1.,smoothstep(.95,1.7,length(e)));}
  float cr=max(0.,vH-.02)*.9/(.25+uAm*.6);float bk=pow(max(dot(-vh,normalize(uSun.xz+1e-5)),0.),3.)*(1.-abs(uSun.y)*.6);Lw+=sun*vec3(.008,.085,.075)*bk*(cr*.6+clamp(-dot(s,-vh),0.,.6)*.45)*.55;
  vec3 col=Lw*(1.-F)+sky*F+gl;
  if(uLa.w>0.){vec3 d=uLa.xyz-vP;float l=length(d);d/=l;float c=smoothstep(.86,.97,-dot(d,uLd))*uLa.w/(l*l+4.);vec3 hh=normalize(V+d);vec2 zz=-hh.xz/hh.y-s;col+=vec3(1.,.95,.85)*c*(.03+up*.3+.4*exp(-.5*dot(zz*zz,1./(vg+.002)))/(6.28*sqrt((vg.x+.002)*(vg.y+.002)))*.02+fm*.5);}
  // foam: thins out into strands
  if(fm>.02){vec2 fu=w+s*.25;float d1=exp(-dist/90.);float t1=texture(tFo,fu/3.1+gz.xy*.05).r,t2=texture(tFo,fu/11.7).r,t3=texture(tFo,fu/.83).g;float tx=mix(t2,t1*.62+t2*.38,d1);tx=mix(tx,tx*.75+t3*.25,exp(-dist/14.));float f=clamp(fm,0.,1.2),fa=smoothstep(1.-f,1.42-f*.62,tx+.16)*min(1.,f*2.2);fa=clamp(fa+max(0.,f-.82)*1.7,0.,1.);fa=mix(fa,clamp(f*.75,0.,1.),smoothstep(250.,1500.,dist));
    vec3 nf=normalize(n+vec3(t1-.5,0.,t3-.5)*.8*d1);vec3 fc=vec3(.80,.84,.85)*(.72+.38*t3)/PI*(sun*(max(dot(nf,uSun),0.)*.7+.3*max(uSun.y,0.))+skyE*(.6+.4*nf.y));col=mix(col,fc,fa*.95);}
  if(uDbg>.5){col=vec3(s*2.+.5,sg*3.);if(uDbg>1.5)col=vec3(fm,bub,wkh+.5);col*=2.;}
  o=vec4(max(col,0.),1.);}`});
    this.dm = new T.ShaderMaterial({glslVersion:T.GLSL3, side:T.DoubleSide, uniforms:U, transparent:false, blending:T.CustomBlending, blendSrc:T.ZeroFactor, blendDst:T.OneFactor, blendSrcAlpha:T.ZeroFactor, blendDstAlpha:T.OneFactor, vertexShader:vs, fragmentShader:`precision highp float;in vec3 vP;uniform vec4 uBt,uBh;out vec4 o;void main(){vec2 q=vP.xz-uBt.xy;float x=dot(q,uBt.zw),y=dot(q,vec2(-uBt.w,uBt.z)),L=uBh.x;float hw=uBh.y*.5*(1.-pow(clamp((x+L*.6)/(L*.9),0.,1.),2.));if(x>-L*.94&&x<L*.3&&abs(y)<hw)discard;o=vec4(1.);}`});
    // the grids
    const N = this.N, mk = hole => { const p = [], ix = [], n = N / 2, g = new T.BufferGeometry(); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) p.push(i, 0, j); const q = n / 2 - 2; for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { if (hole && i >= -q && i < q && j >= -q && j < q) continue; const a = (j + n) * (N + 1) + i + n; if (i + j & 1) ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); else ix.push(a, a + N + 1, a + N + 2, a, a + N + 2, a + 1); } g.setAttribute('position', new T.Int16BufferAttribute(p, 3)); g.setIndex(ix); return g; };
    const g0 = mk(false), g1 = mk(true); this.lv = []; const n = lite ? 12 : 11; for (let l = 0; l < n; l++) for (const [sc, mt] of [[this.scene, this.mat], [this.dscene, this.dm]]) { if (sc === this.dscene && l > 4) continue; const m = new T.Mesh(l ? g1 : g0, mt), c = (lite ? .28 : .22) * 2 ** l; m.frustumCulled = false; m.c = c; m.renderOrder = sc === this.dscene ? -50 + l : l; const of = sc === this.dscene ? this.off1 : this.off0; m.onBeforeRender = () => { const s = c * 2, W = this.W; U.uG.value.set(c, Math.round(W.x / s) * s - W.x, Math.round(W.z / s) * s - W.z, l); U.uOff.value = of; mt.uniformsNeedUpdate = true; }; sc.add(m); }
    // shore map in numbers for the physics
    const c = document.createElement('canvas'); c.width = c.height = 2048; const gx = c.getContext('2d', {willReadFrequently:true}); gx.drawImage(o.city.sea.image, 0, 0); const d = gx.getImageData(0, 0, 2048, 2048).data; this.sm = new Uint16Array(2048 * 2048); for (let i = 0; i < this.sm.length; i++) this.sm[i] = d[i * 4] << 8 | d[i * 4 + 1]; this.town = o.city; c.width = 0; }
  shore(x, z) { const u = (x / SW + .5) * 2048 - .5, v = (z / SW + .5) * 2048 - .5, i = Math.floor(u), j = Math.floor(v); if (i < 1 || j < 1 || i > 2045 || j > 2045) return 1600; const f = u - i, g = v - j, k = j * 2048 + i, m = this.sm, s = ((m[k] * (1 - f) + m[k + 1] * f) * (1 - g) + (m[k + 2048] * (1 - f) + m[k + 2049] * f) * g) / 65535; return s * s * 1600; }
  bank(x, z) { return Math.min(this.shore(x, z), 9 + this.town.berth(x, z)); }
  calm(sd) { const t = Math.min(1, Math.max(0, sd / 420)); return (.16 + .84 * t * t * (3 - 2 * t)) * this.u.uAm.value; }
  height(x, z) { return SL + this.sea.height(x, z) * this.calm(this.shore(x, z)); }
  // b: {x,z,cx,cz (heading), L,W half sizes, press, plane, foam, turn, v}
  wake(b, dt) { const n = this.wn, c = this.ws / n, U = this.wu; dt = Math.min(dt, .045); const bx = b.x - b.cx * this.ws * .27 * Math.min(1, b.v / 8), bz = b.z - b.cz * this.ws * .27 * Math.min(1, b.v / 8); this.wc = this.wc || [bx, bz]; const k = 1 - Math.exp(-dt * .8); this.wc[0] += (bx - this.wc[0]) * k; this.wc[1] += (bz - this.wc[1]) * k; if (Math.hypot(this.wc[0] - bx, this.wc[1] - bz) > this.ws) this.wc = [bx, bz];
    const ox = Math.floor(this.wc[0] / c) - n / 2, oz = Math.floor(this.wc[1] / c) - n / 2; U.uSh.value.set(this.wo ? ox - this.wo[0] : 1e5, this.wo ? oz - this.wo[1] : 0); this.wo = [ox, oz]; U.uC.value.set(ox * c, oz * c, c, 0); const p = this.pb || b; const far = Math.hypot(p.x - b.x, p.z - b.z) > 6; U.uB0.value.set(...(far ? [b.x, b.z, b.cx, b.cz] : [p.x, p.z, p.cx, p.cz])); U.uB.value.set(b.x, b.z, b.cx, b.cz); this.pb = {...b}; U.uH.value.set(b.L, b.W, b.press, b.plane); U.uK.value.set(b.foam, b.turn, b.v, 0); U.uDt.value = dt; U.uT.value = this.sea.t % 50; U.tW.value = this.wk[0].texture; this.pW.run(this.r, this.wk[1]); this.wk.reverse(); U.uSpl.value.w = 0; }
  splash(x, z, r, k) { this.wu.uSpl.value.set(x, z, r, k); }
  sky(all) { const r = this.r, n = 8; const go = i => { const t = this.envT; t.scissorTest = true; t.scissor.set(i * 64, 0, 64, 128); this.pEnv.run(r, t); }; if (all || this.eFresh < 2) { for (let i = 0; i < n; i++) go(i); this.eStrip = 0; } else { go(this.eStrip); if (++this.eStrip < n) return false; this.eStrip = 0; } this.eFresh++;
    if (!this.pEc) { this.pEc = new Pass('precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D t;void main(){o=min(texture(t,vUv),vec4(500.));}', {t:{value:this.envT.texture}}); } this.pEc.run(r, this.env); return true; }
  // everything that depends on the camera; W camera in the world
  prep(W, cam) { this.W = W; const U = this.u; CASC.forEach((c, i) => { const m = v => ((v % c.L) + c.L) % c.L; U.uCM.value[i].set(m(W.x), m(W.z)); U['tD' + i].value = this.sea.tex(i, 0); U['tS' + i].value = this.sea.tex(i, 1); }); U.uSL.value = SL - W.y; U.uCam.value.set(W.x, W.z); U.tWk.value = this.wk[0].texture; if (this.wo) { const c = this.ws / this.wn; U.uWk.value.set((this.wo[0] + this.wn / 2) * c - W.x, (this.wo[1] + this.wn / 2) * c - W.z, this.ws, 0); } U.uTm.value = this.sea.t; U.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); }
  draw(A, cam) { const r = this.r, w = A.width >> 1, h = A.height >> 1; if (!this.rc || this.rc.width !== w || this.rc.height !== h) { this.rc?.dispose(); this.rc = rt(w, h); } this.cu.tC.value = A.texture; this.cu.tD.value = A.depthTexture; this.cu.uNF.value.set(cam.near, cam.far); this.pCp.run(r, this.rc); this.u.tRC.value = this.rc.texture; r.setRenderTarget(A); r.render(this.scene, cam); }
}
