// 캠페인 전투: 무전, 과제 기록, 서막의 이름들. 전투 규칙은 그대로 두고 사건을 지켜보기만 한다
import { G, ev } from '../core/g.js';
import { clamp } from '../core/math.js';
import { CAST, FALLEN, goalOk, squad } from './campaign.js';
export const YEAR = 1937; // 전쟁이 끝나는 해
export class Tale {
  constructor(app) {
    this.app = app; this.m = null; const on = (n, f) => ev.on(n, (...a) => { if (this.m && G.match && G.match.o.tale === this.m.id) f(...a); });
    on('kill', (v, k, i) => { const S = this.S; if (v.isPlayer) { S.d++; if (this.m.fallen) this.fall(); } if (!k || !k.isPlayer || v === k || v.team === k.team) return; S.k++; if (i.part === 0 && !i.boom) S.hs++; if (i.melee) S.mk++; if (i.wep === 'frag') S.nk++; if (!i.boom && !i.melee) S.long = Math.max(S.long, i.dist || 0); S.streak = Math.max(S.streak, k.streak); });
    on('tagTake', (g, who) => { if (who.isPlayer) this.S[g.team === who.team ? 'save' : 'tags']++; });
    on('op', (M, k) => { if (k === 'charge') { this.bat(M); this.go(M); } if (k === 'sector') { this.cue('s' + (M.i - (M.i0 || 0))); if (M.isAtk(G.player) ? 0 : M.i >= M.total - 1) this.cue('low'); } if (k === 'fallen') { this.bat(M); if (M.isAtk(G.player)) this.cue('low'); } if (k === 'low' && M.isAtk(G.player)) this.cue('low'); });
    on('wave', (M, k) => { if (k === 'clear') this.cue('s' + M.wave); });
    on('matchEnd', () => { const M = G.mode; if (M.S) { this.bat(M); this.S.hold = M.total - M.i; } this.q.length = 0; });
  }
  bat(M) { this.S.bat = Math.min(M.bats, M.bat); }
  go(M) { if (M.i >= M.total - 1) this.cue('last'); }
  begin(m) { this.m = m; this.S = { k: 0, d: 0, hs: 0, caps: 0, streak: 0, long: 0, nk: 0, mk: 0, tags: 0, save: 0, bat: 1, hold: 0 }; this.q = []; this.cur = null; this.t = 0; this.L = m.radio.slice(); this.ok = m.goal.map(() => false); this.hi = 0; this.tip = 14; this.pop = []; this.fi = 0; this.gone = null; this.wt = 9; this.in = false; this.hot = 25; squad(m); if (m.fallen) this.name(); }
  // 처음 투입될 때: 분대가 모이는 장면과 음악
  spawned() {
    const m = this.m, s = this.app.ss; if (!m || this.in) return; this.in = true; const op = m.mode === 'op'; if (!op) this.app.au.epic(m.mus); if (s.set.cine !== false && m.cine && !op) s.cine.play('tale', { key: m.cine });
  }
  end() { this.m = null; this.cur = null; this.gone = null; }
  // 서막: 쓰러질 때마다 다른 사람이 된다
  name() { const f = (this.me = FALLEN[this.fi % FALLEN.length]); G.player.name = f[0]; this.who = 5; }
  fall() { const f = this.me; this.gone = { n: f[0], j: f[1], y: `${f[2]} – ${YEAR - 1}`, t: 0 }; const P = this.app.camp.p; P.fall = P.fall || []; if (!P.fall.includes(f[0])) P.fall.push(f[0]); this.fi++; }
  cue(k) { if (k === 'low' || k === 'last' || k === 'half') this.hot = Math.max(this.hot || 0, 20); for (const l of this.L.filter((q) => q[0] === k)) { this.L.splice(this.L.indexOf(l), 1); this.q.push(l); } }
  value(g) { const v = this.S[g[0]] || 0; return g[0] === 'long' ? Math.round(v) : v; }
  // 끝나야 판정하는 과제(몇 번 이하, 지켜 낸 구역)
  late(g) { return g[3] === '<=' || g[0] === 'hold'; }
  // 이겼을 때(서막은 언제나) 받은 훈장
  medals(win) { return this.m.goal.map((g) => (win || this.m.any) && goalOk(g, this.S)); }
  tick(dt) {
    const m = this.m, s = this.app.ss, M = G.mode; if (!m || !s.match || s.match.o.tale !== m.id || s.paused) return; const live = (s.state === 'play' || s.state === 'dead') && !s.cine.on; this.S.caps = G.player ? G.player.caps : 0; if (this.gone) { this.gone.t += dt; if (s.state === 'play') { this.gone = null; this.name(); } } if (this.who > 0 && live && s.state === 'play') this.who -= dt;
    if (s.match.over || !live) return; if (M.phase !== 'prep') this.t += dt; for (const l of this.L.slice()) if (typeof l[0] === 'number' && this.t >= l[0]) { this.L.splice(this.L.indexOf(l), 1); this.q.push(l); }
    if (!M.S && s.match.Mode.id !== 'surv') { const [a, b] = s.match.score, L = s.match.limit; if (a >= L * 0.5 || b >= L * 0.5) this.cue('half'); if ((b > a + L * 0.14 && b > L * 0.25) || b > L * 0.78) this.cue('low'); if (a > L * 0.86) this.cue('last'); }
    if (this.cur) { this.cur.t += dt; if (this.cur.t > this.cur.d) this.cur = null; } else if (this.q.length) { const [, w, x] = this.q.shift(); this.cur = { w: CAST[w], k: w, x, t: 0, d: clamp(1.7 + x.length * 0.085, 2.8, 6.6) }; if (this.app.au.radio) this.app.au.radio(); }
    if (!M.S) { this.hot = Math.max(0, this.hot - dt); this.app.au.swell(this.hot > 0 ? 1 : 0); }
    // 흰여우는 가까운 적을 틈틈이 표시해 준다
    if ((this.wt -= dt) <= 0) { const p = G.player, w = G.soldiers.find((q) => q.hero === 'eye' && q.alive); let b = null, bd = 85; if (w && p.alive) for (const e of G.soldiers) { if (!e.alive || e.team === p.team || e.spotted > G.time) continue; const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z); if (d < bd) { bd = d; b = e; } } this.wt = b ? 12 : 3; if (b) { b.spotted = G.time + 5; s.match.spotBy.set(b.id, w); } }
    this.tip = Math.max(0, this.tip - dt); this.hi = Math.max(0, this.hi - dt); m.goal.forEach((g, i) => { if (!this.ok[i] && !this.late(g) && goalOk(g, this.S)) { this.ok[i] = true; this.hi = 6; this.pop.push({ x: g[2], t: 0 }); this.app.au.u('capG', 0.6); } }); if (this.pop.length && (this.pop[0].t += dt) > 3.4) this.pop.shift();
  }
}
