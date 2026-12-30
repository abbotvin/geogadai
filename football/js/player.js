// Процедурная 3D-модель футболиста: одна сетка со скелетом, цвета в вершинах.
import * as THREE from '../lib/three.module.min.js';
import { bodyMaterial } from './materials.js';

const B = { hips: 0, spine: 1, chest: 2, head: 3, armL: 4, foreL: 5, armR: 6, foreR: 7, thighL: 8, shinL: 9, footL: 10, thighR: 11, shinR: 12, footR: 13 };
// [родитель, x, y, z] в метрах, рост базовой модели около 1.80
const BONES = [[-1, 0, .93, 0], [0, 0, 1.06, 0], [1, 0, 1.24, 0], [2, 0, 1.53, 0],
  [2, .185, 1.415, 0], [4, .243, 1.14, 0], [2, -.185, 1.415, 0], [6, -.243, 1.14, 0],
  [0, .095, .92, 0], [8, .1, .5, 0], [9, .1, .085, 0], [0, -.095, .92, 0], [11, -.1, .5, 0], [12, -.1, .085, 0]];
const THIGH = .42, SHIN = .415, ANKLE = .085;

export const SKINS = ['#f6d3b8', '#e9b88f', '#d29a6c', '#ad7446', '#7d4d2c', '#4d2e1c'];
export const HAIR_COLORS = ['#15100d', '#3a2417', '#6e4424', '#b98545', '#e6cc8f', '#a63a1c', '#9a9a9e', '#d8202f', '#2447b8', '#f2f2f2', '#2f9e6b', '#d65a9d', '#e07a22', '#7a4bc2'];
export const EYES = ['#4a2c17', '#7a5a2a', '#3f6b3a', '#3d6fa8', '#6d7780', '#1f1512', '#2f9a94', '#a8812f'];
export const BOOTS = ['#d8152a', '#ffffff', '#101c46', '#15151a', '#f0c419', '#19b5a5', '#2c4fc4', '#ff7a1a', '#e85a9b', '#7ed321', '#8a8f9c', '#6a3fc0'];
export const HAIRS = [['short', 'Короткая'], ['fade', 'Фейд'], ['buzz', 'Под машинку'], ['curly', 'Кудри'], ['afro', 'Афро'], ['mohawk', 'Ирокез'], ['long', 'Длинные'], ['pony', 'Хвост'], ['bald', 'Без волос'], ['quiff', 'Чёлка вверх'], ['dreads', 'Дреды'], ['bun', 'Пучок'], ['bob', 'Каре'], ['spikes', 'Шипы'], ['stripes', 'Полоски']];
export const BEARDS = [['none', 'Нет'], ['stubble', 'Щетина'], ['goatee', 'Эспаньолка'], ['full', 'Борода'], ['mustache', 'Усы'], ['strap', 'По контуру'], ['long', 'Длинная борода']];
export const FAT = [.93, 1, 1.09, 1.18];
// Экипировка: повязка на голове, рукава, гетры, перчатки, капитанская повязка
export const BANDS = [['none', 'Нет'], ['white', 'Белая'], ['red', 'Красная'], ['navy', 'Тёмно-синяя'], ['black', 'Чёрная']];
const BAND = { white: '#f6f6f6', red: '#d8152a', navy: '#16235a', black: '#17171c' };

export const KITS = {
  neutral: { shirt: '#f4f5f8', trim: '#d8152a', shorts: '#101c46', socks: '#f4f5f8', text: '#101c46' },
  red: { shirt: '#cf1226', trim: '#ffffff', shorts: '#ffffff', socks: '#cf1226', text: '#ffffff' },
  blue: { shirt: '#17338f', trim: '#ffffff', shorts: '#101c46', socks: '#17338f', text: '#ffffff' },
  keeperRed: { shirt: '#e2b91c', trim: '#15151a', shorts: '#15151a', socks: '#e2b91c', text: '#15151a' },
  keeperBlue: { shirt: '#1f9c8c', trim: '#ffffff', shorts: '#0f4a45', socks: '#1f9c8c', text: '#ffffff' },
};

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const blend = (y, c, h, low, up) => { const t = sstep(c - h, c + h, y); return [[low, 1 - t], [up, t]]; };
const lin = c => new THREE.Color(c);
const mix = (a, b, t) => lin(a).lerp(lin(b), t);

