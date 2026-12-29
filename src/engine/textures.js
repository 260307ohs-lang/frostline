import { spruce } from './spruce.js';
import { fillSurfaces, hasScan } from './scans.js';
import { compose, MADE } from './compose.js';
// 절차적 텍스처 배열: 알베도(RGBA8 sRGB) + 노멀XY/거칠기/공동(RGBA8)
import * as THREE from 'three';
import { fbm, pnoise, clamp01, lerp, smooth } from '../core/math.js';
import { LAYER_NAMES } from '../world/layers.js';
export const TS = 512;
export async function buildTextures() {
  const S = TS, n = S * S, nL = LAYER_NAMES.length, A = new Uint8Array(n * 4 * nL), B = new Uint8Array(n * 4 * nL);
  const scans = fillSurfaces(A, B, S);
  // 공용 노이즈
  const n1 = new Float32Array(n), n2 = new Float32Array(n), n3 = new Float32Array(n), w = new Float32Array(n), F1 = new Float32Array(n), F2 = new Float32Array(n), ID = new Float32Array(n);
  let sd = 12345; const rnd = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = x + y * S, u = x / S, v = y / S; n1[i] = fbm(u * 4, v * 4, 4, 4); n2[i] = fbm(u * 14 + 3, v * 14 + 7, 3, 14); n3[i] = pnoise(u * 64, v * 64, 64); w[i] = rnd(); }
  { const G = 9, px = [], py = [], id = []; for (let i = 0; i < G * G; i++) { px.push(rnd()); py.push(rnd()); id.push(rnd()); } for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x / S) * G, v = (y / S) * G, cx = u | 0, cy = v | 0; let a = 9, b = 9, q = 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const gx = (cx + k + G) % G, gy = (cy + j + G) % G, c = gx + gy * G, dx = cx + k + px[c] - u, dy = cy + j + py[c] - v, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; q = id[c]; } else if (d < b) b = d; } const i = x + y * S; F1[i] = Math.sqrt(a); F2[i] = Math.sqrt(b); ID[i] = q; } }
  const H = new Float32Array(n), R = new Float32Array(n), C = new Float32Array(n * 4);
  const set = (i, r, g, b, h, ro, a = 1) => { C[i * 4] = r; C[i * 4 + 1] = g; C[i * 4 + 2] = b; C[i * 4 + 3] = a; H[i] = h; R[i] = ro; };
  const grain = (x, y, sx, sy) => n1[((x * sx) & 511) + ((y * sy) & 511) * S];
  const at = (a, x, y) => a[(x & 511) + (y & 511) * S];
  const P = {
    snow: [1.6, (i) => { const h = n1[i] * 0.5 + n2[i] * 0.32 + n3[i] * 0.1, c = 0.93 + n1[i] * 0.035 + (w[i] - 0.5) * 0.02; set(i, c - 0.012, c, c + 0.018, h + 0.5, 0.82 - w[i] * 0.12); }],
    packed: [2.4, (i, x, y) => { const t = Math.sin((y / S) * 6.283 * 9 + n1[i] * 3) * 0.12, h = n2[i] * 0.5 + n3[i] * 0.35 + t + n1[i] * 0.3, c = 0.82 + h * 0.1 + (w[i] - 0.5) * 0.03, d = smooth(0.1, 0.5, n1[i]) * 0.1; set(i, c - d, c - d * 0.9 + 0.01, c - d * 0.75 + 0.03, h + 0.5, 0.6); void x; }],
    rock: [3.4, (i) => { const r = Math.abs(n1[i]) * 1.4 + Math.abs(n2[i]) * 0.6, cr = smooth(-0.02, 0.12, F2[i] - F1[i]), h = r * 0.7 + cr * 0.22 + n3[i] * 0.08, c = 0.66 + r * 0.32 + ID[i] * 0.08 - (1 - cr) * 0.1; set(i, c, c * 0.99, c * 0.985, h, 0.86); }],
    ice: [0.5, (i) => { const e = F2[i] - F1[i], cr = Math.exp(-e * e * 900) * (0.4 + ID[i] * 0.6), f = Math.exp(-((n1[i] - 0.06) ** 2) * 2600) * 0.7, cl = smooth(-0.3, 0.5, n1[i] + n2[i] * 0.4), k = clamp01(cr + f), c = 0.5 + cl * 0.22; set(i, lerp(c * 0.82, 0.95, k), lerp(c * 1.12, 0.98, k), lerp(c * 1.28, 1, k), 0.5 + cl * 0.1 + k * 0.12, 0.1 + k * 0.35 + cl * 0.12); }],
    asphalt: [1.6, (i) => { const f = smooth(0.05, 0.45, n1[i] + n2[i] * 0.35), c = 0.27 + (w[i] - 0.5) * 0.16 + n2[i] * 0.05, h = w[i] * 0.22 + n2[i] * 0.2; set(i, lerp(c, 0.82, f), lerp(c * 1.01, 0.85, f), lerp(c * 1.05, 0.9, f), h + f * 0.25, lerp(0.86, 0.6, f)); }],
    concrete: [1.8, (i, x, y) => { const st = smooth(0.1, 0.6, n1[i]) * 0.12, pit = w[i] > 0.996 ? 0.2 : 0, sm = Math.min(x % 256, y % 512) < 3 ? 0.18 : 0, c = 0.86 + n2[i] * 0.1 - st - pit * 0.6 - sm * 0.5 + (w[i] - 0.5) * 0.04; set(i, c, c, c * 0.99, 0.6 + n2[i] * 0.14 - pit - sm, 0.88); }],
    planks: [3, (i, x, y) => { const b = (y / 64) | 0, f = (y % 64) / 64, g = grain(x + b * 97, y * 1 + b * 41, 1, 6) * 0.5 + at(n3, (x >> 2) + b * 31, y * 3) * 0.32, gap = Math.min(f, 1 - f) < 0.045 ? 1 : 0, tone = ((b * 73) % 17) / 17, j = (x + b * 190) % 512 < 3 ? 1 : 0, c = 0.86 + g * 0.22 + (tone - 0.5) * 0.2 - (gap + j) * 0.5; set(i, c, c * 0.985, c * 0.965, 0.6 + g * 0.18 - (gap + j) * 0.55, 0.8); }],
    logs: [5, (i, x, y) => { const f = ((y % 64) / 64) * 2 - 1, r = Math.sqrt(Math.max(0, 1 - f * f)), b = (y / 64) | 0, g = grain(x + b * 77, y, 1, 4) * 0.4 + at(n3, (x >> 2) + b * 13, y * 2) * 0.25, ch = r < 0.36 ? 1 : 0, c = 0.62 + r * 0.32 + g * 0.2 + (((b * 37) % 11) / 11 - 0.5) * 0.14; set(i, ch ? 0.92 : c, ch ? 0.9 : c * 0.98, ch ? 0.86 : c * 0.95, r * 1.1 + g * 0.1, 0.84); }],
    corrugated: [6, (i, x) => { const s = Math.sin((x / S) * 6.2832 * 8), f = s > 0 ? Math.pow(s, 0.6) : -Math.pow(-s, 0.6), ru = smooth(0.24, 0.6, n1[i] + n2[i] * 0.35), c = 0.88 + f * 0.06 + n2[i] * 0.05; set(i, lerp(c, 0.55, ru), lerp(c, 0.36, ru), lerp(c, 0.24, ru), 0.5 + f * 0.32, 0.45 + ru * 0.35); }],
    panel: [2.2, (i, x, y) => { const ex = Math.min(x % 512, 511 - (x % 512)), ey = Math.min(y % 256, 255 - (y % 256)), sm = Math.min(ex, ey) < 3 ? 1 : 0, rx = (x % 64) - 32, ryy = Math.min(Math.abs(ey - 14), 99), rv = rx * rx + ryy * ryy < 18 ? 1 : 0, sc = smooth(0.32, 0.5, n2[i] + n1[i] * 0.4), c = 0.92 + n1[i] * 0.05 - sm * 0.35 - sc * 0.12 + (w[i] - 0.5) * 0.015; set(i, c, c, c, 0.6 - sm * 0.4 + rv * 0.25, 0.42 + sc * 0.3 + n2[i] * 0.08); }],
    brick: [4, (i, x, y) => { const row = (y / 64) | 0, xx = (x + (row % 2) * 64) % 512, bx = (xx / 128) | 0, fx = xx % 128, fy = y % 64, m = fx < 6 || fy < 6 ? 1 : 0, t = ((((row * 7 + bx * 13) * 31) % 23) / 23 - 0.5) * 0.3, c = 0.8 + t + n2[i] * 0.16 + (w[i] - 0.5) * 0.06; set(i, m ? 0.86 : c, m ? 0.92 : c * 0.97, m ? 0.95 : c * 0.95, m ? 0.15 + n3[i] * 0.05 : 0.6 + n2[i] * 0.16, 0.88); }],
    woodfloor: [1.6, (i, x, y) => { const b = (y / 32) | 0, f = y % 32, off = (b * 149) % 512, xx = (x + off) % 512, seg = (xx / 256) | 0, g = grain(x + b * 97 + seg * 200, y + b * 17, 1, 7) * 0.45 + at(n3, (x >> 2) + b * 31, y * 3) * 0.25, gap = f < 2 || xx % 256 < 2 ? 1 : 0, t = (((b * 5 + seg * 11) * 29) % 19) / 19 - 0.5, c = 0.84 + g * 0.2 + t * 0.2 - gap * 0.42; set(i, c, c * 0.98, c * 0.95, 0.6 - gap * 0.4 + g * 0.08, 0.5 + g * 0.2); }],
    shingle: [5, (i, x, y) => { const row = (y / 64) | 0, xx = (x + (row % 2) * 32) % 512, fx = xx % 64, fy = (y % 64) / 64, m = fx < 3 ? 1 : 0, t = (((row * 17 + ((xx / 64) | 0) * 7) * 13) % 19) / 19 - 0.5, c = 0.82 + t * 0.28 + n2[i] * 0.15 - m * 0.3 - (fy > 0.93 ? 0.35 : 0); set(i, c, c, c, fy * 0.1 + (1 - fy) * 0.7 - m * 0.4, 0.85); }],
    fabric: [1.4, (i, x, y) => { const wv = ((x >> 1) + (y >> 1)) & 1 ? 0.06 : 0, f = n1[i] * 0.16 + n2[i] * 0.06, c = 0.84 + f + wv - 0.03; set(i, c, c, c, 0.5 + n1[i] * 0.55 + wv, 0.95); }],
    plaster: [0.9, (i) => { const c = 0.92 + n1[i] * 0.05 + n2[i] * 0.03; set(i, c, c, c * 0.995, 0.5 + n2[i] * 0.2 + n3[i] * 0.06, 0.9); }],
    bark: [6, (i, x, y) => { const g = Math.abs(at(n1, x * 3, y)) * 1.6 + at(n2, x * 2, y >> 1) * 0.5, c = 0.62 + g * 0.45; set(i, c, c * 0.97, c * 0.94, g, 0.92); }],
    needles: [4, (i, x, y) => { const g = at(n3, x * 2, y >> 1) * 0.6 + n2[i] * 0.5, c = 0.78 + g * 0.6; set(i, c, c, c, 0.5 + g * 0.6, 0.9); }],
    grate: [5, (i, x, y) => { const a = x % 64, b = y % 32, bar = a < 14 || b < 8, c = bar ? 0.95 + n2[i] * 0.06 : 0.13; set(i, c, c, c, bar ? 0.9 : 0.1, bar ? 0.42 : 0.9); }],
    tile: [1.6, (i, x, y) => { const a = x % 128, b = y % 128, m = a < 3 || b < 3 ? 1 : 0, t = (((((x / 128) | 0) * 7 + ((y / 128) | 0) * 13) % 11) / 11 - 0.5) * 0.06, c = 0.9 + t + n1[i] * 0.05 - m * 0.3 - smooth(0.25, 0.6, n1[i]) * 0.07; set(i, c, c, c, m ? 0.2 : 0.6, m ? 0.8 : 0.26 + n2[i] * 0.12); }],
    plain: [0.7, (i) => { const c = 0.95 + n2[i] * 0.05 + (w[i] - 0.5) * 0.02; set(i, c, c, c, 0.5 + n3[i] * 0.12, 0.55 + n2[i] * 0.15); }],
    cobble: [6, (i) => { const e = smooth(0.02, 0.22, F2[i] - F1[i]), c = 0.45 + e * 0.38 + (ID[i] - 0.5) * 0.28 + n2[i] * 0.1; set(i, c, c, c * 1.01, e * 0.8 + n2[i] * 0.1, 0.75); }],
    rust: [3, (i) => { const k = smooth(-0.2, 0.45, n1[i] + n2[i] * 0.5), c = 0.75 + n2[i] * 0.3; set(i, c, lerp(c, c * 0.8, k), lerp(c, c * 0.65, k), 0.5 + n2[i] * 0.4, 0.8); }],
    glow: [0, (i) => set(i, 1, 1, 1, 0.5, 0.6)],
    carpet: [1.2, (i, x, y) => { const a = x % 256, b = y % 256, d = Math.abs(a - 128) + Math.abs(b - 128), p = d % 48 < 7 ? 0.3 : 0, c = 0.8 + (w[i] - 0.5) * 0.12 + p * 0.6; set(i, c, c * (1 + p * 0.4), c, 0.5 + w[i] * 0.2, 0.98); }],
    chain: [2, (i, x, y) => { const u = (x + y) % 128, v = (((x - y) % 128) + 128) % 128, d = Math.min(Math.min(u, 128 - u), Math.min(v, 128 - v)), on = d < 8; set(i, 0.9, 0.92, 0.94, on ? 0.9 - d * 0.05 : 0.2, 0.5, on ? 1 : 0); }],
  };
  LAYER_NAMES.forEach((name, l) => {
    if(name==='spruce')return spruce(A,B,S,l);
    if (hasScan(name) || MADE.includes(name)) return;
    const [str, fn] = P[name], o = l * n * 4; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) fn(x + y * S, x, y);
    for (let y = 0; y < S; y++) { const yu = ((y + 1) & 511) * S, yd = ((y - 1) & 511) * S; for (let x = 0; x < S; x++) { const i = x + y * S, q = o + i * 4, dx = (H[((x - 1) & 511) + y * S] - H[((x + 1) & 511) + y * S]) * str, dy = (H[x + yd] - H[x + yu]) * str, k = 1 / Math.sqrt(dx * dx + dy * dy + 1); A[q] = clamp01(C[i * 4]) * 255; A[q + 1] = clamp01(C[i * 4 + 1]) * 255; A[q + 2] = clamp01(C[i * 4 + 2]) * 255; A[q + 3] = C[i * 4 + 3] * 255; B[q] = (dx * k * 0.5 + 0.5) * 255; B[q + 1] = (dy * k * 0.5 + 0.5) * 255; B[q + 2] = clamp01(R[i]) * 255; B[q + 3] = clamp01(H[i]) * 255; } }
  });
  await scans; compose(A, B, S, n1, n2, n3, w);
  const mk = (d, srgb) => { const t = new THREE.DataArrayTexture(d, S, S, nL); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { alb: mk(A, true), nrm: mk(B, false) };
}
// 파티클/데칼용 아틀라스 (4x4 칸)
export function buildFxAtlas() {
  const S = 512, C = 128, d = new Uint8Array(S * S * 4); const put = (cell, f) => { const cx = (cell % 4) * C, cy = ((cell / 4) | 0) * C; for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const u = (x + 0.5) / C * 2 - 1, v = (y + 0.5) / C * 2 - 1, r = Math.hypot(u, v), a = Math.atan2(v, u), o = f(u, v, r, a), i = ((cx + x) + (cy + y) * S) * 4; const e = smooth(1, 0.9, Math.max(Math.abs(u), Math.abs(v))); d[i] = clamp01(o[0]) * 255; d[i + 1] = clamp01(o[1]) * 255; d[i + 2] = clamp01(o[2]) * 255; d[i + 3] = clamp01(o[3]) * e * 255; } };
  const N = (u, v, s, o = 0) => fbm(u * s + o, v * s + o * 1.7, 4);
  put(0, (u, v, r) => [1, 1, 1, Math.pow(clamp01(1 - r), 1.5)]);                                             // 부드러운 점
  put(1, (u, v, r) => { const n = N(u, v, 1.6, 9), k = clamp01(1 - r * (1.05 - n * 0.6)); const l = 0.8 + n * 0.5 - v * 0.12; return [l, l, l, Math.pow(k, 1.2) * (0.75 + n * 0.8)]; }); // 연기
  put(2, (u, v, r, a) => { const k = Math.pow(clamp01(1 - r), 2), s = Math.pow(Math.abs(Math.cos(a * 2.5 + 0.4)), 9) * clamp01(1 - r) * 0.9; return [1, 1, 1, clamp01(k * 1.7 + s)]; }); // 총구 화염 별
  put(3, (u, v, r, a) => { const h = 0.24 + 0.05 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 9), i = smooth(h, h - 0.1, r), ring = Math.exp(-(((r - h - 0.09) / 0.12) ** 2)) * 0.55, cr = Math.pow(Math.abs(Math.sin(a * 3.5 + 0.7)), 22) * smooth(0.95, 0.3, r) * 0.6; return [lerp(0.5, 0.03, i), lerp(0.5, 0.03, i), lerp(0.5, 0.03, i), clamp01(i + ring * 0.6 + cr)]; }); // 탄흔
  put(4, (u, v, r, a) => { const h = 0.62 + 0.2 * Math.sin(a * 3 + 0.5) * Math.sin(a * 7) + N(u, v, 3, 3) * 0.35, k = smooth(h, h - 0.16, r), dr = smooth(0.12, 0.02, Math.hypot(u - 0.62, v - 0.5)) + smooth(0.1, 0.02, Math.hypot(u + 0.7, v + 0.35)) + smooth(0.08, 0.02, Math.hypot(u - 0.2, v + 0.78)); return [1, 1, 1, clamp01(k + dr)]; }); // 얼룩
  put(5, (u, v) => { const f = (cx, cy, rx, ry) => smooth(1.12, 0.86, Math.hypot((u - cx) / rx, (v - cy) / ry)), k = Math.max(f(0, 0.3, 0.38, 0.5), f(0, -0.55, 0.3, 0.32)), t = Math.sin(v * 34) > 0.2 ? 1 : 0.72; return [1, 1, 1, k * t]; }); // 발자국
  put(6, (u, v, r, a) => { const cr = Math.pow(Math.abs(Math.sin(a * 6 + Math.sin(r * 9) * 0.6)), 14) * smooth(1, 0.1, r), ring = Math.exp(-(((r - 0.45 - 0.05 * Math.sin(a * 6)) / 0.02) ** 2)) * 0.6; return [1, 1, 1, clamp01(cr + ring + smooth(0.16, 0.05, r))]; }); // 유리/얼음 균열
  put(7, (u, v, r, a) => { const n = N(u, v, 2.2, 21), k = clamp01(1.08 - r * (1.15 - n * 0.9)), c = clamp01(k * 1.6 - 0.2 + n); return [1, 0.35 + c * 0.6, c * 0.55, smooth(0, 0.35, k)]; }); // 화염
  put(8, (u, v, r, a) => { const k = Math.pow(Math.abs(Math.cos(a * 3)), 26) * smooth(0.95, 0.1, r), b = Math.pow(Math.abs(Math.cos(a * 3)), 9) * Math.exp(-(((r % 0.28) - 0.18) ** 2) * 300) * smooth(0.9, 0.2, r); return [1, 1, 1, clamp01(k + b + smooth(0.14, 0.04, r))]; }); // 눈 결정
  put(9, (u, v, r) => { const n = N(u, v, 2, 40), k = smooth(0.98, 0.25, r + n * 0.5); return [0.05, 0.05, 0.06, k * 0.85]; }); // 그을음
  put(10, (u, v) => { const k = smooth(1, 0.7, Math.abs(u) + Math.abs(v) * 0.7 + N(u, v, 4, 5) * 0.4); return [1, 1, 1, k]; }); // 조각
  put(11, (u, v, r) => [1, 1, 1, Math.exp(-(((r - 0.8) / 0.09) ** 2))]);                                        // 충격파 고리
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
