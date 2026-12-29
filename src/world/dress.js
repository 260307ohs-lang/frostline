// 마감 맵의 바깥 단장: 벽과 물건 밑동에 쌓인 눈, 눈 위의 마른 풀·돌·눈덩이·나뭇가지·얼음 조각.
// 보이는 것만 만든다(충돌·이동망·난수는 그대로). 화면을 만들 때만 불리므로 규칙 시험에는 영향이 없다.
import { clamp, smooth } from '../core/math.js';
import { Rng } from '../core/rng.js';
import { MASK } from '../engine/physics.js';
import { LAYER } from './layers.js';
import { vn, bareAt } from './look.js';
const N0 = 512, TAU = 6.28319;
export function dress(k, L, od, look) {
  const { def, world: w } = L; if (def.indoor || (def.sky && def.sky.snowK === 0)) return { skirt: 0, bits: 0 };
  const H = def.half, occ = (x, z) => od[clamp(Math.floor(((x + H) / (H * 2)) * N0), 0, N0 - 1) + clamp(Math.floor(((z + H) / (H * 2)) * N0), 0, N0 - 1) * N0];
  const sp = (x, z, c) => L.splat[(clamp(Math.round(x + H), 0, L.N - 1) + clamp(Math.round(z + H), 0, L.N - 1) * L.N) * 4 + c];
  const t0 = k.tris; skirts(k, w, occ, sp); const t1 = k.tris; clutter(k, L, occ, sp, look); return { skirt: t1 - t0, bits: k.tris - t1 };
}
const push = (C, p, n, u, c, a) => { C.p.push(p[0], p[1], p[2]); C.n.push(n[0], n[1], n[2]); C.u.push(u[0], u[1]); C.c.push(c[0], c[1], c[2]); C.a.push(a[0], a[1], 0, a[2] || 0); };
// ── 밑동의 눈 ── 바깥 충돌 상자의 둘레를 따라 부드러운 눈 비탈을 한 바퀴 두른다
function skirts(k, w, occ, sp) {
  const R = [[0, 1, 1.1], [0.26, 0.62, 1.2], [0.6, 0.2, 0.75], [1, 0, 0.05]], S0 = [0.955, 0.965, 0.98], A = [0, 1, 0], V = R.length, nn = { x: 0, y: 1, z: 0 };
  for (const c of w.cols) {
    if (!(c.mask & MASK.BULLET) || c.mat.fx === 'glass' || c.mat.fx === 'foliage' || c.matName === 'snow' || c.matName === 'ice' || c.hy < 0.16 || (c.m && Math.abs(c.m[4]) < 0.985)) continue; const m = c.m, X = m ? [m[0], m[2]] : [1, 0], Z = m ? [m[6], m[8]] : [0, 1], hx = c.hx, hz = c.hz; if (Math.max(hx, hz) < 0.2) continue;
    // 둘레: [상자 위의 점, 바깥 방향]. 모서리는 세 방향으로 펼쳐 둥글게 돈다
    const Q = [], E = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]]; for (const [ox, oz, tx, tz] of E) { const hl = Math.abs(tx) ? hx : hz, n = clamp(Math.ceil((hl * 2) / 0.75), 1, 48), bx = ox * hx, bz = oz * hz; for (let i = 0; i <= n; i++) { const e = (i / n) * 2 - 1; Q.push([bx + tx * hl * e, bz + tz * hl * e, ox, oz]); } const q = Math.SQRT1_2; Q.push([bx + tx * hl, bz + tz * hl, (ox + tx) * q, (oz + tz) * q]); }
    const n = Q.length, h = new Float32Array(n), d = new Float32Array(n), P = []; let any = false;
    for (let i = 0; i < n; i++) { const [lx, lz, ox, oz] = Q[i], px = c.cx + X[0] * lx + Z[0] * lz, pz = c.cz + X[1] * lx + Z[1] * lz, nx = X[0] * ox + Z[0] * oz, nz = X[1] * ox + Z[1] * oz, g = w.height(px + nx * 0.05, pz + nz * 0.05); P.push([px, pz, nx, nz]);
      if (c.y0 > g + 0.14 || c.y1 < g + 0.24 || Math.min(occ(px + nx * 0.55, pz + nz * 0.55), occ(px + nx * 1.05, pz + nz * 1.05)) >= g + 0.7) continue;
      const qx = px + nx * 0.14, qz = pz + nz * 0.14; let bl = false; for (const q of w.gather(qx, qz, 0.05, g + 0.1, g + 0.3, MASK.BULLET)) if (q !== c && w._sph(q, qx, g + 0.18, qz, 0.03)) { bl = true; break; } if (bl) continue;
      const road = sp(px + nx * 0.5, pz + nz * 0.5, 3), pk = sp(px + nx * 0.5, pz + nz * 0.5, 0), rs = vn(px * 0.55 + 7, pz * 0.55 + 2), r2 = vn(px * 1.9, pz * 1.9 + 4), fl = 1 - smooth(0.2, 0.55, Math.abs(w.height(px + nx * 0.7, pz + nz * 0.7) - g) + Math.abs(w.height(px - nz * 0.6, pz + nx * 0.6) - w.height(px + nz * 0.6, pz - nx * 0.6)) * 0.6);
      h[i] = fl * (1 - smooth(0.2, 0.6, road)) * (1 - smooth(0.4, 0.85, pk)) * Math.min(0.05 + 0.27 * Math.pow(rs, 1.8) + 0.06 * r2, (c.y1 - g) * 0.5, Math.max(hx, hz) * 0.4); if (h[i] > 0.02) { d[i] = 0.13 + h[i] * 1.55 + 0.12 * r2; any = true; } else h[i] = 0; }
    if (!any) continue; for (let p = 0; p < 2; p++) { const a = h.slice(), b = d.slice(); for (let i = 0; i < n; i++) { const l = (i + n - 1) % n, r = (i + 1) % n; if (a[i]) { h[i] = a[i] * 0.5 + (a[l] + a[r]) * 0.25; d[i] = b[i] * 0.5 + (b[l] + b[r]) * 0.25; } } }
    const C = k.chunk(P[0][0], P[0][1]), base = C.p.length / 3; for (let i = 0; i < n; i++) { const [px, pz, nx, nz] = P[i]; for (const [r, y, sl] of R) { const x = px + nx * (d[i] * r - 0.03), z = pz + nz * (d[i] * r - 0.03), gg = w.height(x, z); w.normal(x, z, nn); const q = d[i] > 0.01 ? (h[i] / d[i]) * sl : 0, ax = nn.x + nx * q, az = nn.z + nz * q, l = 1 / Math.hypot(ax, nn.y, az); push(C, [x, gg + h[i] * y - (r === 1 || !h[i] ? 0.03 : 0), z], [ax * l, nn.y * l, az * l], [x * 0.33, z * 0.33], S0, A); } }
    for (let i = 0; i < n; i++) { const o = (i + 1) % n; if (!h[i] && !h[o]) continue; for (let j = 0; j < V - 1; j++) { const p = base + i * V + j, q = base + o * V + j; C.i.push(p, q, p + 1, q, q + 1, p + 1); } k.tris += (V - 1) * 2; }
  }
}
// ── 잔돌·풀 ──
const T = (1 + Math.sqrt(5)) / 2, IV = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map((v) => v.map((a) => a / 1.9)), IF = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
function lump(k, r, x, y, z, s, sy, lay, col, snow, sharp) { // 울퉁불퉁한 덩이. sharp 면 면마다 각지게
  const C = k.chunk(x, z, false, true), yaw = r.range(0, TAU), c = Math.cos(yaw), n = Math.sin(yaw), tl = r.range(-0.4, 0.4), ex = r.range(0.75, 1.35), V = IV.map((v) => { const j = r.range(0.72, 1.18); return [v[0] * j * ex, v[1] * j, v[2] * j]; }).map(([a, b, d]) => { const b2 = b * Math.cos(tl) - a * Math.sin(tl) * 0.6; return [(a * c + d * n) * s, b2 * sy, (-a * n + d * c) * s]; });
  if (sharp) { for (const f of IF) { const [a, b, d] = f.map((i) => V[i]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const q = 1 / (Math.hypot(...N) || 1); N = N.map((t) => t * q); if (N[1] < -0.55) continue; const base = C.p.length / 3; for (const p of [a, b, d]) push(C, [x + p[0], y + p[1], z + p[2]], N, [(p[0] + p[1] * 0.4) * 0.8 + x, (p[2] + p[1] * 0.7) * 0.8 + z], col, [lay, snow]); C.i.push(base, base + 1, base + 2); k.tris++; } return; }
  const base = C.p.length / 3; for (const p of V) { const q = 1 / Math.hypot(p[0] / s, p[1] / sy, p[2] / s); push(C, [x + p[0], y + p[1], z + p[2]], [(p[0] / s) * q, (p[1] / sy) * q, (p[2] / s) * q], [p[0] + x, p[2] + z], col, [lay, snow]); } for (const f of IF) if (V[f[0]][1] + V[f[1]][1] + V[f[2]][1] > -sy * 1.7) { C.i.push(base + f[0], base + f[1], base + f[2]); k.tris++; }
}
function tuft(k, r, x, y, z, s) { // 눈을 뚫고 나온 마른 풀 한 포기
  const C = k.chunk(x, z, false, true), n = 11 + r.int(0, 9), w0 = r.range(0.72, 1.1), lean = r.range(0, TAU); for (let i = 0; i < n; i++) { const a = r.range(0, TAU), h = s * (0.35 + 0.8 * r.next()), o = s * 0.22 * r.next(), b = s * r.range(0.08, 0.75) * (r.next() < 0.2 ? 1.5 : 1), wd = s * 0.009 + 0.0035, dx = Math.cos(a), dz = Math.sin(a), px = -dz * wd, pz = dx * wd, base = C.p.length / 3, X = x + dx * o, Z = z + dz * o, bx = dx * b + Math.cos(lean) * s * 0.14, bz = dz * b + Math.sin(lean) * s * 0.14, c1 = [0.4 * w0, 0.34 * w0, 0.25 * w0], c2 = [0.66 * w0, 0.57 * w0, 0.42 * w0], c3 = r.next() < 0.45 ? [0.86, 0.88, 0.92] : [0.76 * w0, 0.68 * w0, 0.53 * w0], nn = [dx * 0.35, 0.88, dz * 0.35], A = [LAYER.plain, 0];
    push(C, [X - px, y - 0.03, Z - pz], nn, [0, 0], c1, A); push(C, [X + px, y - 0.03, Z + pz], nn, [0, 0], c1, A); push(C, [X + bx * 0.36 - px * 0.8, y + h * 0.62, Z + bz * 0.36 - pz * 0.8], nn, [0, 0], c2, A); push(C, [X + bx * 0.36 + px * 0.8, y + h * 0.62, Z + bz * 0.36 + pz * 0.8], nn, [0, 0], c2, A); push(C, [X + bx, y + h, Z + bz], nn, [0, 0], c3, A); for (const [p, q, t] of [[0, 1, 2], [1, 3, 2], [2, 3, 4]]) C.i.push(base + p, base + q, base + t, base + p, base + t, base + q); k.tris += 6; }
}
function twig(k, r, x, y, z) { const a = r.range(0, TAU), l = r.range(0.35, 1.1), rad = r.range(0.008, 0.02); k.push(x, y + 0.015, z, a, 0, r.range(-0.05, 0.12)); const o = { seg: 4, rz: 1.5708, center: true, color: 0x5b4633, col: false, detail: true, snow: undefined }; k.cyl('bark', 0, 0, 0, rad, l, { ...o, r2: rad * 0.4 }); for (let i = 0; i < 3; i++) { k.push(l * r.range(-0.3, 0.35), 0, 0, r.range(-0.9, 0.9) + (i % 2 ? 3.14 : 0)); k.cyl('bark', l * 0.16, 0.01, 0, rad * 0.55, l * 0.32, { ...o, r2: rad * 0.2 }); k.pop(); } k.pop(); }
function clutter(k, L, occ, sp, look) {
  const { def, world: w } = L, r = new Rng('dress/' + def.id), bx = Math.min(def.bx + 6, def.half - 4), bz = Math.min(def.bz + 6, def.half - 4), nn = { x: 0, y: 1, z: 0 }, [bare] = look.ground, grass = look.grass === undefined ? 1 : look.grass, stony = look.stony === undefined ? 1 : look.stony; let nt = 0, nl = 0;
  const free = (x, y, z, q) => { for (const c of w.gather(x, z, q, y - 0.1, y + 0.5, MASK.BULLET)) if (w._sph(c, x, y + 0.12, z, q)) return false; return true; };
  for (let z0 = -bz; z0 < bz; z0 += 1.25) for (let x0 = -bx; x0 < bx; x0 += 1.25) {
    const x = x0 + r.next() * 1.25, z = z0 + r.next() * 1.25, a = r.next(), b = r.next(), g = w.height(x, z), pk = sp(x, z, 0), rk = sp(x, z, 1), ic = sp(x, z, 2), rd = sp(x, z, 3); if (occ(x, z) > g + 0.12) continue; if (def.water && g < (def.water.y || def.water.level || -50) + 0.15) continue; w.normal(x, z, nn); const bt = bareAt(x, z, bare), patch = vn(x * 0.09 + 31, z * 0.09 + 12);
    const edge = Math.max(4 * pk * (1 - pk), 4 * rd * (1 - rd)), ie = 4 * ic * (1 - ic);
    // 풀: 드러난 땅과 군데군데 무리지어
    if (nt < 3400 && nn.y > 0.82 && pk < 0.35 && rd < 0.15 && ic < 0.1 && a < grass * (bt * 0.34 + smooth(0.64, 0.8, patch) * smooth(0.45, 0.62, vn(x * 0.6, z * 0.6 + 40)) * 0.42 + 0.002) && free(x, g, z, 0.14)) { const m = 2 + r.int(0, 4); for (let i = 0; i < m; i++) { const X = x + r.range(-0.34, 0.34) * (i + 0.3), Z = z + r.range(-0.34, 0.34) * (i + 0.3); tuft(k, r, X, w.height(X, Z), Z, 0.14 + 0.36 * Math.pow(r.next(), 1.6)); nt++; } }
    // 돌: 비탈 밑과 드러난 땅
    if (nl < 5200 && b < stony * (0.012 + bt * 0.22 + rk * 0.16 + (nn.y < 0.88 ? 0.06 : 0)) && ic < 0.3 && rd < 0.3 && free(x, g, z, 0.1)) { const s = 0.05 + 0.3 * Math.pow(r.next(), 3.2); const c = r.range(0.42, 0.7); lump(k, r, x, g + s * 0.12, z, s, s * r.range(0.5, 0.85), LAYER.rock, [c, c * 1.01, c * 1.03], 1, s > 0.12); nl++; for (let i = r.int(0, 3); i > 0; i--) { const X = x + r.range(-0.7, 0.7), Z = z + r.range(-0.7, 0.7); lump(k, r, X, w.height(X, Z), Z, r.range(0.02, 0.055), 0.03, LAYER.rock, [c, c, c], 0, false); nl++; } }
    // 길가로 밀려난 눈덩이
    if (nl < 5200 && a < edge * 0.3 && free(x, g, z, 0.08)) { const m = 1 + r.int(0, 3); for (let i = 0; i < m; i++) { const X = x + r.range(-0.6, 0.6), Z = z + r.range(-0.6, 0.6), s = 0.03 + 0.13 * Math.pow(r.next(), 2.2); lump(k, r, X, w.height(X, Z) + s * 0.25, Z, s, s * 0.8, LAYER.snow, [0.93, 0.945, 0.965], 1, s > 0.07); nl++; } }
    // 얼음 가장자리의 깨진 조각
    if (nl < 5200 && b > 1 - ie * 0.2 && free(x, g, z, 0.1)) { const s = r.range(0.08, 0.3); lump(k, r, x, g + s * 0.1, z, s, s * r.range(0.25, 0.7), LAYER.deepice, [0.8, 0.93, 1], 0, true); nl++; }
  }
  for (const t of k.trees) { if (t.far || Math.abs(t.x) > bx || Math.abs(t.z) > bz || r.next() > 0.6) continue; for (let i = r.int(1, 3); i > 0; i--) { const a = r.range(0, TAU), d = r.range(0.5, 2.4), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d, g = w.height(x, z); if (occ(x, z) < g + 3 && free(x, g, z, 0.1)) twig(k, r, x, g, z); } }
}
