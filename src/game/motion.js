// 병사 몸동작의 바탕: 스프링과 걸음.
// 디딘 발은 땅의 한 자리에 붙어 있고, 몸이 그 위를 지나가면 다음 자리로 옮겨 디딘다. 판정과 이동 규칙은 건드리지 않고 보이는 모습만 정한다.
import { G } from '../core/g.js';
import { clamp, clamp01, lerp, damp, smooth, wrapPi, angDamp, TAU } from '../core/math.js';

// 여러 값을 한꺼번에 푸는 스프링. 식을 정확히 풀기 때문에 프레임이 길어도 폭주하지 않는다. hz 빠르기, z 1이면 출렁임 없음
export class Spr {
  constructor(n, hz, z = 1) { this.n = n; this.x = new Float64Array(n); this.v = new Float64Array(n); this.t = new Float64Array(n); this.w = hz * TAU; this.z = z; }
  push(i, v) { this.v[i] += v; }
  snap() { this.x.set(this.t); this.v.fill(0); }
  clear() { this.x.fill(0); this.v.fill(0); this.t.fill(0); }
  step(dt) {
    const { x, v, t, w, z, n } = this;
    if (z >= 1) { const e = Math.exp(-w * dt); for (let i = 0; i < n; i++) { const j = x[i] - t[i], k = (v[i] + w * j) * dt; x[i] = t[i] + (j + k) * e; v[i] = (v[i] - w * k) * e; } return; }
    const wd = w * Math.sqrt(1 - z * z), a = z * w, e = Math.exp(-a * dt), c = Math.cos(wd * dt), s = Math.sin(wd * dt);
    for (let i = 0; i < n; i++) { const j = x[i] - t[i], b = (v[i] + a * j) / wd; x[i] = t[i] + e * (j * c + b * s); v[i] = e * ((b * wd - a * j) * c - (j * wd + a * b) * s); }
  }
}
export const ease = (t, a, b) => smooth(a, b, t);

// 발소리 한 번에 나아가는 거리(soldier.js 와 같다)
export const stepLen = (s) => (s.sprint ? 2.35 : s.stance === 2 ? 1.4 : s.stance === 1 ? 1.7 : 1.75);
const SOLE = 0.08, TOE = 0.15; // 발목 높이, 발목에서 앞꿈치까지
const frac = (v) => v - Math.floor(v);
const foot = () => ({ x: 0, y: 0, z: 0, yaw: 0, lift: 0, pitch: 0, sw: 0, t: 0, dur: 0.3, u: 0, g: 0, ty: 0, x0: 0, y0: 0, z0: 0, w0: 0, l0: 0, p0: 0, d0: 0, X: 0, Y: 0, Z: 0 });
const R = { x: 0, z: 0, yaw: 0, pitch: 0 };

