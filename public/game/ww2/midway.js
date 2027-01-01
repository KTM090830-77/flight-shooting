// [ww2/midway.js] 미드웨이 임무(1942-06-04) 규칙. DOM 없음. mission.js 의 ww2NewMission · ww2MissionStep 첫머리가 mode 'midway' 를 여기로 넘긴다.
// WW2_MISSIONS 에 등록하지 않는다(영국 본토 항공전의 폭격 · 캠페인 규칙과 섞지 않는다). 규격은 docs/MIDWAY_PROGRESS.md 2절.
// 지금은 2부(VB-6 의 SBD 급강하 폭격)만 있다. 1부(VT-3) · 연출(cinema.js)은 ww2MidwayStartDive(world) 앞에 붙는다.
//
// ── 상태 world.midway ──
//   phase : 'sbd'(2부 조종) → 'aftermath'(폭격 결과, 약 9초) → 'done'(world.over · world.result 확정)
//   t     : 지금 phase 에 들어온 뒤 흐른 초.  clock: 임무 전체 초.  part: 2
//   ships : 함선 [아카기, Kaga, 호위함...] (2절 함선 형식 + h0 · turn: 완만한 변침).  akagi · kaga: 그중 해당 객체
//   wing  : [1번기, 플레이어(2번기 Best), 3번기].  pilots: wing 과 같은 순서의 AI 조종 상태(플레이어 자리는 null)
//   bombs : 낙하 중 · 떨어진 폭탄 [{ pos, vel, role: 'lead'|'player'|'tail', done, hit, local, point, t }]
//   blasts: 폭발 [{ pos 또는 ship+local, y, t0, scale, water }] (그리기: ww2MidwayBlastPos)
//   flak  : 대공포 [{ pos, t: 나이, kind: 'heavy'|'light', from? }] (midway_scene.js ww2DrawFlak 형식)
//   immune: 플레이어 치명타 면역 중인가.  immuneOffBy: null | 'wingman'(3번기 폭탄 폭발) | 'pullout'(500m 아래에서 당김) | 'timeout' | 'aftermath'(그 전에 결과 단계로 넘어감)
//   playerBomb: { released, hit, offsetM(착탄점 ~ 갑판 중심선 거리), missM(갑판 밖 거리), assistM(보정량), local:[x,z], aimLocal(보정 전) }
//   playerDiveT: 플레이어가 급강하에 들어간 시각(world.t), 3번기가 이 뒤를 따른다
//
// ── 공개 함수 ──
//   ww2MidwayNew(opts, seed) · ww2MidwayStep(world, dt, playerFire) · ww2MidwayStartDive(world)
//   ww2MidwayRelease(world, plane)        폭탄 투하 (플레이어 L 키, AI). 투하했으면 폭탄 객체
//   ww2MidwayBail(world)                  탈출 (mission.js ww2Bail 이 넘긴다)
//   ww2MidwayPredictBomb(world, pos, vel, ship, step)  투하하면 어디 떨어지는가 (검사 · AI 용, 화면에는 쓰지 않는다: CCIP 없음)
//   ww2MidwayPilot(world, plane, st, dt)  급강하 자동 조종 (AI 1 · 3번기, 검사용 자동 조종)
//   ww2MidwayPlayerPilot(world, noise)    플레이어 자리 자동 조종 상태를 만든다 (검사 · 모의용)
//   ww2MidwayResult(world) · ww2MidwayLocal(ship, pos) · ww2MidwayToWorld(ship, lx, lz, y) · ww2MidwayBlastPos(blast)

// 설계값 (게임용). 폭탄 항력: a = -k|v|v, 1,000lb(지름 약 0.38m, Cd 약 0.2) 에서 k = 0.5 · 1.225 · 0.2 · 0.113 / 454 ≈ 3e-5 /m
const WW2_MIDWAY = {
  alt: 4500, dist: 4500, speed: 78, throttle: 0.75,      // 2부 시작: 아카기에서 수평 4,500m, 고도 4,500m (VB-6 은 14,500ft 부근에서 강하했다)
  from: [0.674, 0.738],                                    // 시작 방향(아카기에서 본 수평 단위벡터): 해를 등지고 들어온다 (midway_scene 의 태양 방향)
  timeLimit: 240,                                          // 'sbd' 제한 시간 (s). 투하하지 않아도 여기서 끝난다
  immuneMaxT: 150, immunePullAlt: 500, immunePull: 0.3, immunePullG: 2.5,
  aftermathT: 9, lostAftermathT: 5,
  bombK: 3.0e-5, bombStep: 1 / 120, bombDrop: 1.0,         // bombDrop: 폭탄은 기체 중심에서 B.u 아래로 1m 에서 떨어진다
  dispersion: { player: 0.0045, ai: 0.0065 },              // 투하 순간 속도 방향 오차의 표준편차 (rad). 플레이어가 조금 작다
  assist: { radius: 23, gain: 0.14, max: 3.5 },              // 착탄 예상점이 갑판 중심선에서 radius(m) 안이면 거리 x gain 만큼, 최대 max(m) 중심선 쪽으로. 갑판 밖 약 2.5m 까지만 살린다 (명중률 +10%p 안팎)
  diveDeg: 70, releaseAlt: { lead: 700, tail: 650, player: 550 },
  akagi: { speed: 14, amp: 0.25, period: 150, phase: 0.6 },   // 약 27kt, 변침 ±14도 (최대 약 0.6도/s)
  flak: {
    heavyRange: 7000, heavyEvery: 0.6, heavyErr: 70, heavyErrPerM: 0.015, heavyP: 0.05,
    lightRange: 3200, lightAlt: 2600, lightEvery: 0.15, lightErr: 8, lightErrPerM: 0.008, lightP: 0.03,
    max: 140,
  },
  parts: [['wingL', 0.22], ['wingR', 0.22], ['fuselage', 0.2], ['tail', 0.1], ['engine', 0.12], ['fuel', 0.08], ['pilot', 0.06]],
};
// 함선 크기 [반폭, 반길이, 갑판 높이] (midway_scene.js _MW_STYLES 와 같은 값). 아카기 비행갑판 약 249 x 30.5m
const WW2_MIDWAY_SHIPS = { akagi: [15.25, 124.5, 17], kaga: [15.25, 124, 16.5], hiryu: [13.5, 108.5, 16], soryu: [13, 108.5, 15.5], escort: [8, 75, 5.5] };

