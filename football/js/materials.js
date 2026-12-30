// Фактуры: газон, бетон, фасады — картинки из textures/; ткань, кожа, волосы и мяч считаются прямо на видеокарте.
import * as THREE from '../lib/three.module.min.js';
// общие настройки погоды: влажность поля и свет в окнах
export const MOOD = { wet: { value: 0 }, night: { value: 0 }, raw: { value: 1 } }; // raw — альфа неба: 0, когда кадр идёт через js/post.js
const loader = new THREE.TextureLoader(), url = n => new URL(`../textures/${n}.jpg`, import.meta.url).href;
export function tex(n, color = true) { const t = loader.load(url(n)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; }
const NOISE = `float hs(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bump(vec3 N,vec3 P,float h,float face){vec3 a=dFdx(P),b=dFdy(P),r=cross(b,N),q=cross(N,a);float d=dot(a,r)*face;vec3 g=sign(d)*(dFdx(h)*r+dFdy(h)*q);return normalize(abs(d)*N-g);}
`;
const patch = (m, vert, vdecl, frag, uniforms = {}) => { m.onBeforeCompile = s => {
  Object.assign(s.uniforms, uniforms); s.vertexShader = vdecl + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert); s.fragmentShader = vdecl.replace(/attribute [^;]+;/g, '') + NOISE + frag.head + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (frag.color || '')).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (frag.rough || '')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (frag.glow || '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (frag.normal || ''));
}; m.customProgramCacheKey = () => frag.key; return m; };

// ---------- футболист: класс вершины aM — 0 кожа, 1 ткань, 2 волосы, 3 остальное ----------
export const bodyMaterial = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide, envMapIntensity: .8 }), 'vB=position;vM=aM;', 'attribute float aM;varying vec3 vB;varying float vM;\n', { key: 'body', head: '',
  color: `float mS=step(vM,.5),mC=step(.5,vM)*step(vM,1.5),mH=step(1.5,vM)*step(vM,2.5),px=length(fwidth(vB)),near=smoothstep(.006,.0012,px);
  vec3 wq=vB*vec3(8.,17.,8.);float wr=ns(wq+2.2*ns(vB*5.+3.));wr=1.-abs(wr*2.-1.);float fold=smoothstep(.1,1.,wr)*(1.-.45*smoothstep(.8,1.,wr))*(.35+.65*smoothstep(.16,.0,abs(vB.y-1.0))+.4*smoothstep(.12,.0,abs(vB.y-1.38))+.5*smoothstep(.12,.0,abs(vB.y-.68)));
  float knit=sin(vB.y*2300.)*sin((vB.x+vB.z)*2300.),strand=ns(vB*vec3(620.,70.,620.))*.6+ns(vB*vec3(230.,30.,230.))*.4,pore=ns(vB*900.),mott=ns(vB*38.)*.6+ns(vB*90.)*.4;
  vec3 cloth=diffuseColor.rgb*(.9+.13*fold+.05*knit*near)*(1.-.045*step(.0,sin(vB.x*62.))*step(1.05,vB.y));
  vec3 skin=diffuseColor.rgb*(.93+.1*mott+.05*(pore-.5)*near);skin=mix(skin,skin*vec3(1.1,.86,.82),smoothstep(.45,.8,mott)*.45);
  // живая кожа: румянец на щеках и носу, тёплый край на просвет; ткань светлее по краю; на гетрах и шортах следы газона
  float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);vec3 hp=vec3(abs(vB.x),vB.y,vB.z);float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1)),blush=smoothstep(.034,.0,length((hp-vec3(.05,1.627,.075))*vec3(1.,1.1,.7)))*.55+smoothstep(.022,.0,length(hp-vec3(0.,1.627,.112)))*.45;
  skin*=mix(vec3(1.),vec3(1.12,.8,.76),blush*(.35+.65*lum))*(1.-.1*smoothstep(.03,.0,length(hp-vec3(.034,1.667,.09))));skin+=skin*vec3(.55,.16,.08)*rim*.7;
  float low=smoothstep(.95,.1,vB.y),st=smoothstep(.56,.74,ns(vB*vec3(9.,6.,9.)+11.)*.65+ns(vB*34.)*.35)*low;cloth=mix(cloth,vec3(.075,.085,.03),st*.5);cloth*=1.-.12*smoothstep(.5,.75,ns(vB*vec3(5.,4.,5.)+31.))*step(1.02,vB.y);cloth+=cloth*rim*.45;
  cloth*=1.-.22*near*step(.5,sin((vB.x+vB.z)*900.)*.5+.5)*(smoothstep(.0015,.0,abs(vB.y-.905))+smoothstep(.0015,.0,abs(vB.y-.665)));
  vec3 hair=diffuseColor.rgb*(.55+.85*strand);hair+=hair*rim*.5;diffuseColor.rgb=skin*mS+cloth*mC+hair*mH+diffuseColor.rgb*step(2.5,vM);`,
  rough: 'roughnessFactor=mS*(.5+.14*pore-.1*smoothstep(.05,.0,length(hp-vec3(0.,1.705,.095))))+mC*.88+mH*.46+step(2.5,vM)*.38;',
  normal: 'float bh=mC*(fold*.0048+knit*.00012*near)+mS*(pore*.00022*near+mott*.0006)+mH*strand*.0022*smoothstep(.012,.002,px);normal=bump(normal,-vViewPosition,bh,faceDirection);' });

