// [ww2/midway_scene.js] 1942-06-04 태평양 장면 그리기: 하늘·바다·구름, 항모, 대공포, 어뢰, 폭발.
// DOM 과 난수 상태에 기대지 않는다(배치는 격자 해시, 애니메이션은 인자 t·age 로만). 임무 규칙은 midway.js 가 맡는다.
//
// ── 쓰는 전역 (모두 호출 시점에 읽는다. 로드 시점에는 아무것도 평가하지 않는다) ──
//   math.js : V, clamp             ui.js : CAM, VW, VH, FOCAL   (CAM = { pos, r, u, f }, 좌표 x 우 · y 상 · z 전방)
//   main.js 의 비공개 함수는 쓰지 않는다. 호출 쪽이 먼저 CAM · VW · VH · FOCAL 을 이번 프레임 값으로 갱신해 둬야 한다.
//
// ── 공개 함수 (ctx 는 2D 캔버스 컨텍스트) ──
//   ww2DrawSea(ctx, t, opt)
//       하늘·수평선(지구 곡률 내림각 반영)·바다·파도 줄무늬·구름과 구름 그림자. 화면 전체를 덮으므로 프레임 맨 처음에 부른다.
//       t   : 세계 시간(초). 파도와 구름이 천천히 흐른다.
//       opt : { wind:[wx,wz] 파도 진행 단위벡터(기본 [0.53,0.85]), clouds:false 면 구름·그림자 생략,
//              clear:{ pos:[x,y,z], k:0~1 } 카메라→pos 시선 원뿔 안에서 pos 보다 가까운 구름을 k 만큼 옅게(k=1 이면 걷힘). 급강하 조준용 }
//   ww2DrawCarrier(ctx, ship, t, opt)
//       항모 한 척(함적·선체·비행갑판·함교·연돌·주기 함재기·파공·화염·연기). ship 은 MIDWAY_PROGRESS.md 2절 형식:
//       { kind:'carrier', name:'akagi'|'hiryu'|'kaga'|'soryu'|'escort', pos:[x,0,z], heading(rad, 0=+z), speed(m/s),
//         deckY, halfW, halfL, hits:[{ local:[x,z], t }], fire:0~1, sinkT }
//       t   : 세계 시간(초). hit.t 도 같은 시계의 "명중한 시각"이다(나이 = t - hit.t. hit.t 가 없으면 오래된 것으로 본다).
//       sinkT: 침몰 시작 뒤 경과 초(0 이하면 정상). 150 초에 걸쳐 섬 쪽으로 기울며 함수부터 가라앉고, 150 초가 되면 그리지 않는다.
//       opt : { wind:[wx,wz] 연기 방향(기본 위와 같음),
//              deckCrew:{ at:[x,z], t } 미국 항모(enterprise · yorktown)에서만: 갑판 위 재정비 장면(주기한 SBD 2기 · 폭탄 수레 · 작업 인원).
//              at 은 함선 로컬 장면 중심, t 는 인원 동작 시각(초). 주지 않으면 갑판은 비어 있다 }
//       name 'enterprise' (함번 6) · 'yorktown' (함번 5): Yorktown 급 미국 항모. 치수와 내보내는 상수 WW2_DECK_WIRES · WW2_US_DECK 는 아래 "미국 항모" 절.
//       갑판은 근평면 곁 점이 화면에서 수만 px 로 튀어도 화면 사각형으로 잘라 그리므로 갑판 위 2m 까지 가까워져도 모양이 그대로다(_mwClipScreen).
//       그리는 순서는 항모 → 기체. 기체(WebGL)는 항상 항모 위에 덮어 그려지므로 갑판에 선 기체가 갑판에 묻히지 않는다.
//       여러 척이면 카메라에서 먼 배부터 부른다. 그리는 쪽이 따로 깊이 정렬하지 않는다.
//   ww2DrawFlak(ctx, flakList, t)
//       flakList: [{ pos:[x,y,z], t:나이(s), kind:'heavy'|'light', from?:[x,y,z] 또는 vel?:[vx,vy,vz] }]
//       from 또는 vel 이 있으면 light 의 예광이 그 방향으로 그려지고, 없으면 위에서 내려오는 짧은 예광만 그린다.
//       가까운 60 발까지만 그린다.
//   ww2DrawTorpedoes(ctx, list)
//       list: [{ pos:[x,y,z], vel:[vx,vy,vz], age:s, running:bool, entryAge?:s 수면 진입 뒤 경과(있으면 항적 길이와 입수 물보라에 쓴다) }]
//       running=false 는 공중 낙하(몸통·수면 그림자), true 는 수면 항적(pos.y 는 0 이하여도 된다).
//   ww2DrawBlast(ctx, pos, age, scale, opt)
//       갑판 명중·해면 착탄의 큰 폭발. pos:[x,y,z] 폭심, age: 경과 초, scale: 1 = 250kg 급(불덩이 반지름 약 28m).
//       opt.water=true 면 물기둥·물보라·포말 고리, 아니면 불덩이·연기·충격파·파편.
//       age 가 음수이거나 너무 오래되면(화염 16초, 물기둥 7초) 아무것도 그리지 않는다.
//
// 권장 그리기 순서: Sea → Carrier(먼 배부터) → Torpedoes → 항공기 → Flak → Blast.

// ---------- 공통 ----------
function _mwH(i, j) { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }
const _MW_SUN = [0.4207, 0.7814, 0.4608];        // 태양 방향(세계). 구름 그림자와 면 음영이 쓴다
const _MW_WIND = [0.53, 0.848];
const _mwC = (r, g, b) => { const a = [r, g, b]; a._c = []; return a; };
function _mwSh(base, k) {   // 색 * 밝기, 양자화해서 문자열을 기억한다
  const q = k <= 0 ? 0 : k >= 1.6 ? 38 : Math.round(k * 24);
  return base._c[q] || (base._c[q] = 'rgb(' + Math.min(255, base[0] * q / 24 | 0) + ',' + Math.min(255, base[1] * q / 24 | 0) + ',' + Math.min(255, base[2] * q / 24 | 0) + ')');
}
const _mwMixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const _mwRgb = (c, a) => a === undefined ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')' : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
const _mwCl = (x, a, b) => x < a ? a : x > b ? b : x;
const _mwSx = new Float64Array(256), _mwSy = new Float64Array(256);
const _mwClA = new Float64Array(1024), _mwClB = new Float64Array(1024);
// 화면 좌표 다각형(_mwSx · _mwSy 의 앞 n 개)을 화면 사각형(사방 M px 여유)으로 자른다 (Sutherland-Hodgman). 결과를 같은 배열에 돌려주고 점 수를 반환한다.
// 근평면 바로 곁의 점은 화면 좌표가 수만 ~ 수백만 px 로 튀는데, 그대로 두면 캔버스가 좌표를 뭉개서(예전에는 ±30000 으로 잘랐다) 갑판 가장자리가 비뚤어진다.
// 직선은 투영 뒤에도 직선이므로 화면에서 자르면 모양이 그대로다.
function _mwClipScreen(n, M) {
  let src = _mwClA, dst = _mwClB, cnt = n;
  for (let i = 0; i < n; i++) { src[2 * i] = _mwSx[i]; src[2 * i + 1] = _mwSy[i]; }
  for (let e = 0; e < 4; e++) {
    const vert = e < 2, bound = e === 0 ? -M : e === 1 ? VW + M : e === 2 ? -M : VH + M, keepHi = e === 0 || e === 2;   // 0,1: x 경계(왼 · 오른), 2,3: y 경계(위 · 아래)
    let m = 0;
    for (let i = 0; i < cnt; i++) {
      const j = i + 1 === cnt ? 0 : i + 1;
      const ax = src[2 * i], ay = src[2 * i + 1], bx = src[2 * j], by = src[2 * j + 1];
      const av = vert ? ax : ay, bv = vert ? bx : by;
      const ina = keepHi ? av >= bound : av <= bound, inb = keepHi ? bv >= bound : bv <= bound;
      if (ina) { if (m + 2 > 1024) break; dst[m++] = ax; dst[m++] = ay; }
      if (ina !== inb) {
        const t = (bound - av) / (bv - av);
        if (m + 2 > 1024) break;
        dst[m++] = vert ? bound : ax + (bx - ax) * t; dst[m++] = vert ? ay + (by - ay) * t : bound;
      }
    }
    cnt = m >> 1;
    if (cnt < 3) return 0;
    const sw = src; src = dst; dst = sw;
  }
  if (cnt > 256) cnt = 256;
  for (let i = 0; i < cnt; i++) { _mwSx[i] = src[2 * i]; _mwSy[i] = src[2 * i + 1]; }
  return cnt;
}

function _mwClipNear(cp) {
  const out = [];
  for (let i = 0; i < cp.length; i++) {
    const a = cp[i], b = cp[(i + 1) % cp.length], ia = a[2] >= 1, ib = b[2] >= 1;
    if (ia) out.push(a);
    if (ia !== ib) { const t = (1 - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1]); }
  }
  return out;
}
// 카메라 좌표 다각형 채우기: 가까운 면 클리핑, 화면 밖 생략, 이음매 틈을 막는 가는 테두리(seam)
function _mwFillCam(ctx, cp, col, seam) {
  let p = cp;
  for (let i = 0; i < cp.length; i++) if (cp[i][2] < 1) { p = _mwClipNear(cp); break; }
  let n = p.length < 96 ? p.length : 96;
  if (n < 3) return;
  const hx = VW / 2, hy = VH / 2, F = FOCAL;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) {
    const c = p[i], z = c[2];
    const x = hx + c[0] / z * F, y = hy - c[1] / z * F;
    if (x !== x || y !== y) return;   // NaN
    _mwSx[i] = x; _mwSy[i] = y;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0 || x0 > VW || y1 < 0 || y0 > VH) return;
  if (x1 - x0 < 0.35 && y1 - y0 < 0.35) return;
  // 화면에서 수천 px 넘게 벗어나는 다각형(근평면 곁의 갑판 · 선체)은 화면 사각형으로 잘라서 그린다
  if (x0 < -4000 || x1 > VW + 4000 || y0 < -4000 || y1 > VH + 4000) { n = _mwClipScreen(n, 600); if (n < 3) return; }
  ctx.beginPath(); ctx.moveTo(_mwSx[0], _mwSy[0]);
  for (let i = 1; i < n; i++) ctx.lineTo(_mwSx[i], _mwSy[i]);
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  if (seam) { ctx.strokeStyle = col; ctx.lineWidth = 0.8; ctx.stroke(); }
}
function _mwToCam(x, y, z) {
  const dx = x - CAM.pos[0], dy = y - CAM.pos[1], dz = z - CAM.pos[2], r = CAM.r, u = CAM.u, f = CAM.f;
  return [dx * r[0] + dy * r[1] + dz * r[2], dx * u[0] + dy * u[1] + dz * u[2], dx * f[0] + dy * f[1] + dz * f[2]];
}
function _mwPolyW(ctx, pts, col, seam) {   // 세계 좌표 다각형 [[x,y,z],...]
  const cp = new Array(pts.length);
  for (let i = 0; i < pts.length; i++) cp[i] = _mwToCam(pts[i][0], pts[i][1], pts[i][2]);
  _mwFillCam(ctx, cp, col, seam);
}
// 세계 좌표 원판(빌보드). 반경 r(m). 그렸으면 화면 반경을 돌려준다
function _mwDisc(ctx, x, y, z, r, col, alpha) {
  const c = _mwToCam(x, y, z);
  if (c[2] < 1) return 0;
  const k = FOCAL / c[2], sr = r * k;
  if (sr < 0.45) return 0;
  const sx = VW / 2 + c[0] * k, sy = VH / 2 - c[1] * k;
  if (sx + sr < 0 || sx - sr > VW || sy + sr < 0 || sy - sr > VH) return sr;
  if (alpha !== undefined) ctx.globalAlpha = alpha;
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sx, sy, sr > 6000 ? 6000 : sr, 0, 6.2832); ctx.fill();
  return sr;
}
// 세계 좌표 선분(굵기는 화면 px)
function _mwLine(ctx, a, b, col, px) {
  let p = _mwToCam(a[0], a[1], a[2]), q = _mwToCam(b[0], b[1], b[2]);
  if (p[2] < 1 && q[2] < 1) return;
  if (p[2] < 1) { const t = (1 - p[2]) / (q[2] - p[2]); p = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 1]; }
  else if (q[2] < 1) { const t = (1 - q[2]) / (p[2] - q[2]); q = [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t, 1]; }
  ctx.strokeStyle = col; ctx.lineWidth = px;
  ctx.beginPath();
  ctx.moveTo(VW / 2 + p[0] / p[2] * FOCAL, VH / 2 - p[1] / p[2] * FOCAL);
  ctx.lineTo(VW / 2 + q[0] / q[2] * FOCAL, VH / 2 - q[1] / q[2] * FOCAL);
  ctx.stroke();
}
// 수면 위의 원/고리(세계 좌표) n 각형
function _mwRingPts(cx, y, cz, r, n, a0) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = (a0 || 0) + i / n * 6.2832; out.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]); }
  return out;
}

