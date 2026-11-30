// render.js - Canvas2D 자체 3D 투영 + HUD/레이더/RWR (외부 의존 없음)
const CAM = { pos: [0, 10, -1500], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], init: false };
const CAMB = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] };
const SKY = [205, 224, 242];
let VW = 1280, VH = 720, FOCAL = 900;

const toCam = (p) => { const d = V.sub(p, CAM.pos); return [V.dot(d, CAM.r), V.dot(d, CAM.u), V.dot(d, CAM.f)]; };
const toScr = (c) => [VW / 2 + (c[0] / c[2]) * FOCAL, VH / 2 - (c[1] / c[2]) * FOCAL];
function proj(p) { const c = toCam(p); return c[2] < 1 ? null : toScr(c); }
const rgb = (c, k, fog) => {
  const f = fog || 0;
  const v = (i) => Math.max(0, Math.min(255, Math.round((c[i] * k) * (1 - f) + SKY[i] * f)));
  return `rgb(${v(0)},${v(1)},${v(2)})`;
};
function clipNear(cp) {
  const out = [], N = 1;
  for (let i = 0; i < cp.length; i++) {
    const a = cp[i], b = cp[(i + 1) % cp.length], ina = a[2] >= N, inb = b[2] >= N;
    if (ina) out.push(a);
    if (ina !== inb) { const t = (N - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N]); }
  }
  return out;
}
// 3D 장거리 직선(레일건/TLS 조준선 등)이 카메라 근평면(z=2m)과 화면 경계 밖 수백만 픽셀로 뻗어나가며 setLineDash 점선 테셀레이션 렉을 유발하는 것을 원천 차단하는 2D Liang-Barsky 뷰포트 클리핑 헬퍼
function clipBeam2D(p0World, p1World) {
  let a = toCam(p0World), b = toCam(p1World);
  const N = 2.0;
  if (a[2] < N && b[2] < N) return null;
  if (a[2] < N) {
    const t = (N - a[2]) / (b[2] - a[2]);
    a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N];
  } else if (b[2] < N) {
    const t = (N - a[2]) / (b[2] - a[2]);
    b = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N];
  }
  const s0 = toScr(a), s1 = toScr(b);
  let x0 = s0[0], y0 = s0[1], x1 = s1[0], y1 = s1[1];
  const pad = 160, minX = -pad, maxX = VW + pad, minY = -pad, maxY = VH + pad;
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dy = y1 - y0;
  const checks = [[-dx, x0 - minX], [dx, maxX - x0], [-dy, y0 - minY], [dy, maxY - y0]];
  for (let i = 0; i < 4; i++) {
    const p = checks[i][0], q = checks[i][1];
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
      else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
  }
  return [[x0 + t0 * dx, y0 + t0 * dy], [x0 + t1 * dx, y0 + t1 * dy]];
}
function poly(ctx, pts, fill, stroke) {
  const cp = clipNear(pts.map(toCam)); if (cp.length < 3) return false;
  ctx.beginPath();
  cp.forEach((c, i) => { const s = toScr(c); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); });
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  return true;
}

// ---------- 카메라 (추적/조종석 + 프리캠 오프셋 + 미세 반동 셰이크) ----------
function applyCamShake(W, scaleMul) {
  if (!W || !(W.camShake > 0) || !(W.camShakeT > 0)) return;
  const dur = Math.max(0.05, W.camShakeDur || 0.3);
  const ratio = Math.max(0, Math.min(1, W.camShakeT / dur));
  const amp = W.camShake * ratio * ratio * (scaleMul != null ? scaleMul : 1);
  if (amp < 1e-4) return;
  const phase = (dur - W.camShakeT) * 58 + (W.camShakeSeed || 0) * 11.3;
  const ox = (Math.sin(phase) * 0.72 + Math.cos(phase * 1.93) * 0.28) * amp;
  const oy = (Math.cos(phase * 1.31) * 0.72 + Math.sin(phase * 2.17) * 0.28) * amp;
  const oz = -amp * 0.45 * ratio;
  CAM.pos = V.add(CAM.pos, V.add(V.mul(CAM.r, ox), V.add(V.mul(CAM.u, oy), V.mul(CAM.f, oz))));
}

function updateCamera(W, mode, dt, view) {
  if (W.cutscene) { const c = W.cutscene.cam; CAM.pos = c.pos.slice(); CAM.f = c.f; CAM.r = c.r; CAM.u = c.u; applyCamShake(W, 1.0); CAM.init = true; return; }
  if (W.isTraining && W.ashmCamActive) {
    const m = (W.ashmCamTarget && W.ashmCamTarget.alive) ? W.ashmCamTarget : null;
    const mPos = m ? m.pos : (W.ashmCamLastPos || W.player.pos);
    const mDir = m ? V.norm(m.vel) : (W.ashmCamLastDir || [0, 0, 1]);
    const mr = V.norm(V.cross([0, 1, 0], mDir)) || [1, 0, 0];
    const mu = V.cross(mDir, mr);
    CAM.pos = V.add(V.madd(mPos, mDir, -28), V.add(V.mul(mu, 7.5), V.mul(mr, 4.0)));
    CAM.f = V.norm(V.sub(V.madd(mPos, mDir, 120), CAM.pos));
    CAM.r = V.norm(V.cross([0, 1, 0], CAM.f));
    CAM.u = V.cross(CAM.f, CAM.r);
    applyCamShake(W, 0.8);
    CAM.init = true;
    return;
  }   // 컷신: 고정 카메라 (CAMB 추적 상태는 건드리지 않아 종료 후 자연스럽게 복귀)
  const P = W.player;
  if (P && P.alive && typeof isAc130GunnerMode === 'function' && isAc130GunnerMode(P) && typeof ac130AnglesToDir === 'function') {
    const tr = typeof initAc130Turret === 'function' ? initAc130Turret(P) : P.ac130Turret;
    const basis = typeof getAc130MountBasis === 'function' ? getAc130MountBasis(P) : { bR: P.f, bU: P.u };
    // 하향(-22°) 장착된 좌현 포가 축을 기준으로 포신 조준 방향을 65% 따라가 지면 타격 구역이 항상 화면 중앙에 들어오도록 구성
    const cf = ac130AnglesToDir(P, (tr ? tr.curYaw : 0) * 0.65, (tr ? tr.curPitch : 0) * 0.65);
    const cr = V.norm(V.cross(basis.bU, cf)) || basis.bR;
    const cu = V.cross(cf, cr);
    CAM.f = cf; CAM.r = cr; CAM.u = cu;
    // 기체 좌현(-P.r) 하부 포수 관측창 카메라 위치
    CAM.pos = V.add(P.pos, V.add(V.mul(P.r, -3.6), V.add(V.mul(P.u, -0.4), V.mul(P.f, 0.5))));
    applyCamShake(W, 0.45);
    CAM.init = true;
    return;
  }
  if (P && P.alive && P.turret && P.turret.mode === 'MANUAL' && typeof turretAnglesToDir === 'function') {
    const bR = V.mul(P.r, -1), bU = P.u;
    const cf = turretAnglesToDir(P, P.turret.curYaw * 0.35, P.turret.curPitch * 0.35);
    const cr = V.norm(V.cross(bU, cf)) || bR;
    const cu = V.cross(cf, cr);
    CAM.f = cf; CAM.r = cr; CAM.u = cu;
    CAM.pos = V.add(V.madd(P.pos, P.f, -14.2), V.mul(P.u, 2.1));
    applyCamShake(W, 0.5);
    CAM.init = true;
    return;
  }
  if (mode === 'cockpit' || !CAM.init) { CAMB.r = P.r; CAMB.u = P.u; CAMB.f = P.f; }
  else {
    const k = Math.min(1, 6 * dt);
    const f = V.norm(V.add(V.mul(CAMB.f, 1 - k), V.mul(P.f, k)));
    const uu = V.norm(V.add(V.mul(CAMB.u, 1 - k * 0.6), V.mul(P.u, k * 0.6)));
    CAMB.f = f; CAMB.r = V.norm(V.cross(uu, f)); CAMB.u = V.cross(f, CAMB.r);
  }
  let f = CAMB.f, r = CAMB.r, u = CAMB.u;
  const ly = (view && view.lookYaw) || 0, lp = (view && view.lookPitch) || 0;
  if (ly || lp) {
    f = rotV(f, u, ly); r = rotV(r, u, ly);
    f = rotV(f, r, -lp); u = rotV(u, r, -lp);
    f = V.norm(f); r = V.norm(V.cross(u, f)); u = V.cross(f, r);
  }
  CAM.f = f; CAM.r = r; CAM.u = u;
  CAM.pos = mode === 'cockpit' ? V.madd(V.madd(P.pos, P.f, 4), P.u, 1.3) : V.madd(V.madd(P.pos, f, -32), u, 8);
  applyCamShake(W, mode === 'cockpit' ? 0.35 : 1.0);
  CAM.init = true;
}

// ---------- 모델 ----------
const MODEL = [
  [[[0, .2, 9], [-1.2, .5, 0], [-1, .5, -8], [1, .5, -8], [1.2, .5, 0]], 1.0],
  [[[0, -.2, 9], [-1.2, -.5, 0], [-1, -.5, -8], [1, -.5, -8], [1.2, -.5, 0]], 0.6],
  [[[-1.1, 0, 1.5], [-5.4, 0, -5], [-1.1, 0, -5]], 0.85], [[[1.1, 0, 1.5], [5.4, 0, -5], [1.1, 0, -5]], 0.85],
  [[[-1, 0, -6], [-3.4, 0, -9], [-1, 0, -9]], 0.8], [[[1, 0, -6], [3.4, 0, -9], [1, 0, -9]], 0.8],
  [[[0, .5, -3], [0, 3.4, -8.5], [0, .5, -8.5]], 0.7],
];
const LIGHT = V.norm([0.4, 0.8, -0.3]);
// 기체별 모델 (F-16 모델과 같은 방식: [꼭짓점들 [x우,y상,z전], 밝기계수]). 좌우 대칭 부품은 mir()로 생성.
// tailZ=배기구 z, flames=AB 불꽃 x 위치(쌍발은 2개).
const mir = (parts) => parts.map(([pts, k]) => [pts.map((p) => [-p[0], p[1], p[2]]), k]);
const sym = (parts) => parts.concat(mir(parts));
const MODELS = {
  f16: { parts: MODEL, tailZ: -8.5, flames: [0] },
  f16v: { parts: MODEL, tailZ: -8.5, flames: [0] },   // F-16V: AESA 교체뿐, 외형은 F-16C와 동일
  // F-15E: 쌍발 + 쌍수직미익, 넓은 직선형 주익, 박스형 흡입구 동체
  f15: {
    tailZ: -9.5, flames: [-1.4, 1.4],
    parts: [
      [[[0, .5, 10.5], [-1.9, .9, 4], [-2.4, .9, -9.5], [2.4, .9, -9.5], [1.9, .9, 4]], 1.0],      // 동체 상면
      [[[0, -.4, 10.5], [-1.9, -.7, 4], [-2.3, -.8, -9.5], [2.3, -.8, -9.5], [1.9, -.7, 4]], 0.55],  // 동체 하면
      [[[-2.2, 1.0, 3.5], [-2.2, 1.9, 1.2], [2.2, 1.9, 1.2], [2.2, 1.0, 3.5]], 0.9],                // 캐노피
    ].concat(sym([
      [[[2.3, .2, 3.5], [6.8, .2, -3.2], [6.8, .2, -5.4], [2.3, .2, -6.6]], 0.85],                   // 주익
      [[[2.3, .1, -6.4], [5.2, .1, -9.0], [5.2, .1, -10.2], [2.3, .1, -9.6]], 0.8],                  // 수평미익
      [[[1.9, 1.0, -3.5], [2.6, 5.4, -9.0], [2.6, 5.4, -10.2], [1.9, 1.0, -9.8]], 0.7],              // 수직미익
    ])),
  },
  // F/A-18E: LEX 스트레이크 + 외향 경사 쌍수직미익 + 쌍발
  f18: {
    tailZ: -8.8, flames: [-1.0, 1.0],
    parts: [
      [[[0, .5, 9.5], [-1.6, .8, 4.5], [-2.0, .8, -8.8], [2.0, .8, -8.8], [1.6, .8, 4.5]], 1.0],
      [[[0, -.4, 9.5], [-1.5, -.7, 4.5], [-1.9, -.7, -8.8], [1.9, -.7, -8.8], [1.5, -.7, 4.5]], 0.55],
      [[[-1.0, .9, 5.2], [-1.0, 1.7, 3.2], [1.0, 1.7, 3.2], [1.0, .9, 5.2]], 0.9],                   // 캐노피
    ].concat(sym([
      [[[1.2, .1, 8.0], [2.1, .1, 1.5], [1.7, .1, 1.5]], 0.9],                                       // LEX
      [[[2.0, .1, 2.0], [6.9, .1, -3.4], [6.9, .1, -5.2], [2.0, .1, -6.6]], 0.85],                   // 주익
      [[[2.0, 0, -6.2], [4.7, 0, -8.8], [4.7, 0, -9.8], [2.0, 0, -8.8]], 0.8],                       // 수평미익
      [[[1.5, .8, -4.5], [3.0, 4.6, -8.4], [2.6, 4.6, -9.2], [1.7, .8, -9.0]], 0.7],                 // 경사 수직미익
    ])),
  },
  // Su-24M: 나란히 앉는 2인승 캐노피(폭 넓은 동체), 단일 대형 수직미익, 가변익(시각 모델은 중간 후퇴각으로 고정 표현 - 실제 선회/항력은 p.sweep으로 따로 계산됨).
  su24: {
    tailZ: -9.0, flames: [-1.2, 1.2],
    parts: [
      [[[0, .4, 10.0], [-1.7, .7, 3.0], [-2.1, .7, -8.0], [2.1, .7, -8.0], [1.7, .7, 3.0]], 1.0],      // 동체 상면
      [[[0, -.3, 10.0], [-1.6, -.6, 3.0], [-2.0, -.6, -8.0], [2.0, -.6, -8.0], [1.6, -.6, 3.0]], 0.55], // 동체 하면
      [[[-1.6, .8, 4.0], [-1.6, 1.3, 2.0], [1.6, 1.3, 2.0], [1.6, .8, 4.0]], 0.9],                     // 나란히 앉는 캐노피
      [[[0, .6, -7.0], [0, 4.6, -9.5], [0, .6, -9.8]], 0.7],                                           // 단일 수직미익
    ].concat(sym([
      [[[1.8, .2, -1.0], [6.0, .0, -5.5], [5.4, .0, -6.8], [1.8, .0, -4.5]], 0.85],                    // 가변익(중간 후퇴각)
      [[[1.6, .1, -6.5], [3.6, .1, -8.6], [3.6, .1, -9.4], [1.6, .1, -8.6]], 0.8],                     // 수평미익
    ])),
  },
};
MODELS.su34 = MODELS.su24;   // Su-34(기체 마스터리): Su-24M 모델을 그대로 재사용(가변익 없는 고정익이지만, 이 프로토타입은 폴리곤 모델 재제작 없이 아비오닉스/스펙 변경만 반영)
MODELS.f15ex = MODELS.f15;   // F-15EX: F-15E 모델 재사용
MODELS.ea18g = MODELS.f18;   // EA-18G: F/A-18E 모델 재사용
MODELS.tu22 = MODELS.su24; // Tu-22M3도 Su-24M 모델을 공유하여 사용
MODELS.mig31 = {
  tailZ: -10.8, flames: [-1.3, 1.3],
  parts: [
    [[[0, .5, 11.5], [-2.1, .9, 4.5], [-2.5, .9, -10.5], [2.5, .9, -10.5], [2.1, .9, 4.5]], 1.0],
    [[[0, -.4, 11.5], [-2.1, -.8, 4.5], [-2.4, -.8, -10.5], [2.4, -.8, -10.5], [2.1, -.8, 4.5]], 0.55],
    [[[-1.1, 1.0, 5.5], [-1.1, 1.8, 1.5], [1.1, 1.8, 1.5], [1.1, 1.0, 5.5]], 0.92],
  ].concat(sym([
    [[[2.4, .2, 3.0], [6.7, .1, -4.2], [6.7, .1, -6.2], [2.4, .2, -7.2]], 0.85],
    [[[2.3, .1, -7.2], [4.9, .05, -9.8], [4.9, .05, -11.0], [2.3, .1, -10.4]], 0.8],
    [[[2.1, .9, -4.5], [2.9, 5.2, -9.6], [2.9, 5.2, -10.8], [2.1, .9, -10.4]], 0.72],
  ])),
};
MODELS.mig31k = MODELS.mig31;
// rafale: 클로즈드 커플드 카나드 + 델타익 + 단일 수직미익 + 쌍발 노즐
MODELS.rafale = {
  tailZ: -8.6, flames: [-0.85, 0.85],
  parts: [
    [[[0, .4, 9.6], [-1.3, .75, 4.0], [-1.6, .8, -8.4], [1.6, .8, -8.4], [1.3, .75, 4.0]], 1.0],
    [[[0, -.35, 9.6], [-1.2, -.65, 4.0], [-1.5, -.7, -8.4], [1.5, -.7, -8.4], [1.2, -.65, 4.0]], 0.55],
    [[[-.65, .8, 5.8], [-.75, 1.55, 3.2], [.75, 1.55, 3.2], [.65, .8, 5.8]], 0.94],
    [[[0, .8, -3.2], [0, 4.4, -7.8], [0, 4.4, -8.8], [0, .8, -8.5]], 0.72],
  ].concat(sym([
    [[[1.2, .35, 4.2], [2.9, .35, 2.2], [2.7, .35, 1.3], [1.2, .35, 2.0]], 0.92],                  // 전방 카나드
    [[[1.5, .05, 1.6], [6.4, -.05, -5.8], [6.4, -.05, -7.4], [1.5, .05, -7.8]], 0.86],             // 대형 델타익
  ])),
};


// ---- 에이스 기체 모델 (미션 4 에이스전 / 컷신용). 내부 식별용 키만 su57/su35/f22이고 화면에는 콜사인만 표시한다 (docs 15 §0). ----
// su57: 캔트된 쌍수직미익 + LERX + 꺾인 주익 + 엔진 페어링 (날렵한 스텔스 형태)
MODELS.su57 = {
  tailZ: -10.6, flames: [-1.2, 1.2],
  parts: [
    [[[0, .4, 10.8], [-1.2, .7, 5], [-1.6, .8, -3], [-1.5, .7, -9.8], [1.5, .7, -9.8], [1.6, .8, -3], [1.2, .7, 5]], 1.0],           // 동체 상면
    [[[0, -.2, 10.8], [-1.1, -.6, 5], [-1.5, -.7, -3], [-1.4, -.6, -9.8], [1.4, -.6, -9.8], [1.5, -.7, -3], [1.1, -.6, 5]], 0.55],  // 동체 하면
    [[[-.6, .8, 6.6], [-.7, 1.35, 4.6], [.7, 1.35, 4.6], [.6, .8, 6.6]], 0.95],                                                  // 캐노피 전방
    [[[-.7, 1.35, 4.6], [-.95, .85, 1.6], [.95, .85, 1.6], [.7, 1.35, 4.6]], 0.85],                                              // 캐노피 후방
  ].concat(sym([
    [[[1.2, .75, -2], [2.3, .5, -2.5], [2.2, .5, -10.4], [1.1, .75, -10.4]], 0.8],                                              // 엔진 페어링
    [[[1.0, .45, 8.0], [3.0, .2, 2.2], [1.5, .25, 2.2]], 0.9],                                                                  // LERX
    [[[1.5, .2, 3.4], [3.4, .15, 0.0], [7.2, .1, -4.6], [7.2, .1, -6.2], [1.5, .2, -5.8]], 0.85],                                // 주익 (꺾인 앞전)
    [[[2.2, .1, -7.0], [5.2, .05, -10.2], [5.2, .05, -11.6], [2.2, .1, -10.6]], 0.8],                                            // 전동 수평미익
    [[[1.8, .7, -6.6], [3.3, 4.2, -10.4], [3.3, 4.2, -11.8], [2.0, .7, -10.6]], 0.7],                                            // 캔트 수직미익
  ])),
};
// su35: 크고 곧은 쌍수직미익 + 큰 주익(익단 판) + 꼬리 스팅어 + 돌출 노즐 (4.5세대 플랭커형)
MODELS.su35 = {
  tailZ: -12.4, flames: [-1.4, 1.4],
  parts: [
    [[[0, .5, 11.4], [-1.4, .9, 6], [-1.8, 1.0, -2], [-1.7, .9, -10], [1.7, .9, -10], [1.8, 1.0, -2], [1.4, .9, 6]], 1.0],
    [[[0, -.3, 11.4], [-1.4, -.7, 6], [-1.9, -.8, -2], [-1.8, -.7, -10], [1.8, -.7, -10], [1.9, -.8, -2], [1.4, -.7, 6]], 0.55],
    [[[-.7, 1.0, 7.6], [-.8, 1.75, 5.6], [.8, 1.75, 5.6], [.7, 1.0, 7.6]], 0.95],
    [[[-.8, 1.75, 5.6], [-1.0, 1.0, 2.6], [1.0, 1.0, 2.6], [.8, 1.75, 5.6]], 0.85],
    [[[0, .6, -9.6], [0, .5, -13.6], [0, -.3, -9.6]], 0.75],                                                                     // 꼬리 스팅어
  ].concat(sym([
    [[[1.1, .5, 8.4], [2.7, .2, 3.6], [1.8, .2, 3.6]], 0.9],                                                                    // 스트레이크
    [[[1.8, .1, 4.6], [7.7, .05, -4.4], [7.7, .05, -6.0], [1.8, .1, -6.9]], 0.85],                                               // 주익
    [[[7.7, .05, -4.3], [7.7, .65, -4.9], [7.7, .65, -6.0], [7.7, .05, -6.0]], 0.7],                                             // 익단 판
    [[[2.0, .2, -7.6], [5.8, .1, -10.8], [5.8, .1, -12.0], [2.0, .2, -11.4]], 0.8],                                              // 수평미익
    [[[2.6, .9, -7.0], [3.0, 5.8, -11.4], [3.0, 5.8, -12.4], [2.7, .9, -11.6]], 0.7],                                            // 대형 수직미익
    [[[.9, .4, -10], [1.9, .4, -10], [1.7, .3, -12.3], [1.1, .3, -12.3]], 0.6],                                                  // 돌출 노즐
  ])),
};
MODELS.su27 = MODELS.su35;
// su33: 플랭커 기본 형상에 전방 카나드(전방 수평익)와 확장된 주익을 추가한 함상형 플랭커-D 폴리곤 모델
MODELS.su33 = {
  tailZ: -12.4, flames: [-1.4, 1.4],
  parts: MODELS.su35.parts.concat(sym([
    [[[1.4, .22, 4.8], [3.4, .18, 3.1], [3.4, .18, 2.3], [1.5, .20, 3.3]], 0.92], // Su-33 특징적인 전방 카나드(Canard)
  ])),
};
// f22: 다이아몬드형 주익 + 모서리 각진 동체(챠인) + 캔트 수직미익 + 납작한 노즐
MODELS.f22 = {
  tailZ: -9.8, flames: [-0.9, 0.9],
  parts: [
    [[[0, .4, 9.8], [-1.0, .7, 6.0], [-1.5, .8, -1.0], [-1.5, .7, -8.4], [1.5, .7, -8.4], [1.5, .8, -1.0], [1.0, .7, 6.0]], 1.0],
    [[[0, -.35, 9.8], [-1.0, -.6, 6.0], [-1.5, -.8, -1.0], [-1.5, -.6, -8.4], [1.5, -.6, -8.4], [1.5, -.8, -1.0], [1.0, -.6, 6.0]], 0.55],
    [[[-.55, .75, 5.8], [-.6, 1.3, 4.0], [.6, 1.3, 4.0], [.55, .75, 5.8]], 0.95],
    [[[-.6, 1.3, 4.0], [-.9, .8, 1.5], [.9, .8, 1.5], [.6, 1.3, 4.0]], 0.85],
  ].concat(sym([
    [[[0.9, .1, 9.0], [1.4, .05, 5.0], [3.2, .05, 2.4], [1.5, .05, 2.4]], 0.9],                                                  // 챠인/스트레이크
    [[[1.0, -.1, 4.5], [1.8, -.2, 4.5], [1.8, -.7, 1.5], [1.1, -.6, 1.8]], 0.5],                                                // 흡입구
    [[[1.5, .1, 2.6], [6.9, .05, -4.6], [6.9, .05, -6.2], [1.5, .1, -7.4]], 0.85],                                               // 다이아몬드 주익
    [[[1.7, .1, -6.8], [4.8, .05, -9.2], [4.8, .05, -10.2], [1.7, .1, -9.8]], 0.8],                                              // 수평미익
    [[[1.3, .7, -5.2], [3.2, 3.6, -8.8], [3.2, 3.6, -9.8], [1.6, .7, -9.2]], 0.7],                                               // 캔트 수직미익
  ])),
};
// f35c: 함재형 스텔스 타격기 (단발 대구경 노즐 + 넓은 주익 + DSI 흡입구 + 캔트 쌍수직미익)
MODELS.f35c_nuke = null;
MODELS.f35c = {
  tailZ: -9.0, flames: [0],
  parts: [
    [[[0, .45, 9.2], [-1.1, .75, 5.2], [-1.55, .85, -1.2], [-1.35, .75, -8.2], [1.35, .75, -8.2], [1.55, .85, -1.2], [1.1, .75, 5.2]], 1.0],
    [[[0, -.35, 9.2], [-1.1, -.65, 5.2], [-1.55, -.8, -1.2], [-1.35, -.65, -8.2], [1.35, -.65, -8.2], [1.55, -.8, -1.2], [1.1, -.65, 5.2]], 0.55],
    [[[-.58, .8, 5.6], [-.65, 1.38, 3.6], [.65, 1.38, 3.6], [.58, .8, 5.6]], 0.95],
    [[[-.65, 1.38, 3.6], [-.9, .85, 1.0], [.9, .85, 1.0], [.65, 1.38, 3.6]], 0.85],
  ].concat(sym([
    [[[1.0, .1, 6.2], [1.85, -.1, 3.8], [1.75, -.6, 1.2], [1.05, -.5, 1.5]], 0.6],                                               // DSI 스텔스 흡입구
    [[[1.45, .12, 2.2], [7.3, .05, -3.8], [7.3, .05, -5.8], [1.45, .12, -6.6]], 0.86],                                          // 대형 함재형 주익
    [[[1.5, .08, -6.4], [4.5, .04, -8.8], [4.5, .04, -9.8], [1.5, .08, -9.2]], 0.8],                                            // 전동 수평미익
    [[[1.2, .75, -4.8], [2.9, 3.5, -8.4], [2.9, 3.5, -9.4], [1.45, .75, -8.8]], 0.72],                                          // 캔트 쌍수직미익
  ])),
};

MODELS.f35b = MODELS.f35c;
MODELS.f35c_nuke = MODELS.f35c;
// x40: 사진(image_99426b.jpg) 기반 전진익 박스윙(Joined-Wing / Diamond Box-Wing) + 길고 뾰족한 기수 + 황금빛 캐노피 + 등쪽 흡입구 + 쌍발 톱니형 사각 노즐
MODELS.x40 = {
  tailZ: -10.8, flames: [-1.45, 1.45],
  parts: [
    // 뾰족한 기수 ~ 중앙 동체 상면
    [[[0, .15, 12.6], [-1.05, .55, 5.8], [-1.35, .75, 0.5], [-0.95, .55, -9.2], [0.95, .55, -9.2], [1.35, .75, 0.5], [1.05, .55, 5.8]], 1.0],
    // 기수 ~ 중앙 동체 하면
    [[[0, -.15, 12.6], [-1.0, -.45, 5.8], [-1.3, -.55, 0.5], [-0.95, -.45, -9.2], [0.95, -.45, -9.2], [1.3, -.55, 0.5], [1.0, -.45, 5.8]], 0.58],
    // 황금빛 코팅 물방울 캐노피 (전방/후방)
    [[[-.52, .62, 6.8], [-.62, 1.32, 3.8], [.62, 1.32, 3.8], [.52, .62, 6.8]], 0.96],
    [[[-.62, 1.32, 3.8], [-.75, .78, 0.8], [.75, .78, 0.8], [.62, 1.32, 3.8]], 0.88],
    // 캐노피 뒤쪽 등판 도살 스파인 & 트윈 흡입구 페어링
    [[[-.75, .78, 0.8], [-1.15, .92, -1.8], [0, 1.05, -4.5], [1.15, .92, -1.8], [.75, .78, 0.8]], 0.90],
  ].concat(sym([
    // 좌우 독립 대형 엔진 나셀 (후방 트윈 붐)
    [[[0.75, .65, -1.5], [2.25, .62, -2.0], [2.15, .55, -10.2], [0.80, .55, -10.2]], 0.94],
    [[[0.75, -.45, -1.5], [2.20, -.45, -2.0], [2.10, -.40, -10.2], [0.80, -.40, -10.2]], 0.60],
    // 톱니형(Sawtooth) 암회색 스텔스 배기 노즐 & 테일 스팅어
    [[[0.90, .48, -10.0], [2.05, .48, -10.0], [1.90, .32, -11.4], [1.05, .32, -11.4]], 0.42],
    [[[2.05, .35, -9.5], [2.45, .25, -12.0], [1.85, .25, -10.8]], 0.85],
    // 전진익(Forward-Swept) 주익: 후방 동체에서 바깥쪽 앞방향으로 뻗어나감
    [[[2.15, .15, -2.8], [8.6, .22, 1.4], [8.2, .22, -0.8], [2.15, .12, -6.2]], 0.92],
    // 전방 카나드 스트레이크에서 주익 중간부로 이어지는 박스윙(Joined-Wing) 브릿지 스트럿 (사다리꼴 개구부 형성)
    [[[1.05, .38, 4.6], [1.25, .38, 2.8], [5.5, .24, 0.4], [5.1, .24, 1.7]], 0.86],
    // 익단 외측 후퇴익 연장부 및 공중기동 플랩
    [[[5.5, .22, 0.6], [9.8, .18, -2.8], [9.2, .18, -4.2], [5.2, .18, -2.0]], 0.88],
  ])),
};
// a10: 직선형 넓은 주익 + 동체 후방 상단 쌍발 TF34 터보팬 엔진 나셀 + H형 쌍수직미익 + 기수 GAU-8/A 30mm 어벤저 포신
// pwmk1: 프로젝트 윙맨 PW-Mk.I (전방 카나드 + 전진익/크랭크드 복합 주익 + 외향 쌍수직미익 + 상·하단 BML-U 마이크로 베이 + 코디움 오렌지 쌍발 노즐)
MODELS.pwmk1 = {
  tailZ: -10.5, flames: [-1.05, 1.05],
  parts: [
    [[[0, .32, 11.8], [-1.15, .68, 5.4], [-1.55, .82, -1.2], [-1.45, .70, -9.8], [1.45, .70, -9.8], [1.55, .82, -1.2], [1.15, .68, 5.4]], 1.0],
    [[[0, -.28, 11.8], [-1.10, -.56, 5.4], [-1.50, -.68, -1.2], [-1.40, -.58, -9.8], [1.40, -.58, -9.8], [1.50, -.68, -1.2], [1.10, -.56, 5.4]], 0.56],
    [[[-.56, .74, 6.8], [-.64, 1.36, 3.8], [.64, 1.36, 3.8], [.56, .74, 6.8]], 0.96],
    [[[-.64, 1.36, 3.8], [-.88, .84, -4.2], [.88, .84, -4.2], [.64, 1.36, 3.8]], 0.90],
  ].concat(sym([
    [[[1.10, .32, 5.2], [3.20, .28, 3.0], [2.90, .28, 1.8], [1.10, .32, 2.6]], 0.94],
    [[[1.50, .12, 2.0], [4.80, .14, -1.5], [8.20, .08, -0.6], [7.80, .05, -3.2], [1.50, .10, -7.8]], 0.88],
    [[[1.40, .70, -5.6], [3.10, 3.7, -9.4], [3.10, 3.7, -10.5], [1.60, .70, -9.8]], 0.74],
  ])),
};
// adfx02: ADFX-02 Morgan (전방 카나드 + 대형 전진익 + 동체 상부 ZOI-TLS 레이저 포드 + 쌍수직미익)
MODELS.adfx02 = {
  tailZ: -11.8, flames: [-1.45, 1.45],
  parts: [
    [[[0, .12, 12.2], [-1.10, .55, 5.2], [-1.45, .75, -0.5], [-1.35, .58, -10.8], [1.35, .58, -10.8], [1.45, .75, -0.5], [1.10, .55, 5.2]], 1.0],
    [[[0, -.12, 12.2], [-1.05, -.48, 5.2], [-1.35, -.58, -0.5], [-1.30, -.48, -10.8], [1.30, -.48, -10.8], [1.35, -.58, -0.5], [1.05, -.48, 5.2]], 0.58],
    // 동체 상부 ZOI-TLS / IEPWS 대형 실험 포드 마운트
    [[[-0.65, .78, 3.2], [-0.55, 1.48, 1.8], [-0.55, 1.45, -7.8], [-0.65, .72, -9.2], [0.65, .72, -9.2], [0.55, 1.45, -7.8], [0.55, 1.48, 1.8], [0.65, .78, 3.2]], 0.72],
    // 캐노피
    [[[0, .55, 6.8], [-.55, .92, 4.4], [0, 1.18, 2.8], [.55, .92, 4.4]], 0.95],
    [[[-.55, .92, 4.4], [-.58, .85, 0.2], [.58, .85, 0.2], [.55, .92, 4.4]], 0.86],
  ].concat(sym([
    [[[1.10, .20, 4.5], [3.35, .18, 2.9], [3.15, .18, 1.6], [1.15, .18, 2.2]], 0.90],                                           // 전방 카나드
    [[[1.45, .14, -1.0], [9.40, .18, 2.4], [8.95, .18, 0.2], [1.40, .12, -6.8]], 0.92],                                         // 대형 전진익 주익
    [[[1.40, .15, -7.4], [4.20, .12, -10.0], [3.95, .12, -11.4], [1.35, .12, -10.6]], 0.84],                                    // 후방 수평미익
    [[[1.85, .58, -6.8], [2.45, 3.65, -10.2], [2.45, 3.65, -11.5], [1.80, .55, -11.0]], 0.76],                                  // 외향 쌍수직미익
    [[[.85, .35, -10.2], [1.95, .35, -10.2], [1.82, -.35, -11.8], [.95, -.35, -11.8]], 0.45],                                   // 쌍발 사각 추력편향 노즐
  ])),
};
// cfa44: 전방 카나드 + 크랭크드 델타 주익 + 외향 경사 쌍수직미익 + 상·하단 ADMM 베이 + 쌍발 노즐
MODELS.cfa44 = {
  tailZ: -10.2, flames: [-0.95, 0.95],
  parts: [
    [[[0, .35, 11.2], [-1.1, .68, 5.2], [-1.5, .78, -1.5], [-1.4, .68, -9.6], [1.4, .68, -9.6], [1.5, .78, -1.5], [1.1, .68, 5.2]], 1.0],
    [[[0, -.3, 11.2], [-1.05, -.58, 5.2], [-1.45, -.68, -1.5], [-1.35, -.58, -9.6], [1.35, -.58, -9.6], [1.45, -.68, -1.5], [1.05, -.58, 5.2]], 0.55],
    [[[-.55, .72, 6.6], [-.62, 1.32, 3.8], [.62, 1.32, 3.8], [.55, .72, 6.6]], 0.95],
    [[[-.62, 1.32, 3.8], [-.82, .80, -3.5], [.82, .80, -3.5], [.62, 1.32, 3.8]], 0.88],
  ].concat(sym([
    [[[1.05, .30, 5.0], [2.95, .25, 2.8], [2.70, .25, 1.7], [1.05, .30, 2.5]], 0.92],
    [[[1.45, .10, 2.2], [7.4, -.05, -4.8], [7.4, -.05, -6.8], [1.45, .10, -8.2]], 0.86],
    [[[1.35, .68, -5.8], [2.75, 3.5, -9.2], [2.75, 3.5, -10.2], [1.55, .68, -9.6]], 0.72],
  ])),
};
// mq101: AAS 함재 무인 전투기 (MQ-101 스타일 무미익 람다 전익기 UCAV)
MODELS.mq101 = {
  tailZ: -5.4, flames: [0],
  parts: [
    [[[0, .22, 6.2], [-1.2, .45, 1.2], [-1.1, .35, -5.2], [1.1, .35, -5.2], [1.2, .45, 1.2]], 1.0],
    [[[0, -.18, 6.2], [-1.2, -.32, 1.2], [-1.1, -.28, -5.2], [1.1, -.28, -5.2], [1.2, -.32, 1.2]], 0.55],
    [[[-.45, .48, 3.2], [-.55, .72, 0.8], [.55, .72, 0.8], [.45, .48, 3.2]], 0.88],
  ].concat(sym([
    [[[1.1, .08, 1.8], [8.2, -.05, -2.6], [7.6, -.05, -4.4], [3.2, .05, -2.4], [1.1, .08, -4.8]], 0.86],
  ])),
};
// x40uav: X-40 윙 유닛 저출력 TLS 무인기 (MQ-101 람다 전익기 기반 + 스텔스 기수 + 이중 안정 핀 + 하부 TLS 레이저 포드)
MODELS.x40uav = {
  tailZ: -4.6, flames: [0],
  parts: [
    [[[0, .20, 5.4], [-1.02, .40, 1.0], [-.94, .32, -4.4], [.94, .32, -4.4], [1.02, .40, 1.0]], 1.0],
    [[[0, -.16, 5.4], [-1.02, -.28, 1.0], [-.94, -.24, -4.4], [.94, -.24, -4.4], [1.02, -.28, 1.0]], 0.52],
    [[[-.38, .42, 2.8], [-.46, .62, 0.5], [.46, .62, 0.5], [.38, .42, 2.8]], 0.90],
    [[[-.32, -.28, 2.9], [-.32, -.66, 2.5], [.32, -.66, 2.5], [.32, -.28, 2.9]], 0.96],
    [[[-.34, -.28, 2.6], [-.34, -.64, -1.6], [.34, -.64, -1.6], [.34, -.28, 2.6]], 0.38],
  ].concat(sym([
    [[[.95, .07, 1.5], [6.8, -.04, -2.2], [6.2, -.04, -3.7], [2.6, .04, -2.0], [.95, .07, -4.0]], 0.88],
    [[[.85, .32, -2.1], [1.45, 1.25, -3.9], [1.45, 1.25, -4.4], [.85, .32, -4.1]], 0.74],
  ])),
};
MODELS.rafale_f5 = MODELS.rafale;
MODELS.ac130 = {
  tailZ: -11.5, flames: [],
  parts: [
    [[[0, .85, 11.8], [-1.75, 1.35, 6.2], [-1.85, 1.35, -10.5], [1.85, 1.35, -10.5], [1.75, 1.35, 6.2]], 1.0],          // 대형 수송기 동체 상면
    [[[0, -.75, 11.8], [-1.75, -1.05, 6.2], [-1.8, -.95, -10.5], [1.8, -.95, -10.5], [1.75, -1.05, 6.2]], 0.55],       // 동체 하면
    [[[-1.25, 1.0, 9.2], [-1.35, 1.55, 6.8], [1.35, 1.55, 6.8], [1.25, 1.0, 9.2]], 0.94],                             // 건십 콕핏 윈드실드
    [[[0, 1.35, -6.2], [0, 4.9, -9.8], [0, 4.9, -11.6], [0, 1.35, -11.2]], 0.78],                                     // 대형 단일 수직미익
    [[[-4.8, 1.2, -9.2], [4.8, 1.2, -9.2], [4.5, 1.2, -11.2], [-4.5, 1.2, -11.2]], 0.85],                             // 수평미익
    [[[-2.9, -.45, 1.2], [-1.8, -.25, 1.4], [-1.8, -.25, .6], [-2.9, -.45, .4]], 0.42],                               // 좌현 105mm M102 포신 돌출부
    [[[-2.7, -.35, 3.4], [-1.8, -.20, 3.5], [-1.8, -.20, 3.0], [-2.7, -.35, 2.9]], 0.48],                             // 좌현 40mm L/60 보포스 포신
  ].concat(sym([
    [[[1.75, 1.25, 3.2], [13.2, 1.15, 2.2], [13.2, 1.15, -.4], [1.75, 1.25, -1.2]], 0.90],                            // 고익 대형 직선 주익
    [[[4.2, .75, 4.1], [4.9, .75, 4.1], [4.9, .75, .2], [4.2, .75, .2]], 0.72],                                       // 내측 터보프롭 엔진 나셀
    [[[8.2, .75, 3.6], [8.9, .75, 3.6], [8.9, .75, .0], [8.2, .75, .0]], 0.72],                                       // 외측 터보프롭 엔진 나셀
  ])),
};
MODELS.a10 = {
  tailZ: -6.8, flames: [],
  parts: [
    [[[0, .35, 8.8], [-1.05, .65, 3.8], [-1.15, .65, -8.2], [1.15, .65, -8.2], [1.05, .65, 3.8]], 1.0],          // 동체 상면
    [[[0, -.35, 8.8], [-1.05, -.6, 3.8], [-1.1, -.55, -8.2], [1.1, -.55, -8.2], [1.05, -.6, 3.8]], 0.55],        // 동체 하면
    [[[-.62, .7, 5.2], [-.68, 1.45, 2.6], [.68, 1.45, 2.6], [.62, .7, 5.2]], 0.94],                             // 물방울형 방탄 캐노피
    [[[-.18, -.25, 8.6], [.18, -.25, 8.6], [.18, -.42, 10.3], [-.18, -.42, 10.3]], 0.45],                       // GAU-8/A 30mm 기관포신 돌출부
    [[[-3.8, .25, -7.2], [3.8, .25, -7.2], [3.8, .25, -8.8], [-3.8, .25, -8.8]], 0.82],                         // H형 수평미익
  ].concat(sym([
    [[[1.1, -.05, 2.2], [8.4, .05, 1.0], [8.4, .05, -1.2], [1.1, -.05, -2.0]], 0.88],                           // 대형 직선 주익
    [[[3.6, -.15, 2.4], [4.1, -.15, 2.4], [4.1, -.65, -1.8], [3.6, -.65, -1.8]], 0.65],                         // 주익 랜딩기어 포드
    [[[1.05, 1.25, -2.2], [2.45, 1.35, -2.2], [2.35, 1.30, -6.6], [1.05, 1.20, -6.6]], 0.92],                   // 후방 상단 TF34 엔진 나셀 (상)
    [[[1.05, .45, -2.2], [2.45, .55, -2.2], [2.35, .55, -6.6], [1.05, .45, -6.6]], 0.60],                       // 후방 상단 TF34 엔진 나셀 (하)
    [[[3.65, -.2, -6.6], [3.75, 2.5, -7.2], [3.75, 2.5, -8.9], [3.65, -.2, -8.9]], 0.75],                       // H형 양단 쌍수직미익
  ])),
};
function drawAc(ctx, a, col, scale, dist, model) {
  const sys = (a && a.kind === 'player' && a.subsys) ? a.subsys : null;
  const hasSeveredPart = !!(sys && (sys.wingL.dead || sys.wingR.dead || sys.radome.dead || sys.engL.dead || sys.engR.dead));
  // 3D GLB 모델이 로드되어 있고 부위 절단/흑화가 없을 때는 3D 모델로 렌더링, 완파 부위가 발생하면 절단·흑화가 반영되는 폴리곤 렌더러로 즉시 표현
  if (!hasSeveredPart && window.Model3D && window.Model3D.canRender(a, model)) {
    window.Model3D.drawSingleAircraft(ctx, a, scale, model);
    return;
  }

  const sc = scale || [1, 1, 1], M = model || MODELS.f16;
  const toW = (q) => V.add(a.pos, V.add(V.add(V.mul(a.r, q[0] * sc[0]), V.mul(a.u, q[1] * sc[1])), V.mul(a.f, q[2] * sc[2])));
  const fog = Math.min(0.7, dist / 90000);
  if (a.ab) {
    const isSuper = !!a.sigSupercruise;
    for (const fx of M.flames) {
      if (sys && ((fx < -0.1 && sys.engL.dead) || (fx > 0.1 && sys.engR.dead) || (fx === 0 && sys.engL.dead))) continue;
      if (isSuper) {
        const len = 11.5 + rnd() * 4.0;
        poly(ctx, [toW([fx - .6, 0, M.tailZ]), toW([fx + .6, 0, M.tailZ]), toW([fx, 0, M.tailZ - len])], 'rgba(110,210,255,0.88)');
        poly(ctx, [toW([fx - .28, 0, M.tailZ]), toW([fx + .28, 0, M.tailZ]), toW([fx, 0, M.tailZ - len * 0.65])], 'rgba(235,250,255,0.96)');
      } else {
        poly(ctx, [toW([fx - .5, 0, M.tailZ]), toW([fx + .5, 0, M.tailZ]), toW([fx, 0, M.tailZ - 6.5 - rnd() * 3])], 'rgba(255,170,60,0.9)');
      }
    }
  }
  for (const [pts, k] of M.parts) {
    let partCol = col;
    if (sys) {
      let mx = 0, mz = 0;
      for (const p of pts) { mx += p[0]; mz += p[2]; }
      mx /= pts.length; mz /= pts.length;
      // 완파된 좌/우 주익은 아예 렌더링에서 지워버려 날개가 뜯겨 나간 편익 비행을 시각화!
      if (sys.wingL.dead && mx < -1.8 && mz > -7.5 && mz < 4.5) continue;
      if (sys.wingR.dead && mx >  1.8 && mz > -7.5 && mz < 4.5) continue;
      // 완파된 레이돔, 엔진, 조종석, 동체는 검정색([20, 22, 25])으로 탄화 처리
      if ((sys.radome.dead && mz > 4.2) ||
          (sys.engL.dead && mz < -5.2 && mx <= 0.2) ||
          (sys.engR.dead && mz < -5.2 && mx >= -0.2)) {
        partCol = [20, 22, 25];
      }
    }
    const w = pts.map(toW);
    const n = V.norm(V.cross(V.sub(w[1], w[0]), V.sub(w[2], w[0])));
    const sh = 0.5 + 0.5 * Math.abs(V.dot(n, LIGHT)) * k;
    poly(ctx, w, rgb(partCol, sh, fog), 'rgba(20,20,20,0.5)');
  }
}

// ---------- 지형 ----------
// 지형 메시 셀 하나의 색/음영. S(셀 크기)가 클수록 봉우리를 건너뛰어 실제 높이(terrainH, 물리 충돌과 동일한 함수)와 더 크게 어긋난다.
function cellColor(h00, h10, h01, h11, S) {
  const hm = (h00 + h10 + h01 + h11) / 4, sx = (h10 + h11 - h00 - h01) / (2 * S), sz = (h01 + h11 - h00 - h10) / (2 * S);
  return {
    sh: clamp(0.8 + sx * 1.2 - sz * 0.5, 0.45, 1.2),
    col: hm < 40 ? [88, 128, 80] : hm < 900 ? [96, 118, 74] : hm < 1700 ? [124, 108, 84] : hm < 2300 ? [130, 126, 120] : [235, 238, 242],
  };
}
function coarseCellColor(x0, z0, S) {
  return cellColor(terrainH(x0, z0), terrainH(x0 + S, z0), terrainH(x0, z0 + S), terrainH(x0 + S, z0 + S), S);
}
// 지상 표적 주변의 정밀 지형 패치: 표적이 놓인 실제 지표면(terrainH)을 촘촘히 그려, 거친 지형 메시 위에 표적이 떠 보이는 문제를 막는다.
// 같은 셀 색을 쓰므로 주변 지형과 이질감이 적다. 표적 모델보다 먼저 그려야 하므로 drawWorld에서 아이템 정렬 전에 호출한다.
function drawGroundPad(ctx, g) {
  const R = 70, C = 10, S = 1500, d = V.dist(CAM.pos, g.pos);
  if (d > 20000) return;
  const cs = coarseCellColor(Math.floor(g.pos[0] / S) * S, Math.floor(g.pos[2] / S) * S, S), fog = clamp(Math.hypot(g.pos[0] - CAM.pos[0], g.pos[2] - CAM.pos[2]) / (24 * S), 0, 1) * 0.85;
  const n = Math.round((2 * R) / C), x0 = g.pos[0] - R, z0 = g.pos[2] - R;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const xa = x0 + i * C, za = z0 + j * C, xb = xa + C, zb = za + C;
    poly(ctx, [[xa, terrainH(xa, za), za], [xb, terrainH(xb, za), za], [xb, terrainH(xb, zb), zb], [xa, terrainH(xa, zb), zb]], rgb(cs.col, cs.sh * (0.92 + 0.08 * (((i + j) & 1) ? 1 : 0)), fog));
  }
}
// 미션 4.5 전용: 특정 지형 타일 중심(mx, hm, mz)이 레이더 역원뿔에 직접 조사(비춰짐)되고 있는지 계산 (0 ~ 1 밝기 반환)
function calcRadarGroundGlow(W, mx, hm, mz) {
  if (!W || W.mission !== 5.5 || W.b61Detonated) return 0;
  const failCnt = (W.player && W.player.pal) ? W.player.pal.failCount : 0;
  let glow = 0;
  for (const g of W.ground) {
    if (!g.alive || g.kind !== 'sam') continue;
    const dx = mx - g.pos[0], dz = mz - g.pos[2], d = Math.hypot(dx, dz);
    const maxR = g.curDetectR || g.baseDetectR || 5200;
    if (d > maxR) continue;
    if (typeof isPointInRadarCone === 'function' && isPointInRadarCone(g, [mx, hm + 18, mz], failCnt)) {
      const k = 1 - (d / maxR) * 0.65;
      if (k > glow) glow = k;
    }
  }
  return glow;
}

// 미션 4.5 전용: 각 레이더 진지에서 하늘로 뻗어 오르는 반투명 녹색 역원뿔(Inverted Cone) 폴리곤들을 생성하여 지형 깊이 정렬 리스트(drawList)에 추가
function collectRadarConePolys(ctx, W, drawList) {
  const P = W.player;
  const failCnt = (P && P.pal) ? P.pal.failCount : 0;
  const failMul = 1 + failCnt * 0.15;
  const SEGS = 28, topH = MISSION45.coneMaxH || 3800;

  for (const g of W.ground) {
    if (!g.alive || g.kind !== 'sam') continue;
    const distCam = Math.hypot(g.pos[0] - CAM.pos[0], g.pos[2] - CAM.pos[2]);
    if (distCam > (MISSION45.proxScanRange || 26000)) continue;

    const ant = [g.pos[0], g.pos[1] + 6, g.pos[2]];
    const maxR = (g.baseDetectR || MISSION45.baseDetectRange) * failMul;
    const deg = Math.min(72, (g.coneDeg || MISSION45.coneDeg || 52) * failMul);
    const tanAng = Math.tan(deg * D2R);

    // 28방향 방위각으로 레이더 빔을 쏘아 산벽(지형)에 막히면 그 산 능선 위치에서 원뿔 옆면이 잘리도록 클리핑
    const rimPts = [];
    for (let i = 0; i < SEGS; i++) {
      const a = (i / SEGS) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      let reachR = Math.min(maxR, 550 + topH * tanAng);
      let reachY = ant[1] + topH;

      for (let step = 1; step <= 8; step++) {
        const rTest = (reachR * step) / 8;
        const beamY = ant[1] + Math.max(0, (rTest - 550) / tanAng);
        const tx = ant[0] + ca * rTest, tz = ant[2] + sa * rTest;
        const th = terrainH(tx, tz);
        if (th > beamY + 15) {
          reachR = rTest;
          reachY = th + 10;
          break;
        }
      }
      rimPts.push([ant[0] + ca * reachR, reachY, ant[2] + sa * reachR]);
    }

    // 원뿔 옆면 삼각형들을 상/하 2단으로 나누어 깊이 정렬 정밀도를 높임 (내 시선상 산 능선 뒤에 있는 아랫부분은 산에 가려지고 솟아오른 윗부분만 보이도록!)
    for (let i = 0; i < SEGS; i++) {
      const p1 = rimPts[i], p2 = rimPts[(i + 1) % SEGS];
      const m1 = [(ant[0] + p1[0]) * 0.5, (ant[1] + p1[1]) * 0.5, (ant[2] + p1[2]) * 0.5];
      const m2 = [(ant[0] + p2[0]) * 0.5, (ant[1] + p2[1]) * 0.5, (ant[2] + p2[2]) * 0.5];

      // 하단부 (안테나 꼭짓점 ~ 중간 높이): 더 밝고 진한 녹색 코어 빔
      const dLow = Math.hypot((ant[0] + m1[0] + m2[0]) / 3 - CAM.pos[0], (ant[2] + m1[2] + m2[2]) / 3 - CAM.pos[2]);
      drawList.push({
        dd: dLow,
        draw: () => {
          poly(ctx, [ant, m1, m2], 'rgba(55, 255, 105, 0.22)', 'rgba(95, 255, 135, 0.10)');
        }
      });

      // 상단부 (중간 높이 ~ 상단 림): 위로 퍼져나가는 은은한 녹색 역원뿔 기둥
      const dHigh = Math.hypot((m1[0] + m2[0] + p1[0] + p2[0]) * 0.25 - CAM.pos[0], (m1[2] + m2[2] + p1[2] + p2[2]) * 0.25 - CAM.pos[2]);
      drawList.push({
        dd: dHigh,
        draw: () => {
          poly(ctx, [m1, p1, p2, m2], 'rgba(40, 255, 90, 0.14)', 'rgba(80, 255, 120, 0.06)');
        }
      });
    }
  }
}

function drawTerrain(ctx, W) {
  const cx = CAM.pos[0], cz = CAM.pos[2], B = 250000;
  const isSea = W && (W.mission === 4 || W.mission === 7 || W.mission === 8 || W.mission === 10 || (W.mission === 5.5 && CAM.pos[2] < 4000));
  const lm = (W && W.env && W.env._lightMul != null) ? W.env._lightMul : 1.0;
  const scCol = (r, g, b) => `rgb(${Math.round(r * lm)},${Math.round(g * lm)},${Math.round(b * lm)})`;
  poly(ctx, [[cx - B, -50, cz - B], [cx + B, -50, cz - B], [cx + B, -50, cz + B], [cx - B, -50, cz + B]], isSea ? scCol(28, 68, 112) : scCol(96, 130, 88));
  // 3단계 LOD(초근거리/근거리/원거리). 바깥 단계의 "건너뛰기(skip)" 반경을 안쪽 단계의 "그리기(draw)" 반경보다
  // 한 셀만큼 작게 잡아 두 단계가 항상 살짝 겹치게 한다 - 예전엔 바깥 단계가 사각형 범위로 건너뛰고 안쪽은 원형
  // 범위로만 그려 모서리 쪽에 "건너뛰었지만 안 그려진" 틈(구멍)이 생겼다. 겹치는 쪽은 안전(약간의 중복 드로우),
  // 틈이 생기는 쪽은 사이가 비어 보이므로 항상 겹치는 방향으로 여유를 둔다.
  const cells = [];
  function addTier(S, R, skipR) {
    const n = Math.ceil(R / S), ix = Math.floor(CAM.pos[0] / S), iz = Math.floor(CAM.pos[2] / S);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const x0 = (ix + i) * S, z0 = (iz + j) * S, mx = x0 + S / 2, mz = z0 + S / 2;
      const dx = mx - CAM.pos[0], dz = mz - CAM.pos[2], dd = Math.hypot(dx, dz);
      if (dd > R) continue;                         // 이 단계의 그리기 반경 밖
      if (skipR != null && dd < skipR) continue;     // 더 촘촘한 안쪽 단계가 이미 덮는 영역(여유 포함)
      const cc = toCam([mx, 0, mz]);
      if (cc[2] < -S * 1.5 || (cc[2] < dd * 0.2 && Math.abs(cc[0]) > cc[2] * 3 + S * 3)) continue;
      cells.push([x0, z0, dd, S]);
    }
  }
  if (isSea) {
    if (W.mission === 8) {
      const ab = MISSION7.airbasePos, hw = MISSION7.airbaseHalfX, hz = MISSION7.airbaseHalfZ;
      poly(ctx, [[ab[0] - hw - 260, 1.5, ab[2] - hz - 350], [ab[0] + hw + 260, 1.5, ab[2] - hz - 350], [ab[0] + hw + 260, 1.5, ab[2] + hz + 350], [ab[0] - hw - 260, 1.5, ab[2] + hz + 350]], 'rgb(88,118,82)');
      poly(ctx, [[ab[0] - 38, 4.1, ab[2] - hz], [ab[0] + 38, 4.1, ab[2] - hz], [ab[0] + 38, 4.1, ab[2] + hz], [ab[0] - 38, 4.1, ab[2] + hz]], 'rgb(58,60,66)');
      for (let z = ab[2] - hz + 120; z < ab[2] + hz - 120; z += 140) {
        poly(ctx, [[ab[0] - 1.4, 4.3, z], [ab[0] + 1.4, 4.3, z], [ab[0] + 1.4, 4.3, z + 55], [ab[0] - 1.4, 4.3, z + 55]], 'rgb(230,230,215)');
      }
      if (W.carrier && W.carrier.alive) {
        const cp = W.carrier.pos;
        poly(ctx, [[cp[0] - 32, 16.2, cp[2] - 460], [cp[0] + 32, 16.2, cp[2] - 460], [cp[0] + 32, 16.2, cp[2] + 460], [cp[0] - 32, 16.2, cp[2] + 460]], 'rgb(52,56,62)');
        for (let z = cp[2] - 400; z < cp[2] + 400; z += 90) {
          poly(ctx, [[cp[0] - 1.2, 16.4, z], [cp[0] + 1.2, 16.4, z], [cp[0] + 1.2, 16.4, z + 40], [cp[0] - 1.2, 16.4, z + 40]], 'rgb(235,215,120)');
        }
        if (typeof drawCarrierArrestingWires3D === 'function') drawCarrierArrestingWires3D(ctx, W, cp);
      }
      return;
    }
    const rz = W.mission === 7 ? MISSION6.resupplyLineZ : W.mission === 10 ? MISSION9.resupplyLineZ : MISSION3_FLEET.resupplyLineZ;
    const hx = W.mission === 7 ? MISSION6.resupplyHalfX : W.mission === 10 ? MISSION9.resupplyHalfX : MISSION3_FLEET.resupplyHalfX;
    poly(ctx, [[-hx, 2, rz - 120], [hx, 2, rz - 120], [hx, 2, rz + 120], [-hx, 2, rz + 120]], 'rgba(80,220,255,0.45)');
    return;
  }
  const NEAR_S = 50, NEAR_R = 2000, FINE_S = 250, FINE_R = 6000, COARSE_S = 1500, COARSE_R = 36000;
  if (CAM.pos[1] - terrainH(CAM.pos[0], CAM.pos[2]) < 3000) addTier(NEAR_S, NEAR_R, null);
  addTier(FINE_S, FINE_R, NEAR_R - FINE_S);
  addTier(COARSE_S, COARSE_R, FINE_R - COARSE_S);

  const hCache = new Map();
  const cachedH = (x, z) => {
    const key = x * 1048576 + z;
    let v = hCache.get(key);
    if (v === undefined) { v = terrainH(x, z); hCache.set(key, v); }
    return v;
  };
  const drawList = cells.map(([x0, z0, dd, cw]) => ({
    dd,
    draw: () => {
      const h00 = cachedH(x0, z0), h10 = cachedH(x0 + cw, z0), h01 = cachedH(x0, z0 + cw), h11 = cachedH(x0 + cw, z0 + cw);
      const cs = cellColor(h00, h10, h01, h11, cw);
      let baseCol = [Math.round(cs.col[0] * lm), Math.round(cs.col[1] * lm), Math.round(cs.col[2] * lm)];
      // 미션 4.5: 레이더 역원뿔에 비춰지고 산벽에 가려지지 않은 지형 타일은 사진처럼 형광 녹색으로 하이라이트!
      if (W && W.mission === 5.5 && !W.b61Detonated && cw <= 250) {
        const glow = calcRadarGroundGlow(W, x0 + cw * 0.5, (h00 + h11) * 0.5, z0 + cw * 0.5);
        if (glow > 0) {
          baseCol = [
            Math.round(baseCol[0] * (1 - glow * 0.72) + 30 * glow),
            Math.round(Math.min(255, baseCol[1] + 140 * glow)),
            Math.round(baseCol[2] * (1 - glow * 0.65) + 50 * glow),
          ];
        }
      }
      poly(ctx, [[x0, h00, z0], [x0 + cw, h10, z0], [x0 + cw, h11, z0 + cw], [x0, h01, z0 + cw]], rgb(baseCol, cs.sh, clamp(dd / COARSE_R, 0, 1) * 0.85));
    }
  }));

  // 미션 4.5: 지상의 레이더 진지에서 하늘로 뻗어 오르는 녹색 역원뿔(Inverted Cone) 조각들을 지형 타일과 함께 카메라 거리순(Painter's Algorithm)으로 정렬!
  // -> 내 시선 앞의 산 능선에 가려진 부분은 산 타일이 덮어써서 자연스럽게 안 보이게 처리됨
  if (W && W.mission === 5.5 && !W.b61Detonated) {
    collectRadarConePolys(ctx, W, drawList);
  }
  drawList.sort((a, b) => b.dd - a.dd);
  for (const item of drawList) item.draw();
  if (W && W.mission === 5.5) {
    // 미션 5.5: 남쪽 해상 PTOS 엔터프라이즈 비행갑판 표시 + 적 전방 공군기지(x=-11000, z=42000) 활주로 표시
    const cp = MISSION45.carrierPos;
    poly(ctx, [[cp[0] - 32, 16.2, cp[2] - 460], [cp[0] + 32, 16.2, cp[2] - 460], [cp[0] + 32, 16.2, cp[2] + 460], [cp[0] - 32, 16.2, cp[2] + 460]], 'rgb(52,56,62)');
    for (let z = cp[2] - 400; z < cp[2] + 400; z += 90) {
      poly(ctx, [[cp[0] - 1.2, 16.4, z], [cp[0] + 1.2, 16.4, z], [cp[0] + 1.2, 16.4, z + 40], [cp[0] - 1.2, 16.4, z + 40]], 'rgb(235,215,120)');
    }
    if (typeof drawCarrierArrestingWires3D === 'function') drawCarrierArrestingWires3D(ctx, W, cp);
    const af = MISSION45.airfieldPos, afY = terrainH(af[0], af[2]) + 0.5;
    poly(ctx, [[af[0] - 35, afY, af[2] - 1200], [af[0] + 35, afY, af[2] - 1200], [af[0] + 35, afY, af[2] + 1200], [af[0] - 35, afY, af[2] + 1200]], 'rgb(60,55,55)');
  } else if (!MISSION4_ACTIVE) { // 공항 활주로/표지(원점 기준) - 미션5(협곡)는 공항 생략
    poly(ctx, [[-35, 0.3, -1500], [35, 0.3, -1500], [35, 0.3, 1500], [-35, 0.3, 1500]], 'rgb(60,60,64)');
    for (let z = -1400; z < 1400; z += 120) poly(ctx, [[-1.2, 0.4, z], [1.2, 0.4, z], [1.2, 0.4, z + 45], [-1.2, 0.4, z + 45]], 'rgb(220,220,210)');
    poly(ctx, [[-35, 0.4, 1480], [35, 0.4, 1480], [35, 0.4, 1500], [-35, 0.4, 1500]], 'rgb(230,230,230)');
    poly(ctx, [[-35, 0.4, -1500], [35, 0.4, -1500], [35, 0.4, -1480], [-35, 0.4, -1480]], 'rgb(230,230,230)');
    for (const [bx, bz, bw, bh] of [[160, -200, 60, 14], [160, 80, 40, 10], [220, -420, 50, 18], [-180, 300, 70, 12]]) drawBox(ctx, bx, bz, bw, bh);
  }
}
function drawBox(ctx, x, z, w, h) {
  const a = w / 2, d = w / 3;
  poly(ctx, [[x - a, 0, z - d], [x + a, 0, z - d], [x + a, h, z - d], [x - a, h, z - d]], 'rgb(120,120,125)');
  poly(ctx, [[x - a, 0, z + d], [x + a, 0, z + d], [x + a, h, z + d], [x - a, h, z + d]], 'rgb(105,105,110)');
  poly(ctx, [[x - a, 0, z - d], [x - a, 0, z + d], [x - a, h, z + d], [x - a, h, z - d]], 'rgb(100,100,106)');
  poly(ctx, [[x + a, 0, z - d], [x + a, 0, z + d], [x + a, h, z + d], [x + a, h, z - d]], 'rgb(130,130,136)');
  poly(ctx, [[x - a, h, z - d], [x + a, h, z - d], [x + a, h, z + d], [x - a, h, z + d]], 'rgb(150,150,156)');
}

// ---------- 월드 오브젝트 ----------
// 카메라(또는 플레이어 기체)에서 표적까지 지형에 가려지지 않고 시선이 통하는지 판정
function isTargetVisibleFromPos(eyePos, targetPos, extraY) {
  const tp = [targetPos[0], targetPos[1] + (extraY != null ? extraY : 12), targetPos[2]];
  const dv = V.sub(tp, eyePos), dist = V.len(dv);
  if (dist < 60) return true;
  const steps = Math.min(90, Math.max(8, Math.ceil(dist / 350)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = eyePos[0] + dv[0] * t, y = eyePos[1] + dv[1] * t, z = eyePos[2] + dv[2] * t;
    if (y < terrainH(x, z) + 2) return false;
  }
  return true;
}

function drawWorld(ctx, W) {
  const items = [], P = W.player;
  const add = (pos, fn) => { const c = toCam(pos); if (c[2] > 1) items.push([c[2], fn]); };
  if (P.alive && P.hasTfr && P.tfrOn && typeof drawTfrRibbon3D === 'function') {
    drawTfrRibbon3D(ctx, W, P);
  }
  if (P.alive) add(P.pos, () => drawAc(ctx, P, [150, 160, 178], null, 0, MODELS[P.ac.key]));
  for (const jo of (W.jettisonObjs || [])) if (jo.alive) add(jo.pos, () => {
    const s = proj(jo.pos); if (!s) return;
    ctx.fillStyle = '#89a'; ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(s[0], s[1], 6, 2.5, jo.t * 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  for (const e of W.escorts) if (e.alive && isTargetVisibleFromPos(CAM.pos, e.pos, 4)) add(e.pos, () => (e.ace && ACES[e.ace]) ? drawEnemy(ctx, e, ACES[e.ace].col, [1, 1, 1], MODELS[e.ace]) : e.isSubRafale ? drawEnemy(ctx, e, [122, 136, 152], [1, 1, 1], MODELS.rafale) : e.isM6Uav ? drawEnemy(ctx, e, e.uavRole === 'SHIELD' ? [85, 110, 135] : [62, 70, 84], [1, 1, 1], MODELS.mq101) : drawEnemy(ctx, e, [175, 85, 70], [1, 1, 1], (e.model && MODELS[e.model]) ? MODELS[e.model] : (ENEMY_TYPES[e.code] ? MODELS[ENEMY_TYPES[e.code].model] : undefined)));
  for (const a of W.allies || []) if (isTargetVisibleFromPos(CAM.pos, a.pos, 8)) add(a.pos, () => drawAlly(ctx, a));
  if (W.cutscene) {
    const cs = W.cutscene;
    if (cs.mode === 'icbm_fail') {
      const imp = cs.reentry && cs.reentry.impacted;
      for (const b of (cs.hqBldgs || [])) {
        const bp = [b.x, terrainH(b.x, b.z), b.z];
        add(bp, () => {
          if (!imp) {
            drawBlock(ctx, bp, b.hw, b.h, b.hd, 0, b.col, 0.12);
          } else {
            drawBlock(ctx, bp, b.hw, Math.max(4, b.h * 0.22), b.hd, 0, [32, 28, 26], 0.12);
          }
        });
      }
      if (cs.reentry && !cs.reentry.impacted) {
        add(cs.reentry.pos, () => drawCutsceneReentry(ctx, cs.reentry));
      } else if (imp) {
        add(cs.hqPos, () => drawMushroomCloud(ctx, cs.hqPos, cs.t - 2.8));
      }
    }
    if (cs.icbm) add(cs.icbm.pos, () => drawCutsceneIcbm(ctx, cs.icbm));
    if (cs.missiles && cs.missiles.length) {
      for (const cm of cs.missiles) add(cm.pos, () => drawCutsceneMissile(ctx, cm));
    }
    if (cs.ac) {
      const ca = cs.ac;
      add(ca.pos, () => { drawAc(ctx, ca, (ACES[ca.ace] ? ACES[ca.ace].col : [140, 150, 165]), null, V.dist(CAM.pos, ca.pos), MODELS[ca.ace]); drawCutsceneTrail(ctx, ca); });
    }
    if (cs.actors && cs.actors.length) {
      for (const act of cs.actors) {
        add(act.pos, () => {
          drawAc(ctx, act, act.col, act.scale || [1, 1, 1], V.dist(CAM.pos, act.pos), MODELS[act.modelKey]);
          drawCutsceneTrail(ctx, act);
        });
      }
    }
    if (cs.awacs) {
      const aw = cs.awacs;
      add(aw.pos, () => {
        drawAc(ctx, aw, aw.col, aw.scale || [2, 2, 2], V.dist(CAM.pos, aw.pos), MODELS[aw.modelKey]);
        drawCutsceneTrail(ctx, aw);
      });
    }
  }
  if (W.aas && W.aas.alive) add(W.aas.pos, () => drawAasObj(ctx, W, W.aas));
  if (W.sub && W.sub.alive) add([W.sub.pos[0], 0, W.sub.pos[2]], () => drawSubmarineObj(ctx, W, W.sub));
  if (W.xanxus && W.xanxus.alive) add(W.xanxus.pos, () => drawXanxusObj(ctx, W, W.xanxus));
  if (W.chandelier && W.chandelier.alive) add(W.chandelier.pos, () => drawChandelierObj(ctx, W, W.chandelier));
  if (W.stonehenge && W.stonehenge.alive) add(W.stonehenge.pos || MISSION12.centerPos, () => drawStonehengeObj(ctx, W, W.stonehenge));
  for (const shl of (W.shShells || [])) if (shl.alive) add(shl.pos, () => drawStonehengeShellObj(ctx, shl));
  for (const sw of (W.shShockwaves || [])) add(sw.pos, () => drawStonehengeShockwaveObj(ctx, sw));
  for (const b of W.bombers) if (b.alive && !b.isAasPart && !b.isSubPart) add(b.pos, () => drawEnemy(ctx, b, [88, 94, 82], [3.2, 2.2, 3.6]));
  for (const t of (W.torpedoes || [])) if (t.alive) add(t.pos, () => drawTorpedoObj(ctx, t));
  for (const r of (W.asrocs || [])) if (r.alive) add(r.pos, () => drawKh47MissileObj(ctx, r));
  for (const w of W.wingmen || []) if (w.alive) {
    const wCol = w.isX40TlsUav ? [210, 218, 228] : [70, 130, 200];
    add(w.pos, () => drawEnemy(ctx, w, wCol, [1, 1, 1], w.model ? MODELS[w.model] : undefined));
    if (w.isX40TlsUav && w.uavTls && w.uavTls.beamP0 && w.uavTls.beamP1) {
      const bp0 = w.uavTls.beamP0, bp1 = w.uavTls.beamP1;
      add(bp0, () => {
        const seg = clipBeam2D(bp0, bp1);
        if (!seg) return;
        const s0 = seg[0], s1 = seg[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 35, 95, 0.55)';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 215, 230, 0.96)';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        const g = ctx.createRadialGradient(s1[0], s1[1], 1, s1[0], s1[1], 11);
        g.addColorStop(0, 'rgba(255, 240, 245, 0.95)');
        g.addColorStop(0.45, 'rgba(255, 45, 95, 0.75)');
        g.addColorStop(1, 'rgba(255, 0, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s1[0], s1[1], 11, 0, 7); ctx.fill();
        ctx.restore();
      });
    }
  }
  for (const pt of (W.patrols || [])) if (pt.alive) add(pt.pos, () => drawEnemy(ctx, pt, [110, 180, 195], [1.75, 1.45, 1.75], MODELS.su24));
  for (const g of W.ground) if (isTargetVisibleFromPos(CAM.pos, g.pos, g.kind === 'ship' ? 22 : 12)) add(g.pos, () => drawGround(ctx, g));
  for (const b of W.bombs) add(b.pos, () => drawBombObj(ctx, b));
  for (const sm of W.sams) add(sm.pos, () => drawSamMissile(ctx, sm));
  for (const am of W.altMissiles) add(am.pos, () => drawAltMissile(ctx, am));
  for (const a of W.agms) add(a.pos, () => drawAgmMissileObj(ctx, a));
  for (const a of W.kh59s) add(a.pos, () => drawKh59MissileObj(ctx, a));
  for (const a of W.kh47s) add(a.pos, () => drawKh47MissileObj(ctx, a));
  for (const a of (W.ashms || [])) if (a.alive) add(a.pos, () => drawKh47MissileObj(ctx, a));
  for (const a of (W.kh31ps || [])) if (a.alive) add(a.pos, () => drawKh47MissileObj(ctx, a));
  for (const a of (W.kh69s || [])) if (a.alive) add(a.pos, () => drawKh47MissileObj(ctx, a));
  for (const a of (W.sdbs || [])) if (a.alive) add(a.pos, () => drawSdbBombObj(ctx, a));
  // ADFX-02 ZOI-TLS 연속 레이저 빔 & 조준선 3D 렌더링 (플레이어 및 보스 공통)
  for (const u of [W.player, ...(W.escorts || [])]) {
    if (!u || !u.alive || !u.tls || u.tls.state === 'IDLE') continue;
    const podPos = V.add(u.pos, V.add(V.mul(u.u, 1.35), V.mul(u.f, 1.5)));
    const p1 = V.madd(podPos, u.tls.aimDir, (typeof ADFX_TLS_SPEC !== 'undefined' ? ADFX_TLS_SPEC.range : 28000));
    add(podPos, () => {
      const seg = clipBeam2D(podPos, p1);
      if (seg) {
        const s0 = seg[0], s1 = seg[1];
        ctx.save();
        if (u.tls.state === 'CHARGE') {
          ctx.strokeStyle = 'rgba(255, 60, 90, 0.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([12, 8]);
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
          ctx.setLineDash([]);
        } else if (u.tls.state === 'FIRE') {
          ctx.strokeStyle = 'rgba(255, 25, 65, 0.36)';
          ctx.lineWidth = 18;
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 75, 110, 0.85)';
          ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 240, 245, 0.98)';
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        }
        ctx.restore();
      }
    });
  }
  // ADFX-02 IEPWS (ECM+DIRCM) 후방·측면 방어막 3D 링 연출
  for (const u of [W.player, ...(W.escorts || [])]) {
    if (!u || !u.alive || typeof isIepwsActiveOn !== 'function' || !isIepwsActiveOn(u)) continue;
    add(u.pos, () => {
      const s = proj(u.pos);
      const c = toCam(u.pos);
      if (s && c[2] > 10) {
        const rPx = clamp((28 * FOCAL) / c[2], 18, 95);
        ctx.save();
        ctx.strokeStyle = 'rgba(85, 216, 255, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 5]);
        ctx.beginPath(); ctx.arc(s[0], s[1], rPx, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        txt(ctx, u.kind === 'player' ? `IEPWS SHIELD (${u.iepwsT.toFixed(1)}s)` : 'IEPWS REAR SHIELD [HEAD-ON ONLY]', s[0], s[1] + rPx + 14, '#55d8ff', 'center', 11);
        ctx.restore();
      }
    });
  }
  // MPBM 비행 탄체 및 거대 화염폭풍 구름(340m 반경) 3D 렌더링
  for (const m of (W.mpbms || [])) if (m.alive) add(m.pos, () => {
    if (m.trail && m.trail.length > 1) {
      ctx.strokeStyle = 'rgba(255, 155, 60, 0.75)'; ctx.lineWidth = 2.8; ctx.beginPath();
      let first = true; for (const p of [...m.trail, m.pos]) { const q = proj(p); if (!q) { first = true; continue; } if (first) { ctx.moveTo(q[0], q[1]); first = false; } else ctx.lineTo(q[0], q[1]); }
      ctx.stroke();
    }
    const s = proj(m.pos);
    if (s) {
      ctx.fillStyle = '#ffb84a'; ctx.beginPath(); ctx.arc(s[0], s[1], 4.5, 0, Math.PI * 2); ctx.fill();
      txt(ctx, m.unguided ? 'MPBM ROCKET' : 'MPBM', s[0], s[1] - 10, '#ff9a3c', 'center', 10);
    }
  });
  for (const b of (W.mpbmBlasts || [])) add(b.pos, () => {
    const s = proj(b.pos), c = toCam(b.pos);
    if (s && c[2] > 15) {
      const curR = b.maxR * (0.45 + 0.55 * Math.pow(b.t / b.dur, 0.35));
      const rPx = clamp((curR * FOCAL) / c[2], 12, 420);
      const alpha = clamp(1 - b.t / b.dur, 0, 1);
      ctx.save();
      const g = ctx.createRadialGradient(s[0], s[1], rPx * 0.08, s[0], s[1], rPx);
      g.addColorStop(0, `rgba(255, 245, 190, ${(0.88 * alpha).toFixed(2)})`);
      g.addColorStop(0.45, `rgba(255, 115, 30, ${(0.68 * alpha).toFixed(2)})`);
      g.addColorStop(0.85, `rgba(185, 35, 15, ${(0.35 * alpha).toFixed(2)})`);
      g.addColorStop(1, 'rgba(80, 15, 10, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s[0], s[1], rPx, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(255, 165, 65, ${(0.75 * alpha).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s[0], s[1], rPx, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  });
  for (const a of (W.admms || [])) if (a.alive) add(a.pos, () => {
    const isBmlu = a.type === 'bmlu';
    if (a.trail.length > 1) {
      ctx.strokeStyle = isBmlu ? 'rgba(255, 145, 45, 0.78)' : 'rgba(255, 85, 120, 0.72)'; ctx.lineWidth = 2; ctx.beginPath();
      let first = true; for (const p of [...a.trail, a.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; }
      ctx.stroke();
    }
    const s = proj(a.pos), s2 = proj(V.madd(a.pos, V.norm(a.vel), -9));
    if (s && s2) { ctx.strokeStyle = isBmlu ? '#ff9a3c' : '#ff4a6a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
  });
  for (const m of W.missiles) add(m.pos, () => {
    if (m.trail.length > 1) {
      ctx.strokeStyle = 'rgba(230,230,230,0.55)'; ctx.lineWidth = 2; ctx.beginPath();
      let first = true; for (const p of [...m.trail, m.pos]) { const s = proj(p); if (!s) { first = true; continue; } first ? ctx.moveTo(s[0], s[1]) : ctx.lineTo(s[0], s[1]); first = false; }
      ctx.stroke();
    }
    const s = proj(m.pos), s2 = proj(V.madd(m.pos, V.norm(m.vel), -10));
    if (s && s2) { ctx.strokeStyle = m.owner.kind === 'player' ? '#fff' : '#ff6a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
    if (s && m.owner.kind === 'player') { // 내 미사일 마커 (유도 상실 시 회색). IIR(AIM-9X)은 발사 전 락온 유지 시간으로 시드된 lockT(발사 후 고정)를 초록→파랑으로 표시, 100%(면역)면 점멸
      let col = '#fff';
      if (m.lost) col = 'rgba(150,150,150,0.9)';
      else if (m.reacq) col = '#fa0';   // 재포착 탐색 중(자체 레이더 가동, 추진 없음): 주황
      else if (m.w && m.w.manualTerminalStt && !m.illum) col = '#ffd24a'; // R-27ER: TWS 중간유도 중 (수동 STT 대기: 노란색)
      else if (m.insMode) col = '#6cf'; // MICA EM NG: INS 관성항법 예상 위치 비행 중: 하늘색
      else if (m.loal && !m.seekOn) col = '#6cf';   // LOAL 데이터링크 구간(시커 꺼짐): 하늘색, 시커 활성 후에는 IIR 색(면역 0%)
      else if (isIirAim9(m)) col = iirDwellColor(clamp(m.lockT / iirFullLockT(m), 0, 1), W);
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.strokeRect(s[0] - 7, s[1] - 7, 14, 14);
    }
  });
  for (const d of W.decoys) add(d.pos, () => {
    const s = proj(d.pos); if (!s) return;
    if (d.type === 'flare') { const g = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], 12); g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(1, 'rgba(255,120,30,0)'); ctx.fillStyle = g; ctx.fillRect(s[0] - 12, s[1] - 12, 24, 24); }
    else { ctx.fillStyle = 'rgba(235,235,235,0.5)'; ctx.fillRect(s[0] - 2, s[1] - 2, 4, 4); }
  });
  for (const f of W.fx) if (f.type !== 'railBeam' && f.type !== 'sigVapor' && f.type !== 'sigSnap') add(f.pos, () => {
    const c = toCam(f.pos), s = toScr(c), r = Math.min(200, (f.t * (f.big ? 90 : 60) + 6) * FOCAL / c[2]);
    ctx.fillStyle = `rgba(255,${160 - f.t * 70 | 0},40,${Math.max(0, 0.8 - f.t * 0.4)})`; ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, 7); ctx.fill();
  });
  for (const f of W.fx) if (f.type === 'sigVapor' || f.type === 'sigSnap') add(f.pos, () => {
    const c = toCam(f.pos); if (!c || c[2] < 2) return;
    const s = toScr(c);
    const frac = clamp(f.t / Math.max(0.1, f.dur || 0.75), 0, 1);
    const worldR = (f.r0 || 4) + ((f.r1 || 26) - (f.r0 || 4)) * frac;
    const scrR = clamp((worldR * FOCAL) / c[2], 1.5, 160);
    const alpha = Math.max(0, (1 - frac) * (f.type === 'sigSnap' ? 0.85 : 0.48));
    if (alpha <= 0.01) return;
    ctx.save();
    if (f.type === 'sigVapor') {
      const g = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], scrR);
      g.addColorStop(0, `rgba(242,248,255,${alpha.toFixed(2)})`);
      g.addColorStop(0.55, `rgba(218,232,248,${(alpha * 0.55).toFixed(2)})`);
      g.addColorStop(1, 'rgba(200,220,245,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s[0], s[1], scrR, 0, 7); ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(150,238,255,${alpha.toFixed(2)})`;
      ctx.lineWidth = Math.max(1.2, 4.2 * (1 - frac));
      ctx.beginPath(); ctx.arc(s[0], s[1], scrR, 0, 7); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${(alpha * 0.75).toFixed(2)})`;
      ctx.lineWidth = Math.max(0.8, 1.8 * (1 - frac));
      ctx.beginPath(); ctx.arc(s[0], s[1], scrR * 0.72, 0, 7); ctx.stroke();
    }
    ctx.restore();
  });
  for (const b of W.bullets) { const s = proj(b.pos), s2 = proj(V.madd(b.pos, b.vel, b.isPulseLaser ? -0.055 : -0.03)); if (s && s2) { ctx.strokeStyle = b.side === 0 ? (b.isDu ? '#ff7830' : '#ffe36a') : (b.isPulseLaser ? '#55ffff' : '#ff9a6a'); ctx.lineWidth = b.isPulseLaser ? 3.4 : (b.isDu ? 2.4 : 1.5); ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); } }
  // Su-57 DIRCM 붉은 레이저 빔 렌더링 (기체 -> 적 IR/IIR 미사일)
  for (const unit of [P, ...W.escorts]) {
    if (unit && unit.alive && unit.dircmTgt && unit.dircmTgt.alive) {
      const mTgt = unit.dircmTgt;
      add(mTgt.pos, () => {
        const origPos = V.madd(unit.pos, unit.u, 0.9);
        const s0 = proj(origPos), s1 = proj(mTgt.pos);
        if (!s0 || !s1) return;
        ctx.save();
        // 외곽 붉은 글로우 빔 + 중심 코어 레이저 + 미사일 시커 위 레이저 스팟
        ctx.strokeStyle = 'rgba(255, 35, 35, 0.45)';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 90, 90, 0.95)';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        const g = ctx.createRadialGradient(s1[0], s1[1], 1, s1[0], s1[1], 14);
        g.addColorStop(0, 'rgba(255, 220, 220, 1)');
        g.addColorStop(0.4, 'rgba(255, 40, 40, 0.9)');
        g.addColorStop(1, 'rgba(255, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s1[0], s1[1], 14, 0, 7); ctx.fill();
        if (unit.kind === 'player') {
          const pct = Math.min(100, Math.round(((unit.dircmTime || 0) / (typeof DIRCM !== 'undefined' ? DIRCM.maxT : 1.5)) * 100));
          txt(ctx, `DIRCM LASER ${pct}%`, s1[0], s1[1] - 16, '#ff4a4a', 'center', 12);
        }
        ctx.restore();
      });
    }
  }
  // EML 레일건 조준 레이저(5초 차징 중 붉은 빛) 및 플레이어 0번 슬롯 선택 시 리드 조준선 렌더링
  for (const unit of [P, ...W.escorts]) {
    if (!unit || !unit.alive || !unit.rg) continue;
    const isCharging = unit.rg.state === 'CHARGE';
    const hasRgUnit = !!(unit.hasRailgun || (unit.ac && unit.ac.hasRailgun));
    const hasReadyRg = Array.isArray(unit.rg.chargeCds) ? unit.rg.chargeCds.some((c) => c <= 0) : (unit.rg.cd <= 0);
    const isPlayerAim = unit.kind === 'player' && unit.wsel === 0 && hasRgUnit && hasReadyRg;
    if (isCharging || isPlayerAim) {
      const aimDir = isCharging ? unit.rg.aimDir : (sttLockedTarget(P) ? calcRailgunAimDir(P, sttLockedTarget(P)) : P.f);
      const rSpec = (typeof getRailgunSpec === 'function') ? getRailgunSpec(unit) : RAILGUN;
      let p0 = V.madd(unit.pos, unit.f, 9);
      if (rSpec.twinBarrels && rSpec.barrelOffset) {
        p0 = V.madd(p0, unit.r || [1, 0, 0], (unit.rg.barrelSide || -1) * rSpec.barrelOffset);
      }
      const p1 = V.madd(p0, aimDir, rSpec.range);
      add(p0, () => {
        const cp = clipBeam2D(p0, p1);
        if (!cp) return;
        const s0 = cp[0], s1 = cp[1];
        ctx.save();
        ctx.strokeStyle = isCharging ? 'rgba(255, 25, 25, 0.58)' : 'rgba(110, 220, 255, 0.35)';
        ctx.lineWidth = isCharging ? 6 : 2;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        if (isCharging) {
          ctx.strokeStyle = 'rgba(255, 175, 175, 0.95)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        }
        ctx.restore();
      });
    }
  }
  for (const f of W.fx) {
    if (f.type !== 'railBeam') continue;
    add(f.p0, () => drawRailgunBeam3D(ctx, f));
    if (f.impactPts && f.impactPts.length) {
      const pal = RAILGUN_PALETTES[f.palette] || RAILGUN_PALETTES.eml_cyan;
      for (let i = 0; i < f.impactPts.length; i++) {
        const imp = f.impactPts[i];
        if (!imp || !imp.pos) continue;
        add(imp.pos, () => drawRailgunImpactStarburst(ctx, imp, f.t, pal, (f.seed || 17) + i * 31));
      }
    }
  }
  if (W.nukeWave) {
    const nw = W.nukeWave;
    add(nw.pos, () => drawNukeBlastWave(ctx, nw));
  }
  items.sort((a, b) => b[0] - a[0]);
  for (const g of W.ground) if (g.kind === 'sam' && isTargetVisibleFromPos(CAM.pos, g.pos, 12)) drawGroundPad(ctx, g); // 묶음(SAM 기준 ±70m) 지표 패치: 표적 모델 전에
  for (const it of items) it[1]();
}

// ---------- 레일건 5레이어 시네마틱 3D VFX (포구 충격파 링 · 궤적 연기 · 플라즈마 코어 · 탄착 스타버스트) ----------
const RAILGUN_PALETTES = {
  eml_cyan: {
    core: [255, 255, 255], mid: [115, 228, 255], outer: [38, 148, 255],
    ring: [222, 246, 255], ringRim: [78, 128, 168], smoke: [188, 220, 242], burst: [152, 236, 255],
  },
  cfa_gold: {
    core: [255, 255, 252], mid: [255, 228, 152], outer: [255, 162, 58],
    ring: [250, 244, 232], ringRim: [118, 108, 96], smoke: [232, 224, 212], burst: [255, 214, 118],
  },
  cordium_orange: {
    core: [255, 246, 230], mid: [255, 134, 38], outer: [248, 46, 18],
    ring: [255, 198, 138], ringRim: [152, 46, 22], smoke: [238, 152, 112], burst: [255, 118, 30],
  },
  naval_blue: {
    core: [255, 255, 255], mid: [92, 196, 255], outer: [26, 102, 255],
    ring: [204, 236, 255], ringRim: [64, 106, 148], smoke: [176, 208, 236], burst: [116, 212, 255],
  },
  xanxus_amber: {
    core: [255, 250, 238], mid: [255, 180, 68], outer: [232, 92, 22],
    ring: [255, 226, 180], ringRim: [118, 88, 66], smoke: [218, 198, 174], burst: [255, 166, 54],
  },
  chandelier_icegold: {
    core: [255, 255, 255], mid: [255, 222, 136], outer: [88, 198, 255],
    ring: [234, 246, 255], ringRim: [112, 134, 156], smoke: [214, 230, 242], burst: [255, 208, 116],
  },
  stonehenge_hyper: {
    core: [255, 255, 255], mid: [148, 236, 255], outer: [48, 162, 255],
    ring: [240, 248, 255], ringRim: [164, 156, 142], smoke: [220, 226, 234], burst: [178, 242, 255],
  },
};

function rgRgba(c, a) {
  return `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

function traceRailgunRing3D(ctx, center, perpU, perpV, radius, segs) {
  let pen = false;
  let drawn = 0;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a) * radius, sa = Math.sin(a) * radius;
    const wp = [
      center[0] + perpU[0] * ca + perpV[0] * sa,
      center[1] + perpU[1] * ca + perpV[1] * sa,
      center[2] + perpU[2] * ca + perpV[2] * sa,
    ];
    const cam = toCam(wp);
    if (cam[2] < 1.5) { pen = false; continue; }
    const sc = toScr(cam);
    if (sc[0] < -400 || sc[0] > VW + 400 || sc[1] < -400 || sc[1] > VH + 400) {
      if (pen) { ctx.lineTo(sc[0], sc[1]); drawn++; }
      pen = false;
      continue;
    }
    if (pen) { ctx.lineTo(sc[0], sc[1]); drawn++; }
    else ctx.moveTo(sc[0], sc[1]);
    pen = true;
  }
  return drawn > 0;
}

function drawRailgunBeam3D(ctx, f) {
  const t = f.t || 0;
  const dur = f.dur || 2.0;
  if (t >= dur) return;
  const s = f.scale || (f.widthMul ? f.widthMul * 1.4 : 1.0);
  const pal = RAILGUN_PALETTES[f.palette] || RAILGUN_PALETTES.eml_cyan;
  const seed = f.seed || 17;
  const p0 = f.p0, p1 = f.p1;
  let dir = f.dir, perpU = f.perpU, perpV = f.perpV, len = f.len;
  if (!dir || !perpU || !perpV) {
    const dVec = V.sub(p1, p0);
    len = V.len(dVec);
    dir = len > 1e-4 ? V.mul(dVec, 1 / len) : [0, 0, 1];
    const refUp = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    perpU = V.norm(V.cross(refUp, dir));
    perpV = V.cross(dir, perpU);
  }
  const pScale = Math.pow(s, 0.78);
  const rScale = Math.pow(s, 1.2);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // [Layer 4] 잔류 이온화 연기 / 증기 궤적 (섬광이 사라진 뒤에도 dur까지 부드럽게 잔류)
  const smokeFade = Math.min(1, t / 0.12) * Math.pow(Math.max(0, 1 - t / dur), 1.32);
  if (smokeFade > 0.015) {
    const smokeLen = Math.min(len || 4000, 1800 * rScale);
    const pSmokeEnd = V.madd(p0, dir, smokeLen);
    const cpSmoke = clipBeam2D(p0, pSmokeEnd);
    if (cpSmoke) {
      const s0 = cpSmoke[0], s1 = cpSmoke[1];
      const sw = Math.min(54, (5.5 + t * 11.5) * pScale);
      ctx.strokeStyle = rgRgba(pal.smoke, smokeFade * 0.24);
      ctx.lineWidth = Math.max(1.5, sw);
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      ctx.strokeStyle = rgRgba(pal.ring, smokeFade * 0.14);
      ctx.lineWidth = Math.max(1, sw * 0.45);
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
    }

    const puffDists = [2.5, 9, 20, 38, 65, 105, 165, 250, 380, 560, 820];
    for (let i = 0; i < puffDists.length; i++) {
      const dist = puffDists[i] * rScale;
      if (dist > (len || 4000)) break;
      const drift = t * (1.1 + (i % 3) * 0.55) * rScale;
      const ang = seed * 0.37 + i * 2.13;
      const wp = [
        p0[0] + dir[0] * dist + (perpU[0] * Math.cos(ang) + perpV[0] * Math.sin(ang)) * drift,
        p0[1] + dir[1] * dist + (perpU[1] * Math.cos(ang) + perpV[1] * Math.sin(ang)) * drift + t * 1.4 * rScale,
        p0[2] + dir[2] * dist + (perpU[2] * Math.cos(ang) + perpV[2] * Math.sin(ang)) * drift,
      ];
      const cam = toCam(wp);
      if (cam[2] < 2.5) continue;
      const sc = toScr(cam);
      if (sc[0] < -160 || sc[0] > VW + 160 || sc[1] < -160 || sc[1] > VH + 160) continue;
      const worldR = (1.6 + t * 3.4 + i * 0.35) * rScale;
      const rPx = Math.max(2.5, Math.min(125, (worldR / cam[2]) * FOCAL));
      const pAlpha = smokeFade * (0.28 - i * 0.014);
      if (pAlpha <= 0.01) continue;
      const g = ctx.createRadialGradient(sc[0], sc[1], rPx * 0.1, sc[0], sc[1], rPx);
      g.addColorStop(0, rgRgba(pal.smoke, pAlpha));
      g.addColorStop(0.55, rgRgba(pal.ringRim, pAlpha * 0.45));
      g.addColorStop(1, rgRgba(pal.smoke, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sc[0], sc[1], rPx, 0, Math.PI * 2); ctx.fill();
    }
  }

  // [Layer 3] 초고속 플라즈마 빔 코어 + 외곽 글로우 + 포구 아크 스파크
  const beamDur = 0.56 + Math.min(0.32, s * 0.06);
  if (t < beamDur) {
    const beamA = Math.pow(Math.max(0, 1 - t / beamDur), 1.45);
    const cp = clipBeam2D(p0, p1);
    if (cp) {
      const s0 = cp[0], s1 = cp[1];
      ctx.strokeStyle = rgRgba(pal.outer, beamA * 0.34);
      ctx.lineWidth = Math.max(2, Math.min(68, 22 * pScale * beamA));
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      ctx.strokeStyle = rgRgba(pal.mid, beamA * 0.74);
      ctx.lineWidth = Math.max(1.5, Math.min(34, 10.5 * pScale * beamA));
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      ctx.strokeStyle = rgRgba(pal.core, Math.min(1, beamA * 1.15));
      ctx.lineWidth = Math.max(1, Math.min(14, 3.8 * pScale * beamA));
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
    }

    // 포구 전방 초고에너지 전자기 아크 지글 (발사 직후 0.26초)
    if (t < 0.26) {
      const arcA = (1 - t / 0.26) * 0.72;
      const arcMaxD = Math.min(len || 2000, 150 * rScale);
      ctx.strokeStyle = rgRgba(pal.mid, arcA);
      ctx.lineWidth = Math.max(1, 1.8 * Math.min(2.4, pScale));
      for (let strand = 0; strand < 2; strand++) {
        let pen = false;
        ctx.beginPath();
        for (let k = 0; k <= 7; k++) {
          const frac = k / 7;
          const dist = frac * arcMaxD;
          const env = Math.sin(frac * Math.PI);
          const ang = seed * 0.7 + strand * 3.1 + k * 2.4 + t * 28;
          const rad = (0.7 + (k % 2) * 0.9) * rScale * env;
          const wp = [
            p0[0] + dir[0] * dist + (perpU[0] * Math.cos(ang) + perpV[0] * Math.sin(ang)) * rad,
            p0[1] + dir[1] * dist + (perpU[1] * Math.cos(ang) + perpV[1] * Math.sin(ang)) * rad,
            p0[2] + dir[2] * dist + (perpU[2] * Math.cos(ang) + perpV[2] * Math.sin(ang)) * rad,
          ];
          const cam = toCam(wp);
          if (cam[2] < 1.5) { pen = false; continue; }
          const sc = toScr(cam);
          if (pen) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]);
          pen = true;
        }
        ctx.stroke();
      }
    }
  }

  // [Layer 2] 포구 수직 3D 마하 충격파 링 + 궤적 소닉 콘덴세이션 링 (AC:AH CFA-44 시그니처 링)
  const ringDur = 0.92 + Math.min(0.45, s * 0.09);
  if (t < ringDur) {
    const ringU = Math.min(1, t / ringDur);
    const ringA = Math.pow(1 - ringU, 1.22);
    const muzzleRings = [
      // [포구 전방 오프셋 계수, 전진 속도 계수, 초기 반경, 최대 팽창 반경, 두께 배수, 진한 외곽 림 여부]
      [1.8, 12.0, 1.5, 10.5, 1.0, true],   // 메인 대형 마하 충격파 링
      [0.5, 4.5, 0.9, 6.2, 0.72, false],   // 후속 내측 고온 플라즈마 링
      [7.2, 22.0, 1.9, 7.8, 0.62, true],   // 전방 선단 압축 링
    ];
    for (let i = 0; i < muzzleRings.length; i++) {
      const mr = muzzleRings[i];
      const offD = (mr[0] + t * mr[1]) * rScale;
      const rad = (mr[2] + Math.pow(ringU, 0.54) * mr[3]) * rScale;
      const center = V.madd(p0, dir, offD);
      const camC = toCam(center);
      if (camC[2] < 1.2) continue;
      const distScale = Math.max(0.65, Math.min(2.6, (FOCAL / Math.max(30, camC[2])) * 0.08 * rScale + 0.65));
      const wMul = mr[4] * distScale * ringA;
      if (traceRailgunRing3D(ctx, center, perpU, perpV, rad, 24)) {
        if (mr[5]) {
          ctx.strokeStyle = rgRgba(pal.ringRim, ringA * 0.62);
          ctx.lineWidth = Math.max(1.5, Math.min(18, 9.2 * wMul));
          ctx.stroke();
        }
        ctx.strokeStyle = rgRgba(pal.ring, ringA * 0.88);
        ctx.lineWidth = Math.max(1.1, Math.min(11, 5.0 * wMul));
        ctx.stroke();

        ctx.strokeStyle = rgRgba(i === 1 ? pal.core : pal.mid, ringA * 0.72);
        ctx.lineWidth = Math.max(0.8, Math.min(5, 2.0 * wMul));
        ctx.stroke();
      }
    }

    // 탄도상 이격 소닉 링 (초고속 탄자 통과 압축파)
    const downDists = [28, 72, 148, 270];
    const downDur = 0.68 + Math.min(0.32, s * 0.06);
    for (let i = 0; i < downDists.length; i++) {
      const d = downDists[i] * rScale;
      if (d > (len || 4000)) break;
      const tl = t - i * 0.022;
      if (tl <= 0 || tl >= downDur) continue;
      const du = tl / downDur;
      const da = Math.pow(1 - du, 1.35) * (0.68 - i * 0.1);
      if (da <= 0.02) continue;
      const rad = (1.1 + Math.pow(du, 0.56) * (4.8 + i * 1.15)) * rScale;
      const center = V.madd(p0, dir, d);
      if (traceRailgunRing3D(ctx, center, perpU, perpV, rad, 20)) {
        ctx.strokeStyle = rgRgba(pal.ringRim, da * 0.48);
        ctx.lineWidth = Math.max(1, Math.min(10, 4.8 * pScale * da));
        ctx.stroke();
        ctx.strokeStyle = rgRgba(pal.ring, da * 0.8);
        ctx.lineWidth = Math.max(0.8, Math.min(5.5, 2.2 * pScale * da));
        ctx.stroke();
      }
    }
  }

  // [Layer 1] 포구 플라즈마 섬광 & 방사형 스파이크 (발사 직후 0.45초)
  const flashDur = 0.38 + Math.min(0.20, s * 0.045);
  if (t < flashDur) {
    const cam0 = toCam(p0);
    if (cam0[2] >= 1.5) {
      const s0 = toScr(cam0);
      if (s0[0] >= -260 && s0[0] <= VW + 260 && s0[1] >= -260 && s0[1] <= VH + 260) {
        const fu = t / flashDur;
        const fa = Math.pow(1 - fu, 1.55);
        const worldR = (5.2 + fu * 4.0) * rScale;
        const flashR = Math.max(10, Math.min(240, (worldR / cam0[2]) * FOCAL));

        const g = ctx.createRadialGradient(s0[0], s0[1], 0, s0[0], s0[1], flashR);
        g.addColorStop(0, rgRgba(pal.core, fa));
        g.addColorStop(0.28, rgRgba(pal.mid, fa * 0.85));
        g.addColorStop(0.65, rgRgba(pal.outer, fa * 0.38));
        g.addColorStop(1, rgRgba(pal.outer, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s0[0], s0[1], flashR, 0, Math.PI * 2); ctx.fill();

        // 8방향 테이퍼드 포구 플라즈마 스파이크
        const rays = 8;
        for (let i = 0; i < rays; i++) {
          const ang = (i / rays) * Math.PI * 2 + seed * 0.19;
          const rLen = flashR * ((i % 2 === 0 ? 1.55 : 1.05) + Math.sin(seed + i * 1.9) * 0.22);
          const halfW = Math.max(1.2, flashR * (i % 2 === 0 ? 0.12 : 0.07));
          const ca = Math.cos(ang), sa = Math.sin(ang);
          ctx.fillStyle = rgRgba(i % 2 === 0 ? pal.core : pal.mid, fa * 0.78);
          ctx.beginPath();
          ctx.moveTo(s0[0] - sa * halfW, s0[1] + ca * halfW);
          ctx.lineTo(s0[0] + ca * rLen, s0[1] + sa * rLen);
          ctx.lineTo(s0[0] + sa * halfW, s0[1] - ca * halfW);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  ctx.restore();
}

function drawRailgunImpactStarburst(ctx, imp, t, pal, seed) {
  const is = imp.scale || 1.0;
  const bigMul = imp.big ? 1.28 : 0.80;
  const impDur = 0.82 + Math.min(0.38, is * 0.08);
  if (t < 0 || t >= impDur) return;

  const ci = toCam(imp.pos);
  if (ci[2] < 1.5) return;
  const si = toScr(ci);
  if (si[0] < -360 || si[0] > VW + 360 || si[1] < -360 || si[1] > VH + 360) return;

  const u = t / impDur;
  const impA = Math.pow(1 - u, 1.32);
  const worldR = 11.5 * is * bigMul * (0.42 + Math.pow(u, 0.45) * 1.25);
  const baseR = Math.max(16, Math.min(320, (worldR / ci[2]) * FOCAL));

  ctx.save();

  // 1) 중심 방사형 플라즈마 블룸
  const g = ctx.createRadialGradient(si[0], si[1], 0, si[0], si[1], baseR * 1.35);
  g.addColorStop(0, rgRgba(pal.core, impA));
  g.addColorStop(0.24, rgRgba(pal.burst, impA * 0.88));
  g.addColorStop(0.60, rgRgba(pal.outer, impA * 0.42));
  g.addColorStop(1, rgRgba(pal.outer, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(si[0], si[1], baseR * 1.35, 0, Math.PI * 2); ctx.fill();

  // 2) 10방향 테이퍼드 스타버스트 충격파 광선 (AC:AH 탄착 폭발 연출)
  const rayCnt = 10;
  for (let i = 0; i < rayCnt; i++) {
    const ang = (i / rayCnt) * Math.PI * 2 + seed * 0.13 + Math.sin(seed + i * 2.7) * 0.18;
    const isLong = i % 2 === 0;
    const rayLen = baseR * ((isLong ? 2.15 : 1.35) + Math.cos(seed + i * 1.7) * 0.28) * (0.55 + Math.pow(u, 0.38) * 0.65);
    const halfW = Math.max(1.5, baseR * (isLong ? 0.14 : 0.085) * (1 - u * 0.45));
    const ca = Math.cos(ang), sa = Math.sin(ang);

    ctx.fillStyle = rgRgba(pal.burst, impA * (isLong ? 0.72 : 0.54));
    ctx.beginPath();
    ctx.moveTo(si[0] - sa * halfW, si[1] + ca * halfW);
    ctx.lineTo(si[0] + ca * rayLen, si[1] + sa * rayLen);
    ctx.lineTo(si[0] + sa * halfW, si[1] - ca * halfW);
    ctx.closePath();
    ctx.fill();

    if (isLong && u < 0.65) {
      const innerA = impA * (1 - u / 0.65);
      ctx.fillStyle = rgRgba(pal.core, innerA * 0.9);
      ctx.beginPath();
      ctx.moveTo(si[0] - sa * halfW * 0.45, si[1] + ca * halfW * 0.45);
      ctx.lineTo(si[0] + ca * rayLen * 0.72, si[1] + sa * rayLen * 0.72);
      ctx.lineTo(si[0] + sa * halfW * 0.45, si[1] - ca * halfW * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 3) 탄착 팽창 충격파 링
  const ringR = baseR * (0.52 + u * 1.15);
  ctx.strokeStyle = rgRgba(pal.ringRim, impA * 0.45);
  ctx.lineWidth = Math.max(1.5, baseR * 0.085 * impA);
  ctx.beginPath(); ctx.arc(si[0], si[1], ringR, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = rgRgba(pal.ring, impA * 0.82);
  ctx.lineWidth = Math.max(1, baseR * 0.042 * impA);
  ctx.beginPath(); ctx.arc(si[0], si[1], ringR, 0, Math.PI * 2); ctx.stroke();

  // 4) 직격 백열 코어 플래시
  if (u < 0.35) {
    const coreA = 1 - u / 0.35;
    ctx.fillStyle = rgRgba(pal.core, coreA);
    ctx.beginPath(); ctx.arc(si[0], si[1], Math.max(4, baseR * 0.32 * coreA), 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

function drawNukeBlastWave(ctx, nw) {
  const s = proj([nw.pos[0], nw.pos[1] + 120, nw.pos[2]]);
  ctx.save();
  // 지면 충격파 링 (투영 다각형)
  for (const [rad, col, lw] of [[nw.r, 'rgba(255, 95, 40, 0.85)', 3.5], [Math.min(nw.r, nw.lethalR), 'rgba(255, 230, 140, 0.7)', 2.0]]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const p = proj([nw.pos[0] + Math.cos(a) * rad, nw.pos[1] + 40, nw.pos[2] + Math.sin(a) * rad]);
      if (!p) { pen = false; continue; }
      pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
      pen = true;
    }
    ctx.stroke();
  }
  if (s) {
    const c = toCam(nw.pos);
    const scrR = Math.min(VW * 0.9, (nw.r * FOCAL) / Math.max(c[2], 100));
    const g = ctx.createRadialGradient(s[0], s[1], scrR * 0.05, s[0], s[1], Math.max(40, scrR));
    g.addColorStop(0, 'rgba(255, 255, 240, 0.95)');
    g.addColorStop(0.35, 'rgba(255, 140, 40, 0.75)');
    g.addColorStop(0.75, 'rgba(220, 40, 20, 0.45)');
    g.addColorStop(1, 'rgba(80, 10, 5, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], Math.max(40, scrR), 0, 7); ctx.fill();
  }
  ctx.restore();
}
function drawEnemy(ctx, e, col, sc, model) {
  const c = toCam(e.pos), px = (sc[0] * 10 * FOCAL) / c[2];
  if (px < 5) { const s = toScr(c); ctx.fillStyle = 'rgba(30,30,30,0.9)'; ctx.fillRect(s[0] - 1.5, s[1] - 1.5, 3, 3); return; }
  drawAc(ctx, e, col, sc, c[2], model);
}

// ---------- 지상 표적 (AAG / SAM) ----------
// 월드 yaw 회전 박스. base=바닥 중심, (hw,hd)=반폭/반깊이, h=높이
function drawBlock(ctx, base, hw, h, hd, yaw, col, fog) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [base[0] + x * c + z * s, base[1] + y, base[2] - x * s + z * c];
  const faces = [
    [[-hw, 0, -hd], [hw, 0, -hd], [hw, h, -hd], [-hw, h, -hd], 0.7], [[-hw, 0, hd], [hw, 0, hd], [hw, h, hd], [-hw, h, hd], 0.8],
    [[-hw, 0, -hd], [-hw, 0, hd], [-hw, h, hd], [-hw, h, -hd], 0.55], [[hw, 0, -hd], [hw, 0, hd], [hw, h, hd], [hw, h, -hd], 0.62],
    [[-hw, h, -hd], [hw, h, -hd], [hw, h, hd], [-hw, h, hd], 1.0],
  ];
  for (const f of faces) poly(ctx, f.slice(0, 4).map((q) => P(q[0], q[1], q[2])), rgb(col, f[4], fog), 'rgba(20,20,20,0.5)');
}
function drawGround(ctx, g) {
  const base = [g.pos[0], g.pos[1] - 2, g.pos[2]], d = V.dist(CAM.pos, base), fog = Math.min(0.7, d / 90000), yaw = g.kind === 'ship' ? 0 : (g.id * 1.7) % 6.28;
  const c = Math.cos(yaw), s = Math.sin(yaw), L = (x, y, z) => [base[0] + x * c + z * s, base[1] + y, base[2] - x * s + z * c];
  if (g.kind === 'ship') {
    const hw = g.shipType === 'cvn' ? 20 : g.shipType === 'cg' ? 10 : 8;
    const hd = g.shipType === 'cvn' ? 75 : g.shipType === 'cg' ? 45 : 35;
    const h = g.shipType === 'cvn' ? 14 : 9;
    if (!g.alive) {
      drawBlock(ctx, base, hw, 3, hd, 0, [30, 32, 35], fog);
      poly(ctx, [L(-6, 2, 0), L(6, 2, 0), L(18, 90, 0), L(-18, 90, 0)], 'rgba(40,40,40,0.6)');
      return;
    }
    drawBlock(ctx, base, hw, h, hd, 0, [95, 105, 115], fog);
    drawBlock(ctx, [base[0] + (g.shipType === 'cvn' ? hw * 0.55 : 0), base[1] + h, base[2]], hw * 0.35, h * 0.9, hd * 0.25, 0, [115, 125, 135], fog);
    return;
  }
  if (!g.alive) { // 잔해 + 연기 기둥
    drawBlock(ctx, base, g.kind === 'silo' ? 9 : g.kind === 'sam' ? 4 : 2.4, g.kind === 'silo' ? 2 : 0.8, g.kind === 'silo' ? 9 : g.kind === 'sam' ? 3 : 2.4, yaw, [38, 36, 34], fog);
    poly(ctx, [L(-3, 1, 0), L(3, 1, 0), L(9, 70, 0), L(-9, 70, 0)], 'rgba(45,45,45,0.55)');
    return;
  }
  if (g.kind === 'tank') {
    drawBlock(ctx, base, 2.2, 1.2, 4.0, yaw, [92, 86, 68], fog);
    drawBlock(ctx, L(0, 1.2, -0.2), 1.6, 0.85, 1.8, yaw, [78, 72, 56], fog);
    poly(ctx, [L(-0.16, 1.7, 1.4), L(0.16, 1.7, 1.4), L(0.16, 1.85, 6.2), L(-0.16, 1.85, 6.2)], rgb([50, 48, 42], 0.9, fog), 'rgba(10,10,10,0.6)');
    return;
  } else if (g.kind === 'apc') {
    drawBlock(ctx, base, 1.8, 1.5, 3.6, yaw, [105, 98, 76], fog);
    drawBlock(ctx, L(0, 1.5, 1.1), 1.6, 0.7, 1.1, yaw, [82, 78, 62], fog);
    return;
  } else if (g.kind === 'aag') {
    drawBlock(ctx, base, 2.4, 1.1, 2.4, yaw, [84, 96, 70], fog);                       // 포대
    drawBlock(ctx, L(0, 1.1, 0), 1.2, 0.9, 1.2, yaw, [70, 80, 60], fog);               // 포탑
    for (const sx of [-0.55, 0.55]) poly(ctx, [L(sx - 0.18, 1.7, 0.6), L(sx + 0.18, 1.7, 0.6), L(sx + 0.18, 3.4, 4.2), L(sx - 0.18, 3.4, 4.2)], rgb([40, 44, 40], 0.9, fog), 'rgba(10,10,10,0.6)'); // 쌍열 포신
  } else if (g.kind === 'redtarget') {   // [테스트] 붉은 목표: 붉은 기단 + 기둥 + 밝은 캡
    drawBlock(ctx, base, 8, 2, 8, yaw, [170, 36, 36], fog);
    drawBlock(ctx, L(0, 2, 0), 2.5, 14, 2.5, yaw, [205, 50, 50], fog);
    drawBlock(ctx, L(0, 16, 0), 4, 1.2, 4, yaw, [255, 90, 70], fog);
  } else if (g.kind === 'silo') {
    drawBlock(ctx, base, 10, 2.5, 10, yaw, [92, 90, 84], fog);                         // 콘크리트 기지
    drawBlock(ctx, L(0, 2.5, 0), 6, 15, 6, yaw, [72, 70, 66], fog);                     // 사일로 본체
    drawBlock(ctx, L(0, 17.5, 0), 6.6, 1, 6.6, yaw, [60, 58, 54], fog);                 // 상단 캡
  } else {
    drawBlock(ctx, base, 3.2, 1.3, 5.5, yaw, [88, 100, 76], fog);                      // 발사차량
    for (const sx of [-1.5, 1.5]) {                                                       // 경사 발사대 + 미사일
      poly(ctx, [L(sx - 0.35, 1.3, -4), L(sx + 0.35, 1.3, -4), L(sx + 0.35, 5.4, 3), L(sx - 0.35, 5.4, 3)], rgb([62, 70, 58], 0.9, fog), 'rgba(10,10,10,0.6)');
      if (g.stock > 0) poly(ctx, [L(sx - 0.18, 1.6, -3.5), L(sx + 0.18, 1.6, -3.5), L(sx + 0.18, 5.2, 3.6), L(sx - 0.18, 5.2, 3.6)], rgb([200, 200, 196], 0.95, fog));
    }
    drawBlock(ctx, L(-5.5, 0, -2), 0.4, 4, 0.4, yaw, [70, 74, 70], fog);                // 레이더 마스트
    poly(ctx, [L(-7.5, 3.4, -2), L(-3.5, 3.4, -2), L(-3.5, 7, -2), L(-7.5, 7, -2)], g.state === 'LOCK' ? 'rgb(220,60,50)' : rgb([150, 154, 150], 0.9, fog), 'rgba(10,10,10,0.6)'); // 안테나
  }
}
// 미션 4 지상 아군: 전차(차체+포탑+포신) / 장갑차(낮은 차체+작은 포탑). 아군색(청록). 파괴되면 검은 잔해 + 연기.
function drawAlly(ctx, a) {
  if (a.kind === 'ship') {
    const base = [a.pos[0], a.pos[1], a.pos[2]], d = V.dist(CAM.pos, base), fog = Math.min(0.7, d / 90000);
    drawBlock(ctx, base, 34, 16, 460, 0, [82, 92, 105], fog);
    drawBlock(ctx, [base[0] + 22, base[1] + 16, base[2] - 60], 8, 15, 75, 0, [105, 115, 128], fog);
    return;
  }
  const base = [a.pos[0], a.pos[1] - 1.5, a.pos[2]], d = V.dist(CAM.pos, base), fog = Math.min(0.7, d / 90000), yaw = (a.id * 1.3) % 6.28;
  const c = Math.cos(yaw), s = Math.sin(yaw), L = (x, y, z) => [base[0] + x * c + z * s, base[1] + y, base[2] - x * s + z * c];
  if (!a.alive) {
    drawBlock(ctx, base, a.kind === 'tank' ? 1.8 : 1.5, 0.6, a.kind === 'tank' ? 3.2 : 2.6, yaw, [34, 33, 32], fog);
    poly(ctx, [L(-1.2, 1, 0), L(1.2, 1, 0), L(4, 40, 0), L(-4, 40, 0)], 'rgba(45,45,45,0.5)');
    return;
  }
  // render.js의 drawAlly(ctx, a) 함수 안, `if (a.kind === 'tank') {` 바로 위에 아래 4줄을 추가하세요.
  if (a.kind === 'aag') {
    drawBlock(ctx, base, 2.4, 1.1, 2.4, yaw, [64, 104, 112], fog);
    drawBlock(ctx, L(0, 1.1, 0), 1.2, 0.9, 1.2, yaw, [56, 92, 100], fog);
    for (const sx of [-0.55, 0.55]) poly(ctx, [L(sx - 0.18, 1.7, 0.6), L(sx + 0.18, 1.7, 0.6), L(sx + 0.18, 3.8, 4.2), L(sx - 0.18, 3.8, 4.2)], rgb([40, 60, 66], 0.9, fog), 'rgba(10,10,10,0.6)');
    return;
  }
  if (a.kind === 'tank') {
    drawBlock(ctx, base, 1.8, 1.0, 3.4, yaw, [64, 104, 112], fog);                    // 차체
    drawBlock(ctx, L(0, 1.0, -0.2), 1.3, 0.7, 1.5, yaw, [56, 92, 100], fog);          // 포탑
    poly(ctx, [L(-0.12, 1.5, 1.2), L(0.12, 1.5, 1.2), L(0.12, 1.6, 5.2), L(-0.12, 1.6, 5.2)], rgb([40, 60, 66], 0.9, fog), 'rgba(10,10,10,0.6)'); // 포신
  } else {
    drawBlock(ctx, base, 1.5, 1.1, 2.9, yaw, [70, 110, 116], fog);                    // 차체
    drawBlock(ctx, L(0, 1.1, 0.4), 0.8, 0.45, 0.9, yaw, [58, 94, 100], fog);          // 소형 포탑
  }
}
// 컷신 통과 기체의 증기 꼬리 (최근 위치들을 잇는 흰 선, 뒤쪽일수록 투명)
function drawCutsceneTrail(ctx, ca) {
  const tr = ca.trail; if (!tr || tr.length < 2) return;
  ctx.lineWidth = 2;
  for (let i = 1; i < tr.length; i++) {
    const p = proj(tr[i - 1]), q = proj(tr[i]); if (!p || !q) continue;
    ctx.strokeStyle = `rgba(235,240,245,${(0.55 * i / tr.length).toFixed(2)})`; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
  }
}

// Su-57 컷신 전용: 배경 지상에서 솟아오르는 거대 R-36 ICBM 및 화염·연기 기둥 렌더링
// Su-57 시간초과 실패 컷신: 대기권을 뚫고 아군 사령부 위로 수직 낙하하는 R-36 ICBM 재진입 탄두(RV)
function drawCutsceneReentry(ctx, rv) {
  const tr = rv.trail || [];
  if (tr.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      const p = proj(tr[i - 1]), q = proj(tr[i]);
      if (!p || !q) continue;
      const frac = i / tr.length;
      ctx.strokeStyle = `rgba(255, ${Math.round(120 + 110 * frac)}, ${Math.round(60 + 120 * frac)}, ${(0.25 + 0.65 * frac).toFixed(2)})`;
      ctx.lineWidth = 4 + 14 * frac;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    ctx.restore();
  }
  const s = proj(rv.pos);
  if (s) {
    const g = ctx.createRadialGradient(s[0], s[1], 2, s[0], s[1], 44);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.35, 'rgba(255, 180, 60, 0.95)');
    g.addColorStop(0.7, 'rgba(255, 60, 20, 0.65)');
    g.addColorStop(1, 'rgba(255, 20, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], 44, 0, 7); ctx.fill();
  }
}

// 핵 기폭 직후 아군 사령부 상공으로 치솟는 거대 열핵 화구 및 버섯구름 기둥
function drawMushroomCloud(ctx, hqPos, elapsed) {
  const t = Math.max(0.05, elapsed);
  const stemH = Math.min(1350, t * 340);
  const capY = hqPos[1] + stemH;
  const capR = Math.min(680, 140 + t * 135);

  // 기둥(Stem)
  const sBase = proj(hqPos), sTop = proj([hqPos[0], capY, hqPos[2]]);
  if (sBase && sTop) {
    const stemW = Math.min(260, (95 + t * 25) * FOCAL / Math.max(200, toCam(hqPos)[2]));
    const gStem = ctx.createLinearGradient(sBase[0] - stemW, sBase[1], sBase[0] + stemW, sTop[1]);
    gStem.addColorStop(0, 'rgba(90, 35, 20, 0.88)');
    gStem.addColorStop(0.5, 'rgba(235, 110, 35, 0.92)');
    gStem.addColorStop(1, 'rgba(70, 28, 18, 0.88)');
    ctx.fillStyle = gStem;
    ctx.beginPath();
    ctx.moveTo(sBase[0] - stemW * 0.75, sBase[1]);
    ctx.lineTo(sBase[0] + stemW * 0.75, sBase[1]);
    ctx.lineTo(sTop[0] + stemW * 0.48, sTop[1]);
    ctx.lineTo(sTop[0] - stemW * 0.48, sTop[1]);
    ctx.closePath();
    ctx.fill();
  }

  // 상단 버섯구름 갓(Cap) & 중심 화구
  if (sTop) {
    const cDist = Math.max(200, toCam([hqPos[0], capY, hqPos[2]])[2]);
    const scrR = Math.min(VW * 0.55, (capR * FOCAL) / cDist);
    const gCap = ctx.createRadialGradient(sTop[0], sTop[1], scrR * 0.1, sTop[0], sTop[1], Math.max(30, scrR));
    gCap.addColorStop(0, 'rgba(255, 245, 200, 0.98)');
    gCap.addColorStop(0.4, 'rgba(255, 130, 35, 0.92)');
    gCap.addColorStop(0.75, 'rgba(130, 40, 20, 0.78)');
    gCap.addColorStop(1, 'rgba(40, 15, 10, 0)');
    ctx.fillStyle = gCap;
    ctx.beginPath();
    ctx.ellipse(sTop[0], sTop[1], Math.max(30, scrR * 1.35), Math.max(20, scrR * 0.82), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCutsceneIcbm(ctx, ic) {
  // 1) 거대 발사 연기 기둥 (지면 ~ 미사일 하단)
  const tr = ic.trail || [];
  if (tr.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      const p = proj(tr[i - 1]), q = proj(tr[i]);
      if (!p || !q) continue;
      const frac = i / tr.length;
      ctx.strokeStyle = `rgba(225, 220, 215, ${(0.35 + 0.45 * frac).toFixed(2)})`;
      ctx.lineWidth = 24 * (1 - frac * 0.55);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    ctx.restore();
  }
  // 2) ICBM 동체 (원통형 3D 블록 + 탄두 콘)
  const pos = ic.pos;
  drawBlock(ctx, pos, 5.5, 55, 5.5, 0, [215, 220, 225], 0.15);
  drawBlock(ctx, [pos[0], pos[1] + 55, pos[2]], 3.2, 18, 3.2, 0, [60, 65, 70], 0.15);

  // 3) 1단 부스터 초대형 로켓 화염
  const s = proj(pos);
  if (s) {
    const g = ctx.createRadialGradient(s[0], s[1] + 18, 2, s[0], s[1] + 28, 52);
    g.addColorStop(0, 'rgba(255, 255, 230, 1)');
    g.addColorStop(0.35, 'rgba(255, 165, 40, 0.92)');
    g.addColorStop(1, 'rgba(255, 60, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1] + 24, 52, 0, 7); ctx.fill();
  }
}

// F-22A 컷신 전용: F-22A가 플레이어를 향해 발사한 미사일 및 궤적 렌더링
function drawCutsceneMissile(ctx, cm) {
  const tr = cm.trail || [];
  if (tr.length > 1) {
    ctx.strokeStyle = 'rgba(240, 240, 240, 0.78)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let first = true;
    for (const p of tr) {
      const s = proj(p);
      if (!s) { first = true; continue; }
      first ? ctx.moveTo(s[0], s[1]) : ctx.lineTo(s[0], s[1]);
      first = false;
    }
    ctx.stroke();
  }
  const s = proj(cm.pos), s2 = proj(V.madd(cm.pos, V.norm(cm.vel), -12));
  if (s && s2) {
    ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke();
    const g = ctx.createRadialGradient(s[0], s[1], 1, s[0], s[1], 14);
    g.addColorStop(0, 'rgba(255, 245, 200, 1)');
    g.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], 14, 0, 7); ctx.fill();
  }
}

// 컷신 연출: 레터박스 + 에이스별 특수 HUD 연출(Su-57 ICBM 경보 / F-22A 조준 HUD) + 중앙 텍스트 + 페이드 인/아웃
function drawCutsceneOverlay(ctx, W) {
  const cs = W.cutscene, C = CUTSCENE, A = ACES[cs.key], t = cs.t, bar = VH * 0.11;

  if (cs.mode === 'adfx02_intro') {
    const t = cs.t;
    if (cs.v2Trail && cs.v2Trail.length > 1) {
      ctx.strokeStyle = 'rgba(255, 225, 175, 0.85)'; ctx.lineWidth = 5.5; ctx.beginPath();
      let first = true; for (const p of cs.v2Trail) { const q = proj(p); if (!q) { first = true; continue; } if (first) { ctx.moveTo(q[0], q[1]); first = false; } else ctx.lineTo(q[0], q[1]); }
      ctx.stroke();
      const vs = proj(cs.v2Pos);
      if (vs) {
        ctx.fillStyle = '#fff5cc'; ctx.beginPath(); ctx.arc(vs[0], vs[1], 7, 0, Math.PI * 2); ctx.fill();
        txt(ctx, `V2 STRATEGIC ICBM LAUNCHED [T-04:00]`, vs[0], vs[1] - 22, '#ff5a5a', 'center', 13);
      }
    }
    if (cs.tlsBeam) {
      const seg = clipNear([toCam(cs.tlsBeam.p0), toCam(cs.tlsBeam.p1)]);
      if (seg.length >= 2) {
        const s0 = toScr(seg[0]), s1 = toScr(seg[1]);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 30, 65, 0.42)'; ctx.lineWidth = 18;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 235, 240, 0.95)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.restore();
      }
    }
    if (cs.ac) {
      if (cs.ac.trail && cs.ac.trail.length > 1) {
        ctx.strokeStyle = 'rgba(220, 225, 235, 0.55)'; ctx.lineWidth = 2.2; ctx.beginPath();
        let first = true; for (const p of cs.ac.trail) { const q = proj(p); if (!q) { first = true; continue; } if (first) { ctx.moveTo(q[0], q[1]); first = false; } else ctx.lineTo(q[0], q[1]); }
        ctx.stroke();
      }
      drawEnemy(ctx, cs.ac, ACES.adfx02.col, [1, 1, 1], MODELS.adfx02);
    }
    const bar = Math.round(VH * 0.11);
    ctx.fillStyle = 'rgba(0,0,0,0.84)';
    ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    txt(ctx, 'A WORLD WITH NO BOUNDARIES — ADFX-02 MORGAN', VW / 2, bar + 34, '#ff4a4a', 'center', 18);
    txt(ctx, 'SOLO WING "PIXY" // TRINITY SYSTEM (ZOI-TLS · MPBM · IEPWS)', VW / 2, VH - bar - 20, '#ffd24a', 'center', 19);
    drawRadioComms(ctx, W);
    return;
  }
  if (cs.mode === 'stonehenge_intro') {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const a = clamp((t - 0.5) / 0.4, 0, 1) * clamp((cs.dur - 0.5 - t) / 0.4, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      txt(ctx, 'ANTI-ASTEROID RAILGUN NETWORK — "STONEHENGE" (1200MM x7 OPERATIONAL)', VW / 2, bar + 34, '#ff9a3c', 'center', 18);
      txt(ctx, t < 2.4 ? 'ALL 7 TURRETS SYNCHRONIZING ELEVATION & AZIMUTH...' : '⚠ 1200MM VOLLEY DISCHARGED — SHOCKWAVE DETECTED! STAY BELOW AGL 600M!', VW / 2, VH - bar - 20, t < 2.4 ? '#ffd24a' : '#ff3a3a', 'center', 19);
      ctx.restore();
    }
    drawRadioComms(ctx, W);
    return;
  }
  if (cs.mode === 'aquila_victory_break') {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const a = clamp((t - 0.6) / 0.4, 0, 1) * clamp((cs.dur - 0.6 - t) / 0.4, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      txt(ctx, 'Erusean Air Force, 156th Tactical Fighter Wing', VW / 2, VH * 0.47, '#e8eef2', 'center', Math.round(VH * 0.03));
      txt(ctx, '"AQUILA"', VW / 2, VH * 0.47 + VH * 0.105, '#ff6a5a', 'center', Math.round(VH * 0.095));
      ctx.restore();
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.4, 0, 1), clamp((t - (cs.dur - 0.55)) / 0.55, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }
  if (cs.mode === 'm9_w2_trench') {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const a = clamp((t - 0.3) / 0.4, 0, 1) * clamp((cs.dur - 0.3 - t) / 0.4, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      txt(ctx, 'WASP 3 [W2] — ENTERING CHANDELIER LOWER WARHEAD CONVEYOR TRENCH', VW / 2, bar + 34, '#6cf', 'center', 18);
      txt(ctx, t < 4.4 ? 'SCANNING INTERNAL STRUCTURE... BACKUP COOLING UNIT LOCATED!' : '⚠ W2 HIT BY INTERNAL AA — FOLLOW THE TRENCH & DESTROY BACKUP COOLING!', VW / 2, VH - bar - 20, t < 4.4 ? '#ffd24a' : '#ff3a3a', 'center', 20);
      ctx.restore();
    }
    drawRadioComms(ctx, W);
    return;
  }
  if (cs.mode === 'sub_cannon_intro') {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const a = clamp((t - 0.5) / 0.5, 0, 1) * clamp((cs.dur - 0.5 - t) / 0.5, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      txt(ctx, 'SUBMERSIBLE AVIATION CRUISER "ALICORN" — BALLAST SYSTEM DESTROYED', VW / 2, bar + 36, '#ff9a4a', 'center', 18);
      txt(ctx, 'STRATEGIC RAIL CANNON DEPLOYING (ELEVATION ' + Math.round((W.sub && W.sub.cannonPitch) || 0) + '°)', VW / 2, VH - bar - 22, '#ff3a3a', 'center', 22);
      ctx.restore();
    }
    drawRadioComms(ctx, W);
    return;
  }
  if (cs.mode === 'squad_reinforce' || cs.mode === 'm6_grand_formation') {
    if (cs.awacs) {
      const aws = proj([cs.awacs.pos[0], cs.awacs.pos[1] + 18, cs.awacs.pos[2]]);
      if (aws) {
        ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.8;
        ctx.strokeRect(aws[0] - 22, aws[1] - 14, 44, 28);
        txt(ctx, cs.awacs.label || 'AWACS', aws[0], aws[1] - 20, '#ffd24a', 'center', 13);
      }
    }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const dur = cs.dur || 6.2;
    const a = clamp((t - 0.8) / 0.4, 0, 1) * clamp((dur - 0.7 - t) / 0.4, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      txt(ctx, cs.unitText, VW / 2, VH * 0.47, '#e8eef2', 'center', Math.round(VH * 0.03));
      txt(ctx, cs.callsignText, VW / 2, VH * 0.47 + VH * 0.105, cs.badgeCol || '#ffffff', 'center', Math.round(VH * 0.09));
      ctx.restore();
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.45, 0, 1), clamp((t - (dur - 0.65)) / 0.65, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }

  if (cs.mode === 'icbm_fail') {
    if (!cs.reentry.impacted) {
      const rs = proj(cs.reentry.pos);
      if (rs) {
        ctx.strokeStyle = '#ff3a3a'; ctx.lineWidth = 2.5;
        ctx.strokeRect(rs[0] - 22, rs[1] - 22, 44, 44);
        txt(ctx, `R-36 MIRV WARHEAD [ALT ${(cs.reentry.pos[1] | 0)}m] — TERMINAL IMPACT`, rs[0], rs[1] - 30, '#ff4a4a', 'center', 14);
      }
      const hs = proj([cs.hqPos[0], cs.hqPos[1] + 25, cs.hqPos[2]]);
      if (hs) {
        txt(ctx, 'PTO ASIAN COMMAND HQ [JINHAE]', hs[0], hs[1] + 44, '#7dff8a', 'center', 13);
      }
    }
    if (cs.flash > 0) {
      ctx.fillStyle = `rgba(255, 250, 240, ${clamp(cs.flash, 0, 1).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    if (cs.reentry.impacted && t > 3.4) {
      const a2 = clamp((t - 3.4) / 0.8, 0, 1);
      ctx.save(); ctx.globalAlpha = a2;
      txt(ctx, 'R-36 ICBM IMPACT CONFIRMED — PTO ASIAN HQ DESTROYED', VW / 2, bar + 38, '#ff4a4a', 'center', 20);
      ctx.restore();
    }
    drawRadioComms(ctx, W);
    const dur = cs.dur || 8.6;
    const dark = Math.max(clamp(1 - t / 0.4, 0, 1), clamp((t - (dur - 0.9)) / 0.9, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }

  // X-40 (MOON 11) 등장 컷신 전용 오버레이: 급강하 중 붉은 레일건 조준 레이저 & 수직 상승 경보 HUD
  if (cs.mode === 'x40_intro' && cs.ac) {
    if (t < 1.6) {
      const p0 = V.madd(cs.ac.pos, cs.ac.f, 10), p1 = V.madd(p0, cs.ac.f, 3800);
      const cp = clipBeam2D(p0, p1);
      if (cp) {
        const s0 = cp[0], s1 = cp[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 25, 25, 0.72)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 190, 190, 0.95)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.restore();
      }
    }
    const as = proj(cs.ac.pos);
    if (as) {
      ctx.strokeStyle = '#ff3a3a'; ctx.lineWidth = 2;
      ctx.strokeRect(as[0] - 24, as[1] - 24, 48, 48);
      txt(ctx, t < 2.4 ? 'WARNING: HIGH-ENERGY EML SIGNATURE' : t < 4.2 ? '60G PULL-UP DETECTED [ENSI ACTIVE]' : 'BOGEY ASCENDING — THE SKY IS NO LIMIT', as[0], as[1] - 32, '#ff5a5a', 'center', 13);
    }
  }

  // Su-57 컷신: 상승하는 ICBM에 전략 탄도미사일 추적 경보 마커 표시
  if (cs.mode === 'icbm' && cs.icbm) {
    const icS = proj([cs.icbm.pos[0], cs.icbm.pos[1] + 30, cs.icbm.pos[2]]);
    if (icS) {
      ctx.strokeStyle = '#ff4a4a'; ctx.lineWidth = 2;
      ctx.strokeRect(icS[0] - 24, icS[1] - 24, 48, 48);
      txt(ctx, `R-36 ICBM LAUNCH DETECTED [ALT ${(cs.icbm.pos[1] | 0)}m]`, icS[0], icS[1] - 32, '#ff5a5a', 'center', 13);
    }
  }

  // F-22A 컷신: 커미사르 1(F-22A)의 전술 HUD 시점에서 플레이어(STRAY)에게 처형 락온 박스를 걸고 미사일을 쏘는 연출
  if (cs.mode === 'f22pov' && W.player) {
    const ps = proj(W.player.pos);
    if (ps) {
      const locked = t >= 1.5;
      const col = locked ? '#ff3a3a' : '#ffaa3a';
      const sz = locked ? 26 : Math.max(26, 68 - t * 28);
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.strokeRect(ps[0] - sz, ps[1] - sz, sz * 2, sz * 2);
      if (locked) {
        ctx.beginPath();
        ctx.moveTo(ps[0], ps[1] - sz - 8); ctx.lineTo(ps[0] + sz + 8, ps[1]);
        ctx.lineTo(ps[0], ps[1] + sz + 8); ctx.lineTo(ps[0] - sz - 8, ps[1]);
        ctx.closePath(); ctx.stroke();
      }
      txt(ctx, locked ? 'TGT: WASP 2 [STRAY] — EXECUTION LOCK' : 'ACQUIRING TARGET: WASP 2 [STRAY]...', ps[0], ps[1] - sz - 14, col, 'center', 14);
      if (t >= 3.0) {
        txt(ctx, ((t * 6) | 0) % 2 === 0 ? '◀ FOX 3 — INTERNAL BAY LAUNCH ▶' : '◀ WEAPON AWAY ▶', ps[0], ps[1] + sz + 24, '#ff3a3a', 'center', 15);
      }
    }
  }

  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
  const a = clamp((t - C.textIn) / 0.4, 0, 1) * clamp((C.textOut - t) / 0.4, 0, 1);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha = a;
    txt(ctx, A.unit, VW / 2, VH * 0.47, '#e8eef2', 'center', Math.round(VH * 0.03));
    txt(ctx, A.callsign, VW / 2, VH * 0.47 + VH * 0.11, '#ffffff', 'center', Math.round(VH * 0.095));
    ctx.restore();
  }
  drawRadioComms(ctx, W);
  const dark = Math.max(clamp(1 - t / C.fadeIn, 0, 1), clamp((t - (C.dur - C.fadeOut)) / C.fadeOut, 0, 1));
  if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
}
// 지상 아군 묶음 마커 (생존 중인 묶음의 중심): 전차/장갑차 각각 한 개씩, 생존 수 표시. 아군색(청록)
// 3D 월드 투영 마커 라벨 겹침 방지(Deconfliction) 헬퍼:
// 원거리에서 여러 표적/아군 마커가 화면의 비슷한 좌표에 투영될 때 글자가 포개지지 않도록 수직(위/아래) 빈 슬롯으로 자동 분산시킨다.
let _hudLabelBoxes = [];
function resetHudLabelDeconflict() { _hudLabelBoxes = []; }
function deconflictHudLabelY(x, y, textStr, align, fontSize, dirPref) {
  const fs = fontSize || 12;
  const w = Math.max(44, String(textStr || '').length * (fs * 0.62) + 10);
  const h = fs + 3;
  const x0 = align === 'left' ? x : align === 'right' ? x - w : x - w * 0.5;
  const x1 = x0 + w;
  const step = (dirPref < 0 ? -1 : 1) * (fs + 3);
  let curY = y;
  for (let tries = 0; tries < 7; tries++) {
    const y0 = curY - fs, y1 = curY + 3;
    let hit = false;
    for (const b of _hudLabelBoxes) {
      if (x0 < b.x1 && x1 > b.x0 && y0 < b.y1 && y1 > b.y0) { hit = true; break; }
    }
    if (!hit) break;
    curY += step;
  }
  const finalY = clamp(curY, 24, VH - 20);
  _hudLabelBoxes.push({ x0, x1, y0: finalY - fs, y1: finalY + 3 });
  return finalY;
}
function txtHudMarker(ctx, s, x, y, col, align, size, dirPref) {
  const safeY = deconflictHudLabelY(x, y, s, align || 'center', size || 12, dirPref || 1);
  txt(ctx, s, x, safeY, col, align, size);
}
function drawAllyMarkers(ctx, W) {
  const P = W.player;
  const groups = (typeof ALLIES !== 'undefined' && ALLIES.groups) ? ALLIES.groups : [];
  for (let gi = 0; gi < groups.length; gi++) {
    const g = (W.allies || []).filter((a) => a.grp === gi && a.alive); if (!g.length) continue;
    const cen = g.reduce((m, a) => V.add(m, V.mul(a.pos, 1 / g.length)), [0, 0, 0]), s = proj(cen); if (!s) continue;
    const dk = V.dist(cen, P.pos) / 1000, r = 10;
    const lbl = groups[gi].label || (groups[gi].kind === 'tank' ? 'FRIENDLY ARMOR' : 'FRIENDLY APC');
    ctx.strokeStyle = '#5fd'; ctx.lineWidth = 2; ctx.strokeRect(s[0] - r, s[1] - r, r * 2, r * 2);
    txtHudMarker(ctx, `${lbl} x${g.length} ${dk.toFixed(1)}km`, s[0], s[1] + r + 14, '#5fd', 'center', 11, 1);
  }
}
// 미션 3 퇴각 지점: RETREAT 페이즈에서 월드 마커(노란 다이아몬드 + 거리)와 좌측 상단 방위/거리 안내. 순간이동(착륙 페이즈 진입) 직후 1.2초 페이드 인.
function drawRetreatInfo(ctx, W) {
  const P = W.player;
  if (W.phase === 'RETREAT' && W.retreatPt) {
    const rp = W.retreatPt, dx = rp[0] - P.pos[0], dz = rp[2] - P.pos[2], dk = Math.hypot(dx, dz) / 1000;
    const hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]], brg = Math.atan2(dx * hr[0] + dz * hr[2], dx * hf[0] + dz * hf[2]) * R2D;
    txt(ctx, `RETREAT ${dk.toFixed(1)}km  상대방위 ${brg.toFixed(0)}°  (서쪽)`, 20, 66, '#ffd24a', 'left', 14);
    const s = proj(rp);
    if (s) {
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3; const r = 18;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
      txt(ctx, `RETREAT ${dk.toFixed(0)}km`, s[0], s[1] - r - 6, '#ffd24a', 'center', 13);
    }
  }
  if (W.tpAt != null && W.t - W.tpAt < 1.2) { ctx.fillStyle = `rgba(0,0,0,${(1 - (W.t - W.tpAt) / 1.2).toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
}
function drawBombObj(ctx, b) {
  if (b.isSub) {
    if (b.trail.length > 1) {
      ctx.strokeStyle = 'rgba(255, 220, 110, 0.55)'; ctx.lineWidth = 1.2; ctx.beginPath();
      let first = true; for (const p of [...b.trail, b.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; }
      ctx.stroke();
    }
    const c = toCam(b.pos); if (c[2] < 1) return;
    const q = toScr(c);
    ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(q[0], q[1], 2.2, 0, 7); ctx.fill();
    return;
  }
  if (b.trail.length > 1) { ctx.strokeStyle = 'rgba(200,200,200,0.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); let first = true; for (const p of [...b.trail, b.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const c = toCam(b.pos), q = toScr(c), r = Math.max(2.5, (BOMB[b.type].radius * 0.12 * FOCAL) / c[2]);
  ctx.fillStyle = '#2b2b2b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 7); ctx.fill(); ctx.stroke();
}
function drawSamMissile(ctx, s) {
  if (s.trail.length > 1) { ctx.strokeStyle = 'rgba(235,235,235,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of [...s.trail, s.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const a = proj(s.pos), b = proj(V.madd(s.pos, V.norm(s.vel), -12));
  if (a && b) { ctx.strokeStyle = s.lost ? '#999' : '#ff6a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
}
function drawAltMissile(ctx, m) {
  if (m.trail.length > 1) { ctx.strokeStyle = 'rgba(255,90,90,0.65)'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of [...m.trail, m.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const a = proj(m.pos), b = proj(V.madd(m.pos, V.norm(m.vel), -14));
  if (a && b) { ctx.strokeStyle = m.lost ? '#999' : '#f22'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
}
function drawAgmMissileObj(ctx, a) {
  if (a.trail.length > 1) { ctx.strokeStyle = 'rgba(235,225,180,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of [...a.trail, a.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const s = proj(a.pos), s2 = proj(V.madd(a.pos, V.norm(a.vel), -10));
  if (s && s2) { ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
}
function drawKh59MissileObj(ctx, a) {
  if (a.trail.length > 1) { ctx.strokeStyle = 'rgba(255,190,140,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of [...a.trail, a.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const s = proj(a.pos), s2 = proj(V.madd(a.pos, V.norm(a.vel), -10));
  if (s && s2) { ctx.strokeStyle = '#ff9a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
}
// 지상 표적 마커: 미션 목표를 레이더/식별과 무관하게 항상 표시 (SAM 록온 시 적색)
function drawGroundTargets(ctx, W) {
  const P = W.player;
  if (W.mission === 8) {
    if (W.carrier && W.carrier.alive) {
      const cs = proj([W.carrier.pos[0], 24, W.carrier.pos[2]]);
      const cdk = V.dist(W.carrier.pos, P.pos) / 1000;
      const cPct = Math.max(1, Math.round((W.carrier.hp / W.carrier.hpMax) * 100));
      if (cs) {
        const cCol = cPct < 40 ? '#ff5555' : '#5cf';
        ctx.strokeStyle = cCol; ctx.lineWidth = 2;
        ctx.strokeRect(cs[0] - 16, cs[1] - 12, 32, 24);
        txt(ctx, `PTOS ENTERPRISE ${cdk.toFixed(1)}km [HP ${cPct}%]`, cs[0], cs[1] - 16, cCol, 'center', 11);
      }
    }
    const ab = MISSION7.airbasePos;
    const as = proj([ab[0], 12, ab[2]]);
    const adk = V.dist(ab, P.pos) / 1000;
    if (as) {
      ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 1.8;
      ctx.strokeRect(as[0] - 14, as[1] - 10, 28, 20);
      txt(ctx, `AIRBASE ${adk.toFixed(1)}km`, as[0], as[1] - 14, '#7dff8a', 'center', 11);
    }
    for (const pt of (W.patrols || [])) {
      if (!pt.alive) continue;
      const ps = proj(pt.pos);
      if (!ps) continue;
      const pdk = V.dist(pt.pos, P.pos) / 1000;
      const pPct = Math.max(1, Math.round((pt.hp / pt.hpMax) * 100));
      const pCol = pPct < 45 ? '#ff6a4a' : '#6ef2b8';
      ctx.strokeStyle = pCol; ctx.lineWidth = 1.8;
      ctx.strokeRect(ps[0] - 13, ps[1] - 9, 26, 18);
      txt(ctx, `${pt.callsign} [초계기 · HP ${pPct}%] ${pdk.toFixed(1)}km`, ps[0], ps[1] - 14, pCol, 'center', 11);
    }
  }
  if (W.mission === 5.5) {
    // 1) 남쪽 PTOS 엔터프라이즈 귀환/이함 마커
    if (W.carrier) {
      const cs = proj([W.carrier.pos[0], 24, W.carrier.pos[2]]);
      const cdk = V.dist(W.carrier.pos, P.pos) / 1000;
      if (cs) {
        const isRtb = W.phase === 'RTB' || W.phase === 'ABORT_RTB';
        const cCol = isRtb ? '#7dff8a' : '#5cf';
        ctx.strokeStyle = cCol; ctx.lineWidth = isRtb ? 2.8 : 1.8;
        ctx.strokeRect(cs[0] - 16, cs[1] - 12, 32, 24);
        txt(ctx, `PTOS ENTERPRISE ${cdk.toFixed(1)}km${isRtb ? ' [LAND HERE - GEAR DN]' : ''}`, cs[0], cs[1] - 18, cCol, 'center', 12);
      }
    }
    // 2) 북쪽 목표 복합단지(SILO) 마커
    if (W.silo && W.silo.alive && isTargetVisibleFromPos(P.pos, W.silo.pos, 18)) {
      const s = proj(W.silo.pos);
      const dk = V.dist(W.silo.pos, P.pos) / 1000;
      if (s) {
        const armed = P.pal && P.pal.armed;
        const col = armed ? '#ff3a3a' : '#ffd24a';
        ctx.strokeStyle = col; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(s[0], s[1] - 18); ctx.lineTo(s[0] + 18, s[1]); ctx.lineTo(s[0], s[1] + 18); ctx.lineTo(s[0] - 18, s[1]); ctx.closePath(); ctx.stroke();
        txt(ctx, `PRIMARY TARGET [ESF COMPLEX] ${dk.toFixed(1)}km`, s[0], s[1] - 24, col, 'center', 13);
      }
    }
    // 3) 레이더 진지 마커: 내 시선(카메라)에서 산벽에 가려지지 않고 직접 보이는(hasLOS) 레이더 진지만 마커를 표시
    const failCnt = (P && P.pal) ? P.pal.failCount : 0;
    for (const g of W.ground) {
      if (!g.alive || g.kind !== 'sam') continue;
      const d = V.dist(g.pos, P.pos);
      if (d > (MISSION45.proxScanRange || 26000)) continue;
      const ant = [g.pos[0], g.pos[1] + 10, g.pos[2]];
      if (!hasLOS(CAM.pos, ant)) continue; // 산 뒤에 가려진 레이더는 내 시선에서 안 보이므로 HUD 마커도 띄우지 않음!
      const s = proj(ant);
      if (s) {
        const inside = typeof isPointInRadarCone === 'function' && isPointInRadarCone(g, P.pos, failCnt);
        const col = inside ? '#ff3a3a' : '#7dff8a';
        ctx.strokeStyle = col; ctx.lineWidth = 1.8;
        ctx.strokeRect(s[0] - 8, s[1] - 8, 16, 16);
        txt(ctx, `RADAR ${(d / 1000).toFixed(1)}km`, s[0], s[1] - 12, col, 'center', 11);
      }
    }
    return;
  }
  if (W.mission === 3 || W.mission === 4 || W.mission === 10) {
    // 공중 재보급 라인 방향 마커
    const rz = W.mission === 3 ? MISSION10_GROUND.resupplyLineZ : W.mission === 10 ? MISSION9.resupplyLineZ : MISSION3_FLEET.resupplyLineZ;
    const rhx = W.mission === 3 ? MISSION10_GROUND.resupplyHalfX : W.mission === 10 ? MISSION9.resupplyHalfX : MISSION3_FLEET.resupplyHalfX;
    const rPt = [clamp(P.pos[0], -rhx, rhx), Math.max(500, P.pos[1]), rz];
    const rs = proj(rPt), rdk = Math.abs(P.pos[2] - rz) / 1000;
    if (rs) {
      ctx.strokeStyle = '#5cf'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.strokeRect(rs[0] - 18, rs[1] - 10, 36, 20); ctx.setLineDash([]);
      txt(ctx, `AIR RESUPPLY LINE ${rdk.toFixed(1)}km${W.airResupplyCd > 0 ? ' (' + Math.ceil(W.airResupplyCd) + 's)' : ''}`, rs[0], rs[1] - 16, '#5cf', 'center', 12);
    }
  }
  for (const g of W.ground) {
    if (!g.alive) continue;
    if (!isTargetVisibleFromPos(P.pos, g.pos, g.kind === 'ship' ? 22 : 10)) continue;
    if (g.kind === 'ship') {
      if (!g.alive) continue;
      const s = proj(g.pos); if (!s) continue;
      const dk = V.dist(g.pos, P.pos) / 1000, lock = g.state === 'LOCK', r = g.shipType === 'cvn' ? 18 : 14;
      const col = lock ? '#f44' : '#ff9a4a';
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
      txtHudMarker(ctx, `${g.name} ${dk.toFixed(1)}km (${g.hp}HP)${lock ? ' [SAM LOCK]' : ''}`, s[0], s[1] - r - 6, col, 'center', 12, -1);
      continue;
    }
    if (g.kind === 'silo') {
      if (!g.alive) continue;
      const s = proj(g.pos); if (!s) continue;
      const dk = V.dist(g.pos, P.pos) / 1000, r = 17;
      ctx.strokeStyle = '#f84'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
      txtHudMarker(ctx, `SILO ${dk.toFixed(1)}km (${Math.max(0, Math.round(g.hp / g.hpMax * 100))}%)`, s[0], s[1] - r - 6, '#f84', 'center', 12, -1);
      continue;
    }
    if (g.kind === 'redtarget') {   // [테스트] 붉은 목표 마커
      if (!g.alive) continue;
      const s = proj(g.pos); if (!s) continue;
      const dk = V.dist(g.pos, P.pos) / 1000, r = 15;
      ctx.strokeStyle = '#f33'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
      txtHudMarker(ctx, `RED TGT (TEST) ${dk.toFixed(1)}km`, s[0], s[1] - r - 6, '#f33', 'center', 12, -1);
      continue;
    }
    if (!g.alive) continue;
    const s = proj(g.pos); if (!s) continue;
    const dk = V.dist(g.pos, P.pos) / 1000;
    if (g.kind === 'tank' || g.kind === 'apc') {
      const isHeavy = g.armorClass === 'HEAVY' || g.kind === 'tank';
      const col = isHeavy ? '#55ffff' : '#ffd24a';
      const r = isHeavy ? 12 : 9;
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
      if (dk < 14) {
        const tag = isHeavy ? 'MBT [HEAT+]' : 'TRUCK [HE+]';
        txtHudMarker(ctx, `${tag} ${dk.toFixed(1)}km`, s[0], s[1] - r - 5, col, 'center', 11, -1);
      }
      continue;
    }
    const sam = g.kind === 'sam', lock = sam && g.state === 'LOCK';
    const col = lock ? '#f44' : '#ffb347', r = sam ? 14 : 9;
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
    if (sam || dk < 8) txtHudMarker(ctx, `${sam ? 'SAM' : 'AAG'} ${dk.toFixed(dk < 10 ? 1 : 0)}km${lock ? ' LOCK' : ''}`, s[0], sam ? s[1] - r - 6 : s[1] + r + 14, col, 'center', 12, sam ? -1 : 1); // SAM 라벨은 마커 위, AAG는 아래 (같은 묶음이 겹치지 않게)
  }
}
// CCIP: 지금 투하하면 폭탄이 떨어질 지점. 가장 가까운 표적이 폭발 반경 안이면 녹색 + RELEASE
function drawSdbBombObj(ctx, a) {
  const isAasm = a.type === 'aasm';
  if (a.trail && a.trail.length > 1) {
    ctx.strokeStyle = isAasm ? 'rgba(255, 200, 130, 0.72)' : 'rgba(130, 240, 175, 0.55)';
    ctx.lineWidth = isAasm ? 2.4 : 1.8;
    ctx.beginPath();
    let first = true;
    for (const p of [...a.trail, a.pos]) {
      const q = proj(p); if (!q) { first = true; continue; }
      first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false;
    }
    ctx.stroke();
  }
  const s = proj(a.pos), s2 = proj(V.madd(a.pos, V.norm(a.vel), isAasm ? -11 : -8));
  if (s && s2) {
    ctx.strokeStyle = isAasm ? (a.rocketBoosting ? '#ff9a3c' : '#ffd24a') : (a.wingsOpen ? '#7dff8a' : '#ffd24a');
    ctx.lineWidth = isAasm ? 3.5 : 3;
    ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke();
    if (isAasm && a.rocketBoosting) {
      ctx.fillStyle = '#fff2aa';
      ctx.beginPath(); ctx.arc(s2[0], s2[1], 3.2, 0, 7); ctx.fill();
    }
  }
}

function drawCcip(ctx, W) {
  const P = W.player;
  if (P.wsel === 5 && P.alive && P.hasSdb && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 5, 'SDB'))) {
    const sol = P.sdbSol || (typeof getSdbSolution === 'function' ? getSdbSolution(W, P) : null);
    if (!sol) return;
    const shortTag = P.hasAasm ? 'AASM' : P.hasGbu31 ? 'JDAM' : 'SDB';
    const rngKind = P.hasAasm ? '로켓추진 사거리' : '활공 사거리';
    const maxRk = (sol.maxRange / 1000).toFixed(1);
    if (sol.multi && sol.targets && sol.targets.length > 0) {
      sol.targets.forEach((t, idx) => {
        const s = proj(t.pt);
        if (!s) return;
        const c = t.ok ? '#3f3' : '#fa4';
        ctx.strokeStyle = c; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s[0], s[1] - 15); ctx.lineTo(s[0] + 15, s[1]);
        ctx.lineTo(s[0], s[1] + 15); ctx.lineTo(s[0] - 15, s[1]);
        ctx.closePath(); ctx.stroke();
        txt(ctx, `${shortTag} #${idx + 1} ${(t.d / 1000).toFixed(1)}km`, s[0], s[1] - 20, c, 'center', 11);
      });
      const col = sol.ok ? '#3f3' : '#fa4';
      const fireN = Math.min(P.st.sdb, sol.inRangeCount);
      txt(ctx, `${sdbSpec(P).name} 다중 타겟 [${sol.inRangeCount}/${sol.totalCount}개 사거리 내]  |  최대 ${rngKind} ${maxRk}km  ${sol.ok ? '— 좌클릭 시 ' + fireN + '발 동시 일제 발사!' : '— 사거리 밖 (더 접근 필요)'}`, VW / 2, VH * 0.64, col, 'center', 14);
      return;
    }
    if (!sol.pt) {
      txt(ctx, `${sdbSpec(P).name} x${P.st.sdb}  |  현재 ${rngKind}: ${maxRk}km  (${sol.label})`, VW / 2, VH * 0.64, '#fa4', 'center', 14);
      return;
    }
    const dk = (sol.d / 1000).toFixed(1);
    const col = sol.ok ? '#3f3' : '#fa4';
    const s = proj(sol.pt);
    if (s) {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s[0], s[1] - 18); ctx.lineTo(s[0] + 18, s[1]);
      ctx.lineTo(s[0], s[1] + 18); ctx.lineTo(s[0] - 18, s[1]);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(s[0], s[1], 6, 0, 7); ctx.stroke();
      txt(ctx, `${shortTag} [${sol.mode}] ${sol.label}`, s[0], s[1] - 24, col, 'center', 12);
      txt(ctx, `${dk}km / DLZ ${maxRk}km${sol.ok ? (P.hasAasm ? '  [BOOSTER READY]' : '  [GLIDE READY]') : '  [OUT OF RANGE]'}`, s[0], s[1] + 32, col, 'center', 12);
    }
    txt(ctx, `${sdbSpec(P).name} [${sol.mode}: ${sol.label}]  거리 ${dk}km / 최대 ${rngKind} ${maxRk}km  ${sol.ok ? '— 좌클릭 발사 (Fire & Forget)' : '— 사거리 밖 (더 접근 필요)'}`, VW / 2, VH * 0.64, col, 'center', 14);
    return;
  }
  if (P.wsel === 5 && P.alive && P.hasTorpedo && (P.st.torpedo || 0) > 0 && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 5, 'TORPEDO'))) {
    const c = P.onGround ? null : ccipPoint(P);
    if (!c) return;
    const sub = W.sub;
    const detected = !!(sub && sub.detected);
    const dSub = (sub && sub.alive && detected) ? Math.hypot(sub.pos[0] - c.pos[0], sub.pos[2] - c.pos[2]) : Infinity;
    const inAcq = detected && dSub <= TORPEDO_SPEC.acqRadius;
    const col = inAcq ? '#3f3' : '#5cf';
    const s = proj(c.pos);
    if (s) {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s[0], s[1], 16, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s[0] - 22, s[1]); ctx.lineTo(s[0] + 22, s[1]); ctx.moveTo(s[0], s[1] - 22); ctx.lineTo(s[0], s[1] + 22); ctx.stroke();
      const torpMsg = !detected
        ? `TORPEDO SPLASH (잠수함 미확정 — 자기탐색장치로 위치 확정 후 투하 권장)`
        : inAcq
          ? `TORPEDO ACOUSTIC LOCK IN RANGE (${(dSub / 1000).toFixed(2)}km <= 1.5km)`
          : `TORPEDO SPLASH (잠수함까지 ${(dSub / 1000).toFixed(1)}km — 1.5km 내 자동유도)`;
      txt(ctx, torpMsg, s[0], s[1] + 28, col, 'center', 12);
    }
    return;
  }
  if (P.wsel !== 5 || !P.alive || !P.bombType || P.st.bomb <= 0) return;
  const c = P.onGround ? null : ccipPoint(P);
  if (!c) { txt(ctx, P.onGround ? 'BOMB: 이륙 후 사용' : 'CCIP: 착탄 불가', VW / 2, VH * 0.66, '#fa4', 'center', 14); return; }
  const near = W.ground.filter((g) => g.alive).reduce((m, g) => { const d = V.dist(g.pos, c.pos); return !m || d < m.d ? { g, d } : m; }, null);
  const B = BOMB[P.bombType], hit = near && near.d < B.radius, col = hit ? '#3f3' : '#fff';
  const s = proj(c.pos);
  if (s) {
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s[0], s[1], 15, 0, 7);
    ctx.moveTo(s[0] - 26, s[1]); ctx.lineTo(s[0] - 15, s[1]); ctx.moveTo(s[0] + 15, s[1]); ctx.lineTo(s[0] + 26, s[1]); ctx.moveTo(s[0], s[1] - 26); ctx.lineTo(s[0], s[1] - 15); ctx.moveTo(s[0], s[1] + 15); ctx.lineTo(s[0], s[1] + 26); ctx.stroke();
    // 폭발 반경 원 (지면 위 투영)
    ctx.strokeStyle = hit ? 'rgba(80,255,80,0.7)' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); let pen = false;
    for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, q = proj([c.pos[0] + Math.cos(a) * B.radius, c.pos[1], c.pos[2] + Math.sin(a) * B.radius]); if (!q) { pen = false; continue; } pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = true; }
    ctx.stroke();
    txt(ctx, `${B.name}${B.cluster ? ' [CLUSTER R=' + B.radius + 'm · AIRBURST ' + (B.burstAGL || 180) + 'm]' : ''}  T+${c.t.toFixed(0)}s${near ? '  ' + (near.d | 0) + 'm' : ''}${hit ? '  RELEASE' : ''}`, s[0], s[1] + 44 > VH - 24 ? s[1] - 36 : s[1] + 44, col, 'center', 13);
  } else txt(ctx, 'CCIP 화면 밖', VW / 2, VH * 0.66, '#fa4', 'center', 14);
}
function storesLine(P) {
  const ag = storesAgility(P);
  if (ag.hardMode) {
    if (ag.totalLb <= 0 && ag.roll >= 0.995) return [];
    return [`STORES +${Math.round(ag.totalLb).toLocaleString()}lb  롤 ${(ag.roll * 100).toFixed(0)}% 피치 ${(ag.pitch * 100).toFixed(0)}% 요 ${(ag.yaw * 100).toFixed(0)}%`];
  }
  if (!P.bombType || P.st.bomb <= 0) return [];
  return [`STORES ${BOMB[P.bombType].name} x${P.st.bomb}  롤 ${(ag.roll * 100).toFixed(0)}% 피치 ${(ag.pitch * 100).toFixed(0)}%`];
}

// ---------- HUD ----------
const HG = '#7dff8a';
function txt(ctx, s, x, y, col, align, size) { ctx.fillStyle = col || HG; ctx.textAlign = align || 'left'; ctx.font = `${size || 14}px Consolas, monospace`; ctx.fillText(s, x, y); }
function measureTxtW(ctx, s, size) {
  ctx.font = `${size || 14}px Consolas, monospace`;
  return ctx.measureText(String(s == null ? '' : s)).width;
}
// 박스/패널 최대 폭(maxW)을 절대 넘치지 않도록 글자 크기를 자동 축소(minSize까지)하고, 그래도 길면 말줄임표(…)로 클리핑하는 안전 텍스트 헬퍼
function txtFit(ctx, s, x, y, maxW, col, align, size, minSize) {
  const str = String(s == null ? '' : s);
  let fs = size || 14;
  const minFs = minSize || Math.max(8.5, Math.floor(fs * 0.72));
  ctx.fillStyle = col || HG;
  ctx.textAlign = align || 'left';
  ctx.font = `${fs}px Consolas, monospace`;
  if (maxW && maxW > 10) {
    while (fs > minFs && ctx.measureText(str).width > maxW) {
      fs -= 0.5;
      ctx.font = `${fs}px Consolas, monospace`;
    }
    if (ctx.measureText(str).width > maxW) {
      let cut = str;
      while (cut.length > 1 && ctx.measureText(cut + '…').width > maxW) {
        cut = cut.slice(0, -1);
      }
      ctx.fillText(cut + '…', x, y);
      return;
    }
  }
  ctx.fillText(str, x, y);
}
function dirScr(d) { return proj(V.madd(CAM.pos, d, 2000)); }

function drawPitchLadder(ctx, P) {
  const fl = V.norm([P.f[0], 0, P.f[2]]), yaw0 = Math.atan2(fl[0], fl[2]);
  ctx.lineWidth = 1.2; ctx.strokeStyle = HG; ctx.fillStyle = HG; ctx.font = '11px Consolas';
  for (let th = -40; th <= 80; th += 10) {
    const cth = Math.cos(th * D2R), sth = Math.sin(th * D2R);
    const pt = (dy) => dirScr([Math.sin(yaw0 + dy * D2R) * cth, sth, Math.cos(yaw0 + dy * D2R) * cth]);
    const seg = th === 0 ? [[-25, -4], [4, 25]] : [[-9, -3], [3, 9]];
    for (const [a, b] of seg) { const p = pt(a), q = pt(b); if (!p || !q) continue; ctx.setLineDash(th < 0 ? [5, 4] : []); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
    ctx.setLineDash([]);
    if (th !== 0) { const p = pt(-10.5); if (p) ctx.fillText(Math.abs(th), p[0] - 6, p[1] + 4); }
  }
}
// 레이더 탐색/유도 가능각(기수 기준 ±60°) 점선 원 (1번 IR 미사일 선택 시에는 시커 최대 회전각 HMD 한계 원으로 자동 전환)
function drawRadarCone(ctx, P) {
  if (typeof activeIrWpnKey === 'function' ? activeIrWpnKey(P) : P.wsel === 1) return; // IR 시커 선택 중에는 drawSeeker가 시커 최대 회전각 한계 원을 전담 표시
  if (P.ac.noRadar || (P.radar && P.radar.sensor === 'OFF')) return; // 레이더 미탑재 또는 레이더 OFF 시 탐색각 숨김
  const isIrst = P.radar && P.radar.sensor === 'IRST';
  const fovAng = (isIrst ? ((typeof IRST_SPEC !== 'undefined' && IRST_SPEC.fovDeg) || 40) : 60) * D2R;
  const d = P.f, a = V.norm(Math.abs(d[1]) > 0.95 ? V.cross(d, [1, 0, 0]) : V.cross(d, [0, 1, 0])), b = V.cross(d, a), c = Math.cos(fovAng), s = Math.sin(fovAng);
  ctx.save(); ctx.strokeStyle = isIrst ? 'rgba(255,170,80,0.45)' : 'rgba(125,255,138,0.45)'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 6]); ctx.beginPath(); let pen = false;
  for (let i = 0; i <= 96; i++) {
    const t = (i / 96) * Math.PI * 2, q = dirScr(V.add(V.mul(d, c), V.mul(V.add(V.mul(a, Math.cos(t)), V.mul(b, Math.sin(t))), s)));
    if (!q || Math.abs(q[0] - VW / 2) > VW * 2 || Math.abs(q[1] - VH / 2) > VH * 2) { pen = false; continue; }
    pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = true;
  }
  ctx.stroke(); ctx.restore();
}
// AIM-9 시커 원 (프리캠이면 시선 방향, 아니면 기수. 레이더 슬레이빙 중이면 STT 표적 방향으로 고정). 락 성공 시 녹색
// IIR 면역 진행도(0~1) -> 색상. 초록(0%)에서 파랑(100% 미만까지 보간)으로, 100% 도달 시 초록/파랑 점멸.
// 발사 후 미사일 마커(lockT/3.5)와 발사 전 시커 원(P.irLockT/3.5)이 같은 색 규칙을 공유한다.
function iirDwellColor(immun, W) {
  return immun >= 1 ? (((W.t * 6) | 0) % 2 === 0 ? '#3f3' : '#39f') : `rgb(51,${Math.round(255 + (153 - 255) * immun)},${Math.round(51 + (255 - 51) * immun)})`;
}
// 윙맨 데이터링크 표적: 내 센서가 직접 잡은 게 아니라는 표시로 사각 박스 대신 팔각형(점선) + 'DL 윙맨' 라벨. 선택(T/마우스)하면 노란색.
function octagon(ctx, x, y, r) { ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.closePath(); }
function drawLinkContacts(ctx, W) {
  const P = W.player, R = P.radar; if (!P.alive) return;
  for (const l of linkOnly(W)) {
    const age = W.t - l.t, est = V.madd(l.pos, l.vel, age), s = proj(est); if (!s) continue;
    const sel = R.tgt === l.e.id, fresh = age <= LINK.holdT, col = sel ? '#ff5' : '#6cf', d = V.dist(est, P.pos);
    ctx.strokeStyle = col; ctx.lineWidth = sel ? 2.5 : 1.5; ctx.setLineDash(fresh ? [5, 3] : [2, 4]); octagon(ctx, s[0], s[1], sel ? 16 : 12); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx, 'DL ' + l.by + (fresh ? '' : ' ?'), s[0] + 20, s[1] - 2, col, 'left', 12);
    txt(ctx, (d / 1000).toFixed(1) + 'km ' + (l.e.kind === 'bomber' ? 'BMB' : 'FTR'), s[0] + 20, s[1] + 12, col, 'left', 12);
  }
}
// LOAL 안내(AIM-9X/R-74 선택, IR 락 없음, STT 락 표적 있음): 사거리 안이면 READY, 밖이면 OUT OF RANGE
function drawLoalHint(ctx, W) {
  const P = W.player;
  if (!P || !P.alive) return;
  const irKey = typeof activeIrWpnKey === 'function' ? activeIrWpnKey(P) : (P.wsel === 1 ? (P.slot1 || 'aim9') : null);
  if (!irKey) return;
  const wSpec = WPN[irKey] || WPN.aim9;
  if (wSpec.noLoal) {
    // R-27ET: LOBL 전용 안내 (슬레이브 표적이 있으나 아직 열추적 사거리/짐벌 밖일 때)
    if (!P.irTgt && P.irSlaveTgt && P.irSlaveTgt.alive) {
      const d = V.dist(P.irSlaveTgt.pos, P.pos);
      const lockR = P.irSlaveLockR || wSpec.irFrontRange || 24000;
      const hintTxt = P.irSlaveOutOfGimbal
        ? `${wSpec.name} LOBL ONLY — 시커 짐벌(±${wSpec.hmdConeDeg || 40}°) 이탈`
        : `${wSpec.name} LOBL ONLY (NO LOAL) · ${(d / 1000).toFixed(1)}km / 열추적 락 ${(lockR / 1000).toFixed(1)}km`;
      txt(ctx, hintTxt, VW / 2, VH * 0.58, '#ffd24a', 'center', 13);
    }
    return;
  }
  const lt = P.loalTgt; if (!lt) return;
  const ok = lt.ok, maxR = lt.maxRange || LOAL.range, seekR = lt.seekerRange || LOAL.seekerRange;
  txt(ctx, ok ? `LOAL READY${lt.link ? ' (DATALINK)' : ''}  ${(lt.d / 1000).toFixed(1)}km (시커는 ${seekR / 1000}km에서 활성)` : lt.d > maxR ? `LOAL OUT OF RANGE  ${(lt.d / 1000).toFixed(1)}km > ${maxR / 1000}km` : 'LOAL: 지형 차폐', VW / 2, VH * 0.58, ok ? '#6cf' : '#fa4', 'center', 14);
}
function drawSeeker(ctx, W) {
  drawLoalHint(ctx, W);
  const P = W.player; if (!P || !P.alive) return;
  const irKey = typeof activeIrWpnKey === 'function' ? activeIrWpnKey(P) : (P.wsel === 1 ? (P.slot1 || 'aim9') : null);
  if (!irKey) return;
  const w1Spec = WPN[irKey] || WPN.aim9;
  const maxHmdDeg = (w1Spec && (w1Spec.hmdConeDeg || w1Spec.gimbal)) || 80;
  const slavedTgt = P.seekSlaved && (P.irSlaveTgt || (P.radar.tracks[P.radar.tgt] && P.radar.tracks[P.radar.tgt].e));
  const rawLookDir = V.norm(P.seekDir || P.f);
  const offBoreDeg = V.angle(rawLookDir, P.f) * R2D;
  const overLimit = P.seekSlaved ? !!P.irSlaveOutOfGimbal : (offBoreDeg > maxHmdDeg);

  // 1) 기수(P.f) 기준 시커 최대 회전각(HMD/Seeker Gimbal Limit: ±80° / ±45° / ±40°) 경계 원 표시
  if (!P.seekSlaved || w1Spec.noLoal) {
    const fd = P.f;
    const fa = V.norm(Math.abs(fd[1]) > 0.95 ? V.cross(fd, [1, 0, 0]) : V.cross(fd, [0, 1, 0]));
    const fb = V.cross(fd, fa);
    const fc = Math.cos(maxHmdDeg * D2R), fs = Math.sin(maxHmdDeg * D2R);
    const limCol = overLimit ? 'rgba(255, 75, 75, 0.85)' : offBoreDeg > maxHmdDeg * 0.78 ? 'rgba(255, 210, 75, 0.65)' : 'rgba(110, 225, 255, 0.42)';
    ctx.save();
    ctx.strokeStyle = limCol;
    ctx.lineWidth = overLimit ? 2.2 : 1.5;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    let pen = false;
    let labelPt = null;
    for (let i = 0; i <= 96; i++) {
      const t = (i / 96) * Math.PI * 2;
      const vDir = V.add(V.mul(fd, fc), V.mul(V.add(V.mul(fa, Math.cos(t)), V.mul(fb, Math.sin(t))), fs));
      const q = dirScr(vDir);
      if (!q || Math.abs(q[0] - VW / 2) > VW * 2 || Math.abs(q[1] - VH / 2) > VH * 2) { pen = false; continue; }
      pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
      pen = true;
      if (q[0] >= 60 && q[0] <= VW - 60 && q[1] >= 40 && q[1] <= VH - 40) {
        if (!labelPt || q[1] < labelPt[1]) labelPt = q;
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (labelPt) {
      txt(ctx, `SEEKER LIMIT ±${maxHmdDeg}°`, labelPt[0], Math.max(28, labelPt[1] - 8), limCol, 'center', 11);
    }
    ctx.restore();
  }

  // 2) 시커 조준원 (락온 대상 또는 슬레이브 표적/시선 방향 지향, 한계각 초과 시 빨간색 클램프)
  const aimTgt = P.irTgt || slavedTgt;
  let d = V.norm(aimTgt ? V.sub(aimTgt.pos, P.pos) : rawLookDir);
  if (overLimit) {
    const refDir = aimTgt ? V.norm(V.sub(aimTgt.pos, P.pos)) : rawLookDir;
    const axis = V.norm(V.cross(P.f, refDir));
    if (V.len(axis) > 1e-5) d = V.norm(rotV(P.f, axis, maxHmdDeg * D2R));
  }
  const a = V.norm(Math.abs(d[1]) > 0.95 ? V.cross(d, [1, 0, 0]) : V.cross(d, [0, 1, 0])), b = V.cross(d, a), cs = Math.cos(IR_CONE_DEG * D2R), sn = Math.sin(IR_CONE_DEG * D2R);
  ctx.beginPath(); let ok = true;
  for (let i = 0; i <= 48 && ok; i++) {
    const t = (i / 48) * Math.PI * 2, q = dirScr(V.add(V.mul(d, cs), V.mul(V.add(V.mul(a, Math.cos(t)), V.mul(b, Math.sin(t))), sn)));
    if (!q) { ok = false; break; } i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
  }
  if (ok) {
    let col = overLimit ? '#ff4a4a' : P.irTgt ? '#3f3' : P.seekSlaved ? '#5cf' : 'rgba(190,190,190,0.85)';
    if (!overLimit && P.irTgt && !(w1Spec && w1Spec.noIir)) col = iirDwellColor(clamp((P.irLockT || 0) / iirFullLockT(P), 0, 1), W);
    ctx.strokeStyle = col; ctx.lineWidth = (P.irTgt || overLimit) ? 3 : 1.5; ctx.stroke();
  }
  const s = dirScr(d);
  if (s) {
    if (P.irPreFlared && !P.irTgt) {
      txt(ctx, 'PRE-FLARED (IR JAMMED)', s[0], s[1] + 24, '#ff9a3c', 'center', 11);
    }
    if (P.seekSlaved) {
      const slaveTag = (P.radar && P.radar.sensor === 'IRST') ? 'IRST SLAVE' : 'SEAM';
      txt(ctx, slaveTag, s[0], s[1] - 22, P.irTgt ? '#3f3' : '#5cf', 'center', 12);
    } else if (overLimit) {
      txt(ctx, `HMD LIMIT EXCEEDED (${offBoreDeg.toFixed(0)}° / ${maxHmdDeg}°)`, s[0], s[1] - 24, '#ff4a4a', 'center', 12);
    } else if (offBoreDeg >= 8) {
      const angCol = offBoreDeg > maxHmdDeg * 0.78 ? '#ffd24a' : '#8de4ff';
      txt(ctx, `HMD ${offBoreDeg.toFixed(0)}° / ±${maxHmdDeg}°`, s[0], s[1] + 28, angCol, 'center', 11);
    }
  }
}
// 기총 과열 게이지 (과열 메커닉이 있는 기체 전용, 예 Su-24M Gsh-6-23M). 1번 선택 중에만 뜨고, 초록→주황→빨강으로
// 차오르며, 과열로 사격이 막힌 동안은 "OVERHEAT"가 점멸한다.
function drawGunHeat(ctx, W) {
  const P = W.player; if (P.wsel !== 4 || !P.alive || !(P.ac && P.ac.gunOverheat)) return;
  const heat = clamp(P.gunHeat || 0, 0, 1), locked = (P.gunLockT || 0) > 0;
  const w = 180, h = 14, x = VW / 2 - w / 2, y = VH - 54;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = 'rgba(60,70,60,0.8)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = heat > 0.85 ? '#f44' : heat > 0.5 ? '#fa4' : '#7dff8a'; ctx.fillRect(x, y, w * heat, h);
  ctx.strokeStyle = '#888'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
  txt(ctx, (P.ac.gunName || 'GUN') + ' HEAT', x + w / 2, y - 6, '#9cf', 'center', 11);
  if (locked && ((W.t * 5) | 0) % 2 === 0) txt(ctx, 'OVERHEAT', x + w / 2, y + h + 14, '#f44', 'center', 13);
}
// 기총 조준경: 레이더 락온 표적에 기총을 선택하고 사거리(GUN_SIGHT.range) 안이면 선두 예측 피퍼를 띄운다. 피퍼를 기수 십자(기총축)에 맞춰 쏘면 맞는다.
// 피퍼가 표적 크기 안(onTarget)이면 녹색 + FIRE. 사거리 밖이어도 가까우면 접근 안내만 표시.
function drawGunSight(ctx, W) {
  const P = W.player, s = gunLeadSolution(W, P); if (!s) return;
  const tgt = proj(s.e.pos), bore = dirScr(P.f);
  if (!s.inRange) {
    if (s.d < s.range * GUN_SIGHT.holdWarn) txt(ctx, `GUN LOCK ${s.e.kind === 'bomber' ? 'BMB' : s.e.code || 'ESC'}  ${(s.d / 1000).toFixed(1)}km - ${s.range}m 이내로 접근`, VW / 2, VH * 0.62, '#9cf', 'center', 14);
    return;
  }
  const pip = proj(s.aimPoint), col = s.onTarget ? '#3f3' : '#ffd24a';
  if (!pip) { txt(ctx, 'GUN CUE: 표적 방향으로 선회', VW / 2, VH * 0.62, col, 'center', 14); return; }
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(pip[0], pip[1], 16, 0, 7); ctx.stroke();                                          // 피퍼 링
  ctx.beginPath(); ctx.arc(pip[0], pip[1], 2, 0, 7); ctx.fill();
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { ctx.beginPath(); ctx.moveTo(pip[0] + dx * 16, pip[1] + dy * 16); ctx.lineTo(pip[0] + dx * 24, pip[1] + dy * 24); ctx.stroke(); }
  if (tgt && !s.onTarget) { ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pip[0], pip[1]); ctx.lineTo(tgt[0], tgt[1]); ctx.stroke(); ctx.globalAlpha = 1; } // 피퍼-표적 연결선
  if (bore && !s.onTarget) { ctx.globalAlpha = 0.35; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bore[0], bore[1]); ctx.lineTo(pip[0], pip[1]); ctx.stroke(); ctx.globalAlpha = 1; } // 기수 -> 피퍼 유도선
  txt(ctx, s.onTarget ? 'FIRE' : `AIM ${s.errDeg.toFixed(1)}°`, pip[0], pip[1] + 40, col, 'center', 14);
  txt(ctx, `GUN ${s.d.toFixed(0)}m  TOF ${s.tof.toFixed(1)}s`, pip[0], pip[1] - 32, col, 'center', 12);
}
// AGM-65 조준 레티클: 자유시점(프리캠, Alt) 시선이 곧 카메라 시선이라 조준점은 항상 화면 중앙에 고정된다 (AIM-9 시커와 같은 입력).
function drawAgmReticle(ctx, W) {
  const P = W.player;
  if (P.wsel === 6 && P.alive && (typeof isAsrocActiveOnSlot6 === 'function' ? isAsrocActiveOnSlot6(P) : (P.hasAsroc && !P.hasAdmm))) {
    const pt = P.asrocPt;
    if (!pt) return;
    const sub = W.sub;
    const detected = !!(sub && sub.detected);
    const dSub = (sub && sub.alive && detected) ? Math.hypot(sub.pos[0] - pt[0], sub.pos[2] - pt[2]) : Infinity;
    const inAcq = detected && dSub <= TORPEDO_SPEC.acqRadius;
    const col = P.asrocCd > 0 ? '#fa4' : inAcq ? '#3f3' : '#ffd24a';
    const s = proj(pt);
    if (s) {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.strokeRect(s[0] - 18, s[1] - 18, 36, 36);
      const asrocMsg = P.asrocCd > 0
        ? `VL-ASROC RELOADING (${P.asrocCd.toFixed(1)}s)`
        : !detected
          ? `VL-ASROC DROP ZONE (잠수함 위치 미확정 — 자기탐색장치로 먼저 탐색하십시오)`
          : `VL-ASROC DROP ZONE (${inAcq ? '잠수함 음향포착 범위 내!' : '잠수함 거리 ' + (dSub / 1000).toFixed(1) + 'km'})`;
      txt(ctx, asrocMsg, s[0], s[1] - 24, col, 'center', 12);
    }
    txt(ctx, `AN/ASQ-233 VL-ASROC 유도장비 x${P.st.asroc}  |  외곽 아군 구축함 VLS 화력지원 호출 (좌클릭 또는 맵 M키 핑 지정)`, VW / 2, VH * 0.65, col, 'center', 14);
    return;
  }
  if (P.wsel === 6 && (typeof isAdmmActiveOnSlot6 === 'function' ? isAdmmActiveOnSlot6(P) : P.hasAdmm) && P.alive) {
    const SPEC = (P.hasBmlu && typeof BMLU_SPEC !== 'undefined') ? BMLU_SPEC : ADMM_SPEC;
    const mCol = P.hasBmlu ? '#ff9a3c' : '#ff4a6a';
    const locks = P.admmLocks || [];
    let totalAlloc = 0;
    for (const lk of locks) {
      totalAlloc += lk.count;
      const s = proj(lk.e.pos);
      if (!s) continue;
      ctx.strokeStyle = mCol; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(s[0], s[1] - 18); ctx.lineTo(s[0] + 18, s[1]);
      ctx.lineTo(s[0], s[1] + 18); ctx.lineTo(s[0] - 18, s[1]);
      ctx.closePath(); ctx.stroke();
      txt(ctx, `${SPEC.name} x${lk.count} [${Math.ceil(lk.e.hp)}HP]`, s[0], s[1] - 24, mCol, 'center', 12);
    }
    const statusStr = P.st.admm <= 0
      ? `${SPEC.name} RELOADING... (${Math.max(0, P.admmRegenT).toFixed(1)}s)`
      : locks.length
        ? `${SPEC.name} MULTI-LOCK: ${locks.length} TARGETS / ${totalAlloc} MISSILES ALLOCATED (DMG ${SPEC.dmg}/ea) — 좌클릭 일제 콜드런치 발사!${P.hasBmlu ? ' (1회 살보 후 35s 장전)' : ''}`
        : `${SPEC.name} READY (${P.st.admm}/${SPEC.maxLocks}) — 전방 ±${SPEC.fovDeg}° (${SPEC.range / 1000}km) 내 적 표적을 조준하세요`;
    txt(ctx, statusStr, VW / 2, VH * 0.64, P.st.admm <= 0 ? '#fa4' : locks.length ? mCol : '#8de4ff', 'center', 14);
    return;
  }
  if (P.wsel === 7 && P.hasUav45 && P.alive && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 7, 'UAV45'))) {
    const activeUavs = (W.wingmen || []).filter((w) => w.alive && w.isUav45);
    const isX40Tls = P.uavType === 'x40tls' || (P.ac && P.ac.key === 'x40');
    const uavTxt = isX40Tls
      ? (P.st.uav45 > 0
          ? `X-40 TLS UAV x${P.st.uav45} READY — 좌클릭 사출 (HP 45 · 32G · 장탄 무제한 저출력 TLS 65 DPS 자율 교전!)`
          : `X-40 TLS UAV AUTONOMOUS HUNT (${activeUavs.length}기 교전 중)  [${activeUavs.map((u) => u.code + ' HP:' + Math.ceil(u.hp) + ' TLS:' + (u.uavTls && u.uavTls.activeT > 0 ? 'FIRE' : u.uavTls && u.uavTls.cd > 0 ? u.uavTls.cd.toFixed(1) + 's' : '∞')).join(' / ')}]`)
      : (P.st.uav45 > 0
          ? `UAV-45 Malebolge x${P.st.uav45} READY — 좌클릭 사출 (명령 무관 사출 직후 시야 내 첫 적부터 자율 추적·격멸!)`
          : `UAV-45 AUTONOMOUS HUNT (${activeUavs.length}기 자율 교전 중)  [${activeUavs.map((u) => u.code + ' HP:' + Math.ceil(u.hp) + ' G:' + u.st.gun + ' F:' + Math.round(u.fuel) + 'lb').join(' / ')}]`);
    txt(ctx, uavTxt, VW / 2, VH * 0.64, isX40Tls ? '#ff7a9a' : '#6cf', 'center', 14);
    return;
  }
  if (P.wsel === 0 && (P.hasTls || (P.ac && P.ac.hasTls)) && P.alive && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 0, 'TLS'))) {
    const TSPEC = typeof ADFX_TLS_SPEC !== 'undefined' ? ADFX_TLS_SPEC : { name: 'ZOI-TLS 레이저', range: 28000, chargeT: 1.0, fireT: 4.0, gimbalDeg: 45 };
    const tls = P.tls || { state: 'IDLE', timer: 0, cd: 0 };
    const lockTgt = (tls.lockTgt && tls.lockTgt.alive) ? tls.lockTgt : (typeof findPlayerTlsTarget === 'function' ? findPlayerTlsTarget(W, P) : null);
    const podPos = V.add(P.pos, V.add(V.mul(P.u, 1.35), V.mul(P.f, 1.5)));
    const aimDir = (tls.state === 'CHARGE' || tls.state === 'FIRE') ? tls.aimDir : (lockTgt ? V.norm(V.sub(lockTgt.pos, podPos)) : P.f);
    const pip = lockTgt ? proj(lockTgt.pos) : dirScr(aimDir);
    const col = tls.cd > 0 ? '#888' : tls.state === 'FIRE' ? '#ff2255' : tls.state === 'CHARGE' ? '#ff6a8a' : (lockTgt ? '#55ffff' : '#ffd24a');
    if (pip) {
      ctx.strokeStyle = col; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(pip[0], pip[1], 18, 0, 7); ctx.stroke();
      if (lockTgt) {
        ctx.beginPath();
        ctx.moveTo(pip[0], pip[1] - 25); ctx.lineTo(pip[0] + 25, pip[1]);
        ctx.lineTo(pip[0], pip[1] + 25); ctx.lineTo(pip[0] - 25, pip[1]);
        ctx.closePath(); ctx.stroke();
      }
      const tgtName = lockTgt ? (lockTgt.callsign || lockTgt.name || lockTgt.code || 'TGT') : '';
      const dKm = lockTgt ? (V.dist(lockTgt.pos, P.pos) / 1000).toFixed(1) : '0.0';
      const statusTxt = tls.cd > 0
        ? `${TSPEC.name} COOLING (${tls.cd.toFixed(1)}s)`
        : tls.state === 'FIRE'
          ? `${TSPEC.name} AUTO-TRACKING BEAM [${tls.timer.toFixed(1)}s] ${lockTgt ? '→ ' + tgtName + ' (' + Math.ceil(lockTgt.hp) + 'HP)' : ''}`
          : tls.state === 'CHARGE'
            ? `${TSPEC.name} CHARGING ${tls.timer.toFixed(2)}s ${lockTgt ? '[LOCKED: ' + tgtName + ']' : '[BORESIGHT]'}`
            : lockTgt
              ? `${TSPEC.name} GIMBAL LOCK [${tgtName} · ${dKm}km / ±${TSPEC.gimbalDeg || 45}° 자동유도] — 좌클릭 레이저 발사!`
              : `${TSPEC.name} READY (전방 ±${TSPEC.gimbalDeg || 45}° / ${(TSPEC.range / 1000).toFixed(0)}km 내 표적 자동 짐벌 추적 · 기수 보정)`;
      txt(ctx, statusTxt, pip[0], pip[1] + 38, col, 'center', 13);
    }
    return;
  }
  if (P.wsel === 6 && P.hasMpbm && P.alive && (typeof isMpbmActiveOnSlot6 !== 'function' || isMpbmActiveOnSlot6(P))) {
    const MSPEC = typeof MPBM_SPEC !== 'undefined' ? MPBM_SPEC : { name: 'MPBM (Hypersthene)', range: 42000, blastRadius: 340, reloadT: 24 };
    const tgt = typeof findPlayerMpbmTarget === 'function' ? findPlayerMpbmTarget(W, P) : null;
    const col = P.st.mpbm <= 0 ? '#fa4' : tgt ? '#ff9a3c' : '#ffd24a';
    if (tgt && tgt.pos) {
      const s = proj(tgt.pos);
      if (s) {
        ctx.strokeStyle = col; ctx.lineWidth = 2.2;
        ctx.strokeRect(s[0] - 18, s[1] - 18, 36, 36);
        txt(ctx, `MPBM LOCK [${tgt.name || tgt.callsign || 'TGT'}] ${(V.dist(tgt.pos, P.pos) / 1000).toFixed(1)}km (BLAST ${MSPEC.blastRadius}m)`, s[0], s[1] - 24, col, 'center', 12);
      }
    }
    const mpbmTxt = P.st.mpbm <= 0
      ? `${MSPEC.name} RELOADING... (${Math.max(0, P.mpbmRegenT).toFixed(1)}s)`
      : tgt
        ? `${MSPEC.name} x${P.st.mpbm} LOCKED [${tgt.name || tgt.callsign || 'TGT'}] — 좌클릭 발사 (반경 ${MSPEC.blastRadius}m 광역 화염폭풍!)`
        : `${MSPEC.name} x${P.st.mpbm} READY — 전방 공중·지상 표적을 바라보거나 맵(M) 좌표를 지정해 발사하세요`;
    txt(ctx, mpbmTxt, VW / 2, VH * 0.64, col, 'center', 14);
    return;
  }
  if (P.wsel === 0 && (P.hasRailgun || (P.ac && P.ac.hasRailgun)) && P.alive && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 0, 'RAILGUN'))) {
    const RSPEC = (typeof getRailgunSpec === 'function') ? getRailgunSpec(P) : RAILGUN;
    const sttTgt = sttLockedTarget(P);
    const rg = P.rg || { state: 'IDLE', timer: 0, cd: 0 };
    const isMulti = Array.isArray(rg.chargeCds);
    const readyCnt = isMulti ? rg.chargeCds.filter((c) => c <= 0).length : (rg.cd <= 0 ? 1 : 0);
    const totalCnt = isMulti ? rg.chargeCds.length : 1;
    const remCd = isMulti ? Math.min(...rg.chargeCds) : rg.cd;
    const nextRecov = isMulti && readyCnt < totalCnt ? Math.min(...rg.chargeCds.filter((c) => c > 0)) : 0;
    const aimDir = rg.state === 'CHARGE' ? rg.aimDir : (sttTgt ? calcRailgunAimDir(P, sttTgt) : P.f);
    const pip = dirScr(aimDir);
    const inR = sttTgt ? V.dist(sttTgt.pos, P.pos) <= RSPEC.range : true;
    const col = readyCnt <= 0 ? '#888' : rg.state === 'CHARGE' ? '#ff3a3a' : (sttTgt && inR ? '#5cf' : '#ffd24a');
    if (pip) {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pip[0], pip[1], 18, 0, 7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pip[0] - 28, pip[1]); ctx.lineTo(pip[0] - 10, pip[1]);
      ctx.moveTo(pip[0] + 10, pip[1]); ctx.lineTo(pip[0] + 28, pip[1]);
      ctx.moveTo(pip[0], pip[1] - 28); ctx.lineTo(pip[0], pip[1] - 10);
      ctx.moveTo(pip[0], pip[1] + 10); ctx.lineTo(pip[0], pip[1] + 28);
      ctx.stroke();
      const chgTag = isMulti ? ` [${readyCnt}/${totalCnt}${nextRecov > 0 ? ' · 충전 ' + nextRecov.toFixed(1) + 's' : ''}]` : '';
      const statusTxt = readyCnt <= 0
        ? `${RSPEC.name}${chgTag} COOLING (${remCd.toFixed(1)}s)`
        : rg.state === 'CHARGE'
          ? `${RSPEC.name}${chgTag} CHARGING ${rg.timer.toFixed(2)}s (${RSPEC.burstCnt > 1 ? RSPEC.burstCnt + '-BURST' : 'DMG ' + RSPEC.directDmg})`
          : sttTgt
            ? `${RSPEC.name}${chgTag} LEAD LOCK [${(V.dist(sttTgt.pos, P.pos) / 1000).toFixed(1)}km / ${(RSPEC.range / 1000).toFixed(0)}km] — 좌클릭 ${RSPEC.chargeT}초 차징 발사 (DMG ${RSPEC.directDmg})`
            : `${RSPEC.name}${chgTag} BORESIGHT (STT 락온 시 ${(RSPEC.range / 1000).toFixed(0)}km 자동 리드 추적 · DMG ${RSPEC.directDmg})`;
      txt(ctx, statusTxt, pip[0], pip[1] + 38, col, 'center', 13);
    }
    return;
  }
  const kh31pActive = P.hasKh31p && ((P.wsel === 6 && (typeof isKh31pActiveOnSlot6 !== 'function' || isKh31pActiveOnSlot6(P))) || (P.wsel === 0 && (typeof getSlotWeaponEntries !== 'function' || !getSlotWeaponEntries(P, 0).length)));
  if (kh31pActive && P.alive) {
    const S = armSpec(P);
    const cx = VW / 2, cy = VH / 2, em = P.armTgt;
    const col = em ? '#3f3' : '#fa4';
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 7); ctx.stroke();
    if (em) {
      const s = proj(em.pos), dk = (V.dist(em.pos, P.pos) / 1000).toFixed(1);
      const tName = em.name || (em.kind ? em.kind.toUpperCase() : 'TGT');
      if (s) {
        ctx.strokeStyle = '#3f3'; ctx.lineWidth = 2.5;
        ctx.strokeRect(s[0] - 18, s[1] - 18, 36, 36);
        txt(ctx, `${P.hasAargm ? 'AARGM-ER' : 'ARM'} LOCK [${tName}] ${dk}km`, s[0], s[1] + 32, '#3f3', 'center', 13);
      }
      txt(ctx, `${S.name} READY: ${tName} 표적 포착 (${dk}km) - 좌클릭 발사`, cx, cy + 44, '#3f3', 'center', 14);
    } else {
      txt(ctx, P.hasAargm
        ? `${S.name}: 전방 ±65° 내 적 함선·지상표적을 바라보거나 전술 맵(M)에서 좌표를 지정하세요`
        : `${S.name}: 적 SAM/함선 레이더가 나를 락온(LOCK)하거나 미사일 유도 중일 때 발사 가능`, cx, cy + 44, '#fa4', 'center', 14);
    }
    return;
  }
  // LANTIRN 타게팅 포드(hasTgp): 5번(폭탄)이나 4번(기관포) 선택 중에도 포드가 물고 있는 표적에 [TGP] 다이아몬드 마커를 표시
  if (P.ac && P.ac.hasTgp && P.tgpPt && P.alive && P.wsel !== 6) {
    const ts = proj(P.tgpPt);
    if (ts) {
      const td = (V.dist(P.tgpPt, P.pos) / 1000).toFixed(1);
      ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2;
      ctx.strokeRect(ts[0] - 11, ts[1] - 11, 22, 22);
      txt(ctx, `TGP [${P.tgpMode}] ${td}km`, ts[0], ts[1] + 24, '#7dff8a', 'center', 11);
    }
  }
  if (P.wsel !== 6 || !P.hasAgm || !P.alive || (typeof isAgmActiveOnSlot6 === 'function' && !isAgmActiveOnSlot6(P))) return;
  const cx = VW / 2, cy = VH / 2, ok = P.agmPt && P.agmDist <= agmSpec(P).range, col = ok ? '#3f3' : '#fa4';
  ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 8, cy); ctx.moveTo(cx + 8, cy); ctx.lineTo(cx + 20, cy);
  ctx.moveTo(cx, cy - 20); ctx.lineTo(cx, cy - 8); ctx.moveTo(cx, cy + 8); ctx.lineTo(cx, cy + 20);
  ctx.stroke();
  if (P.agmPt) {
    const s = proj(P.agmPt);
    if (s) { ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(s[0], s[1], 10, 0, 7); ctx.stroke(); }
    txt(ctx, `${agmSpec(P).name} DESIG ${(P.agmDist / 1000).toFixed(1)}km${ok ? '' : '  OUT OF RANGE(' + agmSpec(P).range / 1000 + 'km)'}`, cx, cy + 40, col, 'center', 14);
  } else txt(ctx, `${agmSpec(P).name}: NO DESIGNATION`, cx, cy + 40, '#fa4', 'center', 14);
}
// Kh-59ME(7번) 조준 안내: 실제 조준은 PIP(drawMissileCam)에서 화살표키로 하므로, 여기선 발사 가능 여부만 간단히 표시.
function drawKh59Hint(ctx, W) {
  const P = W.player; if (P.wsel !== 7 || !P.alive) return;
  if (typeof isSlotWeaponActive === 'function' && isSlotWeaponActive(P, 7, 'UAV45')) return;
  if (P.hasKh69 && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 7, 'KH69'))) {
    const S = typeof kh69Spec === 'function' ? kh69Spec(P) : KH69;
    const ptTxt = P.kh29Pt
      ? `지정 좌표 거리 ${(V.dist(P.kh29Pt, P.pos) / 1000).toFixed(1)}km (좌클릭 발사 — 자동 지형회피)`
      : (P.hasScalp ? '전술 맵(M키) 좌표 지정 또는 전방 표적 조준 후 좌클릭 발사' : '전술 맵(M키)에서 목표 좌표를 먼저 찍어주세요');
    txt(ctx, `${S.name} 스텔스 순항미사일 x${P.st.kh69}  |  ${ptTxt}`, VW / 2, VH / 2 + 40, (P.kh29Pt || P.hasScalp) ? '#5cf' : '#fa4', 'center', 14);
    return;
  }
  if (!P.hasKh59) return;
  if (W.guidedMissile && W.guidedMissile.alive) return; // 유도 중엔 PIP가 따로 안내
  txt(ctx, `Kh-59ME x${P.st.kh59}  발사(좌클릭) 후 화살표키로 PIP에서 조종`, VW / 2, VH / 2 + 40, '#fa5', 'center', 14);
}
// 임무 목표 마커(붉은 TGT 다이아몬드 - 폭격기, 레이더 트랙과 무관하게 항상 표시 / 지상 표적은 drawGroundTargets에 위임).
// drawHud뿐 아니라 Kh-59ME PIP(drawMissileCam)에서도 재사용해 미사일 시점 화면에도 같은 표적 마커가 뜨게 한다.
function drawTgtMarkers(ctx, W) {
  const P = W.player;
  const radarOff = P && P.radar && P.radar.sensor === 'OFF';
  const isIrst = P && P.radar && P.radar.sensor === 'IRST';
  // 레이더 OFF 상태에서는 TGT 표시가 사라진다! IRST 모드에서는 거리를 확인할 수 없으므로 거리 숫자를 숨긴다.
  if (!radarOff) {
    if (W.mission === 5) for (const e of W.escorts) {   // 미션 5: 전멸시킬 적기 8기에 TGT 마커
      if (!e.alive || !e.m3tgt || !isTargetVisibleFromPos(P.pos, e.pos, 4)) continue;
      const s = proj(e.pos); if (!s) continue; const dk = V.dist(e.pos, P.pos) / 1000;
      ctx.strokeStyle = '#f44'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s[0], s[1] - 14); ctx.lineTo(s[0] + 14, s[1]); ctx.lineTo(s[0], s[1] + 14); ctx.lineTo(s[0] - 14, s[1]); ctx.closePath(); ctx.stroke();
      txtHudMarker(ctx, ((ENEMY_TYPES[e.code] || {}).name || 'TGT') + (isIrst ? '' : ' ' + dk.toFixed(0) + 'km'), s[0], s[1] - 20, '#f44', 'center', 12, -1);
    }
    for (const b of W.bombers) {
      if (b.alive && !isTargetVisibleFromPos(P.pos, b.pos, 6)) continue;
      if (!b.alive) {
        if (b.isAasPart && b.regenTimer > 0) {
          const rs = proj(b.pos);
          if (rs) txt(ctx, `${b.name} [REGEN ${Math.ceil(b.regenTimer)}s]`, rs[0], rs[1] - 14, '#fa4', 'center', 11);
        }
        continue;
      }
      const s = proj(b.pos); if (!s) continue; const dk = V.dist(b.pos, P.pos) / 1000;
      const isCore = b.partType === 'bellyCore' || b.partType === 'cannonCore';
      const isBallast = b.partType === 'ballast';
      const mCol = isCore ? '#ff2255' : (b.isAasPart || isBallast) ? '#ff9a3c' : b.isSubPart ? '#ffd24a' : '#f44';
      const rSz = isCore ? 18 : 13;
      ctx.strokeStyle = mCol; ctx.lineWidth = isCore ? 2.5 : 2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - rSz); ctx.lineTo(s[0] + rSz, s[1]); ctx.lineTo(s[0], s[1] + rSz); ctx.lineTo(s[0] - rSz, s[1]); ctx.closePath(); ctx.stroke();
      const lbl = (b.isAasPart || b.isSubPart) ? `${b.name} (${Math.ceil(b.hp)}HP)` : 'TGT';
      txtHudMarker(ctx, lbl + (isIrst ? '' : ' ' + dk.toFixed(1) + 'km'), s[0], s[1] - rSz - 6, mCol, 'center', 11, -1);
    }
  }
  if (!radarOff && W.mission === 12 && W.stonehenge && W.stonehenge.alive) {
    for (const p of (W.stonehenge.parts || [])) {
      if (!p.alive) continue;
      const s = proj(p.pos); if (!s) continue;
      const dk = V.dist(p.pos, P.pos) / 1000;
      const isPwr = p.partType === 'shPower';
      const isCol = p.partType === 'shCooling';
      const mCol = isPwr ? '#ff4a4a' : isCol ? '#55d8ff' : '#ffd24a';
      const rSz = (isPwr || isCol) ? 10 : 15;
      ctx.strokeStyle = mCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - rSz); ctx.lineTo(s[0] + rSz, s[1]); ctx.lineTo(s[0], s[1] + rSz); ctx.lineTo(s[0] - rSz, s[1]); ctx.closePath(); ctx.stroke();
      if (dk < 14 || (!isPwr && !isCol)) {
        const lbl = isPwr ? `전원부#${p.turretIdx + 1} [1분정지]` : isCol ? `냉각부#${p.turretIdx + 1} [차탄후2분]` : `${p.name} (${Math.ceil(p.hp)}HP)`;
        txt(ctx, `${lbl} ${isIrst ? '' : dk.toFixed(1) + 'km'}`, s[0], isPwr ? s[1] + rSz + 13 : s[1] - rSz - 5, mCol, 'center', 10);
      }
    }
  }
  if (!radarOff) drawGroundTargets(ctx, W);
}
// Kh-59ME PIP(미사일 시점): 화면 우상단에 작게 그린다. CAM/VW/VH/FOCAL을 잠시 미사일 기준으로 바꿔
// 기존 drawTerrain/drawWorld를 그대로 재사용하고(별도 렌더 경로 불필요), 끝나면 원래 값으로 복원한다.
function drawMissileCam(ctx, W) {
  const m = W.guidedMissile; if (!m || !m.alive) return;
  const pipW = 300, pipH = 200, pipX = VW - pipW - 20, pipY = 20;
  const dir = [Math.sin(m.yaw) * Math.cos(m.pitch), Math.sin(m.pitch), Math.cos(m.yaw) * Math.cos(m.pitch)];
  const r = V.norm(V.cross([0, 1, 0], dir)), u = V.cross(dir, r);
  const sv = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f, VW, VH, FOCAL };
  CAM.pos = m.pos; CAM.r = r; CAM.u = u; CAM.f = dir;
  VW = pipW; VH = pipH; FOCAL = pipH * 1.3;
  ctx.save();
  ctx.translate(pipX, pipY);
  ctx.beginPath(); ctx.rect(0, 0, pipW, pipH); ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, pipH); g.addColorStop(0, 'rgb(70,120,190)'); g.addColorStop(1, 'rgb(205,224,242)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, pipW, pipH);
  drawTerrain(ctx, W);
  drawWorld(ctx, W);
  drawTgtMarkers(ctx, W); // 미사일 시점에서도 폭격기/지상 표적 TGT 마커를 보여준다(조준 보조)
  ctx.strokeStyle = '#3f3'; ctx.lineWidth = 1.5; ctx.beginPath();
  ctx.moveTo(pipW / 2 - 10, pipH / 2); ctx.lineTo(pipW / 2 + 10, pipH / 2);
  ctx.moveTo(pipW / 2, pipH / 2 - 10); ctx.lineTo(pipW / 2, pipH / 2 + 10); ctx.stroke();
  ctx.restore();
  CAM.pos = sv.pos; CAM.r = sv.r; CAM.u = sv.u; CAM.f = sv.f; VW = sv.VW; VH = sv.VH; FOCAL = sv.FOCAL;
  ctx.strokeStyle = '#fa5'; ctx.lineWidth = 2; ctx.strokeRect(pipX, pipY, pipW, pipH);
  txt(ctx, 'Kh-59ME CAM', pipX + pipW / 2, pipY - 8, '#fa5', 'center', 13);
  txt(ctx, '↑하강 ↓상승 ←좌 →우', pipX + pipW / 2, pipY + pipH + 16, '#fa5', 'center', 12);
  txt(ctx, (V.len(m.vel) * 1.944).toFixed(0) + 'kt  T+' + m.t.toFixed(0) + 's', pipX + 6, pipY + pipH - 6, '#fff', 'left', 11);
}
// ---------- Kh-29TE 지점 지정용 맵 (M키, Su-34 전용) ----------
const MAP_RANGE = 100000;  // 화면 절반 반경이 담당하는 실제 거리(m, 100km) - 플레이어 중심 북쪽 고정(코스업 아님)
// 맵 화면: mapZoom(기본 1, 우클릭 시 10) 및 mapCenter를 반영한 좌표 변환
// 안전한 맵 좌표 변환 (view가 없어도 기본값 처리)
// 정확한 마우스 클릭 위치와 일치하도록 수정된 맵 좌표 변환 함수
// 마우스 커서 지점을 맵의 정중앙으로 가져오며 확대하는 좌표 변환 함수
// 정확한 마우스 커서 위치 기준 맵 좌표 변환 함수
function mapToWorld(W, view, mx, my) {
  const P = W.player;
  const v = view || {};
  const zoom = v.mapZoom || 1;
  const scale = Math.min(VW, VH) * 0.4 / (MAP_RANGE / zoom), cx = VW / 2, cy = VH / 2;
  const center = v.mapCenter || P.pos;
  
  const x = center[0] + (mx - cx) / scale;
  const z = center[2] - (my - cy) / scale;
  
  return [x, terrainH(x, z), z];
}

function drawMap(ctx, W, view) {
  const P = W.player;
  const v = view || {};
  const zoom = v.mapZoom || 1;
  const effRange = MAP_RANGE / zoom;
  const scale = Math.min(VW, VH) * 0.4 / effRange, cx = VW / 2, cy = VH / 2;
  const center = v.mapCenter || P.pos;
  const toMap = (x, z) => [cx + (x - center[0]) * scale, cy - (z - center[2]) * scale];

  ctx.fillStyle = 'rgba(5,15,8,0.92)'; ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(80,200,120,0.25)'; ctx.lineWidth = 1;
  
  const gridStep = zoom > 1 ? 1000 : 10000;
  for (let k = -12; k <= 12; k++) {
    const [gx] = toMap(center[0] + k * gridStep, center[2]), [, gz] = toMap(center[0], center[2] + k * gridStep);
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, VH); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, gz); ctx.lineTo(VW, gz); ctx.stroke();
  }

  // 미션 5 에이스전(Su-35S / F-22A) 후방 15km 아군 대공포대 안전 퇴각 라인 표시
  if (W.mission === 6 && W.phase === 'ACE' && W.aceKey && W.aceKey !== 'su57') {
    const escZ = MISSION4.aceEscapeZ != null ? MISSION4.aceEscapeZ : (MISSION4.entryDist - 300 - 15000);
    const [rx1, ry] = toMap(-25000, escZ);
    const [rx2] = toMap(25000, escZ);
    ctx.strokeStyle = '#6cf'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(rx1, ry); ctx.lineTo(rx2, ry); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx, '=== FRIENDLY AA DEFENSE LINE (남쪽 통과 시 에이스 추적 포기 클리어) ===', (rx1 + rx2) / 2, ry + 16, '#6cf', 'center', 12);
  }
  if (W.mission === 8) {
    const [abx, aby] = toMap(MISSION7.airbasePos[0], MISSION7.airbasePos[2]);
    ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2;
    ctx.strokeRect(abx - 10, aby - 18, 20, 36);
    txt(ctx, '아군 섬 활주로 [전 기체 착륙 재보급]', abx, aby + 28, '#7dff8a', 'center', 11);
    if (W.carrier && W.carrier.alive) {
      const [cvx, cvy] = toMap(W.carrier.pos[0], W.carrier.pos[2]);
      const cPct = Math.max(1, Math.round((W.carrier.hp / W.carrier.hpMax) * 100));
      ctx.strokeStyle = cPct < 40 ? '#ff5555' : '#5cf'; ctx.lineWidth = 2;
      ctx.strokeRect(cvx - 8, cvy - 14, 16, 28);
      txt(ctx, `PTOS 엔터프라이즈 [24kt 북진 · HP ${cPct}%]`, cvx, cvy + 24, cPct < 40 ? '#ff8888' : '#5cf', 'center', 11);
    }
    for (const pt of (W.patrols || [])) {
      if (!pt.alive) continue;
      const [px2, py2] = toMap(pt.pos[0], pt.pos[2]);
      ctx.fillStyle = '#6ef2b8';
      ctx.beginPath(); ctx.arc(px2, py2, 4.5, 0, 7); ctx.fill();
      txt(ctx, `${pt.callsign} [초계기]`, px2, py2 - 10, '#6ef2b8', 'center', 11);
    }
    if (W.sub && W.sub.alive) {
      if (!W.sub.detected) {
        const sc = W.sub.searchCenter || W.sub.pos;
        const [sx, sy] = toMap(sc[0], sc[2]);
        const rPx = Math.max(8, (W.sub.searchR || 16000) * scale);
        ctx.fillStyle = 'rgba(70, 210, 255, 0.10)';
        ctx.strokeStyle = '#5cf';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(sx, sy, rPx, 0, 7); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
        txt(ctx, `예상 잠항 탐색 구역 [반경 ${(W.sub.searchR / 1000).toFixed(1)}km]`, sx, sy - rPx - 10, '#8de4ff', 'center', 12);
        txt(ctx, '알리콘이 이 원 내부 어딘가에 잠항 중 (중심과 일치하지 않을 수 있음)', sx, sy, '#ffd24a', 'center', 11);
      } else {
        const [sx, sy] = toMap(W.sub.pos[0], W.sub.pos[2]);
        ctx.strokeStyle = W.sub.submerged ? '#5cf' : '#ff4a4a';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(sx, sy, TORPEDO_SPEC.acqRadius * scale, 0, 7); ctx.stroke();
        ctx.fillStyle = W.sub.submerged ? '#5cf' : '#ff4a4a';
        ctx.fillRect(sx - 7, sy - 7, 14, 14);
        txt(ctx, `ALICORN [${W.sub.submerged ? '잠항중 · 1.5km 어뢰유도권' : '부상중'}]`, sx, sy - 12, W.sub.submerged ? '#8de4ff' : '#ff8a8a', 'center', 12);
        if (W.sub.previewPos) {
          const [px2, py2] = toMap(W.sub.previewPos[0], W.sub.previewPos[2]);
          ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(px2, py2, 14, 0, 7); ctx.stroke();
          txt(ctx, `★ 부상 예정 지점 (${Math.ceil(W.sub.cycleTimer)}s)`, px2, py2 - 18, '#ffd24a', 'center', 12);
        }
      }
    }
  }
  // 미션 4 공중 재보급 라인 표시
  if (W.mission === 4) {
    const [rx1, ry] = toMap(-MISSION3_FLEET.resupplyHalfX, MISSION3_FLEET.resupplyLineZ);
    const [rx2] = toMap(MISSION3_FLEET.resupplyHalfX, MISSION3_FLEET.resupplyLineZ);
    ctx.strokeStyle = '#5cf'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(rx1, ry); ctx.lineTo(rx2, ry); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx, '=== AIR RESUPPLY LINE (남쪽 통과 시 무장·연료 재보급) ===', (rx1 + rx2) / 2, ry + 16, '#5cf', 'center', 12);
  }
  
  if (W.mission === 5.5) {
    // 남쪽 PTOS 엔터프라이즈 표시
    if (W.carrier) {
      const [cx2, cy2] = toMap(W.carrier.pos[0], W.carrier.pos[2]);
      ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2;
      ctx.strokeRect(cx2 - 8, cy2 - 14, 16, 28);
      txt(ctx, 'PTOS 엔터프라이즈 [모함]', cx2, cy2 + 24, '#7dff8a', 'center', 12);
    }
    // 북쪽 전략 복합단지 목표 표시
    if (W.silo && W.silo.alive) {
      const [tx2, ty2] = toMap(W.silo.pos[0], W.silo.pos[2]);
      ctx.strokeStyle = '#ff3a3a'; ctx.lineWidth = 2.5;
      ctx.strokeRect(tx2 - 9, ty2 - 9, 18, 18);
      txt(ctx, '★ B61-12 표적 [블랙 마운틴 복합단지]', tx2, ty2 - 14, '#ff5a5a', 'center', 12);
    }
    // 내 기체 근접 스캔 반경(17.5km) 원 표시
    const [px0, py0] = toMap(P.pos[0], P.pos[2]);
    ctx.strokeStyle = 'rgba(90, 210, 255, 0.28)'; ctx.lineWidth = 1; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(px0, py0, MISSION45.proxScanRange * scale, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    // 근접 스캔 범위(17.5km) 내에 들어온 레이더망만 위협 원(Threat Ring)과 함께 지도에 노출
    for (const g of W.ground || []) {
      if (!g.alive || g.kind !== 'sam') continue;
      const d = V.dist(g.pos, P.pos);
      if (d > MISSION45.proxScanRange) continue;
      const [sx, sy] = toMap(g.pos[0], g.pos[2]);
      const detR = g.curDetectR || g.baseDetectR || 7500;
      ctx.fillStyle = 'rgba(255, 65, 55, 0.14)';
      ctx.strokeStyle = 'rgba(255, 85, 70, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sx, sy, detR * scale, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff4a4a'; ctx.fillRect(sx - 4, sy - 4, 8, 8);
      txt(ctx, `RADAR (${(detR / 1000).toFixed(1)}km)`, sx, sy - 8, '#ff9a8a', 'center', 11);
    }
  } else {
    for (const g of W.ground || []) {
      if (!g.alive) continue;
      const [sx, sy] = toMap(g.pos[0], g.pos[2]);
      ctx.fillStyle = g.kind === 'ship' ? '#f44' : '#f66';
      const sz = g.kind === 'ship' ? (zoom > 1 ? 8 : 5) : (zoom > 1 ? 5 : 3);
      ctx.fillRect(sx - sz, sy - sz, sz * 2, sz * 2);
      if (g.kind === 'ship') txt(ctx, `${g.name} (${g.hp})`, sx, sy - sz - 6, '#faa', 'center', 11);
    }
  }
  for (const e of [...(W.bombers || []), ...(W.escorts || [])]) { if (!e.alive) continue; const [sx, sy] = toMap(e.pos[0], e.pos[2]); ctx.fillStyle = '#f66'; ctx.beginPath(); ctx.arc(sx, sy, 3, 0, 7); ctx.fill(); }
  
  const [px, py] = toMap(P.pos[0], P.pos[2]);
  const fdir = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
  ctx.strokeStyle = '#5cf'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + fdir[0] * 14, py - fdir[2] * 14); ctx.stroke();
  ctx.fillStyle = '#5cf'; ctx.beginPath(); ctx.arc(px, py, 5, 0, 7); ctx.fill();
  
  if (P.hasSdb && P.sdbPts && P.sdbPts.length > 0) {
    const maxR = typeof calcSdbMaxRange === 'function' ? calcSdbMaxRange(P, 0) : 40000;
    P.sdbPts.forEach((pt, idx) => {
      const [wx, wy] = toMap(pt[0], pt[2]);
      const d = Math.hypot(pt[0] - P.pos[0], pt[2] - P.pos[2]);
      const inR = d <= maxR;
      const col = inR ? '#7dff8a' : '#ffaa44';
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx - 7, wy - 7); ctx.lineTo(wx + 7, wy + 7);
      ctx.moveTo(wx - 7, wy + 7); ctx.lineTo(wx + 7, wy - 7);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(wx, wy, 10, 0, 7); ctx.stroke();
      txt(ctx, `#${idx + 1} (${(d / 1000).toFixed(1)}km)`, wx, wy - 14, col, 'center', 12);
    });
  } else if (P.kh29Pt) { 
    const [wx, wy] = toMap(P.kh29Pt[0], P.kh29Pt[2]); 
    ctx.strokeStyle = '#ff5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx - 8, wy - 8); ctx.lineTo(wx + 8, wy + 8); ctx.moveTo(wx - 8, wy + 8); ctx.lineTo(wx + 8, wy - 8); ctx.stroke(); 
    txt(ctx, (V.dist(P.kh29Pt, P.pos) / 1000).toFixed(1) + 'km', wx, wy - 14, '#ff5', 'center', 12); 
  }
  
  for (const m of (W.kh47s || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = '#ff6a2a'; ctx.beginPath(); ctx.arc(mx, my, 5, 0, 7); ctx.fill();
    txt(ctx, `Kh-47M2 (${Math.ceil(m.hp || 90)}HP)`, mx, my - 10, '#ff6a2a', 'center', 11);
  }
  for (const m of (W.ashms || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = m.active ? '#f55' : '#5cf'; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill();
    txt(ctx, `${m.name}${m.active ? ' [ACT]' : ''} (${Math.ceil(m.hp || 120)}HP)`, mx, my - 10, m.active ? '#f55' : '#5cf', 'center', 11);
  }
  for (const w of (W.wingmen || [])) {
    if (!w.alive || !w.isUav45) continue;
    const [wx, wy] = toMap(w.pos[0], w.pos[2]);
    ctx.fillStyle = '#6cf'; ctx.beginPath(); ctx.arc(wx, wy, 4, 0, 7); ctx.fill();
    txt(ctx, `${w.code} (${Math.ceil(w.hp)}HP)`, wx, wy - 10, '#6cf', 'center', 11);
  }
  for (const m of (W.admms || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = '#ff4a6a'; ctx.beginPath(); ctx.arc(mx, my, 3, 0, 7); ctx.fill();
  }
  for (const m of (W.kh31ps || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = '#ff5'; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill();
    txt(ctx, `Kh-31P (${Math.ceil(m.hp || 105)}HP)`, mx, my - 10, '#ff5', 'center', 11);
  }
  for (const m of (W.kh69s || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = '#5cf'; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill();
    txt(ctx, `${m.name || 'Kh-69'} [TERCOM] (${Math.ceil(m.hp || 115)}HP)`, mx, my - 10, '#5cf', 'center', 11);
    if (m.target) {
      const [tx2, ty2] = toMap(m.target[0], m.target[2]);
      ctx.strokeStyle = 'rgba(90, 200, 255, 0.5)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx2, ty2); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  for (const m of (W.sdbs || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = '#7dff8a'; ctx.beginPath(); ctx.arc(mx, my, 3.5, 0, 7); ctx.fill();
    txt(ctx, `${m.name || 'GBU-39'} [${m.phase}]`, mx, my - 10, '#7dff8a', 'center', 11);
    if (m.target) {
      const [tx2, ty2] = toMap(m.target[0], m.target[2]);
      ctx.strokeStyle = 'rgba(125, 255, 138, 0.5)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx2, ty2); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  for (const m of (W.kh29s || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]), col = m.locked ? '#f66' : '#5cf';
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill();
    txt(ctx, m.locked ? 'LOCKED' : 'Kh-29TE', mx, my - 10, col, 'center', 11);
    if (m.locked && m.target) {
      const [tx2, ty2] = toMap(m.target[0], m.target[2]);
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx2, ty2); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  
  const maxSdbPins = P.hasAasm ? 4 : P.hasGbu31 ? 2 : 8;
  const sdbHint = P.hasSdb ? `  |  ${sdbSpec(P).name} 다중 타겟 ${(P.sdbPts || []).length}/${Math.min(maxSdbPins, Math.max(1, P.st.sdb || maxSdbPins))}개 (좌클릭: 추가/해제, C키: 전체 초기화)` : '';
  txt(ctx, `정밀 타격 맵 [배율: ${zoom}x] (M: 닫기, 좌클릭: 지점 지정, 우클릭: 커서 중심 10배 확대/원복)${sdbHint}`, VW / 2, 30, zoom > 1 ? '#ff5' : '#5cf', 'center', 15);
  txt(ctx, '빨간 사각형: 적 함선/지상 표적  |  청색 화살표: 내 위치  |  노란 X: 지정 지점', VW / 2, VH - 24, '#8ab', 'center', 13);
}
// Kh-29TE PIP(시커 조준): 미사일 전방 시점에서 화살표로 조준 커서(desYaw/desPitch)를 옮기고, 그 방향 지형 교차점을 크로스헤어로 표시.
// AN/AAQ-14 LANTIRN 타게팅 포드 PIP 화면 (A-10C 등 hasTgp 기체에서 공대지 무장 5·6번 선택 시 우상단에 고배율 FLIR/TV 표적 카메라 표시)
function drawLantirnPip(ctx, W) {
  const P = W.player;
  if (!P || !P.alive || !P.ac || !P.ac.hasTgp) return;
  if (P.wsel !== 5 && P.wsel !== 6) return;
  if ((W.guidedMissile && W.guidedMissile.alive) || (W.kh29Guide && W.kh29Guide.alive)) return;

  const aimPt = P.tgpPt || P.agmPt || agmPoint(P.pos, P.f, 25000);
  if (!aimPt) return;

  const pipW = 300, pipH = 200, pipX = VW - pipW - 20, pipY = 20;
  const podPos = V.madd(V.madd(P.pos, P.u, -1.2), P.f, 2.5);
  const dir = V.norm(V.sub(aimPt, podPos));
  const r = V.norm(V.cross([0, 1, 0], dir)), u = V.cross(dir, r);
  const sv = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f, VW, VH, FOCAL };

  CAM.pos = podPos; CAM.r = r; CAM.u = u; CAM.f = dir;
  VW = pipW; VH = pipH; FOCAL = pipH * 3.2; // 고배율 광학 줌(3.2x)

  ctx.save();
  ctx.translate(pipX, pipY);
  ctx.beginPath(); ctx.rect(0, 0, pipW, pipH); ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, pipH);
  g.addColorStop(0, 'rgb(18, 48, 32)'); g.addColorStop(1, 'rgb(42, 88, 58)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, pipW, pipH);
  drawTerrain(ctx, W);
  drawWorld(ctx, W);
  drawTgtMarkers(ctx, W);

  // FLIR 그린 필터 오버레이 + 타게팅 포드 레티클
  ctx.fillStyle = 'rgba(20, 190, 80, 0.14)';
  ctx.fillRect(0, 0, pipW, pipH);

  const cx = pipW / 2, cy = pipH / 2;
  const isPoint = P.tgpMode === 'POINT' && P.tgpTgt && P.tgpTgt.alive;
  ctx.strokeStyle = isPoint ? '#7dff8a' : '#ffd24a';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(cx - 18, cy - 18, 36, 36);
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 20, cy);
  ctx.moveTo(cx + 20, cy); ctx.lineTo(cx + 42, cy);
  ctx.moveTo(cx, cy - 42); ctx.lineTo(cx, cy - 20);
  ctx.moveTo(cx, cy + 20); ctx.lineTo(cx, cy + 42);
  ctx.stroke();

  const dk = (V.dist(aimPt, P.pos) / 1000).toFixed(1);
  const tgtLabel = (isPoint && (P.tgpTgt.name || P.tgpTgt.kind)) ? (P.tgpTgt.name || P.tgpTgt.kind.toUpperCase()) : 'GROUND COORD';
  txt(ctx, `${P.tgpMode || 'BORE'} TRK [${tgtLabel}]`, 8, 16, '#7dff8a', 'left', 11);
  txt(ctx, `LSR ${dk}km`, pipW - 8, 16, '#7dff8a', 'right', 11);
  txt(ctx, `T:표적순환  Alt:시선조준  L:고정`, pipW / 2, pipH - 8, '#bfe8d0', 'center', 11);
  ctx.restore();

  CAM.pos = sv.pos; CAM.r = sv.r; CAM.u = sv.u; CAM.f = sv.f; VW = sv.VW; VH = sv.VH; FOCAL = sv.FOCAL;
  ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2; ctx.strokeRect(pipX, pipY, pipW, pipH);
  txt(ctx, 'AN/AAQ-14 LANTIRN TGP [FLIR 3.2x]', pipX + pipW / 2, pipY - 6, '#7dff8a', 'center', 12);
}

function drawKh29Pip(ctx, W) {
  const m = W.kh29Guide; if (!m || !m.alive || m.locked) return;
  const pipW = 300, pipH = 200, pipX = VW - pipW - 20, pipY = 20;
  const dir = V.norm(m.vel), r = V.norm(V.cross([0, 1, 0], dir)), u = V.cross(dir, r);
  const sv = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f, VW: VW, VH: VH, FOCAL };
  CAM.pos = m.pos; CAM.r = r; CAM.u = u; CAM.f = dir;
  const svVW = VW, svVH = VH, svFOCAL = FOCAL;
  VW = pipW; VH = pipH; FOCAL = pipH * 1.3;
  ctx.save(); ctx.translate(pipX, pipY); ctx.beginPath(); ctx.rect(0, 0, pipW, pipH); ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, pipH); g.addColorStop(0, 'rgb(70,120,190)'); g.addColorStop(1, 'rgb(205,224,242)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, pipW, pipH);
  drawTerrain(ctx, W); drawWorld(ctx, W); drawTgtMarkers(ctx, W);
  if (m.aimPt) { const s = proj(m.aimPt); if (s) { ctx.strokeStyle = '#3f3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s[0], s[1], 9, 0, 7); ctx.moveTo(s[0] - 14, s[1]); ctx.lineTo(s[0] - 5, s[1]); ctx.moveTo(s[0] + 5, s[1]); ctx.lineTo(s[0] + 14, s[1]); ctx.moveTo(s[0], s[1] - 14); ctx.lineTo(s[0], s[1] - 5); ctx.moveTo(s[0], s[1] + 5); ctx.lineTo(s[0], s[1] + 14); ctx.stroke(); } }
  ctx.restore();
  CAM.pos = sv.pos; CAM.r = sv.r; CAM.u = sv.u; CAM.f = sv.f; VW = svVW; VH = svVH; FOCAL = svFOCAL;
  ctx.strokeStyle = '#5cf'; ctx.lineWidth = 2; ctx.strokeRect(pipX, pipY, pipW, pipH);
  txt(ctx, 'Kh-29TE SEEKER', pipX + pipW / 2, pipY - 8, '#5cf', 'center', 13);
  txt(ctx, '화살표: 조준 이동   우측Shift: 고정', pipX + pipW / 2, pipY + pipH + 16, '#5cf', 'center', 12);
}

// PW-Mk.I AOA 리미터 활성화 시: 나를 추적 중인 가장 위협적인 미사일(공대공/SAM)에 대해 유도력 50% 반감 표시 및 최적 직교 회피각(EVADE VECTOR) 가이드를 HUD에 렌더링
function drawAoaLimiterEvadeHud(ctx, W, P) {
  if (!P || !P.alive || !P.aoaLimActive) return;
  let bestM = null, bestTti = Infinity;
  const threats = [
    ...(W.missiles || []).filter((m) => m.alive && !m.lost && (m.tgt === P || m.orig === P)),
    ...(W.sams || []).filter((s) => s.alive && !s.lost && (s.tgt === P || s.orig === P)),
  ];
  for (const m of threats) {
    const d = V.dist(m.pos, P.pos);
    const cl = Math.max(120, -rangeRate(m.pos, m.vel, P.pos, P.vel));
    const tti = d / cl;
    if (tti < bestTti) { bestM = m; bestTti = tti; }
  }

  // 상단 코디움 오렌지 AOA 리미터 배너
  const used = (P.aoaLimUsedT || 0).toFixed(1);
  const nextCd = ((P.aoaLimUsedT || 0) * ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.cdMultiplier) || 20)).toFixed(0);
  const aoaBanner = `⚡ AOA LIMITER ACTIVE [20G / MSL GUIDE -50%]  사용 ${used}s (해제 시 쿨다운 ${nextCd}s)`;
  const aoaW = Math.min(VW - 40, Math.max(470, Math.ceil(measureTxtW(ctx, aoaBanner, 13)) + 34));
  drawChamferBox(ctx, VW / 2 - aoaW / 2, 96, aoaW, 30, 'rgba(40, 18, 6, 0.86)', '#ff9a3c', 6, 1.8);
  txtFit(ctx, aoaBanner, VW / 2, 116, aoaW - 22, '#ff9a3c', 'center', 13, 9.5);

  if (!bestM) return;

  // 미사일 진행 방향(mDir)과 내 기수(P.f)에 대해 가장 빠르게 각속도를 벌릴 수 있는 직교 회피 벡터(evadeDir) 계산
  const mDir = V.norm(bestM.vel);
  let perp = V.sub(P.f, V.mul(mDir, V.dot(P.f, mDir)));
  if (V.len(perp) < 0.08) perp = V.cross(mDir, [0, 1, 0]);
  const evadeDir = V.norm(V.add(V.norm(perp), [0, 0.18, 0]));
  const evScr = dirScr(evadeDir);
  const bore = dirScr(P.f) || [VW / 2, VH / 2];
  const errDeg = (V.angle(P.f, evadeDir) * R2D);
  const goodEvade = errDeg <= 22;
  const col = goodEvade ? '#7dff8a' : '#ff9a3c';

  if (evScr) {
    const ex = clamp(evScr[0], 70, VW - 70), ey = clamp(evScr[1], 70, VH - 70);
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(bore[0], bore[1]);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);

    // 이중 다이아몬드 회피 게이트 마커
    for (const r of [16, 24]) {
      ctx.beginPath();
      ctx.moveTo(ex, ey - r); ctx.lineTo(ex + r, ey);
      ctx.lineTo(ex, ey + r); ctx.lineTo(ex - r, ey);
      ctx.closePath();
      ctx.stroke();
    }
    txt(ctx, goodEvade ? '★ OPTIMAL EVADE ANGLE (MISSILE -50%)' : `◀ PULL TO EVADE VECTOR (${errDeg.toFixed(0)}° / TTI ${bestTti.toFixed(1)}s) ▶`, ex, ey - 30, col, 'center', 13);
    ctx.restore();
  }
}

// ---------- 택티컬 아케이드 플라이트 HUD (에이스 컴뱃 & 프로젝트 윙맨 스타일 개편) ----------
// 1) 상단 방위각 컴퍼스 테이프 (Heading Tape + 눈금 + N/E/S/W + 선택 표적 방위 삼각 마커)
function drawCompassTape(ctx, W, P) {
  const hdg = (Math.atan2(P.f[0], P.f[2]) * R2D + 360) % 360;
  const cx = VW / 2, ty = 14, tw = 380, th = 28;
  drawChamferBox(ctx, cx - tw / 2, ty, tw, th, 'rgba(6, 18, 14, 0.78)', 'rgba(125, 255, 138, 0.55)', 6, 1.5);

  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - tw / 2 + 4, ty, tw - 8, th);
  ctx.clip();

  const pxPerDeg = (tw - 20) / 90; // ±45도 표시
  const cardinals = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW', 360: 'N' };
  const startDeg = Math.floor((hdg - 50) / 5) * 5;
  const endDeg = Math.ceil((hdg + 50) / 5) * 5;

  ctx.strokeStyle = 'rgba(125, 255, 138, 0.65)';
  ctx.lineWidth = 1.2;
  for (let d = startDeg; d <= endDeg; d += 5) {
    const diff = d - hdg;
    const x = cx + diff * pxPerDeg;
    const normD = ((d % 360) + 360) % 360;
    const isMajor = normD % 15 === 0;
    ctx.beginPath();
    ctx.moveTo(x, ty + th);
    ctx.lineTo(x, ty + th - (isMajor ? 9 : 5));
    ctx.stroke();

    if (cardinals[normD]) {
      txt(ctx, cardinals[normD], x, ty + 15, '#ffea55', 'center', 12);
    } else if (normD % 30 === 0) {
      txt(ctx, String(normD / 10).padStart(2, '0'), x, ty + 14, 'rgba(160, 255, 185, 0.85)', 'center', 11);
    }
  }

  // 현재 선택 표적 또는 보스 방위 마커를 컴퍼스 테이프 위에 표시
  const R = P.radar;
  let refPos = null;
  if (R && R.tgt && R.tracks[R.tgt] && R.tracks[R.tgt].e.alive) refPos = R.tracks[R.tgt].pos;
  else if (W.sub && W.sub.alive) refPos = W.sub.pos;
  else if (W.aas && W.aas.alive) refPos = W.aas.pos;
  else if (W.silo && W.silo.alive) refPos = W.silo.pos;
  if (refPos) {
    const tgtBrg = (Math.atan2(refPos[0] - P.pos[0], refPos[2] - P.pos[2]) * R2D + 360) % 360;
    let dBrg = ((tgtBrg - hdg + 540) % 360) - 180;
    const tx = clamp(cx + dBrg * pxPerDeg, cx - tw / 2 + 10, cx + tw / 2 - 10);
    ctx.fillStyle = '#ff5555';
    ctx.beginPath();
    ctx.moveTo(tx, ty + th - 2);
    ctx.lineTo(tx - 5, ty + th - 10);
    ctx.lineTo(tx + 5, ty + th - 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 중앙 상단 현재 기수 방위 디지털 박스 & 포인터
  const hBoxW = 54, hBoxH = 20;
  drawChamferBox(ctx, cx - hBoxW / 2, ty + th + 2, hBoxW, hBoxH, 'rgba(8, 26, 18, 0.92)', '#7dff8a', 4, 1.5);
  txt(ctx, Math.round(hdg).toString().padStart(3, '0') + '°', cx, ty + th + 16, '#fff', 'center', 13);
}

// 2) 중앙 좌우 속도(SPD)·고도(ALT) 수직 눈금 테이프 & G/AoA/V-Speed 게이지
function drawFlightTapes(ctx, W, P) {
  const spdKt = V.len(P.vel) * 1.944;
  const altM = P.pos[1];
  const aglM = Math.max(0, altM - terrainH(P.pos[0], P.pos[2]));
  const mach = V.len(P.vel) / soundSpd(altM);

  const tapeH = 220, tapeW = 68;
  const cy = VH / 2 - 10;
  const lx = Math.max(44, Math.floor(VW * 0.19));
  const rx = Math.min(VW - 44 - tapeW, Math.floor(VW * 0.81) - tapeW);

  // --- 좌측: 속도(SPD) 테이프 (최적 코너 속도에 가까울수록 파란색, 최적속 위면 흰색, 아래면 빨간색) ---
  const spdAg = P.spdAgility || ((typeof calcSpeedAgility === 'function') ? calcSpeedAgility(P.ac, spdKt) : { optKt: 420, closeness: 0, diffKt: 0, turnMul: 1 });
  const optKt = spdAg.optKt || 420;
  const spdBandColor = (ktVal, alpha) => {
    const sa = (typeof calcSpeedAgility === 'function') ? calcSpeedAgility(P.ac, ktVal) : spdAg;
    const c = clamp(sa.closeness || 0, 0, 1);
    // 파란색(최적속): RGB(55, 175, 255)
    // 최적속 위(고속): 흰색 RGB(255, 255, 255)
    // 최적속 아래(저속): 빨간색 RGB(255, 65, 65)
    const baseR = ktVal >= optKt ? 255 : 255;
    const baseG = ktVal >= optKt ? 255 : 65;
    const baseB = ktVal >= optKt ? 255 : 65;
    const r = Math.round(baseR + (55 - baseR) * c);
    const g = Math.round(baseG + (175 - baseG) * c);
    const b = Math.round(baseB + (255 - baseB) * c);
    return alpha != null ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
  };
  const curSpdCol = spdBandColor(spdKt);
  const curSpdBorder = spdBandColor(spdKt, 0.85);
  const curSpdBg = spdBandColor(spdKt, 0.16);

  drawChamferBox(ctx, lx, cy - tapeH / 2, tapeW, tapeH, 'rgba(4, 14, 20, 0.58)', curSpdBorder, 6, 1.5);
  txt(ctx, `SPD kt (OPT ${optKt})`, lx + tapeW / 2, cy - tapeH / 2 - 8, curSpdCol, 'center', 10);

  ctx.save();
  ctx.beginPath(); ctx.rect(lx, cy - tapeH / 2 + 2, tapeW, tapeH - 4); ctx.clip();
  const pxPerKt = 1.1; // ±100kt 범위
  // 테이프 내부 최적속도(optKt) 파란색 하이라이트 가이드 밴드 & 마커 표시
  const optY = cy - (optKt - spdKt) * pxPerKt;
  const bandHalfPx = ((spdAg.spec && spdAg.spec.bandHalfKt) || 85) * 0.45 * pxPerKt;
  ctx.fillStyle = 'rgba(45, 160, 255, 0.16)';
  ctx.fillRect(lx + 2, optY - bandHalfPx, tapeW - 4, bandHalfPx * 2);
  if (optY >= cy - tapeH / 2 - 10 && optY <= cy + tapeH / 2 + 10) {
    ctx.strokeStyle = 'rgba(70, 190, 255, 0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx + 4, optY);
    ctx.lineTo(lx + tapeW - 2, optY);
    ctx.stroke();
    txt(ctx, '★OPT', lx + 6, optY - 3, '#4dc3ff', 'left', 9);
  }

  const sKt0 = Math.floor((spdKt - 110) / 20) * 20;
  const sKt1 = Math.ceil((spdKt + 110) / 20) * 20;
  ctx.lineWidth = 1.3;
  for (let k = sKt0; k <= sKt1; k += 20) {
    if (k < 0) continue;
    const y = cy - (k - spdKt) * pxPerKt;
    const isMaj = k % 100 === 0;
    const tickCol = spdBandColor(k, isMaj ? 0.92 : 0.70);
    ctx.strokeStyle = tickCol;
    ctx.beginPath();
    ctx.moveTo(lx + tapeW, y);
    ctx.lineTo(lx + tapeW - (isMaj ? 14 : 7), y);
    ctx.stroke();
    if (isMaj && y >= cy - tapeH / 2 + 12 && y <= cy + tapeH / 2 - 8 && Math.abs(y - cy) > 18) {
      txt(ctx, String(k), lx + tapeW - 18, y + 4, tickCol, 'right', 11);
    }
  }
  ctx.restore();

  // 좌측 중앙 현재 속도 디지털 판독 박스 (최적속 가까울수록 파란색, 위면 흰색, 아래면 빨간색)
  drawChamferBox(ctx, lx - 6, cy - 14, tapeW + 14, 28, 'rgba(8, 18, 28, 0.95)', curSpdCol, 5, 2.0);
  ctx.fillStyle = curSpdBg;
  ctx.fillRect(lx - 4, cy - 12, tapeW + 10, 24);
  txt(ctx, spdKt.toFixed(0), lx + tapeW - 2, cy + 5, curSpdCol, 'right', 17);

  // 속도 테이프 하단: 마하수, G-포스 바, AoA
  const subY = cy + tapeH / 2 + 18;
  drawChamferBox(ctx, lx - 4, subY - 13, tapeW + 16, 62, 'rgba(6, 18, 14, 0.78)', 'rgba(125, 255, 138, 0.4)', 5, 1.2);
  txt(ctx, `MACH ${mach.toFixed(2)}`, lx + 4, subY + 2, mach >= 1.0 ? '#5cf' : '#7dff8a', 'left', 12);
  const gCol = Math.abs(P.G) > P.ac.fcsG * 0.95 ? '#ff5555' : P.G > 6 ? '#ffaa44' : '#7dff8a';
  txt(ctx, `G ${P.G.toFixed(1)} / ${P.ac.fcsG}G`, lx + 4, subY + 20, gCol, 'left', 12);
  const aoaDeg = P.aoa * R2D;
  const aoaAbs = Math.abs(aoaDeg);
  const aoaStall = swingAero(P).aStall * R2D;
  const isRevFlow = !P.onGround && aoaAbs > 90 && spdKt > 25;
  const aoaLabel = isRevFlow ? `REV ${aoaDeg.toFixed(0)}°` : `AoA ${aoaDeg.toFixed(0)}°`;
  const aoaCol = isRevFlow ? '#ff3344' : aoaAbs > aoaStall ? '#ff5555' : '#9cf';
  txt(ctx, aoaLabel, lx + 4, subY + 38, aoaCol, 'left', 12);

  // 이륙 V1/Vr 또는 착륙 Vref 보조 박스
  const vsp = vSpeeds(P);
  if (P.onGround && W.phase === 'TAKEOFF') {
    drawChamferBox(ctx, lx - 4, subY + 54, tapeW + 24, 42, 'rgba(12, 28, 22, 0.85)', '#ffea55', 5, 1.4);
    txt(ctx, `V1 ${vsp.v1.toFixed(0)}kt`, lx + 4, subY + 71, spdKt >= vsp.v1 ? '#7dff8a' : '#8cf', 'left', 12);
    txt(ctx, `Vr ${vsp.vr.toFixed(0)}kt`, lx + 4, subY + 88, spdKt >= vsp.vr ? '#ff5' : '#8cf', 'left', 12);
  } else if ((P.gear && !P.onGround) || W.phase === 'LANDING') {
    const dv = spdKt - vsp.vref;
    drawChamferBox(ctx, lx - 4, subY + 54, tapeW + 38, 26, 'rgba(12, 28, 22, 0.85)', Math.abs(dv) < 10 ? '#7dff8a' : '#fa4', 5, 1.4);
    txt(ctx, `Vref ${vsp.vref.toFixed(0)} (${dv >= 0 ? '+' : ''}${dv.toFixed(0)})`, lx + 4, subY + 71, Math.abs(dv) < 10 ? '#7dff8a' : '#fa4', 'left', 11);
  }

  // --- 우측: 고도(ALT) 테이프 ---
  drawChamferBox(ctx, rx, cy - tapeH / 2, tapeW, tapeH, 'rgba(4, 16, 12, 0.52)', 'rgba(125, 255, 138, 0.45)', 6, 1.4);
  txt(ctx, 'ALT m', rx + tapeW / 2, cy - tapeH / 2 - 8, '#7dff8a', 'center', 11);

  ctx.save();
  ctx.beginPath(); ctx.rect(rx, cy - tapeH / 2 + 2, tapeW, tapeH - 4); ctx.clip();
  const pxPerM = 0.22; // ±500m 범위
  const aM0 = Math.floor((altM - 520) / 50) * 50;
  const aM1 = Math.ceil((altM + 520) / 50) * 50;
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.6)'; ctx.lineWidth = 1.2;
  for (let m = aM0; m <= aM1; m += 50) {
    if (m < 0) continue;
    const y = cy - (m - altM) * pxPerM;
    const isMaj = m % 200 === 0;
    ctx.beginPath();
    ctx.moveTo(rx, y);
    ctx.lineTo(rx + (isMaj ? 14 : 7), y);
    ctx.stroke();
    if (isMaj && y >= cy - tapeH / 2 + 12 && y <= cy + tapeH / 2 - 8 && Math.abs(y - cy) > 18) {
      txt(ctx, String(m), rx + 18, y + 4, 'rgba(160, 255, 185, 0.85)', 'left', 11);
    }
  }
  ctx.restore();

  // 우측 중앙 현재 고도 디지털 판독 박스
  drawChamferBox(ctx, rx - 8, cy - 14, tapeW + 14, 28, 'rgba(8, 28, 20, 0.95)', '#7dff8a', 5, 1.8);
  txt(ctx, altM.toFixed(0), rx + 2, cy + 5, '#fff', 'left', 17);

  // 고도 테이프 하단: AGL(지면고도) & VS(승강률)
  drawChamferBox(ctx, rx - 12, subY - 13, tapeW + 16, 46, 'rgba(6, 18, 14, 0.78)', 'rgba(125, 255, 138, 0.4)', 5, 1.2);
  const aglCol = (!P.onGround && aglM < 180) ? '#ff5555' : '#7dff8a';
  txt(ctx, `AGL ${aglM.toFixed(0)}m`, rx - 4, subY + 3, aglCol, 'left', 12);
  const vs = P.vel[1];
  txt(ctx, `VS ${vs >= 0 ? '+' : ''}${vs.toFixed(0)}m/s`, rx - 4, subY + 22, vs < -25 ? '#fa4' : '#9cf', 'left', 12);

  // 좌측 G-STRAIN 보조 막대 (조종 둔화 구간 시각화)
  const gStrain = clamp(P.gStrain || 0, 0, 1);
  if (gStrain > 0.25 && (P.gLocT || 0) <= 0) {
    const gBarW = tapeW + 8;
    const gBarY = subY + 46;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(lx, gBarY, gBarW, 4);
    ctx.fillStyle = gStrain > 0.75 ? '#ff3a4a' : '#ffaa33';
    ctx.fillRect(lx, gBarY, gBarW * gStrain, 4);
  }
}

// 2-b) BVR 동적 사거리 바(DLZ: Rmax / Rtr(NEZ) / Rmin / Vc) & 비행 중 공대공 미사일 TTI·피트불(ACT/PIT)·STT NOW 카운트다운
function drawBvrDlzAndTti(ctx, W, P) {
  if (!P || !P.alive) return;
  const tapeH = 220, tapeW = 68;
  const cy = VH / 2 - 10;
  const rx = Math.min(VW - 44 - tapeW, Math.floor(VW * 0.81) - tapeW);
  const subY = cy + tapeH / 2 + 18;

  // (A) 우측 ALT 테이프 바깥쪽 BVR DLZ 수직 바
  if (typeof calcAamDlz === 'function') {
    const dlz = calcAamDlz(W, P);
    if (dlz) {
      const dlzW = 12, dlzH = 186;
      const dlzX = Math.min(VW - 86, rx + tapeW + 18);
      const dlzY = cy - dlzH / 2;
      const borderCol = dlz.tooClose ? '#ff4a4a' : dlz.inNez ? '#7dff8a' : dlz.inMax ? '#ffd24a' : 'rgba(125,255,138,0.45)';

      drawChamferBox(ctx, dlzX - 4, dlzY - 18, dlzW + 76, dlzH + 38, 'rgba(4, 15, 12, 0.62)', borderCol, 5, 1.3);
      const shortWpn = String(dlz.wpnName || 'AAM').replace('AIM-120', '120').replace('AIM-9', '9').replace('AIM-7', '7').slice(0, 8);
      txtFit(ctx, `DLZ ${shortWpn}`, dlzX + 34, dlzY - 6, 78, '#cfe8d8', 'center', 9.5, 8);

      // 수직 스케일 바 본체
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(dlzX, dlzY, dlzW, dlzH);
      ctx.strokeStyle = 'rgba(125, 255, 138, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dlzX, dlzY, dlzW, dlzH);

      if (dlz.noRange) {
        txt(ctx, 'IRST', dlzX + dlzW + 6, cy - 4, '#ffaa44', 'left', 10);
        txt(ctx, 'NO RNG', dlzX + dlzW + 6, cy + 10, '#ffaa44', 'left', 9.5);
      } else {
        const scaleMax = Math.max(dlz.rMax * 1.24, dlz.d * 1.06, 5500);
        const yOf = (distM) => dlzY + dlzH - clamp(distM / scaleMax, 0, 1) * dlzH;
        const yMax = yOf(dlz.rMax);
        const yTr = yOf(dlz.rTr);
        const yMin = yOf(dlz.rMin);
        const yTgt = yOf(dlz.d);

        // Rmax ~ Rmin 유효 사거리 구간
        ctx.fillStyle = 'rgba(125, 255, 138, 0.20)';
        ctx.fillRect(dlzX + 1, yMax, dlzW - 2, Math.max(2, yMin - yMax));

        // Rtr(NEZ: 필중 구역) 채움 + 브래킷 강조
        ctx.fillStyle = dlz.inNez ? 'rgba(90, 255, 135, 0.68)' : 'rgba(255, 210, 74, 0.42)';
        ctx.fillRect(dlzX + 1, yTr, dlzW - 2, Math.max(3, yMin - yTr));
        ctx.strokeStyle = dlz.inNez ? '#7dff8a' : '#ffd24a';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(dlzX, yTr, dlzW, Math.max(3, yMin - yTr));

        // Rmax 상단 눈금 & Rmin 하단 눈금
        ctx.strokeStyle = '#9cf'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(dlzX - 2, yMax); ctx.lineTo(dlzX + dlzW + 4, yMax); ctx.stroke();
        txt(ctx, `Rmax ${(dlz.rMax / 1000).toFixed(0)}k`, dlzX + dlzW + 6, Math.max(dlzY + 9, yMax + 3), '#8de4ff', 'left', 8.5);

        ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(dlzX - 2, yMin); ctx.lineTo(dlzX + dlzW + 4, yMin); ctx.stroke();

        // R-27ET 등 장거리 열추적 미사일: 현재 표적 방위 기준 LOBL 열추적 락온 거리(24~50km) 눈금선 추가 표시
        if (dlz.lockR != null) {
          const yLk = yOf(dlz.lockR);
          ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(dlzX - 2, yLk); ctx.lineTo(dlzX + dlzW + 4, yLk); ctx.stroke();
          txt(ctx, `IR ${(dlz.lockR / 1000).toFixed(0)}k`, dlzX + dlzW + 6, clamp(yLk + 3, dlzY + 18, dlzY + dlzH - 8), '#ffaa44', 'left', 8.5);
        }

        // 실시간 표적 거리 캐럿(◄) + 거리/접근속도(Vc)
        const caretCol = dlz.tooClose ? '#ff4a4a' : dlz.inNez ? '#7dff8a' : dlz.inMax ? '#ffea55' : '#ffffff';
        ctx.fillStyle = caretCol;
        ctx.beginPath();
        ctx.moveTo(dlzX + dlzW + 1, yTgt);
        ctx.lineTo(dlzX + dlzW + 8, yTgt - 4.5);
        ctx.lineTo(dlzX + dlzW + 8, yTgt + 4.5);
        ctx.closePath();
        ctx.fill();
        const tagY = clamp(yTgt, dlzY + 18, dlzY + dlzH - 16);
        txt(ctx, `${(dlz.d / 1000).toFixed(1)}k`, dlzX + dlzW + 11, tagY + 1, caretCol, 'left', 10.5);
        txt(ctx, `${dlz.vcKt >= 0 ? '+' : ''}${Math.round(dlz.vcKt)}kt`, dlzX + dlzW + 11, tagY + 12, '#b8d8cc', 'left', 9);
      }

      // 하단 사격 판정 배지 (SHOOT / IN RNG / TOO CLOSE / NO LOBL / OUT RNG)
      let cueTxt = 'OUT RNG', cueCol = '#8aa';
      if (dlz.tooClose) { cueTxt = 'TOO CLOSE'; cueCol = '#ff5a5a'; }
      else if (dlz.noLoal && !dlz.irLocked) { cueTxt = 'NO IR LOCK'; cueCol = '#ffaa44'; }
      else if (dlz.inNez) { cueTxt = ((W.t * 6) | 0) % 2 === 0 ? '★ SHOOT ★' : 'IN NEZ'; cueCol = '#7dff8a'; }
      else if (dlz.inMax) { cueTxt = 'IN RANGE'; cueCol = '#ffd24a'; }
      txtFit(ctx, cueTxt, dlzX + 34, dlzY + dlzH + 14, 78, cueCol, 'center', 10, 8);
    }
  }

  // (B) ALT 테이프 AGL/VS 박스 하단: 비행 중 아군 AAM TTI / 피트불(ACT/PIT) / 수동 STT NOW 타이머
  if (typeof getPlayerActiveAamTimers === 'function') {
    const timers = getPlayerActiveAamTimers(W, P);
    W._hasDlzTtiPanel = timers.length > 0;
    if (timers.length > 0) {
      const tw = 166;
      const tx = Math.min(VW - tw - 12, rx - 12);
      const ty0 = subY + 40;
      timers.forEach((t, i) => {
        const ty = ty0 + i * 24;
        const flashStt = t.sttNow && (((W.t * 8) | 0) % 2 === 0);
        const col = t.sttNow ? (flashStt ? '#ff3a4a' : '#ffd24a') : t.isPit ? '#7dff8a' : t.isArh ? '#55d8ff' : '#ffea55';
        const bg = t.sttNow ? 'rgba(54, 14, 14, 0.88)' : 'rgba(6, 18, 16, 0.84)';
        drawChamferBox(ctx, tx, ty, tw, 21, bg, col, 4, 1.4);
        let lbl;
        if (t.sttNow) lbl = `${t.name} [STT NOW!] ${t.tti.toFixed(0)}s`;
        else if (t.isArh && t.isPit) lbl = `${t.name} PIT · TTI ${t.tti.toFixed(0)}s`;
        else if (t.isArh) lbl = `${t.name} ACT ${t.actSec.toFixed(0)}s · TTI ${t.tti.toFixed(0)}s`;
        else lbl = `${t.name} ${t.manualSarh ? 'TWS' : t.seek} · TTI ${t.tti.toFixed(0)}s`;
        txtFit(ctx, lbl, tx + 8, ty + 14, tw - 16, col, 'left', 10.5, 8.5);
      });
    }
  }
}

// 2-c) 3단계 조종사 G-LOC (시야 암전 / 레드아웃 / 일시적 조종불능 회복 연출)
function drawGlocOverlay(ctx, W) {
  const P = W && W.player;
  if (!P || !P.alive) return;
  const strain = clamp(P.gStrain || 0, 0, 1);
  const neg = clamp(P.negStrain || 0, 0, 1);
  const locT = P.gLocT || 0;
  if (strain <= 0.08 && neg <= 0.12 && locT <= 0) return;

  ctx.save();
  const cx = VW / 2, cy = VH / 2;
  const outerR = Math.hypot(cx, cy);

  if (locT > 0) {
    // 3단계: 완전 블랙아웃 (일시적 조종 불능 + 1G 자동 회복 중)
    const blackoutAlpha = clamp(0.86 + Math.min(0.11, locT * 0.12), 0.72, 0.97);
    ctx.fillStyle = `rgba(2, 4, 6, ${blackoutAlpha})`;
    ctx.fillRect(0, 0, VW, VH);

    const pulse = 0.65 + 0.35 * Math.sin(W.t * 10);
    ctx.globalAlpha = pulse;
    txt(ctx, 'G-LOC // PILOT UNCONSCIOUS', cx, cy - 18, '#ff4a5a', 'center', 22);
    ctx.globalAlpha = 1;
    txt(ctx, `AUTO-UNLOADING TO 1G — RECOVERING (${locT.toFixed(1)}s)`, cx, cy + 12, '#d6f0e4', 'center', 13);

    const barW = 240, barH = 6;
    const prog = clamp(1 - locT / 2.4, 0, 1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(cx - barW / 2, cy + 28, barW, barH);
    ctx.fillStyle = '#55d8ff';
    ctx.fillRect(cx - barW / 2, cy + 28, barW * prog, barH);
  } else {
    // 1~2단계: 양(+)G 터널 시야 암전 또는 음(-)G 레드아웃 비네팅
    if (strain > 0.08) {
      const k = clamp((strain - 0.08) / 0.92, 0, 1);
      const innerR = outerR * clamp(0.68 - k * 0.56, 0.08, 0.70);
      const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      g.addColorStop(0, `rgba(0, 0, 0, ${(k * k * 0.32).toFixed(3)})`);
      g.addColorStop(0.62, `rgba(0, 0, 0, ${(k * 0.68).toFixed(3)})`);
      g.addColorStop(1, `rgba(0, 0, 0, ${clamp(k * 0.95, 0, 0.95).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
    }
    if (neg > 0.12) {
      const k = clamp((neg - 0.12) / 0.88, 0, 1);
      const innerR = outerR * clamp(0.66 - k * 0.44, 0.18, 0.68);
      const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      g.addColorStop(0, `rgba(170, 12, 16, ${(k * 0.18).toFixed(3)})`);
      g.addColorStop(1, `rgba(185, 16, 20, ${clamp(k * 0.78, 0, 0.78).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
    }
  }
  ctx.restore();
}

// 3) 보스 체력 게이지 바 (중앙 상단 방위각 테이프 아래: 미션 5 에이스 / 미션 5.5 X-40 / 미션 6 AAS / 미션 7 알리콘)
function drawBossStatusBar(ctx, W) {
  const cx = VW / 2, by = 68, bw = 430, bh = 32;
  let drawnH = 0;

  if (W.mission === 6 && W.phase === 'ACE' && W.aceKey) {
    const ace = W.escorts.find((e) => e.alive && e.ace === W.aceKey);
    if (!ace) return 72;
    const frac = clamp(ace.hp / (ace.hpMax || 150), 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(20, 8, 10, 0.86)', '#ff4a4a', 7, 1.8);
    txtFit(ctx, `★ ACE TARGET: ${ace.callsign}`, cx - bw / 2 + 12, by + 13, bw - 130, '#ff8a8a', 'left', 12, 9);
    txtFit(ctx, `${Math.ceil(ace.hp)} / ${ace.hpMax} HP`, cx + bw / 2 - 12, by + 13, 106, '#fff', 'right', 12, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
    ctx.fillStyle = '#ff3a4a'; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    drawnH = bh;
  } else if (W.mission === 6.5) {
    const x40 = W.escorts.find((e) => e.alive && e.isX40);
    if (!x40) return 72;
    const hpFrac = clamp(x40.hp / (x40.hpMax || 400), 0, 1);
    const gFrac = clamp((x40.gLimit - 10) / 50, 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, 42, 'rgba(22, 8, 14, 0.88)', '#ff3a5a', 7, 1.8);
    txtFit(ctx, `★ MOON 11 [X-40 NIGHTMARE]`, cx - bw / 2 + 12, by + 14, bw - 190, '#ff6a7a', 'left', 12, 9);
    txtFit(ctx, `HP ${Math.ceil(x40.hp)}/${x40.hpMax}  |  ENSI ${x40.gLimit.toFixed(0)}G`, cx + bw / 2 - 12, by + 14, 166, '#fff', 'right', 12, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 19, bw - 24, 7);
    ctx.fillStyle = '#ff3a4a'; ctx.fillRect(cx - bw / 2 + 12, by + 19, (bw - 24) * hpFrac, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 30, bw - 24, 5);
    ctx.fillStyle = '#55d8ff'; ctx.fillRect(cx - bw / 2 + 12, by + 30, (bw - 24) * gFrac, 5);
    drawnH = 42;
  } else if (W.mission === 7 && W.aas && W.aas.alive) {
    const aas = W.aas;
    const core = aas.parts.find((p) => p.partType === 'bellyCore');
    const props = aas.parts.filter((p) => p.partType === 'mainProp' || p.partType === 'subProp');
    const aliveProps = props.filter((p) => p.alive || p.regenTimer > 0).length;
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(12, 18, 28, 0.88)', core && core.alive ? '#ff3a5a' : '#5cf', 7, 1.8);
    if (core && core.alive) {
      const frac = clamp(core.hp / core.hpMax, 0, 1);
      txtFit(ctx, `★ AAS VENTRAL CORE EXPOSED [OVERDRIVE]`, cx - bw / 2 + 12, by + 13, bw - 135, '#ff5a7a', 'left', 12, 8.5);
      txtFit(ctx, `${Math.ceil(core.hp)} / ${core.hpMax} HP`, cx + bw / 2 - 12, by + 13, 110, '#fff', 'right', 12, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
      ctx.fillStyle = '#ff2a55'; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    } else {
      const sumHp = props.reduce((s, p) => s + (p.alive ? p.hp : 0), 0);
      const maxHp = props.reduce((s, p) => s + p.hpMax, 0);
      const frac = clamp(sumHp / Math.max(1, maxHp), 0, 1);
      txtFit(ctx, `★ AERIAL ARSENAL SHIP [PROPELLERS ${aliveProps}/8]`, cx - bw / 2 + 12, by + 13, bw - 135, '#8de4ff', 'left', 12, 8.5);
      txtFit(ctx, `${Math.ceil(sumHp)} / ${maxHp} HP`, cx + bw / 2 - 12, by + 13, 110, '#fff', 'right', 12, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
      ctx.fillStyle = '#4ad2ff'; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    }
    drawnH = bh;
  } else if (W.mission === 8 && W.sub && W.sub.alive) {
    const sub = W.sub;
    let title, curHp, maxHp, barCol;
    if (sub.phase === 1 && !sub.detected) {
      const stationP = (W.patrols || []).filter((p) => p.alive && p.onStation).length;
      const totalP = (W.patrols || []).filter((p) => p.alive).length;
      const rate = (MISSION7.searchBaseShrink || 45) + stationP * (MISSION7.searchPatrolBonus || 105);
      title = `★ ASW SEARCH NET [반경 ${(sub.searchR / 1000).toFixed(1)}km · 초계기 ${totalP}/3기 · 축소 ${rate}m/s]`;
      curHp = Math.round(sub.searchR);
      maxHp = MISSION7.searchInitR || 16000;
      barCol = '#6ef2b8';
    } else if (sub.phase === 1) {
      title = '★ ALICORN [PHASE 1: SUBMERGED — TORPEDO / VL-ASROC]';
      curHp = sub.submergedHp; maxHp = sub.submergedHpMax; barCol = '#4ad2ff';
    } else if (sub.phase === 2) {
      const bals = sub.parts.filter((p) => p.partType === 'ballast');
      const leftB = bals.filter((p) => !p.destroyed).length;
      title = `★ ALICORN [PHASE 2: BALLAST TANKS ${leftB}/4 · ${sub.submerged ? 'DIVE ' + Math.ceil(sub.cycleTimer) + 's' : 'SURFACE ' + Math.ceil(sub.cycleTimer) + 's'}]`;
      curHp = bals.reduce((s, p) => s + (p.destroyed ? 0 : Math.max(0, p.hp)), 0);
      maxHp = bals.reduce((s, p) => s + p.hpMax, 0);
      barCol = '#ff9a3c';
    } else {
      const core = sub.parts.find((p) => p.partType === 'cannonCore');
      title = '★ ALICORN [PHASE 3: STRATEGIC RAIL CANNON CORE]';
      curHp = core ? Math.max(0, core.hp) : 0;
      maxHp = core ? core.hpMax : 4500;
      barCol = '#ff2a55';
    }
    const frac = clamp(curHp / Math.max(1, maxHp), 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(10, 18, 24, 0.88)', barCol, 7, 1.8);
    txtFit(ctx, title, cx - bw / 2 + 12, by + 13, bw - 130, barCol, 'left', 11, 8.5);
    txt(ctx, `${Math.ceil(curHp)} / ${maxHp} HP`, cx + bw / 2 - 12, by + 13, '#fff', 'right', 11);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
    ctx.fillStyle = barCol; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    drawnH = bh;
  } else if (W.mission === 9 && W.xanxus && W.xanxus.alive) {
    const xb = W.xanxus;
    const distLim = Math.max(0, (xb.pos[2] - MISSION8.finalLimitZ) / 1000).toFixed(1);
    let title, curHp, maxHp, barCol;
    if (xb.phase === 1) {
      const skLeft = xb.parts.filter((p) => p.partType === 'sideSkirt' && !p.destroyed).length;
      const trLeft = xb.parts.filter((p) => p.partType === 'auxTrack' && !p.destroyed).length;
      title = `★ XANXUS [P1: 스커트 ${skLeft}/4 · 보조궤도 ${trLeft}/8 · 저지선 ${distLim}km]`;
      const pool = xb.parts.filter((p) => p.partType === 'sideSkirt' || p.partType === 'auxTrack');
      curHp = pool.reduce((s, p) => s + (p.destroyed ? 0 : Math.max(0, p.hp)), 0);
      maxHp = pool.reduce((s, p) => s + p.hpMax, 0);
      barCol = '#ff9a3c';
    } else if (xb.phase === 2) {
      const pwPool = xb.parts.filter((p) => p.partType === 'primaryPower');
      const pwLeft = pwPool.filter((p) => !p.destroyed).length;
      title = `★ XANXUS [P2: 외부 1차 동력원 ${pwLeft}/2 (완충기 정지) · 저지선 ${distLim}km]`;
      curHp = pwPool.reduce((s, p) => s + (p.destroyed ? 0 : Math.max(0, p.hp)), 0);
      maxHp = pwPool.reduce((s, p) => s + (p.hpMax || 950), 0);
      barCol = '#ffd24a';
    } else {
      const thPool = xb.parts.filter((p) => p.partType === 'thruster' || p.partType === 'xanxusCore');
      const thLeft = xb.parts.filter((p) => p.partType === 'thruster' && !p.destroyed).length;
      title = `★ XANXUS [P3: 로켓 스러스터 ${thLeft}/2 & 원자로 코어 · 저지선 ${distLim}km]`;
      curHp = thPool.reduce((s, p) => s + (p.destroyed ? 0 : Math.max(0, p.hp)), 0);
      maxHp = thPool.reduce((s, p) => s + p.hpMax, 0);
      barCol = '#ff2a55';
    }
    const frac = clamp(curHp / Math.max(1, maxHp), 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(18, 16, 12, 0.88)', barCol, 7, 1.8);
    txtFit(ctx, title, cx - bw / 2 + 12, by + 13, bw - 130, barCol, 'left', 11, 8.5);
    txt(ctx, `${Math.ceil(curHp)} / ${maxHp} HP`, cx + bw / 2 - 12, by + 13, '#fff', 'right', 11);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
    ctx.fillStyle = barCol; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    drawnH = bh;
  } else if (W.mission === 13) {
    const boss = W.escorts.find((e) => e.alive && e.isAdfx02);
    if (!boss) return 72;
    const hpFrac = clamp(boss.hp / (boss.hpMax || 480), 0, 1);
    const pName = boss.adfxPhase === 1 ? 'PHASE 1: ZOI-TLS LASER' : boss.adfxPhase === 2 ? 'PHASE 2: MPBM ROCKET BURST' : 'PHASE 3: IEPWS [HEAD-ON ONLY]';
    const bCol = boss.adfxPhase === 1 ? '#ff3a5a' : boss.adfxPhase === 2 ? '#ff9a3c' : '#55d8ff';
    const v2Sec = Math.max(0, Math.ceil(W.v2Timer || 0));
    const v2Str = `${Math.floor(v2Sec / 60)}:${String(v2Sec % 60).padStart(2, '0')}`;
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh + 10, 'rgba(18, 12, 16, 0.88)', bCol, 7, 1.8);
    txtFit(ctx, `★ SOLO WING 'PIXY' [ADFX-02] — ${pName}`, cx - bw / 2 + 12, by + 14, bw - 175, bCol, 'left', 11, 8.5);
    txt(ctx, `HP ${Math.ceil(boss.hp)}/${boss.hpMax}  |  V2 T-${v2Str}`, cx + bw / 2 - 12, by + 14, v2Sec <= 60 ? '#ff3a3a' : '#fff', 'right', 11);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 20, bw - 24, 8);
    ctx.fillStyle = bCol; ctx.fillRect(cx - bw / 2 + 12, by + 20, (bw - 24) * hpFrac, 8);
    drawnH = bh + 10;
  } else if (W.mission === 12 && W.stonehenge && W.stonehenge.alive) {
    const sh = W.stonehenge;
    const stacks = sh.stackCount || 0;
    const dest = sh.destroyedCount || 0;
    const dis = Math.max(0, stacks - dest);
    const barCol = W.aquilaSpawned ? '#ff4a5a' : '#ff9a3c';
    const title = `★ STONEHENGE NETWORK [무력화/파괴 ${stacks}/7 스택 · 완파 ${dest} · 일시정지 ${dis}]`;
    const frac = clamp(stacks / 7, 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(18, 14, 12, 0.88)', barCol, 7, 1.8);
    txtFit(ctx, title, cx - bw / 2 + 12, by + 13, bw - 130, barCol, 'left', 11, 8.5);
    txt(ctx, `${stacks} / 7 STACKS`, cx + bw / 2 - 12, by + 13, '#fff', 'right', 11);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
    ctx.fillStyle = barCol; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    drawnH = bh;
  } else if (W.mission === 10 && W.chandelier && W.chandelier.alive) {
    const ch = W.chandelier;
    let title, curHp, maxHp, barCol;
    if (ch.phase === 1) {
      const cPool = ch.parts.filter((p) => p.partType === 'coolingUnit');
      const cLeft = cPool.filter((p) => !p.destroyed && p.alive).length;
      const covLeft = ch.parts.filter((p) => p.partType === 'coolingCover' && !p.destroyed && p.alive).length;
      title = `★ CHANDELIER [P1: 주 냉각장치 ${cLeft}/10 (상부커버 ${covLeft}/6)]`;
      curHp = cPool.reduce((s, p) => s + (p.destroyed ? 0 : Math.max(0, p.hp)), 0);
      maxHp = cPool.reduce((s, p) => s + p.hpMax, 0);
      barCol = '#55d8ff';
    } else if (ch.phase === 2) {
      const bp = ch.parts.find((p) => p.partType === 'backupCooling');
      title = `★ CHANDELIER [P2: 하부 통로 예비 냉각장치 (통로 진입 후 직진 탈출)]`;
      curHp = bp && !bp.destroyed ? Math.max(0, bp.hp) : 0;
      maxHp = bp ? bp.hpMax : 1100;
      barCol = '#ff9a3c';
    } else {
      const cp = ch.parts.find((p) => p.partType === 'barrelCore');
      title = `★ CHANDELIER [P3: 개방된 주포신 배럴 내부 중심 코어]`;
      curHp = cp && !cp.destroyed ? Math.max(0, cp.hp) : 0;
      maxHp = cp ? cp.hpMax : 1800;
      barCol = '#ff2a55';
    }
    const frac = clamp(curHp / Math.max(1, maxHp), 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(10, 18, 26, 0.88)', barCol, 7, 1.8);
    txtFit(ctx, title, cx - bw / 2 + 12, by + 13, bw - 130, barCol, 'left', 11, 8.5);
    txt(ctx, `${Math.ceil(curHp)} / ${maxHp} HP`, cx + bw / 2 - 12, by + 13, '#fff', 'right', 11);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
    ctx.fillStyle = barCol; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    drawnH = bh;
  }
  return drawnH > 0 ? (by + drawnH + 8) : 72;
}

// 4) 좌상단 택티컬 미션 브리프 카드 + 우상단 난이도·체크포인트·센서 상태 배지
function drawTopTacticalHeader(ctx, W, P) {
  const alive = W.bombers.filter((b) => b.alive).length, esc = W.escorts.filter((e) => e.alive).length;
  const ph = { TAKEOFF: 'TAKEOFF', INTERCEPT: 'INTERCEPT', STRIKE: 'SEAD STRIKE', LANDING: 'APPROACH', CANYON: 'CANYON RUN', RETREAT: 'RETREAT', COMBAT: 'AIR COMBAT', ACE: 'ACE DUEL', AAS_RAID: 'AAS INTERCEPT', SUB_HUNT: 'ASW HUNT', SUB_SURFACE: 'BALLAST STRIKE', SUB_CANNON: 'RAILGUN CORE', CLEAR: 'MISSION CLEAR' }[W.phase] || W.phase;

  let mTitle = `${typeof getMissionFullTitleCode === 'function' ? getMissionFullTitleCode(W.mission) : 'MISSION ' + W.mission} // ${ph}`;
  let line1 = '', line2 = '', accent = '#7dff8a';

  if (W.isTraining) {
    const tc = W.trainingCourse || {};
    const stepTot = (tc.steps && tc.steps.length) || 1;
    const stepCur = Math.min(stepTot, (W.trainingStep || 0) + 1);
    accent = tc.isBfmCourse ? '#6ef5c8' : '#7dff8a';
    const shortMap = {
      T0_BFM_ENERGY: 'BFM 에너지전 실습',
      T0_BFM_OFFENSE: 'BFM 공격 기동 실습',
      T0_BFM_DEFENSE: 'BFM 방어 기동 실습',
      T2_AG_SEAD: '공대지 정밀 타격 & SEAD',
      T3_ASHM_FLEET: '대함 살보 & SM-2ER 회피',
      T4_MULTI_BVR: '다중 표적 TWS / BVR',
      T5_CANYON_BOMB: '협곡 고도제한 & 정밀 폭격',
      TS_STEALTH: '스텔스 & IRST 특별 훈련',
    };
    mTitle = `TRAINING // ${shortMap[W.trainingKey] || tc.title || 'TACTICAL DRILL'}`;
    if (tc.isBfmCourse) {
      const dr = (W.escorts || []).find((e) => e.alive && e.isBfmDrone);
      const dStr = dr ? `표적기 ${(V.dist(dr.pos, P.pos) / 1000).toFixed(2)}km` : '표적기 대기';
      line1 = `STEP ${stepCur}/${stepTot}  ·  ${dStr}  ·  속도 ${Math.round(V.len(P.vel) * 1.94384)}kt  ·  G ${(P.G || 1).toFixed(1)}`;
      line2 = '비무장 실습 공역  ·  F7: 현재 단계 리셋  ·  Backspace: 격납고';
    } else if (W.trainingKey === 'T2_AG_SEAD') {
      const remG = W.ground.filter((g) => g.alive).length;
      const s6Cnt = typeof getSlotWeaponEntries === 'function' ? getSlotWeaponEntries(P, 6).length : 0;
      line1 = `STEP ${stepCur}/${stepTot}  ·  잔여 훈련 표적 ${remG}기  ·  KILLS ${W.kills}`;
      line2 = s6Cnt > 1
        ? '무적 · 탄약 자동보충  |  6번 재입력: AGM-65 ↔ Kh-31P 전환'
        : '무적 · 탄약 자동보충  |  Backspace: 격납고 복귀';
    } else if (W.trainingKey === 'T5_CANYON_BOMB') {
      const agl = Math.max(0, Math.round(P.pos[1] - MISSION4.floorH));
      line1 = `STEP ${stepCur}/${stepTot}  ·  협곡 고도 AGL ${agl}m / 제한 ${MISSION4.limitAGL}m`;
      line2 = '무적 · 아군 전차 오폭 시 자동 리셋  |  Backspace: 격납고';
    } else {
      const remTargets = W.ground.filter((g) => g.alive).length + W.bombers.filter((b) => b.alive).length + W.escorts.filter((e) => e.alive).length;
      line1 = `STEP ${stepCur}/${stepTot}  ·  잔여 훈련 표적 ${remTargets}기  ·  KILLS ${W.kills}`;
      line2 = '무적 · 탄약/연료 자동보충  |  Backspace: 격납고 복귀';
    }
  } else if (W.mission === 1) {
    const wv = W.wave || 1, wb = W.bombers.filter((b) => (b.wave || 1) === wv).length;
    line1 = `WAVE ${wv}/${W.waveMax || 1}  ·  ${wv === 3 ? '초음속 폭격기' : '폭격기'} ${alive}/${wb}  ·  호위기 ${esc}기  ·  KILLS ${W.kills}`;
    const bd = (Math.hypot(P.pos[0], P.pos[2]) / 1000).toFixed(1);
    line2 = `기지 거리: ${bd}km (착륙 시 무장·연료 재보급)`;
  } else if (W.mission === 2) {
    const samA = W.ground.filter((g) => g.kind === 'sam' && g.alive).length, samT = W.ground.filter((g) => g.kind === 'sam').length;
    const aagA = W.ground.filter((g) => g.kind === 'aag' && g.alive).length, aagT = W.ground.filter((g) => g.kind === 'aag').length;
    line1 = `SAM 포대 ${samA}/${samT}  ·  AAG 대공포 ${aagA}/${aagT}  ·  적 요격기 ${esc}기  ·  KILLS ${W.kills}`;
    const bd = (Math.hypot(P.pos[0], P.pos[2]) / 1000).toFixed(1);
    line2 = `기지 거리: ${bd}km (무장 소진 시 기지 착륙 재보급)`;
  } else if (W.mission === 3) {
    const heavyAlive = W.ground.filter((g) => g.alive && g.armorClass === 'HEAVY').length;
    const lightAlive = W.ground.filter((g) => g.alive && g.armorClass !== 'HEAVY').length;
    const totalAlive = heavyAlive + lightAlive;
    accent = '#ff9a3c';
    mTitle = `M3 // OPERATION IRON RAIN (지상군 총력 섬멸 · 공중적기 0)`;
    line1 = `잔여 지상군 ${totalAlive}/${W.m10TotalTargets || W.ground.length}기  [중장갑(HEAT+): ${heavyAlive}  ·  경장갑(HE+): ${lightAlive}]`;
    const rDist = ((P.pos[2] - MISSION10_GROUND.resupplyLineZ) / 1000).toFixed(1);
    line2 = `남쪽 공중 재보급 라인(${rDist}km) 또는 활주로 착륙 보급  |  KILLS ${W.kills}`;
  } else if (W.mission === 4) {
    const cvnOk = W.ground.some((g) => g.kind === 'ship' && g.shipType === 'cvn' && g.alive);
    const shA = W.ground.filter((g) => g.kind === 'ship' && g.alive).length, shT = W.ground.filter((g) => g.kind === 'ship').length;
    accent = W.fleetAlert ? '#fa4' : '#7dff8a';
    line1 = `적 함선 ${shA}/${shT}척  ·  함재기 ${esc}기  ·  ${W.fleetAlert ? (cvnOk ? '방공망 가동 (증원 ' + Math.ceil(W.fleetReinfT) + 's)' : '방공망 가동 (항모 격침)') : '방공망 대기 (30km 경고)'}`;
    const rDist = ((P.pos[2] - MISSION3_FLEET.resupplyLineZ) / 1000).toFixed(1);
    line2 = `남쪽 공중 재보급 라인: ${rDist}km${W.airResupplyCd > 0 ? ' (쿨다운 ' + Math.ceil(W.airResupplyCd) + 's)' : ' (통과 시 즉시 재보급)'}`;
  } else if (W.mission === 5) {
    line1 = `주 목표 적기 ${W.escorts.filter((e) => e.alive && e.m3tgt).length}/${W.escorts.filter((e) => e.m3tgt).length}기  ·  추격기 ${W.escorts.filter((e) => e.alive && e.pursuer).length}기  ·  KILLS ${W.kills}`;
    const bd = (Math.hypot(P.pos[0], P.pos[2]) / 1000).toFixed(1);
    line2 = W.phase === 'RETREAT' ? '서쪽 RETREAT 지점으로 신속히 이탈하라!' : `전장 이탈 거리: ${bd}km`;
  } else if (W.mission === 5.5) {
    const alv = (W.m45 && W.m45.alertLevel) || 0;
    const salvoMul = alv > 0 ? Math.pow(2, alv - 1) : 1;
    accent = alv > 0 ? '#ff6a5a' : '#7dff8a';
    mTitle = `CLASSIFIED M5.5 // ${W.phase}`;
    line1 = `경보 LV.${alv} (SAM x${salvoMul}배)  ·  추격기 ${esc}기  ·  EAM 인증실패 ${(P.pal && P.pal.failCount) || 0}/3`;
    const dTgt = W.silo ? (V.dist(P.pos, W.silo.pos) / 1000).toFixed(1) : '0.0';
    line2 = W.phase === 'RTB' || W.phase === 'ABORT_RTB'
      ? `모함 엔터프라이즈 거리: ${(V.dist(P.pos, MISSION45.carrierPos) / 1000).toFixed(1)}km (기어 내려 착함)`
      : `목표 복합단지 거리: ${dTgt}km (M키: 17.5km 레이더 스캔 맵)`;
  } else if (W.mission === 6) {
    const sd = W.silo ? (V.dist(P.pos, W.silo.pos) / 1000).toFixed(1) : '0.0';
    const agl = (P.pos[1] - MISSION4.floorH).toFixed(0);
    line1 = `SILO ${W.silo && W.silo.alive ? Math.max(0, Math.round(W.silo.hp / W.silo.hpMax * 100)) + '%' : 'DESTROYED'}  ·  SAM ${W.ground.filter((g) => g.kind === 'sam' && g.alive).length}/2  ·  AAG ${W.ground.filter((g) => g.kind === 'aag' && g.alive).length}/2  ·  KILLS ${W.kills}`;
    if (W.phase === 'CANYON') {
      line2 = `사일로 ${sd}km  ·  협곡 고도 ${agl}m / 제한 ${MISSION4.limitAGL}m`;
    } else if (W.phase === 'ACE' && W.aceKey === 'su57' && W.icbmTimer != null) {
      const rem = Math.max(0, W.icbmTimer);
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = (rem % 60).toFixed(1).padStart(4, '0');
      accent = '#ff4a4a';
      line2 = `☢ R-36 ICBM 대기권 재진입까지 T-${mm}:${ss} (Su-57 격추 필수!)`;
    } else if (W.phase === 'ACE' && W.aceKey) {
      const escZ = MISSION4.aceEscapeZ != null ? MISSION4.aceEscapeZ : (MISSION4.entryDist - 300 - 15000);
      const distKm = Math.max(0, (P.pos[2] - escZ) / 1000).toFixed(1);
      line2 = `남쪽 아군 방공포대 안전선: ${distKm}km (도달 시 에이스 도주 클리어)`;
    } else {
      line2 = `협곡 고도제한 해제 — 남쪽 입구 밖으로 이탈하라!`;
    }
  } else if (W.mission === 6.5) {
    const x40 = W.escorts.find((e) => e.alive && e.isX40);
    const uavs = W.escorts.filter((e) => e.alive && e.isUav).length;
    accent = '#ff5a5a';
    if (W.phase === 'M55_APPROACH' && W.m55NavPt) {
      const dk = (Math.hypot(P.pos[0] - W.m55NavPt[0], P.pos[2] - W.m55NavPt[2]) / 1000).toFixed(1);
      line1 = `기지 상공 미확인 실험기까지 남은 거리: ${dk}km`;
      line2 = `남쪽 기지 상공 도달 시 자동 공중 재보급 및 결전 돌입`;
    } else if (x40) {
      const rgTxt = x40.rg && x40.rg.state === 'CHARGE' ? `CHARGING ${x40.rg.timer.toFixed(1)}s` : (x40.rg && x40.rg.cd > 0 ? `COOL ${Math.ceil(x40.rg.cd)}s` : 'READY');
      line1 = `MOON 11 [X-40]  ·  ENSI 한계 ${x40.gLimit.toFixed(1)}G/60G  ·  EML ${rgTxt}  ·  UAV ${uavs}기`;
      line2 = `관제: AWACS ${W.m55Awacs || '플라스크'}  |  급기동을 강요해 ENSI 과부하를 유발하라`;
    }
  } else if (W.mission === 7 && W.aas) {
    const mp = W.aas.parts.filter((p) => p.partType === 'mainProp' && (p.alive || p.regenTimer > 0)).length;
    const sp = W.aas.parts.filter((p) => p.partType === 'subProp' && p.alive).length;
    const uavCnt = W.escorts.filter((e) => e.alive && e.isM6Uav).length;
    const nextW = (W.m6WaveIdx || 0) < 7 ? `아군 증원 ${W.m6WaveIdx || 0}/7 (${Math.max(0, Math.ceil(((W.m6WaveIdx || 0) + 1) * MISSION6.reinforceInterval - (W.m6Elapsed || 0)))}s)` : '7개 편대 전원 집결!';
    line1 = `주 프로펠러 ${mp}/2 · 보조 ${sp}/6 · MQ-101 ${uavCnt}기 · ${nextW}`;
    const rDist = ((P.pos[2] - MISSION6.resupplyLineZ) / 1000).toFixed(1);
    line2 = `관제: AWACS ${W.m55Awacs || '플라스크'}  |  다음 MQ-101: ${Math.max(0, Math.ceil(W.aas.uavTimer || 0))}s  |  재보급선: ${rDist}km`;
  } else if (W.mission === 8 && W.sub) {
    const sub = W.sub;
    const balLeft = sub.parts.filter((p) => p.partType === 'ballast' && !p.destroyed).length;
    const wpnLeft = sub.parts.filter((p) => p.partType === 'subWpn' && p.alive).length;
    const patrolCnt = (W.patrols || []).filter((p) => p.alive).length;
    accent = sub.phase === 3 ? '#ff4a6a' : !sub.detected ? '#6ef2b8' : '#7dff8a';
    line1 = !sub.detected
      ? `탐색반경 ${(sub.searchR / 1000).toFixed(1)}km  ·  초계기 ${patrolCnt}/3기  ·  적 무인기 ${esc}기  ·  L키:자기탐색`
      : `PHASE ${sub.phase}/3  ·  밸러스트 ${balLeft}/4  ·  방공무장 ${wpnLeft}기  ·  라팔/SLUAV ${esc}기`;
    const canC = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(P.ac);
    const dAb = (Math.hypot(P.pos[0] - MISSION7.airbasePos[0], P.pos[2] - MISSION7.airbasePos[2]) / 1000).toFixed(1);
    let cvInfo = '';
    if (canC) {
      if (W.carrier && W.carrier.alive) {
        const dCv = (Math.hypot(P.pos[0] - W.carrier.pos[0], P.pos[2] - W.carrier.pos[2]) / 1000).toFixed(1);
        const cPct = Math.max(1, Math.round((W.carrier.hp / W.carrier.hpMax) * 100));
        cvInfo = ` / 항모(${dCv}km·HP ${cPct}%)`;
      } else {
        cvInfo = ' / [항모 격침됨]';
      }
    }
    line2 = `재보급: 남서 기지(${dAb}km)${cvInfo}  |  라팔 발함: ${sub.submerged ? '잠항중' : Math.ceil(sub.rafaleTimer) + 's'}`;
  } else if (W.mission === 9) {
    const xb = W.xanxus;
    const dBase = (Math.hypot(P.pos[0], P.pos[2]) / 1000).toFixed(1);
    if (xb && xb.alive) {
      const distLim = Math.max(0, (xb.pos[2] - MISSION8.finalLimitZ) / 1000).toFixed(1);
      const skLeft = xb.parts.filter((p) => p.partType === 'sideSkirt' && !p.destroyed).length;
      const trLeft = xb.parts.filter((p) => p.partType === 'auxTrack' && !p.destroyed).length;
      const thLeft = xb.parts.filter((p) => p.partType === 'thruster' && !p.destroyed).length;
      accent = xb.phase === 3 ? '#ff3a5a' : '#ff9a3c';
      mTitle = `SP3 // OPERATION IRON TOMB — XANXUS [PHASE ${xb.phase}/3]`;
      line1 = xb.phase === 1
        ? `사이드 스커트 ${skLeft}/4 (폭탄·AGM 타격)  ·  보조 궤도 ${trLeft}/8  ·  저지선까지 ${distLim}km`
        : xb.phase === 2
          ? `외부 노출 1차 동력원 ${xb.parts.filter((p) => p.partType === 'primaryPower' && !p.destroyed).length}/2 타격 (완충기 정지 목표)  ·  저지선까지 ${distLim}km`
          : `로켓 스러스터 ${thLeft}/2 & 중앙 원자로 코어 타격  ·  저지선까지 ${distLim}km`;
      line2 = `남쪽 기지 활주로(${dBase}km, 착륙 재보급·수리 가능)  |  3연장 주포(2°/s · 20m 근접신관 주의)`;
    } else {
      accent = '#7dff8a';
      mTitle = 'SP3 // XANXUS CAPSIZED — SPECIAL MISSION CLEAR!';
      line1 = '타르판급 육상전함 1번함 잔자스 전복 및 완전 무력화 확인';
      line2 = '';
    }
  } else if (W.mission === 13) {
    const boss = W.escorts.find((e) => e.alive && e.isAdfx02);
    const v2Sec = Math.max(0, Math.ceil(W.v2Timer || 0));
    const v2Str = `${Math.floor(v2Sec / 60)}:${String(v2Sec % 60).padStart(2, '0')}`;
    mTitle = `SP6 // AVALON DAM DUEL — V2 RE-ENTRY T-${v2Str}`;
    accent = v2Sec <= 60 ? '#ff3a3a' : '#ffd24a';
    if (boss) {
      const dKm = (V.dist(boss.pos, P.pos) / 1000).toFixed(1);
      const pDesc = boss.adfxPhase === 1 ? '1페이즈 [휘두르는 TLS 레이저 회피]' : boss.adfxPhase === 2 ? '2페이즈 [무유도 MPBM 340m 화염폭풍 회피]' : '3페이즈 [후방 락온 봉인 · 정면 헤드온 결투!]';
      line1 = `타겟: SOLO WING PIXY (${dKm}km)  ·  ${pDesc}  ·  관제: AWACS 이글 아이`;
    } else {
      line1 = 'ADFX-02 격추 및 V2 데이터링크 차단 완료!';
    }
  } else if (W.mission === 12) {
    const sh = W.stonehenge;
    const distKm = (Math.hypot(P.pos[0] - MISSION12.centerPos[0], P.pos[2] - MISSION12.centerPos[2]) / 1000).toFixed(1);
    const agl = Math.max(0, P.pos[1] - terrainH(P.pos[0], P.pos[2])).toFixed(0);
    const rDist = ((P.pos[2] - MISSION12.resupplyLineZ) / 1000).toFixed(1);
    accent = !W.shZoneOpened ? (W.shAltBreachT > 0 ? '#ff3333' : '#ffd24a') : (W.aquilaSpawned ? '#ff5a5a' : '#ff9a3c');
    mTitle = `SP5 // STONEHENGE ASSAULT (${!W.shZoneOpened ? 'LOW-ALT INFILTRATION' : '1200MM ENGAGEMENT'})`;
    const aqAlive = W.escorts.filter((e) => e.alive && e.isAquila);
    if (aqAlive.length > 0) {
      const minAqD = Math.min(...aqAlive.map((e) => Math.hypot(e.pos[0] - MISSION12.centerPos[0], e.pos[2] - MISSION12.centerPos[2]) / 1000)).toFixed(1);
      line1 = `스택 ${sh ? sh.stackCount : 0}/7  ·  아퀼라 편대(Su-35S x${aqAlive.length}) 중심거리 ${minAqD}km ${W.aquilaEntered30km ? '[30KM 내 진입: 1기 격추 시 클리어!]' : '[30km 진입 전 7스택 달성!]'}`;
    } else {
      line1 = `스택 ${sh ? sh.stackCount : 0}/7 (완파 ${sh ? sh.destroyedCount : 0})  ·  중심거리 ${distKm}km  ·  ${!W.shZoneOpened ? '고도 ' + agl + 'm / 제한 600m' : '고도제한 해제'}`;
    }
    line2 = `좌측 적색전원(즉시 1분정지) · 우측 청색냉각(차탄후 2분정지)  |  보급선 ${rDist}km`;
  } else if (W.mission === 10) {
    const ch = W.chandelier;
    const rDist = ((P.pos[2] - MISSION9.resupplyLineZ) / 1000).toFixed(1);
    if (ch && ch.alive) {
      const cLeft = ch.parts.filter((p) => p.partType === 'coolingUnit' && !p.destroyed && p.alive).length;
      const covLeft = ch.parts.filter((p) => p.partType === 'coolingCover' && !p.destroyed && p.alive).length;
      accent = ch.phase === 3 ? '#ff2a55' : ch.phase === 2 ? '#ff9a3c' : '#55d8ff';
      mTitle = `SP4 // CHANDELIER FORTRESS [PHASE ${ch.phase}/3]`;
      line1 = ch.phase === 1
        ? `주 냉각장치 ${cLeft}/10 (상부커버 ${covLeft}/6)  ·  저연사 대공포 ${ch.parts.filter((p) => p.partType === 'chandAag' && p.alive).length}문`
        : ch.phase === 2
          ? `하부 탄두 운반 통로(고도 12~72m) 진입 → 예비 냉각장치 파괴 후 북쪽 직진 탈출`
          : `개방된 상부 주포신 배럴(고도 82~160m) 진입 → 포신 내부 중심 코어 타격!`;
      line2 = `남쪽 공중 보급·완전수리 라인(${rDist}km, 통과 시 조종석 포함 100% 수리${W.airResupplyCd > 0 ? ' · 쿨 ' + Math.ceil(W.airResupplyCd) + 's' : ''})`;
    } else {
      accent = '#7dff8a';
      mTitle = 'SP4 // CHANDELIER DESTROYED — SPECIAL MISSION CLEAR!';
      line1 = '초대형 레일건 포대 샹들리에 내부 코어 유폭 및 완전 붕괴 확인';
      line2 = '';
    }
  } else if (W.mission === 11) {
    const gAlive = W.ground.filter((g) => g.alive).length;
    accent = '#5cf';
    mTitle = `ARENA // ${W.arenaModeName || 'FREE'}${W.arenaMode === 'WAVE' ? ' WAVE ' + (W.arenaWave || 1) : ''}`;
    line1 = `적기 ${esc + alive}기  ·  지상/함선 ${gAlive}기  ·  KILLS ${W.kills}`;
    line2 = `[F7] 리스폰·보급  [F8] 무한탄약:${W.arenaInfAmmo ? 'ON' : 'OFF'}  [F9] 무적:${W.god ? 'ON' : 'OFF'}  [BS] 격납고`;
  }

  // 좌상단 미션 카드 렌더링 (HUD 간소화 시 2줄 컴팩트 표시)
  const hudCompact = !!(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.hudCompact);
  const cardW = Math.min(430, Math.floor(VW * 0.34));
  const cardH = (hudCompact || !line2) ? 48 : 64;
  drawChamferBox(ctx, 16, 14, cardW, cardH, 'rgba(6, 18, 14, 0.78)', accent, 8, 1.6);
  ctx.fillStyle = accent;
  ctx.fillRect(16, 14, 4, cardH);
  txtFit(ctx, mTitle, 28, 32, cardW - 20, accent, 'left', 13, 9.5);
  txtFit(ctx, line1, 28, 51, cardW - 20, '#e8f6ee', 'left', 12, 9);
  if (line2 && !hudCompact) txtFit(ctx, line2, 28, 69, cardW - 20, '#8de4ff', 'left', 11, 8.5);

  // 우상단 난이도 · 센서 · 기상/시각 · 체크포인트 카드 (PIP 카메라가 없을 때만 우상단에 표시, PIP 작동 시 좌상단 미션 카드 아래로 자동 이동)
  const pipActive = (W.guidedMissile && W.guidedMissile.alive) || (W.kh29Guide && W.kh29Guide.alive) || (P.ac && P.ac.hasTgp && (P.wsel === 5 || P.wsel === 6));
  const hasCp = !!(W.checkpoint && W.checkpoint.saved);
  const badgeW = 264, badgeH = (hudCompact ? 40 : 56) + (hasCp ? 16 : 0);
  const bx = pipActive ? 16 : (VW - badgeW - 16);
  const by = pipActive ? (14 + cardH + 6) : 14;
  const diffBadgeCol = { EASY: '#6cf', NORMAL: '#7dff8a', HARD: '#fa4', ACE: '#ff5a5a', APEX: '#e066ff', OMEGA: '#ff3399' }[DIFF.name] || '#7dff8a';
  drawChamferBox(ctx, bx, by, badgeW, badgeH, 'rgba(6, 18, 14, 0.78)', DIFF.omegaAi ? 'rgba(255, 51, 153, 0.65)' : 'rgba(125, 255, 138, 0.45)', 7, 1.4);
  const diffTag = DIFF.omegaAi
    ? ' [TAC CMD]'
    : (DIFF.apexAi ? ' [ADAPTIVE]' : DIFF.aceBfm ? ' [BFM]' : '');
  txtFit(ctx, `DIFF: ${DIFF.name}${diffTag}`, bx + 12, by + 17, badgeW * 0.60, diffBadgeCol, 'left', 12, 8.5);
  const R = P.radar;
  const senStr = P.ac.noRadar ? 'VISUAL' : R.sensor === 'IRST' ? 'IRST' : R.sensor === 'OFF' ? 'EMCON OFF' : `RADAR ${R.mode}`;
  const senCol = R.sensor === 'IRST' ? '#fa5' : R.sensor === 'OFF' ? '#aaa' : '#7dff8a';
  txtFit(ctx, senStr, bx + badgeW - 12, by + 17, badgeW * 0.36, senCol, 'right', 12, 9);
  txtFit(ctx, `SCORE / KILLS: ${W.kills}`, bx + 12, by + 33, badgeW - 24, '#cfe8d8', 'left', 11, 8.5);
  if (!hudCompact && W.env && typeof formatClockHHMM === 'function') {
    const wt = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[W.env.weather]) || { short: W.env.weather };
    const tod = typeof getTimeOfDayLabel === 'function' ? getTimeOfDayLabel(W.env.clockMin).split(' ')[0] : '';
    const cloudTag = W.env.inCloud > 0.25 ? ' · [IN CLOUD]' : '';
    const wCol = W.env.weather === 'STORM' ? '#ff7a6a' : (W.env.weather === 'CLOUDY' || W.env.weather === 'CANYON_OVERCAST') ? '#ffd24a' : '#8de4ff';
    txtFit(ctx, `TIME ${formatClockHHMM(W.env.clockMin)} (${tod}) · ${wt.short}${cloudTag}`, bx + 12, by + 48, badgeW - 24, wCol, 'left', 10, 8);
  }
  if (hasCp) {
    txtFit(ctx, `✓ CP: ${W.checkpoint.label}`, bx + 12, by + (hudCompact ? 48 : 63), badgeW - 24, '#6cf', 'left', 11, 8.5);
  }
}

// 5) 하단 좌측(레이더 옆) 기체 상태 대시보드 패널 (HP 바, 스로틀/AB 바, 연료 바, 기어/FCS/TVC/CM 슬롯)
function drawAircraftStatusPanel(ctx, W, P) {
  const hudCompact = !!(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.hudCompact);
  const ph = hudCompact ? 124 : 155;
  const px = 250, py = VH - ph - 20, pw = 246;
  drawChamferBox(ctx, px, py, pw, ph, 'rgba(5, 16, 12, 0.82)', 'rgba(90, 200, 135, 0.5)', 9, 1.5);

  // 헤더: 기체명 + 스텔스/무장창 상태
  txtFit(ctx, P.ac.name.toUpperCase(), px + 12, py + 17, pw - 110, '#7dff8a', 'left', 12, 8.5);
  if (P.ac.stealthLock) {
    const bayOpen = P.bayOpenT > 0;
    txtFit(ctx, bayOpen ? `BAY OPEN ${P.bayOpenT.toFixed(1)}s` : 'STEALTH', px + pw - 10, py + 17, 92, bayOpen ? '#ff6a4a' : '#5cf', 'right', 11, 8.5);
  } else {
    txtFit(ctx, P.fcs ? 'FBW AUTO' : 'FBW DIRECT', px + pw - 10, py + 17, 92, P.fcs ? '#8ab' : '#fa4', 'right', 11, 8.5);
  }
  ctx.strokeStyle = 'rgba(125,255,138,0.22)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(px + 8, py + 23); ctx.lineTo(px + pw - 8, py + 23); ctx.stroke();

  const bx = px + 12, bw = pw - 24;

  // (a) 상면 기체 형상(Top-Down Aircraft Silhouette) 부위별 피해 표시기 (기존 단일 체력 바 완전 대체)
  if (typeof drawTopDownDamageDoll === 'function') {
    drawTopDownDamageDoll(ctx, P, px + 46, py + 67, 1.25);
  }
  const rx = px + 92, rw = pw - 104;

  // (b) 스로틀(THR) & 애프터버너(AB) 게이지 바 (우측 배치)
  const spd = V.len(P.vel), alt = P.pos[1];
  const isSupersonicMil = !P.ab && P.thr >= 0.85 && (spd / soundSpd(alt)) >= 1.0 && P.ac.supercruise;
  const thrCol = P.ab ? '#ff7b33' : isSupersonicMil ? '#5cf' : '#7dff8a';
  const thrTag = P.ac.noAb ? 'MAX DRY' : P.ab ? 'AB ON' : isSupersonicMil ? 'SCRUISE' : P.thr >= 0.5 ? 'MIL' : 'DRY';
  txtFit(ctx, `THR ${(P.thr * 100).toFixed(0)}%`, rx, py + 40, rw * 0.54, '#9bc', 'left', 11, 8.5);
  txtFit(ctx, thrTag, rx + rw, py + 40, rw * 0.44, thrCol, 'right', 11, 8.5);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(rx, py + 44, rw, 7);
  ctx.fillStyle = thrCol; ctx.fillRect(rx, py + 44, rw * clamp(P.thr, 0, 1), 7);

  // (c) 연료(FUEL) 게이지 바 (보조 연료탱크 장착 시 외부 연료 + 내부 연료 이중 게이지 표시)
  const fuelPct = clamp(P.fuel / Math.max(1, P.ac.fuelLb), 0, 1);
  const hasLeak = !!(P.subsys && P.subsys.fuselage && P.subsys.fuselage.sev > 0);
  const fuelCol = hasLeak ? '#ff6a4a' : P.fuel < 1000 ? '#ff5555' : '#ffd24a';
  const extLb = P.hasDropTank ? Math.round(P.extFuel || 0) : 0;
  txtFit(ctx, hasLeak ? 'FUEL [LEAK!]' : P.hasDropTank ? 'FUEL+EXT' : 'FUEL', rx, py + 66, rw * 0.48, hasLeak ? '#ff6a4a' : P.hasDropTank ? '#5cf' : '#9bc', 'left', 11, 8.5);
  txtFit(ctx, P.hasDropTank ? `${P.fuel.toFixed(0)}+${extLb}lb` : `${P.fuel.toFixed(0)} lb`, rx + rw, py + 66, rw * 0.50, P.hasDropTank && extLb > 0 ? '#5cf' : fuelCol, 'right', 11, 8.5);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(rx, py + 70, rw, 6);
  ctx.fillStyle = fuelCol; ctx.fillRect(rx, py + 70, rw * fuelPct, P.hasDropTank ? 3.5 : 6);
  if (P.hasDropTank) {
    const extPct = clamp((P.extFuel || 0) / Math.max(1, P.extFuelMax || 4000), 0, 1);
    ctx.fillStyle = extPct > 0 ? '#55d8ff' : '#ff6a4a';
    ctx.fillRect(rx, py + 74, rw * Math.max(0.04, extPct), 2.5);
  }

  // (c-2) 주요 손상 부위 상태 요약 줄
  if (typeof getSubsysStatusSummary === 'function') {
    const sumObj = getSubsysStatusSummary(P);
    txtFit(ctx, sumObj.text, rx, py + 93, rw, sumObj.col, 'left', 10, 8);
  }

  // (d) 기만체(CM) 플레어/채프 분리 탄창 & 모드(,)/살보(.)/슬롯 상태
  if (typeof ensureSplitCm === 'function') ensureSplitCm(P);
  const flrCnt = typeof P.st.flare === 'number' ? P.st.flare : P.st.cm;
  const chfCnt = typeof P.st.chaff === 'number' ? P.st.chaff : P.st.cm;
  const cmMode = P.cmMode || 'AUTO';
  const cmProg = P.cmProg || 'STD';
  const cmSlots = P.cmReady || Array((P.ac && P.ac.cmSlots) || CM_BUNDLE.playerSlots).fill(0);
  const readyN = cmSlots.filter((r) => W.t >= r).length;
  const cmCol = Math.min(flrCnt, chfCnt) <= 0 ? '#ff5555' : Math.min(flrCnt, chfCnt) <= 4 ? '#ffaa44' : '#cfe8d8';
  const progCol = (P.cmBurstLeft || 0) > 0 ? '#ffea55' : cmProg === 'BURST' ? '#55d8ff' : '#7dff8a';
  txtFit(ctx, `FLR ${flrCnt} · CHF ${chfCnt}`, bx, py + 113, bw * 0.46, cmCol, 'left', 11, 8.5);
  txtFit(ctx, `[${cmMode}·${(P.cmBurstLeft || 0) > 0 ? 'SALVO' : cmProg}] ${readyN}/${cmSlots.length}`, bx + bw, py + 113, bw * 0.52, progCol, 'right', 10.5, 8);

  if (hudCompact) return;

  // (e) 하단 시스템 상태 배지들 (FCS / GEAR / FLAP / TVC·AOA / SPDBRK / SWEEP / G-EFF)
  const fMode = P.flapMode || 'UP', fAct = P.activeFlap || fMode;
  const fShort = (typeof FLAP_SPEC !== 'undefined' && FLAP_SPEC.modes[fAct]) ? FLAP_SPEC.modes[fAct].short : fAct;
  const flapLabel = fMode === 'AUTO' ? `FLP:A[${fShort}]` : `FLP:${fShort}`;
  const flapCol = fAct === 'LANDING' ? '#ffd24a' : fAct === 'TAKEOFF' ? '#5cf' : fAct === 'COMBAT' ? '#7dff8a' : '#789';
  const pills = [
    [`FCS:${P.fcs ? 'ON' : 'OFF'}`, P.fcs ? '#7dff8a' : '#ff8844'],
    [`GEAR:${P.gear ? 'DN' : 'UP'}`, P.gear ? '#ffd24a' : '#789'],
    [flapLabel, flapCol],
  ];
  if (P.hasTfr) pills.push([P.tfrOn ? 'TFR:100m' : 'TFR:OFF', P.tfrOn ? '#7dff8a' : '#789']);
  if (P.hasDropTank) pills.push([P.extFuel > 0 ? 'TANK:ON' : 'TANK:MTY', P.extFuel > 0 ? '#5cf' : '#fa4']);
  if (P.inGroundEffect) pills.push(['G-EFF', '#7dff8a']);
  if (typeof calcSupersonicLaunchBonus === 'function') {
    const ke = calcSupersonicLaunchBonus(P.ac, spd, alt);
    if (ke.active) pills.push([`KE+${Math.round((ke.rangeMul - 1) * 100)}%`, isInterceptorAc(P.ac) ? '#ffea55' : '#8de4ff']);
  }
  if (P.ac.hasViff) {
    const curNoz = Math.round(P.viffAngle || 0);
    const tgtNoz = Math.round(P.viffTarget || 0);
    const moving = Math.abs((P.viffAngle || 0) - (P.viffTarget || 0)) > 0.5;
    const nozCol = tgtNoz === 90 ? '#ffd24a' : tgtNoz === 45 ? '#55d8ff' : '#7dff8a';
    pills.push([moving ? `NOZ:${curNoz}°→${tgtNoz}°` : `NOZ:${curNoz}°[X]`, nozCol]);
  } else if (P.ac.hasAoaLimiter) {
    pills.push([P.aoaLimActive ? 'AOA:ON' : P.aoaLimCd > 0 ? `AOA:${Math.ceil(P.aoaLimCd)}s` : 'AOA:RDY', P.aoaLimActive ? '#ff9a3c' : P.aoaLimCd > 0 ? '#fa4' : '#5cf']);
  } else if (P.ac.tvc) {
    pills.push([`TVC:${P.tvcToggle ? 'ON' : 'OFF'}`, P.tvcToggle ? '#ffea55' : '#789']);
  }
  if (P.sb > 0.05 || P.brake) {
    pills.push([P.onGround ? 'WHEEL BRK' : `BRK ${Math.round(P.sb * 100)}%`, '#ff9a4a']);
  } else if (P.ac.swing) {
    pills.push([`SWP ${Math.round(P.sweep)}°${P.sweepAutoMode ? 'A' : ''}`, '#5cf']);
  } else if (P.ac.dircm) {
    pills.push([P.dircmTgt ? 'DIRCM:ACT' : 'DIRCM:RDY', P.dircmTgt ? '#ff4a4a' : '#7dff8a']);
  }
  if (P.ac.hasRearTurret && P.turret) {
    const tr = P.turret;
    const tLbl = tr.reloadT > 0 ? `GSh:${Math.ceil(tr.reloadT)}s` : `GSh:${tr.mode}`;
    const tCol = tr.reloadT > 0 ? '#fa4' : tr.mode === 'MANUAL' ? '#ffd24a' : tr.mode === 'AUTO' ? (tr.firing ? '#ff9a3c' : '#7dff8a') : '#789';
    pills.push([tLbl, tCol]);
  }

  let pillX = bx;
  const pillY = py + 125, pillH = 20;
  for (const [pTxt, pCol] of pills) {
    const pw2 = Math.ceil(measureTxtW(ctx, pTxt, 10)) + 12;
    if (pillX + pw2 > px + pw - 6) break;
    ctx.fillStyle = 'rgba(14, 34, 26, 0.9)';
    ctx.fillRect(pillX, pillY, pw2, pillH);
    ctx.strokeStyle = pCol; ctx.lineWidth = 1.2;
    ctx.strokeRect(pillX, pillY, pw2, pillH);
    txtFit(ctx, pTxt, pillX + pw2 / 2, pillY + 14, pw2 - 6, pCol, 'center', 10, 8);
    pillX += pw2 + 5;
  }
}

// 6) 우하단(RWR 왼쪽) 택티컬 무장 랙 패널 (현재 선택된 무장 하이라이트 카드 + 잔탄/쿨다운 표시)
function drawWeaponRackPanel(ctx, W, P) {
  const c105Tag = (P.c105Mode || 'HE');
  const wl = P.isAc130 ? [
    [1, '직접 조종 모드 (PILOT)', 1, 'FLY'],
    [2, P.c105ReloadT > 0 ? `105mm [${c105Tag}] (장전 ${P.c105ReloadT.toFixed(1)}s)` : `105mm M102 [${c105Tag}] (2/U:탄종)`, P.st.c105 || 0, c105Tag],
    [3, P.c40ReloadT > 0 ? `40mm 보포스 (장전 ${P.c40ReloadT.toFixed(1)}s)` : `40mm L/60 [${P.c40Clip != null ? P.c40Clip : 5}/5]`, P.st.c40 || 0, '40MM'],
    [5, '20mm M61 HE (풀연사)', P.st.gun || 0, '20MM'],
  ] : [
    [1, P.slot1 ? wpnDisplayName(P, P.slot1) : wpnDisplayName(P, 'aim9'), P.st.aim9, 'IR'],
    [2, P.slot2 ? wpnDisplayName(P, P.slot2) : (P.ac.ammoNames && P.ac.ammoNames.aim120) || 'AIM-120C', P.st.aim120, (P.slot2 && WPN[P.slot2] && WPN[P.slot2].seek === 'IR') ? 'IR-BVR' : 'ARH'],
    [3, P.slot3 ? WPN[P.slot3].name : 'AIM-7M', P.st.aim7, 'BVR'],
    [4, (P.ac.hasRearTurret && P.turret)
      ? (P.turret.reloadT > 0 ? `GSh-23 (장전 ${Math.ceil(P.turret.reloadT)}s)` : `GSh-23 [${P.turret.mode}]`)
      : (P.ac.gunName || 'M61'),
      (P.ac.hasRearTurret && P.turret) ? P.turret.ammo : P.st.gun,
      P.ac.hasRearTurret ? 'TUR' : 'GUN'],
  ];
  if (P.hasTorpedo) wl.push([5, torpedoName(P.ac), P.st.torpedo, 'ASW', 'TORPEDO', 5]);
  if (P.hasMpbm) {
    wl.push([6, P.st.mpbm > 0 ? 'MPBM 산탄' : `MPBM (${Math.ceil(Math.max(0, P.mpbmRegenT))}s)`, P.st.mpbm, 'MPBM', 'MPBM', 6]);
  }
  if (P.hasAdmm) {
    const mName = P.hasBmlu ? 'BML-U' : 'ADMM';
    wl.push([6, P.st.admm > 0 ? mName : `${mName} (${Math.ceil(Math.max(0, P.admmRegenT))}s)`, P.st.admm, 'MLTI', 'ADMM', 6]);
  }
  if (P.hasAsroc) wl.push([P.hasAdmm ? 9 : 6, P.asrocCd > 0 ? `${ASROC_SPEC.name} (${Math.ceil(P.asrocCd)}s)` : ASROC_SPEC.name, P.st.asroc, 'VLS', 'ASROC', 6]);
  if (P.bombType) wl.push([5, BOMB[P.bombType].name, P.st.bomb, 'BOMB', 'BOMB', 5]);
  if (P.hasSdb) wl.push([5, sdbSpec(P).name, P.st.sdb, 'GPS', 'SDB', 5]);
  if (P.hasAgm) wl.push([6, agmSpec(P).name, P.st.agm, 'AGM', 'AGM', 6]);
  if (P.hasKh59) wl.push([7, KH59.name, P.st.kh59, 'TV', 'KH59', 7]);
  if (P.hasKh69) wl.push([7, (typeof kh69Spec === 'function' ? kh69Spec(P) : KH69).name, P.st.kh69, 'ALCM', 'KH69', 7]);
  if (P.hasKh29) wl.push([6, KH29.name, P.st.kh29, 'ASM', 'KH29', 6]);
  if (P.hasKh31p) wl.push([6, armSpec(P).name, P.st.kh31p, 'ARM', 'KH31P', 6]);
  if (P.hasUav45) wl.push([7, (P.uavType === 'x40tls' || (P.ac && P.ac.key === 'x40')) ? 'X-40 TLS UAV' : 'UAV-45', P.st.uav45, 'UAV', 'UAV45', 7]);
  if (P.hasKh47) wl.push([8, KH47.name, P.st.kh47, 'ALBM']);
  if (P.hasAshm) wl.push([9, ashmName(P.ac), P.st.ashm, 'ASHM']);
  if (P.hasTls || (P.ac && P.ac.hasTls)) {
    const tlsSt = !P.tls || P.tls.cd <= 0 ? (P.tls && P.tls.state === 'CHARGE' ? `CHG ${P.tls.timer.toFixed(1)}s` : P.tls && P.tls.state === 'FIRE' ? `FIRE ${P.tls.timer.toFixed(1)}s` : 'RDY') : `${Math.ceil(P.tls.cd)}s`;
    wl.push([0, `ZOI-TLS [${tlsSt}]`, 1, 'TLS', 'TLS', 0]);
  }
  if (P.hasRailgun || (P.ac && P.ac.hasRailgun)) {
    const rSpec = (typeof getRailgunSpec === 'function') ? getRailgunSpec(P) : RAILGUN;
    const isMulti = P.rg && Array.isArray(P.rg.chargeCds);
    let rgSt = 'RDY';
    if (isMulti) {
      const rCnt = P.rg.chargeCds.filter((c) => c <= 0).length;
      const tot = P.rg.chargeCds.length;
      if (P.rg.state === 'CHARGE') rgSt = `CHG ${P.rg.timer.toFixed(1)}s`;
      else if (rCnt <= 0) rgSt = `0/${tot} ${Math.ceil(Math.min(...P.rg.chargeCds))}s`;
      else if (rCnt < tot) rgSt = `${rCnt}/${tot} (${Math.ceil(Math.min(...P.rg.chargeCds.filter((c) => c > 0)))}s)`;
      else rgSt = `${tot}/${tot}`;
    } else {
      rgSt = !P.rg || P.rg.cd <= 0 ? (P.rg && P.rg.state === 'CHARGE' ? `CHG ${P.rg.timer.toFixed(1)}s` : 'RDY') : `${Math.ceil(P.rg.cd)}s`;
    }
    wl.push([0, `${rSpec.name} [${rgSt}]`, 1, 'EML', 'RAILGUN', 0]);
  }

  // 탄수가 0이고 해당 슬롯 무장이 원래 없는 기본 슬롯(예: AIM-7M 0발)은 흐리게 표시하되 선택된 슬롯은 강조
  const rowH = 22;
  const extraRows = (P.st.aim9 === 0 && P.regenT > 0 ? 1 : 0) + (P.ac.hasJammer ? 1 : 0);
  const ph = 28 + (wl.length + extraRows) * rowH + 6;
  const pw = 232;
  const px = VW - 210 - pw; // RWR(우하단) 바로 왼쪽에 배치
  const py = VH - ph - 20;

  drawChamferBox(ctx, px, py, pw, ph, 'rgba(5, 16, 12, 0.82)', 'rgba(90, 200, 135, 0.5)', 9, 1.5);
  txt(ctx, 'WEAPONS BAY // LOADOUT', px + 12, py + 17, '#7dff8a', 'left', 11);
  const ag = storesAgility(P);
  if (ag.roll < 0.99) {
    txt(ctx, `AGI ${(ag.roll * 100).toFixed(0)}%`, px + pw - 10, py + 17, '#fa4', 'right', 11);
  }

  let ry = py + 24;
  for (const [n, nm, cnt, tag, subId, logicSlot] of wl) {
    const effSlot = logicSlot != null ? logicSlot : n;
    const isShared = !!(subId && typeof getSlotWeaponEntries === 'function' && getSlotWeaponEntries(P, effSlot).length > 1 && n === effSlot);
    const sel = subId && typeof isSlotWeaponActive === 'function'
      ? isSlotWeaponActive(P, effSlot, subId)
      : P.wsel === n;
    const empty = cnt <= 0 && !(n === 0 && (P.hasRailgun || P.ac.hasRailgun || P.hasTls || P.ac.hasTls));
    if (sel) {
      drawChamferBox(ctx, px + 6, ry, pw - 12, rowH - 2, 'rgba(45, 105, 65, 0.85)', '#ffea55', 4, 1.6);
      ctx.fillStyle = '#ffea55';
      ctx.fillRect(px + 6, ry + 2, 3, rowH - 6);
    }
    const textCol = sel ? '#ffea55' : empty ? 'rgba(130, 160, 145, 0.42)' : '#d6f5e0';
    const slotTag = isShared ? `[${n}⇄]` : `[${n}]`;
    txt(ctx, slotTag, px + 13, ry + 14, sel ? '#fff' : isShared ? '#6ef5c8' : textCol, 'left', isShared ? 11 : 12);
    txtFit(ctx, nm, px + (isShared ? 48 : 40), ry + 14, pw - (isShared ? 90 : 82), textCol, 'left', 12, 9);
    txt(ctx, n === 0 ? tag : String(cnt), px + pw - 14, ry + 14, sel ? '#fff' : empty ? '#ff5555' : '#7dff8a', 'right', 13);
    ry += rowH;
  }

  if (P.st.aim9 === 0 && P.regenT > 0) {
    txtFit(ctx, `↻ ${wpnDisplayName(P, P.slot1 || 'aim9')} RELOAD ${P.regenT.toFixed(0)}s`, px + 14, ry + 14, pw - 26, '#8cf', 'left', 11, 8.5);
    ry += rowH;
  }
  if (P.ac.hasJammer) {
    const ready = P.jamReady ? P.jamReady.filter((r) => W.t >= r).length : JAM.charges;
    txtFit(ctx, P.jamT > 0 ? `⚡ ECM JAMMING ${P.jamT.toFixed(0)}s` : `⚡ ECM POD ${ready}/${JAM.charges} [J]`, px + 14, ry + 14, pw - 26, P.jamT > 0 ? '#8f8' : '#8ab', 'left', 11, 8.5);
  }
}

// 7) 중앙 상단 전술 경보(Master Caution / Missile / Railgun) 배너 — 동적 수직 커서 + 최대 3개 우선순위 제한
function drawTacticalWarnings(ctx, W, P) {
  const alt = P.pos[1];
  const warn = [];
  const x40Boss = W.escorts.find((e) => e.alive && e.isX40);
  let railgunWarn = false;
  if (x40Boss && x40Boss.rg && x40Boss.rg.state === 'CHARGE') {
    const toP = V.sub(P.pos, x40Boss.pos);
    const projL = V.dot(toP, x40Boss.rg.aimDir);
    if (projL > 0 && projL <= RAILGUN.range) {
      const perpDist = V.dist(P.pos, V.madd(x40Boss.pos, x40Boss.rg.aimDir, projL));
      if (perpDist <= RAILGUN.warnConeR) railgunWarn = true;
    }
  }
  W.railgunWarn = railgunWarn;
  if (railgunWarn || W.subRailWarn) warn.push(['⚠ RAILGUN LOCK — EVADE SECTOR!', '#ff2233', 100]);
  else if (W.tlsWarn) warn.push(['⚠ AAS FORWARD TLS LASER LOCK!', '#ff2266', 100]);
  else if (W.rwr.some((r) => r.missile)) warn.push(['⚠ MISSILE ALERT — DEPLOY CM / EVADE', '#ff3333', 95]);
  if (W.ground.some((g) => g.alive && (g.kind === 'sam' || g.kind === 'ship') && g.state === 'LOCK')) warn.push(['SAM RADAR LOCK', '#ff6644', 80]);
  if (Math.abs(P.aoa) > 90 * D2R && !P.onGround && V.len(P.vel) > 13) warn.push(['REVERSE AIRFLOW // TAILSLIDE', '#ff4444', 78]);
  else if (Math.abs(P.aoa) > swingAero(P).aStall && !P.onGround) warn.push(['STALL WARNING', '#ffaa33', 70]);
  if (!P.onGround && terrainH(P.pos[0] + P.vel[0] * 5, P.pos[2] + P.vel[2] * 5) > alt - 80 && alt - terrainH(P.pos[0], P.pos[2]) < 1500 && P.vel[1] < 20) warn.push(['PULL UP // TERRAIN', '#ff3333', 92]);
  if (P.fuel < 1000) warn.push(['LOW FUEL', '#ffaa33', 55]);
  if (!P.fcs && Math.abs(P.G) > 9) warn.push(['OVER-G STRUCTURE', '#ff3333', 75]);
  if (W.phase === 'LANDING' && !P.gear && alt < 600) warn.push(['LOWER LANDING GEAR [G]', '#ffaa33', 60]);
  if (W.mission === 6 && W.altWarnT > 0) warn.push(['ALTITUDE LIMIT BREACH!', '#ff3333', 88]);
  const adfxBoss = W.escorts.find((e) => e.alive && e.isAdfx02);
  if (adfxBoss && adfxBoss.tls && (adfxBoss.tls.state === 'CHARGE' || adfxBoss.tls.state === 'FIRE')) {
    const podPos = V.add(adfxBoss.pos, V.add(V.mul(adfxBoss.u, 1.35), V.mul(adfxBoss.f, 1.5)));
    const toP = V.sub(P.pos, podPos), projL = V.dot(toP, adfxBoss.tls.aimDir);
    if (projL > 0 && projL <= ADFX_TLS_SPEC.range) {
      const perpD = V.dist(P.pos, V.madd(podPos, adfxBoss.tls.aimDir, projL));
      if (perpD <= ADFX_TLS_SPEC.warnConeR) {
        warn.push([`⚠ PIXY ZOI-TLS LASER ${adfxBoss.tls.state === 'FIRE' ? 'SWEEPING!' : 'CHARGING!'} EVADE VERTICALLY!`, '#ff2255', 100]);
      }
    }
  }
  if (P.gLocT > 0) warn.push([`G-LOC RECOVERY (${P.gLocT.toFixed(1)}s)`, '#ff3344', 96]);
  else if ((P.gInputMul || 1) < 0.90) warn.push(['G-STRAIN // STICK SLUGGISH', '#ffaa33', 82]);
  if (P.iepwsT > 0) {
    warn.push([`⚡ IEPWS REAR ECM+DIRCM ACTIVE (${P.iepwsT.toFixed(1)}s — REAR LOCK IMMUNE)`, '#55d8ff', 50]);
  }
  if (W.mission === 12 && !W.shZoneOpened && W.shAltBreachT > 0) {
    warn.push([`⚠ ALTITUDE > 600M! DESCEND NOW (${Math.max(0, MISSION12.altBreachFailT - W.shAltBreachT).toFixed(1)}s)`, '#ff2233', 92]);
  }

  // 조종석 마스터 코션(Betty / Rita) 점멸 배지 (상단 방위각 테이프 우측)
  if ((W._masterCautionT || 0) > 0 && W._masterCautionLabel) {
    const blinkOn = ((W.t * 6) | 0) % 2 === 0;
    const mcW = 196, mcH = 22;
    const mcX = Math.min(VW - mcW - 286, VW / 2 + 195);
    const mcY = 18;
    if (mcX > VW / 2 + 135) {
      drawChamferBox(ctx, mcX, mcY, mcW, mcH, blinkOn ? 'rgba(84, 48, 8, 0.92)' : 'rgba(34, 22, 6, 0.84)', blinkOn ? '#ffd24a' : '#b8882a', 4, 1.6);
      txtFit(ctx, `▲ ${W._masterCautionLabel}`, mcX + mcW / 2, mcY + 15, mcW - 14, blinkOn ? '#fff2b2' : '#ffd24a', 'center', 10.5, 8);
    }
  }

  warn.sort((a, b) => b[2] - a[2]);
  const shown = warn.slice(0, 3);
  const extra = Math.max(0, warn.length - shown.length);
  const baseY = W._hudTopY || 72;
  shown.forEach(([s, c], i) => {
    const isCrit = s.includes('MISSILE') || s.includes('RAILGUN') || s.includes('PULL UP') || s.includes('TLS');
    if (isCrit && ((W.t * 7) | 0) % 2 !== 0) return;
    const label = (i === shown.length - 1 && extra > 0) ? `${s}  (+${extra})` : s;
    const wy = baseY + i * 28;
    const bw = Math.min(VW - 40, Math.max(240, Math.ceil(measureTxtW(ctx, label, 14)) + 36));
    drawChamferBox(ctx, VW / 2 - bw / 2, wy, bw, 24, 'rgba(28, 6, 8, 0.85)', c, 5, 1.8);
    txtFit(ctx, label, VW / 2, wy + 17, bw - 22, c, 'center', 14, 9.5);
  });
  if (shown.length > 0) {
    W._hudTopY = baseY + shown.length * 28 + 4;
  }
}

function drawHud(ctx, W, view) {
  const P = W.player, spd = V.len(P.vel);
  const hudCompact = !!(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.hudCompact);
  resetHudLabelDeconflict();
  ctx.save();
  drawPitchLadder(ctx, P);
  drawRadarCone(ctx, P);
  drawSeeker(ctx, W);
  drawAgmReticle(ctx, W);
  drawKh59Hint(ctx, W);
  drawAoaLimiterEvadeHud(ctx, W, P);

  // FPM(비행경로벡터) & 기수 보어사이트 십자(W자형 건 크로스)
  const fp = spd > 5 ? dirScr(P.vel) : null;
  if (fp) {
    ctx.strokeStyle = HG; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fp[0], fp[1], 8, 0, 7);
    ctx.moveTo(fp[0] - 18, fp[1]); ctx.lineTo(fp[0] - 8, fp[1]);
    ctx.moveTo(fp[0] + 8, fp[1]); ctx.lineTo(fp[0] + 18, fp[1]);
    ctx.moveTo(fp[0], fp[1] - 8); ctx.lineTo(fp[0], fp[1] - 15);
    ctx.stroke();
  }
  const bs = dirScr(P.f);
  if (bs) {
    ctx.strokeStyle = 'rgba(125, 255, 138, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bs[0] - 10, bs[1]); ctx.lineTo(bs[0] - 3, bs[1]);
    ctx.moveTo(bs[0] + 3, bs[1]); ctx.lineTo(bs[0] + 10, bs[1]);
    ctx.moveTo(bs[0], bs[1] - 10); ctx.lineTo(bs[0], bs[1] - 3);
    ctx.moveTo(bs[0], bs[1] + 3); ctx.lineTo(bs[0], bs[1] + 10);
    ctx.stroke();
  }

  // 표적 박스 (에이스 컴뱃 스타일 코너 브래킷 + 타겟 정보 태그)
  const R = P.radar, shown = Object.values(R.tracks).filter((t) => t.e.alive && t.age < 8 && (R.mode !== 'STT' || maxStt(P) > 1 || (P.ac.sttPeriphery || 0) > 0 || R.tgt === t.e.id));
  const GRN = '#3f3';
  for (const tr of shown) {
    const est = V.madd(tr.pos, tr.vel, tr.age);
    if (!isTargetVisibleFromPos(P.pos, est, 4)) continue;
    const s = proj(est); if (!s) continue;
    const sel = R.tgt === tr.e.id, stt = isStt(P, tr.e.id), stale = tr.age > 2.5, sz = (sel || stt) ? 17 : 10, d = V.dist(est, P.pos);
    const col = stt ? GRN : sel ? '#ffea55' : 'rgba(125,255,138,0.68)';
    ctx.strokeStyle = col; ctx.lineWidth = stt ? 2.5 : sel ? 2 : 1.2;
    ctx.setLineDash(stale || (sel && !stt) ? [4, 3] : []);
    ctx.strokeRect(s[0] - sz, s[1] - sz, sz * 2, sz * 2);
    ctx.setLineDash([]);
    if (stt) {
      // STT 락온 시 외곽 마름모 링 중첩 표시
      ctx.beginPath();
      ctx.moveTo(s[0], s[1] - sz - 5); ctx.lineTo(s[0] + sz + 5, s[1]);
      ctx.lineTo(s[0], s[1] + sz + 5); ctx.lineTo(s[0] - sz - 5, s[1]);
      ctx.closePath(); ctx.stroke();
    }

    let mi = 0;
    for (const m of W.missiles) if (m.owner === P && m.alive && m.orig === tr.e && !m.pit) {
      ctx.fillStyle = m.lost ? 'rgba(150,150,150,0.8)' : m.reacq ? '#fa0' : '#fff';
      ctx.fillRect(s[0] - sz - 10 - mi * 8, s[1] - 6, 5, 12); mi++;
    }
    const noRng = R.sensor === 'IRST' || tr.noRange;
    const approxKm = `~${Math.max(1, Math.round(d / 1000))}km`;
    const distLabel = noRng
      ? (P.ac.eotsRange ? `EOTS ${approxKm}${stale ? ' ?' : ''}` : `IRST --- km${stale ? ' ?' : ''}`)
      : `${(d / 1000).toFixed(1)}km${stale ? ' ?' : ''}`;
    const showDistTag = (sel || stt) || (tr.tws && (!hudCompact || d < 8000));
    const lines = showDistTag ? [distLabel] : [], x = s[0] + sz + 7;
    if (sel || stt) {
      const rv = V.sub(tr.vel, P.vel), rr = rangeRate(P.pos, P.vel, est, tr.vel);
      const tName = tr.e.callsign || (tr.e.kind === 'bomber' ? 'BOMBER' : (ENEMY_TYPES[tr.e.code] ? ENEMY_TYPES[tr.e.code].name : 'FIGHTER'));
      lines.push(noRng ? `${tName} [IR]` : `${tName}  Vc ${(-rr * 1.944).toFixed(0)}kt`);
      if (stt) {
        const hpRatio = clamp(tr.e.hp / (tr.e.hpMax || 100), 0, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(s[0] - sz, s[1] - sz - 9, sz * 2, 4);
        ctx.fillStyle = hpRatio < 0.35 ? '#ff4444' : '#3f3'; ctx.fillRect(s[0] - sz, s[1] - sz - 9, sz * 2 * hpRatio, 4);
        const s1 = proj(V.madd(est, rv, 1)); let ang = null;
        if (s1) { const dx = s1[0] - s[0], dy = s1[1] - s[1], dl = Math.hypot(dx, dy); if (dl > 0.5) ang = [dx / dl, dy / dl]; }
        const ax = s[0], ay = s[1] + sz + 20;
        if (ang) {
          ctx.strokeStyle = GRN; ctx.fillStyle = GRN; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(ax - ang[0] * 14, ay - ang[1] * 14); ctx.lineTo(ax + ang[0] * 14, ay + ang[1] * 14); ctx.stroke();
          const hx = ax + ang[0] * 14, hy = ay + ang[1] * 14;
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - ang[0] * 8 - ang[1] * 5, hy - ang[1] * 8 + ang[0] * 5); ctx.lineTo(hx - ang[0] * 8 + ang[1] * 5, hy - ang[1] * 8 - ang[0] * 5); ctx.closePath(); ctx.fill();
        }
      }
    }
    lines.forEach((l, i) => txt(ctx, l, x, s[1] - 2 + i * 15, sel && !stt ? '#ffea55' : GRN, 'left', 12));
    const aesaSt = (stt && P.ac.aesaSpotJam && typeof aesaSpotJamState === 'function') ? aesaSpotJamState(W, tr.e) : 'NONE';
    if (aesaSt === 'JAMMED') {
      txt(ctx, `⚡ AESA JAMMED [RADAR BLIND · PRIMARY]`, s[0], s[1] - sz - 13, '#55ffff', 'center', 11);
    } else if (aesaSt === 'BURN_THROUGH') {
      txt(ctx, `⚠ JAM BURN-THROUGH (<6km)`, s[0], s[1] - sz - 13, '#ff9a3c', 'center', 11);
    } else if (aesaSt === 'OUT_OF_RANGE') {
      txt(ctx, `AESA JAM OUT OF RANGE (>35km)`, s[0], s[1] - sz - 13, '#9bc', 'center', 11);
    } else if (stt && maxStt(P) > 1 && sel) {
      txt(ctx, `STT ${R.sttSet.length}/${maxStt(P)}`, s[0], s[1] - sz - 12, GRN, 'center', 11);
    }
  }

  drawLinkContacts(ctx, W);
  drawTgtMarkers(ctx, W);
  drawCcip(ctx, W);
  drawGunHeat(ctx, W);
  drawGunSight(ctx, W);
  if (typeof drawRearTurretHud === 'function') drawRearTurretHud(ctx, W, P);

  // 택티컬 HUD 프레임 요소들 + 중앙 상단 동적 스택 커서(W._hudTopY)로 겹침 원천 차단
  drawCompassTape(ctx, W, P);
  drawTopTacticalHeader(ctx, W, P);
  W._hudTopY = drawBossStatusBar(ctx, W) || 72;

  if (P && P.alive && P.ac && P.ac.hasViff && ((P.viffAngle || 0) > 0.5 || (P.viffTarget || 0) > 0)) {
    const curA = (P.viffAngle || 0).toFixed(0);
    const tgtA = (P.viffTarget || 0).toFixed(0);
    const modeStr = P.viffTarget === 90 ? 'VTOL & VIFF (90°)' : P.viffTarget === 45 ? 'STOL & VIFF (45°)' : 'CRUISE (0° 복귀중)';
    const mKg = massKg(P), wtN = mKg * G0;
    const maxVertN = (P.ac.stovlMaxN || P.ac.wetN) * Math.sin((P.viffAngle || 0) * D2R);
    const curTwPct = Math.round(((P.viffTwRatio || 0) * 100));
    const maxTwPct = Math.round((maxVertN / Math.max(1, wtN)) * 100);
    const canVtol = maxTwPct >= 100;
    const bCol = P.viffTarget === 90 ? (canVtol ? '#ffd24a' : '#ff6a4a') : '#55d8ff';
    const viffStr = `⚡ 3BSM NOZZLE ${curA}° (목표 ${tgtA}° · ${modeStr})  |  수직 T/W: 현재 ${curTwPct}% / 최대 ${maxTwPct}% ${P.viffTarget === 90 ? (canVtol ? '[VTOL 가능]' : '[중량초과:STOL필요]') : ''}`;
    const viffW = Math.min(VW - 40, Math.max(460, Math.ceil(measureTxtW(ctx, viffStr, 12)) + 32));
    const vy = W._hudTopY;
    drawChamferBox(ctx, VW / 2 - viffW / 2, vy, viffW, 30, 'rgba(6, 20, 26, 0.86)', bCol, 6, 1.8);
    txtFit(ctx, viffStr, VW / 2, vy + 19, viffW - 22, bCol, 'center', 12, 9);
    W._hudTopY = vy + 36;
  }

  drawFlightTapes(ctx, W, P);
  drawBvrDlzAndTti(ctx, W, P);
  drawAircraftStatusPanel(ctx, W, P);
  drawWeaponRackPanel(ctx, W, P);
  drawTacticalWarnings(ctx, W, P);

  // 미사일 TTI (BVR TTI 패널 미표시 시 폴백) & IR LOCK 표시
  if (!W._hasDlzTtiPanel) {
    let best = null;
    for (const m of W.missiles) if (m.owner === P && m.alive && !m.lost) {
      const d = V.dist(m.pos, m.tgt.pos), cl = -rangeRate(m.pos, m.vel, m.tgt.pos, m.tgt.vel);
      if (cl > 50) { const t = d / cl; if (!best || t < best) best = t; }
    }
    if (best != null) txt(ctx, `MSL TTI ${best.toFixed(1)}s`, VW / 2, VH / 2 + 135, '#ffea55', 'center', 16);
  }
  if (W.irLock) txt(ctx, P.wsel === 2 && P.slot2 === 'r27et' ? '◀ R-27ET IR LOCK (LOBL) ▶' : '◀ IR SEEKER LOCK ▶', VW / 2, VH / 2 - 125, '#ffea55', 'center', 16);

  // Kh-29TE 비행 상태
  if (P.hasKh29) (W.kh29s || []).filter((m) => m.alive).forEach((m, i) => {
    const d = V.dist(m.pos, P.pos), status = m.locked ? `LOCKED - 급강하 중` : m.pip ? `PIP 조준 중 (우측Shift로 고정)` : `지형회피 접근 중`;
    txt(ctx, `${KH29.name} ${status}  ${(d / 1000).toFixed(1)}km`, VW / 2, VH / 2 + 155 + i * 16, m.locked ? '#f66' : m.pip ? '#ff5' : '#8cf', 'center', 12);
  });

  if (W.mission === 5) drawRetreatInfo(ctx, W);
  if (typeof drawCarrierIflolsHud === 'function') drawCarrierIflolsHud(ctx, W, P);
  if (typeof drawJettisonAndTfrHud === 'function') drawJettisonAndTfrHud(ctx, W, P);
  if (typeof drawCockpitInjuryOverlay === 'function') drawCockpitInjuryOverlay(ctx, W, P);
  if (P.rsT > 0) {
    const sys = P.subsys;
    const tMul = P.resupplyTimeMul || 1.0;
    const baseRearmT = (typeof isHardcoreApexDiff === 'function' && isHardcoreApexDiff())
      ? ((typeof SUBSYS_SPEC !== 'undefined' && SUBSYS_SPEC.rearmHoldT) || 4.0)
      : 2.5;
    const rearmReq = baseRearmT * tMul;
    const isStage2 = !!(sys && sys.rearmDone);
    const remRep = (typeof calcTotalRepairTime === 'function') ? calcTotalRepairTime(P) : 0;
    drawChamferBox(ctx, VW / 2 - 240, VH * 0.36 - 30, 480, 52, 'rgba(8, 28, 36, 0.92)', isStage2 ? '#7dff8a' : '#5cf', 7, 2);
    if (!isStage2) {
      txt(ctx, `[1단계] 긴급 무장·연료 보급 중 ${P.rsT.toFixed(1)} / ${rearmReq.toFixed(1)}s${tMul < 1 ? ' (3-WIRE -50%)' : ''}`, VW / 2, VH * 0.36 - 6, '#8de4ff', 'center', 15);
      txt(ctx, remRep > 0.05 ? `${rearmReq.toFixed(1)}초 보급 완료 즉시 이륙 가능  |  계속 정지 시 기체 수리(+${remRep.toFixed(1)}s)` : '완료 즉시 이륙 가능', VW / 2, VH * 0.36 + 14, '#cfe8ff', 'center', 12);
    } else {
      txt(ctx, `[2단계] 기체 부위별 정밀 수리 중 (남은 수리시간 ${remRep.toFixed(1)}s)`, VW / 2, VH * 0.36 - 6, '#7dff8a', 'center', 15);
      txt(ctx, '✓ 무장·연료 보급 완료! 지금 바로 스로틀(Space)을 올려 이륙할 수 있습니다 (콕핏은 수리 불가)', VW / 2, VH * 0.36 + 14, '#ffea55', 'center', 12);
    }
  }

  // 시스템 알림 로그 (동적 커서 아래 최대 2줄 반투명 토스트로 겹침 방지)
  if (W.msgs.length > 0) {
    const shownMsgs = W.msgs.slice(-2);
    const msgY0 = (W._hudTopY || 96) + 14;
    shownMsgs.forEach((m, i) => {
      const mw = Math.min(VW - 80, Math.max(300, Math.ceil(measureTxtW(ctx, m.text, 13)) + 34));
      const my = msgY0 + i * 24;
      ctx.fillStyle = 'rgba(4, 14, 10, 0.72)';
      ctx.fillRect(VW / 2 - mw / 2, my - 15, mw, 21);
      ctx.strokeStyle = 'rgba(125, 255, 138, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(VW / 2 - mw / 2, my - 15, mw, 21);
      txtFit(ctx, m.text, VW / 2, my, mw - 20, '#f0fff4', 'center', 13, 9.5);
    });
    W._hudTopY = msgY0 + shownMsgs.length * 24 + 2;
  }

  drawWingmen(ctx, W);
  if (W.mission === 6) drawAllyMarkers(ctx, W);
  drawMission45Hud(ctx, W);
  drawMission7MadHud(ctx, W);
  drawRadioComms(ctx, W);
  ctx.restore();

  drawRadar(ctx, W);
  drawRwr(ctx, W);

  // 명중(HIT/KILL) 피드백 & 대형 콜아웃 배너
  const bs2 = dirScr(P.f) || [VW / 2, VH / 2];
  if (W.hitInfo && W.t - W.hitInfo.t < 1.0) {
    const k = 1 - (W.t - W.hitInfo.t), c = W.hitInfo.kill ? '#ffea55' : '#ffffff';
    ctx.strokeStyle = c; ctx.lineWidth = 2.8; ctx.globalAlpha = Math.min(1, k * 1.5);
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.moveTo(bs2[0] + sx * 12, bs2[1] + sy * 12);
      ctx.lineTo(bs2[0] + sx * 28, bs2[1] + sy * 28);
    }
    ctx.stroke();
    txt(ctx, W.hitInfo.kill ? '★ SPLASH / DESTROYED ★' : 'HIT', bs2[0], bs2[1] - 42, c, 'center', 22);
    ctx.globalAlpha = 1;
  }
  if (W.callout && W.t - W.callout.t < 1.8) {
    const k = 1 - (W.t - W.callout.t) / 1.8;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2.5);
    const cw = Math.min(VW - 60, Math.max(260, Math.ceil(measureTxtW(ctx, W.callout.text, 24)) + 48));
    const cy = Math.max(VH * 0.24, (W._hudTopY || 120) + 34);
    drawChamferBox(ctx, VW / 2 - cw / 2, cy - 28, cw, 38, 'rgba(6, 18, 14, 0.85)', W.callout.col || '#fff', 8, 2);
    txtFit(ctx, W.callout.text, VW / 2, cy - 2, cw - 24, W.callout.col, 'center', 24, 14);
    ctx.restore();
  }
  if (W.t - W.gunHitT < 0.2) {
    ctx.strokeStyle = '#ffe36a'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.moveTo(bs2[0] + sx * 8, bs2[1] + sy * 8);
      ctx.lineTo(bs2[0] + sx * 16, bs2[1] + sy * 16);
    }
    ctx.stroke();
  }
  if (W.flash > 0) { ctx.fillStyle = `rgba(255,0,0,${W.flash * 1.2})`; ctx.fillRect(0, 0, VW, VH); }
}

// 8) 윙맨 지휘 패널 (좌하단 레이더 위쪽에 챔퍼 박스 카드로 깔끔하게 정리)
const WING_COL = '#6cf', WING_STATUS = { PARKED: '주기 대기', TKOFF: '이륙 중', WAIT: '호위 대기', ENGAGE: '교전 중', 'NO TGT': '탐색 중', CAPPED: '약화 완료' };
function drawWingmen(ctx, W) {
  const ws = W.wingmen || []; if (!ws.length) return;
  const P = W.player;
  for (const w of ws) {
    if (!w.alive) continue;
    const s = proj(w.pos);
    if (s) {
      const d = V.dist(w.pos, P.pos);
      ctx.strokeStyle = WING_COL; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(s[0] - 12, s[1] - 6); ctx.lineTo(s[0] - 12, s[1] - 14); ctx.lineTo(s[0] + 12, s[1] - 14); ctx.lineTo(s[0] + 12, s[1] - 6); ctx.stroke();
      txtHudMarker(ctx, (w.squadLabel || w.code) + ' ' + (d / 1000).toFixed(1) + 'km', s[0], s[1] - 20, WING_COL, 'center', 11, -1);
    }
    if (w.tgt && w.tgt.alive) {
      const t = proj(w.tgt.pos);
      if (t) txt(ctx, '◀' + w.code, t[0] + 20 + (w.idx % 4) * 26, t[1] + 4, WING_COL, 'left', 11);
    }
  }

  const aliveWs = ws.filter((w) => w.alive);
  if (!aliveWs.length) return;
  const shownWs = aliveWs.slice(0, 6); // 화면 가림 방지를 위해 최대 6기 표시 (+외 N기)
  const extraCnt = Math.max(0, aliveWs.length - shownWs.length);
  const ph = 42 + shownWs.length * 16 + (extraCnt > 0 ? 14 : 0);
  const pw = 224, x0 = 16, y0 = Math.max(88, VH - 185 - ph);

  drawChamferBox(ctx, x0, y0, pw, ph, 'rgba(5, 16, 20, 0.80)', 'rgba(100, 205, 255, 0.48)', 7, 1.4);
  txt(ctx, `ALLIED WINGMEN (${aliveWs.length})`, x0 + 10, y0 + 15, WING_COL, 'left', 11);

  const names = { 1: '후미', 2: '시선', 3: '집중', 4: '대기' }, cur = { TAIL: 1, VIEW: 2, FOCUS: 3, HOLD: 4 }[W.order];
  let ox = x0 + 10;
  for (let n = 1; n <= 4; n++) {
    const on = cur === n;
    const lbl = `[${n}]${names[n]}`;
    txt(ctx, lbl, ox, y0 + 30, on ? '#ffea55' : '#79a', 'left', 11);
    ox += 51;
  }

  shownWs.forEach((w, i) => {
    const ammo = w.isX40TlsUav
      ? `HP:${Math.ceil(w.hp)} TLS:${w.uavTls && w.uavTls.activeT > 0 ? 'ON' : '∞'}`
      : w.isUav45
        ? `HP:${Math.ceil(w.hp)} G:${w.st.gun}`
        : `A${w.st.aim120} S${w.st.aim9}`;
    const nameTag = (w.squadLabel || w.code).slice(0, 10);
    const stTag = WING_STATUS[w.status] || w.status;
    txt(ctx, `${nameTag}`, x0 + 10, y0 + 47 + i * 16, w.status === 'ENGAGE' ? '#ffea55' : '#bfe8ff', 'left', 11);
    txt(ctx, `${stTag} [${ammo}]`, x0 + pw - 10, y0 + 47 + i * 16, w.status === 'ENGAGE' ? '#7dff8a' : '#8ab', 'right', 10);
  });
  if (extraCnt > 0) {
    txt(ctx, `+ 지원 편대 ${extraCnt}기 교전 중`, x0 + 10, y0 + 47 + shownWs.length * 16, '#8de4ff', 'left', 10);
  }
}

// 9) 좌하단 전술 레이더 B-Scope / M4.5 레이더망 미니맵 (챔퍼 베젤 + 거리 링 + 시야각 가이드)
function drawRadar(ctx, W) {
  const P = W.player, R = P.radar, x0 = 16, y0 = VH - 175, w = 224, h = 155, RNG = 100000;
  if (W.mission === 5.5) {
    ctx.save();
    drawChamferBox(ctx, x0, y0, w, h, 'rgba(4, 18, 10, 0.88)', '#3c8', 9, 1.6);
    ctx.beginPath(); ctx.rect(x0 + 2, y0 + 2, w - 4, h - 4); ctx.clip();

    const mapSpan = 22000;
    const sc = (Math.min(w, h) * 0.5) / mapSpan;
    const cx = x0 + w * 0.5, cy = y0 + h * 0.58;
    const hf = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1], hr = [hf[2], 0, -hf[0]];
    const toMini = (wx, wz) => {
      const dx = wx - P.pos[0], dz = wz - P.pos[2];
      const rx = dx * hr[0] + dz * hr[2];
      const fz = dx * hf[0] + dz * hf[2];
      return [cx + rx * sc, cy - fz * sc];
    };

    ctx.strokeStyle = 'rgba(60, 180, 90, 0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, mapSpan * 0.5 * sc, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - w, cy); ctx.lineTo(cx + w, cy); ctx.moveTo(cx, cy - h); ctx.lineTo(cx, cy + h); ctx.stroke();

    const failCnt = (P && P.pal) ? P.pal.failCount : 0;
    const failMul = 1 + failCnt * 0.15;
    for (const g of W.ground) {
      if (!g.alive || g.kind !== 'sam') continue;
      const [sx, sy] = toMini(g.pos[0], g.pos[2]);
      const maxR = (g.baseDetectR || MISSION45.baseDetectRange) * failMul;
      const deg = Math.min(72, (g.coneDeg || MISSION45.coneDeg || 52) * failMul);
      const dy = Math.max(120, P.pos[1] - g.pos[1]);
      const curR = Math.min(maxR, 550 + dy * Math.tan(deg * D2R));
      ctx.fillStyle = 'rgba(255, 38, 38, 0.72)';
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(4, curR * sc), 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 110, 90, 0.9)'; ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (W.silo && W.silo.alive) {
      const [tx2, ty2] = toMini(W.silo.pos[0], W.silo.pos[2]);
      ctx.strokeStyle = '#ffea4a'; ctx.lineWidth = 2;
      ctx.strokeRect(tx2 - 5, ty2 - 5, 10, 10);
    }
    for (const e of W.escorts) {
      if (!e.alive) continue;
      const [ex, ey] = toMini(e.pos[0], e.pos[2]);
      ctx.fillStyle = '#ff9a3c';
      ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
    }

    ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7); ctx.lineTo(cx + 5, cy + 5); ctx.lineTo(cx, cy + 2); ctx.lineTo(cx - 5, cy + 5);
    ctx.closePath(); ctx.stroke();

    ctx.restore();
    txt(ctx, 'RADAR NET SCOPE (22km)', x0 + 10, y0 + 16, '#7dff8a', 'left', 11);
    return;
  }

  const isIrst = R.sensor === 'IRST', isOff = R.sensor === 'OFF';
  drawChamferBox(ctx, x0, y0, w, h, 'rgba(4, 18, 12, 0.84)', isIrst ? '#d84' : 'rgba(90, 205, 135, 0.55)', 9, 1.5);
  if (P.ac.noRadar) {
    txt(ctx, 'NO RADAR EQUIPPED', x0 + w / 2, y0 + h / 2 - 4, '#887', 'center', 13);
    txt(ctx, 'VISUAL / IR COMBAT ONLY', x0 + w / 2, y0 + h / 2 + 14, '#665', 'center', 11);
    return;
  }

  // B-Scope 격자 및 중앙 방위선
  ctx.strokeStyle = isIrst ? 'rgba(220,140,60,0.20)' : 'rgba(80,200,120,0.20)';
  ctx.lineWidth = 1;
  for (let k = 1; k < 4; k++) {
    ctx.beginPath(); ctx.moveTo(x0 + 6, y0 + h * k / 4); ctx.lineTo(x0 + w - 6, y0 + h * k / 4); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x0 + w / 2, y0 + 20); ctx.lineTo(x0 + w / 2, y0 + h - 4); ctx.stroke();

  if (isOff) {
    txt(ctx, 'RADAR OFF [EMCON]', x0 + 10, y0 + 16, '#aaa', 'left', 11);
    txt(ctx, 'SILENT RUNNING', x0 + w / 2, y0 + h / 2 - 2, '#889', 'center', 13);
    txt(ctx, 'DL 표적만 표시 (I/O키 ON)', x0 + w / 2, y0 + h / 2 + 16, '#6cf', 'center', 11);
  } else if (isIrst) {
    txt(ctx, `IRST ${R.mode} [PASSIVE IR]`, x0 + 10, y0 + 16, '#fa5', 'left', 11);
  } else {
    txt(ctx, `B-SCOPE ${R.mode}${maxStt(P) > 1 && R.mode === 'STT' ? ' ' + R.sttSet.length + '/' + maxStt(P) : ''} · 100km`, x0 + 10, y0 + 16, HG, 'left', 11);
  }

  const st = R.tgt && R.tracks[R.tgt];
  if (!isOff && st && st.e.alive) {
    const rel0 = V.sub(V.madd(st.pos, st.vel, st.age), P.pos), ang0 = V.angle(rel0, P.f) * R2D;
    txt(ctx, `${ang0.toFixed(0)}°`, x0 + w - 10, y0 + 16, ang0 > 50 ? '#fa4' : (isIrst ? '#fa5' : HG), 'right', 11);
  }
  if (!isOff) {
    for (const tr of Object.values(R.tracks)) {
      if (!tr.e.alive || tr.age > 8 || (R.mode === 'STT' && maxStt(P) === 1 && !P.ac.sttPeriphery && R.tgt !== tr.e.id)) continue;
      const est = V.madd(tr.pos, tr.vel, tr.age), rel = V.sub(est, P.pos), d = V.len(rel);
      const hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]];
      const az = Math.atan2(V.dot(rel, hr), V.dot(rel, hf)) * R2D; if (Math.abs(az) > 60 || (!isIrst && d > RNG)) continue;
      const x = x0 + w / 2 + (az / 60) * (w / 2 - 10);
      const y = isIrst ? (y0 + h * 0.54) : (y0 + h - 6 - (d / RNG) * (h - 26));
      const stale = tr.age > 2.5, sel = R.tgt === tr.e.id;
      ctx.fillStyle = sel ? '#ffea55' : stale ? 'rgba(255,170,80,0.45)' : (isIrst ? '#fa5' : HG);
      if (stale) txt(ctx, '?', x, y + 4, ctx.fillStyle, 'center', 13);
      else if (isIrst) ctx.fillRect(x - 2, y - 10, 4, 20);
      else ctx.fillRect(x - 3, y - 3, tr.e.kind === 'bomber' ? 8 : 6, 6);
      if (sel) { ctx.strokeStyle = '#ffea55'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 7, y - (isIrst ? 12 : 7), 14, isIrst ? 24 : 14); }
    }
  }
  for (const l of linkOnly(W)) {
    const age = W.t - l.t, est = V.madd(l.pos, l.vel, age), rel = V.sub(est, P.pos), d = V.len(rel);
    const hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]], az = Math.atan2(V.dot(rel, hr), V.dot(rel, hf)) * R2D; if (Math.abs(az) > 60 || d > RNG) continue;
    const x = x0 + w / 2 + (az / 60) * (w / 2 - 10), y = y0 + h - 6 - (d / RNG) * (h - 26), sel = R.tgt === l.e.id;
    ctx.strokeStyle = sel ? '#ffea55' : '#6cf'; ctx.lineWidth = 1.5; octagon(ctx, x, y, 5); ctx.stroke();
  }
}

// 10-A) 동구권 구형 아날로그 RWR — SPO-15LM "베료자(Beryoza)" 충실 구현 (도면 A~I 전체 반영)
function drawRwrSpo15(ctx, W) {
  const bw = 180, bh = 212;
  const bx = VW - bw - 14, by = VH - bh - 12;
  const cx = bx + bw / 2, cy = by + 84;
  const rwr = W.rwr || [];

  // 주위협 1기 선정 (미사일 발사 > STT 록온 > 최고 신호강도 RWS)
  const scoreOf = (it) => {
    if (it.missile && !it.irMissile) return 3000 + (it.pwr || 0) * 1000 - (it.d || 0) * 0.001;
    if (!it.missile && it.mode === 'STT') return 2000 + (it.pwr || 0) * 1000 - (it.d || 0) * 0.001;
    if (!it.missile) return 1000 + (it.pwr || 0) * 1000 - (it.d || 0) * 0.001;
    return 0;
  };
  let primary = null, bestScore = 0;
  for (let i = 0; i < rwr.length; i++) {
    const it = rwr[i];
    if (it.irMissile && it.maws) continue; // SPO-15LM은 레이더 경보 계기
    const sc = scoreOf(it);
    if (sc > bestScore) { bestScore = sc; primary = it; }
  }
  const hasRadarLaunch = rwr.some((it) => it.missile && !it.irMissile);
  const launchBlink = hasRadarLaunch && (((W.t * 6) | 0) % 2 === 0);

  // 방위각 -> SPO-15LM 이산 램프 구간 매핑 (L/R 10,30,50,90 + 후방 좌/우)
  const sectorKeys = (brgRad) => {
    let deg = ((brgRad * R2D) % 360 + 540) % 360 - 180; // [-180, +180]
    const abs = Math.abs(deg);
    const side = deg < 0 ? 'L' : 'R';
    if (abs <= 5) return ['L10', 'R10'];
    if (abs <= 15) return [side + '10'];
    if (abs <= 22) return [side + '10', side + '30'];
    if (abs <= 38) return [side + '30'];
    if (abs <= 44) return [side + '30', side + '50'];
    if (abs <= 65) return [side + '50'];
    if (abs <= 75) return [side + '50', side + '90'];
    if (abs <= 105) return [side + '90'];
    if (abs >= 165) return ['LR', 'RR'];
    return [side + 'R'];
  };

  const primLamps = new Set(primary ? sectorKeys(primary.brg || 0) : []);
  const secLamps = new Set();
  const activeCats = new Set();
  for (let i = 0; i < rwr.length; i++) {
    const it = rwr[i];
    if (it.irMissile && it.maws) continue;
    const cat = it.cat || (it.code === 'S' ? 'X' : 'П');
    activeCats.add(cat);
    if (it !== primary) {
      for (const k of sectorKeys(it.brg || 0)) secLamps.add(k);
    }
  }
  const primCat = primary ? (primary.cat || (primary.code === 'S' ? 'X' : 'П')) : null;

  const dialPt = (degCw, rad) => {
    const a = degCw * D2R;
    return [cx + Math.sin(a) * rad, cy - Math.cos(a) * rad];
  };

  ctx.save();

  // 무광 흑요석 계기 하우징 (둥근 모서리 + 코너 볼트)
  const rCorn = 12;
  ctx.beginPath();
  ctx.moveTo(bx + rCorn, by);
  ctx.lineTo(bx + bw - rCorn, by);
  ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + rCorn);
  ctx.lineTo(bx + bw, by + bh - rCorn);
  ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - rCorn, by + bh);
  ctx.lineTo(bx + rCorn, by + bh);
  ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - rCorn);
  ctx.lineTo(bx, by + rCorn);
  ctx.quadraticCurveTo(bx, by, bx + rCorn, by);
  ctx.closePath();
  ctx.fillStyle = 'rgba(7, 10, 12, 0.94)';
  ctx.fill();
  ctx.strokeStyle = launchBlink ? '#ff3a3a' : 'rgba(92, 108, 114, 0.72)';
  ctx.lineWidth = launchBlink ? 2.2 : 1.5;
  ctx.stroke();

  // 미세 계기 식별 각인
  txt(ctx, 'СПО-15', bx + 9, by + 13, 'rgba(130, 146, 152, 0.55)', 'left', 8);

  // [G] 중앙 미사일 발사 적색 점멸 원반 (자함 실루엣 배면)
  ctx.beginPath();
  ctx.arc(cx, cy, 27, 0, Math.PI * 2);
  if (launchBlink) {
    ctx.fillStyle = '#ff2222';
    ctx.shadowColor = '#ff2222';
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = hasRadarLaunch ? 'rgba(120, 22, 22, 0.55)' : 'rgba(52, 16, 16, 0.34)';
    ctx.fill();
  }

  // [D] 주위협 상대 신호강도 링 (15개 캡슐 세그먼트, 자함 마커 E에서 시계방향 점등)
  const litSegs = primary ? clamp(Math.round((primary.pwr || 0.2) * 15), 1, 15) : 0;
  const rPwr = 39;
  for (let k = 0; k < 15; k++) {
    const midDeg = (k - 7) * 21; // -147°(좌하단) -> 0°(상단) -> +147°(우하단)
    const a0 = (midDeg - 6.8 - 90) * D2R;
    const a1 = (midDeg + 6.8 - 90) * D2R;
    const on = k < litSegs;
    ctx.beginPath();
    ctx.arc(cx, cy, rPwr, a0, a1);
    ctx.lineCap = 'round';
    ctx.lineWidth = 6.2;
    ctx.strokeStyle = on ? '#ffe033' : '#353b3f';
    if (on) { ctx.shadowColor = 'rgba(255, 224, 51, 0.55)'; ctx.shadowBlur = 5; }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.lineCap = 'butt';

  // [E] 자함 기준 마커 (좌하단 신호강도 시작점 황색 소형 삼각형)
  const [ex, ey] = dialPt(-160, 41);
  ctx.fillStyle = '#ffe033';
  ctx.beginPath();
  ctx.moveTo(ex - 4.5, ey - 3.5);
  ctx.lineTo(ex + 4.5, ey - 1.5);
  ctx.lineTo(ex - 1.5, ey + 5);
  ctx.closePath();
  ctx.fill();

  // [A] 상단 전원 표시등 (황색 사다리꼴)
  ctx.fillStyle = '#ffd24a';
  ctx.shadowColor = 'rgba(255, 210, 74, 0.5)';
  ctx.shadowBlur = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 2.5, cy - 61);
  ctx.lineTo(cx + 2.5, cy - 61);
  ctx.lineTo(cx + 4.2, cy - 50);
  ctx.lineTo(cx - 4.2, cy - 50);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  // 중앙 흰색 테두리 자함 실루엣 (Su-27/MiG-29형)
  ctx.fillStyle = '#06080a';
  ctx.strokeStyle = '#eef4f6';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 47);          // 기수 첨단
  ctx.lineTo(cx + 4.2, cy - 30);
  ctx.lineTo(cx + 5.5, cy - 15);
  ctx.lineTo(cx + 22, cy + 5);      // 우측 주익
  ctx.lineTo(cx + 21, cy + 12);
  ctx.lineTo(cx + 6.5, cy + 12);
  ctx.lineTo(cx + 5, cy + 20);
  ctx.lineTo(cx + 12, cy + 31);     // 우측 수평미익
  ctx.lineTo(cx + 10.5, cy + 36);
  ctx.lineTo(cx + 3.2, cy + 30);
  ctx.lineTo(cx, cy + 33);
  ctx.lineTo(cx - 3.2, cy + 30);
  ctx.lineTo(cx - 10.5, cy + 36);   // 좌측 수평미익
  ctx.lineTo(cx - 12, cy + 31);
  ctx.lineTo(cx - 5, cy + 20);
  ctx.lineTo(cx - 6.5, cy + 12);
  ctx.lineTo(cx - 21, cy + 12);     // 좌측 주익
  ctx.lineTo(cx - 22, cy + 5);
  ctx.lineTo(cx - 5.5, cy - 15);
  ctx.lineTo(cx - 4.2, cy - 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // [F] 주위협 상대 고도 반구 (상단 B = 높음, 하단 H = 낮음, 동시 점등 = 동일 고도 ±350m)
  const dy = primary ? (primary.dy || 0) : 0;
  const highOn = !!(primary && dy >= -350);
  const lowOn = !!(primary && dy <= 350);
  const rEl = 11.2, elY = cy + 1;
  // 상단 반원 B
  ctx.beginPath();
  ctx.arc(cx, elY - 1.2, rEl, Math.PI, 0, false);
  ctx.closePath();
  ctx.fillStyle = highOn ? '#ffe033' : '#262c30';
  ctx.fill();
  txt(ctx, 'B', cx, elY - 3, highOn ? '#090b0c' : '#5c666b', 'center', 9);
  // 하단 반원 H
  ctx.beginPath();
  ctx.arc(cx, elY + 1.2, rEl, 0, Math.PI, false);
  ctx.closePath();
  ctx.fillStyle = lowOn ? '#ffe033' : '#262c30';
  ctx.fill();
  txt(ctx, 'H', cx, elY + 10, lowOn ? '#090b0c' : '#5c666b', 'center', 9);

  // [B] 전방 주위협 방위 램프 (좌·우 10, 30, 50, 90) & [C] 내측 부위협 녹색 점등
  const fwdLamps = [
    { key: 'L10', deg: -17, lbl: '10' }, { key: 'R10', deg: 17, lbl: '10' },
    { key: 'L30', deg: -43, lbl: '30' }, { key: 'R30', deg: 43, lbl: '30' },
    { key: 'L50', deg: -69, lbl: '50' }, { key: 'R50', deg: 69, lbl: '50' },
    { key: 'L90', deg: -98, lbl: '90' }, { key: 'R90', deg: 98, lbl: '90' },
  ];
  for (const lm of fwdLamps) {
    // 외곽 주위협 원형 램프 (B)
    const [px, py] = dialPt(lm.deg, 67);
    const pOn = primLamps.has(lm.key);
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fillStyle = pOn ? '#ffe033' : '#3a4044';
    if (pOn) { ctx.shadowColor = 'rgba(255, 224, 51, 0.7)'; ctx.shadowBlur = 7; }
    ctx.fill();
    ctx.shadowBlur = 0;
    txt(ctx, lm.lbl, px, py + 3.5, pOn ? '#07090a' : '#15191b', 'center', 10);

    // 내측 부위협 녹색 LED (C)
    const [sx, sy] = dialPt(lm.deg, 51.5);
    const sOn = secLamps.has(lm.key);
    ctx.beginPath();
    ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = sOn ? '#39e65a' : '#2c3337';
    if (sOn) { ctx.shadowColor = '#39e65a'; ctx.shadowBlur = 5; }
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // [H] 후방 위협 표시등 (좌/우 삼각등 = 주위협, 내측 소형 점 = 부위협)
  const rearSpecs = [
    { key: 'LR', x: cx - 47, y: cy + 56, sx: cx - 33, sy: cy + 42, dir: -1 },
    { key: 'RR', x: cx + 47, y: cy + 56, sx: cx + 33, sy: cy + 42, dir: 1 },
  ];
  for (const rs of rearSpecs) {
    const pOn = primLamps.has(rs.key);
    ctx.beginPath();
    ctx.arc(rs.x, rs.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = pOn ? '#ffe033' : '#3a4044';
    if (pOn) { ctx.shadowColor = 'rgba(255, 224, 51, 0.7)'; ctx.shadowBlur = 7; }
    ctx.fill();
    ctx.shadowBlur = 0;
    // 삼각형 화살표 (좌 ◁ / 우 ▷)
    ctx.strokeStyle = pOn ? '#080a0c' : '#14181a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rs.x + rs.dir * 5.5, rs.y);
    ctx.lineTo(rs.x - rs.dir * 4.5, rs.y - 5.5);
    ctx.lineTo(rs.x - rs.dir * 4.5, rs.y + 5.5);
    ctx.closePath();
    ctx.stroke();

    // 후방 부위협 녹색 LED
    const sOn = secLamps.has(rs.key);
    ctx.beginPath();
    ctx.arc(rs.sx, rs.sy, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = sOn ? '#39e65a' : '#2c3337';
    if (sOn) { ctx.shadowColor = '#39e65a'; ctx.shadowBlur = 5; }
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // [I] 하단 위협 종류 6열 (П:전투기 / З:장거리 / X:중거리 / H:단거리 / F:조기경보 / C:AWACS)
  const cats = ['П', 'З', 'X', 'H', 'F', 'C'];
  const colW = (bw - 20) / 6;
  const pillY = by + bh - 37;
  const charY = by + bh - 12;
  for (let i = 0; i < cats.length; i++) {
    const c = cats[i];
    const colCx = bx + 10 + colW * (i + 0.5);
    const isPrimCat = primCat === c;
    const isAnyCat = activeCats.has(c);

    // 상단 주위협 황색 캡슐 바
    const pw = 21, ph = 9, pr = 4.5;
    const px0 = colCx - pw / 2;
    ctx.beginPath();
    ctx.moveTo(px0 + pr, pillY);
    ctx.lineTo(px0 + pw - pr, pillY);
    ctx.arcTo(px0 + pw, pillY, px0 + pw, pillY + pr, pr);
    ctx.arcTo(px0 + pw, pillY + ph, px0 + pw - pr, pillY + ph, pr);
    ctx.lineTo(px0 + pr, pillY + ph);
    ctx.arcTo(px0, pillY + ph, px0, pillY + pr, pr);
    ctx.arcTo(px0, pillY, px0 + pr, pillY, pr);
    ctx.closePath();
    ctx.fillStyle = isPrimCat ? '#ffe033' : '#3a4044';
    if (isPrimCat) { ctx.shadowColor = 'rgba(255, 224, 51, 0.7)'; ctx.shadowBlur = 6; }
    ctx.fill();
    ctx.shadowBlur = 0;

    // 하단 녹색 키릴 위협 종류 문자
    if (isAnyCat) { ctx.shadowColor = 'rgba(57, 230, 90, 0.65)'; ctx.shadowBlur = 5; }
    txt(ctx, c, colCx, charY, isAnyCat ? '#39e65a' : '#5e686d', 'center', 13);
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

// 10) 우하단 RWR 위협 경보기 (SPO-15LM 아날로그 자동 분기 / 디지털 스코프)
function drawRwr(ctx, W) {
  if (W && W.player && W.player.ac && typeof isSpo15Active === 'function' && isSpo15Active(W.player.ac)) {
    drawRwrSpo15(ctx, W);
    return;
  }
  const cx = VW - 105, cy = VH - 102, r = 74;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 18, 12, 0.84)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, 7); ctx.fill();
  const hasMsl = W.rwr.some((it) => it.missile);
  const hasStt = W.rwr.some((it) => it.mode === 'STT');
  ctx.strokeStyle = hasMsl ? '#ff3a3a' : hasStt ? '#ffaa33' : 'rgba(90, 205, 135, 0.6)';
  ctx.lineWidth = hasMsl ? 2.2 : 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, 7); ctx.stroke();

  // 동심원 & 십자선 & 30도 방위 눈금
  ctx.strokeStyle = 'rgba(80, 200, 120, 0.24)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.52, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
  for (let a = 0; a < 360; a += 30) {
    const rad = a * D2R;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(rad) * (r - 2), cy - Math.cos(rad) * (r - 2));
    ctx.lineTo(cx + Math.sin(rad) * (r + 6), cy - Math.cos(rad) * (r + 6));
    ctx.stroke();
  }

  // 중앙 내 기체 미니 실루엣
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.65)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy + 7);
  ctx.moveTo(cx - 8, cy + 1); ctx.lineTo(cx + 8, cy + 1);
  ctx.moveTo(cx - 4, cy + 6); ctx.lineTo(cx + 4, cy + 6);
  ctx.stroke();

  const isL150 = !!(W && W.player && W.player.ac && typeof isRussianDigitalRwr === 'function' && isRussianDigitalRwr(W.player.ac));
  txt(ctx, isL150 ? 'L-150' : 'RWR', cx, cy - r + 14, isL150 ? 'rgba(102, 224, 255, 0.85)' : 'rgba(125,255,138,0.65)', 'center', 10);
  const blink = ((W.t * 5) | 0) % 2 === 0;
  for (const it of W.rwr) {
    const rr = it.missile ? r * 0.44 : r * (0.52 + 0.44 * Math.min(it.d / 60000, 1));
    const x = cx + Math.sin(it.brg) * rr, y = cy - Math.cos(it.brg) * rr;
    if (it.missile) {
      ctx.strokeStyle = 'rgba(255, 60, 60, 0.65)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
      if (blink) {
        ctx.fillStyle = it.irMissile ? '#ff9a3c' : '#ff3333';
        ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill();
        txt(ctx, it.irMissile ? 'IR' : 'M', x, y + 4, '#fff', 'center', 11);
      }
      continue;
    }
    if (it.mode === 'STT') {
      ctx.strokeStyle = 'rgba(255, 220, 80, 0.38)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
      if (!blink) continue;
    }
    const col = it.mode === 'RWS' ? 'rgba(125,255,138,0.55)' : it.mode === 'STT' ? '#ffea55' : HG;
    ctx.strokeStyle = col; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x, y - 11); ctx.lineTo(x + 11, y); ctx.lineTo(x, y + 11); ctx.lineTo(x - 11, y); ctx.closePath(); ctx.stroke();
    txt(ctx, it.code, x, y + 4, col, 'center', 11);
  }
  ctx.restore();
}
function deathHint(c) {
  if (/SAM/.test(c) && !/공대지/.test(c)) return '대응: RWR S 점멸(록온) 시 지형 뒤로 숨거나 AGL 15m 이하로 저공, 빔 기동 + 채프, 발사 후 급선회';
  if (/AAG/.test(c)) return '대응: 대공포(4.5km)는 직선 비행에 맞는다 - 접근·이탈 시 계속 기동, 폭탄 투하 후 즉시 이탈';
  if (/공대지/.test(c)) return '대응: 폭탄 낙하 지점(CCIP)을 표적 중심에 맞춰 투하, 기총(key 4)으로 잔여 표적 처리';
  if (/SARH/.test(c)) return '대응: 적 레이더 락(STT)을 빔 기동(미사일 방위 90°)+채프로 끊을 것';
  if (/ARH/.test(c)) return '대응: 7km 내 능동화 전에 빔 기동+채프, 지형 활용 (능동화 후에도 정밀 빔 가능)';
  if (/\(IR\)/.test(c)) return '대응: 플레어 사출 + 미사일 직각 급선회';
  if (/기총/.test(c)) return '대응: 폭격기 후방 터릿(1.8km) / 호위기 근접 시 이탈';
  if (/CRASH/.test(c)) return `대응: 접지 조건 - 기어 다운, 강하율 ≤${LAND_LIM.maxSink}m/s, 속도 ≤${(LAND_LIM.maxSpeed * 1.944).toFixed(0)}kt, 비행장 구역`;
  if (/과G/.test(c)) return '대응: FCS ON 유지 (V키)';
  return '';
}
// 전투 종료 후 단일 화면 전술 요약 카드 (중복 2D 10초 궤적 스코프 제거 → 3D 리플레이 & AI 심층 분석 직결)
function drawOverlay(ctx, W) {
  if (!W.over) return;
  W.debriefHits = [];
  ctx.fillStyle = 'rgba(5, 10, 14, 0.86)'; ctx.fillRect(0, 0, VW, VH);
  const clear = W.over === 'CLEAR';
  const st = W.stats || {};
  const sf = st.shotsFired || { aam: 0, agm: 0, ashm: 0, kh47: 0, bomb: 0 };
  const ht = st.hits || { aam: 0, agm: 0, ashm: 0, kh47: 0, bomb: 0 };
  const ic = st.interceptedByEnemy || { ashm: 0, kh47: 0, agm: 0 };
  const es = st.enemySamFired || { sm2: 0, essm: 0, groundSam: 0 };

  const elapsed = Math.max(1, Math.floor(W.t - (st.startTime || 0)));
  const min = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const sec = String(elapsed % 60).padStart(2, '0');
  const rate = (h, s) => s > 0 ? `${Math.round((h / s) * 100)}% (${h}/${s})` : '0% (0/0)';

  if (clear && !W.aar && typeof buildVictoryBlackboxAar === 'function') {
    buildVictoryBlackboxAar(W);
  }
  const aar = W.aar || null;
  const unlockedTr = clear && !W.isTraining && typeof getUnlockedTrainingAfterMission === 'function' ? getUnlockedTrainingAfterMission(W) : null;

  const boxW = Math.min(980, VW - 32);
  const boxH = Math.min(unlockedTr ? 576 : 536, VH - 28);
  const bx = (VW - boxW) / 2, by = (VH - boxH) / 2;

  drawChamferBox(ctx, bx, by, boxW, boxH, 'rgba(10, 20, 18, 0.96)', clear ? '#7dff8a' : '#ff6a5a', 12, 2.4);

  let y = by + 36;
  const _mCodeFull = typeof getMissionFullTitleCode === 'function' ? getMissionFullTitleCode(W.mission) : `MISSION ${W.mission}`;
  const mainTitleStr = clear ? `${_mCodeFull} ACCOMPLISHED — TACTICAL SUMMARY` : `${_mCodeFull} FAILED — TACTICAL SUMMARY`;
  txtFit(ctx, mainTitleStr, VW / 2, y, boxW - 48, clear ? '#7dff8a' : '#ff6a5a', 'center', 23, 14);
  y += 22;

  if (!clear) {
    const causeStr = `실패 원인: ${W.deathCause || '기체 손실'}`;
    txtFit(ctx, causeStr, VW / 2, y, boxW - 56, '#ff9a8a', 'center', 14, 10);
    y += 20;
  } else if (W.unlocked && AIRCRAFT[W.unlocked]) {
    txtFit(ctx, `★ NEW AIRCRAFT UNLOCKED: ${AIRCRAFT[W.unlocked].name} (${ACES[W.unlocked] ? ACES[W.unlocked].callsign : 'SPECIAL'}) ★`, VW / 2, y, boxW - 56, '#ffd24a', 'center', 14.5, 10);
    y += 20;
  } else {
    y += 4;
  }

  // 상단 4대 핵심 지표 스트립
  drawChamferBox(ctx, bx + 24, y, boxW - 48, 30, 'rgba(6, 16, 14, 0.88)', 'rgba(125, 255, 138, 0.35)', 5, 1.2);
  txtFit(
    ctx,
    `작전 시간 ${min}:${sec}   |   격추/파괴 ${W.kills}   |   총 누적 피해량 ${Math.round(st.damageDealt || 0)}   |   잔여 HP ${Math.max(0, Math.round(W.player.hp))}`,
    VW / 2, y + 20, boxW - 72, '#eaf7ef', 'center', 13.5, 9.5
  );
  y += 40;

  // 중앙 2열 균형 레이아웃 (좌: 핵심 전술 요약 / 우: 무장 명중률 & 적 방공망 소모량)
  const footerH = unlockedTr ? 104 : 66;
  const contentH = Math.max(220, (by + boxH - footerH) - y);
  const gapX = 16;
  const leftW = Math.floor((boxW - 48 - gapX) * 0.46);
  const rightW = (boxW - 48 - gapX) - leftW;
  const lx = bx + 24, rx = lx + leftW + gapX;

  // [좌측 카드] 핵심 전술 요약
  drawChamferBox(ctx, lx, y, leftW, contentH, 'rgba(6, 16, 14, 0.90)', clear ? 'rgba(125, 255, 138, 0.38)' : 'rgba(255, 106, 90, 0.42)', 8, 1.4);
  txtFit(ctx, clear ? '■ 핵심 교전 요약 & 전술 코칭' : '■ 교전 손실 원인 & 전술 교정', lx + 14, y + 22, leftW - 28, clear ? '#7dff8a' : '#ff8a7a', 'left', 13.5, 10);

  let cy = y + 34;
  const adviceText = aar && aar.advice
    ? ('💡 전술 교정: ' + aar.advice)
    : (!clear && deathHint(W.deathCause) ? ('💡 ' + deathHint(W.deathCause)) : '💡 3D 리플레이 스튜디오에서 전체 교전 궤적과 AI 심층 분석을 확인하세요.');
  const advLines = wrapTextLines(ctx, adviceText, leftW - 36, '11.5px Consolas, monospace').slice(0, 3);
  const advH = Math.max(40, 12 + advLines.length * 15);
  const advY = y + contentH - advH - 10;

  if (aar && aar.headline) {
    const hlLines = wrapTextLines(ctx, aar.headline, leftW - 36, '12px Consolas, monospace').slice(0, 2);
    const hlH = 12 + hlLines.length * 16;
    drawChamferBox(ctx, lx + 12, cy, leftW - 24, hlH, clear ? 'rgba(18, 46, 30, 0.88)' : 'rgba(48, 18, 20, 0.88)', clear ? '#7dff8a' : '#ff6a5a', 5, 1.2);
    hlLines.forEach((ln, idx) => txtFit(ctx, ln, lx + 20, cy + 16 + idx * 16, leftW - 40, clear ? '#e2ffe8' : '#ffd2c8', 'left', 12, 9));
    cy += hlH + 8;
  }

  const factors = (aar && Array.isArray(aar.factors) && aar.factors.length > 0) ? aar.factors.slice(0, 3) : [];
  if (factors.length > 0) {
    for (const f of factors) {
      const fLines = wrapTextLines(ctx, f.text, leftW - 36, '11.5px Consolas, monospace').slice(0, 2);
      const fh = 22 + fLines.length * 14;
      if (cy + fh > advY - 8) break;
      drawChamferBox(ctx, lx + 12, cy, leftW - 24, fh, 'rgba(14, 26, 22, 0.86)', f.col || '#5cf', 5, 1.1);
      txtFit(ctx, `[${f.tag}]`, lx + 20, cy + 14, leftW - 40, f.col || '#5cf', 'left', 11.5, 9);
      fLines.forEach((ln, idx) => txtFit(ctx, ln, lx + 20, cy + 28 + idx * 14, leftW - 40, '#e4f2ea', 'left', 11, 8.5));
      cy += fh + 6;
    }
  } else {
    const fallbackHint = clear
      ? '이번 출격의 전체 3D 비행 궤적과 BVR/BFM 판정은 하단 [E] 3D 리플레이 & AI 심층 분석에서 확인할 수 있습니다.'
      : (deathHint(W.deathCause) || '전투 직전의 회피 기동 및 적기 배치는 하단 [E] 3D 리플레이에서 입체적으로 복기할 수 있습니다.');
    const fbLines = wrapTextLines(ctx, fallbackHint, leftW - 36, '12px Consolas, monospace');
    fbLines.forEach((ln, idx) => {
      if (cy + 16 < advY - 8) {
        txtFit(ctx, ln, lx + 16, cy + 14 + idx * 18, leftW - 32, '#c8dcd2', 'left', 12, 9.5);
      }
    });
  }

  drawChamferBox(ctx, lx + 12, advY, leftW - 24, advH, 'rgba(28, 38, 18, 0.92)', '#ffd24a', 5, 1.3);
  advLines.forEach((ln, idx) => txtFit(ctx, ln, lx + 20, advY + 17 + idx * 15, leftW - 40, '#ffea8a', 'left', 11.5, 9));

  // [우측 카드] 무장 명중률 & 적 방공망 요격 미사일 소모량
  drawChamferBox(ctx, rx, y, rightW, contentH, 'rgba(6, 16, 14, 0.90)', 'rgba(90, 200, 155, 0.38)', 8, 1.4);
  let ry = y + 22;
  const tx = rx + 14, tw = rightW - 28;
  txtFit(ctx, '■ 아군 무장 운용 및 피요격 통계', tx, ry, tw, '#7dff8a', 'left', 13.5, 10);
  ry += 12;

  const col1 = tx + 10, col2 = tx + tw * 0.45, col3 = tx + tw * 0.74;
  const col1W = Math.max(70, tw * 0.45 - 16);
  const col2W = Math.max(60, tw * 0.29 - 8);
  const col3W = Math.max(55, tw * 0.26 - 8);
  const rowH = 28;
  const rows = [
    ['무장 분류', '명중률 (명중/발사)', '적 방공 요격', true],
    ['공대공 미사일 (AAM)', rate(ht.aam, sf.aam), '-', false],
    ['대함 미사일 (ASHM)', rate(ht.ashm, sf.ashm), `${ic.ashm}발 요격`, false],
    ['극초음속 (Kh-47M2)', rate(ht.kh47, sf.kh47), `${ic.kh47}발 요격`, false],
    ['공대지 유도무장 / 폭탄', rate(ht.agm + ht.bomb, sf.agm + sf.bomb), `${ic.agm}발 요격`, false],
  ];

  for (let i = 0; i < rows.length; i++) {
    const [c1, c2, c3, isHead] = rows[i];
    ctx.fillStyle = isHead ? 'rgba(48, 96, 68, 0.52)' : (i % 2 === 1 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.22)');
    ctx.fillRect(tx, ry, tw, rowH);
    ctx.strokeStyle = 'rgba(120, 180, 140, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx, ry, tw, rowH);
    const col = isHead ? '#ffea55' : '#e6f2ea';
    txtFit(ctx, c1, col1, ry + 19, col1W, col, 'left', 12, 9);
    txtFit(ctx, c2, col2, ry + 19, col2W, col, 'left', 12, 9);
    txtFit(ctx, c3, col3, ry + 19, col3W, !isHead && parseInt(c3, 10) > 0 ? '#ff8a6a' : col, 'left', 12, 9);
    ry += rowH;
  }

  ry += 22;
  txtFit(ctx, '■ 적 방공망 요격 미사일 소모량', tx, ry, tw, '#5cf', 'left', 13, 10);
  ry += 12;
  const samCards = [
    ['SM-2ER (장거리)', `${es.sm2}발`, '#8de4ff'],
    ['RIM-162 ESSM', `${es.essm}발`, '#ffd24a'],
    ['지상 SAM 포대', `${es.groundSam}발`, '#ff8a6a'],
  ];
  const scGap = 8, scW = Math.floor((tw - scGap * 2) / 3), scH = 44;
  for (let i = 0; i < samCards.length; i++) {
    const [lbl, val, col] = samCards[i];
    const sx = tx + i * (scW + scGap);
    drawChamferBox(ctx, sx, ry, scW, scH, 'rgba(12, 24, 24, 0.88)', 'rgba(90, 180, 165, 0.35)', 5, 1.1);
    txtFit(ctx, lbl, sx + scW / 2, ry + 16, scW - 10, '#9ab8b0', 'center', 10.5, 8);
    txtFit(ctx, val, sx + scW / 2, ry + 35, scW - 10, col, 'center', 14, 10);
  }

  // 하단 CTA 영역 (3D 리플레이 & AI 심층 분석을 최우선 CTA로 강조)
  const btnY = by + boxH - 52, btnH = 38;
  if (unlockedTr) {
    const trLabel = `🎯 [T] 신규 해금 훈련 즉시 시작: ${unlockedTr.title}`;
    const trW = Math.min(boxW - 48, Math.max(460, Math.ceil(measureTxtW(ctx, trLabel, 13)) + 36));
    const trH = 34, trX = VW / 2 - trW / 2, trY = btnY - 42;
    drawChamferBox(ctx, trX, trY, trW, trH, 'rgba(35, 95, 75, 0.94)', '#ffd24a', 6, 2);
    txtFit(ctx, trLabel, trX + trW / 2, trY + 22, trW - 20, '#ffd24a', 'center', 13, 9.5);
    W.debriefHits.push({ x: trX, y: trY, w: trW, h: trH, act: 'startTraining', courseKey: unlockedTr.key });
  }
  const hasCp = !clear && W.checkpoint && W.checkpoint.saved;
  const cpFullResupply = hasCp && (W.checkpoint.resupplyMode === 'full' || (W.checkpoint.snapshot && W.checkpoint.snapshot.resupplyMode === 'full'));
  const canReplay = !W.isTraining && (W.lastReplayRecord || (W._replayRec && W._replayRec.keyframes && W._replayRec.keyframes.length > 0));
  const rowBtns = [];
  if (canReplay) {
    rowBtns.push({ label: `🎬 [E] 3D 리플레이 & AI 심층 분석`, act: 'openFullReplay', fill: 'rgba(78, 28, 96, 0.96)', stroke: '#e879ff', col: '#ffffff', weight: 1.25 });
  }
  if (hasCp) {
    const cpTag = cpFullResupply ? ' · 100% 보급' : '';
    rowBtns.push({
      label: `▶ [Enter / C] 체크포인트 재개`,
      subLabel: `${W.checkpoint.label}${cpTag}`,
      act: 'checkpoint',
      fill: 'rgba(26, 92, 128, 0.95)',
      stroke: '#7dff8a',
      col: '#ffffff',
      subCol: '#b7f9c8',
      weight: 1.55,
    });
  } else if (clear) {
    rowBtns.push({ label: `[V] 아웃트로 다시보기`, act: 'replayOutro', fill: 'rgba(36, 74, 108, 0.88)', stroke: '#6cf', col: '#fff', weight: 0.92 });
  }
  rowBtns.push({
    label: clear
      ? (W.mission === 5 ? `[Enter] 극비 명령서 수령 (CLASSIFIED)` : `[Enter] 기체 선택 / 다음 출격`)
      : (hasCp ? `[R] 격납고 / 처음부터` : `[Enter] 격납고 / 처음부터`),
    act: 'restart',
    fill: hasCp ? 'rgba(36, 46, 50, 0.88)' : 'rgba(42, 82, 52, 0.88)',
    stroke: hasCp ? '#8aa4a0' : '#7dff8a',
    col: (clear && W.mission === 5) ? '#ffd24a' : (hasCp ? '#cfe2de' : '#fff'),
    weight: hasCp ? 0.88 : 1.05,
  });

  const maxRowW = boxW - 48, gap = 12;
  const totalWeight = rowBtns.reduce((s, b) => s + b.weight, 0);
  const availW = Math.min(maxRowW, rowBtns.length === 1 ? 340 : rowBtns.length === 2 ? 680 : 900) - gap * (rowBtns.length - 1);
  const widths = rowBtns.map((b) => Math.floor(availW * (b.weight / totalWeight)));
  const totalW = widths.reduce((s, w) => s + w, 0) + gap * (rowBtns.length - 1);
  let curX = VW / 2 - totalW / 2;
  for (let i = 0; i < rowBtns.length; i++) {
    const b = rowBtns[i], bw = widths[i];
    drawChamferBox(ctx, curX, btnY, bw, btnH, b.fill, b.stroke, 6, 2);
    if (b.subLabel) {
      txtFit(ctx, b.label, curX + bw / 2, btnY + 16, bw - 14, b.col, 'center', 12, 9.5);
      txtFit(ctx, b.subLabel, curX + bw / 2, btnY + 31, bw - 14, b.subCol || '#b7f9c8', 'center', 10, 8.5);
    } else {
      txtFit(ctx, b.label, curX + bw / 2, btnY + 24, bw - 14, b.col, 'center', 13, 9);
    }
    W.debriefHits.push({ x: curX, y: btnY, w: bw, h: btnH, act: b.act });
    curX += bw + gap;
  }
}

// 인게임 ESC / P 택티컬 일시정지 & 오디오/HUD 설정 모달
function drawPauseMenu(ctx, W, view) {
  if (typeof window === 'undefined' || !window.PAUSE_UI) return;
  const ui = window.PAUSE_UI;
  ui.hits = [];
  ui.volRect = null;
  ui.bgmVolRect = null;

  const settings = window.USER_SETTINGS || { masterVolume: 0.85, bgmVolume: 0.65, muted: false, bgmMuted: false, hudCompact: false, voiceWarnings: true, glocEnabled: true };
  const hasCp = !!(W && W.checkpoint && W.checkpoint.saved);
  const nowPlaying = typeof BGM !== 'undefined' && typeof BGM.getNowPlayingInfo === 'function' ? BGM.getNowPlayingInfo() : null;

  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 14, 0.78)';
  ctx.fillRect(0, 0, VW, VH);

  const mw = Math.min(568, VW - 32);
  const mh = Math.min(hasCp ? 512 : 468, VH - 20);
  const mx = Math.floor((VW - mw) / 2);
  const my = Math.floor((VH - mh) / 2);

  drawChamferBox(ctx, mx, my, mw, mh, 'rgba(8, 18, 16, 0.96)', '#7dff8a', 12, 2.2);
  ctx.fillStyle = '#7dff8a';
  ctx.fillRect(mx + 14, my + 12, 4, 34);

  const mCode = typeof getMissionFullTitleCode === 'function' ? getMissionFullTitleCode(W.mission) : `MISSION ${W.mission}`;
  const acName = (W && W.player && W.player.ac && W.player.ac.name) ? W.player.ac.name : 'FIGHTER';
  txtFit(ctx, 'TACTICAL PAUSE // SYSTEM SETTINGS', mx + 26, my + 27, mw - 120, '#7dff8a', 'left', 17, 11);
  txtFit(ctx, `${mCode}  ·  ${acName}  ·  DIFF ${DIFF.name}`, mx + 26, my + 45, mw - 120, '#9ab8a8', 'left', 11.5, 8.5);
  txtFit(ctx, '[ESC / P] 재개', mx + mw - 18, my + 32, 95, '#5cf', 'right', 11.5, 8.5);

  let cy = my + 60;
  const px = mx + 20, pw = mw - 40;

  // [섹션 1] 효과음(SFX) & 배경음(BGM) 분리 볼륨 + RWR / 마스터 코션 미리듣기
  const audH = 164;
  drawChamferBox(ctx, px, cy, pw, audH, 'rgba(5, 14, 14, 0.90)', 'rgba(90, 200, 145, 0.40)', 8, 1.3);
  const curAc = W && W.player && W.player.ac;
  const pauseSpo15 = !!(curAc && typeof isSpo15Active === 'function' && isSpo15Active(curAc));
  const pauseL150 = !!(curAc && typeof isRussianDigitalRwr === 'function' && isRussianDigitalRwr(curAc));
  const pauseIsRu = !!(curAc && typeof isRuAc === 'function' && isRuAc(curAc.key));
  const rwrTitle = pauseSpo15
    ? '■ 오디오 설정 · SPO-15LM / Rita'
    : pauseL150
      ? '■ 오디오 설정 · L-150 / Rita'
      : '■ 오디오 설정 · AN/ALR-67 / Betty';
  txtFit(ctx, rwrTitle, px + 14, cy + 20, nowPlaying ? Math.floor(pw * 0.48) : pw - 28, pauseSpo15 ? '#ffd24a' : '#5cf', 'left', 12, 9);
  if (nowPlaying) {
    txtFit(ctx, `♪ ${nowPlaying.title}`, px + pw - 14, cy + 20, Math.floor(pw * 0.46), '#ffd24a', 'right', 11, 8.5);
  }

  // [행 1] 효과음(SFX) 볼륨 슬라이더 + 음소거 토글
  const muteW = 114, muteH = 26;
  const muteX = px + pw - muteW - 14, muteY = cy + 30;
  const volX = px + 14, volY = cy + 30, volW = Math.max(120, muteX - volX - 10), volH = 26;
  const volFrac = settings.muted ? 0 : clamp(settings.masterVolume, 0, 1);

  drawChamferBox(ctx, volX, volY, volW, volH, 'rgba(14, 28, 26, 0.92)', 'rgba(125, 255, 138, 0.45)', 5, 1.2);
  ctx.fillStyle = settings.muted ? 'rgba(130, 140, 140, 0.35)' : 'rgba(125, 255, 138, 0.38)';
  ctx.fillRect(volX + 3, volY + 3, Math.max(0, (volW - 6) * volFrac), volH - 6);
  const knobX = volX + 3 + (volW - 6) * volFrac;
  ctx.fillStyle = settings.muted ? '#899' : '#7dff8a';
  ctx.fillRect(Math.max(volX + 3, Math.min(volX + volW - 7, knobX - 2)), volY + 2, 4, volH - 4);
  txtFit(ctx, `효과음(SFX) 볼륨  ${Math.round(settings.masterVolume * 100)}%${settings.muted ? ' (MUTE)' : ''}`, volX + volW / 2, volY + 18, volW - 14, '#effaf2', 'center', 11.5, 9);
  ui.volRect = { x: volX, y: volY, w: volW, h: volH };
  ui.hits.push({ x: volX, y: volY, w: volW, h: volH, act: 'volSlider' });

  drawChamferBox(ctx, muteX, muteY, muteW, muteH, settings.muted ? 'rgba(95, 28, 32, 0.92)' : 'rgba(22, 62, 44, 0.90)', settings.muted ? '#ff6a6a' : '#7dff8a', 5, 1.5);
  txtFit(ctx, settings.muted ? '🔇 전체 음소거' : '🔊 SFX ON', muteX + muteW / 2, muteY + 18, muteW - 10, settings.muted ? '#ffb8b8' : '#d8ffe2', 'center', 11, 8.5);
  ui.hits.push({ x: muteX, y: muteY, w: muteW, h: muteH, act: 'toggleMute' });

  // [행 2] 배경음(BGM) 볼륨 슬라이더 + BGM 음소거 토글
  const bgmY = cy + 62;
  const bgmVolVal = typeof settings.bgmVolume === 'number' ? clamp(settings.bgmVolume, 0, 1) : 0.65;
  const bgmMutedEff = !!(settings.muted || settings.bgmMuted);
  const bgmFrac = bgmMutedEff ? 0 : bgmVolVal;

  drawChamferBox(ctx, volX, bgmY, volW, volH, 'rgba(12, 24, 34, 0.92)', 'rgba(88, 216, 255, 0.5)', 5, 1.2);
  ctx.fillStyle = bgmMutedEff ? 'rgba(130, 140, 140, 0.30)' : 'rgba(88, 216, 255, 0.36)';
  ctx.fillRect(volX + 3, bgmY + 3, Math.max(0, (volW - 6) * bgmFrac), volH - 6);
  const bgmKnobX = volX + 3 + (volW - 6) * bgmFrac;
  ctx.fillStyle = bgmMutedEff ? '#899' : '#58d8ff';
  ctx.fillRect(Math.max(volX + 3, Math.min(volX + volW - 7, bgmKnobX - 2)), bgmY + 2, 4, volH - 4);
  txtFit(ctx, `배경음(BGM) 볼륨  ${Math.round(bgmVolVal * 100)}%${bgmMutedEff ? ' (OFF)' : ''}`, volX + volW / 2, bgmY + 18, volW - 14, '#e6f8ff', 'center', 11.5, 9);
  ui.bgmVolRect = { x: volX, y: bgmY, w: volW, h: volH };
  ui.hits.push({ x: volX, y: bgmY, w: volW, h: volH, act: 'bgmVolSlider' });

  drawChamferBox(ctx, muteX, bgmY, muteW, muteH, settings.bgmMuted ? 'rgba(95, 28, 32, 0.92)' : 'rgba(18, 48, 66, 0.90)', settings.bgmMuted ? '#ff6a6a' : '#58d8ff', 5, 1.5);
  txtFit(ctx, settings.bgmMuted ? '🔇 BGM OFF' : '🎵 BGM ON', muteX + muteW / 2, bgmY + 18, muteW - 10, settings.bgmMuted ? '#ffb8b8' : '#b8f0ff', 'center', 11, 8.5);
  ui.hits.push({ x: muteX, y: bgmY, w: muteW, h: muteH, act: 'toggleBgmMute' });

  // RWR 경보음 4종 + 마스터 코션 음성 미리듣기 버튼 행 (5버튼)
  txtFit(ctx, 'RWR & 조종석 경보음 미리듣기 (클릭 시 상태별 경보음 재생):', px + 14, cy + 112, pw - 28, '#9ab8a8', 'left', 10.5, 8.5);
  const rwrBtns = [
    { label: '신규 탐지', act: 'testRwr', cue: 'new_contact', col: '#7dff8a', fill: 'rgba(18, 48, 34, 0.88)' },
    { label: '전투기 락온', act: 'testRwr', cue: 'air_stt', col: '#ffd24a', fill: 'rgba(54, 42, 16, 0.88)' },
    { label: 'SAM 락온', act: 'testRwr', cue: 'sam_stt', col: '#ff9a3c', fill: 'rgba(58, 32, 16, 0.88)' },
    { label: '미사일 발사', act: 'testRwr', cue: 'msl_radar', col: '#ff4a5a', fill: 'rgba(68, 18, 26, 0.90)' },
    { label: pauseIsRu ? 'Rita 코션' : 'Betty 코션', act: 'testCaution', cue: null, col: '#55d8ff', fill: 'rgba(16, 42, 58, 0.90)' },
  ];
  const rbGap = 6, rbW = Math.floor((pw - 28 - rbGap * (rwrBtns.length - 1)) / rwrBtns.length), rbH = 28, rbY = cy + 122;
  for (let i = 0; i < rwrBtns.length; i++) {
    const b = rwrBtns[i], bx = px + 14 + i * (rbW + rbGap);
    drawChamferBox(ctx, bx, rbY, rbW, rbH, b.fill, b.col, 5, 1.3);
    txtFit(ctx, `♪ ${b.label}`, bx + rbW / 2, rbY + 18, rbW - 6, b.col, 'center', 10.5, 8);
    ui.hits.push({ x: bx, y: rbY, w: rbW, h: rbH, act: b.act, cue: b.cue });
  }
  cy += audH + 10;

  // [섹션 2] HUD 밀도 · 음성 경보 · 조종사 G-LOC · 조작법
  const optH = 112;
  drawChamferBox(ctx, px, cy, pw, optH, 'rgba(5, 14, 14, 0.90)', 'rgba(90, 200, 145, 0.40)', 8, 1.3);
  txtFit(ctx, '■ 전술 HUD · 시뮬레이션 경보 & 조작 가이드', px + 14, cy + 20, pw - 28, '#5cf', 'left', 12, 9);
  const halfGap = 10, halfW = Math.floor((pw - 28 - halfGap) / 2), obY1 = cy + 32, obY2 = cy + 70, obH = 30;
  const col2X = px + 14 + halfW + halfGap;

  drawChamferBox(
    ctx, px + 14, obY1, halfW, obH,
    settings.hudCompact ? 'rgba(28, 68, 86, 0.92)' : 'rgba(20, 48, 36, 0.88)',
    settings.hudCompact ? '#5cf' : '#7dff8a', 5, 1.4
  );
  txtFit(ctx, `HUD 밀도: ${settings.hudCompact ? '간소화 (COMPACT)' : '표준 (FULL)'}`, px + 14 + halfW / 2, obY1 + 20, halfW - 12, '#eefcf4', 'center', 11.5, 8.5);
  ui.hits.push({ x: px + 14, y: obY1, w: halfW, h: obH, act: 'toggleHudCompact' });

  drawChamferBox(ctx, col2X, obY1, halfW, obH, 'rgba(24, 40, 56, 0.88)', '#8de4ff', 5, 1.4);
  txtFit(ctx, '[H] 조작법 오버레이 열기/닫기', col2X + halfW / 2, obY1 + 20, halfW - 12, '#d6f2ff', 'center', 11.5, 8.5);
  ui.hits.push({ x: col2X, y: obY1, w: halfW, h: obH, act: 'toggleHelp' });

  const voiceOn = settings.voiceWarnings !== false;
  drawChamferBox(
    ctx, px + 14, obY2, halfW, obH,
    voiceOn ? 'rgba(20, 52, 42, 0.90)' : 'rgba(42, 26, 26, 0.88)',
    voiceOn ? '#7dff8a' : '#ff8a7a', 5, 1.4
  );
  txtFit(ctx, `음성 경보 (${pauseIsRu ? 'Rita' : 'Betty'}): ${voiceOn ? 'ON' : 'OFF'}`, px + 14 + halfW / 2, obY2 + 20, halfW - 12, voiceOn ? '#e6fff0' : '#ffd0ca', 'center', 11.5, 8.5);
  ui.hits.push({ x: px + 14, y: obY2, w: halfW, h: obH, act: 'toggleVoiceWarnings' });

  const glocOn = settings.glocEnabled !== false;
  drawChamferBox(
    ctx, col2X, obY2, halfW, obH,
    glocOn ? 'rgba(54, 38, 16, 0.90)' : 'rgba(24, 38, 46, 0.88)',
    glocOn ? '#ffd24a' : '#8ab', 5, 1.4
  );
  txtFit(ctx, `조종사 G-LOC (블랙아웃): ${glocOn ? 'ON' : 'OFF'}`, col2X + halfW / 2, obY2 + 20, halfW - 12, glocOn ? '#ffefba' : '#cfe0ea', 'center', 11.5, 8.5);
  ui.hits.push({ x: col2X, y: obY2, w: halfW, h: obH, act: 'toggleGlocEnabled' });

  cy += optH + 14;

  // [섹션 3] 출격 액션 버튼 (재개 / 체크포인트 / 재시작 / 격납고 복귀)
  const actH = 38;
  drawChamferBox(ctx, px, cy, pw, actH, 'rgba(28, 92, 54, 0.94)', '#7dff8a', 7, 2);
  txtFit(ctx, '▶ [ESC / P] 작전 재개 (RESUME)', px + pw / 2, cy + 24, pw - 20, '#ffffff', 'center', 14, 10);
  ui.hits.push({ x: px, y: cy, w: pw, h: actH, act: 'resume' });
  cy += actH + 10;

  if (hasCp) {
    drawChamferBox(ctx, px, cy, pw, 34, 'rgba(26, 68, 98, 0.90)', '#6cf', 6, 1.6);
    const pCpFull = W.checkpoint.resupplyMode === 'full' || (W.checkpoint.snapshot && W.checkpoint.snapshot.resupplyMode === 'full');
    txtFit(ctx, `↺ 체크포인트에서 재개 (${W.checkpoint.label}${pCpFull ? ' · 100% 보급' : ''})`, px + pw / 2, cy + 22, pw - 20, '#e6f6ff', 'center', 12.5, 9.5);
    ui.hits.push({ x: px, y: cy, w: pw, h: 34, act: 'checkpoint' });
    cy += 44;
  }

  const botW = Math.floor((pw - 10) / 2), botH = 36;
  drawChamferBox(ctx, px, cy, botW, botH, 'rgba(66, 48, 22, 0.90)', '#ffd24a', 6, 1.5);
  txtFit(ctx, '↻ 현재 미션 재시작', px + botW / 2, cy + 23, botW - 12, '#ffea9a', 'center', 12.5, 9);
  ui.hits.push({ x: px, y: cy, w: botW, h: botH, act: 'restartSortie' });

  const hngX = px + botW + 10;
  drawChamferBox(ctx, hngX, cy, botW, botH, 'rgba(68, 24, 28, 0.90)', '#ff6a6a', 6, 1.5);
  txtFit(ctx, '◀ 격납고로 복귀', hngX + botW / 2, cy + 23, botW - 12, '#ffc2c2', 'center', 12.5, 9);
  ui.hits.push({ x: hngX, y: cy, w: botW, h: botH, act: 'returnHangar' });

  ctx.restore();
}

// ---------- 메인 렌더 ----------
function renderFrame(ctx, W, view) {
  VW = view.w; VH = view.h;
  const agmZoom = (W.player.alive && W.player.wsel === 6 && (typeof isAgmActiveOnSlot6 === 'function' ? isAgmActiveOnSlot6(W.player) : W.player.hasAgm)) ? AGM.zoom : 1; // AGM-65 활성 시에만 추가 확대 (우클릭 확대와 중첩)
  FOCAL = VH * 1.25 * (view.zoom || 1) * agmZoom;
  if (W.cutscene) FOCAL = VH * 1.25 * CUTSCENE.focalMul;   // 컷신: 망원
  updateCamera(W, view.mode, 1 / 60, view);
  const pal = typeof computeSkyPalette === 'function' ? computeSkyPalette(W) : { top: [70, 120, 190], hor: [170, 205, 235], fog: [205, 224, 242], lightMul: 1 };
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, `rgb(${pal.top[0]},${pal.top[1]},${pal.top[2]})`);
  g.addColorStop(0.55, `rgb(${pal.hor[0]},${pal.hor[1]},${pal.hor[2]})`);
  g.addColorStop(1, `rgb(${pal.fog[0]},${pal.fog[1]},${pal.fog[2]})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  drawTerrain(ctx, W);
  if (typeof drawWeatherClouds3D === 'function') drawWeatherClouds3D(ctx, W, pal);
  drawWorld(ctx, W);
  if (typeof drawWeatherScreenEffects === 'function') drawWeatherScreenEffects(ctx, W, pal);
  if (W.cutscene) { drawCutsceneOverlay(ctx, W); return; }   // 컷신: HUD/오버레이 없음
  drawHud(ctx, W, view);
  drawGlocOverlay(ctx, W);
  drawMissileCam(ctx, W);
  drawKh29Pip(ctx, W);
  drawLantirnPip(ctx, W);
  if (typeof drawTrainingHud === 'function') drawTrainingHud(ctx, W);
  if (view.map) drawMap(ctx, W, view);
  drawSituationalTutorial(ctx, W);
  if (view.paused && !W.over) drawPauseMenu(ctx, W, view);
  drawOverlay(ctx, W);
}

// 마우스 근접 트랙을 선택 타겟으로 (STT 중에는 변경 안 함)
function pickTrack(W, mx, my) {
  const P = W.player, R = P.radar; if (!P.alive || P.ac.noRadar || (R.mode === 'STT' && maxStt(P) === 1)) return;
  let best = null, bd = 90;
  for (const tr of Object.values(R.tracks)) {
    if (!tr.e.alive || tr.age > 8) continue;
    const s = proj(V.madd(tr.pos, tr.vel, tr.age)); if (!s) continue;
    const dd = Math.hypot(s[0] - mx, s[1] - my); if (dd < bd) { bd = dd; best = tr.e.id; }
  }
  for (const l of linkOnly(W)) {   // 윙맨 링크 표적도 마우스로 선택
    const s = proj(V.madd(l.pos, l.vel, W.t - l.t)); if (!s) continue;
    const dd = Math.hypot(s[0] - mx, s[1] - my); if (dd < bd) { bd = dd; best = l.e.id; }
  }
  if (best != null) R.tgt = best;
}

// ---------- 기체 / 무장 선택 화면 ----------
// sel = { ai: 선택 기체 인덱스, lo: [기체별 선택 무장 인덱스], t: 애니메이션 시간(s), hits: [] (출력: 마우스 클릭 영역) }
function loadoutLabel(L, ac) {
  const parts = [];
  if (L.ac130) {
    parts.push(`105mm M102 x${L.c105 || 50}`);
    parts.push(`40mm L/60 x${L.c40 || 1200}`);
    parts.push(`20mm M61 HE x${L.gun || 2500}`);
  }
  if (L.torpedo) parts.push(torpedoName(ac) + ' x' + L.torpedo);
  if (L.asroc) parts.push(ASROC_SPEC.name + ' x' + L.asroc);
  if (L.bombs) parts.push(BOMB[L.bomb].name + ' x' + L.bombs);
  if (L.sdb) parts.push(SDB.name + ' x' + L.sdb);
  if (L.gbu31) parts.push(GBU31.name + ' x' + L.gbu31);
  if (L.gbu32) parts.push(GBU32.name + ' x' + L.gbu32);
  if (L.aasm) parts.push('AASM Hammer x' + L.aasm);
  if (L.agm) parts.push((L.agmKind === 'kab500' ? KAB.name : AGM.name) + ' x' + L.agm);
  if (L.kh59) parts.push(KH59.name + ' x' + L.kh59);
  if (L.kh69) parts.push(KH69.name + ' x' + L.kh69);
  if (L.scalp) parts.push((typeof SCALP !== 'undefined' ? SCALP.name : 'SCALP-EG') + ' x' + L.scalp);
  if (L.kh29) parts.push(KH29.name + ' x' + L.kh29);
  if (L.kh31p) parts.push(KH31P.name + ' x' + L.kh31p);
  if (L.aargm) parts.push(AARGM.name + ' x' + L.aargm);
  if (L.hasTls) parts.push('ZOI-TLS');
  if (L.mpbm) parts.push('MPBM x' + L.mpbm);
  if (L.hasIepws === true) parts.push('IEPWS');
  else if (L.hasIepws === false) parts.push('표준 고출력 레이더');
  if (L.hasRailgun) {
    const rSp = L.railgunSpec;
    parts.push(rSp ? `${rSp.name}${rSp.charges > 1 ? ' x' + rSp.charges : ''}` : 'EML 레일건');
  }
  if (L.admm) parts.push('ADMM x' + L.admm);
  if (L.bmlu) parts.push('BML-U x' + L.bmlu);
  if (L.uav45) parts.push((L.uavType === 'x40tls' ? 'X-40 TLS UAV x' : 'UAV-45 x') + L.uav45);
  if (L.kh47) parts.push(KH47.name + ' x' + L.kh47);
  if (L.ashm) parts.push(ashmName(ac) + ' x' + L.ashm);
  if (L.aim120) {
    const nm120 = L.aim120Type ? (L.aim120Type === 'mica_em' && micaEmNgUnlocked() ? WPN.mica_em_ng.name : WPN[L.aim120Type].name) : ((ac && ac.ammoNames && ac.ammoNames.aim120) || (aim120dUnlocked() ? 'AIM-120D' : 'AIM-120C'));
    parts.push(nm120 + ' x' + L.aim120);
  }
  if (L.aim7) parts.push((L.aim7Type ? WPN[L.aim7Type].name : aim7pUnlocked() ? 'AIM-7P' : 'AIM-7M') + ' x' + L.aim7);
  if (L.aim9) {
    const nm9 = L.aim9Type ? (L.aim9Type === 'mica_ir' && micaIrNgUnlocked() ? WPN.mica_ir_ng.name : WPN[L.aim9Type].name) : ((ac && ac.ammoNames && ac.ammoNames.aim9) || 'AIM-9X');
    parts.push(nm9 + ' x' + L.aim9);
  }
  if (L.gunPod === true) parts.push('GAU-22/A 건포드');
  else if (L.gunPod === false) parts.push('기총 미장착');
  return parts.join(' + ');
}
const SEL_COL = { a10: [112, 122, 114], ac130: [96, 104, 110], rafale: [132, 144, 158], rafale_f5: [118, 134, 154], f16: [150, 160, 178], f16v: [165, 180, 200], f15: [140, 150, 170], f15ex: [155, 165, 185], f18: [150, 165, 185], ea18g: [110, 130, 140], su24: [120, 135, 115], su34: [130, 140, 125], tu22: [110, 120, 130], mig31: [138, 146, 158], mig31k: [118, 126, 140], su27: [142, 162, 182], su33: [115, 138, 165], su35: [165, 165, 150], f22: [100, 108, 124], su57: [135, 146, 152], f35c: [115, 124, 138], f35b: [122, 132, 146], f35c_nuke: [92, 98, 110], x40: [222, 224, 228], cfa44: [78, 84, 102], pwmk1: [58, 62, 74], adfx02: [215, 220, 228] };
const MISSION_NAMES = { 1: '요격', 2: '대공망 제압', 3: '강철의 폭풍', 4: '해상 함대 돌파', 5: '비상 탈출', 6: '협곡 침투', 7: '정의와 자유', 8: '100만의 생명', 9: '육상 전함 저지선', 10: '샹들리에', 12: '스톤헨지', 13: '국경 없는 하늘', 11: '아레나·자유비행' };
const ARENA_OPTIONS = {
  modes: [
    { key: 'FREE', name: '자유 비행 (FREE)' },
    { key: 'DUEL', name: '1:1 결투 (DUEL)' },
    { key: 'SQUAD', name: '편대 교전 (SQUAD)' },
    { key: 'WAVE', name: '무한 웨이브 (WAVE)' },
  ],
  enemies: [
    { key: 'NONE', name: '없음 (비행/폭격 연습)' },
    { key: '16', name: 'F-16C Fighting Falcon' },
    { key: '15', name: 'F-15E Strike Eagle' },
    { key: '18', name: 'F/A-18E Super Hornet' },
    { key: '27', name: 'Su-27SM Flanker (R-73)' },
    { key: '33', name: 'Su-33 Flanker-D (R-27ER/R-73)' },
    { key: 'MIX', name: '동·서방 혼성 편대 (F-16/15/18 + Su-27/34)' },
    { key: 'su35', name: 'Su-35S [ACE: DRAGONFLY 1]' },
    { key: 'f22', name: 'F-22A [ACE: COMMISSAR]' },
    { key: 'su57', name: 'Su-57 [ACE: GHOST 1]' },
    { key: 'x40', name: 'X-40 [ACE: NIGHTMARE 1]' },
    { key: 'adfx02', name: 'ADFX-02 [ACE: SOLO WING PIXY]' },
    { key: 'ACES', name: '3대 보스 에이스 동시 출격!' },
    { key: 'BOMBER', name: '폭격기 + 호위기 편대' },
  ],
  counts: [1, 2, 4, 6, 8],
  starts: [
    { key: 'MERGE', name: '공중 3km (즉시 도그파이트)', dist: 3000, air: true },
    { key: 'WVR',   name: '공중 12km (단거리 교전)',    dist: 12000, air: true },
    { key: 'BVR',   name: '공중 35km (표준 BVR)',       dist: 35000, air: true },
    { key: 'LGBVR', name: '공중 65km (장거리 BVR)',     dist: 65000, air: true },
    { key: 'RWY',   name: '활주로 지상 이륙 시작',       dist: 40000, air: false },
  ],
  alts: [1500, 4000, 8000],
  terrains: [
    { key: 'RING', name: '기지·산악 (표준)' },
    { key: 'SEA',  name: '해상 평지 (바다)' },
    { key: 'CANYON', name: '협곡 지형 (M6)' },
    { key: 'BLACK', name: '블랙마운틴 (M5.5)' },
  ],
  surfaces: [
    { key: 'NONE',  name: '없음' },
    { key: 'SAM',   name: 'SAM+AAG 방공진지 3곳' },
    { key: 'FLEET', name: '적 기동함대 6척 (방공가동)' },
    { key: 'DUMMY', name: '비무장 연습 표적군' },
  ],
  wingmen: [0, 1, 2, 3],
  loMissions: [
    { m: 1, name: '공대공(M1)' },
    { m: 2, name: '공대지(M2)' },
    { m: 4, name: '대함(M4)' },
    { m: 6, name: '다목적(M6)' },
  ],
};
if (typeof window !== 'undefined') window.ARENA_OPTIONS = ARENA_OPTIONS;
// ---------- 택티컬 격납고(미션 전 기체/무장 선택 & 도감) UI 헬퍼 ----------
function drawChamferBox(ctx, x, y, w, h, fill, stroke, cut, lineW) {
  const c = cut != null ? cut : 10;
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + c);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineW || 1.5; ctx.stroke(); }
}

function drawStatBar(ctx, label, valText, frac, x, y, w, col) {
  const valNeedW = Math.ceil(measureTxtW(ctx, valText, 12));
  const valMaxW = Math.min(valNeedW + 4, Math.max(70, Math.floor(w * 0.58)));
  const lblMaxW = Math.max(60, w - valMaxW - 10);
  txtFit(ctx, label, x, y, lblMaxW, '#9bc', 'left', 12, 8.5);
  txtFit(ctx, valText, x + w, y, valMaxW, '#fff', 'right', 12, 8.5);
  const by = y + 6, bh = 7, f = clamp(frac, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x, by, w, bh);
  if (f > 0) {
    ctx.fillStyle = col || '#7dff8a';
    ctx.fillRect(x, by, w * f, bh);
  }
  ctx.strokeStyle = 'rgba(125,255,138,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, by, w, bh);
}

function drawSelect(ctx, sel) {
  sel.hits = [];
  const ms = sel.mission || 1;
  const isArena = ms === 11;
  const effMs = isArena ? ((sel.arena && sel.arena.loMission) || 1) : ms;
  const order = selAcOrder(isArena ? 1 : ms);
  const n = order.length;
  sel.ai = clamp(sel.ai || 0, 0, n - 1);

  const curIdx = sel.ai;
  const baseKey = order[curIdx];
  const toggleM = AC_MASTERY[baseKey];
  const toggleable = !!(toggleM && !toggleM.swap && !toggleM.inspectOnlyToggle && acMasteryOn(baseKey));
  const ac = AIRCRAFT[effectiveAcKey(baseKey, baseKey === 'f35c' ? !!(sel.acUp && sel.acUp[curIdx]) : (sel.acUp && sel.acUp[curIdx]))];
  const list = loadoutsOf(ac, effMs);
  const curLoIdx = clamp(sel.lo[curIdx] || 0, 0, list.length - 1);
  const curL = list[curLoIdx];

  // 1) 배경 전술 격자 그리드
  ctx.fillStyle = '#050b0e';
  ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(70, 180, 120, 0.08)';
  ctx.lineWidth = 1;
  const gStep = 44, gOff = (sel.t * 8) % gStep;
  for (let x = -gOff; x < VW; x += gStep) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
  for (let y = -gOff; y < VH; y += gStep) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

  const padX = Math.max(24, Math.floor((VW - 1360) / 2));
  const usableW = VW - padX * 2;

  // 2) 최상단 헤더 바: 1단(타이틀 + 난이도 버튼) / 2단(난이도 설명 + 마스터리 현황) / 3단(미션 탭 9개 전체 폭 균등 배치)
  const topY = 14, topH = 98;
  drawChamferBox(ctx, padX, topY, usableW, topH, 'rgba(8, 20, 16, 0.92)', 'rgba(125, 255, 138, 0.45)', 12, 1.8);

  const spUnlocked = typeof isBaseCampaignAllCleared === 'function' && isBaseCampaignAllCleared();
  if (!spUnlocked && sel.spMode) sel.spMode = false;

  // [1단 좌측] 타이틀 & 캠페인 모드 표시
  const campTitle = sel.spMode
    ? 'TACTICAL HANGAR — THE UNSUNG ACES: bird of War [SP CAMPAIGN]'
    : 'TACTICAL HANGAR — SORTIE PREPARATION [MAIN CAMPAIGN]';
  const curDiff = sel.diff || 'normal';
  const curDiffObj = DIFFICULTIES[curDiff] || DIFFICULTIES.normal;
  const diffCols = { easy: '#6cf', normal: '#7dff8a', hard: '#fa4', ace: '#ff5a5a', apex: '#e066ff', omega: '#ff3399' };
  const dOrder = typeof DIFF_ORDER !== 'undefined' ? DIFF_ORDER : ['easy', 'normal', 'hard', 'ace', 'apex', 'omega'];
  const compactHdr = usableW < 1140;
  const dw = compactHdr ? 48 : 56, dgap = 4;
  const dTotalW = dw * dOrder.length + dgap * (dOrder.length - 1);
  let dx = padX + usableW - dTotalW - 14;
  const dy = topY + 10, dh = 22;
  const spBtnW = compactHdr ? 150 : 182, spBtnX = dx - spBtnW - 6;
  const rstBtnW = compactHdr ? 92 : 104, rstBtnX = spBtnX - rstBtnW - 6;
  const repBtnW = compactHdr ? 82 : 94, repBtnX = rstBtnX - repBtnW - 6;
  const muteBtnW = compactHdr ? 54 : 64, muteBtnX = repBtnX - muteBtnW - 6;
  const bgmReadyCnt = typeof BGM !== 'undefined' && typeof BGM.getReadyCount === 'function' ? BGM.getReadyCount() : 0;
  const bgmBtnW = compactHdr ? 66 : 82, bgmBtnX = muteBtnX - bgmBtnW - 6;

  const maxHeaderLeftW = Math.max(120, bgmBtnX - (padX + 18) - 10);
  const showHeaderMast = usableW >= 980;
  const maxDiffDescW = showHeaderMast ? Math.max(260, Math.floor(usableW * 0.46)) : (usableW - 40);
  txtFit(ctx, campTitle, padX + 18, topY + 26, maxHeaderLeftW, sel.spMode ? '#ffd24a' : '#7dff8a', 'left', 18, 10.5);
  const diffDescLine = ((curDiff === 'apex' || curDiff === 'omega') && typeof getAiProfileSummary === 'function')
    ? `난이도 [${curDiffObj.name}]: ${getAiProfileSummary(curDiff)} (F키 변경)`
    : `난이도 [${curDiffObj.name}]: ${curDiffObj.desc} (F키 변경)`;
  txtFit(ctx, diffDescLine, padX + 18, topY + 46, maxDiffDescW, diffCols[curDiff] || '#7dff8a', 'left', 12, 8.5);

  // [1단 우측] BGM 매니저 + 음소거 토글 + 리플레이 보관함 + 데이터 초기화 + SP 캠페인 토글 + 6단계 난이도 선택 버튼
  drawChamferBox(ctx, bgmBtnX, dy, bgmBtnW, dh, 'rgba(16, 42, 58, 0.90)', '#58d8ff', 5, 1.4);
  txtFit(ctx, bgmReadyCnt > 0 ? `🎵 BGM ${bgmReadyCnt}/11` : '🎵 BGM', bgmBtnX + bgmBtnW / 2, dy + 15, bgmBtnW - 8, '#b8f0ff', 'center', 10.5, 8);
  sel.hits.push({ x: bgmBtnX, y: dy, w: bgmBtnW, h: dh, act: 'openBgmManager' });

  const isMuted = !!(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.muted);
  drawChamferBox(ctx, muteBtnX, dy, muteBtnW, dh, isMuted ? 'rgba(85, 24, 28, 0.90)' : 'rgba(18, 48, 36, 0.88)', isMuted ? '#ff6a6a' : '#7dff8a', 5, 1.4);
  txtFit(ctx, isMuted ? '🔇 MUTE' : '🔊 SFX', muteBtnX + muteBtnW / 2, dy + 15, muteBtnW - 8, isMuted ? '#ffb0b0' : '#c8ffd8', 'center', 10.5, 8);
  sel.hits.push({ x: muteBtnX, y: dy, w: muteBtnW, h: dh, act: 'toggleMute' });

  const repCount = typeof getCachedReplayList === 'function' ? getCachedReplayList().length : 0;
  drawChamferBox(ctx, repBtnX, dy, repBtnW, dh, 'rgba(38, 22, 58, 0.90)', '#e066ff', 5, 1.4);
  txtFit(ctx, `📼 리플레이${repCount > 0 ? '(' + repCount + ')' : ''}`, repBtnX + repBtnW / 2, dy + 15, repBtnW - 8, '#f0c0ff', 'center', 10.5, 8);
  sel.hits.push({ x: repBtnX, y: dy, w: repBtnW, h: dh, act: 'openReplayArchive' });

  drawChamferBox(
    ctx, spBtnX, dy, spBtnW, dh,
    !spUnlocked ? 'rgba(20, 24, 26, 0.72)' : sel.spMode ? 'rgba(95, 65, 20, 0.92)' : 'rgba(22, 58, 72, 0.90)',
    !spUnlocked ? '#455' : sel.spMode ? '#ffd24a' : '#5cf',
    5, spUnlocked ? 1.8 : 1
  );
  const spBtnLabel = !spUnlocked
    ? '🔒 SP 캠페인 (M1~M6 클리어)'
    : sel.spMode
      ? '◀ [G] 본편 캠페인 복귀'
      : '★ [G] SP 캠페인: bird of War';
  txtFit(ctx, spBtnLabel, spBtnX + spBtnW / 2, dy + 15, spBtnW - 10, !spUnlocked ? '#788' : sel.spMode ? '#ffd24a' : '#8de4ff', 'center', 10.5, 8);
  if (spUnlocked) {
    sel.hits.push({ x: spBtnX, y: dy, w: spBtnW, h: dh, act: 'toggleSpMode' });
  }

  // [완전한 뉴 게임 / 해금 데이터 전체 초기화 버튼]
  drawChamferBox(ctx, rstBtnX, dy, rstBtnW, dh, 'rgba(65, 18, 22, 0.88)', '#ff5a5a', 5, 1.5);
  txtFit(ctx, '☢ 데이터 초기화', rstBtnX + rstBtnW / 2, dy + 15, rstBtnW - 8, '#ffb0b0', 'center', 10.5, 8);
  sel.hits.push({ x: rstBtnX, y: dy, w: rstBtnW, h: dh, act: 'openResetModal' });

  for (const dk of dOrder) {
    const dObj = DIFFICULTIES[dk], on = curDiff === dk, dc = diffCols[dk] || '#ff5';
    const onBg = dk === 'omega' ? 'rgba(85, 18, 52, 0.94)' : 'rgba(55, 45, 70, 0.90)';
    drawChamferBox(ctx, dx, dy, dw, dh, on ? onBg : 'rgba(18, 24, 24, 0.75)', on ? dc : '#355', 5, on ? 2 : 1);
    txtFit(ctx, dObj.name, dx + dw / 2, dy + 15, dw - 6, on ? dc : '#89a', 'center', 11, 8);
    sel.hits.push({ x: dx, y: dy, w: dw, h: dh, diff: dk });
    dx += dw + dgap;
  }

  // [2단 우측] 무장·기체 마스터리 현황
  if (showHeaderMast) {
    const mastMaxW = Math.max(240, usableW - maxDiffDescW - 56);
    const wpnMastStr = ['aim7', 'aim120', 'mica_ir', 'mica_em'].map((k) => masteryOn(k) ? `${MASTERY[k].name}★` : `${MASTERY[k].label} ${MASTERY_KILLS[k]}/${MASTERY[k].need}`).join(' · ');
    const acShortName = (k) => (k === 'f35c' ? 'F-35B/C(6AAM)' : k === 'su27' ? 'Su-27/33(L-150)' : k === 'tu22' ? 'Tu-22M3(L-150)' : AC_MASTERY[k].name);
    const acMastStr = Object.keys(AC_MASTERY).filter((k) => (AC_MASTERY[k].need > 0 || AC_MASTERY[k].masterNeed > 0)).map((k) => {
      const target = AC_MASTERY[k].masterNeed || AC_MASTERY[k].need;
      const done = (AC_MASTERY_KILLS[k] || 0) >= target;
      return done ? `${acShortName(k)}★` : `${k === 'su27' ? 'Su-27/33' : AC_MASTERY[k].label} ${AC_MASTERY_KILLS[k] || 0}/${target}`;
    }).join(' · ');
    txtFit(ctx, `무장: ${wpnMastStr}`, padX + usableW - 18, topY + 43, mastMaxW, '#8ab', 'right', 10, 8);
    txtFit(ctx, `기체: ${acMastStr}`, padX + usableW - 18, topY + 56, mastMaxW, '#8ab', 'right', 10, 8);
  }

  // [3단 전체 폭] 모드별로 분리된 미션 탭 (본편: M1~M6 + 아레나 / SP 모드: SP1~SP6 + 아레나)
  const tabs = sel.spMode ? [7, 8, 9, 10, 12, 13, 11] : [1, 2, 3, 4, 5, 6, 11];
  const tgap = 8;
  const availTabW = usableW - 36;
  const tw = Math.floor((availTabW - tgap * (tabs.length - 1)) / tabs.length);
  let tx = padX + 18;
  const ty = topY + 64, th = 26;
  for (const m of tabs) {
    const on = ms === m;
    const isArTab = m === 11;
    const isSpTab = typeof isSpMission === 'function' && isSpMission(m);
    const fillCol = on
      ? (isArTab ? 'rgba(35, 85, 115, 0.92)' : isSpTab ? 'rgba(95, 65, 30, 0.92)' : 'rgba(50, 95, 55, 0.88)')
      : (isArTab ? 'rgba(15, 32, 42, 0.80)' : isSpTab ? 'rgba(32, 24, 15, 0.80)' : 'rgba(18, 28, 24, 0.75)');
    const strokeCol = on
      ? (isArTab ? '#5cf' : isSpTab ? '#ffd24a' : '#ff5')
      : (isArTab ? '#379' : isSpTab ? '#863' : '#365');
    drawChamferBox(ctx, tx, ty, tw, th, fillCol, strokeCol, 6, on ? 2 : 1);

    const _mShort = typeof getMissionShortCode === 'function' ? getMissionShortCode(m) : `M${m}`;
    const labelStr = isArTab ? `★ ${MISSION_NAMES[m]}` : `${_mShort} ${MISSION_NAMES[m]}`;
    ctx.save();
    ctx.beginPath(); ctx.rect(tx + 2, ty + 1, tw - 4, th - 2); ctx.clip();
    txtFit(ctx, labelStr, tx + tw / 2, ty + 18, tw - 12, on ? (isArTab ? '#8de4ff' : '#ff5') : (isArTab ? '#7bc' : '#9ab'), 'center', 12, 8.5);
    ctx.restore();

    sel.hits.push({ x: tx, y: ty, w: tw, h: th, ms: m });
    tx += tw + tgap;
  }

  // 3) 메인 3단 레이아웃 영역 (좌: 기체 로스터 리스트 / 중: 대형 3D 쇼케이스 / 우: 제원 게이지 & 무장 선택)
  const mainY = topY + topH + 10;
  const mainH = VH - mainY - 48;

  const leftW = Math.max(240, Math.floor(usableW * 0.23));
  const rightW = Math.max(320, Math.floor(usableW * 0.31));
  const centerW = usableW - leftW - rightW - 28;
  const leftX = padX;
  const centerX = leftX + leftW + 14;
  const rightX = centerX + centerW + 14;

  // --- [좌측 패널] 기체 로스터 리스트 (최대 16대까지 카드 경계 내부에 안전하게 수납) ---
  drawChamferBox(ctx, leftX, mainY, leftW, mainH, 'rgba(8, 20, 16, 0.90)', 'rgba(90, 180, 130, 0.45)', 12, 1.5);
  txtFit(ctx, `AIRCRAFT ROSTER (${n})`, leftX + 16, mainY + 26, leftW - 108, '#7dff8a', 'left', 14, 10);
  txtFit(ctx, '↑/↓ 또는 클릭', leftX + leftW - 14, mainY + 25, 86, '#687', 'right', 11, 8.5);
  ctx.beginPath(); ctx.moveTo(leftX + 12, mainY + 36); ctx.lineTo(leftX + leftW - 12, mainY + 36);
  ctx.strokeStyle = 'rgba(125,255,138,0.25)'; ctx.lineWidth = 1; ctx.stroke();

  const listTop = mainY + 46;
  const availListH = mainH - 56;
  const slotGap = 6;
  const slotH = Math.min(52, Math.floor((availListH - slotGap * (n - 1)) / n));

  for (let i = 0; i < n; i++) {
    const bk = order[i], tm = AC_MASTERY[bk];
    const canToggle = !!(tm && !tm.swap && !tm.inspectOnlyToggle && acMasteryOn(bk));
    const itemAc = AIRCRAFT[effectiveAcKey(bk, bk === 'f35c' ? !!(sel.acUp && sel.acUp[i]) : (sel.acUp && sel.acUp[i]))];
    const on = curIdx === i;
    const sy = listTop + i * (slotH + slotGap);
    const cardX = leftX + 12, cardW = leftW - 24;

    drawChamferBox(
      ctx, cardX, sy, cardW, slotH,
      on ? 'rgba(45, 95, 60, 0.82)' : 'rgba(16, 28, 24, 0.72)',
      on ? '#ff5' : 'rgba(80, 140, 110, 0.4)',
      7, on ? 2.2 : 1
    );

    ctx.save();
    ctx.beginPath();
    ctx.rect(cardX + 2, sy + 1, cardW - 4, slotH - 2);
    ctx.clip();

    // 좌측 선택 인디케이터 바
    if (on) {
      ctx.fillStyle = '#ff5';
      ctx.fillRect(cardX, sy + 6, 4, slotH - 12);
    }

    const badgeW = 64, badgeH = 18;
    const nameMaxW = canToggle ? Math.max(80, cardW - 20 - badgeW - 8) : (cardW - 22);
    txtFit(ctx, itemAc.name, leftX + 24, sy + Math.min(22, slotH * 0.46), nameMaxW, on ? '#ff5' : '#fff', 'left', slotH < 42 ? 14 : 16, 10);
    if (slotH >= 36) {
      txtFit(ctx, itemAc.desc, leftX + 24, sy + slotH - 7, cardW - 20, on ? '#bfe8d0' : '#798', 'left', 11, 8.5);
    }

    if (canToggle) {
      const bx = cardX + cardW - 6 - badgeW, by = sy + 6;
      ctx.fillStyle = on ? 'rgba(90, 80, 20, 0.85)' : 'rgba(35, 45, 40, 0.85)';
      ctx.fillRect(bx, by, badgeW, badgeH);
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, badgeW, badgeH);
      txtFit(ctx, 'U:파생형', bx + badgeW / 2, by + 13, badgeW - 6, '#ffd24a', 'center', 10, 8.5);
    }
    ctx.restore();

    sel.hits.push({ x: cardX, y: sy, w: cardW, h: slotH, ai: i, lj: null });
  }

  // --- [중앙 패널] 대형 3D 기체 홀로그램 쇼케이스 ---
  drawChamferBox(ctx, centerX, mainY, centerW, mainH, 'rgba(8, 22, 18, 0.88)', 'rgba(90, 200, 145, 0.5)', 14, 1.8);

  // 상단 기체 타이틀 & 역할 설명 + 파생형 전환 버튼
  let tBtnW = 0;
  let tBtnLabel = '';
  if (toggleable) {
    tBtnLabel = `[U] 파생형 전환 (${ac.name})`;
    tBtnW = Math.min(Math.floor(centerW * 0.44), Math.max(176, Math.ceil(measureTxtW(ctx, tBtnLabel, 11.5)) + 20));
  }
  const titleMaxW = toggleable ? Math.max(120, centerW - tBtnW - 56) : (centerW - 48);
  txtFit(ctx, ac.name, centerX + 24, mainY + 38, titleMaxW, '#fff', 'left', 32, 15);
  txtFit(ctx, ac.desc, centerX + 24, mainY + 62, centerW - 48, '#8de4ff', 'left', 14, 9.5);

  if (toggleable) {
    const tBtnH = 26, tbx = centerX + centerW - tBtnW - 20, tby = mainY + 18;
    drawChamferBox(ctx, tbx, tby, tBtnW, tBtnH, 'rgba(70, 60, 15, 0.85)', '#ffd24a', 5, 1.5);
    txtFit(ctx, tBtnLabel, tbx + tBtnW / 2, tby + 17, tBtnW - 12, '#ffd24a', 'center', 11.5, 8.5);
    sel.hits.push({ x: tbx, y: tby, w: tBtnW, h: tBtnH, act: 'toggleMastery' });
  }

  // 기체 특수 시스템 태그 배지들 (실측 텍스트 폭 기반)
  const tags = [];
  if (ac.supercruise) tags.push(['SUPERCRUISE', '#5cf']);
  if (ac.tvc) tags.push(['TVC 추력편향', '#ff5']);
  if (ac.hasViff) tags.push(['STOVL / VIFF (X키: 0°→45°→90° 실추력 벡터링)', '#55d8ff']);
  if (ac.stealthLock) {
    const effSt = ac.stealthLock + (curL && curL.gunPod ? GAU22_POD.stealthPenalty : 0);
    tags.push([`STEALTH (${(effSt / 1000).toFixed(0)}km)`, curL && curL.gunPod ? '#ffd24a' : '#7dff8a']);
  }
  if (ac.maxStt && ac.maxStt > 1) tags.push([`MULTI-STT x${ac.maxStt}`, '#8de4ff']);
  if (ac.aesaSpotJam) tags.push(['AESA 스팟 재밍 (주 STT 1기 · 6~35km)', '#55ffff']);
  if (ac.hasRailgun) tags.push([ac.railgunSpec ? `${ac.railgunSpec.name} (DMG ${ac.railgunSpec.directDmg})` : 'EML 레일건 (30km)', '#ff5a5a']);
  else if (curL && curL.hasRailgun && curL.railgunSpec) tags.push([`${curL.railgunSpec.name}${curL.railgunSpec.charges > 1 ? ' x' + curL.railgunSpec.charges : ''} (DMG ${curL.railgunSpec.directDmg})`, '#ff5a5a']);
  if (ac.key === 'x40') tags.push(['X-40 TLS UAV x4 (무제한 저출력 TLS)', '#ff6a8a']);
  if (ac.hasAoaLimiter) tags.push(['AOA 리미터 (40G·미사일-50%)', '#ff9a3c']);
  if (ac.key === 'pwmk1') { tags.push(['추중비 2.8 (코디움 엔진)', '#ffd24a']); tags.push(['BML-U 46발 일제 살보', '#ff9a3c']); tags.push(['Dual HGP (550발·34 DMG)', '#ff7a7a']); }
  if (ac.key === 'adfx02') { tags.push(['ZOI-TLS 연속 레이저', '#ff3a5a']); tags.push(['MPBM 광역 유도산탄', '#ff9a3c']); tags.push(['IEPWS 후방 ECM+DIRCM·기총-85%', '#55d8ff']); }
  if (ac.key === 'cfa44') { tags.push(['ADMM / 쌍열 EML x2 선택', '#ff4a6a']); tags.push(['UAV-45 말레볼제 x2', '#6cf']); }
  if (ac.counterStealth) tags.push(['COUNTER-STEALTH (x2.0)', '#7dff8a']);
  if (ac.hasIrst) tags.push([ac.eotsRange ? '진화형 EOTS (거리측정)' : (ac.key === 'f35c' || ac.key === 'f35b') ? 'EOTS 광학표적지시' : 'IRST 열상추적', '#fa5']);
  if (ac.dircm) tags.push([ac.dircm360 ? '360° 전방위 DIRCM' : 'DIRCM 레이저방어', '#ff5a5a']);
  if (ac.maws) tags.push([`MAWS 미사일경보 (${(ac.maws.range / 1000).toFixed(0)}km)`, '#ffd24a']);
  if (ac.isAc130) { tags.push(['사격 시 AI 자동회피·노칭', '#7dff8a']); tags.push(['CM 150발 (쿨타임 2.0s)', '#5cf']); }
  if (typeof hasTfrSystem === 'function' && hasTfrSystem(ac)) tags.push(['TFR 지형추적 (AGL 100m·리본가이드)', '#7dff8a']);
  if (ac.swing) tags.push(['SWING-WING 가변익', '#5cf']);
  if (ac.hasTgp) tags.push(['LANTIRN 타게팅포드', '#7dff8a']);
  if (ac.alq131) tags.push(['AN/ALQ-131 상시재머', '#8f8']);
  if (ac.hasJammer) tags.push(['ECM 광역재머', '#8f8']);
  if (ac.noRadar) tags.push(['NO RADAR (육안)', '#f86']);
  if (typeof getSpo15Info === 'function') {
    const spoInfo = getSpo15Info(ac);
    if (spoInfo) {
      if (!spoInfo.upgraded) tags.push([`SPO-15LM 아날로그 RWR (${spoInfo.kills}/${spoInfo.need}킬 시 L-150 교체)`, '#ffd24a']);
      else tags.push(['L-150 파스텔 디지털 RWR ★ (현대화 완료)', '#5cf']);
    } else if (typeof isRussianDigitalRwr === 'function' && isRussianDigitalRwr(ac)) {
      tags.push(['L-150 파스텔 디지털 RWR', '#7ad8ff']);
    }
  }

  let tagX = centerX + 24, tagY = mainY + 74;
  const maxTagW = Math.max(100, centerW - 48);
  for (const [tName, tCol] of tags) {
    const tw2 = Math.min(maxTagW, Math.ceil(measureTxtW(ctx, tName, 11)) + 18);
    if (tagX > centerX + 24 && tagX + tw2 > centerX + centerW - 20) { tagX = centerX + 24; tagY += 24; }
    ctx.fillStyle = 'rgba(15, 38, 30, 0.85)';
    ctx.fillRect(tagX, tagY, tw2, 20);
    ctx.strokeStyle = tCol; ctx.lineWidth = 1.2;
    ctx.strokeRect(tagX, tagY, tw2, 20);
    txtFit(ctx, tName, tagX + tw2 / 2, tagY + 14, tw2 - 10, tCol, 'center', 11, 8.5);
    tagX += tw2 + 8;
  }

  // 하단 스택(기체 요약 설명 -> [T] 실습 훈련장 버튼 -> [I] 상세 도감 버튼) 위치 사전 계산 (겹침 원천 차단)
  const inspLabel = '🔍 [I] 기체 · 무장 상세 도감 & 3D 뷰어 열기';
  const inspBtnH = 30;
  const inspBtnW = Math.min(centerW - 32, Math.max(300, Math.ceil(measureTxtW(ctx, inspLabel, 13)) + 32));
  const inspBtnX = centerX + (centerW - inspBtnW) / 2;
  const inspBtnY = mainY + mainH - inspBtnH - 10;

  const trForMs = (typeof TRAINING_COURSES !== 'undefined')
    ? TRAINING_COURSES.find((c) => !c.isBfmCourse && ((c.targetMission === ms && c.unlockCheck()) || (c.isStealthCourse && (ac.key === 'f22' || ac.key === 'su57' || ac.key === 'f35c' || ac.key === 'f35b') && c.unlockCheck())))
    : null;
  const trBtnH = 27;
  const trBtnY = inspBtnY - trBtnH - 8;
  const trLabel = trForMs
    ? `🎯 [T] 실습 훈련장 (BFM 3종 개방 · ${trForMs.title})`
    : '🎯 [T] BFM · 전술 실습 훈련장 (BFM 3코스 상시 개방)';
  const trBtnW = Math.min(centerW - 24, Math.max(340, Math.ceil(measureTxtW(ctx, trLabel, 11.5)) + 28));
  const trBtnX = centerX + (centerW - trBtnW) / 2;

  const savedCp = typeof loadPersistedCheckpoint === 'function' ? loadPersistedCheckpoint() : null;
  const cpCardH = savedCp ? 36 : 0;
  const cpCardW = Math.min(centerW - 24, Math.max(360, centerW - 32));
  const cpCardX = centerX + (centerW - cpCardW) / 2;
  const cpCardY = savedCp ? (trBtnY - cpCardH - 8) : trBtnY;

  const flavorShort = (typeof AC_FLAVOR !== 'undefined' && AC_FLAVOR[ac.key]) ? AC_FLAVOR[ac.key][0] : ac.desc;
  const shortLines = wrapTextLines(ctx, flavorShort, centerW - 44, '12.5px Consolas, monospace').slice(0, 2);
  const topBtnY = savedCp ? cpCardY : trBtnY;
  const descLineH = 17;
  const descBottomBaseline = topBtnY - 12;
  const descStartBaseline = descBottomBaseline - Math.max(0, shortLines.length - 1) * descLineH;
  const descTopBound = descStartBaseline - 14;

  // 중앙 대형 3D 회전 모델 렌더링 (상단 태그 및 하단 텍스트와 겹치지 않는 영역에 안전 클리핑)
  const clipTop = Math.max(mainY + 96, (tags.length ? tagY + 24 : mainY + 76));
  const clipBot = Math.max(clipTop + 60, descTopBound - 6);
  const mCx = centerX + centerW / 2, mCy = (clipTop + clipBot) / 2;
  const ang = sel.t * 0.55 + 2.4;
  const fDir = [Math.sin(ang), 0, Math.cos(ang)];
  const fake = { pos: [0, 0, 0], f: fDir, r: V.norm(V.cross([0, 1, 0], fDir)), u: [0, 1, 0], ab: true };
  const oldF = FOCAL, oc = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f };
  FOCAL = Math.min(centerW, clipBot - clipTop + 90) * 1.05;
  CAM.pos = [0, 19, -31]; CAM.f = V.norm([0, -19, 31]); CAM.r = [1, 0, 0]; CAM.u = V.cross(CAM.f, CAM.r);

  ctx.save();
  ctx.beginPath(); ctx.rect(centerX + 4, clipTop, centerW - 8, clipBot - clipTop); ctx.clip();
  ctx.translate(mCx - VW / 2, mCy - VH / 2);

  // 홀로그램 턴테이블 링 2겹
  for (const [rad, alpha] of [[11.5, 0.28], [7.5, 0.16]]) {
    ctx.strokeStyle = `rgba(110, 235, 170, ${alpha})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = 0; k <= 48; k++) {
      const a2 = (k / 48) * Math.PI * 2;
      const p = proj([Math.cos(a2) * rad, -2.2, Math.sin(a2) * rad]);
      if (p) { k === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
    }
    ctx.stroke();
  }

  drawAc(ctx, fake, SEL_COL[ac.key] || [140, 155, 170], null, 0, MODELS[ac.key]);
  ctx.restore();
  FOCAL = oldF; CAM.pos = oc.pos; CAM.r = oc.r; CAM.u = oc.u; CAM.f = oc.f;

  // 중앙 패널 하단 렌더링: 기체 요약(최상) -> [C] 저장된 체크포인트 이어하기(존재 시) -> [T] 실습 훈련장 -> [I] 상세 도감(최하)
  shortLines.forEach((ln, idx) => {
    txtFit(ctx, ln, centerX + centerW / 2, descStartBaseline + idx * descLineH, centerW - 36, '#bfe8d0', 'center', 12.5, 9.5);
  });

  if (savedCp) {
    const delW = 34;
    const resW = cpCardW - delW - 6;
    const mShort = typeof getMissionShortCode === 'function' ? getMissionShortCode(savedCp.mission) : `M${savedCp.mission}`;
    const dObj = (typeof DIFFICULTIES !== 'undefined' && DIFFICULTIES[savedCp.diffKey]) ? DIFFICULTIES[savedCp.diffKey] : null;
    const dStr = dObj ? dObj.name : (savedCp.diffKey || 'NORMAL').toUpperCase();
    const resupplyTag = savedCp.resupplyMode === 'full' ? ' · 100% 보급' : '';
    const lineMain = `▶ [C] 이어하기 [${mShort}] ${savedCp.label}`;
    const lineSub = `${savedCp.acName || savedCp.acKey} · ${dStr}${resupplyTag}`;
    drawChamferBox(ctx, cpCardX, cpCardY, resW, cpCardH, 'rgba(20, 74, 108, 0.94)', '#6cf', 6, 1.9);
    txtFit(ctx, lineMain, cpCardX + resW / 2, cpCardY + 15, resW - 16, '#ffffff', 'center', 11.5, 8.5);
    txtFit(ctx, lineSub, cpCardX + resW / 2, cpCardY + 29, resW - 16, '#9be8ff', 'center', 10, 8);
    sel.hits.push({ x: cpCardX, y: cpCardY, w: resW, h: cpCardH, act: 'resumeSavedCp' });

    const delX = cpCardX + resW + 6;
    drawChamferBox(ctx, delX, cpCardY, delW, cpCardH, 'rgba(72, 24, 28, 0.90)', '#ff6a6a', 5, 1.4);
    txtFit(ctx, '✕', delX + delW / 2, cpCardY + 23, delW - 6, '#ffb0b0', 'center', 13, 10);
    sel.hits.push({ x: delX, y: cpCardY, w: delW, h: cpCardH, act: 'discardSavedCp' });
  }

  drawChamferBox(ctx, trBtnX, trBtnY, trBtnW, trBtnH, 'rgba(28, 78, 62, 0.94)', '#ffd24a', 6, 1.7);
  txtFit(ctx, trLabel, trBtnX + trBtnW / 2, trBtnY + 18, trBtnW - 18, '#ffd24a', 'center', 11.5, 8.5);
  sel.hits.push({ x: trBtnX, y: trBtnY, w: trBtnW, h: trBtnH, act: 'openTrainingMenu' });

  drawChamferBox(ctx, inspBtnX, inspBtnY, inspBtnW, inspBtnH, 'rgba(25, 65, 85, 0.88)', '#5cf', 7, 1.8);
  txtFit(ctx, inspLabel, inspBtnX + inspBtnW / 2, inspBtnY + 20, inspBtnW - 18, '#fff', 'center', 13, 9.5);
  sel.hits.push({ x: inspBtnX, y: inspBtnY, w: inspBtnW, h: inspBtnH, act: 'inspect' });

  // --- [우측 패널] 기체 제원 게이지 바 & 무장(Loadout) 선택 + 출격 버튼 ---
  drawChamferBox(ctx, rightX, mainY, rightW, mainH, 'rgba(8, 20, 16, 0.90)', 'rgba(90, 180, 130, 0.45)', 12, 1.5);

  const barW = rightW - 36, bx = rightX + 18;
  let ry = mainY + 24;

  if (isArena && sel.arena) {
    const ar = sel.arena;
    txtFit(ctx, 'CUSTOM ARENA & FREE FLIGHT SETUP', rightX + 18, ry, barW, '#5cf', 'left', 14, 10);
    ry += 8;
    ctx.beginPath(); ctx.moveTo(rightX + 14, ry); ctx.lineTo(rightX + rightW - 14, ry);
    ctx.strokeStyle = 'rgba(90, 200, 255, 0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ry += 10;

    const drawArenaRow = (label, valStr, actPrev, actNext, valCol) => {
      const rh = 24;
      drawChamferBox(ctx, bx, ry, barW, rh, 'rgba(14, 28, 34, 0.82)', 'rgba(80, 160, 200, 0.35)', 4, 1);
      const btnW = 24, valRight = bx + barW - 6;
      const pX = bx + Math.floor(barW * 0.38);
      txtFit(ctx, label, bx + 10, ry + 16, Math.max(40, pX - bx - 14), '#9cd', 'left', 11, 8.5);
      // ◀ 버튼
      ctx.fillStyle = 'rgba(40, 80, 100, 0.75)'; ctx.fillRect(pX, ry + 3, btnW, rh - 6);
      txt(ctx, '◀', pX + btnW / 2, ry + 16, '#fff', 'center', 11);
      sel.hits.push({ x: pX, y: ry, w: btnW, h: rh, arenaAct: actPrev });
      // ▶ 버튼
      const nX = valRight - btnW;
      ctx.fillStyle = 'rgba(40, 80, 100, 0.75)'; ctx.fillRect(nX, ry + 3, btnW, rh - 6);
      txt(ctx, '▶', nX + btnW / 2, ry + 16, '#fff', 'center', 11);
      sel.hits.push({ x: nX, y: ry, w: btnW, h: rh, arenaAct: actNext });
      // 중앙 값 텍스트 (클릭 시에도 다음 항목으로 순환)
      const midX = (pX + btnW + nX) / 2;
      const midW = Math.max(40, nX - (pX + btnW) - 8);
      txtFit(ctx, valStr, midX, ry + 16, midW, valCol || '#ff5', 'center', 12, 8.5);
      sel.hits.push({ x: pX + btnW, y: ry, w: nX - (pX + btnW), h: rh, arenaAct: actNext });
      ry += rh + 5;
    };

    const mObj = ARENA_OPTIONS.modes[ar.modeIdx || 0];
    const eObj = ARENA_OPTIONS.enemies[ar.enemyIdx || 0];
    const cntVal = ARENA_OPTIONS.counts[ar.countIdx || 0];
    const stObj = ARENA_OPTIONS.starts[ar.startIdx || 0];
    const altVal = ARENA_OPTIONS.alts[ar.altIdx || 0];
    const terObj = ARENA_OPTIONS.terrains[ar.terrainIdx || 0];
    const srfObj = ARENA_OPTIONS.surfaces[ar.surfaceIdx || 0];
    const wmVal = ARENA_OPTIONS.wingmen[ar.wingmenIdx || 0];

    drawArenaRow('전투 모드', mObj.name, 'modePrev', 'modeNext', '#7dff8a');
    drawArenaRow('적기 기종', eObj.name, 'enemyPrev', 'enemyNext', eObj.key === 'NONE' ? '#9ab' : '#ff9a6a');
    drawArenaRow('적기 수량', eObj.key === 'NONE' ? '0기 (비행 연습)' : (eObj.key === 'ACES' ? '3기 (보스 전원)' : `${cntVal}기 편대`), 'cntPrev', 'cntNext', '#ffd24a');
    drawArenaRow('시작 거리', stObj.name, 'startPrev', 'startNext', '#8de4ff');
    drawArenaRow('시작 고도', stObj.air ? `AGL ${altVal.toLocaleString()}m` : '활주로 지상(0m)', 'altPrev', 'altNext', '#8de4ff');
    drawArenaRow('전장 지형', terObj.name, 'terPrev', 'terNext', '#bfe8d0');
    drawArenaRow('지상/함대', srfObj.name, 'srfPrev', 'srfNext', srfObj.key === 'NONE' ? '#9ab' : '#fa4');
    drawArenaRow('아군 윙맨', wmVal === 0 ? '없음 (단독 출격)' : `F-15E x${wmVal}기 지원`, 'wmPrev', 'wmNext', '#6cf');

    // 무한 탄약·연료 & 무적 토글 버튼 2개 나란히 배치
    const halfW = Math.floor((barW - 8) / 2), th2 = 26;
    drawChamferBox(ctx, bx, ry, halfW, th2, ar.infAmmo ? 'rgba(35, 95, 65, 0.90)' : 'rgba(20, 30, 30, 0.75)', ar.infAmmo ? '#7dff8a' : '#466', 5, 1.5);
    txtFit(ctx, `무한 탄약·연료: ${ar.infAmmo ? 'ON' : 'OFF'}`, bx + halfW / 2, ry + 17, halfW - 12, ar.infAmmo ? '#7dff8a' : '#89a', 'center', 11, 8.5);
    sel.hits.push({ x: bx, y: ry, w: halfW, h: th2, arenaAct: 'toggleInfAmmo' });

    drawChamferBox(ctx, bx + halfW + 8, ry, halfW, th2, ar.god ? 'rgba(95, 75, 25, 0.90)' : 'rgba(20, 30, 30, 0.75)', ar.god ? '#ffd24a' : '#466', 5, 1.5);
    txtFit(ctx, `무적(GOD): ${ar.god ? 'ON' : 'OFF'}`, bx + halfW + 8 + halfW / 2, ry + 17, halfW - 12, ar.god ? '#ffd24a' : '#89a', 'center', 11, 8.5);
    sel.hits.push({ x: bx + halfW + 8, y: ry, w: halfW, h: th2, arenaAct: 'toggleGod' });
    ry += th2 + 10;

    // 아레나용 임무별 무장 프리셋 탭 (공대공 / 공대지 / 대함 / 다목적)
    txtFit(ctx, 'LOADOUT PRESET (L키 전환 / W·S 선택)', rightX + 18, ry, barW, '#7dff8a', 'left', 13, 9.5);
    ry += 6;
    const loTabs = ARENA_OPTIONS.loMissions;
    const ltw = Math.floor((barW - 12) / 4);
    for (let k = 0; k < loTabs.length; k++) {
      const lt = loTabs[k], lon = effMs === lt.m;
      const lx = bx + k * (ltw + 4);
      drawChamferBox(ctx, lx, ry, ltw, 22, lon ? 'rgba(45, 95, 65, 0.90)' : 'rgba(16, 26, 24, 0.75)', lon ? '#ff5' : '#365', 4, lon ? 1.8 : 1);
      txtFit(ctx, lt.name, lx + ltw / 2, ry + 15, ltw - 8, lon ? '#ff5' : '#8ab', 'center', 11, 8.5);
      sel.hits.push({ x: lx, y: ry, w: ltw, h: 22, arenaLoM: lt.m });
    }
    ry += 28;
  } else {
    txtFit(ctx, 'PERFORMANCE SPECS', rightX + 18, ry, barW, '#7dff8a', 'left', 14, 10.5);
    ry += 10;
    ctx.beginPath(); ctx.moveTo(rightX + 14, ry); ctx.lineTo(rightX + rightW - 14, ry);
    ctx.strokeStyle = 'rgba(125,255,138,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    ry += 20;

    const wetLbf = Math.round(ac.wetN / LBF), dryLbf = Math.round(ac.dryN / LBF);
    const tbSpec = (typeof getThrottleAirbrakeSpec === 'function') ? getThrottleAirbrakeSpec(ac) : { thrUp: 0.5, sbIn: 1.0 };
    drawStatBar(ctx, '내구도 (HP)', `${ac.hp}`, ac.hp / 220, bx, ry, barW, '#7dff8a'); ry += 25;
    drawStatBar(ctx, '추력 (DRY / AB)', `${dryLbf.toLocaleString()} / ${wetLbf.toLocaleString()} lbf`, wetLbf / 75000, bx, ry, barW, '#fa4'); ry += 25;
    drawStatBar(ctx, '기동 한계 (FCS / 구조)', `${ac.fcsG}G / ${ac.structG}G`, ac.fcsG / 12, bx, ry, barW, '#5cf'); ry += 25;
    if (typeof getSpeedAgilitySpec === 'function') {
      const saSpec = getSpeedAgilitySpec(ac);
      const saCol = saSpec.band === 'LOW' ? '#7dff8a' : saSpec.band === 'HIGH' ? '#ffd24a' : '#4dc3ff';
      drawStatBar(ctx, `최적 선회속도 (${saSpec.label})`, `${saSpec.optKt} kt (선회 x${saSpec.peakMul.toFixed(2)})`, saSpec.optKt / 620, bx, ry, barW, saCol); ry += 25;
    }
    drawStatBar(ctx, '추력 응답 / 에어브레이크', `스풀업 ${(1 / tbSpec.thrUp).toFixed(1)}s  ·  브레이크 ${(1 / tbSpec.sbIn).toFixed(2)}s`, (tbSpec.thrUp * 0.5 + tbSpec.sbIn * 0.25) / 1.0, bx, ry, barW, '#8de4ff'); ry += 25;
    drawStatBar(ctx, '내부 연료량', `${ac.fuelLb.toLocaleString()} lb (AB x${ac.abMul})`, ac.fuelLb / 36000, bx, ry, barW, '#ffd24a'); ry += 25;
    const curGunCnt = (curL && curL.gunPod) ? GAU22_POD.gun : ac.gun;
    drawStatBar(ctx, `${curL && curL.gunPod ? '외장 건포드' : '내장 기관포'} (${ac.gunName || 'M61'})`, `${curGunCnt}발`, curGunCnt / 900, bx, ry, barW, '#c8f0d8'); ry += 29;

    // 무장 구성 선택 섹션
    txtFit(ctx, 'WEAPON LOADOUT (W/S 또는 클릭)', rightX + 18, ry, barW, '#7dff8a', 'left', 14, 10.5);
    ry += 10;
    ctx.beginPath(); ctx.moveTo(rightX + 14, ry); ctx.lineTo(rightX + rightW - 14, ry);
    ctx.strokeStyle = 'rgba(125,255,138,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    ry += 14;
  }

  // 우측 하단 버튼 위치 사전 계산 (무장 카드가 하단 버튼을 침범하지 않도록 경계 확인)
  const canTank = typeof canEquipDropTank === 'function' && canEquipDropTank(ac, ms);
  const launchH = 42, launchY = mainY + mainH - launchH - 14;
  const dtH = 30, dtY = launchY - dtH - 8;
  const loadoutMaxY = (canTank ? dtY : launchY) - 6;

  if (ac.slider && list.length > 1) {
    // F-15EX 슬라이더형 무장 UI
    const steps = list.length - 1;
    drawChamferBox(ctx, bx, ry, barW, 88, 'rgba(20, 42, 32, 0.80)', '#ff5', 8, 1.8);
    txtFit(ctx, loadoutLabel(curL, ac), bx + 14, ry + 24, barW - 28, '#ff5', 'left', 14, 9.5);
    txtFit(ctx, `적재 단계: ${curLoIdx + 1} / ${list.length} (↑/↓ 키 또는 바 클릭)`, bx + 14, ry + 44, barW - 28, '#bfe8d0', 'left', 12, 9);

    const sBarX = bx + 14, sBarW = barW - 28, sBarY = ry + 56, sBarH = 12, segW = sBarW / list.length;
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(sBarX, sBarY, sBarW, sBarH);
    ctx.fillStyle = '#ff5'; ctx.fillRect(sBarX, sBarY, (curLoIdx / steps) * sBarW, sBarH);
    ctx.strokeStyle = '#7dff8a'; ctx.strokeRect(sBarX, sBarY, sBarW, sBarH);
    for (let k = 0; k < list.length; k++) {
      sel.hits.push({ x: sBarX + k * segW, y: sBarY - 8, w: segW, h: sBarH + 16, ai: curIdx, lj: k });
    }
    ry += 98;
    {
      const previewP = {
        ac, st: loadoutStores(ac, curL), bombType: curL.bomb || null, bombArms: curL.bombArms || [],
        agmKind: curL.agmKind || null,
        slot1: curL.aim9Type ? (curL.aim9Type === 'mica_ir' && micaIrNgUnlocked() ? 'mica_ir_ng' : curL.aim9Type) : null,
        slot2: curL.aim120Type ? (curL.aim120Type === 'mica_em' && micaEmNgUnlocked() ? 'mica_em_ng' : curL.aim120Type) : (curL.aim120 > 0 && aim120dUnlocked() ? 'aim120d' : null),
        slot3: curL.aim7Type || (curL.aim7 > 0 && aim7pUnlocked() ? 'aim7p' : null)
      };
      const ag = storesAgility(previewP, curDiff);
      if ((ag.totalLb > 0 || ag.roll < 0.995) && ry + 14 <= loadoutMaxY) {
        txtFit(ctx, `⚠ 무장 +${Math.round(ag.totalLb).toLocaleString()}lb 기동성: 롤 ${(ag.roll * 100).toFixed(0)}% · 피치 ${(ag.pitch * 100).toFixed(0)}% (발사 시 회복)`, bx, ry + 10, barW, '#fa4', 'left', 12, 8.5);
      }
    }
  } else {
    // 일반 카드형 무장 리스트
    const cardMetas = list.map((L) => {
      const lbl = loadoutLabel(L, ac);
      const wrapped = wrapTextLines(ctx, lbl, barW - 28, '13px Consolas, monospace');
      const previewP = {
        ac, st: loadoutStores(ac, L), bombType: L.bomb || null, bombArms: L.bombArms || [],
        agmKind: L.agmKind || null,
        slot1: L.aim9Type ? (L.aim9Type === 'mica_ir' && micaIrNgUnlocked() ? 'mica_ir_ng' : L.aim9Type) : null,
        slot2: L.aim120Type ? (L.aim120Type === 'mica_em' && micaEmNgUnlocked() ? 'mica_em_ng' : L.aim120Type) : (L.aim120 > 0 && aim120dUnlocked() ? 'aim120d' : null),
        slot3: L.aim7Type || (L.aim7 > 0 && aim7pUnlocked() ? 'aim7p' : null)
      };
      const ag = storesAgility(previewP, curDiff);
      const showPen = ag.totalLb > 0 && (ag.hardMode || !!L.bombs);
      return { L, wrapped, ag, showPen };
    });
    const estH = cardMetas.reduce((acc, m) => acc + (22 + m.wrapped.length * 18 + (m.showPen ? 20 : 6) + 8), 0);
    const compactCards = (ry + estH > loadoutMaxY);
    const lStep = compactCards ? 15 : 18;
    const cGap = compactCards ? 5 : 8;

    cardMetas.forEach((m, j) => {
      const { L, wrapped, ag, showPen } = m;
      const chosen = curLoIdx === j;
      const cardH = (compactCards ? 19 : 22) + wrapped.length * lStep + (showPen ? (compactCards ? 16 : 20) : 6);
      if (ry + cardH > loadoutMaxY + 2) return;

      drawChamferBox(
        ctx, bx, ry, barW, cardH,
        chosen ? 'rgba(40, 88, 55, 0.85)' : 'rgba(16, 28, 24, 0.72)',
        chosen ? '#ff5' : 'rgba(80, 140, 110, 0.4)',
        7, chosen ? 2 : 1
      );
      txtFit(ctx, `${chosen ? '▶' : '•'} SET ${j + 1}`, bx + 12, ry + (compactCards ? 15 : 18), barW - 24, chosen ? '#ff5' : '#8ab', 'left', compactCards ? 11 : 12, 9);
      wrapped.forEach((ln, lIdx) => {
        txtFit(ctx, ln, bx + 14, ry + (compactCards ? 30 : 36) + lIdx * lStep, barW - 28, chosen ? '#fff' : '#bcd', 'left', compactCards ? 12 : 13, 9);
      });
      if (showPen) {
        const tag = ag.hardMode ? `총 무장 중량 +${Math.round(ag.totalLb).toLocaleString()}lb` : `폭탄 중량 +${(BOMB[L.bomb].lb * L.bombs).toLocaleString()}lb`;
        txtFit(ctx, `${tag} (롤 ${(ag.roll * 100).toFixed(0)}% / 피치 ${(ag.pitch * 100).toFixed(0)}%)`, bx + 14, ry + cardH - 7, barW - 28, '#fa4', 'left', 11, 8.5);
      }
      sel.hits.push({ x: bx, y: ry, w: barW, h: cardH, ai: curIdx, lj: j });
      ry += cardH + cGap;
    });
  }

  // 우측 패널 하단: [Q] 외부 보조 연료탱크(+4,000 lb) 장착 옵션 토글 버튼 + [Enter] 작전 출격 대형 버튼
  if (canTank) {
    const dtOn = !!(sel.dropTank && sel.dropTank[curIdx]);
    drawChamferBox(ctx, bx, dtY, barW, dtH, dtOn ? 'rgba(25, 78, 105, 0.90)' : 'rgba(16, 26, 28, 0.78)', dtOn ? '#5cf' : '#467', 6, dtOn ? 1.8 : 1.2);
    txtFit(ctx, `⛽ [Q] 외부 보조 연료탱크 (+4,000 lb · J홀드 투하): ${dtOn ? '장착 (ON)' : '미장착 (OFF)'}`, bx + barW / 2, dtY + 19, barW - 16, dtOn ? '#8de4ff' : '#8ab', 'center', 12, 8.5);
    sel.hits.push({ x: bx, y: dtY, w: barW, h: dtH, act: 'toggleDropTank' });
  }
  drawChamferBox(ctx, bx, launchY, barW, launchH, 'rgba(45, 115, 65, 0.92)', '#7dff8a', 8, 2.2);
  txtFit(ctx, '▶ [Enter] SORTIE LAUNCH (작전 출격)', bx + barW / 2, launchY + 26, barW - 18, '#fff', 'center', 16, 10.5);
  sel.hits.push({ x: bx, y: launchY, w: barW, h: launchH, act: 'launch' });

  // 4) 하단 조작 키 가이드 바
  const cpHint = savedCp ? '   |   C: 체크포인트 이어하기' : '';
  txtFit(ctx, `←/→(A/D): 기체 변경   |   ↑/↓(W/S): 무장 변경   |   I: 기체·무장 도감   |   M: 미션 전환   |   F: 난이도   |   U: 파생형 토글${cpHint}   |   Enter: 출격`, VW / 2, VH - 16, VW - 32, '#bfe8d0', 'center', 13, 9);

  // 5) 해금 데이터 전체 삭제용 EAM 'D-E-L-E-T-E' 보안 인증 모달 창
  if (sel.resetModal) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 10, 0.84)';
    ctx.fillRect(0, 0, VW, VH);

    const mw = Math.min(560, VW - 40), mh = 230;
    const mx = (VW - mw) / 2, my = (VH - mh) / 2;
    drawChamferBox(ctx, mx, my, mw, mh, 'rgba(20, 10, 12, 0.96)', '#ff3a3a', 12, 2.5);

    txtFit(ctx, '☢ EAM SECURITY AUTHENTICATION — FULL DATA WIPE', mx + mw / 2, my + 34, mw - 32, '#ff4a4a', 'center', 16, 10.5);
    txtFit(ctx, '지금까지 해금된 모든 기체, 기체·무장 마스터리, 미션 클리어 기록을 영구 삭제합니다.', mx + mw / 2, my + 60, mw - 32, '#ffd8d0', 'center', 12, 9);
    txtFit(ctx, '초기화하려면 키보드로 [ D - E - L - E - T - E ] 를 순서대로 입력하십시오.', mx + mw / 2, my + 82, mw - 32, '#ffea55', 'center', 13, 9.5);

    const targetCode = 'DELETE';
    const typed = sel.resetTyped || 0;
    const boxSize = 46, gap = 16;
    const totalCodeW = targetCode.length * boxSize + (targetCode.length - 1) * gap;
    let cx = mx + (mw - totalCodeW) / 2;
    const cy = my + 104;

    for (let i = 0; i < targetCode.length; i++) {
      const ch = targetCode[i];
      const isDone = i < typed;
      const isCur = i === typed;
      const fill = isDone ? 'rgba(35, 95, 55, 0.92)' : isCur ? 'rgba(95, 70, 20, 0.92)' : 'rgba(28, 18, 20, 0.85)';
      const stroke = isDone ? '#7dff8a' : isCur ? '#ffea4a' : 'rgba(255, 90, 90, 0.45)';
      drawChamferBox(ctx, cx, cy, boxSize, boxSize, fill, stroke, 6, isCur ? 2.4 : 1.5);
      txt(ctx, ch, cx + boxSize / 2, cy + 30, isDone ? '#7dff8a' : isCur ? '#ffea4a' : 'rgba(220, 180, 180, 0.38)', 'center', 22);
      cx += boxSize + gap;
    }

    txtFit(ctx, '⚠ 순서에 맞지 않는 다른 키를 누르거나 바깥을 클릭하면 즉시 삭제가 취소됩니다.', mx + mw / 2, my + 178, mw - 32, '#ff9a8a', 'center', 12, 9);

    const cBtnW = 160, cBtnH = 28, cBtnX = mx + (mw - cBtnW) / 2, cBtnY = my + mh - 38;
    drawChamferBox(ctx, cBtnX, cBtnY, cBtnW, cBtnH, 'rgba(45, 55, 60, 0.9)', '#8ab', 5, 1.4);
    txtFit(ctx, '취소 (ESC / 클릭)', cBtnX + cBtnW / 2, cBtnY + 18, cBtnW - 14, '#fff', 'center', 12, 9);
    sel.hits.push({ x: cBtnX, y: cBtnY, w: cBtnW, h: cBtnH, act: 'cancelResetModal' });
    ctx.restore();
  }
}

function getLoadoutWeaponsForInspect(ac, L) {
  const items = [];
  const gunCnt = L.gunPod ? GAU22_POD.gun : ac.gun;
  if (gunCnt > 0 || ac.key === 'f35c' || ac.key === 'f35b') {
    const gName = ac.gunName || 'M61';
    const gDisp = gName.replace(/\(.*?\)/g, '').trim();
    const gLabel = (ac.key === 'f35c' || ac.key === 'f35b')
      ? (L.gunPod ? `${gDisp} 건포드 x${gunCnt}발` : `${gDisp} 건포드 미장착`)
      : `${gDisp} 기관포 x${gunCnt}발`;
    items.push({ key: gName, label: gLabel, slot: 'SLOT 4 [GUN]' });
  }
  if (L.aim9 > 0) {
    const k9 = L.aim9Type ? (L.aim9Type === 'mica_ir' && micaIrNgUnlocked() ? 'mica_ir_ng' : L.aim9Type) : ((ac.ammoNames && ac.ammoNames.aim9) || 'aim9');
    const disp9 = WPN[k9] ? WPN[k9].name : k9;
    items.push({ key: k9, label: `${disp9} x${L.aim9}`, slot: 'SLOT 1 [IR AAM]' });
  }
  if (L.aim120 > 0) {
    const k120 = L.aim120Type ? (L.aim120Type === 'mica_em' && micaEmNgUnlocked() ? 'mica_em_ng' : L.aim120Type) : ((ac.ammoNames && ac.ammoNames.aim120) || (aim120dUnlocked() ? 'aim120d' : 'aim120'));
    const disp120 = WPN[k120] ? WPN[k120].name : k120;
    items.push({ key: k120, label: `${disp120} x${L.aim120}`, slot: 'SLOT 2 [ARH AAM]' });
  }
  if (L.aim7 > 0) {
    const k7 = L.aim7Type ? L.aim7Type : (aim7pUnlocked() ? 'aim7p' : 'aim7');
    const disp7 = WPN[k7] ? WPN[k7].name : k7;
    items.push({ key: k7, label: `${disp7} x${L.aim7}`, slot: 'SLOT 3 [BVR AAM]' });
  }
  if (L.torpedo > 0) {
    items.push({ key: 'Mk.54 경어뢰', label: `${torpedoName(ac)} x${L.torpedo}`, slot: 'SLOT 5 [TORPEDO]' });
  }
  if (L.asroc > 0) {
    items.push({ key: 'VL-ASROC 유도장비', label: `AN/ASQ-233 VL-ASROC x${L.asroc}`, slot: 'SLOT 6 [VL-ASROC]' });
  }
  if (L.bombs > 0 && L.bomb) {
    items.push({ key: L.bomb, label: `${BOMB[L.bomb].name} x${L.bombs}`, slot: 'SLOT 5 [BOMB]' });
  }
  if (L.sdb > 0) {
    items.push({ key: 'GBU-39', label: `${SDB.name} x${L.sdb}`, slot: 'SLOT 5 [SDB GLIDE]' });
  }
  if (L.ac130) {
    items.unshift(
      { key: '105mm M102', label: `105mm M102 곡사포 x${L.c105 || 50}`, slot: 'SLOT 2 [105MM HOWITZER]' },
      { key: '40mm L/60', label: `40mm L/60 보포스 x${L.c40 || 1200}`, slot: 'SLOT 3 [40MM BOFORS]' }
    );
    const gIt = items.find((it) => it.key === '20mm M61 HE');
    if (gIt) gIt.slot = 'SLOT 5 [20MM M61 HE]';
  }
  if (L.gbu31 > 0) {
    items.push({ key: 'GBU-31', label: `${GBU31.name} x${L.gbu31}`, slot: 'SLOT 5 [JDAM]' });
  }
  if (L.gbu32 > 0) {
    items.push({ key: 'GBU-32', label: `${GBU32.name} x${L.gbu32}`, slot: 'SLOT 5 [1000LB JDAM]' });
  }
  if (L.aasm > 0) {
    items.push({ key: 'AASM', label: `AASM Hammer x${L.aasm}`, slot: 'SLOT 5 [AASM]' });
  }
  if (L.scalp > 0) {
    items.push({ key: 'SCALP-EG', label: `${typeof SCALP !== 'undefined' ? SCALP.name : 'SCALP-EG'} x${L.scalp}`, slot: 'SLOT 7 [ALCM]' });
  }
  if (L.agm > 0) {
    const kAgm = L.agmKind === 'kab500' ? 'kab500' : 'AGM-65';
    const dispAgm = L.agmKind === 'kab500' ? KAB.name : AGM.name;
    items.push({ key: kAgm, label: `${dispAgm} x${L.agm}`, slot: 'SLOT 6 [PGM]' });
  }
  if (L.kh29 > 0) items.push({ key: 'Kh-29TE', label: `${KH29.name} x${L.kh29}`, slot: 'SLOT 6 [ASM]' });
  if (L.kh31p > 0) items.push({ key: 'Kh-31P', label: `${KH31P.name} x${L.kh31p}`, slot: 'SLOT 6 [ARM]' });
  if (L.aargm > 0) items.push({ key: 'AGM-88G', label: `${AARGM.name} x${L.aargm}`, slot: 'SLOT 6 [AARGM-ER]' });
  if (L.hasTls || ac.hasTls) items.push({ key: 'ZOI-TLS 레이저', label: 'ZOI-TLS', slot: 'SLOT 0 [TLS]' });
  if (L.mpbm > 0) items.push({ key: 'MPBM (Hypersthene)', label: `MPBM x${L.mpbm}`, slot: 'SLOT 6 [MPBM]' });
  if (L.hasIepws) items.push({ key: 'IEPWS (ECM+DIRCM)', label: 'IEPWS', slot: 'MODULE [X키]' });
  if (L.admm > 0) items.push({ key: 'ADMM', label: `ADMM x${L.admm}`, slot: 'SLOT 6 [ADMM]' });
  if (L.bmlu > 0) items.push({ key: 'BML-U', label: `BML-U x${L.bmlu}`, slot: 'SLOT 6 [BML-U]' });
  if (L.uav45 > 0) {
    if (L.uavType === 'x40tls') items.push({ key: 'X-40 TLS UAV', label: `X-40 TLS UAV x${L.uav45}`, slot: 'SLOT 7 [TLS UAV]' });
    else items.push({ key: 'UAV-45', label: `UAV-45 말레볼제 x${L.uav45}`, slot: 'SLOT 7 [UAV]' });
  }
  if (L.kh59 > 0) items.push({ key: 'Kh-59ME', label: `${KH59.name} x${L.kh59}`, slot: 'SLOT 7 [CRUISE]' });
  if (L.kh69 > 0) items.push({ key: 'Kh-69', label: `${KH69.name} x${L.kh69}`, slot: 'SLOT 7 [ALCM]' });
  if (L.kh47 > 0) items.push({ key: 'Kh-47M2', label: `${KH47.name} x${L.kh47}`, slot: 'SLOT 8 [ALBM]' });
  if (L.ashm > 0) {
    const kAshm = ashmName(ac);
    items.push({ key: kAshm, label: `${kAshm} x${L.ashm}`, slot: 'SLOT 9 [ASHM]' });
  }
  if (ac.dircm) {
    items.push({ key: 'DIRCM', label: `101KS-O DIRCM x${DIRCM.charges}회`, slot: 'AUTO [DIRCM]' });
  }
  if (ac.hasTgp) {
    items.push({ key: 'LANTIRN', label: 'AN/AAQ-14 LANTIRN', slot: 'POD [TGP]' });
  }
  if (ac.alq131) {
    items.push({ key: 'ALQ-131', label: 'AN/ALQ-131', slot: 'POD [AUTO ECM]' });
  }
  if (ac.hasRailgun || L.hasRailgun) {
    const rSp = L.railgunSpec || ac.railgunSpec;
    if (rSp) items.push({ key: rSp.name, label: `${rSp.name}${rSp.charges > 1 ? ' x' + rSp.charges : ''}`, slot: 'SLOT 0 [EML]' });
    else items.push({ key: 'EML 레일건', label: 'EML', slot: 'SLOT 0 [EML]' });
  }
  if (ac.hasViff) {
    items.push({ key: 'STOVL / VIFF', label: '3BSM & 리프트 팬 (0°→45°→90°)', slot: 'MODULE [X키]' });
  }
  if (ac.hasAoaLimiter) {
    items.push({ key: 'AOA 리미터', label: 'AOA 리미터', slot: 'MODULE [X키]' });
  }
  if (ac.hasJammer) {
    items.push({ key: 'ALQ-99', label: `AN/ALQ-99 x${JAM.charges}`, slot: 'SLOT J [ECM]' });
  }
  return items;
}


// 현재 선택된 미션에서 조회 가능한 적 도감 목록 반환 (아레나 탭일 때는 전체 미션의 적 목록 통합)
function getEnemyInspectList(ms) {
  if (typeof ENEMY_ENCYCLOPEDIA === 'undefined') return [];
  if (ms === 11) {
    let all = [];
    for (const k of [1, 2, 3, 4, 5, 5.5, 6, 7, 8, 9, 10, 12, 13]) {
      if (ENEMY_ENCYCLOPEDIA[k]) all = all.concat(ENEMY_ENCYCLOPEDIA[k]);
    }
    return all;
  }
  if (ms === 5 && ENEMY_ENCYCLOPEDIA[5.5] && MISSION_CLEARS.m55) {
    return (ENEMY_ENCYCLOPEDIA[5] || []).concat(ENEMY_ENCYCLOPEDIA[5.5]);
  }
  return ENEMY_ENCYCLOPEDIA[ms] || [];
}

function hasAnyUnlockedEnemy(ms) {
  const list = getEnemyInspectList(ms);
  return list.some((it) => typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS[it.clearKey]);
}

function drawEnemyInspect(ctx, sel) {
  sel.wpnHits = [];
  const ms = sel.mission || 1;
  const list = getEnemyInspectList(ms);
  const unlockedList = list.filter((it) => typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS[it.clearKey]);
  if (!unlockedList.length) {
    sel.inspectEnemy = false;
    drawInspect(ctx, sel);
    return;
  }

  sel.enemyIdx = clamp(sel.enemyIdx || 0, 0, list.length - 1);
  if (!MISSION_CLEARS[list[sel.enemyIdx].clearKey]) {
    const firstUnlocked = list.findIndex((it) => MISSION_CLEARS[it.clearKey]);
    if (firstUnlocked >= 0) sel.enemyIdx = firstUnlocked;
  }
  const cur = list[sel.enemyIdx];

  // 배경 전술 격자 그리드 (적성 도감 테마: 붉은빛 다크 콘솔)
  ctx.fillStyle = '#090608';
  ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(210, 80, 80, 0.10)';
  ctx.lineWidth = 1;
  const step = 44, off = (sel.t * 10) % step;
  for (let x = -off; x < VW; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
  for (let y = -off; y < VH; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

  // 상단 헤더
  drawChamferBox(ctx, 32, 16, VW - 64, 58, 'rgba(26, 10, 14, 0.94)', '#ff6a5a', 10, 1.8);
  const maxEnTitleW = Math.max(280, VW - 520);
  txtFit(ctx, `HOSTILE INTELLIGENCE ARCHIVE — ${cur.name}`, 52, 42, maxEnTitleW, '#ff7a6a', 'left', 22, 13);
  const _msShortE = typeof getMissionShortCode === 'function' ? getMissionShortCode(ms) : `M${ms}`;
  txtFit(ctx, `${cur.unit}   |   미션 ${_msShortE} ${MISSION_NAMES[ms]} 적성 전력 기록`, 52, 62, maxEnTitleW, '#ffb8a8', 'left', 13, 9.5);

  const backBtnW = 190, backBtnH = 34, backBtnX = VW - 48 - backBtnW, backBtnY = 28;
  drawChamferBox(ctx, backBtnX, backBtnY, backBtnW, backBtnH, 'rgba(75, 35, 40, 0.90)', '#ff7a6a', 6, 1.5);
  txtFit(ctx, '◀ [I / Esc] 격납고 복귀', backBtnX + backBtnW / 2, backBtnY + 22, backBtnW - 14, '#fff', 'center', 13, 9.5);
  sel.wpnHits.push({ x: backBtnX, y: backBtnY, w: backBtnW, h: backBtnH, act: 'closeInspect' });

  const allyBtnW = 200, allyBtnX = backBtnX - allyBtnW - 12;
  drawChamferBox(ctx, allyBtnX, backBtnY, allyBtnW, backBtnH, 'rgba(25, 65, 55, 0.90)', '#7dff8a', 6, 1.5);
  txtFit(ctx, '🔄 [E] 아군 기체 도감으로', allyBtnX + allyBtnW / 2, backBtnY + 22, allyBtnW - 14, '#7dff8a', 'center', 13, 9.5);
  sel.wpnHits.push({ x: allyBtnX, y: backBtnY, w: allyBtnW, h: backBtnH, act: 'toggleEnemyInspect' });

  // 다중 항목/루트 탭 바 (미션 5 에이스 루트별 개별 해금 상태 표시 및 전환)
  let vpY = 86;
  if (list.length > 1) {
    const tabY = 82, tabH = 28;
    const gap = 8;
    const tabW = Math.min(230, Math.floor((VW - 64 - gap * (list.length - 1)) / list.length));
    list.forEach((it, idx) => {
      const unlocked = !!MISSION_CLEARS[it.clearKey];
      const on = idx === sel.enemyIdx;
      const tx = 32 + idx * (tabW + gap);
      const fill = on ? 'rgba(110, 35, 42, 0.92)' : unlocked ? 'rgba(36, 16, 20, 0.82)' : 'rgba(18, 14, 16, 0.72)';
      const stroke = on ? '#ffea55' : unlocked ? '#ff6a5a' : '#544';
      drawChamferBox(ctx, tx, tabY, tabW, tabH, fill, stroke, 5, on ? 2 : 1);
      const label = unlocked ? it.name.split('—')[0].trim() : '🔒 미해금 에이스 루트';
      txtFit(ctx, label, tx + tabW / 2, tabY + 19, tabW - 12, on ? '#ffea55' : unlocked ? '#ffd0c8' : '#766', 'center', 12, 8.5);
      if (unlocked) {
        sel.wpnHits.push({ x: tx, y: tabY, w: tabW, h: tabH, act: 'selectEnemyIdx', enemyIdx: idx });
      }
    });
    vpY = 118;
  }

  // 좌측 3D 모델링 뷰포트 박스
  const vpX = 32, vpW = Math.floor(VW * 0.43), vpH = VH - vpY - 52;
  drawChamferBox(ctx, vpX, vpY, vpW, vpH, 'rgba(22, 10, 14, 0.88)', '#c44', 12, 2);

  const cx = vpX + vpW / 2, cy = vpY + vpH * 0.44;
  const yaw = (sel.inspectYaw != null ? sel.inspectYaw : sel.t * 0.55);
  const pitch = (sel.inspectPitch != null ? sel.inspectPitch : 0.35);
  const zoom = sel.inspectZoom || 1.0;

  const f = [Math.sin(yaw), 0, Math.cos(yaw)];
  const fake = { pos: [0, 0, 0], f, r: V.norm(V.cross([0, 1, 0], f)), u: [0, 1, 0], ab: true };
  const oldF = FOCAL, oc = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f };
  const camDist = 34 / zoom;
  const camY = Math.sin(pitch) * camDist, camZ = -Math.cos(pitch) * camDist;
  FOCAL = Math.min(vpW, vpH) * 1.15;
  CAM.pos = [0, camY, camZ];
  CAM.f = V.norm([0, -camY, -camZ]);
  CAM.r = [1, 0, 0];
  CAM.u = V.cross(CAM.f, CAM.r);

  ctx.save();
  ctx.beginPath(); ctx.rect(vpX + 2, vpY + 2, vpW - 4, vpH - 4); ctx.clip();
  ctx.translate(cx - VW / 2, cy - VH / 2);

  ctx.strokeStyle = 'rgba(235, 90, 90, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let k = 0; k <= 48; k++) {
    const ang = (k / 48) * Math.PI * 2;
    const p = proj([Math.cos(ang) * 12, -2.2, Math.sin(ang) * 12]);
    if (p) { k === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
  }
  ctx.stroke();

  drawAc(ctx, fake, cur.col || [175, 85, 70], cur.scale || [1, 1, 1], 0, MODELS[cur.modelKey] || MODELS.f16);
  ctx.restore();
  FOCAL = oldF; CAM.pos = oc.pos; CAM.r = oc.r; CAM.u = oc.u; CAM.f = oc.f;

  // 좌측 뷰포트 하단: 적 핵심 제원 요약
  const specY = vpY + vpH - 86;
  drawChamferBox(ctx, vpX + 12, specY, vpW - 24, 74, 'rgba(14, 6, 8, 0.88)', 'rgba(210, 90, 90, 0.4)', 8, 1);
  txtFit(ctx, `• 소속: ${cur.unit}`, vpX + 24, specY + 26, vpW - 48, '#ffd8d0', 'left', 13, 9);
  txtFit(ctx, `• 제원: ${cur.specs}`, vpX + 24, specY + 52, vpW - 48, '#ff9a8a', 'left', 13, 9);
  txtFit(ctx, '마우스 드래그: 3D 모델 회전  |  휠: 줌', vpX + vpW - 14, vpY + 22, vpW - 28, '#a77', 'right', 12, 9);

  // 우측 상단 패널: 적 상세 해설
  const rpX = vpX + vpW + 20, rpW = VW - rpX - 32;
  const flBoxY = vpY, flBoxH = Math.floor(vpH * 0.48);
  drawChamferBox(ctx, rpX, flBoxY, rpW, flBoxH, 'rgba(22, 10, 14, 0.92)', '#ff6a5a', 12, 1.8);

  if (list.length > 1) {
    const enHint = '←/→ 키 또는 상단 탭 클릭으로 루트 전환';
    const enHintW = Math.min(Math.floor(rpW * 0.44), Math.ceil(measureTxtW(ctx, enHint, 12)) + 6);
    txtFit(ctx, `■ 적성 전력 상세 기록 — ${cur.name}`, rpX + 20, flBoxY + 28, Math.max(140, rpW - enHintW - 48), '#ffd24a', 'left', 17, 11);
    txtFit(ctx, enHint, rpX + rpW - 20, flBoxY + 28, enHintW, '#ff9a8a', 'right', 12, 8.5);
  } else {
    txtFit(ctx, `■ 적성 전력 상세 기록 — ${cur.name}`, rpX + 20, flBoxY + 28, rpW - 40, '#ffd24a', 'left', 17, 11);
  }
  ctx.beginPath(); ctx.moveTo(rpX + 16, flBoxY + 40); ctx.lineTo(rpX + rpW - 16, flBoxY + 40);
  ctx.strokeStyle = 'rgba(255, 105, 90, 0.3)'; ctx.lineWidth = 1; ctx.stroke();

  let fy = flBoxY + 62;
  for (const para of (cur.lines || [])) {
    const wrapped = wrapTextLines(ctx, para, rpW - 40, '13px Consolas, monospace');
    for (const ln of wrapped) {
      if (fy < flBoxY + flBoxH - 10) {
        txtFit(ctx, ln, rpX + 20, fy, rpW - 40, '#f6e8e8', 'left', 13, 9.5);
        fy += 19;
      }
    }
    fy += 5;
  }

  // 우측 하단 패널: 적 주요 무장 및 전술 특징
  const wpBoxY = flBoxY + flBoxH + 14, wpBoxH = vpY + vpH - wpBoxY;
  drawChamferBox(ctx, rpX, wpBoxY, rpW, wpBoxH, 'rgba(22, 10, 14, 0.92)', '#ff9a4a', 12, 1.8);

  txtFit(ctx, '■ 적 주요 무장 및 전술 체계', rpX + 20, wpBoxY + 26, rpW - 40, '#ff9a4a', 'left', 15, 10.5);
  ctx.beginPath(); ctx.moveTo(rpX + 16, wpBoxY + 38); ctx.lineTo(rpX + rpW - 16, wpBoxY + 38);
  ctx.strokeStyle = 'rgba(255, 155, 75, 0.3)'; ctx.lineWidth = 1; ctx.stroke();

  const wpnItems = cur.weapons || [];
  const w0 = wpnItems[0];
  if (w0) {
    txtFit(ctx, w0.title, rpX + 20, wpBoxY + 64, rpW - 40, '#ffd24a', 'left', 16, 10.5);
    txtFit(ctx, w0.sub, rpX + 20, wpBoxY + 84, rpW - 40, '#ff9a8a', 'left', 13, 9);
    let dy2 = wpBoxY + 110;
    for (const para of (w0.lines || [])) {
      const wrapped = wrapTextLines(ctx, para, rpW - 40, '13px Consolas, monospace');
      for (const ln of wrapped) {
        if (dy2 < wpBoxY + wpBoxH - 12) {
          txtFit(ctx, ln, rpX + 20, dy2, rpW - 40, '#f4e6e6', 'left', 13, 9.5);
          dy2 += 19;
        }
      }
      dy2 += 5;
    }
  }

  txtFit(ctx, 'E: 아군 기체 도감으로 복귀   |   I / Esc: 격납고 선택 화면으로 복귀   |   ←/→: 적 도감 항목 전환', VW / 2, VH - 16, VW - 32, '#ffd0c8', 'center', 13, 9);
}

function drawInspect(ctx, sel) {
  if (sel.inspectEnemy) {
    drawEnemyInspect(ctx, sel);
    return;
  }
  sel.wpnHits = [];
  const ms = sel.mission || 1, effMs = ms === 11 ? ((sel.arena && sel.arena.loMission) || 1) : ms;
  const order = selAcOrder(ms === 11 ? 1 : ms), n = order.length;
  const i = clamp(sel.ai || 0, 0, n - 1);
  const baseKey = order[i], toggleM = AC_MASTERY[baseKey], toggleable = baseKey === 'f35c' ? true : !!(toggleM && !toggleM.swap && acMasteryOn(baseKey));
  const ac = AIRCRAFT[effectiveAcKey(baseKey, sel.acUp && sel.acUp[i])];
  const list = loadoutsOf(ac, effMs), li = clamp(sel.lo[i] || 0, 0, list.length - 1), L = list[li];

  // 배경 그리드
  ctx.fillStyle = '#050b0e';
  ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(80, 190, 130, 0.10)';
  ctx.lineWidth = 1;
  const step = 44, off = (sel.t * 10) % step;
  for (let x = -off; x < VW; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
  for (let y = -off; y < VH; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

  // 상단 헤더
  drawChamferBox(ctx, 32, 16, VW - 64, 58, 'rgba(8, 22, 18, 0.92)', '#7dff8a', 10, 1.8);
  const maxInspTitleW = Math.max(280, VW - 520);
  txtFit(ctx, `AIRCRAFT & WEAPONRY ENCYCLOPEDIA — ${ac.name}`, 52, 42, maxInspTitleW, '#7dff8a', 'left', 22, 13);
  const _msShortA = typeof getMissionShortCode === 'function' ? getMissionShortCode(ms) : `M${ms}`;
  txtFit(ctx, `${ac.desc}   |   미션 ${_msShortA} (${MISSION_NAMES[ms]}) 무장 세트 [${li + 1}/${list.length}]`, 52, 62, maxInspTitleW, '#9cf', 'left', 13, 9.5);

  const backBtnW = 190, backBtnH = 34, backBtnX = VW - 48 - backBtnW, backBtnY = 28;
  drawChamferBox(ctx, backBtnX, backBtnY, backBtnW, backBtnH, 'rgba(40, 75, 60, 0.90)', '#7dff8a', 6, 1.5);
  txtFit(ctx, '◀ [I / Esc] 격납고 복귀', backBtnX + backBtnW / 2, backBtnY + 22, backBtnW - 14, '#fff', 'center', 13, 9.5);
  sel.wpnHits.push({ x: backBtnX, y: backBtnY, w: backBtnW, h: backBtnH, act: 'closeInspect' });

  const enemyUnlocked = hasAnyUnlockedEnemy(ms);
  const enBtnW = 210, enBtnX = backBtnX - enBtnW - 12;
  drawChamferBox(ctx, enBtnX, backBtnY, enBtnW, backBtnH, enemyUnlocked ? 'rgba(85, 28, 34, 0.92)' : 'rgba(24, 28, 28, 0.75)', enemyUnlocked ? '#ff6a5a' : '#566', 6, 1.5);
  txtFit(ctx, enemyUnlocked ? '🎯 [E] 미션 적성 전력 도감' : '🔒 [E] 적 도감: 클리어 필요', enBtnX + enBtnW / 2, backBtnY + 22, enBtnW - 14, enemyUnlocked ? '#ffd0c8' : '#788', 'center', 12, 9);
  if (enemyUnlocked) {
    sel.wpnHits.push({ x: enBtnX, y: backBtnY, w: enBtnW, h: backBtnH, act: 'toggleEnemyInspect' });
  }

  // 좌측 3D 모델링 뷰포트 박스
  const vpX = 32, vpY = 86, vpW = Math.floor(VW * 0.43), vpH = VH - 138;
  drawChamferBox(ctx, vpX, vpY, vpW, vpH, 'rgba(10, 22, 18, 0.88)', '#3a8', 12, 2);

  const cx = vpX + vpW / 2, cy = vpY + vpH * 0.44;
  const yaw = (sel.inspectYaw != null ? sel.inspectYaw : sel.t * 0.55);
  const pitch = (sel.inspectPitch != null ? sel.inspectPitch : 0.35);
  const zoom = sel.inspectZoom || 1.0;

  const f = [Math.sin(yaw), 0, Math.cos(yaw)];
  const fake = { pos: [0, 0, 0], f, r: V.norm(V.cross([0, 1, 0], f)), u: [0, 1, 0], ab: true };
  const oldF = FOCAL, oc = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f };
  const camDist = 34 / zoom;
  const camY = Math.sin(pitch) * camDist, camZ = -Math.cos(pitch) * camDist;
  FOCAL = Math.min(vpW, vpH) * 1.15;
  CAM.pos = [0, camY, camZ];
  CAM.f = V.norm([0, -camY, -camZ]);
  CAM.r = [1, 0, 0];
  CAM.u = V.cross(CAM.f, CAM.r);

  ctx.save();
  ctx.beginPath(); ctx.rect(vpX + 2, vpY + 2, vpW - 4, vpH - 4); ctx.clip();
  ctx.translate(cx - VW / 2, cy - VH / 2);

  ctx.strokeStyle = 'rgba(90, 220, 160, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let k = 0; k <= 48; k++) {
    const ang = (k / 48) * Math.PI * 2;
    const p = proj([Math.cos(ang) * 12, -2.2, Math.sin(ang) * 12]);
    if (p) { k === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
  }
  ctx.stroke();

  drawAc(ctx, fake, SEL_COL[ac.key] || [140, 155, 170], null, 0, MODELS[ac.key]);
  ctx.restore();
  FOCAL = oldF; CAM.pos = oc.pos; CAM.r = oc.r; CAM.u = oc.u; CAM.f = oc.f;

  // 좌측 뷰포트 하단: 기체 핵심 제원 요약
  const specY = vpY + vpH - 96;
  drawChamferBox(ctx, vpX + 12, specY, vpW - 24, 84, 'rgba(6, 14, 12, 0.88)', 'rgba(90, 180, 130, 0.4)', 8, 1);

  const sensorTxt = ac.noRadar ? '레이더 없음 (육안 교전)' : `RADAR (최대 STT ${ac.maxStt || 1}기)${ac.hasIrst ? ' + IRST' : ''}`;
  const specialTxt = [
    ac.supercruise ? '슈퍼크루징' : null,
    ac.tvc ? 'TVC 추력편향' : null,
    ac.stealthLock ? `스텔스(${(ac.stealthLock / 1000).toFixed(0)}km)` : null,
    ac.dircm ? 'DIRCM 레이저방어' : null,
    ac.swing ? '가변익(16°~69°)' : null,
    ac.hasJammer ? '광역 전자전 재머' : null,
  ].filter(Boolean).join(' · ') || '표준 전술기';

  const rwrSpecTxt = (typeof getSpo15Info === 'function' && getSpo15Info(ac))
    ? (isSpo15Active(ac) ? `SPO-15LM 아날로그 (${getSpo15Info(ac).kills}/${getSpo15Info(ac).need}킬→L-150)` : 'L-150 파스텔 디지털★')
    : (typeof isRussianDigitalRwr === 'function' && isRussianDigitalRwr(ac))
      ? 'L-150 파스텔 디지털'
      : '디지털 RWR';
  txtFit(ctx, `• 내구도(HP): ${ac.hp}   |   기동 한계: FCS ${ac.fcsG}G / 구조 ${ac.structG}G   |   내부 연료: ${ac.fuelLb.toLocaleString()} lb`, vpX + 24, specY + 24, vpW - 48, '#d8f0e2', 'left', 13, 8.5);
  txtFit(ctx, `• 엔진 추력: 드라이 ${Math.round(ac.dryN / LBF).toLocaleString()} lbf / 애프터버너 ${Math.round(ac.wetN / LBF).toLocaleString()} lbf (연비 배율 x${ac.abMul})`, vpX + 24, specY + 46, vpW - 48, '#d8f0e2', 'left', 13, 8.5);
  txtFit(ctx, `• 센서: ${sensorTxt}   |   RWR: ${rwrSpecTxt}   |   특수: ${specialTxt}`, vpX + 24, specY + 68, vpW - 48, '#8de4ff', 'left', 13, 8.5);
  txtFit(ctx, '마우스 드래그: 3D 모델 회전  |  휠: 줌', vpX + vpW - 14, vpY + 22, vpW - 28, '#789', 'right', 12, 9);

  // 우측 상단 패널: 기체 플레이버 텍스트 (해설)
  const rpX = vpX + vpW + 20, rpW = VW - rpX - 32;
  const flBoxY = vpY, flBoxH = Math.floor(vpH * 0.45);
  drawChamferBox(ctx, rpX, flBoxY, rpW, flBoxH, 'rgba(10, 22, 18, 0.92)', '#7dff8a', 12, 1.8);

  if (toggleable) {
    const tLabel = baseKey === 'f35c' ? '[U키: F-35C ↔ F-35B ↔ F-35C(Nuke) 전환]' : `[U키: ${toggleM.label} ↔ ${toggleM.name} 전환]`;
    const tHintW = Math.min(Math.floor(rpW * 0.48), Math.ceil(measureTxtW(ctx, tLabel, 12)) + 6);
    txtFit(ctx, `■ 기체 상세 해설 — ${ac.name}`, rpX + 20, flBoxY + 28, Math.max(140, rpW - tHintW - 48), '#ffd24a', 'left', 17, 11);
    txtFit(ctx, tLabel, rpX + rpW - 20, flBoxY + 28, tHintW, '#ff5', 'right', 12, 8.5);
  } else {
    txtFit(ctx, `■ 기체 상세 해설 — ${ac.name}`, rpX + 20, flBoxY + 28, rpW - 40, '#ffd24a', 'left', 17, 11);
  }
  ctx.beginPath(); ctx.moveTo(rpX + 16, flBoxY + 40); ctx.lineTo(rpX + rpW - 16, flBoxY + 40);
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.3)'; ctx.lineWidth = 1; ctx.stroke();

  const flavorParagraphs = (typeof AC_FLAVOR !== 'undefined' && AC_FLAVOR[ac.key]) || [ac.desc];
  let fy = flBoxY + 62;
  for (const para of flavorParagraphs) {
    const wrapped = wrapTextLines(ctx, para, rpW - 40, '13px Consolas, monospace');
    for (const ln of wrapped) {
      if (fy < flBoxY + flBoxH - 10) {
        txtFit(ctx, ln, rpX + 20, fy, rpW - 40, '#e8f4ec', 'left', 13, 9.5);
        fy += 19;
      }
    }
    fy += 5;
  }

  // 우측 하단 패널: 무장 목록 + 커서 오버 시 무장 상세 플레이버 텍스트
  const wpBoxY = flBoxY + flBoxH + 14, wpBoxH = vpY + vpH - wpBoxY;
  drawChamferBox(ctx, rpX, wpBoxY, rpW, wpBoxH, 'rgba(10, 22, 18, 0.92)', '#5cf', 12, 1.8);

  txtFit(ctx, `■ 탑재 무장 제원 및 해설 (무장에 마우스 커서를 올리면 상세 설명이 표시됩니다)`, rpX + 20, wpBoxY + 26, rpW - 40, '#5cf', 'left', 15, 10);
  ctx.beginPath(); ctx.moveTo(rpX + 16, wpBoxY + 38); ctx.lineTo(rpX + rpW - 16, wpBoxY + 38);
  ctx.strokeStyle = 'rgba(90, 200, 255, 0.3)'; ctx.lineWidth = 1; ctx.stroke();

  const wpnItems = getLoadoutWeaponsForInspect(ac, L);
  const listW = Math.floor(rpW * 0.36);
  let wy = wpBoxY + 48;
  const itemH = Math.min(34, Math.floor((wpBoxH - 60) / Math.max(1, wpnItems.length)) - 4);

  wpnItems.forEach((it, idx) => {
    const isHover = sel.hoverWpn === it.key || (!sel.hoverWpn && idx === 0);
    const bx = rpX + 16, by = wy, bw = listW - 20;
    drawChamferBox(ctx, bx, by, bw, itemH, isHover ? 'rgba(60, 120, 150, 0.58)' : 'rgba(20, 32, 32, 0.75)', isHover ? '#ff5' : '#356', 5, isHover ? 1.8 : 1);

    txtFit(ctx, it.slot, bx + 10, by + 12, bw - 16, isHover ? '#9cf' : '#689', 'left', 10, 8);
    txtFit(ctx, it.label, bx + 10, by + itemH - 6, bw - 16, isHover ? '#ff5' : '#d8e8e0', 'left', 12, 8.5);

    sel.wpnHits.push({ x: bx, y: by, w: bw, h: itemH, key: it.key });
    wy += itemH + 5;
  });

  // 선택/호버된 무장의 상세 플레이버 텍스트 출력 영역
  const activeWpnKey = sel.hoverWpn || (wpnItems[0] && wpnItems[0].key);
  const wf = (typeof WPN_FLAVOR !== 'undefined' && activeWpnKey) ? WPN_FLAVOR[activeWpnKey] : null;
  const descX = rpX + listW + 6, descW = rpW - listW - 22, descY = wpBoxY + 48, descH = wpBoxH - 60;

  drawChamferBox(ctx, descX, descY, descW, descH, 'rgba(6, 14, 18, 0.88)', 'rgba(90, 200, 255, 0.35)', 8, 1);

  if (wf) {
    txtFit(ctx, wf.title, descX + 16, descY + 26, descW - 32, '#ffd24a', 'left', 17, 10.5);
    txtFit(ctx, wf.sub, descX + 16, descY + 46, descW - 32, '#8de4ff', 'left', 13, 9);
    let dy2 = descY + 70;
    for (const para of wf.lines) {
      const wrapped = wrapTextLines(ctx, para, descW - 32, '13px Consolas, monospace');
      for (const ln of wrapped) {
        if (dy2 < descY + descH - 10) {
          txtFit(ctx, ln, descX + 16, dy2, descW - 32, '#e6f2ea', 'left', 13, 9.5);
          dy2 += 19;
        }
      }
      dy2 += 5;
    }
  } else {
    txtFit(ctx, '표시할 무장 정보가 없습니다.', descX + 16, descY + 36, descW - 32, '#889', 'left', 14, 10);
  }

  txtFit(ctx, 'I / Esc: 격납고 선택 화면으로 복귀   |   ←/→(A/D): 기체 변경   |   ↑/↓(W/S): 무장 세트 변경   |   Enter: 즉시 출격', VW / 2, VH - 16, VW - 32, '#bfe8d0', 'center', 13, 9);
}

function drawTrainingSelectorModal(ctx, sel) {
  if (!sel || !sel.trainingMenu || typeof TRAINING_COURSES === 'undefined') return;
  ctx.fillStyle = 'rgba(2, 8, 12, 0.84)';
  ctx.fillRect(0, 0, VW, VH);

  const mw = Math.min(980, VW - 44), mh = Math.min(620, VH - 48);
  const mx = (VW - mw) / 2, my = (VH - mh) / 2;
  drawChamferBox(ctx, mx, my, mw, mh, 'rgba(8, 22, 20, 0.97)', '#7dff8a', 12, 2.2);

  // 헤더
  txtFit(ctx, '🎯 TACTICAL FLIGHT TRAINING ACADEMY // 실습형 BFM · 전술 훈련장', mx + 24, my + 32, mw - 140, '#ffd24a', 'left', 17, 11);
  const closeW = 92, closeH = 26, closeX = mx + mw - closeW - 18, closeY = my + 14;
  drawChamferBox(ctx, closeX, closeY, closeW, closeH, 'rgba(65, 28, 28, 0.92)', '#ff7766', 5, 1.4);
  txtFit(ctx, '✕ 닫기 [ESC]', closeX + closeW / 2, closeY + 17, closeW - 10, '#fff', 'center', 11, 8.5);
  sel.trainingHits = [{ x: closeX, y: closeY, w: closeW, h: closeH, act: 'closeTrainingMenu' }];

  ctx.beginPath(); ctx.moveTo(mx + 18, my + 48); ctx.lineTo(mx + mw - 18, my + 48);
  ctx.strokeStyle = 'rgba(125,255,138,0.28)'; ctx.lineWidth = 1; ctx.stroke();

  // 섹션 1: 상시 개방 BFM 3개 코스 (가로 3열 카드)
  const bfmCourses = TRAINING_COURSES.filter((c) => c.isBfmCourse);
  const sec1Y = my + 68;
  txtFit(ctx, '[상시 개방] 기본 공중전 기동 (Wikipedia BFM 12종) — 실제 비행 조건 충족 시 단계 통과 · 단축키 [1/2/3]', mx + 24, sec1Y, mw - 48, '#6ef5c8', 'left', 13, 9.5);

  const cardGap = 14;
  const cardW = Math.floor((mw - 48 - cardGap * 2) / 3);
  const cardH = 236;
  const cardY = sec1Y + 14;
  const catCols = { ENERGY: '#6ef5c8', OFFENSE: '#ffbe55', DEFENSE: '#55d8ff' };

  bfmCourses.forEach((c, idx) => {
    const cx = mx + 24 + idx * (cardW + cardGap);
    const col = catCols[c.bfmCategory] || '#7dff8a';
    const cleared = typeof isTrainingCourseCleared === 'function' && isTrainingCourseCleared(c.key);
    drawChamferBox(ctx, cx, cardY, cardW, cardH, 'rgba(12, 32, 28, 0.92)', col, 8, 1.8);
    txtFit(ctx, `[${idx + 1}] ${c.code} · ${c.bfmCategory}`, cx + 14, cardY + 24, cardW - 90, col, 'left', 13, 9.5);
    if (cleared) {
      drawChamferBox(ctx, cx + cardW - 72, cardY + 8, 60, 20, 'rgba(28, 95, 52, 0.92)', '#7dff8a', 4, 1.2);
      txtFit(ctx, '✓ CLEAR', cx + cardW - 42, cardY + 22, 52, '#7dff8a', 'center', 10, 8);
    }
    txtFit(ctx, c.title.replace(/^BFM \w+\.\s*/, ''), cx + 14, cardY + 46, cardW - 28, '#fff', 'left', 13.5, 9.5);
    ctx.beginPath(); ctx.moveTo(cx + 12, cardY + 56); ctx.lineTo(cx + cardW - 12, cardY + 56);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1; ctx.stroke();

    // 4개 기동 리스트
    c.steps.forEach((st, sIdx) => {
      const sy = cardY + 76 + sIdx * 28;
      const shortT = st.title.replace(/^\[\d+\/\d+\]\s*/, '');
      txtFit(ctx, `• ${shortT}`, cx + 14, sy, cardW - 28, '#d4efe2', 'left', 11.5, 8.5);
    });

    // 출격 버튼
    const btnY = cardY + cardH - 38, btnH = 28;
    drawChamferBox(ctx, cx + 12, btnY, cardW - 24, btnH, 'rgba(25, 72, 56, 0.94)', col, 5, 1.4);
    txtFit(ctx, `▶ ${c.code} 실습 시작 (클릭 / ${idx + 1})`, cx + cardW / 2, btnY + 18, cardW - 36, '#fff', 'center', 12, 9);
    sel.trainingHits.push({ x: cx, y: cardY, w: cardW, h: cardH, act: 'startTraining', courseKey: c.key });
  });

  // 섹션 2: 미션별 전술 / 스텔스 훈련 코스
  const otherCourses = TRAINING_COURSES.filter((c) => !c.isBfmCourse);
  const sec2Y = cardY + cardH + 28;
  txtFit(ctx, '[캠페인 연동] 전술 무장 · 특수 작전 실습 훈련장', mx + 24, sec2Y, mw - 48, '#ffd24a', 'left', 13, 9.5);

  const rowY0 = sec2Y + 14;
  const rowH = Math.min(36, Math.floor((my + mh - 36 - rowY0) / Math.max(1, otherCourses.length)) - 6);
  otherCourses.forEach((c, idx) => {
    const ry = rowY0 + idx * (rowH + 6);
    const unlocked = !!c.unlockCheck();
    const cleared = typeof isTrainingCourseCleared === 'function' && isTrainingCourseCleared(c.key);
    drawChamferBox(
      ctx, mx + 24, ry, mw - 48, rowH,
      unlocked ? 'rgba(18, 38, 34, 0.90)' : 'rgba(16, 20, 22, 0.72)',
      unlocked ? (cleared ? '#7dff8a' : '#ffd24a') : '#445',
      6, unlocked ? 1.4 : 1
    );
    txtFit(ctx, unlocked ? `▶ ${c.title}` : `🔒 ${c.title}`, mx + 38, ry + rowH * 0.62, mw * 0.56, unlocked ? '#fff' : '#667', 'left', 12, 9);
    txtFit(ctx, cleared ? '✓ 수료 완료' : c.sub, mx + mw - 38, ry + rowH * 0.62, mw * 0.34, cleared ? '#7dff8a' : (unlocked ? '#bfe8d0' : '#556'), 'right', 11, 8.5);
    if (unlocked) {
      sel.trainingHits.push({ x: mx + 24, y: ry, w: mw - 48, h: rowH, act: 'startTraining', courseKey: c.key });
    }
  });

  txtFit(ctx, '※ BFM 훈련은 현재 격납고에서 선택한 전투기(비전투기 선택 시 F-16C)로 탑승하며, 실제 비행 기동 조건을 충족해야 통과합니다.', mx + mw / 2, my + mh - 12, mw - 40, '#9fc8b4', 'center', 11, 8.5);
}

function renderSelect(ctx, sel, view) {
  VW = view.w; VH = view.h;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH);
  if (sel.inspect) drawInspect(ctx, sel);
  else drawSelect(ctx, sel);
  if (sel.trainingMenu) drawTrainingSelectorModal(ctx, sel);
  if (typeof drawReplayArchiveModal === 'function') drawReplayArchiveModal(ctx, sel, view);
}

function drawKh47MissileObj(ctx, a) {
  if (a.trail.length > 1) { ctx.strokeStyle = 'rgba(255,140,50,0.65)'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of [...a.trail, a.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const s = proj(a.pos), s2 = proj(V.madd(a.pos, V.norm(a.vel), -12));
  if (s && s2) { ctx.strokeStyle = '#ff6a2a'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
}


// ---------- 텍스트 줄바꿈 유틸리티 & 인게임 무전(Radio Comms) HUD 박스 & 인트로/아웃트로 시나리오 렌더러 ----------
function wrapTextLines(ctx, text, maxWidth, font) {
  if (font) ctx.font = font;
  const limit = Math.max(40, maxWidth || 300);
  const words = String(text || '').split(' ');
  const lines = [];
  let cur = '';
  const pushBroken = (token) => {
    let seg = '';
    for (let i = 0; i < token.length; i++) {
      const ch = token[i];
      if (seg && ctx.measureText(seg + ch).width > limit) {
        lines.push(seg);
        seg = ch;
      } else {
        seg += ch;
      }
    }
    return seg;
  };
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > limit) {
      if (cur) lines.push(cur);
      cur = ctx.measureText(w).width > limit ? pushBroken(w) : w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

function drawRadioComms(ctx, W) {
  const r = W && W.radioCur;
  if (!r || W.over) return;
  const hudCompact = !!(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.hudCompact);
  // 좌측 기체 패널(끝 x=496)과 우측 무장 랙(시작 x=VW-436) 사이 안전 가용 폭 계산
  const leftEnd = 504, rightStart = VW - 444;
  const centerGap = rightStart - leftEnd;
  let boxW, bx;
  if (centerGap >= 340) {
    boxW = Math.min(680, centerGap);
    bx = leftEnd + (centerGap - boxW) / 2;
  } else {
    boxW = Math.min(640, Math.max(300, VW - 80));
    bx = (VW - boxW) / 2;
  }
  const lines = wrapTextLines(ctx, r.text, boxW - 40, '15px Consolas, monospace');
  const boxH = 44 + lines.length * 22;
  const by = centerGap >= 340
    ? Math.min(VH - 148, VH - boxH - 18)
    : (VH - (hudCompact ? 156 : 188) - boxH);

  ctx.save();
  ctx.fillStyle = 'rgba(6, 16, 12, 0.84)';
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.strokeStyle = r.col || '#7dff8a';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, boxW, boxH);

  // 좌측 송신자 컬러 바 및 주파수 파형 애니메이션
  ctx.fillStyle = r.col || '#7dff8a';
  ctx.fillRect(bx, by, 6, boxH);

  for (let i = 0; i < 5; i++) {
    const bh = 4 + Math.abs(Math.sin(W.t * 11 + i * 1.3)) * 10;
    ctx.fillRect(bx + 16 + i * 5, by + 18 - bh / 2, 3, bh);
  }

  const hasQueue = !!(W.radioQueue && W.radioQueue.length > 0);
  const qStr = hasQueue ? `NEXT +${W.radioQueue.length}  (배속/스킵: Tab)` : '';
  const qW = hasQueue ? Math.min(185, Math.ceil(measureTxtW(ctx, qStr, 11)) + 10) : 0;
  const headAvailW = Math.max(120, boxW - 64 - qW);
  const spkStr = `<< ${r.speaker} >>`;
  const spkW = Math.min(headAvailW * 0.62, Math.ceil(measureTxtW(ctx, spkStr, 15)));
  txtFit(ctx, spkStr, bx + 48, by + 23, spkW, r.col || '#7dff8a', 'left', 15, 10.5);
  if (r.role) {
    const roleW = Math.max(40, headAvailW - spkW - 12);
    txtFit(ctx, `[${r.role}]`, bx + 58 + spkW, by + 22, roleW, '#9ab8a8', 'left', 12, 9);
  }
  if (hasQueue) {
    txtFit(ctx, qStr, bx + boxW - 14, by + 22, qW, '#789', 'right', 11, 8.5);
  }

  lines.forEach((ln, idx) => {
    txtFit(ctx, ln, bx + 20, by + 46 + idx * 21, boxW - 40, '#f2f7f4', 'left', 15, 11);
  });
  ctx.restore();
}

function renderStoryScene(ctx, story, W, view) {
  VW = view.w; VH = view.h;
  story.hits = [];
  const ms = (W && W.mission) || 1;
  const S = (typeof SCENARIO !== 'undefined' && SCENARIO[ms]) ? SCENARIO[ms] : { title: `MISSION ${ms}`, subtitle: '' };
  const isOutro = story.kind === 'outro';
  const list = story.lines || [];
  const curIdx = clamp(story.idx || 0, 0, Math.max(0, list.length - 1));
  const cur = list[curIdx] || { speaker: 'SYSTEM', role: '', col: '#7dff8a', text: '' };

  // 마지막 타이틀("The Unsung Aces, The End.") 및 SP 캠페인 오프닝 타이틀 카드(Studio ACT&FINDER present 등)를 검은 화면 중앙에 순서대로 표시
  if (cur.isFinalTitle || cur.speaker === '타이틀' || /^게임 타이틀/.test(cur.speaker)) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, VW, VH);
    const alpha = clamp((story.lineT || 0) / 0.85, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    const isMainTitle = cur.speaker === '게임 타이틀 3' || cur.speaker === '타이틀';
    const tCol = isMainTitle ? '#ffd24a' : '#d8ecff';
    const fontSize = Math.round(Math.min(VW, VH) * (isMainTitle ? 0.056 : 0.038));
    txt(ctx, cur.text, VW / 2, VH / 2, tCol, 'center', fontSize);
    if (story.kind === 'sp_prologue') {
      txt(ctx, '[Space / 클릭] 다음 ▶   |   [Enter] 프롤로그 스킵', VW / 2, VH - 36, 'rgba(180, 210, 230, 0.45)', 'center', 13);
    }
    ctx.restore();
    story.hits.push({ x: 0, y: 0, w: VW, h: VH, act: 'next' });
    return;
  }

  // 배경 전술 콘솔 그리드
  ctx.fillStyle = isOutro ? '#050b10' : '#050d08';
  ctx.fillRect(0, 0, VW, VH);

  ctx.strokeStyle = isOutro ? 'rgba(70, 150, 210, 0.12)' : 'rgba(80, 200, 120, 0.12)';
  ctx.lineWidth = 1;
  const step = 48, off = (story.t * 12) % step;
  for (let x = -off; x < VW; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
  for (let y = -off; y < VH; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

  // 메인 브리핑/디브리핑 프레임
  const padX = Math.max(40, (VW - 920) / 2), padY = Math.max(32, (VH - 600) / 2);
  const fw = VW - padX * 2, fh = VH - padY * 2;

  ctx.fillStyle = 'rgba(10, 20, 16, 0.94)';
  ctx.fillRect(padX, padY, fw, fh);
  ctx.strokeStyle = isOutro ? '#6cf' : '#7dff8a';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(padX, padY, fw, fh);

  // 상단 헤더: 작전명 & 서브타이틀
  const headCol = isOutro ? '#6cf' : '#7dff8a';
  const hasAcTag = !!(W && W.player && W.player.ac);
  const rightTagW = hasAcTag ? Math.min(310, Math.floor(fw * 0.36)) : 0;
  const titleMaxW = Math.max(220, fw - 64 - rightTagW);
  txtFit(ctx, isOutro ? `MISSION ${ms} DEBRIEFING & EPILOGUE` : `TACTICAL BRIEFING — ${S.title}`, padX + 28, padY + 38, titleMaxW, headCol, 'left', 22, 13);
  txtFit(ctx, S.subtitle || '', padX + 28, padY + 62, fw - 56, '#9bc', 'left', 14, 10);
  if (hasAcTag) {
    txtFit(ctx, `배정 기체: ${W.player.ac.name}  |  콜사인: 와스프 2 (STRAY)`, padX + fw - 28, padY + 38, rightTagW, '#ffd24a', 'right', 14, 9.5);
  }
  ctx.beginPath(); ctx.moveTo(padX + 20, padY + 76); ctx.lineTo(padX + fw - 20, padY + 76);
  ctx.strokeStyle = 'rgba(120, 200, 150, 0.35)'; ctx.lineWidth = 1; ctx.stroke();

  // 이전 대사 로그 영역 (최근 5줄 표시)
  const curBoxY = padY + fh - 215, curBoxH = 140;
  const logStart = Math.max(0, curIdx - 4);
  let ly = padY + 106;
  for (let i = logStart; i < curIdx; i++) {
    const it = list[i];
    if (ly > curBoxY - 22) break;
    ctx.globalAlpha = 0.42 + 0.12 * (i - logStart);
    txtFit(ctx, `[${it.speaker}]`, padX + 32, ly, 126, it.col || '#8ab', 'left', 13, 9);
    const wrapped = wrapTextLines(ctx, it.text, fw - 196, '13px Consolas, monospace');
    wrapped.forEach((ln, k) => {
      if (ly + k * 18 < curBoxY - 10) {
        txtFit(ctx, ln, padX + 165, ly + k * 18, fw - 196, '#c8d8d0', 'left', 13, 10);
      }
    });
    ly += wrapped.length * 18 + 12;
  }
  ctx.globalAlpha = 1;

  // 현재 대사 메인 창 (하단 고정)
  ctx.fillStyle = 'rgba(16, 34, 26, 0.96)';
  ctx.fillRect(padX + 24, curBoxY, fw - 48, curBoxH);
  ctx.strokeStyle = cur.col || headCol;
  ctx.lineWidth = 2;
  ctx.strokeRect(padX + 24, curBoxY, fw - 48, curBoxH);

  ctx.fillStyle = cur.col || headCol;
  ctx.fillRect(padX + 24, curBoxY, 8, curBoxH);

  // 화자 이름 & 직책 배지
  const pageStr = `${curIdx + 1} / ${list.length}`;
  const pageW = Math.ceil(measureTxtW(ctx, pageStr, 14)) + 16;
  const spkLabel = `■ ${cur.speaker}`;
  const spkMaxW = Math.max(120, fw - 110 - pageW);
  const spkUsedW = Math.min(spkMaxW * 0.65, Math.ceil(measureTxtW(ctx, spkLabel, 20)));
  txtFit(ctx, spkLabel, padX + 46, curBoxY + 34, spkUsedW, cur.col || '#fff', 'left', 20, 12);
  if (cur.role) {
    const roleMaxW = Math.max(50, spkMaxW - spkUsedW - 14);
    txtFit(ctx, `— ${cur.role}`, padX + 58 + spkUsedW, curBoxY + 33, roleMaxW, '#9ab8a8', 'left', 14, 9.5);
  }
  txt(ctx, pageStr, padX + fw - 44, curBoxY + 32, '#8ab', 'right', 14);

  // 타이핑 효과 (초당 42자)
  const chars = Math.floor((story.lineT || 0) * 45);
  const shownText = cur.text.slice(0, chars);
  const curLines = wrapTextLines(ctx, shownText, fw - 104, '17px Consolas, monospace');
  curLines.slice(0, 3).forEach((ln, idx) => {
    txtFit(ctx, ln, padX + 48, curBoxY + 70 + idx * 24, fw - 104, '#ffffff', 'left', 17, 12);
  });

  // 하단 조작 버튼 바
  const btnY = padY + fh - 56, btnH = 38;
  const b1W = Math.min(240, Math.floor((fw - 240) / 2)), b2W = b1W, gap = 14;
  const b2X = padX + fw - 24 - b2W, b1X = b2X - gap - b1W;

  txtFit(ctx, story.auto ? 'AUTO PLAY: ON (A키 토글)' : 'AUTO PLAY: OFF (A키 토글)', padX + 28, btnY + 24, Math.max(120, b1X - padX - 36), story.auto ? '#7dff8a' : '#889', 'left', 13, 9.5);

  ctx.fillStyle = 'rgba(40, 85, 60, 0.88)'; ctx.fillRect(b1X, btnY, b1W, btnH);
  ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 1.8; ctx.strokeRect(b1X, btnY, b1W, btnH);
  const isLast = curIdx >= list.length - 1 && chars >= cur.text.length;
  txtFit(ctx, isLast ? (isOutro ? '[Space/클릭] 디브리핑 통계 보기 ▶' : '[Space/클릭] 작전 출격 ▶') : '[Space/클릭] 다음 대사 ▶', b1X + b1W / 2, btnY + 24, b1W - 14, '#fff', 'center', 13, 9.5);
  story.hits.push({ x: b1X, y: btnY, w: b1W, h: btnH, act: 'next' });

  ctx.fillStyle = 'rgba(70, 50, 45, 0.85)'; ctx.fillRect(b2X, btnY, b2W, btnH);
  ctx.strokeStyle = '#ff9a6a'; ctx.lineWidth = 1.8; ctx.strokeRect(b2X, btnY, b2W, btnH);
  txtFit(ctx, isOutro ? '[Enter] 스킵 → 결과 화면' : '[Enter] 브리핑 스킵 → 즉시 출격', b2X + b2W / 2, btnY + 24, b2W - 14, '#ffd2a8', 'center', 13, 9.5);
  story.hits.push({ x: b2X, y: btnY, w: b2W, h: btnH, act: 'skip' });
}


function drawMission45Hud(ctx, W) {
  if (W.mission !== 5.5) return;
  const P = W.player, pal = P.pal, C = MISSION45;
  if (!P.alive) return;

  // 상단 보조 거리 안내
  if (W.b61Dropped && !W.b61Detonated) {
    const dBlast = V.dist(P.pos, W.b61ImpactPos || C.targetPos) / 1000;
    const safe = dBlast >= C.lethalRadius / 1000;
    txt(ctx, `☢ DETONATION T-${Math.max(0, W.b61DetonationT).toFixed(1)}s  |  폭심지 이격거리: ${dBlast.toFixed(2)}km / 안전반경 ${(C.lethalRadius / 1000).toFixed(1)}km ${safe ? '[SAFE]' : '[DANGER — TURN SOUTH & AB!]'}`, VW / 2, 148, safe ? '#7dff8a' : '#ff3a3a', 'center', 20);
  } else if (W.phase === 'RTB' || W.phase === 'ABORT_RTB') {
    const dCar = V.dist(P.pos, C.carrierPos) / 1000;
    txt(ctx, `귀환 목표: 남쪽 PTOS 엔터프라이즈 (${dCar.toFixed(1)}km) — 고도·속도를 줄이고 기어(G)를 내려 갑판에 착함하십시오`, 20, 46, '#7dff8a', 'left', 13);
  } else if (W.silo) {
    const dTgt = V.dist(P.pos, W.silo.pos) / 1000;
    txt(ctx, `표적 거리: ${dTgt.toFixed(1)}km (38km 이내 EAM 수신)  |  근접 레이더 스캔 반경: 17.5km (M키 전술지도 확인)`, 20, 46, '#9cf', 'left', 13);
  }

  // 35자리 EAM 신관 활성화 패널 (중앙 상단/하단 시인성 좋은 전술 콘솔)
  if (!pal || W.b61Dropped) return;
  if (!pal.active && !pal.armed && !pal.lockedOut) return;

  const boxW = Math.min(670, VW - 32), boxH = 112;
  const bx = (VW - boxW) / 2, by = VH - 258;
  const borderCol = pal.lockedOut ? '#ff3a3a' : pal.armed ? '#ff4a4a' : pal.isNeutral ? '#7dff8a' : '#ffaa44';

  ctx.save();
  drawChamferBox(ctx, bx, by, boxW, boxH, 'rgba(6, 18, 14, 0.92)', borderCol, 10, 2.2);

  if (pal.lockedOut) {
    txtFit(ctx, '■ B61-12 PAL SYSTEM — PERMANENT LOCKOUT (3/3 FAILED)', bx + 20, by + 30, boxW - 40, '#ff3a3a', 'left', 16, 11);
    txtFit(ctx, '신관이 영구 잠금되어 핵 투하가 불가능합니다. 즉시 남쪽 PTOS 엔터프라이즈로 복귀하여 착함하십시오.', bx + 20, by + 64, boxW - 40, '#ffd2a8', 'left', 13, 9.5);
  } else if (pal.armed) {
    txtFit(ctx, `■ B61-12 THERMONUCLEAR WEAPON ARMED — DROP WINDOW: ${pal.dropTimer.toFixed(1)}s`, bx + 20, by + 30, boxW - 40, '#ff3a3a', 'left', 17, 11);
    txtFit(ctx, '신관 활성화 완료! 목표 복합단지 9.5km 이내에서 좌클릭으로 즉시 투하하십시오! (시간 초과 시 신관 재잠금)', bx + 20, by + 60, boxW - 40, '#fff', 'left', 13, 9.5);
    const barW = boxW - 40, frac = clamp(pal.dropTimer / C.palDropWindow, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(bx + 20, by + 76, barW, 12);
    ctx.fillStyle = '#ff3a3a'; ctx.fillRect(bx + 20, by + 76, barW * frac, 12);
  } else {
    txtFit(ctx, `■ EAM 35-CHARACTER PAL AUTHENTICATION [실패 ${pal.failCount}/3]`, bx + 20, by + 26, boxW * 0.58, '#ffd24a', 'left', 14, 10);
    txtFit(ctx, `입력 시간제한 없음 (활성화 후 ${C.palDropWindow}s 내 투하)`, bx + boxW - 20, by + 26, boxW * 0.36, '#8de4ff', 'right', 12, 9);

    // 35자리 코드 표시 (패널 폭에 맞춰 문자 간격 자동 스케일)
    const code = pal.code;
    const idx = pal.typedLen;
    const stepX = Math.min(17.5, (boxW - 44) / Math.max(1, code.length));
    let cx = bx + 22;
    const cy = by + 58;
    ctx.font = `bold ${Math.max(12, Math.min(17, Math.floor(stepX)))}px Consolas, monospace`;
    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      if (i < idx) {
        ctx.fillStyle = '#7dff8a';
      } else if (i === idx) {
        ctx.fillStyle = 'rgba(255, 220, 60, 0.28)';
        ctx.fillRect(cx - 2, cy - 16, Math.max(10, stepX - 4), 22);
        ctx.fillStyle = '#ffea4a';
      } else {
        ctx.fillStyle = 'rgba(200, 220, 210, 0.32)';
      }
      ctx.textAlign = 'left';
      ctx.fillText(ch, cx, cy);
      cx += stepX;
    }

    const statusStr = P.wsel !== 5
      ? '⚠ 5번 키를 눌러 B61-12 무장을 먼저 선택하십시오!'
      : pal.isNeutral
        ? `✓ 조작 중립 유지 중 — 다음 입력 키: [ ${code[idx] === '-' ? '- (또는 자동 건너뜀)' : code[idx]} ] (${idx}/35)`
        : '⚠ 조작 중립 필요! 조종간(W/A/S/D/화살표)에서 손을 떼고 수평 비행을 유지해야 코드가 입력됩니다!';
    txtFit(ctx, statusStr, bx + 20, by + 92, boxW - 40, pal.isNeutral ? '#7dff8a' : '#ffaa44', 'left', 12, 9);
  }
  ctx.restore();
}


// ---------- 미션 6: 전폭 1.1km (1,100m, 좌우 -550m ~ +550m) 전략 공중전함 AAS (아스널 버드) 3D 렌더러 ----------
function drawAasObj(ctx, W, aas) {
  if (!aas || !aas.alive) return;
  const dCam = V.dist(CAM.pos, aas.pos), fog = Math.min(0.68, dCam / 110000);
  const toW = (q) => aasToWorld(aas, q);
  const hullCol = [226, 233, 242], bellyCol = [160, 172, 186], accentCol = [68, 122, 184];

  // 고증 1.1km 전폭 전익기(Flying Wing, x: -550m ~ +550m, 앞뒤 코드 길이 ~210m) 상면 및 하면 폴리곤
  const wingPanels = [
    [[0, 14, 115], [-140, 16, 25], [-140, 10, -82], [0, 13, -68]],
    [[0, 14, 115], [140, 16, 25],  [140, 10, -82],  [0, 13, -68]],
    [[-140, 16, 25], [-340, 8, -8], [-340, 5, -70], [-140, 10, -82]],
    [[140, 16, 25],  [340, 8, -8],  [340, 5, -70],  [140, 10, -82]],
    [[-340, 8, -8],  [-550, 2, -28], [-530, 0, -56], [-340, 5, -70]],
    [[340, 8, -8],   [550, 2, -28],  [530, 0, -56],  [340, 5, -70]],
  ];
  for (const pts of wingPanels) {
    poly(ctx, pts.map(toW), rgb(hullCol, 0.96, fog), 'rgba(60,75,90,0.45)');
    poly(ctx, pts.map((p) => toW([p[0], -p[1] - 8, p[2]])), rgb(bellyCol, 0.65, fog), 'rgba(40,50,60,0.4)');
  }
  // 중앙 동체 하부 코어 하우징 & 기수 TLS 레이저 유닛
  poly(ctx, [[0, -4, 118], [-36, -18, 52], [36, -18, 52]].map(toW), rgb(accentCol, 0.9, fog));
  poly(ctx, [[-45, -14, 24], [45, -14, 24], [40, -34, -48], [-40, -34, -48]].map(toW), rgb([120, 132, 148], 0.75, fog));

  // 주익 하부 MQ-101 무인기 사출 도킹 베이 8개소 (무인기 사출 직후 오렌지색 발광)
  if (typeof AAS_SPEC !== 'undefined' && AAS_SPEC.uav && AAS_SPEC.uav.bayOffsets) {
    const bayActive = (aas.bayGlowT || 0) > 0;
    for (const bOff of AAS_SPEC.uav.bayOffsets) {
      const bPos = toW(bOff);
      const bs = proj(bPos);
      if (bs) {
        ctx.fillStyle = bayActive ? 'rgba(255, 120, 30, 0.92)' : 'rgba(55, 70, 88, 0.85)';
        ctx.fillRect(bs[0] - 4, bs[1] - 2, 8, 4);
      }
    }
  }

  // 주 프로펠러 2기(반경 34m) & 보조 프로펠러 6기(반경 22m) 회전 블레이드 및 동체 하부 코어 렌더링
  for (const part of aas.parts) {
    const pPos = part.pos;
    if (part.partType === 'bellyCore') {
      if (part.alive) {
        const s = proj(pPos);
        if (s) {
          const g = ctx.createRadialGradient(s[0], s[1], 3, s[0], s[1], 32);
          g.addColorStop(0, 'rgba(255, 245, 190, 1)');
          g.addColorStop(0.5, 'rgba(255, 60, 30, 0.88)');
          g.addColorStop(1, 'rgba(255, 0, 0, 0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s[0], s[1], 32, 0, 7); ctx.fill();
        }
      }
      continue;
    }
    const rad = part.partType === 'mainProp' ? 34 : 22;
    if (part.alive) {
      const ang0 = aas.t * (part.partType === 'mainProp' ? 10 : 14) + part.id;
      for (let b = 0; b < 4; b++) {
        const a = ang0 + (b * Math.PI) / 2;
        const tip = V.add(pPos, V.add(V.mul(aas.r, Math.cos(a) * rad), V.mul(aas.u, Math.sin(a) * rad)));
        const s0 = proj(pPos), s1 = proj(tip);
        if (s0 && s1) {
          ctx.strokeStyle = part.partType === 'mainProp' ? 'rgba(220,245,255,0.88)' : 'rgba(200,225,240,0.78)';
          ctx.lineWidth = part.partType === 'mainProp' ? 3.5 : 2.2;
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        }
      }
    } else {
      const s0 = proj(pPos);
      if (s0) {
        ctx.fillStyle = part.regenTimer > 0 ? 'rgba(255,140,30,0.78)' : 'rgba(45,45,45,0.8)';
        ctx.beginPath(); ctx.arc(s0[0], s0[1], 11, 0, 7); ctx.fill();
      }
    }
  }

  // 전방 60° TLS 조준선(CHARGE) 및 고출력 레이저 빔(FIRE) 렌더링
  const tls = aas.tls;
  if (tls && (tls.state === 'CHARGE' || tls.state === 'FIRE')) {
    const p0 = aasToWorld(aas, AAS_SPEC.tls.relPos);
    const p1 = V.madd(p0, tls.aimDir, AAS_SPEC.tls.range);
    const cp = clipBeam2D(p0, p1);
    if (cp) {
      const s0 = cp[0], s1 = cp[1];
      ctx.save();
      if (tls.state === 'CHARGE') {
        ctx.strokeStyle = 'rgba(255, 30, 80, 0.72)'; ctx.lineWidth = 3.5;
        ctx.setLineDash([14, 8]);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(255, 20, 90, 0.45)'; ctx.lineWidth = 26;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 110, 160, 0.88)'; ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      }
      ctx.restore();
    }
  }
}


// ---------- 미션 7: 초대형 잠수항공모함 알리콘(Alicorn) 3D 렌더링 & 경어뢰/소나 파문 렌더링 ----------
function drawTorpedoObj(ctx, t) {
  if (t.trail && t.trail.length > 1) {
    ctx.strokeStyle = t.state === 'WATER' ? 'rgba(160, 240, 255, 0.82)' : 'rgba(220, 230, 240, 0.55)';
    ctx.lineWidth = t.state === 'WATER' ? 3.2 : 1.8;
    ctx.beginPath();
    let first = true;
    for (const p of [...t.trail, t.pos]) {
      const q = proj([p[0], t.state === 'WATER' ? 0.5 : p[1], p[2]]);
      if (!q) { first = true; continue; }
      first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]);
      first = false;
    }
    ctx.stroke();
  }
  const drawPos = [t.pos[0], t.state === 'WATER' ? 0.8 : t.pos[1], t.pos[2]];
  const s = proj(drawPos);
  if (!s) return;
  if (t.chute && t.state === 'AIR') {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(s[0], s[1] - 10, 7, Math.PI, 0); ctx.stroke();
  }
  ctx.fillStyle = t.locked ? '#3f3' : '#5cf';
  ctx.beginPath(); ctx.arc(s[0], s[1], 4, 0, 7); ctx.fill();
  txt(ctx, `${t.name}${t.state === 'WATER' ? (t.locked ? ' [HOMING]' : ' [SEARCH]') : ''}`, s[0], s[1] - 10, t.locked ? '#7dff8a' : '#8de4ff', 'center', 10);
}

function drawSubmarineObj(ctx, W, sub) {
  if (!sub || !sub.alive) return;
  const toW = (rel) => subToWorld(sub, rel);
  const dCam = V.dist(CAM.pos, sub.pos), fog = Math.min(0.68, dCam / 100000);

  if (sub.submerged && sub.previewPos) {
    const pp = sub.previewPos;
    const ps = proj([pp[0], 2, pp[2]]);
    if (ps) {
      const pulseR = 22 + Math.sin(W.t * 10) * 8;
      ctx.save();
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(ps[0], ps[1], pulseR, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ps[0] - 32, ps[1]); ctx.lineTo(ps[0] + 32, ps[1]); ctx.moveTo(ps[0], ps[1] - 32); ctx.lineTo(ps[0], ps[1] + 32); ctx.stroke();
      txt(ctx, `★ ALICORN SURFACING POINT (${Math.ceil(sub.cycleTimer)}s)`, ps[0], ps[1] - pulseR - 10, '#ffd24a', 'center', 13);
      ctx.restore();
    }
  }

  if (sub.submerged) {
    // 아직 위치가 최종 확정되지 않은 1페이즈 탐색 단계에서는 알리콘의 실제 위치 대신 해수면 위의 광역 탐색 원만 표시!
    if (!sub.detected) {
      const sc = sub.searchCenter || sub.pos;
      const sr = sub.searchR || 16000;
      ctx.save();
      ctx.strokeStyle = 'rgba(95, 235, 255, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([16, 10]);
      ctx.beginPath();
      let pen = false;
      for (let k = 0; k <= 64; k++) {
        const ang = (k / 64) * Math.PI * 2;
        const wp = [sc[0] + Math.cos(ang) * sr, 2.0, sc[2] + Math.sin(ang) * sr];
        const sp = proj(wp);
        if (!sp) { pen = false; continue; }
        pen ? ctx.lineTo(sp[0], sp[1]) : ctx.moveTo(sp[0], sp[1]);
        pen = true;
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const cs = proj([sc[0], 25, sc[2]]);
      if (cs) {
        const dk = (V.dist(sc, W.player.pos) / 1000).toFixed(1);
        ctx.strokeStyle = '#6ef2b8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cs[0], cs[1], 14, 0, 7); ctx.stroke();
        txt(ctx, `[ASW SEARCH ZONE] 중심 거리 ${dk}km · 반경 ${(sr / 1000).toFixed(1)}km`, cs[0], cs[1] - 22, '#6ef2b8', 'center', 13);
        txt(ctx, sr > (MISSION7.searchCenteredR || 3800) ? '초계기 호위로 범위를 좁히고 저속·저공 자기탐색장치로 위치를 확정하라' : '포위망 수렴 완료! 원 중심부에서 저속·저공 비행으로 위치를 확정하라!', cs[0], cs[1] + 28, '#ffd24a', 'center', 12);
      }
      ctx.restore();
      return;
    }

    const surfPos = [sub.pos[0], 1, sub.pos[2]];
    const s = proj(surfPos);
    if (s) {
      const r1 = 16 + ((W.t * 28) % 36);
      ctx.save();
      ctx.strokeStyle = 'rgba(90, 225, 255, 0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s[0], s[1], r1, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(s[0], s[1], 8, 0, 7); ctx.stroke();
      const dk = (V.dist(surfPos, W.player.pos) / 1000).toFixed(1);
      const hpStr = sub.phase === 1 ? `HULL ${Math.ceil(sub.submergedHp)}/${sub.submergedHpMax}HP` : `SURFACING IN ${Math.ceil(sub.cycleTimer)}s`;
      txt(ctx, `[SONAR CONTACT: ALICORN] ${dk}km · ${hpStr}`, s[0], s[1] - 26, '#5cf', 'center', 12);
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(80, 230, 255, 0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    let first = true;
    for (let k = 0; k <= 36; k++) {
      const ang = (k / 36) * Math.PI * 2;
      const wp = [sub.pos[0] + Math.cos(ang) * TORPEDO_SPEC.acqRadius, 1.5, sub.pos[2] + Math.sin(ang) * TORPEDO_SPEC.acqRadius];
      const sp = proj(wp);
      if (!sp) { first = true; continue; }
      first ? ctx.moveTo(sp[0], sp[1]) : ctx.lineTo(sp[0], sp[1]);
      first = false;
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  const hullCol = [54, 62, 74], deckCol = [42, 48, 56], trimCol = [85, 102, 122];

  const hullPolys = [
    [[0, 2, 245], [-26, 2, 160], [-32, 2, -160], [-18, 2, -245], [18, 2, -245], [32, 2, -160], [26, 2, 160]],
    [[0, 12, 235], [-22, 12, 155], [-26, 12, -155], [-14, 12, -235], [14, 12, -235], [26, 12, -155], [22, 12, 155]],
  ];
  poly(ctx, hullPolys[0].map(toW), rgb(hullCol, 0.75, fog), 'rgba(30,40,50,0.6)');
  poly(ctx, hullPolys[1].map(toW), rgb(deckCol, 0.92, fog), 'rgba(90,110,130,0.5)');

  poly(ctx, [[-12, 12.3, 185], [12, 12.3, 185], [12, 12.3, -195], [-12, 12.3, -195]].map(toW), rgb(trimCol, 0.85, fog));

  poly(ctx, [[14, 12, 55], [23, 12, 55], [21, 28, 10], [15, 28, 10]].map(toW), rgb([68, 78, 92], 0.95, fog));
  poly(ctx, [[14, 12, 55], [15, 28, 10], [15, 28, -45], [14, 12, -55]].map(toW), rgb([62, 72, 86], 0.9, fog));

  for (const part of sub.parts) {
    if (part.partType === 'ballast') {
      const bCol = part.alive ? [235, 125, 40] : [35, 35, 38];
      const r0 = part.relPos;
      const box = [
        [r0[0] - 6, r0[1], r0[2] + 24],
        [r0[0] + 6, r0[1], r0[2] + 24],
        [r0[0] + 6, r0[1] + 6, r0[2] - 24],
        [r0[0] - 6, r0[1] + 6, r0[2] - 24],
      ].map(toW);
      poly(ctx, box, rgb(bCol, 0.95, fog));
    }
  }

  if ((sub.cannonPitch || 0) > 0.5 || sub.phase === 3) {
    const pitchRad = (sub.cannonPitch || 38) * D2R;
    const baseRel = [0, 14, -35];
    const bLen = 135;
    const tipRel = [0, 14 + Math.sin(pitchRad) * bLen, -35 + Math.cos(pitchRad) * bLen];

    poly(ctx, [[-14, 12, 5], [14, 12, 5], [12, 26, -70], [-12, 26, -70]].map(toW), rgb([95, 45, 55], 0.95, fog));

    const pBase = toW(baseRel), pTip = toW(tipRel);
    const s0 = proj(pBase), s1 = proj(pTip);
    if (s0 && s1) {
      ctx.save();
      ctx.strokeStyle = 'rgb(140, 155, 175)'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      ctx.strokeStyle = '#ff3a5a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      ctx.restore();
    }
  }

  const RGSPEC = MISSION7.aaRailgun;
  for (const rg of sub.parts) {
    if (rg.wpnKind === 'railgun' && rg.alive && rg.rgState === 'CHARGE' && rg.rgAimDir) {
      const p0 = [rg.pos[0], rg.pos[1] + 3, rg.pos[2]];
      const p1 = V.madd(p0, rg.rgAimDir, RGSPEC.range);
      const cp = clipBeam2D(p0, p1);
      if (cp) {
        const s0 = cp[0], s1 = cp[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 35, 70, 0.82)';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([12, 7]);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }
}


function drawMission7MadHud(ctx, W) {
  if (W.mission !== 8 || !W.sub || !W.sub.alive || W.sub.detected || W.sub.phase !== 1) return;
  const P = W.player, C = MISSION7;
  if (!P || !P.alive || P.onGround) return;

  const spdKt = V.len(P.vel) * 1.944;
  const altM = P.pos[1];
  const altOk = altM <= (C.madMaxAlt || 450);
  const spdOk = spdKt <= (C.madMaxSpdKt || 340);
  const envOk = altOk && spdOk;
  const sig = P.madSignal || 0;
  const holdFrac = clamp((P.madHoldT || 0) / (C.madConfirmHoldT || 2.2), 0, 1);

  const boxW = Math.min(480, VW - 32), boxH = 88;
  const bx = (VW - boxW) / 2, by = VH - 252;
  const bCol = !P.madActive ? '#788' : !envOk ? '#ffaa44' : sig > 0.65 ? '#ff3a5a' : sig > 0.15 ? '#ffd24a' : '#6ef2b8';

  ctx.save();
  drawChamferBox(ctx, bx, by, boxW, boxH, 'rgba(6, 18, 22, 0.88)', bCol, 8, 1.8);
  txtFit(ctx, `■ MAD 자기탐색장치 [${P.madActive ? 'ONLINE' : 'STANDBY'} — L키]`, bx + 14, by + 20, boxW * 0.56, bCol, 'left', 13, 9);
  txtFit(ctx, `고도 ${altM.toFixed(0)}/${C.madMaxAlt || 450}m · 속도 ${spdKt.toFixed(0)}/${C.madMaxSpdKt || 340}kt`, bx + boxW - 14, by + 20, boxW * 0.38, envOk ? '#7dff8a' : '#ff8a6a', 'right', 12, 8.5);

  if (!P.madActive) {
    txtFit(ctx, '자기탐색장치가 대기 상태입니다. L키를 눌러 센서를 가동하십시오.', bx + boxW / 2, by + 54, boxW - 28, '#9ab', 'center', 13, 9.5);
  } else if (!envOk) {
    const why = !altOk && !spdOk ? '고도와 속도를 모두 낮추십시오' : !altOk ? '해수면 위 450m 이하로 고도를 낮추십시오' : '340kt 이하로 속도를 줄이십시오';
    txtFit(ctx, `⚠ 자기장 측정 불가 — ${why}`, bx + boxW / 2, by + 54, boxW - 28, '#ffaa44', 'center', 13, 9.5);
  } else {
    // 오실로스코프 자기장 파형 그래프 렌더링
    const gx = bx + 16, gy = by + 48, gw = Math.min(260, Math.floor(boxW * 0.55)), gh = 26;
    ctx.fillStyle = 'rgba(0, 12, 16, 0.75)';
    ctx.fillRect(gx, gy - gh / 2, gw, gh);
    ctx.strokeStyle = 'rgba(110, 240, 185, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(gx, gy - gh / 2, gw, gh);

    ctx.strokeStyle = sig > 0.65 ? '#ff3a5a' : sig > 0.2 ? '#ffd24a' : '#7dff8a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    const freq = 0.08 + sig * 0.28;
    const amp = 2.0 + sig * (gh * 0.45);
    for (let x = 0; x <= gw; x += 3) {
      const env = Math.sin((x / gw) * Math.PI);
      const y = gy + Math.sin(x * freq - W.t * (8 + sig * 28)) * amp * env;
      x === 0 ? ctx.moveTo(gx + x, y) : ctx.lineTo(gx + x, y);
    }
    ctx.stroke();

    const pct = Math.round(sig * 100);
    const pbX = gx + gw + 14, pbY = gy + 5, pbW = boxW - (gx - bx) - gw - 28, pbH = 8;
    txtFit(ctx, `자기 이상 감도: ${pct}%`, pbX, gy - 3, pbW, bCol, 'left', 12, 9);
    // 최종 확정 게이지 바
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(pbX, pbY, pbW, pbH);
    ctx.fillStyle = '#ff3a5a'; ctx.fillRect(pbX, pbY, pbW * holdFrac, pbH);
  }
  ctx.restore();
}


// ---------- 초회차 & ?firstplay 전용: 상황 조우형 슬로모션 전술 튜토리얼 오버레이 & 포인터 렌더러 ----------
function projectWithOffscreenArrow(worldPos) {
  const c = toCam(worldPos);
  if (c[2] >= 1) {
    const s = toScr(c);
    if (s[0] >= 48 && s[0] <= VW - 48 && s[1] >= 48 && s[1] <= VH - 48) {
      return { x: s[0], y: s[1], onScreen: true };
    }
  }
  // 화면 밖이거나 카메라 뒤쪽일 때 화면 가장자리 방향 지시 좌표 계산
  const dx = c[0], dy = -c[1];
  const ang = Math.atan2(dy, dx);
  const margin = 72;
  const hw = VW / 2 - margin, hh = VH / 2 - margin;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const scale = Math.min(
    Math.abs(ca) > 1e-4 ? hw / Math.abs(ca) : 1e9,
    Math.abs(sa) > 1e-4 ? hh / Math.abs(sa) : 1e9
  );
  return {
    x: VW / 2 + ca * scale,
    y: VH / 2 + sa * scale,
    onScreen: false,
    ang,
  };
}

function measureAndWrapTutorialLines(ctx, text, maxW, font) {
  if (!text) return { lines: [], maxLineW: 0 };
  const lines = wrapTextLines(ctx, text, maxW, font);
  ctx.font = font;
  let maxLineW = 0;
  for (const ln of lines) {
    const w = ctx.measureText(ln).width;
    if (w > maxLineW) maxLineW = w;
  }
  return { lines, maxLineW };
}

function drawTutorialPointerRing(ctx, tx, ty, r, col, label, subLabel, cardX, cardY, offScreenAng) {
  ctx.save();
  if (offScreenAng != null) {
    // 화면 밖 표적: 가장자리 방향 지시 화살표 + 경고 링
    ctx.translate(tx, ty);
    ctx.rotate(offScreenAng);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(tx, ty, 22, 0, 7); ctx.stroke();
  } else {
    // 화면 내 표적: 회전/맥동하는 전술 포인터 링 + 코너 브래킷
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(tx, ty, r, 0, 7); ctx.stroke();
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(tx, ty, r + 9, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }

  // 튜토리얼 카드에서 포인터로 이어지는 지시선(Leader Line)
  if (cardX != null && cardY != null) {
    const dx = tx - cardX, dy = ty - cardY;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > r + 24) {
      const ex = tx - (dx / dist) * (r + 10);
      const ey = ty - (dy / dist) * (r + 10);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.moveTo(cardX, cardY);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(ex, ey, 4, 0, 7); ctx.fill();
    }
  }

  if (label) {
    const maxBoxW = Math.min(500, VW - 32);
    const mainM = measureAndWrapTutorialLines(ctx, label, maxBoxW - 28, '13px Consolas, monospace');
    const subM = measureAndWrapTutorialLines(ctx, subLabel, maxBoxW - 28, '11px Consolas, monospace');
    const bw = Math.min(maxBoxW, Math.max(160, Math.ceil(Math.max(mainM.maxLineW, subM.maxLineW)) + 28));
    const bh = 12 + mainM.lines.length * 17 + (subM.lines.length ? subM.lines.length * 15 + 4 : 0);

    const preferAbove = ty - r - 12 - bh >= 16;
    const rawBoxY = preferAbove ? (ty - r - 12 - bh) : (ty + r + 14);
    const boxY = clamp(rawBoxY, 14, VH - bh - 14);
    const lx = clamp(tx, bw / 2 + 14, VW - bw / 2 - 14);

    drawChamferBox(ctx, lx - bw / 2, boxY, bw, bh, 'rgba(6, 16, 20, 0.92)', col, 5, 1.6);
    let curY = boxY + 16;
    for (const ln of mainM.lines) {
      txt(ctx, ln, lx, curY, col, 'center', 13);
      curY += 17;
    }
    for (const sln of subM.lines) {
      txt(ctx, sln, lx, curY, '#fff', 'center', 11);
      curY += 15;
    }
  }
  ctx.restore();
}

function drawTutorialBoxHighlight(ctx, x, y, w, h, col, label, cardX, cardY, labelPos) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.8;
  ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
  ctx.setLineDash([8, 5]);
  ctx.strokeRect(x - 10, y - 10, w + 20, h + 20);
  ctx.setLineDash([]);

  const tx = x + w / 2, ty = y;
  if (cardX != null && cardY != null) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(cardX, cardY);
    ctx.lineTo(tx, ty - 10);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (label) {
    const maxBoxW = Math.min(480, VW - 32);
    const mainM = measureAndWrapTutorialLines(ctx, label, maxBoxW - 28, '13px Consolas, monospace');
    const bw = Math.min(maxBoxW, Math.max(160, Math.ceil(mainM.maxLineW) + 28));
    const bh = 8 + mainM.lines.length * 17;

    const lx = clamp(tx, bw / 2 + 14, VW - bw / 2 - 14);
    let rawBoxY;
    if (labelPos === 'bottom') rawBoxY = y + h + 12;
    else if (labelPos === 'top') rawBoxY = y - bh - 12;
    else rawBoxY = (y - bh - 12 < 16) ? (y + h + 12) : (y - bh - 12);
    const boxY = clamp(rawBoxY, 14, VH - bh - 14);

    drawChamferBox(ctx, lx - bw / 2, boxY, bw, bh, 'rgba(6, 16, 20, 0.94)', col, 5, 1.6);
    let curY = boxY + 16;
    for (const ln of mainM.lines) {
      txt(ctx, ln, lx, curY, col, 'center', 13);
      curY += 17;
    }
  }
  ctx.restore();
}

function drawSituationalTutorial(ctx, W) {
  const tut = W && W.tutorial;
  if (!tut || W.over || W.cutscene) return;
  const P = W.player;
  if (!P || !P.alive) return;

  tut.hits = [];
  const step = tut.steps[tut.stepIdx] || tut.steps[0];
  const col = tut.col || '#ffea55';
  const pulse = 0.5 + 0.5 * Math.sin((tut.totalT || 0) * 7.5);

  ctx.save();
  // 슬로모션 비네트 테두리 및 상단 상태 배너
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.35 + 0.25 * pulse;
  ctx.strokeRect(6, 6, VW - 12, VH - 12);
  ctx.globalAlpha = 1;

  // 메인 튜토리얼 카드 줄바꿈 및 동적 높이 계산 (텍스트가 칸 밖으로 절대 넘어가지 않도록)
  const cardW = Math.min(680, VW - 40);
  const lines = wrapTextLines(ctx, step.text, cardW - 52, 'bold 17px Consolas, monospace');
  const cardH = Math.max(128, 92 + lines.length * 25);
  const cardX = (VW - cardW) / 2;
  const rawCardY = step.focus === 'HUD_MAD_PANEL' ? Math.max(90, VH - 270 - cardH) : Math.max(110, Math.floor(VH * 0.18));
  const cardY = clamp(rawCardY, 16, VH - cardH - 16);
  const anchorX = cardX + cardW / 2, anchorY = cardY + cardH;

  // --- 단계별 타겟 포인터 및 하이라이트 렌더링 ---
  const ref = tut.refObj;
  const rJump = 20 + pulse * 7;

  if (step.focus === 'MISSILE_BODY' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow(ref.pos);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump, col,
      pr.onScreen ? `접근 미사일 포착 (${dk}km)` : `화면 밖 미사일 접근 방향 (${dk}km)`,
      '미사일의 위치와 접근 방향을 확인하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'MISSILE_TRAIL' && ref) {
    const tr = (ref.trail && ref.trail.length) ? ref.trail : (ref.pos ? [ref.pos] : []);
    if (tr.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#ffea55';
      ctx.lineWidth = 5 + pulse * 2;
      ctx.beginPath();
      let first = true;
      for (const p of [...tr, ref.pos]) {
        const s = proj(p);
        if (!s) { first = true; continue; }
        first ? ctx.moveTo(s[0], s[1]) : ctx.lineTo(s[0], s[1]);
        first = false;
      }
      ctx.stroke();
      ctx.restore();
    }
    const midPt = tr.length ? tr[Math.floor(tr.length * 0.5)] : (ref.pos || P.pos);
    const pr = projectWithOffscreenArrow(midPt);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 6, '#ffea55',
      '미사일 배기연 궤적 (SMOKE TRAIL)',
      '하늘에 남는 흰 연기 줄기로 미사일의 날아오는 방향을 파악합니다',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'NOTCH_90' && ref && ref.pos) {
    const mDir = V.norm(ref.vel && V.len(ref.vel) > 1 ? ref.vel : V.sub(P.pos, ref.pos));
    let perp = V.cross(mDir, [0, 1, 0]);
    if (V.len(perp) < 0.05) perp = [1, 0, 0];
    perp = V.norm(perp);
    if (V.dot(perp, P.f) < 0) perp = V.mul(perp, -1);
    const notchPt = V.madd(P.pos, perp, 2500);
    const pr = projectWithOffscreenArrow(notchPt);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 4, '#7dff8a',
      '90° 직각 회피 기동 방향 (NOTCH / BEAM)',
      '미사일 배기연과 90도를 이루는 이 방향으로 기수를 돌리십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'HUD_RWR') {
    const rcx = VW - 105, rcy = VH - 102, rr = 84;
    drawTutorialPointerRing(
      ctx, rcx, rcy, rr + pulse * 5, col,
      'RWR 레이더 경보 수신기',
      '내 기체 주변의 레이더 전파와 접근 미사일 방위를 표시합니다',
      anchorX, anchorY, null
    );
  } else if (step.focus === 'HUD_RWR_3_9') {
    const rcx = VW - 105, rcy = VH - 102, rr = 74;
    // RWR 3시-9시 수평 노칭 가이드 라인 강조
    ctx.save();
    ctx.strokeStyle = '#7dff8a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(rcx - rr - 14, rcy);
    ctx.lineTo(rcx + rr + 14, rcy);
    ctx.stroke();
    ctx.fillStyle = '#7dff8a';
    ctx.beginPath(); ctx.arc(rcx - rr, rcy, 7, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(rcx + rr, rcy, 7, 0, 7); ctx.fill();
    txt(ctx, '9시(90°)', rcx - rr - 16, rcy + 4, '#7dff8a', 'right', 12);
    txt(ctx, '3시(90°)', rcx + rr + 16, rcy + 4, '#7dff8a', 'left', 12);
    ctx.restore();
    drawTutorialPointerRing(
      ctx, rcx, rcy, rr + 10, '#7dff8a',
      'M 마커를 3시 또는 9시 선상에 정렬 + [F] 기만체',
      '미사일과 직각(90°)을 유지하며 F키로 채프/플레어를 사출하십시오',
      anchorX, anchorY, null
    );
    // 좌하단 CM 기만체 슬롯도 함께 하이라이트
    drawTutorialBoxHighlight(ctx, 258, VH - 72, 230, 22, '#ffea55', '[F] 기만체(CM) 슬롯', null, null, 'bottom');
  } else if (step.focus === 'PLAYER_HEAT') {
    const tailPos = V.madd(P.pos, P.f, -9);
    const pr = projectWithOffscreenArrow(tailPos);
    if (pr.onScreen) {
      drawTutorialPointerRing(
        ctx, pr.x, pr.y, rJump + 6, '#ff9a3c',
        '기체 엔진 배기열 (IR 열원)',
        '애프터버너 가동 시 열 신호가 급증해 적외선 미사일에 쉽게 추적당합니다',
        anchorX, anchorY, null
      );
    }
    drawTutorialBoxHighlight(ctx, 258, VH - 122, 230, 24, '#ff9a3c', '스로틀 & 애프터버너(Z키)', anchorX, anchorY, 'top');
  } else if (step.focus === 'HUD_THR_CM') {
    drawTutorialBoxHighlight(ctx, 258, VH - 122, 230, 24, '#5cf', '[Z / Ctrl] 애프터버너 OFF & 감속', anchorX, anchorY, 'top');
    drawTutorialBoxHighlight(ctx, 258, VH - 72, 230, 22, '#ffea55', '[F] 플레어 기만체 사출', anchorX, anchorY, 'bottom');
  } else if (step.focus === 'HUD_STALL_RECOVERY') {
    // 실속 회복 전용 포커스: 스로틀/애프터버너 바와 전방 하단(기수 숙이기 방향)만 가리키며 기만체(F키)는 표시하지 않음!
    drawTutorialBoxHighlight(ctx, 258, VH - 122, 230, 24, '#ffaa33', '[Space / Z] 스로틀 상승 및 추력 확보', anchorX, anchorY, 'top');
    const hf = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
    const noseDownPt = V.add(P.pos, [hf[0] * 1800, -260, hf[2] * 1800]);
    const pr = projectWithOffscreenArrow(noseDownPt);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 6, '#7dff8a',
      '실속 회복 방향 (기수 수평 아래로 하강)',
      'W키(또는 마우스 아래)로 기수를 숙여 받음각을 줄이고 속도를 회복하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'ENEMY_AC' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow(ref.pos);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(2);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 4, '#5cf',
      `근접 교전 적기 (${dk}km)`,
      '선회율을 조절해 적기의 후방(6시)을 점유하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'SIG_ACE' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow(ref.pos);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(2);
    const etName = (typeof ENEMY_TYPES !== 'undefined' && ref.code && ENEMY_TYPES[ref.code]) ? ENEMY_TYPES[ref.code].name : null;
    const nameLbl = ref.callsign || ref.name || etName || ref.code || 'HOSTILE';
    const roleLbl = (ref.sig && ref.sig.isBfm)
      ? (ref.sig.role === 'DEFENSE' ? '공용 BFM · 방어' : ref.sig.role === 'OFFENSE' ? '공용 BFM · 공격' : '공용 BFM · 에너지')
      : (ref.sig && ref.sig.role === 'DEFENSE') ? '방어 기동'
      : (ref.sig && ref.sig.role === 'OFFENSE') ? '공격 기동'
      : '시그니처 기동';
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 6, tut.col || '#ffaa44',
      `${nameLbl} [${roleLbl}] (${dk}km)`,
      '3D 기동 자세와 베이퍼·기만체 궤적을 확인하고 대응 기동으로 파훼하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'HUD_SPD_TAPE') {
    const tapeW = 68, tapeH = 290, cy = VH / 2 - 10;
    const lx = Math.max(44, Math.floor(VW * 0.19));
    drawTutorialBoxHighlight(ctx, lx - 6, cy - 115, tapeW + 20, tapeH, '#5cf', '속도(SPD) · 하중(G) · 받음각(AoA)', anchorX, anchorY);
  } else if (step.focus === 'SAM_SITE' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow(ref.pos);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 4, '#ff6a4a',
      `적 방공 레이더 발신원 (${dk}km)`,
      '지형 차폐 또는 초저공 비행으로 레이더 시선을 끊으십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'HUD_ALT_TAPE') {
    const tapeW = 68, tapeH = 275, cy = VH / 2 - 10;
    const rx = Math.min(VW - 44 - tapeW, Math.floor(VW * 0.81) - tapeW);
    drawTutorialBoxHighlight(ctx, rx - 12, cy - 115, tapeW + 20, tapeH, '#7dff8a', '고도(ALT) 및 지면고도(AGL) 계기', anchorX, anchorY);
  } else if (step.focus === 'BEAM_LINE' && ref) {
    const bPos = ref.pos || (ref.unit && ref.unit.pos) || P.pos;
    const pr = projectWithOffscreenArrow(bPos);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 8, '#ff2255',
      '고출력 직사 조준 병기 (레일건 / 레이저)',
      '붉은 조준선 바깥으로 즉시 횡기동하여 사선을 벗어나십시오!',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'SEARCH_ZONE' && W.sub) {
    const sc = W.sub.searchCenter || W.sub.pos;
    const pr = projectWithOffscreenArrow([sc[0], 15, sc[2]]);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 12, '#6ef2b8',
      `예상 잠항 탐색 구역 (반경 ${(W.sub.searchR / 1000).toFixed(1)}km)`,
      '원이 줄어들기 전까지는 알리콘이 원 중심에서 벗어난 곳에 있을 수 있습니다',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'PATROL_AC') {
    const pat = (W.patrols || []).find((p) => p.alive);
    if (pat) {
      const pr = projectWithOffscreenArrow(pat.pos);
      drawTutorialPointerRing(
        ctx, pr.x, pr.y, rJump + 4, '#6ef2b8',
        `아군 대잠초계기 [${pat.callsign}]`,
        '수중에서 사출되는 적 무인기로부터 초계기를 호위하면 탐색 원이 빠르게 축소됩니다',
        anchorX, anchorY, pr.onScreen ? null : pr.ang
      );
    }
  } else if (step.focus === 'HUD_MAD_PANEL') {
    const boxW = 460, boxH = 88;
    const bx = (VW - boxW) / 2, by = VH - 252;
    drawTutorialBoxHighlight(ctx, bx, by, boxW, boxH, '#6ef2b8', 'MAD 자기탐색장치 파형 계기판 (고도 450m · 속도 340kt 이하)', anchorX, anchorY);
  } else if (step.focus === 'CANYON_FLOOR') {
    const fz = Math.min(MISSION4.totalDist, P.pos[2] + 1400);
    const fx = typeof canyonCenterX === 'function' ? canyonCenterX(fz) : P.pos[0];
    const pr = projectWithOffscreenArrow([fx, MISSION4.floorH + 160, fz]);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 10, '#7dff8a',
      '협곡 내부 안전 고도 구역 (AGL 700m 이하)',
      '이 높이 아래로 즉시 급강하하여 협곡 벽 뒤로 숨으십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'RADAR_CONE_SITE' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow([ref.pos[0], ref.pos[1] + 220, ref.pos[2]]);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 10, '#7dff8a',
      `조기경보 레이더 역원뿔 조사 구역 (${dk}km)`,
      '산 능선 위로 올라가 녹색 원뿔에 닿으면 적 요격기가 긴급 출격합니다',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'HUD_MINI_RADAR') {
    drawTutorialBoxHighlight(ctx, 16, VH - 175, 224, 155, '#7dff8a', '근접 레이더망 스코프 (붉은 탐지 원 우회 & M키 전체 지도)', anchorX, anchorY, 'top');
  } else if (step.focus === 'SURFACED_SUB' && W.sub) {
    const pr = projectWithOffscreenArrow([W.sub.pos[0], 18, W.sub.pos[2]]);
    const dk = (V.dist(W.sub.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 10, '#ffd24a',
      `부상한 잠수항공모함 알리콘 (${dk}km)`,
      '선체 양현의 밸러스트 탱크 4기를 모두 파괴해야 재잠항을 막을 수 있습니다',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'HUD_WPN_RACK') {
    drawTutorialBoxHighlight(ctx, VW - 436, VH - 205, 226, 180, '#ffd24a', '현재 무장 랙 (기지/항모 착륙 시 대함·공대지 폭장으로 교체)', anchorX, anchorY, 'top');
  } else if (step.focus === 'RESUPPLY_BASE') {
    const canC = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(P.ac);
    const bPos = (canC && W.carrier && W.carrier.alive) ? W.carrier.pos : MISSION7.airbasePos;
    const bName = (canC && W.carrier && W.carrier.alive) ? '아군 항모 PTOS 엔터프라이즈' : '남서쪽 전진 지상기지 활주로';
    const pr = projectWithOffscreenArrow([bPos[0], 20, bPos[2]]);
    const dk = (V.dist(bPos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 8, '#7dff8a',
      `${bName} (${dk}km)`,
      '기어(G)를 내리고 착륙하면 부상 타격용 폭장으로 즉시 재보급됩니다',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'CIWS_SHIP' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow(ref.pos);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 6, '#ff8844',
      `근접방어기관포(CIWS) 탄막 사격함 (${dk}km)`,
      '3.5km 이내 정면 돌입을 피하고 원거리 미사일이나 폭탄을 활용하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'ALLY_ASSET_TGT' && ref && ref.asset && ref.asset.pos) {
    const ast = ref.asset;
    const pr = projectWithOffscreenArrow(ast.pos);
    const dk = (V.dist(ast.pos, P.pos) / 1000).toFixed(1);
    const pct = Math.max(1, Math.round((ast.hp / (ast.hpMax || 100)) * 100));
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 8, '#6cf',
      `호위 대상: ${ast.callsign || ast.name} (${dk}km · HP ${pct}%)`,
      '아군 지원 자산이 격추·격침되지 않도록 주변 적기를 소탕하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'ALLY_ASSET_ATTACKER' && ref && ref.attacker && ref.attacker.pos) {
    const atk = ref.attacker;
    const pr = projectWithOffscreenArrow(atk.pos);
    const dk = (V.dist(atk.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 6, '#ff4a4a',
      `최우선 요격 표적: ${atk.callsign || '적 공격기'} (${dk}km)`,
      '아군 자산을 공격 중인 이 적기를 먼저 격추하십시오!',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  }

  // --- 중앙 슬로모션 튜토리얼 카드 렌더링 ---
  drawChamferBox(ctx, cardX, cardY, cardW, cardH, 'rgba(6, 16, 22, 0.94)', col, 10, 2.4);
  ctx.fillStyle = col;
  ctx.fillRect(cardX, cardY, 7, cardH);

  const stepTag = `SLOW-MOTION  |  STEP ${tut.stepIdx + 1} / ${tut.steps.length}`;
  const stepTagW = Math.min(200, Math.ceil(measureTxtW(ctx, stepTag, 12)) + 10);
  txtFit(ctx, `⚡ ${tut.title}`, cardX + 22, cardY + 26, Math.max(120, cardW - 48 - stepTagW), col, 'left', 14, 10);
  txtFit(ctx, stepTag, cardX + cardW - 18, cardY + 26, stepTagW, '#8de4ff', 'right', 12, 9);

  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cardX + 18, cardY + 36); ctx.lineTo(cardX + cardW - 18, cardY + 36); ctx.stroke();

  lines.forEach((ln, idx) => {
    txtFit(ctx, ln, cardX + cardW / 2, cardY + 62 + idx * 25, cardW - 44, '#ffffff', 'center', 17, 12);
  });

  // 하단 다음 단계 / 슬로모션 해제 버튼
  const isLast = tut.stepIdx >= tut.steps.length - 1;
  const btnTxt = isLast ? '▶ [Space / Enter / 클릭] 슬로모션 해제 및 교전 재개' : `▶ [Space / Enter / 클릭] 다음 안내 (${tut.stepIdx + 1}/${tut.steps.length})`;
  txtFit(ctx, btnTxt, cardX + cardW / 2, cardY + cardH - 14, cardW - 36, ((tut.totalT * 3) | 0) % 2 === 0 ? col : '#fff', 'center', 13, 9.5);

  tut.hits.push({ x: 0, y: 0, w: VW, h: VH, act: 'next' });
  ctx.restore();
}


// ---------- Tu-22M3 후방 60도 GSh-23 방어 터렛 HUD (자동 사격 인디케이터 + 수동 사수 시점 리드선·회전제한·조준보정·지상 탄착점) ----------
function drawAc130Hud(ctx, W, P) {
  if (!P || !P.alive || !P.isAc130) return;
  const tr = typeof initAc130Turret === 'function' ? initAc130Turret(P) : P.ac130Turret;
  const S = typeof AC130_WEAPONS_SPEC !== 'undefined' ? AC130_WEAPONS_SPEC : { halfArcDeg: 45, slewRateDeg: 90, maxRange: 14000 };

  // 1번 슬롯(직접 조종 모드): 전방 비행 시점 안내만 하단에 표시
  if (!(typeof isAc130GunnerMode === 'function' && isAc130GunnerMode(P))) {
    txt(ctx, '✈ AC-130J PILOT FLIGHT MODE [1번: 직접 조종]  |  좌현 포수 시점 & AI 자동회피 전환 → [2] 105mm 곡사포  ·  [3] 40mm 보포스  ·  [5] 20mm 고폭기관포', VW / 2, VH - 30, '#7dff8a', 'center', 13);
    return;
  }
  if (!tr) return;

  const turretPos = typeof getAc130MuzzlePos === 'function' ? getAc130MuzzlePos(P, 0) : P.pos;
  const bF = typeof getAc130MountBasis === 'function' ? getAc130MountBasis(P).bF : V.mul(P.r, -1); // 좌현 하향(-22°) 포가 중심축

  // 1) 좌현 90° 사각(반각 45°) 회전 한계 원 표시 (Tu-22M3 터릿 스타일)
  const centerScr = proj(V.madd(CAM.pos, bF, 1000));
  if (centerScr && typeof ac130AnglesToDir === 'function') {
    const edgeDir = ac130AnglesToDir(P, S.halfArcDeg * D2R, 0);
    const edgeScr = proj(V.madd(CAM.pos, edgeDir, 1000));
    const coneR = edgeScr ? Math.hypot(edgeScr[0] - centerScr[0], edgeScr[1] - centerScr[1]) : VH * 0.44;
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 255, 138, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(centerScr[0], centerScr[1], coneR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    txt(ctx, `PORT-SIDE 90° GUNSHIP ARC LIMIT (SLEW ${S.slewRateDeg}°/s · SOFT AIM-ASSIST)`, centerScr[0], Math.max(135, centerScr[1] - coneR - 8), 'rgba(125,255,138,0.85)', 'center', 11);
    ctx.restore();
  }

  // 2) 사각 내 모든 공중/지상/함선 표적의 탄도 리드선(Lead Line) 및 예측 피퍼 표시
  for (const sol of (tr.leadSolutions || [])) {
    const sE = proj(sol.e.pos);
    const sL = proj(sol.leadWorld);
    if (!sE || !sL) continue;
    const isAssisted = tr.assistTgt === sol.e;
    const col = isAssisted ? '#3f3' : sol.isAir ? '#ffea55' : '#ff9a3c';
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = isAssisted ? 2.4 : 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(sE[0], sE[1]);
    ctx.lineTo(sL[0], sL[1]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeRect(sE[0] - 11, sE[1] - 11, 22, 22);
    ctx.beginPath();
    ctx.arc(sL[0], sL[1], isAssisted ? 12 : 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sL[0], sL[1], 2.5, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();

    const tName = sol.e.callsign || sol.e.name || sol.e.code || (sol.e.kind ? sol.e.kind.toUpperCase() : 'TGT');
    let affHint = '';
    if (P.wsel === 2 && typeof calc105mmArmorAffinity === 'function') {
      const aff = calc105mmArmorAffinity(sol.e, P.c105Mode || 'HE');
      if (aff.mul > 1) affHint = ` [★${P.c105Mode || 'HE'} +${Math.round((aff.mul - 1) * 100)}%]`;
      else if (aff.mul < 1) affHint = ` [▼${P.c105Mode || 'HE'} -${Math.round((1 - aff.mul) * 100)}%]`;
    }
    txt(ctx, `${tName} ${(sol.d / 1000).toFixed(2)}km${affHint}${isAssisted ? ' [ASSIST]' : ''}`, sE[0] + 15, sE[1] - 6, col, 'left', 11);
    ctx.restore();
  }

  // 3) 지면 탄착점(Ground HE/HEAT Impact Pipper) 및 폭발 반경 표시
  const c105Key = P.c105Mode || 'HE';
  const isHeat105 = P.wsel === 2 && c105Key === 'HEAT';
  const gPt = typeof agmPoint === 'function' ? agmPoint(turretPos, tr.aimDir, S.maxRange) : null;
  if (gPt) {
    const sg = proj(gPt);
    if (sg) {
      const splashR = P.wsel === 2 ? (isHeat105 ? 22 : 98) : P.wsel === 3 ? 34 : 20;
      const impCol = isHeat105 ? '#55ffff' : 'rgba(255, 180, 70, 0.88)';
      ctx.strokeStyle = impCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(sg[0], sg[1], P.wsel === 2 ? (isHeat105 ? 7 : 18) : P.wsel === 3 ? 10 : 7, 0, Math.PI * 2);
      ctx.stroke();
      txt(ctx, `${P.wsel === 2 ? c105Key : 'HE'} IMPACT ${(V.dist(gPt, turretPos) / 1000).toFixed(2)}km (R=${splashR}m)`, sg[0] + 20, sg[1] + 4, isHeat105 ? '#55ffff' : '#ffb446', 'left', 11);
    }
  }

  // 4) 조준 명령 사각형(Command Reticle) vs 실제 포신 조준원(Actual Barrel — 95°/s 회전속도 반영)
  const cmdDir = ac130AnglesToDir(P, tr.cmdYaw, tr.cmdPitch);
  const sCmd = proj(V.madd(CAM.pos, cmdDir, 1000));
  const sAct = proj(V.madd(CAM.pos, tr.aimDir, 1000));
  if (sCmd) {
    ctx.strokeStyle = tr.assistTgt ? '#3f3' : 'rgba(255, 234, 85, 0.88)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(sCmd[0] - 12, sCmd[1] - 12, 24, 24);
  }
  if (sAct) {
    const isReloading = (P.wsel === 2 && P.c105ReloadT > 0) || (P.wsel === 3 && P.c40ReloadT > 0);
    const fireCol = isReloading ? '#ff5555' : tr.firing ? '#ff9a3c' : (tr.assistTgt ? '#3f3' : (isHeat105 ? '#55ffff' : '#7dff8a'));
    const rSz = P.wsel === 2 ? (isHeat105 ? 15 : 24) : P.wsel === 3 ? 16 : 12;
    ctx.strokeStyle = fireCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(sAct[0], sAct[1], rSz, 0, Math.PI * 2);
    ctx.moveTo(sAct[0] - rSz - 10, sAct[1]); ctx.lineTo(sAct[0] - rSz + 4, sAct[1]);
    ctx.moveTo(sAct[0] + rSz - 4, sAct[1]);  ctx.lineTo(sAct[0] + rSz + 10, sAct[1]);
    ctx.moveTo(sAct[0], sAct[1] - rSz - 10); ctx.lineTo(sAct[0], sAct[1] - rSz + 4);
    ctx.moveTo(sAct[0], sAct[1] + rSz - 4);  ctx.lineTo(sAct[0], sAct[1] + rSz + 10);
    ctx.stroke();

    const wStatus = P.wsel === 2
      ? (P.c105ReloadT > 0
          ? `105MM [${c105Key}] RELOADING ${P.c105ReloadT.toFixed(1)}s`
          : `105MM M102 [${c105Key} · ${isHeat105 ? '중장갑+35%/직격960' : '경장갑+40%/반경98m'}] (${P.st.c105}/50)`)
      : P.wsel === 3
      ? (P.c40ReloadT > 0 ? `40MM CLIP RELOAD ${P.c40ReloadT.toFixed(1)}s` : `40MM BOFORS [${P.c40Clip}/5 | ${P.st.c40}]`)
      : `20MM M61 HE FULL-AUTO [${P.st.gun}/2500]`;
    txt(ctx, wStatus, sAct[0], sAct[1] + rSz + 20, fireCol, 'center', 12);
  }

  // 5) 상단 좌현 포수 & AI 자동 조종·노칭·DIRCM 상태 배너
  const isThreat = P.ac130AutoMode && (P.ac130AutoMode.includes('NOTCH') || P.ac130AutoMode.includes('DIRCM'));
  const bCol = isThreat ? '#ff9a3c' : (isHeat105 ? '#55ffff' : '#ffd24a');
  const wTitle = P.wsel === 2 ? `[2번] 105mm M102 [${c105Key}] (2번/U: 탄종 전환)` : P.wsel === 3 ? '[3번] 40mm L/60 보포스 (5발 클립·5s 장전)' : '[5번] 20mm M61 고폭기관포 (풀연사)';
  const ac130L1 = `PORT-SIDE GUNNER: ${wTitle}  |  🤖 ${P.ac130AutoMode || 'AI AUTO-PILOT'}`;
  const ac130L2 = '마우스/WASD/화살표: 포신 조준 · 좌클릭: 사격 · [2재입력/U]: 105mm HE↔HEAT 전환 · [T/L]: TGP 선회타겟 지정 · [1]: 직접조종';
  const ac130W = Math.min(VW - 40, Math.max(620, Math.ceil(Math.max(measureTxtW(ctx, ac130L1, 13), measureTxtW(ctx, ac130L2, 11))) + 34));
  drawChamferBox(ctx, VW / 2 - ac130W / 2, 74, ac130W, 44, 'rgba(8, 22, 16, 0.90)', bCol, 8, 1.6);
  txtFit(ctx, ac130L1, VW / 2, 92, ac130W - 24, bCol, 'center', 13, 9.5);
  txtFit(ctx, ac130L2, VW / 2, 110, ac130W - 24, '#d6f5e0', 'center', 11, 8.5);
}
function drawRearTurretHud(ctx, W, P) {
  if (P && P.isAc130) drawAc130Hud(ctx, W, P);
  const tr = P && P.turret;
  if (!tr || !P.alive) return;
  const S = P.ac.turretSpec || TU22_TURRET_SPEC;
  const turretPos = V.madd(P.pos, P.f, S.tailOffset || -13.5);

  if (tr.mode !== 'MANUAL') {
    // 전방 비행 시점에서도 후방 터렛이 자동 교전 중이거나 재장전 중일 때 상단/하단에 상태 알림 표시
    if (tr.reloadT > 0) {
      txt(ctx, `↻ REAR TURRET [GSh-23] RELOADING... ${tr.reloadT.toFixed(1)}s  ([+]:수동시점)`, VW / 2, VH - 32, '#fa4', 'center', 13);
    } else if (tr.mode === 'AUTO' && tr.autoTgt && tr.autoTgt.alive) {
      const d = V.dist(tr.autoTgt.pos, turretPos);
      const col = tr.firing ? '#ff9a3c' : '#7dff8a';
      txt(ctx, `◀ REAR GSh-23 ${tr.firing ? 'FIRING' : 'TRACKING'}: ${tr.autoTgt.callsign || tr.autoTgt.code || 'BANDIT'} (${(d / 1000).toFixed(2)}km) | AMMO ${tr.ammo}/${tr.ammoMax} ([+]:수동조작 / [U]:조기장전) ▶`, VW / 2, VH - 32, col, 'center', 13);
    }
    return;
  }

  // [수동 조작(MANUAL) 후방 사수 전용 전체화면 HUD]
  const bF = V.mul(P.f, -1);
  const centerScr = proj(V.madd(CAM.pos, bF, 1000));
  if (centerScr) {
    const edgeDir = turretAnglesToDir(P, S.halfArcDeg * D2R, 0);
    const edgeScr = proj(V.madd(CAM.pos, edgeDir, 1000));
    const coneR = edgeScr ? Math.hypot(edgeScr[0] - centerScr[0], edgeScr[1] - centerScr[1]) : VH * 0.42;
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 255, 138, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(centerScr[0], centerScr[1], coneR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    txt(ctx, `REAR 60° TURRET ARC LIMIT (SLEW ${S.slewRateDeg}°/s · SOFT AIM-ASSIST)`, centerScr[0], Math.max(130, centerScr[1] - coneR - 8), 'rgba(125,255,138,0.82)', 'center', 11);
    ctx.restore();
  }

  // 사각 내 모든 적기의 실시간 리드선(Lead Line) 및 탄도 예측 피퍼 표시
  for (const sol of (tr.leadSolutions || [])) {
    const sE = proj(sol.e.pos);
    const sL = proj(sol.leadWorld);
    if (!sE || !sL) continue;
    const isAssisted = tr.assistTgt === sol.e;
    const col = isAssisted ? '#3f3' : sol.inRange ? (sol.isClose ? '#ff4a4a' : '#ffea55') : 'rgba(130, 210, 255, 0.65)';
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = isAssisted ? 2.4 : 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(sE[0], sE[1]);
    ctx.lineTo(sL[0], sL[1]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeRect(sE[0] - 11, sE[1] - 11, 22, 22);
    ctx.beginPath();
    ctx.arc(sL[0], sL[1], isAssisted ? 12 : 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sL[0], sL[1], 2.5, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();

    const tag = `${sol.e.callsign || sol.e.code || 'TGT'} ${(sol.d / 1000).toFixed(2)}km${isAssisted ? ' [ASSIST]' : ''}`;
    txt(ctx, tag, sE[0] + 15, sE[1] - 6, col, 'left', 11);
    ctx.restore();
  }

  // 지상 소사(Strafe)용 지면 탄착점(Ground Impact Pipper) 표시
  const gPt = typeof agmPoint === 'function' ? agmPoint(turretPos, tr.aimDir, S.maxRange) : null;
  if (gPt) {
    const sg = proj(gPt);
    if (sg) {
      ctx.strokeStyle = 'rgba(255, 180, 70, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sg[0], sg[1], 7, 0, Math.PI * 2);
      ctx.stroke();
      txt(ctx, `GND ${(V.dist(gPt, turretPos) / 1000).toFixed(2)}km`, sg[0] + 11, sg[1] + 4, '#ffb446', 'left', 11);
    }
  }

  // 조준 명령 사각형(Command Reticle) vs 실제 포신 조준원(Actual Barrel — 85°/s 회전속도 제한 표시)
  const cmdDir = turretAnglesToDir(P, tr.cmdYaw, tr.cmdPitch);
  const sCmd = proj(V.madd(CAM.pos, cmdDir, 1000));
  const sAct = proj(V.madd(CAM.pos, tr.aimDir, 1000));
  if (sCmd) {
    ctx.strokeStyle = tr.assistTgt ? '#3f3' : 'rgba(255, 234, 85, 0.88)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(sCmd[0] - 11, sCmd[1] - 11, 22, 22);
  }
  if (sAct) {
    const fireCol = tr.reloadT > 0 ? '#ff5555' : tr.firing ? '#ff9a3c' : (tr.assistTgt ? '#3f3' : '#7dff8a');
    ctx.strokeStyle = fireCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(sAct[0], sAct[1], 15, 0, Math.PI * 2);
    ctx.moveTo(sAct[0] - 23, sAct[1]); ctx.lineTo(sAct[0] - 8, sAct[1]);
    ctx.moveTo(sAct[0] + 8, sAct[1]);  ctx.lineTo(sAct[0] + 23, sAct[1]);
    ctx.moveTo(sAct[0], sAct[1] - 23); ctx.lineTo(sAct[0], sAct[1] - 8);
    ctx.moveTo(sAct[0], sAct[1] + 8);  ctx.lineTo(sAct[0], sAct[1] + 23);
    ctx.stroke();
  }

  // 상단 수동 사수 상태 배너
  const stText = tr.reloadT > 0
    ? `RELOADING... ${tr.reloadT.toFixed(1)}s`
    : `AMMO ${tr.ammo} / ${tr.ammoMax}  (${tr.ammo < tr.ammoMax ? '[U] 조기 재장전(35s)' : 'FULL'})`;
  const rtL1 = 'REAR TAIL GUNNER [GSh-23 23mm · 85°/s] — AUTO-LEVEL FLIGHT';
  const rtL2 = `${stText}   |   마우스/WASD/화살표: 조준 · 좌클릭: 사격 · [+]: 전방 복귀 · [4]: AUTO/OFF`;
  const rtW = Math.min(VW - 40, Math.max(540, Math.ceil(Math.max(measureTxtW(ctx, rtL1, 13), measureTxtW(ctx, rtL2, 11))) + 34));
  drawChamferBox(ctx, VW / 2 - rtW / 2, 74, rtW, 44, 'rgba(8, 22, 16, 0.90)', '#ffd24a', 8, 1.6);
  txtFit(ctx, rtL1, VW / 2, 92, rtW - 24, '#ffd24a', 'center', 13, 9.5);
  txtFit(ctx, rtL2, VW / 2, 110, rtW - 24, '#d6f5e0', 'center', 11, 8.5);
}


// =====================================================================
// 상면 기체 형상(Top-Down Aircraft Silhouette) 피해 표시기 & 콕핏 부상 왜곡 & 항모 광학착함유도장치(IFLOLS)
// =====================================================================
function subsysColor(pt) {
  // 완파(100% 손상) 시 검정색으로 바꾸거나(또는 주익은 아예 렌더링을 생략) 처리
  if (!pt || pt.dead || pt.ratio >= 1 - 1e-4) return { fill: 'rgba(12, 14, 16, 0.96)', stroke: '#441818', dead: true };
  const r = pt.ratio || 0;
  // 0 ~ 30% 미만은 성능 저하 없음 -> 정상 녹색 표시
  if (r < 0.30) return { fill: 'rgba(40, 175, 95, 0.72)', stroke: '#7dff8a', dead: false };
  // 30% ~ 99% 구간: 노란색 -> 주황색 -> 붉은색으로 점진적 변화
  const s = clamp((r - 0.30) / 0.70, 0, 1);
  const red = 255;
  const grn = Math.round(225 * (1 - s * 0.86));
  const blu = Math.round(45 * (1 - s));
  return { fill: `rgba(${red},${grn},${blu},0.82)`, stroke: `rgb(${red},${grn},${blu})`, dead: false };
}

function getSubsysStatusSummary(P) {
  const sys = (typeof initSubsystems === 'function') ? initSubsystems(P) : (P && P.subsys);
  if (!sys) return { text: 'ALL SYSTEMS NOMINAL', col: '#7dff8a' };
  const alerts = [];
  if (sys.wingL.dead || sys.wingR.dead) alerts.push(['WING SEVERED', '#ff3333']);
  else if (sys.wingL.sev > 0 || sys.wingR.sev > 0) alerts.push([`WING -${Math.round(Math.max(sys.wingL.ratio, sys.wingR.ratio) * 100)}%`, '#ffaa44']);
  if (sys.engL.dead || sys.engR.dead) alerts.push(['ENG OUT', '#ff3333']);
  else if (sys.engL.sev > 0 || sys.engR.sev > 0) alerts.push([`ENG -${Math.round(Math.max(sys.engL.ratio, sys.engR.ratio) * 100)}%`, '#ffaa44']);
  if (sys.radome.dead) alerts.push(['RADAR FAIL', '#ff4444']);
  else if (sys.radome.sev > 0) alerts.push(['RADAR DEG', '#ffea55']);
  if (sys.computer.dead) alerts.push(['FCS FAIL', '#ff3355']);
  else if (sys.computer.sev > 0) alerts.push(['FCS ERR', '#ffea55']);
  if (sys.cockpit.sev > 0) alerts.push(['PILOT INJURY', '#ff5577']);
  if (!alerts.length) return { text: 'SYS: ALL NOMINAL (<30%)', col: '#7dff8a' };
  return { text: alerts.slice(0, 2).map((a) => a[0]).join(' · '), col: alerts[0][1] };
}

function drawTopDownDamageDoll(ctx, P, cx, cy, scale) {
  const sys = (typeof initSubsystems === 'function') ? initSubsystems(P) : (P && P.subsys);
  if (!sys) return;
  const S = scale || 1.2;
  ctx.save();

  // 배경 원형 스코프 링
  ctx.fillStyle = 'rgba(4, 12, 10, 0.85)';
  ctx.beginPath(); ctx.arc(cx, cy, 33 * S, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, 33 * S, 0, Math.PI * 2); ctx.stroke();

  const drawPart = (pts, cObj, hideOnDead) => {
    // 완파된 주익은 아예 렌더링을 지워버리거나 검정색으로 표시
    if (cObj.dead && hideOnDead) return;
    ctx.beginPath();
    pts.forEach(([dx, dy], i) => {
      const x = cx + dx * S, y = cy + dy * S;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = cObj.fill;
    ctx.fill();
    ctx.strokeStyle = cObj.stroke;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  };

  // 1) 좌·우 주익 및 미익 (완파 시 아예 렌더링에서 지워 날개가 날아간 형상으로 표시!)
  drawPart([[-5.5, -4], [-26, 7], [-24, 13], [-5.5, 9]], subsysColor(sys.wingL), true);
  drawPart([[ 5.5, -4], [ 26, 7], [ 24, 13], [ 5.5, 9]], subsysColor(sys.wingR), true);
  drawPart([[-4.5, 14], [-15, 21], [-14, 24], [-4.5, 20]], subsysColor(sys.wingL), true);
  drawPart([[ 4.5, 14], [ 15, 21], [ 14, 24], [ 4.5, 20]], subsysColor(sys.wingR), true);

  // 2) 중앙 동체 (Fuselage — 완파 시 검정색)
  drawPart([[-5.5, -10], [5.5, -10], [6.2, 13], [-6.2, 13]], subsysColor(sys.fuselage), false);

  // 3) 기수 레이돔 (Radome — 완파 시 검정색)
  drawPart([[0, -25], [-4.8, -10], [4.8, -10]], subsysColor(sys.radome), false);

  // 4) 좌·우 엔진 노즐 (Engines — 완파 시 검정색)
  if (typeof isSingleEngineAc === 'function' && isSingleEngineAc(P.ac)) {
    drawPart([[-4.2, 13], [4.2, 13], [3.4, 24], [-3.4, 24]], subsysColor(sys.engL), false);
  } else {
    drawPart([[-5.8, 13], [-0.8, 13], [-1.2, 24], [-5.0, 24]], subsysColor(sys.engL), false);
    drawPart([[ 0.8, 13], [ 5.8, 13], [ 5.0, 24], [ 1.2, 24]], subsysColor(sys.engR), false);
  }

  // 5) 조종석 캐노피 (Cockpit — 수리 불가, 전방 상단 캡슐)
  drawPart([[0, -14], [-2.8, -6.5], [0, -1.5], [2.8, -6.5]], subsysColor(sys.cockpit), false);

  // 6) 비행·무장 컴퓨터 코어 (Computer/FCS — 동체 중앙 다이아몬드)
  drawPart([[0, 1.5], [-3.2, 6.0], [0, 10.5], [3.2, 6.0]], subsysColor(sys.computer), false);

  ctx.restore();
}

// 콕핏(파일럿 부상) 30% 이상 시 화면 일그러짐·붉은 맥박 비네트 & 컴퓨터 손상 시 HUD 글리치 연출
function drawCockpitInjuryOverlay(ctx, W, P) {
  const sys = P && P.subsys;
  if (!sys || !P.alive) return;
  const cSev = sys.cockpit.sev || 0;
  const compSev = sys.computer.sev || 0;

  if (cSev > 0) {
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(W.t * (3.5 + cSev * 5.0));
    const alpha = clamp(cSev * (0.26 + 0.18 * pulse), 0.05, 0.52);
    const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * (0.45 - 0.18 * cSev), VW / 2, VH / 2, Math.max(VW, VH) * 0.72);
    g.addColorStop(0, 'rgba(180, 0, 20, 0)');
    g.addColorStop(1, `rgba(190, 12, 24, ${alpha.toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);

    // 파일럿 부상으로 인한 시야 왜곡(굴절 스캔라인 & 캐노피 크랙/블러 효과)
    const warpX = Math.sin(W.t * 4.2) * 14 * cSev;
    const warpY = Math.cos(W.t * 3.1) * 9 * cSev;
    ctx.strokeStyle = `rgba(255, 90, 110, ${(0.18 * cSev).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18 + warpX, 18 + warpY, VW - 36, VH - 36);
    if (cSev > 0.35) {
      txt(ctx, `⚠ PILOT INJURY (${Math.round(sys.cockpit.ratio * 100)}% — NON-REPAIRABLE)`, VW / 2 + warpX * 0.5, 138 + warpY * 0.5, '#ff6677', 'center', 12);
    }
    ctx.restore();
  }

  if (compSev > 0 && ((W.t * 18) | 0) % Math.max(2, Math.round(9 - compSev * 7)) === 0) {
    ctx.save();
    ctx.fillStyle = `rgba(125, 255, 180, ${(0.07 * compSev).toFixed(3)})`;
    const gy = ((W.t * 370) % VH) | 0;
    ctx.fillRect(0, gy, VW, 3 + compSev * 8);
    ctx.restore();
  }
}

// 항모 비행갑판 위 1~5번 어레스팅 와이어 3D 렌더링 (#3 타겟 와이어는 황금빛 강조)
function drawCarrierArrestingWires3D(ctx, W, cp) {
  const dCam = V.dist(CAM.pos, cp), fog = Math.min(0.68, dCam / 90000);
  // 1) 항모 하부 선체 외벽 (y: 0 ~ 16m): 비행갑판보다 먼저 그리고, 백페이스 컬링이 적용된 drawBlock으로 측면/함미/함수 벽면만 깔끔하게 렌더링
  drawBlock(ctx, [cp[0], 0, cp[2]], 34, 16.0, 460, 0, [74, 84, 96], fog);

  // 2) 비행갑판 아스팔트 상면 (y = 16.08m): 긴 단일 폴리곤의 클리핑 왜곡을 막기 위해 8개 구간으로 분할 렌더링
  const deckY = 16.08;
  const segLen = 115;
  for (let z0 = -460; z0 < 460; z0 += segLen) {
    const z1 = Math.min(460, z0 + segLen);
    poly(ctx, [
      [cp[0] - 33.5, deckY, cp[2] + z0],
      [cp[0] + 33.5, deckY, cp[2] + z0],
      [cp[0] + 33.5, deckY, cp[2] + z1],
      [cp[0] - 33.5, deckY, cp[2] + z1],
    ], rgb([46, 50, 56], 1.0, fog), 'rgba(30,34,40,0.45)');
  }

  // 3) 활주로 좌·우 백색 안전 경계선 (x = ±28m) 및 함미 램프(Ramp) 적백 경고 임계선
  const markY = 16.16;
  for (const sx of [-28, 20]) {
    poly(ctx, [
      [cp[0] + sx - 0.7, markY, cp[2] - 445],
      [cp[0] + sx + 0.7, markY, cp[2] - 445],
      [cp[0] + sx + 0.7, markY, cp[2] + 445],
      [cp[0] + sx - 0.7, markY, cp[2] + 445],
    ], 'rgba(225, 232, 240, 0.75)');
  }
  // 함미/함수 착함 진입단 램프 경고 줄무늬
  for (const zEnd of [-454, 446]) {
    for (let bx = -24; bx <= 16; bx += 8) {
      poly(ctx, [
        [cp[0] + bx, markY, cp[2] + zEnd],
        [cp[0] + bx + 5, markY, cp[2] + zEnd],
        [cp[0] + bx + 5, markY, cp[2] + zEnd + 8],
        [cp[0] + bx, markY, cp[2] + zEnd + 8],
      ], 'rgba(235, 185, 65, 0.85)');
    }
  }

  // 4) 활주로 중앙 황색 점선 (x = -4m: 우현 아일랜드 함교와 간섭 없는 착함 중심선)
  const clX = cp[0] - 3.5;
  for (let z = cp[2] - 420; z < cp[2] + 410; z += 75) {
    poly(ctx, [
      [clX - 1.2, markY, z],
      [clX + 1.2, markY, z],
      [clX + 1.2, markY, z + 38],
      [clX - 1.2, markY, z + 38],
    ], 'rgb(240, 215, 95)');
  }

  // 5) 1~5번 어레스팅 와이어 (3D 갑판 밴드 + 양단 앵커 플레이트 + 2D 고대비 케이블 실선 + 와이어 번호 마커)
  const C = typeof CARRIER_LANDING_SPEC !== 'undefined' ? CARRIER_LANDING_SPEC : null;
  const wires = (C && C.wires) || [];
  const P = W.player;
  const appSign = (P && P.pos[2] > cp[2] + 300 && P.vel[2] < 0) ? -1 : 1;
  const wireY = 16.24;

  // #3 타겟 와이어 주변 터치다운 존(Touchdown Box) 하이라이트 테두리
  const w3Z = cp[2] - 90 * appSign;
  poly(ctx, [
    [cp[0] - 26, markY, w3Z - 24],
    [cp[0] + 18, markY, w3Z - 24],
    [cp[0] + 18, markY, w3Z + 24],
    [cp[0] - 26, markY, w3Z + 24],
  ], 'rgba(255, 215, 60, 0.14)', 'rgba(255, 220, 70, 0.55)');

  for (const w of wires) {
    const wz = cp[2] + w.relDist * appSign;
    const isTarget = w.num === 3;
    const isFirst = w.num === 1;
    const col3d = isTarget ? 'rgba(255, 230, 65, 0.96)' : isFirst ? 'rgba(255, 145, 65, 0.88)' : 'rgba(130, 235, 255, 0.85)';
    const halfThick = isTarget ? 2.2 : 1.3;

    // (a) 3D 갑판 위 와이어 띠
    poly(ctx, [
      [cp[0] - 27, wireY, wz - halfThick],
      [cp[0] + 19, wireY, wz - halfThick],
      [cp[0] + 19, wireY, wz + halfThick],
      [cp[0] - 27, wireY, wz + halfThick],
    ], col3d);

    // (b) 와이어 좌·우 끝단 도르래(Sheave) 앵커 마커 박스 (낮은 시점에서도 와이어 위치가 한눈에 보이도록)
    for (const ax of [cp[0] - 29.5, cp[0] + 20.5]) {
      poly(ctx, [
        [ax - 1.8, wireY + 0.05, wz - 3.2],
        [ax + 1.8, wireY + 0.05, wz - 3.2],
        [ax + 1.8, wireY + 0.05, wz + 3.2],
        [ax - 1.8, wireY + 0.05, wz + 3.2],
      ], isTarget ? '#ffea4a' : isFirst ? '#ff9a4a' : '#7dff8a');
    }

    // (c) 2D 클리핑 투영 실선: 갑판 위 낮은 카메라 각도에서도 픽셀이 뭉개지지 않고 선명하게 와이어가 보이도록 이중 스트로크 처리
    const cpLine = clipNear([toCam([cp[0] - 28, wireY + 0.12, wz]), toCam([cp[0] + 20, wireY + 0.12, wz])]);
    if (cpLine.length >= 2) {
      const s0 = toScr(cpLine[0]), s1 = toScr(cpLine[1]);
      ctx.save();
      ctx.strokeStyle = 'rgba(10, 15, 20, 0.85)';
      ctx.lineWidth = isTarget ? 5.5 : 4.0;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      ctx.strokeStyle = isTarget ? '#ffea4a' : isFirst ? '#ff9a4a' : '#7dff8a';
      ctx.lineWidth = isTarget ? 3.2 : 2.2;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      if (dCam < 3400) {
        const lbl = isTarget ? '★#3 TARGET' : `#${w.num}`;
        txt(ctx, lbl, s0[0] - 8, s0[1] + 4, isTarget ? '#ffea4a' : isFirst ? '#ffaa55' : '#8de4ff', 'right', isTarget ? 12 : 11);
      }
      ctx.restore();
    }
  }
}

// 항모 착함 광학유도장치(IFLOLS "Meatball" Lens & Wire 1~5 / Bolter HUD)
function drawCarrierIflolsHud(ctx, W, P) {
  if (!P || !P.alive) return;
  const cp = typeof getActiveCarrierPos === 'function' ? getActiveCarrierPos(W) : null;
  if (!cp) return;
  if (W.mission === 8 && !(typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(P.ac))) return;

  const C = typeof CARRIER_LANDING_SPEC !== 'undefined' ? CARRIER_LANDING_SPEC : { iflolsRange: 9500, targetGlideDeg: 3.5, maxBallDeg: 1.8, deckY: 16.2 };
  const dHoriz = Math.hypot(P.pos[0] - cp[0], P.pos[2] - cp[2]);
  if (dHoriz > (C.iflolsRange || 9500)) return;

  // 기어를 내렸거나 귀환 페이즈이거나 항모 3.8km 이내일 때 IFLOLS 표시
  const showIflols = P.gear || W.phase === 'RTB' || W.phase === 'ABORT_RTB' || dHoriz <= 3800 || P.onGround;
  if (!showIflols) return;

  // 진입 방향 기준 #3 타겟 와이어(relDist = -90m)의 월드 좌표
  const appSign = (P.pos[2] > cp[2] + 300 && P.vel[2] < 0) ? -1 : 1;
  const wire3Pos = [cp[0], C.deckY + (P.ac.gearH || 1.8), cp[2] - 90 * appSign];
  const distToWire3 = Math.max(1, Math.hypot(P.pos[0] - wire3Pos[0], P.pos[2] - wire3Pos[2]));
  const altAboveDeck = P.pos[1] - wire3Pos[1];
  const curGlideDeg = Math.atan2(altAboveDeck, distToWire3) * R2D;
  const glideErrDeg = curGlideDeg - (C.targetGlideDeg || 3.5); // +면 HIGH(높음), -면 LOW(낮음/램프 충돌 위험)
  const lineUpErrM = P.pos[0] - cp[0]; // 좌우 중심선 오차(m)

  const bx = Math.max(16, Math.floor(VW * 0.19) - 118);
  const by = VH / 2 - 110, bw = 96, bh = 210;
  ctx.save();
  drawChamferBox(ctx, bx, by, bw, bh, 'rgba(6, 18, 16, 0.88)', 'rgba(125, 255, 138, 0.55)', 7, 1.5);
  txt(ctx, 'IFLOLS // LSO', bx + bw / 2, by + 16, '#7dff8a', 'center', 11);
  txt(ctx, `${(distToWire3 / 1000).toFixed(2)}km`, bx + bw / 2, by + 30, '#8de4ff', 'center', 11);

  // 수직 글라이드슬로프 렌즈 트랙 & 좌우 녹색 기준등(Datum Lights)
  const trackX = bx + bw / 2, trackTop = by + 44, trackBot = by + 154, trackMid = (trackTop + trackBot) / 2, trackHalfH = (trackBot - trackTop) / 2;
  ctx.fillStyle = 'rgba(12, 28, 22, 0.95)';
  ctx.fillRect(trackX - 10, trackTop, 20, trackBot - trackTop);
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.4)';
  ctx.strokeRect(trackX - 10, trackTop, 20, trackBot - trackTop);

  // 좌우 녹색 기준선 (Datum Bars — 이 선에 미트볼을 맞추면 정확히 #3 와이어에 걸림!)
  ctx.strokeStyle = '#3f3';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(trackX - 28, trackMid); ctx.lineTo(trackX - 11, trackMid);
  ctx.moveTo(trackX + 11, trackMid); ctx.lineTo(trackX + 28, trackMid);
  ctx.stroke();
  for (let k = -2; k <= 2; k++) {
    if (k === 0) continue;
    const dgX1 = trackX - 24, dgX2 = trackX + 24;
    ctx.fillStyle = '#3f3';
    ctx.fillRect(dgX1 + k * 3, trackMid - 1.5, 2, 3);
    ctx.fillRect(dgX2 + k * 3, trackMid - 1.5, 2, 3);
  }

  // 미트볼(Meatball) 위치: 높으면(glideErrDeg > 0) 위쪽, 낮으면(glideErrDeg < 0) 아래쪽(붉은색 경고)
  const normBall = clamp(glideErrDeg / (C.maxBallDeg || 1.8), -1, 1);
  const ballY = trackMid - normBall * (trackHalfH - 8);
  const isLow = glideErrDeg < -0.45, isHigh = glideErrDeg > 0.45;
  const ballCol = isLow ? '#ff3333' : isHigh ? '#ffaa33' : '#ffea44';

  ctx.fillStyle = ballCol;
  ctx.beginPath(); ctx.arc(trackX, ballY, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(trackX, ballY, 7, 0, Math.PI * 2); ctx.stroke();

  // 하단 좌우 정렬(Line-up) 표시바 및 LSO 콜아웃
  const luX = clamp(trackX + (lineUpErrM / 32) * 32, bx + 12, bx + bw - 12);
  ctx.strokeStyle = Math.abs(lineUpErrM) < 8 ? '#7dff8a' : '#ffaa44';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(luX, trackBot + 6); ctx.lineTo(luX, trackBot + 16); ctx.stroke();

  let lsoCall = 'ON GLIDE (#3)';
  let lsoCol = '#7dff8a';
  if (P.onGround && P.carrierBolter) { lsoCall = 'BOLTER! GO!'; lsoCol = '#ff3333'; }
  else if (P.onGround && P.carrierWire) { lsoCall = `TRAP #${P.carrierWire.num} WIRE`; lsoCol = P.carrierWire.col || '#ffd24a'; }
  else if (!P.gear) { lsoCall = 'DROP GEAR [G]'; lsoCol = '#ff4444'; }
  else if (isLow) { lsoCall = 'LOW! POWER!'; lsoCol = '#ff3333'; }
  else if (isHigh) { lsoCall = 'HIGH (LONG)'; lsoCol = '#ffaa33'; }

  txt(ctx, lsoCall, bx + bw / 2, by + bh - 20, lsoCol, 'center', 10);
  txt(ctx, `GS ${curGlideDeg.toFixed(1)}° / 3.5°`, bx + bw / 2, by + bh - 6, '#9bc', 'center', 10);
  ctx.restore();
}


// =====================================================================
// 지형추적 레이더(TFR) 3D 기체 폭 리본 띠(코너에서 휘어지고 기울어지는 최적 진입 가이드) &
// 비상 무장 투하(J키 길게 누르기) 프로그레스 바 HUD 렌더러
// =====================================================================
function drawTfrRibbon3D(ctx, W, P) {
  const rib = P && P.tfrRibbon;
  if (!rib || rib.length < 2) return;
  ctx.save();

  // 뒤에서 앞으로(원거리 -> 근거리) 그리며 기체 폭만큼의 3D 반투명 초록/하늘색 띠와 양측 엣지 레일을 렌더링
  for (let i = rib.length - 1; i >= 1; i--) {
    const cur = rib[i - 1], nxt = rib[i];
    const quad = [cur.left, cur.right, nxt.right, nxt.left];
    const turnMag = Math.min(1, Math.abs(nxt.bankDeg || 0) / 38);
    const alpha = clamp(0.32 * (1 - i / (rib.length + 2)), 0.06, 0.30);

    // 롤(선회)해야 하는 커브 구간에서는 띠 색상이 에메랄드/시안에서 골드/옐로우로 변하며 시각적으로 회전 구간임을 강조!
    const rCol = Math.round(45 + 210 * turnMag);
    const gCol = Math.round(245 - 25 * turnMag);
    const bCol = Math.round(145 * (1 - turnMag));
    const fillCol = `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha.toFixed(3)})`;
    const strokeCol = `rgba(${rCol}, ${gCol}, ${bCol}, ${(alpha * 2.4).toFixed(3)})`;

    poly(ctx, quad, fillCol, strokeCol);

    // 3마디마다 진행 방향 셰브론(Chevron, >>>) 화살표를 띠 내부에 그려 속도감과 최적 진입 각도를 표시
    if (i % 2 === 1) {
      const sL = proj(cur.left), sR = proj(cur.right), sC = proj(nxt.center);
      if (sL && sR && sC) {
        ctx.strokeStyle = `rgba(220, 255, 235, ${(alpha * 2.5).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sL[0], sL[1]);
        ctx.lineTo(sC[0], sC[1]);
        ctx.lineTo(sR[0], sR[1]);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawJettisonAndTfrHud(ctx, W, P) {
  if (!P || !P.alive) return;

  // 1) TFR 가동 중 HUD 상단/중앙 최적 진입 각도(권장 롤 뱅크 각도) 및 AGL 100m 고정 표시
  if (P.hasTfr && P.tfrOn) {
    const aglNow = Math.max(0, P.pos[1] - terrainH(P.pos[0], P.pos[2]));
    const recBank = P.tfrRecBankDeg || 0;
    const curBank = Math.asin(clamp(P.r[1], -1, 1)) * R2D;
    const bankErr = recBank - curBank;
    const wallWarn = P.tfrWallWarn || 0;
    const needTurn = Math.abs(recBank) >= 6;
    const col = wallWarn !== 0 ? '#ff5a4a' : (needTurn ? '#ffd24a' : '#7dff8a');

    const tfrL1 = `TFR AUTO-PITCH [AGL ${aglNow.toFixed(0)}m / TARGET 100m] · MANUAL ROLL · AoA/TURN BOOST`;
    const turnGuide = wallWarn !== 0
      ? (wallWarn > 0
        ? `⚠ CANYON WALL — ◀ ROLL LEFT NOW! (협곡 벽 근접 · 즉시 좌선회 롤)`
        : `⚠ CANYON WALL — ROLL RIGHT NOW! ▶ (협곡 벽 근접 · 즉시 우선회 롤)`)
      : Math.abs(bankErr) < 6
        ? `★ CORRIDOR ALIGNED (권장 뱅크 ${recBank >= 0 ? '+' : ''}${recBank.toFixed(0)}°)`
        : bankErr > 0
          ? `◀ ROLL LEFT (${Math.abs(bankErr).toFixed(0)}° 좌선회 롤하여 휘어진 진입 띠를 따라가십시오)`
          : `ROLL RIGHT ▶ (${Math.abs(bankErr).toFixed(0)}° 우선회 롤하여 휘어진 진입 띠를 따라가십시오)`;
    const bw = Math.min(VW - 40, Math.max(420, Math.ceil(Math.max(measureTxtW(ctx, tfrL1, 11), measureTxtW(ctx, turnGuide, 11))) + 32));
    const bx = VW / 2 - bw / 2, by = VH - 72, bh = 36;
    drawChamferBox(ctx, bx, by, bw, bh, wallWarn !== 0 ? 'rgba(42, 12, 10, 0.90)' : 'rgba(5, 20, 16, 0.86)', col, 6, wallWarn !== 0 ? 2 : 1.5);
    txtFit(ctx, tfrL1, VW / 2, by + 14, bw - 22, wallWarn !== 0 ? '#ffaa88' : '#7dff8a', 'center', 11, 8.5);
    txtFit(ctx, turnGuide, VW / 2, by + 29, bw - 22, col, 'center', 11, 8.5);
  }

  // 2) J키 길게 누르기(비상 무장 투하 — Emergency Jettison) 홀드 프로그레스 게이지
  if ((P.jettisonHoldT || 0) > 0.04) {
    const reqT = (typeof JETTISON_SPEC !== 'undefined' && JETTISON_SPEC.holdTime) || 0.65;
    const frac = clamp(P.jettisonHoldT / reqT, 0, 1);
    const jetL1 = `⚠ EMERGENCY JETTISON [HOLD J] — ${(frac * 100).toFixed(0)}%`;
    const jetL2 = '공대공 및 가상기 특수 무장을 제외한 모든 외부 탑재물·보조연료탱크를 분리합니다';
    const bw = Math.min(VW - 40, Math.max(380, Math.ceil(Math.max(measureTxtW(ctx, jetL1, 13), measureTxtW(ctx, jetL2, 10))) + 32));
    const bx = VW / 2 - bw / 2, by = VH * 0.30, bh = 44;
    drawChamferBox(ctx, bx, by, bw, bh, 'rgba(36, 12, 10, 0.92)', '#ffaa33', 7, 2);
    txtFit(ctx, jetL1, VW / 2, by + 17, bw - 22, '#ffd24a', 'center', 13, 9.5);
    txtFit(ctx, jetL2, VW / 2, by + 31, bw - 22, '#ffd8c0', 'center', 10, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(bx + 14, by + 35, bw - 28, 5);
    ctx.fillStyle = '#ff5533';
    ctx.fillRect(bx + 14, by + 35, (bw - 28) * frac, 5);
  }
}


// =====================================================================
// 미션 8: 타르판급 육상전함 1번함 '잔자스(XANXUS)' (전장 468m · 전폭 80m · 전고 65m) & 고가 철교 3D 렌더링
// 첨부 레퍼런스 함선 디자인 재현:
// - 예리한 스텔스 클리퍼 함수(+110m ~ +234m) + 중앙 광폭 다면체 장갑 시타델(-110m ~ +110m, 폭 80m) + 후방 헬리데크 선미(-234m ~ -110m)
// - 현측 4분할 사다리꼴 복합장갑 사이드 스커트 패널 & 어두운 슬릿 라인(파괴 시 내부 주황색 보조 무한궤도 노출)
// - 전방 배면 배치(Superfiring) 스텔스 주포탑 + 후방 주포탑 (장포신 3연장 레일건 및 차징 조준 레이저)
// - 중앙 계단식 피라미드 장갑 함교(y: 24~48m) + 첨탑 마스트(전고 65m) + 후방 원뿔형 통합 레이더 타워(디스크 레이돔)
// =====================================================================
function drawXanxusObj(ctx, W, xb) {
  if (!xb) return;
  const dCam = V.dist(CAM.pos, xb.pos), fog = Math.min(0.68, dCam / 100000);
  const toW = (rel) => xanxusToWorld(xb, rel);

  const darkHull   = xb.alive ? [54, 60, 70]  : [28, 30, 32];
  const midHull    = xb.alive ? [76, 84, 96]  : [36, 38, 40];
  const lightHull  = xb.alive ? [96, 105, 118]: [44, 46, 50];
  const deckCol    = xb.alive ? [66, 73, 84]  : [32, 34, 36];
  const skirtCol   = xb.alive ? [84, 92, 106] : [38, 40, 44];
  const seamCol    = xb.alive ? [32, 36, 44]  : [20, 20, 22];
  const turretCol  = xb.alive ? [62, 70, 82]  : [30, 32, 35];

  // -----------------------------------------------------------------
  // 1) 하부 주 선체 및 다면체 스텔스 현측 (전장 468m: z = -234 ~ +234, 전폭 80m: x = -40 ~ +40, 갑판 높이 24m)
  // -----------------------------------------------------------------
  // (a) 중앙 메인 장갑 차체 (z: -115 ~ +105, 반폭 34m, 높이 24m)
  drawBlock(ctx, xb.pos, 34, 24, 112, 0, midHull, fog);

  // (b) 전방 예리한 테이퍼 함수 (z: +105 ~ +234, 끝단 폭이 좁아지는 스텔스 함수 폴리곤)
  const bowTop = [
    [-32, 24, 105], [32, 24, 105], [17, 24, 185], [2.5, 25, 234], [-2.5, 25, 234], [-17, 24, 185]
  ].map(toW);
  const bowPort = [
    [-32, 24, 105], [-17, 24, 185], [-2.5, 25, 234], [-1.5, 2, 224], [-14, 2, 180], [-30, 2, 105]
  ].map(toW);
  const bowStbd = [
    [32, 24, 105], [30, 2, 105], [14, 2, 180], [1.5, 2, 224], [2.5, 25, 234], [17, 24, 185]
  ].map(toW);
  poly(ctx, bowPort, rgb(midHull, 0.72, fog), 'rgba(20,25,32,0.5)');
  poly(ctx, bowStbd, rgb(lightHull, 0.88, fog), 'rgba(20,25,32,0.5)');
  poly(ctx, bowTop,  rgb(deckCol, 0.95, fog), 'rgba(30,38,48,0.5)');
  // 함수 측면 어두운 센서/앵커 슬릿 디테일
  poly(ctx, [[-21, 16, 155], [-12, 16, 195], [-12, 12, 193], [-21, 12, 153]].map(toW), rgb(seamCol, 0.8, fog));
  poly(ctx, [[21, 16, 155], [21, 12, 153], [12, 12, 193], [12, 16, 195]].map(toW), rgb(seamCol, 0.8, fog));

  // (c) 후방 선미 쿼터데크 & 헬리데크 선체 (z: -234 ~ -112, 높이 22m, 후방 테이퍼 반폭 28m -> 22m)
  const aftTop = [
    [-30, 22, -112], [30, 22, -112], [23, 22, -234], [-23, 22, -234]
  ].map(toW);
  const aftPort = [
    [-30, 22, -112], [-23, 22, -234], [-20, 2, -226], [-28, 2, -112]
  ].map(toW);
  const aftStbd = [
    [30, 22, -112], [28, 2, -112], [20, 2, -226], [23, 22, -234]
  ].map(toW);
  const aftStern = [
    [-23, 22, -234], [23, 22, -234], [20, 2, -226], [-20, 2, -226]
  ].map(toW);
  poly(ctx, aftPort,  rgb(midHull, 0.68, fog), 'rgba(20,25,32,0.5)');
  poly(ctx, aftStbd,  rgb(lightHull, 0.84, fog), 'rgba(20,25,32,0.5)');
  poly(ctx, aftStern, rgb(darkHull, 0.60, fog), 'rgba(20,25,32,0.5)');
  poly(ctx, aftTop,   rgb(deckCol, 0.92, fog), 'rgba(35,42,52,0.5)');

  // 후방 헬리데크 착륙장 마킹ライン (z: -165 ~ -225)
  poly(ctx, [[-17, 22.3, -168], [17, 22.3, -168], [15, 22.3, -224], [-15, 22.3, -224]].map(toW), 'rgba(210, 220, 230, 0.22)', 'rgba(220, 230, 240, 0.55)');

  // -----------------------------------------------------------------
  // 2) 중앙 상부 구조물 (전고 65m): 계단식 장갑 시타델 + 피라미드 첨탑 마스트(65m) + 원뿔형 후방 레이더 타워(54m)
  // -----------------------------------------------------------------
  // 1단 베이스 시타델 케이싱 (y: 24 ~ 34m, z: -90 ~ +88, 반폭 24m)
  drawBlock(ctx, [xb.pos[0], xb.pos[1] + 24, xb.pos[2] - 2], 24, 10, 88, 0, midHull, fog);
  // 2단 경사 장갑 함교 블록 (y: 34 ~ 45m, z: -42 ~ +48, 반폭 17m)
  drawBlock(ctx, [xb.pos[0], xb.pos[1] + 34, xb.pos[2] + 6], 17, 11, 44, 0, lightHull, fog);
  // 3단 상부 전투지휘소 브릿지 (y: 45 ~ 51m, z: -22 ~ +32, 반폭 11m)
  drawBlock(ctx, [xb.pos[0], xb.pos[1] + 45, xb.pos[2] + 6], 11, 6, 26, 0, midHull, fog);
  // 전방·후방 브릿지 장갑창 슬릿
  poly(ctx, [[-8, 49, 32.3], [8, 49, 32.3], [8, 47, 32.3], [-8, 47, 32.3]].map(toW), 'rgba(180, 235, 255, 0.75)');

  // 중앙 메인 피라미드 마스트 & 통합 센서 첨탑 (y: 51m ~ 65m, 총 높이 65m 달성!)
  const spireBaseY = 51, spireMidY = 58, spireTopY = 65, spireZ = 6;
  const pyrFaces = [
    [[0, spireMidY, spireZ], [-6, spireBaseY, spireZ + 6], [6, spireBaseY, spireZ + 6]],
    [[0, spireMidY, spireZ], [6, spireBaseY, spireZ + 6],  [6, spireBaseY, spireZ - 6]],
    [[0, spireMidY, spireZ], [6, spireBaseY, spireZ - 6],  [-6, spireBaseY, spireZ - 6]],
    [[0, spireMidY, spireZ], [-6, spireBaseY, spireZ - 6], [-6, spireBaseY, spireZ + 6]],
  ];
  for (const pf of pyrFaces) poly(ctx, pf.map(toW), rgb(lightHull, 0.92, fog), 'rgba(25,30,38,0.5)');
  // 첨탑 안테나 마스트 (58m ~ 65m)
  drawBlock(ctx, toW([0, 58, spireZ]), 1.1, 7, 1.1, 0, [130, 140, 155], fog);

  // 후방 독립 원뿔형 레이더 마스트 타워 + 상단 디스크 레이돔 (사진 중앙 후방의 상징적인 둥근 레이돔 타워, z: -56, y: 34 ~ 55m)
  drawBlock(ctx, toW([0, 34, -56]), 4.2, 11, 4.2, 0, darkHull, fog);
  drawBlock(ctx, toW([0, 45, -56]), 2.6, 7, 2.6, 0, midHull, fog);
  drawBlock(ctx, toW([0, 52, -56]), 6.8, 2.6, 6.8, 0, lightHull, fog);

  // -----------------------------------------------------------------
  // 3) 주포탑 (사진과 동일한 전방 배면 배치 A·B 포탑 + 후방 X 포탑, 장포신 3연장 스텔스 레일건)
  // -----------------------------------------------------------------
  const drawStealthTurret = (turretCenterRel, dirSign, isCharging, aimDir) => {
    const tc = toW(turretCenterRel);
    // 각진 스텔스 포탑 하우징
    drawBlock(ctx, [tc[0], tc[1] - 3, tc[2]], 10.5, 6.5, 14, 0, turretCol, fog);
    drawBlock(ctx, [tc[0], tc[1] + 3.5, tc[2] - dirSign * 2], 7.5, 2.5, 9, 0, lightHull, fog);
    // 3연장 장포신 레일건 배럴
    for (const bx of [-3.2, 0, 3.2]) {
      const b0 = toW([turretCenterRel[0] + bx - 0.55, turretCenterRel[1] + 1.2, turretCenterRel[2] + dirSign * 12]);
      const b1 = toW([turretCenterRel[0] + bx + 0.55, turretCenterRel[1] + 1.2, turretCenterRel[2] + dirSign * 12]);
      const b2 = toW([turretCenterRel[0] + bx + 0.45, turretCenterRel[1] + 2.2, turretCenterRel[2] + dirSign * 38]);
      const b3 = toW([turretCenterRel[0] + bx - 0.45, turretCenterRel[1] + 2.2, turretCenterRel[2] + dirSign * 38]);
      poly(ctx, [b0, b1, b2, b3], rgb([42, 48, 56], 0.95, fog), 'rgba(15,18,22,0.7)');
    }
    if (isCharging && aimDir) {
      const p0 = [tc[0], tc[1] + 4, tc[2]];
      const p1 = V.madd(p0, aimDir, MISSION8.mainRailgun.range);
      const cp = clipBeam2D(p0, p1);
      if (cp) {
        const s0 = cp[0], s1 = cp[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 45, 70, 0.88)'; ctx.lineWidth = 3.5; ctx.setLineDash([14, 8]);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  };

  // 전방 A 포탑(보조 데코 포탑, z: +172)은 1번 주포탑과 연동되어 함께 위용을 뽐냄
  const rg1 = xb.parts.find((p) => p.key === 'X_RG1');
  if (!rg1 || rg1.alive) {
    drawStealthTurret([0, 26, 174], 1, false, null);
  }

  // -----------------------------------------------------------------
  // 4) 파괴 가능 부위별 렌더링 (4분할 장갑 사이드 스커트 · 보조 무한궤도 8개 · 주포탑 · 후방 스러스터 화염)
  // -----------------------------------------------------------------
  for (const p of xb.parts) {
    if (p.partType === 'sideSkirt' && p.alive) {
      // 사진 속 중앙 현측을 감싸는 사다리꼴 분할 장갑 스커트 블록 (전폭 80m = 좌우 ±40m 형성!)
      const sx = p.relPos[0] < 0 ? -37.5 : 37.5;
      const sz = p.relPos[2];
      // 검은색 장갑 분할 이음새(Seam) 배경 블록 먼저 렌더링 후 사다리꼴 장갑판 오버레이
      drawBlock(ctx, toW([sx, 1.5, sz]), 3.0, 21.5, 51, 0, seamCol, fog);
      drawBlock(ctx, toW([sx + (sx < 0 ? -0.6 : 0.6), 3.0, sz - 24]), 2.6, 18.5, 22, 0, skirtCol, fog);
      drawBlock(ctx, toW([sx + (sx < 0 ? -0.6 : 0.6), 3.0, sz + 24]), 2.6, 18.5, 22, 0, skirtCol, fog);
    } else if (p.partType === 'auxTrack' && p.alive) {
      // 스커트 파괴 시 드러나는 내부 고하중 보조 무한궤도 모듈
      drawBlock(ctx, [p.pos[0], xb.pos[1] + 1.5, p.pos[2]], 4.2, 9.5, 22, 0, [215, 125, 40], fog);
      drawBlock(ctx, [p.pos[0], xb.pos[1] + 3.0, p.pos[2]], 4.6, 5.0, 18, 0, [50, 52, 55], fog);
    } else if (p.partType === 'thruster' && xb.phase === 3 && p.alive) {
      drawBlock(ctx, [p.pos[0], p.pos[1] - 4, p.pos[2]], 5.5, 9, 22, 0, [225, 90, 40], fog);
      const s = proj([p.pos[0], p.pos[1], p.pos[2] - 20]);
      if (s) {
        const g = ctx.createRadialGradient(s[0], s[1], 3, s[0], s[1], 42);
        g.addColorStop(0, 'rgba(255, 250, 200, 1)');
        g.addColorStop(0.45, 'rgba(255, 110, 30, 0.92)');
        g.addColorStop(1, 'rgba(255, 30, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s[0], s[1], 42, 0, 7); ctx.fill();
      }
    } else if (p.wpnKind === 'railgun' && p.alive) {
      const dirSign = p.relPos[2] >= 0 ? 1 : -1;
      drawStealthTurret(p.relPos, dirSign, p.rgState === 'CHARGE', p.rgAimDir);
    } else if (p.partType === 'primaryPower' && xb.phase >= 2 && p.alive) {
      // Phase 2에서 상부 시타델 양측에 노출되는 1차 동력원 & 유압 완충기 코일 블록
      drawBlock(ctx, [p.pos[0], p.pos[1] - 4, p.pos[2]], 5.5, 9.5, 18, 0, [235, 165, 45], fog);
      const s = proj([p.pos[0], p.pos[1] + 3, p.pos[2]]);
      if (s) {
        const g = ctx.createRadialGradient(s[0], s[1], 2, s[0], s[1], 28);
        g.addColorStop(0, 'rgba(255, 245, 180, 0.95)');
        g.addColorStop(0.5, 'rgba(255, 160, 30, 0.75)');
        g.addColorStop(1, 'rgba(255, 80, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s[0], s[1], 28, 0, 7); ctx.fill();
      }
    } else if ((p.wpnKind === 'ciws' || p.wpnKind === 'aag') && p.alive) {
      // 현측 스폰손(Sponson) 방공포좌
      drawBlock(ctx, [p.pos[0], p.pos[1] - 3, p.pos[2]], 4.5, 4.5, 6.5, 0, lightHull, fog);
    }
  }
}

// =====================================================================
// 미션 9: 초대형 고정 레일건 포대 '샹들리에(CHANDELIER)' 3D 렌더링
// - 양현 주 냉각 장치 10기 (6기는 상부 보호 커버 블록 탑재) + 저연사 대공포
// - 중앙 하부 탄두 운반 통로 (폭 104m · 높이 60m, 남->북 완전 관통 개방형, 내부 예비 냉각 장치)
// - 상부 초대형 레일건 주포신 배럴 터널 (폭 116m · 높이 78m, X-40/A-10C 진입 가능, 예비 냉각장치 파괴 시 전면 방열 게이트 개방 & 내부 중심 코어 노출)
// =====================================================================
// 두 3D 공간 좌표(p0 -> p1)를 잇는 입체 철골 빔(Strut/Girder) 렌더링 헬퍼
function drawStrut3D(ctx, p0, p1, halfThick, col, fog) {
  const cTop = rgb(col, 0.92, fog), cSide = rgb(col, 0.65, fog);
  const w = halfThick || 6;
  poly(ctx, [
    [p0[0] - w, p0[1], p0[2] - w], [p0[0] + w, p0[1], p0[2] - w],
    [p1[0] + w, p1[1], p1[2] - w], [p1[0] - w, p1[1], p1[2] - w]
  ], cTop, 'rgba(18,22,28,0.45)');
  poly(ctx, [
    [p0[0] - w, p0[1], p0[2] - w], [p0[0] - w, p0[1], p0[2] + w],
    [p1[0] - w, p1[1], p1[2] + w], [p1[0] - w, p1[1], p1[2] - w]
  ], cSide, 'rgba(18,22,28,0.45)');
  poly(ctx, [
    [p0[0] + w, p0[1], p0[2] - w], [p0[0] + w, p0[1], p0[2] + w],
    [p1[0] + w, p1[1], p1[2] + w], [p1[0] + w, p1[1], p1[2] - w]
  ], cSide, 'rgba(18,22,28,0.45)');
}

function drawChandelierObj(ctx, W, ch) {
  if (!ch || !ch.alive) return;
  const dCam = V.dist(CAM.pos, ch.pos), fog = Math.min(0.68, dCam / 100000);
  const cx = ch.pos[0], cy = ch.pos[1], cz = ch.pos[2];
  const deckCol   = [62, 71, 82];
  const baseCol   = [82, 92, 106];
  const outerCol  = [70, 80, 94];
  const wallCol   = [54, 63, 74];
  const barrelCol = [98, 110, 126];
  const mastCol   = [112, 124, 140];
  const strutCol  = [88, 100, 115];
  const coverCol  = [135, 148, 164];

  // -----------------------------------------------------------------
  // 0) 거대 오각형/삼각 선수부 빙하 바지선 하부 데크 좌대 (Iceberg Barge Foundation: 영상 06:28, 09:51 고증)
  // -----------------------------------------------------------------
  drawBlock(ctx, [cx, cy, cz], 385, 14, 980, 0, deckCol, fog);
  // 전방 삼각형 테이퍼 선수부 (z: cz - 980 -> cz - 1480 쐐기형 플랫폼)
  poly(ctx, [
    [cx - 385, cy + 14, cz - 980], [cx + 385, cy + 14, cz - 980],
    [cx + 120, cy + 14, cz - 1480], [cx - 120, cy + 14, cz - 1480]
  ], rgb(deckCol, 0.95, fog), 'rgba(25,30,36,0.5)');
  poly(ctx, [
    [cx - 385, cy + 14, cz - 980], [cx - 120, cy + 14, cz - 1480],
    [cx - 120, cy,      cz - 1480], [cx - 385, cy,      cz - 980]
  ], rgb(deckCol, 0.65, fog));
  poly(ctx, [
    [cx + 385, cy + 14, cz - 980], [cx + 385, cy,      cz - 980],
    [cx + 120, cy,      cz - 1480], [cx + 120, cy + 14, cz - 1480]
  ], rgb(deckCol, 0.78, fog));

  // 좌·우 스트리곤 편대 활주로 데크 아스팔트 및 흰색 점선 마킹 (x = ±185m, 폭 100m, 영상 04:18~04:43, 06:28 고증)
  for (const sgn of [-1, 1]) {
    const rx = cx + sgn * 185;
    poly(ctx, [
      [rx - 44, cy + 14.4, cz - 880], [rx + 44, cy + 14.4, cz - 880],
      [rx + 44, cy + 14.4, cz + 860], [rx - 44, cy + 14.4, cz + 860]
    ], 'rgba(36, 43, 52, 0.92)', 'rgba(190, 205, 220, 0.42)');
    for (let zOff = -800; zOff <= 760; zOff += 160) {
      poly(ctx, [
        [rx - 1.5, cy + 14.7, cz + zOff - 36], [rx + 1.5, cy + 14.7, cz + zOff - 36],
        [rx + 1.5, cy + 14.7, cz + zOff + 36], [rx - 1.5, cy + 14.7, cz + zOff + 36]
      ], 'rgba(225, 235, 245, 0.65)');
    }
  }

  // -----------------------------------------------------------------
  // 1) 좌·우 최외곽 방파 성벽(Outer Embankment Walls: x = ±235 ~ ±365, y = 14 ~ 64m) & 외곽 빙하 고정 아웃리거 6쌍 (영상 04:23, 06:28 고증)
  // -----------------------------------------------------------------
  drawBlock(ctx, [cx - 300, cy + 14, cz], 65, 50, 880, 0, outerCol, fog);
  drawBlock(ctx, [cx + 300, cy + 14, cz], 65, 50, 880, 0, outerCol, fog);
  // 외곽 성벽 전방 경사 램프 (z: cz - 880 -> cz - 1020)
  for (const sgn of [-1, 1]) {
    const wx = cx + sgn * 300;
    poly(ctx, [
      [wx - 65, cy + 64, cz - 880], [wx + 65, cy + 64, cz - 880],
      [wx + 55, cy + 14, cz - 1020], [wx - 55, cy + 14, cz - 1020]
    ], rgb(outerCol, 0.85, fog), 'rgba(25,30,38,0.5)');
  }

  const ribZList = (typeof CHAND_RIB_Z !== 'undefined') ? CHAND_RIB_Z : [-760, -480, -200, 80, 360, 640];
  for (const rz of ribZList) {
    // 외벽 바깥쪽 버트레스(x: ±365 ~ ±420) & 얼음 바다 위로 길게 뻗어 나간 빙하 아웃리거(x: ±420 ~ ±560)
    drawBlock(ctx, [cx - 392.5, cy + 14, cz + rz], 27.5, 38, 44, 0, outerCol, fog);
    drawBlock(ctx, [cx + 392.5, cy + 14, cz + rz], 27.5, 38, 44, 0, outerCol, fog);
    drawBlock(ctx, [cx - 490,   cy,      cz + rz], 70,   20, 26, 0, [56, 66, 76], fog);
    drawBlock(ctx, [cx + 490,   cy,      cz + rz], 70,   20, 26, 0, [56, 66, 76], fog);
  }

  // -----------------------------------------------------------------
  // 2) 중앙 하부 탄두 운반 통로(x: -54 ~ +54, y: 14 ~ 78m) & 내측 냉각 둑(Inner Cooling Embankment: x = ±54 ~ ±135) & 천장 크로스빔 8개 (영상 14:35~14:49, 16:30~17:02 고증)
  // -----------------------------------------------------------------
  // 통로 좌우 수직 내벽 코어 림 (x: -74..-54 / +54..+74, y: 14..78m)
  drawBlock(ctx, [cx - 64, cy + 14, cz - 10], 10, 64, 950, 0, baseCol, fog);
  drawBlock(ctx, [cx + 64, cy + 14, cz - 10], 10, 64, 950, 0, baseCol, fog);
  // 냉각장치 10기가 안착하는 좌·우 단차 선반 기단 (x: ±74 ~ ±135, y: 14..26m)
  drawBlock(ctx, [cx - 104.5, cy + 14, cz - 10], 30.5, 12, 910, 0, [48, 56, 66], fog);
  drawBlock(ctx, [cx + 104.5, cy + 14, cz - 10], 30.5, 12, 910, 0, [48, 56, 66], fog);

  // 냉각 장치 사이사이의 구획 격벽 블록 & 4쌍의 수직 열교환·배기 타워 (영상 05:04 좌측 수직 타워 및 05:13 단차 블록 고증)
  for (const tz of [-680, -420, -160, 100, 360]) {
    drawBlock(ctx, [cx - 104.5, cy + 26, cz + tz], 30.5, 36, 24, 0, baseCol, fog);
    drawBlock(ctx, [cx + 104.5, cy + 26, cz + tz], 30.5, 36, 24, 0, baseCol, fog);
  }
  for (const tz of [-680, -420, -160, 100]) {
    drawBlock(ctx, [cx - 119, cy + 62, cz + tz], 13, 74, 18, 0, mastCol, fog);
    drawBlock(ctx, [cx + 119, cy + 62, cz + tz], 13, 74, 18, 0, mastCol, fog);
  }

  // 하부 탄두 운반 통로 천장을 가로지르는 8개의 수평 강철 크로스빔 (영상 14:46~14:49, 16:34~17:02에서 통로 천장에 일정 간격으로 걸쳐진 강철 거더!)
  const cbZList = (typeof CHAND_CROSSBEAM_Z !== 'undefined') ? CHAND_CROSSBEAM_Z : [-840, -600, -360, -120, 120, 360, 600, 840];
  for (const bz of cbZList) {
    drawBlock(ctx, [cx, cy + 78, cz + bz], 74, 8, 16, 0, wallCol, fog);
  }

  // 하부 통로 바닥 스타우로스 탄두 운반 컨베이어 레일 & 진입 유도 라이트 (영상 14:37, 16:34 고증)
  const trCol = ch.phase === 2 ? 'rgba(255, 110, 40, 0.92)' : 'rgba(90, 200, 255, 0.42)';
  poly(ctx, [
    [cx - 18, cy + 14.5, cz - 960], [cx + 18, cy + 14.5, cz - 960],
    [cx + 18, cy + 14.5, cz + 940], [cx - 18, cy + 14.5, cz + 940]
  ], 'rgba(30, 36, 42, 0.95)', 'rgba(120, 140, 160, 0.5)');
  for (let zOff = -880; zOff <= 880; zOff += 160) {
    poly(ctx, [
      [cx - 46, cy + 14.8, cz + zOff - 32], [cx - 40, cy + 14.8, cz + zOff - 32],
      [cx - 40, cy + 14.8, cz + zOff + 32], [cx - 46, cy + 14.8, cz + zOff + 32]
    ], trCol);
    poly(ctx, [
      [cx + 40, cy + 14.8, cz + zOff - 32], [cx + 46, cy + 14.8, cz + zOff - 32],
      [cx + 46, cy + 14.8, cz + zOff + 32], [cx + 40, cy + 14.8, cz + zOff + 32]
    ], trCol);
  }

  // -----------------------------------------------------------------
  // 3) 주포신 하부 대형 받침 교각(Main Barrel Pedestal Collar: 영상 05:04~05:08) & 후방 카운터웨이트 포미 요새 블록
  //    하부 통로(x: -54 ~ +54, y: 14 ~ 78m)는 뒤쪽 끝까지 100% 개방!
  // -----------------------------------------------------------------
  drawBlock(ctx, [cx, cy + 84, cz + 460], 108, 44, 400, 0, wallCol, fog);
  // 받침 교각 전면 경사 장갑(영상 05:04 중앙의 사다리꼴 경사 받침대)
  poly(ctx, [
    [cx - 96, cy + 128, cz + 60], [cx + 96, cy + 128, cz + 60],
    [cx + 115, cy + 78, cz - 90], [cx - 115, cy + 78, cz - 90]
  ], rgb(wallCol, 0.88, fog), 'rgba(25,30,38,0.6)');

  drawBlock(ctx, [cx - 154.5, cy + 26,  cz + 650], 80.5, 129, 270, 0, wallCol, fog);
  drawBlock(ctx, [cx + 154.5, cy + 26,  cz + 650], 80.5, 129, 270, 0, wallCol, fog);
  drawBlock(ctx, [cx,         cy + 218, cz + 680], 165,  38,  240, 0, baseCol, fog);
  drawBlock(ctx, [cx,         cy + 128, cz + 770], 58,   78,  30,  0, wallCol, fog);

  // -----------------------------------------------------------------
  // 4) 상부 공중 현수 육각 레일건 주포신 배럴 (Suspended Hexagonal Main Barrel: 영상 05:10, 17:33~17:52 고증)
  //    하부 통로 위에 공중 부양 현수된 y = 116 ~ 218m 고도의 거대 육각형 포신! 전방 해상(cz - 1420)까지 길게 돌출!
  // -----------------------------------------------------------------
  drawBlock(ctx, [cx,      cy + 116, cz - 310], 86, 12, 1110, 0, wallCol,   fog); // 포신 하부 장갑판
  drawBlock(ctx, [cx - 73, cy + 128, cz - 310], 15, 78, 1110, 0, barrelCol, fog); // 포신 좌측 격벽
  drawBlock(ctx, [cx + 73, cy + 128, cz - 310], 15, 78, 1110, 0, barrelCol, fog); // 포신 우측 격벽
  drawBlock(ctx, [cx,      cy + 206, cz - 310], 86, 12, 1110, 0, baseCol,   fog); // 포신 상부 천장판

  // 포신 내부 격자 프레임 디테일 (Phase 3 포신 내부 진입 시 보이는 천장·벽면 리브, 영상 17:36~17:50)
  if (dCam < 6500) {
    for (let zOff = -1300; zOff <= 600; zOff += 190) {
      poly(ctx, [
        [cx - 57, cy + 204, cz + zOff - 6], [cx + 57, cy + 204, cz + zOff - 6],
        [cx + 57, cy + 204, cz + zOff + 6], [cx - 57, cy + 204, cz + zOff + 6]
      ], 'rgba(40, 48, 58, 0.85)');
    }
  }

  // 포신 전면 육각형 머즐 베젤(Hexagonal Muzzle Collar) 및 방열 셔터 게이트 (z = cz - 1405, 영상 05:10, 17:33)
  const mz = cz - 1420;
  poly(ctx, [
    [cx - 88, cy + 206, mz], [cx - 100, cy + 167, mz], [cx - 88, cy + 128, mz],
    [cx - 58, cy + 128, mz], [cx - 65,  cy + 167, mz], [cx - 58, cy + 206, mz]
  ], rgb(barrelCol, 0.88, fog), 'rgba(20,25,30,0.75)');
  poly(ctx, [
    [cx + 88, cy + 206, mz], [cx + 100, cy + 167, mz], [cx + 88, cy + 128, mz],
    [cx + 58, cy + 128, mz], [cx + 65,  cy + 167, mz], [cx + 58, cy + 206, mz]
  ], rgb(barrelCol, 0.88, fog), 'rgba(20,25,30,0.75)');

  const openShift = (ch.barrelOpenFrac || 0) * 56;
  if (openShift < 54) {
    const gateW = (58 - openShift) * 0.5;
    drawBlock(ctx, [cx - 29 - openShift * 0.5, cy + 128, cz - 1405], gateW, 78, 14, 0, [145, 65, 55], fog);
    drawBlock(ctx, [cx + 29 + openShift * 0.5, cy + 128, cz - 1405], gateW, 78, 14, 0, [145, 65, 55], fog);
  }

  // 스타우로스 순항미사일 포구 발사 직후 거대한 화염·연기 섬광 (영상 05:14 고증)
  if ((ch.muzzleFlashT || 0) > 0) {
    const sMuz = proj([cx, cy + 167, mz - 15]);
    if (sMuz) {
      const rF = 85 * (ch.muzzleFlashT / 2.4);
      const g = ctx.createRadialGradient(sMuz[0], sMuz[1], 6, sMuz[0], sMuz[1], Math.max(20, rF));
      g.addColorStop(0, 'rgba(255, 255, 235, 0.98)');
      g.addColorStop(0.4, 'rgba(255, 165, 60, 0.85)');
      g.addColorStop(1, 'rgba(255, 60, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sMuz[0], sMuz[1], Math.max(20, rF), 0, 7); ctx.fill();
    }
  }

  // -----------------------------------------------------------------
  // 5) 샹들리에 상징 구조물 (영상 04:08, 05:09~05:12, 06:28 완벽 재현):
  //    7열 초고층 트윈 수직 마스트(Twin Vertical Suspension Towers: y = 218 ~ 410m) +
  //    3단 수평 사다리 크로스바 + 활주로 안쪽 데크로 뻗어 내려가는 7쌍의 거대 사선 A-프레임 지지 철골 +
  //    주포신과 하부 통로 사이(y: 78 ~ 120m)를 연결하는 현수 트러스 기둥!
  // -----------------------------------------------------------------
  const gantryZList = (typeof CHAND_GANTRY_Z !== 'undefined') ? CHAND_GANTRY_Z : [-920, -680, -440, -200, 40, 280, 520];
  for (const gz of gantryZList) {
    const zPos = cz + gz;
    // (a) 상부 좌·우 수직 트윈 마스트 기둥 (y: 218 ~ 410m)
    drawBlock(ctx, [cx - 73, cy + 218, zPos], 11, 192, 14, 0, mastCol, fog);
    drawBlock(ctx, [cx + 73, cy + 218, zPos], 11, 192, 14, 0, mastCol, fog);
    // (b) 트윈 마스트 사이의 수평 사다리 크로스바 3단 (y: 255, 305, 355m)
    for (const cyBar of [255, 305, 355]) {
      drawBlock(ctx, [cx, cy + cyBar - 4, zPos], 62, 8, 8, 0, strutCol, fog);
    }
    // (c) 좌·우 외곽 사선 A-프레임 지지 다리 (상부 마스트 x=±78, y=250 -> 활주로 안쪽 기단 x=±225, y=14)
    drawStrut3D(ctx, [cx - 78, cy + 250, zPos], [cx - 225, cy + 14, zPos], 9, strutCol, fog);
    drawStrut3D(ctx, [cx + 78, cy + 250, zPos], [cx + 225, cy + 14, zPos], 9, strutCol, fog);
    // (d) 주포신 하부(y=120m)와 하부 통로 상단(y=78m)을 잇는 수직·사선 현수 트러스 (영상 05:11 정면샷에서 포신 아래에 매달린 사다리형 트러스!)
    drawBlock(ctx, [cx - 68, cy + 78, zPos], 8, 42, 10, 0, wallCol, fog);
    drawBlock(ctx, [cx + 68, cy + 78, zPos], 8, 42, 10, 0, wallCol, fog);
    drawStrut3D(ctx, [cx - 74, cy + 124, zPos], [cx - 128, cy + 62, zPos], 6, wallCol, fog);
    drawStrut3D(ctx, [cx + 74, cy + 124, zPos], [cx + 128, cy + 62, zPos], 6, wallCol, fog);
  }

  // -----------------------------------------------------------------
  // 6) 각 파괴 가능 부위(냉각 장치 10기 · SHIELDING 방어벽 6기 · BACK-UP C.UNIT · CORE · AA/FLAK GUN) 및 [ENTRY] HUD 안내 마커 렌더링
  // -----------------------------------------------------------------
  for (const p of ch.parts) {
    if (!p.alive) continue;
    if (p.partType === 'coolingUnit') {
      // 원통형 열교환 냉각 유닛 본체 + 상단 푸른 냉각 코어 글로우 (영상 08:50, 11:58)
      drawBlock(ctx, [p.pos[0], p.pos[1] - 12, p.pos[2]], 16, 24, 30, 0, [45, 190, 240], fog);
      drawBlock(ctx, [p.pos[0], p.pos[1] + 12, p.pos[2]], 12, 4,  24, 0, [160, 240, 255], fog);
    } else if (p.partType === 'coolingCover') {
      // 영상 08:48, 09:07, 12:36의 개폐식 장갑 방어벽 [SHIELDING]
      drawBlock(ctx, [p.pos[0], p.pos[1] - 5, p.pos[2]], 28, 11, 42, 0, coverCol, fog);
    } else if (p.partType === 'backupCooling') {
      drawBlock(ctx, [p.pos[0], p.pos[1] - 14, p.pos[2]], 18, 28, 32, 0, [255, 145, 40], fog);
    } else if (p.partType === 'barrelCore') {
      drawBlock(ctx, [p.pos[0], p.pos[1] - 18, p.pos[2]], 24, 36, 36, 0, [255, 45, 85], fog);
      const s = proj(p.pos);
      if (s) {
        const g = ctx.createRadialGradient(s[0], s[1], 4, s[0], s[1], 44);
        g.addColorStop(0, 'rgba(255, 255, 220, 1)');
        g.addColorStop(0.5, 'rgba(255, 40, 80, 0.88)');
        g.addColorStop(1, 'rgba(255, 0, 0, 0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s[0], s[1], 44, 0, 7); ctx.fill();
      }
    } else if (p.partType === 'chandAag') {
      drawBlock(ctx, [p.pos[0], p.pos[1] - 3, p.pos[2]], 5, 6, 6, 0, [105, 115, 125], fog);
    }
  }

  // 원작 에이스 컴뱃 6 고증: Phase 2 하부 탄두 운반 통로 입구 및 Phase 3 상부 주포신 포구 입구에 녹색 [ENTRY] 가이드 박스 표시! (영상 16:08~16:32, 17:20~17:34)
  if (W.player && W.player.alive && !W.cutscene) {
    if (ch.phase === 2) {
      const entryPos = [cx, cy + 44, MISSION9.trench.zStart];
      const sE = proj(entryPos);
      if (sE) {
        const dE = (V.dist(entryPos, W.player.pos) / 1000).toFixed(1);
        ctx.save();
        ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2.2;
        ctx.strokeRect(sE[0] - 16, sE[1] - 16, 32, 32);
        txt(ctx, `ENTRY [LOWER TRENCH] ${dE}km`, sE[0], sE[1] - 22, '#7dff8a', 'center', 12);
        ctx.restore();
      }
    } else if (ch.phase === 3) {
      const entryPos = [cx, cy + 167, MISSION9.barrel.zMouth];
      const sE = proj(entryPos);
      if (sE) {
        const dE = (V.dist(entryPos, W.player.pos) / 1000).toFixed(1);
        ctx.save();
        ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2.4;
        ctx.strokeRect(sE[0] - 18, sE[1] - 18, 36, 36);
        txt(ctx, `ENTRY [MAIN BARREL MUZZLE] ${dE}km`, sE[0], sE[1] - 24, '#7dff8a', 'center', 12);
        ctx.restore();
      }
    }
  }
}

function drawTrainingHud(ctx, W) {
  if (!W || !W.isTraining || !W.trainingCourse) return;
  const course = W.trainingCourse;
  const stepIdx = clamp(W.trainingStep || 0, 0, course.steps.length - 1);
  const stepObj = course.steps[stepIdx];
  const isBfm = !!course.isBfmCourse && !!W.bfmDrill;
  const boxW = Math.min(isBfm ? 740 : 680, VW - 40);
  const metrics = isBfm ? (W.bfmDrill.metrics || []) : [];
  const boxH = isBfm ? (108 + metrics.length * 24 + 26) : 88;
  const bx = (VW - boxW) / 2, by = 12;

  drawChamferBox(ctx, bx, by, boxW, boxH, 'rgba(6, 20, 18, 0.90)', isBfm ? '#6ef5c8' : '#7dff8a', 8, 2);
  const hdrHint = isBfm
    ? `🎯 ${course.title}  [F7: 단계 리셋 · Backspace: 격납고]`
    : `🎯 ${course.title}  [무적 · 탄약 자동보충 · Backspace: 격납고 복귀]`;
  txtFit(ctx, hdrHint, bx + 16, by + 21, boxW - 32, '#ffd24a', 'left', 12.5, 9);
  txtFit(ctx, stepObj.title, bx + 16, by + 43, boxW - 140, '#7dff8a', 'left', 15, 10.5);

  if (isBfm) {
    const D = W.bfmDrill;
    // 우측 상단 단계 상태 배지
    const badgeCol = D.cleared ? '#7dff8a' : (D.overshot ? '#ff6a5a' : '#6ef5c8');
    txtFit(ctx, D.cleared ? '✓ VERIFIED!' : (D.phaseLabel || ''), bx + boxW - 16, by + 42, 190, badgeCol, 'right', 12, 9);
  }

  const lines = wrapTextLines(ctx, stepObj.desc, boxW - 32, '11.5px Consolas, monospace');
  lines.slice(0, 2).forEach((ln, idx) => txtFit(ctx, ln, bx + 16, by + 61 + idx * 14, boxW - 32, '#e8f6ee', 'left', 11.5, 8.5));

  // BFM 실습 전용: 실시간 조건 게이지 바 + 코칭 힌트 + 3D 방향 가이드 쉐브론
  if (isBfm) {
    const D = W.bfmDrill;
    let my = by + 96;
    for (const m of metrics) {
      const barX = bx + 16, barW = boxW - 32, barH = 18;
      ctx.fillStyle = 'rgba(14, 34, 30, 0.88)';
      ctx.fillRect(barX, my, barW, barH);
      const fillCol = m.ok ? 'rgba(65, 220, 130, 0.72)' : 'rgba(255, 190, 75, 0.52)';
      ctx.fillStyle = fillCol;
      ctx.fillRect(barX, my, Math.round(barW * clamp(m.pct || 0, 0, 1)), barH);
      ctx.strokeStyle = m.ok ? '#7dff8a' : 'rgba(120, 210, 185, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(barX, my, barW, barH);
      txtFit(ctx, `${m.ok ? '✓' : '▸'} ${m.label}`, barX + 8, my + 13, barW * 0.56, m.ok ? '#fff' : '#d8f4ea', 'left', 11, 8.5);
      txtFit(ctx, `${m.curText}  /  목표 ${m.targetText}`, barX + barW - 8, my + 13, barW * 0.40, m.ok ? '#7dff8a' : '#ffd24a', 'right', 11, 8.5);
      my += 24;
    }

    // 하단 실시간 조종 가이드 힌트 바
    const hintCol = D.cleared ? '#7dff8a' : (D.overshot ? '#ff6a5a' : '#8de4ff');
    txtFit(ctx, `▶ 가이드: ${D.cleared ? '기동 조건 달성 확인! 잠시 후 다음 BFM 단계로 자동 이동합니다.' : (D.guideHint || '')}`, bx + 16, my + 16, boxW - 32, hintCol, 'left', 12, 9);

    // 3D 방향 가이드 쉐브론 (권장 기동 방향 투영)
    if (D.guidePos && !D.cleared) {
      const pr = projectWithOffscreenArrow(D.guidePos);
      ctx.save();
      ctx.strokeStyle = '#6ef5c8';
      ctx.fillStyle = 'rgba(110, 245, 200, 0.22)';
      ctx.lineWidth = 2.2;
      if (pr.onScreen) {
        const pulse = 18 + Math.sin(W.t * 6) * 4;
        ctx.beginPath();
        ctx.moveTo(pr.x, pr.y - pulse);
        ctx.lineTo(pr.x + pulse, pr.y);
        ctx.lineTo(pr.x, pr.y + pulse);
        ctx.lineTo(pr.x - pulse, pr.y);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        txt(ctx, 'GUIDE VECTOR', pr.x, pr.y - pulse - 8, '#6ef5c8', 'center', 11);
      } else {
        ctx.translate(pr.x, pr.y);
        ctx.rotate(pr.ang);
        ctx.beginPath();
        ctx.moveTo(16, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.rotate(-pr.ang);
        txt(ctx, 'GUIDE', 0, -16, '#6ef5c8', 'center', 10.5);
      }
      ctx.restore();
    }

    // 비무장 훈련 표적 드론 마커 (친화적 시안 다이아몬드 + 거리)
    const drone = (W.escorts || []).find((e) => e.alive && e.isBfmDrone);
    if (drone) {
      const dp = projectWithOffscreenArrow(drone.pos);
      const dk = Math.round(V.dist(W.player.pos, drone.pos));
      ctx.save();
      ctx.strokeStyle = '#55d8ff';
      ctx.lineWidth = 1.8;
      if (dp.onScreen) {
        ctx.strokeRect(dp.x - 12, dp.y - 12, 24, 24);
        txt(ctx, `BFM DRONE ${dk}m`, dp.x, dp.y - 18, '#55d8ff', 'center', 11);
      }
      ctx.restore();
    }
  }

  if (W.ashmCamActive) {
    const aliveCnt = (W.ashms || []).filter((x) => x.alive).length;
    const camStr = `📹 MISSILE TRACKING CAM (비행 중: ${aliveCnt}발) — 플레이어 기체는 고도 10,000m 안전 순항 중`;
    const camW = Math.min(VW - 40, Math.max(520, Math.ceil(measureTxtW(ctx, camStr, 13)) + 34));
    drawChamferBox(ctx, VW / 2 - camW / 2, VH - 96, camW, 38, 'rgba(20, 45, 65, 0.92)', '#5cf', 6, 2);
    txtFit(ctx, camStr, VW / 2, VH - 72, camW - 24, '#8de4ff', 'center', 13, 9.5);
  }
}



// =====================================================================
// SP5 (Mission 12): 스톤헨지 1200mm 레일건 포대 8기, 파동(Shockwave) 및 1200mm 탄자 3D 렌더링
// =====================================================================
function drawStonehengeShockwaveObj(ctx, sw) {
  const f = clamp(sw.t / sw.dur, 0, 1);
  const alpha = (1 - f) * 0.85;
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.strokeStyle = sw.col || 'rgba(130, 225, 255, 0.85)';
  ctx.globalAlpha = alpha;
  ctx.lineWidth = Math.max(1.5, 4.5 * (1 - f));
  ctx.beginPath();
  let pen = false;
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const p = proj([sw.pos[0] + Math.cos(a) * sw.r, sw.pos[1], sw.pos[2] + Math.sin(a) * sw.r]);
    if (!p) { pen = false; continue; }
    pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    pen = true;
  }
  ctx.stroke();
  ctx.restore();
}

function drawStonehengeShellObj(ctx, shl) {
  if (shl.trail && shl.trail.length > 1) {
    ctx.strokeStyle = 'rgba(150, 235, 255, 0.82)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    let first = true;
    for (const p of [...shl.trail, shl.pos]) {
      const q = proj(p);
      if (!q) { first = true; continue; }
      first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]);
      first = false;
    }
    ctx.stroke();
  }
  const s = proj(shl.pos);
  if (s) {
    const g = ctx.createRadialGradient(s[0], s[1], 2, s[0], s[1], 22);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.45, 'rgba(100, 220, 255, 0.92)');
    g.addColorStop(1, 'rgba(40, 140, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], 22, 0, 7); ctx.fill();
  }
}

function drawStonehengeObj(ctx, W, sh) {
  if (!sh || !sh.alive) return;
  const cx = MISSION12.centerPos[0], cz = MISSION12.centerPos[2];
  const dCam = V.dist(CAM.pos, [cx, 0, cz]), fog = Math.min(0.68, dCam / 110000);

  // 중앙 지하 데이터링크 허브 및 8방위 방사형 전력 케이블 둑
  drawBlock(ctx, [cx, terrainH(cx, cz), cz], 55, 14, 55, 0, [75, 82, 92], fog);

  for (const t of sh.turrets) {
    const tx = t.pos[0], ty = t.pos[1], tz = t.pos[2];
    const isDead = !t.operational || t.destroyed;
    const isDisabled = !isDead && (t.disabledTimer || 0) > 0;
    const baseCol = isDead ? [42, 44, 48] : isDisabled ? [62, 74, 88] : [96, 104, 114];
    const ringCol = isDead ? [34, 36, 40] : isDisabled ? [52, 66, 80] : [118, 126, 138];

    // 포대 원형 기단 & 턴테이블 선회링
    drawBlock(ctx, [tx, ty, tz], 30, 10, 30, 0, baseCol, fog);
    drawBlock(ctx, [tx, ty + 10, tz], 22, 12, 22, t.yaw || 0, ringCol, fog);

    // 좌측 붉은색 전원부(Power Unit) & 우측 파란색 냉각부(Cooling Unit)
    if (t.operational && !t.destroyed) {
      if (!t.powerUsed) {
        drawBlock(ctx, [tx - 32, ty + 2, tz], 7.5, 16, 11, 0, [225, 55, 55], fog);
      } else {
        drawBlock(ctx, [tx - 32, ty + 2, tz], 7.5, 5, 11, 0, [38, 34, 34], fog);
      }
      if (!t.coolingUsed) {
        drawBlock(ctx, [tx + 32, ty + 2, tz], 7.5, 16, 11, 0, [55, 185, 245], fog);
      } else {
        drawBlock(ctx, [tx + 32, ty + 2, tz], 7.5, 5, 11, 0, [34, 38, 42], fog);
      }
    }

    // 초대형 1200mm 장포신 레일건 배럴 (78m 길이, 비가동 1기와 파괴된 포대는 아래로 주저앉음)
    const muz = stonehengeTurretMuzzle(t);
    const s0 = proj(muz.base), s1 = proj(muz.tip);
    if (s0 && s1) {
      ctx.save();
      ctx.strokeStyle = isDead ? 'rgb(48, 50, 54)' : isDisabled ? 'rgb(70, 95, 120)' : 'rgb(138, 148, 162)';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      ctx.strokeStyle = isDead ? 'rgb(30, 32, 34)' : isDisabled ? '#5cf' : '#ff9a3c';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      ctx.restore();
    }

    // 차징 중 붉은 예고 조준 레이저
    if (!isDead && !isDisabled && t.state === 'CHARGE') {
      const p1 = V.madd(muz.tip, muz.dir, MISSION12.gun.range);
      const cp = clipBeam2D(muz.tip, p1);
      if (cp) {
        const ls0 = cp[0], ls1 = cp[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 35, 35, 0.78)';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([14, 8]);
        ctx.beginPath(); ctx.moveTo(ls0[0], ls0[1]); ctx.lineTo(ls1[0], ls1[1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 발사 포구 섬광
    if ((t.muzzleFlashT || 0) > 0 && s1) {
      const rF = 56 * (t.muzzleFlashT / 2.2);
      const g = ctx.createRadialGradient(s1[0], s1[1], 4, s1[0], s1[1], Math.max(14, rF));
      g.addColorStop(0, 'rgba(255, 255, 240, 1)');
      g.addColorStop(0.45, 'rgba(110, 220, 255, 0.88)');
      g.addColorStop(1, 'rgba(40, 140, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s1[0], s1[1], Math.max(14, rF), 0, 7); ctx.fill();
    }

    // 일시 무력화 남은 시간 표시
    if (isDisabled && s0) {
      txt(ctx, `[DISABLED ${Math.ceil(t.disabledTimer)}s]`, s0[0], s0[1] - 24, '#5cf', 'center', 12);
    }
  }
}


// ---------- 시간대(Time of Day) 및 기상(Weather) 스카이박스·3D 구름·비·번개 렌더러 ----------
function computeSkyPalette(W) {
  const env = (W && W.env) || { clockMin: 14 * 60 + 30, weather: 'CLEAR' };
  const h = (((env.clockMin % 1440) + 1440) % 1440) / 60;

  // 시간대별 키프레임: [시각(h), 상단 하늘 RGB, 지평선 RGB, 안개(SKY) RGB, 지형 조도 배율]
  const kf = [
    [0.0,  [8, 12, 24],    [18, 26, 44],   [22, 30, 48],   0.34], // 심야 (M5.5 핵투발)
    [4.5,  [12, 18, 36],   [32, 42, 68],   [38, 48, 72],   0.40], // 새벽 시작 (M5 공대공 시작)
    [5.6,  [38, 52, 92],   [175, 95, 70],  [155, 105, 90], 0.64], // 여명/일출 직전
    [6.5,  [65, 105, 165], [240, 155, 95], [210, 165, 135],0.84], // 일출 (M3 지상공격)
    [8.5,  [75, 125, 195], [175, 208, 238],[198, 220, 240],0.96], // 오전 (M2 SEAD)
    [13.5, [68, 120, 192], [170, 205, 235],[205, 224, 242],1.00], // 한낮 (M1 요격 / M4 함대)
    [17.2, [58, 88, 155],  [235, 140, 82], [205, 145, 115],0.84], // 일몰 직전 (M6 협곡 돌파)
    [18.3, [26, 36, 74],   [165, 78, 68],  [120, 74, 82],  0.58], // 일몰 직후 (M6.5 X-40 시작)
    [19.6, [10, 15, 30],   [22, 32, 52],   [26, 34, 54],   0.36], // 야간
    [24.0, [8, 12, 24],    [18, 26, 44],   [22, 30, 48],   0.34],
  ];

  let k0 = kf[0], k1 = kf[kf.length - 1];
  for (let i = 0; i < kf.length - 1; i++) {
    if (h >= kf[i][0] && h <= kf[i + 1][0]) { k0 = kf[i]; k1 = kf[i + 1]; break; }
  }
  const t = clamp((h - k0[0]) / Math.max(0.001, k1[0] - k0[0]), 0, 1);
  const lerp3 = (a, b, f) => [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];

  let top = lerp3(k0[1], k1[1], t);
  let hor = lerp3(k0[2], k1[2], t);
  let fog = lerp3(k0[3], k1[3], t);
  let lightMul = k0[4] + (k1[4] - k0[4]) * t;

  // 흐림 / 협곡 상부 다우운 / 악천후 시 채도를 낮추고 구름·안개 톤으로 블렌딩
  const overcast = env.weather === 'STORM' ? 0.72 : (env.weather === 'CLOUDY' || env.weather === 'CANYON_OVERCAST') ? 0.50 : env.weather === 'SCATTERED' ? 0.20 : 0;
  if (overcast > 0) {
    const grayBase = Math.round(95 * lightMul + 22);
    const stormTint = env.weather === 'STORM' ? [grayBase - 12, grayBase - 6, grayBase + 4] : [grayBase, grayBase + 4, grayBase + 10];
    top = lerp3(top, stormTint, overcast * 0.85);
    hor = lerp3(hor, stormTint, overcast * 0.90);
    fog = lerp3(fog, stormTint, overcast * 0.92);
    lightMul *= (1 - overcast * 0.22);
  }

  // 악천후 번개 섬광 발생 시 순간 조도 상승
  if (env.lightningFlash > 0.05) {
    const lf = clamp(env.lightningFlash, 0, 1) * 0.65;
    top = lerp3(top, [230, 240, 255], lf);
    hor = lerp3(hor, [240, 245, 255], lf);
    fog = lerp3(fog, [225, 235, 250], lf);
  }

  SKY[0] = fog[0]; SKY[1] = fog[1]; SKY[2] = fog[2];
  if (W && W.env) W.env._lightMul = lightMul;
  return { top, hor, fog, lightMul };
}

function drawWeatherClouds3D(ctx, W, pal) {
  if (!W || !W.env || !W.env.clouds) return;
  const env = W.env;
  const wt = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[env.weather]) || { cloudAlpha: 0.3 };
  const lm = pal ? pal.lightMul : 1.0;
  const baseC = env.weather === 'STORM'
    ? [Math.round(68 * lm + 18), Math.round(74 * lm + 20), Math.round(84 * lm + 24)]
    : [Math.round(215 * lm + 25), Math.round(220 * lm + 25), Math.round(228 * lm + 25)];

  ctx.save();
  for (const c of env.clouds) {
    const dist = Math.hypot(c.x - CAM.pos[0], c.z - CAM.pos[2]);
    if (dist > 34000) continue;
    const cp = toCam([c.x, c.y, c.z]);
    if (cp[2] < 40) continue;
    const s = toScr(cp);
    if (s[0] < -300 || s[0] > VW + 300 || s[1] < -200 || s[1] > VH + 200) continue;

    const rPx = clamp((c.r * FOCAL) / cp[2], 18, VW * 0.65);
    const hPx = clamp((c.thick * FOCAL) / cp[2], 8, VH * 0.28);
    const fade = clamp(1 - dist / 34000, 0.15, 1) * (wt.cloudAlpha || 0.45);
    const g = ctx.createRadialGradient(s[0], s[1], rPx * 0.1, s[0], s[1], rPx);
    g.addColorStop(0, `rgba(${baseC[0]}, ${baseC[1]}, ${baseC[2]}, ${(fade * 0.85).toFixed(3)})`);
    g.addColorStop(0.6, `rgba(${Math.max(0, baseC[0] - 15)}, ${Math.max(0, baseC[1] - 15)}, ${Math.max(0, baseC[2] - 10)}, ${(fade * 0.45).toFixed(3)})`);
    g.addColorStop(1, `rgba(${baseC[0]}, ${baseC[1]}, ${baseC[2]}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(s[0], s[1], rPx, hPx, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWeatherScreenEffects(ctx, W, pal) {
  if (!W || !W.env) return;
  const env = W.env;
  const wt = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[env.weather]) || {};

  // 1) 구름 내부 통과 시 캐노피 안개(Cloud Mist) 오버레이
  if (env.inCloud > 0.03) {
    const lm = pal ? pal.lightMul : 1.0;
    const mc = Math.round(185 * lm + 35);
    ctx.save();
    ctx.fillStyle = `rgba(${mc}, ${mc + 5}, ${mc + 12}, ${(env.inCloud * 0.58).toFixed(3)})`;
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }

  // 2) 악천후(STORM) 빗줄기(Rain Streaks) & 번개 플래시
  if (wt.rain) {
    ctx.save();
    ctx.strokeStyle = 'rgba(200, 220, 245, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const t = W.t * 48;
    for (let i = 0; i < 65; i++) {
      const rx = ((i * 197 + t * 14) % (VW + 120)) - 60;
      const ry = ((i * 313 + t * 55) % (VH + 120)) - 60;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 14, ry + 42);
    }
    ctx.stroke();
    ctx.restore();
  }
  if (env.lightningFlash > 0.05) {
    ctx.save();
    ctx.fillStyle = `rgba(235, 245, 255, ${(env.lightningFlash * 0.35).toFixed(3)})`;
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }
}
