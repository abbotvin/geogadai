// Матч: мяч, правила, управление игроком, боты, вратари, камеры.
// Синие атакуют в сторону +X, красные в сторону −X. Угол a: (sin a, cos a) — направление по (x, z).
import * as THREE from '../lib/three.module.min.js';
import { Footballer, KITS, randomLook } from './player.js';
import { buildStadium, L, W } from './stadium.js';
import { ballMaterial, contactShade } from './materials.js';
import { randomNames } from './names.js';
import { applyCheer, cheerName, randomCheer } from './cheers.js';
import { Recorder, Replay } from './replay.js';
import * as input from './input.js';
import * as sound from './sound.js';

const FORM = [[-49.5, 0], [-34, -22], [-37, -8], [-37, 8], [-34, 22], [-20, -14], [-23, 3], [-19, 15], [-10, -20], [-5, 3], [-10, 20]]; // 4-3-3
// позиция игрока → место в расстановке; слева от атакующей команды — отрицательная z
export const POSITIONS = [['fw', 'Нападающий', 9], ['lw', 'Левый вингер', 8], ['rw', 'Правый вингер', 10], ['cm', 'Центральный полузащитник', 6], ['lm', 'Левый полузащитник', 5], ['rm', 'Правый полузащитник', 7], ['cb', 'Центральный защитник', 3], ['lb', 'Левый защитник', 1], ['rb', 'Правый защитник', 4]];
const NUMS = [1, 2, 4, 5, 3, 8, 6, 14, 7, 9, 11];
export const CAMS = ['Трансляция', 'Дальняя', 'За игроком', 'От первого лица'];
export const HALF = 120; // секунд реального времени в тайме
const X = L / 2, Z = W / 2, GZ = 3.66, GH = 2.44, R = .11, G = 9.81;
const ang = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a = 1, b = 0) => b + Math.random() * (a - b), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.4;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), other = s => s === 'red' ? 'blue' : 'red', dirS = s => s === 'blue' ? 1 : -1;
let world;
// внешность игрока сборной зависит только от его имени, поэтому на каждой тренировке он выглядит одинаково
const seeded = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 1 | 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; }; };
export const TRIES = 10, FEED = [[26, -20], [26, 20], [20, 2]];
// Критически затухающая пружина: догоняет цель без рывков и без перелёта. T — время сглаживания в секундах
function damp(o, k, to, T, dt, angle) {
  const w = 2 / T, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), v = o[k + 'V'] || 0; if (angle) to = o[k] - ang(o[k] - to);
  const c = o[k] - to, t = (v + w * c) * dt; o[k + 'V'] = (v - w * t) * e; o[k] = to + (c + t) * e; if (angle) o[k] = ang(o[k]);
}

const ballMesh = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), ballMaterial(R)); m.castShadow = true; return m; };
function nameTag(text, side) { // имя без яркой плашки: белый текст на полупрозрачном фоне и тонкая полоска цвета команды
  const c = document.createElement('canvas'); c.width = 320; c.height = 56; const g = c.getContext('2d'); g.font = '600 30px "Sofia Sans",sans-serif'; const w = Math.min(316, g.measureText(text).width + 24);
  g.fillStyle = '#0a123399'; g.beginPath(); g.roundRect(160 - w / 2, 6, w, 42, 8); g.fill(); g.fillStyle = side === 'red' ? '#e8475a' : '#5f86e8'; g.fillRect(160 - w / 2 + 10, 43, w - 20, 4); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 160, 26, 300);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, toneMapped: false, depthWrite: false, opacity: 0 })); s.scale.set(2.3, .4, 1); return s;
}

