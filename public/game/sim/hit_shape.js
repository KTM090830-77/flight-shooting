'use strict';
// [sim/hit_shape.js] 항공기 형상 히트박스: 화면에 그리는 3D 메시를 그대로 판정에 쓴다.
//  - 기총: 탄 궤적(상대운동 선분)이 메시에서 여유(pad) 안에 들면 명중, 처음 관통한 면이 손상 부위.
//  - 공대공 미사일: 명중 판정은 기존 구(sim/aa_missiles.js)를 쓰고, 손상 부위만 이 메시로 고른다.
//  - 보스 부위 · 지상 · 함선 · 메시가 없는 대상은 기존 구 판정(radius)을 그대로 쓴다.
// 게임 설정값: pad 는 일반 1 m, 작은 기체(√(길이×폭) 11.5 m 이하)는 2 m 까지 선형 확대.
const HIT_SHAPE = { pad: 1.0, padSmall: 2.0, sizeSmall: 11.5, sizeNormal: 13.5, bladeHitP: 0.08 };

const _hitMeshCache = new WeakMap();   // model → Map(scale|sweep) → mesh

function isShapeHitTarget(A) {
  if (!A || typeof MODELS === 'undefined') return false;
  if (A.isSurface || A.isAasPart || A.isSubPart || A.isXanxusPart || A.isChandPart || A.isStonehengePart) return false;
  const k = A.kind;
  return k === 'player' || k === 'escort' || k === 'bomber' || k === 'wingman' || k === 'patrol' || !!A.isRemotePlayer;
}

// 기체별 기본 모델·배율. render/world.js 의 그리기도 이 함수를 쓴다(보이는 크기 = 판정 크기).
function airBaseModel(A) {
  const one = [1, 1, 1];
  const by = (key) => (key ? MODELS[key] : undefined);
  if (A.kind === 'player') return { model: A.ac ? (by(A.ac.key) || by(A.ac.modelKey)) : undefined, scale: one };
  if (A.kind === 'patrol') return { model: MODELS.su24, scale: [1.75, 1.45, 1.75] };
  if (A.kind === 'bomber' && !A.isAwacs) return { model: by(A.model), scale: A.scale || [3.2, 2.2, 3.6] };
  if (A.kind === 'wingman') return { model: by(A.model), scale: one };
  if (A.cloaked) return { model: by(A.model), scale: one };
  if (A.ace && typeof ACES !== 'undefined' && ACES[A.ace]) return { model: by(A.ace), scale: one };
  if (A.isSubRafale) return { model: MODELS.rafale, scale: one };
  if (A.isM6Uav) return { model: MODELS.mq101, scale: one };
  const et = typeof ENEMY_TYPES !== 'undefined' ? ENEMY_TYPES[A.code] : null;
  return { model: by(A.model) || (et ? by(et.model) : undefined), scale: one };
}

// drawAc 가 실제로 그리는 모델(AWACS · 분리 코어 · 가변익 단계 · 기본 F-16 대체)
function airEffectiveModel(a, model) {
  if (a.isAwacsPlayer || a.isAwacs || a.awacsType) {
    return MODELS['awacs_' + (a.awacsType || 'e737')] || MODELS.awacs_e737 || MODELS.airliner;
  }
  if (a.ac && a.ac.key === 'adf11f' && a.ravenCoreDetached && MODELS.adf11_core) return MODELS.adf11_core;
  if (a.ac && a.ac.morph && Number.isFinite(a.morph)) {
    const lv = Math.round(Math.max(0, Math.min(1, a.morph)) * 8);
    const m = lv < 8 ? (lv <= 0 ? MODELS[a.ac.key + '_folded'] : MODELS[a.ac.key + '_m' + lv]) : null;
    if (m) return m;
  }
  return model || MODELS.f16;
}

