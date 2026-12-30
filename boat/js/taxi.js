// Taxiing: the way from the stand to the runway and from the runway to the stand along the real taxiways,
// a simple rolling model that keeps to the line, and green lights in the taxiway that show the way.
import * as T from '../three.module.min.js';
import {get as net} from './net.js';
import {LIT,noiseTex} from './ground.js';
const D=Math.PI/180, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), app=(v,t,r)=>v<t?Math.min(t,v+r):Math.max(t,v-r), dA=(a,b)=>((a-b+540)%360+360)%360-180;
let DB=null;export const taxiData=(B='')=>DB||(DB=net(B+'d/taxi.json','json',3).catch(e=>{DB=null;throw e;}));
const open=(q,p)=>{const o=[];for(let i=0;i<p.length;i+=2)o.push([q.o[0]+p[i]/2,q.o[1]+p[i+1]/2]);return o;};
// every line of an aerodrome, to keep parked aeroplanes off it
export const lines=q=>{const o=[];for(const e in q.dep)o.push(open(q,q.dep[e].p));for(const e in q.arr)for(const x of q.arr[e])o.push(open(q,x.p));return o;};
export const near=(L,x,z)=>{let m=1e9;for(const p of L)for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[c,d]=p[i],u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1);m=Math.min(m,Math.hypot(x-a-u*t,z-b-v*t));}return m;};
// even steps of three metres with the corners rounded, as aeroplanes turn
function smooth(p,w=11){ const S=3,o=[],c=[0];for(let i=1;i<p.length;i++)c.push(c[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));const L=c[c.length-1],n=Math.max(2,Math.round(L/S));let j=1;for(let k=0;k<=n;k++){const s=L*k/n;while(j<c.length-1&&c[j]<s)j++;const t=(s-c[j-1])/(c[j]-c[j-1]||1);o.push([p[j-1][0]+(p[j][0]-p[j-1][0])*t,p[j-1][1]+(p[j][1]-p[j-1][1])*t]);}
  const r=Math.round(w/S);let q=o;for(let m=0;m<2;m++)q=q.map((v,i)=>{const h=Math.min(r,i,q.length-1-i);let x=0,z=0;for(let k=-h;k<=h;k++){x+=q[i+k][0];z+=q[i+k][1];}return[x/(2*h+1),z/(2*h+1)];});return q; }