// ---------- 바다 · 하늘 · 구름 ----------
const _MW_LEVELS = [14, 56, 224, 900, 3600];            // 파도 줄무늬 격자 크기(m). 한 단계가 이전의 4배
const _MW_SEG_MAX = 1400;
const _mwSeg = [0, 1, 2, 3].map(() => new Float32Array(_MW_SEG_MAX * 4));
const _mwSegN = [0, 0, 0, 0];
const _MW_LW = [2.2, 1.8, 1.5, 1.3, 1.2];

function ww2DrawSea(ctx, t, opt) {
  const o = opt || {}, wind = o.wind || _MW_WIND;
  const F = FOCAL, hx = VW / 2, hy = VH / 2;
  const alt = Math.max(1, CAM.pos[1]);
  const ah = _mwCl(alt / 5000, 0, 1);
  ctx.save();
  // 월드 위쪽 방향을 카메라 좌표로: 수평선은 (위 성분 = -내림각) 인 화면 직선이다
  const n0 = CAM.r[1], n1 = CAM.u[1], n2 = CAM.f[1];
  const dip = Math.sqrt(2 * alt / 6.371e6);
  const gl = Math.hypot(n0, n1) / F;
  const skyTop = _mwMixC([70, 124, 190], [38, 88, 166], ah), skyMid = _mwMixC([132, 176, 216], [104, 156, 206], ah), haze = [208, 226, 238];
  const seaDeep = _mwMixC([22, 72, 112], [36, 92, 134], ah * 0.8), seaMid = _mwMixC([52, 112, 154], [74, 132, 172], ah * 0.8), seaNear = _mwMixC([118, 164, 192], [150, 184, 208], ah * 0.6);
  if (gl < 1e-6) {
    ctx.fillStyle = n2 < 0 ? _mwRgb(seaDeep) : _mwRgb(skyTop); ctx.fillRect(0, 0, VW, VH);
  } else {
    const gx = n0 / F / gl, gy = -n1 / F / gl, s0 = -(n2 + dip) / gl;
    const px = hx + gx * s0, py = hy + gy * s0;
    const Lsea = _mwCl(0.9 / gl, 0.4 * F, 3 * F), Lsky = _mwCl(0.9 / gl, 0.4 * F, 3 * F);
    // 바다: 수평선에서 아래로 (먼 곳은 옅고 가까운 곳은 짙다)
    const gs = ctx.createLinearGradient(px, py, px - gx * Lsea, py - gy * Lsea);
    gs.addColorStop(0, _mwRgb(haze)); gs.addColorStop(0.04, _mwRgb(seaNear)); gs.addColorStop(0.2, _mwRgb(seaMid)); gs.addColorStop(0.6, _mwRgb(seaDeep)); gs.addColorStop(1, _mwRgb(_mwMixC(seaDeep, [8, 40, 74], 0.5)));
    const cs = [[0, 0], [VW, 0], [VW, VH], [0, VH]], hv = cs.map((c) => n2 + (n0 * (c[0] - hx) - n1 * (c[1] - hy)) / F + dip);
    // 화면 사각형을 (부호 * (hv - off) >= 0) 반평면으로 자른 다각형. 넓은 그라디언트 채우기를 한 번의 화면 넓이로 줄이려고 나눠서 칠한다
    const half = (sg, off) => {
      const out = [];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, a = sg * (hv[i] - off), b = sg * (hv[j] - off);
        if (a >= 0) out.push(cs[i]);
        if ((a >= 0) !== (b >= 0)) { const k = a / (a - b); out.push([cs[i][0] + (cs[j][0] - cs[i][0]) * k, cs[i][1] + (cs[j][1] - cs[i][1]) * k]); }
      }
      return out;
    };
    const fillPoly = (poly, g) => {
      if (poly.length < 3) return;
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
      ctx.closePath(); ctx.fill();
    };
    fillPoly(half(-1, -gl * 2), gs);     // 바다(수평선 2px 위까지 겹쳐 칠해 틈을 막는다)
    const gk = ctx.createLinearGradient(px, py, px + gx * Lsky, py + gy * Lsky);
    gk.addColorStop(0, _mwRgb(haze)); gk.addColorStop(0.18, _mwRgb(_mwMixC(haze, skyMid, 0.7))); gk.addColorStop(0.6, _mwRgb(skyMid)); gk.addColorStop(1, _mwRgb(skyTop));
    fillPoly(half(1, 0), gk);
    // 수평선의 옅은 안개띠: 수평선에 수직으로 눕힌 좁은 띠만 칠한다
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(gy, gx));
    const gh = ctx.createLinearGradient(16, 0, -26, 0);
    gh.addColorStop(0, 'rgba(226,238,246,0)'); gh.addColorStop(0.38, 'rgba(226,238,246,0.55)'); gh.addColorStop(1, 'rgba(226,238,246,0)');
    ctx.fillStyle = gh; ctx.fillRect(-26, -2400, 42, 4800); ctx.restore();
  }  // 태양 광륜 (방향으로 투영)
  const sc = [CAM.r[0] * _MW_SUN[0] + CAM.r[1] * _MW_SUN[1] + CAM.r[2] * _MW_SUN[2], CAM.u[0] * _MW_SUN[0] + CAM.u[1] * _MW_SUN[1] + CAM.u[2] * _MW_SUN[2], CAM.f[0] * _MW_SUN[0] + CAM.f[1] * _MW_SUN[1] + CAM.f[2] * _MW_SUN[2]];
  if (sc[2] > 0.05) {
    const sx = hx + sc[0] / sc[2] * F, sy = hy - sc[1] / sc[2] * F, R = F * 0.3;
    if (sx > -R && sx < VW + R && sy > -R && sy < VH + R) {
      const gg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
      gg.addColorStop(0, 'rgba(255,250,230,0.85)'); gg.addColorStop(0.12, 'rgba(255,244,214,0.38)'); gg.addColorStop(1, 'rgba(255,244,214,0)');
      ctx.fillStyle = gg; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
    }
  }
  const clouds = o.clouds === false ? null : _mwCloudSet(t, wind);
  if (alt > 500) { ctx.globalAlpha = _mwCl((alt - 500) / 2000, 0, 1); _mwSeaPatches(ctx, t, wind); ctx.globalAlpha = 1; }
  const clear = _mwClearCone(o.clear);
  if (clouds) _mwCloudShadows(ctx, clouds, clear);
  _mwSeaLines(ctx, t, wind, alt);
  if (clouds) _mwCloudDraw(ctx, clouds, alt, clear);
  ctx.restore();
}
// 넓은 바다 무늬(높은 고도에서 흐름이 읽히는 큰 줄무늬)
function _mwSeaPatches(ctx, t, wind) {
  const S = 3000, N = 7, drift = 3 * t, cx = CAM.pos[0] - wind[0] * drift, cz = CAM.pos[2] - wind[1] * drift;
  const ci = Math.floor(cx / S), cj = Math.floor(cz / S), ax = wind[0], az = wind[1], bx = -az, bz = ax;
  for (let i = ci - N; i <= ci + N; i++) for (let j = cj - N; j <= cj + N; j++) {
    const h = _mwH(i + 41.3, j - 17.9);
    if (h < 0.5) continue;
    const x = (i + _mwH(i, j + 5)) * S + wind[0] * drift, z = (j + _mwH(j, i + 9)) * S + wind[1] * drift;
    const l = S * (0.35 + 0.55 * _mwH(i * 3.1, j)), w = S * (0.08 + 0.12 * _mwH(j * 2.7, i));
    const col = h > 0.78 ? 'rgba(210,230,242,0.06)' : 'rgba(10,44,80,0.07)', ring = [];
    for (let m = 0; m < 12; m++) { const a = m / 12 * 6.2832, ca = Math.cos(a) * l, sa = Math.sin(a) * w; ring.push([x + ax * ca + bx * sa, 0, z + az * ca + bz * sa]); }
    _mwPolyW(ctx, ring, col, false);
  }
}// 파도 마루·골 줄무늬. 단계마다 격자를 덮어 쓰되 고리 모양(3s~12s)만 채우므로 서로 겹치지 않는다
function _mwSeaLines(ctx, t, wind, alt) {
  const F = FOCAL, hx = VW / 2, hy = VH / 2, drift = 2.6 * t;
  const px = CAM.pos[0], py = CAM.pos[1], pz = CAM.pos[2];
  const r0 = CAM.r, u0 = CAM.u, f0 = CAM.f;
  const ax = -wind[1], az = wind[0];         // 마루 선 방향(진행 방향에 수직)
  for (let k = _MW_LEVELS.length - 1; k >= 0; k--) {
    const s = _MW_LEVELS[k], inR = k === 0 ? 0 : 3 * s, outR = 12 * s, midR = (inR + outR) * 0.5;
    if (0.8 * s * F / Math.hypot(alt, Math.max(inR, 1)) < 2.2) continue;   // 가장 큰 것도 2px 미만이면 생략
    _mwSegN[0] = _mwSegN[1] = _mwSegN[2] = _mwSegN[3] = 0;
    const dx = wind[0] * drift, dz = wind[1] * drift;
    const keep = _mwCl(0.8 * s * F / Math.hypot(alt, Math.max(inR, 1)) / 25, 0.25, 1), thr = 1 - 0.62 * keep;   // 너무 촘촘한 작은 줄무늬는 솎는다
    const ci = Math.floor((px - dx) / s), cj = Math.floor((pz - dz) / s), N = 12;
    for (let i = ci - N; i <= ci + N; i++) for (let j = cj - N; j <= cj + N; j++) {
      const h1 = _mwH(i + k * 13.7, j - k * 7.1), h2 = _mwH(j * 1.31 + k, i * 0.77 - k * 3.3);
      const wx = (i + h1) * s + dx, wz = (j + h2) * s + dz;
      const ex = wx - px, ez = wz - pz, d = Math.sqrt(ex * ex + ez * ez);
      if (d < inR || d > outR) continue;
      const h3 = _mwH(i * 2.3 + k * 5.1, j * 1.7 + k);
      if (h3 < thr) continue;
      const depth = ex * f0[0] - alt * f0[1] + ez * f0[2];
      if (depth < -s) continue;
      const h4 = _mwH(j + k * 3.7, i * 1.9);
      const hl = s * (0.22 + 0.4 * h4), jit = (_mwH(i * 0.31, j * 0.53 + k) - 0.5) * 0.7;
      const cj2 = Math.cos(jit), sj = Math.sin(jit), dxl = (ax * cj2 - az * sj) * hl, dzl = (ax * sj + az * cj2) * hl;
      // 양 끝점을 카메라 좌표로
      const ay = -py, bx = wx + dxl - px, bz = wz + dzl - pz, cxx = wx - dxl - px, czz = wz - dzl - pz;
      let x0 = bx * r0[0] + ay * r0[1] + bz * r0[2], y0 = bx * u0[0] + ay * u0[1] + bz * u0[2], z0 = bx * f0[0] + ay * f0[1] + bz * f0[2];
      let x1 = cxx * r0[0] + ay * r0[1] + czz * r0[2], y1 = cxx * u0[0] + ay * u0[1] + czz * u0[2], z1 = cxx * f0[0] + ay * f0[1] + czz * f0[2];
      if (z0 < 1 && z1 < 1) continue;
      if (z0 < 1) { const q = (1 - z0) / (z1 - z0); x0 += (x1 - x0) * q; y0 += (y1 - y0) * q; z0 = 1; }
      else if (z1 < 1) { const q = (1 - z1) / (z0 - z1); x1 += (x0 - x1) * q; y1 += (y0 - y1) * q; z1 = 1; }
      const sx0 = hx + x0 / z0 * F, sy0 = hy - y0 / z0 * F, sx1 = hx + x1 / z1 * F, sy1 = hy - y1 / z1 * F;
      if ((sx0 < 0 && sx1 < 0) || (sx0 > VW && sx1 > VW) || (sy0 < 0 && sy1 < 0) || (sy0 > VH && sy1 > VH)) continue;
      const b = (h3 > 0.8 ? 2 : 0) + (d > midR ? 1 : 0), n = _mwSegN[b];
      if (n >= _MW_SEG_MAX) continue;
      const a = _mwSeg[b], q4 = n * 4;
      a[q4] = sx0; a[q4 + 1] = sy0; a[q4 + 2] = sx1; a[q4 + 3] = sy1; _mwSegN[b] = n + 1;
    }
    ctx.lineCap = 'round';
    for (let b = 0; b < 4; b++) {
      const n = _mwSegN[b]; if (!n) continue;
      const light = b >= 2, far = b & 1;
      ctx.strokeStyle = light ? (far ? 'rgba(232,244,250,0.34)' : 'rgba(236,246,252,0.62)') : (far ? 'rgba(10,46,82,0.26)' : 'rgba(10,46,82,0.42)');
      ctx.lineWidth = _MW_LW[k] * (light ? 1.1 : 1);
      const a = _mwSeg[b];
      ctx.beginPath();
      for (let m = 0; m < n; m++) { const q4 = m * 4; ctx.moveTo(a[q4], a[q4 + 1]); ctx.lineTo(a[q4 + 2], a[q4 + 3]); }
      ctx.stroke();
    }
  }
}
// 구름 모음: 격자 칸마다 결정적으로 덩어리(3~5 개의 뭉게)를 만든다. 고도 층 4 개
function _mwCloudSet(t, wind) {
  const C = 2600, R = 7, drift = 4 * t, cx = CAM.pos[0] - wind[0] * drift, cz = CAM.pos[2] - wind[1] * drift;
  const ci = Math.floor(cx / C), cj = Math.floor(cz / C), out = [];
  for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) {
    if (_mwH(i + 17, j + 5) < 0.66) continue;
    const L = _mwH(i * 1.7, j * 2.3), base = L < 0.4 ? 800 + 700 * _mwH(i, j + 3) : L < 0.7 ? 1700 + 600 * _mwH(j, i + 3) : L < 0.9 ? 3200 + 700 * _mwH(i + 8, j) : 5600 + 700 * _mwH(i, j + 8);
    const rad = (L < 0.4 ? 260 : L < 0.7 ? 300 : L < 0.9 ? 350 : 500) * (1 + 0.9 * _mwH(i + 2, j + 7)), flat = L < 0.9 ? 0.5 : 0.3;
    const n = 3 + Math.floor(_mwH(i * 5.1, j) * 3), gx = (i + 0.2 + 0.6 * _mwH(i, j)) * C + wind[0] * drift, gz = (j + 0.2 + 0.6 * _mwH(j, i)) * C + wind[1] * drift;
    for (let m = 0; m < n; m++) {
      const a = _mwH(i + m, j * 3) * 6.28, d = rad * 1.3 * _mwH(j + m, i + 4);
      out.push({ x: gx + Math.cos(a) * d, y: base + rad * 0.3 * (_mwH(i * 2, j + m) - 0.4), z: gz + Math.sin(a) * d, r: rad * (0.55 + 0.6 * _mwH(m + i, j + 1)), flat });
    }
  }
  return out;
}
// 표적 시선 원뿔 안(카메라와 표적 사이)의 구름을 옅게 하는 계수. clear = { pos:[x,y,z] 표적, k:0~1 적용 정도 }, 없으면 null
function _mwClearCone(clear) {
  if (!clear || !clear.pos || !(clear.k > 0)) return null;
  const tx = clear.pos[0] - CAM.pos[0], ty = clear.pos[1] - CAM.pos[1], tz = clear.pos[2] - CAM.pos[2], td = Math.hypot(tx, ty, tz);
  if (td < 50) return null;
  return { tx: tx / td, ty: ty / td, tz: tz / td, td, k: Math.min(1, clear.k), cone: Math.max(Math.atan(260 / td), 0.07) };
}
// 구름 하나의 불투명도 곱(1 = 그대로, 0 = 완전히 걷힘). 시선과의 각거리·표적보다 앞인지에 따라 연속으로 변한다
function _mwClearMul(p, cl) {
  const dx = p.x - CAM.pos[0], dy = p.y - CAM.pos[1], dz = p.z - CAM.pos[2], dist = Math.hypot(dx, dy, dz);
  if (dist < 1) return 1 - cl.k;
  const front = _mwCl((cl.td + p.r - dist) / p.r, 0, 1);       // 표적보다 뒤의 구름은 건드리지 않는다(표적이 그 앞에 그려진다)
  if (front <= 0) return 1;
  const ang = Math.acos(_mwCl((dx * cl.tx + dy * cl.ty + dz * cl.tz) / dist, -1, 1));
  const a0 = cl.cone + Math.asin(Math.min(1, p.r * 1.1 / dist)), x = _mwCl((ang - a0) / (a0 * 0.8), 0, 1);
  return 1 - cl.k * front * (1 - x * x * (3 - 2 * x));
}
function _mwCloudShadows(ctx, set, cl) {
  const sx = _MW_SUN[0] / _MW_SUN[1], sz = _MW_SUN[2] / _MW_SUN[1];
  let drawn = 0;
  for (const p of set) {
    if (p.y > 4200) continue;
    const x = p.x - sx * p.y, z = p.z - sz * p.y;
    const c = _mwToCam(x, 0, z);
    if (c[2] < -p.r || Math.hypot(c[0], c[2]) > 30000) continue;
    const m = cl ? _mwClearMul(p, cl) : 1;
    if (m > 0.02) { ctx.globalAlpha = m; _mwPolyW(ctx, _mwRingPts(x, 0, z, p.r * 0.95, 8, p.r), 'rgba(8,34,62,0.17)', false); ctx.globalAlpha = 1; }
    if (++drawn > 70) break;
  }
}
function _mwCloudDraw(ctx, set, alt, cl) {
  const list = [];
  for (const p of set) {
    const c = _mwToCam(p.x, p.y, p.z);
    if (c[2] < 1) continue;
    const dist = Math.hypot(c[0], c[1], c[2]);
    if (dist > 42000) continue;
    const k = FOCAL / c[2], sr = p.r * k;
    if (sr < 1.5) continue;
    const sx = VW / 2 + c[0] * k, sy = VH / 2 - c[1] * k;
    if (sx + sr * 1.2 < 0 || sx - sr * 1.2 > VW || sy + sr < 0 || sy - sr > VH) continue;
    list.push([dist, sx, sy, sr, p, c]);
  }
  list.sort((a, b) => b[0] - a[0]);
  ctx.save();
  for (let i = 0; i < list.length && i < 140; i++) {
    const [dist, sx, sy, sr, p] = list[i];
    const fade = _mwCl((dist - p.r * 0.5) / (p.r * 0.9), 0, 1), hz = _mwCl(dist / 36000, 0, 0.75);
    if (fade <= 0.02) continue;
    const cm = cl ? _mwClearMul(p, cl) : 1;
    if (cm <= 0.02) continue;
    // 위아래에서 볼수록 둥글고, 옆에서 볼수록 납작하다
    const vert = Math.abs(p.y - CAM.pos[1]) / dist, ry = sr * (p.flat + (1 - p.flat) * _mwCl(vert * 1.6, 0, 1));
    ctx.globalAlpha = fade * (1 - hz * 0.6) * 0.95 * cm;
    ctx.fillStyle = hz > 0.35 ? 'rgb(176,194,214)' : 'rgb(150,168,192)';
    ctx.beginPath(); ctx.ellipse(sx, sy + ry * 0.16, sr, ry, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = hz > 0.35 ? 'rgb(236,243,250)' : 'rgb(251,252,254)';
    ctx.beginPath(); ctx.ellipse(sx - sr * 0.04, sy - ry * 0.1, sr * 0.92, ry * 0.86, 0, 0, 6.2832); ctx.fill();
  }
  ctx.restore();
}

// ---------- 항모 ----------
const _MW_COL = {
  hull: _mwC(104, 112, 116), foul: _mwC(92, 46, 38), hullTop: _mwC(112, 120, 124), dark: _mwC(20, 24, 26), deck: _mwC(98, 88, 72), deckSide: _mwC(70, 72, 72),
  island: _mwC(128, 132, 134), islandTop: _mwC(140, 144, 146), funnel: _mwC(44, 46, 48), black: _mwC(26, 28, 30), plane: _mwC(150, 156, 146), planeTop: _mwC(164, 170, 158),
  cowl: _mwC(30, 34, 38), mast: _mwC(70, 72, 74), gun: _mwC(92, 98, 100),
};
const _MW_STYLES = {
  akagi: { W: 15.25, L: 124.5, deckY: 17, island: -1, plan: 'akagi', planes: 8, open: true },
  hiryu: { W: 13.5, L: 108.5, deckY: 16, island: -1, plan: 'hiryu', planes: 6, open: false },
  kaga: { W: 15.25, L: 124, deckY: 16.5, island: 1, plan: 'simple', planes: 4, open: false },
  soryu: { W: 13, L: 108.5, deckY: 15.5, island: 1, plan: 'simple', planes: 3, open: false },
  escort: { W: 8, L: 75, deckY: 5.5, island: 0, plan: 'escort', planes: 0, open: false },
};
// 선체 평면(오른쪽 반쪽): [수선 x, 수선 z, 상단 x, 상단 z] 비율(W, L 기준). 수선 반폭 = 0.86 W
const _MW_HULL = [
  [0.50 * 0.86, -0.985, 0.60, -1.00], [0.90 * 0.86, -0.93, 0.99, -0.96], [0.86, -0.80, 0.99, -0.82], [0.86, 0.42, 0.99, 0.42],
  [0.95 * 0.86, 0.70, 0.96, 0.72], [0.72 * 0.86, 0.88, 0.80, 0.93], [0.38 * 0.86, 0.97, 0.45, 1.00], [0, 1.02, 0, 1.04],
];
function _mwHullLoop(W, L, tbl) {   // 시계 방향 한 바퀴: [[wx,wz,tx,tz], ...]
  const R = (tbl || _MW_HULL).map((h) => [h[0] * W, h[1] * L, h[2] * W, h[3] * L]);
  const Lf = R.slice(0, R.length - 1).reverse().map((h) => [-h[0], h[1], -h[2], h[3]]);
  return R.concat(Lf);
}

// ---------- 미국 항모 (Yorktown 급: CV-5 요크타운 · CV-6 엔터프라이즈) ----------
// 로컬 좌표: x 우현(+), z 선수(+), y 위. 원점은 비행갑판 중심(수면 위 deckY).
// 실측 (web_fetch 로 확인): 비행갑판 814ft x 86ft = 약 248 x 26m (Wikipedia Yorktown-class; 다른 자료는 802ft = 244.5m), 승강기 3기 모두 중심선, 각 48 x 44ft = 약 15 x 13m,
//   수선 너비 83ft 3in = 25.4m, 전장 809ft 9in = 246.8m, 우현 함교(섬) 1개, 제동장치 Mark IV Mod 3A (16,000lb 기체를 85mph 에서 세운다).
// 설계값 (확인하지 못해 장면에 맞춰 정했다): 갑판 높이 17.5m(수면 위), 섬의 위치 · 크기, 승강기의 앞뒤 위치와 15m 가 앞뒤 · 13m 가 좌우라는 방향,
//   제동 와이어의 개수(6줄)와 간격(6m), 갑판 색(목재), 선체 색, 함번을 섬 옆면에 흰 숫자로 그리는 것(1942-06 에는 갑판에 함번이 없었다).
// 내보내는 상수:
//   WW2_DECK_WIRES : 제동 와이어의 함선 로컬 z(m) 배열. 함미 쪽에서 선수 쪽 순(값이 커지는 순서)이다. 착함하는 기체가 처음 만나는 것이 [0]
//   WW2_US_DECK    : { W, L, deckY, island:[x0,x1,z0,z1,높이], elevators:[z중심...], elevHW, elevHL } — 충돌 · 착함 판정용 (그림과 같은 값)
const WW2_DECK_WIRES = [-111, -105, -99, -93, -87, -81];
const WW2_US_DECK = { W: 13, L: 124, deckY: 17.5, island: [8.5, 14.3, 2, 30, 13], elevators: [58, -6, -70], elevHW: 6.7, elevHL: 7.3 };
// 선체 평면(오른쪽 반쪽). 비행갑판과 선체 길이가 거의 같고 함미에서 갑판이 조금 튀어나온다
const _MW_HULL_US = [
  [0.62, -0.955, 0.86, -0.975], [0.90, -0.90, 0.98, -0.93], [0.93, -0.75, 1.00, -0.78], [0.93, 0.45, 1.00, 0.45],
  [0.88, 0.72, 0.97, 0.74], [0.62, 0.90, 0.80, 0.93], [0.28, 0.975, 0.45, 0.99], [0, 1.0, 0, 1.0],
];
const _MW_COL_US = {
  hull: _mwC(70, 84, 100), foul: _mwC(92, 46, 38), hullTop: _mwC(96, 108, 120), dark: _mwC(20, 24, 26), deck: _mwC(120, 96, 66), deckSide: _mwC(58, 64, 70),
  island: _mwC(98, 110, 124), islandTop: _mwC(112, 124, 138), funnel: _mwC(44, 48, 54), black: _mwC(26, 28, 30), plane: _mwC(150, 156, 146), planeTop: _mwC(164, 170, 158),
  cowl: _mwC(30, 34, 38), mast: _mwC(60, 62, 66), gun: _mwC(92, 98, 100),
};
function _mwStyleUs(num) {   // 스타일마다 새 객체(선체 표는 복사)
  return {
    W: WW2_US_DECK.W, L: WW2_US_DECK.L, deckY: WW2_US_DECK.deckY, island: 1, plan: 'us', planes: 0, open: false, us: true, num,
    hull: _MW_HULL_US.map((h) => h.slice()), col: _MW_COL_US,
    // 비행갑판 윤곽: 뒤가 곧은 직사각형, 앞 끝이 좁아진다
    deckPts: (W, L) => [[-W, -L], [W, -L], [W, L * 0.80], [W * 0.80, L * 0.93], [W * 0.5, L], [-W * 0.5, L], [-W * 0.80, L * 0.93], [-W, L * 0.80]],
  };
}
_MW_STYLES.enterprise = _mwStyleUs('6');
_MW_STYLES.yorktown = _mwStyleUs('5');

function ww2DrawCarrier(ctx, ship, t, opt) {
  if (!ship || !ship.pos) return;
  const o = opt || {}, wind = o.wind || _MW_WIND;
  const sty = _MW_STYLES[ship.name] || _MW_STYLES.kaga;
  const W = ship.halfW || sty.W, L = ship.halfL || sty.L, deckY = ship.deckY !== undefined ? ship.deckY : sty.deckY;
  const sc = W / 15.25;
  const fire = _mwCl(ship.fire || 0, 0, 1), sinkT = ship.sinkT > 0 ? ship.sinkT : 0, k = _mwCl(sinkT / 150, 0, 1);
  if (k >= 1) return;
  const hd = ship.heading || 0, sh = Math.sin(hd), ch = Math.cos(hd);
  // 중심까지 거리와 화면 길이로 상세 단계를 정한다
  const c0 = _mwToCam(ship.pos[0], deckY * 0.5, ship.pos[2]);
  const dist = Math.hypot(c0[0], c0[1], c0[2]);
  if (dist > 70000) return;
  if (c0[2] < -L * 1.6) return;
  const pxLen = 2 * L * FOCAL / Math.max(dist, 1);
  // 자세: 함수 쪽으로 가라앉고 섬(무거운 쪽)으로 기운다
  let F = [sh, 0, ch], R = [ch, 0, -sh], U = [0, 1, 0];
  let drop = 0;
  if (k > 0) {
    const p = 0.15 * k, q = (sty.island || 1) * 0.8 * Math.pow(k, 0.9), cp = Math.cos(p), sp = Math.sin(p), cq = Math.cos(q), sq = Math.sin(q);
    const F1 = [F[0] * cp - U[0] * sp, F[1] * cp - U[1] * sp, F[2] * cp - U[2] * sp], U1 = [U[0] * cp + F[0] * sp, U[1] * cp + F[1] * sp, U[2] * cp + F[2] * sp];
    const R2 = [R[0] * cq - U1[0] * sq, R[1] * cq - U1[1] * sq, R[2] * cq - U1[2] * sq], U2 = [U1[0] * cq + R[0] * sq, U1[1] * cq + R[1] * sq, U1[2] * cq + R[2] * sq];
    F = F1; R = R2; U = U2; drop = k * k * (deckY + 10);
  }
  const Ox = ship.pos[0], Oy = (ship.pos[1] || 0) - drop, Oz = ship.pos[2];
  const W3 = (x, y, z) => [Ox + R[0] * x + U[0] * y + F[0] * z, Oy + R[1] * x + U[1] * y + F[1] * z, Oz + R[2] * x + U[2] * y + F[2] * z];
  ctx.save();
  if (k > 0.85) ctx.globalAlpha = 1 - (k - 0.85) / 0.15;
  // 함적(수면 위 평면, 배 기울기와 무관)
  _mwWake(ctx, ship, W, L, sh, ch, pxLen, t);
  if (k > 0.2) _mwSinkFoam(ctx, ship, L, W, k);
  // 아주 멀면 점 + 연기 기둥
  if (pxLen < 3.2) {
    const s = _mwToCam(Ox, Oy + deckY, Oz);
    if (s[2] >= 1) { const sx = VW / 2 + s[0] / s[2] * FOCAL, sy = VH / 2 - s[1] / s[2] * FOCAL; ctx.fillStyle = 'rgb(38,42,46)'; ctx.fillRect(sx - 2, sy - 1, 4, 2); }
    _mwPlumeFar(ctx, ship, W3, L, fire, sh, ch, wind, deckY);
    ctx.restore(); return;
  }
  // 카메라의 배 좌표계 위치와 조명
  const dx = CAM.pos[0] - Ox, dy = CAM.pos[1] - Oy, dz = CAM.pos[2] - Oz;
  const camL = [dx * R[0] + dy * R[1] + dz * R[2], dx * U[0] + dy * U[1] + dz * U[2], dx * F[0] + dy * F[1] + dz * F[2]];
  const lightL = [_MW_SUN[0] * R[0] + _MW_SUN[1] * R[1] + _MW_SUN[2] * R[2], _MW_SUN[0] * U[0] + _MW_SUN[1] * U[1] + _MW_SUN[2] * U[2], _MW_SUN[0] * F[0] + _MW_SUN[1] * F[1] + _MW_SUN[2] * F[2]];
  const kx1 = 0.58 + 0.5 * Math.max(0, lightL[0]), kx0 = 0.58 + 0.5 * Math.max(0, -lightL[0]), ky1 = 0.58 + 0.5 * Math.max(0, lightL[1]), ky0 = 0.5;
  const kz1 = 0.58 + 0.5 * Math.max(0, lightL[2]), kz0 = 0.58 + 0.5 * Math.max(0, -lightL[2]);
  // 카메라 좌표 변환 행렬
  const rc = [CAM.r[0] * R[0] + CAM.r[1] * R[1] + CAM.r[2] * R[2], CAM.u[0] * R[0] + CAM.u[1] * R[1] + CAM.u[2] * R[2], CAM.f[0] * R[0] + CAM.f[1] * R[1] + CAM.f[2] * R[2]];
  const uc = [CAM.r[0] * U[0] + CAM.r[1] * U[1] + CAM.r[2] * U[2], CAM.u[0] * U[0] + CAM.u[1] * U[1] + CAM.u[2] * U[2], CAM.f[0] * U[0] + CAM.f[1] * U[1] + CAM.f[2] * U[2]];
  const fc = [CAM.r[0] * F[0] + CAM.r[1] * F[1] + CAM.r[2] * F[2], CAM.u[0] * F[0] + CAM.u[1] * F[1] + CAM.u[2] * F[2], CAM.f[0] * F[0] + CAM.f[1] * F[1] + CAM.f[2] * F[2]];
  const oc = _mwToCam(Ox, Oy, Oz);
  const L2C = (x, y, z) => [oc[0] + x * rc[0] + y * uc[0] + z * fc[0], oc[1] + x * rc[1] + y * uc[1] + z * fc[1], oc[2] + x * rc[2] + y * uc[2] + z * fc[2]];
  const polyL = (pts, col, seam) => {
    const cp = new Array(pts.length);
    for (let i = 0; i < pts.length; i++) cp[i] = L2C(pts[i][0], pts[i][1], pts[i][2]);
    _mwFillCam(ctx, cp, col, seam !== false);
  };
  const boxL = (x0, x1, y0, y1, z0, z1, col, kk) => {
    const m = kk || 1;
    if (camL[0] > x1) polyL([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], _mwSh(col, kx1 * m));
    if (camL[0] < x0) polyL([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], _mwSh(col, kx0 * m));
    if (camL[2] > z1) polyL([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], _mwSh(col, kz1 * m));
    if (camL[2] < z0) polyL([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], _mwSh(col, kz0 * m));
    if (camL[1] > y1) polyL([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], _mwSh(col, ky1 * m));
    else if (camL[1] < y0) polyL([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], _mwSh(col, ky0 * m));
  };
  const lowCam = camL[1] < deckY;   // 카메라가 갑판보다 낮으면 갑판 위 물체를 선체보다 먼저 그려 선체가 가리게 한다
  const soot = 1 - 0.22 * fire;
  const loop = _mwHullLoop(W, L, sty.hull), yTop = deckY - 2.5;
  const CL = sty.col || _MW_COL;   // 색표: 미국 항모는 자기 색표
  const deckPts = sty.deckPts ? sty.deckPts(W, L) : [[-W, -L], [W, -L], [W, L * 0.90], [W * 0.62, L], [-W * 0.62, L], [-W, L * 0.90]];
  const isDD = sty.plan === 'escort';
  const yDeck = isDD ? deckY : deckY - 1.6;

  const drawDeckObjects = () => {
    if (isDD) { _mwEscortTop(ctx, polyL, boxL, W, L, deckY, camL); return; }
    const pts = deckPts;
    // 갑판 윗면과 표식
    if (camL[1] > deckY) {
      polyL(pts.map((q) => [q[0], deckY, q[1]]), _mwSh(CL.deck, ky1 * soot), false);
      if (sty.us) _mwUsDeckMarks(polyL, W, L, deckY, ky1 * soot, pxLen, camL);
      else if (pxLen > 30) _mwDeckMarks(polyL, W, L, deckY, sty, ky1 * soot, pxLen);
      if (pxLen > 30) _mwHits(ctx, ship, t, polyL, deckY, sc, fire);
    }
    // 갑판 위 물체(섬·함재기·연돌 윗부분)는 먼 것부터
    const items = [];
    if (sty.us) {
      const I = WW2_US_DECK.island;
      items.push({ z: (I[2] + I[3]) / 2, x: (I[0] + I[1]) / 2, fn: () => _mwIslandUs(boxL, polyL, camL, deckY, sty) });
      if (o.deckCrew && pxLen > 160) _mwDeckCrew(items, polyL, boxL, camL, deckY, o.deckCrew);
    } else if (sty.island) items.push({ z: sty.plan === 'akagi' ? L * 0.14 : sty.plan === 'hiryu' ? L * 0.06 : -L * 0.05, x: sty.island * (W - 4 * sc), fn: () => _mwIsland(boxL, sty, W, L, deckY, sc) });
    if (pxLen > 120 && sty.planes) {
      for (const pl of _mwPlaneSpots(sty, W, L)) items.push({ z: pl[1], x: pl[0], fn: () => _mwPlane(polyL, boxL, pl[0], deckY, pl[1], camL) });
    }
    const cl = (it) => { const c = L2C(it.x, deckY, it.z); return c[2]; };
    items.sort((a, b) => cl(b) - cl(a));
    for (const it of items) it.fn();
  };
  const drawStarboardFunnels = () => { if (!isDD) _mwFunnels(boxL, sty, W, L, deckY, sc); };

  // 1) 카메라가 낮으면 갑판 위 물체를 먼저
  if (lowCam && pxLen > 12) drawDeckObjects();
  // 2) 반대쪽에 있는 우현 연돌은 선체 뒤
  const funnelBehind = sty.plan !== 'simple' && camL[0] < 0;
  if (funnelBehind && pxLen > 12) drawStarboardFunnels();
  // 3) 선체
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length];
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    let nx = b[1] - a[1], nz = -(b[0] - a[0]);
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    if (nx * (camL[0] - mx) + nz * (camL[2] - mz) <= 0) continue;
    const kk = 0.58 + 0.5 * Math.max(0, nx * lightL[0] + nz * lightL[2]) + 0.0;
    const at = (h, y) => { const f = y / yTop; return [h[0] + (h[2] - h[0]) * f, y, h[1] + (h[3] - h[1]) * f]; };
    const band = (y0, y1, col, m) => polyL([at(a, y0), at(b, y0), at(b, y1), at(a, y1)], _mwSh(col, kk * m));
    const yLo = -1.2, yMid = Math.min(9, yTop - 1);
    band(yLo, 1.8, CL.foul, 0.85);
    band(1.8, yMid, CL.hull, 1);
    if (yTop > yMid) {
      const openBow = sty.open && mz > L * 0.38 && pxLen > 20;
      if (openBow) {
        // 개방형 함수: 갑판 아래가 뚫려 어둡고, 기둥만 서 있다. 불이 나면 안쪽이 붉어진다
        const glow = fire > 0.3 ? _mwMixC(_MW_COL.dark, [190, 80, 24], Math.min(1, (fire - 0.3) * 1.2)) : _MW_COL.dark;
        polyL([at(a, yMid), at(b, yMid), at(b, yTop), at(a, yTop)], _mwRgb(glow));
        if (pxLen > 140) {
          const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]), np = Math.max(1, Math.round(segLen / 12));
          for (let m = 0; m <= np; m++) {
            const f = m / np, px = a[0] + (b[0] - a[0]) * f, pz = a[1] + (b[1] - a[1]) * f;
            boxL(px - 0.5, px + 0.5, yMid, yTop, pz - 0.5, pz + 0.5, _MW_COL.hull, 0.8);
          }
        }
      } else band(yMid, yTop, CL.hullTop, 1);
    }
  }
  // 갑판 옆면(비행갑판 두께)
  if (!isDD) {
    const pts = deckPts;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      let nx = b[1] - a[1], nz = -(b[0] - a[0]);
      if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
      const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      if (nx * (camL[0] - mx) + nz * (camL[2] - mz) <= 0) continue;
      polyL([[a[0], yDeck, a[1]], [b[0], yDeck, b[1]], [b[0], deckY, b[1]], [a[0], deckY, a[1]]], _mwSh(CL.deckSide, (0.58 + 0.5 * Math.max(0, nx * lightL[0] + nz * lightL[2]))));
    }
  } else {
    const top = loop.map((h) => [h[2], deckY, h[3]]);
    if (camL[1] > deckY) polyL(top, _mwSh(CL.deckSide, ky1 * 1.05), false);
  }
  // 4) 같은 쪽 연돌과 갑판 위 물체
  if (!funnelBehind && pxLen > 12) drawStarboardFunnels();
  if (!lowCam || pxLen <= 12) {
    if (pxLen > 12) drawDeckObjects();
    else { // 먼 단계: 갑판과 섬만
      polyL(deckPts.map((q) => [q[0], deckY, q[1]]), _mwSh(CL.deck, ky1), false);
      if (sty.us) _mwIslandUs(boxL, polyL, camL, deckY, sty);
      else if (sty.island) _mwIsland(boxL, sty, W, L, deckY, sc);
    }
  }
  // 5) 불 · 연기
  _mwFire(ctx, ship, t, W3, F, sh, ch, wind, L, W, deckY, fire, pxLen, sty, sc);
  ctx.restore();
}