// ---------- 좌표 ----------
// 배 좌표: x 우현, z 함수 방향. heading 0 = +z. (midway_scene 의 R = [cos, 0, -sin], F = [sin, 0, cos])
function ww2MidwayLocal(ship, pos) {
  const dx = pos[0] - ship.pos[0], dz = pos[2] - ship.pos[2], c = Math.cos(ship.heading), s = Math.sin(ship.heading);
  return [dx * c - dz * s, dx * s + dz * c];
}
function ww2MidwayToWorld(ship, lx, lz, y) {
  const c = Math.cos(ship.heading), s = Math.sin(ship.heading);
  return [ship.pos[0] + c * lx + s * lz, y || 0, ship.pos[2] - s * lx + c * lz];
}
// 폭발의 지금 위치: 배에 붙은 폭발(ship · local)은 배를 따라 움직인다
function ww2MidwayBlastPos(b) { return b.ship ? ww2MidwayToWorld(b.ship, b.local[0], b.local[1], b.y) : b.pos; }
// 근사 정규분포 (표준편차 1). world.rand 만 쓴다
function ww2MwGauss(world) { return (world.rand() + world.rand() + world.rand() + world.rand() - 2) * 1.7320508; }

// ---------- 함선 ----------
function ww2MwShip(name, pos, heading, speed, turn) {
  const d = WW2_MIDWAY_SHIPS[name];
  return { kind: 'carrier', name, pos: pos.slice(), heading, speed, deckY: d[2], halfW: d[0], halfL: d[1], hits: [], fire: 0, sinkT: 0, h0: heading, turn: turn || null };
}
// 변침: heading(t) = h0 + amp (sin(2π(t - t0)/period + phase) - sin(phase)). 닫힌 식이라 예측과 진행이 같다
function ww2MwHeading(s, t) {
  if (!s.turn) return s.h0;
  const k = s.turn;
  return s.h0 + k.amp * (Math.sin(2 * Math.PI * (t - k.t0) / k.period + k.phase) - Math.sin(k.phase));
}
function ww2MwShipSub(s, t, h) {
  const hd = ww2MwHeading(s, t + h / 2);
  s.pos[0] += Math.sin(hd) * s.speed * h; s.pos[2] += Math.cos(hd) * s.speed * h;
  s.heading = ww2MwHeading(s, t + h);
}
const ww2MwShipCopy = (s) => ({ pos: s.pos.slice(), heading: s.heading, h0: s.h0, turn: s.turn, speed: s.speed, halfW: s.halfW, halfL: s.halfL, deckY: s.deckY });
// tau 초 뒤의 배 (사본)
function ww2MwShipAhead(s, t, tau) {
  const c = ww2MwShipCopy(s), n = Math.max(1, Math.ceil(tau / 0.25)), h = tau / n;
  for (let i = 0; i < n; i++) ww2MwShipSub(c, t + i * h, h);
  return c;
}

// ---------- 폭탄 탄도 ----------
function ww2MwBombSub(b, h) {
  const v = b.vel, k = WW2_MIDWAY.bombK * Math.hypot(v[0], v[1], v[2]);
  v[0] -= k * v[0] * h; v[1] -= (k * v[1] + G0) * h; v[2] -= k * v[2] * h;
  b.pos[0] += v[0] * h; b.pos[1] += v[1] * h; b.pos[2] += v[2] * h;
}
// p0 → p1 선분이 그 배의 비행갑판(deckY 높이의 회전 사각형)이나 수면을 지났는가
function ww2MwBombCross(p0, p1, ship) {
  const lerp = (f) => [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, p0[2] + (p1[2] - p0[2]) * f];
  if (p0[1] > ship.deckY && p1[1] <= ship.deckY) {
    const pt = lerp((p0[1] - ship.deckY) / (p0[1] - p1[1])), loc = ww2MidwayLocal(ship, pt);
    if (Math.abs(loc[0]) <= ship.halfW && Math.abs(loc[1]) <= ship.halfL) return { point: pt, local: loc, deck: true };
  }
  // 갑판 아래로 선체 옆 · 함수 · 함미를 뚫고 들어갔다 (낮고 평평한 탄도가 수면에 닿기 전에 배를 통과하지 않게)
  if (p1[1] < ship.deckY) {
    const inside = (l) => Math.abs(l[0]) <= ship.halfW && Math.abs(l[1]) <= ship.halfL, loc = ww2MidwayLocal(ship, p1);
    if (inside(loc) && !inside(ww2MidwayLocal(ship, p0))) return { point: [p1[0], Math.max(0, p1[1]), p1[2]], local: loc, deck: true, side: true };
  }
  if (p1[1] <= 0) {
    const pt = lerp(p0[1] / Math.max(1e-9, p0[1] - p1[1]));
    pt[1] = 0;
    const loc = ww2MidwayLocal(ship, pt);
    // 갑판 높이에서는 바깥이었지만 수면에서는 안쪽: 갑판 아래 선체 옆구리에 맞았다 (명중으로 센다)
    if (Math.abs(loc[0]) <= ship.halfW && Math.abs(loc[1]) <= ship.halfL) return { point: [pt[0], ship.deckY * 0.5, pt[2]], local: loc, deck: true, side: true };
    return { point: pt, local: loc, deck: false };
  }
  return null;
}
// 지금 pos · vel 로 떨어뜨리면 어디에 닿는가. ship 은 움직임을 같이 예측한다. 반환 { point, local, deck, tof, ship(착탄 순간의 배 사본) }
// 배는 폭탄이 갑판 높이 · 수면을 지나는 그 순간의 위치만 필요하므로 그때만 앞당겨 계산한다
function ww2MidwayPredictBomb(world, pos, vel, ship, step) {
  const sh = ship || world.midway.akagi, h = step || WW2_MIDWAY.bombStep;
  const b = { pos: pos.slice(), vel: vel.slice() };
  let tof = 0;
  for (let i = 0; i < 40000 && b.pos[1] > -1; i++) {
    const p0 = b.pos.slice();
    ww2MwBombSub(b, h); tof += h;
    if (b.pos[1] > sh.deckY) continue;
    const s = ww2MwShipAhead(sh, world.t, tof);
    const r = ww2MwBombCross(p0, b.pos, s);
    if (r) { r.tof = tof; r.ship = s; return r; }
  }
  return null;
}
// 착탄점 ~ 갑판 중심선(길이 방향 선분) 거리, 갑판 밖으로 벗어난 거리
function ww2MwOffset(ship, loc) { return Math.hypot(loc[0], Math.max(0, Math.abs(loc[1]) - ship.halfL)); }
function ww2MwMiss(ship, loc) { return Math.hypot(Math.max(0, Math.abs(loc[0]) - ship.halfW), Math.max(0, Math.abs(loc[1]) - ship.halfL)); }

