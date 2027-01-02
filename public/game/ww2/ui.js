// [ww2/ui.js] 본편과 같은 형식의 격납고 · HUD · 일시정지 · 결과 화면.
// 챔퍼 박스, 글꼴, 방위/속도/고도 테이프, 피치 래더, 무전 창은 본편 render/hud.js · render/ui.js 의 함수를 그대로 쓴다.
// 아래 전역은 그 함수들이 본편(render/world.js · sim)에서 받던 것을 이 화면에 맞게 마련한 것이다.
let VW = 1280, VH = 720, FOCAL = 900;
const CAM = { pos: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] };
const toCam = (p) => { const d = V.sub(p, CAM.pos); return [V.dot(d, CAM.r), V.dot(d, CAM.u), V.dot(d, CAM.f)]; };
const toScr = (c) => [VW / 2 + (c[0] / c[2]) * FOCAL, VH / 2 - (c[1] / c[2]) * FOCAL];
function proj(p) { const c = toCam(p); return c[2] < 1 ? null : toScr(c); }
function terrainH() { return 0; }
function soundSpd(h) { return Math.max(295, 340 - 0.004 * h); }
function swingAero(P) { return { aStall: P.aStall }; }
function vSpeeds() { return { v1: 0, vr: 0, vref: 0 }; }
// 속도 테이프의 최적 속도(파란 띠): 코너 속도
function calcSpeedAgility(ac, kt) {
  const optKt = (ac && ac.optKt) || 220;
  return { optKt, closeness: clamp(1 - Math.abs(kt - optKt) / 110, 0, 1), spec: { bandHalfKt: 70 } };
}

const KT = 1.94384;
const WW2_SKILL_UI = { rookie: ['EASY', '#6cf'], regular: ['NORMAL', '#7dff8a'], ace: ['ACE', '#ff5a5a'] };
const WW2_PART_NAMES = { pilot: '조종석', fuel: '연료탱크', engine: '엔진', engineL: '왼쪽 엔진', engineR: '오른쪽 엔진', wingL: '왼쪽 날개', wingR: '오른쪽 날개', tail: '꼬리', fuselage: '동체' };
// 키 순서가 탭 순서이자 M 키 순환 순서다. date · goal 은 폭격 임무의 브리핑 머리글
const WW2_MODE_UI = {
  bob0710: { tab: 'M1 7/10 선단 방어', card: 'M1 // CONVOY DEFENCE — 7월 10일', result: 'M1 CONVOY DEFENCE', date: '1940년 7월 10일 13:30', goal: '선단 CW 3 을 지켜라' },
  bob0818: { tab: 'M2 8/18 Kenley 방공', card: 'M2 // KENLEY DEFENCE — 8월 18일', result: 'M2 KENLEY DEFENCE', date: '1940년 8월 18일 13:20', goal: 'Kenley 비행장을 지켜라' },
  bob0915: { tab: 'M3 9/15 런던 방공', card: 'M3 // LONDON DEFENCE — 9월 15일', result: 'M3 LONDON DEFENCE', date: '1940년 9월 15일 11:00 · 14:00', goal: '두 차례 런던 공습을 막아라' },
  // 태평양: 미드웨이 (midway.js). WW2_MISSIONS 에 없어 전황 · 조종사 로스터와 무관하다
  // card1 · date1 · goal1 은 1부(VT-3 뇌격), card · date · goal 은 2부(VB-6 급강하)
  midway: { tab: 'MIDWAY 6/4', card: 'MIDWAY // VB-6 DIVE ON AKAGI — 6월 4일', result: 'MIDWAY — AKAGI', date: '1942년 6월 4일 10:22', goal: '급강하 폭격으로 아카기를 격침하라',
    card1: 'MIDWAY // VT-3 TORPEDO RUN ON HIRYU — 6월 4일', date1: '1942년 6월 4일 10:10', goal1: '저공으로 히류 투하 지점까지 버텨라' },
  duel: { tab: '1대1 요격', card: 'DUEL // CHANNEL INTERCEPT', result: 'CHANNEL INTERCEPT' },
  // 항모 착함 연습 (deck.js). 캠페인 전황 · 저장과 무관하다
  deck: { tab: '착함', card: 'CARRIER QUALS // USS ENTERPRISE (CV-6)', result: 'CARRIER QUALS' },
  free: { tab: '★ 아레나·자유비행', card: 'ARENA // FREE FLIGHT', result: 'FREE FLIGHT' },
};
// 지상 임무: 비행장이 목표다 (cfg.target === 'airfield')
const ww2IsGround = (cfg) => !!cfg && cfg.target === 'airfield';
// 여러 차례 공습(파) 임무: cfg.waves 가 있다 (9월 15일 런던)
const ww2IsWaves = (cfg) => !!cfg && Array.isArray(cfg.waves);
const ww2ShortName = (key) => WW2_AIRCRAFT[key].name.replace(/ [A-Z]-\d+$/, '');
const ww2Pct = (v) => Math.round(v * 100) + '%';
const WW2_TARGET_NAMES = { rail: '철도', viaduct: '고가교', dock: '부두', warehouse: '창고' };
// mission.js ww2TrimGroups 와 같은 규칙: groups [{ key, count }] 에서 n 기를 뒤 기종부터 빼되 합계가 min 아래로는 줄이지 않는다. 새 배열
function ww2UiTrim(groups, n, min) {
  const out = groups.map((g) => Object.assign({}, g));
  const total = out.reduce((s, g) => s + g.count, 0);
  let drop = Math.max(0, Math.min(n || 0, total - Math.min(min || 0, total)));
  for (let k = out.length - 1; k >= 0 && drop > 0; k--) { const d = Math.min(drop, out[k].count); out[k].count -= d; drop -= d; }
  return out;
}
const ww2GroupText = (groups) => groups.filter((g) => g.count > 0).map((g) => `${ww2ShortName(g.key)} ×${g.count}`).join(' · ');
const ww2Commas = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
// 격납고 기체 선택(act 'plane:<key>') 표시: 제원 줄의 실측값은 WW2_AIRCRAFT 주석의 기준값, 특징 표지는 실기 특성
const WW2_PLANE_UI = {
  spit1: { tags: ['타원익 · 선회 우위', '음의 G 연료 끊김'], kt: '246 / 308 kt', climb: '약 14 m/s', turn: '약 16초', stall: '약 70 kt', bars: [0.62, 0.70, 0.85, 0.55] },
  hurricane1: { tags: ['두꺼운 날개 · 튼튼한 동체', '음의 G 연료 끊김'], kt: '221 / 278 kt', climb: '약 12 m/s', turn: '약 16초', stall: '약 73 kt', bars: [0.56, 0.60, 0.85, 0.57] },
};
// 미드웨이 출격 기체 (고를 수 없다. WW2_PLANE_UI 에 넣으면 영국 본토 항공전 격납고의 선택 버튼이 된다). 값은 data.js sbd3 주석의 측정값 (폭탄 없음 / 폭탄 달고)
// 1부 출격 기체 TBD-1 (data.js tbd1 주석의 측정값, 어뢰 없음 / 어뢰 달고). 격납고에서 출격하면 1부부터라 이 기체를 보여 준다
const WW2_MIDWAY_TBD_UI = { key: 'tbd1', tags: ['Mk 13 어뢰 · 저공 뇌격', '공랭 성형 · 방루 탱크 없음'], kt: '165 / 176 kt (어뢰 162 / 168)', climb: '약 5.2 m/s (어뢰 3.3)', turn: '약 13초 (어뢰 19)', stall: '약 59 kt (어뢰 66)', bars: [0.3, 0.22, 0.75, 0.75] };
const WW2_MIDWAY_PLANE_UI = { key: 'sbd3', tags: ['천공 다이브 브레이크', '공랭 성형 · 방루 탱크'], kt: '200 / 217 kt', climb: '약 7.5 m/s (폭탄 6.2)', turn: '약 22초', stall: '약 72 kt (폭탄 76)', bars: [0.45, 0.35, 0.62, 0.6] };
const WW2_MARK_RANGE = 9000;
const ww2Dist = (d) => (d < 1000 ? Math.round(d / 10) * 10 + 'm' : (d / 1000).toFixed(1) + 'km');
// 탄종 표시: [HUD 약어, 색]
const WW2_ROUND_UI = { ball: ['보', '#cfd8dc'], ap: ['철', '#5cf'], inc: ['소', '#ff9a4a'], dw: ['DW', '#ffea55'] };
const ww2BeltMix = (k) => Object.keys(WW2_ROUNDS)
  .map((r) => [WW2_ROUNDS[r].name, WW2_BELTS[k].rounds.filter((x) => x === r).length])
  .filter((v) => v[1]).map((v) => v.join(' ')).join(' · ');

function ww2Button(ctx, hits, x, y, w, h, label, act, on, col, size) {
  drawChamferBox(ctx, x, y, w, h, on ? 'rgba(50, 95, 55, 0.92)' : 'rgba(18, 28, 24, 0.80)', col || (on ? '#ff5' : '#365'), 6, on ? 2 : 1.3);
  txtFit(ctx, label, x + w / 2, y + h / 2 + 4, w - 10, on ? '#ff5' : '#bfe8d0', 'center', size || 12, 8);
  hits.push({ x, y, w, h, act });
}

