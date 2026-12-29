import {groundAtlas} from './ground.js';
import { lookOf } from './look.js';
import { drum } from './gear.js';
import { dress } from './dress.js';
// 키트가 모은 배열을 three.js 메시로 만들고, 실내광 볼륨·가림 지도를 굽는다
import * as THREE from 'three';
import { U, worldMaterial, terrainMaterial, patchBasic, FOG_GLSL } from '../engine/materials.js';
import { PN } from './crater.js';
import { clothGeo, flagMat } from '../game/banner.js';
import { MASK, RayHit, World } from '../engine/physics.js';
import { Kit } from './kit.js';
import { Rng } from '../core/rng.js';
import { clamp, clamp01, lerp, fbm, smooth, TAU } from '../core/math.js';
import { ev } from '../core/g.js';
import { makeSea, skyline, buildMovers } from './scenery.js';
export function geoFrom(C) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(C.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(C.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(C.u, 2));
  const col = new Float32Array(C.c.length); for (let i = 0; i < col.length; i++) { const c = C.c[i]; col[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(C.a, 4)); g.setIndex(C.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(C.i, 1) : new THREE.Uint16BufferAttribute(C.i, 1)); return g;
}
// 키트로 소품 하나를 독립 지오메트리로 만든다
export function propGeo(fn, seed = 'p', id) { const w = new World(20), k = new Kit(w, new Rng(seed), { height: () => 0, id }); k.begin(1); k.gy = () => 0; fn(k); const C = { p: [], n: [], u: [], c: [], a: [], i: [] }; for (const q of k.chunks.values()) { const b = C.p.length / 3; for (const x of ['p', 'n', 'u', 'c', 'a']) for (const v of q[x]) C[x].push(v); for (const v of q.i) C.i.push(v + b); } return geoFrom(C); }
// Camera-facing, depth-tested light scatter, batched across the whole scene.
function halos(root,kit,sky) {
  const bulbs=[...kit.strings,...kit.detailLights,...kit.lamps.filter(l=>l.y>2.2&&l.p>=.95)];
  if(!bulbs.length)return;
  const plane=new THREE.PlaneGeometry(1,1);
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`varying vec3 intensity; varying vec2 point;
      void main(){
        vec4 eye=modelViewMatrix*instanceMatrix[3];
        float width=instanceMatrix[0].x;
        point=position.xy*2.;
        intensity=instanceColor*smoothstep(.48,1.85,-eye.z)*(1.-smoothstep(22.,69.,-eye.z));
        eye.xy+=position.xy*width; eye.z+=min(.14,width*.06);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`varying vec3 intensity; varying vec2 point;
      void main(){
        float d2=dot(point,point);
        gl_FragColor=vec4(intensity*(exp(-d2*26.)+.19*exp(-d2*5.5)),1.);
      }`
  });
  const mesh=new THREE.InstancedMesh(plane,mat,bulbs.length), M=new THREE.Matrix4(), color=new THREE.Color();
  bulbs.forEach((l,i)=>{
    const bulb=i<kit.strings.length, wall=!bulb&&i<kit.strings.length+kit.detailLights.length;
    const diameter=bulb?.76:wall?2.25:Math.min(6,l.r*.49);
    M.makeScale(diameter,diameter,diameter).setPosition(l.x,l.y,l.z);
    mesh.setMatrixAt(i,M);
    if(bulb)color.set(l.c);else color.fromArray(l.c).convertSRGBToLinear();
    mesh.setColorAt(i,color.multiplyScalar((sky.type==='night'?1:.46)*(bulb?.49:wall?.22:.082*l.p)));
  });
  mesh.frustumCulled=false;
  root.add(mesh);
}
function pineGeo(v, far) {
  const C = { p: [], n: [], u: [], c: [], a: [], i: [] }, r = new Rng('pine' + v + far), P = (x, y, z, nx, ny, nz, u, w, c, l, s) => { C.p.push(x, y, z); const L = Math.hypot(nx, ny, nz) || 1; C.n.push(nx / L, ny / L, nz / L); C.u.push(u, w); C.c.push(c[0], c[1], c[2]); C.a.push(l, s, 0, 0); return C.p.length / 3 - 1; };
  const H = [6.4, 7.6, 5.6][v], lay = far ? 5 : 9, n = far ? 7 : 8, bk = [0.3, 0.23, 0.18], gr = [[0.13, 0.22, 0.17], [0.11, 0.2, 0.18], [0.16, 0.24, 0.16]][v];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, b = ((i + 1) / 6) * TAU, q = [P(Math.cos(a) * 0.19, -0.3, Math.sin(a) * 0.19, Math.cos(a), 0, Math.sin(a), i / 3, 0, bk, 15, 1), P(Math.cos(a) * 0.05, H * 0.8, Math.sin(a) * 0.05, Math.cos(a), 0, Math.sin(a), i / 3, 4, bk, 15, 1), P(Math.cos(b) * 0.05, H * 0.8, Math.sin(b) * 0.05, Math.cos(b), 0, Math.sin(b), (i + 1) / 3, 4, bk, 15, 1), P(Math.cos(b) * 0.19, -0.3, Math.sin(b) * 0.19, Math.cos(b), 0, Math.sin(b), (i + 1) / 3, 0, bk, 15, 1)]; C.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  // Swept, slightly hanging branches with distinct snow caps and needle fringes.
  for(let j=0;j<lay;j++){
    const t=j/(lay-1), R=lerp(1.84,.38,t**.94), y=lerp(1.1,H-.79,t);
    const phase=r.next()*TAU, count=n-(t>.72?2:0);
    for(let m=0;m<count;m++){
      const a=phase+TAU*(m+r.range(-.14,.14))/count, dx=Math.cos(a), dz=Math.sin(a);
      const len=R*r.range(.82,1.15), spread=len*4.87/count;
      const dip=r.range(-.23,.22), lift=j===lay-1?H-y:r.range(.89,1.28);
      const wt=r.range(.73,.97), frost=[wt*.96,wt*.99,wt];
      const pt=(f,u,dy,ny,snow)=>{
        let p=f*len, q=spread*u, h=y+dip*f+lift*(1-f)**1.65+dy;
        return P(p*dx-q*dz,h,p*dz+q*dx,dx*.57-dz*u,ny,dz*.57+dx*u, .5+u*.412,.009+f*.982,
          snow?frost:[.59,.65,.6],27,0);
      };
      const root=pt(0,0,0,1,true), l=pt(.54,-1,-.11,.24,false), rr=pt(.54,1,-.11,.24,false);
      const tip=pt(1,0,-.2,.23,false), peak=pt(.54,0,.18,1,true);
      if(far){
        C.i.push(root,peak,l,root,rr,peak,l,peak,tip,peak,rr,tip);
        continue;
      }
      const lt=pt(.84,-.57,-.23,.3,false), rt=pt(.84,.57,-.23,.3,false);
      const left=pt(.47,-.77,.02,.6,true), right=pt(.47,.77,.02,.6,true), end=pt(.86,0,.02,1,true);
      C.i.push(root,peak,left,root,right,peak,left,peak,end,peak,right,end,
        root,left,l,root,rr,right,l,left,lt,left,end,lt,lt,end,tip,tip,end,rt,
        rt,end,right,right,rr,rt);

      for(const side of [-1,1]){
        const tuft=pt(r.range(.7,.83),side*1.19,-.36,.22,false);
        C.i.push(...(side<0?[l,lt,tuft]:[rt,rr,tuft]));
      }
    }
  } return geoFrom(C);
}
function rockGeo(v) { const g = new THREE.IcosahedronGeometry(1, 3).toNonIndexed(), p = g.attributes.position, C = { p: [], n: [], u: [], c: [], a: [], i: [] }; const f = (x, y, z) => { const d = 1 + fbm(x * 1.3 + v * 7, y * 1.3 + z * 1.1 + v, 3) * 0.75, q = Math.round(y * d * 3.2) / 3.2; return [x * d, lerp(y * d, q, 0.35), z * d]; }; for (let i = 0; i < p.count; i += 3) { const T = [0, 1, 2].map((k) => f(p.getX(i + k), p.getY(i + k), p.getZ(i + k))); const [a, b, c] = T, nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), l = Math.hypot(nx, ny, nz) || 1; for (const q of T) { C.i.push(C.p.length / 3); C.p.push(q[0], q[1], q[2]); C.n.push(lerp(nx / l, q[0], 0.35), lerp(ny / l, q[1], 0.35), lerp(nz / l, q[2], 0.35)); C.u.push(q[0] * 0.35 + q[1] * 0.1, q[1] * 0.35 + q[2] * 0.3); C.c.push(0.72, 0.75, 0.79); C.a.push(2, 1, 0, 0); } } return geoFrom(C); }
// ── 간판 아틀라스 ──
function signAtlas(signs) { // 같은 간판은 한 번만 그린다. 다 들어갈 때까지 해상도를 낮춘다
  const cv = document.createElement('canvas'), S = 2048, U = new Map(); cv.width = cv.height = S; const g = cv.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, S, S);
  for (const s of signs) { const key = JSON.stringify(s.id) + (s.w / s.h).toFixed(3); if (!U.has(key)) U.set(key, { d: s.id, W: s.w, H: s.h, to: [] }); U.get(key).to.push(s); }
  const L = [...U.values()], pack = (k) => { let x = 4, y = 4, rh = 0; for (const q of L) { const m = Math.min(150, 620 / q.W) * k; q.w = Math.round(q.W * m); q.h = Math.round(q.H * m); } L.sort((a, b) => b.h - a.h || b.w - a.w); for (const q of L) { if (x + q.w + 4 > S) { x = 4; y += rh + 6; rh = 0; } if (y + q.h + 4 > S) return false; q.x = x; q.y = y; x += q.w + 6; rh = Math.max(rh, q.h); } return true; };
  let k = 1; while (!pack(k) && k > 0.2) k *= 0.92; for (const q of L) { g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); g.translate(q.x, q.y); drawSign(g, q.d, q.w, q.h); g.restore(); for (const s of q.to) s.uv = [q.x / S, 1 - (q.y + q.h) / S, (q.x + q.w) / S, 1 - q.y / S]; }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const F1 = '"Black Han Sans","Malgun Gothic",sans-serif', F2 = '"Barlow Condensed","Arial Narrow",sans-serif';
function drawSign(g, d, w, h) {
  g.fillStyle = d.bg; g.fillRect(0, 0, w, h); const fit = (t, f, mx, mh, wt = '') => { let z = mh; g.font = `${wt} ${z}px ${f}`; const m = g.measureText(t).width; if (m > mx) { z *= mx / m; g.font = `${wt} ${z}px ${f}`; } return z; }; g.textBaseline = 'middle';
  if (d.st === 'warn') { const b = h * 0.16; for (const y of [0, h - b]) { g.save(); g.beginPath(); g.rect(0, y, w, b); g.clip(); g.fillStyle = '#111'; g.fillRect(0, y, w, b); g.fillStyle = d.bg; for (let i = -2; i < w / b + 2; i += 1.4) { g.beginPath(); g.moveTo(i * b, y + b); g.lineTo((i + 0.7) * b, y + b); g.lineTo((i + 1.4) * b, y); g.lineTo((i + 0.7) * b, y); g.fill(); } g.restore(); } g.fillStyle = d.fg; g.textAlign = 'center'; fit(d.t, F1, w * 0.88, h * 0.38); g.fillText(d.t, w / 2, h * 0.43); fit(d.s, F2, w * 0.86, h * 0.17, '700'); g.fillText(d.s, w / 2, h * 0.7); }
  else if (d.st === 'poster') { g.fillStyle = d.ac || '#c33'; g.beginPath(); g.arc(w / 2, h * 0.36, w * 0.33, 0, TAU); g.fill(); g.fillStyle = d.fg; g.beginPath(); g.moveTo(w * 0.08, h * 0.62); g.lineTo(w * 0.36, h * 0.24); g.lineTo(w * 0.52, h * 0.44); g.lineTo(w * 0.68, h * 0.3); g.lineTo(w * 0.94, h * 0.62); g.fill(); g.textAlign = 'center'; fit(d.t, F1, w * 0.86, h * 0.17); g.fillText(d.t, w / 2, h * 0.75); fit(d.s, F2, w * 0.82, h * 0.07, '600'); g.fillText(d.s, w / 2, h * 0.9); }
  else if (d.st === 'neon') { g.shadowColor = d.fg; g.shadowBlur = h * 0.18; g.fillStyle = d.fg; g.textAlign = 'center'; fit(d.t, F1, w * 0.86, h * 0.62); g.fillText(d.t, w / 2, h * 0.52); g.fillText(d.t, w / 2, h * 0.52); g.strokeStyle = d.fg; g.lineWidth = h * 0.04; g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86); }
  else { if (d.ac) { g.fillStyle = d.ac; g.fillRect(0, 0, w * 0.035, h); } if (!d.plain) { g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = Math.max(2, h * 0.02); g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9); } g.fillStyle = d.fg; g.textAlign = 'left'; const L = w * 0.08; if (d.s) { fit(d.t, F1, w * 0.84, h * 0.52); g.fillText(d.t, L, h * 0.4); fit(d.s, F2, w * 0.84, h * 0.22, '600'); g.globalAlpha = 0.85; g.fillText(d.s, L, h * 0.78); g.globalAlpha = 1; } else { fit(d.t, F1, w * 0.84, h * 0.66); g.fillText(d.t, L, h * 0.53); } }
  g.globalAlpha = 0.16; g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) g.fillRect(((i * 97) % 101) / 101 * w, ((i * 53) % 89) / 89 * h, w * 0.02, 1.5); g.globalAlpha = 1;
}
// ── 굽기 ──
export function bakeOcclusion(w, half, N = 512, cut = 1e9) { // 위에서 본 최고 높이
  const d = new Float32Array(N * N).fill(-100), s = (half * 2) / N, r = new RayHit(); for (const c of w.cols) { if (!(c.mask & MASK.BULLET) || c.mat.fx === 'glass' || c.hy * 2 < 0.02 || (cut < 1e8 && (c.y0 > cut || c.roof))) continue; const a = clamp(Math.floor((c.x0 + half) / s), 0, N - 1), b = clamp(Math.ceil((c.x1 + half) / s), 0, N - 1), e = clamp(Math.floor((c.z0 + half) / s), 0, N - 1), f = clamp(Math.ceil((c.z1 + half) / s), 0, N - 1); for (let j = e; j <= f; j++) for (let i = a; i <= b; i++) { const x = (i + 0.5) * s - half, z = (j + 0.5) * s - half, top = c.y1 + 1; if (w._ray(c, x, top, z, 0, -1, 0)) { r.t = 0; const y = top - rayEnter(w, c, x, top, z); if (y > d[i + j * N]) d[i + j * N] = y; } } } return d;
}
function dropIndoorSnow(C, od, half, N = 512) { const out = []; for (let i = 0; i < C.i.length; i += 3) { const a = C.i[i]; if (C.a[a * 4] === 0) { let x = 0, y = -99, z = 0; for (let k = 0; k < 3; k++) { const q = C.i[i + k] * 3; x += C.p[q] / 3; y = Math.max(y, C.p[q + 1]); z += C.p[q + 2] / 3; } const u = clamp(Math.floor(((x + half) / (half * 2)) * N), 0, N - 1), v = clamp(Math.floor(((z + half) / (half * 2)) * N), 0, N - 1); if (od[u + v * N] > y + 0.75) continue; } out.push(C.i[i], C.i[i + 1], C.i[i + 2]); } C.i = out; }
const _rr = new RayHit(); function rayEnter(w, c, x, y, z) { const m = c.m; if (!m) return y - (c.cy + c.hy); // 회전 박스는 수직 교차를 직접 계산
  const ox = x - c.cx, oy = y - c.cy, oz = z - c.cz, l = [ox * m[0] + oy * m[1] + oz * m[2], ox * m[3] + oy * m[4] + oz * m[5], ox * m[6] + oy * m[7] + oz * m[8]], d = [-m[1], -m[4], -m[7]], h = [c.hx, c.hy, c.hz]; let t = -1e9; for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-7) continue; const a = (-h[k] - l[k]) / d[k], b = (h[k] - l[k]) / d[k]; t = Math.max(t, Math.min(a, b)); } void _rr; return t; }
export async function bakeLight(L, onP) {
  const { world: w, def, kit } = L, bx = def.bx + 4, bz = def.bz + 4, sx = 1.6, sy = 1.35, y0 = def.vol ? def.vol[0] : -3, nx = Math.ceil((bx * 2) / sx), nz = Math.ceil((bz * 2) / sx), ny = def.vol ? def.vol[1] : 12, data = new Uint8Array(nx * ny * nz * 4), R = new RayHit(); const acc = new Float32Array(nx * ny * nz * 3), vis = new Float32Array(nx * ny * nz), ok = new Uint8Array(nx * ny * nz);
  const dirs = []; for (let i = 0; i < 9; i++) { const a = i * 2.39996, y = 0.25 + 0.75 * ((i + 0.5) / 9), r = Math.sqrt(1 - y * y); dirs.push([Math.cos(a) * r, y, Math.sin(a) * r, y]); } const wt = dirs.reduce((s, d) => s + d[3], 0); const idx = (i, j, k) => i + j * nx + k * nx * ny; let t = performance.now();
  for (let k = 0; k < nz; k++) { for (let i = 0; i < nx; i++) { const x = (i + 0.5) * sx - bx, z = (k + 0.5) * sx - bz, near = w.gather(x, z, 4.5, -50, 60, MASK.BULLET).length > 0, g = w.height(x, z); for (let j = 0; j < ny; j++) { const y = (j + 0.5) * sy + y0, q = idx(i, j, k); if (y < g - 0.1) { continue; } if (!near) { vis[q] = 1; ok[q] = 1; continue; } let inside = false; for (const c of w.gather(x, z, 0.02, y - 0.02, y + 0.02, MASK.BULLET)) if (w._sph(c, x, y, z, 0.03)) { inside = true; break; } if (inside) continue; ok[q] = 1; let v = 0; for (const d of dirs) if (!w.raycast(x, y, z, d[0], d[1], d[2], 26, MASK.SIGHT, R)) v += d[3]; else if (R.t > 7) v += d[3] * 0.35; vis[q] = v / wt; } } if (performance.now() - t > 40) { await onP(0.62 + (k / nz) * 0.18, '햇빛 굽는 중'); t = performance.now(); } }
  for (const l of [...kit.lamps,...kit.detailLights]) { const r = l.r, a = Math.max(0, Math.floor((l.x - r + bx) / sx)), b = Math.min(nx - 1, Math.floor((l.x + r + bx) / sx)), e = Math.max(0, Math.floor((l.z - r + bz) / sx)), f = Math.min(nz - 1, Math.floor((l.z + r + bz) / sx)), c = Math.max(0, Math.floor((l.y - r - y0) / sy)), h = Math.min(ny - 1, Math.floor((l.y + r - y0) / sy)); for (let k = e; k <= f; k++) for (let j = c; j <= h; j++) for (let i = a; i <= b; i++) { const q = idx(i, j, k); if (!ok[q]) continue; const x = (i + 0.5) * sx - bx, y = (j + 0.5) * sy + y0, z = (k + 0.5) * sx - bz, d = Math.hypot(x - l.x, y - l.y, z - l.z); if (d > r) continue; let at = (1 - (d / r) ** 2) ** 2 / (0.55 + d * d * 0.16); if (d > 0.9 && w.blocked(l.x, l.y, l.z, x, y, z, MASK.SIGHT)) at *= 0.06; at *= l.p * 1.25; acc[q * 3] += l.c[0] * l.c[0] * at; acc[q * 3 + 1] += l.c[1] * l.c[1] * at; acc[q * 3 + 2] += l.c[2] * l.c[2] * at; } if (performance.now() - t > 40) { await onP(0.82, '전등 켜는 중'); t = performance.now(); } }
  // 벽 속 복셀은 이웃 값으로 채운다
  for (let p = 0; p < 2; p++) { const src = ok.slice(); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = idx(i, j, k); if (src[q]) continue; let n = 0, v = 0, r = 0, g = 0, b = 0; for (const [a, c, e] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const I = i + a, J = j + c, K = k + e; if (I < 0 || J < 0 || K < 0 || I >= nx || J >= ny || K >= nz) continue; const m = idx(I, J, K); if (!src[m]) continue; n++; v += vis[m]; r += acc[m * 3]; g += acc[m * 3 + 1]; b += acc[m * 3 + 2]; } if (n) { ok[q] = 1; vis[q] = v / n; acc[q * 3] = r / n; acc[q * 3 + 1] = g / n; acc[q * 3 + 2] = b / n; } } }
  // 낮은 천장에 등이 달린 맵: 등 바로 밑의 흰 옷이 하얗게 날아가지 않도록 강한 빛만 눌러 준다
  const kn = (L.def.sky.lampMax || 0) * 3.2; if (kn) for (let q = 0; q < vis.length; q++) { const m = Math.max(acc[q * 3], acc[q * 3 + 1], acc[q * 3 + 2]); if (m > 0) { const k = (kn * (1 - Math.exp(-m / kn))) / m; for (let c = 0; c < 3; c++) acc[q * 3 + c] *= k; } }
  for (let q = 0; q < vis.length; q++) { for (let c = 0; c < 3; c++) data[q * 4 + c] = Math.sqrt(clamp01(acc[q * 3 + c] / 3.2)) * 255; data[q * 4 + 3] = clamp01(0.06 + vis[q] * 0.94) * 255; }
  const T = new THREE.Data3DTexture(data, nx, ny, nz); T.format = THREE.RGBAFormat; T.type = THREE.UnsignedByteType; T.minFilter = T.magFilter = THREE.LinearFilter; T.needsUpdate = true; U.tVol.value = T; U.volOrg.value.set(-bx, y0, -bz); U.volSize.value.set(nx * sx, ny * sy, nz * sx); U.volOn.value = 1;
  L.vol = { data, nx, ny, nz, bx, bz, y0, sx, sy }; return T;
}
export function sampleVol(L, x, y, z, out) { const V = L.vol; if (!V) { out[0] = out[1] = out[2] = 0; out[3] = 1; return out; } const i = clamp(Math.floor((x + V.bx) / V.sx), 0, V.nx - 1), j = clamp(Math.floor((y - V.y0) / V.sy), 0, V.ny - 1), k = clamp(Math.floor((z + V.bz) / V.sx), 0, V.nz - 1), q = (i + j * V.nx + k * V.nx * V.ny) * 4; for (let c = 0; c < 3; c++) out[c] = ((V.data[q + c] / 255) ** 2) * U.lampK.value; out[3] = V.data[q + 3] / 255; return out; }
// ── 하늘 ──
const SKY_F = `
uniform vec3 top, mid, hor, gnd, sunCol; uniform float cloud, aurora, star, uTime, moon, veil; uniform vec3 sunDir, veilC; varying vec3 vD;
float h2(vec2 p){ uvec2 q = uvec2(ivec2(floor(p + 0.5))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777215.0; }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main(){ vec3 d = normalize(vD); float y = d.y; vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, y)); c = mix(c, top, smoothstep(0.12, 0.75, y)); c = mix(c, gnd, (1.-smoothstep(-.08,0.,y)));
 float sd = max(dot(d, sunDir), 0.0); 
 if (star > 0.0 && y > 0.0) { vec2 q = d.xz / (abs(y) + 0.35) * 150.0; vec2 ic = floor(q); float r = h2(ic); vec2 o = fract(q) - 0.5 - (vec2(h2(ic + 3.0), h2(ic + 9.0)) - 0.5) * 0.6; float tw = 0.7 + 0.3 * sin(uTime * (1.0 + r * 3.0) + r * 40.0); c += star * smoothstep(0.975, 1.0, r) * (1.-smoothstep(0.,.16,length(o))) * tw * vec3(0.9, 0.95, 1.0) * smoothstep(0.02, 0.3, y) * 1.6; }
 if (aurora > 0.0 && y > 0.02) { vec3 au = vec3(0.0); vec2 b = d.xz / (y + 0.28);
     float bearing=atan(d.x,d.z);
     float fold=n2(vec2(bearing*18.+uTime*.056,y*1.9))*.136;
     b.y+=fold+.18*sin(bearing*7.+uTime*.046+d.y*1.2);
     float wisps=n2(vec2(bearing*102.+y*2.3-uTime*.13,2.2*y));
 for (int i = 0; i < 14; i++) { float f = float(i) / 14.0; vec2 p = b * (1.0 + f * 0.55); float w = n2(vec2(p.x * 0.7 + uTime * 0.02, p.y * 0.35 - uTime * 0.013)); float l = p.y * 0.62 + sin(p.x * 1.15 + uTime * 0.05 + w * 3.6) * 0.62 - 0.75; float cu = exp(-l * l * 16.0) * (0.45 + 0.55 * n2(vec2(p.x * 5.5 + uTime * 0.16, f * 1.6))); float l2 = p.y * 0.55 + sin(p.x * 0.8 - uTime * 0.04 + w * 2.6 + 2.0) * 0.7 + 1.35; cu += exp(-l2 * l2 * 12.0) * 0.55 * (0.4 + 0.6 * n2(vec2(p.x * 4.5 - uTime * 0.12, f * 2.0))); vec3 k = mix(vec3(0.06, 1.0, 0.5), vec3(0.45, 0.16, 1.0), smoothstep(0.1, 1.0, f)); float ripple = wisps*.57+.27*n2(vec2(bearing*45.+p.y,p.x*2.))+.16*w;
      au += mix(k,vec3(.045,.58,.74),.32)*cu*(1.0-f)*(.063+.18*ripple); } c += au * aurora * smoothstep(0.02, 0.28, y); }
 if (y > 0.0) { vec2 p = d.xz / (y + 0.16) * 0.85 + uTime * vec2(0.006, 0.003); float n = fb(p + fb(p * 1.7) * 0.6); float k = smoothstep(1.0 - cloud, 1.0 - cloud + 0.34, n) * smoothstep(0.0, 0.2, y); float lit = smoothstep(0.25, 0.85, fb(p + sunDir.xz * 0.25) - n + 0.55); vec3 cc = mix(hor * 0.86, vec3(1.0) * max(max(hor.r, hor.g), hor.b) * 1.06, lit); cc += sunCol * pow(sd, 5.0) * 0.22; cc = mix(cc, mid * .64 + hor * .29 + sunCol * .035, .54 * smoothstep(.15,.85,y));
  c = mix(c, cc, k * .76); }
#ifdef FIN
 { float hz = 1.0 - smoothstep(0.1, 0.5, sunDir.y); c += sunCol * (moon > 0.5 ? pow(sd, 60.0) * 0.22 + pow(sd, 8.0) * 0.12 : smoothstep(0.99962, 0.99984, sd) * 7.0 + pow(sd, 1400.0) * 0.9 + pow(sd, 170.0) * 0.26 + pow(sd, 22.0) * 0.13 + pow(sd, 5.0) * 0.1 * hz) * smoothstep(-0.05, 0.05, y); }
#else
 c += sunCol * (pow(sd, 900.0) * (moon > 0.5 ? 0.0 : 14.0) + pow(sd, 60.0) * 0.22 + pow(sd, 8.0) * 0.12) * smoothstep(-0.05, 0.05, y);
#endif
 if (moon > 0.5) { float m = smoothstep(0.99935, 0.9995, dot(d, sunDir)); c += m * vec3(0.95, 0.97, 1.0) * (2.2 + n2(d.xy * 90.0) * 0.8); }
 if (veil > 0.0) { float vk = veil * mix(1.0, 0.86, smoothstep(0.1, 0.9, y)); vec2 p = d.xz / (abs(y) + 0.3); float n = fb(p * 1.3 + uTime * 0.05); c = mix(c, veilC * (0.86 + n * 0.26), vk); }
 gl_FragColor = vec4(c, 1.0); }`;
export function makeSky(sky, fin = false) {
  const c = (h) => new THREE.Color(h), sun = new THREE.Vector3(...sky.sun).normalize(); const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, defines: fin ? { FIN: 1 } : {}, uniforms: { top: { value: c(sky.top) }, mid: { value: c(sky.mid) }, hor: { value: c(sky.hor) }, gnd: { value: c(sky.ground) }, sunCol: { value: c(sky.sunColor) }, cloud: { value: sky.cloud }, aurora: { value: sky.aurora || 0 }, veil: { value: 0 }, veilC: { value: c(sky.fog) }, star: { value: sky.star || 0 }, moon: { value: sky.moon ? 1 : 0 }, sunDir: { value: sun }, uTime: U.uTime }, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p.xyww; gl_Position.z = gl_Position.w * 0.999999; }', fragmentShader: SKY_F }); const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); s.frustumCulled = false; s.renderOrder = 900; return s;
}
function mountains(sky, half, sea = 0, west = false) { // 멀리 보이는 설산 고리
  const seg = 180, ringN = 7, pos = [], nor = [], col = [], idx = []; const sun = new THREE.Vector3(...sky.sun).normalize(); const H = (a, r) => { const x = Math.cos(a), z = Math.sin(a), k = smooth(0, 1, r); const q = west ? -x : z, n = Math.abs(fbm(x * 2.6 + 11, z * 2.6 + 5, 5)), m = 1 - Math.abs(fbm(x * 5.1 + 3, z * 5.1 + r * 1.2, 4)) * 1.6; return k * (26 + n * 190 + m * 46) * (0.75 + 0.35 * Math.sin(a * 3 + 1)) * (sea ? smooth(sea, sea - 0.4, q) : 1) - (sea ? 24 * smooth(sea - 0.35, sea, q) : 0); };
  for (let j = 0; j < ringN; j++) for (let i = 0; i <= seg; i++) { const a = (i / seg) * TAU, r = j / (ringN - 1), R = lerp(half * 1.02, half * 3.7, r); pos.push(Math.cos(a) * R, H(a, r) * (0.6 + 0.4 * r) - 3 + (j === 0 ? 4 : 0), Math.sin(a) * R); }
  for (let j = 0; j < ringN - 1; j++) for (let i = 0; i < seg; i++) { const a = i + j * (seg + 1), b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); void nor; void col;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, sunCol: { value: new THREE.Color(sky.sunColor).multiplyScalar(sky.sunI * 0.32) }, amb: { value: new THREE.Color(sky.hemiS).multiplyScalar(0.5 * sky.amb) }, hz: { value: new THREE.Color(sky.hor) } }, vertexShader: 'varying vec3 vP, vN; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }', fragmentShader: `varying vec3 vP, vN; uniform vec3 sunCol, amb, hz; ${FOG_GLSL} float h(vec2 p){ uvec2 q = uvec2(ivec2(floor(p + 0.5))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777215.0; } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } void main(){ vec3 N = normalize(vN); if (N.y < 0.0) N = -N; float k = n(vP.xz * 0.06) * 0.5 + n(vP.xz * 0.2) * 0.3 + n(vP.xz * 0.7) * 0.2; N = normalize(N + vec3(n(vP.xz * 0.11) - 0.5, 0.0, n(vP.zx * 0.11 + 5.0) - 0.5) * 0.9); float s = smoothstep(0.42, 0.62, N.y + (k - 0.5) * 0.5); vec3 alb = mix(vec3(0.16, 0.18, 0.21), vec3(0.9, 0.93, 0.97), s); float tr = smoothstep(0.52, 0.6, k) * smoothstep(70.0, 20.0, vP.y); alb = mix(alb, vec3(0.1, 0.15, 0.14), tr * 0.8); vec3 c = alb * (sunCol * max(dot(N, sunDir), 0.0) + amb); float d = length(vP.xz); float f = clamp(1.0 - exp(-d * fogD * 0.55), 0.0, 0.93) * mix(1.0, min(1.0, 0.42 + fogD * 13.0), smoothstep(10.0, 130.0, vP.y)); vec3 dr = normalize(vP - cameraPosition); c = mix(c, mix(fogCol, fogSun, pow(max(dot(dr, sunDir), 0.0), 7.0) * 0.6), f); gl_FragColor = vec4(c, 1.0); }` }); const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 800; return me;
}
// ── 조립 ──
export async function buildView(L, scene, renderer, onP) {
  const { def, kit, world: w } = L, root = new THREE.Group(), sky = def.sky, V = { root, updates: [] }; scene.add(root);
  U.fogCol.value.set(sky.fog); U.fogSun.value.set(sky.fogSun || sky.sunColor); U.fogD.value = sky.fogD; U.sunDir.value.set(...sky.sun).normalize(); U.snowK.value = sky.snowK === undefined ? 1 : sky.snowK; U.wind.value.set(sky.wind[0], sky.wind[1]); U.sparkle.value = sky.moon ? 0.5 : 1; U.lampK.value = sky.lampK || 5;
  V.sky = makeSky(sky, !!lookOf(def.id)); { const es = new THREE.Scene(); es.add(makeSky({ ...sky, star: 0 }, !!lookOf(def.id))); const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(es, 0.02); V.env = rt.texture; V.envRT = rt; pm.dispose(); } scene.environment = V.env; scene.environmentIntensity = sky.envI || 0.55; root.add(V.sky); { const h = def.horizon || 'mount'; if (h === 'mount') root.add(mountains(sky, def.half)); else if (h === 'sea') root.add(mountains(sky, def.half, def.seaEdge || 0.12, def.seaWest)); else if (h === 'city') root.add(skyline(sky, def.half, def.skyline)); if (def.water) root.add(makeSea(sky, def.water)); } V.tick = buildMovers(kit, root, propGeo);
  const ground = groundAtlas(L); U.tGround.value = ground;
  const look = lookOf(def.id), fin = !!look; if (fin) { U.uGround.value.set(...look.ground); U.uSoil.value.set(...look.soil); U.uIceTone.value.set(...look.ice); }
  const od = bakeOcclusion(w, def.half, 512); L.occ = od; { const ct = def.cut === undefined ? def.caves : def.cut; L.occM = ct === undefined ? od : bakeOcclusion(w, def.half, 512, ct); } if (fin) { kit.begin(1); V.dressed = dress(kit, L, od, look); } for (const C of kit.chunks.values()) dropIndoorSnow(C, od, def.half);
  // Tiny fittings are batched separately. Preserve the structural silhouette
  // and its cast shadows at every distance, including through scoped views.
  const wm = (V.wm = worldMaterial(false, fin)), cm = worldMaterial(true, fin);
  function levels(mesh,simple,distance){
    const lod=new THREE.LOD();
    const center=(mesh.boundingSphere||mesh.geometry.boundingSphere).center;
    lod.position.copy(center);
    mesh.position.copy(center).negate(); mesh.updateMatrix();
    if(simple){ simple.position.copy(mesh.position);simple.updateMatrix(); }
    lod.addLevel(mesh,0);lod.addLevel(simple||new THREE.Group(),distance,.12);root.add(lod);
    // Use actual projected field of view for optics, not only camera.zoom.
    const update=lod.update;
    lod.update=function(camera){
      const scale=camera.fov?Math.min(1,Math.tan(camera.fov*Math.PI/360)/.73):1;
      this.levels[1].distance=distance/Math.max(.085,scale);
      update.call(this,camera);
    };
  }
  for (const [key,C] of kit.chunks) {
    if(!C.i.length)continue;
    const g=geoFrom(C);g.computeBoundingSphere();
    const m=new THREE.Mesh(g,key[0]==='c'?cm:wm),detail=key[0]==='d';
    m.castShadow=key[0]!=='c'&&!detail;m.receiveShadow=true;
    m.matrixAutoUpdate=false;
    if(detail)levels(m,null,42);else root.add(m);
  }
  // 지형
  let ht = null; if (fin) { const M = L.N; ht = new THREE.DataTexture(Uint16Array.from(w.terrain.data, (v) => THREE.DataUtils.toHalfFloat(v)), M, M, THREE.RedFormat, THREE.HalfFloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.unpackAlignment = 2; ht.needsUpdate = true; U.tHgt.value = ht; }
  const N = L.N, st = (def.half * 2) / (N - 1), sd = new Uint8Array(N * N * 4); for (let i = 0; i < sd.length; i++) sd[i] = clamp01(L.splat[i]) * 255; const sp = new THREE.DataTexture(sd, N, N, THREE.RGBAFormat); sp.minFilter = sp.magFilter = THREE.LinearFilter; sp.needsUpdate = true; const pt = new THREE.DataTexture(L.pits.map, PN, PN, THREE.RedFormat); pt.minFilter = pt.magFilter = THREE.LinearFilter; pt.unpackAlignment = 1; pt.needsUpdate = true; const tc = []; const tm = terrainMaterial(sp, def.half + st / 2, pt, def.half, fin), T = w.terrain.data, B = 40; const nn = { x: 0, y: 1, z: 0 };
  for (let bj = 0; bj < N - 1; bj += B) for (let bi = 0; bi < N - 1; bi += B) { const nx = Math.min(B, N - 1 - bi), nz = Math.min(B, N - 1 - bj), p = new Float32Array((nx + 1) * (nz + 1) * 3), n = new Float32Array(p.length), ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const q = i + j * (nx + 1), x = (bi + i) * st - def.half, z = (bj + j) * st - def.half; p[q * 3] = x; p[q * 3 + 1] = T[bi + i + (bj + j) * N]; p[q * 3 + 2] = z; w.normal(x, z, nn); n[q * 3] = nn.x; n[q * 3 + 1] = nn.y; n[q * 3 + 2] = nn.z; if (i < nx && j < nz) { const b = q + 1, c = q + nx + 1; ix.push(q, c, b, b, c, c + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, tm); m.receiveShadow = true; m.castShadow = Math.hypot((bi + nx / 2) * st - def.half, (bj + nz / 2) * st - def.half) < def.half; m.matrixAutoUpdate = false; root.add(m); tc.push({ g, bi, bj, nx, nz }); }
  // 포탄이 판 자리의 높이와 기울기를 다시 그린다. c 가 없으면 전부 원래대로
  V.onPit = ev.on('crater', (c) => { if (V.dead) return; pt.needsUpdate = true; for (const C of tc) { const i0 = c ? Math.max(0, c.i0 - C.bi) : 0, i1 = c ? Math.min(C.nx, c.i1 - C.bi) : C.nx, j0 = c ? Math.max(0, c.j0 - C.bj) : 0, j1 = c ? Math.min(C.nz, c.j1 - C.bj) : C.nz; if (i1 < i0 || j1 < j0) continue; const P = C.g.attributes.position, M = C.g.attributes.normal; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = i + j * (C.nx + 1); P.array[q * 3 + 1] = T[C.bi + i + (C.bj + j) * N]; w.normal(P.array[q * 3], P.array[q * 3 + 2], nn); M.array[q * 3] = nn.x; M.array[q * 3 + 1] = nn.y; M.array[q * 3 + 2] = nn.z; } P.needsUpdate = M.needsUpdate = true; } });
  await onP(0.85, '나무 심는 중');
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0); const inst = (geo, list, f, shadow = true, mat = wm) => { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => m.setMatrixAt(i, f(o))); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); m.frustumCulled = true; root.add(m); return m; }; const mt = (x, y, z, yaw, a, b, c) => M4.compose(P.set(x, y, z), Q.setFromAxisAngle(up, yaw), S.set(a, b, c));
  const treeTransform=t=>mt(t.x,t.y,t.z,t.r,t.s,t.s,t.s);
  for(let v=0;v<3;v++){
    const clusters=new Map(),far=[], pg=pineGeo(v,false), low=pineGeo(v,true);
    for(const t of kit.trees){
      if(t.v!==v)continue;
      if(t.far){far.push(t);continue;}
      const key=Math.floor(t.x/36)+','+Math.floor(t.z/36);
      if(!clusters.has(key))clusters.set(key,[]);
      clusters.get(key).push(t);
    }
    for(const list of clusters.values()){
      const high=inst(pg,list,treeTransform,true,cm), coarse=inst(low,list,treeTransform,false,cm);
      levels(high,coarse,57+Math.min(16,high.boundingSphere.radius*.66));
    }
    inst(low,far,treeTransform,false,cm);
    inst(rockGeo(v),kit.rocks.filter(t=>t.v===v),t=>mt(t.x,t.y,t.z,t.yaw,t.sx,t.sy,t.sz));
  }
  // 유리
  if (kit.glass.length) { const gm = new THREE.MeshStandardMaterial({ color: 0xcfe6f2, roughness: 0.08, metalness: 0, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false }); patchBasic(gm, { key: 'glass', pv: 'attribute float aFrost; varying float vFr; varying vec2 vU; varying vec2 vSz; attribute vec2 aSize;', mv: 'vFr = aFrost; vU = uv; vSz = aSize;', pf: 'varying float vFr; varying vec2 vU; varying vec2 vSz;', color: 'vec2 ed = min(vU, 1.0 - vU) * vSz; float e0 = min(ed.x, ed.y); float fr = clamp((1.-smoothstep(.01,.24,e0+(vn(vWP.xz*11.+vWP.y*9.)-.5)*.21)) + vFr * (0.35 + 0.65 * vn(vWP.xy * 5.0 + vWP.z * 4.0)) * 0.75, 0.0, 1.0) * step(0.02, vFr); diffuseColor.rgb = mix(vec3(0.25, 0.33, 0.38), vec3(0.88, 0.94, 0.98), fr); diffuseColor.a = mix(.17,.69,fr);', rough: 'roughnessFactor = mix(.07,.68,fr);', emis: 'float facing=1.-abs(dot(normal,normalize(vViewPosition)));totalEmissiveRadiance+=vec3(.068,.115,.18)*(.32+facing*facing);' }); const g = new THREE.PlaneGeometry(1, 1), n = kit.glass.length; g.setAttribute('aFrost', new THREE.InstancedBufferAttribute(new Float32Array(kit.glass.map((q) => q.frost || 0)), 1)); g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(kit.glass.flatMap((q) => [q.w, q.h])), 2)); const m = new THREE.InstancedMesh(g, gm, n); kit.glass.forEach((q, i) => { q.i = i; m.setMatrixAt(i, mt(q.x, q.y, q.z, q.yaw, q.w, q.h, 1)); }); m.renderOrder = 5; m.frustumCulled = false; root.add(m); V.glass = m; V.onGlass = ev.on('glass', (q) => { if (q.i === undefined || V.dead) return; m.setMatrixAt(q.i, M4.makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; }); }
  // 폭발 드럼통, 눈사람
  V.barrels = inst(fin ? propGeo((k) => { drum(k, 0, 0, 0, 0xb42a1c, { c: 0xe0a526, t: 0xe8d9a8 }); k.snowTop(0, 0.9, 0, 0.44, 0.44, 0.09); }, 'p', def.id) : propGeo((k) => { k.cyl('panel', 0, 0, 0, 0.3, 0.92, { seg: 14, color: 0xc8301c, col: false }); for (const q of [0.02, 0.3, 0.62, 0.88]) k.cyl('plain', 0, q, 0, 0.315, 0.035, { seg: 14, color: 0x7a1c10, col: false }); k.cyl('plain', 0, 0.38, 0, 0.306, 0.2, { seg: 14, color: 0xf2c02a, col: false, open: true }); k.snowTop(0, 0.92, 0, 0.42, 0.42, 0.1); }), kit.barrels, (b) => mt(b.x, b.y, b.z, b.x * 3, 1, 1, 1)); kit.barrels.forEach((b, i) => (b.i = i)); V.onBar = ev.on('barrelBoom', (b) => { if (V.dead || b.i === undefined) return; V.barrels.setMatrixAt(b.i, M4.makeScale(0, 0, 0)); V.barrels.instanceMatrix.needsUpdate = true; });
  const sm = kit.props.filter((p) => p.kind === 'snowman'); V.snowmen = inst(propGeo((k) => { for (const [y, r] of [[0.42, 0.5], [1.08, 0.36], [1.58, 0.25]]) { k.dome('snow', 0, y, 0, r, { col: false, seg: 14 }); k.push(0, y, 0, 0, Math.PI, 0); k.dome('snow', 0, 0, 0, r * 0.96, { col: false, seg: 14 }); k.pop(); } k.cyl('plain', 0, 1.6, 0.22, 0.035, 0.26, { r2: 0.004, rx: 1.5708, seg: 6, color: 0xf0761c, col: false, snow: false }); for (const s of [-1, 1]) { k.box('plain', s * 0.085, 1.66, 0.215, 0.04, 0.045, 0.03, { color: 0x111111, col: false, snow: false }); k.cyl('bark', s * 0.3, 1.15, 0, 0.018, 0.55, { rz: -s * 1.05, seg: 5, col: false, snow: false }); } for (const y of [0.92, 1.08, 1.24]) k.box('plain', 0, y, 0.35 - Math.abs(y - 1.08) * 0.35, 0.05, 0.05, 0.03, { color: 0x111111, col: false, snow: false }); k.cyl('fabric', 0, 1.34, 0, 0.24, 0.1, { seg: 12, color: 0xc8301c, col: false, snow: false }); k.box('fabric', 0.14, 1.06, 0.26, 0.09, 0.32, 0.04, { color: 0xc8301c, col: false, snow: false }); k.cyl('plain', 0, 1.78, 0, 0.27, 0.03, { seg: 14, color: 0x1a1a1d, col: false }); k.cyl('plain', 0, 1.8, 0, 0.17, 0.26, { seg: 14, color: 0x1a1a1d, col: false }); }), sm, (b) => mt(b.x, b.y, b.z, b.yaw, 1, 1, 1)); sm.forEach((b, i) => (b.i = i)); V.onProp = ev.on('propBreak', (b) => { if (V.dead || b.i === undefined || !V.snowmen) return; V.snowmen.setMatrixAt(b.i, M4.makeScale(0, 0, 0)); V.snowmen.instanceMatrix.needsUpdate = true; });
  // 간판
  if (kit.signs.length) { const tx = signAtlas(kit.signs), pos = [], uv = [], nor = [], ix = [], gl = []; for (const s of kit.signs) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), b = pos.length / 3, W = s.w / 2, H = s.h / 2; for (const [a, e, u, v] of [[-W, -H, 0, 1], [W, -H, 2, 1], [W, H, 2, 3], [-W, H, 0, 3]]) { pos.push(s.x + c * a, s.y + e, s.z - n * a); nor.push(n, 0, c); uv.push(s.uv[u], s.uv[v]); gl.push(s.glow || 0); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aGl', new THREE.Float32BufferAttribute(gl, 1)); g.setIndex(ix); const m = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); patchBasic(m, { key: 'sign', pv: 'attribute float aGl; varying float vGl;', mv: 'vGl = aGl;', pf: 'varying float vGl;', emis: 'totalEmissiveRadiance += diffuseColor.rgb * vGl * 3.0;' }); const me = new THREE.Mesh(g, m); me.receiveShadow = true; root.add(me); }
  // 꼬마전구
  halos(root,kit,sky);
  if (kit.strings.length) { const g = new THREE.IcosahedronGeometry(0.045, 0), n = kit.strings.length, cc = new Float32Array(n * 3), ph = new Float32Array(n), c = new THREE.Color(); kit.strings.forEach((s, i) => { c.set(s.c); cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b; ph[i] = s.ph; }); g.setAttribute('aC', new THREE.InstancedBufferAttribute(cc, 3)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(ph, 1)); const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'attribute vec3 aC; attribute float aP; varying vec3 vC; varying vec3 vWP; uniform float uTime; void main(){ float t = 0.55 + 0.45 * sin(uTime * 2.4 + aP * 2.1); vC = aC * (1.2 + 5.0 * t); vec4 w = instanceMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying vec3 vC; varying vec3 vWP; void main(){ gl_FragColor = vec4(vC, 1.0); }' }); const im = new THREE.InstancedMesh(g, m, n); kit.strings.forEach((s, i) => im.setMatrixAt(i, M4.makeTranslation(s.x, s.y, s.z))); im.frustumCulled = false; root.add(im); }
  // 깃발
  V.team = []; for (const f of kit.flagsV) { if (f.color) { const g = new THREE.PlaneGeometry(f.w, f.h, 14, 6); g.translate(f.w / 2, 0, 0); const m = new THREE.MeshStandardMaterial({ color: f.color, side: THREE.DoubleSide, roughness: 0.9 }); patchBasic(m, { key: 'flag', begin: 'float fw = position.x; transformed.z += sin(fw * 3.4 - uTime * 6.0) * 0.13 * fw; transformed.y -= fw * 0.06 + sin(fw * 2.0 - uTime * 4.0) * 0.03;', pv: 'uniform float uTime; varying vec2 vU;', mv: 'vU = uv;', pf: 'varying vec2 vU;', color: 'vec2 fq = (vU - 0.5) * vec2(1.7, 1.0); float dd = abs(fq.x) + abs(fq.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95), (1.-smoothstep(.29,.30,dd)) * smoothstep(0.17, 0.18, dd));' }); const me = new THREE.Mesh(g, m); me.position.set(f.x, f.y, f.z); me.rotation.y = -0.35; me.castShadow = true; root.add(me); continue; }
    const W = Math.max(2.7, f.w * 1.35), H = W * 0.607, m = flagMat(f.team, W), me = new THREE.Mesh(clothGeo(W, H), m); me.position.set(f.x + 0.05, f.y + f.h / 2 - H / 2, f.z); me.rotation.y = Math.atan2(-sky.wind[1], sky.wind[0]); me.castShadow = true; root.add(me); V.team.push([m, f.team]); }
  // 가림 지도
  const FL = renderer.getContext().getExtension('OES_texture_float_linear'), ot = FL ? new THREE.DataTexture(od, 512, 512, THREE.RedFormat, THREE.FloatType) : new THREE.DataTexture(Uint16Array.from(od, (v) => THREE.DataUtils.toHalfFloat(v)), 512, 512, THREE.RedFormat, THREE.HalfFloatType); /* 일부 휴대폰은 32비트 실수 텍스처를 부드럽게 읽지 못한다 */ ot.minFilter = ot.magFilter = THREE.LinearFilter; ot.needsUpdate = true; U.tOcc.value = ot; U.occHalf.value = def.half;
  await bakeLight(L, onP);
  const B0 = V.barrels && V.barrels.instanceMatrix.array.slice(), S0 = V.snowmen && V.snowmen.instanceMatrix.array.slice(), G0 = V.glass && V.glass.instanceMatrix.array.slice();
  V.restore = () => { for (const g of kit.glass) { g.broken = false; g.col.dead = false; } for (const b of kit.barrels) { b.dead = b.col.dead = false; b.hp = 60; b.leak = 0; } for (const b of kit.props) { b.dead = b.col.dead = false; b.hp = 80; } for (const [m, a] of [[V.barrels, B0], [V.snowmen, S0], [V.glass, G0]]) if (m) { m.instanceMatrix.array.set(a); m.instanceMatrix.needsUpdate = true; } };
  V.dispose = () => { V.dead = true; ev.off('glass', V.onGlass); ev.off('barrelBoom', V.onBar); ev.off('propBreak', V.onProp); ev.off('crater', V.onPit); pt.dispose(); scene.remove(root); root.traverse((o) => { if(o.isInstancedMesh)o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); V.envRT.dispose(); if (U.tVol.value) U.tVol.value.dispose(); ot.dispose(); sp.dispose(); ground.dispose(); if (ht) ht.dispose(); };
  return V;
}
