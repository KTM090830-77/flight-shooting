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
// F: 임무의 비행장 (world.field). 없으면 WW2_FIELD
function ww2OnField(p, F) { const f = F || WW2_FIELD; return p.onGround && Math.abs(p.pos[0] - f.x) < f.halfW && Math.abs(p.pos[2] - f.z) < f.halfL; }
// 플레이어가 고를 수 있는 기체: RAF 단발 전투기. 모르는 값이면 Spitfire
function ww2PlayerPlane(key) {
  const s = typeof key === 'string' && Object.prototype.hasOwnProperty.call(WW2_AIRCRAFT, key) ? WW2_AIRCRAFT[key] : null;
  return s && s.side === 'raf' && !s.bomber && !s.attacker ? key : 'spit1';   // 공격기(SBD-3)는 미드웨이 전용이다
}

// 전대 조종사 총원. 경상 · 중상 · 전사한 만큼 임무가 끝날 때 가용 인원이 줄고 (복귀는 campaign.js), 화면(main.js)이 저장한다.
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
  const entry = { mine: plane === world.me, verdict };
  if (plane.wing) entry.wing = plane.wing;   // 증원 편대(Duxford)의 조종사는 우리 전대 인원이 아니다
  world.pilotLog.push(entry);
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
// p.abortHits 가 있으면 그 폭격기만의 문턱이다 (9월 15일의 He 111)
function ww2BomberBeaten(p, world) { const c = (world && ww2MissionCfg(world.mode)) || WW2_BOB0710; return (p.myHits || 0) * c.mateShare + (p.mateHits || 0) >= (p.abortHits || c.abortHits) * c.mateShare; }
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
// ---------- 9월 15일 런던 방공 (Battle of Britain Day) ----------
// 실제: 오전 KG 76 의 Do 17 약 25기가 Battersea 철도를, 오후 Do 17 · He 111 114기가 런던 동부 부두를 쳤다. Bf 109 는 연료가 모자라 런던 외곽에서 돌아갔고
// Duxford 의 12 Group 편대(Big Wing)가 두 번 다 증원했다. 게임은 규모를 줄여 두 차례 공습(파)으로 나눈다.
// 1파가 끝나면(resolved) 비행장에 내려 멈추거나 일시정지 메뉴(ww2NextWave)로 시간을 건너뛰어 2파를 맞는다.
// 좌표: 남쪽(-z)이 해협, 해안은 z 약 9,000. 런던 시가지는 cfg.city 사각형, 템스강은 cfg.river 꺾은선(서→동). 둘 다 화면용이고, 시가지는 도시 피해 판정에도 쓴다
const WW2_BOB0915 = {
  target: 'london', ships: 0, wingmen: 7,
  wingmenKeys: ['hurricane1', 'spit1'],   // 아군기 i 번의 기종 = wingmenKeys[i % 2] (11 Group 은 Hurricane 이 더 많았다)
  patrolZ: 21000, patrolAlt: 5200,
  aimErr: 60, groundAimErr: 60, disruptErr: 140,
  abortHits: 27, mateShare: 5, abortMul: { he111h: 1.3 },   // He 111 은 더 튼튼해 더 맞아야 돌아간다
  field: { x: -6500, z: 25500 }, fieldName: 'Biggin Hill 비행장',
  city: { x: 0, z: 36000, halfW: 7000, halfL: 3000 },
  river: [[-15000, 35300], [-7000, 35900], [-3000, 35350], [-1200, 35750], [800, 36300], [2800, 35850], [4500, 36350], [6200, 35700], [8500, 36200], [15000, 35900]],
  // 지상 목표. wave 번째 파의 폭격기만 겨눈다. 판정은 두 파의 목표를 합친 가중 피해
  groundHp: { rail: 260, viaduct: 220, dock: 320, warehouse: 160 },
  groundWeight: { rail: 2, viaduct: 2, dock: 2, warehouse: 1 },
  targets: [
    { wave: 0, sub: 'rail', name: 'Battersea 철도 교차점', x: -2700, z: 34900, radius: 40 },
    { wave: 0, sub: 'rail', name: 'Clapham 철도 교차점', x: -3300, z: 34300, radius: 40 },
    { wave: 0, sub: 'viaduct', name: 'Battersea 고가교', x: -1900, z: 34650, radius: 30 },
    { wave: 1, sub: 'dock', name: 'Surrey 부두', x: 4100, z: 35750, radius: 45 },
    { wave: 1, sub: 'dock', name: 'West India 부두', x: 5300, z: 36900, radius: 45 },
    { wave: 1, sub: 'warehouse', name: 'Rotherhithe 창고', x: 3500, z: 35400, radius: 30 },
    { wave: 1, sub: 'warehouse', name: 'Millwall 창고', x: 5900, z: 36500, radius: 30 },
  ],
  // 시가지에 떨어지고 어느 목표도 맞히지 못한 폭탄 1발의 도시 피해 (합계는 1 에서 자른다)
  cityPerBomb: 0.015,
  // 접촉(아군기가 적기 engageR 안에 들어오거나 편대가 approachZ 를 넘음)부터 escortFuel 초 뒤 Bf 109 가 돌아가고, duxford.delay 초 뒤 증원이 온다
  engageR: 2000, approachZ: 24000, escortFuel: 150, escortWarn: 30, escortGoneT: 60,
  duxford: { key: 'hurricane1', count: 4, delay: 90, ahead: 6000, above: 600 },
  // 캠페인 손실 감산(campaign.js)의 하한: 파마다 남기는 최소 호위기 · 폭격기
  escortMin: 5, bomberMin: 7,
  // 9기 편대는 Kette 사이를 넓게 벌린다. 07-10 · 08-18 의 간격(150m)으로 붙이면 27정의 총좌 사선이 한 점에 모여 요격기가 거의 전멸하고
  // 플레이어의 사격이 판정을 바꾸지 못한다 (모의전 49회: 승리 이상 사격 6% · 무장 없음 6%)
  formation: { vicX: 450, vicZ: 300, wingX: 120, wingZ: 120 },
  waves: [
    {
      name: '오전 공습', time: '11:00', alt: 4500, speed: 83, startZ: 4000, groundStartZ: -14000, timeLimit: 1200,
      bombers: [{ key: 'do17z', count: 9 }], escorts: [{ key: 'bf109e', count: 8, above: 700 }],
      intro: ['1940년 9월 15일 11시. KG 76 의 Do 17 편대가 Battersea 철도를 노리고 런던으로 온다.', 'Bf 109 는 런던 상공에 오래 머물 연료가 없다. 버티면 호위가 떨어져 나간다.'],
    },
    {
      name: '오후 공습', time: '14:00', alt: 4200, speed: 80, startZ: 4000, groundStartZ: -14000, timeLimit: 1200,
      bombers: [{ key: 'he111h', count: 6 }, { key: 'do17z', count: 3 }], escorts: [{ key: 'bf109e', count: 8, above: 700 }],
      intro: ['14시. He 111 과 Do 17 의 큰 편대가 런던 동부 부두로 온다.', '오전에 잃은 기체와 조종사는 돌아오지 않았다. 남은 전력으로 막아라.'],
    },
  ],
  // 판정(두 파 합산): 목표 가중 피해가 damage 이하이고 저지한 폭격기가 stopped 이상
  // 모의전 49회(아군기 7, 명중률 약 4% 흉내) 기준: 사격 승리 이상 약 6할, 무장 없음 약 4할
  verdict: { great: { damage: 0.2, stopped: 11 }, win: { damage: 0.45, stopped: 8 } },
  // 독일 공세 의지(campaign.js luftwaffe.will)의 감소: 판정별 기본값 + 격추한 폭격기 · 전투기 1기당
  will: { grade: { '대승': 25, '승리': 15, '패배': 5 }, perBomber: 1, perFighter: 0.5 },
  summary: '두 차례 런던을 치는 Do 17 · He 111 편대와 Bf 109 호위',
  intro: [],
};
// 폭격 임무 표. 여기 없는 mode(duel · free)는 연습 비행이다
const WW2_MISSIONS = { bob0710: WW2_BOB0710, bob0818: WW2_BOB0818, bob0915: WW2_BOB0915 };
// 여러 차례 공습(파)이 있는 임무의 지금 파 설정. 한 차례뿐인 임무는 null
function ww2CurWave(world) { const c = ww2MissionCfg(world.mode); return c && c.waves ? c.waves[world.wave] || null : null; }
// 다음 파가 남았는가
function ww2HasNextWave(world) { const c = ww2MissionCfg(world.mode); return !!(c && c.waves && world.wave < c.waves.length - 1); }
// 독일 공세 의지 감소량 (정수). 의지 표가 없는 임무는 0
function ww2WillDrop(cfg, grade, bombersDown, fightersDown) {
  if (!cfg || !cfg.will || !Object.prototype.hasOwnProperty.call(cfg.will.grade, grade)) return 0;
  return Math.round(cfg.will.grade[grade] + (bombersDown || 0) * cfg.will.perBomber + (fightersDown || 0) * cfg.will.perFighter);
}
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
// 런던의 지상 목표 (cfg.targets): 철도 교차점 · 고가교 · 부두 · 창고. 모두 원(radius)이고 wave 번째 파가 겨눈다
function ww2BuildCityTargets(cfg) {
  const hp = Object.assign({}, WW2_GROUND_HP, cfg.groundHp), weight = Object.assign({}, WW2_GROUND_WEIGHT, cfg.groundWeight);
  return cfg.targets.map((t) => ({ kind: 'ground', sub: t.sub, name: t.name, wave: t.wave, pos: [t.x, 0, t.z], radius: t.radius, hp: hp[t.sub], maxHp: hp[t.sub], weight: weight[t.sub], destroyed: false, craters: [] }));
}
function ww2GroundTargets(world) { return world.objectives.filter((o) => o.kind === 'ground'); }
// 비행장 피해 0~1: 1 - Σ(hp/maxHp · weight) / Σweight. 지상 목표가 없으면 0. wave 를 주면 그 파의 목표만 센다
function ww2AirfieldDamage(world, wave) {
  let left = 0, total = 0;
  for (const t of ww2GroundTargets(world)) {
    if (wave != null && t.wave !== wave) continue;
    left += t.hp / t.maxHp * t.weight; total += t.weight;
  }
  return total ? clamp(1 - left / total, 0, 1) : 0;
}
// 시가지 사각형 안인가 (cfg.city 가 없으면 false)
function ww2InCity(cfg, x, z) { const c = cfg && cfg.city; return !!c && Math.abs(x - c.x) <= c.halfW && Math.abs(z - c.z) <= c.halfL; }
// 도시 피해 0~1: 목표를 맞히지 못하고 시가지에 떨어진 폭탄 수 x cityPerBomb. hits 를 주면 그 수로 센다
function ww2CityDamage(world, hits) {
  const cfg = ww2MissionCfg(world.mode);
  return cfg && cfg.city ? clamp((hits == null ? world.cityHits || 0 : hits) * cfg.cityPerBomb, 0, 1) : 0;
}
// 육지에 떨어진 폭탄 1발의 지상 목표 피해. 어느 목표의 피해 범위에라도 들었으면 true
function ww2HitGround(world, x, z, dmgCfg) {
  let near = false;
  for (const t of ww2GroundTargets(world)) {
    const dx = x - t.pos[0], dz = z - t.pos[2];
    // 목표 외곽선까지의 거리 (안쪽이면 0)
    const d = t.sub === 'runway' ? Math.hypot(Math.max(0, Math.abs(dx) - t.halfW), Math.max(0, Math.abs(dz) - t.halfL))
      : Math.max(0, Math.hypot(dx, dz) - t.radius);
    const dmg = d === 0 ? dmgCfg.full : d < dmgCfg.splash ? dmgCfg.partial : 0;
    if (!dmg) continue;
    near = true;
    if (t.craters && d === 0) t.craters.push({ pos: [x, 0, z] });   // 부서진 뒤에도 구덩이는 남는다
    if (t.destroyed) continue;
    t.hp = Math.max(0, t.hp - dmg);
    if (t.hp <= 0) { t.destroyed = true; world.events.push({ text: `${t.name} 파괴!`, dur: 4 }); }
  }
  return near;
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
      const near = ww2HitGround(world, b.pos[0], b.pos[2], dmgCfg);
      if (!near && ww2InCity(cfg, b.pos[0], b.pos[2])) world.cityHits = (world.cityHits || 0) + 1;   // 목표를 빗나가 시가지에 떨어졌다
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
  if (o.mode === 'midway') return ww2MidwayNew(o, seed);   // 미드웨이는 midway.js 가 맡는다 (WW2_MISSIONS 에 없다)
  if (o.mode === 'deck') return ww2DeckNew(o, seed);       // 착함 연습은 deck.js 가 맡는다
  const world = ww2NewWorld(seed);
  Object.assign(world, {
    mode: o.mode || 'duel', skill: o.skill || 'regular', events: [], ships: [], objectives: [], bombs: [], splashes: [], blasts: [], form: null, field: null,
    me: null, playerOut: null, injury: null, chute: null, resolved: false, losses: 0, pilotLog: [], chutes: [], bailT: 0, vectorT: 6,
    assist: { rudder: o.rudder !== false, radiator: o.radiator !== false },
    // 여러 차례 공습: 지금 파 번호, 끝난 파의 요약(ww2WaveSummary), 파가 시작한 시각, 도시 피해 폭탄 수
    wave: 0, waveLog: [], waveT0: 0, cityHits: 0,
  });
  const add = (key, pos, heading, speed, extra) => ww2AddPlane(world, key, pos, heading, speed, extra);
  const say = (text, dur) => world.events.push({ text, dur: dur || 5 });
  const plane = ww2PlayerPlane(o.plane);   // 내 기체 (기본 Spitfire)

  const cfg = ww2MissionCfg(world.mode);
  if (!cfg) {
    world.me = add(plane, [0, 3000, 0], 0, 110, { isPlayer: true, assist: world.assist });
    if (world.mode === 'duel') {
      const foe = add('bf109e', [600, 3250, 3200], Math.PI, 115, { assist: { rudder: true, radiator: true } });
      foe.skill = world.skill;
      say('적 전투기 1기, 정면 약 3km, 고도 3,200m. 교전하라.', 8);
    } else say('자유 비행. 실속과 스핀을 익혀라.', 8);
    say('H 키로 조작 안내를 볼 수 있다.', 5);
    return world;
  }

  // 좌표는 임무의 field(없으면 WW2_FIELD)를 쓰고 이름만 임무마다 다르다
  const F = Object.assign({}, WW2_FIELD, cfg.field, { name: cfg.fieldName });
  world.field = F;
  const camp = o.campaign || {};
  world.practice = camp.practice === true;
  world.groundStart = !!o.ground;
  const wingmen = Number.isFinite(camp.wingmen) ? camp.wingmen : cfg.wingmen;
  // 비행장 피해 0~1 만큼 재보급이 최대 50% 늦어진다
  world.rearmT = F.rearmT * (1 + 0.5 * (Number.isFinite(camp.airfieldDamage) ? clamp(camp.airfieldDamage, 0, 1) : 0));
  world.me = add(plane, ww2PlayerStart(world, cfg, plane), Math.PI, o.ground ? 0 : 110, { isPlayer: true, assist: world.assist });
  if (o.ground) { world.me.onGround = true; world.me.gear = true; world.me.throttle = 0; }   // 아니면 초계 중
  for (let i = 0; i < wingmen; i++) {
    const key = cfg.wingmenKeys ? cfg.wingmenKeys[i % cfg.wingmenKeys.length] : 'spit1';
    const p = add(key, ww2WingmanStart(cfg, i), Math.PI, 110, { assist: { rudder: true, radiator: true } });
    p.skill = 'regular';
  }
  if (cfg.waves) {   // 여러 차례 공습: 지상 목표를 모두 만들고 첫 파를 띄운다
    world.objectives.push(...ww2BuildCityTargets(cfg));
    world.enemyCut = { escorts: ww2CutCount(camp.escortCut), bombers: ww2CutCount(camp.bomberCut) };
    for (const p of world.planes) { p.ground = ww2Ground; p.rand = world.rand; }
    ww2SpawnWave(world);
    say(o.ground ? '스크램블! Space 로 출력을 올리고 85노트를 넘기면 S 로 이륙.' : 'H 키로 조작 안내를 볼 수 있다.', 5);
    return world;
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

// 캠페인이 넘긴 감산 수: 0 이상의 정수만 받는다
function ww2CutCount(v) { return Number.isInteger(v) && v > 0 ? Math.min(v, 99) : 0; }
// 기체 하나를 world.planes 끝에 더한다. slot 은 world.planes 안의 자리 번호다
function ww2AddPlane(world, key, pos, heading, speed, extra) {
  const p = ww2NewPlane(key, pos, heading, speed, extra);
  p.slot = world.planes.length;
  world.planes.push(p);
  return p;
}
// 내 기체의 출발 자리: 지상 출격이면 비행장 북쪽 끝(남쪽을 봄), 아니면 초계 자리
function ww2PlayerStart(world, cfg, key) {
  const F = world.field;
  return world.groundStart ? [F.x, WW2_AIRCRAFT[key].gearH, F.z + 600] : [0, cfg.patrolAlt, cfg.patrolZ];
}
// 아군기 i 번의 초계 자리 (좌우로 번갈아 한 줄씩 뒤로)
function ww2WingmanStart(cfg, i) {
  const side = i % 2 ? 1 : -1, row = Math.floor(i / 2) + 1;
  return [side * 90 * row, cfg.patrolAlt + 40 * i, cfg.patrolZ + 80 * row];
}
// 두 기체가 같은 탄띠(WW2_BELTS)를 쓰는 기총을 달았는가 (Spitfire · Hurricane 의 .303)
function ww2SharesBelt(a, b) { return a.spec.guns.some((g) => g.belt) && b.spec.guns.some((g) => g.belt); }

// ---------- 여러 차례 공습 (파) ----------
// groups [{ key, count }] 에서 n 기를 뒤 기종부터 뺀다. 합계가 min 아래로는 줄지 않는다. 새 배열을 돌려준다
function ww2TrimGroups(groups, n, min) {
  const out = groups.map((g) => Object.assign({}, g));
  const total = out.reduce((s, g) => s + g.count, 0);
  let drop = Math.max(0, Math.min(n, total - Math.min(min, total)));
  for (let k = out.length - 1; k >= 0 && drop > 0; k--) { const d = Math.min(drop, out[k].count); out[k].count -= d; drop -= d; }
  return out;
}
// 지금 파(world.wave)의 폭격 편대와 호위기를 띄운다. 캠페인 손실 감산(world.enemyCut)은 하한(escortMin · bomberMin)까지만 줄인다
function ww2SpawnWave(world) {
  const cfg = ww2MissionCfg(world.mode), w = cfg.waves[world.wave], cut = world.enemyCut || { escorts: 0, bombers: 0 };
  const targets = ww2GroundTargets(world).filter((t) => t.wave === world.wave);
  const x0 = targets.length ? targets.reduce((s, t) => s + t.pos[0], 0) / targets.length : 0;   // 편대는 목표들의 가운데 위로 온다
  const z0 = world.groundStart ? w.groundStartZ : w.startZ;
  world.form = { pos: [x0, w.alt, z0], speed: w.speed };
  const keys = [];
  for (const g of ww2TrimGroups(w.bombers, cut.bombers, cfg.bomberMin)) for (let n = 0; n < g.count; n++) keys.push(g.key);
  // 3기 편대(Kette) 배치 (m): vicX 편대 사이 가로 간격, vicZ 뒤로 물러나는 간격, wingX · wingZ 편대 안 좌우 · 뒤 간격
  const fm = Object.assign({ vicX: 150, vicZ: 130, wingX: 45, wingZ: 50 }, cfg.formation);
  const added = [], vics = Math.ceil(keys.length / 3);
  keys.forEach((key, i) => {
    const vic = Math.floor(i / 3), n = i % 3;
    const offset = [(vic - (vics - 1) / 2) * fm.vicX + (n === 1 ? -fm.wingX : n === 2 ? fm.wingX : 0), vic * 30, -vic * fm.vicZ - (n ? fm.wingZ : 0)];
    const p = ww2AddPlane(world, key, V.add(world.form.pos, offset), 0, w.speed, { assist: { rudder: true, radiator: true } });
    p.offset = offset; p.throttle = 0.6; p.released = false; p.aborted = false; p.home = false; p.aim = 0; p.wave = world.wave;
    const mul = cfg.abortMul && cfg.abortMul[key];
    if (mul) p.abortHits = Math.round(cfg.abortHits * mul);
    added.push(p);
  });
  let i = 0;   // 기종이 바뀌어도 자리 번호는 이어진다
  for (const e of ww2TrimGroups(w.escorts, cut.escorts, cfg.escortMin)) for (let n = 0; n < e.count; n++, i++) {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), above = e.above == null ? 700 : e.above;
    const p = ww2AddPlane(world, e.key, [x0 + side * (300 + 120 * row), w.alt + above + 80 * row, z0 - 300 - 200 * row], 0, 115, { assist: { rudder: true, radiator: true } });
    p.skill = world.skill; p.station = [side * 350, above - 100 + 80 * row, 200 * (row - 1)]; p.wave = world.wave;
    added.push(p);
  }
  for (const p of added) { p.ground = ww2Ground; p.rand = world.rand; }
  // 파마다 새로 세는 것: 접촉 시각(호위기 연료 · 증원의 기준), 호위기 귀환, Duxford 증원, 이 파가 시작할 때의 도시 피해 폭탄 수
  Object.assign(world, { waveT0: world.t, contactT: null, escortWarned: false, escortHome: false, duxfordIn: false, waveCity0: world.cityHits });
  for (const text of w.intro) world.events.push({ text, dur: 6 });
}
// 지금 world.planes 에 있는 기체로 센 이번 파의 전과
function ww2WaveTally(world) {
  const bombers = world.planes.filter((p) => p.spec.bomber);
  const down = (f) => world.planes.filter((p) => f(p) && !p.alive).length;
  return {
    total: bombers.length, stopped: bombers.filter((b) => !b.released && (b.aborted || !b.alive)).length,
    bombersDown: down((p) => p.spec.bomber), fightersDown: down((p) => p.side === 'lw' && !p.spec.bomber),
    rafLost: down((p) => p.side === 'raf'), kills: world.planes.filter((p) => p.side === 'lw' && !p.alive && p.byPlayer).length,
  };
}
// 한 파의 요약 (결과 화면용). 목표 피해는 그 파의 목표만, 도시 피해는 그 파에 떨어진 폭탄만 센다
function ww2WaveSummary(world) {
  const w = ww2CurWave(world);
  return Object.assign({
    wave: world.wave, name: w.name, time: w.time,
    targetDamage: ww2AirfieldDamage(world, world.wave), cityDamage: ww2CityDamage(world, world.cityHits - world.waveCity0),
    escortsHome: !!world.escortHome, duxford: !!world.duxfordIn,
  }, ww2WaveTally(world));
}
// 다음 파로 넘어갈 수 있는가: 지금 파가 끝났고(resolved), 기체를 잃은 채 탈출을 기다리는 중이 아니다
function ww2CanNextWave(world) {
  return ww2HasNextWave(world) && !!world.resolved && !world.over && !!(world.me.alive || world.playerOut);
}
// 다음 파로 넘어간다 (시간을 건너뛴다). 넘어가면 true.
// 살아남은 아군기는 같은 기종 · 조종사 · 탄띠의 새 기체로 바꿔 수리 · 재보급한다. 잃은 기체와 조종사는 돌아오지 않는다.
// 이전 파의 독일기 · 탄 · 폭탄은 지우고, 옛 기체 객체는 모두 gone 으로 둔다 (남은 참조가 사라진 기체로 보이게).
// 지상 목표 피해 · 도시 피해 폭탄 수 · 조종사 기록 · 끝난 파의 전과(waveLog)는 이어진다.
// 내 기체가 없으면(탈출 · 남은 기체 없음 · 모의전) 살아남은 아군기 하나를 넘겨받고, 그것도 없으면 playerOut 'none' (모의전은 'sim' 그대로)
function ww2NextWave(world) {
  if (!ww2CanNextWave(world)) return false;
  const cfg = ww2MissionCfg(world.mode), prev = ww2CurWave(world);
  for (const p of world.planes) {   // 아직 판정하지 않은 아군 조종사
    if (p.side !== 'raf' || p.alive || p.pilotOutcome) continue;
    if (p === world.me) ww2PilotOutcome(world, p, '전사');
    else ww2AiBail(world, p);
  }
  world.waveLog.push(ww2WaveSummary(world));
  const keep = world.planes.filter((p) => p.side === 'raf' && p.alive && !p.gone);
  for (const p of world.planes) p.gone = true;
  world.planes = [];
  const wasMe = world.me, out = world.playerOut;
  let src = keep.includes(wasMe) ? wasMe : null;
  const takeover = !src && keep.length > 0;
  if (takeover) src = keep[Math.floor(world.rand() * keep.length) % keep.length];
  let i = 0;
  for (const p of keep) {
    const mine = p === src, ground = mine && world.groundStart;
    const belt = takeover && mine && ww2SharesBelt(p, wasMe) ? wasMe.belt : p.belt;   // 넘겨받아도 고른 탄띠를 이어 쓴다
    const np = ww2AddPlane(world, p.key, mine ? ww2PlayerStart(world, cfg, p.key) : ww2WingmanStart(cfg, i++), Math.PI, ground ? 0 : 110,
      { isPlayer: mine, assist: mine ? world.assist : p.assist, belt });
    if (ground) { np.onGround = true; np.gear = true; np.throttle = 0; }
    np.skill = p.skill; np.wing = p.wing; np.fired = p.fired; np.hits = p.hits;
    if (belt === p.belt) np.beltPos = p.beltPos.map((x) => x.slice());
    np.ground = ww2Ground; np.rand = world.rand;
    if (mine) world.me = np;
  }
  if (takeover) {
    wasMe.isPlayer = false;
    world.playerOut = out === 'sim' ? 'sim' : null;
    world.events.push({ text: '다른 아군기의 조종석이다. 임무를 계속하라.', dur: 6 });
  } else if (!src) {
    world.playerOut = out === 'sim' ? 'sim' : 'none';
    world.events.push({ text: '남은 아군기가 없다.', dur: 6 });
  }
  Object.assign(world, { bullets: [], bombs: [], splashes: [], blasts: [], hitFx: [], chutes: [], chute: null, bailT: 0 });
  Object.assign(world, { resolved: false, resolvedT: null, returning: false, airborne: world.me.alive && !world.me.onGround, vectorT: 6 });
  world.wave++;
  world.events.push({ text: `${prev.name} 종료. 재보급을 마치고 ${ww2CurWave(world).time} 까지 시간이 흘렀다.`, dur: 6 });
  ww2SpawnWave(world);
  return true;
}

// 남은 아군기 중 무작위 한 대를 넘겨받는다. 위치·손상·탄약·연료는 그대로다
function ww2TakeOver(world) {
  const list = world.planes.filter((p) => p.side === 'raf' && p !== world.me && p.alive && !p.gone);
  if (!list.length) { world.playerOut = 'none'; world.events.push({ text: '남은 아군기가 없다.', dur: 6 }); return false; }
  const p = list[Math.floor(world.rand() * list.length) % list.length];
  world.me.isPlayer = false;
  p.isPlayer = true; p.assist = world.assist; p.ai = null; p.target = null; p.wep = false;
  p.ctrl = { pitch: 0, roll: 0, yaw: 0 };
  if (ww2SharesBelt(p, world.me)) p.belt = world.me.belt;   // 탄띠를 쓰는 기총이면 고른 탄띠를 이어 쓴다
  world.me = p;
  world.events.push({ text: '다른 아군기의 조종석이다. 임무를 계속하라.', dur: 6 });
  return true;
}

// 낙하산 탈출. 성공하면 true
function ww2Bail(world) {
  if (world.mode === 'midway') return ww2MidwayBail(world);   // 태평양: 바다에 내린다 (영국 해안 판정 없음)
  const me = world.me;
  if (world.mode === 'deck' || world.playerOut || me.onGround || me.hp.pilot <= 0 || me.pos[1] <= 1.5) return false;   // 착함 연습에는 탈출이 없다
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
  const away = { '경상': ' (1개 임무 결장)', '중상': ' (2개 임무 결장)' };
  const lost = (ww2MissionCfg(world.mode) && !world.practice && away[world.injury]) || '';
  world.events.push({ text: `탈출 성공. ${world.chute.sea ? '해상에서 구조정이 수색 중.' : '영국 땅에 내렸다.'} 상태: ${world.injury}${lost}`, dur: 4 });
  return true;
}// 여러 차례 공습 임무의 판정: 끝난 파(waveLog)와 지금 파를 합친 저지 수와 목표 가중 피해(두 파의 목표 전부).
// 07-10 · 08-18 의 결과 필드에 더해 targetDamage · cityDamage · willDrop · wave · waveCount · waves(파별 요약)와 지상 목표 필드를 싣는다.
// 조종사 수(light · serious · dead · casualties · matePilots)는 우리 전대만 센다. 증원 편대의 손실은 duxfordLost
function ww2WaveResult(world, cfg) {
  const waves = world.waveLog.concat([ww2WaveSummary(world)]);   // 끝난 파 + 지금 파
  const sum = (k) => waves.reduce((s, w) => s + w[k], 0);
  const stopped = sum('stopped'), targets = ww2GroundTargets(world), damage = ww2AirfieldDamage(world), v = cfg.verdict;
  const meets = (c) => damage <= c.damage && stopped >= c.stopped;
  const grade = meets(v.great) ? '대승' : meets(v.win) ? '승리' : '패배';
  const bombersDown = sum('bombersDown'), fightersDown = sum('fightersDown');
  const ours = world.pilotLog.filter((x) => x.mine || !x.wing);
  const count = (verdict) => ours.filter((x) => x.verdict === verdict).length;
  const light = count('경상'), serious = count('중상'), dead = count('전사');
  return {
    missionId: world.mode, grade, sunk: 0, stopped, total: sum('total'), ships: 0,
    bombersDown, fightersDown, rafLost: sum('rafLost'), kills: sum('kills'),
    nextWingmen: grade === '대승' ? 1 : grade === '승리' ? 0 : -1,
    injury: world.injury, light, serious, dead, casualties: light + serious + dead,
    myPilots: ours.filter((x) => x.mine).map((x) => x.verdict),
    matePilots: ['전사', '중상', '경상', '무사'].map((k) => [k, ours.filter((x) => !x.mine && x.verdict === k).length]).filter((x) => x[1]),
    duxfordLost: world.pilotLog.filter((x) => x.wing && !x.mine).length,
    groundHp: targets.reduce((s, t) => s + t.hp, 0) / targets.reduce((s, t) => s + t.maxHp, 0),
    groundDestroyed: targets.filter((t) => t.destroyed).length, groundTotal: targets.length,
    targetDamage: damage, cityDamage: ww2CityDamage(world), willDrop: ww2WillDrop(cfg, grade, bombersDown, fightersDown),
    wave: world.wave, waveCount: cfg.waves.length, waves,
  };
}
// 판정: 폭격을 얼마나 막았는가
function ww2Result(world) {
  if (world.mode === 'midway') return world.result || ww2MidwayResult(world);
  const waveCfg = ww2MissionCfg(world.mode);
  if (waveCfg && waveCfg.waves) return ww2WaveResult(world, waveCfg);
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
  const count = (v) => world.pilotLog.filter((x) => x.verdict === v).length;
  const light = count('경상'), serious = count('중상'), dead = count('전사');
  return Object.assign({
    missionId: world.mode, grade, sunk, stopped, total: bombers.length, ships: world.ships.length,
    bombersDown: down((p) => p.spec.bomber), fightersDown: down((p) => p.side === 'lw' && !p.spec.bomber),
    rafLost: down((p) => p.side === 'raf'), kills: world.planes.filter((p) => p.side === 'lw' && !p.alive && p.byPlayer).length,
    nextWingmen: grade === '대승' ? 1 : grade === '승리' ? 0 : -1,
    injury: world.injury, light, serious, dead, casualties: light + serious + dead,   // casualties: 가용 인원에서 빠지는 수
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
  world.result = { missionId: world.mode, grade: '패배', forfeit: true, casualties: 0, light: 0, serious: 0, dead: 0, sunk: 0, stopped: 0 };
}
// 플레이어가 임무를 끝내겠다고 할 때 (폭격이 끝난 뒤에만)
// 다음 파가 남은 임무는 마지막 파에서만 끝낼 수 있다 (그 전에는 ww2NextWave)
function ww2RequestEnd(world) {
  if (ww2MissionCfg(world.mode) && world.resolved && !ww2HasNextWave(world)) ww2End(world, '임무 종료 — ' + ww2Result(world).grade);
}

function ww2MissionStep(world, dt, playerFire) {
  if (world.mode === 'midway') { ww2MidwayStep(world, dt, playerFire); return; }
  if (world.mode === 'deck') { ww2DeckMissionStep(world, dt); return; }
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
          // homeBound: 연료가 모자라 먼저 돌아가는 호위기 (9월 15일)
          const goHome = p.side === 'lw' && (p.homeBound || (world.resolved && world.t - world.resolvedT > 25));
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
    } else if (world.resolved && ww2HasNextWave(world)) {
      // 다음 파가 남았다: 조종석이 없으면(탈출 중 제외) 바로, 착륙해 멈추면 넘어간다.
      // 비행장 밖에 불시착해 다시 뜰 수 없을 때(엔진 정지 · 연료 없음)도 넘어간다. 지상에서는 탈출도 할 수 없어 임무가 멈춘다
      const stranded = me.alive && me.onGround && V.len(me.vel) < 1 && !ww2OnField(me, world.field) && (ww2EngineFactor(me) <= 0 || me.fuel <= 0);
      if ((world.playerOut && world.playerOut !== 'bailed') || stranded || (world.returning && ww2OnField(me, world.field) && V.len(me.vel) < 2)) ww2NextWave(world);
    } else if (world.resolved) {
      const grade = ww2Result(world).grade;
      if (world.playerOut && world.playerOut !== 'bailed') ww2End(world, '임무 종료 — ' + grade);
      else if (world.returning && ww2OnField(me, world.field) && V.len(me.vel) < 2) ww2End(world, '귀환 — ' + grade);
    }
  }
  if (world.over) world.overT += dt;
}

// 여러 차례 공습의 파마다 규칙: 접촉 시각, Bf 109 의 연료 한계(먼저 귀환), Duxford 증원(파마다 한 번)
// 접촉: 아군 · 독일기가 cfg.engageR 안에 처음 들어오거나(0.5초마다 확인) 폭격 편대가 cfg.approachZ 를 넘은 때
function ww2StepWaveRules(world, dt) {
  const cfg = ww2MissionCfg(world.mode), say = (text, dur) => world.events.push({ text, dur: dur || 5 });
  // 먼저 돌아간 호위기는 escortGoneT 초 뒤 전장에서 빠진다 (격추로 세지 않는다)
  for (const p of world.planes) if (p.homeBound && !p.gone && world.t - p.homeT > cfg.escortGoneT) p.gone = true;
  if (world.contactT == null) {
    world.contactCheckT = (world.contactCheckT || 0) - dt;
    if (world.form.pos[2] >= cfg.approachZ) world.contactT = world.t;
    else if (world.contactCheckT <= 0) {
      world.contactCheckT = 0.5;
      const r2 = cfg.engageR * cfg.engageR;
      for (const a of world.planes) {
        if (a.side !== 'raf' || !a.alive || a.gone) continue;
        if (world.planes.some((b) => b.side === 'lw' && b.alive && !b.gone && (a.pos[0] - b.pos[0]) ** 2 + (a.pos[1] - b.pos[1]) ** 2 + (a.pos[2] - b.pos[2]) ** 2 < r2)) { world.contactT = world.t; break; }
      }
    }
  }
  if (world.contactT == null || world.resolved) return;
  const since = world.t - world.contactT;
  if (!world.escortWarned && since >= cfg.escortFuel - cfg.escortWarn) {
    world.escortWarned = true;
    if (world.planes.some((p) => p.side === 'lw' && !p.spec.bomber && p.alive && !p.gone)) say('Bf 109 호위기의 연료가 바닥나고 있다. 조금만 버텨라.', 4);
  }
  if (!world.escortHome && since >= cfg.escortFuel) {
    world.escortHome = true;
    let n = 0;
    for (const p of world.planes) if (p.side === 'lw' && !p.spec.bomber && p.alive && !p.gone) { p.homeBound = true; p.homeT = world.t; p.target = null; n++; }
    if (n) say(`Bf 109 ${n}기가 연료가 모자라 돌아간다. 폭격기가 무방비다!`, 5);
  }
  if (!world.duxfordIn && since >= cfg.duxford.delay) {
    const d = cfg.duxford, f = world.form.pos;
    for (let k = 0; k < d.count; k++) {   // 편대 앞(북쪽) 위에서 남쪽으로 마주 온다
      const side = k % 2 ? 1 : -1, row = Math.floor(k / 2);
      const p = ww2AddPlane(world, d.key, [f[0] + side * (60 + 90 * row), f[1] + d.above + 30 * k, f[2] + d.ahead + 80 * row], Math.PI, 110, { assist: { rudder: true, radiator: true } });
      p.skill = 'regular'; p.wing = 'duxford'; p.ground = ww2Ground; p.rand = world.rand;
    }
    world.duxfordIn = true;
    say(`Duxford 편대 도착! ${WW2_AIRCRAFT[d.key].name.replace(/ Mk \w+$/, '')} ${d.count}기가 북쪽에서 폭격 편대로 뛰어든다.`, 5);
  }
}

function ww2StepBob(world, dt) {
  const cfg = ww2MissionCfg(world.mode), me = world.me;
  const say = (text, dur) => world.events.push({ text, dur: dur || 5 });
  const wave = ww2CurWave(world);
  // 여러 차례 공습이면 이번 파의 목표만 겨눈다
  const ships = world.objectives.filter((o) => o.kind === 'ship'), targets = wave ? ww2GroundTargets(world).filter((t) => t.wave === world.wave) : ww2GroundTargets(world);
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
      say(`${p.spec.name.replace(/ [A-Z]-\d+$/, '')} 1기가 폭탄을 버리고 이탈한다.`, 3);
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

  if (wave) ww2StepWaveRules(world, dt);

  // 착륙해 멈추면 재보급·수리
  if (!world.playerOut && me.alive && ww2OnField(me, world.field) && V.len(me.vel) < 1) {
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
    // 제한 시간은 파가 시작한 때부터 센다 (한 차례뿐인 임무는 waveT0 = 0, 900초)
    if ((!open && !world.bombs.length) || world.t - world.waveT0 > (wave ? wave.timeLimit : 900)) {
      world.resolved = true; world.resolvedT = world.t; world.airborne = !me.onGround;
      const r = ww2Result(world);
      if (wave) {
        const s = r.waves[r.waves.length - 1];
        say(`${wave.name} 종료: 목표 피해 ${Math.round(s.targetDamage * 100)}%, 시가지 피해 ${Math.round(s.cityDamage * 100)}%, 저지 ${s.stopped}/${s.total}기.`, 7);
        say(ww2HasNextWave(world) ? '비행장에 착륙해 멈추거나 일시정지(P) 메뉴에서 다음 공습으로 넘어간다.' : `두 차례 공습 판정: ${r.grade}. 비행장에 착륙하면 임무 종료. 일시정지(P) 메뉴에서 바로 끝낼 수도 있다.`, 7);
      } else {
        const loss = targets.length ? `비행장 피해 ${Math.round(r.airfieldDamage * 100)}%` : `선단 손실 ${r.sunk}척`;
        say(`폭격 종료: ${r.grade}. ${loss}, 저지 ${r.stopped}/${r.total}기.`, 7);
        say('비행장에 착륙하면 임무 종료. 일시정지(P) 메뉴에서 바로 끝낼 수도 있다.', 7);
      }
    }
  }
}
