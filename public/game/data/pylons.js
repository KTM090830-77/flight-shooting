// [data/pylons.js] 커스텀 파일런·무장창 컴파일러 · 물리/상성 프로필 · 국가별 기체 충원

const CUSTOM_PYLONS_STORAGE_KEY = 'ua_custom_pylons_v1';

const PYLON_DROP_TANK_FUEL_LB = 2000;

let _customPylonsCache = null;

function loadCustomPylonsStore() {
  if (_customPylonsCache) return _customPylonsCache;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CUSTOM_PYLONS_STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        _customPylonsCache = parsed;
        return _customPylonsCache;
      }
    }
  } catch (_) {}
  _customPylonsCache = { configs: {}, sp2Phase2: {} };
  return _customPylonsCache;
}

function saveCustomPylonsStore() {
  if (!_customPylonsCache) return;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CUSTOM_PYLONS_STORAGE_KEY, JSON.stringify(_customPylonsCache));
    }
  } catch (_) {}
}

function clearCustomPylonsStore() {
  _customPylonsCache = { configs: {}, sp2Phase2: {} };
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(CUSTOM_PYLONS_STORAGE_KEY);
  } catch (_) {}
}

function pylonMissionBucket(mission) {
  const m = Number(mission || 1);
  if (m === 8) return 'sp2';
  if (m === 4.5 || m === 5.5) return 'm45';
  if (m === 2 || m === 4 || m === 9) return 'naval';
  if (m === 3 || m === 6 || m === 7 || m === 10 || m === 12 || m === 13) return 'strike';
  return 'a2a';
}

function getCustomPylonState(acKey, mission) {
  const store = loadCustomPylonsStore();
  if (!store.configs) store.configs = {};
  const bucket = pylonMissionBucket(mission);
  const k = `${acKey}::${bucket}`;
  return store.configs[k] || null;
}

function setCustomPylonState(acKey, mission, stateOrSelections, activeOpt) {
  const store = loadCustomPylonsStore();
  if (!store.configs) store.configs = {};
  const bucket = pylonMissionBucket(mission);
  const k = `${acKey}::${bucket}`;
  if (!stateOrSelections) {
    delete store.configs[k];
  } else if (typeof activeOpt === 'boolean') {
    store.configs[k] = { selections: Object.assign({}, stateOrSelections), active: activeOpt };
  } else {
    store.configs[k] = stateOrSelections;
  }
  saveCustomPylonsStore();
}

function getSp2Phase2PresetIdx(acKey) {
  const store = loadCustomPylonsStore();
  if (!store.sp2Phase2) store.sp2Phase2 = {};
  return store.sp2Phase2[acKey] || 0;
}

function setSp2Phase2PresetIdx(acKey, idx) {
  const store = loadCustomPylonsStore();
  if (!store.sp2Phase2) store.sp2Phase2 = {};
  store.sp2Phase2[acKey] = Math.max(0, idx | 0);
  saveCustomPylonsStore();
}

function _pylonResolveIrKey(ac, rawId) {
  const ttOn = (typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled);
  if (rawId === 'mica_ir') {
    const ng = ttOn ? isTreeWeaponUnlocked('eu_mica_ir_ng') : (typeof micaIrNgUnlocked === 'function' && micaIrNgUnlocked());
    return ng ? 'mica_ir_ng' : 'mica_ir';
  }
  if (rawId === 'r73') {
    if (ttOn && ac && getAircraftNation(ac.key) === 'rus' && isTreeWeaponUnlocked('ru_r74m') && ac.ammoNames && ac.ammoNames.aim9 === 'R-74') return 'r74';
    return 'r73';
  }
  if (rawId === 'aim9' && ac && ac.ammoNames && ac.ammoNames.aim9) return ac.ammoNames.aim9;
  return rawId;
}

function _pylonResolveArhKey(ac, rawId) {
  const ttOn = (typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled);
  const nat = (ttOn && ac && typeof getAircraftNation === 'function') ? getAircraftNation(ac.key) : null;
  if (rawId === 'mica_em') {
    const ng = ttOn ? isTreeWeaponUnlocked('eu_mica_em_ng') : (typeof micaEmNgUnlocked === 'function' && micaEmNgUnlocked());
    return ng ? 'mica_em_ng' : 'mica_em';
  }
  if (rawId === 'r77' || rawId === 'r77_1') {
    const hasM = ttOn ? isTreeWeaponUnlocked('ru_r77m') : (typeof r77mUnlocked === 'function' && r77mUnlocked());
    if (hasM) return 'r77m';
    return (ac && ac.ammoNames && ac.ammoNames.aim120) ? ac.ammoNames.aim120 : 'r77_1';
  }
  if (rawId === 'aim120') {
    if (ac && ac.ammoNames && ac.ammoNames.aim120) {
      const n = ac.ammoNames.aim120;
      const hasR77M = ttOn ? isTreeWeaponUnlocked('ru_r77m') : (typeof r77mUnlocked === 'function' && r77mUnlocked());
      if ((n === 'R-77' || n === 'R-77-1') && hasR77M) return 'r77m';
      if (/AIM-120/i.test(n)) {
        const hasD = ttOn
          ? (nat === 'rok' ? isTreeWeaponUnlocked('kr_aim120d') : nat === 'eur' ? isTreeWeaponUnlocked('eu_aim120d') : nat === 'jpn' ? isTreeWeaponUnlocked('jp_aim120d') : isTreeWeaponUnlocked('us_aim120d'))
          : (typeof aim120dUnlocked === 'function' && aim120dUnlocked());
        return hasD ? 'aim120d' : 'aim120';
      }
      return n;
    }
    const hasD = ttOn
      ? (nat === 'rok' ? isTreeWeaponUnlocked('kr_aim120d') : nat === 'eur' ? isTreeWeaponUnlocked('eu_aim120d') : nat === 'jpn' ? isTreeWeaponUnlocked('jp_aim120d') : isTreeWeaponUnlocked('us_aim120d'))
      : (typeof aim120dUnlocked === 'function' && aim120dUnlocked());
    return hasD ? 'aim120d' : 'aim120';
  }
  return rawId;
}

function _pylonResolveBvrKey(ac, rawId) {
  const ttOn = (typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled);
  if (rawId === 'aim7') {
    const has7p = ttOn ? isTreeWeaponUnlocked('us_aim7p') : (typeof aim7pUnlocked === 'function' && aim7pUnlocked());
    return has7p ? 'aim7p' : 'aim7';
  }
  return rawId;
}

function getPylonOptMeta(ac, optId, qty) {
  const q = Math.max(0, qty || 0);
  const cdaK = (typeof STORES !== 'undefined' && STORES.cdAPerLb) ? STORES.cdAPerLb : 0.000009;
  if (!optId || optId === 'empty' || q === 0) {
    return { id: 'empty', qty: 0, name: '비어있음', shortName: 'EMPTY', cat: 'empty', slot: '-', unitLb: 0, totalLb: 0, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'droptank') {
    const emptyLb = (typeof DROP_TANK_SPEC !== 'undefined' ? DROP_TANK_SPEC.emptyTankLb : 480);
    const cdPer = (typeof DROP_TANK_SPEC !== 'undefined' ? DROP_TANK_SPEC.cdAPerTank : 0.016);
    const unitLb = emptyLb + PYLON_DROP_TANK_FUEL_LB;
    return { id: 'droptank', qty: q, name: `외부 보조 연료탱크 +${(PYLON_DROP_TANK_FUEL_LB * q).toLocaleString()}lb`, shortName: '⛽ TANK', cat: 'droptank', slot: 'FUEL', unitLb, totalLb: unitLb * q, cdA: cdPer * q, rcsPen: 4800 * q };
  }
  if (optId === 'gunPod') {
    const gLb = typeof GAU22_POD !== 'undefined' ? GAU22_POD.lb : 720;
    const gPen = typeof GAU22_POD !== 'undefined' ? GAU22_POD.stealthPenalty : 3500;
    return { id: 'gunPod', qty: 1, name: `GAU-22/A 외장 건포드 · ${typeof GAU22_POD !== 'undefined' ? GAU22_POD.gun : 220}발`, shortName: 'GAU-22 POD', cat: 'gunPod', slot: '4', unitLb: gLb, totalLb: gLb, cdA: gLb * cdaK, rcsPen: gPen };
  }
  if (optId === 'admm') {
    const lb = typeof ADMM_SPEC !== 'undefined' ? ADMM_SPEC.lb : 85;
    return { id: 'admm', qty: q, name: `ADMM 전방위 다목적 미사일 x${q}`, shortName: `ADMM x${q}`, cat: 'admm', slot: '6', unitLb: lb, totalLb: lb * q, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'dual_eml') {
    return { id: 'dual_eml', qty: 2, name: 'Purgatorio EML · 12발 속사 레일건', shortName: 'Purgatorio EML', cat: 'dual_eml', slot: '0', unitLb: 650, totalLb: 1300, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'bmlu') {
    const lb = typeof BMLU_SPEC !== 'undefined' ? BMLU_SPEC.lb : 18;
    return { id: 'bmlu', qty: q, name: `BML-U 마이크로 미사일 x${q}`, shortName: `BML-U x${q}`, cat: 'bmlu', slot: '6', unitLb: lb, totalLb: lb * q, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'mpbm') {
    const lb = typeof MPBM_SPEC !== 'undefined' ? MPBM_SPEC.lb : 620;
    return { id: 'mpbm', qty: q, name: `MPBM 다탄두 기폭 미사일 x${q}`, shortName: `MPBM x${q}`, cat: 'mpbm', slot: '6', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 0 };
  }
  if (optId === 'tls_pod') {
    return { id: 'tls_pod', qty: 1, name: 'TLS 전술 레이저 + IEPWS 후방 방어막', shortName: 'TLS+IEPWS', cat: 'tls_pod', slot: '0', unitLb: 900, totalLb: 900, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'rail_lock6' || optId === 'rail_shotgun' || optId === 'rail_helios') {
    const rSpec = (typeof XFA_RAIL_SPECIALS !== 'undefined' && XFA_RAIL_SPECIALS[optId]) || null;
    const nm = rSpec ? rSpec.name : optId;
    return { id: optId, qty: 1, name: `${nm} · 중앙 특수 레일건`, shortName: nm, cat: 'rail_special', slot: '0', unitLb: 0, totalLb: 0, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'std_eml') {
    const nm = (typeof XFA_STD_EML_SPEC !== 'undefined') ? XFA_STD_EML_SPEC.name : '표준 EML';
    return { id: 'std_eml', qty: 1, name: `${nm} · 측면창 고정`, shortName: nm, cat: 'std_eml', slot: '1', unitLb: 0, totalLb: 0, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'helios_core') {
    return { id: 'helios_core', qty: 1, name: 'HELIOS CORE · 기수 고정 (FAN / AEGIS)', shortName: 'HELIOS CORE', cat: 'helios_core', slot: '0', unitLb: 680, totalLb: 680, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'fa36_sp') {
    // FA-36 Game 특수 격납부: HPAA 2발(330lb x2) + SOD 자탄 10발(240lb x10) + 살포기 구조물 — 기체 고정, 0번 슬롯 순환
    return { id: 'fa36_sp', qty: 1, name: 'HPAA 2발 일제 + SOD 자탄 10발 · 특수 격납부 고정', shortName: 'HPAA / SOD', cat: 'fa36_sp', slot: '0', unitLb: 3080, totalLb: 3080, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'lswm_sp') {
    // XFA-33B Fenrir 특수 격납부: LSWM(SWBM 축소형) 2발(1,350lb x2) — 기체 고정, 0번 슬롯
    const lb = (typeof LSWM_SPEC !== 'undefined' ? LSWM_SPEC.lb * LSWM_SPEC.stock : 2700);
    return { id: 'lswm_sp', qty: 1, name: 'LSWM 장거리 충격미사일 2발 · 특수 격납부 고정', shortName: 'LSWM x2', cat: 'lswm_sp', slot: '0', unitLb: lb, totalLb: lb, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'ea36_iews') {
    // EA-36 Barricader: IEWS 통합 전자전 체계 (등면 확대 처리 장치 + 안테나 2 + 날개 끝 상시 ECM 포드) — 기체 고정, 0번 슬롯 순환
    return { id: 'ea36_iews', qty: 1, name: 'IEWS 통합 전자전 체계 · 등면 처리기 + 날개 끝 ECM 포드 고정', shortName: 'IEWS', cat: 'ea36_iews', slot: '0', unitLb: 900, totalLb: 900, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'ea36_4aam') {
    // EA-36 Barricader 복부 대형창: 4AAM 전용 AIM-120D 4발 — 기체 고정, 0번 슬롯 순환 (일반 ARH 재고와 별도)
    const lb1 = (typeof WPN !== 'undefined' && WPN.aim120d && WPN.aim120d.lb) || 356;
    return { id: 'ea36_4aam', qty: 1, name: '4AAM · AIM-120D 4발 (복부 대형창 전용)', shortName: '4AAM x4', cat: 'ea36_4aam', slot: '0', unitLb: lb1 * 4, totalLb: lb1 * 4, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'hpm_sp') {
    // XFA-33A Fenrir: HPM 마이크로파탄 2발 (내부 특수 격납부, WPN.hpm 각 320lb) — 기체 고정, 0번 슬롯
    return { id: 'hpm_sp', qty: 1, name: 'HPM 마이크로파탄 2발 · 특수 장비 고정', shortName: 'HPM', cat: 'hpm_sp', slot: '0', unitLb: 640, totalLb: 640, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'tls_raven') {
    return { id: 'tls_raven', qty: 1, name: 'ZOI-TLS 전술 레이저 포드', shortName: 'ZOI-TLS', cat: 'tls_raven', slot: '0', unitLb: 680, totalLb: 680, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'railgun_fixed') {
    const isX02s = ac && ac.key === 'x02s';
    const isPw = ac && ac.key === 'pwmk1';
    const rgName = isX02s ? 'Arclight EML 레일건 · 복부 내장' : isPw ? '코디움 RG 레일건 · 내장 고정' : 'EML 레일건 · 내장 고정';
    const rgShort = isX02s ? 'Arclight EML' : isPw ? '코디움 RG' : 'EML 레일건';
    return { id: 'railgun_fixed', qty: 1, name: rgName, shortName: rgShort, cat: 'railgun_fixed', slot: '0', unitLb: 0, totalLb: 0, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'uav45') {
    const lb = typeof UAV45_SPEC !== 'undefined' ? UAV45_SPEC.lb : 450;
    return { id: 'uav45', qty: q, name: `UAV-45 말레볼제 무인기 x${q}`, shortName: `UAV-45 x${q}`, cat: 'uav45', slot: '8', unitLb: lb, totalLb: lb * q, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'x40tls') {
    const lb = typeof X40_TLS_UAV_SPEC !== 'undefined' ? X40_TLS_UAV_SPEC.lb : 450;
    return { id: 'x40tls', qty: q, name: `X-40 TLS-UAV 레이저 무인기 x${q}`, shortName: `TLS-UAV x${q}`, cat: 'x40tls', slot: '8', unitLb: lb, totalLb: lb * q, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'raven_plsl') {
    const lb = typeof RAVEN_UAV_SPEC !== 'undefined' ? RAVEN_UAV_SPEC.lb : 340;
    return { id: 'raven_plsl', qty: q, name: `PLSL Weapon UAV x${q}`, shortName: `PLSL UAV x${q}`, cat: 'raven_plsl', slot: '8', unitLb: lb, totalLb: lb * q, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'ac130_guns') {
    return { id: 'ac130_guns', qty: 1, name: '105mm M102 / 40mm 보포스 / 20mm M61 측면 화포', shortName: '건십 화포', cat: 'ac130_guns', slot: '2/3/5', unitLb: 0, totalLb: 0, cdA: 0, rcsPen: 0 };
  }
  if (optId === 'torpedo') {
    const lb = typeof TORPEDO_SPEC !== 'undefined' ? TORPEDO_SPEC.lb : 608;
    const nm = typeof torpedoName === 'function' ? torpedoName(ac) : 'Mk.54 경어뢰';
    return { id: 'torpedo', qty: q, name: `${nm} x${q}`, shortName: `경어뢰 x${q}`, cat: 'torpedo', slot: '5', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 0 };
  }
  if (optId === 'asroc') {
    const lb = typeof ASROC_SPEC !== 'undefined' ? ASROC_SPEC.lb : 180;
    return { id: 'asroc', qty: q, name: `VL-ASROC 유도장비 x${q}`, shortName: `ASROC x${q}`, cat: 'asroc', slot: '6', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 0 };
  }

  // 공대공 IR (Slot 1)
  if (['aim9', 'aim9m', 'aim9b', 'aim9d', 'r3s', 'qaam', 'iris_t', 'r60m', 'r73', 'r74', 'mica_ir', 'mica_ir_ng', 'magic1', 'magic2', 'pl5e', 'pl10', 'aam3', 'aam5', 'stinger', 'igla_s', 'ty90'].includes(optId)) {
    const k = _pylonResolveIrKey(ac, optId);
    const spec = (typeof WPN !== 'undefined' && WPN[k]) || (typeof WPN !== 'undefined' && WPN[optId]) || WPN.aim9;
    const nm = (ac && optId === 'aim9' && ac.ammoNames && ac.ammoNames.aim9) ? ac.ammoNames.aim9 : spec.name;
    const lb = spec.lb || 190;
    return { id: optId, resolvedKey: WPN[k] ? k : (WPN[optId] ? optId : 'aim9'), qty: q, name: `${nm} x${q}`, shortName: `${nm.split(' ')[0]} x${q}`, cat: 'ir', slot: '1', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 1800 * q };
  }
  // 공대공 ARH (Slot 2)
  if (['aim120', 'aim120d', 'aim260', 'aim54', 'aim174', 'r77', 'r77_1', 'r77m', 'r27et', 'meteor', 'mica_em', 'mica_em_ng', 'pl12', 'pl15', 'pl17', 'darkfire', 'aam4b'].includes(optId)) {
    const k = _pylonResolveArhKey(ac, optId);
    const spec = (typeof WPN !== 'undefined' && WPN[k]) || (typeof WPN !== 'undefined' && WPN[optId]) || WPN.aim120;
    const nm = (WPN[k] ? WPN[k].name : (typeof k === 'string' && k.includes('-') ? k : spec.name));
    const lb = spec.lb || 355;
    return { id: optId, resolvedKey: WPN[k] ? k : (WPN[optId] ? optId : 'aim120'), qty: q, name: `${nm} x${q}`, shortName: `${nm.split(' ')[0]} x${q}`, cat: 'arh', slot: '2', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 2400 * q };
  }
  // 공대공 BVR/SARH/초장거리 (Slot 3)
  if (['aim7', 'aim7p', 'aim9c', 'r3r', 'r27er', 'r37', 'r530', 'super530d', 'meteor_s3', 'pl11'].includes(optId)) {
    const k = optId === 'meteor_s3' ? 'meteor' : _pylonResolveBvrKey(ac, optId);
    const spec = (typeof WPN !== 'undefined' && WPN[k]) || WPN.aim7;
    const lb = spec.lb || 510;
    return { id: optId, resolvedKey: k, qty: q, name: `${spec.name} x${q}`, shortName: `${spec.name.split(' ')[0]} x${q}`, cat: 'bvr', slot: '3', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 2800 * q };
  }
  // 활공·GPS 유도폭탄 (Slot 5 Glide) — BOMB 테이블의 레거시 gbu31/gbu32보다 우선 매칭!
  const glideMap = {
    sdb: typeof SDB !== 'undefined' ? SDB : { name: 'GBU-39 SDB', lb: 285 },
    gbu27: typeof GBU27 !== 'undefined' ? GBU27 : { name: 'GBU-27 Paveway III', lb: 2170 },
    gbu31: typeof GBU31 !== 'undefined' ? GBU31 : { name: 'GBU-31 JDAM', lb: 2000 },
    gbu32: typeof GBU32 !== 'undefined' ? GBU32 : { name: 'GBU-32 JDAM', lb: 1000 },
    aasm: typeof AASM !== 'undefined' ? AASM : { name: 'AASM-250 Hammer', lb: 750 },
    umpk500: typeof UMPK500 !== 'undefined' ? UMPK500 : { name: 'FAB-500 UMPK', lb: 1100 },
    umpk1500: typeof UMPK1500 !== 'undefined' ? UMPK1500 : { name: 'FAB-1500 UMPK', lb: 3417 },
    ls6: typeof LS6 !== 'undefined' ? LS6 : { name: 'LS-6/500', lb: 1100 },
    kggb: typeof KGGB !== 'undefined' ? KGGB : { name: 'KGGB', lb: 550 },
    jsow: typeof JSOW !== 'undefined' ? JSOW : { name: 'AGM-154C JSOW', lb: 1095 },
    spear3: typeof SPEAR3 !== 'undefined' ? SPEAR3 : { name: 'MBDA SPEAR 3', lb: 200 },
    b61_13: typeof B61_13 !== 'undefined' ? B61_13 : { name: 'B61-13', lb: 850 },
  };
  if (glideMap[optId]) {
    const G = glideMap[optId];
    return { id: optId, qty: q, name: `${G.name} x${q}`, shortName: `${G.name.split(' ')[0]} x${q}`, cat: 'glide', slot: '5', unitLb: G.lb, totalLb: G.lb * q, cdA: G.lb * q * cdaK, rcsPen: (optId === 'sdb' || optId === 'spear3' ? 1200 : 3000) * Math.min(q, 2) };
  }
  // 자유낙하 / WCMD / 클러스터 / 핵폭탄 (Slot 5 Bomb) — kab500·walleye는 Slot 6 TV유도 전용으로 별도 처리
  if (optId !== 'kab500' && optId !== 'walleye' && typeof BOMB !== 'undefined' && BOMB[optId]) {
    const B = BOMB[optId];
    return { id: optId, qty: q, name: `${B.name} x${q}`, shortName: `${B.name.split(' ')[0]} x${q}`, cat: 'bomb', slot: '5', unitLb: B.lb, totalLb: B.lb * q, cdA: (B.cdA || B.lb * cdaK) * q, rcsPen: 3400 * q };
  }
  // 로켓 포드 (Slot 5 Rocket — 현대형 + 냉전기 3세대 4종 포함)
  const rocketMetaMap = {
    hydra70: typeof ROCKET_HYDRA !== 'undefined' ? ROCKET_HYDRA : { name: 'Hydra-70', lb: 24 },
    s8kom: typeof ROCKET_S8 !== 'undefined' ? ROCKET_S8 : { name: 'S-8KOM', lb: 26 },
    zuni: typeof ROCKET_ZUNI !== 'undefined' ? ROCKET_ZUNI : { name: 'Zuni 127mm', lb: 107 },
    sneb68: typeof ROCKET_SNEB68 !== 'undefined' ? ROCKET_SNEB68 : { name: 'SNEB 68mm', lb: 14 },
    s24b: typeof ROCKET_S24B !== 'undefined' ? ROCKET_S24B : { name: 'S-24B 240mm', lb: 518 },
    type90: typeof ROCKET_TYPE90 !== 'undefined' ? ROCKET_TYPE90 : { name: 'HF-7 90mm', lb: 42 },
    s5: ROCKET_S5, s13: ROCKET_S13, s25ofm: ROCKET_S25,
  };
  if (rocketMetaMap[optId]) {
    const R = rocketMetaMap[optId];
    const shortR = R.name.split(' ')[0];
    return { id: optId, qty: q, name: `${R.name} 로켓 · ${q}발`, shortName: `${shortR} x${q}`, cat: 'rocket', slot: '5', unitLb: R.lb, totalLb: R.lb * q, cdA: 0.015, rcsPen: 3200 };
  }
  // 공대지 전술 미사일 / 냉전기 TV·유선유도탄 (Slot 6)
  const agmVarMap = {
    walleye: { spec: typeof WALLEYE !== 'undefined' ? WALLEYE : { name: 'AGM-62 Walleye', lb: 1125 }, short: 'Walleye' },
    agm12: { spec: typeof AGM12 !== 'undefined' ? AGM12 : { name: 'AGM-12B Bullpup', lb: 571 }, short: 'Bullpup' },
    as30: { spec: typeof AS30 !== 'undefined' ? AS30 : { name: 'Nord AS-30', lb: 1146 }, short: 'AS-30' },
    kh23: { spec: typeof KH23 !== 'undefined' ? KH23 : { name: 'Kh-23M', lb: 637 }, short: 'Kh-23M' },
    brimstone: { spec: typeof BRIMSTONE !== 'undefined' ? BRIMSTONE : { name: 'MBDA Brimstone', lb: 110 }, short: 'Brimstone' },
    kh25mr: { spec: typeof KH25MR !== 'undefined' ? KH25MR : { name: 'Kh-25MR', lb: 661 }, short: 'Kh-25MR' },
    cm400akg: { spec: typeof CM400AKG !== 'undefined' ? CM400AKG : { name: 'CM-400AKG', lb: 2006 }, short: 'CM-400AKG' },
    hellfire: { spec: typeof HELLFIRE !== 'undefined' ? HELLFIRE : { name: 'AGM-114L/R Hellfire', lb: 108 }, short: 'Hellfire' },
    akd10: { spec: typeof AKD10 !== 'undefined' ? AKD10 : { name: 'AKD-10', lb: 104 }, short: 'AKD-10' },
    ataka: { spec: ATAKA, short: 'Ataka' },
    apkws: { spec: APKWS, short: 'APKWS' },
  };
  if (agmVarMap[optId]) {
    const v = agmVarMap[optId];
    const lb = v.spec.lb || 600;
    return { id: optId, qty: q, name: `${v.spec.name} x${q}`, shortName: `${v.short} x${q}`, cat: 'agm_var', slot: '6', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 2800 * q };
  }
  if (optId === 'agm') {
    const lb = typeof AGM !== 'undefined' ? AGM.lb : 460;
    return { id: 'agm', qty: q, name: `AGM-65 매버릭 x${q}`, shortName: `AGM-65 x${q}`, cat: 'agm', slot: '6', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 2800 * q };
  }
  if (optId === 'kab500') {
    const lb = typeof KAB !== 'undefined' ? KAB.lb : 1150;
    return { id: 'kab500', qty: q, name: `KAB-500Kr x${q}`, shortName: `KAB-500 x${q}`, cat: 'kab500', slot: '6', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 3200 * q };
  }
  if (optId === 'kh29') {
    const lb = typeof KH29 !== 'undefined' ? KH29.lb : 1520;
    return { id: 'kh29', qty: q, name: `Kh-29TE x${q}`, shortName: `Kh-29 x${q}`, cat: 'kh29', slot: '6', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 3600 * q };
  }
  if (optId === 'kd88') {
    return { id: 'kd88', qty: q, name: `${KD88.name} x${q}`, shortName: `KD-88 x${q}`, cat: 'slamer', slot: '6', unitLb: KD88.lb, totalLb: KD88.lb * q, cdA: KD88.lb * q * cdaK, rcsPen: 3800 * q };
  }
  if (optId === 'slamer') {
    const lb = typeof SLAM_ER !== 'undefined' ? SLAM_ER.lb : 1488;
    return { id: 'slamer', qty: q, name: `AGM-84H SLAM-ER x${q}`, shortName: `SLAM-ER x${q}`, cat: 'slamer', slot: '6', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 3800 * q };
  }
  if (optId === 'vikhr') {
    const lb = typeof VIKHR !== 'undefined' ? VIKHR.lb : 130;
    return { id: 'vikhr', qty: q, name: `9K121 Vikhr x${q}`, shortName: `Vikhr x${q}`, cat: 'vikhr', slot: '6', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 2600 };
  }
  // 대레이더 미사일 (현대형 + 냉전기 3세대 3종: 슈라이크·마텔·Kh-25MP)
  const armVarMap = {
    agm45: { spec: typeof AGM45 !== 'undefined' ? AGM45 : { name: 'AGM-45 Shrike', lb: 390 }, short: 'Shrike' },
    martel: { spec: typeof AS37_MARTEL !== 'undefined' ? AS37_MARTEL : { name: 'AS.37 Martel', lb: 1168 }, short: 'Martel' },
    kh25mp: { spec: typeof KH25MP !== 'undefined' ? KH25MP : { name: 'Kh-25MP', lb: 705 }, short: 'Kh-25MP' },
  };
  if (armVarMap[optId]) {
    const v = armVarMap[optId];
    const lb = v.spec.lb || 650;
    return { id: optId, qty: q, name: `${v.spec.name} x${q}`, shortName: `${v.short} x${q}`, cat: 'arm_var', slot: '6', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 3000 * q };
  }
  if (optId === 'kh31p' || optId === 'aargm') {
    const sp = optId === 'aargm' ? (typeof AARGM !== 'undefined' ? AARGM : { name: 'AGM-88G AARGM-ER', lb: 1030 }) : (typeof KH31P !== 'undefined' ? KH31P : { name: 'Kh-31P', lb: 1320 });
    return { id: optId, qty: q, name: `${optId === 'kh31p' && ac && isChnAcKey(ac.key) ? 'YJ-91' : sp.name} x${q}`, shortName: `${optId === 'aargm' ? 'AARGM' : (ac && isChnAcKey(ac.key) ? 'YJ-91' : 'Kh-31P')} x${q}`, cat: 'arm', slot: '6', unitLb: sp.lb, totalLb: sp.lb * q, cdA: sp.lb * q * cdaK, rcsPen: 3400 * q };
  }
  // 장거리 순항미사일 (Slot 7)
  const cruiseMap = {
    kh59: typeof KH59 !== 'undefined' ? KH59 : { name: 'Kh-59MK2', lb: 2050 },
    kh69: typeof KH69 !== 'undefined' ? KH69 : { name: 'Kh-69', lb: 1700 },
    kh101: typeof KH101 !== 'undefined' ? KH101 : { name: 'Kh-101', lb: 5290 },
    scalp: typeof SCALP !== 'undefined' ? SCALP : { name: 'SCALP-EG', lb: 2860 },
    jassm: typeof JASSM !== 'undefined' ? JASSM : { name: 'AGM-158B JASSM-ER', lb: 2250 },
    lrasm: typeof LRASM !== 'undefined' ? LRASM : { name: 'AGM-158C LRASM', lb: 2500 },
    cheonryong: typeof CHEONRYONG !== 'undefined' ? CHEONRYONG : { name: '천룡 ALCM', lb: 3100 },
    taurus: typeof TAURUS !== 'undefined' ? TAURUS : { name: 'TAURUS KEPD 350', lb: 3086 },
  };
  if (cruiseMap[optId]) {
    const C = cruiseMap[optId];
    const cleanName = typeof stripOuterParentheses === 'function' ? stripOuterParentheses(C.name) : C.name;
    const shortN = optId === 'cheonryong' ? '천룡' : optId === 'taurus' ? 'TAURUS' : cleanName.split(' ')[0];
    return { id: optId, qty: q, name: `${cleanName} x${q}`, shortName: `${shortN} x${q}`, cat: optId === 'kh59' ? 'kh59' : 'cruise', slot: '7', unitLb: C.lb, totalLb: C.lb * q, cdA: C.lb * q * cdaK, rcsPen: 5200 * q };
  }
  // 극초음속 (Slot 8: Kh-47M2 킨잘 / YJ-21)
  if (optId === 'kh47' || optId === 'yj21') {
    const isYj = optId === 'yj21';
    const lb = isYj ? (typeof YJ21 !== 'undefined' ? YJ21.lb : 4200) : (typeof KH47 !== 'undefined' ? KH47.lb : 9480);
    return { id: optId, qty: q, name: `${isYj ? 'YJ-21' : 'Kh-47M2 킨잘'} x${q}`, shortName: `${isYj ? 'YJ-21' : 'Kh-47'} x${q}`, cat: 'kh47', slot: '8', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 6000 * q };
  }
  // 공중발사 탄도탄 (Slot 8: GAM-87 Skybolt-C 비핵 재래식 각색 · XB-70A 외부 탑재) — 1발당 전용 항력면적 SKYBOLT.cdA
  if (optId === 'skybolt') {
    const lb = typeof SKYBOLT !== 'undefined' ? SKYBOLT.lb : 11000;
    const cdaU = typeof SKYBOLT !== 'undefined' ? SKYBOLT.cdA : 0.20;
    return { id: 'skybolt', qty: q, name: `GAM-87 Skybolt-C x${q}`, shortName: `Skybolt x${q}`, cat: 'kh47', slot: '8', unitLb: lb, totalLb: lb * q, cdA: cdaU * q, rcsPen: 7000 * q };
  }
  // 대함 미사일 (Slot 9)
  if (optId === 'ashm') {
    const sp = typeof ashmSpec === 'function' ? ashmSpec(ac) : (typeof ASHM !== 'undefined' ? ASHM : { name: 'AGM-84 Harpoon', lb: 1145 });
    return { id: 'ashm', qty: q, name: `${sp.name} x${q}`, shortName: `${sp.name.split(' ')[0]} x${q}`, cat: 'ashm', slot: '9', unitLb: sp.lb, totalLb: sp.lb * q, cdA: sp.lb * q * cdaK, rcsPen: 4200 * q };
  }
  return { id: optId, qty: q, name: `${optId} x${q}`, shortName: `${optId} x${q}`, cat: 'other', slot: '-', unitLb: 300, totalLb: 300 * q, cdA: 0.005 * q, rcsPen: 2000 };
}

function _mkOpt(wpnId, qty) {
  return { key: wpnId === 'empty' ? 'empty' : `${wpnId}:${qty}`, wpnId, qty };
}

function _mkStation(id, name, zone, arm, bx, by, opts, extra) {
  const o = opts.slice();
  if (!(extra && extra.noEmpty)) o.unshift(_mkOpt('empty', 0));
  const defIdx = (extra && typeof extra.defaultIdx === 'number')
    ? extra.defaultIdx
    : (o.length > 1 && o[0].wpnId === 'empty' && (zone === 'special' || zone === 'internal') ? 1 : 0);
  return Object.assign({
    id, name, label: name, zone, arm, bx, by,
    wet: !!(extra && extra.wet),
    locked: !!(extra && extra.locked),
    requiredChoice: !!(extra && extra.requiredChoice),
    lockReason: (extra && extra.lockReason) || '',
    defaultIdx: defIdx,
    options: o,
  }, extra || {});
}

function resolvePylonOptIdx(st, selVal) {
  const opts = (st && st.options) || [];
  if (!opts.length) return 0;
  if (typeof selVal === 'number' && Number.isFinite(selVal)) {
    return Math.max(0, Math.min(opts.length - 1, Math.floor(selVal)));
  }
  if (typeof selVal === 'string') {
    const idx = opts.findIndex((o) => o.key === selVal);
    if (idx >= 0) return idx;
  }
  if (typeof st.defaultIdx === 'number' && st.defaultIdx >= 0 && st.defaultIdx < opts.length) {
    return st.defaultIdx;
  }
  return 0;
}

function getPylonSchema(ac, mission) {
  const a = typeof ac === 'string' ? AIRCRAFT[ac] : ac;
  if (!a) return { acKey: 'f16', stealth: false, hasInternalBay: false, lockedAll: false, sp2Mode: false, stations: [] };
  const k = a.key;
  const m = Number(mission || 1);

  // [특수 임무 1] M4.5/M5.5 핵투하 전용 미션: B61-12 EAM 항시 고정
  if (m === 4.5 || m === 5.5) {
    return {
      acKey: k, stealth: true, hasInternalBay: true, lockedAll: true, sp2Mode: false,
      lockBanner: 'M5.5 핵투하 특수 임무기 — B61-12 전술핵폭탄 내부창 고정 · EAM 신관 해제 전용',
      stations: [
        _mkStation('IB-NUKE', '내부 무장창 · 핵폭탄', 'internal', 0, 0, 0.15, [_mkOpt('b61', 1)], { locked: true, noEmpty: true, lockReason: 'B61-12 EAM 고정 무장' }),
      ],
    };
  }
  // [일반 출격 F-35C(Nuke)] EAM과 분리된 B61-13 전술핵 활공폭탄 x2 (JDAM 지도 핑 유도 · 정직한 9km/14.5km 폭발)
  if (k === 'f35c_nuke') {
    return {
      acKey: k, stealth: true, hasInternalBay: true, lockedAll: true, sp2Mode: false,
      lockBanner: 'F-35C Nuke 일반 전술핵 사양 — B61-13 x2 · 맵 M키 핑 유도 · 치사 9.0km / 충격파 14.5km',
      stations: [
        _mkStation('IB-L', '내부 좌측창 · B61-13', 'internal', -0.10, -0.22, 0.50, [_mkOpt('b61_13', 1)], { locked: true, noEmpty: true, lockReason: 'B61-13 내부창 탑재' }),
        _mkStation('IB-R', '내부 우측창 · B61-13', 'internal',  0.10,  0.22, 0.50, [_mkOpt('b61_13', 1)], { locked: true, noEmpty: true, lockReason: 'B61-13 내부창 탑재' }),
      ],
    };
  }
  // [특수 임무 2] SP2(미션 8) 대잠 미션: 1페이즈 대잠 초기 출격 고정 + 2페이즈 보급 프리셋 선택 지원
  if (m === 8) {
    const p1List = typeof loadoutsOf === 'function' ? loadoutsOf(a, 8) : (typeof getMission7Loadouts === 'function' ? getMission7Loadouts(a, false) : []);
    const p1L = p1List[0] || {};
    if (p1L.torpedo || p1L.asroc) {
      const stList = [];
      if (p1L.torpedo) stList.push(_mkStation('ASW-TORP', '대잠 어뢰창 · 1P 고정', 'internal', 0, -0.35, 0.15, [_mkOpt('torpedo', p1L.torpedo)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 대잠 고정' }));
      if (p1L.asroc) stList.push(_mkStation('ASW-ASROC', 'VL-ASROC 유도창 · 1P 고정', 'internal', 0, 0.35, 0.15, [_mkOpt('asroc', p1L.asroc)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 대잠 고정' }));
      if (p1L.aim120) stList.push(_mkStation('ASW-AAM', '자위 공대공 · 1P 고정', 'external', 0, 0, -0.25, [_mkOpt(p1L.aim120Type || 'aim120', p1L.aim120)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 고정' }));
      if (p1L.aim7) {
        const bvrOpt = p1L.aim7Type === 'meteor' ? 'meteor_s3' : (p1L.aim7Type || 'aim7');
        stList.push(_mkStation('ASW-BVR', '중장거리 자위 · 1P 고정', 'external', 0, -0.18, -0.35, [_mkOpt(bvrOpt, p1L.aim7)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 고정' }));
      }
      if (p1L.aim9) stList.push(_mkStation('ASW-IR', '단거리 자위 · 1P 고정', 'external', 0, 0, -0.5, [_mkOpt(p1L.aim9Type || 'aim9', p1L.aim9)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 고정' }));
      if (p1L.kh47) stList.push(_mkStation('ASW-KH47', '극초음속 대함 · 1P 고정', 'external', 0, 0, 0.32, [_mkOpt('kh47', p1L.kh47)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 고정' }));
      if (p1L.lrasm) stList.push(_mkStation('ASW-LRASM', '장거리 대함 · 1P 고정', 'internal', 0, 0, 0.32, [_mkOpt('lrasm', p1L.lrasm)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 고정' }));
      if (p1L.vikhr) stList.push(_mkStation('ASW-VIKHR', '대전차·대함 포드 · 1P 고정', 'external', 0, 0, 0.32, [_mkOpt('vikhr', p1L.vikhr)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 고정' }));
      if (p1L.admm) stList.push(_mkStation('ASW-ADMM', 'ADMM 다목적창 · 1P 고정', 'internal', 0, -0.18, 0.32, [_mkOpt('admm', p1L.admm)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 고정' }));
      if (p1L.bmlu) stList.push(_mkStation('ASW-BMLU', 'BML-U 다탄두창 · 1P 고정', 'internal', 0, 0, 0.32, [_mkOpt('bmlu', p1L.bmlu)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 고정' }));
      if (p1L.uav45) stList.push(_mkStation('ASW-UAV', '무인기 격납창 · 1P 고정', 'internal', 0, 0.18, 0.32, [_mkOpt(p1L.uavType || 'uav45', p1L.uav45)], { locked: true, noEmpty: true, lockReason: 'SP2 1페이즈 고정' }));
      return {
        acKey: k, stealth: !!a.stealthLock, hasInternalBay: stList.some((st) => st.zone === 'internal'), lockedAll: true, sp2Mode: true,
        lockBanner: 'SP2 대잠전 1페이즈 초기 무장 고정 · 2페이즈 부상 후 보급은 아래 사전 선택 프리셋으로 환장됩니다',
        stations: stList,
      };
    }
  }
  // [특수 임무 1B] M5.6 잿빛 활주로: ESF BM-335 린드부름 FAB-5000 내부 폭탄창 (50발/32발 선택 가능)
  if (m === 5.6 || k === 'bm335') {
    const bmBayOpts = [_mkOpt('fab5000', 25), _mkOpt('fab5000', 16)];
    return {
      acKey: k, stealth: false, hasInternalBay: true, lockedAll: false, sp2Mode: false,
      lockBanner: m === 5.6
        ? 'M5.6 잿빛 활주로 전략폭격 — BM-335 린드부름 내부 폭탄창 FAB-5000 × 32~50발 · 마우스 홀드 연속 투하'
        : 'BM-335 Lindwurm 대형 전략폭격창 — 전/후부 대형 내부 폭탄창 FAB-5000 32~50발 탑재 · 5연장 방어 포탑 자동 교전',
      stations: [
        _mkStation('IB-FWD', '전부 내부 폭탄창 · FAB-5000', 'internal', 0, -0.25, 0.35, bmBayOpts, { noEmpty: m === 5.6 }),
        _mkStation('IB-AFT', '후부 내부 폭탄창 · FAB-5000', 'internal', 0,  0.25, 0.35, bmBayOpts, { noEmpty: m === 5.6 }),
      ],
    };
  }

  // [특수기] AC-130J 건십: 측면 고정 화포
  if (k === 'ac130') {
    return {
      acKey: k, stealth: false, hasInternalBay: false, lockedAll: true, sp2Mode: false,
      lockBanner: 'AC-130J 건십 — 동체 측면 고정 화포 체계 · 105mm M102 / 40mm 보포스 / 20mm M61',
      stations: [
        _mkStation('GUNSHIP', '좌현 화포 배터리', 'special', -0.25, -0.25, 0.05, [_mkOpt('ac130_guns', 1)], { locked: true, noEmpty: true, lockReason: '건십 내장 고정 화포' }),
      ],
    };
  }

  const isStealth = !!(a.stealthLock && a.stealthLock > 0);
  const f35Sidekick = (k === 'f35c') && typeof acMasteryOn === 'function' && acMasteryOn('f35c');
  const su35R37 = (k === 'su35') && typeof acMasteryOn === 'function' && acMasteryOn('su35');
  const S = [];

  switch (k) {
    case 'f16':
    case 'f16v': {
      // 실기 F-16C/V 9개 스테이션 고증: LAU-129 단발 레일(AAM 최대 6발, 쌍열 미운용), S3/S7은 BRU-61(SDB 4)·LAU-88(AGM 2) 가능, S5 중앙은 연료탱크 전용
      const isV = k === 'f16v';
      const tipOpts = [_mkOpt('aim9', 1), _mkOpt('aim120', 1)];
      const outOpts = [_mkOpt('aim120', 1), _mkOpt('aim9', 1)];
      const midOpts = isV
        ? [_mkOpt('aim120', 1), _mkOpt('aim9', 1), _mkOpt('mk83', 2), _mkOpt('sdb', 4), _mkOpt('agm', 2), _mkOpt('apkws', 7), _mkOpt('agm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)]
        : [_mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('mk83', 2), _mkOpt('agm', 2), _mkOpt('apkws', 7), _mkOpt('ashm', 1)];
      const inOpts = isV
        ? [_mkOpt('droptank', 1), _mkOpt('mk83', 2), _mkOpt('sdb', 4), _mkOpt('agm', 2), _mkOpt('apkws', 7), _mkOpt('agm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('mk83', 2), _mkOpt('ashm', 1)];
      const clOpts = [_mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 익단 S1', 'external', -0.95, -0.92, 0.14, tipOpts),
        _mkStation('S2', '좌 외익 S2', 'external', -0.74, -0.72, 0.08, outOpts),
        _mkStation('S3', '좌 중익 S3', 'external', -0.54, -0.52, 0.02, midOpts),
        _mkStation('S4', '좌 내익 습식 S4', 'external', -0.34, -0.32, -0.02, inOpts, { wet: true }),
        _mkStation('S5', '동체 중앙 습식 S5', 'external', 0.0, 0.0, 0.12, clOpts, { wet: true }),
        _mkStation('S6', '우 내익 습식 S6', 'external', 0.34, 0.32, -0.02, inOpts, { wet: true }),
        _mkStation('S7', '우 중익 S7', 'external', 0.54, 0.52, 0.02, midOpts),
        _mkStation('S8', '우 외익 S8', 'external', 0.74, 0.72, 0.08, outOpts),
        _mkStation('S9', '우 익단 S9', 'external', 0.95, 0.92, 0.14, tipOpts),
      );
      break;
    }

    case 'f15': {
      // 실기 F-15C Eagle 고증: 주익 LAU-128 레일 4곳(AIM-9/AIM-120 각 1발) + 동체 반매립 4곳(좌2+우2) = AAM 최대 8발
      // 범용 폭탄은 스테이션 2 · 5 · 8 만. 공대지 · 대함 미사일과 CFT 폭장 랙은 F-15E 의 것이라 두지 않는다.
      const railOpts = [_mkOpt('aim9', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const wingWet = [_mkOpt('droptank', 1), _mkOpt('mk84', 1)];
      const fusOpts = [_mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('S2A', '좌 외측 레일', 'external', -0.76, -0.82, 0.06, railOpts),
        _mkStation('S2', '좌 주익 습식', 'external', -0.56, -0.58, 0.02, wingWet, { wet: true }),
        _mkStation('S2B', '좌 내측 레일', 'external', -0.44, -0.44, -0.10, railOpts),
        _mkStation('F-LF', '동체 좌전방 반매립', 'external', -0.22, -0.22, -0.08, fusOpts),
        _mkStation('F-LA', '동체 좌후방 반매립', 'external', -0.22, -0.22, 0.22, fusOpts),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clOpts, { wet: true }),
        _mkStation('F-RF', '동체 우전방 반매립', 'external', 0.22, 0.22, -0.08, fusOpts),
        _mkStation('F-RA', '동체 우후방 반매립', 'external', 0.22, 0.22, 0.22, fusOpts),
        _mkStation('S8B', '우 내측 레일', 'external', 0.44, 0.44, -0.10, railOpts),
        _mkStation('S8', '우 주익 습식', 'external', 0.56, 0.58, 0.02, wingWet, { wet: true }),
        _mkStation('S8A', '우 외측 레일', 'external', 0.76, 0.82, 0.06, railOpts),
      );
      break;
    }

    case 'f15ex': {
      // 실기 F-15EX AMBER 공식 22발 AMRAAM 고증: 외익 AIM-9 4 + AMBER 주익 4x2 + CFT 전방 4x2 + 후방 2x2 + 중앙 2 = 22발, JASSM 최대 5발
      const outRail = [_mkOpt('aim9', 2)];
      const amberWing = [_mkOpt('aim120', 4), _mkOpt('aim120', 2), _mkOpt('droptank', 1), _mkOpt('jassm', 1), _mkOpt('mk84', 2), _mkOpt('agm', 2), _mkOpt('ashm', 1)];
      const cftFwd = [_mkOpt('aim120', 4), _mkOpt('aim120', 2), _mkOpt('mk84', 2), _mkOpt('jassm', 1), _mkOpt('agm', 2), _mkOpt('ashm', 1)];
      const cftAft = [_mkOpt('aim120', 2), _mkOpt('mk84', 2), _mkOpt('agm', 1), _mkOpt('ashm', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('jassm', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('S1', '좌 외익 스테이션', 'external', -0.86, -0.88, 0.08, outRail),
        _mkStation('S2', '좌 주익 AMBER 습식', 'external', -0.58, -0.60, 0.02, amberWing, { wet: true }),
        _mkStation('LCFT-F', '좌 CFT 전방 랙', 'external', -0.26, -0.26, -0.12, cftFwd),
        _mkStation('LCFT-A', '좌 CFT 후방 랙', 'external', -0.24, -0.24, 0.14, cftAft),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.06, clOpts, { wet: true }),
        _mkStation('RCFT-F', '우 CFT 전방 랙', 'external', 0.26, 0.26, -0.12, cftFwd),
        _mkStation('RCFT-A', '우 CFT 후방 랙', 'external', 0.24, 0.24, 0.14, cftAft),
        _mkStation('S8', '우 주익 AMBER 습식', 'external', 0.58, 0.60, 0.02, amberWing, { wet: true }),
        _mkStation('S9', '우 외익 스테이션', 'external', 0.86, 0.88, 0.08, outRail),
      );
      break;
    }

    case 'f18c': {
      // 실기 F/A-18C 레거시 호넷 고증: 9스테이션 (익단 2 + 주익 4 + 동체 측면 2 + 중앙 1, 최대 13,700lb, LRASM 미탑재)
      const tipOpts = [_mkOpt('aim9', 1)];
      const outOpts = [_mkOpt('aim120', 2), _mkOpt('aim7', 1), _mkOpt('aim9', 1), _mkOpt('agm', 1), _mkOpt('mk83', 1), _mkOpt('mk84', 1), _mkOpt('cbu87', 1), _mkOpt('apkws', 7)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('aim7', 1), _mkOpt('ashm', 1), _mkOpt('agm', 1), _mkOpt('mk83', 1), _mkOpt('mk84', 1), _mkOpt('cbu87', 1), _mkOpt('apkws', 7)];
      const cheek = [_mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('mk83', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('S1', '좌 익단 S1', 'external', -0.96, -0.92, 0.10, tipOpts),
        _mkStation('S2', '좌 외익 S2', 'external', -0.68, -0.66, 0.03, outOpts),
        _mkStation('S3', '좌 내익 습식 S3', 'external', -0.40, -0.38, -0.02, inWet, { wet: true }),
        _mkStation('S4L', '좌 동체 측면', 'external', -0.18, -0.18, -0.14, cheek),
        _mkStation('S5C', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clOpts, { wet: true }),
        _mkStation('S6R', '우 동체 측면', 'external', 0.18, 0.18, -0.14, cheek),
        _mkStation('S7', '우 내익 습식 S7', 'external', 0.40, 0.38, -0.02, inWet, { wet: true }),
        _mkStation('S8', '우 외익 S8', 'external', 0.68, 0.66, 0.03, outOpts),
        _mkStation('S9', '우 익단 S9', 'external', 0.96, 0.92, 0.10, tipOpts),
      );
      break;
    }

    case 'f18':
    case 'ea18g': {
      // 실기 F/A-18E: 11스테이션, AIM-120 최대 12발, LRASM 4발 / EA-18G: 익단 AN/ALQ-218 고정으로 9무장 스테이션
      const isG = k === 'ea18g';
      const tipOpts = [_mkOpt('aim9', 1)];
      const outOpts = isG
        ? [_mkOpt('aim120', 2), _mkOpt('aargm', 1)]
        : [_mkOpt('aim120', 2), _mkOpt('aim7', 1), _mkOpt('aim9', 1), _mkOpt('agm', 1), _mkOpt('apkws', 7), _mkOpt('mk84', 1)];
      const midWet = isG
        ? [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('aargm', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('aim174', 1), _mkOpt('aim7', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1), _mkOpt('mk84', 1), _mkOpt('agm', 1), _mkOpt('apkws', 7)];
      const inWet = isG
        ? [_mkOpt('droptank', 1), _mkOpt('aargm', 1), _mkOpt('aim120', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('aim174', 1), _mkOpt('mk84', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1), _mkOpt('aim120', 1)];
      const cheek = isG ? [_mkOpt('aim120', 1)] : [_mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const clOpts = isG ? [_mkOpt('droptank', 1)] : [_mkOpt('droptank', 1), _mkOpt('mk84', 1)];
      if (!isG) S.push(_mkStation('S1', '좌 익단 S1', 'external', -0.96, -0.92, 0.10, tipOpts));
      S.push(
        _mkStation('S2', '좌 외익 S2', 'external', -0.76, -0.74, 0.04, outOpts),
        _mkStation('S3', '좌 중익 습식 S3', 'external', -0.56, -0.54, 0.00, midWet, { wet: true }),
        _mkStation('S4', '좌 내익 습식 S4', 'external', -0.36, -0.34, -0.02, inWet, { wet: true }),
        _mkStation('S5L', '좌 동체 측면', 'external', -0.18, -0.18, -0.14, cheek),
        _mkStation('S6C', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clOpts, { wet: true }),
        _mkStation('S7R', '우 동체 측면', 'external', 0.18, 0.18, -0.14, cheek),
        _mkStation('S8', '우 내익 습식 S8', 'external', 0.36, 0.34, -0.02, inWet, { wet: true }),
        _mkStation('S9', '우 중익 습식 S9', 'external', 0.56, 0.54, 0.00, midWet, { wet: true }),
        _mkStation('S10', '우 외익 S10', 'external', 0.76, 0.74, 0.04, outOpts),
      );
      if (!isG) S.push(_mkStation('S11', '우 익단 S11', 'external', 0.96, 0.92, 0.10, tipOpts));
      break;
    }

    case 'f22': {
      // 실기 F-22A 고증: 내부 측창 AIM-9 2발 + 내부 주창 AIM-120 6발 또는 SDB 8발 + 외부 Beast 4스테이션(내익 습식 2)
      const sideBay = [_mkOpt('aim9', 1)];
      const mainBay = [_mkOpt('aim120', 3), _mkOpt('aim120', 1), _mkOpt('sdb', 4)];
      const extWet = [_mkOpt('droptank', 1), _mkOpt('aim120', 2)];
      const extOut = [_mkOpt('aim120', 2)];
      S.push(
        _mkStation('IB-L', '내부 좌측창 Side Bay', 'internal', -0.16, -0.38, 0.52, sideBay),
        _mkStation('IB-CL', '내부 중앙좌창 Main L', 'internal', -0.06, -0.13, 0.52, mainBay),
        _mkStation('IB-CR', '내부 중앙우창 Main R', 'internal', 0.06, 0.13, 0.52, mainBay),
        _mkStation('IB-R', '내부 우측창 Side Bay', 'internal', 0.16, 0.38, 0.52, sideBay),
        _mkStation('EX-L2', '외부 좌 외익 Beast', 'external', -0.68, -0.68, 0.06, extOut),
        _mkStation('EX-L1', '외부 좌 내익 습식 Beast', 'external', -0.40, -0.40, 0.02, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 습식 Beast', 'external', 0.40, 0.40, 0.02, extWet, { wet: true }),
        _mkStation('EX-R2', '외부 우 외익 Beast', 'external', 0.68, 0.68, 0.06, extOut),
      );
      break;
    }

    case 'f35c':
    case 'f35b': {
      // 실기 F-35C/B 고증: F-35C만 Sidekick 6발 대응, 외익 스테이션 1·11은 AIM-9X 전용 레일
      const isB = k === 'f35b';
      const innerAam = f35Sidekick ? [_mkOpt('aim120', 2), _mkOpt('aim120', 1)] : [_mkOpt('aim120', 1)];
      const innerHeavy = isB
        ? [_mkOpt('aim120', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4)]
        : [_mkOpt('aim120', 1), _mkOpt('gbu31', 1), _mkOpt('aargm', 1), _mkOpt('sdb', 4)];
      const extOut = [_mkOpt('aim9', 1)];
      const extMid = isB
        ? [_mkOpt('aim120', 1), _mkOpt('mk83', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4)]
        : [_mkOpt('aim120', 1), _mkOpt('gbu31', 1), _mkOpt('aargm', 1), _mkOpt('sdb', 4)];
      const extIn = isB
        ? [_mkOpt('droptank', 1), _mkOpt('mk83', 1), _mkOpt('gbu32', 1), _mkOpt('aim120', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('gbu31', 1), _mkOpt('aargm', 1), _mkOpt('aim120', 1)];
      S.push(
        _mkStation('IB-L1', f35Sidekick ? '내부 좌-1 Sidekick' : '내부 좌-1', 'internal', -0.14, -0.38, 0.52, innerAam),
        _mkStation('IB-L2', '내부 좌-2 중무장창', 'internal', -0.08, -0.13, 0.52, innerHeavy),
        _mkStation('IB-R2', '내부 우-2 중무장창', 'internal', 0.08, 0.13, 0.52, innerHeavy),
        _mkStation('IB-R1', f35Sidekick ? '내부 우-1 Sidekick' : '내부 우-1', 'internal', 0.14, 0.38, 0.52, innerAam),
        _mkStation('EX-L3', '외부 좌 외익 Beast', 'external', -0.82, -0.82, 0.08, extOut),
        _mkStation('EX-L2', '외부 좌 중익 Beast', 'external', -0.58, -0.58, 0.03, extMid),
        _mkStation('EX-L1', '외부 좌 내익 습식 Beast', 'external', -0.35, -0.35, -0.01, extIn, { wet: true }),
        _mkStation('EX-CL', '외부 중앙 건포드 Beast', 'external', 0.0, 0.0, 0.12, [_mkOpt('gunPod', 1)]),
        _mkStation('EX-R1', '외부 우 내익 습식 Beast', 'external', 0.35, 0.35, -0.01, extIn, { wet: true }),
        _mkStation('EX-R2', '외부 우 중익 Beast', 'external', 0.58, 0.58, 0.03, extMid),
        _mkStation('EX-R3', '외부 우 외익 Beast', 'external', 0.82, 0.82, 0.08, extOut),
      );
      break;
    }

    case 'su27':
    case 'su33':
    case 'su35': {
      // 실기 플랭커 고증: Su-27S/Su-33은 R-73 + R-27ER/ET, Su-35S만 내익 습식 + R-77-1 최대 12발
      const is35 = k === 'su35';
      const is33 = k === 'su33';
      const tipOpts = [_mkOpt('r73', 1)];
      const outOpts = is35
        ? [_mkOpt('r73', 1), _mkOpt('aim120', 1)]
        : [_mkOpt('r73', 1), _mkOpt('fab250', 2), _mkOpt('s8kom', 20), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const midOpts = is35
        ? [_mkOpt('aim120', 1), _mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('ashm', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)]
        : is33
          ? [_mkOpt('r73', 1), _mkOpt('r27et', 1), _mkOpt('r27er', 1), _mkOpt('fab500', 1), _mkOpt('fab250', 2), _mkOpt('s8kom', 20), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)]
          : [_mkOpt('r73', 1), _mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('fab500', 1), _mkOpt('fab250', 2), _mkOpt('s8kom', 20), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const inOpts = is35
        ? (su35R37
          ? [_mkOpt('droptank', 1), _mkOpt('aim120', 1), _mkOpt('r37', 1), _mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('fab1500', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('ashm', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)]
          : [_mkOpt('droptank', 1), _mkOpt('aim120', 1), _mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('fab1500', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('ashm', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)])
        : [_mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('fab500', 1), _mkOpt('fab250', 2), _mkOpt('s8kom', 20), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const intakeOpts = is35
        ? (su35R37 ? [_mkOpt('aim120', 1), _mkOpt('r37', 1), _mkOpt('r27er', 1), _mkOpt('fab1500', 1)] : [_mkOpt('aim120', 1), _mkOpt('r27er', 1), _mkOpt('fab1500', 1)])
        : [_mkOpt('r27er', 1), _mkOpt('r27et', 1)];
      const clOpts = is35
        ? [_mkOpt('aim120', 2), _mkOpt('r27er', 2), _mkOpt('fab1500', 3), _mkOpt('fab1500', 1)]
        : [_mkOpt('r27er', 2), _mkOpt('fab500', 4), _mkOpt('fab500', 2)];
      S.push(
        _mkStation('S1', '좌 익단 S1', 'external', -0.96, -0.92, 0.12, tipOpts),
        _mkStation('S2', '좌 외익 S2', 'external', -0.76, -0.74, 0.06, outOpts),
        _mkStation('S3', '좌 중익 S3', 'external', -0.56, -0.54, 0.01, midOpts),
        _mkStation('S4', is35 ? '좌 내익 습식 S4' : '좌 내익 S4', 'external', -0.36, -0.35, -0.02, inOpts, { wet: is35 }),
        _mkStation('S5', '좌 흡입구 하부', 'external', -0.18, -0.18, -0.12, intakeOpts),
        _mkStation('CL', '동체 중앙 텐덤', 'external', 0.0, 0.0, 0.14, clOpts),
        _mkStation('S6', '우 흡입구 하부', 'external', 0.18, 0.18, -0.12, intakeOpts),
        _mkStation('S7', is35 ? '우 내익 습식 S7' : '우 내익 S7', 'external', 0.36, 0.35, -0.02, inOpts, { wet: is35 }),
        _mkStation('S8', '우 중익 S8', 'external', 0.56, 0.54, 0.01, midOpts),
        _mkStation('S9', '우 외익 S9', 'external', 0.76, 0.74, 0.06, outOpts),
        _mkStation('S10', '우 익단 S10', 'external', 0.96, 0.92, 0.12, tipOpts),
      );
      break;
    }

    case 'su24': {
      // 실기 Su-24M 고증: 습식 3개, 자위용 R-60M 외익 탑재, FAB-1500 최대 3발, Kh-59 최대 4발, UMPK-500, RBK-500 / PBK-500U
      const outOpts = [_mkOpt('r60m', 2), _mkOpt('r60m', 1), _mkOpt('umpk500', 1), _mkOpt('fab500', 1), _mkOpt('rbk500', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const midWet = [_mkOpt('droptank', 1), _mkOpt('kh59', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('fab500', 2), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 1), _mkOpt('ashm', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const inOpts = [_mkOpt('kh59', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('fab1500', 1), _mkOpt('fab500', 1), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 1), _mkOpt('ashm', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('fab1500', 2), _mkOpt('fab1500', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('fab500', 2), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 1)];
      const clDry = [_mkOpt('fab1500', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('fab500', 2), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 1)];
      S.push(
        _mkStation('S1', '좌 가변익 외측', 'external', -0.82, -0.82, 0.08, outOpts),
        _mkStation('S2', '좌 주익 습식', 'external', -0.56, -0.56, 0.02, midWet, { wet: true }),
        _mkStation('S3', '좌 글러브 내익', 'external', -0.32, -0.32, -0.04, inOpts),
        _mkStation('CL-L', '동체 좌하부 습식', 'external', -0.12, -0.12, 0.12, clWet, { wet: true }),
        _mkStation('CL-R', '동체 우하부', 'external', 0.12, 0.12, 0.12, clDry),
        _mkStation('S6', '우 글러브 내익', 'external', 0.32, 0.32, -0.04, inOpts),
        _mkStation('S7', '우 주익 습식', 'external', 0.56, 0.56, 0.02, midWet, { wet: true }),
        _mkStation('S8', '우 가변익 외측', 'external', 0.82, 0.82, 0.08, outOpts),
      );
      break;
    }

    case 'su34': {
      // 실기 Su-34 고증: 익단 R-73 단발, 주익 AKU-170/AKU-58 단발(R-77-1/Kh-59/Kh-29/Kh-35 각 1발), 폭탄 MBD3-U6 다연장 & 중앙 텐덤 2발
      const tipOpts = [_mkOpt('r73', 1)];
      const outOpts = [_mkOpt('r73', 1), _mkOpt('aim120', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('kh29', 1), _mkOpt('rbk500', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const midWet = [_mkOpt('droptank', 1), _mkOpt('aim120', 1), _mkOpt('kh59', 1), _mkOpt('kh29', 1), _mkOpt('kab500', 2), _mkOpt('umpk1500', 1), _mkOpt('fab1500', 1), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 1), _mkOpt('ashm', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const inOpts = [_mkOpt('aim120', 1), _mkOpt('kh59', 1), _mkOpt('kh29', 1), _mkOpt('kab500', 2), _mkOpt('fab1500', 1), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 1), _mkOpt('ashm', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('umpk1500', 1), _mkOpt('fab1500', 2), _mkOpt('fab1500', 1), _mkOpt('rbk500', 4), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 2)];
      S.push(
        _mkStation('S1', '좌 익단', 'external', -0.94, -0.90, 0.10, tipOpts),
        _mkStation('S2', '좌 외익', 'external', -0.72, -0.70, 0.04, outOpts),
        _mkStation('S3', '좌 중익 습식', 'external', -0.50, -0.50, 0.00, midWet, { wet: true }),
        _mkStation('S4', '좌 내익', 'external', -0.28, -0.28, -0.04, inOpts),
        _mkStation('CL', '동체 중앙 텐덤 습식', 'external', 0.0, 0.0, 0.14, clOpts, { wet: true }),
        _mkStation('S6', '우 내익', 'external', 0.28, 0.28, -0.04, inOpts),
        _mkStation('S7', '우 중익 습식', 'external', 0.50, 0.50, 0.00, midWet, { wet: true }),
        _mkStation('S8', '우 외익', 'external', 0.72, 0.70, 0.04, outOpts),
        _mkStation('S9', '우 익단', 'external', 0.94, 0.90, 0.10, tipOpts),
      );
      break;
    }

    case 'su57': {
      // 실기 Su-57 고증: 내부 측창 R-74M2 각 1발(총 2발) + 전·후방 대형 주창(각 2발) + 외부 단발 Beast 스테이션
      const sideBay = [_mkOpt('r73', 1)];
      const mainBay = [_mkOpt('aim120', 2), _mkOpt('r37', 2), _mkOpt('kh69', 2)];
      const extOut = [_mkOpt('r73', 1), _mkOpt('aim120', 1)];
      const extWet = [_mkOpt('droptank', 1), _mkOpt('aim120', 1), _mkOpt('r37', 1), _mkOpt('kh69', 1), _mkOpt('ashm', 1)];
      S.push(
        _mkStation('IB-SL', '내부 좌측창 Side Bay', 'internal', -0.18, -0.38, 0.52, sideBay),
        _mkStation('IB-MF', '내부 전방창 Main Fwd', 'internal', 0.0, -0.12, 0.52, mainBay),
        _mkStation('IB-MA', '내부 후방창 Main Aft', 'internal', 0.0, 0.12, 0.52, mainBay),
        _mkStation('IB-SR', '내부 우측창 Side Bay', 'internal', 0.18, 0.38, 0.52, sideBay),
        _mkStation('EX-L2', '외부 좌 외익 Beast', 'external', -0.70, -0.72, 0.06, extOut),
        _mkStation('EX-L1', '외부 좌 내익 습식 Beast', 'external', -0.40, -0.42, 0.01, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 습식 Beast', 'external', 0.40, 0.42, 0.01, extWet, { wet: true }),
        _mkStation('EX-R2', '외부 우 외익 Beast', 'external', 0.70, 0.72, 0.06, extOut),
      );
      break;
    }

    case 'mig31': {
      // 실기 MiG-31BM 고증: 동체 반매립 AKU-410/620 4곳 각 1발 + 내익 2곳 각 1발 = R-37M 최대 6발, 외익 단발 R-73/R-77
      const outOpts = [_mkOpt('r73', 1), _mkOpt('aim120', 1), _mkOpt('kh31p', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('aim120', 1), _mkOpt('r37', 1), _mkOpt('kh31p', 1)];
      const bellyFwd = [_mkOpt('r37', 1), _mkOpt('aim120', 1), _mkOpt('kh31p', 1)];
      const bellyAft = [_mkOpt('r37', 1), _mkOpt('aim120', 1), _mkOpt('kh31p', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익', 'external', -0.76, -0.78, 0.06, outOpts),
        _mkStation('W-L1', '좌 내익 습식', 'external', -0.48, -0.50, 0.00, inWet, { wet: true }),
        _mkStation('B-L1', '동체 반매립 좌전', 'external', -0.18, -0.22, -0.14, bellyFwd),
        _mkStation('B-L2', '동체 반매립 좌후', 'external', -0.18, -0.18, 0.14, bellyAft),
        _mkStation('B-R1', '동체 반매립 우전', 'external', 0.18, 0.22, -0.14, bellyFwd),
        _mkStation('B-R2', '동체 반매립 우후', 'external', 0.18, 0.18, 0.14, bellyAft),
        _mkStation('W-R1', '우 내익 습식', 'external', 0.48, 0.50, 0.00, inWet, { wet: true }),
        _mkStation('W-R2', '우 외익', 'external', 0.76, 0.78, 0.06, outOpts),
      );
      break;
    }

    case 'mig31k': {
      S.push(
        _mkStation('W-L1', '좌 내익 습식', 'external', -0.48, -0.52, 0.02, [_mkOpt('droptank', 1)], { wet: true }),
        _mkStation('CL-KH47', '동체 중앙 극초음속 파일런', 'external', 0.0, 0.0, 0.08, [_mkOpt('kh47', 1)]),
        _mkStation('W-R1', '우 내익 습식', 'external', 0.48, 0.52, 0.02, [_mkOpt('droptank', 1)], { wet: true }),
      );
      break;
    }

    case 'mig29smt': {
      // 실기 MiG-29SMT 고증: 주익 6스테이션 단발 APU-73/AKU-170(공대공 최대 6발), UMPK-500/KAB-500/Kh-31P/Kh-35
      const outOpts = [_mkOpt('r73', 1), _mkOpt('r77_1', 1)];
      const midOpts = [_mkOpt('r77_1', 1), _mkOpt('r73', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('fab500', 1), _mkOpt('kh31p', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('r77_1', 1), _mkOpt('r27er', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('kh31p', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('fab500', 2), _mkOpt('ashm', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('umpk500', 2), _mkOpt('fab500', 2)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.82, -0.82, 0.08, outOpts),
        _mkStation('S2', '좌 중익 S2', 'external', -0.58, -0.58, 0.02, midOpts),
        _mkStation('S3', '좌 내익 습식 S3', 'external', -0.34, -0.34, -0.02, inWet, { wet: true }),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clOpts, { wet: true }),
        _mkStation('S4', '우 내익 습식 S4', 'external', 0.34, 0.34, -0.02, inWet, { wet: true }),
        _mkStation('S5', '우 중익 S5', 'external', 0.58, 0.58, 0.02, midOpts),
        _mkStation('S6', '우 외익 S6', 'external', 0.82, 0.82, 0.08, outOpts),
      );
      break;
    }

    case 'su25sm3': {
      // 실기 Su-25TM 고증: 10스테이션, 외측 AAM 레일 S1/S10만 R-73 자위 2발, 9K121 비흐르 5~8연장 x2(S3/S8, 최대 16발)
      const tipOpts = [_mkOpt('r73', 1)];
      const outOpts = [_mkOpt('s8kom', 20), _mkOpt('umpk500', 1), _mkOpt('fab500', 1), _mkOpt('fab250', 2), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const vikhrOpts = [_mkOpt('vikhr', 8), _mkOpt('vikhr', 6), _mkOpt('vikhr', 5), _mkOpt('s8kom', 20), _mkOpt('umpk500', 1), _mkOpt('kh29', 1), _mkOpt('kab500', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('umpk500', 1), _mkOpt('s8kom', 20), _mkOpt('fab500', 1), _mkOpt('kab500', 1), _mkOpt('kh29', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const innerOpts = [_mkOpt('umpk500', 1), _mkOpt('s8kom', 20), _mkOpt('fab500', 1), _mkOpt('fab250', 2), _mkOpt('kab500', 1)];
      S.push(
        _mkStation('S1', '좌 익단 AAM S1', 'external', -0.94, -0.92, 0.08, tipOpts),
        _mkStation('S2', '좌 외익 S2', 'external', -0.74, -0.74, 0.04, outOpts),
        _mkStation('S3', '좌 중외익 S3', 'external', -0.56, -0.56, 0.00, vikhrOpts),
        _mkStation('S4', '좌 중내익 습식 S4', 'external', -0.38, -0.38, -0.02, inWet, { wet: true }),
        _mkStation('S5', '좌 내익 S5', 'external', -0.22, -0.22, -0.04, innerOpts),
        _mkStation('S6', '우 내익 S6', 'external', 0.22, 0.22, -0.04, innerOpts),
        _mkStation('S7', '우 중내익 습식 S7', 'external', 0.38, 0.38, -0.02, inWet, { wet: true }),
        _mkStation('S8', '우 중외익 S8', 'external', 0.56, 0.56, 0.00, vikhrOpts),
        _mkStation('S9', '우 외익 S9', 'external', 0.74, 0.74, 0.04, outOpts),
        _mkStation('S10', '우 익단 AAM S10', 'external', 0.94, 0.92, 0.08, tipOpts),
      );
      break;
    }

    case 'a10': {
      // 실기 A-10C 고증: 11스테이션, AGM-65 매버릭은 S3/S9 3연장 LAU-88 최대 6발, Mk-84는 내측 중하중 5스테이션, 로켓은 외·중익 4스테이션
      const tipOpts = [_mkOpt('aim9m', 2), _mkOpt('aim9m', 1)];
      const outOpts = [_mkOpt('hydra70', 19), _mkOpt('cbu87', 1), _mkOpt('apkws', 7)];
      const midOpts = [_mkOpt('agm', 3), _mkOpt('agm', 2), _mkOpt('agm', 1), _mkOpt('hydra70', 19), _mkOpt('cbu87', 1), _mkOpt('apkws', 7)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('cbu87', 1), _mkOpt('mk84', 1)];
      const bellyOpts = [_mkOpt('cbu87', 1), _mkOpt('mk84', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('S1', '좌 외익 AAM S1', 'external', -0.94, -0.92, 0.04, tipOpts),
        _mkStation('S2', '좌 외중익 S2', 'external', -0.76, -0.74, 0.02, outOpts),
        _mkStation('S3', '좌 중익 S3', 'external', -0.58, -0.56, 0.00, midOpts),
        _mkStation('S4', '좌 내중익 습식 S4', 'external', -0.40, -0.38, -0.02, inWet, { wet: true }),
        _mkStation('S5', '좌 내익 S5', 'external', -0.22, -0.22, -0.04, bellyOpts),
        _mkStation('S6', '동체 중앙 습식 S6', 'external', 0.0, 0.0, 0.14, clOpts, { wet: true }),
        _mkStation('S7', '우 내익 S7', 'external', 0.22, 0.22, -0.04, bellyOpts),
        _mkStation('S8', '우 내중익 습식 S8', 'external', 0.40, 0.38, -0.02, inWet, { wet: true }),
        _mkStation('S9', '우 중익 S9', 'external', 0.58, 0.56, 0.00, midOpts),
        _mkStation('S10', '우 외중익 S10', 'external', 0.76, 0.74, 0.02, outOpts),
        _mkStation('S11', '우 외익 AAM S11', 'external', 0.94, 0.92, 0.04, tipOpts),
      );
      break;
    }

    case 'rafale':
    case 'rafale_f5': {
      // 실기 라팔 고증: 외익 S2/S9 AAM, 중·내익 습식 5개, 미티어/SCALP/AASM/엑조세 완전 대응
      const isF5 = k === 'rafale_f5';
      const tipOpts = [_mkOpt('mica_ir', 1), _mkOpt('mica_em', 1)];
      const outOpts = [_mkOpt('mica_ir', 1), _mkOpt('mica_em', 1)];
      const midWet = isF5
        ? [_mkOpt('droptank', 1), _mkOpt('scalp', 1), _mkOpt('aasm', 3), _mkOpt('aasm', 2), _mkOpt('aasm', 1), _mkOpt('ashm', 1), _mkOpt('mica_em', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('aasm', 2), _mkOpt('ashm', 1), _mkOpt('mica_em', 1)];
      const inWet = isF5
        ? [_mkOpt('droptank', 1), _mkOpt('scalp', 1), _mkOpt('aasm', 3), _mkOpt('aasm', 2), _mkOpt('aasm', 1), _mkOpt('ashm', 1), _mkOpt('meteor_s3', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('aasm', 2), _mkOpt('ashm', 1), _mkOpt('meteor_s3', 1)];
      const cheek = [_mkOpt('meteor_s3', 1), _mkOpt('mica_em', 1)];
      const clOpts = isF5
        ? [_mkOpt('droptank', 1), _mkOpt('mica_em', 1), _mkOpt('aasm', 2), _mkOpt('scalp', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('aasm', 2), _mkOpt('mica_em', 1)];
      S.push(
        _mkStation('S1', '좌 익단', 'external', -0.94, -0.92, 0.14, tipOpts),
        _mkStation('S2', '좌 외익', 'external', -0.74, -0.72, 0.08, outOpts),
        _mkStation('S3', '좌 중익 습식', 'external', -0.52, -0.52, 0.02, midWet, { wet: true }),
        _mkStation('S4', '좌 내익 습식', 'external', -0.32, -0.32, -0.02, inWet, { wet: true }),
        _mkStation('FL', '좌 동체 측면', 'external', -0.16, -0.16, -0.14, cheek),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clOpts, { wet: true }),
        _mkStation('FR', '우 동체 측면', 'external', 0.16, 0.16, -0.14, cheek),
        _mkStation('S7', '우 내익 습식', 'external', 0.32, 0.32, -0.02, inWet, { wet: true }),
        _mkStation('S8', '우 중익 습식', 'external', 0.52, 0.52, 0.02, midWet, { wet: true }),
        _mkStation('S9', '우 외익', 'external', 0.74, 0.72, 0.08, outOpts),
        _mkStation('S10', '우 익단', 'external', 0.94, 0.92, 0.14, tipOpts),
      );
      break;
    }

    case 'ef2000': {
      // 실기 유로파이터 타이푼 고증: 반매립 4발 + 중익 2발 = 미티어/AMRAAM 최대 6발, 외익 IRIS-T 단발, 내익 Storm Shadow/SCALP 단발, 중앙 연료탱크/GBU-32 단발
      const outOpts = [_mkOpt('iris_t', 1)];
      const midOpts = [_mkOpt('iris_t', 1), _mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('taurus', 1), _mkOpt('scalp', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('sdb', 4)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('scalp', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('sdb', 4)];
      const semi = [_mkOpt('meteor', 1), _mkOpt('aim120', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('gbu32', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('W-L3', '좌 외익 S1', 'external', -0.88, -0.88, 0.10, outOpts),
        _mkStation('W-L2', '좌 중익 S2', 'external', -0.64, -0.64, 0.04, midOpts),
        _mkStation('W-L1', '좌 내익 습식 S3', 'external', -0.40, -0.40, -0.01, inWet, { wet: true }),
        _mkStation('SC-L1', '반매립 좌전', 'external', -0.18, -0.20, -0.14, semi),
        _mkStation('SC-L2', '반매립 좌후', 'external', -0.18, -0.18, 0.14, semi),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.02, clOpts, { wet: true }),
        _mkStation('SC-R1', '반매립 우전', 'external', 0.18, 0.20, -0.14, semi),
        _mkStation('SC-R2', '반매립 우후', 'external', 0.18, 0.18, 0.14, semi),
        _mkStation('W-R1', '우 내익 습식 S11', 'external', 0.40, 0.40, -0.01, inWet, { wet: true }),
        _mkStation('W-R2', '우 중익 S12', 'external', 0.64, 0.64, 0.04, midOpts),
        _mkStation('W-R3', '우 외익 S13', 'external', 0.88, 0.88, 0.10, outOpts),
      );
      break;
    }

    case 'j20': {
      // 실기 J-20 고증: 내부 측창 PL-10 2발 + 내부 주창 PL-15/PL-12 최대 6발 또는 LS-6 4발, 외부 습식 2 포함 4스테이션
      const sideBay = [_mkOpt('pl10', 1)];
      const mainBay = [_mkOpt('pl15', 3), _mkOpt('pl15', 2), _mkOpt('pl12', 2), _mkOpt('ls6', 2), _mkOpt('type500', 1)];
      const extWet = [_mkOpt('droptank', 1), _mkOpt('pl15', 2), _mkOpt('pl12', 2), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('pl17', 1)]; // PL-17은 외부 내익 전용
      const extOut = [_mkOpt('pl15', 2), _mkOpt('pl12', 2)];
      S.push(
        _mkStation('IB-L', '내부 좌측창 PL-10', 'internal', -0.18, -0.38, 0.52, sideBay),
        _mkStation('IB-CL', '내부 중앙좌창', 'internal', -0.06, -0.13, 0.52, mainBay),
        _mkStation('IB-CR', '내부 중앙우창', 'internal', 0.06, 0.13, 0.52, mainBay),
        _mkStation('IB-R', '내부 우측창 PL-10', 'internal', 0.18, 0.38, 0.52, sideBay),
        _mkStation('EX-L2', '외부 좌 외익 Beast', 'external', -0.68, -0.68, 0.06, extOut),
        _mkStation('EX-L1', '외부 좌 내익 습식 Beast', 'external', -0.40, -0.40, 0.02, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 습식 Beast', 'external', 0.40, 0.40, 0.02, extWet, { wet: true }),
        _mkStation('EX-R2', '외부 우 외익 Beast', 'external', 0.68, 0.68, 0.06, extOut),
      );
      break;
    }

    case 'kf21':
    case 'kf21_b2': {
      const isB2 = k === 'kf21_b2';
      // KAI 공식 10개 스테이션 고증: 동체 반매립 4발 + 내익 습식 2발 = 미티어 최대 6발, 외익 S9/S2는 IRIS-T 및 Block II 경량 공대지 전용
      const tipOpts = [_mkOpt('iris_t', 1)];
      const outOpts = isB2
        ? [_mkOpt('iris_t', 1), _mkOpt('cheonryong', 1), _mkOpt('kggb', 1), _mkOpt('cbu105', 1), _mkOpt('sdb', 4)]
        : [_mkOpt('iris_t', 1)];
      const inWet = isB2
        ? [_mkOpt('droptank', 1), _mkOpt('meteor', 1), _mkOpt('cheonryong', 1), _mkOpt('kggb', 2), _mkOpt('cbu105', 2), _mkOpt('sdb', 4)]
        : [_mkOpt('droptank', 1), _mkOpt('meteor', 1)];
      const semi = [_mkOpt('meteor', 1)];
      S.push(
        _mkStation('S10', '좌 익단 S10', 'external', -0.96, -0.92, 0.12, tipOpts),
        _mkStation('S9', '좌 외익 S9', 'external', -0.72, -0.70, 0.06, outOpts),
        _mkStation('S8', '좌 내익 습식 S8', 'external', -0.46, -0.46, 0.00, inWet, { wet: true }),
        _mkStation('S7', '반매립 #7 좌전', 'external', -0.20, -0.22, -0.14, semi),
        _mkStation('S6', '반매립 #6 좌후', 'external', -0.16, -0.16, 0.14, semi),
        _mkStation('S5', '반매립 #5 우후', 'external', 0.16, 0.16, 0.14, semi),
        _mkStation('S4', '반매립 #4 우전', 'external', 0.20, 0.22, -0.14, semi),
        _mkStation('S3', '우 내익 습식 S3', 'external', 0.46, 0.46, 0.00, inWet, { wet: true }),
        _mkStation('S2', '우 외익 S2', 'external', 0.72, 0.70, 0.06, outOpts),
        _mkStation('S1', '우 익단 S1', 'external', 0.96, 0.92, 0.12, tipOpts),
      );
      break;
    }

    case 'kf21_b3': {
      // KF-21 Block III: 내부 주무장창 미티어 최대 6발(클린 스텔스) 또는 SDB 8발, 외부 Beast 파일런은 공대지·드롭탱크·익단 IRIS-T 전용
      const sideBay = [_mkOpt('iris_t', 1)];
      const mainBay = [_mkOpt('meteor', 3), _mkOpt('meteor', 2), _mkOpt('meteor', 1), _mkOpt('sdb', 4)];
      const extTip = [_mkOpt('iris_t', 1)];
      const extOut = [_mkOpt('cheonryong', 1), _mkOpt('kggb', 1), _mkOpt('cbu105', 1)];
      const extWet = [_mkOpt('droptank', 1), _mkOpt('cheonryong', 1), _mkOpt('kggb', 2), _mkOpt('cbu105', 2), _mkOpt('sdb', 4)];
      S.push(
        _mkStation('IB-L', '내부 좌측창 IRIS-T', 'internal', -0.18, -0.38, 0.52, sideBay),
        _mkStation('IB-CL', '내부 중앙좌창', 'internal', -0.06, -0.13, 0.52, mainBay),
        _mkStation('IB-CR', '내부 중앙우창', 'internal', 0.06, 0.13, 0.52, mainBay),
        _mkStation('IB-R', '내부 우측창 IRIS-T', 'internal', 0.18, 0.38, 0.52, sideBay),
        _mkStation('EX-S10', '외부 좌 익단 Beast', 'external', -0.94, -0.90, 0.12, extTip),
        _mkStation('EX-S9', '외부 좌 외익 Beast', 'external', -0.68, -0.68, 0.05, extOut),
        _mkStation('EX-S8', '외부 좌 내익 습식 Beast', 'external', -0.42, -0.42, 0.00, extWet, { wet: true }),
        _mkStation('EX-S3', '외부 우 내익 습식 Beast', 'external', 0.42, 0.42, 0.00, extWet, { wet: true }),
        _mkStation('EX-S2', '외부 우 외익 Beast', 'external', 0.68, 0.68, 0.05, extOut),
        _mkStation('EX-S1', '외부 우 익단 Beast', 'external', 0.94, 0.90, 0.12, extTip),
      );
      break;
    }

    case 'tu22': {
      // 실기 Tu-22M3: 좌우 글러브 파일런 Kh-22/32/47 각 1발 + 동체 내부창 (폭탄 다연장 MBD3-U9)
      const wingHvy = [_mkOpt('kh47', 1), _mkOpt('fab1500', 2), _mkOpt('rbk500', 4), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 2)];
      const bayOpts = [_mkOpt('fab1500', 4), _mkOpt('fab1500', 2), _mkOpt('rbk500', 12), _mkOpt('rbk500', 6), _mkOpt('pbk500u', 8), _mkOpt('pbk500u', 4)];
      S.push(
        _mkStation('W-L', '좌 글러브 중무장 파일런', 'external', -0.46, -0.48, 0.02, wingHvy),
        _mkStation('IB-FWD', '전부 내부 폭탄창 Rotary', 'internal', 0.0, -0.18, 0.46, bayOpts),
        _mkStation('IB-AFT', '후부 내부 폭탄창 Rotary', 'internal', 0.0,  0.18, 0.46, bayOpts),
        _mkStation('W-R', '우 글러브 중무장 파일런', 'external', 0.46, 0.48, 0.02, wingHvy),
      );
      break;
    }

    case 'tu160m2': {
      // 실기 Tu-160M2 회전식 내부창 2개(MKU-6-5U ×2): 창당 Kh-101 6발(총 12발), UMPK-1500, PBK-500U, RBK-500 AO-2.5RT, FAB-1500
      const rotaryOpts = [_mkOpt('kh69', 6), _mkOpt('kh69', 4), _mkOpt('umpk1500', 6), _mkOpt('pbk500u', 6), _mkOpt('rbk500ao', 8), _mkOpt('fab1500', 6)];
      S.push(
        _mkStation('IB-FWD', '전방 회전식 내부창 (MKU-6-5U)', 'internal', 0.0, -0.26, 0.50, rotaryOpts),
        _mkStation('IB-AFT', '후방 회전식 내부창 (MKU-6-5U)', 'internal', 0.0,  0.26, 0.50, rotaryOpts),
      );
      break;
    }

    case 'b1b': {
      // 실기 B-1B 회전식 내부창 3개: 창당 JASSM/LRASM 최대 8발(총 24발), GBU-31 최대 8발, CBU-87/CBU-105 최대 8발
      const rotaryOpts = [_mkOpt('jassm', 8), _mkOpt('jassm', 4), _mkOpt('lrasm', 8), _mkOpt('lrasm', 4), _mkOpt('gbu31', 8), _mkOpt('gbu31', 4), _mkOpt('cbu87', 8), _mkOpt('cbu87', 4), _mkOpt('cbu105', 8), _mkOpt('cbu105', 4)];
      S.push(
        _mkStation('IB-FWD', '전방 회전식 내부창', 'internal', 0.0, -0.34, 0.48, rotaryOpts),
        _mkStation('IB-MID', '중앙 회전식 내부창', 'internal', 0.0, 0.0, 0.48, rotaryOpts),
        _mkStation('IB-AFT', '후방 회전식 내부창', 'internal', 0.0, 0.34, 0.48, rotaryOpts),
      );
      break;
    }

    case 'cfa44': {
      // 택 1형 특수기: ADMM x12 또는 Purgatorio EML 중 반드시 하나 선택 (noEmpty + requiredChoice!)
      const aamOpts = [_mkOpt('aim120', 3), _mkOpt('aim120', 2), _mkOpt('aim9', 1)];
      const uavOpts = [_mkOpt('uav45', 1)];
      S.push(
        _mkStation('SP-BAY', '특수 무장창 · ADMM / Purgatorio EML 택1 필수', 'special', 0.0, 0.0, 0.56, [_mkOpt('admm', 12), _mkOpt('dual_eml', 2)], { requiredChoice: true, noEmpty: true }),
        _mkStation('SP-UAVL', '좌 상부 UAV-45 포드', 'internal', -0.24, -0.42, 0.52, uavOpts),
        _mkStation('SP-UAVR', '우 상부 UAV-45 포드', 'internal', 0.24, 0.42, 0.52, uavOpts),
        _mkStation('W-L2', '좌 외익 AAM', 'external', -0.76, -0.76, 0.08, [_mkOpt('aim9', 1), _mkOpt('aim120', 1)]),
        _mkStation('W-L1', '좌 내익 AAM', 'internal', -0.44, -0.44, 0.02, aamOpts),
        _mkStation('W-R1', '우 내익 AAM', 'internal', 0.44, 0.44, 0.02, aamOpts),
        _mkStation('W-R2', '우 외익 AAM', 'external', 0.76, 0.76, 0.08, [_mkOpt('aim9', 1), _mkOpt('aim120', 1)]),
      );
      break;
    }

    case 'pwmk1': {
      // 단일 특수 무장 기체: 코디움 RG 고정 + BML-U 항시 허용 + 일반 AAM 자유 배치
      S.push(
        _mkStation('SP-RG', '코디움 RG · 단일 특수 무장', 'special', 0.0, -0.26, 0.54, [_mkOpt('railgun_fixed', 1)], { locked: true, noEmpty: true, lockReason: '단일 특수 무장 고정' }),
        _mkStation('SP-BMLU', 'BML-U 마이크로 미사일 베이', 'special', 0.0, 0.26, 0.54, [_mkOpt('bmlu', 46)], { noEmpty: false }),
        _mkStation('IB-L2', '내부 좌-2 AAM', 'internal', -0.36, -0.62, 0.06, [_mkOpt('aim9', 2), _mkOpt('aim120', 2)]),
        _mkStation('IB-L1', '내부 좌-1 AAM', 'internal', -0.18, -0.32, 0.02, [_mkOpt('aim120', 2), _mkOpt('aim9', 2)]),
        _mkStation('IB-R1', '내부 우-1 AAM', 'internal', 0.18, 0.32, 0.02, [_mkOpt('aim120', 2), _mkOpt('aim9', 2)]),
        _mkStation('IB-R2', '내부 우-2 AAM', 'internal', 0.36, 0.62, 0.06, [_mkOpt('aim9', 2), _mkOpt('aim120', 2)]),
      );
      break;
    }

    case 'adfx02': {
      // 단일 특수 무장 기체: TLS+IEPWS & MPBM 항시 허용 + 일반 주익 파일런 자유 배치
      const wingAam = [_mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('aim9', 1)];
      S.push(
        _mkStation('SP-TLS', '등부 TLS + IEPWS 모듈', 'special', 0.0, -0.26, 0.54, [_mkOpt('tls_pod', 1)], { noEmpty: false }),
        _mkStation('SP-MPBM', '동체 MPBM 다탄두 베이', 'special', 0.0, 0.26, 0.54, [_mkOpt('mpbm', 4)], { noEmpty: false }),
        _mkStation('W-L2', '좌 외익 AAM', 'external', -0.78, -0.78, 0.08, [_mkOpt('aim9', 1), _mkOpt('aim120', 1)]),
        _mkStation('W-L1', '좌 내익 AAM', 'external', -0.46, -0.46, 0.02, wingAam),
        _mkStation('W-R1', '우 내익 AAM', 'external', 0.46, 0.46, 0.02, wingAam),
        _mkStation('W-R2', '우 외익 AAM', 'external', 0.78, 0.78, 0.08, [_mkOpt('aim9', 1), _mkOpt('aim120', 1)]),
      );
      break;
    }

    case 'x40': {
      // 단일 특수 무장 기체: EMLB 3점사 레일건 + X-40 TLS-UAV 유지 + 다목적 내부창 6개 자유 배치
      const sideBay = [_mkOpt('aim9', 2), _mkOpt('aim120', 1)];
      const multiBay = [_mkOpt('aim120', 3), _mkOpt('aim120', 2), _mkOpt('aim9', 2), _mkOpt('sdb', 4), _mkOpt('ashm', 2), _mkOpt('ashm', 1)];
      S.push(
        _mkStation('SP-RG', 'EMLB 3점사 레일건 · 단일 특수 무장', 'special', 0.0, -0.28, 0.54, [_mkOpt('railgun_fixed', 1)], { locked: true, noEmpty: true, lockReason: '단일 특수 무장 고정' }),
        _mkStation('SP-UAV', 'X-40 TLS-UAV 포드', 'special', 0.0, 0.28, 0.54, [_mkOpt('x40tls', 4)], { noEmpty: false }),
        _mkStation('IB-SL', '내부 좌 측창 Side Bay', 'internal', -0.66, -0.78, 0.08, sideBay),
        _mkStation('IB-L2', '내부 좌 외창', 'internal', -0.44, -0.52, 0.04, multiBay),
        _mkStation('IB-L1', '내부 좌 주창', 'internal', -0.22, -0.26, 0.02, multiBay),
        _mkStation('IB-R1', '내부 우 주창', 'internal', 0.22, 0.26, 0.02, multiBay),
        _mkStation('IB-R2', '내부 우 외창', 'internal', 0.44, 0.52, 0.04, multiBay),
        _mkStation('IB-SR', '내부 우 측창 Side Bay', 'internal', 0.66, 0.78, 0.08, sideBay),
      );
      break;
    }

    // ===== 추가 14기체 실기 고증 파일런 스키마 (냉전 3세대 실무장 완비) =====
    case 'f4e': {
      // 실기 F-4E Phantom II: 외익 습식 2 + 내익 주무장 2(LAU-88 매버릭) + 내익 숄더 LAU-7/A AIM-9 쌍열 레일 2(총 4발) + 동체 반매립 AIM-7 4 + 중앙 습식 1
      const outWet = [_mkOpt('droptank', 1), _mkOpt('walleye', 1), _mkOpt('agm12', 1), _mkOpt('agm45', 1), _mkOpt('zuni', 8), _mkOpt('zuni', 4), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('cbu87', 1), _mkOpt('hydra70', 19), _mkOpt('agm', 1)];
      const inWing = [_mkOpt('walleye', 1), _mkOpt('agm12', 1), _mkOpt('agm45', 1), _mkOpt('zuni', 8), _mkOpt('zuni', 4), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('cbu87', 2), _mkOpt('agm', 2), _mkOpt('hydra70', 19)];
      const sideRail = [_mkOpt('aim9m', 2), _mkOpt('aim9m', 1)];
      const well = [_mkOpt('aim7', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 3), _mkOpt('mk83', 2), _mkOpt('cbu87', 2)];
      S.push(
        _mkStation('W-L2', '좌 외익 습식', 'external', -0.82, -0.82, 0.08, outWet, { wet: true }),
        _mkStation('W-L1', '좌 내익 파일런', 'external', -0.54, -0.54, 0.02, inWing),
        _mkStation('W-L1A', '좌 내익 AIM-9 레일', 'external', -0.38, -0.38, -0.06, sideRail),
        _mkStation('B-FL', '동체 반매립 좌전', 'external', -0.18, -0.22, -0.14, well),
        _mkStation('B-AL', '동체 반매립 좌후', 'external', -0.16, -0.18, 0.14, well),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.04, clWet, { wet: true }),
        _mkStation('B-FR', '동체 반매립 우전', 'external', 0.18, 0.22, -0.14, well),
        _mkStation('B-AR', '동체 반매립 우후', 'external', 0.16, 0.18, 0.14, well),
        _mkStation('W-R1A', '우 내익 AIM-9 레일', 'external', 0.38, 0.38, -0.06, sideRail),
        _mkStation('W-R1', '우 내익 파일런', 'external', 0.54, 0.54, 0.02, inWing),
        _mkStation('W-R2', '우 외익 습식', 'external', 0.82, 0.82, 0.08, outWet, { wet: true }),
      );
      break;
    }

    case 'mig21': {
      // 실기 MiG-21bis 5스테이션: 외익 APU-60-II R-60M 2연장 지원 + 내익 R-3R/S-24B 단발 + 중앙 습식(PTB/500kg급)
      const outOpts = [_mkOpt('r60m', 2), _mkOpt('r60m', 1), _mkOpt('s24b', 1), _mkOpt('s8kom', 20), _mkOpt('s8kom', 8), _mkOpt('kh23', 1), _mkOpt('fab250', 1)];
      const inOpts = [_mkOpt('r3r', 1), _mkOpt('r60m', 1), _mkOpt('kh23', 1), _mkOpt('s24b', 1), _mkOpt('s8kom', 20), _mkOpt('s8kom', 8), _mkOpt('fab250', 1), _mkOpt('rbk500', 1), _mkOpt('fab500', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('fab250', 1), _mkOpt('fab500', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.74, -0.74, 0.08, outOpts),
        _mkStation('S2', '좌 내익 S2', 'external', -0.40, -0.40, 0.00, inOpts),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clWet, { wet: true }),
        _mkStation('S3', '우 내익 S3', 'external', 0.40, 0.40, 0.00, inOpts),
        _mkStation('S4', '우 외익 S4', 'external', 0.74, 0.74, 0.08, outOpts),
      );
      break;
    }

    case 'su75': {
      // 실기 Su-75 Checkmate 발표 제원: 내부 측창 2(R-74/R-73 각 1발) + 내부 주창 3(R-77M 각 1발, 총 내부 AAM 5발) + 외부 습식 2
      const sideBay = [_mkOpt('r74', 1), _mkOpt('r73', 1)];
      const mainBay = [_mkOpt('r77m', 1), _mkOpt('aim120', 1), _mkOpt('kh69', 1), _mkOpt('kh31p', 1), _mkOpt('umpk500', 1), _mkOpt('kab500', 1)];
      const extWet = [_mkOpt('droptank', 1), _mkOpt('r77m', 1), _mkOpt('aim120', 1), _mkOpt('kh69', 1), _mkOpt('kh59', 1), _mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('umpk500', 1)];
      S.push(
        _mkStation('IB-SL', '내부 좌측창 Side Bay', 'internal', -0.18, -0.44, 0.52, sideBay),
        _mkStation('IB-L', '내부 주창 좌', 'internal', -0.08, -0.18, 0.52, mainBay),
        _mkStation('IB-C', '내부 주창 중앙', 'internal', 0.0, 0.0, 0.52, mainBay),
        _mkStation('IB-R', '내부 주창 우', 'internal', 0.08, 0.18, 0.52, mainBay),
        _mkStation('IB-SR', '내부 우측창 Side Bay', 'internal', 0.18, 0.44, 0.52, sideBay),
        _mkStation('EX-L1', '외부 좌 내익 습식 Beast', 'external', -0.44, -0.44, 0.02, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 습식 Beast', 'external', 0.44, 0.44, 0.02, extWet, { wet: true }),
      );
      break;
    }

    case 'mirage3': {
      // 실기 Mirage IIIE 5스테이션: 외익 Magic 2 단발 + 중앙 R.530/AS-30/Martel 단발
      const outOpts = [_mkOpt('magic1', 1), _mkOpt('sneb68', 18), _mkOpt('as30', 1), _mkOpt('martel', 1), _mkOpt('hydra70', 19)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('magic1', 1), _mkOpt('as30', 1), _mkOpt('martel', 1), _mkOpt('sneb68', 18), _mkOpt('mk83', 1), _mkOpt('mk84', 1), _mkOpt('hydra70', 19)];
      const clOpts = [_mkOpt('r530', 1), _mkOpt('as30', 1), _mkOpt('martel', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.76, -0.76, 0.08, outOpts),
        _mkStation('S2', '좌 내익 습식 S2', 'external', -0.42, -0.42, 0.00, inWet, { wet: true }),
        _mkStation('CL', '동체 중앙 파일런', 'external', 0.0, 0.0, 0.14, clOpts, { wet: true }),
        _mkStation('S4', '우 내익 습식 S4', 'external', 0.42, 0.42, 0.00, inWet, { wet: true }),
        _mkStation('S5', '우 외익 S5', 'external', 0.76, 0.76, 0.08, outOpts),
      );
      break;
    }

    case 'm2000': {
      // 실기 Mirage 2000-5F 9스테이션: 외익 2 + 내익 습식 2 + 동체 측면 4 + 중앙 습식 1
      const outOpts = [_mkOpt('magic2', 1), _mkOpt('mica_ir', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('super530d', 1), _mkOpt('mica_em', 1), _mkOpt('mica_ir', 1), _mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('aasm', 2), _mkOpt('ashm', 1), _mkOpt('scalp', 1)];
      const fwdCheek = [_mkOpt('mica_em', 1), _mkOpt('mica_ir', 1), _mkOpt('super530d', 1), _mkOpt('mk83', 1)];
      const aftCheek = [_mkOpt('mica_em', 1), _mkOpt('mica_ir', 1), _mkOpt('mk83', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('aasm', 2), _mkOpt('scalp', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.82, -0.82, 0.10, outOpts),
        _mkStation('S2', '좌 내익 습식 S2', 'external', -0.48, -0.48, 0.02, inWet, { wet: true }),
        _mkStation('FL', '동체 좌전방', 'external', -0.18, -0.20, -0.14, fwdCheek),
        _mkStation('AL', '동체 좌후방', 'external', -0.16, -0.18, 0.14, aftCheek),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.04, clWet, { wet: true }),
        _mkStation('FR', '동체 우전방', 'external', 0.18, 0.20, -0.14, fwdCheek),
        _mkStation('AR', '동체 우후방', 'external', 0.16, 0.18, 0.14, aftCheek),
        _mkStation('S8', '우 내익 습식 S8', 'external', 0.48, 0.48, 0.02, inWet, { wet: true }),
        _mkStation('S9', '우 외익 S9', 'external', 0.82, 0.82, 0.10, outOpts),
      );
      break;
    }

    case 'f35a_eur': {
      // 실기 유럽 F-35A Lightning II (내장 GAU-22/A 기관포): 내부창 4 + 외부 Beast 6 (SPEAR 3 포함)
      const innerAam = [_mkOpt('aim120', 1), _mkOpt('meteor', 1)];
      const innerHeavy = [_mkOpt('aim120', 1), _mkOpt('meteor', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('spear3', 4), _mkOpt('aasm', 1)];
      const extOut = [_mkOpt('aim9', 1), _mkOpt('iris_t', 1)];
      const extMid = [_mkOpt('aim120', 1), _mkOpt('meteor', 1), _mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('sdb', 4), _mkOpt('spear3', 4), _mkOpt('aasm', 2), _mkOpt('scalp', 1)];
      const extIn = [_mkOpt('droptank', 1), _mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('sdb', 4), _mkOpt('spear3', 4), _mkOpt('ashm', 1), _mkOpt('scalp', 1)];
      S.push(
        _mkStation('IB-L1', '내부 좌-1 AAM', 'internal', -0.14, -0.38, 0.52, innerAam),
        _mkStation('IB-L2', '내부 좌-2 중무장창', 'internal', -0.08, -0.13, 0.52, innerHeavy),
        _mkStation('IB-R2', '내부 우-2 중무장창', 'internal', 0.08, 0.13, 0.52, innerHeavy),
        _mkStation('IB-R1', '내부 우-1 AAM', 'internal', 0.14, 0.38, 0.52, innerAam),
        _mkStation('EX-L3', '외부 좌 외익 Beast', 'external', -0.82, -0.82, 0.08, extOut),
        _mkStation('EX-L2', '외부 좌 중익 Beast', 'external', -0.58, -0.58, 0.03, extMid),
        _mkStation('EX-L1', '외부 좌 내익 습식 Beast', 'external', -0.35, -0.35, -0.01, extIn, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 습식 Beast', 'external', 0.35, 0.35, -0.01, extIn, { wet: true }),
        _mkStation('EX-R2', '외부 우 중익 Beast', 'external', 0.58, 0.58, 0.03, extMid),
        _mkStation('EX-R3', '외부 우 외익 Beast', 'external', 0.82, 0.82, 0.08, extOut),
      );
      break;
    }

    case 'j7e': {
      // 실기 J-7E 쌍델타 5스테이션: 주익 4발 PL-5E II 단발 레일 + 중앙 습식(증조/500kg급)
      const outOpts = [_mkOpt('pl5e', 1), _mkOpt('type90', 14), _mkOpt('s8kom', 20), _mkOpt('type250', 1)];
      const inOpts = [_mkOpt('pl5e', 1), _mkOpt('type90', 14), _mkOpt('type250', 1), _mkOpt('s8kom', 20)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('type250', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.74, -0.74, 0.08, outOpts),
        _mkStation('S2', '좌 내익 S2', 'external', -0.40, -0.40, 0.00, inOpts),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clWet, { wet: true }),
        _mkStation('S3', '우 내익 S3', 'external', 0.40, 0.40, 0.00, inOpts),
        _mkStation('S4', '우 외익 S4', 'external', 0.74, 0.74, 0.08, outOpts),
      );
      break;
    }

    case 'kf5e': {
      // 실기 KF-5E 제공호 7스테이션: 익단 AIM-9M 2 + 외익 2 + 내익 습식 2 + 중앙 습식 1 (AGM-12 불펍 / Zuni 로켓 대응)
      const tipOpts = [_mkOpt('aim9m', 1)];
      const outOpts = [_mkOpt('aim9m', 1), _mkOpt('agm12', 1), _mkOpt('zuni', 8), _mkOpt('zuni', 6), _mkOpt('zuni', 4), _mkOpt('mk83', 1), _mkOpt('hydra70', 19), _mkOpt('agm', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('agm12', 1), _mkOpt('zuni', 8), _mkOpt('zuni', 6), _mkOpt('zuni', 4), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('kggb', 1), _mkOpt('hydra70', 19), _mkOpt('agm', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('mk83', 1)];
      S.push(
        _mkStation('S1', '좌 익단 S1', 'external', -0.94, -0.92, 0.12, tipOpts),
        _mkStation('S2', '좌 외익 S2', 'external', -0.66, -0.66, 0.05, outOpts),
        _mkStation('S3', '좌 내익 습식 S3', 'external', -0.38, -0.38, -0.01, inWet, { wet: true }),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clWet, { wet: true }),
        _mkStation('S5', '우 내익 습식 S5', 'external', 0.38, 0.38, -0.01, inWet, { wet: true }),
        _mkStation('S6', '우 외익 S6', 'external', 0.66, 0.66, 0.05, outOpts),
        _mkStation('S7', '우 익단 S7', 'external', 0.94, 0.92, 0.12, tipOpts),
      );
      break;
    }

    case 'fa50': {
      // 실기 FA-50 파이팅이글 7스테이션: 익단 LAU-129 AIM-9M 단발(2발) + 외/내익 AGM-65 LAU-117 단발 + 내익 KGGB/Mk.83 + 중앙 습식
      const tipOpts = [_mkOpt('aim9m', 1)];
      const outOpts = [_mkOpt('aim9m', 1), _mkOpt('agm', 1), _mkOpt('gbu32', 1), _mkOpt('kggb', 1), _mkOpt('mk83', 1), _mkOpt('cbu105', 1), _mkOpt('hydra70', 19)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('agm', 1), _mkOpt('gbu32', 1), _mkOpt('kggb', 2), _mkOpt('kggb', 1), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('cbu105', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('mk83', 1), _mkOpt('gbu32', 1)];
      S.push(
        _mkStation('S1', '좌 익단 S1', 'external', -0.94, -0.92, 0.12, tipOpts),
        _mkStation('S2', '좌 외익 S2', 'external', -0.66, -0.66, 0.05, outOpts),
        _mkStation('S3', '좌 내익 습식 S3', 'external', -0.38, -0.38, -0.01, inWet, { wet: true }),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clWet, { wet: true }),
        _mkStation('S5', '우 내익 습식 S5', 'external', 0.38, 0.38, -0.01, inWet, { wet: true }),
        _mkStation('S6', '우 외익 S6', 'external', 0.66, 0.66, 0.05, outOpts),
        _mkStation('S7', '우 익단 S7', 'external', 0.94, 0.92, 0.12, tipOpts),
      );
      break;
    }

    case 'kf16u': {
      // 실기 KF-16U 9스테이션 (한국공군 개량): LAU-129 단발 AAM(최대 6발) + BRU-61 SDBx4 + BRU-57 KGGBx2 + LAU-88 AGM-65x2
      const tipOpts = [_mkOpt('aim9', 1), _mkOpt('aim120', 1)];
      const outOpts = [_mkOpt('aim120', 1), _mkOpt('aim9', 1)];
      const midOpts = [_mkOpt('aim120', 1), _mkOpt('kggb', 2), _mkOpt('gbu32', 1), _mkOpt('mk83', 2), _mkOpt('sdb', 4), _mkOpt('cbu105', 1), _mkOpt('agm', 2), _mkOpt('agm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('kggb', 2), _mkOpt('gbu32', 1), _mkOpt('mk83', 2), _mkOpt('sdb', 4), _mkOpt('cbu105', 1), _mkOpt('agm', 2), _mkOpt('agm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)];
      const clWet = [_mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 익단 S1', 'external', -0.95, -0.92, 0.14, tipOpts),
        _mkStation('S2', '좌 외익 S2', 'external', -0.74, -0.72, 0.08, outOpts),
        _mkStation('S3', '좌 중익 S3', 'external', -0.54, -0.52, 0.02, midOpts),
        _mkStation('S4', '좌 내익 습식 S4', 'external', -0.34, -0.32, -0.02, inWet, { wet: true }),
        _mkStation('S5', '동체 중앙 습식 S5', 'external', 0.0, 0.0, 0.12, clWet, { wet: true }),
        _mkStation('S6', '우 내익 습식 S6', 'external', 0.34, 0.32, -0.02, inWet, { wet: true }),
        _mkStation('S7', '우 중익 S7', 'external', 0.54, 0.52, 0.02, midOpts),
        _mkStation('S8', '우 외익 S8', 'external', 0.74, 0.72, 0.08, outOpts),
        _mkStation('S9', '우 익단 S9', 'external', 0.95, 0.92, 0.14, tipOpts),
      );
      break;
    }

    case 'f15k':
    case 'f15k_upg': {
      // 실기 F-15K / F-15K 성능개량형 11스테이션: LAU-128 4레일 단발 + 주익 습식 TAURUS/SLAM-ER 각 1발 + CFT 4랙 + 중앙 습식
      const isUpg = k === 'f15k_upg';
      const railOpts = isUpg
        ? [_mkOpt('aim9', 1), _mkOpt('aim120d', 1), _mkOpt('aim120', 1)]
        : [_mkOpt('aim9', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const wingWet = isUpg
        ? [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('slamer', 1), _mkOpt('gbu31', 1), _mkOpt('kggb', 2), _mkOpt('sdb', 4), _mkOpt('cbu105', 2), _mkOpt('aargm', 1), _mkOpt('ashm', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('slamer', 1), _mkOpt('gbu31', 1), _mkOpt('mk84', 1), _mkOpt('kggb', 2), _mkOpt('sdb', 4), _mkOpt('cbu105', 2), _mkOpt('agm', 2), _mkOpt('aargm', 1), _mkOpt('ashm', 1)];
      const cftOpts = isUpg
        ? [_mkOpt('aim120d', 2), _mkOpt('aim120d', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('taurus', 1), _mkOpt('slamer', 1), _mkOpt('sdb', 4), _mkOpt('gbu31', 1), _mkOpt('gbu32', 2), _mkOpt('kggb', 2), _mkOpt('mk84', 1), _mkOpt('cbu105', 2), _mkOpt('aargm', 1), _mkOpt('ashm', 1)]
        : [_mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('taurus', 1), _mkOpt('slamer', 1), _mkOpt('sdb', 4), _mkOpt('gbu31', 1), _mkOpt('gbu32', 2), _mkOpt('kggb', 2), _mkOpt('mk84', 1), _mkOpt('cbu105', 2), _mkOpt('agm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)];
      const clWet = isUpg
        ? [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('gbu31', 1), _mkOpt('mk84', 1), _mkOpt('cbu105', 2), _mkOpt('sdb', 4)]
        : [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('gbu31', 1), _mkOpt('mk84', 1), _mkOpt('cbu105', 2)];
      S.push(
        _mkStation('S2A', '좌 외측 레일', 'external', -0.78, -0.84, 0.06, railOpts),
        _mkStation('S2', '좌 주익 습식', 'external', -0.58, -0.60, 0.02, wingWet, { wet: true }),
        _mkStation('S2B', '좌 내측 레일', 'external', -0.44, -0.44, -0.10, railOpts),
        _mkStation('LCFT-F', '좌 CFT 전방 랙', 'external', -0.24, -0.24, -0.10, cftOpts),
        _mkStation('LCFT-A', '좌 CFT 후방 랙', 'external', -0.22, -0.22, 0.12, cftOpts),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clWet, { wet: true }),
        _mkStation('RCFT-F', '우 CFT 전방 랙', 'external', 0.24, 0.24, -0.10, cftOpts),
        _mkStation('RCFT-A', '우 CFT 후방 랙', 'external', 0.22, 0.22, 0.12, cftOpts),
        _mkStation('S8B', '우 내측 레일', 'external', 0.44, 0.44, -0.10, railOpts),
        _mkStation('S8', '우 주익 습식', 'external', 0.58, 0.60, 0.02, wingWet, { wet: true }),
        _mkStation('S8A', '우 외측 레일', 'external', 0.78, 0.84, 0.06, railOpts),
      );
      break;
    }

    case 'j10a': {
      // 초기형 J-10A: 외익 2 + 중익 2 + 내익 습식 2 + 동체 좌우 2 + 중앙 습식 1 (PL-5E · PL-11/PL-12 · 무유도 폭탄)
      const outOpts = [_mkOpt('pl5e', 1)];
      const midOpts = [_mkOpt('pl12', 1), _mkOpt('pl11', 1), _mkOpt('type500', 1), _mkOpt('type250', 2)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('pl12', 1), _mkOpt('pl11', 1), _mkOpt('type500', 1), _mkOpt('type250', 2)];
      const belly = [_mkOpt('type250', 1), _mkOpt('type500', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('type500', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.86, -0.86, 0.10, outOpts),
        _mkStation('S2', '좌 중익 S2', 'external', -0.60, -0.60, 0.04, midOpts),
        _mkStation('S3', '좌 내익 습식 S3', 'external', -0.36, -0.36, -0.01, inWet, { wet: true }),
        _mkStation('BL', '동체 좌하부', 'external', -0.16, -0.18, -0.12, belly),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clWet, { wet: true }),
        _mkStation('BR', '동체 우하부', 'external', 0.16, 0.18, -0.12, belly),
        _mkStation('S7', '우 내익 습식 S7', 'external', 0.36, 0.36, -0.01, inWet, { wet: true }),
        _mkStation('S8', '우 중익 S8', 'external', 0.60, 0.60, 0.04, midOpts),
        _mkStation('S9', '우 외익 S9', 'external', 0.86, 0.86, 0.10, outOpts),
      );
      break;
    }
    case 'j10c': {
      // 실기 J-10C 맹룡 9스테이션: 외익 2 + 중익 2 + 내익 습식 2 + 동체 좌우 2 + 중앙 습식 1
      const outOpts = [_mkOpt('pl10', 1), _mkOpt('pl5e', 1)];
      const midOpts = [_mkOpt('pl15', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('kh31p', 1), _mkOpt('kd88', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('kd88', 1)];
      const belly = [_mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('type250', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('type500', 1), _mkOpt('ls6', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.86, -0.86, 0.10, outOpts),
        _mkStation('S2', '좌 중익 S2', 'external', -0.60, -0.60, 0.04, midOpts),
        _mkStation('S3', '좌 내익 습식 S3', 'external', -0.36, -0.36, -0.01, inWet, { wet: true }),
        _mkStation('BL', '동체 좌하부', 'external', -0.16, -0.18, -0.12, belly),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clWet, { wet: true }),
        _mkStation('BR', '동체 우하부', 'external', 0.16, 0.18, -0.12, belly),
        _mkStation('S7', '우 내익 습식 S7', 'external', 0.36, 0.36, -0.01, inWet, { wet: true }),
        _mkStation('S8', '우 중익 S8', 'external', 0.60, 0.60, 0.04, midOpts),
        _mkStation('S9', '우 외익 S9', 'external', 0.86, 0.86, 0.10, outOpts),
      );
      break;
    }

    case 'j16': {
      // 실기 J-16 잠룡 11스테이션 (복좌 플랭커): 주익·흡입구 단발 레일 + 동체 중앙 텐덤 2발 (최대 공대공 12발)
      const tipOpts = [_mkOpt('pl10', 1), _mkOpt('pl5e', 1)];
      const outOpts = [_mkOpt('pl10', 1), _mkOpt('pl15', 1), _mkOpt('pl12', 1)];
      const midOpts = [_mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('ls6', 2), _mkOpt('kh31p', 1), _mkOpt('type500', 1), _mkOpt('ashm', 1), _mkOpt('kd88', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('ls6', 2), _mkOpt('kh31p', 1), _mkOpt('type500', 1), _mkOpt('ashm', 1), _mkOpt('pl17', 1), _mkOpt('kd88', 1)];
      const intakeOpts = [_mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('ls6', 2)];
      const clOpts = [_mkOpt('pl15', 2), _mkOpt('pl12', 2), _mkOpt('type500', 2), _mkOpt('type500', 1), _mkOpt('ls6', 2)];
      S.push(
        _mkStation('S1', '좌 익단 S1', 'external', -0.96, -0.92, 0.12, tipOpts),
        _mkStation('S2', '좌 외익 S2', 'external', -0.76, -0.74, 0.06, outOpts),
        _mkStation('S3', '좌 중익 S3', 'external', -0.56, -0.54, 0.01, midOpts),
        _mkStation('S4', '좌 내익 습식 S4', 'external', -0.36, -0.35, -0.02, inWet, { wet: true }),
        _mkStation('S5', '좌 흡입구 하부', 'external', -0.18, -0.18, -0.12, intakeOpts),
        _mkStation('CL', '동체 중앙 텐덤', 'external', 0.0, 0.0, 0.14, clOpts),
        _mkStation('S6', '우 흡입구 하부', 'external', 0.18, 0.18, -0.12, intakeOpts),
        _mkStation('S7', '우 내익 습식 S7', 'external', 0.36, 0.35, -0.02, inWet, { wet: true }),
        _mkStation('S8', '우 중익 S8', 'external', 0.56, 0.54, 0.01, midOpts),
        _mkStation('S9', '우 외익 S9', 'external', 0.76, 0.74, 0.06, outOpts),
        _mkStation('S10', '우 익단 S10', 'external', 0.96, 0.92, 0.12, tipOpts),
      );
      break;
    }

    case 'su47': {
      // 러시아 4.5세대 전진익 제공기 Su-47 베르쿠트 9스테이션: 내부 측창 단발 + 내부 주창 2발 + 외부 단발
      const bayIr = [_mkOpt('r74', 1), _mkOpt('r73', 1), _mkOpt('r77m', 1), _mkOpt('r77', 1)];
      const bayMain = [_mkOpt('r77m', 2), _mkOpt('r77', 2), _mkOpt('r27er', 1), _mkOpt('kh31p', 1), _mkOpt('kab500', 2)];
      const wingOut = [_mkOpt('r74', 1), _mkOpt('r73', 1), _mkOpt('r77m', 1), _mkOpt('r77', 1), _mkOpt('kh31p', 1)];
      const wingIn = [_mkOpt('r77m', 1), _mkOpt('r77', 1), _mkOpt('r27er', 1), _mkOpt('kh31p', 1), _mkOpt('kh59', 1), _mkOpt('kh29', 1), _mkOpt('kab500', 2), _mkOpt('ashm', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('kh59', 1), _mkOpt('kab500', 2), _mkOpt('r27er', 1)];
      S.push(
        _mkStation('S1',    '좌 외익 S1',          'external', -0.78, -0.78, 0.08, wingOut),
        _mkStation('S2',    '좌 내익 S2',          'external', -0.46, -0.46, 0.02, wingIn),
        _mkStation('IB-L',  '내부 좌측창 Bay L',   'internal', -0.18, -0.32, 0.50, bayIr),
        _mkStation('IB-CL', '내부 좌주창 Main L',  'internal', -0.07, -0.14, 0.50, bayMain),
        _mkStation('CL',    '동체 중앙 습식 CL',   'external',  0.00,  0.00, 0.14, clOpts, { wet: true }),
        _mkStation('IB-CR', '내부 우주창 Main R',  'internal',  0.07,  0.14, 0.50, bayMain),
        _mkStation('IB-R',  '내부 우측창 Bay R',   'internal',  0.18,  0.32, 0.50, bayIr),
        _mkStation('S8',    '우 내익 S8',          'external',  0.46,  0.46, 0.02, wingIn),
        _mkStation('S9',    '우 외익 S9',          'external',  0.78,  0.78, 0.08, wingOut),
      );
      break;
    }

    case 'f47': {
      // 미국 6세대 NGAD F-47: 대형 텐덤 내부 무장창 8개 (AIM-260 JATM / AIM-9X / SDB / JASSM / LRASM / AARGM)
      const sideBay = [_mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('aim260', 1)];
      const aamBay  = [_mkOpt('aim260', 3), _mkOpt('aim260', 2), _mkOpt('aim260', 1)];
      const mainBay = [_mkOpt('aim260', 2), _mkOpt('aim260', 1), _mkOpt('sdb', 4), _mkOpt('sdb', 2), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('aargm', 2), _mkOpt('aargm', 1)];
      S.push(
        _mkStation('IB-L',  '내부 좌측창 Side Bay',  'internal', -0.22, -0.44, 0.50, sideBay),
        _mkStation('IB-CL', '내부 좌 AAM 보조창',    'internal', -0.14, -0.30, 0.48, aamBay),
        _mkStation('IB-FL', '내부 전방 좌주창',      'internal', -0.07, -0.16, 0.42, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',      'internal', -0.07, -0.12, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',      'internal',  0.07,  0.16, 0.42, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',      'internal',  0.07,  0.12, 0.58, mainBay),
        _mkStation('IB-CR', '내부 우 AAM 보조창',    'internal',  0.14,  0.30, 0.48, aamBay),
        _mkStation('IB-R',  '내부 우측창 Side Bay',  'internal',  0.22,  0.44, 0.50, sideBay),
      );
      break;
    }

    case 'j50': {
      // 중국 6세대 선양 J-50 (J-XDS): 대형 텐덤 내부 무장창 6개 (PL-17 / PL-15 / PL-10 / LS-6 / YJ-12 / Kh-31P)
      const sideBay = [_mkOpt('pl10', 2), _mkOpt('pl10', 1), _mkOpt('pl15', 2)];
      const mainBay = [_mkOpt('pl17', 3), _mkOpt('pl17', 2), _mkOpt('pl15', 4), _mkOpt('pl15', 3), _mkOpt('pl15', 2), _mkOpt('ls6', 4), _mkOpt('ls6', 2), _mkOpt('ashm', 2), _mkOpt('ashm', 1), _mkOpt('kh31p', 2), _mkOpt('kh31p', 1)];
      S.push(
        _mkStation('IB-L',  '내부 좌측창 Side Bay',  'internal', -0.20, -0.40, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌주창',      'internal', -0.08, -0.18, 0.42, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',      'internal', -0.08, -0.14, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',      'internal',  0.08,  0.18, 0.42, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',      'internal',  0.08,  0.14, 0.58, mainBay),
        _mkStation('IB-R',  '내부 우측창 Side Bay',  'internal',  0.20,  0.40, 0.50, sideBay),
      );
      break;
    }

    case 'pakdp': {
      // 러시아 6세대 MiG-41 (PAK-DP) 초고속 스텔스 요격기: 대형 텐덤 내부창 6개 + 외부 2 (R-37M / R-77M / R-74M / Kh-47M2 / Kh-69)
      const sideBay = [_mkOpt('r74', 2), _mkOpt('r74', 1), _mkOpt('r73', 2), _mkOpt('r77m', 1)];
      const mainBay = [_mkOpt('r37', 2), _mkOpt('r37', 1), _mkOpt('r77m', 2), _mkOpt('r77m', 1), _mkOpt('kh69', 1), _mkOpt('kh47', 1)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('r37', 1), _mkOpt('r77m', 2), _mkOpt('r77m', 1), _mkOpt('kh69', 1), _mkOpt('kh47', 1)];
      S.push(
        _mkStation('IB-L',  '내부 좌측창 Side Bay',  'internal', -0.18, -0.38, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌주창',      'internal', -0.07, -0.16, 0.42, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',      'internal', -0.07, -0.12, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',      'internal',  0.07,  0.16, 0.42, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',      'internal',  0.07,  0.12, 0.58, mainBay),
        _mkStation('IB-R',  '내부 우측창 Side Bay',  'internal',  0.18,  0.38, 0.50, sideBay),
        _mkStation('EX-L1', '외부 좌 내익 파일런',   'external', -0.46, -0.46, 0.02, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 파일런',   'external',  0.46,  0.46, 0.02, extWet, { wet: true }),
      );
      break;
    }

    case 'gcap': {
      // 유럽 6세대 GCAP (Tempest): 초대형 텐덤 내부 무장창 6개 + 외부 2 (Meteor / IRIS-T / SPEAR 3 / SDB / TAURUS / SCALP)
      const sideBay = [_mkOpt('iris_t', 2), _mkOpt('iris_t', 1)];
      const mainBay = [_mkOpt('meteor', 3), _mkOpt('meteor', 2), _mkOpt('meteor', 1), _mkOpt('aim120', 2), _mkOpt('spear3', 4), _mkOpt('sdb', 4), _mkOpt('taurus', 1), _mkOpt('scalp', 1), _mkOpt('gbu32', 2)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('scalp', 1), _mkOpt('meteor', 1)];
      S.push(
        _mkStation('IB-L',  '내부 좌측창 Side Bay',  'internal', -0.20, -0.40, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌주창',      'internal', -0.08, -0.18, 0.42, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',      'internal', -0.08, -0.14, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',      'internal',  0.08,  0.18, 0.42, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',      'internal',  0.08,  0.14, 0.58, mainBay),
        _mkStation('IB-R',  '내부 우측창 Side Bay',  'internal',  0.20,  0.40, 0.50, sideBay),
        _mkStation('EX-L1', '외부 좌 내익 Beast',    'external', -0.48, -0.48, 0.02, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 Beast',    'external',  0.48,  0.48, 0.02, extWet, { wet: true }),
      );
      break;
    }

    case 'faxx': {
      // 미국 해군 6세대 함재 다목적 F/A-XX: 대형 내부창 6 + 비스트 외부 2 (AIM-260 / AIM-9X / LRASM / JASSM / SDB / AARGM / JSOW)
      const sideBay = [_mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('aim260', 1)];
      const mainBay = [_mkOpt('aim260', 3), _mkOpt('aim260', 2), _mkOpt('aim260', 1), _mkOpt('lrasm', 1), _mkOpt('jassm', 1), _mkOpt('sdb', 4), _mkOpt('aargm', 2), _mkOpt('jsow', 2), _mkOpt('gbu32', 2)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('lrasm', 1), _mkOpt('jassm', 1), _mkOpt('aargm', 2), _mkOpt('aim260', 1)];
      S.push(
        _mkStation('IB-L',  '내부 좌측창 Side Bay',  'internal', -0.20, -0.42, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌주창',      'internal', -0.08, -0.18, 0.42, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',      'internal', -0.08, -0.14, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',      'internal',  0.08,  0.18, 0.42, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',      'internal',  0.08,  0.14, 0.58, mainBay),
        _mkStation('IB-R',  '내부 우측창 Side Bay',  'internal',  0.20,  0.42, 0.50, sideBay),
        _mkStation('EX-L1', '외부 좌 내익 Beast',    'external', -0.46, -0.46, 0.02, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 Beast',    'external',  0.46,  0.46, 0.02, extWet, { wet: true }),
      );
      break;
    }

    // --- 🇯🇵 일본 항공자위대 9기체 파일런 ---
    case 'f4ej_kai': {
      const outW = [_mkOpt('ashm', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('hydra70', 19), _mkOpt('droptank', 1)];
      const inW  = [_mkOpt('aam3', 2), _mkOpt('aim9m', 2), _mkOpt('aam3', 1), _mkOpt('aim9m', 1), _mkOpt('ashm', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('hydra70', 19)];
      const fus  = [_mkOpt('aim7', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2',       'external', -0.80, -0.80, 0.14, outW, { wet: true }),
        _mkStation('W-L1', '좌 내익 W-L1',       'external', -0.48, -0.48, 0.06, inW),
        _mkStation('F-LF', '동체 좌전방 반매립', 'external', -0.22, -0.22, -0.10, fus),
        _mkStation('F-LA', '동체 좌후방 반매립', 'external', -0.22, -0.22,  0.22, fus),
        _mkStation('CL',   '동체 중앙 CL',       'external',  0.00,  0.00,  0.04, cl, { wet: true }),
        _mkStation('F-RF', '동체 우전방 반매립', 'external',  0.22,  0.22, -0.10, fus),
        _mkStation('F-RA', '동체 우후방 반매립', 'external',  0.22,  0.22,  0.22, fus),
        _mkStation('W-R1', '우 내익 W-R1',       'external',  0.48,  0.48, 0.06, inW),
        _mkStation('W-R2', '우 외익 W-R2',       'external',  0.80,  0.80, 0.14, outW, { wet: true }),
      );
      break;
    }

    case 'f1_jp': {
      const tip  = [_mkOpt('aim9m', 1), _mkOpt('aam3', 1)];
      const outW = [_mkOpt('aim9m', 1), _mkOpt('aam3', 1), _mkOpt('hydra70', 19), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('ashm', 1)];
      const inW  = [_mkOpt('ashm', 1), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('hydra70', 19), _mkOpt('droptank', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk83', 2), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('WT-L', '좌 익단 WT-L', 'external', -0.96, -0.96, 0.24, tip),
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.66, -0.66, 0.12, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.36, -0.36, 0.04, inW, { wet: true }),
        _mkStation('CL',   '동체 중앙 CL', 'external',  0.00,  0.00, 0.06, cl, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.36,  0.36, 0.04, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.66,  0.66, 0.12, outW),
        _mkStation('WT-R', '우 익단 WT-R', 'external',  0.96,  0.96, 0.24, tip),
      );
      break;
    }

    case 'f15j': {
      const outW = [_mkOpt('aam3', 2), _mkOpt('aam5', 2), _mkOpt('aim9m', 2), _mkOpt('aam3', 1), _mkOpt('aam5', 1), _mkOpt('aim9m', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const inW  = [_mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('gbu32', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2',       'external', -0.78, -0.78, 0.14, outW),
        _mkStation('W-L1', '좌 내익 W-L1',       'external', -0.46, -0.46, 0.04, inW, { wet: true }),
        _mkStation('F-LF', '동체 좌전방 반매립', 'external', -0.22, -0.22, -0.08, fus),
        _mkStation('F-LA', '동체 좌후방 반매립', 'external', -0.22, -0.22,  0.22, fus),
        _mkStation('CL',   '동체 중앙 CL',       'external',  0.00,  0.00,  0.04, cl, { wet: true }),
        _mkStation('F-RF', '동체 우전방 반매립', 'external',  0.22,  0.22, -0.08, fus),
        _mkStation('F-RA', '동체 우후방 반매립', 'external',  0.22,  0.22,  0.22, fus),
        _mkStation('W-R1', '우 내익 W-R1',       'external',  0.46,  0.46, 0.04, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2',       'external',  0.78,  0.78, 0.14, outW),
      );
      break;
    }

    case 'f2a': {
      const tip  = [_mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1)];
      const w4   = [_mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const w3   = [_mkOpt('ashm', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1)];
      const w2   = [_mkOpt('ashm', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('mk84', 1), _mkOpt('droptank', 1)];
      const w1   = [_mkOpt('ashm', 1), _mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('droptank', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('gbu32', 1)];
      S.push(
        _mkStation('WT-L', '좌 익단 WT-L', 'external', -0.98, -0.98, 0.24, tip),
        _mkStation('W-L4', '좌 최외익 S2', 'external', -0.82, -0.82, 0.18, w4),
        _mkStation('W-L3', '좌 외익 S3',   'external', -0.64, -0.64, 0.12, w3),
        _mkStation('W-L2', '좌 중익 S4',   'external', -0.46, -0.46, 0.06, w2, { wet: true }),
        _mkStation('W-L1', '좌 내익 S5',   'external', -0.28, -0.28, 0.02, w1, { wet: true }),
        _mkStation('CL',   '동체 중앙 S6', 'external',  0.00,  0.00, 0.04, cl, { wet: true }),
        _mkStation('W-R1', '우 내익 S7',   'external',  0.28,  0.28, 0.02, w1, { wet: true }),
        _mkStation('W-R2', '우 중익 S8',   'external',  0.46,  0.46, 0.06, w2, { wet: true }),
        _mkStation('W-R3', '우 외익 S9',   'external',  0.64,  0.64, 0.12, w3),
        _mkStation('W-R4', '우 최외익 S10','external',  0.82,  0.82, 0.18, w4),
        _mkStation('WT-R', '우 익단 WT-R', 'external',  0.98,  0.98, 0.24, tip),
      );
      break;
    }

    case 'x2_jp': {
      const sideBay = [_mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const mainBay = [_mkOpt('aam4b', 2), _mkOpt('aim120', 2), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('ashm', 1), _mkOpt('aam4b', 1), _mkOpt('aam5', 1), _mkOpt('sdb', 4)];
      S.push(
        _mkStation('IB-L',  '내부 좌측 실증창', 'internal', -0.22, -0.38, 0.50, sideBay),
        _mkStation('IB-ML', '내부 좌 중앙창',   'internal', -0.09, -0.16, 0.48, mainBay),
        _mkStation('IB-MR', '내부 우 중앙창',   'internal',  0.09,  0.16, 0.48, mainBay),
        _mkStation('IB-R',  '내부 우측 실증창', 'internal',  0.22,  0.38, 0.50, sideBay),
        _mkStation('EX-L1', '외부 좌 시험파일런','external', -0.50, -0.50, 0.06, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 시험파일런','external',  0.50,  0.50, 0.06, extWet, { wet: true }),
      );
      break;
    }

    case 'f15jsi': {
      const w3   = [_mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const w2   = [_mkOpt('aam5', 2), _mkOpt('aam3', 2), _mkOpt('aim9m', 2), _mkOpt('aam5', 1), _mkOpt('aam4b', 2), _mkOpt('aim120', 2), _mkOpt('aim7', 1)];
      const w1   = [_mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1), _mkOpt('gbu32', 2), _mkOpt('sdb', 4), _mkOpt('aam4b', 2), _mkOpt('aim120', 2), _mkOpt('droptank', 1)];
      const cft  = [_mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('gbu32', 1)];
      S.push(
        _mkStation('W-L3',   '좌 외측 W-L3',   'external', -0.90, -0.90, 0.20, w3),
        _mkStation('W-L2',   '좌 중익 W-L2',   'external', -0.68, -0.68, 0.12, w2),
        _mkStation('W-L1',   '좌 내익 W-L1',   'external', -0.44, -0.44, 0.04, w1, { wet: true }),
        _mkStation('CFT-LF', '좌 CFT 전방',    'external', -0.22, -0.22, -0.06, cft),
        _mkStation('CFT-LA', '좌 CFT 후방',    'external', -0.22, -0.22,  0.22, cft),
        _mkStation('CL',     '동체 중앙 CL',   'external',  0.00,  0.00,  0.06, cl, { wet: true }),
        _mkStation('CFT-RF', '우 CFT 전방',    'external',  0.22,  0.22, -0.06, cft),
        _mkStation('CFT-RA', '우 CFT 후방',    'external',  0.22,  0.22,  0.22, cft),
        _mkStation('W-R1',   '우 내익 W-R1',   'external',  0.44,  0.44, 0.04, w1, { wet: true }),
        _mkStation('W-R2',   '우 중익 W-R2',   'external',  0.68,  0.68, 0.12, w2),
        _mkStation('W-R3',   '우 외측 W-R3',   'external',  0.90,  0.90, 0.20, w3),
      );
      break;
    }

    case 'f35a_jp': {
      const ibDoor = [_mkOpt('aim120', 1)];
      const ibMain = [_mkOpt('aim120', 1), _mkOpt('gbu31', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('jassm', 1)];
      const exOut  = [_mkOpt('aim9', 1), _mkOpt('aim9m', 1)];
      const exIn   = [_mkOpt('jassm', 1), _mkOpt('gbu31', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('aim120', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('EX-L2', '외부 좌 외익 Beast', 'external', -0.82, -0.82, 0.16, exOut),
        _mkStation('EX-L1', '외부 좌 내익 Beast', 'external', -0.50, -0.50, 0.04, exIn, { wet: true }),
        _mkStation('IB-L2', '내부 좌 도어창',     'internal', -0.18, -0.34, 0.46, ibDoor),
        _mkStation('IB-L1', '내부 좌 주창',       'internal', -0.08, -0.15, 0.54, ibMain),
        _mkStation('IB-R1', '내부 우 주창',       'internal',  0.08,  0.15, 0.54, ibMain),
        _mkStation('IB-R2', '내부 우 도어창',     'internal',  0.18,  0.34, 0.46, ibDoor),
        _mkStation('EX-R1', '외부 우 내익 Beast', 'external',  0.50,  0.50, 0.04, exIn, { wet: true }),
        _mkStation('EX-R2', '외부 우 외익 Beast', 'external',  0.82,  0.82, 0.16, exOut),
      );
      break;
    }

    case 'f35b_jp': {
      const ibDoor = [_mkOpt('aim120', 1)];
      const ibMain = [_mkOpt('aim120', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('jassm', 1)];
      const exOut  = [_mkOpt('aim9', 1), _mkOpt('aim9m', 1)];
      const exIn   = [_mkOpt('jassm', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('aim120', 1), _mkOpt('droptank', 1)];
      const podOpt = [_mkOpt('gunPod', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('EX-L2',  '외부 좌 외익 Beast', 'external', -0.82, -0.82, 0.16, exOut),
        _mkStation('EX-L1',  '외부 좌 내익 Beast', 'external', -0.50, -0.50, 0.04, exIn, { wet: true }),
        _mkStation('IB-L2',  '내부 좌 도어창',     'internal', -0.18, -0.34, 0.46, ibDoor),
        _mkStation('IB-L1',  '내부 좌 주창',       'internal', -0.08, -0.15, 0.54, ibMain),
        _mkStation('CL-POD', '동체 하부 건포드',   'external',  0.00,  0.00, 0.12, podOpt, { wet: true }),
        _mkStation('IB-R1',  '내부 우 주창',       'internal',  0.08,  0.15, 0.54, ibMain),
        _mkStation('IB-R2',  '내부 우 도어창',     'internal',  0.18,  0.34, 0.46, ibDoor),
        _mkStation('EX-R1',  '외부 우 내익 Beast', 'external',  0.50,  0.50, 0.04, exIn, { wet: true }),
        _mkStation('EX-R2',  '외부 우 외익 Beast', 'external',  0.82,  0.82, 0.16, exOut),
      );
      break;
    }

    case 'f3_jp': {
      const sideBay = [_mkOpt('aam5', 2), _mkOpt('aim9', 2), _mkOpt('aam3', 2), _mkOpt('aam5', 1), _mkOpt('aim9m', 2)];
      const mainBay = [_mkOpt('meteor', 3), _mkOpt('meteor', 2), _mkOpt('aam4b', 3), _mkOpt('aam4b', 2), _mkOpt('aim120', 3), _mkOpt('aim120', 2), _mkOpt('aim7', 2), _mkOpt('ashm', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 2)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('ashm', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('meteor', 1)];
      S.push(
        _mkStation('IB-L',  '내부 좌측창 Side Bay', 'internal', -0.20, -0.40, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌주창',     'internal', -0.08, -0.18, 0.42, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',     'internal', -0.08, -0.14, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',     'internal',  0.08,  0.18, 0.42, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',     'internal',  0.08,  0.14, 0.58, mainBay),
        _mkStation('IB-R',  '내부 우측창 Side Bay', 'internal',  0.20,  0.40, 0.50, sideBay),
        _mkStation('EX-L1', '외부 좌 내익 Beast',   'external', -0.46, -0.46, 0.02, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 Beast',   'external',  0.46,  0.46, 0.02, extWet, { wet: true }),
      );
      break;
    }

    // --- 🇨🇳 중국 전자전·폭격기 3기체 파일런 ---
    case 'j16d': {
      const outW = [_mkOpt('pl10', 1), _mkOpt('pl5e', 1), _mkOpt('kh31p', 1), _mkOpt('pl15', 1), _mkOpt('pl12', 1)];
      const midW = [_mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('kd88', 1)];
      const inW  = [_mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('droptank', 1), _mkOpt('kd88', 1)];
      const tun  = [_mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('kh31p', 1), _mkOpt('ls6', 2), _mkOpt('ashm', 1)];
      S.push(
        _mkStation('W-L3',  '좌 외익 S3 (EW 인접)', 'external', -0.82, -0.82, 0.18, outW),
        _mkStation('W-L2',  '좌 중익 S4',           'external', -0.60, -0.60, 0.10, midW),
        _mkStation('W-L1',  '좌 내익 S5',           'external', -0.38, -0.38, 0.02, inW, { wet: true }),
        _mkStation('IN-L',  '좌 흡입구 하단',       'external', -0.20, -0.20, 0.04, tun),
        _mkStation('TUN-F', '중앙 터널 전방',       'external',  0.00,  0.00, -0.06, tun),
        _mkStation('TUN-A', '중앙 터널 후방',       'external',  0.00,  0.00,  0.22, tun),
        _mkStation('IN-R',  '우 흡입구 하단',       'external',  0.20,  0.20, 0.04, tun),
        _mkStation('W-R1',  '우 내익 S6',           'external',  0.38,  0.38, 0.02, inW, { wet: true }),
        _mkStation('W-R2',  '우 중익 S7',           'external',  0.60,  0.60, 0.10, midW),
        _mkStation('W-R3',  '우 외익 S8 (EW 인접)', 'external',  0.82,  0.82, 0.18, outW),
      );
      break;
    }

    case 'h6k': {
      const wingMsl = [_mkOpt('ashm', 1), _mkOpt('kh31p', 1), _mkOpt('ls6', 2), _mkOpt('type500', 2), _mkOpt('kd88', 1)];
      const bayOpt  = [_mkOpt('ls6', 4), _mkOpt('ls6', 2), _mkOpt('ashm', 1), _mkOpt('type500', 2), _mkOpt('type250', 4)];
      S.push(
        _mkStation('W-L3',  '좌 외익 중미사일 S1', 'external', -0.84, -0.84, 0.18, wingMsl),
        _mkStation('W-L2',  '좌 중익 중미사일 S2', 'external', -0.62, -0.62, 0.10, wingMsl),
        _mkStation('W-L1',  '좌 내익 중미사일 S3', 'external', -0.40, -0.40, 0.04, wingMsl),
        _mkStation('IB-LF', '내부 폭탄창 좌전방',  'internal', -0.10, -0.18, 0.36, bayOpt),
        _mkStation('IB-LA', '내부 폭탄창 좌후방',  'internal', -0.10, -0.18, 0.58, bayOpt),
        _mkStation('IB-RF', '내부 폭탄창 우전방',  'internal',  0.10,  0.18, 0.36, bayOpt),
        _mkStation('IB-RA', '내부 폭탄창 우후방',  'internal',  0.10,  0.18, 0.58, bayOpt),
        _mkStation('W-R1',  '우 내익 중미사일 S4', 'external',  0.40,  0.40, 0.04, wingMsl),
        _mkStation('W-R2',  '우 중익 중미사일 S5', 'external',  0.62,  0.62, 0.10, wingMsl),
        _mkStation('W-R3',  '우 외익 중미사일 S6', 'external',  0.84,  0.84, 0.18, wingMsl),
      );
      break;
    }

    case 'h20': {
      const defBay = [_mkOpt('pl15', 2), _mkOpt('pl12', 2), _mkOpt('pl10', 2), _mkOpt('pl5e', 2), _mkOpt('pl10', 1)];
      const rotBay = [_mkOpt('yj21', 1), _mkOpt('ashm', 2), _mkOpt('ls6', 4), _mkOpt('ls6', 2), _mkOpt('kh31p', 2), _mkOpt('type500', 4)];
      S.push(
        _mkStation('IB-SLF', '내부 좌전방 자위창', 'internal', -0.34, -0.58, 0.40, defBay),
        _mkStation('IB-SLA', '내부 좌후방 자위창', 'internal', -0.32, -0.54, 0.58, defBay),
        _mkStation('IB-FL',  '내부 전방 좌 회전창','internal', -0.14, -0.26, 0.32, rotBay),
        _mkStation('IB-ML',  '내부 중앙 좌 회전창','internal', -0.14, -0.24, 0.48, rotBay),
        _mkStation('IB-AL',  '내부 후방 좌 회전창','internal', -0.14, -0.22, 0.64, rotBay),
        _mkStation('IB-FR',  '내부 전방 우 회전창','internal',  0.14,  0.26, 0.32, rotBay),
        _mkStation('IB-MR',  '내부 중앙 우 회전창','internal',  0.14,  0.24, 0.48, rotBay),
        _mkStation('IB-AR',  '내부 후방 우 회전창','internal',  0.14,  0.22, 0.64, rotBay),
        _mkStation('IB-SRF', '내부 우전방 자위창', 'internal',  0.34,  0.58, 0.40, defBay),
        _mkStation('IB-SRA', '내부 우후방 자위창', 'internal',  0.32,  0.54, 0.58, defBay),
      );
      break;
    }

    // --- 🇪🇺 유럽 전자전·스웨덴 사브 5기체 파일런 ---
    case 'tornado_ecr': {
      const outW = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1), _mkOpt('aargm', 1)];
      const inW  = [_mkOpt('aargm', 1), _mkOpt('ashm', 1), _mkOpt('taurus', 1), _mkOpt('spear3', 4), _mkOpt('gbu32', 2), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('aargm', 1), _mkOpt('taurus', 1), _mkOpt('gbu32', 2), _mkOpt('spear3', 4), _mkOpt('ashm', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 (AIM/ARM)', 'external', -0.76, -0.76, 0.14, outW),
        _mkStation('W-L1', '좌 내익 (스위블)',  'external', -0.44, -0.44, 0.04, inW, { wet: true }),
        _mkStation('F-L',  '동체 하부 좌',      'external', -0.18, -0.18, 0.08, fus),
        _mkStation('F-C',  '동체 하부 중앙',    'external',  0.00,  0.00, 0.10, [_mkOpt('droptank', 1), _mkOpt('gbu32', 2), _mkOpt('mk84', 1)], { wet: true }),
        _mkStation('F-R',  '동체 하부 우',      'external',  0.18,  0.18, 0.08, fus),
        _mkStation('W-R1', '우 내익 (스위블)',  'external',  0.44,  0.44, 0.04, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 (AIM/ARM)', 'external',  0.76,  0.76, 0.14, outW),
      );
      break;
    }

    case 'j35j': {
      const outW = [_mkOpt('aim9m', 1), _mkOpt('sneb68', 18), _mkOpt('mk83', 1)];
      const inW  = [_mkOpt('aim9m', 1), _mkOpt('sneb68', 18), _mkOpt('mk84', 1), _mkOpt('mk83', 1), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('aim9m', 1), _mkOpt('droptank', 1), _mkOpt('mk83', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.76, -0.76, 0.18, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.44, -0.44, 0.08, inW, { wet: true }),
        _mkStation('F-L',  '복부 좌 F-L',  'external', -0.18, -0.18, 0.04, fus, { wet: true }),
        _mkStation('F-R',  '복부 우 F-R',  'external',  0.18,  0.18, 0.04, fus, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.44,  0.44, 0.08, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.76,  0.76, 0.18, outW),
      );
      break;
    }

    case 'ja37': {
      const tip  = [_mkOpt('aim9m', 1)];
      const outW = [_mkOpt('aim9m', 1), _mkOpt('sneb68', 18), _mkOpt('agm', 1)];
      const inW  = [_mkOpt('aim120', 1), _mkOpt('ashm', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('sneb68', 18), _mkOpt('agm', 1)];
      const fus  = [_mkOpt('aim9m', 1), _mkOpt('aim120', 1), _mkOpt('mk84', 1), _mkOpt('ashm', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('WT-L', '좌 최외익 V7YL', 'external', -0.92, -0.92, 0.24, tip),
        _mkStation('W-L2', '좌 외익 V7L',    'external', -0.74, -0.74, 0.16, outW),
        _mkStation('W-L1', '좌 내익 V7V',    'external', -0.46, -0.46, 0.08, inW),
        _mkStation('F-L',  '동체 좌 S7V',    'external', -0.20, -0.20, 0.04, fus),
        _mkStation('CL',   '동체 중앙 S7C',  'external',  0.00,  0.00, 0.06, cl, { wet: true }),
        _mkStation('F-R',  '동체 우 S7H',    'external',  0.20,  0.20, 0.04, fus),
        _mkStation('W-R1', '우 내익 V7H',    'external',  0.46,  0.46, 0.08, inW),
        _mkStation('W-R2', '우 외익 V7R',    'external',  0.74,  0.74, 0.16, outW),
        _mkStation('WT-R', '우 최외익 V7YR', 'external',  0.92,  0.92, 0.24, tip),
      );
      break;
    }

    case 'gripen_c': {
      // 실기 JAS 39C: 전 스테이션 단발 AAM 레일 (최대 Meteor/AMRAAM 4 + IRIS-T 2 = 6발)
      const tip  = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1)];
      const outW = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1), _mkOpt('agm', 1), _mkOpt('bk90', 1)];
      const inW  = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1), _mkOpt('taurus', 1), _mkOpt('droptank', 1), _mkOpt('agm', 1), _mkOpt('bk90', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('gbu32', 1), _mkOpt('ashm', 1), _mkOpt('meteor', 1)];
      S.push(
        _mkStation('WT-L', '좌 익단 1L',   'external', -0.96, -0.96, 0.24, tip),
        _mkStation('W-L2', '좌 외익 3L',   'external', -0.68, -0.68, 0.14, outW),
        _mkStation('W-L1', '좌 내익 2L',   'external', -0.38, -0.38, 0.06, inW, { wet: true }),
        _mkStation('CL',   '동체 중앙 5C', 'external',  0.00,  0.00, 0.06, cl, { wet: true }),
        _mkStation('W-R1', '우 내익 2R',   'external',  0.38,  0.38, 0.06, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 3R',   'external',  0.68,  0.68, 0.14, outW),
        _mkStation('WT-R', '우 익단 1R',   'external',  0.96,  0.96, 0.24, tip),
      );
      break;
    }

    case 'gripen_e': {
      // 실기 JAS 39E: 내익 2L/2R만 Meteor/AMRAAM 2연장 랙 지원(최대 Meteor 7 + IRIS-T 2), 외익·RBS-15 대함은 단발
      const tip  = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1)];
      const outW = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('ashm', 1), _mkOpt('spear3', 4), _mkOpt('sdb', 4), _mkOpt('gbu32', 1), _mkOpt('agm', 1), _mkOpt('bk90', 1)];
      const inW  = [_mkOpt('meteor', 2), _mkOpt('meteor', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('taurus', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('spear3', 4), _mkOpt('gbu32', 1), _mkOpt('droptank', 1), _mkOpt('agm', 1), _mkOpt('bk90', 1)];
      const fus  = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('gbu32', 1), _mkOpt('ashm', 1), _mkOpt('taurus', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('gbu32', 1)];
      S.push(
        _mkStation('WT-L', '좌 익단 1L',   'external', -0.96, -0.96, 0.24, tip),
        _mkStation('W-L2', '좌 외익 3L',   'external', -0.68, -0.68, 0.14, outW),
        _mkStation('W-L1', '좌 내익 2L',   'external', -0.40, -0.40, 0.06, inW, { wet: true }),
        _mkStation('F-L',  '동체 좌 4L',   'external', -0.18, -0.18, 0.04, fus),
        _mkStation('CL',   '동체 중앙 5C', 'external',  0.00,  0.00, 0.06, cl, { wet: true }),
        _mkStation('F-R',  '동체 우 4R',   'external',  0.18,  0.18, 0.04, fus),
        _mkStation('W-R1', '우 내익 2R',   'external',  0.40,  0.40, 0.06, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 3R',   'external',  0.68,  0.68, 0.14, outW),
        _mkStation('WT-R', '우 익단 1R',   'external',  0.96,  0.96, 0.24, tip),
      );
      break;
    }

    // --- 🇯🇵 일본 항공자위대 9기체 파일런 ---
    case 'f4ej_kai': {
      const outW = [_mkOpt('ashm', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('hydra70', 19), _mkOpt('droptank', 1)];
      const inW  = [_mkOpt('aam3', 2), _mkOpt('aim9m', 2), _mkOpt('aam3', 1), _mkOpt('aim9m', 1), _mkOpt('ashm', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('hydra70', 19)];
      const fus  = [_mkOpt('aim7', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2',       'external', -0.80, -0.80, 0.14, outW, { wet: true }),
        _mkStation('W-L1', '좌 내익 W-L1',       'external', -0.48, -0.48, 0.06, inW),
        _mkStation('F-LF', '동체 좌전방 반매립', 'external', -0.22, -0.22, -0.10, fus),
        _mkStation('F-LA', '동체 좌후방 반매립', 'external', -0.22, -0.22,  0.22, fus),
        _mkStation('CL',   '동체 중앙 CL',       'external',  0.00,  0.00,  0.04, cl, { wet: true }),
        _mkStation('F-RF', '동체 우전방 반매립', 'external',  0.22,  0.22, -0.10, fus),
        _mkStation('F-RA', '동체 우후방 반매립', 'external',  0.22,  0.22,  0.22, fus),
        _mkStation('W-R1', '우 내익 W-R1',       'external',  0.48,  0.48, 0.06, inW),
        _mkStation('W-R2', '우 외익 W-R2',       'external',  0.80,  0.80, 0.14, outW, { wet: true }),
      );
      break;
    }

    case 'f1_jp': {
      const tip  = [_mkOpt('aim9m', 1), _mkOpt('aam3', 1)];
      const outW = [_mkOpt('aim9m', 1), _mkOpt('aam3', 1), _mkOpt('hydra70', 19), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('ashm', 1)];
      const inW  = [_mkOpt('ashm', 1), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('hydra70', 19), _mkOpt('droptank', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk83', 2), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('WT-L', '좌 익단 WT-L', 'external', -0.96, -0.96, 0.24, tip),
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.66, -0.66, 0.12, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.36, -0.36, 0.04, inW, { wet: true }),
        _mkStation('CL',   '동체 중앙 CL', 'external',  0.00,  0.00, 0.06, cl, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.36,  0.36, 0.04, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.66,  0.66, 0.12, outW),
        _mkStation('WT-R', '우 익단 WT-R', 'external',  0.96,  0.96, 0.24, tip),
      );
      break;
    }

    case 'f15j': {
      const outW = [_mkOpt('aam3', 2), _mkOpt('aam5', 2), _mkOpt('aim9m', 2), _mkOpt('aam3', 1), _mkOpt('aam5', 1), _mkOpt('aim9m', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const inW  = [_mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('gbu32', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2',       'external', -0.78, -0.78, 0.14, outW),
        _mkStation('W-L1', '좌 내익 W-L1',       'external', -0.46, -0.46, 0.04, inW, { wet: true }),
        _mkStation('F-LF', '동체 좌전방 반매립', 'external', -0.22, -0.22, -0.08, fus),
        _mkStation('F-LA', '동체 좌후방 반매립', 'external', -0.22, -0.22,  0.22, fus),
        _mkStation('CL',   '동체 중앙 CL',       'external',  0.00,  0.00,  0.04, cl, { wet: true }),
        _mkStation('F-RF', '동체 우전방 반매립', 'external',  0.22,  0.22, -0.08, fus),
        _mkStation('F-RA', '동체 우후방 반매립', 'external',  0.22,  0.22,  0.22, fus),
        _mkStation('W-R1', '우 내익 W-R1',       'external',  0.46,  0.46, 0.04, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2',       'external',  0.78,  0.78, 0.14, outW),
      );
      break;
    }

    case 'f2a': {
      const tip  = [_mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1)];
      const w4   = [_mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const w3   = [_mkOpt('ashm', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1)];
      const w2   = [_mkOpt('ashm', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('mk84', 1), _mkOpt('droptank', 1)];
      const w1   = [_mkOpt('ashm', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('droptank', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('gbu32', 2)];
      S.push(
        _mkStation('WT-L', '좌 익단 WT-L', 'external', -0.98, -0.98, 0.24, tip),
        _mkStation('W-L4', '좌 최외익 S2', 'external', -0.82, -0.82, 0.18, w4),
        _mkStation('W-L3', '좌 외익 S3',   'external', -0.64, -0.64, 0.12, w3),
        _mkStation('W-L2', '좌 중익 S4',   'external', -0.46, -0.46, 0.06, w2, { wet: true }),
        _mkStation('W-L1', '좌 내익 S5',   'external', -0.28, -0.28, 0.02, w1, { wet: true }),
        _mkStation('CL',   '동체 중앙 S6', 'external',  0.00,  0.00, 0.04, cl, { wet: true }),
        _mkStation('W-R1', '우 내익 S7',   'external',  0.28,  0.28, 0.02, w1, { wet: true }),
        _mkStation('W-R2', '우 중익 S8',   'external',  0.46,  0.46, 0.06, w2, { wet: true }),
        _mkStation('W-R3', '우 외익 S9',   'external',  0.64,  0.64, 0.12, w3),
        _mkStation('W-R4', '우 최외익 S10','external',  0.82,  0.82, 0.18, w4),
        _mkStation('WT-R', '우 익단 WT-R', 'external',  0.98,  0.98, 0.24, tip),
      );
      break;
    }

    case 'x2_jp': {
      const sideBay = [_mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const mainBay = [_mkOpt('aam4b', 2), _mkOpt('aim120', 2), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('ashm', 1), _mkOpt('aam4b', 1), _mkOpt('aam5', 1), _mkOpt('sdb', 4)];
      S.push(
        _mkStation('IB-L',  '내부 좌측 실증창', 'internal', -0.22, -0.38, 0.50, sideBay),
        _mkStation('IB-ML', '내부 좌 중앙창',   'internal', -0.09, -0.16, 0.48, mainBay),
        _mkStation('IB-MR', '내부 우 중앙창',   'internal',  0.09,  0.16, 0.48, mainBay),
        _mkStation('IB-R',  '내부 우측 실증창', 'internal',  0.22,  0.38, 0.50, sideBay),
        _mkStation('EX-L1', '외부 좌 시험파일런','external', -0.50, -0.50, 0.06, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 시험파일런','external',  0.50,  0.50, 0.06, extWet, { wet: true }),
      );
      break;
    }

    case 'f15jsi': {
      const w3   = [_mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const w2   = [_mkOpt('aam5', 2), _mkOpt('aam3', 2), _mkOpt('aim9m', 2), _mkOpt('aam5', 1), _mkOpt('aam4b', 2), _mkOpt('aim120', 2), _mkOpt('aim7', 1)];
      const w1   = [_mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1), _mkOpt('gbu32', 2), _mkOpt('sdb', 4), _mkOpt('aam4b', 2), _mkOpt('aim120', 2), _mkOpt('droptank', 1)];
      const cft  = [_mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('gbu32', 1)];
      S.push(
        _mkStation('W-L3',   '좌 외측 W-L3',   'external', -0.90, -0.90, 0.20, w3),
        _mkStation('W-L2',   '좌 중익 W-L2',   'external', -0.68, -0.68, 0.12, w2),
        _mkStation('W-L1',   '좌 내익 W-L1',   'external', -0.44, -0.44, 0.04, w1, { wet: true }),
        _mkStation('CFT-LF', '좌 CFT 전방',    'external', -0.22, -0.22, -0.06, cft),
        _mkStation('CFT-LA', '좌 CFT 후방',    'external', -0.22, -0.22,  0.22, cft),
        _mkStation('CL',     '동체 중앙 CL',   'external',  0.00,  0.00,  0.06, cl, { wet: true }),
        _mkStation('CFT-RF', '우 CFT 전방',    'external',  0.22,  0.22, -0.06, cft),
        _mkStation('CFT-RA', '우 CFT 후방',    'external',  0.22,  0.22,  0.22, cft),
        _mkStation('W-R1',   '우 내익 W-R1',   'external',  0.44,  0.44, 0.04, w1, { wet: true }),
        _mkStation('W-R2',   '우 중익 W-R2',   'external',  0.68,  0.68, 0.12, w2),
        _mkStation('W-R3',   '우 외측 W-R3',   'external',  0.90,  0.90, 0.20, w3),
      );
      break;
    }

    case 'f35a_jp': {
      const ibDoor = [_mkOpt('aim120', 1)];
      const ibMain = [_mkOpt('aim120', 1), _mkOpt('gbu31', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('jassm', 1)];
      const exOut  = [_mkOpt('aim9', 1), _mkOpt('aim9m', 1)];
      const exIn   = [_mkOpt('jassm', 1), _mkOpt('gbu31', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('aim120', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('EX-L2', '외부 좌 외익 Beast', 'external', -0.82, -0.82, 0.16, exOut),
        _mkStation('EX-L1', '외부 좌 내익 Beast', 'external', -0.50, -0.50, 0.04, exIn, { wet: true }),
        _mkStation('IB-L2', '내부 좌 도어창',     'internal', -0.18, -0.34, 0.46, ibDoor),
        _mkStation('IB-L1', '내부 좌 주창',       'internal', -0.08, -0.15, 0.54, ibMain),
        _mkStation('IB-R1', '내부 우 주창',       'internal',  0.08,  0.15, 0.54, ibMain),
        _mkStation('IB-R2', '내부 우 도어창',     'internal',  0.18,  0.34, 0.46, ibDoor),
        _mkStation('EX-R1', '외부 우 내익 Beast', 'external',  0.50,  0.50, 0.04, exIn, { wet: true }),
        _mkStation('EX-R2', '외부 우 외익 Beast', 'external',  0.82,  0.82, 0.16, exOut),
      );
      break;
    }

    case 'f35b_jp': {
      const ibDoor = [_mkOpt('aim120', 1)];
      const ibMain = [_mkOpt('aim120', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('jassm', 1)];
      const exOut  = [_mkOpt('aim9', 1), _mkOpt('aim9m', 1)];
      const exIn   = [_mkOpt('jassm', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('aim120', 1), _mkOpt('droptank', 1)];
      const podOpt = [_mkOpt('gunPod', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('EX-L2',  '외부 좌 외익 Beast', 'external', -0.82, -0.82, 0.16, exOut),
        _mkStation('EX-L1',  '외부 좌 내익 Beast', 'external', -0.50, -0.50, 0.04, exIn, { wet: true }),
        _mkStation('IB-L2',  '내부 좌 도어창',     'internal', -0.18, -0.34, 0.46, ibDoor),
        _mkStation('IB-L1',  '내부 좌 주창',       'internal', -0.08, -0.15, 0.54, ibMain),
        _mkStation('CL-POD', '동체 하부 건포드',   'external',  0.00,  0.00, 0.12, podOpt, { wet: true }),
        _mkStation('IB-R1',  '내부 우 주창',       'internal',  0.08,  0.15, 0.54, ibMain),
        _mkStation('IB-R2',  '내부 우 도어창',     'internal',  0.18,  0.34, 0.46, ibDoor),
        _mkStation('EX-R1',  '외부 우 내익 Beast', 'external',  0.50,  0.50, 0.04, exIn, { wet: true }),
        _mkStation('EX-R2',  '외부 우 외익 Beast', 'external',  0.82,  0.82, 0.16, exOut),
      );
      break;
    }

    case 'f3_jp': {
      const sideBay = [_mkOpt('aam5', 2), _mkOpt('aim9', 2), _mkOpt('aam3', 2), _mkOpt('aam5', 1), _mkOpt('aim9m', 2)];
      const mainBay = [_mkOpt('meteor', 3), _mkOpt('meteor', 2), _mkOpt('aam4b', 3), _mkOpt('aam4b', 2), _mkOpt('aim120', 4), _mkOpt('aim120', 2), _mkOpt('aim7', 2), _mkOpt('ashm', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 2)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('ashm', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('meteor', 2)];
      S.push(
        _mkStation('IB-L',  '내부 좌측창 Side Bay', 'internal', -0.20, -0.40, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌주창',     'internal', -0.08, -0.18, 0.42, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',     'internal', -0.08, -0.14, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',     'internal',  0.08,  0.18, 0.42, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',     'internal',  0.08,  0.14, 0.58, mainBay),
        _mkStation('IB-R',  '내부 우측창 Side Bay', 'internal',  0.20,  0.40, 0.50, sideBay),
        _mkStation('EX-L1', '외부 좌 내익 Beast',   'external', -0.46, -0.46, 0.02, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 Beast',   'external',  0.46,  0.46, 0.02, extWet, { wet: true }),
      );
      break;
    }

    // --- 🇨🇳 중국 전자전·폭격기 3기체 파일런 ---
    case 'j16d': {
      const outW = [_mkOpt('pl10', 1), _mkOpt('pl5e', 1), _mkOpt('kh31p', 1), _mkOpt('pl15', 1), _mkOpt('pl12', 1)];
      const midW = [_mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('kd88', 1)];
      const inW  = [_mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('droptank', 1), _mkOpt('kd88', 1)];
      const tun  = [_mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('kh31p', 1), _mkOpt('ls6', 2), _mkOpt('ashm', 1)];
      S.push(
        _mkStation('W-L3',  '좌 외익 S3 (EW 인접)', 'external', -0.82, -0.82, 0.18, outW),
        _mkStation('W-L2',  '좌 중익 S4',           'external', -0.60, -0.60, 0.10, midW),
        _mkStation('W-L1',  '좌 내익 S5',           'external', -0.38, -0.38, 0.02, inW, { wet: true }),
        _mkStation('IN-L',  '좌 흡입구 하단',       'external', -0.20, -0.20, 0.04, tun),
        _mkStation('TUN-F', '중앙 터널 전방',       'external',  0.00,  0.00, -0.06, tun),
        _mkStation('TUN-A', '중앙 터널 후방',       'external',  0.00,  0.00,  0.22, tun),
        _mkStation('IN-R',  '우 흡입구 하단',       'external',  0.20,  0.20, 0.04, tun),
        _mkStation('W-R1',  '우 내익 S6',           'external',  0.38,  0.38, 0.02, inW, { wet: true }),
        _mkStation('W-R2',  '우 중익 S7',           'external',  0.60,  0.60, 0.10, midW),
        _mkStation('W-R3',  '우 외익 S8 (EW 인접)', 'external',  0.82,  0.82, 0.18, outW),
      );
      break;
    }

    case 'h6k': {
      const wingMsl = [_mkOpt('ashm', 1), _mkOpt('kh31p', 1), _mkOpt('ls6', 2), _mkOpt('type500', 2), _mkOpt('kd88', 1)];
      const bayOpt  = [_mkOpt('ls6', 4), _mkOpt('ls6', 2), _mkOpt('ashm', 1), _mkOpt('type500', 2), _mkOpt('type250', 4)];
      S.push(
        _mkStation('W-L3',  '좌 외익 중미사일 S1', 'external', -0.84, -0.84, 0.18, wingMsl),
        _mkStation('W-L2',  '좌 중익 중미사일 S2', 'external', -0.62, -0.62, 0.10, wingMsl),
        _mkStation('W-L1',  '좌 내익 중미사일 S3', 'external', -0.40, -0.40, 0.04, wingMsl),
        _mkStation('IB-LF', '내부 폭탄창 좌전방',  'internal', -0.10, -0.18, 0.36, bayOpt),
        _mkStation('IB-LA', '내부 폭탄창 좌후방',  'internal', -0.10, -0.18, 0.58, bayOpt),
        _mkStation('IB-RF', '내부 폭탄창 우전방',  'internal',  0.10,  0.18, 0.36, bayOpt),
        _mkStation('IB-RA', '내부 폭탄창 우후방',  'internal',  0.10,  0.18, 0.58, bayOpt),
        _mkStation('W-R1',  '우 내익 중미사일 S4', 'external',  0.40,  0.40, 0.04, wingMsl),
        _mkStation('W-R2',  '우 중익 중미사일 S5', 'external',  0.62,  0.62, 0.10, wingMsl),
        _mkStation('W-R3',  '우 외익 중미사일 S6', 'external',  0.84,  0.84, 0.18, wingMsl),
      );
      break;
    }

    case 'h20': {
      const defBay = [_mkOpt('pl15', 2), _mkOpt('pl12', 2), _mkOpt('pl10', 2), _mkOpt('pl5e', 2), _mkOpt('pl10', 1)];
      const rotBay = [_mkOpt('yj21', 1), _mkOpt('ashm', 2), _mkOpt('ls6', 4), _mkOpt('ls6', 2), _mkOpt('kh31p', 2), _mkOpt('type500', 4)];
      S.push(
        _mkStation('IB-SLF', '내부 좌전방 자위창', 'internal', -0.34, -0.58, 0.40, defBay),
        _mkStation('IB-SLA', '내부 좌후방 자위창', 'internal', -0.32, -0.54, 0.58, defBay),
        _mkStation('IB-FL',  '내부 전방 좌 회전창','internal', -0.14, -0.26, 0.32, rotBay),
        _mkStation('IB-ML',  '내부 중앙 좌 회전창','internal', -0.14, -0.24, 0.48, rotBay),
        _mkStation('IB-AL',  '내부 후방 좌 회전창','internal', -0.14, -0.22, 0.64, rotBay),
        _mkStation('IB-FR',  '내부 전방 우 회전창','internal',  0.14,  0.26, 0.32, rotBay),
        _mkStation('IB-MR',  '내부 중앙 우 회전창','internal',  0.14,  0.24, 0.48, rotBay),
        _mkStation('IB-AR',  '내부 후방 우 회전창','internal',  0.14,  0.22, 0.64, rotBay),
        _mkStation('IB-SRF', '내부 우전방 자위창', 'internal',  0.34,  0.58, 0.40, defBay),
        _mkStation('IB-SRA', '내부 우후방 자위창', 'internal',  0.32,  0.54, 0.58, defBay),
      );
      break;
    }

    // --- 🇪🇺 유럽 전자전·스웨덴 사브 5기체 파일런 ---
    case 'tornado_ecr': {
      const outW = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1), _mkOpt('aargm', 1)];
      const inW  = [_mkOpt('aargm', 1), _mkOpt('ashm', 1), _mkOpt('taurus', 1), _mkOpt('spear3', 4), _mkOpt('gbu32', 2), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('aargm', 1), _mkOpt('taurus', 1), _mkOpt('gbu32', 2), _mkOpt('spear3', 4), _mkOpt('ashm', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 (AIM/ARM)', 'external', -0.76, -0.76, 0.14, outW),
        _mkStation('W-L1', '좌 내익 (스위블)',  'external', -0.44, -0.44, 0.04, inW, { wet: true }),
        _mkStation('F-L',  '동체 하부 좌',      'external', -0.18, -0.18, 0.08, fus),
        _mkStation('F-C',  '동체 하부 중앙',    'external',  0.00,  0.00, 0.10, [_mkOpt('droptank', 1), _mkOpt('gbu32', 2), _mkOpt('mk84', 1)], { wet: true }),
        _mkStation('F-R',  '동체 하부 우',      'external',  0.18,  0.18, 0.08, fus),
        _mkStation('W-R1', '우 내익 (스위블)',  'external',  0.44,  0.44, 0.04, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 (AIM/ARM)', 'external',  0.76,  0.76, 0.14, outW),
      );
      break;
    }

    case 'j35j': {
      const outW = [_mkOpt('aim9m', 1), _mkOpt('sneb68', 18), _mkOpt('mk83', 1)];
      const inW  = [_mkOpt('aim9m', 1), _mkOpt('sneb68', 18), _mkOpt('mk84', 1), _mkOpt('mk83', 1), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('aim9m', 1), _mkOpt('droptank', 1), _mkOpt('mk83', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.76, -0.76, 0.18, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.44, -0.44, 0.08, inW, { wet: true }),
        _mkStation('F-L',  '복부 좌 F-L',  'external', -0.18, -0.18, 0.04, fus, { wet: true }),
        _mkStation('F-R',  '복부 우 F-R',  'external',  0.18,  0.18, 0.04, fus, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.44,  0.44, 0.08, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.76,  0.76, 0.18, outW),
      );
      break;
    }

    case 'ja37': {
      const outW = [_mkOpt('aim9m', 1), _mkOpt('sneb68', 18), _mkOpt('agm', 1)];
      const inW  = [_mkOpt('aim120', 1), _mkOpt('ashm', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('sneb68', 18), _mkOpt('agm', 1)];
      const fus  = [_mkOpt('aim9m', 1), _mkOpt('aim120', 1), _mkOpt('mk84', 1), _mkOpt('ashm', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 V7L',  'external', -0.78, -0.78, 0.18, outW),
        _mkStation('W-L1', '좌 내익 V7V',  'external', -0.46, -0.46, 0.08, inW),
        _mkStation('F-L',  '동체 좌 S7V',  'external', -0.20, -0.20, 0.04, fus),
        _mkStation('CL',   '동체 중앙 S7C','external',  0.00,  0.00, 0.06, cl, { wet: true }),
        _mkStation('F-R',  '동체 우 S7H',  'external',  0.20,  0.20, 0.04, fus),
        _mkStation('W-R1', '우 내익 V7H',  'external',  0.46,  0.46, 0.08, inW),
        _mkStation('W-R2', '우 외익 V7R',  'external',  0.78,  0.78, 0.18, outW),
      );
      break;
    }

    case 'gripen_c': {
      const tip  = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1)];
      const outW = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1), _mkOpt('agm', 1), _mkOpt('bk90', 1)];
      const inW  = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1), _mkOpt('taurus', 1), _mkOpt('droptank', 1), _mkOpt('agm', 1), _mkOpt('bk90', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('gbu32', 1), _mkOpt('meteor', 1)];
      S.push(
        _mkStation('WT-L', '좌 익단 1L',   'external', -0.96, -0.96, 0.24, tip),
        _mkStation('W-L2', '좌 외익 3L',   'external', -0.68, -0.68, 0.14, outW),
        _mkStation('W-L1', '좌 내익 2L',   'external', -0.38, -0.38, 0.06, inW, { wet: true }),
        _mkStation('CL',   '동체 중앙 5C', 'external',  0.00,  0.00, 0.06, cl, { wet: true }),
        _mkStation('W-R1', '우 내익 2R',   'external',  0.38,  0.38, 0.06, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 3R',   'external',  0.68,  0.68, 0.14, outW),
        _mkStation('WT-R', '우 익단 1R',   'external',  0.96,  0.96, 0.24, tip),
      );
      break;
    }

    case 'gripen_e': {
      const tip  = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1)];
      const outW = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('ashm', 1), _mkOpt('spear3', 4), _mkOpt('sdb', 4), _mkOpt('gbu32', 1), _mkOpt('agm', 1), _mkOpt('bk90', 1)];
      const inW  = [_mkOpt('meteor', 2), _mkOpt('meteor', 1), _mkOpt('aim120', 2), _mkOpt('taurus', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('spear3', 4), _mkOpt('gbu32', 1), _mkOpt('droptank', 1), _mkOpt('agm', 1), _mkOpt('bk90', 1)];
      const fus  = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('gbu32', 1), _mkOpt('ashm', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('gbu32', 1)];
      S.push(
        _mkStation('WT-L', '좌 익단 1L',   'external', -0.96, -0.96, 0.24, tip),
        _mkStation('W-L2', '좌 외익 3L',   'external', -0.68, -0.68, 0.14, outW),
        _mkStation('W-L1', '좌 내익 2L',   'external', -0.40, -0.40, 0.06, inW, { wet: true }),
        _mkStation('F-L',  '동체 좌 4L',   'external', -0.18, -0.18, 0.04, fus),
        _mkStation('CL',   '동체 중앙 5C', 'external',  0.00,  0.00, 0.06, cl, { wet: true }),
        _mkStation('F-R',  '동체 우 4R',   'external',  0.18,  0.18, 0.04, fus),
        _mkStation('W-R1', '우 내익 2R',   'external',  0.40,  0.40, 0.06, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 3R',   'external',  0.68,  0.68, 0.14, outW),
        _mkStation('WT-R', '우 익단 1R',   'external',  0.96,  0.96, 0.24, tip),
      );
      break;
    }

    case 'j36': {
      // 중국 청두 6세대 3발 대형 전폭·타격기 J-36: 7.6m급 초대형 중앙주창 2 + 좌우 중형 보조창 4 + 측면창 2 (총 8 내부창)
      const sideBay = [_mkOpt('pl10', 2), _mkOpt('pl10', 1), _mkOpt('pl15', 1)];
      const midBay  = [_mkOpt('pl17', 3), _mkOpt('pl17', 2), _mkOpt('pl17', 1), _mkOpt('pl15', 3), _mkOpt('pl15', 2), _mkOpt('pl15', 1), _mkOpt('ls6', 4), _mkOpt('kh31p', 2), _mkOpt('ashm', 1)];
      const ctrBay  = [_mkOpt('ashm', 2), _mkOpt('ashm', 1), _mkOpt('ls6', 6), _mkOpt('ls6', 4), _mkOpt('kh31p', 2), _mkOpt('pl17', 3), _mkOpt('pl17', 2), _mkOpt('pl15', 2)];
      S.push(
        _mkStation('IB-L',  '내부 좌측 측면창',       'internal', -0.28, -0.52, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌 중형창',    'internal', -0.15, -0.30, 0.40, midBay),
        _mkStation('IB-AL', '내부 후방 좌 중형창',    'internal', -0.15, -0.26, 0.58, midBay),
        _mkStation('IB-CF', '내부 중앙 전방 초대형창', 'internal',  0.00,  0.00, 0.36, ctrBay),
        _mkStation('IB-CA', '내부 중앙 후방 초대형창', 'internal',  0.00,  0.00, 0.60, ctrBay),
        _mkStation('IB-FR', '내부 전방 우 중형창',    'internal',  0.15,  0.30, 0.40, midBay),
        _mkStation('IB-AR', '내부 후방 우 중형창',    'internal',  0.15,  0.26, 0.58, midBay),
        _mkStation('IB-R',  '내부 우측 측면창',       'internal',  0.28,  0.52, 0.50, sideBay),
      );
      break;
    }

    case 'fcas': {
      // 유럽 6세대 함재 옴니롤 FCAS NGF: 대형 내부창 6 + 비스트 외부 2 (Meteor / IRIS-T / MICA IR / SCALP-EG / TAURUS / Exocet F5 / AASM / SPEAR 3 / GBU-32)
      const sideBay = [_mkOpt('iris_t', 2), _mkOpt('mica_ir', 2), _mkOpt('iris_t', 1)];
      const mainBay = [_mkOpt('meteor', 3), _mkOpt('meteor', 2), _mkOpt('meteor', 1), _mkOpt('scalp', 1), _mkOpt('taurus', 1), _mkOpt('ashm', 1), _mkOpt('spear3', 4), _mkOpt('aasm', 3), _mkOpt('sdb', 4), _mkOpt('gbu32', 2)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('scalp', 1), _mkOpt('ashm', 1), _mkOpt('taurus', 1), _mkOpt('meteor', 2), _mkOpt('meteor', 1)];
      S.push(
        _mkStation('IB-L',  '내부 좌측창 Side Bay',  'internal', -0.20, -0.40, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌주창',      'internal', -0.08, -0.18, 0.42, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',      'internal', -0.08, -0.14, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',      'internal',  0.08,  0.18, 0.42, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',      'internal',  0.08,  0.14, 0.58, mainBay),
        _mkStation('IB-R',  '내부 우측창 Side Bay',  'internal',  0.20,  0.40, 0.50, sideBay),
        _mkStation('EX-L1', '외부 좌 내익 Beast',    'external', -0.46, -0.46, 0.02, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 Beast',    'external',  0.46,  0.46, 0.02, extWet, { wet: true }),
      );
      break;
    }

    case 'pakda': {
      // 러시아 투폴레프 6세대 전익 스텔스 전략폭격기 PAK-DA: 거대 회전식 내부무장창 6 + 자위 AAM 측면창 4 (Kh-101 시그니처 탑재)
      const defBay  = [_mkOpt('r37', 2), _mkOpt('r77m', 2), _mkOpt('r74', 2)];
      const rotBay  = [_mkOpt('kh101', 2), _mkOpt('kh69', 2), _mkOpt('kh59', 2), _mkOpt('kh47', 1), _mkOpt('umpk1500', 2), _mkOpt('umpk500', 6), _mkOpt('kab500', 4), _mkOpt('kh31p', 2), _mkOpt('ashm', 2)];
      S.push(
        _mkStation('IB-SLF', '내부 좌전방 자위 AAM창', 'internal', -0.34, -0.58, 0.40, defBay),
        _mkStation('IB-SLA', '내부 좌후방 자위 AAM창', 'internal', -0.32, -0.54, 0.58, defBay),
        _mkStation('IB-FL',  '내부 전방 좌 회전창',    'internal', -0.14, -0.26, 0.32, rotBay),
        _mkStation('IB-ML',  '내부 중앙 좌 회전창',    'internal', -0.14, -0.24, 0.48, rotBay),
        _mkStation('IB-AL',  '내부 후방 좌 회전창',    'internal', -0.14, -0.22, 0.64, rotBay),
        _mkStation('IB-FR',  '내부 전방 우 회전창',    'internal',  0.14,  0.26, 0.32, rotBay),
        _mkStation('IB-MR',  '내부 중앙 우 회전창',    'internal',  0.14,  0.24, 0.48, rotBay),
        _mkStation('IB-AR',  '내부 후방 우 회전창',    'internal',  0.14,  0.22, 0.64, rotBay),
        _mkStation('IB-SRF', '내부 우전방 자위 AAM창', 'internal',  0.34,  0.58, 0.40, defBay),
        _mkStation('IB-SRA', '내부 우후방 자위 AAM창', 'internal',  0.32,  0.54, 0.58, defBay),
      );
      break;
    }

    case 'kfxx': {
      // 대한민국 6세대 국산 무미익 스텔스 전폭·다목적 KF-XX: 대형 내부창 6 + 비스트 외부 2 (천룡 / TAURUS / KGGB / SDB / GBU-32 / Meteor / AIM-120D / IRIS-T)
      const sideBay = [_mkOpt('iris_t', 2), _mkOpt('iris_t', 1)];
      const mainBay = [_mkOpt('meteor', 3), _mkOpt('meteor', 2), _mkOpt('meteor', 1), _mkOpt('aim120', 2), _mkOpt('cheonryong', 1), _mkOpt('taurus', 1), _mkOpt('kggb', 4), _mkOpt('sdb', 4), _mkOpt('gbu32', 2), _mkOpt('cbu105', 2)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('cheonryong', 1), _mkOpt('taurus', 1), _mkOpt('kggb', 2), _mkOpt('meteor', 1)];
      S.push(
        _mkStation('IB-L',  '내부 좌측창 Side Bay',  'internal', -0.20, -0.40, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌주창',      'internal', -0.08, -0.18, 0.42, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',      'internal', -0.08, -0.14, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',      'internal',  0.08,  0.18, 0.42, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',      'internal',  0.08,  0.14, 0.58, mainBay),
        _mkStation('IB-R',  '내부 우측창 Side Bay',  'internal',  0.20,  0.40, 0.50, sideBay),
        _mkStation('EX-L1', '외부 좌 내익 Beast',    'external', -0.46, -0.46, 0.02, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 Beast',    'external',  0.46,  0.46, 0.02, extWet, { wet: true }),
      );
      break;
    }

    case 'harrier_gr3': {
      // 영국 Harrier GR.3: 5개 외부 파일런 (AIM-9G/L, SNEB-68 / Hydra 로켓, BL755 / Mk.83 2연장 / Mk.84 단발)
      const outOpts = [_mkOpt('aim9m', 1), _mkOpt('sneb68', 18), _mkOpt('hydra70', 18), _mkOpt('bl755', 2), _mkOpt('mk83', 1)];
      const inOpts  = [_mkOpt('bl755', 2), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('sneb68', 18), _mkOpt('hydra70', 18), _mkOpt('droptank', 1)];
      const clOpts  = [_mkOpt('bl755', 2), _mkOpt('mk83', 2), _mkOpt('mk83', 1), _mkOpt('mk84', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1',   'external', -0.78, -0.78, 0.10, outOpts),
        _mkStation('S2', '좌 내익 S2',   'external', -0.44, -0.44, 0.02, inOpts, { wet: true }),
        _mkStation('S3', '동체 중앙 S3', 'external',  0.00,  0.00, 0.08, clOpts, { wet: true }),
        _mkStation('S4', '우 내익 S4',   'external',  0.44,  0.44, 0.02, inOpts, { wet: true }),
        _mkStation('S5', '우 외익 S5',   'external',  0.78,  0.78, 0.10, outOpts),
      );
      break;
    }

    case 'harrier_na': {
      // AV-8B Harrier II Night Attack: 6개 주익 파일런 (LAU-117 매버릭 단발 · GBU-32 단발 · SDB 4연장 · 로켓 · AIM-9M)
      const outOpts = [_mkOpt('aim9m', 1), _mkOpt('hydra70', 19), _mkOpt('mk83', 1), _mkOpt('apkws', 7)];
      const midOpts = [_mkOpt('agm', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('mk83', 1), _mkOpt('hydra70', 19), _mkOpt('apkws', 7)];
      const inOpts  = [_mkOpt('gbu32', 1), _mkOpt('agm', 1), _mkOpt('mk84', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1',   'external', -0.86, -0.84, 0.12, outOpts),
        _mkStation('S2', '좌 중익 S2',   'external', -0.60, -0.58, 0.06, midOpts),
        _mkStation('S3', '좌 내익 S3',   'external', -0.34, -0.34, 0.00, inOpts, { wet: true }),
        _mkStation('S4', '우 내익 S4',   'external',  0.34,  0.34, 0.00, inOpts, { wet: true }),
        _mkStation('S5', '우 중익 S5',   'external',  0.60,  0.58, 0.06, midOpts),
        _mkStation('S6', '우 외익 S6',   'external',  0.86,  0.84, 0.12, outOpts),
      );
      break;
    }

    case 'harrier2p': {
      // AV-8B Harrier II Plus (APG-65 레이더): 6개 주익 + 동체 중앙 (중/내익 AIM-120 각 1발 = 최대 4발, AGM-65/GBU-32/대함 단발)
      const outOpts = [_mkOpt('aim9', 1), _mkOpt('aim9m', 1), _mkOpt('hydra70', 19), _mkOpt('apkws', 7)];
      const midOpts = [_mkOpt('aim120', 1), _mkOpt('agm', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('ashm', 1), _mkOpt('mk83', 1), _mkOpt('apkws', 7)];
      const inOpts  = [_mkOpt('aim120', 1), _mkOpt('gbu32', 1), _mkOpt('agm', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('droptank', 1)];
      const clOpts  = [_mkOpt('droptank', 1), _mkOpt('gbu32', 1), _mkOpt('agm', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1',   'external', -0.86, -0.84, 0.12, outOpts),
        _mkStation('S2', '좌 중익 S2',   'external', -0.60, -0.58, 0.06, midOpts),
        _mkStation('S3', '좌 내익 S3',   'external', -0.34, -0.34, 0.00, inOpts, { wet: true }),
        _mkStation('CL', '동체 중앙 CL', 'external',  0.00,  0.00, 0.06, clOpts, { wet: true }),
        _mkStation('S4', '우 내익 S4',   'external',  0.34,  0.34, 0.00, inOpts, { wet: true }),
        _mkStation('S5', '우 중익 S5',   'external',  0.60,  0.58, 0.06, midOpts),
        _mkStation('S6', '우 외익 S6',   'external',  0.86,  0.84, 0.12, outOpts),
      );
      break;
    }

    case 'a7d': {
      // 미 공군 3세대 아음속 공격기 A-7D Corsair II: 동체 측면 AIM-9 레일 2 + 주익 6스테이션 (TER Mk.83/CBU-87 3연장, LAU-88 매버릭 2연장, 월아이/불펍/Mk.84 단발)
      const cheekOpts = [_mkOpt('aim9m', 1)];
      const outOpts = [_mkOpt('aim9m', 1), _mkOpt('walleye', 1), _mkOpt('agm12', 1), _mkOpt('agm45', 1), _mkOpt('zuni', 8), _mkOpt('hydra70', 19), _mkOpt('mk83', 2), _mkOpt('cbu87', 2), _mkOpt('cbu87', 1)];
      const midOpts = [_mkOpt('walleye', 1), _mkOpt('agm12', 1), _mkOpt('agm45', 1), _mkOpt('zuni', 8), _mkOpt('mk83', 3), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('agm', 2), _mkOpt('cbu87', 3), _mkOpt('cbu87', 2), _mkOpt('hydra70', 19)];
      const inOpts  = [_mkOpt('walleye', 1), _mkOpt('agm12', 1), _mkOpt('agm45', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 3), _mkOpt('mk83', 2), _mkOpt('cbu87', 3), _mkOpt('agm', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1',       'external', -0.86, -0.84, 0.10, outOpts),
        _mkStation('S2', '좌 중익 S2',       'external', -0.60, -0.58, 0.04, midOpts),
        _mkStation('S3', '좌 내익 S3',       'external', -0.36, -0.36, -0.02, inOpts, { wet: true }),
        _mkStation('FL', '좌 동체 측면 AIM-9','external', -0.18, -0.18, -0.10, cheekOpts),
        _mkStation('FR', '우 동체 측면 AIM-9','external',  0.18,  0.18, -0.10, cheekOpts),
        _mkStation('S4', '우 내익 S4',       'external',  0.36,  0.36, -0.02, inOpts, { wet: true }),
        _mkStation('S5', '우 중익 S5',       'external',  0.60,  0.58, 0.04, midOpts),
        _mkStation('S6', '우 외익 S6',       'external',  0.86,  0.84, 0.10, outOpts),
      );
      break;
    }

    case 'f15e': {
      // 미 공군 4.5세대 전폭기 F-15E Strike Eagle: 11스테이션 (LAU-128 4레일 단발 + 2 주익 습식 + 4 CFT + 중앙, 최대 AAM 8발)
      const railOpts = [_mkOpt('aim9', 1), _mkOpt('aim120', 1), _mkOpt('aim9m', 1)];
      const midOpts = [_mkOpt('gbu31', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('jassm', 1), _mkOpt('aargm', 1), _mkOpt('agm', 2), _mkOpt('aim120', 1), _mkOpt('droptank', 1), _mkOpt('apkws', 7)];
      const cftOpts = [_mkOpt('sdb', 4), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('gbu31', 1), _mkOpt('jassm', 1), _mkOpt('aargm', 1), _mkOpt('cbu105', 2), _mkOpt('mk84', 1), _mkOpt('aim120', 1)];
      const clOpts  = [_mkOpt('droptank', 1), _mkOpt('gbu32', 1), _mkOpt('gbu31', 1), _mkOpt('jassm', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('S2A',  '좌 외측 레일 S2A', 'external', -0.84, -0.84, 0.08, railOpts),
        _mkStation('S2',   '좌 주익 S2',       'external', -0.60, -0.60, 0.02, midOpts, { wet: true }),
        _mkStation('S2B',  '좌 내측 레일 S2B', 'external', -0.44, -0.44, -0.08, railOpts),
        _mkStation('CFTL1','좌 CFT 전방',      'external', -0.26, -0.28, 0.02, cftOpts),
        _mkStation('CFTL2','좌 CFT 후방',      'external', -0.22, -0.20, 0.14, cftOpts),
        _mkStation('CL',   '동체 중앙 CL',     'external',  0.00,  0.00, 0.06, clOpts, { wet: true }),
        _mkStation('CFTR2','우 CFT 후방',      'external',  0.22,  0.20, 0.14, cftOpts),
        _mkStation('CFTR1','우 CFT 전방',      'external',  0.26,  0.28, 0.02, cftOpts),
        _mkStation('S8B',  '우 내측 레일 S8B', 'external',  0.44,  0.44, -0.08, railOpts),
        _mkStation('S8',   '우 주익 S8',       'external',  0.60,  0.60, 0.02, midOpts, { wet: true }),
        _mkStation('S8A',  '우 외측 레일 S8A', 'external',  0.84,  0.84, 0.08, railOpts),
      );
      break;
    }

    case 'f8e': {
      // 미 해군 3세대 함재 전투기 F-8E Crusader: 동체 측면 Y-레일 + 주익 + 동체 하부 (AIM-9M, AGM-12 불펍, Zuni 로켓, Mk.83/84)
      const sideOpts = [_mkOpt('aim9d', 2), _mkOpt('aim9d', 1), _mkOpt('zuni', 8), _mkOpt('agm12', 1), _mkOpt('hydra70', 19), _mkOpt('aim9c', 2), _mkOpt('aim9c', 1)];
      const wingOpts = [_mkOpt('zuni', 8), _mkOpt('agm12', 1), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('hydra70', 19), _mkOpt('droptank', 1)];
      const clOpts   = [_mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('agm12', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 주익 S1',       'external', -0.62, -0.62, 0.04, wingOpts, { wet: true }),
        _mkStation('S2', '좌 동체 Y-레일 S2','external', -0.24, -0.26, 0.12, sideOpts),
        _mkStation('CL', '동체 중앙 CL',     'external',  0.00,  0.00, 0.06, clOpts),
        _mkStation('S3', '우 동체 Y-레일 S3','external',  0.24,  0.26, 0.12, sideOpts),
        _mkStation('S4', '우 주익 S4',       'external',  0.62,  0.62, 0.04, wingOpts, { wet: true }),
      );
      break;
    }

    case 'f14d': {
      // 실기 F-14D Super Tomcat 고증: 글러브 S1B/S8B 각 1발 + 동체 터널 LAU-93 팔레트 4곳(T3~T6) 각 1발 = AIM-54C 최대 6발 (단일 터널 2발 탑재 불가)
      const gloveOut = [_mkOpt('aim9m', 1), _mkOpt('aim7', 1)];
      const gloveIn  = [_mkOpt('aim54', 1), _mkOpt('aim7', 1), _mkOpt('gbu32', 1), _mkOpt('droptank', 1)];
      const tunnel   = [_mkOpt('aim54', 1), _mkOpt('aim7', 1), _mkOpt('gbu32', 1), _mkOpt('mk83', 1)];
      S.push(
        _mkStation('S1A', '좌 글러브 외측 S1A', 'external', -0.62, -0.62, 0.08, gloveOut),
        _mkStation('S1B', '좌 글러브 내측 S1B', 'external', -0.42, -0.44, 0.02, gloveIn, { wet: true }),
        _mkStation('T3',  '동체 좌전 터널 T3',  'external', -0.16, -0.18, -0.06, tunnel),
        _mkStation('T4',  '동체 좌후 터널 T4',  'external', -0.16, -0.16, 0.14, tunnel),
        _mkStation('T5',  '동체 우전 터널 T5',  'external',  0.16,  0.18, -0.06, tunnel),
        _mkStation('T6',  '동체 우후 터널 T6',  'external',  0.16,  0.16, 0.14, tunnel),
        _mkStation('S8B', '우 글러브 내측 S8B', 'external',  0.42,  0.44, 0.02, gloveIn, { wet: true }),
        _mkStation('S8A', '우 글러브 외측 S8A', 'external',  0.62,  0.62, 0.08, gloveOut),
      );
      break;
    }

    case 'a4m': {
      // 미 해군/해병대 3세대 경량 함재 공격기 A-4M Skyhawk: 외·중·내익 + 동체 중앙 (AIM-9M, 월아이, 불펍, 슈라이크, Zuni, Hydra, Mk.83/84)
      const outOpts = [_mkOpt('aim9m', 1), _mkOpt('agm45', 1), _mkOpt('zuni', 4), _mkOpt('hydra70', 19), _mkOpt('mk83', 1)];
      const midOpts = [_mkOpt('walleye', 1), _mkOpt('agm12', 1), _mkOpt('agm45', 1), _mkOpt('zuni', 8), _mkOpt('zuni', 4), _mkOpt('mk83', 2), _mkOpt('hydra70', 19)];
      const inOpts  = [_mkOpt('walleye', 1), _mkOpt('agm12', 1), _mkOpt('agm45', 1), _mkOpt('zuni', 8), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('agm', 1), _mkOpt('hydra70', 19), _mkOpt('droptank', 1)];
      const clOpts  = [_mkOpt('mk84', 1), _mkOpt('mk83', 3), _mkOpt('mk83', 2), _mkOpt('zuni', 8), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1',  '좌 외익 S1',   'external', -0.82, -0.80, 0.10, outOpts),
        _mkStation('S2',  '좌 중익 S2',   'external', -0.58, -0.58, 0.04, midOpts),
        _mkStation('S3',  '좌 내익 S3',   'external', -0.34, -0.34, 0.00, inOpts, { wet: true }),
        _mkStation('CL',  '동체 중앙 CL', 'external',  0.00,  0.00, 0.06, clOpts, { wet: true }),
        _mkStation('S4',  '우 내익 S4',   'external',  0.34,  0.34, 0.00, inOpts, { wet: true }),
        _mkStation('S5',  '우 중익 S5',   'external',  0.58,  0.58, 0.04, midOpts),
        _mkStation('S6',  '우 외익 S6',   'external',  0.82,  0.80, 0.10, outOpts),
      );
      break;
    }

    case 'a6e': {
      // 미 해군 4세대 전천후 무기관포 함재 중공격기 A-6E Intruder SWIP: 5대용량 MER 스테이션 (Mk.83 3연장/CBU-87 4연장, 하푼/HARM/Mk.84 단발)
      const outOpts = [_mkOpt('mk83', 3), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('aargm', 1), _mkOpt('agm', 2), _mkOpt('ashm', 1), _mkOpt('cbu87', 2), _mkOpt('hydra70', 19)];
      const inOpts  = [_mkOpt('mk84', 1), _mkOpt('mk83', 3), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('agm', 2), _mkOpt('ashm', 1), _mkOpt('aargm', 1), _mkOpt('cbu87', 2), _mkOpt('droptank', 1)];
      const clOpts  = [_mkOpt('mk84', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('aargm', 1), _mkOpt('cbu87', 4), _mkOpt('cbu87', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1',   'external', -0.78, -0.78, 0.06, outOpts),
        _mkStation('S2', '좌 내익 S2',   'external', -0.44, -0.44, 0.00, inOpts, { wet: true }),
        _mkStation('CL', '동체 중앙 CL', 'external',  0.00,  0.00, 0.06, clOpts, { wet: true }),
        _mkStation('S4', '우 내익 S4',   'external',  0.44,  0.44, 0.00, inOpts, { wet: true }),
        _mkStation('S5', '우 외익 S5',   'external',  0.78,  0.78, 0.06, outOpts),
      );
      break;
    }

    case 'su17m4': {
      // 소련 3세대 가변익 전폭기 Su-17M4 Fitter-K: 8스테이션 (Kh-23/S-24B 단발 APU-68, KAB/RBK-500 MBD2 2연장)
      const outOpts = [_mkOpt('r60m', 1), _mkOpt('s24b', 1), _mkOpt('s8kom', 20), _mkOpt('kab500', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const midOpts = [_mkOpt('kh23', 1), _mkOpt('kh25mp', 1), _mkOpt('kh29', 1), _mkOpt('s24b', 1), _mkOpt('kab500', 2), _mkOpt('rbk500', 2), _mkOpt('s8kom', 20), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const inOpts  = [_mkOpt('fab1500', 1), _mkOpt('kh23', 1), _mkOpt('kh25mp', 1), _mkOpt('kh29', 1), _mkOpt('s24b', 1), _mkOpt('kab500', 2), _mkOpt('rbk500', 2), _mkOpt('droptank', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const belly   = [_mkOpt('fab1500', 1), _mkOpt('kh23', 1), _mkOpt('kh25mp', 1), _mkOpt('kh29', 1), _mkOpt('rbk500', 2), _mkOpt('s24b', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1',       'external', -0.82, -0.80, 0.08, outOpts),
        _mkStation('S2', '좌 중익 S2',       'external', -0.56, -0.56, 0.02, midOpts),
        _mkStation('S3', '좌 내익 S3',       'external', -0.34, -0.34, 0.00, inOpts, { wet: true }),
        _mkStation('BL', '동체 하부 좌 BL',  'external', -0.14, -0.14, 0.08, belly),
        _mkStation('BR', '동체 하부 우 BR',  'external',  0.14,  0.14, 0.08, belly),
        _mkStation('S4', '우 내익 S4',       'external',  0.34,  0.34, 0.00, inOpts, { wet: true }),
        _mkStation('S5', '우 중익 S5',       'external',  0.56,  0.56, 0.02, midOpts),
        _mkStation('S6', '우 외익 S6',       'external',  0.82,  0.80, 0.08, outOpts),
      );
      break;
    }

    case 'yak38m': {
      // 소련 3세대 함재 STOVL 공격기 Yak-38M Forger: 경량 탑재량(최대 2톤급) 고증 — Kh-23/S-24B/KAB-500 단발
      const outOpts = [_mkOpt('r60m', 1), _mkOpt('s24b', 1), _mkOpt('s8kom', 20), _mkOpt('kh23', 1), _mkOpt('fab250', 1), _mkOpt('fab500', 1)];
      const inOpts  = [_mkOpt('s24b', 1), _mkOpt('s8kom', 20), _mkOpt('kh23', 1), _mkOpt('droptank', 1), _mkOpt('fab250', 1), _mkOpt('fab500', 1)];
      const clOpts  = [_mkOpt('droptank', 1), _mkOpt('fab250', 1), _mkOpt('fab500', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1',   'external', -0.74, -0.74, 0.06, outOpts),
        _mkStation('S2', '좌 내익 S2',   'external', -0.40, -0.40, 0.00, inOpts, { wet: true }),
        _mkStation('CL', '동체 중앙 CL', 'external',  0.00,  0.00, 0.06, clOpts, { wet: true }),
        _mkStation('S3', '우 내익 S3',   'external',  0.40,  0.40, 0.00, inOpts, { wet: true }),
        _mkStation('S4', '우 외익 S4',   'external',  0.74,  0.74, 0.06, outOpts),
      );
      break;
    }

    case 'mig29kr': {
      // 러시아 4.5세대 함재 다목적기 MiG-29KR Fulcrum-D: 7스테이션 (R-74/73, R-77-1, R-27ER, Kh-31P, Kh-29, Kh-35 대함, KAB-500, UMPK)
      const outOpts = [_mkOpt('r74', 1), _mkOpt('r73', 1), _mkOpt('r77_1', 1)];
      const midOpts = [_mkOpt('r77_1', 1), _mkOpt('r27er', 1), _mkOpt('kh31p', 1), _mkOpt('kh29', 1), _mkOpt('kab500', 2), _mkOpt('umpk500', 2), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const inOpts  = [_mkOpt('r77_1', 1), _mkOpt('ashm', 1), _mkOpt('kh31p', 1), _mkOpt('kh29', 1), _mkOpt('umpk500', 2), _mkOpt('droptank', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const clOpts  = [_mkOpt('droptank', 1), _mkOpt('kab500', 1), _mkOpt('umpk500', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1',   'external', -0.86, -0.84, 0.10, outOpts),
        _mkStation('S2', '좌 중익 S2',   'external', -0.60, -0.58, 0.04, midOpts),
        _mkStation('S3', '좌 내익 S3',   'external', -0.34, -0.34, 0.00, inOpts, { wet: true }),
        _mkStation('CL', '동체 중앙 CL', 'external',  0.00,  0.00, 0.08, clOpts, { wet: true }),
        _mkStation('S5', '우 내익 S5',   'external',  0.34,  0.34, 0.00, inOpts, { wet: true }),
        _mkStation('S6', '우 중익 S6',   'external',  0.60,  0.58, 0.04, midOpts),
        _mkStation('S7', '우 외익 S7',   'external',  0.86,  0.84, 0.10, outOpts),
      );
      break;
    }

    case 'jaguar': {
      // 영국/프랑스 3세대 공격기 SEPECAT Jaguar GR.1: 오버윙 AIM-9 레일 2 + 주익/중앙 5 (AS-30, Martel, SNEB-68, BL755, Mk.83/84)
      const overWing = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1)];
      const outOpts = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('as30', 1), _mkOpt('martel', 1), _mkOpt('sneb68', 18), _mkOpt('hydra70', 18), _mkOpt('bl755', 2), _mkOpt('bl755', 1), _mkOpt('mk83', 2), _mkOpt('mk83', 1)];
      const inOpts  = [_mkOpt('as30', 1), _mkOpt('martel', 1), _mkOpt('bl755', 2), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('agm', 1), _mkOpt('sneb68', 18), _mkOpt('hydra70', 18), _mkOpt('droptank', 1)];
      const clOpts  = [_mkOpt('bl755', 2), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('OW-L', '좌 오버윙 AAM', 'external', -0.88, -0.86, 0.14, overWing),
        _mkStation('S1',   '좌 외익 S1',    'external', -0.68, -0.66, 0.06, outOpts),
        _mkStation('S2',   '좌 내익 S2',    'external', -0.38, -0.38, 0.00, inOpts, { wet: true }),
        _mkStation('CL',   '동체 중앙 CL',  'external',  0.00,  0.00, 0.06, clOpts, { wet: true }),
        _mkStation('S4',   '우 내익 S4',    'external',  0.38,  0.38, 0.00, inOpts, { wet: true }),
        _mkStation('S5',   '우 외익 S5',    'external',  0.68,  0.66, 0.06, outOpts),
        _mkStation('OW-R', '우 오버윙 AAM', 'external',  0.88,  0.86, 0.14, overWing),
      );
      break;
    }

    case 'tornado_ids': {
      // 유럽 4세대 가변익 전폭기 Panavia Tornado IDS: 7스테이션 (AIM-9M 자위, MW-1 초저공 112연장 살포 포드, Mk.83/84, GBU-32, AGM, 대함, 연료탱크)
      const outOpts = [_mkOpt('aim9m', 1), _mkOpt('mk83', 2), _mkOpt('agm', 1)];
      const inOpts  = [_mkOpt('mk84', 1), _mkOpt('gbu32', 2), _mkOpt('cbu58', 1), _mkOpt('ashm', 1), _mkOpt('agm', 2), _mkOpt('droptank', 1)];
      const belly   = [_mkOpt('mk84', 1), _mkOpt('mk83', 3), _mkOpt('gbu32', 2), _mkOpt('ashm', 1)];
      const clOpts  = [_mkOpt('mw1', 1), _mkOpt('mk84', 1), _mkOpt('gbu32', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 회전 외익 S1', 'external', -0.76, -0.74, 0.08, outOpts),
        _mkStation('S2', '좌 회전 내익 S2', 'external', -0.48, -0.48, 0.02, inOpts, { wet: true }),
        _mkStation('BL', '동체 하부 좌 BL', 'external', -0.20, -0.20, 0.08, belly),
        _mkStation('CL', '동체 중앙 CL',    'external',  0.00,  0.00, 0.08, clOpts, { wet: true }),
        _mkStation('BR', '동체 하부 우 BR', 'external',  0.20,  0.20, 0.08, belly),
        _mkStation('S6', '우 회전 내익 S6', 'external',  0.48,  0.48, 0.02, inOpts, { wet: true }),
        _mkStation('S7', '우 회전 외익 S7', 'external',  0.76,  0.74, 0.08, outOpts),
      );
      break;
    }

    case 'tornado_gr4': {
      // 유럽 4.5세대 정밀타격 가변익 Tornado GR.4: 7스테이션 (IRIS-T/AIM-9X, MW-1 포드, TAURUS/SCALP, GBU-32, SDB, AGM, 대함)
      const outOpts = [_mkOpt('aim9m', 1)];
      const inOpts  = [_mkOpt('gbu32', 2), _mkOpt('agm', 2), _mkOpt('droptank', 1)];
      const belly   = [_mkOpt('scalp', 1), _mkOpt('gbu32', 2)];
      const clOpts  = [_mkOpt('gbu32', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 회전 외익 S1', 'external', -0.76, -0.74, 0.08, outOpts),
        _mkStation('S2', '좌 회전 내익 S2', 'external', -0.48, -0.48, 0.02, inOpts, { wet: true }),
        _mkStation('BL', '동체 하부 좌 BL', 'external', -0.20, -0.20, 0.08, belly),
        _mkStation('CL', '동체 중앙 CL',    'external',  0.00,  0.00, 0.08, clOpts, { wet: true }),
        _mkStation('BR', '동체 하부 우 BR', 'external',  0.20,  0.20, 0.08, belly),
        _mkStation('S6', '우 회전 내익 S6', 'external',  0.48,  0.48, 0.02, inOpts, { wet: true }),
        _mkStation('S7', '우 회전 외익 S7', 'external',  0.76,  0.74, 0.08, outOpts),
      );
      break;
    }

    case 'super_etendard': {
      // 프랑스 해군 4세대 함재 대함공격기 Super Étendard Modernisé: 5스테이션 (Magic 2, AM39 Exocet 대함, AASM, Mk.83/84, 로켓)
      const outOpts = [_mkOpt('magic2', 1), _mkOpt('hydra70', 18), _mkOpt('mk83', 1)];
      const inOpts  = [_mkOpt('ashm', 1), _mkOpt('aasm', 2), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('hydra70', 18), _mkOpt('droptank', 1)];
      const clOpts  = [_mkOpt('mk83', 2), _mkOpt('aasm', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1',   'external', -0.78, -0.76, 0.08, outOpts),
        _mkStation('S2', '좌 내익 S2',   'external', -0.44, -0.44, 0.00, inOpts, { wet: true }),
        _mkStation('CL', '동체 중앙 CL', 'external',  0.00,  0.00, 0.06, clOpts, { wet: true }),
        _mkStation('S4', '우 내익 S4',   'external',  0.44,  0.44, 0.00, inOpts, { wet: true }),
        _mkStation('S5', '우 외익 S5',   'external',  0.78,  0.76, 0.08, outOpts),
      );
      break;
    }

    case 'q5e': {
      // 중국 3세대 초음속 경량 공격기 Q-5E Fantan: 5스테이션 (PL-5E 자위, YJ-8 대함, 90mm 로켓포드, Mk.83/84)
      const outOpts = [_mkOpt('pl5e', 1), _mkOpt('type90', 14), _mkOpt('type90', 7), _mkOpt('type90', 18), _mkOpt('type250', 2), _mkOpt('type250', 1)];
      const inOpts  = [_mkOpt('ashm', 1), _mkOpt('type90', 14), _mkOpt('type250', 2), _mkOpt('type500', 1), _mkOpt('type90', 18), _mkOpt('droptank', 1)];
      const clOpts  = [_mkOpt('type250', 2), _mkOpt('type500', 1), _mkOpt('type90', 14), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1',   'external', -0.76, -0.74, 0.08, outOpts),
        _mkStation('S2', '좌 내익 S2',   'external', -0.42, -0.42, 0.00, inOpts, { wet: true }),
        _mkStation('CL', '동체 중앙 CL', 'external',  0.00,  0.00, 0.06, clOpts, { wet: true }),
        _mkStation('S4', '우 내익 S4',   'external',  0.42,  0.42, 0.00, inOpts, { wet: true }),
        _mkStation('S5', '우 외익 S5',   'external',  0.76,  0.74, 0.08, outOpts),
      );
      break;
    }

    case 'jh7a': {
      // 중국 4세대 쌍발 전폭기 JH-7A Flying Leopard: 7스테이션 (PL-5E/PL-10, YJ-83K 대함, Kh-31P 대레이더, LS-6 활공폭탄, Mk.84)
      const tipOpts = [_mkOpt('pl5e', 1), _mkOpt('pl10', 1)];
      const midOpts = [_mkOpt('ashm', 1), _mkOpt('kh31p', 1), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('type250', 2), _mkOpt('kd88', 1)];
      const inOpts  = [_mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('droptank', 1), _mkOpt('kd88', 1)];
      const clOpts  = [_mkOpt('type500', 1), _mkOpt('ls6', 2), _mkOpt('kh31p', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 익단 S1',   'external', -0.94, -0.90, 0.12, tipOpts),
        _mkStation('S2', '좌 중익 S2',   'external', -0.62, -0.60, 0.04, midOpts),
        _mkStation('S3', '좌 내익 S3',   'external', -0.34, -0.34, 0.00, inOpts, { wet: true }),
        _mkStation('CL', '동체 중앙 CL', 'external',  0.00,  0.00, 0.08, clOpts, { wet: true }),
        _mkStation('S5', '우 내익 S5',   'external',  0.34,  0.34, 0.00, inOpts, { wet: true }),
        _mkStation('S6', '우 중익 S6',   'external',  0.62,  0.60, 0.04, midOpts),
        _mkStation('S7', '우 익단 S7',   'external',  0.94,  0.90, 0.12, tipOpts),
      );
      break;
    }

    case 'jh7a2': {
      // 중국 4.5세대 정밀전폭기 JH-7A2: 7스테이션 (PL-10, YJ-83K 대함, Kh-31P, LS-6, 정밀 대지미사일)
      const tipOpts = [_mkOpt('pl10', 1), _mkOpt('pl5e', 1)];
      const midOpts = [_mkOpt('ashm', 1), _mkOpt('kh31p', 1), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('kd88', 1)];
      const inOpts  = [_mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('droptank', 1), _mkOpt('kd88', 1)];
      const clOpts  = [_mkOpt('ls6', 2), _mkOpt('kh31p', 1), _mkOpt('type500', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 익단 S1',   'external', -0.94, -0.90, 0.12, tipOpts),
        _mkStation('S2', '좌 중익 S2',   'external', -0.62, -0.60, 0.04, midOpts),
        _mkStation('S3', '좌 내익 S3',   'external', -0.34, -0.34, 0.00, inOpts, { wet: true }),
        _mkStation('CL', '동체 중앙 CL', 'external',  0.00,  0.00, 0.08, clOpts, { wet: true }),
        _mkStation('S5', '우 내익 S5',   'external',  0.34,  0.34, 0.00, inOpts, { wet: true }),
        _mkStation('S6', '우 중익 S6',   'external',  0.62,  0.60, 0.04, midOpts),
        _mkStation('S7', '우 익단 S7',   'external',  0.94,  0.90, 0.12, tipOpts),
      );
      break;
    }

    case 'j15': {
      // 중국 해군 4세대 카나드 함재 전투기 J-15 Flying Shark: 8스테이션 단발 레일 고증
      const tipOpts = [_mkOpt('pl10', 1), _mkOpt('pl5e', 1)];
      const outOpts = [_mkOpt('pl10', 1), _mkOpt('pl12', 1), _mkOpt('kh31p', 1)];
      const inOpts  = [_mkOpt('pl12', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('droptank', 1), _mkOpt('kd88', 1)];
      const cenOpts = [_mkOpt('pl12', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('kd88', 1)];
      S.push(
        _mkStation('S1', '좌 익단 S1',     'external', -0.94, -0.90, 0.12, tipOpts),
        _mkStation('S2', '좌 외익 S2',     'external', -0.66, -0.64, 0.05, outOpts),
        _mkStation('S3', '좌 내익 S3',     'external', -0.38, -0.38, 0.00, inOpts, { wet: true }),
        _mkStation('S4', '좌 동체 하부 S4','external', -0.16, -0.16, 0.06, cenOpts),
        _mkStation('S5', '우 동체 하부 S5','external',  0.16,  0.16, 0.06, cenOpts),
        _mkStation('S6', '우 내익 S6',     'external',  0.38,  0.38, 0.00, inOpts, { wet: true }),
        _mkStation('S7', '우 외익 S7',     'external',  0.66,  0.64, 0.05, outOpts),
        _mkStation('S8', '우 익단 S8',     'external',  0.94,  0.90, 0.12, tipOpts),
      );
      break;
    }

    case 'j15t': {
      // 중국 해군 4.5세대 EMALS AESA 함재 다목적기 J-15T: 8스테이션 단발 레일 고증
      const tipOpts = [_mkOpt('pl10', 1), _mkOpt('pl5e', 1)];
      const outOpts = [_mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('pl10', 1), _mkOpt('kh31p', 1)];
      const inOpts  = [_mkOpt('pl15', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('droptank', 1), _mkOpt('kd88', 1)];
      const cenOpts = [_mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('type500', 1), _mkOpt('kd88', 1)];
      S.push(
        _mkStation('S1', '좌 익단 S1',     'external', -0.94, -0.90, 0.12, tipOpts),
        _mkStation('S2', '좌 외익 S2',     'external', -0.66, -0.64, 0.05, outOpts),
        _mkStation('S3', '좌 내익 S3',     'external', -0.38, -0.38, 0.00, inOpts, { wet: true }),
        _mkStation('S4', '좌 동체 하부 S4','external', -0.16, -0.16, 0.06, cenOpts),
        _mkStation('S5', '우 동체 하부 S5','external',  0.16,  0.16, 0.06, cenOpts),
        _mkStation('S6', '우 내익 S6',     'external',  0.38,  0.38, 0.00, inOpts, { wet: true }),
        _mkStation('S7', '우 외익 S7',     'external',  0.66,  0.64, 0.05, outOpts),
        _mkStation('S8', '우 익단 S8',     'external',  0.94,  0.90, 0.12, tipOpts),
      );
      break;
    }

    case 'rafale_m': {
      // 프랑스 해군 함재 옴니롤 Rafale M F4: 9스테이션 (Exocet / Meteor / MICA / AASM / SCALP / SPEAR 3)
      const tipOpts = [_mkOpt('mica_ir', 1), _mkOpt('mica_em', 1)];
      const outOpts = [_mkOpt('mica_ir', 1), _mkOpt('mica_em', 1), _mkOpt('meteor', 1), _mkOpt('aasm', 2)];
      const midOpts = [_mkOpt('meteor', 1), _mkOpt('mica_em', 1), _mkOpt('spear3', 2), _mkOpt('aasm', 2), _mkOpt('ashm', 1), _mkOpt('scalp', 1), _mkOpt('mk84', 1)];
      const inWet   = [_mkOpt('droptank', 1), _mkOpt('spear3', 2), _mkOpt('ashm', 1), _mkOpt('scalp', 1), _mkOpt('aasm', 2), _mkOpt('mk84', 1)];
      const cenOpts = [_mkOpt('droptank', 1), _mkOpt('ashm', 1), _mkOpt('scalp', 1), _mkOpt('meteor', 1)];
      S.push(
        _mkStation('S1', '좌 익단 S1',     'external', -0.94, -0.90, 0.14, tipOpts),
        _mkStation('S2', '좌 외익 S2',     'external', -0.72, -0.70, 0.08, outOpts),
        _mkStation('S3', '좌 중익 S3',     'external', -0.48, -0.48, 0.02, midOpts),
        _mkStation('S4', '좌 내익 습식 S4','external', -0.26, -0.26, -0.02, inWet, { wet: true }),
        _mkStation('CL', '동체 중앙 CL',   'external',  0.00,  0.00, 0.04, cenOpts, { wet: true }),
        _mkStation('S5', '우 내익 습식 S5','external',  0.26,  0.26, -0.02, inWet, { wet: true }),
        _mkStation('S6', '우 중익 S6',     'external',  0.48,  0.48, 0.02, midOpts),
        _mkStation('S7', '우 외익 S7',     'external',  0.72,  0.70, 0.08, outOpts),
        _mkStation('S8', '우 익단 S8',     'external',  0.94,  0.90, 0.14, tipOpts),
      );
      break;
    }

    case 'f35b_eur': {
      // 영국·이탈리아 해군 F-35B Lightning II (RN): 단축 내부창 4 + 외부 Beast 4 + 동체 중앙 건포드 (SPEAR 3 / Meteor / AIM-120 / GBU-32)
      const innerAam   = [_mkOpt('aim120', 1), _mkOpt('meteor', 1)];
      const innerHeavy = [_mkOpt('aim120', 1), _mkOpt('meteor', 1), _mkOpt('spear3', 4), _mkOpt('sdb', 4), _mkOpt('gbu32', 1)];
      const extOut     = [_mkOpt('aim9', 1), _mkOpt('iris_t', 1)];
      const extMid     = [_mkOpt('aim120', 1), _mkOpt('meteor', 1), _mkOpt('spear3', 4), _mkOpt('gbu32', 1), _mkOpt('ashm', 1), _mkOpt('scalp', 1)];
      const clPod      = [_mkOpt('gunPod', 1)];
      S.push(
        _mkStation('IB-L1', '내부 좌-1 AAM',     'internal', -0.14, -0.38, 0.52, innerAam),
        _mkStation('IB-L2', '내부 좌-2 중무장창','internal', -0.08, -0.13, 0.52, innerHeavy),
        _mkStation('CL',    '동체 하부 건포드',  'external',  0.00,  0.00, 0.08, clPod),
        _mkStation('IB-R2', '내부 우-2 중무장창','internal',  0.08,  0.13, 0.52, innerHeavy),
        _mkStation('IB-R1', '내부 우-1 AAM',     'internal',  0.14,  0.38, 0.52, innerAam),
        _mkStation('EX-L2', '외부 좌 외익 Beast','external', -0.78, -0.78, 0.08, extOut),
        _mkStation('EX-L1', '외부 좌 중익 Beast','external', -0.48, -0.48, 0.02, extMid),
        _mkStation('EX-R1', '외부 우 중익 Beast','external',  0.48,  0.48, 0.02, extMid),
        _mkStation('EX-R2', '외부 우 외익 Beast','external',  0.78,  0.78, 0.08, extOut),
      );
      break;
    }

    case 'b2a': {
      // 미국 5세대 전익 스텔스 전략폭격기 B-2A Spirit: 완전 내부 좌/우 대형 회전창 2실 (GBU-57 MOP 최대 2발 · JASSM/JDAM/JSOW ×16 · SDB ×32)
      const rotBay = [
        _mkOpt('gbu57', 1), _mkOpt('jassm', 8), _mkOpt('gbu31', 8), _mkOpt('jsow', 8),
        _mkOpt('sdb', 16), _mkOpt('cbu105', 8), _mkOpt('cbu87', 8), _mkOpt('cbu58', 8), _mkOpt('mk84', 8),
      ];
      S.push(
        _mkStation('IB-L', '좌 대형 회전 내부창 (RLA-L)', 'internal', -0.22, -0.34, 0.36, rotBay),
        _mkStation('IB-R', '우 대형 회전 내부창 (RLA-R)', 'internal',  0.22,  0.34, 0.36, rotBay),
      );
      break;
    }

    case 'su24mp': {
      // 러시아 4세대 전용 전자전·SEAD기 Su-24MP Fencer-F: 자위 R-60M + 주력 Kh-31P/Kh-25MP + 보조 KAB-500/연료탱크
      const outOpts = [_mkOpt('r60m', 2), _mkOpt('r60m', 1), _mkOpt('kh25mp', 1)];
      const midWet  = [_mkOpt('droptank', 1), _mkOpt('kh31p', 1), _mkOpt('kh25mp', 1), _mkOpt('kab500', 1)];
      const inOpts  = [_mkOpt('kh31p', 1), _mkOpt('kh25mp', 1), _mkOpt('kab500', 2), _mkOpt('umpk500', 2)];
      S.push(
        _mkStation('W-L3', '좌 외익 자위 S1', 'external', -0.78, -0.76, 0.14, outOpts),
        _mkStation('W-L2', '좌 중익 습식 S2', 'external', -0.52, -0.50, 0.08, midWet, { wet: true }),
        _mkStation('W-L1', '좌 내익 SEAD S3', 'external', -0.28, -0.28, 0.04, inOpts),
        _mkStation('W-R1', '우 내익 SEAD S4', 'external',  0.28,  0.28, 0.04, inOpts),
        _mkStation('W-R2', '우 중익 습식 S5', 'external',  0.52,  0.50, 0.08, midWet, { wet: true }),
        _mkStation('W-R3', '우 외익 자위 S6', 'external',  0.78,  0.76, 0.14, outOpts),
      );
      break;
    }

    case 'f35a_rok': {
      // 대한민국 공군 5세대 스텔스 F-35A Freedom Knight: 내부창 4실 + 비스트 외부 6스테이션 (한국 트리 무장 연동)
      const intSmall = [_mkOpt('aim120', 1), _mkOpt('aim120d', 1)];
      const intHeavy = [_mkOpt('gbu31', 1), _mkOpt('gbu32', 1), _mkOpt('jsow', 1), _mkOpt('sdb', 4), _mkOpt('aargm', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1)];
      const extTip   = [_mkOpt('aim9', 1), _mkOpt('aim9m', 1)];
      const extMid   = [_mkOpt('aim120', 1), _mkOpt('gbu32', 1)];
      const extIn    = [_mkOpt('gbu31', 1), _mkOpt('jsow', 1), _mkOpt('sdb', 4), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('W-L3', '좌 외익 비스트 S1', 'external', -0.82, -0.82, 0.16, extTip),
        _mkStation('W-L2', '좌 중익 비스트 S2', 'external', -0.58, -0.58, 0.10, extMid),
        _mkStation('W-L1', '좌 내익 비스트 S3', 'external', -0.34, -0.34, 0.06, extIn),
        _mkStation('IB-L2', '내부 좌 외창',     'internal', -0.22, -0.22, 0.04, intSmall),
        _mkStation('IB-L1', '내부 좌 주창',     'internal', -0.10, -0.10, 0.02, intHeavy),
        _mkStation('IB-R1', '내부 우 주창',     'internal',  0.10,  0.10, 0.02, intHeavy),
        _mkStation('IB-R2', '내부 우 외창',     'internal',  0.22,  0.22, 0.04, intSmall),
        _mkStation('W-R1', '우 내익 비스트 S4', 'external',  0.34,  0.34, 0.06, extIn),
        _mkStation('W-R2', '우 중익 비스트 S5', 'external',  0.58,  0.58, 0.10, extMid),
        _mkStation('W-R3', '우 외익 비스트 S6', 'external',  0.82,  0.82, 0.16, extTip),
      );
      break;
    }

    case 'j15dt': {
      // 중국 해군 4.5세대 CATOBAR 함재 전자전기 J-15DT: 양 익단 고정 EW 포드 + 8무장 스테이션 (PL-10/15, Kh-31P, YJ-83K/12, LS-6)
      const outAam  = [_mkOpt('pl10', 1), _mkOpt('pl5e', 1), _mkOpt('pl12', 1)];
      const midSead = [_mkOpt('kh31p', 1), _mkOpt('pl15', 1), _mkOpt('ls6', 2), _mkOpt('ashm', 1), _mkOpt('kd88', 1)];
      const inHvy   = [_mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('pl15', 1), _mkOpt('droptank', 1), _mkOpt('kd88', 1)];
      const belly   = [_mkOpt('pl15', 1), _mkOpt('kh31p', 1), _mkOpt('pl12', 1)];
      S.push(
        _mkStation('W-L3', '좌 외익 자위 S1', 'external', -0.74, -0.74, 0.14, outAam),
        _mkStation('W-L2', '좌 중익 SEAD S2', 'external', -0.52, -0.52, 0.08, midSead),
        _mkStation('W-L1', '좌 내익 중무장 S3','external', -0.30, -0.30, 0.04, inHvy, { wet: true }),
        _mkStation('B-L',  '동체 하부 좌',    'external', -0.12, -0.12, 0.02, belly),
        _mkStation('B-R',  '동체 하부 우',    'external',  0.12,  0.12, 0.02, belly),
        _mkStation('W-R1', '우 내익 중무장 S4','external',  0.30,  0.30, 0.04, inHvy, { wet: true }),
        _mkStation('W-R2', '우 중익 SEAD S5', 'external',  0.52,  0.52, 0.08, midSead),
        _mkStation('W-R3', '우 외익 자위 S6', 'external',  0.74,  0.74, 0.14, outAam),
      );
      break;
    }

    case 'f35a': {
      // 미 공군 5세대 F-35A Lightning II (내장 GAU-22/A 25mm · 9G): 내부창 4 + 외부 Beast 6 (JSOW / GBU-31 / SDB / AARGM)
      const innerAam   = [_mkOpt('aim120', 1)];
      const innerHeavy = [_mkOpt('aim120', 1), _mkOpt('gbu31', 1), _mkOpt('jsow', 1), _mkOpt('sdb', 4), _mkOpt('aargm', 1)];
      const extOut     = [_mkOpt('aim9', 1)];
      const extMid     = [_mkOpt('aim120', 1), _mkOpt('jsow', 1), _mkOpt('gbu31', 1), _mkOpt('sdb', 4), _mkOpt('jassm', 1), _mkOpt('aargm', 1)];
      const extIn      = [_mkOpt('droptank', 1), _mkOpt('gbu31', 1), _mkOpt('jsow', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('cbu105', 1)];
      S.push(
        _mkStation('IB-L1', '내부 좌-1 AAM',           'internal', -0.14, -0.38, 0.52, innerAam),
        _mkStation('IB-L2', '내부 좌-2 중무장창',      'internal', -0.08, -0.13, 0.52, innerHeavy),
        _mkStation('IB-R2', '내부 우-2 중무장창',      'internal',  0.08,  0.13, 0.52, innerHeavy),
        _mkStation('IB-R1', '내부 우-1 AAM',           'internal',  0.14,  0.38, 0.52, innerAam),
        _mkStation('EX-L3', '외부 좌 외익 Beast',      'external', -0.82, -0.82, 0.08, extOut),
        _mkStation('EX-L2', '외부 좌 중익 Beast',      'external', -0.58, -0.58, 0.03, extMid),
        _mkStation('EX-L1', '외부 좌 내익 습식 Beast', 'external', -0.35, -0.35, -0.01, extIn, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 습식 Beast', 'external',  0.35,  0.35, -0.01, extIn, { wet: true }),
        _mkStation('EX-R2', '외부 우 중익 Beast',      'external',  0.58,  0.58, 0.03, extMid),
        _mkStation('EX-R3', '외부 우 외익 Beast',      'external',  0.82,  0.82, 0.08, extOut),
      );
      break;
    }

    case 'yak141': {
      // 소련 해군 4세대 초음속 STOVL 함재기 Yak-141 Freestyle: 7스테이션 단발 레일 고증
      const tipOpts = [_mkOpt('r73', 1), _mkOpt('r60m', 1)];
      const outOpts = [_mkOpt('r73', 1), _mkOpt('r60m', 1), _mkOpt('r77_1', 1), _mkOpt('umpk500', 1), _mkOpt('s8kom', 20)];
      const inOpts  = [_mkOpt('r77_1', 1), _mkOpt('r27er', 1), _mkOpt('r73', 1), _mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('umpk500', 1), _mkOpt('kab500', 1), _mkOpt('droptank', 1)];
      const clOpts  = [_mkOpt('droptank', 1), _mkOpt('r77_1', 1), _mkOpt('fab1500', 1), _mkOpt('kh31p', 1), _mkOpt('umpk500', 1)];
      S.push(
        _mkStation('S1A', '좌 익단 레일', 'external', -0.92, -0.90, 0.14, tipOpts),
        _mkStation('S1',  '좌 외익 S1',   'external', -0.72, -0.70, 0.10, outOpts),
        _mkStation('S2',  '좌 내익 S2',   'external', -0.42, -0.42, 0.02, inOpts, { wet: true }),
        _mkStation('CL',  '동체 중앙 CL', 'external',  0.00,  0.00, 0.06, clOpts, { wet: true }),
        _mkStation('S3',  '우 내익 S3',   'external',  0.42,  0.42, 0.02, inOpts, { wet: true }),
        _mkStation('S4',  '우 외익 S4',   'external',  0.72,  0.70, 0.10, outOpts),
        _mkStation('S4A', '우 익단 레일', 'external',  0.92,  0.90, 0.14, tipOpts),
      );
      break;
    }

    case 'su30sm2': {
      // 러시아 공군 4.5세대 3D TVC 다목적 전폭기 Su-30SM2: 주익 단발 AKU-170/58 + 동체 중앙 텐덤 2x2 (최대 AAM 12발)
      const tipOpts = [_mkOpt('r74', 1), _mkOpt('r73', 1)];
      const outOpts = [_mkOpt('r77_1', 1), _mkOpt('aim120', 1), _mkOpt('r74', 1), _mkOpt('kh31p', 1), _mkOpt('umpk500', 2), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const midOpts = [_mkOpt('r37', 1), _mkOpt('r77_1', 1), _mkOpt('aim120', 1), _mkOpt('kh69', 1), _mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('umpk500', 2), _mkOpt('umpk1500', 1), _mkOpt('kh29', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const inWet   = [_mkOpt('r37', 1), _mkOpt('r77_1', 1), _mkOpt('aim120', 1), _mkOpt('kh69', 1), _mkOpt('kh59', 1), _mkOpt('kh31p', 1), _mkOpt('umpk500', 2), _mkOpt('droptank', 1), _mkOpt('pbk500u', 1), _mkOpt('s13', 5), _mkOpt('s25ofm', 1)];
      const cenOpts = [_mkOpt('r77_1', 2), _mkOpt('aim120', 2), _mkOpt('r37', 1), _mkOpt('kh69', 1), _mkOpt('umpk1500', 1)];
      S.push(
        _mkStation('S1',  '좌 익단 S1',     'external', -0.94, -0.90, 0.12, tipOpts),
        _mkStation('S2',  '좌 외익 S2',     'external', -0.74, -0.72, 0.08, outOpts),
        _mkStation('S3',  '좌 중익 S3',     'external', -0.52, -0.52, 0.02, midOpts),
        _mkStation('S4',  '좌 내익 S4',     'external', -0.30, -0.30, -0.02, inWet, { wet: true }),
        _mkStation('C1',  '동체 좌중앙 C1', 'external', -0.12, -0.12, 0.05, cenOpts),
        _mkStation('C2',  '동체 우중앙 C2', 'external',  0.12,  0.12, 0.05, cenOpts),
        _mkStation('S5',  '우 내익 S5',     'external',  0.30,  0.30, -0.02, inWet, { wet: true }),
        _mkStation('S6',  '우 중익 S6',     'external',  0.52,  0.52, 0.02, midOpts),
        _mkStation('S7',  '우 외익 S7',     'external',  0.74,  0.72, 0.08, outOpts),
        _mkStation('S8',  '우 익단 S8',     'external',  0.94,  0.90, 0.12, tipOpts),
      );
      break;
    }

    case 'j35': {
      // 중국 해군 5세대 EMALS 함재 스텔스기 J-35 Gyrfalcon: 내부창 4 + 외부 Beast 4 (PL-17 / PL-15 / PL-10 / LS-6 / YJ-12 / Kh-31P)
      const sideBay = [_mkOpt('pl10', 1), _mkOpt('pl15', 1)];
      const mainBay = [_mkOpt('pl15', 2), _mkOpt('pl12', 2), _mkOpt('ls6', 2), _mkOpt('kh31p', 1)]; // PL-17(약 6m)은 내부창 탑재 불가 → 외부 내익 전용
      const extOut  = [_mkOpt('pl15', 1), _mkOpt('pl10', 1), _mkOpt('ls6', 2), _mkOpt('kh31p', 1)];
      const extIn   = [_mkOpt('droptank', 1), _mkOpt('ashm', 1), _mkOpt('pl17', 1), _mkOpt('pl15', 2), _mkOpt('kh31p', 1), _mkOpt('ls6', 2)];
      S.push(
        _mkStation('IB-L1', '내부 좌-1 창',         'internal', -0.15, -0.36, 0.50, sideBay),
        _mkStation('IB-L2', '내부 좌-2 주무장창',   'internal', -0.07, -0.14, 0.50, mainBay),
        _mkStation('IB-R2', '내부 우-2 주무장창',   'internal',  0.07,  0.14, 0.50, mainBay),
        _mkStation('IB-R1', '내부 우-1 창',         'internal',  0.15,  0.36, 0.50, sideBay),
        _mkStation('EX-L2', '외부 좌 외익 Beast',   'external', -0.74, -0.74, 0.08, extOut),
        _mkStation('EX-L1', '외부 좌 내익 습식',    'external', -0.44, -0.44, 0.01, extIn, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 습식',    'external',  0.44,  0.44, 0.01, extIn, { wet: true }),
        _mkStation('EX-R2', '외부 우 외익 Beast',   'external',  0.74,  0.74, 0.08, extOut),
      );
      break;
    }

    case 'x02s': {
      // X-02S Strike Wyvern (에이스 컴뱃 7 6세대 슈퍼플레인): 복부 Arclight EML 고정 + 6개 내부창 (Darkfire BVRAAM / Starfire ASM / AIM-9X / SDB)
      const sideBay = [_mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('darkfire', 2), _mkOpt('darkfire', 1)];
      const mainBay = [_mkOpt('darkfire', 4), _mkOpt('darkfire', 2), _mkOpt('darkfire', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1), _mkOpt('sdb', 4)];
      S.push(
        _mkStation('SP-EML', '복부 Arclight EML 레일건', 'special',  0.00,  0.00, 0.25, [_mkOpt('railgun_fixed', 1)], { locked: true, noEmpty: true, lockReason: 'Arclight EML 내장 고정' }),
        _mkStation('IB-SL',  '내부 좌측창 Side Bay',     'internal', -0.20, -0.42, 0.52, sideBay),
        _mkStation('IB-FL',  '내부 전방 좌주창',         'internal', -0.08, -0.18, 0.42, mainBay),
        _mkStation('IB-AL',  '내부 후방 좌주창',         'internal', -0.08, -0.14, 0.58, mainBay),
        _mkStation('IB-FR',  '내부 전방 우주창',         'internal',  0.08,  0.18, 0.42, mainBay),
        _mkStation('IB-AR',  '내부 후방 우주창',         'internal',  0.08,  0.14, 0.58, mainBay),
        _mkStation('IB-SR',  '내부 우측창 Side Bay',     'internal',  0.20,  0.42, 0.52, sideBay),
      );
      break;
    }

    case 'adf11f': {
      // ADF-11F Raven (7세대 유무인 슈퍼기): PLSL 고정 기총 유지 · 3개 특수 슬롯 + 6개 내부창 · PLSL Weapon UAV <-> QAAM 상호 배타
      const wingSp = [_mkOpt('raven_plsl', 1), _mkOpt('qaam', 2), _mkOpt('aim9', 1), _mkOpt('darkfire', 1)];
      const centerSp = [_mkOpt('tls_raven', 1), _mkOpt('darkfire', 2), _mkOpt('sdb', 4), _mkOpt('ashm', 2), _mkOpt('ashm', 1)];
      const sideBay = [_mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('qaam', 2), _mkOpt('darkfire', 2), _mkOpt('darkfire', 1)];
      const mainBay = [_mkOpt('darkfire', 4), _mkOpt('darkfire', 2), _mkOpt('darkfire', 1), _mkOpt('qaam', 2), _mkOpt('qaam', 1), _mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('sdb', 4), _mkOpt('ashm', 2), _mkOpt('ashm', 1)];
      S.push(
        _mkStation('SP-L',  '좌익 RAW-F 특수 포드',   'special',  -0.42, -0.62, 0.14, wingSp),
        _mkStation('SP-C',  '중앙 광학·TLS 모듈창',   'special',   0.00,  0.00, 0.24, centerSp),
        _mkStation('SP-R',  '우익 RAW-F 특수 포드',   'special',   0.42,  0.62, 0.14, wingSp),
        _mkStation('IB-SL', '내부 좌측창 Side Bay',   'internal', -0.22, -0.44, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌주창',       'internal', -0.12, -0.24, 0.42, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',       'internal', -0.10, -0.18, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',       'internal',  0.12,  0.24, 0.42, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',       'internal',  0.10,  0.18, 0.58, mainBay),
        _mkStation('IB-SR', '내부 우측창 Side Bay',   'internal',  0.22,  0.44, 0.50, sideBay),
      );
      break;
    }

    case 'xfa27rail': {
      // XFA-27 Rail (배틀패스 S3 T30 · XFA-27 파생형): 측면창 표준 EML 2문(고정) + 중앙 특수 레일건 1종 출격 전 선택 + 주무장창 공대지 + 외부 습식 2
      // 미사일(IR/ARH) 미탑재 · 특수 레일건 선택: 6락 EML / 산탄 EML / 헬리오스 EML
      const mainBay = [_mkOpt('sdb', 4), _mkOpt('aargm', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1), _mkOpt('aargm', 1), _mkOpt('sdb', 4)];
      S.push(
        _mkStation('SP-RG', '중앙 특수 레일건 · 출격 전 택1', 'special', 0.00, 0.00, 0.30, [_mkOpt('rail_lock6', 1), _mkOpt('rail_shotgun', 1), _mkOpt('rail_helios', 1)], { requiredChoice: true, noEmpty: true }),
        _mkStation('IB-SL', '측면창 표준 EML (좌)', 'internal', -0.22, -0.44, 0.50, [_mkOpt('std_eml', 1)], { locked: true, noEmpty: true, lockReason: '표준 EML 고정 장착' }),
        _mkStation('IB-FL', '내부 전방 좌주창', 'internal', -0.10, -0.20, 0.40, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창', 'internal', -0.10, -0.18, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창', 'internal', 0.10, 0.20, 0.40, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창', 'internal', 0.10, 0.18, 0.58, mainBay),
        _mkStation('IB-SR', '측면창 표준 EML (우)', 'internal', 0.22, 0.44, 0.50, [_mkOpt('std_eml', 1)], { locked: true, noEmpty: true, lockReason: '표준 EML 고정 장착' }),
        _mkStation('EX-L1', '외부 좌 내익 습식 Beast', 'external', -0.46, -0.46, 0.04, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 습식 Beast', 'external', 0.46, 0.46, 0.04, extWet, { wet: true }),
      );
      break;
    }
    case 'xfa27': {
      // XFA-27 Scarface (배틀패스 T30 6세대 가변익 슈퍼기): 내부 스텔스창 6개 + 외부 습식 Beast 2개
      // QAAM(고각도 기동 IR) · AIM-9X(표준 IR) · Darkfire BVRAAM(장거리 ARH) 완전 별개 무장으로 분리!
      const sideBay = [_mkOpt('qaam', 2), _mkOpt('qaam', 1), _mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('darkfire', 1)];
      const mainBay = [_mkOpt('darkfire', 2), _mkOpt('darkfire', 1), _mkOpt('qaam', 2), _mkOpt('qaam', 1), _mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('sdb', 4), _mkOpt('aargm', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1)];
      const extWet  = [_mkOpt('droptank', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1), _mkOpt('aargm', 1), _mkOpt('sdb', 4)];
      S.push(
        _mkStation('IB-SL', '내부 좌측창 Side Bay',    'internal', -0.22, -0.44, 0.50, sideBay),
        _mkStation('IB-FL', '내부 전방 좌주창',        'internal', -0.10, -0.20, 0.40, mainBay),
        _mkStation('IB-AL', '내부 후방 좌주창',        'internal', -0.10, -0.18, 0.58, mainBay),
        _mkStation('IB-FR', '내부 전방 우주창',        'internal',  0.10,  0.20, 0.40, mainBay),
        _mkStation('IB-AR', '내부 후방 우주창',        'internal',  0.10,  0.18, 0.58, mainBay),
        _mkStation('IB-SR', '내부 우측창 Side Bay',    'internal',  0.22,  0.44, 0.50, sideBay),
        _mkStation('EX-L1', '외부 좌 내익 습식 Beast', 'external', -0.46, -0.46, 0.04, extWet, { wet: true }),
        _mkStation('EX-R1', '외부 우 내익 습식 Beast', 'external',  0.46,  0.46, 0.04, extWet, { wet: true }),
      );
      break;
    }

    case 'f15smtd': {
      // F-15S/MTD (배틀패스 T15 4.5세대 2D TVC 카나드 실험기): 11스테이션 (4 레일 + 2 주익 습식 + 4 CFT + 중앙)
      const railOpts = [_mkOpt('aim9', 1), _mkOpt('aim120', 1), _mkOpt('aim9m', 1)];
      const wingWet  = [_mkOpt('droptank', 1), _mkOpt('gbu31', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('jassm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1), _mkOpt('agm', 2)];
      const cftOpts  = [_mkOpt('aim120', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('gbu31', 1), _mkOpt('jassm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)];
      const clWet    = [_mkOpt('droptank', 1), _mkOpt('gbu31', 1), _mkOpt('gbu32', 1), _mkOpt('jassm', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('S2A',   '좌 외측 레일 S2A', 'external', -0.84, -0.84, 0.08, railOpts),
        _mkStation('S2',    '좌 주익 습식 S2',  'external', -0.60, -0.60, 0.02, wingWet, { wet: true }),
        _mkStation('S2B',   '좌 내측 레일 S2B', 'external', -0.44, -0.44, -0.08, railOpts),
        _mkStation('CFTL1', '좌 CFT 전방',      'external', -0.26, -0.28, 0.02, cftOpts),
        _mkStation('CFTL2', '좌 CFT 후방',      'external', -0.22, -0.20, 0.14, cftOpts),
        _mkStation('CL',    '동체 중앙 습식',   'external',  0.00,  0.00, 0.06, clWet, { wet: true }),
        _mkStation('CFTR2', '우 CFT 후방',      'external',  0.22,  0.20, 0.14, cftOpts),
        _mkStation('CFTR1', '우 CFT 전방',      'external',  0.26,  0.28, 0.02, cftOpts),
        _mkStation('S8B',   '우 내측 레일 S8B', 'external',  0.44,  0.44, -0.08, railOpts),
        _mkStation('S8',    '우 주익 습식 S8',  'external',  0.60,  0.60, 0.02, wingWet, { wet: true }),
        _mkStation('S8A',   '우 외측 레일 S8A', 'external',  0.84,  0.84, 0.08, railOpts),
      );
      break;
    }

    case 'f16xl': {
      // F-16XL Cranked-Arrow (배틀패스 S2 T15 · 4.5세대 델타 전폭기): 익단 2 + 동체 반매립 AMRAAM 4 + 주익 중무장 4 + 중앙 1
      const tipOpts  = [_mkOpt('aim9', 1), _mkOpt('aim120', 1)];
      const semiOpts = [_mkOpt('aim120', 1)];
      const wingHvy  = [_mkOpt('sdb', 4), _mkOpt('mk83', 3), _mkOpt('mk83', 2), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('agm', 2), _mkOpt('aargm', 1), _mkOpt('jassm', 1), _mkOpt('ashm', 1), _mkOpt('droptank', 1)];
      const clWet    = [_mkOpt('droptank', 1), _mkOpt('gbu31', 1), _mkOpt('mk84', 1), _mkOpt('sdb', 4)];
      S.push(
        _mkStation('WT-L', '좌 익단 WT-L',        'external', -0.94, -0.90, 0.16, tipOpts),
        _mkStation('W-L2', '좌 외익 중무장 W-L2', 'external', -0.64, -0.62, 0.08, wingHvy),
        _mkStation('W-L1', '좌 내익 중무장 W-L1', 'external', -0.38, -0.38, 0.02, wingHvy, { wet: true }),
        _mkStation('S-FL', '동체 반매립 좌전',    'external', -0.18, -0.20, -0.14, semiOpts),
        _mkStation('S-AL', '동체 반매립 좌후',    'external', -0.16, -0.18,  0.14, semiOpts),
        _mkStation('CL',   '동체 중앙 습식 CL',   'external',  0.00,  0.00,  0.06, clWet, { wet: true }),
        _mkStation('S-FR', '동체 반매립 우전',    'external',  0.18,  0.20, -0.14, semiOpts),
        _mkStation('S-AR', '동체 반매립 우후',    'external',  0.16,  0.18,  0.14, semiOpts),
        _mkStation('W-R1', '우 내익 중무장 W-R1', 'external',  0.38,  0.38, 0.02, wingHvy, { wet: true }),
        _mkStation('W-R2', '우 외익 중무장 W-R2', 'external',  0.64,  0.62, 0.08, wingHvy),
        _mkStation('WT-R', '우 익단 WT-R',        'external',  0.94,  0.90, 0.16, tipOpts),
      );
      break;
    }

    case 'adf01': {
      // ADF-01 FALKEN (배틀패스 S2 T30 · 6세대 COFFIN 슈퍼기): 개폐식 기수 [TLS 전술 레이저 / FAEB 기화폭탄 x4] 택1 필수 + 내부창 4개
      const sideBay = [_mkOpt('qaam', 2), _mkOpt('qaam', 1), _mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('darkfire', 1)];
      const mainBay = [_mkOpt('darkfire', 3), _mkOpt('darkfire', 2), _mkOpt('darkfire', 1), _mkOpt('qaam', 2), _mkOpt('aim9', 2), _mkOpt('sdb', 4), _mkOpt('aargm', 1), _mkOpt('ashm', 1)];
      S.push(
        _mkStation('SP-NOSE', '개폐식 기수 · TLS 레이저 / FAEB 기화폭탄 택1', 'special', 0.00, 0.00, 0.42, [_mkOpt('tls_raven', 1), _mkOpt('faeb', 4)], { requiredChoice: true, noEmpty: true }),
        _mkStation('IB-SL',   '내부 좌측창 Side Bay', 'internal', -0.22, -0.44, 0.50, sideBay),
        _mkStation('IB-CL',   '내부 중앙 좌주창',     'internal', -0.09, -0.18, 0.50, mainBay),
        _mkStation('IB-CR',   '내부 중앙 우주창',     'internal',  0.09,  0.18, 0.50, mainBay),
        _mkStation('IB-SR',   '내부 우측창 Side Bay', 'internal',  0.22,  0.44, 0.50, sideBay),
      );
      break;
    }

    case 'yf23a': {
      // 실기 YF-23A 고증: 측면 무장창 AIM-9 2발 + 동체 하부 주무장창(회전식 발사대) AIM-120 4발 또는 SDB — 외부 파일런 없음(저피탐 시제기)
      const sideBay = [_mkOpt('aim9', 1)];
      const mainBay = [_mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('sdb', 2)];
      S.push(
        _mkStation('IB-L', '내부 좌측창 Side Bay', 'internal', -0.16, -0.38, 0.52, sideBay),
        _mkStation('IB-C1', '내부 주무장창 Main-1', 'internal', -0.05, -0.10, 0.52, mainBay),
        _mkStation('IB-C2', '내부 주무장창 Main-2', 'internal', 0.05, 0.10, 0.52, mainBay),
        _mkStation('IB-R', '내부 우측창 Side Bay', 'internal', 0.16, 0.38, 0.52, sideBay),
      );
      break;
    }
    case 'ya9a': {
      // 실기 YA-9A 고증: 날개 하부 파일런 10개(최대 16,000lb) — 외측 AIM-9 · 로켓/확산탄 · 중익 AGM-65 · 내측 폭탄/연료탱크 · 레이더 없음
      const tipOpts = [_mkOpt('aim9m', 1)];
      const outOpts = [_mkOpt('hydra70', 19), _mkOpt('cbu87', 1), _mkOpt('mk83', 1)];
      const midOpts = [_mkOpt('agm', 3), _mkOpt('agm', 2), _mkOpt('agm', 1), _mkOpt('hydra70', 19), _mkOpt('cbu87', 1), _mkOpt('mk83', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('cbu87', 1), _mkOpt('mk84', 1)];
      const inOpts = [_mkOpt('cbu87', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.92, -0.90, 0.04, tipOpts),
        _mkStation('S2', '좌 외중익 S2', 'external', -0.74, -0.72, 0.02, outOpts),
        _mkStation('S3', '좌 중익 S3', 'external', -0.56, -0.54, 0.00, midOpts),
        _mkStation('S4', '좌 내중익 습식 S4', 'external', -0.38, -0.36, -0.02, inWet, { wet: true }),
        _mkStation('S5', '좌 내익 S5', 'external', -0.20, -0.20, -0.04, inOpts),
        _mkStation('S6', '우 내익 S6', 'external', 0.20, 0.20, -0.04, inOpts),
        _mkStation('S7', '우 내중익 습식 S7', 'external', 0.38, 0.36, -0.02, inWet, { wet: true }),
        _mkStation('S8', '우 중익 S8', 'external', 0.56, 0.54, 0.00, midOpts),
        _mkStation('S9', '우 외중익 S9', 'external', 0.74, 0.72, 0.02, outOpts),
        _mkStation('S10', '우 외익 S10', 'external', 0.92, 0.90, 0.04, tipOpts),
      );
      break;
    }
    case 'xf10f': {
      // XF10F Jaguar (배틀패스 S5 T15 · 가변익 함재 시제기): 양산 계획 기준 — 가변익 외익은 회전하므로 파일런은 고정 날개 뿌리·동체에만 (5스테이션)
      // 1950년대 무장만: AIM-9B · Hydra 70(마이티 마우스 계열) · Zuni · Mk 83/84 · 연료탱크
      const sideRail = [_mkOpt('aim9b', 1), _mkOpt('hydra70', 19), _mkOpt('zuni', 4)];
      const rootWet = [_mkOpt('aim9b', 1), _mkOpt('mk83', 2), _mkOpt('mk83', 1), _mkOpt('mk84', 1), _mkOpt('zuni', 8), _mkOpt('hydra70', 19), _mkOpt('droptank', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 1)];
      S.push(
        _mkStation('F-L', '좌 동체 측면 레일', 'external', -0.22, -0.30, -0.10, sideRail),
        _mkStation('R-L', '좌 날개 뿌리 습식', 'external', -0.40, -0.44, 0.04, rootWet, { wet: true }),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.00, 0.00, 0.06, clWet, { wet: true }),
        _mkStation('R-R', '우 날개 뿌리 습식', 'external', 0.40, 0.44, 0.04, rootWet, { wet: true }),
        _mkStation('F-R', '우 동체 측면 레일', 'external', 0.22, 0.30, -0.10, sideRail),
      );
      break;
    }
    case 'yf12a': {
      // YF-12A (배틀패스 S7 T15 · 마하 3 요격 시제기): 동체 하부 내부 무장창 3개(실기 AIM-47A 각 1발) — 외부 파일런 없음
      // AIM-47의 후속 계열인 AIM-54를 기본으로 하고, 미국 현용 장거리 AIM-174B도 창당 1발 선택 가능 · 기총 없음
      const bay = [_mkOpt('aim54', 1), _mkOpt('aim174', 1)];
      S.push(
        _mkStation('IB-L', '내부 무장창 좌측 Bay 1', 'internal', -0.14, -0.30, 0.48, bay),
        _mkStation('IB-C', '내부 무장창 중앙 Bay 2', 'internal', 0.00, 0.00, 0.48, bay),
        _mkStation('IB-R', '내부 무장창 우측 Bay 3', 'internal', 0.14, 0.30, 0.48, bay),
      );
      break;
    }
    case 'xfv12a': {
      // XFV-12A (배틀패스 S8 T15 · VTOL 시험 전투기): 좁은 동체 하부 AIM-7 2 + 컨포멀 미사일 마운트 2 (AIM-9 또는 AIM-7) · 외부 폭장 없음
      const belly = [_mkOpt('aim7', 1)];
      const conformal = [_mkOpt('aim9m', 1), _mkOpt('aim7', 1)];
      S.push(
        _mkStation('C-L', '좌 컨포멀 마운트', 'external', -0.26, -0.32, -0.04, conformal),
        _mkStation('B-L', '동체 하부 좌측 AIM-7', 'external', -0.10, -0.14, 0.10, belly),
        _mkStation('B-R', '동체 하부 우측 AIM-7', 'external', 0.10, 0.14, 0.10, belly),
        _mkStation('C-R', '우 컨포멀 마운트', 'external', 0.26, 0.32, -0.04, conformal),
      );
      break;
    }
    case 'xb70a': {
      // XB-70A Valkyrie (배틀패스 S6 T15 · "B-70 정식 채택 시" 각색): 핵무기 없음 · 기총·공대공 미사일 없음
      //  - 엔진 박스 좌우 주익 하면 외부 스테이션 2개: GAM-87 Skybolt-C(비핵 재래식) 각 1발 — 계획 단계의 후보 무장(Alert Pod 삽화 기준 외부 탑재)
      //  - 엔진 박스 사이 동체 내부 폭탄창 1개(실기 2개 중 1개는 연료 탱크로 대체): T-12 Cloudmaker 1발 또는 1950~60년대 무유도 재래식 폭탄
      const sbOpts = [_mkOpt('skybolt', 1)];
      const bayOpts = [_mkOpt('t12', 1), _mkOpt('mk84', 8), _mkOpt('mk84', 4), _mkOpt('mk83', 12), _mkOpt('mk83', 6)];
      S.push(
        _mkStation('EX-L', '좌 주익 하면 Skybolt 스테이션', 'external', -0.30, -0.42, 0.18, sbOpts),
        _mkStation('IB', '동체 내부 폭탄창', 'internal', 0.00, 0.00, 0.46, bayOpts),
        _mkStation('EX-R', '우 주익 하면 Skybolt 스테이션', 'external', 0.30, 0.42, 0.18, sbOpts),
      );
      break;
    }
    case 'adf01helios': {
      // ADF-01 Helios (배틀패스 S4 T30 · ADF-01 FALKEN 파생형): 기수 HELIOS CORE 고정(FAN/AEGIS, 택일 불가) + 내부 무장창 4개 (ARH 미탑재 · SARH AIM-7P)
      const sideBay = [_mkOpt('qaam', 2), _mkOpt('qaam', 1), _mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('aim7p', 1)];
      const mainBay = [_mkOpt('aim7p', 3), _mkOpt('aim7p', 2), _mkOpt('aim7p', 1), _mkOpt('qaam', 2), _mkOpt('aim9', 2), _mkOpt('sdb', 4), _mkOpt('aargm', 1), _mkOpt('ashm', 1)];
      S.push(
        _mkStation('SP-NOSE', 'HELIOS CORE · 기수 고정 광학 코어', 'special', 0.00, 0.00, 0.42, [_mkOpt('helios_core', 1)], { locked: true, noEmpty: true, lockReason: 'HELIOS CORE 기수 고정 (FAN / AEGIS 모드 전환)' }),
        _mkStation('IB-SL',   '내부 좌측창 Side Bay', 'internal', -0.22, -0.44, 0.50, sideBay),
        _mkStation('IB-CL',   '내부 중앙 좌주창',     'internal', -0.09, -0.18, 0.50, mainBay),
        _mkStation('IB-CR',   '내부 중앙 우주창',     'internal',  0.09,  0.18, 0.50, mainBay),
        _mkStation('IB-SR',   '내부 우측창 Side Bay', 'internal',  0.22,  0.44, 0.50, sideBay),
      );
      break;
    }
    case 'fa36': {
      // FA-36 Game (배틀패스 S5 T30 · 무미익 함재 스텔스 전투공격기): 무장창 3개 — 작은 측면창 2(열추적 미사일 전용) + 큰 복부창 1(AAM 또는 SDB 택1)
      //  + 특수 격납부 SP: HPAA 2발 일제 + SOD 자탄 10발 고정 (0번 슬롯 순환) · 외부 파일런 없음
      const sideBay = [_mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('aim9m', 2)];
      const bellyBay = [_mkOpt('aim120', 6), _mkOpt('aim120', 4), _mkOpt('sdb', 8), _mkOpt('sdb', 4), _mkOpt('aim174', 2)];
      S.push(
        _mkStation('SP-FA36', '특수 격납부 · HPAA + SOD 고정', 'special', 0.00, 0.00, 0.30, [_mkOpt('fa36_sp', 1)], { locked: true, noEmpty: true, lockReason: 'HPAA · SOD 항상 장착 (0번 순환)' }),
        _mkStation('IB-SL', '측면 좌측창 · 열추적 전용', 'internal', -0.22, -0.44, 0.50, sideBay),
        _mkStation('IB-C', '복부 대형 무장창', 'internal', 0.00, 0.00, 0.52, bellyBay),
        _mkStation('IB-SR', '측면 우측창 · 열추적 전용', 'internal', 0.22, 0.44, 0.50, sideBay),
      );
      break;
    }
    case 'xfa33b': {
      // XFA-33B Fenrir (배틀패스 S6 T30 · 레서스 VTOL 전투폭격기): 대형 내부 폭탄창 2개(IB-1/IB-2, 창당 약 12,000lb) + 측면 AAM 베이 좌·우 + 특수 격납부 LSWM 2발 · 외부 파일런 없음
      //  폭탄창: 창당 GBU-31 6 / Mk 84 6 / FAB-1500 4 / JASSM 4 택1 · 측면 베이: AIM-120 2 + AIM-9 1 (좌·우 각각)
      const bombBay = [_mkOpt('gbu31', 6), _mkOpt('gbu31', 4), _mkOpt('mk84', 6), _mkOpt('mk84', 4), _mkOpt('fab1500', 4), _mkOpt('fab1500', 2), _mkOpt('jassm', 4), _mkOpt('jassm', 2)];
      const sideArh = [_mkOpt('aim120', 2), _mkOpt('aim120', 1)];
      const sideIr = [_mkOpt('aim9', 1), _mkOpt('aim9m', 1)];
      S.push(
        _mkStation('SP-XFA33', '특수 격납부 · LSWM 2발 고정', 'special', 0.00, 0.00, 0.30, [_mkOpt('lswm_sp', 1)], { locked: true, noEmpty: true, lockReason: 'LSWM 항상 장착 (0번 슬롯)' }),
        _mkStation('AB-L1', '좌 측면 AAM 베이 (중거리)', 'internal', -0.30, -0.48, 0.50, sideArh),
        _mkStation('AB-L2', '좌 측면 AAM 베이 (단거리)', 'internal', -0.36, -0.56, 0.48, sideIr),
        _mkStation('IB-1', '전방 대형 내부 폭탄창', 'internal', -0.08, -0.16, 0.50, bombBay),
        _mkStation('IB-2', '후방 대형 내부 폭탄창', 'internal', 0.08, 0.16, 0.50, bombBay),
        _mkStation('AB-R2', '우 측면 AAM 베이 (단거리)', 'internal', 0.36, 0.56, 0.48, sideIr),
        _mkStation('AB-R1', '우 측면 AAM 베이 (중거리)', 'internal', 0.30, 0.48, 0.50, sideArh),
      );
      break;
    }
    case 'ea36': {
      // EA-36 Barricader (배틀패스 S7 T30 · FA-36 전자전 파생형): 탑재량 감소로 "격납고 제한" 반영 (§9.13)
      //  측면창 좌·우 AIM-9 각 1발 + 복부 대형창 4AAM(AIM-120D 4발) 전용 고정 + 특수 SP: IEWS 고정 · HPAA/SOD/XSDB 없음
      const sideBay = [_mkOpt('aim9', 1), _mkOpt('aim9m', 1)];
      S.push(
        _mkStation('SP-EA36', '특수 장비 · IEWS 통합 전자전 고정', 'special', 0.00, 0.00, 0.30, [_mkOpt('ea36_iews', 1)], { locked: true, noEmpty: true, lockReason: 'IEWS 항상 장착 (0번 순환 · J키)' }),
        _mkStation('IB-SL', '측면 좌측창 · 열추적 1발', 'internal', -0.22, -0.44, 0.50, sideBay),
        _mkStation('IB-C', '복부 대형창 · 4AAM 전용', 'internal', 0.00, 0.00, 0.52, [_mkOpt('ea36_4aam', 1)], { locked: true, noEmpty: true, lockReason: '4AAM(AIM-120D 4발) 전용 무장창 (0번 순환)' }),
        _mkStation('IB-SR', '측면 우측창 · 열추적 1발', 'internal', 0.22, 0.44, 0.50, sideBay),
      );
      break;
    }
    case 'xfa33a': {
      // XFA-33A Fenrir (배틀패스 S8 T30 · XFA-33 공중우세형): 대형 내부창 2개(창당 AIM-120 4 / AIM-174 2 / GBU-31 2 축소 폭장) + 측면 AAM 베이 좌·우 + 특수 HPM 고정 (§9.13)
      const bay = [_mkOpt('aim120', 4), _mkOpt('aim120', 2), _mkOpt('aim174', 2), _mkOpt('gbu31', 2)];
      const sideArh = [_mkOpt('aim120', 2), _mkOpt('aim120', 1)];
      const sideIr = [_mkOpt('aim9', 1), _mkOpt('aim9m', 1)];
      S.push(
        _mkStation('SP-XFA33A', '특수 장비 · HPM 마이크로파탄 2발 고정', 'special', 0.00, 0.00, 0.30, [_mkOpt('hpm_sp', 1)], { locked: true, noEmpty: true, lockReason: 'HPM 항상 장착 (0번 슬롯)' }),
        _mkStation('AB-L1', '좌 측면 AAM 베이 (중거리)', 'internal', -0.30, -0.48, 0.50, sideArh),
        _mkStation('AB-L2', '좌 측면 AAM 베이 (단거리)', 'internal', -0.36, -0.56, 0.48, sideIr),
        _mkStation('IB-1', '전방 대형 내부창 (AAM 중심)', 'internal', -0.08, -0.16, 0.50, bay),
        _mkStation('IB-2', '후방 대형 내부창 (AAM 중심)', 'internal', 0.08, 0.16, 0.50, bay),
        _mkStation('AB-R2', '우 측면 AAM 베이 (단거리)', 'internal', 0.36, 0.56, 0.48, sideIr),
        _mkStation('AB-R1', '우 측면 AAM 베이 (중거리)', 'internal', 0.30, 0.48, 0.50, sideArh),
      );
      break;
    }
    // ===== 1~2세대 클래식 제트기 14종 기체별 고유 파일런 (AIM-9B / R-3S / 무유도 로켓·폭탄 고증 분리) =====
    case 'f86f':
    case 'f86f_rok': {
      // F-86F Sabre (4파일런): 외익 AIM-9B 레일 / Hydra 70, 내익 습식 폭탄·연료탱크
      const outW = [_mkOpt('aim9b', 1), _mkOpt('hydra70', 19)];
      const inW  = [_mkOpt('mk83', 1), _mkOpt('hydra70', 19), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.70, -0.70, 0.08, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.36, -0.36, 0.02, inW, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.36,  0.36, 0.02, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.70,  0.70, 0.08, outW),
      );
      break;
    }

    case 'f86f_jp': {
      // F-86F-40 Kyokko (JASDF 연장주익): 외익 AIM-9B / Zuni, 내익 습식 연료탱크·폭탄
      const outW = [_mkOpt('aim9b', 1), _mkOpt('zuni', 4), _mkOpt('hydra70', 19)];
      const inW  = [_mkOpt('mk83', 1), _mkOpt('droptank', 1), _mkOpt('hydra70', 19)];
      S.push(
        _mkStation('W-L2', '좌 연장외익 W-L2', 'external', -0.78, -0.78, 0.10, outW),
        _mkStation('W-L1', '좌 내익 W-L1',     'external', -0.38, -0.38, 0.02, inW, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1',     'external',  0.38,  0.38, 0.02, inW, { wet: true }),
        _mkStation('W-R2', '우 연장외익 W-R2', 'external',  0.78,  0.78, 0.10, outW),
      );
      break;
    }

    case 'f84f': {
      // F-84F Thunderstreak (1G 공군 전폭기 · IR 미사일 없음): 4개 중무장 파일런 (Mk.83/84, Zuni, Hydra 70)
      const outW = [_mkOpt('mk83', 1), _mkOpt('hydra70', 19), _mkOpt('zuni', 8)];
      const inW  = [_mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('zuni', 8), _mkOpt('hydra70', 19), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.74, -0.74, 0.06, outW),
        _mkStation('S2', '좌 내익 S2', 'external', -0.38, -0.38, 0.00, inW, { wet: true }),
        _mkStation('S3', '우 내익 S3', 'external',  0.38,  0.38, 0.00, inW, { wet: true }),
        _mkStation('S4', '우 외익 S4', 'external',  0.74,  0.74, 0.06, outW),
      );
      break;
    }

    case 'f9f': {
      // F9F-8 Cougar (1G 함재 전투기 · 6파일런): 외익/중익 AIM-9B 최대 4발 + 내익 습식 폭탄·로켓
      const outW = [_mkOpt('aim9b', 1)];
      const midW = [_mkOpt('aim9b', 1), _mkOpt('hydra70', 19), _mkOpt('zuni', 4)];
      const inW  = [_mkOpt('mk83', 2), _mkOpt('mk83', 1), _mkOpt('zuni', 8), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('W-L3', '좌 외익 W-L3', 'external', -0.82, -0.82, 0.10, outW),
        _mkStation('W-L2', '좌 중익 W-L2', 'external', -0.58, -0.58, 0.06, midW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.32, -0.32, 0.02, inW, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.32,  0.32, 0.02, inW, { wet: true }),
        _mkStation('W-R2', '우 중익 W-R2', 'external',  0.58,  0.58, 0.06, midW),
        _mkStation('W-R3', '우 외익 W-R3', 'external',  0.82,  0.82, 0.10, outW),
      );
      break;
    }

    case 'fj4b': {
      // FJ-4B Fury (1G 함재 공격기 · 6파일런 대량 폭장): 외익 AIM-9B x2 + 중·내익 중폭장
      const outW = [_mkOpt('aim9b', 1), _mkOpt('hydra70', 19)];
      const midW = [_mkOpt('mk83', 2), _mkOpt('mk83', 1), _mkOpt('zuni', 8), _mkOpt('hydra70', 19)];
      const inW  = [_mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('zuni', 8), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.80, -0.80, 0.10, outW),
        _mkStation('S2', '좌 중익 S2', 'external', -0.55, -0.55, 0.05, midW),
        _mkStation('S3', '좌 내익 S3', 'external', -0.30, -0.30, 0.00, inW, { wet: true }),
        _mkStation('S4', '우 내익 S4', 'external',  0.30,  0.30, 0.00, inW, { wet: true }),
        _mkStation('S5', '우 중익 S5', 'external',  0.55,  0.55, 0.05, midW),
        _mkStation('S6', '우 외익 S6', 'external',  0.80,  0.80, 0.10, outW),
      );
      break;
    }

    case 'mig17f':
    case 'j5': {
      // MiG-17F / J-5 (1G 순수 기총 전투기 · 2파일런 · 미사일 없음): S-8 로켓, S-24B, FAB-1500, 연료탱크
      const wOpts = [_mkOpt('s24b', 1), _mkOpt('droptank', 1), _mkOpt('s5', 16), _mkOpt('fab250', 1)];
      S.push(
        _mkStation('W-L1', '좌 주익 W-L1', 'external', -0.46, -0.46, 0.04, wOpts, { wet: true }),
        _mkStation('W-R1', '우 주익 W-R1', 'external',  0.46,  0.46, 0.04, wOpts, { wet: true }),
      );
      break;
    }

    case 'mig19s':
    case 'j6': {
      // MiG-19P / J-6 (2G 초음속 전투·공격기 · 4파일런): 외익 R-3S(PL-2) / S-8, 내익 습식 S-24B / FAB-1500
      const outW = [_mkOpt('r3s', 1), _mkOpt('s5', 8)];
      const inW  = [_mkOpt('s5', 20), _mkOpt('s24b', 1), _mkOpt('fab250', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.72, -0.72, 0.08, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.38, -0.38, 0.02, inW, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.38,  0.38, 0.02, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.72,  0.72, 0.08, outW),
      );
      break;
    }

    case 'hunter_f6': {
      // Hawker Hunter F.6 (영국 1G 전투기 · 4파일런): 외익 AIM-9B / SNEB 68mm, 내익 습식 Mk.83 / 연료탱크
      const outW = [_mkOpt('aim9b', 1), _mkOpt('sneb68', 18), _mkOpt('mk83', 1)];
      const inW  = [_mkOpt('mk83', 2), _mkOpt('mk83', 1), _mkOpt('sneb68', 18), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.72, -0.72, 0.06, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.38, -0.38, 0.00, inW, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.38,  0.38, 0.00, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.72,  0.72, 0.06, outW),
      );
      break;
    }

    case 'mystere4': {
      // Dassault Mystère IV A (프랑스 1G 공격기 · 4파일런 · IR 미사일 없음): SNEB 68mm 로켓·폭탄 특화
      const outW = [_mkOpt('sneb68', 18), _mkOpt('mk83', 1)];
      const inW  = [_mkOpt('mk83', 2), _mkOpt('mk83', 1), _mkOpt('sneb68', 18), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('S1', '좌 외익 S1', 'external', -0.70, -0.70, 0.06, outW),
        _mkStation('S2', '좌 내익 S2', 'external', -0.36, -0.36, 0.00, inW, { wet: true }),
        _mkStation('S3', '우 내익 S3', 'external',  0.36,  0.36, 0.00, inW, { wet: true }),
        _mkStation('S4', '우 외익 S4', 'external',  0.70,  0.70, 0.06, outW),
      );
      break;
    }

    case 'sea_hawk': {
      // Hawker Sea Hawk FGA.6 (영국 해군 1G 함재 공격기 · 4파일런 · IR 미사일 없음): 함대 폭격/로켓
      const outW = [_mkOpt('sneb68', 18), _mkOpt('mk83', 1)];
      const inW  = [_mkOpt('mk83', 2), _mkOpt('mk83', 1), _mkOpt('sneb68', 18), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.68, -0.68, 0.04, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.34, -0.34, 0.00, inW, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.34,  0.34, 0.00, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.68,  0.68, 0.04, outW),
      );
      break;
    }

    case 'j29f': {
      // Saab J 29F Tunnan (스웨덴 1G 후퇴익 · 4파일런): 외익 Rb 24(AIM-9B) / SNEB, 내익 습식 폭탄·연료탱크
      const outW = [_mkOpt('aim9b', 1), _mkOpt('sneb68', 18)];
      const inW  = [_mkOpt('mk83', 1), _mkOpt('sneb68', 18), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.68, -0.68, 0.06, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.34, -0.34, 0.02, inW, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.34,  0.34, 0.02, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.68,  0.68, 0.06, outW),
      );
      break;
    }

    case 'sr71a': {
      // 실기 SR-71A 고증: 완전 비무장 전략 정찰기 (내부 SAR/EO 센서 베이 고정)
      S.push(
        _mkStation('BAY-F', '기수 광학·SAR 정찰 베이 (고정)', 'internal', 0.0, 0.0, 0.50, [], { locked: true }),
      );
      break;
    }

    case 'mig25rb': {
      // 요격 겸용 고속 정찰기: 폭격 불가, 주익 4스테이션에 공대공 요격 무장만 탑재
      const outW = [_mkOpt('r60m', 2), _mkOpt('r60m', 1), _mkOpt('fab500', 2)];
      const inW  = [_mkOpt('r60m', 2), _mkOpt('fab500', 2)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.68, -0.68, 0.06, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.38, -0.38, 0.02, inW),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.38,  0.38, 0.02, inW),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.68,  0.68, 0.06, outW),
      );
      break;
    }

    case 'tornado_gr4a': {
      // 실기 Tornado GR4A: TIRRS 적외선 정찰장비 탑재 + 외익 자위용 IR 미사일 2발 + 내익 증조
      const outW = [_mkOpt('aim9m', 1), _mkOpt('iris_t', 1)];
      const inW  = [_mkOpt('droptank', 1), _mkOpt('aim9m', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 자위레일', 'external', -0.66, -0.66, 0.06, outW),
        _mkStation('W-L1', '좌 내익 습식',     'external', -0.36, -0.36, 0.02, inW, { wet: true }),
        _mkStation('W-R1', '우 내익 습식',     'external',  0.36,  0.36, 0.02, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 자위레일', 'external',  0.66,  0.66, 0.06, outW),
      );
      break;
    }

    case 'j8fr': {
      // 실기 J-8FR: 기수 정찰 베이 + 주익 4스테이션에 PL-5E/PL-10 단거리 & PL-12 중거리 운용
      const outW = [_mkOpt('pl5e', 1), _mkOpt('pl10', 1)];
      const inW  = [_mkOpt('pl12', 1), _mkOpt('pl5e', 1), _mkOpt('pl10', 1), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('W-L2', '좌 외익 W-L2', 'external', -0.68, -0.68, 0.06, outW),
        _mkStation('W-L1', '좌 내익 W-L1', 'external', -0.36, -0.36, 0.02, inW, { wet: true }),
        _mkStation('W-R1', '우 내익 W-R1', 'external',  0.36,  0.36, 0.02, inW, { wet: true }),
        _mkStation('W-R2', '우 외익 W-R2', 'external',  0.68,  0.68, 0.06, outW),
      );
      break;
    }

    case 'f117a': {
      // 실기 F-117A Nighthawk 고증: 공대공 무장·외부 파일런 전무, 좌/우 복부 내부 무장창 2문 전용 (GBU-27 Paveway III 또는 GBU-31 JDAM x2)
      const bayOpts = [_mkOpt('gbu27', 1), _mkOpt('gbu31', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('BAY-L', '좌측 내부 무장창 BAY-L', 'internal', -0.18, -0.18, 0.0, bayOpts),
        _mkStation('BAY-R', '우측 내부 무장창 BAY-R', 'internal',  0.18,  0.18, 0.0, bayOpts),
      );
      break;
    }

    case 'ah64e': {
      // 실기 AH-64E Apache Guardian: 익단 Stinger ATAS x2 레일 2문 + 스텁 윙 4스테이션 (Hellfire 4연장 / Hydra-70 19연장 / 보조연료탱크)
      const tipOpts = [_mkOpt('stinger', 2)];
      const outOpts = [_mkOpt('hellfire', 4), _mkOpt('hydra70', 19)];
      const inOpts  = [_mkOpt('hellfire', 4), _mkOpt('hydra70', 19), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('WT-L', '좌 익단 ATAS', 'external', -0.85, -0.85, 0.05, tipOpts),
        _mkStation('W-L2', '좌 외측 스텁윙', 'external', -0.62, -0.62, 0.02, outOpts),
        _mkStation('W-L1', '좌 내측 스텁윙', 'external', -0.34, -0.34, 0.00, inOpts, { wet: true }),
        _mkStation('W-R1', '우 내측 스텁윙', 'external',  0.34,  0.34, 0.00, inOpts, { wet: true }),
        _mkStation('W-R2', '우 외측 스텁윙', 'external',  0.62,  0.62, 0.02, outOpts),
        _mkStation('WT-R', '우 익단 ATAS', 'external',  0.85,  0.85, 0.05, tipOpts),
      );
      break;
    }

    case 'uh60m': {
      // 실기 UH-60M Black Hawk (ESSS/DAP): 좌우 ESSS 스텁 윙 2스테이션 (Hydra-70 19연장 / Hellfire 2연장 / 보조연료탱크)
      const esssOpts = [_mkOpt('hydra70', 19), _mkOpt('hellfire', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('ESSS-L', '좌측 ESSS 스텁윙', 'external', -0.46, -0.46, 0.00, esssOpts, { wet: true }),
        _mkStation('ESSS-R', '우측 ESSS 스텁윙', 'external',  0.46,  0.46, 0.00, esssOpts, { wet: true }),
      );
      break;
    }

    case 'ch53k': {
      // 실기 CH-53K: 외부 무장 파일런 없음. 총좌(기총)는 내장, 캐빈에 보조 연료탱크를 싣는다
      S.push(
        _mkStation('CABIN-AUX', '캐빈 보조 연료탱크', 'internal', 0.00, 0.00, 0.00, [_mkOpt('droptank', 1), _mkOpt('droptank', 2)], { wet: true }),
      );
      break;
    }
    case 'ka52': {
      // 실기 Ka-52 Alligator: 좌우 3개씩 총 6스테이션 (외측 Igla-S x2 / 중·내측 9K121 Vikhr-1 x6, S-8KOM x20, 보조탱크)
      const tipOpts = [_mkOpt('igla_s', 2)];
      const midOpts = [_mkOpt('vikhr', 6), _mkOpt('s8kom', 20)];
      const inOpts  = [_mkOpt('s8kom', 20), _mkOpt('vikhr', 6), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('W-L3', '좌 익단 스트렐레츠', 'external', -0.84, -0.84, 0.04, tipOpts),
        _mkStation('W-L2', '좌 중익 스텁윙', 'external', -0.58, -0.58, 0.02, midOpts),
        _mkStation('W-L1', '좌 내익 스텁윙', 'external', -0.32, -0.32, 0.00, inOpts, { wet: true }),
        _mkStation('W-R1', '우 내익 스텁윙', 'external',  0.32,  0.32, 0.00, inOpts, { wet: true }),
        _mkStation('W-R2', '우 중익 스텁윙', 'external',  0.58,  0.58, 0.02, midOpts),
        _mkStation('W-R3', '우 익단 스트렐레츠', 'external',  0.84,  0.84, 0.04, tipOpts),
      );
      break;
    }

    case 'mi8amtsh': {
      // 실기 Mi-8AMTSh Terminator: 좌우 아우트리거 4스테이션 (S-8KOM x20 / Igla-S x2 / Vikhr x2 / 보조연료탱크)
      const outOpts = [_mkOpt('igla_s', 2), _mkOpt('s8kom', 20), _mkOpt('ataka', 2)];
      const inOpts  = [_mkOpt('s8kom', 20), _mkOpt('ataka', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('OUT-L2', '좌 외측 아우트리거', 'external', -0.64, -0.64, 0.02, outOpts),
        _mkStation('OUT-L1', '좌 내측 아우트리거', 'external', -0.36, -0.36, 0.00, inOpts, { wet: true }),
        _mkStation('OUT-R1', '우 내측 아우트리거', 'external',  0.36,  0.36, 0.00, inOpts, { wet: true }),
        _mkStation('OUT-R2', '우 외측 아우트리거', 'external',  0.64,  0.64, 0.02, outOpts),
      );
      break;
    }

    case 'z10me': {
      // 실기 Z-10ME: 좌우 스텁 윙 4스테이션 (AKD-10 4연장 / TY-90 2연장 / 90mm 로켓 7연장 / 보조연료탱크)
      const outOpts = [_mkOpt('ty90', 2), _mkOpt('akd10', 4), _mkOpt('type90', 7)];
      const inOpts  = [_mkOpt('akd10', 4), _mkOpt('type90', 7), _mkOpt('ty90', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('W-L2', '좌 외측 스텁윙', 'external', -0.66, -0.66, 0.02, outOpts),
        _mkStation('W-L1', '좌 내측 스텁윙', 'external', -0.36, -0.36, 0.00, inOpts, { wet: true }),
        _mkStation('W-R1', '우 내측 스텁윙', 'external',  0.36,  0.36, 0.00, inOpts, { wet: true }),
        _mkStation('W-R2', '우 외측 스텁윙', 'external',  0.66,  0.66, 0.02, outOpts),
      );
      break;
    }

    case 'z20': {
      // 실기 Z-20 무장형: 좌우 탈부착 스텁 윙 2스테이션 + 측면 자위 레일 2문 (90mm 로켓 / AKD-10 x2 / TY-90 x1 / 보조연료탱크)
      const tipOpts = [_mkOpt('ty90', 1), _mkOpt('type90', 7)];
      const inOpts  = [_mkOpt('type90', 7), _mkOpt('akd10', 2), _mkOpt('droptank', 1)];
      S.push(
        _mkStation('SW-L2', '좌 외측 스텁윙', 'external', -0.64, -0.64, 0.02, tipOpts),
        _mkStation('SW-L1', '좌 내측 스텁윙', 'external', -0.36, -0.36, 0.00, inOpts, { wet: true }),
        _mkStation('SW-R1', '우 내측 스텁윙', 'external',  0.36,  0.36, 0.00, inOpts, { wet: true }),
        _mkStation('SW-R2', '우 외측 스텁윙', 'external',  0.64,  0.64, 0.02, tipOpts),
      );
      break;
    }

    default: {
      // 안전 폴백
      const fb = [_mkOpt('aim9m', 1), _mkOpt('mk83', 1)];
      S.push(
        _mkStation('S1', '좌 외익', 'external', -0.75, -0.75, 0.05, fb),
        _mkStation('S2', '좌 내익', 'external', -0.40, -0.40, 0.0, [_mkOpt('droptank', 1), ...fb], { wet: true }),
        _mkStation('S3', '우 내익', 'external', 0.40, 0.40, 0.0, [_mkOpt('droptank', 1), ...fb], { wet: true }),
        _mkStation('S4', '우 외익', 'external', 0.75, 0.75, 0.05, fb),
      );
      break;
    }
  }

  // GMTI 공대지 레이더 보유 고정익 기체의 A2G 파일런에 국가별 레이더 유도 공대지 미사일 자동 연동 (헬기 제외)
  if (!a.isHeli && typeof hasGmtiRadarAc === 'function' && hasGmtiRadarAc(a)) {
    const _natGmti = (typeof getAircraftNation === 'function') ? getAircraftNation(k) : 'usa';
    // Brimstone 실운용: Tornado GR4 · Typhoon 뿐. 러시아는 전술기만 Kh-25MR (Tu-22M3 · Tu-160M2 제외).
    const gmtiOpt = _natGmti === 'rus'
      ? (k === 'tu22' || k === 'tu160m2' ? null : _mkOpt('kh25mr', 1))
      : (k === 'tornado_gr4' || k === 'ef2000' ? _mkOpt('brimstone', 3) : null);
    const a2gProbeIds = new Set(['agm', 'mk83', 'mk84', 'gbu31', 'gbu32', 'sdb', 'kh29', 'kab500', 'fab1500', 'fab500', 'fab250', 'umpk500', 'ls6', 'aasm', 'kggb', 'cbu87', 'rbk500']);
    for (const st of gmtiOpt ? S : []) {
      if (!st || !Array.isArray(st.options)) continue;
      const hasA2g = st.options.some((o) => o && a2gProbeIds.has(o.wpnId));
      const already = st.options.some((o) => o && o.wpnId === gmtiOpt.wpnId);
      if (hasA2g && !already) st.options.push(gmtiOpt);
    }
  }
  const mutexRules = k === 'adf11f'
    ? [{ groupA: ['raven_plsl'], groupB: ['qaam'], reason: 'PLSL Weapon UAV와 QAAM은 동시 탑재 불가' }]
    : [];
  const rocketIds = ['hydra70', 's8kom', 'zuni', 'sneb68', 's24b', 'type90', 's5', 's13', 's25ofm']
    .filter((id) => S.some((st) => st.options.some((o) => o.wpnId === id)));
  for (let i = 0; i < rocketIds.length; i++) {
    for (let j = i + 1; j < rocketIds.length; j++) mutexRules.push({ groupA: [rocketIds[i]], groupB: [rocketIds[j]], reason: '로켓은 한 번에 한 종류만 실을 수 있습니다' });
  }
  const rawSchema = { acKey: k, stealth: isStealth, hasInternalBay: S.some((st) => st.zone === 'internal'), lockedAll: false, sp2Mode: false, mutexRules, stations: S };
  return deduplicatePylonSchema(a, filterPylonSchemaForTechTree(a, rawSchema));
}

function deduplicatePylonSchema(ac, schema) {
  if (!ac || !schema || !Array.isArray(schema.stations)) return schema;
  for (const st of schema.stations) {
    if (!Array.isArray(st.options) || st.options.length <= 1) continue;
    const bySig = new Map();
    const order = [];
    for (const opt of st.options) {
      if (!opt) continue;
      if (opt.wpnId === 'empty' || opt.qty <= 0) {
        if (!bySig.has('empty')) {
          bySig.set('empty', { opt, exact: true });
          order.push('empty');
        }
        continue;
      }
      const meta = getPylonOptMeta(ac, opt.wpnId, opt.qty);
      const rKey = meta.resolvedKey || opt.wpnId;
      const sig = `${meta.name || `${rKey} x${opt.qty}`}`;
      const isExact = (opt.wpnId === rKey);
      if (!bySig.has(sig)) {
        bySig.set(sig, { opt, exact: isExact });
        order.push(sig);
      } else {
        const prev = bySig.get(sig);
        if (!prev.exact && isExact) {
          bySig.set(sig, { opt, exact: true });
        }
      }
    }
    st.options = order.map((sig) => bySig.get(sig).opt);
    // CBU-87 탑재 스테이션에 고고도 초광역 CBU-58B 자동 병행 제공, RBK-500 탑재 스테이션에 RBK-500 AO-2.5RT 자동 병행 제공
    const hasCbu58 = st.options.some((o) => o && o.wpnId === 'cbu58');
    const hasRbkAo = st.options.some((o) => o && o.wpnId === 'rbk500ao');
    const cbu87Opt = !hasCbu58 && st.options.find((o) => o && o.wpnId === 'cbu87');
    if (cbu87Opt) st.options.push(_mkOpt('cbu58', cbu87Opt.qty));
    const rbkOpt = !hasRbkAo && st.options.find((o) => o && o.wpnId === 'rbk500');
    if (rbkOpt) st.options.push(_mkOpt('rbk500ao', rbkOpt.qty));
    if (st.defaultIdx >= st.options.length) st.defaultIdx = 0;
  }
  return schema;
}

const PYLON_AIRFRAME_CAP_OVERRIDES = {
  f47:      { maxPayloadLb: 11500, maxArh: 10, maxIr: 4, maxAamTotal: 12, maxCruise: 2, maxAshm: 2 },
  f22:      { maxPayloadLb: 11500, maxArh: 8,  maxIr: 2, maxAamTotal: 10, maxCruise: 0, maxAshm: 0 },
  j20:      { maxPayloadLb: 12500, maxArh: 8,  maxIr: 2, maxAamTotal: 10, maxCruise: 0, maxAshm: 0 },
  su57:     { maxPayloadLb: 15500, maxArh: 8,  maxIr: 4, maxAamTotal: 12, maxCruise: 4, maxAshm: 2 },
  su75:     { maxPayloadLb: 14500, maxArh: 6,  maxIr: 4, maxAamTotal: 8,  maxCruise: 2, maxAshm: 2 },
  j50:      { maxPayloadLb: 13000, maxArh: 8,  maxIr: 4, maxAamTotal: 10, maxCruise: 2, maxAshm: 2 },
  j36:      { maxPayloadLb: 22500, maxArh: 10, maxIr: 4, maxAamTotal: 12, maxCruise: 4, maxAshm: 4 },
  pakdp:    { maxPayloadLb: 21000, maxArh: 8,  maxIr: 4, maxAamTotal: 12, maxCruise: 4, maxAshm: 0, maxHyp: 2 },
  gcap:     { maxPayloadLb: 17000, maxArh: 10, maxIr: 4, maxAamTotal: 12, maxCruise: 4, maxAshm: 2 },
  faxx:     { maxPayloadLb: 16000, maxArh: 8,  maxIr: 4, maxAamTotal: 10, maxCruise: 4, maxAshm: 4 },
  fcas:     { maxPayloadLb: 16000, maxArh: 8,  maxIr: 4, maxAamTotal: 10, maxCruise: 4, maxAshm: 4 },
  kfxx:     { maxPayloadLb: 16000, maxArh: 8,  maxIr: 4, maxAamTotal: 10, maxCruise: 4, maxAshm: 2 },
  f3_jp:    { maxPayloadLb: 16000, maxArh: 8,  maxIr: 4, maxAamTotal: 10, maxCruise: 4, maxAshm: 4 },
  x40:      { maxPayloadLb: 15500, maxArh: 10, maxIr: 4, maxAamTotal: 12, maxCruise: 2, maxAshm: 4 },
  x02s:     { maxPayloadLb: 14500, maxArh: 10, maxIr: 4, maxAamTotal: 12, maxCruise: 2, maxAshm: 4 },
  adf11f:   { maxPayloadLb: 16000, maxArh: 10, maxIr: 6, maxAamTotal: 14, maxCruise: 2, maxAshm: 4 },
  f15:      { maxPayloadLb: 16500, maxArh: 8,  maxIr: 4, maxAamTotal: 8,  maxCruise: 0, maxAshm: 0 },
  f15e:     { maxPayloadLb: 23500, maxArh: 8,  maxIr: 4, maxAamTotal: 8,  maxCruise: 4, maxAshm: 2 },
  f15k:     { maxPayloadLb: 23500, maxArh: 8,  maxIr: 4, maxAamTotal: 8,  maxCruise: 4, maxAshm: 4 },
  f15k_upg: { maxPayloadLb: 25500, maxArh: 12, maxIr: 4, maxAamTotal: 12, maxCruise: 4, maxAshm: 4 },
  f15ex:    { maxPayloadLb: 29500, maxArh: 22, maxIr: 4, maxAamTotal: 26, maxCruise: 5, maxAshm: 4 },
  f15jsi:   { maxPayloadLb: 23500, maxArh: 10, maxIr: 4, maxAamTotal: 12, maxCruise: 4, maxAshm: 4 },
  su34:     { maxPayloadLb: 26500, maxArh: 8,  maxIr: 4, maxAamTotal: 12, maxCruise: 4, maxAshm: 4 },
  su35:     { maxPayloadLb: 18500, maxArh: 12, maxIr: 4, maxAamTotal: 14, maxCruise: 2, maxAshm: 4 },
  su30sm2:  { maxPayloadLb: 18500, maxArh: 10, maxIr: 4, maxAamTotal: 12, maxCruise: 4, maxAshm: 2 },
  j16:      { maxPayloadLb: 24500, maxArh: 10, maxIr: 4, maxAamTotal: 12, maxCruise: 2, maxAshm: 4 },
  j16d:     { maxPayloadLb: 18500, maxArh: 8,  maxIr: 2, maxAamTotal: 10, maxCruise: 2, maxAshm: 4 },
  rafale:   { maxPayloadLb: 21000, maxArh: 8,  maxIr: 4, maxAamTotal: 10, maxCruise: 3, maxAshm: 4 },
  rafale_f5:{ maxPayloadLb: 22000, maxArh: 8,  maxIr: 4, maxAamTotal: 10, maxCruise: 4, maxAshm: 4 },
  rafale_m: { maxPayloadLb: 20000, maxArh: 8,  maxIr: 4, maxAamTotal: 10, maxCruise: 3, maxAshm: 3 },
  f35c:     { maxPayloadLb: 18000, maxArh: 8,  maxIr: 2, maxAamTotal: 10, maxCruise: 2, maxAshm: 2 },
  f35b:     { maxPayloadLb: 15000, maxArh: 6,  maxIr: 2, maxAamTotal: 8,  maxCruise: 2, maxAshm: 2 },
  j35:      { maxPayloadLb: 15500, maxArh: 8,  maxIr: 4, maxAamTotal: 10, maxCruise: 2, maxAshm: 2 },
  harrier2p:{ maxPayloadLb: 9500,  maxArh: 4,  maxIr: 2, maxAamTotal: 6,  maxCruise: 0, maxAshm: 4 },
  mig29smt: { maxPayloadLb: 10500, maxArh: 6,  maxIr: 4, maxAamTotal: 6,  maxCruise: 0, maxAshm: 2 },
  mig31:    { maxPayloadLb: 18500, maxArh: 6,  maxIr: 4, maxAamTotal: 8,  maxCruise: 0, maxAshm: 0 },
  f14d:     { maxPayloadLb: 14500, maxArh: 6,  maxIr: 2, maxAamTotal: 8,  maxCruise: 0, maxAshm: 0 },
  j15:      { maxPayloadLb: 16500, maxArh: 8,  maxIr: 4, maxAamTotal: 10, maxCruise: 0, maxAshm: 4 },
  b1b:      { maxPayloadLb: 75000, maxArh: 0,  maxIr: 0, maxAamTotal: 0,  maxCruise: 24, maxAshm: 24 },
  h6k:      { maxPayloadLb: 32000, maxArh: 0,  maxIr: 0, maxAamTotal: 0,  maxCruise: 8,  maxAshm: 6 },
  h20:      { maxPayloadLb: 48000, maxArh: 4,  maxIr: 4, maxAamTotal: 8,  maxCruise: 8,  maxAshm: 8 },
  pakda:    { maxPayloadLb: 52000, maxArh: 4,  maxIr: 4, maxAamTotal: 8,  maxCruise: 10, maxAshm: 8, maxHyp: 4 },
  f117a:    { maxPayloadLb: 5000,  maxArh: 0,  maxIr: 0, maxAamTotal: 0,  maxCruise: 0,  maxAshm: 0 },
};

const _pylonLimitsCache = new Map();

function _estimatePresetLoadoutLb(ac, L) {
  if (!L) return 0;
  let lb = 0;
  if (L.aim9 > 0) lb += L.aim9 * 200;
  if (L.aim120 > 0) lb += L.aim120 * 380;
  if (L.aim7 > 0) lb += L.aim7 * 520;
  if (L.bombs > 0) {
    const bSpec = (typeof BOMB !== 'undefined' && L.bomb && BOMB[L.bomb]) ? BOMB[L.bomb] : { lb: 1000 };
    lb += L.bombs * (bSpec.lb || 1000);
  }
  const glideWts = { sdb: 285, gbu27: 2170, gbu31: 2000, gbu32: 1000, aasm: 750, umpk500: 1100, umpk1500: 3417, ls6: 1100, kggb: 550, jsow: 1095, spear3: 200, b61_13: 850 };
  for (const [gk, wt] of Object.entries(glideWts)) {
    if (L[gk] > 0) lb += L[gk] * wt;
  }
  if (L.rockets > 0) lb += L.rockets * 35;
  if (L.vikhr > 0) lb += L.vikhr * 130;
  if (L.agm > 0) lb += L.agm * 600;
  if (L.kh29 > 0) lb += L.kh29 * 1520;
  if (L.slamer > 0) lb += L.slamer * 1488;
  if (L.kh31p > 0) lb += L.kh31p * 1320;
  if (L.aargm > 0) lb += L.aargm * 1030;
  if (L.kh59 > 0) lb += L.kh59 * 2050;
  if (L.kh69 > 0) lb += L.kh69 * 1700;
  if (L.scalp > 0) lb += L.scalp * 2860;
  if (L.jassm > 0) lb += L.jassm * 2250;
  if (L.lrasm > 0) lb += L.lrasm * 2500;
  if (L.cheonryong > 0) lb += L.cheonryong * 3100;
  if (L.taurus > 0) lb += L.taurus * 3086;
  if (L.kh47 > 0) lb += L.kh47 * 9480;
  if (L.ashm > 0) lb += L.ashm * 1250;
  if (L.admm > 0) lb += L.admm * 85;
  if (L.bmlu > 0) lb += L.bmlu * 18;
  if (L.mpbm > 0) lb += L.mpbm * 620;
  if (L.uav45 > 0) lb += L.uav45 * 450;
  if (L.torpedo > 0) lb += L.torpedo * 608;
  if (L.asroc > 0) lb += L.asroc * 180;
  if (L.gunPod) lb += 720;
  if (L.hasTls || L.hasIepws) lb += 900;
  return lb;
}

function getPylonAirframeLimits(ac, mission) {
  const a = typeof ac === 'string' ? AIRCRAFT[ac] : ac;
  if (!a) return { maxPayloadLb: 16000, maxArh: 8, maxIr: 4, maxAamTotal: 12, maxCruise: 4, maxAshm: 4, maxHyp: 2 };
  const cacheKey = `${a.key}|${mission || 1}`;
  if (_pylonLimitsCache.has(cacheKey)) return _pylonLimitsCache.get(cacheKey);

  const pMax = { arh: 0, ir: 0, bvr: 0, aamTotal: 0, cruise: 0, ashm: 0, hyp: 0, lb: 0 };
  const allPresetLists = [a.loadouts, a.loadouts2, a.loadouts3, a.loadouts4];
  if (typeof loadoutsOf === 'function') {
    for (const ms of [1, 2, 3, 4]) {
      const mList = loadoutsOf(a, ms);
      if (Array.isArray(mList) && !allPresetLists.includes(mList)) allPresetLists.push(mList);
    }
    if (mission && ![1, 2, 3, 4].includes(mission)) {
      const mList = loadoutsOf(a, mission);
      if (Array.isArray(mList)) allPresetLists.push(mList);
    }
  }
  for (const list of allPresetLists) {
    if (!Array.isArray(list)) continue;
    for (const L of list) {
      if (!L) continue;
      const arh = L.aim120 || 0;
      const ir = L.aim9 || 0;
      const bvr = L.aim7 || 0;
      const cr = (L.kh59 || 0) + (L.kh69 || 0) + (L.scalp || 0) + (L.jassm || 0) + (L.cheonryong || 0) + (L.taurus || 0);
      const ashm = (L.ashm || 0) + (L.lrasm || 0);
      const hyp = (L.kh47 || 0);
      pMax.arh = Math.max(pMax.arh, arh);
      pMax.ir = Math.max(pMax.ir, ir);
      pMax.bvr = Math.max(pMax.bvr, bvr);
      pMax.aamTotal = Math.max(pMax.aamTotal, arh + ir + bvr);
      pMax.cruise = Math.max(pMax.cruise, cr);
      pMax.ashm = Math.max(pMax.ashm, ashm);
      pMax.hyp = Math.max(pMax.hyp, hyp);
      pMax.lb = Math.max(pMax.lb, _estimatePresetLoadoutLb(a, L));
    }
  }

  const ov = PYLON_AIRFRAME_CAP_OVERRIDES[a.key] || null;
  const emptyLb = a.emptyLb || 24000;
  const isHeavyBomber = ['b1b', 'tu22', 'h6k', 'h20', 'pakda', 'bm335'].includes(a.key);
  const autoLb = Math.round((emptyLb * (isHeavyBomber ? 0.72 : 0.56)) / 500) * 500;
  const minPresetLb = Math.ceil((pMax.lb + 5200) / 500) * 500;

  const maxPayloadLb = Math.max(ov && ov.maxPayloadLb != null ? ov.maxPayloadLb : Math.max(autoLb, 7000), minPresetLb);
  const maxArh = Math.max(ov && ov.maxArh != null ? ov.maxArh : (pMax.arh > 0 ? Math.min(Math.max(pMax.arh + 2, 4), 12) : 6), pMax.arh);
  const maxIr = Math.max(ov && ov.maxIr != null ? ov.maxIr : (pMax.ir > 0 ? Math.min(Math.max(pMax.ir + 2, 4), 6) : 4), pMax.ir);
  const maxCruise = Math.max(ov && ov.maxCruise != null ? ov.maxCruise : (pMax.cruise > 0 ? pMax.cruise + 2 : 4), pMax.cruise);
  const maxAshm = Math.max(ov && ov.maxAshm != null ? ov.maxAshm : (pMax.ashm > 0 ? pMax.ashm + 2 : 4), pMax.ashm);
  const maxHyp = Math.max(ov && ov.maxHyp != null ? ov.maxHyp : Math.max(pMax.hyp, 2), pMax.hyp);
  const maxAamTotal = Math.max(
    ov && ov.maxAamTotal != null ? ov.maxAamTotal : Math.max(pMax.aamTotal + 2, maxArh + maxIr),
    pMax.aamTotal,
    maxArh,
    maxIr
  );

  const limits = { maxPayloadLb, maxArh, maxIr, maxAamTotal, maxCruise, maxAshm, maxHyp };
  _pylonLimitsCache.set(cacheKey, limits);
  return limits;
}

function evaluatePylonUsage(ac, selections, mission, schemaOpt) {
  const a = typeof ac === 'string' ? AIRCRAFT[ac] : ac;
  const schema = schemaOpt || getPylonSchema(a, mission);
  const usage = { totalLb: 0, ordnanceLb: 0, extFuelLb: 0, arh: 0, ir: 0, bvr: 0, aamTotal: 0, cruise: 0, ashm: 0, hyp: 0 };
  if (!a || !schema || !Array.isArray(schema.stations)) return usage;

  for (const st of schema.stations) {
    const optIdx = resolvePylonOptIdx(st, selections ? selections[st.id] : undefined);
    let opt = st.options[optIdx] || st.options[0];
    if (st.requiredChoice && (!opt || opt.wpnId === 'empty')) {
      opt = st.options.find((o) => o.wpnId !== 'empty') || st.options[0];
    }
    if (!opt || opt.wpnId === 'empty' || opt.qty <= 0) continue;
    const meta = getPylonOptMeta(a, opt.wpnId, opt.qty);
    usage.totalLb += meta.totalLb || 0;
    if (meta.cat === 'droptank') {
      usage.extFuelLb += (typeof PYLON_DROP_TANK_FUEL_LB !== 'undefined' ? PYLON_DROP_TANK_FUEL_LB : 2000) * opt.qty;
    } else {
      usage.ordnanceLb += meta.totalLb || 0;
    }
    if (meta.cat === 'arh') { usage.arh += opt.qty; usage.aamTotal += opt.qty; }
    else if (meta.cat === 'ir') { usage.ir += opt.qty; usage.aamTotal += opt.qty; }
    else if (meta.cat === 'bvr') { usage.bvr += opt.qty; usage.aamTotal += opt.qty; }
    else if (meta.cat === 'cruise' || meta.cat === 'kh59') {
      if (opt.wpnId === 'lrasm') usage.ashm += opt.qty;
      else usage.cruise += opt.qty;
    } else if (meta.cat === 'ashm') {
      usage.ashm += opt.qty;
    } else if (meta.cat === 'kh47') {
      usage.hyp += opt.qty;
    }
  }
  return usage;
}

function validatePylonSelection(ac, selections, mission, schemaOpt) {
  const a = typeof ac === 'string' ? AIRCRAFT[ac] : ac;
  const schema = schemaOpt || getPylonSchema(a, mission);
  const limits = getPylonAirframeLimits(a, mission);
  const usage = evaluatePylonUsage(a, selections, mission, schema);
  const violations = [];

  if (usage.totalLb > limits.maxPayloadLb) {
    violations.push({
      code: 'payload',
      label: `최대 무장 중량 초과 (+${Math.round(usage.totalLb - limits.maxPayloadLb).toLocaleString()} lb)`,
      shortTag: '중량 초과',
      cur: Math.round(usage.totalLb),
      max: limits.maxPayloadLb,
    });
  }
  if (usage.arh > limits.maxArh) {
    violations.push({
      code: 'arh',
      label: `중·장거리 ARH 상한 초과 (${usage.arh}/${limits.maxArh}발)`,
      shortTag: `ARH ${limits.maxArh}발 상한`,
      cur: usage.arh,
      max: limits.maxArh,
    });
  }
  if (usage.ir > limits.maxIr) {
    violations.push({
      code: 'ir',
      label: `단거리 IR 상한 초과 (${usage.ir}/${limits.maxIr}발)`,
      shortTag: `IR ${limits.maxIr}발 상한`,
      cur: usage.ir,
      max: limits.maxIr,
    });
  }
  if (usage.aamTotal > limits.maxAamTotal) {
    violations.push({
      code: 'aamTotal',
      label: `총 공대공 미사일 상한 초과 (${usage.aamTotal}/${limits.maxAamTotal}발)`,
      shortTag: `AAM ${limits.maxAamTotal}발 상한`,
      cur: usage.aamTotal,
      max: limits.maxAamTotal,
    });
  }
  if (usage.cruise > limits.maxCruise) {
    violations.push({
      code: 'cruise',
      label: `장거리 순항미사일 상한 초과 (${usage.cruise}/${limits.maxCruise}발)`,
      shortTag: `순항 ${limits.maxCruise}발 상한`,
      cur: usage.cruise,
      max: limits.maxCruise,
    });
  }
  if (usage.ashm > limits.maxAshm) {
    violations.push({
      code: 'ashm',
      label: `대함 미사일 상한 초과 (${usage.ashm}/${limits.maxAshm}발)`,
      shortTag: `대함 ${limits.maxAshm}발 상한`,
      cur: usage.ashm,
      max: limits.maxAshm,
    });
  }
  if (usage.hyp > limits.maxHyp) {
    violations.push({
      code: 'hyp',
      label: `극초음속 무장 상한 초과 (${usage.hyp}/${limits.maxHyp}발)`,
      shortTag: `극초음속 ${limits.maxHyp}발 상한`,
      cur: usage.hyp,
      max: limits.maxHyp,
    });
  }

  return { ok: violations.length === 0, usage, limits, violations };
}

function sanitizePylonSelections(ac, selections, mission, schemaOpt) {
  const a = typeof ac === 'string' ? AIRCRAFT[ac] : ac;
  const schema = schemaOpt || getPylonSchema(a, mission);
  const mx = enforcePylonMutualExclusion(a, selections, null, mission);
  const out = Object.assign({}, mx.selections);
  const clampedStations = [];
  if (!a || !schema || !Array.isArray(schema.stations)) {
    return { selections: out, changed: false, clampedStations, validation: validatePylonSelection(a, out, mission, schema) };
  }

  let val = validatePylonSelection(a, out, mission, schema);
  if (val.ok) return { selections: out, changed: (mx.cleared && mx.cleared.length > 0), clampedStations, validation: val };

  const matchViolation = (opt, meta, codes) => {
    if (!opt || opt.wpnId === 'empty' || opt.qty <= 0) return false;
    // 특정 탄종 상한 위반(arh/ir/cruise/ashm/hyp)을 총량(aamTotal/payload)보다 먼저 해소해 정상 범위 탄종이 불필요하게 비워지지 않게 함
    const hasSpecific = codes.has('arh') || codes.has('ir') || codes.has('cruise') || codes.has('ashm') || codes.has('hyp');
    if (codes.has('arh') && meta.cat === 'arh') return true;
    if (codes.has('ir') && meta.cat === 'ir') return true;
    if (codes.has('cruise') && ((meta.cat === 'cruise' && opt.wpnId !== 'lrasm') || meta.cat === 'kh59')) return true;
    if (codes.has('ashm') && (meta.cat === 'ashm' || opt.wpnId === 'lrasm')) return true;
    if (codes.has('hyp') && meta.cat === 'kh47') return true;
    if (hasSpecific) return false;
    if (codes.has('aamTotal') && (meta.cat === 'arh' || meta.cat === 'ir' || meta.cat === 'bvr')) return true;
    if (codes.has('payload') && (meta.totalLb || 0) > 0) return true;
    return false;
  };

  // 일반 외·내부 스테이션을 특수 포드보다 먼저 조정하고, 동일 존에서는 외측 스테이션부터 줄임
  const ordered = schema.stations.slice().reverse().sort((s1, s2) => {
    const z1 = s1.zone === 'special' ? 1 : 0;
    const z2 = s2.zone === 'special' ? 1 : 0;
    if (z1 !== z2) return z1 - z2;
    return Math.abs(s2.arm || 0) - Math.abs(s1.arm || 0);
  });
  let guard = 0;
  while (!val.ok && guard++ < 64) {
    const vCodes = new Set(val.violations.map((v) => v.code));
    let reduced = false;
    for (const st of ordered) {
      if (st.locked || st.requiredChoice) continue;
      const optIdx = resolvePylonOptIdx(st, out[st.id]);
      const opt = st.options[optIdx] || st.options[0];
      if (!opt || opt.wpnId === 'empty' || opt.qty <= 0) continue;
      const meta = getPylonOptMeta(a, opt.wpnId, opt.qty);
      if (!matchViolation(opt, meta, vCodes)) continue;

      const smaller = st.options
        .filter((o) => o.wpnId === opt.wpnId && o.qty > 0 && o.qty < opt.qty)
        .sort((o1, o2) => o2.qty - o1.qty)[0];
      if (smaller) {
        out[st.id] = smaller.key;
      } else {
        out[st.id] = 'empty';
      }
      if (!clampedStations.includes(st.id)) clampedStations.push(st.id);
      reduced = true;
      break;
    }
    if (!reduced) break;
    val = validatePylonSelection(a, out, mission, schema);
  }

  return { selections: out, changed: clampedStations.length > 0 || (mx.cleared && mx.cleared.length > 0), clampedStations, validation: val };
}

function enforcePylonMutualExclusion(ac, selections, changedStationId, mission) {
  const out = Object.assign({}, selections || {});
  const a = typeof ac === 'string' ? AIRCRAFT[ac] : ac;
  if (!a) return { selections: out, cleared: [], rule: null };
  const schema = getPylonSchema(a, mission);
  if (!schema || !Array.isArray(schema.mutexRules) || !schema.mutexRules.length) {
    return { selections: out, cleared: [], rule: null };
  }
  const getWpnId = (stId) => {
    const st = schema.stations.find((s) => s.id === stId);
    if (!st) return 'empty';
    const idx = resolvePylonOptIdx(st, out[stId]);
    const opt = st.options[idx] || st.options[0];
    return (opt && opt.wpnId) || 'empty';
  };
  const cleared = [];
  let appliedRule = null;
  for (const rule of schema.mutexRules) {
    const aSts = [];
    const bSts = [];
    for (const st of schema.stations) {
      const wId = getWpnId(st.id);
      if (rule.groupA.includes(wId)) aSts.push(st.id);
      if (rule.groupB.includes(wId)) bSts.push(st.id);
    }
    if (aSts.length > 0 && bSts.length > 0) {
      appliedRule = rule;
      // 방금 변경한 스테이션이 속한 그룹을 유지하고 반대 그룹을 비움 (미지정 시 groupA 우선 유지)
      const keepB = changedStationId && bSts.includes(changedStationId) && !aSts.includes(changedStationId);
      const toClear = keepB ? aSts : bSts;
      for (const cid of toClear) {
        out[cid] = 'empty';
        cleared.push(cid);
      }
    }
  }
  return { selections: out, cleared, rule: appliedRule };
}

// Magic · Super 530D · MICA 를 운용한 적 없는 유럽 기체
const EUR_SIDEWINDER_ONLY = ['gripen_c', 'gripen_e', 'ja37', 'j35j', 'tornado_ids', 'tornado_gr4', 'tornado_ecr'];
function filterPylonSchemaForTechTree(ac, schema) {
  if (!ac || !schema || schema.lockedAll) return schema;
  if (typeof TECH_TREE_CFG === 'undefined' || !TECH_TREE_CFG.enabled) return schema;
  if (typeof TECH_TREE_STATE !== 'undefined' && TECH_TREE_STATE.unlockAll) return schema;
  const nation = typeof getAircraftNation === 'function' ? getAircraftNation(ac.key) : 'usa';
  if (nation === 'boss' || ac.isClassicJet || ac.key === 'xfa27' || ac.key === 'xfa27rail' || ac.key === 'f15smtd' || ac.key === 'f16xl' || ac.key === 'adf01' || ac.key === 'adf01helios' || ac.key === 'yf23a' || ac.key === 'ya9a' || ac.key === 'xf10f' || ac.key === 'yf12a' || ac.key === 'xfv12a' || ac.key === 'xb70a' || ac.key === 'fa36' || ac.key === 'xfa33b' || ac.key === 'ea36' || ac.key === 'xfa33a') return schema;
  const hasW = (id) => (typeof isTreeWeaponUnlocked === 'function' ? isTreeWeaponUnlocked(id) : true);

  const mapOptForTechTree = (opt) => {
    const id = opt.wpnId;
    const qty = opt.qty;
    if (!id || id === 'empty' || id === 'droptank' || id === 'gunPod') return opt;
    if (['mk83', 'mk84', 'fab1500', 'kab500', 'bl755', 'hydra70', 's8kom', 'zuni', 'sneb68', 's24b', 'type90', 's5', 's13', 's25ofm', 'fab250', 'fab500', 'type250', 'type500', 'walleye', 'agm12', 'as30', 'kh23', 'agm45', 'martel', 'kh25mp', 'aim9b', 'r3s', 'aim9m', 'aim7', 'r60m', 'r3r', 'r27er', 'magic2', 'r530', 'super530d', 'pl5e'].includes(id)) {
      return opt;
    }
    if (nation === 'usa') {
      if (id === 'aim9') return hasW('us_aim9x') ? opt : _mkOpt('aim9m', qty);
      if (id === 'aim54') return hasW('us_aim54') ? opt : (hasW('us_aim120c') ? _mkOpt('aim120', qty) : _mkOpt('aim7', Math.min(qty, 2)));
      if (id === 'aim174') return hasW('us_aim174') ? opt : (hasW('us_aim120c') ? _mkOpt('aim120', qty) : _mkOpt('aim7', Math.min(qty, 2)));
      if (id === 'aim260') return hasW('us_aim260') ? opt : (hasW('us_aim120c') ? _mkOpt('aim120', qty) : _mkOpt('aim7', Math.min(qty, 2)));
      if (id === 'aim120') return hasW('us_aim120c') || ac.key === 'ea18g' ? opt : _mkOpt('aim7', Math.min(qty, 2));   // EA-18G 는 AIM-7 을 달지 않는다
      if (id === 'gbu27') return hasW('us_gbu27') ? opt : _mkOpt('mk84', qty);
      if (id === 'gbu31' || id === 'gbu32') return hasW('us_jdam') ? opt : null;
      if (id === 'jsow') return hasW('us_jsow') ? opt : (hasW('us_jdam') ? _mkOpt('gbu32', qty) : null);
      if (id === 'sdb') return hasW('us_sdb') ? opt : null;
      if (id === 'cbu87' || id === 'cbu105') return hasW('us_cluster') ? opt : null;
      if (id === 'cbu58') return hasW('us_cbu58') ? opt : null;
      if (id === 'gbu57') return hasW('us_mop') ? opt : null;
      if (id === 'skybolt') return hasW('us_skybolt') ? opt : null;
      if (id === 't12') return hasW('us_t12') ? opt : _mkOpt('mk84', 8);
      if (id === 'aim9d') return hasW('us_aim9d') ? opt : null;
      if (id === 'aim9c') return hasW('us_aim9c') ? opt : null;
      if (id === 'apkws') return hasW('us_apkws') ? opt : null;
      if (id === 'stinger') return hasW('us_stinger') ? opt : null;
      if (id === 'hellfire') return hasW('us_hellfire') ? opt : null;
      if (['agm', 'aargm', 'jassm', 'lrasm', 'ashm'].includes(id)) return hasW('us_standoff') ? opt : null;
      return opt;
    }
    if (nation === 'rus') {
      if (id === 'igla_s') return hasW('ru_igla_s') ? opt : null;
      if (id === 'ataka') return hasW('ru_guided_ag') ? opt : null;
      if (id === 'r73') return hasW('ru_r73') ? opt : _mkOpt('r60m', qty);
      if (id === 'r74') return hasW('ru_r74m') ? opt : _mkOpt(hasW('ru_r73') ? 'r73' : 'r60m', qty);
      if (id === 'aim120' || id === 'r77' || id === 'r77_1') return hasW('ru_r77_1') ? opt : _mkOpt('r27er', Math.min(qty, 2));
      if (id === 'r27et') return hasW('ru_r27et') ? opt : null;
      if (id === 'r37') return hasW('ru_r37m') ? opt : _mkOpt('r27er', Math.min(qty, 2));
      if (id === 'rbk500' || id === 'pbk500u') return hasW('ru_cluster') ? opt : null;
      if (id === 'rbk500ao') return hasW('ru_rbk500ao') ? opt : null;
      if (id === 'kh25mr') return hasW('ru_kh25mr') ? opt : null;
      if (['umpk500', 'umpk1500', 'vikhr', 'kh29', 'kh31p', 'ashm'].includes(id)) return hasW('ru_guided_ag') ? opt : null;
      if (id === 'kh59' || id === 'kh69') return hasW('ru_cruise') ? opt : null;
      if (id === 'kh101') return hasW('ru_kh101') ? opt : null;
      if (id === 'kh47') return hasW('ru_kinzhal') ? opt : null;
      return opt;
    }
    if (nation === 'rok') {
      if (id === 'aim9') return hasW('kr_aim9x') ? opt : _mkOpt('aim9m', qty);
      if (id === 'iris_t') return hasW('kr_irist') ? opt : _mkOpt(hasW('kr_aim9x') ? 'aim9' : 'aim9m', qty);
      if (id === 'aim120') return hasW('kr_aim120c') ? opt : _mkOpt('aim7', Math.min(qty, 2));
      if (id === 'meteor') return hasW('kr_meteor') ? opt : (hasW('kr_aim120c') ? _mkOpt('aim120', qty) : _mkOpt('aim7', Math.min(qty, 2)));
      if (id === 'gbu31' || id === 'gbu32' || id === 'kggb') return hasW('kr_jdam') ? opt : null;
      if (id === 'jsow') return hasW('kr_jsow') ? opt : (hasW('kr_jdam') ? _mkOpt('gbu32', qty) : null);
      if (id === 'sdb') return hasW('kr_sdb') ? opt : null;
      if (id === 'cbu105' || id === 'cbu87') return hasW('kr_cluster') ? opt : null;
      if (id === 'cbu58') return hasW('kr_cbu58') ? opt : null;
      if (['agm', 'aargm', 'ashm', 'cheonryong', 'taurus', 'slamer'].includes(id)) return hasW('kr_standoff') ? opt : null;
      return opt;
    }
    if (nation === 'eur') {
      const sidewinderOnly = EUR_SIDEWINDER_ONLY.includes(ac.key);
      if (sidewinderOnly && id === 'aim9') return hasW('eu_aim9x') ? opt : _mkOpt(hasW('eu_irist') ? 'iris_t' : 'aim9m', qty);
      if (sidewinderOnly && id === 'iris_t') return hasW('eu_irist') ? opt : _mkOpt('aim9m', qty);
      if (sidewinderOnly && (id === 'aim120' || id === 'meteor')) {
        if (hasW(id === 'meteor' ? 'eu_meteor' : 'eu_aim120c')) return opt;
        if (id === 'meteor' && hasW('eu_aim120c')) return _mkOpt('aim120', qty);
        return null;
      }
      if (id === 'bk90') return hasW('eu_bk90') ? opt : null;
      if (id === 'aim9') return hasW('eu_aim9x') ? opt : _mkOpt(hasW('eu_irist') ? 'iris_t' : 'magic2', qty);
      if (id === 'iris_t') return hasW('eu_irist') ? opt : _mkOpt(hasW('eu_mica_ir') ? 'mica_ir' : 'magic2', qty);
      if (id === 'mica_ir') return hasW('eu_mica_ir') ? opt : _mkOpt('magic2', qty);
      if (id === 'aim120') return hasW('eu_aim120c') ? opt : _mkOpt('super530d', Math.min(qty, 2));
      if (id === 'mica_em') return hasW('eu_mica_em') ? opt : _mkOpt('super530d', Math.min(qty, 2));
      if (id === 'meteor' || id === 'meteor_s3') {
        if (hasW('eu_meteor')) return opt;
        if (ac.key === 'f35a_eur' || ac.key === 'f35b_eur') return hasW('eu_aim120c') ? _mkOpt('aim120', qty) : _mkOpt('super530d', Math.min(qty, 2));
        if (hasW('eu_mica_em')) return _mkOpt('mica_em', qty);
        if (ac.key === 'ef2000' && hasW('eu_aim120c')) return _mkOpt('aim120', qty);
        return _mkOpt('super530d', Math.min(qty, 2));
      }
      if (id === 'spear3') return hasW('eu_spear3') ? opt : (hasW('eu_sdb') ? _mkOpt('sdb', qty) : null);
      if (id === 'sdb') return hasW('eu_sdb') ? opt : null;
      if (id === 'aasm' || id === 'gbu32' || id === 'agm' || id === 'aargm') return hasW('eu_aasm') ? opt : null;
      if (id === 'scalp' || id === 'taurus' || id === 'ashm') return hasW('eu_scalp') ? opt : null;
      if (id === 'cbu58') return hasW('eu_cbu58') ? opt : null;
      if (id === 'mw1') return hasW('eu_mw1') ? opt : null;
      if (id === 'brimstone') return hasW('eu_brimstone') ? opt : null;
      return opt;
    }
    if (nation === 'chn') {
      if (id === 'ty90') return hasW('cn_ty90') ? opt : null;
      if (id === 'akd10') return hasW('cn_akd10') ? opt : null;
      if (id === 'pl10') return hasW('cn_pl10') ? opt : _mkOpt('pl5e', qty);
      if (id === 'pl12') return hasW('cn_pl12') ? opt : _mkOpt('pl11', qty);
      if (id === 'pl15') return hasW('cn_pl15') ? opt : _mkOpt(hasW('cn_pl12') ? 'pl12' : 'pl11', qty);
      if (id === 'pl17') return hasW('cn_pl17') ? opt : _mkOpt(hasW('cn_pl15') ? 'pl15' : (hasW('cn_pl12') ? 'pl12' : 'pl11'), qty);
      if (id === 'ls6') return hasW('cn_ls6') ? opt : null;
      if (id === 'rbk500' || id === 'rbk500ao') return hasW('cn_cluster') ? opt : null;
      if (id === 'yj21') return hasW('cn_yj21') ? opt : null;
      if (id === 'kd88') return hasW('cn_kd88') ? opt : null;
      if (['ashm', 'kh31p', 'agm', 'kh59', 'kh69'].includes(id)) return (ac.key === 'q5e' && id === 'ashm') ? opt : ((hasW('cn_ashm') || hasW('cn_yj12')) ? opt : null);
      return opt;
    }
    if (nation === 'jpn') {
      // F-35 는 일본 국산 AAM 을 달 수 없다: 미해금 대체도 미국제로
      if (ac.key === 'f35a_jp' || ac.key === 'f35b_jp') {
        if (id === 'aim9') return hasW('jp_aim9x') ? opt : _mkOpt('aim9m', qty);
        if (id === 'aim120') return opt;
      }
      if (id === 'aam3') return hasW('jp_aam3') ? opt : _mkOpt('aim9m', qty);
      if (id === 'aam5') return hasW('jp_aam5') ? opt : _mkOpt(hasW('jp_aam3') ? 'aam3' : 'aim9m', qty);
      if (id === 'aim9') return hasW('jp_aim9x') ? opt : _mkOpt(hasW('jp_aam3') ? 'aam3' : 'aim9m', qty);
      if (id === 'aim120') return hasW('jp_aim120c') ? opt : _mkOpt('aim7', Math.min(qty, 2));
      if (id === 'aam4b') return hasW('jp_aam4b') ? opt : (hasW('jp_aim120c') ? _mkOpt('aim120', qty) : _mkOpt('aim7', Math.min(qty, 2)));
      if (id === 'meteor') return hasW('jp_meteor') ? opt : (hasW('jp_aam4b') ? _mkOpt('aam4b', qty) : (hasW('jp_aim120c') ? _mkOpt('aim120', qty) : _mkOpt('aim7', Math.min(qty, 2))));
      if (id === 'gbu31' || id === 'gbu32') return hasW('jp_jdam') ? opt : null;
      if (id === 'sdb') return hasW('jp_sdb') ? opt : null;
      if (id === 'cbu87' || id === 'cbu58') return hasW('jp_cluster') ? opt : null;
      if (id === 'ashm') return (ac.key === 'f1_jp' || ac.key === 'f4ej_kai') ? opt : ((hasW('jp_asm2') || hasW('jp_asm3')) ? opt : null);
      if (['jassm', 'lrasm', 'agm', 'aargm'].includes(id)) return hasW('jp_standoff') ? opt : null;
      return opt;
    }
    return opt;
  };

  for (const st of schema.stations) {
    if (st.locked) continue;
    const seen = new Set();
    const filtered = [];
    for (const o of st.options) {
      const mapped = mapOptForTechTree(o);
      if (!mapped) continue;
      if (seen.has(mapped.key)) continue;
      seen.add(mapped.key);
      filtered.push(mapped);
    }
    st.options = filtered.length ? filtered : [_mkOpt('empty', 0)];
    if (st.defaultIdx >= st.options.length) st.defaultIdx = 0;
  }
  return schema;
}

function presetToPylonConfig(ac, presetL, mission, hasDropTank) {
  const a = typeof ac === 'string' ? AIRCRAFT[ac] : ac;
  const schema = getPylonSchema(a, mission);
  const selMap = {};
  for (const st of schema.stations) {
    selMap[st.id] = st.options[0] ? st.options[0].key : 'empty';
  }
  if (schema.lockedAll || !presetL) return selMap;

  // 스키마 내 실제 존재하는 wpnId / 카테고리 집합 수집 (ID 정규화 불일치 방지)
  const availIds = new Set();
  const availByCat = {};
  for (const st of schema.stations) {
    if (st.locked) continue;
    for (const o of (st.options || [])) {
      if (!o || o.wpnId === 'empty') continue;
      availIds.add(o.wpnId);
      const m = getPylonOptMeta(a, o.wpnId, o.qty || 1);
      if (!availByCat[m.cat]) availByCat[m.cat] = [];
      if (!availByCat[m.cat].includes(o.wpnId)) availByCat[m.cat].push(o.wpnId);
    }
  }
  const pickAvail = (candList, fallbackCat) => {
    for (const c of candList) {
      if (c && availIds.has(c)) return c;
    }
    if (fallbackCat && availByCat[fallbackCat] && availByCat[fallbackCat].length) {
      return availByCat[fallbackCat][0];
    }
    return candList.find(Boolean) || null;
  };

  // 남은 필요 무장 수량 버킷 생성
  const need = {};
  const addNeed = (id, n) => { if (id && n > 0) need[id] = (need[id] || 0) + n; };
  if (presetL.hasRailgun && a.key === 'cfa44') addNeed('dual_eml', 2);
  if (presetL.hasRailgun && presetL.railgunSpec && presetL.railgunSpec.pylonOpt) addNeed(presetL.railgunSpec.pylonOpt, 1);
  if (presetL.admm) addNeed('admm', presetL.admm);
  if (presetL.bmlu) addNeed('bmlu', presetL.bmlu);
  if (presetL.mpbm) addNeed('mpbm', presetL.mpbm);
  if (presetL.hasTls || presetL.hasIepws) addNeed(a.key === 'adf11f' ? 'tls_raven' : 'tls_pod', 1);
  if (presetL.uav45) addNeed(presetL.uavType === 'raven_plsl' ? 'raven_plsl' : (presetL.uavType === 'x40tls' ? 'x40tls' : 'uav45'), presetL.uav45);
  if (presetL.gunPod) addNeed('gunPod', 1);
  if (presetL.aim9 > 0) {
    const an9 = (a.ammoNames && a.ammoNames.aim9) || '';
    const raw9 = presetL.aim9Type;
    const cands9 = [];
    if (raw9) cands9.push(raw9);
    if (raw9 === 'mica_ir_ng') cands9.push('mica_ir');
    if (raw9 === 'r74' || raw9 === 'r74m') cands9.push('r73');
    if (/AAM-5/i.test(an9)) cands9.push('aam5', 'aam3');
    else if (/AAM-3/i.test(an9)) cands9.push('aam3');
    else if (/IRIS-T/i.test(an9)) cands9.push('iris_t');
    else if (/PL-5E/i.test(an9)) cands9.push('pl5e');
    else if (/PL-10/i.test(an9)) cands9.push('pl10');
    else if (/Magic 1/i.test(an9)) cands9.push('magic1');
    else if (/Magic/i.test(an9)) cands9.push('magic2');
    else if (/AIM-9D/i.test(an9)) cands9.push('aim9d');
    else if (/MICA/i.test(an9)) cands9.push('mica_ir');
    else if (/R-60/i.test(an9)) cands9.push('r60m');
    else if (/R-7[34]/i.test(an9)) cands9.push('r73', 'r74');
    else if (/AIM-9M/i.test(an9) || a.key === 'a10' || a.key === 'f4e' || a.key === 'kf5e' || a.key === 'fa50') cands9.push('aim9m', 'aim9');
    cands9.push('aim9', 'aim9m');
    addNeed(pickAvail(cands9, 'ir'), presetL.aim9);
  }
  if (presetL.aim120 > 0) {
    const an120 = (a.ammoNames && a.ammoNames.aim120) || '';
    const raw120 = presetL.aim120Type;
    const cands120 = [];
    if (raw120) cands120.push(raw120);
    if (raw120 === 'mica_em_ng') cands120.push('mica_em');
    if (raw120 === 'aim120d') cands120.push('aim120');
    if (raw120 === 'r77m' || raw120 === 'r77_1' || raw120 === 'r77') cands120.push('r77_1', 'r77m', 'aim120');
    if (/AIM-54/i.test(an120)) cands120.push('aim54');
    else if (/Darkfire/i.test(an120)) cands120.push('darkfire');
    else if (/AIM-260/i.test(an120)) cands120.push('aim260', 'aim120');
    else if (/AAM-4/i.test(an120)) cands120.push('aam4b', 'aim120');
    else if (/Meteor/i.test(an120)) cands120.push('meteor');
    else if (/PL-17/i.test(an120)) cands120.push('pl17', 'pl15');
    else if (/PL-15/i.test(an120)) cands120.push('pl15', 'pl12');
    else if (/PL-12/i.test(an120)) cands120.push('pl12');
    else if (/MICA/i.test(an120)) cands120.push('mica_em');
    else if (/R-27ET/i.test(an120)) cands120.push('r27et');
    else if (/R-77/i.test(an120)) cands120.push('r77_1', 'aim120');
    cands120.push('aim120', 'r77_1');
    addNeed(pickAvail(cands120, 'arh'), presetL.aim120);
  }
  if (presetL.aim7 > 0) {
    const an7 = (a.ammoNames && a.ammoNames.aim7) || '';
    const raw7 = presetL.aim7Type;
    const cands7 = [];
    if (raw7) cands7.push(raw7);
    if (raw7 === 'meteor') cands7.push('meteor_s3');
    if (raw7 === 'aim7p') cands7.push('aim7');
    if (/R-37/i.test(an7)) cands7.push('r37');
    else if (/R-27ER/i.test(an7)) cands7.push('r27er');
    else if (/R-3R/i.test(an7)) cands7.push('r3r');
    else if (/Super 530/i.test(an7)) cands7.push('super530d');
    else if (/R\.?530/i.test(an7)) cands7.push('r530');
    else if (/Meteor/i.test(an7)) cands7.push('meteor_s3');
    cands7.push('aim7');
    addNeed(pickAvail(cands7, 'bvr'), presetL.aim7);
  }
  if (presetL.bombs > 0 && presetL.bomb) addNeed(presetL.bomb, presetL.bombs);
  for (const gk of ['sdb', 'gbu27', 'gbu31', 'gbu32', 'aasm', 'umpk500', 'umpk1500', 'ls6', 'kggb', 'jsow', 'spear3', 'b61_13']) {
    if (presetL[gk] > 0) addNeed(gk, presetL[gk]);
  }
  if (presetL.rockets > 0) {
    const rk = presetL.rocketKind || (a.key === 'su25sm3' ? 's8kom' : 'hydra70');
    addNeed(pickAvail([rk, 'hydra70', 's8kom', 's5'], 'rocket'), presetL.rockets);
  }
  if (presetL.vikhr > 0) addNeed('vikhr', presetL.vikhr);
  if (presetL.agm > 0) {
    const ak = presetL.agmKind || ((a.ammoNames && /KAB-500/i.test(a.ammoNames.agm || '')) ? 'kab500' : 'agm');
    addNeed(pickAvail([ak, 'agm'], ak === 'kab500' ? 'kab500' : (ak === 'agm' ? 'agm' : 'agm_var')), presetL.agm);
  }
  if (presetL.kh29 > 0) addNeed('kh29', presetL.kh29);
  if (presetL.slamer > 0) addNeed(presetL.hasKd88 ? 'kd88' : 'slamer', presetL.slamer);
  if (presetL.kh31p > 0) {
    const armK = presetL.armKind || 'kh31p';
    addNeed(pickAvail([armK, 'kh31p'], armK === 'kh31p' ? 'arm' : 'arm_var'), presetL.kh31p);
  }
  if (presetL.aargm > 0) addNeed('aargm', presetL.aargm);
  if (presetL.kh59 > 0) addNeed('kh59', presetL.kh59);
  for (const ck of ['kh69', 'scalp', 'jassm', 'lrasm', 'cheonryong', 'taurus']) {
    if (presetL[ck] > 0) addNeed(ck, presetL[ck]);
  }
  if (presetL.kh47 > 0) addNeed(availIds.has('skybolt') && !availIds.has('kh47') ? 'skybolt' : 'kh47', presetL.kh47);
  if (presetL.ashm > 0) addNeed('ashm', presetL.ashm);
  if (hasDropTank) addNeed('droptank', 2);

  // 내부창/특수창 우선 배치 -> 대칭·정확 매칭
  const orderedStations = schema.stations.slice().sort((s1, s2) => {
    const zRank = (z) => (z === 'special' ? 0 : z === 'internal' ? 1 : 2);
    const dz = zRank(s1.zone) - zRank(s2.zone);
    if (dz !== 0) return dz;
    return Math.abs(s1.arm) - Math.abs(s2.arm);
  });

  const used = new Set();
  for (const st of orderedStations) {
    if (st.locked) { used.add(st.id); continue; }
    if (st.requiredChoice) {
      const matchOpt = st.options.find((o) => (need[o.wpnId] || 0) > 0) || st.options[0];
      selMap[st.id] = matchOpt.key;
      if (need[matchOpt.wpnId]) need[matchOpt.wpnId] = Math.max(0, need[matchOpt.wpnId] - matchOpt.qty);
      used.add(st.id);
    }
  }

  // [1단계: 정확 매칭 백트래킹 솔버] — 프리셋 수량과 단 1발 오차 없이 정확히 일치하는 대칭 조합 탐색
  const freeStations = orderedStations.filter((st) => !used.has(st.id));
  const neededKeys = Object.keys(need).filter((k) => (need[k] || 0) > 0);
  if (neededKeys.length > 0 && freeStations.length > 0) {
    const needSet = new Set(neededKeys);
    // 스테이션별 후보 옵션 축약 (필요한 무장 중 qty <= need[wpnId]인 옵션 + empty)
    const stCands = freeStations.map((st) => {
      const cands = [];
      const seenKey = new Set();
      for (const o of st.options) {
        if (o.wpnId === 'empty') {
          if (!seenKey.has('empty')) { seenKey.add('empty'); cands.push(o); }
        } else if (needSet.has(o.wpnId) && o.qty <= need[o.wpnId]) {
          if (!seenKey.has(o.key)) { seenKey.add(o.key); cands.push(o); }
        }
      }
      // 대용량 옵션 우선, empty는 맨 뒤
      cands.sort((a1, a2) => {
        if (a1.wpnId === 'empty') return 1;
        if (a2.wpnId === 'empty') return -1;
        return a2.qty - a1.qty;
      });
      return cands;
    });
    // 각 인덱스 이후 각 무장의 최대 공급 가능량 프리컴퓨트(강력 가지치기)
    const nSt = freeStations.length;
    const suffixMax = Array.from({ length: nSt + 1 }, () => ({}));
    for (let i = nSt - 1; i >= 0; i--) {
      const prev = suffixMax[i + 1];
      const cur = Object.assign({}, prev);
      const localMax = {};
      for (const o of stCands[i]) {
        if (o.wpnId === 'empty') continue;
        localMax[o.wpnId] = Math.max(localMax[o.wpnId] || 0, o.qty);
      }
      for (const k of Object.keys(localMax)) cur[k] = (cur[k] || 0) + localMax[k];
      suffixMax[i] = cur;
    }
    const remMap = Object.assign({}, need);
    const chosen = new Array(nSt);
    let nodes = 0;
    const MAX_NODES = 18000;
    const canSatisfyAll = neededKeys.every((k) => (suffixMax[0][k] || 0) >= remMap[k]);
    let solved = false;
    if (canSatisfyAll) {
      const dfs = (idx) => {
        if (nodes++ > MAX_NODES) return false;
        let allZero = true;
        for (let ki = 0; ki < neededKeys.length; ki++) {
          const k = neededKeys[ki];
          const r = remMap[k];
          if (r > 0) {
            allZero = false;
            if ((suffixMax[idx][k] || 0) < r) return false;
          }
        }
        if (allZero) {
          for (let j = idx; j < nSt; j++) chosen[j] = 'empty';
          return true;
        }
        if (idx >= nSt) return false;
        const cands = stCands[idx];
        for (let ci = 0; ci < cands.length; ci++) {
          const o = cands[ci];
          if (o.wpnId === 'empty') {
            chosen[idx] = o.key;
            if (dfs(idx + 1)) return true;
          } else if (remMap[o.wpnId] >= o.qty) {
            remMap[o.wpnId] -= o.qty;
            chosen[idx] = o.key;
            if (dfs(idx + 1)) return true;
            remMap[o.wpnId] += o.qty;
          }
        }
        return false;
      };
      solved = dfs(0);
    }
    if (solved) {
      for (let i = 0; i < nSt; i++) {
        selMap[freeStations[i].id] = chosen[i] || 'empty';
      }
      return selMap;
    }
  }

  // [2단계: 폴백 그리디 배치] — 정확 해가 없을 경우 최대 근접 배치
  const baseOrder = [
    'dual_eml', 'admm', 'bmlu', 'tls_pod', 'tls_raven', 'mpbm', 'x40tls', 'raven_plsl', 'uav45', 'gunPod',
    'skybolt', 'kh47', 'taurus', 'cheonryong', 'scalp', 'jassm', 'lrasm', 'kh69', 'kh59', 'ashm',
    'b61_13', 't12', 'fab5000', 'mw1', 'bk90', 'umpk1500', 'fab1500', 'fab500', 'fab250', 'type500', 'type250', 'gbu27', 'gbu31', 'jsow', 'cbu105', 'pbk500u', 'cbu87', 'cbu58', 'rbk500', 'rbk500ao', 'bl755', 'mk84', 'mk83',
    'slamer', 'kd88', 'kh29', 'aargm', 'kh31p', 'agm45', 'martel', 'kh25mp', 'brimstone', 'kh25mr', 'cm400akg', 'hellfire', 'akd10', 'ataka', 'apkws', 'kab500', 'walleye', 'agm12', 'as30', 'kh23', 'agm',
    'vikhr', 's25ofm', 's13', 'zuni', 'sneb68', 's24b', 'type90', 's8kom', 's5', 'hydra70',
    'kggb', 'gbu32', 'aasm', 'umpk500', 'ls6', 'spear3', 'sdb',
    'qaam', 'iris_t', 'pl10', 'pl5e', 'mica_ir', 'magic2', 'magic1', 'r73', 'r74', 'r60m', 'aim9d', 'aim9m', 'aim9', 'stinger', 'igla_s', 'ty90',
    'r37', 'meteor_s3', 'r27er', 'r3r', 'aim9c', 'super530d', 'r530', 'pl11', 'aim7', 'r27et', 'aim54', 'aim174', 'aim260', 'darkfire', 'pl17', 'meteor', 'pl15', 'pl12', 'mica_em', 'r77_1', 'r77m', 'aim120',
    'droptank',
  ];

  const pendingWpns = baseOrder.filter((wId) => (need[wId] || 0) > 0);
  while (pendingWpns.length > 0) {
    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < pendingWpns.length; i++) {
      const wId = pendingWpns[i];
      const rem = need[wId] || 0;
      const availSts = schema.stations.filter((st) => !used.has(st.id) && st.options.some((o) => o.wpnId === wId));
      const maxCap = availSts.reduce((acc, st) => acc + Math.max(0, ...st.options.filter((o) => o.wpnId === wId).map((o) => o.qty)), 0);
      const slack = maxCap - rem;
      const score = slack * 100 + availSts.length * 5 + i * 0.01;
      if (score < bestScore) { bestScore = score; bestIdx = i; }
    }
    const wId = pendingWpns.splice(bestIdx, 1)[0];
    let rem = need[wId] || 0;
    if (rem <= 0) continue;

    const otherNeeded = new Set(pendingWpns.filter((ow) => (need[ow] || 0) > 0));
    const candidates = schema.stations.filter((st) => !used.has(st.id) && st.options.some((o) => o.wpnId === wId));
    const preferOuter = ['aim9', 'aim9m', 'aim9d', 'magic1', 'iris_t', 'r73', 'r74', 'r60m', 'mica_ir', 'magic2', 'pl10', 'pl5e', 'stinger', 'igla_s', 'ty90'].includes(wId);
    candidates.sort((s1, s2) => {
      const z1 = s1.zone === 'internal' ? 0 : 1;
      const z2 = s2.zone === 'internal' ? 0 : 1;
      if (z1 !== z2) return z1 - z2;
      const c1 = s1.options.filter((o) => otherNeeded.has(o.wpnId)).length;
      const c2 = s2.options.filter((o) => otherNeeded.has(o.wpnId)).length;
      if (c1 !== c2) return c1 - c2;
      const da = Math.abs(s1.arm) - Math.abs(s2.arm);
      return preferOuter ? -da : da;
    });
    for (const st of candidates) {
      if (rem <= 0) break;
      const matchingOpts = st.options.filter((o) => o.wpnId === wId).sort((o1, o2) => o2.qty - o1.qty);
      const exactOrUnder = matchingOpts.find((o) => o.qty <= rem) || matchingOpts[matchingOpts.length - 1];
      if (!exactOrUnder) continue;
      selMap[st.id] = exactOrUnder.key;
      rem = Math.max(0, rem - exactOrUnder.qty);
      used.add(st.id);
    }
    need[wId] = rem;
  }

  return selMap;
}

function compilePylonLoadout(ac, selections, mission) {
  const a = typeof ac === 'string' ? AIRCRAFT[ac] : ac;
  const schema = getPylonSchema(a, mission);
  const L = {
    aim9: 0, aim120: 0, aim7: 0,
    bombs: 0, bomb: null, bombArms: [],
    sdb: 0, gbu27: 0, gbu31: 0, gbu32: 0, aasm: 0, umpk500: 0, umpk1500: 0, ls6: 0, kggb: 0, jsow: 0, spear3: 0, b61_13: 0,
    rockets: 0, rocketKind: null,
    vikhr: 0, agm: 0, agmKind: null, kh29: 0, slamer: 0, kh31p: 0, aargm: 0,
    kh59: 0, kh69: 0, scalp: 0, jassm: 0, lrasm: 0, cheonryong: 0, taurus: 0,
    kh47: 0, ashm: 0,
    admm: 0, bmlu: 0, mpbm: 0, uav45: 0, uavType: null,
    torpedo: 0, asroc: 0,
    gunPod: (a.key === 'f35c' || a.key === 'f35b' || a.key === 'f35b_eur' || a.key === 'f35b_jp') ? false : undefined,
    hasRailgun: false, railgunSpec: null, hasTls: false,
    hasIepws: a.key === 'adfx02' ? false : undefined,
    externalStrike: false, ac130: false,
    _isCustomPylon: true,
  };

  if (a.key === 'ac130') {
    L.ac130 = true; L.c105 = 50; L.c40 = 1200; L.gun = 2500; L.cm = 150;
  }

  const pylonItems = [];
  const variantAmmo = { bomb: {}, glide: {}, cruise: {}, arm: {}, agm: {}, ir: {}, arh: {}, bvr: {} };
  let dropTankCount = 0;
  let externalStoreCount = 0;
  let externalRcsPenalty = 0;
  let totalLb = 0;
  let netMomentLb = 0;
  let totalCdA = 0;

  const sanRes = sanitizePylonSelections(a, selections, mission, schema);
  const effSelections = sanRes.selections;
  for (const st of schema.stations) {
    const optIdx = resolvePylonOptIdx(st, effSelections ? effSelections[st.id] : undefined);
    let opt = st.options[optIdx] || st.options[0];
    if (st.requiredChoice && (!opt || opt.wpnId === 'empty')) {
      opt = st.options.find((o) => o.wpnId !== 'empty') || st.options[0];
    }
    if (!opt || opt.wpnId === 'empty' || opt.qty <= 0) continue;

    const meta = getPylonOptMeta(a, opt.wpnId, opt.qty);
    const isExt = st.zone === 'external';
    const effArm = st.zone === 'internal' ? Math.sign(st.arm || 0) * Math.min(Math.abs(st.arm || 0), 0.18) : st.arm;
    const effCdA = isExt ? meta.cdA : 0;

    totalLb += meta.totalLb;
    netMomentLb += meta.totalLb * effArm;
    totalCdA += effCdA;
    if (isExt) {
      externalStoreCount++;
      externalRcsPenalty += meta.rcsPen;
    }

    pylonItems.push({
      stationId: st.id,
      wpnId: opt.wpnId,
      resolvedKey: meta.resolvedKey || opt.wpnId,
      cat: meta.cat,
      qty: opt.qty,
      maxQty: opt.qty,
      arm: effArm,
      zone: st.zone,
      unitLb: meta.unitLb,
      unitCdA: opt.qty > 0 ? (effCdA / opt.qty) : 0,
      unitRcsPen: isExt && opt.qty > 0 ? (meta.rcsPen / opt.qty) : 0,
    });

    switch (meta.cat) {
      case 'droptank':
        dropTankCount += opt.qty;
        break;
      case 'gunPod':
        L.gunPod = true;
        break;
      case 'ir':
        L.aim9 += opt.qty;
        if (!L.aim9Type && (opt.wpnId !== 'aim9' || meta.resolvedKey !== 'aim9')) L.aim9Type = meta.resolvedKey !== 'aim9' && WPN[meta.resolvedKey] ? meta.resolvedKey : opt.wpnId;
        variantAmmo.ir[meta.resolvedKey] = (variantAmmo.ir[meta.resolvedKey] || 0) + opt.qty;
        break;
      case 'arh':
        L.aim120 += opt.qty;
        if (!L.aim120Type) {
          if (meta.resolvedKey && meta.resolvedKey !== 'aim120' && WPN[meta.resolvedKey]) L.aim120Type = meta.resolvedKey;
          else if (opt.wpnId !== 'aim120') L.aim120Type = opt.wpnId;
        }
        variantAmmo.arh[meta.resolvedKey] = (variantAmmo.arh[meta.resolvedKey] || 0) + opt.qty;
        break;
      case 'bvr':
        L.aim7 += opt.qty;
        if (!L.aim7Type && (opt.wpnId !== 'aim7' || meta.resolvedKey !== 'aim7')) L.aim7Type = meta.resolvedKey;
        variantAmmo.bvr[meta.resolvedKey] = (variantAmmo.bvr[meta.resolvedKey] || 0) + opt.qty;
        break;
      case 'bomb':
        L.bombs += opt.qty;
        if (!L.bomb) L.bomb = opt.wpnId;
        for (let bi = 0; bi < opt.qty; bi++) L.bombArms.push(Math.abs(effArm));
        variantAmmo.bomb[opt.wpnId] = (variantAmmo.bomb[opt.wpnId] || 0) + opt.qty;
        break;
      case 'glide':
        L[opt.wpnId] = (L[opt.wpnId] || 0) + opt.qty;
        variantAmmo.glide[opt.wpnId] = (variantAmmo.glide[opt.wpnId] || 0) + opt.qty;
        break;
      case 'rocket':
        L.rockets += opt.qty;
        L.rocketKind = opt.wpnId;
        break;
      case 'agm':
        L.agm += opt.qty;
        variantAmmo.agm.agm = (variantAmmo.agm.agm || 0) + opt.qty;
        break;
      case 'agm_var':
        L.agm += opt.qty;
        L.agmKind = opt.wpnId;
        variantAmmo.agm[opt.wpnId] = (variantAmmo.agm[opt.wpnId] || 0) + opt.qty;
        break;
      case 'kab500':
        L.agm += opt.qty;
        L.agmKind = 'kab500';
        variantAmmo.agm.kab500 = (variantAmmo.agm.kab500 || 0) + opt.qty;
        break;
      case 'kh29':
        L.kh29 += opt.qty;
        break;
      case 'slamer':
        L.slamer += opt.qty;
        if (opt.wpnId === 'kd88') L.hasKd88 = true;
        break;
      case 'vikhr':
        L.vikhr += opt.qty;
        break;
      case 'arm':
        L[opt.wpnId] = (L[opt.wpnId] || 0) + opt.qty;
        variantAmmo.arm[opt.wpnId] = (variantAmmo.arm[opt.wpnId] || 0) + opt.qty;
        break;
      case 'arm_var':
        L.kh31p += opt.qty;
        L.armKind = opt.wpnId;
        variantAmmo.arm[opt.wpnId] = (variantAmmo.arm[opt.wpnId] || 0) + opt.qty;
        break;
      case 'kh59':
        L.kh59 += opt.qty;
        break;
      case 'cruise':
        if (opt.wpnId === 'kh101') {
          L.kh69 = (L.kh69 || 0) + opt.qty;
          L.hasKh101 = true;
        } else {
          L[opt.wpnId] = (L[opt.wpnId] || 0) + opt.qty;
        }
        variantAmmo.cruise[opt.wpnId] = (variantAmmo.cruise[opt.wpnId] || 0) + opt.qty;
        break;
      case 'kh47':
        L.kh47 += opt.qty;
        if (opt.wpnId === 'yj21') L.hasYj21 = true;
        if (opt.wpnId === 'skybolt') L.hasSkybolt = true;
        break;
      case 'ashm':
        L.ashm += opt.qty;
        break;
      case 'admm':
        L.admm += opt.qty;
        break;
      case 'dual_eml':
        L.hasRailgun = true;
        if (typeof CFA44_EML_SPEC !== 'undefined') L.railgunSpec = CFA44_EML_SPEC;
        break;
      case 'railgun_fixed':
        L.hasRailgun = true;
        if (a.key === 'x02s' && typeof X02S_EML_SPEC !== 'undefined') L.railgunSpec = X02S_EML_SPEC;
        else if (a.key === 'pwmk1' && typeof PW_EML_SPEC !== 'undefined') L.railgunSpec = PW_EML_SPEC;
        break;
      case 'bmlu':
        L.bmlu += opt.qty;
        break;
      case 'mpbm':
        L.mpbm += opt.qty;
        break;
      case 'tls_pod':
        L.hasTls = true;
        L.hasIepws = true;
        break;
      case 'tls_raven':
        L.hasTls = true;
        break;
      case 'helios_core':
        L.hasHeliosCore = true;
        break;
      case 'rail_special':
        L.hasRailgun = true;
        if (typeof XFA_RAIL_SPECIALS !== 'undefined' && XFA_RAIL_SPECIALS[opt.wpnId]) L.railgunSpec = XFA_RAIL_SPECIALS[opt.wpnId];
        break;
      case 'std_eml':
        break;   // 기체 고정 무장 (AIRCRAFT.xfa27rail.stdEml)
      case 'fa36_sp':
        break;   // 기체 고정 무장 (AIRCRAFT.fa36.fa36Specials: HPAA / SOD)
      case 'lswm_sp':
        break;   // 기체 고정 무장 (AIRCRAFT.xfa33b.xfa33Lswm: LSWM 2발)
      case 'ea36_iews':
      case 'ea36_4aam':
        break;   // 기체 고정 장비 (AIRCRAFT.ea36.ea36Specials: IEWS / 4AAM — 탄은 P.ea36Sp.aam4)
      case 'hpm_sp':
        break;   // 기체 고정 장비 (AIRCRAFT.xfa33a.xfa33Hpm: HPM)
      case 'uav45':
        L.uav45 += opt.qty;
        break;
      case 'x40tls':
        L.uav45 += opt.qty;
        L.uavType = 'x40tls';
        break;
      case 'raven_plsl':
        L.uav45 += opt.qty;
        L.uavType = 'raven_plsl';
        break;
      case 'torpedo':
        L.torpedo += opt.qty;
        break;
      case 'asroc':
        L.asroc += opt.qty;
        break;
      default:
        break;
    }
  }

  // 스텔스 기체 외부 무장(Beast Mode) 동적 RCS 계산
  const baseStealth = a.stealthLock || 0;
  let dynStealthLock = baseStealth;
  if (baseStealth > 0 && externalStoreCount > 0) {
    L.externalStrike = true;
    const capPen = a.externalStealthPenalty || Math.max(12000, baseStealth * 2.2);
    dynStealthLock = baseStealth + Math.min(capPen, externalRcsPenalty);
  }

  L._pylonMeta = {
    acKey: a.key,
    mission: Number(mission || 1),
    selections: Object.assign({}, selections || {}),
    pylonItems,
    variantAmmo,
    dropTankCount,
    extFuelMax: dropTankCount * PYLON_DROP_TANK_FUEL_LB,
    externalStoreCount,
    externalRcsPenalty: baseStealth > 0 ? Math.max(0, dynStealthLock - baseStealth) : 0,
    dynStealthLock,
    totalLb,
    netMomentLb,
    totalCdA,
  };
  return L;
}

function customPylonSummary(ac, L) {
  if (!L) return 'EMPTY';
  const base = typeof loadoutLabel === 'function' ? loadoutLabel(L, ac) : '';
  const dtCnt = (L._pylonMeta && L._pylonMeta.dropTankCount) || 0;
  const dtStr = dtCnt > 0 ? ` + ⛽드롭탱크 x${dtCnt}` : '';
  return (base || '기총 전용 · 경량') + dtStr;
}

function stripOuterParentheses(str) {
  if (typeof str !== 'string') return str;
  const saved = [];
  let s = str.replace(/「[^」]*」/g, (m) => {
    saved.push(m);
    return `__CB_${saved.length - 1}__`;
  });
  let prev;
  do {
    prev = s;
    s = s.replace(/[ \t]*\([^()]*\)/g, '');
  } while (s !== prev);
  s = s.replace(/__CB_(\d+)__/g, (_, i) => saved[+i]);
  return s.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([,.;!?])/g, '$1').trim();
}

(function sanitizeAllDescriptionsKeepCornerBrackets() {
  const clean = stripOuterParentheses;

  if (typeof AIRCRAFT !== 'undefined') {
    for (const k in AIRCRAFT) {
      const a = AIRCRAFT[k];
      if (!a) continue;
      if (a.desc) a.desc = clean(a.desc);
      if (a.special) a.special = clean(a.special);
      if (a.turret && a.turret.fullName) a.turret.fullName = clean(a.turret.fullName);
    }
  }

  if (typeof AC_FLAVOR !== 'undefined') {
    for (const k in AC_FLAVOR) {
      if (Array.isArray(AC_FLAVOR[k])) {
        AC_FLAVOR[k] = AC_FLAVOR[k].map(clean);
      }
    }
  }

  if (typeof WPN_FLAVOR !== 'undefined') {
    for (const k in WPN_FLAVOR) {
      const wf = WPN_FLAVOR[k];
      if (!wf) continue;
      if (wf.title) wf.title = clean(wf.title);
      if (wf.sub) wf.sub = clean(wf.sub);
      if (Array.isArray(wf.lines)) wf.lines = wf.lines.map(clean);
    }
  }

  if (typeof ENEMY_ENCYCLOPEDIA !== 'undefined') {
    for (const mKey in ENEMY_ENCYCLOPEDIA) {
      const arr = ENEMY_ENCYCLOPEDIA[mKey];
      if (!Array.isArray(arr)) continue;
      for (const entry of arr) {
        if (!entry) continue;
        if (entry.name) entry.name = clean(entry.name);
        if (entry.unit) entry.unit = clean(entry.unit);
        if (entry.role) entry.role = clean(entry.role);
        if (entry.specs) entry.specs = clean(entry.specs);
        if (Array.isArray(entry.lines)) entry.lines = entry.lines.map(clean);
        if (Array.isArray(entry.weapons)) {
          for (const w of entry.weapons) {
            if (!w) continue;
            if (w.label) w.label = clean(w.label);
            if (w.sub) w.sub = clean(w.sub);
            if (Array.isArray(w.lines)) w.lines = w.lines.map(clean);
          }
        }
      }
    }
  }

  if (typeof TRAINING_COURSES !== 'undefined' && Array.isArray(TRAINING_COURSES)) {
    for (const c of TRAINING_COURSES) {
      if (!c) continue;
      if (c.title) c.title = clean(c.title);
      if (c.sub) c.sub = clean(c.sub);
      if (c.brief) c.brief = clean(c.brief);
      if (Array.isArray(c.steps)) {
        for (const st of c.steps) {
          if (!st) continue;
          if (st.title) st.title = clean(st.title);
          if (st.desc) st.desc = clean(st.desc);
          if (st.tip) st.tip = clean(st.tip);
          if (st.guideText) st.guideText = clean(st.guideText);
        }
      }
    }
  }

  if (typeof TUTORIAL_DEFS !== 'undefined') {
    for (const k in TUTORIAL_DEFS) {
      const td = TUTORIAL_DEFS[k];
      if (!td) continue;
      if (td.title) td.title = clean(td.title);
      if (td.sub) td.sub = clean(td.sub);
      if (Array.isArray(td.steps)) {
        for (const st of td.steps) {
          if (!st) continue;
          if (st.title) st.title = clean(st.title);
          if (st.text) st.text = clean(st.text);
          if (st.desc) st.desc = clean(st.desc);
        }
      }
    }
  }

  if (typeof DIFFICULTIES !== 'undefined') {
    for (const k in DIFFICULTIES) {
      const d = DIFFICULTIES[k];
      if (d && d.desc) d.desc = clean(d.desc);
    }
  }

  if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
    for (const k in THROTTLE_AIRBRAKE_PROFILE) {
      const p = THROTTLE_AIRBRAKE_PROFILE[k];
      if (p && p.desc) p.desc = clean(p.desc);
    }
  }

  if (typeof GUN_BALLISTICS_SPEC !== 'undefined') {
    for (const k in GUN_BALLISTICS_SPEC) {
      const g = GUN_BALLISTICS_SPEC[k];
      if (g && g.desc) g.desc = clean(g.desc);
    }
  }

  if (typeof SPEED_AGILITY_PROFILE !== 'undefined') {
    for (const k in SPEED_AGILITY_PROFILE) {
      const s = SPEED_AGILITY_PROFILE[k];
      if (s && s.label) s.label = clean(s.label);
    }
  }

  if (typeof SP_CAMPAIGN_PROLOGUE !== 'undefined' && Array.isArray(SP_CAMPAIGN_PROLOGUE)) {
    for (const para of SP_CAMPAIGN_PROLOGUE) {
      if (Array.isArray(para)) {
        for (let i = 0; i < para.length; i++) {
          if (typeof para[i] === 'string') para[i] = clean(para[i]);
        }
      }
    }
  }

  if (typeof SP_MISSION_META !== 'undefined') {
    for (const k in SP_MISSION_META) {
      const m = SP_MISSION_META[k];
      if (!m) continue;
      if (m.title) m.title = clean(m.title);
      if (m.sub) m.sub = clean(m.sub);
      if (m.desc) m.desc = clean(m.desc);
      if (m.brief) m.brief = clean(m.brief);
    }
  }

  if (typeof TU22_TURRET_SPEC !== 'undefined' && TU22_TURRET_SPEC && TU22_TURRET_SPEC.fullName) {
    TU22_TURRET_SPEC.fullName = clean(TU22_TURRET_SPEC.fullName);
  }

  if (typeof DROP_TANK_SPEC !== 'undefined' && DROP_TANK_SPEC && DROP_TANK_SPEC.name) {
    DROP_TANK_SPEC.name = clean(DROP_TANK_SPEC.name);
  }

  if (typeof AC130_WEAPONS_SPEC !== 'undefined') {
    for (const k in AC130_WEAPONS_SPEC) {
      const w = AC130_WEAPONS_SPEC[k];
      if (!w) continue;
      if (w.name) w.name = clean(w.name);
      if (w.desc) w.desc = clean(w.desc);
    }
  }
})();

const RADAR_PROFILE = {
  // 구형 기계식 PD 레이더 (넓은 제로-도플러 노치 게이트: 34~46 m/s)
  su24:      { gen: 'MECH', radar: 'Orion-A',       notchGateMs: 46, notchBlockT: 2.8 },
  tu22:      { gen: 'MECH', radar: 'PN-AD Leninets',notchGateMs: 44, notchBlockT: 2.8 },
  b1b:       { gen: 'MECH', radar: 'AN/APQ-164',    notchGateMs: 42, notchBlockT: 2.6 },
  su27:      { gen: 'MECH', radar: 'N001 Mech',     notchGateMs: 40, notchBlockT: 2.6 },
  '27':      { gen: 'MECH', radar: 'N001 Mech',     notchGateMs: 40, notchBlockT: 2.6 },
  su33:      { gen: 'MECH', radar: 'N001K',         notchGateMs: 38, notchBlockT: 2.5 },
  '33':      { gen: 'MECH', radar: 'N001K',         notchGateMs: 38, notchBlockT: 2.5 },
  f16:       { gen: 'MECH', radar: 'AN/APG-68',     notchGateMs: 36, notchBlockT: 2.4 },
  '16':      { gen: 'MECH', radar: 'AN/APG-68',     notchGateMs: 36, notchBlockT: 2.4 },
  mig29smt:  { gen: 'MECH', radar: 'Zhuk-ME',       notchGateMs: 35, notchBlockT: 2.4 },
  f15:       { gen: 'MECH', radar: 'AN/APG-63(V)1', notchGateMs: 32, notchBlockT: 2.2 },
  '15':      { gen: 'MECH', radar: 'AN/APG-70',     notchGateMs: 32, notchBlockT: 2.2 },
  // PESA 위상배열 PD 레이더 (중간 노치 게이트: 22~28 m/s)
  su34:      { gen: 'PESA', radar: 'V004 Sh-141',   notchGateMs: 28, notchBlockT: 2.0 },
  '34':      { gen: 'PESA', radar: 'V004 Sh-141',   notchGateMs: 28, notchBlockT: 2.0 },
  mig31:     { gen: 'PESA', radar: 'Zaslon-M',      notchGateMs: 24, notchBlockT: 1.9 },
  mig31k:    { gen: 'PESA', radar: 'Zaslon-M',      notchGateMs: 24, notchBlockT: 1.9 },
  '31':      { gen: 'PESA', radar: 'Zaslon-M',      notchGateMs: 24, notchBlockT: 1.9 },
  su35:      { gen: 'PESA', radar: 'Irbis-E',       notchGateMs: 22, notchBlockT: 1.8 },
  '35':      { gen: 'PESA', radar: 'Irbis-E',       notchGateMs: 22, notchBlockT: 1.8 },
  // 현대 AESA 능동전자주사 레이더 (좁은 고정밀 도플러 게이트: 11~17 m/s)
  f16v:      { gen: 'AESA', radar: 'AN/APG-83',     notchGateMs: 17, notchBlockT: 1.5 },
  f18:       { gen: 'AESA', radar: 'AN/APG-79',     notchGateMs: 16, notchBlockT: 1.5 },
  f18c:      { gen: 'MECH', radar: 'AN/APG-73',     notchGateMs: 32, notchBlockT: 2.2 },
  '18':      { gen: 'AESA', radar: 'AN/APG-79',     notchGateMs: 16, notchBlockT: 1.5 },
  ea18g:     { gen: 'AESA', radar: 'AN/APG-79',     notchGateMs: 16, notchBlockT: 1.5 },
  rafale:    { gen: 'AESA', radar: 'RBE2-AA',       notchGateMs: 16, notchBlockT: 1.5 },
  kf21:      { gen: 'AESA', radar: 'Hanwha AESA',   notchGateMs: 16, notchBlockT: 1.5 },
  kf21_b2:   { gen: 'AESA', radar: 'Hanwha AESA',   notchGateMs: 16, notchBlockT: 1.5 },
  ef2000:    { gen: 'AESA', radar: 'CAPTOR-E',      notchGateMs: 15, notchBlockT: 1.4 },
  f15ex:     { gen: 'AESA', radar: 'AN/APG-82',     notchGateMs: 14, notchBlockT: 1.4 },
  j20:       { gen: 'AESA', radar: 'Type 1475 AESA',notchGateMs: 14, notchBlockT: 1.4 },
  rafale_f5: { gen: 'AESA', radar: 'RBE2-XG',       notchGateMs: 13, notchBlockT: 1.3 },
  kf21_b3:   { gen: 'AESA', radar: 'Hanwha AESA+',  notchGateMs: 13, notchBlockT: 1.3 },
  f35c:      { gen: 'AESA', radar: 'AN/APG-81',     notchGateMs: 13, notchBlockT: 1.3 },
  f35b:      { gen: 'AESA', radar: 'AN/APG-81',     notchGateMs: 13, notchBlockT: 1.3 },
  f35c_nuke: { gen: 'AESA', radar: 'AN/APG-81',     notchGateMs: 13, notchBlockT: 1.3 },
  su57:      { gen: 'AESA', radar: 'N036 Byelka',   notchGateMs: 13, notchBlockT: 1.3 },
  '57':      { gen: 'AESA', radar: 'N036 Byelka',   notchGateMs: 13, notchBlockT: 1.3 },
  f22:       { gen: 'AESA', radar: 'AN/APG-77',     notchGateMs: 11, notchBlockT: 1.2 },
  '22':      { gen: 'AESA', radar: 'AN/APG-77',     notchGateMs: 11, notchBlockT: 1.2 },
  // 가상 최첨단 기체 (초협대역 코히어런트 도플러 게이트: 8~10 m/s)
  adfx02:    { gen: 'AESA', radar: 'MORGAN AESA',   notchGateMs: 10, notchBlockT: 1.1 },
  cfa44:     { gen: 'AESA', radar: 'NOSFERATU AESA',notchGateMs: 10, notchBlockT: 1.1 },
  pwmk1:     { gen: 'AESA', radar: 'CORDIUM AESA',  notchGateMs: 9,  notchBlockT: 1.0 },
  x40:       { gen: 'AESA', radar: 'NIGHTMARE AESA',notchGateMs: 8,  notchBlockT: 1.0 },
  'X40':     { gen: 'AESA', radar: 'NIGHTMARE AESA',notchGateMs: 8,  notchBlockT: 1.0 },
  // 비레이더/지상공격 전용기
  a10:       { gen: 'NONE', radar: 'NONE',          notchGateMs: 45, notchBlockT: 2.8 },
  ac130:     { gen: 'NONE', radar: 'NONE',          notchGateMs: 45, notchBlockT: 2.8 },
  su25sm3:   { gen: 'NONE', radar: 'NONE',          notchGateMs: 45, notchBlockT: 2.8 },
};

function getRadarProfile(acOrKey) {
  if (!acOrKey) return RADAR_PROFILE.f16;
  const raw = typeof acOrKey === 'string'
    ? acOrKey
    : (acOrKey.key || acOrKey.ace || acOrKey.acKey || acOrKey.model || acOrKey.code || 'f16');
  if (RADAR_PROFILE[raw]) return RADAR_PROFILE[raw];
  const low = String(raw).toLowerCase();
  return RADAR_PROFILE[low] || RADAR_PROFILE.f16;
}

// 변형기·파생형은 원형기의 항공역학 군을 따른다. 미등록이면 아음속 공격기 프로파일이 적용되어 초음속 비행이 막힌다 (IMPLEMENTATION_SPEC §4.3).
// f15smtd·f16xl은 실기 고증으로 항력을 별도 조정한 기체라 제외한다.
const WAVE_DRAG_FAMILY = {
  f15e: 'f15', f15j: 'f15', f15jsi: 'f15',
  su30sm2: 'su27', j16d: 'j16',
  j15: 'su33', j15t: 'su33', j15dt: 'su33', mig29kr: 'mig29smt',
  rafale_m: 'rafale',
  f35a: 'f35c', f35a_eur: 'f35c', f35a_jp: 'f35c', f35a_rok: 'f35c', f35b_eur: 'f35b', f35b_jp: 'f35b',
  su24mp: 'su24',
  mig21: 'f16', // 얇은 델타익 MiG-21bis: 파생 폴백(F-35C급 0.056/0.024)이 과해 최고속도가 M1.74에 그침 → F-16 군(0.044/0.018)으로 공개 M2.05 근접
  ea36: 'fa36', xfa33a: 'xfa33b', // 배틀패스 파생형: 원형과 같은 비행 제원 (§2.2) → 같은 조파항력 군
  xfv12a: 'f16', // 얇은 탠덤 날개 XFV-12A: 폴백(0.056)에서는 11km M1.74 → F-16 군 + cd0 0.0185로 하드 리미터 없이 M2.0 (거버너 2.05는 그 위)
};
function getWaveDragProfile(acOrKey) {
  const k0 = String(typeof acOrKey === 'string' ? acOrKey : ((acOrKey && acOrKey.key) || 'f16')).toLowerCase();
  const k = WAVE_DRAG_FAMILY[k0] || k0;
  const ac = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k0]) || (typeof acOrKey === 'object' ? acOrKey : null);
  if (k === 'x40' || k === 'pwmk1' || k === 'adfx02' || k === 'cfa44') return { peak: 0.014, supFloor: 0.006, center: 1.04, width: 0.11 };
  if (k === 'f22' || k === 'su57' || k === 'j20' || k === 'ef2000' || k === 'kf21_b3' || (ac && ac.supercruise)) return { peak: 0.017, supFloor: 0.008, center: 1.03, width: 0.11 };
  if (k === 'mig31' || k === 'mig31k' || k === 'tu22' || k === 'tu160m2' || k === 'b1b' || k === 'sr71a' || k === 'yf12a' || k === 'xb70a' || k === 'mig25rb' || k === 'xfa33b') return { peak: 0.028, supFloor: 0.012, center: 1.03, width: 0.12 };
  if (k === 'f15' || k === 'f15ex' || k === 'f15k' || k === 'f15k_upg' || k === 'f16' || k === 'f16v' || k === 'kf16u' || k === 'kf5e' || k === 'j10a' || k === 'j10c' || k === 'j16' || k === 'rafale' || k === 'rafale_f5' || k === 'kf21' || k === 'kf21_b2' || k === 'su27' || k === 'su33' || k === 'su35' || k === 'mig29smt') {
    return { peak: 0.044, supFloor: 0.018, center: 1.02, width: 0.12 };
  }
  if (k === 'f35c' || k === 'f35b' || k === 'f35c_nuke' || k === 'f18' || k === 'f18c' || k === 'ea18g' || k === 'fa50' || k === 'su24' || k === 'su34') {
    return { peak: 0.056, supFloor: 0.024, center: 1.02, width: 0.13 };
  }
  // 미등록 기체: 애프터버너 보유 초음속기(폭격기·1~2세대 클래식 제외)는 중간 항력 군, 그 밖(AB 없는 공격기·VTOL·아음속 폭격기)은 아음속 공격기 프로파일
  const isBomber = !!(typeof AIRCRAFT_CLASS !== 'undefined' && AIRCRAFT_CLASS[k0] && (AIRCRAFT_CLASS[k0].cat === 'BOMBER' || k0 === 'xfa33a'));
  if (ac && !ac.isHeli && !ac.isClassicJet && !ac.noAb && !isBomber && ac.wetN > ac.dryN * 1.15) {
    return { peak: 0.056, supFloor: 0.024, center: 1.02, width: 0.13 };
  }
  return { peak: 0.088, supFloor: 0.042, center: 0.98, width: 0.14 }; // 아음속 공격기 (A-10, Su-25SM3, AC-130)
}
function getHighAoaBleedMul(acOrKey) {
  const k = String(typeof acOrKey === 'string' ? acOrKey : ((acOrKey && acOrKey.key) || 'f16')).toLowerCase();
  // 지속선회 특화(낮은 고받음각 손실)
  if (k === 'f16' || k === 'f16v' || k === 'kf16u' || k === 'kf5e' || k === 'fa50' || k === 'f15' || k === 'f15ex' || k === 'f15k' || k === 'f15k_upg' || k === 'kf21' || k === 'kf21_b2' || k === 'kf21_b3') return 0.86;
  // 5세대/가상기 스러스트-벡터링 및 통합 동체 양력
  if (k === 'f22' || k === 'su57' || k === 'x40' || k === 'pwmk1' || k === 'adfx02' || k === 'cfa44') return 0.90;
  // LERX/고받음각 기동 특화(순간 기수 지향 우수, 대신 깊은 고받음각에서 에너지 급감)
  if (k === 'f18' || k === 'f18c' || k === 'ea18g' || k === 'su27' || k === 'su33' || k === 'su35' || k === 'j16' || k === 'mig29smt' || k === 'f35c' || k === 'f35b' || k === 'f35c_nuke') return 1.18;
  // 순수 델타·카나드(강한 와류 양력 + 고받음각 급감속 특성)
  if (k === 'rafale' || k === 'rafale_f5' || k === 'ef2000' || k === 'j10a' || k === 'j10c' || k === 'j20') return 1.24;
  return 1.05;
}

function getTargetArmorCategory(T) {
  if (!T) return 'SOFT';
  const k = String(T.kind || '').toLowerCase();
  const nm = String(T.name || '').toLowerCase();
  if (k === 'ship' || T.isSubPart) return 'SHIP';
  if (k === 'sam' || k === 'radar' || nm.includes('radar') || nm.includes('sam') || nm.includes('레이더')) return 'RADAR';
  if (k === 'silo' || k === 'bunker' || k === 'fortified' || nm.includes('bunker') || nm.includes('silo') || nm.includes('벙커') || nm.includes('사일로') || T.isStonehengePart || T.isChandelierPart) return 'FORTIFIED';
  if (k === 'tank' || k === 'apc' || k === 'armor' || nm.includes('t-90') || nm.includes('전차') || nm.includes('장갑')) return 'ARMOR';
  if (T.isXanxusPart) return 'FORTIFIED';
  return 'SOFT';
}

const WEAPON_ARMOR_MATCHUP = {
  // 소구경 활공폭탄 · 정밀유도폭탄
  sdb:        { SOFT: 1.00, RADAR: 1.10, ARMOR: 1.15, FORTIFIED: 1.30, SHIP: 0.60 },
  ls6:        { SOFT: 1.05, RADAR: 1.10, ARMOR: 1.15, FORTIFIED: 1.15, SHIP: 0.65 },
  kggb:       { SOFT: 1.05, RADAR: 1.10, ARMOR: 1.10, FORTIFIED: 1.15, SHIP: 0.72 },
  aasm:       { SOFT: 1.05, RADAR: 1.10, ARMOR: 1.15, FORTIFIED: 1.15, SHIP: 0.75 },
  gbu32:      { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.10, FORTIFIED: 1.10, SHIP: 0.85 },
  gbu27:      { SOFT: 1.00, RADAR: 1.15, ARMOR: 1.20, FORTIFIED: 1.40, SHIP: 1.05 },
  gbu31:      { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.10, FORTIFIED: 1.15, SHIP: 0.95 },
  umpk500:    { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.05, FORTIFIED: 1.10, SHIP: 0.85 },
  umpk1500:   { SOFT: 1.10, RADAR: 1.05, ARMOR: 1.15, FORTIFIED: 1.15, SHIP: 1.00 },
  // 재래식 자유낙하 · 유도폭탄 · 확산탄
  mk83:       { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.05, FORTIFIED: 1.00, SHIP: 0.85 },
  mk84:       { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.10, FORTIFIED: 1.15, SHIP: 0.95 },
  fab1500:    { SOFT: 1.10, RADAR: 1.05, ARMOR: 1.15, FORTIFIED: 1.15, SHIP: 1.00 },
  fab5000:    { SOFT: 1.35, RADAR: 1.30, ARMOR: 1.40, FORTIFIED: 1.50, SHIP: 1.35 },
  gbu57:      { SOFT: 0.90, RADAR: 1.15, ARMOR: 1.50, FORTIFIED: 2.00, SHIP: 1.45 },
  // T-12 Cloudmaker: 관통 지진탄 — 강화 구조물·함정에 강하고 연질 표적은 넓은 반경으로 처리
  t12:        { SOFT: 1.10, RADAR: 1.20, ARMOR: 1.35, FORTIFIED: 1.70, SHIP: 1.35 },
  kh101:      { SOFT: 1.25, RADAR: 1.35, ARMOR: 1.30, FORTIFIED: 1.45, SHIP: 1.15 },
  yj21:       { SOFT: 0.95, RADAR: 1.20, ARMOR: 1.35, FORTIFIED: 1.30, SHIP: 1.85 },
  kab500:     { SOFT: 1.05, RADAR: 1.10, ARMOR: 1.15, FORTIFIED: 1.10, SHIP: 0.85 },
  cbu87:      { SOFT: 1.25, RADAR: 1.15, ARMOR: 1.15, FORTIFIED: 0.65, SHIP: 0.55 },
  cbu58:      { SOFT: 1.45, RADAR: 1.35, ARMOR: 0.90, FORTIFIED: 0.45, SHIP: 0.40 },
  cbu105:     { SOFT: 1.10, RADAR: 1.15, ARMOR: 1.45, FORTIFIED: 0.70, SHIP: 0.75 },
  rbk500:     { SOFT: 1.30, RADAR: 1.15, ARMOR: 1.18, FORTIFIED: 0.65, SHIP: 0.55 },
  rbk500ao:   { SOFT: 1.48, RADAR: 1.38, ARMOR: 0.92, FORTIFIED: 0.45, SHIP: 0.40 },
  pbk500u:    { SOFT: 1.10, RADAR: 1.15, ARMOR: 1.50, FORTIFIED: 0.72, SHIP: 0.78 },
  mw1:        { SOFT: 1.55, RADAR: 1.45, ARMOR: 1.35, FORTIFIED: 1.15, SHIP: 0.70 },
  // 대전차 · 전술 공대지 미사일
  vikhr:      { SOFT: 1.05, RADAR: 1.00, ARMOR: 1.55, FORTIFIED: 0.55, SHIP: 0.40 },
  hellfire:   { SOFT: 1.10, RADAR: 1.15, ARMOR: 1.60, FORTIFIED: 0.80, SHIP: 0.55 },
  akd10:      { SOFT: 1.10, RADAR: 1.15, ARMOR: 1.58, FORTIFIED: 0.78, SHIP: 0.52 },
  agm:        { SOFT: 1.00, RADAR: 1.05, ARMOR: 1.30, FORTIFIED: 0.95, SHIP: 0.85 },
  kh29:       { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.15, FORTIFIED: 1.20, SHIP: 1.05 },
  fab250:     { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.05, FORTIFIED: 0.95, SHIP: 0.80 },
  fab500:     { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.05, FORTIFIED: 1.05, SHIP: 0.90 },
  type250:    { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.05, FORTIFIED: 0.95, SHIP: 0.80 },
  type500:    { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.05, FORTIFIED: 1.05, SHIP: 0.90 },
  bk90:       { SOFT: 1.35, RADAR: 1.25, ARMOR: 1.20, FORTIFIED: 0.65, SHIP: 0.60 },
  ataka:      { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.60, FORTIFIED: 0.70, SHIP: 0.45 },
  apkws:      { SOFT: 1.25, RADAR: 1.25, ARMOR: 1.20, FORTIFIED: 0.55, SHIP: 0.45 },
  slamer:     { SOFT: 1.25, RADAR: 1.25, ARMOR: 1.20, FORTIFIED: 1.10, SHIP: 1.30 },
  // 대레이더 미사일 (ARM)
  kh31p:      { SOFT: 0.95, RADAR: 2.40, ARMOR: 0.75, FORTIFIED: 0.60, SHIP: 1.25 },
  aargm:      { SOFT: 1.00, RADAR: 2.60, ARMOR: 0.85, FORTIFIED: 0.65, SHIP: 1.35 },
  // 장거리 순항 · 극초음속 미사일
  kh59:       { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.10, FORTIFIED: 1.15, SHIP: 1.00 },
  kh69:       { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.10, FORTIFIED: 1.20, SHIP: 1.00 },
  jassm:      { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.10, FORTIFIED: 1.20, SHIP: 1.05 },
  scalp:      { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.10, FORTIFIED: 1.25, SHIP: 1.05 },
  cheonryong: { SOFT: 1.05, RADAR: 1.05, ARMOR: 1.10, FORTIFIED: 1.25, SHIP: 1.05 },
  taurus:     { SOFT: 0.55, RADAR: 0.80, ARMOR: 0.95, FORTIFIED: 1.55, SHIP: 1.35 },
  kh47:       { SOFT: 1.10, RADAR: 1.10, ARMOR: 1.15, FORTIFIED: 1.25, SHIP: 1.25 },
  skybolt:    { SOFT: 1.10, RADAR: 1.10, ARMOR: 1.15, FORTIFIED: 1.25, SHIP: 1.20 },
  // 대함 전용 미사일
  ashm:       { SOFT: 0.85, RADAR: 0.95, ARMOR: 0.85, FORTIFIED: 0.75, SHIP: 1.45 },
  lrasm:      { SOFT: 0.85, RADAR: 0.95, ARMOR: 0.85, FORTIFIED: 0.75, SHIP: 1.55 },
};

const CCRP_BOMBER_KEYS = { b1b: true, tu22: true, su24: true, su34: true, f15e: true, f15ex: true, f15k: true, f15k_upg: true, f15jsi: true, j16: true, j16d: true, h6k: true, h20: true, tornado_ecr: true, su25sm3: true };

const CCRP_SPEC = {
  qtyPresets: [1, 2, 4, 6, 8],
  spacingPresets: [60, 120, 200],
  defaultQty: 4,
  defaultSpacing: 120,
  minDropInterval: 0.12,
  maxCrossMin: 165,
  singleGateM: 38,
};

function isCcrpBomberAc(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return !!(k && CCRP_BOMBER_KEYS[k]);
}

function getWeaponMatchupMul(wpnKey, T) {
  if (!wpnKey || !T) return 1.0;
  const k = String(wpnKey).toLowerCase();
  const row = WEAPON_ARMOR_MATCHUP[k];
  if (!row) return 1.0;
  const cat = getTargetArmorCategory(T);
  let mul = row[cat] != null ? row[cat] : 1.0;
  // 대형 보스 부위(AAS/서브/잔서스/샹들리에/스톤헨지)에는 지나친 하향 보정이 걸리지 않도록 하한 0.85 보장
  const isBossPart = !!(T.isAasPart || T.isSubPart || T.isXanxusPart || T.isChandelierPart || T.isStonehengePart);
  if (isBossPart && mul < 0.85) mul = 0.85;
  return mul;
}

WPN.pl12 = {
  name: 'PL-12', seek: 'ARH', guid: 'APN',
  massKg: 199, dryMassKg: 132, propMassKg: 67, lengthM: 3.93, diaM: 0.203,
  thrustN: 24500, burn: 8.0,
  gmax: 36, turn: 28, life: 95, minMach: 0.80,
  cdSub: 0.24, cdTrans: 0.48, cdSup: 0.27, turnLoss: 0.0029,
  fov: 24, gimbal: 32, pit: 9000, lb: 439, chaffMul: 0.52,
  linkGuide: true, launchRange: 75000,
  loft: { bands: [[24000, 0], [45000, 44000 * FT_M], [Infinity, 52000 * FT_M]], lead: 9000, climbT: 4.5 },
};

AIRCRAFT.kf5e = {
  key: 'kf5e', name: 'KF-5E 제공호', desc: '한국 트리 기본 경량 제공기 / 20mm 쌍열·경쾌한 롤·AIM-9M',
  emptyLb: 9723, fuelLb: 4400,
  wetN: 10000 * LBF, dryN: 7000 * LBF,
  burnDry: (0.96 * 7000 / 3600) * 0.8, abMul: 2.6,
  S: 17.28, cd0: 0.0205, k: 0.135,
  clA: 0.076 * R2D, aStall: 19 * D2R, clMax: 1.48, maxAoA: 24 * D2R, fcsAoA: 23 * D2R,
  pr: 52 * D2R, rr: 195 * D2R, yr: 26 * D2R,
  fcsG: 7.5, structG: 10.5, hp: 92, gearH: 1.45,
  gun: 560, gunName: '2x M39A2 20mm', gunRate: 50, gunDmg: 12, rwrDeg: 3.0,
  ammoNames: { aim9: 'AIM-9M' },
  loadouts: [
    { aim120: 0, aim7: 0, aim9: 4, aim9Type: 'aim9m' },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45] },
  ],
  loadouts2: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts3: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
  loadouts4: [
    { aim120: 0, aim7: 0, aim9: 4, aim9Type: 'aim9m', bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45] },
  ],
};

AIRCRAFT.fa50 = {
  key: 'fa50', name: 'FA-50', desc: '국산 경전투·공격기 / EL/M-2032 PD·AIM-9M·KGGB·AGM-65·JDAM',
  emptyLb: 14260, fuelLb: 5800,
  wetN: 17700 * LBF, dryN: 11000 * LBF,
  burnDry: (0.82 * 11000 / 3600) * 0.8, abMul: 2.8,
  S: 23.69, cd0: 0.0205, k: 0.125,
  clA: 0.080 * R2D, aStall: 21 * D2R, clMax: 1.56, maxAoA: 27 * D2R, fcsAoA: 25 * D2R,
  pr: 56 * D2R, rr: 182 * D2R, yr: 28 * D2R,
  fcsG: 8.5, structG: 11.5, hp: 108, gearH: 1.55,
  gun: 205, gunName: 'M197 20mm', rwrDeg: 2.2,
  ammoNames: { aim9: 'AIM-9M' },
  loadouts: [
    { aim120: 0, aim7: 0, aim9: 4, aim9Type: 'aim9m' },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', agm: 4 },
  ],
  loadouts2: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', kggb: 2, agm: 4 },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', gbu32: 2, agm: 4 },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
  loadouts3: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', ashm: 2, agm: 2 },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', kggb: 4 },
  ],
  loadouts4: [
    { aim120: 0, aim7: 0, aim9: 4, aim9Type: 'aim9m', kggb: 2, agm: 2 },
  ],
};

AIRCRAFT.kf16u = {
  key: 'kf16u', name: 'KF-16U', desc: '한국 공군 AESA 개량형 / AN/APG-83 SABR·AIM-120C/D·SDB·KGGB',
  emptyLb: 18600, fuelLb: 7000,
  wetN: 30500 * LBF, dryN: 18800 * LBF,
  burnDry: (0.76 * 18800 / 3600) * 0.8, abMul: 3.0,
  S: 27.87, cd0: 0.020, k: 0.115,
  clA: 0.08 * R2D, aStall: 20 * D2R, clMax: 1.65, maxAoA: 26 * D2R, fcsAoA: 25 * D2R,
  pr: 58 * D2R, rr: 184 * D2R, yr: 30 * D2R,
  fcsG: 9.5, structG: 12.5, hp: 118, gearH: 1.6,
  gun: 511, gunName: 'M61A1', rwrDeg: 1.4,
  maxStt: 3, sttPeriphery: 3.1, twsPenalty: 0.38, twsSalvoMax: 3,
  aesaSpotJam: true, aesaSpotJamRange: [6000, 35000],
  loadouts: [
    { aim120: 6, aim7: 0, aim9: 2 },
    { aim120: 4, aim7: 0, aim9: 4 },
  ],
  loadouts2: [
    { aim120: 2, aim7: 0, aim9: 2, kggb: 4, aargm: 2 },
    { aim120: 2, aim7: 0, aim9: 2, sdb: 8, aargm: 2 },
    { aim120: 2, aim7: 0, aim9: 2, gbu32: 4, agm: 2 },
  ],
  loadouts3: [
    { aim120: 2, aim7: 0, aim9: 2, ashm: 2, aargm: 2 },
    { aim120: 2, aim7: 0, aim9: 2, kggb: 4 },
  ],
  loadouts4: [
    { aim120: 4, aim7: 0, aim9: 2, kggb: 2, aargm: 2 },
    { aim120: 4, aim7: 0, aim9: 2, sdb: 4 },
  ],
};

AIRCRAFT.f15k = {
  key: 'f15k', name: 'F-15K', desc: '슬램 이글 대형 다목적 전폭기 / F110 고추력·타이거아이 IRST·대폭장',
  emptyLb: 32400, fuelLb: 13550,
  wetN: 59000 * LBF, dryN: 35600 * LBF,
  burnDry: (0.76 * 35600 / 3600) * 0.8, abMul: 3.0,
  S: 56.5, cd0: 0.0152, k: 0.10,
  clA: 0.085 * R2D, aStall: 17.5 * D2R, clMax: 1.52, maxAoA: 23 * D2R, fcsAoA: 21.5 * D2R,
  pr: 46 * D2R, rr: 132 * D2R, yr: 24 * D2R,
  fcsG: 9.0, structG: 12.0, hp: 175, gearH: 1.9,
  gun: 512, gunName: 'M61A1', rwrDeg: 1.1,
  hasIrst: true, maws: { range: 6500 },
  maxStt: 3, sttPeriphery: 3.0, twsPenalty: 0.40, twsSalvoMax: 3,
  loadouts: [
    { aim120: 8, aim7: 0, aim9: 4 },
    { aim120: 6, aim7: 2, aim9: 4 },
  ],
  loadouts2: [
    { aim120: 4, aim7: 0, aim9: 2, taurus: 2, slamer: 2 },
    { aim120: 4, aim7: 0, aim9: 2, slamer: 4, kggb: 2 },
    { aim120: 4, aim7: 0, aim9: 2, taurus: 2, kggb: 4 },
    { aim120: 4, aim7: 0, aim9: 2, sdb: 8, gbu31: 2 },
    { aim120: 4, aim7: 0, aim9: 2, bomb: 'cbu105', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], aargm: 2 },
  ],
  loadouts3: [
    { aim120: 4, aim7: 0, aim9: 2, slamer: 4, aargm: 2 },
    { aim120: 4, aim7: 0, aim9: 2, taurus: 2, ashm: 2 },
    { aim120: 4, aim7: 0, aim9: 2, ashm: 4, aargm: 2 },
  ],
  loadouts4: [
    { aim120: 6, aim7: 0, aim9: 2, taurus: 2, slamer: 2 },
    { aim120: 6, aim7: 0, aim9: 2, taurus: 2, kggb: 2 },
    { aim120: 6, aim7: 0, aim9: 2, sdb: 8 },
  ],
};

AIRCRAFT.f15k_upg = {
  key: 'f15k_upg', name: 'F-15K 성능개량', desc: 'APG-82(V)1 AESA·EPAWSS 전자전·ADCP II / 타우러스·SLAM-ER 장거리 최강',
  emptyLb: 32900, fuelLb: 14100,
  wetN: 60000 * LBF, dryN: 36400 * LBF,
  burnDry: (0.74 * 36400 / 3600) * 0.8, abMul: 3.0,
  S: 56.5, cd0: 0.0148, k: 0.098,
  clA: 0.086 * R2D, aStall: 18 * D2R, clMax: 1.56, maxAoA: 24 * D2R, fcsAoA: 22.5 * D2R,
  pr: 48 * D2R, rr: 138 * D2R, yr: 26 * D2R,
  fcsG: 9.2, structG: 12.5, hp: 190, gearH: 1.9,
  gun: 512, gunName: 'M61A1', rwrDeg: 0.9,
  hasIrst: true, maws: { range: 9000 },
  maxStt: 4, sttPeriphery: 2.5, twsPenalty: 0.28, twsSalvoMax: 4,
  aesaSpotJam: true, aesaSpotJamRange: [5000, 42000],
  towedDecoy: typeof TOWED_DECOY_ALE50 !== 'undefined' ? TOWED_DECOY_ALE50 : undefined,
  loadouts: [
    { aim120: 12, aim120Type: 'aim120d', aim7: 0, aim9: 4, aim9Type: 'aim9' },
    { aim120: 8, aim120Type: 'aim120d', aim7: 0, aim9: 4, aim9Type: 'aim9', sdb: 8 },
  ],
  loadouts2: [
    { aim120: 6, aim7: 0, aim9: 2, taurus: 2, slamer: 4 },
    { aim120: 6, aim7: 0, aim9: 2, taurus: 4, kggb: 4 },
    { aim120: 6, aim7: 0, aim9: 2, sdb: 12, aargm: 2 },
    { aim120: 6, aim7: 0, aim9: 2, bomb: 'cbu105', bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2], taurus: 2 },
  ],
  loadouts3: [
    { aim120: 6, aim7: 0, aim9: 2, taurus: 2, slamer: 4 },
    { aim120: 6, aim7: 0, aim9: 2, taurus: 4, ashm: 4 },
    { aim120: 6, aim7: 0, aim9: 2, ashm: 4, aargm: 4 },
  ],
  loadouts4: [
    { aim120: 8, aim7: 0, aim9: 2, taurus: 2, slamer: 2, sdb: 8 },
    { aim120: 8, aim7: 0, aim9: 2, taurus: 4, sdb: 8 },
    { aim120: 8, aim7: 0, aim9: 4, kggb: 4 },
  ],
};

AIRCRAFT.j10a = {
  key: 'j10a', name: 'J-10A', desc: '중국 트리 4세대 카나드-델타 다목적기 / 펄스 도플러 · PL-11/12 · AL-31FN',
  emptyLb: 21500, fuelLb: 9200,
  wetN: 28000 * LBF, dryN: 17860 * LBF,
  burnDry: (0.80 * 17860 / 3600) * 0.8, abMul: 3.0,
  S: 33.1, cd0: 0.020, k: 0.112,
  clA: 0.086 * R2D, aStall: 23 * D2R, clMax: 1.66, maxAoA: 30 * D2R, fcsAoA: 27 * D2R,
  pr: 60 * D2R, rr: 170 * D2R, yr: 30 * D2R,
  fcsG: 9.0, structG: 12.0, hp: 120, gearH: 1.75,
  gun: 200, gunName: 'Type 23-3 23mm', gunRate: 45, gunDmg: 14, rwrDeg: 1.5,
  maxStt: 1, twsPenalty: 0.42, twsSalvoMax: 2,
  ammoNames: { aim120: 'PL-12', aim9: 'PL-5E II', aim7: 'PL-11' },
  loadouts: [
    { aim120: 4, aim120Type: 'pl12', aim7: 0, aim9: 2, aim9Type: 'pl5e' },
  ],
  loadouts2: [
    { aim120: 2, aim120Type: 'pl12', aim7: 0, aim9: 2, aim9Type: 'pl5e', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts3: [
    { aim120: 2, aim120Type: 'pl12', aim7: 0, aim9: 2, aim9Type: 'pl5e', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts4: [
    { aim120: 4, aim120Type: 'pl12', aim7: 0, aim9: 2, aim9Type: 'pl5e' },
  ],
};
AIRCRAFT.j10c = {
  key: 'j10c', name: 'J-10C', desc: '4.5세대 AESA 카나드-델타 다목적기 / PL-10·PL-15',
  emptyLb: 21500, fuelLb: 9200,
  wetN: 31900 * LBF, dryN: 20000 * LBF,
  burnDry: (0.78 * 20000 / 3600) * 0.8, abMul: 3.0,
  S: 33.1, cd0: 0.019, k: 0.112,
  clA: 0.086 * R2D, aStall: 23 * D2R, clMax: 1.66, maxAoA: 30 * D2R, fcsAoA: 27 * D2R,
  pr: 60 * D2R, rr: 170 * D2R, yr: 30 * D2R,
  fcsG: 9.0, structG: 12.0, hp: 125, gearH: 1.75,
  gun: 200, gunName: 'Type 23-3 23mm', gunRate: 45, gunDmg: 14, rwrDeg: 1.3,
  hasIrst: true, maws: { range: 6500 },
  maxStt: 3, sttPeriphery: 3.0, twsPenalty: 0.36, twsSalvoMax: 3,
  ammoNames: { aim120: 'PL-12', aim9: 'PL-10' },
  loadouts: [
    { aim120: 4, aim120Type: 'pl12', aim7: 0, aim9: 2, aim9Type: 'pl10' },
    { aim120: 4, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10' },
  ],
  loadouts2: [
    { aim120: 2, aim120Type: 'pl12', aim7: 0, aim9: 2, aim9Type: 'pl10', ls6: 4 },
    { aim120: 2, aim120Type: 'pl12', aim7: 0, aim9: 2, aim9Type: 'pl10', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5], kh31p: 2 },
  ],
  loadouts3: [
    { aim120: 2, aim120Type: 'pl12', aim7: 0, aim9: 2, aim9Type: 'pl10', ashm: 2, kh31p: 2 },
    { aim120: 2, aim120Type: 'pl12', aim7: 0, aim9: 2, aim9Type: 'pl10', ls6: 4 },
  ],
  loadouts4: [
    { aim120: 4, aim120Type: 'pl12', aim7: 0, aim9: 2, aim9Type: 'pl10', ls6: 2 },
  ],
};

AIRCRAFT.j16 = {
  key: 'j16', name: 'J-16', desc: '대형 쌍발 다목적 전폭기 / 대형 AESA·PL-15·YJ-83K 대함·LS-6',
  emptyLb: 39000, fuelLb: 20700,
  wetN: 62000 * LBF, dryN: 39000 * LBF,
  burnDry: (0.76 * 39000 / 3600) * 0.8, abMul: 3.0,
  S: 62.0, cd0: 0.017, k: 0.102,
  clA: 0.088 * R2D, aStall: 24 * D2R, clMax: 1.72, maxAoA: 34 * D2R, fcsAoA: 30 * D2R,
  pr: 58 * D2R, rr: 142 * D2R, yr: 30 * D2R,
  fcsG: 9.0, structG: 12.2, hp: 175, gearH: 1.95,
  gun: 150, gunName: 'GSh-30-1 30mm', gunRate: 25, gunDmg: 22, rwrDeg: 1.1,
  hasIrst: true, maws: { range: 7500 },
  maxStt: 4, sttPeriphery: 2.8, twsPenalty: 0.30, twsSalvoMax: 4,
  ammoNames: { aim120: 'PL-15', aim9: 'PL-10' },
  loadouts: [
    { aim120: 8, aim120Type: 'pl15', aim7: 0, aim9: 4, aim9Type: 'pl10' },
    { aim120: 6, aim120Type: 'pl12', aim7: 0, aim9: 4, aim9Type: 'pl10' },
  ],
  loadouts2: [
    { aim120: 4, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10', ls6: 6, kh31p: 2 },
    { aim120: 4, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10', bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], kh31p: 2 },
  ],
  loadouts3: [
    { aim120: 4, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10', ashm: 4, kh31p: 2 },
    { aim120: 4, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10', ls6: 4, ashm: 2 },
  ],
  loadouts4: [
    { aim120: 6, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10', ls6: 4 },
  ],
};

if (typeof SPEED_AGILITY_PROFILE !== 'undefined') {
  SPEED_AGILITY_PROFILE.kf5e     = { band: 'MID',  label: '경량 초음속 롤·선회 특화', optKt: 405, bandHalfKt: 90,  peakMul: 1.24, lowFloor: 0.86, highFloor: 0.84, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.fa50     = { band: 'MID',  label: '경공격 민첩 선회 특화', optKt: 395, bandHalfKt: 90,  peakMul: 1.23, lowFloor: 0.88, highFloor: 0.84, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.kf16u    = { band: 'MID',  label: '중속 지속선회 특화', optKt: 435, bandHalfKt: 95,  peakMul: 1.26, lowFloor: 0.84, highFloor: 0.88, dragRelief: 0.18 };
  SPEED_AGILITY_PROFILE.f15k     = { band: 'HIGH', label: '고속 에너지전 특화', optKt: 490, bandHalfKt: 110, peakMul: 1.22, lowFloor: 0.77, highFloor: 0.94, dragRelief: 0.15 };
  SPEED_AGILITY_PROFILE.f15k_upg = { band: 'HIGH', label: '고속 에너지·스탠드오프 특화', optKt: 495, bandHalfKt: 112, peakMul: 1.23, lowFloor: 0.78, highFloor: 0.95, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.j10a     = { band: 'LOW',  label: '카나드-델타 순시 선회 특화', optKt: 390, bandHalfKt: 95,  peakMul: 1.24, lowFloor: 0.92, highFloor: 0.86, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.j10c     = { band: 'LOW',  label: '카나드-델타 순시 선회 특화', optKt: 390, bandHalfKt: 95,  peakMul: 1.24, lowFloor: 0.92, highFloor: 0.86, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.j16      = { band: 'LOW',  label: '쌍발 대형 플랭커 고받음각 특화', optKt: 375, bandHalfKt: 95,  peakMul: 1.23, lowFloor: 0.93, highFloor: 0.86, dragRelief: 0.15 };
}

if (typeof BFM_PROFILE !== 'undefined') {
  BFM_PROFILE.kf5e     = { rateScore: 8.6, radiusScore: 8.4, energyScore: 7.4, cornerSpd: 210, style: 'TWO_CIRCLE' };
  BFM_PROFILE.fa50     = { rateScore: 8.8, radiusScore: 8.6, energyScore: 7.8, cornerSpd: 205, style: 'TWO_CIRCLE' };
  BFM_PROFILE.kf16u    = { rateScore: 9.7, radiusScore: 6.4, energyScore: 8.3, cornerSpd: 225, style: 'TWO_CIRCLE' };
  BFM_PROFILE.f15k     = { rateScore: 7.5, radiusScore: 6.0, energyScore: 9.5, cornerSpd: 245, style: 'VERTICAL' };
  BFM_PROFILE.f15k_upg = { rateScore: 7.8, radiusScore: 6.2, energyScore: 9.6, cornerSpd: 245, style: 'VERTICAL' };
  BFM_PROFILE.j10a     = { rateScore: 8.8, radiusScore: 8.7, energyScore: 7.9, cornerSpd: 210, style: 'ONE_CIRCLE' };
  BFM_PROFILE.j10c     = { rateScore: 9.1, radiusScore: 9.0, energyScore: 8.5, cornerSpd: 205, style: 'ONE_CIRCLE' };
  BFM_PROFILE.j16      = { rateScore: 8.2, radiusScore: 8.8, energyScore: 9.0, cornerSpd: 200, style: 'ONE_CIRCLE' };
}

if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
  THROTTLE_AIRBRAKE_PROFILE.kf5e     = { thrUp: 0.62, thrDn: 0.65, sbIn: 1.35, sbOut: 2.10, desc: 'J85 쌍발 경량 터보젯(빠른 스풀업과 복부 스플릿 에어브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.fa50     = { thrUp: 0.68, thrDn: 0.70, sbIn: 1.45, sbOut: 2.25, desc: 'F404-GE-102 디지털 FADEC(민첩한 경공격 추력 응답)' };
  THROTTLE_AIRBRAKE_PROFILE.kf16u    = { thrUp: 0.66, thrDn: 0.66, sbIn: 1.15, sbOut: 2.00, desc: 'F100-PW-229 경량 단발(기민한 추력 변환 및 표준 에어브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.f15k     = { thrUp: 0.54, thrDn: 0.57, sbIn: 1.25, sbOut: 2.05, desc: 'F110-GE-129 고추력 쌍발(강력한 에너지 회복과 대형 도살 에어브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.f15k_upg = { thrUp: 0.58, thrDn: 0.62, sbIn: 1.30, sbOut: 2.15, desc: 'F110 개량 디지털 FADEC(EPAWSS 통합 대형 전폭기)' };
  THROTTLE_AIRBRAKE_PROFILE.j10a     = { thrUp: 0.60, thrDn: 0.62, sbIn: 1.45, sbOut: 2.30, desc: 'AL-31FN 단발(카나드-델타 속도 제어)' };
  THROTTLE_AIRBRAKE_PROFILE.j10c     = { thrUp: 0.68, thrDn: 0.70, sbIn: 1.45, sbOut: 2.30, desc: 'WS-10B 단발 디지털 FADEC(카나드-델타 기민한 속도 제어)' };
  THROTTLE_AIRBRAKE_PROFILE.j16      = { thrUp: 0.56, thrDn: 0.60, sbIn: 1.35, sbOut: 2.20, desc: 'WS-10B 쌍발 대형 전폭기(안정적 추력 응답 및 상면 에어브레이크)' };
}

if (typeof RADAR_PROFILE !== 'undefined') {
  RADAR_PROFILE.kf5e     = { gen: 'MECH', radar: 'AN/APQ-159',      notchGateMs: 42, notchBlockT: 2.6 };
  RADAR_PROFILE.fa50     = { gen: 'MECH', radar: 'EL/M-2032 PD',    notchGateMs: 32, notchBlockT: 2.2 };
  RADAR_PROFILE.kf16u    = { gen: 'AESA', radar: 'AN/APG-83 SABR',  notchGateMs: 17, notchBlockT: 1.5 };
  RADAR_PROFILE.f15k     = { gen: 'MECH', radar: 'AN/APG-63(V)1',   notchGateMs: 30, notchBlockT: 2.1 };
  RADAR_PROFILE.f15k_upg = { gen: 'AESA', radar: 'AN/APG-82(V)1',   notchGateMs: 13, notchBlockT: 1.3 };
  RADAR_PROFILE.j10a     = { gen: 'MECH', radar: 'Type 1473 PD',    notchGateMs: 34, notchBlockT: 2.3 };
  RADAR_PROFILE.j10c     = { gen: 'AESA', radar: 'KLJ-7A AESA',     notchGateMs: 16, notchBlockT: 1.5 };
  RADAR_PROFILE.j16      = { gen: 'AESA', radar: 'Type 1475M AESA', notchGateMs: 14, notchBlockT: 1.4 };
}

AIRCRAFT.f4e = {
  key: 'f4e', name: 'F-4E Phantom II', ramRecovery: { startMach: 1.0, fullMach: 1.8, relief: 0.40, endMach: 2.4 }, /* 공개 최고 마하 2.23 (J79 고고도 램 회복) */ desc: '미국 3세대 중전투폭격기 / M61A1·AIM-7M·AIM-9M·대량 폭장',
  emptyLb: 30328, fuelLb: 13800,
  wetN: 35800 * LBF, dryN: 23740 * LBF,
  burnDry: (0.86 * 23740 / 3600) * 0.86, abMul: 3.1,
  S: 49.2, cd0: 0.0225, k: 0.148,
  clA: 0.072 * R2D, aStall: 17 * D2R, clMax: 1.28, maxAoA: 22 * D2R, fcsAoA: 20 * D2R,
  pr: 42 * D2R, rr: 148 * D2R, yr: 22 * D2R,
  fcsG: 7.2, structG: 10.0, hp: 135, gearH: 1.9,
  gun: 640, gunName: 'M61A1 20mm', gunRate: 100, gunDmg: 10, rwrDeg: 2.2,
  maxStt: 1, sttPeriphery: 1.5, twsPenalty: 0.55,
  loadouts: [
    { aim120: 0, aim7: 4, aim7Type: 'aim7', aim9: 4, aim9Type: 'aim9m' },
    { aim120: 0, aim7: 2, aim7Type: 'aim7', aim9: 4, aim9Type: 'aim9m' },
  ],
  loadouts2: [
    { aim120: 0, aim7: 2, aim7Type: 'aim7', aim9: 2, aim9Type: 'aim9m', bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35] },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'aim9m', bomb: 'mk83', bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2] },
  ],
  loadouts3: [
    { aim120: 0, aim7: 2, aim7Type: 'aim7', aim9: 2, aim9Type: 'aim9m', bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35] },
  ],
  loadouts4: [
    { aim120: 0, aim7: 2, aim7Type: 'aim7', aim9: 4, aim9Type: 'aim9m', bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
};

AIRCRAFT.mig21 = {
  key: 'mig21', name: 'MiG-21bis', desc: '소련 3세대 경량 델타 요격기 / 고속 가속·R-60M·R-3R·SPO-10 아날로그 RWR',
  emptyLb: 12900, fuelLb: 5200,
  wetN: 15650 * LBF, dryN: 9040 * LBF,
  burnDry: (0.85 * 9040 / 3600) * 0.82, abMul: 3.0,
  S: 23.0, cd0: 0.0205, k: 0.165,
  clA: 0.068 * R2D, aStall: 19 * D2R, clMax: 1.24, maxAoA: 24 * D2R, fcsAoA: 22 * D2R,
  pr: 52 * D2R, rr: 188 * D2R, yr: 26 * D2R,
  fcsG: 7.5, structG: 10.5, hp: 98, gearH: 1.65,
  gun: 200, gunName: 'GSh-23L 23mm', gunRate: 56, gunDmg: 12, rwrDeg: 2.5,
  maxStt: 1, sttPeriphery: 1.3, twsPenalty: 0.60,
  ammoNames: { aim9: 'R-60M', aim7: 'R-3R' },
  loadouts: [
    { aim120: 0, aim7: 0, aim9: 6, aim9Type: 'r60m' },
    { aim120: 0, aim7: 2, aim7Type: 'r3r', aim9: 4, aim9Type: 'r60m' },
  ],
  loadouts2: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r60m', bomb: 'fab1500', bombs: 2, bombArms: [0.5, 0.5] },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r60m', rockets: 16, rocketKind: 's8kom' },
  ],
  loadouts3: [
    { aim120: 0, aim7: 0, aim9: 4, aim9Type: 'r60m', bomb: 'fab1500', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts4: [
    { aim120: 0, aim7: 2, aim7Type: 'r3r', aim9: 2, aim9Type: 'r60m', bomb: 'fab1500', bombs: 2, bombArms: [0.5, 0.5] },
  ],
};

AIRCRAFT.su75 = {
  key: 'su75', name: 'Su-75 Checkmate', desc: '러시아 5세대 단발 스텔스 다목적기 / 내부무장창·R-77M·R-74M·Kh-69',
  emptyLb: 24200, fuelLb: 14200,
  wetN: 36400 * LBF, dryN: 24300 * LBF, supercruise: true,
  burnDry: (0.72 * 24300 / 3600) * 0.78, abMul: 2.75,
  S: 44.5, cd0: 0.0145, k: 0.098,
  clA: 0.086 * R2D, aStall: 25 * D2R, clMax: 1.72, maxAoA: 34 * D2R, fcsAoA: 30 * D2R,
  pr: 64 * D2R, rr: 175 * D2R, yr: 34 * D2R,
  fcsG: 9.2, structG: 13.0, hp: 168, gearH: 1.85,
  gun: 250, gunName: 'GSh-30-1 30mm', gunRate: 25, gunDmg: 19, rwrDeg: 0.9,
  stealthLock: 8500, hasIrst: true, maws: { range: 8200 },
  maxStt: 4, sttPeriphery: 2.9, twsPenalty: 0.25, twsSalvoMax: 4,
  aesaJammer: { maxTargets: 2, range: 60000, coneDeg: 32 },
  ammoNames: { aim120: 'R-77M', aim9: 'R-74M' },
  loadouts: [
    { aim120: 5, aim120Type: 'r77m', aim7: 0, aim9: 2, aim9Type: 'r74' },
    { aim120: 4, aim120Type: 'r77m', aim7: 0, aim9: 4, aim9Type: 'r74' },
  ],
  loadouts2: [
    { aim120: 3, aim120Type: 'r77m', aim7: 0, aim9: 2, aim9Type: 'r74', kh69: 2, kh31p: 2 },
    { aim120: 3, aim120Type: 'r77m', aim7: 0, aim9: 2, aim9Type: 'r74', umpk500: 4 },
  ],
  loadouts3: [
    { aim120: 3, aim120Type: 'r77m', aim7: 0, aim9: 2, aim9Type: 'r74', ashm: 2, kh69: 2 },
  ],
  loadouts4: [
    { aim120: 4, aim120Type: 'r77m', aim7: 0, aim9: 2, aim9Type: 'r74', umpk500: 4 },
  ],
};

AIRCRAFT.mirage3 = {
  key: 'mirage3', name: 'Mirage IIIE', desc: '유럽 3세대 순수 델타 고속 전투기 / DEFA 30mm·Magic 1·Matra R.530',
  emptyLb: 15540, fuelLb: 6600,
  wetN: 13700 * LBF, dryN: 9440 * LBF,
  burnDry: (0.84 * 9440 / 3600) * 0.82, abMul: 2.95,
  S: 34.85, cd0: 0.0195, k: 0.155,
  clA: 0.068 * R2D, aStall: 20 * D2R, clMax: 1.28, maxAoA: 25 * D2R, fcsAoA: 23 * D2R,
  pr: 50 * D2R, rr: 185 * D2R, yr: 24 * D2R,
  fcsG: 7.5, structG: 10.5, hp: 104, gearH: 1.7,
  gun: 250, gunName: 'DEFA 552 30mm ×2', gunRate: 40, gunDmg: 18, rwrDeg: 2.4,
  maxStt: 1, sttPeriphery: 1.4, twsPenalty: 0.58,
  ammoNames: { aim9: 'Magic 2', aim7: 'Matra R.530' },
  loadouts: [
    { aim120: 0, aim7: 1, aim7Type: 'r530', aim9: 2, aim9Type: 'magic2' },
    { aim120: 0, aim7: 0, aim9: 4, aim9Type: 'magic2' },
  ],
  loadouts2: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'magic2', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'magic2', bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
  loadouts3: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'magic2', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts4: [
    { aim120: 0, aim7: 1, aim7Type: 'r530', aim9: 2, aim9Type: 'magic2', bomb: 'mk83', bombs: 2, bombArms: [0.5, 0.5] },
  ],
};

AIRCRAFT.m2000 = {
  key: 'm2000', name: 'Mirage 2000-5', desc: '유럽 4세대 FBW 델타 다목적기 / RDY 레이더·Super 530D·MICA EM/IR',
  emptyLb: 16535, fuelLb: 6965,
  wetN: 21400 * LBF, dryN: 14500 * LBF,
  burnDry: (0.78 * 14500 / 3600) * 0.80, abMul: 2.9,
  S: 41.0, cd0: 0.0172, k: 0.122,
  clA: 0.080 * R2D, aStall: 23 * D2R, clMax: 1.56, maxAoA: 29 * D2R, fcsAoA: 27 * D2R,
  pr: 60 * D2R, rr: 195 * D2R, yr: 28 * D2R,
  fcsG: 9.0, structG: 12.2, hp: 126, gearH: 1.75,
  gun: 250, gunName: 'DEFA 554 30mm ×2', gunRate: 44, gunDmg: 18, rwrDeg: 1.4,
  maxStt: 2, sttPeriphery: 2.3, twsPenalty: 0.38, twsSalvoMax: 2,
  ammoNames: { aim120: 'MICA EM', aim7: 'Super 530D', aim9: 'MICA IR' },
  loadouts: [
    { aim120: 4, aim120Type: 'mica_em', aim7: 0, aim9: 2, aim9Type: 'mica_ir' },
    { aim120: 0, aim7: 2, aim7Type: 'super530d', aim9: 2, aim9Type: 'magic2' },
  ],
  loadouts2: [
    { aim120: 2, aim120Type: 'mica_em', aim7: 0, aim9: 2, aim9Type: 'mica_ir', aasm: 4 },
    { aim120: 2, aim120Type: 'mica_em', aim7: 0, aim9: 2, aim9Type: 'mica_ir', scalp: 1, gbu32: 2 },
  ],
  loadouts3: [
    { aim120: 2, aim120Type: 'mica_em', aim7: 0, aim9: 2, aim9Type: 'mica_ir', ashm: 2, aasm: 2 },
  ],
  loadouts4: [
    { aim120: 4, aim120Type: 'mica_em', aim7: 0, aim9: 2, aim9Type: 'mica_ir', aasm: 4 },
  ],
};

AIRCRAFT.f35a_eur = {
  key: 'f35a_eur', name: 'F-35A (EUR)', desc: '유럽 NATO 5세대 스텔스 다목적기 / 내장 25mm·AIM-120C/D·AIM-9X·Meteor',
  emptyLb: 29098, fuelLb: 18250,
  wetN: 43000 * LBF, dryN: 28000 * LBF,
  burnDry: (0.71 * 28000 / 3600) * 0.78, abMul: 2.65,
  S: 42.7, cd0: 0.0155, k: 0.112,
  clA: 0.086 * R2D, aStall: 25 * D2R, clMax: 1.72, maxAoA: 34 * D2R, fcsAoA: 30 * D2R,
  pr: 58 * D2R, rr: 162 * D2R, yr: 30 * D2R,
  fcsG: 9.0, structG: 12.8, hp: 175, gearH: 1.9,
  gun: 182, gunName: 'GAU-22/A 25mm', gunRate: 55, gunDmg: 15, rwrDeg: 0.8,
  stealthLock: 5000, hasIrst: true, maws: { range: 8500 },
  maxStt: 4, sttPeriphery: 3.0, twsPenalty: 0.22, twsSalvoMax: 4,
  aesaJammer: { maxTargets: 2, range: 65000, coneDeg: 35 },
  ammoNames: { aim120: 'AIM-120C', aim9: 'AIM-9X' },
  loadouts: [
    { aim120: 4, aim120Type: 'aim120', aim7: 0, aim9: 2, aim9Type: 'aim9' },
    { aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'aim9' },
  ],
  loadouts2: [
    { aim120: 2, aim120Type: 'aim120', aim7: 0, aim9: 2, aim9Type: 'aim9', sdb: 8 },
    { aim120: 2, aim120Type: 'aim120', aim7: 0, aim9: 2, aim9Type: 'aim9', gbu32: 2, scalp: 2 },
  ],
  loadouts3: [
    { aim120: 2, aim120Type: 'aim120', aim7: 0, aim9: 2, aim9Type: 'aim9', ashm: 2, sdb: 8 },
  ],
  loadouts4: [
    { aim120: 4, aim120Type: 'aim120', aim7: 0, aim9: 2, aim9Type: 'aim9', gbu32: 2 },
  ],
};

AIRCRAFT.j7e = {
  key: 'j7e', name: 'J-7E (歼-7E)', desc: '중국 3세대 이중델타 경량 전투기 / 뛰어난 저속 선회·30mm 기총·PL-5E II',
  emptyLb: 11660, fuelLb: 5150,
  wetN: 14550 * LBF, dryN: 9700 * LBF,
  burnDry: (0.84 * 9700 / 3600) * 0.80, abMul: 2.95,
  S: 24.88, cd0: 0.0200, k: 0.145,
  clA: 0.072 * R2D, aStall: 20 * D2R, clMax: 1.32, maxAoA: 25 * D2R, fcsAoA: 23 * D2R,
  pr: 55 * D2R, rr: 192 * D2R, yr: 27 * D2R,
  fcsG: 8.0, structG: 10.8, hp: 96, gearH: 1.65,
  gun: 120, gunName: 'Type 30-1 30mm', gunRate: 28, gunDmg: 18, rwrDeg: 2.4,
  maxStt: 1, sttPeriphery: 1.3, twsPenalty: 0.58,
  ammoNames: { aim9: 'PL-5E II' },
  loadouts: [
    { aim120: 0, aim7: 0, aim9: 4, aim9Type: 'pl5e' },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'pl5e', bomb: 'mk83', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts2: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'pl5e', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'pl5e', bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
  loadouts3: [
    { aim120: 0, aim7: 0, aim9: 4, aim9Type: 'pl5e', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts4: [
    { aim120: 0, aim7: 0, aim9: 4, aim9Type: 'pl5e', bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
};

const TGP_REAL_NAMES = {
  a10:       'AN/AAQ-33 Sniper · LANTIRN',
  ac130:     'AN/DAS-4 · MX-20 EO/IR',
  su25sm3:   'Shkval EO/레이저 조준체계',
  f15ex:     'AN/AAQ-33 Sniper XR 타게팅포드',
  f15k:      'AN/AAQ-33 Sniper XR 타게팅포드',
  f15k_upg:  'AN/AAQ-33 Sniper XR 타게팅포드',
  su34:      'Platan 내장 광학·레이저 포드',
  j16:       'K/JDC01A 타게팅포드',
  rafale:    'Talios · Damocles 타게팅포드',
  rafale_f5: 'Talios NG 타게팅포드',
  f35c:      'AN/AAQ-40 EOTS 광학표적지시',
  f35b:      'AN/AAQ-40 EOTS 광학표적지시',
  f35a_eur:  'AN/AAQ-40 EOTS 광학표적지시',
  f16v:      'AN/AAQ-33 Sniper ATP 포드',
  kf16u:     'AN/AAQ-33 Sniper ATP 포드',
};

for (const [tKey, tLabel] of Object.entries(TGP_REAL_NAMES)) {
  if (AIRCRAFT[tKey]) {
    AIRCRAFT[tKey].hasTgp = true;
    AIRCRAFT[tKey].tgpName = tLabel;
  }
}

if (typeof SPEED_AGILITY_PROFILE !== 'undefined') {
  SPEED_AGILITY_PROFILE.f4e      = { band: 'HIGH', label: '쌍발 고속 에너지전·요격 특화', optKt: 485, bandHalfKt: 110, peakMul: 1.18, lowFloor: 0.72, highFloor: 0.92, dragRelief: 0.14 };
  SPEED_AGILITY_PROFILE.mig21    = { band: 'HIGH', label: '초경량 델타 고속 요격·롤 특화', optKt: 455, bandHalfKt: 105, peakMul: 1.20, lowFloor: 0.76, highFloor: 0.90, dragRelief: 0.15 };
  SPEED_AGILITY_PROFILE.su75     = { band: 'MID',  label: '단발 5세대 스텔스 균형 기동', optKt: 425, bandHalfKt: 100, peakMul: 1.26, lowFloor: 0.90, highFloor: 0.92, dragRelief: 0.19 };
  SPEED_AGILITY_PROFILE.mirage3  = { band: 'HIGH', label: '순수 델타 고속 순시 선회 특화', optKt: 460, bandHalfKt: 105, peakMul: 1.21, lowFloor: 0.78, highFloor: 0.90, dragRelief: 0.15 };
  SPEED_AGILITY_PROFILE.m2000    = { band: 'LOW',  label: 'FBW 델타 고받음각 원서클 특화', optKt: 385, bandHalfKt: 95,  peakMul: 1.25, lowFloor: 0.91, highFloor: 0.86, dragRelief: 0.17 };
  SPEED_AGILITY_PROFILE.f35a_eur = { band: 'MID',  label: '5세대 스텔스 전속도 균형 선회', optKt: 420, bandHalfKt: 100, peakMul: 1.25, lowFloor: 0.89, highFloor: 0.91, dragRelief: 0.18 };
  SPEED_AGILITY_PROFILE.j7e      = { band: 'MID',  label: '이중델타 경량 저속 선회 특화', optKt: 400, bandHalfKt: 92,  peakMul: 1.24, lowFloor: 0.88, highFloor: 0.85, dragRelief: 0.16 };
}

if (typeof BFM_PROFILE !== 'undefined') {
  BFM_PROFILE.f4e      = { rateScore: 6.4, radiusScore: 5.8, energyScore: 8.8, cornerSpd: 245, style: 'VERTICAL' };
  BFM_PROFILE.mig21    = { rateScore: 7.4, radiusScore: 7.8, energyScore: 8.2, cornerSpd: 230, style: 'ONE_CIRCLE' };
  BFM_PROFILE.su75     = { rateScore: 9.2, radiusScore: 9.0, energyScore: 9.2, cornerSpd: 215, style: 'ONE_CIRCLE' };
  BFM_PROFILE.mirage3  = { rateScore: 7.2, radiusScore: 8.0, energyScore: 8.1, cornerSpd: 230, style: 'ONE_CIRCLE' };
  BFM_PROFILE.m2000    = { rateScore: 8.6, radiusScore: 9.2, energyScore: 8.4, cornerSpd: 205, style: 'ONE_CIRCLE' };
  BFM_PROFILE.f35a_eur = { rateScore: 8.9, radiusScore: 8.6, energyScore: 9.0, cornerSpd: 215, style: 'TWO_CIRCLE' };
  BFM_PROFILE.j7e      = { rateScore: 8.4, radiusScore: 8.6, energyScore: 7.8, cornerSpd: 210, style: 'TWO_CIRCLE' };
}

if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
  THROTTLE_AIRBRAKE_PROFILE.f4e      = { thrUp: 0.48, thrDn: 0.52, sbIn: 1.15, sbOut: 1.95, desc: 'J79-GE-17A 쌍발 터보젯(육중한 추력과 하부 스피드브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.mig21    = { thrUp: 0.58, thrDn: 0.62, sbIn: 1.30, sbOut: 2.05, desc: 'R-25-300 비상애프터버너 단발 터보젯(폭발적 가속 응답)' };
  THROTTLE_AIRBRAKE_PROFILE.su75     = { thrUp: 0.72, thrDn: 0.74, sbIn: 1.50, sbOut: 2.35, desc: 'AL-51F1 계열 디지털 FADEC(차세대 단발 스텔스 추력 제어)' };
  THROTTLE_AIRBRAKE_PROFILE.mirage3  = { thrUp: 0.54, thrDn: 0.58, sbIn: 1.25, sbOut: 2.00, desc: 'Atar 9C 단발 터보젯(고속 순항과 주익 상하 에어브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.m2000    = { thrUp: 0.66, thrDn: 0.68, sbIn: 1.40, sbOut: 2.20, desc: 'M53-P2 디지털 제어 터보팬(기민한 델타 속도 조절)' };
  THROTTLE_AIRBRAKE_PROFILE.f35a_eur = { thrUp: 0.72, thrDn: 0.75, sbIn: 1.55, sbOut: 2.40, desc: 'F135-PW-100 초고추력 단발 디지털 FADEC(유럽 NATO 표준)' };
  THROTTLE_AIRBRAKE_PROFILE.j7e      = { thrUp: 0.60, thrDn: 0.64, sbIn: 1.35, sbOut: 2.10, desc: 'WP-13F 개량 터보젯(경량 이중델타 민첩한 추력 응답)' };
}

if (typeof RADAR_PROFILE !== 'undefined') {
  RADAR_PROFILE.f4e      = { gen: 'MECH', radar: 'AN/APQ-120',      notchGateMs: 44, notchBlockT: 2.7 };
  RADAR_PROFILE.mig21    = { gen: 'MECH', radar: 'RP-22SM Sapfir',  notchGateMs: 46, notchBlockT: 2.8 };
  RADAR_PROFILE.su75     = { gen: 'AESA', radar: 'N036-L AESA',     notchGateMs: 12, notchBlockT: 1.2 };
  RADAR_PROFILE.mirage3  = { gen: 'MECH', radar: 'Cyrano IIbis',    notchGateMs: 45, notchBlockT: 2.7 };
  RADAR_PROFILE.m2000    = { gen: 'MECH', radar: 'RDY Pulse-Doppler',notchGateMs: 28, notchBlockT: 2.0 };
  RADAR_PROFILE.f35a_eur = { gen: 'AESA', radar: 'AN/APG-81 AESA',  notchGateMs: 11, notchBlockT: 1.1 };
  RADAR_PROFILE.j7e      = { gen: 'MECH', radar: 'Type 226 Ranging',notchGateMs: 46, notchBlockT: 2.8 };
}

const _origGetMission7LoadoutsNew7 = getMission7Loadouts;

getMission7Loadouts = function(ac, isSurfacePhase) {
  const k = (ac && ac.key) || 'f18';
  const map7 = {
    kf5e:     { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] }] },
    fa50:     { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 4, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, ashm: 2, kggb: 2 }] },
    kf16u:    { sub: [{ aim9: 2, aim120: 2, aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim120: 2, aim7: 0, ashm: 2, kggb: 4 }] },
    f15k:     { sub: [{ aim9: 2, aim120: 4, aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim120: 4, aim7: 0, ashm: 4, taurus: 2 }, { aim9: 2, aim120: 4, aim7: 0, slamer: 4, taurus: 2 }] },
    f15k_upg: { sub: [{ aim9: 2, aim120: 4, aim120Type: 'aim120d', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim120: 4, aim120Type: 'aim120d', aim7: 0, taurus: 4, ashm: 4 }, { aim9: 2, aim120: 4, aim120Type: 'aim120d', aim7: 0, taurus: 2, slamer: 4 }] },
    j10a:     { sub: [{ aim9: 2, aim9Type: 'pl5e', aim120: 2, aim120Type: 'pl12', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'pl5e', aim120: 2, aim120Type: 'pl12', aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] }] },
    j10c:     { sub: [{ aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl12', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl12', aim7: 0, ashm: 2, ls6: 4 }] },
    j16:      { sub: [{ aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl15', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ashm: 4, ls6: 4 }] },
    f4e:      { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 2, aim7Type: 'aim7', torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 2, aim7Type: 'aim7', bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35] }] },
    mig21:    { sub: [{ aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 2, bombArms: [0.5, 0.5] }] },
    su47:     { sub: [{ aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, ashm: 2, kh31p: 2 }] },
    su75:     { sub: [{ aim9: 2, aim9Type: 'r74', aim120: 3, aim120Type: 'r77m', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'r74', aim120: 3, aim120Type: 'r77m', aim7: 0, ashm: 2, kh69: 2 }] },
    mirage3:  { sub: [{ aim9: 2, aim9Type: 'magic2', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'magic2', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] }] },
    m2000:    { sub: [{ aim9: 2, aim9Type: 'mica_ir', aim120: 2, aim120Type: 'mica_em', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'mica_ir', aim120: 2, aim120Type: 'mica_em', aim7: 0, ashm: 2, aasm: 2 }] },
    f35a_eur: { sub: [{ aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2, sdb: 8 }] },
    harrier_gr3: { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], rockets: 36, rocketKind: 'hydra70' }] },
    harrier_na:  { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 4, gbu32: 2 }] },
    harrier2p:   { sub: [{ aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, torpedo: 4, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2, agm: 2 }] },
    j7e:      { sub: [{ aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] }] },
    a7d:            { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] }] },
    f15e:           { sub: [{ aim9: 2, aim120: 4, aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim120: 4, aim7: 0, jassm: 2, gbu32: 4 }] },
    f8e:            { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.3, 0.3] }] },
    f14d:           { sub: [{ aim9: 2, aim120: 4, aim120Type: 'aim54', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim120: 2, aim120Type: 'aim54', aim7: 2, gbu32: 4 }] },
    a4m:            { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] }] },
    a6e:            { sub: [{ aim9: 0, aim120: 0, aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 0, aim120: 0, aim7: 0, ashm: 2, gbu32: 4, aargm: 2 }] },
    su17m4:         { sub: [{ aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, kh29: 2, kab500: 4 }] },
    yak38m:         { sub: [{ aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, rockets: 40, rocketKind: 's8kom', kab500: 2 }] },
    mig29kr:        { sub: [{ aim9: 2, aim9Type: 'r74', aim120: 2, aim120Type: 'r77_1', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'r74', aim120: 2, aim120Type: 'r77_1', aim7: 0, ashm: 2, kh31p: 2 }] },
    jaguar:         { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] }] },
    tornado_ids:    { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, ashm: 2, gbu32: 4 }] },
    tornado_gr4:    { sub: [{ aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, taurus: 2, ashm: 2 }] },
    super_etendard: { sub: [{ aim9: 2, aim9Type: 'magic2', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'magic2', aim120: 0, aim7: 0, ashm: 2, aasm: 2 }] },
    q5e:            { sub: [{ aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] }] },
    jh7a:           { sub: [{ aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, ashm: 2, ls6: 4 }] },
    jh7a2:          { sub: [{ aim9: 2, aim9Type: 'pl10', aim120: 0, aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'pl10', aim120: 0, aim7: 0, ashm: 2, kh31p: 2, ls6: 2 }] },
    j15:            { sub: [{ aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl12', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl12', aim7: 0, ashm: 2, ls6: 4 }] },
    j15t:           { sub: [{ aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ashm: 2, kh31p: 2 }] },
    // 신규 17기체 (M8 알리콘)
    f4ej_kai:       { sub: [{ aim9: 2, aim9Type: 'aam3', aim120: 0, aim7: 2, aim7Type: 'aim7', torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aam3', aim120: 0, aim7: 2, aim7Type: 'aim7', ashm: 2, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] }] },
    f1_jp:          { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, ashm: 2, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] }] },
    f15j:           { sub: [{ aim9: 2, aim9Type: 'aam3', aim120: 4, aim120Type: 'aam4b', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'aam3', aim120: 4, aim120Type: 'aam4b', aim7: 0, gbu32: 4 }] },
    f2a:            { sub: [{ aim9: 2, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0, ashm: 4, gbu32: 2 }] },
    x2_jp:          { sub: [{ aim9: 2, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0, ashm: 2, sdb: 4 }] },
    f15jsi:         { sub: [{ aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'aam4b', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'aam4b', aim7: 0, lrasm: 2, jassm: 2 }] },
    f35a_jp:        { sub: [{ aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2, sdb: 8 }] },
    f35b_jp:        { sub: [{ aim9: 0, aim120: 2, aim120Type: 'aim120', aim7: 0, torpedo: 6, asroc: 4, gunPod: true }], surf: [{ aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2, gbu32: 2, gunPod: true }] },
    f3_jp:          { sub: [{ aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'meteor', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'meteor', aim7: 0, ashm: 4, sdb: 8 }] },
    j16d:           { sub: [{ aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl15', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl15', aim7: 0, kh31p: 4, ashm: 2 }] },
    h6k:            { sub: [{ aim9: 0, aim120: 0, aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 0, aim120: 0, aim7: 0, ashm: 6, kh59: 4 }] },
    h20:            { sub: [{ aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ashm: 6, kh69: 4 }] },
    tornado_ecr:    { sub: [{ aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, aargm: 4, ashm: 2 }] },
    j35j:           { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, torpedo: 4, asroc: 2 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] }] },
    ja37:           { sub: [{ aim9: 2, aim9Type: 'aim9m', aim120: 2, aim120Type: 'aim120', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'aim9m', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] }] },
    gripen_c:       { sub: [{ aim9: 2, aim9Type: 'iris_t', aim120: 2, aim120Type: 'meteor', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'iris_t', aim120: 2, aim120Type: 'meteor', aim7: 0, ashm: 4 }] },
    gripen_e:       { sub: [{ aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, torpedo: 6, asroc: 4 }], surf: [{ aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, ashm: 4, taurus: 2 }] },
  };
  const rawList = map7[k]
    ? (isSurfacePhase ? map7[k].surf : map7[k].sub)
    : _origGetMission7LoadoutsNew7(ac, isSurfacePhase);
  if (typeof resolveTreeLoadout === 'function' && Array.isArray(rawList) && typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled) {
    return rawList.map((lo) => resolveTreeLoadout(ac, lo));
  }
  return rawList;
};
