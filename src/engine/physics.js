// 정적 충돌 월드: 회전 가능한 박스(OBB) + 높이맵 지형. 균일 그리드로 가속.
import { clamp } from '../core/math.js';
export const MASK = { MOVE: 1, BULLET: 2, SIGHT: 4, ALL: 7 };
// pen: 1m 통과에 드는 관통력, step: 발소리, fx: 피격 이펙트
export const MATS = {
  snow: { pen: 6, step: 'snow', fx: 'snow' }, ice: { pen: 9, step: 'ice', fx: 'ice' }, wood: { pen: 2.2, step: 'wood', fx: 'wood' },
  metal: { pen: 14, step: 'metal', fx: 'metal' }, thinmetal: { pen: 6, step: 'metal', fx: 'metal' }, concrete: { pen: 11, step: 'concrete', fx: 'concrete' },
  brick: { pen: 9, step: 'concrete', fx: 'brick' }, rock: { pen: 20, step: 'concrete', fx: 'concrete' }, glass: { pen: 0.5, step: 'concrete', fx: 'glass' },
  fabric: { pen: 1, step: 'snow', fx: 'snow' }, foliage: { pen: 0.1, step: 'snow', fx: 'snow' }, sand: { pen: 12, step: 'snow', fx: 'dirt' },
};
export class RayHit { constructor() { this.t = 0; this.exit = 0; this.nx = 0; this.ny = 1; this.nz = 0; this.col = null; this.terrain = false; this.hit = false; } }
let _en = 0, _ex = 0, _ax = 0, _sg = 1;

