// [ww2/campaign.js] 영국 본토 항공전 캠페인: 전황 수치, 다음 임무 조건, 결과 반영. DOM·저장소 비의존.
// mission.js 뒤에 로드한다. 저장과 불러오기는 호출자가 하고, 불러온 값은 ww2CampSanitize 를 거친다.
// 부상은 전황 수치에만 반영한다. 조종사 개인 기록 없이 (복귀하는 임무 step, 인원 수) 만 남긴다.

// ---------- 임무 ----------
// 임무는 순서대로 진행한다. effects 는 판정별 비행장 피해 증감 (격추 수는 임무 결과에서 따로 반영한다)
// 마지막 교전(10월 말)은 아직 없어 세 임무 뒤에는 "현재 단계 종료"다
const WW2_CAMPAIGN_ORDER = ['bob0710', 'bob0818', 'bob0915'];
const WW2_CAMPAIGN_MISSIONS = {
  bob0710: {
    date: '1940-07-10', title: '해협 선단 방어',
    effects: {
      '대승': { airfield: -0.1 },
      '승리': { airfield: 0.05 },
      '패배': { airfield: 0.2 },
    },
  },
  // 비행장이 직접 맞는 임무라 비행장 피해의 증감이 더 크다 (임시 설계값)
  bob0818: {
    date: '1940-08-18', title: 'Kenley 비행장 방공',
    effects: {
      '대승': { airfield: -0.15 },
      '승리': { airfield: 0.15 },
      '패배': { airfield: 0.4 },
    },
  },
  // 런던이 맞는 임무라 비행장은 숨을 돌린다 (임시 설계값). 도시 피해는 결과의 cityDamage, 공세 의지는 결과의 willDrop(mission.js ww2WillDrop) 만큼.
  // 조종사가 없어 포기하면 런던이 무방비로 맞는다: 도시 피해 forfeitCity, 의지는 줄지 않는다.
  // lossCut: 앞 임무들의 독일군 누적 손실(luftwaffe.losses)이 losses 이상이면 파마다 호위기 escorts · 폭격기 bombers 기를 뺀다
  // (가장 큰 단계 하나만. 하한은 mission.js 의 escortMin · bomberMin)
  bob0915: {
    date: '1940-09-15', title: '런던 방공',
    effects: {
      '대승': { airfield: -0.1 },
      '승리': { airfield: -0.05 },
      '패배': { airfield: 0.05 },
    },
    forfeitCity: 0.5,
    // 문턱: 07-10 · 08-18 모의전(각 49회, 사격 · 무장 없음)의 손실 합 분포. 합의 중앙값 3, 4 이상 35~42%, 5 이상 16~20%, 6 이상 5~7%
    lossCut: [{ losses: 4, escorts: 1, bombers: 0 }, { losses: 5, escorts: 2, bombers: 0 }, { losses: 6, escorts: 3, bombers: 1 }],
  },
};

// ---------- 보충과 복귀 ----------
// 다음 임무의 아군기(내 기체 제외)는 직전 판정에 따라 채운다. 남은 기체와 손실 수는 이어지지 않는다. 포기는 패배다
const WW2_CAMPAIGN_SUPPLY = { '대승': 7, '승리': 6, '패배': 5 };
// 임무 index k 에서 다친 조종사는 step 이 k + WAIT 가 될 때 돌아온다 (경상은 1개, 중상은 2개 임무 결장)
const WW2_CAMPAIGN_WAIT = { light: 2, serious: 3 };

