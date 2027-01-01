// [ww2/campaign.js] 영국 본토 항공전 캠페인: 전황 수치, 다음 임무 조건, 결과 반영. DOM·저장소 비의존.
// mission.js 뒤에 로드한다. 저장과 불러오기는 호출자가 하고, 불러온 값은 ww2CampSanitize 를 거친다.
// 부상은 전황 수치(RAF 조종사 수)에만 반영한다. 조종사 개인의 부상은 남기지 않는다.

// ---------- 임무 ----------
// 임무는 순서대로 진행한다. effects 는 판정별 증감 (손실·격추 수는 임무 결과에서 따로 반영한다)
const WW2_CAMPAIGN_ORDER = ['bob0710', 'bob0818'];
const WW2_CAMPAIGN_MISSIONS = {
  bob0710: {
    date: '1940-07-10', title: '해협 선단 방어',
    effects: {
      '대승': { fighters: 1, airfield: -0.1 },
      '승리': { fighters: 0, airfield: 0.05 },
      '패배': { fighters: -1, airfield: 0.2 },
    },
  },
  // 비행장이 직접 맞는 임무라 비행장 피해의 증감이 더 크다 (임시 설계값)
  bob0818: {
    date: '1940-08-18', title: 'Kenley 비행장 방공',
    effects: {
      '대승': { fighters: 1, airfield: -0.15 },
      '승리': { fighters: 0, airfield: 0.15 },
      '패배': { fighters: -2, airfield: 0.4 },
    },
  },
};

// ---------- 전황 항목 ----------
// 항목을 늘릴 때는 여기에 한 줄을 더한다. 초기화와 보정이 이 표를 따른다.
// init 은 함수다: mission.js 의 값을 호출 시점에 읽는다. 처음 RAF 기체는 내 기체 1대 + 아군기
const WW2_CAMPAIGN_FIELDS = [
  { group: 'raf', key: 'fighters', init: () => WW2_BOB0710.wingmen + 1, min: 0, max: 999, int: true },
  { group: 'raf', key: 'pilots', init: () => WW2_PILOTS, min: 0, max: () => WW2_PILOTS, int: true },
  { group: 'airfield', key: 'damage', init: () => 0, min: 0, max: 1 },
  { group: 'luftwaffe', key: 'losses', init: () => 0, min: 0, max: 99999, int: true },
];
// 함께 뜨는 아군기의 하한
const WW2_CAMPAIGN_MIN_WINGMEN = 2;

function ww2CampNew() {
  const state = { v: 1, step: 0, done: [], history: [] };
  for (const f of WW2_CAMPAIGN_FIELDS) {
    if (!state[f.group]) state[f.group] = {};
    state[f.group][f.key] = f.init();
  }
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
    sunk: n(src.sunk), stopped: n(src.stopped), casualties: n(src.casualties),
    rafLost: n(src.rafLost), bombersDown: n(src.bombersDown), fightersDown: n(src.fightersDown),
  };
}

function ww2CampKnownGrade(id, grade) {
  return WW2_CAMPAIGN_ORDER.includes(id) && Object.keys(WW2_CAMPAIGN_MISSIONS[id].effects).includes(grade);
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
  return state;
}

function ww2CampFinished(state) { return ww2CampSanitize(state).step >= WW2_CAMPAIGN_ORDER.length; }

// 다음 임무에 적용할 조건. 모든 임무를 마쳤으면 missionId · date · title 은 null
function ww2CampBriefing(state) {
  const s = ww2CampSanitize(state);
  const id = WW2_CAMPAIGN_ORDER[s.step] || null;
  const mission = id ? WW2_CAMPAIGN_MISSIONS[id] : null;
  // 상한은 그 임무의 편성. 캠페인이 끝났으면 첫 임무의 값
  const cap = (ww2MissionCfg(id) || WW2_BOB0710).wingmen;
  const wingmen = Math.min(cap, Math.max(WW2_CAMPAIGN_MIN_WINGMEN, s.raf.fighters - 1));
  const damage = s.airfield.damage;
  const notes = [];
  if (!mission) notes.push('등록된 임무를 모두 마쳤다.');
  else {
    notes.push(`RAF 가용 전투기 ${s.raf.fighters}대, 함께 뜨는 아군기 ${wingmen}대.`);
    notes.push(`전대 조종사 ${s.raf.pilots} / ${WW2_PILOTS}명.`);
    if (s.raf.pilots <= 0) notes.push('출격할 조종사가 없다. 이번 임무는 자동 패배하고 그 뒤에 충원된다.');
    if (damage > 0) notes.push(`비행장 피해 ${Math.round(damage * 100)}%.`);
  }
  return {
    missionId: id, date: mission ? mission.date : null, title: mission ? mission.title : null,
    wingmen, airfieldDamage: damage, notes,
  };
}

// 임무 결과(ww2Result, 조종사가 없어 포기하면 ww2Forfeit 의 result)를 반영한 새 전황을 돌려준다.
// 결과가 없거나 판정을 알 수 없거나 남은 임무가 없거나 지금 차례가 아닌 임무(result.missionId)의 결과면 보정한 사본만 돌려준다
function ww2CampApplyResult(state, result) {
  const s = ww2CampSanitize(state);
  const id = WW2_CAMPAIGN_ORDER[s.step];
  if (!id || !result || !ww2CampKnownGrade(id, result.grade)) return s;
  if (result.missionId && result.missionId !== id) return s;
  const entry = ww2CampHistoryEntry(id, result);
  const effect = WW2_CAMPAIGN_MISSIONS[id].effects[entry.grade];
  s.raf.fighters += effect.fighters - entry.rafLost;
  s.raf.pilots -= entry.casualties;
  // 총원이 0이라 포기한 임무 다음에는 다시 채운다
  if (entry.forfeit) s.raf.pilots = WW2_PILOTS;
  // 소수 오차가 쌓이지 않게 1% 단위로 맞춘다
  s.airfield.damage = Math.round((s.airfield.damage + effect.airfield) * 100) / 100;
  s.luftwaffe.losses += entry.bombersDown + entry.fightersDown;
  s.history.push(entry);
  s.done.push(id);
  s.step++;
  return ww2CampSanitize(s);   // 범위를 벗어난 값을 다시 자른다
}
