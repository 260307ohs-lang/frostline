// 병사: 플레이어와 봇이 완전히 같은 이동/사격 규칙을 쓴다. 입력은 cmd 하나로 통일.
import { G, ev } from '../core/g.js';
import { clamp, clamp01, damp, approach, DEG, wrapPi } from '../core/math.js';
import { MASK, RayHit } from '../engine/physics.js';
import { buildStats, MELEE, NADES } from './weapons.js';
const H = [1.8, 1.25, 0.62], EYE = [1.62, 1.09, 0.4], R = 0.34, GRAV = 15.5;
const rh = new RayHit();
export const newCmd = () => ({ mx: 0, mz: 0, yaw: 0, pitch: 0, stance: 0, jump: false, sprint: false, slide: false, dive: false, lean: 0, fire: false, ads: false, reload: false, melee: false, nade: false, nadePow: 1, slot: -1, mode: false, hold: false, inspect: false, spot: false });
export class WeaponState {
  constructor(id, att, camo) { this.s = buildStats(id, att); this.id = id; this.camo = camo || 'none'; this.ammo = this.s.mag; this.res = this.s.res; this.mode = 0; this.next = 0; this.burst = 0; this.trig = false; this.rl = 0; this.rlDur = 0; this.rlEmpty = false; this.bolt = 0; this.bloom = 0; this.shots = 0; }
  get fireMode() { return this.s.modes[this.mode]; }
}
export class Soldier {
  constructor(id, name, team, rng) {
    this.id = id; this.name = name; this.team = team; this.rng = rng; this.isPlayer = false; this.brain = null; this.rank = 1; this.cls = 'assault';
    this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, y: 0, z: 0 }; this.yaw = 0; this.pitch = 0; this.cmd = newCmd();
    this.alive = false; this.hp = 100; this.k = 0; this.d = 0; this.a = 0; this.score = 0; this.streak = 0; this.caps = 0; this.hs = 0; this.look = 0;
    this.weps = []; this.slot = 0; this.dmgFrom = new Map(); this.maxHp = 100; this.mod = { mv: 1, rl: 1, dmg: 1, rg: 1, rd: 5 }; this.reset();
  }
  reset() {
    this.vel.x = this.vel.y = this.vel.z = 0; this.h = H[0]; this.eyeH = EYE[0]; this.stance = 0; this.proneF = 0; this.lean = 0; this.grounded = true; this.air = 0; this.sprint = false; this.sprintF = 0; this.slideT = 0; this.vault = null; this.ads = 0; this.kp = 0; this.ky = 0; this.kpv = 0; this.kyv = 0; this.supp = 0; this.blind = 0; this.snowed = 0; this.stepD = 0; this.stepS = 0; this.lastHurt = -99; this.lastShot = -99; this.swap = 0; this.buf0 = null; this.melT = 0; this.melHit = false; this.nadeT = 0; this.nadeThrown = false; this.spotted = 0; this.breath = 1; this.holding = false; this.gmat = null; this.speed = 0; this.dmgFrom.clear(); this.killer = null; this.walkPhase = 0; this.inspectT = 0; this.jumpCd = 0; this.spawnT = 0; this.spotCd = 0; this.chute = null;
  }
  equip(lo) {
    this.weps = [new WeaponState(lo.primary, lo.att && lo.att[lo.primary], lo.camo && lo.camo[lo.primary]), new WeaponState(lo.secondary, lo.att && lo.att[lo.secondary], lo.camo && lo.camo[lo.secondary])];
    this.melee = MELEE[lo.melee] || MELEE.knife; this.nadeDef = NADES[lo.grenade] || NADES.frag; this.nades = this.nadeDef.count; this.slot = 0;
  }
  // 들고 있던 무기 한 자리를 바꾼다(보급 상자)
  arm(slot, id) { this.weps[slot] = new WeaponState(id); if (this.slot === slot) { this.swap = 0.45; this.ads = 0; } ev.emit('armed', this, id); }
  spawn(x, y, z, yaw) { this.reset(); this.pos.x = x; this.pos.y = y; this.pos.z = z; this.yaw = this.cmd.yaw = yaw; this.pitch = this.cmd.pitch = 0; this.hp = this.maxHp; this.alive = true; this.spawnT = G.time; this.swap = 0.45; ev.emit('spawn', this); }
  get wep() { return this.weps[this.slot]; }
  eye(o) { const s = this.leanOff * 1; const c = Math.cos(this.yaw), n = Math.sin(this.yaw); o.x = this.pos.x + c * s; o.y = this.pos.y + this.eyeH + this.stepS - Math.abs(this.lean) * 0.05; o.z = this.pos.z - n * s; return o; }
  get leanOff() { return this.lean * 0.42 * (1 - this.proneF); }
  aimDir(o) { const y = this.yaw + this.ky, p = clamp(this.pitch + this.kp, -1.54, 1.54), c = Math.cos(p); o.x = -Math.sin(y) * c; o.y = Math.sin(p); o.z = -Math.cos(y) * c; return o; }
  // 판정용 골격 포인트
  body(B) {
    const f = this.proneF, c = Math.cos(this.yaw), n = Math.sin(this.yaw), fx = -n, fz = -c, L = this.lean * (1 - f), p = this.pos, h = this.h, s = this.stepS;
    const cr = clamp01((H[0] - h) / (H[0] - H[1]));
    const set = (i, y, fw, sd) => { B[i] = p.x + fx * fw + c * sd; B[i + 1] = p.y + y + s; B[i + 2] = p.z + fz * fw - n * sd; };
    const mix = (a, b) => a + (b - a) * f;
    set(0, mix(h - 0.14, 0.34), mix(0.03, 0.12), L * 0.42); set(3, mix(h - 0.38, 0.28), mix(0, -0.1), L * 0.28); set(6, mix(h * (0.5 - 0.06 * cr), 0.2), mix(-0.05 * cr, -0.68), L * 0.05); set(9, mix(0.12, 0.12), mix(0, -1.42), 0);
    return B;
  }
  // 총알 선분과 신체 판정. part: 0 머리 1 몸통 2 다리
  hitTest(ox, oy, oz, dx, dy, dz, max) {
    const px = this.pos.x - ox, py = this.pos.y + 0.9 - oy, pz = this.pos.z - oz, t = clamp(px * dx + py * dy + pz * dz, 0, max);
    const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, G1 = this.big || 1, K = G1 > 1 ? 1.32 : 1; if (ex * ex + ey * ey + ez * ez > 3.2 * G1) return null;
    const B = this.body(_B); if (G1 > 1) for (let i = 0; i < 12; i += 3) { B[i] = this.pos.x + (B[i] - this.pos.x) * G1; B[i + 1] = this.pos.y + (B[i + 1] - this.pos.y) * G1; B[i + 2] = this.pos.z + (B[i + 2] - this.pos.z) * G1; } let best = null, bt = max;
    const h = raySphere(ox, oy, oz, dx, dy, dz, B[0], B[1], B[2], 0.175 * K); if (h >= 0 && h < bt) { bt = h; best = 0; }
    const a = rayCaps(ox, oy, oz, dx, dy, dz, B[3], B[4], B[5], B[6], B[7], B[8], 0.27 * K); if (a >= 0 && a < bt - (best === 0 ? 0.12 : 0)) { bt = a; best = 1; }
    const l = rayCaps(ox, oy, oz, dx, dy, dz, B[6], B[7], B[8], B[9], B[10], B[11], 0.2 * K); if (l >= 0 && l < bt) { bt = l; best = 2; }
    if (best === null) return null; _H.t = bt; _H.part = best; return _H;
  }
  step(dt) {
    const c = this.cmd, w = G.world, p = this.pos, v = this.vel; if (!this.alive) return;
    this.yaw = wrapPi(c.yaw); this.pitch = clamp(c.pitch, -1.5, 1.5);
    this.jumpCd -= dt; this.supp = Math.max(0, this.supp - dt * 0.55); this.blind = Math.max(0, this.blind - dt); this.snowed = Math.max(0, this.snowed - dt * 0.35); this.spotCd -= dt;
    this.stepS = damp(this.stepS, 0, 14, dt);
    // 넘기(파쿠르) 중
    if (this.vault) { const q = this.vault; q.t += dt; const t = clamp01(q.t / q.d), up = clamp01(t * 1.6), fw = clamp01((t - 0.35) / 0.65); p.x = q.x0 + (q.x1 - q.x0) * fw * fw * (3 - 2 * fw); p.z = q.z0 + (q.z1 - q.z0) * fw * fw * (3 - 2 * fw); /* 낮은 쪽으로 넘을 때는 앞으로 나간 만큼만 내려가고, 비탈을 파고들지 않는다 */ p.y = Math.max(q.y0 + (q.y1 - q.y0) * (q.y1 < q.y0 ? fw * fw : 1 - (1 - up) * (1 - up)), w.height(p.x, p.z)); if (t >= 1) { this.vault = null; v.x = q.dx * 3.6; v.z = q.dz * 3.6; v.y = 0; w.resolve(p, this.h, R, v); } this.ads = approach(this.ads, 0, dt * 6); this._weapon(dt); return; }
    if (this.chute) return this._fall(dt);
    // 자세
    let st = c.stance; const moving = Math.abs(c.mx) + Math.abs(c.mz) > 0.1;
    if (this.suit || this.sh > 0) { c.slide = c.dive = false; if (this.isBot) c.sprint = false; } if (c.slide && this.grounded && this.slideT <= 0 && this.speed > 4.6 && this.stance === 0) { this.slideT = 1.15; const s = Math.max(this.speed, 5) , k = Math.min(9.2, s + 2.6) / s; v.x *= k; v.z *= k; ev.emit('slide', this); }
    if (c.dive && this.grounded && this.speed > 4.6 && this.stance !== 2) { const s = this.speed, k = 8 / s; v.x *= k; v.z *= k; v.y = 3.1; this.grounded = false; this.air = 0.01; st = 2; ev.emit('dive', this); }
    if (this.slideT > 0) { this.slideT -= dt; st = 1; if (this.speed < 2.6 || !this.grounded) this.slideT = 0; }
    if (st < this.stance && w.overlap(p.x, p.y + 0.06, p.z, H[st] - 0.06, R - 0.04)) st = this.stance; // 머리 위가 막혀 있으면 못 일어남
    if (st !== this.stance) { this.stance = st; ev.emit('stance', this, st); }
    this.h = damp(this.h, H[st], st === 2 || this.h < 1 ? 7 : 11, dt); this.eyeH = damp(this.eyeH, EYE[st], st === 2 || this.eyeH < 0.8 ? 7 : 11, dt); this.proneF = damp(this.proneF, st === 2 ? 1 : 0, 8, dt);
    // 기울이기(벽에 막히면 덜)
    let L = clamp(c.lean, -1, 1); if (this.sprint || st === 2) L = 0; if (L) { const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), sg = Math.sign(L); if (w.raycast(p.x, p.y + this.eyeH, p.z, cy * sg, 0, -sy * sg, 0.62, MASK.MOVE, rh)) L = sg * Math.max(0, (rh.t - 0.2) / 0.42); }
    this.lean = damp(this.lean, L, 12, dt);
    // 이동
    const W = this.wep, busy = W && (W.rl > 0); this.sprint = c.sprint && c.mz > 0.35 && st === 0 && this.slideT <= 0 && !c.ads && !(c.fire && this.grounded) && this.nadeT <= 0; if (this.sprint && this.speed < 1) this.sprintF = Math.min(this.sprintF, 0.3);
    this.sprintF = approach(this.sprintF, this.sprint && this.speed > 3 ? 1 : 0, dt * 5);
    let sp = st === 2 ? 0.95 : st === 1 ? 2.35 : this.sprint ? 6.7 : 4.3; sp *= (W ? W.s.move : 1) * this.mod.mv * (1 - this.ads * 0.42) * (busy ? 0.95 : 1); if (c.mz < 0) sp *= 0.8;
    let mx = c.mx, mz = c.mz; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), wx = (cy * mx - sy * mz) * sp, wz = (-sy * mx - cy * mz) * sp;
    const ice = this.grounded && this.gmat && this.gmat.step === 'ice';
    if (this.slideT > 0) { const f = Math.max(0, 1 - dt * (ice ? 0.35 : 1.25)); v.x = v.x * f + wx * dt * 0.8; v.z = v.z * f + wz * dt * 0.8; if (!this.gcol) { w.normal(p.x, p.z, _n); v.x += _n.x * dt * 12; v.z += _n.z * dt * 12; } }
    else { const k = this.grounded ? (ice ? (moving ? 2.6 : 1.1) : moving ? 11 : 13) : 1.5; const a = 1 - Math.exp(-k * dt); if (this.grounded || moving) { v.x += (wx - v.x) * a; v.z += (wz - v.z) * a; } }
    // 점프 / 넘기
    if (c.jump && this.jumpCd <= 0) {
      if (this._tryVault(-sy * Math.max(0.01, mz) + cy * mx, -cy * Math.max(0.01, mz) - sy * mx)) { this.jumpCd = 0.4; return; }
      if (this.grounded && st !== 2) { v.y = 5.75; this.grounded = false; this.air = 0.01; this.jumpCd = 0.35; if (this.slideT > 0) { this.slideT = 0; } ev.emit('jump', this); }
      else if (st === 2 && this.grounded) this.jumpCd = 0.3;
    }
    v.y -= GRAV * dt; if (v.y < -40) v.y = -40;
    const vy0 = v.y, wasG = this.grounded; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    const rr = st === 2 ? 0.3 : R, C = w.resolve(p, Math.max(this.h, rr * 2 + 0.02), rr, v);
    // 낮은 턱 오르기
    if (C.wall && C.wcol && (wasG || C.ground) && C.wcol.upright && moving) { const top = C.wcol.y1, dh = top - p.y; if (dh > 0.02 && dh <= 0.56) { const nx = p.x - C.wnx * 0.16, nz = p.z - C.wnz * 0.16; if (!w.overlap(nx, top + 0.03, nz, this.h - 0.05, R - 0.03)) { p.x = nx; p.z = nz; p.y = top + 0.005; this.stepS -= dh; C.ground = true; C.gmat = C.wcol.mat; C.gcol = C.wcol; if (v.y < 0) v.y = 0; } } }
    if (C.ground) { if (!this.grounded && this.air > 0.12) { const hard = -vy0; ev.emit('land', this, hard); if (hard > 11.5) G.match && G.match.damage(this, (hard - 11.5) * 11, null, { part: 2, wep: 'fall' }); } this.grounded = true; this.air = 0; this.gmat = C.gmat; this.gcol = C.gcol; }
    else {
      // 내리막/계단에서 붙어 다니기
      let snap = false; if (wasG && v.y <= 0.01 && this.jumpCd < 0.2) { const f = w.floorBelow(p.x, p.y + 0.12, p.z, 0.52); if (f > -1e8 && p.y - f > 0) { this.stepS += Math.min(0.4, p.y - f) * 0.7; p.y = f; v.y = 0; snap = true; } }
      if (!snap) { this.grounded = false; this.air += dt; }
    }
    const M = G.map; if (M) { const bx = M.bx - 0.5, bz = M.bz - 0.5; if (p.x > bx) { p.x = bx; v.x = Math.min(0, v.x); } if (p.x < -bx) { p.x = -bx; v.x = Math.max(0, v.x); } if (p.z > bz) { p.z = bz; v.z = Math.min(0, v.z); } if (p.z < -bz) { p.z = -bz; v.z = Math.max(0, v.z); } }
    this.speed = Math.hypot(v.x, v.z);
    if (this.grounded && this.slideT <= 0) { const d = this.speed * dt; this.stepD += d; this.walkPhase += d; const len = this.sprint ? 2.35 : st === 2 ? 1.4 : st === 1 ? 1.7 : 1.75; if (this.stepD > len) { this.stepD = 0; this.ftS = !this.ftS; ev.emit('step', this, this.gmat ? this.gmat.step : 'snow', this.sprint ? 1 : st === 0 ? (this.ads > 0.5 ? 0.35 : 0.6) : 0.18); } }
    // 체력 재생
    if (G.time - this.lastHurt > this.mod.rd && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + dt * 14 * this.mod.rg);
    this._weapon(dt);
  }
  // ── 낙하산 ── 자유 낙하 → 펴짐(높이 at 이하이거나 점프) → 방향 조종 → 착지
  jump(o) { this.chute = { t: 0, open: 0, at: 21, alt: 99, ...o }; this.grounded = false; this.air = 1; this.vel.x = o.vx || 0; this.vel.z = o.vz || 0; this.vel.y = -1; ev.emit('jumpOut', this); }
  _fall(dt) {
    const q = this.chute, c = this.cmd, w = G.world, p = this.pos, v = this.vel, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), M = G.map; q.t += dt; this.stance = 0; this.h = damp(this.h, H[0], 11, dt); this.eyeH = damp(this.eyeH, EYE[0], 11, dt); this.proneF = this.lean = this.slideT = 0; this.sprint = false; this.sprintF = approach(this.sprintF, 0, dt * 5); this.grounded = false; this.air = 1;
    q.alt = p.y - Math.max(w.height(p.x, p.z), w.floorBelow(p.x, p.y + 0.4, p.z, 90)); if (!q.open && ((c.jump && q.t > 0.4) || q.alt < q.at || q.t > 5)) { q.open = q.t; ev.emit('chute', this); }
    let mx = c.mx, mz = c.mz; const ml = Math.hypot(mx, mz), sp = q.open ? 7.2 : 10, k = 1 - Math.exp(-(q.open ? 1.8 : 1.1) * dt); if (ml > 1) { mx /= ml; mz /= ml; } v.x += ((cy * mx - sy * mz) * sp - v.x) * k; v.z += ((-sy * mx - cy * mz) * sp - v.z) * k; if (q.open) v.y += ((q.alt < 3.5 ? -4.2 : -6.4) - v.y) * (1 - Math.exp(-4.4 * dt)); else v.y = Math.max(-27, v.y - GRAV * dt);
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; const C = w.resolve(p, this.h, R, v); if (M) { const bx = M.bx - 0.5, bz = M.bz - 0.5; if (Math.abs(p.x) > bx) { p.x = Math.sign(p.x) * bx; v.x = 0; } if (Math.abs(p.z) > bz) { p.z = Math.sign(p.z) * bz; v.z = 0; } } this.speed = 0;
    if (C.ground) { this.chute = null; this.grounded = true; this.air = 0; this.gmat = C.gmat; this.gcol = C.gcol; v.y = 0; ev.emit('land', this, 7); ev.emit('chuteOff', this); if (G.mode && G.mode.landed) G.mode.landed(this); } else if (!q.open) c.fire = c.ads = c.melee = c.nade = false; this._weapon(dt);
  }
  _tryVault(dx, dz) {
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const w = G.world, p = this.pos;
    if (this.air > 0.9 || this.stance === 2) return false;
    let hit = w.raycast(p.x, p.y + 0.62, p.z, dx, 0, dz, 0.95, MASK.MOVE, rh); if (!hit) hit = w.raycast(p.x, p.y + 1.15, p.z, dx, 0, dz, 0.95, MASK.MOVE, rh); if (!hit || rh.terrain || Math.abs(rh.ny) > 0.5) return false;
    if (rh.col && rh.col.noVault) return false;
    const T = rh.t; if (w.raycast(p.x, p.y + 1.45, p.z, dx, 0, dz, T + 0.55, MASK.MOVE, rh) && rh.col && rh.col.breakable && rh.col.onHit) rh.col.onHit(rh.col, null, 50); rh.t = T; // 창틀을 넘을 때 유리를 깬다
    const ax = p.x + dx * (rh.t + 0.22), az = p.z + dz * (rh.t + 0.22), y0 = p.y + 2.2; if (!w.raycast(ax, y0, az, 0, -1, 0, 1.75, MASK.MOVE, rh) || rh.ny < 0.7) return false;
    const top = y0 - rh.t, dh = top - p.y; if (dh < 0.45 || dh > 2.05) return false;
    if (w.overlap(p.x, top + 0.03, p.z, 1.02, 0.26) || w.overlap(ax, top + 0.05, az, 1.02, 0.26)) return false; if (w.overlap(ax, top + 0.05, az, 1.8, 0.28)) { this.stance = 1; this.h = 1.02; this.duckT = 0.55; }
    this.vault = { t: 0, d: 0.26 + dh * 0.17, x0: p.x, y0: p.y, z0: p.z, x1: ax, y1: top + 0.01, z1: az, dx, dz }; this.grounded = true; this.air = 0; this.slideT = 0; ev.emit('vault', this, dh); return true;
  }
  // ── 무기 ──
  _weapon(dt) {
    const c = this.cmd, W = this.wep; if (!W) return; const S = W.s;
    // 반동 스프링
    this.kpv += (-150 * this.kp - 19 * this.kpv) * dt; this.kp += this.kpv * dt; this.kyv += (-150 * this.ky - 19 * this.kyv) * dt; this.ky += this.kyv * dt;
    W.bloom = Math.max(0, W.bloom - dt * 5);
    if (this.inspectT > 0) this.inspectT -= dt;
    if (this.swap > 0) this.swap -= dt; if (this.melT > 0) { this.melT -= dt; if (!this.melHit && this.melT < this.melee.t * 0.62) { this.melHit = true; G.match && G.match.meleeHit(this); } }
    if (this.nadeT > 0) { this.nadeT -= dt; if (!this.nadeThrown && this.nadeT < 0.28) { this.nadeThrown = true; this.nades--; G.match && G.match.throwNade(this, c.nadePow); } }
    const busy = this.swap > 0 || this.melT > 0 || this.nadeT > 0;
    // 다른 동작 중에 누른 입력을 잠깐 기억해 두었다가 끝나자마자 실행한다
    const B = this.buf0 || (this.buf0 = { n: 0, r: 0, s: 0, k: -1 }); if (c.nade) B.n = 0.45; if (c.reload) B.r = 0.45; if (c.slot >= 0) { B.s = 0.45; B.k = c.slot; }
    const qN = B.n > 0, qR = B.r > 0, qS = B.s > 0 ? B.k : -1; B.n -= dt; B.r -= dt; B.s -= dt;
    // 조준
    const wantAds = c.ads && !busy && !(W.rl > 0 && !S.shell) && !this.sprint && !this.vault; this.ads = approach(this.ads, wantAds ? 1 : 0, dt / S.adsT);
    this.holding = c.hold && this.ads > 0.9 && this.breath > 0.02; this.breath = clamp01(this.breath + (this.holding ? -dt / 4.5 : dt / 6));
    if (W.bolt > 0) { W.bolt -= dt; }
    if (qS >= 0 && qS !== this.slot && this.weps[qS] && this.melT <= 0 && this.nadeT <= 0) { W.rl = 0; this.slot = qS; B.s = B.r = 0; this.swap = 0.42; this.ads = 0; this.inspectT = 0; ev.emit('swap', this); return; }
    if (c.melee && this.melT <= 0 && this.nadeT <= 0) { W.rl = 0; this.melT = this.melee.t; this.melHit = false; this.inspectT = 0; ev.emit('melee', this); return; }
    if (qN && this.nades > 0 && this.nadeT <= 0 && this.melT <= 0 && this.swap <= 0) { B.n = 0; W.rl = 0; this.nadeT = 0.62; this.nadeThrown = false; this.inspectT = 0; ev.emit('nade', this); return; }
    if (c.mode && !busy && S.modes.length > 1) { W.mode = (W.mode + 1) % S.modes.length; W.burst = 0; ev.emit('firemode', this, W.fireMode); }
    if (c.inspect && !busy && W.rl <= 0 && this.ads < 0.1) { this.inspectT = 3.2; ev.emit('inspect', this); }
    // 재장전
    if (W.rl > 0) {
      W.rl -= dt * this.mod.rl;
      if (S.shell) { if (W.rl <= 0) { W.ammo++; W.res--; ev.emit('shell', this); if (W.ammo < S.mag && W.res > 0 && !c.fire) W.rl = W.rlDur = S.rl; else ev.emit('reloadEnd', this); } }
      else if (W.rl <= 0) { const n = Math.min(S.mag + (W.rlEmpty || S.type === 'revolver' || S.type === 'launcher' || S.mag === 2 || (S.type === 'lmg' && S.modes.length === 1) ? 0 : 1) - W.ammo, W.res); W.ammo += n; W.res -= n; ev.emit('reloadEnd', this); }
    } else if ((qR || (W.ammo === 0 && c.fire && !W.trig)) && W.ammo < S.mag && W.res > 0 && !busy && W.bolt <= 0) { B.r = 0; this.startReload(); }
    // 발사
    const trig = c.fire, press = trig && !W.trig; const mode = W.fireMode;
    if (press && W.ammo === 0 && W.rl <= 0 && !busy) ev.emit('dry', this);
    let want = false; if (mode === 'auto') want = trig; else if (mode === 'burst') { if (press && W.burst <= 0) W.burst = 3; want = W.burst > 0; } else want = press || (trig && W.buf);
    if (press && W.next > G.time && W.next - G.time < 0.12) W.buf = true;
    if (want && S.shell && W.rl > 0 && W.ammo > 0) { W.rl = 0; W.next = Math.max(W.next, G.time + 0.18); ev.emit('reloadEnd', this); }
    W.trig = trig; if (S.spin) { W.sp = clamp01((W.sp || 0) + (trig || this.ads > 0.5 ? dt / S.spin : -dt / 0.9)); if (W.sp < 0.95) want = false; } // 미니건은 총열이 돌아야 나간다
    if (want && !busy && this.sprintF < 0.35 && W.rl <= 0 && W.bolt <= 0 && G.time >= W.next) {
      if (W.ammo > 0) { W.buf = false; this.inspectT = 0; this._fire(W, S); if (W.burst > 0) W.burst--; } else W.burst = 0;
    }
  }
  startReload() { const W = this.wep, S = W.s; W.rlEmpty = W.ammo === 0; W.rl = W.rlDur = S.shell ? S.rl : W.rlEmpty ? S.rle : S.rl; W.burst = 0; this.inspectT = 0; ev.emit('reload', this, W); }
  spreadDeg() {
    const W = this.wep, S = W.s; let hip = S.hip * (this.stance === 1 ? 0.75 : this.stance === 2 ? 0.6 : 1) * (1 + Math.min(1, this.speed / 6) * 0.7) * (this.grounded ? 1 : 2.1) + W.bloom * 0.42;
    if (S.pellets > 1) hip = S.hip; const a = this.ads; return hip * (1 - a) + (S.adsS * (this.grounded ? 1 : 4) + W.bloom * 0.025) * a + this.supp * 0.25;
  }
  _fire(W, S) {
    W.ammo--; W.shots++; const iv = 60 / S.rpm; W.next = (G.time - W.next < iv * 0.6 ? W.next : G.time) + iv; if (W.next < G.time) W.next = G.time + iv; if (W.burst === 1) W.next += 0.1;
    if (S.bolt && W.ammo > 0) W.bolt = S.bolt; this.lastShot = G.time; if (!S.sil) this.shotLoud = G.time;
    const o = this.eye(_o), d = this.aimDir(_d), sp = this.spreadDeg() * DEG, r = this.rng;
    // 조준 방향에 수직인 두 축
    let ux = d.z, uz = -d.x; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul; const vx = -uz * d.y, vy = uz * d.x - ux * d.z, vz = ux * d.y;
    const cx0 = S.pellets > 1 ? r.gauss() * 0.3 * DEG : 0;
    for (let i = 0; i < S.pellets; i++) {
      const a = r.next() * 6.2832, q = Math.sqrt(r.next()) * sp + (i ? cx0 : 0), sx = Math.cos(a) * q, sy = Math.sin(a) * q;
      let bx = d.x + ux * sx + vx * sy, by = d.y + vy * sy, bz = d.z + uz * sx + vz * sy; const l = Math.hypot(bx, by, bz); bx /= l; by /= l; bz /= l;
      G.match.combat.bullet(this, W, o.x, o.y, o.z, bx, by, bz, i);
    }
    const K = S.kick, br = (this.stance === 2 ? 0.6 : this.stance === 1 ? 0.8 : 1) * (this.stance > 0 ? S.proneK : 1) * (1 - this.ads * 0.12), first = W.bloom < 0.1 ? 1.15 : 1;
    const up = K.p * DEG * br * r.range(0.8, 1.2) * first, sd = K.y * DEG * br * r.range(-1, 1); this.kpv += up * 17; this.kyv += sd * 17; this.climbP = up * K.c; this.climbY = sd * K.c; W.bloom = Math.min(6, W.bloom + 1);
    ev.emit('shot', this, W);
  }
}
const _o = { x: 0, y: 0, z: 0 }, _d = { x: 0, y: 0, z: 0 }, _B = new Float64Array(12), _H = { t: 0, part: 1 }, _n = { x: 0, y: 1, z: 0 };
export function raySphere(ox, oy, oz, dx, dy, dz, x, y, z, r) { const lx = x - ox, ly = y - oy, lz = z - oz, t = lx * dx + ly * dy + lz * dz, d2 = lx * lx + ly * ly + lz * lz - t * t; if (d2 > r * r) return -1; const q = t - Math.sqrt(r * r - d2); return q < 0 ? -1 : q; }
export function rayCaps(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, r) {
  // 캡슐-광선 (iq 공식)
  const bax = bx - ax, bay = by - ay, baz = bz - az, oax = ox - ax, oay = oy - ay, oaz = oz - az, baba = bax * bax + bay * bay + baz * baz, bard = bax * dx + bay * dy + baz * dz, baoa = bax * oax + bay * oay + baz * oaz, rdoa = dx * oax + dy * oay + dz * oaz, oaoa = oax * oax + oay * oay + oaz * oaz;
  let a = baba - bard * bard, b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba, h = b * b - a * c;
  if (h >= 0) { const t = (-b - Math.sqrt(h)) / (a || 1e-9), y = baoa + t * bard; if (y > 0 && y < baba) return t < 0 ? -1 : t; const q = y <= 0; const cx = q ? oax : ox - bx, cy = q ? oay : oy - by, cz = q ? oaz : oz - bz; b = dx * cx + dy * cy + dz * cz; c = cx * cx + cy * cy + cz * cz - r * r; h = b * b - c; if (h > 0) { const s = -b - Math.sqrt(h); return s < 0 ? -1 : s; } }
  return -1;
}
export { H as STAND_H, EYE as EYE_H };
