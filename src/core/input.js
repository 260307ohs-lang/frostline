// 키보드/마우스 입력. 오토파일럿은 virt 를 통해 "가상 키/마우스"를 누르므로
// 사람과 완전히 같은 코드 경로를 통과한다.
export const DEFAULT_BINDS = {
  fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', jump: 'Space',
  crouch: 'KeyC', prone: 'KeyX', leanL: 'KeyQ', leanR: 'KeyE', fire: 'Mouse0', ads: 'Mouse2',
  reload: 'KeyR', melee: 'KeyF', grenade: 'KeyG', spot: 'KeyT', firemode: 'KeyV', inspect: 'KeyH',
  slot1: 'Digit1', slot2: 'Digit2', score: 'Tab', map: 'KeyM',
};
export const BIND_LABEL = {
  fwd: '앞으로', back: '뒤로', left: '왼쪽', right: '오른쪽', sprint: '질주 / 숨 참기', jump: '점프 / 넘기',
  crouch: '앉기 / 슬라이딩', prone: '엎드리기 / 다이브', leanL: '왼쪽 기울이기', leanR: '오른쪽 기울이기', fire: '발사', ads: '정조준',
  reload: '재장전', melee: '근접 공격', grenade: '투척 무기', spot: '적 표시', firemode: '발사 모드', inspect: '무기 살펴보기',
  slot1: '주무기', slot2: '보조무기', score: '점수판', map: '큰 지도',
};
export function keyName(c) {
  if (!c) return '-';
  const m = { Mouse0: '좌클릭', Mouse1: '휠클릭', Mouse2: '우클릭', Mouse3: '마우스4', Mouse4: '마우스5', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'R-Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', Tab: 'Tab', CapsLock: 'Caps', Escape: 'Esc', Enter: 'Enter' };
  return m[c] || c.replace('Key', '').replace('Digit', '').replace('Arrow', '방향 ');
}
export class Input {
  constructor() {
    this.binds = { ...DEFAULT_BINDS };
    this.keys = new Set(); this.prev = new Set(); this.edge = new Set(); this.up = new Set();
    this.dx = 0; this.dy = 0; this.wheel = 0;
    this.locked = false; this.wantLock = false; this.enabled = true;
    this.virt = { on: false, keys: new Set(), dx: 0, dy: 0 };
    this.touch = null; // 휴대폰 모드의 조이스틱·조준 상태
    this.capture = null; this.onLockChange = null; this.lastLockReq = 0;
  }
  attach(el) {
    this.el = el;
    const isField = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    addEventListener('keydown', (e) => {
      if (this.capture) { e.preventDefault(); const c = this.capture; this.capture = null; c(e.code === 'Escape' ? null : e.code); return; }
      if (isField(e.target) && e.target.type !== 'range') return;
      if (e.code === 'Tab' || e.code === 'Space' || (this.locked && e.code !== 'F5' && e.code !== 'F11' && e.code !== 'F12')) e.preventDefault();
      if (!e.repeat) { this.keys.add(e.code); this.edge.add(e.code); if (this.onKey) this.onKey(e.code); }
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); this.up.add(e.code); });
    addEventListener('mousedown', (e) => {
      const c = 'Mouse' + e.button;
      if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(c); return; }
      if (!this.locked || this.touch) return;
      e.preventDefault(); this.keys.add(c); this.edge.add(c);
    });
    addEventListener('mouseup', (e) => { const c = 'Mouse' + e.button; this.keys.delete(c); this.up.add(c); });
    addEventListener('mousemove', (e) => {
      if (!this.locked || this.touch) return;
      // 일부 브라우저에서 포인터락 중 튀는 값이 들어오는 문제 방지
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.dx += e.movementX; this.dy += e.movementY;
    });
    addEventListener('wheel', (e) => { if (this.locked) { this.wheel += Math.sign(e.deltaY); } }, { passive: true });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('blur', () => { this.keys.clear(); });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === el;
      if (!this.locked) this.keys.clear();
      if (this.onLockChange) this.onLockChange(this.locked);
    });
    document.addEventListener('pointerlockerror', () => { if (this.onLockError) this.onLockError(); });
  }
  lock() {
    if (this.locked) return;
    try {
      const p = this.el.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) p.catch(() => { try { const q = this.el.requestPointerLock(); if (q && q.catch) q.catch(() => { if (this.onLockError) this.onLockError(); }); } catch (e) { /* 무시 */ } });
    } catch (e) { try { this.el.requestPointerLock(); } catch (e2) { /* 무시 */ } }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  code(a) { return this.binds[a]; }
  down(a) { const c = this.binds[a]; return this.keys.has(c) || (this.virt.on && this.virt.keys.has(c)); }
  hit(a) { const c = this.binds[a]; return this.edge.has(c) || (this.virt.on && this.virt.keys.has(c) && !this.prev.has(c)); }
  takeMouse() { let x = this.dx, y = this.dy; this.dx = this.dy = 0; if (this.virt.on) { x += this.virt.dx; y += this.virt.dy; this.virt.dx = this.virt.dy = 0; } return [x, y]; }
  endFrame() { this.edge.clear(); this.up.clear(); this.wheel = 0; this.prev.clear(); if (this.virt.on) for (const k of this.virt.keys) this.prev.add(k); }
  clear() { this.keys.clear(); this.edge.clear(); this.dx = this.dy = 0; this.wheel = 0; this.virt.keys.clear(); }
}
