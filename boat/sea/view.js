// Frame of the boat game: coast -> water -> clouds -> air -> boat -> film.
import * as T from '../three.module.min.js';
import {Renderer} from '../js/render.js';
import {Pass} from '../js/atmo.js';
export class View extends Renderer {
  frame(s, dt) { const r = this.r, c = this.cam, A = this.atmo, O = this.ocean, G = this.ground, P = this.plane; c.quaternion.copy(s.quat); c.fov = s.fov; /* on foot a wall may be half a metre away, on a hill as well */ c.near = s.foot ? .2 : Math.max(.25, Math.min(3, (s.camW.y + 1.3) * .22)); c.far = 400000; c.updateProjectionMatrix(); c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); this.iv.copy(c.matrixWorld).multiply(c.projectionMatrixInverse);
    A.u.uCamH.value = Math.max(.002, s.camW.y / 1000); { const q = this.clouds.u.uC.value, k = Math.min(1, Math.max(0, (q.z - .8) / .2)) * .85; if (Math.abs(k - A.u.uOv.value) > .02) { A.u.uOv.value = k; A.n = -1; } } A.update(this.iv);
    const rel = new T.Vector3().subVectors(s.pos, s.camW); G.update(c, s.camW, dt, 2 * Math.tan(c.fov * Math.PI / 360) / this.H, Math.max(2, s.camW.y));
    const vis = this.clouds.probe[4] === undefined || this.clouds.frame < 8 ? 1 : this.clouds.probe[4]; P.h = .01; P.update(rel, s.pq, vis, s.time, this.night || 0);
    r.shadowMap.needsUpdate = false; G.U.uPSon.value = 0;
    r.setClearColor(0, 0); r.setRenderTarget(this.A); r.clear(true, true, false); r.render(G.scene, c); if (this.extra) { r.setRenderTarget(this.A); r.render(this.extra(rel, c, s, dt), c); }
    if (this.clouds.uShO.value.z < 1) { this.clouds.camW = s.camW; this.clouds.shadow(); } else this.clouds.uShO.value.set(this.clouds.shPos.x - s.camW.x, this.clouds.shPos.z - s.camW.z, 52000, 0);
    O.prep(s.camW, c); if (O.sky(s.snap)) { this.envN = (this.envN || 0) + 1; if (s.snap || this.envN < 4 || this.envN % (this.opt.lite ? 500 : 140) === 1) P.env?.(); } O.boat(rel, s.pq, c, 2 * Math.tan(c.fov * Math.PI / 360) / this.H); O.bm = s.showPlane === false ? null : P.b; O.draw(this.A, c); if (this.after) { r.setRenderTarget(this.A); r.render(this.after, c); }
    this.clouds.slow = this.opt.lite ? 20 : 9; const cl = this.clouds.update(c, s.camW, this.A.depthTexture, c.near, c.far, this.iv);
    const U = this.cu; U.uClr.value = 1; U.tC.value = this.A.texture; U.tD.value = this.A.depthTexture; U.tCl.value = cl; U.tCD.value = this.clouds.cur.textures[1]; U.uNF.value.set(c.near, c.far); this.occl(this.aoK || 0); r.setRenderTarget(this.B); r.clear(true, true, false); this.pC.run(r, this.B);
    // boat in its own depth, the near water first
    const p = this.camP; p.quaternion.copy(s.quat); p.fov = s.fov; p.near = s.near; p.far = s.occ ? 2500 : 600; p.updateProjectionMatrix(); p.position.set(0, 0, 0); p.updateMatrixWorld(true);
    if (s.showPlane !== false) { if (O.dscene.parent !== P.scene) P.scene.add(O.dscene); O.dscene.visible = s.waterDepth !== false; O.off1.copy(rel).negate(); p.position.copy(rel).negate(); p.updateMatrixWorld(true); r.setRenderTarget(this.B); if (s.occ) this.behind(p); r.shadowMap.needsUpdate = (this.fn = (this.fn || 0) + 1) % (this.shN || 1) === 0 || s.snap; r.render(P.scene, p); r.shadowMap.needsUpdate = false; }
    let src = this.B.texture, w = this.W, h = this.H; this.bl.forEach(([d], i) => { this.bu.tS.value = src; this.bu.uPx.value.set(1 / w, 1 / h); this.bu.uP.value = i ? 0 : 1; this.pD.run(r, d); src = d.texture; w = d.width; h = d.height; });
    const n = this.bl.length; this.eu.tS.value = this.bl[Math.min(n - 1, 4)][0].texture; this.eu.tP.value = this.e0.texture; this.eu.uK.value = s.snap ? 1 : 1 - Math.exp(-dt * 1.6); this.pE.run(r, this.e1); [this.e0, this.e1] = [this.e1, this.e0];
    let up = this.bl[n - 1][0]; for (let i = n - 2; i >= 0; i--) { this.uu.tS.value = up.texture; this.uu.tB.value = this.bl[i][0].texture; this.uu.uPx.value.set(1 / up.width, 1 / up.height); this.pU.run(r, this.bl[i][1]); up = this.bl[i][1]; }
    const F = this.fu; F.tS.value = this.B.texture; F.tB.value = up.texture; F.tE.value = this.e0.texture; F.uT.value = s.time % 10; const sv = A.u.uSun.value.clone().applyQuaternion(s.quat.clone().invert()), pj = sv.clone().multiplyScalar(100).applyMatrix4(p.projectionMatrix); F.uSunS.value.set(pj.x * .5 + .5, pj.y * .5 + .5, sv.z < 0 && Math.abs(pj.x) < 1.1 && Math.abs(pj.y) < 1.1 ? .6 * Math.min(1, vis) * Math.min(1, A.u.uSun.value.y * 8 + .4) : 0);
    this.pF.run(r, null); }
  // a depth of almost nothing is the cut in the water round the hull, not a thing before it
  // seen from the land the boat may stand behind a house or a hill: the depth of the world goes first
  behind(p) { if (!this.pO) { this.pO = new Pass(`precision highp float;uniform sampler2D tD;uniform vec2 uNF,uN2;in vec2 vUv;out vec4 o;void main(){float z=texture(tD,vUv).r,l=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x))+.1;gl_FragDepth=z<.0004||l>=uN2.y?1.:clamp((uN2.y-uN2.x*uN2.y/l)/(uN2.y-uN2.x),0.,1.);o=vec4(0.);}`, {tD:this.cu.tD, uNF:this.cu.uNF, uN2:{value:new T.Vector2()}}); Object.assign(this.pO.m, {depthTest:true, depthWrite:true, depthFunc:T.AlwaysDepth, colorWrite:false}); } this.pO.m.uniforms.uN2.value.set(p.near, p.far); this.pO.run(this.r, this.B); }
}