// ---------- 3D 모델 ----------
const WW2_LIGHT = V.norm([0.3, 1, -0.25]);
// 급강하 플랩(part 'diveflap')의 경첩: 판(밝은 면) 앞쪽 가장자리. 구멍(어두운 면)은 바로 앞에 나온 판의 경첩을 쓴다 (models.js ww2SbdExtras 의 순서)
const WW2_FLAP_OPEN = 50 * D2R;
const ww2FlapCache = new Map();
function ww2FlapHinges(faces) {
  let m = ww2FlapCache.get(faces);
  if (m) return m;
  m = new Map();
  let cur = null;
  for (const f of faces) {
    if (f.part !== 'diveflap') continue;
    const hole = f.col[0] === 22 && f.col[1] === 26 && f.col[2] === 32;
    if (!hole || !cur) {
      const front = f.pts.slice().sort((a, b) => b[2] - a[2]).slice(0, 2).sort((a, b) => a[0] - b[0]);
      cur = { a: front[0], b: front[1], up: f.col[0] === 58 };
    }
    m.set(f, cur);
  }
  ww2FlapCache.set(faces, m);
  return m;
}
function ww2FlapPoint(q, h, k) {
  const span = h.b[0] - h.a[0], t = Math.abs(span) < 1e-6 ? 0 : (q[0] - h.a[0]) / span;
  const zh = h.a[2] + (h.b[2] - h.a[2]) * t, yh = h.a[1] + (h.b[1] - h.a[1]) * t;
  const a = (h.up ? -1 : 1) * WW2_FLAP_OPEN * k, dz = q[2] - zh, dy = q[1] - yh, c = Math.cos(a), s = Math.sin(a);
  return [q[0], yh + dz * s + dy * c, zh + dz * c - dy * s];
}
// opt: own(조종석 시점) · stopped(프로펠러 멈춤) · noOrdnance(투하한 무장 숨김) · flap(급강하 플랩 0~1) · gear(참이면 part 'gear' 착륙장치를 그린다) · hook(참이면 part 'hook' 착함 고리를 그린다) · flat(GL 을 쓰지 않고 2D 로: 멀리 있는 여러 대를 싸게 그린다) · solo(묶지 않고 혼자 그린다)
// GL 경로의 면 색은 fill 문자열 대신 rgba 배열(0~1)로 넘긴다. 값은 같다: 색 x 음영을 정수로 자른 뒤 / 255, 프로펠러 알파 0.16
// 기체 묶어 그리기: GL 은 renderQueue 한 번마다 버퍼 올리기 · 지우기 · 캔버스 합성 한 번이 든다. ww2BatchBegin ~ ww2BatchEnd 사이에 먼 것부터 넘어온 기체는
// 모았다가 거리대(깊이 정밀도가 유지되는 범위)별로 renderQueue 한 번에 그린다. 내 기체 · 가까운 기체 · flat 은 묶지 않고 그 자리에서 그린다(먼저 모인 것을 내보낸 뒤)
// 기체 사이에 다른 그림이 끼지 않으므로(연기 · 낙하산 · 폭발은 기체를 다 그린 뒤) 앞뒤는 그대로이고, 같은 묶음 안은 깊이 버퍼가 가린다
const WW2_BATCH = { on: false, ctx: null, items: [], soloD: 60, calls: 0, models: 0, faces: 0 };
// 모델을 감싸는 구의 반지름: 모델 원점에서 가장 먼 점 + 3m (급강하 플랩이 열릴 때 벗어나는 몫)
const ww2RadiusCache = new Map();
function ww2ModelRadius(faces) {
  let r = ww2RadiusCache.get(faces);
  if (r === undefined) {
    r = 0;
    for (const f of faces) for (const q of f.pts) r = Math.max(r, Math.hypot(q[0], q[1], q[2]));
    ww2RadiusCache.set(faces, r += 3);
  }
  return r;
}
// 카메라 좌표 c 의 구(반지름 R)가 화면(가장자리 8px 여유) 밖이면 참. renderQueue 는 이런 기체에서 아무것도 그리지 않지만 면마다 투영부터 한다
function ww2OutOfView(c, R) {
  if (c[2] + R < 0.3) return true;   // 카메라 뒤
  const th = (VW / 2 + 8) / FOCAL, tv = (VH / 2 + 8) / FOCAL, nh = 1 / Math.sqrt(1 + th * th), nv = 1 / Math.sqrt(1 + tv * tv);
  return (c[0] - c[2] * th) * nh > R || (-c[0] - c[2] * th) * nh > R || (c[1] - c[2] * tv) * nv > R || (-c[1] - c[2] * tv) * nv > R;
}function ww2BandRatio(d0) { return d0 < 1000 ? 0.55 : 0.45; }   // 묶음의 가장 가까운 기체는 가장 먼 기체 거리의 이 비율 이상
function ww2BatchBegin() { const B = WW2_BATCH; B.on = true; B.ctx = null; B.items.length = 0; B.calls = 0; B.models = 0; B.faces = 0; }
function ww2BatchEnd() { ww2BatchFlush(); WW2_BATCH.on = false; }
function ww2FillOf(it) {
  if (it.fill) return it.fill;
  const c = it.rgba;
  return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${c[3]})`;
}
// 모인 기체를 먼 것부터 거리대별로 나눠 그린다
function ww2BatchFlush() {
  const B = WW2_BATCH;
  if (!B.items.length) return;
  const items = B.items.slice(), ctx = B.ctx;
  B.items.length = 0;
  const groups = [];
  let cur = null;
  for (const it of items) {
    if (cur && it.d <= cur.d0 * 1.1 && it.d >= cur.d0 * ww2BandRatio(cur.d0)) cur.list.push(it);
    else groups.push(cur = { d0: it.d, list: [it] });
  }
  // 같은 거리대 안에서 화면에서 겹치는 기체는 같은 호출에 넣지 않는다: 깊이 버퍼가 가리면 (기체 중심 거리로 정하던) 먼 것 → 가까운 것 순서와 날개 끝 · 동체가 다르게 가려질 수 있다.
  // 겹치는 기체는 먼 것이 앞선 층에 오도록 층을 나누고(겹치는 쌍의 층 번호가 항상 먼 것 < 가까운 것), 겹치지 않는 것끼리만 한 층에 모은다
  for (const g of groups) {
    const layers = [];
    for (const it of g.list) {
      let at = 0;
      for (let k = layers.length - 1; k >= at; k--) if (layers[k].some((m) => ww2BatchOverlap(it, m))) at = k + 1;
      (layers[at] || (layers[at] = [])).push(it);
    }
    for (const layer of layers) ww2DrawQueues(ctx, layer.map((it) => it.queue));
  }
}
// 두 기체의 화면 원(모델 경계구의 투영)이 겹치는가
function ww2BatchOverlap(a, b) { return Math.hypot(a.sx - b.sx, a.sy - b.sy) < a.rp + b.rp; }
// 기체 하나 이상의 면 목록을 한 번에: GL 이 되면 renderQueue 한 번, 안 되면 2D 로 기체별로
function ww2DrawQueues(ctx, queues) {
  const GL = typeof window !== 'undefined' ? window.AircraftGL : null;
  WW2_BATCH.calls++;
  WW2_BATCH.models += queues.length;
  const all = queues.length === 1 ? queues[0] : [].concat(...queues);
  WW2_BATCH.faces += all.length;
  if (GL && GL.renderQueue(ctx, all, CAM, VW, VH, FOCAL)) return;
  for (const q of queues) ww2Draw2D(ctx, q);
}
// 2D: 불투명 → 반투명, 먼 면부터 (면 깊이는 한 번만 계산한다)
const WW2_LAYER_RANK = { opaque: 0, accent: 0, translucent: 1 };
function ww2Draw2D(ctx, queue) {
  for (const it of queue) { it.cp = it.w.map(toCam); it.z = it.cp.reduce((s, q) => s + q[2], 0) / it.cp.length; }
  queue.sort((a, b) => (WW2_LAYER_RANK[a.layer] - WW2_LAYER_RANK[b.layer]) || (b.z - a.z));
  for (const it of queue) ww2FillCam(ctx, it.cp, ww2FillOf(it));
}
function ww2DrawModel(ctx, key, pos, B, opt) {
  const o = opt || {};
  const GL = typeof window !== 'undefined' ? window.AircraftGL : null;
  const useGL = !o.flat && !!GL && GL.isAvailable();
  const BT = WW2_BATCH, faces = WW2_MODELS[key];
  // 기체 묶기 중이면 화면 밖 기체는 건너뛴다(그려지지 않는 것만). 멀리 있는 기체의 거리 d 는 묶음 기준
  let d = 0, sx = 0, sy = 0, rp = Infinity;   // rp: 원을 못 구하면 무한대(모든 기체와 겹친다고 본다)
  if ((BT.on || o.flat) && !o.own && !o.solo) {
    const c = toCam(pos), Rm = ww2ModelRadius(faces);
    if (ww2OutOfView(c, Rm)) return;
    d = c[2];
    // 화면 원: 경계구의 시각 반지름(R / sqrt(거리^2 - R^2)) x 초점, 화면 가장자리 왜곡 여유 1.25배 + 4px
    const dist2 = c[0] * c[0] + c[1] * c[1] + c[2] * c[2];
    if (d > 0 && dist2 > Rm * Rm) { sx = VW / 2 + c[0] / d * FOCAL; sy = VH / 2 - c[1] / d * FOCAL; rp = 1.25 * FOCAL * Rm / Math.sqrt(dist2 - Rm * Rm) + 4; }
  }
  const P = pos[0], Q = pos[1], R = pos[2], rr = B.r, uu = B.u, ff = B.f;
  const queue = [];
  const hinges = o.flap > 0 ? ww2FlapHinges(faces) : null;
  for (const face of faces) {
    // 조종석 시점에서는 내 조종석 주변을 그리지 않는다
    if (o.own && (face.part === 'canopy' || face.part === 'prop' || (face.part === 'fuselage' && face.pts[0][2] < 1.0))) continue;
    if (face.part === 'prop' && o.stopped) continue;
    if (face.part === 'ordnance' && o.noOrdnance) continue;
    if (face.part === 'gear' && !o.gear) continue;   // 착륙장치(바퀴 · 받침다리)와 착함 고리는 옵션이 참일 때만 그린다 (models.js ww2SbdGearFaces)
    if (face.part === 'hook' && !o.hook) continue;
    const h = hinges && face.part === 'diveflap' ? hinges.get(face) : null;
    const src = h ? face.pts.map((q) => ww2FlapPoint(q, h, o.flap)) : face.pts;
    const w = new Array(src.length);
    for (let i = 0; i < src.length; i++) {
      const q = src[i];
      w[i] = [P + (rr[0] * q[0] + uu[0] * q[1] + ff[0] * q[2]), Q + (rr[1] * q[0] + uu[1] * q[1] + ff[1] * q[2]), R + (rr[2] * q[0] + uu[2] * q[1] + ff[2] * q[2])];
    }
    // 면 법선 (V.norm(V.cross(...)) 과 같은 계산): 밝기 0.72~1.06
    const a0 = w[1][0] - w[0][0], a1 = w[1][1] - w[0][1], a2 = w[1][2] - w[0][2], b0 = w[2][0] - w[0][0], b1 = w[2][1] - w[0][1], b2 = w[2][2] - w[0][2];
    let nx = a1 * b2 - a2 * b1, ny = a2 * b0 - a0 * b2, nz = a0 * b1 - a1 * b0;
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-9) { nx /= len; ny /= len; nz /= len; } else { nx = 0; ny = 0; nz = 1; }
    const k = 0.72 + 0.34 * Math.abs(nx * WW2_LIGHT[0] + ny * WW2_LIGHT[1] + nz * WW2_LIGHT[2]);
    const alpha = face.part === 'prop' ? 0.16 : 1;
    const c = face.col, cr = Math.min(255, c[0] * k) | 0, cg = Math.min(255, c[1] * k) | 0, cb = Math.min(255, c[2] * k) | 0;
    if (useGL) queue.push({ w, rgba: [cr / 255, cg / 255, cb / 255, alpha], stroke: null, layer: face.layer });
    else queue.push({ w, fill: `rgba(${cr},${cg},${cb},${alpha})`, stroke: null, layer: face.layer });
  }
  if (!useGL) { if (BT.on) ww2BatchFlush(); ww2Draw2D(ctx, queue); return; }
  if (BT.on && d >= BT.soloD) {   // 멀리 있는 기체: 모았다가 거리대별로 묶는다
    if (BT.ctx && BT.ctx !== ctx) ww2BatchFlush();
    BT.ctx = ctx;
    BT.items.push({ d, queue, sx, sy, rp });
    return;
  }
  if (BT.on) ww2BatchFlush();
  ww2DrawQueues(ctx, [queue]);
}
function ww2ClipNear(cp) {
  const out = [];
  for (let i = 0; i < cp.length; i++) {
    const a = cp[i], b = cp[(i + 1) % cp.length], ina = a[2] >= 1, inb = b[2] >= 1;
    if (ina) out.push(a);
    if (ina !== inb) { const t = (1 - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1]); }
  }
  return out;
}
function ww2FillPoly(ctx, pts, col) { ww2FillCam(ctx, pts.map(toCam), col); }
// 카메라 좌표의 다각형을 근평면(z=1)에서 자르고 채운다
function ww2FillCam(ctx, camPts, col) {
  const cp = ww2ClipNear(camPts);
  if (cp.length < 3) return;
  ctx.beginPath();
  cp.forEach((c, i) => { const s = toScr(c); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); });
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
}

// ---------- 전황 ----------
const WW2_CAMP_CONFIRM_S = 3;
// 초기화 버튼은 'opt:campReset' 이라, main.js 는 누를 때마다 S.opts.campReset 을 뒤집기만 한다.
// 뒤집힌 것을 여기서 클릭 한 번으로 센다. 첫 클릭은 확인 대기, 제한 시간 안의 두 번째 클릭이 초기화다
function ww2CampResetStep(S) {
  if (S.campArm && S.t > S.campArm) S.campArm = 0;
  const flip = !!S.opts.campReset;
  if (flip === !!S.campSeen) return;
  S.campSeen = flip;
  if (S.campArm) { S.campArm = 0; window.WW2.campReset(); }
  else S.campArm = S.t + WW2_CAMP_CONFIRM_S;
}
function ww2DrawCampaign(ctx, hits, S, brief, x, y, w, h, practice, city) {
  const c = S.camp, bw = 118, away = ww2CampAwayText(c);
  // 복귀 대기 · 런던 전황(도시 피해 · 독일 공세 의지)이 있으면 한 줄씩 위로 늘린다
  if (away) { y -= 20; h += 20; }
  if (city) { y -= 20; h += 20; }
  drawChamferBox(ctx, x, y, w, h, 'rgba(8, 20, 16, 0.94)', 'rgba(255, 210, 74, 0.55)', 8, 1.3);
  const head = !brief.missionId ? '전황 · 캠페인 현재 단계 종료'
    : practice ? `연습 · 현재 차례는 ${brief.date} ${brief.title}` : `전황 · ${brief.date} ${brief.title}`;
  txtFit(ctx, head, x + 12, y + 20, w - bw - 32, '#ffd24a', 'left', 12, 8.5);
  txtFit(ctx, `RAF 기체 ${c.raf.fighters}대 · 조종사 ${S.pilots}명 · 함께 뜨는 아군기 ${brief.wingmen}대`, x + 12, y + 43, w - 24, '#8de4ff', 'left', 12, 8.5);
  txtFit(ctx, `비행장 피해 ${Math.round(c.airfield.damage * 100)}% · 독일군 누적 손실 ${c.luftwaffe.losses}기`, x + 12, y + 63, w - 24, '#bfe8d0', 'left', 12, 8.5);
  if (city) txtFit(ctx, `런던 도시 피해 ${Math.round(c.city.damage * 100)}% · 독일 공세 의지 ${Math.round(c.luftwaffe.will)} / 100`, x + 12, y + 83, w - 24, '#ff9a8a', 'left', 12, 8.5);
  if (away) txtFit(ctx, away, x + 12, y + (city ? 103 : 83), w - 24, '#ffd24a', 'left', 12, 8.5);
  ww2Button(ctx, hits, x + w - bw - 8, y + 6, bw, 22, S.campArm ? '다시 눌러 확정' : '전황 초기화', 'opt:campReset', false, S.campArm ? '#ff6a5a' : '#365', 11);
}

// ---------- 격납고 ----------
// 여러 차례 공습 임무의 브리핑 줄 [문구, 색, 줄이 모자라면 뺄 수 있는가]. 편성은 캠페인 손실 감산(camp.escortCut · bomberCut)을 하한까지만 뺀 값이다
function ww2WaveBrief(S, cfg, camp, practice, planeKey) {
  const mui = WW2_MODE_UI[S.opts.mode];
  const cut = practice ? { escorts: 0, bombers: 0 } : { escorts: camp.escortCut, bombers: camp.bomberCut };
  const sizes = cfg.waves.map((w) => ({
    b: ww2UiTrim(w.bombers, cut.bombers, cfg.bomberMin), e: ww2UiTrim(w.escorts, cut.escorts, cfg.escortMin),
    db: w.bombers.reduce((s, g) => s + g.count, 0), de: w.escorts.reduce((s, g) => s + g.count, 0),
  }));
  const sum = (groups) => groups.reduce((s, g) => s + g.count, 0);
  const cutB = Math.max(...sizes.map((z) => z.db - sum(z.b))), cutE = Math.max(...sizes.map((z) => z.de - sum(z.e)));
  const wingmen = practice ? cfg.wingmen : camp.wingmen, mates = {};
  mates[planeKey] = 1;
  for (let i = 0; i < wingmen; i++) { const k = cfg.wingmenKeys ? cfg.wingmenKeys[i % cfg.wingmenKeys.length] : 'spit1'; mates[k] = (mates[k] || 0) + 1; }
  const escortTexts = sizes.map((z) => ww2GroupText(z.e)), sameEscort = escortTexts.every((t) => t === escortTexts[0]);
  const bomberKeys = [...new Set(cfg.waves.reduce((a, w) => a.concat(w.bombers), []).map((g) => g.key))];
  const lines = [[mui.date, '#ffd24a'], [mui.goal, '#fff']];
  if (practice) lines.push(['연습 — 전황에 반영되지 않는다', '#ffd24a']);
  cfg.waves.forEach((w, i) => lines.push([`${i + 1}파 ${w.time}: ${ww2GroupText(sizes[i].b)}`, '#ff9a8a']));
  if (sameEscort) lines.push([`호위: ${escortTexts[0]} (파마다)`, '#ff9a8a']);
  else cfg.waves.forEach((w, i) => lines.push([`${i + 1}파 호위: ${escortTexts[i]}`, '#ff9a8a']));
  if (cutB || cutE) lines.push([`독일군 손실로 파마다 호위 -${cutE}기${cutB ? ` · 폭격기 -${cutB}기` : ''}`, '#ffd24a']);
  lines.push([`아군: ${Object.keys(mates).map((k) => `${ww2ShortName(k)} ×${mates[k]}`).join(' · ')}`, '#8de4ff']);
  lines.push([`발진: ${cfg.fieldName}`, '#8de4ff']);
  cfg.waves.forEach((w, i) => {
    const bySub = {};
    for (const t of cfg.targets) if (t.wave === i) bySub[t.sub] = (bySub[t.sub] || 0) + 1;
    lines.push([`목표 ${i + 1}파: ${Object.keys(bySub).map((k) => WW2_TARGET_NAMES[k] + (bySub[k] > 1 ? ` ×${bySub[k]}` : '')).join(' · ')}`, '#bfe8d0']);
  });
  lines.push([`승리: 합계 피해 ${ww2Pct(cfg.verdict.win.damage)} 이하 · 저지 ${cfg.verdict.win.stopped}기`, '#bfe8d0']);
  lines.push([`대승: 합계 피해 ${ww2Pct(cfg.verdict.great.damage)} 이하 · 저지 ${cfg.verdict.great.stopped}기`, '#bfe8d0']);
  lines.push([`접촉 ${cfg.escortFuel}초 뒤 ${ww2ShortName(cfg.waves[0].escorts[0].key)} 연료 한계로 귀환`, '#ffd24a']);
  if (cfg.duxford) lines.push([`접촉 ${cfg.duxford.delay}초 뒤 Duxford ${ww2ShortName(cfg.duxford.key)} ×${cfg.duxford.count} 증원`, '#8de4ff', true]);
  lines.push([`명중 점수 ${bomberKeys.map((k) => `${ww2ShortName(k)} ${Math.round(cfg.abortHits * ((cfg.abortMul && cfg.abortMul[k]) || 1))}`).join(' · ')} 이면 이탈`, '#ffd24a']);
  lines.push([`(아군 탄 ${cfg.mateShare}발을 1발로 센다)`, '#ffd24a']);
  lines.push(['비행장에 착륙하면 재보급·수리', '#bfe8d0']);
  lines.push(['1파 뒤 P 메뉴에서 다음 공습으로', '#bfe8d0']);
  lines.push(['탈출·격추되면 남은 아군기로 옮긴다', '#bfe8d0', true]);
  if (practice) lines.push(['조종사 · 기체 수는 그대로', '#8de4ff']);
  else {
    lines.push([`전대 조종사 ${S.pilots} / ${WW2_PILOTS}명`, '#8de4ff']);
    lines.push(['(경상 1회 · 중상 2회 결장)', '#8de4ff', true]);
    if (!S.pilots) lines.push(['조종사 0명: 이번 출격은 자동 패배', '#ff6a5a']);
  }
  return lines;
}

function ww2DrawHangar(ctx, S) {
  const hits = S.hits = [];
  const o = S.opts, pac = o.mode === 'midway', cq = o.mode === 'deck';   // cq: 착함 연습 (SBD-3 고정)
  // 미드웨이: 1부 TBD-1 → 2부 SBD-3 고정, 기체 선택 · 탄띠 버튼 없음. 전시 기체는 먼저 뜨는 TBD
  const planeKey = pac ? WW2_MIDWAY_TBD_UI.key : cq ? WW2_MIDWAY_PLANE_UI.key : ww2PlayerPlane(o.plane), spec = WW2_AIRCRAFT[planeKey], pui = pac ? WW2_MIDWAY_TBD_UI : cq ? WW2_MIDWAY_PLANE_UI : WW2_PLANE_UI[planeKey], foe = WW2_AIRCRAFT.bf109e;
  ctx.fillStyle = '#050b0e'; ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(70, 180, 120, 0.08)'; ctx.lineWidth = 1;
  const gStep = 44, gOff = (S.t * 8) % gStep;
  for (let x = -gOff; x < VW; x += gStep) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
  for (let y = -gOff; y < VH; y += gStep) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }
  const padX = Math.max(24, Math.floor((VW - 1360) / 2)), usableW = VW - padX * 2;

  // 머리띠: 제목 · 난이도 / 기능 버튼 / 임무 탭
  const topY = 14, topH = 128;
  drawChamferBox(ctx, padX, topY, usableW, topH, 'rgba(8, 20, 16, 0.92)', 'rgba(125, 255, 138, 0.45)', 12, 1.8);
  txtFit(ctx, `TACTICAL HANGAR — SORTIE PREPARATION [${pac ? 'MIDWAY 1942' : cq ? 'CARRIER QUALIFICATION 1942' : 'BATTLE OF BRITAIN 1940'}]`, padX + 18, topY + 25, usableW - 250, '#7dff8a', 'left', 18, 11);
  const sk = WW2_SKILL_UI[o.skill];
  txtFit(ctx, `난이도 [${sk[0]}]: 상대 조종사 ${WW2_AI_SKILL[o.skill].label} (F키 변경)`, padX + 18, topY + 48, usableW * 0.55, sk[1], 'left', 12, 8.5);
  Object.keys(WW2_SKILL_UI).forEach((k, i) => {
    const [label, col] = WW2_SKILL_UI[k], x = padX + usableW - 14 - (3 - i) * 72;
    drawChamferBox(ctx, x, topY + 8, 68, 22, o.skill === k ? 'rgba(50, 95, 55, 0.92)' : 'rgba(18, 28, 24, 0.80)', o.skill === k ? col : '#365', 5, o.skill === k ? 2 : 1);
    txt(ctx, label, x + 34, topY + 23, o.skill === k ? col : '#789', 'center', 11);
    hits.push({ x, y: topY + 8, w: 68, h: 22, act: 'skill:' + k });
  });
  const half = (usableW - 36 - 8) / 2;
  ww2Button(ctx, hits, padX + 18, topY + 65, half, 24, '◀ [Backspace] 본편 격납고', 'main', false, '#4ab8e8', 11);
  ww2Button(ctx, hits, padX + 26 + half, topY + 65, half, 24, '[H] 조작 · 비행 요령', 'help', false, '#58d8ff', 11);
  const modeKeys = Object.keys(WW2_MODE_UI), tabGap = 8;
  const tabW = (usableW - 36 - tabGap * (modeKeys.length - 1)) / modeKeys.length;
  modeKeys.forEach((k, i) => ww2Button(ctx, hits, padX + 18 + i * (tabW + tabGap), topY + 95, tabW, 26, WW2_MODE_UI[k].tab, 'mode:' + k, o.mode === k));

  const mainY = topY + topH + 10, mainH = VH - mainY - 48;
  const leftW = Math.max(240, Math.floor(usableW * 0.23)), rightW = Math.max(320, Math.floor(usableW * 0.31));
  const centerW = usableW - leftW - rightW - 28;
  const leftX = padX, centerX = leftX + leftW + 14, rightX = centerX + centerW + 14;

  // 좌: 기체 목록
  drawChamferBox(ctx, leftX, mainY, leftW, mainH, 'rgba(8, 20, 16, 0.90)', 'rgba(90, 180, 130, 0.45)', 12, 1.5);
  txtFit(ctx, 'AIRCRAFT ROSTER (1)', leftX + 16, mainY + 26, leftW - 32, '#7dff8a', 'left', 14, 10);
  ctx.strokeStyle = 'rgba(125,255,138,0.25)'; ctx.beginPath(); ctx.moveTo(leftX + 12, mainY + 36); ctx.lineTo(leftX + leftW - 12, mainY + 36); ctx.stroke();
  // RAF 단발 요격 전투기 두 기종 (고른 기체가 출격 기체, 영국 본토 항공전 임무 공통). 미드웨이는 SBD-3 한 줄만, 누를 수 없다
  if (pac) {
    const by = mainY + 44;
    drawChamferBox(ctx, leftX + 12, by, leftW - 24, 24, 'rgba(40, 60, 70, 0.82)', '#8de4ff', 6, 1.6);
    txtFit(ctx, `1부 ${spec.name} · VT-3 6번기`, leftX + 24, by + 17, leftW - 46, '#8de4ff', 'left', 13, 9);
    txtFit(ctx, `2부 ${WW2_AIRCRAFT[WW2_MIDWAY_PLANE_UI.key].name} · VB-6 2번기 (고정)`, leftX + 24, by + 42, leftW - 46, '#9ab', 'left', 11, 8.5);
  }
  if (cq) {
    drawChamferBox(ctx, leftX + 12, mainY + 44, leftW - 24, 24, 'rgba(40, 60, 70, 0.82)', '#8de4ff', 6, 1.6);
    txtFit(ctx, `${spec.name} · VB-6 (고정)`, leftX + 24, mainY + 61, leftW - 46, '#8de4ff', 'left', 13, 9);
  }
  if (!pac && !cq) Object.keys(WW2_PLANE_UI).forEach((k, i) => {
    const on = planeKey === k, by = mainY + 44 + i * 28;
    drawChamferBox(ctx, leftX + 12, by, leftW - 24, 24, on ? 'rgba(45, 95, 60, 0.82)' : 'rgba(18, 28, 24, 0.80)', on ? '#ff5' : '#365', 6, on ? 2.2 : 1.3);
    if (on) { ctx.fillStyle = '#ff5'; ctx.fillRect(leftX + 12, by + 4, 4, 16); }
    txtFit(ctx, WW2_AIRCRAFT[k].name, leftX + 24, by + 17, leftW - 46, on ? '#ff5' : '#bfe8d0', 'left', 13, 9);
    hits.push({ x: leftX + 12, y: by, w: leftW - 24, h: 24, act: 'plane:' + k });
  });
  const cfg = ww2MissionCfg(o.mode), bob = !!cfg, gnd = ww2IsGround(cfg), waves = ww2IsWaves(cfg), practice = bob && S.practice;
  if (bob) ww2CampResetStep(S);
  else S.campArm = 0;
  const camp = bob ? ww2CampBriefing(S.camp) : null, mui = WW2_MODE_UI[o.mode];
  // 연습은 전황 조건 없이 임무 기본 편성으로 뜬다 (main.js start 와 같은 규칙)
  const wingmen = bob ? (practice ? cfg.wingmen : camp.wingmen) : 0;
  const verdict = gnd ? (cfg.verdict || WW2_GROUND_VERDICT) : null;
  const pacState = S.pacific && S.pacific.akagi ? (S.pacific.akagi === 'sunk' ? '지난 출격: 아카기 격침' : '지난 출격: 아카기 생존') : '태평양 전황: 기록 없음';
  const brief = pac ? [
    [`1부 ${mui.date1} · VT-3 뇌격`, '#ffd24a'], [mui.goal1, '#fff'],
    ['편성: TBD-1 ×12 (나는 6번기) · 표적 히류', '#8de4ff'],
    ['30m 아래로 코스를 지켜라: 고공 Zero 게이지', '#bfe8d0'],
    ['L: 어뢰 (15m · 204km/h · 기울기 10° 이내)', '#bfe8d0'],
    ['격추되면 옮겨 타지 않는다 · VT-3 전멸 뒤 2부', '#ff9a8a'],
    [`2부 ${mui.date} · VB-6 급강하 폭격`, '#ffd24a'],
    ['편성: SBD-3 ×3 · 표적 아카기 (249 × 30.5m)', '#8de4ff'],
    ['J: 브레이크 · L: 폭탄 · C 뒤 우클릭: 조준경', '#bfe8d0'],
    ['빗나가면 아카기 생존 · 재시도는 2부부터', '#ffd24a'],
    ['영국 본토 항공전 전황과 무관', '#8de4ff'],
    [pacState, '#8de4ff'],
  ] : cq ? [
    ['USS ENTERPRISE 착함 · 이함 연습', '#ffd24a'], ['움직이는 갑판에 내리고 다시 떠라', '#fff'],
    ['시작: 함미 뒤 약 1.7km · 고도 140m', '#8de4ff'],
    ['착륙장치 · 플랩 · 고리는 내린 상태', '#8de4ff'],
    ['S / W: 활공 각 · Space / Ctrl: 속도', '#bfe8d0'],
    ['LSO 신호를 따라 들어간다', '#bfe8d0'],
    ['닿으면 Ctrl 로 스로틀을 닫는다', '#bfe8d0'],
    ['볼터면 Space 최대 출력 후 S', '#bfe8d0'],
    ['이함: Space 최대 · 속도가 붙으면 S', '#bfe8d0'],
    ['실패해도 다시 한다. 두 번 실패하면 Y: 자동', '#ffd24a'],
    ['적 없음 · 캠페인과 저장에 영향 없음', '#8de4ff'],
  ] : !bob ? [] : waves ? ww2WaveBrief(S, cfg, camp, practice, planeKey) : [
    [mui.date, '#ffd24a'], [mui.goal, '#fff'],
    ...(practice ? [['연습 — 전황에 반영되지 않는다', '#ffd24a']] : []),
    ...(gnd ? [
      [`적: Do 17 ×${cfg.bombers}`, '#ff9a8a'],
      [`호위: ${ww2EscortList(cfg).map((e) => `${ww2ShortName(e.key)} ×${e.count}`).join(' · ')}`, '#ff9a8a'],
      [`아군: Spitfire ×${wingmen + 1} · ${cfg.fieldName}`, '#8de4ff'],
      [`승리: 피해 ${ww2Pct(verdict.win.damage)} 이하 · 저지 ${verdict.win.stopped}기`, '#bfe8d0'],
      [`대승: 피해 ${ww2Pct(verdict.great.damage)} 이하 · 저지 ${verdict.great.stopped}기`, '#bfe8d0'],
    ] : [
      [`적: Do 17 ×${cfg.bombers} · ${ww2EscortList(cfg).map((e) => `${ww2ShortName(e.key)} ×${e.count}`).join(' · ')}`, '#ff9a8a'],
      [`아군: Spitfire ×${wingmen + 1} · 상선 ${cfg.ships}척`, '#8de4ff'],
      ['승리: 침몰 1척 이하 · 저지 1기', '#bfe8d0'], ['대승: 침몰 0 · 저지 2기', '#bfe8d0'],
    ]),
    [`Do 17 은 명중 점수 ${cfg.abortHits}이면 이탈`, '#ffd24a'], [`(아군 탄 ${cfg.mateShare}발을 1발로 센다)`, '#ffd24a'],
    ['비행장에 착륙하면 재보급·수리', '#bfe8d0'], ['탈출하거나 격추되면', '#bfe8d0'], ['남은 아군기로 옮긴다', '#bfe8d0'],
    ...(practice ? [['조종사 · 기체 수는 그대로', '#8de4ff']] : [
      [`전대 조종사 ${S.pilots} / ${WW2_PILOTS}명`, '#8de4ff'], ['(경상 1회 · 중상 2회 결장)', '#8de4ff'],
      ...(S.pilots ? [] : [['조종사 0명: 이번 출격은 자동 패배', '#ff6a5a'], [`그 다음 출격에 ${WW2_PILOTS}명 충원`, '#ff6a5a']]),
    ]),
  ];
  const briefTop = mainY + 122, briefEnd = mainY + mainH - 32;
  let lines = brief, pitch = 22;
  if (waves) {   // 줄이 많다: 간격을 좁히고, 그래도 넘치면 뒤쪽의 덜 중요한 줄(세 번째 값 true)부터 뺀다
    const cap = () => Math.floor((briefEnd - 1 - briefTop) / 15) + 1;
    lines = brief.slice();
    for (let k = lines.length - 1; k >= 0 && lines.length > cap(); k--) if (lines[k][2]) lines.splice(k, 1);
    pitch = clamp((briefEnd - 1 - briefTop) / Math.max(1, lines.length - 1), 15, 22);
  }
  lines.forEach(([t, col], i) => {
    const y = briefTop + i * pitch;
    if (y < briefEnd) txtFit(ctx, t, leftX + 16, y, leftW - 32, col, 'left', pitch >= 19 ? 12 : 11, 8.5);
  });
  const foeKeys = waves ? [...new Set(cfg.waves.reduce((a, w) => a.concat(w.bombers, w.escorts), []).map((g) => g.key))] : ['do17z', ...ww2EscortList(cfg || {}).map((e) => e.key)];
  const foes = bob ? foeKeys.map((k) => WW2_AIRCRAFT[k].name).join(' · ') : foe.name;
  txtFit(ctx, cq ? '적 없음 — 착함 연습' : o.mode === 'free' ? '상대 없음' : pac ? '상대: Zero · 히류 · 아카기 (일본 해군)' : `상대: ${foes} (Luftwaffe)`, leftX + 14, mainY + mainH - 10, leftW - 28, '#9ab', 'left', 11, 8);

  // 중: 3D 전시
  drawChamferBox(ctx, centerX, mainY, centerW, mainH, 'rgba(8, 22, 18, 0.88)', 'rgba(90, 200, 145, 0.5)', 14, 1.8);
  txtFit(ctx, spec.name, centerX + 24, mainY + 38, centerW - 48, '#fff', 'left', 32, 15);
  const gun0 = spec.guns[0];
  txtFit(ctx, pac ? `미 해군 뇌격기 / ${spec.engine.name} · ${gun0.name} ×${gun0.pos.length} · ${spec.ordnance.name} 어뢰` : cq ? `미 해군 함상 급강하 폭격기 / ${spec.engine.name} · ${gun0.name} ×${gun0.pos.length}` : `영국 단발 저익 요격 전투기 / ${spec.engine.name} · ${gun0.name} ×${gun0.pos.length}`, centerX + 24, mainY + 62, centerW - 48, '#8de4ff', 'left', 14, 9.5);
  let tx = centerX + 24;
  for (const [t, col] of [[pac ? '[뇌격기]' : cq ? '[폭격기]' : '[전투기]', '#ffd24a'], [pui.tags[0], '#7dff8a'], [pui.tags[1], '#ff9a4a']]) {
    const w = measureTxtW(ctx, t, 11) + 16;
    if (tx + w > centerX + centerW - 16) break;
    ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.strokeRect(tx, mainY + 76, w, 20);
    txt(ctx, t, tx + w / 2, mainY + 90, col, 'center', 11);
    tx += w + 8;
  }
  // 런던 임무는 전황 패널이 두 줄 더 높다: 전시 기체를 제목 줄과 패널 사이 빈 곳에 맞춘다
  const tall = bob && !!cfg.city, panelTop = mainY + mainH - 86 - (ww2CampAwayText(S.camp) ? 20 : 0) - (tall ? 20 : 0);
  const cx = centerX + centerW / 2, cy = tall ? (mainY + 104 + panelTop - 4) / 2 + 10 : mainY + mainH * 0.55;
  ctx.strokeStyle = 'rgba(125,255,138,0.22)';
  for (const k of [1, 0.64]) { ctx.beginPath(); ctx.ellipse(cx, cy + 10, centerW * 0.36 * k, centerW * 0.20 * k, 0, 0, Math.PI * 2); ctx.stroke(); }
  CAM.pos = [0, 0, 0]; CAM.r = [1, 0, 0]; CAM.u = [0, 1, 0]; CAM.f = [0, 0, 1];
  const depth = 12.5 * FOCAL / Math.max(200, tall ? Math.min(centerW * 0.82, (panelTop - 4 - mainY - 104) * 1.9) : centerW * 0.82);
  const pos = [(cx - VW / 2) * depth / FOCAL, -(cy - VH / 2) * depth / FOCAL, depth];
  const yaw = S.t * 0.5, tilt = -0.42;
  let f = [Math.sin(yaw), 0, Math.cos(yaw)], u = [0, 1, 0], r = V.cross(u, f);
  f = rotV(f, [1, 0, 0], tilt); u = rotV(u, [1, 0, 0], tilt); r = rotV(r, [1, 0, 0], tilt);
  ww2DrawModel(ctx, planeKey, pos, { r, u, f });
  if (bob) ww2DrawCampaign(ctx, hits, S, camp, centerX + 12, mainY + mainH - 86, centerW - 24, 76, practice, !!cfg.city);

  // 우: 제원 · 무장 · 보조 · 출격
  drawChamferBox(ctx, rightX, mainY, rightW, mainH, 'rgba(8, 20, 16, 0.90)', 'rgba(90, 180, 130, 0.45)', 12, 1.5);
  const x = rightX + 18, w = rightW - 36;
  txt(ctx, 'PERFORMANCE SPECS', x, mainY + 26, '#7dff8a', 'left', 13);
  const launchH = 46, fixedH = 250 + launchH;
  const ammoAll = spec.guns.reduce((s, g) => s + g.ammo * g.pos.length, 0);
  const rows = [
    ['최고 속도 (해면 / 5,000m)', pui.kt, pui.bars[0], '#ffaa44'],
    ['상승률', pui.climb, pui.bars[1], '#5cf'],
    ['지속 선회 (1,000m)', pui.turn, pui.bars[2], '#7dff8a'],
    ['실속 속도 (IAS)', pui.stall, pui.bars[3], '#ffd24a'],
    pac ? ['엔진 (공랭 성형)', `${spec.engine.name} · 비상 출력 없음`, 0.50, '#8de4ff'] : ['엔진 (정격 / 비상)', `${spec.engine.name} · ${Math.round(spec.engine.wep.limit / 60)}분`, 0.60, '#8de4ff'],
    [`탄약 (${gun0.name.replace(/ Browning$/, '')} ×${gun0.pos.length})`, ww2Commas(ammoAll) + '발', clamp(ammoAll / 3200, 0, 1), '#c8ffd8'],
  ];
  const rowH = clamp(Math.floor((mainH - 44 - fixedH) / rows.length), 22, 36);
  rows.forEach((r2, i) => drawStatBar(ctx, r2[0], r2[1], r2[2], x, mainY + 48 + i * rowH, w, r2[3]));
  let y = mainY + 48 + rows.length * rowH + 6;
  txt(ctx, 'WEAPON LOADOUT', x, y + 6, '#7dff8a', 'left', 13);
  drawChamferBox(ctx, x, y + 14, w, 40, 'rgba(45, 95, 60, 0.82)', '#ff5', 7, 2);
  txtFit(ctx, '▶ SET 1', x + 12, y + 30, w - 24, '#ff5', 'left', 12, 9);
  if (cq) {
    txtFit(ctx, `${spec.ordnance.name} 폭탄 ×1 (이함 때 적재) · 착함 때는 비운다`, x + 12, y + 47, w - 24, '#fff', 'left', 12, 8.5);
    txtFit(ctx, '갑판: 248 × 26m · 제동 와이어 6줄 · 갑판 바람 15 m/s', x, y + 76, w, '#bfe8d0', 'left', 11, 8.5);
    txtFit(ctx, '목표: 2~3번 와이어 · 침하 6.5m/s 이하', x, y + 98, w, '#bfe8d0', 'left', 11, 8.5);
  } else if (pac) {
    const dr = spec.ordnance.drop;
    txtFit(ctx, `${spec.ordnance.name} 어뢰 ×1 · 전방 .30 ×${gun0.pos.length} (${gun0.ammo}발) · 후방 .30`, x + 12, y + 47, w - 24, '#fff', 'left', 12, 8.5);
    txtFit(ctx, `투하 한계: 고도 ${dr.maxAltM}m · ${dr.maxIasKmh}km/h(IAS) 이하 · 기울기 ${dr.maxBankDeg}° 이내`, x, y + 76, w, '#bfe8d0', 'left', 11, 8.5);
    txtFit(ctx, '2부는 SBD-3 (1,000lb 폭탄 · 다이브 브레이크)로 잇는다', x, y + 98, w, '#bfe8d0', 'left', 11, 8.5);
  } else {
    txtFit(ctx, `${gun0.name} ×${gun0.pos.length} (각 ${gun0.ammo}발 · 수렴 ${spec.converge}m) · GM2 조준기`, x + 12, y + 47, w - 24, '#fff', 'left', 12, 8.5);
    const beltW = (w - 18) / 4;
    Object.keys(WW2_BELTS).forEach((k, i) => ww2Button(ctx, hits, x + i * (beltW + 6), y + 60, beltW, 24, WW2_BELTS[k].name, 'belt:' + k, o.belt === k, o.belt === k ? '#7dff8a' : '#365', 11));
    txtFit(ctx, `탄띠 구성: ${ww2BeltMix(o.belt)}`, x, y + 98, w, '#bfe8d0', 'left', 11, 8.5);
  }
  y += 112;
  txt(ctx, '조작 보조', x, y + 8, '#8de4ff', 'left', 11);
  // 소리 옵션 (sound.js 가 localStorage 'ww2Sound' 에 남긴다)
  if (window.WW2Sound) ww2Button(ctx, hits, x + w - 110, y - 5, 110, 17, `소리: ${window.WW2Sound.enabled ? 'ON' : 'OFF'}`, 'sound', window.WW2Sound.enabled, window.WW2Sound.enabled ? '#7dff8a' : '#365', 11);
  const bw = (w - 6) / 2;
  [['rudder', '자동 러더'], ['radiator', '자동 냉각기'], ['smooth', '입력 완화'], ['marks', '표적 표시']].forEach(([k, label], i) => {
    ww2Button(ctx, hits, x + (i % 2) * (bw + 6), y + 14 + Math.floor(i / 2) * 28, bw, 24, `${label}: ${o[k] ? 'ON' : 'OFF'}`, 'opt:' + k, o[k], o[k] ? '#7dff8a' : '#365', 11);
  });
  if (bob) ww2Button(ctx, hits, x, y + 70, w, 24, o.ground ? '출격 방식: 비행장 스크램블 (이륙부터)' : gnd ? '출격 방식: 비행장 상공 초계 (공중 시작)' : '출격 방식: 선단 상공 초계 (공중 시작)', 'opt:ground', o.ground, o.ground ? '#7dff8a' : '#365', 11);
  drawChamferBox(ctx, x, mainY + mainH - launchH - 12, w, launchH, 'rgba(28, 92, 54, 0.94)', '#7dff8a', 8, 2);
  txtFit(ctx, '▶ [Enter] SORTIE LAUNCH (작전 출격)', x + w / 2, mainY + mainH - 12 - launchH / 2 + 5, w - 20, '#fff', 'center', 15, 10);
  hits.push({ x, y: mainY + mainH - launchH - 12, w, h: launchH, act: 'launch' });
  txtFit(ctx, 'M: 임무   |   F: 난이도   |   H: 조작   |   Enter: 출격   |   Backspace: 본편', VW / 2, VH - 18, usableW, '#bfe8d0', 'center', 13, 9);
}

// ---------- 비행 HUD ----------
// 본편 HUD 함수가 읽는 모양으로 옮긴다
function ww2HudPlayer(S) {
  const me = S.me, rhoK = Math.sqrt(ww2Rho(me.pos[1]) / 1.225);
  const vs1 = ww2StallSpeed(me);
  const tracks = {};
  if (S.tgt && S.tgt.alive && S.opts.marks && V.dist(S.tgt.pos, me.pos) <= WW2_MARK_RANGE) tracks.foe = { e: S.tgt, pos: S.tgt.pos };
  // 착함 연습: 속도 테이프는 대기속도(바람 포함), 고도 테이프는 갑판에서 바퀴까지의 높이
  const deck = me.surface;
  return {
    pos: deck ? [me.pos[0], Math.max(0, me.pos[1] - me.spec.gearH - deck.deckY), me.pos[2]] : me.pos, vel: deck ? V.sub(me.vel, deck.wind) : me.vel, f: me.B.f, G: me.G, aoa: me.alpha, aStall: me.spec.stallDeg * D2R,
    onGround: me.onGround, gear: false, ac: { fcsG: 8, optKt: deck ? Math.round(ww2DeckVref(me) * KT) : Math.round(vs1 * Math.sqrt(8) / rhoK * KT / 5) * 5 },
    radar: { tgt: tracks.foe ? 'foe' : null, tracks },
  };
}

// 적기는 붉은 상자, 아군기는 작은 파란 삼각형. 거리와 이름은 선택한 표적(T)에만 붙인다
function ww2DrawMarks(ctx, S) {
  const me = S.me, W = S.world;
  if (!S.opts.marks) return;
  for (const p of W.planes) {
    if (p === me || !p.alive || p.gone) continue;
    const d = V.dist(p.pos, me.pos), enemy = p.side === 'lw', sel = p === S.tgt;
    if (d > (enemy ? WW2_MARK_RANGE : 4000)) continue;   // 눈으로 볼 수 있는 거리까지만
    const s = proj(p.pos);
    if (!s) continue;
    if (!enemy) {
      ctx.fillStyle = 'rgba(94,200,255,0.85)';
      ctx.beginPath(); ctx.moveTo(s[0] - 4, s[1] - 14); ctx.lineTo(s[0] + 4, s[1] - 14); ctx.lineTo(s[0], s[1] - 8); ctx.fill();
      continue;
    }
    const sz = sel ? 14 : 8;
    ctx.strokeStyle = '#ff5555'; ctx.lineWidth = sel ? 1.8 : 1; ctx.strokeRect(s[0] - sz, s[1] - sz, sz * 2, sz * 2);
    if (sel) txt(ctx, `${p.spec.name} ${ww2Dist(d)}`, s[0], s[1] - sz - 6, '#ff5555', 'center', 11);
  }
  if (W.midway && W.midway.part === 1 && W.midway.hiryu) {   // 1부 표적 항모: 저공에서는 수평선에 묻혀 잘 안 보이므로 늘 위치를 알린다 (투하점 계산은 없다)
    const H = W.midway.hiryu, d = Math.hypot(H.pos[0] - me.pos[0], H.pos[2] - me.pos[2]), s = proj([H.pos[0], H.deckY + 40, H.pos[2]]);
    if (s) {
      ctx.strokeStyle = 'rgba(255,154,138,0.85)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - 6); ctx.lineTo(s[0] + 6, s[1]); ctx.lineTo(s[0], s[1] + 6); ctx.lineTo(s[0] - 6, s[1]); ctx.closePath(); ctx.stroke();
      txt(ctx, `히류 ${ww2Dist(d)}`, s[0], s[1] - 11, '#ff9a8a', 'center', 10);
    }
  } else if (W.midway) {   // 표적 항모: 멀 때만 위치를 알린다 (가까우면 조준을 돕지 않게 지운다)
    const ak = W.midway.akagi, d = V.dist(ak.pos, me.pos), s = proj([ak.pos[0], ak.deckY + 60, ak.pos[2]]);
    if (s && d > 2500 && !ak.fire) {
      ctx.strokeStyle = 'rgba(255,154,138,0.85)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - 6); ctx.lineTo(s[0] + 6, s[1]); ctx.lineTo(s[0], s[1] + 6); ctx.lineTo(s[0] - 6, s[1]); ctx.closePath(); ctx.stroke();
      txt(ctx, `아카기 ${ww2Dist(d)}`, s[0], s[1] - 11, '#ff9a8a', 'center', 10);
    }
  }
  if (W.deck) {
    const sh = W.deck.ship, d = V.dist(sh.pos, me.pos), s = proj([sh.pos[0], sh.deckY + 40, sh.pos[2]]);
    if (s && d > 600) {
      ctx.strokeStyle = 'rgba(125,255,138,0.85)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - 6); ctx.lineTo(s[0] + 6, s[1]); ctx.lineTo(s[0], s[1] + 6); ctx.lineTo(s[0] - 6, s[1]); ctx.closePath(); ctx.stroke();
      txt(ctx, `ENTERPRISE ${ww2Dist(d)}`, s[0], s[1] - 11, '#7dff8a', 'center', 10);
    }
  }
  const F = W.field;
  if (F) {
    const at = [F.x, 60, F.z], s = proj(at), d = Math.hypot(F.x - me.pos[0], F.z - me.pos[2]);
    if (s && d > 900) {
      ctx.strokeStyle = 'rgba(125,255,138,0.85)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - 6); ctx.lineTo(s[0] + 6, s[1]); ctx.lineTo(s[0], s[1] + 6); ctx.lineTo(s[0] - 6, s[1]); ctx.closePath(); ctx.stroke();
      txt(ctx, `비행장 ${ww2Dist(d)}`, s[0], s[1] + 19, '#7dff8a', 'center', 10);
    }
  }
}
// 기수 앞(총구 방향)에 있는 적과 그 거리. 조준할 상대가 없으면 null
function ww2SightTarget(S) {
  const me = S.me;
  let best = null, bestA = 12 * D2R;
  for (const p of S.world.planes) {
    if (p.side === me.side || !p.alive || p.gone) continue;
    const rel = V.sub(p.pos, me.pos), d = V.len(rel);
    if (d >= 1000) continue;
    const a = V.angle(rel, me.B.f);
    if (a < bestA) { bestA = a; best = { e: p, d }; }
  }
  return best;
}
// 조준기 제원이 없는 기체(TBD-1)의 표시값: SBD 의 Mk III 와 같은 원 · 거리 막대 (게임 설계값)
const WW2_SIGHT_FALLBACK = { ringDeg: 3.4, span: 12.0, range: 250 };
function ww2DrawSight(ctx, S) {
  const me = S.me, sight = me.spec.sight || WW2_SIGHT_FALLBACK, hit = ww2SightTarget(S), range = hit ? hit.d : null;
  // 외부 시점에서는 카메라가 총구선 위에 있지 않으므로 표적 거리의 점에 맞춰야 어긋나지 않는다
  const D = range == null ? sight.range : clamp(range, 100, 600);
  const at = V.add(me.pos, V.add(V.mul(me.B.f, D), V.mul(me.B.u, me.spec.cockpit[1])));
  const c = toCam(at);
  if (c[2] < 1) return;
  const aim = toScr(c);
  const scale = D / Math.max(1, V.dist(at, CAM.pos));
  const rad = Math.tan(sight.ringDeg * D2R) * scale * FOCAL;
  const gap = (sight.span / 2) / sight.range * scale * FOCAL;
  const inRange = range != null && range <= 300;
  const col = inRange ? '#7dff8a' : 'rgba(255,170,60,0.9)';
  ctx.strokeStyle = col; ctx.lineWidth = inRange ? 2.2 : 1.6; ctx.beginPath();
  ctx.arc(aim[0], aim[1], rad, 0, Math.PI * 2);
  ctx.moveTo(aim[0] - rad - 12, aim[1]); ctx.lineTo(aim[0] - gap, aim[1]); ctx.moveTo(aim[0] + gap, aim[1]); ctx.lineTo(aim[0] + rad + 12, aim[1]);
  // 거리 막대 끝: 적 전투기 날개가 두 눈금에 닿으면 250m
  ctx.moveTo(aim[0] - gap, aim[1] - 5); ctx.lineTo(aim[0] - gap, aim[1] + 5); ctx.moveTo(aim[0] + gap, aim[1] - 5); ctx.lineTo(aim[0] + gap, aim[1] + 5);
  ctx.stroke();
  ctx.fillStyle = col; ctx.fillRect(aim[0] - 1.5, aim[1] - 1.5, 3, 3);
  if (range != null) txt(ctx, `RNG ${Math.round(range / 10) * 10}m${inRange ? ' · 사거리 안' : ''}`, aim[0], aim[1] + rad + 18, inRange ? '#7dff8a' : '#ffd24a', 'center', 13);
}function ww2DrawDoll(ctx, me, cx, cy) {
  ctx.fillStyle = 'rgba(4, 12, 10, 0.85)'; ctx.beginPath(); ctx.arc(cx, cy, 41, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.28)'; ctx.lineWidth = 1; ctx.stroke();
  const part = (name, pts) => {
    const h = name ? ww2Health(me, name) : 1;
    ctx.beginPath(); pts.forEach(([dx, dy], i) => (i ? ctx.lineTo(cx + dx, cy + dy) : ctx.moveTo(cx + dx, cy + dy))); ctx.closePath();
    ctx.fillStyle = h <= 0 ? 'rgba(120, 20, 24, 0.9)' : h < 0.6 ? 'rgba(150, 110, 20, 0.85)' : 'rgba(40, 150, 80, 0.55)';
    ctx.fill();
    ctx.strokeStyle = h <= 0 ? '#ff5555' : h < 0.6 ? '#ffd24a' : '#7dff8a'; ctx.lineWidth = 1.2; ctx.stroke();
  };
  part('wingL', [[-4, -8], [-18, -7], [-31, -1], [-34, 3], [-24, 5], [-4, 5]]);
  part('wingR', [[4, -8], [18, -7], [31, -1], [34, 3], [24, 5], [4, 5]]);
  part('tail', [[-3, 20], [-14, 24], [-13, 29], [13, 29], [14, 24], [3, 20]]);
  part(null, [[-4, -10], [4, -10], [3, 24], [-3, 24]]);
  part('engine', [[-4, -26], [0, -31], [4, -26], [5, -10], [-5, -10]]);
  part('fuel', [[-4, -9], [4, -9], [4, -2], [-4, -2]]);
  part('pilot', [[-3, 0], [3, 0], [3, 10], [-3, 10]]);
}

function ww2DrawPanels(ctx, S) {
  const me = S.me, W = S.world;
  const py = VH - 175, ph = 155;
  // 좌하: 엔진 · 미끄럼계 (본편의 레이더 자리)
  drawChamferBox(ctx, 16, py, 224, ph, 'rgba(5, 16, 12, 0.82)', 'rgba(90, 200, 135, 0.5)', 9, 1.5);
  txt(ctx, `ENGINE // ${me.spec.engine.name.toUpperCase()}`, 28, py + 17, '#7dff8a', 'left', 11);
  txt(ctx, `${me.spec.engine.liquidCooled === false ? '실린더' : '냉각수'} ${Math.round(me.temp)}°C`, 28, py + 36, me.temp > 112 ? '#ff5555' : '#cfe8d8', 'left', 12);
  txt(ctx, `냉각기 ${Math.round(me.rad * 100)}% ${me.assist.radiator ? '(자동)' : '[R]'}`, 228, py + 36, '#9bc', 'right', 11);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(28, py + 42, 200, 6);
  ctx.fillStyle = me.temp > 112 ? '#ff5555' : '#7dff8a'; ctx.fillRect(28, py + 42, 200 * clamp((me.temp - 40) / 100, 0, 1), 6);
  const fuelK = me.fuel / me.spec.fuel, fuelCol = fuelK < 0.15 ? '#ff5555' : '#cfe8d8';
  txt(ctx, `연료 ${Math.round(me.fuel)}kg`, 28, py + 66, fuelCol, 'left', 12);
  txt(ctx, `${Math.round(fuelK * 100)}%`, 228, py + 66, fuelCol, 'right', 11);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(28, py + 72, 200, 6);
  ctx.fillStyle = fuelK < 0.15 ? '#ff5555' : '#ffd24a'; ctx.fillRect(28, py + 72, 200 * clamp(fuelK, 0, 1), 6);
  const trouble = [];
  if (me.hp.engine <= 0) trouble.push('엔진 정지');
  if (me.cut) trouble.push('연료 끊김');
  if (me.coolantLeak) trouble.push(`냉각수 ${Math.round(me.coolant * 100)}%`);
  if (me.leakFixed + me.leakSeal > 0.005) trouble.push('연료 누출');
  txtFit(ctx, trouble.length ? '⚠ ' + trouble.join(' · ') : '연료 · 냉각 정상', 28, py + 94, 200, trouble.length ? '#ff6a4a' : '#9bc', 'left', 11, 8.5);
  const bx = 128;
  txt(ctx, `SLIP (공 쪽 러더)`, bx, py + 116, '#9bc', 'center', 10);
  ctx.strokeStyle = 'rgba(125,255,138,0.6)'; ctx.lineWidth = 1.2; ctx.strokeRect(bx - 70, py + 124, 140, 18);
  ctx.beginPath(); ctx.moveTo(bx - 11, py + 124); ctx.lineTo(bx - 11, py + 142); ctx.moveTo(bx + 11, py + 124); ctx.lineTo(bx + 11, py + 142); ctx.stroke();
  ctx.fillStyle = '#f2f7f4'; ctx.beginPath(); ctx.arc(bx + clamp(me.beta * R2D * 9, -60, 60), py + 133, 8, 0, Math.PI * 2); ctx.fill();

  // 기체 상태
  const px = 250, pw = 246;
  drawChamferBox(ctx, px, py, pw, ph, 'rgba(5, 16, 12, 0.82)', 'rgba(90, 200, 135, 0.5)', 9, 1.5);
  txtFit(ctx, me.spec.name.toUpperCase(), px + 12, py + 17, pw - 110, '#7dff8a', 'left', 12, 8.5);
  txtFit(ctx, me.assist.rudder ? 'RUDDER AUTO' : 'RUDDER MAN', px + pw - 10, py + 17, 92, me.assist.rudder ? '#8ab' : '#fa4', 'right', 11, 8.5);
  ctx.strokeStyle = 'rgba(125,255,138,0.22)'; ctx.beginPath(); ctx.moveTo(px + 8, py + 23); ctx.lineTo(px + pw - 8, py + 23); ctx.stroke();
  ww2DrawDoll(ctx, me, px + 46, py + 68);
  const rx = px + 96, rw = pw - 108;
  const wep = me.wep && me.throttle > 0.95;
  txt(ctx, `THR ${Math.round(me.throttle * 100)}%`, rx, py + 40, '#9bc', 'left', 11);
  txt(ctx, wep ? 'BOOST ON' : 'RATED', rx + rw, py + 40, wep ? '#ff7b33' : '#7dff8a', 'right', 11);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(rx, py + 44, rw, 7);
  ctx.fillStyle = wep ? '#ff7b33' : '#7dff8a'; ctx.fillRect(rx, py + 44, rw * me.throttle, 7);
  txt(ctx, 'BOOST', rx, py + 66, '#9bc', 'left', 11);
  txt(ctx, me.wepLeft <= 0 ? '제한 초과' : `${Math.ceil(me.wepLeft)}s`, rx + rw, py + 66, me.wepLeft <= 0 ? '#ff5555' : '#ffd24a', 'right', 11);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(rx, py + 70, rw, 6);
  ctx.fillStyle = '#ffd24a'; ctx.fillRect(rx, py + 70, rw * me.wepLeft / me.spec.engine.wep.limit, 6);
  const hurt = Object.keys(me.hp).filter((k) => ww2Health(me, k) < 0.6).map((k) => WW2_PART_NAMES[k]);
  txtFit(ctx, hurt.length ? 'DMG: ' + hurt.join(' · ') : 'SYS: ALL NOMINAL', rx, py + 93, rw, hurt.length ? '#ff6a4a' : '#7dff8a', 'left', 10, 8);
  let pillX = px + 12;
  const config = me.spec.diveBrake && (me.diveBrake || me.diveBrakeExt > 0) ? `DIVE BRK ${Math.round(me.diveBrakeExt * 100)}%`
    : me.brake && me.onGround ? 'BRAKE' : me.gear && me.flaps ? 'GEAR·FLAP' : me.gear ? 'GEAR:DN' : me.flaps ? 'FLAP:DN' : 'CLEAN';
  for (const [t, col] of [[me.spin ? 'SPIN!' : me.stalled ? 'STALL' : me.onGround ? 'GROUND' : 'FLY:OK', me.spin || me.stalled ? '#ff5555' : '#7dff8a'], [config, '#5cf'], [me.wep ? 'BOOST:ARM' : 'BOOST:OFF', me.wep ? '#ff7b33' : '#789']]) {
    const w2 = Math.ceil(measureTxtW(ctx, t, 10)) + 12;
    ctx.fillStyle = 'rgba(14, 34, 26, 0.9)'; ctx.fillRect(pillX, py + 125, w2, 20);
    ctx.strokeStyle = col; ctx.strokeRect(pillX, py + 125, w2, 20);
    txt(ctx, t, pillX + w2 / 2, py + 139, col, 'center', 10);
    pillX += w2 + 5;
  }

  // 우하: 무장
  const wl = me.spec.guns.map((g, i) => [4, `${g.name} ×${g.pos.length}`, me.ammo[i]]);
  if (me.spec.ordnance) wl.push(['L', `${me.spec.ordnance.name} ${me.spec.ordnance.type === 'torpedo' ? '어뢰' : '폭탄'}`, me.ordnance ? 1 : 0]);   // 투하 무장 (미드웨이 SBD 폭탄 · TBD 어뢰)
  const rowH = 22, wh = 28 + (wl.length + 1) * rowH + 6, ww = 250, wx = VW - ww - 16, wy = VH - wh - 20;
  drawChamferBox(ctx, wx, wy, ww, wh, 'rgba(5, 16, 12, 0.82)', 'rgba(90, 200, 135, 0.5)', 9, 1.5);
  txt(ctx, 'WEAPONS BAY // LOADOUT', wx + 12, wy + 17, '#7dff8a', 'left', 11);
  let ry = wy + 24;
  for (const [n, nm, cnt] of wl) {
    drawChamferBox(ctx, wx + 6, ry, ww - 12, rowH - 2, 'rgba(45, 105, 65, 0.85)', '#ffea55', 4, 1.6);
    txt(ctx, `[${n}]`, wx + 13, ry + 14, '#fff', 'left', 12);
    txtFit(ctx, nm, wx + 40, ry + 14, ww - 92, '#ffea55', 'left', 12, 9);
    txt(ctx, String(cnt), wx + ww - 14, ry + 14, cnt > 0 ? '#fff' : '#ff5555', 'right', 13);
    ry += rowH;
  }
  // 다음 탄종: 첫 탄띠 기총의 1번 총 기준. ww2BeltKind 는 순환 칸을 넘기므로 부르지 않고 읽기만 한다
  const gi = me.spec.guns.findIndex((g) => g.belt), belt = gi >= 0 && me.ammo[gi] > 0 && WW2_BELTS[me.belt];
  txtFit(ctx, `명중 ${me.hits} / 발사 ${me.fired}`, wx + 14, ry + 14, belt ? ww - 100 : ww - 26, '#8ab', 'left', 11, 8.5);
  if (belt) {
    const [abbr, col] = WW2_ROUND_UI[belt.rounds[me.beltPos[gi][0] % belt.rounds.length]];
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(wx + ww - 68, ry + 10, 3.5, 0, Math.PI * 2); ctx.fill();
    txt(ctx, `다음 ${abbr}`, wx + ww - 14, ry + 14, col, 'right', 11);
  }

  // 좌상: 임무 카드
  const cardW = Math.min(430, Math.floor(VW * 0.34)), mode = WW2_MODE_UI[W.mode], cfg = ww2MissionCfg(W.mode);
  const mw1 = W.midway && W.midway.part === 1 ? W.midway : null;   // 미드웨이 1부: 고공 Zero 게이지 막대가 한 줄 더 든다
  const multi = ww2IsWaves(cfg) || !!W.midway || !!W.deck, cardH = mw1 ? 102 : multi ? 84 : 64;   // 여러 차례 공습 · 미드웨이는 한 줄이 더 든다
  drawChamferBox(ctx, 16, 14, cardW, cardH, 'rgba(6, 18, 14, 0.78)', '#7dff8a', 8, 1.6);
  ctx.fillStyle = '#7dff8a'; ctx.fillRect(16, 14, 4, cardH);
  txtFit(ctx, (mw1 ? mode.card1 : mode.card) + (cfg && S.practice ? ' · 연습' : ''), 28, 32, cardW - 20, '#7dff8a', 'left', 13, 9.5);
  const lw = W.planes.filter((p) => p.side === 'lw');
  let line2 = '실속 · 스핀 · 사격 연습', line3 = '영국 해협 상공  ·  북쪽이 영국 해안', line4 = null;
  if (mw1) {
    // 어뢰 · VT-3 생존 / 고도 · 속도 · 히류 거리 / 고공 Zero 게이지 (막대는 아래)
    const chk = ww2MidwayDropCheck(W, me), pd = mw1.playerDrop, alive = mw1.vt3.filter((p) => p.alive).length;
    const low = mw1.zeros.filter((z) => z.alive && !z.gone && !z.mwLeave).length, hz = ww2MidwayHighZero(mw1), H0 = WW2_MIDWAY1.highZero;
    line2 = `어뢰 ${me.ordnance ? `${me.spec.ordnance.name} 장착 [L]` : pd ? (pd.ok ? '투하함' : '투하 — 파손') : '없음'}  ·  VT-3 생존 ${alive}/${mw1.vt3.length}`;
    line3 = `고도 ${Math.round(me.pos[1])}m  ·  ${Math.round(me.ias * 3.6)}km/h IAS  ·  히류 ${ww2Dist(chk.dist)}${chk.inZone ? ' (투하 지점)' : ''}`;
    line4 = `고공 Zero ${hz} / ${H0}  ·  내려온 Zero ${low}기`;
    const bx = 28, by = 96, bw = cardW - 40;
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(bx, by, bw, 7);
    ctx.fillStyle = hz > H0 * 0.5 ? '#ff9a8a' : hz > 0 ? '#ffd24a' : '#7dff8a'; ctx.fillRect(bx, by, bw * clamp(mw1.highZero / H0, 0, 1), 7);
    ctx.strokeStyle = 'rgba(255,154,138,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, 7);
  } else if (W.deck) {
    const d = W.deck, ps = me.deck, sh = d.ship;
    const PH = { approach: '접근', rollout: ps.bolter ? '볼터' : '갑판 활주', trap: '제동', stopped: '착함 완료', launch: '이함 대기', airborne: '이함 상승', failed: '실패' };
    line2 = `${PH[d.phase]}  ·  착함 ${d.landings.length}  ·  이함 ${d.launches}  ·  실패 ${d.crashes}${d.auto ? '  ·  자동 조종' : ''}`;
    line3 = `갑판 위 ${Math.max(0, Math.round(me.pos[1] - me.spec.gearH - sh.deckY))}m  ·  ${Math.round(me.ias * KT)}kt (목표 ${Math.round(ww2DeckVref(me) * KT)})  ·  침하 ${Math.max(0, -me.vel[1]).toFixed(1)}m/s  ·  함미 ${ww2Dist(Math.max(0, -sh.halfL - ps.z))}`;
    line4 = `착륙장치 ${me.gear ? '내림' : '올림 [G]'}  ·  플랩 ${me.flaps ? '내림' : '올림 [K]'}  ·  고리 ${me.hook ? '내림' : '올림'}${d.last ? `  ·  직전 ${d.last.wire ? d.last.wire + '번 와이어' : '와이어 없음'} ${d.last.sink.toFixed(1)}m/s 중심 ${Math.abs(d.last.offset).toFixed(1)}m` : ''}`;
  } else if (W.midway) {
    // 폭탄 · 브레이크 / 고도 · 속도 · 강하각 / 아카기 거리와 상태
    const mw = W.midway, ak = mw.akagi, pb = mw.playerBomb, spd = Math.max(1, V.len(me.vel));
    const dive = Math.round(-Math.asin(clamp(me.vel[1] / spd, -1, 1)) * R2D);
    const brk = me.diveBrakeExt >= 0.999 ? '폄' : me.diveBrakeExt <= 0.001 ? (me.diveBrake ? '펴는 중' : '접힘') : `${me.diveBrake ? '펴는 중' : '접는 중'} ${Math.round(me.diveBrakeExt * 100)}%`;
    line2 = `폭탄 ${me.ordnance ? `${me.spec.ordnance.name} 장착 [L]` : pb.released ? (pb.hit ? '명중' : pb.local ? '빗나감' : '낙하 중') : '없음'}  ·  브레이크 ${brk} [J]`;
    line3 = `고도 ${Math.round(me.pos[1])}m  ·  ${Math.round(me.ias * 3.6)}km/h IAS  ·  강하각 ${dive}°`;
    const d = Math.hypot(ak.pos[0] - me.pos[0], ak.pos[2] - me.pos[2]);
    line4 = mw.phase === 'sbd' ? `아카기 수평 ${ww2Dist(d)}  ·  ${mw.wingBombs.length ? mw.wingBombs.map((b) => (b.role === 'lead' ? '1번기' : '3번기') + ' 빗나감').join(' · ') : '1번기가 먼저 들어간다'}`
      : pb.hit ? '아카기 비행갑판 명중 · 화재' : '아카기 건재';
  } else if (multi) {
    // 현재 파 이름, 기종별 남은 폭격기(폭탄을 안 버리고 살아 있는 기체), 저지 · 호위기 · 아군기, 목표 피해율 · 남은 목표, 도시 피해
    const wv = ww2CurWave(W), bombers = lw.filter((p) => p.spec.bomber), keys = [...new Set(bombers.map((p) => p.key))];
    const armedBy = (k) => bombers.filter((p) => p.key === k && p.alive && !p.released && !p.aborted).length;
    const stopped = bombers.filter((p) => !p.released && (p.aborted || !p.alive)).length;
    const escorts = lw.filter((p) => !p.spec.bomber && p.alive).length;
    const mates = W.planes.filter((p) => p.side === 'raf' && !p.wing);
    const targets = ww2GroundTargets(W).filter((q) => q.wave === W.wave);
    const head = `${W.wave + 1}/${cfg.waves.length}파 ${wv.name} ${wv.time}`;
    line2 = W.resolved ? `${head}  ·  폭격 종료  ·  ${ww2HasNextWave(W) ? '착륙하면 다음 공습' : '착륙하면 귀환'}`
      : `${head}  ·  남은 폭격기 ${keys.map((k) => `${ww2ShortName(k)} ×${armedBy(k)}`).join(' · ') || '없음'}`;
    line3 = `저지 ${stopped}/${bombers.length}  ·  ${W.escortHome ? '호위기 귀환' : `호위기 ${escorts}기`}  ·  아군기 ${mates.filter((p) => p.alive).length}/${mates.length}`;
    line4 = `목표 피해 ${ww2Pct(ww2AirfieldDamage(W))}  ·  남은 목표 ${targets.filter((q) => !q.destroyed).length}/${targets.length}  ·  도시 피해 ${ww2Pct(ww2CityDamage(W))}`;
  } else if (W.mode === 'duel') {
    const foe = W.planes[1];
    line2 = `적기 ${foe.alive ? 1 : 0}기 (${foe.spec.name})`;
  } else if (cfg) {
    const bombers = lw.filter((p) => p.spec.bomber), armed = bombers.filter((p) => p.alive && !p.released && !p.aborted).length;
    const stopped = bombers.filter((p) => !p.released && (p.aborted || !p.alive)).length, gnd = ww2IsGround(cfg);
    const escorts = lw.filter((p) => !p.spec.bomber && p.alive).length;
    line2 = W.resolved ? `폭격 종료  ·  저지 ${stopped}/${bombers.length}  ·  착륙하면 귀환`
      : `폭탄 실은 Do 17 ${armed}기  ·  저지 ${stopped}  ·  ${gnd ? '호위기' : 'Bf 109'} ${escorts}기`;
    const mates = `아군기 ${W.planes.filter((p) => p.side === 'raf' && p.alive).length}/${W.planes.filter((p) => p.side === 'raf').length}`;
    if (gnd) {
      const targets = ww2GroundTargets(W);
      line3 = `비행장 피해 ${ww2Pct(ww2AirfieldDamage(W))}  ·  남은 목표 ${targets.filter((t) => !t.destroyed).length}/${targets.length}  ·  ${mates}`;
    } else line3 = `상선 ${W.ships.filter((x) => !x.sunk).length}/${W.ships.length}척  ·  ${mates}`;
  }
  txtFit(ctx, line2, 28, 51, cardW - 20, '#e8f6ee', 'left', 12, 9);
  txtFit(ctx, line3, 28, 69, cardW - 20, '#8de4ff', 'left', 11, 8.5);
  if (line4) txtFit(ctx, line4, 28, 87, cardW - 20, W.deck ? '#bfe8d0' : '#ff9a8a', 'left', 11, 8.5);
  // 우상: 난이도 카드
  const sk = WW2_SKILL_UI[S.opts.skill], bw = 264, bX = VW - bw - 16;
  drawChamferBox(ctx, bX, 14, bw, 56, 'rgba(6, 18, 14, 0.78)', 'rgba(125, 255, 138, 0.45)', 7, 1.4);
  txt(ctx, `DIFF: ${sk[0]}`, bX + 12, 31, sk[1], 'left', 12);
  txt(ctx, 'VISUAL', bX + bw - 12, 31, '#7dff8a', 'right', 11.5);
  txt(ctx, `SCORE / KILLS: ${W.planes.filter((p) => p.side === 'lw' && !p.alive && p.byPlayer).length}`, bX + 12, 47, '#cfe8d8', 'left', 11);
  const t = Math.floor(W.t);
  txt(ctx, `T+${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')} · CLEAR`, bX + 12, 62, '#8de4ff', 'left', 9.5);
}

