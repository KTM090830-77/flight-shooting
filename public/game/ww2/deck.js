// [ww2/deck.js] 움직이는 항모의 이착함 규칙. DOM 없음. midway.js 의 ww2MidwayLocal · ww2MidwayToWorld(로컬 x 우현+, z 선수+, 원점 갑판 중심)를 함께 쓴다.
// 기체에 p.surface(항모)가 있으면 fm.js 가 공중에서는 바람 속 공기 좌표로 적분한 뒤 ww2DeckContact 를, 갑판 위에서는 ww2DeckGroundStep 을 부른다.
// 갑판 위 상태는 p.deck 의 갑판 상대 좌표(x, z) · 상대 속력(u) · 상대 방위(yaw)로 적분하고 세계 좌표는 거기서 만든다. 배가 움직이고 돌아도 미끄러지지 않는다.
//
//   ww2DeckShip(name, o)             항모 객체 { pos, heading, speed, turnRate, wind, deckY, halfW, halfL, ... } (ww2DrawCarrier 가 그대로 그린다)
//   ww2DeckStart(world, ship, o)     world.deck 을 만들고 플레이어 기체를 놓는다. o = { start: 'approach' | 'launch', assist }
//   ww2DeckStep(world, dt)           배 · 기체 · 규칙 한 틱 (world.t 는 부르는 쪽이 올린다)
//   ww2DeckPlace(world, to)          'approach' | 'launch' 위치에 새 기체를 놓는다
//   ww2DeckToggleAuto(world)         자동 착함 · 이함 켜기/끄기 (두 번 실패한 뒤에만)
//   ww2DeckVref(p)                   목표 접근 속도 (IAS, m/s) = 지금 형상의 실속 속도 x vrefK
//   ww2DeckAutopilot(world, st, dt) · ww2DeckPilot(world, o)   자동 조종(검사 · 자동 착함)과 사람 흉내(검사용)

// 설계값 (게임용). 각도는 rad, 거리는 m, 속도는 m/s
const WW2_DECK = {
  // midway_scene.js 의 WW2_DECK_WIRES · WW2_US_DECK 과 같은 값 (midway_scene 이 뒤에 로드되므로 따로 적고 ww2_check 가 일치를 고정한다)
  wires: [-111, -105, -99, -93, -87, -81], halfW: 13, halfL: 124, deckY: 17.5, island: [8.5, 14.3, 2, 30, 13],
  shipSpeed: 10, windSpeed: 5,                 // 함속 10 + 맞바람 5 = 갑판 바람 15 m/s
  islandMarginX: 3.5, islandMarginZ: 4,        // 함교 상자를 기체 크기만큼 넓힌다 (날개 반폭 6.3m 보다 관대)
  sinkMax: 6.5, bankMax: 15 * D2R, pitchMin: -7 * D2R, pitchMax: 20 * D2R,
  rampSlack: 0.6,                              // 바퀴가 갑판보다 이만큼 낮아도 올려 준다. 더 낮으면 램프 스트라이크
  hookBack: 5.9, hookMargin: 1, arrestDist: 22, arrestGMin: 1.5, arrestGMax: 2.5,
  glide: 4 * D2R, aimZ: -97, vrefK: 1.3,       // 활공 경로 · 접지 목표 지점(기체 중심) · 접근 속도 배율
  startDist: [1600, 1900], startSide: 30, startHeight: 6, spotZ: -105,
  stoppedT: 4, fadeT: 1.2, failShowT: 1.5, reposAhead: 700, reposFar: 4500, clearAhead: 40, autoAfter: 2,
  lsoPeriod: 0.8,
};
const WW2_DECK_FAILS = {
  hard: '착함 충격: 하강률 과다', bank: '날개가 갑판에 닿았다: 뱅크 과다', pitch: '접지 자세 불량: 피치 과다', ramp: '함미 충돌 (램프 스트라이크)',
  hull: '함체 충돌', island: '함교 충돌', overboard: '갑판 밖으로 추락', water: '해상 추락', gearUp: '착륙장치를 올린 채 접지',
};

