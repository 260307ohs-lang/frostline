// 세션: 맵/뷰 로딩, 매치 진행, 카메라, 1인칭/3인칭 뷰를 하나로 묶는다
import * as THREE from 'three';
import { G, ev } from '../core/g.js';
import { clamp01, damp, lerp, smooth, wrapPi, clamp, DEG } from '../core/math.js';
import { vr } from '../core/rng.js';
import { MASK, RayHit } from '../engine/physics.js';
import { U } from '../engine/materials.js';
import { loadMap, MAPS } from '../world/load.js';
import { buildView, sampleVol } from '../world/view.js';
import { Match } from './match.js';
import { CharView, Corpses } from './charview.js';
import { ViewModel } from './viewmodel.js';
import { Controller } from './player.js';
import { AutoPilot } from './auto.js';
import { FX } from '../engine/fx.js';
import { Train } from './train.js';
import { Replay } from './replay.js';
import { FlareView } from './forceview.js';
import { OpView } from './opview.js';
import { Posts } from './banner.js';
import { Film } from './film.js';
const lv = [0, 0, 0, 1], rh = new RayHit(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
export const vfov = (h) => (2 * Math.atan(Math.tan((h * DEG) / 2) / (16 / 9))) / DEG;
export class Session {
  constructor(R, inp, audio, set) {
    this.R = R; this.inp = inp; this.au = audio; this.set = set; this.fx = new FX(R); this.vm = new ViewModel(R); this.vm.setTex(this.fx.tex); this.fx.vm = this.vm; this.vm.au = audio; this.ctl = new Controller(inp, set); this.auto = new AutoPilot(inp, this.ctl); this.state = 'none'; this.chars = []; this.cor = new Corpses(R.scene, 14); this.ts = 1; this.t = 0; this.camRoll = 0; this.deadT = 0; this.camP = new THREE.Vector3(); this.perf = { sim: 0, view: 0, draw: 0 }; this.sunV = 1; this.menuCam = 0; this.rp = new Replay(this); this.op = new OpView(this); this.posts = new Posts(R.scene); this.fv = new FlareView(this); this.cine = new Film(this); this.hook();
  }
  async load(id, onP = () => {}) {
    if (this.L && this.L.def.id === id) { this.V.restore(); return; } if (this.V) this.V.dispose(); this.clearMatch(); this.fx.reset(); const L = await loadMap(id, 'frostline', onP); this.L = G.mapL = L; this.V = await buildView(L, this.R.scene, this.R.r, onP); this.fx.sky = this.V.sky; L.kit.chunks = new Map(); this.R.theme(L.def.sky); this.fx.theme(L.def.sky, this.R.q.snow); G.map = L.def; G.world = L.world; G.nav = L.nav; this.minimap = null; if (this.train) { this.train.dispose(); this.train = null; } if (L.def.train) this.train = new Train(this.R.scene, L.def.train); if (L.def.amb) this.au.need(); await onP(0.95, '조준경 닦는 중'); await this.warm();
  }
  async warm() { // 첫 프레임 끊김을 없애기 위해 셰이더를 미리 컴파일
    const R = this.R; R.vs.environment = R.scene.environment; R.vs.environmentIntensity = R.scene.environmentIntensity; try { await R.r.compileAsync(R.scene, R.cam); await R.r.compileAsync(R.vs, R.vcam); await R.prime(); } catch (e) { /* 무시 */ }
  }
  clearMatch() { this.cine.stop(); this.cine.fin = false; this.rp.clear(); this.op.clear(); this.posts.clear(); this.fv.clear(); this.spec = null; for (const c of this.chars) c.dispose(); this.chars = []; this.cor.clear(); if (this.auto.on) this.auto.detach(); this.match = null; G.match = null; G.soldiers = []; G.player = null; G.mode = null; }
  begin(o) {
    this.clearMatch(); this.V.restore(); this.fx.reset(); this.o = o; const m = (this.match = new Match(o)); this.chars = G.soldiers.map((s) => { const c = new CharView(this.R.scene, s); s.view = c; if (s.isPlayer) this.pv = c; return c; }); this.pv.mesh.material = shadowOnly; this.pv.ghost = shadowOnly; this.state = 'deploy'; this.ts = 1; this.deadT = 0; this.fx.on = true; this.au.on = true; this.third = false; this.shotsFrom = []; this.hurtDir = []; this.op.begin(m.mode); this.posts.begin(m.mode); ev.emit('matchStart', m); return m;
  }
  spawn(lo, opt) { this.rp.clear(); this.spec = null; const s = this.match.spawnPlayer(lo, opt); this.ctl.attach(s); this.vm.attach(s); this.state = 'play'; this.setThird(false); this.R.fx.dead = 0; if (this.wantAuto && !this.auto.on) { this.auto.o.seed = this.o.seed; this.auto.attach(s); this.auto.b.onSpawn(); } return s; }
  setThird(v) { this.third = v; this.fx.third = v; this.au.third = v; }
  hook() {
    ev.on('kill', (v, k, info) => { if (!v.view) return; if (this.rp.on) return this.cor.spawn(v.view, info); if (v.isPlayer) { v.view.mesh.visible = true; v.view.pose(0.001); } const co = this.cor.spawn(v.view, info); if (v.isPlayer) { this.cor.keep = co; this.state = 'dead'; this.deadT = 0; this.killT = G.time; this.rpDone = false; this.killer = k; this.killInfo = info; this.camP.copy(this.R.cam.position); this.dy = this.ctl.yaw; this.dp = this.ctl.pitch; this.setThird(true); this.au.heartOn = false; } });
    ev.on('hurt', (v, a, src) => { if (!v.isPlayer) return; this.R.fx.hurt = Math.min(1.2, this.R.fx.hurt + a / 45); this.kick = (this.kick || 0) + Math.min(1, a / 50); if (src && src !== v) this.hurtDir.push({ x: src.pos.x, z: src.pos.z, t: 1.4, a }); });
    ev.on('flashed', (s, k) => { if (s.isPlayer) this.R.fx.flash = Math.max(this.R.fx.flash, 0.6 + k); }); ev.on('matchEnd', () => { this.endT = 0; if (this.match) this.ts = 0.3; });
  }
  sim(dt) { // 고정/가변 스텝 하나
    const s = G.player; if (this.cine.on && ((this.cine.kind === 'tale' && !G.mode.S) || this.cine.freeze)) return; /* 이야기 장면과 총돌격 영상 동안에는 전투가 기다린다 */ if (this.state === 'play' && s.alive) { if (this.cine.on) { const c = s.cmd; c.mx = c.mz = 0; c.fire = c.ads = c.sprint = c.jump = c.melee = c.nade = false; } else this.ctl.update(dt); } this.match.step(dt);
  }
  frame(dt, draw = true) {
    const R = this.R; this.t += dt; const t0 = performance.now(); U.uTime.value += dt; if (this.train) this.train.update(this.paused ? 0 : dt * this.ts, this.fx, this.au); if (this.V && this.V.tick) this.V.tick(U.uTime.value); this.ambient(this.paused ? 0 : dt); if (this.state === 'menu' || !this.match) { this.menuFrame(dt); if (this.showVM) this.vmPose(); if (draw) R.render(!!this.showVM); return; }
    if (this.match.over) { if (!this.paused) this.endT += dt; this.ts = this.cine.on ? 1 : this.endT < 1.6 ? 0.3 : damp(this.ts, 0.8, 3, dt); if ((this.op.on || (this.tale && this.tale.m)) && this.set.cine !== false && this.endT > 1.5 && !this.cine.on && !this.cine.fin && !this.paused) { this.R.fx.dead = 0; this.cine.play('end', { win: this.match.winner === G.player.team }); } }
    const sd = dt * this.ts, n = Math.max(1, Math.ceil(sd / (1 / 42))); if (!this.paused) for (let i = 0; i < n; i++) { this.sim(sd / n); this.inp.endFrame(); } else this.inp.endFrame(); const t1 = performance.now(); if (!this.paused) this.rp.record(); this.visual(this.paused ? 0.0001 : sd); const t2 = performance.now(); if (this.showVM) this.vmPose(); if (draw) R.render(this.showVM || !this.cine.on && (this.rp.on || (this.state === 'play' && G.player.alive)) && !this.hideVM); const t3 = performance.now(), P = this.perf; P.sim = lerp(P.sim, t1 - t0, 0.1); P.view = lerp(P.view, t2 - t1, 0.1); P.draw = lerp(P.draw, t3 - t2, 0.1);
  }
  visual(dt) {
    const s = G.player, R = this.R, cam = R.cam, F = R.fx, set = this.set; const k = clamp01(dt * 60);
    if (this.rp.on && (this.match.over || (!this.paused && !this.rp.step(dt)))) { this.rp.stop(); this.rpDone = true; }
    if (this.cine.on) { this.vm.scoped = false; this.au.heartOn = this.au.muf = false; this.cine.update(dt, cam, F); return this.after(dt, k); }
    if (this.rp.on) {
      const g = this.rp.gh[this.rp.ki]; dt *= this.rp.rate; this.deadT += dt; this.au.mute = false; this.fpv(g, dt, this.rp.mdx, this.rp.mdy); this.au.mute = true; F.scope = this.vm.scoped ? 1 : 0; F.scopeR = 0.43; for (const q of ['supp', 'lowhp', 'frost', 'snow', 'blur', 'dead']) F[q] = 0; this.au.heartOn = this.au.muf = false;
    } else if (this.state === 'play') {
      this.fpv(s, dt, this.ctl.mdx, this.ctl.mdy); F.scope = this.vm.scoped ? 1 : 0; F.scopeR = 0.43; F.supp = clamp01(s.supp * 0.75) * 0.9; const low = clamp01((45 - s.hp) / 45); F.lowhp = damp(F.lowhp, low, 5, dt); F.frost = damp(F.frost, low * 0.75, 2.5, dt); F.snow = s.snowed; F.dead = damp(F.dead, 0, 8, dt); this.au.heartOn = s.hp < 34 && s.alive; this.au.muf = s.hp < 22 && !this.match.over; F.blur = 0;
    } else if (this.state === 'dead' && this.spec) this.watch(dt);
    else if (this.state === 'dead') {
      this.deadCam(dt);
    } else if (this.state === 'deploy') this.mapCam(dt); else if (this.state === 'brief') { const p = this.brief ? this.brief.p : 0; if (this.op.on) this.op.fly(dt, cam, p, F); else this.sweep(cam, p, F); }
    this.after(dt, k);
  }
  // 1인칭 카메라와 손에 든 총. 플레이어와 킬캠이 같이 쓴다
  fpv(s, dt, mdx, mdy) {
      const R = this.R, cam = R.cam, set = this.set, e = s.eye(V), W = s.wep, z = W ? W.s.zoom : 1, a = smooth(0, 1, s.ads), b = this.vm.bob, bA = this.vm.bobA * set.bob * (1 - a * 0.85); cam.position.set(e.x, e.y, e.z); const cr = Math.cos(s.yaw), sr = Math.sin(s.yaw), bx = Math.sin(b) * 0.013 * bA, by = -Math.abs(Math.cos(b)) * 0.02 * bA; cam.position.x += cr * bx; cam.position.z -= sr * bx; cam.position.y += by + this.vm.ly.x * 0.03 * set.bob;
      const side = (s.vel.x * cr - s.vel.z * sr) / 7; this.camRoll = damp(this.camRoll, -s.lean * 0.13 * (1 - s.proneF) - side * 0.016 - (s.slideT > 0 ? 0.05 : 0), 10, dt); this.kick = damp(this.kick || 0, 0, 9, dt); const sh = this.fx.shake ** 2 * 0.045 + (G.time - s.lastShot < 0.07 ? 0.0009 : 0), sx = (vr.next() - 0.5) * sh, sy = (vr.next() - 0.5) * sh; const vz = s.vault ? Math.sin(clamp01(s.vault.t / s.vault.d) * Math.PI) : 0; cam.rotation.set(clamp(s.pitch + s.kp + sx + this.kick * 0.03 - vz * 0.09 + this.vm.cp.x * set.bob, -1.55, 1.55), s.yaw + s.ky + sy, this.camRoll + Math.sin(b) * 0.0032 * bA + sx + vz * 0.05 + this.vm.cr.x * set.bob);
      const bf = vfov(set.fov + (s.sprintF * 5 + (s.slideT > 0 ? 4 : 0)) * (1 - a)), zf = (2 * Math.atan(Math.tan((bf * DEG) / 2) / lerp(1, z, a))) / DEG; cam.fov = zf; cam.updateProjectionMatrix(); const vf = lerp(58, 47, a); if (Math.abs(R.vcam.fov - vf) > 0.01) { R.vcam.fov = vf; R.vcam.updateProjectionMatrix(); }
      this.vm.update(Math.max(dt, 1e-4), mdx, mdy, cam);
  }
  // 쓰러진 뒤: 내 병사를 뒤에서 비추며 상대 쪽을 본다
  deadCam(dt) {
      const s = G.player, R = this.R, cam = R.cam, F = R.fx; this.deadT += dt; const t = this.deadT, K = this.killer, c = this.cor.keep || this.cor.pool[(this.cor.i + this.cor.n - 1) % this.cor.n]; const h = V.copy(c.J[0]); let yaw = this.dy; if (K && K !== s) yaw = Math.atan2(-(K.pos.x - h.x), -(K.pos.z - h.z)); this.dy += wrapPi(yaw - this.dy) * (1 - Math.exp(-3.4 * dt)); const d = lerp(0.6, 3.6, smooth(0, 1.1, t)); const fx = -Math.sin(this.dy), fz = -Math.cos(this.dy); V2.set(-fx, 0.42, -fz).normalize(); const m = G.world.raycast(h.x, h.y + 0.5, h.z, V2.x, V2.y, V2.z, d, MASK.MOVE, rh) ? Math.max(0.5, rh.t - 0.25) : d; const T = V2.multiplyScalar(m).add(h); T.y += 0.5; const gy = G.world.height(T.x, T.z) + 0.4; if (T.y < gy) T.y = gy; cam.position.lerp(T, 1 - Math.exp(-5 * dt)); this.dp = damp(this.dp, -0.24, 3, dt); cam.rotation.set(this.dp, this.dy, 0.02); cam.fov = damp(cam.fov, 52, 4, dt); cam.updateProjectionMatrix(); F.dead = damp(F.dead, 1, 3, dt); F.scope = 0; F.lowhp = F.frost = F.supp = 0; F.snow = 0; this.vm.scoped = false; this.au.muf = t < 1.4;
  }
  // 재투입할 수 없을 때 살아 있는 아군을 따라다닌다
  friends() { return G.soldiers.filter((q) => q.team === G.player.team && q.alive && !q.isPlayer); }
  specNext(d = 1) { const L = this.friends(); if (!L.length) { this.spec = null; return; } const i = L.indexOf(this.spec); this.spec = L[(i + d + L.length) % L.length]; this.specI = 0; }
  watch(dt) {
    let q = this.spec; if (!q.alive) { this.specNext(); q = this.spec; if (!q) return this.deadCam(dt); } this.deadT += dt; const cam = this.R.cam, F = this.R.fx; if (!this.specI) { this.specI = 1; this.sy = q.yaw; this.sp = q.pitch; F.fade = 1; V2.set(1e9, 0, 0); } this.sy += wrapPi(q.yaw - this.sy) * (1 - Math.exp(-7 * dt)); this.sp = damp(this.sp, q.pitch * 0.6 - 0.1, 6, dt); const cp = Math.cos(this.sp), bx = Math.sin(this.sy) * cp, by = -Math.sin(this.sp), bz = Math.cos(this.sy) * cp, ox = q.pos.x + Math.cos(this.sy) * 0.45, oy = q.pos.y + q.eyeH + 0.22, oz = q.pos.z - Math.sin(this.sy) * 0.45; const m = G.world.raycast(q.pos.x, oy, q.pos.z, bx, by, bz, 2.7, MASK.MOVE, rh) ? Math.max(0.35, rh.t - 0.25) : 2.7; V.set(ox + bx * m, oy + by * m, oz + bz * m); if (V.distanceTo(cam.position) > 8) cam.position.copy(V); else cam.position.lerp(V, 1 - Math.exp(-16 * dt)); cam.rotation.set(this.sp, this.sy, 0); cam.fov = damp(cam.fov, 58, 6, dt); cam.updateProjectionMatrix(); F.dead = damp(F.dead, 0, 4, dt); F.scope = F.lowhp = F.frost = F.supp = F.snow = 0; this.vm.scoped = false; this.au.muf = false;
  }
  after(dt, k) {
    const s = G.player, R = this.R, cam = R.cam, F = R.fx;
    F.hurt = damp(F.hurt, 0, 3.4, dt); if (s && s.blind > 0.4) F.flash = Math.max(F.flash, Math.min(1, s.blind * 0.8)); F.flash = Math.max(0, F.flash - dt * 0.8); F.fade = damp(F.fade, this.fade || 0, 10, dt); for (let i = this.hurtDir.length - 1; i >= 0; i--) if ((this.hurtDir[i].t -= dt) <= 0) this.hurtDir.splice(i, 1);
    cam.updateMatrixWorld(); const c = cam.position; sampleVol(this.L, c.x, c.y, c.z, lv); { const q = U.lampC.value; lv[0] *= q.x; lv[1] *= q.y; lv[2] *= q.z; } const sd = this.R.litDir || U.sunDir.value, sv = lv[3] > 0.08 && !G.world.blocked(c.x, c.y, c.z, c.x + sd.x * 60, c.y + sd.y * 60, c.z + sd.z * 60, MASK.SIGHT) ? 1 : 0; this.sunV = damp(this.sunV, sv, 9, dt); this.lvS = this.lvS || lv.slice(); for (let i = 0; i < 4; i++) this.lvS[i] = damp(this.lvS[i], lv[i], 8, dt); R.setVMLight(this.lvS, this.sunV); this.au.ind = damp(this.au.ind, 1 - clamp01(this.lvS[3] * 1.6), 4, dt);
    for (const v of this.chars) { if (!this.rp.on) v.hidden = this.cine.on && !v.s.chute; v.update(dt, cam); } this.cor.update(dt); this.op.update(dt); this.posts.update(dt); this.fv.update(dt); this.fx.update(dt * (this.cine.on ? this.cine.rate : 1), cam); this.au.listen(cam, Math.max(dt, 1e-4)); this.ctl.mdx = damp(this.ctl.mdx, 0, 26, Math.max(dt, 1 / 240)); this.ctl.mdy = damp(this.ctl.mdy, 0, 26, Math.max(dt, 1 / 240)); this.tags(dt); void k;
  }
  tags(dt) { // 인식표 회수 모드의 떠 있는 표
    const M = G.mode; if (!M || !M.tags) { if (this.tagM) for (const m of this.tagM.values()) m.visible = false; return; } this.tagM = this.tagM || new Map(); const seen = new Set(); for (const g of M.tags) { seen.add(g.id); let m = this.tagM.get(g.id); if (!m) { m = new THREE.Mesh(tagGeo, g.team === 0 ? tagB : tagO); m.castShadow = true; this.R.scene.add(m); this.tagM.set(g.id, m); } m.position.set(g.x, g.y + 0.35 + Math.sin(this.t * 2.4 + g.id) * 0.08, g.z); m.rotation.y += dt * 2.2; } for (const [id, m] of this.tagM) if (!seen.has(id)) { this.R.scene.remove(m); this.tagM.delete(id); }
  }
  // 맵마다 정해 둔 자리에서 나는 소리(오르골, 파도, 종소리…)
  ambient(dt) {
    const A = this.L && this.L.def.amb; if (!A || !dt || !this.au.ready) return; this.au.need(); if (this.ambL !== this.L) { this.ambL = this.L; this.ambT = A.map((a, i) => 1.5 + i * 1.7); }
    A.forEach((a, i) => { if ((this.ambT[i] -= dt) > 0) return; const e = a.every || [14, 14]; this.ambT[i] = e[0] + Math.random() * (e[1] - e[0]); const p = a.at ? a.at[(Math.random() * a.at.length) | 0] : [a.x, a.y, a.z]; const nm = Array.isArray(a.n) ? a.n[(a.k = ((a.k || 0) + 1) % a.n.length)] : a.n; this.au.play(nm, { x: p[0], y: p[1], z: p[2], vol: a.vol || 0.4, ref: a.ref || 6, max: a.max || 60, jit: a.jit || 0, rate: a.rate || 1, rev: a.rev === undefined ? 0.2 : a.rev }); });
  }
  mapCam(dt) { const s = this.L.def, c = this.R.cam; this.dc = (this.dc || 0) + dt; if (s.over) { const o = s.over, w = Math.sin(this.dc * 0.16) * (o.d || 2); V.set(o.p[0] + w, o.p[1], o.p[2]); c.position.lerp(V, this.dcI ? 1 - Math.exp(-2.4 * dt) : 1); this.dcI = 1; const X = c.position.x - o.t[0], Y = o.t[1] - c.position.y, Zz = c.position.z - o.t[2]; c.rotation.set(Math.atan2(Y, Math.hypot(X, Zz)), Math.atan2(X, Zz), 0); c.fov = o.fov || 62; c.updateProjectionMatrix(); this.R.fx.scope = 0; for (const k of ['dead', 'lowhp', 'frost', 'supp', 'snow', 'hurt']) this.R.fx[k] = damp(this.R.fx[k], 0, 6, dt); return; } const Q = this.match && this.match.mode, Z = (Q && Q.base ? Q.base(0) : s.spawns[0])[0], a = Math.atan2(Z.x, Z.z) + Math.sin(this.dc * 0.12) * 0.25; const r = Math.min(s.bx, s.bz) * 0.95; V.set(Math.sin(a) * r, 46, Math.cos(a) * r); c.position.lerp(V, this.dcI ? 1 - Math.exp(-2.4 * dt) : 1); this.dcI = 1; c.rotation.set(-0.72, a, 0); c.fov = 52; c.updateProjectionMatrix(); this.R.fx.scope = 0; for (const k of ['dead', 'lowhp', 'frost', 'supp', 'snow', 'hurt']) this.R.fx[k] = damp(this.R.fx[k], 0, 6, dt); }
  // 작전 구역이 없는 전장을 한 바퀴 훑는 카메라
  sweep(c, p, F) { const s = this.L.def, o = s.over; for (const k of ['dead', 'lowhp', 'frost', 'supp', 'snow', 'hurt', 'scope', 'blur']) F[k] = 0; if (o) { const k = 1.06 - 0.3 * p; c.position.set(o.t[0] + (o.p[0] - o.t[0]) * k + (p - 0.5) * 5, o.t[1] + (o.p[1] - o.t[1]) * k, o.t[2] + (o.p[2] - o.t[2]) * k); c.lookAt(o.t[0], o.t[1], o.t[2]); c.fov = o.fov || 62; } else { const Z = s.spawns[0][0], a = Math.atan2(Z.x, Z.z) - 0.75 + p * 1.1, r = Math.min(s.bx, s.bz) * lerp(1.05, 0.62, p), x = Math.sin(a) * r, z = Math.cos(a) * r; c.position.set(x, Math.max(0, G.world.height(x, z)) + lerp(27, 15, p), z); c.lookAt(0, Math.max(0, G.world.height(0, 0)) + 3, 0); c.fov = 52; } c.updateProjectionMatrix(); }
  menuFrame(dt) {
    const R = this.R, c = R.cam, L = this.L; if (!L) return; this.menuCam += dt; const shots = L.def.menu || [{ p: [-20, 6, 30], t: [0, 4, -4] }], n = shots.length, D = 13, i = Math.floor(this.menuCam / D) % n, k = (this.menuCam % D) / D, S = this.menuShot === undefined ? shots[i] : shots[0]; const q = this.menuShot === undefined ? k : 0.5 + Math.sin(this.menuCam * 0.12) * 0.5; const d = S.d || [2.5, 0.3, 0]; c.position.set(S.p[0] + d[0] * (q - 0.5), S.p[1] + d[1] * (q - 0.5), S.p[2] + d[2] * (q - 0.5)); c.lookAt(S.t[0], S.t[1], S.t[2]); if (innerWidth > 1000 && innerHeight > 520 && innerWidth > innerHeight * 1.4) c.rotateY(S.r === undefined ? 0.16 : S.r); c.fov = S.fov || 48; c.updateProjectionMatrix(); c.updateMatrixWorld(); const F = R.fx; for (const f of ['dead', 'lowhp', 'frost', 'supp', 'snow', 'hurt', 'scope', 'flash']) F[f] = 0; F.fade = this.menuShot === undefined ? Math.max(0, 1 - Math.min(k, 1 - k) * D * 1.6) : 0; if (this.menuUpdate) this.menuUpdate(dt); this.fx.update(dt, c); this.au.listen(c, dt); this.au.ind = 0; this.au.heartOn = false; this.au.muf = false;
  }
}
const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); const tagGeo = new THREE.BoxGeometry(0.2, 0.32, 0.03); const tagB = new THREE.MeshStandardMaterial({ color: 0x58c4ff, metalness: 0.7, roughness: 0.3, emissive: 0x1f7fc0, emissiveIntensity: 1.6 }), tagO = new THREE.MeshStandardMaterial({ color: 0xff8a3d, metalness: 0.7, roughness: 0.3, emissive: 0xc04a10, emissiveIntensity: 1.6 }); export { MAPS };