function ww2DrawWarnings(ctx, S) {
  const me = S.me, warn = [];
  if (me.fire > 0) warn.push(['⚠ ENGINE FIRE — 화재', '#ff3333', 100]);
  if (me.spin) warn.push(['⚠ SPIN — 반대쪽 러더(Q/E) + 조종간 살짝 앞으로', '#ff2233', 95]);
  else if (me.stalled) warn.push(['STALL WARNING', '#ffaa33', 70]);
  else if (me.buffet > 0.3) warn.push(['BUFFET — 실속 직전', '#ffaa33', 60]);
  if (me.cut) warn.push(['ENGINE CUT — 음의 G', '#ff6644', 80]);
  if (me.temp > 112) warn.push(['COOLANT OVERHEAT', '#ff3333', 75]);
  if (me.hp.engine <= 0 || me.fuel <= 0) warn.push(['ENGINE STOPPED — 활공 착륙(G) 또는 탈출', '#ff3333', 98]);
  else if (me.coolantLeak) warn.push(['COOLANT LEAK — 출력을 줄여라', '#ffaa33', 66]);
  if (me.wep && me.wepLeft <= 0 && me.throttle > 0.95) warn.push(['BOOST OVER LIMIT — 엔진 손상 위험', '#ff3333', 85]);
  if (me.pos[1] < 400 && me.vel[1] < -15) warn.push(['⚠ PULL UP', '#ff2233', 99]);
  if (me.fuel < me.spec.fuel * 0.15) warn.push(['LOW FUEL — 비행장에서 재보급', '#ffaa33', 65]);
  const F = S.world.field;
  if (F && !me.gear && !me.onGround && me.pos[1] < 120 && me.vel[1] < 0 && Math.hypot(me.pos[0] - F.x, me.pos[2] - F.z) < 2500) warn.push(['⚠ GEAR UP — G 키', '#ff6644', 90]);
  if (S.world.deck && !me.gear && !me.onGround && me.pos[1] < S.world.deck.ship.deckY + 150 && S.world.deck.task === 'land') warn.push(['▼ GEAR UP — G 키', '#ff6644', 90]);
  warn.sort((a, b) => b[2] - a[2]);
  warn.slice(0, 3).forEach(([s, c], i) => {
    if ((s.includes('PULL UP') || s.includes('SPIN')) && ((S.world.t * 7) | 0) % 2 !== 0) return;
    const bw = Math.min(VW - 40, Math.max(240, Math.ceil(measureTxtW(ctx, s, 14)) + 36)), y = 72 + i * 28;
    drawChamferBox(ctx, VW / 2 - bw / 2, y, bw, 24, 'rgba(28, 6, 8, 0.85)', c, 5, 1.8);
    txtFit(ctx, s, VW / 2, y + 17, bw - 22, c, 'center', 14, 9.5);
  });
}
// 재보급 진행 · 탈출 확인 · 빨리 감기 안내
function ww2DrawNotices(ctx, S) {
  const me = S.me, W = S.world;
  let y = VH * 0.68;
  const box = (text, col, k) => {
    const bw = Math.min(VW - 40, 420);
    drawChamferBox(ctx, VW / 2 - bw / 2, y, bw, 36, 'rgba(6, 18, 14, 0.88)', col, 6, 1.8);
    if (k != null) { ctx.fillStyle = col; ctx.fillRect(VW / 2 - bw / 2 + 12, y + 27, (bw - 24) * clamp(k, 0, 1), 4); }
    txtFit(ctx, text, VW / 2, y + 20, bw - 24, col, 'center', 14, 9.5);
  };
  if (W.deck) ww2DrawDeckNotices(ctx, S, box, (v) => { y = v; });
  else if (S.fast) box('남은 전투를 빨리 감는 중 (8배속)', '#8de4ff');
  else if (S.bailArm) box('Backspace / End 를 한 번 더 누르면 탈출', '#ff6a5a');
  else if (me.rearmT > 0) box(`재보급 · 수리 중 ${Math.round(me.rearmT / WW2_FIELD.rearmT * 100)}%`, '#7dff8a', me.rearmT / WW2_FIELD.rearmT);
  else if (!me.alive && !W.playerOut && !W.over && me.hp.pilot > 0 && me.pos[1] > 1.5) box('Backspace 두 번(End 두 번)으로 탈출!', '#ff6a5a');
  else if (W.midway && W.midway.part === 1 && me.alive && !W.playerOut && me.ordnance && me.spec.ordnance.drop) {
    // 어뢰 투하 한계: 고도 · 속도 · 기울기가 각각 안인가, 투하 지점(히류 1.4km 안)인가
    const c = ww2MidwayDropCheck(W, me), D = me.spec.ordnance.drop, mark = (v) => (v ? ' 안' : ' 밖');
    const head = c.ok ? (c.inZone ? '투하 가능' : '투하 가능 · 투하 지점 밖') : '투하 불가';
    // 좁은 화면(본편 무전 창이 가운데 아래로 올라오는 폭)에서는 무전에 가려지므로 경고 줄 아래(위쪽)에 둔다
    if (VW + 170 < 1288) y = 160;
    // 올림: 15.3m 를 '15/15m 밖' 으로 적지 않는다
    box(`${head} · 고도 ${Math.ceil(c.alt)}/${D.maxAltM}m${mark(c.altOk)} · ${Math.ceil(c.kmh)}/${D.maxIasKmh}km/h${mark(c.iasOk)} · 기울기 ${Math.ceil(c.bank)}/${D.maxBankDeg}°${mark(c.bankOk)}`,
      c.ok ? (c.inZone ? '#7dff8a' : '#ffd24a') : '#ff9a8a');
  }
  else if (me.alive && !W.playerOut && me.gear && !me.onGround) {
    const kt = Math.round(me.ias * KT), sink = Math.max(0, -me.vel[1]), ok = kt >= 80 && kt <= 110 && sink <= WW2_FM.maxSink;
    box(`접근 ${kt}kt (80~110)  ·  침하 ${sink.toFixed(1)}m/s (${WW2_FM.maxSink} 이하)  ·  플랩 ${me.flaps ? '내림' : '[K]'}`, ok ? '#7dff8a' : '#ffd24a');
  }
}

