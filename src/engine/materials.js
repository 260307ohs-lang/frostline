import {winterLibrary,wallFinish,wallLight,groundFinish} from './winter.js';
import { frostPars, wallFrost, wallFrostLight, terrainIce, terrainFrost, terrainWet } from './frost.js';
import { finishMap, finishColor, armWeave, finishRough, finishNormal, weaponLight, soldierLight } from './finish.js';
// 공유 유니폼과 셰이더 패치: 텍스처 배열, 자동 적설, 실내광 볼륨, 안개
import * as THREE from 'three';
import { LAYER } from '../world/layers.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const U = {
  tAlb: { value: null }, tNrm: { value: null }, tVol: { value: null }, tGround: { value: null }, tOcc: { value: null }, tHgt: { value: null }, uGround: { value: new THREE.Vector4() }, uSoil: { value: v3(0.2, 0.17, 0.14) }, uIceTone: { value: new THREE.Vector4(0.1, 0.27, 0.35, 1) }, volOrg: { value: v3() }, volSize: { value: v3(1, 1, 1) }, volOn: { value: 0 }, occHalf: { value: 100 },
  fogCol: { value: new THREE.Color(0.8, 0.86, 0.9) }, fogSun: { value: new THREE.Color(1, 0.9, 0.8) }, fogD: { value: 0.008 }, sunDir: { value: v3(0.5, 0.5, 0.5) }, uTime: { value: 0 }, snowK: { value: 1 }, wind: { value: new THREE.Vector2(1, 0.3) }, lampK: { value: 5 }, lampC: { value: v3(1, 1, 1) }, glowK: { value: 1 }, sparkle: { value: 1 }, flareP: { value: new THREE.Vector4(0, 0, 0, 0) }, flareC: { value: new THREE.Vector4(0, 0, 0, 1) },
};
const PARS_V = `
varying vec3 vWP; varying vec3 vWN;
`;
const MAIN_V = `
{ vec4 wpq = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
 wpq = instanceMatrix * wpq;
#endif
 wpq = modelMatrix * wpq; vWP = wpq.xyz; vWN = inverseTransformDirection(transformedNormal, viewMatrix); }
`;
export const FOG_GLSL = `
uniform vec3 fogCol; uniform vec3 fogSun; uniform float fogD; uniform vec3 sunDir;
vec3 applyFog(vec3 c, vec3 wp){ vec3 v = wp - cameraPosition; float d = length(v); vec3 dr = v / max(d, 1e-3); float hy = clamp((wp.y - 6.0) * 0.035, 0.0, 1.0);
 float f = 1.0 - exp(-pow(d * fogD, 1.35) * (1.0 - 0.55 * hy)); vec3 fc = mix(fogCol, fogSun, pow(max(dot(dr, sunDir), 0.0), 7.0) * 0.75); return mix(c, fc, f); }
`;
const PARS_F = `
varying vec3 vWP; varying vec3 vWN;
uniform highp sampler3D tVol; uniform vec3 volOrg; uniform vec3 volSize; uniform float volOn; uniform float lampK; uniform vec3 lampC; uniform float glowK; uniform float uTime; uniform vec4 flareP; uniform vec4 flareC;
${FOG_GLSL}
vec4 lightVol(vec3 p, vec3 n){ vec3 q = (p + n * 0.75 - volOrg) / volSize; vec4 v = texture(tVol, clamp(q, 0.0, 1.0)); vec2 e = smoothstep(vec2(0.0), vec2(0.03), q.xz) * (1.-smoothstep(vec2(.97), vec2(1.), q.xz)); float k = e.x * e.y * volOn; return mix(vec4(0.0, 0.0, 0.0, 1.0), v, k); }
vec3 perturbW(vec3 N, vec3 P, vec2 uv, vec2 nm){ vec3 dp1 = dFdx(P), dp2 = dFdy(P); vec2 d1 = dFdx(uv), d2 = dFdy(uv); vec3 a = cross(dp2, N), b = cross(N, dp1); vec3 T = a * d1.x + b * d2.x, B = a * d1.y + b * d2.y; float iv = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-14); return normalize(T * iv * nm.x + B * iv * nm.y + N * sqrt(max(0.05, 1.0 - dot(nm, nm)))); }
float h21(vec2 p){ uvec2 q = uvec2(ivec2(floor(p + 0.5))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777215.0; }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
`;
const LIGHT_END = `
#include <lights_fragment_end>
{ vec4 lv = lightVol(vWP, normalize(vWN)); reflectedLight.indirectDiffuse *= lv.a; reflectedLight.indirectSpecular *= mix(0.12, 1.0, lv.a); if (flareP.w > 0.5) { /* 조명탄 아래만 환하다 */ vec3 fd = vWP - flareP.xyz; float fa = min(1.0, 3.0 / (1.0 + dot(fd, fd) / 950.0)), fm = mix(flareC.w, 1.0, fa); reflectedLight.directDiffuse *= fm; reflectedLight.directSpecular *= fm; reflectedLight.indirectDiffuse += flareC.rgb * fa * lv.a * material.diffuseContribution; } vec3 lamp = lv.rgb * lv.rgb * lampK * lampC; reflectedLight.indirectDiffuse += lamp * material.diffuseContribution; reflectedLight.indirectSpecular += lamp * material.specularColorBlended * (1.0 - material.roughness) * 0.8; }
`;
const LIGHT_VM = `
#include <lights_fragment_end>
{ reflectedLight.indirectDiffuse *= uLv.a; reflectedLight.indirectSpecular *= mix(0.2, 1.0, uLv.a); reflectedLight.directDiffuse *= uSun; reflectedLight.directSpecular *= uSun; reflectedLight.indirectDiffuse += uLv.rgb * material.diffuseContribution; reflectedLight.indirectSpecular += uLv.rgb * material.specularColorBlended * 0.7; }
`;
const FOG_END = `
gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWP);
`;
export function bindShared(sh) { for (const k in U) sh.uniforms[k] = U[k]; }
export function patchBasic(m, o = {}) { // 캐릭터/소품 등 일반 재질
  m.fog = false; m.onBeforeCompile = (sh) => {
    bindShared(sh); if (o.uniforms) Object.assign(sh.uniforms, o.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + PARS_V + (o.pv || '')).replace('#include <fog_vertex>', MAIN_V + (o.mv || '')); if (o.begin) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.begin);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>' + PARS_F + (o.pf || '')).replace('#include <lights_fragment_end>', o.vm ? LIGHT_VM : LIGHT_END).replace('#include <fog_fragment>', (o.end || '') + (o.vm ? '' : FOG_END));
    if (o.color) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color); if (o.rough) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + o.rough); if (o.normal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal); if (o.emis) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.emis); sh.fragmentShader = f; if (o.onSh) o.onSh(sh);
  }; m.customProgramCacheKey = () => o.key || 'basic'; return m;
}
const SNOW_LIB = `
uniform highp sampler2DArray tAlb; uniform highp sampler2DArray tNrm; uniform sampler2D tOcc; uniform float occHalf; uniform float snowK; uniform float sparkle;
float exposed(vec3 p){ vec2 q = p.xz / (occHalf * 2.0) + 0.5; float o = texture(tOcc, q).r; return smoothstep(-0.42, -0.16, p.y - o); }
vec3 glint(vec3 p, vec3 V, float d){
 vec2 q = p.xz*86.;
 float id=h21(floor(q));
 float facet=smoothstep(.92,1.,id)*(1.-smoothstep(.04,.42,length(fract(q)-.5)));
 float shine=pow(max(dot(normalize(V+sunDir),normalize(vec3(id-.88,1.,h21(floor(q)+9.)-.5))),0.),14.);
 return vec3(.67,.84,1.)*facet*shine*(1.-smoothstep(1.,7.,d))*.26;
}
${winterLibrary}
`;
// 정적 월드(건물, 소품)
// fin: 마을·도심을 뺀 맵의 마감. 끄면 셰이더가 예전과 글자까지 같다
export function worldMaterial(alpha = false, fin = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: alpha ? THREE.DoubleSide : THREE.FrontSide }); m.fog = false;
  m.onBeforeCompile = (sh) => {
    bindShared(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; flat varying vec4 vA; varying vec2 vU;' + PARS_V).replace('#include <fog_vertex>', MAIN_V + 'vA = aMat; vU = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec4 vA; varying vec2 vU;' + PARS_F + SNOW_LIB + (fin ? frostPars.replace('uniform sampler2D tHgt;', 'uniform highp sampler2D tHgt;') : ''))
      .replace('#include <color_fragment>', `
 vec4 tA = texture(tAlb, vec3(vU, vA.x)); vec4 tN = texture(tNrm, vec3(vU, vA.x)); ${alpha ? 'if (tA.a < 0.45) discard;' : ''}
 vec3 gN = normalize(vWN); vec2 nmx = tN.xy * 2.0 - 1.0; vec3 wN = perturbW(gN, vWP, vU, nmx); float vd = length(vWP - cameraPosition);
 vec3 tint = vColor.rgb; float big = vn(vWP.xz * 0.35 + vWP.y * 0.21); diffuseColor.rgb = tA.rgb * tint * (0.9 + big * 0.16);
 float ex = vA.y > 0.5 ? exposed(vWP) : 0.0; float nz = vn(vWP.xz * 1.7) * 0.6 + vn(vWP.xz * 6.0 + vWP.y * 5.0) * 0.4;
 float up = gN.y + (tN.a - 0.5) * 0.25; float sk = smoothstep(0.42, 0.72, up + (nz - 0.5) * 0.45) * ex; float side = smoothstep(0.66, 1.0, nz + dot(gN.xz, -normalize(wind)) * 0.2 + (tN.a - 0.5) * 0.3) * ex * 0.42 * step(gN.y, 0.5) * step(-0.5, gN.y); sk = clamp(max(sk, side) * snowK, 0.0, 1.0); if (vA.x < 0.5) sk = 1.0;
 vec2 suv = ${fin ? '(abs(gN.y) > 0.55 ? vWP.xz : abs(gN.x) > abs(gN.z) ? vWP.zy : vWP.xy)' : 'vWP.xz'} * 0.33; vec4 sA = texture(tAlb, vec3(suv, 0.0)); vec4 sN = texture(tNrm, vec3(suv, 0.0));
 if (sk > 0.01) { diffuseColor.rgb = mix(diffuseColor.rgb, sA.rgb * mix(vec3(1.0), tint, step(vA.x, 0.5)), sk); vec3 sWN = normalize(gN + vec3(sN.x - 0.5, 0.0, 0.5 - sN.y) * 0.9); wN = normalize(mix(wN, sWN, sk)); }
 ${wallFinish}${fin ? wallFrost : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(surfaceRough, sN.b, sk);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vA.w * (1.0 - sk);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz) ' + (alpha ? '* faceDirection' : '') + ';')
      .replace('#include <emissivemap_fragment>', `float gl0 = vA.z * (1.0 - sk); totalEmissiveRadiance += tint * tint * gl0 * 5.0 * glowK; totalEmissiveRadiance += glint(vWP, normalize(cameraPosition - vWP), vd) * sk * sparkle * 1.25; ${wallLight}${fin ? wallFrostLight : ''}`)
      .replace('#include <lights_fragment_end>', LIGHT_END + ' reflectedLight.indirectDiffuse *= mix(.65+tN.a*.56,1.,sk); ').replace('#include <fog_fragment>', FOG_END);
    sh.fragmentShader = sh.fragmentShader.replace('uniform float snowK;', 'uniform float snowK; uniform vec2 wind;');
  }; m.customProgramCacheKey = () => 'world' + alpha + (fin ? 'fin' : ''); return m;
}
// 지형
export function terrainMaterial(splat, half, pit, pHalf, fin = false) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.fog = false;
  m.onBeforeCompile = (sh) => {
    bindShared(sh); sh.uniforms.tSplat = { value: splat }; sh.uniforms.sHalf = { value: half }; sh.uniforms.tPit = { value: pit }; sh.uniforms.pHalf = { value: pHalf };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + PARS_V).replace('#include <fog_vertex>', MAIN_V);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + PARS_F + SNOW_LIB + 'uniform sampler2D tSplat, tPit; uniform float sHalf, pHalf;' + (fin ? 'uniform vec2 wind;' + frostPars : ''))
      .replace('#include <color_fragment>', `
 vec3 gN = normalize(vWN); vec2 P = vWP.xz; float vd = length(vWP - cameraPosition); vec4 sp = texture(tSplat, (P + sHalf) / (sHalf * 2.0)); float nz = vn(P * 2.3) * 0.55 + vn(P * 7.1) * 0.3 + vn(P * 0.5) * 0.15;
 float ex = exposed(vWP + vec3(0.0, 0.12, 0.0));
 vec4 w = clamp((sp - (1.0 - nz) * 0.62) * 2.6 + sp * 0.5, 0.0, 1.0); float steep = (1.-smoothstep(.62,.80,gN.y+(nz-.5)*.12)); w.y = max(w.y, steep); w.w *= mix(1.0, 0.72, smoothstep(0.45, 0.8, vn(P * 0.42 + 9.0)));
 vec2 drift=vec2(vn(P*.19),vn(P.yx*.15+4.2));
 vec2 powder=P*.332+drift*.42, driftField=vec2(P.x*.064-P.y*.038,P.x*.047+P.y*.072)+drift*.12;
 vec4 a0=texture(tAlb,vec3(powder,0.)),n0=texture(tNrm,vec3(powder,0.));
 vec4 a0b=texture(tAlb,vec3(driftField,0.)),n0b=texture(tNrm,vec3(driftField,0.));
 vec3 col = mix(a0.rgb,a0b.rgb,.28) * (.918 + .145*drift.x); vec2 nm = (n0.xy - 0.5) * 1.3 + (n0b.xy - 0.5) * 1.1; float ro = n0.b; float sn = 1.0;
 if (w.x > 0.01) { vec4 a = texture(tAlb, vec3(P * 0.44, ${LAYER.packed}.0)), n = texture(tNrm, vec3(P * 0.44, ${LAYER.packed}.0)); col = mix(col, a.rgb * vec3(0.99, 1., 1.), w.x); nm = mix(nm, (n.xy - 0.5) * 2.0, w.x); ro = mix(ro, n.b, w.x); sn *= 1.0 - w.x * 0.8; }
 if (w.w > 0.01) { vec4 a = texture(tAlb, vec3(P * 0.25, ${LAYER.asphalt}.0)), n = texture(tNrm, vec3(P * 0.25, ${LAYER.asphalt}.0)); float k = w.w * smoothstep(0.1, 0.5, w.w + 0.2 - a.r * 0.3); col = mix(col, a.rgb, k); nm = mix(nm, (n.xy - 0.5) * 2.0, k); ro = mix(ro, n.b, k); sn *= 1.0 - k; }
 if(w.y>.01){
    // Vary bedding planes in world space so the cliff never tiles in a grid.
    float seam=vn(P*.078+vWP.y*.023);
    vec2 crag=vec2(P.x+P.y*.54+vWP.y*.08,vWP.y-P.y*.19+P.x*.14)+seam*2.2;
    vec2 slab=vec2(P.y-P.x*.41,vWP.y-P.x*.24)+seam*.92;
    float blends=smoothstep(.24,.77, seam+abs(gN.x)*.3-.12);
    vec4 a=texture(tAlb,vec3(crag*.176,2.)), b=texture(tAlb,vec3(slab*.076,2.));
    vec4 n=texture(tNrm,vec3(crag*.176,2.)), r=texture(tNrm,vec3(slab*.076,2.));
    vec3 mineral=mix(a.rgb,b.rgb,blends)*mix(vec3(.31,.36,.39),vec3(.68,.64,.59),seam);
    float rim=smoothstep(.55,.81,gN.y+.46*(seam-.44)+.33*(nz-.5)+.17*(r.a-.5));
    col=mix(col,mix(mineral,a0b.rgb,rim*.88),w.y);
    nm=mix(nm,(mix(n.xy,r.xy,blends)-.5)*1.72,w.y);ro=mix(ro,.84,w.y);sn*=1.-w.y;
 }
 ${fin ? terrainIce : `float iceK = clamp(sp.z * 2.0 - 0.5 + (nz - 0.5) * 0.6, 0.0, 1.0); if (iceK > 0.01) { vec4 a = texture(tAlb, vec3(P * 0.16, ${LAYER.ice}.0)), n = texture(tNrm, vec3(P * 0.16, ${LAYER.ice}.0)); float dust = smoothstep(0.52, 0.78, vn(P * 0.55 + 3.0) * 0.7 + vn(P * 3.0) * 0.3); vec3 ic = mix(a.rgb * vec3(0.40, 0.57, 0.67), a0.rgb, dust); col = mix(col, ic, iceK); nm = mix(nm, (n.xy - 0.5) * 0.6, iceK * (1.0 - dust)); ro = mix(ro, mix(0.07 + n.b * 0.12, 0.75, dust), iceK); sn *= 1.0 - iceK * (1.0 - dust); }`}${fin ? terrainFrost : ''}
 float pit = texture(tPit, (P + pHalf) / (pHalf * 2.0)).r; if (pit > 0.004) { float pn = vn(P * 2.7) * 0.5 + vn(P * 8.3) * 0.32 + vn(P * 21.0) * 0.18, pe = smoothstep(0.16, 0.5, pit * 1.5 + (pn - 0.5) * 1.1 - 0.18), co = smoothstep(0.9, 1.0, pit + (pn - 0.5) * 0.12); vec4 a = texture(tAlb, vec3(P * 0.93, ${LAYER.rock}.0)), n = texture(tNrm, vec3(P * 0.93, ${LAYER.rock}.0)); vec3 so = mix(vec3(0.165, 0.125, 0.095), vec3(0.062, 0.054, 0.05), co * 0.75) * (0.62 + a.r * 0.5) * (0.62 + pn * 0.86); float lump = smoothstep(0.55, 0.85, vn(P * 5.1 + 4.0) * 0.6 + vn(P * 17.0) * 0.4); so = mix(so, vec3(0.55, 0.58, 0.62), lump * 0.35 * (1.0 - co)); col = mix(col, so, pe); nm = mix(nm, (n.xy - 0.5) * 1.5 + vec2(vn(P * 9.0 + 0.2) - vn(P * 9.0 - 0.2), vn(P * 9.0 + vec2(0.2, -0.2)) - vn(P * 9.0 - vec2(0.2, -0.2))) * 0.9, pe); ro = mix(ro, 0.95, pe); sn *= 1.0 - pe; ex = max(ex, pe); }
 ${groundFinish}
 col = mix(col * vec3(0.42, 0.38, 0.35), col, mix(0.35, 1.0, ex)); diffuseColor.rgb = col; vec3 wN = normalize(gN + vec3(nm.x, 0.0, -nm.y));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ro;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glint(vWP, normalize(cameraPosition - vWP), vd) * sn * sparkle * 1.2; ' + (fin ? terrainWet : 'if(ro<.63 && vd<56.) totalEmissiveRadiance+=wetLight(vWP,wN,ro)*(1.-contact)*(1.-smoothstep(39.,56.,vd));'))
      .replace('#include <lights_fragment_end>', LIGHT_END).replace('#include <fog_fragment>', FOG_END);
  }; m.customProgramCacheKey = () => 'terrain' + (fin ? 'fin' : ''); return m;
}
// 병사/무기: 정점 속성 aMat = (거칠기, 금속, 발광, 무늬)
const CAMO = `
vec3 camoCol(vec3 c, float id, vec3 p){ if (id < 0.5) return c; vec2 q = p.xy * 9.0 + p.z * 5.0; float a = vn(q) * 0.6 + vn(q * 2.3 + 4.0) * 0.4, l = dot(c, vec3(0.33));
 if (id < 1.5) return mix(mix(vec3(0.82, 0.86, 0.9), vec3(0.42, 0.5, 0.57), smoothstep(0.5, 0.54, a)), vec3(0.12, 0.15, 0.18), smoothstep(0.66, 0.69, a));
 if (id < 2.5) { float s = vn(vec2(p.z * 7.0, p.y * 46.0)); return mix(vec3(0.86, 0.85, 0.8), vec3(0.07, 0.07, 0.08), smoothstep(0.64, 0.7, s)); }
 if (id < 3.5) { float t = p.z * 3.0 + p.y * 2.0 + a * 2.2 + uTime * 0.22; float b = pow(0.5 + 0.5 * sin(t * 3.1), 2.0); vec3 k = mix(vec3(0.03, 0.5, 0.36), vec3(0.24, 0.13, 0.55), 0.5 + 0.5 * sin(t * 1.25 + 0.6)); return mix(vec3(0.012, 0.03, 0.07), k, b * 0.85); }
 if (id < 4.5) { float r = 1.0 - abs(a * 2.0 - 1.0), t = smoothstep(0.84, 0.98, r); return mix(vec3(0.05, 0.045, 0.045) * (0.7 + a), vec3(1.0, 0.27, 0.03), t); }
 return vec3(1.0, 0.56, 0.12) * (0.75 + a * 0.4); }
`;
export const VMU = { uLv: { value: new THREE.Vector4(0, 0, 0, 1) }, uSun: { value: 1 } };
export function skinMaterial(o = {}) {
  if (!o.kit && !o.vm) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }); const un = { uCamo: { value: 0 }, uSnow: { value: 0 }, uAmb: { value: 1 }, uFlash: { value: 0 }, uLv: VMU.uLv, uSun: VMU.uSun, ...(o.uniforms || {}) }; m.userData.u = un;
  patchBasic(m, { vm: o.vm, key: 'skin' + (o.vm ? 1 : 0), uniforms: un, pv: 'attribute vec4 aMat; flat varying vec4 vA; varying vec3 vOP;', mv: 'vA = aMat; vOP = position;', pf: 'flat varying vec4 vA; varying vec3 vOP; uniform float uCamo; uniform float uSnow; uniform float uAmb; uniform float uFlash; uniform vec4 uLv; uniform float uSun;' + CAMO,
    color: `float fz = vn(vOP.xy * 60.0 + vOP.z * 47.0), fz2 = vn(vOP.zy * 130.0 + vOP.x * 90.0); diffuseColor.rgb *= 0.88 + fz * 0.14 + fz2 * 0.08; float cm = step(0.5, vA.w); diffuseColor.rgb = mix(diffuseColor.rgb, camoCol(diffuseColor.rgb, uCamo, vOP), cm * step(0.5, uCamo)); float sn = uSnow * smoothstep(0.35, 0.8, normalize(vWN).y + (fz - 0.5) * 0.9); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.98), sn);`,
    rough: 'roughnessFactor = clamp(vA.x + (fz - 0.5) * 0.22 * step(vA.x, 0.7), 0.05, 1.0); metalnessFactor = vA.y * (1.0 - sn); if (uCamo > 4.5 && vA.w > 0.5) { metalnessFactor = 0.92; roughnessFactor = 0.2 + fz * 0.16; }', emis: (o.vm ? '' : 'float rm = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); totalEmissiveRadiance += (diffuseColor.rgb * 0.5 + vec3(0.02, 0.022, 0.026)) * (0.1 + rm * rm * rm * 0.75);') + 'totalEmissiveRadiance += vColor.rgb * vA.z * 6.0; if (uCamo > 3.5 && uCamo < 4.5 && vA.w > 0.5) totalEmissiveRadiance += vec3(1.0, 0.22, 0.02) * smoothstep(0.35, 0.9, diffuseColor.r) * (0.5 + 0.4 * sin(uTime * 2.0 + vOP.z * 12.0));' }); return m;
  }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }); const un = { tFinish: {value: finishMap()}, uCamo: { value: 0 }, uSnow: { value: 0 }, uAmb: { value: 1 }, uFlash: { value: 0 }, uLv: VMU.uLv, uSun: VMU.uSun, ...(o.uniforms || {}) }; m.userData.u = un;
  patchBasic(m, { vm: o.vm, key: 'kit' + (o.vm ? 1 : 0), uniforms: un, pv: 'attribute vec4 aMat; flat varying vec4 vA; varying vec3 vOP;', mv: 'vA = aMat; vOP = position;', pf: 'flat varying vec4 vA; varying vec3 vOP; uniform sampler2D tFinish; uniform float uCamo; uniform float uSnow; uniform float uAmb; uniform float uFlash; uniform vec4 uLv; uniform float uSun;' + CAMO,
    color: finishColor + (o.vm ? armWeave : ''),
    rough: finishRough,
    normal: finishNormal,
    emis: (o.vm ? weaponLight : soldierLight) + 'totalEmissiveRadiance += vColor.rgb * vA.z * 6.0; if (uCamo > 3.5 && uCamo < 4.5 && paint > 0.5) totalEmissiveRadiance += vec3(1.0, 0.22, 0.02) * smoothstep(0.35, 0.9, diffuseColor.r) * (0.5 + 0.4 * sin(uTime * 2.0 + vOP.z * 12.0));' }); return m;
}