function _hitMeshBuild(M, sc, rigParts) {
  const tris = [];
  let R = 0, x0 = 0, x1 = 0, z0 = 0, z1 = 0;
  const grow = (x, y, z) => {
    R = Math.max(R, Math.hypot(x, y, z));
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  };
  const addPoly = (item, isStatic) => {
    const pts = item[0];
    if (!pts || pts.length < 3) return;
    let mx = 0, mz = 0;
    for (const q of pts) { mx += q[0]; mz += q[2]; }
    mx /= pts.length; mz /= pts.length;
    const s = pts.map((q) => [q[0] * sc[0], q[1] * sc[1], q[2] * sc[2]]);
    for (const p of s) grow(p[0], p[1], p[2]);
    for (let i = 1; i + 1 < s.length; i++) {
      const a = s[0], b = s[i], c = s[i + 1];
      const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
      const rad = Math.max(Math.hypot(a[0] - cx, a[1] - cy, a[2] - cz), Math.hypot(b[0] - cx, b[1] - cy, b[2] - cz), Math.hypot(c[0] - cx, c[1] - cy, c[2] - cz));
      tris.push({ a, b, c, cx, cy, cz, rad, mx, mz, mat: item[2] || 'body', isStatic });
    }
  };
  for (const p of M.parts || []) addPoly(p, true);
  for (const p of rigParts || []) addPoly(p, false);
  const rotors = [];
  for (const [list, tail] of [[M.mainRotors, false], [M.tailRotors, true]]) {
    for (const r of list || []) {
      const pos = [r.pos[0] * sc[0], r.pos[1] * sc[1], r.pos[2] * sc[2]];
      rotors.push({ pos, radius: r.radius, tail });
      if (tail) { grow(pos[0], pos[1] + r.radius, pos[2] - r.radius); grow(pos[0], pos[1] - r.radius, pos[2] + r.radius); }
      else { grow(pos[0] - r.radius, pos[1], pos[2] - r.radius); grow(pos[0] + r.radius, pos[1], pos[2] + r.radius); }
    }
  }
  const size = Math.sqrt(Math.max(1, (x1 - x0) * (z1 - z0)));
  const k = clamp((HIT_SHAPE.sizeNormal - size) / (HIT_SHAPE.sizeNormal - HIT_SHAPE.sizeSmall), 0, 1);
  return { M, sc, tris, rotors, R, halfSpan: (x1 - x0) / 2, pad: HIT_SHAPE.pad + (HIT_SHAPE.padSmall - HIT_SHAPE.pad) * k };
}

// 대상의 현재 메시(모델·배율·가변익 각도별 캐시). 판정 대상이 아니면 null.
function hitMeshOf(A) {
  if (!isShapeHitTarget(A)) return null;
  const base = airBaseModel(A);
  const M = airEffectiveModel(A, base.model);
  if (!M || !M.parts || !M.parts.length) return null;
  const sc = base.scale;
  const rig = M.rig;
  const hasMovingWing = !!(rig && (rig.swingWing || rig.wingtipFold) && typeof buildArticulatedAircraftRig === 'function');
  let key = sc[0] + ',' + sc[1] + ',' + sc[2];
  if (hasMovingWing) {
    const sweep = typeof A.sweep === 'number' ? A.sweep : (rig.swingWing ? rig.swingWing.defaultDeg : 0);
    key += '|' + Math.round((sweep || 0) / 4) + (A.onGround ? 'g' : '') + (A.gear ? 'd' : '');
  }
  let byKey = _hitMeshCache.get(M);
  if (!byKey) _hitMeshCache.set(M, (byKey = new Map()));
  let mesh = byKey.get(key);
  if (!mesh) {
    const rigParts = hasMovingWing ? buildArticulatedAircraftRig(A, M, 1e9).parts : null;
    byKey.set(key, (mesh = _hitMeshBuild(M, sc, rigParts)));
  }
  return mesh;
}

// 조준 신호(FIRE)용 반경
function hitShapeAimRadius(A) {
  const mesh = hitMeshOf(A);
  return mesh ? mesh.pad + mesh.halfSpan * 0.35 : 0;
}