// ---------- 항모 ----------
function ww2DeckShip(name, o) {
  const s = o || {}, D = WW2_DECK, heading = s.heading || 0, wind = s.windSpeed == null ? D.windSpeed : s.windSpeed;
  return {
    kind: 'carrier', name: name || 'enterprise', pos: (s.pos || [0, 0, 0]).slice(), heading, speed: s.speed == null ? D.shipSpeed : s.speed, turnRate: s.turnRate || 0,
    wind: [-Math.sin(heading) * wind, 0, -Math.cos(heading) * wind],   // 공기의 이동 속도: 배가 바람을 안는다
    deckY: D.deckY, halfW: D.halfW, halfL: D.halfL, hits: [], fire: 0, sinkT: 0,
  };
}
function ww2DeckShipStep(s, dt) {
  const hd = s.heading + s.turnRate * dt / 2;
  s.pos[0] += Math.sin(hd) * s.speed * dt; s.pos[2] += Math.cos(hd) * s.speed * dt;
  s.heading += s.turnRate * dt;
}
// 세계 좌표 pos 에 있는 갑판 위 한 점의 속도 (병진 + 선회)
function ww2DeckPointVel(s, pos) {
  const rx = pos[0] - s.pos[0], rz = pos[2] - s.pos[2];
  return [Math.sin(s.heading) * s.speed + s.turnRate * rz, 0, Math.cos(s.heading) * s.speed - s.turnRate * rx];
}
const ww2DeckWrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ww2DeckBank = (p) => Math.atan2(-p.B.r[1], p.B.u[1]);

// ---------- 갑판 위 자세 · 활주 ----------
function ww2DeckPose(p, pitch) {
  const s = p.surface, d = p.deck, h = s.heading + d.yaw, fwd = [Math.sin(h), 0, Math.cos(h)], r = V.cross([0, 1, 0], fwd);
  const f = [fwd[0] * Math.cos(pitch), Math.sin(pitch), fwd[2] * Math.cos(pitch)];
  p.B.r = r; p.B.f = f; p.B.u = V.cross(f, r);
  p.pos = ww2MidwayToWorld(s, d.x, d.z, s.deckY + p.spec.gearH);
  p.vel = V.add(ww2DeckPointVel(s, p.pos), V.mul(fwd, d.u));
  return fwd;
}

function ww2DeckGroundStep(p, dt) {
  const spec = p.spec, s = p.surface, d = p.deck, D = WW2_DECK;
  const h = s.heading + d.yaw, dir = [Math.sin(h), 0, Math.cos(h)];
  // 대기속도 = 갑판 위 속력 + (함속 - 바람)의 기수 방향 성분
  const airV = V.sub(V.add(ww2DeckPointVel(s, p.pos), V.mul(dir, d.u)), s.wind);
  const ias = Math.max(0, V.dot(airV, dir));
  p.G = 1; p.alpha = 0; p.beta = 0; p.stalled = false; p.buffet = 0; p.stallT = 0; p.spin = 0;
  p.blackout = Math.max(0, p.blackout - 0.35 * dt);
  p.w.p = 0; p.w.q = 0; p.w.r = 0;
  const power = ww2StepEngine(p, ww2Rho(p.pos[1]), ias, dt);
  const thrust = power > 0 ? Math.min(spec.engine.staticThrust * p.throttle, spec.engine.propEff * 0.8 * power / Math.max(20, ias)) : 0;
  const drag = 0.5 * 1.225 * ias * ias * spec.S * (spec.cd0 + 0.05 + (p.flaps ? WW2_FM.flapCd : 0));
  const mass = ww2Mass(p), friction = mass * G0 * (0.04 + (p.brake ? 0.35 : 0));
  if (d.arrest) {   // 와이어: 일정 감속. 조향은 듣지 않고 기체가 갑판 방향으로 바로 선다
    d.u = Math.max(0, d.u - d.arrest * dt);
    d.yaw *= Math.max(0, 1 - 3 * dt);
    p.G = d.arrest / G0;
    if (d.u <= 0) d.arrest = 0;
  } else {
    d.u = Math.max(0, d.u + (thrust - drag - friction) / mass * dt);
    d.yaw += p.ctrl.yaw * 0.6 * Math.min(1, d.u / 8) * dt;
  }
  d.x += Math.sin(d.yaw) * d.u * dt;
  d.z += Math.cos(d.yaw) * d.u * dt;
  const vs = ww2StallSpeed(p);
  const pitch = ias > vs * 0.7 && d.u > 3 ? clamp(p.ctrl.pitch, 0, 1) * 9 * D2R : 0;
  const fwd = ww2DeckPose(p, pitch);
  p.ias = ias;
  d.w = 0;
  // 착함 고리: 접지한 뒤의 활주에서만 건다 (함미 대기 위치에서 이함할 때는 걸리지 않는다)
  if (d.armed && !d.caught) {
    const hz = d.z - Math.cos(d.yaw) * D.hookBack, hx = d.x - Math.sin(d.yaw) * D.hookBack;
    if (p.hook && Math.cos(d.yaw) > 0.5 && Math.abs(hx) <= s.halfW - D.hookMargin) {
      for (let i = 0; i < D.wires.length; i++) {
        if (d.hz < D.wires[i] && hz >= D.wires[i]) {
          d.caught = true; d.wire = i + 1;
          d.arrest = clamp(d.u * d.u / (2 * D.arrestDist), D.arrestGMin * G0, D.arrestGMax * G0);
          d.arrestG = d.arrest / G0;
          break;
        }
      }
    }
    d.hz = hz;
    if (!d.caught && hz > D.wires[D.wires.length - 1]) d.bolter = true;   // 마지막 와이어를 지나쳤다
  }
  // 함교
  const I = D.island;
  if (d.x > I[0] - D.islandMarginX && d.x < I[1] + D.islandMarginX && d.z > I[2] - D.islandMarginZ && d.z < I[3] + D.islandMarginZ) { d.fail = 'island'; ww2Kill(p, WW2_DECK_FAILS.island); return; }
  // 갑판 끝: 그대로 공중으로 (바람 속에서 날거나 떨어진다)
  if (Math.abs(d.x) > s.halfW || Math.abs(d.z) > s.halfL) {
    p.onGround = false; d.armed = false; d.arrest = 0;
    d.leftBy = Math.abs(d.x) > s.halfW ? 'side' : d.z > 0 ? 'bow' : 'stern';
    d.leftZ = d.z; d.w = 0.05;
    return;
  }
  // 이함: 착함 활주 중(볼터 전)에는 뜨지 않는다. 접지 때 당기고 있어도 튀어 오르지 않게
  if (!d.arrest && !(d.armed && !d.bolter) && ((ias > vs * 1.12 && p.ctrl.pitch > 0.2) || ias > vs * 1.45)) {
    p.onGround = false; d.armed = false;
    d.leftBy = 'rotate'; d.leftZ = d.z; d.w = 0.3;
    const up = 8 * D2R, r = p.B.r;
    p.B.f = [fwd[0] * Math.cos(up), Math.sin(up), fwd[2] * Math.cos(up)];
    p.B.u = V.cross(p.B.f, r);
    p.vel = [p.vel[0], 2.5, p.vel[2]];
    p.pos[1] = s.deckY + spec.gearH + d.w;
  }
}

