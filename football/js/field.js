// Выход на поле: свободный бег, боты, камеры, радар.
import * as THREE from '../lib/three.module.min.js';
import { Footballer, KITS, randomLook } from './player.js';
import { buildStadium, L, W } from './stadium.js';
import * as input from './input.js';

const FORM = [[-48, 0], [-34, -22], [-37, -8], [-37, 8], [-34, 22], [-20, -14], [-23, 3], [-19, 15], [-7, -20], [-5, 3], [-8, 20]]; // 4-3-3
const NUMS = [1, 2, 4, 5, 3, 8, 6, 14, 7, 9, 11];
const NAMES = 'Орлов Беляев Costa Meyer Лебедев Silva Rossi Громов Novak Диалло Santos Ким Зайцев Moreau Петров Jensen Волков Garcia Мензах Соколов Berg Тарасов'.split(' ');
export const CAMS = ['Трансляция', 'Дальняя', 'За игроком'];
const ang = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let world;

export class Field {
  constructor(me, team, ui) {
    world ||= buildStadium(); this.scene = world.scene; this.ui = ui; this.cam = ui.cam || 0; this.camera = new THREE.PerspectiveCamera(30, 1, .3, 900);
    this.players = []; this.stamina = 1; this.t = 0; this.intro = 7; this.paused = false; this.yaw = 0; const names = [...NAMES].sort(() => Math.random() - .5);
    for (const side of ['blue', 'red']) FORM.forEach(([fx, fz], i) => {
      const s = side === 'blue' ? 1 : -1, mine = side === team && i === 9, kit = i ? KITS[side] : KITS[side === 'red' ? 'keeperRed' : 'keeperBlue'];
      const num = side === team && me.number === NUMS[i] && !mine ? 99 : NUMS[i];
      const model = new Footballer(mine ? me.look : randomLook(), kit, mine ? { name: me.name, number: me.number, hi: true } : { name: names.pop() || 'Иванов', number: num });
      const p = { model, side, mine, keeper: !i, home: { x: fx * s, z: fz * s }, x: -s * -2.2, z: -W / 2 - 4 - i * 1.5, a: 0, v: 0, wait: 0, goal: null, top: 5 + Math.random() };
      p.x = s * -2.2; if (mine) { this.me = p; p.z = -W / 2 - 2.5; }
      p.goal = { x: p.home.x, z: p.home.z, v: 3.4 + Math.random() * .8 }; this.scene.add(model.root); this.players.push(p);
    });
    const m = new THREE.Mesh(new THREE.ConeGeometry(.17, .26, 4), new THREE.MeshBasicMaterial({ color: '#e5162d', toneMapped: false })); m.rotation.x = Math.PI; this.marker = m; this.scene.add(m);
    this.look = new THREE.Vector3(this.me.x, 1, this.me.z); this.pos = new THREE.Vector3(12, 2.2, -W / 2 + 14); this.top = 8.3 + (me.ovr - 78) * .035;
  }
  update(dt) {
    const i = input.read(); if (i.pause) this.ui.onPause(!this.paused); if (i.cam) { this.cam = (this.cam + 1) % CAMS.length; this.ui.onCam(this.cam); }
    if (this.paused) return; this.t += dt; world.time.value = this.t;
    if (this.intro > 0) { this.intro -= dt; if (i.skip) { this.intro = 0; } if (this.intro <= 0) { this.me.goal = null; this.ui.onStart(); } }
    for (const p of this.players) p.mine && this.intro <= 0 ? this.control(p, i, dt) : this.bot(p, dt);
    this.collide(); for (const p of this.players) { p.model.root.position.set(p.x, 0, p.z); p.model.root.rotation.y = p.a; p.model.animate(dt, p.v, p.lean || 0, p.brake || 0); }
    const m = this.me; this.marker.visible = this.intro <= 0; this.marker.position.set(m.x, 2.25 * m.model.root.scale.x + Math.sin(this.t * 4) * .04, m.z); this.marker.rotation.y = this.t * 2;
    this.follow(dt); world.sun.target.position.set(m.x, 0, m.z); world.sun.position.set(m.x - 45, 56, m.z + 40); this.ui.onFrame(this);
  }
  // Инерция как в футбольных симуляторах: разгон, широкая дуга на скорости, торможение при резком развороте
  control(p, i, dt) {
    const mag = Math.hypot(i.x, i.y), tired = this.stamina < .02 ? 1 : 0; if (tired) this.empty = true; if (this.stamina > .15) this.empty = false;
    const sprint = i.sprint && !this.empty && mag > .3; let want = 0, turn = 0; p.brake = 0;
    if (mag > .1) {
      const base = this.cam === 2 ? this.yaw : Math.PI, dir = base + Math.atan2(-i.x, i.y); turn = ang(dir - p.a);
      want = (i.slow ? 1.7 : sprint ? this.top : 5.4) * (i.slow ? 1 : clamp(mag, .3, 1));
      const sharp = Math.abs(turn); if (sharp > 1.3 && p.v > 3) { want = 1.6; p.brake = 1; }
      const rate = p.v < 2 ? 13 : p.v < 6 ? 8 : 4.6; const d = clamp(turn, -rate * dt, rate * dt); p.a = ang(p.a + d); p.lean = clamp(-d / dt * p.v * .008, -.24, .24);
    } else { p.lean = 0; p.brake = p.v > 3 ? 1 : 0; }
    const acc = want > p.v ? (p.v < 4 ? 9 : 4.2) : (p.brake ? 17 : 9); p.v += clamp(want - p.v, -acc * dt, acc * dt);
    this.stamina = clamp(this.stamina + (sprint && p.v > 5.5 ? -dt / 14 : dt / (p.v > 3 ? 26 : 11)), 0, 1);
    this.move(p, dt);
  }
  bot(p, dt) {
    if (!p.goal) {
      p.wait -= dt; p.v = Math.max(0, p.v - 9 * dt); p.lean = 0;
      if (p.wait <= 0 && !(p.mine)) { const r = p.keeper ? 3 : 11; p.goal = { x: clamp(p.home.x + (Math.random() * 2 - 1) * r, -51, 51), z: clamp(p.home.z + (Math.random() * 2 - 1) * r, -32, 32), v: Math.random() < .3 ? 1.6 : Math.random() < .8 ? 3 + Math.random() * 2 : 7.2 }; }
    } else {
      const dx = p.goal.x - p.x, dz = p.goal.z - p.z, d = Math.hypot(dx, dz), t = ang(Math.atan2(dx, dz) - p.a), r = clamp(t, -5 * dt, 5 * dt); p.a = ang(p.a + r); p.lean = clamp(-r / dt * p.v * .008, -.2, .2);
      const want = Math.min(p.goal.v, .6 + d * 1.6) * (Math.abs(t) > 1 ? .4 : 1); p.v += clamp(want - p.v, -9 * dt, 4 * dt); if (d < .5) { p.goal = null; p.wait = 1 + Math.random() * 4; }
    }
    this.move(p, dt);
  }
  move(p, dt) { p.x += Math.sin(p.a) * p.v * dt; p.z += Math.cos(p.a) * p.v * dt; if (this.intro <= 0) { const x = clamp(p.x, -L / 2 - 5.8, L / 2 + 5.8), z = clamp(p.z, -W / 2 - 4, W / 2 + 4); if (p.mine && (x !== p.x || z !== p.z)) p.v = Math.min(p.v, 2.5); p.x = x; p.z = z; } }
  collide() {
    const P = this.players;
    for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) { const p = P[a], q = P[b], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01; if (d < .7) { const k = (.7 - d) / d / 2; p.x -= dx * k; p.z -= dz * k; q.x += dx * k; q.z += dz * k; } }
    const p = this.me; // ворота
    for (const s of [-1, 1]) { const g = s * L / 2; for (const z of [-3.66, 3.66]) { if (Math.abs(p.z - z) < .35 && p.x * s > L / 2 - .3 && p.x * s < L / 2 + 2.2) p.z = z + Math.sign(p.z - z || 1) * .35; } if (Math.abs(p.z) < 3.7 && Math.abs(p.x - g - s * 2) < .35) p.x = g + s * 2 + Math.sign(p.x - g - s * 2 || 1) * .35; }
  }
  follow(dt) {
    const m = this.me, c = this.camera, port = c.aspect < 1 ? 1.35 : 1; let T, P, fov, k = 3.2; const sx = Math.sin(m.a), cz = Math.cos(m.a);
    if (this.intro > 0) { T = new THREE.Vector3(m.x * .5, 1.2, m.z - 1); P = new THREE.Vector3(m.x + 5.5, 1.9, m.z + 9.5); fov = 34; k = 2.4; }
    else if (this.cam === 2) { if (m.v > .5) this.yaw = ang(this.yaw + ang(m.a - this.yaw) * Math.min(1, dt * 1.5 * (Math.abs(ang(m.a - this.yaw)) > 2.4 ? .25 : 1))); const y = this.yaw; T = new THREE.Vector3(m.x + Math.sin(y) * 5, 1.1, m.z + Math.cos(y) * 5); P = new THREE.Vector3(m.x - Math.sin(y) * 5.6, 2.9, m.z - Math.cos(y) * 5.6); fov = 50; k = 7; }
    else { const far = this.cam === 1, lead = m.v * .35; T = new THREE.Vector3(clamp(m.x + sx * lead, -46, 46), .8, clamp(m.z + cz * lead, -30, 29)); P = new THREE.Vector3(T.x * .96, far ? 27 : 14.5, T.z + (far ? 43 : 26)); fov = far ? 28 : 25; }
    const e = 1 - Math.exp(-dt * k); this.look.lerp(T, e); this.pos.lerp(P, e); c.position.copy(this.pos); c.lookAt(this.look); const f = fov * port; if (Math.abs(c.fov - f) > .01) { c.fov += (f - c.fov) * e; c.updateProjectionMatrix(); }
  }
  dispose() { this.players.forEach(p => p.model.dispose()); this.marker.removeFromParent(); this.marker.geometry.dispose(); }
}