// 함적: 선미에서 뒤로 퍼지는 흰 거품 띠와 양쪽 켈빈 파
function _mwWake(ctx, ship, W3, L, sh, ch, pxLen, t) {
  const sp = ship.speed || 0;
  if (sp < 0.8 && !(ship.sinkT > 0)) return;
  const Lw = _mwCl(sp * 26, 50, 560), x0 = ship.pos[0], z0 = ship.pos[2];
  const Wd = (ship.halfW || 15) * 0.86, y = 0.25;
  const bx = -sh, bz = -ch, sx = ch, sz = -sh;    // 뒤 방향, 오른쪽 방향
  const sX = x0 - sh * L * 0.99, sZ = z0 - ch * L * 0.99;   // 선미 중심
  const n = pxLen > 60 ? 14 : 6, Le = [], Re = [], Lc = [], Rc = [];
  for (let i = 0; i <= n; i++) {
    const d = Lw * i / n, wv = (Wd * 0.7 + d * 0.085) * (1 + 0.12 * Math.sin(i * 1.7 + t * 0.6)), cx = sX + bx * d, cz = sZ + bz * d, wc = wv * 0.38;
    Le.push([cx - sx * wv, y, cz - sz * wv]); Re.push([cx + sx * wv, y, cz + sz * wv]);
    Lc.push([cx - sx * wc, y + 0.02, cz - sz * wc]); Rc.push([cx + sx * wc, y + 0.02, cz + sz * wc]);
  }
  // 겹친 띠 세 장으로 뒤로 갈수록 옅어지게 한다(조각 이음매가 생기지 않는다)
  for (const [fr, al] of [[1, 0.2], [0.72, 0.2], [0.42, 0.24]]) {
    const m = Math.max(2, Math.round(n * fr));
    _mwPolyW(ctx, Le.slice(0, m + 1).concat(Re.slice(0, m + 1).reverse()), 'rgba(234,246,251,' + al + ')', false);
  }
  _mwPolyW(ctx, Lc.slice(0, Math.round(n * 0.8) + 1).concat(Rc.slice(0, Math.round(n * 0.8) + 1).reverse()), 'rgba(110,172,196,0.22)', false);  // 켈빈 파(양쪽으로 벌어지는 줄)
  if (pxLen > 14) {
    for (const sgn of [-1, 1]) {
      const a = [sX + sx * sgn * Wd * 0.8, y, sZ + sz * sgn * Wd * 0.8];
      const len = Lw * 1.15, ang = 0.34;
      const b = [a[0] + (bx * Math.cos(ang) + sx * sgn * Math.sin(ang)) * len, y, a[2] + (bz * Math.cos(ang) + sz * sgn * Math.sin(ang)) * len];
      const wv = 1.8, px = -(b[2] - a[2]), pz = b[0] - a[0], pl = Math.hypot(px, pz) || 1;
      _mwPolyW(ctx, [[a[0] - px / pl * 0.6, y, a[2] - pz / pl * 0.6], [a[0] + px / pl * 0.6, y, a[2] + pz / pl * 0.6], [b[0] + px / pl * wv, y, b[2] + pz / pl * wv], [b[0] - px / pl * wv, y, b[2] - pz / pl * wv]], 'rgba(230,243,249,0.30)', true);
    }
    // 함수 파도
    const fx = x0 + sh * L * 0.98, fz = z0 + ch * L * 0.98;
    for (const sgn of [-1, 1]) {
      _mwPolyW(ctx, [[fx, y + 0.05, fz], [fx + sx * sgn * Wd * 0.9 - sh * 6, y + 0.05, fz + sz * sgn * Wd * 0.9 - ch * 6], [fx + sx * sgn * Wd * 0.95 - sh * 34, y + 0.05, fz + sz * sgn * Wd * 0.95 - ch * 34], [fx - sh * 16, y + 0.05, fz - ch * 16]], 'rgba(240,248,252,0.55)', true);
    }
  }
}
function _mwSinkFoam(ctx, ship, L, W, k) {
  const x = ship.pos[0], z = ship.pos[2];
  _mwPolyW(ctx, _mwRingPts(x, 0.18, z, L * (0.5 + 0.7 * k), 20, 0.3), 'rgba(22,22,24,' + (0.3 * k).toFixed(3) + ')', false);
  _mwPolyW(ctx, _mwRingPts(x, 0.22, z, L * (0.35 + 0.5 * k), 20, 0), 'rgba(235,245,250,' + (0.32 * k).toFixed(3) + ')', false);
}
// 갑판 표식: 중심선, 승강기, 붉은 원(일장). 욱일 무늬 없음
function _mwDeckMarks(polyL, W, L, deckY, sty, kk, pxLen) {
  const y = deckY + 0.05, white = 'rgba(232,230,218,0.78)';
  const line = (x0, z0, x1, z1, w, col) => polyL([[x0 - w, y, z0], [x0 + w, y, z0], [x1 + w, y, z1], [x1 - w, y, z1]], col, false);
  line(0, -L * 0.95, 0, L * 0.92, 0.3, white);
  line(-W + 0.6, -L * 0.9, -W + 0.6, L * 0.88, 0.22, 'rgba(232,230,218,0.55)');
  line(W - 0.6, -L * 0.9, W - 0.6, L * 0.88, 0.22, 'rgba(232,230,218,0.55)');
  const lift = (zc, hw, hl) => { polyL([[-hw, y, zc - hl], [hw, y, zc - hl], [hw, y, zc + hl], [-hw, y, zc + hl]], _mwSh(_mwC(58, 54, 46), kk), false); };
  const hw = Math.min(6.5, W * 0.4), hl = Math.min(6.8, W * 0.44);
  lift(L * 0.36, hw, hl); if (sty.plan === 'akagi' || sty.plan === 'hiryu' || sty.plan === 'simple') lift(-L * 0.30, hw, hl);
  // 가로 착함 줄(방책)
  if (pxLen > 90) for (let m = 0; m < 6; m++) line(0, -L * 0.30 - m * 3 - 16, 0, -L * 0.30 - m * 3 - 16.3, W * 0.85, 'rgba(210,200,170,0.22)');
  // 붉은 원: 함수 쪽 갑판 중앙
  polyL(_mwRingPts(0, y + 0.01, L * 0.66, Math.min(W * 0.34, 5.6), 16, 0).map((p) => [p[0], p[1], p[2]]), 'rgba(188,30,34,0.94)', false);
  polyL(_mwRingPts(0, y + 0.01, -L * 0.93, Math.min(W * 0.2, 3.2), 12, 0).map((p) => [p[0], p[1], p[2]]), 'rgba(188,30,34,0.85)', false);
}
function _mwPlaneSpots(sty, W, L) {
  const out = [], n = sty.planes, cols = [W * 0.55, W * 0.05, -W * 0.45];
  for (let i = 0; i < n; i++) out.push([cols[i % 3] + (sty.island < 0 ? 0 : -W * 0.1), -L * 0.92 + Math.floor(i / 3) * L * 0.16 + (i % 3) * L * 0.035]);
  return out;
}
function _mwPlane(polyL, boxL, x, y, z, camL) {
  const by = y + 0.08;
  boxL(x - 6, x + 6, by + 0.55, by + 0.85, z - 0.8, z + 1.9, _MW_COL.plane, 1);
  boxL(x - 2, x + 2, by + 0.9, by + 1.1, z - 4.6, z - 3.3, _MW_COL.plane, 1);
  boxL(x - 0.55, x + 0.55, by + 0.3, by + 1.7, z - 4.6, z + 3.0, _MW_COL.planeTop, 1);
  boxL(x - 0.55, x + 0.55, by + 0.3, by + 1.7, z + 3.0, z + 3.9, _MW_COL.cowl, 1);
  boxL(x - 0.08, x + 0.08, by + 1.0, by + 2.9, z - 4.6, z - 3.0, _MW_COL.plane, 0.9);
  if (camL[1] > by + 0.85) for (const s of [-1, 1]) polyL(_mwRingPts(x + s * 3.7, by + 0.87, z + 0.55, 0.8, 8, 0), 'rgba(190,34,36,0.95)', false);
}
function _mwIsland(boxL, sty, W, L, deckY, sc) {
  const s = sty.island, zc = sty.plan === 'akagi' ? L * 0.14 : sty.plan === 'hiryu' ? L * 0.06 : -L * 0.05;
  const xe = s * (W + 0.8 * sc), xi = s * (W - 8 * sc), xa = Math.min(xe, xi), xb = Math.max(xe, xi);   // 갑판 가장자리에 걸친 토대
  boxL(xa, xb, deckY, deckY + 5.5 * sc, zc - 12 * sc, zc + 11 * sc, _MW_COL.island, 1);
  const ua = s * (W - 7 * sc), ub = s * (W - 0.5 * sc), ya = Math.min(ua, ub), yb = Math.max(ua, ub);
  boxL(ya, yb, deckY + 5.5 * sc, deckY + 11.5 * sc, zc - 3 * sc, zc + 9.5 * sc, _MW_COL.islandTop, 1);
  boxL(ya + 0.6, yb - 0.6, deckY + 11.5 * sc, deckY + 14 * sc, zc + 2 * sc, zc + 8 * sc, _MW_COL.island, 0.95);
  const mx = s * (W - 3.5 * sc);
  boxL(mx - 0.35, mx + 0.35, deckY + 14 * sc, deckY + 24 * sc, zc + 4 * sc, zc + 4.7 * sc, _MW_COL.mast, 1);
  boxL(mx - 2.4 * sc, mx + 2.4 * sc, deckY + 20.5 * sc, deckY + 20.9 * sc, zc + 3.8 * sc, zc + 4.9 * sc, _MW_COL.mast, 1);
  if (sty.plan === 'simple') boxL(xa + 0.5, xb - 0.5, deckY + 5.5 * sc, deckY + 13 * sc, zc - 11 * sc, zc - 3.5 * sc, _MW_COL.funnel, 1);   // 단순형은 연돌을 섬에 붙인다
}
// ---------- 미국 항모 부품 ----------
const _MW_SBD = { top: _mwC(74, 94, 118), belly: _mwC(168, 174, 176), glass: _mwC(96, 140, 168), tire: _mwC(24, 24, 26), metal: _mwC(110, 114, 120), cowl: _mwC(40, 44, 50) };
const _MW_CREW = {
  red: _mwC(176, 48, 44), blue: _mwC(60, 84, 130), yellow: _mwC(214, 184, 60), green: _mwC(60, 120, 70), white: _mwC(222, 222, 214),
  pants: _mwC(96, 90, 70), skin: _mwC(186, 148, 112), cart: _mwC(70, 72, 70), bomb: _mwC(66, 70, 56),
};
// 비행갑판 표식 (미국): 나무판 이음매, 승강기 3기, 제동 와이어, 사출기 홈, 중심선. 모두 갑판 위 0.04m 에 붙은 평면이다
function _mwUsDeckMarks(polyL, W, L, deckY, kk, pxLen, camL) {
  const y = deckY + 0.04, D = WW2_US_DECK, zEnd = L * 0.80;
  const quad = (x0, x1, z0, z1, col) => polyL([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], col, false);
  // 나무판: 길이 방향 이음매는 멀리서도(1.3m 간격), 가로 이음매는 카메라 곁(앞 70m · 뒤 40m)에서만
  if (pxLen > 110) {
    const n = 20, dx = 2 * W / n;
    for (let i = 1; i < n; i++) quad(-W + i * dx - 0.025, -W + i * dx + 0.025, -L, zEnd, 'rgba(38,26,14,0.30)');
    const dh = camL[1] - deckY;
    if (pxLen > 200 && dh < 150 && Math.abs(camL[0]) < W + 80) {
      const za = Math.max(-L, camL[2] - 40), zb = Math.min(zEnd, camL[2] + 70);
      for (let i = 0; i < n; i++) {
        const off = (i * 2.13) % 6.1, x0 = -W + i * dx;
        for (let z = Math.ceil((za - off) / 6.1) * 6.1 + off; z < zb; z += 6.1) quad(x0, x0 + dx, z - 0.02, z + 0.02, 'rgba(38,26,14,0.34)');
      }
    }
  }
  quad(-0.12, 0.12, -L * 0.97, zEnd, 'rgba(232,230,218,0.62)');   // 중심선
  for (const sx of [-1, 1]) quad(sx * (W - 0.55) - 0.05, sx * (W - 0.55) + 0.05, -L * 0.97, zEnd, 'rgba(232,230,218,0.40)');
  // 승강기 3기 (중심선, 15 x 13m): 판이 갑판보다 어둡고 테두리가 검다
  for (const zc of D.elevators) {
    quad(-D.elevHW, D.elevHW, zc - D.elevHL, zc + D.elevHL, _mwSh(_mwC(84, 66, 46), kk));
    if (pxLen > 90) {
      const b = 0.14, c = 'rgba(16,14,12,0.82)';
      quad(-D.elevHW, D.elevHW, zc - D.elevHL, zc - D.elevHL + b, c); quad(-D.elevHW, D.elevHW, zc + D.elevHL - b, zc + D.elevHL, c);
      quad(-D.elevHW, -D.elevHW + b, zc - D.elevHL, zc + D.elevHL, c); quad(D.elevHW - b, D.elevHW, zc - D.elevHL, zc + D.elevHL, c);
    }
  }
  // 사출기 홈 둘 (선수 쪽)
  for (const sx of [-3.0, 3.0]) quad(sx - 0.07, sx + 0.07, L * 0.30, zEnd, 'rgba(18,16,14,0.85)');
  // 제동 와이어: 갑판 폭을 가로지르는 가는 강선. 양 끝에 도르래 홈
  for (const z of WW2_DECK_WIRES) {
    quad(-W + 0.6, W - 0.6, z - 0.045, z + 0.045, 'rgb(34,32,30)');
    if (pxLen > 300) for (const sx of [-1, 1]) quad(sx * (W - 0.9) - 0.3, sx * (W - 0.9) + 0.3, z - 0.3, z + 0.3, 'rgba(14,12,10,0.8)');
  }
}
// 섬(우현 함교 + 연돌 + 삼각 돛대). 상자 [x0,x1,z0,z1] = WW2_US_DECK.island, 높이 island[4] 가 연돌 꼭대기 (충돌용 상자와 같다)
function _mwIslandUs(boxL, polyL, camL, deckY, sty) {
  const I = WW2_US_DECK.island, x0 = I[0], x1 = I[1], z0 = I[2], z1 = I[3], H = I[4], c = sty.col;
  boxL(x0, x1, deckY, deckY + 4.5, z0, z1, c.island, 1);                                        // 토대 (갑판 가장자리 밖으로 1.3m 튀어나온다)
  boxL(x0 + 0.7, x1 - 0.3, deckY + 4.5, deckY + 8.0, z0 + 9, z1 - 1, c.islandTop, 1);           // 함교 1층
  boxL(x0 + 1.1, x1 - 0.7, deckY + 8.0, deckY + 11.0, z0 + 14, z1 - 2, c.island, 0.96);         // 함교 2층
  boxL(x0 + 0.6, x1 - 0.4, deckY + 4.5, deckY + H, z0 + 0.2, z0 + 11, c.funnel, 1);             // 연돌 (섬 뒤쪽)
  boxL(x0 + 0.6, x1 - 0.4, deckY + H - 1.6, deckY + H, z0 + 0.2, z0 + 11, c.black, 1);          // 연돌 검은 윗띠
  boxL(x0 + 1.6, x1 - 1.8, deckY + 11.0, deckY + 12.2, z1 - 6, z1 - 3.6, c.mast, 1);            // 사격지휘장치
  const xm = (x0 + x1) / 2, zm = z0 + 20;
  boxL(xm - 0.35, xm + 0.35, deckY + 11.0, deckY + 26.0, zm - 0.35, zm + 0.35, c.mast, 1);       // 돛대
  boxL(xm - 2.4, xm + 2.4, deckY + 21.0, deckY + 21.4, zm - 0.3, zm + 0.3, c.mast, 1);           // 가로대
  boxL(xm - 2.2, xm + 2.2, deckY + 24.4, deckY + 26.7, zm - 0.55, zm - 0.25, c.mast, 0.9);       // CXAM 레이더 안테나 (격자)
  if (camL[0] > x1 + 0.03 && sty.num) _mwNumeral(polyL, sty.num, x1 + 0.03, deckY + 1.0, z0 + 16, 2.6);
}
// 섬 옆면의 함번(흰 7획 숫자). 우현(+x)에서 배를 보면 선수가 화면 오른쪽이므로 화면 오른쪽 = +z
function _mwNumeral(polyL, ch, x, y0, zc, h) {
  const w = 0.55 * h, th = 0.16 * h, hw = w / 2;
  const SEG = { a: [-hw, hw, h - th, h], g: [-hw, hw, h / 2 - th / 2, h / 2 + th / 2], d: [-hw, hw, 0, th], f: [-hw, -hw + th, h / 2, h], b: [hw - th, hw, h / 2, h], e: [-hw, -hw + th, 0, h / 2], c: [hw - th, hw, 0, h / 2] };
  const on = ch === '5' ? 'afgcd' : ch === '6' ? 'afgecd' : '';
  for (const k of on) {
    const [u0, u1, v0, v1] = SEG[k];
    polyL([[x, y0 + v0, zc + u0], [x, y0 + v0, zc + u1], [x, y0 + v1, zc + u1], [x, y0 + v1, zc + u0]], 'rgb(230,228,216)', false);
  }
}
// 갑판 위 재정비 장면: opt.deckCrew = { at:[x,z] 장면 중심(함선 로컬), t 애니메이션 시각(초) }.
// 주기한 SBD 2기(하나는 선수 쪽, 하나는 선미 쪽을 보고 서 있다), 폭탄 수레(1,000lb 실은), 작업 인원. 중심이 섬(x > 8.5, z 2~30)에 겹치지 않게 골라야 한다
function _mwDeckCrew(items, polyL, boxL, camL, deckY, crew) {
  const ax = crew.at ? crew.at[0] : 0, az = crew.at ? crew.at[1] : 0, t = crew.t || 0;
  const push = (x, z, fn) => items.push({ x: ax + x, z: az + z, fn });
  push(-4.0, 2.0, () => _mwSbdParked(polyL, boxL, camL, ax - 4.0, deckY, az + 2.0, false));
  push(4.5, -16.0, () => _mwSbdParked(polyL, boxL, camL, ax + 4.5, deckY, az - 16.0, true));
  // 폭탄 수레: 첫 기 옆에서 천천히 오간다
  const cz = -1.0 + 1.2 * Math.sin(t * 0.3), cx = 2.4;
  push(cx, cz, () => {
    const x = ax + cx, z = az + cz;
    for (const wx of [-0.62, 0.62]) for (const wz of [-0.9, 0.9]) boxL(x + wx - 0.05, x + wx + 0.05, deckY, deckY + 0.42, z + wz - 0.22, z + wz + 0.22, _MW_SBD.tire, 1);
    boxL(x - 0.55, x + 0.55, deckY + 0.32, deckY + 0.50, z - 1.3, z + 1.3, _MW_CREW.cart, 1);
    boxL(x - 0.21, x + 0.21, deckY + 0.50, deckY + 0.92, z - 0.78, z + 0.78, _MW_CREW.bomb, 1);
  });
  // 인원 [x, z, 옷, 위상, 웅크림]
  const P = [[1.2, cz - 1.6, 'red', 0, 1], [1.2, cz + 1.6, 'red', 1.7, 1], [-9.0, 1.0, 'blue', 0.6, 0], [-4.0, 9.2, 'yellow', 2.2, 0],
    [3.0, -11.5, 'blue', 1.1, 0], [10.0, -18.0, 'green', 0.3, 0], [-2.0, -8.0, 'white', 2.9, 0]];
  for (const [px, pz, col, ph, crouch] of P) {
    const sway = Math.sin(t * 1.3 + ph) * 0.35, k = 1 - (crouch ? 0.22 * (0.5 + 0.5 * Math.sin(t * 0.9 + ph)) : 0);
    push(px, pz + sway, () => _mwCrewFig(boxL, ax + px, deckY, az + pz + sway, _MW_CREW[col], k));
  }
}
// 사람 하나(상자 다섯): 바지 · 상의 · 머리 · 모자. k = 키 배율(웅크리면 작다)
function _mwCrewFig(boxL, x, y, z, jersey, k) {
  boxL(x - 0.17, x + 0.17, y, y + 0.82 * k, z - 0.10, z + 0.10, _MW_CREW.pants, 1);
  boxL(x - 0.22, x + 0.22, y + 0.82 * k, y + 1.42 * k, z - 0.13, z + 0.13, jersey, 1);
  boxL(x - 0.09, x + 0.09, y + 1.42 * k, y + 1.62 * k, z - 0.09, z + 0.09, _MW_CREW.skin, 1);
  boxL(x - 0.11, x + 0.11, y + 1.62 * k, y + 1.74 * k, z - 0.11, z + 0.11, jersey, 0.9);
}
// 갑판에 선 SBD-3 (상자 약 20개). 바퀴 바닥이 갑판에 닿는다(모델 중심 높이 2.0m). fl 이 참이면 기수가 -z
function _mwSbdParked(polyL, boxL, camL, x, deckY, z, fl) {
  const s = fl ? -1 : 1, yc = deckY + 2.0, C = _MW_SBD;
  const B = (x0, x1, y0, y1, z0, z1, col, kk) => { const a = z + s * z0, b = z + s * z1; boxL(x + x0, x + x1, yc + y0, yc + y1, Math.min(a, b), Math.max(a, b), col, kk || 1); };
  // 바퀴 · 받침다리 (좌우)
  for (const sx of [-1, 1]) {
    const cx = sx * 1.55;
    B(cx - 0.12, cx + 0.12, -2.0, -1.24, 0.17, 0.93, C.tire); B(cx - 0.05, cx + 0.05, -1.24, -0.55, 0.42, 0.68, C.metal);
  }
  B(-0.05, 0.05, -2.0, -0.05, -5.42, -5.20, C.metal);   // 꼬리바퀴 (지상에 서 있으므로 갑판까지 내려온다)
  // 날개: 멀리 있는 쪽 반쪽 → 동체 → 가까운 쪽 반쪽 (카메라 기준)
  const nearSide = (camL[0] - x) >= 0 ? 1 : -1;
  const wing = (sx) => {
    B(sx > 0 ? 0.62 : -2.2, sx > 0 ? 2.2 : -0.62, -0.66, -0.18, -1.9, 1.25, C.top, 1);
    B(sx > 0 ? 2.2 : -4.0, sx > 0 ? 4.0 : -2.2, -0.52, -0.26, -1.5, 0.95, C.top, 1);
    B(sx > 0 ? 4.0 : -6.33, sx > 0 ? 6.33 : -4.0, -0.48, -0.30, -0.7, 0.55, C.top, 1);
  };
  wing(-nearSide);
  B(-0.40, 0.40, -0.20, 0.50, -5.95, -3.0, C.top, 1);                 // 뒷동체
  B(-0.62, 0.62, -0.66, 0.75, -3.0, 2.0, C.top, 1);                   // 동체
  B(-0.62, 0.62, -0.68, -0.40, -3.0, 2.0, C.belly, 1);                // 배 쪽 밝은 띠
  B(-0.72, 0.72, -0.72, 0.72, 2.0, 3.5, C.cowl, 1);                   // 성형 엔진 카울
  B(-0.30, 0.30, 0.75, 1.20, -2.25, 1.45, C.glass, 1);                // 온실 캐노피
  wing(nearSide);
  B(-2.55, 2.55, 0.05, 0.25, -5.45, -4.55, C.top, 1);                 // 수평 꼬리
  B(-0.06, 0.06, 0.25, 2.0, -5.5, -4.05, C.top, 1);                   // 수직 꼬리
  // 표식: 날개 윗면의 파란 원(흰 별 자리는 작은 원으로 줄여 나타낸다)
  if (camL[1] > yc - 0.2) for (const sx of [-1, 1]) {
    const cz = z - s * 0.2, ty = yc - 0.26 + 0.02;
    polyL(_mwRingPts(x + sx * 4.35, ty, cz, 0.66, 10, 0), 'rgb(28,48,112)', false);
    polyL(_mwRingPts(x + sx * 4.35, ty + 0.01, cz, 0.30, 8, 0), 'rgb(236,236,236)', false);
  }
}