export class Gait {
  constructor() {
    this.f = [foot(), foot()]; this.ph = 0; this.hy = 0; this.amp = 0; this.run = 0; this.duty = 0.6; this.kn = 0; this.still = 0;
    this.mv = this.back = this.turn = this.on = this.two = false; this.sl = 2; this.dx = this.dz = 0; this.lx = this.lz = 0; this.near = true;
    this.bob = this.sway = this.pyaw = this.roll = 0;
  }
  reset(s) {
    this.hy = s.yaw; this.on = true; this.mv = this.turn = this.back = false; this.still = 1; this.amp = 0;
    for (let q = 0; q < 2; q++) { const F = this.f[q]; this.rest(s, q, 0, 1, 1); F.x = R.x; F.z = R.z; F.y = this.ground(s, R.x, R.z); F.yaw = R.yaw; F.sw = 0; F.lift = F.pitch = 0; }
  }
  // 발밑 높이. 가까운 병사는 계단과 턱까지, 먼 병사는 땅의 경사만 본다
  ground(s, x, z) {
    const y = s.pos.y, w = G.world; if (!w) return y;
    if (!this.near) return s.gcol ? y : clamp(w.height(x, z), y - 0.4, y + 0.4);
    const g = w.floorBelow(x, y + 0.55, z, 1.05); return g > y - 0.48 ? g : y;
  }
  // 서 있을 때 발을 둘 자리. kn 한쪽 무릎을 꿇은 정도, al 긴장한 정도
  rest(s, q, kn, al, k) {
    const p = s.pos, hy = this.hy, fx = -Math.sin(hy), fz = -Math.cos(hy), rx = -fz, rz = fx, sg = q ? 1 : -1;
    const w = sg * lerp(0.115, 0.145, Math.max(al, kn)) * k, fw = (q ? lerp(lerp(-0.04, -0.17, al), -0.37, kn) : lerp(lerp(0.03, 0.13, al), 0.27, kn)) * k;
    R.x = p.x + rx * w + fx * fw; R.z = p.z + rz * w + fz * fw; R.yaw = hy + (q ? lerp(-0.3, -0.08, kn) : 0.12); R.pitch = q ? kn * 1.12 : 0;
  }
  // K 는 몸집 배율(슈퍼 슈트). 몸을 나중에 키우므로 발자리는 거꾸로 나눠 둔다
  step(s, dt, near, cr, al, K = 1) {
    const p = s.pos, v = s.vel, sp = s.speed; this.near = near;
    if (!this.on || Math.abs(p.x - this.lx) + Math.abs(p.z - this.lz) > 1.2 + sp * dt * 2) this.reset(s); this.lx = p.x; this.lz = p.z;
    const gr = s.grounded && !(s.slideT > 0) && !s.vault && !s.chute && s.proneF < 0.45, go = gr && sp > (this.mv ? 0.25 : 0.45);
    // 골반: 가는 쪽으로 반쯤 틀고, 멈추면 그대로 있다가 많이 어긋나면 발을 옮겨 돌아선다
    if (go) {
      let d = wrapPi(Math.atan2(-v.x, -v.z) - s.yaw); const a = Math.abs(d); if (this.back ? a < 1.4 : a > 1.9) this.back = !this.back; if (this.back) d = wrapPi(d - Math.PI);
      this.hy = angDamp(this.hy, s.yaw + clamp(d * 0.7, -0.85, 0.85), 11, dt); this.turn = false; this.still = 0;
    } else if (gr) {
      this.still += dt; const e = wrapPi(s.yaw - this.hy), a = Math.abs(e); if (a > 0.8 || (this.still > 0.3 && a > 0.28)) this.turn = true; if (this.turn) { this.hy = angDamp(this.hy, s.yaw, 7, dt); if (a < 0.05) this.turn = false; }
    } else { this.hy = angDamp(this.hy, s.yaw, 9, dt); this.still = 0; }
    const e = wrapPi(s.yaw - this.hy); if (Math.abs(e) > 1.05) this.hy = s.yaw - Math.sign(e) * 1.05;
    // 걸음 폭과 발이 땅에 붙어 있는 비율. 빠를수록 두 발이 함께 뜬다
    const run = (this.run = smooth(2.4, 5.6, sp)), len = stepLen(s); this.two = sp > (this.two ? 3.1 : 3.5); const goal = len * (this.two ? 2 : 1); this.sl = this.mv ? damp(this.sl, goal, 7, dt) : goal; const stride = this.sl, want = Math.min((lerp(0.86, 1, run) * (1 - 0.2 * cr) * K) / stride, 0.64); this.duty = this.mv ? damp(this.duty, want, 7, dt) : want; const duty = this.duty, travel = Math.min(duty * stride, 0.95 * K);
    { const k = this.mv ? 1 - Math.exp(-14 * dt) : 1; this.dx += ((sp > 0.01 ? v.x / sp : 0) - this.dx) * k; this.dz += ((sp > 0.01 ? v.z / sp : 0) - this.dz) * k; } const dx = this.dx, dz = this.dz;
    if (go) { if (!this.mv) { const F = this.f, a = (F[0].x - F[1].x) * dx + (F[0].z - F[1].z) * dz, q = F[0].sw ? 0 : F[1].sw ? 1 : a < 0 ? 0 : 1; this.ph = frac(duty + 0.02 - q * 0.5); if (s.stepD !== undefined && this.two) s.ftS = Math.abs(wrapPi((this.ph - (s.stepD / len) * 0.5) * TAU)) > 1.571; } let dp = (sp * dt) / stride; if (s.stepD !== undefined) { const k = s.stepD / len, e = wrapPi(((this.two ? (s.ftS ? 0.5 : 0) + k * 0.5 : k) - this.ph) * TAU) / TAU; dp = Math.max(dp * 0.35, dp + clamp(e, -0.25, 0.25) * (1 - Math.exp(-5 * dt))); } this.ph = frac(this.ph + dp); } else if (s.proneF >= 0.45) this.ph = frac(this.ph + (sp * dt) / 1.15);
    this.mv = go; this.amp = damp(this.amp, go ? clamp01(sp / 1.5) : 0, 10, dt); this.kn = damp(this.kn, gr && !go && !this.turn && cr > 0.7 && this.still > 0.12 ? 1 : 0, go ? 14 : 5, dt);
    const bk = this.back ? -1 : 1, hx = -Math.cos(this.hy), hz = Math.sin(this.hy); // 골반의 왼쪽
    for (let q = 0; q < 2; q++) {
      const F = this.f[q], sg = q ? -1 : 1; let c = frac(this.ph + q * 0.5); this.rest(s, q, this.kn, al, K);
      if (go) {
        const w = lerp(0.115, 0.07, run) * (1 + cr * 0.35) * K * sg, off = (this.back ? 0.35 : lerp(0.6, 1.0, run)) * clamp01(sp / 1.5), land = (this.back ? -0.25 : lerp(0.32, 0.16, run)) * clamp01(sp / 2);
        const ex = p.x + hx * w - F.x, ez = p.z + hz * w - F.z, l = Math.hypot(ex, ez), mx = 0.66 * K, fresh = F.sw !== 1; if (fresh) F.c0 = c;
        if (fresh ? c >= duty || (c > 0.05 && l > mx) : c >= F.c0) { // 다리가 더 닿지 않으면 때가 안 됐어도 발을 뗀다
          const u = Math.min((c - F.c0) / (1 - F.c0), (fresh ? 0 : F.u) + dt * 5.5); if (fresh) { F.sw = 1; F.x0 = F.x; F.y0 = F.y; F.z0 = F.z; F.w0 = F.yaw; F.l0 = F.lift; F.p0 = F.pitch; F.g = 0; F.ty = p.y; }
          const tr = ((1 - c) * stride) / Math.max(sp, 0.6), tx = p.x + v.x * tr + dx * travel * 0.42 + hx * w, tz = p.z + v.z * tr + dz * travel * 0.42 + hz * w, n = u > 0.55 ? 2 : 1; if (F.g < n) { const y = this.ground(s, tx, tz), h = smooth(0, 0.85, u); if (F.g === 1 && h < 0.98) F.y0 = (lerp(F.y0, F.ty, h) - y * h) / (1 - h); F.g = n; F.ty = y; F.tx = tx; F.tz = tz; } // 높이를 다시 재도 발은 있던 곳에서 이어 간다
          const k = smooth(0, 1, u); F.x = lerp(F.x0, tx, k); F.z = lerp(F.z0, tz, k); F.y = lerp(F.y0, F.ty, smooth(0, 0.85, u)); F.yaw = F.w0 + wrapPi(this.hy + sg * 0.09 - F.w0) * k; F.u = u;
          F.lift = F.l0 * (1 - k) + Math.sin(Math.PI * Math.pow(u, 0.8)) * lerp(0.07, 0.24, run) * (1 + cr * 0.25) * K * clamp01(sp / 1.4); F.pitch = lerp(lerp(F.p0, off, smooth(0, 0.25, u)), -land, smooth(0.25, 0.9, u));
        } else {
          F.sw = 0; F.u = 0; const k = c / duty; F.lift = damp(F.lift, 0, 30, dt); F.pitch = k < 0.22 ? -land * (1 - k / 0.22) : off * smooth(0.5, 1, k);
          if (l > mx) { F.x += (ex * (l - mx)) / l; F.z += (ez * (l - mx)) / l; } // 갑자기 방향이 바뀌어도 다리가 늘어나지 않게
        }
      } else if (gr) {
        const D = Math.hypot(R.x - F.x, R.z - F.z), A = Math.abs(wrapPi(R.yaw - F.yaw)), O = this.f[1 - q], st = F.sw === 1;
        if (st || (!F.sw && !(O.sw && O.t < (D > 0.3 ? 0.45 : 0.7)) && (D > (this.turn ? 0.07 : 0.13) * K || A > (this.turn ? 0.2 : 0.32)))) { F.sw = 2; F.t = 0; F.x0 = F.x; F.y0 = F.y; F.z0 = F.z; F.w0 = F.yaw; F.l0 = F.lift; F.p0 = F.pitch; F.d0 = Math.min(1, D / 0.5); F.dur = st ? 0.22 : 0.23 + 0.1 * F.d0; F.ty = this.ground(s, R.x, R.z); }
        if (F.sw === 2) { F.t += dt / F.dur; const u = clamp01(F.t), k = smooth(0, 1, u); F.x = lerp(F.x0, R.x, k); F.z = lerp(F.z0, R.z, k); F.y = lerp(F.y0, F.ty, k); F.yaw = F.w0 + wrapPi(R.yaw - F.w0) * k; F.lift = F.l0 * (1 - k) + Math.sin(Math.PI * u) * (0.05 + 0.08 * F.d0) * K; F.pitch = lerp(F.p0, R.pitch, k) + Math.sin(Math.PI * u) * 0.22; F.u = u; if (u >= 1) { F.sw = 0; F.u = 0; } } else { F.lift = damp(F.lift, 0, 20, dt); F.pitch = damp(F.pitch, R.pitch, 12, dt); }
      } else { F.x = damp(F.x + v.x * dt, R.x, 12, dt); F.z = damp(F.z + v.z * dt, R.z, 12, dt); F.y = damp(F.y + v.y * dt, p.y, 14, dt); F.yaw += wrapPi(R.yaw - F.yaw) * (1 - Math.exp(-12 * dt)); F.sw = 0; F.u = 0; F.lift = damp(F.lift, 0, 12, dt); F.pitch = damp(F.pitch, 0, 8, dt); }
      // 뒤꿈치가 들리면 앞꿈치를 축으로 발목이 앞위로 올라간다
      const th = F.pitch, a = F.sw ? 1 - smooth(0, 0.7, F.u) : 1, fx = -Math.sin(F.yaw), fz = -Math.cos(F.yaw); let df = 0, up = SOLE; if (th > 0) { const n = Math.sin(th), m = Math.cos(th); df = (TOE * (1 - m) + SOLE * n) * a; up = lerp(SOLE, TOE * n + SOLE * m, a); } else up = SOLE + 0.05 * Math.sin(-th) * a;
      F.X = p.x + (F.x + fx * df - p.x) / K; F.Y = p.y + (F.y + F.lift - p.y) / K + up; F.Z = p.z + (F.z + fz * df - p.z) / K;
    }
    // 몸의 출렁임: 걸을 때는 디딘 다리 위에서 가장 높고, 달릴 때는 가장 낮다
    const m = this.ph - duty / 2, c2 = Math.cos(2 * TAU * m), c1 = Math.cos(TAU * m), A = this.amp; this.bob = (lerp(0.014, -0.036, run) * c2 - 0.02 * run) * A; this.sway = -0.03 * (1 - 0.55 * run) * c1 * A; this.roll = -0.07 * c1 * A; this.pyaw = -bk * lerp(0.1, 0.2, run) * Math.cos(TAU * this.ph) * A;
  }
}