export class World {
  constructor(half = 140, cell = 4) {
    this.half = half; this.cell = cell; this.n = Math.ceil((half * 2) / cell);
    this.cells = new Array(this.n * this.n).fill(null);
    this.cols = []; this.stamp = 0; this.maxY = -1e9; this.terrain = null; this.surf = null;
    this.cand = []; this.contact = { ground: false, gmat: null, gcol: null, wall: false, wnx: 0, wnz: 0, wcol: null, ceil: false, gny: 1 };
  }
  setTerrain(N, step, data, maxY) { this.terrain = { N, step, data, off: ((N - 1) * step) / 2, maxY }; }
  height(x, z) {
    const T = this.terrain; if (!T) return 0;
    let fx = (x + T.off) / T.step, fz = (z + T.off) / T.step;
    fx = clamp(fx, 0, T.N - 1.001); fz = clamp(fz, 0, T.N - 1.001);
    const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, i = ix + iz * T.N, d = T.data;
    // 렌더 메시와 같은 삼각형 분할
    if (u + v < 1) return d[i] + (d[i + 1] - d[i]) * u + (d[i + T.N] - d[i]) * v;
    return d[i + T.N + 1] + (d[i + T.N] - d[i + T.N + 1]) * (1 - u) + (d[i + 1] - d[i + T.N + 1]) * (1 - v);
  }
  normal(x, z, out) {
    const e = 0.5, hx = this.height(x - e, z) - this.height(x + e, z), hz = this.height(x, z - e) - this.height(x, z + e);
    const l = Math.sqrt(hx * hx + 4 * e * e + hz * hz); out.x = hx / l; out.y = (2 * e) / l; out.z = hz / l; return out;
  }
  // m: 3x3 회전행렬(열=로컬축) 또는 null
  add(cx, cy, cz, hx, hy, hz, m, mat, mask = MASK.ALL, extra) {
    const c = { cx, cy, cz, hx, hy, hz, m, mat: MATS[mat] || MATS.concrete, matName: mat, mask, stamp: 0, dead: false, id: this.cols.length };
    let ex = hx, ey = hy, ez = hz;
    if (m) {
      ex = Math.abs(m[0]) * hx + Math.abs(m[3]) * hy + Math.abs(m[6]) * hz;
      ey = Math.abs(m[1]) * hx + Math.abs(m[4]) * hy + Math.abs(m[7]) * hz;
      ez = Math.abs(m[2]) * hx + Math.abs(m[5]) * hy + Math.abs(m[8]) * hz;
    }
    c.x0 = cx - ex; c.x1 = cx + ex; c.y0 = cy - ey; c.y1 = cy + ey; c.z0 = cz - ez; c.z1 = cz + ez;
    c.upright = !m || Math.abs(m[4]) > 0.9999;
    if (extra) Object.assign(c, extra);
    this.cols.push(c); this._insert(c); if (c.y1 > this.maxY) this.maxY = c.y1;
    return c;
  }
  _insert(c) {
    const a = this._ci(c.x0), b = this._ci(c.x1), d = this._ci(c.z0), e = this._ci(c.z1);
    for (let z = d; z <= e; z++) for (let x = a; x <= b; x++) { const i = x + z * this.n; (this.cells[i] || (this.cells[i] = [])).push(c); }
  }
  _ci(v) { return clamp(Math.floor((v + this.half) / this.cell), 0, this.n - 1); }
  kill(c) { c.dead = true; }
  // 광선-박스. 시작점이 내부면 무시한다.
  _ray(c, ox, oy, oz, dx, dy, dz) {
    let lx = ox - c.cx, ly = oy - c.cy, lz = oz - c.cz; const m = c.m;
    if (m) {
      const x = lx * m[0] + ly * m[1] + lz * m[2], y = lx * m[3] + ly * m[4] + lz * m[5], z = lx * m[6] + ly * m[7] + lz * m[8]; lx = x; ly = y; lz = z;
      const a = dx * m[0] + dy * m[1] + dz * m[2], b = dx * m[3] + dy * m[4] + dz * m[5], e = dx * m[6] + dy * m[7] + dz * m[8]; dx = a; dy = b; dz = e;
    }
    let tn = -1e9, tf = 1e9;
    if (dx > 1e-9 || dx < -1e-9) { const i = 1 / dx; let a = (-c.hx - lx) * i, b = (c.hx - lx) * i, s = -1; if (a > b) { const t = a; a = b; b = t; s = 1; } if (a > tn) { tn = a; _ax = 0; _sg = s; } if (b < tf) tf = b; } else if (lx < -c.hx || lx > c.hx) return false;
    if (dy > 1e-9 || dy < -1e-9) { const i = 1 / dy; let a = (-c.hy - ly) * i, b = (c.hy - ly) * i, s = -1; if (a > b) { const t = a; a = b; b = t; s = 1; } if (a > tn) { tn = a; _ax = 1; _sg = s; } if (b < tf) tf = b; } else if (ly < -c.hy || ly > c.hy) return false;
    if (dz > 1e-9 || dz < -1e-9) { const i = 1 / dz; let a = (-c.hz - lz) * i, b = (c.hz - lz) * i, s = -1; if (a > b) { const t = a; a = b; b = t; s = 1; } if (a > tn) { tn = a; _ax = 2; _sg = s; } if (b < tf) tf = b; } else if (lz < -c.hz || lz > c.hz) return false;
    if (tn > tf || tf < 0) return false;
    _en = tn; _ex = tf; return true;
  }
  raycast(ox, oy, oz, dx, dy, dz, max, mask, R) {
    R.hit = false; R.t = max; R.col = null; R.terrain = false;
    const st = ++this.stamp, cs = this.cell, H = this.half, n = this.n;
    let cx = Math.floor((ox + H) / cs), cz = Math.floor((oz + H) / cs);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? cs / Math.abs(dx) : 1e9, tdz = dz !== 0 ? cs / Math.abs(dz) : 1e9;
    let tx = dx !== 0 ? ((cx + (dx > 0 ? 1 : 0)) * cs - H - ox) / dx : 1e9, tz = dz !== 0 ? ((cz + (dz > 0 ? 1 : 0)) * cs - H - oz) / dz : 1e9;
    let t = 0;
    while (t <= R.t) {
      if (cx >= 0 && cz >= 0 && cx < n && cz < n) {
        const L = this.cells[cx + cz * n];
        if (L) for (let i = 0; i < L.length; i++) {
          const c = L[i]; if (c.stamp === st || c.dead || !(c.mask & mask)) continue; c.stamp = st;
          if (this._ray(c, ox, oy, oz, dx, dy, dz) && _en >= 0 && _en < R.t) {
            R.t = _en; R.exit = _ex; R.col = c; R.hit = true;
            const m = c.m; if (m) { const k = _ax * 3; R.nx = m[k] * _sg; R.ny = m[k + 1] * _sg; R.nz = m[k + 2] * _sg; } else { R.nx = _ax === 0 ? _sg : 0; R.ny = _ax === 1 ? _sg : 0; R.nz = _ax === 2 ? _sg : 0; }
          }
        }
      } else if ((cx < 0 && sx < 0) || (cx >= n && sx > 0) || (cz < 0 && sz < 0) || (cz >= n && sz > 0)) break;
      if (tx < tz) { cx += sx; t = tx; tx += tdx; } else { cz += sz; t = tz; tz += tdz; }
    }
    // 지형
    const T = this.terrain;
    if (T) {
      const ye = oy + dy * R.t;
      if (oy < T.maxY || ye < T.maxY) {
        const hl = Math.sqrt(dx * dx + dz * dz), stp = hl > 0.02 ? Math.min(1 / hl, 4) : 4; let a = 0, pa = oy - this.height(ox, oz);
        if (pa >= 0) while (a < R.t) {
          let b = a + stp; if (b > R.t) b = R.t;
          const pb = oy + dy * b - this.height(ox + dx * b, oz + dz * b);
          if (pb < 0) {
            let lo = a, hi = b; for (let k = 0; k < 10; k++) { const m = (lo + hi) / 2; if (oy + dy * m - this.height(ox + dx * m, oz + dz * m) < 0) hi = m; else lo = m; }
            R.t = hi; R.exit = 1e9; R.hit = true; R.terrain = true; R.col = null; const nn = this.normal(ox + dx * hi, oz + dz * hi, _n); R.nx = nn.x; R.ny = nn.y; R.nz = nn.z; break;
          }
          if (b >= R.t) break; a = b;
        }
      }
    }
    return R.hit;
  }
  blocked(ax, ay, az, bx, by, bz, mask) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l < 1e-4) return false;
    return this.raycast(ax, ay, az, dx / l, dy / l, dz / l, l - 0.02, mask, _r);
  }
  gather(x, z, r, y0, y1, mask) {
    const L = this.cand; L.length = 0; const st = ++this.stamp;
    const a = this._ci(x - r), b = this._ci(x + r), d = this._ci(z - r), e = this._ci(z + r);
    for (let iz = d; iz <= e; iz++) for (let ix = a; ix <= b; ix++) { const C = this.cells[ix + iz * this.n]; if (C) for (let i = 0; i < C.length; i++) { const c = C[i]; if (c.stamp === st || c.dead || !(c.mask & mask)) continue; c.stamp = st; if (c.x1 < x - r || c.x0 > x + r || c.z1 < z - r || c.z0 > z + r || c.y1 < y0 || c.y0 > y1) continue; L.push(c); } }
    return L;
  }
  // 구와 박스의 침투. 결과는 _p에 (nx,ny,nz,pen)
  _sph(c, x, y, z, r) {
    let lx = x - c.cx, ly = y - c.cy, lz = z - c.cz; const m = c.m;
    if (m) { const a = lx * m[0] + ly * m[1] + lz * m[2], b = lx * m[3] + ly * m[4] + lz * m[5], d = lx * m[6] + ly * m[7] + lz * m[8]; lx = a; ly = b; lz = d; }
    const qx = clamp(lx, -c.hx, c.hx), qy = clamp(ly, -c.hy, c.hy), qz = clamp(lz, -c.hz, c.hz);
    let dx = lx - qx, dy = ly - qy, dz = lz - qz; const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= r * r) return false;
    let pen;
    if (d2 > 1e-10) { const d = Math.sqrt(d2); dx /= d; dy /= d; dz /= d; pen = r - d; }
    else {
      const ax = c.hx - Math.abs(lx), ay = c.hy - Math.abs(ly), az = c.hz - Math.abs(lz); dx = dy = dz = 0;
      if (ay <= ax && ay <= az) { dy = ly > 0 ? 1 : -1; pen = ay + r; } else if (ax <= az) { dx = lx > 0 ? 1 : -1; pen = ax + r; } else { dz = lz > 0 ? 1 : -1; pen = az + r; }
    }
    if (m) { _p.x = m[0] * dx + m[3] * dy + m[6] * dz; _p.y = m[1] * dx + m[4] * dy + m[7] * dz; _p.z = m[2] * dx + m[5] * dy + m[8] * dz; } else { _p.x = dx; _p.y = dy; _p.z = dz; }
    _p.pen = pen; return true;
  }
  overlap(x, y, z, h, r) {
    const L = this.gather(x, z, r, y, y + h, MASK.MOVE); const n = Math.max(2, Math.ceil((h - 2 * r) / (r * 1.1)) + 1);
    for (let k = 0; k < n; k++) { const sy = y + r + ((h - 2 * r) * k) / (n - 1); for (let i = 0; i < L.length; i++) if (this._sph(L[i], x, sy, z, r)) return true; }
    return false;
  }
  // 캡슐(발 위치 p, 키 h, 반지름 r)을 밀어낸다. v 가 있으면 충돌면 방향 속도를 제거.
  resolve(p, h, r, v) {
    const C = this.contact; C.ground = false; C.wall = false; C.ceil = false; C.gmat = null; C.gcol = null; C.wcol = null; C.gny = 0;
    const L = this.gather(p.x, p.z, r + 0.15, p.y - 0.1, p.y + h + 0.1, MASK.MOVE);
    const n = Math.max(2, Math.ceil((h - 2 * r) / (r * 1.1)) + 1);
    for (let it = 0; it < 4; it++) {
      let any = false;
      for (let i = 0; i < L.length; i++) {
        const c = L[i];
        for (let k = 0; k < n; k++) {
          const sy = p.y + r + ((h - 2 * r) * k) / (n - 1);
          if (!this._sph(c, p.x, sy, p.z, r)) continue;
          any = true; let { x: nx, y: ny, z: nz } = _p; const pen = _p.pen;
          if (ny > 0.62) { // 바닥: 수직으로만 밀어 미끄러짐 방지
            p.y += pen / ny; if (ny > C.gny) { C.gny = ny; C.ground = true; C.gmat = c.mat; C.gcol = c; }
            if (v && v.y < 0) v.y = 0;
          } else {
            p.x += nx * pen; p.y += ny * pen; p.z += nz * pen;
            if (ny < -0.6) { C.ceil = true; if (v && v.y > 0) v.y = 0; } else { C.wall = true; C.wnx = nx; C.wnz = nz; C.wcol = c; }
            if (v) { const d = v.x * nx + v.y * ny + v.z * nz; if (d < 0) { v.x -= nx * d; v.z -= nz * d; if (ny > -0.6) v.y -= ny * d; } }
          }
        }
      }
      if (!any) break;
    }
    const g = this.height(p.x, p.z);
    if (p.y <= g + 0.01) {
      p.y = g; this.normal(p.x, p.z, _n);
      if (_n.y > 0.6) { C.ground = true; C.gmat = this.surfMat(p.x, p.z); C.gcol = null; C.gny = _n.y; if (v && v.y < 0) v.y = 0; }
      else if (v) { v.x += _n.x * 0.8; v.z += _n.z * 0.8; if (v.y < -4) v.y = -4; }
    }
    return C;
  }
  surfMat(x, z) { return this.surf ? MATS[this.surf(x, z)] || MATS.snow : MATS.snow; }
  // 발 밑 바닥 높이(최대 d 아래까지)
  floorBelow(x, y, z, d) { const g = this.height(x, z); if (this.raycast(x, y, z, 0, -1, 0, d, MASK.MOVE, _r)) return y - _r.t; return g >= y - d ? g : -1e9; }
}
const _n = { x: 0, y: 1, z: 0 }, _p = { x: 0, y: 0, z: 0, pen: 0 }, _r = new RayHit();
export function rotM(yaw, rx = 0, rz = 0) {
  // R = Ry * Rx * Rz, 열 우선
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
  return [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx];
}
export function mulM(a, b) { const r = new Array(9); for (let c = 0; c < 3; c++) for (let i = 0; i < 3; i++) r[c * 3 + i] = a[i] * b[c * 3] + a[3 + i] * b[c * 3 + 1] + a[6 + i] * b[c * 3 + 2]; return r; }
