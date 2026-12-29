// 땅속 전장에만 오는 증원 다섯: 굴착 전차 "두더지", 정전 작전의 교란기, 무인 전투 로봇 "쇠쥐", 화염 돌격대, 방패 돌격대
// 화면 없이도 도는 계산만 둔다. 모형과 소리는 deepview.js
import { G, ev } from '../core/g.js';
import { hypot2, clamp, wrapPi } from '../core/math.js';
import { MASK } from '../engine/physics.js';
import { POWER } from './armor.js';
const near2 = (a, b) => hypot2(a.x - b.x, a.z - b.z);
const gun = (id, d0, d1) => ({ id, s: { vel: 620, pellets: 1, pen: 0.1, d0, d1, r0: 18, r1: 48, head: 1.4, limb: 0.8, type: 'lmg', snd: { g: 0.6 } } });
const BG = gun('botmg', 13, 8), RG = gun('boremg', 20, 13);
// 기계가 겨눌 방어군: 눈에 보이는 병사 가운데 가까운 쪽
function pick(M, x, y, z, R, cur, taken) { let b = null, bs = 1e9; for (const s of G.soldiers) { if (!s.alive || s.team !== M.def) continue; const d = hypot2(s.pos.x - x, s.pos.z - z); if (d > R) continue; const v = d - (cur === s ? 8 : 0) + (taken && taken(s) ? 7 : 0); if (v < bs && !G.world.blocked(x, y, z, s.pos.x, s.pos.y + 1.2, s.pos.z, MASK.SIGHT)) { bs = v; b = s; } } return b; }
function burst(M, r, W, who, p, s, e) { const dx = s.pos.x - p.x, dy = s.pos.y + s.h * 0.62 - p.y, dz = s.pos.z - p.z, l = Math.hypot(dx, dy, dz) || 1, a = [dx / l + r.gauss() * e, dy / l + r.gauss() * e * 0.7, dz / l + r.gauss() * e], n = Math.hypot(...a); M.m.combat.bullet(M.gunner(W.id, who), W, p.x, p.y, p.z, a[0] / n, a[1] / n, a[2] / n, 0); }