// 착함 연습 알림: LSO 신호(화면 위쪽 큰 글씨), 접근 속도 · 침하, 착함 결과, 이함 안내, 자동 조종
function ww2DrawDeckNotices(ctx, S, box, moveTo) {
  const me = S.me, W = S.world, d = W.deck, ps = me.deck;
  if (d.lso.text && d.phase === 'approach') {
    const col = ['#7dff8a', '#7dff8a', '#ffd24a', '#ff5a4a'][d.lso.level], bw = Math.min(VW - 40, 460), ly = 132;
    drawChamferBox(ctx, VW / 2 - bw / 2, ly, bw, 40, 'rgba(6, 18, 14, 0.82)', col, 6, 2);
    txtFit(ctx, `LSO  ${d.lso.text}`, VW / 2, ly + 26, bw - 24, col, 'center', 18, 11);
  }
  const auto = !d.auto && d.phase !== 'stopped' && d.fails[d.task] >= WW2_DECK.autoAfter;
  // 좁은 화면에서는 본편 무전 창이 가운데 아래로 올라와 알림(실패 원인 · 결과 · Y 안내)을 가린다: LSO 신호 아래(위쪽)에 둔다
  const narrow = VW + 170 < 1288;
  if (narrow) moveTo(180);
  if (d.phase === 'failed') box(WW2_DECK_FAILS[d.failCode], '#ff6a5a');
  else if (d.phase === 'stopped') {
    const L = d.last;
    box(`${L.wire ? L.wire + '번 와이어' : '와이어 없음'} · 접지 침하 ${L.sink.toFixed(1)}m/s · 중심선 ${Math.abs(L.offset).toFixed(1)}m ${Math.abs(L.offset) < 0.05 ? '' : L.offset > 0 ? '우' : '좌'} — 재무장 중`, '#7dff8a', d.stopT / WW2_DECK.stoppedT);
  } else if (d.task === 'launch') {
    box(d.phase === 'launch' ? '재무장 완료 (1,000lb) — Space 스로틀 최대 · Q/E 방향 · 속도가 붙으면 S' : '속도를 붙이며 천천히 상승하라', '#8de4ff');
  } else if (d.phase === 'rollout' || d.phase === 'trap') {
    box(ps.bolter ? '볼터! Space 스로틀 최대 후 S (B: 제동)' : ps.caught ? '와이어! 스로틀을 닫아라 (Ctrl)' : '스로틀을 닫아라 (Ctrl)', ps.bolter ? '#ff6a5a' : '#7dff8a');
  } else {
    const kt = Math.round(me.ias * KT), want = Math.round(ww2DeckVref(me) * KT), sink = Math.max(0, -me.vel[1]);
    const ok = Math.abs(kt - want) <= 7 && sink <= WW2_DECK.sinkMax && me.gear;
    box(`접근 ${kt}kt (목표 ${want}) · 침하 ${sink.toFixed(1)}m/s (${WW2_DECK.sinkMax} 이하) · 플랩 ${me.flaps ? '내림' : '[K]'}`, ok ? '#7dff8a' : '#ffd24a');
  }
  if (d.auto) { moveTo(narrow ? 222 : VH * 0.68 - 42); box('자동 조종 중 (Y: 끄기)', '#8de4ff'); }
  else if (auto) { moveTo(narrow ? 222 : VH * 0.68 - 42); box(`[Y] 자동 ${d.task === 'land' ? '착함' : '이함'} — 그대로 두면 직접 조종`, '#ffd24a'); }
}

