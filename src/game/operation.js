// 오퍼레이션: 공격군이 구역을 하나씩 돌파하고, 방어군은 뒤로 물러나며 버틴다
// 진행 단계(phase): brief 작전 설명 → prep 돌격 준비 → fight 교전 → push 전선 이동 → (fight…) / rest 다음 대대 도착 → fight
import { G, ev } from '../core/g.js';
import { hypot2, clamp } from '../core/math.js';
import { MASK } from '../engine/physics.js';
import { Base } from './modebase.js';
import { SECTORS, LETTER, BAL, LATE, FAST, BACK, opOf } from './ops.js';
const CAP = 28, PREP = 9.6, PUSH = 14.4, REST = 14.4, SLOW = 210; // 점령 시간, 단계별 길이, 공세가 늘어지면 병력이 빠지기 시작하는 시점(초)
export const SHIP = { L: 25, R: 6.4, alt: 50 }; // 비행선 반길이, 반지름, 고도
const HARD = { easy: 1.3, normal: 1, hard: 0.88, elite: 0.78 };
export class Operation extends Base {
  static id = 'op'; static title = '오퍼레이션'; static desc = '웅장한 음악과 함께 구역을 하나씩 빼앗는 대규모 작전. 공격이나 방어를 고른다.'; static limit = 4; static time = 3600;
  start() {
    const m = this.m, o = m.o, M = G.map; this.info = opOf(M.id); this.atk = o.side === 'def' ? 1 : 0; this.def = 1 - this.atk; this.one = !!M.op; this.dir = this.atk && !this.one ? -1 : 1; this.r = m.rng.fork('op');
    let L = SECTORS[M.id].slice(); if (this.dir < 0) L = BACK[M.id] ? BACK[M.id].map((i) => L[i]) : L.reverse(); this.S = L.map(([n, ...f], i) => ({ n, i, last: i === L.length - 1, o: f.map((q, k) => { const p = G.nav.pos(G.nav.nearest(q.x, q.y, q.z)); return { n: LETTER[k], name: q.n, x: p.x, y: p.y, z: p.z, r: q.r, v: 0, own: this.def, cnt: [0, 0], contest: false }; }) }));
    this.cap = CAP * (FAST[M.id] || 1); this.total = m.limit = this.S.length; this.i = 0; this.per = o.perTeam || 8; const d = HARD[o.difficulty] || 1; this.max = Math.round((this.per * 4.2 + 5) * (this.atk ? 1.12 / d : d) * (BAL[M.id] || 1)); this.men = this.max; this.bat = 1; this.bats = clamp(o.bats || 3, 1, 3); this.lost = 0;
    this.phase = 'brief'; this.t = 1e9; this.secT = 0; this.fT = 0; this.pIn = false; this.shells = []; this.supT = 1e9; this.air = null; this.slow = 0; this.sky = !(M.indoor || M.cut); this.gone = 0; this.lowed = false; this.bk = { score: 0 };
    // 포격의 주인. 병사 목록에는 없지만 전과를 기록할 대상이 필요하다
    this.gunner = (wep, name) => (this['g_' + wep] = this['g_' + wep] || { id: -1, team: this.atk, name, support: true, alive: false, hp: 0, maxHp: 1, pos: { x: 0, y: 30, z: 0 }, mod: { dmg: 1 }, k: 0, d: 0, a: 0, streak: 0, score: 0, hs: 0, caps: 0 });
  }
  get cur() { return this.S[Math.min(this.i, this.total - 1)]; } get prev() { return this.i ? this.S[this.i - 1] : null; } get next() { return this.S[this.i + 1] || null; }
  get flagsNow() { return this.cur.o; }
  // 팀의 기지. 전용 전장에서는 공격군이 늘 서쪽이다
  base(t) { return G.map.spawns[this.one ? (t === this.atk ? 0 : 1) : t]; }
  // 공격군이 돌격을 기다리는 자리(참호나 숲 가장자리)
  get jump() { const J = G.map.jump; return J ? J[this.dir > 0 ? 0 : 1].map(([x, z]) => ({ x, y: 0, z })) : null; }
  isAtk(s) { return s.team === this.atk; } ax(p) { return p.x * this.dir; }
  men4(t) { return t === this.atk ? this.men : Infinity; }
  wake() { for (const s of G.soldiers) if (s.brain) s.brain.nextGoal = Math.min(s.brain.nextGoal, G.time + s.idx * 0.06); }
  say(k, d) { ev.emit('op', this, k, d); }
  // ── 투입 ──
  canSpawn() { const s = G.player; return !this.isAtk(s) || this.men > 0 || this.phase === 'rest'; }
  get wait() { return this.phase === 'rest' ? '' : '다음 대대가 도착하면 복귀합니다'; }
  respawn(v) { if (!this.isAtk(v)) return 6.5 + (LATE[G.map.id] || 0); return this.men > 0 ? 4.5 : -1; }
  spawned(s) { if (s.isPlayer && !this.pIn) { this.pIn = true; if (this.phase === 'brief') { this.phase = 'prep'; this.t = PREP; this.say('prep'); } } }
  // 전선 뒤에서 다시 투입한다. 공격군은 방금 빼앗은 구역, 방어군은 다음 구역
  spot(s, opt) {
    if (opt && opt.mate && opt.mate.alive) return null; const at = this.isAtk(s), N = G.nav, r = this.r, early = this.phase === 'brief' || this.phase === 'prep', base = this.base(s.team), cand = [], cur = this.cur, f0 = Math.min(...cur.o.map((f) => this.ax(f))), f1 = Math.max(...cur.o.map((f) => this.ax(f)));
    const near = (p, rad, n, b) => { for (let i = 0; i < n; i++) cand.push([N.randomNear(r, p.x, p.y || 0, p.z, rad, 5), b]); };
    if (at) { const J = this.jump; if (!this.i && J) for (const z of J) near(z, 3.5, 2, 0); else if (!this.i) for (let i = 0; i < 8; i++) { const z = r.pick(base); near(z, z.r || 5, 1, 0); } else { for (const f of this.prev.o) near(f, 10, 6, 4); for (const p of G.map.pois) if (this.ax(p) < f0 - 14 && this.ax(p) > f0 - 46) near(p, 4, 1, -4); if (G.time - (this.bad || -99) < 6) for (const z of base) near(z, z.r || 5, 2, -10); } }
    else { if (early) for (const f of cur.o) near(f, 15, 5, 10); else if (this.next) for (const f of this.next.o) near(f, 9, 6, 4); else for (const z of base) near(z, z.r || 5, 4, 4); if (!early) { for (const p of G.map.pois) if (this.ax(p) > f1 + 16 && this.ax(p) < f1 + 44) near(p, 4, 1, -2); for (const f of cur.o) if (f.own === this.def && !f.cnt[this.atk]) near(f, 9, 2, 2); } }
    const en = G.soldiers.filter((e) => e.alive && e.team !== s.team), fr = G.soldiers.filter((e) => e.alive && e.team === s.team && e !== s); let best = -1, bs = -1e9; for (const [k, b] of cand) {
      if (k < 0) continue; const x = N.px(k), y = N.Y[k], z = N.pz(k); let md = 60, see = 0; for (const e of en) { const d = hypot2(e.pos.x - x, e.pos.z - z); if (d < md) md = d; if (d < 60 && !G.world.blocked(e.pos.x, e.pos.y + 1.5, e.pos.z, x, y + 1.3, z, MASK.SIGHT)) see++; } let v = b + Math.min(26, md) - see * 24 + r.next() * 6; if (md < 13) v -= 55; for (const f of fr) if (hypot2(f.pos.x - x, f.pos.z - z) < 1.3) v -= 15; if (v > bs) { bs = v; best = k; } }
    if (at && this.i && bs < -20) this.bad = G.time; if (best < 0) best = N.random(r); const p = N.pos(best), T = at || early ? (at ? cur.o[0] : { x: -this.dir * 90, z: 0 }) : cur.o[0]; p.yaw = Math.atan2(-(T.x - p.x), -(T.z - p.z)); return p;
  }
  // ── 봇 ──
  goal(s, b) {
    const r = b.rng, at = this.isAtk(s), N = G.nav, cur = this.cur, W = s.wep ? s.wep.s.type : '', zone = (f, k, o) => Object.assign(N.pos(N.randomNear(r, f.x, f.y, f.z, f.r * k, 8)), o), post = (f, a, c) => { const L = G.map.pois.filter((p) => { const d = hypot2(p.x - f.x, p.z - f.z), q = (this.ax(p) - this.ax(f)) * (at ? -1 : 1); return d > a && d < c && q > -4; }); if (!L.length) return null; const p = r.pick(L); return Object.assign(N.pos(N.randomNear(r, p.x, p.y || 0, p.z, p.r || 3, 6)), { hold: r.range(6, 12), wait: r.range(10, 15) }); };
    if (this.phase === 'brief' || this.phase === 'prep') { if (at) return Object.assign(N.pos(N.randomNear(r, s.pos.x, s.pos.y, s.pos.z, 3, 6)), { hold: 3, wait: r.range(2, 5) }); return this.guard(s, r.pick(cur.o), r); }
    if (at) {
      if (this.phase === 'push') { const f = r.pick(cur.o); return post(f, 20, 40) || zone(f, 1.5, { hold: 2, wait: 6 }); }
      let best = null, bs = -1e9; for (const f of cur.o) { const d = hypot2(f.x - s.pos.x, f.z - s.pos.z); let v = -d * 0.45 + r.next() * 26 - f.cnt[this.atk] * 5; v += f.own !== this.atk ? 34 : f.cnt[this.def] ? 26 : -14; if (v > bs) { bs = v; best = f; } }
      if (W === 'sniper' && r.chance(0.55)) { const p = post(best, 16, 52); if (p) return p; } if (best.own === this.atk) return zone(best, 0.9, { hold: r.range(4, 8), wait: 10 }); return zone(best, 0.8, { hold: 9, wait: 12, push: b.aggr > 0.3 || this.men < 8 });
    }
    const hot = cur.o.filter((f) => f.own === this.atk || f.cnt[this.atk] > 0 || f.v > 0.05); if (hot.length && this.phase === 'fight' && r.chance(0.72)) { const f = hot.reduce((a, q) => (hypot2(a.x - s.pos.x, a.z - s.pos.z) <= hypot2(q.x - s.pos.x, q.z - s.pos.z) ? a : q)); return zone(f, 0.8, { hold: 6, wait: 9, push: b.aggr > 0.45 }); }
    const f = cur.o.length > 1 ? cur.o.slice().sort((a, q) => a.cnt[this.def] - q.cnt[this.def] + r.range(-2, 2))[0] : cur.o[0]; if ((W === 'sniper' && r.chance(0.7)) || r.chance(0.1)) { const p = post(f, 12, 42); if (p) return p; } return this.guard(s, f, r);
  }
  // 방어 자리: 목표 둘레에서 공격군 쪽을 볼 수 있는 곳
  guard(s, f, r) {
    const N = G.nav, W = G.world; let best = -1, bs = -1e9; for (let i = 0; i < 7; i++) { const k = N.randomNear(r, f.x, f.y, f.z, f.r * 1.9, 4); if (k < 0) continue; const x = N.px(k), y = N.Y[k], z = N.pz(k), tx = x - this.dir * 14; let v = r.next() * 8 - Math.abs(hypot2(x - f.x, z - f.z) - f.r * 0.9) * 0.8; if (!W.blocked(x, y + 1.45, z, tx, y + 1.45, z, MASK.SIGHT)) v += 7; if (W.blocked(x, y + 0.7, z, x - this.dir * 1.6, y + 0.7, z, MASK.MOVE)) v += 6; if (v > bs) { bs = v; best = k; } }
    const p = N.pos(best < 0 ? N.nearest(f.x, f.y, f.z) : best); p.hold = r.range(6, 13); p.wait = r.range(10, 17); return p;
  }
  threat(s) { if (this.isAtk(s)) { const f = this.cur.o[s.idx % this.cur.o.length]; return hypot2(f.x - s.pos.x, f.z - s.pos.z) > 6 ? f : { x: s.pos.x + this.dir * 30, z: s.pos.z }; } const P = this.prev ? this.prev.o[s.idx % this.prev.o.length] : this.base(this.atk)[0]; return P; }
  // ── 전과 ──
  onKill(v, k) {
    if (this.isAtk(v) && this.phase !== 'brief') { if (this.men > 0) { this.men--; if (this.men === 0) this.say('last'); else if (!this.lowed && this.men <= Math.ceil(this.max * 0.25)) { this.lowed = true; this.say('low'); } } }
    if (!k || k.team === v.team) return; if (!this.isAtk(v) && this.phase === 'push') { this.men = Math.min(this.max, this.men + 1); if (!k.support) this.m.award(k, 25, '추격', 'bonus'); }
    if (!k.support && this.phase === 'fight') for (const f of this.cur.o) if (hypot2(v.pos.x - f.x, v.pos.z - f.z) < f.r + 3 || hypot2(k.pos.x - f.x, k.pos.z - f.z) < f.r) { this.m.award(k, 30, this.isAtk(k) ? '목표 공격' : '목표 방어', 'bonus'); break; }
  }
  // ── 진행 ──
  step(dt) {
    this.m.left = 3600; const want = this.phase === 'brief' ? 0.05 : 0.1 + (this.i / this.total) * 0.5 + (this.bat - 1) * 0.08; if (!G.map.indoor) G.storm += (want - G.storm) * Math.min(1, dt * 0.2);
    this.stepShells(dt); if (this.air) this.stepAir(dt); if (this.phase === 'brief') return; this.t -= dt;
    if (this.phase === 'prep') { if (this.t <= 0) this.charge(true); return; }
    if (this.phase === 'push' || this.phase === 'rest') { if (this.t <= 0) this.charge(this.phase === 'rest'); return; }
    this.secT += dt; this.fT += dt; for (const f of this.cur.o) this.capture(f, dt); if (this.phase !== 'fight') return; if (this.cur.o.every((f) => f.own === this.atk)) { this.breakthrough(); return; }
    this.support(dt); // 공세가 늘어지면 병력이 조금씩 빠져나간다
    if (this.fT > SLOW && this.men > 0) { if (!this.slow) this.say('slow'); this.slow += dt; if (this.slow > 5) { this.slow = 1e-6 + (this.slow - 5); this.men--; if (this.men === 0) this.say('last'); } }
    if (this.men <= 0) { const n = G.soldiers.filter((s) => s.alive && this.isAtk(s)).length; this.gone += dt; const busy = this.cur.o.some((f) => f.cnt[this.atk] > 0 && f.own !== this.atk); if (!n || (this.gone > 35 && !busy) || this.gone > 60) this.fallen(); } else this.gone = 0;
  }
  capture(f, dt) {
    const A = this.atk, D = this.def, c = f.cnt; c[0] = c[1] = 0; for (const s of G.soldiers) if (s.alive && hypot2(s.pos.x - f.x, s.pos.z - f.z) < f.r && Math.abs(s.pos.y - f.y) < 3.2) c[s.team]++;
    const n = c[A] - c[D]; f.contest = c[A] > 0 && c[D] > 0 && n === 0; f.up = 0; if (n) { f.up = Math.sign(n); f.v = clamp(f.v + (Math.sign(n) * dt * (0.55 + 0.45 * Math.min(3, Math.abs(n)))) / this.cap, 0, 1); } else if (!c[A] && !c[D]) f.v = clamp(f.v + (f.own === A ? 1 : -1) * dt * 0.06, 0, 1);
    const to = f.v >= 1 ? A : f.v <= 0 ? D : f.own; if (to === f.own) return; f.own = to; for (const s of G.soldiers) if (s.alive && s.team === to && hypot2(s.pos.x - f.x, s.pos.z - f.z) < f.r) { s.caps++; this.m.award(s, to === A ? 200 : 150, to === A ? `${f.name} 점령` : `${f.name} 탈환`, 'cap'); } this.say(to === A ? 'take' : 'retake', f); this.wake();
  }
  // 구역 돌파
  breakthrough() {
    const old = this.cur, A = this.atk; this.i++; this.m.score[A] = this.i; for (const s of G.soldiers) if (s.team === A && (s.alive || s.isPlayer)) this.m.award(s, 200, '구역 돌파', 'op'); if (this.air) this.air.cool = 6; if (this.i >= this.total) { this.say('end', true); this.m.end(A); return; }
    this.men = Math.min(this.max, this.men + Math.round(this.max * 0.4)); this.lowed = this.men <= Math.ceil(this.max * 0.25); this.phase = 'push'; this.t = PUSH; this.secT = this.fT = this.slow = this.gone = 0; for (const q of this.m.queue) if (this.isAtk(q.s)) q.t = Math.min(q.t, 1 + q.s.idx * 0.15); for (const s of G.soldiers) if (this.isAtk(s) && !s.alive && !s.isPlayer && !this.m.queue.some((q) => q.s === s)) this.m.queue.push({ s, t: 1 + s.idx * 0.15 }); for (const s of this.friends()) { for (const w of s.weps) w.res = w.s.res; s.nades = Math.max(s.nades, s.nadeDef.count); } this.wake(); this.say('sector', old);
  }
  friends() { return G.soldiers.filter((s) => s.alive && this.isAtk(s)); }
  // 대대 전멸
  fallen() {
    this.lost++; this.m.score[this.def] = this.lost; for (const s of G.soldiers) if (!this.isAtk(s)) this.m.award(s, 200, '대대 격퇴', 'op'); this.shells.length = 0; if (this.bat >= this.bats) { this.say('end', false); this.m.score[this.def] = this.total; this.m.end(this.def); return; }
    this.bat++; this.men = this.max; this.lowed = false; this.gone = this.secT = this.fT = this.slow = 0; for (const f of this.cur.o) { f.v = 0; f.own = this.def; f.contest = false; } this.phase = 'rest'; this.t = REST;
    for (const s of G.soldiers) if (this.isAtk(s) && !s.isPlayer) { if (s.alive) continue; if (!this.m.queue.some((q) => q.s === s)) this.m.queue.push({ s, t: 2.5 + s.idx * 0.35 }); } this.wake(); this.say('fallen'); this.kind = this.bat - (3 - this.bats) >= 3 || this.bats === 1 ? 'air' : 'gun'; if (this.kind === 'air' && this.sky) this.launch(); this.say('arrive');
  }
  charge(big) { this.phase = 'fight'; this.t = 0; this.fT = 0; this.wake(); if (big) { this.supT = this.bat === 1 ? 1e9 : 20; this.barrage(this.bat === 1 && !this.i ? 7 : 5, 0.5); this.screen(); } this.say('charge', big); }
  // ── 지원 화력: 둘째 대대는 포격, 셋째 대대는 비행선(실내에서는 더 잦은 포격) ──
  support(dt) { this.supT -= dt; if (this.supT > 0 || this.bat === 1 || this.air) return; this.supT = this.kind === 'air' ? 19 : 27; this.barrage(this.kind === 'air' ? 6 : 5, 0); this.say('barrage'); }
  // 떨어질 자리: 아직 빼앗지 못한 목표 근처. 절반쯤은 방어군 가까이
  aim(f) { const r = this.r, L = G.soldiers.filter((s) => s.alive && !this.isAtk(s) && hypot2(s.pos.x - f.x, s.pos.z - f.z) < 24), t = L.length && r.chance(0.5) ? r.pick(L).pos : f, a = r.next() * 6.283, d = t === f ? r.range(1, 11) : r.range(1.5, 5), x = clamp(t.x + Math.cos(a) * d, -G.map.bx, G.map.bx), z = clamp(t.z + Math.sin(a) * d, -G.map.bz, G.map.bz), h = G.world.height(x, z), y = this.sky ? Math.max(h, G.world.floorBelow(x, 40, z, 60)) : Math.max(h, G.world.floorBelow(x, f.y + 1.5, z, 5)); return { x, y: y > -50 ? y : f.y, z }; }
  // 연막탄: 돌격이 시작될 때 목표 앞을 가려 준다
  screen() { for (const f of this.cur.o) for (const s of [-1, 1]) { const x = f.x - this.dir * (f.r + 7), z = f.z + s * 5.5, h = G.world.height(x, z), y = Math.max(h, this.sky ? G.world.floorBelow(x, 40, z, 60) : G.world.floorBelow(x, f.y + 1.5, z, 5)); if (y < -50) continue; this.shell({ x, y, z }, 0.7 + this.r.range(0, 0.7), 6.4, 0, 'smoke'); } }
  barrage(n, first) { const L = this.cur.o.filter((f) => f.own === this.def); if (!L.length) return; for (let i = 0; i < n; i++) this.shell(this.aim(L[i % L.length]), 1.7 + first + i * this.r.range(0.45, 0.85), 5.6, 105, 'shell'); }
  shell(p, T, r, dmg, wep, from) { const q = { ...p, t: T, T, r, dmg, wep, from: from || null, id: ++this.m.uid, w: false }; this.shells.push(q); return q; }
  stepShells(dt) {
    for (let i = this.shells.length - 1; i >= 0; i--) { const q = this.shells[i]; q.t -= dt; if (!q.w && q.t < 1.6 && q.wep !== 'smoke') { q.w = true; ev.emit('incoming', q); } if (q.t > 0) continue; this.shells.splice(i, 1); if (q.wep === 'smoke') { this.m.combat.smokes.push({ x: q.x, y: q.y + 1.6, z: q.z, r: q.r, start: G.time, end: G.time + 17 }); this.say('smoke', q); continue; } const g = this.gunner(q.wep, q.wep === 'bomb' ? '비행선 눈고래' : '포병대'); g.pos.x = q.from ? q.from.x : -this.dir * 120; g.pos.z = q.from ? q.from.z : 0; this.m.combat.explode(q.x, q.y + 0.3, q.z, q.r, q.dmg, g, q.wep); }
  }
  // ── 장갑 비행선 ──
  launch() { const d = { easy: 0.8, normal: 1, hard: 1.1, elite: 1.25 }[this.m.o.difficulty] || 1, z = this.r.range(-20, 20); this.air = { x: -this.dir * 210, y: SHIP.alt + 14, z, yaw: this.dir > 0 ? -Math.PI / 2 : Math.PI / 2, vx: 0, vz: 0, hp: Math.round(2600 * d), maxHp: Math.round(2600 * d), a: this.r.next() * 6.283, cool: 9, down: 0, hit: 0 }; }
  stepAir(dt) {
    const S = this.air, f = this.cur.o, cx = f.reduce((a, q) => a + q.x, 0) / f.length - this.dir * 8, cz = f.reduce((a, q) => a + q.z, 0) / f.length * 0.5; if (S.down) { S.down += dt; S.vy = (S.vy || 0) - dt * (S.down < 3 ? 1.2 : 3.4); S.y += S.vy * dt; S.x += S.vx * dt; S.z += S.vz * dt; S.roll = (S.roll || 0) + dt * 0.05; S.pitch = Math.max(-0.42, (S.pitch || 0) - dt * 0.07); if (S.y < 8 && !S.boom) { S.boom = true; ev.emit('airCrash', S); } if (S.y < -20) { this.air = null; } return; }
    S.a += dt * 0.085; const tx = cx + Math.cos(S.a) * 24, tz = cz + Math.sin(S.a) * 13, dx = tx - S.x, dz = tz - S.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d > 60 ? 13 : 4.2, d), k = Math.min(1, dt * 0.6); S.vx += ((dx / d) * v - S.vx) * k; S.vz += ((dz / d) * v - S.vz) * k; S.x += S.vx * dt; S.z += S.vz * dt; S.y += (SHIP.alt + Math.sin(G.time * 0.4) * 1.5 - S.y) * Math.min(1, dt * 0.25); const w = Math.atan2(-S.vx, -S.vz); let q = w - S.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); S.yaw += clamp(q, -dt * 0.16, dt * 0.16);
    if (this.phase !== 'fight' || d > 70) return; S.cool -= dt; if (S.cool > 0) return; const L = f.filter((o) => o.own === this.def); if (!L.length) return; S.cool = this.r.range(8.5, 12); const o = this.r.pick(L), n = 3; for (let i = 0; i < n; i++) this.shell(this.aim(o), 1.9 + i * 0.5, 6.2, 115, 'bomb', { x: S.x + (i - 1) * 6 * Math.sin(S.yaw), y: S.y - 9, z: S.z + (i - 1) * 6 * Math.cos(S.yaw) }); this.say('bomb');
  }
  // 총알과 비행선(긴 타원체). 방어군의 총알만 피해를 준다
  hitAir(b, dx, dy, dz, max) {
    const S = this.air; if (!S || S.down || b.s.team !== this.def) return false; const c = Math.cos(S.yaw), n = Math.sin(S.yaw), rel = [b.x - S.x, b.y - S.y, b.z - S.z], lx = (rel[0] * c - rel[2] * n) / SHIP.R, ly = rel[1] / SHIP.R, lz = (rel[0] * n + rel[2] * c) / SHIP.L, ux = (dx * c - dz * n) / SHIP.R, uy = dy / SHIP.R, uz = (dx * n + dz * c) / SHIP.L, A = ux * ux + uy * uy + uz * uz, B = lx * ux + ly * uy + lz * uz, C = lx * lx + ly * ly + lz * lz - 1, q = B * B - A * C; if (q < 0) return false; const t = (-B - Math.sqrt(q)) / A; if (t < 0 || t > max) return false;
    const a = this.m.combat.dmgAt(b.S, b.dist + t) * b.s.mod.dmg; S.hp -= a; S.hit = G.time; ev.emit('airHit', b.s, { x: b.x + dx * t, y: b.y + dy * t, z: b.z + dz * t }); b.s.stHits = (b.s.stHits || 0) + 1; if (S.hp <= 0) { S.hp = 0; S.down = 1e-3; S.vy = 0; this.shells = this.shells.filter((x) => x.wep !== 'bomb'); this.m.award(b.s, 800, '비행선 격추', 'op'); this.kind = 'gun'; this.supT = 40; this.say('airDown', b.s); } return true;
  }
  // ── 표시 ──
  markers() { if (this.phase === 'brief') return []; const lock = this.phase !== 'fight', A = this.atk; return this.cur.o.map((f) => ({ x: f.x, y: f.y + 2.8, z: f.z, r: f.r, label: f.n, name: f.name, team: f.own, prog: f.own === A ? 1 - f.v : f.v, cap: f.own === A ? this.def : A, contest: f.contest, up: f.up, lock })); }
}