// 플레이어 폭탄의 아주 약한 보정: 갑판 높이를 지나는 예상점이 중심선에서 assist.radius 안이면 중심선 쪽으로 거리 x gain (최대 assist.max m).
// 수평 속도만 조금 바꾸고, 바꾼 뒤 다시 예측해 실제 이동량이 max 를 넘으면 줄인다. 반환 { vel, shift, before, after }
function ww2MidwayAssist(world, pos, vel) {
  const ak = world.midway.akagi, A = WW2_MIDWAY.assist;
  // 갑판 높이의 평면에서 잰다(가로 · 세로를 무한히 넓힌 배 사본). 갑판 밖의 탄을 수면 착탄점으로 재면 안쪽으로 당긴 뒤의 갑판 착탄점과
  // 높이 차(약 5m)만큼 어긋나 상한을 넘은 것으로 보고 보정이 통째로 꺼진다
  const deck = Object.assign(ww2MwShipCopy(ak), { halfW: Infinity, halfL: Infinity });
  const pr = ww2MidwayPredictBomb(world, pos, vel, deck);
  const out = { vel: vel.slice(), shift: 0, before: pr ? pr.local.slice() : null, after: pr ? pr.local.slice() : null };
  if (!pr) return out;
  // 중심선 선분은 양 끝에서 halfW 만큼 줄인다: 함수 · 함미 끝에서도 옆과 같은 폭만 살린다
  const [lx, lz] = pr.local, E = ak.halfL - ak.halfW, cz = clamp(lz, -E, E), dx = -lx, dz = cz - lz, d = Math.hypot(dx, dz);
  if (d < 1e-6 || d >= A.radius) return out;
  const want = Math.min(A.max, d * A.gain);
  const c = Math.cos(pr.ship.heading), s = Math.sin(pr.ship.heading), ux = dx / d * want, uz = dz / d * want;
  const dv = [(c * ux + s * uz) / pr.tof, (-s * ux + c * uz) / pr.tof];
  let k = 1;
  for (let i = 0; i < 4; i++) {
    const v2 = [vel[0] + dv[0] * k, vel[1], vel[2] + dv[1] * k];
    const p2 = ww2MidwayPredictBomb(world, pos, v2, deck);
    if (!p2) break;
    const shift = Math.hypot(p2.local[0] - lx, p2.local[1] - lz);
    if (shift <= A.max) { out.vel = v2; out.shift = shift; out.after = p2.local.slice(); break; }
    k *= A.max / shift * 0.995;
  }
  return out;
}
// AI 폭탄: 정해 둔 빗나갈 자리(배 좌표, 갑판 밖)에 떨어지도록 수평 속도만 조금 고친다 (최대 30m/s). 갑판에 닿으면 바깥으로 더 민다
function ww2MidwayPlanMiss(world, pos, vel, miss) {
  const ak = world.midway.akagi, v = vel.slice();
  for (let k = 0; k < 5; k++) {
    const pr = ww2MidwayPredictBomb(world, pos, v, ak);
    if (!pr) break;
    const tw = ww2MidwayToWorld(pr.ship, miss[0], miss[1], 0);
    v[0] += (tw[0] - pr.point[0]) / pr.tof; v[2] += (tw[2] - pr.point[2]) / pr.tof;
  }
  const dx = v[0] - vel[0], dz = v[2] - vel[2], d = Math.hypot(dx, dz);
  if (d > 30) { v[0] = vel[0] + dx / d * 30; v[2] = vel[2] + dz / d * 30; }
  for (let k = 0; k < 6; k++) {
    const pr = ww2MidwayPredictBomb(world, pos, v, ak);
    if (!pr || (!pr.deck && ww2MwMiss(ak, pr.local) >= 8)) break;
    // 갑판 밖(빗나갈 자리 쪽)으로 25m 더 민다
    const out = Math.abs(miss[0]) > ak.halfW ? [Math.sign(miss[0]) * 25, 0] : [0, Math.sign(miss[1] || -1) * 25];
    const c = Math.cos(pr.ship.heading), s = Math.sin(pr.ship.heading);
    v[0] += (c * out[0] + s * out[1]) / pr.tof; v[2] += (-s * out[0] + c * out[1]) / pr.tof;
  }
  return v;
}

// ---------- 시작 ----------
function ww2MidwayNew(opts, seed) {
  const o = opts || {};
  const world = ww2NewWorld(seed);
  Object.assign(world, {
    mode: 'midway', skill: o.skill || 'regular', events: [], ships: [], objectives: [], bombs: [], splashes: [], blasts: [], form: null, field: null,
    me: null, playerOut: null, injury: null, chute: null, resolved: false, losses: 0, pilotLog: [], chutes: [], bailT: 0, vectorT: 6,
    assist: { rudder: o.rudder !== false, radiator: o.radiator !== false },
    wave: 0, waveLog: [], waveT0: 0, cityHits: 0,
  });
  world.midway = { phase: null, part: 2, t: 0, clock: 0 };
  // 1부가 생기면 o.midwayPart !== 2 일 때 1부부터 시작한다. 지금은 언제나 2부
  ww2MidwayStartDive(world);
  return world;
}