// ---------- 공중: 갑판 · 함체 · 바다 ----------
function ww2DeckFail(p, code) {
  p.deck.fail = code;
  ww2Kill(p, WW2_DECK_FAILS[code]);
}
function ww2DeckContact(p) {
  if (!p.alive) return;
  const s = p.surface, d = p.deck, D = WW2_DECK;
  const [x, z] = ww2MidwayLocal(s, p.pos);
  const h = p.pos[1] - s.deckY, w = h - p.spec.gearH, prevW = d.w;
  const end = z < -s.halfL + 3 ? 'ramp' : 'hull';   // 함미 끝 3m 안에서 부딪히면 램프 스트라이크
  d.x = x; d.z = z; d.w = w;
  if (p.pos[1] <= 1) { p.pos[1] = 1; ww2DeckFail(p, d.leftBy === 'side' ? 'overboard' : 'water'); return; }
  const I = D.island;
  if (x > I[0] - D.islandMarginX && x < I[1] + D.islandMarginX && z > I[2] - D.islandMarginZ && z < I[3] + D.islandMarginZ && w < I[4] && h > -2) { ww2DeckFail(p, 'island'); return; }
  if (Math.abs(x) > s.halfW || Math.abs(z) > s.halfL) return;
  if (!p.gear) {   // 동체 착함은 실패
    if (h <= 0.8) ww2DeckFail(p, h < -D.rampSlack || prevW + p.spec.gearH < -D.rampSlack ? end : 'gearUp');
    return;
  }
  if (w > 0) return;
  if (w < -D.rampSlack || prevW < -D.rampSlack) { ww2DeckFail(p, end); return; }
  if (p.vel[1] > 0.5) return;   // 막 떠오르는 중
  const sink = -p.vel[1], bank = ww2DeckBank(p), pitch = Math.asin(clamp(p.B.f[1], -1, 1));
  if (sink > D.sinkMax) { ww2DeckFail(p, 'hard'); return; }
  if (Math.abs(bank) > D.bankMax) { ww2DeckFail(p, 'bank'); return; }
  if (pitch < D.pitchMin || pitch > D.pitchMax) { ww2DeckFail(p, 'pitch'); return; }
  const rel = V.sub(p.vel, ww2DeckPointVel(s, p.pos));
  const head = Math.atan2(p.B.f[0], p.B.f[2]);
  d.yaw = ww2DeckWrap(head - s.heading);
  d.u = Math.max(0, rel[0] * Math.sin(head) + rel[2] * Math.cos(head));
  d.touch = { sink: Math.max(0, sink), offset: x, z, kmh: p.ias * 3.6, bank: bank * R2D };
  d.armed = true; d.caught = false; d.bolter = false; d.wire = null; d.arrest = 0; d.leftBy = null;
  d.hz = z - Math.cos(d.yaw) * D.hookBack - D.hookMargin;
  p.onGround = true; p.spin = 0; d.w = 0;
  ww2DeckPose(p, 0);
}

