// Frame pipeline: world -> clouds -> atmosphere composite -> aircraft -> bloom/exposure -> film response.
import * as T from '../three.module.min.js';
import {ATMO, Pass, rt, Atmosphere} from './atmo.js';
import {Clouds, CLOUD} from './clouds.js';
import {Ground} from './ground.js';
import {Plane} from './plane.js';
import {by} from './mem.js';
// height of the camera above the ground: right over the runway the near plane must not cut the surface open
const G0=(g,c)=>{const h=g.height?c.y-g.height(c.x,c.z):99;return h>0?h:99;};
export class Renderer {
  constructor(canvas, opt) { this.opt=opt; const r=this.r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false,stencil:false}); r.setPixelRatio(1); r.autoClear=false; r.outputColorSpace=T.LinearSRGBColorSpace; r.toneMapping=T.NoToneMapping; r.shadowMap.enabled=true; r.shadowMap.type=opt.lite?T.PCFShadowMap:T.PCFSoftShadowMap; r.info.autoReset=true;
    r.getContext().getExtension('EXT_color_buffer_float'); r.getContext().getExtension('OES_texture_float_linear');
    this.atmo=new Atmosphere(r); this.clouds=new Clouds(r,this.atmo); this.ground=new Ground(r,this.atmo,this.clouds,opt.base||''); this.plane=new Plane(r,this.atmo,this.clouds); this.ground.lite=this.plane.lite=!!opt.lite; this.ground.maxTex=opt.lite?by(22,17,13):56; r.shadowMap.autoUpdate=false;
    this.cam=new T.PerspectiveCamera(55,1,1,700000); this.camP=new T.PerspectiveCamera(55,1,.1,400); this.camW=new T.Vector3(); this.iv=new T.Matrix4();
    this.cu={...this.atmo.u,tC:{value:null},tD:{value:null},tCl:{value:null},uIV:{value:this.iv},uNF:{value:new T.Vector2()},uStar:{value:0},uClr:{value:1},tCD:{value:null},uFog:{value:new T.Vector4(0,.01,0,0)},uDrop:{value:0},uTm:{value:0}};
    this.pC=new Pass(ATMO+`in vec2 vUv;
out vec4 o;uniform sampler2D tC,tD,tCl,tCD;uniform mat4 uIV;uniform vec2 uNF;uniform float uStar,uClr,uDrop,uTm;uniform vec4 uFog;
      // mist lying on the ground: density a metre, falling off with height; the length of the ray through it has a closed form
      float mist(float dy,float t){float h0=max(0.,uCamH*1000.-uFog.z),h1=max(0.,h0+dy*t),k=uFog.y,a=exp(-h0*k),b=exp(-h1*k),q=(h0-h1)*k;return uFog.x*t*(abs(q)<.001?a:(b-a)/q);}
      // drops on the glass
      vec2 drops(vec2 u,out float m){vec2 o=vec2(0.);m=0.;for(int i=0;i<2;i++){float s=i==0?17.:34.;vec2 g=u*vec2(uNF.x*0.+1.45,1.)*s,c=floor(g),f=fract(g)-.5;vec3 h=fract(sin(vec3(dot(c,vec2(12.9,78.2)),dot(c,vec2(39.3,11.1)),dot(c,vec2(73.1,52.2)))+float(i)*7.)*43758.5);float t=fract(uTm*(.12+.2*h.z)+h.x),r=(.1+.2*h.y)*smoothstep(0.,.06,t)*smoothstep(1.,.5,t);vec2 d=f-(h.xy-.5)*.5;d.y*=.8;float l=length(d);if(l<r&&h.z>.25){o+=-d*(1.-l/r*.4)*.16*(i==0?1.:.6);m=max(m,smoothstep(r,r*.7,l));}}return o;}
      void main(){float dm=0.;vec2 W=vUv;if(uDrop>.01)W=clamp(W+drops(W,dm)*uDrop,.002,.998);float fd=6e4;vec4 q=uIV*vec4(W*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w);vec4 fw=uIV*vec4(0,0,1,1);float z=texture(tD,W).r;vec3 c;
        float cov=0.;vec3 eb=vec3(0.); // smoke, snow and trails in front of the open sky
        if(z>=1.){c=skyL(d);float m=dot(d,uSun);float hz=-sqrt(max(0.,2.*uCamH/6371.));if(d.y>hz-.0015){vec3 T=sunT(RG+max(uCamH,.002),d.y);float r=acos(clamp(m,-1.,1.));if(uNt>.5){vec3 b=normalize(cross(uSun,vec3(0,1,0)));vec2 q=vec2(dot(d,b),dot(d,cross(b,uSun)))/.0085;float l=length(q);float s=smoothstep(1.,.93,l)*(1.-.45*smoothstep(.1,.7,sin(q.x*3.1+1.)*sin(q.y*3.7+q.x*2.)+.35*sin(q.x*9.+q.y*5.)*sin(q.y*11.)))*smoothstep(-1.15,-.5,q.x*.8+q.y*.35+.2);c=mix(c,vec3(.95,.93,.86)*2.2,s*max(T.g,.15));c+=T*vec3(.5,.62,.9)*(.09*exp(-r*45.)+.028*exp(-r*9.));}else{float disc=smoothstep(.0050,.0044,r);c+=T*SUNE*disc*(1.-.6*pow(min(r/.0047,1.),4.))*900.;c+=T*SUNE*(.35*exp(-r*70.)+.06*exp(-r*14.));}}
          if(uStar>0.){vec3 g=floor(d*260.);float h=fract(sin(dot(g,vec3(12.9,78.2,37.7)))*43758.5);vec3 f=fract(d*260.)-.5;float b=fract(h*7919.);c+=uStar*step(.9925,h)*smoothstep(.42,0.,length(f))*(.02+.5*b*b*b*b)*mix(vec3(1.,.86,.7),vec3(.75,.87,1.),fract(h*3571.))*smoothstep(.0,.25,d.y);}vec4 e=texture(tC,W);cov=min(e.a,1.);c*=1.-cov;eb=e.rgb;}
        else{float lin=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)),t=lin/dot(d,normalize(fw.xyz/fw.w))*.001;t*=mix(uClr,1.,smoothstep(70.,340.,t));vec4 a=aerial(W,t);c=texture(tC,W).rgb*apT(a.a)+a.rgb;fd=t*1000.;}
        vec4 k=texture(tCl,W);float ct=texture(tCD,W).r;if(k.a<.9995){float t=ct;vec4 a=aerial(W,t);c=c*k.a+(k.rgb*apT(a.a)+a.rgb*(1.-k.a))*(1.-cov);}c+=eb;if(uFog.x>0.){float a=exp(-min(mist(d.y,fd),30.));if(a<.998){vec3 g=texture(tIrr,vec2(.25,.5)).rgb*.36+sunT(RG+.2,uSun.y)*SUNE*(.012+.03*pow(max(dot(d,uSun),0.),6.));c=mix(vec3(dot(g,vec3(.3,.5,.2)))*.65+g*.35,c,a);}}o=vec4(c*(1.+dm*uDrop*.12),1.);}`,this.cu);
    this.bu={tS:{value:null},uPx:{value:new T.Vector2()},uP:{value:0}};
    this.pD=new Pass(`precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D tS;uniform vec2 uPx;uniform float uP;vec3 s(vec2 a){vec3 c=min(texture(tS,vUv+a*uPx).rgb,vec3(600.));return uP>.5?c/(1.+max(c.r,max(c.g,c.b))*.02):c;}void main(){vec3 c=s(vec2(0))*.25;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;o=vec4(max(c,0.),1.);}`,this.bu);
    this.uu={tS:{value:null},tB:{value:null},uPx:{value:new T.Vector2()}};
    this.pU=new Pass(`precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D tS,tB;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture(tS,vUv+vec2(x,y)*uPx).rgb*w;}o=vec4(texture(tB,vUv).rgb*.55+c/16.*.6,1.);}`,this.uu);
    this.eu={tS:{value:null},tP:{value:null},uK:{value:1}};this.e0=rt(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});this.e1=this.e0.clone();
    this.pE=new Pass(`precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D tS,tP;uniform float uK;void main(){float s=0.,w=0.;for(int x=0;x<8;x++)for(int y=0;y<8;y++){vec2 u=(vec2(x,y)+.5)/8.;float l=dot(texture(tS,u).rgb,vec3(.25,.6,.15));float k=1.-.5*length(u-.5);s+=log(max(l,1e-4))*k;w+=k;}float e=exp(s/w),p=texture(tP,vec2(.5)).r;if(!(p>0.)||p>1e6)p=e;o=vec4(mix(p,e,uK));}`,this.eu);
    this.fu={tS:{value:null},tB:{value:null},tE:{value:null},uT:{value:0},uRes:{value:new T.Vector2()},uEV:{value:1},uSunS:{value:new T.Vector3()},uRain:{value:0},uNx:this.atmo.u.uNt};
    this.pF=new Pass(`precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D tS,tB,tE;uniform float uT,uEV,uRain,uNx;uniform vec2 uRes;uniform vec3 uSunS;
      vec3 agx(vec3 v){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=A*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 x2=v*v,x4=x2*x2;return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;}
      vec3 eotf(vec3 v){const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return I*v;}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5453);}
      float lu(vec3 c){float l=dot(c,vec3(.3,.59,.11));return l/(l+2.);}
      void main(){vec2 u=vUv;vec2 px=1./uRes;
        // edge smoothing (FXAA) on the scaled picture, then a light sharpen
        vec3 c=texture(tS,u).rgb,nw=texture(tS,u+vec2(-.5,-.5)*px).rgb,ne=texture(tS,u+vec2(.5,-.5)*px).rgb,sw=texture(tS,u+vec2(-.5,.5)*px).rgb,se=texture(tS,u+vec2(.5,.5)*px).rgb;vec3 bl=(nw+ne+sw+se)*.25;
        float a=lu(nw),b=lu(ne),d=lu(sw),f=lu(se),m=lu(c),lo=min(m,min(min(a,b),min(d,f))),hi=max(m,max(max(a,b),max(d,f)));
        if(hi-lo>max(.03,hi*.15)){vec2 dr=vec2(-((a+b)-(d+f)),(a+d)-(b+f));float rc=1./(min(abs(dr.x),abs(dr.y))+max((a+b+d+f)*.03,.002));dr=clamp(dr*rc,-6.,6.)*px;vec3 A=.5*(texture(tS,u+dr*(-.1667)).rgb+texture(tS,u+dr*.1667).rgb),B=A*.5+.25*(texture(tS,u-dr*.5).rgb+texture(tS,u+dr*.5).rgb);float lb=lu(B);c=lb<lo||lb>hi?A:B;bl=c;}
        vec3 lim=min(c,bl)*.5;c=max(c+clamp(c-bl,-c*.08,c*.08)*.7,lim);
        c=mix(c,texture(tB,u).rgb,.055);float e=texture(tE,vec2(.5)).r;float ex=.34/clamp(e,.0045,9.)*uEV;ex=mix(mix(ex,.34/1.6*uEV,.28),clamp(ex,1.1,2.6)*uEV,uNx);c*=ex;
        if(uSunS.z>0.){vec2 p=(u-.5)*vec2(uRes.x/uRes.y,1.),s=(uSunS.xy-.5)*vec2(uRes.x/uRes.y,1.);vec3 g=vec3(0.);for(int i=1;i<6;i++){float k=float(i);vec2 q=-s*(k*.42-.35);float r=.018+.022*k,d=length(p-q);g+=vec3(.5+.4*sin(k*2.1),.55+.35*sin(k*3.4+1.),.6+.4*cos(k*1.7))*smoothstep(r,r*.86,d)*.012*(.6+.4*smoothstep(0.,r,d));}c+=g*uSunS.z;}
        float vg=length((u-.5)*vec2(1.,.8));c*=1.-.36*vg*vg;vec3 v=agx(c);float l=dot(v,vec3(.2126,.7152,.0722));v=l+(pow(max(v,0.),vec3(1.17))*1.03-l)*1.;l=dot(v,vec3(.2126,.7152,.0722));v=l+(v-l)*1.26;v+=mix(vec3(-.006,.0,.014),vec3(.014,.005,-.012),smoothstep(.1,.8,l))*(1.-abs(l*2.-1.)*.5);v=eotf(v);v+=(h(gl_FragCoord.xy)-.5)*.006;o=vec4(clamp(v,0.,1.),1.);}`,this.fu);
  }
  canvas(w,h,k) { this.cw=Math.round(w*k); this.ch=Math.round(h*k); this.r.setSize(this.cw,this.ch,false); }
  size(w,h,scale,cs) { const W=Math.max(16,Math.round(w*scale)),H=Math.max(16,Math.round(h*scale));if(W===this.W&&H===this.H&&cs===this.cs&&!this.redo)return;this.redo=false;this.cs=cs;this.W=W;this.H=H;for(const k of['A','B'])this[k]?.dispose();const s=this.opt.msaa??4,sg=this.opt.gmsaa??0;
    this.A=rt(W,H,{samples:sg,depthBuffer:true,minFilter:T.LinearFilter});this.A.depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType);this.B=rt(W,H,{samples:s,depthBuffer:true});
    (this.bl||[]).forEach(x=>x.forEach(y=>y.dispose()));this.bl=[];let a=W>>1,b=H>>1;for(let i=0;i<6&&a>4&&b>4;i++){this.bl.push([rt(a,b),rt(a,b)]);a>>=1;b>>=1;}
    this.clouds.size(Math.max(16,Math.round(W*cs)),Math.max(16,Math.round(H*cs)));this.cam.aspect=this.camP.aspect=W/H;this.fu.uRes.value.set(W,H);this.cam.updateProjectionMatrix(); }
  // is there any ground in the lower part of the picture that was drawn last? (a tablet gives up a frame that is too heavy)
  seen() { const b=new Uint16Array(4),gl=this.r.getContext();try{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);for(const x of[.2,.5,.8]){b.fill(1);this.r.readRenderTargetPixels(this.A,Math.floor(this.W*x),Math.floor(this.H*.04),1,1,b);if(b[3])return true;}return false;}catch(e){return true;} }
  // what the graphics chip says about the ground: framebuffer, program, first failing kind of object
  why() { const r=this.r,gl=r.getContext(),G=this.ground,o=[];try{while(gl.getError()&&o.length<9)o.push(1);const n=o.length;o.length=0;o.push('q'+G.n,'e'+n);r.setRenderTarget(this.A);o.push('f'+(gl.checkFramebufferStatus(gl.FRAMEBUFFER)-36053));const M=[...G.scene.children].filter(m=>m.isMesh&&m.visible);o.push('m'+M.length);const L=new Map();for(const m of M)if(!L.has(m.material))L.set(m.material,m);
      const V=M.map(m=>m.visible);let k=0;for(const[mt,m]of L){if(++k>6)break;M.forEach(x=>x.visible=x===m);while(gl.getError());r.render(G.scene,this.cam);const e=gl.getError(),p=r.properties.get(mt).currentProgram?.program;let t='';if(p){t+=gl.getProgramParameter(p,gl.LINK_STATUS)?'':'L!';if(e){gl.validateProgram(p);t+=gl.getProgramParameter(p,gl.VALIDATE_STATUS)?'':(gl.getProgramInfoLog(p)||'v!').slice(0,90);}}else t='p-';o.push((mt===G.gm?'g':'k')+e+t);}M.forEach((x,i)=>x.visible=V[i]);r.setRenderTarget(null);}catch(e){o.push(String(e.message).slice(0,90));}return o.join(' '); }
  // the aeroplane upside down under a wet runway: drawn small, the ground shader looks it up at the same place of the picture
  mirror(s,rel,A) { const G=this.ground,P=this.plane,U=G.U,r=this.r,wet=U.uWet.value;P.fu.uWp.value=wet;const on=wet>0&&s.showPlane!==false&&!P.inside&&P.parts&&s.pagl<45&&rel.length()<260;U.uRf.value.set(1/this.W,1/this.H,on?1:0);if(!on){U.tRf.value=this.bl0||(this.bl0=U.tRf.value);return;}
    if(!this.bl0)this.bl0=U.tRf.value;const w=this.W>>1,h=this.H>>1;if(!this.M||this.M.width!==w||this.M.height!==h){this.M?.dispose();this.M=rt(w,h,{depthBuffer:true});}
    const c=this.camP,S=P.scene,g=s.pgy-s.pos.y,li=P.sun.intensity,nu=r.shadowMap.needsUpdate;c.position.copy(rel).negate();c.quaternion.copy(s.quat);c.fov=s.fov;c.near=s.near;c.far=500;c.updateProjectionMatrix();
    S.scale.y=-1;S.position.y=2*g;S.environmentRotation.x=Math.PI;P.sun.intensity=0;r.shadowMap.needsUpdate=false;const k=A.sunColor(s.camW.y/1000);P.fu.uFogC.value.set(k[0]*.11,k[1]*.115,k[2]*.12);U.tRf.value=this.bl0;
    r.setClearColor(0,0);r.setRenderTarget(this.M);r.clear(true,true,false);r.render(S,c);S.scale.y=1;S.position.y=0;S.environmentRotation.x=0;S.updateMatrixWorld(true);P.sun.intensity=li;r.shadowMap.needsUpdate=nu;U.tRf.value=this.M.texture; }
  // s: {camW, quat, fov, near(plane), pos(plane world), pq, time, agl}
  frame(s,dt) { const r=this.r,c=this.cam,A=this.atmo;c.quaternion.copy(s.quat);c.fov=s.fov;{const e=G0(this.ground,s.camW);c.near=e<1.4?Math.max(.3,e*.85):Math.max(1.2,Math.min(400,s.agl*.25));}c.far=700000;c.updateProjectionMatrix();c.updateMatrixWorld(true);
    this.iv.copy(c.matrixWorld).multiply(c.projectionMatrixInverse);A.u.uCamH.value=Math.max(.002,s.camW.y/1000);{const q=this.clouds.u.uC.value,k=Math.min(1,Math.max(0,(q.z-.8)/.2))*Math.min(1,Math.max(0,(q.x+250-s.camW.y)/500))*.85;if(Math.abs(k-A.u.uOv.value)>.02||k===0&&A.u.uOv.value){A.u.uOv.value=k;A.n=-1;}}A.update(this.iv);
    const G=this.ground,P=this.plane,rel=new T.Vector3().subVectors(s.pos,s.camW);G.update(c,s.camW,dt,2*Math.tan(c.fov*Math.PI/360)/this.H,s.agl);
    P.h=s.pos.y/1000;P.update(rel,s.pq,this.clouds.probe[4]===undefined||this.clouds.frame<8?1:this.clouds.probe[4],s.time,this.night||0);
    if(P.parts&&(!P.er||this.envT===undefined||Math.abs(s.pos.y-this.envH)>700||this.envS!==this.envQ||Math.abs((this.envO||0)-A.u.uOv.value)>.25)){P.env();this.envO=A.u.uOv.value;this.envT=s.time;this.envH=s.pos.y;this.envQ=this.envS;}
    // aircraft shadow on the ground reuses last frame's shadow map
    this.clouds.slow=this.opt.lite?(G.isCity?20:9):6;const sh=P.sun.shadow;const fn=this.fn=(this.fn||0)+1;r.shadowMap.needsUpdate=P.inside!==P.wasIn||s.snap||fn%(this.opt.lite?(P.inside?6:4):s.pagl<400&&!P.inside?2:4)===0;
    if(sh.map&&s.showPlane!==false&&s.pagl<400&&!P.inside&&!P.wasIn){G.U.tPS.value=sh.map.texture;G.U.uPSM.value.copy(sh.matrix).multiply(new T.Matrix4().makeTranslation(-rel.x,-rel.y,-rel.z));G.U.uPSon.value=1+Math.min(12,s.pagl*.06/Math.max(.1,A.u.uSun.value.y));}else G.U.uPSon.value=0;
    this.mirror(s,rel,A);
    r.setClearColor(0,0);r.setRenderTarget(this.A);r.clear(true,true,false);const nu=r.shadowMap.needsUpdate;r.shadowMap.needsUpdate=false;r.render(G.scene,c);
    const cl=this.clouds.update(c,s.camW,this.A.depthTexture,c.near,c.far,this.iv);
    const U=this.cu;{const h=Math.min(1,Math.max(0,(s.camW.y-600)/7000));U.uClr.value=G.isCity?1:.85-.4*h*(2-h);}U.tC.value=this.A.texture;U.tD.value=this.A.depthTexture;U.tCl.value=cl;U.tCD.value=this.clouds.cur.textures[1];U.uNF.value.set(c.near,c.far);r.setRenderTarget(this.B);r.clear(true,true,false);this.pC.run(r,this.B);this.over?.draw(r,this.B,s,this.W/this.H,this.H,this.e0.texture,this.fu.uEV.value,this.atmo.u.uNt.value);
    const p=this.camP;p.position.copy(rel).negate();p.quaternion.copy(s.quat);p.fov=s.fov;p.near=s.near;p.far=500;p.updateProjectionMatrix();if(s.showPlane!==false){const pr=this.clouds.probe;const k=A.sunColor(s.camW.y/1000);P.fu.uFogC.value.set(k[0]*.11,k[1]*.115,k[2]*.12);r.setRenderTarget(this.B);r.shadowMap.needsUpdate=nu;r.render(P.scene,p);}
    P.wasIn=P.inside;
    // bloom + exposure
    let src=this.B.texture,w=this.W,h=this.H;this.bl.forEach(([d],i)=>{this.bu.tS.value=src;this.bu.uPx.value.set(1/w,1/h);this.bu.uP.value=i?0:1;this.pD.run(r,d);src=d.texture;w=d.width;h=d.height;});
    const n=this.bl.length;this.eu.tS.value=this.bl[Math.min(n-1,4)][0].texture;this.eu.tP.value=this.e0.texture;this.eu.uK.value=s.snap?1:1-Math.exp(-dt*1.6);this.pE.run(r,this.e1);[this.e0,this.e1]=[this.e1,this.e0];
    let up=this.bl[n-1][0];for(let i=n-2;i>=0;i--){this.uu.tS.value=up.texture;this.uu.tB.value=this.bl[i][0].texture;this.uu.uPx.value.set(1/up.width,1/up.height);this.pU.run(r,this.bl[i][1]);up=this.bl[i][1];}
    const F=this.fu;F.tS.value=this.B.texture;F.tB.value=up.texture;F.tE.value=this.e0.texture;F.uT.value=s.time%10;const sv=A.u.uSun.value.clone().applyQuaternion(s.quat.clone().invert());const pj=sv.clone().multiplyScalar(100).applyMatrix4(p.projectionMatrix);F.uSunS.value.set(pj.x*.5+.5,pj.y*.5+.5,sv.z<0&&Math.abs(pj.x)<1.1&&Math.abs(pj.y)<1.1?Math.min(1,this.clouds.probe[4]??1)*Math.min(1,A.u.uSun.value.y*8+.4):0);
    this.pF.run(r,null); }
}