// 2부 시작: VB-6 의 SBD 3기(1번기 · 플레이어 2번기 Best · 3번기)가 아카기를 향해 고도 4,500m 로 급강하 시작점 앞에 있다
function ww2MidwayStartDive(world) {
  const C = WW2_MIDWAY, say = (text, dur) => world.events.push({ text, dur: dur || 5 });
  Object.assign(world, { planes: [], bullets: [], hitFx: [], chutes: [], chute: null, playerOut: null, over: null, overT: 0, result: null, resolved: false, injury: null, bailT: 0 });
  const mw = Object.assign(world.midway, {
    phase: 'sbd', part: 2, t: 0, bombs: [], blasts: [], flak: [], immune: true, immuneOffBy: null, playerDiveT: null,
    playerBomb: { released: false, hit: false, offsetM: null, missM: null, assistM: 0, local: null, aimLocal: null },
    wingBombs: [], heavyT: 1.5, lightT: 0, secondary: [], aftermathLen: C.aftermathT, lostT: 0, flakHits: 0, events: [],
  });
  mw.clock = mw.clock || 0;
  // 함선: 아카기(진행 · 변침), 호위함 3척, 멀리 불타는 Kaga (VB-6 본대가 이미 내려가 맞혔다)
  const away = [-C.from[0], -C.from[1]];   // 아카기는 플레이어 반대쪽으로 달린다: 함미 쪽에서 들어가는 급강하
  const h0 = Math.atan2(away[0], away[1]);
  const ak = ww2MwShip('akagi', [0, 0, 0], h0, C.akagi.speed, { amp: C.akagi.amp, period: C.akagi.period, phase: C.akagi.phase, t0: world.t });
  const esc = (lx, lz) => ww2MwShip('escort', ww2MidwayToWorld(ak, lx, lz, 0), h0, C.akagi.speed, { amp: C.akagi.amp, period: C.akagi.period, phase: C.akagi.phase, t0: world.t });
  const kaga = ww2MwShip('kaga', ww2MidwayToWorld(ak, -6500, 3500, 0), h0 + 0.6, 2, null);
  kaga.fire = 0.9;
  kaga.hits = [{ local: [2, 60], t: world.t - 95 }, { local: [-4, -10], t: world.t - 80 }, { local: [3, -70], t: world.t - 70 }, { local: [-2, 95], t: world.t - 60 }];
  mw.ships = [ak, esc(-1600, 900), esc(1700, 400), esc(200, -2200), kaga];
  mw.akagi = ak; mw.kaga = kaga;
  // 편대: 플레이어는 가운데. 1번기는 앞 왼쪽, 3번기는 뒤 오른쪽
  const P0 = [ak.pos[0] + C.from[0] * C.dist, C.alt, ak.pos[2] + C.from[1] * C.dist];
  const aim = ww2MwShipAhead(ak, world.t, 50).pos, hd = Math.atan2(aim[0] - P0[0], aim[2] - P0[2]);
  const F = [Math.sin(hd), 0, Math.cos(hd)], R = [Math.cos(hd), 0, -Math.sin(hd)];
  const at = (f, r, u) => [P0[0] + F[0] * f + R[0] * r, P0[1] + u, P0[2] + F[2] * f + R[2] * r];
  const add = (pos, isPlayer) => {
    const p = ww2AddPlane(world, 'sbd3', pos, hd, C.speed, { isPlayer, ordnance: true, assist: isPlayer ? world.assist : { rudder: true, radiator: true } });
    p.throttle = C.throttle; p.rand = world.rand; p.ground = null; p.skill = 'regular';
    return p;
  };
  const lead = add(at(150, -45, 15), false), me = add(P0, true), tail = add(at(-80, 45, 10), false);
  lead.mwRole = 'lead'; me.mwRole = 'player'; tail.mwRole = 'tail';
  lead.callsign = '1번기'; me.callsign = '2번기 Best'; tail.callsign = '3번기';
  me.immune = true;
  world.me = me;
  mw.wing = [lead, me, tail];
  // 빗나갈 자리 (배 좌표): 1번기는 좌현 함교 옆 해면, 3번기는 함미 뒤 해면
  const r = () => world.rand();
  mw.miss = { lead: [-(ak.halfW + 20 + 15 * r()), ak.halfL * 0.14 + (r() - 0.5) * 30], tail: [(r() - 0.5) * 16, -(ak.halfL + 30 + 25 * r())] };
  const push = (rel) => (C.alt - rel) / Math.tan(C.diveDeg * D2R) + 700;
  mw.pilots = [
    { mode: 'approach', aim: mw.miss.lead, alt0: C.alt, pushDist: push(C.releaseAlt.lead) + 250, brakeDist: push(C.releaseAlt.lead) + 600, releaseAlt: C.releaseAlt.lead, autoRelease: true, wob: 3 },
    null,
    {
      mode: 'approach', aim: mw.miss.tail, alt0: C.alt, pushDist: push(C.releaseAlt.tail), brakeDist: push(C.releaseAlt.tail) + 300, releaseAlt: C.releaseAlt.tail, autoRelease: true, wob: 3,
      // 플레이어가 급강하에 들어가고 3초 뒤에 따라 들어간다. 플레이어가 들어가지 않으면 100초에 혼자 들어간다
      hold: () => !(mw.playerDiveT != null && world.t >= mw.playerDiveT + 3) && !(world.playerOut || !world.me.alive) && mw.t < 100,
      station: () => {
        const m = world.me, f = V.norm([m.vel[0], 0, m.vel[2]]), rt = [f[2], 0, -f[0]];
        return [m.pos[0] + rt[0] * 45 - f[0] * 80 + m.vel[0], m.pos[1] + 10, m.pos[2] + rt[2] * 45 - f[2] * 80 + m.vel[2]];
      },
    },
  ];
  say('1942년 6월 4일 10:22. 제6폭격비행대대, 아카기 상공.', 6);
  say('1번기가 먼저 들어간다. J: 다이브 브레이크, L: 폭탄 투하.', 6);
  say('우클릭 망원 조준경으로 갑판을 겨눠라. 500m 아래에서 당겨 올려라.', 6);
  return world;
}

// 플레이어 자리 자동 조종 상태 (검사 · 모의용). noise = { x, z: 배 좌표 조준 오차(m), wob: 흔들림(m), rel: 투하 고도 변화(m) }
function ww2MidwayPlayerPilot(world, noise) {
  const C = WW2_MIDWAY, n = noise || {};
  const rel = C.releaseAlt.player + (n.rel || 0);
  return { mode: 'approach', aim: [n.x || 0, n.z || 0], alt0: C.alt, pushDist: (C.alt - rel) / Math.tan(C.diveDeg * D2R) + 700, brakeDist: (C.alt - rel) / Math.tan(C.diveDeg * D2R) + 1000, releaseAlt: rel, autoRelease: true, wob: n.wob || 0 };
}