export class Taxi {
  // dep: from the stand to runway end e; otherwise from the runway to the stand
  static async at(id,e,dep,F,B) { const q=(await taxiData(B))[id];if(!q)return null;if(dep){const d=q.dep[e.n];return d?new Taxi(id,e,1,open(q,d.p)):null;}
    const x=q.arr[e.n];if(!x)return null;const s=F.lat2(e).s;let c=x.filter(k=>k.s>s+30&&k.s<s+1300);if(!c.length)c=x.filter(k=>k.s>s+30);if(!c.length)c=x.slice(-1);
    const len=k=>{let l=k.s-s;const p=open(q,k.p);for(let i=1;i<p.length;i++)l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return l;};c.sort((a,b)=>len(a)-len(b));const k=c[0],p=open(q,k.p),L=[[F.pos.x,F.pos.z]];
    if(k.s>s+60){const o=v=>[e.a[0]+e.u[0]*v,e.a[1]+e.u[1]*v];L.push(o(s+Math.min(45,(k.s-s)*.4)));if(k.s-s>140)L.push(o(k.s-40));}return new Taxi(id,e,0,[...L,...p]); }
  constructor(id,e,dep,p) { this.id=id;this.e=e;this.dep=dep;this.p=smooth(p);this.i=0;this.L=0;this.c=[0];for(let i=1;i<this.p.length;i++)this.c.push(this.L+=Math.hypot(this.p[i][0]-this.p[i-1][0],this.p[i][1]-this.p[i-1][1]));this.end=0;this.auto=false;this.off=0;
    // how fast each place of the line may be taken
    const n=this.p.length,h=i=>Math.atan2(this.p[Math.min(n-1,i+2)][0]-this.p[Math.max(0,i-2)][0],-(this.p[Math.min(n-1,i+2)][1]-this.p[Math.max(0,i-2)][1]))/D;this.h=this.p.map((_,i)=>h(i));this.v=this.h.map((a,i)=>{const k=Math.abs(dA(this.h[Math.min(n-1,i+2)],this.h[Math.max(0,i-2)]))*D/12;return clamp(Math.sqrt(.75/Math.max(k,1e-4)),3.6,11.5);});
    this.v[n-1]=.5;for(let i=n-2;i>=0;i--)this.v[i]=Math.min(this.v[i],Math.sqrt(this.v[i+1]**2+2*.55*3)); }
  get left() { return Math.max(0,this.L-this.c[this.i]); }
  // stands the aeroplane on the line at the given distance
  put(F,s=0) { let i=0;while(i<this.c.length-2&&this.c[i]<s)i++;this.i=i;const[x,z]=this.p[i];F.pos.x=x;F.pos.z=z;F.att(this.h[i],0,0);F.v.set(0,0,0);F.pos.y=F.g.height(x,z)+F.GY-.13; }
  // one step of rolling instead of the flight model
  step(F,dt,sx,brk) { const P=F.pos,g=F.g,n=this.p.length;F.basis();let V=F.v.x*Math.sin(F.hdg*D)-F.v.z*Math.cos(F.hdg*D);
    let b=this.i,m=1e18;for(let i=Math.max(0,b-3);i<Math.min(n,b+14);i++){const d=(this.p[i][0]-P.x)**2+(this.p[i][1]-P.z)**2;if(d<m){m=d;b=i;}}if(Math.sqrt(m)>40)for(let i=this.i;i<n;i++){const d=(this.p[i][0]-P.x)**2+(this.p[i][1]-P.z)**2;if(d<m){m=d;b=i;}}this.i=b;this.off=Math.sqrt(m);
    // speed: the pilot's lever or the autopilot
    let vt,a;if(this.auto){vt=this.v[Math.min(n-1,b+1)];if(this.off>6)vt=Math.min(vt,5);a=vt<V?1.3:.55;}else{vt=F.thr>.03?Math.min(12.5,2.5+F.thr*20):0;a=vt>V?.25+.7*Math.min(1,F.thr*2.5):.16;if(brk){vt=0;a=2.2;}}
    if(this.left<16||this.i>=n-3){const w=Math.sqrt(Math.max(0,2*.5*(this.left-1)));if(!this.dep&&V>w){vt=w;a=2.5;}}
    const V0=V;V=app(V,vt,a*dt);if(V<.02&&vt===0)V=0;F.accX+=((V-V0)/dt-F.accX)*Math.min(1,dt*4);
    // nose wheel: the finger turns it, released it goes back to the line
    let yr;const la=clamp(V*1.7,9,20);let k=b;while(k<n-1&&this.c[k]<this.c[b]+la)k++;const[tx,tz]=this.p[k];let tg=k>=n-1&&this.left<la*.8?this.h[n-1]+clamp(this.side(F)*-4,-25,25):Math.atan2(tx-P.x,-(tz-P.z))/D;const lim=Math.max(V,1.2)/9.5;
    if(!this.auto&&Math.abs(sx)>.04)yr=sx*Math.min(V,6)/9.5;else yr=clamp(dA(tg,F.hdg)*D*V/(la*.62),-lim,lim);if(V<.05)yr=0;yr=clamp(yr,-.32,.32);this.yr=(this.yr||0)+(yr-(this.yr||0))*Math.min(1,dt*3.5);
    const h=F.hdg+this.yr*dt/D,sn=Math.sin(h*D),cs=-Math.cos(h*D);P.x+=sn*V*dt;P.z+=cs*V*dt;const y0=g.height(P.x,P.z),nw=F.nx*.9,ya=g.height(P.x+sn*nw,P.z+cs*nw),yb=g.height(P.x-sn*nw,P.z-cs*nw);
    this.y=this.y==null?P.y-y0:this.y+(F.GY-.13-this.y)*Math.min(1,dt);P.y=y0+this.y;this.pt=(this.pt||0)+(clamp(Math.atan2(ya-yb,2*nw),-.03,.03)-(this.pt||0))*Math.min(1,dt*2);F.att(h,this.pt/D,clamp(-this.yr*V*.12,-.02,.02)/D);F.v.set(sn*V,0,cs*V);
    F.gh=y0;F.agl=P.y-y0-F.GY+.1;F.on=true;F.air=false;F.vs=0;F.ias=V;F.wheel=V;F.comp=[.17,.17,.17];F.p=F.qr=F.yr=0;F.dist+=V*dt;F.stall=false;F.rud=0;const N=F.off?0:this.auto?.2+(vt>V+.3?.12:.03):.2+.8*F.thr;F.n1=app(F.n1,N,dt*(F.off?.05:.12));
    if(!this.auto)F.thr=clamp(F.thr,0,1);F.rev=F.revA=0;F.spl=0;F.splA=app(F.splA,0,dt);F.slatA=app(F.slatA,[0,.67,.8,.8,1][F.flap],dt*.08);
    this.end=!this.dep&&this.left<3.5&&V<.25||this.dep&&this.left<5&&Math.abs(dA(this.h[n-1],h))<3||this.dep&&this.left<1.5?1:0;return V; }
  side(F) { const n=this.p.length-1,[x,z]=this.p[n],h=this.h[n]*D;return (F.pos.x-x)*Math.cos(h)+(F.pos.z-z)*Math.sin(h); }
}
// green lights along the next part of the line
export class Greens {
  constructor(atmo) { const N=this.N=40,g=this.g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,0,-1,1,0,-1,1,0,1,-1,0,1],3));g.setIndex([0,2,1,0,3,2]);this.a=new T.InstancedBufferAttribute(new Float32Array(N*4),4);this.a.setUsage(T.DynamicDrawUsage);g.setAttribute('aP',this.a);g.instanceCount=0;
    this.m=new T.Mesh(g,new T.ShaderMaterial({glslVersion:T.GLSL3,transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uK:{value:1},uPx:{value:.001}},blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,
      vertexShader:`in vec4 aP;uniform float uPx;out vec2 q;out float a;void main(){float d=length(aP.xyz),r=max(.6,d*uPx*2.);q=position.xz;a=aP.w*min(1.,.6/r*2.);gl_Position=projectionMatrix*viewMatrix*vec4(aP.xyz+vec3(position.x*r,.06+d*.0012,position.z*r),1.);}`,
      fragmentShader:`precision highp float;in vec2 q;in float a;out vec4 o;uniform float uK;void main(){float r=length(q);float k=smoothstep(1.,.0,r);float c=smoothstep(.42,.3,r);if(k*a<.01)discard;o=vec4(vec3(.05,1.,.32)*(c*2.6+k*k*.5)*a*uK,c*a*.9);}`}));this.m.frustumCulled=false;this.m.renderOrder=2.8e4;this.m.visible=false; }
  // a clean strip of asphalt with a yellow line under the wheels: the satellite picture is too coarse this close
  strip(tx,g) { const P=tx.p.slice(),K=11;{const a=tx.dep?P[0]:P[P.length-1],b=tx.dep?P[4]:P[P.length-5],l=Math.hypot(a[0]-b[0],a[1]-b[1])||1;for(let i=1;i<=K;i++){const c=[a[0]+(a[0]-b[0])/l*3*i,a[1]+(a[1]-b[1])/l*3*i];tx.dep?P.unshift(c):P.push(c);}}const n=P.length,o=[P[0][0],P[0][1]],v=[],u=[],ix=[],q=tx.dep?K:n-1-K;let s=0;for(let i=0;i<n;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,[x,z]=P[i],e=Math.abs(i-q)*3,back=tx.dep?i<q:i>q,w=back?42.5*Math.sqrt(Math.max(.02,1-(e/36)**2)):12.5+30*clamp(2.2-e/40,0,1);if(i)s+=Math.hypot(x-P[i-1][0],z-P[i-1][1]);let k=1;for(const r of g.rw){const X=x-r.a[0],Z=z-r.a[1],S=X*r.u[0]+Z*r.u[1],d=Math.abs(-X*r.u[1]+Z*r.u[0]);if(S>-20&&S<r.L+20)k=Math.min(k,clamp((d-r.w/2-3)/12,0,1));}
      for(const c of[-1,-.5,0,.5,1]){const X=x+nx*w*c,Z=z+nz*w*c;v.push(X-o[0],g.height(X,Z)+.05,Z-o[1]);u.push(c*w,s,k*(back&&e>30?.3:1),w);}if(i)for(let c=0;c<4;c++){const f=i*5+c;ix.push(f-5,f,f-4,f-4,f,f+1);}}
    const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(v,3));G.setAttribute('aU',new T.Float32BufferAttribute(u,4));G.setIndex(ix);
    const m=this.mt||(this.mt=new T.ShaderMaterial({glslVersion:T.GLSL3,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,uniforms:{},vertexShader:`in vec4 aU;uniform vec3 uO;out vec3 vP;out vec4 vU;void main(){vP=position+uO;vP.y+=length(vP)*.0006;vU=aU;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader:LIT+`in vec3 vP;in vec4 vU;out vec4 o;uniform sampler2D tNo;uniform float uWt;void main(){vec4 a=texture(tNo,vU.xy/5.),b=texture(tNo,vU.xy/37.);float x=abs(vU.x),e=(b.r-.5)*1.6,d=length(vP),px=max(fwidth(vU.x),.02),al=smoothstep(vU.w,vU.w-1.6,x+e)*vU.z;if(al<.01)discard;float jt=smoothstep(.05+px,.05,abs(mod(vU.y,7.5)-3.75))+smoothstep(.05+px,.05,abs(mod(vU.x+3.75,7.5)-3.75));vec3 c=vec3(.150,.148,.142)*(1.+(a.g-.5)*.3*exp(-d/160.)+(b.g-.5)*.35)*(1.-.22*min(jt,1.)*exp(-d/140.));c*=1.-.22*smoothstep(3.6,.6,abs(x-3.8))*b.b;
        float w=.17,l=smoothstep(w+px,w,x)*min(1.,w*2./px),k=smoothstep(w+.16+px,w+.16,x)*min(1.,.6/px);c=mix(c,vec3(.03),k*.6);c=mix(c,vec3(.62,.40,.03)*(.8+.3*a.r),l);float pd=uWt*pool(b.g,a.r,b.b);c*=1.-.42*uWt-.12*pd;
        float sh=cloudSh(vP)*planeSh(vP);vec3 V=-normalize(vP),z=lit(c,vec3(0.,1.,0.),vP,sh,1.);float f=pow(1.-max(V.y,0.),5.);vec3 rs=skyL(normalize(reflect(-V,vec3(0.,1.,0.))+vec3(0.,.04,0.)));rs=mix(rs,vec3(dot(rs,vec3(.3,.5,.2)))*.55,uWt);z+=.12*(1.-uWt)*f*rs;if(uWt>0.)z=shine(z,vP,uWt,pd,(a.ba-.5)*.6*exp(-d/90.));o=vec4(z,al*.94);}`}));
    Object.assign(m.uniforms,g.U,{uO:this.uO||(this.uO={value:new T.Vector3()}),tNo:{value:noiseTex()},uWt:this.uWt||(this.uWt={value:0})});m.uniformsNeedUpdate=true;
    const M=new T.Mesh(G,m);M.frustumCulled=false;M.renderOrder=1500;M.o=o;return M; }
  update(sc,W,tx,g,px,k,wet=0) { if(this.tx!==tx){if(this.s){this.s.parent?.remove(this.s);this.s.geometry.dispose();this.s=null;}this.tx=tx;if(tx){this.s=this.strip(tx,g);}}if(this.s){if(this.s.parent!==sc)sc.add(this.s);this.uO.value.set(this.s.o[0]-W.x,-W.y,this.s.o[1]-W.z);this.uWt.value=wet;}
    const m=this.m;if(!tx){if(m.visible){m.visible=false;m.parent?.remove(m);}return;}if(m.parent!==sc)sc.add(m);m.visible=true;let n=0;const st=5;for(let i=Math.ceil((tx.i+2)/st)*st;i<tx.p.length-1&&n<this.N;i+=st){const[x,z]=tx.p[i];this.a.setXYZW(n,x-W.x,g.height(x,z)-W.y,z-W.z,clamp((this.N-n)/10,0,1));n++;}this.g.instanceCount=n;this.a.needsUpdate=true;m.material.uniforms.uPx.value=px;m.material.uniforms.uK.value=k; }
}
