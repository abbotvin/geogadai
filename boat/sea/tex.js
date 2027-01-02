// Boat materials made on the graphics chip: teak, mahogany, carbon, vinyl, gelcoat, rope, rubber... colour + roughness and a normal map each.
import * as T from '../three.module.min.js';
import {Pass, rt} from '../js/atmo.js';
const N = `precision highp float;in vec2 vUv;out vec4 o;uniform vec2 uE;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+71.7));}
float vn(vec2 u,vec2 n){u*=n;vec2 i=floor(u),f=fract(u);f=f*f*(3.-2.*f);
#define M(a) h1(mod(i+a,n))
return mix(mix(M(vec2(0)),M(vec2(1,0)),f.x),mix(M(vec2(0,1)),M(vec2(1)),f.x),f.y);}
float fb(vec2 u,vec2 n){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(u,n);n*=2.;a*=.5;}return s/.97;}
vec2 wo(vec2 u,float n){u*=n;vec2 i=floor(u),f=fract(u);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y),c=h2(mod(i+g,n)),d=g+c-f;float l=length(d);if(l<a){b=a;a=l;}else b=min(b,l);}return vec2(a,b);}
`;
// every entry: h(uv) relief 0..1, c(uv,h) colour and roughness; m = metres a tile covers, k = relief strength
export const DEF = {
  teak: {m:.72, k:1.1, s:`float pl(vec2 u){float x=fract(u.x*12.);return smoothstep(.0,.05,x)*smoothstep(1.,.95,x);}
float hh(vec2 u){float i=floor(u.x*12.);float g=fb(vec2(u.x+i*.13,u.y+h1(vec2(i,3.))),vec2(190.,5.)),p=pl(u);return mix(.18,.72+g*.22,p);}
vec4 cc(vec2 u,float h){float i=floor(u.x*12.),r=h1(vec2(i,9.));vec2 v=vec2(u.x+i*.13,u.y+h1(vec2(i,3.)));float g=fb(v,vec2(190.,5.)),g2=fb(v,vec2(48.,2.)),w=fb(u,vec2(3.));vec3 c=mix(vec3(.30,.175,.085),vec3(.52,.345,.19),g*.65+g2*.4);c*=.82+.32*r;c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.05,1.,.93),.18+.25*w);c*=1.-.35*smoothstep(.62,.72,fb(v,vec2(320.,9.)));float p=pl(u);c=mix(vec3(.013,.013,.014),c,p);return vec4(c,mix(.55,.62+.2*g,p));}`},
  maho: {m:1.05, k:.10, s:`float hh(vec2 u){return .5+.5*fb(u,vec2(3.,2.));}
vec4 cc(vec2 u,float h){float n=9.,i=floor(u.x*n),x=fract(u.x*n),r=h1(vec2(i,4.));vec2 v=vec2(u.x+i*.217,u.y*1.+r);float wv=fb(v,vec2(7.,3.))-.5;vec2 q=v+vec2(wv*.035,0.);float g=fb(q,vec2(150.,3.)),f=fb(q,vec2(420.,14.)),b=.5+.5*sin((v.y*26.+wv*9.)*6.2831853*.0+fb(v,vec2(5.,26.))*9.),d=fb(q,vec2(36.,2.));vec3 c=mix(vec3(.095,.022,.007),vec3(.40,.125,.036),g*.55+d*.45);c*=.80+.42*b*smoothstep(.2,.8,fb(v,vec2(4.,6.)));c*=1.-.55*smoothstep(.6,.75,f);c*=.78+.4*r;float s=smoothstep(.0,.028,x)*smoothstep(1.,.972,x);c=mix(vec3(.62,.56,.42),c,s);return vec4(c,.34);}`},
  carbon: {m:.115, k:.55, s:`float tw(vec2 u,out float dr){vec2 q=u*24.,c=floor(q),f=fract(q);float k=mod(c.x+c.y,4.);dr=step(k,1.5);float t=dr>.5?f.y:f.x;return sin(t*3.14159);}
float hh(vec2 u){float d;float a=tw(u,d);vec2 q=u*24.;float fi=d>.5?fract(q.y*7.):fract(q.x*7.);return a*.75+.12*abs(fi-.5);}
vec4 cc(vec2 u,float h){float d;float a=tw(u,d);vec2 q=u*24.*7.;float n=h1(floor(d>.5?vec2(q.x*.1,q.y):vec2(q.x,q.y*.1)));vec3 c=vec3(.017,.018,.020)*(.55+.9*a)*(d>.5?1.5:.72)*(.8+.5*n);return vec4(c,.38+.15*n);}`},
  vinyl: {m:.4, k:.9, s:`float hh(vec2 u){vec2 w=wo(u,70.);float g=smoothstep(.0,.28,w.y-w.x);return .55+.25*g+.2*fb(u,vec2(6.));}
vec4 cc(vec2 u,float h){float n=fb(u,vec2(5.));return vec4(vec3(.86+.1*n)*(.86+.16*smoothstep(.55,.8,h)),.50+.18*n);}`},
  quilt: {m:.6, k:2.6, s:`vec2 dm(vec2 u){vec2 q=vec2(u.x+u.y,u.x-u.y)*5.;return abs(fract(q)-.5)*2.;}
float st(vec2 u){vec2 q=vec2(u.x+u.y,u.x-u.y)*5.,f=abs(fract(q)-.5);float a=0.;a=max(a,step(.452,f.x)*step(f.x,.474)*step(.38,fract(q.y*11.)));a=max(a,step(.452,f.y)*step(f.y,.474)*step(.38,fract(q.x*11.)));return a;}
float hh(vec2 u){vec2 d=dm(u);float e=max(d.x,d.y);vec2 w=wo(u,96.);return (1.-pow(e,5.))*.82+.05*smoothstep(0.,.3,w.y-w.x)+.10*st(u);}
vec4 cc(vec2 u,float h){vec2 d=dm(u);float n=fb(u,vec2(5.)),s=st(u);vec3 c=vec3(.86+.1*n)*mix(1.,.55,smoothstep(.93,1.,max(d.x,d.y)));return vec4(mix(c,vec3(1.),s*.6),mix(.48+.16*n,.8,s));}`},
  gel: {m:1.4, k:.07, s:`float hh(vec2 u){return .5+.32*fb(u,vec2(60.))+.5*fb(u,vec2(9.));}
vec4 cc(vec2 u,float h){float n=fb(u,vec2(4.)),s=smoothstep(.60,.78,fb(u+.3,vec2(26.)));float sc=smoothstep(.985,1.,sin((u.x*.7+u.y+vn(u,vec2(9.))*.06)*620.))*smoothstep(.55,.7,fb(u,vec2(7.)));return vec4(vec3(.95+.05*n)*(1.-.05*s),.16+.16*n+.10*s+.12*sc);}`},
  skid: {m:.16, k:1.5, s:`float hh(vec2 u){vec2 q=u*16.;q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-.5;f=abs(f);float d=f.x+f.y*.9;return smoothstep(.46,.30,d)*.9+.06*fb(u,vec2(40.));}
vec4 cc(vec2 u,float h){float n=fb(u,vec2(4.));return vec4(vec3(.93)*(1.-.22*(1.-h)*(.5+n)),.62-.12*h);}`},
  eva: {m:.5, k:1.2, s:`float ln(vec2 u){float x=fract(u.x*8.);return smoothstep(.0,.045,x)*smoothstep(1.,.955,x);}
float hh(vec2 u){float t=ln(u);float br=vn(u,vec2(300.,40.));return mix(.1,.8+.2*br,t);}
vec4 cc(vec2 u,float h){float t=ln(u),n=fb(u,vec2(5.)),b=vn(u,vec2(240.,30.));vec3 c=mix(vec3(.02),vec3(.20,.205,.21)*(.8+.35*b)*(.9+.2*n),t);return vec4(c,.88);}`},
  rubber: {m:.9, k:.34, s:`float hh(vec2 u){vec2 q=u*150.;float wr=1.-abs(fb(u,vec2(5.,9.))*2.-1.);return .5+.035*(sin(q.x*6.2831853)*sin(q.y*6.2831853))+.12*fb(u,vec2(70.))+.55*pow(wr,5.)*smoothstep(.45,.75,fb(u+.7,vec2(3.)));}
vec4 cc(vec2 u,float h){float n=fb(u,vec2(5.)),s=smoothstep(.55,.8,fb(u+.4,vec2(14.))),sc=smoothstep(.965,1.,sin((u.x*.35+u.y+vn(u,vec2(6.))*.12)*190.))*smoothstep(.56,.72,fb(u+.2,vec2(6.))),d=smoothstep(.45,.8,fb(u,vec2(3.,8.)));return vec4(vec3(.88+.14*n)*(1.-.12*s)*mix(vec3(1.),vec3(.90,.87,.80),d*.55)*(1.+.35*sc),.50+.24*n+.12*s-.08*sc);}`},
  steel: {m:.3, k:.12, s:`float hh(vec2 u){return fb(u,vec2(4.,220.));}
vec4 cc(vec2 u,float h){float n=fb(u,vec2(6.,40.));return vec4(vec3(.93),.12+.16*n);}`},
  plast: {m:.22, k:.75, s:`float hh(vec2 u){vec2 w=wo(u,44.);return .4+.4*smoothstep(0.,.4,w.x)+.2*fb(u,vec2(30.));}
vec4 cc(vec2 u,float h){float n=fb(u,vec2(5.));return vec4(vec3(.85+.2*n),.55+.2*n);}`},
  rope: {m:.05, k:3., s:`float hh(vec2 u){float a=fract(u.x*2.+u.y*3.);return sin(a*3.14159)*.85+.15*sin(fract(u.x*2.*7.-u.y*9.)*3.14159);}
vec4 cc(vec2 u,float h){float a=floor(mod(u.x*2.+u.y*3.,3.));return vec4(mix(vec3(.75,.73,.68),vec3(.05,.09,.25),step(1.5,a))*(.35+.75*h),.85);}`},
  // painted steel plates: weld seams, dents between the frames, rust weeping from the edges
  hullp: {m:3.2, k:.5, s:`float sm(vec2 u){vec2 q=u*vec2(2.,4.);q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5)*vec2(1.6,.8);return max(smoothstep(.012,.004,.8-f.x),smoothstep(.012,.004,.4-f.y));}
float hh(vec2 u){vec2 q=u*vec2(2.,4.);q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q*vec2(4.,1.))-.5);return .5+.25*sm(u)*(.8+.4*vn(u,vec2(220.)))-.10*(1.-pow(max(f.x,f.y)*2.,4.))+.05*fb(u,vec2(90.));}
vec4 cc(vec2 u,float h){float n=fb(u,vec2(6.)),s=sm(u);float r1=0.;for(int i=0;i<3;i++){float d=float(i)*.022;r1=max(r1,sm(u+vec2(0.,d))*(1.-float(i)*.3));}float st=smoothstep(.56,.80,fb(vec2(u.x*1.,u.y*.12),vec2(46.,8.)))*smoothstep(.42,.70,fb(u+.31,vec2(5.)));float ch=smoothstep(.70,.76,fb(u+.7,vec2(17.)))*smoothstep(.46,.62,n);float ru=clamp(st*.62+ch*.9+r1*.45*smoothstep(.45,.7,fb(u,vec2(9.))),0.,1.);vec3 c=vec3(.84+.18*n);c=mix(c,vec3(.36,.135,.045)*(.7+.7*fb(u,vec2(60.))),ru*.85);return vec4(c,mix(.42+.18*n,.95,ru));}`},
  net: {m:.5, k:2.4, s:`float hh(vec2 u){vec2 q=vec2(u.x+u.y,u.x-u.y)*14.;vec2 f=abs(fract(q+.06*vec2(vn(u,vec2(20.)),vn(u+.5,vec2(20.))))-.5);float a=1.-smoothstep(.0,.16,.5-max(f.x,f.y));vec2 q2=vec2(u.x-u.y,u.x+u.y)*11.+.37;vec2 g=abs(fract(q2)-.5);return max(a,.6*(1.-smoothstep(0.,.14,.5-max(g.x,g.y))));}
vec4 cc(vec2 u,float h){return vec4(vec3(.25+.9*h)*(.8+.4*fb(u,vec2(8.))),.9);}`},
  // sail cloth: panels sewn together, thread, creases
  cloth: {m:2.4, k:.35, s:`float hh(vec2 u){float y=fract(u.y*2.+u.x*.0),s=smoothstep(.010,.004,abs(y-.02))+smoothstep(.010,.004,abs(y-.05));return .5+.3*s+.12*fb(u,vec2(5.,14.))+.03*sin(u.x*1900.)*sin(u.y*1900.);}
vec4 cc(vec2 u,float h){float y=fract(u.y*2.),k=smoothstep(.0,.01,y)*smoothstep(.07,.06,y),n=fb(u,vec2(4.,9.));return vec4(vec3(.93+.07*n)*(1.-.10*k)*(1.-.18*smoothstep(.012,.0,abs(y-.035))),.78);}`},
  drop: {m:.42, k:1.6, s:`float hh(vec2 u){float h=0.;for(int i=0;i<3;i++){float n=i==0?16.:i==1?34.:70.;vec2 q=u*n,c=floor(q),f=fract(q)-.5;vec2 r=h2(mod(c+float(i)*13.,n));float s=(.10+.30*r.x*r.x);vec2 d=f-(h2(mod(c+5.+float(i)*13.,n))-.5)*(1.-2.*s);d.y*=.86;float l=length(d)/s;if(r.y>.42&&l<1.)h=max(h,sqrt(1.-l*l)*s*(i==0?1.8:i==1?1.:.55));}return h;}
vec4 cc(vec2 u,float h){return vec4(vec3(smoothstep(.0,.05,h)),h);}`}
};
export function make(r, size, names = Object.keys(DEF)) { const o = {}; for (const n of names) { const d = DEF[n], O = {type:T.UnsignedByteType, wrapS:T.RepeatWrapping, wrapT:T.RepeatWrapping, minFilter:T.LinearMipmapLinearFilter, generateMipmaps:true}, a = rt(size, size, O), b = rt(size, size, O); a.texture.generateMipmaps = b.texture.generateMipmaps = true; a.texture.anisotropy = b.texture.anisotropy = 8;
  new Pass(N + d.s + `void main(){vec4 c=cc(vUv,hh(vUv));o=vec4(sqrt(clamp(c.rgb,0.,1.)),c.a);}`, {}).run(r, a);
  new Pass(N + d.s + `void main(){float e=1./${size}.;float a=hh(vUv-vec2(e,0.)),b=hh(vUv+vec2(e,0.)),c=hh(vUv-vec2(0.,e)),d=hh(vUv+vec2(0.,e));vec3 n=normalize(vec3((a-b)*${(d.k * size / 1024 * 6).toFixed(3)},(c-d)*${(d.k * size / 1024 * 6).toFixed(3)},1.));o=vec4(n*.5+.5,hh(vUv));}`, {}).run(r, b); o[n] = {map:a.texture, nrm:b.texture, m:d.m, a, b}; } return o; }
