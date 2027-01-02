// [ww2/midway.js] 미드웨이 임무(1942-06-04) 규칙. DOM 없음. mission.js 의 ww2NewMission · ww2MissionStep 첫머리가 mode 'midway' 를 여기로 넘긴다.
// WW2_MISSIONS 에 등록하지 않는다(영국 본토 항공전의 폭격 · 캠페인 규칙과 섞지 않는다). 규격은 docs/MIDWAY_PROGRESS.md 2절.
// 1부(VT-3 의 TBD 뇌격, 히류)가 먼저 돌고, 끝나면 ww2MidwayStartDive(world) 로 2부(VB-6 의 SBD 급강하 폭격, 아카기)가 이어진다.
// opts.midwayPart === 2 면 2부부터 시작한다(2부 재시도). 연출(배속 · 카메라 · 자막)은 cinema.js 가 맡고 여기는 phase 만 정확히 둔다.
// 화면이 연출을 붙이면(mw.show = { cardLen, introLen }) 자막 단계가 길어지고 2부 앞에 'intro'(조종 전 진입 장면)가 든다.
//
// ── 상태 world.midway (1부) ── 1부 규칙과 필드는 파일 끝 '1부' 절의 설명을 본다
//   phase : 'tbd'(1부 조종) → 'tbd_dead'(플레이어 격추) → 'tbd_last'(마지막 VT-3 기가 수면 직전) → 'tbd_after'(추락 뒤 2초) → 'card'(자막 자리) → 'sbd'
//
// ── 상태 world.midway (2부) ──
//   phase : 'sbd'(2부 조종) → 'aftermath'(폭격 결과, 약 9초) → 'done'(world.over · world.result 확정)
//   t     : 지금 phase 에 들어온 뒤 흐른 초.  clock: 임무 전체 초.  part: 1 또는 2.  part1: 1부 요약(1부를 거쳤을 때만, ww2MidwayResult 의 part1)
//   ships : 함선 [아카기, 호위함 3, Kaga, Soryu] (2절 함선 형식 + h0 · turn: 완만한 변침).  akagi · kaga · soryu: 그중 해당 객체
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
  alt: 5000, dist: 3800, speed: 78, throttle: 0.75,      // 2부 시작: 아카기에서 수평 3,800m, 고도 5,000m. 조종을 넘겨받고 약 30초 뒤가 급강하 지점이다
  burning: { kaga: [8095, -3436], soryu: [9600, 2935] },   // 불타는 Kaga(기수 왼쪽 23도, 8.8km, 아카기에서 5.5km) · Soryu(오른쪽 17도, 10km, 아카기에서 6.5km): [앞, 오른쪽] m, 조종 인수 자리 기준
  from: [0.674, 0.738],                                    // 시작 방향(아카기에서 본 수평 단위벡터): 해를 등지고 들어온다 (midway_scene 의 태양 방향)
  timeLimit: 240,                                          // 'sbd' 제한 시간 (s). 투하하지 않아도 여기서 끝난다
  immuneMaxT: 150, immunePullAlt: 500, immunePull: 0.3, immunePullG: 2.5,
  aftermathT: 9, lostAftermathT: 5,
  bombK: 3.0e-5, bombStep: 1 / 120, bombDrop: 1.0,         // bombDrop: 폭탄은 기체 중심에서 B.u 아래로 1m 에서 떨어진다
  dispersion: { player: 0.0045, ai: 0.0065 },              // 투하 순간 속도 방향 오차의 표준편차 (rad). 플레이어가 조금 작다
  assist: { radius: 23, gain: 0.14, max: 3.5 },              // 착탄 예상점이 갑판 중심선에서 radius(m) 안이면 거리 x gain 만큼, 최대 max(m) 중심선 쪽으로. 갑판 밖 약 2.5m 까지만 살린다 (명중률 +10%p 안팎)
  diveDeg: 70, releaseAlt: { lead: 700, tail: 650, player: 550 },
  pushLead: 900, tailDelay: 6,                              // 급강하 시작점 여유(m): 구르고 기수를 내리는 거리. tailDelay(s): 3번기는 플레이어가 들어가고 이만큼 뒤에 따른다 (먼저 투하하지 않게)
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
// 갑판 위 구조물 [x0, x1, z0, z1, 갑판 위 높이]: 함교(아카기 · 히류는 좌현, Kaga 는 우현)와 호위함 상부 구조. midway_scene.js 의 상자와 같은 값 (마스트는 뺀다)
const WW2_MIDWAY_TOPS = {
  akagi: [[-16.05, -7.25, 5.4, 28.4, 5.5], [-14.75, -8.25, 14.4, 26.9, 14]],
  hiryu: [[-14.2, -6.4, -4.1, 16.3, 4.9], [-13.1, -7.3, 3.8, 14.9, 12.4]],
  kaga: [[7.25, 16.05, -18.2, 4.8, 5.5], [8.25, 14.75, -9.2, 3.3, 14]],
  escort: [[-2.72, 2.72, 13.5, 31.5, 9]],
};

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

// ---------- 기체와 함선의 충돌 ----------
// 선체 · 비행갑판(갑판 높이 아래의 회전 사각형)이나 갑판 위 구조물 안인가
function ww2MwInShip(ship, q) {
  const loc = ww2MidwayLocal(ship, q), x = loc[0], z = loc[1], y = q[1] - ship.deckY;
  if (y <= 0 && Math.abs(x) <= ship.halfW && Math.abs(z) <= ship.halfL) return loc;
  for (const [x0, x1, z0, z1, h] of WW2_MIDWAY_TOPS[ship.name] || []) if (y <= h && x >= x0 && x <= x1 && z >= z0 && z <= z1) return loc;
  return null;
}
// prev → 지금 자리 사이에 함선에 닿았으면 추락(치명타 면역 중에도 해면 충돌처럼). 잔해는 그 자리에서 배와 함께 간다. 난수를 쓰지 않는다
function ww2MwShipHit(world, p, prev) {
  const mw = world.midway;
  for (const q of [[(prev[0] + p.pos[0]) / 2, (prev[1] + p.pos[1]) / 2, (prev[2] + p.pos[2]) / 2], p.pos]) {
    for (const ship of mw.ships) {
      const loc = ww2MwInShip(ship, q);
      if (!loc) continue;
      const wasAlive = p.alive;
      ww2Kill(p, '함선 충돌');
      p.hp.pilot = 0; p.immune = false; p.vel = [0, 0, 0]; p.fire = Math.max(p.fire, 0.5);
      p.mwWreck = { ship, local: loc, y: q[1] };
      p.pos = ww2MidwayToWorld(ship, loc[0], loc[1], q[1]);
      if (p.mwVt3) { if (p.mwDeadT == null) p.mwDeadT = world.t; p.mwImpactT = world.t; }   // 수면 충돌과 같이 끝난 것으로 본다
      mw.blasts.push({ ship, local: loc.slice(), y: q[1], t0: world.t, scale: 0.8 });
      mw.shipHits = (mw.shipHits || []).concat({ key: p.key, player: p === world.me, ship: ship.name, alive: wasAlive, t: world.t });
      if (wasAlive) world.events.push({ text: p === world.me ? '함선에 충돌했다!' : `${p.callsign} 함선 충돌!`, dur: 3 });
      return true;
    }
  }
  return false;
}
// 함선에 박은 잔해: 배를 따라간다. 플레이어 기체와 TBD 는 남고(TBD 는 1부 규칙이 치운다), 나머지는 잠시 뒤 사라진다
function ww2MwWreckStep(world, p, dt) {
  const w = p.mwWreck;
  p.pos = ww2MidwayToWorld(w.ship, w.local[0], w.local[1], w.y);
  p.goneT = (p.goneT || 0) + dt;
  if (p.goneT > 2 && p !== world.me && !p.mwVt3) p.gone = true;
}
// 비행 모델 한 걸음 + 함선 충돌
function ww2MwFly(world, p, dt) {
  if (p.mwWreck) { ww2MwWreckStep(world, p, dt); return; }
  const prev = p.pos.slice();
  ww2StepPlane(p, dt);
  ww2MwShipHit(world, p, prev);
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
  // 기본은 1부(VT-3)부터. 2부 재시도(opts.midwayPart === 2)는 바로 2부 (그때 난수 순서는 1부가 없던 때와 같다)
  if (o.midwayPart === 2) ww2MidwayStartDive(world);
  else ww2MidwayStartTorpedo(world);
  return world;
}

