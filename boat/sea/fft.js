// Ocean surface after Tessendorf: a wind-sea + swell spectrum carried by three FFT cascades on the GPU.
// The longest cascade is also computed on the CPU from the same random numbers, so the boat floats on exactly the waves you see.
import * as T from '../three.module.min.js';
import {Pass, rt} from '../js/atmo.js';
export const G = 9.81, CASC = [{L:251, a:0, b:.78}, {L:41.3, a:.78, b:6.6}, {L:6.17, a:6.6, b:400}], CN = 64;
const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// JONSWAP energy at angular frequency w, wind U (m/s), fetch F (m)
function jonswap(w, U, F) { const al = .076 * Math.pow(U * U / (F * G), .22), wp = 22 * Math.pow(G * G / (U * F), 1 / 3), s = w <= wp ? .07 : .09, r = Math.exp(-((w - wp) ** 2) / (2 * s * s * wp * wp));
  return [al * G * G / w ** 5 * Math.exp(-1.25 * (wp / w) ** 4) * Math.pow(3.3, r), wp]; }
export class Sea {
  constructor(r, N) { this.r = r; this.N = N; this.t = 0; this.S = null;
    const F = {type:T.FloatType, minFilter:T.NearestFilter, magFilter:T.NearestFilter, count:2};
    // MRT helper: two pictures at once
    /* all three cascades lie side by side in one picture: one pass serves them all */ this.pp = [rt(N * 3, N, F), rt(N * 3, N, F)];
    this.out = CASC.map(() => [0, 1].map(() => { const q = rt(N, N, {count:2, minFilter:T.LinearMipmapLinearFilter, magFilter:T.LinearFilter, wrapS:T.RepeatWrapping, wrapT:T.RepeatWrapping, generateMipmaps:true}); for (const t of q.textures) { t.anisotropy = N > 128 ? 8 : 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; } return q; }));
    this.k = 0; this.h0 = CASC.map(() => { const t = new T.DataTexture(new Float32Array(N * N * 4), N, N, T.RGBAFormat, T.FloatType); return t; });
    const H = `precision highp float;precision highp sampler2D;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;in vec2 vUv;uniform float uN;vec2 mul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}\n`;
    this.us = {tH0:{value:this.h0[0]}, tH1:{value:this.h0[1]}, tH2:{value:this.h0[2]}, uN:{value:N}, uL:{value:new T.Vector3(...CASC.map(c => c.L))}, uT:{value:0}};
    // four complex numbers a texel: (h + i Dx), (Dz + i hx), (hz + i Dxx), (Dzz + i Dxz)
    this.pS = new Pass(H + `uniform sampler2D tH0,tH1,tH2;uniform vec3 uL;uniform float uT;void main(){ivec2 p=ivec2(gl_FragCoord.xy);int N=int(uN),c=p.x/N;p.x-=c*N;vec2 n=vec2(p);n-=step(uN*.5,n)*uN;vec2 k=n*6.2831853/uL[c];float l=max(length(k),1e-5);vec4 q=c==0?texelFetch(tH0,p,0):c==1?texelFetch(tH1,p,0):texelFetch(tH2,p,0);float w=sqrt(9.81*l*(1.+l*l*7.4e-5))*uT;vec2 e=vec2(cos(w),sin(w));vec2 h=mul(q.xy,e)+mul(q.zw,vec2(e.x,-e.y));vec2 ih=vec2(-h.y,h.x);
      vec2 dx=ih*k.x/l,dz=ih*k.y/l,sx=ih*k.x,sz=ih*k.y,xx=-h*k.x*k.x/l,zz=-h*k.y*k.y/l,xz=-h*k.x*k.y/l;
      #define P(a,b) vec2(a.x-b.y,a.y+b.x)
      o0=vec4(P(h,dx),P(dz,sx));o1=vec4(P(sz,xx),P(zz,xz));}`, this.us);
    this.uf = {t0:{value:null}, t1:{value:null}, uN:{value:N}, uS:{value:2}, uV:{value:0}, uR:{value:0}};
    this.pF = new Pass(H + `uniform sampler2D t0,t1;uniform float uS;uniform int uV,uR;ivec2 P;int X0;
      // one butterfly step at place i; with uR two steps are done at once
      void st(float i,float S,out vec4 x,out vec4 y){float hs=S*.5,e=floor(i/S)*hs+mod(i,hs);ivec2 a=P,b=P;if(uV==0){a.x=X0+int(e+.5);b.x=X0+int(e+uN*.5+.5);}else{a.y=int(e+.5);b.y=int(e+uN*.5+.5);}
      float g=6.28318530718*(i/S);vec2 w=vec2(cos(g),sin(g));vec4 B=texelFetch(t0,b,0),D=texelFetch(t1,b,0);x=texelFetch(t0,a,0)+vec4(mul(w,B.xy),mul(w,B.zw));y=texelFetch(t1,a,0)+vec4(mul(w,D.xy),mul(w,D.zw));}
      void main(){P=ivec2(gl_FragCoord.xy);int N=int(uN);X0=P.x/N*N;float i=float(uV==0?P.x-X0:P.y);if(uR==0){st(i,uS,o0,o1);return;}
      float S=uS*2.,hs=S*.5,e=floor(i/S)*hs+mod(i,hs),g=6.28318530718*(i/S);vec2 w=vec2(cos(g),sin(g));vec4 A,C,B,D;st(e,uS,A,C);st(e+uN*.5,uS,B,D);o0=A+vec4(mul(w,B.xy),mul(w,B.zw));o1=C+vec4(mul(w,D.xy),mul(w,D.zw));}`, this.uf);
    // result: displacement + foam, slopes + their squares (mip levels of those give the hidden roughness)
    this.uo = {t0:{value:null}, t1:{value:null}, tP:{value:null}, uN:{value:N}, uX:{value:0}, uCh:{value:1}, uFo:{value:new T.Vector4()}};
    this.pO = new Pass(H + `uniform sampler2D t0,t1,tP;uniform float uCh;uniform int uX;uniform vec4 uFo;void main(){ivec2 p=ivec2(gl_FragCoord.xy),q=p+ivec2(uX,0);vec4 a=texelFetch(t0,q,0),b=texelFetch(t1,q,0);float h=a.x,dx=a.y*uCh,dz=a.z*uCh,sx=a.w,sz=b.x,xx=b.y*uCh,zz=b.z*uCh,xz=b.w*uCh;
      float jx=1.+xx,jz=1.+zz,J=jx*jz-xz*xz;vec2 s=vec2(sx,sz)/max(vec2(jx,jz),.25);float f=texelFetch(tP,p,0).a;f=max(f*uFo.y-uFo.z,clamp((uFo.x-J)*uFo.w,0.,1.));o0=vec4(dx,h,dz,f);o1=vec4(s,s*s);}`, this.uo);
    this.re = new Float32Array(CN * CN); this.cpu = {h:new Float32Array(CN * CN), x:new Float32Array(CN * CN), z:new Float32Array(CN * CN)}; }
  // o: wind m/s, dir (rad, towards), fetch km, swell height m, swell length m, chop
  set(o) { this.o = o; const N = this.N; const wx = Math.cos(o.dir), wz = Math.sin(o.dir), sd = o.dir + .7, qx = Math.cos(sd), qz = Math.sin(sd); this.ch = o.chop;
    const F = o.fetch * 1000, wp = jonswap(1, o.wind, F)[1], ks = 2 * Math.PI / o.swL, ws = Math.sqrt(G * ks);
    CASC.forEach((c, i) => { const R = seeded(77 + i * 991), gs = () => { const a = Math.sqrt(-2 * Math.log(1 - R())), b = 6.2831853 * R(); return [a * Math.cos(b), a * Math.sin(b)]; };
      const dk = 2 * Math.PI / c.L, H = new Float32Array(N * N * 2), rnd = new Map();
      // random numbers belong to wave numbers, not to texels: the same sea for any grid size
      const M = 128; const RN = new Float32Array((2 * M + 1) ** 2 * 2); for (let q = 0; q < RN.length; q += 2) { const g = gs(); RN[q] = g[0]; RN[q + 1] = g[1]; }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const nx = x < N / 2 ? x : x - N, nz = y < N / 2 ? y : y - N; if (nx === -N / 2 || nz === -N / 2) continue; const kx = nx * dk, kz = nz * dk, k = Math.hypot(kx, kz); if (k < Math.max(c.a, 1e-4) || k >= c.b) continue;
        const w = Math.sqrt(G * k), dw = G / (2 * w), co = (kx * wx + kz * wz) / k; const [E] = jonswap(w, o.wind, F);
        // spreading: narrow at the peak, wide for ripples
        const rr = w / wp, s = Math.min(16, rr < 1 ? 9.8 * rr ** 5 : 9.8 * rr ** -2.4) + .6, th = Math.acos(Math.max(-1, Math.min(1, co)));
        const nrm = Math.pow(2, 2 * s - 1) / Math.PI * gam(s + 1) ** 2 / gam(2 * s + 1); let D = nrm * Math.pow(Math.abs(Math.cos(th / 2)), 2 * s); let P = E * D * dw / k;
        // swell: a narrow packet of long waves from another side
        if (o.swH > 0) { const cs = (kx * qx + kz * qz) / k; if (cs > 0) { const g = Math.exp(-(((w - ws) / (.12 * ws)) ** 2) / 2) / (.12 * ws * 2.5066), a = (o.swH / 4) ** 2; P += a * g * cs ** 26 * 2.05 * dw / k; } }
        P *= Math.exp(-((k * .0045) ** 2)) * (1 + (o.rip ?? .5) * Math.min(1, Math.max(0, Math.log(k / 2) / 2.2)) ** 1.2 * 1.6);
        const j = ((nz + M) * (2 * M + 1) + nx + M) * 2, a = Math.sqrt(P * dk * dk / 2) ; H[(y * N + x) * 2] = RN[j] * a * .7071; H[(y * N + x) * 2 + 1] = RN[j + 1] * a * .7071; }
      const t = this.h0[i], d = t.image.data; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = (y * N + x), m = ((N - y) % N * N + (N - x) % N); d[p * 4] = H[p * 2]; d[p * 4 + 1] = H[p * 2 + 1]; d[p * 4 + 2] = H[m * 2]; d[p * 4 + 3] = -H[m * 2 + 1]; } t.needsUpdate = true;
      if (!i) { const q = this.q = new Float32Array(CN * CN * 5); let k = 0; let e = 0; for (let y = 0; y < CN; y++) for (let x = 0; x < CN; x++, k += 5) { const nx = x < CN / 2 ? x : x - CN, nz = y < CN / 2 ? y : y - CN; if (nx === -CN / 2 || nz === -CN / 2) continue; const p = ((nz + N) % N * N + (nx + N) % N) * 4; q[k] = d[p]; q[k + 1] = d[p + 1]; q[k + 2] = d[p + 2]; q[k + 3] = d[p + 3]; const kk = Math.hypot(nx, nz) * dk; q[k + 4] = Math.sqrt(G * kk * (1 + kk * kk * 7.4e-5)); { const l = Math.hypot(nx, nz) || 1, e = (y * CN + x) * 2; (this.dir ||= new Float32Array(CN * CN * 2))[e] = nx / l; this.dir[e + 1] = nz / l; } e += (d[p] ** 2 + d[p + 1] ** 2) * 2; } this.Hs = 4 * Math.sqrt(e); } });
    this.first = 3; }
  step(dt) { this.t += dt; const r = this.r, N = this.N, n = Math.log2(N); this.k ^= 1; const k = this.k;
    this.us.uT.value = -this.t; let a = 0; this.pS.run(r, this.pp[0]); const f = this.uf;
    for (let v = 0; v < 2; v++) { f.uV.value = v; for (let s = 1; s <= n; s += 1 + f.uR.value) { f.uR.value = s < n ? 1 : 0; f.uS.value = 1 << s; f.t0.value = this.pp[a].textures[0]; f.t1.value = this.pp[a].textures[1]; a ^= 1; this.pF.run(r, this.pp[a]); } }
    CASC.forEach((c, i) => { const U = this.uo; U.uX.value = i * N; U.t0.value = this.pp[a].textures[0]; U.t1.value = this.pp[a].textures[1]; U.tP.value = this.out[i][k ^ 1].textures[0]; U.uCh.value = this.ch * [1, .95, .8][i]; const B = this.o.foam; U.uFo.value.set(this.first > 0 ? -9 : [.42, .36, .2][i] + B, Math.exp(-dt * [.35, .6, 1.6][i]), dt * [.02, .05, .2][i], [4.2, 4, 1.4][i]); this.pO.run(r, this.out[i][k]); });
    if (this.first > 0) this.first--; this.phys(); }
  tex(i, j) { return this.out[i][this.k].textures[j]; }
  // the long waves once more in numbers
  phys() { const n = CN, q = this.q, t = -this.t, A = this.A || (this.A = new Float32Array(n * n * 2)), B = this.B || (this.B = new Float32Array(n * n * 2)), dk = 2 * Math.PI / CASC[0].L;
    const D = this.dir; for (let i = 0, k = 0, p = 0; i < n * n; i++, k += 5, p += 2) { if (!q[k] && !q[k + 1] && !q[k + 2] && !q[k + 3]) { A[p] = A[p + 1] = B[p] = B[p + 1] = 0; continue; } const w = q[k + 4] * t, c = Math.cos(w), s = Math.sin(w), hr = q[k] * c - q[k + 1] * s + q[k + 2] * c + q[k + 3] * s, hi = q[k] * s + q[k + 1] * c - q[k + 2] * s + q[k + 3] * c, nx = D[p], nz = D[p + 1];
      // h + i Dx,  Dz
      A[p] = hr - hr * nx; A[p + 1] = hi - hi * nx; B[p] = -hi * nz; B[p + 1] = hr * nz; }
    fft2(A, n); fft2(B, n); const o = this.cpu, ch = this.ch; for (let y = 0, i = 0; y < n; y++) for (let x = 0, p = y * 2; x < n; x++, i++, p += n * 2) { o.h[i] = A[p]; o.x[i] = A[p + 1] * ch; o.z[i] = B[p] * ch; } }
  // undisplaced lookup, bilinear
  at(f, x, z) { const n = CN, L = CASC[0].L; let u = x / L * n, v = z / L * n; const i = Math.floor(u), j = Math.floor(v); u -= i; v -= j; const a = ((i % n) + n) % n, b = (a + 1) % n, c = (((j % n) + n) % n) * n, d = ((((j + 1) % n) + n) % n) * n; return (f[c + a] * (1 - u) + f[c + b] * u) * (1 - v) + (f[d + a] * (1 - u) + f[d + b] * u) * v; }
  // height of the surface above a fixed place: the water that is here now started a little aside
  height(x, z) { const o = this.cpu; let X = x, Z = z; for (let i = 0; i < 3; i++) { const a = this.at(o.x, X, Z), b = this.at(o.z, X, Z); X = x - a; Z = z - b; } return this.at(o.h, X, Z); }
}
function gam(z) { if (z < .5) return Math.PI / (Math.sin(Math.PI * z) * gam(1 - z)); z -= 1; const g = [.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; let x = g[0]; for (let i = 1; i < 9; i++) x += g[i] / (z + i); const t = z + 7.5; return Math.sqrt(2 * Math.PI) * Math.pow(t, z + .5) * Math.exp(-t) * x; }
const TW = {};
// both directions: whole rows are added at a time, then the square is turned over; the answer lies turned over as well
function pass2(a, n) { const tw = TW[n] || (TW[n] = Float32Array.from({length:n}, (_, i) => i & 1 ? Math.sin(2 * Math.PI * (i >> 1) / n) : Math.cos(2 * Math.PI * (i >> 1) / n))), R = n * 2;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) for (let x = 0, p = i * R, q = j * R; x < R; x++, p++, q++) { const t = a[p]; a[p] = a[q]; a[q] = t; } }
  for (let l = 2; l <= n; l <<= 1) { const h = l >> 1, s = n / l; for (let k = 0; k < h; k++) { const c = tw[k * s * 2], d = tw[k * s * 2 + 1]; for (let i = k; i < n; i += l) { let p = i * R, q = p + h * R; const e = p + R; if (!k) for (; p < e; p++, q++) { const u = a[p], v = a[q]; a[q] = u - v; a[p] = u + v; } else for (; p < e; p += 2, q += 2) { const v = a[q], w = a[q + 1], r = v * c - w * d, m = v * d + w * c, u = a[p], z = a[p + 1]; a[q] = u - r; a[q + 1] = z - m; a[p] = u + r; a[p + 1] = z + m; } } } } }
function fft2(a, n) { pass2(a, n); for (let y = 0; y < n; y++) for (let x = y + 1; x < n; x++) { const p = (y * n + x) * 2, q = (x * n + y) * 2; let t = a[p]; a[p] = a[q]; a[q] = t; t = a[p + 1]; a[p + 1] = a[q + 1]; a[q + 1] = t; } pass2(a, n); }