// 우현 연돌: 아카기는 아래로 꺾인 연돌과 직립 연돌, 히류는 꺾인 연돌 하나
function _mwFunnels(boxL, sty, W, L, deckY, sc) {
  if (sty.plan === 'akagi') {
    const zf = -L * 0.06, zb = -L * 0.40;
    boxL(W - 1.2, W + 4.6 * sc, deckY - 5.4 * sc, deckY - 1.8, zf - 6.5 * sc, zf + 6.5 * sc, _MW_COL.funnel, 1);
    boxL(W + 1.8 * sc, W + 4.6 * sc, deckY - 13.5 * sc, deckY - 5.4 * sc, zf - 6.5 * sc, zf + 6.5 * sc, _MW_COL.funnel, 1);
    boxL(W - 2, W + 2.6 * sc, deckY - 2, deckY + 2.2, zb - 4 * sc, zb + 4 * sc, _MW_COL.funnel, 1);
  } else if (sty.plan === 'hiryu') {
    const zf = L * 0.02;
    boxL(W - 1.2, W + 4 * sc, deckY - 5 * sc, deckY - 1.8, zf - 5.5 * sc, zf + 5.5 * sc, _MW_COL.funnel, 1);
    boxL(W + 1.5 * sc, W + 4 * sc, deckY - 12 * sc, deckY - 5, zf - 5.5 * sc, zf + 5.5 * sc, _MW_COL.funnel, 1);
  }
}
// 호위함 상부 구조
function _mwEscortTop(ctx, polyL, boxL, W, L, deckY, camL) {
  const yb = deckY;
  boxL(-W * 0.34, W * 0.34, yb, yb + 5, L * 0.18, L * 0.42, _MW_COL.island, 1);
  boxL(-W * 0.24, W * 0.24, yb + 5, yb + 9, L * 0.22, L * 0.38, _MW_COL.islandTop, 1);
  boxL(-0.35, 0.35, yb + 9, yb + 19, L * 0.30, L * 0.30 + 0.7, _MW_COL.mast, 1);
  for (const z of [-L * 0.02, -L * 0.2]) boxL(-W * 0.18, W * 0.18, yb, yb + 7, z - 3, z + 3, _MW_COL.funnel, 1);
  for (const z of [L * 0.62, L * 0.5, -L * 0.52, -L * 0.66]) boxL(-W * 0.3, W * 0.3, yb, yb + 3, z - 3, z + 3, _MW_COL.gun, 1);
  boxL(-0.3, 0.3, yb + 3, yb + 3.4, L * 0.62, L * 0.62 + 7, _MW_COL.mast, 1);
}
// 명중 흔적: 찢어진 갑판과 새까맣게 탄 자국
function _mwHits(ctx, ship, t, polyL, deckY, sc, fire) {
  const hits = ship.hits;
  if (!hits || !hits.length) return;
  const y = deckY + 0.1;
  for (let i = Math.max(0, hits.length - 8); i < hits.length; i++) {
    const h = hits[i]; if (!h || !h.local) continue;
    const x = h.local[0], z = h.local[1], rr = 4.6 * (0.8 + 0.4 * _mwH(x, z)) * Math.max(0.7, sc);
    const age = h.t === undefined ? 40 : Math.max(0, t - h.t);
    const jag = (n, r, yy) => { const p = []; for (let m = 0; m < n; m++) { const a = m / n * 6.2832, q = r * (0.68 + 0.5 * _mwH(x + m, z + i)); p.push([x + Math.cos(a) * q, yy, z + Math.sin(a) * q * 1.15]); } return p; };
    polyL(jag(11, rr * 1.7, y), 'rgba(24,20,17,0.78)', false);
    polyL(jag(10, rr, y + 0.03), 'rgb(14,12,11)', false);
    const fh = _mwCl(Math.max(fire * 0.9, 0.55 * Math.exp(-age / 45)), 0, 1);
    if (fh > 0.1) {
      const fl = 0.8 + 0.2 * Math.sin(t * 17 + i * 3.1);
      polyL(jag(9, rr * 0.62, y + 0.06), 'rgba(255,' + (96 + 70 * fl | 0) + ',18,' + (0.55 + 0.4 * fh).toFixed(2) + ')', false);
    }
  }
}
// 화염 혀와 검은 연기 기둥. 배가 움직이므로 옛 연기는 옛 위치에 남아 뒤로 기울어 흐른다
function _mwFire(ctx, ship, t, W3, F, sh, ch, wind, L, W, deckY, fire, pxLen, sty, sc) {
  const src = [];
  const hits = ship.hits || [];
  for (let i = Math.max(0, hits.length - 8); i < hits.length; i++) {
    const h = hits[i]; if (!h || !h.local) continue;
    const age = h.t === undefined ? 40 : Math.max(0, t - h.t);
    const fh = _mwCl(Math.max(fire * 0.9, 0.55 * Math.exp(-age / 45)), 0, 1);
    if (fh > 0.06) src.push({ x: h.local[0], z: h.local[1], fh, ramp: _mwCl(age / 5, 0.2, 1), seed: i });
  }
  if (fire > 0.08) src.push({ x: 0, z: L * 0.08, fh: fire, ramp: 1, seed: 17, main: true });
  if (!src.length) return;
  if (pxLen < 24) { _mwPlumeFar(ctx, ship, W3, L, Math.max(fire, 0.4), sh, ch, wind, deckY); return; }
  const puffs = [], speed = ship.speed || 0, T = 30;
  for (const s of src) {
    const base = W3(s.x, deckY, s.z);
    const n = Math.min(30, Math.round((s.main ? 22 : 12) + 14 * s.fh));
    const H = (s.main ? 380 : 260) + 620 * s.fh;
    for (let m = 0; m < n; m++) {
      const ph = (t / T * (0.7 + 0.5 * s.fh) + m / n + _mwH(s.seed, 1.3)) % 1, age = ph * T;
      const x = base[0] - sh * speed * age + wind[0] * 6.5 * age + (_mwH(m, s.seed) - 0.5) * 6 * ph;
      const z = base[2] - ch * speed * age + wind[1] * 6.5 * age + (_mwH(s.seed, m) - 0.5) * 6 * ph;
      const y = base[1] + 3 + H * Math.pow(ph, 0.85);
      puffs.push({ x, y, z, r: ((s.main ? 17 : 9) + 50 * Math.pow(ph, 0.75) * (0.5 + s.fh)) * s.ramp, a: 0.86 * s.ramp * Math.pow(1 - ph, 0.8) * Math.min(1, ph * 9 + 0.4), ph, d: 0 });
    }
    // 화염 혀
    if (pxLen > 55 && !s.main) {
      const nf = 1 + Math.round(2 * s.fh);
      for (let m = 0; m < nf; m++) {
        const fx = s.x + (_mwH(s.seed, m + 3) - 0.5) * 7, fz = s.z + (_mwH(m, s.seed + 5) - 0.5) * 7, p = W3(fx, deckY, fz);
        puffs.push({ flame: true, x: p[0], y: p[1], z: p[2], h: (5 + 9 * s.fh) * (0.75 + 0.35 * Math.sin(t * 13 + m * 2.1 + s.seed)), w: 2.6 + 3.2 * s.fh, seed: m + s.seed * 3, d: 0 });
      }
    }
  }
  // 연돌 연기(항주 중)
  if (speed > 3 && pxLen > 70 && sty.plan === 'akagi') {
    const fp = W3(W + 3 * sc, deckY - 12 * sc, -L * 0.06);
    for (let m = 0; m < 6; m++) {
      const ph = (t / 8 + m / 6) % 1, age = ph * 8;
      puffs.push({ x: fp[0] - sh * speed * age + wind[0] * 2 * age, y: fp[1] + 1.5 + ph * 14, z: fp[2] - ch * speed * age + wind[1] * 2 * age, r: 1.8 + 7 * ph, a: 0.38 * (1 - ph), ph, gray: true, d: 0 });
    }
  }
  if (speed > 3 && pxLen > 70 && sty.plan === 'us') {   // 미국 항모: 섬에 붙은 연돌(후부) 위에서 옅은 연기
    const I = WW2_US_DECK.island, fp = W3((I[0] + I[1]) / 2, deckY + I[4], I[2] + 5);
    for (let m = 0; m < 6; m++) {
      const ph = (t / 8 + m / 6) % 1, age = ph * 8;
      puffs.push({ x: fp[0] - sh * speed * age + wind[0] * 2 * age, y: fp[1] + 1.2 + ph * 13, z: fp[2] - ch * speed * age + wind[1] * 2 * age, r: 1.6 + 6 * ph, a: 0.34 * (1 - ph), ph, gray: true, d: 0 });
    }
  }
  for (const p of puffs) p.d = _mwToCam(p.x, p.y, p.z)[2];
  puffs.sort((a, b) => b.d - a.d);
  ctx.save();
  for (const p of puffs) {
    if (p.d < 2) continue;
    if (p.flame) { _mwFlame(ctx, p, t); continue; }
    ctx.globalAlpha = p.a;
    _mwDisc(ctx, p.x, p.y, p.z, p.r, p.gray ? 'rgb(120,120,122)' : (p.ph > 0.55 ? 'rgb(46,45,46)' : 'rgb(16,15,16)'));
  }
  ctx.restore();
}
function _mwFlame(ctx, p, t) {
  const c = _mwToCam(p.x, p.y, p.z);
  if (c[2] < 3) return;
  const k = FOCAL / c[2], sx = VW / 2 + c[0] * k, sy = VH / 2 - c[1] * k, h = p.h * k, w = p.w * k;
  if (h < 2 || sx < -w || sx > VW + w || sy < -h || sy > VH + h) return;
  const sw = Math.sin(t * 9 + p.seed * 2.7) * w * 0.35;
  const tongue = (hh, ww, col) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(sx - ww, sy);
    ctx.quadraticCurveTo(sx - ww * 0.9 + sw * 0.3, sy - hh * 0.55, sx + sw, sy - hh);
    ctx.quadraticCurveTo(sx + ww * 0.9 + sw * 0.3, sy - hh * 0.55, sx + ww, sy); ctx.closePath(); ctx.fill();
  };
  ctx.globalAlpha = 0.9;
  tongue(h, w, 'rgb(214,64,18)'); tongue(h * 0.74, w * 0.66, 'rgb(255,140,32)'); tongue(h * 0.46, w * 0.36, 'rgb(255,226,120)');
}
// 멀리서 보는 연기 기둥: 밑변에서 위로 넓어지는 반투명 사다리꼴
function _mwPlumeFar(ctx, ship, W3, L, fire, sh, ch, wind, deckY) {
  const f = _mwCl(fire, 0, 1), hits = ship.hits ? ship.hits.length : 0;
  if (f < 0.08 && !hits) return;
  const s = Math.max(f, hits ? 0.4 : 0), H = 350 + 900 * s, speed = ship.speed || 0, T = 40;
  const b = W3(0, deckY, 0), lx = -sh * speed * T * 0.6 + wind[0] * 6 * T * 0.6, lz = -ch * speed * T * 0.6 + wind[1] * 6 * T * 0.6;
  const w0 = (ship.halfW || 15) * 0.7, w1 = 40 + 140 * s, px = ch, pz = -sh;
  const top = [b[0] + lx, b[1] + H, b[2] + lz];
  _mwPolyW(ctx, [[b[0] - px * w0, b[1], b[2] - pz * w0], [b[0] + px * w0, b[1], b[2] + pz * w0], [top[0] + px * w1, top[1], top[2] + pz * w1], [top[0] - px * w1, top[1], top[2] - pz * w1]], 'rgba(26,26,28,' + (0.5 * Math.min(1, s + 0.2)).toFixed(2) + ')', false);
}