// 2부 시작: VB-6 의 SBD 3기(1번기 · 플레이어 2번기 Best · 3번기)가 아카기를 향해 고도 5,000m 로 급강하 시작점 앞에 있다
function ww2MidwayStartDive(world) {
  const C = WW2_MIDWAY, say = (text, dur) => world.events.push({ text, dur: dur || 5 });
  Object.assign(world, { planes: [], bullets: [], hitFx: [], chutes: [], chute: null, playerOut: null, over: null, overT: 0, result: null, resolved: false, injury: null, bailT: 0 });
  const mw = Object.assign(world.midway, {
    phase: 'sbd', part: 2, t: 0, bombs: [], blasts: [], flak: [], torpedoes: [], immune: true, immuneOffBy: null, playerDiveT: null,
    playerBomb: { released: false, hit: false, offsetM: null, missM: null, assistM: 0, local: null, aimLocal: null },
    diveCue: false,
    wingBombs: [], heavyT: 1.5, lightT: 0, secondary: [], aftermathLen: C.aftermathT, lostT: 0, flakHits: 0, events: [],
  });
  mw.clock = mw.clock || 0;
  // 함선: 아카기(진행 · 변침), 호위함 3척, 멀리 불타는 Kaga · Soryu (VB-6 본대가 이미 내려가 맞혔다)
  const away = [-C.from[0], -C.from[1]];   // 아카기는 플레이어 반대쪽으로 달린다: 함미 쪽에서 들어가는 급강하
  const h0 = Math.atan2(away[0], away[1]);
  const ak = ww2MwShip('akagi', [0, 0, 0], h0, C.akagi.speed, { amp: C.akagi.amp, period: C.akagi.period, phase: C.akagi.phase, t0: world.t });
  const esc = (lx, lz) => ww2MwShip('escort', ww2MidwayToWorld(ak, lx, lz, 0), h0, C.akagi.speed, { amp: C.akagi.amp, period: C.akagi.period, phase: C.akagi.phase, t0: world.t });
  // 편대 기준: 조종을 넘기는 자리 P0 에서 아카기를 향한 기수(F)와 오른쪽(R)
  const P0 = [ak.pos[0] + C.from[0] * C.dist, C.alt, ak.pos[2] + C.from[1] * C.dist];
  const aim = ww2MwShipAhead(ak, world.t, 50).pos, hd = Math.atan2(aim[0] - P0[0], aim[2] - P0[2]);
  const F = [Math.sin(hd), 0, Math.cos(hd)], R = [Math.cos(hd), 0, -Math.sin(hd)];
  const at = (f, r, u) => [P0[0] + F[0] * f + R[0] * r, P0[1] + u, P0[2] + F[2] * f + R[2] * r];
  const sea = (f, r) => at(f, r, -P0[1]);   // 해면 위 (y = 0)
  // 불타는 두 척은 조종을 넘기는 자리에서 기수 기준 왼쪽 23도(Kaga) · 오른쪽 17도(Soryu)에 있다 (C.burning). 아카기 · 1 · 3번기 경로와 겹치지 않는다
  const kaga = ww2MwShip('kaga', sea(C.burning.kaga[0], C.burning.kaga[1]), h0 + 0.6, 2, null);
  kaga.fire = 0.9;
  kaga.hits = [{ local: [2, 60], t: world.t - 95 }, { local: [-4, -10], t: world.t - 80 }, { local: [3, -70], t: world.t - 70 }, { local: [-2, 95], t: world.t - 60 }];
  // Soryu: 아카기와 거의 같은 때 맞았으므로 Kaga 보다 명중 흔적이 최근이다
  const soryu = ww2MwShip('soryu', sea(C.burning.soryu[0], C.burning.soryu[1]), h0 - 0.35, 1.5, null);
  soryu.fire = 0.85;
  soryu.hits = [{ local: [1, 55], t: world.t - 34 }, { local: [-3, -8], t: world.t - 30 }, { local: [2, -62], t: world.t - 27 }];
  mw.ships = [ak, esc(-1600, 900), esc(1700, 400), esc(200, -2200), kaga, soryu];
  mw.akagi = ak; mw.kaga = kaga; mw.soryu = soryu;
  // 편대: 플레이어는 가운데. 1번기는 앞 왼쪽, 3번기는 뒤 오른쪽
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
  const push = (rel) => (C.alt - rel) / Math.tan(C.diveDeg * D2R) + C.pushLead;
  mw.pilots = [
    { mode: 'approach', aim: mw.miss.lead, alt0: C.alt, pushDist: push(C.releaseAlt.lead) + 250, brakeDist: push(C.releaseAlt.lead) + 600, releaseAlt: C.releaseAlt.lead, autoRelease: true, wob: 3 },
    null,
    {
      mode: 'approach', aim: mw.miss.tail, alt0: C.alt, pushDist: push(C.releaseAlt.tail), brakeDist: push(C.releaseAlt.tail) + 300, releaseAlt: C.releaseAlt.tail, autoRelease: true, wob: 3,
      // 플레이어가 급강하에 들어가고 tailDelay 초 뒤에 따라 들어간다. 플레이어가 들어가지 않으면 100초에 혼자 들어간다
      hold: () => !(mw.playerDiveT != null && world.t >= mw.playerDiveT + C.tailDelay) && !(world.playerOut || !world.me.alive) && mw.t < 100,
      station: () => {
        if (mw.playerDiveT != null) return null;   // 플레이어가 내려가면 따라 내려가지 않고 그 고도에서 속도를 줄여 tailDelay 를 기다린다 (먼저 투하하지 않게)
        const m = world.me, f = V.norm([m.vel[0], 0, m.vel[2]]), rt = [f[2], 0, -f[0]];
        return [m.pos[0] + rt[0] * 45 - f[0] * 80 + m.vel[0], m.pos[1] + 10, m.pos[2] + rt[2] * 45 - f[2] * 80 + m.vel[2]];
      },
    },
  ];
  say('1942년 6월 4일 10:22. 제6폭격비행대대, 아카기 상공.', 6);
  if (mw.show && mw.show.introLen > 0) ww2MwStartIntro(world, mw.show.introLen);
  else ww2MwDiveBrief(world);
  return world;
}

