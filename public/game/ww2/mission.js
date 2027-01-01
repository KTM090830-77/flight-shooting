// [ww2/mission.js] 임무 진행: 편성, 선단과 폭격, 재보급, 탈출과 기체 교체, 판정. DOM 비의존.
// fm.js · guns.js · ai.js 뒤에 로드한다. 화면(main.js)은 world.events 를 무전으로 보여주고 world 를 그리기만 한다.

// ---------- 지형: 남쪽은 바다, 북쪽은 영국 해안 ----------
function ww2Hash(i, j) { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }
const WW2_COAST_STEP = 2500;
function ww2CoastPoint(i) { const x = i * WW2_COAST_STEP; return 9000 + 900 * Math.sin(x * 0.0004) + 500 * ww2Hash(x, 3); }
function ww2CoastZ(x) {
  const i = Math.floor(x / WW2_COAST_STEP), t = x / WW2_COAST_STEP - i;
  return ww2CoastPoint(i) * (1 - t) + ww2CoastPoint(i + 1) * t;
}
function ww2Ground(x, z) { return z > ww2CoastZ(x) ? 'land' : 'water'; }

// 해안의 전진 비행장 (활주로는 남북 방향)
const WW2_FIELD = { name: 'Manston 전진 비행장', x: 0, z: 12500, halfW: 250, halfL: 800, rearmT: 8 };
function ww2OnField(p) { return p.onGround && Math.abs(p.pos[0] - WW2_FIELD.x) < WW2_FIELD.halfW && Math.abs(p.pos[2] - WW2_FIELD.z) < WW2_FIELD.halfL; }

// 전대 조종사 수. 중상 · 전사한 만큼 임무가 끝날 때 줄고, 화면(main.js)이 저장한다.
// 0명이 되면 다음 임무는 자동 패배하고, 그 다음 임무부터 다시 채워진다
const WW2_PILOTS = 20;
// 탈출한 뒤 낙하산을 보여주고 다른 아군기로 옮기기까지의 시간 (초)
const WW2_SWITCH_T = 4;
// AI 아군이 기체를 잃고 뛰어내리기까지의 시간 (초), 낙하산이 펴지는 최저 고도 (m)
const WW2_AI_BAIL_T = 1.5, WW2_CHUTE_ALT = 150;
// 조종사 한 명의 결과를 한 번만 기록한다. verdict: 무사 · 경상 · 중상 · 전사
function ww2PilotOutcome(world, plane, verdict) {
  if (plane.pilotOutcome) return;
  plane.pilotOutcome = verdict;
  if (verdict === '중상' || verdict === '전사') world.casualties++;
  world.pilotLog.push({ mine: plane === world.me, verdict });
}
// 탈출에 성공한 조종사의 부상 판정: 조종석 피격, 화재, 속도, 바다
function ww2Verdict(world, p, sea) {
  let score = (1 - ww2Health(p, 'pilot')) * 3 + (p.fire > 0 ? 1 : 0) + (V.len(p.vel) > 180 ? 1 : 0) + (sea ? 0.5 : 0);
  score += world.rand() * 0.8;
  return score < 0.9 ? '무사' : score < 2.2 ? '경상' : '중상';
}
function ww2OpenChute(world, p) {
  const chute = { pos: p.pos.slice(), sea: ww2Ground(p.pos[0], p.pos[2]) === 'water' };
  world.chutes.push(chute);
  return chute;
}
// AI 아군 조종사: 살아 있고 고도가 남으면 뛰어내린다
function ww2AiBail(world, p) {
  if (p.pilotOutcome) return;
  if (p.hp.pilot <= 0 || p.pos[1] < WW2_CHUTE_ALT) {
    ww2PilotOutcome(world, p, '전사');
    world.events.push({ text: '아군 조종사 전사.', dur: 3 });
    return;
  }
  const verdict = ww2Verdict(world, p, ww2OpenChute(world, p).sea);
  ww2PilotOutcome(world, p, verdict);
  world.events.push({ text: `아군 조종사 탈출. 상태: ${verdict}`, dur: 3 });
}
// ---------- 7월 10일 해협 선단 방어 ----------
// 명중 점수를 정수로 비교한다 (0.2 를 더해 가면 부동소수점 오차로 문턱에 못 미칠 수 있다)
function ww2BomberBeaten(p, world) { const c = (world && ww2MissionCfg(world.mode)) || WW2_BOB0710; return (p.myHits || 0) * c.mateShare + (p.mateHits || 0) >= c.abortHits * c.mateShare; }
// 실제: Do 17 26대 + Bf 110 근접 호위 + Bf 109, 요격은 Hurricane · Spitfire. 게임은 규모를 줄이고 Bf 110 은 뺀다.
const WW2_BOB0710 = {
  bombers: 6, escorts: 4, wingmen: 7, ships: 6,
  alt: 2800, speed: 83, startZ: -18000, groundStartZ: -36000,
  convoyZ: 2500, shipSpeed: 4, aimErr: 60, disruptErr: 140,
  // 아군 초계 위치 · 고도
  patrolZ: 2500, patrolAlt: 3300,
  // 화면용: 비행장 이름 · 편성 설명, 출격 때의 무전
  fieldName: 'Manston 전진 비행장', summary: '선단 CW 3 을 노리는 Do 17 편대와 Bf 109 호위',
  intro: ['1940년 7월 10일 13시 30분. 선단 CW 3 이 도버 앞바다를 지난다.', '적 폭격 편대가 남쪽에서 접근 중. 선단에 닿기 전에 막아라.'],
  // 폭격기는 명중 점수가 abortHits 이상이면 폭탄을 버린다. 내 탄 1발 = 1점, 아군 탄 mateShare 발 = 1점
  abortHits: 27, mateShare: 5,
};

