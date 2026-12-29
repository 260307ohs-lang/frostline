// 전투 중에 바뀌는 날씨. 눈보라와 안개는 양쪽 모두의 시야를 줄인다. 보이는 모습은 렌더러와 fx 가 여기 값을 읽어 그린다
import { G, ev } from '../core/g.js';
// storm 바람과 눈, fog 안개, dim 햇빛을 가리는 정도, clr 하늘이 개는 정도
export const WX = {
  calm: { n: '잔잔함', fog: 0, dim: 0.1, clr: 0 },
  snow: { n: '함박눈', storm: 0.5, fog: 0.1, dim: 0.5, clr: 0, say: '함박눈이 쏟아지기 시작합니다' },
  storm: { n: '눈보라', storm: 1, fog: 0, dim: 1, clr: 0, warn: '바람이 거세집니다. 곧 눈보라가 닥칩니다', d: '멀리 있는 적이 보이지 않고 발소리도 묻힙니다' },
  fog: { n: '짙은 안개', storm: 0.03, fog: 1, dim: 0.95, clr: 0, warn: '골짜기에서 안개가 밀려옵니다', d: '오십 걸음 앞이 보이지 않습니다' },
  clear: { n: '갬', storm: 0, fog: 0, dim: 0, clr: 1, say: '구름이 걷힙니다. 멀리까지 보입니다' },
};
const LEN = { snow: [50, 80], storm: [42, 66], fog: [45, 70], clear: [50, 85], calm: [40, 75] };
export class Weather {
  // o.wx === false 끔, o.wx = [[초, 종류], …] 정해진 순서대로
  constructor(m) {
    const o = m.o, id = o.mode; this.m = m; this.r = m.rng.fork('wx'); this.k = 'calm'; this.base = 0; this.rate = 0.2; this.fog = 0; this.dim = 0.1; this.clr = 0; this.t = 0; this.w = null; this.last = ''; G.wx = this;
    this.on = !G.map.indoor && !o.range && id !== 'surv' && o.wx !== false; this.list = Array.isArray(o.wx) ? o.wx.slice() : null; this.next = this.r.range(48, 92);
  }
  // 하늘이 원래 흐린 전장에는 눈이, 맑은 전장에는 갬이 더 자주 온다
  pick() { const s = G.map.sky.snow, L = [['snow', 1 + s * 0.6], ['storm', 1.5], ['fog', 1.1], ['clear', G.map.night ? 0.7 : 1.1]].filter((q) => q[0] !== this.last); let t = this.r.next() * L.reduce((a, q) => a + q[1], 0); for (const q of L) if ((t -= q[1]) <= 0) return q[0]; return L[0][0]; }
  set(k) { if (k === this.k) return; const was = this.k; this.k = k; if (k !== 'calm') this.last = k; ev.emit('wx', this, 'start', k, was); }
  warn(k, t = 7) { this.w = { k, t }; if (WX[k].warn) ev.emit('wx', this, 'warn', k); }
  step(dt) {
    const M = this.m.mode; if (this.on && !this.m.over && !(M.phase === 'brief')) {
      this.t += dt; if (this.w) { if ((this.w.t -= dt) <= 0) { this.set(this.w.k); this.w = null; this.next = this.t + this.r.range(...LEN[this.k]); } }
      else if (this.list) { if (this.list.length && this.t > this.list[0][0] - 7) this.warn(this.list.shift()[1]); }
      else if (this.t > this.next) { if (this.k === 'calm' || (this.k !== 'storm' && this.k !== 'fog' && this.r.chance(0.35))) this.warn(this.pick()); else { this.set('calm'); this.next = this.t + this.r.range(...LEN.calm); } }
    }
    const X = WX[this.k], a = Math.min(1, dt * 0.24), want = X.storm === undefined ? this.base : this.k === 'snow' || this.k === 'storm' ? Math.max(this.base, X.storm) : Math.min(this.base, X.storm); if (!G.map.indoor) G.storm += (want - G.storm) * Math.min(1, dt * (this.k === 'calm' ? this.rate : 0.26));
    this.fog += (X.fog - this.fog) * a; this.dim += (Math.max(X.dim, this.k === 'clear' ? 0 : G.storm * 0.8) - this.dim) * a; this.clr += (X.clr - this.clr) * a;
  }
  // 봇이 볼 수 있는 거리의 배율
  get see() { return (1 - 0.45 * (G.storm || 0)) * (1 - 0.52 * this.fog) * (1 + 0.08 * this.clr); }
}