// 플레이어 자리 자동 조종 상태 (검사 · 모의용). noise = { x, z: 배 좌표 조준 오차(m), wob: 흔들림(m), rel: 투하 고도 변화(m) }
function ww2MidwayPlayerPilot(world, noise) {
  const C = WW2_MIDWAY, n = noise || {};
  const rel = C.releaseAlt.player + (n.rel || 0);
  return { mode: 'approach', aim: [n.x || 0, n.z || 0], alt0: C.alt, pushDist: (C.alt - rel) / Math.tan(C.diveDeg * D2R) + C.pushLead, brakeDist: (C.alt - rel) / Math.tan(C.diveDeg * D2R) + C.pushLead + 300, releaseAlt: rel, autoRelease: true, wob: n.wob || 0 };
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
    } else p.throttle = holding && mw.playerDiveT != null ? 0.2 : st.throttle || C.throttle;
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
    if (p.vel[1] < -20) p.throttle = 0;   // 속도가 덜 붙어야 당김 반지름이 작다
    else p.diveBrake = false;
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
  // 당길 방향(+u · -u) 중에서는 정립(조종석이 위)에 가까운 쪽을 고르고, 오차가 작으면 정립으로 굴린다. 배면인 채 투하하면 당길 때 수직을 지나 돌아 나와 100m 넘게 더 잃는다
  const up = V.sub([0, 1, 0], V.mul(vh, vh[1]));
  const psi = V.len(up) > 0.05 ? Math.atan2(V.dot(up, p.B.r), V.dot(up, p.B.u)) : 0;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let off = wrap(Math.atan2(er, eu) - psi);
  if (Math.abs(off) > Math.PI / 2) off = wrap(off + Math.PI);
  const phi = wrap(psi + off * clamp(em / 0.006, 0, 1));
  c.roll = clamp(phi * 1.6 - p.w.p * 0.3, -1, 1);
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
  if (mw && mw.part === 1) return ww2MidwayDropTorpedo(world, p);   // 1부: 어뢰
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
  if (mw.part === 1) ww2MidwayStepTorpedo(world, dt, playerFire);
  else if (mw.phase === 'intro') ww2MidwayStepIntro(world, dt);
  else if (mw.phase === 'sbd' || mw.phase === 'aftermath' || mw.phase === 'done') ww2MidwayStepDive(world, dt, playerFire);
  if (world.over) world.overT += dt;
}

// ---------- 진입 장면 ----------
// 조종을 넘기기 전: 편대와 함선을 시작 자리의 뒤에서 등속 직선으로 옮겨 놓기만 한다(비행 모델 · 대공포 · 타이머 · 난수 없음).
// 끝나면 정확히 2부의 시작 상태가 되므로, 조종을 넘긴 뒤는 2부 재시도와 같은 조건이다
function ww2MwIntroPlace(world, back) {
  for (const o of world.midway.intro) for (let i = 0; i < 3; i++) o.obj.pos[i] = o.pos[i] - o.vel[i] * back;
}
function ww2MwStartIntro(world, len) {
  const mw = world.midway;
  mw.intro = mw.wing.map((p) => ({ obj: p, pos: p.pos.slice(), vel: p.vel.slice() }))
    .concat(mw.ships.map((s) => ({ obj: s, pos: s.pos.slice(), vel: [Math.sin(s.heading) * s.speed, 0, Math.cos(s.heading) * s.speed] })));
  mw.introLen = len; mw.phase = 'intro'; mw.t = 0;
  ww2MwIntroPlace(world, len);
}
function ww2MidwayStepIntro(world, dt) {
  const mw = world.midway;
  ww2MwIntroPlace(world, Math.max(0, mw.introLen - mw.t));
  if (mw.t < mw.introLen) return;
  mw.phase = 'sbd'; mw.t = 0; mw.intro = null;
  for (const s of mw.ships) if (s.turn) s.turn.t0 = world.t;   // 변침도 조종을 넘긴 때부터
  ww2MwDiveBrief(world);
}
function ww2MwDiveBrief(world) {
  world.events.push({ text: '1번기가 먼저 들어간다. J: 다이브 브레이크, L: 폭탄 투하.', dur: 6 });
  world.events.push({ text: 'C 조종석에서 우클릭 망원 조준경으로 갑판을 겨눠라. 500m 아래에서 당겨 올려라.', dur: 6 });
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
  // 급강하 지점 안내 (한 번): 지금 고도에서 diveDeg 로 내려가면 배에 닿는 수평 거리 + 여유 250m (구르고 기수를 내리는 시간)
  if (!mw.diveCue && mw.phase === 'sbd' && mw.playerDiveT == null && me.alive && !world.playerOut && me.ordnance
    && Math.hypot(me.pos[0] - ak.pos[0], me.pos[2] - ak.pos[2]) <= (me.pos[1] - C.releaseAlt.player) / Math.tan(C.diveDeg * D2R) + 250) {
    mw.diveCue = true;
    say('급강하 지점이다! J 로 브레이크를 펴고 아카기로 내리꽂아라.', 5);
  }
  // AI 조종 · 사격
  mw.wing.forEach((p, i) => { const st = mw.pilots[i]; if (st && p !== me && p.alive) ww2MidwayPilot(world, p, st, dt); });
  for (const p of world.planes) {
    if (p.gone) continue;
    if (p === me && me.alive && !world.playerOut) ww2FireGuns(world, p, playerFire, dt);
    if (p.alive && p.spec.turrets) ww2FireTurrets(world, p, dt);
    ww2MwFly(world, p, dt);
    if (!p.mwWreck && !p.alive && p.pos[1] <= 1) { p.goneT = (p.goneT || 0) + dt; if (p.goneT > 8 && p !== me) p.gone = true; }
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
  } else mw.blasts.push({ pos: r.point.slice(), y: 0, t0: world.t, scale: b.role === 'player' ? 1.25 : 2, water: true });   // 1 · 3번기 물기둥은 멀리서도 보이게 크게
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
  const guns = mw.ships.filter((s) => s.name !== 'kaga' && s.name !== 'soryu');   // 불타는 두 척은 쏘지 않는다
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
  const mw = world.midway, me = world.me, pb = mw.playerBomb || { released: false, hit: false, offsetM: null, missM: null, assistM: 0 };   // 1부 중에는 폭탄이 없다
  const alive = !!me.alive && !world.playerOut;
  const bailed = world.playerOut === 'bailed';
  const grade = pb.hit ? (alive ? '대승' : '승리') : '패배';
  return {
    missionId: 'midway', mission: 'midway', part: mw.part, grade, akagi: pb.hit ? 'sunk' : 'survived',
    playerBomb: { released: !!pb.released, hit: !!pb.hit, offsetM: pb.offsetM, missM: pb.missM, assistM: pb.assistM },
    alive, bailed, pilot: me.pilotOutcome || (alive ? '무사' : '전사'), deadBy: alive ? null : me.deadBy, immuneOffBy: mw.immuneOffBy, flakHits: mw.flakHits,
    wingBombs: (mw.wingBombs || []).map((b) => ({ role: b.role, hit: b.hit, missM: b.missM })),
    part1: mw.part === 1 ? ww2MwPart1Summary(world) : mw.part1 || null,   // 1부 기록 (2부부터 다시 하면 null)
    sunk: pb.hit ? 1 : 0, ships: 1, stopped: 0, total: 0, bombersDown: 0, fightersDown: 0,
    rafLost: world.planes.filter((p) => !p.alive).length, kills: 0, nextWingmen: 0,
    injury: world.injury, light: 0, serious: 0, dead: 0, casualties: 0, myPilots: [], matePilots: [],
  };
}