class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.si = []; this.sw = []; this.i = []; this.m = []; this.cls = new Map(); }
  // rows[r][k] = [x,y,z]; col(r,k), w(r,k) — цвет и веса костей
  grid(rows, col, w) {
    const base = this.p.length / 3, W = rows[0].length, acc = new Map(), keys = [];
    const key = p => p.map(v => Math.round(v * 2e4)).join();
    rows.forEach((row, r) => row.forEach((p, k) => {
      this.p.push(...p); const c = col(r, k); this.c.push(c.r, c.g, c.b); this.m.push(this.cls.get(c.getHex()) ?? 3); // материал определяется по цвету детали
      const ws = w(r, k); this.si.push(ws[0][0], ws[1] ? ws[1][0] : 0, 0, 0); this.sw.push(ws[0][1], ws[1] ? ws[1][1] : 0, 0, 0);
      const kk = key(p); keys.push(kk); if (!acc.has(kk)) acc.set(kk, new THREE.Vector3());
    }));
    const a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3();
    const tri = (i, j, k) => {
      const f = t => rows[(t / W) | 0][t % W];
      o.set(...f(i)); a.set(...f(j)).sub(o); b.set(...f(k)).sub(o); a.cross(b);
      if (a.lengthSq() < 1e-18) return;
      for (const t of [i, j, k]) acc.get(keys[t]).add(a);
      this.i.push(base + i, base + j, base + k);
    };
    for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < W - 1; k++) {
      const i = r * W + k; tri(i, i + 1, i + W + 1); tri(i, i + W + 1, i + W);
    }
    for (const k of keys) { const v = acc.get(k).clone().normalize(); this.n.push(v.x, v.y, v.z); }
  }
  // knots: [y, cx, cz, rx, rz] снизу вверх; bands: [[до какой высоты, цвет], …]
  tube(knots, bands, w, step, N) {
    const ys = [], y0 = knots[0][0], y1 = knots.at(-1)[0]; let from = y0;
    for (const [to, c] of bands) {
      const e = Math.min(to, y1), n = Math.max(1, Math.ceil((e - from) / step)), C = lin(c);
      for (let i = 0; i <= n; i++) ys.push([from + (e - from) * i / n, C]);
      from = e; if (e >= y1) break;
    }
    const rows = ys.map(([y]) => {
      const [, cx, cz, rx, rz] = sample(knots, y), row = [];
      for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2; row.push([cx + Math.sin(a) * rx, y, cz + Math.cos(a) * rz]); }
      return row;
    });
    this.grid(rows, r => ys[r][1], r => w(ys[r][0]));
  }
  // шар, искажённый функцией fn(направление) -> точка
  ball(fn, color, bone, nu, nv) {
    const rows = [], C = typeof color === 'function' ? null : lin(color), dirs = [];
    for (let r = 0; r <= nv; r++) {
      const f = -Math.PI / 2 + r / nv * Math.PI, row = [], dr = [];
      for (let k = 0; k <= nu; k++) { const a = k / nu * Math.PI * 2, d = [Math.sin(a) * Math.cos(f), Math.sin(f), Math.cos(a) * Math.cos(f)]; dr.push(d); row.push(fn(d)); }
      rows.push(row); dirs.push(dr);
    }
    this.grid(rows, (r, k) => C || color(dirs[r][k]), () => [[bone, 1]]);
  }
  ell(c, r, color, bone, nu = 10, nv = 7) { this.ball(d => [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]], color, bone, nu, nv); }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aM', f(this.m, 1));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', f(this.sw, 4)); g.setIndex(this.i);
    return g;
  }
}

function sample(k, y) {
  let i = 0; while (i < k.length - 2 && y > k[i + 1][0]) i++;
  const p0 = k[Math.max(0, i - 1)], p1 = k[i], p2 = k[i + 1], p3 = k[Math.min(k.length - 1, i + 2)];
  const h = p2[0] - p1[0], t = Math.min(1, Math.max(0, (y - p1[0]) / h)), t2 = t * t, t3 = t2 * t;
  return p1.map((v, j) => {
    if (!j) return y;
    const m1 = i ? (p2[j] - p0[j]) / (p2[0] - p0[0]) * h : p2[j] - v, m2 = p3 !== p2 ? (p3[j] - v) / (p3[0] - p1[0]) * h : p2[j] - v;
    return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[j] + (t3 - t2) * m2;
  });
}