// ---------- 기체 놓기 ----------
function ww2DeckPlaneState() {
  return { x: 0, z: 0, w: 0, u: 0, yaw: 0, arrest: 0, arrestG: 0, armed: false, caught: false, bolter: false, wire: null, hz: 0, leftBy: null, leftZ: null, touch: null, fail: null };
}
// 접근 속도(IAS, m/s): 지금 플랩 상태의 1G 실속 속도에서 계산한다
function ww2DeckVref(p) { return ww2StallSpeed(p) * WW2_DECK.vrefK; }

function ww2DeckPlace(world, to) {
  const d = world.deck, s = d.ship, D = WW2_DECK;
  const p = ww2NewPlane('sbd3', [0, 100, 0], s.heading, 40, { isPlayer: true, assist: d.assist, ordnance: to === 'launch' });
  p.slot = 0; p.rand = world.rand; p.ground = null; p.surface = s; p.deck = ww2DeckPlaneState();
  p.gear = true; p.flaps = true; p.hook = true;
  if (to === 'launch') {
    p.onGround = true; p.throttle = 0;
    p.deck.x = 0; p.deck.z = D.spotZ;
    ww2DeckPose(p, 0);
    p.ias = Math.max(0, V.dot(V.sub(p.vel, s.wind), p.B.f));
    d.task = 'launch'; d.phase = 'launch';
  } else {
    // 활공 경로 위, 함미 뒤 1.6~1.9km. 옆 · 높이는 시도마다 조금 다르다
    const dist = D.startDist[0] + world.rand() * (D.startDist[1] - D.startDist[0]);
    const x = (world.rand() * 2 - 1) * D.startSide, z = D.aimZ - dist;
    const w = dist * Math.tan(D.glide) + (world.rand() * 2 - 1) * D.startHeight;
    const pos = ww2MidwayToWorld(s, x, z, s.deckY + p.spec.gearH + w);
    const ias = ww2DeckVref(p);
    const F = [Math.sin(s.heading), 0, Math.cos(s.heading)];
    const closing = ias - s.speed + V.dot(s.wind, F);   // 갑판에 다가가는 속력
    const sink = closing * Math.tan(D.glide);
    const q = 0.5 * ww2Rho(pos[1]) * ias * ias, stallA = p.spec.stallDeg * D2R, cla = (p.spec.clMax - p.spec.cl0) / stallA;
    const alpha = clamp((ww2Mass(p) * G0 / (q * p.spec.S) - p.spec.cl0 - WW2_FM.flapCl) / cla, -0.05, stallA * 0.8);
    const pitch = alpha - Math.asin(clamp(sink / ias, -0.5, 0.5));
    const f = [F[0] * Math.cos(pitch), Math.sin(pitch), F[2] * Math.cos(pitch)], r = V.cross([0, 1, 0], F);
    p.B = { r, u: V.cross(f, r), f };
    p.pos = pos;
    p.vel = V.add(V.mul(F, s.speed + closing), [0, -sink, 0]);
    p.ias = ias; p.throttle = 0.47;
    p.deck.x = x; p.deck.z = z; p.deck.w = w;
    d.task = 'land'; d.phase = 'approach'; d.attempts++;
  }
  d.phaseT = 0; d.failT = 0; d.failCode = null; d.stopT = 0;
  d.lso = { text: '', level: 0, t: 0, h: 0, v: 0, x: 0, waveOff: false };
  d.pilot = null;
  world.planes = [p]; world.me = p; world.bullets = [];
  return p;
}

function ww2DeckStart(world, ship, o) {
  const opt = o || {};
  world.deck = {
    ship, phase: 'approach', task: 'land', phaseT: 0, attempts: 0, wire: null, last: null, landings: [], launches: 0, bolters: 0, crashes: 0,
    fails: { land: 0, launch: 0 }, auto: false, fade: null, failT: 0, failCode: null, stopT: 0, lso: null, pilot: null,
    assist: opt.assist || { rudder: true, radiator: true },
  };
  ww2DeckPlace(world, opt.start === 'launch' ? 'launch' : 'approach');
  return world.deck;
}

