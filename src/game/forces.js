// 대대와 함께 오는 지원 셋: 철길을 달리는 장갑열차 "은빛 늑대", 하늘을 덮는 드론 떼 "눈벌", 총알을 튕겨 내는 슈퍼 슈트 군단 "설인"
// 그리고 어두운 전장을 밝히는 조명탄. 화면 없이도 도는 계산만 둔다. 모형과 소리는 forceview.js
import { G, ev } from '../core/g.js';
import { hypot2, clamp, clamp01, wrapPi } from '../core/math.js';
import { MASK, RayHit } from '../engine/physics.js';
import { POWER } from './armor.js';
import { WEAPONS } from './weapons.js';
const rh = new RayHit();
// ── 장갑열차 ── 앞에서부터 포탑차, 기관총차, 기관차, 포탑차. 칸마다 따로 부서진다
export const TRAIN = { hw: 1.62, y0: 0.35, top: 3.55, ty: 4.15, muz: 3.9, mgy: 4.0, gap: 1.6, far: 15, cars: [['gun', 12, 2400], ['mg', 11, 2000], ['loco', 13.5, 3000], ['gun', 12, 2400]] };
const MG = { id: 'trainmg', s: { vel: 640, pellets: 1, pen: 0.12, d0: 17, d1: 11, r0: 24, r1: 60, head: 1.5, limb: 0.8, type: 'lmg', snd: { g: 0.6 } } };
const LEN = TRAIN.cars.reduce((a, c) => a + c[1], 0) + TRAIN.gap * (TRAIN.cars.length - 1);
export class ArmoredTrain {
  // 철길이 지금 구역에서 너무 멀면 오지 않는다
  static make(M) { const R = G.map.line; if (!M.sky || !R) return null; if (R.x !== undefined) { const a = M.cur.o.reduce((q, f) => q + f.x, 0) / M.cur.o.length; if (Math.abs(a - R.x) > 62) return null; } return new ArmoredTrain(M, R); }
  constructor(M, R) {
    const d = POWER[M.m.o.difficulty] || 1, r = M.m.rng.fork('train'); this.M = M; this.r = r; this.ew = R.z !== undefined; this.u = this.ew ? [M.dir, 0] : [0, r.chance(0.5) ? 1 : -1]; this.c = this.ew ? R.z : R.x; this.y = R.y === undefined ? 0.3 : R.y; this.yaw = Math.atan2(-this.u[0], -this.u[1]); this.gate = R.gate || G.map.half - 40; this.head = -this.gate - 47; /* 도착 장면이 시작될 때 굴에서 막 나온다 */ this.v = TRAIN.far; this.run = 0; this.down = 0; this.hit = 0; this.len = LEN; this.hoot = 0; this.t = 0;
    let off = 0; this.L = TRAIN.cars.map(([k, l, hp], i) => { const q = { i, k, l, off: off + l / 2, hp: Math.round(hp * d), maxHp: Math.round(hp * d), down: 0, hit: 0, ty: this.yaw, gp: 0, rec: 0, cool: r.range(2, 4.5), lock: 0, see: r.next() * 0.5, tgt: null, idle: 0, mg: 0, mgT: r.range(0.5, 2), mgN: 0 }; off += l + TRAIN.gap; return q; }); this.maxHp = this.L.reduce((a, q) => a + q.maxHp, 0);
    this.gaps = [1.2, ...this.L.slice(0, -1).map((q) => -(q.off + q.l / 2 + TRAIN.gap / 2)), -(LEN + 1.2)];
  }
  get hp() { return this.L.reduce((a, q) => a + (q.down ? 0 : q.hp), 0); }
  // 철길 좌표: a 는 진행 방향 거리, b 는 옆으로 떨어진 거리
  along(p) { return p.x * this.u[0] + p.z * this.u[1]; } across(p) { return this.ew ? (p.z - this.c) * this.u[0] : -(p.x - this.c) * this.u[1]; }
  at(a, b, y = 0) { return this.ew ? { x: a * this.u[0], y: this.y + y, z: this.c + b * this.u[0] } : { x: this.c - b * this.u[1], y: this.y + y, z: a * this.u[1] }; }
  car(q, y = 0) { return this.at(this.head - q.off, 0, y); }
  // (x, z) 가 열차 밑인가
  over(x, z, pad = 0) { const p = { x, z }, a = this.along(p); return Math.abs(this.across(p)) < TRAIN.hw + pad && a < this.head + pad && a > this.head - LEN - pad; }
  get want() {
    const M = this.M, f = M.cur.o, m = f.reduce((a, q) => a + this.along(q), 0) / f.length, w = Math.sin(this.t * 0.11) * 9; if (!this.ew) return m + LEN / 2 + w; return M.phase === 'fight' ? m + 9 + w : Math.min(...f.map((q) => this.along(q))) - 24;
  }
  step(dt) {
    const M = this.M; this.t += dt; for (const q of this.L) if (q.down) q.down += dt;
    if (this.down) { this.down += dt; const w = this.down > 16 ? -Math.min(7, (this.down - 16) * 1.2) : 0; this.v += clamp(w - this.v, -2.2 * dt, 1.4 * dt); this.head += this.v * dt; this.run += this.v * dt; this.shove(dt); if (this.head < -this.gate - 8) M.train = null; return; }
    const loco = this.L.find((q) => q.k === 'loco'), d = this.want - this.head, vm = Math.abs(d) > 46 ? TRAIN.far : 5.5, want = loco.down ? 0 : clamp(d * 0.55, -3.2, vm); this.v += clamp(want - this.v, -3 * dt, 1.7 * dt); this.head += this.v * dt; this.run += this.v * dt; this.shove(dt); if ((this.hoot -= dt) <= 0 && Math.abs(this.v) > 3) { this.hoot = 14; ev.emit('trainHoot', this); }
    for (const q of this.L) if (!q.down && q.k !== 'loco') this.crew(q, dt);
  }
  // 포탑 한 자리: 보이는 방어군을 겨누고 쏜다. 포탑차는 대포, 기관총차는 기관총 두 정
  crew(q, dt) {
    const M = this.M, r = this.r, W = G.world, gun = q.k === 'gun', p = this.car(q, gun ? TRAIN.ty : TRAIN.mgy), R = gun ? 82 : 56; q.rec = Math.max(0, q.rec - dt * 1.6); if (M.phase !== 'fight') { q.ty = wrapPi(q.ty + clamp(wrapPi(this.yaw - q.ty), -0.8 * dt, 0.8 * dt)); q.gp *= 1 - Math.min(1, dt * 2); return; }
    if ((q.see -= dt) <= 0) { q.see = 0.5; let b = null, bs = -1e9; for (const s of G.soldiers) { if (!s.alive || s.team !== M.def) continue; const d = hypot2(s.pos.x - p.x, s.pos.z - p.z); if (d > R || d < 3) continue; const v = -d * 0.5 + (q.tgt === s ? 9 : 0) - (this.L.some((o) => o !== q && o.tgt === s) ? 12 : 0) + (s.spotted > G.time ? 4 : 0); if (v > bs && !W.blocked(p.x, p.y, p.z, s.pos.x, s.pos.y + 1.25, s.pos.z, MASK.SIGHT)) { bs = v; b = s; } } if (b !== q.tgt) { q.tgt = b; q.lock = 0; } }
    const T = q.tgt; q.cool -= dt; let on = false; if (T && T.alive) { const dx = T.pos.x - p.x, dz = T.pos.z - p.z, d = Math.hypot(dx, dz), a = wrapPi(Math.atan2(-dx, -dz) - q.ty), s = gun ? 0.9 : 1.9; q.ty = wrapPi(q.ty + clamp(a, -s * dt, s * dt)); q.gp += clamp(clamp(Math.atan2(T.pos.y + 0.9 - p.y, d), -0.42, 0.5) - q.gp, -0.7 * dt, 0.7 * dt); on = Math.abs(a) < 0.06; }
    if (gun) {
      if (T && on && q.cool <= 0) { if (!q.lock) { p.tgt = T; p.train = true; ev.emit('tankAim', p); } q.lock += dt; if (q.lock > 0.9) this.fire(q, p, T); } else if (T && on) q.lock = 0;
      q.idle = T ? 0 : q.idle + dt; if (q.idle > 5 && q.cool <= 0) { const L = M.cur.o.filter((f) => f.own === M.def); if (L.length) { const f = r.pick(L), a = wrapPi(Math.atan2(-(f.x - p.x), -(f.z - p.z)) - q.ty); q.ty = wrapPi(q.ty + clamp(a, -0.9 * dt, 0.9 * dt)); q.gp += clamp(0.62 - q.gp, -0.6 * dt, 0.6 * dt); if (Math.abs(a) < 0.08 && q.gp > 0.55) { q.cool = r.range(5, 7); const t = 2.1, s = M.shell(M.aim(f, t), t, 6.8, 140, 'shell', { x: p.x, y: p.y, z: p.z }); s.who = 'train'; q.rec = 1; ev.emit('cannon', this.barrel(q, p), this.muzzle(q, p)); } } } return;
    }
    q.mgT -= dt; if (q.mgT <= 0) { if (q.mg) { q.mg = 0; q.mgT = r.range(1.2, 2.6); } else if (T) { q.mg = 1; q.mgT = r.range(0.9, 1.6); q.mgN = 0; } else q.mgT = 0.5; }
    if (q.mg && T && T.alive && on && (q.mgN -= dt) <= 0) { q.mgN = 0.075; q.side = q.side === 1 ? -1 : 1; const c = Math.cos(q.ty), n = Math.sin(q.ty), z = -2.0, x = q.side * 0.3, o = { x: p.x + x * c + z * n, y: p.y + 0.05, z: p.z - x * n + z * c }, dx = T.pos.x - o.x, dy = T.pos.y + 1.05 - o.y, dz = T.pos.z - o.z, l = Math.hypot(dx, dy, dz) || 1, e = 0.032, a = [dx / l + r.gauss() * e, dy / l + r.gauss() * e * 0.7, dz / l + r.gauss() * e], k = Math.hypot(...a); M.m.combat.bullet(M.gunner('trainmg', '장갑열차'), MG, o.x, o.y, o.z, a[0] / k, a[1] / k, a[2] / k, 0); ev.emit('tankMg', this, o); }
  }
  barrel(q, p) { return { x: p.x, y: this.y, z: p.z, ty: q.ty, gp: q.gp, rec: 1 }; }
  muzzle(q, p) { const c = Math.cos(q.gp) * TRAIN.muz; return { x: p.x - Math.sin(q.ty) * c, y: p.y + Math.sin(q.gp) * TRAIN.muz, z: p.z - Math.cos(q.ty) * c }; }
  fire(q, p, T) {
    const M = this.M, r = this.r, o = this.muzzle(q, p), a = r.next() * 6.283, e = r.range(0.1, 0.9) * (1 + Math.min(1.6, T.speed * 0.3)), x = T.pos.x + Math.cos(a) * e, z = T.pos.z + Math.sin(a) * e, y = T.pos.y + 0.35, dx = x - o.x, dy = y - o.y, dz = z - o.z, l = Math.hypot(dx, dy, dz) || 1, h = G.world.raycast(o.x, o.y, o.z, dx / l, dy / l, dz / l, l, MASK.BULLET, rh) ? rh.t - 0.25 : l, u = Math.max(0.5, h) / l; q.cool = r.range(3.6, 5); q.lock = 0; q.rec = 1; const s = M.shell({ x: o.x + dx * u, y: Math.max(o.y + dy * u - 0.3, -40), z: o.z + dz * u }, Math.max(0.08, (l * u) / 190), 6.4, 146, 'cannon', o); s.who = 'train'; ev.emit('cannon', this.barrel(q, p), o);
  }
  // 옆으로 밀어낸다. 달리는 앞머리에 선 방어군은 치인다. 봇은 칸 사이 연결부를 찾아 건너간다
  shove(dt) {
    const A = TRAIN.hw + 0.42, M = this.M; for (const s of G.soldiers) {
      if (!s.alive || s.chute || s.pos.y > this.y + 3 || s.pos.y < this.y - 2.2) { s.cross = null; continue; } const a = this.along(s.pos), b = this.across(s.pos); if (a > this.head + 2.4 || a < this.head - LEN - 2.4 || Math.abs(b) > 5) { s.cross = null; continue; } if (s.cross) { this.pass(s, a, b, dt); continue; } if (Math.abs(b) >= A || a > this.head + 0.35 || a < this.head - LEN - 0.35) { s.trT = 0; continue; }
      const c = this.head - a; if (!this.L.some((q) => c > q.off - q.l / 2 - 0.3 && c < q.off + q.l / 2 + 0.3)) continue; const sg = Math.sign(b) || 1; if (this.v > 3 && c < 1.6 && s.team === M.def && !(s.runT > G.time)) { s.runT = G.time + 0.6; M.m.damage(s, 130, M.gunner('train', '장갑열차'), { part: 1, wep: 'train', dx: this.u[0], dy: 0.5, dz: this.u[1], dist: 0, boom: 0.7 }); if (!s.alive) continue; }
      const p = this.at(a, sg * Math.min(A, Math.abs(b) + 8 * dt)); s.pos.x = p.x; s.pos.z = p.z; if (!s.brain || !s.brain.path || s.vault) continue; if ((s.trT = (s.trT || 0) + dt) < 0.3) continue; const P = s.brain.path; for (let i = s.brain.pi; i < P.length; i++) { const e = this.across(P[i]) * sg; if (e > A) { s.brain.pi = i; break; } if (e < -A) { let g = this.gaps[0]; for (const q of this.gaps) if (Math.abs(q + c) < Math.abs(g + c)) g = q; s.cross = { g, sg, i, t: 0, go: false }; break; } } s.trT = 0;
    }
  }
  pass(s, a, b, dt) {
    const q = s.cross, A = TRAIN.hw + 0.55, sp = 4.6 * dt, d = this.head + q.g - a; q.t += dt; let na = a, nb = b; if (!q.go && Math.abs(d) > 0.35) { na = a + clamp(d, -sp, sp) + this.v * dt; nb = b + clamp(q.sg * A - b, -sp, sp); } else { q.go = true; na = this.head + q.g; nb = b - q.sg * sp * 0.8; }
    const p = this.at(na, nb); s.vel.x = (p.x - s.pos.x) / dt; s.vel.z = (p.z - s.pos.z) / dt; s.pos.x = p.x; s.pos.z = p.z; if (nb * q.sg < -A || q.t > 9 || !s.brain) { s.cross = null; if (s.brain && s.brain.path) s.brain.pi = Math.min(q.i, s.brain.path.length - 1); }
  }
  // 총알과 열차: 칸마다 상자 하나, 포탑차는 지붕 위 포탑까지. 부서진 칸도 총알을 막는다
  ray(x, y, z, dx, dy, dz, max) {
    const o = [this.along({ x, z }) - this.head, y - this.y, this.across({ x, z })], e = { x: x + dx, z: z + dz }, u = [this.along(e) - this.head - o[0], dy, this.across(e) - o[2]]; let best = null; const box = (q, a0, a1, y0, y1, w) => { let t0 = -1e9, t1 = 1e9; for (const [k, lo, hi] of [[0, a0, a1], [1, y0, y1], [2, -w, w]]) { if (Math.abs(u[k]) < 1e-7) { if (o[k] < lo || o[k] > hi) return; continue; } let a = (lo - o[k]) / u[k], b = (hi - o[k]) / u[k]; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); } if (t0 > t1 || t0 < 0 || t0 > max) return; if (!best || t0 < best.t) best = { t: t0, q, rear: q.k === 'loco' }; };
    for (const q of this.L) { box(q, -q.off - q.l / 2, -q.off + q.l / 2, TRAIN.y0, TRAIN.top, TRAIN.hw); if (q.k === 'gun') box(q, -q.off - 1.7, -q.off + 1.7, TRAIN.top, TRAIN.top + 1.25, 1.35); else if (q.k === 'mg') box(q, -q.off - 1.1, -q.off + 1.1, TRAIN.top, TRAIN.top + 0.9, 0.8); } return best;
  }
  take(b, h, dx, dy, dz) { const mine = b.s.team === this.M.atk, q = h.q, p = { x: b.x + dx * h.t, y: b.y + dy * h.t, z: b.z + dz * h.t }; ev.emit('armorHit', b.s, p, h.rear && !mine && !q.down, dx, dy, dz); if (mine || q.down) return; b.s.stHits = (b.s.stHits || 0) + 1; this.hurt(q, this.M.m.combat.dmgAt(b.S, b.dist + h.t) * b.s.mod.dmg * (b.S.anti ? 0.5 : q.k === 'loco' ? 0.42 : 0.13) * (b.s.isPlayer ? 1 : 0.55), b.s); }
  boom(x, y, z, r, dmg, s) { if (this.down || !s || s.team !== this.M.def) return; const a = this.head - this.along({ x, z }), b = Math.abs(this.across({ x, z })); let n = null, nd = 1e9; for (const q of this.L) { if (q.down) continue; const d = Math.hypot(Math.max(0, Math.abs(a - q.off) - q.l / 2), Math.max(0, b - TRAIN.hw), Math.max(0, y - this.y - 4.4)); if (d < nd) { nd = d; n = q; } } if (n && nd < r * 0.75) this.hurt(n, dmg * 3 * (1 - (nd / r) * 0.8) * (s.isPlayer ? 1 : 0.7), s); }
  hurt(q, a, s) {
    if (q.down || this.down) return; q.hp -= a; q.hit = this.hit = G.time; if (q.hp > 0) return; q.hp = 0; q.down = 1e-3; q.tgt = null; q.mg = 0; const M = this.M, p = this.car(q, 2); ev.emit('explode', p.x, p.y, p.z, 7.5, 'shell'); ev.emit('tankBoom', p);
    if (q.k === 'loco') for (const o of this.L) if (!o.down && Math.abs(o.i - q.i) === 1) this.hurt(o, 700, s); const n = this.L.filter((o) => !o.down).length; if (!n || !this.L.some((o) => !o.down && o.k !== 'loco')) { if (this.down) return; this.down = 1e-3; for (const o of this.L) if (!o.down) { o.hp = 0; o.down = 1e-3; ev.emit('tankBoom', this.car(o, 2)); } M.m.award(s, 1000, '장갑열차 격파', 'op'); M.lostCraft('trainDown', s); } else { M.m.award(s, 300, '열차 칸 파괴', 'op'); M.say('carDown', { s, n, k: q.k }); }
  }
  // 봇이 쏠 만한 칸: 가까운 칸 가운데 약한 기관차를 조금 더 좋아한다
  near(p) { let b = null, bd = 1e9; if (this.down) return null; for (const q of this.L) { if (q.down) continue; const c = this.car(q, 2), d = hypot2(c.x - p.x, c.z - p.z) - (q.k === 'loco' ? 8 : 0); if (d < bd) { bd = d; b = c; } } return bd < 70 ? b : null; }
}
// ── 드론 떼 ── 구역 위로 몰려와 맴돌다가, 하나씩 방어군에게 내리꽂힌다. 셋에 하나는 작은 폭탄을 떨어뜨린다
export const DRONE = { r: 0.52, v: 10, dive: 21, hp: 70 };
export class Swarm {
  constructor(M) { const k = M.per / 16, late = M.bat >= M.bats; this.M = M; this.r = M.m.rng.fork('swarm'); this.maxHp = Math.round((late ? 78 : 62) * k + 4); this.stock = this.maxHp; this.wave = Math.round((late ? 19 : 16) * k + 2); this.L = []; this.cool = 0.4; this.n = 0; this.hit = 0; }
  get hp() { return this.stock + this.L.reduce((a, d) => a + (d.down ? 0 : 1), 0); }
  // 남은 드론이 있는데 새 떼가 오면 합친다
  add(o) { this.stock += o.stock; this.maxHp = Math.max(this.maxHp, this.hp); this.wave += 2; }
  launch(n) {
    const M = this.M, r = this.r, f = M.cur.o, hp = Math.round(DRONE.hp * (POWER[M.m.o.difficulty] || 1)); for (let i = 0; i < n && this.stock > 0; i++) { this.stock--; const q = r.pick(f); let x, y, z; if (M.sky) { x = q.x - M.dir * r.range(74, 96); y = M.floor() + r.range(18, 27); z = q.z * 0.5 + r.range(-26, 26); } else { const b = M.prev ? M.prev.o : M.jump || M.base(M.atk), c = r.pick(b), k = G.nav.randomNear(r, c.x, c.y || 0, c.z, 6, 5), p = k < 0 ? c : G.nav.pos(k); x = p.x; y = (p.y || 0) + 1.9; z = p.z; } this.L.push({ id: ++this.n, x, y, z, vx: M.dir * 4, vy: 0, vz: 0, yaw: M.dir > 0 ? -Math.PI / 2 : Math.PI / 2, tilt: 0, hp, maxHp: hp, kind: this.n % 3 === 0 ? 'bomb' : 'kami', st: 'hunt', wait: r.range(0.6, 5), tgt: null, see: r.next() * 0.5, clear: false, bombs: 3, ph: r.next() * 6.283, down: 0, t: 0, hit: 0, path: null, pi: 0, ask: 0 }); } ev.emit('swarm', this);
  }
  step(dt) {
    const M = this.M, r = this.r, live = this.L.reduce((a, d) => a + (d.down ? 0 : 1), 0); this.cool -= dt; if (this.stock > 0 && this.cool <= 0 && (live < this.wave * 0.45 || !this.n) && (M.phase === 'fight' || !this.n)) { this.launch(this.wave); this.cool = r.range(9, 13); }
    for (let i = this.L.length - 1; i >= 0; i--) if (!this.fly(this.L[i], dt)) this.L.splice(i, 1); if (!this.stock && !this.L.length) { M.swarm = null; if (M.kind === 'drone') M.kind = 'gun'; }
  }
  fly(d, dt) {
    const M = this.M, r = this.r, W = G.world; d.t += dt; if (d.down) { d.down += dt; d.vy -= 13 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.yaw += dt * 14; d.tilt += dt * 5; if (d.y < W.height(d.x, d.z) + 0.1 || d.down > 5) { ev.emit('droneCrash', d); return false; } return true; }
    if ((d.see -= dt) <= 0) {
      d.see = 0.45; let b = null, bs = -1e9; const f = M.cur.o; for (const s of G.soldiers) { if (!s.alive || s.team !== M.def) continue; const l = Math.hypot(s.pos.x - d.x, s.pos.z - d.z), g = Math.min(...f.map((o) => hypot2(o.x - s.pos.x, o.z - s.pos.z))); if (g > 46) continue; let v = -l * 0.5 - g * 0.3 + (d.tgt === s ? 8 : 0); for (const o of this.L) if (o !== d && o.tgt === s && !o.down) v -= 9; if (M.sky && !M.open(s)) v -= 22; if (v > bs) { bs = v; b = s; } } d.tgt = b; d.clear = !!b && !W.blocked(d.x, d.y, d.z, b.pos.x, b.pos.y + 1.2, b.pos.z, MASK.SIGHT);
    }
    const T = d.tgt, fight = M.phase === 'fight'; let wx = 0, wy = 0, wz = 0, k = 2.2;
    if (d.st === 'dive') {
      d.dt = (d.dt || 0) + dt; const p = T && T.alive ? T.pos : d.aim; d.aim = { x: p.x, y: p.y, z: p.z }; const dx = p.x - d.x, dy = p.y + 0.9 - d.y, dz = p.z - d.z, l = Math.hypot(dx, dy, dz) || 1; wx = (dx / l) * DRONE.dive; wy = (dy / l) * DRONE.dive; wz = (dz / l) * DRONE.dive; k = 3.4; if (l < 1.15 || d.dt > 4.5) return this.pop(d);
      const v = Math.hypot(d.vx, d.vy, d.vz); if (v > 0.5 && W.raycast(d.x, d.y, d.z, d.vx / v, d.vy / v, d.vz / v, v * dt + 0.3, MASK.BULLET, rh)) return this.pop(d); for (const s of G.soldiers) if (s.alive && s.team === M.def && Math.abs(s.pos.x - d.x) < 1 && Math.abs(s.pos.z - d.z) < 1 && Math.abs(s.pos.y + 0.9 - d.y) < 1.3) return this.pop(d);
    } else if (M.sky) {
      const f = M.cur.o[d.id % M.cur.o.length], c = T ? T.pos : f, bomb = d.kind === 'bomb' && d.bombs > 0, R = !fight ? 24 : bomb && T ? 1.2 : 6.5, a = d.ph + d.t * (bomb ? 0.5 : 0.9), tx = (fight ? c.x : f.x - M.dir * 34) + Math.cos(a) * R, tz = c.z + Math.sin(a) * R, g = Math.max(W.height(d.x, d.z), W.floorBelow(d.x, 60, d.z, 90)), ty = Math.max((c.y || 0) + (bomb ? 10.5 : 9) + Math.sin(d.t * 1.3 + d.ph) * 1.4, g + 3.4), dx = tx - d.x, dy = ty - d.y, dz = tz - d.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l > 45 ? 19 : DRONE.v, l * 1.6); wx = (dx / l) * v; wz = (dz / l) * v; wy = clamp(dy * 1.5, -6, 8); const near = T ? hypot2(T.pos.x - d.x, T.pos.z - d.z) : 99; if (fight && T && near < 17) { d.wait -= dt; if (bomb) { if (d.wait <= 0 && near < 3.4) { d.wait = r.range(2, 3.4); d.bombs--; this.drop(d, T); } } else if (d.wait <= 0 && d.clear) { d.st = 'dive'; d.aim = { ...T.pos }; ev.emit('droneDive', d, T); } }
    } else {
      // 지붕이 있는 전장: 병사들이 다니는 길을 따라 난다
      if (T && (!d.path || (d.ask -= dt) <= 0)) { d.ask = r.range(2.5, 4); const y = G.nav.nearest(d.x, d.y - 1.5, d.z); if (y >= 0) { const p = G.nav.pos(y); G.nav.request(p, { x: T.pos.x, y: T.pos.y, z: T.pos.z }, d.id * 31 + 7, (P) => { if (P && P.length) { d.path = P; d.pi = 1; } }); } }
      const near = T ? hypot2(T.pos.x - d.x, T.pos.z - d.z) : 99, P = d.path; let q = null; if (P) { while (d.pi < P.length && Math.hypot(P[d.pi].x - d.x, P[d.pi].z - d.z) < 0.8) d.pi++; q = P[d.pi] || null; } if (!fight) q = null; const h = q ? q.y : G.world.floorBelow(d.x, d.y, d.z, 8), ty = (h > -50 ? h : d.y) + 1.95 + Math.sin(d.t * 2 + d.ph) * 0.12; if (q) { const dx = q.x - d.x, dz = q.z - d.z, l = Math.hypot(dx, dz) || 1; wx = (dx / l) * 5.6; wz = (dz / l) * 5.6; } wy = clamp((ty - d.y) * 3, -5, 5); k = 5; if (fight && T && d.clear && near < 15 && (d.wait -= dt * 2.5) <= 0) { d.st = 'dive'; d.aim = { ...T.pos }; ev.emit('droneDive', d, T); }
    }
    for (const o of this.L) if (o !== d && !o.down && d.st !== 'dive') { const ex = d.x - o.x, ey = d.y - o.y, ez = d.z - o.z, e = ex * ex + ey * ey + ez * ez; if (e < 2.4 && e > 1e-4) { const q = 3 / Math.sqrt(e); wx += ex * q; wz += ez * q; } }
    const u = Math.min(1, dt * k); d.vx += (wx - d.vx) * u; d.vy += (wy - d.vy) * u; d.vz += (wz - d.vz) * u; if (!M.sky && d.st !== 'dive') { const v = Math.hypot(d.vx, d.vz); if (v > 0.3 && W.raycast(d.x, d.y, d.z, d.vx / v, 0, d.vz / v, v * dt + 0.35, MASK.MOVE, rh)) { d.vx *= -0.3; d.vz *= -0.3; } } d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const w = Math.atan2(-d.vx, -d.vz); if (Math.hypot(d.vx, d.vz) > 1) d.yaw = wrapPi(d.yaw + clamp(wrapPi(w - d.yaw), -5 * dt, 5 * dt)); return true;
  }
  pop(d) { const M = this.M; M.m.combat.explode(d.x, d.y, d.z, 5, 128, M.gunner('drone', '드론 떼'), 'drone'); return false; }
  drop(d, T) { const M = this.M, x = d.x + T.vel.x * 0.5, z = d.z + T.vel.z * 0.5, h = Math.max(G.world.height(x, z), G.world.floorBelow(x, d.y - 0.5, z, 60)), t = Math.sqrt((2 * Math.max(1, d.y - h)) / 13), q = M.shell({ x, y: h, z }, t, 3.7, 86, 'dbomb', { x: d.x, y: d.y - 0.3, z: d.z }); q.who = 'drone'; ev.emit('droneDrop', d); }
  ray(x, y, z, dx, dy, dz, max, bot) { let best = null; const R = bot ? 0.6 : DRONE.r; for (const d of this.L) { if (d.down) continue; const px = d.x - x, py = d.y - y, pz = d.z - z, t = px * dx + py * dy + pz * dz; if (t < 0 || t > max || (best && t > best.t)) continue; const q = px * px + py * py + pz * pz - t * t; if (q < R * R) best = { t, d }; } return best; }
  take(b, h, dx, dy, dz) { const d = h.d; ev.emit('droneHit', b.s, d); b.s.stHits = (b.s.stHits || 0) + 1; this.hurt(d, this.M.m.combat.dmgAt(b.S, b.dist + h.t) * b.s.mod.dmg, b.s, dx, dz); void dy; }
  hurt(d, a, s, dx = 0, dz = 0) { if (d.down) return; d.hp -= a; d.hit = this.hit = G.time; if (d.hp > 0) return; d.down = 1e-3; d.vx = d.vx * 0.5 + dx * 3; d.vz = d.vz * 0.5 + dz * 3; d.vy = 2; this.M.m.award(s, 40, '드론 격추', 'op'); ev.emit('droneBreak', d); if (this.hp <= 0) this.M.lostCraft('droneDown', s); }
  boom(x, y, z, r, dmg, s) { if (!s || s.team !== this.M.def) return; for (const d of this.L) if (!d.down && Math.hypot(d.x - x, d.y - y, d.z - z) < r) this.hurt(d, dmg, s); }
  // 봇이 겨눌 드론: 내리꽂히는 것 먼저
  near(p, R) { let b = null, bd = R; for (const d of this.L) { if (d.down) continue; const l = Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) - (d.st === 'dive' ? 9 : 0); if (l < bd) { bd = l; b = d; } } return b; }
}
// ── 슈퍼 슈트 ── 총알은 거의 듣지 않는다. 머리와 등 뒤 동력 장치, 폭발, 대물 저격총이 답이다
export const SUIT = { hp: 1200, me: 560, big: 1.17, mv: 0.9 };
export function plate(v, i) {
  if (i.wep === 'fall') return 0.3; const S = WEAPONS[i.wep]; if (i.boom !== undefined) return S && S.boom ? S.boom.k : i.wep === 'frag' ? 1.6 : 1.1; if (S && S.anti) return i.part === 0 ? 0.8 : 0.62;
  if (i.dx !== undefined && i.part !== 2 && -Math.sin(v.yaw) * i.dx - Math.cos(v.yaw) * i.dz > 0.45) { v.weak = G.time; return i.part === 0 ? 0.55 : 0.72; } return i.part === 0 ? 0.28 : 0.15;
}
// ── 조명탄 ── 낙하산에 매달려 천천히 내려오며 밤의 전장을 밝힌다. 어두울 때는 가까이 있어야 보인다
export const FLARE = { life: 25, R: 58, up: 44 };
export class Flares {
  constructor(m) { this.m = m; this.L = []; this.r = m.rng.fork('flare'); this.t = 5; this.n = 0; this.night = G.map.night || null; }
  // (x, y, z) 에서 솟아올라 (tx, tz) 위에서 터진다
  fire(team, x, y, z, tx, tz, o = {}) { const h = Math.max(0, G.world.height(clamp(tx, -G.map.half, G.map.half), clamp(tz, -G.map.half, G.map.half))), q = { id: ++this.n, team, x0: x, y0: y, z0: z, tx, tz, ty: h + (o.up || FLARE.up), x, y, z, t: 0, T: 1.7, life: o.life || FLARE.life, R: o.R || FLARE.R, k: 0, s: o.s || null }; this.L.push(q); ev.emit('flareUp', q); return q; }
  // 이미 하늘에 올라간 조명탄(신호 권총)이 그 자리에서 낙하산을 편다
  air(team, x, y, z, s) { const q = this.fire(team, x, y, z, x, z, { s, life: 20, R: 46 }); q.T = 0; return q; }
  // 땅이나 벽에 박혀 타는 조명탄
  ground(team, x, y, z, s) { const q = { id: ++this.n, team, x, y, z, t: 9, T: 0, life: 13, R: 24, k: 1, gnd: true, s: s || null }; q.end = q.t + q.life; this.L.push(q); ev.emit('flarePop', q); return q; }
  step(dt) {
    for (let i = this.L.length - 1; i >= 0; i--) {
      const q = this.L[i]; q.t += dt; if (q.gnd) { q.k = clamp01((q.end - q.t) / 2); if (q.t > q.end) this.L.splice(i, 1); else this.mark(q, dt); continue; }
      if (q.t < q.T) { const u = q.t / q.T, e = 1 - (1 - u) * (1 - u); q.x = q.x0 + (q.tx - q.x0) * u; q.z = q.z0 + (q.tz - q.z0) * u; q.y = q.y0 + (q.ty - q.y0) * e; continue; } if (!q.pop) { q.pop = true; ev.emit('flarePop', q); } const a = q.t - q.T; q.k = clamp01(a / 0.5) * clamp01((q.life - a) / 3.5) * (0.93 + 0.07 * Math.sin(q.t * 31)); q.y -= dt * 1.35; q.x += dt * 0.7; q.z += Math.sin(q.t * 0.7) * dt * 0.5; if (a > q.life) this.L.splice(i, 1); else this.mark(q, dt);
    }
    // 밤의 전장: 양쪽이 번갈아 쏘아 올린다. 사이사이에는 어둠이 온다
    const N = this.night, M = this.m.mode; if (!N || !M || !M.cur || M.phase === 'brief') return; if ((this.t -= dt) > 0) return; const r = this.r, f = r.pick(M.cur.o), at = this.n % 2 === 0 ? M.atk : M.def, s = at === M.atk ? -1 : 1, d = M.dir; this.t = r.range(N.every[0], N.every[1]); this.fire(at, f.x + d * s * 46, 2, f.z + r.range(-14, 14), f.x + r.range(-9, 9), f.z + r.range(-10, 10));
  }
  // 신호 권총으로 쏜 조명탄은 그 아래의 적을 표시해 준다
  mark(q, dt) { if (!q.s || (q.mt = (q.mt || 0) - dt) > 0) return; q.mt = 0.7; for (const e of G.soldiers) if (e.alive && e.team !== q.team && hypot2(e.pos.x - q.x, e.pos.z - q.z) < q.R * 0.5 && !G.world.blocked(q.x, q.y + 0.4, q.z, e.pos.x, e.pos.y + 1.6, e.pos.z, MASK.SIGHT)) { e.spotted = Math.max(e.spotted, G.time + 1.6); this.m.spotBy.set(e.id, q.s); } }
  // 0 어둠 ~ 1 대낮. 낮 전장은 늘 1
  lit(x, z) { if (!this.night) return 1; let k = 0; for (const q of this.L) if (q.k > 0.02) k = Math.max(k, q.k * clamp01(1.35 - hypot2(q.x - x, q.z - z) / q.R)); return k; }
  // 봇이 병사 e 를 알아볼 수 있는 거리. 총구 불꽃은 멀리서도 보인다
  see(e, far) { const N = this.night; if (!N) return far; const l = this.lit(e.pos.x, e.pos.z), d = N.see + (far - N.see) * l; return G.time - e.lastShot < 0.7 ? Math.max(d, 74) : d; }
}
