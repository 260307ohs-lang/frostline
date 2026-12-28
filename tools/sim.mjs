// 렌더링 없는 전체 매치 시뮬레이션(Node). 사용: node tools/sim.mjs [map] [mode] [seed] [초]
import { G, ev } from '../src/core/g.js';
import { loadMap } from '../src/world/load.js';
import { Match } from '../src/game/match.js';
import { Brain, SKILL } from '../src/game/bot.js';
import { Rng } from '../src/core/rng.js';
import { testProfile } from '../src/core/save.js';
const [map = 'station', mode = 'tdm', seed = '1234', secs = '600', diff = 'normal'] = process.argv.slice(2);
export async function sim(o) {
  G.headless = true; G.test = { seed: o.seed }; const t0 = performance.now(), L = await loadMap(o.map, o.seed), t1 = performance.now(); if (process.env.SWAP) { const q = L.def.spawns; L.def.spawns = { 0: q[1], 1: q[0] }; } // SWAP=1: 진영을 바꿔 맵의 치우침을 잰다
  const P = testProfile();
  const m = new Match({ map: o.map, mode: o.mode, seed: o.seed, perTeam: +process.env.PER || 8, difficulty: o.diff, playerName: P.name, side: process.env.SIDE, bats: +process.env.BATS || 0 });
  const pl = G.player; pl.brain = new Brain(pl, SKILL.normal, new Rng(o.seed + '/auto')); pl.isBot = true; const lo = { cls: 'assault', primary: 'ak12', secondary: 'm9', melee: 'knife', grenade: 'frag', att: {} };
  const bad = [], kt = [], C = {}; const cnt = (n) => ev.on(n, () => { C[n] = (C[n] || 0) + 1; }); ['shot', 'reload', 'melee', 'nade', 'vault', 'slide', 'jump', 'capture', 'explode', 'glass', 'barrelBoom', 'swap', 'flashed', 'tagTake', 'tagDrop', 'pickup', 'ggUp', 'perk'].forEach(cnt); const waves = []; ev.on('wave', (M, k) => { if (k !== 'boss') waves.push(`${M.wave}${k === 'start' ? '▶' : '✓'}${Math.round(G.time)}s 아군${M.friends().length} 기회${M.lives}`); });
  ev.on('op', (M, k, d) => { if (['sector', 'fallen', 'last', 'end', 'charge', 'slow', 'airDown'].includes(k)) waves.push(`${k}${k === 'sector' ? M.i : ''}@${Math.round(G.time)}s 병력${M.men} 대대${M.bat}`); });
  ev.on('tagTake', (g, w) => { const n = w.team === g.team ? 'tagDeny' : 'tagScore'; C[n] = (C[n] || 0) + 1; });
  ev.on('kill', (v, k, i) => kt.push([i.wep, Math.round(i.dist || 0), i.part])); let dead = 1, worst = 0; const dt = 1 / 60, N = o.secs * 60; let i = 0;
  for (; i < N && !m.over; i++) {
    if (!pl.alive) { dead += dt; if (dead > 1 && (!m.mode.canSpawn || m.mode.canSpawn())) { m.spawnPlayer(lo); dead = 0; } } const a = performance.now(); m.step(dt); worst = Math.max(worst, performance.now() - a);
    if (i % 30 === 0) for (const s of G.soldiers) { if (!s.alive) continue; const p = s.pos; if (![p.x, p.y, p.z, s.yaw, s.pitch, s.hp].every(Number.isFinite)) bad.push('NaN ' + s.name); if (p.y < G.world.height(p.x, p.z) - 0.3) bad.push(`지형 아래 ${s.name} ${p.x.toFixed(1)},${p.z.toFixed(1)}`); if (s.wep.ammo < 0 || s.wep.res < 0) bad.push('탄약 음수 ' + s.wep.id); }
  }
  const el = performance.now() - t1, W = {}; let hs = 0, ds = 0; for (const [w, d, p] of kt) { W[w] = (W[w] || 0) + 1; hs += p === 0 ? 1 : 0; ds += d; }
  const res = { map: o.map, mode: o.mode, seed: o.seed, load: L.tm, cols: L.world.cols.length, tris: L.kit.tris, nav: L.nav.n, main: +(L.nav.mainSize / L.nav.n).toFixed(3), simSec: Math.round(i / 60), wallMs: Math.round(el), msPerTick: +(el / i).toFixed(3), worstTick: +worst.toFixed(1), over: m.over, winner: m.winner, score: m.score.map(Math.round), kills: kt.length, avgDist: kt.length ? Math.round(ds / kt.length) : 0, hsRate: +(hs / (kt.length || 1)).toFixed(2), player: { k: pl.k, d: pl.d, a: pl.a, s: pl.score }, zero: G.soldiers.filter((s) => s.k === 0).length, stuckMax: +(G.stuckMax || 0).toFixed(1), stuckLog: G.stuckLog.slice(0, 12), navFail: L.nav.stats.fails, paths: L.nav.stats.paths, expAvg: Math.round(L.nav.stats.exp / (L.nav.stats.paths || 1)), ev: C, W, waves, perks: m.mode.perks, bad: bad.slice(0, 8), nbad: bad.length };
  return res;
}
const r = await sim({ map, mode, seed, secs: +secs, diff }); console.log(JSON.stringify(r, null, 1).replace(/\n\s{2,}/g, ' '));
if (r.nbad || !r.kills) process.exitCode = 1;
