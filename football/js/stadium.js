// Поле 105×68 м и городской стадион вокруг него. Длина — ось X, ширина — ось Z.
import * as THREE from '../lib/three.module.min.js';

export const L = 105, W = 68;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildStadium(light = false) {
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#cfdde8', 70, 330);
  // небо
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;float h(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}
    float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){vec3 d=normalize(p);float y=max(d.y,0.);vec3 c=mix(vec3(.74,.82,.88),vec3(.30,.48,.70),pow(y,.6));
    vec2 q=d.xz/(y+.12)*1.6;float k=n(q)*.5+n(q*2.1)*.27+n(q*4.3)*.15+n(q*9.)*.08;c=mix(c,vec3(.97),smoothstep(.52,.8,k)*smoothstep(.02,.2,y)*.85);
    c+=vec3(1.,.85,.6)*pow(max(dot(d,normalize(vec3(-.5,.62,.45))),0.),300.);gl_FragColor=vec4(c,1.);}`,
  })));
  scene.add(new THREE.HemisphereLight('#e6eefa', '#6b7a58', 1.9));
  const sun = new THREE.DirectionalLight('#fff1de', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 180 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  // газон: мелкая фактура + полосы стрижки
  const grass = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d2d2cc'; g.fillRect(0, 0, w, h); // мягкая фактура: сильный шум рябит вдали
    for (let i = 0; i < 26000; i++) { const v = 178 + Math.random() * 68 | 0; g.strokeStyle = `rgba(${v},${v},${v * .9 | 0},.4)`; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 4 - 2, y - 3 - Math.random() * 7); g.stroke(); }
  }); grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
  const plane = (x0, x1, z0, z1, y, color, tile) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    const p = g.attributes.position, u = g.attributes.uv; if (tile) for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, map: tile ? grass : null, roughness: .95 })); m.receiveShadow = true; scene.add(m); return m;
  };
  plane(-300, 300, -300, 300, -.08, '#7d8b78');
  plane(-L / 2 - 9, L / 2 + 9, -W / 2 - 7, W / 2 + 7, -.02, '#567d42', 3.4);
  for (let i = 0; i < 20; i++) plane(-L / 2 + i * L / 20, -L / 2 + (i + 1) * L / 20, -W / 2, W / 2, 0, i % 2 ? '#64904b' : '#5a8543', 3.4);

  // разметка по правилам ФИФА, линия 12 см
  const white = new THREE.MeshStandardMaterial({ color: '#e9ece4', roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), T = .12;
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
  const seats = [], concrete = new THREE.MeshStandardMaterial({ color: '#a9b0ba', roughness: .9 }), navy = new THREE.MeshStandardMaterial({ color: '#16255c', roughness: .7 }), steel = new THREE.MeshStandardMaterial({ color: '#e9edf3', roughness: .5, side: THREE.DoubleSide });
  const stand = (len, rows, cx, cz, ry, roof) => {
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; scene.add(g);
    for (let r = 0; r < rows; r++) {
      const y = 1.1 + r * .46, z = -r * .85, s = new THREE.Mesh(new THREE.BoxGeometry(len, y, .85), concrete); s.position.set(0, y / 2, z); g.add(s);
      const back = new THREE.Mesh(new THREE.BoxGeometry(len, .4, .06), r % 6 === 5 ? steel : navy); back.position.set(0, y + .3, z - .3); g.add(back);
    }
    g.updateMatrixWorld(true);
    for (let r = 0; r < rows; r++) for (let x = -len / 2 + .5; x < len / 2 - .4; x += .62) { if (Math.abs(((x + 200) % 17) - 8) < .7 || Math.random() > (light ? .5 : .74)) continue; seats.push([g.localToWorld(V(x, 1.1 + r * .46, -r * .85)), ry]); }
    if (roof) {
      const top = 1.1 + rows * .46 + 4.5, m = new THREE.Mesh(new THREE.BoxGeometry(len + 2, .3, rows * .85 + 3), steel); m.position.set(0, top, -rows * .42 + .5); m.rotation.x = .06; g.add(m);
      const e = new THREE.Mesh(new THREE.BoxGeometry(len + 2, .9, .2), new THREE.MeshStandardMaterial({ color: '#d8152a' })); e.position.set(0, top - .1, 2); g.add(e);
      for (let x = -len / 2; x <= len / 2; x += len / 6) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, top, 8), steel); c.position.set(x, top / 2, -rows * .85); g.add(c); }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len + 2, top, .3), navy); wall.position.set(0, top / 2, -rows * .85 - .6); g.add(wall);
    }
  };
  stand(46.6, 20, -26.8, -Z - 9, 0, true); stand(46.6, 20, 26.8, -Z - 9, 0, true); tunnel(scene, -Z - 8.6, navy, steel); stand(104, 12, 0, Z + 9.5, Math.PI, false); stand(62, 15, -X - 11, 0, Math.PI / 2, true); stand(62, 15, X + 11, 0, -Math.PI / 2, true);
  // Зрители: туловище с руками, голова, волосы, ноги. Приглушённые цвета и медленное покачивание, чтобы трибуны не рябили
  const time = { value: 0 }, sway = m => { m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5);transformed.x+=sin(uT*(.5+ph*.5)+ph*6.28)*.025*position.y;'); }; return m; };
  const merge = list => { const P = [], N = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; };
  const part = (g, x, y, z, rx = 0, rz = 0) => g.rotateX(rx).rotateZ(rz).translate(x, y, z), box = (a, b, c) => new THREE.BoxGeometry(a, b, c), n = seats.length;
  const inst = g => { const m = new THREE.InstancedMesh(g, sway(new THREE.MeshLambertMaterial()), n); scene.add(m); return m; };
  const body = inst(merge([part(new THREE.CylinderGeometry(.19, .15, .5, 7), 0, .45, 0), part(new THREE.SphereGeometry(.185, 7, 3, 0, 6.3, 0, 1.57).scale(1, .4, .8), 0, .7, 0), part(box(.085, .36, .09), -.225, .5, .05, -.5, -.12), part(box(.085, .36, .09), .225, .5, .05, -.5, .12)]));
  const head = inst(merge([part(new THREE.SphereGeometry(.105, 7, 6).scale(.9, 1.15, 1), 0, .92, .01), part(box(.07, .07, .16), -.2, .32, .22), part(box(.07, .07, .16), .2, .32, .22)])), hair = inst(part(new THREE.SphereGeometry(.115, 7, 4, 0, 6.3, 0, 1.7).scale(.92, 1.15, 1), 0, .935, -.015)), legs = inst(merge([part(box(.13, .13, .42), -.09, .2, .18), part(box(.13, .13, .42), .09, .2, .18), part(box(.11, .3, .12), -.09, .02, .36), part(box(.11, .3, .12), .09, .02, .36)]));
  const C = a => a.map(c => new THREE.Color(c)), cols = C(['#a8404a', '#a8404a', '#3f5590', '#3f5590', '#d3d6da', '#c3c8cf', '#2c3654', '#7c8593', '#8d8172', '#5d6b62']), sk = C(['#e0bfa4', '#cda07c', '#9c6d49', '#64442f']), hr = C(['#2a211c', '#3d2e24', '#6b4f37', '#17151a', '#9c8a74']), lg = C(['#2f3850', '#3b3f49', '#54595f', '#242838']), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), O = new THREE.Vector3(), pick = a => a[Math.random() * a.length | 0];
  seats.forEach(([p, ry], i) => { const k = .92 + Math.random() * .14; M.compose(p, Q.setFromEuler(E.set(0, ry + (Math.random() - .5) * .5, 0)), O.set(k, k, k)); for (const [m, a] of [[body, cols], [head, sk], [hair, hr], [legs, lg]]) { m.setMatrixAt(i, M); m.setColorAt(i, pick(a)); } });

  // мачты освещения, скамейки, городские дома
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.25, .5, 32, 8), steel); p.position.set(sx * (X + 14), 16, sz * (Z + 20)); scene.add(p);
    const l = new THREE.Mesh(new THREE.BoxGeometry(6, 3.4, .5), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .5 })); l.position.set(sx * (X + 14), 33, sz * (Z + 20)); l.lookAt(0, 0, 0); scene.add(l);
  }
  for (const s of [-1, 1]) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(8, 2, 1.4), new THREE.MeshStandardMaterial({ color: s < 0 ? '#17338f' : '#cf1226' })); d.position.set(s * 13, 1, -Z - 6.6); d.castShadow = true; scene.add(d);
    const i = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.5, .1), new THREE.MeshStandardMaterial({ color: '#0b1230' })); i.position.set(s * 13, 1, -Z - 5.88); scene.add(i);
  }
  const win = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#c3c9d2'; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 12) for (let x = 5; x < w; x += 12) { g.fillStyle = Math.random() > .3 ? '#8c9aac' : '#a9b6c4'; g.fillRect(x, y, 7, 7); } });
  for (let i = 0; i < 70; i++) { const a = i / 70 * Math.PI * 2, r = 150 + Math.random() * 90, h = 18 + Math.random() * 40, b = new THREE.Mesh(new THREE.BoxGeometry(16 + Math.random() * 16, h, 16 + Math.random() * 12), new THREE.MeshLambertMaterial({ map: win, color: pick(['#e9ecef', '#e4dcd2', '#d5dce4', '#ddd0c6']) })); b.position.set(Math.cos(a) * r * 1.15, h / 2, Math.sin(a) * r); b.rotation.y = -a; scene.add(b); }

  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  return { scene, sun, time, setCup };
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
