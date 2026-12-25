// 성장: 경험치, 크레딧, 해금, 오늘의 임무, 업적. 전부 로컬 저장.
import { G, ev } from '../core/g.js';
import { Rng, hashStr } from '../core/rng.js';
import { Save, rankOf } from '../core/save.js';
import { WEAPONS, MELEE, NADES, ATTACH, ATT_SLOTS, CAMOS, attAllowed, CLASSES, SECONDARY } from './weapons.js';
const P = () => Save.p, info = (id) => WEAPONS[id] || MELEE[id] || NADES[id];
export const rank = () => rankOf(P().xp);
export const owned = (id) => { const w = info(id), p = P(); return !!w && (p.unlockAll || p.owned[id] || rank() >= (w.rank || 0)); };
export const kills = (id) => P().wk[id] || 0;
export const attOwned = (w, slot, a) => { const o = ATTACH[slot][a], p = P(); return a === 'none' || p.unlockAll || !!p.attOwned[w + ':' + a] || kills(w) >= (o.need || 0); };
export const camoOwned = (w, c) => P().unlockAll || kills(w) >= CAMOS[c].need;
// 개발자 코드: 맞는 코드를 넣으면 크레딧이 무한이 된다(저장됨). 원문 대신 해시만 둔다
const CODE = 3049928282; export const codeHash = (s) => hashStr('fl/' + String(s).toUpperCase().replace(/[^0-9A-Z가-힣]/g, ''));
export const rich = () => !!P().dev; export function enterCode(s) { if (codeHash(s) !== CODE) return false; P().dev = 1; Save.flush(); return true; } export function dropCode() { delete P().dev; Save.flush(); }
export const canPay = (n) => rich() || P().credits >= n; const pay = (n) => { if (!rich()) P().credits -= n; };
export function buy(id) { const w = info(id), p = P(); if (owned(id) || !canPay(w.price)) return false; pay(w.price); p.owned[id] = 1; Save.flush(); return true; }
export function buyAtt(w, slot, a) { const o = ATTACH[slot][a], p = P(); if (attOwned(w, slot, a) || !canPay(o.price)) return false; pay(o.price); p.attOwned[w + ':' + a] = 1; Save.flush(); return true; }
// 저장된 장비 중 지금 쓸 수 없는 것은 기본값으로 바꿔서 돌려준다
export function loadoutOf(cls) {
  const p = P(), l = p.loadout[cls || p.loadout.cls], c = cls || p.loadout.cls, o = { cls: c, primary: CLASSES[c].prim.includes(l.primary) && owned(l.primary) ? l.primary : CLASSES[c].prim[0], secondary: SECONDARY.includes(l.secondary) && owned(l.secondary) ? l.secondary : 'm9', melee: owned(l.melee) ? l.melee : 'knife', grenade: owned(l.grenade) ? l.grenade : 'frag', att: {}, camo: {} };
  for (const w of [o.primary, o.secondary]) { const a = (p.att && p.att[w]) || {}, r = {}; for (const s of ATT_SLOTS) r[s] = a[s] && ATTACH[s][a[s]] && attAllowed(WEAPONS[w], s, a[s]) && attOwned(w, s, a[s]) ? a[s] : 'none'; o.att[w] = r; o.camo[w] = p.camo[w] && camoOwned(w, p.camo[w]) ? p.camo[w] : 'none'; } return o;
}
// ── 오늘의 임무 ──
const DAILY = [
  { id: 'hs', n: 12, t: '헤드샷으로 12명 처치', f: (e) => e.kill && e.hs }, { id: 'smg', n: 15, t: '기관단총으로 15명 처치', f: (e) => e.kill && e.type === 'smg' }, { id: 'sniper', n: 10, t: '저격총으로 10명 처치', f: (e) => e.kill && (e.type === 'sniper' || e.type === 'dmr') }, { id: 'melee', n: 3, t: '근접 공격으로 3명 처치', f: (e) => e.kill && e.melee }, { id: 'nade', n: 4, t: '수류탄으로 4명 처치', f: (e) => e.kill && e.w === 'frag' }, { id: 'pistol', n: 6, t: '보조무기로 6명 처치', f: (e) => e.kill && (e.type === 'pistol' || e.type === 'revolver') }, { id: 'long', n: 5, t: '60m 이상에서 5명 처치', f: (e) => e.kill && e.d >= 60 }, { id: 'cap', n: 6, t: '거점·고지·인식표 6회 확보', f: (e) => e.cap }, { id: 'win', n: 2, t: '2번 승리', f: (e) => e.win }, { id: 'multi', n: 4, t: '더블 킬 이상 4번', f: (e) => e.multi }, { id: 'snow', n: 8, t: '눈덩이로 8번 맞히기', f: (e) => e.snow }, { id: 'wave', n: 6, t: '혹한 생존에서 습격 6번 격퇴', f: (e) => e.wave }, { id: 'kills', n: 40, t: '40명 처치', f: (e) => e.kill }, { id: 'lmg', n: 15, t: '지원 화기로 15명 처치', f: (e) => e.kill && (e.type === 'lmg' || e.type === 'shotgun') },
];
export function daily() { const p = P(), d = new Date(), k = G.test ? 'test' : `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; if (!p.daily || p.daily.k !== k) { const r = new Rng('daily/' + k); p.daily = { k, l: r.shuffle(DAILY.map((q) => q.id)).slice(0, 3).map((id) => ({ id, v: 0, done: false })) }; } return p.daily.l.map((q) => ({ ...DAILY.find((x) => x.id === q.id), v: q.v, done: q.done, q })); }
// ── 업적 ──
export const ACH = [
  ['first', '첫눈', '첫 처치를 기록하세요', (p) => p.stats.kills >= 1], ['k100', '한파 주의보', '누적 100명 처치', (p) => p.stats.kills >= 100], ['k1000', '한파 경보', '누적 1,000명 처치', (p) => p.stats.kills >= 1000], ['hs50', '고드름처럼', '헤드샷 50회', (p) => p.stats.headshots >= 50], ['s5', '눈덩이 효과', '5연속 처치', (p) => p.stats.bestStreak >= 5], ['s10', '눈사태', '10연속 처치', (p) => p.stats.bestStreak >= 10], ['s20', '빙하기', '20연속 처치', (p) => p.stats.bestStreak >= 20], ['l100', '수평선 너머', '100m 이상 거리에서 처치', (p) => p.stats.longest >= 100], ['win1', '첫 승', '한 판 이기기', (p) => p.stats.wins >= 1], ['win25', '겨울의 제왕', '25번 이기기', (p) => p.stats.wins >= 25], ['mel10', '조용한 밤', '근접 처치 10회', (p) => p.stats.melee >= 10], ['cap20', '깃발은 얼지 않는다', '거점·고지·인식표 20회', (p) => p.stats.caps >= 20], ['gg', '무기고 완주', '건 게임에서 우승', (p) => p.stats.gg >= 1], ['all3', '전국 일주', '서로 다른 맵 세 곳에서 승리', (p) => Object.keys(p.mapWin || {}).length >= 3], ['all10', '겨울 완전 정복', '모든 맵에서 승리', (p) => Object.keys(p.mapWin || {}).length >= 10], ['snow', '눈싸움 챔피언', '눈덩이로 처치', (p) => p.stats.snowK >= 1], ['surv5', '동상 주의', '혹한 생존에서 습격 5번 격퇴', (p) => p.stats.survBest >= 5], ['surv10', '봄이 온다', '혹한 생존 완주', (p) => p.stats.survBest >= 10], ['r20', '베테랑', '계급 20 달성', (p) => rankOf(p.xp) >= 20],
];
// 불러온 기록으로 이미 달성한 업적은 알림 없이 채운다
function syncAch() { const p = P(); for (const [id, , , f] of ACH) if (!p.ach[id] && f(p)) p.ach[id] = 1; }
function checkAch() { const p = P(); for (const [id, n, , f] of ACH) if (!p.ach[id] && f(p)) { p.ach[id] = 1; p.credits += 150; ev.emit('unlockNote', `업적 달성: ${n} (+150 크레딧)`); ev.emit('sfx', 'level'); } }
function feed(e) { for (const d of daily()) if (!d.done && d.f(e)) { d.q.v++; if (d.q.v >= d.n) { d.q.done = true; P().credits += 300; P().xp += 800; ev.emit('unlockNote', `오늘의 임무 완료: ${d.t} (+300 크레딧)`); ev.emit('sfx', 'level'); } } checkAch(); }
export function hookProgress() {
  syncAch();
  ev.on('matchStart', () => { const p = P(); const o = G.match.o; if (o.range) { G.run = null; return; } G.run = { xp0: p.xp, cr0: p.credits, r0: rank(), wk: {}, daily: daily().map((d) => d.v), awards: {}, hs: 0, long: 0, best: 0 }; });
  ev.on('award', (s, n, l, k) => { if (!s.isPlayer || !G.run) return; const p = P(), a = rank(); p.xp += n; p.credits += Math.round(n * 0.12); G.run.awards[k] = (G.run.awards[k] || 0) + n; const b = rank(); if (b > a) { p.credits += 100; ev.emit('unlockNote', `계급 상승: ${b} (+100 크레딧)`); ev.emit('sfx', 'level'); for (const id in WEAPONS) if (WEAPONS[id].rank === b) ev.emit('unlockNote', `새 무기 해금: ${WEAPONS[id].name}`); } if (k === 'multi') feed({ multi: true }); if (k === 'cap' || k === 'tag') { p.stats.caps++; feed({ cap: true }); } });
  ev.on('kill', (v, k, i) => { const p = P(), R = G.run; if (!R) return; if (v.isPlayer) p.stats.deaths++; if (!k || !k.isPlayer || k === v) return; const S = p.stats, w = i.wep, W = WEAPONS[w]; S.kills++; if (i.part === 0 && !i.boom) { S.headshots++; R.hs++; } if (i.melee) S.melee++; if (w === 'frag') S.nade++; if (w === 'snowball') S.snowK = (S.snowK || 0) + 1; const d = i.dist || 0; if (W && d > S.longest) S.longest = d; if (W) R.long = Math.max(R.long, d); S.bestStreak = Math.max(S.bestStreak, k.streak); R.best = Math.max(R.best, k.streak);
    if (W) { const a = kills(w); p.wk[w] = a + 1; R.wk[w] = (R.wk[w] || 0) + 1; for (const s of ATT_SLOTS) for (const id in ATTACH[s]) if (ATTACH[s][id].need === a + 1 && attAllowed(W, s, id) && !p.unlockAll) ev.emit('unlockNote', `${W.name}: ${ATTACH[s][id].name} 해금`); for (const c in CAMOS) if (CAMOS[c].need === a + 1 && !p.unlockAll) ev.emit('unlockNote', `${W.name}: ${CAMOS[c].name} 위장 해금`); } feed({ kill: true, w, type: W && W.type, hs: i.part === 0 && !i.boom, melee: i.melee, d }); });
  ev.on('wave', (M, k) => { if (k !== 'clear' || !G.run) return; const S = P().stats; S.survBest = Math.max(S.survBest || 0, M.wave); S.waves = (S.waves || 0) + 1; feed({ wave: true }); });
  ev.on('snowHit', (n) => { if (n.s.isPlayer && G.run) feed({ snow: true }); });
  ev.on('matchEnd', (w) => { const p = P(), s = G.player, R = G.run; if (!s || !R || R.ended) return; R.ended = true; const S = p.stats, win = w === s.team; S.matches++; S.score += s.score; S.shots += s.stShots || 0; S.hits += s.stHits || 0; S.time += Math.round(G.time); if (win) { S.wins++; p.mapWin = p.mapWin || {}; p.mapWin[G.map.id] = 1; if (G.match.o.mode === 'gg') S.gg = (S.gg || 0) + 1; } R.bonus = G.match.Mode.coop ? (win ? 2000 : 100 + G.match.score[0] * 120) : win ? 600 : w < 0 ? 350 : 250; p.xp += R.bonus; p.credits += win ? 150 : 70; feed({ win }); Save.flush(); });
}