// ---------- 급강하 자동 조종 ----------
// 조종간 · 스로틀 · 브레이크만 만진다(비행 모델은 플레이어와 같다). 단계: approach(수평 접근) → push(배면으로 굴러 기수를 내림) → dive(착탄 예측으로 조준) → pull(회복) → egress
function ww2MidwayPilot(world, p, st, dt) {
  const mw = world.midway, ak = mw.akagi, C = WW2_MIDWAY;
  if (!p.alive) return;
  st.t = (st.t || 0) + dt;
  const aimAt = (ship) => {   // 조준점(배 좌표)에 흔들림을 얹어 세계 좌표로
    const w = st.wob ? [Math.sin(st.t * 0.9) * st.wob, Math.cos(st.t * 0.7) * st.wob] : [0, 0];
    return ww2MidwayToWorld(ship, st.aim[0] + w[0], st.aim[1] + w[1], 0);
  };
  if (st.mode === 'approach') {
    // 급강하에 걸릴 시간만큼 앞의 배를 겨눈다: 남은 접근 + 강하 약 44초
    const flat = Math.max(40, Math.hypot(p.vel[0], p.vel[2]));
    st.aheadT = (st.aheadT || 0) - dt;
    if (st.aheadT <= 0 || !st.ahead) {   // 배의 앞날 예측은 0.5초마다 (계산이 무겁다)
      st.aheadT = 0.5;
      let tau = st.tau || 60;
      for (let k = 0; k < 2; k++) {
        st.ahead = ww2MwShipAhead(ak, world.t, tau);
        const A0 = aimAt(st.ahead);
        tau = Math.max(0, Math.hypot(A0[0] - p.pos[0], A0[2] - p.pos[2]) - st.pushDist) / flat + 44;
      }
      st.tau = tau;
    }
    const A = aimAt(st.ahead), H = Math.hypot(A[0] - p.pos[0], A[2] - p.pos[2]);
    st.H = H;
    const holding = st.hold && st.hold();
    const sp = holding && st.station ? st.station() : null;
    const to = sp ? V.sub(sp, p.pos) : [A[0] - p.pos[0], 0, A[2] - p.pos[2]];
    const climb = clamp(((sp ? sp[1] : st.alt0) - p.pos[1]) * 0.01, -0.25, 0.25);
    const hl = Math.max(1, Math.hypot(to[0], to[2]));
    ww2SteerTo(p, V.norm([to[0] / hl, climb, to[2] / hl]), 0.45);
    if (sp) {
      const f = V.norm([world.me.vel[0], 0, world.me.vel[2]]);
      p.throttle = clamp(0.75 + V.dot(to, f) * 0.01 + V.dot(V.sub(world.me.vel, p.vel), f) * 0.03, 0.2, 1);
    } else p.throttle = st.throttle || C.throttle;
    if (H < st.brakeDist) p.diveBrake = true;
    if (H <= st.pushDist && !holding) { st.mode = 'push'; st.pushT = world.t; if (p.mwRole && p !== world.me) world.events.push({ text: `${p.callsign} 급강하!`, dur: 3 }); }
    else if (!holding && st.hold && H > st.pushDist * 1.3) { /* 플레이어가 먼 곳에서 들어갔다: 제 시작점까지 접근을 잇는다 */ }
    return;
  }
  if (st.mode === 'push' || st.mode === 'dive') {
    p.diveBrake = true;
    if (st.mode === 'push') {
      const A = aimAt(ww2MwShipAhead(ak, world.t, Math.max(4, (p.pos[1] - st.releaseAlt) / 110 + 5)));
      const dir = V.norm(V.sub(A, p.pos));
      p.throttle = p.B.f[1] > -0.5 ? 0.5 : 0;
      ww2SteerTo(p, dir, 0.6);
      if (V.angle(p.B.f, dir) < 8 * D2R && p.B.f[1] < -0.6) { st.mode = 'dive'; st.predT = 0; }
      else if (world.t - st.pushT > 14) { st.mode = 'dive'; st.predT = 0; }   // 늦어지면 그대로 조준 단계로
    } else {
      p.throttle = 0;
      st.predT -= dt;
      if (st.naive) {
        // 비교용 '순진한 조준': 기수(망원 조준경 십자선)를 지금 보이는 조준점에 그대로 얹는다 (리드 · 낙하 보정 없음)
        const vh = V.norm(p.vel), d = V.norm(V.sub(aimAt(ak), p.pos));
        st.vdes = V.norm(V.sub(d, V.sub(p.B.f, vh)));
      } else if (st.predT <= 0 || !st.vdes) {
        st.predT = 0.1;
        const bp = V.add(p.pos, V.mul(p.B.u, -C.bombDrop));
        const pr = ww2MidwayPredictBomb(world, bp, p.vel, ak, 1 / 30);
        const sp = V.len(p.vel), vh = V.mul(p.vel, 1 / Math.max(1, sp));
        if (pr) {
          const A = aimAt(pr.ship), err = [A[0] - pr.point[0], 0, A[2] - pr.point[2]], R = Math.max(150, V.dist(p.pos, pr.point));
          st.vdes = V.norm(V.add(vh, V.mul(err, 1 / R)));
          st.err = Math.hypot(err[0], err[2]);
        } else st.vdes = vh;
      }
      ww2MwTrack(p, st.vdes);
    }
    if (p.pos[1] <= st.releaseAlt) {
      if (st.autoRelease && p.ordnance) ww2MidwayRelease(world, p);
      st.mode = 'pull'; st.pullT = world.t;
    }
    return;
  }
  if (st.mode === 'pull') {
    ww2Recover(p);
    if (p.vel[1] > -20) p.diveBrake = false;
    if (p.vel[1] > 0) st.mode = 'egress';
    return;
  }
  // egress: 낮게 벗어나 천천히 오른다
  p.diveBrake = false;
  st.recover = ww2Recovering(p, st.recover);
  if (st.recover) { ww2Recover(p); return; }
  const f = V.norm([p.vel[0], 0, p.vel[2]]);
  p.throttle = 1; p.wep = false;
  ww2SteerTo(p, V.norm([f[0], clamp((300 - p.pos[1]) * 0.004, -0.1, 0.25), f[2]]), 0.4);
}