// 착함 연습(격납고 '착함'): 적 · 지상 · 캠페인이 없는 세계
function ww2DeckNew(opts, seed) {
  const o = opts || {};
  const world = ww2NewWorld(seed);
  Object.assign(world, {
    mode: 'deck', skill: o.skill || 'regular', events: [], ships: [], objectives: [], bombs: [], splashes: [], blasts: [], form: null, field: null,
    me: null, playerOut: null, injury: null, chute: null, chutes: [], resolved: false, losses: 0, pilotLog: [], bailT: 0, vectorT: 6,
    assist: { rudder: o.rudder !== false, radiator: o.radiator !== false },
    wave: 0, waveLog: [], waveT0: 0, cityHits: 0, over: null, overT: 0, result: null,
  });
  ww2DeckStart(world, ww2DeckShip('enterprise'), { assist: world.assist });
  world.events.push({ text: 'ENTERPRISE 함미 뒤에서 접근 중이다. 착륙장치 · 플랩 · 착함 고리는 내려져 있다.', dur: 6 });
  world.events.push({ text: 'LSO 신호를 따라 활공하라. 갑판에 닿으면 스로틀을 닫아라.', dur: 6 });
  return world;
}

function ww2DeckMissionStep(world, dt) {
  world.t += dt;
  ww2DeckStep(world, dt);
}

// ---------- 한 틱 ----------
function ww2DeckStep(world, dt) {
  const d = world.deck, ship = d.ship, D = WW2_DECK;
  if (d.fade) {
    d.fade.t += dt;
    if (!d.fade.done && d.fade.t >= D.fadeT / 2) { d.fade.done = true; ww2DeckPlace(world, d.fade.to); }
    if (d.fade.t >= D.fadeT) d.fade = null;
  }
  const p = world.me, frozen = !!d.fade && !d.fade.done;   // 어두워지는 동안 기체는 멈춘다 (배는 간다)
  if (d.auto && p.alive && !d.fade) {
    if (!d.pilot) d.pilot = ww2DeckPilotState();
    ww2DeckAutopilot(world, d.pilot, dt);
  }
  p.hook = p.gear;
  if (d.phase === 'stopped') { p.throttle = 0; p.deck.u = 0; }   // 갑판에 묶어 둔다
  const n = Math.max(1, Math.ceil(dt / WW2_FM.maxStep)), h = dt / n;
  for (let i = 0; i < n; i++) {
    ww2DeckShipStep(ship, h);
    if (p.alive && !frozen) ww2Substep(p, h);
    else if (p.onGround) ww2DeckPose(p, 0);
    else if (!p.alive && p.pos[1] > 0) {   // 실패한 기체: 갑판 위면 갑판에, 아니면 바다로
      const [x, z] = ww2MidwayLocal(ship, p.pos);
      const deck = Math.abs(x) <= ship.halfW && Math.abs(z) <= ship.halfL && p.pos[1] >= ship.deckY;
      if (deck) {
        p.pos = ww2MidwayToWorld(ship, x, z, Math.max(ship.deckY + 0.8, p.pos[1] - 12 * h));
        p.vel = ww2DeckPointVel(ship, p.pos);
      } else { p.vel = V.madd(V.mul(p.vel, 1 - 0.15 * h), [0, -G0, 0], h); p.pos = V.madd(p.pos, p.vel, h); rotateBasis(p.B, [0.4, 0.3, -2.0], h); }
      if (p.pos[1] < 0) { p.pos[1] = 0; p.vel = [0, 0, 0]; }
    }
  }
  if (!frozen) ww2DeckRules(world, dt);
}

function ww2DeckFade(d, to) { if (!d.fade) d.fade = { t: 0, to, done: false }; }

