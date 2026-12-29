// 그래픽 마감을 적용할 맵과 맵마다 다른 땅의 성격. 마을과 도심은 이미 완성된 모습이라 건드리지 않는다.
export const KEEP = new Set(['village', 'city']);
// 재질 이름 → [새 질감 층, 1타일 크기(m)]
export const REMAP = { corrugated: ['steel', 1.6], panel: ['plate', 2], ashlar: ['block', 4.2], cobble: ['sett', 2.4], fieldstone: ['field', 3.4], fabric: ['canvas', 1.7], sack: ['burlap', 0.55], tile: ['marble', 2.4], ice: ['deepice', 3] };
// ground: [드러난 땅, 길의 흙, 자갈 비율, 바람결], soil 흙색, ice [r, g, b, _] 얼음색
const G = { ground: [0.25, 0.3, 0.6, 1], soil: [0.2, 0.17, 0.14], ice: [0.1, 0.27, 0.35, 1] };
export const LOOK = {
  station: { ...G, ground: [0.3, 0.35, 0.85, 1.25] }, railyard: { ...G, ground: [0.42, 0.6, 0.9, 0.8], soil: [0.21, 0.17, 0.14] },
  xmas: { ...G, ground: [0, 0.12, 0.5, 0.5] }, harbor: { ...G, ground: [0.22, 0.4, 0.75, 1] }, mall: { ...G, ground: [0, 0, 0.5, 0] },
  resort: { ...G, ground: [0, 0.1, 0.6, 1.1] }, glacier: { ...G, ground: [0, 0.35, 0.9, 1.1], ice: [0.075, 0.28, 0.4, 1] }, fest: { ...G, ground: [0, 0.08, 0.5, 0.5], ice: [0.13, 0.3, 0.42, 1] },
  front: { ...G, ground: [0.62, 0.85, 0.25, 0.7], soil: [0.17, 0.125, 0.09] }, citadel: { ...G, ground: [0.4, 0.4, 0.6, 1], soil: [0.2, 0.18, 0.13] },
  coast: { ...G, ground: [0.62, 0.7, 0.55, 1.2], soil: [0.27, 0.23, 0.17] }, dam: { ...G, ground: [0.4, 0.45, 0.8, 0.9], soil: [0.21, 0.19, 0.16], ice: [0.09, 0.29, 0.39, 0.3] },
  airbase: { ...G, ground: [0.36, 0.45, 0.6, 1.2], soil: [0.2, 0.175, 0.13] }, capital: { ...G, ground: [0, 0.2, 0.5, 0.5] }, night: { ...G, ground: [0.45, 0.8, 0.3, 0.9], soil: [0.15, 0.12, 0.09] },
  bunker: { ...G, ground: [0, 0, 0.5, 0] }, forest: { ...G, ground: [0.5, 0.7, 0.22, 0.45], soil: [0.15, 0.115, 0.08], grass: 1.6, stony: 0.6, ice: [0.08, 0.2, 0.25, 1] },
};
export const lookOf = (id) => (id && !KEEP.has(id) ? LOOK[id] || G : null);
// 셰이더의 vn() 과 같은 값 잡음. 드러난 땅 자리에 풀을 심을 때 쓴다
const h21 = (x, y) => { const a = Math.imul(x, 1597334673), b = Math.imul(y, 3812015801 | 0); let n = Math.imul(a ^ b, 1597334673); n ^= n >>> 15; n = Math.imul(n, 2246822519 | 0); return (n >>> 8) / 16777215; };
export function vn(x, y) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = h21(i, j), b = h21(i + 1, j), c = h21(i, j + 1), d = h21(i + 1, j + 1); return (a + (b - a) * f) * (1 - g) + (c + (d - c) * f) * g; }
export const bareAt = (x, z, k) => { const b = vn(x * 0.083 + 17, z * 0.083 + 17) * 0.58 + vn(x * 0.31 + 3, z * 0.31 + 3) * 0.3 + vn(x * 1.9, z * 1.9) * 0.12 - 0.1 * (1 - k), t = Math.max(0, Math.min(1, (b - 0.6) / 0.16)); return k * t * t * (3 - 2 * t); };
