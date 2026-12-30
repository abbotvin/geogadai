// Streets near the camera: asphalt, kerbs, pavement slabs, lane lines and crossings drawn sharp over the picture of the ground.
import * as T from '../three.module.min.js';
import {HGT} from './city.js';
const C=512,M=18; // cell, margin in which other streets still count
export class Roads {
  constructor(city,cars) { this.c=city;this.G=cars.G;this.cells=new Map();this.R=city.lite?760:1500;const f=city.city;this.st={dxb:1,sto:2,tll:2,rom:3,bcn:3,lis:3,tlv:3,hfa:3}[f]||0;
    this.m=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:{...city.U,uR:{value:this.R},tD:{value:city.tD},uSt:{value:this.st}},side:T.DoubleSide,transparent:true,depthWrite:false,vertexShader:HGT+`in vec4 aA,aB;uniform vec2 uWW;out vec3 vP;out vec4 vA;flat out vec3 vB;out vec2 vW;
#define uO modelMatrix[3].xyz
void main(){vec3 p=vec3(aA.x,0.,aA.y)+uO;vW=aA.xy;p.y+=hT(uWW+p.xz)+.03-dot(p.xz,p.xz)/12742000.;vP=p;vA=vec4(aA.zw,aB.z,aB.y<1.5?.6:aB.x<3.?1.3:2.3);vB=vec3(aB.xy,aB.w);gl_Position=projectionMatrix*viewMatrix*vec4(p*.9988,1.);}`,
      fragmentShader:(city.lite?'#define TAPS 2\n':'')+city.constructor.LITC+`in vec3 vP;in vec4 vA;flat in vec3 vB;in vec2 vW;out vec4 o;uniform sampler2D tD;uniform float uR,uSt;uniform vec2 uWW;
      float ln(float x,float w,float f){return smoothstep(w+f,w,abs(x))*w/max(w,f*.7);}
      void main(){float dist=length(vP),s=vA.x,u=vA.y,q=vA.z,h=vB.x,k=vB.y,fu=fwidth(u)+.004,fs=fwidth(s)+.004,al=smoothstep(uR,uR*.72,length(vP.xz)),nr=exp(-dist/170.);vec4 n1=texture(tD,vW/2.56),n2=texture(tD,vW/32.),n3=texture(tD,vW/128.);vec3 a;vec3 n=vec3(0.,1.,0.);float rough=0.;
        if(vB.z>.5){ // pavement: slabs, a pale kerb, grime
          float e=abs(u)-h;vec2 g=abs(fract(vec2(s/.9,e/.6))-.5);float j=max(smoothstep(.46,.49,g.x),smoothstep(.45,.485,g.y))*smoothstep(.35,.08,max(fs/.9,fu/.6));a=(uSt==1.?vec3(.33,.29,.235):uSt==3.?vec3(.27,.25,.225):vec3(.235,.23,.222))*(.86+.3*n2.g)*(.9+.2*n1.r*nr);a*=1.-.28*j;float kb=smoothstep(.34+fu,.3,e);a=mix(a,vec3(.33,.325,.31),kb*.8);a*=1.-.45*smoothstep(.05+fu,.0,abs(e-.02))*nr;al*=smoothstep(0.,.25+fu,vB.x+vA.w-abs(u)); }
        else { float x=abs(u);a=(uSt==1.?vec3(.115,.108,.1):uSt==3.?vec3(.088,.085,.083):vec3(.068,.069,.072))*(.82+.36*n2.r)*(.9+.24*n3.g);a*=1.+(n1.g-.5)*.55*nr;
          // polished wheel tracks, oil in the middle of the lane, repairs, cracks filled with tar
          float two=step(6.2,h),lw=two>.5?h*.5:h*.5+.25,lc=abs(mod(x,lw)-lw*.5);a*=1.+.14*smoothstep(.5,.0,abs(lc-.75))-.12*smoothstep(.45,.0,lc);
          vec2 pc=floor(vec2(s/7.3,(u+h)/2.4));float r=fract(sin(dot(pc+h,vec2(12.9898,78.233)))*43758.5453);vec2 pf=abs(fract(vec2(s/7.3,(u+h)/2.4))-.5);if(r>.9)a*=mix(1.,.72+.5*fract(r*91.),smoothstep(.46,.43,max(pf.x,pf.y)));
          a*=1.-.5*smoothstep(.035,.0,abs(n2.b-.5+(n1.r-.5)*.12))*exp(-dist/110.);
          a*=1.-.3*smoothstep(.5,.0,h-x); // gutter
          float w=0.,wr=.7+.3*smoothstep(.3,.62,n1.b*.5+n2.g*.5);float on=step(2.2,q);
          if(h>3.3){float ds=k<2.5?smoothstep(.0,fs,1.5-abs(mod(s,9.)-4.5)):smoothstep(.0,fs,1.-abs(mod(s,6.)-3.));float far=smoothstep(.5,3.,fs);ds=mix(ds,.33,far);
            w=two>.5?max(ln(u-.16,.06,fu),ln(u+.16,.06,fu)):ln(u,.065,fu)*ds;if(two>.5)w=max(w,ln(x-lw,.06,fu)*ds);if(k<3.5)w=max(w,ln(x-h+.42,.06,fu));w*=on;
            // stop line and zebra where a street crosses
            if(k<4.5&&q<8.&&h>4.){float zb=smoothstep(0.,fs,1.5-abs(q-3.9)),bars=smoothstep(.25+fu,.25-fu,abs(fract(u)-.5));w*=step(5.8,q);w=max(w,zb*mix(bars,.5,clamp(fu*1.6-.3,0.,1.))*step(x,h-.35));w=max(w,smoothstep(0.,fs,.2-abs(q-6.4))*step(.2,u*SIDE)*step(x,h-.3));}}
          a=mix(a,vec3(.56,.56,.54),clamp(w,0.,1.)*wr);al*=smoothstep(-.02,.12+fu*.5,h-x);rough=1.; }
        if(uSnow>0.){float sn=smoothstep(.35,.7,n2.g*.6+n1.r*.25+(vB.z>.5?.35:.02));a=mix(a,vec3(.5,.54,.6),sn*uSnow*(vB.z>.5?.9:.35));}
        float pw=0.;if(uWet>0.){pw=pool(n2.g,n1.r,n2.b);a*=1.-uWet*(.42+.12*pw);}float sh=sunSh(vP+vec3(0.,.1,0.),n);vec3 c=lit(a,n,vP,sh,1.);if(uNt>.5)c+=(a*2.4+.05)*glow(vP.xz+uWW,.9,length(vP));if(uWet>0.)c=shine(c,vP,uWet*smoothstep(.9,.985,n.y),pw,(n1.ba-.5)*.5*exp(-length(vP)/90.));if(al<.004)discard;o=vec4(c,al);}`.replace(/SIDE/g,f==='lon'||f==='dub'||f==='oxf'?'-1.':'1.')});  }
  build(k) { const L=this.G.get(k);if(!L)return null;const[ci,cj]=k.split(',').map(Number),X=ci*C,Z=cj*C,H=new Map(),q=32,A=[],B=[],I=[[],[]];
    // segments by squares of 32 m
    L.forEach((l,li)=>{const P=l.P;for(let i=1;i<l.m;i++){const ax=P[i*3-3],az=P[i*3-2],bx=P[i*3],bz=P[i*3+1];if(Math.max(ax,bx)<X-M||Math.min(ax,bx)>X+C+M||Math.max(az,bz)<Z-M||Math.min(az,bz)>Z+C+M)continue;const S=[li,ax,az,bx,bz],n=Math.ceil(Math.hypot(bx-ax,bz-az)/16),u=new Set();for(let t=0;t<=n;t++){const x=ax+(bx-ax)*t/n,z=az+(bz-az)*t/n;for(let e=-1;e<2;e+=2)for(let f=-1;f<2;f+=2)u.add(Math.floor((x+e*M)/q)+','+Math.floor((z+f*M)/q));}for(const s of u){const h=H.get(s);h?h.push(S):H.set(s,[S]);}}});
    const cross=(li,l,x,z,dx,dz)=>{let d=30;for(const S of H.get(Math.floor(x/q)+','+Math.floor(z/q))||[]){if(S[0]===li)continue;const o=L[S[0]];if(o.h<3.05&&l.h>4)continue;const ex=S[3]-S[1],ez=S[4]-S[2],e=Math.hypot(ex,ez)||1;if(Math.abs(ex*dz-ez*dx)/e<.45)continue;const t=Math.max(0,Math.min(1,((x-S[1])*ex+(z-S[2])*ez)/e/e)),v=Math.hypot(x-S[1]-ex*t,z-S[2]-ez*t)-o.h;if(v<d)d=v;}return d;};
    // no pavement on the side where the next carriageway follows
    const inner=(li,x,z)=>{for(const S of H.get(Math.floor(x/q)+','+Math.floor(z/q))||[]){if(S[0]===li)continue;const ex=S[3]-S[1],ez=S[4]-S[2],e=ex*ex+ez*ez||1,t=Math.max(0,Math.min(1,((x-S[1])*ex+(z-S[2])*ez)/e));if(Math.hypot(x-S[1]-ex*t,z-S[2]-ez*t)<L[S[0]].h)return true;}return false;};
    L.forEach((l,li)=>{const P=l.P,m=l.m,pw=l.c<1.5?.6:l.h<3?1.3:2.3;for(let i=1;i<m;i++){const ax=P[i*3-3],az=P[i*3-2],bx=P[i*3],bz=P[i*3+1],ln=Math.hypot(bx-ax,bz-az);if(ln<.05)continue;
        // a segment is drawn by the cell its pieces lie in
        const dx=(bx-ax)/ln,dz=(bz-az)/ln,n=Math.max(1,Math.ceil(ln/8)),ang=(j)=>{ // direction at a corner: half way between both parts
          let ux,uz;if(j){if(i+1>=m)return[-dz,dx];ux=P[i*3+3]-bx;uz=P[i*3+4]-bz;}else{if(i<2)return[-dz,dx];ux=ax-P[i*3-6];uz=az-P[i*3-5];}const g=Math.hypot(ux,uz);if(g<.05)return[-dz,dx];ux/=g;uz/=g;let sx=ux+dx,sz=uz+dz;const w=Math.hypot(sx,sz);if(w<.6)return[-dz,dx];sx/=w;sz/=w;const k=1/Math.max(.55,sx*dx+sz*dz);return[-sz*k,sx*k];};const n0=ang(0),n1=ang(1);
        let pv=-1;for(let t=0;t<=n;t++){const f=t/n;let x=ax+(bx-ax)*f,z=az+(bz-az)*f;const mid=ax+(bx-ax)*(f-.5/n),miz=az+(bz-az)*(f-.5/n);const N=t===0?n0:t===n?n1:[-dz,dx];if(i===1&&t===0){x-=dx*1.5;z-=dz*1.5;}if(i===m-1&&t===n){x+=dx*1.5;z+=dz*1.5;}
          const c=cross(li,l,x,z,dx,dz),s=P[i*3-1]+ln*f,b=A.length/4;const far=l.h+pw+2.2,in0=c>9&&inner(li,x+dz*far,z-dx*far),in1=c>9&&inner(li,x-dz*far,z+dx*far);for(const ty of[0,1]){for(const e of[-1,1]){const w=l.h+(ty?((e<0?in0:in1)?.12:pw):0);A.push(x-X+N[0]*w*e,z-Z+N[1]*w*e,s,w*e);B.push(l.h,l.c,c,ty);}}
          if(t&&mid>=X&&mid<X+C&&miz>=Z&&miz<Z+C)for(const ty of[0,1]){const a=pv+ty*2,d=b+ty*2;I[ty].push(a,a+1,d,d,a+1,d+1);}pv=b;}}});
    if(!I[0].length)return null;const g=new T.BufferGeometry();g.setAttribute('aA',new T.BufferAttribute(new Float32Array(A),4));g.setAttribute('aB',new T.BufferAttribute(new Float32Array(B),4));g.setIndex([...I[1],...I[0]]);const o=new T.Mesh(g,this.m);o.frustumCulled=false;o.renderOrder=14000;this.c.scene.add(o);return {m:o,g,x:X,z:Z}; }
  update(W,alt,fr,eco) { const R=this.R,on=alt<R*.8&&eco<2,x0=Math.floor((W.x-R)/C),x1=Math.floor((W.x+R)/C),z0=Math.floor((W.z-R)/C),z1=Math.floor((W.z+R)/C);let best=null,bd=1e9;
    if(on)for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const k=i+','+j;if(this.cells.has(k)||!this.G.has(k))continue;const d=Math.hypot((i+.5)*C-W.x,(j+.5)*C-W.z);if(d<bd){bd=d;best=k;}}if(best&&bd<R+380)this.cells.set(best,this.build(best));this.left=!!best&&bd<R+380;
    const sp=this.sp||(this.sp=new T.Sphere());sp.radius=this.c.H?430:372;for(const[k,c]of this.cells){if(!c)continue;const x=c.x-W.x,z=c.z-W.z,d=Math.hypot(Math.max(0,Math.abs(x+256)-256),Math.max(0,Math.abs(z+256)-256));if(d>R+600){this.c.scene.remove(c.m);c.g.dispose();this.cells.delete(k);continue;}c.m.position.set(x,-W.y,z);c.m.updateMatrixWorld();sp.center.set(x+256,this.c.height(c.x+256,c.z+256)-W.y,z+256);c.m.visible=on&&d<R&&fr.intersectsSphere(sp);} }
  dispose() { for(const c of this.cells.values())c?.g.dispose();this.m.dispose(); }
}
