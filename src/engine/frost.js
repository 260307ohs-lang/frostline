// 마감 맵(마을·도심을 뺀 나머지) 전용 셰이더 조각: 깊이가 보이는 얼음, 벽 밑동에 들이친 눈, 눈 사이로 드러난 땅
import { LAYER } from '../world/layers.js';
const L = (n) => LAYER[n] + '.0';
export const frostPars = `
uniform sampler2D tHgt; uniform vec4 uGround; uniform vec3 uSoil; uniform vec4 uIceTone;
float groundAt(vec2 p){ return texture(tHgt, p / (occHalf * 2.0) + 0.5).r; }
vec2 windUV(vec2 p, vec2 s){ vec2 d = normalize(wind + vec2(1e-3, 0.0)); return vec2(dot(p, d), dot(p, vec2(-d.y, d.x))) * s; }
// 표면 균열(c0) 아래로 두 겹을 시선만큼 밀어 읽어 속이 비치게 한다. k 는 흰 정도, line 은 금
vec3 iceBody(vec4 c0, vec4 c1, vec4 c2, vec3 tint, float milk, vec3 at, out float line){
  float some = smoothstep(0.42, 0.72, vn(at.xz * 0.33 + at.y * 0.27)), lay = vn(vec2(at.y * 0.9 + vn(at.xz * 0.13) * 3.4, 3.0));
  vec4 a = sqrt(c0), b = sqrt(c1), c = sqrt(c2); line = a.r * (0.22 + 0.78 * some);
  float veil = clamp(b.g * 0.62 + c.g * 0.5 + milk, 0.0, 1.0), inner = (b.r * 0.3 + c.r * 0.24) * (0.35 + 0.65 * some), bub = max(b.b * 0.7, c.b * 0.42);
  vec3 body = mix(uIceTone.rgb * 0.32, uIceTone.rgb * 1.5 + 0.05, veil * veil * 0.75 + veil * 0.25) * mix(vec3(1.0), tint / max(0.2, dot(tint, vec3(0.33))), 0.6);
  body *= 0.74 + 0.5 * lay; return mix(body, vec3(0.7, 0.84, 0.9), clamp(line * 0.5 + inner + bub * 0.8, 0.0, 0.8));
}
`;
export const wallFrost = `
 float grime = vn(vec2((vWP.x - vWP.z) * 1.3, vWP.y * 0.3)), broad = vn(vWP.xz * 0.17 + vWP.y * 0.11), upright = step(abs(gN.y), 0.6), iceLine = 0.0;
 if (vA.x > 28.5 || (vA.x > 4.5 && vA.x < 14.5)) { // 넓은 얼룩과 흘러내린 때가 반복 무늬를 감춘다
   float in0 = vA.y > 0.5 ? 1.0 : 0.45; diffuseColor.rgb *= mix(1.0, (0.79 + 0.36 * broad) * (1.0 - 0.27 * smoothstep(0.5, 0.92, grime) * upright), in0 * (1.0 - sk));
 }
 if (vA.x > 28.5 && vA.x < 30.5) { float chalk = smoothstep(0.42, 0.8, vn(vWP.xz * 0.7 + vWP.yy * 1.1)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.36))) + 0.012, chalk * 0.24 * (1.0 - sk)); surfaceRough = clamp(tN.b + 0.2 * chalk, 0.22, 0.95); }
 if (vA.x > 27.5 && vA.x < 28.5) {
   vec3 eyeV = normalize(cameraPosition - vWP), q1 = dFdx(vWP), q2 = dFdy(vWP), ca = cross(q2, gN), cb = cross(gN, q1); vec2 t1 = dFdx(vU), t2 = dFdy(vU); float det = dot(q1, ca); det = abs(det) < 1e-9 ? 1e-9 : det;
   vec2 sink = -(t1 * dot(ca, eyeV) + t2 * dot(cb, eyeV)) / det / max(0.3, dot(gN, eyeV)) * 0.75;
   vec3 ib = iceBody(tA, texture(tAlb, vec3(vU + sink * 0.13, ${L('deepice')})), texture(tAlb, vec3(vU * 0.63 + 0.31 + sink * 0.3, ${L('deepice')})), tint, 0.16 + 0.2 * broad, vWP, iceLine);
   float rime = smoothstep(0.5, 0.86, vn(vWP.xz * 1.9 + vWP.y * 2.3) * 0.62 + vn(vWP.xz * 11.0 + vWP.yx * 9.0) * 0.38 + 0.16 * gN.y);
   diffuseColor.rgb = mix(mix(ib, vec3(0.72, 0.82, 0.88), rime * 0.42), diffuseColor.rgb, sk); wN = normalize(mix(perturbW(gN, vWP, vU, nmx * 0.5), wN, sk)); surfaceRough = clamp(0.07 + rime * 0.4 + iceLine * 0.16, 0.05, 0.9);
 }
 float open2 = vA.y > 0.5 ? smoothstep(-0.42, -0.16, vWP.y + 0.55 - texture(tOcc, (vWP.xz + gN.xz * 0.6) / (occHalf * 2.0) + 0.5).r) : 0.0;
 if (open2 > 0.01 && vA.x > 0.5) { // 밑동: 들이친 눈, 그 위로 젖은 띠
   float above = vWP.y - groundAt(vWP.xz + gN.xz * 0.25), lip = 0.02 + 0.19 * pow(vn(vWP.xz * 0.85 + 5.0), 2.2) + 0.12 * (nz - 0.5) + 0.08 * (vn(vWP.xz * 23.0) - 0.5), bank = open2 * upright * snowK * (1.0 - smoothstep(lip * 0.55, lip + 0.05, above)) * step(-0.6, above);
   diffuseColor.rgb *= 1.0 - 0.34 * open2 * upright * (1.0 - smoothstep(lip, lip + 0.55, above)) * (1.0 - sk);
   if (bank > 0.01) { diffuseColor.rgb = mix(diffuseColor.rgb, sA.rgb * 0.97, bank); wN = normalize(mix(wN, normalize(gN * 0.55 + vec3(sN.x - 0.5, 0.75, 0.5 - sN.y)), bank)); sk = max(sk, bank); }
 }
`;
export const wallFrostLight = `
 if (vA.x > 27.5 && vA.x < 28.5 && sk < 0.98) { // 얼음 속으로 번진 등불과 하늘빛
   vec3 through = lightVol(vWP - gN * 1.7, vec3(0.0)).rgb, eyeR = normalize(vWP - cameraPosition), re = reflect(eyeR, wN); float fr = pow(1.0 - max(0.0, dot(-eyeR, wN)), 4.0), day = lightVol(vWP, gN).a;
   totalEmissiveRadiance += (1.0 - sk) * (through * through * lampK * 0.2 * (diffuseColor.rgb + 0.06) + diffuseColor.rgb * fogCol * 0.16 * day + mix(fogCol * 0.22, fogCol * 0.75, smoothstep(-0.1, 0.5, re.y)) * fr * 0.6 * mix(0.15, 1.0, day));
 }
 if (vA.x > 35.5 && vA.x < 36.5 && gN.y > 0.7) totalEmissiveRadiance += wetLight(vWP, wN, surfaceRough + 0.12) * 0.75; // 윤나는 바닥에 비친 등불
`;
export const terrainIce = `
 float iceK = clamp(sp.z * 2.0 - 0.5 + (nz - 0.5) * 0.6, 0.0, 1.0); if (iceK > 0.01) {
   vec3 eyeV = normalize(cameraPosition - vWP); vec2 sink = -eyeV.xz / max(0.24, eyeV.y) * 0.7; float line, wide = vn(P * 0.045 + 2.0), wall = 1.0 - smoothstep(0.55, 0.85, gN.y); vec2 iu = mix(P, vec2(P.x + P.y * 0.6, vWP.y * 1.15), wall) * 0.17;
   vec3 ib = iceBody(texture(tAlb, vec3(iu, ${L('deepice')})), texture(tAlb, vec3(iu + sink * 0.016, ${L('deepice')})), texture(tAlb, vec3(iu * 0.57 + 0.3 + sink * 0.03, ${L('deepice')})), vec3(1.0), 0.26 * smoothstep(0.35, 0.8, wide) + 0.24 * wall, vWP, line);
   vec2 w1 = windUV(P, vec2(0.17, 0.66)); float rimeW = mix(1.0, uIceTone.w, wall), dust = smoothstep(0.5, 0.73, vn(w1) * 0.5 + vn(w1 * 2.9 + 3.0) * 0.28 + vn(P * 4.1) * 0.12 + 0.14 * wide) * (1.0 - wall * 0.75); dust = max(dust, (1.0 - rimeW) * smoothstep(0.1, 0.55, wide + 0.25 * (nz - 0.5) + 0.2)); vec4 n = texture(tNrm, vec3(iu, ${L('deepice')}));
   col = mix(col, mix(ib, a0.rgb * 0.98, dust), iceK); nm = mix(nm, (n.xy - 0.5) * 0.34, iceK * (1.0 - dust)); ro = mix(ro, mix(0.045 + line * 0.2 + 0.08 * wide, 0.78, dust), iceK); sn *= 1.0 - iceK * (1.0 - dust); }
`;
export const terrainFrost = `
 if (w.y > 0.01) { // 절벽: 켜켜이 쌓인 바위 턱의 눈, 골짜기의 그늘
   vec2 cq = vec2(P.x * 0.72 + P.y * 0.69, vWP.y); float warp = vn(P * 0.055) * 3.2, strata = vn(vec2(cq.x * 0.055, cq.y * 0.34 + warp)), gully = vn(vec2(cq.x * 0.19 + warp, cq.y * 0.03)), fine = vn(cq * vec2(0.55, 1.25) + warp);
   float ledge = smoothstep(0.47, 0.66, strata * 0.5 + fine * 0.26 + nz * 0.16 + (gN.y - 0.45) * 0.55 + (0.5 - gully) * 0.12) * w.y * (1.0 - iceK);
   col *= mix(1.0, 0.62 + 0.66 * gully, w.y * (1.0 - iceK)); col = mix(col, mix(a0.rgb, a0b.rgb, 0.4) * 0.96, ledge * 0.93); nm = mix(nm, (n0b.xy - 0.5) * 1.1, ledge * 0.8); sn = max(sn, ledge * 0.8); }
 { // 바람이 쓸고 간 자리에 드러난 땅, 다져진 길의 흙, 바람결 무늬
   float flatK = smoothstep(0.86, 0.95, gN.y), bn = vn(P * 0.083 + 17.0) * 0.58 + vn(P * 0.31 + 3.0) * 0.3 + vn(P * 1.9) * 0.12, bare = uGround.x * smoothstep(0.6, 0.76, bn + (nz - 0.5) * 0.26 - 0.1 * (1.0 - uGround.x)) * sn * flatK * (1.0 - iceK);
   float mud = uGround.y * (w.x * (1.0 - w.w)) * smoothstep(0.24, 0.72, nz * 0.6 + vn(P * 0.4 + 6.0) * 0.55), grit = clamp(bare + mud, 0.0, 1.0);
   if (grit > 0.01) { vec4 ga = texture(tAlb, vec3(P * 0.47, ${L('gravel')})), gn = texture(tNrm, vec3(P * 0.47, ${L('gravel')})), sa = texture(tAlb, vec3(P * 0.31, ${L('slush')})), sm = texture(tNrm, vec3(P * 0.31, ${L('slush')})); float peb = clamp(uGround.z + (vn(P * 0.7) - 0.5) * 0.7, 0.0, 1.0);
     vec3 soil = mix(uSoil * (0.42 + sa.g * 1.1), ga.rgb * (uSoil * 1.6 + 0.24), peb); float cover = smoothstep(0.62, 0.9, nz + 0.2 * (ga.r - 0.4)) * 0.55; soil = mix(soil, a0.rgb * 0.94, cover);
     float edge = smoothstep(0.15, 0.65, grit); col = mix(col, soil, edge); nm = mix(nm, mix((sm.xy - 0.5) * 1.9, (gn.xy - 0.5) * 2.0, peb), edge); ro = mix(ro, mix(0.62, 0.9, max(peb, cover)), edge); sn *= 1.0 - edge * (1.0 - cover); }
   vec2 rp = windUV(P, vec2(0.12, 0.5)) + vec2(vn(P * 0.21) * 0.5, vn(P * 0.13) * 0.9); vec4 rn = texture(tNrm, vec3(rp, 0.0)); float ridge = vn(rp * vec2(1.4, 3.1)); nm += ((rn.xy - 0.5) * 0.9 + vec2(-wind.y, wind.x) / (length(wind) + 0.2) * (ridge - 0.5) * 0.34) * uGround.w * sn * (1.0 - iceK); col *= 1.0 + (ridge - 0.5) * 0.09 * uGround.w * sn; }
`;
export const terrainWet = 'float wetG = 1.0 - smoothstep(0.3, 0.66, ro); if (wetG > 0.01 && vd < 56.0) totalEmissiveRadiance += wetLight(vWP, wN, ro) * wetG * (1.0 - contact) * (1.0 - smoothstep(39.0, 56.0, vd));';
