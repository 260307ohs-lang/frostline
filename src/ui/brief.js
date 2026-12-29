// 작전 설명: 검은 화면의 작전 이름 → 맵 위를 날며 구역을 하나씩 비추고 이야기를 읽어 준다 → 배치 화면
import { G } from '../core/g.js';
import { keyName } from '../core/input.js';
const T0 = 3.6, LINE = 4.9, esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export class Brief {
  constructor(app) { this.app = app; this.el = document.createElement('div'); this.el.id = 'brief'; document.body.append(this.el); this.on = false; this.el.addEventListener('click', () => { if (this.on && this.t > 0.6) this.skip(); }); addEventListener('keydown', (e) => { if (this.on && this.t > 0.4 && ['Space', 'Enter', 'Escape', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); this.skip(); } }, true); }
  start(K) {
    this.K = K || null; if (K) return this.tale(K); const M = G.mode, I = M.info, atk = M.atk === 0; this.M = M; this.on = true; this.t = 0; this.k = -1; this.L = atk ? I.A.a : I.A.d; this.end = T0 + this.L.length * LINE + 0.7; this.app.ss.state = 'brief'; this.app.menu.hide(); document.body.dataset.screen = 'brief'; const tc = this.app.touch.on;
    this.el.innerHTML = `<div class="bt"><p>제${I.act + 1}막 · ${esc(G.map.name)}</p><h1>${esc(I.op.name)}</h1><span class="${atk ? 'a' : 'd'}">${atk ? '공격' : '방어'} · ${atk ? '아군' : '적'} 대대 ${M.bats}개</span></div><i class="up"></i><i class="dn"></i><p class="bl"></p><ol>${M.S.map((s) => `<li><b>${s.i + 1}</b>${esc(s.n)}</li>`).join('')}</ol><button>${tc ? '화면을 누르면 건너뜁니다' : `${keyName('Space')} 건너뛰기`}</button>`;
    this.li = [...this.el.querySelectorAll('li')]; this.bl = this.el.querySelector('.bl'); this.el.className = 'on t'; this.app.au.epic('brief', { again: true, set: I.op.mus });
  }
  // 캠페인: 지도에서 뛰어든 자리로 바로 이어지는 짧은 비행
  tale(m) {
    const M = (this.M = G.mode), tc = this.app.touch.on, L = M.S ? M.S.slice(M.i0) : []; this.on = true; this.t = 0; this.k = -1; this.L = []; this.end = 8.4; this.app.ss.state = 'brief'; this.app.menu.hide(); document.body.dataset.screen = 'brief'; this.el.innerHTML = `<i class="up"></i><i class="dn"></i><div class="tl"><p>${esc(m.date)}</p><h1>${esc(m.name)}</h1><ul>${m.goal.map((g) => `<li>${esc(g[2])}</li>`).join('')}</ul></div>${L.length ? `<ol>${L.map((s, i) => `<li><b>${i + 1}</b>${esc(s.n)}</li>`).join('')}</ol>` : ''}<button>${tc ? '화면을 누르면 건너뜁니다' : `${keyName('Space')} 건너뛰기`}</button>`; this.li = [...this.el.querySelectorAll('ol li')]; this.el.className = 'on k'; this.app.R.fx.flash = 1; this.app.R.fx.fade = 0;
  }
  skip() { if (!this.on) return; this.close(); this.app.menu.deploy(); }
  close() { if (!this.on) return; this.on = false; this.el.className = ''; if (this.app.ss.state === 'brief') this.app.ss.state = 'deploy'; this.app.ss.dcI = 0; this.app.R.fx.fade = 1; }
  tick(dt) {
    if (!this.on) return; if (G.mode !== this.M || this.app.ss.state !== 'brief') { this.on = false; this.el.className = ''; return; } this.t += dt; if (this.K) { const n = Math.min(this.li.length - 1, Math.floor((this.t / this.end) * this.li.length)); this.li.forEach((e, i) => e.classList.toggle('on', i === n)); if (this.t > this.end) this.skip(); return; } const u = this.t - T0, k = u < 0 ? -1 : Math.min(this.L.length - 1, Math.floor(u / LINE)); if (k !== this.k) { this.k = k; this.el.className = 'on'; this.bl.textContent = this.L[k]; this.bl.style.animation = 'none'; void this.bl.offsetWidth; this.bl.style.animation = ''; }
    const s = Math.max(0, Math.min(this.li.length - 1, Math.floor((u / (this.L.length * LINE)) * this.li.length))); this.li.forEach((e, i) => e.classList.toggle('on', u > 0 && i === s)); if (this.t > this.end) this.skip();
  }
  // 카메라가 지나갈 위치 0~1
  get p() { if (this.K) return Math.min(1, this.t / this.end); return Math.max(0, Math.min(1, (this.t - T0 + 1.2) / (this.L.length * LINE + 1.2))); }
}