// ---------- 8월 18일 Kenley 비행장 저고도 공습 (Hardest Day) ----------
// 실제: Do 17 9기(9./KG 76)가 나무 높이로 들어왔다. 게임은 6기로 줄이고 호위를 붙인다. Ju 87 · Ju 88 은 넣지 않는다.
// 고도는 ai.js 의 지면 회피(250m + 강하율×5)에 요격기가 걸리지 않는 값이다. escortAbove 는 폭격기 위로 띄우는 높이 (m)
const WW2_BOB0818 = {
  bombers: 6, escorts: [{ key: 'bf109e', count: 4, above: 700 }, { key: 'bf110c4', count: 2, above: 400 }], wingmen: 7, ships: 0,
  target: 'airfield',
  alt: 500, speed: 83, startZ: -12000, groundStartZ: -30000,
  patrolZ: 9000, patrolAlt: 1500,
  aimErr: 60, groundAimErr: 60, disruptErr: 140,
  abortHits: 27, mateShare: 5,
  // 모의전 98회(내 자리도 AI, 명중률 약 4%) 기준: 쏘면 승리 이상 약 6할, 안 쏘면 절반에 못 미친다
  verdict: { great: { damage: 0.15, stopped: 3 }, win: { damage: 0.3, stopped: 1 } },
  fieldName: 'Kenley 비행장', summary: '저고도로 Kenley 를 치는 Do 17 편대와 Bf 109 · Bf 110 호위',
  intro: ['1940년 8월 18일 13시 20분. 독일 편대가 낮게 깔려 Kenley 비행장으로 온다.', '적 폭격 편대가 남쪽에서 접근 중. 비행장에 닿기 전에 막아라.'],
};
// 폭격 임무 표. 여기 없는 mode(duel · free)는 연습 비행이다
const WW2_MISSIONS = { bob0710: WW2_BOB0710, bob0818: WW2_BOB0818 };
// 호위기 편성 [{ key, count, above }]. escorts 가 숫자면 Bf 109 만이다. 항상 새 객체를 돌려준다
function ww2EscortList(cfg) {
  return Array.isArray(cfg.escorts) ? cfg.escorts.map((e) => Object.assign({}, e)) : [{ key: 'bf109e', count: cfg.escorts }];
}
function ww2MissionCfg(mode) { return Object.prototype.hasOwnProperty.call(WW2_MISSIONS, mode) ? WW2_MISSIONS[mode] : null; }

// ---------- 지상 목표 (비행장) ----------
// 내구도 · 판정 가중치 · 폭탄 피해의 기본값. 임무 설정의 groundHp · groundWeight · groundBomb 가 있으면 그 값이 먼저다
const WW2_GROUND_HP = { runway: 800, hangar: 100, tower: 80 };
const WW2_GROUND_WEIGHT = { runway: 5, hangar: 1, tower: 1 };
// 피해 범위(목표 외곽선)에 떨어지면 full, 외곽선에서 splash (m) 안이면 partial
const WW2_GROUND_BOMB = { full: 100, partial: 30, splash: 25 };
// 지상 임무 판정 기준(임시값): 비행장 피해가 damage 이하이고 저지한 폭격기가 stopped 이상
const WW2_GROUND_VERDICT = { great: { damage: 0.15, stopped: 2 }, win: { damage: 0.4, stopped: 1 } };