// ---------- 전황 항목 ----------
// 항목을 늘릴 때는 여기에 한 줄을 더한다. 초기화와 보정이 이 표를 따른다.
// init 은 함수다: mission.js 의 값을 호출 시점에 읽는다. 처음 RAF 기체는 내 기체 1대 + 아군기
const WW2_CAMPAIGN_FIELDS = [
  { group: 'raf', key: 'fighters', init: () => WW2_BOB0710.wingmen + 1, min: 0, max: 999, int: true },
  { group: 'raf', key: 'pilots', init: () => WW2_PILOTS, min: 0, max: () => WW2_PILOTS, int: true },
  { group: 'airfield', key: 'damage', init: () => 0, min: 0, max: 1 },
  { group: 'luftwaffe', key: 'losses', init: () => 0, min: 0, max: 99999, int: true },
  // 9월 15일부터: 런던 시가지 피해 0~1, 독일 공세 의지 0~100. v2 저장에 없으면 초기값으로 채운다 (버전은 그대로 v2)
  { group: 'city', key: 'damage', init: () => 0, min: 0, max: 1 },
  { group: 'luftwaffe', key: 'will', init: () => 100, min: 0, max: 100, int: true },
];
// 함께 뜨는 아군기의 하한
const WW2_CAMPAIGN_MIN_WINGMEN = 2;

function ww2CampNew() {
  const state = { v: 2, step: 0, done: [], history: [] };
  for (const f of WW2_CAMPAIGN_FIELDS) {
    if (!state[f.group]) state[f.group] = {};
    state[f.group][f.key] = f.init();
  }
  // 복귀 대기: { back: 돌아오는 step, light: 경상 인원, serious: 중상 인원 }, back 오름차순
  state.raf.away = [];
  return state;
}

// 숫자가 아니거나 NaN·무한대면 fallback, 그 밖에는 범위 안으로 맞춘다
function ww2CampNum(v, fallback, min, max, int) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  const c = Math.min(max, Math.max(min, v));
  return int ? Math.floor(c) : c;
}

function ww2CampHistoryEntry(id, src) {
  const n = (v) => ww2CampNum(v, 0, 0, 99999, true);
  return {
    id, grade: src.grade, forfeit: src.forfeit === true,
    sunk: n(src.sunk), stopped: n(src.stopped),
    // casualties 는 가용 인원에서 빠진 수 (경상 + 중상 + 전사). v1 기록에는 구분이 없어 0 이다
    casualties: n(src.casualties), light: n(src.light), serious: n(src.serious), dead: n(src.dead),
    rafLost: n(src.rafLost), bombersDown: n(src.bombersDown), fightersDown: n(src.fightersDown),
  };
}

function ww2CampKnownGrade(id, grade) {
  return WW2_CAMPAIGN_ORDER.includes(id) && Object.keys(WW2_CAMPAIGN_MISSIONS[id].effects).includes(grade);
}

// 때가 된 복귀 대기는 가용 인원으로 돌리고, 가용 + 대기가 총원을 넘지 않게 state.raf 를 맞춘다
function ww2CampSettleAway(state, list) {
  const count = (v) => ww2CampNum(v, 0, 0, WW2_PILOTS, true);
  const groups = [];
  for (const a of Array.isArray(list) ? list : []) {
    if (!a || typeof a !== 'object' || !Number.isInteger(a.back) || a.back < 0) continue;
    // 지금 step 에서 생길 수 있는 가장 늦은 복귀보다 뒤인 값은 당긴다
    const back = Math.min(a.back, state.step + WW2_CAMPAIGN_WAIT.serious);
    let g = groups.find((x) => x.back === back);
    if (!g) groups.push(g = { back, light: 0, serious: 0 });
    g.light += count(a.light);
    g.serious += count(a.serious);
  }
  groups.sort((a, b) => a.back - b.back);
  for (const g of groups) if (g.back <= state.step) state.raf.pilots = Math.min(WW2_PILOTS, state.raf.pilots + g.light + g.serious);
  let room = WW2_PILOTS - state.raf.pilots;
  state.raf.away = [];
  for (const g of groups) {
    if (g.back <= state.step) continue;
    const serious = Math.min(g.serious, room);
    const light = Math.min(g.light, room - serious);
    room -= serious + light;
    if (serious + light > 0) state.raf.away.push({ back: g.back, light, serious });
  }
}