function ww2DeckRules(world, dt) {
  const d = world.deck, p = world.me, s = d.ship, ps = p.deck, D = WW2_DECK;
  const say = (text, dur) => world.events.push({ text, dur: dur || 4 });
  d.phaseT += dt;
  const set = (phase) => { d.phase = phase; d.phaseT = 0; };
  if (!p.alive) {
    if (d.phase !== 'failed') {
      d.failCode = ps.fail || 'water';
      d.fails[d.task]++; d.crashes++;
      d.auto = false;
      set('failed');
      d.lso.text = '';
      say(`${WW2_DECK_FAILS[d.failCode]}. ${d.task === 'land' ? '다시 접근 위치에서 시작한다.' : '다시 이함 위치에서 시작한다.'}`, 5);
      if (d.fails[d.task] === D.autoAfter) say(`Y 키를 누르면 자동 ${d.task === 'land' ? '착함' : '이함'}한다. 누르지 않으면 직접 조종한다.`, 7);
    } else if (d.phaseT >= D.failShowT) ww2DeckFade(d, d.task === 'land' ? 'approach' : 'launch');
    return;
  }
  // 이함 뒤 스스로 다시 내려앉았다: 착함으로 친다
  if (p.onGround && d.phase === 'airborne') { d.task = 'land'; set('approach'); }

  if (d.task === 'land') {
    if (ps.bolter && !ps.boltSaid) { ps.boltSaid = true; d.bolters++; say('볼터! 와이어를 지나쳤다. 스로틀 최대로 밀고 당겨 다시 떠라. (B: 제동)', 4); }
    if (p.onGround) {
      if (d.phase === 'approach') { set('rollout'); d.lso.text = ''; }
      if (ps.caught && d.phase === 'rollout') { set('trap'); say(`${ps.wire}번 와이어!`, 3); }
      if ((d.phase === 'rollout' || d.phase === 'trap') && ps.u < 0.5 && !ps.arrest) {
        const t = ps.touch;
        ps.u = 0; p.throttle = 0;
        d.wire = ps.caught ? ps.wire : null;
        d.last = { wire: d.wire, sink: t.sink, offset: t.offset, z: t.z, kmh: t.kmh, g: ps.caught ? ps.arrestG : 0, auto: d.auto };
        d.landings.push(d.last);
        d.fails.land = 0; d.auto = false; d.stopT = 0;
        set('stopped');
        say(`착함 완료 (${d.wire ? d.wire + '번 와이어' : '와이어 없이 제동'}). 재무장한 뒤 함미로 옮긴다.`, 4);
      }
    } else {
      if (d.phase === 'rollout' || d.phase === 'trap') {
        set('approach');
        if (ps.leftBy === 'rotate') say('다시 떴다. 선수 너머로 빠지면 접근 위치로 돌아간다.', 4);   // 갑판 끝에서 굴러 떨어진 것은 다시 뜬 것이 아니다
      }
      if (ps.w > 5) ps.bolter = ps.boltSaid = false;   // 갑판에서 확실히 떨어진 뒤의 볼터는 새로 센다 (잔 튕김은 한 번)
      if (d.phase === 'approach') {
        const ahead = ps.z > s.halfL + D.reposAhead, far = Math.hypot(ps.x, ps.z) > D.reposFar;
        if ((ahead || far) && !d.fade) { say('접근 위치에서 다시 시작한다.', 3); ww2DeckFade(d, 'approach'); }
        ww2DeckLso(world, dt);
      }
    }
    if (d.phase === 'stopped') {
      d.stopT += dt;
      if (d.stopT >= D.stoppedT) ww2DeckFade(d, 'launch');
    }
  } else {   // 이함
    if (!p.onGround) {
      if (d.phase === 'launch') set('airborne');
      if (!d.launchDone && ps.z > s.halfL + D.clearAhead && p.pos[1] > s.deckY) {
        d.launchDone = true; d.launches++; d.fails.launch = 0; d.auto = false;
        d.run = (ps.leftZ == null ? s.halfL : ps.leftZ) - D.spotZ;
        say(`이함 성공 (활주 ${Math.round(d.run)}m). 선수 너머로 빠지면 접근 위치로 돌아간다.`, 5);
      }
      if ((ps.z > s.halfL + D.reposAhead || Math.hypot(ps.x, ps.z) > D.reposFar) && !d.fade) ww2DeckFade(d, 'approach');
    }
    if (d.phase === 'launch') d.launchDone = false;
  }
}

// ---------- LSO (착함 신호장교) ----------
// 조준 계산이 아니라 지금의 높이 · 속도 · 좌우 편차를 알려 준다. 진입 임계와 해제 임계(절반 남짓)를 달리해 깜박이지 않게 한다
function ww2DeckLso(world, dt) {
  const d = world.deck, p = world.me, ps = p.deck, L = d.lso, D = WW2_DECK;
  L.t -= dt;
  if (L.t > 0) return;
  L.t = D.lsoPeriod;
  const dist = D.aimZ - ps.z, head = ww2DeckWrap(Math.atan2(p.B.f[0], p.B.f[2]) - d.ship.heading);
  if (dist < -45 || dist > 2200 || Math.abs(ps.x) > 200 || Math.abs(head) > 60 * D2R) { L.text = ''; L.level = 0; L.waveOff = false; return; }
  const far = Math.max(0, dist), hErr = ps.w - far * Math.tan(D.glide), vErr = p.ias - ww2DeckVref(p);
  const hyst = (state, err, tol) => (state && Math.sign(err) === state && Math.abs(err) > tol * 0.5 ? state : Math.abs(err) > tol ? Math.sign(err) : 0);
  L.h = hyst(L.h, hErr, 2 + far * 0.012);
  L.v = hyst(L.v, vErr, 3.5);
  L.x = hyst(L.x, ps.x, 3 + far * 0.015);
  // 복행: 함미 가까이에서 크게 벗어났거나 착륙장치가 올라가 있다. 한 번 내리면 이 접근 동안 유지한다
  if (dist < 250 && dist > -20 && (Math.abs(ps.x) > 14 || hErr < -3 || hErr > 10 || vErr > 14 || !p.gear)) {
    if (!L.waveOff) world.events.push({ text: p.gear ? '복행! 복행! 스로틀 최대, 상승하라.' : '복행! 착륙장치가 올라가 있다.', dur: 3 });
    L.waveOff = true;
  }
  if (L.waveOff) { L.text = '복행! 스로틀 최대'; L.level = 3; return; }
  const cues = [];
  if (L.h < 0) cues.push('낮다! 당기고 출력');
  if (L.v < 0) cues.push('느리다! 출력');
  if (L.h > 0) cues.push('높다! 밀어라');
  if (L.v > 0) cues.push('빠르다! 출력 줄여');
  if (L.x > 0) cues.push('◀ 왼쪽으로');
  if (L.x < 0) cues.push('오른쪽으로 ▶');
  if (!cues.length && dist < 80) { L.text = '착함! 갑판에 닿으면 스로틀 닫아'; L.level = 1; return; }
  L.text = cues.length ? cues.slice(0, 2).join('  ·  ') : '좋다, 그대로';
  L.level = cues.length ? 2 : 0;
}

