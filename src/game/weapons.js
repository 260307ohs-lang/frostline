// 무기 데이터. d0→d1: 근거리→원거리 피해, r0/r1: 감소 시작/끝 거리(m)
// kick: p 상승(도) y 좌우(도) z 뒤로 밀림(m) r 총구 들림(도) c 누적 상승 비율
const W = (o) => ({ head: 1.5, limb: 0.9, pellets: 1, bolt: 0, zoom: 1.25, modes: ['auto', 'semi'], hip: 2.6, adsS: 0.12, move: 1, adsT: 0.24, rank: 0, price: 0, ...o });
export const WEAPONS = {
  // ── 돌격 ──
  ak12: W({ name: 'AK-12', cls: 'assault', type: 'ar', rpm: 700, modes: ['auto', 'burst', 'semi'], d0: 34, d1: 21, r0: 35, r1: 95, vel: 850, pen: 1.0, mag: 30, res: 120, rl: 2.1, rle: 2.75, kick: { p: 0.62, y: 0.3, z: 0.05, r: 1.6, c: 0.34 }, snd: { f: 95, b: 1150, d: 0.16, g: 1 }, desc: '균형 잡힌 기본 소총. 어떤 거리에서도 제 몫을 한다.' }),
  m4a1: W({ name: 'M4A1', cls: 'assault', type: 'ar', rpm: 780, d0: 31, d1: 20, r0: 38, r1: 105, vel: 880, pen: 0.9, mag: 30, res: 120, rl: 2.0, rle: 2.55, kick: { p: 0.5, y: 0.34, z: 0.045, r: 1.3, c: 0.3 }, snd: { f: 110, b: 1500, d: 0.14, g: 0.95 }, rank: 3, price: 600, desc: '빠른 연사와 얌전한 반동. 중거리 교전에 강하다.' }),
  g36: W({ name: 'G36C', cls: 'assault', type: 'ar', rpm: 750, modes: ['auto', 'burst', 'semi'], d0: 32, d1: 20, r0: 32, r1: 90, vel: 820, pen: 0.9, mag: 30, res: 120, rl: 2.25, rle: 2.9, kick: { p: 0.52, y: 0.24, z: 0.045, r: 1.2, c: 0.3 }, snd: { f: 105, b: 1350, d: 0.14, g: 0.95 }, rank: 8, price: 1100, desc: '좌우 흔들림이 거의 없는 짧은 카빈.' }),
  scarh: W({ name: 'SCAR-H', cls: 'assault', type: 'ar', rpm: 600, d0: 45, d1: 30, r0: 40, r1: 115, vel: 800, pen: 1.6, mag: 20, res: 100, rl: 2.3, rle: 2.95, kick: { p: 0.98, y: 0.4, z: 0.07, r: 2.2, c: 0.36 }, move: 0.96, snd: { f: 78, b: 950, d: 0.2, g: 1.1 }, rank: 14, price: 1900, desc: '세 발이면 끝나는 대구경 소총. 탄창이 작다.' }),
  // ── 정찰(SMG) ──
  mp5: W({ name: 'MP5', cls: 'scout', type: 'smg', rpm: 800, modes: ['auto', 'burst', 'semi'], d0: 32, d1: 17, r0: 18, r1: 60, vel: 520, pen: 0.55, mag: 30, res: 150, rl: 1.9, rle: 2.6, kick: { p: 0.4, y: 0.24, z: 0.035, r: 1.0, c: 0.26 }, move: 1.06, adsT: 0.19, hip: 1.9, snd: { f: 140, b: 1700, d: 0.1, g: 0.8 }, desc: '가볍고 정숙하다. 실내에서 믿을 만한 기관단총.' }),
  vector: W({ name: 'KRISS Vector', cls: 'scout', type: 'smg', rpm: 1100, d0: 28, d1: 14, r0: 14, r1: 48, vel: 480, pen: 0.5, mag: 30, res: 180, rl: 1.95, rle: 2.5, kick: { p: 0.33, y: 0.36, z: 0.03, r: 0.8, c: 0.3 }, move: 1.05, adsT: 0.19, hip: 2.0, snd: { f: 150, b: 1900, d: 0.09, g: 0.78 }, rank: 6, price: 900, desc: '코앞에서는 적수가 없다. 탄창이 순식간에 빈다.' }),
  p90: W({ name: 'P90', cls: 'scout', type: 'smg', rpm: 900, d0: 29, d1: 16, r0: 22, r1: 70, vel: 700, pen: 0.8, mag: 50, res: 150, rl: 2.5, rle: 3.0, kick: { p: 0.36, y: 0.3, z: 0.03, r: 0.9, c: 0.28 }, move: 1.04, adsT: 0.2, hip: 1.8, snd: { f: 135, b: 1800, d: 0.1, g: 0.82 }, rank: 11, price: 1500, desc: '50발 탄창. 여러 명을 연달아 상대할 수 있다.' }),
  // ── 지원(LMG/샷건) ──
  m60: W({ name: 'M60', cls: 'support', type: 'lmg', rpm: 560, modes: ['auto'], d0: 40, d1: 29, r0: 45, r1: 130, vel: 850, pen: 1.9, mag: 100, res: 200, rl: 5.2, rle: 5.8, kick: { p: 0.72, y: 0.46, z: 0.06, r: 1.5, c: 0.3 }, move: 0.86, adsT: 0.42, hip: 3.6, snd: { f: 72, b: 900, d: 0.2, g: 1.15 }, desc: '100발 벨트로 길목 하나를 통째로 막는다.' }),
  rpk: W({ name: 'RPK-74', cls: 'support', type: 'lmg', rpm: 650, modes: ['auto', 'semi'], d0: 34, d1: 24, r0: 45, r1: 120, vel: 900, pen: 1.2, mag: 45, res: 180, rl: 2.7, rle: 3.4, kick: { p: 0.58, y: 0.34, z: 0.05, r: 1.3, c: 0.3 }, move: 0.93, adsT: 0.32, hip: 3.0, snd: { f: 90, b: 1100, d: 0.17, g: 1.02 }, rank: 7, price: 1000, desc: '들고 뛸 수 있는 경기관총. 연사 정확도가 좋다.' }),
  r870: W({ name: 'R870', cls: 'support', type: 'shotgun', rpm: 75, modes: ['pump'], d0: 24, d1: 6, r0: 9, r1: 34, vel: 420, pen: 0.35, mag: 7, res: 42, rl: 0.52, rle: 0.52, pellets: 8, bolt: 0.62, hip: 3.0, adsS: 2.1, head: 1.25, limb: 1, kick: { p: 2.6, y: 0.7, z: 0.12, r: 5, c: 0.2 }, move: 1.0, adsT: 0.22, snd: { f: 62, b: 780, d: 0.26, g: 1.2 }, shell: true, rank: 4, price: 700, desc: '펌프액션 산탄총. 모퉁이 뒤의 왕.' }),
  // ── 저격 ──
  mosin: W({ name: '모신나강 M91', cls: 'recon', type: 'sniper', rpm: 50, modes: ['bolt'], d0: 96, d1: 76, r0: 60, r1: 180, vel: 860, pen: 2.6, mag: 5, res: 50, rl: 0.62, rle: 0.62, bolt: 1.05, head: 3, limb: 0.92, hip: 5, adsS: 0.02, kick: { p: 2.9, y: 0.6, z: 0.13, r: 4.5, c: 0.12 }, move: 0.97, adsT: 0.3, snd: { f: 58, b: 700, d: 0.34, g: 1.3 }, shell: true, sight: 'pu', desc: '겨울 전쟁의 노병. 상체 한 발에 거의 끝난다.' }),
  intervention: W({ name: 'Intervention', cls: 'recon', type: 'sniper', rpm: 42, modes: ['bolt'], d0: 115, d1: 95, r0: 90, r1: 220, vel: 980, pen: 3.4, mag: 5, res: 30, rl: 2.9, rle: 3.4, bolt: 1.2, head: 3, limb: 0.9, hip: 6, adsS: 0.01, kick: { p: 3.4, y: 0.5, z: 0.15, r: 5, c: 0.1 }, move: 0.9, adsT: 0.42, snd: { f: 48, b: 620, d: 0.42, g: 1.4 }, sight: 'scope8', rank: 9, price: 1400, desc: '벽 너머까지 뚫는 장거리 저격총.' }),
  sks: W({ name: 'SKS', cls: 'recon', type: 'dmr', rpm: 330, modes: ['semi'], d0: 52, d1: 38, r0: 50, r1: 140, vel: 780, pen: 1.5, mag: 20, res: 100, rl: 2.4, rle: 3.0, head: 2, hip: 3.6, adsS: 0.04, kick: { p: 1.25, y: 0.4, z: 0.07, r: 2.4, c: 0.2 }, move: 0.97, adsT: 0.28, snd: { f: 82, b: 980, d: 0.2, g: 1.08 }, sight: 'acog', rank: 5, price: 850, desc: '반자동 지정사수 소총. 두 발이면 충분하다.' }),
  // ── 보조무기 ──
  m9: W({ name: 'M9', cls: 'secondary', type: 'pistol', rpm: 480, modes: ['semi'], d0: 32, d1: 19, r0: 18, r1: 55, vel: 400, pen: 0.4, mag: 15, res: 60, rl: 1.45, rle: 1.8, kick: { p: 0.9, y: 0.36, z: 0.045, r: 3.2, c: 0.16 }, move: 1.08, adsT: 0.15, hip: 1.7, snd: { f: 160, b: 1900, d: 0.09, g: 0.8 }, desc: '언제나 허리춤에 있는 믿음직한 권총.' }),
  g18: W({ name: 'G18', cls: 'secondary', type: 'pistol', rpm: 1050, modes: ['auto', 'semi'], d0: 24, d1: 12, r0: 12, r1: 40, vel: 380, pen: 0.35, mag: 19, res: 95, rl: 1.45, rle: 1.8, kick: { p: 0.72, y: 0.6, z: 0.04, r: 2.4, c: 0.3 }, move: 1.08, adsT: 0.15, hip: 2.1, snd: { f: 170, b: 2000, d: 0.08, g: 0.75 }, rank: 6, price: 800, desc: '연사 가능한 권총. 급할 때 쓰는 작은 SMG.' }),
  deagle: W({ name: 'Deagle .44', cls: 'secondary', type: 'pistol', rpm: 240, modes: ['semi'], d0: 56, d1: 36, r0: 20, r1: 60, vel: 460, pen: 1.1, mag: 8, res: 40, rl: 1.6, rle: 1.95, head: 2, kick: { p: 2.3, y: 0.6, z: 0.08, r: 6.5, c: 0.14 }, move: 1.05, adsT: 0.18, hip: 2.2, snd: { f: 88, b: 1050, d: 0.17, g: 1.05 }, rank: 10, price: 1300, desc: '두 발 컷. 대신 손목이 시큰하다.' }),
  rex: W({ name: 'MP-412 REX', cls: 'secondary', type: 'revolver', rpm: 210, modes: ['semi'], d0: 62, d1: 38, r0: 24, r1: 70, vel: 440, pen: 1.2, mag: 6, res: 36, rl: 2.3, rle: 2.3, head: 2, kick: { p: 2.5, y: 0.5, z: 0.08, r: 7, c: 0.12 }, move: 1.05, adsT: 0.17, hip: 1.9, snd: { f: 84, b: 1000, d: 0.18, g: 1.05 }, rank: 13, price: 1500, desc: '6연발 리볼버. 정확하고 묵직하다.' }),
};
for (const k in WEAPONS) WEAPONS[k].id = k;
export const MELEE = {
  knife: { id: 'knife', name: '전투 단검', dmg: 55, back: 200, t: 0.52, range: 2.1, move: 1.12, rank: 0, price: 0, desc: '등 뒤에서는 한 번에 끝난다.' },
  iceaxe: { id: 'iceaxe', name: '빙벽 피켈', dmg: 80, back: 200, t: 0.78, range: 2.4, move: 1.08, rank: 5, price: 500, desc: '느리지만 묵직하다. 얼음도 사람도 찍는다.' },
  candy: { id: 'candy', name: '사탕 지팡이', dmg: 50, back: 200, t: 0.42, range: 2.1, move: 1.16, rank: 2, price: 250, desc: '달콤하고 위험한 한정판. 제일 빠르다.' },
};
export const NADES = {
  frag: { id: 'frag', name: '세열수류탄', fuse: 3.0, r: 8.5, dmg: 150, count: 2, rank: 0, price: 0, desc: '핀을 뽑고 3초. 벽 너머는 안전하다.' },
  flash: { id: 'flash', name: '섬광탄', fuse: 1.6, r: 20, dmg: 0, count: 2, rank: 4, price: 300, desc: '정면으로 보면 몇 초간 눈이 먼다.' },
  smoke: { id: 'smoke', name: '연막탄', fuse: 1.5, r: 6.5, dmg: 0, count: 2, rank: 3, price: 300, desc: '눈보라처럼 시야를 가린다. 봇도 못 본다.' },
  snowball: { id: 'snowball', name: '눈덩이', fuse: 9, r: 1.2, dmg: 34, count: 8, rank: 1, price: 100, impact: true, desc: '맞으면 아프고, 화면이 눈으로 덮인다.' },
};
// 부착물: 능력치 배율. need = 해당 무기 처치 수로 해금(또는 크레딧)
export const ATTACH = {
  optic: {
    none: { name: '기본 조준기', d: '무기에 달려 나온 그대로' },
    reddot: { name: '레드닷', zoom: 1.35, need: 10, price: 150, d: '깔끔한 1배율' },
    holo: { name: '홀로그램', zoom: 1.45, need: 25, price: 200, d: '넓은 시야창' },
    acog: { name: 'ACOG 3.5×', zoom: 3.2, adsT: 1.12, need: 45, price: 300, d: '중거리용 확대 조준경' },
    scope8: { name: '저격 스코프 8×', zoom: 7, adsT: 1.25, need: 70, price: 400, d: '원거리 전용' },
  },
  barrel: {
    none: { name: '기본 총열', d: '변화 없음' },
    suppressor: { name: '소음기', dmg: 0.93, vel: 0.9, sil: true, need: 20, price: 250, d: '미니맵에 안 뜨고 소리가 작다' },
    comp: { name: '보정기', kickP: 0.8, kickY: 0.95, need: 15, price: 200, d: '수직 반동 −20%' },
    brake: { name: '머즐 브레이크', kickY: 0.68, kickP: 0.94, need: 30, price: 200, d: '좌우 반동 −32%' },
    longb: { name: '롱 배럴', range: 1.25, vel: 1.12, adsT: 1.08, need: 55, price: 300, d: '사거리 +25%, 조준이 조금 느림' },
  },
  under: {
    none: { name: '없음', d: '변화 없음' },
    vgrip: { name: '수직 손잡이', kickP: 0.86, need: 12, price: 150, d: '수직 반동 −14%' },
    angled: { name: '앵글 그립', adsT: 0.82, need: 28, price: 200, d: '조준 속도 +18%' },
    laser: { name: '레이저', hip: 0.62, need: 18, price: 200, d: '지향 사격 탄퍼짐 −38%' },
    bipod: { name: '양각대', kickP: 0.95, prone: 0.45, need: 35, price: 200, d: '앉거나 엎드리면 반동 −55%' },
  },
  ammo: {
    none: { name: '일반탄', d: '변화 없음' },
    ap: { name: '철갑탄', pen: 1.9, dmg: 0.96, need: 40, price: 250, d: '관통력 +90%' },
    hp: { name: '할로우 포인트', dmg: 1.1, pen: 0.45, range: 0.9, need: 40, price: 250, d: '피해 +10%, 관통 −55%' },
    ext: { name: '확장 탄창', mag: 1.4, rl: 1.12, move: 0.98, need: 60, price: 350, d: '탄창 +40%' },
  },
};
export const ATT_SLOTS = ['optic', 'barrel', 'under', 'ammo'];
export const SLOT_NAME = { optic: '조준경', barrel: '총구', under: '하부', ammo: '탄약' };
export function attAllowed(w, slot, id) {
  if (id === 'none') return true;
  if (slot === 'under') { if (w.type === 'pistol' || w.type === 'revolver') return id === 'laser'; if (id === 'bipod') return ['lmg', 'sniper', 'dmr'].includes(w.type); if (w.id === 'p90' || w.id === 'mosin') return id === 'laser'; }
  if (slot === 'optic') { if (id === 'scope8') return ['sniper', 'dmr'].includes(w.type); if (w.type === 'pistol' || w.type === 'revolver') return id === 'reddot'; if (w.type === 'shotgun') return id !== 'acog'; }
  if (slot === 'barrel') { if (w.type === 'revolver') return id === 'comp' || id === 'longb'; if (w.type === 'shotgun' && id === 'longb') return true; }
  if (slot === 'ammo') { if (id === 'ext' && (w.shell || w.type === 'revolver')) return false; if (id === 'hp' && w.pellets > 1) return false; }
  return true;
}
// 부착물을 적용한 최종 능력치
export function buildStats(id, att = {}) {
  const b = WEAPONS[id], s = { ...b, kick: { ...b.kick }, att: {}, sil: false, proneK: 1 };
  s.optic = b.sight || 'iron';
  for (const slot of ATT_SLOTS) {
    const a = att[slot] || 'none'; const o = ATTACH[slot][a]; if (!o || a === 'none' || !attAllowed(b, slot, a)) { s.att[slot] = 'none'; continue; }
    s.att[slot] = a; if (slot === 'optic') { s.optic = a; }
    if (o.zoom) s.zoom = o.zoom; if (o.adsT) s.adsT *= o.adsT; if (o.dmg) { s.d0 *= o.dmg; s.d1 *= o.dmg; } if (o.vel) s.vel *= o.vel; if (o.sil) s.sil = true;
    if (o.kickP) { s.kick.p *= o.kickP; s.kick.r *= o.kickP; } if (o.kickY) s.kick.y *= o.kickY; if (o.range) { s.r0 *= o.range; s.r1 *= o.range; } if (o.hip) s.hip *= o.hip; if (o.pen) s.pen *= o.pen;
    if (o.mag) s.mag = Math.round(b.mag * o.mag); if (o.rl) { s.rl *= o.rl; s.rle *= o.rl; } if (o.move) s.move *= o.move; if (o.prone) s.proneK = o.prone;
  }
  if (s.att.optic === 'none') { if (b.sight === 'pu') s.zoom = 3.6; else if (b.sight === 'scope8') s.zoom = 7; else if (b.sight === 'acog') s.zoom = 3.2; }
  return s;
}
export const CLASSES = {
  assault: { name: '돌격', prim: ['ak12', 'm4a1', 'g36', 'scarh'] }, scout: { name: '정찰', prim: ['mp5', 'vector', 'p90'] },
  support: { name: '지원', prim: ['m60', 'rpk', 'r870'] }, recon: { name: '저격', prim: ['mosin', 'sks', 'intervention'] },
};
export const SECONDARY = ['m9', 'g18', 'deagle', 'rex'];
export const CAMOS = {
  none: { name: '기본', need: 0 }, winter: { name: '설상 위장', need: 15 }, birch: { name: '자작나무', need: 40 }, aurora: { name: '오로라', need: 90 }, ember: { name: '잿불', need: 150 }, gold: { name: '황금', need: 250 },
};