export class Field {
  // opts: cup — название турнира, decisive — ничьей не бывает (до первого гола)
  constructor(me, team, ui, { cup = 'Socker Dream', names: names2, land, decisive = false, mood = 'day', train = null, squad = null } = {}) {
    world ||= buildStadium(matchMedia('(pointer:coarse)').matches); world.setCup(cup); world.setMood(mood); world.setCrowd(!train); this.mood = mood; this.scene = world.scene; this.env = world.env; this.ui = ui; this.cam = ui.cam || 0; this.camera = new THREE.PerspectiveCamera(30, 1, .06, 900);
    Object.assign(this, { team, decisive, names: names2 || { blue: 'Синие', red: 'Красные' }, players: [], t: 0, clock: 0, half: 1, extra: false, score: { blue: 0, red: 0 }, goals: [], phase: 'intro', intro: train ? 0 : 8, train, drill: train === 'shots' || train === 'pens' ? train : null, tries: 0, paused: false, yaw: 0, pitch: 0, lookT: 0, charge: 0, auto: false });
    if (this.drill) this.cam = Math.max(2, this.cam); const pool = squad && [...squad], feeders = [5, 7, 6, 3].filter(i => i !== (POSITIONS.find(x => x[0] === me.pos)?.[2] ?? 9)).slice(0, 3), slot = POSITIONS.find(x => x[0] === me.pos)?.[2] ?? 9, names = randomNames(21, land || me.country, [`${me.first || ''} ${me.name}`.trim()]);
    for (const side of ['blue', 'red']) FORM.forEach(([fx, fz], i) => {
      if (this.drill && !(side === team ? i === slot || train === 'shots' && feeders.includes(i) : !i)) return;
      const s = dirS(side), mine = side === team && i === slot, first = side === team ? slot : 9, kit = i ? KITS[side] : KITS[side === 'red' ? 'keeperRed' : 'keeperBlue'], nm = mine ? { first: me.first || '', last: me.name } : names.pop(), t = side === team ? 0 : 1, at = pool && !mine ? [q => q.i === i && q.t === t, q => q.i === i, q => !q.i === !i, () => true].map(f => pool.findIndex(f)).find(n => n >= 0) : -1, mate = at >= 0 ? pool.splice(at, 1)[0] : null; if (mate) Object.assign(nm, mate);
      const num = mate ? (mate.n === me.number ? 99 : mate.n) : side === team && me.number === NUMS[i] && !mine ? 99 : NUMS[i], model = new Footballer(mine ? me.look : mate ? randomLook(seeded(mate.first + mate.last)) : randomLook(), kit, { name: nm.last, number: mine ? me.number : num, hi: mine });
      const order = i === first ? 0 : i + 1 - (i > first ? 1 : 0);
      const p = { model, side, s, mine, i, keeper: !i, name: `${nm.first} ${nm.last}`.trim(), last: nm.last, number: mine ? me.number : num, stam: 1, home: { x: fx * s, z: fz * s }, x: -s * 1.3, z: -Z - 5.5 - order * 1.35, a: 0, v: 0, lean: 0, brake: 0, cd: 0, think: rnd(), slide: 0, down: 0, kickT: 0, dive: 0, cards: 0, pace: rnd(7.5, 6.9), w: 0, wob: rnd(9), path: [{ x: -s * 1.6, z: -Z + 1.5 }, { x: fx * s * .8, z: fz * s * .8 }] };
      if (mine) { this.me = this.hero = p; p.land = me.country; } p.tag = nameTag(p.name, side); this.scene.add(p.tag); this.scene.add(model.root); this.players.push(p);
    });
    const m = new THREE.Mesh(new THREE.ConeGeometry(.13, .19, 4), new THREE.MeshBasicMaterial({ color: '#f04a5c', toneMapped: false })); m.rotation.set(Math.PI, Math.PI / 4, 0); this.marker = m;
    const ring = (r, w, c, o) => { const g = new THREE.RingGeometry(r, r + w, 48); g.rotateX(-Math.PI / 2); const q = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 })); q.position.y = .02; this.scene.add(q); return q; };
    this.ring = ring(.46, .07, '#ffffff', .85); this.aimRing = ring(.5, .05, '#ffd95a', 0); this.fo = { x: 0, z: -Z, zoom: 1 }; this.rec = new Recorder(this); this.cup = cup; this.signature = me.cheer; this.evT = 0;
    this.bm = ballMesh(); this.ball = { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, owner: null, side: team, target: null, shooter: null, shotT: 0 }; this.under = contactShade(23); this.scene.add(m, this.bm, this.under);
    this.tell('walk'); this.skills = me.sk || {}; this.foot = me.foot === 'l' ? -1 : 1; this.top = 7.9 + this.sk(this.hero, 'pace') * .85;
  }

  // ---------- главный цикл ----------
  update(dt) {
    if (this.replay) { input.read(); this.replay.update(dt); this.ui.onFrame(this); return; }
    const i = input.read(); if (i.pause) this.ui.onPause(!this.paused); if (i.cam) { this.fly(.6); this.cam = this.nextCam; this.ui.onCam(this.cam); }
    if (this.paused) return; this.t += dt; world.time.value = this.t; this.lookT = Math.max(0, this.lookT - dt); this.swT = Math.max(0, (this.swT || 0) - dt);
    if (i.lx || i.ly) { this.yaw = ang(this.yaw - i.lx * .0032); this.pitch = clamp(this.pitch - i.ly * .0026, -1.1, .6); this.lookT = 1.6; }
    if (this.phase === 'intro') { this.intro -= dt; if (i.skip || this.intro <= 0) { this.ui.onStart(); this.first = Math.random() < .5 ? 'blue' : 'red'; if (this.drill) this.attempt(); else this.kickoff(this.first); i.shoot = false; this.wasShoot = true; } }
    this.rules(dt); this.roles();
    for (const p of this.players) {
      if (p !== this.me) p.stam = Math.min(1, p.stam + dt / 20); p.cd = Math.max(0, p.cd - dt); p.kickT = Math.max(0, p.kickT - dt); p.brake = 0; p.lean = 0;
      if (p.down > 0) { p.down -= dt; p.v = Math.max(0, p.v - 7 * dt); this.step(p, dt); }
      else if (p.slide > 0) this.sliding(p, dt);
      else if (this.phase === 'intro') this.walkOut(p, dt);
      else if (this.star?.p === p && this.phase === 'dead') this.party(p, dt);
      else if (p === this.taker && this.phase === 'walk') this.go(p, this.spot.x - Math.sin(this.spot.a) * .5, this.spot.z - Math.cos(this.spot.a) * .5, 6.5, dt);
      else if (p.mine && !this.auto) this.control(p, i, dt); else this.brain(p, dt);
    }
    if (this.star && i.skip && this.deadT < 6) this.deadT = Math.min(this.deadT, .05); this.chat(dt);
    this.collide(dt); this.moveBall(dt); this.draw(dt); this.rec.sample(dt); this.follow(dt); this.ui.onFrame(this);
  }
  get nextCam() { return this.drill ? 5 - this.cam : (this.cam + 1) % CAMS.length; } // на ударах и пенальти камера только за игроком или от первого лица: видно ворота
  get stamina() { return this.me.stam; }
  // Управление переходит к другому игроку своей команды
  // Направление взгляда сохраняется, поэтому кнопки движения после смены игрока значат то же самое
  select(p) {
    if (this.auto || !p || p === this.me || p.side !== this.team) return; const o = this.me; o.mine = false; o.think = .3; o.model.hideHead(false); p.mine = true; this.me = p;
    const b = this.ball; if (this.cam === 3) this.yaw = b.owner === p ? p.a : Math.atan2(b.x - p.x, b.z - p.z); this.yawV = 0; this.lookT = 0; this.eyeY = undefined; this.aim = null; this.swT = .8; this.pop = 1; this.pre = 0; this.wasDir = undefined; if (this.cam > 1) this.fly(.45); this.ui.onSelect(p);
  }
  fly(t) { this.from = { p: this.camera.position.clone(), q: this.camera.quaternion.clone(), f: this.camera.fov, t, T: t }; } // плавный перелёт камеры
  // ближайший к мячу полевой игрок, кроме текущего
  // Кто удобнее всего для отбора: ближе к точке, где мяч скоро окажется, и между мячом и своими воротами.
  // Повторное нажатие перебирает следующих, а не возвращает к только что покинутому
  closest(cycle) {
    const at = this.ahead(.5), o = this.ball.owner; if (o) { at.x += Math.sin(o.a) * o.v * .6; at.z += Math.cos(o.a) * o.v * .6; } if (!cycle || this.t - (this.cycT ?? -9) > 1.5) this.seen = new Set();
    const cost = p => dist(p, at) + (o && o.side !== p.side && (p.x - at.x) * p.s > 1 ? 5 : 0) + (p.slide > 0 ? 6 : 0), list = this.players.filter(p => p.side === this.team && !p.keeper && p !== this.me && p.down <= 0).sort((a, b) => cost(a) - cost(b));
    const q = list.slice(0, 4).find(p => !this.seen.has(p)) || list[0]; if (cycle === 2) { this.seen.add(this.me); this.cycT = this.t; } return q;
  }
  // мяч летит моему игроку
  get coming() { const b = this.ball; return !b.owner && b.target === this.me && this.phase === 'play' && b.shotT < 3; }
  get minute() { return Math.min(this.clock / HALF * 45, this.extra ? 999 : this.half * 45); }
  say(t) { this.ui.onSay(t); }
  // навык своего футболиста: 0 при 78, 1 при 96, 1.5 при 123; у остальных игроков всегда 0
  sk(p, k) { if (p !== this.hero) return 0; const v = this.skills[k] ?? 78; return v > 96 ? 1 + (v - 96) / 54 : (v - 78) / 18; }
  // события для комментатора
  tell(type, p, q, o = {}) { if (type === 'walk' && this.names.blue !== 'Синие') type = 'walkclub'; const mine = this.score[this.team], his = this.score[other(this.team)]; this.ui.onEvent(type, { p: p?.name, pl: p?.last, q: q?.name, s: `${this.score.blue}:${this.score.red}`, m: Math.max(1, Math.ceil(this.minute)), c: this.cup, a: this.names.blue, b: this.names.red, land: p?.land, first: p && !p.told, mood: this.mood, ours: p?.side === this.team, hero: p === this.hero && !!p, num: p?.number, mine, his, ...o }); if (p === this.hero && type === 'hero') p.told = true; }
  chat(dt) {
    const bl = this.ball, hot = this.phase === 'play' ? clamp((Math.abs(bl.x) - 16) / 30, 0, 1) * clamp(1.25 - Math.abs(bl.z) / 34, .2, 1) : 0, close = Math.abs(this.score.blue - this.score.red) < 2; sound.update(hot, dt, this.extra ? .3 : this.minute > 80 && close ? .18 : 0);
    const o = this.ball.owner; this.evT += dt; if (this.phase !== 'play' || o?.fixed) return; const m = this.minute;
    if (o && !o.keeper && o.x * o.s > 30 && this.hot !== o) { this.hot = o; this.tell('danger', o); } if (o && o.x * o.s < 22) this.hot = null;
    if (this.evT > 13) { this.evT = 0; this.tell(!this.extra && m > 83 ? 'late' : Math.random() < .4 ? 'time' : 'calm'); }
  }
  // автор гола отбегает от ворот, поворачивается к камере и празднует
  party(p, dt) {
    const st = this.star; st.t += dt; if (!st.on) { this.go(p, st.x, st.z, 6.2, dt); if (dist(p, st) < .8 || st.t > 2.6) { st.on = true; st.t0 = st.t; if (p === this.hero) this.tell('cheer', p, null, { n: cheerName(st.id) }); } return; }
    p.v = Math.max(0, p.v - 14 * dt); this.spin(p, clamp(ang(-p.a) * 6, -7, 7), 14, dt); this.step(p, dt);
  }
  startReplay(g) { this.replay = new Replay(this, g.rec); }
  stopReplay() { this.replay = null; for (const p of this.players) p.model.prev = null; }

  // ---------- правила ----------
  rules(dt) {
    if (this.phase === 'dead') {
      if ((this.deadT -= dt) > 0) return;
      const n = this.next;
      if (n.type === 'drill') return this.attempt(); if (n.type === 'end') { this.phase = 'over'; this.ui.onEnd(this); return; }
      if (n.type === 'kick') { this.kickoff(n.side); return; }
      Object.assign(this.ball, { x: n.x, y: R, z: n.z, vx: 0, vy: 0, vz: 0, owner: null, target: null, shooter: null }); this.spot = n;
      const team = this.players.filter(p => p.side === n.side), field = team.filter(p => !p.keeper && p.down <= 0).sort((a, b) => dist(a, n) - dist(b, n)), ours = n.side === this.team && !this.auto;
      this.taker = n.type === 'goal' ? team.find(p => p.keeper) : ours && n.type === 'pen' ? this.hero : field[0];
      this.phase = 'walk'; this.walkT = 0;
    } else if (this.phase === 'walk') {
      this.walkT += dt; const k = this.taker, n = this.spot;
      if (dist(k, n) < .9 || this.walkT > (n.type === 'pen' ? 4.5 : 3.2)) this.begin(k, n);
    } else if (this.drill) this.drilling(dt);
    else if (this.phase === 'play') {
      if (!this.ball.owner?.fixed) this.clock += dt;
      if (!this.extra && this.clock >= HALF * this.half && !this.ball.owner?.fixed) {
        sound.whistle(this.half === 1 ? 2 : 3); const tie = this.score.blue === this.score.red;
        if (this.half === 1 && !this.train) { this.half = 2; this.tell('half'); this.ui.onBanner('Перерыв', `${this.names.blue} ${this.score.blue}:${this.score.red} ${this.names.red}`); this.stop({ type: 'kick', side: other(this.first) }, 3); }
        else if (tie && this.decisive) { this.extra = true; this.tell('extra'); this.ui.onBanner('Дополнительное время', 'Играем до первого гола'); this.stop({ type: 'kick', side: this.first }, 3); }
        else { this.final(); this.ui.onBanner('Матч окончен', `${this.names.blue} ${this.score.blue}:${this.score.red} ${this.names.red}`); this.stop({ type: 'end' }, 2.6); }
      }
    }
  }
  // ---------- тренировка ----------
  // Одна попытка: пас от партнёра под удар или пенальти
  attempt() {
    this.tries++; this.ui.onWipe(); this.rec.clear(); this.star = null; this.liveT = 0; this.hitT = 0; this.volley = null; this.charge = 0; const h = this.hero, s = h.s, k = this.players.find(p => p.keeper), mates = this.players.filter(p => p !== h && p !== k);
    h.home = this.drill === 'pens' ? { x: s * (X - 11.5), z: 0 } : { x: s * rnd(41, 32), z: rnd(10, -10) }; mates.forEach((p, i) => p.home = { x: s * FEED[i][0], z: FEED[i][1] }); k.home = { x: s * (X - .6), z: 0 };
    for (const p of this.players) Object.assign(p, { x: p.home.x, z: p.home.z, v: 0, w: 0, tx: null, mark: null, still: true, slide: 0, down: 0, dive: 0, fixed: false, hold: 0, cheer: false, stam: 1, a: p === k ? -s * Math.PI / 2 : Math.atan2(h.home.x - p.home.x, h.home.z - p.home.z) }); h.a = Math.atan2(s * X - h.home.x, -h.home.z);
    this.select(h); Object.assign(this.ball, { vx: 0, vy: 0, vz: 0, y: R, owner: null, target: null, shooter: null, last: h, side: h.side, curl: 0 }); this.from = null;
    if (this.drill === 'pens') { this.spot = { type: 'pen', side: h.side, x: s * (X - 11), z: 0, a: s * Math.PI / 2 }; this.taker = h; Object.assign(this.ball, { x: this.spot.x, z: 0 }); this.begin(h, this.spot); }
    else { const f = this.feeder = mates[Math.random() * mates.length | 0]; this.spot = null; Object.assign(this.ball, { x: f.x + Math.sin(f.a) * .5, z: f.z + Math.cos(f.a) * .5 }); this.phase = 'ready'; this.readyT = .9; this.yaw = h.a; }
    this.fo = { x: this.ball.x, z: this.ball.z, zoom: 1 };
  }
  drilling(dt) {
    if (this.phase === 'ready') { if ((this.readyT -= dt) <= 0) { this.phase = 'play'; this.passTo(this.feeder, this.hero, .3); } return; }
    const b = this.ball; if (this.phase !== 'play' || b.owner?.fixed) return; this.liveT += dt; if (b.shooter) this.hitT ||= this.liveT;
    if (b.owner?.keeper) this.missed('Вратарь поймал'); else if (this.hitT && this.drill === 'pens' && b.last?.keeper) this.missed('Вратарь отбил'); else if (this.hitT && this.liveT - this.hitT > 3.5) this.missed('Вратарь спас ворота'); else if (this.liveT > 12) this.missed('Время вышло');
  }
  missed(t) { this.score[other(this.team)]++; this.ui.onBanner(t, `Попытка ${this.tries} из ${TRIES}`, ''); this.nextTry(1.6); }
  nextTry(t) { this.stop({ type: this.tries < TRIES ? 'drill' : 'end' }, t); }
  final() { const a = this.score[this.team], b = this.score[other(this.team)]; this.tell(a > b ? 'win' : a < b ? 'loss' : 'draw'); }
  stop(n, t) { this.phase = 'dead'; this.next = n; this.deadT = t; const o = this.ball.owner; if (o) { o.fixed = false; this.ball.owner = null; } this.charge = 0; }
  begin(k, n) {
    this.select(k);
    k.a = n.a; k.v = 0; k.x = n.x - Math.sin(n.a) * .5; k.z = n.z - Math.cos(n.a) * .5; k.fixed = n.type; k.think = k.mine && !this.auto ? 12 : n.type === 'pen' ? 2.4 : rnd(1.5, .9);
    Object.assign(this.ball, { owner: k, side: k.side, vx: 0, vy: 0, vz: 0 }); this.grab = 1; this.phase = 'play'; if (k.mine) { this.yaw = n.a; if (n.type !== 'kick') this.say(n.type === 'throw' ? 'Твой аут: выбери сторону и отдай пас' : 'Твой удар: прицелься, потом пас или удар'); } sound.whistle();
  }
  kickoff(side) {
    this.tell(this.clock < 1 ? 'kickoff' : this.half === 2 && !this.second ? 'second' : 'restart'); if (this.half === 2) this.second = true; this.star = null; this.rec.clear(); this.evT = 0;
    this.ui.onWipe(); for (const p of this.players) { Object.assign(p, { x: p.home.x, z: p.home.z, a: Math.PI / 2 * p.s, v: 0, w: 0, tx: null, mark: null, still: true, slide: 0, down: 0, dive: 0, fixed: false, cheer: false }); }
    const k = this.players.find(p => p.side === side && p.i === 9); this.spot = { type: 'kick', side, x: 0, z: 0, a: Math.PI / 2 * k.s }; this.taker = k; this.select(this.hero); Object.assign(this.ball, { x: 0, y: R, z: 0, target: null, shooter: null }); this.begin(k, this.spot); this.yaw = this.me.a; this.from = null; this.fo = { x: 0, z: 0, zoom: 1 };
  }
  out() { // мяч покинул поле?
    const b = this.ball; if (this.phase !== 'play' || b.owner?.fixed) return;
    if (this.drill && (Math.abs(b.x) > X + R || Math.abs(b.z) > Z + R)) { if (b.x * this.hero.s > X && Math.abs(b.z) < GZ && b.y < GH) return this.goal(this.team); return this.missed('Мимо'); }
    if (Math.abs(b.x) > X + R) {
      const s = Math.sign(b.x), att = s > 0 ? 'blue' : 'red', def = other(att);
      if (Math.abs(b.z) < GZ && b.y < GH) return this.goal(att);
      sound.whistle(); const z = Math.sign(b.z) || 1;
      if (b.side === att) { this.say('Удар от ворот'); if (b.shooter) this.tell('miss'); this.stop({ type: 'goal', side: def, x: s * (X - 5.5), z: z * 5, a: -s * Math.PI / 2 }, 1.3); }
      else { this.say('Угловой'); this.tell('corner'); this.stop({ type: 'corner', side: att, x: s * (X - .3), z: z * (Z - .3), a: Math.atan2(-s * 9, -z * 30) }, 1.3); }
    } else if (Math.abs(b.z) > Z + R) { const z = Math.sign(b.z); sound.whistle(); this.say('Аут'); this.tell('throw'); this.stop({ type: 'throw', side: other(b.side), x: clamp(b.x, -X + 1, X - 1), z: z * Z, a: z > 0 ? Math.PI : 0 }, 1); }
  }
  goal(side) {
    if (this.drill) { const who = this.ball.last?.side === side ? this.ball.last : this.hero; this.score[side]++; this.goals.push({ side, who, own: false, name: who.name, when: `Попытка ${this.tries}`, min: this.tries, mine: who === this.hero, rec: this.rec.mark(who, Math.sign(this.ball.x)) }); sound.hit('net', 1); this.ui.onBanner('Гол!', `Попытка ${this.tries} из ${TRIES}`, side); return this.nextTry(2.6); }
    this.score[side]++; const b = this.ball, sc = b.shooter?.side === side ? b.shooter : b.last?.side === side ? b.last : null, own = !sc, who = sc || b.last, min = Math.min(Math.floor(this.minute) + 1, this.extra ? 999 : 90);
    const n = this.goals.filter(g => g.who === sc && !g.own).length, far = sc && Math.hypot(this.shotX - Math.sign(b.x) * X, this.shotZ) > 21;
    this.goals.push({ side, who, own, name: who.name + (own ? ' (автогол)' : ''), min, mine: who === this.hero, rec: this.rec.mark(who, Math.sign(b.x)) });
    this.tell(own ? 'own' : n === 2 ? 'hat' : n === 1 ? 'double' : this.shotPen ? 'goalpen' : this.score.blue === this.score.red ? 'equal' : far ? 'goalfar' : 'goal', who);
    if (sc) { const gs = Math.sign(b.x); this.star = { p: sc, t: 0, on: false, id: sc === this.hero ? this.signature : randomCheer(), x: clamp(sc.x * gs, 30, 44) * gs, z: clamp(sc.z + 5, -14, 18) }; this.fly(1); } sound.hit('net', 1); sound.whistle(2); for (const p of this.players) p.cheer = p.side === side;
    this.ui.onBanner('Гол!', `${who.name}${own ? ', автогол' : ''}, ${min}-я минута`, side); this.stop(this.extra ? { type: 'end' } : { type: 'kick', side: other(side) }, this.star ? 8.5 : 4.2);
  }
  foul(p, v) {
    if (this.phase !== 'play' || this.drill) return; sound.whistle(); const s = v.s, x = clamp(v.x, -X + 1, X - 1), z = clamp(v.z, -Z + 1, Z - 1), pen = x * s > X - 16.5 && Math.abs(z) < 20.16, card = !this.train && !p.cards && Math.random() < .4 && ++p.cards; this.tell(pen ? 'pen' : card ? 'card' : 'foul', p);
    this.ui.onBanner(pen ? 'Пенальти!' : 'Фол', `${p.name}${card ? ' получает жёлтую карточку' : ' сбивает соперника'}`, card ? 'card' : p.side); const gx = s * X;
    this.stop(pen ? { type: 'pen', side: v.side, x: s * (X - 11), z: 0, a: s * Math.PI / 2 } : { type: 'free', side: v.side, x, z, a: Math.atan2(gx - x, -z), victim: v }, 2);
  }

  // ---------- мяч ----------
  kick(p, vx, vy, vz, o = {}) { const b = this.ball; if (p.fixed) { b.x = this.spot.x; b.z = this.spot.z; } this.kx = p.x; this.kz = p.z; Object.assign(b, { owner: null, vx, vy, vz, last: p, side: p.side, target: o.target || null, shooter: o.shot ? p : null, curl: o.curl || 0, shotT: 0, react: rnd(.46, .26) }); if (b.y < R) b.y = R; p.cd = .5; p.kickT = .36; p.fixed = false; p.hold = 0; sound.kick(Math.hypot(vx, vz) / 30); if (p === this.me && !this.auto) { if (o.target && !o.target.keeper) this.select(o.target); else if (p.keeper) this.select(this.closest()); } } // отдал пас — сразу играешь за того, кому он адресован
  passTo(p, q, err = 1) {
    err *= 1 - .55 * this.sk(p, 'pass');
    let d = dist(p, q), t = d / 13; const tx = q.x + Math.sin(q.a) * q.v * t * .75 + gauss() * err * d * .03, tz = clamp(q.z + Math.cos(q.a) * q.v * t * .75, -Z + 1, Z - 1) + gauss() * err * d * .03; d = Math.hypot(tx - p.x, tz - p.z) || 1;
    const loft = p.fixed === 'throw' || p.fixed === 'corner' || d > 27 || (d > 12 && this.block(p, q) < .9), nx = (tx - p.x) / d, nz = (tz - p.z) / d;
    if (loft) { const T = Math.max(.55, d / (p.fixed === 'throw' ? 13 : 19)), v = d / T; this.kick(p, nx * v, (G * T) / 2 - (this.ball.y - .5) / T, nz * v, { target: q }); } else { const v = Math.min(25, 5.5 + d * .68); this.kick(p, nx * v, .4, nz * v, { target: q }); }
  }
  shoot(p, z, y, speed, err) {
    if (p === this.hero) { const k = this.sk(p, 'shot'), in_ = p.z * p.s * this.foot < -5; err *= (1 - .45 * k) * (in_ ? .85 : 1); speed += 2 * k; } // с «чужого» фланга рабочей ногой бить удобнее
    this.shotX = p.x; this.shotZ = p.z; this.shotPen = p.fixed === 'pen'; this.tell(Math.hypot(p.s * X - p.x, p.z) > 22 ? 'farshot' : 'shot', p);
    const gx = p.s * X, tz = z + gauss() * err, ty = Math.max(.15, y + gauss() * err * .45), dx = gx - this.ball.x, dz = tz - this.ball.z, d = Math.hypot(dx, dz) || 1, T = d / speed, curl = d > 11 && p.fixed !== 'pen' ? -p.s * (p === this.hero ? this.foot : p.i % 4 ? 1 : -1) * rnd(4.6, 1.4) : 0; this.kick(p, dx / T, (ty - this.ball.y) / T + .5 * G * T, dz / T - curl * T / 2, { shot: true, curl });
  }
  block(p, q) { let m = 99; const dx = q.x - p.x, dz = q.z - p.z, l = dx * dx + dz * dz || 1; for (const o of this.players) if (o.side !== p.side) { const t = clamp(((o.x - p.x) * dx + (o.z - p.z) * dz) / l, .08, 1); m = Math.min(m, Math.hypot(p.x + dx * t - o.x, p.z + dz * t - o.z)); } return m; }
  near(p, side) { let m = 99; for (const o of this.players) if (o.side === side && o !== p) m = Math.min(m, dist(o, p)); return m; }
  ahead(t) { const b = this.ball, k = (1 - Math.exp(-.55 * t)) / .55; return { x: b.x + b.vx * k, z: b.z + b.vz * k }; }
  take(p) { const b = this.ball, was = b.last;
    if (was && was !== p && this.phase === 'play') { if (was.side !== p.side) this.tell(p.keeper ? 'catch' : 'steal', p); else if (p === this.hero && Math.random() < .5) this.tell('hero', p); else if (!p.keeper) this.tell(this.kx !== undefined && Math.hypot(this.kx - p.x, this.kz - p.z) > 28 ? 'long' : 'pass', p, was); }
    b.owner = p; p.head = null; this.grab = 0; b.side = p.side; b.last = p; b.target = null; b.shooter = null; b.vx = b.vy = b.vz = 0; p.think = rnd(.5, .15); if (p.keeper) { p.hold = 1; p.think = rnd(1.8, 1.1); p.dive = 0; } if (p.side === this.team) this.select(p); else if (!this.auto && !(this.swT > 0)) { const q = this.closest(), d = dist(this.me, p); if (q && d > 11 && dist(q, p) < d * .6) this.select(q); }
    if (p.mine && !this.auto) { p.think = p.keeper ? 7 : 9; if (this.pre > 0 && this.phase === 'play' && !p.keeper) { this.pre = 0; this.quick = true; } } }
  moveBall(dt) {
    const b = this.ball, o = b.owner, px = b.x, pz = b.z, py = b.y;
    if (o) {
      const f = o.fixed, sx = Math.sin(o.a), cz = Math.cos(o.a);
      let r = f ? .5 : .5 + o.v * .055 + (.5 - .5 * Math.cos(o.model.phase * 2)) * o.v * .045, y = R; if (o.mine && this.cam === 3 && !f) r += .45; if (o.hold) { r = .34; y = 1.12; } if (f === 'throw') { r = .05; y = 2.05 * o.model.root.scale.x; }
      this.grab = Math.min(1, this.grab + dt * 4); const e = 1 - Math.exp(-dt * (f ? 25 : 5 + 13 * this.grab)); b.x += (o.x + sx * r - b.x) * e; b.z += (o.z + cz * r - b.z) * e; b.y += (y - b.y) * e; b.vx = sx * o.v; b.vz = cz * o.v; b.vy = 0;
      if (!f && !o.hold && this.phase === 'play') for (const p of this.players) if (p.side !== o.side && !p.cd && p.down <= 0 && p.slide <= 0 && dist(p, b) < 1) {
        const rate = (1 + .4 * this.sk(p, 'def')) * (1 - .4 * this.sk(o, 'drib')) * (p.mine && !this.auto ? 3.2 : o.mine && !this.auto ? (o.v > 6 ? 1.6 : 1.1) : 1); if (Math.random() < rate * dt) { o.cd = .7; this.take(p); sound.kick(.2); break; }
      }
    } else {
      b.vy -= G * dt; if (b.curl && b.shooter && b.last === b.shooter && b.y > R + .02) b.vz += b.curl * dt; const drag = Math.exp(-dt * (b.y > R + .05 ? .08 : .55)); b.vx *= drag; b.vz *= drag; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.shotT += dt;
      if (b.y < R) { b.y = R; if (b.vy < -2) sound.hit('bounce', Math.min(1, -b.vy / 11)); b.vy = b.vy < -1 ? -b.vy * .55 : 0; const v = Math.hypot(b.vx, b.vz), k = v > .01 ? Math.max(0, v - (this.mood === 'rain' ? .75 : 1.1) * dt) / v : 0; b.vx *= k; b.vz *= k; }
      this.frame(px, py, pz); if (Math.abs(b.x) > X + 6.8 && b.y < 1.1) { b.x = Math.sign(b.x) * (X + 6.8); b.vx *= -.4; } if (Math.abs(b.z) > Z + 4.8 && b.y < 1.1 && Math.abs(b.z) < Z + 5.6) { b.z = Math.sign(b.z) * (Z + 4.8); b.vz *= -.4; }
      if (this.phase === 'play') {
        let best = null, bd = 9;
        for (const p of this.players) { if (p.cd || p.down > 0 || p.slide > 0) continue; const d = dist(p, b), own = p.keeper && p.x * -p.s > X - 16.5 && Math.abs(p.z) < 20, reach = own ? (p.dive > 0 ? .92 : .72) : .85; if (d < reach && b.y < (own ? 2.35 : 1.85) && d < bd) { best = p; bd = d; } }
        if (best) {
          const sp = Math.hypot(b.vx, b.vz), own = best.keeper;
          if (own && sp > 17 && Math.random() < .6) { b.vx *= -.25; b.vz = (Math.sign(b.z - best.z) || 1) * rnd(9, 4); b.vy = rnd(4, 1); best.cd = .6; b.last = best; b.side = best.side; sound.kick(.5); this.tell('save', best); }
          else if (!own && sp > 21) { b.vx *= rnd(.35, -.2); b.vz = b.vz * .3 + rnd(3, -3); b.vy = rnd(3.5, .5); best.cd = .35; if (b.shooter) this.tell('block', best); b.last = best; b.side = best.side; b.target = null; }
          else this.take(best);
        }
      }
    }
    const m = this.bm, dx = b.x - px, dz = b.z - pz, q = Math.hypot(dx, dz); if (q > .0005) m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dz / q, 0, -dx / q), Math.min(.6, q / R)));
    this.out(); m.position.set(b.x, b.y, b.z);
  }
  frame(px, py, pz) { // штанги, перекладина и сетка
    const b = this.ball, s = Math.sign(b.x), g = X, a = Math.abs(b.x), was = Math.abs(px);
    if (was <= g && a > g && Math.sign(px) === s) { const post = Math.abs(Math.abs(b.z) - GZ) < .16 && b.y < GH + .1, bar = Math.abs(b.y - GH) < .16 && Math.abs(b.z) < GZ + .1; if (post || bar) { b.x = s * (g - .02); b.vx *= -.55; if (post) b.vz += rnd(3, -3); else b.vy = -Math.abs(b.vy) * .5; sound.hit('post', 1); this.tell(post ? 'post' : 'bar'); return; } }
    if (a > g && a < g + 2.1) { if (Math.abs(pz) < GZ && py < GH) { if (a > g + 1.8) { b.x = s * (g + 1.8); b.vx *= -.08; b.vz *= .3; } if (Math.abs(b.z) > GZ - .12) { b.z = Math.sign(b.z) * (GZ - .12); b.vz *= -.1; } if (b.y > GH - .15) { b.y = GH - .15; b.vy = 0; } } else if (Math.abs(b.z) < GZ && b.y < GH) { b.vx *= .2; b.vz *= -.2; b.z = pz; b.y = Math.max(py, R); } }
  }

  // ---------- игрок под управлением ----------
  worldDir(i) { return Math.hypot(i.x, i.y) > .12 ? (this.cam > 1 ? this.yaw : Math.PI) + Math.atan2(-i.x, i.y) : null; }
  control(p, i, dt) {
    const b = this.ball, mine = b.owner === p, dir = this.worldDir(i), mag = Math.hypot(i.x, i.y), hitShoot = i.shoot && !this.wasShoot, rel = !i.shoot && this.wasShoot; this.wasShoot = i.shoot;
    this.pre = Math.max(0, (this.pre || 0) - dt); this.aim = mine || this.coming ? this.passTarget(p, dir ?? p.a) : null;
    // удар: держать — сила, отпустить — бить; можно зажать заранее и ударить с лёта
    if (hitShoot) this.charge = .001; if (i.shoot && this.charge) this.charge = Math.min(1, this.charge + dt / .85);
    if (rel && this.charge) { if (mine) this.myShot(p, dir, this.charge); else if (!b.owner && (dist(p, b) < 9 || b.target?.side === p.side)) this.volley = { t: .6, c: this.charge }; this.charge = 0; }
    if (this.volley && (this.volley.t -= dt) < 0) this.volley = null; if (this.volley && mine) { this.myShot(p, dir, this.volley.c); this.volley = null; }
    if (i.pass && this.phase === 'play') { i.pass = false; if (b.owner === p) this.myPass(p, dir); else if (this.coming && dist(p, b) < 16) this.pre = 1.2; else if (p.slide <= 0) { this.select(this.closest(2)); return; } }
    if (this.quick) { this.quick = false; if (b.owner === p && this.phase === 'play') { this.myPass(p, dir); return; } } // пас в одно касание: кнопку нажали, пока мяч летел
    if (i.slide && b.owner !== p && !p.fixed && this.phase === 'play') { this.startSlide(p, dir ?? p.a); return; }
    if (p.fixed || (p.hold && b.owner === p)) { p.v = 0; if (dir !== null) p.a = ang(p.a + clamp(ang(dir - p.a), -2.6 * dt, 2.6 * dt)); p.think -= dt; if (p.think < 0) this.myPass(p, null); return; }
    // Приём: игрок сам выходит на мяч. Стик, который держали ещё для паса, не сбивает его с пути; новое движение сразу даёт полный контроль
    if (this.coming) {
      const now = dir === null ? null : dir; if (this.wasDir === undefined) this.wasDir = now; const same = now === null || this.wasDir !== null && Math.abs(ang(now - this.wasDir)) < .5; if (now === null) this.wasDir = null;
      if (same) { let at = this.ahead(0); for (let t = 0; t < 2.5; t += .05) { at = this.ahead(t); if (dist(p, at) - .4 < 6.8 * t) break; } this.go(p, at.x, at.z, i.sprint ? 7.8 : 6.8, dt); return; }
    }
    // инерция: разгон, широкая дуга на скорости, торможение при резком развороте
    if (p.stam < .02) p.empty = true; if (p.stam > .15) p.empty = false; const sprint = i.sprint && !p.empty && mag > .3; let want = 0;
    if (dir !== null) {
      const turn = ang(dir - p.a); want = (i.slow ? 1.7 : sprint ? (p === this.hero ? this.top : p.pace + .3) : 5.6) * (i.slow ? 1 : clamp(mag, .3, 1)) * (b.owner === p ? .92 + .05 * this.sk(p, 'drib') : 1); if (Math.abs(turn) > 1.3 && p.v > 3) { want = 1.6; p.brake = 1; }
      const rate = p.v < 2 ? 13 : p.v < 6 ? 8 : 4.8, want2 = clamp(turn * 11, -rate, rate); p.w += (want2 - p.w) * Math.min(1, dt * 22); const d = p.w * dt; p.a = ang(p.a + d); p.lean = clamp(-p.w * p.v * .007, -.2, .2);
    } else { p.brake = p.v > 3 ? 1 : 0; p.w = 0; }
    const acc = want > p.v ? (p.v < 4 ? 9.5 : 4.4) : (p.brake ? 17 : 9); p.v += clamp(want - p.v, -acc * dt, acc * dt); p.stam = clamp(p.stam + (sprint && p.v > 5.5 ? -dt / (14 * (1 + .45 * this.sk(p, 'stam'))) : dt / (p.v > 3 ? 24 : 11)), 0, 1); this.step(p, dt);
  }
  myShot(p, dir, c) {
    const gx = p.s * X, face = dir ?? p.a, toGoal = Math.atan2(gx - p.x, -p.z), off = Math.abs(ang(face - toGoal)), d = Math.hypot(gx - p.x, p.z);
    if (off < 1.15 && d < 45) { // прицел: куда направлен игрок, туда и угол ворот
      const run = Math.sin(face) * p.s, line = run > .2 ? p.z + Math.cos(face) / run * Math.abs(gx - p.x) : Math.sign(Math.cos(face)) * 3, z = clamp(line, -3.2, 3.2); this.shoot(p, z, .25 + c * c * 2.35, 17 + c * 14, .12 + d * .018 + (this.near(p, other(p.side)) < 1.5 ? .35 : 0));
    } else { const v = 10 + c * 18; this.kick(p, Math.sin(face) * v, 1 + c * 7, Math.cos(face) * v); }
  }
  // кому уйдёт пас: этот партнёр подсвечен кольцом
  passTarget(p, face) {
    let best = null, bs = 1.05;
    for (const q of this.players) if (q.side === p.side && q !== p && !(q.keeper && p.fixed)) { const d = dist(p, q), t = Math.abs(ang(Math.atan2(q.x - p.x, q.z - p.z) - face)); if (d < 3 || d > 48) continue; const sc = t - (q === this.aim ? .15 : 0) + Math.abs(d - 15) * .012 + (this.block(p, q) < 1 ? .25 : 0); if (t < .95 && sc < bs) { bs = sc; best = q; } }
    return best;
  }
  myPass(p, dir) {
    const face = dir ?? p.a; let best = this.passTarget(p, face);
    if (!best && (p.fixed || p.hold || dir === null)) best = this.bestPass(p); // впереди никого: стандарт или пас без направления
    if (best) this.passTo(p, best, .5); else this.kick(p, Math.sin(face) * 15, p.fixed === 'throw' ? 3 : .5, Math.cos(face) * 15);
  }

  // ---------- подкат ----------
  startSlide(p, a) { p.a = a; p.slide = .8; p.won = false; p.v = Math.max(p.v, 6.8); this.charge = 0; }
  sliding(p, dt) {
    p.slide -= dt; p.v = Math.max(1, p.v - 6.5 * dt); this.step(p, dt); const b = this.ball, sx = Math.sin(p.a), cz = Math.cos(p.a);
    if (p.slide > .15 && this.phase === 'play' && !b.owner?.fixed && !b.owner?.hold) {
      if (!p.won && b.y < .7 && Math.hypot(b.x - p.x - sx * .8, b.z - p.z - cz * .8) < .62 + .16 * this.sk(p, 'def')) { p.won = true; this.tell('tackle', p); if (b.owner) { b.owner.cd = .8; } this.kick(p, sx * 6 + rnd(1.5, -1.5), .8, cz * 6 + rnd(1.5, -1.5)); p.kickT = 0; p.cd = .1; }
      for (const o of this.players) if (o !== p && o.down <= 0 && o.side !== p.side && Math.hypot(o.x - p.x - sx * .5, o.z - p.z - cz * .5) < .52) { o.down = 1.5; o.slide = 0; if (b.owner === o) { b.owner = null; } if (!p.won) { this.foul(p, o); break; } }
    }
    if (p.slide <= 0) { p.slide = 0; p.cd = .55; p.v = .5; p.think = .4; }
  }

  // ---------- боты ----------
  step(p, dt) { p.x += Math.sin(p.a) * p.v * dt; p.z += Math.cos(p.a) * p.v * dt; if (this.phase === 'intro') return; const x = clamp(p.x, -X - 6, X + 6), z = clamp(p.z, -Z - 4.2, Z + 4.2); if (x !== p.x || z !== p.z) p.v = Math.min(p.v, 2.5); p.x = x; p.z = z; }
  go(p, x, z, sp, dt, face) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    const exact = sp > 6.8 || p === this.taker; if (d < .4) p.still = true; else if (exact || d > 1.5) p.still = false; // стоящий бот не срывается с места из-за каждого сантиметра
    if (p.still) { p.v = Math.max(0, p.v - 7 * dt); const f = face || this.ball, q = ang(Math.atan2(f.x - p.x, f.z - p.z) - p.a); if (Math.abs(q) > .5) p.turning = true; if (Math.abs(q) < .08) p.turning = false; this.spin(p, p.turning ? clamp(q * 3, -3, 3) : 0, 7, dt); return this.step(p, dt); }
    const t = ang(Math.atan2(dx, dz) - p.a), lim = p.v < 2 ? 6 : 4.6; this.spin(p, clamp(t * 6, -lim, lim), 12, dt); p.lean = clamp(-p.w * p.v * .006, -.18, .18); const want = Math.min(sp, .8 + d * 2.2) * (Math.abs(t) > 1.2 ? .35 : 1); p.v += clamp(want - p.v, -11 * dt, 6 * dt); this.step(p, dt);
  }
  spin(p, want, k, dt) { p.w += (want - p.w) * Math.min(1, dt * k); p.a = ang(p.a + p.w * dt); }
  walkOut(p, dt) { const g = p.path[0]; if (!g) { p.v = Math.max(0, p.v - 8 * dt); return this.step(p, dt); } this.go(p, g.x, g.z, p.path.length > 1 ? 2.6 : 4.2, dt); if (dist(p, g) < .5) p.path.shift(); }
  roles() { // кто бежит за мячом, кто прессингует
    const b = this.ball; this.chase = {};
    for (const side of ['blue', 'red']) {
      if (this.drill && side === this.team) continue; let best = null, bt = 99, at = null;
      for (const p of this.players) {
        if (p.side !== side || p.down > 0 || p.slide > 0 || (p.mine && !this.auto) || p.fixed) continue;
        if (p.keeper && !(b.x * -p.s > X - 15 && Math.abs(b.z) < 17)) continue;
        let t, g;
        if (b.owner) { if (b.owner.side === side || p.keeper) continue; g = { x: b.owner.x - p.s * 1, z: b.owner.z * .985 }; t = dist(p, g) / 7; }
        else for (t = 0; t < 3; t += .05) { g = this.ahead(t); if (dist(p, g) - .4 < 7 * t) break; }
        if (b.target === p) t -= 1; if (this.was?.[side] === p) t -= .3; if (t < bt) { bt = t; best = p; at = g; }
      }
      // не отбирать мяч у своего игрока: пас адресован ему или он явно ближе
      const me = this.me; if (best && !b.owner && !this.auto && me.side === side && !(b.target && b.target !== me && b.target.side === side) && (b.target === me ? b.shotT < 3 : dist(me, at) + 3 < dist(best, at))) best = null;
      (this.was ||= {})[side] = best; this.chase[side] = best && { p: best, at };
    }
  }
  brain(p, dt) {
    const b = this.ball, s = p.s, live = this.phase === 'play';
    if (p.keeper) return this.keeper(p, dt); if (this.drill) return this.go(p, p.home.x, p.home.z, 4, dt);
    if (b.owner === p) return this.carry(p, dt);
    if (p.cheer && this.phase === 'dead') { const st = this.star, r = p.keeper ? 9 : 2.9 + (p.i % 2) * 1.1, a = (p.i - 5.5) * .27; return st ? this.go(p, st.x + Math.sin(a) * r, st.z - Math.cos(a) * r, 5.6, dt, st) : this.go(p, p.x, p.z, 2, dt); }
    if (this.star && this.phase === 'dead') return this.go(p, p.home.x, p.home.z * .8, 2.6, dt); // соперники бредут к центру
    const n = this.spot, wait = this.phase === 'walk' || b.owner?.fixed; let x, z, sp = 5, soft = false;
    const c = this.chase[p.side];
    if (live && !wait && c?.p === p && !(b.owner?.hold)) { x = c.at.x; z = c.at.z; sp = p.pace; if (b.owner && dist(p, b.owner) < 2.1 && b.owner.v > 3 && !(b.x * -s > X - 17 && Math.abs(b.z) < 20) && Math.random() < .13 * dt * 3 && !p.cd) return this.startSlide(p, Math.atan2(b.x + b.vx * .2 - p.x, b.z + b.vz * .2 - p.z)); }
    else {
      const att = (b.owner?.side || b.side) === p.side, u = b.x * s, hx = p.home.x * s, line = p.i > 7 ? 1.05 : 1; x = att ? hx * line + 25 + u * .62 : hx + 7 + u * .55; x = clamp(x, -45, att ? 43 : 30); z = p.home.z * (att ? 1 : .72) + b.z * (att ? .18 : .32) + Math.sin(this.t * .5 + p.wob) * 3; x += Math.cos(this.t * .4 + p.wob) * 2.5; z = clamp(z, -31, 31); x *= s;
      if (att && p.i > 7 && u > 22) { x = s * clamp(u + 4, 34, 45); z = clamp((p.i - 9) * -s * -9 + Math.sin(this.t + p.wob) * 3, -14, 14); }
      if (!att) { p.markT = (p.markT || 0) - dt; let q = p.mark; if (p.markT <= 0) { p.markT = rnd(1.4, .8); q = null; let qd = 9; for (const o of this.players) if (o.side !== p.side && !o.keeper && o !== b.owner) { const d = Math.hypot(o.x - x, o.z - z) - (o === p.mark ? 2.5 : 0); if (d < qd) { qd = d; q = o; } } p.mark = q; } if (q) { x = x * .35 + (q.x - s * 1.6) * .65; z = z * .35 + q.z * .65; } }
      const d = Math.hypot(x - p.x, z - p.z); sp = clamp(1.3 + d * .5, 1.5, p.pace * .92); soft = true;
    }
    if (wait && n) [x, z] = this.keepOff(p, x, z);
    const k = p.tx == null ? 1 : 1 - Math.exp(-dt * (soft ? 2.2 : 10)); p.tx = p.tx == null ? x : p.tx + (x - p.tx) * k; p.tz = p.tz == null || k === 1 ? z : p.tz + (z - p.tz) * k; this.go(p, p.tx, p.tz, sp, dt); // цель сглажена
  }
  keepOff(p, x, z) { // дистанция при стандартах
    const n = this.spot; if (n.type === 'pen' || (n.type === 'goal' && p.side !== n.side)) { const e = Math.sign(n.x); if (x * e > X - 18) x = e * (X - 18 - (p.i % 3)); }
    if (n.type === 'kick') x = -p.s * Math.max(.8, -x * p.s); if (p.side !== n.side) { const r = n.type === 'throw' ? 3 : 9.6, d = Math.hypot(x - n.x, z - n.z); if (d < r) { const k = r / (d || 1); x = n.x + (x - n.x) * k - (d < .1 ? p.s * r : 0); z = n.z + (z - n.z) * k; } } return [x, z];
  }
  carry(p, dt) {
    const s = p.s, foe = other(p.side), gx = s * X, d = Math.hypot(gx - p.x, p.z), press = this.near(p, foe); p.think -= dt;
    if (p.think <= 0) {
      p.think = rnd(.55, .25); const f = p.fixed, corner = Math.sign(rnd(1, -1)) * rnd(3.2, 1.8), openShot = d < 27 && Math.abs(Math.atan2(p.z, gx - p.x * 1)) < 9 && Math.abs(p.z) < 6 + (X - p.x * s) * 1.3;
      if (f === 'pen') return this.shoot(p, corner, rnd(1.6, .3), rnd(26, 21), .35);
      if (openShot && f !== 'throw' && f !== 'corner' && f !== 'kick' && Math.random() < (f ? .6 : d < 13 ? .95 : d < 20 ? .68 : .25)) return this.shoot(p, corner, rnd(1.9, .2), rnd(27, 20), rnd(.3) + d * .038 + (press < 1.6 ? .5 : 0));
      if (f || press < 1.9 || Math.random() < .14) { const q = this.bestPass(p); if (q) return this.passTo(p, q); if (f) return this.kick(p, Math.sin(p.a) * 15, 4, Math.cos(p.a) * 15); }
    }
    if (p.fixed) { p.v = 0; return; }
    let a = Math.atan2(gx * .93 - p.x, -p.z * .9), o = null, od = 5; if (Math.abs(p.z) > 14 && d > 28) a = Math.atan2(s, -p.z * .012);
    for (const q of this.players) if (q.side === foe) { const e = dist(p, q); if (e < od && Math.abs(ang(Math.atan2(q.x - p.x, q.z - p.z) - a)) < 1) { od = e; o = q; } } if (o) { const r = ang(Math.atan2(o.x - p.x, o.z - p.z) - a); p.dodge = p.dodgeT > 0 ? p.dodge : Math.sign(r) || 1; if (!(p.dodgeT > 0)) p.dodgeT = .7; a -= p.dodge * (1.15 - od * .2); } p.dodgeT = (p.dodgeT || 0) - dt; p.head = p.head == null ? a : ang(p.head + ang(a - p.head) * Math.min(1, dt * 5)); a = p.head;
    this.go(p, clamp(p.x + Math.sin(a) * 6, -X + 3, X - 3), clamp(p.z + Math.cos(a) * 6, -Z + 3, Z - 3), press < 4 ? p.pace * .9 : 5.6, dt);
  }
  bestPass(p) {
    let best = null, bs = -1.2;
    for (const q of this.players) { if (q.side !== p.side || q === p || q.down > 0 || (q.keeper && p.x * p.s > -20)) continue; const d = dist(p, q); if (d < 5 || d > (p.fixed === 'throw' ? 24 : 42)) continue;
      let sc = (q.x - p.x) * p.s * .055 + Math.min(4, this.near(q, other(p.side))) * .28 + Math.min(3, this.block(p, q)) * .35 - Math.abs(d - 15) * .035 + rnd(.7) - (q.keeper ? 1 : 0); if (p.fixed === 'corner') sc = -Math.hypot(q.x - p.s * 43, q.z) * .12 + rnd(.8); if (sc > bs) { bs = sc; best = q; } } return best;
  }
  keeper(p, dt) {
    const b = this.ball, s = p.s, gx = -s * X;
    if (b.owner === p) { p.think -= dt; p.v = 0; if (p.think <= 0 && this.phase === 'play') { const q = this.bestPass(p); q ? this.passTo(p, q) : this.kick(p, s * 17, 9, rnd(5, -5)); } else p.a = ang(p.a + clamp(ang(s * Math.PI / 2 - p.a), -4 * dt, 4 * dt)); return; }
    const c = this.chase[p.side], shot = !b.owner && b.vx * -s > 7 && this.phase === 'play', face = Math.atan2(b.x - p.x, b.z - p.z); p.dive = Math.max(0, p.dive - dt);
    if (!shot && c?.p === p) return this.go(p, c.at.x, c.at.z, 7, dt);
    let x, z, sp = 4.2;
    if (shot && b.shotT > b.react) { const t = clamp((p.x - b.x) / b.vx, 0, 2); z = b.z + b.vz * t; x = p.x; sp = 5.6; if (t < .55 && Math.abs(z - p.z) > .7 && Math.abs(z) < 4.6 && !p.dive) { p.dive = .75; p.diveS = Math.sign(z - p.z); } if (p.dive) sp = 5.5; z = clamp(z, -4.3, 4.3); }
    else { const n = this.spot, pen = n?.type === 'pen' && n.side !== p.side && (this.phase === 'walk' || b.owner?.fixed), d = Math.hypot(b.x - gx, b.z) || 1, r = pen ? .3 : clamp(d * .13, .8, b.owner && d < 17 ? 4.5 : 3.2); x = gx + (b.x - gx) / d * r; z = clamp(b.z / d * r, -3, 3); }
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), m = Math.min(d, Math.min(sp, d * 5) * dt); if (d > .02) { p.x += dx / d * m; p.z += dz / d * m; } p.v = Math.min(sp, d * 5) * .6; p.a = ang(p.a + clamp(ang(face - p.a), -7 * dt, 7 * dt));
  }
  collide(dt) {
    const P = this.players;
    for (let a = 0; a < P.length; a++) for (let c = a + 1; c < P.length; c++) { const p = P[a], q = P[c]; if (p.slide > 0 || q.slide > 0 || p.down > 0 || q.down > 0 || p.fixed || q.fixed) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01, r = this.cam === 3 && (p.mine || q.mine) ? .95 : .78; if (d < r) { const k = Math.min((r - d) * 8 * dt, 3.5 * dt) / d / 2; p.x -= dx * k; p.z -= dz * k; q.x += dx * k; q.z += dz * k; } }
    for (const p of P) if (Math.abs(p.x) > X - .4 && Math.abs(p.x) < X + 2.4 && Math.abs(p.z) < 4.1) { // ворота
      const g = Math.sign(p.x), x = p.x * g; for (const z of [-GZ, GZ]) if (Math.abs(p.z - z) < .35 && x > X - .3) p.z = z + (Math.sign(p.z - z) || 1) * .35; if (Math.abs(p.z) < GZ && Math.abs(x - X - 2) < .35) p.x = g * (X + 2 + (Math.sign(x - X - 2) || 1) * .35);
    }
    const n = this.spot; if (n && (this.phase === 'walk' || this.ball.owner?.fixed) && this.me.side !== n.side && !this.auto) { const p = this.me, r = n.type === 'throw' ? 3 : 9.15, d = dist(p, n) || .01; if (d < r) { const k = Math.min(r - d, 6 * dt) / d; p.x += (p.x - n.x) * k; p.z += (p.z - n.z) * k; } }
  }

  // ---------- картинка ----------
  draw(dt) {
    const fp = this.cam === 3 && this.phase !== 'intro' && !this.starCam, o = this.ball.owner;
    for (const p of this.players) {
      const m = p.model; m.root.position.set(p.x, 0, p.z); m.root.rotation.y = p.a; m.animate(dt, p.slide > 0 || p.down > 0 ? 0 : p.v, p.lean, p.brake);
      if (p.slide > 0) m.pose('slide', 0, Math.min(1, (.8 - p.slide) * 9, p.slide * 7 + .2)); else if (p.down > 0) m.pose('fall', 0, Math.min(1, (1.5 - p.down) * 5, p.down * 2.5));
      else if (p.dive > 0) { m.pose('dive', 1 - p.dive / .75, Math.min(1, (.75 - p.dive) * 9, p.dive * 5), this.diveSide(p)); }
      else if (p.kickT > 0) m.pose('kick', 1 - p.kickT / .36, Math.min(1, p.kickT * 12), p === this.hero ? this.foot : 1); else if (o === p && p.hold) m.pose('hold'); else if (o === p && p.fixed === 'throw') m.pose('throw'); else if (this.star?.p === p && this.star.on && this.phase !== 'play') { const q = applyCheer(m, this.star.id, this.star.t - this.star.t0), sn = Math.sin(p.a), cs = Math.cos(p.a); m.root.position.x += q.dx * cs + q.dz * sn; m.root.position.z += q.dz * cs - q.dx * sn; }
      else if (p.cheer && this.phase === 'dead' && p.v < 2.5) m.pose('cheer');
      const posed = p.slide > 0 || p.down > 0 || p.dive > 0 || p.cheer || (o === p && (p.hold || p.fixed)); p.poseT = posed ? .35 : Math.max(0, (p.poseT || 0) - dt); m.settle(dt, this.star?.p === p ? 17 : p.kickT > 0 ? 26 : p.poseT ? 13 : 26);
      if (p.tag) { const d = dist(p, this.me); const show = !this.star && p !== this.me && this.phase !== 'intro' && (d < (this.cam > 1 ? 16 : 9) || p === o || p === this.aim || p === this.nextUp) && !(fp && d < 1.4), mt = p.tag.material; mt.opacity += ((show ? .92 : 0) - mt.opacity) * Math.min(1, dt * 6); p.tag.visible = mt.opacity > .03; const k = this.cam > 1 ? clamp(d / 11, .25, 1.1) : 1.25; p.tag.scale.set(2.3 * k, .4 * k, 1); p.tag.position.set(p.x, (1.9 + .22 * k) * m.root.scale.x, p.z); }
    }
    const m = this.me; m.model.hideHead(fp && !this.from); const vis = this.phase !== 'intro' && !fp; this.marker.visible = this.ring.visible = vis && !this.star; this.marker.position.set(m.x, 2.12 * m.model.root.scale.x, m.z); this.ring.position.x = m.x; this.ring.position.z = m.z;
    this.pop = Math.max(0, (this.pop || 0) - dt * 3); const pk = 1 + 1.6 * this.pop * this.pop; this.ring.scale.set(pk, 1, pk); this.marker.position.y += .5 * this.pop * this.pop;
    const free = this.phase === 'play' && !this.auto && vis, q = free && (o === m && !m.hold || this.coming) ? this.aim : free && o !== m && !o?.fixed ? this.closest(1) : null, ar = this.aimRing; ar.material.color.set(o === m || this.coming ? '#ffd95a' : '#8fb4ff'); this.nextUp = o !== m && q; ar.material.opacity += ((q ? .8 : 0) - ar.material.opacity) * Math.min(1, dt * 10); if (q) { ar.position.x = q.x; ar.position.z = q.z; } ar.visible = ar.material.opacity > .02;
    this.ground(); this.shade(this.cam > 1 ? m.x : this.fo.x, this.cam > 1 ? m.z : this.fo.z - 3);
  }
  // затемнение под каждым футболистом и мячом, трава вокруг камеры
  ground(b = this.ball) {
    const M = this.gm ||= new THREE.Matrix4(), set = (i, x, z, w) => { M.makeScale(w, 1, w); M.setPosition(x, .016, z); this.under.setMatrixAt(i, M); }; this.players.forEach((p, i) => set(i, p.model.root.position.x, p.model.root.position.z, p.slide > 0 || p.down > 0 || p.dive > 0 ? 1.7 : 1.05)); set(22, b.x, b.z, .42 / (1 + b.y * 1.5)); this.under.instanceMatrix.needsUpdate = true;
    const g = world.blades; if (g) { const c = this.camera; if (g.visible = c.position.y < 4.5 && c.fov > 30) { const d = c.getWorldDirection(this.gd ||= new THREE.Vector3()), l = Math.hypot(d.x, d.z) || 1; g.at(c.position.x + d.x / l * 5.6, c.position.z + d.z / l * 5.6, this.t); } }
  }
  // Тени привязаны к сетке текселей, иначе их края «кипят» при движении камеры
  shade(x, z) {
    const d = this.sd ||= new THREE.Vector3(-45, 56, 40).normalize(), r = this.sr ||= new THREE.Vector3(0, 1, 0).cross(d).normalize(), u = this.su ||= d.clone().cross(r), c = new THREE.Vector3(x, 0, z), t = 68 / 2048;
    const a = c.dot(r), b = c.dot(u); c.addScaledVector(r, Math.round(a / t) * t - a).addScaledVector(u, Math.round(b / t) * t - b); world.sun.target.position.copy(c); world.sun.position.copy(c).addScaledVector(d, 82);
  }
  diveSide(p) { return p.diveS * -Math.sin(p.a) > 0 ? 1 : -1; } // +1 — в сторону левой руки модели (локальная +X)
  follow(dt) {
    const m = this.me, b = this.ball, c = this.camera, asp = c.aspect, port = asp < 1 ? 1.35 : 1, f = this.fo; let P, T, fov; const intro = this.phase === 'intro', st = this.star, cam = intro ? -1 : st ? 9 : this.cam; this.starCam = !!st;
    if (cam === 9) { // камера смотрит на автора гола
      const s = st.p, near = st.on; damp(f, 'x', s.x, .4, dt); damp(f, 'z', s.z, .4, dt); damp(f, 'zoom', near ? 1 : 1.5, .7, dt); T = new THREE.Vector3(f.x, 1, f.z); P = new THREE.Vector3(f.x + 1.6, 1.1 + 1 * f.zoom, f.z + 6.6 * f.zoom); fov = 36;
    }
    if (cam > 1 && cam < 4 && this.lookT <= 0) { // камера мягко доворачивает за бегом, а у стоящего игрока смотрит на мяч
      const still = m.v < .6 && !m.fixed, far = dist(m, b) > 1.5, to = this.coming && cam === 2 ? this.yaw : m.fixed || !still ? m.a : far ? Math.atan2(b.x - m.x, b.z - m.z) : this.yaw, back = Math.abs(ang(to - this.yaw)) > 2.4 && !still; damp(this, 'yaw', to, back ? 1.6 : still ? .8 : .55, dt, true); damp(this, 'pitch', b.owner === m && cam === 3 ? -.46 : -.1, .6, dt);
    }
    const y = this.yaw, sy = Math.sin(y), cy = Math.cos(y);
    if (cam === 9) { /* уже задано выше */ } else if (cam === -1) {
      const e = Math.min(1, (8 - this.intro) / 8); damp(f, 'x', 0, .8, dt); damp(f, 'z', Math.max(m.z, -Z - 6.5), .9, dt); T = new THREE.Vector3(f.x, 1.3, f.z); P = new THREE.Vector3(5.5 - e * 2, 1.9 + e, f.z + 8.5); fov = 40;
    } else if (cam === 3) {
      const low = m.slide > 0 || m.down > 0 ? .6 : 1.68 * m.model.root.scale.x, cp = Math.cos(this.pitch); this.eyeY ??= low; damp(this, 'eyeY', low, .18, dt);
      P = new THREE.Vector3(m.x + sy * .14, this.eyeY, m.z + cy * .14); T = new THREE.Vector3(P.x + sy * cp, P.y + Math.sin(this.pitch), P.z + cy * cp); fov = 74 * (asp < 1 ? 1.2 : 1);
    } else if (cam === 2) {
      const q = this.lookT > 0 ? this.pitch * 3 : 0; P = new THREE.Vector3(m.x - sy * 6.2, 3 - q * .4, m.z - cy * 6.2); T = new THREE.Vector3(m.x + sy * 5, 1.1 + q, m.z + cy * 5); fov = 48;
    } else { // телекамера: одна сглаженная точка между мячом и игроком, угол обзора постоянный
      const far = cam === 1, lim = (far ? 11 : 8) * Math.min(1, asp * .62) * (asp < 1 ? .75 : 1), d = dist(m, b), lead = b.owner ? .45 : .2;
      damp(f, 'x', clamp(b.x + clamp((m.x - b.x) * .45, -lim, lim) + clamp(b.vx * lead, -4, 4), -46, 46), .6, dt); damp(f, 'z', clamp(b.z + clamp((m.z - b.z) * .4, -5, 5), -28, 27), .75, dt); damp(f, 'zoom', 1 + clamp((d - 12) / 45, 0, .3), 1.3, dt);
      T = new THREE.Vector3(f.x, .8, f.z); P = new THREE.Vector3(f.x * .96, (far ? 27 : 17.5) * f.zoom, f.z + (far ? 43 : 31) * f.zoom); fov = far ? 28 : 26;
    }
    c.position.copy(P); c.lookAt(T); fov *= port; const r = this.from;
    if (r) { r.t -= dt; const k = 1 - clamp(r.t / r.T, 0, 1), e = k * k * (3 - 2 * k), q = c.quaternion.clone(); c.position.lerpVectors(r.p, P, e); c.quaternion.slerpQuaternions(r.q, q, e); fov = r.f + (fov - r.f) * e; if (r.t <= 0) this.from = null; }
    const near = cam > 1 ? .08 : 1; c.updateMatrixWorld(); if (Math.abs(c.fov - fov) > .001 || c.near !== near) { c.fov = fov; c.near = near; c.updateProjectionMatrix(); } // дальняя ближняя плоскость убирает мерцание разметки
  }
  dispose() { this.players.forEach(p => { p.model.dispose(); if (p.tag) { p.tag.removeFromParent(); p.tag.material.map.dispose(); p.tag.material.dispose(); } }); for (const m of [this.marker, this.bm, this.ring, this.aimRing, this.under]) { m.removeFromParent(); m.geometry.dispose(); } sound.stop(); }
}
