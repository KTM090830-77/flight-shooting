// 공방전(CAPITAL_CONQUEST) ASM 루트 지정(JTAC) 공용 정의 · 판정 로직
// - 브라우저: 전역 ASM_ROUTES_LIB (index.html에서 sim/weapons.js보다 먼저 로드)
// - 서버: electron/mp-server.cjs가 이 파일을 텍스트로 읽어 vm으로 평가해 같은 정의를 사용 (package.json "type": "module" 때문에 require 불가)
// - 명세: docs/MP_ASM_JTAC_SPEC.md
// 좌표계: 루트 게이트는 (a, l) 로컬 좌표. a = 적 본진에서 공격 팀 쪽(바깥)으로 향하는 축 거리, l = 좌우 오프셋.
//         IP 방위(−40°~+40°)만큼 축을 회전한 뒤 월드 좌표로 변환한다. 게이트 0 = IP(반경 15km).
const ASM_ROUTES_LIB = (function () {
  'use strict';
  const DEG = Math.PI / 180;
  const IP_RADIUS_M = 15000;
  const IP_BEARINGS_DEG = [-40, -20, 0, 20, 40];
  const MUL_CAP = 2.2;          // 루트 배율 상한
  const TOTAL_CAP = 3.0;        // ASM × 정찰 표식 합산 상한
  const SLOW_MUL = 1.2;         // 저속기 가산
  const SLOW_ROLES = ['BOMBER', 'LINDWURM', 'PENETRATOR']; // roleProf.minAsmSpd ≤ 225 대리 지표
  const MIN_SPD_BY_ROLE = {
    LINDWURM: 205, BOMBER: 225, ATTACK: 235, PENETRATOR: 185, SEAD_EW: 255, STRIKE: 270, SPECIAL: 305, MULTIROLE: 305,
  };
  // 전술핵(f35c_nuke): 1발 = 본진 최대 HP의 28%. 루트 가산은 증가분의 절반만 반영하고 정찰 표식(×1.5)과 곱한다.
  // 2발 합계(본진 만피 기준, 정찰 ×1.5): ALPHA 완주 107% · ALPHA 4/5 게이트 103% 킬 · ALPHA 3/5 게이트 99% · SHALLOW-S 완주 95% · STRAIGHT 완주 89%
  //                                   정찰만 84% · 루트만(정찰 없음) 최대 SPIRAL 90% · 아무것도 없음 56%
  // → 쉬운 루트(STRAIGHT/SHALLOW-S)는 정찰이 있어도 킬이 안 나고, 정찰 + ALPHA급 이상 루트 4게이트 이상 통과가 있어야 한 출격으로 본진이 무너진다.
  const NUKE = { hpFrac: 0.28, routeWeight: 0.5 };
  const JTAC = {
    classKey: 'IFV',            // 육상 IFV · 해상 순양함 공용 클래스 키
    landRangeM: 20000,          // 육상: 적 본진 중심 20km 이내
    navalRangeM: 10000,         // 해상: 맵 중앙(원점) 반경 10km 이내
    holdSec: 8,                 // 정차 유지 시간
    stillSpdMs: 3,              // 정차 판정 속도
    stillDriftM: 25,            // 정차 중 허용 위치 흔들림
  };
  const NAVAL_ZONE = { id: 'SEA', label: '중앙 해역', radius: 10000, minAlt: 200, maxAlt: 8000, rateMul: 0.5 };
  const GATE = {
    r: 1400, rStrict: 1000,             // 게이트 통과 반경(수평)
    tube: 2000, tubeStrict: 1500,       // 게이트 사이 선분 튜브 반폭
    terminalTubeMul: 1.25,              // 마지막 게이트 → 본진 구간 튜브 배율
    minAlt: 20, maxAlt: 1480, maxAltStrict: 1180,
    graceSec: 1.5,                      // 튜브 이탈 유예
    headingDot: 0.3,                    // 게이트 통과 시 진행 방향과 선분 방향 내적 하한
  };
  // 런이 끝난 뒤(또는 중단된 뒤)에도 투하한 무장의 명중에 루트 배율을 인정하는 창:
  // 마지막으로 통과한 ASM 게이트로부터 windowSec 이내 + 적 본진 중심 반경 radiusM(수평) 이내일 때만. 둘 중 하나라도 벗어나면 해제.
  const POST_RUN = { windowSec: 40, radiusM: 12000 };
  const polar = (R, deg) => [Math.round(R * Math.cos(deg * DEG)), Math.round(R * Math.sin(deg * DEG))];
  const ROUTES = [
    { id: 1, key: 'STRAIGHT', name: 'STRAIGHT', nameKo: '직선 돌격', b0: 0.05, b1: 0.12,
      gates: [[15000, 0], [8000, 0], [2500, 0]] },
    { id: 2, key: 'SHALLOW_S', name: 'SHALLOW-S', nameKo: '완만한 S자', b0: 0.08, b1: 0.25,
      gates: [[15000, 0], [9500, 1600], [4200, -1300]] },
    { id: 3, key: 'ALPHA', name: 'ALPHA S-SLALOM', nameKo: 'S자 슬라럼', b0: 0.15, b1: 0.55,
      gates: [[15000, 0], [11400, 1050], [8300, -1050], [5200, 900], [2100, 0]] },
    { id: 4, key: 'BRAVO', name: 'BRAVO INV-SLALOM', nameKo: '역 S자 슬라럼', b0: 0.15, b1: 0.55,
      gates: [[15000, 0], [11400, -1100], [8300, 1050], [5200, -900], [2100, 0]] },
    { id: 5, key: 'CHARLIE', name: 'CHARLIE WIDE-HOOK', nameKo: '광폭 훅', b0: 0.18, b1: 0.62,
      gates: [[15000, 0], [11400, 1250], [8300, 850], [5200, -1050], [2100, 0]] },
    { id: 6, key: 'DELTA', name: 'DELTA DOUBLE-CHICANE', nameKo: '이중 시케인', b0: 0.20, b1: 0.66,
      gates: [[15000, 0], [11400, -950], [8300, 1150], [5200, -800], [2100, 0]] },
    { id: 7, key: 'ECHO', name: 'ECHO DEEP-FLANK', nameKo: '깊은 측면', b0: 0.20, b1: 0.68,
      gates: [[15000, 0], [11400, -1200], [8300, 950], [5200, 850], [2100, 0]] },
    { id: 8, key: 'FLANK_WRAP', name: 'FLANK-WRAP', nameKo: '측면 우회 원호', b0: 0.30, b1: 0.85,
      gates: [polar(15000, 0), polar(12000, 20), polar(9000, 50), polar(7000, 80), polar(5000, 95), polar(2200, 90)] },
    { id: 9, key: 'FLYBY', name: 'FLYBY-REATTACK', nameKo: '상공 통과 재진입', b0: 0.45, b1: 1.00,
      gates: [[15000, 0], [7000, 0], [1500, 0], [-4000, 0], [-5500, 3500], [-2500, 6000], [3000, 2500]] },
    { id: 10, key: 'SPIRAL', name: 'SPIRAL', nameKo: '나선 순회', b0: 0.60, b1: 1.20,
      gates: [polar(15000, 0), polar(9000, 30), polar(8200, 90), polar(7400, 150), polar(6600, 210), polar(5800, 270), polar(5000, 330), polar(4000, 390), polar(3000, 450)] },
  ];
  for (const rt of ROUTES) {
    let len = 0;
    for (let i = 1; i < rt.gates.length; i++) len += Math.hypot(rt.gates[i][0] - rt.gates[i - 1][0], rt.gates[i][1] - rt.gates[i - 1][1]);
    const last = rt.gates[rt.gates.length - 1];
    len += Math.hypot(last[0], last[1]);
    rt.lengthKm = Math.round(len / 100) / 10;
  }

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const getRoute = (routeId) => ROUTES.find((r) => r.id === (routeId | 0)) || null;
  const otherTeam = (team) => (team === 'BLUE' ? 'RED' : 'BLUE');
  const isSlowRole = (role) => SLOW_ROLES.indexOf(String(role || '')) >= 0;
  const minSpdForRole = (role) => (MIN_SPD_BY_ROLE[String(role || '')] != null ? MIN_SPD_BY_ROLE[String(role || '')] : 305);

  // IP 방위 회전 축: o = 바깥 축, l = 좌우 축 (방위 0°일 때 기존 dz/xOff × dirFromBase 모델과 동일)
  function axes(ipIdx, attackerTeam) {
    const dir = attackerTeam === 'BLUE' ? 1 : -1;
    const th = (IP_BEARINGS_DEG[clamp(ipIdx | 0, 0, IP_BEARINGS_DEG.length - 1)] || 0) * DEG;
    return { o: [dir * Math.sin(th), 0, dir * Math.cos(th)], l: [dir * Math.cos(th), 0, -dir * Math.sin(th)] };
  }
  function localToWorld(a, l, ax, basePos) {
    return [basePos[0] + ax.o[0] * a + ax.l[0] * l, 0, basePos[2] + ax.o[2] * a + ax.l[2] * l];
  }
  function ipWorldPos(ipIdx, attackerTeam, basePos) {
    return localToWorld(IP_RADIUS_M, 0, axes(ipIdx, attackerTeam), basePos);
  }
  // 월드 게이트: [{ idx, pos:[x,0,z], y(표시 권장 고도), r }]
  function buildWorldGates(routeId, ipIdx, attackerTeam, basePos, strict) {
    const rt = getRoute(routeId);
    if (!rt || !Array.isArray(basePos)) return [];
    const ax = axes(ipIdx, attackerTeam);
    const n = rt.gates.length;
    return rt.gates.map((g, i) => ({
      idx: i,
      pos: localToWorld(g[0], g[1], ax, basePos),
      y: Math.round(1050 - 770 * (n > 1 ? i / (n - 1) : 1)),
      r: strict ? GATE.rStrict : GATE.r,
    }));
  }

  // 루트 배율: 1 + b0 + (b1 − b0) × (통과 − 1)/(게이트 수 − 1), 상한 2.2 → 저속기 ×1.2
  function routeMul(routeId, gatesPassed, slow) {
    const rt = getRoute(routeId);
    const g = gatesPassed | 0;
    if (!rt || g < 1) return 1;
    const n = rt.gates.length;
    const f = n > 1 ? (Math.min(g, n) - 1) / (n - 1) : 1;
    let m = Math.min(MUL_CAP, 1 + rt.b0 + (rt.b1 - rt.b0) * f);
    if (slow) m *= SLOW_MUL;
    return Math.round(m * 10000) / 10000;
  }
  // 전술핵용 루트 배율: 가산 증가분의 절반만 반영 (1 + (배율 − 1) × 0.5)
  function nukeRouteMul(asmMul) {
    const m = asmMul > 1 ? 1 + (asmMul - 1) * NUKE.routeWeight : 1;
    return Math.round(m * 10000) / 10000;
  }
  function combineWithRecon(asmMul, reconMul) {
    return Math.min(TOTAL_CAP, (asmMul || 1) * (reconMul || 1));
  }

  function segInfo(p, a, b) {
    const abx = b[0] - a[0], abz = b[2] - a[2];
    const L2 = abx * abx + abz * abz;
    const t = L2 > 1e-6 ? ((p[0] - a[0]) * abx + (p[2] - a[2]) * abz) / L2 : 0;
    const tc = clamp(t, 0, 1);
    const cx = a[0] + abx * tc, cz = a[2] + abz * tc;
    return { d: Math.hypot(p[0] - cx, p[2] - cz), t };
  }
  // 이전 위치 → 현재 위치 이동 선분이 게이트 원(수평)을 지났는지 (저주기 위치 수신에서도 판정 누락 방지)
  function sweptHit(prev, cur, center, r) {
    return segInfo(center, prev || cur, cur).d <= r;
  }
  function headingDot(fwd, a, b) {
    if (!fwd) return 1;
    const hx = fwd[0], hz = fwd[2];
    const hl = Math.hypot(hx, hz);
    const sx = b[0] - a[0], sz = b[2] - a[2];
    const sl = Math.hypot(sx, sz);
    if (hl < 1e-3 || sl < 1e-3) return 0;
    return (hx * sx + hz * sz) / (hl * sl);
  }

  function newRun() {
    return { active: false, next: 0, gatesPassed: 0, outT: 0, completed: false, bonusHits: 0, endReason: null, lastGateMs: 0 };
  }
  function endRun(run, reason) {
    run.active = false;
    run.endReason = reason;
    run.outT = 0;
  }
  // 한 프레임(또는 서버 위치 수신 1회) 진행. 반환: null | 'START' | 'GATE' | 'COMPLETE' | 'END'
  // s = { pos, prevPos, fwd, spd, dt }, opt = { basePos, strict, minSpd, canStart }
  function stepRun(run, s, gates, opt) {
    if (!run || !s || !Array.isArray(s.pos) || !Array.isArray(gates) || gates.length < 1 || !opt || !Array.isArray(opt.basePos)) return null;
    const pos = s.pos;
    const prev = Array.isArray(s.prevPos) ? s.prevPos : pos;
    const strict = !!opt.strict;
    const r = strict ? GATE.rStrict : GATE.r;
    const tube = strict ? GATE.tubeStrict : GATE.tube;
    const maxAlt = strict ? GATE.maxAltStrict : GATE.maxAlt;
    const altOk = pos[1] >= GATE.minAlt && pos[1] <= maxAlt;
    const spdOk = (s.spd || 0) >= (opt.minSpd || 0);
    const n = gates.length;
    const nextPosOf = (k) => (k < n ? gates[k].pos : opt.basePos);
    if (!run.active) {
      if (!opt.canStart || !altOk || !spdOk) return null;
      if (!sweptHit(prev, pos, gates[0].pos, r)) return null;
      if (headingDot(s.fwd, gates[0].pos, nextPosOf(1)) < GATE.headingDot) return null;
      run.active = true;
      run.next = 1;
      run.gatesPassed = 1;
      run.outT = 0;
      run.completed = n === 1;
      run.bonusHits = 0;
      run.endReason = null;
      return 'START';
    }
    const a = gates[run.next - 1].pos;
    const b = nextPosOf(run.next);
    if (run.next < n && altOk && sweptHit(prev, pos, b, r) && headingDot(s.fwd, a, b) >= GATE.headingDot) {
      run.gatesPassed += 1;
      run.next += 1;
      run.outT = 0;
      if (run.next >= n) { run.completed = true; return 'COMPLETE'; }
      return 'GATE';
    }
    const seg = segInfo(pos, a, b);
    if (run.next >= n && seg.t > 1.05) { endRun(run, 'PASSED_BASE'); return 'END'; }
    const tubeNow = run.next >= n ? tube * GATE.terminalTubeMul : tube;
    const inTube = seg.d <= tubeNow && altOk && spdOk;
    if (!inTube) {
      run.outT += Math.max(0, s.dt || 0);
      if (run.outT > GATE.graceSec) { endRun(run, 'TUBE_EXIT'); return 'END'; }
    } else {
      run.outT = 0;
    }
    return null;
  }
  // 소비 판정: 전 게이트 통과 또는 ASM 가산 본진 명중 1회 이상 (첫 게이트만 통과 후 이탈은 소비 아님)
  function isRunConsumed(run) {
    return !!(run && (run.completed || (run.bonusHits || 0) > 0));
  }

  // 점령형 구역 진행 (레이더 사이트와 같은 규칙, 해상 중앙 해역에 사용). 반환: { pushing, event: null|{type,team|prevOwner} }
  function stepCaptureZone(zone, bIn, rIn, dt, rateMul) {
    if (!zone) return { pushing: null, event: null };
    zone.blueIn = Math.round(bIn * 10) / 10;
    zone.redIn = Math.round(rIn * 10) / 10;
    zone.contested = bIn > 0 && rIn > 0;
    const diff = bIn - rIn;
    if (!diff) return { pushing: null, event: null };
    const dir = diff > 0 ? 1 : -1;
    const pushing = dir > 0 ? 'BLUE' : 'RED';
    const rate = (8.0 + 3.2 * Math.min(4, Math.max(0, Math.abs(diff) - 1))) * (rateMul != null ? rateMul : 1);
    const prevOwner = zone.owner || 'NEUTRAL';
    zone.progress = clamp((zone.progress || 0) + dir * rate * dt, -100, 100);
    let event = null;
    if (prevOwner === 'RED' && zone.progress >= 0) { zone.owner = 'NEUTRAL'; event = { type: 'NEUTRALIZED', prevOwner: 'RED' }; }
    else if (prevOwner === 'BLUE' && zone.progress <= 0) { zone.owner = 'NEUTRAL'; event = { type: 'NEUTRALIZED', prevOwner: 'BLUE' }; }
    if (zone.progress >= 100 && zone.owner !== 'BLUE') { zone.owner = 'BLUE'; event = { type: 'CAPTURED', team: 'BLUE' }; }
    else if (zone.progress <= -100 && zone.owner !== 'RED') { zone.owner = 'RED'; event = { type: 'CAPTURED', team: 'RED' }; }
    return { pushing, event };
  }
  function createNavalZone() {
    return { id: NAVAL_ZONE.id, label: NAVAL_ZONE.label, pos: [0, 0, 0], radius: NAVAL_ZONE.radius, minAlt: NAVAL_ZONE.minAlt, maxAlt: NAVAL_ZONE.maxAlt,
      progress: 0, owner: 'NEUTRAL', contested: false, blueIn: 0, redIn: 0 };
  }

  // JTAC 지정 구역: 육상 = 적 본진 20km, 해상 = 원점 10km
  function jtacZoneCheck(isNaval, pos, enemyBasePos) {
    if (!Array.isArray(pos)) return { ok: false, distM: Infinity, limitM: 0 };
    if (isNaval) {
      const d = Math.hypot(pos[0], pos[2]);
      return { ok: d <= JTAC.navalRangeM, distM: d, limitM: JTAC.navalRangeM, ref: 'ORIGIN' };
    }
    if (!Array.isArray(enemyBasePos)) return { ok: false, distM: Infinity, limitM: JTAC.landRangeM, ref: 'ENEMY_BASE' };
    const d = Math.hypot(pos[0] - enemyBasePos[0], pos[2] - enemyBasePos[2]);
    return { ok: d <= JTAC.landRangeM, distM: d, limitM: JTAC.landRangeM, ref: 'ENEMY_BASE' };
  }
  // 본진 타격 개방: 육상 = 레이더 사이트 소유, 해상 = 적 호위함 전멸 + 중앙 해역 소유
  function isAsmOpen(cq, team) {
    if (!cq || (team !== 'BLUE' && team !== 'RED')) return false;
    const enemy = otherTeam(team);
    if (cq.isNaval) {
      const alive = cq.aliveEscorts ? cq.aliveEscorts[enemy]
        : ((cq.escorts && cq.escorts[enemy]) || []).filter((e) => e && e.alive).length;
      return alive === 0 && !!(cq.navalZone && cq.navalZone.owner === team);
    }
    return !!(cq.radarSite && cq.radarSite.owner === team);
  }
  function pickRandomPlan(randInt) {
    const ri = typeof randInt === 'function' ? randInt : (k) => Math.floor(Math.random() * k);
    return { ipIdx: clamp(ri(IP_BEARINGS_DEG.length) | 0, 0, IP_BEARINGS_DEG.length - 1), routeId: clamp((ri(ROUTES.length) | 0) + 1, 1, ROUTES.length) };
  }
  function ipLabel(ipIdx) {
    const i = clamp(ipIdx | 0, 0, IP_BEARINGS_DEG.length - 1);
    const b = IP_BEARINGS_DEG[i];
    return `IP ${i + 1} (${b > 0 ? '+' : ''}${b}°)`;
  }

  return Object.freeze({
    IP_RADIUS_M, IP_BEARINGS_DEG, MUL_CAP, TOTAL_CAP, SLOW_MUL, SLOW_ROLES, MIN_SPD_BY_ROLE, NUKE, POST_RUN, JTAC, NAVAL_ZONE, GATE, ROUTES,
    getRoute, otherTeam, isSlowRole, minSpdForRole, ipWorldPos, buildWorldGates, routeMul, nukeRouteMul, combineWithRecon,
    newRun, stepRun, isRunConsumed, stepCaptureZone, createNavalZone, jtacZoneCheck, isAsmOpen, pickRandomPlan, ipLabel,
    _segInfo: segInfo,
  });
})();
