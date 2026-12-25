// 충돌 월드에서 자동으로 만드는 다층 보행 그리드 + 프레임 분할 A*.
import { MASK } from '../engine/physics.js';
import { hashStr } from '../core/rng.js';
const CS = 0.5, STEP = 0.55, HEAD = 1.7, RAD = 0.32;
export class Nav {
  constructor(world, bx, bz) {
    this.w = world; this.x0 = -bx; this.z0 = -bz; this.nx = Math.round((bx * 2) / CS); this.nz = Math.round((bz * 2) / CS);
    this.queue = []; this.cur = null; this.stats = { paths: 0, fails: 0, exp: 0 };
    this._build();
  }
  _build() {
    const { nx, nz, w } = this, spans = new Array(nx * nz).fill(null);
    for (const c of w.cols) {
      if (!(c.mask & MASK.MOVE) || c.breakable) continue;
      const pad = RAD, a = Math.max(0, Math.floor((c.x0 - pad - this.x0) / CS)), b = Math.min(nx - 1, Math.floor((c.x1 + pad - this.x0) / CS)), d = Math.max(0, Math.floor((c.z0 - pad - this.z0) / CS)), e = Math.min(nz - 1, Math.floor((c.z1 + pad - this.z0) / CS));
      const m = c.m, flat = !m || m[4] > 0.66;
      for (let z = d; z <= e; z++) for (let x = a; x <= b; x++) {
        const px = this.x0 + (x + 0.5) * CS, pz = this.z0 + (z + 0.5) * CS;
        const s = vspan(c, px, pz, pad); if (!s) continue;
        const inner = flat ? vspan(c, px, pz, 0) : null;
        const i = x + z * nx; (spans[i] || (spans[i] = [])).push([s[0], s[1], inner ? inner[1] : -1e9]);
      }
    }
    // 바닥 후보
    const first = new Int32Array(nx * nz + 1), Y = [], CX = [], fl = [];
    for (let i = 0; i < nx * nz; i++) {
      first[i] = Y.length; const x = i % nx, z = (i / nx) | 0, px = this.x0 + (x + 0.5) * CS, pz = this.z0 + (z + 0.5) * CS, sp = spans[i];
      fl.length = 0; fl.push(w.height(px, pz)); if (sp) for (const s of sp) if (s[2] > -1e8) fl.push(s[2]);
      fl.sort((a, b) => a - b); const ok = [];
      for (const f of fl) {
        if (f < fl[0] - 100) continue; let good = f >= w.height(px, pz) - 0.05;
        if (good && sp) for (const s of sp) if (s[1] > f + STEP && s[0] < f + HEAD) { good = false; break; }
        if (!good) continue;
        if (ok.length && f - ok[ok.length - 1] < 0.6) ok[ok.length - 1] = f; else ok.push(f);
      }
      if (sp && ok.length === 0) { /* 막힌 칸 */ }
      for (const f of ok) { Y.push(f); CX.push(i); }
    }
    first[nx * nz] = Y.length;
    const N = (this.n = Y.length); this.first = first; this.Y = Float32Array.from(Y); this.C = Int32Array.from(CX);
    const nb = (this.nb = new Int32Array(N * 8).fill(-1)); this.extra = new Map();
    const D = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
    const steep = new Uint8Array(N); const nn = { x: 0, y: 1, z: 0 };
    for (let i = 0; i < N; i++) { const px = this.px(i), pz = this.pz(i); if (Math.abs(this.Y[i] - w.height(px, pz)) < 0.05) { w.normal(px, pz, nn); if (nn.y < 0.68) steep[i] = 1; } }
    const find = (x, z, y) => { if (x < 0 || z < 0 || x >= nx || z >= nz) return -1; const c = x + z * nx; let bst = -1, bd = STEP; for (let k = first[c]; k < first[c + 1]; k++) { const dd = Math.abs(this.Y[k] - y); if (dd < bd && !steep[k]) { bd = dd; bst = k; } } return bst; };
    this._find = find;
    for (let i = 0; i < N; i++) {
      if (steep[i]) continue; const c = this.C[i], x = c % nx, z = (c / nx) | 0;
      for (let k = 0; k < 4; k++) nb[i * 8 + k] = find(x + D[k][0], z + D[k][1], this.Y[i]);
    }
    for (let i = 0; i < N; i++) for (let k = 4; k < 8; k++) {
      const a = k - 4, b = (k - 3) % 4, na = nb[i * 8 + a], nb2 = nb[i * 8 + b]; if (na < 0 || nb2 < 0) continue;
      const t = nb[na * 8 + b]; if (t >= 0 && t === nb[nb2 * 8 + a]) nb[i * 8 + k] = t;
    }
    // 벽 근처 비용
    this.cost = new Float32Array(N).fill(1); const edge = new Uint8Array(N);
    for (let i = 0; i < N; i++) for (let k = 0; k < 8; k++) if (nb[i * 8 + k] < 0) { edge[i] = 1; break; }
    for (let i = 0; i < N; i++) { if (edge[i]) this.cost[i] = 1.9; else for (let k = 0; k < 8; k++) if (edge[nb[i * 8 + k]]) { this.cost[i] = 1.25; break; } }
    this.edge = edge;
    // 뛰어내리기 / 넘기 링크
    for (let i = 0; i < N; i++) {
      if (!edge[i] || steep[i]) continue; const c = this.C[i], x = c % nx, z = (c / nx) | 0, y = this.Y[i];
      for (let k = 0; k < 4; k++) {
        if (nb[i * 8 + k] >= 0) continue;
        for (let s = 1; s <= 4; s++) {
          const xx = x + D[k][0] * s, zz = z + D[k][1] * s; if (xx < 0 || zz < 0 || xx >= nx || zz >= nz) break;
          const cc = xx + zz * nx; let hit = -1, vault = false;
          for (let q = first[cc]; q < first[cc + 1]; q++) { if (steep[q]) continue; const dy = this.Y[q] - y; if (dy < -STEP && dy > -4.2) { const sp = spans[cc], h = this.Y[q]; if (!sp || !sp.some((b) => b[1] > h + 0.3 && b[0] < y + 0.4)) hit = q; } // 바닥판을 뚫고 떨어지는 길은 막는다
            else if (Math.abs(dy) <= STEP) { hit = q; vault = true; } }
          // 중간이 1.25m 이하로 막혀 있을 때만 통과 가능
          let top = -1e9, wall = false; for (let j = 1; j <= s; j++) { const sp = spans[x + D[k][0] * j + (z + D[k][1] * j) * nx]; if (sp) for (const q of sp) { if (q[1] > y + 1.2 && q[0] < y + 1.9) wall = true; if (q[1] <= y + 1.2 && q[1] > top) top = q[1]; } }
          if (wall) break;
          if (hit >= 0) { if (vault && top < y + STEP) break; let L = this.extra.get(i); if (!L) this.extra.set(i, (L = [])); L.push({ to: hit, c: (vault ? 3.5 : 2.5) + s * 0.5, jump: vault || top > y + 0.4 }); break; }
        }
      }
    }
    // 연결 성분
    const comp = (this.comp = new Int32Array(N).fill(-1)); let best = 0, bs = 0, id = 0; const st = [];
    for (let i = 0; i < N; i++) { if (comp[i] >= 0 || steep[i]) continue; let sz = 0; st.push(i); comp[i] = id; while (st.length) { const q = st.pop(); sz++; for (let k = 0; k < 8; k++) { const t = nb[q * 8 + k]; if (t >= 0 && comp[t] < 0) { comp[t] = id; st.push(t); } } } if (sz > bs) { bs = sz; best = id; } id++; }
    this.main = best; this.mainSize = bs; this.mainNodes = new Int32Array(bs); let j = 0; for (let i = 0; i < N; i++) if (comp[i] === best) this.mainNodes[j++] = i;
    this.gs = new Float32Array(N); this.fs = new Float32Array(N); this.par = new Int32Array(N); this.mark = new Int32Array(N); this.closed = new Uint8Array(N); this.mk = 0; this.heap = new Int32Array(N * 2 + 8); this.hn = 0;
  }
  px(i) { return this.x0 + ((this.C[i] % this.nx) + 0.5) * CS; }
  pz(i) { return this.z0 + (((this.C[i] / this.nx) | 0) + 0.5) * CS; }
  pos(i) { return { x: this.px(i), y: this.Y[i], z: this.pz(i) }; }
  nearest(x, y, z, mainOnly = true, maxR = 12) {
    const cx = Math.floor((x - this.x0) / CS), cz = Math.floor((z - this.z0) / CS); let best = -1, bd = 1e9;
    for (let r = 0; r <= maxR; r++) {
      if (best >= 0 && (r - 1) * CS > Math.sqrt(bd)) break;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const X = cx + dx, Z = cz + dz; if (X < 0 || Z < 0 || X >= this.nx || Z >= this.nz) continue;
        const c = X + Z * this.nx; for (let k = this.first[c]; k < this.first[c + 1]; k++) { if (this.comp[k] < 0 || (mainOnly && this.comp[k] !== this.main)) continue; const dy = this.Y[k] - y, d = (dx * dx + dz * dz) * CS * CS + dy * dy * 4; if (d < bd) { bd = d; best = k; } }
      }
    }
    return best;
  }
  random(rng) { return this.mainNodes[Math.floor(rng.next() * this.mainNodes.length)]; }
  randomNear(rng, x, y, z, rad, tries = 14) {
    for (let i = 0; i < tries; i++) { const a = rng.next() * 6.283, r = Math.sqrt(rng.next()) * rad, k = this.nearest(x + Math.cos(a) * r, y, z + Math.sin(a) * r, true, 3); if (k >= 0) return k; }
    return this.nearest(x, y, z);
  }
  // 직선 보행 가능 여부
  walk(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dz = bz - az, l = Math.sqrt(dx * dx + dz * dz), n = Math.ceil(l / 0.3); let y = ay;
    for (let i = 0; i <= n; i++) { const t = n ? i / n : 1, X = Math.floor((ax + dx * t - this.x0) / CS), Z = Math.floor((az + dz * t - this.z0) / CS), k = this._find(X, Z, y); if (k < 0) return false; if (this.edge[k] && i > 1 && i < n - 1 && this.cost[k] > 1.5 && l > 2) { /* 벽에 붙는 지름길 허용 */ } y = this.Y[k]; }
    return Math.abs(y - by) < 0.7;
  }
  request(from, to, seed, cb) { const r = { from, to, seed: seed | 0, cb, dead: false }; this.queue.push(r); return r; }
  // 프레임마다 최대 budget 개 노드만 확장
  update(budget = 2600) {
    while (budget > 0) {
      if (!this.cur) {
        const r = this.queue.shift(); if (!r) return; if (r.dead) continue;
        const a = this.nearest(r.from.x, r.from.y, r.from.z), b = this.nearest(r.to.x, r.to.y, r.to.z);
        if (a < 0 || b < 0) { this.stats.fails++; r.cb(null); continue; }
        this.cur = { r, a, b, tx: this.px(b), ty: this.Y[b], tz: this.pz(b), cnt: 0 }; this.mk++; this.hn = 0; this.gs[a] = 0; this.par[a] = -1; this.mark[a] = this.mk; this.closed[a] = 0; this.fs[a] = 0; this._push(a);
      }
      const c = this.cur; let done = false;
      while (budget-- > 0) {
        if (this.hn === 0) { this.stats.fails++; this.cur = null; c.r.cb(null); done = true; break; }
        const i = this._pop(); if (this.closed[i]) continue; this.closed[i] = 1; c.cnt++;
        if (i === c.b) { this.stats.paths++; this.stats.exp += c.cnt; this.cur = null; c.r.cb(c.r.dead ? null : this._trace(c)); done = true; break; }
        const g = this.gs[i], sd = c.r.seed;
        for (let k = 0; k < 8; k++) { const t = this.nb[i * 8 + k]; if (t >= 0) this._relax(i, t, g + (k < 4 ? 0.5 : 0.7071) * this.cost[t] * this._var(t, sd), c); }
        const ex = this.extra.get(i); if (ex) for (const e of ex) this._relax(i, e.to, g + e.c, c);
      }
      if (!done) return;
    }
  }
  // 봇마다 다른 길을 고르게 하는 8m 단위 비용 변화
  _var(t, seed) { const c = this.C[t], x = ((c % this.nx) / 16) | 0, z = ((c / this.nx) / 16) | 0; let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return 1 + (((h ^ (h >>> 16)) >>> 0) % 1000) / 1100; }
  _relax(i, t, g, c) {
    if (this.mark[t] === this.mk) { if (this.closed[t] || g >= this.gs[t]) return; } else { this.mark[t] = this.mk; this.closed[t] = 0; }
    this.gs[t] = g; this.par[t] = i; const dx = this.px(t) - c.tx, dz = this.pz(t) - c.tz, dy = this.Y[t] - c.ty; this.fs[t] = g + Math.sqrt(dx * dx + dz * dz + dy * dy) * 1.25; if (this.hn < this.heap.length - 2) this._push(t);
  }
  _push(v) { const h = this.heap, f = this.fs; let i = this.hn++; const fv = f[v]; while (i > 0) { const p = (i - 1) >> 1; if (f[h[p]] <= fv) break; h[i] = h[p]; i = p; } h[i] = v; }
  _pop() { const h = this.heap, f = this.fs, r = h[0], v = h[--this.hn], n = this.hn, fv = f[v]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && f[h[c + 1]] < f[h[c]]) c++; if (f[h[c]] >= fv) break; h[i] = h[c]; i = c; } h[i] = v; return r; }
  _trace(c) {
    const raw = []; let i = c.b, guard = 0; while (i >= 0 && guard++ < 5000) { raw.push(i); i = this.par[i]; } raw.reverse();
    // 특수 링크 표시 후 줄 당기기
    const pts = raw.map((k, j) => { const p = this.pos(k); const ex = j > 0 && this.extra.get(raw[j - 1]); const e = ex && ex.find((q) => q.to === k); p.link = e ? (e.jump ? 2 : 1) : 0; return p; });
    const out = [pts[0]]; let a = 0;
    while (a < pts.length - 1) { let b = a + 1; if (!pts[b].link) { let hi = Math.min(pts.length - 1, a + 40); for (let q = a + 1; q <= hi; q++) if (pts[q].link) { hi = q - 1; break; } for (let q = hi; q > a + 1; q -= q - a > 12 ? 3 : 1) if (this.walk(pts[a].x, pts[a].y, pts[a].z, pts[q].x, pts[q].y, pts[q].z)) { b = q; break; } } out.push(pts[b]); a = b; }
    return out;
  }
}
function vspan(c, x, z, pad) {
  // 수직선과 (가로로 pad 만큼 부푼) 박스의 교차 구간
  const m = c.m, hx = c.hx + pad, hy = c.hy, hz = c.hz + pad, ox = x - c.cx, oz = z - c.cz;
  if (!m) return Math.abs(ox) <= hx && Math.abs(oz) <= hz ? [c.cy - hy, c.cy + hy] : null;
  const lx = ox * m[0] + oz * m[2], ly = ox * m[3] + oz * m[5], lz = ox * m[6] + oz * m[8], dx = m[1], dy = m[4], dz = m[7]; let a = -1e9, b = 1e9;
  for (const [o, d, h] of [[lx, dx, hx], [ly, dy, hy], [lz, dz, hz]]) { if (Math.abs(d) < 1e-7) { if (Math.abs(o) > h) return null; continue; } let p = (-h - o) / d, q = (h - o) / d; if (p > q) { const t = p; p = q; q = t; } if (p > a) a = p; if (q < b) b = q; }
  return a <= b ? [c.cy + a, c.cy + b] : null;
}
export { hashStr };