// 저장 데이터를 보정해 새 객체로 돌려준다. 원본은 바꾸지 않는다
function ww2CampSanitize(obj) {
  const state = ww2CampNew();
  if (!obj || typeof obj !== 'object') return state;
  for (const f of WW2_CAMPAIGN_FIELDS) {
    const group = obj[f.group];
    if (!group || typeof group !== 'object') continue;
    const max = typeof f.max === 'function' ? f.max() : f.max;
    state[f.group][f.key] = ww2CampNum(group[f.key], state[f.group][f.key], f.min, max, f.int);
  }
  // 임무는 순서대로 진행하므로 step 과 done 중 더 앞선 쪽에 맞춘다
  const len = WW2_CAMPAIGN_ORDER.length;
  let step = Number.isInteger(obj.step) && obj.step >= 0 && obj.step <= len ? obj.step : 0;
  if (Array.isArray(obj.done)) {
    let n = 0;
    while (n < len && obj.done.includes(WW2_CAMPAIGN_ORDER[n])) n++;
    step = Math.max(step, n);
  }
  state.step = step;
  state.done = WW2_CAMPAIGN_ORDER.slice(0, step);
  if (Array.isArray(obj.history)) {
    state.history = obj.history
      .filter((h) => h && typeof h === 'object' && ww2CampKnownGrade(h.id, h.grade))
      .map((h) => ww2CampHistoryEntry(h.id, h));
  }
  ww2CampSettleAway(state, obj.raf && typeof obj.raf === 'object' ? obj.raf.away : null);
  // v2 전의 저장은 아군기가 옛 증감 규칙의 값이라 마지막 판정으로 다시 채운다
  const last = state.history[state.history.length - 1];
  if (obj.v !== 2 && last) state.raf.fighters = WW2_CAMPAIGN_SUPPLY[last.forfeit ? '패배' : last.grade] + 1;
  return state;
}

function ww2CampFinished(state) { return ww2CampSanitize(state).step >= WW2_CAMPAIGN_ORDER.length; }

// 화면용 복귀 대기 요약. 대기 인원이 없으면 빈 문자열
function ww2CampAwayText(state) {
  const away = ww2CampSanitize(state).raf.away;
  const parts = [['경상', 'light'], ['중상', 'serious']]
    .map(([name, k]) => [name, away.reduce((sum, a) => sum + a[k], 0)])
    .filter((x) => x[1]).map(([name, n]) => `${name} ${n}`);
  return parts.length ? `${parts.join(' · ')} 복귀 대기` : '';
}

// 다음 임무에 적용할 조건. 모든 임무를 마쳤으면 missionId · date · title 은 null
function ww2CampBriefing(state) {
  const s = ww2CampSanitize(state);
  const id = WW2_CAMPAIGN_ORDER[s.step] || null;
  const mission = id ? WW2_CAMPAIGN_MISSIONS[id] : null;
  // 상한은 그 임무의 편성. 캠페인이 끝났으면 첫 임무의 값
  const cap = (ww2MissionCfg(id) || WW2_BOB0710).wingmen;
  const wingmen = Math.min(cap, Math.max(WW2_CAMPAIGN_MIN_WINGMEN, s.raf.fighters - 1));
  const damage = s.airfield.damage;
  const cut = ww2CampLossCut(id, s.luftwaffe.losses);
  const notes = [];
  if (!mission) notes.push('등록된 임무를 모두 마쳤다.');
  else {
    notes.push(`RAF 가용 전투기 ${s.raf.fighters}대, 함께 뜨는 아군기 ${wingmen}대.`);
    notes.push(`전대 조종사 ${s.raf.pilots} / ${WW2_PILOTS}명.`);
    const away = ww2CampAwayText(s);
    if (away) notes.push(`${away}.`);
    if (s.raf.pilots <= 0) notes.push('출격할 조종사가 없다. 이번 임무는 자동 패배하고 그 뒤에 충원된다.');
    if (damage > 0) notes.push(`비행장 피해 ${Math.round(damage * 100)}%.`);
    if (cut.escorts || cut.bombers) notes.push(`독일군 누적 손실 ${s.luftwaffe.losses}기: 공습마다 호위기 ${cut.escorts}기${cut.bombers ? ` · 폭격기 ${cut.bombers}기` : ''}가 줄었다.`);
  }
  // escortCut · bomberCut: 파마다 빼는 독일기 수 (mission.js ww2SpawnWave 가 하한까지만 뺀다). 손실 감산이 없는 임무는 0
  return {
    missionId: id, date: mission ? mission.date : null, title: mission ? mission.title : null,
    wingmen, airfieldDamage: damage, escortCut: cut.escorts, bomberCut: cut.bombers, notes,
  };
}
// 임무 id 의 손실 감산 단계: losses 이상인 가장 큰 단계. 표가 없으면 0 · 0
function ww2CampLossCut(id, losses) {
  const table = (id && WW2_CAMPAIGN_MISSIONS[id] && WW2_CAMPAIGN_MISSIONS[id].lossCut) || [];
  let cut = { escorts: 0, bombers: 0 };
  for (const c of table) if (losses >= c.losses) cut = { escorts: c.escorts, bombers: c.bombers };
  return cut;
}