const HY = 1.655;
function headPoint(d, off = 0) {
  const k = Math.max(0, -d[1]), front = Math.max(0, d[2]);
  let x = d[0] * (.077 + off) * (1 - .13 * k), y = d[1] * (.116 + off), z = d[2] * (.093 + off);
  z += front * k * .022; if (d[2] < 0) z -= k * d[2] * .02;
  for (const s of [-1, 1]) z -= .006 * front * Math.exp(-((d[0] - s * .36) ** 2 + (d[1] - .1) ** 2) * 28);
  return [x, HY + y, z + .008];
}
const noise = d => Math.sin(d[0] * 17 + d[1] * 9) * Math.sin(d[1] * 19 + 1.3) * Math.sin(d[2] * 16 + d[0] * 5);

function hairThick(style, d) {
  const [x, y, z] = d, line = z > 0 ? .03 + .5 * sstep(0, .75, z) : -.55 * sstep(0, .8, -z) + .03;
  const inside = sstep(line - .05, line + .09, y), top = sstep(.35, .85, y), n = noise(d);
  let t = 0;
  if (style === 'buzz') t = .004;
  if (style === 'short') t = .009 + .014 * top + .003 * n;
  if (style === 'fade') t = .003 + .027 * sstep(.45, .75, y) + .004 * n;
  if (style === 'curly') t = .017 + .016 * top + .013 * n;
  if (style === 'afro') t = .05 + .012 * top + .005 * n;
  if (style === 'mohawk') t = .003 + .05 * sstep(.36, .14, Math.abs(x)) * sstep(.1, .5, y + Math.max(0, -z));
  if (style === 'quiff') t = .006 + .012 * top + .05 * sstep(.15, .7, z) * sstep(.5, .8, y) + .002 * Math.sin(x * 44);
  if (style === 'dreads') t = .016 + .012 * Math.abs(Math.sin(x * 15) * Math.cos(z * 13)) + .006 * top;
  if (style === 'spikes') t = .008 + .045 * top * Math.max(0, Math.sin(x * 17) * Math.sin(z * 15 + 1)) + .008 * top;
  if (style === 'stripes') t = .003 + .017 * sstep(.35, .6, y) + (Math.abs(((y * 7) % 1) - .5) < .16 && y < .45 ? -.012 : 0);
  if (style === 'bun') t = .007 + .003 * top; if (style === 'bob') t = .016 + .01 * top;
  if (style === 'long' || style === 'pony') t = .009 + .009 * top + .002 * Math.sin(x * 40);
  return -.008 + inside * (t + .008);
}
function beardThick(style, d) {
  const [x, y, z] = d; if (z < -.05) return -.008;
  const jaw = sstep(-.22, -.4, y + Math.abs(x) * .1 - sstep(.5, .85, Math.abs(x)) * .45), lip = Math.exp(-((x / .3) ** 2 + ((y + .3) / .07) ** 2) * 1.2);
  const mouth = 1 - Math.exp(-((x / .24) ** 2 + ((y + .44) / .07) ** 2) * 1.4);
  if (style === 'mustache') return -.008 + .023 * sstep(.35, .7, Math.exp(-((x / .3) ** 2 + ((y + .3) / .06) ** 2) * 1.1));
  if (style === 'strap') return -.008 + .02 * jaw * sstep(-.72, -.5, -Math.abs(y + .62 + .1 * z) * 2.6) * sstep(.25, .6, mouth);
  const wide = style === 'goatee' ? sstep(.36, .26, Math.abs(x)) : 1;
  const k = Math.max(jaw * wide, sstep(.45, .7, lip)) * sstep(.25, .6, mouth);
  return -.008 + k * ({ stubble: .0095, goatee: .015, full: .02, long: .026 }[style] + (style === 'long' ? .07 * sstep(-.6, -.95, y) : 0) + (style === 'full' ? .003 * noise(d) : 0));
}

