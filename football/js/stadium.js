// Поле 105×68 м и городской стадион вокруг него. Длина — ось X, ширина — ось Z.
import * as THREE from '../lib/three.module.min.js';
import { MOOD, grassBlades, grassMaterial, paintMaterial, boxMaterial, seatMaterial, treeMaterial } from './materials.js';

export const L = 105, W = 68;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const merge2 = ([a, b]) => { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['uv', 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute([...a.toNonIndexed().attributes[k].array, ...b.toNonIndexed().attributes[k].array], n)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(12).fill([0, 1, 0]).flat(), 3)); return g; };
export function buildStadium(light = false) {
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#cfdde8', 70, 330);
  // небо
  const col = c => ({ value: new THREE.Color(c) }), U = { cH: col('#dde8f0'), cT: col('#94b8da'), cC: col('#fcfcfc'), cS: col('#fff0cc'), cl: { value: .5 }, st: { value: 0 }, mn: { value: 0 }, raw: MOOD.raw };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), new THREE.ShaderMaterial({ uniforms: U,
    side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform vec3 cH,cT,cC,cS;uniform float cl,st,mn,raw;float h(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}
    float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){vec3 d=normalize(p);float y=max(d.y,0.);vec3 c=mix(cH,cT,pow(y,.6));c+=st*step(.9975,h(floor(d.xy*220.)+floor(d.z*220.)))*step(.05,y)*.6;
    vec2 q=d.xz/(y+.12)*1.6;float k=n(q)*.5+n(q*2.1)*.27+n(q*4.3)*.15+n(q*9.)*.08;c=mix(c,cC*(.82+.3*k),smoothstep(1.02-cl,1.3-cl,k)*smoothstep(.02,.2,y)*.88);
    if(mn>0.){float q=dot(d,normalize(vec3(.86,.40,-.32)));c+=mn*(vec3(.95,.95,.88)*smoothstep(.99955,.9997,q)*(.75+.25*n(d.yz*90.))+vec3(.10,.12,.18)*pow(max(q,0.),260.));}
    c+=cS*pow(max(dot(d,normalize(vec3(-.5,.62,.45))),0.),300.);c+=cS*(.10*pow(max(dot(d,normalize(vec3(-.5,.62,.45))),0.),9.)+.22*pow(max(dot(d,normalize(vec3(-.5,.62,.45))),0.),60.));gl_FragColor=vec4(c,raw);}`,
    transparent: false, blending: THREE.NoBlending })); scene.add(sky); const env = new THREE.Scene(), low = new THREE.Mesh(new THREE.CircleGeometry(590, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4c5a38' })), ground = low.material; low.position.y = -2; env.add(sky.clone(), low);
  const hemi = new THREE.HemisphereLight('#e6eefa', '#6b7a58', 1.05), lamps = []; scene.add(hemi);
  const halo = new THREE.SpriteMaterial({ map: canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.12, 'rgba(225,235,255,.4)'); r.addColorStop(.35, 'rgba(210,225,255,.11)'); r.addColorStop(.65, 'rgba(200,220,255,.025)'); r.addColorStop(1, 'rgba(200,220,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, fog: false, transparent: true, opacity: 0 });
  const sun = new THREE.DirectionalLight('#ffeccf', 3.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 180 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  // газон одним полотном: травинки, полосы стрижки и вытоптанные места рисует материал
  const grass = grassMaterial();
  const plane = (x0, x1, z0, z1, y, color, tile) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    const p = g.attributes.position, u = g.attributes.uv; if (tile) for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
    const m = new THREE.Mesh(g, tile ? grass : new THREE.MeshStandardMaterial({ color, roughness: .95 })); m.receiveShadow = true; scene.add(m); return m;
  };
  plane(-300, 300, -300, 300, -.08, '#7d8b78');
  plane(-L / 2 - 9, L / 2 + 9, -W / 2 - 7, W / 2 + 7, -.02, '', 1.6);

  // разметка по правилам ФИФА, линия 12 см
  const white = paintMaterial(grass.map), T = .12;
  const put = g => { g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, white); m.position.y = .012; m.receiveShadow = true; scene.add(m); return m; };
  const line = (x0, z0, x1, z1) => { const m = put(new THREE.PlaneGeometry(Math.abs(x1 - x0) + T, Math.abs(z1 - z0) + T)); m.position.x = (x0 + x1) / 2; m.position.z = (z0 + z1) / 2; };
  const arc = (x, z, r, a, len) => { const m = put(new THREE.RingGeometry(r - T / 2, r + T / 2, 64, 1, a, len)); m.position.x = x; m.position.z = z; };
  const dot = (x, z) => { const m = put(new THREE.CircleGeometry(.14, 20)); m.position.x = x; m.position.z = z; };
  const X = L / 2, Z = W / 2;
  line(-X, -Z, X, -Z); line(-X, Z, X, Z); line(-X, -Z, -X, Z); line(X, -Z, X, Z); line(0, -Z, 0, Z); arc(0, 0, 9.15, 0, Math.PI * 2); dot(0, 0);
  for (const s of [-1, 1]) {
    for (const [d, h] of [[16.5, 20.16], [5.5, 9.16]]) { line(s * X, -h, s * (X - d), -h); line(s * X, h, s * (X - d), h); line(s * (X - d), -h, s * (X - d), h); }
    dot(s * (X - 11), 0); const a = Math.acos(5.5 / 9.15); arc(s * (X - 11), 0, 9.15, s > 0 ? Math.PI - a : -a, a * 2);
    for (const k of [-1, 1]) {
      arc(s * X, k * Z, 1, s > 0 ? (k > 0 ? Math.PI / 2 : Math.PI) : (k > 0 ? 0 : -Math.PI / 2), Math.PI / 2);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.5, 6), white); pole.position.set(s * X, .75, k * Z); pole.castShadow = true; scene.add(pole);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(.42, .3), new THREE.MeshStandardMaterial({ color: '#d8152a', side: THREE.DoubleSide })); fl.position.set(s * X + .22, 1.34, k * Z); scene.add(fl);
    }
    goal(scene, s, X);
  }

  let cup = 'SOCKER DREAM'; const texs = [];
  const drawBoards = (g, w, h) => {
    const c = [['#d8152a', '#fff', cup], ['#fff', '#101c46', 'ФУТБОЛЬНЫЙ ТУРНИР'], ['#101c46', '#fff', cup], ['#fff', '#d8152a', 'ПУТЬ К 123']];
    c.forEach(([b, f, t], i) => { g.fillStyle = b; g.fillRect(i * w / 4, 0, w / 4, h); g.fillStyle = f; g.font = 'italic 900 48px "Sofia Sans Extra Condensed","Arial Narrow",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, (i + .5) * w / 4, h / 2 + 3); });
  };
  const boards = canvasTex(2048, 64, drawBoards); boards.wrapS = THREE.RepeatWrapping;
  const setCup = n => { cup = n.toUpperCase(); drawBoards(boards.image.getContext('2d'), 2048, 64); texs.forEach(t => t.needsUpdate = true); };
  const board = (len, x, z, ry) => {
    const t = boards.clone(); t.repeat.x = Math.round(len / 27) || 1; t.needsUpdate = true; texs.push(t);
    const side = new THREE.MeshStandardMaterial({ color: '#101c46' }), m = new THREE.Mesh(new THREE.BoxGeometry(len, .9, .12), [side, side, side, side, new THREE.MeshStandardMaterial({ map: t, roughness: .5 }), side]);
    m.position.set(x, .45, z); m.rotation.y = ry; m.castShadow = true; scene.add(m);
  };
  for (const s of [-1, 1]) board((L + 2) / 2, s * (3 + (L + 2) / 4), -Z - 5, 0); // проход для команд
  board(L + 8, 0, Z + 5, Math.PI); board(W + 6, -X - 7, 0, Math.PI / 2); board(W + 6, X + 7, 0, -Math.PI / 2);

  // трибуны со зрителями
  const seats = [], concrete = boxMaterial('concrete', 4, { color: '#b4b8bd', roughness: .95 }), navy = boxMaterial('panel', 3, { color: '#1a2b68', roughness: .55 }), steel = boxMaterial('panel', 3, { color: '#dfe4ea', roughness: .42, side: THREE.DoubleSide });
  const shades = [1, .86, .72, .6].map(k => ({ c: boxMaterial('concrete', 4, { color: new THREE.Color('#a3a7ab').multiplyScalar(k), roughness: .95 }), a: seatMaterial('#1a2b68', k), b: seatMaterial('#d5dae0', k) }));
  const stand = (len, rows, cx, cz, ry, roof) => {
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; scene.add(g);
    for (let r = 0; r < rows; r++) {
      const sh = shades[roof ? Math.min(3, r / rows * 4.4 | 0) : 0], y = 1.1 + r * .46, z = -r * .85, s = new THREE.Mesh(new THREE.BoxGeometry(len, y, .85), sh.c); s.position.set(0, y / 2, z); g.add(s);
      const back = new THREE.Mesh(new THREE.BoxGeometry(len, .4, .06), r % 6 === 5 ? sh.b : sh.a); back.position.set(0, y + .3, z - .3); g.add(back);
    }
    g.updateMatrixWorld(true);
    for (let r = 0; r < rows; r++) for (let x = -len / 2 + .5; x < len / 2 - .4; x += .62) { if (Math.abs(((x + 200) % 17) - 8) < .7 || Math.random() > (light ? .5 : .74)) continue; seats.push([g.localToWorld(V(x, 1.1 + r * .46, -r * .85)), ry, roof ? 1 - .42 * r / rows : 1]); }
    if (roof) {
      const top = 1.1 + rows * .46 + 4.5, m = new THREE.Mesh(new THREE.BoxGeometry(len + 2, .3, rows * .85 + 3), steel); m.position.set(0, top, -rows * .42 + .5); m.rotation.x = .06; g.add(m);
      const e = new THREE.Mesh(new THREE.BoxGeometry(len + 2, .9, .2), new THREE.MeshStandardMaterial({ color: '#d8152a' })); e.position.set(0, top - .1, 2); g.add(e);
      for (let x = -len / 2; x <= len / 2; x += len / 6) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, top, 8), steel); c.position.set(x, top / 2, -rows * .85); g.add(c); }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len + 2, top, .3), navy); wall.position.set(0, top / 2, -rows * .85 - .6); g.add(wall);
    }
  };
  stand(46.6, 20, -26.8, -Z - 9, 0, true); stand(46.6, 20, 26.8, -Z - 9, 0, true); tunnel(scene, -Z - 8.6, navy, steel); stand(104, 12, 0, Z + 9.5, Math.PI, false); stand(62, 15, -X - 11, 0, Math.PI / 2, true); stand(62, 15, X + 11, 0, -Math.PI / 2, true);
  // Зрители: туловище с руками, голова, волосы, ноги. Приглушённые цвета и медленное покачивание, чтобы трибуны не рябили
  const time = { value: 0 }, sway = m => { m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5);transformed.x+=sin(uT*(.5+ph*.5)+ph*6.28)*.025*position.y;vL=smoothstep(-.1,.75,position.y);').replace('void main', 'varying float vL;\nvoid main'); s.fragmentShader = s.fragmentShader.replace('void main', 'varying float vL;\nvoid main').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.42,1.04,vL);'); }; return m; };
  const merge = list => { const P = [], N = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; };
  const part = (g, x, y, z, rx = 0, rz = 0) => g.rotateX(rx).rotateZ(rz).translate(x, y, z), box = (a, b, c) => new THREE.BoxGeometry(a, b, c), n = seats.length;
  const crowd = [], inst = g => { const m = new THREE.InstancedMesh(g, sway(new THREE.MeshLambertMaterial()), n); scene.add(m); crowd.push(m); return m; };
  const body = inst(merge([part(new THREE.CylinderGeometry(.19, .15, .5, 7), 0, .45, 0), part(new THREE.SphereGeometry(.185, 7, 3, 0, 6.3, 0, 1.57).scale(1, .4, .8), 0, .7, 0), part(box(.085, .36, .09), -.225, .5, .05, -.5, -.12), part(box(.085, .36, .09), .225, .5, .05, -.5, .12)]));
  const head = inst(merge([part(new THREE.SphereGeometry(.105, 7, 6).scale(.9, 1.15, 1), 0, .92, .01), part(box(.07, .07, .16), -.2, .32, .22), part(box(.07, .07, .16), .2, .32, .22)])), hair = inst(part(new THREE.SphereGeometry(.115, 7, 4, 0, 6.3, 0, 1.7).scale(.92, 1.15, 1), 0, .935, -.015)), legs = inst(merge([part(box(.13, .13, .42), -.09, .2, .18), part(box(.13, .13, .42), .09, .2, .18), part(box(.11, .3, .12), -.09, .02, .36), part(box(.11, .3, .12), .09, .02, .36)]));
  const C = a => a.map(c => new THREE.Color(c)), cols = C(['#a8404a', '#a8404a', '#3f5590', '#3f5590', '#d3d6da', '#c3c8cf', '#2c3654', '#7c8593', '#8d8172', '#5d6b62']), sk = C(['#e0bfa4', '#cda07c', '#9c6d49', '#64442f']), hr = C(['#2a211c', '#3d2e24', '#6b4f37', '#17151a', '#9c8a74']), lg = C(['#2f3850', '#3b3f49', '#54595f', '#242838']), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), O = new THREE.Vector3(), pick = a => a[Math.random() * a.length | 0];
  const tone = new THREE.Color(); seats.forEach(([p, ry, dim], i) => { const k = .92 + Math.random() * .14; M.compose(p, Q.setFromEuler(E.set(0, ry + (Math.random() - .5) * .5, 0)), O.set(k, k, k)); for (const [m, a] of [[body, cols], [head, sk], [hair, hr], [legs, lg]]) { m.setMatrixAt(i, M); m.setColorAt(i, tone.copy(pick(a)).multiplyScalar(dim * (.82 + Math.random() * .3))); } });

  // мачты освещения, скамейки, городские дома
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.25, .5, 32, 8), steel); p.position.set(sx * (X + 14), 16, sz * (Z + 20)); scene.add(p);
    const l = new THREE.Mesh(new THREE.BoxGeometry(6, 3.4, .5), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .5 })); l.position.set(sx * (X + 14), 33, sz * (Z + 20)); l.lookAt(0, 0, 0); scene.add(l); lamps.push(l.material); const h = new THREE.Sprite(halo); h.position.copy(l.position).multiplyScalar(.985); h.scale.setScalar(26); scene.add(h);
  }
  for (const s of [-1, 1]) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(8, 2, 1.4), new THREE.MeshStandardMaterial({ color: s < 0 ? '#17338f' : '#cf1226' })); d.position.set(s * 13, 1, -Z - 6.6); d.castShadow = true; scene.add(d);
    const i = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.5, .1), new THREE.MeshStandardMaterial({ color: '#0b1230' })); i.position.set(s * 13, 1, -Z - 5.88); scene.add(i);
  }
  const walls = ['#c9c8c4', '#c4b39c', '#9fa7ae', '#b08f7a', '#8f8377'].map(color => boxMaterial('facade', 12, { color, roughness: .8 }, true));
  for (let i = 0; i < 70; i++) { const a = i / 70 * Math.PI * 2, r = 150 + Math.random() * 90, h = 18 + Math.random() * 40, b = new THREE.Mesh(new THREE.BoxGeometry(16 + Math.random() * 16, h, 16 + Math.random() * 12), pick(walls)); b.position.set(Math.cos(a) * r * 1.15, h / 2, Math.sin(a) * r); b.rotation.y = -a; scene.add(b); }
  // деревья между трибунами и домами: одна сетка на все
  const TN = light ? 90 : 170, tg = merge2([new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2).translate(0, .5, 0)]), trees = new THREE.InstancedMesh(tg, treeMaterial(), TN);
  for (let i = 0; i < TN; i++) { const a = (i + Math.random() * .8) / TN * Math.PI * 2, r = 1 + Math.random() * .22, h = 9 + Math.random() * 7; M.compose(O.set(Math.cos(a) * 104 * r, -.3, Math.sin(a) * 82 * r), Q.setFromEuler(E.set(0, Math.random() * 6.3, 0)), new THREE.Vector3(h * (.75 + Math.random() * .3), h, h * (.75 + Math.random() * .3))); trees.setMatrixAt(i, M); trees.setColorAt(i, tone.setHSL(.2 + Math.random() * .08, .1 + Math.random() * .2, .42 + Math.random() * .2)); }
  trees.frustumCulled = false; scene.add(trees);

  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  const blades = light ? null : grassBlades(); if (blades) scene.add(blades); 
  // дождь: капли падают вокруг камеры, где бы она ни стояла
  const RN = light ? 1200 : 3200, rp = new Float32Array(RN * 6), re = new Float32Array(RN * 2); for (let i = 0; i < RN; i++) { const q = [Math.random() * 26, Math.random() * 16, Math.random() * 26]; rp.set([...q, ...q], i * 6); re[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.BufferAttribute(re, 1));
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: time }, vertexShader: 'attribute float e;uniform float uT;varying float v;void main(){vec3 S=vec3(26.,16.,26.),q=mod(position+vec3(uT*1.4,-uT*12.,0.)-cameraPosition,S)-S*.5+cameraPosition;q+=e*vec3(-.05,.42,0.);v=e;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(.82,.88,.95,.34*(1.-v));}' }));
  rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  // Погода и время суток: цвета неба, солнце или прожекторы, дымка, влажность травы, свет в окнах
  const SKY = {
    day: { h: [.74, .82, .88], t: [.30, .48, .70], c: [.97, .97, .97], s: [1, .85, .6], cl: .5, st: 0, sun: ['#ffeccf', 3.3], hemi: ['#e6eefa', '#6b7a58', 1.05], fog: ['#cfdde8', 70, 330], lamp: .5, halo: 0, wet: 0, night: 0, low: '#4c5a38' },
    evening: { h: [.93, .66, .44], t: [.24, .33, .56], c: [.98, .72, .56], s: [1, .6, .3], cl: .56, st: 0, sun: ['#ffbe7d', 3.1], hemi: ['#d9d3e6', '#6b6a50', .85], fog: ['#dcb798', 80, 400], lamp: 3, halo: .35, wet: 0, night: .55, low: '#4a4a30' },
    rain: { h: [.60, .65, .69], t: [.40, .45, .51], c: [.62, .66, .70], s: [0, 0, 0], cl: .78, st: 0, sun: ['#e8eef6', 1], hemi: ['#dbe4ee', '#5f6d55', 1.95], fog: ['#a9b3bb', 45, 250], lamp: 4, halo: .5, wet: 1, night: .35, low: '#3c4a30' },
    night: { h: [.055, .075, .14], t: [.008, .013, .04], c: [.07, .085, .13], s: [0, 0, 0], cl: .42, st: 1, sun: ['#eef4ff', 3.4], hemi: ['#b9c9ee', '#46543c', .62], fog: ['#131b33', 80, 420], lamp: 7, halo: 1, wet: 0, night: 1, low: '#27331f' },
    late: { h: [.016, .024, .055], t: [.002, .004, .013], c: [.02, .026, .045], s: [0, 0, 0], cl: .3, st: 1.8, mn: 1, sun: ['#e6efff', 2.7], hemi: ['#8fa6dc', '#26301f', .22], fog: ['#04070f', 42, 215], lamp: 9, halo: 1.25, wet: 0, night: .7, low: '#141b12' },
  };
  let mood = 'day';
  const setMood = n => {
    if (n === mood || !SKY[n]) return; mood = n; const m = SKY[n]; U.cH.value.setRGB(...m.h); U.cT.value.setRGB(...m.t); U.cC.value.setRGB(...m.c); U.cS.value.setRGB(...m.s); U.cl.value = m.cl; U.st.value = m.st; U.mn.value = m.mn || 0;
    sun.color.set(m.sun[0]); sun.intensity = m.sun[1]; hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2]; scene.fog.color.set(m.fog[0]); scene.fog.near = m.fog[1]; scene.fog.far = m.fog[2];
    lamps.forEach(l => l.emissiveIntensity = m.lamp); halo.opacity = m.halo * .55; MOOD.wet.value = m.wet; MOOD.night.value = m.night; ground.color.set(m.low); rain.visible = m.wet > 0; scene.environment = null; // отражения неба пересчитаются перед следующим кадром
  };
  U.cH.value.setRGB(...SKY.day.h); U.cT.value.setRGB(...SKY.day.t); U.cC.value.setRGB(...SKY.day.c); U.cS.value.setRGB(...SKY.day.s);
  return { scene, sun, time, setCup, setMood, setCrowd: v => crowd.forEach(m => m.visible = v), env, blades };
}

// Туннель, из которого выходят команды
function tunnel(scene, z, navy, steel) {
  const box = (w, h, d, x, y, zz, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, zz); scene.add(b); }, dark = new THREE.MeshStandardMaterial({ color: '#0b1230', side: THREE.DoubleSide }), red = new THREE.MeshStandardMaterial({ color: '#d8152a' });
  for (const s of [-1, 1]) box(.5, 3.2, 17, s * 3.2, 1.6, z - 8.5, navy);
  box(6.9, .4, 17, 0, 3.3, z - 8.5, red); box(6, 3.2, .3, 0, 1.6, z - 17, dark); box(6.9, 12, .5, 0, 9.4, z - 16.5, navy); box(6.9, .3, 19, 0, 15.2, z - 8, steel);
}

function goal(scene, s, X) {
  const mat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .35 }), H = 2.44, Wd = 7.32, D = 2;
  const bar = (a, b, r = .06) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), mat); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; scene.add(m); };
  const x = s * X, xb = s * (X + D), h = Wd / 2;
  bar(V(x, 0, -h), V(x, H, -h)); bar(V(x, 0, h), V(x, H, h)); bar(V(x, H, -h - .06), V(x, H, h + .06));
  for (const k of [-h, h]) { bar(V(xb, 0, k), V(xb, H * .92, k), .025); bar(V(x, H, k), V(xb, H * .92, k), .025); } bar(V(xb, 0, -h), V(xb, 0, h), .025);
  const p = [], n = .16, seg = (...a) => p.push(...a), Y = H * .92;
  for (let z = -h; z <= h + .01; z += n) { seg(xb, 0, z, xb, Y, z); seg(x, H, z, xb, Y, z); }
  for (let y = 0; y <= Y; y += n) { seg(xb, y, -h, xb, y, h); for (const k of [-h, h]) seg(x, y, k, xb, y, k); }
  for (let t = 0; t <= D; t += n) { const q = s * (X + t), y = H - (H - Y) * t / D; seg(q, y, -h, q, y, h); for (const k of [-h, h]) seg(q, 0, k, q, y, k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: .5 })));
}