// 비행장 둘레의 목표: 활주로 1 (사각형 halfW · halfL), 격납고 3, 관제탑 1 (원 radius)
// 활주로와 격납고 자리는 main.js drawField 가 그리는 모양과 같다
function ww2BuildAirfieldTargets(field, cfg) {
  const hp = Object.assign({}, WW2_GROUND_HP, cfg && cfg.groundHp);
  const weight = Object.assign({}, WW2_GROUND_WEIGHT, cfg && cfg.groundWeight);
  const make = (sub, name, x, z, shape) => Object.assign({ kind: 'ground', sub, name, pos: [x, 0, z], hp: hp[sub], maxHp: hp[sub], weight: weight[sub], destroyed: false }, shape);
  const list = [make('runway', '활주로', field.x, field.z, { radius: 30, halfW: 30, halfL: field.halfL - 40, craters: [] })];
  for (let k = 0; k < 3; k++) list.push(make('hangar', `격납고 ${k + 1}`, field.x + 140, field.z - 165 + k * 110, { radius: 30 }));
  list.push(make('tower', '관제탑', field.x - 120, field.z, { radius: 15 }));
  return list;
}
function ww2GroundTargets(world) { return world.objectives.filter((o) => o.kind === 'ground'); }
// 비행장 피해 0~1: 1 - Σ(hp/maxHp · weight) / Σweight. 지상 목표가 없으면 0
function ww2AirfieldDamage(world) {
  let left = 0, total = 0;
  for (const t of ww2GroundTargets(world)) { left += t.hp / t.maxHp * t.weight; total += t.weight; }
  return total ? clamp(1 - left / total, 0, 1) : 0;
}
// 육지에 떨어진 폭탄 1발의 지상 목표 피해
function ww2HitGround(world, x, z, dmgCfg) {
  for (const t of ww2GroundTargets(world)) {
    const dx = x - t.pos[0], dz = z - t.pos[2];
    // 목표 외곽선까지의 거리 (안쪽이면 0)
    const d = t.sub === 'runway' ? Math.hypot(Math.max(0, Math.abs(dx) - t.halfW), Math.max(0, Math.abs(dz) - t.halfL))
      : Math.max(0, Math.hypot(dx, dz) - t.radius);
    const dmg = d === 0 ? dmgCfg.full : d < dmgCfg.splash ? dmgCfg.partial : 0;
    if (!dmg) continue;
    if (t.craters && d === 0) t.craters.push({ pos: [x, 0, z] });   // 부서진 뒤에도 구덩이는 남는다
    if (t.destroyed) continue;
    t.hp = Math.max(0, t.hp - dmg);
    if (t.hp <= 0) { t.destroyed = true; world.events.push({ text: `${t.name} 파괴!`, dur: 4 }); }
  }
}

// 폭탄 4발 투하: 조준점 오차를 실어 탄착점으로 보낸다. 방금 피격된 폭격기는 크게 빗나간다
function ww2ReleaseBombs(world, p, target, tof) {
  const cfg = ww2MissionCfg(world.mode);
  if (target.kind === 'ship') {
    const err = world.t - (p.hitT == null ? -99 : p.hitT) < 8 ? cfg.disruptErr : cfg.aimErr;
    const g = () => (world.rand() + world.rand() - 1) * err * 1.6;
    const ex = g(), ez = g();
    for (let i = 0; i < 4; i++) {
      const tx = target.pos[0] + cfg.shipSpeed * tof + ex, tz = target.pos[2] + ez + (i - 1.5) * 24;
      world.bombs.push({ pos: p.pos.slice(), vel: [clamp((tx - p.pos[0]) / tof, -30, 30), 0, (tz - p.pos[2]) / tof], alive: true });
    }
    p.released = true;
  } else if (target.kind === 'ground') {   // 멈춰 있는 목표라 앞서 겨누지 않는다
    const aim = cfg.groundAimErr == null ? cfg.aimErr : cfg.groundAimErr;
    const err = world.t - (p.hitT == null ? -99 : p.hitT) < 8 ? cfg.disruptErr : aim;
    const g = () => (world.rand() + world.rand() - 1) * err * 1.6;
    const ex = g(), ez = g();
    for (let i = 0; i < 4; i++) {
      const tx = target.pos[0] + ex, tz = target.pos[2] + ez + (i - 1.5) * 24;
      world.bombs.push({ pos: p.pos.slice(), vel: [clamp((tx - p.pos[0]) / tof, -30, 30), 0, (tz - p.pos[2]) / tof], alive: true });
    }
    p.released = true;
  }
}

