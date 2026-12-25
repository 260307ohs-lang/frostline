export const PI = Math.PI, TAU = Math.PI * 2, DEG = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const approach = (a, b, d) => (a < b ? Math.min(a + d, b) : Math.max(a - d, b));
export const wrapPi = (a) => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
export const angDamp = (a, b, k, dt) => a + wrapPi(b - a) * (1 - Math.exp(-k * dt));
export const hypot2 = (x, z) => Math.sqrt(x * x + z * z);
export const dist3 = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
export const dist2 = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeIO = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeBack = (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

// 임계감쇠 근처의 스프링(반동, 흔들림용)
export class Spring {
  constructor(k = 120, d = 14) { this.k = k; this.d = d; this.x = 0; this.v = 0; this.t = 0; }
  push(v) { this.v += v; }
  step(dt) {
    // 프레임이 길어도 폭주하지 않도록 잘게 나눈다
    let n = Math.max(1, Math.ceil(dt / 0.008)); const h = dt / n;
    while (n--) { this.v += (-this.k * (this.x - this.t) - this.d * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
  reset() { this.x = this.v = this.t = 0; }
}

// 타일 가능한 그라디언트 노이즈
const P = new Uint8Array(512);
{ let s = 1337; const p = []; for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; const j = s % (i + 1); const t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const gr = (h, x, y) => { switch (h & 7) { case 0: return x + y; case 1: return x - y; case 2: return -x + y; case 3: return -x - y; case 4: return x * 1.41; case 5: return -x * 1.41; case 6: return y * 1.41; default: return -y * 1.41; } };
const fd = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export function pnoise(x, y, per = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const X0 = ((xi % per) + per) % per, X1 = (X0 + 1) % per, Y0 = ((yi % per) + per) % per, Y1 = (Y0 + 1) % per;
  const u = fd(xf), v = fd(yf);
  const a = P[(P[X0 & 255] + Y0) & 511], b = P[(P[X1 & 255] + Y0) & 511], c = P[(P[X0 & 255] + Y1) & 511], d = P[(P[X1 & 255] + Y1) & 511];
  return lerp(lerp(gr(a, xf, yf), gr(b, xf - 1, yf), u), lerp(gr(c, xf, yf - 1), gr(d, xf - 1, yf - 1), u), v) * 0.7;
}
export function fbm(x, y, oct = 4, per = 256) {
  let a = 0.5, s = 0, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * pnoise(x * f, y * f, per * f > 256 ? 256 : per * f); n += a; a *= 0.5; f *= 2; }
  return s / n;
}