// ---------- 대공포 ----------
function ww2DrawFlak(ctx, flakList, t) {
  if (!flakList || !flakList.length) return;
  const list = [];
  for (const f of flakList) {
    if (!f || !f.pos) continue;
    const c = _mwToCam(f.pos[0], f.pos[1], f.pos[2]);
    if (c[2] < 1) continue;
    list.push({ f, c, d: c[2] });
  }
  list.sort((a, b) => a.d - b.d);      // 가까운 60 발만
  if (list.length > 60) list.length = 60;
  list.reverse();
  ctx.save();
  for (const { f, c } of list) {
    const age = f.t || 0, heavy = f.kind !== 'light', life = heavy ? 6.5 : 2.4;
    if (age < 0 || age > life) continue;
    const x = f.pos[0], y = f.pos[1], z = f.pos[2], s = _mwH(x * 0.13, z * 0.21 + y * 0.05);
    const Rb = heavy ? 5 + 8 * (1 - Math.exp(-age * 7)) + age * 0.7 : 1.4 + 2.2 * (1 - Math.exp(-age * 9)) + age * 0.3;
    const a = 0.9 * (1 - age / life), k = FOCAL / c[2], sr = Rb * k;
    // 예광(light): from/vel 방향으로 짧은 줄
    if (!heavy && age < 0.35) {
      let dir = f.from ? V.norm(V.sub(f.pos, f.from)) : f.vel ? V.norm(f.vel) : [0, 1, 0];
      const len = f.from ? Math.min(V.dist(f.pos, f.from), 260) : 90, e = 1 - age / 0.35;
      ctx.globalAlpha = e;
      _mwLine(ctx, [x - dir[0] * len, y - dir[1] * len, z - dir[2] * len], [x, y, z], 'rgb(255,214,110)', clamp(0.5 * k, 1.2, 5));   // 카메라 바로 옆에서 터진 예광이 화면을 가로지르는 띠가 되지 않게 굵기를 묶는다
    }
    if (sr < 1.6) { ctx.globalAlpha = a; ctx.fillStyle = 'rgb(28,26,26)'; ctx.fillRect(VW / 2 + c[0] * k - 1, VH / 2 - c[1] * k - 1, 2, 2); continue; }
    if (age < (heavy ? 0.09 : 0.05)) _mwDisc(ctx, x, y, z, Rb * 1.5 + 2, 'rgb(255,214,120)', 0.95);
    if (sr < 6) { _mwDisc(ctx, x, y, z, Rb, 'rgb(24,22,22)', a); continue; }
    // 덩어리 5 개 + 위쪽 옅은 면
    for (let m = 0; m < 5; m++) {
      const ang = (s + m * 0.37) * 6.28, off = Rb * 0.55 * (0.4 + _mwH(m + 3, s * 9)), rr = Rb * (0.5 + 0.35 * _mwH(m, s * 5 + 2));
      const px = x + Math.cos(ang) * off, py = y + (_mwH(m, s) - 0.35) * Rb * 0.6 + age * 0.5, pz = z + Math.sin(ang) * off;
      _mwDisc(ctx, px, py, pz, rr, 'rgb(22,20,20)', a);
      _mwDisc(ctx, px - rr * 0.18, py + rr * 0.22, pz, rr * 0.6, 'rgb(62,58,56)', a * 0.55);
    }
  }
  ctx.restore();
}