// ---- 선분·삼각형 기하 ----
// 선분 p+d*s (s∈[0,1]) 가 삼각형을 관통하는 s, 없으면 -1
function _segTriCross(p, d, t) {
  const e1 = V.sub(t.b, t.a), e2 = V.sub(t.c, t.a), h = V.cross(d, e2), det = V.dot(e1, h);
  if (det > -1e-9 && det < 1e-9) return -1;
  const inv = 1 / det, o = V.sub(p, t.a), u = V.dot(o, h) * inv;
  if (u < 0 || u > 1) return -1;
  const q = V.cross(o, e1), v = V.dot(d, q) * inv;
  if (v < 0 || u + v > 1) return -1;
  const s = V.dot(e2, q) * inv;
  return s >= 0 && s <= 1 ? s : -1;
}
// 점에서 가장 가까운 삼각형 위의 점
function _closestOnTri(p, t) {
  const { a, b, c } = t;
  const ab = V.sub(b, a), ac = V.sub(c, a), ap = V.sub(p, a);
  const d1 = V.dot(ab, ap), d2 = V.dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = V.sub(p, b), d3 = V.dot(ab, bp), d4 = V.dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return V.madd(a, ab, d1 / Math.max(d1 - d3, 1e-12));
  const cp = V.sub(p, c), d5 = V.dot(ab, cp), d6 = V.dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return V.madd(a, ac, d2 / Math.max(d2 - d6, 1e-12));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return V.madd(b, V.sub(c, b), (d4 - d3) / Math.max((d4 - d3) + (d5 - d6), 1e-12));
  const den = 1 / Math.max(va + vb + vc, 1e-12);
  return V.madd(V.madd(a, ab, vb * den), ac, vc * den);
}
// 선분(p, d) 과 변(a→b) 사이 최근접: [거리², 변 위의 점]
function _segEdge(p, d, a, b) {
  const e = V.sub(b, a), r = V.sub(p, a);
  const A = V.dot(d, d), E = V.dot(e, e), F = V.dot(e, r);
  let s = 0, u = 0;
  if (A <= 1e-12) u = E > 1e-12 ? clamp(F / E, 0, 1) : 0;
  else {
    const C = V.dot(d, r);
    if (E <= 1e-12) s = clamp(-C / A, 0, 1);
    else {
      const B = V.dot(d, e), den = A * E - B * B;
      s = den > 1e-12 ? clamp((B * F - C * E) / den, 0, 1) : 0;
      u = (B * s + F) / E;
      if (u < 0) { u = 0; s = clamp(-C / A, 0, 1); }
      else if (u > 1) { u = 1; s = clamp((B - C) / A, 0, 1); }
    }
  }
  const onE = V.madd(a, e, u), w = V.sub(V.madd(p, d, s), onE);
  return [V.dot(w, w), onE];
}

// 선분(p0 → p1, 대상 기체 좌표)과 메시: 가장 먼저 관통하는 면(cross)과 가장 가까운 면(near)
function _hitScan(mesh, sys, p0, p1, reach) {
  const d = V.sub(p1, p0), len2 = Math.max(V.dot(d, d), 1e-9);
  let cross = null, near = null;
  for (const t of mesh.tris) {
    // 잘려 나가 그려지지 않는 주익은 맞지 않는다 (drawAc 와 같은 조건)
    if (sys && t.isStatic && t.mz > -7.5 && t.mz < 4.5 && ((sys.wingL && sys.wingL.dead && t.mx < -1.8) || (sys.wingR && sys.wingR.dead && t.mx > 1.8))) continue;
    const u = clamp(((t.cx - p0[0]) * d[0] + (t.cy - p0[1]) * d[1] + (t.cz - p0[2]) * d[2]) / len2, 0, 1);
    if (Math.hypot(p0[0] + d[0] * u - t.cx, p0[1] + d[1] * u - t.cy, p0[2] + d[2] * u - t.cz) > t.rad + reach) continue;
    const s = _segTriCross(p0, d, t);
    if (s >= 0) {
      if (!cross || s < cross.s) cross = { s, pt: V.madd(p0, d, s), t };
      near = near && near.d2 === 0 ? near : { d2: 0, pt: V.madd(p0, d, s), t };
      continue;
    }
    const q0 = _closestOnTri(p0, t), q1 = _closestOnTri(p1, t);
    const w0 = V.sub(p0, q0), w1 = V.sub(p1, q1);
    for (const [d2, pt] of [[V.dot(w0, w0), q0], [V.dot(w1, w1), q1], _segEdge(p0, d, t.a, t.b), _segEdge(p0, d, t.b, t.c), _segEdge(p0, d, t.c, t.a)]) {
      if (!near || d2 < near.d2) near = { d2, pt, t };
    }
  }
  return { cross, near };
}

