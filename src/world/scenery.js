// 맵 바깥 풍경(바다, 도시 스카이라인)과 움직이는 장식(회전목마, 관람차, 리프트)
import * as THREE from 'three';
import { U, FOG_GLSL, worldMaterial } from '../engine/materials.js';
import { TAU, lerp } from '../core/math.js';
import { Rng } from '../core/rng.js';
const HASH = `float h(vec2 p){ uvec2 q = uvec2(ivec2(floor(p + 0.5))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777215.0; } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }`;
// 유빙이 떠다니는 겨울 바다. W: { y 수면, z 해안선, ice 유빙 양 }
export function makeSea(sky, W) {
  const c = (h, k = 1) => ({ value: new THREE.Color(h).multiplyScalar(k) }), g = new THREE.PlaneGeometry(1800, 1800, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, deep: c(W.deep || 0x12303d), shal: c(W.shallow || 0x2f6170), skyC: c(sky.mid), hor: c(sky.hor), sunC: c(sky.sunColor, sky.sunI * 0.35), amb: c(sky.hemiS, sky.amb * 0.62), shore: { value: W.z || 0 }, iceK: { value: W.ice === undefined ? 0.5 : W.ice } }, vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 deep, shal, skyC, hor, sunC, amb; uniform float shore, iceK, uTime; ${FOG_GLSL} ${HASH}
vec3 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(h(i + g), h(i + g + 37.0)) * 0.8 + 0.1; float d = length(g + o - f); if (d < a) { b = a; a = d; id = h(i + g + 71.0); } else if (d < b) b = d; } return vec3(a, b - a, id); }
void main(){ vec3 V = vP - cameraPosition; float d = length(V); V /= d; vec2 p = vP.xz; float t = uTime; float lod = 1.0 / (1.0 + d * 0.012);
 vec2 e = vec2(0.35, 0.0); vec2 q1 = p * 0.22 + vec2(t * 0.16, t * 0.09), q2 = p * 0.9 - vec2(t * 0.35, -t * 0.22), q3 = p * 2.6 + vec2(t * 0.7, t * 0.5);
 vec2 s = vec2(n(q1 + e) - n(q1 - e), n(q1 + e.yx) - n(q1 - e.yx)) * 0.55 + vec2(n(q2 + e) - n(q2 - e), n(q2 + e.yx) - n(q2 - e.yx)) * 0.26 + vec2(n(q3 + e) - n(q3 - e), n(q3 + e.yx) - n(q3 - e.yx)) * 0.12; vec3 N = normalize(vec3(-s.x * lod, 1.0, -s.y * lod));
 float fr = 0.03 + 0.97 * pow(1.0 - max(dot(N, -V), 0.0), 5.0); vec3 R = reflect(V, N); vec3 sk = mix(hor, skyC, smoothstep(0.0, 0.35, R.y)); float off = clamp((p.y - shore) * 0.02, 0.0, 1.0); vec3 w = mix(shal, deep, smoothstep(0.0, 0.5, off)) * (amb * 0.7 + 0.12); vec3 c = mix(w, sk, fr); c += sunC * pow(max(dot(R, sunDir), 0.0), 260.0) * 5.0 + sunC * pow(max(dot(R, sunDir), 0.0), 24.0) * 0.1;
 vec2 ip = p * 0.115 + vec2(t * 0.004, 0.0) + (n(p * 0.35) - 0.5) * 0.16; vec3 cl = cell(ip); float den = iceK * (1.15 - off * 0.8) + (n(p * 0.018 + 4.0) - 0.5) * 0.9; float fl = step(cl.z, den); float ed = fl * smoothstep(0.1, 0.13, cl.y); float rim = fl * smoothstep(0.06, 0.1, cl.y) * (1.0 - ed);
 vec3 ic = vec3(0.86, 0.91, 0.95) * (0.9 + 0.12 * n(p * 1.4)) * (sunC * max(sunDir.y, 0.0) * 0.8 + amb); c = mix(c, vec3(0.3, 0.6, 0.68) * (amb + 0.1), rim * 0.85); c = mix(c, ic, ed);
 gl_FragColor = vec4(applyFog(c, vP), 1.0); }` });
  const me = new THREE.Mesh(g, m); me.position.y = W.y; me.frustumCulled = false; me.renderOrder = 700; return me;
}
// 맵 둘레의 고층 건물들. 창문은 셰이더로 그린다
export function skyline(sky, half, o = {}) {
  const r = new Rng('skyline'), L = [], n = o.n || 150; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r.range(-0.02, 0.02), k = i % 3, R = half * (0.98 + k * 0.34) * r.range(0.96, 1.1) * (1 + 0.12 * Math.abs(Math.sin(a * 2))), w = r.range(12, 24), d = r.range(12, 24), H = r.range(16, 34) * (1 + k * 0.62) * (r.chance(0.14) ? 1.7 : 1); L.push([Math.cos(a) * R, Math.sin(a) * R, w, H, d, -a + r.range(-0.12, 0.12), r.next()]); if (r.chance(0.4)) L.push([Math.cos(a) * R, Math.sin(a) * R, w * 0.55, H + r.range(4, 12), d * 0.55, -a, r.next()]); }
  const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); const sd = new Float32Array(L.length), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(); L.forEach((q, i) => (sd[i] = q[6])); g.setAttribute('aS', new THREE.InstancedBufferAttribute(sd, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, sunCol: { value: new THREE.Color(sky.sunColor).multiplyScalar(sky.sunI * 0.3) }, amb: { value: new THREE.Color(sky.hemiS).multiplyScalar(0.42 * sky.amb) }, lit: { value: o.lit === undefined ? 0.35 : o.lit }, glow: { value: o.glow || 1.6 } }, vertexShader: 'attribute float aS; varying vec3 vP, vN; varying vec3 vL; varying float vS; void main(){ vec4 w = instanceMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)))); vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vL = vec3(abs(normal.x) > 0.5 ? position.z * s.z : position.x * s.x, position.y * s.y, abs(normal.y)); vS = aS; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vN, vL; varying float vS; uniform vec3 sunCol, amb; uniform float lit, glow, uTime; ${FOG_GLSL} ${HASH} void main(){ vec3 N = normalize(vN); vec3 alb = mix(vec3(0.30, 0.33, 0.37), vec3(0.42, 0.36, 0.31), step(0.6, vS)) * (0.7 + vS * 0.5); vec3 em = vec3(0.0); if (vL.z > 0.5) alb = vec3(0.85, 0.89, 0.93); else { float seed=floor(vS*977.);
      vec2 cell=vL.xy/vec2(1.72+floor(vS*3.)*.36,3.34);
      vec2 i=floor(cell), f=fract(cell), aa=min(fwidth(cell)*.5,vec2(.3));
      float floorKey=h(vec2(i.y,seed));
      float zone=h(vec2(floor(i.x/3.),i.y)+seed);
      float on=smoothstep(.76,.86, .52*zone+.34*floorKey+.14*h(i+seed)+lit*.79);
      vec2 pane=1.-smoothstep(vec2(.443,.355)-aa,vec2(.443,.355)+aa,abs(f-.515));
      float w=pane.x*pane.y;
      float divider=1.-smoothstep(.009,.025+aa.x,abs(f.x-.5));
      float blind=step(.74,h(i+seed+13.))*smoothstep(.57,.61,f.y);
      vec3 light=mix(vec3(1.,.55,.21),vec3(.52,.82,1.),step(.48,h(vec2(floor(i.y/4.),seed))));
      alb=mix(alb,vec3(.056,.13,.18)+.09*floorKey,w);
      alb*=.65+.35*smoothstep(.0,.25,f.y);
      em=light*w*on*glow*(.24+.32*f.y+.31*h(i+7.))*(1.-divider*.8)*(1.-blind*.65);
      float strip=smoothstep(.92,.99,f.y)*step(.76,vS)*step(.8,floorKey);
      em+=vec3(.29,.64,1.)*strip*.69*lit;
    } vec3 c = alb * (sunCol * max(dot(N, sunDir), 0.0) + amb) + em; gl_FragColor = vec4(applyFog(c, vP), 1.0); }` });
  const im = new THREE.InstancedMesh(g, m, L.length); L.forEach((q, i) => im.setMatrixAt(i, M4.compose(P.set(q[0], -4, q[1]), Q.setFromAxisAngle(up, q[5]), S.set(q[2], q[3] + 4, q[4])))); im.frustumCulled = false; im.renderOrder = 790; return im;
}
// 움직이는 장식. kit.spins 항목:
//  { x,y,z,yaw, axis, v, fn }              제자리 회전 (sw 가 있으면 그 각도만큼 흔들림)
//  { ..., cab:{ fn, r, n } }               바깥 원을 따라 도는 객차(항상 똑바로)
//  { path:[[x,y,z]…], n, v, fn, closed }   길을 따라 도는 것
export function buildMovers(kit, root, propGeo) {
  if (!kit.spins.length) return null; const wm = worldMaterial(false), L = []; wm.side = THREE.DoubleSide;
  const mk = (fn, s) => { const m = new THREE.Mesh(propGeo(fn, s), wm); m.castShadow = m.receiveShadow = true; return m; };
  kit.spins.forEach((q, k) => {
    if (q.path) { const P = q.path, seg = []; let T = 0; const n = P.length - (q.closed === false ? 1 : 0); for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); seg.push([a, b, l, T]); T += l; } const ms = []; const g0 = mk(q.fn, 'mv' + k); for (let i = 0; i < q.n; i++) { const m = i ? new THREE.Mesh(g0.geometry, wm) : g0; m.castShadow = m.receiveShadow = true; root.add(m); ms.push(m); } const at = (d) => { d = ((d % T) + T) % T; for (const s of seg) if (d <= s[3] + s[2]) { const u = (d - s[3]) / (s[2] || 1); return [lerp(s[0][0], s[1][0], u), lerp(s[0][1], s[1][1], u), lerp(s[0][2], s[1][2], u)]; } return seg[0][0]; }; L.push((t) => { ms.forEach((m, i) => { const d = t * q.v + (q.off || 0) + (q.gap ? i * q.gap : (i / q.n) * T), a = at(d), b = at(d + 0.7), c = at(d - 0.7); m.position.set(a[0], a[1], a[2]); m.rotation.y = Math.atan2(-(b[0] - c[0]), -(b[2] - c[2])); }); }); return; }
    const G = new THREE.Group(); G.position.set(q.x, q.y, q.z); G.rotation.y = q.yaw || 0; const m = mk(q.fn, 'sp' + k); G.add(m); root.add(G); const ax = q.axis || 'y', cs = []; if (q.cab) { const g0 = mk(q.cab.fn, 'cb' + k); for (let i = 0; i < q.cab.n; i++) { const c = i ? new THREE.Mesh(g0.geometry, wm) : g0; c.castShadow = true; G.add(c); cs.push(c); } }
    L.push((t) => { const a = q.sw ? Math.sin(t * q.v + (q.ph || 0)) * q.sw : t * q.v; m.rotation[ax] = a; cs.forEach((c, i) => { const b = a + (i / cs.length) * TAU; if (ax === 'z') c.position.set(Math.cos(b) * q.cab.r, Math.sin(b) * q.cab.r, 0); else { c.position.set(Math.cos(-b) * q.cab.r, (q.cab.bob || 0) * Math.sin(t * 2 + i * 2.1), Math.sin(-b) * q.cab.r); c.rotation.y = b; } }); });
  }); return (t) => { for (const f of L) f(t); };
}