// ---------- 어뢰 ----------
function ww2DrawTorpedoes(ctx, list) {
  if (!list || !list.length) return;
  ctx.save(); ctx.lineCap = 'round';
  for (const tp of list) {
    if (!tp || !tp.pos || !tp.vel) continue;
    const p = tp.pos, v = tp.vel, sp = Math.hypot(v[0], v[1], v[2]) || 1, c = _mwToCam(p[0], p[1], p[2]);
    if (c[2] < 1 && !tp.running) continue;
    const d = [v[0] / sp, v[1] / sp, v[2] / sp], ea = tp.entryAge !== undefined ? tp.entryAge : tp.age || 0;
    if (!tp.running) {
      const L = 5.5, tail = [p[0] - d[0] * L, p[1] - d[1] * L, p[2] - d[2] * L], px = Math.max(1.6, 0.55 * FOCAL / Math.max(c[2], 1));
      if (p[1] > 0.6 && p[1] < 400) _mwPolyW(ctx, [[p[0] - 1.3, 0.05, p[2] - d[2] * 2 - 2.6], [p[0] + 1.3, 0.05, p[2] - d[2] * 2 - 2.6], [p[0] + 1.3, 0.05, p[2] + 2.6], [p[0] - 1.3, 0.05, p[2] + 2.6]], 'rgba(0,20,40,0.22)', false);
      _mwLine(ctx, tail, p, 'rgb(86,96,86)', px);
      _mwLine(ctx, [p[0] - d[0] * 1.3, p[1] - d[1] * 1.3, p[2] - d[2] * 1.3], p, 'rgb(200,60,40)', px * 1.05);
      continue;
    }
    const hl = Math.hypot(v[0], v[2]) || 1, hx = v[0] / hl, hz = v[2] / hl, trail = Math.min(560, sp * ea), n = 8;
    const wpx = Math.max(0.5, 1.5 * Math.max(c[2], 1) / FOCAL), y = 0.2;
    for (let i = 0; i < n; i++) {
      const d0 = trail * i / n, d1 = trail * (i + 1) / n, w0 = wpx * (1 + d0 * 0.01) , w1 = wpx * (1 + d1 * 0.01), a = 0.75 * Math.pow(1 - i / n, 1.3);
      const x0 = p[0] - hx * d0, z0 = p[2] - hz * d0, x1 = p[0] - hx * d1, z1 = p[2] - hz * d1, nx = -hz, nz = hx;
      _mwPolyW(ctx, [[x0 - nx * w0, y, z0 - nz * w0], [x0 + nx * w0, y, z0 + nz * w0], [x1 + nx * w1, y, z1 + nz * w1], [x1 - nx * w1, y, z1 - nz * w1]], 'rgba(240,248,252,' + a.toFixed(3) + ')', true);
    }
    _mwDisc(ctx, p[0], y, p[2], Math.max(1.6, wpx * 1.2), 'rgb(246,250,252)', 0.85);
    if (tp.entryAge !== undefined && tp.entryAge < 1.4) {   // 입수 물보라
      const e = tp.entryAge, h = 9 * Math.sin(Math.min(1, e * 2.4) * 1.5708) * (1 - e / 1.4);
      _mwPolyW(ctx, [[p[0] - 3, 0, p[2]], [p[0] - 1, h, p[2]], [p[0] + 1, h, p[2]], [p[0] + 3, 0, p[2]]], 'rgba(238,246,250,' + (0.85 * (1 - e / 1.4)).toFixed(2) + ')', false);
    }
  }
  ctx.restore();
}

