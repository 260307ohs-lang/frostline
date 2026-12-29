// 탄도(낙차·탄속·관통·피해 감소), 수류탄, 폭발, 연막
import { G, ev } from '../core/g.js';
import { MASK, RayHit } from '../engine/physics.js';
import { clamp01, lerp } from '../core/math.js';
const rh = new RayHit(), rb = new RayHit(); const GB = 9.8, HEAVY = { shell: 1, bomb: 1, cannon: 1 }; // 큰 포탄은 벽 너머까지 흔들고, 넓게 제압한다
// 불길은 굵다: 몸 가까이만 지나가도 닿는다
const LK = { t: 0, part: 1 }; function lick(s, b, dx, dy, dz, max) { const px = s.pos.x - b.x, pz = s.pos.z - b.z, py = s.pos.y + s.h * 0.55 - b.y, t = px * dx + py * dy + pz * dz; if (t < 0 || t > max) return null; const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t; if (ex * ex + ez * ez > 0.36 || Math.abs(ey) > s.h * 0.5) return null; LK.t = t; return LK; }
export class Combat {
  constructor(match) { this.m = match; this.bul = []; this.free = []; this.nades = []; this.smokes = []; this.bid = 0; }
  bullet(s, W, x, y, z, dx, dy, dz, idx) {
    const S = W.s, b = this.free.pop() || {}; Object.assign(b, { id: ++this.bid, s, W, S, x, y, z, vx: dx * S.vel, vy: dy * S.vel, vz: dz * S.vel, dist: 0, pen: S.pen, life: 0, tracer: S.pellets > 1 ? idx < 3 : true, wall: false, x0: x, y0: y, z0: z, near: 0, fresh: true });
    this.bul.push(b); s.stShots = (s.stShots || 0) + 1; ev.emit('bullet', b);
  }
  dmgAt(S, d) { return lerp(S.d0, S.d1, clamp01((d - S.r0) / Math.max(1, S.r1 - S.r0))); }
  step(dt) {
    const L = this.bul; for (let i = L.length - 1; i >= 0; i--) if (!this._stepB(L[i], dt)) { const b = L[i]; L[i] = L[L.length - 1]; L.pop(); ev.emit('bulletEnd', b); this.free.push(b); }
    for (let i = this.nades.length - 1; i >= 0; i--) if (!this._stepN(this.nades[i], dt)) this.nades.splice(i, 1);
    for (let i = this.smokes.length - 1; i >= 0; i--) if (G.time > this.smokes[i].end) this.smokes.splice(i, 1);
  }
  _stepB(b, dt) {
    b.life += dt; const X = b.S.boom, FL = b.S.flare; if (b.life > (b.S.life || (X ? 3.4 : 2.2))) { if (X) this._burst(b, b.x, b.y, b.z); return false; } if (FL && b.life > 0.85 && b.vy > 6) { this.m.flares.air(b.s.team, b.x, b.y, b.z, b.s); return false; } b.vy -= GB * (b.S.grav === undefined ? 1 : b.S.grav) * dt; let sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz), left = sp * dt, guard = 0; const dx = b.vx / sp, dy = b.vy / sp, dz = b.vz / sp; b.fresh = false;
    while (left > 0.001 && guard++ < 8) {
      const hit = G.world.raycast(b.x, b.y, b.z, dx, dy, dz, left, MASK.BULLET, rh); let best = rh.t, tgt = null, part = 1;
      for (const s of G.soldiers) {
        if (!s.alive || s === b.s || s.team === b.s.team) continue; const h = s.hitTest(b.x, b.y, b.z, dx, dy, dz, best) || (b.S.fire ? lick(s, b, dx, dy, dz, best) : null); if (h) { best = h.t; tgt = s; part = h.part; }
        else if (!(b.near & (1 << s.id)) && s.id < 31) { // 근접 통과: 제압 효과
          const px = s.pos.x - b.x, py = s.pos.y + s.eyeH - b.y, pz = s.pos.z - b.z, t = px * dx + py * dy + pz * dz; if (t > 0 && t < best) { const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, q = ex * ex + ey * ey + ez * ez; if (q < 3.2) { b.near |= 1 << s.id; s.supp = Math.min(1.6, s.supp + (0.22 * (1.8 - Math.sqrt(q))) / 1.8 * (b.S.pellets > 1 ? 0.4 : 1.2)); ev.emit('whiz', s, b, b.x + dx * t, b.y + dy * t, b.z + dz * t); if (s.brain) s.brain.onShotAt(b.s); } }
        }
      }
      const O = this.m.mode; if (O.armorShot && O.armorShot(b, dx, dy, dz, best)) { if (X) this._burst(b, b.x + dx * (O.hitT - 0.1), b.y + dy * (O.hitT - 0.1), b.z + dz * (O.hitT - 0.1)); return false; }
      if (tgt) {
        const d = b.dist + best, S = b.S; let dmg = this.dmgAt(S, d) * (part === 0 ? S.head : part === 2 ? S.limb : 1) * b.s.mod.dmg; if (b.wall) dmg *= clamp01(0.35 + (b.pen / S.pen) * 0.65);
        const hx = b.x + dx * best, hy = b.y + dy * best, hz = b.z + dz * best; b.s.stHits = (b.s.stHits || 0) + 1; ev.emit('hitBody', b.s, tgt, { x: hx, y: hy, z: hz, dx, dy, dz, part, dmg, fire: !!S.fire });
        this.m.damage(tgt, dmg, b.s, { part, wep: b.W.id, dist: d, dx, dy, dz, wall: b.wall, y: hy }); if (S.fire && tgt.alive && O.burn && !(tgt.sh > 0)) O.burn(tgt, b.s); if (X) this._burst(b, hx - dx * 0.2, hy, hz - dz * 0.2); else if (FL) this.m.flares.ground(b.s.team, hx, hy - 0.5, hz, b.s); return false;
      }
      if ((O.air && O.hitAir(b, dx, dy, dz, best)) || (O.plane && O.hitPlane(b, dx, dy, dz, best)) || (O.wing && O.wing.shot(b, dx, dy, dz, best))) { if (X) this._burst(b, b.x + dx * best, b.y + dy * best, b.z + dz * best); return false; }
      if (!hit) { b.x += dx * left; b.y += dy * left; b.z += dz * left; b.dist += left; break; }
      const c = rh.col, t = rh.t; b.x += dx * t; b.y += dy * t; b.z += dz * t; b.dist += t; left -= t;
      if (b.S.fire) { if (O.fires && rh.ny > 0.6 && b.id % 3 === 0) O.fires.ground(b.x, b.y, b.z, b.s); ev.emit('flameHit', b, rh.nx, rh.ny, rh.nz); return false; }
      ev.emit('impact', b, { x: b.x, y: b.y, z: b.z, nx: rh.nx, ny: rh.ny, nz: rh.nz, fx: c ? c.mat.fx : G.world.surfMat(b.x, b.z).fx, col: c, dx, dy, dz });
      if (X) { this._burst(b, b.x + rh.nx * 0.15, b.y + rh.ny * 0.15, b.z + rh.nz * 0.15); return false; } if (FL) { this.m.flares.ground(b.s.team, b.x + rh.nx * 0.1, b.y + rh.ny * 0.1, b.z + rh.nz * 0.1, b.s); return false; }
      if (!c) return false;
      if (c.onHit) c.onHit(c, b, this.dmgAt(b.S, b.dist));
      const th = Math.max(0.01, rh.exit - t), need = th * c.mat.pen; if (need > b.pen || c.nopen) return false;
      b.pen -= need; b.wall = true; const e = th + 0.01; b.x += dx * e; b.y += dy * e; b.z += dz * e; b.dist += e; left -= e; if (b.pen <= 0.02) return false;
      if (th > 0.03) ev.emit('impact', b, { x: b.x, y: b.y, z: b.z, nx: dx, ny: dy, nz: dz, fx: c.mat.fx, col: c, exit: true, dx, dy, dz });
    }
    return Math.abs(b.x) < G.world.half && Math.abs(b.z) < G.world.half && b.y > -40;
  }
  // 로켓과 유탄: 부딪힌 자리에서 터진다. 쏘자마자 코앞에서 터지지는 않는다
  _burst(b, x, y, z) { const X = b.S.boom; if (b.dist < 3.5 && b.life < 0.12 && !b.s.support) return; this.explode(x, y, z, X.r, X.dmg * b.s.mod.dmg, b.s, X.wep); }
  throwNade(s, pow = 1) {
    const D = s.nadeDef, o = s.eye({}), d = s.aimDir({}), v = (D.impact ? 23 : 17.5) * pow, n = { D, s, x: o.x + d.x * 0.3, y: o.y - 0.08, z: o.z + d.z * 0.3, vx: d.x * v + s.vel.x * 0.5, vy: d.y * v + 2.2, vz: d.z * v + s.vel.z * 0.5, t: D.fuse, rest: false, id: ++this.bid, rx: 0 };
    this.nades.push(n); ev.emit('nadeThrow', n); return n;
  }
  _stepN(n, dt) {
    n.t -= dt; n.rx += dt * 9; if (n.t <= 0) { this._pop(n); return false; } if (n.rest) return true;
    n.vy -= 13 * dt; const sp = Math.hypot(n.vx, n.vy, n.vz); if (sp < 0.01) return true; let dx = n.vx / sp, dy = n.vy / sp, dz = n.vz / sp, l = sp * dt;
    if (n.D.impact) for (const s of G.soldiers) if (s.alive && s.team !== n.s.team && s !== n.s) { const h = s.hitTest(n.x, n.y, n.z, dx, dy, dz, l + 0.15); if (h) { s.snowed = 1; ev.emit('snowHit', n, s); this.m.damage(s, n.D.dmg * (h.part === 0 ? 1.8 : 1), n.s, { part: h.part, wep: 'snowball', dx, dy, dz }); ev.emit('nadePop', n); return false; } }
    if (G.world.raycast(n.x, n.y, n.z, dx, dy, dz, l + 0.07, MASK.MOVE | MASK.BULLET, rh)) {
      if (rh.col && rh.col.onHit && rh.col.breakable) { rh.col.onHit(rh.col, null, 50); return true; }
      if (n.D.impact) { n.x += dx * rh.t; n.y += dy * rh.t; n.z += dz * rh.t; ev.emit('nadePop', n, rh); return false; }
      const k = Math.max(0, rh.t - 0.07); n.x += dx * k; n.y += dy * k; n.z += dz * k; const q = n.vx * rh.nx + n.vy * rh.ny + n.vz * rh.nz, snow = rh.terrain ? 0.22 : 0.42; n.vx = (n.vx - (1 + snow) * q * rh.nx) * 0.68; n.vy = (n.vy - (1 + snow) * q * rh.ny) * 0.68; n.vz = (n.vz - (1 + snow) * q * rh.nz) * 0.68; if (Math.abs(q) > 1.2) ev.emit('nadeBounce', n); if (Math.hypot(n.vx, n.vy, n.vz) < 0.7 && rh.ny > 0.6) n.rest = true;
    } else { n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt; }
    return n.y > -40;
  }
  _pop(n) {
    ev.emit('nadePop', n); const D = n.D;
    if (D.id === 'frag') this.explode(n.x, n.y + 0.15, n.z, D.r, D.dmg, n.s, 'frag');
    else if (D.id === 'smoke') { this.smokes.push({ x: n.x, y: n.y + 1.4, z: n.z, r: D.r, start: G.time, end: G.time + 13 }); }
    else if (D.id === 'flash') { for (const s of G.soldiers) { if (!s.alive) continue; const e = s.eye({}), d = Math.hypot(e.x - n.x, e.y - n.y, e.z - n.z); if (d > D.r || G.world.blocked(n.x, n.y + 0.3, n.z, e.x, e.y, e.z, MASK.SIGHT)) continue; const a = s.aimDir({}), dot = (a.x * (n.x - e.x) + a.y * (n.y - e.y) + a.z * (n.z - e.z)) / (d || 1), k = clamp01(1.25 - d / D.r) * clamp01(0.35 + dot * 0.9); if (k > 0.1) { s.blind = Math.max(s.blind, k * 4); ev.emit('flashed', s, k); } } }
  }
  explode(x, y, z, r, dmg, src, wep) {
    ev.emit('explode', x, y, z, r, wep); G.match.noise(x, z, 90, src, true);
    for (const s of G.soldiers) {
      if (!s.alive || (src && s.team === src.team && s !== src)) continue; const cx = s.pos.x, cy = s.pos.y + s.h * 0.55, cz = s.pos.z, d = Math.hypot(cx - x, cy - y, cz - z), hv = HEAVY[wep]; if (d > r) { if (hv && d < r * 2.3) s.supp = Math.min(1.6, s.supp + 0.9 * (1 - d / (r * 2.3))); continue; }
      let k = 1 - d / r; k = k * (2 - k); if (G.world.blocked(x, y + 0.25, z, cx, cy, cz, MASK.BULLET) && G.world.blocked(x, y + 0.25, z, cx, s.pos.y + s.eyeH, cz, MASK.BULLET)) k *= hv ? 0.34 : 0.12;
      if (k > 0.03) { const l = d || 1; s.vel.x += ((cx - x) / l) * k * 5; s.vel.z += ((cz - z) / l) * k * 5; s.supp = Math.min(1.6, s.supp + k); this.m.damage(s, dmg * k, src, { part: 1, wep, dx: (cx - x) / l, dy: 0.6, dz: (cz - z) / l, boom: k, dist: src ? Math.hypot(src.pos.x - cx, src.pos.z - cz) : 0 }); }
    }
    if (this.m.mode.armorBoom) this.m.mode.armorBoom(x, y, z, r, dmg, src);
    if (G.pits) G.pits.hit(x, y, z, wep);
    // 주변의 부서지는 물체
    for (const c of G.world.gather(x, z, r * 0.7, y - r * 0.7, y + r * 0.7, MASK.ALL).slice()) if (c.onHit && !c.dead) c.onHit(c, { s: src, boom: true }, 200);
  }
  smokeBlocks(ax, ay, az, bx, by, bz) {
    for (const s of this.smokes) { const age = G.time - s.start; if (age < 0.8 || s.end - G.time < 1.5) continue; const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz || 1; let t = ((s.x - ax) * dx + (s.y - ay) * dy + (s.z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = ax + dx * t - s.x, ey = ay + dy * t - s.y, ez = az + dz * t - s.z; if (ex * ex + ey * ey + ez * ez < s.r * s.r * 0.55) return true; } return false;
  }
}
export { rb };