// ======================= 1부: VT-3 의 TBD 뇌격 (히류) =======================
// 1942-06-04 10:00 무렵 VT-3(Massey 소령)의 TBD 12기가 히류를 향해 저공으로 들어가 거의 전멸했다. 어뢰는 한 발도 맞지 않았다(Mk 13 불량 · 항모 회피).
// 플레이어는 그 6번기다. 저공으로 투하 지점까지 코스를 지키는 동안 고공의 Zero 가 내려와 덤빈다. 게이지 highZero 는 '아직 고공에 남은 Zero' 다.
// 플레이어가 격추돼도 다른 기체로 옮겨 타지 않는다. VT-3 전멸이 2부의 조건이고, 증원 · 숙련 상승 · 최후 안전장치로 어떤 조종에서도 끝난다.
//
// ── 상태 world.midway (part 1) ──
//   hiryu : 표적 항모(2절 함선 형식 + h0 · turn).  ships: [히류, 호위함 2].  t0: 1부를 시작한 world.t
//   vt3   : VT-3 12기(플레이어 포함, 편대 순서).  pilots1: 같은 순서의 AI 조종 상태(플레이어 자리 null)
//   zeros : 지금까지 나온 Zero 전부(격추 · 이탈 포함).  highZero: 남은 고공 Zero(실수, 24 → 0, 줄기만 한다. 화면은 올림 ww2MidwayHighZero)
//   zeroQueue: 고공에서 내려왔지만 동시 상한 때문에 아직 띄우지 않은 수.  zeroSpawned · zeroDown · zeroLeft · zeroCrash(피해 없이 바다에 박은 수) · reinforced(게이지와 무관한 증원)
//   torpedoes: 어뢰 [{ pos, vel, age, running, entryAge?, ok, broken, dud, owner, player }] (midway_scene.js ww2DrawTorpedoes 형식)
//   playerDrop: null | { ok, reason, inZone, distM, altM, iasKmh, bankDeg, t }.  aiDrops · duds · dropBonus
//   playerDeadT · playerSurvT(1부 시작부터 버틴 초).  forced: 최후 안전장치가 떨어뜨린 수
//   lastPlane: 마지막으로 격추된 VT-3 기(전원 격추 때 정한다. cinema.js 가 따라간다).  lastShotT · lastImpactT(수면에 닿은 world.t) · lastImpactPos
//   card  : 'card' 단계의 자막 { lines } (cinema.js 자리표시. 지금은 cardT 초 뒤 ww2MidwayStartDive)
// 격추된 TBD 는 ww2MwFall 로 불붙은 채 비스듬히 떨어진다(저공이라도 몇 초 보인다). p.mwDeadT · p.mwImpactT 가 그 시각이다
// 게임용 설계값. 투하 한계(고도 · 속도 · 기울기)는 data.js tbd1.ordnance.drop
const WW2_MIDWAY1 = {
  n: 12, playerIdx: 5, dist: 6500, alt: 28, speed: 52,      // 시작: 히류에서 수평 6.5km, 고도 28m, 약 187km/h
  from: [-0.62, 0.785],                                     // 히류에서 본 시작 방향(수평 단위벡터)
  cruiseAlt: [22, 30], cruiseKmh: 185, dropKmh: 178, dropAlt: 11,
  hiryu: { speed: 16, amp: 0.3, period: 110, phase: 0.4 },  // 약 31kt, 변침 ±17도
  zone: { near: 350, far: 1400 },                           // 투하 지점: 히류에서 수평 거리 (m)
  aiDrop: [850, 1250],
  highZero: 24, initZeros: 5, cap: [6, 10], capEvery: 35,   // 동시 Zero 상한: 6 에서 35초마다 1씩 10까지. 처음 5기는 이미 내려와 있다(게이지와 무관)
  // 게이지가 줄어드는 빠르기 (기/초): 코스를 지키는 AI 기마다 ai, 플레이어는 player x (1 + near x 접근도). 정상 투하를 투하 지점에서 하면 dropBonus 기
  drain: { ai: 0.008, player: 0.08, near: 2.0, dropBonus: 4, lowAlt: 60, coneDeg: 50 },
  zero: { floor: 12, shipClear: 350, shipFloor: 60, vne: 470, alt: [900, 1800], dist: [1800, 3000], speed: 115, playerShare: 0.34, retarget: [4, 7], leaveT: 15 },
  reinforceT: 130, aceT: 150,                               // 증원(게이지와 무관)과 Zero 숙련 한 단계 상승 시각 (s)
  limit: 240, killEvery: 3,                                 // 최후 안전장치: 1부 240초부터 남은 TBD 가 3초마다 한 기씩 격추
  fall: { sink0: 3, rate: 2.5, max: 14, maxPerM: 0.05, drag: 0.06 },
  lastAlt: 25, lastTti: 1.5, afterT: 2, cardT: 1.5,         // 'tbd_last': 마지막 기가 25m 아래에서 1.5초 안에 수면에 닿을 때
  torpedo: { speed: 17.2, life: 150, brokenT: 3, drop: 1.2 },   // Mk 13 약 33.5kt
  flak: { range: 3000, every: 0.18 },                       // 경대공포 예광 (그림만, 피해 없음)
};
const WW2_MW_SKILLS = ['rookie', 'regular', 'ace'];
const ww2MwKm = (d) => (d < 1000 ? Math.round(d / 10) * 10 + 'm' : (d / 1000).toFixed(1) + 'km');
// 화면에 보이는 남은 고공 Zero 수
function ww2MidwayHighZero(mw) { return Math.max(0, Math.ceil(mw.highZero - 1e-9)); }

function ww2MidwayStartTorpedo(world) {
  const C = WW2_MIDWAY1, say = (text, dur) => world.events.push({ text, dur: dur || 5 }), R = () => world.rand();
  Object.assign(world, { planes: [], bullets: [], hitFx: [], chutes: [], chute: null, playerOut: null, over: null, overT: 0, result: null, resolved: false, injury: null, bailT: 0 });
  const mw = Object.assign(world.midway, {
    phase: 'tbd', part: 1, t: 0, t0: world.t, bombs: [], blasts: [], flak: [], torpedoes: [], lightT: 0,
    highZero: C.highZero, zeroQueue: 0, zeros: [], zeroSpawned: 0, zeroDown: 0, zeroLeft: 0, zeroCrash: 0, reinforced: 0, drained: 0, dropBonus: 0,
    playerDrop: null, aiDrops: 0, duds: 0, forced: 0, forceT: 0, playerDeadT: null, playerSurvT: null,
    lastPlane: null, lastShotT: null, lastImpactT: null, lastImpactPos: null, card: null, part1: null,
  });
  mw.clock = mw.clock || 0;
  // 함선: 히류(VT-3 의 진입 방향을 비스듬히 가로질러 달리며 완만히 변침)와 호위함 2척
  const h0 = Math.atan2(C.from[0], C.from[1]) + Math.PI * 0.42;
  const turn = () => ({ amp: C.hiryu.amp, period: C.hiryu.period, phase: C.hiryu.phase, t0: world.t });
  const H = ww2MwShip('hiryu', [0, 0, 0], h0, C.hiryu.speed, turn());
  const esc = (lx, lz) => ww2MwShip('escort', ww2MidwayToWorld(H, lx, lz, 0), h0, C.hiryu.speed, turn());
  mw.ships = [H, esc(-1300, 700), esc(1200, -900)];
  mw.hiryu = H;
  // VT-3: 가로로 넓게 벌린 12기. 플레이어는 가운데쯤의 6번기
  const P0 = [H.pos[0] + C.from[0] * C.dist, C.alt, H.pos[2] + C.from[1] * C.dist];
  const aim = ww2MwShipAhead(H, world.t, C.dist / C.speed).pos, hd = Math.atan2(aim[0] - P0[0], aim[2] - P0[2]);
  const F = [Math.sin(hd), 0, Math.cos(hd)], Rt = [Math.cos(hd), 0, -Math.sin(hd)];
  mw.vt3 = []; mw.pilots1 = [];
  for (let i = 0; i < C.n; i++) {
    const lat = (i - (C.n - 1) / 2) * 45, back = Math.abs(i - (C.n - 1) / 2) * 14, isPlayer = i === C.playerIdx;
    const pos = [P0[0] - F[0] * back + Rt[0] * lat, C.alt - (isPlayer ? 0 : (i % 3) * 1.5), P0[2] - F[2] * back + Rt[2] * lat];
    const p = ww2AddPlane(world, 'tbd1', pos, hd, C.speed, { isPlayer, ordnance: true, assist: isPlayer ? world.assist : { rudder: true, radiator: true } });
    p.throttle = 0.55; p.rand = world.rand; p.ground = null; p.skill = 'regular'; p.mwVt3 = true;
    p.callsign = isPlayer ? 'VT-3 6번기 (나)' : `VT-3 ${i + 1}번기`;
    mw.vt3.push(p);
    mw.pilots1.push(isPlayer ? null : { lat, alt: C.cruiseAlt[0] + R() * (C.cruiseAlt[1] - C.cruiseAlt[0]), dropD: C.aiDrop[0] + R() * (C.aiDrop[1] - C.aiDrop[0]), weave: R() * 6.283, mode: 'run', aheadT: 0, ahead: null });
    if (isPlayer) world.me = p;
  }
  // 이미 내려와 있던 Zero (앞선 VT-8 · VT-6 공격으로 낮아진 직위기)
  for (let k = 0; k < C.initZeros; k++) ww2MwSpawnZero(world, mw.vt3[Math.floor(R() * C.n) % C.n], 'init');
  say('1942년 6월 4일 10:10. 제3뇌격비행대대 TBD 12기, 히류를 향해 저공 진입.', 6);
  say('30m 아래로 코스를 지켜라. 오래 버틸수록 고공의 Zero 가 내려와 하늘이 빈다.', 6);
  say('L: 어뢰 투하 — 15m 이하 · 204km/h 이하 · 기울기 10° 이내, 히류 1.4km 안에서.', 7);
  return world;
}

