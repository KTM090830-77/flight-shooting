// [data/loadout_fidelity.js] 탑재 무장 고증: 프리셋 로드아웃 교정 · 임무 8 자위 무장
// 파일런 선택지 자체는 data/pylons.js 의 기체별 case 가 정한다. 프리셋은 여러 데이터 파일에 흩어져 있고
// 테크트리 대체 무장까지 끼어들기 때문에, 그 결과가 파일런에 없는 무장을 싣지 않도록 여기서 마지막에 한 번 거른다.
// 모든 데이터 스크립트 뒤에 로드해야 한다.

// ---------- 무장 표기 ----------
(function () {
  const rename = (key, names) => {
    const ac = AIRCRAFT[key];
    if (ac) ac.ammoNames = Object.assign({}, ac.ammoNames, names);
  };
  rename('mirage3', { aim9: 'Magic 1' });
  rename('f8e', { aim9: 'AIM-9D' });
  rename('f14d', { aim9: 'AIM-9M' });
  rename('f35a_jp', { aim9: 'AIM-9X', aim120: 'AIM-120C' });
  rename('f35b_jp', { aim9: 'AIM-9X', aim120: 'AIM-120C' });
  for (const k of ['gripen_c', 'gripen_e', 'ja37', 'j35j', 'tornado_ecr']) {
    if (AIRCRAFT[k] && AIRCRAFT[k].ammoNames && AIRCRAFT[k].ammoNames.aim9 === 'Magic 2') rename(k, { aim9: 'AIM-9M' });
  }
})();

// ---------- 프리셋 교정표 ----------
// ir: 단거리 미사일 종류 바꾸기   bomb / rocket: 종류 바꾸기 (null = 제거)   convert: 다른 무장으로 수량 이관
// drop: 제거   bvrDrop: 해당 BVR 제거   fill / fillArm: 대지 무장이 빠졌고 폭탄이 없을 때 채울 것
const FIX_RUS_BOMB = { mk83: 'fab500', mk84: 'fab500', fab1500: 'fab500' };
const FIX_CN_BOMB = { mk83: 'type250', mk84: 'type500' };
const FIX_CLASSIC_EAST = { rocket: { s8kom: 's5' }, bomb: { fab1500: 'fab250', mk83: 'fab250', mk84: 'fab250' } };
const FIX_SIDEWINDER = { ir: { magic2: 'aim9m' }, bvrDrop: ['super530d'] };
const FIX_F35_JP = { ir: { aam3: 'aim9', aam5: 'aim9' }, arh: { to: 'aim120', from: ['aam4b'] }, bvrToArh: true, drop: ['ashm'], fill: 'gbu32' };
const LOADOUT_FIX = {
  f14d: { ir: { aim9: 'aim9m' }, arhToBvr: { keep: ['aim54'] } },
  ea18g: { bvrToArh: true, drop: ['agm'], bomb: { mk84: null }, fillArm: 'aargm' },
  tornado_gr4: { ir: { aim9: 'aim9m', iris_t: 'aim9m', magic2: 'aim9m' }, convert: { taurus: 'scalp', sdb: 'gbu32' }, drop: ['ashm'], bomb: { mw1: 'gbu32', cbu58: 'gbu32' }, fill: 'gbu32' },
  tornado_ecr: FIX_SIDEWINDER,
  gripen_c: FIX_SIDEWINDER,
  gripen_e: FIX_SIDEWINDER,
  ja37: FIX_SIDEWINDER,
  j35j: FIX_SIDEWINDER,
  f35a_jp: FIX_F35_JP,
  f35b_jp: FIX_F35_JP,
  f35a_rok: { convert: { kggb: 'gbu32' }, drop: ['agm'], bomb: { cbu105: null, cbu58: null }, fill: 'gbu32' },
  tu22: { drop: ['ashm'] },
  tu160m2: { drop: ['ashm'] },
  su17m4: { drop: ['kh31p'], bomb: { mk83: 'fab500', mk84: 'fab500' } },
  yak38m: { drop: ['kab500'], bomb: Object.assign({ kab500: 'fab500' }, FIX_RUS_BOMB), fill: 'fab250' },
  ef2000: { drop: ['ashm'], fill: 'gbu32' },
  fa50: { drop: ['ashm'], fill: 'mk83' },
  mirage3: { ir: { magic2: 'magic1' } },
  f8e: { ir: { aim9: 'aim9d', aim9m: 'aim9d' } },
  su27: { drop: ['kh31p', 'kab500', 'ashm'], bomb: FIX_RUS_BOMB, fill: 'fab500' },
  su33: { drop: ['kh31p', 'kab500', 'ashm'], bomb: FIX_RUS_BOMB, fill: 'fab500' },
  su25sm3: { drop: ['ashm'], bomb: FIX_RUS_BOMB, fill: 'fab500' },
  su24: { bomb: { mk83: 'fab500', mk84: 'fab500' } },
  mig29smt: { bomb: FIX_RUS_BOMB },
  mig21: { bomb: { mk83: 'fab250', mk84: 'fab500', fab1500: 'fab500' } },
  mig25rb: { bvrDrop: ['r27er', 'r27et'], bomb: FIX_RUS_BOMB, fill: 'fab500' },
  mig17f: FIX_CLASSIC_EAST,
  j5: FIX_CLASSIC_EAST,
  mig19s: FIX_CLASSIC_EAST,
  j6: FIX_CLASSIC_EAST,
  mi8amtsh: { vikhrTo: 'ataka' },
  j7e: { bomb: { mk83: 'type250', mk84: 'type250' } },
  j10a: { bomb: FIX_CN_BOMB },
  j10c: { bomb: FIX_CN_BOMB },
  j16: { bomb: FIX_CN_BOMB },
  j20: { bomb: FIX_CN_BOMB },
  h6k: { drop: ['kh59'], bomb: FIX_CN_BOMB, fill: 'type500' },
  h20: { drop: ['kh59', 'kh69'], bomb: FIX_CN_BOMB, fill: 'type500' },
  jh7a: { bomb: FIX_CN_BOMB },
  jh7a2: { drop: ['agm'], bomb: FIX_CN_BOMB, fill: 'type500' },
  j15: { bomb: FIX_CN_BOMB },
  j15t: { bomb: FIX_CN_BOMB },
  j15dt: { bomb: FIX_CN_BOMB },
  j16d: { bomb: FIX_CN_BOMB },
  j35: { bomb: FIX_CN_BOMB },
  j36: { bomb: FIX_CN_BOMB },
  j50: { bomb: FIX_CN_BOMB },
  q5e: { bomb: FIX_CN_BOMB, rocket: { hydra70: 'type90' } },
};