function buildGeometry(look, kit, hi) {
  const b = new Builder(), N = hi ? 28 : 12, st = hi ? .018 : .045, skin = SKINS[look.skin], fat = FAT[look.build ?? 1], sleeve = look.sleeves === 'long', glove = look.gloves === 'yes' ? '#16181f' : skin, sock = { low: .24, high: .53 }[look.socks] || .385, tight = look.tights === 'yes' ? '#14161f' : skin;
  const T = torsoKnots(fat), tag = (n, ...a) => a.forEach(c => b.cls.set(lin(c).getHex(), n)); tag(1, kit.shirt, kit.trim, kit.shorts, kit.socks, '#14161f', ...Object.values(BAND)); tag(2, HAIR_COLORS[look.hairColor]); tag(0, skin);
  if (look.beard === 'stubble') b.cls.set(mix(skin, HAIR_COLORS[look.hairColor], .5).getHex(), 2);
  b.tube(T, [[.895, kit.trim], [1.485, kit.shirt], [2, kit.trim]], torsoW, st, hi ? 40 : 18);
  b.tube([[1.44, 0, -.008, .06, .06], [1.52, 0, 0, .052, .055], [1.6, 0, .004, .05, .055]], [[2, skin]], y => blend(y, 1.52, .04, B.chest, B.head), st, N);
  for (const s of [1, -1]) {
    const arm = s > 0 ? B.armL : B.armR, fore = arm + 1, th = s > 0 ? B.thighL : B.thighR, sh = th + 1, ft = th + 2;
    const m = (k, f) => k.map(([y, cx, cz, rx, rz]) => [y, cx * s, cz, rx * f, rz * f]);
    b.tube(m([[1.205, .236, 0, .056, .06], [1.3, .22, 0, .055, .062], [1.36, .205, 0, .055, .064], [1.4, .19, 0, .05, .06], [1.425, .174, 0, .038, .05], [1.441, .158, 0, .02, .034], [1.446, .15, 0, .0005, .0005]], fat),
      [[1.225, kit.trim], [2, kit.shirt]], y => blend(y, 1.42, .05, arm, B.chest), st, N);
    b.tube(m([[.885, .266, .004, .023, .02], [.95, .26, .002, .029, .026], [1.06, .251, 0, .04, .038], [1.14, .243, 0, .037, .037], [1.25, .23, 0, .045, .046], [1.34, .215, 0, .045, .046]], fat * (sleeve ? 1.09 : 1)),
      sleeve ? [[.905, kit.trim], [2, kit.shirt]] : [[2, skin]], y => y > 1.3 ? [[arm, 1]] : blend(y, 1.14, .04, fore, arm), st, N);
    if (look.captain === 'yes' && s > 0) b.tube(m([[1.262, .226, 0, .06, .066], [1.27, .225, 0, .063, .069], [1.31, .217, 0, .063, .07], [1.318, .216, 0, .06, .067]], fat), [[2, '#f0c419']], () => [[arm, 1]], st, N);
    b.ell([.27 * s, .85, .006], [.02, .045, .036], glove, fore, hi ? 14 : 8, hi ? 10 : 6);
    if (hi) {
      for (let f = 0; f < 4; f++) b.ell([.268 * s, .797 + Math.abs(f - 1.4) * .005, .032 - f * .017], [.0095, .036, .0085], glove, fore);
      b.ell([.262 * s, .845, .044], [.01, .032, .011], glove, fore);
    }
    b.tube(m([[.6, .112, .004, .098, .108], [.74, .104, .002, .097, .108], [.84, .093, 0, .09, .112], [.88, .085, 0, .078, .1], [.95, .075, 0, .05, .07]], fat),
      [[.615, kit.trim], [2, kit.shorts]], y => blend(y, .9, .07, th, B.hips), st, N);
    b.tube(m([[.06, .1, -.012, .036, .042], [.13, .1, -.012, .034, .039], [.22, .1, -.014, .045, .05], [.34, .1, -.02, .056, .063], [.44, .1, -.006, .05, .054], [.505, .1, .006, .053, .057], [.58, .1, .004, .059, .063], [.72, .1, 0, .073, .08], [.86, .095, 0, .08, .09]], fat),
      [[sock, kit.socks], [sock + .04, kit.trim], [2, tight]], y => y < .2 ? blend(y, .1, .03, ft, sh) : blend(y, .5, .06, sh, th), st, N);
    const boot = lin(BOOTS[look.boots]), sole = lin(look.boots === 1 ? '#d8152a' : '#f4f4f4');
    b.ball(d => {
      const z = d[2], toe = sstep(0, 1, z), y = .05 + d[1] * (.052 - .018 * toe);
      return [s * .1 + d[0] * (.045 + .005 * toe - .006 * sstep(0, 1, -z)), Math.max(.006, y - .014 * toe), .042 + z * .138];
    }, d => d[1] < -.62 ? sole : boot, ft, hi ? 24 : 12, hi ? 18 : 9);
    if (hi) for (let q = 0; q < 4; q++) b.ell([s * .1, .088 - q * .0075, .052 + q * .019], [.017, .0035, .004], sole, ft);
  }
  // голова
  b.ball(d => headPoint(d), skin, B.head, hi ? 56 : 18, hi ? 40 : 14);
  const dark = mix(skin, '#5a1d14', .22), lips = mix(skin, '#a03338', .42), at = (x, y, off = 0) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return headPoint([x, y, z], off); };
  const add = (p, r, c, o) => b.ell(p, r, c, B.head, hi ? 14 : 7, hi ? 10 : 5);
  const hairC = lin(HAIR_COLORS[look.hairColor]);
  for (const s of [-1, 1]) {
    const e = at(.38 * s, .08);
    add([e[0], e[1], e[2] - .003], [.0145, .0078, .0075], '#f3efea');
    add([e[0], e[1], e[2] + .0025], [.0056, .0058, .0035], EYES[look.eyes]);
    if (hi) {
      add([e[0], e[1], e[2] + .0051], [.0026, .0027, .0015], '#050505');
      add([e[0] + .0015, e[1] + .002, e[2] + .0063], [.0009, .0009, .0005], '#ffffff');
      add([e[0], e[1] + .0072, e[2] - .0002], [.0165, .0032, .0068], dark);
      add([e[0], e[1] - .0085, e[2] - .002], [.0145, .0025, .006], skin);
    }
    const w = at(.38 * s, .235);
    add([w[0], w[1], w[2]], [.0185, .0036, .0045], look.hair === 'bald' ? mix(hairC, skin, .25) : hairC);
    add([.078 * s, HY - .004, .002], [.009, .029, .018], skin);
    add([.0078 * s, HY - .032, .101], [.0058, .005, .007], skin);
  }
  add([0, HY - .012, .1], [.0085, .03, .0125], skin); add([0, HY - .03, .108], [.0105, .0095, .0105], skin);
  const m = at(0, -.44); add([0, m[1] + .003, m[2] - .002], [.024, .0042, .0055], lips); add([0, m[1] - .0035, m[2] - .002], [.02, .0048, .006], lips);
  if (hi) add([0, m[1] - .0002, m[2] + .0018], [.021, .0011, .0025], mix(lips, '#2a0a0a', .7));
  if (look.hair !== 'bald') {
    b.ball(d => headPoint(d, hairThick(look.hair, d)), hairC, B.head, hi ? 72 : 22, hi ? 50 : 16);
    if (look.hair === 'long') b.ball(d => { const p = [d[0] * .088, HY - .06 + d[1] * .15, -.05 + d[2] * .05]; if (d[2] > 0) p[2] = -.05 + d[2] * .02; return p; }, hairC, B.head, hi ? 28 : 12, hi ? 20 : 8);
    if (look.hair === 'pony') { b.ell([0, HY + .06, -.112], [.024, .024, .026], '#d8152a', B.head); b.ball(d => [d[0] * .03 * (1 - .4 * Math.max(0, -d[1])), HY - .02 + d[1] * .1, -.14 + d[2] * .028], hairC, B.head, hi ? 18 : 10, hi ? 16 : 8); }
  }
  if (look.hair === 'bun') b.ell([0, HY + .125, -.07], [.036, .034, .036], hairC, B.head, hi ? 20 : 8, hi ? 14 : 6);
  if (look.hair === 'bob') b.ball(d => { const p = [d[0] * .108, HY - .025 + d[1] * .1, -.03 + d[2] * .085]; if (d[2] > 0) p[2] = -.03 + d[2] * .045; return p; }, hairC, B.head, hi ? 28 : 12, hi ? 20 : 8);
  if (look.hair === 'dreads') for (let q = 0; q < (hi ? 11 : 7); q++) { const a = Math.PI * (.62 + .76 * q / (hi ? 10 : 6)), x = Math.sin(a) * .088, z = Math.cos(a) * .088; b.ell([x, HY - .045, z - .012], [.0125, .085, .0125], hairC, B.head, 8, 8); }
  if (BAND[look.band]) b.ball(d => { const y = d[1] - .1 * Math.max(0, d[2]), on = sstep(.2, .24, y) * sstep(.46, .42, y); return headPoint(d, on * (Math.max(0, look.hair === 'bald' ? 0 : hairThick(look.hair, d)) * .75 + .014) - .012); }, BAND[look.band], B.head, hi ? 64 : 24, hi ? 90 : 30);
  if (look.beard !== 'none') {
    const c = look.beard === 'stubble' ? mix(skin, HAIR_COLORS[look.hairColor], .5) : hairC;
    b.ball(d => headPoint(d, beardThick(look.beard, d)), c, B.head, hi ? 80 : 22, hi ? 60 : 16);
  }
  return b.build();
}