// 급강하 조준: 비행 경로(속도 방향)를 vdes 로 돌린다. 오차가 조종간 평면(B.u)에 오도록 구르고, 필요한 양력을 받음각 명령으로 바꿔 조종간을 정한다.
// fm.js 의 조종간 규칙(자동 트림 · 조종력 한계 G)을 그대로 거꾸로 푼다
function ww2MwTrack(p, vdes) {
  const spec = p.spec, c = p.ctrl, sp = Math.max(1, V.len(p.vel)), vh = V.mul(p.vel, 1 / sp);
  const e = V.sub(vdes, V.mul(vh, V.dot(vdes, vh)));
  const eu = V.dot(e, p.B.u), er = V.dot(e, p.B.r), em = Math.hypot(eu, er);
  // 구르기: 오차 방향을 +u(당김) 쪽으로. 반대쪽이 더 가까우면 밀어서 고친다
  let phi = Math.atan2(er, eu);
  if (Math.abs(phi) > Math.PI / 2 + 0.35) phi = phi > 0 ? phi - Math.PI : phi + Math.PI;
  c.roll = clamp(phi * 1.6 * clamp(em / 0.006, 0, 1) - p.w.p * 0.3, -1, 1);
  c.yaw = 0;
  // 경로 각속도 = 1.6 x (u 방향 오차). 필요한 양력 → 받음각 → 조종간
  const rho = ww2Rho(p.pos[1]), q = 0.5 * rho * sp * sp, mass = ww2Mass(p);
  const upP = V.norm(V.sub(p.B.u, V.mul(vh, V.dot(p.B.u, vh))));
  const L = mass * (sp * 1.6 * eu + G0 * upP[1]);
  const stallA = spec.stallDeg * D2R, cla = (spec.clMax - spec.cl0) / stallA, negA = -(0.9 + spec.cl0) / cla;
  const flapCl = p.flaps ? WW2_FM.flapCl : 0;
  const alpha = (L / Math.max(1, q * spec.S) - spec.cl0 - flapCl) / cla;
  const trim = clamp((mass * G0 / Math.max(1, q * spec.S) - spec.cl0 - flapCl) / cla, -0.06, stallA * 0.8);
  const gMax = ww2Table(spec.stickG, p.ias * 3.6);
  const aMax = Math.max(trim, Math.min(stallA * 1.2, (gMax * mass * G0 / Math.max(1, q * spec.S) - spec.cl0 - flapCl) / cla));
  c.pitch = alpha >= trim ? clamp((alpha - trim) / Math.max(1e-4, aMax - trim), 0, 0.8) : clamp((alpha - trim) / Math.max(1e-4, trim - negA * 0.85), -0.6, 0);
}

// ---------- 투하 ----------
// 기체 속도를 그대로 이어받은 폭탄을 떨어뜨린다(분산 포함). 플레이어 폭탄은 아주 약한 보정(최대 3.5m), AI 폭탄은 정해 둔 자리로 빗나간다
function ww2MidwayRelease(world, p) {
  const mw = world.midway, C = WW2_MIDWAY;
  if (!mw || (mw.phase !== 'sbd' && mw.phase !== 'aftermath') || !p || !p.alive || !p.ordnance) return null;
  const role = p === world.me ? 'player' : p.mwRole;
  if (role === 'player' && mw.phase !== 'sbd') return null;   // 제한 시간 뒤(폭격 결과 중)에는 투하할 수 없다. 3번기는 늦게 떨어뜨릴 수 있다
  const sp = Math.max(1, V.len(p.vel)), vh = V.mul(p.vel, 1 / sp);
  let e1 = V.cross(vh, [0, 1, 0]);
  e1 = V.len(e1) < 0.1 ? p.B.r.slice() : V.norm(e1);
  const e2 = V.cross(e1, vh), sig = role === 'player' ? C.dispersion.player : C.dispersion.ai;
  const a1 = sig * ww2MwGauss(world), a2 = sig * ww2MwGauss(world);
  const pos = V.add(p.pos, V.mul(p.B.u, -C.bombDrop));
  let vel = V.add(p.vel, V.add(V.mul(e1, a1 * sp), V.mul(e2, a2 * sp)));
  const bomb = { pos, vel, owner: p, role, t: 0, done: false, hit: false, local: null, point: null, releaseAlt: p.pos[1], releaseT: world.t, assistM: 0 };
  if (role === 'player') {
    const a = ww2MidwayAssist(world, pos, vel);
    bomb.vel = a.vel; bomb.assistM = a.shift; bomb.aimLocal = a.before; bomb.predLocal = a.after;
    Object.assign(mw.playerBomb, { released: true, assistM: a.shift, aimLocal: a.before, releaseAlt: p.pos[1], releaseT: world.t });
    world.events.push({ text: '폭탄 투하! 당겨 올려라!', dur: 3 });
  } else {
    bomb.vel = ww2MidwayPlanMiss(world, pos, vel, mw.miss[role] || [-60, 0]);
    world.events.push({ text: `${p.callsign} 투하.`, dur: 2 });
  }
  p.ordnance = false;
  mw.bombs.push(bomb);
  return bomb;
}

// ---------- 탈출 ----------
function ww2MidwayBail(world) {
  const me = world.me;
  if (world.playerOut || me.onGround || me.hp.pilot <= 0 || me.pos[1] <= 1.5) return false;
  if (me.pos[1] < WW2_CHUTE_ALT) {
    me.hp.pilot = 0;
    ww2Kill(me, '낙하산이 펴지지 않음');
    me.deadBy = '낙하산이 펴지지 않음';
    return false;
  }
  world.chute = { pos: me.pos.slice(), sea: true };
  world.chutes.push(world.chute);
  world.injury = ww2Verdict(world, me, true);
  world.playerOut = 'bailed';
  world.bailT = 0;
  me.immune = false;
  ww2PilotOutcome(world, me, world.injury);
  ww2Kill(me, '탈출');
  world.events.push({ text: `탈출. 바다에 내려 구조를 기다린다. 상태: ${world.injury}`, dur: 4 });
  return true;
}

// ---------- 진행 ----------
function ww2MidwayStep(world, dt, playerFire) {
  const mw = world.midway;
  world.t += dt; mw.t += dt; mw.clock += dt;
  if (mw.phase === 'sbd' || mw.phase === 'aftermath' || mw.phase === 'done') ww2MidwayStepDive(world, dt, playerFire);
  if (world.over) world.overT += dt;
}