// ---------- 폭발 ----------
function ww2DrawBlast(ctx, pos, age, scale, opt) {
  if (!pos || !(age >= 0)) return;
  const s = scale > 0 ? scale : 1, o = opt || {};
  const c = _mwToCam(pos[0], pos[1], pos[2]);
  if (c[2] < -60 * s) return;
  ctx.save();
  if (o.water) { if (age < 7) _mwBlastWater(ctx, pos, age, s); }
  else if (age < 16) _mwBlastFire(ctx, pos, age, s);
  ctx.restore();
}
function _mwBlastFire(ctx, pos, age, s) {
  const px = pos[0], py = pos[1], pz = pos[2], hh = (i, j) => _mwH(px * 0.07 + i * 3.1, pz * 0.11 + j * 1.7);
  // 충격파 고리
  if (age < 0.8) {
    const e = 1 - age / 0.8, r = s * (8 + 95 * age);
    const pts = _mwRingPts(px, py + 0.4, pz, r, 28, 0), pr = [];
    for (const q of pts) pr.push(_mwToCam(q[0], q[1], q[2]));
    ctx.strokeStyle = 'rgba(255,240,208,' + (0.62 * e).toFixed(2) + ')'; ctx.lineWidth = Math.max(1.2, 1.5 + 5 * e);
    ctx.beginPath(); let pen = false;
    for (const q of pr) { if (q[2] < 1) { pen = false; continue; } const sx = VW / 2 + q[0] / q[2] * FOCAL, sy = VH / 2 - q[1] / q[2] * FOCAL; if (pen) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); pen = true; }
    ctx.stroke();
  }
  // 연기
  if (age > 0.15) {
    for (let i = 0; i < 11; i++) {
      const a = age - 0.12 - 0.05 * i; if (a <= 0) continue;
      const h = hh(i, 1), h2 = hh(i, 2), ang = h * 6.28, off = s * (4 + 12 * h2) * Math.min(1, a * 1.5);
      const rise = s * 16 * Math.pow(a, 0.72) * (0.6 + 0.7 * h), r = s * (7 + 10 * Math.pow(a, 0.6)) * (0.7 + 0.5 * h2);
      const al = 0.8 * _mwCl(1 - age / 15, 0, 1) * _mwCl(a * 4, 0, 1);
      _mwDisc(ctx, px + Math.cos(ang) * off + _MW_WIND[0] * a * 2.5, py + s * 3 + rise, pz + Math.sin(ang) * off + _MW_WIND[1] * a * 2.5, r, a > 5 ? 'rgb(64,60,56)' : 'rgb(26,23,21)', al);
    }
  }
  // 불덩이
  if (age < 2.2) {
    const f = 1 - age / 2.2, rf = s * 28 * (1 - Math.exp(-age * 3.0)), yc = py + rf * 0.55 + s * 5 * age;
    for (const [col, m, al] of [['rgb(190,50,22)', 1, 0.78], ['rgb(255,132,30)', 0.72, 0.88], ['rgb(255,224,120)', 0.42, _mwCl(1 - age / 1.3, 0, 1)]]) {
      for (let i = 0; i < 9; i++) {
        const ang = hh(i, 5) * 6.28, off = rf * 0.85 * hh(i, 6), r = rf * (0.36 + 0.3 * hh(i, 7)) * m;
        _mwDisc(ctx, px + Math.cos(ang) * off, yc + rf * 0.3 * (hh(i, 8) - 0.5), pz + Math.sin(ang) * off, r, col, al * f);
      }
    }
  }
  if (age < 0.2) {
    const e = 1 - age / 0.2;
    _mwDisc(ctx, px, py + s * 6, pz, s * (30 + 120 * age), 'rgb(255,236,170)', 0.5 * e);
    _mwDisc(ctx, px, py + s * 6, pz, s * (14 + 60 * age), 'rgb(255,252,236)', 0.95 * e);
  }
  // 파편 줄기
  if (age < 1.2) {
    const e = 1 - age / 1.2;
    for (let i = 0; i < 16; i++) {
      const ang = hh(i, 9) * 6.28, v = s * (30 + 70 * hh(i, 10)), up = s * (20 + 60 * hh(i, 11)), a0 = Math.max(0, age - 0.05);
      const q = (a) => [px + Math.cos(ang) * v * a, py + up * a - 6 * s * a * a + 2, pz + Math.sin(ang) * v * a];
      ctx.globalAlpha = e; _mwLine(ctx, q(a0), q(age), 'rgb(255,200,96)', 1.6);
    }
  }
}
function _mwBlastWater(ctx, pos, age, s) {
  const px = pos[0], py = pos[1], pz = pos[2], hh = (i, j) => _mwH(px * 0.09 + i * 2.3, pz * 0.13 + j * 1.9);
  const e = 1 - age / 7;
  // 수면 거품 고리
  const rr = s * (9 + 16 * Math.min(age, 4)), fa = 0.7 * _mwCl(1 - age / 6, 0, 1);
  _mwPolyW(ctx, _mwRingPts(px, py + 0.22, pz, rr, 22, 0.2), 'rgba(226,240,248,' + (fa * 0.45).toFixed(3) + ')', false);
  _mwPolyW(ctx, _mwRingPts(px, py + 0.26, pz, rr * 0.55, 20, 0.5), 'rgba(246,251,253,' + fa.toFixed(3) + ')', false);
  // 물기둥: 0.9 초에 정점, 2.2 초부터 무너짐
  const Hm = s * 55, up = Math.min(age / 0.9, 1), down = age < 2.2 ? 1 : Math.max(0, 1 - (age - 2.2) / 2.0);
  const H = Hm * Math.sin(up * 1.5708) * down;
  if (H > 1) {
    const cam = CAM.pos, vx = px - cam[0], vz = pz - cam[2], vl = Math.hypot(vx, vz) || 1, rx = vz / vl, rz = -vx / vl;   // 카메라를 마주 보는 가로 방향
    const n = 9, Lp = [], Rp = [], wb = s * 7 * (0.8 + 0.2 * up);
    for (let i = 0; i <= n; i++) {
      const f = i / n, w = wb * (0.85 + 0.3 * Math.sin(f * 3.1) + 0.8 * f * f * up), y = py + H * f;
      Lp.push([px - rx * w, y, pz - rz * w]); Rp.push([px + rx * w, y, pz + rz * w]);
    }
    const a = _mwCl(e + 0.2, 0, 1);
    _mwPolyW(ctx, Lp.concat(Rp.reverse()), 'rgba(226,240,248,' + (0.93 * a).toFixed(2) + ')', true);
    const half = []; for (let i = 0; i <= n; i++) half.push([px + rx * wb * 0.05 + (Rp[n - i] ? 0 : 0), py + H * i / n, pz + rz * wb * 0.05]);
    // 오른쪽 절반은 그늘
    const Rp2 = []; for (let i = 0; i <= n; i++) { const f = i / n, w = wb * (0.85 + 0.3 * Math.sin(f * 3.1) + 0.8 * f * f * up); Rp2.push([px + rx * w, py + H * f, pz + rz * w]); }
    _mwPolyW(ctx, half.concat(Rp2.reverse()), 'rgba(150,186,204,' + (0.5 * a).toFixed(2) + ')', false);
    // 정점의 물보라 덩어리
    for (let i = 0; i < 6; i++) _mwDisc(ctx, px + (hh(i, 1) - 0.5) * wb * 2.4, py + H * (0.92 + 0.14 * hh(i, 2)), pz + (hh(i, 3) - 0.5) * wb * 2.4, wb * (0.7 + 0.6 * hh(i, 4)) * (0.6 + 0.4 * up), 'rgb(236,246,252)', 0.82 * a);
  }
  // 물방울
  if (age < 3.4) {
    ctx.fillStyle = 'rgb(240,248,252)';
    for (let i = 0; i < 22; i++) {
      const ang = hh(i, 5) * 6.28, v = s * (6 + 22 * hh(i, 6)), vy = s * (18 + 34 * hh(i, 7)), y = py + vy * age - 4.9 * age * age * 1.8;
      if (y < py) continue;
      _mwDisc(ctx, px + Math.cos(ang) * v * age, y, pz + Math.sin(ang) * v * age, Math.max(0.25, s * 0.5), 'rgb(240,248,252)', 0.85 * (1 - age / 3.4));
    }
  }
  if (age < 0.15) _mwDisc(ctx, px, py + 1, pz, s * (10 + 60 * age), 'rgb(210,236,250)', 0.85 * (1 - age / 0.15));
}
