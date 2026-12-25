// 게임 모드. 각 모드는 규칙(step), 봇 목표(goal), HUD 정보만 책임진다.
import { G, ev } from '../core/g.js';
import { hypot2, clamp } from '../core/math.js';
const poiGoal = (s, b) => {
  // 전선(양 팀 무게중심 사이) 근처의 거점을 고른다
  const r = b.rng, M = G.map, P = M.pois; let c = [0, 0, 0], e = [0, 0, 0]; for (const q of G.soldiers) if (q.alive) { const t = q.team === s.team ? c : e; t[0] += q.pos.x; t[1] += q.pos.z; t[2]++; }
  const ex = e[2] ? e[0] / e[2] : 0, ez = e[2] ? e[1] / e[2] : 0; let best = null, bs = -1e9;
  for (let i = 0; i < 7; i++) { const p = r.pick(P), d = hypot2(p.x - s.pos.x, p.z - s.pos.z); if (d < 9) continue; const de = hypot2(p.x - ex, p.z - ez); let v = r.next() * 40 - d * 0.35 - de * (0.3 + b.aggr * 0.6) + (p.perch && s.wep.s.type === 'sniper' ? 45 : 0); if (v > bs) { bs = v; best = p; } }
  if (!best) best = r.pick(P); const n = G.nav.randomNear(r, best.x, best.y || 0, best.z, best.r || 3, 6), q = G.nav.pos(n); q.hold = best.perch ? r.range(5, 12) : r.range(0.5, 3); return q;
};
const enemyCenter = (s) => { let x = 0, z = 0, n = 0; for (const q of G.soldiers) if (q.alive && q.team !== s.team) { x += q.pos.x; z += q.pos.z; n++; } return n ? { x: x / n, z: z / n } : null; };
class Base { constructor(m) { this.m = m; } start() {} step() {} onKill() {} goal(s, b) { return poiGoal(s, b); } threat(s) { return enemyCenter(s); } markers() { return []; } }
export class TDM extends Base {
  static id = 'tdm'; static title = '팀 데스매치'; static desc = '적을 처치할 때마다 1점. 목표 점수에 먼저 도달하면 승리.'; static limit = 60; static time = 480;
  onKill(v, k) { if (k && k.team !== v.team) this.m.add(k.team, 1); }
}
export class Domination extends Base {
  static id = 'dom'; static title = '조명탄 점령'; static desc = 'A·B·C 조명탄을 점령하고 지켜라. 많이 가질수록 점수가 빨리 오른다.'; static limit = 200; static time = 600;
  start() { this.flags = ['A', 'B', 'C'].map((n) => { const f = G.map.flags[n], k = G.nav.nearest(f.x, f.y || 0, f.z), p = G.nav.pos(k); return { n, x: p.x, y: p.y, z: p.z, r: f.r || 6, own: -1, prog: 0, cap: -1, cnt: [0, 0] }; }); this.acc = 0; }
  step(dt) {
    for (const f of this.flags) {
      f.cnt[0] = f.cnt[1] = 0; for (const s of G.soldiers) if (s.alive && hypot2(s.pos.x - f.x, s.pos.z - f.z) < f.r && Math.abs(s.pos.y - f.y) < 3.2) f.cnt[s.team]++;
      const a = f.cnt[0], b = f.cnt[1]; f.contest = a > 0 && b > 0; if (f.contest || a + b === 0) { if (a + b === 0) f.prog = Math.max(0, f.prog - dt * 0.1); continue; }
      const t = a ? 0 : 1, n = Math.min(3, a || b); if (f.own === t) { f.prog = Math.max(0, f.prog - dt * 0.3); continue; }
      if (f.cap !== t) { f.cap = t; f.prog = 0; } f.prog += (dt * (0.6 + 0.4 * n)) / 6;
      if (f.prog >= 1) { const old = f.own; f.own = t; f.prog = 0; for (const s of G.soldiers) if (s.alive && s.team === t && hypot2(s.pos.x - f.x, s.pos.z - f.z) < f.r) { s.caps++; this.m.award(s, old < 0 ? 150 : 200, `${f.n} 거점 점령`, 'cap'); } ev.emit('capture', f, t); }
    }
    this.acc += dt; if (this.acc >= 2) { this.acc -= 2; for (const f of this.flags) if (f.own >= 0) this.m.add(f.own, 1); }
  }
  goal(s, b) {
    const r = b.rng; let best = null, bs = -1e9; for (const f of this.flags) { const d = hypot2(f.x - s.pos.x, f.z - s.pos.z); let v = -d * 0.5 + r.next() * 35; if (f.own !== s.team) v += 32; else v += f.cnt[1 - s.team] ? 30 : -8; v -= f.cnt[s.team] * 9; if (v > bs) { bs = v; best = f; } }
    if (s.wep && s.wep.s.type === 'sniper' && r.chance(0.6)) return poiGoal(s, b); const k = G.nav.randomNear(r, best.x, best.y, best.z, best.r * 0.8, 8), p = G.nav.pos(k); p.hold = best.own === s.team ? r.range(2, 6) : 7; p.wait = 14; return p;
  }
  markers() { return this.flags.map((f) => ({ x: f.x, y: f.y + 2.6, z: f.z, r: f.r, label: f.n, team: f.own, prog: f.prog, cap: f.cap, contest: f.contest })); }
}
export class KOTH extends Base {
  static id = 'koth'; static title = '고지 쟁탈'; static desc = '열려 있는 고지 하나를 차지하고 버텨라. 고지는 60초마다 옮겨 간다.'; static limit = 150; static time = 600;
  start() { this.i = 0; this.list = G.map.hills.map((h) => { const p = G.nav.pos(G.nav.nearest(h.x, h.y || 0, h.z)); p.r = h.r || 7; p.name = h.name; return p; }); this.left = 60; this.own = -1; this.cnt = [0, 0]; this.acc = 0; }
  get h() { return this.list[this.i]; }
  step(dt) {
    this.left -= dt; if (this.left <= 0) { this.i = (this.i + 1) % this.list.length; this.left = 60; this.own = -1; ev.emit('hill', this.h); for (const s of G.soldiers) if (s.brain) s.brain.nextGoal = 0; }
    const h = this.h, c = this.cnt; c[0] = c[1] = 0; for (const s of G.soldiers) if (s.alive && hypot2(s.pos.x - h.x, s.pos.z - h.z) < h.r && Math.abs(s.pos.y - h.y) < 3.2) c[s.team]++;
    this.contest = c[0] > 0 && c[1] > 0; if (this.contest) return; const t = c[0] ? 0 : c[1] ? 1 : -1; if (t >= 0) { if (this.own !== t) { this.own = t; ev.emit('capture', { n: '고지' }, t); for (const s of G.soldiers) if (s.alive && s.team === t && hypot2(s.pos.x - h.x, s.pos.z - h.z) < h.r) { s.caps++; this.m.award(s, 100, '고지 확보', 'cap'); } } this.acc += dt; if (this.acc >= 1) { this.acc -= 1; this.m.add(t, 1); } }
  }
  goal(s, b) { const r = b.rng, h = this.h; if (r.chance(s.wep.s.type === 'sniper' ? 0.55 : 0.12)) return poiGoal(s, b); const p = G.nav.pos(G.nav.randomNear(r, h.x, h.y, h.z, h.r * 0.85, 8)); p.hold = 8; p.wait = 13; return p; }
  markers() { const h = this.h; return [{ x: h.x, y: h.y + 2.8, z: h.z, r: h.r, label: '고지', team: this.own, contest: this.contest, prog: 0, time: this.left }]; }
}
const TAG_T = 60, TAG_D = 15; // 인식표가 남는 시간, 같은 팀이 회수할 수 있기까지 걸리는 시간
export class KillConfirmed extends Base {
  static id = 'kc'; static title = '인식표 회수'; static desc = '쓰러진 적의 인식표를 주워야 점수. 아군 인식표는 15초 뒤부터 회수해 적의 득점을 막을 수 있다.'; static limit = 30; static time = 480;
  start() { this.tags = []; }
  onKill(v) { this.tags.push({ x: v.pos.x, y: v.pos.y + 0.5, z: v.pos.z, team: v.team, t: TAG_T, id: ++this.m.uid }); for (const s of G.soldiers) if (s.brain && s.alive && s !== v && hypot2(s.pos.x - v.pos.x, s.pos.z - v.pos.z) < (s.team === v.team ? 0 : 90)) s.brain.nextGoal = Math.min(s.brain.nextGoal, G.time + (s.team === v.team ? 6 : 0.3) + s.idx * 0.1); ev.emit('tagDrop', this.tags[this.tags.length - 1]); }
  step(dt) { for (let i = this.tags.length - 1; i >= 0; i--) { const g = this.tags[i]; g.t -= dt; let who = null; for (const s of G.soldiers) if (s.alive && (s.team !== g.team || g.t < TAG_T - TAG_D) && hypot2(s.pos.x - g.x, s.pos.z - g.z) < 1.6 && Math.abs(s.pos.y + 0.5 - g.y) < 1.8) { who = s; break; } if (who) { if (who.team !== g.team) { this.m.add(who.team, 1); this.m.award(who, 60, '인식표 회수', 'tag'); } else this.m.award(who, 40, '회수 저지', 'tag'); who.caps++; ev.emit('tagTake', g, who); } if (who || g.t <= 0) { this.tags.splice(i, 1); ev.emit('tagGone', g); } } }
  goal(s, b) { let best = null, bd = 110; for (const g of this.tags) { if (g.team === s.team && (g.t > TAG_T - TAG_D || hypot2(g.x - s.pos.x, g.z - s.pos.z) > 4)) continue; let d = hypot2(g.x - s.pos.x, g.z - s.pos.z) ; if (g.team === s.team) d = d * 3 + 30; for (const q of G.soldiers) if (q !== s && q.alive && q.team === s.team && q.brain && q.brain.tagId === g.id) d += 18; if (d < bd) { bd = d; best = g; } } b.tagId = best ? best.id : 0; if (best) return { x: best.x, y: best.y - 0.5, z: best.z, hold: 0, wait: 8, push: best.team !== s.team }; return poiGoal(s, b); }
  markers() { return this.tags.map((g) => ({ x: g.x, y: g.y + 0.3, z: g.z, tag: true, team: g.team })); }
}
// 건 게임: 처치할 때마다 다음 무기. 마지막 무기까지 먼저 끝낸 사람이 자기 팀을 승리로 이끈다
const LADDER = ['mp5', 'ak12', 'r870', 'vector', 'm4a1', 'p90', 'rpk', 'g36', 'sks', 'm60', 'scarh', 'deagle', 'g18', 'mosin'];
export class GunGame extends Base {
  static id = 'gg'; static title = '건 게임'; static desc = '처치할 때마다 무기가 바뀐다. 14종을 모두 거쳐 먼저 끝까지 가는 사람이 이긴다.'; static limit = 14; static time = 600; static ladder = LADDER;
  lvl(s) { return s.gg || 0; }
  gear(s) { const w = LADDER[Math.min(LADDER.length - 1, this.lvl(s))]; return { cls: s.cls, primary: w, secondary: 'm9', melee: 'knife', grenade: 'snowball', att: {}, camo: {} }; }
  onKill(v, k, info) { if (info && info.melee && this.lvl(v) > 0) { v.gg--; } if (!k || k.team === v.team) return; k.gg = this.lvl(k) + 1; if (k.gg < LADDER.length) { const g = this.gear(k); k.equip(g); k.swap = 0.4; k.ads = 0; ev.emit('swap', k); ev.emit('ggUp', k, g.primary, k.gg); } const b = [0, 0]; for (const s of G.soldiers) b[s.team] = Math.max(b[s.team], this.lvl(s)); this.m.score[0] = b[0]; this.m.score[1] = b[1]; if (k.gg >= LADDER.length) this.m.end(k.team); }
}
// 사격장: 표적 봇이 나타났다 사라진다. 끝나지 않는다
export class Range extends Base {
  static id = 'range'; static title = '사격장'; static desc = '반동과 거리감을 익히는 곳.'; static limit = 9999; static time = 1e9;
  start() { this.tg = []; this.log = []; this.tot = 0; }
  // 표적: 거리별 고정 표적 5개와 좌우로 움직이는 표적 1개
  setup() { const D = G.map.range || { x: -68, z: 0, dx: 1, d: [10, 25, 50, 75, 100, 40] }, S = G.soldiers.filter((s) => s.team === 1); S.forEach((s, i) => { const d = D.d[i], z = D.z + (i === 5 ? 0 : (i % 2 ? 1 : -1) * 1.1), x = D.x + D.dx * d, T = { s, d, x, z, mv: i === 5, t: 0 }; this.tg.push(T); s.name = `${d}m`; s.brain = { rng: s.rng, heard: null, think: (dt) => this.move(T, dt), onSpawn() {}, onShotAt() {}, onHurt() {} }; }); }
  spot(s) { const T = this.tg.find((t) => t.s === s); if (!T) { const D = G.map.range; return { x: D.x, y: G.world.height(D.x, D.z), z: D.z, yaw: -Math.PI / 2 * D.dx }; } return { x: T.x, y: G.world.height(T.x, T.z), z: T.z, yaw: Math.PI / 2 }; }
  move(T, dt) { const c = T.s.cmd; T.t += dt; c.mz = 0; c.fire = false; c.mx = T.mv ? Math.sign(Math.sin(T.t * 0.9)) * 0.8 : 0; }
  step() { const p = G.player; for (const w of p.weps) w.res = w.s.res; p.nades = p.nadeDef.count; this.m.left = 1e9; }
}
export const MODES = { tdm: TDM, dom: Domination, koth: KOTH, kc: KillConfirmed, gg: GunGame };
export const ALL_MODES = { ...MODES, range: Range };
export { poiGoal, clamp };