// ---------- мяч: швы между панелями, тиснение, цветные вставки ----------
export function ballMaterial(R) {
  const t = (1 + Math.sqrt(5)) / 2, c = [], v = (...a) => c.push(new THREE.Vector3(...a).normalize());
  for (const a of [-1, 1]) for (const b of [-t, t]) { v(0, a, b); v(a, b, 0); v(b, 0, a); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { for (const d of [-1, 1]) v(a, b, d); v(0, a / t, b * t); v(a / t, b * t, 0); v(b * t, 0, a / t); }
  return patch(new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: .42 }), 'vO=position;', 'varying vec3 vO;\n', { key: 'ball', head: 'uniform vec3 uC[32];\n',
    color: `vec3 bd=normalize(vO);float b1=-1.,b2=-1.;int bi=0;for(int i=0;i<32;i++){float k=dot(bd,uC[i])-(i<12?.018:0.);if(k>b1){b2=b1;b1=k;bi=i;}else if(k>b2)b2=k;}
    float seam=smoothstep(.0,.03,b1-b2),aw=smoothstep(.02,.004,fwidth(bd.x)+fwidth(bd.y));vec3 pc=bi<12?vec3(.02,.03,.13):vec3(.9);if(bi>=12&&bi%5==0)pc=vec3(.66,.02,.05);diffuseColor.rgb=pc*mix(.35,1.,seam)*(.95+.07*ns(bd*30.));`,
    normal: `normal=bump(normal,-vViewPosition,(seam*.0022+aw*ns(bd*150.)*.0003)*${(R / .11).toFixed(2)},1.);` }, { uC: { value: c } });
}

