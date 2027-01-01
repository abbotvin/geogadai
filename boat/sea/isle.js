// Shared things of the far islands: what surfaces are made of, real trees, smooth ground.
// a surface names its material in the texture numbers: 2 lamp, 3 boards, 4 plaster, 5 panes, 6 tiles, 7 planks, 8 soil, 9 stone, 10 paving, 11 asphalt, 12 ribbed metal
export const mat = (k, v = 0) => [-10 * k, v, -10 * k, v, -10 * k, v, -10 * k, v];
export const PL = mat(4), SO = mat(8);
// without this every plain surface would get the concrete slabs, belts and rain pipes of a town house
export function coat(b) { const q = b.quad; b.quad = function (p, nx, ny, nz, t, c, L, K = 0) { if (L === 12 && K === 0 && this.code) { L = 14; t = this.code; } q.call(this, p, nx, ny, nz, L === 14 && K === 0 && t[0] > -15 && t[0] < 90 ? this.code || PL : t, c, L, K); }; return b; }
// 13 water of a pool or a stream, 14 living rock (v: how much moss on top), 15 leaves (v: how thin)
export const POND = mat(12.7, 0), ROCK = (moss = .7) => mat(12.7, 10 + moss), LEAF = (thin = .44) => mat(12.7, 20 + thin); /* the numbers are kept in 16 bits, -128 is the end */
// everything that f draws is made of this
export const made = (b, m, f) => { const o = b.code; b.code = m; const q = f(); b.code = o; return q; };
// trees stand in squares of 256 m like those of the town and are drawn together with them: [x, ground, z, kind and size]
export const WOOD = new Map();
export function plant(x, y, z, h, sp, r = .5) { const i = Math.floor(x / 256), j = Math.floor(z / 256), k = i + ',' + j; let e = WOOD.get(k); if (!e) WOOD.set(k, e = []); e.push(x - i * 256, y, z - j * 256, sp * 1000 + Math.round(h * 10) + Math.min(.95, h * [.27, .19, .2, .3][sp] / 8 * (.85 + .3 * r))); }
// the same for builders that are shared with the town: only what f draws
export const only = (b, m, f) => { const own = Object.hasOwn(b, 'quad'), q = b.quad; b.quad = function (p, nx, ny, nz, t, c, L, K = 0) { q.call(this, p, nx, ny, nz, L === 14 && K === 0 && t[0] > -15 && t[0] < 90 ? m : t, c, L, K); }; f(); if (own) b.quad = q; else delete b.quad; };