// ---------- 1부 진행 ----------
function ww2MidwayStepTorpedo(world, dt, playerFire) {
  const mw = world.midway, me = world.me, C = WW2_MIDWAY1, say = (text, dur) => world.events.push({ text, dur: dur || 4 });
  for (const s of mw.ships) {
    if (s.turn) ww2MwShipSub(s, world.t - dt, dt);
    else { s.pos[0] += Math.sin(s.heading) * s.speed * dt; s.pos[2] += Math.cos(s.heading) * s.speed * dt; }
  }
  if (mw.phase === 'card') { if (mw.t >= (mw.show ? mw.show.cardLen : C.cardT)) ww2MwEndPart1(world); return; }
  // AI TBD · Zero 조종
  mw.vt3.forEach((p, i) => { const st = mw.pilots1[i]; if (st && p.alive) ww2MwTbdPilot(world, p, st, dt); });
  ww2MwZeros(world, dt);
  for (const p of world.planes) {
    if (p.gone) continue;
    if (p.mwVt3 && !p.alive && p.mwDeadT != null) {   // 격추된 TBD: 불붙어 떨어지고, 수면에 닿으면 8초 뒤 사라진다 (플레이어 기체는 남긴다)
      if (p.mwImpactT == null) { const prev = p.pos.slice(); ww2MwFall(world, p, dt); ww2MwShipHit(world, p, prev); }
      else if (p.mwWreck) { ww2MwWreckStep(world, p, dt); if (p !== me && world.t - p.mwImpactT > 8) p.gone = true; }
      else if (p !== me && world.t - p.mwImpactT > 8) p.gone = true;
      continue;
    }
    if (p === me && me.alive && !world.playerOut) ww2FireGuns(world, p, playerFire, dt);
    if (p.alive && p.spec.turrets) ww2FireTurrets(world, p, dt);
    ww2MwFly(world, p, dt);
    if (!p.mwWreck && !p.alive && p.pos[1] <= 1) { p.goneT = (p.goneT || 0) + dt; if (p.goneT > 8) p.gone = true; }   // Zero 잔해
  }
  ww2StepBullets(world, dt);
  for (const c of world.chutes) c.pos[1] = Math.max(0, c.pos[1] - 6 * dt);
  // 격추 확인: 그 순간부터 떨어지는 움직임으로 넘긴다. 살아서 수면에 박은 기체는 바로 수면 충돌
  for (const p of mw.vt3) {
    if (p.alive || p.mwDeadT != null) continue;
    p.mwDeadT = world.t;
    if (p.pos[1] <= 1.5) { p.pos[1] = 0; ww2MwImpact(world, p); } else p.fire = Math.max(p.fire, 0.5);
    if (p !== me) say(`${p.callsign} 격추! 남은 VT-3 ${mw.vt3.filter((q) => q.alive).length}기.`, 2.5);
  }
  ww2MwStepTorpedoes(world, dt);
  ww2MwStepFlak1(world, dt);
  mw.blasts = mw.blasts.filter((b) => world.t - b.t0 < 7);
  // 게이지: 살아서 코스를 지키는 VT-3 가 고공의 Zero 를 끌어내린다
  ww2MwDrain(mw, ww2MwPressure(world) * dt);
  const t1 = world.t - mw.t0, targets = mw.vt3.filter((p) => p.alive);
  // 내려온 Zero 를 동시 상한 안에서 띄운다 (격추 · 이탈분은 이렇게 채워진다). 130초부터는 게이지와 무관한 증원도 온다
  const cap = Math.min(C.cap[1], C.cap[0] + Math.floor(t1 / C.capEvery));
  const active = mw.zeros.filter((z) => z.alive && !z.gone && !z.mwLeave).length;
  if (targets.length && active < cap) {
    const tg = targets[Math.floor(world.rand() * targets.length) % targets.length];
    if (mw.zeroQueue > 0) {
      mw.zeroQueue--;
      ww2MwSpawnZero(world, tg, 'high');
      if (mw.zeroSpawned % 4 === 0) say(`고공의 Zero 가 또 내려온다 — 남은 고공 Zero ${ww2MidwayHighZero(mw)}기.`, 3);
    } else if (t1 >= C.reinforceT) {
      mw.reinforced++;
      ww2MwSpawnZero(world, tg, 'reinforce');
      if (mw.reinforced === 1) say('다른 함대 상공의 Zero 까지 몰려든다.', 4);
    }
  }
  // 최후 안전장치: 제한 시간이 지나면 남은 TBD 가 차례로 격추된다 (AI 기 먼저, 플레이어는 마지막). 어디로 도망쳐도 끝난다
  if (t1 >= C.limit && targets.length) {
    mw.forceT -= dt;
    if (mw.forceT <= 0) {
      mw.forceT = C.killEvery;
      const ai = targets.filter((p) => p !== me), p = ai.length ? ai[Math.floor(world.rand() * ai.length) % ai.length] : targets[0];
      world.hitFx.push({ pos: p.pos.slice(), t: 0, shell: true });
      p.hp.pilot = 0;
      ww2Kill(p, 'Zero 에 격추');
      mw.forced++;
    }
  }
  // 단계: 한 틱에 하나씩만 넘어간다 (각 단계가 적어도 한 틱은 있다)
  if (!targets.length && !mw.lastPlane) {
    let last = null;
    for (const p of mw.vt3) if (!last || p.mwDeadT > last.mwDeadT || (p.mwDeadT === last.mwDeadT && p.pos[1] > last.pos[1])) last = p;
    mw.lastPlane = last; mw.lastShotT = last.mwDeadT;
  }
  if (mw.phase === 'tbd') {
    if (!me.alive) {
      mw.phase = 'tbd_dead'; mw.t = 0; mw.playerDeadT = world.t; mw.playerSurvT = t1;
      if (!world.playerOut) world.playerOut = 'lost';   // 옮겨 탈 기체가 없다 (영국 본토 항공전의 인수 규칙을 쓰지 않는다)
      say(`6번기 격추. 남은 VT-3 ${targets.length}기가 히류로 간다.`, 5);
    }
  } else if (mw.phase === 'tbd_dead') {
    const L = mw.lastPlane;
    if (L && (L.mwImpactT != null || (L.pos[1] < C.lastAlt && L.pos[1] / Math.max(0.5, -L.vel[1]) < C.lastTti))) { mw.phase = 'tbd_last'; mw.t = 0; }
  } else if (mw.phase === 'tbd_last') {
    const L = mw.lastPlane;
    if (L.mwImpactT != null) { mw.phase = 'tbd_after'; mw.t = 0; mw.lastImpactT = L.mwImpactT; mw.lastImpactPos = L.pos.slice(); }
  } else if (mw.phase === 'tbd_after') {
    if (mw.t >= C.afterT) { mw.phase = 'card'; mw.t = 0; mw.card = { lines: ['[10:20] 제3뇌격비행대대 전멸', '그 시각...', '[10:22] 제6폭격비행대대 공역 진입'] }; }
  }
}