// ---------- газон: травинки, полосы стрижки, вытоптанные места ----------
const WORLD = ['vW=(modelMatrix*vec4(transformed,1.)).xyz;', 'varying vec3 vW;\n'];
const WEAR = 'float wear(vec2 p){float a=length((abs(p)-vec2(50.,0.))*vec2(.3,.22)),b=length((abs(p)-vec2(41.5,0.))*vec2(.9,.9)),c=length(p*vec2(.35,.35));return clamp(smoothstep(1.,.2,a)*.75+smoothstep(1.,.1,b)*.5+smoothstep(1.,.1,c)*.35,0.,1.);}\n';
export function grassMaterial() {
  const map = tex('grass'); return patch(new THREE.MeshStandardMaterial({ map, normalMap: tex('grass_n', false), normalScale: new THREE.Vector2(.9, .9), roughness: .93, envMapIntensity: .45 }), ...WORLD, { key: 'grass', head: 'uniform sampler2D uG;uniform float uWet;\n' + WEAR, rough: 'roughnessFactor=mix(roughnessFactor,.5+.3*big,uWet);',
    color: `float gd=length(vViewPosition),far=smoothstep(14.,60.,gd);vec2 gp=vW.xz;vec3 g2=texture2D(uG,mat2(.8,-.6,.6,.8)*gp/7.3).rgb;vec3 mean=vec3(.118,.162,.055);
    diffuseColor.rgb=mix(diffuseColor.rgb,mean*1.02,far*.62);diffuseColor.rgb*=mix(vec3(1.),g2/mean,.42*(1.-far*.6));
    float big=ns(vec3(gp*.09,1.))*.6+ns(vec3(gp*.35,4.))*.4,inp=step(abs(gp.x),52.5)*step(abs(gp.y),34.);float sw=sin(gp.x*3.14159/5.25),stripe=smoothstep(-.12,.12,sw+(ns(vec3(gp*3.,2.))-.5)*.16);
    // полосы видны оттого, что трава наклонена в разные стороны: с другого конца поля светлые и тёмные меняются местами
    vec3 vd=normalize(cameraPosition-vW);stripe=mix(.5,stripe,clamp(vd.z*2.2,-1.,1.));diffuseColor.rgb*=1.+.22*pow(1.-abs(vd.y),4.);
    diffuseColor.rgb*=mix(.92,mix(.82,1.18,stripe),inp)*(.82+.36*big)*vec3(.8,.86,.84);diffuseColor.rgb*=mix(vec3(1.),vec3(1.09,1.,.86),smoothstep(.45,.75,big)*.7);
    float wr=wear(gp)*smoothstep(.3,.72,ns(vec3(gp*1.6,7.))*.6+ns(vec3(gp*6.,9.))*.4)*inp;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.145,.075)*(.7+.6*ns(vec3(gp*22.,3.))),wr*.62);diffuseColor.rgb*=1.-.22*uWet;`, normal: '' }, { uG: { value: map }, uWet: MOOD.wet });
}
// Живая трава у ног в ближних камерах: травинки вокруг точки съёмки, одна сетка, качаются от ветра
export function grassBlades() {
  const N = 52000, S = 13, a = new Float32Array(N * 9), q = new Float32Array(N * 9); let r = 7; const R = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { const x = R() * S, z = R() * S, t = R() * 6.28, h = .014 + R() * .017, w = .0032 + R() * .002, lx = (R() - .5) * .022, lz = (R() - .5) * .022; for (let k = 0; k < 3; k++) { const j = i * 9 + k * 3, e = k === 2 ? 0 : k ? 1 : -1; a[j] = Math.cos(t) * w * e + (k === 2 ? lx : 0); a[j + 1] = k === 2 ? h : 0; a[j + 2] = Math.sin(t) * w * e + (k === 2 ? lz : 0); q[j] = x; q[j + 1] = z; q[j + 2] = R() ; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aP', new THREE.BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 9).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const u = { uWet: MOOD.wet, uO: { value: new THREE.Vector2() }, uT: { value: 0 } }, m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ roughness: .85, envMapIntensity: .45, side: THREE.DoubleSide }),
    `vec2 gc=mod(aP.xy-uO+${S / 2}.,${S}.)-${S / 2}.;float gk=smoothstep(${S / 2}.,${S / 2 - 3}.,length(gc));vH=position.y/.03;vR=aP.z;gc+=uO;transformed*=vec3(1.,gk,1.);transformed.x+=vH*.004*sin(uT*2.1+gc.x*1.7+gc.y);transformed.xz+=gc;transformed.y-=(1.-gk)*.03;vW=transformed;`.replace(/(\d\.\d)\./g, '$1'),
    'attribute vec3 aP;uniform vec2 uO;uniform float uT;varying vec3 vW;varying float vH;varying float vR;\n', { key: 'blades', head: 'uniform float uWet;\n', rough: 'roughnessFactor=mix(roughnessFactor,.4,uWet);', color: `vec3 bv=normalize(cameraPosition-vW);float bs=mix(.5,smoothstep(-.12,.12,sin(vW.x*3.14159/5.25)),clamp(bv.z*2.2,-1.,1.));
    diffuseColor.rgb=vec3(.1,.15,.045)*mix(.7,1.5,clamp(vH,0.,1.))*(.7+.6*fract(vR*7.))*mix(.82,1.18,bs)*mix(vec3(1.),vec3(1.35,1.1,.8),step(.93,vR));`, normal: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);' }, u));
  m.frustumCulled = false; m.receiveShadow = true; m.visible = false; return Object.assign(m, { at(x, z, t) { u.uO.value.set(x, z); u.uT.value = t; } });
}
// Мягкое затемнение под ногами и мячом: без него фигуры будто парят над полем
export function contactShade(n) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;void main(){float d=max(0.,1.-length(v));gl_FragColor=vec4(.01,.02,.0,d*d*.62);}' }), n);
  m.frustumCulled = false; m.position.y = 0; return m;
}
// краска разметки ложится на травинки, а не поверх них
export const paintMaterial = map => patch(new THREE.MeshStandardMaterial({ color: '#eceee6', roughness: .95, envMapIntensity: .4, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), ...WORLD, { key: 'paint', head: 'uniform sampler2D uG;\n',
  color: 'float pl=dot(texture2D(uG,vW.xz/1.6).rgb,vec3(.33,.5,.17))/.13;float pf=smoothstep(12.,45.,length(vViewPosition));diffuseColor.rgb*=mix(clamp(.5+.42*pl,.35,1.12),.9,pf)*(.9+.14*ns(vec3(vW.xz*2.,1.)));' }, { uG: { value: map } });
// картинка ложится на грани по размеру предмета, без растягивания; size — метров на одну плитку
export function boxMaterial(name, size, o = {}, roof = false) {
  const map = boxMaterial[name] ||= tex(name); return patch(new THREE.MeshStandardMaterial({ roughness: .85, envMapIntensity: .6, ...o }), 'vO=position;vN=normal;vS=modelMatrix[3].x*.37+modelMatrix[3].z*.11;', 'varying vec3 vO;varying vec3 vN;varying float vS;\n', { key: 'box' + name + size + roof, head: 'uniform sampler2D uG;uniform float uNight;\n',
    color: `vec3 an=abs(vN);vec2 buv=an.y>.6?vO.xz:an.x>.6?vO.zy:vO.xy;vec3 bt=texture2D(uG,buv/${size.toFixed(2)}).rgb;${roof ? 'if(an.y>.6)bt=vec3(.3);' : ''}diffuseColor.rgb*=bt*1.45*${name === 'panel' ? '(.93+.1*ns(vec3(buv.x*1.4,buv.y*.1,5.)))' : '(.8+.26*ns(vec3(buv*.35,2.))+.1*ns(vec3(buv.x*2.2,buv.y*.12,5.)))'};float glass=smoothstep(.06,.0,bt.r-bt.b)*smoothstep(.45,.2,bt.r);`, rough: roof ? 'roughnessFactor=mix(roughnessFactor,.12,glass);' : '', glow: roof ? 'vec2 wb=buv/3.,wc=floor(wb),wf=abs(fract(wb)-vec2(.5,.5));float wa=min(.25,max(fwidth(wb.x),fwidth(wb.y))*.6+.02),wid=hs(vec3(wc,floor(vN.x*3.+vN.z*7.+.5)+floor(vS*8.+.5))),win=smoothstep(.3+wa,.3-wa,wf.x)*smoothstep(.31+wa,.31-wa,wf.y)*step(an.y,.6);totalEmissiveRadiance+=uNight*win*smoothstep(.7,.72,wid)*mix(vec3(1.,.62,.28),vec3(.8,.86,1.),step(.94,wid))*(.25+.55*fract(wid*37.));' : '' }, { uG: { value: map }, uNight: MOOD.night });
}
// Ряды кресел: щели между сиденьями, выгоревший и свежий пластик; вдали рисунок сходит на ровный цвет
export const seatMaterial = (color, k) => patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(k), roughness: .5, envMapIntensity: .55 * k }), 'vO=position;', 'varying vec3 vO;\n', { key: 'seat', head: '',
  color: 'float su=vO.x/.62,sf=smoothstep(.45,.08,fwidth(su)),sc=abs(fract(su)-.5),gap=smoothstep(.40,.46,sc);diffuseColor.rgb*=mix(1.,(.78+.4*hs(vec3(floor(su),floor(vO.z*9.),3.)))*(1.-.75*gap)*(1.-.35*smoothstep(.32,.1,sc)*smoothstep(.05,.2,vO.y)),sf)*mix(.86,1.,sf)*(.7+.3*smoothstep(-.2,.12,vO.y));' });