// ── 굴착 전차 ── 바깥벽을 뚫고 나와 그 자리에서 기관총과 유탄을 쏘고, 굴에서는 병사가 쏟아져 나온다. 구역이 뚫리면 흙 속으로 물러났다가 다음 구역의 벽을 뚫는다
export const BORE = { hw: 1.75, hl: 4.2, h: 2.75, ty: 2.95, tz: -2.35, out: 1.4, hp: 3300, dig: 2.6, push: 1.5 }; // 반폭, 반길이, 높이, 포탑 높이와 자리, 벽 밖에 남는 중심까지의 거리, 체력, 뚫는 시간, 나오는 시간
export class Bore {
  static make(M) { return G.map.breach ? new Bore(M) : null; }
  constructor(M) { const hp = Math.round(BORE.hp * (POWER[M.m.o.difficulty] || 1)); Object.assign(this, { kind: 'bore', id: ++M.m.uid, M, r: M.m.rng.fork('bore' + M.m.uid), hp, maxHp: hp, hit: 0, down: 0, tgt: null, see: 0, mg: 0, mgT: 1, mgN: 0, cool: 4, ty: 0, gp: 0, spin: 0, v: 0, last: '' }); this.dig(); if (M.phase === 'rest') this.t = -1.7; /* 도착 영상에서 벽이 뚫리는 순간을 보여 준다 */ }
  get live() { return !this.down; } get heavy() { return true; }
  // 나와서 싸울 수 있는 상태
  get open() { return this.st === 'hold' || (this.st === 'out' && this.t > BORE.push * 0.5); }
  dig() {
    const M = this.M, B = G.map.breach, L = (B.at[Math.min(M.i, B.at.length - 1)] || []).filter((q) => q.join() !== this.last), q = this.r.pick(L.length ? L : B.at[Math.min(M.i, B.at.length - 1)]); this.last = q.join(); this.sec = M.i; this.x = q[0]; this.sg = q[1]; this.wall = B.z; const k = G.nav.nearest(q[0], q[2] || 0, q[1] * (B.z - 7)); this.y = k < 0 ? 0 : G.nav.Y[k]; this.yaw = q[1] > 0 ? 0 : Math.PI; this.ty = this.yaw; this.st = 'dig'; this.t = 0; this.tgt = null; this.mg = 0; ev.emit('boreDig', this);
  }
  // 벽에서 나온 정도 0~1
  get k() { return this.st === 'hold' ? 1 : this.st === 'out' ? clamp(this.t / BORE.push, 0, 1) : this.st === 'back' ? clamp(1 - this.t / 2.4, 0, 1) : 0; }
  get z() { const k = this.k; return this.sg * (this.wall + BORE.out + (1 - k * (2 - k)) * 6.4); }
  // 차체 좌표(오른쪽, 위, 뒤) → 전장 좌표
  at3(x, y, z, yaw = this.yaw, o = null) { const c = Math.cos(yaw), n = Math.sin(yaw), p = o || this; return { x: p.x + x * c + z * n, y: this.y + y, z: p.z - x * n + z * c }; }
  get turret() { return this.at3(0, BORE.ty, BORE.tz); }
  step(dt) {
    const M = this.M, r = this.r; this.t += dt; if (this.down) { this.down += dt; this.shove(dt); return this.down < 70; }
    this.spin = this.st === 'hold' ? Math.max(0, this.spin - dt * 0.5) : Math.min(1, this.spin + dt * 0.9);
    if (this.st === 'dig') { if (this.t > BORE.dig) { this.st = 'out'; this.t = 0; ev.emit('boreOut', this); for (const s of G.soldiers) if (s.alive && s.team === M.def && Math.abs(s.pos.x - this.x) < 2.6 && Math.abs(s.pos.z - this.sg * (this.wall - 2)) < 4.5) M.m.damage(s, 130, M.gunner('boremg', '굴착 전차'), { part: 1, wep: 'boremg', dx: 0, dy: 0.4, dz: -this.sg, boom: 0.6, dist: 5 }); } return true; }
    if (this.st === 'out' && this.t > BORE.push) { this.st = 'hold'; this.t = 0; } if (this.st === 'back') { if (this.t > 2.6 && M.phase !== 'rest') this.dig(); return true; } if (this.st === 'hold' && this.sec !== M.i && this.t > 1) { this.st = 'back'; this.t = 0; this.tgt = null; this.mg = 0; ev.emit('boreBack', this); return true; }
    this.shove(dt); if (!this.open) return true; const p = this.turret;
    if ((this.see -= dt) <= 0) { this.see = 0.4; this.tgt = M.phase === 'fight' ? pick(M, p.x, p.y + 0.15, p.z, 52, this.tgt) : null; }
    const T = this.tgt; let on = false; if (T && T.alive) { const dx = T.pos.x - p.x, dz = T.pos.z - p.z; on = this.turn(Math.atan2(-dx, -dz), Math.atan2(T.pos.y + 1 - p.y, Math.hypot(dx, dz)), dt); } else this.turn(this.yaw + Math.sin(G.time * 0.6) * 0.5, 0, dt);
    this.mgT -= dt; if (this.mgT <= 0) { if (this.mg) { this.mg = 0; this.mgT = r.range(0.8, 1.5); } else if (on) { this.mg = 1; this.mgT = r.range(1.2, 2.0); this.mgN = 0; } else this.mgT = 0.3; }
    if (this.mg && T && T.alive && (this.mgN -= dt) <= 0) { this.mgN = 0.085; const s = (this.sd = -(this.sd || 1)), q = this.at3(s * 0.34, BORE.ty + 0.1, -1.7, this.ty, p); burst(M, r, RG, '굴착 전차', q, T, 0.029); ev.emit('deepMg', this, q); }
    // 유탄: 엄폐한 방어군 머리 위로 던진다
    if (M.phase === 'fight' && (this.cool -= dt) <= 0) { const L = G.soldiers.filter((s) => s.alive && s.team === M.def && near2(s.pos, p) < 44 && near2(s.pos, p) > 7); if (!L.length) this.cool = 1; else { this.cool = r.range(4.5, 6.5); const t = r.pick(L), q = this.at3(0, BORE.ty + 0.5, 0, this.ty, p); for (let i = 0; i < 4; i++) { const T = 0.85 + i * 0.22 + near2(t.pos, p) * 0.012, a = r.next() * 6.283, e = r.range(0.2, 2.4), x = t.pos.x + t.vel.x * T * 0.6 + Math.cos(a) * e, z = t.pos.z + t.vel.z * T * 0.6 + Math.sin(a) * e, h = G.world.floorBelow(x, t.pos.y + 1.6, z, 6); const S = M.shell({ x, y: h > -50 ? h : t.pos.y, z }, T, 3.6, 84, 'flak', q); S.who = 'bore'; } ev.emit('boreLob', this, q); } }
    return true;
  }
  turn(yaw, gp, dt) { const d = wrapPi(yaw - this.ty); this.ty = wrapPi(this.ty + clamp(d, -1.5 * dt, 1.5 * dt)); this.gp += clamp(clamp(gp, -0.35, 0.4) - this.gp, -0.8 * dt, 0.8 * dt); return Math.abs(d) < 0.08; }
  loc(x, z) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw), dx = x - this.x, dz = z - this.z; return [dx * c - dz * n, dx * n + dz * c]; }
  // 벽 밖으로 나온 몸이 병사를 옆으로 밀어낸다
  shove(dt) { if (this.k < 0.05) return; const A = BORE.hw + 0.55, C = -3.3, B = 3.6; for (const s of G.soldiers) { if (!s.alive || Math.abs(s.pos.y - this.y) > 1.8) continue; let [lx, lz] = this.loc(s.pos.x, s.pos.z); lz -= C; const q = (lx * lx) / (A * A) + (lz * lz) / (B * B); if (q >= 1) continue; const gx = lx / (A * A) || 1e-3, gz = Math.min(0, lz) / (B * B), l = Math.hypot(gx, gz), d = Math.min((1 / Math.sqrt(Math.max(q, 0.02)) - 1) * Math.hypot(lx, lz) + 0.01, 8 * dt), ux = (gx / l) * d, uz = (gz / l) * d, c = Math.cos(this.yaw), n = Math.sin(this.yaw), x = s.pos.x + ux * c + uz * n, z = s.pos.z - ux * n + uz * c; if (!G.world.overlap(x, s.pos.y + 0.35, z, 1.2, 0.3)) { s.pos.x = x; s.pos.z = z; } } }
  // 총알: 차체와 포탑 두 상자. 옆구리의 붉은 통풍구가 약점이다
  ray(x, y, z, dx, dy, dz, max) {
    if (this.k < 0.05) return null; let best = null; const T = this.turret; for (const [yaw, ox, oz, cy, cz, hx, hy, hz, t] of [[this.yaw, this.x, this.z, 1.5, 0, BORE.hw, 1.3, BORE.hl, 0], [this.yaw, this.x, this.z, 1.45, -5, 0.9, 0.9, 0.9, 2], [this.ty, T.x, T.z, BORE.ty + 0.1, 0, 0.85, 0.42, 0.95, 1]]) {
      const c = Math.cos(yaw), n = Math.sin(yaw), px = x - ox, pz = z - oz, o = [px * c - pz * n, y - this.y - cy, px * n + pz * c - cz], u = [dx * c - dz * n, dy, dx * n + dz * c], h = [hx, hy, hz]; let t0 = -1e9, t1 = 1e9, ax = 0; for (let i = 0; i < 3; i++) { if (Math.abs(u[i]) < 1e-7) { if (Math.abs(o[i]) > h[i]) { t0 = 1; t1 = 0; break; } continue; } let a = (-h[i] - o[i]) / u[i], b = (h[i] - o[i]) / u[i]; if (a > b) [a, b] = [b, a]; if (a > t0) { t0 = a; ax = i; } t1 = Math.min(t1, b); } if (t0 > t1 || t0 < 0 || t0 > max || (best && t0 > best.t)) continue; const lz = o[2] + u[2] * t0; best = { t: t0, vent: !t && ax === 0 && lz < -1.0 && lz > -3.6 };
    } return best;
  }
  take(b, h, dx, dy, dz) { const mine = b.s.team === this.M.atk; ev.emit('armorHit', b.s, { x: b.x + dx * h.t, y: b.y + dy * h.t, z: b.z + dz * h.t }, h.vent && !mine && !this.down, dx, dy, dz); if (mine || this.down) return; b.s.stHits = (b.s.stHits || 0) + 1; this.hurt(this.M.m.combat.dmgAt(b.S, b.dist + h.t) * b.s.mod.dmg * (h.vent ? 0.9 : b.S.anti ? 0.5 : 0.14) * (b.s.isPlayer ? 1 : 0.55), b.s); }
  boom(x, y, z, r, dmg, s) { if (this.down || this.k < 0.3 || !s || s.team !== this.M.def) return; const [lx, lz] = this.loc(x, z), d = Math.hypot(lx - clamp(lx, -BORE.hw, BORE.hw), lz - clamp(lz, -BORE.hl - 1.5, BORE.hl), Math.max(0, y - this.y - 3)); if (d < r * 0.75) this.hurt(dmg * 3 * (1 - (d / r) * 0.8) * (s.isPlayer ? 1 : 0.7), s); }
  hurt(a, s) { if (this.down) return; this.hp -= a; this.hit = G.time; if (this.hp > 0) return; this.hp = 0; this.down = 1e-3; this.tgt = null; this.mg = 0; if (this.st !== 'hold') { this.st = 'hold'; this.t = 0; } const p = this.at3(0, 1.8, -2.6); ev.emit('explode', p.x, p.y, p.z, 6.5, 'shell'); ev.emit('deepBoom', this); if (s) this.M.m.award(s, 800, '굴착 전차 격파', 'op'); this.M.lostCraft('boreDown', s); }
  near(p) { if (this.down || !this.open) return null; const q = this.at3(0, 1.7, -3.4), d = near2(q, p); return d < 62 ? { ...q, tank: true, d } : null; }
  bars() { return this.down ? null : { n: '굴착 전차 두더지', w: '옆구리 통풍구가 약점', k: this.hp / this.maxHp, hit: G.time - this.hit < 0.12 }; }
}

