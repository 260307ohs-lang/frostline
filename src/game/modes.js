// 게임 모드. 각 모드는 규칙(step), 봇 목표(goal), HUD 정보만 책임진다.
import { G, ev } from '../core/g.js';
import { hypot2, clamp, lerp } from '../core/math.js';
import { MASK } from '../engine/physics.js';
import { SKILL } from './bot.js';
import { CLASSES, SECONDARY } from './weapons.js';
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
  step(dt) { for (let i = this.tags.length - 1; i >= 0; i--) { const g = this.tags[i]; g.t -= dt; let who = null; for (const s of G.soldiers) if (s.alive && (s.team !== g.team || g.t < TAG_T - TAG_D - (s.isPlayer ? 0 : 12)) && hypot2(s.pos.x - g.x, s.pos.z - g.z) < 1.6 && Math.abs(s.pos.y + 0.5 - g.y) < 1.8) { who = s; break; } if (who) { if (who.team !== g.team) { this.m.add(who.team, 1); this.m.award(who, 60, '인식표 회수', 'tag'); } else this.m.award(who, 40, '회수 저지', 'tag'); who.caps++; ev.emit('tagTake', g, who); } if (who || g.t <= 0) { this.tags.splice(i, 1); ev.emit('tagGone', g); } } }
  goal(s, b) { let best = null, bd = 130; for (const g of this.tags) { if (g.team === s.team && (g.t > TAG_T - TAG_D - 12 || hypot2(g.x - s.pos.x, g.z - s.pos.z) > 4)) continue; let d = hypot2(g.x - s.pos.x, g.z - s.pos.z) ; if (g.team === s.team) d = d * 3 + 30; for (const q of G.soldiers) if (q !== s && q.alive && q.team === s.team && q.brain && q.brain.tagId === g.id) d += 18; if (d < bd) { bd = d; best = g; } } b.tagId = best ? best.id : 0; if (best) return { x: best.x, y: best.y - 0.5, z: best.z, hold: 0, wait: 8, push: best.team !== s.team }; return poiGoal(s, b); }
  markers() { return this.tags.map((g) => ({ x: g.x, y: g.y + 0.3, z: g.z, tag: true, team: g.team })); }
}
// 건 게임: 처치할 때마다 다음 무기. 마지막 무기까지 먼저 끝낸 사람이 자기 팀을 승리로 이끈다
const LADDER = ['mp5', 'k2', 'saiga', 'mp7', 'aug', 'ump45', 'dp28', 'famas', 'svd', 'pkm', 'scarh', 'deagle', 'sawnoff', 'mosin'];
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
// ── 혹한 생존: 다섯 명이 한 분대로 열 번의 습격을 버티는 협동 모드 ──
// 습격마다 [이름, 병력 구성]. g 일반병, r 돌격조, s 저격수, h 중장갑, b 대장
export const WAVES = [['선발대', { g: 8 }], ['돌격조', { g: 4, r: 6 }], ['중장갑', { g: 8, h: 2 }], ['저격조', { g: 7, s: 4, r: 2 }], ['한파 대장', { b: 1, g: 8, h: 1 }], ['눈보라 기습', { r: 13, g: 3 }], ['합동 공격', { g: 9, h: 3, s: 4 }], ['철갑 부대', { h: 7, g: 8 }], ['총공세', { g: 10, r: 8, h: 4, s: 2 }], ['화이트아웃', { b: 1, h: 4, g: 10, r: 8 }]];
const KIND = { g: { hp: 100, mv: 1, dmg: 0.85 }, r: { hp: 85, mv: 1.12, dmg: 0.8, name: '돌격병' }, s: { hp: 80, mv: 1, dmg: 0.62, name: '저격수' }, h: { hp: 260, mv: 0.8, dmg: 0.8, name: '중장갑병', v: 4 }, b: { hp: 1100, mv: 0.76, dmg: 0.85, name: '한파 대장', v: 5 } };
export const PERKS = {
  vest: { name: '방한 조끼', d: '최대 체력 +25', max: 3 }, hands: { name: '핫팩', d: '재장전 25% 빠르게', max: 2 }, boots: { name: '아이젠', d: '이동 속도 +7%', max: 2 }, ap: { name: '철갑탄 보급', d: '총알 피해 +12%', max: 3 },
  cocoa: { name: '따뜻한 코코아', d: '체력이 더 빨리, 더 많이 회복', max: 2 }, nade: { name: '수류탄 상자', d: '투척 무기 +2개', max: 2 }, flare: { name: '구조 신호탄', d: '재투입 기회 +1', max: 9 }, morale: { name: '사기 충천', d: '적을 쓰러뜨리면 체력 +18', max: 2 },
};
export class Survival extends Base {
  static id = 'surv'; static title = '혹한 생존'; static desc = '다섯 명이 한 분대. 갈수록 거세지는 눈보라 속에서 열 번의 습격을 버텨라.'; static limit = 10; static time = 3600; static size = [5, 14]; static coop = true;
  start() { this.wave = 0; this.phase = 'rest'; this.t = 12; this.lives = 2; this.pIn = false; this.perks = {}; this.offer = null; this.pool = []; this.boss = null; this.spT = 0; this.wipe = 0; this.waveT = 0; this.r = this.m.rng.fork('surv'); this.sk = SKILL[this.m.o.difficulty] || SKILL.normal; this.downT = new Map(); this.moveT = 0; }
  get total() { return WAVES.length; }
  get title() { return this.wave ? WAVES[this.wave - 1][0] : '준비'; }
  bench(s) { return s.team === 1; }
  foes() { return G.soldiers.filter((s) => s.team === 1 && s.alive); }
  friends() { return G.soldiers.filter((s) => s.team === 0 && s.alive); }
  left() { return this.pool.length + this.foes().length; }
  // 플레이어가 지금 다시 나갈 수 있는가. 쉬는 시간에는 언제나, 교전 중에는 재투입 기회가 있을 때만
  canSpawn() { return !this.pIn || this.phase === 'rest' || this.lives > 0; }
  // 쓰러진 아군은 20초 뒤 돌아온다. 분대가 전멸하면 끝
  respawn(v) { return v.team === 0 ? 20 : -1; }
  // ── 병력 ──
  gear(s) {
    if (s.team === 0) return s.isPlayer ? this.m.lo : s.loadout; const r = this.r, k = s.kind || 'g'; if (k === 'g') { s.loadout = this.m.botLoadout(s, r, r.pick([0, 0, 1, 1, 3])); s.loadout.grenade = r.pick(['frag', 'smoke', 'snowball', 'snowball']); return s.loadout; }
    const cls = k === 'r' ? 'scout' : k === 's' ? 'recon' : 'support', prim = k === 'r' ? r.pick([...CLASSES.scout.prim, 'r870']) : k === 's' ? r.pick(['mosin', 'sks', 'svd']) : k === 'b' ? 'pkm' : r.pick(['rpk', 'm60', 'r870', 'saiga', 'dp28']);
    return (s.loadout = { cls, primary: prim, secondary: r.pick(SECONDARY), melee: k === 'r' ? r.pick(['iceaxe', 'fireaxe', 'shovel', 'kukri']) : 'knife', grenade: k === 'b' ? 'frag' : 'smoke', att: {}, camo: { [prim]: k === 'b' ? 'ember' : 'none' } });
  }
  onSpawn(s) {
    if (s.team === 0) { this.buff(s); return; } const K = KIND[s.kind || 'g'], n = this.wave, big = s.kind === 'b' && n === this.total, d = { easy: 0.8, normal: 1, hard: 1.15, elite: 1.3 }[this.m.o.difficulty] || 1;
    s.maxHp = Math.round(K.hp * (s.kind === 'h' || s.kind === 'b' ? d : 1) * (big ? 1.6 : 1)); s.mod = { mv: K.mv, rl: 1, dmg: K.dmg * lerp(0.55, 1, (n - 1) / 9), rg: s.kind === 'b' ? 0 : 1, rd: 6 }; s.vnt = K.v === undefined ? s.id % 4 : K.v; s.name0 = s.name0 || s.name; s.name = big ? '백야의 거인' : K.name || s.name0;
    const k = lerp(2.1, 1.05, (n - 1) / 9); for (const q of ['react', 'err']) s.brain.sk[q] = this.sk[q] * k * this.r.range(0.88, 1.16); s.brain.aggr = s.kind === 's' ? 0.2 : s.kind === 'g' ? this.r.range(0.4, 0.9) : 1; if (s.kind === 'b') this.boss = s;
  }
  buff(s) { // 고른 보급을 능력치로. 아군 봇은 사람보다 조금 튼튼하다
    if (s.brain && !s.isPlayer) for (const q of ['react', 'err', 'track']) s.brain.sk[q] = SKILL.hard[q];
    const p = this.perks, n = (k) => p[k] || 0, old = s.maxHp; s.maxHp = (s.isPlayer ? 100 : 130) + n('vest') * 25; if (s.alive) s.hp += s.maxHp - old; s.mod = { mv: 1 + n('boots') * 0.07, rl: 1 + n('hands') * 0.25, dmg: 1 + n('ap') * 0.12, rg: 1 + n('cocoa') * 0.6, rd: 5 - n('cocoa') * 1.4 };
  }
  spawned(s) { if (s.team === 0) s.nades += (this.perks.nade || 0) * 2; if (s.isPlayer) { if (this.pIn && this.phase === 'fight') this.lives--; this.pIn = true; } }
  spot(s) {
    if (s.team === 0) return null; const N = G.nav, r = this.r, F = this.friends(); let best = -1, bs = -1e9; for (let i = 0; i < 16; i++) { const k = N.random(r); if (k < 0) continue; const x = N.px(k), y = N.Y[k], z = N.pz(k); let md = 1e9, see = 0; for (const f of F) { const d = hypot2(f.pos.x - x, f.pos.z - z); if (d < md) md = d; if (d < 90 && !G.world.blocked(f.pos.x, f.pos.y + 1.5, f.pos.z, x, y + 1.3, z, MASK.SIGHT)) see++; } const v = -Math.abs(Math.min(md, 200) - 46) - see * 30 - (md < 26 ? 80 : 0) + r.next() * 8; if (v > bs) { bs = v; best = k; } }
    const p = N.pos(best < 0 ? N.random(r) : best), t = F.length ? r.pick(F).pos : { x: 0, z: 0 }; p.yaw = Math.atan2(-(t.x - p.x), -(t.z - p.z)); return p;
  }
  onKill(v, k) { if (v.team === 1) this.downT.set(v.id, G.time); if (v === this.boss) { this.boss = null; if (k) this.m.award(k, 250, '대장 격파', 'streak'); } if (k && k.team === 0 && this.perks.morale) k.hp = Math.min(k.maxHp, k.hp + 18 * this.perks.morale); }
  // ── 진행 ──
  begin() {
    this.wave++; this.phase = 'fight'; this.waveT = 0; this.spT = 0; this.moveT = 0; if (this.offer) this.pick(this.r.int(0, this.offer.length - 1)); const L = []; for (const [k, n] of Object.entries(WAVES[this.wave - 1][1])) for (let i = 0; i < n; i++) L.push(k); this.pool = this.r.shuffle(L).sort((a, b) => (b === 'b') - (a === 'b')); this.count = L.length; this.cap = Math.min(13, 4 + Math.floor(this.wave * 0.85)); for (const s of this.friends()) if (s.brain) s.brain.nextGoal = 0; ev.emit('wave', this, 'start');
  }
  clear() {
    this.phase = 'rest'; this.t = 18; this.wipe = 0; const n = this.wave; for (const s of this.friends()) { s.hp = s.maxHp; for (const w of s.weps) { w.res = w.s.res; } s.nades = Math.max(s.nades, s.nadeDef.count + (this.perks.nade || 0) * 2); this.m.award(s, 100 + n * 25, `${n}번째 습격 격퇴`, 'wave'); } if (n < this.total) { this.lives = Math.min(4, this.lives + 1); this.offer = this.r.shuffle(Object.keys(PERKS).filter((k) => (this.perks[k] || 0) < PERKS[k].max)).slice(0, 3); for (const q of this.m.queue) if (q.s.team === 0) q.t = Math.min(q.t, 0.6 + q.s.idx * 0.2); } ev.emit('wave', this, 'clear'); this.m.add(0, 1);
  }
  pick(i) { const k = this.offer && this.offer[i]; if (!k) return false; this.offer = null; this.perks[k] = (this.perks[k] || 0) + 1; if (k === 'flare') this.lives++; for (const s of G.soldiers) if (s.team === 0) { this.buff(s); if (k === 'nade' && s.alive) s.nades += 2; } ev.emit('perk', PERKS[k], this.perks[k]); return true; }
  step(dt) {
    this.m.left = 3600; const goal = this.phase === 'fight' ? this.wave / this.total : (this.wave / this.total) * 0.45; if (!G.map.indoor) G.storm += (goal - G.storm) * Math.min(1, dt * 0.35); const P = G.player;
    if (this.phase === 'rest') { this.t -= dt; if (this.offer && P && P.brain && this.t < 13) this.pick(this.r.int(0, this.offer.length - 1)); if (this.t <= 0) this.begin(); return; }
    this.waveT += dt; this.spT -= dt; const F = this.foes(); if (this.pool.length && F.length < this.cap && this.spT <= 0) { const s = G.soldiers.find((q) => q.team === 1 && !q.alive && G.time - (this.downT.has(q.id) ? this.downT.get(q.id) : -9) > 1.5); if (s) { s.kind = this.pool.shift(); this.m.spawnBot(s); if (s.kind === 'b') ev.emit('wave', this, 'boss'); this.spT = F.length < 3 ? 0.4 : lerp(2.4, 1.1, this.wave / 10); } }
    else if (!this.pool.length && !F.length) { this.clear(); return; }
    // 마지막 몇 명이 멀리서 헤매면 가까이로 옮긴다
    if (!this.pool.length && F.length <= 3 && this.waveT > 70 && G.time > this.moveT) { this.moveT = G.time + 25; for (const s of F) if (G.time - s.lastShot > 12 && G.time - s.lastHurt > 12) { const p = this.spot(s); s.pos.x = p.x; s.pos.y = p.y + 0.02; s.pos.z = p.z; s.vel.x = s.vel.y = s.vel.z = 0; s.brain.onSpawn(); } }
    if (!this.friends().length) { this.wipe += dt; if (!this.canSpawn() || this.wipe > 20) this.m.end(1); } else this.wipe = 0;
  }
  goal(s, b) {
    const r = b.rng, near = (L) => { let q = null, bd = 1e9; for (const e of L) { const d = hypot2(e.pos.x - s.pos.x, e.pos.z - s.pos.z) * r.range(0.8, 1.3); if (d < bd) { bd = d; q = e; } } return q; }, around = (p, rad, o) => { const q = G.nav.pos(G.nav.randomNear(r, p.x, p.y, p.z, rad, 6)); return Object.assign(q, o); };
    if (s.team === 1) { const t = near(this.friends()); if (!t || (s.kind === 's' && r.chance(0.6))) return poiGoal(s, b); return around(t.pos, s.kind === 's' ? 24 : 5, { hold: 0.5, wait: r.range(5, 8), push: s.kind !== 's' && b.aggr > 0.72 }); }
    const F = this.foes(), P = G.player; if (this.phase === 'fight' && F.length && (this.left() <= 3 || r.chance(s.isPlayer ? 0.4 : 0.2))) return around(near(F).pos, 6, { hold: 1, wait: 6 });
    if (!s.isPlayer && P && P.alive) return around(P.pos, this.phase === 'rest' ? 6 : 11, { hold: r.range(3, 7), wait: r.range(6, 10) }); const q = poiGoal(s, b); q.hold = r.range(4, 9); return q;
  }
  threat(s) { return s.team === 1 ? enemyCenter(s) : null; }
  markers() { if (this.phase !== 'fight') return []; const F = this.foes(), all = this.left() <= 3; return F.filter((s) => all || s.kind === 'b').map((s) => ({ x: s.pos.x, y: s.pos.y + s.h + 0.7, z: s.pos.z, foe: true, boss: s.kind === 'b' })); }
}
export const MODES = { tdm: TDM, dom: Domination, koth: KOTH, kc: KillConfirmed, gg: GunGame, surv: Survival };
export const ALL_MODES = { ...MODES, range: Range };
export { poiGoal, clamp };