// ---------- 자동 착함 · 이함 ----------
function ww2DeckToggleAuto(world) {
  const d = world.deck;
  if (!d) return false;
  const say = (text) => world.events.push({ text, dur: 4 });
  if (d.auto) { d.auto = false; say('자동 조종을 껐다. 직접 조종한다.'); return true; }
  if (d.fails[d.task] < WW2_DECK.autoAfter || d.phase === 'stopped') return false;
  d.auto = true; d.pilot = null;
  say(d.task === 'land' ? '자동 착함. 접근 위치에서 시작한다. (Y: 끄기)' : '자동 이함. (Y: 끄기)');
  // 나쁜 위치에서 넘겨받지 않게 처음 위치에서 시작한다
  ww2DeckFade(d, d.task === 'land' ? 'approach' : 'launch');
  return true;
}
function ww2DeckPilotState() { return { thr: 0.47, go: false }; }
// 갑판 기준 상태. 조종은 이것만 본다
function ww2DeckSense(world) {
  const d = world.deck, p = world.me, s = d.ship, ps = p.deck;
  const rel = V.sub(p.vel, ww2DeckPointVel(s, p.pos)), c = Math.cos(s.heading), sn = Math.sin(s.heading);
  return {
    x: ps.x, z: ps.z, w: ps.w, vx: rel[0] * c - rel[2] * sn, vz: rel[0] * sn + rel[2] * c, vy: p.vel[1], bank: ww2DeckBank(p), roll: p.w.p,
    ias: p.ias, vref: ww2DeckVref(p), vs: ww2StallSpeed(p), onGround: p.onGround, yaw: ps.yaw, armed: ps.armed, caught: ps.caught, bolter: ps.bolter,
    head: ww2DeckWrap(Math.atan2(p.B.f[0], p.B.f[2]) - s.heading), task: d.task,
  };
}
// 상태 o 에서 원하는 조종 { pitch, roll, yaw, throttle(목표), brake }. k = 조종 이득 (침하 오차 → 피치, 높이 오차 → 침하, 뱅크, 좌우)
const WW2_DECK_GAINS = { pitch: 0.22, path: 0.35, bank: 2.5, lat: 0.2 };
function ww2DeckCommand(o, st, dt, k) {
  const g = k || WW2_DECK_GAINS;
  const D = WW2_DECK, cmd = { pitch: 0, roll: 0, yaw: 0, throttle: st.thr, brake: false };
  const bankTo = (b) => clamp((b - o.bank) * g.bank - o.roll * 0.4, -1, 1);
  if (o.onGround) {
    const want = clamp(-o.x * 0.02, -0.12, 0.12);
    cmd.yaw = clamp((want - o.yaw) * 4, -1, 1);
    if (o.task === 'launch' || o.bolter) {
      cmd.throttle = 1;
      if (o.ias > o.vs * 1.18) cmd.pitch = 0.6;
      if (o.bolter) st.go = true;
    } else cmd.throttle = 0;
    return cmd;
  }
  if (o.task === 'launch' || st.go) {   // 상승: 속도가 남는 만큼만 올라간다
    const vy = o.ias > o.vs * 1.2 ? 4 : 0;
    cmd.pitch = clamp((vy - o.vy) * 0.08, -0.25, 0.35);
    cmd.roll = bankTo(0);
    cmd.throttle = 1;
    return cmd;
  }
  const dist = D.aimZ - o.z, closing = Math.max(10, o.vz);
  const hErr = o.w - Math.max(0, dist) * Math.tan(D.glide);
  const vyWant = clamp(-closing * Math.tan(D.glide) - g.path * hErr, -4.5, 2);
  cmd.pitch = clamp((vyWant - o.vy) * g.pitch, -0.5, 0.6);
  const vxWant = clamp(-g.lat * o.x, -5, 5);
  cmd.roll = bankTo(clamp((vxWant - o.vx) * 0.1, -0.3, 0.3));
  const err = o.vref - o.ias;
  st.thr = clamp(st.thr + err * 0.012 * dt, 0.2, 0.85);
  cmd.throttle = clamp(st.thr + err * 0.06 + clamp(-hErr * 0.02, -0.1, 0.25), 0, 1);
  return cmd;
}
function ww2DeckAutopilot(world, st, dt) {
  const p = world.me, cmd = ww2DeckCommand(ww2DeckSense(world), st, dt);
  p.ctrl.pitch = cmd.pitch; p.ctrl.roll = cmd.roll; p.ctrl.yaw = cmd.yaw; p.brake = cmd.brake;
  p.throttle = clamp(p.throttle + clamp(cmd.throttle - p.throttle, -0.5 * dt, 0.5 * dt), 0, 1);
}