const torsoKnots = f => [[.875, .178, .128], [.95, .168, .12], [1.08, .156, .112], [1.24, .177, .124], [1.35, .19, .12], [1.41, .19, .106], [1.435, .176, .096], [1.46, .142, .084], [1.485, .098, .074], [1.512, .062, .064]].map(([y, rx, rz]) => [y, 0, 0, rx * (y > 1.45 ? 1 : f), rz * (y > 1.45 ? 1 : f)]);
const torsoW = y => y < 1.12 ? blend(y, 1.02, .08, B.hips, B.spine) : blend(y, 1.2, .07, B.spine, B.chest);

// Номер и фамилия: изогнутая накладка поверх футболки
function decal(text, kit, fat, front) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = kit.text; g.textAlign = 'center'; g.textBaseline = 'middle';
  const F = '"Sofia Sans Extra Condensed","Arial Narrow",Impact,sans-serif';
  if (!front) {
    let s = 52; const n = text.name.toUpperCase(); do g.font = `800 ${s}px ${F}`; while (g.measureText(n).width > 236 && --s > 14);
    g.fillText(n, 128, 34); g.font = `900 205px ${F}`; g.fillText(text.number, 128, 162);
  } else { g.font = `900 210px ${F}`; g.fillText(text.number, 128, 138); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const K = torsoKnots(fat), [y0, y1, half] = front ? [1.2, 1.32, .36] : [1.09, 1.4, .9], p = [], n = [], uv = [], si = [], sw = [], idx = [], U = 12, V = 10;
  for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) {
    const y = y0 + (y1 - y0) * v / V, [, , , rx, rz] = sample(K, y), a = (front ? 0 : Math.PI) + (u / U * 2 - 1) * half, sx = Math.sin(a), cz = Math.cos(a);
    p.push(sx * (rx + .003), y, cz * (rz + .003)); n.push(sx, 0, cz); uv.push(u / U, v / V);
    const w = torsoW(y); si.push(w[0][0], w[1][0], 0, 0); sw.push(w[0][1], w[1][1], 0, 0);
    if (u < U && v < V) { const i = v * (U + 1) + u; idx.push(i, i + 1, i + U + 2, i, i + U + 2, i + U + 1); }
  }
  const G = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k);
  G.setAttribute('position', f(p, 3)); G.setAttribute('normal', f(n, 3)); G.setAttribute('uv', f(uv, 2));
  G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); G.setAttribute('skinWeight', f(sw, 4)); G.setIndex(idx);
  return new THREE.SkinnedMesh(G, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
}

