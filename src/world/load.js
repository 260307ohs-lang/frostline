// 맵 정의 → 충돌 월드 + 지형 + 내비 + 렌더용 배열
import { G } from '../core/g.js';
import { Rng } from '../core/rng.js';
import { World } from '../engine/physics.js';
import { Kit } from './kit.js';
import { Nav } from './nav.js';
import { Craters } from './crater.js';
import station from './maps/station.js';
import village from './maps/village.js';
import railyard from './maps/railyard.js';
import xmas from './maps/xmas.js';
import harbor from './maps/harbor.js';
import city from './maps/city.js';
import mall from './maps/mall.js';
import glacier from './maps/glacier.js';
import resort from './maps/resort.js';
import fest from './maps/fest.js';
import front from './maps/front.js';
import citadel from './maps/citadel.js';
import coast from './maps/coast.js';
import dam from './maps/dam.js';
import airbase from './maps/airbase.js';
import capital from './maps/capital.js';
import night from './maps/night.js';
import forest from './maps/forest.js';
import bunker from './maps/bunker.js';
export const MAPS = { station, village, railyard, xmas, harbor, city, mall, resort, glacier, fest, front, citadel, coast, dam, airbase, capital, night, forest, bunker };
// 오퍼레이션에서만 쓰는 대형 맵(op: true)은 다른 모드의 목록에 넣지 않는다
export const mapList = (op) => Object.values(MAPS).filter((m) => op || !m.op);
export const STEP = 1;
export async function loadMap(id, seed, onP = () => {}) {
  const def = MAPS[id] || MAPS.village, w = new World(def.half + 8), tm = {}; let t = now(); const lap = (n) => { tm[n] = Math.round(now() - t); t = now(); };
  const mk = () => new Kit(w, new Rng(seed + '/' + def.id), def); const k = mk(); G.world = w; G.map = def;
  k.begin(0); def.build(k); await onP(0.08, '지형 다지는 중');
  const N = Math.round((def.half * 2) / STEP) + 1, H = new Float32Array(N * N), S = new Float32Array(N * N * 4); let mx = -1e9;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * STEP - def.half, z = j * STEP - def.half, h = k.finalHeight(x, z), q = i + j * N; H[q] = h; if (h > mx) mx = h; const s = k.surface(x, z); S.set(s, q * 4); }
  w.setTerrain(N, STEP, H, mx + 0.1); w.surf = (x, z) => { const i = Math.max(0, Math.min(N - 1, Math.round((x + def.half) / STEP))), j = Math.max(0, Math.min(N - 1, Math.round((z + def.half) / STEP))), q = (i + j * N) * 4; return S[q + 2] > 0.5 ? 'ice' : S[q + 3] > 0.5 ? 'concrete' : S[q + 1] > 0.5 ? 'rock' : 'snow'; };
  lap('terrain'); await onP(0.2, '건물 세우는 중');
  k.rng = new Rng(seed + '/' + def.id); k.begin(1); def.build(k); lap('build'); await onP(0.4, '길 찾는 중');
  const nav = (G.nav = new Nav(w, def.bx, def.bz)); lap('nav'); await onP(0.6, '눈 뿌리는 중');
  const L = { def, world: w, kit: k, nav, splat: S, N, tm }; L.pits = G.pits = new Craters(L); lap('pits');
  return L;
}
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