function ww2MidwayStepDive(world, dt, playerFire) {
  const mw = world.midway, me = world.me, ak = mw.akagi, C = WW2_MIDWAY;
  const say = (text, dur) => world.events.push({ text, dur: dur || 4 });
  // 함선
  for (const s of mw.ships) {
    if (s.turn) ww2MwShipSub(s, world.t - dt, dt);
    else { s.pos[0] += Math.sin(s.heading) * s.speed * dt; s.pos[2] += Math.cos(s.heading) * s.speed * dt; }
  }
  // 플레이어가 급강하에 들어갔는가 (3번기가 이 뒤를 따른다)
  if (mw.playerDiveT == null && me.alive && me.vel[1] < -30 && me.B.f[1] < -0.5) mw.playerDiveT = world.t;
  // AI 조종 · 사격
  mw.wing.forEach((p, i) => { const st = mw.pilots[i]; if (st && p !== me && p.alive) ww2MidwayPilot(world, p, st, dt); });
  for (const p of world.planes) {
    if (p.gone) continue;
    if (p === me && me.alive && !world.playerOut) ww2FireGuns(world, p, playerFire, dt);
    if (p.alive && p.spec.turrets) ww2FireTurrets(world, p, dt);
    ww2StepPlane(p, dt);
    if (!p.alive && p.pos[1] <= 1) { p.goneT = (p.goneT || 0) + dt; if (p.goneT > 8 && p !== me) p.gone = true; }
  }
  // 면역은 살아 있을 때만이다: 해면 충돌 · 낙하산 미전개로 죽은 뒤에 조종사 HP 를 되살리지 않는다
  if (me.immune) { if (me.alive) ww2ImmuneFloor(me); else me.immune = false; }
  ww2StepBullets(world, dt);
  for (const c of world.chutes) c.pos[1] = Math.max(0, c.pos[1] - 6 * dt);
  ww2MidwayStepBombs(world, dt);
  ww2MidwayStepFlak(world, dt);
  ww2MidwayStepEffects(world, dt);
  // 면역 해제: 3번기 폭탄 폭발(폭탄 단계에서), 500m 아래에서 당김, 예비 시간
  if (mw.immune && mw.phase === 'sbd') {
    if (me.alive && me.pos[1] < C.immunePullAlt && (me.ctrl.pitch > C.immunePull || me.G > C.immunePullG)) ww2MidwayImmuneOff(world, 'pullout');
    else if (mw.t >= C.immuneMaxT) ww2MidwayImmuneOff(world, 'timeout');
  }
  // 단계
  const flying = mw.bombs.some((b) => b.role === 'player' && !b.done);
  if (mw.phase === 'sbd') {
    const lost = !me.alive && (world.playerOut === 'bailed' || me.pos[1] <= 1.5 || me.hp.pilot <= 0);
    if (!flying && mw.playerBomb.released) ww2MidwayAftermath(world, mw.playerBomb.hit ? C.aftermathT : C.aftermathT - 2);
    else if (!flying && lost) ww2MidwayAftermath(world, C.lostAftermathT);
    else if (!flying && mw.t >= C.timeLimit) { say('제한 시간. 폭탄을 떨어뜨리지 못했다.', 4); ww2MidwayAftermath(world, C.lostAftermathT); }
  } else if (mw.phase === 'aftermath') {
    if (mw.t >= mw.aftermathLen && !flying) ww2MidwayFinish(world);
  }
}
function ww2MidwayImmuneOff(world, why) {
  const mw = world.midway;
  if (!mw.immune) return;
  mw.immune = false; mw.immuneOffBy = why; world.me.immune = false;
}
function ww2MidwayAftermath(world, len) {
  const mw = world.midway;
  mw.phase = 'aftermath'; mw.t = 0; mw.aftermathLen = len;
  ww2MidwayImmuneOff(world, mw.immuneOffBy || 'aftermath');
}

// 폭탄: 탄도 · 갑판 판정 · 폭발
function ww2MidwayStepBombs(world, dt) {
  const mw = world.midway, ak = mw.akagi, C = WW2_MIDWAY;
  const n = Math.max(1, Math.ceil(dt / C.bombStep - 1e-9)), h = dt / n;
  for (const b of mw.bombs) {
    if (b.done) continue;
    for (let i = 0; i < n && !b.done; i++) {
      const p0 = b.pos.slice();
      ww2MwBombSub(b, h); b.t += h;
      const r = ww2MwBombCross(p0, b.pos, ak);
      if (r) ww2MidwayImpact(world, b, r);
    }
  }
}
function ww2MidwayImpact(world, b, r) {
  const mw = world.midway, ak = mw.akagi;
  b.done = true; b.hit = r.deck; b.local = r.local; b.point = r.point; b.pos = r.point.slice(); b.vel = [0, 0, 0];
  b.offsetM = ww2MwOffset(ak, r.local); b.missM = ww2MwMiss(ak, r.local);
  if (r.deck) {
    ak.hits.push({ local: r.local.slice(), t: world.t });
    mw.blasts.push({ ship: ak, local: r.local.slice(), y: ak.deckY, t0: world.t, scale: 1.3 });
    if (!mw.akagiHitT) {
      mw.akagiHitT = world.t;
      // 2차 폭발: 갑판의 연료 · 폭탄을 실은 함재기와 격납고
      const R = () => world.rand();
      for (const dtS of [1.4, 2.9, 4.6, 6.3, 8.0]) mw.secondary.push({ t: world.t + dtS + R() * 0.6, local: [(R() - 0.5) * ak.halfW * 1.4, clamp(r.local[1] + (R() - 0.5) * 140, -ak.halfL * 0.9, ak.halfL * 0.9)], scale: 1.5 + R() * 0.8 });
    }
  } else mw.blasts.push({ pos: r.point.slice(), y: 0, t0: world.t, scale: 1.25, water: true });
  const off = Math.round(b.missM);
  if (b.role === 'player') {
    Object.assign(mw.playerBomb, { hit: r.deck, offsetM: b.offsetM, missM: b.missM, local: r.local.slice() });
    world.events.push({ text: r.deck ? '명중! 아카기 비행갑판에 폭탄이 꽂혔다!' : `빗나갔다. 갑판에서 ${off}m.`, dur: 5 });
  } else {
    mw.wingBombs.push({ role: b.role, hit: r.deck, local: r.local.slice(), missM: b.missM });
    world.events.push({ text: b.role === 'lead' ? `1번기 폭탄, 함교 옆 해면. ${off}m 빗나감.` : `3번기 폭탄, 함미 쪽 해면. ${off}m 빗나감.`, dur: 3 });
    if (b.role === 'tail') ww2MidwayImmuneOff(world, 'wingman');
  }
}

