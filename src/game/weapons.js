// 무기 데이터. d0→d1: 근거리→원거리 피해, r0/r1: 감소 시작/끝 거리(m)
// kick: p 상승(도) y 좌우(도) z 뒤로 밀림(m) r 총구 들림(도) c 누적 상승 비율
const W = (o) => ({ head: 1.5, limb: 0.9, pellets: 1, bolt: 0, zoom: 1.25, modes: ['auto', 'semi'], hip: 2.6, adsS: 0.12, move: 1, adsT: 0.24, rank: 0, price: 0, ...o });
export const WEAPONS = {
  // ── 돌격 ──
  ak12: W({ name: 'AK-12', cls: 'assault', type: 'ar', rpm: 700, modes: ['auto', 'burst', 'semi'], d0: 34, d1: 21, r0: 35, r1: 95, vel: 850, pen: 1.0, mag: 30, res: 120, rl: 2.1, rle: 2.75, kick: { p: 0.62, y: 0.3, z: 0.05, r: 1.6, c: 0.34 }, snd: { f: 95, b: 1150, d: 0.16, g: 1 }, desc: '균형 잡힌 기본 소총. 어떤 거리에서도 제 몫을 한다.' }),
  m4a1: W({ name: 'M4A1', cls: 'assault', type: 'ar', rpm: 780, d0: 31, d1: 20, r0: 38, r1: 105, vel: 880, pen: 0.9, mag: 30, res: 120, rl: 2.0, rle: 2.55, kick: { p: 0.5, y: 0.34, z: 0.045, r: 1.3, c: 0.3 }, snd: { f: 110, b: 1500, d: 0.14, g: 0.95 }, rank: 3, price: 600, desc: '빠른 연사와 얌전한 반동. 중거리 교전에 강하다.' }),
  g36: W({ name: 'G36C', cls: 'assault', type: 'ar', rpm: 750, modes: ['auto', 'burst', 'semi'], d0: 32, d1: 20, r0: 32, r1: 90, vel: 820, pen: 0.9, mag: 30, res: 120, rl: 2.25, rle: 2.9, kick: { p: 0.52, y: 0.24, z: 0.045, r: 1.2, c: 0.3 }, snd: { f: 105, b: 1350, d: 0.14, g: 0.95 }, rank: 8, price: 1100, desc: '좌우 흔들림이 거의 없는 짧은 카빈.' }),
  scarh: W({ name: 'SCAR-H', cls: 'assault', type: 'ar', rpm: 600, d0: 45, d1: 30, r0: 40, r1: 115, vel: 800, pen: 1.6, mag: 20, res: 100, rl: 2.3, rle: 2.95, kick: { p: 0.98, y: 0.4, z: 0.07, r: 2.2, c: 0.36 }, move: 0.96, snd: { f: 78, b: 950, d: 0.2, g: 1.1 }, rank: 14, price: 1900, desc: '세 발이면 끝나는 대구경 소총. 탄창이 작다.' }),
  k2: W({ name: 'K2', cls: 'assault', type: 'ar', rpm: 750, modes: ['auto', 'burst', 'semi'], d0: 33, d1: 21, r0: 40, r1: 110, vel: 920, pen: 1.0, mag: 30, res: 150, rl: 2.05, rle: 2.65, kick: { p: 0.56, y: 0.27, z: 0.046, r: 1.4, c: 0.31 }, snd: { f: 102, b: 1300, d: 0.15, g: 0.98 }, rank: 5, price: 800, desc: '국산 제식 소총. 탄속이 빠르고 탄약이 넉넉하다.' }),
  aug: W({ name: 'AUG A3', cls: 'assault', type: 'ar', rpm: 680, d0: 33, d1: 23, r0: 48, r1: 125, vel: 940, pen: 1.0, mag: 30, res: 120, rl: 2.45, rle: 3.05, hip: 2.2, adsS: 0.08, kick: { p: 0.46, y: 0.22, z: 0.04, r: 1.1, c: 0.28 }, adsT: 0.27, only: { under: ['laser'] }, snd: { f: 100, b: 1420, d: 0.15, g: 0.96 }, rank: 11, price: 1500, desc: '총열이 긴 불펍 소총. 멀리서도 흔들리지 않는다.' }),
  famas: W({ name: 'FAMAS F1', cls: 'assault', type: 'ar', rpm: 960, modes: ['burst', 'auto', 'semi'], d0: 30, d1: 19, r0: 32, r1: 90, vel: 900, pen: 0.9, mag: 25, res: 125, rl: 2.35, rle: 2.95, kick: { p: 0.55, y: 0.42, z: 0.042, r: 1.3, c: 0.33 }, only: { under: ['laser', 'bipod'] }, snd: { f: 118, b: 1650, d: 0.12, g: 0.96 }, rank: 17, price: 2200, desc: '순식간에 세 발. 첫 점사가 맞으면 거의 이긴다.' }),
  hk416: W({ name: 'HK416', cls: 'assault', type: 'ar', rpm: 820, modes: ['auto', 'semi'], d0: 32, d1: 21, r0: 40, r1: 108, vel: 890, pen: 1.0, mag: 30, res: 150, rl: 1.95, rle: 2.5, kick: { p: 0.54, y: 0.28, z: 0.045, r: 1.3, c: 0.3 }, snd: { f: 106, b: 1420, d: 0.145, g: 0.97 }, rank: 20, price: 2800, desc: '빠르고 정확하고 손에 붙는다. 특수부대가 고르는 이유가 있다.' }),
  fal: W({ name: 'FN FAL', cls: 'assault', type: 'ar', rpm: 620, modes: ['semi', 'auto'], d0: 50, d1: 35, r0: 48, r1: 135, vel: 840, pen: 1.8, mag: 20, res: 100, rl: 2.4, rle: 3.05, kick: { p: 1.2, y: 0.46, z: 0.075, r: 2.5, c: 0.34 }, hip: 3.1, adsT: 0.28, move: 0.94, snd: { f: 74, b: 900, d: 0.21, g: 1.12 }, rank: 12, price: 1700, desc: '두 발이면 충분한 긴 소총. 연사로 바꾸면 하늘을 쏜다.' }),
  groza: W({ name: 'OTs-14 그로자', cls: 'assault', type: 'ar', rpm: 720, d0: 38, d1: 20, r0: 24, r1: 74, vel: 560, pen: 1.1, mag: 30, res: 120, rl: 2.5, rle: 3.1, kick: { p: 0.66, y: 0.36, z: 0.05, r: 1.6, c: 0.32 }, hip: 2.0, adsT: 0.21, move: 1.02, only: { under: ['laser'] }, snd: { f: 92, b: 1050, d: 0.15, g: 0.94 }, rank: 18, price: 2400, desc: '천둥이라는 이름의 짧은 불펍. 참호 안에서 가장 무섭다.' }),
  // ── 정찰(SMG) ──
  ump45: W({ name: 'UMP45', cls: 'scout', type: 'smg', rpm: 600, modes: ['auto', 'burst', 'semi'], d0: 40, d1: 21, r0: 18, r1: 62, vel: 380, pen: 0.6, mag: 25, res: 125, rl: 2.05, rle: 2.7, kick: { p: 0.5, y: 0.22, z: 0.042, r: 1.3, c: 0.26 }, move: 1.05, adsT: 0.2, hip: 2.0, snd: { f: 118, b: 1300, d: 0.12, g: 0.88 }, rank: 3, price: 500, desc: '느리게 쏘지만 한 발이 묵직한 .45구경.' }),
  mp7: W({ name: 'MP7A1', cls: 'scout', type: 'smg', rpm: 950, d0: 27, d1: 15, r0: 20, r1: 66, vel: 720, pen: 1.1, mag: 40, res: 160, rl: 1.75, rle: 2.3, kick: { p: 0.34, y: 0.26, z: 0.028, r: 0.8, c: 0.26 }, move: 1.09, adsT: 0.17, hip: 1.8, only: { under: ['laser'] }, snd: { f: 150, b: 2050, d: 0.09, g: 0.78 }, rank: 9, price: 1200, desc: '권총만 한 크기로 얇은 벽을 뚫는다. 제일 빠르게 움직인다.' }),
  bizon: W({ name: 'PP-19 Bizon', cls: 'scout', type: 'smg', rpm: 680, d0: 30, d1: 16, r0: 20, r1: 64, vel: 460, pen: 0.55, mag: 64, res: 192, rl: 2.9, rle: 3.5, kick: { p: 0.36, y: 0.22, z: 0.034, r: 0.95, c: 0.25 }, move: 1.02, adsT: 0.22, hip: 2.0, only: { under: ['laser'] }, snd: { f: 132, b: 1550, d: 0.11, g: 0.84 }, rank: 15, price: 2000, desc: '64발 원통 탄창. 분대 하나를 재장전 없이 상대한다.' }),
  mp5: W({ name: 'MP5', cls: 'scout', type: 'smg', rpm: 800, modes: ['auto', 'burst', 'semi'], d0: 32, d1: 17, r0: 18, r1: 60, vel: 520, pen: 0.55, mag: 30, res: 150, rl: 1.9, rle: 2.6, kick: { p: 0.4, y: 0.24, z: 0.035, r: 1.0, c: 0.26 }, move: 1.06, adsT: 0.19, hip: 1.9, snd: { f: 140, b: 1700, d: 0.1, g: 0.8 }, desc: '가볍고 정숙하다. 실내에서 믿을 만한 기관단총.' }),
  vector: W({ name: 'KRISS Vector', cls: 'scout', type: 'smg', rpm: 1100, d0: 28, d1: 14, r0: 14, r1: 48, vel: 480, pen: 0.5, mag: 30, res: 180, rl: 1.95, rle: 2.5, kick: { p: 0.33, y: 0.36, z: 0.03, r: 0.8, c: 0.3 }, move: 1.05, adsT: 0.19, hip: 2.0, snd: { f: 150, b: 1900, d: 0.09, g: 0.78 }, rank: 6, price: 900, desc: '코앞에서는 적수가 없다. 탄창이 순식간에 빈다.' }),
  p90: W({ name: 'P90', cls: 'scout', type: 'smg', rpm: 900, d0: 29, d1: 16, r0: 22, r1: 70, vel: 700, pen: 0.8, mag: 50, res: 150, rl: 2.5, rle: 3.0, kick: { p: 0.36, y: 0.3, z: 0.03, r: 0.9, c: 0.28 }, move: 1.04, adsT: 0.2, hip: 1.8, only: { under: ['laser'] }, snd: { f: 135, b: 1800, d: 0.1, g: 0.82 }, rank: 11, price: 1500, desc: '50발 탄창. 여러 명을 연달아 상대할 수 있다.' }),
  ppsh: W({ name: 'PPSh-41', cls: 'scout', type: 'smg', rpm: 1000, modes: ['auto', 'semi'], d0: 27, d1: 14, r0: 17, r1: 58, vel: 500, pen: 0.6, mag: 71, res: 213, rl: 3.1, rle: 3.7, kick: { p: 0.38, y: 0.34, z: 0.034, r: 1.0, c: 0.28 }, move: 1.0, adsT: 0.23, hip: 2.2, only: { under: ['laser'] }, snd: { f: 138, b: 1620, d: 0.1, g: 0.86 }, rank: 13, price: 1800, desc: '71발 원통 탄창을 눈 깜짝할 새 비우는 참호의 빗자루.' }),
  mp40: W({ name: 'MP40', cls: 'scout', type: 'smg', rpm: 540, modes: ['auto'], d0: 38, d1: 20, r0: 20, r1: 66, vel: 400, pen: 0.55, mag: 32, res: 160, rl: 2.0, rle: 2.6, kick: { p: 0.34, y: 0.18, z: 0.036, r: 0.9, c: 0.22 }, move: 1.05, adsT: 0.19, hip: 1.9, only: { under: ['laser'] }, snd: { f: 126, b: 1380, d: 0.12, g: 0.84 }, rank: 7, price: 950, desc: '느긋한 연사와 순한 반동. 쏘는 대로 가서 꽂힌다.' }),
  uzi: W({ name: 'UZI', cls: 'scout', type: 'smg', rpm: 850, modes: ['auto', 'semi'], d0: 31, d1: 16, r0: 16, r1: 54, vel: 410, pen: 0.5, mag: 32, res: 192, rl: 1.7, rle: 2.2, kick: { p: 0.42, y: 0.32, z: 0.033, r: 1.0, c: 0.27 }, move: 1.08, adsT: 0.17, hip: 1.7, only: { under: ['laser'] }, snd: { f: 144, b: 1750, d: 0.1, g: 0.82 }, rank: 4, price: 550, desc: '짧고 튼튼하다. 허리춤에서 쏴도 잘 맞는다.' }),
  // ── 지원(LMG/샷건) ──
  m60: W({ name: 'M60', cls: 'support', type: 'lmg', rpm: 560, modes: ['auto'], d0: 40, d1: 29, r0: 45, r1: 130, vel: 850, pen: 1.9, mag: 100, res: 200, rl: 5.2, rle: 5.8, kick: { p: 0.72, y: 0.46, z: 0.06, r: 1.5, c: 0.3 }, move: 0.86, adsT: 0.42, hip: 3.6, snd: { f: 72, b: 900, d: 0.2, g: 1.15 }, desc: '100발 벨트로 길목 하나를 통째로 막는다.' }),
  rpk: W({ name: 'RPK-74', cls: 'support', type: 'lmg', rpm: 650, modes: ['auto', 'semi'], d0: 34, d1: 24, r0: 45, r1: 120, vel: 900, pen: 1.2, mag: 45, res: 180, rl: 2.7, rle: 3.4, kick: { p: 0.58, y: 0.34, z: 0.05, r: 1.3, c: 0.3 }, move: 0.93, adsT: 0.32, hip: 3.0, snd: { f: 90, b: 1100, d: 0.17, g: 1.02 }, rank: 7, price: 1000, desc: '들고 뛸 수 있는 경기관총. 연사 정확도가 좋다.' }),
  r870: W({ name: 'R870', cls: 'support', type: 'shotgun', rpm: 75, modes: ['pump'], d0: 24, d1: 6, r0: 9, r1: 34, vel: 420, pen: 0.35, mag: 7, res: 42, rl: 0.52, rle: 0.52, pellets: 8, bolt: 0.62, hip: 3.0, adsS: 2.1, head: 1.25, limb: 1, kick: { p: 2.6, y: 0.7, z: 0.12, r: 5, c: 0.2 }, move: 1.0, adsT: 0.22, snd: { f: 62, b: 780, d: 0.26, g: 1.2 }, shell: true, rank: 4, price: 700, desc: '펌프액션 산탄총. 모퉁이 뒤의 왕.' }),
  pkm: W({ name: 'PKM', cls: 'support', type: 'lmg', rpm: 680, modes: ['auto'], d0: 39, d1: 28, r0: 45, r1: 130, vel: 860, pen: 2.0, mag: 100, res: 200, rl: 5.0, rle: 5.6, kick: { p: 0.8, y: 0.5, z: 0.062, r: 1.6, c: 0.32 }, move: 0.88, adsT: 0.4, hip: 3.7, snd: { f: 74, b: 980, d: 0.19, g: 1.14 }, rank: 12, price: 1700, desc: 'M60보다 빠르게 쏟아붓는 벨트 급탄 기관총.' }),
  dp28: W({ name: 'DP-28', cls: 'support', type: 'lmg', rpm: 540, modes: ['auto'], d0: 44, d1: 32, r0: 45, r1: 125, vel: 840, pen: 1.8, mag: 47, res: 188, rl: 3.2, rle: 3.8, kick: { p: 0.62, y: 0.34, z: 0.055, r: 1.4, c: 0.27 }, move: 0.92, adsT: 0.35, hip: 3.2, snd: { f: 70, b: 860, d: 0.2, g: 1.12 }, rank: 16, price: 2100, desc: '접시 탄창을 얹은 옛 기관총. 느리고 정직하고 아프다.' }),
  saiga: W({ name: 'Saiga-12', cls: 'support', type: 'shotgun', rpm: 230, modes: ['semi'], d0: 17, d1: 5, r0: 8, r1: 30, vel: 410, pen: 0.35, mag: 8, res: 48, rl: 2.5, rle: 3.1, pellets: 8, hip: 3.4, adsS: 2.4, head: 1.25, limb: 1, kick: { p: 2.1, y: 0.8, z: 0.1, r: 4, c: 0.24 }, move: 0.99, adsT: 0.24, snd: { f: 66, b: 860, d: 0.23, g: 1.16 }, rank: 9, price: 1300, desc: '탄창을 끼우는 반자동 산탄총. 문을 열고 들어가기 전에 챙기자.' }),
  mg42: W({ name: 'MG42', cls: 'support', type: 'lmg', rpm: 1200, modes: ['auto'], d0: 31, d1: 22, r0: 42, r1: 120, vel: 820, pen: 1.7, mag: 75, res: 225, rl: 4.7, rle: 5.3, kick: { p: 0.6, y: 0.55, z: 0.055, r: 1.4, c: 0.34 }, move: 0.86, adsT: 0.44, hip: 4.2, snd: { f: 78, b: 1080, d: 0.15, g: 1.12 }, rank: 21, price: 3000, desc: '총성이 이어져 천 찢는 소리가 난다. 엎드려서 쏴야 잡힌다.' }),
  m249: W({ name: 'M249 SAW', cls: 'support', type: 'lmg', rpm: 820, modes: ['auto'], d0: 33, d1: 23, r0: 45, r1: 125, vel: 900, pen: 1.3, mag: 100, res: 200, rl: 4.6, rle: 5.2, kick: { p: 0.56, y: 0.4, z: 0.05, r: 1.3, c: 0.29 }, move: 0.9, adsT: 0.36, hip: 3.4, snd: { f: 88, b: 1180, d: 0.16, g: 1.06 }, rank: 10, price: 1500, desc: '기관총 가운데 가장 다루기 쉽다. 분대를 앞으로 보내는 총.' }),
  aa12: W({ name: 'AA-12', cls: 'support', type: 'shotgun', rpm: 300, modes: ['auto', 'semi'], d0: 13, d1: 4, r0: 8, r1: 28, vel: 400, pen: 0.35, mag: 20, res: 80, rl: 3.4, rle: 4.0, pellets: 8, hip: 3.8, adsS: 2.7, head: 1.2, limb: 1, kick: { p: 1.3, y: 0.7, z: 0.08, r: 2.8, c: 0.24 }, move: 0.93, adsT: 0.28, snd: { f: 68, b: 880, d: 0.2, g: 1.14 }, rank: 19, price: 2600, desc: '산탄을 연사한다. 좁은 곳에서는 문보다 확실한 벽.' }),
  // ── 저격 ──
  svd: W({ name: 'SVD 드라구노프', cls: 'recon', type: 'dmr', rpm: 260, modes: ['semi'], d0: 66, d1: 50, r0: 60, r1: 170, vel: 880, pen: 2.0, mag: 10, res: 70, rl: 2.5, rle: 3.1, head: 2.2, hip: 4.2, adsS: 0.03, kick: { p: 1.7, y: 0.45, z: 0.09, r: 3, c: 0.17 }, move: 0.95, adsT: 0.31, snd: { f: 72, b: 860, d: 0.25, g: 1.16 }, sight: 'pu', rank: 8, price: 1200, desc: '반자동으로 쏘는 저격총. 빗나가도 바로 다음 발이 있다.' }),
  awm: W({ name: 'AWM', cls: 'recon', type: 'sniper', rpm: 48, modes: ['bolt'], d0: 125, d1: 104, r0: 100, r1: 240, vel: 1020, pen: 3.0, mag: 5, res: 30, rl: 2.7, rle: 3.2, bolt: 1.05, head: 3, limb: 0.96, hip: 6, adsS: 0.01, kick: { p: 3.1, y: 0.45, z: 0.14, r: 4.6, c: 0.1 }, move: 0.92, adsT: 0.39, snd: { f: 44, b: 560, d: 0.46, g: 1.42 }, sight: 'scope8', rank: 15, price: 2400, desc: '팔다리에 맞아도 끝난다. 눈밭 저격의 종착점.' }),
  mosin: W({ name: '모신나강 M91', cls: 'recon', type: 'sniper', rpm: 50, modes: ['bolt'], d0: 96, d1: 76, r0: 60, r1: 180, vel: 860, pen: 2.6, mag: 5, res: 50, rl: 0.62, rle: 0.62, bolt: 1.05, head: 3, limb: 0.92, hip: 5, adsS: 0.02, kick: { p: 2.9, y: 0.6, z: 0.13, r: 4.5, c: 0.12 }, move: 0.97, adsT: 0.3, only: { under: ['laser'] }, snd: { f: 58, b: 700, d: 0.34, g: 1.3 }, shell: true, sight: 'pu', desc: '겨울 전쟁의 노병. 상체 한 발에 거의 끝난다.' }),
  intervention: W({ name: 'Intervention', cls: 'recon', type: 'sniper', rpm: 42, modes: ['bolt'], d0: 115, d1: 95, r0: 90, r1: 220, vel: 980, pen: 3.4, mag: 5, res: 30, rl: 2.9, rle: 3.4, bolt: 1.2, head: 3, limb: 0.9, hip: 6, adsS: 0.01, kick: { p: 3.4, y: 0.5, z: 0.15, r: 5, c: 0.1 }, move: 0.9, adsT: 0.42, snd: { f: 48, b: 620, d: 0.42, g: 1.4 }, sight: 'scope8', rank: 9, price: 1400, desc: '벽 너머까지 뚫는 장거리 저격총.' }),
  sks: W({ name: 'SKS', cls: 'recon', type: 'dmr', rpm: 330, modes: ['semi'], d0: 52, d1: 38, r0: 50, r1: 140, vel: 780, pen: 1.5, mag: 20, res: 100, rl: 2.4, rle: 3.0, head: 2, hip: 3.6, adsS: 0.04, kick: { p: 1.25, y: 0.4, z: 0.07, r: 2.4, c: 0.2 }, move: 0.97, adsT: 0.28, snd: { f: 82, b: 980, d: 0.2, g: 1.08 }, sight: 'acog', rank: 5, price: 850, desc: '반자동 지정사수 소총. 두 발이면 충분하다.' }),
  kar98k: W({ name: 'Kar98k', cls: 'recon', type: 'sniper', rpm: 52, modes: ['bolt'], d0: 98, d1: 78, r0: 60, r1: 175, vel: 840, pen: 2.5, mag: 5, res: 50, rl: 0.58, rle: 0.58, bolt: 0.95, head: 3, limb: 0.92, zoom: 1.6, hip: 4.4, adsS: 0.03, kick: { p: 2.8, y: 0.55, z: 0.13, r: 4.4, c: 0.12 }, move: 1.0, adsT: 0.24, only: { under: ['laser'] }, snd: { f: 60, b: 740, d: 0.33, g: 1.28 }, shell: true, rank: 3, price: 500, desc: '맨눈으로 겨누는 볼트액션. 저격총치고는 발이 빠르다.' }),
  garand: W({ name: 'M1 개런드', cls: 'recon', type: 'dmr', rpm: 300, modes: ['semi'], d0: 60, d1: 46, r0: 50, r1: 150, vel: 850, pen: 1.9, mag: 8, res: 80, rl: 1.9, rle: 2.1, head: 2, zoom: 1.6, hip: 3.6, adsS: 0.04, kick: { p: 1.5, y: 0.42, z: 0.085, r: 2.8, c: 0.18 }, move: 0.98, adsT: 0.26, snd: { f: 76, b: 920, d: 0.22, g: 1.12 }, rank: 6, price: 900, desc: '여덟 발을 다 쏘면 클립이 튀며 팅 소리가 난다.' }),
  vss: W({ name: 'VSS 빈토레즈', cls: 'recon', type: 'dmr', rpm: 600, modes: ['semi', 'auto'], d0: 44, d1: 30, r0: 34, r1: 105, vel: 360, pen: 1.4, mag: 20, res: 100, rl: 2.2, rle: 2.8, head: 2, hip: 3.0, adsS: 0.04, kick: { p: 0.82, y: 0.34, z: 0.05, r: 1.7, c: 0.24 }, move: 1.0, adsT: 0.26, sil: true, only: { under: ['laser'], barrel: [] }, snd: { f: 86, b: 1000, d: 0.13, g: 0.9 }, sight: 'pu', rank: 13, price: 1900, desc: '총열이 통째로 소음기다. 지도에 뜨지 않고 사냥한다.' }),
  barrett: W({ name: 'M82 바렛', cls: 'recon', type: 'sniper', rpm: 95, modes: ['semi'], d0: 140, d1: 118, r0: 110, r1: 250, vel: 960, pen: 4.2, mag: 5, res: 25, rl: 3.6, rle: 4.2, head: 3, limb: 0.9, hip: 7, adsS: 0.01, kick: { p: 4.4, y: 0.8, z: 0.17, r: 5.6, c: 0.14 }, move: 0.82, adsT: 0.5, anti: true, snd: { f: 40, b: 500, d: 0.5, g: 1.5 }, sight: 'scope8', rank: 24, price: 3600, desc: '사람이 아니라 장갑을 쏘는 총. 육상함과 슈퍼 슈트에도 박힌다.' }),
  // ── 보조무기 ──
  tt33: W({ name: 'TT-33', cls: 'secondary', type: 'pistol', rpm: 430, modes: ['semi'], d0: 38, d1: 22, r0: 20, r1: 58, vel: 480, pen: 0.8, mag: 8, res: 56, rl: 1.4, rle: 1.75, kick: { p: 1.15, y: 0.4, z: 0.05, r: 3.8, c: 0.15 }, move: 1.09, adsT: 0.14, hip: 1.7, snd: { f: 140, b: 1650, d: 0.11, g: 0.86 }, rank: 2, price: 300, desc: '얇고 가벼운 옛 권총. 탄이 빨라 얇은 벽을 뚫는다.' }),
  fiveseven: W({ name: 'Five-seveN', cls: 'secondary', type: 'pistol', rpm: 520, modes: ['semi'], d0: 29, d1: 19, r0: 24, r1: 70, vel: 640, pen: 1.0, mag: 20, res: 80, rl: 1.5, rle: 1.85, kick: { p: 0.7, y: 0.28, z: 0.036, r: 2.6, c: 0.15 }, move: 1.09, adsT: 0.14, hip: 1.6, snd: { f: 175, b: 2150, d: 0.085, g: 0.78 }, rank: 4, price: 500, desc: '반동이 얌전한 20발 권총. 멀리서도 잘 맞는다.' }),
  sawnoff: W({ name: '소드오프 쌍열', cls: 'secondary', type: 'shotgun', rpm: 330, modes: ['semi'], d0: 22, d1: 4, r0: 6, r1: 22, vel: 380, pen: 0.3, mag: 2, res: 28, rl: 1.9, rle: 1.9, pellets: 9, hip: 3.8, adsS: 3.2, head: 1.2, limb: 1, kick: { p: 3.6, y: 1.0, z: 0.13, r: 7, c: 0.14 }, move: 1.05, adsT: 0.17, only: { under: ['laser'], optic: ['reddot'], barrel: [] }, snd: { f: 56, b: 720, d: 0.28, g: 1.24 }, rank: 8, price: 1000, desc: '두 발뿐이지만 코앞에서는 두 명이 사라진다.' }),
  m9: W({ name: 'M9', cls: 'secondary', type: 'pistol', rpm: 480, modes: ['semi'], d0: 32, d1: 19, r0: 18, r1: 55, vel: 400, pen: 0.4, mag: 15, res: 60, rl: 1.45, rle: 1.8, kick: { p: 0.9, y: 0.36, z: 0.045, r: 3.2, c: 0.16 }, move: 1.08, adsT: 0.15, hip: 1.7, snd: { f: 160, b: 1900, d: 0.09, g: 0.8 }, desc: '언제나 허리춤에 있는 믿음직한 권총.' }),
  g18: W({ name: 'G18', cls: 'secondary', type: 'pistol', rpm: 1050, modes: ['auto', 'semi'], d0: 24, d1: 12, r0: 12, r1: 40, vel: 380, pen: 0.35, mag: 19, res: 95, rl: 1.45, rle: 1.8, kick: { p: 0.72, y: 0.6, z: 0.04, r: 2.4, c: 0.3 }, move: 1.08, adsT: 0.15, hip: 2.1, snd: { f: 170, b: 2000, d: 0.08, g: 0.75 }, rank: 6, price: 800, desc: '연사 가능한 권총. 급할 때 쓰는 작은 SMG.' }),
  deagle: W({ name: 'Deagle .44', cls: 'secondary', type: 'pistol', rpm: 240, modes: ['semi'], d0: 56, d1: 36, r0: 20, r1: 60, vel: 460, pen: 1.1, mag: 8, res: 40, rl: 1.6, rle: 1.95, head: 2, kick: { p: 2.3, y: 0.6, z: 0.08, r: 6.5, c: 0.14 }, move: 1.05, adsT: 0.18, hip: 2.2, snd: { f: 88, b: 1050, d: 0.17, g: 1.05 }, rank: 10, price: 1300, desc: '두 발 컷. 대신 손목이 시큰하다.' }),
  rex: W({ name: 'MP-412 REX', cls: 'secondary', type: 'revolver', rpm: 210, modes: ['semi'], d0: 62, d1: 38, r0: 24, r1: 70, vel: 440, pen: 1.2, mag: 6, res: 36, rl: 2.3, rle: 2.3, head: 2, kick: { p: 2.5, y: 0.5, z: 0.08, r: 7, c: 0.12 }, move: 1.05, adsT: 0.17, hip: 1.9, snd: { f: 84, b: 1000, d: 0.18, g: 1.05 }, rank: 13, price: 1500, desc: '6연발 리볼버. 정확하고 묵직하다.' }),
  c96: W({ name: '마우저 C96', cls: 'secondary', type: 'pistol', rpm: 460, modes: ['semi'], d0: 36, d1: 24, r0: 26, r1: 74, vel: 520, pen: 0.8, mag: 10, res: 60, rl: 1.7, rle: 2.05, kick: { p: 1.0, y: 0.34, z: 0.046, r: 3.4, c: 0.15 }, move: 1.08, adsT: 0.16, hip: 1.8, snd: { f: 146, b: 1700, d: 0.11, g: 0.86 }, rank: 5, price: 600, desc: '빗자루 손잡이의 옛 권총. 멀리서도 힘이 남는다.' }),
  flare: W({ name: '신호 권총', cls: 'secondary', type: 'launcher', rpm: 60, modes: ['semi'], d0: 60, d1: 60, r0: 60, r1: 120, vel: 58, grav: 0.55, pen: 0, mag: 1, res: 6, rl: 1.8, rle: 1.8, head: 1.2, kick: { p: 1.8, y: 0.4, z: 0.07, r: 5, c: 0.12 }, move: 1.08, adsT: 0.16, hip: 1.4, flare: true, only: { optic: [], barrel: [], under: [], ammo: [] }, snd: { f: 96, b: 620, d: 0.2, g: 0.9 }, rank: 3, price: 400, desc: '하늘로 쏘면 조명탄이 떠서 아래의 적을 드러낸다. 밤의 전장에서는 이것이 무기다.' }),
  m79: W({ name: 'M79 유탄발사기', cls: 'secondary', type: 'launcher', rpm: 60, modes: ['semi'], d0: 40, d1: 40, r0: 60, r1: 120, vel: 74, grav: 1, pen: 0, mag: 1, res: 8, rl: 2.1, rle: 2.1, zoom: 1.35, kick: { p: 3.2, y: 0.6, z: 0.13, r: 6, c: 0.1 }, move: 1.0, adsT: 0.24, hip: 1.8, boom: { r: 5.2, dmg: 125, wep: 'm79', k: 1.7 }, only: { optic: [], barrel: [], under: [], ammo: [] }, snd: { f: 70, b: 420, d: 0.16, g: 0.95 }, rank: 9, price: 1600, desc: '퐁 소리와 함께 40mm 유탄이 포물선을 그린다. 참호 너머가 과녁이다.' }),
  rpg: W({ name: 'RPG-7', cls: 'secondary', type: 'launcher', rpm: 40, modes: ['semi'], d0: 80, d1: 80, r0: 60, r1: 120, vel: 68, grav: 0.3, pen: 0, mag: 1, res: 3, rl: 3.2, rle: 3.2, zoom: 1.5, kick: { p: 2.4, y: 0.7, z: 0.1, r: 4, c: 0.1 }, move: 0.92, adsT: 0.34, hip: 2.6, boom: { r: 4.8, dmg: 185, wep: 'rpg', k: 2.2, at: 1.6 }, only: { optic: [], barrel: [], under: [], ammo: [] }, snd: { f: 52, b: 520, d: 0.5, g: 1.25 }, rank: 16, price: 2800, desc: '육상함, 장갑열차, 슈퍼 슈트를 잡는 정답. 작전 중에는 상자에서도 얻는다.' }),
  // ── 슈퍼 슈트 전용(고를 수 없다) ──
  m134: W({ name: '미니건', cls: 'suit', type: 'lmg', rpm: 1800, modes: ['auto'], d0: 15, d1: 10, r0: 30, r1: 90, vel: 800, pen: 1.2, mag: 400, res: 800, rl: 5, rle: 5, kick: { p: 0.22, y: 0.24, z: 0.03, r: 0.5, c: 0.2 }, move: 1, adsT: 0.3, hip: 2.6, adsS: 0.9, zoom: 1.15, spin: 0.55, suit: true, only: { optic: [], barrel: [], under: [], ammo: [] }, snd: { f: 92, b: 1150, d: 0.09, g: 1.0 }, desc: '슈퍼 슈트가 드는 여섯 총열 기관총.' }),
  // 화염 돌격대 전용. 느린 불덩이가 짧은 거리를 날아가 붙는다
  flamer: W({ name: '화염방사기', cls: 'suit', type: 'smg', rpm: 720, modes: ['auto'], d0: 27, d1: 13, r0: 6, r1: 16, vel: 28, pen: 0, grav: 0.3, life: 0.6, reach: 15.5, fire: true, head: 1, limb: 1, mag: 130, res: 390, rl: 3.6, rle: 3.9, kick: { p: 0.05, y: 0.06, z: 0.006, r: 0.2, c: 0.2 }, move: 1, adsT: 0.26, hip: 3.4, adsS: 2.4, zoom: 1.08, suit: true, only: { optic: [], barrel: [], under: [], ammo: [] }, snd: { f: 60, b: 500, d: 0.2, g: 0.5 }, desc: '화염 돌격대가 메는 방사기. 가까운 통로를 불길로 채운다.' }),
};
for (const k in WEAPONS) WEAPONS[k].id = k;
export const MELEE = {
  knife: { id: 'knife', name: '전투 단검', dmg: 55, back: 200, t: 0.52, range: 2.1, move: 1.12, rank: 0, price: 0, desc: '등 뒤에서는 한 번에 끝난다.' },
  iceaxe: { id: 'iceaxe', name: '빙벽 피켈', dmg: 80, back: 200, t: 0.78, range: 2.4, move: 1.08, rank: 5, price: 500, sw: 'chop', desc: '느리지만 묵직하다. 얼음도 사람도 찍는다.' },
  bayonet: { id: 'bayonet', name: '총검', dmg: 60, back: 200, t: 0.54, range: 2.35, move: 1.1, rank: 3, price: 300, sw: 'stab', desc: '찌르는 칼. 단검보다 한 뼘 멀리 닿는다.' },
  icicle: { id: 'icicle', name: '고드름 단검', dmg: 52, back: 200, t: 0.44, range: 2.05, move: 1.14, rank: 1, price: 150, sw: 'stab', desc: '처마에서 막 꺾어 왔다. 녹기 전에 찔러라.' },
  karambit: { id: 'karambit', name: '카람빗', dmg: 48, back: 200, t: 0.36, range: 1.95, move: 1.16, rank: 8, price: 900, sw: 'hook', desc: '발톱처럼 굽은 칼. 숨 쉴 틈 없이 할퀸다.' },
  kukri: { id: 'kukri', name: '쿠크리', dmg: 72, back: 200, t: 0.6, range: 2.15, move: 1.11, rank: 10, price: 1100, sw: 'slash', desc: '앞이 무거운 산악 칼. 베는 힘이 도끼에 가깝다.' },
  hwando: { id: 'hwando', name: '환도', dmg: 86, back: 200, t: 0.72, range: 2.95, move: 1.07, rank: 16, price: 2200, sw: 'sweep', desc: '조선 무관의 긴 칼. 어떤 근접무기보다 멀리 벤다.' },
  shovel: { id: 'shovel', name: '눈삽', dmg: 74, back: 200, t: 0.8, range: 2.65, move: 1.08, rank: 4, price: 400, sw: 'sweep', desc: '아침마다 하던 일의 연장선. 삽 소리가 경쾌하다.' },
  hockey: { id: 'hockey', name: '하키 스틱', dmg: 62, back: 200, t: 0.58, range: 2.8, move: 1.1, rank: 7, price: 700, sw: 'sweep', desc: '슬랩 샷. 퍽 대신 상대를 날린다.' },
  fireaxe: { id: 'fireaxe', name: '소방 도끼', dmg: 100, back: 200, t: 1.0, range: 2.45, move: 1.03, rank: 12, price: 1500, sw: 'chop', desc: '정면에서도 한 방. 대신 빗나가면 끝이다.' },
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
  if (id === 'none') return true; if (w.only && w.only[slot]) return w.only[slot].includes(id);
  if (slot === 'under') { if (w.type === 'pistol' || w.type === 'revolver') return id === 'laser'; if (id === 'bipod') return ['lmg', 'sniper', 'dmr'].includes(w.type); }
  if (slot === 'optic') { if (id === 'scope8') return ['sniper', 'dmr'].includes(w.type); if (w.type === 'pistol' || w.type === 'revolver') return id === 'reddot'; if (w.type === 'shotgun') return id !== 'acog'; }
  if (slot === 'barrel') { if (w.type === 'revolver') return id === 'comp' || id === 'longb'; if (w.type === 'shotgun' && id === 'longb') return true; }
  if (slot === 'ammo') { if (id === 'ext' && (w.shell || w.type === 'revolver')) return false; if (id === 'hp' && w.pellets > 1) return false; }
  return true;
}
// 부착물을 적용한 최종 능력치
export function buildStats(id, att = {}) {
  const b = WEAPONS[id], s = { ...b, kick: { ...b.kick }, att: {}, sil: !!b.sil, proneK: 1 };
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
  assault: { name: '돌격', prim: ['ak12', 'm4a1', 'k2', 'g36', 'aug', 'fal', 'scarh', 'famas', 'groza', 'hk416'] }, scout: { name: '정찰', prim: ['mp5', 'ump45', 'uzi', 'vector', 'mp40', 'mp7', 'p90', 'ppsh', 'bizon'] },
  support: { name: '지원', prim: ['m60', 'r870', 'rpk', 'saiga', 'm249', 'pkm', 'dp28', 'aa12', 'mg42'] }, recon: { name: '저격', prim: ['mosin', 'kar98k', 'sks', 'garand', 'svd', 'intervention', 'vss', 'awm', 'barrett'] },
};
export const SECONDARY = ['m9', 'tt33', 'flare', 'fiveseven', 'c96', 'g18', 'sawnoff', 'm79', 'deagle', 'rex', 'rpg'];
// 봇이 평소에 드는 보조무기. 로켓과 유탄은 보급으로만 받는다
export const SIDEARMS = SECONDARY.filter((k) => WEAPONS[k].type !== 'launcher');
export const CAMOS = {
  none: { name: '기본', need: 0 }, winter: { name: '설상 위장', need: 15 }, birch: { name: '자작나무', need: 40 }, aurora: { name: '오로라', need: 90 }, ember: { name: '잿불', need: 150 }, gold: { name: '황금', need: 250 },
};
