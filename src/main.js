import { CUE } from './engine/music.js';
import * as THREE from 'three';
import { G, ev } from './core/g.js';
import { Input } from './core/input.js';
import { Save } from './core/save.js';
import { damp } from './core/math.js';
import { Renderer, QUALITY } from './engine/renderer.js';
import { Audio } from './engine/audio.js';
import { buildTextures } from './engine/textures.js';
import { U } from './engine/materials.js';
import { Session, MAPS } from './game/session.js';
import { MODES } from './game/modes.js';
import { mapList } from './world/load.js';
import { Soldier } from './game/soldier.js';
import { CharView } from './game/charview.js';
import { Rng } from './core/rng.js';
import { HUD } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { PerkUI } from './ui/perk.js';
import { Touch } from './ui/touch.js';
import { Brief } from './ui/brief.js';
import { Camp } from './ui/camp.js';
import { Tale } from './game/tale.js';
import { hookProgress, loadoutOf } from './game/progress.js';
import { WEAPONS, MELEE, CLASSES, SECONDARY } from './game/weapons.js';
const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), errors = []; addEventListener('error', (e) => errors.push(`${e.message} @${e.lineno}:${e.colno}`)); addEventListener('unhandledrejection', (e) => errors.push('promise: ' + ((e.reason && e.reason.stack) || e.reason)));
G.test = Q.has('test') ? { seed: Q.get('seed') || '1234', user: Q.get('user') || 'veteran', god: Q.has('god') } : null;
class App {
  async boot() {
    Save.load(G.test); const p = Save.p; this.set = p.settings; this.cfg = p.cfg = { map: 'village', mode: 'tdm', difficulty: 'normal', perTeam: 8, side: 'atk', perOp: 0, ...(p.cfg || {}) }; if (Q.get('side')) this.cfg.side = Q.get('side'); this.sup = Q.get('sup') || ''; delete this.cfg.sup; /* sup 은 시험용: 증원 종류를 정해 둔다 */ if (!MAPS[this.cfg.map]) this.cfg.map = 'village'; if (!MODES[this.cfg.mode]) this.cfg.mode = 'tdm'; for (const k of ['map', 'mode']) if (Q.get(k)) this.cfg[k] = Q.get(k); if (Q.get('diff')) this.cfg.difficulty = Q.get('diff'); if (Q.get('n')) this.cfg.perTeam = this.cfg.perOp = +Q.get('n'); if (MAPS[this.cfg.map].op && this.cfg.mode !== 'op') { if (Q.get('map')) this.cfg.mode = 'op'; else this.cfg.map = 'village'; } if (Q.get('q')) this.set.quality = Q.get('q');
    await Promise.all(['500 20px Pretendard', '800 20px Pretendard', '400 20px "Black Han Sans"', '600 20px "Barlow Condensed"', '700 20px "Barlow Condensed"'].map((f) => document.fonts.load(f, '가A1').catch(() => 0)));
    this.au = new Audio(); this.au.vol = this.set.vol; this.au.mus = this.set.music; this.inp = new Input(); this.R = { vroot: new THREE.Group() }; this.ss = { showVM: false }; this.touch = new Touch(this); this.touch.start({ 1: 'on', 0: 'off' }[Q.get('touch')]); this.menu = new Menu($('ui'), this); this.menu.loading(); await nap();
    try { this.R = new Renderer($('gl')); } catch (e) { $('ui').innerHTML = '<div class="load"><h1 class="brand">프로스트라인</h1><p>그래픽을 시작하지 못했습니다. 브라우저의 하드웨어 가속(WebGL2)을 켜고 다시 열어 주세요.</p></div>'; errors.push(String(e)); return; }
    this.R.pm = this.touch.on ? 1.5 : 1; this.gpu = this.gpuName(); this.autoQ = this.pickQ(); this.R.setQuality(this.curQ()); this.menu.progress(0.05, '눈 결정 만드는 중'); await nap(); const tx = buildTextures(); U.tAlb.value = tx.alb; U.tNrm.value = tx.nrm; this.R.vroot.add(this.menu.pg); this.inp.attach($('gl')); this.inp.binds = p.binds; this.ss = new Session(this.R, this.inp, this.au, this.set); this.ss.wantAuto = Q.has('auto'); this.ss.vmPose = () => this.menu.pose(); this.hud = new HUD($('hud'), this.ss, this.inp, this.set); this.hud.touch = this.touch.on; this.ss.fx.blood = this.set.blood; hookProgress(); this.perk = new PerkUI(this); this.brief = this.ss.brief = new Brief(this); this.tale = this.ss.tale = new Tale(this); this.camp = new Camp(this); this.wire();
    await this.loadMap(this.cfg.map); this.toMenu(); this.last = performance.now(); this.man = Q.has('manual'); const loop = (t) => { requestAnimationFrame(loop); if (this.man) return; let dt = (t - this.last) / 1000; this.last = t; if (dt <= 0) return; this.meas(dt); if (Math.abs(dt - 1 / 60) < 0.0022) dt = 1 / 60; try { this.tick(Math.min(dt, 0.1)); } catch (e) { if (errors.length < 20) errors.push('tick: ' + (e.stack || e)); if (!this.warned) { this.warned = true; console.error(e); } } }; requestAnimationFrame(loop); window.__ready = true; if (Q.has('play')) this.play();
  }
  gpuName() { try { const g = this.R.r.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); } catch (e) { return ''; } }
  pickQ() { const g = this.gpu; if (this.touch.on) return /Apple|Adreno \(TM\) (7[3-9]|8)\d|Immortalis|Xclipse 9/i.test(g) ? 'medium' : 'low'; if (/SwiftShader|Basic Render|llvmpipe/i.test(g)) return 'low'; if (/RTX|RX [67-9]\d\d\d|Apple M[2-9]|Arc\(TM\) [AB]\d/i.test(g)) return 'ultra'; if (/UHD|HD Graphics|Mali|Adreno/i.test(g)) return 'low'; return 'high'; }
  curQ() { const q = this.set.quality; return q === 'auto' || !QUALITY[q] ? this.autoQ : q; }
  // 프레임 시간을 보고 내부 해상도를 자동 조절
  meas(dt) { const ms = dt * 1000; if (ms > 250) return; this.ft = damp(this.ft || 16.7, ms, 3, dt); this.hud.fps = 1000 / this.ft; this.dt0 = (this.dt0 || 0) + dt; if (this.ss.state !== 'play' && this.ss.state !== 'dead') { this.dt0 = 0; return; } this.slow = (this.slow || 0) + (ms > 19.5 ? 1 : 0); this.cnt = (this.cnt || 0) + 1; if (this.dt0 < 1.6) return; const r = this.slow / this.cnt; this.dt0 = this.slow = this.cnt = 0; const R = this.R; if (r > 0.3 && R.dyn > 0.56) { R.dyn = Math.max(0.55, R.dyn - (r > 0.7 ? 0.14 : 0.07)); this.hold = 6; R.size(); } else if (r > 0.45 && this.set.quality === 'auto' && this.autoQ !== 'low') { this.autoQ = { ultra: 'high', high: 'medium', medium: 'low' }[this.autoQ]; R.dyn = 0.85; this.setQ(); this.hold = 6; } else if (r < 0.02 && R.dyn < 1) { this.hold = (this.hold || 0) - 1; if (this.hold <= 0) { R.dyn = Math.min(1, R.dyn + 0.05); this.hold = 3; R.size(); } } }
  setQ() { this.R.setQuality(this.curQ()); if (this.ss.fx) { this.ss.fx.k = { low: 0.45, medium: 0.75, high: 1, ultra: 1.15 }[this.curQ()]; if (this.ss.L) this.ss.fx.theme(this.ss.L.def.sky, this.R.q.snow); } }
  apply(k) { const S = this.set; if (k === 'quality') { this.R.dyn = 1; this.setQ(); } if (k === 'vol' || k === 'music') { this.au.start(); this.au.setVol(S.vol, S.music); } if (k === 'blood') this.ss.fx.blood = S.blood; if (k === 'btnSize') this.touch.layout(); if (k === 'touch') this.touch.start(); }
  // 오퍼레이션 인원(한 팀). 고르지 않았으면 기기에 맞춘다
  perOp() { return this.cfg.perOp || (this.touch.on ? 10 : 16); }
  saveCfg() { Save.flush(); } preview() {}
  wire() {
    const I = this.inp; I.onLockChange = (on) => { if (on) { this.noPL = false; this.soft = false; if (this.ss.paused) { this.ss.paused = false; this.menu.hide(); } } else if (!this.intent && (this.ss.state === 'play' || this.ss.state === 'dead') && !this.menu.scr && !(this.ss.match && this.ss.match.over)) this.pause(); this.intent = false; }; /* 한 번 실패에 신호가 여러 번 오므로 재시도는 하나만 건다. Esc 직후 약 1.3초는 브라우저가 거부하므로 3초까지 기다린다 */ I.onLockError = () => { if (!this.want || this.lt || I.locked) return; if (!document.hasFocus()) { if (this.live()) this.pause(); else this.want = false; return; } if (!this.noPL && performance.now() - this.lt0 < 3000) this.lt = setTimeout(() => { this.lt = 0; if (this.want && !I.locked) I.lock(); }, 350); else { this.noPL = true; this.soft = true; I.locked = true; if (this.ss.paused) { this.ss.paused = false; this.menu.hide(); } this.toast('마우스 고정을 쓸 수 없어 화면 가장자리에서 회전합니다'); } };
    addEventListener('mousemove', (e) => (this.mx = e.clientX / innerWidth)); addEventListener('blur', () => { if (this.live() && !G.test) this.pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.live() && !G.test) this.pause(); }); addEventListener('resize', () => this.R.size()); I.onKey = (c) => { if (c === 'F9' && G.test && this.ss.match) { const A = this.ss.auto, on = !A.on; this.ss.wantAuto = on; if (on) A.attach(G.player); else A.detach(); this.toast(on ? '자동 조종을 켰습니다' : '자동 조종을 껐습니다. 직접 조작하세요'); if (!on) this.inp.lock(); } if (c === 'Escape' && this.soft && this.live()) this.pause(); if (c === this.inp.binds.map && (this.ss.state === 'play' || this.ss.state === 'dead')) this.hud.bigMap = !this.hud.bigMap; if (c === 'Digit3' || c === 'Digit4' || c === 'Digit5') this.perk.pick(+c[5] - 3); if ((c === 'Enter' || c === 'Space') && this.menu.scr === 'deploy') this.spawn(); };
    for (const n of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(n, () => this.au.start(), { capture: true, passive: true }); $('gl').addEventListener('click', () => { if (this.live() && !I.locked && !G.test && !this.touch.on) this.lock(); }); ev.on('sfx', (n) => this.au.u(n)); addEventListener('beforeunload', () => Save.flush());
  }
  live() { return (this.ss.state === 'play' || this.ss.state === 'dead') && !this.ss.paused && !this.menu.scr; }
  lock() { this.want = true; this.lt0 = performance.now(); if (G.test || this.touch.on) { this.touch.full(); this.inp.locked = true; if (this.ss.paused) { this.ss.paused = false; this.menu.hide(); } return; } this.inp.lock(); } unlock() { this.want = false; if (G.test || this.soft || (this.touch && this.touch.on)) { this.inp.locked = false; this.soft = false; this.inp.clear(); return; } if (this.inp.locked) { this.intent = true; this.inp.unlock(); } }
  toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3200); }
  async loadMap(id) { const m = MAPS[id]; this.menu.loading(m.name); await nap(); await this.ss.load(id, async (k, t) => { this.menu.progress(0.08 + k * 0.92, t); await nap(); }); this.setQ(); }
  // ── 화면 전환 ──
  leave() { this.unlock(); const s = this.ss; if (this.brief) this.brief.close(); s.paused = false; s.clearMatch(); s.fx.reset(); s.state = 'menu'; s.setThird(true); s.au.on = false; s.fx.on = false; s.menuShot = 0; }
  toHome() { this.seen = false; this.toMenu(); }
  toMenu() { this.tale.end(); this.leave(); this.guy(); this.menu[this.seen ? 'main' : 'home'](); this.seen = true; this.au.music('menu'); this.R.fx.fade = 1; }
  guy() { // 메뉴에 서 있는 내 병사
    const L = this.ss.L, M = L.def.menu; if (this.mg) { this.mg.dispose(); this.mg = null; } if (!M || !M[0].c) return; const s = new Soldier(0, '', 0, new Rng('menu')), c = M[0].c; s.isPlayer = false; s.equip(loadoutOf()); s.spawn(c[0], G.world.floorBelow(c[0], 30, c[1], 40) > -1e8 ? Math.max(G.world.height(c[0], c[1]), c[3] || -99) : 0, c[1], c[2]); G.soldiers = [s]; const v = new CharView(this.R.scene, s); this.mg = v; this.mgS = s; let t = 0; this.ss.menuUpdate = (dt) => { if (!this.mg || this.ss.state !== 'menu') return; t += dt; G.time += dt; s.cmd.pitch = s.pitch = -0.1 + Math.sin(t * 0.5) * 0.04; s.yaw = c[2] + Math.sin(t * 0.23) * 0.14; s.lastShot = -99; v.update(dt); }; }
  async play(o = {}) {
    if (this.busy) return; this.busy = true; try { this.au.music(null); const K = o.camp, c = o.cfg || this.cfg, map = o.range ? 'railyard' : c.map; if (this.mg) { this.mg.dispose(); this.mg = null; G.soldiers = []; } this.ss.state = 'loading'; if (!this.ss.L || this.ss.L.def.id !== map) await this.loadMap(map); this.hud.reset(); this.hud.map = null; const range = o.range; if (range) this.toast('탄약은 무한입니다. 거리별 표적에 쏴 보세요. Esc를 누르면 나갈 수 있습니다.'); this.ss.begin({ map, wx: Save.p.settings.wx !== false && ((K && K.wx) || undefined), tale: K && K.id, sec: K && K.sec, limit: K && (K.waves || K.limit), waves: K && K.waves, mode: range ? 'range' : c.mode, range, seed: G.test ? G.test.seed + (this.round ? '/' + this.round : '') : String(Date.now()), perTeam: range ? 1 : c.mode === 'op' ? this.perOp() : c.perTeam, difficulty: c.difficulty, side: c.side, sup: this.sup, bats: K ? K.bats : o.bats, playerName: Save.p.name }); if (K) this.tale.begin(K); else this.tale.end(); const op = this.ss.match.Mode.id === 'op'; await this.ss.warm(); this.done = false; this.demo = !!G.test && Q.has('play') && this.ss.wantAuto; if (range || this.demo) { if (op) this.au.epic('brief', { set: this.ss.match.mode.info.op.mus }); this.spawn(); } else if (op || K) this.brief.start(K); else this.menu.deploy(); } finally { this.busy = false; }
  }
  spawn(opt) { if (this.ss.match.over) return; this.brief.close(); const s = this.ss, M = s.match.mode; if (!(s.state === 'play' && G.player.alive) && M.canSpawn && !M.canSpawn()) { this.menu.hide(); this.lock(); return; } if (s.state === 'play' && G.player.alive) { this.menu.hide(); this.lock(); return; } s.ui = false; s.spawn(loadoutOf(), opt); s.R.fx.fade = 1; this.menu.hide(); this.lock(); this.tale.spawned(); }
  // 쓰러진 뒤의 흐름: 1.3초 뒤 킬캠 → 재배치. 점프로 건너뛰고, 재투입할 수 없으면 아군을 관전한다
  dead(s, m) {
    if (this.menu.scr) { if (s.rp.on) s.rp.stop(); return; } const can = !m.mode.canSpawn || m.mode.canSpawn(), J = s.deadT > 0.4 && this.inp.hit('jump'), bot = s.wantAuto && !this.demo && !Q.has('ui'), fell = this.tale.gone; if (fell) { if (s.deadT > (J || this.wantSp ? 1.2 : 4.6)) { this.wantSp = false; if (can) this.spawn(); } else if (J) this.wantSp = true; return; } if (J) this.wantSp = true; if (s.deadT < 0.1) this.wantSp = false;
    if (J && s.rp.on) { s.rp.stop(); s.rpDone = true; }
    if (!s.rp.on && !s.rpDone && s.deadT > 1.3 && !bot && !this.wantSp) { s.rpDone = true; if (this.set.killcam !== false && !m.over && !m.o.range) s.rp.start(s.killer, s.killT); }
    if (s.rp.on || s.deadT <= 2.4) return; if (can) { if (this.wantSp || s.wantAuto && !Q.has('ui') || m.mode.phase === 'rest') { this.wantSp = false; this.spawn(); } return; }
    if (!s.spec && s.deadT > 3.4) s.specNext(); else if (s.spec && this.inp.hit('fire')) s.specNext(); else if (s.spec && this.inp.hit('ads')) s.specNext(-1);
  }
  // 오퍼레이션: 이긴 공격군은 남은 대대에 하나를 보태(최대 셋) 다음 전장으로 간다
  nextAct() { const m = this.ss.match, M = m && m.mode, I = M && M.info; if (!I || !I.next || m.winner !== M.atk) return null; return { map: I.next.map, bats: Math.min(3, M.bats - M.lost + 1) }; }
  goNext() { const n = this.nextAct(); if (!n) return; this.cfg.map = n.map; this.saveCfg(); this.play({ bats: n.bats }); }
  pause() { if (this.ss.paused) return; this.ss.paused = true; this.inp.clear(); this.unlock(); this.menu.pause(); Save.flush(); } resume() { this.lock(); } quit() { this.ss.paused = false; if (this.tale.m) this.camp.act('map'); else this.toMenu(); }
  tick(dt, draw = true) {
    if (this.camp.on) return this.camp.tick(dt, draw);
    const s = this.ss, m = s.match; s.ui = !!this.menu.scr; if (this.soft && this.live() && this.mx !== undefined) { const e = this.mx < 0.04 ? -1 : this.mx > 0.96 ? 1 : 0; this.inp.dx += e * dt * 900; }
    if (s.state === 'dead' && !s.paused && !s.cine.on) this.dead(s, m); if (s.state === 'dead' && !s.cine.on && s.deadT > 0.6 && this.inp.hit('inspect') && !this.menu.scr) { this.unlock(); this.menu.deploy(); } this.menu.tick(dt); this.brief.tick(s.paused ? 0 : dt); this.perk.tick(); this.tale.tick(dt); this.touch.tick(); s.frame(dt, draw); if (draw) { this.hud.hide = s.state === 'brief' || (!!this.menu.scr && this.menu.scr !== 'deploy'); this.hud.draw(dt); }
    const op = m && m.Mode.id === 'op', tl = this.tale.m; if (m && !m.over && !op && !tl && s.state !== 'menu') this.au.music((m.Mode.coop ? (m.mode.boss && m.mode.boss.alive) || (m.mode.wave === m.limit && m.mode.phase === 'fight') : m.left < 45 || Math.max(...m.score) > m.limit * 0.9) ? 'end' : null); if (m && m.over && !this.done) { if (!this.jing) { this.jing = true; if (tl && !op) this.au.epic(m.winner === G.player.team ? 'win' : 'lose'); else if (!op) this.au.music(m.winner === G.player.team ? 'win' : m.winner < 0 ? 'draw' : 'lose'); if (this.menu.scr) this.menu.hide(); } if ((op || tl) && this.set.cine !== false ? s.cine.fin || s.endT > 24 : s.endT > 4.6) { this.done = true; this.jing = false; this.unlock(); s.state = 'over'; this.menu.results(); if (this.demo) setTimeout(() => { if (!this.demo || !s.wantAuto || this.menu.scr !== 'results') return; const M = mapList(op).map((q) => q.id); this.cfg.map = M[(M.indexOf(this.cfg.map) + 1) % M.length]; this.round = (this.round || 0) + 1; this.play(); }, 7000); } }
  }
}
const nap = () => new Promise((r) => setTimeout(r, 0)); const app = new App();
window.__FL = { app, G, CUE, THREE, Save, ev, U, errors, MAPS, WEAPONS, MELEE, CLASSES, SECONDARY, get R() { return app.R; }, get ss() { return app.ss; }, get hud() { return app.hud; }, get inp() { return app.inp; }, tick: (dt = 1 / 60, d = true) => app.tick(dt, d), step(n) { for (let i = 0; i < n; i++) app.tick(1 / 60, false); }, shot() { if (app.man) app.tick(1 / 60, true); }, keys(...a) { const v = app.inp.virt; v.on = true; v.keys = new Set(a.map((k) => app.inp.binds[k] || k)); }, give(o) { const l = { ...loadoutOf('assault'), ...o }; app.ss.spawn(l); app.menu.hide(); app.lock(); return l; }, async quick() { await app.play(); app.spawn(); }, click(sel) { const e = document.querySelector(sel); if (!e) return false; e.click(); return true; } };
app.boot().catch((e) => { errors.push('boot: ' + (e.stack || e)); console.error(e); });
