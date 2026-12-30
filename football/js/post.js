// Обработка кадра матча: мягкие тени в углах и стыках, свечение ярких мест, цвет как в трансляции.
// Уровень 2 — всё, 1 — без теней в углах (телефоны), 0 — обычный кадр. Небо помечено альфой 0: у него цвета уже готовые.
import * as THREE from '../lib/three.module.min.js';
import { MOOD } from './materials.js';
const VERT = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makePost(renderer, level) {
  if (!renderer.capabilities.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float')) level = 0;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene(); quad.frustumCulled = false; scene.add(quad);
  const u = value => ({ value }), mat = (uniforms, frag) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: 'varying vec2 v;\n' + frag, depthTest: false, depthWrite: false, toneMapped: false });
  const target = (type, o = {}) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, generateMipmaps: false, ...o });
  let main = null, b1, b2, c1, c2, ao, W = 0, H = 0; const size = new THREE.Vector2();
  // яркое: только то, что светлее белого листа — прожекторы, блики, солнце
  const bright = mat({ t: u(null), px: u(new THREE.Vector2()) }, `uniform sampler2D t;uniform vec2 px;vec3 g(vec2 o){vec4 c=texture2D(t,v+o*px);vec3 k=min(c.rgb,vec3(12.));float l=max(k.r,max(k.g,k.b)),e=c.a<.5?.0:max(0.,l-1.25);return k*e/max(l,.001)/(1.+l*.12);}
    void main(){gl_FragColor=vec4((g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.25,1.);}`);
  const blur = mat({ t: u(null), d: u(new THREE.Vector2()) }, 'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}');
  // тень там, куда свет неба попадает с трудом: под ногами, между рядами, под козырьком
  const occ = mat({ d: u(null), P: u(new THREE.Matrix4()), I: u(new THREE.Matrix4()), px: u(new THREE.Vector2()) }, `uniform sampler2D d;uniform mat4 P,I;uniform vec2 px;
    ivec2 top;vec3 px3(ivec2 i){i=clamp(i,ivec2(0),top);vec4 p=I*vec4(vec3((vec2(i)+.5)*px,texelFetch(d,i,0).r)*2.-1.,1.);return p.xyz/p.w;}
    void main(){top=textureSize(d,0)-1;ivec2 c=clamp(ivec2(gl_FragCoord.xy)*2,ivec2(1),top-1);vec3 p=px3(c);if(p.z<-110.){gl_FragColor=vec4(1.);return;}
      vec3 r=px3(c+ivec2(1,0))-p,l=p-px3(c-ivec2(1,0)),t=px3(c+ivec2(0,1))-p,b=p-px3(c-ivec2(0,1));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
      float R=clamp(-p.z*.03,.32,1.1),s=R*P[1][1]/-p.z*.5,a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;s=min(s,.12);
      for(int i=0;i<9;i++){float k=(float(i)+.5)/9.;a+=2.4;vec3 q=px3(c+ivec2(vec2(cos(a),sin(a))*s*k/px.y))-p;float e=length(q);o+=max(0.,dot(q,n)/max(e,.001)-.16)*smoothstep(R*1.6,R*.4,e);}
      gl_FragColor=vec4(1.-min(.8,o/9.*1.9)*smoothstep(110.,60.,-p.z));}`);
  const out = mat({ t: u(null), a: u(null), b: u(null), c: u(null), px: u(new THREE.Vector2()), useA: u(0), glow: u(1), T: u(0) }, `uniform sampler2D t,a,b,c;uniform vec2 px;uniform float useA,glow,T;
    vec3 agx(vec3 c){const mat3 A=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859),B=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405),
      S=mat3(.6274,.0691,.0164,.3293,.9195,.088,.0433,.0113,.8956),O=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
      c=A*(S*c);c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x=c*c,y=x*x;c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;return clamp(O*pow(max(vec3(0.),B*c),vec3(2.2)),0.,1.);}
    vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(.41666))-.055,step(.0031308,c));}
    void main(){vec4 s=texture2D(t,v);float k=clamp(s.a,0.,1.),o=1.;if(useA>0.){o=(texture2D(a,v+px*vec2(1.,1.)).r+texture2D(a,v+px*vec2(-1.,1.)).r+texture2D(a,v+px*vec2(1.,-1.)).r+texture2D(a,v+px*vec2(-1.,-1.)).r)*.25;}
      vec3 g=(texture2D(b,v).rgb*.35+texture2D(c,v).rgb*.65)*glow,x=srgb(agx((s.rgb*o+g)*1.5)),z=mix(s.rgb+g*.7,x,k);
      // цвет: глубже тени, чуть теплее свет, меньше кислотной яркости
      float l=dot(z,vec3(.25,.65,.1));z=mix(vec3(l),z,.9);z=mix(z,z*z*(3.-2.*z),.22);z*=mix(vec3(.97,.995,1.04),vec3(1.03,1.,.965),smoothstep(.1,.75,l));
      vec2 e=v-.5;z*=1.-.28*smoothstep(.22,.75,dot(e,e)*1.7);z+=(fract(sin(dot(gl_FragCoord.xy+T,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;gl_FragColor=vec4(z,1.);}`);
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  function free() { for (const r of [main, b1, b2, c1, c2, ao]) { r?.depthTexture?.dispose(); r?.dispose(); } main = null; W = 0; }
  function fit() {
    renderer.getDrawingBufferSize(size); if (main && size.x === W && size.y === H) return; free(); W = size.x; H = size.y; const F = THREE.HalfFloatType, q = (n, r) => r.setSize(Math.max(2, W / n | 0), Math.max(2, H / n | 0));
    main = target(F, { depthBuffer: true, samples: 4 }); if (level > 1) main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); main.setSize(W, H);
    q(4, b1 = target(F)); q(4, b2 = target(F)); q(10, c1 = target(F)); q(10, c2 = target(F)); if (level > 1) q(2, ao = target(THREE.UnsignedByteType)); else ao = null;
  }
  return {
    get level() { return level; }, lower() { if (level) { level--; free(); } return level; }, free,
    render(world, camera, glow = 1) {
      if (!level) { renderer.setRenderTarget(null); renderer.render(world, camera); return; }
      fit(); const shadows = renderer.shadowMap.autoUpdate; MOOD.raw.value = 0; renderer.setRenderTarget(main); renderer.render(world, camera); MOOD.raw.value = 1; renderer.shadowMap.autoUpdate = false;
      if (ao) { occ.uniforms.d.value = main.depthTexture; occ.uniforms.P.value.copy(camera.projectionMatrix); occ.uniforms.I.value.copy(camera.projectionMatrixInverse); occ.uniforms.px.value.set(1 / W, 1 / H); pass(occ, ao); }
      bright.uniforms.t.value = main.texture; bright.uniforms.px.value.set(1.2 / W, 1.2 / H); pass(bright, b1);
      const soft = (from, tmp, w, h) => { blur.uniforms.t.value = from.texture; blur.uniforms.d.value.set(1 / w, 0); pass(blur, tmp); blur.uniforms.t.value = tmp.texture; blur.uniforms.d.value.set(0, 1 / h); pass(blur, from); };
      soft(b1, b2, b1.width, b1.height); blur.uniforms.t.value = b1.texture; blur.uniforms.d.value.set(1 / c1.width, 0); pass(blur, c1); soft(c1, c2, c1.width, c1.height); soft(c1, c2, c1.width / 2, c1.height / 2);
      const o = out.uniforms; o.t.value = main.texture; o.b.value = b1.texture; o.c.value = c1.texture; o.a.value = ao?.texture || null; o.useA.value = ao ? 1 : 0; o.px.value.set(1 / W, 1 / H); o.glow.value = glow; o.T.value = (o.T.value + 7) % 97; pass(out, null); renderer.shadowMap.autoUpdate = shadows;
    },
  };
}
