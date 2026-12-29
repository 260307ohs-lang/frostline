// 봇 두뇌: 시야/청각 → 기억 → 표적 선택 → 교전/이동. 결과는 병사의 cmd 로만 나간다.
import { G } from '../core/g.js';
import { clamp, wrapPi, DEG, hypot2, dist2 } from '../core/math.js';
import { MASK } from '../engine/physics.js';
import { TANK } from './armor.js';
export const SKILL = {
  easy:   { react: 0.62, err: 3.4, track: 5.5, turn: 230, fov: 95, see: 0.7, burst: 0.8, lead: 0.4, nade: 0.05, head: 0.05 },
  normal: { react: 0.42, err: 2.1, track: 7.5, turn: 320, fov: 108, see: 1, burst: 1, lead: 0.7, nade: 0.1, head: 0.14 },
  hard:   { react: 0.27, err: 1.25, track: 10.5, turn: 460, fov: 118, see: 1.35, burst: 1.2, lead: 0.9, nade: 0.16, head: 0.28 },
  elite:  { react: 0.18, err: 0.75, track: 14, turn: 620, fov: 126, see: 1.7, burst: 1.35, lead: 1, nade: 0.2, head: 0.45 },
};
const E = { x: 0, y: 0, z: 0 }, T = { x: 0, y: 0, z: 0 };
export class Brain {
  constructor(s, skill, rng) { this.s = s; this.sk = { ...skill }; for (const k of ['react', 'err', 'track']) this.sk[k] *= rng.range(0.85, 1.18); this.rng = rng; this.mem = new Map(); this.aggr = rng.range(0.25, 0.95); this.routeSeed = rng.int(1, 9999); this.onSpawn(); }
  onSpawn() {
    this.tgt = null; this.path = null; this.pi = 0; this.goal = null; this.req = null; this.nextSense = G.time + this.rng.next() * 0.2; this.nextGoal = 0; this.ex = 0; this.ey = 0; this.seenT = 0; this.burstT = 0; this.restT = 0; this.strafe = this.rng.sign(); this.strafeT = 0; this.cover = null; this.coverT = 0; this.heard = null; this.stuckT = 0; this.stuckN = 0; this.lx = this.s.pos.x; this.lz = this.s.pos.z; this.chk = G.time + 1; this.stance = 0; this.nadeAt = null; this.mem.clear(); this.hold = null; this.lastPress = 0; this.side = 0; this.headAim = false; this.scanT = 0; this.scan = 0; this.waitPath = 0; this.nadeCd = G.time + this.rng.range(4, 14); this.jumpT = 0; this.dashT = 0; this.dashEnd = 0; this.dash = false; this.dead = 0; this.failN = 0; this.aimY = this.s.yaw; this.aimP = 0; this.spotCd = 0;
  }
  onShotAt(src) { if (!src || !src.alive) return; const m = this._m(src); if (m.vis) return; m.t = G.time; m.x = src.pos.x + this.rng.gauss() * 3; m.y = src.pos.y; m.z = src.pos.z + this.rng.gauss() * 3; m.aw = Math.max(m.aw, 0.55); if (!this.tgt) this.heard = { x: m.x, y: m.y + 1.4, z: m.z, t: G.time, hot: true }; }
  onHurt(src) { this.onShotAt(src); if (src && src.alive) this._m(src).aw = Math.max(this._m(src).aw, 0.8); }
  _m(e) { let m = this.mem.get(e.id); if (!m) { m = { e, aw: 0, vis: false, t: -99, x: 0, y: 0, z: 0, seen: -99 }; this.mem.set(e.id, m); } return m; }
  sense(dt) {
    const s = this.s, W = G.world, now = G.time; s.eye(E); const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), half = Math.cos((this.sk.fov / 2) * DEG), FL = G.match.flares, dark = FL && FL.night, far = Math.min(G.map.sight || 110, 130) * G.wx.see * (G.mode && G.mode.dim ? G.mode.dim(s) : 1); this.blindNow = s.blind > 0.6;
    for (const e of G.soldiers) {
      if (e.team === s.team || e === s) continue; const m = this._m(e); if (!e.alive) { m.vis = false; m.aw = 0; m.t = -99; continue; }
      const dx = e.pos.x - s.pos.x, dz = e.pos.z - s.pos.z, d = hypot2(dx, dz); let vis = false;
      if (d < (dark ? FL.see(e, far) : far) && !this.blindNow) {
        const dot = d > 0.1 ? (dx * fx + dz * fz) / d : 1; if (dot > half || (d < 4 && e.speed > 3)) {
          const hy = e.pos.y + e.h - 0.16, cy = e.pos.y + e.h * 0.62;
          vis = !W.blocked(E.x, E.y, E.z, e.pos.x, hy, e.pos.z, MASK.SIGHT) || !W.blocked(E.x, E.y, E.z, e.pos.x, cy, e.pos.z, MASK.SIGHT);
          if (vis && G.match.combat.smokes.length && G.match.combat.smokeBlocks(E.x, E.y, E.z, e.pos.x, cy, e.pos.z)) vis = false;
          if (vis) { const c = dot > 0.94 ? 1.5 : 0.75; m.aw += ((dt * this.sk.see * c * (now - e.lastShot < 1 ? 2.2 : 1) * (e.stance === 2 ? 0.45 : e.stance === 1 ? 0.75 : 1) * (e.speed > 3 ? 1.35 : 1) * (e.chute ? 0.65 : 1)) * 26) / (4 + d) ; }
        }
      }
      if (!vis && e.spotted > now && G.match.spotTeam(e) !== e.team) { m.t = now; m.x = e.pos.x; m.y = e.pos.y; m.z = e.pos.z; }
      if (vis && m.aw >= 1) { if (!m.vis) { m.since = now; } m.vis = true; m.aw = 1.4; m.t = m.seen = now; m.x = e.pos.x; m.y = e.pos.y; m.z = e.pos.z; m.d = d; }
      else { m.vis = false; m.aw = Math.max(0, m.aw - dt * (vis ? 0 : 0.25)); }
    }
  }
  pick() {
    let b = null, bs = -1e9; const s = this.s; for (const m of this.mem.values()) { if (!m.vis || !m.e.alive) continue; let v = -m.d + (m.e === (this.tgt && this.tgt.e) ? 12 : 0) + (1 - m.e.hp / m.e.maxHp) * 12 + (G.time - m.e.lastShot < 1 ? 5 : 0) - (m.e.suit ? 9 : m.e.sh > 0 ? 4 : 0); if (s.killer === m.e) v += 3; if (v > bs) { bs = v; b = m; } }
    if (b && b !== this.tgt) { const fresh = !this.tgt || G.time - this.tgt.seen > 1.5; this.seenT = G.time + (fresh ? this.sk.react * this.rng.range(0.8, 1.3) : this.sk.react * 0.45); const a = this.rng.next() * 6.283, k = this.sk.err * (1.6 + b.d / 60) * DEG; this.ex = Math.cos(a) * k * 1.6; this.ey = Math.sin(a) * k; this.headAim = this.rng.chance(this.sk.head); this.tgt = b; }
    if (!b && this.tgt && (G.time - this.tgt.seen > 4.5 || !this.tgt.e.alive)) this.tgt = null;
  }
  setGoal(g, sprint = true) { this.goal = g; if (this.req) this.req.dead = true; this.sprintOk = sprint; this.waitPath = G.time; const me = this.s; const r = (this.req = G.nav.request({ x: me.pos.x, y: me.pos.y, z: me.pos.z }, g, this.routeSeed, (p) => { if (this.req !== r) return; this.req = null; if (!p) { this.failN++; this.goal = null; this.nextGoal = G.time + 0.4; return; } this.path = p; this.pi = this.stuckT > 1 ? 0 : 1; this.failN = 0; })); }
  findCover(tx, ty, tz) {
    const s = this.s, N = G.nav, W = G.world; let best = null, bs = 1e9; for (let i = 0; i < 16; i++) { const k = N.randomNear(this.rng, s.pos.x, s.pos.y, s.pos.z, 9, 2); if (k < 0) continue; const x = N.px(k), y = N.Y[k], z = N.pz(k); if (Math.abs(y - s.pos.y) > 2.2) continue; if (!W.blocked(tx, ty, tz, x, y + 1.0, z, MASK.SIGHT)) continue; const d = hypot2(x - s.pos.x, z - s.pos.z), toward = hypot2(x - tx, z - tz) < 5 ? 8 : 0; const v = d + toward + (W.blocked(tx, ty, tz, x, y + 1.6, z, MASK.SIGHT) ? 1.2 : 0); if (v < bs) { bs = v; best = { x, y, z }; } } return best;
  }
  moveDir(dx, dz, k = 1) { const s = this.s, l = Math.hypot(dx, dz) || 1, c = Math.cos(s.yaw), n = Math.sin(s.yaw); dx /= l; dz /= l; s.cmd.mx = (dx * c - dz * n) * k; s.cmd.mz = (-dx * n - dz * c) * k; }
  canStep(dx, dz, d = 1.1) { const p = this.s.pos; return G.nav.walk(p.x, p.y, p.z, p.x + dx * d, p.y, p.z + dz * d); }
  think(dt) {
    const s = this.s, c = s.cmd, now = G.time, r = this.rng; c.mx = c.mz = 0; c.jump = c.reload = c.melee = c.nade = c.mode = c.slide = c.dive = c.inspect = c.spot = false; c.slot = -1; c.sprint = false; c.lean = 0; c.hold = false; c.nadePow = 1; const wasFire = c.fire; c.fire = false; c.ads = false; if (!s.alive) return;
    if (now >= this.nextSense) { const iv = 0.13; this.sense(iv); this.nextSense = now + iv; this.pick(); }
    if (s.chute) { const q = s.chute, dx = q.tx - s.pos.x, dz = q.tz - s.pos.z, l = Math.hypot(dx, dz), o = l > 3 || !G.mode.threat ? { x: q.tx, z: q.tz } : G.mode.threat(s); if (l > 0.3) this.moveDir(dx, dz, clamp(l / 4, 0, 1)); this.goal = this.path = null; this.nextGoal = now; this.lx = this.lz = 1e6; c.stance = 0; return this._look(Math.atan2(-(o.x - s.pos.x), -(o.z - s.pos.z)), -0.3, 4, dt); }
    const W = s.wep, S = W.s, tg = this.tgt, vis = tg && tg.vis && !this.blindNow; let wy = this.aimY, wp = this.aimP * 0.9, k = this.sk.track * 0.55, st = 0;
    // 무기 관리
    const RK = s.weps[1] && s.weps[1].s.boom ? s.weps[1] : null, use = RK && now > (this.rkT || 0) && s.slot < 2 && (vis ? tg.e.suit && tg.d > 10 && tg.d < 70 : !!this.bigV && !!this.bigV.tank && hypot2(this.bigV.x - s.pos.x, this.bigV.z - s.pos.z) > 11); // 로켓은 육상함, 열차, 슈트에게만 쏜다
    if (RK && s.slot === 1) { if (!use) c.slot = 0; else if (W.ammo === 0 && W.rl <= 0) c.reload = true; } else if (use && W.rl <= 0) c.slot = 1;
    else if (s.slot === 0 && W.ammo === 0 && W.rl <= 0) { if (vis && tg.d < 22 && s.weps[1].ammo > 0 && !RK) c.slot = 1; else c.reload = true; }
    else if (s.slot === 1 && !vis && s.weps[0].ammo + s.weps[0].res > 0 && now - (tg ? tg.seen : -9) > 1.2) c.slot = 0;
    else if (s.slot === 1 && W.ammo === 0) { if (s.weps[0].ammo > 0) c.slot = 0; else c.reload = true; }
    else if (!vis && W.ammo < S.mag * 0.45 && W.res > 0 && now - (tg ? tg.seen : -9) > 0.9) c.reload = true;
    if (s.slot === 0 && W.ammo + W.res === 0 && !RK) c.slot = 1; if (W.res < S.mag * 0.5 && s.isBot !== false) W.res = Math.max(W.res, S.mag); // 봇은 탄약 보급
    if (s.supp > 0.2 || vis) this.scan = 0;
    if (vis && (tg.e.suit || tg.e.sh > 0) && !this.nadeAt && s.nades > 0 && now > this.nadeCd && tg.d > 8 && tg.d < 23 && r.chance(dt * 0.8)) { this.nadeCd = now + r.range(5, 9); this.nadeAt = { x: tg.e.pos.x, z: tg.e.pos.z, p: Math.max(0.12, 0.5 * Math.asin(clamp((13 * tg.d) / 306, 0, 1)) - 0.1), t: now + 0.12, hot: true }; } // 슈트에는 수류탄
    if (vis && !(this.nadeAt && this.nadeAt.hot)) {
      const e = tg.e, d = tg.d; s.eye(E); // 표적 지점 + 리드 + 낙차
      const tof = d / S.vel, hd = this.headAim || (e.stance === 0 && G.world.blocked(E.x, E.y, E.z, e.pos.x, e.pos.y + e.h * 0.6, e.pos.z, MASK.SIGHT)); T.x = e.pos.x + e.vel.x * tof * this.sk.lead + (hd ? e.leanOff * Math.cos(e.yaw) : 0); T.y = e.pos.y + (S.boom ? 0.55 : (hd ? e.h - 0.15 : e.h * 0.66) * (e.big || 1)) + 4.9 * (S.grav === undefined ? 1 : S.grav) * tof * tof; T.z = e.pos.z + e.vel.z * tof * this.sk.lead - (hd ? e.leanOff * Math.sin(e.yaw) : 0);
      // 조준 오차(점점 줄어듦)
      const sg = this.sk.err * DEG * (e.chute ? 1.7 : 1) * (1 + s.supp * 1.5) * (0.55 + Math.min(2, (e.speed / (d + 4)) * 3)), dec = Math.exp(-dt / (0.42 + this.sk.react * 0.8)), nz = Math.sqrt(1 - dec * dec) * sg * 0.62; this.ex = this.ex * dec + r.gauss() * nz; this.ey = this.ey * dec + r.gauss() * nz * 0.7;
      const ty = Math.atan2(-(T.x - E.x), -(T.z - E.z)), tp = Math.atan2(T.y - E.y, hypot2(T.x - E.x, T.z - E.z)); wy = ty + this.ex; wp = tp + this.ey; k = this.sk.track;
      const off = Math.hypot(wrapPi(s.yaw + s.ky - ty) * Math.cos(tp), s.pitch + s.kp - tp), tol = Math.atan2(S.pellets > 1 ? 0.6 : 0.34, d) + (d < 12 ? 2.2 : 0.7) * DEG; const melee = d < 2.0 && r.chance(0.1);
      c.ads = (d > 8 || S.type === 'sniper' || S.type === 'dmr') && s.swap <= 0; if (S.type === 'sniper' && d < 9) c.ads = false; const adsOk = !c.ads || s.ads > 0.85; if (melee && Math.abs(off) < 0.6) c.melee = true;
      if (S.boom) { if (now > this.seenT && off < tol && adsOk && W.ammo > 0 && W.rl <= 0 && s.swap <= 0 && !G.soldiers.some((q) => q.alive && q.team === s.team && hypot2(q.pos.x - e.pos.x, q.pos.z - e.pos.z) < 5)) { c.fire = !wasFire; this.rkT = now + r.range(7, 12); } }
      else if (now > this.seenT && off < tol && adsOk && !(S.reach && d > S.reach)) {
        if (W.fireMode === 'auto' || W.fireMode === 'burst') { if (this.restT < now) { if (this.burstT < now && !wasFire) this.burstT = now + (d < 12 ? 1.4 : d < 30 ? 0.42 : 0.22) * this.sk.burst * r.range(0.7, 1.3); if (now < this.burstT) c.fire = true; else this.restT = now + (d < 12 ? 0.08 : d < 30 ? 0.22 : 0.38) * r.range(0.7, 1.4); } }
        else if (!wasFire && now - this.lastPress > (S.type === 'sniper' ? 0.1 : S.type === 'pistol' ? 0.16 : 0.2 + d * 0.004)) { c.fire = true; this.lastPress = now; }
      }
      // 교전 이동
      if (now > this.strafeT) { this.strafe = r.chance(0.55) ? -this.strafe : this.strafe; this.strafeT = now + r.range(0.45, 1.3); this.side = r.next(); if (r.chance(0.3)) this.strafe = 0; this.stance = d > 26 && r.chance(0.5) ? 1 : 0; }
      if (this.coverT < now && (s.hp < 42 || (W.rl > 0 && d > 7)) ) { this.coverT = now + 2.4; const q = this.findCover(E.x + (T.x - E.x), T.y, T.z); if (q) { this.cover = q; this.setGoal(q); this.coverEnd = now + 4.5; } }
      if (S.reach && d > S.reach * 0.7 && W.rl <= 0) { // 화염방사기: 닿는 거리까지 곧장 달려든다
        this.cover = null; if (!this.req && (now > (this.huntT || 0) || !this.path)) { this.huntT = now + 1.6; this.setGoal({ x: tg.x, y: tg.y, z: tg.z, push: true }); this.nextGoal = now + 5; } this.follow(dt, d > S.reach + 3); if (c.sprint && this.lookX !== undefined) { c.ads = c.fire = false; wy = Math.atan2(-(this.lookX - s.pos.x), -(this.lookZ - s.pos.z)); wp = 0; k = this.sk.track * 0.55; }
      }
      else if (this.cover && now < this.coverEnd) { this.follow(dt, false); if (dist2(s.pos, this.cover) < 0.8) { st = 1; } }
      else if (this.goal && this.goal.push && this.path && !this.stale && this.pi < this.path.length && d > 15 && s.hp > 40 && S.type !== 'sniper') { // 목표가 급하면 쏘다가 달리기를 번갈아 하며 계속 나아간다
        this.cover = null; if (now > this.dashT) { this.dashEnd = now + r.range(1.1, 2.3); this.dashT = this.dashEnd + r.range(1, 2.4); } this.dash = now < this.dashEnd && d > 22 && W.rl <= 0;
        if (this.dash) { c.fire = c.ads = false; } this.follow(dt, this.dash); if (this.dash && this.lookX !== undefined) { wy = Math.atan2(-(this.lookX - s.pos.x), -(this.lookZ - s.pos.z)); wp = 0; k = this.sk.track * 0.55; } this.dash = false;
      }
      else {
        if (this.goal && this.goal.push && !this.req && d > 15 && s.hp > 40 && S.type !== 'sniper' && now > this.nextGoal) { const g = G.mode.goal(s, this); this.nextGoal = now + (g.wait || 6); this.hold = g.hold || 0; this.setGoal(g); this.stale = false; } else if (this.path && !this.req) this.stale = !(this.goal && this.goal.push && this.pi < this.path.length); // 옆걸음으로 길에서 벗어났으면 나중에 길을 다시 찾는다
        this.cover = null; const px = Math.cos(ty), pz = -Math.sin(ty), fx = -Math.sin(ty), fz = -Math.cos(ty); let mx = px * this.strafe, mz = pz * this.strafe; const want = S.type === 'shotgun' || S.type === 'smg' ? 9 : S.type === 'sniper' ? 45 : 20; if (d > want * 1.5 && this.aggr > 0.35) { mx += fx * 0.7; mz += fz * 0.7; } else if (d < want * 0.35 && S.type !== 'shotgun' && S.type !== 'smg') { mx -= fx * 0.5; mz -= fz * 0.5; }
        st = this.stance; if (S.type === 'sniper' && d > 25) { mx *= 0.25; mz *= 0.25; } const l = Math.hypot(mx, mz); if (l > 0.1) { if (this.canStep(mx / l, mz / l)) this.moveDir(mx, mz, clamp(l, 0, 1)); else this.strafe = -this.strafe; }
        if (d < 14 && this.jumpT < now && r.chance(dt * 0.25)) { c.jump = true; this.jumpT = now + 3; }
      }
      if (this.spotCd < now) { c.spot = true; this.spotCd = now + 6; }
    } else {
      // 수류탄
      if (this.nadeAt) { const q = this.nadeAt; s.eye(E); const d = hypot2(q.x - E.x, q.z - E.z); wy = Math.atan2(-(q.x - E.x), -(q.z - E.z)); wp = q.p; k = 14; if (Math.abs(wrapPi(s.yaw - wy)) < 0.06 && Math.abs(s.pitch - wp) < 0.06 && now > q.t) { c.nade = true; this.nadeAt = null; } if (now > q.t + 1.5) this.nadeAt = null; if (c.nade) this.nadeCd = now + r.range(9, 18); this._look(wy, wp, k, dt); c.stance = 0; void d; return; }
      if (tg && now > this.nadeCd && s.nades > 0 && now - tg.seen > 0.5 && now - tg.seen < 3) { this.nadeCd = now + r.range(1.5, 4); const d = hypot2(tg.x - s.pos.x, tg.z - s.pos.z); if (d > 9 && d < 25 && r.chance(this.sk.nade * 6) && !G.soldiers.some((q) => q.alive && q.team === s.team && q !== s && hypot2(q.pos.x - tg.x, q.pos.z - tg.z) < 7)) { const v = 17.5; let p = 0.5 * Math.asin(clamp((13 * d) / (v * v), 0, 1)) - 0.1; p = Math.max(p, 0.22); s.eye(E); if (!G.world.blocked(E.x, E.y, E.z, E.x - Math.sin(Math.atan2(-(tg.x - E.x), -(tg.z - E.z))) * 5, E.y + 2.2, E.z - Math.cos(Math.atan2(-(tg.x - E.x), -(tg.z - E.z))) * 5, MASK.MOVE)) this.nadeAt = { x: tg.x, z: tg.z, p, t: now + 0.25 }; } }
      const since = tg ? now - tg.seen : 99;
      if (this.cover && now < this.coverEnd) { this.follow(dt, true); if (tg) { wy = Math.atan2(-(tg.x - s.pos.x), -(tg.z - s.pos.z)); wp = 0; k = this.sk.track * 0.6; } if (dist2(s.pos, this.cover) < 0.9) { st = 1; if (s.hp > 75 && W.rl <= 0) { this.cover = null; } } }
      else if (tg && since < 1.1) { // 사라진 지점 겨누기
        wy = Math.atan2(-(tg.x - s.pos.x), -(tg.z - s.pos.z)); wp = Math.atan2(tg.y + 1.35 - (s.pos.y + s.eyeH), Math.max(1, hypot2(tg.x - s.pos.x, tg.z - s.pos.z))); k = this.sk.track * 0.7; c.ads = since < 0.8 && S.type !== 'shotgun'; }
      else {
        this.cover = null;
        if (tg && !tg.hunted && since < 4 && s.hp > 45 && this.aggr > 0.4) { tg.hunted = true; this.setGoal({ x: tg.x, y: tg.y, z: tg.z }); this.nextGoal = now + 6; }
        if ((!this.goal && !this.req) || now > this.nextGoal || this.stale) { this.stale = false; if (now >= this.nextGoal || !this.goal) { const g = G.mode.goal(s, this); this.nextGoal = now + (g.wait || r.range(9, 16)); this.hold = g.hold || 0; this.setGoal(g); } else this.setGoal(this.goal); }
        const arrived = this.follow(dt, true); const h = this.heard;
        if (h && now - h.t < (h.hot ? 1.8 : 1.1)) { wy = Math.atan2(-(h.x - s.pos.x), -(h.z - s.pos.z)); wp = 0; k = this.sk.track * 0.55; }
        else if (this.lookX !== undefined && !arrived) { wy = Math.atan2(-(this.lookX - s.pos.x), -(this.lookZ - s.pos.z)); wp = clamp(Math.atan2(this.lookY - s.pos.y, 6), -0.5, 0.5); if (now > this.scanT) { this.scanT = now + r.range(1.2, 3); this.scan = r.chance(0.35) ? r.range(-0.8, 0.8) : 0; } if (!c.sprint) wy += this.scan; }
        else if (arrived) { if (now > this.scanT) { this.scanT = now + r.range(0.9, 2.4); this.scan = this._openYaw(); } wy = this.scan; wp = 0; k = 3.4; st = this.aggr < 0.6 ? 1 : 0; if (now > this.nextGoal || !this.hold) { this.goal = null; this.nextGoal = Math.min(this.nextGoal, now + (this.hold || r.range(0.6, 2.2))); } }
        const V = G.mode.mark && this.big(); if (V && W.ammo > 0 && W.rl <= 0 && !(V.tank || V.drone ? 0 : S.type === 'shotgun') && !(S.boom && !V.tank)) { // 손이 비면 육상함이나 비행기를 쏜다
          s.eye(E); const d = hypot2(V.x - E.x, V.z - E.z); wy = Math.atan2(-(V.x - E.x), -(V.z - E.z)); wp = Math.atan2(V.y - E.y, d) + (S.boom ? Math.atan2(4.9 * (S.grav || 0) * (d / S.vel) ** 2, d) : 0); k = this.sk.track * (V.drone ? 1.5 : 0.7); if (S.boom) c.ads = true; c.sprint = false; if (V.tank && s.nades > 0 && now > this.nadeCd && d > 8 && d < 24 && r.chance(dt * 0.6)) this.nadeAt = { x: V.x, z: V.z, p: Math.max(0.2, 0.5 * Math.asin(clamp((13 * d) / 306, 0, 1)) - 0.1), t: now + 0.25 }; else if (Math.abs(wrapPi(s.yaw + s.ky - wy)) * Math.cos(wp) + Math.abs(s.pitch + s.kp - wp) < 0.07) { if (W.fireMode === 'auto' || W.fireMode === 'burst') { if (this.restT < now) { if (this.burstT < now && !wasFire) this.burstT = now + r.range(0.25, 0.5); if (now < this.burstT) c.fire = true; else this.restT = now + r.range(0.5, 1.2); } } else if (!wasFire && now - this.lastPress > 0.45 && !(S.boom && (s.swap > 0 || (c.ads && s.ads < 0.8)))) { c.fire = true; this.lastPress = now; if (S.boom) this.rkT = now + r.range(7, 12); } }
        }
      }
      c.stance = st; if (c.sprint) c.stance = 0; this._look(wy, wp, k, dt); return;
    }
    c.stance = st; this._look(wy, wp, k, dt);
  }
  big() { const now = G.time; if (now > (this.bigT || 0)) { this.bigT = now + (this.bigV && this.bigV.drone ? 0.12 : 0.45); const q = G.mode.mark(this.s); if (q) this.s.eye(E); this.bigV = q && !G.world.blocked(E.x, E.y, E.z, q.x, q.y, q.z, MASK.SIGHT) ? q : null; } return this.bigV; }
  _openYaw() { let b = this.s.yaw, bd = 0; const p = this.s.pos, W = G.world; for (let i = 0; i < 6; i++) { const y = this.rng.range(-3.14, 3.14), dx = -Math.sin(y), dz = -Math.cos(y); let d = 60; if (W.raycast(p.x, p.y + 1.4, p.z, dx, 0, dz, 60, MASK.SIGHT, _rr)) d = _rr.t; const o = G.mode.threat ? G.mode.threat(this.s) : null; if (o) { const l = hypot2(o.x - p.x, o.z - p.z) || 1; d *= 1 + 0.8 * ((dx * (o.x - p.x) + dz * (o.z - p.z)) / l); } if (d > bd) { bd = d; b = y; } } return b; }
  _look(wy, wp, k, dt) {
    const s = this.s, mt = this.sk.turn * DEG * dt, a = 1 - Math.exp(-k * dt); this.aimY = wy; this.aimP = wp; s.cmd.yaw = s.yaw + clamp(wrapPi(wy - s.yaw) * a, -mt, mt); s.cmd.pitch = s.pitch + clamp((wp - s.pitch) * a, -mt, mt);
  }
  // 경로 따라가기. 도착하면 true
  follow(dt, canSprint) {
    const s = this.s, now = G.time, P = this.path, c = s.cmd; if (!P) { if (this.goal && !this.req && now - this.waitPath > 1.5) this.goal = null; return false; }
    while (this.pi < P.length) { const q = P[this.pi]; const d = dist2(s.pos, q), tt = G.time < (this.tight || 0); if (d < (tt ? 0.3 : q.link ? 0.45 : 0.6) && Math.abs(s.pos.y - q.y) < (tt ? 0.5 : 1.4)) { this.pi++; if (!this.stuckT) this.stuckN = Math.max(0, this.stuckN - 1); continue; } break; }
    if (this.pi >= P.length) { return true; }
    const q = P[this.pi]; let dx = q.x - s.pos.x, dz = q.z - s.pos.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    // 아군과 거리 두기
    for (const o of G.soldiers) if (o !== s && o.alive && o.team === s.team) { const ex = s.pos.x - o.pos.x, ez = s.pos.z - o.pos.z, e2 = ex * ex + ez * ez; if (e2 < 1.4 && e2 > 0.001 && s.id > o.id) { const e = Math.sqrt(e2); dx += (ex / e) * 0.55; dz += (ez / e) * 0.55; } }
    // 육상함 차체에 막히면 가까운 모서리 쪽으로 옆구리를 타고 돌아간다
    const tk = G.mode && G.mode.tanks; if (tk && tk.length) for (const t of tk) { if (Math.abs(s.pos.y - t.y) > 1.7) continue; const [lx, lz] = t.loc(s.pos.x, s.pos.z), A = TANK.hw + 1.25, B = TANK.hl + 1.35; if (Math.abs(lx) > A || Math.abs(lz) > B) continue; const cs = Math.cos(t.yaw), sn = Math.sin(t.yaw), ux = dx * cs - dz * sn, uz = dx * sn + dz * cs, [gx, gz] = t.loc(q.x, q.z), nx = lx / A, nz = lz / B; if (ux * nx + uz * nz > -0.1 || (Math.abs(gx) < TANK.hw && Math.abs(gz) < TANK.hl)) continue; let tx = -nz / B, tz = nx / A; /* 양 끝 가운데 돌아가는 길이 짧은 쪽. 가까워질수록 같은 쪽이 유지된다 */ const k = Math.abs(nx) > Math.abs(nz) ? tz * (lz + gz) : tx * (lx + gx); if (Math.abs(k) > 1e-3 ? k < 0 : s.id & 1) { tx = -tx; tz = -tz; } const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; dx = tx * cs + tz * sn; dz = -tx * sn + tz * cs; }
    this.moveDir(dx, dz); if (this.side && now < this.sideT) { const px = -dz * this.side, pz = dx * this.side; this.moveDir(dx * 0.4 + px, dz * 0.4 + pz); }
    if (q.link === 2 && l < 1.6) c.jump = true;
    const ahead = P[Math.min(P.length - 1, this.pi + (l < 3 ? 1 : 0))]; this.lookX = ahead.x; this.lookY = ahead.y; this.lookZ = ahead.z; if (l < 1.2 && ahead === q) { this.lookX = s.pos.x + dx * 4; this.lookZ = s.pos.z + dz * 4; }
    const facing = c.mz > 0.6; c.sprint = canSprint && this.sprintOk !== false && facing && now - this.s.lastHurt > (this.dash ? 0.3 : 1.2) && (this.dash || !(this.tgt && now - this.tgt.seen < 1.6)) && s.wep.rl <= 0; if (now - s.lastHurt < 0.6 && s.speed > 5.5 && this.rng.chance(dt * 1.2)) c.slide = true;
    // 끼임 감지
    if (now > this.chk) { const mv = Math.hypot(s.pos.x - this.lx, s.pos.z - this.lz); this.lx = s.pos.x; this.lz = s.pos.z; this.chk = now + 0.8; if (mv < 0.35) { this.stuckN++; this.stuckT += 0.8; G.stuckMax = Math.max(G.stuckMax || 0, this.stuckT); if (this.stuckN === 1) c.jump = true; else if (this.stuckN === 2) { /* 모서리에 걸렸으면 직전 지점으로 물러났다가 다시 간다 */ if (this.pi > 0) this.pi--; this.tight = now + 3; /* 경사로 옆구리에 붙었으면 그 지점을 정확히 밟고 올라간다 */ this.side = this.rng.sign(); this.sideT = now + 0.5; } else if (this.stuckN === 3 && this.goal) this.setGoal(this.goal); else if (this.stuckN > 4) { this.stuckN = 0; this.goal = null; this.path = null; this.nextGoal = 0; const n = G.nav.nearest(s.pos.x, s.pos.y, s.pos.z); if (this.stuckT > 6 && n >= 0) { G.stuckLog && G.stuckLog.push({ x: +s.pos.x.toFixed(1), y: +s.pos.y.toFixed(1), z: +s.pos.z.toFixed(1), q: [+q.x.toFixed(1), +q.y.toFixed(1), +q.z.toFixed(1), q.link] }); const b = this.pi > 0 && P[this.pi - 1], p = b && dist2(s.pos, b) < 4 && Math.abs(b.y - s.pos.y) < 1.5 ? b : G.nav.pos(n); s.pos.x = p.x; s.pos.y = p.y + 0.02; s.pos.z = p.z; this.stuckT = 0; } } } else this.stuckT = 0; }
    return false;
  }
}
import { RayHit } from '../engine/physics.js';
const _rr = new RayHit();