// ---------- 사람 흉내 (검사 · 측정용) ----------
// 늦게 보고(lag 초), 눈대중이 틀리고(bias), 0.12초마다 키를 눌렀다 떼며(4단계 + 흔들림), main.js readInput 과 같은 입력 완화를 거친다.
// o = { seed, lag: [최소, 최대], bias: [옆 m, 높이 m, 속도 m/s], jitter }
const WW2_DECK_HUMAN = { lag: [0.2, 0.4], bias: [4, 2.2, 2.5], jitter: 0.08, step: 0.125, period: 0.12, lead: 0.8, gains: { pitch: 0.1, path: 0.25, bank: 2, lat: 0.15 } };
function ww2DeckHuman(o) {
  const c = Object.assign({}, WW2_DECK_HUMAN, o);
  let s = (Math.imul((c.seed | 0) + 7, 2654435761) >>> 0) || 1;
  const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const g = () => (r() + r() + r() + r() - 2) * 1.7320508;
  const h = {
    st: ww2DeckPilotState(), lag: c.lag[0] + r() * (c.lag[1] - c.lag[0]), hist: [], t: 0, next: 0, key: { pitch: 0, roll: 0, yaw: 0, throttle: 0.47 }, stick: { pitch: 0, roll: 0, yaw: 0 },
    bias: null, attempt: -1,
  };
  h.step = (world, dt) => {
    const d = world.deck, p = world.me;
    if (h.attempt !== d.attempts + '/' + d.task) {   // 새 시도: 눈대중 오차와 조종 기억을 새로
      h.attempt = d.attempts + '/' + d.task;
      h.bias = [g() * c.bias[0], g() * c.bias[1], g() * c.bias[2]];
      h.st = ww2DeckPilotState(); h.hist = []; h.next = 0; h.stick = { pitch: 0, roll: 0, yaw: 0 }; h.key = { pitch: 0, roll: 0, yaw: 0, throttle: p.throttle };
    }
    h.t += dt;
    h.hist.push([h.t, ww2DeckSense(world)]);
    while (h.hist.length > 1 && h.hist[1][0] <= h.t - h.lag) h.hist.shift();
    if (h.t >= h.next) {
      h.next = h.t + c.period;
      const seen = Object.assign({}, h.hist[0][1]);
      // 가까워질수록 눈대중이 나아진다
      const k = clamp((WW2_DECK.aimZ - seen.z) / 600, 0.35, 1);
      // 늦게 본 것을 머릿속으로 앞당겨 짐작한다 (lead: 지연의 몇 할을 메우는가)
      const a = h.lag * c.lead;
      seen.x += seen.vx * a; seen.w += (seen.vy) * a; seen.z += seen.vz * a; seen.bank += seen.roll * a;
      seen.x += h.bias[0] * k; seen.w += h.bias[1] * k; seen.ias += h.bias[2];
      const cmd = ww2DeckCommand(seen, h.st, c.period, c.gains);
      for (const a of ['pitch', 'roll', 'yaw']) {
        const v = cmd[a] + (a === 'yaw' ? 0 : g() * c.jitter);
        h.key[a] = clamp(Math.round(v / c.step) * c.step, -1, 1);
      }
      h.key.throttle = cmd.throttle;
    }
    for (const a of ['pitch', 'roll', 'yaw']) {
      const rate = h.key[a] === 0 ? 9 : a === 'pitch' ? 2.2 : 4.5;
      h.stick[a] += (h.key[a] - h.stick[a]) * Math.min(1, rate * dt);
      p.ctrl[a] = h.stick[a];
    }
    // 스로틀 키는 초당 0.5
    const diff = h.key.throttle - p.throttle;
    if (Math.abs(diff) > 0.03) p.throttle = clamp(p.throttle + Math.sign(diff) * Math.min(0.5 * dt, Math.abs(diff)), 0, 1);
  };
  return h;
}