// ── 정전 작전 ── 교란기가 살아 있는 동안 기지의 불이 꺼졌다 켜지기를 되풀이한다. 야시경을 쓴 공격군만 어둠을 본다
export const DARK = { hp: 780, on: [15, 19], off: [11, 14] };
export class Jammer {
  static make(M) { return new Jammer(M); }
  constructor(M) { const hp = Math.round(DARK.hp * (POWER[M.m.o.difficulty] || 1)); Object.assign(this, { kind: 'dark', id: ++M.m.uid, M, r: M.m.rng.fork('dark' + M.m.uid), hp, maxHp: hp, hit: 0, down: 0, on: false, k: 0, t: 2.2, mv: 0, x: 0, y: 0, z: 0, yaw: 0, see: 0 }); this.set(); }
  get live() { return !this.down; }
  // 공격군 뒤쪽 바닥에 세운다
  set() {
    const M = this.M, r = this.r, L = M.i ? M.prev.o : M.jump || M.base(M.atk), N = G.nav, f0 = Math.min(...M.cur.o.map((f) => M.ax(f))); let b = -1, bs = -1e9; for (let i = 0; i < 26; i++) { const q = r.pick(L), k = N.randomNear(r, q.x, q.y || 0, q.z, 9, 4); if (k < 0) continue; const x = N.px(k), y = N.Y[k], z = N.pz(k); if (G.world.overlap(x, y + 0.5, z, 1.6, 0.8)) continue; const v = -Math.abs(f0 - M.ax({ x }) - 30) * 0.3 + r.next() * 4; if (v > bs) { bs = v; b = k; } } if (b < 0) b = N.nearest(L[0].x, L[0].y || 0, L[0].z); const p = N.pos(b); this.x = p.x; this.y = p.y; this.z = p.z; this.yaw = M.dir > 0 ? -Math.PI / 2 : Math.PI / 2; this.sec = M.i; this.mv = 0; ev.emit('darkSet', this);
  }
  step(dt) {
    const M = this.M; if (this.down) { this.down += dt; this.k = Math.max(0, this.k - dt * 1.4); return this.down < 45; }
    if (this.sec !== M.i && (this.mv += dt) > 5) { this.set(); } this.t -= dt; if (this.t <= 0) { this.on = !this.on; const [a, b] = this.on ? DARK.on : DARK.off; this.t = this.r.range(a, b); ev.emit('dark', this, this.on); } this.k = clamp(this.k + (this.on ? dt * 2.6 : -dt * 1.1), 0, 1);
    // 어둠 속에서는 야시경이 가까운 방어군을 찾아낸다
    if (this.k > 0.6 && (this.see -= dt) <= 0) { this.see = 0.8; const g = M.gunner('dark', '정전 부대'); for (const s of G.soldiers) if (s.alive && s.team === M.def && G.soldiers.some((a) => a.alive && a.team === M.atk && near2(a.pos, s.pos) < 21)) { s.spotted = Math.max(s.spotted, G.time + 1.1); M.m.spotBy.set(s.id, g); } }
    return true;
  }
  ray(x, y, z, dx, dy, dz, max) { if (this.down) return null; const px = this.x - x, py = this.y + 0.9 - y, pz = this.z - z, t = px * dx + py * dy + pz * dz; return t > 0 && t < max && px * px + py * py + pz * pz - t * t < 0.72 ? { t: Math.max(0, t - 0.4) } : null; }
  take(b, h, dx, dy, dz) { const mine = b.s.team === this.M.atk; ev.emit('armorHit', b.s, { x: b.x + dx * h.t, y: b.y + dy * h.t, z: b.z + dz * h.t }, !mine, dx, dy, dz); if (mine) return; b.s.stHits = (b.s.stHits || 0) + 1; this.hurt(this.M.m.combat.dmgAt(b.S, b.dist + h.t) * b.s.mod.dmg * (b.s.isPlayer ? 1 : 0.5), b.s); }
  boom(x, y, z, r, dmg, s) { if (this.down || !s || s.team !== this.M.def) return; const d = Math.hypot(x - this.x, y - this.y - 0.8, z - this.z); if (d < r) this.hurt(dmg * 2 * (1 - (d / r) * 0.7), s); }
  hurt(a, s) { if (this.down) return; this.hp -= a; this.hit = G.time; if (this.hp > 0) return; this.hp = 0; this.down = 1e-3; this.on = false; ev.emit('explode', this.x, this.y + 0.9, this.z, 4, 'flak'); ev.emit('deepBoom', this); if (s) this.M.m.award(s, 500, '교란기 파괴', 'op'); this.M.lostCraft('darkDown', s); }
  near(p) { const d = near2(this, p); return this.down || d > 46 ? null : { x: this.x, y: this.y + 1, z: this.z, drone: true, d }; }
  bars() { return this.down ? null : { n: '전력 교란기', w: '적진 뒤에 있습니다. 부수면 불이 돌아옵니다', k: this.hp / this.maxHp, hit: G.time - this.hit < 0.12 }; }
}