function ww2DrawHud(ctx, S) {
  const me = S.me, hp = ww2HudPlayer(S), inSeat = !S.world.playerOut;
  ctx.save();
  if (inSeat) {
    drawPitchLadder(ctx, hp);
    // 비행경로 표식 (본편과 같은 모양)
    const fp = me.onGround ? null : dirScr(me.vel);
    if (fp) {
      ctx.strokeStyle = HG; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(fp[0], fp[1], 8, 0, 7);
      ctx.moveTo(fp[0] - 18, fp[1]); ctx.lineTo(fp[0] - 8, fp[1]); ctx.moveTo(fp[0] + 8, fp[1]); ctx.lineTo(fp[0] + 18, fp[1]);
      ctx.moveTo(fp[0], fp[1] - 8); ctx.lineTo(fp[0], fp[1] - 15); ctx.stroke();
    }
    if (!S.scope) ww2DrawSight(ctx, S);
    ww2DrawMarks(ctx, S);
    drawCompassTape(ctx, {}, hp);
    drawFlightTapes(ctx, {}, hp);
    ww2DrawPanels(ctx, S);
    ww2DrawWarnings(ctx, S);
  }
  ww2DrawNotices(ctx, S);
  ww2DrawRadio(ctx, S);
  ctx.restore();
}
function ww2DrawRadio(ctx, S) {
  const cur = S.msgs && S.msgs[0];
  if (cur) {
    // 본편 무전 창은 우하단 RWR 자리까지 비워 둔다. 여기는 RWR 이 없어 그 폭만큼 넓게 잡게 한다
    const realVW = VW;
    VW = realVW + 170;
    ctx.save();
    // 좁은 화면에서는 무전 창이 가운데로 올라와 망원 조준경의 갑판을 가린다: 조준 중에는 나침반 아래로 올린다
    if (S.scope && VW < 1288) ctx.translate(0, 104 - (VH - 254));
    drawRadioComms(ctx, { t: S.world.t, radioCur: cur, radioQueue: S.msgs.slice(1), over: null });
    ctx.restore();
    VW = realVW;
  }
}

