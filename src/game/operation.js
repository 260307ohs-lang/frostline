// 오퍼레이션: 공격군이 구역을 하나씩 돌파하고, 방어군은 뒤로 물러나며 버틴다
// 진행 단계(phase): brief 작전 설명 → prep 돌격 준비 → fight 교전 → push 전선 이동 → (fight…) / rest 다음 대대 도착 → fight
import { G, ev } from '../core/g.js';
import { hypot2, clamp } from '../core/math.js';
import { MASK, RayHit } from '../engine/physics.js';
import { Base } from './modebase.js';
import { sectorsOf, LETTER, BAL, LATE, FAST, KINDS, GROW, GUNS, opOf } from './ops.js';
import { Tank, Wing, ell, POWER } from './armor.js';
import { WEAPONS } from './weapons.js';
import { ArmoredTrain, Swarm, SUIT, plate } from './forces.js';
import { DEEP, SQUAD, Fires, guard } from './deep.js';
const CAP = 34, PREP = 9.6, PUSH = 14.4, REST = 14.4, SLOW = 210; // 점령 시간, 단계별 길이, 공세가 늘어지면 병력이 빠지기 시작하는 시점(초)
export const SHIP = { L: 25, R: 6.4, alt: 50 }; // 비행선 반길이, 반지름, 고도
export const PLANE = { alt: 46, R: 40, v: 23, wave: 6 }; // 수송기 고도(전장 바닥 기준), 맴도는 반지름, 속도, 강하 간격(초)
const HARD = { easy: 1.3, normal: 1, hard: 0.88, elite: 0.78 };
export class Operation extends Base {
  static id = 'op'; static title = '오퍼레이션'; static desc = '웅장한 음악과 함께 구역을 하나씩 빼앗는 대규모 작전. 공격이나 방어를 고른다.'; static limit = 4; static time = 3600;
  start() {
    const m = this.m, o = m.o, M = G.map; this.info = opOf(M.id); this.atk = o.side === 'def' ? 1 : 0; this.def = 1 - this.atk; this.one = !!M.op; this.dir = this.atk && !this.one ? -1 : 1; this.r = m.rng.fork('op');
    const L = sectorsOf(M.id, this.atk, this.one); this.S = L.map(([n, ...f], i) => ({ n, i, last: i === L.length - 1, o: f.map((q, k) => { const p = G.nav.pos(G.nav.nearest(q.x, q.y, q.z)); return { n: LETTER[k], name: q.n, x: p.x, y: p.y, z: p.z, r: q.r, v: 0, own: this.def, cnt: [0, 0], contest: false }; }) })); if (o.sec) { /* 캠페인: 일부 구역만. 앞 구역은 이미 빼앗은 곳 */ this.S = this.S.slice(0, o.sec[1]); this.S.forEach((q, i) => { q.last = i === this.S.length - 1; if (i < o.sec[0]) for (const f of q.o) { f.own = this.atk; f.v = 1; } }); }
    this.cap = CAP * (FAST[M.id] || 1); this.total = m.limit = this.S.length; this.i = this.i0 = o.sec ? o.sec[0] : 0; m.score[this.atk] = this.i; this.per = o.perTeam || 8; const d = HARD[o.difficulty] || 1; this.bat = 1; this.bats = clamp(o.bats || 3, 1, 3); const all = (this.per * 4.2 + 5) * (this.atk ? 1.12 / d : d) * (BAL[M.id] || 1) * Math.min(1, 0.55 + (this.total - this.i0) * 0.1); this.size = GROW.slice(3 - this.bats).map((k) => Math.round(all * k)); this.men = this.max = this.size[0]; this.lost = 0;
    this.phase = 'brief'; this.t = 1e9; this.secT = 0; this.fT = 0; this.pIn = false; this.shells = []; this.supT = 1e9; this.air = null; this.plane = null; this.tanks = []; this.wing = null; this.train = null; this.swarm = null; this.suits = 0; this.mySuit = false; this.deep = []; this.squad = { flame: 0, shield: 0 }; this.mySet = ''; this.fires = new Fires(this); this.atT = 0; this.used = []; this.lot = m.rng.fork('sup'); this.crates = []; this.crT = 0; this.toll = 0; this.tollT = 0; this.kind = 'gun'; this.slow = 0; this.sky = !(M.indoor || M.cut); this.gone = 0; this.lowed = false; this.bk = { score: 0 };
    // 포격의 주인. 병사 목록에는 없지만 전과를 기록할 대상이 필요하다
    this.gunner = (wep, name) => (this['g_' + wep + name] = this['g_' + wep + name] || { id: -1, team: this.atk, name, support: true, alive: false, hp: 0, maxHp: 1, pos: { x: 0, y: 30, z: 0 }, mod: { dmg: 1 }, k: 0, d: 0, a: 0, streak: 0, score: 0, hs: 0, caps: 0 });
  }
  // 살아서 싸우고 있는 지원. 다음 대대가 와도 남아 있으면 그대로 겹쳐 싸운다
  has(k) { const u = (q) => !!q && !q.down; return k === 'air' ? u(this.air) : k === 'para' ? u(this.plane) : k === 'tank' ? this.tanks.some(u) : k === 'wing' ? !!this.wing && this.wing.L.some(u) : k === 'train' ? u(this.train) : k === 'drone' ? !!this.swarm && this.swarm.hp > 0 : k === 'suit' ? this.suits > 0 || G.soldiers.some((s) => s.alive && s.suit) : SQUAD[k] ? this.squad[k] > 0 || G.soldiers.some((s) => s.alive && s.kit === k) : this.deep.some((q) => q.kind === k && q.live); }
  get force() { return Object.keys(KINDS).filter((k) => this.has(k)); }
  get heavy() { return this.tanks.some((q) => !q.down) || (!!this.train && !this.train.down) || this.has('suit') || this.deep.some((q) => q.heavy && q.live); }
  // 시험과 연출에서 쓰는 이름: 살아 있는 첫 육상함
  get tank() { return this.tanks.find((q) => !q.down) || this.tanks[0] || null; } set tank(v) { this.tanks = v ? [v] : []; }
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
  canSpawn() { const s = G.player; if (!this.isAtk(s)) return true; if (this.phase === 'rest') return !this.awaiting; return this.men > 0; }
  get wait() { return this.phase === 'rest' ? (this.awaiting ? '수송기가 도착하면 뛰어내립니다' : '') : '다음 대대가 도착하면 복귀합니다'; }
  // 공수부대: 수송기가 구역 위에 있을 때만 뛰어내릴 수 있다
  get awaiting() { return this.kind === 'para' && !!this.plane && !this.plane.down && !this.plane.ready; }
  get dropping() { return !!this.plane && !this.plane.down && this.plane.ready; }
  respawn(v) { if (!this.isAtk(v)) return 5.2 + (LATE[G.map.id] || 0); if (this.men <= 0) return -1; if (this.dropping) { const w = PLANE.wave; return 2.5 + w - ((G.time + 2.5) % w) + v.idx * 0.05; } return 5.3; }
  // 공격군은 남은 슈트가 있으면 입고 나온다(플레이어도 한 벌). 방어군은 넷에 하나가 대전차 로켓을 멘다
  gear(s) {
    s.suit = this.wear(s); if (s.suit) return (s.loS = s.loS || { ...(s.isPlayer ? this.m.lo : s.loadout), primary: 'm134', secondary: s.isPlayer ? 'deagle' : 'g18', grenade: 'frag', att: {}, camo: {} }); s.kit = this.dress(s); if (s.isPlayer) return s.kit ? { ...this.m.lo, ...SQUAD[s.kit].lo } : this.m.lo;
    if (s.kit) { const L = SQUAD[s.kit].lo; return (s.loK = s.loK || {})[s.kit] || (s.loK[s.kit] = { ...s.loadout, ...L }); } if (this.isAtk(s) || !this.heavy || s.idx % 4 !== 2) return s.loadout; return (s.loR = s.loR || { ...s.loadout, secondary: 'rpg', grenade: 'frag' });
  }
  wear(s) { if (!this.isAtk(s) || !this.suits) return false; if (s.isPlayer) { if (!this.mySuit) return false; this.mySuit = false; } else if (G.soldiers.reduce((a, q) => a + (q.alive && q.suit ? 1 : 0), 0) >= Math.max(3, Math.round(this.per * 0.38))) return false; this.suits--; return true; }
  // 땅속 전장의 돌격대: 남은 장비가 있으면 걸치고 나온다
  dress(s) { if (!this.isAtk(s)) return ''; if (s.isPlayer) { const k = this.mySet; this.mySet = ''; if (k && this.squad[k] > 0) { this.squad[k]--; return k; } return ''; } for (const k in SQUAD) if (this.squad[k] > 0 && G.soldiers.reduce((a, q) => a + (q.alive && q.kit === k ? 1 : 0), 0) < Math.max(2, Math.round(this.per * SQUAD[k].cap))) { this.squad[k]--; return k; } return ''; }
  // 총알이 슈트나 방패를 때렸을 때 남는 피해의 비율(match.damage 가 부른다)
  armor(v, i, amt, src) { return v.suit ? plate(v, i) : v.kit ? guard(this, v, i, amt, src) : 1; }
  burn(v, s) { this.fires.burn(v, s); }
  // 정전 때 알아볼 수 있는 거리의 비율. 공격군은 야시경을 쓴다
  dim(s) { let k = 0; for (const q of this.deep) if (q.k !== undefined && q.kind === 'dark') k = Math.max(k, q.k); return 1 - k * (this.isAtk(s) ? 0.2 : 0.7); }
  onSpawn(s) { const z = s.suit, Q = SQUAD[s.kit], pw = POWER[this.m.o.difficulty] || 1; s.big = z ? SUIT.big : 1; s.sh = s.shM = Q && Q.sh ? Math.round(Q.sh * pw) : 0; s.tk = 70; s.blew = false; s.burn = 0; s.maxHp = Q ? Math.round(Q.hp * pw) : z ? (s.isPlayer ? SUIT.me : Math.round(SUIT.hp * (POWER[this.m.o.difficulty] || 1))) : this.isAtk(s) && this.dropping ? 130 : 100; s.mod = { mv: z ? SUIT.mv : Q ? Q.mv : 1, rl: z ? 1.4 : 1, dmg: 1, rg: z ? 0.5 : 1, rd: z ? 8 : 5 }; s.vnt = z ? 6 : Q ? Q.vnt : s.isPlayer ? 0 : s.id % 4; }
  spawned(s) { if (s.isPlayer && !this.pIn) { this.pIn = true; if (this.phase === 'brief') { this.phase = 'prep'; this.t = PREP; this.say('prep'); } } }
  // 전선 뒤에서 다시 투입한다. 공격군은 방금 빼앗은 구역, 방어군은 다음 구역
  spot(s, opt) {
    if (opt && opt.mate && opt.mate.alive) return null; if (this.isAtk(s) && this.dropping) return this.drop(s); const at = this.isAtk(s), N = G.nav, r = this.r, early = this.phase === 'brief' || this.phase === 'prep', base = this.base(s.team), cand = [], cur = this.cur, f0 = Math.min(...cur.o.map((f) => this.ax(f))), f1 = Math.max(...cur.o.map((f) => this.ax(f)));
    const near = (p, rad, n, b) => { for (let i = 0; i < n; i++) cand.push([N.randomNear(r, p.x, p.y || 0, p.z, rad, 5), b]); };
    if (at) { const J = this.jump; if (!this.i && J) for (const z of J) near(z, 3.5, 2, 0); else if (!this.i) for (let i = 0; i < 8; i++) { const z = r.pick(base); near(z, z.r || 5, 1, 0); } else { for (const f of this.prev.o) near(f, 10, 6, 4); for (const p of G.map.pois) if (this.ax(p) < f0 - 14 && this.ax(p) > f0 - 46) near(p, 4, 1, -4); if (G.time - (this.bad || -99) < 6) for (const z of base) near(z, z.r || 5, 2, -10); } const Q = this.train; if (Q && !Q.down && Math.abs(Q.v) < 6 && Math.abs(Q.c) < (Q.ew ? G.map.bz : G.map.bx)) { const p = Q.at(Q.head - Q.len + 4, 0); if (Math.abs(p.x) < G.map.bx && Math.abs(p.z) < G.map.bz) near({ x: p.x, y: Q.y, z: p.z }, 8, 6, 9); } const B = this.deep.find((q) => q.kind === 'bore' && q.live && q.st === 'hold'); if (B) near({ x: B.x, y: B.y, z: B.sg * (B.wall - 9) }, 6, 7, 12); }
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
    if (v.suit && !this.suits && !G.soldiers.some((s) => s.alive && s.suit && s !== v)) this.lostCraft('suitDown', k); if (v.suit && k && !k.support && k.team !== v.team) this.m.award(k, 250, '슈퍼 슈트 격파', 'op'); if (v.kit) { const n = v.kit; if (!this.squad[n] && !G.soldiers.some((s) => s.alive && s.kit === n && s !== v)) this.lostCraft(n + 'Down', k); if (k && !k.support && k.team !== v.team) this.m.award(k, 50, n === 'flame' ? '화염병 처치' : '방패병 처치', 'op'); }
    if (k && k.support && k.team !== v.team) { this.toll++; this.tollT = 2.6; }
    if (!k || k.team === v.team) return; if (!this.isAtk(v) && this.phase === 'push') { this.men = Math.min(this.max, this.men + 1); if (!k.support) this.m.award(k, 25, '추격', 'bonus'); }
    if (!k.support && this.phase === 'fight') for (const f of this.cur.o) if (hypot2(v.pos.x - f.x, v.pos.z - f.z) < f.r + 3 || hypot2(k.pos.x - f.x, k.pos.z - f.z) < f.r) { this.m.award(k, 30, this.isAtk(k) ? '목표 공격' : '목표 방어', 'bonus'); break; }
  }
  // ── 진행 ──
  step(dt) {
    this.m.left = 3600; const want = this.phase === 'brief' ? 0.05 : 0.1 + (this.i / this.total) * 0.5 + (this.bat - 1) * 0.08; this.m.wx.base = want;
    this.stepShells(dt); if (this.air) this.stepAir(dt); if (this.plane) this.stepPlane(dt); for (const T of this.tanks.slice()) T.step(dt); if (this.wing) this.wing.step(dt); if (this.train) this.train.step(dt); if (this.swarm) this.swarm.step(dt); if (this.deep.length) this.deep = this.deep.filter((q) => q.step(dt)); this.fires.step(dt); if (this.toll && (this.tollT -= dt) <= 0) { const n = this.toll; this.toll = 0; this.say('toll', n); } if (this.crates.length) this.stepCrates(dt); if (this.phase === 'brief') return; this.t -= dt;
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
    this.men = Math.min(this.max, this.men + Math.round(this.max * (0.32 + this.i * 0.06))); /* 깊이 들어갈수록 더 많이 채워 준다 */ this.lowed = this.men <= Math.ceil(this.max * 0.25); this.phase = 'push'; this.t = PUSH; this.secT = this.fT = this.slow = this.gone = 0; for (const q of this.m.queue) if (this.isAtk(q.s)) q.t = Math.min(q.t, 1 + q.s.idx * 0.15); for (const s of G.soldiers) if (this.isAtk(s) && !s.alive && !s.isPlayer && !this.m.queue.some((q) => q.s === s)) this.m.queue.push({ s, t: 1 + s.idx * 0.15 }); for (const s of this.friends()) { for (const w of s.weps) w.res = w.s.res; s.nades = Math.max(s.nades, s.nadeDef.count); } this.wake(); this.say('sector', old);
  }
  friends() { return G.soldiers.filter((s) => s.alive && this.isAtk(s)); }
  // 대대 전멸
  fallen() {
    this.lost++; this.m.score[this.def] = this.lost; for (const s of G.soldiers) if (!this.isAtk(s)) this.m.award(s, 200, '대대 격퇴', 'op'); this.shells.length = 0; if (this.bat >= this.bats) { this.say('end', false); this.m.score[this.def] = this.total; this.m.end(this.def); return; }
    this.bat++; this.men = this.max = this.size[this.bat - 1]; this.lowed = false; this.gone = this.secT = this.fT = this.slow = 0; for (const f of this.cur.o) { f.v = 0; f.own = this.def; f.contest = false; } this.phase = 'rest'; this.t = REST;
    for (const s of G.soldiers) if (this.isAtk(s) && !s.isPlayer) { if (s.alive) continue; if (!this.m.queue.some((q) => q.s === s)) this.m.queue.push({ s, t: 2.5 + s.idx * 0.35 }); } this.wake(); this.say('fallen'); this.kind = this.help(); this.say('arrive');
  }
  // 이번 대대에 더해질 지원을 뽑는다. 마지막 대대는 큰 병기부터 고른다. sup 은 시험용(예: 'tank,air')
  help() {
    const w = String(this.m.o.sup || '').split(',')[this.bat - 2], L = this.lot.shuffle(Object.keys(KINDS).filter((k) => !this.used.includes(k) && !KINDS[k].deep === !G.map.breach && (this.sky || !KINDS[k].sky) && (!KINDS[k].rail || G.map.line))), O = this.bat >= this.bats ? [...L.filter((k) => KINDS[k].big), ...L.filter((k) => !KINDS[k].big)] : L; if (w === 'gun') return w; for (const k of KINDS[w] ? [w, ...O] : O) if (this.bring(k)) { this.used.push(k); return k; } return 'gun';
  }
  bring(k) {
    if (k === 'air') this.launch(); else if (k === 'para') { this.men = this.max = Math.round(this.max * 1.3); /* 공수부대는 병력이 더 많다 */ this.fly(); for (const q of this.m.queue) if (this.isAtk(q.s)) q.t = 5.3 + q.s.idx * 0.24; } else if (k === 'tank') { const n = clamp(Math.round(this.per / 6) + (this.bat >= this.bats ? 1 : 0), 2, 4); let c = 0; for (let i = 0; i < n; i++) { const T = Tank.make(this); if (T) { this.tanks.push(T); c++; } } if (!c) return false; } else if (k === 'wing') this.wing = new Wing(this); else if (k === 'train') { const T = ArmoredTrain.make(this); if (!T) return false; this.train = T; } else if (k === 'drone') { const w = new Swarm(this); if (this.swarm) w.add(this.swarm); this.swarm = w; } else if (k === 'suit') { this.suits += Math.round(this.per * 0.72) + (this.bat >= this.bats ? 3 : 0); this.mySuit = true; } else if (SQUAD[k]) { this.squad[k] += Math.round(this.per * SQUAD[k].n) + (this.bat >= this.bats ? 3 : 0); this.mySet = k; } else if (DEEP[k]) { const f = DEEP[k].make(this), old = this.deep.find((q) => q.kind === k && q.live); if (!f) return false; if (old && f.add) { f.add(old); this.deep = this.deep.filter((q) => q !== old); } this.deep.push(f); if (k === 'dark') this.men = this.max = Math.round(this.max * 1.12); } else return false; this.atT = 6; return true;
  }
  // 지원 하나를 통째로 잃었다. 다른 지원은 그대로 싸운다
  lostCraft(k, s) { if (k === { para: 'planeDown', air: 'airDown', tank: 'tankDown', wing: 'wingDown', train: 'trainDown', drone: 'droneDown', suit: 'suitDown', bore: 'boreDown', dark: 'darkDown', bot: 'botDown', flame: 'flameDown', shield: 'shieldDown' }[this.kind]) this.kind = 'gun'; this.say(k, s); }
  get rank() { return this.bat - 1 + 3 - this.bats; }
  charge(big) { this.phase = 'fight'; this.t = 0; this.fT = 0; this.wake(); if (this.wing) this.wing.rush(); if (this.air) this.air.cool = Math.min(this.air.cool, 4); if (big) { this.supT = GUNS[this.rank][0] * 0.75; this.crT = 3; this.barrage(this.bat === 1 && this.i === this.i0 ? 7 : 4 + this.rank, 0.5); this.screen(); } this.say('charge', big); }
  // ── 지원 화력 ── 포격은 첫 대대부터 끊이지 않고, 대대가 거듭될수록 잦아진다. 방어군에게는 대전차 로켓 상자가 온다
  support(dt) { if (this.dropping && (this.crT -= dt) <= 0) { this.crT = 27; this.supply(); } if (this.heavy && (this.atT -= dt) <= 0) { this.atT = 42; this.arms(); } if ((this.supT -= dt) > 0) return; const [t, n] = GUNS[this.rank]; this.supT = t * this.r.range(0.9, 1.1); this.barrage(n, 0); this.say('barrage'); }
  // 떨어질 자리: 지붕 밖에 있는 방어군을 먼저 노리고, 달리고 있으면 앞질러 떨어뜨린다. 없으면 목표 둘레. through 는 지붕을 뚫고 안에서 터질 확률
  aim(f, T = 1.8, through = 0.2) {
    const r = this.r, L = G.soldiers.filter((s) => s.alive && !this.isAtk(s) && hypot2(s.pos.x - f.x, s.pos.z - f.z) < 32), O = this.sky ? L.filter((s) => this.open(s)) : L, deep = r.chance(through), P = deep || !O.length ? L : O, t = P.length && r.chance(0.78) ? r.pick(P) : null; if (t) return this.land(t.pos.x + t.vel.x * T * 0.5, t.pos.z + t.vel.z * T * 0.5, r.range(0, 3), t.pos.y, deep || !this.sky); return this.land(f.x, f.z, r.range(1, f.r + 4), f.y, deep || !this.sky);
  }
  // (x, z) 둘레 e 안의 바닥. deep 이면 지붕 밑(y0 층)이고, 뚫고 지나간 지붕 높이를 함께 준다
  land(x, z, e, y0, deep) { const r = this.r, W = G.world, a = r.next() * 6.283; x = clamp(x + Math.cos(a) * e, -G.map.bx, G.map.bx); z = clamp(z + Math.sin(a) * e, -G.map.bz, G.map.bz); const h = W.height(x, z), up = this.sky ? Math.max(h, W.floorBelow(x, 45, z, 70)) : -99, y = deep ? Math.max(h, W.floorBelow(x, y0 + 1.5, z, 6)) : up; const p = { x, y: y > -50 ? y : y0, z }; if (deep && up > p.y + 1.8) p.roof = up; return p; }
  open(s) { const p = s.pos; return !G.world.blocked(p.x, p.y + 1.95, p.z, p.x, p.y + 34, p.z, MASK.MOVE); }
  // 연막탄: 돌격이 시작될 때 목표 앞을 가려 준다
  screen() { for (const f of this.cur.o) for (const s of [-1, 1]) { const x = f.x - this.dir * (f.r + 7), z = f.z + s * 5.5, h = G.world.height(x, z), y = Math.max(h, this.sky ? G.world.floorBelow(x, 40, z, 60) : G.world.floorBelow(x, f.y + 1.5, z, 5)); if (y < -50) continue; this.shell({ x, y, z }, 0.7 + this.r.range(0, 0.7), 6.4, 0, 'smoke'); } }
  // 이동 탄막: 처음 몇 발은 목표 앞을 때리고, 나머지가 목표 위로 쏟아진다
  barrage(n, first) { const L = this.cur.o.filter((f) => f.own === this.def), r = this.r; if (!L.length) return; let t = 1.7 + first; for (let i = 0; i < n; i++) { const f = L[i % L.length], p = i < n * 0.22 ? this.land(f.x - this.dir * (f.r + r.range(2, 9)), f.z + r.range(-9, 9), 0, f.y, !this.sky) : this.aim(f, t); this.shell(p, t, 6.6, 138, 'shell'); t += r.range(0.18, 0.5); } }
  shell(p, T, r, dmg, wep, from) { const q = { ...p, t: T, T, r, dmg, wep, from: from || null, id: ++this.m.uid, w: false }; this.shells.push(q); return q; }
  stepShells(dt) {
    for (let i = this.shells.length - 1; i >= 0; i--) { const q = this.shells[i]; q.t -= dt; if (!q.w && q.t < 1.6 && (q.wep === 'shell' || q.wep === 'bomb')) { q.w = true; ev.emit('incoming', q); } if (q.t > 0) continue; this.shells.splice(i, 1); if (q.wep === 'smoke') { this.m.combat.smokes.push({ x: q.x, y: q.y + 1.6, z: q.z, r: q.r, start: G.time, end: G.time + 17 }); this.say('smoke', q); continue; } const g = this.gunner(q.wep, q.who === 'wing' ? '폭격기 편대' : q.who === 'train' ? '장갑열차' : q.who === 'drone' ? '드론 떼' : q.who === 'bore' ? '굴착 전차' : q.wep === 'bomb' ? '비행선 눈고래' : q.wep === 'cannon' ? '육상함' : q.wep === 'flak' ? '비행선 눈고래' : '포병대'); g.pos.x = q.from ? q.from.x : -this.dir * 120; g.pos.z = q.from ? q.from.z : 0; this.m.combat.explode(q.x, q.y + 0.3, q.z, q.r, q.dmg, g, q.wep); }
  }
  // ── 장갑 비행선 ──
  launch() { const d = POWER[this.m.o.difficulty] || 1, z = this.r.range(-20, 20); this.air = { x: -this.dir * 210, y: SHIP.alt + 14, z, yaw: this.dir > 0 ? -Math.PI / 2 : Math.PI / 2, vx: 0, vz: 0, hp: Math.round(3200 * d), maxHp: Math.round(3200 * d), a: this.r.next() * 6.283, cool: 5, fl: 4, lit: 1, down: 0, hit: 0 }; }
  stepAir(dt) {
    const S = this.air, f = this.cur.o, cx = f.reduce((a, q) => a + q.x, 0) / f.length - this.dir * 8, cz = f.reduce((a, q) => a + q.z, 0) / f.length * 0.5; if (S.down) { S.down += dt; S.vy = (S.vy || 0) - dt * (S.down < 3 ? 1.2 : 3.4); S.y += S.vy * dt; S.x += S.vx * dt; S.z += S.vz * dt; S.roll = (S.roll || 0) + dt * 0.05; S.pitch = Math.max(-0.42, (S.pitch || 0) - dt * 0.07); if (S.y < 8 && !S.boom) { S.boom = true; ev.emit('airCrash', S); } if (S.y < -20) { this.air = null; } return; }
    if (S.leave) { S.vx += (-this.dir * 12 - S.vx) * Math.min(1, dt * 0.5); S.vz *= 1 - Math.min(1, dt * 0.5); S.x += S.vx * dt; S.z += S.vz * dt; S.y += dt * 1.6; const q = Math.atan2(Math.sin(Math.atan2(-S.vx, -S.vz) - S.yaw), Math.cos(Math.atan2(-S.vx, -S.vz) - S.yaw)); S.yaw += clamp(q, -dt * 0.22, dt * 0.22); if (Math.abs(S.x) > 260) this.air = null; return; }
    S.a += dt * 0.085; const tx = cx + Math.cos(S.a) * 24, tz = cz + Math.sin(S.a) * 13, dx = tx - S.x, dz = tz - S.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d > 60 ? 13 : 4.2, d), k = Math.min(1, dt * 0.6); S.vx += ((dx / d) * v - S.vx) * k; S.vz += ((dz / d) * v - S.vz) * k; S.x += S.vx * dt; S.z += S.vz * dt; S.y += (SHIP.alt + (this.plane || this.wing ? 15 : 0) + Math.sin(G.time * 0.4) * 1.5 - S.y) * Math.min(1, dt * 0.25); const w = Math.atan2(-S.vx, -S.vz); let q = w - S.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); S.yaw += clamp(q, -dt * 0.16, dt * 0.16);
    if (this.phase !== 'fight' || d > 70) return; this.flak(S, dt); S.cool -= dt; if (S.cool > 0) return; const L = f.filter((o) => o.own === this.def); if (!L.length) return; S.cool = this.r.range(12.5, 16); const o = this.r.pick(L), n = 5; for (let i = 0; i < n; i++) { const t = 1.9 + i * 0.3, k = (i - 2) * 2.8; this.shell(this.aim(o, t, 0.45), t, 7.2, 150, 'bomb', { x: S.x + k * Math.sin(S.yaw), y: S.y - 9, z: S.z + k * Math.cos(S.yaw) }); } this.say('bomb');
  }
  // 배 밑 포탑의 기관포와 탐조등: 밖에 나와 있는 방어군을 비추고(공격군에게 위치가 보인다) 유탄을 퍼붓는다
  flak(S, dt) {
    const r = this.r, y = S.y - SHIP.R - 2.9, see = (s, R) => s.alive && !this.isAtk(s) && hypot2(s.pos.x - S.x, s.pos.z - S.z) < R && !G.world.blocked(S.x, y, S.z, s.pos.x, s.pos.y + 1.6, s.pos.z, MASK.SIGHT); if ((S.lit -= dt) <= 0) { S.lit = 0.8; const g = this.gunner('bomb', '비행선 눈고래'); for (const s of G.soldiers) if (see(s, 46)) { if (s.isPlayer && s.spotted < G.time) this.say('lit'); s.spotted = Math.max(s.spotted, G.time + 2); this.m.spotBy.set(s.id, g); } }
    if ((S.fl -= dt) > 0) return; const L = G.soldiers.filter((s) => see(s, 52)); if (!L.length) { S.fl = 1; return; } S.fl = r.range(4, 5.8); const t = r.pick(L); for (let i = 0; i < 6; i++) { const T = 0.62 + i * 0.15, a = r.next() * 6.283, e = r.range(0.2, 2.6), x = t.pos.x + t.vel.x * T * 0.7 + Math.cos(a) * e, z = t.pos.z + t.vel.z * T * 0.7 + Math.sin(a) * e, h = Math.max(G.world.height(x, z), G.world.floorBelow(x, t.pos.y + 1.7, z, 6)); this.shell({ x, y: h, z }, T, 3.1, 50, 'flak', { x: S.x, y, z: S.z }); }
  }
  // 총알과 비행선(긴 타원체). 방어군의 총알만 피해를 준다
  hitAir(b, dx, dy, dz, max) {
    const S = this.air; if (!S || S.down || b.s.team !== this.def) return false; const c = Math.cos(S.yaw), n = Math.sin(S.yaw), rel = [b.x - S.x, b.y - S.y, b.z - S.z], lx = (rel[0] * c - rel[2] * n) / SHIP.R, ly = rel[1] / SHIP.R, lz = (rel[0] * n + rel[2] * c) / SHIP.L, ux = (dx * c - dz * n) / SHIP.R, uy = dy / SHIP.R, uz = (dx * n + dz * c) / SHIP.L, A = ux * ux + uy * uy + uz * uz, B = lx * ux + ly * uy + lz * uz, C = lx * lx + ly * ly + lz * lz - 1, q = B * B - A * C; if (q < 0) return false; const t = (-B - Math.sqrt(q)) / A; if (t < 0 || t > max) return false;
    const a = this.m.combat.dmgAt(b.S, b.dist + t) * b.s.mod.dmg; S.hp -= a * (b.s.isPlayer ? 1 : 0.25); S.hit = G.time; ev.emit('airHit', b.s, { x: b.x + dx * t, y: b.y + dy * t, z: b.z + dz * t }); b.s.stHits = (b.s.stHits || 0) + 1; if (S.hp <= 0) { S.hp = 0; S.down = 1e-3; S.vy = 0; this.shells = this.shells.filter((x) => x.wep !== 'bomb'); this.m.award(b.s, 800, '비행선 격추', 'op'); this.lostCraft('airDown', b.s); } return true;
  }
  // ── 수송기와 공수부대 ── 구역 위를 맴돌며 병사와 보급 상자를 떨어뜨린다
  fly() { const d = POWER[this.m.o.difficulty] || 1, f = this.cur.o, x = f.reduce((a, q) => a + q.x, 0) / f.length, hp = Math.round(1000 * d); this.plane = { x: x - this.dir * 205, y: this.floor() + PLANE.alt + 5, z: this.r.range(-12, 12), yaw: this.dir > 0 ? -Math.PI / 2 : Math.PI / 2, roll: 0, pitch: 0, v: 42, hp, maxHp: hp, s: this.r.chance(0.5) ? 1 : -1, down: 0, hit: 0, ready: false, leave: false }; }
  floor() { return Math.max(...this.cur.o.map((f) => f.y), 0); }
  stepPlane(dt) {
    const S = this.plane, f = this.cur.o; if (S.down) { S.down += dt; S.vy = (S.vy || 0) - dt * (S.down < 1.4 ? 2 : 8); S.y += S.vy * dt; S.x -= Math.sin(S.yaw) * S.v * dt; S.z -= Math.cos(S.yaw) * S.v * dt; S.yaw += S.roll * dt * 0.35; S.roll += dt * S.s * 0.55; S.pitch = Math.max(-0.75, S.pitch - dt * 0.2); const h = G.world.height(clamp(S.x, -G.map.half, G.map.half), clamp(S.z, -G.map.half, G.map.half)); if (S.y < h + 2.5 && !S.boom) { S.boom = true; ev.emit('airCrash', S, 0.55); } if (S.y < h - 9) this.plane = null; return; }
    const cx = f.reduce((a, q) => a + q.x, 0) / f.length - this.dir * 7, cz = (f.reduce((a, q) => a + q.z, 0) / f.length) * 0.6, dx = S.x - cx, dz = S.z - cz, d = Math.hypot(dx, dz) || 1, k = clamp((d - PLANE.R) / 20, -1, 1), t = 1 - Math.abs(k) * 0.75; let ux = (-dz / d) * S.s * t - (dx / d) * k, uz = (dx / d) * S.s * t - (dz / d) * k; if (S.leave) { ux = this.dir; uz = 0; }
    let q = Math.atan2(-ux, -uz) - S.yaw; q = clamp(Math.atan2(Math.sin(q), Math.cos(q)) * 1.8, -0.72, 0.72); S.roll += (q * 0.85 - S.roll) * Math.min(1, dt * 1.6); S.yaw += q * dt; S.v += ((S.leave ? 44 : d > 74 ? 42 : PLANE.v) - S.v) * Math.min(1, dt * 1.3); S.x -= Math.sin(S.yaw) * S.v * dt; S.z -= Math.cos(S.yaw) * S.v * dt; S.y += (this.floor() + PLANE.alt + (S.leave ? 30 : 0) - S.y) * Math.min(1, dt * 0.4); S.ready = !S.leave && d < 60; if (S.leave && Math.abs(S.x) > 260) this.plane = null;
  }
  // 뛰어내릴 병사의 위치와 내릴 자리. 교전 중에는 목표 둘레, 준비 중에는 우리 쪽
  drop(s) {
    const S = this.plane, r = this.r, bx = G.map.bx - 4, bz = G.map.bz - 4, x = clamp(S.x + Math.sin(S.yaw) * 8, -bx, bx), z = clamp(S.z + Math.cos(S.yaw) * 8, -bz, bz), p = this.site(x, z, s); return { x, y: S.y - 2.6, z, yaw: Math.atan2(-(p.x - x), -(p.z - z)), jump: { tx: p.x, tz: p.z, at: s.isPlayer ? 27 : r.range(23, 35), vx: -Math.sin(S.yaw) * S.v * 0.45, vz: -Math.cos(S.yaw) * S.v * 0.45 } };
  }
  site(x, z, s) {
    const N = G.nav, W = G.world, r = this.r, L = this.cur.o.filter((f) => f.own === this.def), fight = this.phase === 'fight', f = r.pick(L.length ? L : this.cur.o), f0 = Math.min(...this.cur.o.map((q) => this.ax(q))), en = G.soldiers.filter((e) => e.alive && !this.isAtk(e)), q = fight ? f : { x: f.x - this.dir * (f.r + 20), y: 0, z: f.z }; let best = null, bs = -1e9;
    for (let i = 0; i < 16; i++) { const k = N.randomNear(r, q.x, q.y || 0, q.z, fight ? 25 : 17, 5); if (k < 0) continue; const X = N.px(k), Y = N.Y[k], Z = N.pz(k); if (W.raycast(X, Y + 2.1, Z, 0, 1, 0, 70, MASK.MOVE, _r) || W.raycast(X + 0.7, Y + 2.1, Z, 0, 1, 0, 70, MASK.MOVE, _r) || W.raycast(X - 0.7, Y + 2.1, Z, 0, 1, 0, 70, MASK.MOVE, _r)) continue; const df = hypot2(X - f.x, Z - f.z), a = this.ax({ x: X }); let v = r.next() * 7 - Math.max(0, hypot2(X - x, Z - z) - 20) * 0.7; if (fight) v += -Math.abs(df - 19) * 0.6 + (a < this.ax(f) - 5 ? 11 : 0); else v -= Math.max(0, a - (f0 - 13)) * 2; for (const e of en) if (hypot2(e.pos.x - X, e.pos.z - Z) < 11) v -= 9; if (v > bs) { bs = v; best = { x: X, y: Y, z: Z }; } }
    void s; return best || { x: clamp(x, -G.map.bx + 4, G.map.bx - 4), y: 0, z };
  }
  // 지붕이나 담장 위에 내렸으면 가까운 길로 뛰어내린다
  landed(s) { if (s.isPlayer) return; const N = G.nav, p = s.pos, k = N.nearest(p.x, p.y, p.z); if (k < 0) return; const x = N.px(k), y = N.Y[k], z = N.pz(k), d = hypot2(x - p.x, z - p.z); if (d < 1.2 && Math.abs(y - p.y) < 1) return; s.vault = { t: 0, d: 0.3 + d * 0.07 + Math.abs(y - p.y) * 0.05, x0: p.x, y0: p.y, z0: p.z, x1: x, y1: y + 0.01, z1: z, dx: (x - p.x) / (d || 1), dz: (z - p.z) / (d || 1) }; }
  // 보급 상자: 가까이 가면 탄약·투척 무기·체력을 채운다. 한 사람이 한 번씩, 어느 편이든 쓸 수 있다
  supply() { const S = this.plane, p = this.site(S.x, S.z); this.crates.push({ id: ++this.m.uid, x: p.x, y: S.y - 3, gy: p.y, z: p.z, x0: S.x, z0: S.z, h: S.y - 3 - p.y, t: 0, on: 0, used: new Set() }); if (this.crates.length > 3) this.crates.shift(); this.say('supply', p); }
  // 방어군의 대전차 로켓 상자: 목표 뒤쪽에 놓이고, 열면 보조무기가 로켓으로 바뀐다
  arms() { const r = this.r, L = this.cur.o.filter((f) => f.own === this.def), F = L.length ? L : this.cur.o; for (const f of F.slice(0, 2)) { let b = -1, bs = -1e9; for (let i = 0; i < 10; i++) { const k = G.nav.randomNear(r, f.x + this.dir * 5, f.y, f.z, f.r + 3, 4); if (k < 0) continue; const v = this.ax({ x: G.nav.px(k) }) * 0.4 + r.next() * 5; if (v > bs) { bs = v; b = k; } } if (b < 0) continue; const p = G.nav.pos(b); this.crates.push({ id: ++this.m.uid, at: true, x: p.x, y: p.y, gy: p.y, z: p.z, x0: p.x, z0: p.z, h: 0, t: 0, on: G.time, used: new Set() }); } while (this.crates.length > 5) this.crates.shift(); this.say('arms', F[0]); }
  stepCrates(dt) {
    for (let i = this.crates.length - 1; i >= 0; i--) { const q = this.crates[i]; q.t += dt; if (!q.on) { q.y -= dt * 7.5; if (q.y <= q.gy) { q.y = q.gy; q.on = G.time; ev.emit('crateLand', q); } continue; } if (G.time - q.on > 55) { this.crates.splice(i, 1); continue; }
      for (const s of G.soldiers) { if (!s.alive || q.used.has(s.id) || hypot2(s.pos.x - q.x, s.pos.z - q.z) > 1.9 || Math.abs(s.pos.y - q.y) > 1.6) continue; if (q.at) { const w = s.weps[1]; if (this.isAtk(s) || (w.id === 'rpg' && w.res >= w.s.res)) continue; q.used.add(s.id); if (w.id === 'rpg') w.res = w.s.res; else s.arm(1, 'rpg'); ev.emit('supply', s, q); continue; } if (s.hp >= s.maxHp && s.nades >= s.nadeDef.count && s.weps.every((w) => w.res >= w.s.res)) continue; q.used.add(s.id); for (const w of s.weps) w.res = Math.max(w.res, w.s.res); s.nades = Math.max(s.nades, s.nadeDef.count); s.hp = s.maxHp; this.m.award(s, 25, this.isAtk(s) ? '보급' : '보급품 노획', 'bonus'); ev.emit('supply', s, q); } }
  }
  // 총알과 수송기: 동체와 날개를 납작한 타원체 둘로 본다
  hitPlane(b, dx, dy, dz, max) {
    const S = this.plane; if (!S || S.down || b.s.team !== this.def) return false; const t = ell(S, b, dx, dy, dz, PE); if (t > max) return false;
    S.hp -= this.m.combat.dmgAt(b.S, b.dist + t) * b.s.mod.dmg * (b.s.isPlayer ? 1 : 0.25); S.hit = G.time; ev.emit('airHit', b.s, { x: b.x + dx * t, y: b.y + dy * t, z: b.z + dz * t }); b.s.stHits = (b.s.stHits || 0) + 1; if (S.hp <= 0) { S.hp = 0; S.down = 1e-3; S.vy = 0; S.ready = false; this.m.award(b.s, 800, '수송기 격추', 'op'); this.lostCraft('planeDown', b.s); } return true;
  }
  // 방어군 봇이 손이 빌 때 쏠 큰 표적: 가까운 드론 먼저, 둘에 하나는 육상함과 열차, 넷에 하나는 하늘
  mark(s) {
    if (this.isAtk(s) || this.phase !== 'fight') return null; const p = s.pos, rk = s.weps[1] && s.weps[1].s.boom; if (this.swarm && !rk) { const d = this.swarm.near(p, s.idx % 2 ? 24 : 40); if (d) return { x: d.x, y: d.y, z: d.z, drone: true }; }
    for (const q of this.deep) if (q.live && (q.heavy ? rk || s.idx % 2 === 0 : !rk && (q.kind === 'bot' || s.idx % 3 === 0))) { const d = q.near(p); if (d) return d; }
    if (rk || s.idx % 2 === 0) { let b = null, bd = 66; for (const T of this.tanks) if (!T.down) { const d = hypot2(T.x - p.x, T.z - p.z); if (d < bd) { bd = d; b = { x: T.x, y: T.y + 1.4, z: T.z, tank: true }; } } if (this.train) { const c = this.train.near(p); if (c && hypot2(c.x - p.x, c.z - p.z) < bd) b = { ...c, tank: true }; } if (b) return b; } if (s.idx % 4 !== 1) return null; const W = this.wing, A = this.air && !this.air.leave ? this.air : this.plane && !this.plane.leave ? this.plane : W && W.on ? W.lead : null; return A && !A.down && hypot2(A.x - p.x, A.z - p.z) < 80 ? { x: A.x, y: A.y - 1.5, z: A.z } : null;
  }
  // 총알이 지나는 길에 육상함·열차·드론이 있으면 가장 가까운 것이 맞는다. 공격군 봇의 총알은 자기편 기계를 그냥 지나간다
  armorShot(b, dx, dy, dz, max) {
    if (!this.tanks.length && !this.train && !this.swarm && !this.deep.length) return false; const mine = b.s.team === this.atk; if (mine && !b.s.isPlayer) return false; let h = null, o = null; const t = (q, r) => { if (r && (!h || r.t < h.t)) { h = r; o = q; } }; for (const T of this.tanks) t(T, T.ray(b.x, b.y, b.z, dx, dy, dz, max)); if (this.train) t(this.train, this.train.ray(b.x, b.y, b.z, dx, dy, dz, max)); if (this.swarm && !mine) t(this.swarm, this.swarm.ray(b.x, b.y, b.z, dx, dy, dz, max, !b.s.isPlayer)); for (const q of this.deep) t(q, q.ray(b.x, b.y, b.z, dx, dy, dz, max)); if (!h) return false; this.hitT = h.t; o.take(b, h, dx, dy, dz); return true;
  }
  armorBoom(x, y, z, r, dmg, s, wep) { const B = WEAPONS[wep] && WEAPONS[wep].boom; if (B && B.at) dmg *= B.at; for (const T of this.tanks.slice()) T.boom(x, y, z, r, dmg, s); if (this.train) this.train.boom(x, y, z, r, dmg, s); if (this.swarm) this.swarm.boom(x, y, z, r, dmg, s); for (const q of this.deep.slice()) q.boom(x, y, z, r, dmg, s); }
  // ── 표시 ──
  markers() { if (this.phase === 'brief') return []; const lock = this.phase !== 'fight', A = this.atk; return this.cur.o.map((f) => ({ x: f.x, y: f.y + 2.8, z: f.z, r: f.r, label: f.n, name: f.name, team: f.own, prog: f.own === A ? 1 - f.v : f.v, cap: f.own === A ? this.def : A, contest: f.contest, up: f.up, lock })); }
}
const _r = new RayHit(), PE = [[1.9, 2, 11.5, 0, 0], [14.5, 0.75, 2, -0.7, -1.6], [4.6, 0.6, 1.3, 0.8, 10]];
