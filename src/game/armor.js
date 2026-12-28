// 대대와 함께 오는 지원 병기 둘: 떼로 몰려오는 육상함 "북극곰"과 하늘을 지나가는 폭격기 편대 "잿빛 까마귀"
// 화면 없이도 도는 계산만 둔다. 모형과 소리는 armorview.js
import { G, ev } from '../core/g.js';
import { hypot2, clamp, wrapPi } from '../core/math.js';
import { MASK, RayHit } from '../engine/physics.js';
export const TANK = { hw: 1.65, hl: 3.25, h: 2.1, v: 3.0, r: 2.0, ty: 2.62, muz: 4.3 }; // 반폭, 반길이, 차체 높이, 속도, 필요한 길 반폭, 포탑 높이, 포구 거리
export const WING = { alt: 52, v: 46, n: 3, gap: 13 }; // 폭격기 고도, 속도, 대수, 다시 올 때까지(초)
export const POWER = { easy: 0.8, normal: 1, hard: 1.1, elite: 1.25 };
const rh = new RayHit(), MG = { id: 'tankmg', s: { vel: 620, pellets: 1, pen: 0.12, d0: 17, d1: 11, r0: 22, r1: 55, head: 1.5, limb: 0.8, type: 'lmg', snd: { g: 0.6 } } };
// ── 육상함이 다닐 수 있는 길 ── 1 m 칸마다 바닥 높이를 재고, 폭이 넉넉한 곳만 남긴다. 좁은 참호는 건너뛴다
const ROAD = new WeakMap();
export function road() {
  const W = G.world; if (ROAD.has(W)) return ROAD.get(W); const bx = G.map.bx, bz = G.map.bz, nx = Math.floor(bx * 2), nz = Math.floor(bz * 2), H = new Float32Array(nx * nz).fill(NaN), ok = new Uint8Array(nx * nz), X = (i) => (i % nx) + 0.5 - bx, Z = (i) => ((i / nx) | 0) + 0.5 - bz, id = (x, z) => clamp(Math.floor(x + bx), 0, nx - 1) + clamp(Math.floor(z + bz), 0, nz - 1) * nx, q = []; const R = { nx, nz, H, ok, X, Z, id };
  for (const t of [0, 1]) for (const p of G.map.spawns[t]) { const k = G.nav.nearest(p.x, p.y || 0, p.z); if (k < 0) continue; const i = id(G.nav.px(k), G.nav.pz(k)); if (H[i] !== H[i]) { H[i] = G.nav.Y[k]; q.push(i); } }
  const at = (i, h) => { const y = W.floorBelow(X(i), h + 1.0, Z(i), 4.5); return y > -1e8 ? y : W.height(X(i), Z(i)); }; for (let n = 0; n < q.length; n++) { const i = q[n], x = i % nx, z = (i / nx) | 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let s = 1; s <= 5; s++) { const a = x + dx * s, b = z + dz * s; if (a < 0 || b < 0 || a >= nx || b >= nz) break; const j = a + b * nx; if (H[j] === H[j]) break; const h = at(j, H[i]), d = h - H[i]; if (Math.abs(d) <= 0.42 * s && Math.abs(d) < 0.9) { for (let k = 1; k <= s; k++) { const e = x + dx * k + (z + dz * k) * nx; if (H[e] !== H[e]) { H[e] = H[i] + (d * k) / s; q.push(e); } } break; } if (d > 0 || d < -2.4) break; } }
  const gap = (c, x, z) => { let lx = x - c.cx, lz = z - c.cz; const m = c.m; if (m && c.upright) { const a = lx * m[0] + lz * m[2], b = lx * m[6] + lz * m[8]; return Math.hypot(a - clamp(a, -c.hx, c.hx), b - clamp(b, -c.hz, c.hz)); } return Math.hypot(x - clamp(x, c.x0, c.x1), z - clamp(z, c.z0, c.z1)); };
  for (let i = 0; i < nx * nz; i++) { const h = H[i]; if (h !== h) continue; const x = X(i), z = Z(i); if (Math.abs(x) > bx - 3 || Math.abs(z) > bz - 3) continue; let good = true; for (const c of W.gather(x, z, TANK.r, h + 0.85, h + 3.1, MASK.MOVE)) if (!c.breakable && gap(c, x, z) < TANK.r) { good = false; break; } if (good) for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const g = H[id(x + dx, z + dz)]; if (g !== g || Math.abs(g - h) > 1.1) { good = false; break; } } ok[i] = good ? 1 : 0; }
  // 서로 이어진 칸끼리 번호를 매긴다. 외딴 빈터를 목표로 잡으면 길을 찾지 못한다
  const C = new Int32Array(nx * nz), n = [0]; for (let s = 0; s < C.length; s++) { if (!ok[s] || C[s]) continue; const c = n.length, L = [s]; C[s] = c; for (let k = 0; k < L.length; k++) { const i = L[k], x = i % nx, z = (i / nx) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = x + a, v = z + b, j = u + v * nx; if (u < 0 || v < 0 || u >= nx || v >= nz || !ok[j] || C[j] || Math.abs(H[j] - H[i]) > 0.9) continue; C[j] = c; L.push(j); } } n.push(L.length); } R.C = C; R.L = n.map((v, i) => [i, v]).filter((v) => v[1] > 250).sort((a, b) => b[1] - a[1]).slice(0, 5).map((v) => v[0]);
  ROAD.set(W, R); return R;
}
// 한 칸에서 모든 칸까지의 길이. 돌아올 때는 from 을 거꾸로 따라간다
function spread(R, s, no) { // no(i) 가 참인 칸(부서진 육상함, 열차)은 돌아간다
  const { nx, nz, ok, H } = R, D = new Float32Array(nx * nz).fill(1e9), from = new Int32Array(nx * nz).fill(-1), B = [[]]; if (!ok[s]) return null; D[s] = 0; B[0].push(s); const N = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]]; // 열 배 한 정수 거리로 나눈 통(bucket)
  for (let d = 0; d < B.length; d++) { const L = B[d]; if (!L) continue; for (const i of L) { if (Math.round(D[i] * 10) < d) continue; const x = i % nx, z = (i / nx) | 0; for (const [a, b, w] of N) { const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue; const j = X + Z * nx; if (!ok[j] || Math.abs(H[j] - H[i]) > 0.9 || (no && no(j))) continue; const e = d + w; if (e / 10 < D[j] - 1e-3) { D[j] = e / 10; from[j] = i; (B[e] || (B[e] = [])).push(j); } } } B[d] = null; }
  return { D, from };
}
// ── 육상함 ──
export class Tank {
  // 목표에서 거꾸로 길을 재서 40~70 m 떨어진 자리에 세운다. 길이 없으면 null
  static make(M) {
    if (!M.sky) return null; const R = road(), f0 = Math.min(...M.cur.o.map((f) => M.ax(f))), T = new Tank(M, R), back = M.prev ? M.prev.o : M.jump || M.base(M.atk), bz = back.reduce((a, q) => a + q.z, 0) / back.length; let best = -1, bs = 1e9, g = null; for (const c of R.L) for (const f of M.cur.o) { const G0 = T.post(f, null, c), S = G0 && spread(R, G0.i); if (S) for (let i = 0; i < S.D.length; i++) { const d = S.D[i]; if (d < 34 || d > 150) continue; /* 참호를 돌아가야 하면 먼 길도 받아들인다 */ const p = { x: R.X(i), z: R.Z(i) }, a = f0 - M.ax(p); if (a < 22 || M.tanks.some((q) => hypot2(q.x - p.x, q.z - p.z) < 10.5)) continue; const v = Math.abs(d - 54) + Math.abs(a - 44) * 0.5 + Math.abs(p.z - bz) * 0.25 + G0.v * 0.6; if (v < bs) { bs = v; best = i; g = G0; } } }
    if (best < 0) return null; T.x = R.X(best); T.z = R.Z(best); T.y = R.H[best]; T.go(g); const n = T.path[Math.min(T.path.length - 1, 5)]; T.yaw = T.ty = Math.atan2(-(n.x - T.x), -(n.z - T.z)); return T;
  }
  constructor(M, R) { const hp = Math.round(4200 * (POWER[M.m.o.difficulty] || 1)); Object.assign(this, { id: ++M.m.uid, jam: 0, dest: null, M, R, x: 0, y: 0, z: 0, yaw: 0, ty: 0, gp: 0, pitch: 0, roll: 0, v: 0, run: 0, path: [], pi: 0, hp, maxHp: hp, hit: 0, weak: 0, down: 0, cool: 5, mg: 0, mgT: 3, see: 0, tgt: null, lock: 0, rec: 0, wait: 0, at: null, r: M.m.rng.fork('tank' + M.m.uid) }); }
  // 목표를 쏠 수 있는 자리: 깃발에서 9~18 m, 앞이 트인 칸
  post(f, me, c) {
    const R = this.R, W = G.world; if (me) { const k = this.near(me.x, me.z); if (k >= 0) c = R.C[k]; } let best = null, bs = 1e9; for (let i = 0; i < R.ok.length; i++) { if (!R.ok[i] || (c && R.C[i] !== c)) continue; const x = R.X(i), z = R.Z(i), d = hypot2(x - f.x, z - f.z); if (d < 7 || d > 27) continue; const a = this.M.ax({ x }) - this.M.ax(f); let v = Math.abs(d - 12) * 1.2 + Math.max(0, a + 3) * 1.1 + Math.abs(R.H[i] - f.y) * 1.5 + (me ? hypot2(x - me.x, z - me.z) * 0.05 : 0) + ((i * 7919) % 97) * 0.03 + (this.M.tanks.some((q) => q !== this && (q.down ? hypot2(q.x - x, q.z - z) < 6 : q.dest && hypot2(q.dest.x - x, q.dest.z - z) < 9.5)) ? 24 : 0); if (v >= bs) continue; if (W.blocked(x, R.H[i] + TANK.ty, z, f.x, f.y + 1.3, f.z, MASK.SIGHT)) v += 9; if (v < bs) { bs = v; best = { x, z, i, f, v }; } } return best;
  }
  go(g) {
    const R = this.R, s = this.near(this.x, this.z); let S = s < 0 ? null : spread(R, g.i, this.avoid()); if (S && S.D[s] > 1e8) S = spread(R, g.i); if (!S || S.D[s] > 1e8) return false; this.dest = g; const P = []; for (let i = s; i >= 0; i = S.from[i]) P.push({ x: R.X(i), z: R.Z(i) }); const Q = P.map((p, i) => { if (!i || i === P.length - 1) return p; let x = 0, z = 0, n = 0; for (let k = -2; k <= 2; k++) { const q = P[clamp(i + k, 0, P.length - 1)]; x += q.x; z += q.z; n++; } return { x: x / n, z: z / n }; }); this.path = Q; this.pi = 0; this.at = g.f; return true;
  }
  // 길을 막고 있는 것들: 부서졌거나 멈춘 육상함, 철길 위의 열차
  avoid() { const L = this.M.tanks.filter((q) => q !== this && (q.down || q.v < 0.2)), T = this.M.train, R = this.R; if (!L.length && !T) return null; return (i) => { const x = R.X(i), z = R.Z(i); return L.some((q) => hypot2(q.x - x, q.z - z) < 4.9) || (!!T && T.over(x, z, 2.6)); }; }
  near(x, z) { const R = this.R; let b = -1, bd = 1e9; for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) { const i = R.id(x + dx, z + dz); if (!R.ok[i]) continue; const d = hypot2(R.X(i) - x, R.Z(i) - z); if (d < bd) { bd = d; b = i; } } return b; }
  floor(x, z) { const R = this.R, i = R.id(x, z), h = R.H[i]; return h === h ? h : this.y; }
  loc(x, z) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw), dx = x - this.x, dz = z - this.z; return [dx * c - dz * n, dx * n + dz * c]; }
  at3(x, y, z, yaw = this.yaw) { const c = Math.cos(yaw), n = Math.sin(yaw); return { x: this.x + x * c + z * n, y: this.y + y, z: this.z - x * n + z * c }; }
  get muzzle() { const p = this.at3(0, TANK.ty + Math.sin(this.gp) * TANK.muz, -TANK.muz * Math.cos(this.gp), this.ty); return p; }
  step(dt) {
    const M = this.M, r = this.r; if (this.down) { this.down += dt; this.v = 0; this.shove(dt); if (this.down > 55) M.tanks = M.tanks.filter((q) => q !== this); return; }
    // 운전: 앞쪽 길을 보고 방향을 튼 다음 나아간다. 준비 중에는 목표에서 30 m 떨어져 기다린다
    const P = this.path, near = (d) => { let b = null, bd = d; for (const s of G.soldiers) if (s.alive && s.team === M.atk) { const q = hypot2(s.pos.x - this.x, s.pos.z - this.z); if (q < bd) { bd = q; b = s; } } return b; }; let want = 0, dy = 0; while (this.pi < P.length - 1 && hypot2(P[this.pi].x - this.x, P[this.pi].z - this.z) < 2.2) this.pi++;
    const end = P[P.length - 1], left = end ? hypot2(end.x - this.x, end.z - this.z) : 0, far = Math.min(...M.cur.o.map((f) => hypot2(f.x - this.x, f.z - this.z))); if (end && left > 1.2 && !(M.phase !== 'fight' && far < 34)) { const n = P[Math.min(P.length - 1, this.pi + 2)]; dy = wrapPi(Math.atan2(-(n.x - this.x), -(n.z - this.z)) - this.yaw); want = Math.abs(dy) < 0.45 ? TANK.v : Math.abs(dy) < 1 ? 0.8 : 0; if (M.phase === 'fight' && far < 40 && !near(20)) want *= 0.35; const ux = -Math.sin(this.yaw), uz = -Math.cos(this.yaw), T = M.train; if ((T && !T.over(this.x, this.z, 3) && T.over(this.x + ux * 5.6, this.z + uz * 5.6, 2.2)) || M.tanks.some((q) => q !== this && (q.down || q.id < this.id) && hypot2(q.x - this.x, q.z - this.z) < 8 && ((q.x - this.x) * ux + (q.z - this.z) * uz) / 8 > 0.3)) { want = 0; if ((this.jam += dt) > 4 && this.dest) { this.jam = 0; this.go(this.dest); } } this.yaw = wrapPi(this.yaw + clamp(dy, -0.6 * dt, 0.6 * dt)); }
    this.v += clamp(want - this.v, -2.4 * dt, 1.1 * dt); const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); this.x += fx * this.v * dt; this.z += fz * this.v * dt; this.run += (this.v + Math.abs(clamp(dy, -0.6, 0.6)) * 1.2 * (want < 1 ? 1 : 0.2)) * dt;
    const hf = this.floor(this.x + fx * 2.3, this.z + fz * 2.3), hb = this.floor(this.x - fx * 2.3, this.z - fz * 2.3), hr = this.floor(this.x - fz * 1.4, this.z + fx * 1.4), hl = this.floor(this.x + fz * 1.4, this.z - fx * 1.4), k = Math.min(1, dt * 4); this.y += ((hf + hb) / 2 - this.y) * k; this.pitch += (Math.atan2(hf - hb, 4.6) - this.pitch) * k; this.roll += (Math.atan2(hr - hl, 2.8) - this.roll) * k;
    if (this.v > 0.4 && (this.br = (this.br || 0) - dt) <= 0) { this.br = 0.35; const p = this.at3(0, 1, -2.6); for (const c of G.world.gather(p.x, p.z, 1.9, p.y - 0.8, p.y + 1.4, MASK.ALL).slice()) if (c.breakable && c.onHit && !c.dead) c.onHit(c, { s: M.gunner('cannon', '육상함'), boom: true }, 200); }
    this.shove(dt); if (M.phase !== 'fight') { this.turn(this.yaw, 0, dt); return; }
    // 목표를 빼앗겼거나 오래 머물렀으면 다음 자리로
    this.wait += dt; if (!this.at || !M.cur.o.includes(this.at) || this.at.own === M.atk || this.wait > 26) { this.wait = 0; const L = M.cur.o.filter((f) => f.own === M.def); if (L.length) { const f = L.reduce((a, q) => (hypot2(a.x - this.x, a.z - this.z) <= hypot2(q.x - this.x, q.z - this.z) ? a : q)); if (f !== this.at) { const g = this.post(f, this); if (g) this.go(g); this.at = f; } } }
    // 포수: 보이는 방어군 가운데 깃발 가까이 있는 병사를 겨눈다
    const W = G.world, ey = this.y + TANK.ty; if ((this.see -= dt) <= 0) { this.see = 0.5; let b = null, bs = -1e9; for (const s of G.soldiers) { if (!s.alive || s.team !== M.def) continue; const d = hypot2(s.pos.x - this.x, s.pos.z - this.z); if (d > 72 || d < 4) continue; const f = this.at, v = -d * 0.5 - (f ? hypot2(s.pos.x - f.x, s.pos.z - f.z) * 0.4 : 0) + (this.tgt === s ? 9 : 0) - (M.tanks.some((q) => q !== this && !q.down && q.tgt === s) ? 14 : 0); if (v > bs && !W.blocked(this.x, ey, this.z, s.pos.x, s.pos.y + 1.25, s.pos.z, MASK.SIGHT)) { bs = v; b = s; } } if (b !== this.tgt) { this.tgt = b; this.lock = 0; } }
    this.cool -= dt; this.rec = Math.max(0, this.rec - dt * 1.6); const T = this.tgt, f = this.at; let on = false; if (T || f) { const p = T ? T.pos : f, dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz); on = this.turn(Math.atan2(-dx, -dz), Math.atan2(p.y + 0.9 - ey, d), dt); }
    if (T && on && this.cool <= 0) { if (!this.lock) ev.emit('tankAim', this); this.lock += dt; if (this.lock > 0.85) this.fire(T); } else if (T && on && this.lock) this.lock = 0;
    // 동축 기관총: 짧게 끊어 쏜다
    this.mgT -= dt; if (this.mgT <= 0) { if (this.mg > 0) { this.mg = 0; this.mgT = r.range(1.8, 3.4); } else if (T && hypot2(T.pos.x - this.x, T.pos.z - this.z) < 48) { this.mg = 1; this.mgT = r.range(0.8, 1.3); this.mgN = 0; } else this.mgT = 0.6; } if (this.mg && T && T.alive && (this.mgN -= dt) <= 0) { this.mgN = 0.105; const p = this.at3(0.42, TANK.ty - 0.05, -1.75, this.ty), dx = T.pos.x - p.x, dy2 = T.pos.y + 1.05 - p.y, dz = T.pos.z - p.z, l = Math.hypot(dx, dy2, dz) || 1, e = 0.034, a = [dx / l + r.gauss() * e, dy2 / l + r.gauss() * e * 0.7, dz / l + r.gauss() * e], n = Math.hypot(...a); M.m.combat.bullet(M.gunner('tankmg', '육상함'), MG, p.x, p.y, p.z, a[0] / n, a[1] / n, a[2] / n, 0); ev.emit('tankMg', this, p); }
  }
  turn(yaw, gp, dt) { const d = wrapPi(yaw - this.ty); this.ty = wrapPi(this.ty + clamp(d, -0.95 * dt, 0.95 * dt)); this.gp += clamp(clamp(gp, -0.2, 0.42) - this.gp, -0.5 * dt, 0.5 * dt); return Math.abs(d) < 0.05; }
  fire(T) {
    const M = this.M, r = this.r, o = this.muzzle, a = r.next() * 6.283, e = r.range(0.1, 0.8) * (1 + Math.min(1.6, T.speed * 0.3)), x = T.pos.x + Math.cos(a) * e, z = T.pos.z + Math.sin(a) * e, y = T.pos.y + 0.35, dx = x - o.x, dy = y - o.y, dz = z - o.z, l = Math.hypot(dx, dy, dz) || 1, h = G.world.raycast(o.x, o.y, o.z, dx / l, dy / l, dz / l, l, MASK.BULLET, rh) ? rh.t - 0.25 : l; this.cool = r.range(3.1, 4.3); this.lock = 0; this.rec = 1; const u = Math.max(0.5, h) / l; M.shell({ x: o.x + dx * u, y: Math.max(o.y + dy * u - 0.3, -40), z: o.z + dz * u }, Math.max(0.08, (l * u) / 190), 6.4, 150, 'cannon', o); ev.emit('cannon', this, o);
  }
  // 몸으로 밀어내기: 타원으로 밀어서 병사가 옆으로 미끄러져 돌아간다
  shove(dt) { const A = TANK.hw + 0.6, B = TANK.hl + 0.75; for (const s of G.soldiers) { if (!s.alive || s.chute || Math.abs(s.pos.y - this.y) > 1.7) continue; const [lx, lz] = this.loc(s.pos.x, s.pos.z), q = (lx * lx) / (A * A) + (lz * lz) / (B * B); if (q >= 1) continue; const gx = lx / (A * A) || 1e-3, gz = lz / (B * B), l = Math.hypot(gx, gz), d = Math.min((1 / Math.sqrt(Math.max(q, 0.02)) - 1) * Math.hypot(lx, lz) + 0.01, 7 * dt), ux = (gx / l) * d, uz = (gz / l) * d, c = Math.cos(this.yaw), n = Math.sin(this.yaw), x = s.pos.x + ux * c + uz * n, z = s.pos.z - ux * n + uz * c; if (!G.world.overlap(x, s.pos.y + 0.35, z, 1.2, 0.3)) { s.pos.x = x; s.pos.z = z; } } }
  // 총알: 차체와 포탑을 상자 둘로 본다. 뒤쪽 엔진은 약점이다. 공격군 봇의 총알은 그냥 지나간다
  ray(x, y, z, dx, dy, dz, max) {
    let best = null; for (const [yaw, cx, cy, cz, hx, hy, hz, t] of [[this.yaw, 0, 1.12, 0, TANK.hw, 0.98, TANK.hl, 0], [this.ty, 0, TANK.ty - 0.05, 0.1, 1.05, 0.5, 1.45, 1]]) { const c = Math.cos(yaw), n = Math.sin(yaw), px = x - this.x, pz = z - this.z, o = [px * c - pz * n - cx, y - this.y - cy, px * n + pz * c - cz], u = [dx * c - dz * n, dy, dx * n + dz * c], h = [hx, hy, hz]; let t0 = -1e9, t1 = 1e9, ax = 0, sg = 1; for (let i = 0; i < 3; i++) { if (Math.abs(u[i]) < 1e-7) { if (Math.abs(o[i]) > h[i]) { t0 = 1; t1 = 0; break; } continue; } let a = (-h[i] - o[i]) / u[i], b = (h[i] - o[i]) / u[i], s = -1; if (a > b) { [a, b] = [b, a]; s = 1; } if (a > t0) { t0 = a; ax = i; sg = s; } t1 = Math.min(t1, b); } if (t0 > t1 || t0 < 0 || t0 > max) continue; if (!best || t0 < best.t) best = { t: t0, rear: !t && ax === 2 && sg > 0 }; } return best;
  }
  // h 는 ray 의 결과. 앞과 옆은 총알을 거의 튕겨 낸다
  take(b, h, dx, dy, dz) {
    const mine = b.s.team === this.M.atk, p = { x: b.x + dx * h.t, y: b.y + dy * h.t, z: b.z + dz * h.t }; ev.emit('armorHit', b.s, p, h.rear && !mine && !this.down, dx, dy, dz); if (mine || this.down) return;
    b.s.stHits = (b.s.stHits || 0) + 1; if (h.rear) this.weak = G.time; this.hurt(this.M.m.combat.dmgAt(b.S, b.dist + h.t) * b.s.mod.dmg * (h.rear ? 0.9 : b.S.anti ? 0.5 : 0.13) * (b.s.isPlayer ? 1 : 0.55), b.s);
  }
  boom(x, y, z, r, dmg, s) { if (this.down || !s || s.team !== this.M.def) return; const [lx, lz] = this.loc(x, z), d = Math.hypot(lx - clamp(lx, -TANK.hw, TANK.hw), lz - clamp(lz, -TANK.hl, TANK.hl), Math.max(0, y - this.y - 2.4)); if (d > r * 0.75) return; this.hurt(dmg * 3.1 * (1 - (d / r) * 0.8) * (s.isPlayer ? 1 : 0.7), s); }
  hurt(a, s) { if (this.down) return; this.hp -= a; this.hit = G.time; if (this.hp > 0) return; this.wreck(s); }
  wreck(s) { const M = this.M, n = M.tanks.filter((q) => q !== this && !q.down).length; this.hp = 0; this.down = 1e-3; this.v = 0; this.tgt = null; this.mg = 0; ev.emit('explode', this.x, this.y + 1.4, this.z, 7, 'shell'); ev.emit('tankBoom', this); if (s) { M.m.award(s, 700, '육상함 격파', 'op'); if (n) M.say('tankOne', { s, n }); else M.lostCraft('tankDown', s); } }
}
// ── 폭격기 편대 ── 셋이 삼각형으로 날아와 목표를 가로지르며 폭탄을 줄지어 떨어뜨리고 지나간다
const SLOT = [[0, 0], [-12.5, 15], [12.5, 15]];
export class Wing {
  constructor(M) { const hp = Math.round(640 * (POWER[M.m.o.difficulty] || 1)); this.M = M; this.r = M.m.rng.fork('wing'); this.maxHp = hp * WING.n; this.L = SLOT.map(([s, b], i) => ({ i, s, b, x: 0, y: 200, z: 0, yaw: 0, roll: 0, pitch: 0, v: WING.v, hp, maxHp: hp, down: 0, hit: 0, drop: [] })); this.cool = 0; this.on = false; this.pass(true); }
  get hp() { return this.L.reduce((a, p) => a + (p.down ? 0 : p.hp), 0); } get hit() { return Math.max(...this.L.map((p) => p.hit)); } get lead() { return this.L.find((p) => !p.down) || this.L[0]; }
  // 첫 등장(intro)에서는 목표 앞 빈 땅을 때린다
  pass(intro) {
    const M = this.M, r = this.r, L = M.cur.o.filter((f) => f.own === M.def), F = L.length ? L : M.cur.o, f = intro ? r.pick(F) : this.mass(F), z0 = f.z + r.range(-3, 3), y = M.floor() + WING.alt; this.on = true; this.intro = intro; this.x = M.dir * (M.ax(f) - (intro ? 319 : 300)); this.end = M.ax(f) + 240; this.z = z0; for (const p of this.L) { if (p.down) continue; p.hp = Math.min(p.maxHp, p.hp); p.y = y + p.i * 1.5; p.yaw = M.dir > 0 ? -Math.PI / 2 : Math.PI / 2; p.v = intro ? 41 : WING.v; p.drop = []; for (let j = 0; j < 5; j++) { const x = f.x + M.dir * ((intro ? -32 : 0) + (j - 2) * 6 + r.range(-2, 2)), z = z0 + p.s * 0.62 + r.range(-2.5, 2.5), X = clamp(x, -G.map.bx, G.map.bx), Z = clamp(z, -G.map.bz, G.map.bz), h = Math.max(G.world.height(X, Z), G.world.floorBelow(X, 60, Z, 90)); p.drop.push({ x: X, y: h > -50 ? h : f.y, z: Z }); } this.place(p); }
    M.say('wing', intro);
  }
  place(p) { p.x = this.x - this.M.dir * p.b; p.z = this.z + p.s; }
  step(dt) {
    const M = this.M; for (const p of this.L) if (p.down && p.down < 90) { p.down += dt; p.vy = (p.vy || 0) - dt * (p.down < 1.2 ? 2 : 8); p.y += p.vy * dt; p.x -= Math.sin(p.yaw) * p.v * dt; p.z -= Math.cos(p.yaw) * p.v * dt; p.yaw += p.roll * dt * 0.3; p.roll += dt * (p.i === 1 ? 0.6 : -0.6); p.pitch = Math.max(-0.75, p.pitch - dt * 0.2); const hf = G.map.half, h = G.world.height(clamp(p.x, -hf, hf), clamp(p.z, -hf, hf)); if (p.y < h + 2.5 && !p.boom) { p.boom = true; ev.emit('airCrash', p, 0.5); } if (p.y < h - 9) p.down = 100; }
    if (this.L.every((p) => p.down)) { if (this.L.every((p) => p.down >= 90)) M.wing = null; return; }
    if (!this.on) { if (this.leave) { M.wing = null; return; } if (M.phase === 'fight' && (this.cool -= dt) <= 0) this.pass(false); return; }
    const v = this.lead.v; this.x += M.dir * v * dt; for (const p of this.L) { if (p.down) continue; this.place(p); p.y += Math.sin(G.time * 0.8 + p.i * 2) * dt * 0.5; p.roll = Math.sin(G.time * 0.6 + p.i * 1.7) * 0.05; const T = 1.95, a = M.ax(p) + v * 0.72 * T; for (let j = p.drop.length - 1; j >= 0; j--) if (a >= M.ax(p.drop[j])) { let q = p.drop.splice(j, 1)[0]; if (this.leave) continue; if (!this.intro && j % 5) q = this.near(q, T) || q; const s = M.shell(q, T, 7.5, this.intro ? 90 : 165, 'bomb', { x: p.x, y: p.y - 1.8, z: p.z }); s.who = 'wing'; } }
    if (M.ax({ x: this.x }) > this.end) { this.on = false; this.cool = WING.gap * this.r.range(0.85, 1.15); if (this.leave) M.wing = null; }
  }
  // 방어군이 가장 많이 모인 목표를 고르고, 그 무리의 한가운데로 겨눈다
  mass(F) { let b = null, bn = -1; for (const f of F) { const L = G.soldiers.filter((s) => s.alive && !this.M.isAtk(s) && hypot2(s.pos.x - f.x, s.pos.z - f.z) < 30), n = L.length + this.r.next(); if (n > bn) { bn = n; b = L.length ? { x: L.reduce((a, s) => a + s.pos.x, f.x) / (L.length + 1), y: f.y, z: L.reduce((a, s) => a + s.pos.z, f.z) / (L.length + 1) } : f; } } return b; }
  // 돌격과 함께 곧바로 날아온다
  rush() { if (!this.on) this.cool = Math.min(this.cool, 2.5); }
  // 떨어질 자리 가까이 방어군이 있으면 그쪽으로 겨눈다. 셋에 하나는 지붕을 뚫고 들어간다
  near(q, T) { const M = this.M, r = this.r, deep = r.chance(0.5), L = G.soldiers.filter((s) => s.alive && !M.isAtk(s) && hypot2(s.pos.x - q.x, s.pos.z - q.z) < 21 && (deep || M.open(s))); if (!L.length) return null; const s = r.pick(L); return M.land(s.pos.x + s.vel.x * T * 0.5, s.pos.z + s.vel.z * T * 0.5, r.range(0, 2.8), s.pos.y, deep); }
  shot(b, dx, dy, dz, max) {
    if (b.s.team !== this.M.def || !this.on) return false; let best = 1e9, T = null; for (const p of this.L) { if (p.down) continue; const t = ell(p, b, dx, dy, dz); if (t < best) { best = t; T = p; } } if (!T || best > max) return false;
    T.hp -= this.M.m.combat.dmgAt(b.S, b.dist + best) * b.s.mod.dmg * (b.s.isPlayer ? 1 : 0.25); T.hit = G.time; ev.emit('airHit', b.s, { x: b.x + dx * best, y: b.y + dy * best, z: b.z + dz * best }); b.s.stHits = (b.s.stHits || 0) + 1; if (T.hp <= 0) { T.hp = 0; T.down = 1e-3; T.vy = 0; T.drop = []; const n = this.L.filter((p) => !p.down).length; this.M.m.award(b.s, n ? 350 : 600, '폭격기 격추', 'op'); if (n) this.M.say('bomberDown', { s: b.s, n }); else this.M.lostCraft('wingDown', b.s); } return true;
  }
}
// 총알과 비행기: 동체와 날개를 납작한 타원체 셋으로 본다
export function ell(S, b, dx, dy, dz, E = [[1.9, 2, 11.5, 0, 0], [15, 0.8, 2.2, -0.3, -1.2], [4.8, 1.6, 1.4, 1.2, 10]]) { const c = Math.cos(S.yaw), n = Math.sin(S.yaw), cr = Math.cos(S.roll), sr = Math.sin(S.roll), loc = (x, y, z) => { const a = x * c - z * n, e = x * n + z * c; return [a * cr + y * sr, y * cr - a * sr, e]; }, p = loc(b.x - S.x, b.y - S.y, b.z - S.z), u = loc(dx, dy, dz); let t = 1e9; for (const [ex, ey, ez, oy, oz] of E) { const a = [p[0] / ex, (p[1] - oy) / ey, (p[2] - oz) / ez], w = [u[0] / ex, u[1] / ey, u[2] / ez], A = w[0] ** 2 + w[1] ** 2 + w[2] ** 2, B = a[0] * w[0] + a[1] * w[1] + a[2] * w[2], C = a[0] ** 2 + a[1] ** 2 + a[2] ** 2 - 1, q = B * B - A * C; if (q < 0) continue; const h = (-B - Math.sqrt(q)) / A; if (h >= 0 && h < t) t = h; } return t; }
