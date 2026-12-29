// 한 판의 진행: 팀, 스폰, 피해/처치, 점수, 시간
import { G, ev } from '../core/g.js';
import { Rng } from '../core/rng.js';
import { hypot2, wrapPi, clamp } from '../core/math.js';
import { MASK } from '../engine/physics.js';
import { Soldier } from './soldier.js';
import { Brain, SKILL } from './bot.js';
import { Combat } from './combat.js';
import { Flares } from './forces.js';
import { Weather } from './weather.js';
import { ALL_MODES as MODES } from './modes.js';
import { CLASSES, WEAPONS, SIDEARMS, ATTACH, ATT_SLOTS, attAllowed } from './weapons.js';
export const TEAM = [{ name: '프로스트', color: '#58c4ff', short: 'FROST' }, { name: '엠버', color: '#ff8a3d', short: 'EMBER' }];
const NAMES = ['북풍', '눈보라', '설표', '흰여우', '고드름', '백야', '서리꽃', '함박눈', '진눈깨비', '빙하', '한파', '설원늑대', '칼바람', '눈사태', '순록', '흑곰', '동장군', '얼음송곳', '화톳불', '불씨', '숯댕이', '군고구마', '핫팩', '호빵', '난로', '모닥불', '귤껍질', '붕어빵', '털장갑', '목도리', '썰매개', '부엉이', '삭풍', '상고대', '눈송이', '폭설', '성에', '눈꽃', '한겨울', '눈사람', '얼음장', '두루미', '스라소니', '눈토끼', '시베리아', '알래스카', '장작', '연탄', '아랫목', '군밤', '어묵탕', '손난로', '벽난로', '솜이불', '귀마개', '방한화'];
const BLADES = ['knife', 'knife', 'knife', 'bayonet', 'bayonet', 'iceaxe', 'candy', 'kukri', 'karambit', 'shovel', 'hockey', 'icicle', 'hwando', 'fireaxe'];
export class Match {
  constructor(o) {
    this.o = o; this.rng = new Rng(o.seed + '/match'); this.score = [0, 0]; this.over = false; this.winner = -1; this.uid = 0; this.state = 'live'; this.feed = []; this.first = false; this.spotBy = new Map(); this.drops = [];
    G.match = this; G.time = 0; G.soldiers = []; G.player = null; G.stuckMax = 0; G.stuckLog = []; G.storm = 0; if (G.pits) G.pits.reset(); this.combat = new Combat(this);
    const Mode = MODES[o.mode] || MODES.tdm; this.Mode = Mode; this.limit = o.limit || Mode.limit; this.left = o.time || Mode.time; this.wx = new Weather(this); this.mode = G.mode = new Mode(this);
    const names = this.rng.shuffle(NAMES.slice()), pn = o.perTeam || 8, sk = SKILL[o.difficulty] || SKILL.normal; let id = 0;
    for (let t = 0; t < 2; t++) for (let i = 0, per = Mode.size ? Mode.size[t] : o.range ? (t ? 6 : 1) : pn; i < per; i++) {
      const pl = t === 0 && i === 0 && o.player !== false, r = this.rng.fork('s' + id), s = new Soldier(id, pl ? o.playerName || '플레이어' : names[id % names.length], t, r); s.isPlayer = pl; s.idx = i; s.squad = (i / 4) | 0;
      if (pl) { G.player = s; s.isBot = false; } else { s.isBot = true; s.rank = r.int(1, 45); s.brain = new Brain(s, sk, r.fork('brain')); s.loadout = this.botLoadout(s, r, i); s.cls = s.loadout.cls; }
      G.soldiers.push(s); id++;
    }
    this.flares = new Flares(this); this.mode.start(); if (this.mode.setup) this.mode.setup(); this.queue = G.soldiers.filter((s) => !s.isPlayer && !(this.mode.bench && this.mode.bench(s))).map((s) => ({ s, t: 0.02 * s.idx }));
  }
  botLoadout(s, r, i) {
    const cls = ['assault', 'scout', 'assault', 'support', 'recon', 'assault', 'scout', 'support'][i % 8], prim = r.pick(CLASSES[cls].prim), W = WEAPONS[prim], att = {}; for (const sl of ATT_SLOTS) if (r.chance(0.5)) { const c = Object.keys(ATTACH[sl]).filter((a) => attAllowed(W, sl, a) && a !== 'ext' && !(sl === 'optic' && W.sight && a !== 'acog')); att[sl] = r.pick(c); }
    return { cls, primary: prim, secondary: r.pick(SIDEARMS), melee: r.pick(BLADES), grenade: r.pick(['frag', 'frag', 'frag', 'smoke', 'flash']), att: { [prim]: att }, camo: { [prim]: r.pick(['none', 'none', 'none', 'winter', 'birch']) } };
  }
  enemy(a, b) { return a.team !== b.team; }
  add(t, n) { if (this.over) return; this.score[t] = Math.min(this.limit, this.score[t] + n); if (this.score[t] >= this.limit) this.end(t); }
  end(t) { if (this.over) return; this.over = true; this.endT = G.time; this.winner = t !== undefined ? t : this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1; ev.emit('matchEnd', this.winner); }
  step(dt) {
    G.time += dt; const S = G.soldiers; if (!this.over) { this.left -= dt; if (this.left <= 0) { this.left = 0; this.end(); } }
    G.nav.update(G.headless ? 9000 : 2400);
    if (this.later) for (let i = this.later.length - 1; i >= 0; i--) if ((this.later[i].t -= dt) <= 0) { const f = this.later[i].f; this.later.splice(i, 1); f(); }
    for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; q.t -= dt; if (q.t <= 0 && !this.over) { this.queue.splice(i, 1); this.spawnBot(q.s); } }
    for (const s of S) { if (s.brain && s.alive && !this.over) s.brain.think(dt); else if (this.over && !s.isPlayer) { s.cmd.fire = false; s.cmd.mx = s.cmd.mz = 0; s.cmd.sprint = false; } }
    for (const s of S) if (s.alive) { s.step(dt); if (s.pos.y < -30) this.damage(s, 999, null, { part: 1, wep: 'fall' }); }
    // 병사끼리 겹치지 않게
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], b = S[j]; if (!a.alive || !b.alive) continue; const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d2 = dx * dx + dz * dz; if (d2 < 0.36 && d2 > 1e-6 && Math.abs(a.pos.y - b.pos.y) < 1.4) { const d = Math.sqrt(d2), p = ((0.6 - d) * 0.5 * Math.min(1, dt * 10)) / d; a.pos.x += dx * p; a.pos.z += dz * p; b.pos.x -= dx * p; b.pos.z -= dz * p; } }
    this.combat.step(dt); this.flares.step(dt); this.wx.step(dt); if (!this.over) this.mode.step(dt); this.pickups(dt);
  }
  // 쓰러진 병사가 남긴 탄약
  pickups(dt) { const D = this.drops; this.pkT = (this.pkT || 0) - dt; if (this.pkT > 0) return; this.pkT = 0.1; for (let i = D.length - 1; i >= 0; i--) { const d = D[i]; if (G.time > d.t) { D.splice(i, 1); continue; } for (const s of G.soldiers) { if (!s.alive || hypot2(s.pos.x - d.x, s.pos.z - d.z) > 1.25 || Math.abs(s.pos.y - d.y) > 1.6) continue; const W = s.weps[0], S = W.s; if (W.res >= S.res) continue; const n = Math.min(S.res - W.res, S.shell ? 6 : Math.ceil(S.mag * 0.8)); W.res += n; if (s.nades < s.nadeDef.count && this.rng.chance(0.3)) s.nades++; ev.emit('pickup', s, n); D.splice(i, 1); break; } } }
  noise(x, z, r, src, boom) { r *= 1 - 0.35 * (G.storm || 0); for (const s of G.soldiers) { if (!s.brain || !s.alive || (src && s.team === src.team)) continue; const d = hypot2(s.pos.x - x, s.pos.z - z); if (d < r) s.brain.heard = { x: x + s.brain.rng.gauss() * d * 0.08, y: 1.4, z: z + s.brain.rng.gauss() * d * 0.08, t: G.time, hot: !boom && d < r * 0.4 }; } }
  // ── 스폰 ──
  spawnSpot(s, opt) {
    const N = G.nav, r = this.rng, M = G.map, en = G.soldiers.filter((e) => e.alive && e.team !== s.team), fr = G.soldiers.filter((e) => e.alive && e.team === s.team && e !== s); let best = -1, bs = -1e9;
    const cand = []; if (opt && opt.mate) { for (let i = 0; i < 5; i++) cand.push([N.randomNear(r, opt.mate.pos.x, opt.mate.pos.y, opt.mate.pos.z, 4, 5), 30]); }
    else { const Z = this.mode.base ? this.mode.base(s.team) : M.spawns[s.team]; for (let i = 0; i < 8; i++) { const z = r.pick(Z); cand.push([N.randomNear(r, z.x, z.y || 0, z.z, z.r || 5, 6), 4]); } if (!(opt && opt.base) && G.time > 5) { for (let i = 0; i < 5 && fr.length; i++) { const f = r.pick(fr); if (G.time - f.lastHurt > 4) cand.push([N.randomNear(r, f.pos.x, f.pos.y, f.pos.z, 7, 5), 10]); } for (let i = 0; i < 4; i++) { const p = r.pick(M.pois); cand.push([N.randomNear(r, p.x, p.y || 0, p.z, p.r || 4, 4), -6]); } } }
    for (const [k, b] of cand) { if (k < 0) continue; const x = N.px(k), y = N.Y[k], z = N.pz(k); let md = 1e9, see = 0; for (const e of en) { const d = hypot2(e.pos.x - x, e.pos.z - z); if (d < md) md = d; if (d < 60 && !G.world.blocked(e.pos.x, e.pos.y + 1.5, e.pos.z, x, y + 1.3, z, MASK.SIGHT)) see++; } let v = b + Math.min(45, md) - see * 26 + r.next() * 6; if (md < 14) v -= 50; for (const f of fr) if (hypot2(f.pos.x - x, f.pos.z - z) < 1.2) v -= 15; if (v > bs) { bs = v; best = k; } }
    if (best < 0) best = N.random(r); const p = N.pos(best); let yaw = Math.atan2(p.x, p.z); if (en.length) { let nx = 0, nz = 0; for (const e of en) { nx += e.pos.x; nz += e.pos.z; } nx /= en.length; nz /= en.length; yaw = Math.atan2(-(nx - p.x), -(nz - p.z)); } p.yaw = wrapPi(yaw); return p;
  }
  place(s, opt) { const p = (this.mode.spot && this.mode.spot(s, opt)) || this.spawnSpot(s, opt); if (this.mode.onSpawn) this.mode.onSpawn(s); s.spawn(p.x, p.y + 0.02, p.z, p.yaw); if (p.jump) s.jump(p.jump); if (s.brain) s.brain.onSpawn(); if (this.mode.spawned) this.mode.spawned(s); }
  spawnBot(s) { s.equip(this.mode.gear ? this.mode.gear(s) : s.loadout); this.place(s); }
  spawnPlayer(lo, opt) { const s = G.player; this.lo = lo; s.equip(this.mode.gear ? this.mode.gear(s) : lo); s.cls = lo.cls || 'assault'; this.place(s, opt); return s; }
  // ── 피해 / 처치 ──
  damage(v, amt, src, info) {
    if (!v.alive || this.over || amt <= 0 || (G.cine && v.isPlayer) || (G.test && G.test.god && v.isPlayer)) return; if (G.time - v.spawnT < 1.2 && src && G.time - v.lastShot > 5) amt *= 0.25; if ((v.suit || v.kit) && this.mode.armor) { amt *= this.mode.armor(v, info || {}, amt, src); if (amt <= 0) { if (v.brain && src && src !== v) v.brain.onHurt(src); return; } }
    v.hp -= amt; v.lastHurt = G.time; if (src && src !== v) { v.dmgFrom.set(src.id, (v.dmgFrom.get(src.id) || 0) + amt); if (v.brain) v.brain.onHurt(src); } ev.emit('hurt', v, amt, src, info); if (src && src !== v) ev.emit('hit', src, v, amt, info, v.hp <= 0); if (v.hp <= 0) this.kill(v, src, info);
  }
  kill(v, k, info) {
    v.alive = false; v.hp = 0; v.d++; v.killer = k; const st = v.streak; v.streak = 0; if (k === v) k = null;
    if (k) {
      k.k++; k.streak++; const d = info.dist || hypot2(k.pos.x - v.pos.x, k.pos.z - v.pos.z); this.award(k, 100, '적 처치', 'kill'); if (info.part === 0) { k.hs++; this.award(k, 40, '헤드샷', 'bonus'); } if (d > 60 && info.wep !== 'frag') this.award(k, Math.round(d * 0.6), `장거리 ${Math.round(d)}m`, 'bonus'); if (info.wall) this.award(k, 50, '벽 관통', 'bonus'); if (k.revenge === v) { this.award(k, 30, '복수', 'bonus'); k.revenge = null; } if (st >= 5) this.award(k, 50, '연속 처치 저지', 'bonus'); if (info.melee) this.award(k, 50, info.back ? '배후 암살' : '근접 처치', 'bonus'); if (!this.first) { this.first = true; this.award(k, 75, '첫 번째 처치', 'bonus'); }
      if (G.time - (k.lastKillT || -99) < 4) { k.multi = (k.multi || 1) + 1; const L = ['', '', '더블 킬', '트리플 킬', '쿼드라 킬', '펜타 킬']; this.award(k, 50 * (k.multi - 1), L[Math.min(5, k.multi)], 'multi'); } else k.multi = 1; k.lastKillT = G.time; if (k.streak % 5 === 0) this.award(k, 100, `${k.streak}연속 처치`, 'streak'); v.revenge = k;
    }
    for (const [id, dm] of v.dmgFrom) { const a = G.soldiers[id]; if (a && a !== k && a.team !== v.team && dm >= 20) { a.a++; this.award(a, Math.round(clamp(dm, 20, 90)), '처치 도움', 'assist'); } }
    if (v.spotted > G.time) { const sp = this.spotBy.get(v.id); if (sp && sp !== k && sp.team !== v.team) this.award(sp, 25, '표시 도움', 'assist'); } v.spotted = 0;
    this.drops.push({ x: v.pos.x, y: v.pos.y, z: v.pos.z, t: G.time + 25 }); if (this.drops.length > 24) this.drops.shift(); this.mode.onKill(v, k, info); ev.emit('kill', v, k, info); if (!v.isPlayer) { const t = this.mode.respawn ? this.mode.respawn(v) : this.mode.spot ? 1.6 : this.rng.range(3, 5.5); if (t >= 0) this.queue.push({ s: v, t }); }
  }
  award(s, n, label, kind) { s.score += n; ev.emit('award', s, n, label, kind); }
  meleeHit(s) {
    const M = s.melee, o = s.eye({}), d = s.aimDir({}); let best = null, bd = M.range + 0.35; for (const e of G.soldiers) { if (!e.alive || e.team === s.team) continue; const dx = e.pos.x - o.x, dy = e.pos.y + e.h * 0.6 - o.y, dz = e.pos.z - o.z, l = Math.hypot(dx, dy, dz); if (l > bd) continue; const dot = (dx * d.x + dy * d.y + dz * d.z) / l; if (dot < 0.62 && l > 1) continue; if (G.world.blocked(o.x, o.y, o.z, e.pos.x, e.pos.y + e.h * 0.6, e.pos.z, MASK.MOVE)) continue; bd = l; best = e; }
    if (best) { const bx = -Math.sin(best.yaw), bz = -Math.cos(best.yaw), back = bx * d.x + bz * d.z > 0.35; ev.emit('hitBody', s, best, { x: best.pos.x, y: best.pos.y + best.h * 0.65, z: best.pos.z, dx: d.x, dy: d.y, dz: d.z, part: 1, dmg: M.dmg, melee: true }); this.damage(best, back ? M.back : M.dmg, s, { part: 1, wep: M.id, melee: true, back, dx: d.x, dy: 0.2, dz: d.z, dist: bd }); }
    else ev.emit('meleeMiss', s, o, d);
  }
  throwNade(s, p) { this.combat.throwNade(s, p); }
  spotTeam(e) { const s = this.spotBy.get(e.id); return s ? s.team : e.team; }
  spot(s) {
    if (s.spotCd > 0) return 0; s.spotCd = 1.2; const o = s.eye({}), d = s.aimDir({}); let n = 0; for (const e of G.soldiers) { if (!e.alive || e.team === s.team) continue; const dx = e.pos.x - o.x, dy = e.pos.y + 1 - o.y, dz = e.pos.z - o.z, l = Math.hypot(dx, dy, dz); if ((dx * d.x + dy * d.y + dz * d.z) / l < 0.975 || l > 130) continue; if (G.world.blocked(o.x, o.y, o.z, e.pos.x, e.pos.y + e.h - 0.15, e.pos.z, MASK.SIGHT)) continue; e.spotted = G.time + 6; this.spotBy.set(e.id, s); n++; } ev.emit('spot', s, n); return n;
  }
}
// 총성은 적 봇에게 들린다 + 반동 누적 상승
ev.on('shot', (s, W) => { if (G.match) G.match.noise(s.pos.x, s.pos.z, W.s.sil ? 20 : 75, s); if (!s.isPlayer) { s.cmd.pitch += s.climbP * 0.6; s.pitch += s.climbP * 0.6; s.yaw += s.climbY * 0.6; s.cmd.yaw += s.climbY * 0.6; } });
ev.on('step', (s, m, loud) => { if (G.match && loud > 0.5) G.match.noise(s.pos.x, s.pos.z, loud > 0.9 ? 13 : 6, s, true); });