function fixPresetLoadout(acKey, L) {
  const rule = LOADOUT_FIX[acKey];
  if (!rule || !L) return L;
  const o = Object.assign({}, L);
  let lostStrike = false;
  // 채워 넣는 무장은 지금 파일런에 있는 것만 (테크트리 미해금 무장을 공짜로 싣지 않는다)
  const offered = (id) => getPylonSchema(AIRCRAFT[acKey], 1).stations.some((st) => st.options.some((op) => op.wpnId === id));
  const setBomb = (kind, qty) => {
    if (!offered(kind)) return;
    if (kind === 'gbu32') { if (!(o.gbu32 > 0)) o.gbu32 = qty; return; }
    o.bomb = kind;
    o.bombs = qty;
    o.bombArms = Array(qty).fill(0.45);
  };
  const clearBomb = () => { delete o.bomb; delete o.bombs; delete o.bombArms; lostStrike = true; };

  if (o.aim9 > 0 && rule.ir) {
    const cur = o.aim9Type || 'aim9';
    if (rule.ir[cur]) o.aim9Type = rule.ir[cur];
  }
  if (o.aim120 > 0 && rule.arhToBvr && !rule.arhToBvr.keep.includes(o.aim120Type)) {
    o.aim7 = (o.aim7 || 0) + o.aim120;
    o.aim120 = 0;
    delete o.aim120Type;
  }
  if (o.aim120 > 0 && rule.arh && rule.arh.from.includes(o.aim120Type)) o.aim120Type = rule.arh.to;
  if (o.aim7 > 0 && rule.bvrDrop && rule.bvrDrop.includes(o.aim7Type)) { o.aim7 = 0; delete o.aim7Type; }
  if (o.aim120 > 0 && rule.bvrDrop && rule.bvrDrop.includes(o.aim120Type)) { o.aim120 = 0; delete o.aim120Type; }
  if (o.aim7 > 0 && rule.bvrToArh) {
    o.aim120 = (o.aim120 || 0) + o.aim7;
    o.aim7 = 0;
    delete o.aim7Type;
  }
  if (o.vikhr > 0 && rule.vikhrTo) {
    o.agm = (o.agm || 0) + o.vikhr;
    o.agmKind = rule.vikhrTo;
    o.vikhr = 0;
  }
  for (const [from, to] of Object.entries(rule.convert || {})) {
    if (o[from] > 0) { o[to] = (o[to] || 0) + o[from]; o[from] = 0; }
  }
  for (const k of rule.drop || []) {
    if (k === 'kab500') {
      const ac = AIRCRAFT[acKey];
      const isKab = o.agmKind === 'kab500' || (!o.agmKind && ac && ac.ammoNames && /KAB-500/i.test(ac.ammoNames.agm || ''));
      if (o.agm > 0 && isKab) { o.agm = 0; delete o.agmKind; lostStrike = true; }
    } else if (k === 'kh31p') {
      if (o.kh31p > 0 && (!o.armKind || o.armKind === 'kh31p')) { o.kh31p = 0; delete o.armKind; lostStrike = true; }
    } else if (o[k] > 0) {
      o[k] = 0;
      if (k === 'agm') delete o.agmKind;
      lostStrike = true;
    }
  }
  if (o.bomb && rule.bomb && Object.prototype.hasOwnProperty.call(rule.bomb, o.bomb)) {
    const to = rule.bomb[o.bomb];
    if (to) o.bomb = to;
    else clearBomb();
  }
  if (o.rockets > 0 && rule.rocket && rule.rocket[o.rocketKind]) o.rocketKind = rule.rocket[o.rocketKind];
  if (lostStrike && rule.fill && !(o.bombs > 0)) setBomb(rule.fill, 4);
  if (lostStrike && rule.fillArm && !(o[rule.fillArm] > 0) && offered(rule.fillArm)) o[rule.fillArm] = 2;
  return o;
}

