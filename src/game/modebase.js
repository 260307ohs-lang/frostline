// 모든 게임 모드가 함께 쓰는 바탕
import { G } from '../core/g.js';
import { hypot2 } from '../core/math.js';
export const poiGoal = (s, b) => {
  // 전선(양 팀 무게중심 사이) 근처의 거점을 고른다
  const r = b.rng, M = G.map, P = M.pois; let c = [0, 0, 0], e = [0, 0, 0]; for (const q of G.soldiers) if (q.alive) { const t = q.team === s.team ? c : e; t[0] += q.pos.x; t[1] += q.pos.z; t[2]++; }
  const ex = e[2] ? e[0] / e[2] : 0, ez = e[2] ? e[1] / e[2] : 0; let best = null, bs = -1e9;
  for (let i = 0; i < 7; i++) { const p = r.pick(P), d = hypot2(p.x - s.pos.x, p.z - s.pos.z); if (d < 9) continue; const de = hypot2(p.x - ex, p.z - ez); let v = r.next() * 40 - d * 0.35 - de * (0.3 + b.aggr * 0.6) + (p.perch && s.wep.s.type === 'sniper' ? 45 : 0); if (v > bs) { bs = v; best = p; } }
  if (!best) best = r.pick(P); const n = G.nav.randomNear(r, best.x, best.y || 0, best.z, best.r || 3, 6), q = G.nav.pos(n); q.hold = best.perch ? r.range(5, 12) : r.range(0.5, 3); return q;
};
export const enemyCenter = (s) => { let x = 0, z = 0, n = 0; for (const q of G.soldiers) if (q.alive && q.team !== s.team) { x += q.pos.x; z += q.pos.z; n++; } return n ? { x: x / n, z: z / n } : null; };
export class Base { constructor(m) { this.m = m; } start() {} step() {} onKill() {} goal(s, b) { return poiGoal(s, b); } threat(s) { return enemyCenter(s); } markers() { return []; } }