// 회전 날개면(면 대부분이 빈 공간이라 확률로 맞는다): 선분이 지나가면 rotor 를 돌려준다
function _rotorCross(mesh, p0, p1) {
  for (const r of mesh.rotors) {
    const ax = r.tail ? 0 : 1;   // 테일로터는 좌우축, 메인로터는 상하축에 수직인 면
    const a = p0[ax] - r.pos[ax], b = p1[ax] - r.pos[ax];
    if (a === b || (a > 0) === (b > 0)) continue;
    const q = V.madd(p0, V.sub(p1, p0), a / (a - b));
    if (V.len(V.sub(q, r.pos)) <= r.radius) return { r, pt: q };
  }
  return null;
}

// 맞은 점(대상 기체 좌표, m)을 손상 부위로 바꾼다
function _hitZoneOf(mesh, q, mat, rotor) {
  const M = mesh.M, sc = mesh.sc;
  const z = (part) => ({ part, x: q[0], y: q[1], z: q[2] });
  if (M.mainRotors && M.mainRotors.length) {
    if (rotor) return z(rotor.tail ? 'tailRotor' : 'mainRotor');
    const tr = M.tailRotors && M.tailRotors[0];
    const [x, y, l] = q;
    if (y >= M.mainRotors[0].pos[1] - 0.35) return z('mainRotor');
    if (l <= (tr ? tr.pos[2] * 0.6 : -4.4)) return z('tailRotor');
    const hub = M.mainRotors[0].pos[1];   // 엔진 나셀은 로터 허브 바로 아래
    if ((y > hub - 1.2 && Math.abs(x) > 0.6 && l > -2.5 && l < 1.5) || (y > hub - 0.9 && l > -3.5 && l < -0.3)) return z('eng');
    if (l >= 2.2) return z(y > 0.25 ? 'cockpit' : 'avionics');
    return z('fuselage');
  }
  const x = q[0] / sc[0], y = q[1] / sc[1], l = q[2] / sc[2];
  const dm = M.dims || {};
  const bw = dm.bodyW || 1.5, th = dm.topH || 0.75, nose = dm.noseZ || 9.5, tail = dm.tailZ || -9;
  const zf = (l - tail) / Math.max(1, nose - tail);
  if (mat === 'canopy') return z('cockpit');
  if (mat === 'nozzle' && zf < 0.3) return z('eng');
  for (const e of (M.props || M.flames || [])) {   // 주익 나셀 엔진·프로펠러
    const fx = Array.isArray(e) ? e[0] : e, fy = Array.isArray(e) ? e[1] : (M.flameY || 0), fz = Array.isArray(e) ? e[2] : tail;
    if (Math.abs(fx) > bw * 1.2 && Math.abs(x - fx) < 1.6 && Math.abs(y - fy) < 1.6 && Math.abs(l - fz) < 3.5) return z('eng');
  }
  if (Math.abs(x) > bw * 1.15) {
    if (zf < 0.18 && Math.abs(x) < bw * 3) return z('fuselage');   // 수평 꼬리날개
    return z(x < 0 ? 'wingL' : 'wingR');
  }
  if (y > th * 1.6 && zf < 0.4) return z('fuselage');   // 수직 꼬리날개
  if (zf > 0.82) return z('radome');
  if (zf > 0.6 && y > th * 0.3) return z('cockpit');
  if (zf < 0.25) return z('eng');
  return z('fuselage');
}