// 1부 요약 (결과 · 검사용). 1부 중에도 부를 수 있다
function ww2MwPart1Summary(world) {
  const mw = world.midway, C = WW2_MIDWAY1;
  return {
    highZeroStart: C.highZero, highZero: ww2MidwayHighZero(mw), highZeroExact: mw.highZero, drained: mw.drained, dropBonus: mw.dropBonus,
    vt3: C.n, vt3Lost: mw.vt3.filter((p) => !p.alive).length, playerSurvT: mw.playerSurvT,
    playerDrop: mw.playerDrop ? Object.assign({}, mw.playerDrop) : null, aiDrops: mw.aiDrops, duds: mw.duds, torpedoHits: 0,
    zeroSpawned: mw.zeroSpawned, zeroDown: mw.zeroDown, zeroLeft: mw.zeroLeft, zeroCrash: mw.zeroCrash, reinforced: mw.reinforced, forced: mw.forced,
    lastShotT: mw.lastShotT, lastImpactT: mw.lastImpactT, durationT: (mw.lastImpactT != null ? mw.lastImpactT : world.t) - mw.t0,
  };
}
function ww2MwEndPart1(world) {
  const mw = world.midway;
  mw.part1 = ww2MwPart1Summary(world);
  for (const p of world.planes) p.gone = true;   // 화면이 잡고 있던 1부 표적(살아 있는 Zero)을 놓게 한다 (main.js pickTarget 은 gone 을 본다)
  ww2MidwayStartDive(world);
}

// ---------- 게이지 ----------
// amount 기만큼 고공 Zero 가 줄고, 정수 칸을 넘을 때마다 한 기가 내려온다 (zeroQueue)
function ww2MwDrain(mw, amount) {
  if (!(amount > 0) || mw.highZero <= 0) return;
  const before = ww2MidwayHighZero(mw);
  const next = Math.max(0, mw.highZero - amount);
  mw.drained += mw.highZero - next;
  mw.highZero = next;
  mw.zeroQueue += before - ww2MidwayHighZero(mw);
}
// 지금 게이지를 줄이는 빠르기 (기/초): 살아서 낮게(60m 아래) 히류 쪽(±50도)으로 가는, 아직 투하하지 않은 VT-3 기마다
function ww2MwPressure(world) {
  const mw = world.midway, C = WW2_MIDWAY1, D = C.drain, H = mw.hiryu, me = world.me;
  let rate = 0;
  for (const p of mw.vt3) {
    if (!p.alive || p.mwDropped || p.pos[1] > D.lowAlt) continue;
    const to = [H.pos[0] - p.pos[0], 0, H.pos[2] - p.pos[2]], d = Math.hypot(to[0], to[2]), hv = [p.vel[0], 0, p.vel[2]];
    if (V.len(hv) < 20 || V.angle(hv, to) > D.coneDeg * D2R) continue;
    rate += p === me ? D.player * (1 + D.near * clamp(1 - d / C.dist, 0, 1)) : D.ai;
  }
  return rate;
}

// ---------- Zero ----------
function ww2MwZeroSkill(world) {
  const i = WW2_MW_SKILLS.indexOf(world.skill), base = i < 0 ? 1 : i;
  return WW2_MW_SKILLS[Math.min(2, base + (world.t - world.midway.t0 >= WW2_MIDWAY1.aceT ? 1 : 0))];
}
// target 의 히류 쪽 반원, 1.8~3km 떨어진 900~1,800m 고공에서 target 을 향해 내려온다
function ww2MwSpawnZero(world, target, kind) {
  const C = WW2_MIDWAY1, Z = C.zero, mw = world.midway, R = () => world.rand();
  if (!target) return null;
  const H = mw.hiryu, toH = V.norm([H.pos[0] - target.pos[0], 0, H.pos[2] - target.pos[2]]);
  const a = (R() - 0.5) * Math.PI * 1.2, c = Math.cos(a), s = Math.sin(a);
  const dir = [toH[0] * c - toH[2] * s, 0, toH[0] * s + toH[2] * c];
  const d = Z.dist[0] + R() * (Z.dist[1] - Z.dist[0]), alt = Z.alt[0] + R() * (Z.alt[1] - Z.alt[0]);
  const pos = [target.pos[0] + dir[0] * d, alt, target.pos[2] + dir[2] * d];
  const z = ww2AddPlane(world, 'a6m2', pos, Math.atan2(target.pos[0] - pos[0], target.pos[2] - pos[2]), Z.speed, { assist: { rudder: true, radiator: true } });
  z.rand = world.rand; z.ground = null; z.throttle = 1; z.mwZero = true; z.mwKind = kind;
  z.aiFloor = Z.floor; z.aiVne = Z.vne;   // ai.js: 바다 위 저공 교전 · 급강하 한도 (이 두 필드가 있는 기체만 그렇게 난다)
  z.skill = ww2MwZeroSkill(world);
  z.mwTarget = null; z.mwT = 0;
  z.callsign = 'Zero';
  mw.zeros.push(z); mw.zeroSpawned++;
  return z;
}
// 표적: 플레이어에게는 살아 있는 Zero 의 약 1/3 이 붙는다. 나머지는 가까우면서 덜 쫓기는 AI TBD
function ww2MwPickFor(world, z, active, targets) {
  const me = world.me, Z = WW2_MIDWAY1.zero;
  if (!targets.length) return null;
  const meOk = me.alive && targets.includes(me);
  const onMe = active.filter((o) => o !== z && o.mwTarget === me).length;
  if (meOk && onMe < Math.ceil(active.length * Z.playerShare)) return me;
  let best = null, bc = Infinity;
  for (const p of targets) {
    if (p === me) continue;
    const cost = V.dist(p.pos, z.pos) + 800 * active.filter((o) => o !== z && o.mwTarget === p).length;
    if (cost < bc) { bc = cost; best = p; }
  }
  return best || (meOk ? me : null);
}
function ww2MwZeros(world, dt) {
  const mw = world.midway, Z = WW2_MIDWAY1.zero, H = mw.hiryu;
  const active = mw.zeros.filter((z) => z.alive && !z.gone && !z.mwLeave);
  const targets = mw.vt3.filter((p) => p.alive && !p.gone);
  for (const z of mw.zeros) {
    if (z.gone) continue;
    if (!z.alive) {
      if (!z.mwDown) { z.mwDown = true; mw.zeroDown++; if (/추락/.test(z.deadBy || '') && !z.damaged) mw.zeroCrash++; }
      continue;
    }
    if (ww2EngineFactor(z) <= 0 || z.fuel <= 0) { ww2Kill(z, '엔진 정지'); continue; }
    // 탄을 다 썼거나 크게 상하면 고공으로 빠진다 (빈자리는 고공의 Zero 가 채운다)
    if (!z.mwLeave && (z.ammo.every((a) => a <= 0) || ww2EngineFactor(z) < 0.6 || z.fire > 0 || ww2Health(z, 'wingL') < 0.35 || ww2Health(z, 'wingR') < 0.35 || ww2Health(z, 'tail') < 0.35)) { z.mwLeave = world.t; mw.zeroLeft++; }
    if (z.mwLeave) {
      const f = V.norm([z.vel[0], 0, z.vel[2]]);
      ww2Cruise(z, [z.pos[0] + f[0] * 4000, 2500, z.pos[2] + f[2] * 4000]);
      if (world.t - z.mwLeave > Z.leaveT) z.gone = true;
      continue;
    }
    z.skill = ww2MwZeroSkill(world);
    z.mwT -= dt;
    if (z.mwT <= 0 || !z.mwTarget || !z.mwTarget.alive) {
      z.mwT = Z.retarget[0] + world.rand() * (Z.retarget[1] - Z.retarget[0]);
      z.mwTarget = ww2MwPickFor(world, z, active, targets);
    }
    if (!z.mwTarget) { ww2Cruise(z, [H.pos[0], 900, H.pos[2]]); continue; }
    // 함선 가까이에서는 회복 기준 고도를 올린다: 수면 12m 로 쫓다가 비행갑판(16~17m) · 함교에 박지 않게
    z.aiFloor = mw.ships.some((sh) => Math.hypot(sh.pos[0] - z.pos[0], sh.pos[2] - z.pos[2]) < sh.halfL + Z.shipClear) ? Z.shipFloor : Z.floor;
    ww2FireGuns(world, z, ww2AiStep(world, z, z.mwTarget, dt), dt);
  }
}

