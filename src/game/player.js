// 플레이어 컨트롤러: 키보드/마우스 → cmd. 오토파일럿도 같은 Input 을 거친다.
import { G, ev } from '../core/g.js';
import { clamp, clamp01, DEG, wrapPi, damp } from '../core/math.js';
import { MASK } from '../engine/physics.js';
export const BASE = 0.0021; // 1픽셀당 라디안(감도 1.0)
export class Controller {
  constructor(inp, set) { this.i = inp; this.set = set; this.yaw = 0; this.pitch = 0; this.stance = 0; this.adsT = false; this.sprT = false; this.mdx = this.mdy = 0; this.z = 1; this.sw = 0; this.swK = 0; this.last = 0; this.h = ev.on('shot', (s) => { if (s === this.s) { this.yaw += s.climbY; this.pitch += s.climbP; } }); }
  attach(s) { this.s = s; this.yaw = s.yaw; this.pitch = 0; this.stance = 0; this.adsT = this.sprT = false; this.swayY = this.swayP = 0; }
  sens() { const z = this.z; return BASE * this.set.sens * (z > 1.02 ? this.set.adsSens / z : 1); }
  update(dt) {
    const s = this.s, i = this.i, c = s.cmd, S = this.set; if (!s) return; const T = i.touch, [dx, dy] = i.takeMouse(); let k = this.sens(); if (T) k *= this.assist(dt, s, T); this.mdx += dx; this.mdy += dy; this.yaw = wrapPi(this.yaw - dx * k); this.pitch = clamp(this.pitch - dy * k * (S.invertY ? -1 : 1), -1.48, 1.48);
    const W = s.wep; this.z = W ? 1 + (W.s.zoom - 1) * s.ads : 1;
    // 조준경 흔들림(숨 참기로 멈춤)
    const tz = W && W.s.zoom > 3 && s.ads > 0.6 ? (s.holding ? 0.08 : 1) * (s.stance === 2 ? 0.25 : s.stance === 1 ? 0.55 : 1) * (1 + Math.min(1, s.speed) * 0.8) : 0; this.swK = damp(this.swK, tz, s.holding ? 9 : 3, dt); this.sw += dt; const a = this.swK * 0.26 * DEG;
    c.yaw = this.yaw + Math.sin(this.sw * 0.83) * a; c.pitch = clamp(this.pitch + Math.sin(this.sw * 1.27 + 1) * a * 0.8, -1.5, 1.5);
    c.mx = (i.down('right') ? 1 : 0) - (i.down('left') ? 1 : 0); c.mz = (i.down('fwd') ? 1 : 0) - (i.down('back') ? 1 : 0); if (T) { c.mx = clamp(c.mx + (T.x || 0), -1, 1); c.mz = clamp(c.mz + (T.z || 0), -1, 1); }
    // 질주
    if (S.sprintToggle) { if (i.hit('sprint')) this.sprT = !this.sprT; if (c.mz <= 0) this.sprT = false; } const spr = (S.sprintToggle ? this.sprT : i.down('sprint')) || (T && T.spr);
    // 조준
    if (S.adsToggle) { if (i.hit('ads')) this.adsT = !this.adsT; if (s.swap > 0 || s.melT > 0) this.adsT = false; } c.ads = (S.adsToggle ? this.adsT : i.down('ads')) || !!(T && T.ads); c.hold = (i.down('sprint') || (T && this.z > 3 && (s.breath > 0.3 || s.holding))) && s.ads > 0.6; const cT = S.crouchToggle || !!T; c.sprint = spr && !c.ads; if (c.sprint && c.mz > 0 && this.stance === 1 && s.slideT <= 0 && cT) this.stance = 0;
    // 자세
    c.slide = c.dive = c.jump = false; if (i.hit('crouch')) { if (s.speed > 4.6 && s.stance === 0 && s.grounded) { c.slide = true; this.stance = cT ? 1 : 0; this.slid = true; } else this.stance = this.stance === 1 && cT ? 0 : 1; } if (!cT && this.stance === 1 && !i.down('crouch')) this.stance = 0; if (this.slid && s.slideT <= 0 && !c.slide) { this.slid = false; if (spr && c.mz > 0) this.stance = 0; }
    if (i.hit('prone')) { if (s.speed > 4.6 && s.stance === 0 && s.grounded) { c.dive = true; this.stance = 2; } else this.stance = this.stance === 2 ? 0 : 2; } if (i.hit('jump')) { if (this.stance === 2) this.stance = 1; else { if (this.stance === 1 && s.slideT <= 0) this.stance = 0; c.jump = true; } } if (c.sprint && c.mz > 0 && this.stance === 2) this.stance = 0; c.stance = this.stance;
    c.lean = (i.down('leanR') ? 1 : 0) - (i.down('leanL') ? 1 : 0); c.fire = i.down('fire') || !!(T && T.auto); c.reload = i.hit('reload'); c.melee = i.hit('melee'); c.nade = i.hit('grenade'); c.mode = i.hit('firemode'); c.inspect = i.hit('inspect'); c.slot = -1; if (i.hit('slot1')) c.slot = 0; else if (i.hit('slot2')) c.slot = 1; else if (i.wheel) c.slot = 1 - s.slot; if (i.hit('spot') && s.alive) G.match.spot(s);
  }
  // 휴대폰 조준 보조: 적 가까이에서 시점이 느려지고, 움직이는 손가락을 적 쪽으로 살짝 당긴다. 가만히 있으면 끌려가지 않는다
  assist(dt, s, T) {
    T.auto = false; const S = this.set; if ((!S.aimAssist && !S.autoFire) || !s.alive || s.sprintF > 0.5) return 1; const e = s.eye(_e); let best = null, bs = 0.13, by = 0, bp = 0, bd = 0;
    for (const q of G.soldiers) { if (!q.alive || q.team === s.team) continue; const x = q.pos.x - e.x, z = q.pos.z - e.z, d = Math.hypot(x, z); if (d > 75 || d < 0.8) continue; const y = q.pos.y + q.h * 0.72 - e.y, dy = wrapPi(Math.atan2(-x, -z) - this.yaw - s.ky), dp = Math.atan2(y, d) - this.pitch - s.kp, a = Math.hypot(dy, dp); if (a < bs) { bs = a; best = q; by = dy; bp = dp; bd = d; } }
    if (!best || G.world.blocked(e.x, e.y, e.z, best.pos.x, best.pos.y + best.h * 0.75, best.pos.z, MASK.SIGHT) || (G.match && G.match.combat.smokeBlocks(e.x, e.y, e.z, best.pos.x, best.pos.y + 1.2, best.pos.z))) return 1;
    const w = Math.atan(0.42 / bd), near = clamp01(1 - (bs - w) / 0.07); if (S.autoFire && Math.abs(by) < w * 0.75 && Math.abs(bp) < Math.atan((best.h * 0.34) / bd) && (s.ads > 0.85 || bd < 16) && s.wep) T.auto = s.wep.fireMode === 'auto' ? true : Math.sin(G.time * 40) > 0; if (!S.aimAssist) return 1;
    const act = performance.now() - (T.look || 0) < 260 || Math.abs(T.x || 0) > 0.2 || s.cmd.fire; if (act) { const r = (s.ads > 0.6 ? 3.4 : 2.1) * near * dt, lim = 0.9 * dt; this.yaw = wrapPi(this.yaw + clamp(by * r, -lim, lim)); this.pitch += clamp(bp * r * 0.7, -lim, lim); } return 1 - 0.48 * near;
  }
  dispose() { ev.off('shot', this.h); }
}
const _e = { x: 0, y: 0, z: 0 };
