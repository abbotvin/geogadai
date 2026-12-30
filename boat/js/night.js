// Night: light of the street lamps on the ground, and the lamps themselves as points far into the distance.
import * as T from '../three.module.min.js';
import {taxiData,lines} from './taxi.js';
export class Lamps {
  constructor(c) { this.c=c;this.u={...c.U,uO:{value:new T.Vector3()},uPx:{value:900}};this.L=[];
    this.m=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:this.u,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
      vertexShader:`in vec4 aL;uniform float uPx,uTime;
#define uO modelMatrix[3].xyz
out vec3 vC;void main(){vec3 p=aL.xyz+uO;float d=length(p),k=fract(aL.w);p.y-=dot(p.xz,p.xz)/12742000.;float t=floor(aL.w);vec3 c=t>1.5?(k<.5?vec3(.1,1.,.3):vec3(.12,.3,1.)):t>.5?vec3(1.,.05,.03)*(.35+.65*step(.5,fract(uTime*.5+k))):k<.62?vec3(1.,.55,.19):k<.92?vec3(1.,.77,.48):vec3(.8,.9,1.);float z=t>1.5?.32:t>.5?1.7:1.;
      float r=uPx*.34*z/d,m=max(r,1.5),I=clamp(r/m*r/m*3.+.15*exp(-d/11000.),0.,1.)*(t>1.5?smoothstep(4000.,1500.,d):1.);vC=c*I*2.6;gl_PointSize=min(m*2.,26.);gl_Position=projectionMatrix*viewMatrix*vec4(p*.997,1.);if(I<.004)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader:`precision highp float;in vec3 vC;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;o=vec4(vC*max(0.,exp(-r*r*5.)-.0067),0.);}`}); }
  put(P) { if(!P.length)return;const g=new T.BufferGeometry();g.setAttribute('aL',new T.BufferAttribute(new Float32Array(P),4));g.setAttribute('position',g.getAttribute('aL'));g.setDrawRange(0,P.length/4);const m=new T.Points(g,this.m);m.frustumCulled=false;m.renderOrder=3e4;m.matrixAutoUpdate=false;m.updateMatrixWorld=()=>{};this.c.scene.add(m);this.L.push(m); }
  // along the lanes of the inner city, beside the houses further out, on the taxiways
  city() { const c=this.c,P=[],H=(x,z)=>c.height(x,z),A=c.A,R=A.R,seen=new Set();let n=0;const S=c.lite?40:34;
    for(const e of c.cars.G.values())for(const l of e){if(seen.has(l))continue;seen.add(l);const Q=l.P;let a=0;for(let s=S*.4,i=0;s<l.L;s+=S,i++){while(a<l.m-2&&Q[a*3+5]<s)a++;const f=(s-Q[a*3+2])/((Q[a*3+5]-Q[a*3+2])||1),dx=Q[a*3+3]-Q[a*3],dz=Q[a*3+4]-Q[a*3+1],q=Math.hypot(dx,dz)||1,o=(l.h*.5+1.2)*(i&1?1:-1),x=Q[a*3]+dx*f-dz/q*o,z=Q[a*3+1]+dz*f+dx/q*o;P.push(x,H(x,z)+(l.c<4?9:7),z,((l.L*.37)%1*.8+n++*.618034%1*.2)%.999);}}
    const N=c.lite?6:4;for(const[i,j,o,m]of A.cells)for(let k=o+(o%N);k<o+m;k+=N){const t=R.a[k]/255*Math.PI,d=R.w[k]/2+7,s=k%8<4?1:-1,x=i*512+R.x[k]*2+Math.cos(t)*d*s,z=j*512+R.z[k]*2+Math.sin(t)*d*s;P.push(x,H(x,z)+6,z,(k*.618034)%.999);}
    this.put(P);if(c.lampP){this.put(c.lampP.flatMap(([x,y,z],i)=>[x,y,z,.7+(i%5)*.04]));this.tops([...c.tips,...c.beacon]);return;}taxiData(c.base).then(q=>{q=q[c.city];if(!q||c.dead)return;const V=[],has=new Set();for(const p of lines(q)){for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[u,v]=p[i],l=Math.hypot(u-a,v-b);for(let s=0;s<l;s+=22){const x=a+(u-a)*s/l,z=b+(v-b)*s/l,k=Math.round(x/14)+','+Math.round(z/14);if(has.has(k))continue;has.add(k);V.push(x,H(x,z)+.35,z,2.2);}}}this.put(V);}).catch(()=>{}); }
  // red lamps on the tops of towers: [x,y,z] each
  tops(L) { this.put(L.flatMap(([x,y,z],i)=>[x,y,z,1+(i*.618)%.99])); }
  update(W,on) { for(const m of this.L){m.visible=on;const e=m.matrixWorld.elements;e[12]=-W.x;e[13]=-W.y;e[14]=-W.z;} }
  dispose() { for(const m of this.L)m.geometry.dispose();this.m.dispose(); }
}
