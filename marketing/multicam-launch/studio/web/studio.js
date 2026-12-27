import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
const J = (u) => fetch(u).then((r) => r.json()), C = new T.Matrix4().set(1,0,0,0, 0,0,1,0, 0,-1,0,0, 0,0,0,1), v3 = (p) => new T.Vector3(p[0], p[2], -p[1]);
const [scn, face, lens] = await Promise.all([J('/scene.json'), J('/face.json'), J('/lens.json')]);
const R = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); document.body.append(R.domElement);
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.autoClear = false; R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.LinearSRGBColorSpace;
const S = new T.Scene(), ex = new EXRLoader(), gl = new GLTFLoader(), KEYS = ['host', 'guest', 'p1', 'p2'];
const exr = async (u) => { const t = await ex.loadAsync(u); t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; return t; };
const blank = new T.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
// static set: depth + shadow catcher only; its colour comes from the path-traced plate
const set = (await gl.loadAsync('/set.glb')).scene, depthM = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), shM = new T.ShadowMaterial({ opacity: .5, depthWrite: false });
const setDepth = [], setShadow = []; set.updateMatrixWorld(true);
set.traverse((o) => { if (o.isMesh) { const a = new T.Mesh(o.geometry, depthM), b = new T.Mesh(o.geometry, shM); for (const m of [a, b]) { m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); } a.renderOrder = -2; b.renderOrder = 5; b.receiveShadow = true; setDepth.push(a); setShadow.push(b); } });
S.add(...setDepth, ...setShadow);
const cast = {};
for (const k of KEYS) {
  const g = await gl.loadAsync(`/${k}.glb`), mix = new T.AnimationMixer(g.scene), ms = [];
  mix.clipAction(g.animations.sort((a, b) => b.tracks.length - a.tracks.length)[0]).play();
  g.scene.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; ms.push(o); const p = o.material, n = p.name, head = n.includes('head'), op = n.includes('opacity');
    const m = o.material = new T.MeshPhysicalMaterial({ map: p.map, normalMap: op ? null : p.normalMap, roughness: head ? .5 : op ? .6 : .82, metalness: 0, specularIntensity: head ? .55 : .35, envMapIntensity: 1, alphaTest: op ? .35 : 0, side: op ? T.DoubleSide : T.FrontSide, sheen: !head && !op ? .25 : 0, sheenRoughness: .6 });
    if (m.map) { m.map.anisotropy = 8; } if (op) m.alphaToCoverage = true;
    if (head) m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n float lum=dot(reflectedLight.directDiffuse,vec3(.33)); reflectedLight.directDiffuse += diffuseColor.rgb*vec3(.055,.014,.006)*smoothstep(.0,.12,lum)*(1.-smoothstep(.12,.6,lum));'); };
  });
  S.add(g.scene); cast[k] = { root: g.scene, mix, ms, head: null }; g.scene.traverse((o) => { if (/Head$/.test(o.name)) cast[k].head = o; });
}
// lights at the same positions as the Cycles rig; keys cast shadows
const K = 6.5, spots = [];
scn.lights.forEach((l, i) => { if (l.type === 'SPOT' || i === 8) return; const m = new T.Matrix4().multiplyMatrices(C, new T.Matrix4().set(...l.m.flat())), p = new T.Vector3().setFromMatrixPosition(m), d = new T.Vector3(0, 0, -1).transformDirection(m), s = new T.SpotLight(new T.Color(...l.c), l.e / Math.PI / Math.PI * K / 2.05, 0, .95, .8, 2);
  s.position.copy(p); s.target.position.copy(p).add(d); if (i < 2 || i === 4) { s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.radius = 5; s.shadow.bias = -.0004; s.shadow.normalBias = .012; s.shadow.camera.near = .5; s.shadow.camera.far = 8; } S.add(s, s.target); spots.push(s); });
