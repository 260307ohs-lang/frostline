// 플레이어 컨트롤러: 키보드/마우스 → cmd. 오토파일럿도 같은 Input 을 거친다.
import { G, ev } from '../core/g.js';
import { clamp, DEG, wrapPi, damp } from '../core/math.js';
export const BASE = 0.0021; // 1픽셀당 라디안(감도 1.0)
export class Controller {
  constructor(inp, set) { this.i = inp; this.set = set; this.yaw = 0; this.pitch = 0; this.stance = 0; this.adsT = false; this.sprT = false; this.mdx = this.mdy = 0; this.z = 1; this.sw = 0; this.swK = 0; this.last = 0; this.h = ev.on('shot', (s) => { if (s === this.s) { this.yaw += s.climbY; this.pitch += s.climbP; } }); }
  attach(s) { this.s = s; this.yaw = s.yaw; this.pitch = 0; this.stance = 0; this.adsT = this.sprT = false; this.swayY = this.swayP = 0; }
  sens() { const z = this.z; return BASE * this.set.sens * (z > 1.02 ? this.set.adsSens / z : 1); }
  update(dt) {
    const s = this.s, i = this.i, c = s.cmd, S = this.set; if (!s) return; const [dx, dy] = i.takeMouse(), k = this.sens(); this.mdx += dx; this.mdy += dy; this.yaw = wrapPi(this.yaw - dx * k); this.pitch = clamp(this.pitch - dy * k * (S.invertY ? -1 : 1), -1.48, 1.48);
    const W = s.wep; this.z = W ? 1 + (W.s.zoom - 1) * s.ads : 1;
    // 조준경 흔들림(숨 참기로 멈춤)
    const tz = W && W.s.zoom > 3 && s.ads > 0.6 ? (s.holding ? 0.08 : 1) * (s.stance === 2 ? 0.25 : s.stance === 1 ? 0.55 : 1) * (1 + Math.min(1, s.speed) * 0.8) : 0; this.swK = damp(this.swK, tz, s.holding ? 9 : 3, dt); this.sw += dt; const a = this.swK * 0.26 * DEG;
    c.yaw = this.yaw + Math.sin(this.sw * 0.83) * a; c.pitch = clamp(this.pitch + Math.sin(this.sw * 1.27 + 1) * a * 0.8, -1.5, 1.5);
    c.mx = (i.down('right') ? 1 : 0) - (i.down('left') ? 1 : 0); c.mz = (i.down('fwd') ? 1 : 0) - (i.down('back') ? 1 : 0);
    // 질주
    if (S.sprintToggle) { if (i.hit('sprint')) this.sprT = !this.sprT; if (c.mz <= 0) this.sprT = false; } const spr = S.sprintToggle ? this.sprT : i.down('sprint');
    // 조준
    if (S.adsToggle) { if (i.hit('ads')) this.adsT = !this.adsT; if (s.swap > 0 || s.melT > 0) this.adsT = false; } c.ads = S.adsToggle ? this.adsT : i.down('ads'); c.hold = i.down('sprint') && s.ads > 0.6; c.sprint = spr && !c.ads; if (c.sprint && c.mz > 0 && this.stance === 1 && s.slideT <= 0 && S.crouchToggle) this.stance = 0;
    // 자세
    c.slide = c.dive = c.jump = false; if (i.hit('crouch')) { if (s.speed > 4.6 && s.stance === 0 && s.grounded) { c.slide = true; this.stance = S.crouchToggle ? 1 : 0; this.slid = true; } else this.stance = this.stance === 1 && S.crouchToggle ? 0 : 1; } if (!S.crouchToggle && this.stance === 1 && !i.down('crouch')) this.stance = 0; if (this.slid && s.slideT <= 0 && !c.slide) { this.slid = false; if (spr && c.mz > 0) this.stance = 0; }
    if (i.hit('prone')) { if (s.speed > 4.6 && s.stance === 0 && s.grounded) { c.dive = true; this.stance = 2; } else this.stance = this.stance === 2 ? 0 : 2; } if (i.hit('jump')) { if (this.stance === 2) this.stance = 1; else { if (this.stance === 1 && s.slideT <= 0) this.stance = 0; c.jump = true; } } if (c.sprint && c.mz > 0 && this.stance === 2) this.stance = 0; c.stance = this.stance;
    c.lean = (i.down('leanR') ? 1 : 0) - (i.down('leanL') ? 1 : 0); c.fire = i.down('fire'); c.reload = i.hit('reload'); c.melee = i.hit('melee'); c.nade = i.hit('grenade'); c.mode = i.hit('firemode'); c.inspect = i.hit('inspect'); c.slot = -1; if (i.hit('slot1')) c.slot = 0; else if (i.hit('slot2')) c.slot = 1; else if (i.wheel) c.slot = 1 - s.slot; if (i.hit('spot') && s.alive) G.match.spot(s);
  }
  dispose() { ev.off('shot', this.h); }
}
