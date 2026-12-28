// 휴대폰 모드: 왼손 조이스틱, 오른손 시점, 화면 버튼. 누른 버튼은 키보드와 똑같은 Input 으로 들어간다.
import { G, ev } from '../core/g.js';
import { clamp } from '../core/math.js';
const ic = (d, f = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/>${f}</svg>`;
// [이름, 동작, 글자, 아이콘, 종류]  h 누르고 있기, t 한 번
const BTN = [
  ['fire', 'fire', '', ic('M5 20v-8c0-3 1-5 2.2-6.5C8.4 7 9.4 9 9.4 12v8zM14.6 20v-8c0-3 1-5 2.2-6.5C18 7 19 9 19 12v8zM5 16.5h4.4M14.6 16.5H19'), 'h'], ['fireL', 'fire', '', ic('M5 20v-8c0-3 1-5 2.2-6.5C8.4 7 9.4 9 9.4 12v8zM14.6 20v-8c0-3 1-5 2.2-6.5C18 7 19 9 19 12v8zM5 16.5h4.4M14.6 16.5H19'), 'h'],
  ['ads', 'ads', '조준', ic('M12 3v5M12 16v5M3 12h5M16 12h5', '<circle cx="12" cy="12" r="6.5"/>'), 'ads'], ['jump', 'jump', '점프', ic('M6 13l6-6 6 6M6 19h12'), 't'], ['crouch', 'crouch', '앉기', ic('M6 9l6 6 6-6'), 't'], ['prone', 'prone', '엎드리기', ic('M3 16h13l4-3M6 12h3'), 't'],
  ['reload', 'reload', '장전', ic('M19 12a7 7 0 1 1-2.2-5.1M19 4v4h-4'), 't'], ['swap', 'swap', '교체', ic('M4 8h13l-3-3M20 16H7l3 3'), 't'], ['nade', 'grenade', '투척', ic('M10 6h4v3M14 6l3 2', '<circle cx="12" cy="15" r="5.5"/>'), 't'], ['melee', 'melee', '근접', ic('M5 19l3-3M7 13l4 4M9 15 19 4l1 3-9 10'), 't'], ['spot', 'spot', '표시', ic('M12 21s6-6.2 6-11a6 6 0 0 0-12 0c0 4.8 6 11 6 11z', '<circle cx="12" cy="10" r="2"/>'), 't'],
];
const R0 = 46; // 조이스틱 반지름(px)
export class Touch {
  constructor(app) {
    this.app = app; this.on = false; this.P = new Map(); this.el = document.createElement('div'); this.el.id = 'touch'; this.v = {}; this.pause = 0;
    this.el.innerHTML = `<div class="zone zs" data-z="score"></div><div class="zone zm" data-z="map"></div><div class="stick"><i></i><b></b><u>질주 고정</u></div>${BTN.map(([n, , l, i]) => `<div class="tb b-${n}" data-b="${n}">${i}${l ? `<span>${l}</span>` : ''}</div>`).join('')}<div class="tb b-pause" data-b="pause">${ic('M8 5v14M16 5v14')}</div><div class="dead"><button data-b="re">재배치</button><button data-b="gear">장비 변경</button></div>`;
    this.turn = document.createElement('div'); this.turn.id = 'turn'; this.turn.innerHTML = `<div>${'<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="22" y="8" width="20" height="36" rx="3"/><path d="M50 30c6 6 6 14-2 20M48 44v6h6"/></svg>'}<strong>휴대폰을 가로로 돌려 주세요</strong><p>화면이 돌아가지 않으면 휴대폰의 자동 회전을 켜세요.</p><button data-b="port">세로로 계속하기</button></div>`; document.body.append(this.el, this.turn);
    this.st = this.el.querySelector('.stick'); this.knob = this.st.querySelector('b'); this.b = {}; for (const e of this.el.querySelectorAll('[data-b]')) this.b[e.dataset.b] = e;
    this.turn.addEventListener('click', (e) => { if (e.target.closest('[data-b=port]')) { this.port = true; this.layout(); } });
    const E = this.el, o = { passive: false }; E.addEventListener('touchstart', (e) => { e.preventDefault(); for (const t of e.changedTouches) this.down(t); }, o); E.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) this.move(t); }, o); for (const n of ['touchend', 'touchcancel']) E.addEventListener(n, (e) => { e.preventDefault(); this.app.au.start(); for (const t of e.changedTouches) this.up(t); }, o);
    // 처음에는 화면 종류로 정하고, 이후 실제로 쓰는 입력을 따라간다
    addEventListener('touchstart', () => { if (!this.on && this.mode() === 'auto') this.set(true); }, { passive: true, capture: true }); addEventListener('pointermove', (e) => { if (this.on && this.mode() === 'auto' && e.pointerType === 'mouse' && Math.abs(e.movementX) + Math.abs(e.movementY) > 2 && !this.coarse) this.set(false); }); addEventListener('resize', () => this.layout()); document.addEventListener('gesturestart', (e) => e.preventDefault());
    ev.on('hurt', (v, a) => { if (v.isPlayer) this.buzz(Math.min(60, 14 + a)); }); ev.on('kill', (v, k) => { if (k && k.isPlayer && v !== k) this.buzz(22); });
    this.coarse = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;
  }
  mode() { return this.force || this.app.set.touch || 'auto'; }
  start(force) { this.force = force; const m = this.mode(); this.set(m === 'on' || (m === 'auto' && this.coarse)); }
  set(v) {
    this.on = v; const I = this.app.inp; I.touch = v ? this.v : null; this.clear(); document.body.classList.toggle('touch', v); if (this.app.hud) this.app.hud.touch = v; this.app.R.pm = v ? 1.5 : 1; this.layout(); if (this.app.R.size && this.app.R.q) { if (this.app.gpu !== undefined) { this.app.autoQ = this.app.pickQ(); this.app.setQ(); } else this.app.R.size(); }
    if (this.app.menu && ['main', 'home'].includes(this.app.menu.scr)) this.app.menu[this.app.menu.scr]();
  }
  buzz(ms) { if (this.on && this.app.set.vibrate && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* 무시 */ } }
  layout() { const H = innerHeight; this.el.style.setProperty('--k', String(Math.max(0.6, Math.min(this.app.set.btnSize || 1, H <= 330 ? (H - 78) / 210 : (H - 74) / 268)))); const p = this.on && innerHeight > innerWidth && !this.port; this.turn.classList.toggle('on', p); if (this.app.hud) { const c = getComputedStyle(this.el); this.app.hud.il = parseFloat(c.paddingLeft) || 0; this.app.hud.ir = parseFloat(c.paddingRight) || 0; } if (p && this.app.live && this.app.live() && !G.test) this.app.pause(); }
  // 전체 화면과 가로 고정. 안 되는 기기에서는 조용히 넘어간다
  full() { if (!this.on || G.test) return; try { const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => 0)).catch(() => 0); } catch (e) { /* 무시 */ } }
  key(a, v) { const I = this.app.inp, c = I.binds[a]; if (v) { I.keys.add(c); I.edge.add(c); } else I.keys.delete(c); }
  tap(a) { this.app.inp.edge.add(this.app.inp.binds[a]); }
  clear() { for (const [, q] of this.P) if (q.b) this.rel(q); this.P.clear(); this.v.x = this.v.z = 0; this.v.spr = false; this.v.ads = false; this.lock = false; this.v.look = 0; this.st.className = 'stick'; this.st.style.left = this.st.style.top = ''; this.knob.style.transform = ''; for (const n in this.b) this.b[n].classList.remove('on'); }
  rel(q) { const n = q.b; this.b[n].classList.remove('on'); if (n === 'fire' || n === 'fireL') { let other = false; for (const [, p] of this.P) if (p !== q && (p.b === 'fire' || p.b === 'fireL')) other = true; if (!other) this.key('fire', false); } }
  down(t) {
    const e = t.target, B = e.closest && e.closest('[data-b]'), Z = e.closest && e.closest('[data-z]'), A = this.app, q = { x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t: performance.now() }; if (A.ss.state === 'dead') {
      if (B && B.dataset.b === 'pause') return A.pause(); if (B && B.dataset.b === 'gear') return this.tap('inspect'); if (A.ss.rp.on || (B && B.dataset.b === 're')) return this.tap('jump'); if (A.ss.spec) this.tap('fire'); return;
    }
    if (A.hud.tb || A.hud.bigMap) { A.hud.tb = A.hud.bigMap = false; return; }
    if (B) {
      const n = B.dataset.b; q.b = n; B.classList.add('on'); this.P.set(t.identifier, q); this.buzz(8); const D = BTN.find((b) => b[0] === n); if (n === 'pause') { this.P.delete(t.identifier); B.classList.remove('on'); return A.pause(); } if (n === 'swap') return this.tap(G.player.slot ? 'slot1' : 'slot2'); if (n === 'ads') { this.v.ads = !this.v.ads; return; } if (D[4] === 'h') this.key(D[1], true); else this.tap(D[1]); return;
    }
    if (Z) { if (Z.dataset.z === 'score') A.hud.tb = !A.hud.tb; else A.hud.bigMap = !A.hud.bigMap; return; }
    if (t.clientX < innerWidth * 0.42 && ![...this.P.values()].some((p) => p.s)) { q.s = true; this.lock = false; const m = R0 + 14; q.cx = Math.max(m, t.clientX); q.cy = Math.min(innerHeight - m, t.clientY); this.P.set(t.identifier, q); this.st.className = 'stick act'; this.st.style.left = q.cx + 'px'; this.st.style.top = q.cy + 'px'; this.stick(q, t); return; }
    q.l = true; this.P.set(t.identifier, q);
  }
  stick(q, t) { let dx = t.clientX - q.cx, dy = t.clientY - q.cy; const d = Math.hypot(dx, dy), k = d > R0 ? R0 / d : 1, m = clamp((d - 6) / (R0 * 0.72), 0, 1), up = -dy / (d || 1); this.v.x = d > 6 ? (dx / d) * m : 0; this.v.z = d > 6 ? (-dy / d) * m : 0; this.v.spr = d > R0 * 1.05 && up > 0.55; q.lk = d > R0 * 2.1 && up > 0.8; this.st.classList.toggle('run', this.v.spr); this.st.classList.toggle('lk', !!q.lk); this.knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; }
  move(t) { const q = this.P.get(t.identifier); if (!q) return; const dx = t.clientX - q.x, dy = t.clientY - q.y; q.x = t.clientX; q.y = t.clientY; if (q.s) return this.stick(q, t); const I = this.app.inp, S = this.app.set, k = 3.3 * (S.tSens || 1); I.dx += dx * k; I.dy += dy * k * 0.85; this.v.look = performance.now(); }
  up(t) { const q = this.P.get(t.identifier); if (!q) return; this.P.delete(t.identifier); if (q.b) this.rel(q); if (q.s) { this.st.className = 'stick'; this.st.style.left = this.st.style.top = ''; this.knob.style.transform = ''; if (q.lk) { this.lock = true; this.v.x = 0; this.v.z = 1; this.v.spr = true; this.st.className = 'stick lock'; } else { this.v.x = this.v.z = 0; this.v.spr = false; } } }
  // 매 프레임: 상황에 맞는 버튼만 보이게 한다
  tick() {
    if (!this.on) return; const A = this.app, s = A.ss, p = G.player, live = !A.menu.scr && !s.paused && s.match && !s.match.over && !s.cine.on, play = live && s.state === 'play' && p.alive, dead = live && s.state === 'dead'; const bd = play && (A.hud.tb || A.hud.bigMap), c = bd ? 'play bd' : play ? 'play' : dead ? 'dead' + (s.rp.on ? ' kc' : '') + (s.spec ? ' sp' : '') : ''; if (c !== this.cls) { this.cls = c; this.el.className = c; if (!play || bd) this.clear(); if (!dead && !play) A.hud.tb = A.hud.bigMap = false; }
    if (dead) { const M = s.match.mode, can = !M.canSpawn || M.canSpawn(), w = Math.max(0, 2.4 - s.deadT), t = !can ? (M.wait ? '다음 대대까지 대기' : '다음 습격까지 대기') : w > 0 ? `재배치 ${w.toFixed(1)}` : '재배치'; if (t !== this.rt) this.b.re.textContent = this.rt = t; this.b.re.disabled = !can; }
    if (!play) return; const W = p.wep; if (p.swap > 0 || p.melT > 0 || p.nadeT > 0) this.v.ads = false; if (this.lock && (p.stance > 0 && p.slideT <= 0 || this.v.ads || this.app.inp.down('fire'))) { this.lock = false; this.v.z = 0; this.v.spr = false; this.st.className = 'stick'; }
    const cl = (n, k, v) => { const q = n + k; if (this[q] !== v) { this[q] = v; this.b[n].classList.toggle(k, v); } }; cl('ads', 'sel', !!this.v.ads); cl('crouch', 'sel', p.stance === 1); cl('prone', 'sel', p.stance === 2); cl('reload', 'hot', W.ammo <= W.s.mag * 0.25 && W.res > 0 && W.rl <= 0); cl('nade', 'off', p.nades <= 0); if (p.nades !== this.nn) { this.nn = p.nades; this.b.nade.querySelector('span').textContent = `투척 ${p.nades}`; } const run = p.sprintF > 0.5 && p.stance === 0; if (run !== this.sl) { this.sl = run; this.b.crouch.querySelector('span').textContent = run ? '슬라이딩' : '앉기'; }
  }
}
