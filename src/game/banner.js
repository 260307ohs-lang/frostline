// 군기: 수놓은 문장, 금색 테두리, 제비꼬리로 갈라진 자락, 바람에 접히는 천. 오퍼레이션 목표, 점령전 거점, 맵의 깃대, 캠페인 작전 지도가 함께 쓴다
import * as THREE from 'three';
import { TAU, damp, clamp } from '../core/math.js';
import { U, patchBasic, skinMaterial } from '../engine/materials.js';
import { G } from '../core/g.js';
import { MASK, RayHit } from '../engine/physics.js';
import { Parts, toGeo } from './gunmodels.js';
const W = 1024, H = 620, CUT = 0.2; // 그림 크기, 제비꼬리가 파인 깊이(길이에 대한 비율)
const edge = (v) => 1 - CUT * Math.pow(1 - Math.abs(v * 2 - 1), 1.15); // 높이 v 에서 천이 끝나는 자리
const lin = (c, x0, y0, x1, y1, L) => { const g = c.createLinearGradient(x0, y0, x1, y1); L.forEach(([k, q]) => g.addColorStop(k, q)); return g; };
const SILVER = [[0, '#ffffff'], [0.35, '#dfeaf2'], [0.5, '#9fb6c6'], [0.65, '#f4fafd'], [1, '#aebfcc']], GOLD = [[0, '#fff0b8'], [0.3, '#e9bd55'], [0.52, '#a9701f'], [0.7, '#ffdf8c'], [1, '#b67f2a']];
function shield(c, s) { c.beginPath(); c.moveTo(0, -s * 1.12); c.quadraticCurveTo(s * 0.5, -s * 0.86, s * 0.94, -s * 0.9); c.quadraticCurveTo(s * 1.04, s * 0.32, 0, s * 1.2); c.quadraticCurveTo(-s * 1.04, s * 0.32, -s * 0.94, -s * 0.9); c.quadraticCurveTo(-s * 0.5, -s * 0.86, 0, -s * 1.12); c.closePath(); }
function star(c, x, y, r, q) { c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 - Math.PI / 2, k = i % 4 === 0 ? r : i % 2 === 0 ? r * 0.5 : r * q; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); }
// 프로스트: 은빛 방패 안의 눈 결정, 뒤로 엇갈린 얼음도끼, 양옆의 전나무 가지, 위의 북극성
function frost(c) {
  c.save(); for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.strokeStyle = c.fillStyle = '#cfe0ec'; c.lineCap = 'round'; for (let i = 0; i < 15; i++) { const a = 1.32 - i * 0.135, x = Math.cos(a) * 214, y = Math.sin(a) * 196 + 6; c.lineWidth = 5; for (const o of [-0.5, 0.62]) { c.save(); c.translate(x, y); c.rotate(a - 1.57 + o * 1.0); c.beginPath(); c.ellipse(0, -15, 5.2, 21, 0, 0, TAU); c.fill(); c.restore(); } } c.lineWidth = 6; c.beginPath(); c.ellipse(0, 6, 214, 196, 0, -0.62, 1.38); c.stroke(); c.restore(); }
  for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.rotate(0.72); c.fillStyle = lin(c, -10, 0, 10, 0, [[0, '#6d4c30'], [0.5, '#b48a5c'], [1, '#4c331f']]); c.fillRect(-7, -214, 14, 440); c.fillStyle = lin(c, 0, -240, 0, -180, SILVER); c.beginPath(); c.moveTo(-10, -226); c.quadraticCurveTo(-62, -226, -112, -170); c.quadraticCurveTo(-58, -196, -10, -194); c.closePath(); c.fill(); c.beginPath(); c.moveTo(8, -230); c.lineTo(66, -232); c.lineTo(74, -186); c.lineTo(8, -192); c.closePath(); c.fill(); c.fillStyle = '#dfeaf2'; c.beginPath(); c.moveTo(-7, 226); c.lineTo(7, 226); c.lineTo(0, 256); c.fill(); c.restore(); }
  c.shadowColor = 'rgba(2,14,30,.65)'; c.shadowBlur = 26; c.shadowOffsetY = 8; shield(c, 142); c.fillStyle = lin(c, -140, -150, 140, 160, SILVER); c.fill(); c.shadowColor = 'transparent'; shield(c, 126); c.fillStyle = lin(c, 0, -140, 0, 150, [[0, '#154a7e'], [0.55, '#0c2f57'], [1, '#071d39']]); c.fill(); c.lineWidth = 4; c.strokeStyle = '#7fc6f3'; c.globalAlpha = 0.7; shield(c, 115); c.stroke(); c.globalAlpha = 1;
  c.translate(0, -2); c.lineCap = 'round'; c.lineJoin = 'round'; for (const [w, q] of [[17, 'rgba(94,200,255,.35)'], [9, '#f6fcff']]) { c.lineWidth = w; c.strokeStyle = q; for (let i = 0; i < 6; i++) { c.save(); c.rotate((i * Math.PI) / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -92); for (const [y, l] of [[-34, 20], [-56, 25], [-76, 15]]) for (const s of [-1, 1]) { c.moveTo(0, y); c.lineTo(s * l, y - l * 0.72); } c.stroke(); c.restore(); } } c.fillStyle = '#bfe6ff'; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 19, Math.sin(a) * 19); } c.closePath(); c.fill(); c.fillStyle = '#0c2f57'; c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.fill(); c.restore();
  c.save(); c.shadowColor = 'rgba(160,220,255,.9)'; c.shadowBlur = 22; star(c, 0, -206, 48, 0.17); c.fillStyle = lin(c, 0, -250, 0, -160, [[0, '#ffffff'], [0.5, '#ffeaa6'], [1, '#e7b84c']]); c.fill(); c.restore();
}
// 엠버: 검은 육각 방패 위로 날개를 펼친 불새, 아래의 엇갈린 망치
function ember(c) {
  c.save(); for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.rotate(-0.78); c.fillStyle = lin(c, -9, 0, 9, 0, [[0, '#2a1a12'], [0.5, '#7a5334'], [1, '#1d110b']]); c.fillRect(-8, -60, 16, 300); c.fillStyle = lin(c, 0, 210, 0, 262, [[0, '#d9dde0'], [0.5, '#6f787f'], [1, '#c3c9cd']]); c.fillRect(-46, 212, 92, 42); c.fillStyle = '#e9bd55'; c.fillRect(-12, 204, 24, 9); c.restore(); }
  const hex = (r) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 - Math.PI / 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 0.96, Math.sin(a) * r); } c.closePath(); }; c.shadowColor = 'rgba(20,2,0,.7)'; c.shadowBlur = 26; c.shadowOffsetY = 8; hex(176); c.fillStyle = lin(c, -150, -170, 150, 170, GOLD); c.fill(); c.shadowColor = 'transparent'; hex(160); c.fillStyle = lin(c, 0, -160, 0, 160, [[0, '#3a1510'], [0.6, '#1c0b0a'], [1, '#0d0505']]); c.fill(); hex(149); c.lineWidth = 3; c.strokeStyle = 'rgba(255,170,70,.55)'; c.stroke();
  const FL = lin(c, 0, -170, 0, 150, [[0, '#fff3b4'], [0.35, '#ffc244'], [0.7, '#ff7a1e'], [1, '#d3330f']]); c.shadowColor = 'rgba(255,120,20,.85)'; c.shadowBlur = 24; c.fillStyle = FL;
  for (const s of [-1, 1]) { c.save(); c.scale(s, 1); for (let i = 0; i < 8; i++) { const a = -1.42 + i * 0.235, l = [186, 206, 208, 196, 172, 142, 112, 84][i]; c.save(); c.translate(16 + i * 1.5, -8 + i * 5); c.rotate(a); c.beginPath(); c.moveTo(0, -9); c.quadraticCurveTo(l * 0.62, -20, l, -2 - i); c.quadraticCurveTo(l * 0.62, 15, 0, 11); c.closePath(); c.fill(); c.restore(); } c.restore(); }
  c.beginPath(); c.moveTo(-6, -116); c.bezierCurveTo(26, -124, 34, -92, 20, -72); c.bezierCurveTo(12, -54, 38, -28, 32, 14); c.bezierCurveTo(28, 48, 8, 60, 0, 72); c.bezierCurveTo(-8, 60, -28, 48, -32, 14); c.bezierCurveTo(-38, -28, -6, -46, -10, -70); c.lineTo(-34, -84); c.quadraticCurveTo(-18, -92, -6, -116); c.fill(); for (const [x, y, q] of [[0, 152, 20], [-34, 128, 15], [34, 128, 15], [-60, 96, 11], [60, 96, 11]]) { c.beginPath(); c.moveTo(x * 0.22 - q * 0.6, 40); c.quadraticCurveTo(x * 0.7 - q, y * 0.62, x, y); c.quadraticCurveTo(x * 0.7 + q, y * 0.62, x * 0.22 + q * 0.6, 40); c.fill(); }
  c.shadowColor = 'transparent'; c.fillStyle = '#2a0d08'; c.beginPath(); c.arc(4, -92, 5, 0, TAU); c.fill(); c.strokeStyle = 'rgba(120,24,4,.55)'; c.lineWidth = 3; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, -30 + i * 20, 17, s > 0 ? 0.2 : 1.9, s > 0 ? 1.25 : 2.95); c.stroke(); } c.restore();
}
function paint(k) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), out = (m) => { c.beginPath(); c.moveTo(0, m); for (let i = 0; i <= 40; i++) { const v = i / 40, y = m + (H - 2 * m) * v; c.lineTo(edge(v) * W - m * 1.15, y); } c.lineTo(0, H - m); };
  c.fillStyle = k === 2 ? lin(c, 0, 0, W, H, [[0, '#dfe4e8'], [1, '#aeb6bd']]) : k ? lin(c, 0, 0, W, H, [[0, '#dd5a1e'], [0.55, '#b8370f'], [1, '#821c0a']]) : lin(c, 0, 0, W, H, [[0, '#2f8fdc'], [0.55, '#1a65ac'], [1, '#0e3f78']]); c.fillRect(0, 0, W, H);
  // 바탕 무늬: 옅게 짜 넣은 눈 결정과 불꽃 비늘
  c.globalAlpha = 0.1; c.strokeStyle = c.fillStyle = k === 2 ? '#8d979f' : k ? '#ffb25a' : '#c9ecff'; c.lineWidth = 3; for (let j = 0; j < 9; j++) for (let i = 0; i < 15; i++) { const x = i * 74 + (j % 2) * 37, y = j * 76 + 6; if (k) { c.beginPath(); c.moveTo(x, y - 22); c.quadraticCurveTo(x + 20, y, x, y + 24); c.quadraticCurveTo(x - 20, y, x, y - 22); c.stroke(); } else for (let q = 0; q < 3; q++) { const a = (q * Math.PI) / 3; c.beginPath(); c.moveTo(x - Math.cos(a) * 19, y - Math.sin(a) * 19); c.lineTo(x + Math.cos(a) * 19, y + Math.sin(a) * 19); c.stroke(); } } c.globalAlpha = 1;
  if (k !== 2) { // 깃대 쪽 띠
    c.fillStyle = k ? lin(c, 0, 0, 0, H, [[0, '#2b1310'], [1, '#120706']]) : lin(c, 0, 0, 0, H, [[0, '#f4f9fc'], [1, '#c5d5e1']]); c.beginPath(); c.moveTo(0, 0); c.lineTo(150, 0); c.lineTo(205, H / 2); c.lineTo(150, H); c.lineTo(0, H); c.fill(); c.strokeStyle = lin(c, 150, 0, 205, H, k ? GOLD : [[0, '#0b2f5a'], [1, '#0b2f5a']]); c.lineWidth = 11; c.beginPath(); c.moveTo(150, -10); c.lineTo(205, H / 2); c.lineTo(150, H + 10); c.stroke(); }
  for (const [m, w, q] of [[13, 26, k === 2 ? [[0, '#7d868d'], [1, '#949da4']] : GOLD], [35, 5, k === 2 ? [[0, '#8d979f'], [1, '#8d979f']] : k ? [[0, '#2b1310'], [1, '#2b1310']] : SILVER]]) { out(m); c.lineWidth = w; c.strokeStyle = lin(c, 0, 0, W, H, q); c.stroke(); } // 금술 테두리
  if (k !== 2) { c.strokeStyle = 'rgba(90,50,8,.55)'; c.lineWidth = 2; for (let x = 6; x < W; x += 9) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 3, 24); c.moveTo(x, H); c.lineTo(x + 3, H - 24); c.stroke(); } }
  c.save(); c.translate(W * 0.5, H * 0.5); c.scale(1.04, 1.04); if (k === 1) ember(c); else if (k === 0) frost(c); else { c.strokeStyle = '#7a848c'; c.lineWidth = 16; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-90 * s, -110); c.lineTo(90 * s, 110); c.stroke(); } } c.restore();
  // 천의 결과 때
  c.globalAlpha = 0.07; c.fillStyle = '#000'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1.6); for (let x = 0; x < W; x += 4) c.fillRect(x, 0, 1.4, H); let s = 7 + k; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const x = W * (0.45 + rn() * 0.55), y = rn() * H, r = 30 + rn() * 110, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(20,12,6,.9)'); g.addColorStop(1, 'rgba(20,12,6,0)'); c.globalAlpha = 0.1; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } c.globalAlpha = 1; return cv;
}
const CV = [], TX = [], UR = [];
export const flagCanvas = (t) => (CV[t] = CV[t] || paint(t));
export const flagURL = (t) => (UR[t] = UR[t] || flagCanvas(t).toDataURL('image/webp', 0.9));
export function flagTex(t) { if (TX[t]) return TX[t]; const x = (TX[t] = new THREE.CanvasTexture(flagCanvas(t))); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; }
// 천: 가장자리는 전투로 조금씩 해져 있다. 원점은 깃대 쪽 가운데
export function clothGeo(w, h, nx = 34, ny = 16) { const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = u.getX(i), v = u.getY(i), j = Math.round(v * ny), tear = a > 0.985 ? (((j * 7919) % 13) / 13) * 0.035 : a > 0.94 ? (((j * 7919) % 13) / 13) * 0.02 : 0, e = a * (edge(v) - tear); p.setXY(i, e * w, (v - 0.5) * h); u.setX(i, e); } p.needsUpdate = u.needsUpdate = true; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(w / 2, 0, 0), w); return g; }
// 바람에 접히는 물결. 깃대 쪽은 매여 있고 자락으로 갈수록 크게 흔들린다. 접힌 곳은 어둡게, 볕 드는 곳은 밝게
const WAVE = (w) => `float fk = position.x / ${w.toFixed(3)}, fa = pow(fk, 0.8) * (0.35 + 0.65 * uCalm); float ft = uTime * (2.2 + 3.6 * uCalm) + uPh; float q1 = position.x * ${(5.2 / w).toFixed(3)} + position.y * ${(1.5 / w).toFixed(3)} - ft * 1.15, q2 = position.x * ${(11 / w).toFixed(3)} - position.y * ${(3.4 / w).toFixed(3)} - ft * 1.9; float A1 = ${(0.105 * w).toFixed(3)}, A2 = ${(0.03 * w).toFixed(3)}; transformed.z += (sin(q1) * A1 + sin(q2) * A2) * fa; float sx = (cos(q1) * A1 * ${(5.2 / w).toFixed(3)} + cos(q2) * A2 * ${(11 / w).toFixed(3)}) * fa, sy = (cos(q1) * A1 * ${(1.5 / w).toFixed(3)} - cos(q2) * A2 * ${(3.4 / w).toFixed(3)}) * fa; transformed.x -= sx * sx * 0.18 * fk; transformed.y -= fk * fk * ${(0.07 * w).toFixed(3)} * (1.0 + 4.0 * (1.0 - uCalm)) + sin(ft * 0.7) * fk * ${(0.02 * w).toFixed(3)}; vNormal = normalize(normalMatrix * vec3(-sx, -sy, 1.0)); transformedNormal = vNormal; vFold = sx;`;
export function flagMat(t, w, o = {}) { const un = { uPh: { value: o.ph === undefined ? Math.random() * 6 : o.ph }, uCalm: { value: o.calm === undefined ? 1 : o.calm } }, m = new THREE.MeshStandardMaterial({ map: flagTex(t), side: THREE.DoubleSide, roughness: 0.62, emissive: 0xffffff, emissiveMap: flagTex(t), emissiveIntensity: o.glow === undefined ? 0.17 : o.glow }); patchBasic(m, { key: 'army' + w.toFixed(2), uniforms: un, pv: 'uniform float uPh, uCalm, uTime; varying float vFold;', begin: WAVE(w), pf: 'varying float vFold;', color: 'diffuseColor.rgb *= 0.74 + 0.4 * smoothstep(-0.7, 0.7, vFold);' }); m.userData.un = un; m.userData.team = t; return m; }
export function setFlag(m, t) { if (m.userData.team === t) return; m.userData.team = t; m.map = m.emissiveMap = flagTex(t); }
const P_ = (c, r = 0.6, k = 0.2, e = 0) => [c, r, k, e, 0];
// 깃대: 금빛 창끝과 술, 밧줄, 모래주머니 받침
export function poleGeo(h, base = true) {
  const g = new Parts(), WD = P_(0x4a3526, 0.6, 0.1), GD = P_(0xe6b34a, 0.26, 0.95), DK = P_(0x2a2f34, 0.7, 0.4), SB = P_(0x8d8468, 0.95, 0), RP = P_(0xcdbf9c, 0.9, 0); g.cyl(WD, 0, 0, -0.4, h, 0.05, { ax: 'y', n: 12, r2: 0.038 }); for (const y of [0.9, h * 0.55, h - 0.05]) g.cyl(GD, 0, 0, y, y + 0.07, 0.06, { ax: 'y', n: 12 });
  g.cyl(GD, 0, 0, h, h + 0.07, 0.085, { ax: 'y', n: 14 }); g.cyl(GD, 0, 0, h + 0.07, h + 0.16, 0.045, { ax: 'y', n: 10, r2: 0.08 }); g.cyl(GD, 0, 0, h + 0.16, h + 0.27, 0.08, { ax: 'y', n: 10, r2: 0.045 }); g.box(GD, 0, h + 0.44, 0, 0.17, 0.2, 0.035, { rz: 0.785, b: 0.01 }); g.cyl(GD, 0, 0, h + 0.4, h + 0.74, 0.05, { ax: 'y', n: 6, r2: 0.004 });
  for (const s of [-1, 1]) { g.cyl(GD, s * 0.055, 0.02, h - 0.78, h - 0.02, 0.011, { ax: 'y', n: 6 }); g.cyl(GD, s * 0.055, 0.02, h - 0.98, h - 0.78, 0.036, { ax: 'y', n: 8, r2: 0.014 }); } g.cyl(RP, -0.055, 0, 0.7, h - 0.1, 0.008, { ax: 'y', n: 5 }); g.box(DK, -0.06, 0.98, 0, 0.05, 0.2, 0.04, { b: 0.01 });
  if (base) { g.cyl(DK, 0, 0, -0.1, 0.16, 0.24, { ax: 'y', n: 12, r2: 0.18 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; g.box(SB, Math.cos(a) * 0.42, 0.09, Math.sin(a) * 0.42, 0.5, 0.2, 0.28, { ry: -a + 1.57, b: 0.07 }); } } return toGeo(g.get('body'));
}
export const FW = 2.7, FH = 1.64; let CLOTH = null, PM = null; const RH = new RayHit();
// 전장에 세우는 깃대 하나
export class Banner {
  constructor(root, x, y, z, t, o = {}) {
    let h = o.h || 7.4; if (G.world.raycast(x, y + 1.2, z, 0, 1, 0, 9.5, MASK.MOVE, RH)) h = clamp(1.2 + RH.t - 0.35, 2.8, h); this.k = Math.min(1, (h - 1.1) / 2.6); CLOTH = CLOTH || clothGeo(FW, FH); PM = PM || skinMaterial({}); this.h = h; this.root = root; this.x = x; this.y = 1; this.g = new THREE.Mesh(poleGeo(h), PM); this.g.position.set(x, y, z); this.g.castShadow = true; this.mt = flagMat(t, FW, { calm: o.calm }); this.c = new THREE.Mesh(CLOTH, this.mt); this.c.castShadow = true; this.c.scale.setScalar(this.k); this.g.add(this.c); root.add(this.g); this.set(1, 0);
  }
  // k: 0 바닥, 1 꼭대기
  set(k, dt) { const w = U.wind.value, H2 = (FH * this.k) / 2, top = this.h - 0.12 - H2, lo = Math.min(top, 0.75 + H2); this.c.position.set(0.05, lo + (top - lo) * k, 0); this.c.rotation.y = Math.atan2(-w.y, w.x) + Math.sin(U.uTime.value * 0.5 + this.x) * 0.14; void dt; }
  team(t) { setFlag(this.mt, t); }
  dispose() { this.root.remove(this.g); this.g.geometry.dispose(); this.mt.dispose(); }
}
// 들고 다니는 군기. 깃대 방향과 바람을 매 프레임 받는다
export class Carry {
  constructor(root, t, o = {}) { const h = (this.h = o.h || 3.5), k = (this.k = o.k || 0.78); CLOTH = CLOTH || clothGeo(FW, FH); PM = PM || skinMaterial({}); this.root = root; this.g = new THREE.Mesh(poleGeo(h, false), PM); this.mt = flagMat(t, FW, { calm: o.calm === undefined ? 1 : o.calm, glow: o.glow }); this.c = new THREE.Mesh(CLOTH, this.mt); this.c.scale.setScalar(k); this.c.position.set(0.04, h - 0.1 - (FH * k) / 2 - (o.low || 0), 0); this.g.add(this.c); this.g.castShadow = this.c.castShadow = true; this.g.frustumCulled = this.c.frustumCulled = false; root.add(this.g); }
  // (x, y, z) 깃대 밑동, d 깃대 방향, 천은 (wx, wz) 쪽으로 날린다
  set(x, y, z, d, wx, wz) { this.g.position.set(x, y, z); this.g.quaternion.setFromUnitVectors(UPV, d); this.c.rotation.y = Math.atan2(-wz, wx) + Math.sin(U.uTime.value * 1.7) * 0.1; }
  dispose() { this.root.remove(this.g); this.g.geometry.dispose(); this.mt.dispose(); }
}
const UPV = new THREE.Vector3(0, 1, 0);
// 점령전 거점의 깃발: 아무도 차지하지 않은 곳에는 잿빛 천이 걸려 있다
export class Posts {
  constructor(scene) { this.root = new THREE.Group(); scene.add(this.root); this.L = []; }
  begin(M) { this.clear(); if (!M || M.S || !M.flags) return; this.M = M; for (const f of M.flags) this.L.push({ f, b: new Banner(this.root, f.x, f.y, f.z, f.own < 0 ? 2 : f.own, { calm: G.map.indoor ? 0.35 : 1 }), y: 1, own: f.own }); }
  clear() { for (const q of this.L) q.b.dispose(); this.L.length = 0; this.M = null; }
  update(dt) { for (const q of this.L) { const f = q.f; if (q.own !== f.own) { q.own = f.own; q.b.team(f.own < 0 ? 2 : f.own); q.y = 0.05; } q.y = damp(q.y, f.own < 0 || f.cap !== f.own ? 1 - 0.92 * f.prog : 1, 3.4, dt); q.b.set(q.y, dt); } }
}
