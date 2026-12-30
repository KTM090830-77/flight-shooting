// [sim/core.js] 월드 초기화 · 미션 스폰 · 지형/시선 · 피해 · 플레이어 비행물리 및 조작

function isTestCeasefire(W) {
  return !!(W && (W.testNoEnemyFire || (typeof window !== 'undefined' && window.location && window.location.search.includes('test'))));
}

const DT = 1 / 60;

let _id = 0;

function call(W, text, col) { W.callout = { text, t: W.t, col: col || '#fff' }; }

// 지상 TVC: minTw = 기수를 드는 데 필요한 최소 추중비 (노즐 편향 20° · 주바퀴와 무게중심 거리/노즐 거리 ≈ 0.1 → 0.1 / sin20° ≈ 0.3)
const TVC_GROUND = { minTw: 0.3, yawAuth: 0.65 };
function vSpeeds(p) {
  const vs = Math.sqrt((2 * massKg(p) * G0) / (1.225 * p.ac.S * (swingAero(p).clMax + 0.3)));
  return { vs: vs * 1.944, vr: vs * 1.15 * 1.944, v1: vs * 1.15 * 0.92 * 1.944, vref: vs * 1.35 * 1.944 };
}

function msg(W, text, dur) { W.msgs.push({ text, t: dur || 4 }); if (W.msgs.length > 5) W.msgs.shift(); }

// 출격 연료 적재량 선택 (30% / 50% / 75% / 100% — 연료를 덜 싣거나 소모할수록 기동성·추중비 상승!)
const FUEL_PCT_STORAGE_KEY = 'fs_fuel_pct_v1';
let _selectedFuelPct = (() => {
  try {
    const v = parseInt(typeof localStorage !== 'undefined' ? localStorage.getItem(FUEL_PCT_STORAGE_KEY) : '100', 10);
    if ([30, 50, 75, 100].includes(v)) return v;
  } catch (_) {}
  return 100;
})();
function getSelectedFuelPct() { return _selectedFuelPct; }
function setSelectedFuelPct(pct) {
  const v = [30, 50, 75, 100].includes(pct) ? pct : 100;
  _selectedFuelPct = v;
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(FUEL_PCT_STORAGE_KEY, String(v)); } catch (_) {}
  return v;
}

// 실기 FLIR / NAVFLIR / EOTS / OSF 열영상 탑재 기체 판별 (야간·악기상 시인성 및 열영상 탐지 대폭 강화)
const FLIR_AIRCRAFT_SET = new Set([
  'harrier_na', 'harrier2p', 'a6e', 'a10', 'f15e', 'f15ex', 'f15k', 'f15k_upg',
  'f16v', 'f18', 'ea18g', 'f35a', 'f35b', 'f35c', 'f35c_nuke', 'f35a_eur', 'f35b_eur',
  'f35a_jp', 'f35b_jp', 'f2a', 'rafale', 'rafale_m', 'rafale_f5', 'ef2000',
  'tornado_gr4', 'tornado_ecr', 'gripen_c', 'gripen_e', 'su34', 'su30sm2', 'su35', 'su57',
  'j16', 'j16d', 'j20', 'j35', 'kf21', 'kf21_b2', 'kf21_b3', 'f22',
]);
function hasFlirSystem(ac) {
  if (!ac || !ac.key) return false;
  const k = String(ac.key).toLowerCase();
  if (FLIR_AIRCRAFT_SET.has(k)) return true;
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined' && TECH_TREE_AIRCRAFT[k] && TECH_TREE_AIRCRAFT[k].genIdx >= 4) return true;
  return false;
}

// 야간 · 고도 · 기상 통합 전투 페널티/보너스 계산기 (전 시스템 공용)
function getEnvCombatModifiers(W, p) {
  const env = (W && W.env) || { clockMin: 14 * 60 + 30, weather: 'CLEAR' };
  const clockMin = typeof env.clockMin === 'number' ? env.clockMin : 14 * 60 + 30;
  const isNight = clockMin < 5 * 60 + 30 || clockMin >= 20 * 60;
  const isDusk = !isNight && (clockMin < 7 * 60 || clockMin >= 18 * 60);
  const wx = env.weather || 'CLEAR';
  const alt = (p && p.pos) ? p.pos[1] : 3000;
  const flir = !!(p && hasFlirSystem(p.ac));
  const isNightAttack = !!(p && p.ac && p.ac.key === 'harrier_na');

  let radarMul = 1.0, irMul = 1.0, fuelMul = 1.0, dragMul = 1.0, turnMul = 1.0, turb = 0, visMul = 1.0;
  if (alt > 6500) {
    const hi = clamp((alt - 6500) / 5500, 0, 1);
    fuelMul *= (1 - 0.22 * hi);
    radarMul *= (1 + 0.14 * hi);
  } else if (alt < 1800) {
    const lo = clamp((1800 - alt) / 1600, 0, 1);
    fuelMul *= (1 + 0.16 * lo);
    turnMul *= (1 + 0.06 * lo);
  }
  if (isNight) {
    irMul *= 1.28;
    if (flir) {
      // FLIR 탑재기: 야간 열영상 탐지 +24% 추가 및 육안 시야 페널티 완전 무효화(+22% 확장, Harrier NA는 NAVFLIR 특화 +38%!)
      irMul *= isNightAttack ? 1.36 : 1.24;
      visMul *= isNightAttack ? 1.38 : 1.22;
    }
  } else if (isDusk) {
    irMul *= flir ? 1.20 : 1.10;
    if (flir) visMul *= isNightAttack ? 1.18 : 1.10;
  }
  if (wx === 'STORM' || wx === 'RAIN') {
    radarMul *= 0.78;
    irMul *= flir ? 0.86 : 0.70; // FLIR은 악기상 열영상 감쇄 절반 경감
    if (flir) visMul *= 1.32;
    dragMul *= 1.06;
    turb = wx === 'STORM' ? 1.0 : 0.45;
  } else if (wx === 'CLOUDY' || wx === 'OVERCAST') {
    radarMul *= 0.94;
    irMul *= flir ? 0.95 : 0.88;
    if (flir) visMul *= 1.12;
    turb = 0.15;
  }
  return { isNight, isDusk, weather: wx, alt, flir, isNightAttack, radarMul, irMul, fuelMul, dragMul, turnMul, turb, visMul };
}

function mkAc(kind, pos, vel, extra) {
  const f = V.norm(vel), r = V.norm(V.cross([0, 1, 0], f)), u = V.cross(f, r);
  const ac = Object.assign({ id: ++_id, kind, pos, vel, f, r, u, alive: true, hp: 100, t: 0, heat: 1, ab: false, abToggle: false, radius: 6, acc: [0, 0, 0] }, extra);
  if (typeof usesAirSubsys === 'function' && typeof initAirSubsystems === 'function' && usesAirSubsys(ac)) {
    initAirSubsystems(ac);
  }
  return ac;
}

const sdbSpec = (p) => (p && p.hasB61_13 && typeof B61_13 !== 'undefined') ? B61_13 : (p && p.hasSpear3 && typeof SPEAR3 !== 'undefined') ? SPEAR3 : (p && p.hasJsow && typeof JSOW !== 'undefined') ? JSOW : (p && p.hasKggb && typeof KGGB !== 'undefined') ? KGGB : (p && p.hasUmpk1500 && typeof UMPK1500 !== 'undefined') ? UMPK1500 : (p && p.hasUmpk500 && typeof UMPK500 !== 'undefined') ? UMPK500 : (p && p.hasLs6 && typeof LS6 !== 'undefined') ? LS6 : (p && p.hasAasm && typeof AASM !== 'undefined') ? AASM : (p && p.hasGbu27 && typeof GBU27 !== 'undefined') ? GBU27 : (p && p.hasGbu32 && typeof GBU32 !== 'undefined') ? GBU32 : (p && p.hasGbu31 ? GBU31 : SDB);

const getSdbPinCap = (p) => (!p ? 8 : p.hasB61_13 ? 2 : (p.hasJsow || p.hasAasm) ? 4 : p.hasSpear3 ? 8 : (p.hasGbu27 || p.hasGbu31) ? 2 : 8);

const kh69Spec = (p) => (p && p.hasTaurus && typeof TAURUS !== 'undefined') ? TAURUS : (p && p.hasLrasm && typeof LRASM !== 'undefined') ? LRASM : (p && p.hasJassm && typeof JASSM !== 'undefined') ? JASSM : (p && p.hasCheonryong && typeof CHEONRYONG !== 'undefined') ? CHEONRYONG : (p && p.hasScalp && typeof SCALP !== 'undefined') ? SCALP : (p && (p.hasKh101 || (p.ac && (p.ac.key === 'pakda' || p.ac.key === 'tu160m2'))) && typeof KH101 !== 'undefined') ? KH101 : KH69;
const kh47Spec = (p) => (p && (p.hasSkybolt || (p.ac && p.ac.key === 'xb70a')) && typeof SKYBOLT !== 'undefined') ? SKYBOLT : (p && (p.hasYj21 || (p.ac && (p.ac.key === 'h20' || p.ac.key === 'h6k'))) && typeof YJ21 !== 'undefined') ? YJ21 : KH47;

const kh29Spec = (p) => (p && p.hasSlamEr) ? (p.hasKd88 ? KD88 : SLAM_ER) : KH29;

const rocketSpec = (p) => {
  const rk = p && p.rocketKind;
  if (rk === 'zuni' && typeof ROCKET_ZUNI !== 'undefined') return ROCKET_ZUNI;
  if (rk === 's24b' && typeof ROCKET_S24B !== 'undefined') return ROCKET_S24B;
  if (rk === 'sneb68' && typeof ROCKET_SNEB68 !== 'undefined') return ROCKET_SNEB68;
  if (rk === 'type90' && typeof ROCKET_TYPE90 !== 'undefined') return ROCKET_TYPE90;
  if (rk === 's8kom' && typeof ROCKET_S8 !== 'undefined') return ROCKET_S8;
  if (rk === 's5') return ROCKET_S5;
  if (rk === 's13') return ROCKET_S13;
  if (rk === 's25ofm') return ROCKET_S25;
  return typeof ROCKET_HYDRA !== 'undefined' ? ROCKET_HYDRA : { key: 'hydra70', name: 'Hydra-70', lb: 24, speed: 740, accel: 260, burnT: 1.1, life: 8.5, radius: 16, dmg: 220, fireInterval: 0.11, spread: 0.0085, range: 5500 };
};

const armSpec = (p) => {
  // 중국기의 Kh-31P 는 면허 파생형 YJ-91 로 표기
  if (p && !p.hasAargm && (!p.armKind || p.armKind === 'kh31p') && p.ac && isChnAcKey(p.ac.key)) return Object.assign({}, KH31P, { name: 'YJ-91' });
  if (p && p.armKind === 'agm45' && typeof AGM45 !== 'undefined') return AGM45;
  if (p && p.armKind === 'kh25mp' && typeof KH25MP !== 'undefined') return KH25MP;
  if (p && p.armKind === 'martel' && typeof AS37_MARTEL !== 'undefined') return AS37_MARTEL;
  return (p && p.hasAargm) ? AARGM : KH31P;
};

// 세대(낮을수록 증가) × 병과(공격기·폭격기·전자전기 배수) 기반 기만체(CM) 수량 산출
function computeAircraftCmMax(ac) {
  if (!ac) return 30;
  const k = String(ac.key || '').toLowerCase();
  const node = (typeof TECH_TREE_AIRCRAFT !== 'undefined') ? TECH_TREE_AIRCRAFT[k] : null;
  const genIdx = (node && typeof node.genIdx === 'number') ? node.genIdx : 1;
  // 3G:48, 4G:40, 4.5G:34, 5G:26, 6G:24, 7G:22
  const genBase = [48, 40, 34, 26, 24, 22][clamp(genIdx, 0, 5)] || 34;

  const isBomber = !!(ac.isAc130 || ac.role === 'BOMBER' || ['b1b', 'b2a', 'tu22', 'tu160m2', 'h6k', 'h20', 'pakda', 'bm335', 'ac130'].includes(k));
  const isEw = ['ea18g', 'j16d', 'j15dt', 'su24mp', 'tornado_ecr'].includes(k);
  const isInterceptor = ['mig31', 'mig31k', 'f14d', 'f15jsi', 'pakdp'].includes(k);
  const isAttack = !isBomber && !isEw && (ac.role === 'ATTACK' || ac.role === 'PENETRATOR' || (typeof isAttackAc === 'function' && isAttackAc(ac)));
  const isMulti = !isBomber && !isEw && !isAttack && !isInterceptor && (ac.role === 'MULTIROLE' || ac.role === 'STRIKE');

  let roleMul = 1.0;
  if (isBomber) roleMul = 2.0;
  else if (isAttack) roleMul = 1.55;
  else if (isEw) roleMul = 1.40;
  else if (isMulti) roleMul = 1.15;
  else if (isInterceptor) roleMul = 0.90;

  const calc = Math.round(genBase * roleMul);
  return (ac.cmMax && ac.cmMax > calc) ? ac.cmMax : calc;
}

function loadoutStores(ac, L) {
  const cmBase = L.cm != null ? L.cm : computeAircraftCmMax(ac);
  return {
    aim9: L.aim9 || 0, aim120: L.aim120 || 0, aim7: L.aim7 || 0,
    gun: L.gun != null ? L.gun : (L.gunPod ? GAU22_POD.gun : ac.gun),
    cm: cmBase, flare: cmBase, chaff: cmBase,
    bomb: L.bombs || 0,
    sdb: (L.sdb || 0) + (L.gbu27 || 0) + (L.gbu31 || 0) + (L.gbu32 || 0) + (L.aasm || 0) + (L.umpk500 || 0) + (L.umpk1500 || 0) + (L.ls6 || 0) + (L.kggb || 0) + (L.jsow || 0) + (L.spear3 || 0) + (L.b61_13 || 0),
    rocket: L.rockets || 0,
    vikhr: L.vikhr || 0,
    agm: L.agm || 0, kh59: L.kh59 || 0, kh69: (L.kh69 || 0) + (L.scalp || 0) + (L.jassm || 0) + (L.lrasm || 0) + (L.cheonryong || 0) + (L.taurus || 0), kh29: (L.kh29 || 0) + (L.slamer || 0), kh47: L.kh47 || 0, ashm: L.ashm || 0,
    kh31p: (L.kh31p || L.aargm) || 0,
    admm: (L.admm || L.bmlu) || 0, uav45: L.uav45 || 0,
    torpedo: L.torpedo || 0, asroc: L.asroc || 0,
    c105: L.c105 || 0, c40: L.c40 || 0,
    mpbm: L.mpbm || 0,
    // XFA-27 Rail: 1번 슬롯 표준 EML 탄수 / 유한 탄창형 레일건(산탄 EML)의 예비 탄창 수(장전된 1개 제외)
    stdEml: (ac && ac.stdEml) ? (ac.stdEml.ammo || 0) : 0,
    rgMags: (L.railgunSpec && L.railgunSpec.magCount > 0) ? L.railgunSpec.magCount - 1 : 0,
  };
}

function recalcPlayerPylonState(p) {
  if (!p) return;
  if (!p.pylonItems || !p.pylonItems.length) {
    p.staticAsymMomentLb = 0;
    return;
  }
  let activeDt = 0;
  for (const it of p.pylonItems) {
    if (it.cat === 'droptank' && it.qty > 0) activeDt += it.qty;
  }
  const emptyTankLb = (typeof DROP_TANK_SPEC !== 'undefined' && DROP_TANK_SPEC.emptyTankLb) ? DROP_TANK_SPEC.emptyTankLb : 240;
  const perTankLb = emptyTankLb + (activeDt > 0 ? (p.extFuel || 0) / activeDt : 0);
  let extCount = 0;
  let extRcs = 0;
  let netMoment = 0;
  for (const it of p.pylonItems) {
    if (!(it.qty > 0)) continue;
    const itemTotalLb = it.cat === 'droptank' ? (perTankLb * it.qty) : ((it.unitLb || 0) * it.qty);
    netMoment += itemTotalLb * (it.arm || 0);
    if (it.zone === 'external') {
      extCount += it.qty;
      extRcs += (it.unitRcsPen || 0) * it.qty;
    }
  }
  p.dropTankCount = activeDt;
  p.hasDropTank = activeDt > 0;
  p.externalStoreCount = extCount;
  p.staticAsymMomentLb = netMoment;
  p.externalStrike = extCount > 0;
  if (p.ac && p.ac.stealthLock > 0) {
    const base = p.ac.stealthLock;
    const gunPen = p.hasGunPod ? GAU22_POD.stealthPenalty : 0;
    const capPen = p.ac.externalStealthPenalty || Math.max(12000, base * 2.2);
    p.stealthLock = base + gunPen + (extCount > 0 ? Math.min(capPen, extRcs) : 0);
  }
}

// 총수(p.st)를 다시 채울 때는 발사가 확인하는 탄종별 재고(variantAmmo)와 파일런 잔량도 함께 채워야 한다
// 한 분류만 (자동 재장전)
function refillPylonCat(p, cat) {
  if (!p || !p.pylonItems || !p.pylonItems.length) return;
  const sum = {};
  for (const it of p.pylonItems) {
    if (it.cat !== cat) continue;
    it.qty = it.maxQty != null ? it.maxQty : it.qty;
    const k = it.resolvedKey || it.wpnId;
    sum[k] = (sum[k] || 0) + it.qty;
  }
  if (p.variantAmmo && p.variantAmmo[cat]) Object.assign(p.variantAmmo[cat], sum);
  recalcPlayerPylonState(p);
}
// 전체 (재보급): 로드아웃 L 기준. 파일런 정보가 없는 프리셋이면 이전 커스텀 재고를 비운다
function restorePylonStores(p, L) {
  const pm = L && L._pylonMeta;
  p.pylonItems = pm && pm.pylonItems ? pm.pylonItems.map((it) => Object.assign({}, it)) : null;
  p.variantAmmo = pm && pm.variantAmmo ? JSON.parse(JSON.stringify(pm.variantAmmo)) : null;
  if (!pm) return;
  p.extFuelMax = pm.extFuelMax || 0;
  p.extFuel = p.extFuelMax;
  p.jettisonDone = false;
  p._extTankEmptyMsg = false;
  recalcPlayerPylonState(p);
}
// peek: 다음에 소모할 파일런만 알려 주고 재고는 건드리지 않는다 (CCIP 가 실제 투하 위치를 계산할 때)
function consumePylonStore(p, cat, wpnIdOpt, preferSideOpt, peek) {
  if (!p || !p.pylonItems || !p.pylonItems.length) return null;
  const matchCat = (it) => {
    if (!(it.qty > 0)) return false;
    if (it.cat === cat) return true;
    if (cat === 'agm' && it.cat === 'kab500') return true;
    if ((cat === 'arh' || cat === 'bvr') && (it.cat === 'arh' || it.cat === 'bvr')) return true;
    return false;
  };
  let cands = p.pylonItems.filter((it) => matchCat(it) && (!wpnIdOpt || it.wpnId === wpnIdOpt || it.resolvedKey === wpnIdOpt));
  if (!cands.length) cands = p.pylonItems.filter((it) => it.qty > 0 && (it.cat === cat || (cat === 'agm' && it.cat === 'kab500')));
  if (!cands.length) return null;
  const curMom = p.staticAsymMomentLb || 0;
  cands.sort((a, b) => {
    // 비대칭 모멘트가 이미 크면 균형을 맞추는 쪽(모멘트를 줄이는 방향)을 우선 소모, 대칭이면 외측 파일런 우선
    if (Math.abs(curMom) > 150) {
      const aHelps = (a.arm * curMom) > 0 ? 1 : 0;
      const bHelps = (b.arm * curMom) > 0 ? 1 : 0;
      if (aHelps !== bHelps) return bHelps - aHelps;
    } else if (preferSideOpt) {
      const aSide = (a.arm * preferSideOpt) > 0 ? 1 : 0;
      const bSide = (b.arm * preferSideOpt) > 0 ? 1 : 0;
      if (aSide !== bSide) return bSide - aSide;
    }
    return Math.abs(b.arm || 0) - Math.abs(a.arm || 0);
  });
  const chosen = cands[0];
  if (!peek) {
    chosen.qty = Math.max(0, (chosen.qty || 0) - 1);
    recalcPlayerPylonState(p);
  }
  return { arm: chosen.arm || 0, zone: chosen.zone || 'external', unitLb: chosen.unitLb || 0, stationId: chosen.stationId };
}

function syncPlayerVariantFlags(p, slot, activeId) {
  if (!p || !activeId || typeof activeId !== 'string') return;
  const idx = activeId.indexOf(':');
  if (idx < 0) return;
  const prefix = activeId.slice(0, idx);
  const sub = activeId.slice(idx + 1);
  if (slot === 1 && prefix === 'IR') {
    p.slot1 = sub;
  } else if (slot === 2 && prefix === 'ARH') {
    p.slot2 = sub;
  } else if (slot === 3 && prefix === 'BVR') {
    p.slot3 = sub;
  } else if (slot === 5 && prefix === 'BOMB') {
    p.bombType = sub;
  } else if (slot === 5 && prefix === 'SDB') {
    p.hasGbu27 = (sub === 'gbu27');
    p.hasGbu31 = (sub === 'gbu31' || sub === 'gbu32' || sub === 'aasm');
    p.hasGbu32 = (sub === 'gbu32');
    p.hasAasm = (sub === 'aasm');
    p.hasUmpk500 = (sub === 'umpk500');
    p.hasUmpk1500 = (sub === 'umpk1500');
    p.hasLs6 = (sub === 'ls6');
    p.hasKggb = (sub === 'kggb');
    p.hasJsow = (sub === 'jsow');
    p.hasSpear3 = (sub === 'spear3');
    p.hasB61_13 = (sub === 'b61_13');
  } else if (slot === 6 && prefix === 'AGM') {
    p.agmKind = (sub === 'agm') ? null : sub;
  } else if (slot === 6 && prefix === 'KH31P') {
    p.armKind = (sub === 'kh31p' || sub === 'aargm') ? null : sub;
    p.hasAargm = (sub === 'aargm');
  } else if (slot === 7 && prefix === 'KH69') {
    p.hasScalp = (sub === 'scalp');
    p.hasJassm = (sub === 'jassm');
    p.hasLrasm = (sub === 'lrasm');
    p.hasCheonryong = (sub === 'cheonryong');
    p.hasTaurus = (sub === 'taurus');
  }
}

function getReconSpawnProfile(ac) {
  const sp = (ac && ac.reconSpec) || {};
  const altM = sp.spawnAltM != null ? sp.spawnAltM : 14000;
  const mach = sp.spawnMach != null ? sp.spawnMach : 1.2;
  const spd = ((typeof soundSpd === 'function') ? soundSpd(altM) : 295.1) * mach;
  const thr = sp.spawnThr != null ? sp.spawnThr : 0.90;
  return { altM, mach, spd, thr };
}

function makePlayer(air, lo, acKey, mission, hasDropTankOpt, customLoadoutOpt) {
  const ac = AIRCRAFT[acKey] || AIRCRAFT.f16, list = loadoutsOf(ac, mission || 1);
  const li = clamp(lo === 'B' ? 1 : typeof lo === 'number' ? lo : 0, 0, list.length - 1);
  const useCustom = !!(customLoadoutOpt && mission !== 5.5 && mission !== 8 && ac.key !== 'f35c_nuke' && !ac.isAc130);
  const L = useCustom ? customLoadoutOpt : list[li];
  const pm = (L && L._pylonMeta) ? L._pylonMeta : null;
  const hasGunPod = !!L.gunPod;
  const hasExternalStrike = !!L.externalStrike;
  const extStealthPen = pm ? (pm.externalRcsPenalty || 0) : ((hasExternalStrike && ac.externalStealthPenalty) ? ac.externalStealthPenalty : 0);
  const effStealthLock = ac.stealthLock ? ac.stealthLock + (hasGunPod ? GAU22_POD.stealthPenalty : 0) + extStealthPen : 0;
  const isAc130 = !!(ac.isAc130 || L.ac130);
  const dtUnitFuel = typeof PYLON_DROP_TANK_FUEL_LB !== 'undefined' ? PYLON_DROP_TANK_FUEL_LB : 2000;
  const initDtCnt = pm
    ? (pm.dropTankCount || 0)
    : ((hasDropTankOpt && typeof canEquipDropTank === 'function' && canEquipDropTank(ac, mission || 1)) ? (DROP_TANK_SPEC.count || 2) : 0);
  const initExtFuelMax = pm
    ? (pm.extFuelMax || (initDtCnt * dtUnitFuel))
    : (initDtCnt > 0 ? DROP_TANK_SPEC.totalFuelLb : 0);
  const isReconAir = !!(air && ac && ac.isRecon);
  const isHeliAc = !!(ac && ac.isHeli);
  const effectiveAir = isHeliAc ? false : !!air;
  const reconProf = isReconAir ? getReconSpawnProfile(ac) : null;
  const p = mkAc('player',
    effectiveAir ? [0, isReconAir ? reconProf.altM : 3000, -6000] : [0, ac.gearH || 2.8, AIRPORT.rwStartZ],
    effectiveAir ? [0, 0, isReconAir ? reconProf.spd : 230] : [0, 0, isHeliAc ? 0 : 0.01], {
    ac, loadoutIdx: li, maxAim9: L.aim9 || 0,
    customLoadout: useCustom ? L : null,
    pylonItems: pm && pm.pylonItems ? pm.pylonItems.map((it) => Object.assign({}, it)) : null,
    variantAmmo: pm && pm.variantAmmo ? JSON.parse(JSON.stringify(pm.variantAmmo)) : null,
    staticAsymMomentLb: pm ? (pm.netMomentLb || 0) : 0,
    externalStoreCount: pm ? (pm.externalStoreCount || 0) : (hasExternalStrike ? 1 : 0),
    isAc130,
    c105ReloadT: 0, c105Mode: 'HE',
    c40Clip: 5, c40ReloadT: 0, c40Acc: 0,
    ac130AutoEvadeT: 0, ac130AutoMode: '',
    hasGunPod, externalStrike: hasExternalStrike, stealthLock: effStealthLock,
    hasSdb: !!(L.sdb || L.gbu27 || L.gbu31 || L.gbu32 || L.aasm || L.umpk500 || L.umpk1500 || L.ls6 || L.kggb || L.jsow || L.spear3 || L.b61_13),
    hasGbu27: !!L.gbu27, hasGbu31: !!(L.gbu31 || L.gbu32 || L.aasm), hasGbu32: !!L.gbu32, hasAasm: !!L.aasm,
    hasUmpk500: !!L.umpk500, hasUmpk1500: !!L.umpk1500, hasLs6: !!L.ls6, hasKggb: !!L.kggb,
    hasJsow: !!L.jsow, hasSpear3: !!L.spear3, hasB61_13: !!L.b61_13,
    hasRocket: !!L.rockets, rocketKind: L.rocketKind || (ac && ac.key === 'su25sm3' ? 's8kom' : 'hydra70'), rocketCd: 0,
    hasVikhr: !!L.vikhr, vikhrTgt: null, vikhrLase: null,
    twsSalvo: false, twsSalvoQueue: [], twsPinnedIds: [],
    decoy: ac.towedDecoy ? { active: false, t: 0, pos: [0, 0, 0], ent: null, ready: Array(ac.towedDecoy.charges || 2).fill(0), spec: ac.towedDecoy } : null,
    hasViff: !!ac.hasViff, viffIdx: 0, viffTarget: 0, viffAngle: 0,
    visGear: effectiveAir ? 0 : 1, visTvcPitch: 0, visTvcYaw: 0, visTvcRoll: 0, visReverser: 0,
    hasAgm: !!L.agm, hasKh59: !!L.kh59, hasKh69: !!(L.kh69 || L.scalp || L.jassm || L.lrasm || L.cheonryong || L.taurus), hasScalp: !!L.scalp, hasJassm: !!L.jassm, hasLrasm: !!L.lrasm, hasCheonryong: !!L.cheonryong, hasTaurus: !!L.taurus, hasKh29: !!(L.kh29 || L.slamer), hasSlamEr: !!L.slamer, hasKd88: !!L.hasKd88, hasKh47: !!L.kh47, hasAshm: !!L.ashm,
    hasKh31p: !!(L.kh31p || L.aargm), hasAargm: !!L.aargm, armKind: L.armKind || null,
    hasAdmm: !!(L.admm || L.bmlu), hasBmlu: !!L.bmlu, maxAdmm: (L.admm || L.bmlu) || 0, admmRegenT: -1, admmLocks: [],
    hasUav45: !!L.uav45, uavType: L.uavType || null,
    hasTorpedo: !!L.torpedo, hasAsroc: !!L.asroc, asrocCd: 0, slot6Mode: (L.admm || L.bmlu) ? 'ADMM' : (L.mpbm ? 'MPBM' : L.vikhr ? 'VIKHR' : L.agm ? 'AGM' : (L.kh29 || L.slamer) ? 'KH29' : (L.kh31p || L.aargm) ? 'KH31P' : 'ASROC'), slotMode: {},
    hasAoaLimiter: !!ac.hasAoaLimiter, aoaLimActive: false, aoaLimUsedT: 0, aoaLimCd: 0,
    hasMpbm: !!L.mpbm, maxMpbm: L.mpbm || 0, mpbmRegenT: -1,
    maxAim120: L.aim120 || 0, maxAshm: L.ashm || 0, darkfireRegenT: -1, starfireRegenT: -1,
    hasTls: !!(ac.hasTls || L.hasTls), tls: (ac.hasTls || L.hasTls) ? { state: 'IDLE', timer: 0, cd: 0, aimDir: [0, 0, 1] } : null,
    hasIepws: !!L.hasIepws, iepwsT: 0, iepwsReady: null,
    hasRailgun: !!(ac.hasRailgun || L.hasRailgun),
    railgunSpec: L.railgunSpec || ac.railgunSpec || null,
    rg: (ac.hasRailgun || L.hasRailgun) ? (() => {
      const sp = L.railgunSpec || ac.railgunSpec || RAILGUN;
      const ch = (sp && sp.charges > 1) ? sp.charges : 1;
      const magMax = (sp && sp.magSize > 0) ? sp.magSize : 0;
      return {
        state: 'IDLE', timer: 0, burstLeft: 0, burstT: 0, cd: 0,
        chargeCds: ch > 1 ? Array(ch).fill(0) : null,
        magAmmo: magMax, magMax, magReloading: false,
        holdT: 0, chargedShots: 0, totalBurst: 0, shotsFired: 0, finisherWait: false,
        barrelSide: -1, aimDir: [0, 0, 1],
      };
    })() : null,
    agmKind: L.agmKind || null, slot1: L.aim9Type ? ((!(typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled) && L.aim9Type === 'mica_ir' && micaIrNgUnlocked()) ? 'mica_ir_ng' : L.aim9Type) : null,
    slot2: typeof resolveSlot2Key === 'function' ? resolveSlot2Key(ac, L) : (L.aim120Type ? (L.aim120Type === 'mica_em' && micaEmNgUnlocked() ? 'mica_em_ng' : L.aim120Type) : (L.aim120 > 0 && aim120dUnlocked() ? 'aim120d' : null)),
    slot3: L.aim7Type || ((!(typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled) && L.aim7 > 0 && aim7pUnlocked()) ? 'aim7p' : null),   // agmKind: 6번 슬롯 무장(kab500), slot3: 3번 슬롯 무장(r37)
    side: 0, hp: Math.round(ac.hp * ((typeof getNationDoctrine === 'function' ? getNationDoctrine(ac.key).hullMul : 1) || 1)), thr: effectiveAir ? (isReconAir ? reconProf.thr : 0.8) : 0, fuel: Math.round(ac.fuelLb * ((typeof getNationDoctrine === 'function' ? getNationDoctrine(ac.key).fuelCapMul : 1) || 1) * (getSelectedFuelPct() / 100)), gear: !effectiveAir, fcs: true, brake: false, onGround: !effectiveAir,
    w: [0, 0, 0], wd: [0, 0, 0], st: loadoutStores(ac, L), wsel: isAc130 ? 1 : L.torpedo ? 5 : L.kh47 ? 8 : (L.kh31p || L.aargm || L.mpbm || L.vikhr || L.slamer) ? 6 : L.ashm ? 9 : (L.kh69 || L.scalp || L.jassm || L.lrasm || L.cheonryong || L.taurus) ? 7 : (L.bombs || L.sdb || L.gbu27 || L.gbu31 || L.gbu32 || L.aasm || L.umpk500 || L.umpk1500 || L.ls6 || L.kggb || L.jsow || L.spear3 || L.b61_13 || L.rockets) ? 5 : (L.aim7Type === 'r37' || ((L.aim7Type === 'meteor' || L.aim7Type === 'r27er') && !L.aim120)) ? 3 : (L.aim120 > 0 ? 2 : L.aim7 > 0 ? 3 : L.aim9 > 0 ? 1 : 4), regenT: -1, G: 1, gTime: 0, aoa: 0, jamT: 0,
    bombType: L.bomb || null, bombArms: (L.bombArms || []).slice().sort((a, b) => b - a), bombSide: 1,
    gunAcc: 0, side9: 1, lastSrc: '', radar: { mode: 'RWS', tgt: null, tracks: {}, timer: 0, sttSet: [] }, irLockT: 0, irLockPrev: null, irMode: 'MAN', irLatch: null, irLatchKey: null, irScanT: 0, irScanTgt: null, irRateT: 0, irRateDeg: 0,
    gunHeat: 0, gunLockT: 0, gunOverheated: false,
    sweep: ac.swing ? ac.swing.min : null, sweepTarget: ac.swing ? ac.swing.min : null, sweepAutoMode: !!(ac && ac.swing), morph: ac.morph ? 1 : null, morphTarget: ac.morph ? 1 : null, sdbPts: [], tgpTgt: null, tgpPt: null, tgpMode: 'BORE',
    gen6Override: 'AUTO',
    gen6Trait: (typeof evalGen6Trait === 'function') ? evalGen6Trait(ac.key, { override: 'AUTO', mach: effectiveAir ? 0.72 : 0, altM: effectiveAir ? 3000 : 0, aoaDeg: 0, ab: false, thr: effectiveAir ? 0.8 : 0 }) : null,
    ravenCoreDetached: false,
    ravenCoreDetachT: 0,
    wingAero: (typeof evalWingPlanformAero === 'function') ? evalWingPlanformAero(ac.key, effectiveAir ? 0.72 : 0, 0, ac.swing ? ac.swing.min : null, ac, ac.morph ? 1 : undefined) : null,
    wingFlutter: 0,
    dropTankCount: initDtCnt,
    hasDropTank: initDtCnt > 0,
    extFuel: initExtFuelMax,
    extFuelMax: initExtFuelMax,
    jettisonHoldT: 0, jettisonDone: false,
    hasTfr: typeof hasTfrSystem === 'function' && hasTfrSystem(ac),
    tfrOn: false, tfrRibbon: [], tfrRecBankDeg: 0, tfrDestDist: null, tfrDestBrg: null, tfrDestReached: false,
    hasCcrp: typeof isCcrpBomberAc === 'function' && isCcrpBomberAc(ac),
    ccrp: {
      armed: false,
      qty: typeof CCRP_SPEC !== 'undefined' ? CCRP_SPEC.defaultQty : 4,
      spacing: typeof CCRP_SPEC !== 'undefined' ? CCRP_SPEC.defaultSpacing : 120,
      seqActive: false, seqIdx: 0, seqTotal: 0, seqOffsets: [], seqFwd: null, seqOrigin: null,
      dropCd: 0, lastWarnSec: 99, sol: null,
    },
    flapMode: (typeof hasAutoFlaps === 'function' ? hasAutoFlaps(ac) : (typeof hasCombatFlaps === 'function' && hasCombatFlaps(ac))) ? 'AUTO' : (!effectiveAir ? 'TAKEOFF' : 'UP'),
    activeFlap: !effectiveAir ? 'TAKEOFF' : 'UP',
    flapDCl0: !effectiveAir ? 0.24 : 0, flapDClMax: !effectiveAir ? 0.28 : 0, flapDStall: !effectiveAir ? 2.5 * D2R : 0, flapDCd: !effectiveAir ? 0.0125 : 0, flapTurnMul: !effectiveAir ? 1.05 : 1.0,
    gunRecoilActive: false, gunRecoilN: 0, asymRollTrim: 0,
    gunBelt: (typeof getSavedGunBeltKey === 'function') ? getSavedGunBeltKey(ac) : 'UNI',
    engFuelCut: { L: false, R: false },
    engExtinguished: { L: false, R: false },
    engExploded: { L: false, R: false },
    engFireSec: { L: 0, R: 0 },
    engThermalDmg: { L: null, R: null },
    engSpoolT: { L: 0, R: 0 },
  });
  if (p.pylonItems) recalcPlayerPylonState(p);
  if (!effectiveAir) p.f = V.norm([0, 0, 1]);
  if (isHeliAc && typeof initHeliState === 'function') initHeliState(p, false);
  return p;
}

function normalizeSwing(ac) {
  if (!ac || !ac.swing) return null;
  const sw = ac.swing;
  const min = Number.isFinite(sw.min) ? sw.min : 20;
  const max = Number.isFinite(sw.max) ? Math.max(min + 1, sw.max) : Math.max(min + 1, 68);
  const aStallBase = Number.isFinite(ac.aStall) ? (ac.aStall > 1.4 ? ac.aStall * D2R : ac.aStall) : 20 * D2R;
  const maxAoABase = Number.isFinite(ac.maxAoA) ? (ac.maxAoA > 1.6 ? ac.maxAoA * D2R : ac.maxAoA) : 26 * D2R;
  sw.min = min;
  sw.max = max;
  if (!Number.isFinite(sw.rate) || sw.rate <= 0) sw.rate = 8.0;
  if (!Array.isArray(sw.presets) || !sw.presets.length || !sw.presets.every(Number.isFinite)) {
    sw.presets = [min, Math.round((min + max) * 0.5), max];
  }
  const mMin = Number.isFinite(sw.autoMachMin) ? sw.autoMachMin : (Number.isFinite(sw.m0) ? sw.m0 : 0.52);
  const mMax = Number.isFinite(sw.autoMachMax) ? sw.autoMachMax : (Number.isFinite(sw.m1) ? sw.m1 : 1.10);
  sw.autoMachMin = mMin;
  sw.autoMachMax = mMax > mMin + 0.05 ? mMax : mMin + 0.55;
  if (!Number.isFinite(sw.cd0Max)) sw.cd0Max = (ac.cd0 || 0.02) * 0.76;
  if (!Number.isFinite(sw.clAMax)) sw.clAMax = (ac.clA || 4.0) * 0.68;
  if (!Number.isFinite(sw.aStallMax)) sw.aStallMax = aStallBase * 0.72;
  else if (sw.aStallMax > 1.4) sw.aStallMax *= D2R;
  if (!Number.isFinite(sw.clMaxMax)) sw.clMaxMax = (ac.clMax || 1.4) * 0.70;
  if (!Number.isFinite(sw.maxAoAMax)) sw.maxAoAMax = maxAoABase * 0.72;
  else if (sw.maxAoAMax > 1.6) sw.maxAoAMax *= D2R;
  if (!Number.isFinite(sw.rollMul)) sw.rollMul = 1.25;
  return sw;
}

function normalizeAircraftSpecs() {
  if (typeof AIRCRAFT === 'undefined') return;
  for (const k in AIRCRAFT) {
    const ac = AIRCRAFT[k];
    if (!ac) continue;
    if (Number.isFinite(ac.aStall) && ac.aStall > 1.4) ac.aStall *= D2R;
    if (Number.isFinite(ac.maxAoA) && ac.maxAoA > 1.6) ac.maxAoA *= D2R;
    if (Number.isFinite(ac.fcsAoA) && ac.fcsAoA > 1.6) ac.fcsAoA *= D2R;
    if (ac.swing) normalizeSwing(ac);
  }
}

function swingAero(p) {
  const ac = p.ac, sw = ac && ac.swing ? normalizeSwing(ac) : null;
  if (!sw) return { cd0: ac.cd0, clA: ac.clA, aStall: ac.aStall, clMax: ac.clMax, maxAoA: ac.maxAoA, rollMul: 1 };
  const sweepCur = Number.isFinite(p.sweep) ? p.sweep : sw.min;
  const t = clamp((sweepCur - sw.min) / Math.max(1e-3, sw.max - sw.min), 0, 1), lerp = (a, b) => a + (b - a) * t;
  return {
    cd0: lerp(ac.cd0, sw.cd0Max), clA: lerp(ac.clA, sw.clAMax), aStall: lerp(ac.aStall, sw.aStallMax),
    clMax: lerp(ac.clMax, sw.clMaxMax), maxAoA: lerp(ac.maxAoA, sw.maxAoAMax), rollMul: lerp(1, sw.rollMul),
  };
}

function swingAutoTarget(ac, mach) {
  const sw = normalizeSwing(ac);
  if (!sw) return 0;
  const mVal = Number.isFinite(mach) ? mach : 0.6;
  const t = clamp((mVal - sw.autoMachMin) / Math.max(0.05, sw.autoMachMax - sw.autoMachMin), 0, 1), s = t * t * (3 - 2 * t);
  return sw.min + (sw.max - sw.min) * s;
}

// 가변 전진익(morph): 데이터는 검증을 통과한 것만 쓴다. swing과 달리 누락 필드를 조용히 채우지 않는다 (null이면 audit 실패).
//  전개율 1 = 전개, 0 = 수납. 순수 자동 제어이며 조종사 수동 조작이 없다.
function getMorphSpec(ac) {
  const m = ac && ac.morph;
  if (!m || typeof m !== 'object') return null;
  const ok = Number.isFinite(m.rate) && m.rate > 0
    && Number.isFinite(m.machExtend) && Number.isFinite(m.machFold) && m.machFold > m.machExtend + 0.05
    && Number.isFinite(m.aoaHoldDeg) && m.aoaHoldDeg >= 0
    && Number.isFinite(m.stealthFoldMul) && m.stealthFoldMul > 0 && m.stealthFoldMul <= 1;
  return ok ? m : null;
}
// 목표 전개율: 마하가 machExtend 이하면 1(전개), machFold 이상이면 0(수납), 사이는 smoothstep. 고받음각 기동(aoaHoldDeg-4° ~ aoaHoldDeg)에서는 전개를 유지한다.
function morphAutoTarget(ac, mach, aoaDeg) {
  const m = getMorphSpec(ac);
  if (!m) return 1;
  const M = Number.isFinite(mach) ? mach : 0.6;
  const t = clamp((M - m.machExtend) / (m.machFold - m.machExtend), 0, 1);
  const machTarget = 1 - t * t * (3 - 2 * t);
  const hold = m.aoaHoldDeg > 0 ? clamp((Math.abs(aoaDeg || 0) - (m.aoaHoldDeg - 4)) / 4, 0, 1) : 0;
  return Math.max(machTarget, hold);
}
// 전개율에 따른 스텔스 탐지거리 배율: 전개 1.0 ~ 수납 stealthFoldMul (수납하면 반사면적이 줄어든다)
function morphStealthMul(e) {
  const ac = e && (e.ac || ((e.acKey && typeof AIRCRAFT !== 'undefined') ? AIRCRAFT[e.acKey] : null));
  const m = getMorphSpec(ac);
  if (!m) return 1.0;
  const t = Number.isFinite(e.morph) ? clamp(e.morph, 0, 1) : 1.0;
  return m.stealthFoldMul + (1 - m.stealthFoldMul) * t;
}
// 애프터버너 장비 보유 여부. noAb 플래그가 없어도 습식 추력이 건식과 같으면(1~2세대 클래식 등) AB는 없다 (noAb는 아음속 공격기 판정 등 다른 분기에도 쓰여 클래식 기체에는 붙이지 않는다).
function hasAfterburnerAc(ac) {
  return !!ac && !ac.noAb && ac.wetN > ac.dryN * 1.001;
}
function cycleSweep(W) {
  const p = W.player, sw = p && p.ac && p.ac.swing ? normalizeSwing(p.ac) : null; if (!sw) return;
  if (p.sweepAutoMode) { p.sweepAutoMode = false; p.sweepTarget = sw.presets[0]; msg(W, '날개 후퇴각 → ' + p.sweepTarget + '°(수동)', 2); return; }
  const curTarget = Number.isFinite(p.sweepTarget) ? p.sweepTarget : sw.presets[0];
  const i = sw.presets.findIndex((v) => Math.abs(v - curTarget) < 1);
  if (i < 0 || i >= sw.presets.length - 1) { p.sweepAutoMode = true; msg(W, '날개 후퇴각 → AUTO(속도에 따라 자동 조절)', 3); return; }
  p.sweepTarget = sw.presets[i + 1];
  msg(W, '날개 후퇴각 → ' + p.sweepTarget + '°(수동)', 2);
}

function cycleGen6TraitMode(W) {
  const p = W && W.player;
  if (!p || !p.ac || typeof getGen6TraitSpec !== 'function') return false;
  const spec = getGen6TraitSpec(p.ac.key);
  if (!spec) return false;
  const cur = p.gen6Override || 'AUTO';
  const next = cur === 'AUTO' ? 'A' : cur === 'A' ? 'B' : 'AUTO';
  p.gen6Override = next;
  const spd = V.len(p.vel || [0, 0, 0]);
  const alt = (p.pos && p.pos[1]) || 0;
  const M = spd / soundSpd(alt);
  if (typeof evalGen6Trait === 'function') {
    p.gen6Trait = evalGen6Trait(p.ac.key, {
      override: next,
      mach: M,
      altM: alt,
      aoaDeg: (p.aoa || 0) * R2D,
      ab: !!p.ab,
      thr: p.thr || 0,
      tgtDistM: p._gen6TgtDistM != null ? p._gen6TgtDistM : 999999,
    });
  }
  const active = p.gen6Trait;
  if (next === 'AUTO') {
    call(W, `${spec.short}: AUTO (${active ? active.label : spec.modeA.label})`, '#7dd3fc');
    msg(W, `[${spec.name}] 자동 적응 모드(AUTO) 복귀 — 비행 조건에 따라 자동 최적화`, 2.6);
  } else {
    const m = next === 'A' ? spec.modeA : spec.modeB;
    call(W, `${spec.short}: ${m.label} [MAN]`, m.color || '#fb923c');
    msg(W, `[${spec.name}] 수동 고정 → ${m.ko}(${m.label}): ${m.desc}`, 3.0);
  }
  return true;
}

function cycleFlap(W, dir) {
  const p = W.player; if (!p || !p.alive) return;
  const canAuto = typeof hasAutoFlaps === 'function' ? hasAutoFlaps(p.ac) : (typeof hasCombatFlaps === 'function' && hasCombatFlaps(p.ac));
  const order = typeof getFlapModeOrder === 'function' ? getFlapModeOrder(p.ac) : ['UP', 'TAKEOFF', 'LANDING'];
  const cur = p.flapMode || (canAuto ? 'AUTO' : (p.onGround ? 'TAKEOFF' : 'UP'));
  const step = dir === -1 ? -1 : 1;
  const idx = order.indexOf(cur);
  const next = order[((idx >= 0 ? idx : 0) + step + order.length) % order.length];
  p.flapMode = next;
  const desc = next === 'AUTO'
    ? 'AUTO (고도·속도·기어·적기 거리 기반 자동 최적 제어)'
    : (typeof FLAP_SPEC !== 'undefined' && FLAP_SPEC.modes[next] ? FLAP_SPEC.modes[next].label : next);
  call(W, `FLAPS: ${next}`, '#8de4ff');
  msg(W, `플랩 모드 전환 → ${desc}`, 2.5);
}

function resolveActiveFlap(W, p) {
  const canAuto = typeof hasAutoFlaps === 'function' ? hasAutoFlaps(p.ac) : (typeof hasCombatFlaps === 'function' && hasCombatFlaps(p.ac));
  const canCombat = typeof hasCombatFlaps === 'function' && hasCombatFlaps(p.ac);
  let mode = p.flapMode || (canAuto ? 'AUTO' : (p.onGround ? 'TAKEOFF' : 'UP'));
  if (!canAuto && mode === 'AUTO') mode = p.onGround ? 'TAKEOFF' : 'UP';
  p.flapMode = mode;
  if (mode !== 'AUTO') return (!canCombat && mode === 'COMBAT') ? 'TAKEOFF' : mode;
  // FCS 컴퓨터 완파 시 AUTO 플랩 자동 스케줄링 동결 (현재 전개 상태 유지, 수동 전환은 가능)
  if (p.subsys && p.subsys.computer && p.subsys.computer.dead) {
    return p.activeFlap || 'UP';
  }

  const spd = V.len(p.vel), spdKt = spd * 1.944, alt = p.pos[1];
  const agl = Math.max(0, alt - terrainH(p.pos[0], p.pos[2]));
  const M = spd / soundSpd(alt);

  if (p.onGround) return 'TAKEOFF';
  if (p.gear) {
    if ((W.phase === 'LANDING' || agl < 650 || p.vel[1] < -2.5) && spdKt < 255) return 'LANDING';
    if (agl < 320 && spdKt < 275) return 'TAKEOFF';
  }
  // 초음속 또는 고속 순항 시 항력 최소화를 위해 즉시 수납(UP)
  if (M >= 0.90 || spdKt > 450) return 'UP';

  // 주변 적기와의 최근접 거리 확인
  let nearEnemyD = Infinity;
  for (const e of [...(W.escorts || []), ...(W.bombers || [])]) {
    if (e.alive && !e.isAasPart && !e.isSubPart) {
      const d = V.dist(e.pos, p.pos);
      if (d < nearEnemyD) nearEnemyD = d;
    }
  }
  const vsp = vSpeeds(p);
  // 저속 실속 위험 영역에서는 고양력 이륙 플랩으로 양력 보강
  if (spdKt < vsp.vs * 1.22 && agl < 1500) return 'TAKEOFF';
  // 적기가 근접 교전 거리(6.8km 이내)에 있거나, 중·저속에서 고받음각/고G 선회 기동 중일 때 전투 플랩(COMBAT) 자동 전개
  if ((nearEnemyD <= 6800 && spdKt < 415) || (spdKt < 365 && (Math.abs(p.aoa) > 8.0 * D2R || p.G > 3.1))) {
    return canCombat ? 'COMBAT' : 'TAKEOFF';
  }
  return 'UP';
}

function stepFlaps(W, p, dt) {
  const targetKey = resolveActiveFlap(W, p);
  p.activeFlap = targetKey;
  const fModes = (typeof FLAP_SPEC !== 'undefined' && FLAP_SPEC.modes) || {};
  const tgt = fModes[targetKey] || { dCl0: 0, dClMax: 0, dStallDeg: 0, dCd: 0, turnRateBonus: 1.0 };
  const rate = ((typeof FLAP_SPEC !== 'undefined' && FLAP_SPEC.rate) || 1.8) * dt;
  const lerpStep = (cur, goal) => cur + (goal - cur) * Math.min(1, rate * 3.5);
  p.flapDCl0    = lerpStep(p.flapDCl0 || 0, tgt.dCl0);
  p.flapDClMax  = lerpStep(p.flapDClMax || 0, tgt.dClMax);
  p.flapDStall  = lerpStep(p.flapDStall || 0, (tgt.dStallDeg || 0) * D2R);
  p.flapDCd     = lerpStep(p.flapDCd || 0, tgt.dCd);
  p.flapTurnMul = lerpStep(p.flapTurnMul || 1, tgt.turnRateBonus || 1.0);
}

function applyStoreReleaseRollImpulse(p, weightLb, sideSign, armFactor) {
  if (!p || !p.alive || p.onGround || !weightLb) return;
  const isInternal = !!(typeof STORES !== 'undefined' && STORES.internalAc && STORES.internalAc.includes(p.ac.key));
  const effArm = isInternal ? Math.min(armFactor || 0.15, 0.15) : (armFactor != null ? armFactor : 0.6);
  const mStoreKg = weightLb * LB;
  const yArmM = effArm * 3.8; // 동체 중심선으로부터 날개 파일런까지의 모멘트 팔 길이(m)
  const mAcKg = (p.ac.emptyLb || 25000) * LB;
  const spanHalf = Math.sqrt((p.ac.S || 45) * 3.2) * 0.5;
  const Ixx = Math.max(16000, mAcKg * Math.pow(spanHalf * 0.36, 2)); // 기체 롤 관성모멘트(kg·m²)
  // 공격기(A-10C, Su-24M, Su-34)는 무장 투하 자동 트림 보상기(Auto-Trim Compensator)가 비대칭 롤 모멘트의 82%를 즉시 상쇄
  const isAtk = typeof isAttackAc === 'function' && isAttackAc(p.ac);
  const compMul = isAtk ? (1 - ((typeof ATTACK_ARMOR_SPEC !== 'undefined' && ATTACK_ARMOR_SPEC.autoTrimRollComp) || 0.82)) : 1.0;
  // 우측(+1) 무장이 떨어지면 좌측이 무거워져 좌측(-1)으로 롤 충격 발생
  const dOmega = ((mStoreKg * G0 * yArmM * 0.55) / Ixx) * (-sideSign) * compMul;
  p.w[2] = (p.w[2] || 0) + dOmega;
  p.asymRollTrim = clamp((p.asymRollTrim || 0) + dOmega * 0.42, -0.50, 0.50);
}

function bombLb(p) {
  const raw = p.bombType && BOMB[p.bombType] ? BOMB[p.bombType].lb * (p.st.bomb || 0) : 0;
  return (p.ac && p.ac.key === 'bm335') ? Math.min(raw, 65000) : raw;
}

function collectStoreItems(p, includeMissiles) {
  const s = p.st || {}, ac = p.ac || AIRCRAFT.f16;
  const isInternal = !!(STORES.internalAc && STORES.internalAc.includes(ac.key));
  const items = []; // 각 원소: { lb, arm, cdA }

  // 커스텀 파일런 모드: 각 스테이션별 잔여 무장·위치(arm)·내부/외부 항력(cdA)을 그대로 집계
  if (p.pylonItems && p.pylonItems.length) {
    let activeDt = 0;
    for (const it of p.pylonItems) {
      if (it.cat === 'droptank' && it.qty > 0) activeDt += it.qty;
    }
    const emptyTankLb = (typeof DROP_TANK_SPEC !== 'undefined' && DROP_TANK_SPEC.emptyTankLb) ? DROP_TANK_SPEC.emptyTankLb : 240;
    const perTankLb = emptyTankLb + (activeDt > 0 ? (p.extFuel || 0) / activeDt : 0);
    for (const it of p.pylonItems) {
      if (!(it.qty > 0)) continue;
      if (!includeMissiles && it.cat !== 'bomb' && it.cat !== 'droptank') continue;
      const absArm = it.zone === 'internal' ? Math.min(Math.abs(it.arm || 0), 0.16) : Math.abs(it.arm || 0);
      const rawLb = it.cat === 'droptank' ? perTankLb : (it.unitLb || 0);
      const lb = (ac.key === 'bm335' && it.cat === 'bomb') ? Math.min(rawLb, 1300) : rawLb;
      const cdA = it.zone === 'internal' ? 0 : (it.unitCdA || 0);
      for (let i = 0; i < it.qty; i++) {
        items.push({ lb, arm: absArm, cdA });
      }
    }
    return items;
  }

  // 1) 자유낙하 폭탄 (전 난이도 공통 적용)
  const nb = s.bomb || 0;
  if (p.bombType && BOMB[p.bombType] && nb > 0) {
    const B = BOMB[p.bombType];
    const arms = p.bombArms || [];
    const perLb = ac.key === 'bm335' ? Math.min(B.lb, 1300) : B.lb;
    const perCda = (isInternal || ac.internalBombBay) ? 0 : B.cdA;   // internalBombBay: 폭탄만 내부창에 싣는 기체(XB-70A) — 조파항력 감소(internalAc)는 받지 않는다
    for (let i = 0; i < nb; i++) {
      const arm = arms[i] != null ? arms[i] : 0.6;
      items.push({ lb: perLb, arm, cdA: perCda });
    }
  }

  // 보조 연료탱크(Drop Tanks): 투하하기 전까지 모든 난이도에서 탱크 자체 구조 중량 + 잔여 외부 연료 중량 및 기생항력 발생!
  if (p.hasDropTank && typeof DROP_TANK_SPEC !== 'undefined') {
    const dtCnt = p.dropTankCount || DROP_TANK_SPEC.count || 2;
    const perTankLb = DROP_TANK_SPEC.emptyTankLb + ((p.extFuel || 0) / Math.max(1, dtCnt));
    for (let i = 0; i < dtCnt; i++) {
      items.push({ lb: perTankLb, arm: DROP_TANK_SPEC.arm || 0.48, cdA: DROP_TANK_SPEC.cdAPerTank || 0.016 });
    }
  }
  if (!includeMissiles) return items;

  // 2) 미사일 및 유도무장 (중량별 파일런 암 & 기생항력 계수 동적 산출)
  const cdaK = STORES.cdAPerLb || 0.000009;
  const armsCfg = STORES.missileArm || {};
  const addMsl = (count, lb, armList, forceExternal) => {
    const n = count || 0;
    if (n <= 0 || !lb) return;
    const arr = armList && armList.length ? armList : [0.5];
    const internal = isInternal && !forceExternal;
    for (let i = 0; i < n; i++) {
      const baseArm = arr[i] != null ? arr[i] : arr[arr.length - 1];
      // 내부 무장창 수납 무장은 동체 중심 가까이에 위치하므로 롤 관성 팔 길이가 짧고 외부 기생항력이 0이다.
      const arm = internal ? Math.min(baseArm, 0.18) : baseArm;
      const cdA = internal ? 0 : lb * cdaK;
      items.push({ lb, arm, cdA });
    }
  };

  const w1 = WPN[resolveIrWpnKey(p)] || WPN.aim9;
  const w2 = p.slot2 && WPN[p.slot2] ? WPN[p.slot2] : WPN.aim120;
  const w3 = p.slot3 && WPN[p.slot3] ? WPN[p.slot3] : WPN.aim7;
  const arm3 = p.slot3 === 'r37' ? (armsCfg.r37 || armsCfg.aim7) : armsCfg.aim7;

  addMsl(s.aim9, w1.lb, armsCfg.aim9, false);
  // F-15EX처럼 aim120Penalty가 별도로 정의된 기체도 HARD/ACE에서는 실제 중량 공식에 통합하되 과적재 추가 계수와 자연스럽게 연동
  if (!ac.aim120Penalty) addMsl(s.aim120, w2.lb, armsCfg.aim120, false);
  else addMsl(s.aim120, w2.lb * 0.45, armsCfg.aim120, false);
  addMsl(s.aim7, w3.lb, arm3, false);
  addMsl(s.agm, agmSpec(p).lb, armsCfg.agm, false);
  addMsl(s.sdb, sdbSpec(p).lb, p.hasKggb ? (armsCfg.kggb || armsCfg.sdb) : (p.hasGbu27 ? (armsCfg.gbu27 || armsCfg.gbu31) : p.hasGbu31 ? armsCfg.gbu31 : armsCfg.sdb), !!(p.hasKggb || p.externalStrike));
  addMsl(s.kh59, KH59.lb, armsCfg.kh59, true);
  addMsl(s.kh69, kh69Spec(p).lb, p.hasTaurus ? (armsCfg.taurus || armsCfg.kh69) : p.hasCheonryong ? (armsCfg.cheonryong || armsCfg.kh69) : armsCfg.kh69, !!(p.hasCheonryong || p.hasTaurus || p.externalStrike));
  addMsl(s.kh29, kh29Spec(p).lb, p.hasSlamEr ? (armsCfg.slamer || armsCfg.kh29) : armsCfg.kh29, true);
  if ((s.kh47 || 0) > 0 && kh47Spec(p).isSkybolt) {
    // GAM-87 Skybolt-C: 외부 탑재 대형 탄도탄 — 1발당 전용 항력면적(SKYBOLT.cdA)
    const arrSb = armsCfg.kh47 && armsCfg.kh47.length ? armsCfg.kh47 : [0.5];
    for (let i = 0; i < s.kh47; i++) items.push({ lb: SKYBOLT.lb, arm: arrSb[i] != null ? arrSb[i] : arrSb[arrSb.length - 1], cdA: SKYBOLT.cdA });
  } else addMsl(s.kh47, KH47.lb, armsCfg.kh47, true);
  addMsl(s.ashm, (typeof ashmSpec === 'function' ? ashmSpec(p.ac).lb : ASHM.lb), armsCfg.ashm, true); // 대형 대함미사일은 외부 파일런 장착
  addMsl(s.kh31p, armSpec(p).lb, p.hasAargm ? armsCfg.aargm : armsCfg.kh31p, !p.hasAargm);
  addMsl(s.admm, p.hasBmlu ? (typeof BMLU_SPEC !== 'undefined' ? BMLU_SPEC.lb : 18) : (typeof ADMM_SPEC !== 'undefined' ? ADMM_SPEC.lb : 85), p.hasBmlu ? armsCfg.bmlu : armsCfg.admm, false);
  const uavLb = (p.uavType === 'raven_plsl' && typeof RAVEN_UAV_SPEC !== 'undefined')
    ? RAVEN_UAV_SPEC.lb
    : ((p.uavType === 'x40tls' && typeof X40_TLS_UAV_SPEC !== 'undefined') ? X40_TLS_UAV_SPEC.lb : (typeof UAV45_SPEC !== 'undefined' ? UAV45_SPEC.lb : 450));
  addMsl(s.uav45, uavLb, armsCfg.uav45, true);
  addMsl(s.mpbm, (typeof MPBM_SPEC !== 'undefined' ? MPBM_SPEC.lb : 620), armsCfg.mpbm, true);
  addMsl(s.torpedo, (typeof TORPEDO_SPEC !== 'undefined' ? TORPEDO_SPEC.lb : 608), armsCfg.torpedo, false);
  if (p.hasAsroc) addMsl(1, (typeof ASROC_SPEC !== 'undefined' ? ASROC_SPEC.lb : 180), armsCfg.asroc, true);
  if (p.hasGunPod) addMsl(1, GAU22_POD.lb, armsCfg.gunPod, true); // 외장 스텔스 건포드는 동체 하부 외부 장착

  return items;
}

function massKg(p) {
  let weaponsLb = 0;
  let dropTankLb = 0;
  if (p.pylonItems && p.pylonItems.length) {
    let activeDt = 0;
    for (const it of p.pylonItems) {
      if (!(it.qty > 0)) continue;
      if (it.cat === 'droptank') activeDt += it.qty;
      else weaponsLb += (it.unitLb || 0) * it.qty;
    }
    const emptyTankLb = (typeof DROP_TANK_SPEC !== 'undefined' && DROP_TANK_SPEC.emptyTankLb) ? DROP_TANK_SPEC.emptyTankLb : 240;
    dropTankLb = activeDt > 0 ? (activeDt * emptyTankLb + (p.extFuel || 0)) : 0;
  } else {
    const s = p.st || {};
    const w1 = WPN[resolveIrWpnKey(p)] || WPN.aim9;
    const w2 = p.slot2 && WPN[p.slot2] ? WPN[p.slot2] : WPN.aim120;
    const w3 = p.slot3 && WPN[p.slot3] ? WPN[p.slot3] : WPN.aim7;
    weaponsLb =
      w1.lb * (s.aim9 || 0) +
      w2.lb * (s.aim120 || 0) +
      w3.lb * (s.aim7 || 0) +
      agmSpec(p).lb * (s.agm || 0) +
      sdbSpec(p).lb * (s.sdb || 0) +
      KH59.lb * (s.kh59 || 0) +
      kh69Spec(p).lb * (s.kh69 || 0) +
      KH29.lb * (s.kh29 || 0) +
      (kh47Spec(p).isSkybolt ? SKYBOLT.lb : KH47.lb) * (s.kh47 || 0) +
      (typeof ashmSpec === 'function' ? ashmSpec(p.ac).lb : ASHM.lb) * (s.ashm || 0) +
      armSpec(p).lb * (s.kh31p || 0) +
      (p.hasBmlu ? (typeof BMLU_SPEC !== 'undefined' ? BMLU_SPEC.lb : 18) : (typeof ADMM_SPEC !== 'undefined' ? ADMM_SPEC.lb : 85)) * (s.admm || 0) +
      ((p.uavType === 'raven_plsl' && typeof RAVEN_UAV_SPEC !== 'undefined') ? RAVEN_UAV_SPEC.lb : ((p.uavType === 'x40tls' && typeof X40_TLS_UAV_SPEC !== 'undefined') ? X40_TLS_UAV_SPEC.lb : (typeof UAV45_SPEC !== 'undefined' ? UAV45_SPEC.lb : 450))) * (s.uav45 || 0) +
      (typeof MPBM_SPEC !== 'undefined' ? MPBM_SPEC.lb : 620) * (s.mpbm || 0) +
      (typeof TORPEDO_SPEC !== 'undefined' ? TORPEDO_SPEC.lb : 608) * (s.torpedo || 0) +
      (p.hasAsroc ? (typeof ASROC_SPEC !== 'undefined' ? ASROC_SPEC.lb : 180) : 0) +
      (p.hasGunPod ? GAU22_POD.lb : 0) +
      (s.rocket || 0) * 26 +
      (s.vikhr || 0) * 99 +
      bombLb(p);
    const dtCnt = p.dropTankCount || (typeof DROP_TANK_SPEC !== 'undefined' ? DROP_TANK_SPEC.count : 2);
    dropTankLb = (p.hasDropTank && typeof DROP_TANK_SPEC !== 'undefined')
      ? (dtCnt * DROP_TANK_SPEC.emptyTankLb + (p.extFuel || 0))
      : 0;
  }
  const effFuelLb = p.ac.cordiumFuelWeightLb != null ? Math.min(p.fuel || 0, p.ac.cordiumFuelWeightLb) : (p.fuel || 0);
  const coreMassMul = (p.ac && p.ac.key === 'adf11f' && p.ravenCoreDetached && typeof RAVEN_CORE_SPEC !== 'undefined') ? (RAVEN_CORE_SPEC.massMul || 0.56) : 1.0;
  return (p.ac.emptyLb * coreMassMul + effFuelLb + weaponsLb + dropTankLb) * LB;
}

function storesAgility(p, diffKey) {
  const ac = p.ac || AIRCRAFT.f16, e = ac.emptyLb;
  const hardMode = typeof isHardStoresPenalty === 'function' ? isHardStoresPenalty(diffKey) : false;
  const items = collectStoreItems(p, hardMode);

  let res = { massRatio: 1, roll: 1, pitch: 1, yaw: 1, totalLb: 0, stDrag: 0, hardMode };
  if (items.length) {
    let rp = 0, pp = 0, sw = 0, totalLb = 0, cdASum = 0;
    for (const it of items) {
      rp += (it.lb / e) * it.arm * it.arm;
      pp += (it.lb / e) * STORES.pitchArm;
      sw += it.lb / e;
      totalLb += it.lb;
      cdASum += it.cdA || 0;
    }
    const mr = 1 + sw;
    res = {
      massRatio: mr,
      roll: 1 / (mr * (1 + rp * STORES.rollK)),
      pitch: 1 / (mr * (1 + pp * STORES.pitchK)),
      yaw: 1 / mr,
      totalLb,
      stDrag: (cdASum * STORES.dragMul) / ac.S,
      hardMode
    };
  }
  // F-15EX AIM-120 과적재 전용 페널티 연동
  if (ac.aim120Penalty && p.st && p.st.aim120 > 0) {
    const pen = ac.aim120Penalty, frac = clamp(p.st.aim120 / pen.atFull, 0, 1);
    const w2 = p.slot2 && WPN[p.slot2] ? WPN[p.slot2] : WPN.aim120;
    const amraamLb = w2.lb * p.st.aim120;
    const amraamDrag = hardMode ? ((amraamLb * (STORES.cdAPerLb || 0.000009) * STORES.dragMul) / ac.S) : 0;
    res = {
      massRatio: res.massRatio,
      roll: res.roll * (1 - pen.capRoll * frac),
      pitch: res.pitch * (1 - pen.capPitch * frac),
      yaw: res.yaw * (1 - pen.capYaw * frac),
      totalLb: res.totalLb + (hardMode ? amraamLb * 0.55 : amraamLb),
      stDrag: res.stDrag + amraamDrag,
      hardMode
    };
  }
  // 연료 경량화 기동성 보너스: 연료가 소모되거나 출격 시 덜 싣고 나올수록 피치/롤/요 기동성이 점차 상승!
  const maxFuelRef = Math.max(1, (ac.fuelLb || 10000) * ((typeof getNationDoctrine === 'function' ? getNationDoctrine(ac.key).fuelCapMul : 1) || 1));
  const curFuelLb = (p.fuel != null ? p.fuel : maxFuelRef) + (p.hasDropTank ? (p.extFuel || 0) : 0);
  const fuelRatio = clamp(curFuelLb / maxFuelRef, 0, 1.35);
  const fuelWeightShare = clamp((ac.fuelLb || 10000) / Math.max(4000, ac.emptyLb || 20000), 0.18, 0.75);
  const lightBonus = (1 - fuelRatio) * (0.15 + 0.15 * fuelWeightShare); // 만재 0% -> 50% 연료 시 +10~13% -> 10% 연료 시 +18~24% 기동성 증가
  res.roll = Math.max(0.25, res.roll * (1 + lightBonus * 1.12));
  res.pitch = Math.max(0.25, res.pitch * (1 + lightBonus));
  res.yaw = Math.max(0.25, res.yaw * (1 + lightBonus * 0.85));
  res.fuelLightBonus = lightBonus;
  return res;
}

function rollSpawn(opt, rng) {   // rng: [최소, 최대] m (생략 시 SPAWN 범위). 난수 소비 횟수는 동일
  const azDeg = opt.spawnAz != null ? opt.spawnAz : rsym(SPAWN.azDeg);
  const range = opt.spawnRange != null ? opt.spawnRange : (rng ? rng[0] : SPAWN.rangeMin) + rnd() * ((rng ? rng[1] : SPAWN.rangeMax) - (rng ? rng[0] : SPAWN.rangeMin));
  const az = azDeg * D2R, out = [Math.sin(az), 0, Math.cos(az)];   // 기지 -> 스폰 방향
  const fwd = V.mul(out, -1);                                        // 폭격기 진행 방향 (기지 직진)
  return { azDeg, range, out, fwd, side: [-fwd[2], 0, fwd[0]] };
}

const BOMBER_FORMS = ['LINE', 'COLUMN', 'DIAMOND', 'ECHELON'];

const ESCORT_FORMS = ['WINGS', 'ONE_SIDE', 'VANGUARD', 'REAR'];

function rollFormation(opt) {
  const mir = rnd() < 0.5 ? -1 : 1, s = 350 + rnd() * 250, d = 300 + rnd() * 400, dc = 500 + rnd() * 400;
  const bf = opt.bomberForm || BOMBER_FORMS[(rnd() * BOMBER_FORMS.length) | 0];
  let b;
  if (bf === 'LINE') b = [0, 1, 2, 3].map((i) => [-(i % 2) * d, (i - 1.5) * s]);          // 횡대 (지그재그)
  else if (bf === 'COLUMN') b = [0, 1, 2, 3].map((i) => [-i * dc, rsym(80)]);              // 종대
  else if (bf === 'DIAMOND') b = [[0, 0], [-d, -s], [-d, s], [-2 * d, 0]];                 // 다이아몬드
  else b = [0, 1, 2, 3].map((i) => [-i * d, i * s]);                                       // 사선(에셜론)
  const cf = b.reduce((a, p) => a + p[0], 0) / 4, cs = b.reduce((a, p) => a + p[1] * mir, 0) / 4;
  const bombers = b.map(([fo, so]) => ({ fo: fo - cf, so: so * mir - cs })).sort((x, y) => y.fo - x.fo);

  const ef = opt.escortForm || ESCORT_FORMS[(rnd() * ESCORT_FORMS.length) | 0];
  const L = 3000 + rnd() * 1500, F = 3000 + rnd() * 3000, w = 900 + rnd() * 1200, side = rnd() < 0.5 ? -1 : 1;
  let e;
  if (ef === 'WINGS') e = [[F, -L], [F - rnd() * 800, L]];                                  // 전방 좌우
  else if (ef === 'ONE_SIDE') e = [[F, side * L], [F - 2500 - rnd() * 1500, side * L]];     // 한쪽 측방 2기
  else if (ef === 'VANGUARD') e = [[F + 2500, -w], [F + 2500, w]];                          // 전방 선행
  else e = [[-F - 1500, -w * 1.3], [-F - 1500, w * 1.3]];                                   // 후방
  const escorts = e.map(([fo, so]) => ({ fo, so, y: 5600 + rnd() * 1700 }));
  return { bf, ef, bombers, escorts };
}

function newWorld(opt) {
  opt = opt || {}; _id = 0;
  if (typeof normalizeAircraftSpecs === 'function') normalizeAircraftSpecs();
  if (opt.difficulty && typeof setDifficulty === 'function') setDifficulty(opt.difficulty);
  if (opt.seed != null) setSeed(opt.seed);
  const mission = [1, 2, 3, 4, 5, 5.5, 5.6, 6, 6.5, 7, 8, 9, 10, 11, 12, 13].includes(opt.mission) ? opt.mission : 1;
  if (mission === 5.5) opt.aircraft = 'f35c_nuke';         // 미션 5.5(구 4.5)는 F-35C(B61-12 전술핵 1발, 자위 무장 없음) 고정
  if (mission === 5.6) opt.aircraft = 'bm335';             // 미션 5.6(잿빛 활주로)은 ESF BM-335 린드부름(Mk 84 × 50발) 고정
  MISSION3_ACTIVE = mission === 4 || mission === 5 || mission === 7 || mission === 8 || mission === 10 || mission === 12 || mission === 13;   // 미션 4/5/7/8/10은 전역 평지/해면(고도 0), 미션 3/9는 육상 기지 지형 사용!
  MISSION4_ACTIVE = mission === 6;                    // 미션 6(구 5)은 협곡 지형
  MISSION45_ACTIVE = mission === 5.5;                 // 미션 5.5(구 4.5)는 남쪽 해역(항모) + 북쪽 블랙 마운틴 분지 지형
  if (typeof MISSION56_ACTIVE !== 'undefined') MISSION56_ACTIVE = mission === 5.6;
  const W = {
    t: 0, player: null, bombers: [], escorts: [], missiles: [], decoys: [], bullets: [], muzzleFlashes: [], debris: [], fx: [], msgs: [],
    mission, ground: [], bombs: [], sdbs: [], sams: [], agms: [], kh59s: [], kh69s: [], kh29s: [], kh47s: [], ashms: [], kh31ps: [], admms: [], torpedoes: [], asrocs: [], mpbms: [], mpbmBlasts: [], cordiumTrails: [], rockets: [], vikhrs: [], altMissiles: [], altWarnT: 0, altReloadT: 0, silo: null, guidedMissile: null, kh29Guide: null,
    _pendingFireMeta: null,
    testNoEnemyFire: !!(opt.test || (typeof window !== 'undefined' && window.location && String(window.location.search || '').includes('test'))),
    phase: mission === 10 ? 'CHAND_COOLING' : mission === 9 ? 'XANXUS_BLOCKADE' : mission === 8 ? (opt.air ? 'SUB_HUNT' : 'TAKEOFF') : mission === 7 ? 'AAS_RAID' : mission === 6 ? 'CANYON' : mission === 5.6 ? 'APPROACH' : (mission === 4 || mission === 5) ? 'COMBAT' : mission === 3 ? 'STRIKE' : opt.air ? (mission === 2 ? 'STRIKE' : 'INTERCEPT') : 'TAKEOFF', over: null, deathCause: '', kills: 0, god: !!opt.god,
    wingmen: [], order: 'HOLD', orderT: -99, wingT: 0, allies: [], alliesTotal: 0, friendlyLost: 0, cutscene: null,
    rwr: [], rwrT: 0, retreatT: -1, hitSeq: 0, callout: null, hitInfo: null, gunHitT: -9, flash: 0, irLock: false,
    arclightGlitch: 0, arclightGlitchStage: 0, _arclightGlitchHit: false,
    camShake: 0, camShakeT: 0, camShakeDur: 0, camShakeSeed: 0,
    radioQueue: [], radioCur: null, radioDone: {}, outroDone: false,
    stats: {
      launched: 0, startTime: 0, damageDealt: 0,
      shotsFired: { aam: 0, agm: 0, ashm: 0, kh47: 0, bomb: 0 },
      hits: { aam: 0, agm: 0, ashm: 0, kh47: 0, bomb: 0 },
      interceptedByEnemy: { ashm: 0, kh47: 0, agm: 0 },
      enemySamFired: { sm2: 0, essm: 0, groundSam: 0 }
    },
    checkpoint: { saved: false, label: '', snapshot: null },
    sp2Phase2Idx: opt.sp2Phase2Idx != null ? opt.sp2Phase2Idx : (typeof getSp2Phase2PresetIdx === 'function' ? getSp2Phase2PresetIdx(opt.aircraft || 'f16') : 0),
  };
  if (typeof initMissionEnvironment === 'function') initMissionEnvironment(W);
  W.player = makePlayer(!!opt.air || mission === 13 || mission === 12 || mission === 10 || mission === 9 || mission === 7 || mission === 6 || mission === 5.6 || mission === 5 || mission === 4 || mission === 3, opt.loadout, opt.aircraft, W.mission, !!opt.dropTank, opt.customLoadout || null);
  W.enemyGenWindow = (typeof getNationGenerationWindow === 'function' && typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled)
    ? getNationGenerationWindow(W.player.ac)
    : null;
  W.bomberTier = W.enemyGenWindow ? W.enemyGenWindow.bomberTier : 1;
  W.eraTier = W.bomberTier;
  if (W.mission === 2) { buildMission2(W, opt); spawnWingmen(W, !!opt.air); return W; }
  if (W.mission === 3) { buildMission10(W, opt); return W; }
  if (W.mission === 4) { initMission3Fleet(W); return W; }
  if (W.mission === 5) { buildMission3(W, opt); return W; }
  if (W.mission === 5.5) { buildMission45(W, opt); return W; }
  if (W.mission === 5.6) { buildMission56(W, opt); return W; }
  if (W.mission === 6) { buildMission4(W, opt); return W; }
  if (W.mission === 7) { buildMission6(W, opt); return W; }
  if (W.mission === 8) { buildMission7(W, opt); return W; }
  if (W.mission === 9) { buildMission8(W, opt); return W; }
  if (W.mission === 10) { buildMission9(W, opt); return W; }
  if (W.mission === 12) { buildMission12(W, opt); return W; }
  if (W.mission === 13) { buildMission13(W, opt); return W; }
  W.opt = opt; W.wave = 1; W.waveMax = MISSION1_WAVES.total;
  spawnWave(W, opt, 1);
  spawnWingmen(W, !!opt.air);
  msg(W, '이륙: Space로 스로틀 상승(50% 이상에서 Z/CapsLock으로 애프터버너 토글) → Vr에서 S(기수업) → G로 기어 상승', 8);
  return W;
}

function spawnWave(W, opt, wave) {
  const WV = (typeof getMission1WaveSpec === 'function') ? getMission1WaveSpec() : MISSION1_WAVES;
  const o = wave === 1 ? opt : { spawnAz: opt.spawnAz, spawnRange: wave === 2 ? WV.w2.range : WV.w3.range };
  const sp = rollSpawn(o);
  if (wave === 1) { W.spawn = sp; W.fwd = sp.fwd; W.side = sp.side; }
  // 편대 좌표: 스폰 중심에서 진행방향(fo, 앞이 +) / 측면(so) 오프셋
  const at = (fo, so, y) => { const p = V.madd(V.madd(V.mul(sp.out, sp.range), sp.fwd, fo), sp.side, so); p[1] = y; return p; };
  const tag = (x) => { x.wave = wave; x.hfwd = sp.fwd; x.hside = sp.side; x.hpMax = x.hp; return x; };
  if (wave === 3) {   // 초고속 폭격기: 횡대, 세대 티어별 마하 mach0에서 시작 (이후 aiBomber가 가속)
    const n = WV.w3.bombers;
    for (let i = 0; i < n; i++) {
      const b = tag(mkBomber(at(0, (i - (n - 1) / 2) * WV.w3.spacing, 6000), sp.fwd, { fast: true }, W));
      const m0 = b.mach0 != null ? b.mach0 : WV.w3.mach0;
      b.vel = V.mul(sp.fwd, m0 * soundSpd(6000)); b.form = { fo: 0, so: (i - (n - 1) / 2) * WV.w3.spacing };
      W.bombers.push(b);
    }
    return;
  }
  const fm = rollFormation(o);
  let escorts = fm.escorts;
  if (wave === 2) {   // 호위기 4기 = 서로 다른 편성 2개 합침
    const alt = ESCORT_FORMS[(ESCORT_FORMS.indexOf(fm.ef) + 1 + ((rnd() * 3) | 0)) % ESCORT_FORMS.length];
    escorts = fm.escorts.concat(rollFormation({ escortForm: alt }).escorts);
  }
  if (wave === 1) W.formation = fm;
  for (const f of fm.bombers) { const b = tag(mkBomber(at(f.fo, f.so, 6000), sp.fwd, null, W)); b.form = f; W.bombers.push(b); }
  escorts.forEach((f, i) => {
    const baseCode = (i % 2 === 1) ? '27' : '16';
    const code = typeof resolveEnemyCodeForWorld === 'function' ? resolveEnemyCodeForWorld(W, baseCode, { slotIdx: wave * 10 + i, waveKey: 'm1_w' + wave }) : baseCode;
    const e = tag(mkEscort(code, at(f.fo, f.so, f.y), i % 2 ? 1 : -1, sp.fwd));
    if (code !== '16' && ENEMY_TYPES[code]) e.gMax = ENEMY_TYPES[code].g;
    if (i === 0) {
      e.isFlightLead = true;
      e.callsign = ((ENEMY_TYPES[code] && ENEMY_TYPES[code].name) || code) + ' [LEAD]';
    }
    e.sta = f;
    W.escorts.push(e);
  });
}

function buildMission3(W, opt) {
  const C = MISSION3, P = W.player, sp = rollSpawn(opt, C.spawnRange), E = C.enemies;
  P.pos = C.start.slice();   // 속도/자세는 공중 시작 기본값(북쪽 +z, 230m/s)
  const fwd = V.norm([-sp.out[0], 0, -sp.out[2]]), side = [-fwd[2], 0, fwd[0]], center = V.madd(P.pos, sp.out, sp.range);
  W.fwd = fwd; W.side = side; W.spawn = sp;
  const mix = E.mix.slice(); for (let i = mix.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [mix[i], mix[j]] = [mix[j], mix[i]]; }
  mix.forEach((code, i) => {
    const so = ((i % 4) - 1.5) * E.lateral + rsym(E.lateral * 0.15), fo = (i < 4 ? 0 : -E.depth) + rsym(E.depth * 0.15);
    const pos = V.madd(V.madd(center, fwd, fo), side, so); pos[1] = E.altMin + rnd() * E.altSpan;
    const rCode = typeof resolveEnemyCodeForWorld === 'function' ? resolveEnemyCodeForWorld(W, code, { slotIdx: i, waveKey: 'm3_main' }) : code;
    const e = mkEscort(rCode, pos, i % 2 ? 1 : -1, fwd);
    e.hfwd = fwd; e.hside = side; e.hunt = true; e.m3tgt = true; e.isShaheen = true; e.hpMax = e.hp;
    if (rCode !== '16' && ENEMY_TYPES[rCode]) e.gMax = ENEMY_TYPES[rCode].g;
    if (i === 0 || i === 4) {
      e.isFlightLead = true;
      e.callsign = ((ENEMY_TYPES[rCode] && ENEMY_TYPES[rCode].name) || rCode) + ' [LEAD]';
    }
    W.escorts.push(e);
  });
  W.retreatPt = [C.retreat.x, C.retreat.alt, C.retreat.z];
  spawnWingmen(W, true, C.wingmen.count, C.wingmen.ac);   // 윙맨 F-15E 1기 (난수 미사용: 적 스폰 시드 재현성 유지)
  msg(W, '교전 개시: 적기 8기(F-16/F-15/F/A-18 혼성)를 전멸시켜라 - 전멸 시 서쪽 퇴각 지점이 표시된다', 8);
}

function spawnWingmen(W, air, count, acKey) {
  const P = W.player;
  for (let i = 0; i < (count != null ? count : WINGMAN.count); i++) {
    let pos, vel;
    let gs = null;
    if (air) { const s = WINGMAN.slots[i % WINGMAN.slots.length]; pos = V.add(P.pos, [s[0], s[2], s[1]]); vel = P.vel.slice(); }
    else {   // 지상 출격: 활주로에 주기. 0번기=플레이어와 편대이륙(FORM), 나머지=미션 업데이트까지 대기(PARK)
      const s = WINGMAN.parkSlots[i % WINGMAN.parkSlots.length];
      const pGearH = (P.ac && Number.isFinite(P.ac.gearH)) ? P.ac.gearH : 2.0;
      pos = [s[0], terrainH(s[0], s[1]) + pGearH, s[1]]; vel = [0, 0, 0.01]; gs = i === 0 ? 'FORM' : 'PARK';
    }
    const customAcKey = (typeof getWingmanSlotAcKey === 'function') ? getWingmanSlotAcKey(i) : null;
    const effAcKey = customAcKey || acKey;
    const wm = mkWingman(i, pos, vel, effAcKey);
    wm.customSlot = !!customAcKey;
    wm.gs = gs; if (gs) wm.status = gs === 'FORM' ? 'TKOFF' : 'PARKED';
    if (W.mission === 2 && !effAcKey && typeof configureMission2Wingman === 'function') {
      configureMission2Wingman(wm, i);
    }
    if (typeof initAirSubsystems === 'function') initAirSubsystems(wm);
    W.wingmen.push(wm);
  }
}

function mkGround(kind, x, z, extra) {
  const S = kind === 'sam' ? SAM : kind === 'silo' ? SILO : kind === 'redtarget' ? TEST_TARGET : AAG;
  const g = mkAc(kind, [x, terrainH(x, z) + 2, z], [0, 0, 1], Object.assign({ side: 1, hp: S.hp, radius: S.radius, heat: 1 }, extra));
  g.vel = [0, 0, 0]; g.hpMax = g.hp; return g;
}

function buildMission2(W, opt) {
  const C = MISSION2, sites = [], sg = rnd() < 0.5 ? -1 : 1;
  for (let k = 0; k < C.clusters; k++) {
    let best = null, fb = null;
    for (let i = 0; i < C.tries; i++) {
      const az = sg * (k % 2 ? -1 : 1) * (C.azMin + rnd() * (C.azMax - C.azMin)) * D2R, rng = C.rangeMin + rnd() * (C.rangeMax - C.rangeMin);
      const x = Math.sin(az) * rng, z = Math.cos(az) * rng, h = terrainH(x, z);
      const sl = Math.max(Math.abs(terrainH(x + 60, z) - h), Math.abs(terrainH(x - 60, z) - h), Math.abs(terrainH(x, z + 60) - h), Math.abs(terrainH(x, z - 60) - h));
      const c = { x, z, sl, az };
      if (!fb || sl < fb.sl) fb = c;
      if (sites.some((s) => Math.hypot(s.x - x, s.z - z) < C.minSep)) continue;
      c.h = h;
      if (sl <= C.maxSlope && h >= C.minH) { best = c; break; }            // 산 속 비교적 완만한 지점(지형 차폐 가능)
      if (!best || sl < best.sl) best = c;
    }
    sites.push(best || fb);
  }
  W.sites = sites;
  const samEra = typeof resolveSamProfileForWorld === 'function' ? resolveSamProfileForWorld(W) : null;
  const aagEra = typeof resolveAagProfileForWorld === 'function' ? resolveAagProfileForWorld(W) : null;
  const noSamEra = !!(samEra && samEra.noSam);
  sites.forEach((s, k) => {
    const u = V.norm([s.x, 0, s.z]), t = [-u[2], 0, u[0]], sp = C.spacing;
    const primary = noSamEra
      ? mkGround('aag', s.x, s.z, { cluster: k, burstT: 0, pauseT: rnd() * 1.0, gunAcc: 0, name: '88mm 고사포 (Flak)' })
      : mkGround('sam', s.x, s.z, { cluster: k, state: 'IDLE', lockT: 0, stock: SAM.stock, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0 });
    const a1 = mkGround('aag', s.x + t[0] * sp + u[0] * 4, s.z + t[2] * sp + u[2] * 4, { cluster: k, burstT: 0, pauseT: rnd() * 1.0, gunAcc: 0 });
    const a2 = mkGround('aag', s.x - t[0] * sp * 0.9 - u[0] * 5, s.z - t[2] * sp * 0.9 - u[2] * 5, { cluster: k, burstT: 0, pauseT: rnd() * 1.0, gunAcc: 0 });
    if (!noSamEra && samEra) { primary.hp = primary.hpMax = Math.round(SAM.hp * samEra.hpMul); }
    if (aagEra) {
      if (noSamEra) primary.hp = primary.hpMax = Math.round(AAG.hp * aagEra.hpMul * 1.25);
      a1.hp = a1.hpMax = Math.round(AAG.hp * aagEra.hpMul);
      a2.hp = a2.hpMax = Math.round(AAG.hp * aagEra.hpMul);
    }
    W.ground.push(primary, a1, a2);
  });
  W.fwd = [0, 0, -1]; W.side = [1, 0, 0];
  msg(W, `이륙 → 대공망 제압: SAM ${W.ground.filter((g) => g.kind === 'sam').length} / AAG ${W.ground.filter((g) => g.kind === 'aag').length} 파괴 (폭탄 key 5, 좌클릭 투하, CCIP 십자 표시)`, 9);
}

function buildMission4(W, opt) {
  const siloX = canyonCenterX(MISSION4.totalDist), siloZ = MISSION4.totalDist;
  const silo = mkGround('silo', siloX, siloZ, {});
  W.ground.push(silo); W.silo = silo;
  const defs = [
    [-650, -350, 'sam'], [650, 300, 'sam'], [-420, 220, 'aag'], [430, -260, 'aag'],
  ];
  const samEra4 = typeof resolveSamProfileForWorld === 'function' ? resolveSamProfileForWorld(W) : null;
  const aagEra4 = typeof resolveAagProfileForWorld === 'function' ? resolveAagProfileForWorld(W) : null;
  for (const [dx, dz, kind] of defs) {
    const extra = kind === 'sam'
      ? { state: 'IDLE', lockT: 0, stock: SAM.stock, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0 }
      : { burstT: 0, pauseT: rnd() * 1.0, gunAcc: 0 };
    const unit = mkGround(kind, siloX + dx, siloZ + dz, extra);
    if (kind === 'sam' && samEra4) unit.hp = unit.hpMax = Math.round(SAM.hp * samEra4.hpMul);
    if (kind === 'aag' && aagEra4) unit.hp = unit.hpMax = Math.round(AAG.hp * aagEra4.hpMul);
    W.ground.push(unit);
  }
  // 지상 아군 2묶음(전차 15 + 장갑차 5): 사일로 주변 최종 타격 구역에만 배치. 플레이어 타격에 맞으면 즉시 파괴 (아군 오사율 -> 에이스전 분기)
  ALLIES.groups.forEach((G, gi) => {
    for (let i = 0; i < G.n; i++) {
      const col = i % G.cols, row = (i / G.cols) | 0, rows = Math.ceil(G.n / G.cols);
      const x = siloX + G.center[0] + (col - (G.cols - 1) / 2) * G.dx, z = siloZ + G.center[1] + (row - (rows - 1) / 2) * G.dz;
      const a = mkAc(G.kind, [x, terrainH(x, z) + 1.5, z], [0, 0, 1], { side: 0, hp: ALLIES.hp, radius: G.radius, heat: 1, friendly: true, grp: gi });
      a.vel = [0, 0, 0]; a.hpMax = a.hp; W.allies.push(a);
    }
  });
  W.alliesTotal = W.allies.length;
  if (TEST_TARGET.enabled) { const rz = siloZ + TEST_TARGET.dz, rt = mkGround('redtarget', canyonCenterX(rz), rz, {}); W.ground.push(rt); W.redTarget = rt; }   // [테스트] 붉은 목표
  // 공중 스폰: 협곡 입구(5km) 앞, 고도 1500m(아직 제한구간 밖) - +z 방향으로 비행하며 협곡에 진입한다.
  const P = W.player;
  P.pos = [0, 1500, 0]; P.vel = [0, 0, 230]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.gear = false; P.onGround = false; P.thr = 0.7;
  W.fwd = [0, 0, 1]; W.side = [1, 0, 0];
  msg(W, '협곡 진입 - 제한고도 AGL 700m(절대고도 약 760m). 넘으면 고도제한 요격망이 반응(지형 차폐만 회피 가능). 사일로까지 약 75km(총 80km), 파괴 후 협곡을 빠져나가면 CLEAR', 10);
}

function buildMission45(W, opt) {
  const P = W.player, C = MISSION45;
  P.wsel = 5;
  P.radar.sensor = 'OFF'; // 은밀 침투를 위해 초기 레이더 OFF (EMCON)
  P.radar.mode = 'OFF';
  P.hasB61 = true;
  P.pal = {
    active: false,
    code: genEamCode35(),
    typedLen: 0,
    isNeutral: true,
    armed: false,
    stepTimer: C.palStepWindow,
    dropTimer: C.palDropWindow,
    failCount: 0,
    lockedOut: false,
  };
  W.m45 = {
    alertLevel: 0,          // 발각 횟수 (오를 때마다 지상 SAM 일제사격 수 = 2^(alertLevel-1) 배 폭증!)
    detectCooldown: 0,      // 연속 중복 발각 방지 쿨타임
    detectAccum: 0,         // 레이더 탐지 원 내부 노출 누적 시간
    scrambleActive: false,  // 최초 발각 여부 (F-16V 4기 즉시 이륙 트리거)
    scrambleElapsed: 0,     // 최초 발각 후 경과 시간 (120초에 F-15EX 8기, 이후 매 60초마다 F-16C 2기 이륙)
    f15exSpawned: false,
    nextF16cT: 180,
    exposeFlashT: 0,
  };
  W.nukeWave = null;
  W.b61Dropped = false;
  W.b61Detonated = false;
  W.b61DetonationT = 0;

  // 스폰: 남쪽 해상 PTOS 엔터프라이즈 갑판 위 (또는 ?start=air 시 이함 직후 상공)
  const air = !!(opt && opt.air);
  if (air) {
    P.pos = [C.carrierPos[0], 450, C.carrierPos[2] + 1500];
    P.vel = [0, 0, 210]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    P.gear = false; P.onGround = false; P.thr = 0.80;
    W.phase = 'INFILTRATE';
  } else {
    P.pos = [C.carrierPos[0], 16 + P.ac.gearH, C.carrierPos[2] - 180];
    P.vel = [0, 0, 0.01]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    P.gear = true; P.onGround = true; P.thr = 0;
    W.phase = 'TAKEOFF';
  }

  // 아군 항공모함 PTOS 엔터프라이즈 오브젝트 (W.allies에 등록하여 해상 갑판 렌더링)
  const carrier = mkAc('ship', [C.carrierPos[0], 0, C.carrierPos[2]], [0, 0, 1], {
    side: 0, friendly: true, shipType: 'cvn', name: 'PTOS 엔터프라이즈', hp: 99999, hpMax: 99999, radius: 85
  });
  carrier.vel = [0, 0, 0];
  W.allies.push(carrier);
  W.carrier = carrier;

  // 북쪽 블랙 마운틴 분지 중앙: 적 후방 전략 군수·지휘 복합단지 (목표 사일로/벙커 및 호위 방공망)
  const tx = C.targetPos[0], tz = C.targetPos[2];
  const hq = mkGround('silo', tx, tz, { name: 'ESF 전략 군수·지휘 복합단지', hp: 5000, hpMax: 5000 });
  W.ground.push(hq); W.silo = hq;
  for (const [dx, dz] of [[-480, -320], [480, -320], [-520, 380], [520, 380]]) {
    W.ground.push(mkGround('aag', tx + dx, tz + dz, { burstT: 0, pauseT: rnd() * 1.0, gunAcc: 0 }));
  }

  // 협곡 및 분지 외곽 조기경보 레이더 겸 SAM 포대 38개소 촘촘히 배치 (역원뿔 조사각 + 산벽 차폐 클리핑, 중앙 계곡을 따라 우회 기동 통로 확보)
  C.radarSites.forEach((rs, idx) => {
    const sam = mkGround('sam', rs.x, rs.z, {
      cluster: idx, state: 'IDLE', lockT: 0, stock: 64, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0,
      isM45Radar: true, baseDetectR: rs.r, curDetectR: rs.r, coneDeg: rs.deg || C.coneDeg || 52, curConeDeg: rs.deg || C.coneDeg || 52,
      salvoLeft: 0, salvoGapT: 0
    });
    W.ground.push(sam);
    if (idx % 3 === 0) {
      const a1 = mkGround('aag', rs.x + 35, rs.z - 25, { cluster: idx, burstT: 0, pauseT: rnd(), gunAcc: 0 });
      W.ground.push(a1);
    }
  });

  W.fwd = [0, 0, 1]; W.side = [1, 0, 0];
  msg(W, '극비 작전 [OPERATION SILENT ASH]: 엔터프라이즈에서 이함 후 계곡 저공으로 침투해 B61-12를 투하하고 귀환하라', 9);
}

function triggerPalFailure(W, P, reason) {
  const pal = P.pal;
  if (!pal || pal.lockedOut || W.b61Dropped) return;
  pal.failCount++;
  pal.armed = false;
  if (pal.failCount >= MISSION45.palMaxFails) {
    pal.lockedOut = true;
    pal.active = false;
    W.phase = 'ABORT_RTB';
    call(W, 'PAL PERMANENT LOCKOUT — ABORT & RTB', '#f44');
    msg(W, `${reason} — 신관 인증 3회 실패로 B61-12가 영구 잠금되었습니다! 작전을 중단하고 남쪽 PTOS 엔터프라이즈로 복귀하십시오!`, 7);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'palLockout', true);
  } else {
    pal.active = true;
    pal.typedLen = 0;
    pal.code = genEamCode35();
    pal.stepTimer = MISSION45.palStepWindow;
    call(W, `PAL AUTH FAILED (${pal.failCount}/3) — RADAR NET TIGHTENED`, '#fa4');
    msg(W, `${reason} (실패 ${pal.failCount}/3) — 적 방공 레이더망이 더욱 촘촘해졌습니다! 새 35자리 EAM 코드를 입력하십시오!`, 5);
    if (typeof triggerScenarioEvent === 'function') {
      triggerScenarioEvent(W, pal.failCount === 1 ? 'palFail1' : 'palFail2', true);
    }
  }
}

function spawnM45Scramble(W, code, label, count, hpVal, aim120Cnt, aim9Cnt) {
  const af = MISSION45.airfieldPos, P = W.player;
  for (let i = 0; i < count; i++) {
    const sx = af[0] + ((i % 2) * 90 - 45), sz = af[2] - Math.floor(i / 2) * 180;
    const sy = terrainH(sx, sz) + 180 + (i * 35);
    const dir = V.norm(V.sub(P.pos, [sx, sy, sz]));
    const rCode = typeof resolveEnemyCodeForWorld === 'function' ? resolveEnemyCodeForWorld(W, code, { slotIdx: i, waveKey: 'm45_' + label + '_' + Math.floor(W.t) }) : code;
    const e = mkEscort(rCode, [sx, sy, sz], i % 2 ? 1 : -1, dir);
    e.callsign = `${label} ${i + 1}${i === 0 ? ' [LEAD]' : ''}`;
    if (i === 0) e.isFlightLead = true;
    e.hfwd = dir; e.hside = [-dir[2], 0, dir[0]]; e.hunt = true;
    const isTreeScaled = !!(typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled && ENEMY_TYPES[rCode]);
    if (!isTreeScaled) {
      e.hp = e.hpMax = hpVal;
      e.gMax = 9.0;
      e.st.aim120 = aim120Cnt;
      e.st.aim9 = aim9Cnt;
    } else {
      e.hpMax = e.hp;
      if (ENEMY_TYPES[rCode].genIdx >= 1 && aim120Cnt != null) e.st.aim120 = Math.min(e.st.aim120, aim120Cnt);
      if (aim9Cnt != null) e.st.aim9 = Math.max(e.st.aim9, Math.min(4, aim9Cnt));
    }
    W.escorts.push(e);
  }
}

function triggerM45RadarDetected(W, P, site) {
  const st = W.m45;
  st.alertLevel++;
  st.detectCooldown = 14.0; // 한 번 발각되면 14초간 중복 카운트 방지
  st.exposeFlashT = 2.5;
  P.bayOpenT = Math.max(P.bayOpenT || 0, 5.0); // 발각 순간 스텔스 일시 무력화로 주변 SAM 및 요격기가 즉시 락온 시도
  const salvoCnt = Math.min(16, Math.pow(2, st.alertLevel - 1));

  if (!st.scrambleActive) {
    st.scrambleActive = true;
    st.scrambleElapsed = 0;
    spawnM45Scramble(W, '16', 'F-16V VIPER', 4, 125, 6, 2);
    call(W, `RADAR DETECTED — F-16V x4 SCRAMBLE! (SAM x${salvoCnt})`, '#f44');
    msg(W, `적 레이더 피탐지망 발각(경보 LV.${st.alertLevel})! 적 기지에서 F-16V 4기가 긴급 이륙하며 SAM 발사 수가 ${salvoCnt}배로 증가합니다!`, 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'detected1', true);
  } else {
    call(W, `RADAR ALERT LV.${st.alertLevel} — SAM SALVO x${salvoCnt}!`, '#f44');
    msg(W, `레이더 재발각(경보 LV.${st.alertLevel})! 적 SAM 포대가 한 번에 ${salvoCnt}발씩 미사일을 퍼붓습니다!`, 5);
  }

  // 발각시킨 해당 SAM 포대에서 즉시 2^(alertLevel-1)발 연쇄 발사 예약
  if (site && site.alive) {
    site.state = 'LOCK';
    site.salvoLeft = (site.salvoLeft || 0) + salvoCnt;
    site.salvoGapT = 0.1;
  }
}

function isPointInRadarCone(g, pos, failCount) {
  const ant = [g.pos[0], g.pos[1] + 8, g.pos[2]];
  const dy = pos[1] - ant[1];
  if (dy <= -15 || dy > (MISSION45.coneMaxH || 3800)) return false;
  const dx = pos[0] - ant[0], dz = pos[2] - ant[2];
  const horizD = Math.hypot(dx, dz);

  // EAM 실패 시마다 조사각과 최대 반경이 15%씩 더 촘촘하게 넓어짐
  const failMul = 1 + (failCount || 0) * 0.15;
  const maxR = (g.baseDetectR || MISSION45.baseDetectRange) * failMul;
  const deg = Math.min(72, (g.coneDeg || MISSION45.coneDeg || 52) * failMul);
  const tanAng = Math.tan(deg * D2R);

  // 역원뿔 단면 반경: 기지 바로 위에서는 550m에서 시작해 고도(dy)가 올라갈수록 dy * tan(조사각)으로 넓어짐!
  const coneRAtAlt = Math.min(maxR, 550 + Math.max(0, dy) * tanAng);
  if (horizD > coneRAtAlt) return false;

  // 산벽/능선에 가려져 있으면(LOS 차단) 원뿔 범위 안이라도 안전!
  return hasLOS(ant, [pos[0], Math.max(pos[1], terrainH(pos[0], pos[2]) + 12), pos[2]]);
}

function stepMission45(W, inp, dt) {
  const P = W.player, C = MISSION45, st = W.m45;
  if (!P || !P.alive || !st) return;

  // 1) 이륙 판정
  if (W.phase === 'TAKEOFF' && !P.onGround && P.pos[1] > 45) {
    W.phase = 'INFILTRATE';
    call(W, 'EMCON ACTIVE — LOW ALTITUDE INFILTRATION', '#7dff8a');
    msg(W, '엔터프라이즈 이함 완료 — 녹색 레이더 역원뿔 조사 구역을 피해 산악 골짜기 뒤로 침투하십시오', 6);
  }

  // 2) 역원뿔(Inverted Cone) + 산벽 차폐(hasLOS) 기반 레이더 피탐 판정
  const failCnt = P.pal ? P.pal.failCount : 0;
  const failMul = 1 + failCnt * 0.15;

  st.detectCooldown = Math.max(0, st.detectCooldown - dt);
  st.exposeFlashT = Math.max(0, st.exposeFlashT - dt);

  let insideSite = null;
  for (const g of W.ground) {
    if (!g.alive || g.kind !== 'sam') continue;
    g.curDetectR = (g.baseDetectR || C.baseDetectRange) * failMul;
    g.curConeDeg = Math.min(72, (g.coneDeg || C.coneDeg || 52) * failMul);

    // 산벽에 가려지지 않은 역원뿔 조사 구역 내부에 접촉하면 즉시 발각!
    if (isPointInRadarCone(g, P.pos, failCnt)) {
      insideSite = g;
    }
    // SAM 다연장 살보(2^n 배율) 연속 발사 처리
    if (g.salvoLeft > 0 && P.alive) {
      g.salvoGapT -= dt;
      if (g.salvoGapT <= 0 && g.stock > 0) {
        g.salvoLeft--;
        g.salvoGapT = 0.24;
        if (typeof launchSam === 'function') launchSam(W, g, P);
      }
    }
  }

  // 기존 SAM이 1발 발사했을 때도 alertLevel에 따라 추가 탄막(2^(alertLevel-1) - 1 발)이 연달아 나가도록 연동
  if (st.alertLevel > 1) {
    for (const g of W.ground) {
      if (g.alive && g.kind === 'sam' && g.reloadT > SAM.reload - dt * 1.5 && (!g.salvoLeft || g.salvoLeft <= 0)) {
        const extra = Math.min(15, Math.pow(2, st.alertLevel - 1) - 1);
        if (extra > 0) { g.salvoLeft = extra; g.salvoGapT = 0.22; }
      }
    }
  }

  if (insideSite) {
    st.detectAccum = Math.min(2.0, st.detectAccum + dt);
    if (st.detectAccum >= 0.25 && st.detectCooldown <= 0) {
      st.detectAccum = 0;
      triggerM45RadarDetected(W, P, insideSite);
    }
  } else {
    st.detectAccum = Math.max(0, st.detectAccum - dt * 0.8);
  }

  // 3) 발각 이후 시간 경과에 따른 적 공군기지 단계별 스크램블 (단, 핵 기폭 후에는 기지 소멸로 중단!)
  if (st.scrambleActive && !W.b61Detonated && !W.over) {
    st.scrambleElapsed += dt;
    if (!st.f15exSpawned && st.scrambleElapsed >= 120) {
      st.f15exSpawned = true;
      spawnM45Scramble(W, '15', 'F-15EX EAGLE II', 8, 175, 12, 4);
      call(W, 'WARNING — F-15EX x8 SCRAMBLED!', '#f44');
      msg(W, '발각 후 2분 경과: 적 공군기지에서 주력 F-15EX 8기가 이륙했습니다! (이후 매 분마다 F-16C 2기 추가 증원)', 6);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'detectedF15EX', true);
    }
    if (st.scrambleElapsed >= st.nextF16cT) {
      st.nextF16cT += 60;
      spawnM45Scramble(W, '16', 'F-16C PURSUER', 2, 100, 4, 2);
      call(W, 'BANDIT REINFORCEMENT — F-16C x2', '#fa4');
      msg(W, '적 기지 활주로에서 추격대 F-16C 2기가 추가 이륙했습니다!', 4);
    }
  }

  // 4) B61-12 35자리 EAM 신관 활성화 시퀀스 (입력 자체에는 시간제한 없음 / 입력 완료 후 투하 제한시간만 작동)
  const pal = P.pal;
  if (pal && !W.b61Dropped && !pal.lockedOut) {
    const tgtPos = W.silo ? W.silo.pos : C.targetPos;
    const distToTgt = Math.hypot(P.pos[0] - tgtPos[0], P.pos[2] - tgtPos[2]);

    if (distToTgt <= C.palStartDist && !pal.active && !pal.armed) {
      pal.active = true;
      pal.typedLen = 0;
      call(W, 'EAM 35-CHAR CODE RECEIVED', '#ffd24a');
      msg(W, '목표 반경 38km 진입! 5번(B61-12)을 선택하고 조종간 중립 상태에서 35자리 EAM 코드를 입력하십시오!', 6);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'palStart', true);
      if (typeof saveCheckpoint === 'function' && !st._cpPalSaved) {
        st._cpPalSaved = true;
        saveCheckpoint(W, '목표 38km 진입 (EAM 신관 입력 구간)', { resupplyMode: 'safe', persistent: true });
      }
    }

    // 조작 중립 판정: 피치/롤/요 입력이 거의 없고 5번 무장 선택 시 중립 인정
    const stickMag = Math.abs(inp.pitch || 0) + Math.abs(inp.roll || 0) + Math.abs(inp.yaw || 0);
    pal.isNeutral = stickMag < 0.08 && P.wsel === 5;

    // 입력 완료(ARMED) 이후에만 투하 제한시간(35초) 카운트다운 작동
    if (pal.armed) {
      pal.dropTimer -= dt;
      if (pal.dropTimer <= 0) {
        triggerPalFailure(W, P, '신관 활성화 후 투하 제한시간 초과');
      }
    }
  }

  // 5) B61-12 투하 후 지연 기폭 카운트다운(14초) 및 전 구역 레이더·적기 일거 파괴/추락 판정
  if (W.b61Dropped && !W.b61Detonated) {
    W.b61DetonationT -= dt;
    if (W.b61DetonationT <= 0) {
      W.b61Detonated = true;
      W.phase = 'RTB';
      W.flash = 1.6; // 강렬한 핵 섬광
      const center = W.b61ImpactPos || C.targetPos;
      W.nukeWave = { pos: center.slice(), r: 100, maxR: C.shockwaveRadius, lethalR: C.lethalRadius, spd: 750, t: 0, hitPlayer: false };

      // 핵 기폭 및 EMP 충격파로 맵 상의 모든 적 레이더/SAM/대공포/복합단지 완전 파괴
      for (const g of W.ground) {
        if (g.alive) hurt(W, g, 99999, 'B61-12 전술핵 폭발 및 EMP');
      }
      // 공중의 모든 적 요격기(F-16V, F-15EX, F-16C) 전원 추락·격추 및 날아오던 적 미사일/SAM 소멸
      for (const e of W.escorts) {
        if (e.alive) hurt(W, e, 99999, 'B61-12 열폭풍 및 EMP 추락');
      }
      for (const s of W.sams) s.alive = false;
      for (const m of W.missiles) {
        if (m.owner !== P) m.alive = false;
      }

      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'nukeDetonated', true);
    }
  }

  // 6) 팽창하는 핵 충격파 돔(Blast Wave) 물리 및 플레이어 피격 판정
  if (W.nukeWave) {
    const nw = W.nukeWave;
    nw.t += dt;
    nw.r += nw.spd * dt;
    const dPlayer = V.dist(P.pos, nw.pos);
    if (!nw.hitPlayer && nw.r >= dPlayer) {
      nw.hitPlayer = true;
      if (dPlayer <= nw.lethalR) {
        call(W, 'CAUGHT IN NUCLEAR BLAST', '#f44');
        killAc(W, P, `B61-12 전술핵 폭발 반경(${(nw.lethalR / 1000).toFixed(1)}km) 내 휘말림 — 즉시 폭사`);
        return;
      } else if (dPlayer <= nw.maxR) {
        // 6km ~ 10.5km 외곽 충격파: 기체 급격한 흔들림 + 경미한 초과압 손상
        const shk = clamp(1 - (dPlayer - nw.lethalR) / (nw.maxR - nw.lethalR), 0.15, 1);
        P.w[0] += rsym(1.6) * shk;
        P.w[2] += rsym(2.4) * shk;
        hurt(W, P, 28 * shk, 'B61-12 후폭풍 충격파');
        call(W, 'SHOCKWAVE IMPACT — RTB TO CARRIER', '#fa4');
        msg(W, '핵 충격파 통과! 즉시 남쪽 해상의 PTOS 엔터프라이즈 갑판으로 귀환해 착함하십시오!', 6);
        if (P.alive && typeof saveCheckpoint === 'function' && !st._cpRtbSaved) {
          st._cpRtbSaved = true;
          saveCheckpoint(W, 'B61-12 기폭 완료 · 항공모함 귀환(RTB)', { resupplyMode: 'safe', persistent: true });
        }
      } else {
        call(W, 'SAFE DISTANCE — RTB TO ENTERPRISE', '#7dff8a');
        msg(W, '안전 반경 이탈 성공! 남쪽 해상의 PTOS 엔터프라이즈로 귀환해 착함하십시오!', 6);
        if (P.alive && typeof saveCheckpoint === 'function' && !st._cpRtbSaved) {
          st._cpRtbSaved = true;
          saveCheckpoint(W, 'B61-12 기폭 완료 · 항공모함 귀환(RTB)', { resupplyMode: 'safe', persistent: true });
        }
      }
    }
    if (nw.r > nw.maxR * 1.35) W.nukeWave = null;
  }
}

const allAc = (W) => [W.player, ...W.bombers, ...W.escorts];

function inCanyonZone(W, P) { return W.mission === 6 && W.phase === 'CANYON' && P.pos[2] >= MISSION4.entryDist - 200; }

function stepAltLimit(W, dt) {
  W.altReloadT = Math.max(0, W.altReloadT - dt);
  const P = W.player;
  if (!P.alive || !inCanyonZone(W, P)) { W.altWarnT = 0; return; }
  const over = (P.pos[1] - MISSION4.floorH) > MISSION4.limitAGL;
  if (over) {
    W.altWarnT += dt;
    if (W.altWarnT > ALTSAM.warnTime && W.altReloadT <= 0) { launchAltMissile(W, P); W.altReloadT = ALTSAM.reload; }
  } else W.altWarnT = Math.max(0, W.altWarnT - dt * 2);
}

function launchAltMissile(W, P) {
  if (isTestCeasefire(W)) return;
  const dir = V.len(P.vel) > 10 ? V.norm(P.vel) : P.f;
  const spawnPos = V.add(V.madd(P.pos, dir, 500), [0, 350, 0]);
  const vdir = V.norm(V.sub(P.pos, spawnPos));
  W.altMissiles.push({ id: ++_id, pos: spawnPos, vel: V.mul(vdir, 450), t: 0, alive: true, lost: false, trail: [] });
  call(W, 'ALTITUDE BREACH', '#f44'); msg(W, '고도제한 요격망 포착 - 요격 미사일 접근! (지형 차폐만 회피 가능)', 3);
}

function stepAltMissile(W, m, dt) {
  const P = W.player;
  m.t += dt;
  let spd = V.len(m.vel) || 1, dir = V.mul(m.vel, 1 / spd), a = ZERO, tp = null, tv = null;
  if (!m.lost && P.alive) {
    if (!hasLOS(m.pos, P.pos)) m.lost = true; else { tp = P.pos; tv = P.vel; }
  }
  if (tp) {
    a = guide(m, tp, tv, ZERO, 5, true);
    const amax = ALTSAM.gmax * G0, al = V.len(a); if (al > amax) a = V.mul(a, amax / al);
  }
  spd = Math.min(ALTSAM.speed, spd + ALTSAM.accel * dt);
  m.vel = V.mul(V.norm(V.add(V.mul(dir, spd), V.mul(a, dt))), spd);
  if (m.lost) m.vel[1] -= G0 * dt;
  const p0 = m.pos.slice();
  m.pos = V.madd(m.pos, m.vel, dt);
  if (((m.t * 20) | 0) !== (((m.t - dt) * 20) | 0)) { m.trail.push(m.pos.slice()); if (m.trail.length > 50) m.trail.shift(); }
  if (!m.lost && P.alive) {
    const d0 = V.sub(V.madd(P.pos, P.vel, -dt), p0), sc = segClosest(d0, V.sub(P.vel, m.vel), dt);
    if (sc.dist < ALTSAM.fuze + P.radius) {
      m.alive = false; W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
      hurt(W, P, ALTSAM.dmg[0] + rnd() * (ALTSAM.dmg[1] - ALTSAM.dmg[0]), '고도제한 요격망 (지형 차폐만 회피 가능)');
      return;
    }
  }
  if (m.pos[1] < terrainH(m.pos[0], m.pos[2])) { m.alive = false; W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 }); return; }
  if (m.t > ALTSAM.life) m.alive = false;
}

function spawnEjectChuteFx(W, a) {
  if (!W || !W.fx || !a || !a.pos) return;
  const up = (a.u && V.len(a.u) > 0.1) ? V.norm(a.u) : [0, 1, 0];
  const side = a.side != null ? a.side : 1;
  W.fx.push({
    type: 'ejectChute',
    pos: V.madd(a.pos, up, 3.5),
    vel: V.add(V.mul(a.vel || [0, 0, 0], 0.25), V.mul(up, 34)),
    side,
    ally: side === 0 || a.kind === 'wingman',
    t: 0,
    dur: 14.0,
  });
}

function spawnLargeAircraftDebris(W, a, hitFromDir, chainDepth) {
  if (!W || !a || !a.pos) return 0;
  const cfg = typeof DEBRIS_SPEC !== 'undefined' ? DEBRIS_SPEC : { count: 5, excludeConeDeg: 55, speedMin: 95, speedMax: 175, radius: 7.5, life: 7.5, drag: 0.045, maxChainDepth: 3, maxActive: 60 };
  const depth = chainDepth || 0;
  if (depth >= (cfg.maxChainDepth || 3)) return 0;
  if (!W.debris) W.debris = [];
  if (W.debris.length >= (cfg.maxActive || 60)) return 0;

  const hasHitDir = !!(hitFromDir && V.len(hitFromDir) > 0.1);
  const n = hasHitDir ? V.norm(hitFromDir) : [0, 1, 0];
  const ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const t1 = V.norm(V.cross(n, ref));
  const t2 = V.norm(V.cross(n, t1));

  const excludeRad = (cfg.excludeConeDeg || 55) * D2R;
  const maxDot = Math.cos(excludeRad);
  const count = cfg.count || 5;
  const baseAz = rnd() * Math.PI * 2;
  const baseVel = a.vel || [0, 0, 0];
  // 피탄 방향(n)으로 향하는 모기 관성 성분은 제거해 잔해가 사격 방향 쪽으로 역분사되지 않도록 보장
  let inheritVel = V.mul(baseVel, 0.45);
  if (hasHitDir) {
    const towardHit = V.dot(inheritVel, n);
    if (towardHit > 0) inheritVel = V.sub(inheritVel, V.mul(n, towardHit));
  }

  let spawned = 0;
  for (let i = 0; i < count; i++) {
    const az = baseAz + (Math.PI * 2 * i) / count + (rnd() - 0.5) * (Math.PI * 0.24);
    const minTheta = hasHitDir ? (excludeRad + 10 * D2R) : (12 * D2R);
    const maxTheta = Math.PI - 10 * D2R;
    const theta = minTheta + rnd() * Math.max(0.1, maxTheta - minTheta);
    const sinT = Math.sin(theta), cosT = Math.cos(theta);
    let dir = V.norm(V.add(V.mul(n, cosT), V.add(V.mul(t1, sinT * Math.cos(az)), V.mul(t2, sinT * Math.sin(az)))));
    const spd = (cfg.speedMin || 95) + rnd() * ((cfg.speedMax || 175) - (cfg.speedMin || 95));
    let vel = V.add(inheritVel, V.mul(dir, spd));
    // 최종 합성 속도 벡터도 피탄 입사 원뿔(±excludeConeDeg) 바깥에 위치하도록 최종 보정
    if (hasHitDir) {
      const vLen = V.len(vel) || 1;
      const vDot = V.dot(vel, n) / vLen;
      if (vDot > maxDot) {
        const excess = vDot - (maxDot - 0.08);
        vel = V.sub(vel, V.mul(n, excess * vLen));
      }
    }
    W.debris.push({
      id: ++_id,
      pos: V.madd(a.pos, dir, (a.radius || 14) * 0.65),
      vel,
      radius: cfg.radius || 7.5,
      t: 0,
      life: (cfg.life || 7.5) * (0.85 + rnd() * 0.3),
      alive: true,
      trail: [],
      sourceId: a.id,
      sourceSide: a.side != null ? a.side : 1,
      cred: a.cred ? Object.assign({}, a.cred) : null,
      chainDepth: depth + 1,
    });
    spawned++;
  }
  return spawned;
}

function triggerRavenCoreDetach(W, P, src) {
  if (!P || !P.ac || P.ac.key !== 'adf11f' || P.ravenCoreDetached) return false;
  const spec = (typeof RAVEN_CORE_SPEC !== 'undefined') ? RAVEN_CORE_SPEC : { hpRatio: 0.45, stealthLock: 2200 };
  P.ravenCoreDetached = true;
  P.ravenCoreDetachT = (W && W.t) || 0;
  P.alive = true;
  const newHp = Math.max(1, Math.round((P.ac.hp || 230) * (spec.hpRatio || 0.45)));
  P.hp = newHp;
  if (P.subsys) {
    const keepRatio = 1 - (spec.hpRatio || 0.45);
    for (const partKey of ['cockpit', 'fuselage', 'wingL', 'wingR', 'engL', 'engR', 'radome', 'computer']) {
      const pt = P.subsys[partKey];
      if (!pt) continue;
      pt.dead = false;
      if (partKey === 'fuselage') {
        pt.ratio = keepRatio;
        pt.dmg = pt.max * keepRatio;
      } else {
        pt.ratio = 0;
        pt.dmg = 0;
      }
      if (typeof subsysSeverity === 'function') pt.sev = subsysSeverity(pt.ratio);
    }
    // RAW-F 유닛과 함께 기존 화재 상태 모두 분리·초기화
    P.subsys.fires = {};
    P.subsys.rearmDone = false;
  }
  // RAW-F 양발 추진계통과 별도인 ADF-11 독립 단발 코어 엔진·FCS·자세 상태 완전 복구
  P.engFuelCut = { L: false, R: false };
  P.engExtinguished = { L: false, R: false };
  P.engExploded = { L: false, R: false };
  P.engFireSec = { L: 0, R: 0 };
  P.engThermalDmg = { L: null, R: null };
  P.engSpoolT = { L: 0, R: 0 };
  P.engVibAmp = 0;
  P.fireFuelBurnLbPerSec = 0;
  P.lastEngRestartOutcome = null;
  P.fcs = true;
  if (!Array.isArray(P.w) || P.w.length < 3) P.w = [0, 0, 0];
  else { P.w[0] = 0; P.w[1] = 0; P.w[2] = 0; }
  if (typeof sanitizeBasis === 'function') sanitizeBasis(P);
  // RAW-F 주익에 탑재된 대형 외장/특수 무장 분리(PLSL 고정 기총 및 근접 IR/QAAM 유지)
  if (P.st) {
    P.st.uav45 = 0;
    P.st.sdb = 0;
    P.st.ashm = 0;
    if ((P.st.aim120 || 0) > 2) P.st.aim120 = 2;
  }
  P.hasUav45 = false;
  P.hasTls = false;
  if (P.tls) { P.tls.state = 'IDLE'; P.tls.timer = 0; }
  P.hasSdb = false;
  P.hasAshm = false;
  if ([0, 5, 7, 8, 9].includes(P.wsel)) P.wsel = 4; // 내장 PLSL 기총으로 즉시 전환
  P.stealthLock = spec.stealthLock || 2200;
  P.gStrain = 0; P.negStrain = 0; P.gLocT = 0; P.gInputMul = 1.0;
  if (W) {
    W.flash = 0.65;
    if (Array.isArray(W.fx)) {
      W.fx.push({ type: 'boom', pos: P.pos.slice(), t: 0, big: true });
      const leftPos = V.add(P.pos, V.mul(P.r || [1, 0, 0], -8));
      const rightPos = V.add(P.pos, V.mul(P.r || [1, 0, 0], 8));
      W.fx.push({ type: 'boom', pos: leftPos, t: 0.15, big: false });
      W.fx.push({ type: 'boom', pos: rightPos, t: 0.15, big: false });
    }
    call(W, 'RAW-F JETTISONED // ADF-11 CORE ACTIVE', '#38f2ff');
    msg(W, `치명 손상(${src || '전투 피해'})! RAW-F 주익·추진 유닛 긴급 분리 — ADF-11 독립 단발 코어 전환 (HP ${newHp} · FCS/엔진 복구 · 내장 PLSL 유지 · G-LOC 면역)`, 5.5);
    if (W.isMultiplayer && !W._mpFromServerRavenDetach && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendRavenDetach === 'function') {
      window.MP_NET.sendRavenDetach(src || 'SUBSYS CRITICAL', newHp);
    }
  }
  return true;
}

function checkRavenCatastrophicDetach(W, P, reason) {
  if (!P || !P.alive || P.kind !== 'player' || P.ejected) return false;
  if (!P.ac || P.ac.key !== 'adf11f' || P.ravenCoreDetached) return false;
  return triggerRavenCoreDetach(W, P, reason);
}

function destroyChildUavsOfMothership(W, parent) {
  if (!W || !parent) return 0;
  let killed = 0;
  const isPlayerParent = parent.kind === 'player' || parent === W.player;
  const killPool = (list, isEnemyPool) => {
    if (!Array.isArray(list)) return;
    for (const u of list) {
      if (!u || !u.alive || u === parent) continue;
      const ownedByParent = (u.uavParent === parent) || (parent.id != null && u.uavParentId === parent.id);
      const matchPlayerUav = isPlayerParent && !isEnemyPool && !!(u.isUav45 || u.isRavenPlslUav || u.isX40TlsUav);
      const matchX40Uav = !!parent.isX40 && isEnemyPool && !!u.isUav;
      if (ownedByParent || matchPlayerUav || matchX40Uav) {
        u.alive = false;
        u.hp = 0;
        if (W.fx && u.pos) W.fx.push({ type: 'boom', pos: u.pos.slice(), t: 0, big: false });
        killed++;
      }
    }
  };
  killPool(W.wingmen, false);
  killPool(W.escorts, true);
  if (killed > 0 && typeof msg === 'function') {
    if (isPlayerParent) {
      msg(W, `모기 격추 — 연계 무인기(UAV) ${killed}기 데이터링크 단절로 동반 파괴!`, 4.0);
    } else if (parent.isX40) {
      msg(W, `모기 X-40 격추 — 호위 무인기(UAV) ${killed}기 통제 상실 자폭!`, 4.0);
    }
  }
  return killed;
}

function killAc(W, a, src) {
  if (!a.alive) return;
  if (W && W._mpSubsysNoKill && a.kind === 'player') return;
  if (
    a.kind === 'player' && !a.ejected &&
    a.ac && a.ac.key === 'adf11f' && !a.ravenCoreDetached &&
    !/지면 충돌|지형 충돌|해수면 충돌|추락/.test(String(src || ''))
  ) {
    if (triggerRavenCoreDetach(W, a, src)) return;
  }
  if (a.kind === 'player' && W && !W.isMultiplayer && W.mission === 5 && W.phase === 'LANDING') {
    triggerMission5EsfBranch(W, a, src || '착륙 조건 미달 비상 탈출');
    return;
  }
  a.alive = false;
  if (W && W.player && W.player.pos && a.pos && typeof window !== 'undefined' && window.SFX) {
    const dKill = V.dist(W.player.pos, a.pos);
    window.SFX.playExplosion(dKill, a.kind === 'bomber' || a.kind === 'boss' || a.kind === 'player');
    if (a.side === 1 && a.kind !== 'player') window.SFX.playHitConfirm(true);
  } a.hp = Math.min(a.hp, 0);
  destroyChildUavsOfMothership(W, a);
  if (a.ejected) {
    spawnEjectChuteFx(W, a);
  } else {
    W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: a.kind === 'bomber' || (typeof isLargeDebrisAircraft === 'function' && isLargeDebrisAircraft(a)) });
    if (typeof isLargeDebrisAircraft === 'function' && isLargeDebrisAircraft(a) && a.kind !== 'player') {
      spawnLargeAircraftDebris(W, a, a._lastHitFromDir || null, a._debrisChainDepth || 0);
    }
  }
  if (a.kind === 'player') {
    const safePos = (a.pos && a.pos.slice) ? a.pos.slice() : [0, 0, 0];
    const safeVel = (a.vel && a.vel.slice) ? a.vel.slice() : [0, 0, 0];
    if (W && W.isMultiplayer) {
      // Never trigger single-player W.over='DEAD' or Hangar redirect in multiplayer!
      W.player.vel = V.mul(safeVel, 0.5);
      if (!W._mpFromServerDamage && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
        window.MP_NET.sendCrash(src || 'TERRAIN IMPACT');
      }
      return;
    }
    W.over = 'DEAD'; W.deathCause = src || '격추/추락';
    if (!W.lastHitMeta) {
      W.lastHitMeta = {
        kind: 'ENV', wpnName: W.deathCause, seek: 'NONE',
        ownerId: null, ownerName: W.deathCause,
        ownerPos: safePos.slice(), ownerVel: safeVel.slice(),
        mslPos: safePos.slice(), mslVel: safeVel.slice(),
      };
    } else {
      if (!W.lastHitMeta.ownerPos) W.lastHitMeta.ownerPos = safePos.slice();
      if (!W.lastHitMeta.ownerVel) W.lastHitMeta.ownerVel = safeVel.slice();
      if (!W.lastHitMeta.mslPos) W.lastHitMeta.mslPos = safePos.slice();
      if (!W.lastHitMeta.mslVel) W.lastHitMeta.mslVel = safeVel.slice();
    }
    if (typeof buildBlackboxAar === 'function') {
      try { buildBlackboxAar(W, W.deathCause); } catch (e) { console.warn('AAR skip:', e); }
    }
    W.player.vel = V.mul(safeVel, 0.5);
  }
  else if (a.isStonehengePart) {
    if (typeof onStonehengePartKilled === 'function') onStonehengePartKilled(W, a);
  }
  else if (a.isChandelierPart) {
    a.destroyed = true;
    W.kills++; masteryKill(W, a); const kpTag = formatKpTag(acMasteryKill(W, a));
    W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
    if (a.partType === 'coolingUnit') {
      const remC = (W.chandelier && W.chandelier.parts) ? W.chandelier.parts.filter((p) => p.partType === 'coolingUnit' && !p.destroyed && p.alive).length : 0;
      call(W, `${a.name} DESTROYED! (COOLING LEFT: ${remC}/10)`, '#7dff8a');
      msg(W, `${a.callsign} 파괴 완료! (잔여 주 냉각 장치: ${remC}/10기)${kpTag}`, 3.8);
    } else if (a.partType === 'coolingCover') {
      if (W.chandelier && W.chandelier.parts) {
        const cool = W.chandelier.parts.find((p) => p.partKey === a.targetCoolKey);
        if (cool) { cool.covered = false; cool.hitDirRule = null; }
      }
      call(W, `${a.name} BLOWN OFF! — COOLING UNIT EXPOSED!`, '#ffd24a');
      msg(W, `${a.callsign} 파괴! 이제 아래쪽 냉각 장치를 위에서도 자유롭게 타격할 수 있습니다!${kpTag}`, 4.0);
    } else if (a.partType === 'backupCooling') {
      call(W, `BACKUP COOLING DESTROYED! — MAIN BARREL OPENING!`, '#ff9a3c');
      msg(W, `하부 통로 예비 냉각 장치 완파! 통로 북쪽 출구로 그대로 직진해 탈출하십시오!${kpTag}`, 5.0);
    } else if (a.partType === 'barrelCore') {
      call(W, `CHANDELIER CORE DESTROYED!`, '#7dff8a');
      msg(W, `주포신 내부 중심 코어 완파!${kpTag}`, 4.5);
    } else {
      call(W, `${a.name} DESTROYED!`, '#7dff8a');
      msg(W, `샹들리에 방공포 [${a.callsign}] 파괴!${kpTag}`, 3.0);
    }
  }
  else if (a.isXanxusPart) {
    a.destroyed = true;
    W.kills++; masteryKill(W, a); const kpTag = formatKpTag(acMasteryKill(W, a));
    W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
    if (a.partType === 'sideSkirt') {
      // 해당 사이드 스커트가 덮고 있던 보조 무한궤도 2개 즉시 노출!
      if (W.xanxus && W.xanxus.parts) {
        for (const p of W.xanxus.parts) {
          if (p.partType === 'auxTrack' && p.parentSkirt === a.sideKey && !p.destroyed) {
            p.alive = true;
          }
        }
      }
      const remS = (W.xanxus && W.xanxus.parts) ? W.xanxus.parts.filter((p) => p.partType === 'sideSkirt' && p.alive).length : 0;
      call(W, `${a.name} BLOWN OFF! — AUX TRACKS EXPOSED!`, '#7dff8a');
      msg(W, `${a.callsign} 파괴 완료! 안쪽의 보조 무한궤도 2개가 노출되었습니다! (잔여 스커트: ${remS}/4)${kpTag}`, 4.2);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'skirtBroken', false);
    } else if (a.partType === 'auxTrack') {
      const remT = (W.xanxus && W.xanxus.parts) ? W.xanxus.parts.filter((p) => p.partType === 'auxTrack' && !p.destroyed).length : 0;
      call(W, `${a.name} DESTROYED! (TRACKS LEFT: ${remT}/8)`, '#ff9a3c');
      msg(W, `${a.callsign} 파괴! (잔여 보조 무한궤도: ${remT}/8개)${kpTag}`, 3.5);
    } else if (a.partType === 'primaryPower') {
      const remP = (W.xanxus && W.xanxus.parts) ? W.xanxus.parts.filter((p) => p.partType === 'primaryPower' && !p.destroyed).length : 0;
      call(W, `${a.name} DESTROYED! — DAMPER FAILING! (${remP}/2)`, '#ffd24a');
      msg(W, `${a.callsign} 파괴! 유압 완충기가 정지하며 차체가 기울기 시작합니다! (잔여 1차 동력원: ${remP}/2기)${kpTag}`, 4.2);
    } else if (a.partType === 'thruster') {
      const remTh = (W.xanxus && W.xanxus.parts) ? W.xanxus.parts.filter((p) => p.partType === 'thruster' && !p.destroyed).length : 0;
      call(W, `${a.name} DESTROYED! (THRUSTERS LEFT: ${remTh}/2)`, '#ff5555');
      msg(W, `${a.callsign} 폭발! (잔여 로켓 스러스터 블록: ${remTh}/2기)${kpTag}`, 4.0);
      if (W.mission === 9 && remTh <= 1 && typeof triggerScenarioEvent === 'function' && !W.radioDone.thrusterHalfDestroyed) {
        triggerScenarioEvent(W, 'thrusterHalfDestroyed', false);
      }
    } else if (a.partType === 'xanxusCore') {
      call(W, `REACTOR CORE DESTROYED!`, '#7dff8a');
      msg(W, `육상전함 주포 하부 중앙 원자로 코어 완파!${kpTag}`, 4.5);
    } else {
      call(W, `${a.name} DESTROYED!`, '#7dff8a');
      msg(W, `육상전함 무장 [${a.callsign}] 파괴 완료! (재생 불가)${kpTag}`, 3.5);
    }
  }
  else if (a.kind === 'silo') {
    W.kills++; const kpTag = formatKpTag(acMasteryKill(W, a));
    msg(W, 'SILO DESTROYED - 협곡을 빠져나가면 CLEAR' + kpTag, 6);
    W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
  }
  else if (a.kind === 'ship') {
    W.kills++; const left = W.ground.filter((g) => g.kind === 'ship' && g.alive).length;
    const kpTag = formatKpTag(acMasteryKill(W, a));
    msg(W, 'SUNK: ' + a.name + ' 격침! (잔여 함선 ' + left + '/' + W.ground.filter((g) => g.kind === 'ship').length + ')' + kpTag, 4);
    W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
  }
  else if (a.kind === 'aag' || a.kind === 'sam' || (!a.friendly && (a.kind === 'tank' || a.kind === 'bunker' || a.kind === 'truck'))) {
    W.kills++; const left = W.ground.filter((g) => g.alive).length;
    const tLabel = a.name || (a.kind === 'sam' ? 'SAM' : a.kind === 'aag' ? 'AAG' : a.kind.toUpperCase());
    const kpTag = formatKpTag(acMasteryKill(W, a));
    msg(W, `DESTROYED: ${tLabel}  (잔여 지상표적 ${left}/${W.ground.length})${kpTag}`, 3);
    W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
  }
  else if (a.kind === 'redtarget') {   // [테스트] 붉은 목표 파괴 -> 지상 아군 전원 즉사 (손실로 집계)
    let n = 0; for (const f of W.allies) if (f.alive) { f.alive = false; f.hp = 0; W.friendlyLost++; n++; W.fx.push({ type: 'boom', pos: f.pos.slice(), t: 0 }); }
    msg(W, 'RED TARGET 파괴 - 지상 아군 ' + n + '기 전원 소멸', 6); W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
  }
  else if (a.friendly) {
    W.friendlyLost++;
    if (W.mission === 8 && a === W.carrier) {
      call(W, 'PTOS ENTERPRISE SUNK! — USE SOUTH AIRBASE!', '#ff3a3a');
      msg(W, '경고: 아군 항공모함 PTOS 엔터프라이즈가 라팔 편대의 공습에 격침되었습니다! 이제 남서쪽 원거리 지상 기지 활주로만 이용할 수 있습니다!', 8);
    } else {
      msg(W, 'FRIENDLY FIRE: 아군 ' + (a.kind === 'tank' ? '전차' : '장갑차') + ' 파괴', 4);
    }
  }
  else if (a.isPatrol) {
    call(W, `${a.callsign || a.code} SHOT DOWN — SEARCH SLOWED!`, '#ff5a3a');
    msg(W, `아군 대잠초계기 ${a.callsign || a.code} 피격 추락! 탐색 원 축소 속도가 감소합니다! (남서쪽 기지에서 후속 초계기 이륙 대기)`, 5);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'patrolLost', false);
  }
  else if (a.kind === 'wingman') {
    if (a.ejected) {
      a.pilotKilled = false;
      call(W, `${a.code} EJECTING — PILOT SAFE`, '#ffae42');
      msg(W, `아군 ${a.squadLabel ? a.squadLabel + ' [' + a.code + ']' : '윙맨 ' + a.code} 긴급 조기 사출! (생존 탈출 · 해당 임무 전열 이탈)`, 4.5);
    } else {
      const isPilotK = /파일럿 킬|조종석/.test(String(src || ''));
      call(W, isPilotK ? `${a.code} LOST — PILOT KIA` : `${a.code} LOST`, isPilotK ? '#ff4444' : '#fa4');
      msg(W, `아군 ${a.isUav45 ? '슬레이브 무인기 ' + a.code + ' (UAV-45 Malebolge)' : a.squadLabel ? a.squadLabel + ' [' + a.code + ']' : '윙맨 ' + a.code} 격추! (원인: ${src || '격추/추락'})`, 4.5);
    }
  }
  else if (a.isSubPart) {
    W.kills++; masteryKill(W, a); const kpTag = formatKpTag(acMasteryKill(W, a));
    W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
    if (a.partType === 'ballast') {
      const remB = (W.sub && W.sub.parts) ? W.sub.parts.filter((p) => p.partType === 'ballast' && p.alive).length : 0;
      call(W, `${a.name} DESTROYED! (BALLAST LEFT: ${remB}/4)`, '#ff9a3c');
      msg(W, `${a.callsign} 파괴 완료! (잔여 밸러스트 탱크: ${remB}/4기)${kpTag}`, 4);
    } else if (a.partType === 'subWpn') {
      call(W, `${a.name} DESTROYED!`, '#7dff8a');
      msg(W, `알리콘 무장 [${a.callsign}] 완전 파괴! (재생 불가)${kpTag}`, 3.5);
    } else if (a.partType === 'cannonCore') {
      if (W.sub) {
        W.sub.alive = false;
        for (let k = -4; k <= 4; k++) {
          W.fx.push({ type: 'boom', pos: V.add(W.sub.pos, V.mul(W.sub.f, k * 50)), t: 0, big: true });
        }
      }
      for (const u of W.escorts) if (u.alive && u.isSluav) killAc(W, u, '모함(알리콘) 격침으로 인한 제어 상실');
      call(W, 'ALICORN RAIL CANNON DESTROYED — TARGET SUNK!', '#7dff8a');
      msg(W, `초대형 전략 레일건 하부 구동부 유폭! 잠수항공모함 알리콘이 침몰합니다!${kpTag}`, 7);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'subSunk', true);
    }
  }
  else if (a.isAasPart) {
    if (a.partType === 'mainProp' && a.regenLeft > 0) {
      a.regenLeft--;
      a.regenTimer = MISSION6.mainPropRegenT;
      W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
      call(W, `${a.name} DISABLED (REGEN IN ${MISSION6.mainPropRegenT}s) — UAV COUNTER-SWARM!`, '#fa4');
      msg(W, `${a.callsign} 1차 파괴! (${MISSION6.mainPropRegenT}초 후 1회 재생) — AAS가 방어용 MQ-101 무인기 편대를 긴급 사출합니다!`, 4.8);
      if (typeof spawnAasUavSwarm === 'function') spawnAasUavSwarm(W, AAS_SPEC.uav.emergencyCount, 'EMERGENCY');
    } else if (a.partType === 'bellyCore') {
      W.kills++; masteryKill(W, a); const kpTag = formatKpTag(acMasteryKill(W, a));
      W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
      if (W.aas) {
        W.aas.alive = false;
        for (let k = -4; k <= 4; k++) {
          W.fx.push({ type: 'boom', pos: V.add(W.aas.pos, V.mul(W.aas.r, k * 115)), t: 0, big: true });
        }
      }
      for (const u of W.escorts) if (u.alive && u.isM6Uav) killAc(W, u, '모함(AAS) 추락으로 인한 제어 상실');
      call(W, 'AAS VENTRAL CORE DESTROYED — TARGET SPLASH!', '#7dff8a');
      msg(W, `AAS 동체 하부 코어 완전 파괴! 전략 공중전함 아스널 버드가 연쇄 폭발하며 추락합니다!${kpTag}`, 7);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'aasDestroyed', true);
    } else if (a.partType === 'aasWeapon') {
      W.kills++; masteryKill(W, a); const kpTag = formatKpTag(acMasteryKill(W, a));
      W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
      if (a.wpnKind === 'tls' && W.aas && W.aas.tls) {
        W.aas.tls.state = 'DEAD';
        W.aas.tls.timer = 0;
        W.tlsWarn = false;
        call(W, 'AAS FORWARD TLS DESTROYED!', '#7dff8a');
        msg(W, `AAS 전방 TLS 대구경 레이저 유닛 완전 파괴! (재생 불가 — 전방 레이저 위협 소멸)${kpTag}`, 4.5);
      } else if (a.wpnKind === 'plsl') {
        call(W, 'AAS REAR PLSL TURRET DESTROYED!', '#7dff8a');
        msg(W, `AAS 후방 펄스 레이저(PLSL) 포대 완전 파괴! (재생 불가 — 후방 레이저 위협 소멸)${kpTag}`, 4.5);
      } else {
        const remSam = (W.aas && W.aas.parts) ? W.aas.parts.filter((p) => p.wpnKind === 'sam' && p.alive).length : 0;
        call(W, `${a.name} DESTROYED! (SAM LEFT: ${remSam}/12)`, '#7dff8a');
        msg(W, `${a.callsign} 파괴 완료! (잔여 AAS 상부 SAM 포대: ${remSam}/12기)${kpTag}`, 3.2);
      }
    } else {
      W.kills++; masteryKill(W, a); const kpTag = formatKpTag(acMasteryKill(W, a));
      W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
      const rem = (W.aas && W.aas.parts) ? W.aas.parts.filter((p) => (p.partType === 'mainProp' || p.partType === 'subProp') && (p.alive || p.regenTimer > 0)).length : 0;
      call(W, `${a.name} DESTROYED! (PROPS LEFT: ${rem})`, '#ff9a3c');
      msg(W, `${a.callsign} 완전 파괴! (잔여 프로펠러: ${rem}기)${kpTag}`, 3.5);
      if (a.partType === 'mainProp' || rem === 5 || rem === 2) {
        if (typeof spawnAasUavSwarm === 'function') spawnAasUavSwarm(W, AAS_SPEC.uav.emergencyCount, 'EMERGENCY');
      }
    }
  }
  else if (a.ace) {
    W.kills++;
    if (a.cred && a.cred.by === 'player') recordHitFeedback(W, { kill: true });
    if (typeof recordBlackboxKill === 'function') recordBlackboxKill(W, a, src, (a.cred && a.cred.type) || null);
    const causeTag = /파일럿 킬/.test(String(src || '')) ? ' [파일럿 킬]' : /주익 절단/.test(String(src || '')) ? ' [주익 절단]' : /스핀 추락|엔진 완파 추락/.test(String(src || '')) ? ' [중파 추락]' : '';
    masteryKill(W, a); const kpTag = formatKpTag(acMasteryKill(W, a));
    msg(W, 'SPLASH: ' + a.callsign + ' 격추' + causeTag + kpTag, 5);
    // [AM5] 인섹트 편대(에이스급 Su-35S)는 이 분기로 들어온다: 4기 전원 격추 시 무전 재생
    if (W.mission === 12 && a.isAquila && !W.over && typeof onStonehengeInsectKilled === 'function') onStonehengeInsectKilled(W, a);
    if (typeof triggerScenarioEvent === 'function') {
      if (W.mission === 9 && a.isMolido && !W.radioDone.molidoKilled) {
        triggerScenarioEvent(W, 'molidoKilled', true);
      } else if (W.mission === 10 && a.werewolfId) {
        if (a.werewolfId === 'oleg' && !W.radioDone.olegKilled) {
          triggerScenarioEvent(W, 'olegKilled', true);
        } else if (a.werewolfId === 'sugar' && !W.radioDone.sugarKilled) {
          triggerScenarioEvent(W, 'sugarKilled', true);
        }
        const remWolf = (W.escorts || []).some((e) => e.alive && e.werewolfId);
        if (!remWolf && !W.radioDone.werewolfCleared) {
          triggerScenarioEvent(W, 'werewolfCleared', false);
        }
      }
    }
  }
  else {
    W.kills++;
    if (a.cred && a.cred.by === 'player') recordHitFeedback(W, { kill: true });
    if (W && W.isMultiplayer && a.isMpBot && !a.friendly && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
      const pd = a.pDmg || {};
      let totP = 0;
      for (const k in pd) totP += pd[k];
      const byPlayer = (a.cred && a.cred.by === 'player') || a.aesaJamCred || totP >= 0.35 * (a.pMax || a.hpMax || 1);
      if (byPlayer && typeof window.MP_NET.sendBotKill === 'function') {
        window.MP_NET.sendBotKill(a.mpBotId || a.id, a.callsign || 'AI BANDIT', src || 'MISSILE');
      }
    }
    if (typeof recordBlackboxKill === 'function') recordBlackboxKill(W, a, src, (a.cred && a.cred.type) || null);
    masteryKill(W, a); const kpTag = formatKpTag(acMasteryKill(W, a));
    const causeTag = a.ejected
      ? ' [조기 사출]'
      : /잔해 충돌/.test(String(src || ''))
        ? ' [잔해 연쇄 격추]'
        : /공중 충돌/.test(String(src || ''))
          ? ' [공중 충돌]'
          : /파일럿 킬/.test(String(src || ''))
            ? ' [파일럿 킬]'
            : /주익 절단/.test(String(src || ''))
              ? ' [주익 절단]'
              : /FCS 파괴 실속|스핀 추락|엔진 완파 추락/.test(String(src || ''))
                ? ' [중파 추락]'
                : '';
    if (a.ejected) {
      call(W, 'BANDIT EJECTED — KILL CONFIRMED!', '#7dff8a');
    }
    const leadTag = a.isFlightLead && !/\[LEAD\]/.test(String(a.callsign || '')) ? ' [편대장]' : '';
    const tgtLabel = a.kind === 'bomber'
      ? '폭격기'
      : (a.callsign ? a.callsign : (W.mission === 4 || W.mission === 5) && ENEMY_TYPES[a.code] ? ENEMY_TYPES[a.code].name : '호위기 "' + a.code + '"');
    msg(W, 'SPLASH: ' + tgtLabel + leadTag + ' 격추' + causeTag + kpTag, 3);
    // 미션 4 텐그리 편대장 '칸' 격추 시 럭스 루나에 BGM 페이드 아웃 정지 연동
    if (W.mission === 4 && typeof triggerScenarioEvent === 'function') {
      if (a.isKhan && !W.radioDone.khanKilled) {
        triggerScenarioEvent(W, 'khanKilled', true);
        W.khanKilledBgmStopped = true;
        if (typeof BGM !== 'undefined') BGM.stop(0.8);
      }
      else if (a.isTengri && !W.radioDone.tengriFirstKill) triggerScenarioEvent(W, 'tengriFirstKill', true);
    }
  }
}

function awardManeuverKillMastery(W, victim) {
  const P = W && W.player;
  if (!P || !P.alive || !P.ac || !victim || victim.isUav) return;

  // 1) 탑승 기체 마스터리 +2
  if (typeof AC_MASTERY_CFG !== 'undefined' && AC_MASTERY_CFG.count && typeof AC_MASTERY_KILLS !== 'undefined') {
    const acFam = (typeof AC_FAMILY !== 'undefined' && AC_FAMILY[P.ac.key]) || P.ac.key;
    if (AC_MASTERY_KILLS[acFam] != null) {
      const beforeSpo15 = typeof isSpo15Active === 'function' && isSpo15Active(P.ac);
      AC_MASTERY_KILLS[acFam] += 2;
      if (typeof saveAcMastery === 'function') saveAcMastery();
      if (beforeSpo15 && typeof isSpo15Active === 'function' && !isSpo15Active(P.ac)) {
        call(W, 'RWR MODERNIZED // L-150 PASTEL DIGITAL', '#5cf');
        msg(W, `${P.ac.name} 마스터리 달성! SPO-15LM 아날로그 RWR → L-150 파스텔 디지털 RWR 영구 교체 완료`, 7);
      }
    }
  }

  // 2) 현재 로드아웃에 장착된 모든 마스터리 무장 계열 +2
  if (typeof MASTERY_CFG !== 'undefined' && MASTERY_CFG.count && typeof MASTERY_KILLS !== 'undefined') {
    const equippedFams = new Set();
    // 슬롯 1 (IR): MICA IR 계열
    if (P.slot1 === 'mica_ir' || P.slot1 === 'mica_ir_ng') equippedFams.add('mica_ir');
    // 슬롯 2 (ARH): AIM-120 계열 또는 MICA EM 계열 (R-27ET 등 IR 무장 제외)
    if (P.slot2 === 'mica_em' || P.slot2 === 'mica_em_ng') equippedFams.add('mica_em');
    else if (P.slot2 === 'aim120d' || P.slot2 === 'r77m' || (!P.slot2 && P.st && (P.st.aim120 > 0 || (P.baseSt && P.baseSt.aim120 > 0)))) equippedFams.add('aim120');
    // 슬롯 3 (SARH/BVR): AIM-7 계열 (R-37M, Meteor 제외)
    if (P.slot3 === 'aim7p' || (!P.slot3 && P.st && (P.st.aim7 > 0 || (P.baseSt && P.baseSt.aim7 > 0)))) equippedFams.add('aim7');

    if (equippedFams.size > 0) {
      for (const fam of equippedFams) {
        if (MASTERY_KILLS[fam] != null) MASTERY_KILLS[fam] += 2;
      }
      if (typeof saveMastery === 'function') saveMastery();
    }
  }

  let mkKp = 2;
  if (typeof calcTargetKpReward === 'function') {
    const kpRes = calcTargetKpReward(victim, P.ac);
    mkKp = Math.max(2, (kpRes.kp || 1) + 1);
  }
  if (typeof awardNationKillPoints === 'function') {
    awardNationKillPoints(P.ac, mkKp, W);
  }
  W.kills = (W.kills || 0) + 1;
  call(W, 'MANEUVER KILL! (ALL MASTERY +2)', '#ffd24a');
  msg(W, `기동 격추 성공! (${victim.callsign || victim.name || '적기'} 지형 충돌 유도 — 탑승 기체 및 장착 무장 마스터리 +2 · 국가 트리 +${mkKp} KP)`, 5);
}

function formatKpTag(res) {
  if (!res || !(res.kp > 0)) return '';
  if (res.genDelta > 0) return ` (+${res.kp} KP · UP+${res.genDelta})`;
  if (res.genDelta < 0) return ` (+${res.kp} KP · DN${res.genDelta})`;
  return ` (+${res.kp} KP)`;
}

function acMasteryKill(W, a) {
  if (!AC_MASTERY_CFG.count) return null;
  const isAutoGroundOrPart = !a || a.kind === 'silo' || a.kind === 'ship' || a.kind === 'aag' || a.kind === 'sam'
    || a.kind === 'tank' || a.kind === 'bunker' || a.kind === 'truck'
    || a.isSubPart || a.isXanxusPart || a.isChandelierPart || a.isAasPart || a.isStonehengePart;
  if (!isAutoGroundOrPart) {
    const d = a.pDmg || {}; let total = 0;
    for (const k in d) total += d[k];
    const credited = (a.cred && a.cred.by === 'player') || a.aesaJamCred || total >= MASTERY.assistFrac * (a.pMax || a.hpMax || 1);
    if (!credited) return null;
  }
  // 국가별 테크트리 킬 포인트(KP) 차등·세대차 적립 — 모든 기체에 대해 정상 적립
  let kpRes = null;
  if (typeof awardNationKillPoints === 'function' && W && W.player && W.player.ac) {
    if (typeof calcTargetKpReward === 'function') {
      kpRes = calcTargetKpReward(a, W.player.ac);
    } else {
      const fb = (a && (a.ace || a.isKhan || a.isPixy || a.isBoss)) ? 6 : (a && a.kind === 'bomber') ? 2 : 1;
      kpRes = { kp: fb, baseKp: fb, genDelta: 0 };
    }
    const gained = awardNationKillPoints(W.player.ac, kpRes.kp, W);
    if (!gained || !(gained.amount > 0)) kpRes = null;
  }
  const fam = AC_FAMILY[W.player.ac.key] || W.player.ac.key;
  if (!(fam in AC_MASTERY_KILLS)) return kpRes;
  const before = acMasteryOn(fam);
  const beforeSpo15 = typeof isSpo15Active === 'function' && isSpo15Active(W.player.ac);
  const M = AC_MASTERY[fam];
  const beforeMaster = M && M.masterNeed ? (AC_MASTERY_KILLS[fam] >= M.masterNeed) : true;
  AC_MASTERY_KILLS[fam]++; saveAcMastery();
  const afterSpo15 = typeof isSpo15Active === 'function' && isSpo15Active(W.player.ac);
  const spo15UpgradedNow = beforeSpo15 && !afterSpo15;

  if (spo15UpgradedNow) {
    call(W, 'RWR MODERNIZED // L-150 PASTEL DIGITAL', '#5cf');
    if (typeof window !== 'undefined' && typeof window.playRwrCue === 'function') window.playRwrCue('new_contact', 'digital');
    if (!before && acMasteryOn(fam) && fam === 'su24') {
      msg(W, 'Su-24M 마스터리 달성! L-150 파스텔 디지털 RWR 영구 교체 & Su-34 토글 해금', 7);
    } else {
      msg(W, `${W.player.ac.name} 마스터리 달성! SPO-15LM 아날로그 RWR → L-150 파스텔 디지털 RWR 영구 교체 완료`, 7);
    }
    return kpRes;
  }

  if (!before && acMasteryOn(fam)) {
    msg(W, M.name + ' 마스터리 달성! 다음 출격부터 ' + (M.swap ? M.label + ' 대신 ' + M.name + ' 사용' : M.label + '/' + M.name + ' 토글 가능'), 6);
  } else if (!acMasteryOn(fam)) {
    msg(W, M.label + ' 기체 마스터리 ' + AC_MASTERY_KILLS[fam] + '/' + M.need, 2.5);
  } else if (M && M.masterNeed && !beforeMaster) {
    if (AC_MASTERY_KILLS[fam] >= M.masterNeed) {
      msg(W, `${M.label} 마스터리(${M.masterNeed}킬) 달성!`, 6);
    } else {
      const spoInfo = typeof getSpo15Info === 'function' ? getSpo15Info(W.player.ac) : null;
      const lbl = spoInfo ? `${spoInfo.label} L-150 디지털 RWR 마스터리` : `${M.label} 기체 마스터리`;
      msg(W, `${lbl} ${AC_MASTERY_KILLS[fam]}/${M.masterNeed}`, 2.5);
    }
  }
  return kpRes;
}

function recordPlayerDmg(A, type, dmg) {
  if (!A.pDmg) { A.pDmg = {}; A.pMax = A.hpMax || A.hp; }
  A.pDmg[type] = (A.pDmg[type] || 0) + clamp(dmg, 0, Math.max(0, A.hp));
}

function masteryKill(W, a) {
  const d = a.pDmg; if (!d) return;
  let total = 0, best = null, bv = 0;
  for (const k in d) { total += d[k]; if (k !== 'gun' && d[k] > bv) { best = k; bv = d[k]; } }
  let type = null;
  if (a.cred && a.cred.by === 'player' && a.cred.type !== 'gun') type = a.cred.type;
  else if (best && total >= MASTERY.assistFrac * (a.pMax || a.hpMax || 1)) type = best;
  if (!type) return;
  const fam = type === 'aim7p' ? 'aim7' : (type === 'aim120d' || type === 'r77m') ? 'aim120' : type === 'mica_ir_ng' ? 'mica_ir' : type === 'mica_em_ng' ? 'mica_em' : type;
  if (!MASTERY_CFG.count || !(fam in MASTERY_KILLS)) return;
  const before = masteryOn(fam);
  MASTERY_KILLS[fam]++; saveMastery();
  W.masteryKills = W.masteryKills || {}; W.masteryKills[fam] = (W.masteryKills[fam] || 0) + 1;
  const M = MASTERY[fam];
  if (!before && masteryOn(fam)) msg(W, M.name + ' 마스터리 달성! 다음 출격부터 ' + M.label + ' 대신 ' + M.name + ' 사용', 6);
  else if (!masteryOn(fam)) msg(W, M.label + ' 마스터리 ' + MASTERY_KILLS[fam] + '/' + M.need, 2.5);
}

function checkAasWeaponDir(W, part, atkPos, atkVel) {
  if (!part || !part.hitDirRule || !W.aas || !W.aas.alive) return { ok: true };
  const aas = W.aas;
  const pPos = part.pos;
  const refPos = atkPos || (W.player ? W.player.pos : pPos);
  const rel = V.sub(refPos, pPos);
  const d = V.len(rel) || 1;
  const dirFromPart = V.mul(rel, 1 / d); // 부위에서 공격자(또는 탄의 직전 위치)를 바라본 단위벡터
  const fDotPos = V.dot(dirFromPart, aas.f);
  const uDotPos = V.dot(dirFromPart, aas.u);

  // 발사체 속도 벡터가 있으면 탄의 진입 방향(부위 쪽에서 날아온 반대 벡터 = -vel)도 함께 계산
  let fDotVel = fDotPos, uDotVel = uDotPos;
  if (atkVel && V.len(atkVel) > 1) {
    const incomingFrom = V.mul(V.norm(atkVel), -1);
    fDotVel = V.dot(incomingFrom, aas.f);
    uDotVel = V.dot(incomingFrom, aas.u);
  }
  // 플레이어 기체 기준 상대 위치도 보조로 확인 (유도 미사일이 곡선으로 돌더라도 플레이어가 올바른 사격 위치에서 쏘면 인정하거나 탄이 올바른 각도로 꽂히면 인정)
  let fDotPl = -99, uDotPl = -99;
  if (W.player && W.player.alive) {
    const relP = V.sub(W.player.pos, pPos), dP = V.len(relP) || 1;
    const dirP = V.mul(relP, 1 / dP);
    fDotPl = V.dot(dirP, aas.f);
    uDotPl = V.dot(dirP, aas.u);
  }

  if (part.hitDirRule === 'FRONT') {
    // 정면 타격: 공격 위치 또는 탄 진입 각도가 전방(fDot > 0.15)이어야 함
    const ok = (fDotPos > 0.15) || (fDotVel > 0.15) || (fDotPl > 0.22);
    return { ok, reason: '정면(기수 전방)에서만 타격 가능' };
  }
  if (part.hitDirRule === 'TOP') {
    // 상부 타격: 공격 위치 또는 탄 진입 각도가 상부(uDot > 0.08)여야 함
    const ok = (uDotPos > 0.08) || (uDotVel > 0.12) || (uDotPl > 0.12);
    return { ok, reason: '상부(기체 위쪽)에서만 타격 가능' };
  }
  if (part.hitDirRule === 'REAR_LOWER') {
    // 후방 아래쪽 타격: 후방(fDot < -0.10)이면서 동시에 하단(uDot < -0.02)이어야 함
    const okPos = (fDotPos < -0.10 && uDotPos < -0.02);
    const okVel = (fDotVel < -0.10 && uDotVel < -0.02);
    const okPl  = (fDotPl  < -0.15 && uDotPl  < -0.03);
    return { ok: okPos || okVel || okPl, reason: '후방 아래쪽(하단 후미)에서만 타격 가능' };
  }
  return { ok: true };
}

function hurt(W, a, amt, src, cred, atkPos, atkVel) {
  if (!a.alive) return;
  // 역할군 특화 피해 보정 (싱글/비-멀티플레이어 로컬 판정 포함):
  // - INTERCEPTOR: 특수기(AWACS/정찰기/전략폭격기/핵탑재기/린드부름) 대상 공대공 피해 +25%
  // - SEAD_EW: 방공망(SAM/레이더/AAA/본진 방어 포대) 대상 피해 160%
  if (W && W.player && a !== W.player && !a.friendly && !a.isRemotePlayer && !a.mpBaseTeam && !a.mpDefenseId) {
    const fromP = (cred && cred.by === 'player') || (!cred && !/AAG|CIWS|SAM|파편|충격파 스침/i.test(String(src || '')));
    if (fromP && typeof getAircraftRoleClass === 'function' && W.player.ac) {
      const pRole = getAircraftRoleClass(W.player.ac.key).id;
      if (pRole === 'INTERCEPTOR') {
        const tKey = String(a.acKey || a.aircraft || a.type || '').toLowerCase();
        const tRole = tKey ? getAircraftRoleClass(tKey).id : '';
        const isSpecialAir = !!(a.isAwacs || a.isRecon || a.kind === 'bomber' || a.kind === 'awacs' || tRole === 'BOMBER' || tRole === 'RECON' || tKey === 'f35c_nuke' || tKey === 'bm335');
        if (isSpecialAir) amt = Math.round(amt * 1.25);
      } else if (pRole === 'SEAD_EW') {
        const isAirDef = !!(a.kind === 'sam' || a.kind === 'radar' || a.kind === 'aag' || a.kind === 'ciws' || /sam|radar|aaa|aag|방공/i.test(String(a.name || a.kind || '')));
        if (isAirDef) amt = Math.round(amt * 1.60);
      }
    }
  }
  // 정찰기(RECON) 스캔 마킹 피해 배율 (일반 적기/지상/함선 ×2.0, 본진 ×1.5)
  if (a.reconMarkedUntil && W && W.t < a.reconMarkedUntil && a !== W.player && !a.isRemotePlayer && !a.mpBaseTeam) {
    amt = Math.round(amt * (a.reconDmgMul || 2.0));
  }
  if (W && W.isMultiplayer && typeof window !== 'undefined' && typeof window.mpRecordTelemetryEvent === 'function') {
    const isFromPlayer = (cred && cred.by === 'player') || (!cred && a !== W.player && !/AAG|CIWS|SAM|파편|충격파 스침/i.test(String(src || '')));
    if (isFromPlayer && !a.friendly) {
      if ((cred && cred.type === 'gun') || /기총|발칸|기관포|M61|GSh|GIAT|GAU|BK-27|ADEN|DEFA|NR-30|HGP|PLSL/i.test(String(src || ''))) {
        window.mpRecordTelemetryEvent('gunDmg', amt);
      }
      if (a.mpBaseTeam && a.mpBaseTeam !== W.mpTeam) {
        window.mpRecordTelemetryEvent('baseDmg', amt);
      }
      if ((a.kind === 'sam' || a.kind === 'radar' || a.kind === 'aag') && (a.hp - amt) <= 0) {
        const isSeadOrBomb = (cred && ['arm', 'bomb', 'agm', 'sdb'].includes(cred.type))
          || /Kh-31P|AARGM|HARM|Shrike|Martel|Kh-25MP|Mk 8|GBU|CBU|RBK|FAB|KAB|SDB|JSOW|MW-1|BL755|UMPK|폭탄|자탄/i.test(String(src || ''));
        if (isSeadOrBomb) window.mpRecordTelemetryEvent('seadKill', 1);
      }
    }
  }
  if (W && W.isMultiplayer && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
    if (a.isRemotePlayer) {
      if (cred && cred.by === 'player') {
        window.MP_NET.sendHitClaim(a.peerId, amt, src);
      }
      return;
    }
    // 항공기 무장 → 호스트가 시뮬레이션하는 AI 지상·해상 유닛: 소구경 기총은 장갑 감쇠(smallCalMul), 폭발물은 splashMul 적용 후 서버(surface:hit)에 합산 전송
    if (a.isSurfaceUnit && a.surfaceSpec) {
      const fromPlayerSu = (cred && cred.by === 'player') || (!cred && !/AAG|CIWS|SAM|파편|충격파 스침/i.test(String(src || '')));
      if (!fromPlayerSu || a.friendly || a.side === 0 || !a.alive) return;
      const isGunSu = !!(cred && cred.type === 'gun');
      const calSu = (cred && cred.caliberMm) || 20;
      let mulSu = 1.0;
      if (isGunSu && calSu < 30) mulSu = a.surfaceSpec.smallCalMul != null ? a.surfaceSpec.smallCalMul : 0.5;
      else if (cred && cred.splash) mulSu = a.surfaceSpec.splashMul != null ? a.surfaceSpec.splashMul : 1.0;
      const effSu = Math.max(1, amt * mulSu);
      a.hp = Math.max(0, (a.hp || 0) - effSu);
      if (a.hp <= 0) {
        a.alive = false;
        if (W.fx) W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, dur: 1.8, r0: 4, r1: a.isNaval ? 46 : 18 });
      }
      if (typeof queueMpSurfaceHit === 'function') queueMpSurfaceHit(W, a, effSu, src);
      if (typeof recordHitFeedback === 'function') recordHitFeedback(W, { kill: !a.alive });
      return;
    }
    // 설치된 핵 장치(적 폭파조가 설치): 항공기·지상 무장으로 파괴 가능 (서버가 HP 판정)
    if (a.isNukeDevice && a.mpDeviceId) {
      const fromPlayerDv = (cred && cred.by === 'player') || (!cred && !/AAG|CIWS|SAM|파편|충격파 스침/i.test(String(src || '')));
      if (fromPlayerDv && !a.friendly && typeof window.MP_NET.sendDeviceHit === 'function') {
        window.MP_NET.sendDeviceHit(a.mpDeviceId, amt, src);
        if (typeof recordHitFeedback === 'function') recordHitFeedback(W, { kill: false });
      }
      return;
    }
    if (a.mpBaseTeam) {
      const fromPlayer = (cred && cred.by === 'player') || (!cred && !/AAG|CIWS|SAM|파편|충격파 스침/i.test(String(src || '')));
      if (fromPlayer && a.mpBaseTeam !== W.mpTeam && typeof window.MP_NET.sendBaseHit === 'function') {
        const inAsm = !!(W.mpAsmState && W.mpAsmState.active);
        window.MP_NET.sendBaseHit(a.mpBaseTeam, amt, src, !!(cred && cred.isNuke), cred && cred.nukeEventId, inAsm, (cred && cred.sodRunId) || null);
        if (typeof recordHitFeedback === 'function') recordHitFeedback(W, { kill: false });
      }
      return;
    }
    if (a.mpEscortId) {
      const fromPlayer = (cred && cred.by === 'player') || (!cred && !/AAG|CIWS|SAM|파편|충격파 스침/i.test(String(src || '')));
      if (fromPlayer && !a.friendly && a.mpEscortTeam !== W.mpTeam && typeof window.MP_NET.sendEscortHit === 'function') {
        window.MP_NET.sendEscortHit(a.mpEscortId, amt, src);
        if (typeof recordHitFeedback === 'function') recordHitFeedback(W, { kill: false });
      }
      return;
    }
    if (a.mpDefenseId) {
      const fromPlayer = (cred && cred.by === 'player') || (!cred && !/AAG|CIWS|SAM|파편|충격파 스침/i.test(String(src || '')));
      if (fromPlayer && !a.friendly && a.mpDefenseOwner !== W.mpTeam && typeof window.MP_NET.sendDefenseHit === 'function') {
        window.MP_NET.sendDefenseHit(a.mpDefenseId, amt, src);
        if (typeof recordHitFeedback === 'function') recordHitFeedback(W, { kill: false });
      }
      return;
    }
    if (a.mpRunwayTeam) {
      const fromPlayer = (cred && cred.by === 'player') || (!cred && !/AAG|CIWS|SAM|파편|충격파 스침/i.test(String(src || '')));
      if (fromPlayer && !a.friendly && a.mpRunwayTeam !== W.mpTeam && typeof window.MP_NET.sendRunwayHit === 'function') {
        window.MP_NET.sendRunwayHit(a.mpRunwayTeam, amt, src);
        if (typeof recordHitFeedback === 'function') recordHitFeedback(W, { kill: false });
      }
      return;
    }
    if (a.isMpEnemyTanker && a.mpTankerTeam) {
      const fromPlayer = (cred && cred.by === 'player') || (!cred && !/AAG|CIWS|SAM|파편|충격파 스침/i.test(String(src || '')));
      if (fromPlayer && a.mpTankerTeam !== W.mpTeam && typeof window.MP_NET.sendTankerHit === 'function') {
        window.MP_NET.sendTankerHit(a.mpTankerTeam, amt, src);
        if (typeof recordHitFeedback === 'function') recordHitFeedback(W, { kill: false });
      }
      return;
    }
    if (a.isMpEventUnit && a.mpEventUnitId) {
      const fromPlayer = (cred && cred.by === 'player') || (!cred && !/AAG|CIWS|SAM|파편|충격파 스침/i.test(String(src || '')));
      if (fromPlayer && typeof window.MP_NET.sendEventHit === 'function') {
        window.MP_NET.sendEventHit(a.mpEventUnitId, amt, src);
        if (typeof recordHitFeedback === 'function') recordHitFeedback(W, { kill: false });
      }
      return;
    }
    if (a.kind === 'player') {
      if (cred && cred.fromServer) {
        // Server-authoritative player HP update + full subsystem damage (부파/화재/실루엣 전부 적용, FCS 완파 시 즉각 추락 금지)
        const nextHp = cred.serverHpLeft != null ? Math.max(0, cred.serverHpLeft) : Math.max(0, a.hp - amt);
        // 광학 위장: 서버 확정 피해는 배율을 다시 곱하지 않고(서버 권위) 15초 해제만 적용
        if (amt > 0 && a === W.player && typeof noteCamoHit === 'function') noteCamoHit(W, a, amt, src, true);
        if (amt > 0 && typeof applyPlayerSubsystemHit === 'function') {
          W._mpSubsysNoKill = true;
          const useAtkPos = atkPos || W._mpLastAtkPos || null;
          const useAtkVel = atkVel || W._mpLastAtkVel || null;
          try {
            applyPlayerSubsystemHit(W, a, amt, src || 'HOSTILE', useAtkPos, useAtkVel);
          } finally {
            W._mpSubsysNoKill = false;
            W._mpLastAtkPos = null;
            W._mpLastAtkVel = null;
          }
        }
        a.hp = nextHp;
        W.flash = Math.max(W.flash || 0, amt >= 40 ? 0.65 : 0.35);
        W.camShake = Math.max(W.camShake || 0, amt >= 40 ? 0.65 : 0.32);
        if (typeof beep === 'function') beep(amt >= 40 ? 180 : 280, 0.08, 0.06);
        if (nextHp <= 0) {
          W._mpFromServerDamage = true;
          try { killAc(W, a, src || '격추'); } finally { W._mpFromServerDamage = false; }
        }
        return;
      }
      // Ignore visual projectiles replicated from remote human players (their real damage arrives via hit:claim -> hit:confirmed)
      if (cred && cred.fromRemoteMp) return;
      const srcStr = String(src || '');
      if (/지형|지면|충돌|추락|과G|TERRAIN|CRASH|GROUND/i.test(srcStr)) {
        window.MP_NET.sendCrash(srcStr || 'TERRAIN IMPACT');
        return;
      }
      // 광학 위장: AI 피해는 클라이언트가 신고하므로 피탄 해제 중 +50%를 신고량에 반영 (사람 플레이어 피탄은 서버 hit:confirmed 값을 그대로 사용)
      if (amt > 0 && a === W.player && typeof noteCamoHit === 'function') amt = noteCamoHit(W, a, amt, srcStr, false);
      if (amt > 0 && typeof window.MP_NET.sendAiDamage === 'function') {
        W._mpLastAtkPos = atkPos || null;
        W._mpLastAtkVel = atkVel || null;
        const atkCallsign = (cred && cred.attackerCallsign)
          || (W.lastHitMeta && W.lastHitMeta.ownerName)
          || (/SAM|ESSM|SM-2/i.test(srcStr) ? 'SAM SITE' : /AAG|CIWS/i.test(srcStr) ? 'AAA BATTERY' : 'AI BANDIT');
        const atkTeam = (cred && cred.attackerTeam) || null;
        window.MP_NET.sendAiDamage(amt, srcStr || 'AI MISSILE', atkCallsign, atkTeam);
      }
      return;
    }
  }
  if (a.isAasPart && a.hitDirRule) {
    const chk = checkAasWeaponDir(W, a, atkPos, atkVel);
    if (!chk.ok) {
      if (cred && cred.by === 'player' && (!a._lastBlockMsgT || W.t - a._lastBlockMsgT > 1.2)) {
        a._lastBlockMsgT = W.t;
        call(W, `ARMOR DEFLECTED — ${a.name}`, '#aaa');
        msg(W, `[장갑 도탄] ${a.callsign}: ${chk.reason}합니다!`, 2.2);
      }
      return;
    }
  }
  // ADFX-02 IEPWS 후방·측면(296°) 기총 피해 85% 감쇄 (정면 ±32° 공기흡입구 100% 관통 — 보스 3페이즈 & 플레이어 공통 적용)
  if (typeof isIepwsActiveOn === 'function' && isIepwsActiveOn(a) && typeof isIepwsRearGunArc === 'function' && isIepwsRearGunArc(atkPos, atkVel, a)) {
    const srcStr = String(src || '');
    const isNonGun = /EML|RG|레일건|TLS|레이저|MPBM|미사일|폭탄|어뢰|파편|충격파/i.test(srcStr);
    const isGunHit = !isNonGun && (
      /기총|HGP|GSh|M61|GAU|GIAT|AAG|CIWS|방어 터렛|기관포|보포스/i.test(srcStr) ||
      (cred && (cred.type === 'gun' || cred.type === 'rear_turret'))
    );
    // [보스 ADFX-02 전용] 후방·측면에서는 레일건(EML/RG)과 TLS(도트 피해)를 99% 감쇄
    const isBeamHit = !!a.isAdfx02 && !/MPBM|미사일|폭탄|어뢰/.test(srcStr) && /EML|RG|레일건|코디움|TLS|레이저/.test(srcStr);
    if (isBeamHit) {
      const beamMul = (typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.rearBeamDmgMul != null) ? IEPWS_SPEC.rearBeamDmgMul : 0.01;
      amt *= beamMul;
      if (!a._lastIepwsBeamMsgT || W.t - a._lastIepwsBeamMsgT > 1.5) {
        a._lastIepwsBeamMsgT = W.t;
        if (cred && cred.by === 'player') {
          call(W, 'ECM POD DEFLECT (-99%) — HEAD-ON ±32° ONLY!', '#55d8ff');
          msg(W, 'ECM 포드가 후방·측면의 레일건·TLS 피해를 99% 감쇄 중입니다! 정면 ±32° 공기흡입구를 노리십시오!', 2.4);
        }
      }
    } else if (isGunHit) {
      const gunMul = (typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.rearGunDmgMul != null) ? IEPWS_SPEC.rearGunDmgMul : 0.15;
      amt *= gunMul;
      if (!a._lastIepwsGunMsgT || W.t - a._lastIepwsGunMsgT > 1.1) {
        a._lastIepwsGunMsgT = W.t;
        if (a.kind === 'player') {
          call(W, 'IEPWS DEFLECT (-85%)', '#55d8ff');
        } else if (cred && cred.by === 'player') {
          call(W, 'IEPWS DEFLECT (-85%) — HEAD-ON ±32° ONLY!', '#55d8ff');
          msg(W, 'IEPWS 후방 방어막이 기총 피해를 85% 감쇄 중입니다! 정면 ±32° 공기흡입구를 노리십시오!', 2.2);
        }
      }
    }
  }
  if (a.kind === 'player') {
    // 광학 위장(XFA-33): 피탄 시 15초 해제 · 해제 중 다시 맞으면 피해 x1.5 (sim/optical_camo.js)
    if (a === W.player && typeof noteCamoHit === 'function') amt = noteCamoHit(W, a, amt, src, false);
    if (W.god) return;
    if (typeof isAttackAc === 'function' && isAttackAc(a.ac) && src) {
      const isBulletOrFrag = /AAG|CIWS|기총|GSh|M61|GAU|GIAT|펄스 레이저|SAM|SM-2ER|ESSM|AAS-SAM|파편|충격파 스침/i.test(String(src));
      if (isBulletOrFrag) {
        const armorMul = (typeof ATTACK_ARMOR_SPEC !== 'undefined' && ATTACK_ARMOR_SPEC.bulletFragDamageMul) || 0.70;
        amt *= armorMul;
      }
    }
    a.lastSrc = src; W.flash = 0.25;
    if (typeof recordBlackboxDamage === 'function') recordBlackboxDamage(W, amt, src, W.lastHitMeta);
    if (typeof recordReplayPlayerDamage === 'function') recordReplayPlayerDamage(W, amt, src, W.lastHitMeta, cred);
    a.cred = cred || null;
    if (typeof applyPlayerSubsystemHit === 'function') {
      applyPlayerSubsystemHit(W, a, amt, src, atkPos, atkVel);
      W.lastHitMeta = null;
      return;
    }
    W.lastHitMeta = null;
  }
  else if (!a.friendly && a.kind !== 'wingman' && W.stats) {
    W.stats.damageDealt = (W.stats.damageDealt || 0) + Math.min(Math.max(0, a.hp), amt);
  }
  if (typeof usesAirSubsys === 'function' && usesAirSubsys(a) && typeof applyAirSubsystemHit === 'function') {
    const refAc = typeof resolveAirAcSpec === 'function' ? resolveAirAcSpec(a) : a.ac;
    if (refAc && typeof isAttackAc === 'function' && isAttackAc(refAc) && src) {
      const isBulletOrFrag = /AAG|CIWS|기총|GSh|M61|GAU|GIAT|펄스 레이저|SAM|SM-2ER|ESSM|AAS-SAM|파편|충격파 스침/i.test(String(src));
      if (isBulletOrFrag) {
        const armorMul = (typeof ATTACK_ARMOR_SPEC !== 'undefined' && ATTACK_ARMOR_SPEC.bulletFragDamageMul) || 0.70;
        amt *= armorMul;
      }
    }
    const mpTrackSub = !!(W && W.isMultiplayer && !a.friendly && typeof window !== 'undefined' && typeof window.mpRecordTelemetryEvent === 'function' && ((cred && cred.by === 'player') || (!cred && a !== W.player)));
    const prevS = (mpTrackSub && a.subsys) ? {
      comp: !!(a.subsys.computer && a.subsys.computer.dead),
      wL: !!(a.subsys.wingL && a.subsys.wingL.dead),
      wR: !!(a.subsys.wingR && a.subsys.wingR.dead),
      eL: !!(a.subsys.engL && a.subsys.engL.dead),
      eR: !!(a.subsys.engR && a.subsys.engR.dead),
      fires: Array.isArray(a.subsys.fires) ? a.subsys.fires.length : 0,
    } : null;
    const wasAliveSub = a.alive;
    applyAirSubsystemHit(W, a, amt, src, cred, atkPos, atkVel);
    if (mpTrackSub && prevS && a.subsys) {
      if (!prevS.comp && a.subsys.computer && a.subsys.computer.dead) window.mpRecordTelemetryEvent('fcsBreak', 1);
      if (!prevS.wL && a.subsys.wingL && a.subsys.wingL.dead) window.mpRecordTelemetryEvent('wingBreak', 1);
      if (!prevS.wR && a.subsys.wingR && a.subsys.wingR.dead) window.mpRecordTelemetryEvent('wingBreak', 1);
      if (!prevS.eL && a.subsys.engL && a.subsys.engL.dead) window.mpRecordTelemetryEvent('engBreak', 1);
      if (!prevS.eR && a.subsys.engR && a.subsys.engR.dead) window.mpRecordTelemetryEvent('engBreak', 1);
      const curFires = Array.isArray(a.subsys.fires) ? a.subsys.fires.length : 0;
      if (curFires > prevS.fires) window.mpRecordTelemetryEvent('fireCaused', curFires - prevS.fires);
    }
    if (mpTrackSub && wasAliveSub && !a.alive && W.player && W.player.pos && a.pos) {
      const isMslKill = (cred && ['aim9', 'aim120', 'aim7', 'msl', 'admm', 'mpbm'].includes(cred.type))
        || /AIM-|R-\d|PL-\d|MICA|IRIS|Meteor|AAM-|Magic|Super 530|Darkfire|QAAM|ADMM|MPBM/i.test(String(src || ''));
      if (isMslKill) window.mpRecordTelemetryEvent('mslKillDist', V.dist(W.player.pos, a.pos));
    }
    return;
  }
  // 대형기 5방향 잔해 피탄각 배제용 입사 방향(표적 -> 공격원) 기록
  if (a.kind !== 'player' && a.pos) {
    if (atkVel && V.len(atkVel) > 1) a._lastHitFromDir = V.norm(V.mul(atkVel, -1));
    else if (atkPos && V.dist(atkPos, a.pos) > 0.1) a._lastHitFromDir = V.norm(V.sub(atkPos, a.pos));
  }
  a.cred = cred || null;   // 마지막 피해의 출처(플레이어 막타 판정용)
  if (W.mission === 9 && a.isXanxusPart && a.partType === 'thruster' && amt > 0 && !W.radioDone.thrusterFirstHit && typeof triggerScenarioEvent === 'function') {
    triggerScenarioEvent(W, 'thrusterFirstHit', true);
  }
  // [보스 ADFX-02] 페이즈 경계 오버데미지 무시: 한 번의 피해로 다음 페이즈 임계 체력을 넘어가면, 임계점까지만 깎고 남은 피해는 버린다.
  // 페이즈가 실제로 전환될 때까지(임계점 도달 후 ~다음 틱) 들어오는 추가 피해도 무시해, 레일건 정면 직격 등의 원턴킬을 막는다.
  if (a.isAdfx02 && a.alive && typeof MISSION13 !== 'undefined') {
    const ph = a.adfxPhase || 1;
    const frac = ph === 1 ? MISSION13.phase2HpFrac : ph === 2 ? MISSION13.phase3HpFrac : 0;
    if (frac > 0) {
      const floorHp = (a.hpMax || MISSION13.bossHp) * frac - 0.01;   // 전환 판정(hpFrac <= frac)을 확실히 통과하는 값
      if (a.hp <= floorHp + 1e-6) amt = 0;
      else if (a.hp - amt < floorHp) amt = a.hp - floorHp;
    }
  }
  a.hp -= amt;
  if (a.hp <= 0) killAc(W, a, src);
}

function hasLOS(a, b) {
  const d = V.sub(b, a), dist = V.len(d);
  const bld = typeof window !== 'undefined' ? window._activeMpCityBuildings : null;
  let nearBld = null;
  if (bld && bld.length && (a[1] < 560 || b[1] < 560)) {
    const minX = Math.min(a[0], b[0]) - 150, maxX = Math.max(a[0], b[0]) + 150;
    const minZ = Math.min(a[2], b[2]) - 150, maxZ = Math.max(a[2], b[2]) + 150;
    nearBld = [];
    for (let k = 0; k < bld.length; k++) {
      const s = bld[k];
      if (s.x >= minX && s.x <= maxX && s.z >= minZ && s.z <= maxZ) nearBld.push(s);
    }
    if (!nearBld.length) nearBld = null;
  }
  const stepDist = nearBld ? 380 : 1500;
  const n = Math.max(2, Math.min(nearBld ? 64 : 40, Math.floor(dist / stepDist)));
  for (let i = 1; i < n; i++) {
    const t = i / n, x = a[0] + d[0] * t, z = a[2] + d[2] * t, y = a[1] + d[1] * t;
    if (y < terrainH(x, z)) return false;
    if (nearBld && y < 540) {
      for (let k = 0; k < nearBld.length; k++) {
        const s = nearBld[k];
        if (y < s.h && Math.abs(x - s.x) < s.hw && Math.abs(z - s.z) < s.hd) return false;
      }
    }
  }
  return true;
}

function notchProb(vc) {
  const a = Math.abs(vc);
  if (a >= 40) return 0;
  if (a >= 20) return 0.002 * (40 - a) / 20;
  if (a >= 10) return 0.002 + 0.048 * (20 - a) / 10;
  return 0.05 + 0.20 * (10 - a) / 10;
}

function rangeRate(p1, v1, p2, v2) {
  const d = V.sub(p2, p1), L = V.len(d) || 1;
  return V.dot(V.sub(v2, v1), d) / L;
}

// 펄스 도플러 노치 판정용 표적 시선 속도 성분 (|v_target · LOS| — 발사기 속도와 무관, 빔 기동 시 0)
function notchSpeed(fromPos, tgtPos, tgtVel) {
  const d = V.sub(tgtPos, fromPos), L = V.len(d) || 1;
  return Math.abs(V.dot(tgtVel || ZERO, d) / L);
}

function waveCD(M, sc, ac) {
  if (M < 0.85) return 0;
  if (ac && typeof getWaveDragProfile === 'function') {
    const wp = getWaveDragProfile(ac);
    const peak = sc ? Math.min(wp.peak, 0.017) : wp.peak;
    const floor = sc ? Math.min(wp.supFloor, 0.008) : wp.supFloor;
    const z = (M - wp.center) / Math.max(0.05, wp.width);
    const gauss = Math.exp(-0.5 * z * z);
    const rise = clamp((M - 0.85) / 0.12, 0, 1);
    const sup = M > wp.center ? floor * clamp((M - wp.center) / 0.25, 0, 1) : 0;
    return rise * Math.max(peak * gauss, sup);
  }
  if (sc) {
    if (M < 1.1) return 0.018 * (M - 0.85) / 0.25;
    return 0.018 - 0.008 * clamp((M - 1.1) / 0.9, 0, 1);
  }
  if (M < 1.05) return 0.068 * Math.pow((M - 0.85) / 0.20, 1.4);
  return 0.045 - 0.022 * clamp((M - 1.05) / 0.95, 0, 1);
}

function maxLaunchRange(type, alt, shooter) {
  const w = WPN[type];
  let baseR;
  if (w && w.launchRange) baseR = w.launchRange;
  else {
    const plus = (w && w.launchPlus) || 0;
    if (w && w.baseRange) baseR = plus + clamp(w.baseRange[0] + w.baseRange[2] * alt, w.baseRange[0], w.baseRange[1]);
    else baseR = plus + (type === 'aim120' || type === 'aim120d' ? clamp(55000 + 3.5 * alt, 55000, 95000) : clamp(40000 + 2.5 * alt, 40000, 70000));
  }
  if (shooter && typeof calcSupersonicLaunchBonus === 'function') {
    const ke = calcSupersonicLaunchBonus(shooter.ac, V.len(shooter.vel || ZERO), alt);
    if (ke.active) baseR *= ke.rangeMul;
  }
  return baseR;
}

function qWallCdAt(ac, q) {
  const qMaxPa = (ac && ac.qMax) || (ac && ac.noAb ? 36000 : ((ac && (ac.isRecon || ac.mig25MachLimit || ac.sr71ThermalSeal)) ? 95000 : ((ac && (ac.isGen6 || ac.isGen7)) ? 86000 : 72000)));
  const qOver = q > qMaxPa ? ((q - qMaxPa) / qMaxPa) : 0;
  return qOver > 0 ? (0.042 * qOver * qOver + 0.018 * qOver) : 0;
}

// 정상 상태 순수 추력 함수 (stepPlayer 및 envelope 표 공용 — 엔진 손상·VIFF 제외)
function thrustAt(ac, throttle, ab, h, M, opts) {
  if (!ac) return { dryT: 0, wetT: 0, altFactor: 1 };
  const o = opts || {};
  const t = throttle;
  const rho = o.rho != null ? o.rho : dens(h);
  let ramRelief = 0;
  const rr = ac.ramRecovery;
  if (rr && Number.isFinite(rr.startMach) && Number.isFinite(rr.fullMach) && rr.fullMach > rr.startMach && Number.isFinite(rr.relief)) {
    const rx = clamp((M - rr.startMach) / (rr.fullMach - rr.startMach), 0, 1);
    ramRelief = rr.relief * rx * rx * (3 - 2 * rx);
    // endMach(선택): 공개 최고 속도 부근에서 램 보정을 서서히 걷어 내 공개 수치를 크게 넘는 과속을 막는다 (endMach-0.3 ~ endMach 구간 페이드아웃).
    if (Number.isFinite(rr.endMach) && M > rr.endMach - 0.3) {
      const fx = clamp((M - (rr.endMach - 0.3)) / 0.3, 0, 1);
      ramRelief *= 1 - fx * fx * (3 - 2 * fx);
    }
  }
  const altExp = 0.7 * (1 - clamp(Math.max(o.altDecayRelief || 0, ramRelief), 0, 0.65));
  const altFactor = Math.pow(rho / 1.225, altExp);
  const isSc = o.isSc != null ? !!o.isSc : !!ac.supercruise;
  const g6ThrustMul = o.g6ThrustMul != null ? o.g6ThrustMul : 1.0;
  const docThrustMul = o.docThrustMul != null ? o.docThrustMul : 1.0;
  // 공개 최고 마하 거버너: AIRCRAFT_TOP_MACH 값 -0.10 ~ +0.10 구간에서 추력을 5%까지 줄인다 (MiG-25 전용 리미터가 있는 기체는 제외).
  let topMachMul = 1.0;
  const topMach = (typeof AIRCRAFT_TOP_MACH !== 'undefined' && ac.key && !ac.mig25MachLimit) ? AIRCRAFT_TOP_MACH[ac.key] : null;
  if (topMach && M > topMach - 0.10) {
    const tx = clamp((M - (topMach - 0.10)) / 0.20, 0, 1);
    topMachMul = 1 - 0.95 * tx * tx * (3 - 2 * tx);
  }
  // 임시 마하 상한(opts.machCap, 예: 광학 위장 활성 중 M1.5): 상한 -lo ~ +hi 의 좁은 구간에서 추력을 98%까지 줄인다 (정적 거버너보다 엄격)
  if (Number.isFinite(o.machCap) && o.machCap > 0) {
    const band = Array.isArray(o.machCapBand) ? o.machCapBand : [0.05, 0.03];
    const lo = o.machCap - band[0], span = Math.max(0.01, band[0] + band[1]);
    if (M > lo) {
      const cx = clamp((M - lo) / span, 0, 1);
      topMachMul *= 1 - 0.98 * cx * cx * (3 - 2 * cx);
    }
  }
  const mig25ThrustLimMul = (o.mig25ThrustLimMul != null ? o.mig25ThrustLimMul : 1.0) * topMachMul;

  const ramDry = isSc
    ? (1 + 0.50 * clamp(M - 0.4, 0, 1.3))
    : (1 + 0.22 * clamp(M - 0.4, 0, 0.50)) * clamp(1 - 3.5 * Math.max(0, M - 0.92), 0.15, 1);
  const dfDry = altFactor * ramDry;
  const dryT = ac.dryN * (0.04 + 0.96 * t) * dfDry * g6ThrustMul * docThrustMul * mig25ThrustLimMul;

  let wetT = dryT;
  if (ab && !ac.noAb) {
    const abFrac = clamp((t - 0.5) / 0.5, 0, 1);
    const ramWet = isSc ? (1 + 0.55 * clamp(M - 0.4, 0, 1.8)) : (1 + 0.45 * clamp(M - 0.4, 0, 1.6));
    const dfWet = altFactor * ramWet;
    const baseDryAt50 = ac.dryN * (0.04 + 0.96 * 0.5) * dfWet;
    const wetMin = Math.max(baseDryAt50 * 1.25, ac.wetN * 0.76 * dfWet * mig25ThrustLimMul);
    const wetMax = ac.wetN * dfWet * mig25ThrustLimMul;
    wetT = (wetMin + (wetMax - wetMin) * abFrac) * g6ThrustMul * docThrustMul;
  }
  return { dryT, wetT, altFactor };
}

function clOf(a, gear, aero, ac, p) {
  const isCarrier = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(ac);
  const spdKt = p && p.vel ? V.len(p.vel) * 1.944 : 0;
  const carrierApproach = !!(isCarrier && (gear || (p && p.flapDeploy > 0.2)) && typeof CARRIER_TRAIT_SPEC !== 'undefined' && spdKt <= (CARRIER_TRAIT_SPEC.approachMaxKt || 220));
  if (p) p.carrierApproachActive = carrierApproach;
  const flapCl0 = (p && p.flapDCl0) || 0;
  const flapClMax = (p && p.flapDClMax) || 0;
  const flapStall = (p && p.flapDStall) || 0;
  const tfrStallBonus = (p && p.tfrOn && !p.onGround && typeof TFR_SPEC !== 'undefined') ? (TFR_SPEC.aoaStallBonusDeg || 5.5) * D2R : 0;
  const wingStallBonus = ((p && p.wingAero && p.wingAero.stallBonusDeg) || 0) * D2R;
  const gen6StallBonus = ((p && p.gen6Trait && p.gen6Trait.mods && p.gen6Trait.mods.stallBonusDeg) || 0) * D2R;
  const carrierStallBonus = carrierApproach ? ((CARRIER_TRAIT_SPEC.approachStallDeg || 4.0) * D2R) : 0;
  const carrierCl0Bonus = carrierApproach ? (CARRIER_TRAIT_SPEC.approachCl0Bonus || 0.16) : 0;
  const effStall = Math.max(8 * D2R, aero.aStall + flapStall + tfrStallBonus + wingStallBonus + gen6StallBonus + carrierStallBonus);
  const effClMax = aero.clMax + flapClMax;
  const cl0 = (gear ? 0.3 : 0) + flapCl0 + carrierCl0Bonus, aa = Math.abs(a);
  // 함재기 저속 안정성: 실속 임계각 초과 시에도 양력 붕괴 기울기를 35% 완화하여 저속 고받음각 양력 유지
  const stallRelief = (isCarrier && typeof LOW_SPEED_STABILITY_SPEC !== 'undefined') ? LOW_SPEED_STABILITY_SPEC.stallDropRelief : 1.0;
  let clVal;
  if (aa <= effStall) clVal = cl0 + aero.clA * a;
  else {
    const dropRate = ((ac && ac.stallDrop) || 1.5) * stallRelief;
    clVal = Math.sign(a) * Math.max(ac && ac.stallDrop ? 0.38 : 0.7, effClMax - dropRate * (aa - effStall)) + cl0 * 0.5;
    // 50° 초과 딥스톨·역기류 구간: 90°와 ±180°에서 양력이 0으로 연속 감쇠해 ±180° 부호 반전 불연속 제거
    if (aa > 50 * D2R) {
      if (aa <= 90 * D2R) {
        const postFade = clamp(Math.cos(a) / Math.cos(50 * D2R), 0, 1);
        clVal *= postFade;
      } else {
        clVal = 0.35 * Math.sin(2 * a);
      }
    }
  }
  // 기체 특성별 고받음각(High-Alpha) 와류 양력 보너스 (순방향 딥스톨 한계 내에서만 적용)
  if (aa > 13 * D2R && aa < 75 * D2R && typeof getEnergyFightSpec === 'function') {
    const ef = getEnergyFightSpec(ac);
    if (ef.highAlphaLiftBonus && ef.highAlphaLiftBonus !== 1.0) {
      const alphaFrac = clamp((aa - 13 * D2R) / (15 * D2R), 0, 1) * clamp((75 * D2R - aa) / (20 * D2R), 0, 1);
      clVal *= 1 + (ef.highAlphaLiftBonus - 1) * alphaFrac;
    }
  }
  if (carrierApproach && typeof CARRIER_TRAIT_SPEC !== 'undefined') {
    clVal *= (CARRIER_TRAIT_SPEC.approachLiftMul || 1.14);
  }
  return clVal;
}

function stepPlayer(W, p, inp, dt) {
  p.t += dt;
  // 멀티플레이 AWACS 지휘관기: 자동 공중선회(STANDOFF/DIVE_IN/CLIMB_OUT) 중에는 전투기 비행물리·조종간 입력을 완전 차단해 안정적인 공중선회만 수행!
  if (W && W.isMultiplayer && (W.mpIsAwacs || p.isAwacsPlayer)) {
    const _myAw = W.mpAwacs && W.mpAwacs[W.mpTeam || 'BLUE'];
    if (!_myAw || _myAw.phase !== 'ORBIT_COMBAT') {
      p.w = [0, 0, 0];
      p.g = 1.0;
      p.aoa = 0;
      p.thr = 0.72;
      p.cobra = false;
      p.aoaLimiterOff = false;
      p.onGround = false;
      p.gear = false;
      return;
    }
  }
  // 전용 육·해군(기갑/함정) 주행·항해 물리 분기 — 고정익/회전익 비행물리와 완전 분리
  if (p.isSurface && typeof stepSurfacePlayer === 'function') {
    stepSurfacePlayer(W, p, inp, dt);
    return;
  }
  // 전용 회전익(헬리콥터) 물리 엔진 완전 분기 — 고정익 양력/실속/VIFF 로직과 분리
  if (p.ac && p.ac.isHeli && typeof stepHelicopterPlayer === 'function') {
    stepHelicopterPlayer(W, p, inp, dt);
    return;
  }
  // 양측 주익 상실: 조종 불능 낙하 (sim/damage.js)
  if (typeof isWinglessFalling === 'function' && isWinglessFalling(p)) {
    stepWinglessFall(W, p, dt);
    return;
  }
  const sys = (typeof initSubsystems === 'function') ? initSubsystems(p) : null;
  if (sys) {
    if (sys.computer.dead) {
      p.fcs = false;
      if (p.tfrOn) {
        p.tfrOn = false;
        call(W, 'TFR OFFLINE — FCS COMPUTER DESTROYED', '#ff4a4a');
        msg(W, '비행제어 컴퓨터(FCS) 완파로 지형추적 레이더(TFR)가 강제 해제되었습니다!', 3.2);
      }
    }
    if (sys.radome.dead && p.tfrOn) {
      p.tfrOn = false;
      call(W, 'TFR OFFLINE — RADOME DESTROYED', '#ff4a4a');
      msg(W, '레이돔 완파로 지형추적 레이더(TFR)가 강제 해제되었습니다!', 3.2);
    }
    // 동체 손상 30% 이상 시 연료 누설 (Fuel Leak: 초당 3~18 lb 누설)
    if (!p.onGround && sys.fuselage.sev > 0 && p.fuel > 0) {
      p.fuel = Math.max(0, p.fuel - (3.0 + 15.0 * sys.fuselage.sev) * dt);
    }
    // 콕핏(파일럿 부상) 및 컴퓨터 손상 시 조종간 입력 지연·미세 떨림 반영
    if (!p.onGround && (sys.cockpit.sev > 0 || sys.computer.sev > 0)) {
      const jit = sys.computer.sev * 0.14 + sys.cockpit.sev * 0.08;
      const atten = 1 - sys.cockpit.sev * 0.22;
      inp = Object.assign({}, inp, {
        pitch: clamp(inp.pitch * atten + Math.sin(p.t * 17.3) * jit, -1, 1),
        roll:  clamp(inp.roll  * atten + Math.cos(p.t * 13.7) * jit, -1, 1),
        yaw:   clamp(inp.yaw   * atten + Math.sin(p.t * 11.1) * jit * 0.6, -1, 1),
      });
    }
  }
  if (p.isAc130 && typeof stepAc130WeaponsAndAutoDefense === 'function') {
    inp = stepAc130WeaponsAndAutoDefense(W, p, inp, dt);
  }
  if (p.ac && p.ac.hasRearTurret && !p.turret && typeof initRearTurret === 'function') initRearTurret(p);
  if (p.turret && p.turret.mode === 'MANUAL' && !p.onGround) {
    const curPitch = Math.asin(clamp(p.f[1], -1, 1));
    const curBank = Math.asin(clamp(p.r[1], -1, 1));
    const aglNow = p.pos[1] - terrainH(p.pos[0], p.pos[2]);
    const targetPitch = aglNow < 350 ? 6 * D2R : clamp(-p.vel[1] * 0.0025, -2 * D2R, 3 * D2R);
    inp = Object.assign({}, inp, {
      pitch: clamp((targetPitch - curPitch) * 3.2, -0.65, 0.65),
      roll: clamp(curBank * 2.8, -0.75, 0.75),
      yaw: 0,
      gun: false,
    });
  }
  if (p.asrocCd > 0) p.asrocCd = Math.max(0, p.asrocCd - dt);
  if (p.hasAdmm && W.msgs && W.msgs.length) {
    for (let i = W.msgs.length - 1; i >= 0; i--) {
      if (String(W.msgs[i].text).includes('6번 무장')) { W.msgs.splice(i, 1); p.wsel = 6; }
    }
  }
  if (p.hasUav45 && W.msgs && W.msgs.length) {
    for (let i = W.msgs.length - 1; i >= 0; i--) {
      if (String(W.msgs[i].text).includes('7번 무장')) { W.msgs.splice(i, 1); p.wsel = 7; }
    }
  }
  if (p.jamT > 0) p.jamT = Math.max(0, p.jamT - dt);   // EA-18G 재밍 포드 지속시간 감소
  if (p.iepwsT > 0) p.iepwsT = Math.max(0, p.iepwsT - dt); // ADFX-02 IEPWS 지속시간 감소
  const hasRevCap = !!(p.ac.hasThrustReverser || p.ac.key === 'f15smtd' || (p.ac.key && p.ac.key.startsWith('tornado')));
  if (inp.thr != null) p.thr = clamp(inp.thr, hasRevCap ? -0.20 : 0, 1);
  p.brake = !!inp.brake;
  if (p.ac.swing) { // 가변익 액추에이터: AUTO면 현재 마하수로 목표를 매 프레임 갱신, 아니면 수동 프리셋 그대로. swing.rate(°/s)로 서서히 수렴.
    const sw = normalizeSwing(p.ac);
    if (!Number.isFinite(p.sweep)) p.sweep = sw.min;
    if (p.sweepAutoMode) p.sweepTarget = swingAutoTarget(p.ac, V.len(p.vel) / soundSpd(p.pos[1]));
    if (!Number.isFinite(p.sweepTarget)) p.sweepTarget = sw.min;
    const maxStep = sw.rate * dt;
    p.sweep += clamp(p.sweepTarget - p.sweep, -maxStep, maxStep);
  }
  if (p.ac.morph) { // 가변 전진익 액추에이터: 순수 자동. 현재 마하·받음각으로 목표 전개율을 구해 morph.rate(/s)로 수렴
    const ms = getMorphSpec(p.ac);
    if (ms) {
      if (!Number.isFinite(p.morph)) p.morph = 1;
      p.morphTarget = morphAutoTarget(p.ac, V.len(p.vel) / soundSpd(p.pos[1]), (p.aoa || 0) * R2D);
      const mStep = ms.rate * dt;
      p.morph = clamp(p.morph + clamp(p.morphTarget - p.morph, -mStep, mStep), 0, 1);
    }
  }
  if (p.ac.wingtipFold) { // 가동 날개 끝 액추에이터: 순수 자동. 현재 마하의 목표 접힘각으로 wingtipFold.rate(°/s)만큼 수렴 (저장 없이 매 프레임 마하에서 유도)
    const tfs = typeof getWingtipFoldSpec === 'function' ? getWingtipFoldSpec(p.ac) : null;
    if (tfs) {
      const tfTgt = wingtipFoldTargetDeg(p.ac, V.len(p.vel) / soundSpd(p.pos[1]));
      if (!Number.isFinite(p.tipFold)) p.tipFold = tfTgt;
      const tfStep = tfs.rate * dt;
      p.tipFold = clamp(p.tipFold + clamp(tfTgt - p.tipFold, -tfStep, tfStep), 0, tfs.maxDeg);
    }
  }
  if (p.ac.hasViff) { // STOVL / VIFF 회전 노즐 액추에이터: 목표 각도로 초당 viffRate°씩 실제 회전 (F-35B 205kt 초과 보호 자동복귀 포함)
    if (p.viffLockoutT > 0) p.viffLockoutT = Math.max(0, p.viffLockoutT - dt);
    const curSpdKtViff = V.len(p.vel) * 1.94384;
    const autoRetractKt = (typeof p.ac.viffAutoRetractKt === 'number')
      ? p.ac.viffAutoRetractKt
      : ((typeof p.ac.viffMaxKt === 'number') ? p.ac.viffMaxKt + 5 : null);
    if (autoRetractKt != null && !p.onGround && (p.viffTarget || 0) > 0 && curSpdKtViff > autoRetractKt) {
      p.viffIdx = 0;
      p.viffTarget = 0;
      p.viffLockoutT = 2.6;
      if (typeof beep === 'function') beep(300, 0.14, 0.05);
      call(W, `STOVL AUTO-RETRACT — ${Math.round(curSpdKtViff)}KT > ${autoRetractKt}KT`, '#ff9a3c');
      msg(W, `F-35B 리프트 팬 고속 보호 인터록(${Math.round(curSpdKtViff)}kt > ${autoRetractKt}kt) — 노즐 0° 순항 모드 자동 복귀`, 3.2);
    }
    const vRate = (p.ac.viffRate || 40) * dt;
    const targetAng = p.viffTarget || 0;
    const curAng = p.viffAngle || 0;
    p.viffAngle = curAng + clamp(targetAng - curAng, -vRate, vRate);
  } else {
    p.viffAngle = 0;
  }
  { // 에어브레이크: 지상=휠브레이크, 공중=B 유지 시 기체별 고유 전개(sbIn)·수납(sbOut) 속도로 작동
    const want = p.brake && !p.onGround;
    const tbSpec = (typeof getThrottleAirbrakeSpec === 'function') ? getThrottleAirbrakeSpec(p.ac) : { sbIn: 1.0, sbOut: 2.0 };
    p.sb = clamp((p.sb || 0) + (want ? tbSpec.sbIn : -tbSpec.sbOut) * dt, 0, 1);
    if (p.ac.hasAoaLimiter) {
      if (p.onGround && p.aoaLimActive) {
        p.aoaLimActive = false;
        if (p.aoaLimUsedT > 0.05) p.aoaLimCd = p.aoaLimUsedT * (typeof AOA_LIMITER_SPEC !== 'undefined' ? AOA_LIMITER_SPEC.cdMultiplier : 20);
        p.aoaLimUsedT = 0;
      }
      if (p.aoaLimActive) {
        p.aoaLimUsedT = (p.aoaLimUsedT || 0) + dt;
      } else if (p.aoaLimCd > 0) {
        p.aoaLimCd = Math.max(0, p.aoaLimCd - dt);
      }
    }
    // tvcAlwaysOn(XFA-33 계열): X키가 VTOL 노즐 전환에 쓰이므로 요 방향 TVC는 공중에서 항상 작동
    // 요 전용 TVC(tvc.g·gNeg가 0, 예: XFA-33 2D 측방 편향): 피치 쪽 TVC 효과(+2G·실속 무시·속도벡터 정렬·조종 효율 하한)는 모두 꺼지고 요 편향만 남는다
    const aoaLimOnNow = !!(p.ac.hasAoaLimiter && p.aoaLimActive && !p.onGround);
    p.tvcYawOnly = !!(p.ac.tvc && !((p.ac.tvc.g || 0) > 0) && !((p.ac.tvc.gNeg || 0) > 0));
    p.tvcOn = !!((p.ac.tvc && (p.tvcToggle || p.ac.tvcAlwaysOn)) || aoaLimOnNow);   // 지상에서는 노즐 모멘트만 쓴다 (법선력 tvcA는 공중 전용)
    // 지상에서 떠서 기어를 올리기 전까지(이륙 형상)는 TVC의 공중 추가 G · 실속 무시를 끈다. 저속 이륙 직후 7G 이상이 걸려 뒤집히는 것을 막는다
    p.tvcTakeoff = p.onGround ? true : !!(p.tvcTakeoff && p.gear);
    p.tvcPitchOn = !!(p.tvcOn && (!p.tvcYawOnly || aoaLimOnNow) && (p.onGround || !p.tvcTakeoff || aoaLimOnNow));
    // 실시간 3D 가동 파츠(랜딩기어·TVC 노즐/화염·역추력 베인) 유압 액추에이터 보간 상태 갱신
    const gearGoal = (p.gear || p.onGround) ? 1 : 0;
    if (p.onGround) p.visGear = 1;
    else p.visGear = clamp((p.visGear != null ? p.visGear : gearGoal) + clamp(gearGoal - (p.visGear != null ? p.visGear : gearGoal), -0.58 * dt, 0.58 * dt), 0, 1);
    const hasRev = !!(p.ac.hasThrustReverser || p.ac.key === 'f15smtd' || (p.ac.key && p.ac.key.startsWith('tornado')));
    const revGoal = (hasRev && (p.thr < -0.01 || (p.brake && (p.onGround || (p.sb || 0) > 0.35)))) ? 1 : 0;
    p.visReverser = clamp((p.visReverser || 0) + clamp(revGoal - (p.visReverser || 0), -2.4 * dt, 2.4 * dt), 0, 1);
    const tvcSlew = 1 - Math.exp(-11 * dt);
    if (p.ac.tvc || p.ac.hasAoaLimiter) {
      const fullAuth = p.tvcOn ? 1.0 : (!p.onGround ? 0.38 : 0.15);
      const canYaw = !!((p.ac.tvc && (p.ac.tvc.gYaw || 0) > 0) || p.aoaLimActive);
      const tgtP = (p.tvcYawOnly && !p.aoaLimActive) ? 0 : clamp(inp.pitch || 0, -1, 1) * fullAuth;
      const tgtY = canYaw ? clamp(inp.yaw || 0, -1, 1) * fullAuth : 0;
      const tgtR = clamp(inp.roll || 0, -1, 1) * fullAuth * 0.85;
      p.visTvcPitch = (p.visTvcPitch || 0) + (tgtP - (p.visTvcPitch || 0)) * tvcSlew;
      p.visTvcYaw = (p.visTvcYaw || 0) + (tgtY - (p.visTvcYaw || 0)) * tvcSlew;
      p.visTvcRoll = (p.visTvcRoll || 0) + (tgtR - (p.visTvcRoll || 0)) * tvcSlew;
    } else {
      p.visTvcPitch = 0; p.visTvcYaw = 0; p.visTvcRoll = 0;
    }
  }
  const m = massKg(p), spd = Math.max(V.len(p.vel), 0.01), alt = p.pos[1], rho = dens(alt), q = 0.5 * rho * spd * spd;
  const vl = V.dot(p.vel, p.f), vu = V.dot(p.vel, p.u), vr = V.dot(p.vel, p.r);
  let aoa = 0, beta = 0;
  if (spd > 8 && !p.onGround) {
    const aoaBlend = clamp((spd - 8) / 10, 0, 1); // 극저속(< 18m/s, ~35kt) 정점 실속·호버링 구간 AoA 노이즈 감쇠
    aoa = Math.atan2(-vu, vl) * aoaBlend;
    beta = Math.asin(clamp(vr / spd, -1, 1)) * aoaBlend; // 역기류(vl < 0)에서도 ±90° 유계 유지
  } else if (spd > 8) aoa = Math.asin(clamp(p.f[1], -1, 1));
  p.aoa = aoa;
  stepFlaps(W, p, dt);
  if (p.hasTfr && p.tfrOn && !p.onGround && typeof stepTfrAutopilot === 'function') {
    inp = stepTfrAutopilot(W, p, inp, dt);
  } else if (p.tfrOn && p.onGround) {
    if (typeof updateTfrRibbon === 'function') updateTfrRibbon(W, p);
  }
  const ac = p.ac, sw = swingAero(p);
  const efSpec = typeof getEnergyFightSpec === 'function' ? getEnergyFightSpec(ac) : { turnDragMul: 1, diveAccMul: 1, zoomClimbGravityMul: 1, highAltRetention: 0.15, highAltCap: 1.12 };
  const isAtk = typeof isAttackAc === 'function' && isAttackAc(ac);
  const agl = Math.max(0, alt - terrainH(p.pos[0], p.pos[2]));

  // 공격기(A-10C, Su-24M, Su-34) 초저공 지면효과 (Ground Effect: 날개폭 이하 고도에서 유도항력 최대 38% 감소 및 양력 14% 증가)
  let atkGroundEffect = 0;
  if (isAtk && !p.onGround) {
    const geMaxH = (typeof ATTACK_ARMOR_SPEC !== 'undefined' && ATTACK_ARMOR_SPEC.groundEffectMaxAlt) || 85;
    if (agl < geMaxH) {
      const gFrac = clamp(1 - agl / geMaxH, 0, 1);
      atkGroundEffect = gFrac * gFrac * (3 - 2 * gFrac);
    }
  }
  p.inGroundEffect = atkGroundEffect > 0.05;

  // 제한적 고고도 선회력 유지 (4,000m 이상에서 대기밀도 저하로 인한 양력 손실의 일부만 제한적으로 보전, highAltCap 상한 적용)
  let highAltLiftMul = 1.0;
  if (alt > 4000 && !p.onGround) {
    const altLoss = Math.max(0, 1 - rho / dens(4000));
    const highAltFade = clamp(1 - Math.max(0, alt - 12000) / 5500, 0.25, 1);
    highAltLiftMul = Math.min(efSpec.highAltCap || 1.15, 1 + altLoss * (efSpec.highAltRetention || 0.15) * highAltFade);
  }

  const M = spd / soundSpd(alt);
  // 익형(Wing Planform) 공력 + 6세대 기체별 고유 특성 실시간 평가
  const wingAero = (typeof evalWingPlanformAero === 'function')
    ? evalWingPlanformAero(ac.key, M, aoa * R2D, p.sweep, ac, p.morph, p.tipFold)
    : { liftMul: 1, stallBonusDeg: 0, inducedDragMul: 1, waveDragMul: 1, extraCd: 0, pitchMul: 1, rollMul: 1, flutter: 0 };
  p.wingAero = wingAero;
  let g6TgtDistM = 999999;
  if (typeof GEN6_TRAIT_SPEC !== 'undefined' && GEN6_TRAIT_SPEC[ac.key]) {
    const rTgtId = p.radar && (p.radar.tgt != null ? p.radar.tgt : (p.radar.sttSet && p.radar.sttSet[0]));
    const rTr = (rTgtId != null && p.radar && p.radar.tracks) ? p.radar.tracks[rTgtId] : null;
    if (rTr && rTr.e && rTr.e.alive && rTr.e.pos) {
      g6TgtDistM = V.dist(p.pos, rTr.e.pos);
    } else if (W) {
      for (const e of [...(W.escorts || []), ...(W.bombers || [])]) {
        if (!e || !e.alive || !e.pos) continue;
        const dE = V.dist(p.pos, e.pos);
        if (dE < g6TgtDistM) g6TgtDistM = dE;
      }
    }
    p._gen6TgtDistM = g6TgtDistM;
  }
  const g6MslThreat = !!(W && Array.isArray(W.missiles) && W.missiles.some((m) => m && m.alive && !m.hpmAttached && !m.fromPlayer && m.tgt === p && m.pos && V.dist(p.pos, m.pos) < 18000));
  const gen6Trait = (typeof evalGen6Trait === 'function')
    ? evalGen6Trait(ac.key, {
        override: p.gen6Override || 'AUTO',
        mach: M,
        altM: alt,
        aoaDeg: aoa * R2D,
        ab: !!(!ac.noAb && p.abToggle && p.thr >= 0.5 - 1e-6 && p.fuel > 0),
        thr: p.thr,
        tgtDistM: g6TgtDistM,
        gear: !!p.gear,
        flapDeploy: p.flapDeploy || 0,
        mslThreat: g6MslThreat,
      })
    : null;
  p.gen6Trait = gen6Trait;
  const g6m = (gen6Trait && gen6Trait.mods) || null;
  p.wingFlutter = p.onGround ? 0 : Math.max(0, (wingAero.flutter || 0) * (1 - (g6m ? (g6m.flutterRelief || 0) : 0)));

  const geLiftMul = 1 + atkGroundEffect * ((typeof ATTACK_ARMOR_SPEC !== 'undefined' && ATTACK_ARMOR_SPEC.groundEffectLiftBoost) || 0.14);
  const cl = clOf(aoa, p.gear, sw, ac, p) * geLiftMul * (wingAero.liftMul || 1.0);
  const L = q * ac.S * cl * highAltLiftMul, Fs = -q * ac.S * 1.0 * beta;
  const ag = storesAgility(p);                                  // 무장 장착 둔화 및 기생항력 (투하/발사하면 실시간 회복)
  const stDrag = ag.stDrag || 0;                                // 외부 장착물 항력 (HARD/ACE에서는 외부 미사일 항력도 포함)
  // 미션4 협곡 저고도 항력 완화
  let groundMul = 1;
  if (W.mission === 6 && p.pos[2] >= MISSION4.entryDist - 200) {
    const b = clamp(1 - (alt - MISSION4.floorH) / MISSION4.limitAGL, 0, 1), s = b * b * (3 - 2 * b);
    groundMul = 1 - MISSION4.canyonDragCut * s;
  }
  const geInducedDragMul = 1 - atkGroundEffect * ((typeof ATTACK_ARMOR_SPEC !== 'undefined' && ATTACK_ARMOR_SPEC.groundEffectDragCut) || 0.38);
  const spdAg = (typeof calcSpeedAgility === 'function') ? calcSpeedAgility(ac, spd * 1.944) : { turnMul: 1, rollMul: 1, dragMul: 1, closeness: 0, optKt: 420 };
  p.spdAgility = spdAg;
  const aoaDegAbs = Math.abs(aoa) * R2D;
  const highAoaFrac = clamp((aoaDegAbs - 12) / 16, 0, 1);
  const aoaBleedMul = 1 + highAoaFrac * highAoaFrac * 0.34 * ((typeof getHighAoaBleedMul === 'function' ? getHighAoaBleedMul(ac) : 1.0) - 0.55);
  const inducedCd = ac.k * cl * cl * (efSpec.turnDragMul || 1.0) * geInducedDragMul * (spdAg.dragMul || 1.0) * aoaBleedMul * (wingAero.inducedDragMul || 1.0) * (g6m ? (g6m.inducedCdMul || 1.0) : 1.0);
  const isSc = !!(ac.supercruise && (!p.st || !p.st.bomb) && stDrag < 0.006); // 외부 고항력 무장 장착이 없는 슈퍼크루즈
  const isInternalClean = !!(STORES.internalAc && STORES.internalAc.includes(ac.key) && stDrag < 0.006); // 내부 무장창 스텔스기는 외부 파일런 조파항력 감소
  const wcd = waveCD(M, isSc, ac) * (isInternalClean && !isSc ? 0.62 : 1.0) * (wingAero.waveDragMul || 1.0) * (g6m ? (g6m.waveCdMul || 1.0) : 1.0);
  const baseStallDrag = (Math.abs(aoa) > (sw.aStall + (p.flapDStall || 0)) && ac.stallDrop) ? 0.085 : 0;
  const deepAoaFrac = clamp((Math.abs(aoa) - 45 * D2R) / (45 * D2R), 0, 1);
  const sinAoa = Math.sin(aoa);
  const revFlowFrac = (!p.onGround && vl < 0) ? clamp(-vl / Math.max(spd, 15), 0, 1) : 0;
  const stallDrag = baseStallDrag + 0.52 * sinAoa * sinAoa * deepAoaFrac + 0.45 * revFlowFrac;
  const wingExtraCd = (wingAero.extraCd || 0) * (1 - (g6m ? (g6m.flutterRelief || 0) * 0.65 : 0));
  const cd = (sw.cd0 + inducedCd) * groundMul + (p.flapDCd || 0) + stDrag + stallDrag + (p.gear ? 0.035 : 0) + wcd + wingExtraCd + 0.30 * (p.sb || 0);
  // 엔진 생존/가용 효율을 먼저 산출해 TVC·VIFF·추력·연소·열원이 모두 동일한 엔진 상태를 참조하도록 일원화
  let singleEng = typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, p);
  if (!p.engFuelCut) p.engFuelCut = { L: false, R: false };
  if (!p.engExtinguished) p.engExtinguished = { L: false, R: false };
  if (!p.engExploded) p.engExploded = { L: false, R: false };
  if (!p.engFireSec) p.engFireSec = { L: 0, R: 0 };
  if (!p.engThermalDmg) p.engThermalDmg = { L: null, R: null };
  if (!p.engSpoolT) p.engSpoolT = { L: 0, R: 0 };
  const engSlots = (typeof getEngineSlotKeys === 'function') ? getEngineSlotKeys(p) : (singleEng ? ['L'] : ['L', 'R']);
  for (const sk of engSlots) {
    if (p.engSpoolT[sk] > 0) p.engSpoolT[sk] = Math.max(0, p.engSpoolT[sk] - dt);
  }
  // HPM 마이크로파탄 피격(원격 HPM 복제 미사일의 부착): 부착이 끝나 hpmFlameoutT가 소진되면 끊었던 엔진에 연료를 다시 공급하고 스풀업(engSpoolT)으로 복귀
  if (p.hpmFlameoutT > 0) {
    p.hpmFlameoutT = Math.max(0, p.hpmFlameoutT - dt);
    if (p.hpmFlameoutT <= 0 && typeof endHpmFlameoutPlayer === 'function') endHpmFlameoutPlayer(p);
  }
  // ADF-11F Raven 비행 중 RAW-F 치명 손상(콕핏 광학 코어 중파·주익 절단·양발 엔진 불능·FCS 완파) 감지 시 즉시 독립 단발 코어로 자동 분리
  if (p.alive && !p.onGround && ac.key === 'adf11f' && !p.ravenCoreDetached) {
    const rawEngInopL = !!(p.engExtinguished.L || p.engExploded.L || (sys && sys.engL.dead));
    const rawEngInopR = !!(p.engExtinguished.R || p.engExploded.R || (sys && sys.engR.dead));
    let detachReason = null;
    if (sys && sys.cockpit && (sys.cockpit.ratio >= 0.60 || sys.cockpit.dead)) detachReason = 'Z.O.E. 광학 코어 모듈 중파';
    else if (sys && (sys.wingL.dead || sys.wingR.dead)) detachReason = sys.wingL.dead ? '좌측 주익 절단' : '우측 주익 절단';
    else if (sys && sys.computer.dead) detachReason = 'RAW-F FCS 컴퓨터 완파';
    else if (rawEngInopL && rawEngInopR) detachReason = 'RAW-F 양발 엔진 동작 불능';
    if (detachReason && checkRavenCatastrophicDetach(W, p, detachReason)) {
      singleEng = typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, p);
    }
  }
  const spoolDur = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.extinguisherSpoolRestartSec) || 3.5;
  const engEffList = [];
  const engCutList = [];
  const engThFuelList = [];
  for (const sk of engSlots) {
    const pk = (typeof engSlotToPartKey === 'function') ? engSlotToPartKey(sk) : (sk === 'L' ? 'engL' : 'engR');
    const pt = sys && (sys[pk] || (sk === 'L' ? sys.engL : sys.engR));
    const cutS = !!(p.engFuelCut[sk] || p.engExtinguished[sk] || p.engExploded[sk]);
    const tdS = p.engThermalDmg[sk] || null;
    const spoolMulS = p.engSpoolT[sk] > 0 ? clamp(1 - p.engSpoolT[sk] / spoolDur, 0.12, 1) : 1;
    const thThrustS = tdS ? tdS.thrustMul : 1;
    const effS = cutS ? 0 : ((pt ? (pt.dead ? 0 : (1 - 0.42 * pt.sev)) : 1) * spoolMulS * thThrustS);
    engEffList.push(effS);
    engCutList.push(cutS);
    engThFuelList.push(tdS ? tdS.fuelMul : 1);
  }
  const effL = engSlots.length >= 3
    ? (engEffList.slice(0, Math.floor(engSlots.length / 2)).reduce((a, b) => a + b, 0) / Math.max(1, Math.floor(engSlots.length / 2)))
    : (engEffList[0] != null ? engEffList[0] : 1);
  const effR = singleEng
    ? effL
    : (engSlots.length >= 3
      ? (engEffList.slice(Math.floor(engSlots.length / 2)).reduce((a, b) => a + b, 0) / Math.max(1, engSlots.length - Math.floor(engSlots.length / 2)))
      : (engEffList[1] != null ? engEffList[1] : effL));
  const cutL = engSlots.length >= 3
    ? engCutList.slice(0, Math.floor(engSlots.length / 2)).every(Boolean)
    : !!engCutList[0];
  const cutR = singleEng
    ? cutL
    : (engSlots.length >= 3
      ? engCutList.slice(Math.floor(engSlots.length / 2)).every(Boolean)
      : !!engCutList[1]);
  // 좌·우 열손상 (3발 이상기는 그쪽 번호 엔진 전체: 진동·흑연은 가장 심한 것, 연비는 평균)
  const sideN = engSlots.length >= 3 ? Math.floor(engSlots.length / 2) : 1;
  const worstTd = (keys) => keys.map((k) => p.engThermalDmg[k]).filter(Boolean).sort((a, b) => b.vibAmp - a.vibAmp)[0] || null;
  const avgMul = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 1);
  const tdL = worstTd(engSlots.slice(0, sideN));
  const tdR = singleEng ? tdL : worstTd(engSlots.slice(sideN));
  const thFuelL = avgMul(engThFuelList.slice(0, sideN));
  const thFuelR = singleEng ? thFuelL : avgMul(engThFuelList.slice(sideN));
  const engMul = engEffList.reduce((a, b) => a + b, 0) / Math.max(1, engEffList.length);
  const tvcPowerMul = p.fuel > 0 ? clamp(engMul, 0, 1) : 0;

  // 추력편향(TVC, X 토글): 공기력만으로는 못 내는 낮은 속도에서도 스틱 입력에 비례해 최대 ac.tvc.g(7G, fcsG 이하)의 법선 가속을 노즐 힘으로 보충한다
  // 단, 실제 엔진 추력(연료 잔존 및 엔진 생존 비율 tvcPowerMul)이 없으면 노즐 추력편향 양력도 발생하지 않는다!
  let tvcA = 0, tvcY = 0;
  const aoaLimOn = !!(ac.hasAoaLimiter && p.aoaLimActive && !p.onGround);
  if (aoaLimOn && tvcPowerMul > 0.01) {
    const limSpec = typeof AOA_LIMITER_SPEC !== 'undefined' ? AOA_LIMITER_SPEC : { maxG: 20, drag: 0.055 };
    const gp = limSpec.maxG * G0 * tvcPowerMul, gn = (limSpec.maxG * 0.55) * G0 * tvcPowerMul, stk = clamp(inp.pitch, -1, 1), aero = L / m;
    tvcA = stk > 0 ? Math.max(0, stk * gp - Math.max(aero, 0)) : stk < 0 ? Math.min(0, stk * gn - Math.min(aero, 0)) : 0;
    tvcY = clamp(inp.yaw, -1, 1) * 5.0 * G0 * tvcPowerMul;
  } else if (p.tvcOn && !p.onGround && ac.tvc && tvcPowerMul > 0.01) {
    // TVC 추력편향: 저속(공력 < ac.tvc.g)에서는 최소 ac.tvc.g(예: 7.5G)까지 보충,
    // 고속(공력 >= ac.tvc.g)에서는 현재 공력 선회 G에 +2.0G를 추가로 가산!
    const baseTvcG = Math.min(ac.tvc.g, ac.fcsG) * tvcPowerMul;
    const baseNegG = Math.min(ac.tvc.gNeg, ac.fcsG) * tvcPowerMul;
    const tvcBonusG = 2.0 * tvcPowerMul;
    const stk = p.tvcPitchOn ? clamp(inp.pitch, -1, 1) : 0;   // 요 전용 TVC: 피치 법선력 없음
    const aeroG = (L / m) / G0;
    if (stk > 0) {
      const targetG = (aeroG >= baseTvcG)
        ? (aeroG + stk * tvcBonusG)
        : Math.max(aeroG + stk * tvcBonusG * clamp(aeroG / Math.max(1, baseTvcG), 0, 1), stk * baseTvcG);
      tvcA = Math.max(0, (targetG - Math.max(aeroG, 0)) * G0);
    } else if (stk < 0) {
      const targetNegG = (aeroG <= -baseNegG)
        ? (aeroG + stk * (tvcBonusG * 0.5))
        : Math.min(aeroG, stk * baseNegG);
      tvcA = Math.min(0, (targetNegG - Math.min(aeroG, 0)) * G0);
    }
    tvcY = clamp(inp.yaw, -1, 1) * ac.tvc.gYaw * G0 * tvcPowerMul;
  }
  const tvcDragCoeff = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.drag) || 0.055) : (ac.tvc ? ac.tvc.drag : 0);
  const tvcDrag = (Math.abs(tvcA) + Math.abs(tvcY)) * m * tvcDragCoeff;
  const envPhysDrag = getEnvCombatModifiers(W, p);
  // 저고도 동압(qMax) 구조·흡입구 한계 항력 벽: 저고도 과속(M1.9+) 억제, 고고도(10~12km) 최고속은 유지
  const qWallCd = qWallCdAt(ac, q);
  const D = q * ac.S * (cd + qWallCd) * (envPhysDrag.dragMul || 1.0) + tvcDrag;

  // 추력/연료 (좌·우 엔진 독립 애프터버너 점화: 쌍발기에서 한쪽 엔진만 60%+ 손상돼도 정상 쪽 엔진은 AB 가동 가능!)
  const t = p.thr;
  if (!hasAfterburnerAc(ac)) p.abToggle = false;
  if (t < 0.5 - 1e-6 && p.abToggle) {
    p.abToggle = false;
    msg(W, 'AFTERBURNER OFF (스로틀 50% 미만 자동 해제)', 1.5);
  }
  const abBlockRatio = (typeof SUBSYS_SPEC !== 'undefined' && SUBSYS_SPEC.abBlockRatio != null) ? SUBSYS_SPEC.abBlockRatio : 0.60;
  const canAbList = engSlots.map((sk, idx) => {
    const pk = (typeof engSlotToPartKey === 'function') ? engSlotToPartKey(sk) : (sk === 'L' ? 'engL' : 'engR');
    const pt = sys && (sys[pk] || (sk === 'L' ? sys.engL : sys.engR));
    const tdS = p.engThermalDmg[sk] || null;
    return !ac.noAb && !engCutList[idx] && !(p.engSpoolT[sk] > 0.2) && !(tdS && tdS.abLocked) && (!pt || (!pt.dead && pt.ratio < abBlockRatio));
  });
  const canAbL = engSlots.length >= 3
    ? canAbList.slice(0, Math.floor(engSlots.length / 2)).some(Boolean)
    : !!canAbList[0];
  const canAbR = singleEng
    ? canAbL
    : (engSlots.length >= 3
      ? canAbList.slice(Math.floor(engSlots.length / 2)).some(Boolean)
      : !!canAbList[1]);
  const engAbBlocked = !canAbList.some(Boolean);
  if (engAbBlocked && p.abToggle) {
    p.abToggle = false;
    msg(W, singleEng
      ? 'AFTERBURNER FAIL (단발 엔진 60%+ 손상 또는 정지로 애프터버너 점화 불가)'
      : 'AFTERBURNER FAIL (전 엔진 60%+ 손상 또는 정지로 애프터버너 점화 불가)', 2.0);
  }
  const wantAb = !!(!ac.noAb && !engAbBlocked && p.abToggle && t >= 0.5 - 1e-6 && p.fuel > 0);
  p.abEngs = canAbList.map((ok) => !!(wantAb && ok));
  p.abL = !!(wantAb && canAbL);
  p.abR = !!(wantAb && canAbR);
  p.ab = !!(wantAb && canAbList.some(Boolean));

  // IR 열원(heat): 실제 가동 중인 엔진 생존 효율 및 좌·우 독립 AB 상태 반영 (전 엔진 정지 또는 연료 고갈 시 냉각 바닥값 0.22)
  if (p.fuel <= 0 || engMul <= 0.001) {
    p.heat = 0.22;
  } else if (singleEng) {
    p.heat = p.abL ? (2.2 * clamp(0.65 + 0.35 * effL, 0.5, 1)) : ((0.75 + 0.45 * t) * clamp(0.45 + 0.55 * effL, 0.25, 1));
  } else {
    const heatL = effL <= 0.001 ? 0.11 : (p.abL ? (1.1 * clamp(0.65 + 0.35 * effL, 0.5, 1)) : ((0.375 + 0.225 * t) * clamp(0.45 + 0.55 * effL, 0.25, 1)));
    const heatR = effR <= 0.001 ? 0.11 : (p.abR ? (1.1 * clamp(0.65 + 0.35 * effR, 0.5, 1)) : ((0.375 + 0.225 * t) * clamp(0.45 + 0.55 * effR, 0.25, 1)));
    p.heat = heatL + heatR;
  }
  if (g6m && g6m.heatMul && g6m.heatMul !== 1.0 && p.fuel > 0 && engMul > 0.001) {
    p.heat = Math.max(0.22, p.heat * g6m.heatMul);
  }

  // SR-71A Blackbird 고증: 저속(M < 1.6)에서는 티타늄 열팽창 간극으로 JP-7 연료 지속 누출, M 1.8+에서는 열팽창 밀봉으로 누출 중단
  if (ac && ac.sr71ThermalSeal && p.alive) {
    if (M >= 1.80) {
      p.sr71Sealed = true;
    } else if (M < 1.60) {
      p.sr71Sealed = false;
      p.fuel = Math.max(0, p.fuel - 3.8 * dt);
    }
  }
  // MiG-25RB Foxbat 고증: 기본 마하 3.0 리미터 자동 추력 제한 / Shift+0 리미트 해제 시 마하 3.22 돌파 가능(단 M>3.0 초과 시 엔진 열손상 + 틱당 화재 확률)
  let mig25ThrustLimMul = 1.0;
  if (ac && ac.mig25MachLimit && p.alive) {
    const mLim = ac.mig25MachLimit;
    if (!p.mig25LimiterOff) {
      if (M > mLim - 0.04) {
        mig25ThrustLimMul = clamp(1 - (M - (mLim - 0.04)) / 0.06, 0.06, 1.0);
      }
    } else if (M > mLim) {
      const mMax = ac.mig25MaxMach || 3.22;
      if (M > mMax - 0.03) mig25ThrustLimMul = clamp(1 - (M - (mMax - 0.03)) / 0.05, 0.08, 1.0);
      p._mig25OverT = (p._mig25OverT || 0) + dt;
      if (p._mig25OverT >= 0.5) {
        p._mig25OverT = 0;
        if (typeof addSubsysDmg === 'function') {
          addSubsysDmg(W, p, 'engL', 2.8);
          addSubsysDmg(W, p, 'engR', 2.8);
        }
        if (typeof igniteAircraftPart === 'function' && rnd() < 0.16) {
          igniteAircraftPart(W, p, rnd() < 0.5 ? 'engL' : 'engR', null, true);
        }
      }
    }
  }

  let T = 0, burn = 0, tL = 0, tR = 0;
  const altExp = 0.7 * (1 - clamp((g6m && g6m.altDecayRelief) || 0, 0, 0.65));
  const altFactor = Math.pow(rho / 1.225, altExp);
  const g6SupBlend = clamp((M - 0.90) / 0.55, 0, 1);
  const g6ThrustMul = g6m ? ((g6m.thrustMul || 1.0) * (1 + ((g6m.supThrustMul || 1.0) - 1) * g6SupBlend)) : 1.0;
  const g6BurnMul = g6m ? (g6m.burnMul || 1.0) : 1.0;
  const docPhys = (typeof getNationDoctrine === 'function' && ac) ? getNationDoctrine(ac.key) : null;
  const docThrustMul = (docPhys && docPhys.accelMul) ? docPhys.accelMul : 1.0;
  const docFuelMul = (docPhys && docPhys.fuelBurnMul) ? docPhys.fuelBurnMul : 1.0;
  const envPhys = getEnvCombatModifiers(W, p);
  const envFuelMul = envPhys.fuelMul;
  if (p.fuel > 0 && engMul > 0.001) {
    // Dry/Wet 기준 추력(순수 thrustAt 공유) 및 연료 소모율 각각 계산 후 좌·우 엔진별 독립 합산
    const tPair = thrustAt(ac, t, p.ab, alt, M, {
      rho,
      altDecayRelief: (g6m && g6m.altDecayRelief) || 0,
      isSc,
      g6ThrustMul,
      docThrustMul,
      mig25ThrustLimMul,
      machCap: (p.cloaked && p.ac.opticalCamo && typeof OPTICAL_CAMO_SPEC !== 'undefined') ? OPTICAL_CAMO_SPEC.machCap : null,
      machCapBand: (typeof OPTICAL_CAMO_SPEC !== 'undefined') ? OPTICAL_CAMO_SPEC.machCapBand : null,
    });
    const dryFullT = tPair.dryT;
    const dryFullBurn = ac.burnDry * (0.12 + 0.88 * t) * g6BurnMul * docFuelMul * envFuelMul;

    let wetFullT = tPair.wetT, wetFullBurn = dryFullBurn;
    if (p.ab) {
      const abFrac = clamp((t - 0.5) / 0.5, 0, 1);
      // 애프터버너 연료 페널티 대폭 강화 (×2.40): 상시 AB 억제 및 공중급유·보조연료탱크·순항 관리 중요도 상승
      wetFullBurn = ac.burnDry * ac.abMul * 2.40 * (0.75 + 0.25 * abFrac) * g6BurnMul * docFuelMul * envFuelMul;
    }

    if (singleEng) {
      tL = (p.abL ? wetFullT : dryFullT) * effL;
      tR = 0;
      T = tL;
      burn = (p.abL ? wetFullBurn : dryFullBurn) * effL * thFuelL;
    } else {
      tL = 0.5 * (p.abL ? wetFullT : dryFullT) * effL;
      tR = 0.5 * (p.abR ? wetFullT : dryFullT) * effR;
      T = tL + tR;
      burn = 0.5 * ((p.abL ? wetFullBurn : dryFullBurn) * effL * thFuelL + (p.abR ? wetFullBurn : dryFullBurn) * effR * thFuelR);
    }
    p.lastFuelBurnLbPerSec = burn;
    // 화재 후 재시동한 열손상 엔진에서 간헐적 흑연 배기 방출
    if (W && W.fx && W.fx.length < 480 && (tdL || tdR) && (((p.t * 8) | 0) !== (((p.t - dt) * 8) | 0))) {
      const emitDegSmoke = (sideK, tdObj, effVal) => {
        if (!tdObj || effVal <= 0.05) return;
        const lx = singleEng ? 0 : (sideK === 'L' ? -1.25 : 1.25);
        const sPos = [
          p.pos[0] + p.r[0] * lx + p.u[0] * (-0.12) + p.f[0] * (-6.0),
          p.pos[1] + p.r[1] * lx + p.u[1] * (-0.12) + p.f[1] * (-6.0),
          p.pos[2] + p.r[2] * lx + p.u[2] * (-0.12) + p.f[2] * (-6.0),
        ];
        W.fx.push({
          type: 'fireFlame',
          pos: sPos,
          vel: V.add(V.mul(p.vel || ZERO, 0.2), [rsym(1.4), 1.4 + rnd() * 1.6, rsym(1.4)]),
          t: 0.22,
          dur: 0.45,
          scale: 0.55 + tdObj.severity * 0.45,
          fuelCut: true,
          partKey: sideK === 'L' ? 'engL' : 'engR',
        });
      };
      emitDegSmoke('L', tdL, effL);
      if (!singleEng) emitDegSmoke('R', tdR, effR);
    }

    let remBurn = burn * dt;
    if (p.hasDropTank && (p.extFuel || 0) > 0) {
      if (p.extFuel >= remBurn) {
        p.extFuel -= remBurn;
        remBurn = 0;
      } else {
        remBurn -= p.extFuel;
        p.extFuel = 0;
        if (!p._extTankEmptyMsg) {
          p._extTankEmptyMsg = true;
          call(W, 'DROP TANKS EMPTY — HOLD [J] TO JETTISON!', '#ffd24a');
          msg(W, '외부 보조 연료탱크 소진! J키를 길게 눌러 빈 연료탱크와 불필요한 외부 탑재물을 투하하면 기동성과 속도가 대폭 향상됩니다!', 5);
        }
      }
    }
    if (remBurn > 0) p.fuel = Math.max(0, p.fuel - remBurn);
  }

  // 손상된 엔진에서 검은 연기 트레일 생성 (양쪽 모두 손상 시 좌·우 노즐에서 각각 독립 분출)
  if (sys && !p.onGround && (((p.t * 18) | 0) !== (((p.t - dt) * 18) | 0))) {
    if (sys.engL.sev > 0.15) {
      const sPosL = V.add(V.madd(p.pos, p.f, -9), V.mul(p.r, singleEng ? 0 : -1.2));
      W.decoys.push({ type: 'chaff', pos: sPosL, vel: V.mul(p.vel, 0.25), t: 0, life: 0.7, alive: true, heat: 0, ownerId: p.id });
    }
    if (!singleEng && sys.engR.sev > 0.15) {
      const sPosR = V.add(V.madd(p.pos, p.f, -9), V.mul(p.r, 1.2));
      W.decoys.push({ type: 'chaff', pos: sPosR, vel: V.mul(p.vel, 0.25), t: 0, life: 0.7, alive: true, heat: 0, ownerId: p.id });
    }
  }

  // F-35B STOVL/VIFF: 노즐이 꺾이는 동안 리프트 팬(LiftFan) 클러치가 연결되어 최대 STOVL 추력(stovlMaxN)을 내며,
  // 실제 추력 벡터가 기수 전방(cos θ)과 기체 상방(sin θ)으로 분해되어 이동한다!
  const viffRad = (p.viffAngle || 0) * D2R;
  const viffSin = Math.sin(viffRad), viffCos = Math.cos(viffRad);
  if (p.ac.hasViff && p.viffAngle > 0.5 && p.fuel > 0 && p.ac.stovlMaxN && engMul > 0.001) {
    const stovlT = p.ac.stovlMaxN * (0.08 + 0.92 * t) * altFactor * engMul;
    const blend = clamp(p.viffAngle / 45, 0, 1);
    // stovlThrustCap(XFV-12A 추력 증강 날개): 배기 전체가 날개·카나드 덕트로 돌아가므로 노즐 전환 중 추력은 stovlMaxN이 상한 (애프터버너 추력으로 대체되지 않음)
    const vtolT = p.ac.stovlThrustCap ? stovlT : Math.max(T, stovlT);
    T = T * (1 - blend) + vtolT * blend;
  }
  // 역추진(Thrust Reverser): 스로틀을 0% 이하(-20%까지)로 내리면 공중/지상 모두에서 역추력 제동 발생 (에어브레이크 감속과 완전 중첩)
  if (hasRevCap && p.thr < -0.005 && p.fuel > 0 && engMul > 0.001) {
    const revFrac = clamp(-p.thr / 0.20, 0, 1);
    T = -ac.dryN * 0.42 * revFrac * altFactor * engMul;
    p.thrustRevOn = true;
  }
  const Wt = m * G0;
  // VTOL 호버(sim/heli_physics.js): 수직 모드 저속에서는 수평을 자동으로 잡고 헬기식으로 조종한다
  const vtolMaxN = p.ac.hasViff && typeof vtolHoverMaxN === 'function' ? vtolHoverMaxN(p, altFactor, engMul) : 0;
  const wasHover = !!p.vtolHover;
  p.vtolHover = !!(p.ac.hasViff && typeof isVtolHover === 'function' && isVtolHover(p, inp, Wt, vtolMaxN));
  if (!p.vtolHover) p.vtolYaw = NaN;
  else if (!wasHover) msg(W, 'VTOL 호버 — 수평 자동 유지 · W/S 전후 · A/D 좌우 · Q/E 선회 · Space/Ctrl 상승·강하 (손을 떼면 고도 유지)', 4.5);
  const vecFwdT = T * viffCos, vecUpT = T * viffSin;
  const hang = (vecFwdT * p.f[1] + vecUpT * p.u[1]) >= 0.9 * Wt;
  p.viffTwRatio = vecUpT / Math.max(1, Wt); // 현재 수직 추력 대 중량비 (1.00 이상이면 제자리 VTOL 수직 부양 가능!)
  p.G = (L + m * tvcA + vecUpT) / Wt;

// 조종: 로컬 각속도 명령
  let wp = 0, wr = 0, wy = 0;
  let wDamp = 8; // 기본 각속도 수렴(댐핑) 속도
  const isCarrier = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(ac);
  const zeroLag = typeof hasZeroControlLag === 'function' && hasZeroControlLag(ac);
  if (!p.onGround) {
    // 함재기 전용 저속 안정성: 저속 어프로치/선회 영역에서도 조종면 효율 하한(0.56)과 반응 속도(82m/s 만점)를 높게 유지
    const viffFrac = (p.ac.hasViff && tvcPowerMul > 0.05) ? clamp((p.viffAngle || 0) / 45, 0, 1) : 0;
    const minEff = viffFrac > 0.05 ? Math.max(0.56, 0.88 * viffFrac) : ((isCarrier && typeof LOW_SPEED_STABILITY_SPEC !== 'undefined') ? LOW_SPEED_STABILITY_SPEC.minControlEff : 0.15);
    const fullSpd = (isCarrier && typeof LOW_SPEED_STABILITY_SPEC !== 'undefined') ? LOW_SPEED_STABILITY_SPEC.fullEffSpd : 120;
    const easControlOn = !!(typeof FM_V2 !== 'undefined' && FM_V2.easControl);
    const ctrlSpd = easControlOn ? (spd * Math.sqrt(Math.max(0.01, rho / 1.225))) : spd;
    const baseEff = clamp(ctrlSpd / fullSpd, minEff, 1);
    const effBoost = (0.85 + 0.25 * viffFrac) * tvcPowerMul;
    const eff = ((p.tvcPitchOn && tvcPowerMul > 0.05) || viffFrac > 0.2) ? Math.max(baseEff, effBoost) : baseEff;
    const effY = (p.tvcOn && !aoaLimOn && ac.tvc && ac.tvc.gYaw <= 0)
      ? baseEff
      : (((p.tvcOn && tvcPowerMul > 0.05) || viffFrac > 0.2) ? Math.max(baseEff, effBoost) : baseEff);
    const rss = typeof RSS_PROFILE !== 'undefined' ? RSS_PROFILE[ac.key] : null;
    const fcsOffBoost = (!p.fcs && rss && Number.isFinite(rss.pitchBoost)) ? rss.pitchBoost : 1.0;
    const limPitchMul = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.pitchMul) || 2.35) : 1.0;
    const limRollMul  = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.rollMul) || 1.35) : 1.0;
    const limYawMul   = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.yawMul) || 1.50) : 1.0;
    const tfrBoost = (p.hasTfr && p.tfrOn && !p.onGround && typeof TFR_SPEC !== 'undefined') ? (TFR_SPEC.turnBoost || 1.24) : 1.0;
    const flapTurn = (p.flapTurnMul || 1.0) * tfrBoost;

    // 3단계 조종사 G-LOC 생리학 (Hardcore 수정자: 레드아웃 시 콕핏 실피해 + 블랙아웃 횟수별 누적 피해)
    const glocHc = typeof isRealismModOn === 'function' && isRealismModOn('glocHardcore');
    const glocOn = (glocHc || !(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.glocEnabled === false))
      && !W.god && !W.arenaGod && !p.onGround && !ac.isAc130;
    if (glocOn) {
      const gp = getGlocProfile(ac, aoaLimOn, p);
      if (p.gLocProtectT > 0) p.gLocProtectT = Math.max(0, p.gLocProtectT - dt);
      if (gp.immune && !glocHc) {
        p.gLocT = 0;
        p.gStrain = Math.max(0, (p.gStrain || 0) - 0.36 * gp.recMul * dt);
        p.negStrain = Math.max(0, (p.negStrain || 0) - 0.48 * gp.recMul * dt);
        p.gInputMul = 1.0;
      } else if (p.gLocT > 0) {
        p.gLocT = Math.max(0, p.gLocT - dt);
        p.gStrain = Math.max(0.28, (p.gStrain || 0) - 0.34 * gp.recMul * dt);
        p.negStrain = Math.max(0.28, (p.negStrain || 0) - 0.38 * gp.recMul * dt);
        p.gInputMul = 0;
        if (p.gLocT <= 0) {
          p.gLocProtectT = 1.6;
          p.gStrain = Math.min(p.gStrain || 0, 0.32);
          p.negStrain = Math.min(p.negStrain || 0, 0.32);
        }
      } else {
        const glocDiffMul = (typeof DIFF !== 'undefined' && DIFF.key === 'easy') ? 0.72
          : (typeof DIFF !== 'undefined' && DIFF.key === 'normal') ? 0.85
          : (typeof DIFF !== 'undefined' && DIFF.key === 'hard') ? 0.93 : 1.0;
        if (p.G > gp.posOnset && !(p.gLocProtectT > 0)) {
          const ratePos = Math.pow((p.G - (gp.posOnset - 0.3)) / gp.posDiv, 1.55) * 0.24 * gp.strainMul * glocDiffMul * (glocHc ? 1.20 : 1.0);
          p.gStrain = clamp((p.gStrain || 0) + ratePos * dt, 0, 1);
        } else if (p.G <= gp.posOnset - 0.6) {
          p.gStrain = Math.max(0, (p.gStrain || 0) - 0.36 * gp.recMul * dt);
        }
        if (p.G < gp.negOnset && !(p.gLocProtectT > 0)) {
          const rateNeg = Math.pow((-p.G - (-gp.negOnset - 0.3)) / gp.negDiv, 1.45) * 0.34 * gp.strainMul * glocDiffMul * (glocHc ? 1.25 : 1.0);
          p.negStrain = clamp((p.negStrain || 0) + rateNeg * dt, 0, 1);
          // [G-LOC Hardcore] 레드아웃 진행 시 뇌압 상승으로 콕핏(조종사) 실제 피해 직접 발생!
          if (glocHc && p.negStrain > 0.35 && typeof addSubsysDmg === 'function' && sys && sys.cockpit) {
            const redDmg = (2.8 + 6.5 * p.negStrain) * dt;
            addSubsysDmg(W, p, 'cockpit', redDmg);
          }
        } else if (p.G >= gp.negOnset + 0.6) {
          p.negStrain = Math.max(0, (p.negStrain || 0) - 0.48 * gp.recMul * dt);
        }
        if ((p.gStrain >= 1.0 || p.negStrain >= 1.0) && !(p.gLocProtectT > 0)) {
          p.gLocT = glocHc ? 2.8 : 2.4;
          p.gInputMul = 0;
          p.glocCount = (p.glocCount || 0) + 1;
          if (glocHc && typeof addSubsysDmg === 'function' && sys && sys.cockpit) {
            // [G-LOC Hardcore] 블랙아웃/레드아웃 누적 횟수에 비례해 점차 큰 콕핏(조종사) 피해 누적
            const isRedout = p.negStrain >= 1.0;
            const cDmg = (isRedout ? 18 : 10) * (1 + 0.45 * (p.glocCount - 1));
            addSubsysDmg(W, p, 'cockpit', cDmg);
            msg(W, `⚠ HARDCORE ${isRedout ? 'RED-OUT' : 'G-LOC'} #${p.glocCount}! 조종사 피해 누적 (-${Math.round(cDmg)} 콕핏)`, 3.2);
          } else {
            msg(W, '⚠ G-LOC! 조종사 일시 의식 상실 — 하중 해제 및 시야 회복 중 (2.4s)', 2.8);
          }
        } else {
          const effS = Math.max(p.gStrain || 0, p.negStrain || 0);
          p.gInputMul = effS <= 0.55 ? 1.0 : clamp(1.0 - ((effS - 0.55) / 0.45) * 0.52, 0.48, 1.0);
        }
      }
    } else {
      p.gStrain = 0; p.negStrain = 0; p.gLocT = 0; p.gLocProtectT = 0; p.gInputMul = 1.0;
    }

    const gMul = p.gInputMul != null ? p.gInputMul : 1.0;
    const effPitch = inp.pitch * gMul;
    const effRoll = inp.roll * gMul;
    const effYaw = inp.yaw * gMul;
    const coreTurnMul = (ac.key === 'adf11f' && p.ravenCoreDetached && typeof RAVEN_CORE_SPEC !== 'undefined') ? (RAVEN_CORE_SPEC.turnMul || 1.28) : 1.0;
    const coreRollMul = (ac.key === 'adf11f' && p.ravenCoreDetached && typeof RAVEN_CORE_SPEC !== 'undefined') ? (RAVEN_CORE_SPEC.rollMul || 1.32) : 1.0;
    const saTurn = (spdAg.turnMul || 1.0) * (wingAero.pitchMul || 1.0) * (g6m ? (g6m.turnMul || 1.0) : 1.0) * coreTurnMul * (envPhys.turnMul || 1.0);
    const saRoll = (spdAg.rollMul || 1.0) * (wingAero.rollMul || 1.0) * (g6m ? (g6m.rollMul || 1.0) : 1.0) * coreRollMul;
    const highAltPitchBoost = easControlOn ? 1.0 : Math.sqrt(highAltLiftMul);
    wp = effPitch * ac.pr * eff * ag.pitch * fcsOffBoost * limPitchMul * flapTurn * saTurn * highAltPitchBoost;
    wr = effRoll * ac.rr * eff * ag.roll * sw.rollMul * limRollMul * saRoll;
    wy = effYaw * ac.yr * effY * ag.yaw * limYawMul * (0.5 + 0.5 * saTurn);
    // 전진익 초음속 공탄성 플러터 / 직선익 임계마하 / 가변익 미후퇴 고속 버페팅 진동
    if (p.wingFlutter > 0.05) {
      const fl = p.wingFlutter;
      wp += Math.sin(p.t * 34.0) * 0.075 * fl;
      wr += Math.cos(p.t * 27.5) * 0.145 * fl;
      wy += Math.sin(p.t * 21.3) * 0.040 * fl;
    }

    const fcsDestroyed = !!(sys && sys.computer && sys.computer.dead);
    let effFcsG = aoaLimOn
      ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.maxG) || 20)
      : ((p.tvcPitchOn && ac.tvc && tvcPowerMul > 0.01) ? (ac.fcsG + 2.0 * tvcPowerMul) : ac.fcsG);
    const envSample = (typeof sampleEnvelope === 'function') ? sampleEnvelope(ac, alt, M, Wt) : null;
    p.envNInst = envSample ? envSample.nInst : effFcsG;
    p.envNSust = envSample ? envSample.nSust : effFcsG;
    if (typeof FM_V2 !== 'undefined' && FM_V2.envelopeLimit && envSample && !aoaLimOn) {
      const envCapG = (p.tvcPitchOn && ac.tvc && tvcPowerMul > 0.01)
        ? (envSample.nInst + (ac.tvc.g || 0) * tvcPowerMul)
        : envSample.nInst;
      effFcsG = Math.min(effFcsG, Math.max(1.25, envCapG));
    }
    p.effFcsG = effFcsG;
    const fcsAoA = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.maxAoA) || 78 * D2R) : Math.min(ac.fcsAoA + (p.flapDStall || 0), sw.maxAoA + (p.flapDStall || 0) - 1 * D2R);
    const vtolHoverBlend = (!p.onGround && p.ac.hasViff && (p.viffAngle || 0) >= 50)
      ? clamp(((p.viffAngle || 0) - 50) / 35, 0, 1) * clamp((75 - spd) / 45, 0, 1)
      : 0;
    if ((p.fcs || aoaLimOn) && !fcsDestroyed) {
      // 1G 트림 받음각: 실제 양력식(L = q·S·cl·geLiftMul·liftMul·highAltLiftMul, cl = cl0 + clA·α)과 같은 항을 모두 포함한다.
      // 목표 양력은 W·cosγ − T·sinα (비행경로각 유지). 이전에는 곱 배율과 cosγ, 추력 수직 성분이 빠져 스틱을 놓으면 기수가 서서히 올라갔다.
      const trimLiftMul = Math.max(0.2, (geLiftMul || 1) * ((wingAero && wingAero.liftMul) || 1) * (highAltLiftMul || 1));
      const trimCosG = Math.sqrt(Math.max(0, 1 - Math.pow(clamp(p.vel[1] / Math.max(spd, 1), -1, 1), 2)));
      const trimThrustLift = (Number.isFinite(T) && T > 0) ? T * Math.sin(clamp(aoa, -0.3, 0.3)) : 0;
      const trimCl0 = (p.gear ? 0.3 : 0) + (p.flapDCl0 || 0) + (p.carrierApproachActive && typeof CARRIER_TRAIT_SPEC !== 'undefined' ? (CARRIER_TRAIT_SPEC.approachCl0Bonus || 0.16) : 0);
      const a1g = clamp((Math.max(0, Wt * trimCosG - trimThrustLift) / Math.max(q * ac.S * trimLiftMul, 1) - trimCl0) / sw.clA, -0.1, 0.35);
      // VTOL(90°) 저속 호버링 시 고정익 1G 양력 트림(a1g=+20°)이 기수를 뒤로 넘기는 버그 차단 → RCS 퍼퍼 제트 수평 자세 유지로 전환
      const aeroStab = clamp(3 * (a1g - aoa), -0.5, 0.5) * (1 - vtolHoverBlend);
      const hoverPitchStab = clamp(-p.f[1] * 2.2, -0.55, 0.55) * vtolHoverBlend;
      const stab = aeroStab + hoverPitchStab;
      const gRate = Math.sqrt(Math.max(0, effFcsG * effFcsG - 1)) * G0 / Math.max(spd, 45) * ag.pitch * flapTurn * saTurn * (aoaLimOn ? 1.45 : 1.0);
      const ip = Math.min(1, Math.abs(effPitch) * 4);
      wp = Math.sign(wp) * Math.min(Math.abs(wp), gRate) * ip + stab * (1 - ip);
      if (vtolHoverBlend > 0.05) {
        const ir = Math.min(1, Math.abs(effRoll) * 4);
        const hoverRollStab = clamp(-p.r[1] * 2.4, -0.65, 0.65) * vtolHoverBlend;
        wr = wr * ir + hoverRollStab * (1 - ir);
      }
      if (vl < 0 && !aoaLimOn && vtolHoverBlend < 0.5) wp += -Math.sign(aoa || 1) * 0.85 * clamp(-vl / Math.max(spd, 15), 0.25, 1) * (1 - vtolHoverBlend * 2);
      if (wp > 0 && ((!p.tvcPitchOn && vtolHoverBlend < 0.3 && aoa >= fcsAoA) || p.G >= effFcsG)) wp = 0;
      if (wp > 0) wp *= clamp((effFcsG + 0.3 - p.G) / 1.2, 0, 1);
      if (wp < 0 && p.G <= (aoaLimOn ? -9 : -3)) wp = 0;
    } else if (rss) {
      const qFactor = clamp(spd / 180, 0.25, 1.4);
      const aa = Math.abs(aoa);
      // FCS 완파 시: 플레이어는 즉각 추락하지 않지만 RSS 기체의 정적불안정(발산 2.35배, 댐핑 0.42배, 롤-피치 연성 진동)이 극대화됨!
      const fcsFailMul = fcsDestroyed ? 2.35 : 1.0;
      const rssDiv = (Number.isFinite(rss.div) ? rss.div : 2.0) * fcsFailMul;
      const rssDamp = (Number.isFinite(rss.damp) ? rss.damp : 3.5) * (fcsDestroyed ? 0.42 : 1.0);
      if (fcsDestroyed && !p._rssFcsWarned) {
        p._rssFcsWarned = true;
        call(W, '⚠ FCS DESTROYED — RSS STATIC INSTABILITY SURGE!', '#ff3a3a');
        msg(W, '비행제어 컴퓨터(FCS) 완파! 정적불안정(RSS) 기체의 피치/롤 발산이 극대화되었습니다 — 수동 자세 제어로 버티십시오!', 4.2);
      }
      // 순방향 중·고받음각에서만 RSS 피치 발산 적용 (90°/±180° 부호 반전 고착 원천 차단)
      const rssFade = clamp(1 - Math.max(0, aa - 38 * D2R) / (24 * D2R), 0, 1);
      const divClamp = fcsDestroyed ? 1.85 : 0.95;
      const divergence = clamp(rssDiv * Math.sin(aoa) * Math.max(0, Math.cos(aoa)) * 1.15 * rssFade * qFactor, -divClamp, divClamp);
      const deepExcess = clamp((aa - 36 * D2R) / (30 * D2R), 0, 1);
      const aeroRestore = -Math.sin(aoa) * (1.25 * deepExcess + 0.55 * (vl < 0 ? 1 : 0)) * Math.max(0.45, qFactor);
      const revEscape = vl < 0 ? -Math.sign(aoa || 1) * 0.95 * clamp(-vl / Math.max(spd, 15), 0.25, 1) * Math.max(0.5, qFactor) : 0;
      const buffetMul = (isCarrier && typeof LOW_SPEED_STABILITY_SPEC !== 'undefined') ? LOW_SPEED_STABILITY_SPEC.buffetDampMul : 1.0;
      const buffet = aa > sw.aStall ? Math.sin(p.t * 23) * 0.16 * buffetMul * clamp((aa - sw.aStall) / 0.3, 0, 1.35) : 0;
      wp += divergence + aeroRestore + revEscape + buffet;
      if (fcsDestroyed) {
        // FCS 완파 시 고속 롤-피치 연성 흔들림 추가
        wr += Math.sin(p.t * 11.4 + aoa * 4.0) * 0.42 * qFactor;
      }
      wDamp = rssDamp;
    } else {
      const stab = clamp(-1.0 * Math.sin(aoa), -0.35, 0.35) * (1 - Math.min(1, Math.abs(inp.pitch) * 4));
      const revEscape = vl < 0 ? -Math.sign(aoa || 1) * 0.90 * clamp(-vl / Math.max(spd, 15), 0.25, 1) : 0;
      wp += stab + revEscape;
    }

    const betaMul = (isCarrier && typeof LOW_SPEED_STABILITY_SPEC !== 'undefined') ? LOW_SPEED_STABILITY_SPEC.betaStabMul : 1.0;
    if (Math.abs(inp.yaw) < 0.05 && spd > 28) wy += clamp((p.fcs ? 2.0 : 0.4) * betaMul * beta, -0.5, 0.5);
    if (aoa > (sw.maxAoA + (p.flapDStall || 0)) && !hang && !p.tvcPitchOn && (!rss || p.fcs)) {
      wp -= 0.5 * clamp((aoa - (sw.maxAoA + (p.flapDStall || 0))) / (6 * D2R), 0, 1);
    }

    // 부위별 계통 손상(주익 손상/절단 스핀 + 리프팅 바디 생환 + 쌍발 엔진 비대칭 추력 요잉) 물리 반영
    if (sys) {
      const wL = sys.wingL, wR = sys.wingR;
      const wingPitchMul = 1 - 0.24 * (wL.sev + wR.sev);
      const wingRollMul  = 1 - 0.26 * (wL.sev + wR.sev);
      wp *= Math.max(0.25, wingPitchMul);
      wr *= Math.max(0.22, wingRollMul);

      // 한쪽 주익 완파(절단) 시 스핀 vs 리프팅 바디(F-15 계열 등) 고속+FCS 생환 판정
      if (wL.dead !== wR.dead) {
        const deadSide = wL.dead ? -1 : 1; // 좌익 완파 시 좌측(-1)으로 급격히 말림
        const spdKtNow = spd * 1.944;
        const canLiftBodySurvive = typeof isLiftingBodyAc === 'function' && isLiftingBodyAc(ac)
          && p.fcs && !sys.computer.dead && spdKtNow >= (SUBSYS_SPEC.liftingBodyMinSpdKt || 255);
        if (canLiftBodySurvive) {
          // 리프팅 바디 + FCS 정상 + 255kt 이상 고속 유지: FBW가 테일러론으로 스핀의 88%를 억제하여 생환 비행 가능!
          wr += deadSide * 0.34;
          wy += deadSide * 0.08;
          wp -= 0.06;
        } else {
          // 일반 기체이거나 리프팅 바디 기체가 저속/FCS OFF에 빠진 경우: 맹렬한 스핀(Flat/Spiral Spin)과 함께 추락!
          wr += deadSide * 3.85;
          wy += deadSide * 0.95;
          wp -= 0.68;
        }
      } else if (Math.abs(wL.sev - wR.sev) > 0.02) {
        // 주익 부분 손상(30%~99%) 시 손상된 날개 쪽으로 양력 불균형 롤 트림 쏠림 발생
        const diffSev = wR.sev - wL.sev;
        wr += diffSev * (p.fcs && !sys.computer.dead ? 0.22 : 0.65);
      }

      // 쌍발기 좌우 엔진 실제 추력 차(편측 AB 점화·편측 손상/완파 포함) 기반 비대칭 요잉(Yaw) 토크 발생
      if (!singleEng && p.fuel > 0) {
        const refSideT = Math.max(1, 0.5 * ac.dryN * altFactor);
        const thrustAsym = clamp((tL - tR) / refSideT, -1.8, 1.8);
        if (Math.abs(thrustAsym) > 0.04) {
          const yawAsym = thrustAsym * 0.24;
          wy += yawAsym * (p.fcs && !sys.computer.dead ? 0.32 : 1.0);
        }
      }
    }

    // 무장 비대칭 투하 롤 모멘트 트림 감쇠 및 커스텀 비대칭 파일런 정적 롤 편향 반영
    if (p.asymRollTrim) {
      wr += p.asymRollTrim;
      const trimRecoverRate = isAtk ? 3.8 : (p.fcs ? 1.8 : 0.55);
      p.asymRollTrim *= Math.exp(-trimRecoverRate * dt);
      if (Math.abs(p.asymRollTrim) < 0.002) p.asymRollTrim = 0;
    }
    if (p.pylonItems && p.hasDropTank) recalcPlayerPylonState(p);
    if (p.staticAsymMomentLb && Math.abs(p.staticAsymMomentLb) > 40) {
      // 좌측이 무거우면(netMoment < 0) 좌측(+wr: 왼쪽 날개 처짐)으로, 우측이 무거우면(> 0) 우측(-wr)으로 정적 롤 편향
      const staticBias = clamp(-(p.staticAsymMomentLb || 0) / Math.max(12000, (p.ac.emptyLb || 25000) * 0.95), -0.18, 0.18) * (isAtk ? 0.28 : 1.0);
      wr += staticBias;
    }

    // 실측 자료 기반 기관포 사격 반동 토크(장착 오프셋) 및 고주파 기수 진동 + 공격기 PAC(Precision Attitude Control) 85% 자동 보완
    if (p.gunRecoilActive && p.gunSpec) {
      const gs = p.gunSpec;
      const g6Recoil = (g6m && g6m.recoilMul != null) ? g6m.recoilMul : 1.0;
      const pacMul = (isAtk ? (1 - ((typeof ATTACK_ARMOR_SPEC !== 'undefined' && ATTACK_ARMOR_SPEC.pacRecoilComp) || 0.85)) : 1.0) * g6Recoil;
      const massNorm = 11000 / Math.max(8000, m);
      // 장착 위치 오프셋(yOff: 수직 오프셋 -> 피치 모멘트, xOff: 좌우 오프셋 -> 요잉/롤 모멘트)
      const pitchTorque = (gs.yOff || 0) * (gs.recoilN / 22000) * 0.42 * massNorm * pacMul;
      const yawTorque   = (gs.xOff || 0) * (gs.recoilN / 22000) * 0.38 * massNorm * pacMul;
      const rollTorque  = -(gs.xOff || 0) * (gs.recoilN / 22000) * 0.25 * massNorm * pacMul;
      const vf = (gs.vibFreq || 60) * 2 * Math.PI;
      const vibP = Math.sin(p.t * vf) * (gs.vibPitch || 0.04) * massNorm * pacMul;
      const vibY = Math.cos(p.t * vf * 0.87) * (gs.vibYaw || 0.04) * massNorm * pacMul;
      wp += pitchTorque + vibP;
      wy += yawTorque + vibY;
      wr += rollTorque;
    }

    // 화재 후 공중 재시동한 열손상 엔진의 터빈 로터 불균형 지속 진동 (스로틀·열손상도 비례)
    if (p.fuel > 0 && (tdL || tdR)) {
      const vibL = (tdL && effL > 0.05) ? tdL.vibAmp : 0;
      const vibR = (!singleEng && tdR && effR > 0.05) ? tdR.vibAmp : 0;
      const totalVibAmp = (vibL + vibR) * (0.35 + 0.65 * clamp(t, 0, 1));
      if (totalVibAmp > 1e-4) {
        const freq = ((typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.thermalDegradation && AIR_FIRE_SPEC.thermalDegradation.vibFreqHz) || 11.5) * 2 * Math.PI;
        const vP = Math.sin(p.t * freq) * totalVibAmp;
        const vY = Math.cos(p.t * freq * 0.83 + 1.1) * totalVibAmp * 0.85;
        const vR = Math.sin(p.t * freq * 1.17 + 2.3) * totalVibAmp * 1.15;
        wp += vP;
        wy += vY;
        wr += vR;
        p.engVibAmp = totalVibAmp;
      } else {
        p.engVibAmp = 0;
      }
    } else {
      p.engVibAmp = 0;
    }

    // NaN/비유한 각속도 전파 원천 차단 (FCS 강제 해제·부위 파손 시 자세 기저 붕괴 방지)
    if (!Number.isFinite(wp)) wp = 0;
    if (!Number.isFinite(wy)) wy = 0;
    if (!Number.isFinite(wr)) wr = 0;
    if (!Number.isFinite(wDamp) || wDamp <= 0) wDamp = 8;
    if (!Array.isArray(p.w) || p.w.length < 3) p.w = [0, 0, 0];
    if (!Array.isArray(p.wd) || p.wd.length < 3) p.wd = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      if (!Number.isFinite(p.w[i])) p.w[i] = 0;
      if (!Number.isFinite(p.wd[i])) p.wd[i] = 0;
    }

    // 실험기(X-40, CFA-44, PW-Mk.I)는 조종면 반응지연 없이 즉각 목표 각속도에 도달
    if (zeroLag && (p.fcs || aoaLimOn)) {
      p.w[0] = wp; p.w[1] = wy; p.w[2] = wr;
      p.wd[0] = 0; p.wd[1] = 0; p.wd[2] = 0;
    } else if (typeof FM_V2 !== 'undefined' && FM_V2.secondOrder) {
      // 임계감쇠 2차 응답 (반암시적 오일러): 각가속도 0에서 부드럽게 가속, 오버슈트 없음
      const wnRatio = Number.isFinite(FM_V2.wnRatio) ? FM_V2.wnRatio : 2.15;
      const wnMax = Number.isFinite(FM_V2.wnMax) ? FM_V2.wnMax : 18;
      const wn = Math.min(wnMax, Math.max(1.5, wnRatio * wDamp));
      const cmds = [wp, wy, wr];
      for (let i = 0; i < 3; i++) {
        p.wd[i] += (wn * wn * (cmds[i] - p.w[i]) - 2 * wn * p.wd[i]) * dt;
        p.w[i] += p.wd[i] * dt;
      }
    } else {
      for (const [i, c] of [[0, wp], [1, wy], [2, wr]]) p.w[i] += (c - p.w[i]) * Math.min(1, wDamp * dt);
      p.wd[0] = 0; p.wd[1] = 0; p.wd[2] = 0;
    }
    rotateBasis(p, [-p.w[0], p.w[1], -p.w[2]], dt);
  }

  // 지상 마찰/조향 (항모 어레스팅 와이어 감속 & 지상 비상 어레스팅 제동 & JA 37 역추력 브레이크 & 볼터 무감속 복행 연동)
  const isCarrierAc = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(ac);
  p.carrierHookEngaged = false;
  p.thrustRevOn = false;
  if (p.onGround) {
    const fh = V.norm([p.f[0], 0, p.f[2]]);
    const sfRaw = V.dot(p.vel, fh);
    let sf = Math.max(0, sfRaw);
    if (p.carrierBolter) {
      // 볼터(BOLTER) 판정: 와이어를 놓쳤으므로 속도를 줄여주지 않으며 갑판 끝으로 그대로 질주해 재이함 복행해야 함!
      sf = Math.max(sf, 78);
    } else if (p.carrierWire && !p.carrierTrapDone) {
      // 어레스팅 와이어 포착(1~4번 표준 감속, 5번 와이어는 조금 느린 감속)
      p.carrierHookEngaged = true;
      const wDecel = p.carrierWire.decelRate || 88;
      sf = Math.max(0, sf - wDecel * dt);
      if (sf <= 0.5 && typeof completeCarrierWireTrap === 'function') {
        sf = 0;
        completeCarrierWireTrap(W, p);
      }
    } else if (ac.hasThrustReverser && p.brake) {
      // JA 37 Viggen 등 역추력(Thrust Reverser) 장착 기체: 접지 제동 2.6x + 정지 후 저속 후진 택싱(-6 m/s) 지원
      p.thrustRevOn = true;
      if (sfRaw > 0.5) {
        const revBrakeDecel = 0.5 * G0 * 2.6;
        sf = Math.max(0, sfRaw - (0.025 * G0 + revBrakeDecel) * dt);
      } else if (p.thr < 0.08) {
        sf = Math.max(-6.0, sfRaw - 3.6 * dt);
      } else {
        sf = Math.max(0, sfRaw);
      }
    } else {
      const hookActive = !!(isCarrierAc && p.brake && sf > 0.5 && sf < 72 && typeof CARRIER_TRAIT_SPEC !== 'undefined');
      if (hookActive) p.carrierHookEngaged = true;
      const brakeDecel = p.brake ? (0.5 * G0 * (hookActive ? (CARRIER_TRAIT_SPEC.hookBrakeMul || 1.65) : 1.0)) : 0;
      sf = Math.max(0, sf - (0.025 * G0 + brakeDecel) * dt);
    }
    p.vel = [fh[0] * sf, p.vel[1], fh[2] * sf];
    let yaw = Math.atan2(p.f[0], p.f[2]), pit = Math.asin(clamp(p.f[1], -1, 1));
    // 지상 TVC: 추력이 있으면 노즐 모멘트로 승강타가 듣지 않는 저속에서도 기수를 든다(피치) · 3D 노즐은 저속 조향을 돕는다(요)
    const gndTw = tvcPowerMul > 0.01 ? Math.max(0, T) / Wt : 0;
    const tvcRotate = p.tvcPitchOn && !!ac.tvc && gndTw >= TVC_GROUND.minTw;
    let yawAuth = (p.ac.hasViff && p.viffAngle >= 20) ? Math.max(0.65, clamp(sf / 15, 0, 1)) : clamp(sf / 15, 0, 1);
    if (p.tvcOn && ac.tvc && ac.tvc.gYaw > 0) yawAuth = Math.max(yawAuth, TVC_GROUND.yawAuth * clamp(gndTw / TVC_GROUND.minTw, 0, 1));
    yaw += (inp.yaw + 0.6 * inp.roll) * 0.35 * yawAuth * dt;
    const wireHooked = !!(p.carrierWire && !p.carrierTrapDone);
    const pmax = wireHooked ? 0 : ((p.ac.hasViff && p.viffAngle >= 25) ? 10 * D2R : (sf > 60 || tvcRotate ? 14 * D2R : 0));
    pit = wireHooked ? Math.max(0, pit - 3.5 * dt) : clamp(pit + inp.pitch * 0.26 * dt, 0, pmax);
    p.f = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)];
    p.r = V.norm(V.cross([0, 1, 0], p.f)); p.u = V.cross(p.f, p.r);
    p.w = [0, 0, 0];
    p.wd = [0, 0, 0];
    p.G = 1;
  }

  if (p.vtolHover) stepVtolHoverAttitude(p, inp, dt);
  // 적분: F-35B 노즐 각도(p.viffAngle)에 따라 실제 추력 벡터가 기수(p.f * cos θ)와 상방(p.u * sin θ)으로 회전!
  // 또한 리프트 팬 가동 시 흡입구 모멘텀 항력(Ram Intake Drag)이 발생하여 공중 VIFF 시 강력한 급제동 효과를 발휘하고,
  // 호버링/수직 착륙 중(viffAngle >= 60°)에는 과도한 상승/하강 속도를 부드럽게 감쇠해 정밀 수직 착륙을 돕는다.
  const g6RecoilForce = (g6m && g6m.recoilMul != null) ? g6m.recoilMul : 1.0;
  const netT = T - (!p.onGround && p.gunRecoilActive ? (p.gunRecoilN || 0) * g6RecoilForce : 0);
  const carrierLaunchMul = (p.onGround && p.thr >= 0.8 && spd < 62 && isCarrierAc && typeof CARRIER_TRAIT_SPEC !== 'undefined')
    ? (CARRIER_TRAIT_SPEC.launchThrustMul || 1.16)
    : 1.0;
  const netFwdT = netT * viffCos * carrierLaunchMul;
  let netUpT = netT * viffSin;
  if (!p.onGround && p.ac.hasViff && p.viffAngle >= 55 && spd < 75) {
    // 고증형 수직 낙하/상승 물리: 가상 낙하산 댐핑 제거 → 실제 동체·주익 하면 평판 공기저항(종말 -35~-45 m/s) + 호버링 근방(±3 m/s) 미세 안정화만 적용
    const vtolFrac = clamp((p.viffAngle - 55) / 35, 0, 1);
    const vy = p.vel[1];
    const bellyDragN = -Math.sign(vy) * 0.5 * rho * vy * vy * (ac.S || 30) * 1.15 * vtolFrac;
    const fineHoverDamp = (Math.abs(vy) < 4.5 && Math.abs(netUpT - Wt) < Wt * 0.14) ? (-vy * m * 0.18 * vtolFrac) : 0;
    netUpT = Math.max(0, netUpT + bellyDragN + fineHoverDamp);
  }
  const viffBrakeMul = (p.ac.viffMode === 'COMBAT_VIFF' && (p.viffAngle || 0) >= 75)
    ? (1.45 + clamp(((p.viffAngle || 0) - 75) / 23, 0, 1) * 0.45)
    : 1.0;
  const viffRamDrag = (!p.onGround && p.ac.hasViff && p.viffAngle > 1)
    ? (0.5 * rho * spd * spd * ac.S * 0.26 * viffSin * viffSin + m * spd * 0.22 * viffSin * clamp(spd / 90, 0, 1)) * viffBrakeMul
    : 0;
  // 지상 활주(onGround) 및 대형 전략폭격기(B-1B, Tu-22M3, AC-130)는 양력(L)을 기체 상방(p.u) 대신 실제 공기역학대로 속도 벡터에 수직인 방향으로 작용시켜,
  // 이륙 회전 및 저속 상승 시 L*sin(AoA) 가짜 후방 항력으로 가속이 고착되거나 이륙 직후 실속하는 문제를 방지한다 (전투기 공중 고G 선회 에너지 소모 특성은 그대로 유지).
  const useTrueLiftDir = p.onGround || ac.key === 'b1b' || ac.key === 'b2a' || ac.key === 'tu22' || ac.key === 'ac130' || ac.key === 'h6k' || ac.key === 'h20' || ac.key === 'pakda';
  let liftDir = p.u;
  if (spd >= 5) {
    const vh = V.norm(p.vel);
    const lu = V.sub(p.u, V.mul(vh, V.dot(p.u, vh)));
    const ll = V.len(lu);
    if (ll > 1e-4) {
      const trueDir = V.mul(lu, 1 / ll);
      // 대형기·지상활주는 100% 속도 수직 양력, 전투기는 68% 속도 수직 + 32% 기체 상방 혼합으로 고G 에너지 손실감과 실기 지속선회율을 함께 확보
      liftDir = useTrueLiftDir ? trueDir : V.norm(V.add(V.mul(trueDir, 0.68), V.mul(p.u, 0.32)));
    }
  }
  let F = V.add(
    V.add(V.mul(p.f, netFwdT), V.add(V.mul(liftDir, L), V.mul(p.u, m * tvcA + netUpT))),
    V.add(V.mul(p.r, Fs + m * tvcY), V.mul(V.norm(p.vel), -(D + viffRamDrag)))
  );
  let effG = G0;
  if (!p.onGround) {
    if (p.f[1] < -0.15) {
      // 급강하 시 위치에너지 -> 운동에너지 가속 효율 반영 (수직 붐앤줌 기체 강점)
      const diveK = clamp((-p.f[1] - 0.15) / 0.65, 0, 1);
      effG = G0 * (1 + ((efSpec.diveAccMul || 1.0) - 1) * diveK);
    } else if (p.f[1] > 0.18 && M > 0.55) {
      // 고속 급상승(Zoom Climb) 시 중력 감속 저항 반영
      const climbK = clamp((p.f[1] - 0.18) / 0.65, 0, 1);
      effG = G0 * (1 - (1 - (efSpec.zoomClimbGravityMul || 1.0)) * climbK);
    }
  }
  if (p.vtolHover) {
    F = vtolHoverForce(p, inp, m, vtolMaxN, Math.max(0, p.pos[1] - terrainH(p.pos[0], p.pos[2])));
    effG = G0;
  }
  const a = V.add(V.mul(F, 1 / m), [0, -effG, 0]);
  p.acc = a;
  p.vel = V.madd(p.vel, a, dt);
  // TVC 활성화 시 저속·포스트스톨(속도 < 165m/s 또는 받음각 > 19.5°)에서만 드리프트 억제용 속도벡터 정렬을 적용!
  // (고속 선회 중 속도벡터를 기수에 강제 정렬하면 받음각(AoA)이 죽어 공력 G가 오히려 떨어지므로 고속 영역은 순수 tvcA(+2G) 법선력으로만 선회)
  if (p.tvcPitchOn && !p.onGround && !p.vtolHover && p.vel && p.f) {
    const vSpd = V.len(p.vel);
    if (vSpd > 25) {
      const vDir = V.mul(p.vel, 1 / vSpd);
      const angErr = V.angle(vDir, p.f);
      if ((vSpd < 165 && angErr > 0.04) || angErr > 0.34) {
        const lowSpdWeight = vSpd < 165 ? clamp((165 - vSpd) / 85, 0.15, 1.0) : clamp((angErr - 0.34) / 0.45, 0.15, 0.75);
        const vecRate = clamp((1.25 + 1.55 * clamp(p.thr, 0.2, 1.0)) * lowSpdWeight * dt, 0, 0.24);
        const alignedDir = V.norm(V.add(V.mul(vDir, 1 - vecRate), V.mul(p.f, vecRate)));
        const bleed = Math.max(0.95, 1 - angErr * 0.10 * dt);
        p.vel = V.mul(alignedDir, vSpd * bleed);
      }
    }
  }
  // 동적 기상 바람/돌풍(Wind Drift) 물리 반영 (체공 중 실제 횡풍 밀림 및 폭풍 돌풍 버페팅)
  if (!p.onGround && !p.vtolHover && W && W.env && Array.isArray(W.env.windVec)) {
    const wv = W.env.windVec;
    const gust = Number(W.env.gustStrength) || 0;
    const gWave = 1.0 + gust * 0.45 * Math.sin((W.t || 0) * 1.9 + 0.7);
    // 바람은 공기 덩어리의 이동이므로 속도 벡터(=대기속도)를 가속하지 않고 지상 위치만 밀어낸다.
    // 이전에는 vel에 상시 가속을 더해 비행경로와 기수가 입력 없이 계속 한쪽으로 돌았다 (모든 기체, 저속·폭풍일수록 심함).
    const windDrift = 0.45 * gWave;
    p.pos[0] += (wv[0] || 0) * windDrift * dt;
    p.pos[2] += (wv[2] || 0) * windDrift * dt;
    if (gust > 0.45) {
      p.vel[1] += Math.sin((W.t || 0) * 3.1 + 1.4) * gust * 2.2 * dt;
    }
  }
  p.pos = V.madd(p.pos, p.vel, dt);

  // 과G 지속 피해 (FCS 리밋 해제 시에만 현실적으로 도달; TVC ON +2G 보너스 구간은 FCS 보호)
  const gAbs = p.G >= 0 ? p.G : -p.G * 2;
  const effStructG = (p.tvcPitchOn && ac.tvc && p.fcs) ? Math.max(ac.structG, ac.fcsG + 2.2) : ac.structG;
  if (gAbs > effStructG && !aoaLimOn) {
    p.gTime += dt;
    if (p.gTime > 0.5) hurt(W, p, 100 * 0.6 * Math.pow(gAbs / effStructG - 1, 2) * dt * 4 + 2 * dt, '과G 구조 손상 (FCS OFF 상태에서 ' + gAbs.toFixed(1) + 'G 지속)');
  } else p.gTime = Math.max(0, p.gTime - 2 * dt);

  // 미션 4, 미션 5.5 및 미션 8 항모 비행갑판 고도(해수면 위 16m) 및 증기 캐터펄트 사출 가속 / 미션 8 섬 기지 활주로(해수면 위 4m) 지원
  let deckH = terrainH(p.pos[0], p.pos[2]);
  if (W.mission === 4 || W.mission === 5.5 || W.mission === 8) {
    const cPos = (W.mission === 4 || W.mission === 8) ? (W.carrier && W.carrier.alive ? W.carrier.pos : null) : MISSION45.carrierPos;
    if (cPos && Math.abs(p.pos[0] - cPos[0]) < 140 && Math.abs(p.pos[2] - cPos[2]) < 520) {
      deckH = Math.max(deckH, 16);
      if (p.onGround && W.phase === 'TAKEOFF' && p.thr >= 0.65 && V.len(p.vel) < 95) {
        p.vel = V.madd(p.vel, p.f, 38 * dt); // 항모 캐터펄트 사출 가속
      }
    }
    if (W.mission === 4 || W.mission === 8) {
      const abPos = MISSION7.airbasePos;
      if (Math.abs(p.pos[0] - abPos[0]) < MISSION7.airbaseHalfX + 220 && Math.abs(p.pos[2] - abPos[2]) < MISSION7.airbaseHalfZ + 300) {
        deckH = Math.max(deckH, 4);
      }
    }
  }
  // 지면 (어레스팅 와이어 포착 중에는 양력/고속에 의한 재이륙 및 기수 들림을 원천 차단하고 갑판에 밀착 유지)
  const gy = deckH + (Number.isFinite(ac.gearH) ? ac.gearH : 2.0);
  if (p.carrierWire && !p.carrierTrapDone) {
    p.onGround = true;
    p.pos[1] = gy;
    p.vel[1] = 0;
  } else if (p.pos[1] <= gy) {
    if (!p.onGround && !touchdown(W, p)) return;
    p.onGround = true; p.pos[1] = gy; if (p.vel[1] < 0) p.vel[1] = 0;
    p._airTimeSinceLand = 0;
  } else {
    p.onGround = false;
    p._airTimeSinceLand = (p._airTimeSinceLand || 0) + (dt || 0);
    if (p.pos[1] > gy + 3.5) { p.carrierBolter = false; p.carrierWire = null; p.carrierTrapDone = false; }
    if (p.pos[1] > gy + 28) { p.usedAutoLand = false; p.manualLandBonusGiven = false; }
  }

  if (p.autoLand) stepAutoLand(W, p, inp, dt);

  if (p.onGround && W.phase === 'TAKEOFF') { // V1 / Vr 콜아웃
    const vsp = vSpeeds(p), k = V.len(p.vel) * 1.944;
    if (!p.cV1 && k >= vsp.v1) { p.cV1 = 1; call(W, 'V1', '#fff'); }
    if (!p.cVr && k >= vsp.vr) { p.cVr = 1; call(W, 'ROTATE', '#ff5'); }
  }
  stepResupply(W, p, dt);
  // 재생(AIM-9 기본무장: 전량 소진 후 45s 일괄) — 단, 리얼리즘 수정자 [탄약제한] 활성 시 IR 포함 모든 자동 재보급 완전 차단!
  const _limAmmoRegen = typeof isRealismModOn === 'function' && isRealismModOn('limitedAmmo');
  if (!_limAmmoRegen && p.maxAim9 > 0 && p.st.aim9 === 0) { if (p.regenT < 0) p.regenT = 45; p.regenT -= dt; if (p.regenT <= 0) { p.st.aim9 = p.maxAim9; refillPylonCat(p, 'ir'); p.regenT = -1; msg(W, wpnDisplayName(p, resolveIrWpnKey(p)) + ' 재장전 완료', 3); } }
  else if (_limAmmoRegen) { p.regenT = -1; }
  if (p.hasMpbm && p.st.mpbm <= 0) {
    if (p.mpbmRegenT < 0) p.mpbmRegenT = MPBM_SPEC.reloadT;
    p.mpbmRegenT -= dt;
    if (p.mpbmRegenT <= 0) {
      p.st.mpbm = p.maxMpbm || MPBM_SPEC.stock;
      p.mpbmRegenT = -1;
      call(W, `MPBM RELOADED (${p.st.mpbm}/${p.st.mpbm})`, '#7dff8a');
      msg(W, `${MPBM_SPEC.name} ${p.st.mpbm}발 재장전 완료!`, 2.5);
    }
  }
  if (p.hasAdmm && p.st.admm <= 0) {
    const mSpec = p.hasBmlu ? BMLU_SPEC : ADMM_SPEC;
    if (p.admmRegenT < 0) p.admmRegenT = mSpec.reloadT;
    p.admmRegenT -= dt;
    if (p.admmRegenT <= 0) {
      p.st.admm = p.maxAdmm || mSpec.maxLocks;
      p.admmRegenT = -1;
      call(W, `${mSpec.name} RELOADED (${p.st.admm}/${p.st.admm})`, '#7dff8a');
      msg(W, `${mSpec.name} ${p.st.admm}발 재장전 완료!`, 2.5);
    }
  }
  // Darkfire BVRAAM 자동 보충 (X-02S & ADF-11F 공통: 소모 시 14초마다 1발씩 최대치까지 보충)
  const hasDarkfireAuto = p.maxAim120 > 0 && (
    p.slot2 === 'darkfire' ||
    (p.ac && p.ac.ammoNames && /Darkfire/i.test(p.ac.ammoNames.aim120 || '')) ||
    (p.variantAmmo && p.variantAmmo.arh && p.variantAmmo.arh.darkfire != null)
  );
  if (hasDarkfireAuto) {
    if (p.st.aim120 < p.maxAim120) {
      const dfInterval = (typeof WPN !== 'undefined' && WPN.darkfire && WPN.darkfire.regenT) || 14.0;
      if (!(p.darkfireRegenT > 0)) p.darkfireRegenT = dfInterval;
      p.darkfireRegenT -= dt;
      if (p.darkfireRegenT <= 0) {
        p.st.aim120 = Math.min(p.maxAim120, p.st.aim120 + 1);
        if (p.variantAmmo && p.variantAmmo.arh && 'darkfire' in p.variantAmmo.arh) {
          p.variantAmmo.arh.darkfire = Math.min(p.maxAim120, (p.variantAmmo.arh.darkfire || 0) + 1);
        }
        p.darkfireRegenT = p.st.aim120 < p.maxAim120 ? dfInterval : -1;
        call(W, `DARKFIRE +1 (${p.st.aim120}/${p.maxAim120})`, '#7dff8a');
      }
    } else {
      p.darkfireRegenT = -1;
    }
  }
  // Starfire ASM 자동 보충 (X-02S & ADF-11F 공통: 소모 시 22초마다 1발씩 최대치까지 보충)
  const hasStarfireAuto = p.hasAshm && p.maxAshm > 0 && typeof ashmSpec === 'function' && ashmSpec(p.ac) && ashmSpec(p.ac).key === 'starfire';
  if (hasStarfireAuto) {
    if (p.st.ashm < p.maxAshm) {
      const sfInterval = (typeof ASHM_STARFIRE !== 'undefined' && ASHM_STARFIRE.regenT) || 22.0;
      if (!(p.starfireRegenT > 0)) p.starfireRegenT = sfInterval;
      p.starfireRegenT -= dt;
      if (p.starfireRegenT <= 0) {
        p.st.ashm = Math.min(p.maxAshm, p.st.ashm + 1);
        p.starfireRegenT = p.st.ashm < p.maxAshm ? sfInterval : -1;
        call(W, `STARFIRE +1 (${p.st.ashm}/${p.maxAshm})`, '#7dff8a');
      }
    } else {
      p.starfireRegenT = -1;
    }
  }
  if (p.fuel <= 0 && !p._fuelMsg) { p._fuelMsg = 1; msg(W, 'FUEL EMPTY - FLAME OUT', 5); }
  if (W.mission === 5 && W.phase === 'LANDING' && !W.over && !p.onGround) {
    if (p.fuel <= 0) {
      p._m5FuelOutT = (p._m5FuelOutT || 0) + dt;
      const agl = p.pos[1] - terrainH(p.pos[0], p.pos[2]);
      if (p._m5FuelOutT >= 4.0 || agl < 120) {
        triggerMission5EsfBranch(W, p, '공중 연료 완전 소진 (착륙 불능 비상 탈출)');
        return;
      }
    } else {
      p._m5FuelOutT = 0;
    }
  }
}

function applyTailstrikeEngineDmg(W, p, pitRad) {
  const pitDeg = pitRad * R2D;
  const isCarrier = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(p.ac);
  const tsLim = 15 + (isCarrier && typeof CARRIER_TRAIT_SPEC !== 'undefined' ? (CARRIER_TRAIT_SPEC.tailstrikeMarginDeg || 3.0) : 0);
  if (pitDeg <= tsLim) return false;
  const sys = typeof initSubsystems === 'function' ? initSubsystems(p) : p.subsys;
  if (!sys) return false;
  // 허용 피치 초과분에 비례해 좌·우(또는 단발) 엔진 최대 내구도의 22% ~ 65% 손상 부여
  const dmgFrac = clamp(0.22 + (pitDeg - tsLim) * 0.032, 0.22, 0.65);
  if (typeof isSingleEngineAc === 'function' && isSingleEngineAc(p.ac, p)) {
    addSubsysDmg(W, p, 'engL', sys.engL.max * dmgFrac);
  } else {
    addSubsysDmg(W, p, 'engL', sys.engL.max * dmgFrac);
    addSubsysDmg(W, p, 'engR', sys.engR.max * dmgFrac);
  }
  call(W, `TAILSTRIKE! — ENGINE NOZZLE DAMAGED (+${pitDeg.toFixed(1)}°)`, '#ff9a3c');
  msg(W, `테일스트라이크 발생(접지 피치 +${pitDeg.toFixed(1)}° 과다)! 후미 엔진 노즐이 지면에 충돌해 엔진 손상을 입었습니다!`, 5);
  return true;
}

// 공방전의 착륙 가능 지점: 중앙 전진 활주로 · 양 진영 활주로 · 헬리패드 (보급 구역 판정은 multiplayer.js stepMpTankerAndRunway)
function mpRunwayAt(W, pos) {
  const cq = W && W.isMultiplayer && W.mpMatch && W.mpMatch.conquest;
  if (!cq) return false;
  if (cq.radarSite && cq.radarSite.enabled !== false && Math.abs(pos[0] - 550) < 95 && Math.abs(pos[2]) < 920) return true;
  return Object.values(cq.runways || {}).some((rw) => !!rw && !!rw.enabled && (
    (Math.abs(pos[0] - rw.pos[0]) < rw.halfW + 30 && Math.abs(pos[2] - rw.pos[2]) < rw.halfL + 80)
    || (!!rw.helipadPos && Math.hypot(pos[0] - rw.helipadPos[0], pos[2] - rw.helipadPos[2]) < 110)));
}
function touchdown(W, p) {
  // 롤링 및 배면 비행(뒤집힌 상태: p.u[1] <= 0) 검사를 위해 atan2(p.r[1], p.u[1])로 -180° ~ +180° 전 범위 롤 각도 산출
  const sink = -p.vel[1], pit = Math.asin(clamp(p.f[1], -1, 1)), bank = Math.atan2(p.r[1], p.u[1]);
  const inverted = p.u[1] <= 0;
  const isCarrier = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(p.ac);
  const carrierGearSinkMul = (isCarrier && typeof CARRIER_TRAIT_SPEC !== 'undefined') ? (CARRIER_TRAIT_SPEC.gearSinkMul || 1.45) : 1.0;
  const carrierBankDeg = (isCarrier && typeof CARRIER_TRAIT_SPEC !== 'undefined') ? (CARRIER_TRAIT_SPEC.gearBankDeg || 15) : 12;
  if (W.mission === 5.5) {
    const cPos = MISSION45.carrierPos;
    const inCarrier = Math.abs(p.pos[0] - cPos[0]) < 140 && Math.abs(p.pos[2] - cPos[2]) < 520;
    let why = null;
    if (!inCarrier) why = '항공모함 갑판 외 해수면/지형 충돌';
    else if (!p.gear) why = '기어 미전개 착함';
    else if (sink > LAND_LIM.maxSink * Math.max((p.ac.hasViff && p.viffAngle >= 40) ? 1.85 : 1.35, carrierGearSinkMul)) why = '착함 강하율 과다 ' + sink.toFixed(1) + 'm/s';
    else if (inverted || Math.abs(bank) > 15 * D2R) why = '착함 롤 과다';
    else if (V.len(p.vel) > LAND_LIM.maxSpeed * 1.15) why = '착함 속도 과다 ' + (V.len(p.vel) * 1.944).toFixed(0) + 'kt';
    if (why) { killAc(W, p, 'CRASH: ' + why); return false; }
    applyTailstrikeEngineDmg(W, p, pit);
    evaluateCarrierWireTouchdown(W, p, cPos);
    return true;
  }
  if (W.mission === 4 || W.mission === 8) {
    const cPos = (W.carrier && W.carrier.alive) ? W.carrier.pos : null;
    const abPos = MISSION7.airbasePos;
    const inCarrier = !!(cPos && Math.abs(p.pos[0] - cPos[0]) < 140 && Math.abs(p.pos[2] - cPos[2]) < 520);
    const inAirbase = Math.abs(p.pos[0] - abPos[0]) < MISSION7.airbaseHalfX && Math.abs(p.pos[2] - abPos[2]) < MISSION7.airbaseHalfZ;
    const canCarrier = isCarrier;
    let why = null;
    if (inCarrier && !canCarrier) why = `${p.ac.name} 기체는 함재기가 아니므로 항모에 착함할 수 없습니다 (남서쪽 지상 활주로 이용)`;
    else if (!inCarrier && !inAirbase) why = '활주로/항모 갑판 외 해수면 충돌';
    else if (!p.gear) why = '기어 미전개 접지';
    else if (sink > LAND_LIM.maxSink * Math.max((p.ac.hasViff && p.viffAngle >= 40) ? 1.85 : (inCarrier ? 1.35 : 1.15), carrierGearSinkMul)) why = '접지 강하율 과다 ' + sink.toFixed(1) + 'm/s';
    else if (inverted || Math.abs(bank) > 15 * D2R) why = '착함 롤 과다';
    else if (V.len(p.vel) > LAND_LIM.maxSpeed * (inCarrier ? 1.15 : 1.05)) why = '접지 속도 과다 ' + (V.len(p.vel) * 1.944).toFixed(0) + 'kt';
    if (why) { killAc(W, p, 'CRASH: ' + why); return false; }
    const tailStruck = applyTailstrikeEngineDmg(W, p, pit);
    if (inCarrier) {
      evaluateCarrierWireTouchdown(W, p, cPos);
      return true;
    }
    p.resupplyTimeMul = 1.0;
    tryAwardManualLandingBonus(W, p, 20, '수동 활주로 착륙 보너스');
    if (!tailStruck) msg(W, '전방 활주로 안전 접지 - 정지하면 1단계 보급(4초) 후 즉시 재이륙하거나 계속 정지해 부위별 수리를 받을 수 있습니다', 4.5);
    return true;
  }
  const inAP = (Math.abs(p.pos[0]) < AIRPORT.halfX && Math.abs(p.pos[2]) < AIRPORT.halfZ) || mpRunwayAt(W, p.pos);
  let why = null;
  if (!inAP) why = '비행장 외 지점 접지(지형 충돌)';
  else if (!p.gear) why = '기어 미전개 접지';
  else if (sink > LAND_LIM.maxSink * Math.max((p.ac.hasViff && p.viffAngle >= 40) ? 1.75 : 1.0, carrierGearSinkMul)) why = '강하율 과다 ' + sink.toFixed(1) + 'm/s';
  else if (inverted || Math.abs(bank) > carrierBankDeg * D2R) why = '접지 롤 과다';
  else if (V.len(p.vel) > LAND_LIM.maxSpeed) why = '접지 속도 과다 ' + (V.len(p.vel) * 1.944).toFixed(0) + 'kt';
  if (why) {
    if (W.mission === 5 && W.phase === 'LANDING') {
      triggerMission5EsfBranch(W, p, '착륙 조건 미달: ' + why);
      return false;
    }
    killAc(W, p, 'CRASH: ' + why);
    return false;
  }
  const tailStruck = applyTailstrikeEngineDmg(W, p, pit);
  p.resupplyTimeMul = 1.0;
  tryAwardManualLandingBonus(W, p, 20, '수동 착륙 보너스');
  if (W.mission === 5 && W.phase === 'LANDING') { W.phase = 'CLEAR'; W.m5Branch = 'PTO_NUKE'; msg(W, '안전 접지 - MISSION 5 CLEAR', 10); }
  else if (W.mission !== 6 && !tailStruck) msg(W, '안전 접지 - 정지하면 1단계 보급(4초) 후 즉시 이륙하거나 계속 정지해 기체 수리를 진행합니다', 4.5);
  return true;
}

// 터치앤고 무한 KP 파밍 방지: 실제 비행 45초 이상 + 보너스 간 90초 쿨다운 + 출격당 최대 2회 상한 (SIM-07)
function tryAwardManualLandingBonus(W, p, bonusKp, label) {
  if (!p || p.usedAutoLand || p.manualLandBonusGiven) return 0;
  if (W && (W.testNoEnemyFire || W.mpBotTestNoFire)) return 0;
  const maxPerSortie = 2;
  const count = p._landBonusCount || 0;
  const nowT = (W && Number.isFinite(W.t)) ? W.t : 0;
  const lastT = Number.isFinite(p._lastLandBonusT) ? p._lastLandBonusT : -9999;
  const airTime = p._airTimeSinceLand || 0;
  p.manualLandBonusGiven = true;
  if (count >= maxPerSortie) return 0;
  if (airTime < 45) return 0;
  if (count > 0 && (nowT - lastT) < 90) return 0;
  p._landBonusCount = count + 1;
  p._lastLandBonusT = nowT;
  p._airTimeSinceLand = 0;
  const gained = (typeof _bpAwardSmallKp === 'function') ? _bpAwardSmallKp(bonusKp, p.ac && p.ac.key) : 0;
  if (gained > 0) call(W, `★ ${label}! (+${gained} KP)`, '#ffd24a');
  return gained;
}

function getAutoLandTarget(W, p) {
  if (!W || !p || !p.pos || W.isMultiplayer) return null;
  const cands = [];
  const gearH = (p.ac && p.ac.gearH) || 1.8;
  const C = typeof CARRIER_LANDING_SPEC !== 'undefined' ? CARRIER_LANDING_SPEC : null;
  const w3 = C && C.wires && C.wires.find((w) => w.num === 3);
  const w3Rel = (w3 && w3.relDist != null) ? w3.relDist : -150;
  if (W.mission === 5.5 && typeof MISSION45 !== 'undefined' && MISSION45.carrierPos) {
    const cp = MISSION45.carrierPos;
    const appSign = (p.pos[2] > cp[2] + 300 && p.vel[2] < 0) ? -1 : 1;
    cands.push({ kind: 'carrier', name: 'PTOS 엔터프라이즈', pos: [cp[0] - 3.5, 16.08 + gearH, cp[2] + w3Rel * appSign], deckY: 16.08, appSign });
  } else if (W.mission === 4 || W.mission === 8) {
    if (W.carrier && W.carrier.alive && (typeof isCarrierCapableAc !== 'function' || isCarrierCapableAc(p.ac))) {
      const cp = W.carrier.pos;
      const appSign = (p.pos[2] > cp[2] + 300 && p.vel[2] < 0) ? -1 : 1;
      cands.push({ kind: 'carrier', name: 'PTOS 엔터프라이즈', pos: [cp[0] - 3.5, 16.08 + gearH, cp[2] + w3Rel * appSign], deckY: 16.08, appSign });
    }
    if (typeof MISSION7 !== 'undefined' && MISSION7.airbasePos) {
      const ab = MISSION7.airbasePos;
      const appSign = (p.pos[2] > ab[2] && p.vel[2] < 0) ? -1 : 1;
      cands.push({ kind: 'airbase', name: '아군 섬 활주로', pos: [ab[0], 4.1 + gearH, ab[2] - 280 * appSign], deckY: 4.1, appSign });
    }
  } else if (typeof AIRPORT !== 'undefined' && W.mission !== 4 && W.mission !== 7 && W.mission !== 10) {
    const appSign = (p.pos[2] > 0 && p.vel[2] < 0) ? -1 : 1;
    cands.push({ kind: 'airbase', name: '아군 기지 활주로', pos: [0, terrainH(0, 0) + gearH, -220 * appSign], deckY: terrainH(0, 0), appSign });
  }
  let best = null, bestD = Infinity;
  for (const c of cands) {
    const d = Math.hypot(p.pos[0] - c.pos[0], p.pos[2] - c.pos[2]);
    if (d <= 7500 && d < bestD) { bestD = d; best = { ...c, dist: d }; }
  }
  return best;
}

function toggleAutoLand(W) {
  const p = W && W.player;
  if (!p || !p.alive) return;
  if (p.autoLand) {
    p.autoLand = false;
    call(W, 'AUTO-LAND DISENGAGED (수동 조종)', '#ffd24a');
    msg(W, '자동착함(ACLS) 해제 — 수동 조종으로 복귀했습니다', 2.0);
    return;
  }
  if (p.onGround) { msg(W, '이미 지상에 접지한 상태입니다', 1.5); return; }
  const tgt = getAutoLandTarget(W, p);
  if (!tgt) {
    msg(W, '자동착함(ACLS): 항모 또는 활주로 반경 7.5km 이내 공중에서 [Shift+G]를 누르세요', 2.5);
    return;
  }
  p.autoLand = true;
  p.usedAutoLand = true;
  if (!p.gear && typeof toggleGear === 'function') toggleGear(W);
  if (p.flap != null) p.flap = Math.max(p.flap, 2);
  call(W, `🤖 ACLS AUTO-LAND ENGAGED (${tgt.name})`, '#55d8ff');
  msg(W, `${tgt.name} 자동착함(ACLS) 가동 — 3.5° 글라이드슬로프 자동 유도 (조종간 입력 또는 [Shift+G]로 해제)`, 3.5);
}

function stepAutoLand(W, p, inp, dt) {
  if (!p || !p.alive || !p.autoLand) return;
  if (inp && (Math.abs(inp.pitch || 0) > 0.25 || Math.abs(inp.roll || 0) > 0.25)) {
    p.autoLand = false;
    call(W, 'AUTO-LAND OVERRIDE (수동 전환)', '#ffd24a');
    return;
  }
  if (p.onGround) {
    p.thr = 0;
    p.brake = true;
    if (V.len(p.vel || ZERO) < 2.0) p.autoLand = false;
    return;
  }
  const tgt = getAutoLandTarget(W, p);
  if (!tgt) { p.autoLand = false; return; }
  if (!p.gear && typeof toggleGear === 'function') toggleGear(W);
  const dx = tgt.pos[0] - p.pos[0];
  const dz = tgt.pos[2] - p.pos[2];
  const dH = Math.hypot(dx, dz);
  const glideAlt = dH > 45 ? (tgt.pos[1] + dH * Math.tan(3.5 * D2R)) : (tgt.pos[1] - 0.8);
  const leadZ = dH > 450 ? (tgt.pos[2] - tgt.appSign * Math.min(dH * 0.45, 900)) : tgt.pos[2];
  const aimPt = [tgt.pos[0], Math.max(tgt.deckY + 0.5, glideAlt), leadZ];
  const wantDir = V.norm(V.sub(aimPt, p.pos));
  const turnK = Math.min(1, dt * 3.4);
  const newF = V.norm(V.add(V.mul(p.f, 1 - turnK), V.mul(wantDir, turnK)));
  const newR = V.norm(V.cross([0, 1, 0], newF)) || p.r;
  const newU = V.cross(newF, newR);
  p.f = newF; p.r = newR; p.u = newU; p.w = [0, 0, 0];

  const targetSpd = dH > 900 ? 82 : (dH > 260 ? 72 : 66);
  const curSpd = V.len(p.vel || ZERO);
  const nextSpd = curSpd + (targetSpd - curSpd) * Math.min(1, dt * 2.2);
  p.vel = V.mul(newF, nextSpd);
  p.thr = clamp(nextSpd / 160, 0.25, 0.65);
  p.brake = curSpd > targetSpd + 12;
}

const BASE_REPAIR_KEYS = ['computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR', 'eng1', 'eng2', 'eng3', 'eng4', 'eng5', 'eng6', 'mainRotor', 'tailRotor', 'avionics'];
const REPAIR_ENG_SLOTS = ['L', 'R', '1', '2', '3', '4', '5', '6'];
function repairSecOf(k) {
  const R = SUBSYS_SPEC.repairSec;
  return R[k] || (/^eng[1-6]$/.test(k) ? R.engL : k === 'mainRotor' ? 3.5 : k === 'tailRotor' ? 3.0 : 2.5);
}
// 부위 손상과 별개로 남는 엔진 상태: 소화기 정지 · 폭발 · 열손상 · 화재 이력
function engineSlotDamaged(p, s) {
  return !!((p.engExtinguished && p.engExtinguished[s]) || (p.engExploded && p.engExploded[s]) || (p.engThermalDmg && p.engThermalDmg[s]) || (p.engFireSec && p.engFireSec[s] > 0));
}
function hasEngineStateDamage(p) { return REPAIR_ENG_SLOTS.some((s) => engineSlotDamaged(p, s)); }
function repairEngineStates(p) {
  for (const s of REPAIR_ENG_SLOTS) {
    if (!engineSlotDamaged(p, s)) continue;
    for (const k of ['engExtinguished', 'engExploded', 'engFuelCut']) if (p[k]) p[k][s] = false;
    if (p.engThermalDmg) p.engThermalDmg[s] = null;
    if (p.engFireSec) p.engFireSec[s] = 0;
    if (p.engSpoolT) p.engSpoolT[s] = 0;
  }
  p.engVibAmp = 0;
}
function calcTotalRepairTime(p) {
  const sys = typeof initSubsystems === 'function' ? initSubsystems(p) : p.subsys;
  if (!sys) return 0;
  const R = SUBSYS_SPEC.repairSec;
  const mul = p.resupplyTimeMul || 1.0;
  let total = 0;
  for (const k of BASE_REPAIR_KEYS) {
    if (!sys[k]) continue;
    if (typeof isSingleEngineAc === 'function' && isSingleEngineAc(p.ac, p) && k === 'engR') continue;
    total += (sys[k].ratio || 0) * repairSecOf(k) * mul;
  }
  // 엔진 상태가 남아 있는 동안은 stepResupply 의 종료 기준(0.03초)보다 크게 유지해야 복구까지 진행된다
  if (hasEngineStateDamage(p)) total += Math.max(0.05, repairSecOf('engL') * mul - (sys.engRepairT || 0));
  return total;
}

function resupplyNeeds(W, p) {
  const list = W.mission === 8 ? getMission7Loadouts(p.ac, !!(W.sub && W.sub.phase >= 2)) : loadoutsOf(p.ac, W.mission);
  const L = (W.mission !== 8 && p.customLoadout) ? p.customLoadout : list[clamp(p.loadoutIdx || 0, 0, list.length - 1)];
  const full = loadoutStores(p.ac, L);
  if (p.fuel < p.ac.fuelLb - 1) return true;
  if (p.customLoadout && p.customLoadout._pylonMeta && (p.customLoadout._pylonMeta.dropTankCount || 0) > 0) {
    if (!p.hasDropTank || (p.extFuel || 0) < (p.customLoadout._pylonMeta.extFuelMax || 2000) - 1) return true;
  } else if (p.hasDropTank && (p.extFuel || 0) < (p.extFuelMax || 4000) - 1) return true;
  if (p.turret && p.turret.ammo < p.turret.ammoMax) return true;
  if (p.ravenCoreDetached) return true;
  if (W.mission === 8 && !!(W.sub && W.sub.phase >= 2) && p.hasTorpedo) return true;
  return Object.keys(full).some((k) => (p.st[k] || 0) < full[k]);
}

function stepResupply(W, p, dt) {
  if (W.rescue) return;   // 구조 비행의 착륙은 sim/ejection.js가 처리한다
  const sys = typeof initSubsystems === 'function' ? initSubsystems(p) : p.subsys;
  let inBase = false, baseKind = 'AIRPORT';
  if (W.mission === 4 || W.mission === 8) {
    const cPos = (W.carrier && W.carrier.alive) ? W.carrier.pos : null;
    const inCarrier = !!(cPos && Math.abs(p.pos[0] - cPos[0]) < 140 && Math.abs(p.pos[2] - cPos[2]) < 520);
    if (inCarrier && !p.carrierBolter && p.carrierTrapDone) { inBase = true; baseKind = 'CARRIER'; }
    else {
      const abPos = MISSION7.airbasePos;
      const inAirbase = Math.abs(p.pos[0] - abPos[0]) < MISSION7.airbaseHalfX && Math.abs(p.pos[2] - abPos[2]) < MISSION7.airbaseHalfZ;
      if (inAirbase) { inBase = true; baseKind = 'AIRBASE'; }
    }
  } else {
    inBase = Math.abs(p.pos[0]) < AIRPORT.halfX && Math.abs(p.pos[2]) < AIRPORT.halfZ;
  }

  const isHardcoreApex = typeof isHardcoreApexDiff === 'function' && isHardcoreApexDiff();
  const rearmMaxSpd = isHardcoreApex ? RESUPPLY.maxSpeed : Math.max(RESUPPLY.maxSpeed, 8);
  if (W.mission === 6 || W.mission === 5.5 || !p.onGround || !inBase || V.len(p.vel) > rearmMaxSpd) {
    p.rsT = 0;
    if (sys && !p.onGround) { sys.rearmDone = false; sys.repairElapsedT = 0; sys.engRepairT = 0; }
    return;
  }
  // 지상 요원이 도착하면 남은 화재부터 끈다
  if (sys && sys.fires && Object.values(sys.fires).some((f) => f && f.active)) { sys.fires = {}; p.fireFuelBurnLbPerSec = 0; }

  const acResupplyMul = (p.ac && p.ac.resupplyMul > 0) ? p.ac.resupplyMul : 1.0;
  const timeMul = (p.resupplyTimeMul || 1.0) / acResupplyMul;
  const baseRearmT = isHardcoreApex ? (SUBSYS_SPEC.rearmHoldT || 4.0) : 2.5;
  const rearmReqT = baseRearmT * timeMul;
  const needRearm = !(sys && sys.rearmDone) && resupplyNeeds(W, p);
  const repNeedT = calcTotalRepairTime(p);
  if (!needRearm && repNeedT <= 0.03) { p.rsT = 0; return; }

  p.rsT = (p.rsT || 0) + dt;

  // [1단계: 무장·연료·기만체 긴급 보급 (기본 4.0초, 3번 와이어 착함 시 2.0초)] -> 완료 즉시 이륙 가능!
  if (needRearm) {
    if (p.rsT >= rearmReqT - 1e-6) {
      if (sys) {
        sys.rearmDone = true;
        sys.repairTotalT = calcTotalRepairTime(p);
        sys.repairElapsedT = 0;
      }
      if (W.mission === 8) {
        applyMission7PhaseResupplyAndTakeoff(W, p, baseKind, true); // noRepair=true: 1단계 무장/연료 환장 및 이륙 정렬만 수행
      } else {
        const _L = p.customLoadout || loadoutsOf(p.ac, W.mission)[p.loadoutIdx];
        p.st = loadoutStores(p.ac, _L);
        p.darkfireRegenT = -1;
        p.starfireRegenT = -1;
        if (p.rg) {
          const _rSp = typeof getRailgunSpec === 'function' ? getRailgunSpec(p) : RAILGUN;
          if (_rSp && _rSp.magSize > 0) {
            p.rg.magAmmo = _rSp.magSize;
            p.rg.magMax = _rSp.magSize;
            p.rg.magReloading = false;
            p.rg.magDepleted = false;
            p.rg.cd = 0;
          }
        }
        if (p.belly) p.belly.cd = 0;
        p.bombArms = (_L.bombArms || []).slice().sort((a, b) => b - a);
        if (_L._pylonMeta) {
          p.pylonItems = (_L._pylonMeta.pylonItems || []).map((it) => Object.assign({}, it));
          p.variantAmmo = _L._pylonMeta.variantAmmo ? JSON.parse(JSON.stringify(_L._pylonMeta.variantAmmo)) : null;
          p.dropTankCount = _L._pylonMeta.dropTankCount || 0;
          p.hasDropTank = p.dropTankCount > 0;
          p.extFuelMax = _L._pylonMeta.extFuelMax || 0;
          p.extFuel = p.extFuelMax;
          p.jettisonDone = false;
          p._extTankEmptyMsg = false;
          recalcPlayerPylonState(p);
        } else {
          if (p.hasDropTank) { p.extFuel = p.extFuelMax || DROP_TANK_SPEC.totalFuelLb; p._extTankEmptyMsg = false; }
        }
        p.fuel = Math.round(p.ac.fuelLb * ((typeof getNationDoctrine === 'function' ? getNationDoctrine(p.ac.key).fuelCapMul : 1) || 1) * (getSelectedFuelPct() / 100)); p.regenT = -1; p.admmRegenT = -1;
        if (typeof resetCcrpSeq === 'function') resetCcrpSeq(p);
        p.gunHeat = 0; p.gunOverheated = false; p.gunLockT = 0; p._fuelMsg = 0;
        p.dircmReady = null; p.dircmTgt = null; p.dircmTime = 0;
        if (p.fa36Sp) p.fa36Sp = null;   // FA-36 HPAA·SOD: 보급 시 만재 상태로 다시 생성 (getFa36SpState)
        if (p.lswmSp) p.lswmSp = null;   // XFA-33B LSWM: 보급 시 2발 만재로 다시 생성 (getLswmState)
        if (p.ea36Sp) {                   // EA-36 IEWS·4AAM: 보급 시 IEWS 3회 · 4AAM 4발 만재로 다시 생성 (getEa36SpState)
          if (p.ewMode === 'IEWS') { p.ewMode = 'ESM'; p.jamT = 0; }
          p.ea36Sp = null;
        }
        if (p.hpmSp) p.hpmSp = null;      // XFA-33A HPM: 보급 시 2발 만재로 다시 생성 (getHpmState)
        p.hpmFlameoutT = 0; p.hpmCutSlots = [];
        if (W.mission === 4 && baseKind === 'CARRIER' && W.carrier && W.carrier.alive) {
          // 미션 5.5(핵폭격) 이륙 페이즈와 동일하게 캐터펄트 사출 위치로 이동 & 시점 리셋!
          // 여기서 바로 스로틀 올려 이륙하면 2단계 수리 없음 / 그대로 대기하면 기체 수리 진행
          const cp = W.carrier.pos;
          p.pos = [cp[0] - 18, 16 + p.ac.gearH, cp[2] - 165];
          p.vel = [0, 0, 0]; p.f = [0, 0, 1]; p.r = [1, 0, 0]; p.u = [0, 1, 0]; p.w = [0, 0, 0];
          p.thr = 0; p.brake = false; p.gear = true; p.onGround = true; p.cV1 = 0; p.cVr = 0;
          W.phase = 'TAKEOFF';
          if (typeof CAM !== 'undefined') CAM.init = false;
          call(W, '⚓ 보급 완료 — 캐터펄트 정렬! (즉시 이륙: 수리 없음 / 대기: 기체 수리)', '#7dff8a');
          msg(W, '무장·연료 보급 완료! 캐터펄트 이륙 위치로 이동했습니다. 바로 이륙하면 수리 없이 출격하며, 그대로 대기하면 2단계 기체 수리가 진행됩니다.', 5.5);
        }
        if (p.ac && p.ac.towedDecoy) {
          p.decoy = { active: false, t: 0, pos: p.pos.slice(), ent: null, ready: Array(p.ac.towedDecoy.charges || 2).fill(0), spec: p.ac.towedDecoy };
        }
        if (p.ravenCoreDetached && p.ac && p.ac.key === 'adf11f') {
          p.ravenCoreDetached = false;
          p.hasUav45 = !!_L.uav45;
          p.uavType = _L.uavType || null;
          p.hasTls = !!(p.ac.hasTls || _L.hasTls);
          if (p.hasTls && !p.tls) p.tls = { state: 'IDLE', timer: 0, cd: 0, aimDir: [0, 0, 1] };
          p.hasSdb = !!_L.sdb;
          p.hasAshm = !!_L.ashm;
          p.stealthLock = p.ac.stealthLock || 3800;
          p.hp = p.ac.hp;
          call(W, 'RAW-F WING UNIT RE-ATTACHED // ADF-11F RESTORED', '#38f2ff');
          if (W && W.isMultiplayer && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendRavenRedock === 'function') {
            window.MP_NET.sendRavenRedock();
          }
        }
        if (p.turret) { p.turret.ammo = p.turret.ammoMax; p.turret.reloadT = -1; }
        for (const w of (W.wingmen || [])) {
          if (w.alive) { w.st = Object.assign({}, w.baseSt || WINGMAN.stores); w.hp = w.hpMax || w.hp; w.wmDmg = 0; }
        }
      }
      const remRep = calcTotalRepairTime(p);
      if (remRep > 0.08) {
        call(W, 'STAGE 1 REARM COMPLETE — TAKE OFF OR HOLD FOR REPAIR!', '#7dff8a');
        msg(W, `1단계 보급 완료(무장·연료 완충)! 지금 바로 이륙하거나, 계속 정지해 기체 부위별 수리(+${remRep.toFixed(1)}s, 콕핏 제외)를 받을 수 있습니다`, 5.5);
      } else {
        call(W, 'REARM & REFUEL COMPLETE', '#7dff8a');
        msg(W, '보급 완료 - 연료·무장·기만체 보충 완료 (즉시 이륙 가능)', 4);
      }
    }
    return;
  }

  // [2단계: 계속 정지 유지 시 파손된 부위별 점진적 수리 (콕핏은 수리 불가!)]
  if (sys && repNeedT > 0.02) {
    sys.rearmDone = true;
    if (!sys.repairTotalT || sys.repairTotalT < repNeedT) sys.repairTotalT = repNeedT;
    sys.repairElapsedT = (sys.repairElapsedT || 0) + dt;
    const reviveRatio = (typeof SUBSYS_SPEC !== 'undefined' && SUBSYS_SPEC.repairReviveRatio != null) ? SUBSYS_SPEC.repairReviveRatio : 0.50;
    const isRavenAc = !!(p.ac && p.ac.key === 'adf11f');
    const repKeys = isRavenAc ? BASE_REPAIR_KEYS.concat(['cockpit']) : BASE_REPAIR_KEYS;
    if (hasEngineStateDamage(p)) {
      sys.engRepairT = (sys.engRepairT || 0) + dt;
      if (sys.engRepairT >= repairSecOf('engL') * timeMul) { repairEngineStates(p); sys.engRepairT = 0; }
    }
    for (const k of repKeys) {
      const pt = sys[k];
      if (!pt || pt.dmg <= 0) continue;
      const fullSec = repairSecOf(k) * timeMul;
      pt.dmg = Math.max(0, pt.dmg - (pt.max / Math.max(0.2, fullSec)) * dt);
      pt.ratio = clamp(pt.dmg / pt.max, 0, 1);
      pt.sev = subsysSeverity(pt.ratio);
      // 완파(dead) 부위는 0.1초 수리 꼼수를 막기 위해 손상률이 50% 미만으로 회복될 때 비로소 복구 해제
      if (pt.dead && pt.ratio < reviveRatio) pt.dead = false;
    }
    p.hp = Math.max(1, Math.round(p.ac.hp * (isRavenAc ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio))));
    if (calcTotalRepairTime(p) <= 0.02) {
      call(W, 'STAGE 2 AIRFRAME REPAIR COMPLETE!', '#5cf');
      msg(W, '기체 전 계통 정밀 수리 완료! (조종석 파일럿 부상은 수리 불가)', 4);
    }
  }
}

function aceBranch(W) {
  const n = W.alliesTotal; if (!n) return null;
  const lost = W.friendlyLost, r = lost / n, eps = 1e-9;
  if (lost === 0) return 'su57';
  if (r < ACE_BRANCH.su35Below - eps) return 'su35';
  if (r > ACE_BRANCH.f22Above + eps) return 'f22';
  return null;
}

function startCutscene(W, key) {
  const P = W.player, C = CUTSCENE, hv = V.norm([P.f[0], 0, P.f[2]]), hr = [hv[2], 0, -hv[0]];
  W.phase = 'CUTSCENE';

  if (key === 'su57') {
    // 카메라는 플레이어 측면에서 전방 지평선(ICBM 발사 지점)을 약간 올려다본다
    const camPos = V.add(V.madd(P.pos, hr, 650), [0, -120, 0]);
    const lookTarget = V.add(V.madd(camPos, hv, 2200), [0, 260, 0]);
    const cf = V.norm(V.sub(lookTarget, camPos)), cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    const icbmBase = V.madd(camPos, cf, 2400);
    icbmBase[1] = terrainH(icbmBase[0], icbmBase[2]) + 10;
    const lane = V.add(V.madd(camPos, cf, 340), [0, -18, 0]);
    W.cutscene = {
      key, mode: 'icbm', t: 0, hv, hr,
      cam: { pos: camPos, f: cf, r: cr, u: cu },
      lane, ac: null,
      icbm: { basePos: icbmBase.slice(), pos: icbmBase.slice(), velY: 20, trail: [] }
    };
  } else if (key === 'f22') {
    // F-22A의 시점: 플레이어 정후방(6시 방향, -hv)에서 플레이어의 꼬리를 추격하며 조준·발사하는 연출
    const f22Start = V.add(V.madd(P.pos, hv, -1650), [0, 85, 0]);
    const dirToP = V.norm(V.sub(P.pos, f22Start)); // 플레이어 진행 방향(+hv)과 동일 (후미 추격)
    const rF22 = V.norm(V.cross([0, 1, 0], dirToP)), uF22 = V.cross(dirToP, rF22);
    // 카메라는 F-22A의 바로 뒤쪽 위(어깨 너머 시점)에서 F-22A와 전방에서 날아가는 플레이어 기체의 후미를 함께 포착
    const camPos = V.add(V.madd(f22Start, dirToP, -36), V.add(V.mul(uF22, 7.5), V.mul(rF22, 4.5)));
    const cf = V.norm(V.sub(P.pos, camPos));
    const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    W.cutscene = {
      key, mode: 'f22pov', t: 0, hv, hr,
      f22Start, dirToP, rF22, uF22,
      cam: { pos: camPos, f: cf, r: cr, u: cu },
      ac: null, missiles: [], fired1: false, fired2: false
    };
  } else {
    // su35: 기존 연출 그대로 유지
    const camPos = V.add(V.madd(P.pos, hr, C.camDist), [0, C.camUp, 0]);
    const cf = V.norm(V.sub(P.pos, camPos)), cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    const lane = V.madd(camPos, cf, C.laneDist);
    W.cutscene = { key, mode: 'flyby', t: 0, hv, hr, cam: { pos: camPos, f: cf, r: cr, u: cu }, lane, ac: null };
  }
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'aceSpawn_' + key, true);
  stepCutscene(W, 0);
}

function startIcbmFailCutscene(W) {
  W.phase = 'CUTSCENE';
  const hqX = 0, hqZ = -12000, hqY = terrainH(hqX, hqZ);
  const hqPos = [hqX, hqY, hqZ];
  // 측면(서쪽 2.2km 거리, 고도 +260m)에서 아군 사령부 단지와 상공을 바라보는 망원 카메라
  const camPos = [hqX - 2200, hqY + 260, hqZ - 180];
  const lookAt = [hqX, hqY + 320, hqZ];
  const cf = V.norm(V.sub(lookAt, camPos)), cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);

  // 아군 사령부 건물 단지 데이터
  const hqBldgs = [
    { x: hqX, z: hqZ, hw: 45, h: 52, hd: 35, col: [115, 130, 142] },
    { x: hqX - 130, z: hqZ + 90, hw: 32, h: 36, hd: 28, col: [100, 115, 125] },
    { x: hqX + 140, z: hqZ - 80, hw: 36, h: 42, hd: 30, col: [105, 120, 132] },
    { x: hqX - 90, z: hqZ - 150, hw: 28, h: 28, hd: 26, col: [95, 110, 120] },
    { x: hqX + 110, z: hqZ + 160, hw: 30, h: 32, hd: 26, col: [95, 110, 120] },
    { x: hqX - 240, z: hqZ - 20, hw: 25, h: 24, hd: 40, col: [88, 102, 112] },
    { x: hqX + 250, z: hqZ + 40, hw: 25, h: 26, hd: 40, col: [88, 102, 112] },
  ];

  const startPos = [hqX - 520, hqY + 2350, hqZ + 420];
  const travelT = 2.8;
  const vel = [(hqPos[0] - startPos[0]) / travelT, (hqPos[1] - startPos[1]) / travelT, (hqPos[2] - startPos[2]) / travelT];

  W.cutscene = {
    key: 'su57', mode: 'icbm_fail', t: 0, dur: 8.6,
    hqPos, hqBldgs,
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    reentry: { pos: startPos, vel, trail: [startPos.slice()], impacted: false },
    flash: 0,
  };
}

function pushCutsceneRadio(W, speaker, text, dur, replaceCurrent) {
  if (!W || typeof SCENARIO === 'undefined') return;
  const realSpk = typeof formatLineText === 'function' ? formatLineText(speaker, W) : speaker;
  const m = typeof speakerMeta === 'function' ? speakerMeta(realSpk) : { name: realSpk, role: '', col: '#7dff8a' };
  const msgTxt = typeof formatLineText === 'function' ? formatLineText(text, W) : text;
  const d = dur || clamp(2.4 + msgTxt.length * 0.05, 2.5, 4.8);
  const entry = { speaker: m.name, role: m.role, col: m.col, text: msgTxt, dur: d, maxDur: d };
  if (!W.radioQueue) W.radioQueue = [];
  if (replaceCurrent) {
    W.radioQueue.length = 0;
    W.radioCur = entry;
  } else {
    W.radioQueue.push(entry);
  }
}

function stepCutscene(W, dt) {
  stepCamShake(W, dt);
  const cs = W.cutscene, C = CUTSCENE;
  if (cs.mode === 'x40_intro') return stepX40Cutscene(W, dt);
  if (cs.mode === 'aas_intro') return stepAasIntroCutscene(W, dt);
  if (cs.mode === 'squad_reinforce') return stepSquadReinforceCutscene(W, dt);
  if (cs.mode === 'm6_grand_formation') return stepM6GrandFormationCutscene(W, dt);
  if (cs.mode === 'sub_surface_intro') return stepSubSurfaceCutscene(W, dt);
  if (cs.mode === 'sub_cannon_intro') return stepSubCannonCutscene(W, dt);
  if (cs.mode === 'xanxus_intro') return stepXanxusIntroCutscene(W, dt);
  if (cs.mode === 'm9_stauros_intro') return stepM9StaurosCutscene(W, dt);
  if (cs.mode === 'm9_w2_trench') return stepM9W2TrenchCutscene(W, dt);
  if (cs.mode === 'stonehenge_intro') return stepStonehengeIntroCutscene(W, dt);
  if (cs.mode === 'aquila_victory_break') return stepAquilaVictoryBreakCutscene(W, dt);
  if (cs.mode === 'adfx02_intro') return stepAdfx02IntroCutscene(W, dt);
  if (cs.mode === 'v4_launch') return stepV4LaunchCutscene(W, dt);
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);

  if (cs.mode === 'icbm_fail') {
    for (const f of W.fx) f.t += dt;
    W.fx = W.fx.filter((f) => f.t < 3.5);
    cs.flash = Math.max(0, (cs.flash || 0) - dt * 0.75);

    const rv = cs.reentry;
    if (!rv.impacted) {
      rv.pos = V.madd(rv.pos, rv.vel, dt);
      rv.trail.push(rv.pos.slice());
      if (rv.trail.length > 80) rv.trail.shift();

      // 낙하하는 탄두에서 사령부로 시선이 자연스럽게 내려오도록 카메라 패닝
      const lookY = Math.max(cs.hqPos[1] + 90, rv.pos[1] * 0.45 + cs.hqPos[1] * 0.55);
      const cf = V.norm(V.sub([cs.hqPos[0], lookY, cs.hqPos[2]], cs.cam.pos));
      const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
      cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;

      if (rv.pos[1] <= cs.hqPos[1] + 15) {
        rv.impacted = true;
        rv.pos = cs.hqPos.slice();
        cs.flash = 1.35;
        W.flash = 1.5;
        W.nukeWave = { pos: cs.hqPos.slice(), r: 90, maxR: 9000, lethalR: 5000, spd: 920, t: 0, hitPlayer: true };
        for (let i = 0; i < 12; i++) {
          W.fx.push({
            type: 'boom',
            pos: [cs.hqPos[0] + rsym(320), cs.hqPos[1] + i * 75, cs.hqPos[2] + rsym(320)],
            t: 0, big: true
          });
        }
      }
    } else if (W.nukeWave) {
      W.nukeWave.t += dt;
      W.nukeWave.r += W.nukeWave.spd * dt;
      // 충격파에 의해 카메라 미세 진동(Camera Shake)
      const shk = Math.max(0, 1 - W.nukeWave.t / 3.5) * 18;
      const lookTarget = [cs.hqPos[0] + rsym(shk), cs.hqPos[1] + 220 + W.nukeWave.t * 65 + rsym(shk), cs.hqPos[2] + rsym(shk)];
      const cf = V.norm(V.sub(lookTarget, cs.cam.pos));
      const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
      cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;
    }

    if (cs.t >= (cs.dur || 8.6)) {
      W.cutscene = null;
      W.nukeWave = null;
      W.over = 'FAIL';
      W.deathCause = '시간 초과 (2분 30초 경과): R-36 ICBM 대기권 재진입으로 아군 아시아 사령부 핵 피격';
    }
    return;
  }

  if (cs.mode === 'icbm') {
    // 1) 배경에서 솟아오르는 ICBM 업데이트 (가속 상승 + 굵은 연기 기둥)
    const ic = cs.icbm;
    ic.velY = Math.min(420, ic.velY + 85 * dt);
    ic.pos[1] += ic.velY * dt;
    if (((cs.t * 25) | 0) !== (((cs.t - dt) * 25) | 0)) {
      ic.trail.push(ic.pos.slice());
      if (ic.trail.length > 90) ic.trail.shift();
    }
    // 카메라가 서서히 위로 틸트하며 상승하는 ICBM과 전면의 Su-57을 드라마틱하게 포착
    const lookTarget = [ic.pos[0], ic.basePos[1] + Math.min(520, (ic.pos[1] - ic.basePos[1]) * 0.48 + 140), ic.pos[2]];
    const cf = V.norm(V.sub(lookTarget, cs.cam.pos)), cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;
    cs.lane = V.add(V.madd(cs.cam.pos, cf, 330), [0, -12, 0]);

    // 2) 그 앞(전경)을 가로질러 등장하는 Su-57 (t = 1.3s부터 통과)
    const passStart = 1.3, s0 = -300, spd = 310;
    const s = s0 + spd * (cs.t - passStart);
    if (cs.t >= passStart && s < -s0 + 240) {
      const flyDir = V.norm(V.add(V.mul(cs.cam.r, 0.96), [0, 0.14, 0]));
      let r = V.norm(V.cross([0, 1, 0], flyDir)), u = V.cross(flyDir, r);
      r = rotV(r, flyDir, -32 * D2R); u = rotV(u, flyDir, -32 * D2R);
      const pos = V.madd(cs.lane, cs.cam.r, s * 0.85), tr = cs.ac ? cs.ac.trail : [];
      tr.push(pos.slice()); if (tr.length > 20) tr.shift();
      cs.ac = { kind: 'ace', ace: cs.key, pos, f: flyDir, r, u, vel: V.mul(flyDir, spd), ab: true, trail: tr };
    } else if (cs.ac && s >= -s0 + 240) {
      cs.ac = null;
    }
  } else if (cs.mode === 'f22pov') {
    // F-22A가 플레이어를 향해 전진하며 그 화면(어깨 너머/HUD 시점)에서 미사일을 발사하는 연출
    const f22Spd = 105;
    const f22Pos = V.madd(cs.f22Start, cs.dirToP, f22Spd * cs.t);
    const f = cs.dirToP, r = cs.rF22, u = cs.uF22;
    const tr = cs.ac ? cs.ac.trail : [];
    if (((cs.t * 20) | 0) !== (((cs.t - dt) * 20) | 0)) {
      tr.push(f22Pos.slice()); if (tr.length > 16) tr.shift();
    }
    cs.ac = { kind: 'ace', ace: 'f22', pos: f22Pos, f, r, u, vel: V.mul(f, 290), ab: true, trail: tr };

    // 카메라도 F-22A의 뒤쪽 상단을 따라가며 F-22A의 기수와 정면의 플레이어 타겟 박스를 함께 비춘다
    const camPos = V.add(V.madd(f22Pos, f, -32), V.add(V.mul(u, 6.2), V.mul(r, 3.8)));
    const cf = V.norm(V.sub(W.player.pos, camPos)), cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    cs.cam = { pos: camPos, f: cf, r: cr, u: cu };

    // t = 3.0s에 1발, t = 4.4s에 2발째 미사일을 F-22A 내부 무장창에서 플레이어 방향으로 발사하되,
    // 컷신 도중 정지해 있는 플레이어 기체를 뚫고 지나가지 않도록 육박 거리(후방 160m)에서 감속·제한한다.
    if (cs.t >= 3.0 && !cs.fired1) {
      cs.fired1 = true;
      const mPos = V.add(V.madd(f22Pos, u, -1.6), V.mul(r, -1.2));
      cs.missiles.push({ pos: mPos, vel: V.mul(f, 220), minKeep: 165, trail: [mPos.slice()] });
    }
    if (cs.t >= 4.4 && !cs.fired2) {
      cs.fired2 = true;
      const mPos = V.add(V.madd(f22Pos, u, -1.6), V.mul(r, 1.2));
      cs.missiles.push({ pos: mPos, vel: V.mul(f, 230), minKeep: 230, trail: [mPos.slice()] });
    }
    for (const m of cs.missiles) {
      const toP = V.sub(W.player.pos, m.pos);
      const distAlong = V.dot(toP, f);
      const keep = m.minKeep || 170;
      if (distAlong > keep) {
        const stepD = Math.min(V.len(m.vel) * dt, (distAlong - keep) * 0.45);
        const dirToTarget = V.norm(V.sub(V.madd(W.player.pos, f, -keep), m.pos));
        m.pos = V.madd(m.pos, dirToTarget, stepD);
        m.vel = V.mul(dirToTarget, Math.min(340, V.len(m.vel) + 60 * dt));
      }
      m.trail.push(m.pos.slice());
      if (m.trail.length > 35) m.trail.shift();
    }
  } else {
    // su35: 기존 측면 통과 연출
    const s = C.s0 + C.speed * (cs.t - C.passStart);
    if (cs.t >= C.passStart && s < -C.s0 + 200) {
      const f = V.norm(V.add(V.mul(cs.hv, Math.cos(5 * D2R)), [0, Math.sin(5 * D2R), 0]));
      let r = V.norm(V.cross([0, 1, 0], f)), u = V.cross(f, r);
      r = rotV(r, f, -28 * D2R); u = rotV(u, f, -28 * D2R);   // 살짝 뱅크를 건 채 통과
      const pos = V.madd(cs.lane, cs.hv, s), tr = cs.ac ? cs.ac.trail : [];
      tr.push(pos.slice()); if (tr.length > 16) tr.shift();
      cs.ac = { kind: 'ace', ace: cs.key, pos, f, r, u, vel: V.mul(f, C.speed), ab: true, trail: tr };
    } else if (cs.ac && s >= -C.s0 + 200) cs.ac = null;
  }

  if (cs.t >= C.dur) endCutscene(W);
}

function endCutscene(W) {
  const P = W.player, key = W.cutscene.key, A = ACES[key], hv = W.cutscene.hv;
  const fromRear = key === 'f22';
  const sign = fromRear ? -1 : 1;
  const spDist = fromRear ? 6200 : CUTSCENE.spawnDist;
  const x = P.pos[0] + hv[0] * sign * spDist, z = P.pos[2] + hv[2] * sign * spDist;
  const pos = [x, Math.max(P.pos[1] + (fromRear ? 250 : 0), terrainH(x, z) + 1200), z];
  const fwd = fromRear ? hv.slice() : V.mul(hv, -1);
  const e = mkEscort('16', pos, 0, fwd);
  e.ace = key; e.code = A.code; e.callsign = A.callsign; e.hfwd = fwd; e.hside = [-fwd[2], 0, fwd[0]]; e.hunt = true;
  e.hp = e.hpMax = A.hp; e.gLimit = A.gLimit; e.gMax = Math.min(A.aiG, A.gLimit); e.radarImmune = !!A.radarImmune; e.stealthLock = A.stealthLock || 0; e.dircm = (key === 'su57');
  Object.assign(e.st, ACE_STORES);   // 공통 무장 (중거리 x4, 단거리 x2)
  const am = { su57: ['r74', 'r77m'], su35: ['r73', 'r77m'], f22: ['aim9', 'aim120d'], f35c: ['aim9', 'aim120d'] }[key];
  if (am) { e.slot1 = am[0]; e.slot2 = am[1]; }
  W.escorts.push(e);

  // F-22A는 컷신에서 후미(6시)에서 발사한 미사일이 실제로 플레이어 후방에서 날아오도록 연동 ("스트레이, 조심해! 미사일이다!")
  if (key === 'f22' && P.alive) {
    e.rad.state = 'STT';
    const m = launch(W, e, 'aim120', P);
    m.pos = V.madd(P.pos, hv, -3600);
    m.pos[1] = P.pos[1] + 140;
    m.vel = V.mul(hv, 680);
    m.pit = true; m.radiating = true;
  }

  W.cutscene = null; W.phase = 'ACE'; W.aceKey = key;
  if (key === 'su57') {
    W.icbmTimer = MISSION4.su57TimeLimit || 150;
    call(W, 'R-36 ICBM RE-ENTRY: T-02:30', '#ff3a3a');
    msg(W, `${A.callsign} 접근 — R-36 ICBM 대기권 재진입(2분 30초) 전에 Su-57을 격추하여 데이터링크를 차단하라!`, 7);
// 기존 endCutscene 하단의 else 블록을 아래 코드로 교체하세요.
  } else {
    // Su-35S / F-22A 에이스전: 남쪽 z = -10300 라인에 아군 대공포대(AAG) 13문 광역 배치
    const escZ = MISSION4.aceEscapeZ != null ? MISSION4.aceEscapeZ : (MISSION4.entryDist - 300 - 15000);
    for (let k = -6; k <= 6; k++) {
      const ax = k * 240, az = escZ - (Math.abs(k) % 3) * 90;
      const aag = mkAc('aag', [ax, terrainH(ax, az) + 2, az], [0, 0, 1], {
        side: 0, hp: 500, hpMax: 500, radius: 10, friendly: true, isFriendlyAA: true, gunAcc: rnd()
      });
      aag.vel = [0, 0, 0];
      W.allies.push(aag);
    }
    msg(W, `${A.callsign} ${fromRear ? '후방 6시에서 추격 개시' : '정면 접근'} — 격추하거나 남쪽 15km 아군 대공포대 라인까지 도주하면 클리어(단, 도주 시 기체 해금 제외)`, 7);
  }
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'aceSpawn_' + key, true);
  // 협곡 돌파·아군오사율 조건 충족 후 에이스전 돌입 시: 등장 에이스를 고정하고 HP·탄약 100% 보급형 영구 체크포인트 저장!
  if (typeof saveCheckpoint === 'function') {
    const acLabel = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[key] && AIRCRAFT[key].name) ? AIRCRAFT[key].name : A.code;
    saveCheckpoint(W, `에이스 결전: ${A.callsign} (${acLabel})`, { resupplyOnLoad: true, persistent: true });
  }
}

function toggleGear(W) {
  const p = W.player;
  if (!p.gear && V.len(p.vel) * 1.944 >= 300) { msg(W, 'GEAR 불가: 300kt 이상', 2); return; } // 전개 속도 제한
  if (p.gear && p.onGround) { msg(W, 'GEAR 올림 불가: 접지 중', 1.5); return; } // 지상에서는 기어를 올릴 수 없음(바퀴에 중량이 걸린 상태)
  p.gear = !p.gear; msg(W, p.gear ? 'GEAR DOWN' : 'GEAR UP', 1.5); }

function toggleTvc(W) {
  const p = W.player;
  if (p && p.ac && p.ac.hasViff) {
    const angles = p.ac.viffAngles || [0, 45, 90];
    const nextIdx = ((p.viffIdx || 0) + 1) % angles.length;
    const nextTarget = angles[nextIdx];
    const spdKt = V.len(p.vel) * 1.94384;
    const maxKt = (typeof p.ac.viffMaxKt === 'number') ? p.ac.viffMaxKt : null;
    if (maxKt != null && nextTarget > 0 && spdKt > maxKt) {
      p.viffIdx = 0;
      p.viffTarget = 0;
      p.viffLockoutT = 2.6;
      if (typeof beep === 'function') beep(260, 0.15, 0.05);
      call(W, `STOVL LOCKOUT — ${Math.round(spdKt)}KT > ${maxKt}KT`, '#ff6a4a');
      msg(W, `STOVL 고속 인터록: ${maxKt}kt 초과(${Math.round(spdKt)}kt) 시 리프트 팬·3BSM 노즐 편향이 차단됩니다 (${maxKt}kt 이하 감속 필요)`, 3.4);
      return;
    }
    p.viffIdx = nextIdx;
    p.viffTarget = nextTarget;
    const mKg = massKg(p), wtN = mKg * G0;
    const maxV = (p.ac.stovlMaxN || p.ac.wetN) * Math.sin(Math.min(90, p.viffTarget) * D2R);
    const twPct = Math.round((maxV / Math.max(1, wtN)) * 100);
    const isHarrierViff = p.ac.viffMode === 'COMBAT_VIFF';
    const nozLabel = isHarrierViff ? '페가수스 4노즐' : '3BSM 노즐 & 리프트 팬';
    if (p.viffTarget === 0) {
      call(W, 'NOZZLE 0° — CRUISE MODE', '#7dff8a');
      msg(W, `${nozLabel} 0° (순항 모드) 복귀 중 — 전방 추력 100% 전환`, 2.8);
    } else if (p.viffTarget <= 50) {
      call(W, isHarrierViff ? `VIFF ${p.viffTarget}° — STOL & TURN` : `STOVL ${p.viffTarget}° — STOL MODE`, '#55d8ff');
      msg(W, isHarrierViff
        ? `${nozLabel} ${p.viffTarget}° 전개 중 (STOL 단거리 이착륙 & 선회 보조 / 수직 추중비 ${twPct}%)`
        : `${nozLabel} ${p.viffTarget}° 전환 중 (200kt 이하 STOL 단거리 이착륙 모드 / 수직 추중비 ${twPct}%)`, 3.2);
    } else if (p.viffTarget > 90) {
      call(W, `VIFF ${p.viffTarget}° — REVERSE BRAKING!`, '#ff7b54');
      msg(W, `${nozLabel} ${p.viffTarget}° 전방 역추력 브레이킹 전개! 공중 급감속으로 후방 추격기 오버슈트를 유도합니다!`, 3.6);
    } else {
      const canVtol = maxV > wtN * 1.01;
      // 저속(180kt 미만)에서 VTOL 90° 전개 시 현재 중량을 딱 호버링시킬 스로틀로 자동 맞춤 (중량 초과 시 MIL 100%)
      let autoThrTxt = '';
      if (spdKt < 180) {
        const altFacNow = Math.pow(dens(p.pos[1]) / 1.225, 0.7);
        const milMaxN = Math.max(p.ac.stovlMaxN || 0, p.ac.dryN || 0) * altFacNow * Math.sin(Math.min(90, p.viffTarget) * D2R);
        const reqFrac = wtN / Math.max(1, milMaxN);
        const hoverThr = reqFrac >= 1.0 ? 1.0 : clamp((reqFrac - 0.08) / 0.92, 0.15, 1.0);
        p.thr = hoverThr;
        p._syncThr = hoverThr;
        autoThrTxt = reqFrac >= 1.0 ? ' · 스로틀 MIL 100% 자동 설정' : ` · 호버 스로틀 ${Math.round(hoverThr * 100)}% 자동 맞춤`;
      }
      call(W, isHarrierViff
        ? `VIFF ${p.viffTarget}° — COMBAT & VTOL (T/W ${twPct}%)`
        : `STOVL ${p.viffTarget}° — VTOL MODE (T/W ${twPct}%)`, canVtol ? '#ffd24a' : '#ff9a3c');
      msg(W, canVtol
        ? `${nozLabel} ${p.viffTarget}° 전환 중! (수직 추중비 ${twPct}%${autoThrTxt} — 이후 스로틀 조절로 수직 상승/강하)`
        : `${nozLabel} ${p.viffTarget}° 전환 중! (중무장 수직 추중비 ${twPct}% < 100%${autoThrTxt} — 제자리 VTOL은 무장 경량화 필요)`, 3.8);
    }
    return;
  }
  if (p && p.hasIepws && typeof toggleIepws === 'function') {
    toggleIepws(W);
    return;
  }
  if (p && p.ac && p.ac.hasAoaLimiter) {
    if (p.onGround) { msg(W, 'AOA 리미터: 이륙 후 공중에서만 사용할 수 있습니다', 1.5); return; }
    if (p.aoaLimActive) {
      p.aoaLimActive = false;
      const mult = (typeof AOA_LIMITER_SPEC !== 'undefined' ? AOA_LIMITER_SPEC.cdMultiplier : 20);
      p.aoaLimCd = Math.max(0.5, (p.aoaLimUsedT || 0) * mult);
      const used = (p.aoaLimUsedT || 0).toFixed(1);
      p.aoaLimUsedT = 0;
      call(W, `AOA LIMITER OFF (COOL ${p.aoaLimCd.toFixed(0)}s)`, '#8cf');
      msg(W, `AOA 리미터 해제 — 사용 시간 ${used}s × ${mult} = ${p.aoaLimCd.toFixed(1)}초 냉각 쿨다운 적용`, 3);
      return;
    }
    if (p.aoaLimCd > 0) {
      msg(W, `AOA 리미터 냉각 중입니다 (${p.aoaLimCd.toFixed(1)}s 남음 — 사용시간×20 쿨다운)`, 1.5);
      return;
    }
    p.aoaLimActive = true;
    p.aoaLimUsedT = 0;
    call(W, 'AOA LIMITER ENGAGED (20G / MSL -50%)', '#ff9a3c');
    msg(W, 'AOA 리미터 가동! (무피해 20G 급기동 · 날 추적 중인 미사일 유도력 50% 반감 & 회피각 표시 — X키로 해제 시 사용시간×20 쿨다운)', 3.5);
    return;
  }
  if (!p.ac.tvc) { msg(W, 'TVC / AOA 리미터 없음', 1.5); return; }
  p.tvcToggle = !p.tvcToggle; msg(W, p.tvcToggle ? 'TVC ON (X로 해제)' : 'TVC OFF', 1.5);
}

function toggleAb(W) {
  const p = W.player; if (!p || !p.alive) return;
  if (p.ac && !hasAfterburnerAc(p.ac)) { msg(W, '애프터버너 미장착 기체입니다', 2); return; }
  if (p.abToggle) {
    p.abToggle = false;
    call(W, 'AFTERBURNER OFF (MIL POWER)', '#8cf');
    msg(W, '애프터버너 OFF - 최대 100% 밀파워(드라이 추력) 모드로 전환합니다' + (p.ac.supercruise ? ' [슈퍼크루징 가능 기체]' : ''), 2.5);
    return;
  }
  if (p.thr < 0.5 - 1e-6) {
    msg(W, `애프터버너 가동 불가: 스로틀 50% 이상에서만 점화할 수 있습니다 (현재 ${(p.thr * 100).toFixed(0)}%)`, 2);
    return;
  }
  if (p.fuel <= 0) {
    msg(W, '애프터버너 가동 불가: 연료 소진', 1.5);
    return;
  }
  const sys = p.subsys;
  const singleEng = typeof isSingleEngineAc === 'function' && isSingleEngineAc(p.ac, p);
  const abLim = (typeof SUBSYS_SPEC !== 'undefined' && SUBSYS_SPEC.abBlockRatio != null) ? SUBSYS_SPEC.abBlockRatio : 0.60;
  const canL = !sys || (!sys.engL.dead && sys.engL.ratio < abLim);
  const canR = singleEng ? canL : (!sys || (!sys.engR.dead && sys.engR.ratio < abLim));
  if (!canL && !canR) {
    call(W, 'AFTERBURNER FAIL — ENGINE DAMAGED', '#ff5533');
    msg(W, singleEng
      ? '애프터버너 점화 불가: 단발 엔진이 60% 이상 손상되었습니다'
      : '애프터버너 점화 불가: 좌·우 엔진 모두 60% 이상 손상되었습니다', 2.2);
    return;
  }
  p.abToggle = true;
  if (!singleEng && (canL !== canR)) {
    const sideLabel = canL ? 'L-ENG ONLY' : 'R-ENG ONLY';
    const sideKr = canL ? '좌측 엔진 단독' : '우측 엔진 단독';
    call(W, `AFTERBURNER ON (${sideLabel})`, '#ff9a3c');
    msg(W, `편측 애프터버너 ON (${sideKr} 점화 — 비대칭 추력 요잉 주의!)`, 2.8);
  } else {
    call(W, 'AFTERBURNER ON', '#fa4');
    msg(W, `애프터버너 ON (연료 소모 ${p.ac.abMul}배 급증 / 추력 극대화 - 스로틀 50% 미만 시 자동 해제)`, 2.5);
  }
}

function toggleFcs(W) {
  const p = W.player;
  if (!p.fcs && p.subsys && p.subsys.computer && p.subsys.computer.dead) {
    call(W, 'FCS OFFLINE — COMPUTER DESTROYED', '#ff3355');
    msg(W, '비행·무장 제어 컴퓨터(FCS)가 완파되어 FCS를 재활성화할 수 없습니다 (기지 수리 필요)', 2.8);
    return;
  }
  p.fcs = !p.fcs;
  const rss = typeof RSS_PROFILE !== 'undefined' && RSS_PROFILE[p.ac.key];
  if (p.fcs) {
    msg(W, `FCS ON (FBW 자동 안정화 및 G리밋 ${p.ac.fcsG}G 활성화)`, 2.5);
  } else if (rss) {
    call(W, 'FBW OVERRIDE - UNSTABLE', '#fa4');
    msg(W, 'FCS OFF - 순간 급선회 증폭 / 기수 자동 발산 주의!', 3.5);
  } else {
    msg(W, 'FCS OFF - G리밋 해제, 과G 시 구조 손상 주의!', 3);
  }
}

// ============================================================================
// 통합 탄도 물리 엔진 (중력 + 고도별 대기밀도·마하 조파항력 기반 공력 감속 + 탄도 리드 솔버)
// - 모든 기총탄(7.62~30mm), 대공포/CIWS, AC-130 40/105mm, 지상/해상 주포(40~406mm), 무유도 로켓, 레일건탄에 일괄 적용
// - 펄스 레이저(PLSL) 등 광학/에너지 병기는 자동 제외
// ============================================================================
function ballisticMachCdMul(mach) {
  if (mach < 0.85) return 0.78;
  if (mach < 1.05) return 0.78 + ((mach - 0.85) / 0.20) * 0.54; // 천음속 조파항력 급상승 (0.78 -> 1.32)
  if (mach < 2.0) return 1.32 - ((mach - 1.05) / 0.95) * 0.28;  // 저초음속 완만 감소 (1.32 -> 1.04)
  return Math.max(0.82, 1.04 - (mach - 2.0) * 0.06);
}

function getBallisticDragCoeff(proj) {
  if (!proj || proj.isPlsl || proj.isPulseLaser || proj.noDrag) return 0;
  if (typeof proj.dragK === 'number' && Number.isFinite(proj.dragK)) return Math.max(0, proj.dragK);

  // 구경(mm) 추론: 명시값 -> AC-130 포탄 -> CIWS -> 로켓 -> 기본 20mm
  let cal = proj.caliberMm;
  if (cal == null) {
    if (proj.isAc130Shell === '105mm') cal = 105;
    else if (proj.isAc130Shell === '40mm') cal = 40;
    else if (proj.isCiws) cal = 20;
    else if (proj.kind === 'rocket') cal = 122;
    else cal = 20;
  }

  // 구경별 표준 탄도 항력 파라미터 kBase = 0.5 * Cd0 * A / m (m^2/kg)
  let kBase;
  if (cal <= 9) kBase = 0.00076;          // 7.62mm 소구경 기관총
  else if (cal <= 15) kBase = 0.00044;    // 12.7mm / 14.5mm 중기관총
  else if (cal <= 21) kBase = 0.00038;    // 20mm 발칸 / CIWS
  else if (cal <= 26) kBase = 0.00031;    // 23mm GSh-23 / 25mm GAU-12·22
  else if (cal <= 32) kBase = 0.00024;    // 27mm BK-27 / 30mm GAU-8·GSh-30
  else if (cal <= 45) kBase = 0.00016;    // 40mm 보포스 / IFV 기관포
  else if (cal <= 80) kBase = 0.000092;   // 76mm 오토매틱 / 양용포
  else if (cal <= 110) kBase = 0.000064;  // 84mm 무반동포 / 105mm 곡사포
  else if (cal <= 135) kBase = 0.000046;  // 120mm 전차포 / 127mm 함포
  else if (cal <= 500) kBase = 0.000018;  // 406mm 전함 주포
  else kBase = 0.000008;                  // 1200mm 스톤헨지 초고속 탄자

  // 탄종별 공력 보정: 열화우라늄/APFSDS 관통자는 항력 감소, 핀 로켓·무반동포는 항력 증가
  const ammoTag = proj.ammoId || proj.ammoMode;
  if (proj.isDu || ammoTag === 'AP' || proj.roundCode === 'API-DU' || (proj.armorPen != null && proj.armorPen >= 1.25 && proj.kind === 'shell')) {
    kBase *= 0.65;
  }
  if (proj.kind === 'rocket') kBase *= 1.85;
  else if (ammoTag === 'RECOILLESS') kBase *= 1.45;
  return kBase;
}

function stepBallisticVelocity(vel, pos, proj, dt, windVec) {
  if (!vel || !pos || dt <= 0) return;
  if (proj && (proj.isPlsl || proj.isPulseLaser)) return;

  const alt = Math.max(0, pos[1] || 0);
  const rho = (typeof dens === 'function') ? dens(alt) : 1.225;
  const aSpd = (typeof soundSpd === 'function') ? soundSpd(alt) : 340;
  const kBase = getBallisticDragCoeff(proj);

  if (kBase > 0) {
    const wx = (windVec && windVec[0]) || 0;
    const wy = (windVec && windVec[1]) || 0;
    const wz = (windVec && windVec[2]) || 0;
    const rvx = vel[0] - wx;
    const rvy = vel[1] - wy;
    const rvz = vel[2] - wz;
    const vAir = Math.hypot(rvx, rvy, rvz);
    if (vAir > 1e-3) {
      const mach = vAir / Math.max(240, aSpd);
      const kEff = kBase * rho * ballisticMachCdMul(mach);
      // 준암시적(semi-implicit) 감속 적분: 어떤 탄속·dt에서도 수치 발산/역전 없음
      const keep = 1 / (1 + kEff * vAir * dt);
      vel[0] = wx + rvx * keep;
      vel[1] = wy + rvy * keep;
      vel[2] = wz + rvz * keep;
    }
  }

  if (!proj || !proj.noGravity) {
    vel[1] -= G0 * dt;
  }
}

// 중력 + 항력 + 풍속 + 발사체 이동속도를 모두 반영한 반복 사격법(Shooting Method) 탄도 리드 솔버
function solveBallisticIntercept(shooterPos, shooterVel, targetPos, targetVel, muzzleSpd, projOpts, windVec) {
  if (!shooterPos || !targetPos) return null;
  const v0 = Math.max(60, muzzleSpd || 1000);
  const sv = shooterVel || [0, 0, 0];
  const tv = targetVel || [0, 0, 0];
  const dist0 = V.dist(shooterPos, targetPos);
  if (dist0 < 5) {
    const d0 = V.norm(V.sub(targetPos, shooterPos));
    return { dir: d0, aimPoint: targetPos.slice(), tof: 0.02, dropM: 0, impactSpd: v0, dist: dist0 };
  }

  const isEnergy = !!(projOpts && (projOpts.isPlsl || projOpts.isPulseLaser));
  if (isEnergy) {
    const rel = V.sub(targetPos, shooterPos);
    let t = dist0 / v0;
    let aim = rel;
    for (let i = 0; i < 4; i++) {
      aim = [rel[0] + tv[0] * t, rel[1] + tv[1] * t, rel[2] + tv[2] * t];
      t = V.len(aim) / v0;
    }
    const dir = V.norm(aim);
    return { dir, aimPoint: V.madd(shooterPos, dir, dist0), tof: t, dropM: 0, impactSpd: v0, dist: dist0 };
  }

  const rho0 = (typeof dens === 'function') ? dens(Math.max(0, shooterPos[1] || 0)) : 1.225;
  const k0 = getBallisticDragCoeff(projOpts) * rho0;
  let t = (k0 * dist0 > 0.005)
    ? Math.min(24, (Math.exp(Math.min(3.2, k0 * dist0)) - 1) / Math.max(1e-6, k0 * v0))
    : (dist0 / v0);
  t = clamp(t, 0.02, 24);

  let aimPos = [
    targetPos[0] + (tv[0] - sv[0]) * t,
    targetPos[1] + (tv[1] - sv[1]) * t + 0.5 * G0 * t * t,
    targetPos[2] + (tv[2] - sv[2]) * t,
  ];
  let simSpd = v0;
  let simDrop = 0.5 * G0 * t * t;

  for (let iter = 0; iter < 5; iter++) {
    const aimDir = V.norm(V.sub(aimPos, shooterPos));
    const p = [shooterPos[0], shooterPos[1], shooterPos[2]];
    const v = [sv[0] + aimDir[0] * v0, sv[1] + aimDir[1] * v0, sv[2] + aimDir[2] * v0];
    const subN = clamp(Math.ceil(t * 10), 8, 28);
    const h = t / subN;
    for (let s = 0; s < subN; s++) {
      const vx0 = v[0], vy0 = v[1], vz0 = v[2];
      stepBallisticVelocity(v, p, projOpts, h, windVec);
      p[0] += 0.5 * (vx0 + v[0]) * h;
      p[1] += 0.5 * (vy0 + v[1]) * h;
      p[2] += 0.5 * (vz0 + v[2]) * h;
    }
    simSpd = Math.hypot(v[0], v[1], v[2]);
    const straightY = shooterPos[1] + (sv[1] + aimDir[1] * v0) * t;
    simDrop = Math.max(0, straightY - p[1]);

    const tgtFut = [targetPos[0] + tv[0] * t, targetPos[1] + tv[1] * t, targetPos[2] + tv[2] * t];
    const err = [tgtFut[0] - p[0], tgtFut[1] - p[1], tgtFut[2] - p[2]];
    const radErr = err[0] * aimDir[0] + err[1] * aimDir[1] + err[2] * aimDir[2];
    const latX = err[0] - aimDir[0] * radErr;
    const latY = err[1] - aimDir[1] * radErr;
    const latZ = err[2] - aimDir[2] * radErr;
    const aimDist = Math.max(10, V.dist(aimPos, shooterPos));
    const simDist = Math.max(10, V.dist(p, shooterPos));
    const latGain = clamp(aimDist / simDist, 0.7, 1.45);
    const dtAdj = radErr / Math.max(85, simSpd);
    t = clamp(t + dtAdj, 0.02, 26);
    aimPos[0] += latX * latGain + (tv[0] - sv[0]) * dtAdj;
    aimPos[1] += latY * latGain + (tv[1] - sv[1]) * dtAdj + G0 * t * dtAdj;
    aimPos[2] += latZ * latGain + (tv[2] - sv[2]) * dtAdj;
  }

  const finalDir = V.norm(V.sub(aimPos, shooterPos));
  return {
    dir: finalDir,
    aimPoint: V.madd(shooterPos, finalDir, dist0),
    tof: t,
    dropM: simDrop,
    impactSpd: simSpd,
    dist: dist0,
  };
}

