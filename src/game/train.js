// 맵 바깥 선로를 지나가는 제설 열차(연출용, 충돌 없음)
import * as THREE from 'three';
import { G, ev } from '../core/g.js';
import { vr } from '../core/rng.js';
import { Parts, toGeo } from './gunmodels.js';
import { skinMaterial } from '../engine/materials.js';
const m = (c, r = 0.6, k = 0.2, e = 0) => [c, r, k, e, 0];
function build() {
  const g = new Parts(), RED = m(0xa8321f, 0.45, 0.3), CR = m(0xe8dcc0, 0.5), DK = m(0x1d2023, 0.7, 0.4), GL = m(0xffdf9a, 0.4, 0, 2.6), SN = m(0xf2f6fa, 0.95, 0), YE = m(0xe0a52b, 0.5, 0.2), ST = m(0x6a645e, 0.4, 0.9);
  const wheels = (z, L) => { for (const s of [-1, 1]) for (const q of [-L / 2 + 1.4, -L / 2 + 2.8, L / 2 - 2.8, L / 2 - 1.4]) g.cyl(ST, 0.46, z + q, s * 0.72 - 0.06, s * 0.72 + 0.06, 0.46, { ax: 'x', n: 14 }); g.box(DK, 0, 0.75, z, 1.6, 0.4, L - 0.4, { b: 0.03 }); };
  // 회전 날개가 달린 제설 기관차 (앞이 -z)
  g.box(YE, 0, 1.6, -8.1, 3.6, 2.9, 0.5, { b: 0.1 }); g.box(YE, 0, 0.7, -8.9, 3.7, 0.9, 1.3, { b: 0.1, rx: 0.5 }); wheels(-1, 14); g.box(RED, 0, 2.2, -1, 2.8, 2.5, 13.4, { b: 0.25 }); g.box(RED, 0, 3.6, -5.2, 2.9, 1.1, 3.4, { b: 0.2 }); for (const s of [-1, 1]) { g.box(CR, s * 1.41, 1.9, -1, 0.03, 0.4, 13.2, { b: 0.01 }); g.box(GL, s * 1.46, 3.6, -5.2, 0.03, 0.6, 2.3, { b: 0.01 }); g.box(GL, s * 0.8, 3.65, -6.93, 0.9, 0.55, 0.04, { b: 0.01 }); g.box(GL, s * 0.95, 2.7, -8.4, 0.4, 0.4, 0.1, { b: 0.05 }); for (let i = 0; i < 6; i++) g.box(DK, s * 1.42, 2.7, -2.4 + i * 1.3, 0.03, 0.7, 0.9, { b: 0.01 }); } g.cyl(DK, 0, 1, 3.4, 4.2, 0.3, { ax: 'y', n: 12 }); g.box(SN, 0, 3.52, 2, 2.5, 0.16, 7, { b: 0.07 }); g.box(SN, 0, 4.22, -5.2, 2.8, 0.16, 3.3, { b: 0.07 });
  const C = [0x2f5f7f, 0x7d4a3a, 0x6d7a44, 0xb98a35, 0x74808a, 0x2f5f7f]; for (let i = 0; i < 6; i++) { const z = 14 + i * 13.2, q = m(C[i], 0.7, 0.05); wheels(z, 12); if (i === 1 || i === 4) { g.cyl(q, 0, 2.45, z - 5.6, z + 5.6, 1.4, { n: 18 }); for (const e of [-4, 0, 4]) g.cyl(DK, 0, 2.45, z + e - 0.1, z + e + 0.1, 1.43, { n: 18 }); g.box(SN, 0, 3.84, z, 1.5, 0.18, 10.6, { b: 0.08 }); } else { g.box(q, 0, 2.45, z, 2.9, 2.9, 12, { b: 0.06 }); for (const s of [-1, 1]) { g.box(DK, s * 1.46, 2.4, z, 0.04, 2.5, 2.6, { b: 0.01 }); for (let k = 0; k < 7; k++) g.box(m((C[i] >> 1) & 0x7f7f7f, 0.7), s * 1.47, 2.45, z - 5.8 + k * 1.93, 0.05, 2.9, 0.1, { b: 0.01 }); if (i === 5) for (let k = 0; k < 4; k++) g.box(GL, s * 1.48, 2.7, z - 4.5 + k * 3, 0.05, 0.7, 1.1, { b: 0.01 }); } g.box(SN, 0, 3.98, z, 2.8, 0.2, 11.8, { b: 0.09 }); } } return toGeo(g.get('body'));
}
export class Train {
  constructor(scene, o) { this.o = o; this.scene = scene; this.mesh = new THREE.Mesh(build(), skinMaterial({})); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.rotation.y = -Math.PI / 2; this.mesh.visible = false; scene.add(this.mesh); this.t = o.first; this.x = null; }
  update(dt, fx, au) {
    const o = this.o; if (this.x === null) { this.t -= dt; if (this.t > 0) return; this.x = -o.x; this.mesh.visible = true; this.horn = 0; ev.emit('train'); }
    this.x += o.v * dt; const y = G.world.height(Math.max(-110, Math.min(110, this.x)), o.z) + 0.1; this.mesh.position.set(this.x, y, o.z); if (this.horn < 2 && this.x > (this.horn ? 10 : -95)) { this.horn++; au.play('horn', { x: this.x, y: 3, z: o.z, vol: 1.1, ref: 30, max: 260, air: 90, rev: 0.6 }); }
    this.ct = (this.ct || 0) - dt; if (this.ct <= 0) { this.ct = 0.42; const cx = Math.max(this.x - 85, Math.min(this.x, au.L ? au.L.x : 0)); au.play('clack', { x: cx, y: 0.5, z: o.z, vol: 0.9, jit: 0.05, ref: 14, max: 130, air: 60, occ: true }); }
    if (vr.chance(dt * 40)) for (const s of [-1, 1]) fx.puff(this.x + 9, y + 1.4, o.z + s * 2.2, 1, { vx: 6, vz: s * 7, vy: 3, sp: 1.6, l: 1.8, s0: 0.7, s1: 2.6, a: 0.6, col: [1, 1, 1], w: 0.5, fi: 0.1, drag: 0.8 }); if (vr.chance(dt * 14)) fx.puff(this.x - 3, y + 4.6, o.z, 1, { vx: 5, vy: 2, sp: 0.4, l: 3.4, s0: 0.5, s1: 2.6, a: 0.4, col: [0.45, 0.45, 0.48], w: 0.4, fi: 0.1, drag: 0.5 });
    if (this.x > o.x + 90) { this.x = null; this.t = o.gap; this.mesh.visible = false; }
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
