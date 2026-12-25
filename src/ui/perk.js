// 혹한 생존의 보급 선택 카드. 키보드 3·4·5 또는 손가락으로 고른다
import { G, ev } from '../core/g.js';
import { PERKS } from '../game/modes.js';
export class PerkUI {
  constructor(app) { this.app = app; this.el = document.createElement('div'); this.el.id = 'perk'; document.body.append(this.el); this.o = null; const f = (e) => { const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); this.pick(+b.dataset.i); } }; this.el.addEventListener('touchstart', f, { passive: false }); this.el.addEventListener('mousedown', f); }
  pick(i) { const M = G.mode; if (!this.o || !M || !M.pick) return false; if (M.pick(i)) { this.app.au.u('u_buy'); return true; } return false; }
  tick() {
    const M = G.mode, a = this.app, on = M && M.offer && !a.menu.scr && !a.ss.paused && !a.ss.rp.on && (a.ss.state === 'play' || a.ss.state === 'dead') ? M.offer : null;
    if (on !== this.o) { this.o = on; this.el.className = on ? 'on' : ''; if (on) this.el.innerHTML = `<p>분대 보급을 하나 고르세요</p><div>${on.map((k, i) => { const P = PERKS[k], n = M.perks[k] || 0; return `<button data-i="${i}"><kbd>${i + 3}</kbd><strong>${P.name}</strong><span>${P.d}</span>${n ? `<small>보유 ${n}</small>` : ''}</button>`; }).join('')}</div><i><b></b></i>`; this.bar = this.el.querySelector('b'); }
    if (on) this.bar.style.width = Math.max(0, Math.min(1, M.t / 18)) * 100 + '%';
  }
}
void ev;
