// 전역 컨텍스트. 모듈끼리 순환 import 없이 공유하는 상태.
export const G = {
  time: 0,            // 시뮬레이션 시간(초)
  frame: 0,
  soldiers: [],
  player: null,
  world: null,        // 충돌 월드
  nav: null,
  map: null,
  match: null,
  mode: null,
  paused: false,
  test: null,         // 테스트 모드 옵션
  headless: false,    // 렌더 없이 시뮬레이션만 할 때 true
};

// 아주 작은 이벤트 버스
const subs = new Map();
export const ev = {
  on(name, fn) { if (!subs.has(name)) subs.set(name, []); subs.get(name).push(fn); return fn; },
  off(name, fn) { const a = subs.get(name); if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
  emit(name, a, b, c, d, e, f) { const l = subs.get(name); if (l) for (let i = 0; i < l.length; i++) l[i](a, b, c, d, e, f); },
};
