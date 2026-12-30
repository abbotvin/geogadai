// Atmosphere: transmittance / multiple-scattering / sky-view LUTs and an aerial-perspective atlas (after Hillaire 2020).
import * as T from '../three.module.min.js';
export const ATMO = /* glsl */`
precision highp float; precision highp sampler3D;
#define PI 3.14159265
const float RG=6371.0, RT=6471.0;
uniform vec3 uSun;        // to the sun, world axes (x east, y up, z south)
uniform float uCamH;      // camera height, km
uniform float uHaze;
uniform sampler2D tTrans, tMulti, tSky, tAP, tIrr;
uniform vec4 uSunE;uniform float uNt,uTown,uOv; // light of the sun or the moon, share of it the air scatters; 1 at night
#define SUNE uSunE.rgb
const vec3 RAY=vec3(5.802e-3,13.558e-3,33.1e-3), OZO=vec3(.65e-3,1.881e-3,.085e-3);
vec2 raySphere(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(-1.);h=sqrt(h);return vec2(-b-h,-b+h);}
void medium(float h,out vec3 sR,out float sM,out vec3 ext){
  h=max(h,0.);float r=exp(-h/8.),m=exp(-h/1.25)*uHaze+.0015*exp(-abs(h-12.)/4.),o=max(0.,1.-abs(h-25.)/15.);
  sR=RAY*r;sM=3.996e-3*m;ext=sR+vec3(4.44e-3*m)+OZO*o;}
vec2 transUV(float r,float mu){float H=sqrt(RT*RT-RG*RG),rho=sqrt(max(0.,r*r-RG*RG)),D=max(0.,-r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+RT*RT)));
  float a=RT-r,b=rho+H;return vec2((D-a)/(b-a),rho/H);}
vec3 sunT(float r,float mu){return texture(tTrans,transUV(clamp(r,RG+.001,RT-.01),mu)).rgb*smoothstep(-.012,.006,mu+sqrt(max(0.,1.-RG*RG/(r*r))));}
vec3 multi(float r,float mu){return texture(tMulti,vec2(mu*.5+.5,clamp((r-RG)/(RT-RG),0.,1.))*(31./32.)+.5/32.).rgb;}
float phR(float c){return 3./(16.*PI)*(1.+c*c);}
float phM(float c){const float g=.8;return 3./(8.*PI)*(1.-g*g)*(1.+c*c)/((2.+g*g)*pow(1.+g*g-2.*g*c,1.5));}
// in-scatter along o + d*t ; o relative to the planet centre (km)
vec4 scatter(vec3 o,vec3 d,float tmax,int N,float jit,out vec3 thr){
  vec3 L=vec3(0.);thr=vec3(1.);float c=dot(d,uSun),pr=phR(c),pm=phM(c),tp=0.;
  for(int i=0;i<N;i++){float t1=(float(i)+1.)/float(N);t1=t1*t1*tmax;float dt=t1-tp,t=tp+dt*jit;tp=t1;
    vec3 p=o+d*t;float r=length(p),mu=dot(p,uSun)/r;vec3 sR,e;float sM;medium(r-RG,sR,sM,e);
    vec3 S=(sR*pr+sM*pm)*sunT(r,mu)+(sR+sM)*multi(r,mu);vec3 st=exp(-e*dt);L+=thr*(S-S*st)/max(e,1e-7);thr*=st;}
  return vec4(L*SUNE*uSunE.a,dot(thr,vec3(.3333)));}
vec2 skyUV(vec3 d){float r=RG+max(uCamH,.002),vh=sqrt(r*r-RG*RG),cb=vh/r,beta=acos(cb),zh=PI-beta,cv=d.y,a=acos(clamp(cv,-1.,1.));vec2 u;
  if(a<zh)u.y=.5*(1.-sqrt(max(0.,1.-a/zh)));else u.y=.5+.5*sqrt(clamp((a-zh)/beta,0.,1.));
  vec2 h=normalize(d.xz+1e-6),s=normalize(uSun.xz+1e-6);u.x=sqrt(clamp(.5-.5*dot(h,s),0.,1.));return vec2(u.x*(255./256.)+.5/256.,u.y*(143./144.)+.5/144.);}
vec3 skyL(vec3 d){return texture(tSky,skyUV(d)).rgb;}
const float APD=420.;
// under a closed deck of cloud the air and the sky lose their blue
vec3 dull(vec3 c){return mix(c,vec3(dot(c,vec3(.3,.45,.25)))*vec3(.97,1.,1.05),uOv);}
vec4 aerial(vec2 uv,float km){float w=sqrt(clamp(km/APD,0.,1.))*32.-.5;float k=clamp(w,0.,31.),i=min(floor(k),30.),f=k-i;
  vec2 q=clamp(uv,vec2(.5/32.),vec2(31.5/32.));vec4 a=texture(tAP,vec2((i+q.x)/32.,q.y)),b=texture(tAP,vec2((i+1.+q.x)/32.,q.y));vec4 r=mix(a,b,f);
  if(w<0.)r=mix(vec4(0,0,0,1),a,clamp((w+.5)*2.,0.,1.));return vec4(dull(r.rgb),r.a);}
vec3 apT(float a){return pow(vec3(max(a,1e-5)),vec3(.84,1.,1.3));}
`;
const VS = `out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
tri.boundingSphere = new T.Sphere(new T.Vector3(), 1e9);
export class Pass {                       // full-screen pass
  constructor(fs, uniforms, defs) {
    this.m = new T.ShaderMaterial({glslVersion:T.GLSL3, vertexShader:VS, fragmentShader:fs, uniforms, depthTest:false, depthWrite:false, defines:defs||{}});
    this.s = new T.Scene(); const q = new T.Mesh(tri, this.m); q.frustumCulled = false; this.s.add(q); this.c = new T.Camera(); }
  run(r, rt, layer) { r.setRenderTarget(rt||null, layer||0); r.render(this.s, this.c); }
}
export const rt = (w,h,o={}) => new T.WebGLRenderTarget(w,h,Object.assign({type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:false},o));
export class Atmosphere {
  constructor(r) {
    this.r = r; this.tT = rt(256,64); this.tM = rt(32,32); this.tS = rt(256,144); this.tA = rt(1024,32); this.tI = rt(2,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    this.u = { uSunE:{value:new T.Vector4(20,19.3,18.2,1)}, uNt:{value:0}, uTown:{value:0}, uOv:{value:0}, uSun:{value:new T.Vector3(0,1,0)}, uCamH:{value:.05}, uHaze:{value:2.8}, tTrans:{value:this.tT.texture}, tMulti:{value:this.tM.texture}, tSky:{value:this.tS.texture}, tAP:{value:this.tA.texture}, tIrr:{value:this.tI.texture} };
    const own = {uIV:{value:new T.Matrix4()}, uGroundA:{value:new T.Vector3(.075,.08,.055)}}; this.own = own;
    const U = no => { const u = {...own}; for (const k in this.u) if (!no.includes(k)) u[k] = this.u[k]; return u; };
    this.pT = new Pass(ATMO+`in vec2 vUv;out vec4 o;void main(){float H=sqrt(RT*RT-RG*RG),rho=H*vUv.y,r=sqrt(rho*rho+RG*RG),a=RT-r,b=rho+H,D=a+vUv.x*(b-a),mu=D<=0.?1.:clamp((H*H-rho*rho-D*D)/(2.*r*D),-1.,1.);
      vec3 p=vec3(0,r,0),d=vec3(sqrt(1.-mu*mu),mu,0),od=vec3(0.);for(int i=0;i<48;i++){vec3 q=p+d*D*(float(i)+.5)/48.;vec3 s,e;float m;medium(length(q)-RG,s,m,e);od+=e*D/48.;}o=vec4(exp(-od),1.);}`, U(['tTrans','tMulti','tSky','tAP','tIrr']));
    this.pM = new Pass(ATMO+`uniform vec3 uGroundA;in vec2 vUv;out vec4 o;void main(){vec2 uv=(vUv-.5/32.)*32./31.;float mu=uv.x*2.-1.,r=RG+.02+uv.y*(RT-RG-.04);vec3 P=vec3(0,r,0),s=vec3(sqrt(max(0.,1.-mu*mu)),mu,0),L2=vec3(0.),F=vec3(0.);
      for(int i=0;i<64;i++){float a=float(i)+.5,z=1.-2.*a/64.,ph=a*2.39996,q=sqrt(1.-z*z);vec3 d=vec3(cos(ph)*q,z,sin(ph)*q);vec2 g=raySphere(P,d,RG),tp=raySphere(P,d,RT);bool hit=g.x>0.;float tm=hit?g.x:tp.y,dt=tm/20.;vec3 th=vec3(1.),l=vec3(0.),f=vec3(0.);
        for(int j=0;j<20;j++){vec3 p=P+d*dt*(float(j)+.5);float rr=length(p);vec3 sR,e;float sM;medium(rr-RG,sR,sM,e);vec3 sc=sR+sM,st=exp(-e*dt);vec3 S=sc*texture(tTrans,transUV(rr,dot(p,s)/rr)).rgb/(4.*PI);l+=th*(S-S*st)/max(e,1e-7);f+=th*(sc-sc*st)/max(e,1e-7);th*=st;}
        if(hit){vec3 p=P+d*tm;l+=th*texture(tTrans,transUV(RG+.01,dot(p,s)/RG)).rgb*max(0.,dot(normalize(p),s))*uGroundA/PI;}L2+=l;F+=f;}
      L2/=64.;F/=64.;o=vec4(L2/(1.-F),1.);}`, U(['tMulti','tSky','tAP','tIrr']));
    this.pS = new Pass(ATMO+`uniform vec3 uGroundA;in vec2 vUv;out vec4 o;void main(){vec2 u=(vUv-vec2(.5/256.,.5/144.))*vec2(256./255.,144./143.);float r=RG+max(uCamH,.002),vh=sqrt(r*r-RG*RG),beta=acos(vh/r),zh=PI-beta,a;
      if(u.y<.5){float c=1.-2.*u.y;a=zh*(1.-c*c);}else{float c=u.y*2.-1.;a=zh+beta*c*c;}float ca=1.-2.*u.x*u.x,sa=sqrt(max(0.,1.-ca*ca));vec2 s=normalize(uSun.xz+1e-6),q=vec2(-s.y,s.x);vec2 h=s*ca+q*sa;vec3 d=vec3(h.x*sin(a),cos(a),h.y*sin(a)),P=vec3(0,r,0),th;
      vec2 g=raySphere(P,d,RG-.02),tp=raySphere(P,d,RT);float tm=g.x>0.?g.x:tp.y;vec4 L=scatter(P,d,tm,36,.35,th);
      if(g.x>0.){vec3 p=P+d*tm;L.rgb+=th*SUNE*uGroundA/PI*sunT(RG+.01,dot(p,uSun)/RG)*max(0.,dot(normalize(p),uSun));}o=vec4(dull(L.rgb),1.);}`, U(['tSky','tAP','tIrr']));
    this.pA = new Pass(ATMO+`uniform mat4 uIV;in vec2 vUv;out vec4 o;void main(){float x=vUv.x*32.,i=floor(x);vec2 uv=vec2(fract(x),vUv.y);vec4 q=uIV*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w),th;float w=(i+.5)/32.,t=w*w*APD;
      vec3 P=vec3(0,RG+max(uCamH,.002),0);vec2 tp=raySphere(P,d,RT);t=min(t,max(tp.y,.01));o=scatter(P,d,t,int(5.+i*.6),.5,th);}`, U(['tAP','tIrr','tSky']));
    // x=0 : sky irradiance on an up-facing plane, x=1 : average of the whole sphere
    this.pI = new Pass(ATMO+`in vec2 vUv;out vec4 o;void main(){vec3 s=vec3(0.);float W=0.;for(int i=0;i<64;i++){float a=float(i)+.5,z=vUv.x<.5?a/64.:1.-2.*a/64.,q=sqrt(1.-z*z),ph=a*2.39996;vec3 d=vec3(cos(ph)*q,z,sin(ph)*q);float w=vUv.x<.5?z:1.;s+=skyL(d)*w;W+=w;}o=vec4(s/W*(vUv.x<.5?PI:1.),1.);}`, U(['tIrr','tAP']));
    this.dirty = true;
  }
  update(iv) { const r = this.r; this.own.uIV.value.copy(iv);
    if (this.dirty) { this.pT.run(r,this.tT); this.pM.run(r,this.tM); this.dirty = false; }
    const n=this.n=(this.n??-1)+1; if (n<8||n%3===0) this.pS.run(r,this.tS); if (n<8||n%6===1) this.pI.run(r,this.tI); this.pA.run(r,this.tA); }
  // CPU sun transmittance, for the aircraft light
  sunColor(hkm) { const s=this.u.uSun.value, hz=this.u.uHaze.value, RG=6371, RT=6471, r=RG+Math.max(hkm,.01), mu=s.y, D=-r*mu+Math.sqrt(Math.max(0,r*r*(mu*mu-1)+RT*RT)); const od=[0,0,0]; const n=60;
    if (r*Math.sqrt(1-mu*mu)<RG && mu<0) return [0,0,0];
    for (let i=0;i<n;i++){const a=(i+1)/n,b=i/n,t1=a*a*D,t0=b*b*D,t=(t0+t1)/2,x=t*Math.sqrt(1-mu*mu),y=r+t*mu,h=Math.max(0,Math.hypot(x,y)-RG),R=Math.exp(-h/8),M=Math.exp(-h/1.25)*hz,O=Math.max(0,1-Math.abs(h-25)/15);
      [[5.802e-3,.65e-3],[13.558e-3,1.881e-3],[33.1e-3,.085e-3]].forEach((c,k)=>od[k]+=(c[0]*R+4.44e-3*M+c[1]*O)*(t1-t0));}
    return od.map((v,k)=>Math.exp(-v)*this.u.uSunE.value.getComponent(k)); }
}
