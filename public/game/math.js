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
// 기저(r,u,f)가 NaN/비유한값 또는 평행 축으로 붕괴(1픽셀 직선화)되는 현상을 원천 차단하는 정규직교 복구 가드
function sanitizeBasis(B) {
  const okV = (v) => Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
  let f = okV(B.f) ? B.f : [0, 0, 1];
  const fLen = Math.hypot(f[0], f[1], f[2]);
  f = fLen > 1e-6 ? [f[0] / fLen, f[1] / fLen, f[2] / fLen] : [0, 0, 1];
  let uRef = okV(B.u) && Math.hypot(B.u[0], B.u[1], B.u[2]) > 1e-6 ? B.u : [0, 1, 0];
  let rRaw = V.cross(uRef, f);
  let rLen = Math.hypot(rRaw[0], rRaw[1], rRaw[2]);
  if (rLen <= 1e-6) {
    uRef = Math.abs(f[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    rRaw = V.cross(uRef, f);
    rLen = Math.hypot(rRaw[0], rRaw[1], rRaw[2]);
  }
  const r = rLen > 1e-6 ? [rRaw[0] / rLen, rRaw[1] / rLen, rRaw[2] / rLen] : [1, 0, 0];
  const u = V.cross(f, r);
  B.f = f; B.r = r; B.u = u;
}
// B={r,u,f}, w=로컬 각속도[rad/s] (x=r축, y=u축, z=f축). 부호: -x=기수업, +y=우요, -z=우롤
function rotateBasis(B, w, dt) {
  if (!B || !w || !Number.isFinite(dt) || dt <= 0) return;
  if (!Number.isFinite(w[0]) || !Number.isFinite(w[1]) || !Number.isFinite(w[2])) {
    sanitizeBasis(B);
    return;
  }
  const mag = Math.hypot(w[0], w[1], w[2]);
  if (!Number.isFinite(mag) || mag * dt < 1e-10) {
    if (!Number.isFinite(B.f && B.f[0]) || !Number.isFinite(B.r && B.r[0]) || !Number.isFinite(B.u && B.u[0])) sanitizeBasis(B);
    return;
  }
  sanitizeBasis(B);
  const axisRaw = V.add(V.add(V.mul(B.r, w[0]), V.mul(B.u, w[1])), V.mul(B.f, w[2]));
  const aLen = Math.hypot(axisRaw[0], axisRaw[1], axisRaw[2]);
  if (!Number.isFinite(aLen) || aLen <= 1e-9) return;
  const axis = [axisRaw[0] / aLen, axisRaw[1] / aLen, axisRaw[2] / aLen];
  const ang = Math.min(mag * dt, Math.PI);
  B.r = rotV(B.r, axis, ang); B.u = rotV(B.u, axis, ang); B.f = rotV(B.f, axis, ang);
  sanitizeBasis(B);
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
