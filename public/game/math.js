// math.js - 벡터/기저 유틸 (Unity식 좌수계: x right, y up, z forward). DOM 비의존.
const D2R = Math.PI / 180, R2D = 180 / Math.PI, G0 = 9.80665;
const ZERO = [0, 0, 0];
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  madd: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm(a) { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1]; },
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  angle(a, b) { return Math.acos(clamp(V.dot(V.norm(a), V.norm(b)), -1, 1)); },
};

// Rodrigues (축 k는 단위벡터). transform.Rotate 대신 각속도 직접 적분.
function rotV(v, k, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return V.add(V.add(V.mul(v, c), V.mul(V.cross(k, v), s)), V.mul(k, V.dot(k, v) * (1 - c)));
}
// B={r,u,f}, w=로컬 각속도[rad/s] (x=r축, y=u축, z=f축). 부호: -x=기수업, +y=우요, -z=우롤
function rotateBasis(B, w, dt) {
  const mag = Math.hypot(w[0], w[1], w[2]);
  if (mag * dt < 1e-10) return;
  const axis = V.norm(V.add(V.add(V.mul(B.r, w[0]), V.mul(B.u, w[1])), V.mul(B.f, w[2])));
  const ang = mag * dt;
  B.r = rotV(B.r, axis, ang); B.u = rotV(B.u, axis, ang); B.f = rotV(B.f, axis, ang);
  B.f = V.norm(B.f); B.r = V.norm(V.cross(B.u, B.f)); B.u = V.cross(B.f, B.r);
}
// 상대운동 선분 [0,dt] 최근접점 (스윕 판정). d0=표적-탄 시작 상대위치, vr=상대속도
function segClosest(d0, vr, dt) {
  const vv = V.dot(vr, vr);
  const t = vv > 1e-9 ? clamp(-V.dot(d0, vr) / vv, 0, dt) : 0;
  return { t, dist: V.len(V.madd(d0, vr, t)) };
}

// seeded RNG (재현 가능한 테스트용)
let _seed = (Date.now() & 0xffffff) | 1;
function setSeed(s) { _seed = s | 0; }
function rnd() {
  _seed |= 0; _seed = (_seed + 0x6D2B79F5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rsym = (a) => (rnd() * 2 - 1) * a;