// ── 무인 전투 로봇 ── 무릎 높이의 궤도 로봇이 줄지어 굴러와 기관총을 쏜다. 앞은 장갑이라 단단하고, 뒤의 전지가 약하다
export const ROBOT = { r: 0.6, v: 2.9, hp: 300, eye: 0.95 };
export class Robots {
  static make(M) { return new Robots(M); }
  constructor(M) { const k = M.per / 16, late = M.bat >= M.bats; this.kind = 'bot'; this.M = M; this.r = M.m.rng.fork('robots' + M.m.uid); this.stock = this.maxHp = Math.round((late ? 16 : 13) * k + 1); this.wave = Math.round((late ? 7 : 6) * k + 1); this.L = []; this.cool = 0.6; this.n = 0; this.hit = 0; this.down = 0; }
  get hp() { return this.stock + this.L.reduce((a, d) => a + (d.down ? 0 : 1), 0); } get live() { return this.hp > 0; }
  add(o) { this.stock += o.stock; this.maxHp = Math.max(this.maxHp, this.hp); this.wave += 2; for (const d of o.L) this.L.push(d); }
  launch(n) {
    const M = this.M, r = this.r, N = G.nav, hp = Math.round(ROBOT.hp * (POWER[M.m.o.difficulty] || 1)), b = M.i ? M.prev.o : M.jump || M.base(M.atk); for (let i = 0; i < n && this.stock > 0; i++) { let p = null; for (let j = 0; j < 14 && !p; j++) { const c = r.pick(b), k = N.randomNear(r, c.x, c.y || 0, c.z, 8, 5); if (k < 0) continue; const q = N.pos(k); if (G.world.overlap(q.x, q.y + 0.4, q.z, 0.8, 0.5) || this.L.some((d) => near2(d, q) < 1.5)) continue; p = q; } if (!p) continue; this.stock--; this.L.push({ id: ++this.n, x: p.x, y: p.y, z: p.z, yaw: M.dir > 0 ? -Math.PI / 2 : Math.PI / 2, ty: 0, gp: 0, v: 0, run: 0, hp, maxHp: hp, hit: 0, down: 0, tgt: null, see: r.next() * 0.4, mg: 0, mgT: r.range(0.4, 1.4), mgN: 0, path: null, pi: 0, ask: r.next() * 0.6, stuck: 0, f: null }); const d = this.L[this.L.length - 1]; d.ty = d.yaw; } ev.emit('robots', this);
  }
  step(dt) {
    const M = this.M, live = this.L.reduce((a, d) => a + (d.down ? 0 : 1), 0); this.cool -= dt; if (this.stock > 0 && this.cool <= 0 && (live < this.wave * 0.5 || !this.n) && (M.phase === 'fight' || !this.n)) { this.launch(this.wave); this.cool = this.r.range(8, 12); }
    for (let i = this.L.length - 1; i >= 0; i--) if (!this.move(this.L[i], dt)) this.L.splice(i, 1); return this.stock > 0 || this.L.length > 0;
  }
  move(d, dt) {
    const M = this.M, r = this.r, W = G.world; if (d.down) { d.down += dt; return d.down < 38; } const ey = d.y + ROBOT.eye;
    if ((d.see -= dt) <= 0) { d.see = 0.42; d.tgt = M.phase === 'fight' ? pick(M, d.x, ey, d.z, 42, d.tgt, (s) => this.L.some((o) => o !== d && !o.down && o.tgt === s)) : null; }
    const T = d.tgt && d.tgt.alive ? d.tgt : null, near = T ? near2(T.pos, d) : 99; let on = false; if (T) { const a = wrapPi(Math.atan2(-(T.pos.x - d.x), -(T.pos.z - d.z)) - d.ty); d.ty = wrapPi(d.ty + clamp(a, -2.4 * dt, 2.4 * dt)); d.gp += clamp(clamp(Math.atan2(T.pos.y + 1 - ey, near), -0.5, 0.6) - d.gp, -2 * dt, 2 * dt); on = Math.abs(a) < 0.1; } else { d.ty = wrapPi(d.ty + clamp(wrapPi(d.yaw - d.ty), -1.6 * dt, 1.6 * dt)); d.gp *= 1 - Math.min(1, dt * 3); }
    // 길 따라 구르기. 쏠 상대가 가까우면 멈춰서 쏜다
    if (!d.f || !M.cur.o.includes(d.f) || (d.f.own === M.atk && M.cur.o.some((f) => f.own === M.def))) { const L = M.cur.o.filter((f) => f.own === M.def); d.f = r.pick(L.length ? L : M.cur.o); d.path = null; d.ask = 0; }
    if (M.phase === 'fight' && !d.path && (d.ask -= dt) <= 0) { d.ask = 1.6; const k = G.nav.nearest(d.x, d.y + 0.2, d.z), g = G.nav.randomNear(r, d.f.x, d.f.y, d.f.z, d.f.r * 0.9, 4); if (k >= 0 && g >= 0) G.nav.request(G.nav.pos(k), G.nav.pos(g), d.id * 37 + 5, (P) => { if (P && P.length) { d.path = P; d.pi = 0; d.stuck = 0; } }); }
    const P = d.path; let want = 0; if (P) { while (d.pi < P.length && hypot2(P[d.pi].x - d.x, P[d.pi].z - d.z) < 0.7) d.pi++; const q = P[d.pi]; if (!q) d.path = null; else if (!(T && near < 17) && M.phase === 'fight') { const a = wrapPi(Math.atan2(-(q.x - d.x), -(q.z - d.z)) - d.yaw); d.yaw = wrapPi(d.yaw + clamp(a, -3 * dt, 3 * dt)); want = Math.abs(a) < 0.5 ? ROBOT.v * (T ? 0.6 : 1) : 0; } }
    d.v += clamp(want - d.v, -6 * dt, 4 * dt); let vx = -Math.sin(d.yaw) * d.v, vz = -Math.cos(d.yaw) * d.v; for (const o of this.L) if (o !== d) { const ex = d.x - o.x, ez = d.z - o.z, e = Math.hypot(ex, ez); if (e < 1.35 && e > 1e-3 && Math.abs(o.y - d.y) < 1) { vx += (ex / e) * 1.6; vz += (ez / e) * 1.6; } }
    if (vx || vz) { const hit = (x, z) => W.overlap(x, d.y + 0.42, z, 0.7, 0.4), nx = d.x + vx * dt, nz = d.z + vz * dt; let mv = true; if (!hit(nx, nz)) { d.x = nx; d.z = nz; } else if (!hit(nx, d.z)) d.x = nx; else if (!hit(d.x, nz)) d.z = nz; else mv = false; if (want && (!mv || (d.lx !== undefined && hypot2(d.x - d.lx, d.z - d.lz) < want * dt * 0.25))) { d.stuck += dt; if (d.stuck > 1.2) { d.stuck = 0; d.path = null; d.ask = 0.2; d.yaw += r.range(-1, 1); const k = G.nav.nearest(d.x, d.y + 0.2, d.z); if (k >= 0 && hypot2(G.nav.px(k) - d.x, G.nav.pz(k) - d.z) < 1.2) { d.x = G.nav.px(k); d.z = G.nav.pz(k); } } } else d.stuck = Math.max(0, d.stuck - dt); d.lx = d.x; d.lz = d.z; const h = W.floorBelow(d.x, d.y + 0.85, d.z, 2.5); if (h > -50) d.y += clamp(h - d.y, -5 * dt, 3.4 * dt); d.run += d.v * dt; }
    d.mgT -= dt; if (d.mgT <= 0) { if (d.mg) { d.mg = 0; d.mgT = r.range(0.7, 1.5); } else if (on && M.phase === 'fight') { d.mg = 1; d.mgT = r.range(0.6, 1.1); d.mgN = 0; } else d.mgT = 0.25; }
    if (d.mg && T && (d.mgN -= dt) <= 0) { d.mgN = 0.1; const c = Math.cos(d.ty), n = Math.sin(d.ty), q = { x: d.x - n * 0.75, y: ey + 0.03 + Math.sin(d.gp) * 0.75, z: d.z - c * 0.75 }; burst(M, r, BG, '무인 전투 로봇', q, T, 0.042); ev.emit('deepMg', d, q); } return true;
  }
  ray(x, y, z, dx, dy, dz, max) { let best = null; for (const d of this.L) { if (d.down) continue; const px = d.x - x, py = d.y + 0.62 - y, pz = d.z - z, t = px * dx + py * dy + pz * dz; if (t < 0 || t > max || (best && t > best.t)) continue; if (px * px + py * py + pz * pz - t * t < ROBOT.r * ROBOT.r) best = { t: Math.max(0, t - 0.35), d }; } return best; }
  take(b, h, dx, dy, dz) { const mine = b.s.team === this.M.atk, d = h.d, back = -Math.sin(d.yaw) * dx - Math.cos(d.yaw) * dz > 0.35; ev.emit('armorHit', b.s, { x: b.x + dx * h.t, y: b.y + dy * h.t, z: b.z + dz * h.t }, back && !mine, dx, dy, dz); if (mine) return; b.s.stHits = (b.s.stHits || 0) + 1; this.hurt(d, this.M.m.combat.dmgAt(b.S, b.dist + h.t) * b.s.mod.dmg * (back ? 1.7 : 0.85), b.s); }
  hurt(d, a, s) { if (d.down) return; d.hp -= a; d.hit = this.hit = G.time; if (d.hp > 0) return; d.down = 1e-3; d.mg = 0; this.M.m.award(s, 60, '로봇 파괴', 'op'); ev.emit('robotBoom', d); if (this.hp <= 0) this.M.lostCraft('botDown', s); }
  boom(x, y, z, r, dmg, s) { if (!s || s.team !== this.M.def) return; for (const d of this.L) { const l = Math.hypot(d.x - x, d.y + 0.6 - y, d.z - z); if (!d.down && l < r) this.hurt(d, dmg * 1.5 * (1 - (l / r) * 0.6), s); } }
  near(p) { let b = null, bd = 40; for (const d of this.L) { if (d.down) continue; const l = near2(d, p) + Math.abs(d.y - p.y) * 2; if (l < bd) { bd = l; b = d; } } return b ? { x: b.x, y: b.y + 0.7, z: b.z, drone: true, d: bd } : null; }
  bars() { const n = this.hp; return n ? { n: `무인 로봇 쇠쥐 · ${n}대`, w: '뒤쪽 전지가 약점', k: n / this.maxHp, hit: G.time - this.hit < 0.12 } : null; }
}
export const DEEP = { bore: Bore, dark: Jammer, bot: Robots };