function _toLocal(A, q) {
  return [V.dot(q, A.r || [1, 0, 0]), V.dot(q, A.u || [0, 1, 0]), V.dot(q, A.f || [0, 0, 1])];
}
// 대상에 대한 탄의 상대 위치(대상 좌표): 이번 스텝 시작점과 끝점
function _relSegment(A, p0, vel, dt) {
  const av = A.vel || [0, 0, 0];
  const s0 = V.sub(p0, V.madd(A.pos, av, -dt));
  return [_toLocal(A, s0), _toLocal(A, V.madd(s0, V.sub(vel, av), dt))];
}
// 선분을 진행 방향으로 늘려 기체를 끝까지 훑는다
function _extend(mesh, p0, p1, back) {
  const dir = V.norm(V.sub(p1, p0));
  const span = 2 * mesh.R + 8;
  return [back ? V.madd(p0, dir, -span) : p0, V.madd(p1, dir, span)];
}

// 기총 판정. null = 형상 대상 아님(구 판정), false = 빗나감, 객체 = 명중 부위
function hitShapeTest(A, p0, vel, dt, extraPad) {
  const mesh = hitMeshOf(A);
  if (!mesh) return null;
  const [s0, s1] = _relSegment(A, p0, vel, dt);
  const pad = mesh.pad + (extraPad || 0);
  const d = V.sub(s1, s0), len2 = Math.max(V.dot(d, d), 1e-9);
  if (V.len(V.madd(s0, d, clamp(-V.dot(s0, d) / len2, 0, 1))) > mesh.R + pad) return false;
  const rc = _rotorCross(mesh, s0, s1);
  const scan = _hitScan(mesh, A.subsys, s0, s1, pad);
  const touched = !!scan.cross || !!(scan.near && scan.near.d2 <= pad * pad);
  if (rc && rnd() < HIT_SHAPE.bladeHitP) return _hitZoneOf(mesh, rc.pt, '', rc.r);
  if (!touched) return false;
  if (scan.cross) return _hitZoneOf(mesh, scan.cross.pt, scan.cross.t.mat);
  // 여유 안으로 먼저 들어온 경우: 그대로 날아갔을 때 처음 관통할 면, 없으면 가장 가까운 면
  const [e0, e1] = _extend(mesh, s0, s1, false);
  const hit = _hitScan(mesh, A.subsys, e0, e1, pad).cross || scan.near;
  return _hitZoneOf(mesh, hit.pt, hit.t.mat);
}

// 이미 명중한 탄두의 손상 부위(명중 여부는 호출부의 구 판정). 대상이 아니면 null
function hitShapeZone(A, p0, vel, dt) {
  const mesh = hitMeshOf(A);
  if (!mesh) return null;
  const [s0, s1] = _relSegment(A, p0, vel, dt);
  const [e0, e1] = _extend(mesh, s0, s1, true);
  const scan = _hitScan(mesh, A.subsys, e0, e1, mesh.R);
  const hit = scan.cross || scan.near;
  return hit ? _hitZoneOf(mesh, hit.pt, hit.t.mat) : null;
}

// 손상 처리 쪽에서 한 번만 꺼내 쓴다
function takeHitZone(W) {
  const zone = W ? W._hitZone : null;
  if (W) W._hitZone = null;
  return zone || null;
}
// 부위 → 손상 계통 키. heli: 헬기 계통, engines: 엔진 수
function hitZoneKey(zone, heli, engines) {
  const n = engines || 2;
  if (zone.part === 'eng') {
    if (n >= 3) {
      if (heli) return zone.x < -0.7 ? 'eng1' : zone.x > 0.7 ? 'eng3' : 'eng2';
      return 'eng' + (Math.floor(clamp((zone.x + 4.5) / 9, 0, 0.9999) * n) + 1);
    }
    return n <= 1 || zone.x < 0 ? 'engL' : 'engR';
  }
  if (!heli) {
    if (zone.part === 'mainRotor' || zone.part === 'tailRotor') return 'fuselage';
    if (zone.part === 'avionics') return 'radome';
  } else {
    if (zone.part === 'radome') return 'avionics';
    if (zone.part === 'wingL' || zone.part === 'wingR') return 'fuselage';
  }
  return zone.part;
}