function ww2StepBombs(world, dt) {
  for (const b of world.bombs) {
    b.vel[1] -= G0 * dt;
    b.pos = V.madd(b.pos, b.vel, dt);
    if (b.pos[1] > 0) continue;
    b.alive = false;
    if (ww2Ground(b.pos[0], b.pos[2]) === 'land') {   // 육지: 물기둥 대신 폭발
      const cfg = ww2MissionCfg(world.mode);
      const dmgCfg = Object.assign({}, WW2_GROUND_BOMB, cfg && cfg.groundBomb);
      world.blasts.push({ pos: [b.pos[0], 0, b.pos[2]], t: 0, r: dmgCfg.splash });
      ww2HitGround(world, b.pos[0], b.pos[2], dmgCfg);
    } else world.splashes.push({ pos: [b.pos[0], 0, b.pos[2]], t: 0 });
    for (const s of world.objectives) {
      if (s.kind === 'ship') {
        if (s.sunk) continue;
        const d = Math.hypot(b.pos[0] - s.pos[0], b.pos[2] - s.pos[2]);
        const dmg = d < 28 ? 55 : d < 55 ? 15 : 0;
        if (!dmg) continue;
        s.hp -= dmg;
        if (s.hp <= 0) { s.sunk = true; s.sinkT = 0; world.events.push({ text: '상선 1척 침몰!', dur: 4 }); }
      }
    }
  }
  world.bombs = world.bombs.filter((b) => b.alive);
  for (const s of world.splashes) s.t += dt;
  world.splashes = world.splashes.filter((s) => s.t < 3);
  for (const s of world.blasts) s.t += dt;
  world.blasts = world.blasts.filter((s) => s.t < 3);
}

// world.objectives: 지킬 목표 전부 (kind 로 구분). world.ships 는 그중 선박과 같은 객체를 가리킨다
// opts.campaign: ww2CampBriefing 결과 (선택). 폭격 임무의 아군기 수와 비행장 피해에만 쓴다
function ww2NewMission(opts, seed) {
  const o = opts || {};
  const world = ww2NewWorld(seed);
  Object.assign(world, {
    mode: o.mode || 'duel', skill: o.skill || 'regular', events: [], ships: [], objectives: [], bombs: [], splashes: [], blasts: [], form: null, field: null,
    me: null, playerOut: null, injury: null, chute: null, resolved: false, losses: 0, casualties: 0, pilotLog: [], chutes: [], bailT: 0, vectorT: 6,
    assist: { rudder: o.rudder !== false, radiator: o.radiator !== false },
  });
  const add = (key, pos, heading, speed, extra) => {
    const p = ww2NewPlane(key, pos, heading, speed, extra);
    p.slot = world.planes.length;
    world.planes.push(p);
    return p;
  };
  const say = (text, dur) => world.events.push({ text, dur: dur || 5 });

  const cfg = ww2MissionCfg(world.mode);
  if (!cfg) {
    world.me = add('spit1', [0, 3000, 0], 0, 110, { isPlayer: true, assist: world.assist });
    if (world.mode === 'duel') {
      const foe = add('bf109e', [600, 3250, 3200], Math.PI, 115, { assist: { rudder: true, radiator: true } });
      foe.skill = world.skill;
      say('적 전투기 1기, 정면 약 3km, 고도 3,200m. 교전하라.', 8);
    } else say('자유 비행. 실속과 스핀을 익혀라.', 8);
    say('H 키로 조작 안내를 볼 수 있다.', 5);
    return world;
  }

  // 좌표는 모든 임무가 WW2_FIELD 를 쓰고 이름만 임무마다 다르다
  const F = Object.assign({}, WW2_FIELD, { name: cfg.fieldName });
  world.field = F;
  const camp = o.campaign || {};
  const wingmen = Number.isFinite(camp.wingmen) ? camp.wingmen : cfg.wingmen;
  // 비행장 피해 0~1 만큼 재보급이 최대 50% 늦어진다
  world.rearmT = F.rearmT * (1 + 0.5 * (Number.isFinite(camp.airfieldDamage) ? clamp(camp.airfieldDamage, 0, 1) : 0));
  if (o.ground) {
    const me = add('spit1', [F.x, WW2_AIRCRAFT.spit1.gearH, F.z + 600], Math.PI, 0, { isPlayer: true, assist: world.assist });
    me.onGround = true; me.gear = true; me.throttle = 0;
    world.me = me;
  } else world.me = add('spit1', [0, cfg.patrolAlt, cfg.patrolZ], Math.PI, 110, { isPlayer: true, assist: world.assist });   // 초계 중
  for (let i = 0; i < wingmen; i++) {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2) + 1;
    const p = add('spit1', [side * 90 * row, cfg.patrolAlt + 40 * i, cfg.patrolZ + 80 * row], Math.PI, 110, { assist: { rudder: true, radiator: true } });
    p.skill = 'regular';
  }
  const z0 = o.ground ? cfg.groundStartZ : cfg.startZ;
  world.form = { pos: [0, cfg.alt, z0], speed: cfg.speed };
  for (let i = 0; i < cfg.bombers; i++) {
    const vic = Math.floor(i / 3), n = i % 3;
    const offset = [(vic - (cfg.bombers / 3 - 1) / 2) * 150 + (n === 1 ? -45 : n === 2 ? 45 : 0), vic * 30, -vic * 130 - (n ? 50 : 0)];
    const p = add('do17z', V.add(world.form.pos, offset), 0, cfg.speed, { assist: { rudder: true, radiator: true } });
    p.offset = offset; p.throttle = 0.6; p.released = false; p.aborted = false; p.home = false; p.aim = cfg.ships ? i % cfg.ships : 0;
  }
  let i = 0;   // 기종이 바뀌어도 자리 번호는 이어진다
  for (const e of ww2EscortList(cfg)) for (let n = 0; n < e.count; n++, i++) {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), above = e.above == null ? 700 : e.above;
    const p = add(e.key, [side * (300 + 120 * row), cfg.alt + above + 80 * row, z0 - 300 - 200 * row], 0, 115, { assist: { rudder: true, radiator: true } });
    p.skill = world.skill; p.station = [side * 350, above - 100 + 80 * row, 200 * (row - 1)];
  }
  for (let i = 0; i < cfg.ships; i++) {
    const ship = { kind: 'ship', pos: [(i - (cfg.ships - 1) / 2) * 190, 0, cfg.convoyZ + (i % 2) * 90], hp: 100, sunk: false, sinkT: 0 };
    world.ships.push(ship);
    world.objectives.push(ship);
  }
  if (cfg.target === 'airfield') world.objectives.push(...ww2BuildAirfieldTargets(F, cfg));
  for (const p of world.planes) { p.ground = ww2Ground; p.rand = world.rand; }
  for (const text of cfg.intro) say(text, 6);
  say(o.ground ? '스크램블! Space 로 출력을 올리고 85노트를 넘기면 S 로 이륙.' : 'H 키로 조작 안내를 볼 수 있다.', 5);
  return world;
}

