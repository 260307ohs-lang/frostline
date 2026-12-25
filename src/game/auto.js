// 오토파일럿: 봇 두뇌의 결정을 "가상 키 입력 + 가상 마우스 이동"으로 번역한다. 게임 로직은 건드리지 않는다.
import { G } from '../core/g.js';
import { Rng } from '../core/rng.js';
import { wrapPi } from '../core/math.js';
import { Brain, SKILL } from './bot.js';
import { newCmd } from './soldier.js';
export class AutoPilot {
  constructor(inp, ctl, o = {}) { this.i = inp; this.c = ctl; this.o = o; this.on = false; this.press = 0; }
  attach(s) {
    const px = Object.create(s); px.cmd = newCmd(); px.isBot = false; this.px = px; const rng = new Rng((this.o.seed || 'auto') + '/auto/' + s.id); this.b = new Brain(px, SKILL[this.o.skill || 'hard'], rng); const A = this, b = this.b; this.s = s;
    s.brain = { rng, think: (dt) => A.think(dt), onSpawn: () => b.onSpawn(), onShotAt: (q) => b.onShotAt(q), onHurt: (q) => b.onHurt(q), set heard(v) { b.heard = v; }, get heard() { return b.heard; }, get nextGoal() { return b.nextGoal; }, set nextGoal(v) { b.nextGoal = v; }, get tagId() { return b.tagId; } }; this.on = true; this.i.virt.on = true; this.prev = new Set();
  }
  detach() { if (this.s) this.s.brain = null; this.on = false; this.i.virt.on = false; this.i.virt.keys.clear(); this.i.virt.dx = this.i.virt.dy = 0; }
  think(dt) {
    const s = this.s, px = this.px, V = this.i.virt, B = this.i.binds, now = new Set(), c = px.cmd; px.cmd = c; this.b.think(dt); if (!s.alive) { V.keys = now; this.prev = now; return; }
    const K = (a) => now.add(B[a]), E = (a) => { if (!this.prev.has(B[a])) { now.add(B[a]); this.press++; } };
    // 이동: 아날로그 방향을 WASD 8방향으로 양자화
    const l = Math.hypot(c.mx, c.mz); if (l > 0.15) { const x = c.mx / l, z = c.mz / l; if (z > 0.38) K('fwd'); if (z < -0.38) K('back'); if (x > 0.38) K('right'); if (x < -0.38) K('left'); }
    if (c.sprint && now.has(B.fwd)) K('sprint'); if (c.ads) K('ads'); if (c.fire) K('fire'); if (c.jump) E('jump'); if (c.reload) E('reload'); if (c.melee) E('melee'); if (c.nade) E('grenade'); if (c.spot) E('spot'); if (c.slide) E('crouch'); else if (c.stance !== this.c.stance && s.slideT <= 0) E(c.stance === 2 || this.c.stance === 2 ? 'prone' : 'crouch'); if (c.slot === 0) E('slot1'); if (c.slot === 1) E('slot2'); if (c.lean < 0) K('leanL'); if (c.lean > 0) K('leanR'); if (c.hold) K('sprint');
    // 시선: 필요한 회전량을 마우스 픽셀로 환산
    const k = this.c.sens(); V.dx += -wrapPi(c.yaw - s.yaw) / k; V.dy += (-(c.pitch - s.pitch) / k) * (this.c.set.invertY ? -1 : 1); V.keys = now; this.prev = now; void G;
  }
}