const pm = new T.PMREMGenerator(R), probes = {}; for (const n of ['pod', 'desk']) { const t = await exr(`/plates/probe_${n}_base.exr`); t.mapping = T.EquirectangularReflectionMapping; probes[n] = pm.fromEquirectangular(t).texture; }
for (const k of KEYS) for (const m of cast[k].ms) { m.material.envMap = probes[k[0] === 'p' ? 'desk' : 'pod']; m.material.envMapRotation = new T.Euler(0, 0, 0); }
const tint = new T.HemisphereLight(0xffffff, 0x222222, 0); S.add(tint);
// passes
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene().add(quad), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', sm = (fs, un) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;' + fs, uniforms: un, depthTest: false, depthWrite: false, blending: T.NoBlending });
const plateM = sm(`uniform sampler2D b,s,vid;uniform mat4 ip;uniform vec3 eye,avg;uniform float lod,gain;void main(){vec3 c=texture2D(b,u).rgb;vec3 m=texture2D(s,u).rgb;vec4 q=ip*vec4(u*2.-1.,.5,1.);vec3 d=q.xyz/q.w-eye;float t=(-3.77-eye.z)/d.z;vec3 h=eye+d*t;vec2 w=vec2((h.x+2.4)/4.8,(h.y-.7)/2.7);float k=smoothstep(.35,.8,m.r)*step(0.,t);vec3 v=vec3(0.);float br=exp2(lod)/960.;for(int i=0;i<24;i++){float a=float(i)*2.39996,r=sqrt((float(i)+.5)/24.);v+=textureLod(vid,clamp(w+vec2(cos(a),sin(a)*1.778)*r*br,.002,.998),max(0.,lod-1.8)).rgb;}v/=24.;gl_FragColor=vec4(c+m*gain*mix(avg,v,k),1.);}`, { b: { value: null }, s: { value: null }, vid: { value: null }, ip: { value: new T.Matrix4() }, eye: { value: new T.Vector3() }, avg: { value: new T.Vector3() }, lod: { value: 0 }, gain: { value: 1.35 } });
const blurM = sm('uniform sampler2D a;uniform vec2 d;void main(){vec4 s=vec4(0.);float w=0.;for(int i=-10;i<=10;i++){float x=float(i)/10.;float g=exp(-x*x*2.2);s+=texture2D(a,u+d*x)*g;w+=g;}gl_FragColor=s/w;}', { a: { value: null }, d: { value: new T.Vector2() } });
const overM = sm('uniform sampler2D a;void main(){gl_FragColor=texture2D(a,u);}', { a: { value: null } }); overM.blending = T.CustomBlending; overM.blendSrc = T.OneFactor; overM.blendDst = T.OneMinusSrcAlphaFactor; overM.transparent = true;
const outM = sm(`uniform sampler2D a;uniform float seed,ev;
vec3 agx(vec3 c){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);c=A*c;c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;return c;}
vec3 eo(vec3 c){const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return I*c;}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
void main(){vec3 c=texture2D(a,u).rgb*ev;c=agx(c);c=pow(max(c,0.),vec3(1.24));float l=dot(c,vec3(.2126,.7152,.0722));c=l+1.24*(c-l);c=eo(c);vec2 q=u-.5;c*=1.-.28*dot(q,q);c+=(h(gl_FragCoord.xy)-.5)*.018;gl_FragColor=vec4(c,1.);}`, { a: { value: null }, seed: { value: 0 }, ev: { value: 1.5 } });
let W, H, main, lay, b1, b2, cam, cur, plan;
const pass = (m, rt) => { quad.material = m; R.setRenderTarget(rt); R.render(qs, qc); };
window.setCam = async (n, w) => {
  W = w; H = Math.round(w * 9 / 16); R.setSize(W, H, false); const o = { type: T.HalfFloatType, colorSpace: T.NoColorSpace };
  [main, lay, b1, b2].forEach((x) => x?.dispose()); main = new T.WebGLRenderTarget(W, H, { ...o, samples: 4 }); lay = new T.WebGLRenderTarget(W, H, { ...o, samples: 4 }); b1 = new T.WebGLRenderTarget(W >> 1, H >> 1, o); b2 = new T.WebGLRenderTarget(W >> 1, H >> 1, o);
  cur = n; cam = new T.PerspectiveCamera(scn.cams[n].fov, 16 / 9, .05, 40); cam.matrixAutoUpdate = false; cam.matrix.multiplyMatrices(C, new T.Matrix4().set(...scn.cams[n].m.flat())); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrix).invert(); cam.updateProjectionMatrix();
  plateM.uniforms.b.value?.dispose?.(); plateM.uniforms.b.value = await exr(`/plates/${n}_base.exr`); plateM.uniforms.s.value = await exr(`/plates/${n}_screen.exr`).catch(() => blank);
  plateM.uniforms.eye.value.setFromMatrixPosition(cam.matrixWorld); plateM.uniforms.ip.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  const L = lens[n], foc = v3(L.p).distanceTo(v3(L.t)), coc = (d) => (L.lens ** 2 / L.f / (foc * 1000 - L.lens)) * Math.abs(d - foc) / d / 36 * W / 2;
  window.frameAt(120, true); plan = KEYS.map((k) => { const p = new T.Vector3(); cast[k].head.getWorldPosition(p); const z = -p.clone().applyMatrix4(cam.matrixWorldInverse).z; return { k, z, r: z > .3 ? coc(z) : 0, near: z < foc, vis: z > .1 }; }).filter((x) => x.vis).sort((a, b) => b.z - a.z);
  const wd = 3.77 - 0 + 0, wz = Math.abs(plateM.uniforms.eye.value.z + 3.77); plateM.uniforms.lod.value = Math.max(0, Math.log2(Math.max(1, coc(wz) * 2 * 960 / W * .9)));
  return plan.map((p) => [p.k, +p.z.toFixed(2), +p.r.toFixed(1)]);
};
const vc = document.createElement('canvas'); vc.width = 960; vc.height = 540; const vx = vc.getContext('2d', { willReadFrequently: true }), vt = new T.CanvasTexture(vc); vt.colorSpace = T.SRGBColorSpace; vt.generateMipmaps = true; vt.minFilter = T.LinearMipmapLinearFilter; plateM.uniforms.vid.value = vt;
const cv = document.createElement('canvas'); cv.width = 16; cv.height = 9; const cx = cv.getContext('2d', { willReadFrequently: true });
window.setVideo = async (f) => { const im = await createImageBitmap(await (await fetch(`/race/${String(f).padStart(4, '0')}.jpg`)).blob()); vx.drawImage(im, 0, 0, 960, 540); im.close(); vt.needsUpdate = true; cx.drawImage(vc, 0, 0, 16, 9); const d = cx.getImageData(0, 0, 16, 9).data, a = [0, 0, 0]; for (let i = 0; i < d.length; i++) if (i % 4 < 3) a[i % 4] += (d[i] / 255) ** 2.2 / 144; plateM.uniforms.avg.value.set(...a); tint.color.setRGB(...a); tint.intensity = .25; };
window.frameAt = (f, dry) => { for (const k of KEYS) { const c = cast[k]; c.mix.setTime(Math.min(f / 30, 20.96)); for (const m of c.ms) if (m.morphTargetInfluences) for (const n in face[k]) { const i = m.morphTargetDictionary[n]; if (i !== undefined) m.morphTargetInfluences[i] = face[k][n][Math.min(f, 629)]; } c.root.updateMatrixWorld(true); } };
const show = (ks, sh) => { for (const k of KEYS) for (const m of cast[k].ms) m.layers.mask = ks.includes(k) ? 1 : 2; setShadow.forEach((m) => (m.visible = sh)); };
window.render = (f) => {
  frameAt(f); const U = plateM.uniforms; pass(plateM, main);
  const go = (list, sh) => { show(list, sh); R.render(S, cam); };
  const soft = plan.filter((p) => p.r > 1.3), sharp = plan.filter((p) => p.r <= 1.3).map((p) => p.k);
  const blurred = (p) => { R.setRenderTarget(lay); R.setClearColor(0, 0); R.clear(); go([p.k], false); blurM.uniforms.a.value = lay.texture; const r = p.r * 1.05; blurM.uniforms.d.value.set(r / W, 0); pass(blurM, b1); blurM.uniforms.a.value = b1.texture; blurM.uniforms.d.value.set(0, r / H); pass(blurM, b2); overM.uniforms.a.value = b2.texture; pass(overM, main); };
  soft.filter((p) => !p.near).forEach(blurred);
  R.setRenderTarget(main); R.clearDepth(); go(sharp, true);
  soft.filter((p) => p.near).forEach(blurred);
  outM.uniforms.a.value = main.texture; outM.uniforms.seed.value = (f * 7.13) % 97; pass(outM, null);
};
window.grab = (q = .95) => R.domElement.toDataURL('image/jpeg', q).slice(23);
window.face_ = face; window.ready = true;