// ---------- TBD 조종 ----------
// 바다 위 낮은 수평 비행: dir(수평 단위벡터) 쪽으로 기울여 돌고, alt(m) · kmh(IAS) 를 지킨다. 너무 낮으면 날개를 펴고 살짝 당긴다. 난수를 쓰지 않는다
function ww2MwLowFly(p, dir, alt, kmh) {
  const c = p.ctrl, heading = Math.atan2(p.B.f[0], p.B.f[2]);
  let err = Math.atan2(dir[0], dir[2]) - heading;
  while (err > Math.PI) err -= 2 * Math.PI;
  while (err < -Math.PI) err += 2 * Math.PI;
  const bank = Math.atan2(-p.B.r[1], p.B.u[1]), low = p.pos[1] < Math.min(alt * 0.6, 14);
  const want = low ? 0 : clamp(err * 1.5, -0.55, 0.55);
  c.roll = clamp((want - bank) * 2.2 - p.w.p * 0.4, -1, 1);
  const climb = clamp((alt - p.pos[1]) * 0.35, -2.5, 4);
  c.pitch = clamp((climb - p.vel[1]) * 0.05 - p.w.q * 0.2 + (1 / Math.max(0.5, Math.cos(bank)) - 1) * 0.6 + (low ? 0.15 : 0), -0.35, 0.7);
  c.yaw = 0;
  p.throttle = clamp(0.55 + (kmh / 3.6 - p.ias) * 0.06, 0.1, 1);
  p.wep = false;
}
// AI TBD: 벌린 편대로 히류의 앞날 위치를 겨눠 낮게 달리고, 가까우면 11m 로 내려 투하한 뒤 옆으로 꺾어 빠진다
function ww2MwTbdPilot(world, p, st, dt) {
  const C = WW2_MIDWAY1, H = world.midway.hiryu;
  st.t = (st.t || 0) + dt;
  const d = Math.hypot(H.pos[0] - p.pos[0], H.pos[2] - p.pos[2]);
  if (st.mode === 'run') {
    st.aheadT -= dt;
    if (st.aheadT <= 0 || !st.ahead) {   // 배의 앞날 예측은 0.5초마다 (계산이 무겁다)
      st.aheadT = 0.5;
      st.ahead = ww2MwShipAhead(H, world.t, clamp(d / Math.max(30, Math.hypot(p.vel[0], p.vel[2])), 0, 240)).pos;
    }
    const to = [st.ahead[0] - p.pos[0], 0, st.ahead[2] - p.pos[2]], tl = Math.max(1, Math.hypot(to[0], to[2]));
    const f = [to[0] / tl, 0, to[2] / tl], r = [f[2], 0, -f[0]];
    const k = (st.lat || 0) * clamp((d - 600) / C.dist, 0, 1) / tl + (st.weave == null ? 0 : Math.sin(st.t * 0.35 + st.weave) * 0.06);
    const near = d < st.dropD + 700;
    ww2MwLowFly(p, V.norm([f[0] + r[0] * k, 0, f[2] + r[2] * k]), near ? C.dropAlt : st.alt, near ? C.dropKmh : C.cruiseKmh);
    if (p.ordnance && d <= st.dropD) {
      const chk = ww2MidwayDropCheck(world, p);
      if (chk.ok || d < C.zone.near + 150) { ww2MidwayDropTorpedo(world, p); st.mode = 'egress'; }
    }
    return;
  }
  // egress: 히류 옆으로 꺾어 낮게 빠져나간다
  const to = V.norm([H.pos[0] - p.pos[0], 0, H.pos[2] - p.pos[2]]);
  if (st.side == null) st.side = V.dot([p.vel[0], 0, p.vel[2]], [to[2], 0, -to[0]]) >= 0 ? 1 : -1;
  const s = st.side;
  ww2MwLowFly(p, V.norm([-to[0] * 0.3 + to[2] * s, 0, -to[2] * 0.3 - to[0] * s]), st.alt, 320);
}
// 검사 · 모의용 플레이어 자동 조종. style: 'straight'(저공 직진 · 투하 지점에서 투하) | 'none'(무입력) | 'flee'(반대로 도주) | 'climb'(상승) | 'circle'(제자리 선회)
function ww2MidwayTbdAutopilot(world, style) {
  return { style: style || 'straight', lat: 0, alt: 24, dropD: 1300, weave: null, mode: 'run', aheadT: 0, ahead: null };
}
function ww2MidwayTbdFly(world, p, st, dt) {
  if (!p.alive || st.style === 'none') return;
  if (st.style === 'straight') { ww2MwTbdPilot(world, p, st, dt); return; }
  const H = world.midway.hiryu, f = V.norm([p.vel[0], 0, p.vel[2]]);
  if (st.style === 'flee') ww2MwLowFly(p, V.norm([p.pos[0] - H.pos[0], 0, p.pos[2] - H.pos[2]]), 25, 320);
  else if (st.style === 'climb') ww2MwLowFly(p, f, 4000, 165);
  else if (st.style === 'circle') ww2MwLowFly(p, [f[2], 0, -f[0]], 28, 200);
}