// ── 화염 돌격대와 방패 돌격대 ── 병사가 입고 나오는 장비. cap 은 한꺼번에 나올 수 있는 비율, n 은 대대에 딸려 오는 비율
export const SQUAD = {
  flame: { n: 1, cap: 0.4, hp: 320, mv: 1.08, vnt: 7, lo: { primary: 'flamer', secondary: 'g18', grenade: 'frag', att: {}, camo: {} } },
  shield: { n: 1.15, cap: 0.5, hp: 115, sh: 430, mv: 1.12, vnt: 4, lo: { primary: 'uzi', secondary: 'g18', grenade: 'smoke', att: {}, camo: {} } },
};
// 방패가 막는 공격인가: 바라보는 쪽에서 온 것만, 무릎 아래는 드러나 있다
export function blocked(v, i) { return v.sh > 0 && i.dx !== undefined && i.wep !== 'fall' && -Math.sin(v.yaw) * i.dx - Math.cos(v.yaw) * i.dz < -0.42 && !(i.y !== undefined && i.y < v.pos.y + 0.34); }
// 장비를 걸친 병사가 받는 피해의 비율. 방패가 막은 몫만큼 방패가 약해진다
export function guard(M, v, i, amt, src) {
  if (v.kit === 'flame') { if (i.wep === 'flamer') return 0.15; if (i.boom === undefined && i.part === 1 && i.dx !== undefined && -Math.sin(v.yaw) * i.dx - Math.cos(v.yaw) * i.dz > 0.4) { v.tk -= amt * 0.7; v.weak = G.time; if (v.tk <= 0 && !v.blew) { v.blew = true; const p = v.pos; ev.emit('tankPop', v); if (src && src !== v) M.m.combat.explode(p.x, p.y + 1.1, p.z, 4.6, 150, src, 'fueltank'); return 9; } return 1.1; } return 0.75; }
  if (!blocked(v, i)) return 1; const k = i.boom !== undefined ? 0.4 : i.melee ? 0.35 : 0, S = i.boom !== undefined ? 0.9 : i.wep === 'flamer' ? 0.7 : 1; v.sh -= amt * S; v.shT = G.time; ev.emit('shieldHit', v, src, i); if (v.sh <= 0) { v.sh = 0; ev.emit('shieldBreak', v, src); if (src) M.m.award(src, 50, '방패 파괴', 'bonus'); } return k;
}
// 옮겨붙은 불: 닿은 병사는 잠시 더 타고, 바닥에는 불길이 남는다
export class Fires {
  constructor(M) { this.M = M; this.L = []; this.t = 0; this.n = 0; }
  burn(v, s) { v.burn = 2.1; v.burnS = s; }
  ground(x, y, z, s) { if (this.L.some((q) => Math.hypot(q.x - x, q.y - y, q.z - z) < 1.1)) return; this.L.push({ id: ++this.n, x, y, z, t: 0, life: 4.6, s }); if (this.L.length > 26) this.L.shift(); }
  step(dt) {
    for (let i = this.L.length - 1; i >= 0; i--) if ((this.L[i].t += dt) > this.L[i].life) this.L.splice(i, 1); let any = false; for (const s of G.soldiers) if (s.burn > 0) { s.burn -= dt; any = true; } if (!any && !this.L.length) return; if ((this.t -= dt) > 0) return; this.t = 0.4;
    for (const s of G.soldiers) { if (!s.alive) continue; let src = s.burn > 0 ? s.burnS : null, a = src ? 6 : 0; if (!s.burn || s.burn <= 0) for (const q of this.L) if (q.s && q.s.team !== s.team && hypot2(q.x - s.pos.x, q.z - s.pos.z) < 1.25 && Math.abs(q.y - s.pos.y) < 1.2) { a = 5; src = q.s; break; } if (a && src && src.team !== s.team) this.M.m.damage(s, a, src, { part: 1, wep: 'flamer', dist: 5, burn: true }); }
  }
}