// 임무 결과(ww2Result, 조종사가 없어 포기하면 ww2Forfeit 의 result)를 반영한 새 전황을 돌려준다.
// 결과가 없거나 판정을 알 수 없거나 지금 차례가 아닌 임무(result.missionId)의 결과면 보정한 사본만 돌려준다.
// 남은 임무가 없으면 조종사 인원만 반영한다 (step 이 멈춰 있어 새 부상자는 대기에 남는다)
function ww2CampApplyResult(state, result) {
  const s = ww2CampSanitize(state);
  const id = WW2_CAMPAIGN_ORDER[s.step];
  if (!result) return s;
  if (!id) {
    if (ww2CampKnownGrade(result.missionId, result.grade)) ww2CampApplyPilots(s, ww2CampHistoryEntry(result.missionId, result));
    return ww2CampSanitize(s);
  }
  if (!ww2CampKnownGrade(id, result.grade)) return s;
  if (result.missionId && result.missionId !== id) return s;
  const entry = ww2CampHistoryEntry(id, result);
  const effect = WW2_CAMPAIGN_MISSIONS[id].effects[entry.grade];
  s.raf.fighters = WW2_CAMPAIGN_SUPPLY[entry.forfeit ? '패배' : entry.grade] + 1;
  ww2CampApplyPilots(s, entry);
  // 소수 오차가 쌓이지 않게 1% 단위로 맞춘다
  s.airfield.damage = Math.round((s.airfield.damage + effect.airfield) * 100) / 100;
  s.luftwaffe.losses += entry.bombersDown + entry.fightersDown;
  // 런던 공습(9월 15일): 도시 피해와 공세 의지. 그 밖의 임무는 건드리지 않는다
  const cfg = ww2MissionCfg(id), camp = WW2_CAMPAIGN_MISSIONS[id];
  if (cfg && cfg.city) {
    const city = entry.forfeit ? camp.forfeitCity : ww2CampNum(result.cityDamage, 0, 0, 1);
    s.city.damage = Math.round((s.city.damage + city) * 100) / 100;
  }
  if (cfg && cfg.will && !entry.forfeit) s.luftwaffe.will -= ww2WillDrop(cfg, entry.grade, entry.bombersDown, entry.fightersDown);
  s.history.push(entry);
  s.done.push(id);
  s.step++;
  return ww2CampSanitize(s);   // 범위를 벗어난 값을 다시 자르고, 때가 된 대기 인원을 돌린다
}

// 임무 index s.step 의 인원 손실. 가용 인원보다 많으면 전사 · 중상 · 경상 순으로 센다
function ww2CampApplyPilots(s, entry) {
  // 가용 인원이 0이라 포기한 임무 다음에는 다시 채운다
  if (entry.forfeit) { s.raf.pilots = WW2_PILOTS; s.raf.away = []; return; }
  const take = (n) => { const t = Math.min(n, s.raf.pilots); s.raf.pilots -= t; return t; };
  take(entry.dead);
  for (const k of ['serious', 'light']) {
    const n = take(entry[k]);
    if (n) s.raf.away.push(Object.assign({ back: s.step + WW2_CAMPAIGN_WAIT[k], light: 0, serious: 0 }, { [k]: n }));
  }
}