// ---------- 어뢰 ----------
// 지금 투하하면 한계 안인가 (HUD · AI · 검사). 한계는 data.js tbd1.ordnance.drop, 투하 지점은 WW2_MIDWAY1.zone
function ww2MidwayDropCheck(world, p) {
  const D = p.spec.ordnance && p.spec.ordnance.drop, mw = world.midway, Z = WW2_MIDWAY1.zone, H = mw && mw.hiryu;
  const alt = p.pos[1], kmh = p.ias * 3.6, bank = Math.abs(Math.atan2(-p.B.r[1], p.B.u[1])) * R2D;
  const dist = H ? Math.hypot(H.pos[0] - p.pos[0], H.pos[2] - p.pos[2]) : Infinity, inZone = dist >= Z.near && dist <= Z.far;
  if (!D) return { ok: false, reason: '어뢰가 없다', alt, kmh, bank, dist, altOk: false, iasOk: false, bankOk: false, inZone };
  const altOk = alt <= D.maxAltM && alt >= D.minAltM, iasOk = kmh <= D.maxIasKmh, bankOk = bank <= D.maxBankDeg;
  const reason = alt > D.maxAltM ? `고도 ${Math.ceil(alt)}m, ${D.maxAltM}m 보다 높다` : alt < D.minAltM ? `고도 ${alt.toFixed(1)}m, 너무 낮다`
    : !iasOk ? `${Math.ceil(kmh)}km/h, ${D.maxIasKmh}km/h 보다 빠르다` : !bankOk ? `기울기 ${Math.ceil(bank)}°, ${D.maxBankDeg}° 보다 기울었다` : null;   // 올림: 한계 바로 위를 '15m, 15m 보다 높다' 로 적지 않는다
  return { ok: !reason, reason, alt, kmh, bank, dist, altOk, iasOk, bankOk, inZone };
}
// 어뢰 투하 (플레이어 L 키 · AI). 한계 밖이면 입수 때 부서진다. 투하 지점에서 정상 투하하면 게이지가 dropBonus 기 준다. 투하했으면 어뢰 객체
function ww2MidwayDropTorpedo(world, p) {
  const mw = world.midway, C = WW2_MIDWAY1;
  if (!mw || mw.part !== 1 || !p || !p.alive || !p.ordnance || !p.mwVt3) return null;
  if (p === world.me && (mw.phase !== 'tbd' || world.playerOut)) return null;
  const chk = ww2MidwayDropCheck(world, p);
  const tp = { pos: V.add(p.pos, V.mul(p.B.u, -C.torpedo.drop)), vel: p.vel.slice(), age: 0, running: false, ok: chk.ok, broken: false, dud: false, owner: p, player: p === world.me, reason: chk.reason, minD: Infinity };
  p.ordnance = false; p.mwDropped = true;
  mw.torpedoes.push(tp);
  if (tp.player) {
    mw.playerDrop = { ok: chk.ok, reason: chk.reason, inZone: chk.ok && chk.inZone, distM: chk.dist, altM: chk.alt, iasKmh: chk.kmh, bankDeg: chk.bank, t: world.t };
    if (!chk.ok) world.events.push({ text: `어뢰 투하 — ${chk.reason}.`, dur: 4 });
    else if (chk.inZone) {
      ww2MwDrain(mw, C.drain.dropBonus); mw.dropBonus = C.drain.dropBonus;
      world.events.push({ text: `어뢰 투하! 히류 ${ww2MwKm(chk.dist)}. 고공의 Zero 가 우르르 내려온다.`, dur: 4 });
    } else world.events.push({ text: `어뢰 투하 — 히류까지 ${ww2MwKm(chk.dist)}, 투하 지점보다 ${chk.dist > C.zone.far ? '멀다' : '가깝다'}.`, dur: 4 });
  } else mw.aiDrops++;
  return tp;
}
// 어뢰: 공중 낙하 → 입수. 한계 밖이면 파손되어 가라앉고, 정상이면 33.5kt 로 달린다. 함선에 닿아도 터지지 않는다(불발). 명중은 없다
function ww2MwStepTorpedoes(world, dt) {
  const mw = world.midway, T = WW2_MIDWAY1.torpedo, say = (text, dur) => world.events.push({ text, dur: dur || 4 });
  const SHIP = { hiryu: '히류', escort: '호위함' };
  for (const tp of mw.torpedoes) {
    tp.age += dt;
    if (!tp.running) {
      tp.vel[0] *= 1 - 0.02 * dt; tp.vel[2] *= 1 - 0.02 * dt; tp.vel[1] -= G0 * dt;
      tp.pos = V.madd(tp.pos, tp.vel, dt);
      if (tp.pos[1] > 0) continue;
      tp.pos[1] = 0; tp.running = true; tp.entryAge = 0;
      const f = V.norm([tp.vel[0], 0, tp.vel[2]]);
      if (!tp.ok) {
        tp.broken = true; tp.vel = V.mul(f, 4);
        if (tp.player) say('어뢰 파손! 입수 충격으로 부서져 가라앉았다.', 4);
      } else {
        tp.vel = V.mul(f, T.speed);
        if (tp.player) say('어뢰 입수, 정상 항주. 히류로 달린다.', 3);
      }
      continue;
    }
    tp.entryAge += dt;
    if (tp.broken) {
      tp.vel = V.mul(tp.vel, Math.exp(-1.5 * dt)); tp.pos = V.madd(tp.pos, tp.vel, dt);
      if (tp.entryAge > T.brokenT) tp.done = true;
      continue;
    }
    tp.pos = V.madd(tp.pos, tp.vel, dt);
    for (const s of mw.ships) {
      const l = ww2MidwayLocal(s, tp.pos);
      if (Math.abs(l[0]) > s.halfW || Math.abs(l[1]) > s.halfL) continue;
      tp.dud = true; tp.broken = true; tp.entryAge = 0; tp.vel = V.mul(tp.vel, 0.1); mw.duds++;
      say(tp.player ? `어뢰가 ${SHIP[s.name] || s.name} 선체에 닿았지만 터지지 않았다 — 불발!` : `${tp.owner.callsign}의 어뢰, ${SHIP[s.name] || s.name}에 닿았지만 불발.`, 4);
      break;
    }
    if (tp.dud) continue;
    const H = mw.hiryu, d = Math.hypot(H.pos[0] - tp.pos[0], H.pos[2] - tp.pos[2]);
    if (d < tp.minD) tp.minD = d;
    else if (tp.player && !tp.missSaid && tp.minD < 900 && d > tp.minD + 250) { tp.missSaid = true; say(`어뢰 빗나감 — 히류가 피했다 (가장 가까이 ${Math.round(tp.minD)}m).`, 4); }
    if (tp.age > T.life) tp.done = true;
  }
  mw.torpedoes = mw.torpedoes.filter((tp) => !tp.done);
}

// ---------- 추락 · 대공포 그림 ----------
// 격추된 TBD: 앞으로 미끄러지며 점점 빨리 가라앉고, 천천히 구르며 불탄다. 높을수록 빨리 떨어진다(상승해 도망친 기체도 오래 걸리지 않게)
function ww2MwFall(world, p, dt) {
  const F = WW2_MIDWAY1.fall, f = p.mwFall || (p.mwFall = { t: 0, y0: p.pos[1], roll: (world.rand() < 0.5 ? -1 : 1) * (0.4 + 0.6 * world.rand()) });   // y0: 격추된 고도
  f.t += dt;
  const k = Math.max(0, 1 - F.drag * dt);
  p.vel[0] *= k; p.vel[2] *= k;
  const want = -Math.min(F.max + F.maxPerM * p.pos[1], F.sink0 + F.rate * f.t);
  if (p.vel[1] > want) p.vel[1] = Math.max(want, p.vel[1] - 6 * dt);
  else p.vel[1] += (want - p.vel[1]) * Math.min(1, 0.5 * dt);
  p.pos = V.madd(p.pos, p.vel, dt);
  rotateBasis(p.B, [0.12, 0.05, -f.roll], dt);
  p.fire = Math.max(p.fire, 0.5);
  if (p.pos[1] <= 0.5) { p.pos[1] = 0; ww2MwImpact(world, p); }
}
function ww2MwImpact(world, p) {
  p.mwImpactT = world.t; p.vel = [0, 0, 0];
  world.midway.blasts.push({ pos: [p.pos[0], 0, p.pos[2]], y: 0, t0: world.t, scale: 0.4, water: true });
}
// 히류 · 호위함의 경대공포 예광 (그림만. 1부의 피해는 Zero 가 낸다)
function ww2MwStepFlak1(world, dt) {
  const mw = world.midway, F = WW2_MIDWAY1.flak;
  for (const f of mw.flak) f.t += dt;
  mw.flak = mw.flak.filter((f) => f.t < 2.4);
  mw.lightT -= dt;
  for (let guard = 0; mw.lightT <= 0 && guard < 4; guard++) {
    mw.lightT += F.every * (0.5 + world.rand());
    const alive = mw.vt3.filter((p) => p.alive);
    if (!alive.length) break;
    const p = alive[Math.floor(world.rand() * alive.length) % alive.length];
    let gun = null, gd = F.range;
    for (const s of mw.ships) { const d = V.dist(p.pos, s.pos); if (d < gd) { gd = d; gun = s; } }
    if (!gun) continue;
    const from = ww2MidwayToWorld(gun, (world.rand() - 0.5) * gun.halfW * 2, (world.rand() - 0.5) * gun.halfL * 1.6, gun.deckY + 2);
    const s = 10 + 0.012 * gd;
    mw.flak.push({ pos: V.add(V.madd(p.pos, p.vel, 0.2), [ww2MwGauss(world) * s, Math.abs(ww2MwGauss(world)) * s * 0.6, ww2MwGauss(world) * s]), t: 0, kind: 'light', from });
  }
}