export class Mats { constructor(r, lite) { this.r = r; this.sz = lite ? 512 : 1024; this.all = []; this.t = make(r, this.sz, ['drop']); this.u = {uWt:{value:.35}, tDr:{value:this.t.drop.nrm}, uTi:{value:0}}; }
  // textures of a material are painted when the first boat needs them and go away with the last one
  fit(root) { root.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) { const q = m.userData.tx; if (!q) continue; const t = this.t[q.k] ||= make(this.r, this.sz, [q.k])[q.k]; if (q.a && m.map !== t.map) m.map = t.map; if (q.b && m.normalMap !== t.nrm) m.normalMap = t.nrm; } }); }
  free(roots) { const S = new Set(['drop']); for (const r of roots) r.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) if (m.userData.tx) S.add(m.userData.tx.k); }); for (const k of Object.keys(this.t)) if (!S.has(k)) { const t = this.t[k]; for (const m of this.all) if (m.userData.tx.k === k) { if (m.userData.tx.a) m.map = null; if (m.userData.tx.b) m.normalMap = null; } t.a.dispose(); t.b.dispose(); delete this.t[k]; } }
  // k: texture name; o: MeshPhysicalMaterial settings; wet: beads of water gather on it
  get(k, o = {}, wet = 0, scale = 1, ns = 1) { const {glass, ...oo} = o, t = DEF[k], m = new T.MeshPhysicalMaterial({roughness:1, metalness:0, ...oo}); if (t) { m.normalScale.set(ns, ns); const a = !('map' in oo), b = !('normalMap' in oo); if (a || b) { m.userData.tx = {k, a, b}; this.all.push(m); } } const U = this.u, s = t ? 1 / t.m / scale : 1; m.onBeforeCompile = p => { Object.assign(p.uniforms, U, {uSc:{value:s}, uWk:{value:wet}});
      p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAo;varying float vAo,vNy;varying vec2 vQ;uniform float uSc;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvAo=aAo;vQ=uv;vNy=normal.y;\n#ifdef USE_MAP\nvMapUv=uv*uSc;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv=uv*uSc;\n#endif');
      p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo,vNy;varying vec2 vQ;uniform float uWt,uWk,uTi;uniform sampler2D tDr;float rgA=1.,bead=0.;vec2 bn=vec2(0.);')
        .replace('#include <map_fragment>', `#ifdef USE_MAP\nvec4 sd=texture2D(map,vMapUv);sd.rgb*=sd.rgb;rgA=sd.a;diffuseColor.rgb*=sd.rgb;\n#endif\nfloat wk=uWk*uWt${glass ? '' : '*smoothstep(.34,.56,vAo)*smoothstep(-.6,-.15,vNy)'};if(wk>.01){vec4 d1=texture2D(tDr,vQ/.42);float k=smoothstep(1.02-wk,1.12-wk,d1.a*2.2+texture2D(tDr,vQ/3.7).a*.5+.35);bead=k*step(.02,d1.a)*(1.-.88*metalness);bn=(d1.xy*2.-1.)*bead;}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*rgA,.03,1.);roughnessFactor=mix(roughnessFactor,mix(.05,.16,metalness),bead);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(bead>.0){vec3 tx=normalize(dFdx(-vViewPosition)+1e-7),ty=normalize(cross(normal,tx));normal=normalize(normal+(tx*bn.x+ty*bn.y)*mix(.9,.28,metalness));}')
        .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nif(bead>.0)clearcoatNormal=normal;\n#endif')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{float a=clamp(vAo,0.,1.);reflectedLight.indirectDiffuse*=a*a*.35+a*.65;reflectedLight.indirectSpecular*=mix(a,1.,.08);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=mix(a,1.,.08);\n#endif\n}'); if (glass) p.fragmentShader = p.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n{vec3 V=normalize(vViewPosition);float f=.04+.96*pow(1.-abs(dot(normal,V)),5.);float a=clamp(diffuseColor.a+f*.9+bead*.10,.01,1.);gl_FragColor=vec4((totalDiffuse*(diffuseColor.a+bead*.10)+min(totalSpecular+totalEmissiveRadiance,vec3(6.))*${glass > 1 ? '1.' : '.6'})/a,a);}`); };
    m.customProgramCacheKey = () => k + wet + (glass ? 'g' : ''); return m; } }
