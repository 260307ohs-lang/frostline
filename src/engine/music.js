// 오퍼레이션 음악. 녹음된 관현악(Scott Buckley, CC BY 4.0)을 장면에 맞춰 이어 붙인다. 자르고 압축하는 도구는 tools/music.mjs
import rise from './music/rise.aac';
import storm from './music/storm.aac';
import march from './music/march.aac';
import iron from './music/iron.aac';
import fate from './music/fate.aac';
import glory from './music/glory.aac';
import win from './music/win.aac';
import ash from './music/ash.aac';
import dusk from './music/dusk.aac';
import rise2 from './music/rise2.aac';
import storm2 from './music/storm2.aac';
import march2 from './music/march2.aac';
import fate2 from './music/fate2.aac';
import win2 from './music/win2.aac';
import drop from './music/drop.aac';
import atlas from './music/atlas.aac';
import legion from './music/legion.aac';
import outbreak from './music/outbreak.aac';
import clash from './music/clash.aac';
import crown from './music/crown.aac';
import dawn from './music/dawn.aac';
import noel from './music/noel.aac';
const FILE = { rise, storm, march, iron, fate, glory, win, ash, dusk, rise2, storm2, march2, fate2, win2, drop, atlas, legion, outbreak, clash, crown, dawn, noel };
export const CREDITS = ['Uprising', 'Song Of The Forge', 'Juggernaut', 'Fate and Fortune', 'Victor Lux', 'This Too Shall Pass', 'Hyperion', 'Vanguard', 'The Endurance', 'Ignis', 'Terminus', 'Omega', 'Legionnaire (2022 Remaster)', 'Monomyth – The Encounter', 'Goliath', 'Sentinel', 'Titan', 'O Come All Ye Faithful'];
export const SLAM = 18.6; // outbreak 파일에서 고요를 깨고 모든 악기가 터지는 순간(초)
export const DROP = 9.6; // storm 파일에서 총공세가 터지는 순간(초). 돌격 호루라기와 겹친다
// at 시작 위치, L 반복 구간, n 반복 횟수(없으면 끝없이), next 다음 장면, fi 들어오는 시간, fo 앞 곡이 빠지는 시간, v 크기. 모든 파일은 앞에 0.2초 여유(PAD)를 둔다
const PAD = 0.2;
export const CUE = {
  brief: { f: 'rise', at: 0, L: [0, 48], fi: 1.2, fo: 0.8, v: 1.9 },
  prep: { f: 'storm', at: 0, end: DROP + 64, next: 'march', fi: 0.25, fo: 0.7, v: 0.95 },
  storm: { f: 'storm', at: DROP, end: DROP + 64, next: 'march', fi: 0.02, fo: 0.35, v: 0.95 },
  march: { f: 'march', at: 0, L: [0, 67.765], n: 2, next: 'storm', fi: 0.02, fo: 0.35, v: 1.1 },
  iron: { f: 'iron', at: 0, L: [0, 61.44], n: 2, next: 'storm', fi: 0.02, fo: 0.35, v: 1.35 },
  last: { f: 'fate', at: 0, end: 77.4, next: 'march', fi: 0.02, fo: 0.35, v: 1.25 },
  sector: { f: 'glory', at: 0, end: 15.4, fi: 0.02, fo: 0.35, v: 1.05 },
  fallen: { f: 'ash', at: 0, end: 17, fi: 1, fo: 1.4, v: 1.3 },
  win: { f: 'win', at: 0, end: 25.6, fi: 0.02, fo: 0.5, v: 1.05 },
  lose: { f: 'dusk', at: 0, end: 34, fi: 0.8, fo: 1.2, v: 1.8 },
  // 둘째 악보: 작전에 따라 이쪽 곡을 쓴다(OPS 의 mus: 2)
  brief2: { f: 'rise2', at: 0, L: [13.94, 61.9], fi: 1.2, fo: 0.8, v: 1.9 },
  prep2: { f: 'storm2', at: 0, end: DROP + 64.8, next: 'march2', fi: 0.25, fo: 0.7, v: 1.3 },
  storm2: { f: 'storm2', at: DROP, end: DROP + 64.8, next: 'march2', fi: 0.02, fo: 0.35, v: 1.3 },
  march2: { f: 'march2', at: 0, end: 63, next: 'storm2', fi: 0.02, fo: 0.35, v: 1.1 },
  last2: { f: 'fate2', at: 0, end: 50.6, next: 'march2', fi: 0.02, fo: 0.35, v: 0.95 },
  win2: { f: 'win2', at: 0, end: 29, fi: 0.02, fo: 0.5, v: 1.55 },
  // 공수부대가 뛰어내릴 때
  para: { f: 'drop', at: 0, end: 59.8, next: 'storm', fi: 0.02, fo: 0.5, v: 0.95 },
  // 캠페인. 끝에서 앞부분과 겹쳐 이어진다
  atlas: { f: 'atlas', at: 0, end: 73, next: 'atlas', fi: 2, fo: 2.6, v: 1.7 },
  legion: { f: 'legion', at: 0, end: 71, next: 'legion', fi: 0.3, fo: 2, v: 1.5 },
  outbreak: { f: 'outbreak', at: 0, end: 43, fi: 1, fo: 0.8, v: 1.45 },
  clash: { f: 'clash', at: 0, L: [0, 74.68], n: 2, next: 'storm', fi: 0.05, fo: 0.6, v: 1.25 },
  crown: { f: 'crown', at: 0, end: 52.6, next: 'crown', fi: 0.4, fo: 2, v: 1.15 },
  dawn: { f: 'dawn', at: 0, end: 74.4, next: 'atlas', fi: 0.6, fo: 1.6, v: 0.95 },
  noel: { f: 'noel', at: 0, end: 73, next: 'march', fi: 1, fo: 1.4, v: 1.2 },
  para2: { f: 'drop', at: 0, end: 59.8, next: 'storm2', fi: 0.02, fo: 0.5, v: 0.95 },
};
// 둘째 악보에 같은 장면이 없으면 첫째 악보의 곡을 쓴다
export const cueOf = (name, set) => (set === 2 && CUE[name + '2'] ? name + '2' : name);
const PRE = { brief: ['storm', 'march'], prep: ['march', 'glory', 'ash'], storm: ['march', 'fate'], march: ['storm', 'glory', 'fate'], iron: ['storm', 'glory', 'fate'], sector: ['march', 'fate'], fallen: ['iron', 'fate'], last: ['win', 'dusk', 'march'], brief2: ['storm2', 'march2'], prep2: ['march2', 'glory', 'ash'], storm2: ['march2', 'fate2'], march2: ['storm2', 'glory', 'fate2'], para: ['storm', 'glory', 'fate'], para2: ['storm2', 'glory', 'fate2'], last2: ['win2', 'dusk', 'march2'], atlas: ['legion'], legion: ['storm', 'glory'], clash: ['storm', 'glory', 'fate'], crown: ['glory', 'win', 'dusk'], outbreak: ['legion'], noel: ['march', 'glory', 'fate'] };
export class Music {
  constructor(ctx, out, small) { this.ctx = ctx; this.small = small; this.g = ctx.createGain(); this.g.connect(out); this.buf = new Map(); this.job = new Map(); this.cur = null; this.nx = null; this.log = []; }
  // 필요한 곡만 풀어 두고, 오래 안 쓴 것은 버린다
  async load(f) { if (this.buf.has(f)) { const b = this.buf.get(f); this.buf.delete(f); this.buf.set(f, b); return b; } if (this.job.has(f)) return this.job.get(f); const p = (async () => { const u = FILE[f], s = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = this.small && OC ? new OC(2, 1, 32000) : this.ctx, b = await new Promise((r, j) => { const q = c.decodeAudioData(a.buffer, r, j); if (q && q.catch) q.catch(j); }); this.buf.set(f, b); const keep = this.small ? 4 : 6; for (const k of this.buf.keys()) { if (this.buf.size <= keep) break; if (k !== f && !(this.cur && this.cur.c.f === k)) this.buf.delete(k); } return b; })(); this.job.set(f, p); try { return await p; } catch (e) { this.bad = String(e); return null; } finally { this.job.delete(f); } }
  // 장면 바꾸기. pos 를 주면 그 위치에서 시작한다
  play(name, o = {}) { const c = CUE[name]; if (!c) return; this.want = name; if (this.buf.has(c.f)) this._go(name, this.ctx.currentTime + 0.02, o); else { const t0 = this.ctx.currentTime; this.load(c.f).then((b) => { if (b && this.want === name && !(this.cur && this.cur.name === name && this.cur.t >= t0)) this._go(name, this.ctx.currentTime + 0.02, { ...o, late: this.ctx.currentTime - t0 }); }); } for (const f of PRE[name] || []) this.chain = (this.chain || Promise.resolve()).then(() => this.load(f)); }
  _go(name, t, o = {}) {
    const c = CUE[name], b = this.buf.get(c.f); if (!b) return; this.buf.delete(c.f); this.buf.set(c.f, b); const x = this.ctx, s = x.createBufferSource(), g = x.createGain(), pos = Math.min(c.at + (name === 'prep' || name === 'prep2' ? o.late || 0 : 0) + (o.skip || 0), b.duration - 0.5); s.buffer = b; if (c.L) { s.loop = true; s.loopStart = PAD + c.L[0]; s.loopEnd = Math.min(b.duration, PAD + c.L[1]); } s.connect(g); g.connect(this.g); this._out(t, c.fo); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(c.v, t + c.fi); s.start(t, PAD + pos); const end = c.L ? (c.n ? t + (c.L[1] - pos) + (c.n - 1) * (c.L[1] - c.L[0]) : Infinity) : t + (c.end - pos); this.cur = { name, c, s, g, t, pos, end }; this.nx = null; this.log.push([name, +x.currentTime.toFixed(2)]); if (this.log.length > 60) this.log.shift(); s.onended = () => g.disconnect();
  }
  _out(t, d) { const q = this.cur; if (!q) return; this.cur = null; const p = q.g.gain, v = q.c.v; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { p.cancelScheduledValues(t); p.setValueAtTime(v, t); } p.setTargetAtTime(0, t, d / 3); try { q.s.stop(t + d * 2 + 0.1); } catch (e) { /* 이미 끝난 소리 */ } }
  // 지금 곡에서 흐른 위치(초)
  get pos() { return this.cur ? this.cur.pos + Math.max(0, this.ctx.currentTime - this.cur.t) : -1; }
  tick() { const q = this.cur, now = this.ctx.currentTime; if (!q || q.end === Infinity || q.end - now > 0.6) return; const n = q.c.next; if (!n) { if (now > q.end) this._out(now, 1.2); return; } if (this.buf.has(CUE[n].f)) { this.want = n; this._go(n, Math.max(now + 0.02, q.end)); for (const f of PRE[n] || []) this.load(f); } else this.load(CUE[n].f); }
  stop(d = 1.4) { this.want = null; this._out(this.ctx.currentTime, d); }
  drop() { this.stop(0.6); this.buf.clear(); }
}