// ---------- 일시정지 · 결과 ----------
function ww2DrawPause(ctx, S) {
  const hits = S.hits = [];
  ctx.fillStyle = 'rgba(4, 10, 14, 0.78)'; ctx.fillRect(0, 0, VW, VH);
  // 다음 공습이 남은 임무는 마지막 파에서만 끝낼 수 있다 (그 전의 '임무 종료'는 눌러도 아무 일이 없으므로 숨기고 '다음 공습'을 낸다)
  const W = S.world, hasNext = ww2HasNextWave(W), canNext = ww2CanNextWave(W);
  const canEnd = !!ww2MissionCfg(W.mode) && W.resolved && !W.over && !hasNext;
  const mw = Math.min(568, VW - 32), mh = canEnd || canNext ? 262 : 218, mx = (VW - mw) / 2, my = (VH - mh) / 2;
  drawChamferBox(ctx, mx, my, mw, mh, 'rgba(8, 18, 16, 0.96)', '#7dff8a', 12, 2.2);
  ctx.fillStyle = '#7dff8a'; ctx.fillRect(mx + 14, my + 12, 4, 34);
  txtFit(ctx, 'TACTICAL PAUSE // SYSTEM SETTINGS', mx + 26, my + 27, mw - 120, '#7dff8a', 'left', 17, 11);
  txtFit(ctx, `${W.midway ? 'MIDWAY 1942' : W.deck ? 'CARRIER QUALIFICATION' : 'BATTLE OF BRITAIN'}  ·  ${S.me.spec.name}  ·  DIFF ${WW2_SKILL_UI[S.opts.skill][0]}`, mx + 26, my + 45, mw - 40, '#9ab8a8', 'left', 11.5, 8.5);
  txt(ctx, '[ESC / P] 재개', mx + mw - 18, my + 32, '#5cf', 'right', 11.5);
  const px = mx + 20, pw = mw - 40, half = (pw - 10) / 2;
  const btn = (x, y, w, h, label, act, fill, col, tcol) => {
    drawChamferBox(ctx, x, y, w, h, fill, col, 6, 1.6);
    txtFit(ctx, label, x + w / 2, y + h / 2 + 5, w - 12, tcol, 'center', 12.5, 9);
    hits.push({ x, y, w, h, act });
  };
  btn(px, my + 66, half, 30, `표적 표시: ${S.opts.marks ? 'ON' : 'OFF'}`, 'opt:marks', 'rgba(20, 48, 36, 0.88)', '#7dff8a', '#eefcf4');
  btn(px + half + 10, my + 66, half, 30, '[H] 조작법 오버레이 열기/닫기', 'help', 'rgba(24, 40, 56, 0.88)', '#8de4ff', '#d6f2ff');
  btn(px, my + 114, pw, 38, '▶ [ESC / P] 작전 재개 (RESUME)', 'resume', 'rgba(28, 92, 54, 0.94)', '#7dff8a', '#fff');
  btn(px, my + 162, half, 36, W.midway ? (W.midway.part === 1 ? '↻ 1부(뇌격)부터 다시' : '↻ 2부(급강하)부터 다시') : '↻ 현재 미션 재시작', 'restart', 'rgba(66, 48, 22, 0.90)', '#ffd24a', '#ffea9a');
  btn(px + half + 10, my + 162, half, 36, '◀ [Backspace] 격납고로 복귀', 'hangar', 'rgba(68, 24, 28, 0.90)', '#ff6a6a', '#ffc2c2');
  if (canNext) {
    const nx = ww2MissionCfg(W.mode).waves[W.wave + 1];
    btn(px, my + 208, pw, 38, `▶ 다음 공습: ${W.wave + 2}파 ${nx.name} ${nx.time}`, 'nextwave', 'rgba(28, 72, 92, 0.94)', '#8de4ff', '#fff');
  } else if (canEnd) btn(px, my + 208, pw, 38, `■ 임무 종료 (판정: ${ww2Result(S.world).grade})`, 'end', 'rgba(28, 72, 92, 0.94)', '#8de4ff', '#fff');
}