// 대공포: 중 · 경 대공포 폭연과 예광. 플레이어 가까이 터지면 확률로 손상 (world.rand)
function ww2MidwayStepFlak(world, dt) {
  const mw = world.midway, me = world.me, F = WW2_MIDWAY.flak, ak = mw.akagi;
  for (const f of mw.flak) f.t += dt;
  mw.flak = mw.flak.filter((f) => f.t < (f.kind === 'heavy' ? 6.5 : 2.4));
  if (mw.phase === 'done') return;
  const guns = mw.ships.filter((s) => s.name !== 'kaga');
  const targets = world.planes.filter((p) => p.alive && !p.gone);
  if (!targets.length) return;
  const pick = () => (me.alive && (world.rand() < 0.6 || targets.length === 1) ? me : targets[Math.floor(world.rand() * targets.length) % targets.length]);
  // 플레이어를 겨눈 탄 한 발의 손상 확률 = P x (1 - 거리/사거리)^2 (폭연 그림의 위치와는 따로 정한다)
  const hitMe = (p, near, P, dmg, shell) => {
    if (p !== me || !me.alive || world.playerOut) return;
    const k = Math.max(0, near);
    if (world.rand() >= P * k * k) return;
    let u = world.rand(), part = 'fuselage';
    for (const [k, w] of WW2_MIDWAY.parts) { if (u < w) { part = k; break; } u -= w; }
    mw.flakHits++;
    ww2Damage(world, me, part, dmg, false, null, shell);
  };
  // 중대공포 (아카기 · 호위함): 표적의 앞쪽에 오차를 얹어 터진다
  mw.heavyT -= dt;
  while (mw.heavyT <= 0) {
    mw.heavyT += F.heavyEvery * (0.6 + 0.8 * world.rand());
    const p = pick(), slant = V.dist(p.pos, ak.pos);
    if (Math.hypot(p.pos[0] - ak.pos[0], p.pos[2] - ak.pos[2]) > F.heavyRange || p.pos[1] < 300) continue;
    const s = F.heavyErr + F.heavyErrPerM * slant;
    const pos = V.add(V.madd(p.pos, p.vel, 0.8), [ww2MwGauss(world) * s, ww2MwGauss(world) * s * 0.6, ww2MwGauss(world) * s]);
    mw.flak.push({ pos, t: 0, kind: 'heavy' });
    hitMe(p, 1 - slant / F.heavyRange, F.heavyP, 3 + 5 * world.rand(), true);
  }
  // 경대공포 (25mm): 가까이 · 낮게 오면 예광이 솟는다
  mw.lightT -= dt;
  while (mw.lightT <= 0) {
    mw.lightT += F.lightEvery * (0.5 + world.rand());
    const p = pick();
    let gun = null, gd = F.lightRange;
    for (const s of guns) { const d = V.dist(p.pos, [s.pos[0], s.deckY, s.pos[2]]); if (d < gd) { gd = d; gun = s; } }
    if (!gun || p.pos[1] > F.lightAlt) continue;
    const from = ww2MidwayToWorld(gun, (world.rand() - 0.5) * gun.halfW * 2, (world.rand() - 0.5) * gun.halfL * 1.6, gun.deckY + 2);
    const s = F.lightErr + F.lightErrPerM * gd;
    const pos = V.add(V.madd(p.pos, p.vel, 0.2), [ww2MwGauss(world) * s, ww2MwGauss(world) * s, ww2MwGauss(world) * s]);
    mw.flak.push({ pos, t: 0, kind: 'light', from });
    hitMe(p, 1 - gd / F.lightRange, F.lightP, 1.5, false);
  }
  if (mw.flak.length > F.max) mw.flak.splice(0, mw.flak.length - F.max);
}

// 화재 · 2차 폭발 · 폭발 수명
function ww2MidwayStepEffects(world, dt) {
  const mw = world.midway, ak = mw.akagi;
  if (mw.akagiHitT != null) ak.fire = Math.min(1, (world.t - mw.akagiHitT) / 6);
  for (const s of mw.secondary) {
    if (s.done || world.t < s.t) continue;
    s.done = true;
    ak.hits.push({ local: s.local.slice(), t: world.t });
    mw.blasts.push({ ship: ak, local: s.local.slice(), y: ak.deckY, t0: world.t, scale: s.scale });
  }
  mw.blasts = mw.blasts.filter((b) => world.t - b.t0 < (b.water ? 7 : 16));
}

// ---------- 결과 ----------
function ww2MidwayFinish(world) {
  const mw = world.midway, me = world.me, pb = mw.playerBomb;
  mw.phase = 'done'; mw.t = 0;
  world.resolved = true;
  if (!me.pilotOutcome) ww2PilotOutcome(world, me, me.alive ? '무사' : world.playerOut === 'bailed' ? world.injury : '전사');
  world.result = ww2MidwayResult(world);
  const r = world.result;
  world.over = pb.hit ? `아카기 격침 — 1,000lb 폭탄이 비행갑판에 명중${r.alive ? '' : ' · 내 기체 손실'}`
    : !r.alive && !pb.released ? `실패 — ${me.deadBy || '기체 손실'} · 아카기 생존`
    : pb.released ? `아카기 생존 — 폭탄이 갑판에서 ${Math.round(pb.missM || 0)}m 빗나감` : '아카기 생존 — 폭탄을 투하하지 못했다';
}
// 결과 객체: 영국 본토 항공전 결과 화면 · 캠페인 코드가 읽는 이름도 빈 값으로 채워 둔다 (campaign.js 에는 넘기지 않는다)
function ww2MidwayResult(world) {
  const mw = world.midway, me = world.me, pb = mw.playerBomb;
  const alive = !!me.alive && !world.playerOut;
  const bailed = world.playerOut === 'bailed';
  const grade = pb.hit ? (alive ? '대승' : '승리') : '패배';
  return {
    missionId: 'midway', mission: 'midway', part: mw.part, grade, akagi: pb.hit ? 'sunk' : 'survived',
    playerBomb: { released: !!pb.released, hit: !!pb.hit, offsetM: pb.offsetM, missM: pb.missM, assistM: pb.assistM },
    alive, bailed, pilot: me.pilotOutcome || (alive ? '무사' : '전사'), deadBy: alive ? null : me.deadBy, immuneOffBy: mw.immuneOffBy, flakHits: mw.flakHits,
    wingBombs: mw.wingBombs.map((b) => ({ role: b.role, hit: b.hit, missM: b.missM })),
    sunk: pb.hit ? 1 : 0, ships: 1, stopped: 0, total: 0, bombersDown: 0, fightersDown: 0,
    rafLost: world.planes.filter((p) => !p.alive).length, kills: 0, nextWingmen: 0,
    injury: world.injury, light: 0, serious: 0, dead: 0, casualties: 0, myPilots: [], matePilots: [],
  };
}
