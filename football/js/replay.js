// Запись голов: последние секунды матча хранятся по кадрам, а повтор показывает их с любого ракурса.
import * as THREE from '../lib/three.module.min.js';
const FPS = 30, PRE = 7 * FPS, POST = 5 * FPS, N = 47, lerp = (a, b, t) => a + (b - a) * t, wrap = d => d - Math.round(d / 6.283185) * 6.283185;
export const ANGLES = ['Трансляция', 'За воротами', 'За мячом', 'Крупный план'];

export class Recorder {
  constructor(field) { this.f = field; this.buf = []; this.acc = 0; this.rec = null; }
  clear() { this.buf = []; this.rec = null; }
  sample(dt) {
    this.acc += dt; if (this.acc < 1 / FPS) return; this.acc %= 1 / FPS; const f = this.f, a = new Float32Array(f.players.length * N + 7); let i = 0;
    for (const p of f.players) { const m = p.model, r = m.root; a[i++] = r.position.x; a[i++] = r.position.z; a[i++] = r.rotation.y; a[i++] = r.rotation.z; a[i++] = m.bones[0].position.y; for (const b of m.bones) { a[i++] = b.rotation.x; a[i++] = b.rotation.y; a[i++] = b.rotation.z; } }
    const b = f.bm; a.set([b.position.x, b.position.y, b.position.z, ...b.quaternion.toArray()], i);
    if (this.rec) { this.rec.frames.push(a); if (this.rec.frames.length - this.rec.at > POST) this.rec = null; } this.buf.push(a); if (this.buf.length > PRE) this.buf.shift();
  }
  mark(scorer, s) { return this.rec = { frames: [...this.buf], at: this.buf.length, scorer, s }; }
}

export class Replay {
  constructor(field, rec) { this.f = field; this.r = rec; this.t = Math.max(0, rec.at / FPS - 5.5); this.len = (rec.frames.length - 1) / FPS; this.play = true; this.slow = false; this.angle = 0; this.cut = true; this.look = new THREE.Vector3(); this.pos = new THREE.Vector3(); }
  get goalT() { return this.r.at / FPS; }
  seek(t) { this.t = Math.min(this.len, Math.max(0, t)); this.cut = true; }
  update(dt) {
    const g = this.goalT; // сам удар и гол показываются медленнее
    if (this.play) { this.t += dt * (this.slow ? .3 : this.t > g - .9 && this.t < g + .25 ? .5 : 1); if (this.t >= this.len) { this.t = this.len; this.play = false; } }
    const F = this.r.frames, x = Math.min(F.length - 1.001, this.t * FPS), n = Math.max(0, Math.floor(x)), k = x - n, a = F[n], b = F[Math.min(F.length - 1, n + 1)], f = this.f; let i = 0;
    const v = () => { const q = lerp(a[i], b[i], k); i++; return q; }, an = () => { const q = a[i] + wrap(b[i] - a[i]) * k; i++; return q; };
    for (const p of f.players) { const m = p.model, r = m.root; m.hideHead(false); r.position.set(v(), 0, v()); r.rotation.y = an(); r.rotation.z = v(); m.bones[0].position.y = v(); m.bones.forEach((c, j) => j ? c.rotation.set(v(), v(), v()) : c.rotation.set(an(), an(), an())); if (p.tag) { p.tag.visible = p === this.r.scorer; p.tag.material.opacity = .92; p.tag.scale.set(this.angle === 3 ? .9 : 1.5, this.angle === 3 ? .156 : .26, 1); p.tag.position.set(r.position.x, 2.05 * r.scale.x, r.position.z); } }
    f.bm.position.set(v(), v(), v()); f.bm.quaternion.set(a[i], a[i + 1], a[i + 2], a[i + 3]).slerp(new THREE.Quaternion(b[i], b[i + 1], b[i + 2], b[i + 3]), k); f.marker.visible = f.ring.visible = f.aimRing.visible = false;
    this.film(dt, f.bm.position); f.ground(f.bm.position);
  }
  film(dt, b) {
    const s = this.r.s, gx = s * 52.5, c = this.f.camera, sc = this.r.scorer.model.root, after = this.t > this.goalT + 1.1; let T, P, fov, k = 5; const V = (x, y, z) => new THREE.Vector3(x, y, z), star = V(sc.position.x, 1.05, sc.position.z);
    if (this.angle === 3) { T = star; const a = sc.rotation.y; P = after ? V(star.x + 1.2, 1.5, star.z + 5.2) : V(star.x - Math.sin(a) * 1.5 + 2.2, 1.6, star.z + 5.4); fov = 38; k = 6; }
    else if (after) { T = star; P = V(star.x + 1.8, 1.9, star.z + 7.5); fov = 36; k = 3; }
    else if (this.angle === 1) { T = b.clone().setY(Math.max(.6, b.y * .7)); P = V(gx + s * 5.5, 3.4, 4.2); fov = 44; }
    else if (this.angle === 2) { const d = V(gx - b.x, 0, -b.z), l = d.length(); d.multiplyScalar(l > 2 ? 1 / l : 0); if (l <= 2) d.set(s, 0, 0); T = b.clone().addScaledVector(d, 5).setY(1); P = b.clone().addScaledVector(d, -6.5).setY(2.4); fov = 50; k = 4; }
    else { T = V(b.x, .8, b.z); P = V(b.x * .96, 13, b.z + 24); fov = 28; k = 4; }
    const e = this.cut ? 1 : 1 - Math.exp(-dt * k); this.cut = false; this.look.lerp(T, e); this.pos.lerp(P, e); c.position.copy(this.pos); c.lookAt(this.look); fov *= c.aspect < 1 ? 1.35 : 1; if (c.fov !== fov || c.near !== .3) { c.fov = fov; c.near = .3; c.updateProjectionMatrix(); }
    this.f.shade(this.look.x, this.look.z);
  }
}