// 이번 출격이 전황에 남긴 변화 한 줄. 출격 때의 브리핑(S.opts.campaign)과 지금 전황을 비교한다
function ww2CampChangeLine(S) {
  const before = S.opts.campaign, c = S.camp;
  if (before.practice) return '연습 출격 — 전황에 반영되지 않았다';
  if (!before.missionId) return '캠페인 현재 단계 종료 · 기체·비행장 전황은 그대로';
  const fighters = `아군기 ${c.raf.fighters - 1}기로 보충`;
  const end = ww2CampBriefing(c).missionId ? '' : ' · 캠페인 현재 단계 종료';
  return `전황 · 비행장 피해 ${Math.round(before.airfieldDamage * 100)}% → ${Math.round(c.airfield.damage * 100)}% · ${fighters}${end}`;
}

function ww2DrawResult(ctx, S) {
  const hits = S.hits = [];
  const me = S.me, W = S.world, r = W.result;
  const clear = r ? r.grade !== '패배' : me.alive && !W.playerOut;
  const t = Math.floor(W.t - W.overT);
  const time = ['비행 시간', `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`];
  const accuracy = ['기총 명중률', `${me.fired ? Math.round(me.hits / me.fired * 100) : 0}% (${me.hits}/${me.fired})`];
  const damage = Object.keys(me.hp).filter((k) => ww2Health(me, k) < 1).map((k) => WW2_PART_NAMES[k]).join(' · ') || '없음';
  const verdict = (v) => (v === '전사' ? v : '탈출 — ' + v);
  const rcfg = ww2MissionCfg(W.mode), gnd = ww2IsGround(rcfg), practice = !!rcfg && S.practice;
  const multi = ww2IsWaves(rcfg) && !!r && !r.forfeit && Array.isArray(r.waves);   // 여러 차례 공습의 판정 결과
  const pilotRows = [
    ['내 조종사', r && r.myPilots ? r.myPilots.map(verdict).join(' · ') || '무사 귀환' : ''],
    ['아군 조종사', r && r.matePilots ? r.matePilots.map(([v, n]) => `${v} ${n}`).join(' · ') || '손실 없음' : ''],
    ['전대 조종사', r ? (practice ? `${S.pilots} / ${WW2_PILOTS}명 (연습: 변동 없음)` : `${S.pilots} / ${WW2_PILOTS}명${r.casualties ? ` (-${r.casualties})` : ''}`) : ''],
  ];
  const pb = r && r.playerBomb;
  const p1 = W.midway && r && r.part1, pd1 = p1 && p1.playerDrop;
  const rows = W.midway && r ? [
    time,
    // 1부(VT-3)를 거쳤을 때만: 고공 Zero 게이지 · 내 어뢰 · 내 비행
    ...(p1 ? [
      ['1부 고공 Zero', `${p1.highZeroStart} → ${p1.highZero}기 (VT-3 ${p1.vt3Lost}/${p1.vt3}기 손실)`],
      ['1부 내 어뢰', !pd1 ? '투하하지 못했다' : !pd1.ok ? `파손 — ${pd1.reason}` : `${pd1.inZone ? '투하 지점에서' : '투하 지점 밖에서'} 정상 투하 · 명중 없음`],
      ['1부 내 비행', p1.playerSurvT != null ? `${Math.round(p1.playerSurvT)}초 버팀` : '끝까지'],
    ] : []),
    ['아카기', r.akagi === 'sunk' ? '격침 (비행갑판 명중 · 화재 · 유폭)' : '생존'],
    ['내 폭탄', !pb.released ? '투하하지 못했다' : pb.hit ? `명중 · 중심선에서 ${Math.round(pb.offsetM)}m` : `빗나감 · 갑판에서 ${Math.round(pb.missM)}m`],
    ['1번기 · 3번기', r.wingBombs.length ? r.wingBombs.map((b) => `${b.role === 'lead' ? '1번기' : '3번기'} ${b.hit ? '명중' : '빗나감'}`).join(' · ') : '투하 전'],
    ['내 기체', r.alive ? '귀환' : r.bailed ? `탈출 — ${r.pilot}` : `손실 — ${r.deadBy || '추락'}`],
    ['대공포 피격', `${r.flakHits}회`],
    accuracy,
    ['태평양 전황', `아카기 ${r.akagi === 'sunk' ? '격침' : '생존'}으로 기록`],
  ] : multi ? [
    time,
    // 파별 요약: 저지한 폭격기 · 그 파의 목표 피해 · 그 파에 떨어진 폭탄의 도시 피해 · 아군기 손실
    ...r.waves.map((w) => [`${w.wave + 1}파 ${w.name} ${w.time}`, `저지 ${w.stopped}/${w.total} · 목표 ${ww2Pct(w.targetDamage)} · 도시 ${ww2Pct(w.cityDamage)} · 손실 ${w.rafLost}`]),
    ...(r.waves.length < r.waveCount ? [[`${r.waves.length + 1}파 ${rcfg.waves[r.waves.length].name} ${rcfg.waves[r.waves.length].time}`, '맞지 못했다']] : []),
    ['목표 피해 (합계)', `${ww2Pct(r.targetDamage)} (파괴 ${r.groundDestroyed}개 / ${r.groundTotal}개)`],
    ['도시 피해', ww2Pct(r.cityDamage)],
    ['폭격 저지', `${r.stopped}기 / ${r.total}기`],
    ['격추 (폭격기 · 전투기)', `${r.bombersDown} · ${r.fightersDown} (내 격추 ${r.kills})`],
    ['아군기 손실', `${r.rafLost}기`],
    ['Duxford 손실', r.waves.some((w) => w.duxford) ? `${r.duxfordLost}기` : '증원 없음'],
    ['독일 공세 의지', practice ? '연습: 변동 없음' : r.willDrop ? '-' + r.willDrop : '변동 없음'],
    accuracy,
    ...pilotRows,
    ...(ww2CampAwayText(S.camp) ? [['복귀 대기', ww2CampAwayText(S.camp).replace(' 복귀 대기', '')]] : []),
  ] : r && r.forfeit ? [
    ['사유', '출격할 조종사가 없어 임무를 포기'],
    ['전대 조종사', `0명 → ${S.pilots}명 충원`],
  ] : r ? [
    time,
    ...(gnd ? [
      ['비행장 피해', ww2Pct(r.airfieldDamage || 0)],
      ['파괴된 목표', `${r.groundDestroyed || 0}개 / ${r.groundTotal || 0}개`],
    ] : [['상선 손실', `${r.sunk}척 / ${r.ships}척`]]),
    ['폭격 저지', `${r.stopped}기 / ${r.total}기`],
    ['격추 (폭격기 · 전투기)', `${r.bombersDown} · ${r.fightersDown} (내 격추 ${r.kills})`],
    ['아군기 손실', `${r.rafLost}기`],
    accuracy,
    ['내 조종사', r.myPilots.map(verdict).join(' · ') || '무사 귀환'],
    ['아군 조종사', r.matePilots.map(([v, n]) => `${v} ${n}`).join(' · ') || '손실 없음'],
    ['전대 조종사', practice ? `${S.pilots} / ${WW2_PILOTS}명 (연습: 변동 없음)` : `${S.pilots} / ${WW2_PILOTS}명${r.casualties ? ` (-${r.casualties})` : ''}`],
    ...(ww2CampAwayText(S.camp) ? [['복귀 대기', ww2CampAwayText(S.camp).replace(' 복귀 대기', '')]] : []),
  ] : [
    time, accuracy,
    ['남은 탄약', String(me.ammo.reduce((s, a) => s + a, 0))],
    ['기체 손상', damage],
  ];
  ctx.fillStyle = 'rgba(5, 10, 14, 0.86)'; ctx.fillRect(0, 0, VW, VH);
  // 런던 공습은 전황(도시 피해 · 공세 의지) 줄이 하나 더 있다. 줄이 많으면 줄 높이를 줄여 화면 높이 안에 맞춘다
  const cityLine = !!rcfg && !!rcfg.city && !practice && !!S.opts.campaign, extra = cityLine ? 20 : 0;
  const rowH = clamp(Math.floor((VH - 16 - 196 - extra) / rows.length), 20, 30), rsz = rowH >= 26 ? 14 : 13;
  const bw = Math.min(760, VW - 32), bh = 180 + rows.length * rowH + 16 + extra, bx = (VW - bw) / 2, by = Math.max(4, (VH - bh) / 2);
  const tone = clear ? '#7dff8a' : '#ff6a5a';
  drawChamferBox(ctx, bx, by, bw, bh, 'rgba(10, 20, 18, 0.96)', tone, 12, 2.4);
  txtFit(ctx, `${WW2_MODE_UI[W.mode].result} ${r ? '— ' + r.grade : clear ? 'ACCOMPLISHED' : 'FAILED'} — TACTICAL SUMMARY`, VW / 2, by + 36, bw - 48, tone, 'center', 22, 13);
  txtFit(ctx, W.over, VW / 2, by + 62, bw - 56, clear ? '#ffd24a' : '#ff9a8a', 'center', 14, 10);
  drawChamferBox(ctx, bx + 28, by + 80, bw - 56, rows.length * rowH + 16, 'rgba(5, 14, 14, 0.90)', 'rgba(90, 200, 145, 0.40)', 8, 1.3);
  rows.forEach(([k, v], i) => {
    const ty = by + 93 + rowH / 2 + i * rowH;
    txtFit(ctx, k, bx + 48, ty, bw * 0.3, '#9bc', 'left', rsz, 10);
    txtFit(ctx, v, bx + bw - 48, ty, bw * 0.55, '#fff', 'right', rsz, 9);
  });
  if (ww2MissionCfg(W.mode) && S.opts.campaign) txtFit(ctx, ww2CampChangeLine(S), VW / 2, by + 117 + rows.length * rowH, bw - 56, '#ffd24a', 'center', 13, 9);
  if (cityLine) txtFit(ctx, `전황 · 런던 도시 피해 누적 ${ww2Pct(S.camp.city.damage)} · 독일 공세 의지 ${Math.round(S.camp.luftwaffe.will)} / 100`, VW / 2, by + 137 + rows.length * rowH, bw - 56, '#ff9a8a', 'center', 13, 9);
  // 아래 단추. 미드웨이는 '1부부터 다시'가 하나 더 있다 (Enter 는 2부부터)
  const buttons = [
    [W.midway ? '▶ [Enter] 2부부터 다시' : '▶ [Enter] 재출격', 'restart', 'rgba(28, 92, 54, 0.94)', '#7dff8a', '#fff'],
    ...(W.midway ? [['↻ 1부(뇌격)부터 다시', 'restart1', 'rgba(66, 48, 22, 0.94)', '#ffd24a', '#ffea9a']] : []),
    ['◀ [Backspace] 격납고로 복귀', 'hangar', 'rgba(68, 24, 28, 0.90)', '#ff6a6a', '#ffc2c2'],
  ];
  const slot = (bw - 56 - 10 * (buttons.length - 1)) / buttons.length, y = by + bh - 66;
  buttons.forEach(([label, act, fill, col, tcol], i) => {
    const x = bx + 28 + i * (slot + 10);
    drawChamferBox(ctx, x, y, slot, 44, fill, col, 7, i ? 1.8 : 2);
    txtFit(ctx, label, x + slot / 2, y + 28, slot - 16, tcol, 'center', 14, 10);
    hits.push({ x, y, w: slot, h: 44, act });
  });
}
