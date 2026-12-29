// 포탄 구덩이: 터진 자리의 지형을 실제로 파낸다. 물리·길찾기·화면이 같은 높이를 쓰므로 들어가 숨을 수 있고, 새 판이 시작되면 원래대로 돌아온다
import { G, ev } from '../core/g.js';
import { clamp01, smooth } from '../core/math.js';
import { SECTORS } from '../game/ops.js';
// 무기별 [반지름, 깊이](m)
export const PIT = { shell: [2.9, 1.05], bomb: [3.6, 1.35], cannon: [2.4, 0.75], drone: [1.9, 0.5], dbomb: [1.8, 0.45], rpg: [1.8, 0.45] };
const DEEP = 1.45, RIM = 0.42, SLOPE = 0.66; // 가장 깊은 깊이, 둔덕의 높이, 이웃한 점 사이의 최대 높이 차
export const PN = 1024; // 흙 자국 그림의 크기
export class Craters {
  constructor(L) {
    const w = (this.w = L.world), T = (this.T = w.terrain), N = T.N; this.nav = L.nav; this.half = L.def.half; this.def = L.def; this.H0 = T.data.slice(); this.K = this._free(L); this.S = L.splat; this.map = new Uint8Array(PN * PN); this.list = []; this.ny = new Map(); this.box = null; this.seed = 1; void N;
  }
  // 파도 되는 점(0~1). 건물·바위·나무·소품이 닿아 있는 땅은 그대로 둬서 물건이 공중에 뜨지 않게 한다
  _free(L) {
    const { T } = this, N = T.N, st = T.step, hf = T.off, H = T.data, K = new Float32Array(N * N).fill(1), pad = 0.55, nav = L.nav, k = L.kit;
    const seg = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp01(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)), x = ax + dx * t - px, z = az + dz * t - pz; return x * x + z * z; };
    const tri = (ax, az, bx, bz, cx, cz, y0, y1) => { const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - pad + hf) / st)), i1 = Math.min(N - 1, Math.floor((Math.max(ax, bx, cx) + pad + hf) / st)), j0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - pad + hf) / st)), j1 = Math.min(N - 1, Math.floor((Math.max(az, bz, cz) + pad + hf) / st));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = i + j * N; if (!K[q] || y0 > H[q] + 0.55 || y1 < H[q] - 1.2) continue; const x = i * st - hf, z = j * st - hf, a = (bx - ax) * (z - az) - (bz - az) * (x - ax), b = (cx - bx) * (z - bz) - (cz - bz) * (x - bx), c = (ax - cx) * (z - cz) - (az - cz) * (x - cx); if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0) || seg(x, z, ax, az, bx, bz) < pad * pad || seg(x, z, bx, bz, cx, cz) < pad * pad || seg(x, z, cx, cz, ax, az) < pad * pad) K[q] = 0; } };
    for (const C of k.chunks.values()) { const p = C.p, I = C.i; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; tri(p[a], p[a + 2], p[b], p[b + 2], p[c], p[c + 2], Math.min(p[a + 1], p[b + 1], p[c + 1]), Math.max(p[a + 1], p[b + 1], p[c + 1])); } }
    const spot = (x, z, r) => { for (let j = Math.max(0, Math.ceil((z - r + hf) / st)); j <= Math.min(N - 1, (z + r + hf) / st); j++) for (let i = Math.max(0, Math.ceil((x - r + hf) / st)); i <= Math.min(N - 1, (x + r + hf) / st); i++) if ((i * st - hf - x) ** 2 + (j * st - hf - z) ** 2 < r * r) K[i + j * N] = 0; };
    for (const t of k.trees) spot(t.x, t.z, 1); for (const t of k.rocks) spot(t.x, t.z, Math.max(t.sx, t.sz) * 1.1 + 0.4); for (const L_ of [k.barrels, k.props, k.lamps, k.fires, k.flagsV, k.glass]) for (const t of L_) if (t.y === undefined || t.y < w0(this.w, t.x, t.z) + 3.2) spot(t.x, t.z, 1.15);
    for (const S of SECTORS[L.def.id] || []) for (const f of S.slice(1)) spot(f.x, f.z, 1.7);
    // 걸을 수 있는 땅만. 벽 가까이, 바닥판 밑, 난간 옆은 뺀다
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = i + j * N, x = i * st - hf, z = j * st - hf; if (!K[q] || Math.abs(x) > L.def.bx || Math.abs(z) > L.def.bz) continue; let ok = 0; for (const [a, b] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) if (this._node(nav, x + a, z + b, this.w.height(x + a, z + b)) >= 0) ok++; if (ok < 4) K[q] = 0; if (L.splat[q * 4 + 2] > 0.5) K[q] *= 0.4; }
    const R = K.slice(); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const q = i + j * N; if (K[q] && (!K[q - 1] || !K[q + 1] || !K[q - N] || !K[q + N])) R[q] = K[q] * 0.55; } return R;
  }
  _node(nav, x, z, y) { const cx = Math.floor((x - nav.x0) * 2), cz = Math.floor((z - nav.z0) * 2); if (cx < 0 || cz < 0 || cx >= nav.nx || cz >= nav.nz) return -1; const c = cx + cz * nav.nx; for (let k = nav.first[c]; k < nav.first[c + 1]; k++) if (Math.abs(nav.Y[k] - y) < 0.12) return k; return -1; }
  hit(x, y, z, wep) { const P = PIT[wep]; if (!P || G.map.indoor) return null; const h = this.w.height(x, z); if (Math.abs(y - h) > 1.6 || this.w.floorBelow(x, y + 0.5, z, 3) > h + 0.12) return null; return this.dig(x, z, P[0], P[1]); }
  dig(x, z, R, D) {
    const { T, H0, K, nav } = this, H = T.data, N = T.N, st = T.step, hf = T.off, far = R * 1.75, i0 = Math.max(1, Math.ceil((x - far + hf) / st)), i1 = Math.min(N - 2, Math.floor((x + far + hf) / st)), j0 = Math.max(1, Math.ceil((z - far + hf) / st)), j1 = Math.min(N - 2, Math.floor((z + far + hf) / st)); if (i1 <= i0 || j1 <= j0) return null;
    const ph = (this.seed = (this.seed * 16807) % 2147483647) / 3.4e8, wob = (a) => 1 + 0.1 * Math.sin(a * 3 + ph) + 0.06 * Math.sin(a * 5 - ph * 2.1), nodes = [], nx0 = Math.max(0, Math.floor((x - far - nav.x0) * 2) - 2), nx1 = Math.min(nav.nx - 1, Math.floor((x + far - nav.x0) * 2) + 2), nz0 = Math.max(0, Math.floor((z - far - nav.z0) * 2) - 2), nz1 = Math.min(nav.nz - 1, Math.floor((z + far - nav.z0) * 2) + 2);
    for (let cz = nz0; cz <= nz1; cz++) for (let cx = nx0; cx <= nx1; cx++) { const c = cx + cz * nav.nx, px = nav.x0 + (cx + 0.5) * 0.5, pz = nav.z0 + (cz + 0.5) * 0.5, h = this.w.height(px, pz); for (let k = nav.first[c]; k < nav.first[c + 1]; k++) if (Math.abs(nav.Y[k] - h) < 0.06) nodes.push(k, px, pz); }
    const low = this.def.water ? this.def.water.y + 0.12 : -1e9; let any = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = i + j * N, k = K[q]; if (!k) continue; const dx = i * st - hf - x, dz = j * st - hf - z, r = (Math.hypot(dx, dz) / R) * wob(Math.atan2(dz, dx)); if (r > 1.75) continue; const v = r < 1 ? -D * (1 - r * r) ** 1.15 : 0, up = D * 0.3 * Math.exp(-(((r - 1.14) / 0.24) ** 2)), h = Math.max(H0[q] - DEEP, low, Math.min(H0[q] + RIM, H[q] + (v + up) * k)); if (h > low || H[q] > low) { any = Math.max(any, H[q] - h); H[q] = h; } }
    // 너무 가파르면 걸어 나올 수 없으므로 이웃 사이의 차이를 누그러뜨린다
    for (let n = 0; n < 3; n++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = i + j * N; if (!K[q]) continue; const e = H[q] - H0[q]; let m = 1e9; for (const o of [q - 1, q + 1, q - N, q + N]) m = Math.min(m, H0[o] - H[o] + SLOPE); if (-e > m) H[q] = H0[q] - Math.max(0, m); }
    for (let i = 0; i < nodes.length; i += 3) { const k = nodes[i]; if (!this.ny.has(k)) this.ny.set(k, nav.Y[k]); nav.Y[k] = this.w.height(nodes[i + 1], nodes[i + 2]); }
    for (const s of G.soldiers) if (s.alive && Math.abs(s.pos.x - x) < far && Math.abs(s.pos.z - z) < far) { const h = this.w.height(s.pos.x, s.pos.z); if (s.pos.y < h) s.pos.y = h; }
    this._paint(x, z, R * (any > 0.2 ? 1 : 0.7), ph, any > 0.2 ? 1 : 0.55); const c = { x, z, r: R, d: any, i0: i0 - 1, i1: i1 + 1, j0: j0 - 1, j1: j1 + 1 }; this.list.push(c); ev.emit('crater', c); return c;
  }
  // 드러난 흙과 사방으로 튄 자국. 화면에서만 쓴다
  _paint(x, z, R, ph, A) {
    if (G.headless) return; const s = PN / (this.half * 2), far = R * 2.7, M = this.map, u = (x + this.half) * s, v = (z + this.half) * s, r_ = far * s, a0 = Math.max(0, Math.floor(u - r_)), a1 = Math.min(PN - 1, Math.ceil(u + r_)), b0 = Math.max(0, Math.floor(v - r_)), b1 = Math.min(PN - 1, Math.ceil(v + r_));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const dx = (a + 0.5 - u) / s, dz = (b + 0.5 - v) / s, d = Math.hypot(dx, dz) / R, t = Math.atan2(dz, dx), ray = 0.5 + 0.5 * Math.sin(t * 7 + ph * 3 + Math.sin(t * 3 + ph) * 2), out = 1.15 + ray * 1.2, k = (1 - smooth(0.7, out, d)) * A, q = a + b * PN, n = (k * 255) | 0; if (n > M[q]) M[q] = n; }
    const B = this.box; this.box = B ? [Math.min(B[0], a0), Math.max(B[1], a1), Math.min(B[2], b0), Math.max(B[3], b1)] : [a0, a1, b0, b1];
  }
  dirt(x, z) { const s = PN / (this.half * 2), a = ((x + this.half) * s) | 0, b = ((z + this.half) * s) | 0; return a < 0 || b < 0 || a >= PN || b >= PN ? 0 : this.map[a + b * PN] / 255; }
  reset() { if (!this.list.length) return; this.T.data.set(this.H0); for (const [k, y] of this.ny) this.nav.Y[k] = y; this.ny.clear(); this.map.fill(0); this.list.length = 0; this.seed = 1; this.box = [0, PN - 1, 0, PN - 1]; ev.emit('crater', null); }
}
const w0 = (w, x, z) => w.height(x, z);