// 남은 아군기 중 무작위 한 대를 넘겨받는다. 위치·손상·탄약·연료는 그대로다
function ww2TakeOver(world) {
  const list = world.planes.filter((p) => p.side === 'raf' && p !== world.me && p.alive && !p.gone);
  if (!list.length) { world.playerOut = 'none'; world.events.push({ text: '남은 아군기가 없다.', dur: 6 }); return false; }
  const p = list[Math.floor(world.rand() * list.length) % list.length];
  world.me.isPlayer = false;
  p.isPlayer = true; p.assist = world.assist; p.ai = null; p.target = null; p.wep = false;
  p.ctrl = { pitch: 0, roll: 0, yaw: 0 };
  if (p.key === world.me.key) p.belt = world.me.belt;   // 같은 기종이면 고른 탄띠를 이어 쓴다
  world.me = p;
  world.events.push({ text: '다른 아군기의 조종석이다. 임무를 계속하라.', dur: 6 });
  return true;
}

// 낙하산 탈출. 성공하면 true
function ww2Bail(world) {
  const me = world.me;
  if (world.playerOut || me.onGround || me.hp.pilot <= 0 || me.pos[1] <= 1.5) return false;
  if (me.pos[1] < WW2_CHUTE_ALT) {   // 낙하산이 펴지기 전에 닿는다
    me.hp.pilot = 0;
    ww2Kill(me, '낙하산이 펴지지 않음');
    me.deadBy = '낙하산이 펴지지 않음';
    return false;
  }
  world.chute = ww2OpenChute(world, me);
  world.injury = ww2Verdict(world, me, world.chute.sea);
  world.playerOut = 'bailed';
  world.bailT = 0;
  ww2PilotOutcome(world, me, world.injury);
  ww2Kill(me, '탈출');
  const lost = world.injury === '중상' ? ' (조종사 1명 손실)' : '';
  world.events.push({ text: `탈출 성공. ${world.chute.sea ? '해상에서 구조정이 수색 중.' : '영국 땅에 내렸다.'} 상태: ${world.injury}${lost}`, dur: 4 });
  return true;
}// 판정: 폭격을 얼마나 막았는가
function ww2Result(world) {
  const bombers = world.planes.filter((p) => p.spec.bomber);
  const sunk = world.ships.filter((s) => s.sunk).length;
  const stopped = bombers.filter((b) => !b.released && (b.aborted || !b.alive)).length;
  const down = (f) => world.planes.filter((p) => f(p) && !p.alive).length;
  let grade = sunk === 0 && stopped >= 2 ? '대승' : sunk <= 1 && stopped >= 1 ? '승리' : '패배';
  // 지상 목표 임무는 비행장 피해로 판정하고 결과에 지상 필드를 덧붙인다
  const targets = ww2GroundTargets(world);
  let ground = null;
  if (targets.length) {
    const cfg = ww2MissionCfg(world.mode);
    const v = (cfg && cfg.verdict) || WW2_GROUND_VERDICT;
    const damage = ww2AirfieldDamage(world);
    const meets = (c) => damage <= c.damage && stopped >= c.stopped;
    grade = meets(v.great) ? '대승' : meets(v.win) ? '승리' : '패배';
    ground = {
      groundHp: targets.reduce((s, t) => s + t.hp, 0) / targets.reduce((s, t) => s + t.maxHp, 0),
      groundDestroyed: targets.filter((t) => t.destroyed).length, groundTotal: targets.length, airfieldDamage: damage,
    };
  }
  return Object.assign({
    missionId: world.mode, grade, sunk, stopped, total: bombers.length, ships: world.ships.length,
    bombersDown: down((p) => p.spec.bomber), fightersDown: down((p) => p.side === 'lw' && !p.spec.bomber),
    rafLost: down((p) => p.side === 'raf'), kills: world.planes.filter((p) => p.side === 'lw' && !p.alive && p.byPlayer).length,
    nextWingmen: grade === '대승' ? 1 : grade === '승리' ? 0 : -1,
    injury: world.injury, casualties: world.casualties,
    myPilots: world.pilotLog.filter((x) => x.mine).map((x) => x.verdict),
    matePilots: ['전사', '중상', '경상', '무사'].map((v) => [v, world.pilotLog.filter((x) => !x.mine && x.verdict === v).length]).filter((x) => x[1]),
  }, ground);
}

