// HDR 렌더 파이프라인: 월드 → SSAO → 1인칭 무기 → 블룸/갓레이 → 합성(톤매핑, 색보정, 화면 효과)
import * as THREE from 'three';
import { SunLight } from 'three/examples/jsm/lights/SunLight.js';
import { U, VMU } from './materials.js';
import { clamp } from '../core/math.js';
export const QUALITY = {
  low: { label: '낮음', scale: 0.7, msaa: 0, shadow: 1024, sfar: 45, ao: 0, bloom: 1, snow: 3500, rays: 0, maxPR: 1 },
  medium: { label: '보통', scale: 0.85, msaa: 2, shadow: 2048, sfar: 70, ao: 1, bloom: 1, snow: 7000, rays: 1, maxPR: 1.25 },
  high: { label: '높음', scale: 1, msaa: 4, shadow: 2048, sfar: 90, ao: 1, bloom: 1, snow: 12000, rays: 1, maxPR: 1.5 },
  ultra: { label: '최고', scale: 1, msaa: 4, shadow: 4096, sfar: 110, ao: 2, bloom: 1, snow: 18000, rays: 1, maxPR: 2 },
};
const FS_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const mat = (f, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: FS_V, fragmentShader: 'varying vec2 vUv;\n' + f, uniforms: u, depthTest: false, depthWrite: false, ...o });
export class Renderer {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false, preserveDrawingBuffer: false }));
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.info.autoReset = false; this.hf = !!r.extensions.get('EXT_color_buffer_float') || !!r.extensions.get('EXT_color_buffer_half_float');
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(75, 1, 0.08, 900); this.cam.rotation.order = 'YXZ';
    this.sun = new SunLight(0xffffff, 2.5); this.sun.castShadow = true; this.sun.shadow.bias = -0.00022; this.sun.shadow.normalBias = 0.024; this.sun.shadow.radius = 2.18; this.scene.add(this.sun); this.hemi = new THREE.HemisphereLight(0xbcd6f0, 0x9aa9b8, 0.9); this.scene.add(this.hemi);
    this.flash = [0, 1].map(() => { const p = new THREE.PointLight(0xffb066, 0, 14, 2); this.scene.add(p); return p; });
    // 1인칭 무기 전용 장면
    this.vs = new THREE.Scene(); this.vcam = new THREE.PerspectiveCamera(58, 1, 0.01, 6); this.vsun = new THREE.DirectionalLight(0xffffff, 2.5); this.vs.add(this.vsun); this.vs.add(this.vsun.target); this.vhemi = new THREE.HemisphereLight(0xbcd6f0, 0x9aa9b8, 0.9); this.vs.add(this.vhemi); this.vflash = new THREE.PointLight(0xffb066, 0, 3, 2); this.vs.add(this.vflash); this.vkey = new THREE.DirectionalLight(0xeaf4ff, 0); this.vs.add(this.vkey); this.vs.add(this.vkey.target); this.vroot = new THREE.Group(); this.vs.add(this.vroot);
    this.fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fsq.frustumCulled = false; this.fss = new THREE.Scene(); this.fss.add(this.fsq); this.fsc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fx = { hurt: 0, lowhp: 0, supp: 0, flash: 0, frost: 0, snow: 0, sat: 1, scope: 0, scopeR: 0.3, blur: 0, fade: 0, dead: 0, hit: 0, warp: 0 }; this.expo = 1; this.dyn = 1; this.qname = 'high'; this.setQuality('high'); this._mats();
  }
  setQuality(q) { this.qname = q; this.q = QUALITY[q]; const s = this.sun.shadow; if (s.mapSize.x !== this.q.shadow) { s.mapSize.set(this.q.shadow, this.q.shadow); if (s.map) { s.map.dispose(); s.map = null; } } s.camera.far = this.q.sfar; this.size(true); }
  theme(sky) {
    const d = new THREE.Vector3(...sky.sun).normalize(); this.sun.position.copy(d).multiplyScalar(10); this.sun.color.set(sky.sunColor); this.sun.intensity = sky.sunI; this.hemi.color.set(sky.hemiS); this.hemi.groundColor.set(sky.hemiG); this.hemi.intensity = sky.amb; this.vsun.position.copy(d); this.vsun.color.copy(this.sun.color); this.vsun.intensity = sky.sunI; this.vhemi.color.copy(this.hemi.color); this.vhemi.groundColor.copy(this.hemi.groundColor); this.vhemi.intensity = sky.amb; this.expo = sky.expo || 1; const c = this.mComp.uniforms; c.lift.value.set(...(sky.lift || [0, 0, 0])); c.gain.value.set(...(sky.gain || [1, 1, 1])); c.sat.value = sky.sat || 1.05; c.contrast.value = sky.contrast || 1.06; c.rayCol.value.set(sky.sunColor); this.rayI = sky.rays === undefined ? 0.5 : sky.rays; this.night = !!sky.moon;
    this.rayI0 = this.rayI; this.wk = 0; this.th0 = { c: this.sun.color.clone(), I: sky.sunI, a: sky.amb, f: U.fogCol.value.clone(), s: U.fogSun.value.clone() }; this.th = { d, c: this.sun.color.clone(), I: sky.sunI, a: sky.amb, f: U.fogCol.value.clone() }; this.litDir = d.clone(); U.flareP.value.w = 0; U.flareC.value.set(0, 0, 0, 1);
  }
  // 날씨: 구름이 두꺼워지면 햇빛이 약해지고 그림자가 옅어지며 안개 색이 잿빛으로 바뀐다. k 흐린 정도, clr 갠 정도
  weather(k, clr) {
    const B = this.th0, T = this.th; if (!T) return; const v = k - clr * 0.6; if (Math.abs(v - this.wk) < 0.003) return; this.wk = v; const o = Math.max(0, v), f = B.f, l = f.r * 0.3 + f.g * 0.55 + f.b * 0.15; T.I = B.I * (1 - 0.76 * o + 0.14 * Math.max(0, -v)); T.a = B.a * (1 + (this.night ? 0.1 : 0.2) * o); const nb = this.night ? 1 + 1.9 * o : 1 + 0.1 * o; _c.setRGB(l * 0.97 * nb, l * nb, l * 1.05 * nb); T.f.copy(f).lerp(_c, o * 0.75); T.c.copy(B.c); T.c.lerp(_c.setRGB(0.86, 0.93, 1), o * 0.5); U.fogSun.value.copy(B.s).lerp(T.f, o * 0.92); this.hemi.intensity = T.a; this.rayI = this.rayI0 * (1 - o);
    if (!U.flareP.value.w) { this.sun.color.copy(T.c); this.sun.intensity = T.I; this.vsun.color.copy(T.c); this.vsun.intensity = T.I; this.vhemi.intensity = T.a; U.fogCol.value.copy(T.f); }
  }
  // 조명탄이 (x, y, z) 에 준 밝기 0~1. 셰이더와 같은 식
  flareAt(x, y, z) { const p = U.flareP.value; return p.w ? Math.min(1, 3 / (1 + ((x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2) / 950)) : 0; }
  // 밤: 조명탄이 타는 동안 달 대신 조명탄이 빛과 그림자를 만든다. L = { x, y, z, k 0~1, col } 또는 null
  lightFlare(L) {
    const T = this.th, p = U.flareP.value, c = U.flareC.value; if (!T) return; const S = this.sun, V = this.vsun, I = L ? L.k * FLARE_I : 0; if (!L || I < T.I * 0.6) { if (!p.w) return; p.w = 0; c.set(0, 0, 0, 1); this.litDir.copy(T.d); S.position.copy(T.d).multiplyScalar(10); S.color.copy(T.c); S.intensity = T.I; V.position.copy(T.d); V.color.copy(T.c); V.intensity = T.I; this.vhemi.intensity = T.a; U.fogCol.value.copy(T.f); return; }
    const q = this.cam.position, k = L.k, J = Math.max(T.I, I); p.set(L.x, L.y, L.z, 1); this.litDir.set(L.x - q.x, Math.max(9, L.y - q.y), L.z - q.z).normalize(); S.position.copy(this.litDir).multiplyScalar(10); _c.setRGB(...L.col); S.color.copy(T.c).lerp(_c, clamp(I / J, 0, 1)); S.intensity = J; c.set(L.col[0] * k * 0.2, L.col[1] * k * 0.2, L.col[2] * k * 0.2, T.I / J); const a = this.flareAt(q.x, q.y, q.z); V.position.copy(this.litDir); V.color.copy(S.color); V.intensity = J * (T.I / J + (1 - T.I / J) * a); this.vhemi.intensity = T.a + k * a * 0.5; U.fogCol.value.setRGB(T.f.r + L.col[0] * k * a * 0.045, T.f.g + L.col[1] * k * a * 0.045, T.f.b + L.col[2] * k * a * 0.045);
  }
  size(force) {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, this.q.maxPR) * this.q.scale * this.dyn * (this.pm || 1), W = Math.max(320, Math.round((w * pr) / 2) * 2), H = Math.max(180, Math.round((h * pr) / 2) * 2); if (!force && W === this.W && H === this.H) return; this.W = W; this.H = H;
    const r = this.r; r.setPixelRatio(1); r.setSize(W, H, false); const T = this.hf ? THREE.HalfFloatType : THREE.UnsignedByteType; for (const k of ['rt', 'rv', 'ao', 'ao2', 'b0', 'b1', 'b2', 'b3', 'b4', 'u0', 'u1', 'u2', 'u3', 'ray', 'ray2']) if (this[k]) this[k].dispose();
    const mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: T, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.rt = mk(W, H, { depthBuffer: true, samples: this.q.msaa }); this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); this.rv = mk(W, H, { depthBuffer: true, samples: this.q.msaa }); const hw = W / 2, hh = H / 2; this.ao = mk(hw, hh, { type: THREE.UnsignedByteType }); this.ao2 = mk(hw, hh, { type: THREE.UnsignedByteType });
    for (let i = 0; i < 5; i++) this['b' + i] = mk(W >> (i + 1), H >> (i + 1)); for (let i = 0; i < 4; i++) this['u' + i] = mk(W >> (i + 1), H >> (i + 1)); this.ray = mk(W >> 2, H >> 2); this.ray2 = mk(W >> 2, H >> 2);
    this.cam.aspect = this.vcam.aspect = w / h; this.cam.updateProjectionMatrix(); this.vcam.updateProjectionMatrix();
  }
  _mats() {
    const V2 = () => ({ value: new THREE.Vector2() });
    this.mAO = mat(`uniform sampler2D tD; uniform mat4 ip, pm; uniform vec2 res; uniform float rad; uniform int cnt;
vec3 vp(vec2 uv){ float d = texture2D(tD, uv).r; vec4 p = ip * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){ float d0 = texture2D(tD, vUv).r; if (d0 > 0.99995) { gl_FragColor = vec4(1.0); return; } vec3 p = vp(vUv); vec2 e = 1.0 / res; vec3 dxp = vp(vUv + vec2(e.x, 0.0)) - p, dxm = p - vp(vUv - vec2(e.x, 0.0)), dyp = vp(vUv + vec2(0.0, e.y)) - p, dym = p - vp(vUv - vec2(0.0, e.y)); vec3 n = normalize(cross(abs(dxp.z) < abs(dxm.z) ? dxp : dxm, abs(dyp.z) < abs(dym.z) ? dyp : dym));
 float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831; float occ = 0.0; float rs = clamp(rad * pm[1][1] / -p.z * 0.5, 0.004, 0.16); vec2 as = vec2(res.y / res.x, 1.0);
 for (int i = 0; i < 16; i++) { if (i >= cnt) break; float f = (float(i) + 0.5) / float(cnt); float r = rs * f; float t = a + float(i) * 2.39996; vec3 q = vp(vUv + vec2(cos(t), sin(t)) * r * as) - p; float l = length(q); occ += max(0.0, dot(q, n) / (l + 1e-4) - 0.12) * smoothstep(rad * 1.6, rad * 0.4, l); }
 float o = 1.0 - clamp(occ / float(cnt) * 3.2, 0.0, 0.92); o = mix(o, 1.0, smoothstep(45.0, 90.0, -p.z)); gl_FragColor = vec4(o, clamp(-p.z / 100.0, 0.0, 1.0), 0.0, 1.0); }`, { tD: { value: null }, ip: { value: new THREE.Matrix4() }, pm: { value: new THREE.Matrix4() }, res: V2(), rad: { value: 0.75 }, cnt: { value: 10 } });
    this.mBlur = mat(`uniform sampler2D t; uniform vec2 d; void main(){ vec2 c = texture2D(t, vUv).rg; float s = c.r, w = 1.0; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(t, vUv + d * float(i)).rg; float k = exp(-abs(q.g - c.g) * 260.0) * (1.0 - abs(float(i)) * 0.2); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`, { t: { value: null }, d: V2() });
    this.mPre = mat(`uniform sampler2D tW, tV, tA; uniform float aoOn, thr; void main(){ vec3 c = texture2D(tW, vUv).rgb; vec4 v = texture2D(tV, vUv); c = c * (1.0 - v.a) + v.rgb; c = min(c, vec3(30.0)); float l = max(c.r, max(c.g, c.b)); float k = smoothstep(thr, thr * 2.2, l); gl_FragColor = vec4(c * k, 1.0); }`, { tW: { value: null }, tV: { value: null }, tA: { value: null }, aoOn: { value: 1 }, thr: { value: 1.05 } });
    this.mDown = mat(`uniform sampler2D t; uniform vec2 e; void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0; c += texture2D(t, vUv + e).rgb + texture2D(t, vUv - e).rgb + texture2D(t, vUv + vec2(e.x, -e.y)).rgb + texture2D(t, vUv + vec2(-e.x, e.y)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }`, { t: { value: null }, e: V2() });
    this.mUp = mat(`uniform sampler2D t, tB; uniform vec2 e; void main(){ vec3 c = texture2D(t, vUv + vec2(-e.x * 2.0, 0.0)).rgb + texture2D(t, vUv + vec2(e.x * 2.0, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, e.y * 2.0)).rgb + texture2D(t, vUv - vec2(0.0, e.y * 2.0)).rgb + 2.0 * (texture2D(t, vUv + e).rgb + texture2D(t, vUv - e).rgb + texture2D(t, vUv + vec2(e.x, -e.y)).rgb + texture2D(t, vUv + vec2(-e.x, e.y)).rgb); gl_FragColor = vec4(texture2D(tB, vUv).rgb + c / 12.0 * 0.85, 1.0); }`, { t: { value: null }, tB: { value: null }, e: V2() });
    this.mRayM = mat(`uniform sampler2D tD, tW; void main(){ float d = texture2D(tD, vUv).r; vec3 c = texture2D(tW, vUv).rgb; gl_FragColor = vec4(d > 0.99998 ? min(c, vec3(2.0)) * 0.6 : vec3(0.0), 1.0); }`, { tD: { value: null }, tW: { value: null } });
    this.mRay = mat(`uniform sampler2D t; uniform vec2 sp; void main(){ vec2 d = (sp - vUv) / 26.0; float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.067, 0.00584)))); vec2 u = vUv + d * j; vec3 s = vec3(0.0); float w = 1.0; for (int i = 0; i < 26; i++) { s += texture2D(t, u).rgb * w; w *= 0.955; u += d * 0.85; } gl_FragColor = vec4(s / 14.0, 1.0); }`, { t: { value: null }, sp: V2() });
    this.mComp = mat(`uniform sampler2D tW, tV, tA, tB, tR; uniform float aoOn, bloomI, expo, uT, grain, sat, contrast, rayI, asp; uniform vec3 lift, gain, rayCol; uniform vec2 px; uniform float hurt, lowhp, supp, flash, frost, snow, scope, scopeR, fade, dead, blurV, msaa0, dim, vig;
#ifdef DOF
uniform sampler2D tD; uniform vec4 dof; uniform vec2 nf;
#endif
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float hi(vec2 p){ uvec2 q = uvec2(ivec2(floor(p + 0.5))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777215.0; } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hi(i), hi(i + vec2(1, 0)), f.x), mix(hi(i + vec2(0, 1)), hi(i + vec2(1, 1)), f.x), f.y); } float fb(vec2 p){ return n(p) * 0.5 + n(p * 2.1 + 3.0) * 0.28 + n(p * 4.3 + 7.0) * 0.15 + n(p * 9.0) * 0.07; }
vec3 scene(vec2 u){ vec3 c = texture2D(tW, u).rgb;
#ifdef DIM
 c = vec3(0.0); for (int i = 0; i < 24; i++) { float k = float(i) + 0.5, q = sqrt(k / 24.0) * 0.016, t = k * 2.39996; c += min(texture2D(tW, u + vec2(cos(t) / asp, sin(t)) * q).rgb, vec3(3.0)); } c /= 24.0;
#endif
 float a = mix(1.0, texture2D(tA, u).r, aoOn); c *= mix(vec3(1.0), vec3(a, a * 0.98 + 0.02, a * 0.94 + 0.06), 1.0); vec4 v = texture2D(tV, u); return c * (1.0 - v.a) * (1.0 - dim) + v.rgb; }
#ifdef DOF
 float zl(vec2 u){ float d = texture2D(tD, u).r; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
 float coc(float z){ return clamp(abs(1.0 / dof.x - 1.0 / z) * dof.y, 0.0, dof.z); }
 vec3 lens(vec2 u){ float z0 = zl(u), c0 = coc(z0); vec3 s = scene(u); float w = 1.0, j = h(gl_FragCoord.xy * 0.0137) * 6.2832; for (int i = 0; i < 34; i++) { float r = sqrt((float(i) + 0.5) / 34.0) * dof.z, t = float(i) * 2.39996 + j; vec2 p = u + vec2(cos(t) / asp, sin(t)) * r; float z = zl(p), c = coc(z); if (z > z0) c = min(c, c0 * 2.0); float m = smoothstep(r - dof.z * 0.12, r + dof.z * 0.12, c); vec3 q = min(texture2D(tW, p).rgb * mix(1.0, texture2D(tA, p).r, aoOn), vec3(9.0)); s += mix(s / w, q, m); w += 1.0; } return s / w; }
#endif
vec3 aces(vec3 x){ const mat3 m1 = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777); const mat3 m2 = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602); vec3 v = m1 * x; vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return clamp(m2 * (a / b), 0.0, 1.0); }
void main(){ vec2 u = vUv; vec2 q = (u - 0.5) * vec2(asp, 1.0); float r = length(q); vec3 c;
 float bl = supp * smoothstep(0.16, 0.8, r) + blurV * 0.8 + dead * 0.35;
#ifdef DOF
 c = lens(u);
#else
 if (bl > 0.02) { vec3 s = vec3(0.0); vec2 d = (u - 0.5) * bl * 0.022; for (int i = 0; i < 8; i++) { float k = float(i) / 7.0 - 0.5; s += scene(u + d * k * 2.0 + vec2(h(u * 991.0 + k) - 0.5, h(u * 771.0 - k) - 0.5) * bl * 0.004); } c = s / 8.0; }
 else if (msaa0 > 0.5) { vec3 m = scene(u); vec3 a = scene(u + vec2(px.x, 0.0)), b = scene(u - vec2(px.x, 0.0)), e = scene(u + vec2(0.0, px.y)), f = scene(u - vec2(0.0, px.y)); vec3 L = vec3(0.3, 0.59, 0.11); float lm = dot(m, L), la = dot(a, L), lb = dot(b, L), le = dot(e, L), lf = dot(f, L); float gx = abs(la - lb), gy = abs(le - lf); float ed = smoothstep(0.12, 0.6, max(gx, gy) / (lm + 0.2)); c = mix(m, (gx > gy ? (e + f) : (a + b)) * 0.25 + m * 0.5, ed); }
 else { c = scene(u); vec3 nb = (scene(u + vec2(px.x, 0.0)) + scene(u - vec2(px.x, 0.0)) + scene(u + vec2(0.0, px.y)) + scene(u - vec2(0.0, px.y))) * 0.25; c = max(vec3(0.0), c + clamp(c - nb, -0.15, 0.15) * 0.35); }
#endif
 c += texture2D(tB, u).rgb * bloomI; c += texture2D(tR, u).rgb * rayCol * rayI; c *= expo; c = aces(c * 0.92); 
 c = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)); c = c * gain + lift * (1.0 - c); float l = dot(c, vec3(0.299, 0.587, 0.114)); float S = sat * (1.0 - lowhp * 0.65) * (1.0 - dead * 0.75); c = mix(vec3(l), c, S); c = mix(vec3(0.5), c, contrast);
 c *= 1.0 - smoothstep(0.57, 1.32, r) * vig;
 float rim = smoothstep(0.32, 1.0, r); if (hurt > 0.01) c = mix(c, vec3(0.45, 0.02, 0.02), clamp(rim * hurt * 0.75, 0.0, 0.8)); if (lowhp > 0.01) c = mix(c, vec3(0.35, 0.01, 0.02), rim * lowhp * (0.38 + 0.16 * sin(uT * 6.0)));
 if (frost > 0.01) { float f = fb(q * 7.0 + 3.0); float cr = pow(abs(n(vec2(atan(q.y, q.x) * 9.0, r * 5.0)) * 2.0 - 1.0), 0.5); float e = max(abs(u.x - 0.5), abs(u.y - 0.5)) * 2.0; float k = smoothstep(1.06 - frost * 0.42, 1.2, e + (f - 0.5) * 0.42 + cr * 0.07); c = mix(c, vec3(0.82, 0.91, 0.98), k * 0.78); }
 if (snow > 0.01) { float f = fb(q * 5.0 + 11.0) + fb(q * 13.0) * 0.35; float k = smoothstep(1.02 - snow * 0.75, 1.1 - snow * 0.62, f + r * 0.28); c = mix(c, vec3(0.93, 0.96, 1.0) * (0.86 + f * 0.16), k * min(1.0, snow * 1.6)); }
 if (scope > 0.01) { float k = smoothstep(scopeR, scopeR - 0.004, r); float inn = smoothstep(scopeR - 0.05, scopeR, r); c = mix(c, c * k * (1.0 - inn * 0.75), scope); }
 c += (h(u * 917.0 + fract(uT)) - 0.5) * grain * (1.0 - l * 0.5); c = mix(c, vec3(1.0), clamp(flash, 0.0, 1.0)); c *= 1.0 - fade; gl_FragColor = vec4(c, 1.0); }`,
      { tW: { value: null }, tV: { value: null }, tA: { value: null }, tB: { value: null }, tR: { value: null }, aoOn: { value: 1 }, bloomI: { value: 0.16 }, expo: { value: 1 }, uT: U.uTime, grain: { value: 0.022 }, sat: { value: 1.05 }, contrast: { value: 1.05 }, rayI: { value: 0 }, asp: { value: 1.6 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, rayCol: { value: new THREE.Color(1, 0.9, 0.8) }, px: V2(), hurt: { value: 0 }, lowhp: { value: 0 }, supp: { value: 0 }, flash: { value: 0 }, frost: { value: 0 }, snow: { value: 0 }, scope: { value: 0 }, scopeR: { value: 0.3 }, fade: { value: 0 }, dead: { value: 0 }, blurV: { value: 0 }, msaa0: { value: 0 }, dim: { value: 0 }, vig: { value: 0.32 }, tD: { value: null }, dof: { value: new THREE.Vector4(5, 0, 0.01, 0) }, nf: V2() });
  }
  pass(m, rt) { this.fsq.material = m; this.r.setRenderTarget(rt); this.r.render(this.fss, this.fsc); }
  render(showVM) {
    const r = this.r, Q = this.q, c = this.mComp.uniforms, f = this.fx; r.info.reset(); this.cam.updateMatrixWorld();
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear(true, true, false); r.render(this.scene, this.cam); this.worldInfo = { calls: r.info.render.calls, tris: r.info.render.triangles };
    if (Q.ao) { const a = this.mAO.uniforms; a.tD.value = this.rt.depthTexture; a.ip.value.copy(this.cam.projectionMatrixInverse); a.pm.value.copy(this.cam.projectionMatrix); a.res.value.set(this.ao.width, this.ao.height); a.cnt.value = Q.ao > 1 ? 16 : 9; this.pass(this.mAO, this.ao); const b = this.mBlur.uniforms; b.t.value = this.ao.texture; b.d.value.set(1 / this.ao.width, 0); this.pass(this.mBlur, this.ao2); b.t.value = this.ao2.texture; b.d.value.set(0, 1 / this.ao.height); this.pass(this.mBlur, this.ao); }
    r.setRenderTarget(this.rv); r.setClearColor(0x000000, 0); r.clear(true, true, false); if (showVM || this.vmWas) { this.vmWas = showVM; this.vroot.visible = !!showVM; const se = r.shadowMap.enabled; r.shadowMap.autoUpdate = false; this.vs.environment = this.scene.environment; this.vs.environmentIntensity = this.scene.environmentIntensity; r.render(this.vs, this.vcam); r.shadowMap.autoUpdate = true; void se; }
    const p = this.mPre.uniforms; p.tW.value = this.rt.texture; p.tV.value = this.rv.texture; p.thr.value = this.night ? 0.8 : 1.25; this.pass(this.mPre, this.b0); const dn = this.mDown.uniforms; for (let i = 1; i < 5; i++) { const s = this['b' + (i - 1)]; dn.t.value = s.texture; dn.e.value.set(1 / s.width, 1 / s.height); this.pass(this.mDown, this['b' + i]); } const up = this.mUp.uniforms; let s = this.b4; for (let i = 3; i >= 0; i--) { up.t.value = s.texture; up.tB.value = this['b' + i].texture; up.e.value.set(0.5 / s.width, 0.5 / s.height); this.pass(this.mUp, this['u' + i]); s = this['u' + i]; }
    let ri = 0; if (Q.rays && this.rayI > 0) { const v = _v.copy(U.sunDir.value).multiplyScalar(500).add(this.cam.position).project(this.cam); const fr = this.cam.getWorldDirection(_w).dot(U.sunDir.value); if (fr > 0.05 && Math.abs(v.x) < 1.6 && Math.abs(v.y) < 1.8) { ri = this.rayI * clamp((fr - 0.05) * 1.6, 0, 1); const m = this.mRayM.uniforms; m.tD.value = this.rt.depthTexture; m.tW.value = this.rt.texture; this.pass(this.mRayM, this.ray); this.mRay.uniforms.t.value = this.ray.texture; this.mRay.uniforms.sp.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); this.pass(this.mRay, this.ray2); } }
    c.tW.value = this.rt.texture; c.tV.value = this.rv.texture; c.tA.value = this.ao.texture; c.tB.value = this.u0.texture; c.tR.value = this.ray2.texture; c.aoOn.value = Q.ao ? 0.94 : 0; c.rayI.value = ri; c.expo.value = this.expo; c.asp.value = innerWidth / innerHeight; c.px.value.set(1 / this.W, 1 / this.H); c.msaa0.value = Q.msaa ? 0 : 1; c.bloomI.value = this.night ? 0.21 : 0.108;
    for (const k of ['hurt', 'lowhp', 'supp', 'flash', 'frost', 'snow', 'scope', 'scopeR', 'fade', 'dead']) c[k].value = f[k]; c.blurV.value = f.blur; c.dim.value = f.dim || 0; if (f.dim) c.rayI.value = 0; let mc = this.mComp; if (f.dim) { if (!this.mCompD) { this.mCompD = mc.clone(); this.mCompD.uniforms = mc.uniforms; this.mCompD.defines = { ...(mc.defines || {}), DIM: 1 }; } mc = this.mCompD; } else if (f.dof && Q.ao) { mc = this.lens(); c.tD.value = this.rt.depthTexture; c.dof.value.set(Math.max(0.3, f.dof.d), f.dof.k, f.dof.m || 0.0125, 0); c.nf.value.set(this.cam.near, this.cam.far); }
    // 영상 장면의 색 보정. 전장 고유의 색 위에 곱하고 바로 되돌린다
    const g = this.grade; if (!g) { this.pass(mc, null); return; } const s0 = c.sat.value, k0 = c.contrast.value, L = _g0.copy(c.lift.value), N = _g1.copy(c.gain.value); c.sat.value *= g.sat; c.contrast.value *= g.con; c.expo.value *= g.expo; c.vig.value = g.vig; c.bloomI.value *= g.bloom; for (const [i, k] of ['x', 'y', 'z'].entries()) { c.lift.value[k] += g.lift[i]; c.gain.value[k] *= g.gain[i]; } this.pass(mc, null); c.sat.value = s0; c.contrast.value = k0; c.lift.value.copy(L); c.gain.value.copy(N); c.vig.value = 0.32;
  }
  lens() { if (!this.mCompF) { this.mCompF = this.mComp.clone(); this.mCompF.uniforms = this.mComp.uniforms; this.mCompF.defines = { ...(this.mComp.defines || {}), DOF: 1 }; } return this.mCompF; }
  // 초점 흐림 셰이더를 미리 만들어 첫 영상에서 끊기지 않게 한다
  prime() { if (!this.q.ao || this.primed) return; this.primed = true; const m = this.fsq.material; this.fsq.material = this.lens(); const p = this.r.compileAsync ? this.r.compileAsync(this.fss, this.fsc) : null; this.fsq.material = m; return p; }
  // 다른 장면(전쟁 지도)을 같은 후처리로 그린다. o: 노출, 채도, 대비, 색 보정
  view(scene, cam, o = {}) {
    const c = this.mComp.uniforms, a = this.mAO && this.mAO.uniforms, K = [this.scene, this.cam, this.expo, this.rayI, this.night, c.sat.value, c.contrast.value, a && a.rad.value], L = c.lift.value.clone(), N = c.gain.value.clone(); this.scene = scene; this.cam = cam; this.expo = o.expo || 1; this.rayI = 0; this.night = o.glow !== false; c.sat.value = o.sat || 1.08; c.contrast.value = o.contrast || 1.1; c.lift.value.set(...(o.lift || [0, 0, 0])); c.gain.value.set(...(o.gain || [1, 1, 1])); if (a) a.rad.value = o.rad || 0.75;
    try { this.render(false); } finally { [this.scene, this.cam, this.expo, this.rayI, this.night, c.sat.value, c.contrast.value] = K; if (a) a.rad.value = K[7]; c.lift.value.copy(L); c.gain.value.copy(N); }
  }
  setVMLight(lv, sun) { VMU.uLv.value.set(lv[0], lv[1], lv[2], lv[3]); VMU.uSun.value = sun; }
}
const _g0 = new THREE.Vector3(), _g1 = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _c = new THREE.Color(), FLARE_I = 3.3;
