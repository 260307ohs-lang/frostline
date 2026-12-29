// 킬캠: 모든 병사의 움직임과 사건을 몇 초치 녹화해 두었다가, 쓰러뜨린 상대의 1인칭으로 다시 보여 준다.
// 경기는 뒤에서 그대로 진행된다. 화면만 "유령 병사"로 바꿔 끼운다.
import { G, ev } from '../core/g.js';
import { clamp01, lerp, wrapPi } from '../core/math.js';
import { Soldier } from './soldier.js';
import { Corpses, sharedMat } from './charview.js';
// 숫자로 녹화하는 값. 앞의 것은 두 프레임 사이를 이어 주고(LERP), ANG 는 각도로, 나머지는 가까운 프레임 값을 쓴다
const LERP = ['h', 'eyeH', 'stepS', 'proneF', 'sprintF', 'ads', 'lean', 'kp', 'ky', 'pitch', 'speed', 'slideT', 'melT', 'nadeT', 'swap', 'inspectT'], STEP = ['stance', 'lastShot'], BOOL = ['grounded', 'sprint', 'holding', 'alive'], WNUM = ['rl', 'rlDur', 'bolt', 'ammo', 'shots'];
const NL = LERP.length, F = 7 + NL + STEP.length + BOOL.length + 2 + WNUM.length + 1, HZ = 1 / 40, KEEP = 260;
export const PRE = 2.5, POST = 0.6, SLOW = 0.4;
export class Replay {
  constructor(ss) {
    this.ss = ss; this.on = false; this.fr = []; this.free = []; this.evs = []; this.acc = 0; this.cor = null;
    const rec = (n, f) => ev.on(n, (...a) => { if (this.on || !G.match || !this.set0()) return; const r = f(...a); if (r) { r.t = G.time; r.n = n; this.evs.push(r); } });
    rec('shot', (s, W) => ({ s: s.id, W })); rec('step', (s, m, l) => ({ s: s.id, m, l })); rec('hitBody', (s, v, h) => ({ s: s && s.id, v: v.id, h: { ...h } })); rec('impact', (b, h) => ({ b: { S: b.S }, h: { ...h } })); rec('explode', (x, y, z, r, w) => ({ x, y, z, r, w })); rec('nadePop', (n) => ({ g: { x: n.x, y: n.y, z: n.z, D: n.D } })); rec('melee', (s) => ({ s: s.id })); rec('kill', (v, k, info) => ({ v: v.id, k: k && k.id, info }));
    rec('bullet', (b) => (b._r = { s: b.s.id, S: b.S, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, tracer: b.tracer, end: 1e9 })); ev.on('bulletEnd', (b) => { if (b._r) { b._r.end = G.time; b._r = null; } });
  }
  set0() { return this.ss.set.killcam !== false && this.ss.state !== 'menu'; }
  clear() { this.stop(); while (this.fr.length) this.free.push(this.fr.pop()); this.evs.length = 0; this.acc = 0; }
  // 매 프레임 호출. 경기 시간으로 1/40초마다 한 장
  record() {
    if (this.on || !G.match || !this.set0() || G.match.over) return; const t = G.time; if (this.fr.length && t - this.fr[this.fr.length - 1].t < HZ * 0.9) return; const L = G.soldiers, n = L.length, f = this.fr.length >= KEEP ? this.fr.shift() : this.free.pop() || { a: null, w: [], g: [] }; if (!f.a || f.a.length !== n * F) f.a = new Float32Array(n * F); f.t = t; const a = f.a; let i = 0;
    for (let k = 0; k < n; k++) {
      const s = L[k], W = s.wep; a[i++] = s.pos.x; a[i++] = s.pos.y; a[i++] = s.pos.z; a[i++] = s.vel.x; a[i++] = s.vel.y; a[i++] = s.vel.z; a[i++] = s.yaw; for (const q of LERP) a[i++] = s[q]; for (const q of STEP) a[i++] = q === 'lastShot' ? Math.min(99, t - s[q]) : s[q]; for (const q of BOOL) a[i++] = s[q] ? 1 : 0; a[i++] = s.vault ? s.vault.t : 0; a[i++] = s.vault ? s.vault.d : 0; if (W) { for (const q of WNUM) a[i++] = W[q]; a[i++] = W.rlEmpty ? 1 : 0; } else i += WNUM.length + 1; f.w[k] = W;
    }
    f.g = G.match.combat.nades.map((q) => ({ id: q.id, x: q.x, y: q.y, z: q.z, rx: q.rx, rest: q.rest, D: q.D })); this.fr.push(f); const old = this.fr[0].t; let c = 0; while (c < this.evs.length && this.evs[c].t < old - 0.3) c++; if (c > 40) this.evs.splice(0, c);
  }
  // 상대 k 가 나를 쓰러뜨린 순간 tk 를 다시 볼 수 있으면 시작한다
  start(k, tk) {
    const R = this.fr; if (this.on || !k || k === G.player || R.length < 30) return false; const ki = G.soldiers.indexOf(k); if (ki < 0) return false; const al = 7 + NL + STEP.length + 3; let i1 = R.length - 1; while (i1 > 0 && R[i1].t > tk) i1--; if (!R[i1].a[ki * F + al]) return false;
    let i0 = i1; while (i0 > 0 && R[i0 - 1].a[ki * F + al] && R[i0 - 1].t > tk - PRE) i0--; let i2 = i1; while (i2 < R.length - 1 && R[i2 + 1].a[ki * F + al] && R[i2 + 1].t < tk + POST) i2++; if (R[i1].t - R[i0].t < 0.8) return false;
    this.k = k; this.ki = ki; this.tk = tk; this.t = R[i0].t; this.t1 = R[i2].t; this.t0 = this.t; this.c = i0; this.ec = this.evs.findIndex((e) => e.t >= this.t); if (this.ec < 0) this.ec = this.evs.length; this.wc = new Map(); this.bul = []; this.nades = []; this.smokes = G.match.combat.smokes; this.age = 0;
    const ss = this.ss; this.gh = G.soldiers.map((s) => { const g = Object.create(Soldier.prototype); Object.assign(g, { id: s.id, name: s.name, team: s.team, isPlayer: s === k, real: s, vnt: s.vnt, view: s.view, melee: s.melee, nadeDef: s.nadeDef, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, slot: 0, weps: [null], supp: 0, breath: 1, inspectT: 0, gmat: null, hp: 100, maxHp: 100, stShots: 0 }); return g; });
    this.on = true; this.pose(); for (const g of this.gh) { const v = g.view; if (!v) continue; v.s = g; v.gunKey = ''; v.hidden = g === this.gh[ki]; v.fresh = true; v.set = false; v.gait.on = false; } const P = ss.pv; P.mesh.material = sharedMat; this.pg = P.ghost; P.ghost = null; for (const c of ss.cor.pool) if (c && c.born >= this.t) this.vis(c, 0); if (!this.cor) this.cor = new Corpses(ss.R.scene, 8);
    ss.vm.attach(this.gh[ki]); ss.setThird(false); ss.fx.mute = ss.au.mute = true; ss.fx.rep = this; ss.R.fx.fade = 1; this.py = this.gh[ki].yaw; this.pp = this.gh[ki].pitch; return true;
  }
  vis(c, m) { c.mesh.layers.mask = c.gun.layers.mask = m; }
  stop() {
    if (!this.on) return; this.on = false; const ss = this.ss; for (const g of this.gh) { const v = g.view; if (!v) continue; v.s = g.real; v.gunKey = ''; v.hidden = false; v.fresh = true; v.set = false; v.gait.on = false; } const P = ss.pv; if (P) { P.mesh.material = this.pg; P.ghost = this.pg; } for (const c of ss.cor.pool) if (c) this.vis(c, 1); this.cor.clear(); if (G.player && G.player.weps.length) ss.vm.attach(G.player); ss.vm.flash.visible = false; ss.setThird(true); ss.fx.mute = ss.au.mute = false; ss.au.me = null; ss.fx.rep = null; ss.R.fx.fade = 1; while (this.fr.length) this.free.push(this.fr.pop()); this.evs.length = 0; this.gh = null;
  }
  // 현재 시각 t 의 자세를 유령들에게 입힌다
  pose() {
    const R = this.fr; while (this.c < R.length - 2 && R[this.c + 1].t <= this.t) this.c++; const A = R[this.c], B = R[Math.min(this.c + 1, R.length - 1)], u = B === A ? 0 : clamp01((this.t - A.t) / (B.t - A.t)), a = A.a, b = B.a;
    for (let k = 0; k < this.gh.length; k++) {
      const g = this.gh[k], o = k * F, al = 7 + NL + STEP.length + 3, m = a[o + al] && b[o + al] && Math.abs(a[o] - b[o]) + Math.abs(a[o + 2] - b[o + 2]) < 2.5 ? u : 0; let i = o; const L = () => { const v = lerp(a[i], b[i], m); i++; return v; }; g.pos.x = L(); g.pos.y = L(); g.pos.z = L(); g.vel.x = L(); g.vel.y = L(); g.vel.z = L(); g.yaw = wrapPi(a[i] + wrapPi(b[i] - a[i]) * m); i++; for (const q of LERP) g[q] = L(); g.stance = a[i++]; g.lastShot = G.time - (a[i++] + (this.t - A.t)); for (const q of BOOL) g[q] = a[i++] > 0.5; const vt = L(), vd = a[i++]; g.vault = vd > 0 ? { t: vt, d: vd } : null;
      const W = A.w[k]; if (W) { let w = this.wc.get(W); if (!w) { w = Object.create(Object.getPrototypeOf(W)); w.s = W.s; w.id = W.id; w.camo = W.camo; w.bloom = 0; w.mode = W.mode; this.wc.set(W, w); } for (const q of WNUM) w[q] = a[i++]; w.rlEmpty = a[i++] > 0.5; g.weps[0] = w; }
    } this.nades = A.g;
  }
  // 재생 한 단계. 끝나면 false
  step(dt) {
    const ss = this.ss, near = this.t > this.tk - 0.32 && this.t < this.tk + 0.2, K = this.gh[this.ki]; this.rate = lerp(this.rate || 1, near ? SLOW : 1, clamp01(dt * 14)); const d = dt * this.rate; this.t += d; this.age += dt; if (this.t >= this.t1) return false; this.pose(); const y = wrapPi(K.yaw - this.py), p = K.pitch - this.pp; this.py = K.yaw; this.pp = K.pitch; const q = d > 1e-5 ? 1 / (d * 26 * 0.0021) : 0; this.mdx = -y * q; this.mdy = -p * q;
    const fx = ss.fx, au = ss.au, E = this.evs; au.me = K; while (this.ec < E.length && E[this.ec].t <= this.t) {
      const e = E[this.ec++], s = this.gh[e.s];
      if (e.n === 'shot') { if (!s) continue; if (s === K) { ss.vm.onShot(e.W); s.lastShot = G.time; } fx.play('shot', s, e.W); au.mute = false; au.re('shot', s, e.W); au.mute = true; }
      else if (e.n === 'step') { if (s === K) ss.vm.onStep(e.l); if (s) au.re('step', s, e.m, e.l); }
      else if (e.n === 'melee') au.re('melee', s);
      else if (e.n === 'impact') { fx.play('impact', e.b, e.h); au.re('impact', e.b, e.h); }
      else if (e.n === 'hitBody') { fx.play('hitBody', s, this.gh[e.v], e.h); au.re('hitBody', s, null, e.h); { const g = this.gh[e.v]; if (g && g.view && g.view.flinch) g.view.flinch(e.h); } if (s === K) this.hm = 1; }
      else if (e.n === 'explode') { fx.play('explode', e.x, e.y, e.z, e.r, e.w); au.re('explode', e.x, e.y, e.z); }
      else if (e.n === 'nadePop') { fx.play('nadePop', e.g); au.re('nadePop', e.g); }
      else if (e.n === 'bullet') this.bul.push({ ...e, s, r: e, id: 0, x0: e.x, y0: e.y, z0: e.z, dist: 0 });
      else if (e.n === 'kill') { const g = this.gh[e.v], v = g && g.view; if (v && v.J) { if (g !== K) { v.pose(0.001); this.cor.spawn(v, e.info); } } }
    }
    for (let i = this.bul.length - 1; i >= 0; i--) { const b = this.bul[i]; if (this.t >= b.r.end) { this.bul.splice(i, 1); continue; } b.vy -= 9.8 * d; b.x += b.vx * d; b.y += b.vy * d; b.z += b.vz * d; b.dist += Math.hypot(b.vx, b.vy, b.vz) * d; }
    this.hm = Math.max(0, (this.hm || 0) - dt * 3); this.cor.update(d); return true;
  }
}