function ww2End(world, text) {
  if (world.over) return;
  // 아직 판정하지 않은 조종사를 마저 판정한다
  for (const p of world.planes) {
    if (p.side !== 'raf' || p.alive) continue;
    if (p === world.me) ww2PilotOutcome(world, p, '전사');
    else ww2AiBail(world, p);
  }
  world.over = text;
  world.result = ww2MissionCfg(world.mode) ? ww2Result(world) : null;
}

// 출격할 조종사가 없어 임무를 포기한다
function ww2Forfeit(world) {
  world.over = '패배 — 출격할 조종사가 없다';
  world.overT = 10;
  world.result = { missionId: world.mode, grade: '패배', forfeit: true, casualties: 0, sunk: 0, stopped: 0 };
}
// 플레이어가 임무를 끝내겠다고 할 때 (폭격이 끝난 뒤에만)
function ww2RequestEnd(world) {
  if (ww2MissionCfg(world.mode) && world.resolved) ww2End(world, '임무 종료 — ' + ww2Result(world).grade);
}

function ww2MissionStep(world, dt, playerFire) {
  world.t += dt;
  const cfg = ww2MissionCfg(world.mode), bob = !!cfg;   // bob: 폭격 임무
  if (world.form) world.form.pos[2] += world.form.speed * dt;
  // 선단이 동쪽으로 움직이므로 폭격 편대도 따라 옮긴다 (안 그러면 폭탄이 닿지 않는 배가 생긴다)
  if (world.form && world.ships.length) world.form.pos[0] = world.ships.reduce((s, x) => s + x.pos[0], 0) / world.ships.length + cfg.shipSpeed * 24;

  for (const p of world.planes) {
    if (p.gone) continue;
    // AI 전투기는 엔진이 멈추면 기체를 버린다 (플레이어는 활공해 착륙하거나 직접 탈출한다)
    if (p.alive && !p.spec.bomber && p !== world.me && (ww2EngineFactor(p) <= 0 || p.fuel <= 0)) ww2Kill(p, '엔진 정지');   // 쌍발은 양쪽이 다 멈춰야 한다
    if (p.alive) {
      if (p.spec.bomber) {
        ww2BomberStep(world, p);
        ww2FireTurrets(world, p, dt);
      } else if (p !== world.me || world.playerOut) {
        let fire = false;
        if (bob) {
          const goHome = p.side === 'lw' && world.resolved && world.t - world.resolvedT > 25;
          const t = goHome ? null : ww2PickTarget(world, p, dt);
          if (t) fire = ww2AiStep(world, p, t, dt);
          else if (goHome) ww2Cruise(p, [p.pos[0], 2500, -40000]);
          else if (p.side === 'lw') ww2Cruise(p, V.add(world.form.pos, [p.station[0] + 500 * Math.sin(world.t * 0.15 + p.slot), p.station[1], p.station[2] + 500 * Math.cos(world.t * 0.15 + p.slot)]));
          else ww2Cruise(p, [p.station ? p.station[0] : (p.slot - 3) * 120, cfg.patrolAlt, cfg.patrolZ]);
        } else fire = ww2AiStep(world, p, world.me, dt);
        ww2FireGuns(world, p, fire, dt);
        if (p.spec.turrets) ww2FireTurrets(world, p, dt);   // 후방 기관총수가 있는 전투기 (Bf 110)
      } else ww2FireGuns(world, p, playerFire, dt);
    } else if (p.side === 'raf' && p !== world.me && !p.pilotOutcome && !world.over) {
      p.downT = (p.downT || 0) + dt;
      if (p.downT >= WW2_AI_BAIL_T || p.pos[1] < WW2_CHUTE_ALT) ww2AiBail(world, p);
    }
    if (!p.alive && p.pos[1] <= 1) {
      p.goneT = (p.goneT || 0) + dt;
      if (p.goneT > 6 && p !== world.me) p.gone = true;
    }
    ww2StepPlane(p, dt);
  }
  ww2StepBullets(world, dt);
  for (const c of world.chutes) c.pos[1] = Math.max(0, c.pos[1] - 6 * dt);

  if (bob) ww2StepBob(world, dt);

  // ---------- 탈출한 뒤에는 남은 아군기로 옮긴다 ----------
  if (bob && world.playerOut === 'bailed' && !world.over) {
    world.bailT += dt;
    if (world.bailT >= WW2_SWITCH_T) { world.playerOut = null; ww2TakeOver(world); }
  }
  // ---------- 내 기체를 잃었을 때 ----------
  const me = world.me;
  if (!me.alive && !world.playerOut && !world.over) {
    const canBail = me.hp.pilot > 0 && me.pos[1] > 1.5;
    if (canBail && !me.bailCalled) { me.bailCalled = true; world.events.push({ text: '기체를 잃었다! Backspace 두 번(또는 End 두 번)으로 탈출!', dur: 6 }); }
    if (!canBail) {
      me.lostT = (me.lostT || 0) + dt;
      if (me.lostT > 3) {
        world.losses++;
        ww2PilotOutcome(world, me, '전사');
        if (!bob) ww2End(world, '패배 — ' + me.deadBy);
        else ww2TakeOver(world);
      }
    }
  }

  // ---------- 종료 ----------
  if (!world.over) {
    if (!bob) {
      const foe = world.planes[1];
      if (world.playerOut === 'bailed') ww2End(world, '탈출 성공 — ' + world.injury);
      else if (foe && !foe.alive) ww2End(world, '승리 — 적기 ' + foe.deadBy);
    } else if (world.resolved) {
      const grade = ww2Result(world).grade;
      if (world.playerOut && world.playerOut !== 'bailed') ww2End(world, '임무 종료 — ' + grade);
      else if (world.returning && ww2OnField(me) && V.len(me.vel) < 2) ww2End(world, '귀환 — ' + grade);
    }
  }
  if (world.over) world.overT += dt;
}

