// 로컬 프로필(로그인 없음). 테스트 모드에서는 디스크를 건드리지 않고 고정된 테스트 유저를 사용한다.
import { DEFAULT_BINDS } from './input.js';
const KEY = 'frostline.profile.v1';
export const DEFAULT_SETTINGS = {
  sens: 1.0, adsSens: 0.85, fov: 85, quality: 'auto', vol: 0.8, music: 0.8, invertY: false,
  adsToggle: false, crouchToggle: true, sprintToggle: false, bob: 1, blood: true, showFps: false, crosshair: '#ffffff', hudScale: 1, difficulty: 'normal', motionBlur: false, grain: true, killcam: true, cine: true, wx: true,
  touch: 'auto', tSens: 1, btnSize: 1, aimAssist: true, autoFire: false, vibrate: true,
};
const DEFAULT_LOADOUT = {
  cls: 'assault',
  assault: { primary: 'ak12', secondary: 'm9', melee: 'knife', grenade: 'frag', att: {} },
  scout: { primary: 'mp5', secondary: 'm9', melee: 'knife', grenade: 'frag', att: {} },
  support: { primary: 'm60', secondary: 'm9', melee: 'knife', grenade: 'frag', att: {} },
  recon: { primary: 'mosin', secondary: 'm9', melee: 'knife', grenade: 'frag', att: {} },
};
export function freshProfile() {
  return {
    v: 1, mv: 1, name: '신병', xp: 0, credits: 400, owned: {}, attOwned: {}, wk: {}, camo: {}, ach: {}, daily: {},
    stats: { kills: 0, deaths: 0, assists: 0, headshots: 0, shots: 0, hits: 0, wins: 0, matches: 0, bestStreak: 0, time: 0, longest: 0, score: 0, caps: 0, melee: 0, nade: 0 },
    loadout: JSON.parse(JSON.stringify(DEFAULT_LOADOUT)),
    settings: { ...DEFAULT_SETTINGS }, binds: { ...DEFAULT_BINDS }, seenTips: {},
  };
}
// 테스트 유저: 항상 같은 값
export function testProfile(kind = 'veteran') {
  const p = freshProfile();
  p.name = 'TEST_USER';
  if (kind === 'veteran') {
    p.xp = 184000; p.credits = 25000; p.unlockAll = true;
    Object.assign(p.stats, { kills: 1287, deaths: 903, assists: 311, headshots: 402, shots: 41200, hits: 9876, wins: 61, matches: 104, bestStreak: 17, time: 52000, longest: 164.2, score: 201300, caps: 88, melee: 41, nade: 77 });
    p.wk = { ak12: 412, m4a1: 160, mp5: 98, mosin: 140, m60: 77, m9: 55 };
  }
  p.isTest = true;
  return p;
}
const merge = (d, s) => { for (const k in s) { if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && d[k] && typeof d[k] === 'object') merge(d[k], s[k]); else if (s[k] !== undefined) d[k] = s[k]; } return d; };
export const Save = {
  p: null, volatile: false, broken: false,
  load(test) {
    if (test) { this.volatile = true; this.p = testProfile(test.user || 'veteran'); return this.p; }
    try { const raw = localStorage.getItem(KEY); const o = raw ? JSON.parse(raw) : {}; if (raw && !o.mv && o.settings && o.settings.music === 0.5) o.settings.music = DEFAULT_SETTINGS.music; /* 예전 기본값 그대로면 새 기본 크기로 */ this.p = merge(freshProfile(), o); }
    catch (e) { this.broken = true; this.p = freshProfile(); }
    return this.p;
  },
  flush() { if (this.volatile || this.broken) return; try { localStorage.setItem(KEY, JSON.stringify(this.p)); } catch (e) { this.broken = true; } },
  reset() { const s = this.p.settings, b = this.p.binds; this.p = freshProfile(); this.p.settings = s; this.p.binds = b; this.flush(); return this.p; },
};
// 계급 계산
export const xpForRank = (r) => 1000 * r + 250 * r * (r - 1);          // r 계급에 필요한 누적 XP
export function rankOf(xp) { let r = 0; while (xpForRank(r + 1) <= xp && r < 100) r++; return r; }
const RANKS = ['훈련병', '이등병', '일등병', '상등병', '병장', '하사', '중사', '상사', '원사', '준위', '소위', '중위', '대위', '소령', '중령', '대령', '준장', '소장', '중장', '대장'];
export const rankTitle = (r) => (r < 5 ? RANKS[r] : RANKS[Math.min(RANKS.length - 1, 5 + Math.floor((r - 5) / 3))]);