// Крона дерева: сотни мазков листвы, снизу темнее, сверху освещённые
export function treeMaterial() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let r = 11; const R = () => (r = r * 16807 % 2147483647) / 2147483647;
  g.strokeStyle = '#2b241c'; g.lineCap = 'round'; for (const [x, y, w] of [[128, 90, 9], [92, 120, 5], [165, 112, 5], [110, 70, 4], [150, 62, 4]]) { g.lineWidth = w; g.beginPath(); g.moveTo(128, 256); g.quadraticCurveTo(128, 185, x, y); g.stroke(); }
  const puffs = Array.from({ length: 17 }, () => { const a = R() * 6.28, d = Math.sqrt(R()); return [128 + Math.cos(a) * d * 78, 98 + Math.sin(a) * d * 66, 24 + R() * 20]; }).sort((a, b) => b[1] - a[1]);
  for (const [px, py, pr] of puffs) for (let i = 0; i < 230; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * pr, x = px + Math.cos(a) * d, y = py + Math.sin(a) * d * .82, k = Math.max(0, Math.min(1, .5 - (y - py) / pr * .42 - (y - 98) / 260)) * (.75 + R() * .5); g.fillStyle = `rgb(${28 + 88 * k | 0},${42 + 104 * k | 0},${20 + 36 * k | 0})`; g.beginPath(); g.ellipse(x, y, 1.4 + R() * 2.2, 1 + R() * 1.3, R() * 3.1, 0, 6.3); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return patch(new THREE.MeshStandardMaterial({ map: t, alphaTest: .42, side: THREE.DoubleSide, roughness: 1, envMapIntensity: .5 }), '', '', { key: 'tree', head: 'uniform float uNight;\n', color: 'diffuseColor.rgb*=1.-.72*uNight;', normal: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);' }, { uNight: MOOD.night });
}
// Отражённый свет неба: material.envMap для всей сцены
export function lightFromSky(renderer, scene, env) { const p = new THREE.PMREMGenerator(renderer); scene.userData.env?.dispose(); const t = scene.userData.env = p.fromScene(env, .02, 1, 900); scene.environment = t.texture; p.dispose(); }
export function studioLight() { // студия меню: тёмная комната с тремя световыми панелями
  const s = new THREE.Scene(), add = (c, k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: '#2b3352', side: THREE.BackSide }))); add('#fff3e2', 9, 5, 7, -7, 5, 7); add('#dfe8ff', 4, 4, 8, 9, 3, 3); add('#ff8b98', 4, 3, 8, 6, 3, -9); add('#8a8fa6', 1, 18, 18, 0, -8, 0); return s;
}