function ww2StepBob(world, dt) {
  const cfg = ww2MissionCfg(world.mode), me = world.me;
  const say = (text, dur) => world.events.push({ text, dur: dur || 5 });
  const ships = world.objectives.filter((o) => o.kind === 'ship'), targets = ww2GroundTargets(world);
  for (const s of ships) {
    if (s.sunk) s.sinkT += dt;
    else s.pos[0] += cfg.shipSpeed * dt;
  }
  const bombers = world.planes.filter((p) => p.spec.bomber);
  for (const p of world.planes) {
    if (!p.spec.bomber || !p.alive || p.released || p.aborted) continue;
    // 탄을 많이 맞거나, 엔진 하나를 잃거나, 불이 붙거나, 승무원이 크게 다치면 폭탄을 버리고 돌아간다
    if (ww2BomberBeaten(p, world) || p.hp.engineL <= 0 || p.hp.engineR <= 0 || p.fire > 3 || p.hp.pilot <= 6) {
      p.aborted = true; p.home = true;
      say('Do 17 1기가 폭탄을 버리고 이탈한다.', 3);
      continue;
    }
    let target;
    if (targets.length) {   // 폭격기 순번대로 나눠 겨눈다. 이미 부서졌으면 남은 목표로 돌린다
      const k = bombers.indexOf(p), live = targets.filter((t) => !t.destroyed);
      target = targets[k % targets.length];
      if (target.destroyed && live.length) target = live[k % live.length];
    } else target = ships[p.aim].sunk ? ships.find((s) => !s.sunk) || ships[p.aim] : ships[p.aim];
    const tof = Math.sqrt(2 * p.pos[1] / G0);
    if (target.pos[2] - p.pos[2] <= V.len(p.vel) * tof) ww2ReleaseBombs(world, p, target, tof);
  }
  for (const p of world.planes) if (p.spec.bomber && p.released && !p.home) { p.homeT = (p.homeT || 0) + dt; if (p.homeT > 6) p.home = true; }
  ww2StepBombs(world, dt);

  // 착륙해 멈추면 재보급·수리
  if (!world.playerOut && me.alive && ww2OnField(me) && V.len(me.vel) < 1) {
    const full = me.spec.guns.every((g, i) => me.ammo[i] === g.ammo * g.pos.length) && me.fuel > me.spec.fuel - 1 && Object.keys(me.hp).every((k) => ww2Health(me, k) === 1)
      && !me.coolantLeak && me.coolant >= 1 && me.leakFixed + me.leakSeal < 0.001 && me.wepLeft > me.spec.engine.wep.limit - 1;
    if (!full) {
      // me.rearmT 는 기본 시간(WW2_FIELD.rearmT) 기준 진행량이라 화면의 진행률이 그대로 맞는다
      me.rearmT = (me.rearmT || 0) + dt * (WW2_FIELD.rearmT / world.rearmT);
      if (me.rearmT >= WW2_FIELD.rearmT) {
        me.ammo = me.spec.guns.map((g) => g.ammo * g.pos.length);
        me.fuel = me.spec.fuel; me.hp = Object.assign({}, me.spec.hp || WW2_FIGHTER_HP);
        me.temp = 80; me.fire = 0; me.coolantLeak = false; me.coolant = 1; me.leakCool = 0; me.leakFixed = 0; me.leakSeal = 0;
        me.wepLeft = me.spec.engine.wep.limit; me.wepOver = 0; me.rearmT = 0; me.damaged = false;
        say('재보급 완료. 탄약 · 연료 · 수리.', 5);
      }
    } else me.rearmT = 0;
  } else me.rearmT = 0;
  // 착륙 판정: 떠 있다가 비행장에 내려야 귀환으로 친다
  if (!me.onGround) world.airborne = true;
  if (world.resolved && world.airborne && me.onGround) world.returning = true;

  // 지상 관제 유도
  world.vectorT -= dt;
  if (!world.resolved && world.vectorT <= 0) {
    world.vectorT = 28;
    const armed = world.planes.filter((p) => p.spec.bomber && p.alive && !p.released && !p.aborted);
    if (armed.length) {
      const c = armed.reduce((s, p) => V.add(s, p.pos), [0, 0, 0]).map((v) => v / armed.length);
      const rel = V.sub(c, me.pos), d = Math.hypot(rel[0], rel[2]);
      if (d > 3500) say(`폭격 편대 ${armed.length}기, 방위 ${String(Math.round((Math.atan2(rel[0], rel[2]) * R2D + 360) % 360)).padStart(3, '0')}, ${(d / 1000).toFixed(0)}km, 고도 ${Math.round(c[1] / 100) * 100}m.`, 5);
    }
  }

  if (!world.resolved) {
    const open = world.planes.some((p) => p.spec.bomber && p.alive && !p.released && !p.aborted);
    if ((!open && !world.bombs.length) || world.t > 900) {
      world.resolved = true; world.resolvedT = world.t; world.airborne = !me.onGround;
      const r = ww2Result(world);
      const loss = targets.length ? `비행장 피해 ${Math.round(r.airfieldDamage * 100)}%` : `선단 손실 ${r.sunk}척`;
      say(`폭격 종료: ${r.grade}. ${loss}, 저지 ${r.stopped}/${r.total}기.`, 7);
      say('비행장에 착륙하면 임무 종료. 일시정지(P) 메뉴에서 바로 끝낼 수도 있다.', 7);
    }
  }
}