// ---------- 임무 8 자위 무장: 평시 파일런에 있는 공대공 미사일만 싣는다 ----------
function selfDefenseFromPylons(ac, L) {
  if (!ac || !L) return L;
  const offered = { ir: [], arh: [], bvr: [] };
  for (const st of getPylonSchema(ac, 1).stations) {
    for (const op of st.options) {
      if (!op || op.wpnId === 'empty') continue;
      const cat = getPylonOptMeta(ac, op.wpnId, op.qty || 1).cat;
      if (offered[cat] && !offered[cat].includes(op.wpnId)) offered[cat].push(op.wpnId);
    }
  }
  const o = Object.assign({}, L);
  for (const [field, typeField, base, cat] of [['aim9', 'aim9Type', 'aim9', 'ir'], ['aim120', 'aim120Type', 'aim120', 'arh'], ['aim7', 'aim7Type', 'aim7', 'bvr']]) {
    if (!(o[field] > 0)) continue;
    const list = offered[cat];
    if (!list.length) { o[field] = 0; delete o[typeField]; continue; }
    const want = o[typeField] || base;
    const same = list.includes(want) || (want === 'meteor' && list.includes('meteor_s3'));
    if (!same) o[typeField] = list[0] === 'meteor_s3' ? 'meteor' : list[0];
  }
  return o;
}

// ---------- 연결 ----------
(function () {
  for (const key of Object.keys(LOADOUT_FIX)) {
    const ac = AIRCRAFT[key];
    if (!ac) continue;
    for (const prop of Object.keys(ac)) {
      if (/^loadouts\d*$/.test(prop) && Array.isArray(ac[prop])) ac[prop] = ac[prop].map((L) => fixPresetLoadout(key, L));
    }
  }
  const baseMission8 = getMission7Loadouts;
  getMission7Loadouts = function (ac, isSurfacePhase) {
    const list = baseMission8(ac, isSurfacePhase) || [];
    return list.map((L) => selfDefenseFromPylons(ac, fixPresetLoadout(ac && ac.key, L)));
  };
  const baseLoadoutsOf = loadoutsOf;
  loadoutsOf = function (ac, mission) {
    const list = baseLoadoutsOf(ac, mission);
    return ac && LOADOUT_FIX[ac.key] && mission !== 8 ? (list || []).map((L) => fixPresetLoadout(ac.key, L)) : list;
  };
  const baseTreeLoadout = resolveTreeLoadout;
  resolveTreeLoadout = function (ac, L) {
    const out = baseTreeLoadout(ac, L);
    return ac && LOADOUT_FIX[ac.key] ? fixPresetLoadout(ac.key, out) : out;
  };
})();