const bodyMat = bodyMaterial();

export class Footballer {
  constructor(look, kit, { name = '', number = 10, hi = false } = {}) {
    this.root = new THREE.Group(); this.phase = Math.random() * 6; this.time = Math.random() * 9; this.run = 0;
    const bones = BONES.map(() => new THREE.Bone());
    BONES.forEach(([p, x, y, z], i) => { const q = p < 0 ? [0, 0, 0, 0] : BONES[p]; bones[i].position.set(x - q[1], y - q[2], z - q[3]); if (p >= 0) bones[p].add(bones[i]); });
    this.bones = bones; this.root.add(bones[0]); this.root.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(bones), fat = FAT[look.build ?? 1];
    this.meshes = [new THREE.SkinnedMesh(buildGeometry(look, kit, hi), bodyMat), decal({ name, number }, kit, fat, false), decal({ name, number }, kit, fat, true)];
    for (const m of this.meshes) { m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; this.root.add(m); }
    this.meshes[0].castShadow = true; this.meshes[0].receiveShadow = hi;
    this.root.scale.setScalar((look.height || 180) / 180);
  }
  // speed — м/с, lean — наклон в повороте, brake — торможение 0..1
  animate(dt, speed, lean = 0, brake = 0) {
    this.sv = (this.sv || 0) + (speed - (this.sv || 0)) * Math.min(1, dt * 9); // скорость для анимации меняется плавно
    const b = this.bones, s = this.sv / this.root.scale.x; this.time += dt;
    this.run += ((s > .15 ? 1 : 0) - this.run) * Math.min(1, dt * 9);
    const m = this.run, j = sstep(1.8, 5, s), sp = sstep(5, 9, s), stride = 1.35 + j * 1.35 + sp * 1.5;
    if (s > .05) this.phase += dt * Math.PI * 2 * s / stride;
    const A = .42 + .22 * j + .32 * sp, K = .85 + .55 * j + .6 * sp, p = this.phase, br = Math.sin(this.time * 1.9) * .012, foot = [];
    [[8, 0], [11, Math.PI]].forEach(([t, o], i) => {
      const q = p + o, th = m * (Math.sin(q) * A + .08 + .14 * sp), kn = .05 + m * (.1 + .18 * j + K * Math.max(0, Math.cos(q - .25)) ** 1.4) + brake * .25;
      b[t].rotation.set(-th - brake * .2, 0, (i ? -1 : 1) * .05 * (1 - m)); b[t + 1].rotation.x = kn;
      b[t + 2].rotation.x = th - kn + m * (.25 * Math.max(0, -Math.sin(q)) + .2 * Math.max(0, Math.cos(q)));
      foot[i] = THIGH * Math.cos(th) + SHIN * Math.cos(kn - th) + ANKLE;
      const a = Math.sin(q + Math.PI) * (.38 + .25 * j + .3 * sp) * m, side = i ? -1 : 1, arm = i ? 6 : 4;
      b[arm].rotation.set(-a + .12 * j * m + br, 0, side * (-.035 * (1 - m) + .1 * j * m + br)); b[arm + 1].rotation.set(-(.14 + m * (.15 + .95 * j + .25 * sp + Math.max(0, a) * .4)), 0, 0);
    });
    const df = Math.abs(foot[0] - foot[1]); // мягкий максимум вместо излома при смене опорной ноги
    b[0].position.y = Math.max(...foot) + .01 + .012 * Math.exp(-df * 40) * m + m * (.03 * j + .03 * sp) * (.5 + .5 * Math.cos(2 * p));
    b[0].rotation.set(0, Math.sin(p) * -.12 * m, 0);
    b[1].rotation.set(m * (.05 + .07 * j + .1 * sp) - brake * .22 + br * .6, Math.sin(p) * .1 * m, 0);
    b[2].rotation.set(m * .04 * j + br, Math.sin(p) * .14 * m, 0);
    b[3].rotation.set(-m * (.05 + .09 * j + .08 * sp) + brake * .12, Math.sin(p) * -.1 * m + (1 - m) * Math.sin(this.time * .55) * .12, 0);
    this.root.rotation.z += (lean - this.root.rotation.z) * Math.min(1, dt * 7);
  }
  // Поза поверх бега: k — ход движения 0..1, w — сила смешивания, side — сторона прыжка вратаря
  pose(kind, k, w = 1, side = 1) {
    const b = this.bones, r = (i, x, y = 0, z = 0) => { const q = b[i].rotation; q.set(q.x + (x - q.x) * w, q.y + (y - q.y) * w, q.z + (z - q.z) * w); }, h = y => { b[0].position.y += (y - b[0].position.y) * w; };
    if (kind === 'kick' && side < 0) { const s = k < .35 ? .75 * k / .35 : .75 - 1.95 * sstep(.35, .7, k); r(8, s); r(9, k < .35 ? 1.3 * k / .35 : 1.3 * (1 - sstep(.35, .6, k)) + .05); r(6, -s * .7, 0, -.5); r(4, s * .6, 0, .5); r(1, .1 + s * .1); }
    else if (kind === 'kick') { const s = k < .35 ? .75 * k / .35 : .75 - 1.95 * sstep(.35, .7, k); r(11, s); r(12, k < .35 ? 1.3 * k / .35 : 1.3 * (1 - sstep(.35, .6, k)) + .05); r(4, -s * .7, 0, .5); r(6, s * .6, 0, -.5); r(1, .1 + s * .1); }
    if (kind === 'slide') { h(.2); r(0, -1.12); r(1, .3); r(2, .25); r(3, .35); r(11, -.42, 0, 0); r(12, .05); r(8, -.75, 0, .35); r(9, 1.5); r(4, .9, 0, .7); r(6, .9, 0, -.7); r(5, -.3); r(7, -.3); }
    if (kind === 'fall') { h(.17); r(0, 1.5); r(1, 0); r(2, -.1); r(3, -.4); r(8, .1); r(9, .5); r(11, -.1); r(12, .2); r(4, -2.4, 0, .4); r(6, -2.2, 0, -.4); }
    if (kind === 'dive') { h(.35 + .75 * Math.sin(Math.min(1, k) * Math.PI)); r(0, .1, 0, -side * 1.35); r(4, -2.95, 0, .1); r(6, -2.95, 0, -.1); r(5, -.1); r(7, -.1); r(8, -.3); r(9, .6); r(11, .1); r(12, .3); }
    if (kind === 'cheer') { const u = Math.sin(this.time * 9) * .15; r(4, -2.7 + u, 0, .45); r(6, -2.7 - u, 0, -.45); r(5, -.2); r(7, -.2); }
    if (kind === 'hold') { r(4, -.75, 0, -.12); r(6, -.75, 0, .12); r(5, -1.1); r(7, -1.1); }
    if (kind === 'throw') { r(4, -2.9, 0, -.12); r(6, -2.9, 0, .12); r(5, -.5); r(7, -.5); }
  }
  // Сглаживание итоговой позы: ни один сустав не прыгает за кадр
  settle(dt, k) {
    const e = 1 - Math.exp(-dt * k), h = this.bones[0].position; this.prev ||= this.bones.map(b => b.rotation.toArray().slice(0, 3)); this.py ??= h.y;
    this.bones.forEach((b, i) => { const q = this.prev[i], r = b.rotation; if (!i) [r.x, r.y, r.z].forEach((v, k) => { q[k] += Math.round((v - q[k]) / 6.28318) * 6.28318; }); q[0] += (r.x - q[0]) * e; q[1] += (r.y - q[1]) * e; q[2] += (r.z - q[2]) * e; r.set(q[0], q[1], q[2]); }); h.y = this.py += (h.y - this.py) * e;
  }
  hideHead(v) { this.bones[3].scale.setScalar(v ? .001 : 1); }
  dispose() { this.root.removeFromParent(); for (const m of this.meshes) { m.geometry.dispose(); if (m.material !== bodyMat) { m.material.map.dispose(); m.material.dispose(); } } this.meshes[0].skeleton.dispose(); }
}

export function randomLook(rnd = Math.random) {
  const r = n => Math.floor(rnd() * n), skin = r(6);
  return { skin, hair: HAIRS[r(HAIRS.length)][0], hairColor: skin > 2 ? r(2) : r(6), band: r(9) ? 'none' : BANDS[1 + r(4)][0], sleeves: r(4) ? 'short' : 'long', gloves: r(7) ? 'no' : 'yes', socks: r(5) ? 'normal' : r(2) ? 'low' : 'high', beard: BEARDS[r(2) ? 0 : r(BEARDS.length)][0], eyes: skin > 2 ? 0 : r(5), boots: r(BOOTS.length), height: 172 + r(22), build: r(3) };
}
