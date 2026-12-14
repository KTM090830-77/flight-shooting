// [sim/systems.js] 체크포인트 · 무전 · EML/CFA-44/AAS/알리콘 · 튜토리얼 · 블랙박스/AAR · 터렛/계통손상/화재/IFLOLS

const CHECKPOINT_STORAGE_KEY = 'unsungAce_checkpoint_v2';

const CHECKPOINT_SCHEMA_VERSION = 2;

let _cpCacheRaw = null;

let _cpCacheParsed = null;

function savePersistedCheckpoint(payload) {
  if (typeof localStorage === 'undefined' || !payload) return false;
  try {
    const raw = JSON.stringify(payload);
    localStorage.setItem(CHECKPOINT_STORAGE_KEY, raw);
    _cpCacheRaw = raw;
    _cpCacheParsed = JSON.parse(raw);
    return true;
  } catch (_) {
    return false;
  }
}

function loadPersistedCheckpoint() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CHECKPOINT_STORAGE_KEY);
    if (!raw) {
      _cpCacheRaw = null;
      _cpCacheParsed = null;
      return null;
    }
    if (raw === _cpCacheRaw && _cpCacheParsed) return _cpCacheParsed;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== CHECKPOINT_SCHEMA_VERSION || !parsed.snapshot || !parsed.bootMeta) return null;
    _cpCacheRaw = raw;
    _cpCacheParsed = parsed;
    return parsed;
  } catch (_) {
    return null;
  }
}

function clearPersistedCheckpoint(onlyMission) {
  if (typeof localStorage === 'undefined') return;
  try {
    if (onlyMission != null) {
      const cur = loadPersistedCheckpoint();
      if (cur && cur.mission !== onlyMission) return;
    }
    localStorage.removeItem(CHECKPOINT_STORAGE_KEY);
    _cpCacheRaw = null;
    _cpCacheParsed = null;
  } catch (_) { /* 무시 */ }
}

// subsys(부위 손상/화재) 안전 복제: fires[*].attacker 등 엔티티 참조는 순환 구조를 만들므로 스냅샷에서 제외
function cloneSubsysSafe(sys) {
  if (!sys || typeof sys !== 'object') return null;
  const seen = new WeakSet();
  return JSON.parse(JSON.stringify(sys, function (key, value) {
    if (key === 'attacker') return null;
    if (value && typeof value === 'object') {
      if (seen.has(value)) return undefined;
      seen.add(value);
    }
    return value;
  }));
}

function cloneEntitySnap(e) {
  return {
    id: e.id, kind: e.kind, code: e.code, slot: e.slot, side: e.side, slot1: e.slot1 || null,
    pos: e.pos.slice(), vel: (e.vel || [0, 0, 0]).slice(),
    f: e.f ? e.f.slice() : [0, 0, 1], r: e.r ? e.r.slice() : [1, 0, 0], u: e.u ? e.u.slice() : [0, 1, 0],
    alive: e.alive, hp: e.hp, hpMax: e.hpMax, radius: e.radius, t: e.t || 0,
    heat: e.heat, ab: e.ab, evade: e.evade, spd: e.spd, side9: e.side9, gunAcc: e.gunAcc, weave: e.weave,
    mslT: e.mslT, msl9T: e.msl9T, rtick: e.rtick,
    st: e.st ? Object.assign({}, e.st) : null,
    rad: e.rad ? Object.assign({}, e.rad) : null,
    wave: e.wave, hfwd: e.hfwd ? e.hfwd.slice() : null, hside: e.hside ? e.hside.slice() : null,
    form: e.form ? Object.assign({}, e.form) : null,
    sta: e.sta ? Object.assign({}, e.sta) : null,
    fast: e.fast, retreatIn: e.retreatIn, retreating: e.retreating,
    hunt: e.hunt, m3tgt: e.m3tgt, pursuer: e.pursuer, m2reinf: e.m2reinf, gLimit: e.gLimit,
    ace: e.ace, callsign: e.callsign, radarImmune: e.radarImmune, stealthLock: e.stealthLock, dircm: e.dircm,
    // X-40 / UAV / ADFX-02 / 아퀼라 / 편대원 확장 필드
    isX40: !!e.isX40, isUav: !!e.isUav, isX40TlsUav: !!e.isX40TlsUav, hasRailgun: !!e.hasRailgun,
    isAdfx02: !!e.isAdfx02, adfxPhase: e.adfxPhase || 0, isAquila: !!e.isAquila,
    rg: e.rg ? { state: 'IDLE', timer: 0, burstLeft: 0, burstT: 0, cd: Math.max(5.0, e.rg.cd || 0), aimDir: (e.f || [0, 0, -1]).slice() } : null,
    aim9RegenTimer: e.aim9RegenTimer || 0, uavSpawned: !!e.uavSpawned, uavWaveCount: e.uavWaveCount || 0,
    msgG30: !!e.msgG30, msgG15: !!e.msgG15, msgG10: !!e.msgG10,
    idx: e.idx, model: e.model, isUav45: !!e.isUav45, isSquadAlly: !!e.isSquadAlly, hasJamAura: !!e.hasJamAura,
    isCasWingman: !!e.isCasWingman, isMultiRoleWingman: !!e.isMultiRoleWingman,
    laneX: e.laneX != null ? e.laneX : null, bombType: e.bombType || null, rocketKind: e.rocketKind || null,
    rtbState: e.rtbState || null, dmgRtb: !!e.dmgRtb, rearmT: e.rearmT || 0, rearmCount: e.rearmCount || 0,
    subsys: e.subsys ? cloneSubsysSafe(e.subsys) : null,
    crippledSpin: e.crippledSpin || 0, fcsStall: e.fcsStall || 0, flameout: !!e.flameout, radomeDead: !!e.radomeDead, fcsDead: !!e.fcsDead, ejected: !!e.ejected,
    squadName: e.squadName || null, squadLabel: e.squadLabel || null, aiTier: e.aiTier || null,
    gMax: e.gMax || null, fuel: e.fuel, fuelMax: e.fuelMax, baseSt: e.baseSt ? Object.assign({}, e.baseSt) : null,
    status: e.status, gs: e.gs, wmDmg: e.wmDmg, wmCapMsg: e.wmCapMsg,
    shipType: e.shipType, name: e.name, cluster: e.cluster, state: e.state, lockT: e.lockT,
    stock: e.stock, reloadT: e.reloadT, blockT: e.blockT, zeroT: e.zeroT, lost: e.lost,
    samBurstLeft: e.samBurstLeft, samBurstT: e.samBurstT,
    essmState: e.essmState, essmLockT: e.essmLockT, essmReloadT: e.essmReloadT, essmStock: e.essmStock,
    essmBurstLeft: e.essmBurstLeft, essmBurstT: e.essmBurstT,
    ciwsMounts: e.ciwsMounts, ciwsAmmo: e.ciwsAmmo, burstT: e.burstT, pauseT: e.pauseT, coolT: e.coolT,
    essmTimer: e.essmTimer, ciwsBurstT: e.ciwsBurstT, ciwsCoolT: e.ciwsCoolT, ciwsGunAcc: e.ciwsGunAcc, warnTimer: e.warnTimer,
    friendly: e.friendly, isFriendlyAA: !!e.isFriendlyAA, grp: e.grp,
    pDmg: e.pDmg ? Object.assign({}, e.pDmg) : null, pMax: e.pMax,
    // M5.5 레이더 역원뿔 & 살보
    baseDetectR: e.baseDetectR, curDetectR: e.curDetectR, coneDeg: e.coneDeg, curConeDeg: e.curConeDeg,
    salvoLeft: e.salvoLeft || 0, salvoGapT: e.salvoGapT || 0,
    // 대잠초계기(M8)
    onStation: !!e.onStation, orbitAng: e.orbitAng || 0,
    // 대형 보스 공용 부위 필드 (AAS / Alicorn / Xanxus / Chandelier / Stonehenge)
    isAasPart: !!e.isAasPart, isSubPart: !!e.isSubPart, isXanxusPart: !!e.isXanxusPart,
    isChandelierPart: !!e.isChandelierPart, isStonehengePart: !!e.isStonehengePart,
    isShCiws: !!e.isShCiws, isChandAag: !!e.isChandAag, turretIdx: e.turretIdx != null ? e.turretIdx : null,
    partKey: e.partKey || null, partType: e.partType || null, wpnKind: e.wpnKind || null,
    samIdx: e.samIdx != null ? e.samIdx : null, hitDirRule: e.hitDirRule || null,
    relPos: e.relPos ? e.relPos.slice() : null,
    regenLeft: e.regenLeft || 0, regenTimer: e.regenTimer || 0,
    locked: !!e.locked, destroyed: !!e.destroyed,
    phase2Only: !!e.phase2Only, phase3Only: !!e.phase3Only,
    sideKey: e.sideKey || null, parentSkirt: e.parentSkirt || null,
    covered: !!e.covered, coverKey: e.coverKey || null, targetCoolKey: e.targetCoolKey || null,
    sectorDir: e.sectorDir || 0,
    rgState: e.rgState || null, rgTimer: e.rgTimer || 0, rgCd: e.rgCd || 0,
    rgAimDir: e.rgAimDir ? e.rgAimDir.slice() : null,
  };
}

function restoreEntityList(snapList, isWingmanList) {
  return (snapList || []).map((s) => {
    const e = Object.assign({}, s);
    e.pos = s.pos.slice(); e.vel = s.vel.slice();
    if (s.f) e.f = s.f.slice(); if (s.r) e.r = s.r.slice(); if (s.u) e.u = s.u.slice();
    if (s.hfwd) e.hfwd = s.hfwd.slice(); if (s.hside) e.hside = s.hside.slice();
    if (s.relPos) e.relPos = s.relPos.slice();
    if (s.rgAimDir) e.rgAimDir = s.rgAimDir.slice();
    if (s.st) e.st = Object.assign({}, s.st);
    if (s.baseSt) e.baseSt = Object.assign({}, s.baseSt);
    if (s.rad) e.rad = Object.assign({}, s.rad);
    if (s.form) e.form = Object.assign({}, s.form);
    if (s.sta) e.sta = Object.assign({}, s.sta);
    if (s.pDmg) e.pDmg = Object.assign({}, s.pDmg);
    if (s.subsys) e.subsys = cloneSubsysSafe(s.subsys);
    if (s.rg) e.rg = Object.assign({}, s.rg, { aimDir: s.rg.aimDir.slice() });
    if (isWingmanList && typeof AIRCRAFT !== 'undefined') {
      e.ac = (e.model && AIRCRAFT[e.model]) || AIRCRAFT.f15;
    }
    e.def = null; e.defs = {}; e.tgt = null;
    e.samTgt = null; e.samBurstTgt = null; e.essmTgt = null; e.essmBurstTgt = null;
    return e;
  });
}

function applyCheckpointResupply(W, P, resupplyMode) {
  if (!P || !P.ac || !resupplyMode || resupplyMode === 'none') return;

  // 공통 기체/조종사 상태 완전 회복 (G-LOC·기관포 과열·기만체/재머 쿨다운·전 서브시스템 수리)
  P.hp = P.ac.hp;
  P.gunHeat = 0; P.gunLockT = 0; P.gunOverheated = false;
  P.gStrain = 0; P.negStrain = 0; P.gLocT = 0; P.gInputMul = 1;
  P.regenT = -1; P.admmRegenT = -1; P.mpbmRegenT = -1;
  if (P.cmReady) P.cmReady.fill(0);
  if (P.jamReady) P.jamReady.fill(0);
  if (P.dircmReady) P.dircmReady.fill(0);
  if (P.iepwsReady) P.iepwsReady.fill(0);
  if (P.rg) { P.rg.state = 'IDLE'; P.rg.timer = 0; P.rg.cd = 0; }
  if (P.tls) { P.tls.state = 'IDLE'; P.tls.timer = 0; P.tls.cd = 0; }
  if (P.subsys) {
    for (const sk of Object.keys(P.subsys)) {
      if (P.subsys[sk] && typeof P.subsys[sk].hp === 'number') {
        P.subsys[sk].hp = P.subsys[sk].hpMax || 100;
        P.subsys[sk].damaged = false;
        P.subsys[sk].failed = false;
      }
    }
  }

  if (resupplyMode === 'safe') {
    // M5.5 스텔스 전술핵 침투: B61 투하 상태·수량은 보존하고 HP/연료/기만체만 안전 보정
    P.fuel = Math.max(P.fuel || 0, Math.round(P.ac.fuelLb * 0.75));
    if (typeof P.st.cm === 'number') P.st.cm = Math.max(P.st.cm, P.ac.cm || 30);
    if (typeof P.st.flare === 'number') P.st.flare = Math.max(P.st.flare, P.ac.cm || 30);
    if (typeof P.st.chaff === 'number') P.st.chaff = Math.max(P.st.chaff, P.ac.cm || 30);
    return;
  }

  // 'full' 모드 (보스·에이스 체크포인트): 현재 로드아웃 기준 무장·기만체·연료 100% 완충
  let L = null;
  if (W.mission === 6.5 && W.phase === 'M55_BOSS') {
    const aaList = loadoutsOf(P.ac, 1);
    L = aaList && aaList[0];
  } else if (W.mission === 8 && typeof getMission7Loadouts === 'function') {
    const useSurface = !!(W.sub && W.sub.phase >= 2 && !P.hasTorpedo);
    const list7 = getMission7Loadouts(P.ac, useSurface);
    L = list7[clamp(P.loadoutIdx || 0, 0, list7.length - 1)] || list7[0];
  } else {
    const effM = W.mission === 6.5 ? 1 : W.mission;
    const list = loadoutsOf(P.ac, effM);
    L = list[clamp(P.loadoutIdx || 0, 0, list.length - 1)] || list[0];
  }
  if (L) {
    P.st = loadoutStores(P.ac, L);
    P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
    P.maxAim9 = L.aim9 || P.maxAim9 || 0;
    P.maxAdmm = (L.admm || L.bmlu) || P.maxAdmm || 0;
  }
  P.fuel = P.ac.fuelLb;
  if (P.hasDropTank && !P.jettisonDone) {
    P.extFuel = P.ac.dropTankLb || 4000;
  }
}

function saveCheckpoint(W, label, opts) {
  const P = W.player;
  if (!P || !P.alive || W.isTraining) return;
  const o = opts || {};
  const resupplyMode = o.resupplyMode || (o.resupplyOnLoad ? 'full' : 'none');
  const persistent = !!o.persistent;

  // 대형 보스 객체 컴팩트 스냅샷 (parts 배열은 W.bombers 참조로 재연결하여 중복 저장 방지)
  let aasSnap = null;
  if (W.aas) {
    aasSnap = Object.assign({}, W.aas, {
      orbitCenter: W.aas.orbitCenter ? W.aas.orbitCenter.slice() : null,
      pos: W.aas.pos ? W.aas.pos.slice() : null,
      vel: W.aas.vel ? W.aas.vel.slice() : null,
      f: W.aas.f ? W.aas.f.slice() : null,
      r: W.aas.r ? W.aas.r.slice() : null,
      u: W.aas.u ? W.aas.u.slice() : null,
      tls: W.aas.tls ? { state: 'IDLE', timer: 0, cd: Math.max(3.0, W.aas.tls.cd || 0), aimDir: (W.aas.tls.aimDir || [1, 0, 0]).slice(), tgt: null } : null,
      pl: W.aas.pl ? Object.assign({}, W.aas.pl) : null,
      parts: null,
    });
  }

  let subSnap = null;
  if (W.sub) {
    subSnap = Object.assign({}, W.sub, {
      pos: W.sub.pos ? W.sub.pos.slice() : null,
      vel: W.sub.vel ? W.sub.vel.slice() : null,
      f: W.sub.f ? W.sub.f.slice() : null,
      r: W.sub.r ? W.sub.r.slice() : null,
      u: W.sub.u ? W.sub.u.slice() : null,
      searchCenter: W.sub.searchCenter ? W.sub.searchCenter.slice() : null,
      previewPos: W.sub.previewPos ? W.sub.previewPos.slice() : null,
      parts: null,
      railguns: null,
    });
  }

  let xanxusSnap = null;
  if (W.xanxus) {
    xanxusSnap = Object.assign({}, W.xanxus, {
      pos: W.xanxus.pos ? W.xanxus.pos.slice() : null,
      vel: W.xanxus.vel ? W.xanxus.vel.slice() : null,
      f: W.xanxus.f ? W.xanxus.f.slice() : null,
      r: W.xanxus.r ? W.xanxus.r.slice() : null,
      u: W.xanxus.u ? W.xanxus.u.slice() : null,
      parts: null,
      bridgePiers: W.xanxus.bridgePiers ? JSON.parse(JSON.stringify(W.xanxus.bridgePiers)) : [],
    });
  }

  let chandSnap = null;
  if (W.chandelier) {
    chandSnap = Object.assign({}, W.chandelier, {
      pos: W.chandelier.pos ? W.chandelier.pos.slice() : null,
      vel: W.chandelier.vel ? W.chandelier.vel.slice() : null,
      f: W.chandelier.f ? W.chandelier.f.slice() : null,
      r: W.chandelier.r ? W.chandelier.r.slice() : null,
      u: W.chandelier.u ? W.chandelier.u.slice() : null,
      parts: null,
    });
  }

  let shSnap = null;
  if (W.stonehenge) {
    shSnap = {
      alive: !!W.stonehenge.alive,
      t: W.stonehenge.t || 0,
      stackCount: W.stonehenge.stackCount || 0,
      destroyedCount: W.stonehenge.destroyedCount || 0,
      _cpFourTurrets: !!W.stonehenge._cpFourTurrets,
      turrets: (W.stonehenge.turrets || []).map((tr) => Object.assign({}, tr, {
        pos: tr.pos ? tr.pos.slice() : [0, 0, 0],
        aimDir: tr.aimDir ? tr.aimDir.slice() : [0, 0.5, 0.86],
        guardIds: (tr.guardIds || []).slice(),
        state: tr.disabledTimer > 0 ? 'DISABLED' : 'IDLE',
        chargeT: 0,
      })),
      parts: (W.stonehenge.parts || []).map(cloneEntitySnap),
    };
  }

  const snap = {
    mission: W.mission,
    t: W.t, phase: W.phase, wave: W.wave, waveMax: W.waveMax, kills: W.kills,
    m2Reinf: W.m2Reinf || false,
    fleetAlert: W.fleetAlert || false, fleetReinfT: W.fleetReinfT || 0,
    fleetInited: W.fleetInited || false, cvnSunkMsg: W.cvnSunkMsg || false,
    airResupplyCd: W.airResupplyCd || 0,
    order: W.order,
    wingSel: W.wingSel || 0,
    fwd: W.fwd ? W.fwd.slice() : [0, 0, -1],
    side: W.side ? W.side.slice() : [1, 0, 0],
    // M6 에이스전 & M6.5 X-40
    aceKey: W.aceKey || null,
    m5AceKey: W.m5AceKey || null,
    icbmTimer: W.icbmTimer != null ? W.icbmTimer : null,
    friendlyLost: W.friendlyLost || 0,
    altWarnT: W.altWarnT || 0,
    altReloadT: W.altReloadT || 0,
    m55NavPt: W.m55NavPt ? W.m55NavPt.slice() : null,
    m55Awacs: W.m55Awacs || null,
    // M5.5 기밀 전술핵 침투
    m45: W.m45 ? JSON.parse(JSON.stringify(W.m45)) : null,
    b61Dropped: !!W.b61Dropped,
    b61Detonated: !!W.b61Detonated,
    b61DetonationT: W.b61DetonationT != null ? W.b61DetonationT : 0,
    b61ImpactPos: W.b61ImpactPos ? W.b61ImpactPos.slice() : null,
    // M7 AAS & M8 알리콘 & M12 스톤헨지 월드 메타
    m6Elapsed: W.m6Elapsed || 0,
    m6WaveIdx: W.m6WaveIdx || 0,
    m6GrandCutscenePlayed: !!W.m6GrandCutscenePlayed,
    patrolTimer: W.patrolTimer != null ? W.patrolTimer : 3.0,
    patrolSeq: W.patrolSeq || 0,
    shZoneOpened: !!W.shZoneOpened,
    shAltBreachT: W.shAltBreachT || 0,
    aquilaSpawned: !!W.aquilaSpawned,
    aquilaEntered30km: !!W.aquilaEntered30km,
    radioDone: W.radioDone ? Object.assign({}, W.radioDone) : {},
    resupplyMode,
    player: {
      pos: P.pos.slice(), vel: P.vel.slice(),
      f: P.f.slice(), r: P.r.slice(), u: P.u.slice(), w: P.w.slice(),
      hp: P.hp, thr: P.thr, fuel: P.fuel, gear: P.gear, fcs: P.fcs, brake: P.brake, onGround: P.onGround,
      loadoutIdx: P.loadoutIdx || 0,
      st: Object.assign({}, P.st),
      wsel: P.wsel, slotMode: P.slotMode ? Object.assign({}, P.slotMode) : null, slot6Mode: P.slot6Mode || null,
      slot1: P.slot1 || null, slot2: P.slot2 || null, slot3: P.slot3 || null,
      bombType: P.bombType || null,
      maxAim9: P.maxAim9 || 0, maxAdmm: P.maxAdmm || 0,
      hasSdb: !!P.hasSdb, hasGbu31: !!P.hasGbu31, hasGbu32: !!P.hasGbu32, hasAasm: !!P.hasAasm,
      hasJsow: !!P.hasJsow, hasSpear3: !!P.hasSpear3, hasB61_13: !!P.hasB61_13,
      hasUmpk500: !!P.hasUmpk500, hasUmpk1500: !!P.hasUmpk1500, hasLs6: !!P.hasLs6,
      hasRocket: !!P.hasRocket, rocketKind: P.rocketKind || null, hasVikhr: !!P.hasVikhr, armKind: P.armKind || null,
      hasAgm: !!P.hasAgm, hasKh59: !!P.hasKh59, hasKh69: !!P.hasKh69, hasScalp: !!P.hasScalp, hasJassm: !!P.hasJassm, hasLrasm: !!P.hasLrasm, hasCheonryong: !!P.hasCheonryong, hasTaurus: !!P.hasTaurus,
      hasKh29: !!P.hasKh29, hasSlamEr: !!P.hasSlamEr, hasKh47: !!P.hasKh47,
      hasAshm: !!P.hasAshm, hasKh31p: !!P.hasKh31p, hasAargm: !!P.hasAargm,
      hasAdmm: !!P.hasAdmm, hasBmlu: !!P.hasBmlu, hasUav45: !!P.hasUav45, uavType: P.uavType || null,
      hasTorpedo: !!P.hasTorpedo, hasAsroc: !!P.hasAsroc, hasB61: !!P.hasB61,
      hasRailgun: !!P.hasRailgun, railgunSpec: P.railgunSpec ? Object.assign({}, P.railgunSpec) : null,
      hasTls: !!P.hasTls, hasIepws: !!P.hasIepws, hasMpbm: !!P.hasMpbm, twsSalvo: !!P.twsSalvo,
      regenT: P.regenT, admmRegenT: P.admmRegenT, G: P.G, gTime: P.gTime, aoa: P.aoa, jamT: P.jamT,
      jamReady: P.jamReady ? P.jamReady.slice() : null,
      cmReady: P.cmReady ? P.cmReady.slice() : null,
      dircmReady: P.dircmReady ? P.dircmReady.slice() : null,
      iepwsReady: P.iepwsReady ? P.iepwsReady.slice() : null,
      iepwsT: P.iepwsT || 0,
      bombArms: (P.bombArms || []).slice(), bombSide: P.bombSide,
      gunAcc: P.gunAcc, side9: P.side9, gunHeat: P.gunHeat, gunLockT: P.gunLockT, gunOverheated: P.gunOverheated,
      sweep: P.sweep, sweepTarget: P.sweepTarget, sweepAutoMode: P.sweepAutoMode,
      gen6Override: P.gen6Override || 'AUTO',
      ravenCoreDetached: !!P.ravenCoreDetached,
      ravenCoreDetachT: P.ravenCoreDetachT || 0,
      tvcToggle: P.tvcToggle, abToggle: P.abToggle, kh29Pt: P.kh29Pt ? P.kh29Pt.slice() : null,
      sdbPts: (P.sdbPts || []).map((pt) => pt.slice()),
      subsys: P.subsys ? cloneSubsysSafe(P.subsys) : null,
      pal: P.pal ? JSON.parse(JSON.stringify(P.pal)) : null,
      madActive: !!P.madActive, madSignal: P.madSignal || 0, madHoldT: P.madHoldT || 0,
      hasDropTank: !!P.hasDropTank, dropTankCount: P.dropTankCount || 0, extFuel: P.extFuel || 0, extFuelMax: P.extFuelMax || 0, jettisonDone: !!P.jettisonDone,
      customLoadout: P.customLoadout ? JSON.parse(JSON.stringify(P.customLoadout)) : null,
      pylonItems: P.pylonItems ? P.pylonItems.map((it) => Object.assign({}, it)) : null,
      variantAmmo: P.variantAmmo ? JSON.parse(JSON.stringify(P.variantAmmo)) : null,
      sp2Phase2Idx: W.sp2Phase2Idx != null ? W.sp2Phase2Idx : 0,
      tfrOn: !!P.tfrOn, flapMode: P.flapMode, activeFlap: P.activeFlap,
      mpbmRegenT: P.mpbmRegenT != null ? P.mpbmRegenT : -1,
      c105Mode: P.c105Mode || 'HE', c40Clip: P.c40Clip != null ? P.c40Clip : 5,
      turret: P.turret ? JSON.parse(JSON.stringify(P.turret)) : null,
    },
    bombers: (W.bombers || []).map(cloneEntitySnap),
    escorts: (W.escorts || []).map(cloneEntitySnap),
    wingmen: (W.wingmen || []).map(cloneEntitySnap),
    ground: (W.ground || []).map(cloneEntitySnap),
    allies: (W.allies || []).map(cloneEntitySnap),
    patrols: (W.patrols || []).map(cloneEntitySnap),
    aas: aasSnap,
    sub: subSnap,
    xanxus: xanxusSnap,
    chandelier: chandSnap,
    stonehenge: shSnap,
    stats: JSON.parse(JSON.stringify(W.stats || {})),
  };

  W.checkpoint = {
    saved: true,
    label,
    resupplyMode,
    persistent,
    snapshot: snap,
  };

  if (persistent) {
    const diffKey = typeof DIFF_KEY !== 'undefined' ? DIFF_KEY : 'normal';
    savePersistedCheckpoint({
      version: CHECKPOINT_SCHEMA_VERSION,
      savedAt: Date.now(),
      mission: W.mission,
      label,
      resupplyMode,
      acKey: P.ac ? P.ac.key : 'f15',
      acName: P.ac ? P.ac.name : 'F-15C',
      diffKey,
      aceKey: W.aceKey || null,
      m5AceKey: W.m5AceKey || null,
      bootMeta: {
        mission: W.mission,
        acKey: P.ac ? P.ac.key : 'f15',
        loadoutIdx: P.loadoutIdx || 0,
        dropTank: !!P.hasDropTank,
        customLoadout: P.customLoadout ? JSON.parse(JSON.stringify(P.customLoadout)) : null,
        sp2Phase2Idx: W.sp2Phase2Idx != null ? W.sp2Phase2Idx : 0,
        diffKey,
        spMode: typeof isSpMission === 'function' ? isSpMission(W.mission) : (W.mission >= 7 && W.mission !== 11),
      },
      snapshot: snap,
    });
  }

  call(W, 'CHECKPOINT SAVED', '#6cf');
  const noteStr = resupplyMode === 'full'
    ? '사망 시 Enter/C키로 이 지점에서 HP·무장 100% 보급 재개 (브라우저 이어하기 저장됨)'
    : resupplyMode === 'safe'
      ? '사망 시 Enter/C키로 이 지점에서 재개 가능 (브라우저 이어하기 저장됨)'
      : '격추 시 Enter/C키로 이 지점에서 재시작 가능 (무장 재보급 없음)';
  msg(W, `체크포인트 저장됨 [${label}] — ${noteStr}`, 5.5);
}

function loadCheckpoint(W) {
  if (!W.checkpoint || !W.checkpoint.saved || !W.checkpoint.snapshot) return false;
  const snap = W.checkpoint.snapshot;
  const P = W.player;

  if (snap.mission != null && W.mission !== snap.mission) {
    W.mission = snap.mission;
    if (typeof initMissionEnvironment === 'function') initMissionEnvironment(W);
  }
  W.t = snap.t; W.phase = snap.phase; W.wave = snap.wave; W.waveMax = snap.waveMax; W.kills = snap.kills;
  W.m2Reinf = snap.m2Reinf;
  W.fleetAlert = snap.fleetAlert; W.fleetReinfT = snap.fleetReinfT;
  W.fleetInited = snap.fleetInited; W.cvnSunkMsg = snap.cvnSunkMsg;
  W.airResupplyCd = snap.airResupplyCd;
  W.order = snap.order;
  W.wingSel = snap.wingSel || 0;
  W.fwd = snap.fwd.slice(); W.side = snap.side.slice();
  W.over = null; W.deathCause = ''; W.cutscene = null; W.flash = 0; W.outroDone = false;
  W.pendingM55Story = false;
  W.camShake = 0; W.camShakeT = 0; W.camShakeDur = 0;
  W.guidedMissile = null; W.kh29Guide = null;
  W.aceEscapeSeq = false; W.aceEscapeT = 0; W.aceEscaped = false; W.god = !!(W.opt && W.opt.god);

  // 미션별 특수 월드 필드 복원
  W.aceKey = snap.aceKey || null;
  W.m5AceKey = snap.m5AceKey || null;
  W.icbmTimer = snap.icbmTimer != null ? snap.icbmTimer : null;
  W.friendlyLost = snap.friendlyLost || 0;
  W.altWarnT = snap.altWarnT || 0;
  W.altReloadT = snap.altReloadT || 0;
  W.m55NavPt = snap.m55NavPt ? snap.m55NavPt.slice() : null;
  if (snap.m55Awacs) W.m55Awacs = snap.m55Awacs;
  W.m45 = snap.m45 ? JSON.parse(JSON.stringify(snap.m45)) : null;
  W.b61Dropped = !!snap.b61Dropped;
  W.b61Detonated = !!snap.b61Detonated;
  W.b61DetonationT = snap.b61DetonationT != null ? snap.b61DetonationT : 0;
  W.b61ImpactPos = snap.b61ImpactPos ? snap.b61ImpactPos.slice() : null;
  W.nukeWave = null;
  W.m6Elapsed = snap.m6Elapsed || 0;
  W.m6WaveIdx = snap.m6WaveIdx || 0;
  W.m6GrandCutscenePlayed = !!snap.m6GrandCutscenePlayed;
  W.patrolTimer = snap.patrolTimer != null ? snap.patrolTimer : 3.0;
  W.patrolSeq = snap.patrolSeq || 0;
  W.shZoneOpened = !!snap.shZoneOpened;
  W.shAltBreachT = snap.shAltBreachT || 0;
  W.aquilaSpawned = !!snap.aquilaSpawned;
  W.aquilaEntered30km = !!snap.aquilaEntered30km;
  W.radioDone = snap.radioDone ? Object.assign({}, snap.radioDone) : {};
  W.radioQueue = []; W.radioCur = null;

  // 비행 중이던 발사체/미사일/기만체 초기화
  W.missiles = []; W.sams = []; W.bombs = []; W.sdbs = []; W.agms = [];
  W.kh59s = []; W.kh69s = []; W.kh29s = []; W.kh47s = []; W.ashms = []; W.kh31ps = []; W.admms = []; W.rockets = []; W.vikhrs = [];
  W.mpbms = []; W.mpbmBlasts = []; W.torpedoes = []; W.asrocs = []; W.subRailBeams = []; W.shShells = []; W.shShockwaves = [];
  W.altMissiles = []; W.bullets = []; W.decoys = []; W.fx = []; W.debris = []; W.rwr = []; W.link = {};

  // 플레이어 상태 복원
  const sp = snap.player;
  P.alive = true;
  P.pos = sp.pos.slice(); P.vel = sp.vel.slice();
  P.f = sp.f.slice(); P.r = sp.r.slice(); P.u = sp.u.slice(); P.w = sp.w.slice();
  P.hp = sp.hp; P.thr = sp.thr; P.fuel = sp.fuel; P.gear = sp.gear; P.fcs = sp.fcs; P.brake = sp.brake; P.onGround = sp.onGround;
  if (sp.loadoutIdx != null) P.loadoutIdx = sp.loadoutIdx;
  P.st = Object.assign({}, sp.st);
  P.wsel = sp.wsel;
  P.slotMode = sp.slotMode ? Object.assign({}, sp.slotMode) : {};
  P.slot6Mode = sp.slot6Mode || null;
  if ('slot1' in sp) P.slot1 = sp.slot1;
  if ('slot2' in sp) P.slot2 = sp.slot2;
  if ('slot3' in sp) P.slot3 = sp.slot3;
  if ('bombType' in sp) P.bombType = sp.bombType;
  if (sp.maxAim9 != null) P.maxAim9 = sp.maxAim9;
  if (sp.maxAdmm != null) P.maxAdmm = sp.maxAdmm;
  for (const fk of ['hasSdb', 'hasGbu31', 'hasGbu32', 'hasAasm', 'hasUmpk500', 'hasUmpk1500', 'hasLs6', 'hasKggb', 'hasJsow', 'hasSpear3', 'hasB61_13', 'hasRocket', 'hasVikhr', 'hasAgm', 'hasKh59', 'hasKh69', 'hasScalp', 'hasJassm', 'hasLrasm', 'hasCheonryong', 'hasTaurus', 'hasKh29', 'hasSlamEr', 'hasKh47', 'hasAshm', 'hasKh31p', 'hasAargm', 'hasAdmm', 'hasBmlu', 'hasUav45', 'hasTorpedo', 'hasAsroc', 'hasB61', 'hasRailgun', 'hasTls', 'hasIepws', 'hasMpbm', 'twsSalvo']) {
    if (fk in sp) P[fk] = !!sp[fk];
  }
  if ('rocketKind' in sp) P.rocketKind = sp.rocketKind;
  if ('armKind' in sp) P.armKind = sp.armKind;
  P.twsSalvoQueue = [];
  if ('uavType' in sp) P.uavType = sp.uavType;
  if ('railgunSpec' in sp) P.railgunSpec = sp.railgunSpec ? Object.assign({}, sp.railgunSpec) : null;
  if (P.hasRailgun && typeof ensureRailgunState === 'function') ensureRailgunState(P, getRailgunSpec(P));
  P.regenT = sp.regenT; P.admmRegenT = sp.admmRegenT != null ? sp.admmRegenT : -1; P.G = sp.G; P.gTime = sp.gTime; P.aoa = sp.aoa; P.jamT = sp.jamT;
  P.jamReady = sp.jamReady ? sp.jamReady.slice() : null;
  P.cmReady = sp.cmReady ? sp.cmReady.slice() : null;
  P.dircmReady = sp.dircmReady ? sp.dircmReady.slice() : P.dircmReady;
  P.iepwsReady = sp.iepwsReady ? sp.iepwsReady.slice() : P.iepwsReady;
  P.iepwsT = sp.iepwsT || 0;
  P.bombArms = (sp.bombArms || []).slice(); P.bombSide = sp.bombSide;
  P.gunAcc = sp.gunAcc; P.side9 = sp.side9; P.gunHeat = sp.gunHeat; P.gunLockT = sp.gunLockT; P.gunOverheated = sp.gunOverheated;
  P.sweep = sp.sweep; P.sweepTarget = sp.sweepTarget; P.sweepAutoMode = sp.sweepAutoMode;
  P.gen6Override = sp.gen6Override || 'AUTO';
  P.ravenCoreDetached = !!sp.ravenCoreDetached;
  P.ravenCoreDetachT = sp.ravenCoreDetachT || 0;
  P.tvcToggle = sp.tvcToggle; P.abToggle = !!sp.abToggle; P.kh29Pt = sp.kh29Pt ? sp.kh29Pt.slice() : null;
  P.sdbPts = (sp.sdbPts || []).map((pt) => pt.slice());
  if (sp.subsys) P.subsys = cloneSubsysSafe(sp.subsys);
  if ('pal' in sp) P.pal = sp.pal ? JSON.parse(JSON.stringify(sp.pal)) : null;
  P.madActive = !!sp.madActive; P.madSignal = sp.madSignal || 0; P.madHoldT = sp.madHoldT || 0;
  P.hasDropTank = !!sp.hasDropTank; P.dropTankCount = sp.dropTankCount != null ? sp.dropTankCount : (P.hasDropTank ? (DROP_TANK_SPEC.count || 2) : 0);
  P.extFuel = sp.extFuel || 0; P.extFuelMax = sp.extFuelMax != null ? sp.extFuelMax : (P.hasDropTank ? DROP_TANK_SPEC.totalFuelLb : 0); P.jettisonDone = !!sp.jettisonDone;
  if ('customLoadout' in sp) P.customLoadout = sp.customLoadout ? JSON.parse(JSON.stringify(sp.customLoadout)) : null;
  if ('pylonItems' in sp) P.pylonItems = sp.pylonItems ? sp.pylonItems.map((it) => Object.assign({}, it)) : null;
  if ('variantAmmo' in sp) P.variantAmmo = sp.variantAmmo ? JSON.parse(JSON.stringify(sp.variantAmmo)) : null;
  if (sp.sp2Phase2Idx != null) W.sp2Phase2Idx = sp.sp2Phase2Idx;
  if (P.pylonItems) recalcPlayerPylonState(P);
  P.tfrOn = !!sp.tfrOn; if (sp.flapMode) P.flapMode = sp.flapMode; if (sp.activeFlap) P.activeFlap = sp.activeFlap;
  P.mpbmRegenT = sp.mpbmRegenT != null ? sp.mpbmRegenT : -1;
  P.c105Mode = sp.c105Mode || 'HE'; P.c40Clip = sp.c40Clip != null ? sp.c40Clip : 5;
  if (sp.turret) P.turret = JSON.parse(JSON.stringify(sp.turret));
  P.radar = { mode: 'RWS', tgt: null, tracks: {}, timer: 0, sttSet: [] };
  P.irLockT = 0; P.irLockPrev = null; P._fuelMsg = 0;

  // 월드 엔티티 복원
  W.bombers = restoreEntityList(snap.bombers, false);
  W.escorts = restoreEntityList(snap.escorts, false);
  W.wingmen = restoreEntityList(snap.wingmen, true);
  W.ground = restoreEntityList(snap.ground, false);
  W.allies = restoreEntityList(snap.allies, false);
  W.patrols = restoreEntityList(snap.patrols, false);
  W.silo = W.ground.find((g) => g.kind === 'silo') || null;
  W.redTarget = W.ground.find((g) => g.kind === 'redtarget') || null;
  W.carrier = W.allies.find((a) => a.shipType === 'cvn' && a.friendly) || null;

  // 대형 보스 객체 복원 및 parts 참조 재연결
  if (snap.aas) {
    W.aas = Object.assign({}, snap.aas, {
      orbitCenter: snap.aas.orbitCenter ? snap.aas.orbitCenter.slice() : [0, 4000, 14500],
      pos: snap.aas.pos ? snap.aas.pos.slice() : [0, 4000, 0],
      vel: snap.aas.vel ? snap.aas.vel.slice() : [200, 0, 0],
      f: snap.aas.f ? snap.aas.f.slice() : [1, 0, 0],
      r: snap.aas.r ? snap.aas.r.slice() : [0, 0, -1],
      u: snap.aas.u ? snap.aas.u.slice() : [0, 1, 0],
      tls: snap.aas.tls ? Object.assign({}, snap.aas.tls, { aimDir: (snap.aas.tls.aimDir || [1, 0, 0]).slice(), tgt: null }) : null,
      pl: snap.aas.pl ? Object.assign({}, snap.aas.pl) : { burstT: 0, pauseT: 0.5, gunAcc: 0 },
      parts: W.bombers.filter((b) => b.isAasPart && !b.isXanxusPart && !b.isChandelierPart),
    });
  } else {
    W.aas = null;
  }

  if (snap.sub) {
    W.sub = Object.assign({}, snap.sub, {
      pos: snap.sub.pos ? snap.sub.pos.slice() : [0, 0, 20000],
      vel: snap.sub.vel ? snap.sub.vel.slice() : [0, 0, -10],
      f: snap.sub.f ? snap.sub.f.slice() : [0, 0, -1],
      r: snap.sub.r ? snap.sub.r.slice() : [-1, 0, 0],
      u: snap.sub.u ? snap.sub.u.slice() : [0, 1, 0],
      searchCenter: snap.sub.searchCenter ? snap.sub.searchCenter.slice() : null,
      previewPos: snap.sub.previewPos ? snap.sub.previewPos.slice() : null,
      parts: W.bombers.filter((b) => b.isSubPart),
      railguns: [],
    });
  } else {
    W.sub = null;
  }

  if (snap.xanxus) {
    W.xanxus = Object.assign({}, snap.xanxus, {
      pos: snap.xanxus.pos ? snap.xanxus.pos.slice() : [0, 0, 18000],
      vel: snap.xanxus.vel ? snap.xanxus.vel.slice() : [0, 0, -10],
      f: snap.xanxus.f ? snap.xanxus.f.slice() : [0, 0, -1],
      r: snap.xanxus.r ? snap.xanxus.r.slice() : [-1, 0, 0],
      u: snap.xanxus.u ? snap.xanxus.u.slice() : [0, 1, 0],
      parts: W.bombers.filter((b) => b.isXanxusPart),
      bridgePiers: snap.xanxus.bridgePiers ? JSON.parse(JSON.stringify(snap.xanxus.bridgePiers)) : [],
    });
  } else {
    W.xanxus = null;
  }

  if (snap.chandelier) {
    W.chandelier = Object.assign({}, snap.chandelier, {
      pos: snap.chandelier.pos ? snap.chandelier.pos.slice() : [0, 0, 18000],
      vel: snap.chandelier.vel ? snap.chandelier.vel.slice() : [0, 0, 0],
      f: snap.chandelier.f ? snap.chandelier.f.slice() : [0, 0, -1],
      r: snap.chandelier.r ? snap.chandelier.r.slice() : [-1, 0, 0],
      u: snap.chandelier.u ? snap.chandelier.u.slice() : [0, 1, 0],
      parts: W.bombers.filter((b) => b.isChandelierPart),
    });
  } else {
    W.chandelier = null;
  }

  if (snap.stonehenge) {
    W.stonehenge = {
      alive: !!snap.stonehenge.alive,
      t: snap.stonehenge.t || 0,
      stackCount: snap.stonehenge.stackCount || 0,
      destroyedCount: snap.stonehenge.destroyedCount || 0,
      _cpFourTurrets: !!snap.stonehenge._cpFourTurrets,
      turrets: (snap.stonehenge.turrets || []).map((tr) => Object.assign({}, tr, {
        pos: tr.pos ? tr.pos.slice() : [0, 0, 0],
        aimDir: tr.aimDir ? tr.aimDir.slice() : [0, 0.5, 0.86],
        guardIds: (tr.guardIds || []).slice(),
      })),
      parts: restoreEntityList(snap.stonehenge.parts, false),
    };
  } else {
    W.stonehenge = null;
  }

  // 보스·에이스 체크포인트 100% 보급 적용 (W.sub/W.aas 복원 이후 실행해 페이즈별 로드아웃 정확 판정)
  const rMode = snap.resupplyMode || W.checkpoint.resupplyMode || 'none';
  applyCheckpointResupply(W, P, rMode);

  W.stats = JSON.parse(JSON.stringify(snap.stats || {}));

  call(W, rMode === 'full' ? 'CHECKPOINT LOADED — 100% RESUPPLIED' : 'CHECKPOINT LOADED', rMode === 'full' ? '#7dff8a' : '#6cf');
  const loadNote = rMode === 'full'
    ? '기체 HP · 연료 · 기만체 및 무장 100% 보급 완료! 작전을 재개합니다.'
    : rMode === 'safe'
      ? '기체 HP · 연료 안전 보정 완료! 저장 시점 은신/임무 상태로 작전을 재개합니다.'
      : '저장 시점의 잔여 무장으로 작전을 재개합니다.';
  msg(W, `체크포인트 복원 완료 [${W.checkpoint.label}] — ${loadNote}`, 5);
  return true;
}

function isEmitterLockingPlayer(W, g, P) {
  if (!g || !g.alive || (g.kind !== 'sam' && g.kind !== 'ship')) return false;
  if (g.kind === 'sam' && g.state === 'LOCK') return true;
  if (g.kind === 'ship' && ((g.state === 'LOCK' && g.samTgt === P) || (g.essmState === 'LOCK' && g.essmTgt === P))) return true;
  // 이미 발사되어 나를 향해 날아오는 반능동(SARH) 함대공/지대공 미사일을 유도(조명) 중인 발사대도 전파 발신원으로 인정
  if ((W.sams || []).some((s) => s.alive && !s.lost && s.site === g && s.orig === P)) return true;
  return false;
}

function findArmEmitter(W, P) {
  if (!P || !P.alive) return null;
  const S = armSpec(P);
  const dir = P.seekDir || P.f;
  let best = null, bestScore = Infinity;
  // 1) 나를 락온/유도 중인 활성 레이더 발신원 우선 탐색 (Kh-31P 및 AGM-88G 공통)
  const armPool = [...(W.ground || []), ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : [])];
  for (const g of armPool) {
    if (!g.isSubPart && !isEmitterLockingPlayer(W, g, P)) continue;
    if (g.isSubPart && g.wpnKind !== 'sm2' && g.wpnKind !== 'ciws' && g.wpnKind !== 'railgun' && !P.hasAargm) continue;
    const d = V.dist(g.pos, P.pos);
    if (d > S.range) continue;
    const ang = V.angle(V.sub(g.pos, P.pos), dir);
    if (ang > 75 * D2R) continue;
    const inFlight = (W.kh31ps || []).filter((m) => m.alive && m.target === g).length;
    const score = ang * 20000 + d * 0.4 + inFlight * 35000;
    if (score < bestScore) { best = g; bestScore = score; }
  }
  // 1-B) 공대공 대레이더(AIR-ARM): 재밍 방사 중인 적 전자전기(EA-18G/J-16D/Tornado ECR 등) 및 레이더 가동 적 AWACS 포착!
  for (const e of (W.escorts || [])) {
    if (!e || !e.alive || e.isFriendly) continue;
    const isAirRad = !!(e.ewActive || (e.jamT || 0) > 0 || e.isAwacs || e.isAwacsPlayer);
    if (!isAirRad) continue;
    const d = V.dist(e.pos, P.pos);
    if (d > S.range * 1.1) continue;
    const ang = V.angle(V.sub(e.pos, P.pos), dir);
    if (ang > 68 * D2R) continue;
    const inFlight = (W.kh31ps || []).filter((m) => m.alive && m.target === e).length;
    const score = ang * 19000 + d * 0.35 + inFlight * 35000;
    if (score < bestScore) { best = e; bestScore = score; }
  }
  if (best) return best;

  // 2) AGM-88G AARGM-ER 전용 다중모드(INS/GPS + 밀리미터파 능동 레이더 시커):
  //    적 레이더가 꺼져 있어도 전술 지도(M키) 지정 좌표 근처 표적이나 기수 전방(±65°)의 적 함선/SAM/사일로/대공포를 즉시 포착!
  if (P.hasAargm) {
    if (P.kh29Pt) {
      const dPin = V.dist(P.kh29Pt, P.pos);
      if (dPin <= S.range) {
        let nearG = null, nearD = 2500;
        for (const g of (W.ground || [])) {
          if (!g.alive || g.friendly) continue;
          const dg = Math.hypot(g.pos[0] - P.kh29Pt[0], g.pos[2] - P.kh29Pt[2]);
          if (dg < nearD) { nearG = g; nearD = dg; }
        }
        if (nearG) return nearG;
        return { alive: true, pos: P.kh29Pt.slice(), name: 'GPS 지정 좌표', isCoord: true };
      }
    }
    const aargmPool = [...(W.ground || []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
    for (const g of aargmPool) {
      if (!g.alive || g.friendly) continue;
      const d = V.dist(g.pos, P.pos);
      if (d > S.range) continue;
      const ang = V.angle(V.sub(g.pos, P.pos), dir);
      if (ang > 65 * D2R) continue;
      const inFlight = (W.kh31ps || []).filter((m) => m.alive && m.target === g).length;
      const priority = (g.kind === 'ship' || g.kind === 'sam' || g.kind === 'silo') ? 0 : 12000;
      const score = priority + ang * 22000 + d * 0.35 + inFlight * 35000;
      if (score < bestScore) { best = g; bestScore = score; }
    }
  }
  return best;
}

function fireKh31p(W) {
  const P = W.player; if (!P.alive) return;
  const S = armSpec(P);
  if ((P.st.kh31p || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  const tgt = findArmEmitter(W, P);
  if (!tgt) {
    msg(W, P.hasAargm
      ? `${S.name}: 전방 ±65° 내 적 지상/함선 표적을 바라보거나 전술 맵(M)에서 좌표를 지정하세요`
      : `${S.name}: 현재 나를 락온/유도 중인 적 레이더(SAM/함선) 전파가 없습니다! (적 락온 시 발사 가능)`, 2.5);
    return;
  }
  const armKey = P.hasAargm ? 'aargm' : (P.armKind || 'kh31p');
  const sideArm = (P.bombSide = -(P.bombSide || 1));
  const relArm = consumePylonStore(P, 'arm', armKey, sideArm);
  const mntArm = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'arm', armKey, relArm, sideArm) : null;
  const isAirEmitter = !!(tgt && tgt.vel && (tgt.ewActive || (tgt.jamT || 0) > 0 || tgt.isAwacs || tgt.isAwacsPlayer));
  const m = {
    id: ++_id, type: armKey, name: S.name, spec: S, owner: P,
    hp: S.hp, hpMax: S.hp, radius: 4, hitRadius: isAirEmitter ? Math.max(38, S.hitRadius || 38) : S.hitRadius,
    weavePhase: rnd() * Math.PI * 2,
    pos: mntArm ? mntArm.pos : V.madd(V.madd(P.pos, P.f, 8), P.u, -1.0),
    vel: V.add(V.madd(P.vel, P.f, 45 + (typeof calcSupersonicLaunchBonus === 'function' ? calcSupersonicLaunchBonus(P.ac, V.len(P.vel), P.pos[1]).bonusVel : 0)), mntArm ? (mntArm.ejectVel || [0, 0, 0]) : [0, 0, 0]),
    mountType: mntArm ? mntArm.mountType : 'underwing', stationId: mntArm ? mntArm.stationId : null,
    target: tgt, lastKnownPos: tgt.pos.slice(), emitting: true, isAirTarget: isAirEmitter, radiating: false, passiveArm: true,
    t: 0, alive: true, trail: []
  };
  if (!W.kh31ps) W.kh31ps = [];
  W.kh31ps.push(m); P.st.kh31p--;
  if (P.variantAmmo && P.variantAmmo.arm && P.variantAmmo.arm[armKey] != null) {
    P.variantAmmo.arm[armKey] = Math.max(0, P.variantAmmo.arm[armKey] - 1);
  }
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  call(W, isAirEmitter ? `MAGNUM AIR-ARM (${S.name})` : `MAGNUM (${S.name} AWAY)`, isAirEmitter ? '#ff9a55' : '#ff5');
  msg(W, isAirEmitter
    ? `${S.name} 공대공 대레이더 발사! [${tgt.callsign || tgt.name || 'EMITTER'}] 재밍/레이더원 수동 역추적 (적 RWR 무경고)`
    : `${S.name} 발사! [${tgt.name || (tgt.kind ? tgt.kind.toUpperCase() : 'TGT')}] 대레이더 추적 개시`, 3.5);
}

function stepKh31pMissile(W, a, dt) {
  const S = a.spec || KH31P;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  const highAlt = S.highAlt || 6000;
  const altFrac = clamp(a.pos[1] / highAlt, 0, 1);
  const maxSpdAtAlt = (S.speedSea != null && S.speedHigh != null)
    ? (S.speedSea + (S.speedHigh - S.speedSea) * altFrac)
    : S.speed;
  if (spd < maxSpdAtAlt) spd = Math.min(maxSpdAtAlt, spd + S.accel * dt);
  else spd = Math.max(maxSpdAtAlt, spd - 85 * dt);

  const P = W.player;
  // 발신원이 살아있고 전파를 방사 중이거나 AGM-88G AARGM-ER(INS/GPS + 능동 밀리미터파 레이더 시커)이면 실시간 위치를 지속 갱신
  // ACE+ SAM EMCON 간헐 소등 시: Kh-31P는 마지막 좌표 기반 INS 기억 비행(±18~28m CEP 편차 발생), AARGM-ER은 MMW 종말 시커로 소등 포대 정밀 추적 유지!
  if (a.target && a.target.alive) {
    if (a.isAirTarget) {
      const airEmitting = (a.type === 'aargm') || !!(a.target.ewActive || (a.target.jamT || 0) > 0 || a.target.isAwacs || a.target.isAwacsPlayer);
      a.emitting = airEmitting;
      if (airEmitting) {
        const dAir = V.dist(a.pos, a.target.pos);
        const leadT = clamp(dAir / Math.max(250, spd), 0, 2.6);
        a.lastKnownPos = V.madd(a.target.pos, a.target.vel || [0, 0, 0], leadT * 0.72);
        if (dAir <= (a.hitRadius || 38)) {
          a.alive = false;
          if (typeof hurt === 'function') hurt(W, a.target, (S.dmg || 260) * 1.15, `AIR-ARM ${S.name}`);
          if (W.fx) W.fx.push({ type: 'exp', pos: a.target.pos.slice(), t: 0, dur: 0.9, r: 42 });
          if (typeof call === 'function') call(W, `💥 AIR-ARM HIT [${a.target.callsign || a.target.code || 'EMITTER'}]!`, '#ff9a55');
          return;
        }
      }
    } else {
      const emconDark = (a.target.emconOffT || 0) > 0;
      a.emitting = (a.type === 'aargm') || (!emconDark && (isEmitterLockingPlayer(W, a.target, P) || a.target.state === 'SEARCH' || a.target.state === 'LOCK'));
      if (a.emitting) {
        a.lastKnownPos = a.target.pos.slice();
        a._emconScattered = false;
      } else if (emconDark && a.type !== 'aargm' && !a._emconScattered) {
        a._emconScattered = true;
        const cep = 18 + rnd() * 10;
        const th = rnd() * Math.PI * 2;
        a.lastKnownPos = [a.lastKnownPos[0] + Math.cos(th) * cep, a.lastKnownPos[1], a.lastKnownPos[2] + Math.sin(th) * cep];
      }
    }
  } else {
    a.emitting = false;
  }

  const aimBase = (a.target && a.target.alive && a.emitting && !a.isAirTarget) ? a.target.pos : a.lastKnownPos;
  const dTgt = V.dist(aimBase, a.pos);

  // 표적 주변 및 비행 경로상에 산악/지형 장애물이 있는지 검사 (해수면=0 위주로 평탄할 때만 종말 회피기동 수행)
  let nearTerrain = terrainH(aimBase[0], aimBase[2]) > 5 || terrainH(a.pos[0], a.pos[2]) > 5;
  if (!nearTerrain && dTgt < S.weaveRange) {
    for (const f of [0.25, 0.5, 0.75]) {
      const mx = a.pos[0] + (aimBase[0] - a.pos[0]) * f, mz = a.pos[2] + (aimBase[2] - a.pos[2]) * f;
      if (terrainH(mx, mz) > 5) { nearTerrain = true; break; }
    }
  }

  // 중거리 구간 및 산악 지형에서는 지형 충돌 방지를 위해 고도 여유를 확보하며 직선/상부 타격 유도
  let aimPt = [aimBase[0], aimBase[1] + 2, aimBase[2]];
  const groundY = Math.max(terrainH(a.pos[0], a.pos[2]), 0);
  if (dTgt > 4500) {
    aimPt[1] = Math.max(aimPt[1], groundY + 140);
  } else if (nearTerrain && dTgt > 450) {
    // 산악 지형(미션 2 등)에 위치한 지상 SAM 타격 시 능선에 박지 않도록 전방 지형보다 높은 고도를 유지하며 내려꽂음
    const lookX = a.pos[0] + dir[0] * Math.min(dTgt * 0.5, 900), lookZ = a.pos[2] + dir[2] * Math.min(dTgt * 0.5, 900);
    const clearH = Math.max(groundY, terrainH(lookX, lookZ)) + 65;
    if (a.pos[1] < clearH) aimPt[1] = Math.max(aimPt[1], clearH + 40);
  }

  let wantDir = V.norm(V.sub(aimPt, a.pos));
  // 종말 회피 기동(Weave)은 주변에 지형 장애물이 없는 개활지/해상(함선 타격 등)에서만 수행
  if (!nearTerrain && dTgt < S.weaveRange && dTgt > 350) {
    const env = clamp((dTgt - 350) / 1400, 0, 1);
    const wAng = Math.sin(a.t * S.weaveFreq + (a.weavePhase || 0)) * S.weaveDeg * D2R * env;
    const vAng = Math.cos(a.t * S.weaveFreq * 0.8 + (a.weavePhase || 0)) * (S.weaveDeg * 0.35) * D2R * env;
    wantDir = rotV(wantDir, [0, 1, 0], wAng);
    const rt = V.norm(V.cross([0, 1, 0], wantDir));
    wantDir = V.norm(rotV(wantDir, rt, vAng));
  }

  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
  const maxTurn = ((dTgt < S.weaveRange) ? S.turn * 1.5 : S.turn) * D2R * dt;
  dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 45) a.trail.shift();
  }

  const armKey = a.type === 'aargm' ? 'aargm' : 'kh31p';
  // 좌표 지정 발사 시 목표 좌표 도달 판정
  if (a.target && a.target.isCoord && V.dist(a.pos, a.lastKnownPos) <= S.radius) {
    a.alive = false;
    W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
    let hitC = 0;
    for (const o of W.ground) {
      if (o.alive && V.dist(o.pos, a.pos) <= S.radius * 2.2) {
        const mMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(armKey, o) : 1.0;
        hurt(W, o, S.dmg * mMul, S.name); hitC++;
      }
    }
    if (hitC > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
    return;
  }
  // 지상/해상 표적 및 부상 잠수함 부위 명중 판정 (스윕 판정)
  const armHitPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of armHitPool) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 15) + S.radius) {
      a.alive = false;
      if (W.stats && W.stats.hits) W.stats.hits.agm++;
      W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
      const mMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(armKey, g) : 1.0;
      hurt(W, g, S.dmg * mMul, S.name);
      // 주변 밀집 대공포(AAG)에도 파편 스플래시 피해 부여
      for (const o of W.ground) {
        if (o !== g && o.alive && V.dist(o.pos, g.pos) <= S.radius * 2.2) {
          const oMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(armKey, o) : 1.0;
          hurt(W, o, S.dmg * 0.5 * oMul, S.name);
        }
      }
      return;
    }
  }

  // 지면/해수면 충돌 또는 수명 종료
  if (a.pos[1] <= terrainH(a.pos[0], a.pos[2])) {
    a.alive = false;
    W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
    return;
  }
  if (a.t > S.life) { a.alive = false; msg(W, `${S.name} 연료 소진`, 2); }
}

function triggerScenarioEvent(W, eventKey, clearExisting) {
  if (!W || W.isTraining || W.isMultiplayer || typeof SCENARIO === 'undefined') return;
  W.radioDone = W.radioDone || {};
  if (W.radioDone[eventKey]) return;
  W.radioDone[eventKey] = true;
  const S = SCENARIO[W.mission];
  if (!S || !S.ingame || !S.ingame[eventKey]) return;
  if (!W.radioQueue) W.radioQueue = [];
  if (clearExisting) { W.radioQueue = []; W.radioCur = null; }
  else if (W.radioCur && W.radioCur.isOmegaIntercept) { W.radioCur = null; }
  for (const [spk, tx, dur] of S.ingame[eventKey]) {
    const realSpk = formatLineText(spk, W);
    const m = speakerMeta(realSpk);
    const text = formatLineText(tx, W);
    const d = dur || clamp(2.8 + text.length * 0.055, 3.2, 6.0);
    W.radioQueue.push({ speaker: m.name, role: m.role, col: m.col, text, dur: d, maxDur: d });
  }
}

function stepRadio(W, dt) {
  if (!W || W.isTraining || W.isMultiplayer || typeof SCENARIO === 'undefined') return;
  W.radioDone = W.radioDone || {};
  if (!W.radioQueue) W.radioQueue = [];

  // 1. 미션 시작 직후 기본 'start' 무전 트리거
  if (!W.radioDone.start && W.t > 0.4) {
    triggerScenarioEvent(W, 'start');
    // 공중 시작 옵션(?start=air)으로 이미 이륙 상태인 경우 airborne도 이어서 큐에 등록
    if ((W.mission === 1 || W.mission === 2) && W.phase !== 'TAKEOFF') {
      triggerScenarioEvent(W, 'airborne');
    }
  }

  // 2. 미션별 진행 상황 감시 트리거
  const P = W.player;
  if (W.mission === 1) {
    if (W.phase === 'INTERCEPT' && !W.radioDone.airborne) triggerScenarioEvent(W, 'airborne', true);
    if (W.wave === 2 && !W.radioDone.wave2) triggerScenarioEvent(W, 'wave2', true);
    if (W.wave === 3 && !W.radioDone.wave3) triggerScenarioEvent(W, 'wave3', true);
  } else if (W.mission === 2) {
    if (W.phase === 'STRIKE' && !W.radioDone.airborne) triggerScenarioEvent(W, 'airborne', true);
    const totalG = W.ground.length, deadG = W.ground.filter((g) => !g.alive).length;
    if (deadG >= 1 && !W.radioDone.firstGroundKill) triggerScenarioEvent(W, 'firstGroundKill');
    if (totalG > 0 && deadG >= Math.ceil(totalG * 0.45) && !W.radioDone.halfGroundKill) triggerScenarioEvent(W, 'halfGroundKill');
    if (W.m2Reinf && !W.radioDone.reinforce) triggerScenarioEvent(W, 'reinforce', true);
} else if (W.mission === 4) {
    // start 대사가 완전히 끝났는지 확인
    const isStartDone = W.radioDone.start && !W.radioCur && W.radioQueue.length === 0;
    
    if (isStartDone && !W.radioDone.tengriSpawn) {
      // 1. 첫 브리핑 무전이 끝나자마자 럭스 루나에 즉시 재생!
      if (!W.tengriMusicStarted) {
        W.tengriMusicStarted = true;
        W.tengriMusicDelay = 3; // 대사만 대기시킬 텀
        if (typeof BGM !== 'undefined') {
          BGM.playTrack('lux_lunae', { startTime: 0, fadeIn: 0.7, restart: true });
        }
      }
      
      // 2. 음악은 이미 울리는 상태에서, 지정한 텀(3초) 뒤에 대사 출력 시작
      W.tengriMusicDelay -= dt;
      if (W.tengriMusicDelay <= 0 && !W.tengriDialogueTriggered) {
        W.tengriDialogueTriggered = true;
        triggerScenarioEvent(W, 'tengriSpawn', true);
      }
    }
    
    for (const e of W.escorts) {
      if (e.alive && !e.isTengri) e.isTengri = true;
    }
  }else if (W.mission === 5) {
    if (W.phase === 'RETREAT' && !W.radioDone.retreat) triggerScenarioEvent(W, 'retreat', true);
    if (W.phase === 'LANDING' && !W.radioDone.landing) triggerScenarioEvent(W, 'landing', true);
  } else if (W.mission === 6 && P && P.alive) {
    if (W.phase === 'CANYON') {
      if (P.pos[2] >= MISSION4.entryDist && !W.radioDone.canyonAlpha) triggerScenarioEvent(W, 'canyonAlpha', true);
      if (P.pos[2] >= MISSION4.totalDist * 0.5 && !W.radioDone.canyonBeta) triggerScenarioEvent(W, 'canyonBeta', true);
      if (P.pos[2] >= MISSION4.totalDist - 8500 && !W.radioDone.canyonTheta) triggerScenarioEvent(W, 'canyonTheta', true);
    } else if (W.phase === 'RETREAT') {
      if (!W.radioDone.siloDestroyed) triggerScenarioEvent(W, 'siloDestroyed', true);
      if (P.pos[2] <= MISSION4.totalDist * 0.80 && !W.radioDone.retreat1) triggerScenarioEvent(W, 'retreat1', true);
      if (P.pos[2] <= MISSION4.totalDist * 0.58 && !W.radioDone.retreat2) triggerScenarioEvent(W, 'retreat2', true);
      if (P.pos[2] <= MISSION4.totalDist * 0.36 && !W.radioDone.retreat3) triggerScenarioEvent(W, 'retreat3', true);
      if (P.pos[2] <= MISSION4.totalDist * 0.18 && !W.radioDone.retreat4) {
        W.radioDone.retreat4 = true;
        const br = typeof aceBranch === 'function' ? aceBranch(W) : null;
        if (br) triggerScenarioEvent(W, 'retreat4_' + br, true);
      }
    } else if (W.phase === 'ACE' && W.aceKey) {
      const ace = W.escorts.find((e) => e.alive && e.ace === W.aceKey);
      if (ace) {
        if (ace.hp <= ace.hpMax * 0.70 && !W.radioDone['aceHit_' + W.aceKey]) triggerScenarioEvent(W, 'aceHit_' + W.aceKey, true);
        if (ace.hp <= ace.hpMax * 0.36 && !W.radioDone['aceLow_' + W.aceKey]) triggerScenarioEvent(W, 'aceLow_' + W.aceKey, true);
      }
    }
  }

  // 3. 현재 재생 중인 무전 타이머 감소 및 다음 무전 꺼내기 (스토리 무전 대기 시 적 AWACS 감청 즉시 양보)
  if (W.radioCur && W.radioCur.isOmegaIntercept && W.radioQueue.length > 0) {
    W.radioCur = null;
  }
  if (W.radioCur) {
    W.radioCur.dur -= dt;
    if (W.radioCur.dur <= 0) W.radioCur = null;
  }
  if (!W.radioCur && W.radioQueue.length > 0) {
    W.radioCur = W.radioQueue.shift();
    if (typeof BGM !== 'undefined' && W.radioCur) {
      BGM.onRadioLine(W, W.radioCur);
    }
  }
}

function getRailgunSpec(u) {
  return (u && (u.railgunSpec || (u.ac && u.ac.railgunSpec))) || RAILGUN;
}

function ensureRailgunState(u, RSPEC) {
  const ch = (RSPEC && RSPEC.charges > 1) ? RSPEC.charges : 1;
  const magMax = (RSPEC && RSPEC.magSize > 0) ? RSPEC.magSize : 0;
  if (!u.rg) {
    u.rg = {
      state: 'IDLE', timer: 0, burstLeft: 0, burstT: 0, cd: 0,
      chargeCds: ch > 1 ? Array(ch).fill(0) : null,
      magAmmo: magMax, magMax, magReloading: false,
      holdT: 0, chargedShots: 0, totalBurst: 0, shotsFired: 0, finisherWait: false,
      barrelSide: -1,
      aimDir: (u.f || [0, 0, 1]).slice(),
    };
  } else {
    if (ch > 1 && (!Array.isArray(u.rg.chargeCds) || u.rg.chargeCds.length !== ch)) {
      u.rg.chargeCds = Array(ch).fill(0);
    } else if (ch <= 1 && u.rg.chargeCds) {
      u.rg.chargeCds = null;
    }
    if (magMax > 0 && (u.rg.magMax !== magMax || u.rg.magAmmo == null)) {
      u.rg.magMax = magMax;
      u.rg.magAmmo = magMax;
      u.rg.magReloading = false;
    }
    if (u.rg.barrelSide == null) u.rg.barrelSide = -1;
  }
  return u.rg;
}

function calcRailgunDamageAtDist(RSPEC, distM, isFinisher) {
  let dDmg = (isFinisher && RSPEC.finisherDmg != null) ? RSPEC.finisherDmg : RSPEC.directDmg;
  let gDmg = RSPEC.grazeDmg;
  if (RSPEC.falloffStart != null && RSPEC.falloffEnd != null && RSPEC.minDirectDmg != null) {
    const span = Math.max(1, RSPEC.falloffEnd - RSPEC.falloffStart);
    const f = clamp((distM - RSPEC.falloffStart) / span, 0, 1);
    dDmg = Math.round(dDmg + (RSPEC.minDirectDmg - dDmg) * f);
    const minG = RSPEC.minGrazeDmg != null ? RSPEC.minGrazeDmg : Math.round(gDmg * (RSPEC.minDirectDmg / Math.max(1, RSPEC.directDmg)));
    gDmg = Math.round(gDmg + (minG - gDmg) * f);
  }
  return { directDmg: dDmg, grazeDmg: gDmg };
}

function calcRailgunAimDir(shooter, tgt) {
  if (!tgt || !tgt.alive) return shooter.f.slice();
  const RSPEC = getRailgunSpec(shooter);
  const rel = V.sub(tgt.pos, shooter.pos), d = V.len(rel);
  const tof = d / RSPEC.muzzle;
  let leadPt = V.madd(tgt.pos, V.sub(tgt.vel || ZERO, shooter.vel || ZERO), tof);

  // [에이스 AI 전용] 플레이어 예측 위치에서 미세하게 틀어진 오프셋 조준
  if (shooter.kind !== 'player') {
    const seed = (shooter.rg && shooter.rg.biasSeed != null) ? shooter.rg.biasSeed : (shooter.id || 1);
    const tOsc = (shooter.t || 0) * 1.15 + seed;
    const errMag = 18 + d * 0.0016;
    const perpR = shooter.r || [1, 0, 0];
    const perpU = shooter.u || [0, 1, 0];
    leadPt = V.add(
      leadPt,
      V.add(V.mul(perpR, Math.cos(tOsc) * errMag), V.mul(perpU, Math.sin(tOsc * 0.85) * errMag * 0.85))
    );
  }

  return V.norm(V.sub(leadPt, shooter.pos));
}

function startPlayerRailgun(W) {
  const P = W.player;
  if (!P || !P.alive || !(P.hasRailgun || (P.ac && P.ac.hasRailgun))) return;
  const RSPEC = getRailgunSpec(P);
  const rg = ensureRailgunState(P, RSPEC);
  if (RSPEC.magSize > 0 && rg.magReloading) {
    msg(W, `${RSPEC.name} 탄창 전체 재장전 중 (${rg.cd.toFixed(1)}s 남음)`, 1.5);
    return;
  }
  const hasReadyCharge = Array.isArray(rg.chargeCds) ? rg.chargeCds.some((c) => c <= 0) : (rg.cd <= 0);
  if (!hasReadyCharge) {
    const rem = Array.isArray(rg.chargeCds) ? Math.min(...rg.chargeCds) : rg.cd;
    msg(W, `${RSPEC.name} 냉각·재장전 중 (${rem.toFixed(1)}s 남음)`, 1.5);
    return;
  }
  if (rg.state !== 'IDLE') {
    if (rg.state !== 'HOLD_CHARGE') msg(W, `${RSPEC.name} 조준·차징 진행 중입니다`, 1.2);
    return;
  }
  const t = sttLockedTarget(P);
  if (t && V.dist(t.pos, P.pos) > RSPEC.range) {
    msg(W, `${RSPEC.name}: 사거리 초과 (${(RSPEC.range / 1000).toFixed(0)}km 이내 표적 필요)`, 2);
    return;
  }
  // X-02S Arclight EML: 길게 누르고 있으면 1 -> 2 -> 3 -> +1 순차 장전, 떼면 발사 (3발 고속점사 + 마지막 1발 시간차)
  if (RSPEC.holdCharge) {
    rg.state = 'HOLD_CHARGE';
    rg.holdT = 0;
    rg.chargedShots = 1;
    rg.totalBurst = 0;
    rg.shotsFired = 0;
    rg.finisherWait = false;
    rg.aimDir = t ? calcRailgunAimDir(P, t) : P.f.slice();
    call(W, `${RSPEC.name.toUpperCase()} HOLD CHARGE [1/3]`, '#5cf');
    return;
  }
  rg.state = 'CHARGE';
  rg.timer = RSPEC.chargeT;
  rg.aimDir = t ? calcRailgunAimDir(P, t) : P.f.slice();
  const barrelTag = RSPEC.twinBarrels ? (rg.barrelSide < 0 ? ' [L]' : ' [R]') : '';
  const magTag = RSPEC.magSize > 0 ? ` [${rg.magAmmo}/${RSPEC.magSize}]` : '';
  if (RSPEC.chargeT >= 0.35) {
    call(W, `${RSPEC.name.toUpperCase()}${barrelTag}${magTag} CHARGING (${RSPEC.chargeT.toFixed(2)}s)`, '#ff4a4a');
    msg(W, `${RSPEC.name}${barrelTag} 차징 개시 — ${RSPEC.chargeT.toFixed(2)}초 후 ${RSPEC.burstCnt > 1 ? RSPEC.burstCnt + '점사' : '발사'}!`, 2.0);
  }
}

function triggerCamShake(W, mag, dur) {
  if (!W || !(mag > 0)) return;
  const d = dur || 0.3;
  W.camShake = Math.max(W.camShake || 0, mag);
  W.camShakeDur = Math.max(W.camShakeDur || 0, d);
  W.camShakeT = Math.max(W.camShakeT || 0, d);
  W.camShakeSeed = ((W.camShakeSeed || 0) + 1.37) % 100;
}

function stepCamShake(W, dt) {
  if (!W || !(W.camShakeT > 0)) return;
  W.camShakeT = Math.max(0, W.camShakeT - dt);
  if (W.camShakeT <= 0) {
    W.camShake = 0;
    W.camShakeDur = 0;
  }
}

function triggerRailgunShake(W, originPos, scale, isPlayerShooter, fixedMag, fixedDur) {
  if (!W) return;
  if (fixedMag != null) {
    triggerCamShake(W, fixedMag, fixedDur || 0.65);
    return;
  }
  if (isPlayerShooter) {
    triggerCamShake(W, 0.36 + scale * 0.22, 0.24 + scale * 0.06);
    return;
  }
  const refPos = (W.cutscene && W.cutscene.cam) ? W.cutscene.cam.pos : (W.player ? W.player.pos : null);
  if (!refPos || !originPos) return;
  const d = V.dist(originPos, refPos);
  const maxDist = 2600 + scale * 2200;
  if (d > maxDist) return;
  const atten = 1 / (1 + d / (650 + scale * 320));
  const mag = Math.min(2.2, (0.55 + scale * 0.42) * atten);
  if (mag >= 0.08) triggerCamShake(W, mag, 0.32 + Math.min(0.45, scale * 0.09));
}

function emitRailgunFx(W, opts) {
  const p0 = opts.p0.slice();
  const p1 = opts.p1.slice();
  const delta = V.sub(p1, p0);
  const len = V.len(delta);
  const dir = len > 1e-4 ? V.mul(delta, 1 / len) : [0, 0, 1];
  const refUp = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const perpU = V.norm(V.cross(refUp, dir));
  const perpV = V.cross(dir, perpU);
  const scale = opts.scale || 1.0;
  const dur = opts.dur || (1.6 + Math.min(1.2, scale * 0.22));
  const fxObj = {
    type: 'railBeam',
    pos: p0.slice(),
    p0,
    p1,
    dir,
    perpU,
    perpV,
    len,
    t: 0,
    dur,
    scale,
    palette: opts.palette || 'eml_cyan',
    cordiumTrail: !!opts.cordiumTrail,
    trailRadius: opts.trailRadius || 0,
    impactPts: Array.isArray(opts.impactPts) ? opts.impactPts.slice() : [],
    owner: opts.owner || null,
    seed: (Math.random() * 1000) | 0,
  };
  W.fx.push(fxObj);
  return fxObj;
}

function fireRailgunShot(W, shooter, aimDir, opts) {
  if (shooter && shooter.side === 1 && isTestCeasefire(W)) return;
  const RSPEC = getRailgunSpec(shooter);
  const isFinisher = !!(opts && opts.isFinisher);
  const acId = (shooter && ((shooter.ac && (shooter.ac.key || shooter.ac.id)) || shooter.ace)) || '';
  const rgAc = (shooter && shooter.ac) || (acId && typeof AIRCRAFT !== 'undefined' ? AIRCRAFT[acId] : null);
  const rgProf = (typeof getWeaponMountProfile === 'function' && rgAc) ? getWeaponMountProfile(rgAc) : null;
  const rVec = shooter.r || [1, 0, 0], uVec = shooter.u || [0, 1, 0], fVec = shooter.f || [0, 0, 1];
  let p0;
  if (rgProf && rgProf.railgunBarrels && rgProf.railgunBarrels.length >= 2) {
    const side = (shooter.rg && shooter.rg.barrelSide) ? shooter.rg.barrelSide : -1;
    const b = side < 0 ? rgProf.railgunBarrels[0] : rgProf.railgunBarrels[1];
    p0 = [
      shooter.pos[0] + rVec[0] * b[0] + uVec[0] * b[1] + fVec[0] * b[2],
      shooter.pos[1] + rVec[1] * b[0] + uVec[1] * b[1] + fVec[1] * b[2],
      shooter.pos[2] + rVec[2] * b[0] + uVec[2] * b[1] + fVec[2] * b[2],
    ];
  } else if (rgProf && rgProf.railgunPos) {
    const b = rgProf.railgunPos;
    p0 = [
      shooter.pos[0] + rVec[0] * b[0] + uVec[0] * b[1] + fVec[0] * b[2],
      shooter.pos[1] + rVec[1] * b[0] + uVec[1] * b[1] + fVec[1] * b[2],
      shooter.pos[2] + rVec[2] * b[0] + uVec[2] * b[1] + fVec[2] * b[2],
    ];
  } else {
    p0 = V.madd(shooter.pos, fVec, 10);
    if (RSPEC.twinBarrels && RSPEC.barrelOffset) {
      const side = (shooter.rg && shooter.rg.barrelSide) ? shooter.rg.barrelSide : -1;
      p0 = V.madd(p0, rVec, side * RSPEC.barrelOffset);
    }
  }
  const p1 = V.madd(p0, aimDir, RSPEC.range);
  const isCordium = acId === 'pwmk1' || (RSPEC.name && RSPEC.name.includes('코디움')) || (RSPEC.trailDur > 0);
  let rgScale = isFinisher ? 1.38 : 1.0, rgPalette = 'eml_cyan', rgDur = isFinisher ? 2.1 : 1.7;
  if (isCordium) {
    rgScale = 1.45; rgPalette = 'cordium_orange'; rgDur = RSPEC.trailDur || 8.0;
  } else if (acId === 'cfa44' || RSPEC.twinBarrels) {
    rgScale = 1.08; rgPalette = 'cfa_gold'; rgDur = 1.25;
  }
  const fxObj = emitRailgunFx(W, {
    p0, p1, scale: rgScale, palette: rgPalette, dur: rgDur, owner: shooter,
    cordiumTrail: isCordium && (RSPEC.trailDur > 0),
    trailRadius: RSPEC.trailRadius || 0,
  });
  triggerRailgunShake(W, p0, rgScale, shooter.kind === 'player');
  if (shooter.kind === 'player' && W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;
  if (W && W.isMultiplayer && shooter.kind === 'player' && !(opts && opts.fromRemote) && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
    window.MP_NET.sendWeaponFire({
      kind: 'railgun',
      wpnKey: acId,
      origin: p0.slice(),
      dir: aimDir.slice(),
      p1: p1.slice(),
      isFinisher,
      cordiumTrail: isCordium && (RSPEC.trailDur > 0),
    });
  }

  const pool = shooter.side === 0
    ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
    : [W.player];
  const directHitSet = new Set();
  const aoeCenters = [];
  let maxImpactProj = 0;

  for (const A of pool) {
    if (!A || !A.alive) continue;
    const distToA = V.dist(A.pos, p0);
    const tof = distToA / RSPEC.muzzle;
    const futurePos = V.madd(A.pos, A.vel || ZERO, tof);

    const toFuture = V.sub(futurePos, p0);
    const projLen = V.dot(toFuture, aimDir);
    if (projLen < 0 || projLen > RSPEC.range) continue;
    const closestPt = V.madd(p0, aimDir, projLen);
    const dist = V.dist(futurePos, closestPt);
    const dmgPair = calcRailgunDamageAtDist(RSPEC, distToA, isFinisher);

    if (dist <= RSPEC.directR + (A.radius || 6)) {
      directHitSet.add(A);
      aoeCenters.push(A.pos.slice());
      if (projLen > maxImpactProj) maxImpactProj = projLen;
      if (A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, aimDir).ok) {
        hurt(W, A, dmgPair.directDmg, `${RSPEC.name} (직격)`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, p0, aimDir);
        continue;
      }
      if (shooter.kind === 'player') {
        recordPlayerDmg(A, 'gun', dmgPair.directDmg);
        if (W.stats && W.stats.hits) W.stats.hits.aam++;
        W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= dmgPair.directDmg };
      }
      fxObj.impactPts.push({ pos: A.pos.slice(), big: true, scale: rgScale });
      hurt(W, A, dmgPair.directDmg, `${RSPEC.name} (${isFinisher ? '+1 피니시 직격' : '직격'})`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, p0, aimDir);
      W.fx.push({ type: 'boom', pos: A.pos.slice(), t: 0, big: true });
      if (A.kind === 'player') call(W, `RAILGUN DIRECT HIT (-${dmgPair.directDmg})`, '#ff2222');
    } else if (dist <= RSPEC.grazeR + (A.radius || 6)) {
      if (A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, aimDir).ok) continue;
      if (RSPEC.aoeRadius > 0) aoeCenters.push(closestPt.slice());
      if (projLen > maxImpactProj) maxImpactProj = projLen;
      if (shooter.kind === 'player') {
        recordPlayerDmg(A, 'gun', dmgPair.grazeDmg);
        if (W.stats && W.stats.hits) W.stats.hits.aam++;
        W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= dmgPair.grazeDmg };
      }
      fxObj.impactPts.push({ pos: closestPt.slice(), big: false, scale: rgScale * 0.72 });
      hurt(W, A, dmgPair.grazeDmg, `${RSPEC.name} (충격파 스침)`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, p0, aimDir);
      if (A.kind === 'player') {
        A.w[2] += rsym(2.5);
        call(W, `RAILGUN GRAZE (-${dmgPair.grazeDmg})`, '#ffaa33');
      }
    }
  }

  // PW-Mk.I 코디움 RG: 탄착점/지면 교차점 코디움 광역 폭발 + 8초 잔류 피해 궤적 생성
  if (RSPEC.aoeRadius > 0 && RSPEC.aoeDmg > 0) {
    if (aimDir[1] < -0.02) {
      const groundT = clamp((p0[1] - 0) / (-aimDir[1]), 0, RSPEC.trailMaxLen || RSPEC.range);
      const gPt = V.madd(p0, aimDir, groundT);
      if (typeof terrainH === 'function') gPt[1] = Math.max(0, terrainH(gPt[0], gPt[2]));
      aoeCenters.push(gPt);
      fxObj.impactPts.push({ pos: gPt, big: true, scale: rgScale * 1.15 });
      if (groundT > maxImpactProj) maxImpactProj = groundT;
    }
    const aoeHitSet = new Set();
    for (const cPt of aoeCenters) {
      W.fx.push({ type: 'boom', pos: cPt.slice(), t: 0, big: true });
      for (const A of pool) {
        if (!A || !A.alive || directHitSet.has(A) || aoeHitSet.has(A)) continue;
        const dA = V.dist(A.pos, cPt);
        const effR = RSPEC.aoeRadius + (A.radius || 6);
        if (dA <= effR) {
          aoeHitSet.add(A);
          const splashDmg = Math.max(18, Math.round(RSPEC.aoeDmg * (1 - 0.45 * (dA / Math.max(1, effR)))));
          if (shooter.kind === 'player') {
            recordPlayerDmg(A, 'gun', splashDmg);
            W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= splashDmg };
          }
          hurt(W, A, splashDmg, `${RSPEC.name} (코디움 광역 폭발)`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, cPt, aimDir);
          if (A.kind === 'player') call(W, `CORDIUM BLAST (-${splashDmg})`, '#ff6622');
        }
      }
    }
  }

  if (RSPEC.trailDur > 0 && RSPEC.trailDps > 0 && RSPEC.trailRadius > 0) {
    if (!W.cordiumTrails) W.cordiumTrails = [];
    const trailLen = clamp(maxImpactProj > 400 ? Math.min(RSPEC.trailMaxLen || 18000, maxImpactProj + 600) : (RSPEC.trailMaxLen || 18000), 1500, RSPEC.range);
    W.cordiumTrails.push({
      p0: p0.slice(),
      dir: aimDir.slice(),
      len: trailLen,
      radius: RSPEC.trailRadius,
      dps: RSPEC.trailDps,
      t: 0,
      dur: RSPEC.trailDur,
      tickAcc: 0,
      side: shooter.side,
      owner: shooter,
      name: RSPEC.name,
    });
  }
}

function stepCordiumTrails(W, dt) {
  if (!W || !W.cordiumTrails || !W.cordiumTrails.length) return;
  const tickStep = 0.25;
  for (let i = W.cordiumTrails.length - 1; i >= 0; i--) {
    const tr = W.cordiumTrails[i];
    tr.t += dt;
    if (tr.t >= tr.dur) {
      W.cordiumTrails.splice(i, 1);
      continue;
    }
    tr.tickAcc += dt;
    if (tr.tickAcc < tickStep) continue;
    const ticks = Math.floor(tr.tickAcc / tickStep);
    tr.tickAcc -= ticks * tickStep;
    const tickDmg = tr.dps * tickStep * ticks;
    const pool = tr.side === 0
      ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
      : [W.player];
    for (const A of pool) {
      if (!A || !A.alive) continue;
      const toA = V.sub(A.pos, tr.p0);
      const projLen = V.dot(toA, tr.dir);
      if (projLen < 0 || projLen > tr.len) continue;
      const closestPt = V.madd(tr.p0, tr.dir, projLen);
      const dist = V.dist(A.pos, closestPt);
      if (dist <= tr.radius + (A.radius || 6)) {
        if (tr.owner && tr.owner.kind === 'player') {
          recordPlayerDmg(A, 'gun', tickDmg);
          W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= tickDmg };
        }
        const trCred = (tr.owner && tr.owner.kind === 'player')
          ? { by: 'player', type: 'gun' }
          : { by: (tr.owner && tr.owner.isRemotePlayer) ? 'remote_player' : 'ai', fromRemoteMp: !!(tr.owner && tr.owner.isRemotePlayer), type: 'gun' };
        hurt(W, A, tickDmg, `${tr.name} (잔류 코디움 궤적)`, trCred, closestPt, tr.dir);
        if (W.fx) W.fx.push({ type: 'boom', pos: A.pos.slice(), t: 0, big: false });
        if (A.kind === 'player') call(W, `CORDIUM WAKE BURN (-${Math.round(tickDmg)})`, '#ff6622');
      }
    }
  }
}

function stepRailgun(W, u, dt, inp) {
  if (!u || !u.alive || (!u.hasRailgun && !(u.ac && u.ac.hasRailgun))) return;
  const RSPEC = getRailgunSpec(u);
  const rg = ensureRailgunState(u, RSPEC);
  if (Array.isArray(rg.chargeCds)) {
    for (let i = 0; i < rg.chargeCds.length; i++) {
      if (rg.chargeCds[i] > 0) rg.chargeCds[i] = Math.max(0, rg.chargeCds[i] - dt);
    }
    rg.cd = Math.min(...rg.chargeCds);
  } else if (rg.cd > 0) {
    rg.cd = Math.max(0, rg.cd - dt);
    if (RSPEC.magSize > 0 && rg.magReloading && rg.cd <= 0) {
      rg.magAmmo = RSPEC.magSize;
      rg.magMax = RSPEC.magSize;
      rg.magReloading = false;
      if (u.kind === 'player') {
        call(W, `${RSPEC.name.toUpperCase()} RELOADED (${rg.magAmmo}/${RSPEC.magSize})`, '#7dff8a');
        msg(W, `${RSPEC.name} 탄창 재장전 완료 (${rg.magAmmo}/${RSPEC.magSize})`, 2.2);
      }
    }
  }

  const tgt = u.kind === 'player' ? sttLockedTarget(u) : W.player;

  if (u.kind === 'player' && !u.onGround && tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) {
    const activeAim = (u.wsel === 0 && rg.cd <= 0 && !rg.magReloading) || rg.state === 'CHARGE' || rg.state === 'HOLD_CHARGE' || rg.state === 'BURST';
    if (activeAim) {
      const leadDir = calcRailgunAimDir(u, tgt);
      const angErr = V.angle(u.f, leadDir);
      const maxCone = (RSPEC.assistConeDeg || 28) * D2R;
      if (angErr > 1e-4 && angErr <= maxCone) {
        const pullRate = (rg.state === 'CHARGE' || rg.state === 'HOLD_CHARGE' || rg.state === 'BURST' ? (RSPEC.assistRate || 0.12) * 1.35 : (RSPEC.assistRate || 0.12)) * dt;
        const stepAng = Math.min(angErr, pullRate);
        const axis = V.norm(V.cross(u.f, leadDir));
        if (V.len(axis) > 1e-5) {
          u.f = V.norm(rotV(u.f, axis, stepAng));
          u.r = V.norm(rotV(u.r, axis, stepAng));
          u.u = V.cross(u.f, u.r);
          const spd = V.len(u.vel);
          if (spd > 20) u.vel = V.mul(V.norm(V.add(V.mul(V.norm(u.vel), 1 - Math.min(1, dt * 8)), V.mul(u.f, Math.min(1, dt * 8)))), spd);
        }
      }
    }
  }

  if (rg.state === 'HOLD_CHARGE') {
    const holding = !!(inp && inp.gun && u.wsel === 0);
    rg.aimDir = (tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) ? calcRailgunAimDir(u, tgt) : u.f.slice();
    if (holding) {
      const prevStage = rg.chargedShots || 1;
      rg.holdT = (rg.holdT || 0) + dt;
      const stages = RSPEC.stageTimes || [0.0, 0.50, 1.00, 1.75];
      let stg = 1;
      for (let i = 1; i < stages.length; i++) {
        if (rg.holdT >= stages[i]) stg = i + 1;
      }
      rg.chargedShots = stg;
      if (stg > prevStage && u.kind === 'player') {
        const lbl = stg === 4 ? '3+1 MAX OVERCHARGE!' : `${stg}/3`;
        call(W, `${RSPEC.name.toUpperCase()} [${lbl}]`, stg === 4 ? '#ff4a4a' : '#7dffea');
      }
    } else {
      const cnt = clamp(rg.chargedShots || 1, 1, RSPEC.burstCnt || 4);
      rg.state = 'BURST';
      rg.burstLeft = cnt;
      rg.totalBurst = cnt;
      rg.shotsFired = 0;
      rg.finisherWait = false;
      rg.burstT = 0;
    }
  } else if (rg.state === 'CHARGE') {
    rg.timer -= dt;
    if (u.kind === 'player') {
      rg.aimDir = (tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) ? calcRailgunAimDir(u, tgt) : u.f.slice();
    } else if (tgt && tgt.alive) {
      if (rg.biasSeed == null) rg.biasSeed = rnd() * 6.28;
      const wantDir = calcRailgunAimDir(u, tgt);
      const maxTrackRate = (rg.timer < 0.55 ? 8 : 52) * D2R * dt;
      const ang = V.angle(rg.aimDir, wantDir);
      rg.aimDir = ang <= maxTrackRate ? wantDir : rotV(rg.aimDir, V.norm(V.cross(rg.aimDir, wantDir)), maxTrackRate);
    }
    if (rg.timer <= 0) {
      rg.state = 'BURST';
      rg.burstLeft = RSPEC.burstCnt;
      rg.totalBurst = RSPEC.burstCnt;
      rg.shotsFired = 0;
      rg.finisherWait = false;
      rg.burstT = 0;
      rg.biasSeed = null;
    }
  } else if (rg.state === 'BURST') {
    rg.burstT -= dt;
    if (rg.burstT <= 0 && rg.burstLeft > 0) {
      if (u.kind === 'player' && tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) {
        rg.aimDir = calcRailgunAimDir(u, tgt);
      }
      const isFinisherShot = !!(RSPEC.holdCharge && rg.totalBurst >= 4 && rg.shotsFired === 3);
      fireRailgunShot(W, u, rg.aimDir, { isFinisher: isFinisherShot });
      rg.shotsFired = (rg.shotsFired || 0) + 1;
      rg.burstLeft--;
      if (RSPEC.holdCharge && rg.totalBurst >= 4 && rg.shotsFired === 3 && rg.burstLeft === 1) {
        rg.burstT = RSPEC.finisherGap || 0.72;
        rg.finisherWait = true;
        if (u.kind === 'player') call(W, `${RSPEC.name.toUpperCase()} +1 FINISHER LOCK...`, '#ff4a4a');
      } else {
        rg.burstT = RSPEC.burstGap;
        rg.finisherWait = false;
      }
      if (rg.burstLeft <= 0) {
        rg.state = 'IDLE';
        rg.finisherWait = false;
        if (RSPEC.magSize > 0) {
          rg.magAmmo = Math.max(0, (rg.magAmmo != null ? rg.magAmmo : RSPEC.magSize) - 1);
          rg.barrelSide = -(rg.barrelSide || -1);
          if (rg.magAmmo <= 0) {
            rg.magReloading = true;
            rg.cd = RSPEC.magReloadT || 28.0;
            if (u.kind === 'player') {
              call(W, `${RSPEC.name.toUpperCase()} MAG EMPTY — RELOAD ${rg.cd.toFixed(0)}s`, '#ffaa33');
              msg(W, `${RSPEC.name} ${RSPEC.magSize}발 탄창 소진 — 전체 재장전(${rg.cd.toFixed(0)}초) 개시`, 2.5);
            }
          } else {
            rg.cd = RSPEC.shotCd || 1.0;
          }
        } else if (RSPEC.holdCharge && Array.isArray(RSPEC.cooldownsByShots)) {
          const idx = clamp((rg.totalBurst || 1) - 1, 0, RSPEC.cooldownsByShots.length - 1);
          rg.cd = RSPEC.cooldownsByShots[idx];
        } else if (Array.isArray(rg.chargeCds)) {
          const slotIdx = rg.chargeCds.findIndex((c) => c <= 0);
          rg.chargeCds[slotIdx >= 0 ? slotIdx : 0] = RSPEC.cooldown;
          rg.cd = Math.min(...rg.chargeCds);
          rg.barrelSide = -(rg.barrelSide || -1);
        } else {
          rg.cd = RSPEC.cooldown;
        }
      }
    }
  }

  if (RSPEC && (RSPEC.jamConeR > 0 || RSPEC.jamVisualGlitch)) {
    const isPreFireJam = rg.state === 'HOLD_CHARGE' || rg.state === 'CHARGE' || (rg.state === 'BURST' && rg.finisherWait);
    if (isPreFireJam) {
      applyArclightLineJamming(W, u, RSPEC, rg, dt);
    }
  }
}

function applyArclightLineJamming(W, u, RSPEC, rg, dt) {
  if (!W || !u || !u.alive || !RSPEC || !rg) return;
  const aimDir = (rg.aimDir && V.len(rg.aimDir) > 1e-4) ? V.norm(rg.aimDir) : (u.f ? V.norm(u.f) : [0, 0, -1]);
  const jamConeR = RSPEC.jamConeR || 340;
  const maxRange = RSPEC.range || 46000;
  let stage = 1;
  if (rg.state === 'BURST' && rg.finisherWait) {
    stage = 4;
  } else if (rg.state === 'HOLD_CHARGE') {
    stage = clamp(rg.chargedShots || 1, 1, 4);
  } else if (rg.state === 'CHARGE') {
    const dur = Math.max(0.25, RSPEC.chargeT || 1.2);
    const prog = clamp(1 - (rg.timer || 0) / dur, 0, 1);
    stage = clamp(1 + Math.floor(prog * 3.99), 1, 4);
  }
  const stageIdx = clamp(stage - 1, 0, 3);
  const fireDelays = RSPEC.jamStageFireDelay || [0.5, 0.9, 1.4, 2.0];
  const breakGs = RSPEC.jamStageBreakG || [0.55, 0.85, 1.08, 1.25];
  const fireDelay = fireDelays[stageIdx] || 0.9;
  const breakGMul = breakGs[stageIdx] || 0.85;

  if (u.kind === 'player') {
    const targets = [];
    if (Array.isArray(W.escorts)) for (const e of W.escorts) if (e && e.alive && !e.isRemotePlayer) targets.push(e);
    if (Array.isArray(W.bombers)) for (const b of W.bombers) if (b && b.alive) targets.push(b);
    for (const e of targets) {
      const toE = V.sub(e.pos, u.pos);
      const projL = V.dot(toE, aimDir);
      if (projL <= 0 || projL > maxRange) continue;
      const closestPt = V.madd(u.pos, aimDir, projL);
      const perpVec = V.sub(e.pos, closestPt);
      const perpDist = V.len(perpVec);
      if (perpDist > jamConeR) continue;
      const prox = clamp(1 - perpDist / jamConeR, 0.2, 1.0);
      const intensity = clamp((0.35 + stage * 0.16) * (0.65 + 0.35 * prox), 0.25, 1.0);
      const prev = e.arclightJam;
      let breakSide = prev && prev.sideLockT > 0 ? prev.breakSide : 0;
      if (!breakSide) {
        const horizRight = V.norm([aimDir[2], 0, -aimDir[0]]) || [1, 0, 0];
        const latOff = V.dot(perpVec, horizRight);
        const velLat = e.vel ? V.dot(e.vel, horizRight) : 0;
        const score = Math.abs(latOff) > 12 ? latOff : (Math.abs(velLat) > 5 ? velLat : ((e.id || 0) % 2 === 0 ? 1 : -1));
        breakSide = score >= 0 ? 1 : -1;
      }
      e.arclightJam = {
        activeT: Math.max((prev && prev.activeT) || 0, 0.38),
        sideLockT: Math.max((prev && prev.sideLockT) || 0, prev && prev.sideLockT > 0 ? prev.sideLockT : 1.15),
        stage,
        intensity,
        breakGMul,
        aimDir: aimDir.slice(),
        breakSide,
        fireDelayT: Math.max((prev && prev.fireDelayT) || 0, fireDelay),
      };
      if (typeof e.mslT === 'number') e.mslT = Math.max(e.mslT, fireDelay);
      if (typeof e.msl9T === 'number') e.msl9T = Math.max(e.msl9T, fireDelay * 0.85);
    }
  } else if (RSPEC.jamVisualGlitch && W.player && W.player.alive) {
    const P = W.player;
    const toP = V.sub(P.pos, u.pos);
    const projL = V.dot(toP, aimDir);
    if (projL > 0 && projL <= maxRange) {
      const perpDist = V.dist(P.pos, V.madd(u.pos, aimDir, projL));
      if (perpDist <= jamConeR) {
        const prox = clamp(1 - perpDist / jamConeR, 0.18, 1.0);
        const targetGlitch = clamp((0.30 + stage * 0.175) * (0.55 + 0.45 * prox), 0.20, 1.0);
        const riseRate = Math.min(1, (dt || 0.016) * 8.5);
        W.arclightGlitch = Math.max(W.arclightGlitch || 0, (W.arclightGlitch || 0) + (targetGlitch - (W.arclightGlitch || 0)) * riseRate);
        W.arclightGlitch = Math.max(W.arclightGlitch, Math.min(targetGlitch, 0.25 + stage * 0.12));
        W.arclightGlitchStage = Math.max(W.arclightGlitchStage || 0, stage);
        W._arclightGlitchHit = true;
      }
    }
  }
}

function startX40Cutscene(W) {
  const P = W.player;
  const hv = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, -1];
  const hr = [hv[2], 0, -hv[0]];
  W.phase = 'CUTSCENE';

  const stageCenter = V.add(V.madd(P.pos, hv, 900), [0, 200, 0]);
  const camPos = V.add(stageCenter, V.add(V.mul(hr, 520), [0, -140, -280]));
  const cf = V.norm(V.sub(stageCenter, camPos)), cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'x40',
    mode: 'x40_intro',
    t: 0,
    dur: 7.2,
    hv, hr, stageCenter,
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    ac: null,
    railFired: false,
  };
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'bossSpawn', true);
  if (typeof BGM !== 'undefined') {
    const tid = typeof resolveMissionBgm === 'function' ? resolveMissionBgm(W) : null;
    if (tid) BGM.playTrack(tid, { startTime: 0, fadeIn: 0.85, restart: true });
  }
  stepX40Cutscene(W, 0);
}

function stepX40Cutscene(W, dt) {
  const cs = W.cutscene;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  const t = cs.t, C = cs.stageCenter, hv = cs.hv, hr = cs.hr;
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2.5));

  let pos, flyDir, bankDeg = 0;
  if (t < 2.4) {
    const u = t / 2.4;
    pos = V.add(C, V.add(V.mul(hv, -350 + u * 250), [0, 1450 * (1 - u), 0]));
    flyDir = V.norm(V.add(V.mul(hv, 0.18), [0, -0.98, 0]));
  } else if (t < 4.2) {
    const u = (t - 2.4) / 1.8;
    const ang = u * (Math.PI * 0.5);
    pos = V.add(C, V.add(V.mul(hv, -100 + Math.sin(ang) * 620), [0, (1 - Math.cos(ang)) * 120 - 40, 0]));
    flyDir = V.norm(V.add(V.mul(hv, Math.sin(ang)), [0, -Math.cos(ang) * 0.4, 0]));
    bankDeg = -25 * Math.sin(u * Math.PI);
  } else {
    const u = (t - 4.2) / 3.0;
    const climbAng = Math.min(1, u * 1.6) * (Math.PI * 0.47);
    pos = V.add(C, V.add(V.mul(hv, 520 + u * 650), [0, 80 + Math.pow(u, 1.45) * 1950, 0]));
    flyDir = V.norm(V.add(V.mul(hv, Math.cos(climbAng)), [0, Math.sin(climbAng), 0]));
    bankDeg = 15;
  }

  let r = V.norm(V.cross([0, 1, 0], flyDir));
  if (V.len(r) < 1e-4) r = hr.slice();
  let uVec = V.cross(flyDir, r);
  if (bankDeg) { r = rotV(r, flyDir, bankDeg * D2R); uVec = rotV(uVec, flyDir, bankDeg * D2R); }

  const tr = (cs.ac && cs.ac.trail) ? cs.ac.trail : [];
  if (((t * 30) | 0) !== (((t - dt) * 30) | 0)) {
    tr.push(pos.slice());
    if (tr.length > 35) tr.shift();
  }
  cs.ac = { kind: 'ace', ace: 'x40', pos, f: flyDir, r, u: uVec, vel: V.mul(flyDir, 450), ab: true, trail: tr };

  if (t >= 1.6 && !cs.railFired) {
    cs.railFired = true;
    const p0 = V.madd(pos, flyDir, 12);
    const p1 = V.madd(p0, flyDir, 4000);
    const hitPt = [C[0], terrainH(C[0], C[2]) + 10, C[2]];
    emitRailgunFx(W, { p0, p1, scale: 1.15, palette: 'eml_cyan', dur: 1.9, impactPts: [{ pos: hitPt, big: true, scale: 1.5 }] });
    triggerRailgunShake(W, p0, 1.15, false, 0.9, 0.45);
    W.fx.push({ type: 'boom', pos: hitPt, t: 0, big: true });
  }

  const cf = V.norm(V.sub(pos, cs.cam.pos)), cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
  cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;

  if (t >= cs.dur) {
    W.cutscene = null;
    W.phase = 'M55_BOSS';
    if (typeof applyMission55ResupplyAndSpawn === 'function') applyMission55ResupplyAndSpawn(W);
  }
}

function startSquadReinforceCutscene(W, waveNum, forceStyle) {
  const P = W.player;
  const hv = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, -1];
  const hr = [hv[2], 0, -hv[0]];
  W.phase = 'CUTSCENE';

  // 미션 5.5: 1=나이트(F-35C)+베리타스(EA-18G), 2=그리폰(F-15EX), 3=페이블(F-16V)
  // 미션 6:   1=가루다, 2=조커, 3=스트라이더
  const style = forceStyle || (W.mission === 6.5
    ? (waveNum === 1 ? 'm55_knight_veritas' : waveNum === 2 ? 'm55_griffon' : 'm55_fable')
    : (W.mission === 7
      ? (waveNum === 1 ? 'garuda' : waveNum === 2 ? 'joker' : 'strider')
      : (waveNum === 1 ? 'strider' : waveNum === 2 ? 'garuda' : 'joker')));

  const anchor = [P.pos[0], Math.max(2600, P.pos[1]), P.pos[2]];
  let camPos, lookAt, unitText, callsignText, badgeCol;

  if (style === 'm55_knight_veritas') {
    W.m55Awacs = '아야네';
    unitText = 'PTOS Enterprise Knight Sq. (F-35C) & 404th Electronic Sq. (EA-18G)';
    callsignText = '"KNIGHT & VERITAS"';
    badgeCol = '#8f8';
    camPos = V.add(V.madd(anchor, hv, 340), V.add(V.mul(hr, 220), [0, 75, 0]));
    lookAt = V.add(V.madd(anchor, hv, -420), [0, 35, 0]);
  } else if (style === 'm55_griffon') {
    W.m55Awacs = '플라스크';
    unitText = 'PTO Central Asia Air Command — Elite Tactical Wing (F-15EX)';
    callsignText = '"GRIFFON"';
    badgeCol = '#6cf';
    camPos = V.add(V.madd(anchor, hv, 260), V.add(V.mul(hr, 320), [0, 220, 0]));
    lookAt = V.add(V.madd(anchor, hv, 180), [0, 620, 0]);
  } else if (style === 'm55_fable') {
    W.m55Awacs = '플라스크';
    unitText = 'PTO Special Foreign Legion (Ex-ESF Oceania Air Defense / F-16V)';
    callsignText = '"FABLE"';
    badgeCol = '#ffd24a';
    camPos = V.add(V.madd(anchor, hv, 280), V.add(V.mul(hr, 300), [0, -120, 0]));
    lookAt = V.add(V.madd(anchor, hv, 140), [0, 240, 0]);
  } else if (style === 'strider') {
    W.m55Awacs = '롱 캐스터';
    unitText = 'OADF, LRSSG, 124TH TACTICAL FIGHTER SQUADRON';
    callsignText = '"STRIDER"';
    badgeCol = '#6cf';
    camPos = V.add(V.madd(anchor, hv, 340), V.add(V.mul(hr, 210), [0, 75, 0]));
    lookAt = V.add(V.madd(anchor, hv, -420), [0, 35, 0]);
  } else if (style === 'garuda') {
    if (W.mission === 7) W.m55Awacs = '딜러';
    unitText = 'Emmerian air force, 8th div, 28th Fighter Squadron';
    callsignText = '"GARUDA"';
    badgeCol = '#7dff8a';
    camPos = V.add(V.madd(anchor, hv, 260), V.add(V.mul(hr, 320), [0, 220, 0]));
    lookAt = V.add(V.madd(anchor, hv, 180), [0, 620, 0]);
  } else {
    W.m55Awacs = '딜러';
    unitText = 'FCUN, FAS-830, 2nd Flight';
    callsignText = '"JOKER"';
    badgeCol = '#ffd24a';
    camPos = V.add(V.madd(anchor, hv, 280), V.add(V.mul(hr, 300), [0, -120, 0]));
    lookAt = V.add(V.madd(anchor, hv, 140), [0, 240, 0]);
  }

  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || hr.slice();
  const cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'squad_' + waveNum,
    mode: 'squad_reinforce',
    waveNum,
    style,
    t: 0,
    dur: 6.2,
    hv, hr, anchor,
    unitText, callsignText, badgeCol,
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    actors: [],
    awacs: null,
  };
  if (typeof triggerScenarioEvent === 'function') {
    if (W.mission === 9) triggerScenarioEvent(W, 'jokerJoin', true);
    else if (W.mission === 7) {
      const cfg = (typeof MISSION6_SQUADRONS !== 'undefined') ? MISSION6_SQUADRONS.find((s) => s.wave === waveNum) : null;
      if (cfg && cfg.radioKey) triggerScenarioEvent(W, cfg.radioKey, true);
    } else if (W.mission === 6.5) {
      triggerScenarioEvent(W, 'uavDeploy' + waveNum, true);
    }
  }
  stepSquadReinforceCutscene(W, 0);
}

function stepSquadReinforceCutscene(W, dt) {
  const cs = W.cutscene;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  const t = cs.t, hv = cs.hv, hr = cs.hr, A0 = cs.anchor;
  const oldActors = cs.actors || [];
  const nextActors = [];

  const makeActor = (idx, modelKey, col, pos, flyDir, bankDeg, scale) => {
    let r = V.norm(V.cross([0, 1, 0], flyDir));
    if (V.len(r) < 1e-4) r = hr.slice();
    let u = V.cross(flyDir, r);
    if (bankDeg) { r = rotV(r, flyDir, bankDeg * D2R); u = rotV(u, flyDir, bankDeg * D2R); }
    const tr = (oldActors[idx] && oldActors[idx].trail) ? oldActors[idx].trail : [];
    if (((t * 25) | 0) !== (((t - dt) * 25) | 0)) {
      tr.push(pos.slice());
      if (tr.length > 26) tr.shift();
    }
    return { modelKey, col, pos, f: flyDir, r, u, ab: true, scale: scale || [1, 1, 1], trail: tr };
  };

  if (cs.style === 'm55_knight_veritas') {
    // 나이트 편대 (F-35C 2기 선두) + 베리타스 편대 (EA-18G 4기 후속 전자전 편대)
    const leadZ = -650 + t * 235;
    const kvOffsets = [
      { model: 'f35c',  col: [115, 124, 138], fo: 15,   so: -28,  yo: 14 },
      { model: 'f35c',  col: [115, 124, 138], fo: 15,   so: 28,   yo: 14 },
      { model: 'ea18g', col: [110, 145, 135], fo: -42,  so: -72,  yo: 4 },
      { model: 'ea18g', col: [110, 145, 135], fo: -42,  so: -24,  yo: 4 },
      { model: 'ea18g', col: [110, 145, 135], fo: -42,  so: 24,   yo: 4 },
      { model: 'ea18g', col: [110, 145, 135], fo: -42,  so: 72,   yo: 4 },
    ];
    kvOffsets.forEach((fo, idx) => {
      const pos = V.add(V.madd(A0, hv, leadZ + fo.fo), V.add(V.mul(hr, fo.so), [0, fo.yo, 0]));
      nextActors.push(makeActor(idx, fo.model, fo.col, pos, hv.slice(), 0));
    });
    const focusPt = V.add(V.madd(A0, hv, leadZ - 20), [0, 20, 0]);
    const cf = V.norm(V.sub(focusPt, cs.cam.pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;
  } else if (cs.style === 'm55_griffon') {
    // 그리폰 편대 (F-15EX 5기: 네게브, 갈릴, 우지, 타보르, 제리코) 고공 급강하 웨지 대형 진입
    const u = clamp(t / cs.dur, 0, 1);
    const divePitch = -38 * (1 - Math.pow(u, 1.3)) * D2R;
    const flyDir = V.norm(V.add(V.mul(hv, Math.cos(divePitch)), [0, Math.sin(divePitch), 0]));
    const forward = -180 + t * 145;
    const altOff = 1220 * Math.pow(1 - u, 1.45) + 30;
    const gOffsets = [
      { so: 0,   fo: 10,  bank: 0 },
      { so: -38, fo: -18, bank: -12 * (1 - u) },
      { so: 38,  fo: -18, bank: 12 * (1 - u) },
      { so: -76, fo: -46, bank: -14 * (1 - u) },
      { so: 76,  fo: -46, bank: 14 * (1 - u) },
    ];
    gOffsets.forEach((of, idx) => {
      const pos = V.add(V.madd(A0, hv, forward + of.fo), V.add(V.mul(hr, of.so), [0, altOff + idx * 8, 0]));
      nextActors.push(makeActor(idx, 'f15ex', [135, 152, 178], pos, flyDir, of.bank));
    });
    const focusPt = V.add(V.madd(A0, hv, forward), [0, altOff, 0]);
    const cf = V.norm(V.sub(focusPt, cs.cam.pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;
  } else if (cs.style === 'm55_fable') {
    // 페이블 편대 (F-16V 4기: 릴리바이스, 레드 후드, 라푼젤, 스노우 화이트) 저공 급상승 진입
    const u = clamp(t / cs.dur, 0, 1);
    const climbPitch = 36 * (1 - Math.pow(u, 1.35)) * D2R;
    const flyDir = V.norm(V.add(V.mul(hv, Math.cos(climbPitch)), [0, Math.sin(climbPitch), 0]));
    const forward = -140 + t * 135;
    const altOff = -480 * Math.pow(1 - u, 1.4) + 20;
    const fableSlots = [
      { fo: 0,   so: 0,   yo: 12, bank: 0 },
      { fo: -32, so: -44, yo: 0,  bank: -12 * (1 - u) },
      { fo: -32, so: 44,  yo: 0,  bank: 12 * (1 - u) },
      { fo: -64, so: 0,   yo: -14, bank: 0 },
    ];
    fableSlots.forEach((js, idx) => {
      const pos = V.add(V.madd(A0, hv, forward + js.fo), V.add(V.mul(hr, js.so), [0, altOff + js.yo, 0]));
      nextActors.push(makeActor(idx, 'f16v', [165, 180, 200], pos, flyDir, js.bank));
    });
    const focusPt = V.add(V.madd(A0, hv, forward), [0, altOff * 0.55 + 120, 0]);
    const cf = V.norm(V.sub(focusPt, cs.cam.pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;
  } else if (cs.style === 'strider') {
    const leadZ = -650 + t * 235;
    const fingerOffsets = [
      { model: 'f22', col: [84, 94, 112],  fo: 0,    so: 0,    yo: 10 },
      { model: 'f15', col: [110, 126, 148], fo: -42,  so: -52,  yo: 4 },
      { model: 'f15', col: [110, 126, 148], fo: -42,  so: 52,   yo: 4 },
      { model: 'f15', col: [110, 126, 148], fo: -84,  so: 104,  yo: -2 },
    ];
    fingerOffsets.forEach((fo, idx) => {
      const pos = V.add(V.madd(A0, hv, leadZ + fo.fo), V.add(V.mul(hr, fo.so), [0, fo.yo, 0]));
      nextActors.push(makeActor(idx, fo.model, fo.col, pos, hv.slice(), 0));
    });

    const awacsPos = V.add(V.madd(A0, hv, leadZ - 260), V.add(V.mul(hr, -35), [0, 135, 0]));
    const oldAw = cs.awacs;
    let ar = V.norm(V.cross([0, 1, 0], hv)), au = V.cross(hv, ar);
    const awTr = (oldAw && oldAw.trail) ? oldAw.trail : [];
    if (((t * 20) | 0) !== (((t - dt) * 20) | 0)) { awTr.push(awacsPos.slice()); if (awTr.length > 26) awTr.shift(); }
    cs.awacs = { modelKey: 'su24', col: [155, 168, 182], pos: awacsPos, f: hv.slice(), r: ar, u: au, ab: false, scale: [2.4, 2.0, 2.6], label: 'E-767 AWACS 롱 캐스터', trail: awTr };

    const focusPt = V.add(V.madd(A0, hv, leadZ - 60), [0, 40, 0]);
    const cf = V.norm(V.sub(focusPt, cs.cam.pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;
  } else if (cs.style === 'garuda') {
    const u = clamp(t / cs.dur, 0, 1);
    const divePitch = -42 * (1 - Math.pow(u, 1.3)) * D2R;
    const flyDir = V.norm(V.add(V.mul(hv, Math.cos(divePitch)), [0, Math.sin(divePitch), 0]));
    const forward = -180 + t * 145;
    const altOff = 1280 * Math.pow(1 - u, 1.45) + 30;
    const offsets = [
      { so: -34, fo: 0, bank: -14 * (1 - u) },
      { so: 34,  fo: -28, bank: 14 * (1 - u) },
    ];
    offsets.forEach((of, idx) => {
      const pos = V.add(V.madd(A0, hv, forward + of.fo), V.add(V.mul(hr, of.so), [0, altOff + idx * 14, 0]));
      nextActors.push(makeActor(idx, 'f15', [122, 138, 162], pos, flyDir, of.bank));
    });
    const focusPt = V.add(V.madd(A0, hv, forward), [0, altOff, 0]);
    const cf = V.norm(V.sub(focusPt, cs.cam.pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;
  } else {
    const u = clamp(t / cs.dur, 0, 1);
    const climbPitch = 36 * (1 - Math.pow(u, 1.35)) * D2R;
    const flyDir = V.norm(V.add(V.mul(hv, Math.cos(climbPitch)), [0, Math.sin(climbPitch), 0]));
    const forward = -140 + t * 135;
    const altOff = -480 * Math.pow(1 - u, 1.4) + 20;
    const jokerSlots = [
      { fo: 0,   so: 0,   yo: 12, bank: 0 },
      { fo: -32, so: -44, yo: 0,  bank: -12 * (1 - u) },
      { fo: -32, so: 44,  yo: 0,  bank: 12 * (1 - u) },
      { fo: -64, so: 0,   yo: -14, bank: 0 },
    ];
    jokerSlots.forEach((js, idx) => {
      const pos = V.add(V.madd(A0, hv, forward + js.fo), V.add(V.mul(hr, js.so), [0, altOff + js.yo, 0]));
      nextActors.push(makeActor(idx, 'f18', [118, 134, 152], pos, flyDir, js.bank));
    });

    const e2Pos = V.add(V.madd(A0, hv, forward + 40), V.add(V.mul(hr, -40), [0, 460, 0]));
    const oldAw = cs.awacs;
    let ar = V.norm(V.cross([0, 1, 0], hv)), au = V.cross(hv, ar);
    const awTr = (oldAw && oldAw.trail) ? oldAw.trail : [];
    if (((t * 20) | 0) !== (((t - dt) * 20) | 0)) { awTr.push(e2Pos.slice()); if (awTr.length > 26) awTr.shift(); }
    cs.awacs = { modelKey: 'a10', col: [155, 168, 180], pos: e2Pos, f: hv.slice(), r: ar, u: au, ab: false, scale: [1.8, 1.5, 1.8], label: 'E-2D AWACS 딜러', trail: awTr };

    const focusPt = V.add(V.madd(A0, hv, forward), [0, altOff * 0.55 + 160, 0]);
    const cf = V.norm(V.sub(focusPt, cs.cam.pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
    cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;
  }

  cs.actors = nextActors;

  if (t >= cs.dur) {
    const wNum = cs.waveNum;
    W.cutscene = null;
    if (W.mission === 9) {
      W.phase = 'XANXUS_BLOCKADE';
      if (typeof spawnM8JokerSquadron === 'function') spawnM8JokerSquadron(W);
    } else if (W.mission === 7) {
      W.phase = 'AAS_RAID';
      if (typeof spawnM6Squadron === 'function') spawnM6Squadron(W, wNum);
    } else {
      W.phase = 'M55_BOSS';
      if (typeof spawnM55AlliedSquadron === 'function') spawnM55AlliedSquadron(W, wNum);
    }
  }
}

function startM6GrandFormationCutscene(W) {
  const P = W.player;
  const hv = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
  const hr = [hv[2], 0, -hv[0]];
  W.phase = 'CUTSCENE';
  W.m6GrandCutscenePlayed = true;
  W.m55Awacs = '롱 캐스터';

  const anchor = [P.pos[0], Math.max(2400, P.pos[1]), P.pos[2]];
  const pKey = (P.ac && P.ac.key) || 'f22';
  const pCol = (typeof SEL_COL !== 'undefined' && SEL_COL[pKey]) ? SEL_COL[pKey] : [145, 158, 175];

  // 정면 카메라가 뒤쪽(-hv)을 바라볼 때:
  // 화면 좌측(Screen-Left) = +hr (so > 0), 화면 우측(Screen-Right) = -hr (so < 0)
  const slots = [
    // [1] 최선봉 정중앙: 스트레이 (Player)
    { model: pKey, col: pCol, fo: 0, so: 0, yo: -6, label: 'STRAY (WASP 2)' },

    // [2] 스트레이 바로 뒤: 와스프 편대 윙맨들 (Wasp 1, 3, 4)
    { model: 'f22', col: [110, 124, 142], fo: -24, so:  22, yo:  0, label: 'KNIGHT 1' },
    { model: 'f22', col: [110, 124, 142], fo: -24, so: -22, yo:  0, label: 'KNIGHT 2' },
    { model: 'f15', col: [118, 132, 150], fo: -44, so:   0, yo:  4, label: 'KNIGHT 4' },

    // [3] 좌측 날개(Screen-Left, so > 0): 스트라이더 편대 (F-22A x1 + F-15E x3)
    { model: 'f22', col: [88, 100, 118],  fo: -48, so:  50, yo:  5, label: 'STRIDER 1' },
    { model: 'f15', col: [112, 128, 148], fo: -66, so:  74, yo:  8, label: 'STRIDER 2' },
    { model: 'f15', col: [112, 128, 148], fo: -84, so:  98, yo: 11, label: 'STRIDER 3' },
    { model: 'f15', col: [112, 128, 148], fo: -70, so:  42, yo: 11, label: 'STRIDER 4' },

    // [4] 우측 날개(Screen-Right, so < 0): 조커 편대 (F/A-18E x4)
    { model: 'f18', col: [120, 136, 154], fo: -48, so: -50, yo:  5, label: 'JOKER 1' },
    { model: 'f18', col: [120, 136, 154], fo: -66, so: -74, yo:  8, label: 'JOKER 2' },
    { model: 'f18', col: [120, 136, 154], fo: -84, so: -98, yo: 11, label: 'JOKER 3' },
    { model: 'f18', col: [120, 136, 154], fo: -70, so: -42, yo: 11, label: 'JOKER 4' },

    // [5] 스트라이더 편대 뒤(Screen-Left 후열): 가루다 편대 (F-15E x2)
    { model: 'f15', col: [125, 144, 164], fo: -108, so:  66, yo: 18, label: 'GARUDA 1' },
    { model: 'f15', col: [125, 144, 164], fo: -124, so:  88, yo: 21, label: 'GARUDA 2' },

    // [6] 그 옆과 후방 양익: 비네임드 지원 편대들 (4~7차 증원 편대 8기)
    { model: 'rafale', col: [132, 146, 162], fo: -106, so:  124, yo: 16, label: 'ALLY 4-1' },
    { model: 'rafale', col: [132, 146, 162], fo: -124, so:  148, yo: 20, label: 'ALLY 4-2' },
    { model: 'f16v',   col: [142, 156, 174], fo: -144, so:   44, yo: 24, label: 'ALLY 6-1' },
    { model: 'f16v',   col: [142, 156, 174], fo: -158, so:  108, yo: 27, label: 'ALLY 6-2' },

    { model: 'su35',   col: [148, 156, 146], fo: -108, so:  -66, yo: 18, label: 'ALLY 5-1' },
    { model: 'su35',   col: [148, 156, 146], fo: -124, so:  -88, yo: 21, label: 'ALLY 5-2' },
    { model: 'f15',    col: [134, 148, 166], fo: -106, so: -124, yo: 16, label: 'ALLY 7-1' },
    { model: 'f15',    col: [134, 148, 166], fo: -124, so: -148, yo: 20, label: 'ALLY 7-2' },
  ];

  const camPos = V.add(V.madd(anchor, hv, 108), [0, 9, 0]);
  const lookAt = V.add(V.madd(anchor, hv, -70), [0, 10, 0]);
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || V.mul(hr, -1);
  const cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'm6_grand',
    mode: 'm6_grand_formation',
    t: 0,
    dur: 8.2,
    hv, hr, anchor, slots,
    unitText: 'ALLIED COALITION AIR FORCES — 7 SQUADRONS ASSEMBLED',
    callsignText: 'OPERATION SKY LIBERATION',
    badgeCol: '#ffd24a',
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    actors: [],
  };
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'wave7_grand', true);
  stepM6GrandFormationCutscene(W, 0);
}

function stepM6GrandFormationCutscene(W, dt) {
  const cs = W.cutscene;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  const t = cs.t, hv = cs.hv, hr = cs.hr;
  // 대편대와 카메라가 함께 앞으로 전진하며 미세하게 줌아웃·패닝되어 압도적인 대편대 위용을 보여줌
  const fwdDist = t * 180;
  const baseAnchor = V.madd(cs.anchor, hv, fwdDist);

  let r = V.norm(V.cross([0, 1, 0], hv));
  if (V.len(r) < 1e-4) r = hr.slice();
  const u = V.cross(hv, r);

  const oldActors = cs.actors || [];
  cs.actors = cs.slots.map((s, idx) => {
    const bob = Math.sin(t * 1.8 + idx * 0.7) * 0.45;
    const pos = V.add(V.madd(baseAnchor, hv, s.fo), V.add(V.mul(hr, s.so), [0, s.yo + bob, 0]));
    const tr = (oldActors[idx] && oldActors[idx].trail) ? oldActors[idx].trail : [];
    if (((t * 20) | 0) !== (((t - dt) * 20) | 0)) {
      tr.push(pos.slice());
      if (tr.length > 18) tr.shift();
    }
    return { modelKey: s.model, col: s.col, pos, f: hv.slice(), r: r.slice(), u: u.slice(), ab: false, scale: [1, 1, 1], trail: tr };
  });

  const camPos = V.add(V.madd(baseAnchor, hv, 92 + t * 4.5), [0, 7 + t * 0.4, 0]);
  const lookAt = V.add(V.madd(baseAnchor, hv, -72), [0, 11, 0]);
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || V.mul(hr, -1);
  const cu = V.cross(cf, cr);
  cs.cam = { pos: camPos, f: cf, r: cr, u: cu };

  if (t >= cs.dur) {
    W.cutscene = null;
    W.phase = 'AAS_RAID';
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'wave7_grand', true);
  }
}

function getMultiMslSpec(P) {
  return (P && P.hasBmlu && typeof BMLU_SPEC !== 'undefined') ? BMLU_SPEC : ADMM_SPEC;
}

function calcAdmmSmartLocks(W, P) {
  if (!P || !P.alive || !P.hasAdmm) return [];
  const avail = P.st.admm || 0;
  if (avail <= 0) return [];

  const SPEC = getMultiMslSpec(P);
  const dir = P.seekDir || P.f;
  const maxR = SPEC.range;
  const maxAng = SPEC.fovDeg * D2R;

  const cands = [];
  const pool = [...(W.bombers || []), ...(W.escorts || []), ...(W.ground || []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const e of pool) {
    if (!e || !e.alive || e.friendly || e.side === 0) continue;
    if (e.isAasPart && e.hitDirRule && !checkAasWeaponDir(W, e, P.pos, P.f).ok) continue;
    const rel = V.sub(e.pos, P.pos), d = V.len(rel);
    if (d > maxR || d < 80) continue;
    const ang = V.angle(rel, dir);
    if (ang > maxAng) continue;
    if (!hasLOS(P.pos, [e.pos[0], e.pos[1] + 5, e.pos[2]])) continue;
    const score = ang * 14000 + d * 0.45;
    cands.push({ e, d, ang, score });
  }
  cands.sort((a, b) => a.score - b.score);

  const inFlightDmg = {};
  for (const m of (W.admms || [])) {
    if (m.alive && !m.lost && m.tgt && m.tgt.alive) {
      const mDmg = (m.spec && m.spec.dmg) || ADMM_SPEC.dmg;
      inFlightDmg[m.tgt.id] = (inFlightDmg[m.tgt.id] || 0) + mDmg;
    }
  }

  let budget = Math.min(avail, SPEC.maxLocks);
  const locks = [];
  for (const c of cands) {
    if (budget <= 0) break;
    const alreadyIncomingDmg = inFlightDmg[c.e.id] || 0;
    const effHp = Math.max(0, c.e.hp - alreadyIncomingDmg);
    if (effHp <= 0 && !P.hasBmlu) continue;
    let need = Math.min(budget, Math.max(1, Math.ceil(Math.max(1, effHp) / SPEC.dmg)));
    // AAS 중장갑 추진기/코어는 열원 분산 설계로 1차 배분 시 부위별 마이크로 미사일 락온 수가 제한됨 (남은 미사일은 무인기 및 타 부위로 분산)
    if (c.e.isAasPart) {
      const partCap = P.hasBmlu ? 7 : 2;
      need = Math.min(need, partCap);
    }
    locks.push({ e: c.e, count: need, d: c.d });
    budget -= need;
  }
  // [BML-U 원작 고증: 46발 전탄 일제 사격(Full Salvo) 메커니즘]
  // 1차 격파 필요량 배분 후 남은 미사일이 있으면, 포착된 표적들에게 라운드로빈으로 끝까지 배분하여 무조건 46발 전탄을 일제 락온·사격한다!
  if (P.hasBmlu && budget > 0 && locks.length > 0) {
    const nonAasLocks = locks.filter((lk) => !lk.e.isAasPart);
    const poolLocks = nonAasLocks.length > 0 ? nonAasLocks : locks;
    let idx = 0;
    while (budget > 0) {
      poolLocks[idx % poolLocks.length].count++;
      budget--;
      idx++;
    }
  }
  return locks;
}

function fireAdmm(W) {
  const P = W.player; if (!P || !P.alive) return;
  const SPEC = getMultiMslSpec(P);
  if ((P.st.admm || 0) <= 0) {
    const rem = P.admmRegenT > 0 ? ` (${P.admmRegenT.toFixed(1)}s 후 재장전)` : '';
    msg(W, `${SPEC.name} 재장전 중입니다${rem}`, 1.5);
    return;
  }
  const locks = calcAdmmSmartLocks(W, P);
  if (!locks.length) {
    msg(W, `${SPEC.name}: 전방 ±${SPEC.fovDeg}° (${SPEC.range / 1000}km) 내 락온된 표적이 없습니다`, 1.5);
    return;
  }
  if (!W.admms) W.admms = [];

  let totalFired = 0;
  const gapDelay = P.hasBmlu ? 0.015 : 0.03;
  for (const lk of locks) {
    for (let k = 0; k < lk.count; k++) {
      const isTop = (totalFired % 2 === 0);
      const vSign = isTop ? 1 : -1;
      const latSign = ((totalFired >> 1) % 2 === 0 ? 1 : -1) * (0.6 + ((totalFired % 4) * 0.35));

      const ejectDir = V.norm(V.add(V.mul(P.u, vSign * 0.92), V.add(V.mul(P.r, latSign * 0.32), V.mul(P.f, 0.15))));
      const spawnPos = V.add(P.pos, V.add(V.mul(P.u, vSign * 1.8), V.add(V.mul(P.r, latSign * 1.1), V.mul(P.f, -1.2 + (totalFired % 4) * 0.7))));
      const initVel = V.madd(P.vel, ejectDir, SPEC.coldSpd + (totalFired % 4) * 4);

      W.admms.push({
        id: ++_id,
        type: P.hasBmlu ? 'bmlu' : 'admm',
        name: SPEC.name,
        spec: SPEC,
        owner: P,
        tgt: lk.e,
        orig: lk.e,
        pos: spawnPos,
        vel: initVel,
        fDir: P.f.slice(),
        isTop,
        delayT: totalFired * gapDelay,
        ignited: false,
        t: 0,
        alive: true,
        lost: false,
        trail: [],
      });
      P.st.admm--;
      totalFired++;
      W.stats.launched++;
      if (W.stats && W.stats.shotsFired) {
        if (lk.e.kind === 'bomber' || lk.e.kind === 'escort') W.stats.shotsFired.aam++;
        else W.stats.shotsFired.agm++;
      }
    }
  }

  // BML-U는 1회 살보 시 잔여 탄수와 무관하게 즉시 35초 전체 재장전에 돌입!
  if (P.hasBmlu) {
    P.st.admm = 0;
    P.admmRegenT = SPEC.reloadT;
  } else if (P.st.admm <= 0 && P.admmRegenT < 0) {
    P.admmRegenT = SPEC.reloadT;
  }

  call(W, `${SPEC.name} SALVO (${totalFired} LAUNCHED)`, P.hasBmlu ? '#ff9a3c' : '#ff4a6a');
  msg(W, `${SPEC.name} ${totalFired}발 일제 콜드런치 사출! (${locks.length}개 표적 스마트 배분 타격${P.hasBmlu ? ' — 35초 재장전 개시' : ''})`, 3);
}

function stepAdmmMissile(W, m, dt) {
  const SPEC = m.spec || ADMM_SPEC;
  if (m.delayT > 0) {
    m.delayT -= dt;
    m.pos = V.madd(m.pos, m.owner ? m.owner.vel : m.vel, dt);
    return;
  }
  m.t += dt;
  const prevPos = m.pos.slice();
  const T = m.tgt;
  if (!T || !T.alive) m.lost = true;

  let spd = V.len(m.vel) || 1;
  let dir = V.mul(m.vel, 1 / spd);

  if (m.t < SPEC.coldT) {
    m.vel[1] -= G0 * 0.35 * dt;
  } else {
    if (!m.ignited) {
      m.ignited = true;
      W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 1.6, big: false });
    }
    spd = Math.min(SPEC.speed, spd + SPEC.accel * dt);
    if (!m.lost && T && T.alive) {
      const isAir = T.kind === 'bomber' || T.kind === 'escort';
      const tof = clamp(V.dist(T.pos, m.pos) / Math.max(spd, 350), 0, 1.4);
      const leadPt = isAir ? V.madd(T.pos, T.vel || ZERO, tof * 0.72) : [T.pos[0], T.pos[1] + 2, T.pos[2]];
      const wantDir = V.norm(V.sub(leadPt, m.pos));
      const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
      const maxTurn = (m.t < SPEC.coldT + 0.8 ? SPEC.turn * 1.7 : SPEC.turn) * D2R * dt;
      dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    }
    m.vel = V.mul(dir, spd);
  }

  m.pos = V.madd(m.pos, m.vel, dt);
  if (m.ignited && ((m.t * 25) | 0) !== (((m.t - dt) * 25) | 0)) {
    m.trail.push(m.pos.slice());
    if (m.trail.length > 42) m.trail.shift();
  }

  if (!m.lost && T && T.alive) {
    const d0 = V.sub(V.madd(T.pos, T.vel || ZERO, -dt), prevPos);
    const sc = segClosest(d0, V.sub(T.vel || ZERO, m.vel), dt);
    const hitR = (T.radius || 8) + SPEC.radius;
    if (sc.dist <= hitR) {
      m.alive = false;
      W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: T.kind !== 'escort' && SPEC.dmg >= 50 });
      const isAir = T.kind === 'bomber' || T.kind === 'escort';
      if (T.isAasPart && T.hitDirRule && !checkAasWeaponDir(W, T, prevPos, m.vel).ok) {
        hurt(W, T, SPEC.dmg, `${SPEC.name} (다목적 마이크로 유도탄)`, { by: 'player', type: 'aim120' }, prevPos, m.vel);
        return;
      }
      if (isAir) recordPlayerDmg(T, 'aim120', SPEC.dmg);
      hurt(W, T, SPEC.dmg, `${SPEC.name} (다목적 마이크로 유도탄)`, { by: 'player', type: 'aim120' }, prevPos, m.vel);
      if (W.stats && W.stats.hits) {
        if (isAir) W.stats.hits.aam++;
        else W.stats.hits.agm++;
      }
      recordHitFeedback(W, { kill: !T.alive });
      return;
    }
  }

  const gh = terrainH(m.pos[0], m.pos[2]);
  if (m.pos[1] <= gh) {
    m.alive = false;
    W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: false });
    return;
  }
  if (m.t > SPEC.life) m.alive = false;
}

function pickUav45FirstSightTarget(W, uav, assignedSet) {
  const P = W.player;
  const refPos = uav ? uav.pos : (P ? P.pos : [0, 0, 0]);
  const refFwd = (uav && uav.f && V.len(uav.f) > 0.1) ? uav.f : (P ? (P.seekDir || P.f) : [0, 0, 1]);
  const pool = [
    ...(W.escorts || []),
    ...(W.bombers || []),
    ...(W.ground || []),
  ].filter((e) => e && e.alive && !e.friendly && e.side !== 0);
  if (!pool.length) return null;

  // 1순위: 시야(전방 콘 ±65° 및 가시선 hasLOS) 안에서 기수 정면에 가장 먼저 들어오고 가까운 적
  let bestSight = null, bestSightScore = Infinity;
  let bestAny = null, bestAnyScore = Infinity;

  for (const e of pool) {
    const rel = V.sub(e.pos, refPos), d = V.len(rel) || 1;
    const ang = V.angle(rel, refFwd);
    const hasSight = hasLOS(refPos, [e.pos[0], e.pos[1] + 5, e.pos[2]]);
    const dupPenalty = (assignedSet && assignedSet.has(e) && pool.length > 1) ? 14000 : 0;
    const airBonus = (e.kind === 'escort' || e.kind === 'bomber') ? 0 : 4500;

    if (ang <= 65 * D2R && hasSight) {
      const score = ang * 18000 + d * 0.45 + dupPenalty + airBonus;
      if (score < bestSightScore) {
        bestSightScore = score;
        bestSight = e;
      }
    }
    const anyScore = ang * 9000 + d * 0.65 + (hasSight ? 0 : 12000) + dupPenalty + airBonus;
    if (anyScore < bestAnyScore) {
      bestAnyScore = anyScore;
      bestAny = e;
    }
  }
  return bestSight || bestAny;
}

function deployUav45(W) {
  const P = W.player; if (!P || !P.alive) return;
  const isRavenPlsl = P.uavType === 'raven_plsl' || (P.ac && P.ac.key === 'adf11f' && P.uavType !== 'x40tls');
  const isX40Tls = !isRavenPlsl && (P.uavType === 'x40tls' || (P.ac && P.ac.key === 'x40'));
  const spec = (isRavenPlsl && typeof RAVEN_UAV_SPEC !== 'undefined')
    ? RAVEN_UAV_SPEC
    : ((isX40Tls && typeof X40_TLS_UAV_SPEC !== 'undefined') ? X40_TLS_UAV_SPEC : UAV45_SPEC);
  if ((P.st.uav45 || 0) <= 0) {
    msg(W, isRavenPlsl
      ? `${spec.name}: 이미 ${spec.maxCount}기를 모두 사출했습니다 (PLSL 펄스 레이저 자율 교전 중)`
      : isX40Tls
        ? `${spec.name}: 이미 ${spec.maxCount}기를 모두 사출했습니다 (저출력 TLS 자율 교전 중)`
        : 'UAV-45 Malebolge: 이미 2기를 모두 사출했습니다 (명령 무관 시야 내 적 자율 교전 중)', 2);
    return;
  }
  if (!W.wingmen) W.wingmen = [];
  const count = P.st.uav45;
  const assigned = new Set();
  for (let i = 0; i < count; i++) {
    const side = (i % 2 === 0) ? -1 : 1;
    const latOff = isX40Tls ? (i < 2 ? 16 : 28) : (isRavenPlsl ? 22 : 18);
    const vOff = isX40Tls ? (i < 2 ? -1.8 : 1.6) : -2.5;
    const spawnPos = V.add(P.pos, V.add(V.mul(P.r, side * latOff), V.mul(P.u, vOff)));
    const idx = W.wingmen.length;
    const uav = mkWingman(idx, spawnPos, V.madd(P.vel, P.r, side * 12), 'f16');
    uav.isUav45 = true;
    uav.isX40TlsUav = isX40Tls;
    uav.isRavenPlslUav = isRavenPlsl;
    uav.uavParent = P;
    uav.uavParentId = P.id;
    uav.uavSpec = spec;
    uav.autonomousSightHunt = true; // 편대 명령(HOLD 등)과 무관하게 시야 내 표적 자율 추적
    uav.ace = '16';
    uav.code = isRavenPlsl ? `WPN-UAV-${i + 1}` : (isX40Tls ? `TLS-UAV-${i + 1}` : `UAV-${i + 1}`);
    uav.model = (isRavenPlsl || isX40Tls) ? (spec.model || 'x40uav') : 'f16';
    uav.hp = uav.hpMax = spec.hp;
    uav.gMax = spec.gMax || 28;
    uav.fuel = uav.fuelMax = spec.fuelLb;
    if (isRavenPlsl) {
      uav.st = { aim120: 0, aim7: 0, aim9: 0, gun: 9999, cm: 0 };
      uav.ravenPlsl = { burstLeft: 0, burstT: 0, cd: 0 };
    } else if (isX40Tls) {
      uav.st = { aim120: 0, aim7: 0, aim9: 0, gun: 0, cm: 0 };
      uav.uavTls = { activeT: 0, cd: 0, beamP0: null, beamP1: null };
    } else {
      uav.st = { aim120: 0, aim7: 0, aim9: 0, gun: spec.gun, cm: 0 };
    }
    uav.baseSt = Object.assign({}, uav.st);
    const firstTgt = pickUav45FirstSightTarget(W, uav, assigned);
    if (firstTgt) {
      uav.tgt = firstTgt;
      uav.status = 'ENGAGE';
      assigned.add(firstTgt);
    }
    W.wingmen.push(uav);
  }
  P.st.uav45 = 0;
  if (isRavenPlsl) {
    call(W, `PLSL WEAPON UAV x${count} DEPLOYED!`, '#38f2ff');
    msg(W, `ADF-11F PLSL Weapon UAV ${count}기 사출 완료! (HP ${spec.hp} · ${spec.gMax}G 초고기동 · 2.6km 청백색 PLSL 4연발 점사 자율 교전!)`, 5);
  } else if (isX40Tls) {
    call(W, `X-40 WING-UNIT TLS UAV x${count} DEPLOYED!`, '#ff6a8a');
    msg(W, `X-40 윙 유닛 저출력 TLS UAV ${count}기 사출 완료! (HP ${spec.hp} · ${spec.gMax}G 초고기동 · 장탄 무제한 저출력 TLS ${spec.tlsDps} DPS 자율 교전!)`, 5);
  } else {
    call(W, 'UAV-45 MALEBOLGE DEPLOYED — AUTONOMOUS HUNT!', '#6cf');
    msg(W, 'UAV-45 말레볼제 2기 사출 완료! (편대 명령과 무관하게 사출 직후 시야에서 가장 먼저 보이는 적부터 자율 추적·격멸합니다!)', 5);
  }
}

if (typeof window !== 'undefined' && !window._cfa44KeyHooked) {
  window._cfa44KeyHooked = true;
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const k = ev.code || ev.key;
    const is6 = k === 'Digit6' || k === '6';
    const is7 = k === 'Digit7' || k === '7';
    if (!is6 && !is7) return;
    setTimeout(() => {
      try {
        const W = window.W || (typeof getWorld === 'function' ? getWorld() : null);
        const P = W && W.player;
        if (!P || !P.alive) return;
        if (is6 && (P.hasAdmm || P.hasMpbm)) {
          P.wsel = 6;
          if (W.msgs) W.msgs = W.msgs.filter((m) => !String(m.text).includes('6번 무장'));
        } else if (is7 && P.hasUav45) {
          P.wsel = 7;
          if (W.msgs) W.msgs = W.msgs.filter((m) => !String(m.text).includes('7번 무장'));
        }
      } catch (e) {}
    }, 0);
  }, true);
}

function aasToWorld(aas, rel) {
  return V.add(aas.pos, V.add(V.add(V.mul(aas.r, rel[0]), V.mul(aas.u, rel[1])), V.mul(aas.f, rel[2])));
}

function spawnAasUavSwarm(W, count, mode) {
  const aas = W.aas, P = W.player;
  if (!aas || !aas.alive) return 0;
  const USPEC = AAS_SPEC.uav;
  const activeUavs = W.escorts.filter((e) => e.alive && e.isM6Uav).length;
  const cap = mode === 'OVERDRIVE' ? USPEC.maxActive + 6 : USPEC.maxActive;
  const toSpawn = Math.max(0, Math.min(count || USPEC.periodicCount, cap - activeUavs));
  if (toSpawn <= 0) return 0;

  aas.uavWaveSeq = (aas.uavWaveSeq || 0) + 1;
  aas.bayGlowT = 3.2; // 주익 하부 도킹 베이 사출 경고등 점등 시간

  for (let i = 0; i < toSpawn; i++) {
    const bayIdx = ((aas.uavBayCursor = (aas.uavBayCursor || 0) + 1) + i) % USPEC.bayOffsets.length;
    const relBay = USPEC.bayOffsets[bayIdx];
    const wPos = aasToWorld(aas, [relBay[0], relBay[1] - 4, relBay[2]]);
    const sideSign = relBay[0] >= 0 ? 1 : -1;

    // 역할 배분:
    // - HUNTER: 플레이어(및 아군기)를 15G 기동 + AIM-9X + 기관포로 집요하게 추격
    // - SHIELD: AAS 프로펠러 후방 350~850m 반경을 선회하며 플레이어의 락온(특히 BML-U/ADMM/암람)을 분산시키고 후방 접근기를 요격
    const isShield = mode === 'OVERDRIVE' ? (i % 4 === 0) : mode === 'EMERGENCY' ? (i % 3 === 0) : (i % 2 === 1);
    const role = isShield ? 'SHIELD' : 'HUNTER';

    const uav = mkEscort('16', wPos, sideSign, aas.f.slice());
    uav.isM6Uav = true;
    uav.uavRole = role;
    uav.code = '101';
    uav.callsign = role === 'SHIELD' ? `MQ-101 GUARD #${i + 1}` : `MQ-101 HUNTER #${i + 1}`;
    uav.hp = uav.hpMax = USPEC.hp;
    uav.radius = 5.2;
    uav.gMax = USPEC.gMax;
    uav.hunt = true;
    uav.m6DropT = USPEC.dropDuration + (i % 4) * 0.14; // 언더윙 수직 콜드런치 낙하 시간
    uav.m6Ignited = false;
    uav.shieldIdx = i;
    // 콜드런치 초기 속도: AAS 속도에 더해 아래쪽(-u) 및 바깥쪽(r)으로 분리 낙하
    uav.vel = V.add(aas.vel, V.add(V.mul(aas.u, -48 - (i % 3) * 8), V.mul(aas.r, sideSign * 22)));
    uav.st = {
      aim120: 0,
      aim7: 0,
      aim9: 0, // MQ-101 무인기 AIM-9X 완전 제거 (기관포 전용)
      gun: 99999,
      cm: role === 'SHIELD' ? 6 : 2,
    };
    uav.msl9T = 2.5 + (i % 3) * 1.2;
    W.escorts.push(uav);
  }

  if (mode === 'OVERDRIVE') {
    call(W, `WARNING — AAS OVERDRIVE: MQ-101 x${toSpawn} LAUNCHED!`, '#ff2255');
    msg(W, `경고: 코어 노출에 대응해 AAS가 최후 방어용 MQ-101 무인기 ${toSpawn}기를 일제 사출하고 전 무장 출력을 극대화했습니다!`, 5.5);
  } else if (mode === 'EMERGENCY') {
    call(W, `AAS COUNTER-SWARM — MQ-101 x${toSpawn} DEPLOYED!`, '#ff9a3c');
    msg(W, `추진기 피격 감지! AAS 주익 하부에서 긴급 방어용 MQ-101 무인기 ${toSpawn}기가 사출되었습니다!`, 4.2);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'uavEmergency', false);
  } else {
    call(W, `MQ-101 UAV SWARM DEPLOYED (x${toSpawn})`, '#fa4');
    msg(W, `AAS 주익 하부 도킹 베이에서 MQ-101 무인 전투기 ${toSpawn}기가 사출되었습니다! (현재 무인기 ${activeUavs + toSpawn}기 기동 중)`, 4.0);
    if (aas.uavWaveSeq === 1 && typeof triggerScenarioEvent === 'function') {
      triggerScenarioEvent(W, 'uavSwarm1', false);
    }
  }
  return toSpawn;
}

function buildMission6(W, opt) {
  const P = W.player;
  P.pos = MISSION6.startPos.slice();
  P.vel = [0, 0, 240]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.80;

  W.m55Awacs = '나이트워치';
  W.m6Elapsed = 0;
  W.m6WaveIdx = 0;
  W.m6GrandCutscenePlayed = false;

  // 초기 아군 와스프 편대 윙맨 3기
  spawnWingmen(W, true, 3, 'f15');
  W.order = 'VIEW';

  // AAS 본체 초기화 (속도 400kt = 약 205.8m/s, 선회반경 14.5km, 전폭 1.1km)
  const orbitCenter = [0, MISSION6.aasAlt, MISSION6.aasStartPos[2] + MISSION6.aasOrbitR];
  const aas = {
    id: ++_id,
    kind: 'aas',
    name: AAS_SPEC.name,
    alive: true,
    t: 0,
    overdrive: false,
    orbitCenter,
    theta: -Math.PI * 0.5,
    pos: MISSION6.aasStartPos.slice(),
    vel: [MISSION6.aasSpd, 0, 0],
    f: [1, 0, 0],
    r: [0, 0, -1],
    u: [0, 1, 0],
    tls: { state: 'IDLE', timer: 0, cd: 4.5, aimDir: [1, 0, 0], tgt: null },
    pl: { burstT: 0, pauseT: 0.5, gunAcc: 0 },
    samTimer: 2.5,
    samIdx: 0,
    uavTimer: 7.5,           // 출격 후 7.5초 만에 첫 MQ-101 무인기 편대 사출!
    uavWaveSeq: 0,
    uavBayCursor: 0,
    bayGlowT: 0,
    parts: [],
  };

  // 파괴 목표 부위 생성 (주 프로펠러 2개[각 2,800HP · 1회 재생], 보조 프로펠러 6개[각 1,450HP], 파괴 가능 무장[TLS 200HP, PLSL 140HP, SAM x12 각 120HP · 재생 없음], 동체 하부 코어 1개[5,200HP])
  for (const p of AAS_SPEC.parts) {
    const isCore = p.partType === 'bellyCore';
    const isWpn = p.partType === 'aasWeapon';
    const wPos = aasToWorld(aas, p.relPos);
    const part = mkBomber(wPos, aas.f, {
      isAasPart: true,
      partKey: p.key,
      partType: p.partType,
      wpnKind: p.wpnKind || null,
      samIdx: p.samIdx != null ? p.samIdx : null,
      hitDirRule: p.hitDirRule || null,
      name: p.name,
      callsign: p.label,
      code: isCore ? 'COR' : isWpn ? (p.wpnKind === 'tls' ? 'TLS' : p.wpnKind === 'plsl' ? 'PLS' : 'SAM') : 'PRP',
      hp: p.hp,
      hpMax: p.hp,
      radius: p.radius,
      relPos: p.relPos.slice(),
      regenLeft: p.regenMax || 0,
      regenTimer: 0,
      alive: !isCore,
      locked: isCore,
    });
    aas.parts.push(part);
    W.bombers.push(part);
  }
  W.aas = aas;

  // 초동 전위 유인 호위기 4기 + 초기 MQ-101 호위 무인기 4기 배치
  const guardMix = ['15', '15', '18', '18'];
  guardMix.forEach((code, idx) => {
    const gp = [aas.pos[0] + (idx - 1.5) * 850, aas.pos[1] - 180, aas.pos[2] - 2400];
    const rCode = typeof resolveEnemyCodeForWorld === 'function' ? resolveEnemyCodeForWorld(W, code, { slotIdx: idx, waveKey: 'sp1_aas_guard' }) : code;
    const e = mkEscort(rCode, gp, idx % 2 ? 1 : -1, [0, 0, -1]);
    e.hfwd = [0, 0, -1]; e.hside = [1, 0, 0]; e.hunt = true; e.hpMax = e.hp;
    if (idx === 0) {
      e.isFlightLead = true;
      e.callsign = ((ENEMY_TYPES[rCode] && ENEMY_TYPES[rCode].name) || rCode) + ' [LEAD]';
    }
    W.escorts.push(e);
  });

  msg(W, 'SP1 정의와 자유: 전폭 1.1km 공중전함 AAS의 주 프로펠러(2기·1회 재생)와 보조 프로펠러(6기)를 모두 파괴해 하부 코어를 개방하라! (MQ-101 무인기 사출 주의)', 9);

  // SP1 인트로 3D 컷신 자동 재생 (에이스 컴뱃 7 '저스티스' 출현 오마주 · 14.5초 · Space/ESC 스킵 지원)
  startAasIntroCutscene(W);
}

function startAasIntroCutscene(W) {
  const aas = W && W.aas;
  if (!aas || !aas.alive) return;
  const prevPhase = W.phase || 'AIR';
  W.phase = 'CUTSCENE';

  const ap = aas.pos;
  const camPos = [ap[0] + 620, ap[1] - 110, ap[2] - 780];
  const lookAt = [ap[0], ap[1] + 10, ap[2]];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
  const cu = V.cross(cf, cr);

  // 컷 3 MQ-101 무인기 사출 연출용 초기 도킹 베이 시드 (16기)
  const bayList = (typeof AAS_SPEC !== 'undefined' && AAS_SPEC.uav && AAS_SPEC.uav.bayOffsets)
    ? AAS_SPEC.uav.bayOffsets
    : [[-260, -14, -10], [-190, -14, -10], [-120, -14, -10], [-60, -14, -10], [60, -14, -10], [120, -14, -10], [190, -14, -10], [260, -14, -10]];
  const uavDrops = [];
  for (let i = 0; i < 16; i++) {
    const bay = bayList[i % bayList.length];
    uavDrops.push({
      bay: [bay[0] + ((i >= bayList.length) ? (i % 2 ? 22 : -22) : 0), bay[1] - 4, bay[2] - (i >= bayList.length ? 16 : 0)],
      delay: 7.75 + (i % 8) * 0.14 + Math.floor(i / 8) * 0.42,
      sideSign: bay[0] >= 0 ? 1 : -1,
      spread: 0.32 + (i % 4) * 0.18,
      trail: [],
    });
  }

  W.cutscene = {
    key: 'aas_intro',
    mode: 'aas_intro',
    skippable: true,
    prevPhase,
    t: 0,
    dur: 14.5,
    apsAlpha: 0,
    apsPulse: 0,
    tlsFired: false,
    tlsBeam: null,
    dronesDropped: false,
    uavDrops,
    radioFlags: {},
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    actors: [],
  };
  stepAasIntroCutscene(W, 0);
}

function finishAasIntroCutscene(W) {
  const cs = W && W.cutscene;
  if (!cs || cs.mode !== 'aas_intro') return;
  const aas = W.aas;
  W.cutscene = null;
  W.phase = cs.prevPhase || 'AIR';
  W.flash = 0;
  if (aas) {
    aas.bayGlowT = 0;
    if (aas.tls) {
      aas.tls.state = 'IDLE';
      aas.tls.timer = 0;
    }
    for (const part of (aas.parts || [])) {
      part.pos = aasToWorld(aas, part.relPos);
      part.f = aas.f.slice();
      part.r = aas.r.slice();
      part.u = aas.u.slice();
    }
  }
  call(W, 'ARSENAL BIRD "JUSTICE" — DESTROY ALL 8 PROPELLERS!', '#6cf');
  msg(W, 'SP1 정의와 자유: 공중무인기모함 아스널 버드 "저스티스"와 교전 개시! 주 프로펠러(2기)와 보조 프로펠러(6기)를 모두 파괴하라!', 8.0);
}

function stepAasIntroCutscene(W, dt) {
  const cs = W.cutscene, aas = W.aas;
  if (!cs || !aas) return;
  cs.t += dt;
  aas.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2.5));
  W.flash = Math.max(0, (W.flash || 0) - dt * 1.4);

  const t = cs.t;
  const rf = cs.radioFlags || (cs.radioFlags = {});
  const ap = aas.pos;
  const toW = (rel) => aasToWorld(aas, rel);

  const setLookCam = (pos, target) => {
    const cf = V.norm(V.sub(target, pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
    cs.cam = { pos, f: cf, r: cr, u: V.cross(cf, cr) };
  };

  // 무전 타임라인 (기존 SP1 나이트 편대 & AWACS 나이트워치 톤)
  if (t >= 0.25 && !rf.r0) {
    rf.r0 = true;
    pushCutsceneRadio(W, 'AWACS 나이트워치', "구름 위 초대형 항적 포착! 전폭 1.1킬로미터… 공중무인기모함 아스널 버드 2번기 '저스티스'입니다!", 3.2, true);
  }
  if (t >= 2.25 && !rf.r1) {
    rf.r1 = true;
    pushCutsceneRadio(W, "나이트 3 '보라매'", '1킬로가 넘는 전익기가 하늘을 날고 있다고?! 물리 법칙을 완전히 무시한 괴물이야…!', 2.4, true);
  }
  if (t >= 4.05 && !rf.r2) {
    rf.r2 = true;
    pushCutsceneRadio(W, "나이트 2 '라이트닝'", '엄마야! 기체 전체에 마이크로웨이브 방어막이랑 기수 레이저가 켜졌어!', 2.4, true);
  }
  if (t >= 6.0 && !rf.r3) {
    rf.r3 = true;
    pushCutsceneRadio(W, '이타노 레이', '저스티스… 함부로 정면 아래로 파고들면 그대로 전기 통닭이 될 거다!', 2.3, true);
  }
  if (t >= 7.85 && !rf.r4) {
    rf.r4 = true;
    pushCutsceneRadio(W, 'AWACS 나이트워치', '하부 도킹 베이 개방! 함재 무인기 MQ-101 대량 사출 확인, 요격 대형을 갖춰라!', 2.5, true);
  }
  if (t >= 9.75 && !rf.r5) {
    rf.r5 = true;
    pushCutsceneRadio(W, "나이트 4 '슬램'", '숫자가 끝도 없이 쏟아져 내려오네… 원거리는 드론, 근거리는 레이저라니 난공불락이군.', 2.3, true);
  }
  if (t >= 11.45 && !rf.r6) {
    rf.r6 = true;
    pushCutsceneRadio(W, '이타노 레이', '포기하긴 일러. 나이트 편대, 저스티스 요격에 돌입한다! 놈의 프로펠러부터 모조리 박살내!', 3.0, true);
  }

  cs.tlsBeam = null;

  // [Cut 1: 0.0 ~ 3.8s] 구름을 뚫고 드러나는 1.1km 순백의 전익기 '저스티스' 정면 웅장 패닝
  if (t < 3.8) {
    const f1 = clamp(t / 3.8, 0, 1);
    cs.apsAlpha = 0;
    aas.bayGlowT = 0;
    cs.actors = [];
    const camPos = toW([380 - f1 * 620, -135 + f1 * 215, 760 - f1 * 180]);
    const lookAt = toW([0, 12, 25]);
    setLookCam(camPos, lookAt);
  }
  // [Cut 2: 3.8 ~ 7.6s] APS 마이크로웨이브 방어막 돔 전개 & 기수 TLS 전방 경고 발사
  else if (t < 7.6) {
    const lt = t - 3.8;
    const f2 = clamp(lt / 3.8, 0, 1);
    cs.apsAlpha = clamp(lt / 0.85, 0, 1) * clamp((3.8 - lt) / 0.65, 0, 1);
    cs.apsPulse = lt;
    aas.bayGlowT = 0;
    cs.actors = [];

    if (t >= 5.15 && !cs.tlsFired) {
      cs.tlsFired = true;
      W.flash = 0.55;
      triggerCamShake(W, 1.5, 0.50);
      if (typeof SFX !== 'undefined' && SFX.laser) SFX.laser();
    }
    if (t >= 5.15 && t < 6.85) {
      const tlsP0 = toW([0, -16, 118]);
      const sweep = Math.sin((t - 5.15) * 2.2) * 0.22;
      const aimDir = V.norm(V.add(V.add(V.mul(aas.f, 0.96), V.mul(aas.r, sweep)), V.mul(aas.u, -0.14)));
      cs.tlsBeam = { p0: tlsP0, p1: V.madd(tlsP0, aimDir, 3600), intense: t < 6.1 };
    }

    const camPos = toW([-340 - f2 * 180, -45 + Math.sin(f2 * Math.PI) * 95, 520 - f2 * 240]);
    const lookAt = toW([0, -10, 70]);
    setLookCam(camPos, lookAt);
  }
  // [Cut 3: 7.6 ~ 11.2s] 동체 하부 로우 앵글 — 도킹 베이 주황 발광 + MQ-101 16기 폭포수 사출!
  else if (t < 11.2) {
    const lt = t - 7.6;
    const f3 = clamp(lt / 3.6, 0, 1);
    cs.apsAlpha = 0.16 * clamp(1 - lt / 1.2, 0, 1);
    aas.bayGlowT = 2.4;
    if (t >= 7.8 && !cs.dronesDropped) {
      cs.dronesDropped = true;
      triggerCamShake(W, 0.9, 0.35);
    }

    const droneActors = [];
    for (const d of (cs.uavDrops || [])) {
      const age = t - d.delay;
      if (age < 0) continue;
      const dropY = -Math.min(190, age * 92 + age * age * 14);
      const latX = d.sideSign * (age * age * 48 * d.spread);
      const fwdZ = age * 215;
      const pos = toW([d.bay[0] + latX, d.bay[1] + dropY, d.bay[2] + fwdZ]);
      const pullUp = clamp((age - 0.55) / 1.1, 0, 1);
      const dirLoc = V.norm([d.sideSign * d.spread * (0.35 + pullUp * 0.45), -0.75 + pullUp * 0.85, 0.65 + pullUp * 0.55]);
      const fDir = V.norm(V.add(V.add(V.mul(aas.r, dirLoc[0]), V.mul(aas.u, dirLoc[1])), V.mul(aas.f, dirLoc[2])));
      let rDir = V.norm(V.cross([0, 1, 0], fDir));
      if (V.len(rDir) < 1e-4) rDir = [1, 0, 0];
      const uDir = V.cross(fDir, rDir);
      if (dt > 0 && (((t * 24) | 0) !== (((t - dt) * 24) | 0))) {
        d.trail.push(pos.slice());
        if (d.trail.length > 18) d.trail.shift();
      }
      droneActors.push({
        modelKey: 'f16',
        col: [232, 238, 246],
        pos,
        f: fDir,
        r: rDir,
        u: uDir,
        ab: age > 0.35,
        scale: [0.62, 0.62, 0.68],
        trail: d.trail,
      });
    }
    cs.actors = droneActors;

    const camPos = toW([260 - f3 * 520, -255 - f3 * 35, 340 + f3 * 180]);
    const lookAt = toW([0, -75 - f3 * 45, 45]);
    setLookCam(camPos, lookAt);
  }
  // [Cut 4: 11.2 ~ 14.5s] 나이트 편대 4기 편대 돌입 추격 샷 & ARSENAL BIRD 타이틀 카드
  else {
    const lt = t - 11.2;
    const f4 = clamp(lt / 3.3, 0, 1);
    cs.apsAlpha = 0.14;
    aas.bayGlowT = 0.8;

    const toBoss = V.norm(V.sub(ap, W.player.pos));
    let rightV = V.norm(V.cross([0, 1, 0], toBoss));
    if (V.len(rightV) < 1e-4) rightV = [1, 0, 0];
    const upV = V.cross(toBoss, rightV);
    const baseAnchor = V.madd(ap, toBoss, -2250 + lt * 260);
    const pModel = (W.player && W.player.ac && W.player.ac.model && (typeof MODELS === 'undefined' || MODELS[W.player.ac.model])) ? W.player.ac.model : 'f15';
    const formOffsets = [
      { so: 0,    yo: 0,   fo: 22,  m: pModel, col: [98, 152, 214] },
      { so: -34,  yo: 8,   fo: -12, m: 'f15',  col: [84, 134, 196] },
      { so: 34,   yo: 8,   fo: -12, m: 'f15',  col: [84, 134, 196] },
      { so: 66,   yo: 16,  fo: -42, m: 'f15',  col: [84, 134, 196] },
    ];
    const oldActors = cs.actors || [];
    const nextActors = [];
    formOffsets.forEach((fo, idx) => {
      const pos = V.add(baseAnchor, V.add(V.add(V.mul(rightV, fo.so), V.mul(upV, fo.yo - 140 + f4 * 45)), V.mul(toBoss, fo.fo)));
      const prev = oldActors[idx] && oldActors[idx]._knight ? oldActors[idx].trail : [];
      if (dt > 0 && (((t * 25) | 0) !== (((t - dt) * 25) | 0))) {
        prev.push(pos.slice());
        if (prev.length > 20) prev.shift();
      }
      nextActors.push({
        _knight: true,
        modelKey: fo.m,
        col: fo.col,
        pos,
        f: toBoss,
        r: rightV,
        u: upV,
        ab: true,
        scale: [1, 1, 1],
        trail: prev,
      });
    });
    cs.actors = nextActors;

    const leadPos = nextActors[0].pos;
    const camPos = V.add(leadPos, V.add(V.add(V.mul(toBoss, -115), V.mul(rightV, -38 + f4 * 26)), V.mul(upV, 24)));
    const lookAt = V.madd(ap, upV, 15);
    setLookCam(camPos, lookAt);
  }

  if (t >= cs.dur) {
    finishAasIntroCutscene(W);
  }
}

function stepAas(W, dt) {
  const aas = W.aas, P = W.player;
  if (!aas || !aas.alive) return;
  aas.t += dt;
  if (aas.bayGlowT > 0) aas.bayGlowT = Math.max(0, aas.bayGlowT - dt);
  W.tlsWarn = false;

  // 1) AAS 완만한 대화면 선회 비행 (400kt)
  const mainAlive = aas.parts.filter((p) => p.partType === 'mainProp' && p.alive).length;
  const spd = MISSION6.aasSpd * (0.82 + 0.09 * mainAlive);
  const omega = spd / MISSION6.aasOrbitR;
  aas.theta += omega * dt;

  const cx = aas.orbitCenter[0], cy = aas.orbitCenter[1], cz = aas.orbitCenter[2], R = MISSION6.aasOrbitR;
  aas.pos = [cx + Math.cos(aas.theta) * R, cy + Math.sin(aas.t * 0.25) * 35, cz + Math.sin(aas.theta) * R];
  const f = V.norm([-Math.sin(aas.theta), 0, Math.cos(aas.theta)]);
  let r = V.norm(V.cross([0, 1, 0], f)), u = V.cross(f, r);
  r = rotV(r, f, -7 * D2R); u = rotV(u, f, -7 * D2R);
  aas.f = f; aas.r = r; aas.u = u;
  aas.vel = V.mul(f, spd);

  // 2) 프로펠러, 무장 및 동체 하부 코어 위치 동기화 & 주 프로펠러 1회 재생 처리
  const props = aas.parts.filter((p) => p.partType === 'mainProp' || p.partType === 'subProp');
  const anyPropAlive = props.some((p) => p.alive);
  for (const part of aas.parts) {
    part.pos = aasToWorld(aas, part.relPos);
    part.vel = aas.vel.slice();
    part.f = aas.f.slice(); part.r = aas.r.slice(); part.u = aas.u.slice();

    if (!part.alive && part.regenTimer > 0) {
      part.regenTimer -= dt * (anyPropAlive ? 1 : 2.5);
      if (part.regenTimer <= 0) {
        part.regenTimer = 0;
        part.alive = true;
        part.hp = part.hpMax;
        call(W, `${part.name} REGENERATED (1/1)!`, '#fa4');
        msg(W, `경고: AAS 예비 동력으로 ${part.callsign}(${part.hpMax}HP)가 재생되었습니다! 다시 파괴하십시오!`, 4.5);
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'mainPropRegen', false);
      }
    }
  }

  // 프로펠러 절반(영구 파괴 4/8기) 달성 시 중간 체크포인트 저장
  const permDeadProps = props.filter((p) => !p.alive && !(p.regenTimer > 0) && !(p.regenLeft > 0)).length;
  if (!aas._cpHalfProps && permDeadProps >= 4 && permDeadProps < props.length && !W.over) {
    aas._cpHalfProps = true;
    if (typeof saveCheckpoint === 'function') {
      saveCheckpoint(W, 'AAS 프로펠러 절반(4/8) 파괴 완료', { resupplyOnLoad: true, persistent: true });
    }
  }

  // 모든 프로펠러(주 2 + 재생 2 + 보조 6) 완전 파괴 시 동체 하부 코어 개방 + 광폭화(Overdrive) + MQ-101 10기 사출! (무장 파괴 여부와 무관하게 프로펠러 전멸 시 개방)
  const allPropsDead = props.every((p) => !p.alive && !(p.regenTimer > 0) && !(p.regenLeft > 0));
  const corePart = aas.parts.find((p) => p.partType === 'bellyCore');
  if (allPropsDead && corePart && corePart.locked) {
    corePart.locked = false;
    corePart.alive = true;
    corePart.hp = corePart.hpMax;
    aas.overdrive = true;
    aas._cpHalfProps = true;
    call(W, 'ALL PROPELLERS DESTROYED — VENTRAL CORE EXPOSED!', '#ff3a3a');
    msg(W, `주·보조 프로펠러 전멸! AAS 동체 하부의 중앙 코어(${corePart.hpMax}HP)가 노출되었습니다!`, 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'coreExposed', true);
    spawnAasUavSwarm(W, AAS_SPEC.uav.coreOverdriveCount, 'OVERDRIVE');
    if (typeof saveCheckpoint === 'function') {
      saveCheckpoint(W, '전 프로펠러 완파 · 하부 코어 개방', { resupplyOnLoad: true, persistent: true });
    }
  }

  const alliesPool = [P, ...(W.wingmen || [])].filter((u) => u && u.alive);
  if (!alliesPool.length) return;

  // 2-B) 주기적 MQ-101 무인 전투기 편대 사출 타이머 (평상시 32초 / 코어 노출 광폭화 시 22초 주기)
  if (!W.cutscene && !W.over) {
    aas.uavTimer = (aas.uavTimer || AAS_SPEC.uav.periodicInterval) - dt;
    if (aas.uavTimer <= 0) {
      aas.uavTimer = aas.overdrive ? 22 : AAS_SPEC.uav.periodicInterval;
      spawnAasUavSwarm(W, AAS_SPEC.uav.periodicCount, 'PERIODIC');
    }
  }

  if (isTestCeasefire(W)) return;
  // 3) 전방 60도 커버 TLS (반각 30도 = 총 60도, TLS 부위 생존 시에만 작동!)
  const tlsPart = aas.parts.find((p) => p.wpnKind === 'tls');
  const tlsAlive = !tlsPart || tlsPart.alive;
  const TSPEC = AAS_SPEC.tls;
  const tlsPos = aasToWorld(aas, TSPEC.relPos);
  const halfCone = TSPEC.halfConeDeg * D2R;
  const tls = aas.tls;
  if (!tlsAlive) {
    tls.state = 'DEAD';
    tls.timer = 0;
  } else {
    if (tls.cd > 0) tls.cd = Math.max(0, tls.cd - dt);
    if (tls.state === 'IDLE') {
      if (tls.cd <= 0) {
        const inCone = alliesPool.filter((u) => {
          const rel = V.sub(u.pos, tlsPos), d = V.len(rel);
          return d <= TSPEC.range && V.angle(rel, aas.f) <= halfCone;
        });
        const pick = inCone.includes(P) ? P : inCone[0];
        if (pick) {
          tls.state = 'CHARGE';
          tls.timer = aas.overdrive ? 1.35 : TSPEC.chargeT;
          tls.tgt = pick;
          tls.aimDir = V.norm(V.sub(pick.pos, tlsPos));
          if (pick === P) {
            call(W, 'WARNING — AAS FORWARD TLS CHARGING!', '#ff2255');
            msg(W, '경고: AAS 전방 60° 구역 진입! 전방 TLS 대구경 레이저가 조준 중입니다!', 3);
          }
        }
      }
    } else if (tls.state === 'CHARGE' || tls.state === 'FIRE') {
      tls.timer -= dt;
      if (tls.tgt && tls.tgt.alive) {
        let wantDir = V.norm(V.sub(tls.tgt.pos, tlsPos));
        const angFromFwd = V.angle(wantDir, aas.f);
        if (angFromFwd > halfCone) {
          const ax = V.norm(V.cross(aas.f, wantDir));
          if (V.len(ax) > 1e-5) wantDir = V.norm(rotV(aas.f, ax, halfCone));
        }
        const maxRate = (tls.state === 'CHARGE' ? 32 : (aas.overdrive ? TSPEC.trackRateDeg * 1.35 : TSPEC.trackRateDeg)) * D2R * dt;
        const curAng = V.angle(tls.aimDir, wantDir);
        tls.aimDir = curAng <= maxRate ? wantDir : V.norm(rotV(tls.aimDir, V.norm(V.cross(tls.aimDir, wantDir)), maxRate));
      }

      for (const u of alliesPool) {
        const toU = V.sub(u.pos, tlsPos);
        const projL = V.dot(toU, tls.aimDir);
        if (projL > 0 && projL <= TSPEC.range) {
          const perpD = V.dist(u.pos, V.madd(tlsPos, tls.aimDir, projL));
          if (u === P && perpD <= TSPEC.warnConeR) W.tlsWarn = true;
          if (tls.state === 'FIRE' && perpD <= TSPEC.beamR + (u.radius || 6)) {
            hurt(W, u, TSPEC.dps * dt, 'AAS 전방 TLS 레이저');
          }
        }
      }

      if (tls.timer <= 0) {
        if (tls.state === 'CHARGE') {
          tls.state = 'FIRE';
          tls.timer = TSPEC.fireT;
        } else {
          tls.state = 'IDLE';
          tls.cd = aas.overdrive ? 4.0 : TSPEC.cooldown;
        }
      }
    }
  }

  // 4) 후방 커버 펄스 레이저 포대 (PLSL 부위 생존 시에만 작동!)
  const plslPart = aas.parts.find((p) => p.wpnKind === 'plsl');
  const plslAlive = !plslPart || plslPart.alive;
  const PSPEC = AAS_SPEC.pulseLaser;
  const plPos = aasToWorld(aas, PSPEC.relPos);
  const pl = aas.pl;
  if (!plslAlive) {
    pl.burstT = 0; pl.gunAcc = 0;
  } else {
    let plTgt = null, bestPlD = PSPEC.range;
    for (const u of alliesPool) {
      const rel = V.sub(u.pos, plPos), d = V.len(rel);
      if (d <= bestPlD && d >= 160 && V.dot(V.norm(rel), aas.f) <= PSPEC.minRearDot) {
        if (u === P || !plTgt) { plTgt = u; bestPlD = d; if (u === P) break; }
      }
    }
    if (plTgt) {
      if (pl.pauseT > 0) {
        pl.pauseT -= dt;
      } else {
        pl.burstT += dt;
        if (pl.burstT > PSPEC.burstOn) {
          pl.burstT = 0; pl.pauseT = aas.overdrive ? 0.55 : PSPEC.burstOff; pl.gunAcc = 0;
        } else {
          const effRate = aas.overdrive ? PSPEC.rate * 1.65 : PSPEC.rate;
          pl.gunAcc += effRate * dt;
          while (pl.gunAcc >= 1) {
            pl.gunAcc -= 1;
            const tof = bestPlD / PSPEC.muzzle;
            const lead = V.madd(plTgt.pos, V.sub(plTgt.vel, aas.vel), tof);
            lead[1] += 0.5 * G0 * tof * tof;
            const s = PSPEC.sigma * bestPlD;
            const dir = V.norm(V.add(V.sub(lead, plPos), [rsym(s), rsym(s), rsym(s)]));
            W.bullets.push({
              pos: plPos.slice(),
              vel: V.madd(aas.vel, dir, PSPEC.muzzle),
              t: 0, side: 1, dmg: PSPEC.dmg, isPulseLaser: true,
              alive: true, life: PSPEC.life, src: 'AAS 후방 펄스 레이저'
            });
          }
        }
      }
    } else {
      pl.burstT = 0; pl.gunAcc = 0;
    }
  }

  // 5) SAM 12개 포대 (기동한계 12G, 살아있는 SAM 포대만 사격하며 파괴될수록 동시 발사 수 감소!)
  const aliveSamParts = aas.parts.filter((p) => p.wpnKind === 'sam' && p.alive);
  const SSPEC = AAS_SPEC.sam;
  aas.samTimer -= dt;
  if (aas.samTimer <= 0) {
    aas.samTimer = aas.overdrive ? 1.7 : SSPEC.salvoInterval;
    if (aliveSamParts.length > 0) {
      const validTargets = alliesPool.filter((u) => {
        if (u === P && typeof isStealthBlocked === 'function' && isStealthBlocked({ kind: 'sam', pos: aas.pos }, P)) return false;
        const d = V.dist(u.pos, aas.pos);
        return d <= SSPEC.range && d >= SSPEC.minRange;
      });
      if (validTargets.length) {
        const baseSalvo = aas.overdrive ? 6 : SSPEC.salvoSize;
        // 살아있는 SAM 포대 비율에 비례하여 동시 살보 수 결정 (전멸 시 0발)
        const scaledSalvo = Math.max(1, Math.round(baseSalvo * (aliveSamParts.length / 12)));
        const salvoCnt = Math.min(aliveSamParts.length, scaledSalvo);
        for (let k = 0; k < salvoCnt; k++) {
          const samPart = aliveSamParts[(aas.samIdx++) % aliveSamParts.length];
          const lPos = samPart.pos;
          const sTgt = (k < 2 && validTargets.includes(P)) ? P : validTargets[(aas.samIdx + k) % validTargets.length];
          const dir = V.norm(V.add(V.norm(V.sub(sTgt.pos, lPos)), [rsym(0.04), 0.25, rsym(0.04)]));
          W.sams.push({
            id: ++_id,
            site: { kind: 'ship', alive: true, pos: aas.pos, state: 'LOCK' },
            w: WPN.aasSam,
            tgt: sTgt,
            orig: sTgt,
            pos: [lPos[0], lPos[1] + 3, lPos[2]],
            vel: V.madd(aas.vel, dir, 110),
            t: 0, tick: 0.1, alive: true, lost: false, active: true,
            radiating: sTgt === P, supT: 0, zeroP: 0, trail: [], la: 0
          });
          W.stats.samLaunched = (W.stats.samLaunched || 0) + 1;
          if (W.stats && W.stats.enemySamFired) W.stats.enemySamFired.groundSam++;
        }
      }
    }
  }
}

function subToWorld(sub, rel) {
  return V.add(sub.pos, V.add(V.add(V.mul(sub.r, rel[0]), V.mul(sub.u, rel[1])), V.mul(sub.f, rel[2])));
}

function buildMission7(W, opt) {
  const P = W.player, C = MISSION7;
  const canCarrier = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(P.ac);
  const air = !!(opt && opt.air);

  W.m55Awacs = '플라스크';
  W.torpedoes = [];
  W.asrocs = [];
  W.patrols = [];
  W.patrolTimer = 3.0;       // 출격 후 3초 뒤 첫 초계기 이륙, 이후 38초 간격으로 최대 3기까지 이륙
  W.patrolSeq = 0;
  W.subRailWarn = false;

  // 플레이어 MAD 자기탐색장치 초기 상태 (L키로 언제든 ON/OFF 토글 가능)
  P.madActive = true;
  P.madSignal = 0;
  P.madHoldT = 0;
  P.madValidEnv = false;

  // 함재기 선택 시에만 아군 항공모함 PTOS 엔터프라이즈 스폰 (육상기 선택 시 항모 미등장!)
  if (canCarrier) {
    const cHp = C.carrierHp || 2400;
    const carrier = mkAc('ship', [C.carrierPos[0], 0, C.carrierPos[2]], [0, 0, C.carrierSpd || 12.35], {
      side: 0, friendly: true, shipType: 'cvn', name: 'PTOS 엔터프라이즈',
      hp: cHp, hpMax: cHp, radius: 85,
      essmTimer: 2.5, ciwsBurstT: 0, ciwsCoolT: 0, ciwsGunAcc: 0, warnTimer: 0,
    });
    carrier.f = [0, 0, 1]; carrier.r = [1, 0, 0]; carrier.u = [0, 1, 0];
    W.allies.push(carrier);
    W.carrier = carrier;
  } else {
    W.carrier = null;
  }

  // 기체 분류별 초기 스폰 위치 설정 (함재기: 항모 갑판 이함 시작 / 육상기: 남서쪽 원거리 지상기지 활주로 이륙 시작)
  P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.wsel = 5; // 경어뢰 기본 선택
  if (air) {
    const baseZ = canCarrier ? C.carrierPos[2] : C.airbasePos[2];
    const baseX = canCarrier ? C.carrierPos[0] : C.airbasePos[0];
    P.pos = [baseX, 1200, baseZ + 1500];
    P.vel = [0, 0, 225];
    P.onGround = false; P.gear = false; P.thr = 0.78;
    W.phase = 'SUB_SEARCH';
  } else if (canCarrier && W.carrier) {
    const cp = W.carrier.pos;
    P.pos = [cp[0], 16 + P.ac.gearH, cp[2] - 190];
    P.vel = [0, 0, 0.01];
    P.onGround = true; P.gear = true; P.thr = 0;
    W.phase = 'TAKEOFF';
  } else {
    const ap = C.airbasePos;
    P.pos = [ap[0], 4 + P.ac.gearH, ap[2] - C.airbaseHalfZ + 350];
    P.vel = [0, 0, 0.01];
    P.onGround = true; P.gear = true; P.thr = 0;
    W.phase = 'TAKEOFF';
  }

  // 아군 웨일 편대 윙맨 3기 스폰 (F/A-18E: 웨일 2 노노미, 웨일 3 시로코, 웨일 4 세리카)
  spawnWingmen(W, true, 3, 'f18');
  const whaleLabels = ["WHALE 2 'NONOMI'", "WHALE 3 'SHIROKO'", "WHALE 4 'SERIKA'"];
  const whaleCodes  = ['WHL2', 'WHL3', 'WHL4'];
  for (let i = 0; i < W.wingmen.length; i++) {
    const w = W.wingmen[i];
    w.pos = [P.pos[0] + (i - 1) * 280, 950 + i * 80, P.pos[2] + 800];
    w.vel = [0, 0, 220];
    w.model = 'f18';
    w.code = whaleCodes[i] || `WHL${i + 2}`;
    w.squadName = 'WHALE';
    w.squadLabel = whaleLabels[i] || w.code;
  }
  W.order = 'VIEW';

  // 초대형 잠수항공모함 알리콘 본체 초기화 (1페이즈: 미발견 광역 탐색 상태)
  // 초기 위치를 예상 해역 내 랜덤 오프셋으로 배치하여 매 출격마다 원 중심에서 벗어난 위치에 숨어 있도록 설정
  const initSubX = C.subStartPos[0] + rsym(6500);
  const initSubZ = C.subStartPos[2] + rsym(5500);
  const initAng = rnd() * Math.PI * 2;
  const initFrac = 0.48 + rnd() * 0.22; // 반경의 48~70%만큼 중심이 어긋나 있음 (원이 줄어들기 전까지는 알리콘이 중심에 있지 않음!)
  const initR = C.searchInitR || 16000;
  const offDist = (initR - (C.searchMinR || 1500)) * initFrac;

  const sub = {
    id: ++_id,
    kind: 'sub',
    name: 'ALICORN',
    alive: true,
    t: 0,
    phase: 1,                  // 1: 잠항 탐색 및 대잠전, 2: 부상 및 밸러스트 탱크 공략, 3: 초대형 레일건 최종 페이즈
    detected: false,           // true가 되기 전에는 정확한 위치가 보이지 않고 탐색 원만 표시됨
    searchR: initR,
    searchOffsetAng: initAng,
    searchOffsetFrac: initFrac,
    searchCenter: [initSubX + Math.cos(initAng) * offDist, 0, initSubZ + Math.sin(initAng) * offDist],
    searchUavTimer: 16.0,      // 탐색 중 낮은 빈도로 무인기를 사출해 아군 초계기를 요격
    submerged: true,
    submergedHp: C.subSubmergedHp,
    submergedHpMax: C.subSubmergedHp,
    pos: [initSubX, -35, initSubZ],
    vel: [0, 0, -C.subSpdSubmerged],
    f: [0, 0, -1],
    r: [-1, 0, 0],
    u: [0, 1, 0],
    heading: Math.PI + rsym(0.65),
    turnRate: 0.014,
    cycleTimer: C.surfaceDuration,
    previewPos: null,
    rafaleTimer: 18.0,
    sm2Timer: 4.5,
    sm2Idx: 0,
    cannonPitch: 0,
    parts: [],
    railguns: [],
  };

  // 부상 및 레일건 페이즈 파괴 가능 부위 생성 (잠항 중에는 모두 비활성·타격 불가)
  for (const p of C.parts) {
    const wPos = subToWorld(sub, p.relPos);
    const part = mkBomber(wPos, sub.f, {
      isSubPart: true,
      partKey: p.key,
      partType: p.partType,
      wpnKind: p.wpnKind || null,
      sectorDir: p.sectorDir || 0,
      phase3Only: !!p.phase3Only,
      name: p.name,
      callsign: p.label,
      code: p.partType === 'ballast' ? 'BAL' : p.partType === 'cannonCore' ? 'CAN' : 'WPN',
      hp: p.hp,
      hpMax: p.hp,
      radius: p.radius,
      relPos: p.relPos.slice(),
      destroyed: false,
      alive: false,
      burstT: 0,
      coolT: rnd() * 0.5,
      gunAcc: 0,
      rgState: 'IDLE',
      rgTimer: 0,
      rgCd: 4.0 + (p.sectorDir < 0 ? 3.5 : 0),
      rgAimDir: p.sectorDir < 0 ? [0, 0.2, 1] : [0, 0.2, -1],
    });
    sub.parts.push(part);
    W.bombers.push(part);
  }

  W.sub = sub;
  msg(W, canCarrier
    ? 'SP2 심해의 백조: 엔터프라이즈에서 이함 후 북쪽 탐색 원으로 이동해 아군 초계기를 호위하고 자기탐색장치로 알리콘의 위치를 확정하라!'
    : 'SP2 심해의 백조: 지상기지에서 이륙 후 북쪽 탐색 원으로 이동해 아군 초계기를 호위하고 자기탐색장치로 알리콘의 위치를 확정하라!', 9);
}

function toggleMad(W) {
  const P = W && W.player;
  if (!P || !P.alive || W.mission !== 8) return;
  if (W.sub && W.sub.detected) {
    msg(W, '자기탐색장치: 이미 알리콘의 위치가 최종 확정되어 소나 데이터링크로 실시간 추적 중입니다', 2.2);
    return;
  }
  P.madActive = !P.madActive;
  P.madHoldT = 0;
  call(W, P.madActive ? 'MAD SENSOR ONLINE (LOW ALT & LOW SPD)' : 'MAD SENSOR STANDBY', P.madActive ? '#7dff8a' : '#aaa');
  msg(W, P.madActive
    ? '자기탐색장치 가동! 탐색 원 내부에서 고도 450m 이하 · 속도 340kt 이하로 비행해 자기 이상 반응을 추적하십시오!'
    : '자기탐색장치 대기 모드 전환 (L키로 재가동 가능)', 3.5);
}

function confirmSubmarineLocation(W, reason) {
  const sub = W.sub;
  if (!sub || sub.detected) return;
  sub.detected = true;
  sub.searchR = MISSION7.searchMinR || 1500;
  sub.searchCenter = [sub.pos[0], 0, sub.pos[2]];
  if (W.phase === 'SUB_SEARCH') W.phase = 'SUB_HUNT';
  call(W, 'MAD CONTACT CONFIRMED — ALICORN LOCATED!', '#7dff8a');
  msg(W, `${reason || '자기탐색장치 최종 확정'}! 알리콘의 정확한 수중 위치와 어뢰 유도권이 해수면에 표시됩니다! 경어뢰와 함대 대잠 로켓으로 공격하십시오!`, 6);
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'madConfirmed', true);
}

function spawnMission7Patrol(W) {
  const C = MISSION7, sub = W.sub;
  if (!sub || !sub.alive || sub.detected || sub.phase !== 1) return;
  if (!W.patrols) W.patrols = [];
  const alivePatrols = W.patrols.filter((p) => p.alive);
  if (alivePatrols.length >= (C.patrolMaxActive || 3)) return;

  W.patrolSeq = (W.patrolSeq || 0) + 1;
  const ab = C.airbasePos;
  const spawnPos = [ab[0] + rsym(120), 65, ab[2] + C.airbaseHalfZ - 200];
  const dir = V.norm(V.sub([sub.searchCenter[0], 780, sub.searchCenter[2]], spawnPos));
  const pAc = mkAc('patrol', spawnPos, V.mul(dir, C.patrolSpd || 175), {
    side: 0,
    friendly: true,
    isPatrol: true,
    model: 'su24',
    code: `SRN${W.patrolSeq}`,
    callsign: `세이렌 ${W.patrolSeq}`,
    name: `P-8 대잠초계기 [세이렌 ${W.patrolSeq}]`,
    hp: C.patrolHp || 160,
    hpMax: C.patrolHp || 160,
    radius: 12,
    orbitAng: rnd() * Math.PI * 2,
    onStation: false,
  });
  W.patrols.push(pAc);
  if (W.patrolSeq > 1) {
    call(W, `ASW PATROL AIRCRAFT [${pAc.callsign}] AIRBORNE`, '#6ef2b8');
    msg(W, `남서쪽 지상기지에서 아군 대잠초계기 ${pAc.callsign}기가 이륙했습니다! (현재 초계기 ${alivePatrols.length + 1}기 — 무인기로부터 호위 시 탐색 원 축소 가속)`, 4.5);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'patrolSpawn', false);
  }
}

function stepMission7Patrols(W, dt) {
  const C = MISSION7, sub = W.sub;
  if (!W.patrols) W.patrols = [];

  // 1페이즈 미발견 탐색 단계에서는 일정 주기(38초)마다 지상기지에서 초계기가 이륙
  if (sub && sub.alive && sub.phase === 1 && !sub.detected && !W.over && !W.cutscene) {
    const aliveCnt = W.patrols.filter((p) => p.alive).length;
    if (aliveCnt < (C.patrolMaxActive || 3)) {
      W.patrolTimer = (W.patrolTimer == null ? 5.0 : W.patrolTimer) - dt;
      if (W.patrolTimer <= 0) {
        W.patrolTimer = C.patrolSpawnInterval || 38.0;
        spawnMission7Patrol(W);
      }
    }
  }

  const center = (sub && sub.searchCenter) ? sub.searchCenter : (sub ? sub.pos : [0, 0, 20000]);
  const orbitR = sub && !sub.detected ? clamp(sub.searchR * 0.55, 1800, 7500) : 3500;

  for (const p of W.patrols) {
    if (!p.alive) continue;
    p.t += dt;
    const dToCenter = Math.hypot(center[0] - p.pos[0], center[2] - p.pos[2]);
    // 탐색 원 반경 + 3.5km 안으로 들어오면 초계 임무 가동(onStation = true) -> 탐색 원 축소 속도 가속!
    p.onStation = !!(sub && !sub.detected && dToCenter <= Math.max(sub.searchR + 3500, 6500));

    p.orbitAng = (p.orbitAng || 0) + ((C.patrolSpd || 175) / Math.max(orbitR, 1800)) * dt;
    const targetPt = [
      center[0] + Math.cos(p.orbitAng) * orbitR,
      780,
      center[2] + Math.sin(p.orbitAng) * orbitR,
    ];
    const wantDir = V.norm(V.sub(targetPt, p.pos));
    const curDir = V.len(p.vel) > 1 ? V.norm(p.vel) : p.f;
    const maxTurn = 22 * D2R * dt;
    const ang = V.angle(curDir, wantDir);
    const newDir = ang <= maxTurn ? wantDir : V.norm(rotV(curDir, V.norm(V.cross(curDir, wantDir)), maxTurn));
    const spd = C.patrolSpd || 175;
    p.vel = V.mul(newDir, spd);
    p.pos = V.madd(p.pos, p.vel, dt);
    p.f = newDir;
    p.r = V.norm(V.cross([0, 1, 0], p.f));
    p.u = V.cross(p.f, p.r);
  }
  W.patrols = W.patrols.filter((p) => p.alive);
}

function applyMission7PhaseResupplyAndTakeoff(W, p, baseKind, noRepair) {
  const sub = W.sub;
  // 2페이즈 이상(한 번이라도 강제 부상 완료 후)이고 밸러스트가 남아서 일시 잠항 중이 아닐 때는 공대지·대함 타격 무장으로 보급,
  // 1페이즈(초기 잠항 중)에는 경어뢰 + VL-ASROC 대잠 무장으로 보급!
  const isSurfaceLoadout = !!(sub && sub.phase >= 2);
  const list = getMission7Loadouts(p.ac, isSurfaceLoadout);
  const chosenIdx = isSurfaceLoadout ? clamp(W.sp2Phase2Idx != null ? W.sp2Phase2Idx : 0, 0, list.length - 1) : 0;
  const L = list[chosenIdx];
  p.loadoutIdx = chosenIdx;
  p.customLoadout = null;
  p.pylonItems = null;
  p.variantAmmo = null;
  p.staticAsymMomentLb = 0;

  p.st = loadoutStores(p.ac, L);
  p.maxAim9 = L.aim9 || 0;
  p.hasGunPod = !!L.gunPod;
  p.externalStrike = !!L.externalStrike;
  p.stealthLock = p.ac.stealthLock ? p.ac.stealthLock + (p.hasGunPod ? GAU22_POD.stealthPenalty : 0) + ((p.externalStrike && p.ac.externalStealthPenalty) ? p.ac.externalStealthPenalty : 0) : 0;
  p.hasTorpedo = !!L.torpedo;
  p.hasAsroc = !!L.asroc;
  p.asrocCd = 0;
  p.bombType = L.bomb || null;
  p.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
  p.hasSdb = !!(L.sdb || L.gbu31 || L.gbu32 || L.aasm || L.umpk500 || L.umpk1500 || L.ls6 || L.kggb || L.jsow || L.spear3 || L.b61_13);
  p.hasGbu31 = !!(L.gbu31 || L.gbu32 || L.aasm);
  p.hasGbu32 = !!L.gbu32;
  p.hasAasm = !!L.aasm;
  p.hasUmpk500 = !!L.umpk500;
  p.hasUmpk1500 = !!L.umpk1500;
  p.hasLs6 = !!L.ls6;
  p.hasKggb = !!L.kggb;
  p.hasJsow = !!L.jsow;
  p.hasSpear3 = !!L.spear3;
  p.hasB61_13 = !!L.b61_13;
  p.hasRocket = !!L.rockets;
  p.rocketKind = L.rocketKind || (p.ac && p.ac.key === 'su25sm3' ? 's8kom' : 'hydra70');
  p.hasVikhr = !!L.vikhr;
  p.hasAgm = !!L.agm;
  p.agmKind = L.agmKind || null;
  p.hasKh59 = !!L.kh59;
  p.hasKh69 = !!(L.kh69 || L.scalp || L.jassm || L.lrasm || L.cheonryong || L.taurus);
  p.hasScalp = !!L.scalp;
  p.hasJassm = !!L.jassm;
  p.hasLrasm = !!L.lrasm;
  p.hasCheonryong = !!L.cheonryong;
  p.hasTaurus = !!L.taurus;
  p.hasKh29 = !!(L.kh29 || L.slamer);
  p.hasSlamEr = !!L.slamer;
  p.hasKh47 = !!L.kh47;
  p.hasAshm = !!L.ashm;
  p.hasKh31p = !!(L.kh31p || L.aargm);
  p.hasAargm = !!L.aargm;
  p.armKind = L.armKind || null;
  p.hasAdmm = !!(L.admm || L.bmlu);
  p.hasBmlu = !!L.bmlu;
  p.maxAdmm = (L.admm || L.bmlu) || 0;
  p.admmRegenT = -1;
  p.hasUav45 = !!L.uav45;
  p.uavType = L.uavType || null;
  p.hasRailgun = !!(p.ac.hasRailgun || L.hasRailgun);
  p.railgunSpec = L.railgunSpec || p.ac.railgunSpec || null;
  if (p.hasRailgun) ensureRailgunState(p, getRailgunSpec(p));
  p.slotMode = {};
  p.slot6Mode = (L.admm || L.bmlu) ? 'ADMM' : (L.mpbm ? 'MPBM' : L.vikhr ? 'VIKHR' : L.agm ? 'AGM' : L.kh29 ? 'KH29' : (L.kh31p || L.aargm) ? 'KH31P' : 'ASROC');
  getActiveSlotWeapon(p, 6);

  p.fuel = p.ac.fuelLb;
  if (!noRepair) {
    p.hp = p.ac.hp;
    if (p.subsys) {
      for (const k of ['computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR']) {
        if (p.subsys[k]) { p.subsys[k].dmg = 0; p.subsys[k].ratio = 0; p.subsys[k].sev = 0; p.subsys[k].dead = false; }
      }
    }
  }
  p.regenT = -1; p.gunHeat = 0; p.gunOverheated = false; p.gunLockT = 0; p._fuelMsg = 0;
  p.dircmReady = null; p.dircmTgt = null; p.dircmTime = 0;
  p.jamReady = null; p.cmReady = null;
  p.cV1 = 0; p.cVr = 0;
  p.wsel = p.hasTorpedo ? 5 : (p.bombType || p.hasSdb) ? 5 : (p.hasAgm || p.hasAdmm || p.hasKh31p) ? 6 : p.hasAshm ? 9 : p.hasKh47 ? 8 : p.hasKh69 || p.hasKh59 ? 7 : 2;

  // 생존 윙맨도 함께 수리·보급
  for (const w of (W.wingmen || [])) {
    if (w.alive) {
      w.st = Object.assign({}, w.baseSt || WINGMAN.stores);
      w.hp = w.hpMax || w.hp;
      w.wmDmg = 0;
    }
  }

  // 즉시 재이륙(TAKEOFF) 위치 및 북쪽(+z, 작전 해역 방향) 방위로 정렬
  W.phase = 'TAKEOFF';
  p.f = [0, 0, 1]; p.r = [1, 0, 0]; p.u = [0, 1, 0]; p.w = [0, 0, 0];
  p.vel = [0, 0, 0.01];
  p.thr = 0;
  p.ab = false; p.abToggle = false;
  p.gear = true; p.onGround = true;

  if (baseKind === 'CARRIER' && W.carrier && W.carrier.alive) {
    const cp = W.carrier.pos;
    p.pos = [cp[0], 16 + p.ac.gearH, cp[2] - 190]; // 이동 중인 항모의 현재 캐터펄트 사출 위치
    call(W, `CARRIER RESUPPLY [${isSurfaceLoadout ? 'STRIKE LOADOUT' : 'ASW TORPEDO'}] — CATAPULT READY`, '#7dff8a');
    msg(W, `엔터프라이즈 착함 재보급 완료! [${isSurfaceLoadout ? '부상 타격용 공대지·대함 폭장' : '잠항 타격용 경어뢰·VL-ASROC'}] 교체 — 스로틀을 올려 캐터펄트 이함하십시오!`, 6);
  } else {
    const ap = MISSION7.airbasePos;
    p.pos = [ap[0], 4 + p.ac.gearH, ap[2] - MISSION7.airbaseHalfZ + 350]; // 활주 거리를 충분히 확보한 남단 시점
    call(W, `AIRBASE RESUPPLY [${isSurfaceLoadout ? 'STRIKE LOADOUT' : 'ASW TORPEDO'}] — CLEARED FOR TAKEOFF`, '#7dff8a');
    msg(W, `전방 활주로 착륙 재보급 완료! [${isSurfaceLoadout ? '부상 타격용 공대지·대함 폭장' : '잠항 타격용 경어뢰·VL-ASROC'}] 교체 및 활주거리 확보 완료 — 즉시 재이륙하십시오!`, 6);
  }
}

function dropTorpedo(W) {
  const P = W.player; if (!P || !P.alive) return;
  const tName = torpedoName(P.ac);
  if ((P.st.torpedo || 0) <= 0) { msg(W, `${tName} 소진 (기지/항모 착륙으로 재보급 가능)`, 1.8); return; }
  if (P.onGround) { msg(W, '지상/갑판에서는 어뢰를 투하할 수 없습니다', 1.5); return; }

  const s = bombReleaseState(P);
  const sideTorp = P.bombSide || 1;
  const relTorp = consumePylonStore(P, 'torpedo', 'torpedo', sideTorp);
  const mntTorp = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'torpedo', 'torpedo', relTorp, sideTorp) : null;
  if (!W.torpedoes) W.torpedoes = [];
  W.torpedoes.push({
    id: ++_id,
    name: tName,
    owner: P,
    state: 'AIR',              // 'AIR' (낙하 중) -> 'WATER' (입수 후 수중 음향 유도)
    fromAsroc: false,
    chute: false,
    pos: mntTorp ? mntTorp.pos : s.pos,
    vel: mntTorp ? V.add(s.vel, mntTorp.ejectVel || [0, 0, 0]) : s.vel,
    mountType: mntTorp ? mntTorp.mountType : 'underwing',
    locked: false,
    t: 0,
    waterT: 0,
    alive: true,
    trail: [],
  });
  if (typeof applyStoreReleaseRollImpulse === 'function') applyStoreReleaseRollImpulse(P, TORPEDO_SPEC.lb, sideTorp, relTorp ? Math.abs(relTorp.arm) : 0.55);
  P.st.torpedo--;
  P.bombSide = -P.bombSide;
  W.stats.launched++;
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.bomb++;
  call(W, `TORPEDO AWAY (${tName})`, '#5cf');
  msg(W, `${tName} 투하! 해수면 입수 지점 반경 ${(TORPEDO_SPEC.acqRadius / 1000).toFixed(1)}km 내 잠수함을 자동 음향 추적합니다`, 3);
}

function callVlAsroc(W) {
  const P = W.player; if (!P || !P.alive) return;
  if ((P.st.asroc || 0) <= 0) { msg(W, 'VL-ASROC 지원 횟수 소진 (기지/항모 착륙으로 재보급 가능)', 1.8); return; }
  if (P.asrocCd > 0) { msg(W, `VL-ASROC 함대 VLS 데이터링크 재장전 대기 중 (${P.asrocCd.toFixed(1)}s)`, 1.5); return; }

  let targetPt = P.asrocPt ? P.asrocPt.slice() : null;
  if (!targetPt && P.kh29Pt) targetPt = [P.kh29Pt[0], 0, P.kh29Pt[2]];
  if (!targetPt && W.sub) targetPt = W.sub.detected ? [W.sub.pos[0], 0, W.sub.pos[2]] : (W.sub.searchCenter ? W.sub.searchCenter.slice() : [W.sub.pos[0], 0, W.sub.pos[2]]);
  if (!targetPt) { msg(W, 'VL-ASROC: 해수면 조준점 또는 전술 맵(M) 핑을 지정하세요', 2); return; }

  // 맵 남쪽 바깥(아군 기동함대 구축함 위치) 상공에서 발사되어 날아옴
  const spawnX = P.pos[0] * 0.3 + rsym(1200);
  const spawnZ = Math.min(P.pos[2] - 9000, ASROC_SPEC.spawnDistZ);
  const spawnPos = [spawnX, ASROC_SPEC.spawnAlt, spawnZ];
  const dir = V.norm(V.sub([targetPt[0], 260, targetPt[2]], spawnPos));

  if (!W.asrocs) W.asrocs = [];
  W.asrocs.push({
    id: ++_id,
    name: 'RUM-139 VL-ASROC',
    owner: P,
    pos: spawnPos,
    vel: V.mul(dir, ASROC_SPEC.rocketSpd),
    target: [targetPt[0], 0, targetPt[2]],
    t: 0,
    alive: true,
    trail: [spawnPos.slice()],
  });

  P.st.asroc--;
  P.asrocCd = ASROC_SPEC.cooldown;
  W.stats.launched++;
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  const eta = (V.dist(spawnPos, targetPt) / ASROC_SPEC.rocketSpd).toFixed(1);
  call(W, `VL-ASROC INBOUND FROM FLEET (ETA ${eta}s)`, '#ffd24a');
  msg(W, `외곽 아군 구축함에서 RUM-139 VL-ASROC 대잠 로켓 발사! (약 ${eta}초 후 목표 상공에 낙하산 경어뢰 투하)`, 4);
}

function stepAsrocRocket(W, r, dt) {
  r.t += dt;
  const aimPt = [r.target[0], 220, r.target[2]];
  const toAim = V.sub(aimPt, r.pos);
  const horizD = Math.hypot(r.target[0] - r.pos[0], r.target[2] - r.pos[2]);
  const wantDir = V.norm(toAim);
  r.vel = V.mul(wantDir, ASROC_SPEC.rocketSpd);
  r.pos = V.madd(r.pos, r.vel, dt);

  if (((r.t * 20) | 0) !== (((r.t - dt) * 20) | 0)) {
    r.trail.push(r.pos.slice());
    if (r.trail.length > 55) r.trail.shift();
  }

  // 목표 수평 거리 도달 시 로켓 부스터 분리 & 낙하산 경어뢰 투하!
  if (horizD <= ASROC_SPEC.dropDist || r.pos[1] <= 180) {
    r.alive = false;
    W.fx.push({ type: 'boom', pos: r.pos.slice(), t: 1.5, big: false });
    if (!W.torpedoes) W.torpedoes = [];
    W.torpedoes.push({
      id: ++_id,
      name: 'Mk.54 경어뢰 (VL-ASROC)',
      owner: r.owner,
      state: 'AIR',
      fromAsroc: true,
      chute: true,
      pos: [r.target[0], Math.max(40, r.pos[1]), r.target[2]],
      vel: [0, -ASROC_SPEC.chuteSinkSpd, 0],
      locked: false,
      t: 0,
      waterT: 0,
      alive: true,
      trail: [],
    });
    call(W, 'VL-ASROC PAYLOAD SEPARATION — TORPEDO INBOUND', '#5cf');
  }
  if (r.t > 60) r.alive = false;
}

function spawnSubSluavs(W, count, hideExactOrigin) {
  const sub = W.sub;
  if (!sub || !sub.alive) return;
  const activeSluavs = W.escorts.filter((e) => e.alive && e.isSluav).length;
  const toSpawn = Math.max(0, Math.min(count || MISSION7.sluavOnHitCount, 9 - activeSluavs));
  const baseOrigin = (hideExactOrigin && !sub.detected && sub.searchCenter)
    ? [sub.pos[0] * 0.55 + sub.searchCenter[0] * 0.45 + rsym(Math.min(2200, sub.searchR * 0.35)), 0, sub.pos[2] * 0.55 + sub.searchCenter[2] * 0.45 + rsym(Math.min(2200, sub.searchR * 0.35))]
    : sub.pos;
  // 시작 속력: 마하 0.4 (해수면 음속 340m/s 기준 136 m/s)
  const launchSpd = 0.4 * soundSpd(0);
  // 사출각 대폭 상향: 수평면 기준 약 66° 고각(sin 66° ≈ 0.9135, cos 66° ≈ 0.4067)으로 수중 캡슐에서 솟구쳐 오름
  const pitchRad = 66 * D2R;
  const sinP = Math.sin(pitchRad), cosP = Math.cos(pitchRad);

  for (let i = 0; i < toSpawn; i++) {
    const offX = (i - 1) * 140 + rsym(40), offZ = rsym(80);
    const wPos = [baseOrigin[0] + offX, 4 + i * 6, baseOrigin[2] + offZ];
    const yawSpread = ((i - 1) * 14 + rsym(5)) * D2R;
    const launchDir = V.norm([Math.sin(yawSpread) * cosP, sinP, -Math.cos(yawSpread) * cosP]);
    const uav = mkEscort('16', wPos, i % 2 ? 1 : -1, launchDir);
    uav.isSluav = true;
    uav.isM6Uav = true;
    uav.uavRole = 'HUNTER';
    uav.code = 'SLU';
    uav.callsign = `SLUAV-${(sub.sluavSeq = (sub.sluavSeq || 0) + 1)}`;
    uav.hp = uav.hpMax = 95;
    uav.radius = 5.2;
    uav.gMax = 13;
    uav.hunt = true;
    uav.sluavClimbing = true;
    uav.sluavClimbAlt = 200; // 고도 200m에 도달할 때까지 고각 상승 유지 후 정상 비행 개시
    uav.sluavLaunchDir = launchDir.slice();
    uav.sluavLaunchSpd = launchSpd;
    uav.f = launchDir.slice();
    uav.r = V.norm(V.cross([0, 1, 0], uav.f));
    uav.u = V.cross(uav.f, uav.r);
    uav.vel = V.mul(launchDir, launchSpd);
    uav.spd = launchSpd;
    uav.st = { aim120: 0, aim7: 0, aim9: 0, gun: 99999, cm: 2 };
    W.escorts.push(uav);
    W.fx.push({ type: 'boom', pos: [wPos[0], 2, wPos[2]], t: 1.2, big: false });
  }
}

function stepSluavLaunchClimb(W, e, dt) {
  e.t = (e.t || 0) + dt;
  const spd = e.sluavLaunchSpd || (0.4 * soundSpd(e.pos[1]));
  const dir = e.sluavLaunchDir || [0, Math.sin(66 * D2R), -Math.cos(66 * D2R)];
  e.f = dir.slice();
  e.r = V.norm(V.cross([0, 1, 0], e.f));
  e.u = V.cross(e.f, e.r);
  e.vel = V.mul(dir, spd);
  e.spd = spd;
  e.pos = V.madd(e.pos, e.vel, dt);
  if (e.pos[1] >= (e.sluavClimbAlt || 200)) {
    e.sluavClimbing = false;
    // 고도 200m 돌파 순간 수평 자세로 부드럽게 전환하며 본격적인 추격 비행(aiEscort) 시작!
    const hf = V.norm([dir[0], 0.12, dir[2]]);
    e.f = hf;
    e.r = V.norm(V.cross([0, 1, 0], e.f));
    e.u = V.cross(e.f, e.r);
    e.vel = V.mul(e.f, spd);
  }
}

function spawnSubRafaleSquadron(W) {
  const sub = W.sub;
  if (!sub || !sub.alive || sub.submerged) return;
  const activeRafales = W.escorts.filter((e) => e.alive && e.isSubRafale).length;
  if (activeRafales >= 6) return;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const deckPos = subToWorld(sub, [side * 12, 18, -60 - i * 45]);
    const e = mkEscort('18', deckPos, side, sub.f.slice());
    e.isSubRafale = true;
    e.model = 'rafale'; // 라팔 3D 모델 적용
    e.code = 'RAF';
    e.callsign = `ALICORN RAFALE #${(sub.rafSeq = (sub.rafSeq || 0) + 1)}`;
    e.hp = e.hpMax = 145;
    e.gMax = 9.0;
    e.hunt = true;
    e.hfwd = sub.f.slice();
    e.hside = sub.r.slice();
    e.vel = V.add(V.mul(sub.f, 195), [0, 28, 0]);
    e.st = { aim120: 2, aim7: 0, aim9: 2, gun: 500, cm: 8 };
    W.escorts.push(e);
  }
  call(W, 'ALICORN CARRIER LAUNCH — RAFALE M SQUADRON!', '#ff6a4a');
  msg(W, '알리콘 비행갑판에서 함재기 「라팔(Rafale)」 편대 2기가 발함했습니다!', 4.2);
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'rafaleLaunch', false);
}

function stepTorpedo(W, t, dt) {
  t.t += dt;
  const sub = W.sub;

  if (t.state === 'AIR') {
    if (t.chute) {
      t.vel = [0, -ASROC_SPEC.chuteSinkSpd, 0];
    } else {
      const a = bombAccel('mk83', t.pos, t.vel);
      t.vel = V.madd(t.vel, a, dt);
    }
    const p1 = V.madd(t.pos, t.vel, dt);
    if (((t.t * 15) | 0) !== (((t.t - dt) * 15) | 0)) {
      t.trail.push(t.pos.slice());
      if (t.trail.length > 35) t.trail.shift();
    }
    // 해수면(y <= 0) 입수 판정!
    if (p1[1] <= 0) {
      t.state = 'WATER';
      t.pos = [p1[0], -2, p1[2]];
      t.waterT = 0;
      t.trail = [t.pos.slice()];
      const hDir = V.len([t.vel[0], 0, t.vel[2]]) > 1 ? V.norm([t.vel[0], 0, t.vel[2]]) : (W.player ? V.norm([W.player.f[0], 0, W.player.f[2]]) : [0, 0, 1]);
      t.vel = V.mul(hDir, TORPEDO_SPEC.waterSpd);

      // 입수 시점 수평 거리(XZ)가 TORPEDO_SPEC.acqRadius(1,500m) 이내면 즉시 음향 락온!
      if (sub && sub.alive) {
        const hDist = Math.hypot(sub.pos[0] - t.pos[0], sub.pos[2] - t.pos[2]);
        if (hDist <= TORPEDO_SPEC.acqRadius) {
          t.locked = true;
          call(W, `TORPEDO ACOUSTIC LOCK (${(hDist / 1000).toFixed(2)}km)`, '#7dff8a');
          msg(W, `${t.name} 입수 완료 — 반경 1.5km 내 잠수함 음향 신호 포착! 수중 자동 추적을 시작합니다!`, 3);
        } else {
          msg(W, `${t.name} 입수 — 잠수함과의 수평 거리(${(hDist / 1000).toFixed(1)}km)가 음향 탐지 반경(1.5km) 밖입니다!`, 3);
        }
      }
      return;
    }
    t.pos = p1;
    if (t.t > TORPEDO_SPEC.lifeAir) t.alive = false;
    return;
  }

  // [수중 항주 및 음향 유도 단계 (state === 'WATER')]
  t.waterT += dt;
  const prevPos = t.pos.slice();

  if (sub && sub.alive) {
    const hDist = Math.hypot(sub.pos[0] - t.pos[0], sub.pos[2] - t.pos[2]);
    if (!t.locked && hDist <= TORPEDO_SPEC.acqRadius) {
      t.locked = true;
      call(W, 'TORPEDO ACOUSTIC LOCK!', '#7dff8a');
    }
    if (t.locked) {
      const curDir = V.norm([t.vel[0], 0, t.vel[2]]);
      const wantDir = V.norm([sub.pos[0] - t.pos[0], 0, sub.pos[2] - t.pos[2]]);
      const ang = Math.acos(clamp(V.dot(curDir, wantDir), -1, 1));
      const maxTurn = TORPEDO_SPEC.waterTurnDeg * D2R * dt;
      const newDir = ang <= maxTurn ? wantDir : rotV(curDir, V.norm(V.cross(curDir, wantDir)), maxTurn);
      t.vel = V.mul(newDir, TORPEDO_SPEC.waterSpd);
    }
  }

  t.pos = V.madd(t.pos, t.vel, dt);
  t.pos[1] = -2;
  if (((t.waterT * 20) | 0) !== (((t.waterT - dt) * 20) | 0)) {
    t.trail.push(t.pos.slice());
    if (t.trail.length > 50) t.trail.shift();
  }

  // 잠수함 선체 명중 판정 (수평 XZ 거리 기준)
  if (sub && sub.alive) {
    const dXZ = Math.hypot(sub.pos[0] - t.pos[0], sub.pos[2] - t.pos[2]);
    if (dXZ <= TORPEDO_SPEC.hitRadius + 35) {
      if (!sub.detected) confirmSubmarineLocation(W, '경어뢰 수중 직격 확인');
      t.alive = false;
      W.fx.push({ type: 'boom', pos: [t.pos[0], 2, t.pos[2]], t: 0, big: true });
      if (W.stats && W.stats.hits) W.stats.hits.bomb++;
      W.hitSeq++; W.hitInfo = { t: W.t, kill: false };

      if (sub.submerged) {
        if (sub.phase === 1) {
          sub.submergedHp = Math.max(0, sub.submergedHp - TORPEDO_SPEC.dmg);
          if (W.stats) W.stats.damageDealt = (W.stats.damageDealt || 0) + TORPEDO_SPEC.dmg;
          // 잠항 중 피탄 시 SLUAV 사출!
          spawnSubSluavs(W, MISSION7.sluavOnHitCount);
          if (sub.submergedHp <= 0) {
            triggerSubForcedSurface(W);
          } else {
            const pct = Math.round((sub.submergedHp / sub.submergedHpMax) * 100);
            call(W, `TORPEDO HIT! (SUB HULL ${pct}%) — SLUAV LAUNCHED!`, '#ff9a3c');
            msg(W, `${t.name} 명중! 잠수함 잠항 내구도 잔여 ${sub.submergedHp}/${sub.submergedHpMax}HP — 알리콘이 수중에서 SLUAV 무인기 ${MISSION7.sluavOnHitCount}기를 사출했습니다!`, 4.5);
            if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'torpedoHit', false);
          }
        } else {
          // 2페이즈 일시 잠항(20초) 중 어뢰 명중 시: 남은 밸러스트 탱크에 피해 부여 + SLUAV 사출 + 잠항 시간 단축!
          spawnSubSluavs(W, 2);
          const aliveBal = sub.parts.filter((p) => p.partType === 'ballast' && !p.destroyed);
          if (aliveBal.length > 0) {
            const pick = aliveBal[0];
            pick.hp -= TORPEDO_SPEC.dmg * 0.65;
            if (pick.hp <= 0) {
              pick.destroyed = true;
              pick.alive = false;
              call(W, `${pick.name} DESTROYED UNDERWATER!`, '#7dff8a');
            }
          }
          sub.cycleTimer = Math.min(sub.cycleTimer, 5.2);
          call(W, 'TORPEDO HIT UNDERWATER — FORCING EARLY SURFACE!', '#7dff8a');
          msg(W, '잠항 중인 알리콘에 경어뢰 직격! 충격으로 잠수함이 조기 부상합니다!', 3.8);
        }
      } else {
        // 부상 중인 잠수함에 어뢰가 맞았을 때도 생존 밸러스트 탱크나 선체 부위에 피해 부여
        const aliveParts = sub.parts.filter((p) => p.alive);
        if (aliveParts.length > 0) {
          let nearest = aliveParts[0], bestD = Infinity;
          for (const p of aliveParts) {
            const dp = Math.hypot(p.pos[0] - t.pos[0], p.pos[2] - t.pos[2]);
            if (dp < bestD) { bestD = dp; nearest = p; }
          }
          hurt(W, nearest, TORPEDO_SPEC.dmg * 0.75, t.name, { by: 'player', type: 'bomb' });
        }
      }
      return;
    }
  }

  if (t.waterT > TORPEDO_SPEC.lifeWater) t.alive = false;
}

function setSubSurfacedState(W, surfaced) {
  const sub = W.sub;
  if (!sub) return;
  sub.submerged = !surfaced;
  sub.pos[1] = surfaced ? 0 : -35;
  sub.previewPos = null;
  for (const part of sub.parts) {
    if (part.destroyed) {
      part.alive = false;
      continue;
    }
    if (part.phase3Only && sub.phase < 3) {
      part.alive = false;
      continue;
    }
    part.alive = surfaced;
  }
}

function triggerSubForcedSurface(W) {
  const sub = W.sub;
  if (!sub) return;
  startSubSurfaceCutscene(W);
}

function startSubSurfaceCutscene(W) {
  const sub = W && W.sub;
  if (!sub) return;
  W.phase = 'CUTSCENE';
  sub.phase = 2;
  sub.cycleTimer = MISSION7.surfaceDuration;
  sub.rafaleTimer = 10.0;
  sub.submerged = false;
  sub.detected = true;

  const savedSubBasis = {
    f: (sub.f || [0, 0, -1]).slice(),
    r: (sub.r || [-1, 0, 0]).slice(),
    u: (sub.u || [0, 1, 0]).slice(),
  };
  sub.pos[1] = -26;

  const camPos = subToWorld(sub, [290, 62, 340]);
  const lookAt = [sub.pos[0], 10, sub.pos[2]];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];

  W.cutscene = {
    key: 'sub_surface',
    mode: 'sub_surface_intro',
    skippable: true,
    savedSubBasis,
    t: 0,
    dur: 14.5,
    breachBoomed: false,
    rafalesLaunched: false,
    waterPlumes: [],
    radioFlags: {},
    cam: { pos: camPos, f: cf, r: cr, u: V.cross(cf, cr) },
    actors: [],
  };
  stepSubSurfaceCutscene(W, 0);
}

function finishSubSurfaceCutscene(W) {
  const cs = W && W.cutscene, sub = W && W.sub;
  if (!cs || cs.mode !== 'sub_surface_intro') return;
  W.cutscene = null;
  W.flash = 0;
  if (sub) {
    if (cs.savedSubBasis) {
      sub.f = cs.savedSubBasis.f.slice();
      sub.r = cs.savedSubBasis.r.slice();
      sub.u = cs.savedSubBasis.u.slice();
    }
    sub.pos[1] = 0;
    sub.submerged = false;
    sub.detected = true;
    sub.phase = 2;
    sub.cycleTimer = MISSION7.surfaceDuration;
    sub.rafaleTimer = 10.0;
    setSubSurfacedState(W, true);
  }
  W.phase = 'SUB_SURFACE';
  call(W, 'ALICORN FORCED TO SURFACE — DESTROY BALLAST TANKS!', '#7dff8a');
  msg(W, '알리콘 강제 부상! 남서쪽 활주로 또는 남동쪽 항모(함재기)에 착륙해 부상 타격 무장으로 재보급하고 밸러스트 탱크 4기를 파괴하십시오!', 7);
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'forcedSurface', false);
  if (typeof saveCheckpoint === 'function') {
    saveCheckpoint(W, '알리콘 강제 부상 (Phase 2 밸러스트 공략)', { resupplyOnLoad: true, persistent: true });
  }
}

function stepSubSurfaceCutscene(W, dt) {
  const cs = W.cutscene, sub = W.sub;
  if (!cs || !sub) return;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2.8));
  W.flash = Math.max(0, (W.flash || 0) - dt * 1.4);

  const t = cs.t;
  const rf = cs.radioFlags || (cs.radioFlags = {});
  const sb = cs.savedSubBasis || { f: [0, 0, -1], r: [-1, 0, 0], u: [0, 1, 0] };
  const subWorldAtY0 = (rel) => V.add([sub.pos[0], 0, sub.pos[2]], V.add(V.add(V.mul(sb.r, rel[0]), V.mul(sb.u, rel[1])), V.mul(sb.f, rel[2])));
  const setLookCam = (pos, target) => {
    const cf = V.norm(V.sub(target, pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
    cs.cam = { pos, f: cf, r: cr, u: V.cross(cf, cr) };
  };

  // 3D 해수 수주(Water Plumes) 업데이트
  if (cs.waterPlumes) {
    for (const wp of cs.waterPlumes) {
      wp.t += dt;
      wp.pos[0] += wp.vel[0] * dt;
      wp.pos[1] = Math.max(0, wp.pos[1] + wp.vel[1] * dt);
      wp.pos[2] += wp.vel[2] * dt;
      wp.vel[1] -= 18 * dt;
      wp.r += wp.grow * dt;
    }
    cs.waterPlumes = cs.waterPlumes.filter((wp) => wp.t < wp.dur);
  }

  // 무전 타임라인 (기존 SP2 웨일 편대 / AWACS 아야네 / 함장 에이해브 톤)
  if (t >= 0.25 && !rf.r0) {
    rf.r0 = true;
    pushCutsceneRadio(W, "AWACS '아야네'", '해수면 급변! 초대형 잠수 항공 순양함 알리콘, 수면 위로 강제 부상합니다!', 3.0, true);
  }
  if (t >= 2.3 && !rf.r1) {
    rf.r1 = true;
    pushCutsceneRadio(W, "웨일 4 '세리카'", '히익… 바다가 갈라지면서 저런 괴물이 올라오고 있어!?', 2.2, true);
  }
  if (t >= 4.2 && !rf.r2) {
    rf.r2 = true;
    pushCutsceneRadio(W, '함장 에이해브', '반갑다, 제군들! 나는 알리콘 함의 함장 에이해브다. 보아라, 이것이 우리의 방주다!', 3.0, true);
  }
  if (t >= 6.2 && !rf.r3) {
    rf.r3 = true;
    pushCutsceneRadio(W, "AWACS '아야네'", '알리콘의 엔진 블록에서 대공 무장과 레일건 포탑 전개! 전자기 반응 감지!', 2.4, true);
  }
  if (t >= 8.0 && !rf.r4) {
    rf.r4 = true;
    pushCutsceneRadio(W, '함장 에이해브', '항공대, 발함하라! 저 증오의 고래의 심장을 꿰뚫어라!', 2.4, true);
  }
  if (t >= 9.7 && !rf.r5) {
    rf.r5 = true;
    pushCutsceneRadio(W, "웨일 3 '시로코'", '잠수함 비행 갑판에서 라팔 편대가 연속 발함하고 있어!', 2.1, true);
  }
  if (t >= 11.45 && !rf.r6) {
    rf.r6 = true;
    pushCutsceneRadio(W, "웨일 1 '호시노'", '무적은 아닐 거야. 웨일 편대, 교전 돌입! 밸러스트 탱크와 갑판 무장을 제압하자!', 3.0, true);
  }

  // [Cut 1: 0.0 ~ 4.0s] 해수면 수주 폭발 & 495m 쌍동선체 알리콘 강제 부상
  if (t < 4.0) {
    const f1 = clamp(t / 4.0, 0, 1);
    // y = -26 -> +3.8 (부상 오버슈트 크레스트) -> 0 안착
    const rise = f1 < 0.62
      ? -26 + 29.8 * Math.sin((f1 / 0.62) * Math.PI * 0.5)
      : 3.8 * Math.cos(((f1 - 0.62) / 0.38) * Math.PI * 0.5);
    sub.pos[1] = rise;
    // 부상 시 함수가 살짝 들렸다가 수평 안착 (최대 +7도)
    const breachPitch = Math.sin(clamp(f1 * 1.15, 0, 1) * Math.PI) * 7.5 * D2R;
    sub.f = V.norm(rotV(sb.f, sb.r, -breachPitch));
    sub.u = V.norm(V.cross(sub.f, sb.r));
    sub.r = sb.r.slice();

    if (t >= 0.45 && !cs.breachBoomed) {
      cs.breachBoomed = true;
      triggerCamShake(W, 2.2, 0.72);
      for (let k = -3; k <= 3; k++) {
        W.fx.push({ type: 'boom', pos: subWorldAtY0([rsym(26), 4, k * 65]), t: 0, big: true });
      }
      if (typeof SFX !== 'undefined' && SFX.boom) SFX.boom();
    }
    if (dt > 0 && t < 3.4 && (((t * 18) | 0) !== (((t - dt) * 18) | 0))) {
      for (let side of [-1, 1]) {
        const zOff = rsym(220);
        const wpPos = subWorldAtY0([side * (24 + rnd() * 22), 2, zOff]);
        cs.waterPlumes.push({
          pos: wpPos,
          vel: [sb.r[0] * side * (16 + rnd() * 18) + rsym(6), 34 + rnd() * 34, sb.r[2] * side * (16 + rnd() * 18) + rsym(6)],
          r: 18 + rnd() * 14,
          grow: 18 + rnd() * 12,
          t: 0,
          dur: 1.8 + rnd() * 0.9,
        });
      }
    }
    cs.actors = [];
    const camPos = subWorldAtY0([265 - f1 * 65, 38 + f1 * 38, 360 - f1 * 140]);
    const lookAt = subWorldAtY0([0, 14 + Math.max(0, rise * 0.6), 20]);
    setLookCam(camPos, lookAt);
  }
  // [Cut 2: 4.0 ~ 7.8s] 함교·갑판 근접 패닝 — 쌍열 레일건·밸러스트 탱크 노출
  else if (t < 7.8) {
    const lt = t - 4.0;
    const f2 = clamp(lt / 3.8, 0, 1);
    sub.pos[1] = 0;
    sub.f = sb.f.slice(); sub.r = sb.r.slice(); sub.u = sb.u.slice();
    setSubSurfacedState(W, true);
    cs.actors = [];
    if (dt > 0 && lt < 2.2 && (((t * 10) | 0) !== (((t - dt) * 10) | 0))) {
      cs.waterPlumes.push({
        pos: subWorldAtY0([rsym(28), 3, rsym(200)]),
        vel: [rsym(8), 16 + rnd() * 14, rsym(8)],
        r: 12 + rnd() * 8,
        grow: 10,
        t: 0,
        dur: 1.3,
      });
    }
    const camPos = subWorldAtY0([145 - f2 * 240, 56 + Math.sin(f2 * Math.PI) * 28, 220 - f2 * 390]);
    const lookAt = subWorldAtY0([0, 18, 25 - f2 * 65]);
    setLookCam(camPos, lookAt);
  }
  // [Cut 3: 7.8 ~ 11.2s] 비행갑판 끝단 로우 앵글 — 라팔-M 4기 연속 캐터펄트 사출 이함!
  else if (t < 11.2) {
    const lt = t - 7.8;
    const f3 = clamp(lt / 3.4, 0, 1);
    sub.pos[1] = 0;
    sub.f = sb.f.slice(); sub.r = sb.r.slice(); sub.u = sb.u.slice();
    if (!cs.rafalesLaunched) {
      cs.rafalesLaunched = true;
      triggerCamShake(W, 0.9, 0.35);
    }
    const rafales = [];
    const oldActors = cs.actors || [];
    for (let i = 0; i < 4; i++) {
      const launchT = lt - i * 0.52;
      if (launchT < -0.15) continue;
      const runS = launchT < 0 ? -90 : (-90 + launchT * 195 + launchT * launchT * 42);
      const liftT = Math.max(0, launchT - 0.58);
      const altY = 14 + liftT * liftT * 62;
      const sideX = (i % 2 ? 1 : -1) * (5 + liftT * liftT * 26);
      const pos = subWorldAtY0([sideX, altY, Math.min(1800, runS)]);
      const climbAng = clamp(liftT * 0.36, 0, 0.56);
      const yawOut = (i % 2 ? 1 : -1) * clamp(liftT * 0.22, 0, 0.32);
      const fDir = V.norm(V.add(V.add(V.mul(sb.f, Math.cos(climbAng)), V.mul(sb.u, Math.sin(climbAng))), V.mul(sb.r, yawOut)));
      let rDir = V.norm(V.cross([0, 1, 0], fDir));
      if (V.len(rDir) < 1e-4) rDir = sb.r.slice();
      const uDir = V.cross(fDir, rDir);
      const prev = oldActors[i] && oldActors[i]._rafale ? oldActors[i].trail : [];
      if (dt > 0 && launchT > 0 && (((t * 25) | 0) !== (((t - dt) * 25) | 0))) {
        prev.push(pos.slice());
        if (prev.length > 22) prev.shift();
      }
      if (dt > 0 && launchT >= 0 && launchT < 0.7 && (((t * 20) | 0) !== (((t - dt) * 20) | 0))) {
        cs.waterPlumes.push({
          pos: subWorldAtY0([sideX, 13, Math.min(220, runS - 18)]),
          vel: [rsym(4), 10 + rnd() * 10, rsym(4)],
          r: 7,
          grow: 14,
          t: 0,
          dur: 0.9,
        });
      }
      rafales.push({
        _rafale: true,
        modelKey: (typeof MODELS === 'undefined' || MODELS.rafale) ? 'rafale' : 'su35',
        col: [132, 144, 160],
        pos,
        f: fDir,
        r: rDir,
        u: uDir,
        ab: launchT > 0,
        scale: [1, 1, 1],
        trail: prev,
      });
    }
    cs.actors = rafales;
    const camPos = subWorldAtY0([-72 - f3 * 45, 24 + f3 * 42, 245 + f3 * 65]);
    const focus = rafales.length ? rafales[0].pos : subWorldAtY0([0, 36, 180]);
    const lookAt = [focus[0] * 0.65 + sub.pos[0] * 0.35, Math.max(22, focus[1] * 0.7), focus[2] * 0.65 + sub.pos[2] * 0.35];
    setLookCam(camPos, lookAt);
  }
  // [Cut 4: 11.2 ~ 14.5s] 웨일 편대 4기 저공 선회 돌입 & ALICORN 타이틀 카드
  else {
    const lt = t - 11.2;
    const f4 = clamp(lt / 3.3, 0, 1);
    sub.pos[1] = 0;
    sub.f = sb.f.slice(); sub.r = sb.r.slice(); sub.u = sb.u.slice();

    const dirToSub = V.norm([sub.pos[0] - W.player.pos[0], 0, sub.pos[2] - W.player.pos[2]]);
    const fDir = V.len(dirToSub) > 0.01 ? dirToSub : [0, 0, 1];
    let rDir = V.norm(V.cross([0, 1, 0], fDir));
    if (V.len(rDir) < 1e-4) rDir = [1, 0, 0];
    const uDir = V.cross(fDir, rDir);
    const bank = (-24 + f4 * 14) * D2R;
    const br = rotV(rDir, fDir, bank), bu = rotV(uDir, fDir, bank);

    const anchor = V.add([sub.pos[0], 210 - f4 * 35, sub.pos[2]], V.mul(fDir, -1350 + lt * 215));
    const pModel = (W.player && W.player.ac && W.player.ac.model && (typeof MODELS === 'undefined' || MODELS[W.player.ac.model])) ? W.player.ac.model : 'f18';
    const whaleOffsets = [
      { so: 0,   yo: 0,  fo: 18,  m: pModel },
      { so: -32, yo: 8,  fo: -12, m: 'f18' },
      { so: 32,  yo: 8,  fo: -12, m: 'f18' },
      { so: 62,  yo: 16, fo: -38, m: 'f18' },
    ];
    const oldActors = cs.actors || [];
    const nextActors = [];
    whaleOffsets.forEach((wo, idx) => {
      const pos = V.add(anchor, V.add(V.add(V.mul(rDir, wo.so), V.mul(uDir, wo.yo)), V.mul(fDir, wo.fo)));
      const prev = oldActors[idx] && oldActors[idx]._whale ? oldActors[idx].trail : [];
      if (dt > 0 && (((t * 25) | 0) !== (((t - dt) * 25) | 0))) {
        prev.push(pos.slice());
        if (prev.length > 20) prev.shift();
      }
      nextActors.push({
        _whale: true,
        modelKey: wo.m,
        col: [88, 146, 206],
        pos,
        f: fDir,
        r: br,
        u: bu,
        ab: true,
        scale: [1, 1, 1],
        trail: prev,
      });
    });
    cs.actors = nextActors;

    const lead = nextActors[0].pos;
    const camPos = V.add(lead, V.add(V.add(V.mul(fDir, -108), V.mul(rDir, -42 + f4 * 28)), V.mul(uDir, 24)));
    setLookCam(camPos, [sub.pos[0], 18, sub.pos[2]]);
  }

  if (t >= cs.dur) {
    finishSubSurfaceCutscene(W);
  }
}

function startSubCannonCutscene(W) {
  const sub = W.sub;
  if (!sub) return;
  W.phase = 'CUTSCENE';
  sub.submerged = false;
  sub.pos[1] = 0;

  const savedSubBasis = {
    f: (sub.f || [0, 0, -1]).slice(),
    r: (sub.r || [-1, 0, 0]).slice(),
    u: (sub.u || [0, 1, 0]).slice(),
  };

  const camPos = [sub.pos[0] + 360, 115, sub.pos[2]];
  const lookAt = [sub.pos[0], 24, sub.pos[2] - 20];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
  const cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'sub_cannon',
    mode: 'sub_cannon_intro',
    skippable: true,
    savedSubBasis,
    t: 0,
    dur: 10.5,
    chargeFrac: 0,
    testShotFired: false,
    waterPlumes: [],
    shockRings: [],
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    actors: [],
  };
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'cannonCutscene', true);
  // SP2 알리콘: 1·2페이즈 무음 유지 후 주포 상승 컷신 시작 시 Hero of the Comberth Harbor 재생 개시
  // (이후 번역 가사 대사 출력 시 BGM.onRadioLine이 합창 타임스탬프로 자동 싱크)
  if (typeof BGM !== 'undefined') {
    BGM.playTrack('hero_of_comberth_harbor', { startTime: 0, fadeIn: 1.0, restart: true });
  }
  stepSubCannonCutscene(W, 0);
}

function finishSubCannonCutscene(W) {
  const cs = W && W.cutscene, sub = W && W.sub;
  if (!cs || cs.mode !== 'sub_cannon_intro') return;
  W.cutscene = null;
  W.flash = 0;
  if (sub) {
    if (cs.savedSubBasis) {
      sub.f = cs.savedSubBasis.f.slice();
      sub.r = cs.savedSubBasis.r.slice();
      sub.u = cs.savedSubBasis.u.slice();
    }
    sub.pos[1] = 0;
    sub.submerged = false;
    sub.phase = 3;
    sub.cannonPitch = 38;
    setSubSurfacedState(W, true); // 파괴되지 않은 모든 무장 유지 + 추가 대공포 2문 및 레일건 하부 코어 활성화!
  }
  W.phase = 'SUB_CANNON';
  call(W, 'PHASE 3: RAIL CANNON DEPLOYED — STRIKE LOWER CORE!', '#ff2255');
  msg(W, '레일건 페이즈 돌입! 증설 대공포 2문이 추가 전개되었습니다 — 초대형 레일건 하부 구동부(4,500HP)를 타격해 격침하십시오!', 7);
  if (typeof saveCheckpoint === 'function') {
    saveCheckpoint(W, '밸러스트 완파 · 거대 레일건 전개 (Phase 3)', { resupplyOnLoad: true, persistent: true });
  }
}

function stepSubCannonCutscene(W, dt) {
  const cs = W.cutscene, sub = W.sub;
  if (!cs || !sub) return;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2.8));
  W.flash = Math.max(0, (W.flash || 0) - dt * 1.35);

  const t = cs.t;
  const sb = cs.savedSubBasis || { f: [0, 0, -1], r: [-1, 0, 0], u: [0, 1, 0] };
  const setLookCam = (pos, target) => {
    const cf = V.norm(V.sub(target, pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
    cs.cam = { pos, f: cf, r: cr, u: V.cross(cf, cr) };
  };

  if (cs.waterPlumes) {
    for (const wp of cs.waterPlumes) {
      wp.t += dt;
      wp.pos[0] += wp.vel[0] * dt;
      wp.pos[1] = Math.max(0, wp.pos[1] + wp.vel[1] * dt);
      wp.pos[2] += wp.vel[2] * dt;
      wp.vel[1] -= 18 * dt;
      wp.r += wp.grow * dt;
    }
    cs.waterPlumes = cs.waterPlumes.filter((wp) => wp.t < wp.dur);
  }
  for (const ring of (cs.shockRings || [])) ring.t += dt;

  // 거대 600mm 레일건 포신 기립 (0° -> 38°) + 후방 트림 탱크 침수(함수 6.5° 들림)
  const raiseFrac = clamp((t - 0.5) / 3.6, 0, 1);
  const smooth = raiseFrac * raiseFrac * (3 - 2 * raiseFrac);
  sub.cannonPitch = smooth * 38;
  const trimAng = smooth * 6.2 * D2R;
  sub.f = V.norm(rotV(sb.f, sb.r, -trimAng));
  sub.u = V.norm(V.cross(sub.f, sb.r));
  sub.r = sb.r.slice();
  sub.pos[1] = -smooth * 3.5;

  // [Cut 1: 0.0 ~ 3.8s] 후방 트림 탱크 주수 & 600mm 레일 캐논 중후한 기립
  if (t < 3.8) {
    const f1 = clamp(t / 3.8, 0, 1);
    cs.chargeFrac = clamp((t - 2.4) / 2.8, 0, 1);
    if (dt > 0 && (((t * 14) | 0) !== (((t - dt) * 14) | 0))) {
      const sternPos = subToWorld(sub, [rsym(24), 4, -195 + rsym(45)]);
      cs.waterPlumes.push({
        pos: [sternPos[0], 2, sternPos[2]],
        vel: [rsym(10), 26 + rnd() * 24, rsym(10)],
        r: 14 + rnd() * 10,
        grow: 16,
        t: 0,
        dur: 1.5,
      });
    }
    const ang = -Math.PI * 0.30 + f1 * Math.PI * 0.72;
    const dist = 340 - f1 * 65;
    const camPos = [sub.pos[0] + Math.cos(ang) * dist, 78 + f1 * 48, sub.pos[2] + Math.sin(ang) * dist];
    const lookAt = subToWorld(sub, [0, 32, -15]);
    setLookCam(camPos, lookAt);
  }
  // [Cut 2: 3.8 ~ 7.4s] 포신 전자기 코일 축전 & 경고 시사격 섬광/충격파
  else if (t < 7.4) {
    const lt = t - 3.8;
    const f2 = clamp(lt / 3.6, 0, 1);
    cs.chargeFrac = clamp(0.5 + lt / 1.4, 0, 1);

    if (t >= 5.15 && !cs.testShotFired) {
      cs.testShotFired = true;
      W.flash = 0.78;
      triggerCamShake(W, 2.5, 0.85);
      const pitchRad = (sub.cannonPitch || 38) * D2R;
      const bLen = 135;
      const tipRel = [0, 14 + Math.sin(pitchRad) * bLen, -35 + Math.cos(pitchRad) * bLen];
      const baseRel = [0, 14, -35];
      const pTip = subToWorld(sub, tipRel);
      const dir = V.norm(V.sub(pTip, subToWorld(sub, baseRel)));
      const pEnd = V.madd(pTip, dir, 24000);
      emitRailgunFx(W, { p0: pTip, p1: pEnd, scale: 4.2, palette: 'chandelier_icegold', dur: 2.2, owner: sub });
      W.fx.push({ type: 'boom', pos: pTip, t: 0, big: true });
      cs.shockRings = [
        { pos: pTip.slice(), t: 0, maxR: 210, dir },
        { pos: V.madd(pTip, dir, 95), t: -0.14, maxR: 165, dir },
      ];
      if (typeof SFX !== 'undefined' && SFX.railgun) SFX.railgun();
    }

    const camPos = subToWorld(sub, [-185 - f2 * 70, 92 + f2 * 40, 130 + f2 * 140]);
    const lookAt = subToWorld(sub, [0, 62, 35]);
    setLookCam(camPos, lookAt);
  }
  // [Cut 3: 7.4 ~ 10.5s] 웨일 편대 코어 타격 돌입 샷 & SALVATION 경고 배너
  else {
    const lt = t - 7.4;
    const f3 = clamp(lt / 3.1, 0, 1);
    const camPos = subToWorld(sub, [245 - f3 * 120, 118 - f3 * 22, 275 - f3 * 80]);
    const lookAt = subToWorld(sub, [0, 38, -20]);
    setLookCam(camPos, lookAt);
  }

  if (t >= cs.dur) {
    finishSubCannonCutscene(W);
  }
}

function stepMission7Carrier(W, dt) {
  const car = W.carrier, P = W.player;
  if (!car || !car.alive) return;

  const cSpd = MISSION7.carrierSpd || 12.35; // 24 knots ≈ 12.35 m/s
  car.vel = [0, 0, cSpd];
  const dz = cSpd * dt;

  // 플레이어가 항모 갑판 위에 접지(onGround)해 있는지 이동 전 좌표 기준으로 판정하여 항모와 함께 이동!
  const playerOnDeck = !!(P && P.alive && P.onGround && Math.abs(P.pos[0] - car.pos[0]) < 140 && Math.abs(P.pos[2] - car.pos[2]) < 520);
  car.pos[2] += dz;
  if (playerOnDeck) {
    P.pos[2] += dz;
  }

  // 항모 피격 경보 (체력 감소 감지)
  if (car._lastHp != null && car.hp < car._lastHp) {
    car.warnTimer = (car.warnTimer || 0) - dt;
    if (car.warnTimer <= 0) {
      car.warnTimer = 6.0;
      const pct = Math.max(1, Math.round((car.hp / car.hpMax) * 100));
      call(W, `WARNING — ENTERPRISE UNDER ATTACK (${pct}% HP)!`, '#ff5a3a');
      msg(W, `경고: 적 라팔 편대가 아군 항모 엔터프라이즈를 공격 중입니다! (항모 잔여 내구도: ${Math.ceil(car.hp)}/${car.hpMax}HP — 격침 시 원거리 지상기지까지 가야 합니다!)`, 4.5);
    }
  }
  car._lastHp = car.hp;

  // 항모 자체 방공망 1: 단거리 함대공 미사일 RIM-162 ESSM (반경 11km 내 적 라팔/무인기 사격, 7.5초 쿨다운)
  car.essmTimer = (car.essmTimer || 3.0) - dt;
  const nearEnemies = W.escorts.filter((e) => e.alive && V.dist(e.pos, car.pos) <= 11000);
  if (car.essmTimer <= 0 && nearEnemies.length > 0) {
    car.essmTimer = 7.5;
    nearEnemies.sort((a, b) => V.dist(a.pos, car.pos) - V.dist(b.pos, car.pos));
    const eTgt = nearEnemies[0];
    const mPos = [car.pos[0], 24, car.pos[2] + 40];
    const m = launch(W, { kind: 'wingman', side: 0, id: car.id, pos: mPos, vel: car.vel, f: [0, 0.35, 1], r: [1, 0, 0], u: [0, 1, 0], alive: true }, 'aim120', eTgt);
    m.pos = mPos.slice();
    m.vel = V.mul(V.norm(V.add(V.norm(V.sub(eTgt.pos, mPos)), [0, 0.28, 0])), 320);
    m.pit = true;
  }

  // 항모 자체 방공망 2: 다연장 CIWS (반경 3.4km 내 적 라팔 및 적 미사일 사격)
  const ciwsTargets = W.escorts.filter((e) => e.alive && V.dist(e.pos, car.pos) <= 3400);
  if (ciwsTargets.length > 0) {
    if (car.ciwsCoolT > 0) {
      car.ciwsCoolT -= dt;
    } else {
      car.ciwsBurstT = (car.ciwsBurstT || 0) + dt;
      car.ciwsGunAcc = (car.ciwsGunAcc || 0) + 32 * dt;
      const cTgt = ciwsTargets[0];
      while (car.ciwsGunAcc >= 1) {
        car.ciwsGunAcc -= 1;
        const gPos = [car.pos[0] + 18, 22, car.pos[2]];
        const d = V.dist(gPos, cTgt.pos);
        const tof = d / CIWS.muzzle;
        const lead = V.madd(cTgt.pos, cTgt.vel || ZERO, tof);
        lead[1] += 0.5 * G0 * tof * tof;
        const dir = V.norm(V.add(V.norm(V.sub(lead, gPos)), [rsym(0.018), rsym(0.018), rsym(0.018)]));
        W.bullets.push({
          pos: gPos,
          vel: V.mul(dir, CIWS.muzzle),
          t: 0, life: 3.2, side: 0, dmg: 2.5, alive: true
        });
      }
      if (car.ciwsBurstT >= 1.8) { car.ciwsBurstT = 0; car.ciwsCoolT = 0.65; car.ciwsGunAcc = 0; }
    }
  } else {
    car.ciwsBurstT = 0; car.ciwsGunAcc = 0;
  }
}

function stepSubmarine(W, dt) {
  const sub = W.sub, P = W.player, C = MISSION7;
  if (!sub || !sub.alive) return;
  sub.t += dt;
  W.subRailWarn = false;

  // 이륙 완료 시 전투 페이즈 복귀
  if (W.phase === 'TAKEOFF' && P && !P.onGround && P.pos[1] > 55) {
    W.phase = sub.phase === 1 ? (sub.detected ? 'SUB_HUNT' : 'SUB_SEARCH') : sub.phase === 2 ? 'SUB_SURFACE' : 'SUB_CANNON';
  }

  // 1) 잠수함 이동 및 완만한 선회
  const spd = sub.submerged ? C.subSpdSubmerged : C.subSpdSurfaced;
  sub.heading += Math.sin(sub.t * 0.04) * sub.turnRate * dt;
  sub.f = [Math.sin(sub.heading), 0, Math.cos(sub.heading)];
  sub.r = [sub.f[2], 0, -sub.f[0]];
  sub.u = [0, 1, 0];
  sub.vel = V.mul(sub.f, spd);
  sub.pos = V.madd(sub.pos, sub.vel, dt);
  sub.pos[1] = sub.submerged ? -35 : 0;

  // 1-B) 1페이즈 초반 광역 탐색망 축소 + 초계기 호위 + MAD 자기탐색장치 저속·저공 최종 확정 로직
  if (sub.phase === 1 && !sub.detected) {
    const stationPatrols = (W.patrols || []).filter((p) => p.alive && p.onStation).length;
    const shrinkRate = (C.searchBaseShrink || 45) + stationPatrols * (C.searchPatrolBonus || 105);
    const minR = C.searchMinR || 1500;
    sub.searchR = Math.max(minR, (sub.searchR || C.searchInitR || 16000) - shrinkRate * dt);

    // 원이 일정 크기(searchCenteredR = 3,800m)까지 줄어들기 전에는 알리콘이 중심에 있지 않고 비대칭 오프셋 위치에 존재!
    sub.searchOffsetAng = (sub.searchOffsetAng || 0) + 0.028 * dt;
    const centerThreshold = C.searchCenteredR || 3800;
    const centerAlignFactor = sub.searchR > centerThreshold
      ? 1.0
      : clamp((sub.searchR - minR) / Math.max(1, centerThreshold - minR), 0, 1);
    const offsetDist = (sub.searchR - minR) * (sub.searchOffsetFrac || 0.58) * centerAlignFactor;
    sub.searchCenter = [
      sub.pos[0] + Math.cos(sub.searchOffsetAng) * offsetDist,
      0,
      sub.pos[2] + Math.sin(sub.searchOffsetAng) * offsetDist,
    ];

    // 낮은 빈도(34초 주기)로 수중 무인기(SLUAV)를 사출하여 아군 초계기를 격추하려 시도
    if (!W.cutscene && !W.over) {
      sub.searchUavTimer = (sub.searchUavTimer == null ? 18.0 : sub.searchUavTimer) - dt;
      if (sub.searchUavTimer <= 0) {
        sub.searchUavTimer = C.searchUavInterval || 34.0;
        spawnSubSluavs(W, C.searchUavCount || 2, true);
        call(W, 'SLUAV LAUNCHED — PROTECT ASW PATROL AIRCRAFT!', '#ff9a3c');
        msg(W, '수중에서 무인기가 솟구쳐 올라 아군 대잠초계기를 노리고 있습니다! 초계기가 격추되지 않도록 호위하십시오!', 4.5);
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'patrolUnderAttack', false);
      }
    }

    // 플레이어 MAD(자기탐색장치) 저속·저공 측정 및 최종 확정
    if (P && P.alive) {
      const spdKt = V.len(P.vel) * 1.944;
      const altM = P.pos[1];
      const validEnv = !P.onGround && altM <= (C.madMaxAlt || 450) && spdKt <= (C.madMaxSpdKt || 340);
      P.madValidEnv = validEnv;

      if (P.madActive && validEnv) {
        const dSubXZ = Math.hypot(P.pos[0] - sub.pos[0], P.pos[2] - sub.pos[2]);
        const senseR = C.madSenseRange || 4800;
        const rawSig = clamp(1 - dSubXZ / senseR, 0, 1);
        // 거리가 가까울수록 자기 이상 파형이 급격히 강해짐
        P.madSignal = Math.pow(rawSig, 0.75);

        const confirmR = Math.max(C.madConfirmRange || 1650, sub.searchR <= minR + 250 ? minR + 300 : 1650);
        if (dSubXZ <= confirmR) {
          const gain = dSubXZ <= 950 ? 1.55 : 1.0;
          P.madHoldT = Math.min(C.madConfirmHoldT || 2.2, (P.madHoldT || 0) + dt * gain);
          if (P.madSignal >= 0.22 && !sub._madHintTriggered) {
        sub._madHintTriggered = true;
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'madSignalChange', false);
      }
      if (P.madHoldT >= (C.madConfirmHoldT || 2.2)) {
            confirmSubmarineLocation(W, 'MAD 자기탐색장치 자기 이상 반응 최종 확정');
          }
        } else {
          P.madHoldT = Math.max(0, (P.madHoldT || 0) - dt * 0.45);
        }
      } else {
        P.madSignal = Math.max(0, (P.madSignal || 0) - dt * 1.5);
        P.madHoldT = Math.max(0, (P.madHoldT || 0) - dt * 0.5);
      }
    }
  }

  // 모든 부위 월드 좌표 동기화 및 파괴 플래그 기록
  for (const part of sub.parts) {
    if (!part.alive && part.hp <= 0 && !part.destroyed) {
      part.destroyed = true;
    }
    part.pos = subToWorld(sub, part.relPos);
    part.vel = sub.vel.slice();
    part.f = sub.f.slice(); part.r = sub.r.slice(); part.u = sub.u.slice();
  }

  // 2) 2페이즈: 밸러스트 탱크 전멸 확인 & 1분 10초(70s) 부상 ↔ 20초 잠항 사이클
  if (sub.phase === 2) {
    const aliveBallasts = sub.parts.filter((p) => p.partType === 'ballast' && !p.destroyed);
    if (aliveBallasts.length === 0) {
      // 밸러스트 탱크 4기 전원 파괴! 즉시 강제 부상 후 거대 레일건 전개 컷신 진입
      if (sub.submerged) setSubSurfacedState(W, true);
      startSubCannonCutscene(W);
      return;
    }

    sub.cycleTimer -= dt;
    if (!sub.submerged) {
      // 부상 상태: 70초 경과 시 20초간 잠항!
      if (sub.cycleTimer <= 0) {
        sub.cycleTimer = MISSION7.diveDuration; // 20초 잠항
        setSubSurfacedState(W, false);
        call(W, 'ALICORN SUBMERGED (20s) — TORPEDO ONLY!', '#fa4');
        msg(W, '알리콘이 20초간 긴급 잠항했습니다! (잠항 중에는 어뢰 외 타격 불가 — 15초 후 부상 예정 지점이 표시됩니다)', 4.5);
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'tempDive', false);
      }
    } else {
      // 재잠항 상태(20초): 부상 5초 전부터 부상 예정 지점(previewPos) 미리 표시!
      if (sub.cycleTimer <= MISSION7.surfacePreviewT) {
        sub.previewPos = [
          sub.pos[0] + sub.vel[0] * sub.cycleTimer,
          0,
          sub.pos[2] + sub.vel[2] * sub.cycleTimer,
        ];
        if (!sub._previewMsgDone) {
          sub._previewMsgDone = true;
          call(W, `SURFACING IN ${Math.ceil(sub.cycleTimer)}s — EMERGENCE POINT MARKED!`, '#ffd24a');
          msg(W, '소나 급상승 포착! 5초 뒤 해수면의 노란색 [SURFACING POINT] 마커 위치로 잠수함이 부상합니다!', 4.2);
          if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'surfacePreview', false);
        }
      }
      if (sub.cycleTimer <= 0) {
        sub._previewMsgDone = false;
        sub.cycleTimer = MISSION7.surfaceDuration; // 다시 1분 10초(70초) 부상
        setSubSurfacedState(W, true);
        call(W, 'ALICORN SURFACED — RESUME STRIKE!', '#7dff8a');
        msg(W, '알리콘 재부상! 밸러스트 탱크가 모두 파괴되기 전에 화력을 집중하십시오!', 4.0);
      }
    }
  }

  // 잠항 중에는 갑판 무장 및 함재기 발함 미작동
  if (sub.submerged) return;

  const alliesPool = [P, ...(W.wingmen || [])].filter((u) => u && u.alive);
  if (!alliesPool.length) return;

  // 3) 부상 시 2분(120초)마다 라팔(Rafale) 함재기 편대 발함
  if (!W.cutscene && !W.over) {
    sub.rafaleTimer -= dt;
    if (sub.rafaleTimer <= 0) {
      sub.rafaleTimer = MISSION7.rafaleInterval;
      spawnSubRafaleSquadron(W);
    }
  }

  if (isTestCeasefire(W)) return;
  // 4) SM-2ER 발사대 2기 (동시 살보는 반드시 1발만 발사!)
  const aliveSm2 = sub.parts.filter((p) => p.wpnKind === 'sm2' && p.alive);
  sub.sm2Timer -= dt;
  if (sub.sm2Timer <= 0) {
    sub.sm2Timer = 6.5;
    if (aliveSm2.length > 0) {
      const validTargets = alliesPool.filter((u) => {
        if (u === P && typeof isStealthBlocked === 'function' && isStealthBlocked({ kind: 'ship', pos: sub.pos }, P)) return false;
        const d = V.dist(u.pos, sub.pos);
        return d <= 55000 && d >= 1800;
      });
      if (validTargets.length > 0) {
        const launcher = aliveSm2[(sub.sm2Idx++) % aliveSm2.length];
        const sTgt = validTargets.includes(P) ? P : validTargets[0];
        const lPos = launcher.pos;
        const dir = V.norm(V.add(V.norm(V.sub(sTgt.pos, lPos)), [rsym(0.02), 0.28, rsym(0.02)]));
        // 동시 살보 1발만 발사
        W.sams.push({
          id: ++_id,
          site: { kind: 'ship', alive: true, pos: sub.pos, state: 'LOCK' },
          w: WPN.shipSam,
          tgt: sTgt,
          orig: sTgt,
          pos: [lPos[0], lPos[1] + 3, lPos[2]],
          vel: V.madd(sub.vel, dir, 135),
          t: 0, tick: 0.1, alive: true, lost: false, active: false,
          radiating: sTgt === P, supT: 0, zeroP: 0, trail: [], la: 0
        });
        W.stats.samLaunched = (W.stats.samLaunched || 0) + 1;
        if (W.stats && W.stats.enemySamFired) W.stats.enemySamFired.sm2++;
        if (sTgt === P) call(W, 'ALICORN SM-2ER LAUNCH (SINGLE)', '#fa4');
      }
    }
  }

  // 5) CIWS 4기 (날아오는 미사일 요격 가능 + 근접 항공기 사격, 단 폭탄류는 요격 불가)
  const aliveCiws = sub.parts.filter((p) => p.wpnKind === 'ciws' && p.alive);
  if (aliveCiws.length > 0) {
    const incomingMsls = [];
    for (const m of [...(W.ashms || []), ...(W.kh31ps || []), ...(W.kh69s || []), ...(W.agms || []), ...(W.kh59s || []), ...(W.kh29s || [])]) {
      if (!m.alive) continue;
      const dm = V.dist(sub.pos, m.pos);
      if (dm <= CIWS.range && dm >= CIWS.minRange) incomingMsls.push(m);
    }
    for (let idx = 0; idx < aliveCiws.length; idx++) {
      const cw = aliveCiws[idx];
      let cTgt = incomingMsls.length > 0 ? incomingMsls[idx % incomingMsls.length] : null;
      if (!cTgt && P && P.alive && V.dist(cw.pos, P.pos) <= CIWS.range) cTgt = P;
      if (!cTgt) { cw.burstT = 0; cw.gunAcc = 0; continue; }

      if (cw.coolT > 0) {
        cw.coolT -= dt;
      } else {
        cw.burstT = (cw.burstT || 0) + dt;
        cw.gunAcc = (cw.gunAcc || 0) + (CIWS.rate * 0.45) * dt;
        while (cw.gunAcc >= 1) {
          cw.gunAcc -= 1;
          const d = V.dist(cw.pos, cTgt.pos);
          const tof = d / CIWS.muzzle;
          const lead = V.madd(cTgt.pos, cTgt.vel || ZERO, tof);
          lead[1] += 0.5 * G0 * tof * tof;
          const spread = cTgt === P ? CIWS.sigma : CIWS.sigmaMsl;
          const fireDir = V.norm(V.add(V.norm(V.sub(lead, cw.pos)), [rsym(spread), rsym(spread), rsym(spread)]));
          W.bullets.push({
            pos: [cw.pos[0], cw.pos[1] + 2, cw.pos[2]],
            vel: V.mul(fireDir, CIWS.muzzle),
            t: 0, life: CIWS.life, side: 1, dmg: CIWS.dmg, isCiws: true, alive: true, src: `알리콘 ${cw.callsign}`
          });
        }
        if (cw.burstT >= CIWS.burstOn) { cw.burstT = 0; cw.coolT = CIWS.burstOff; cw.gunAcc = 0; }
      }
    }
  }

  // 6) 일반 대공포(AAG) 2기 (+ 3페이즈 증설 대공포 2기 = 총 4기): 미사일 요격 불가(isCiws: false), 오직 항공기만 사격!
  const aliveAags = sub.parts.filter((p) => p.wpnKind === 'aag' && p.alive);
  for (const ag of aliveAags) {
    let aTgt = null, bestD = AAG.range;
    for (const u of alliesPool) {
      const d = V.dist(ag.pos, u.pos);
      if (d <= bestD && d >= AAG.minRange) {
        if (u === P || !aTgt) { aTgt = u; bestD = d; if (u === P) break; }
      }
    }
    if (!aTgt) { ag.burstT = 0; ag.gunAcc = 0; continue; }
    if (ag.coolT > 0) {
      ag.coolT -= dt;
    } else {
      ag.burstT = (ag.burstT || 0) + dt;
      ag.gunAcc = (ag.gunAcc || 0) + AAG.rate * dt;
      while (ag.gunAcc >= 1) {
        ag.gunAcc -= 1;
        const tof = bestD / AAG.muzzle;
        const lead = V.madd(aTgt.pos, aTgt.vel || ZERO, tof);
        lead[1] += 0.5 * G0 * tof * tof;
        const fireDir = V.norm(V.add(V.norm(V.sub(lead, ag.pos)), [rsym(AAG.sigma), rsym(AAG.sigma), rsym(AAG.sigma)]));
        W.bullets.push({
          pos: [ag.pos[0], ag.pos[1] + 2, ag.pos[2]],
          vel: V.mul(fireDir, AAG.muzzle),
          t: 0, life: AAG.life, side: 1, dmg: AAG.dmg, isCiws: false, alive: true, src: `알리콘 ${ag.callsign}`
        });
      }
      if (ag.burstT >= AAG.burstOn) { ag.burstT = 0; ag.coolT = AAG.burstOff; ag.gunAcc = 0; }
    }
  }

  // 7) 대공 레일건 2기 (함수 전방 사선 1기 / 함미 후방 사선 1기)
  // - 직격 시 즉사(dmg: 9999)
  // - 각각의 사선(전방 포탑은 전방 반구 ±105°, 후방 포탑은 후방 반구 ±105°, 앙각 4°~78°) 안에서만 사격 가능하여 사선 바깥으로 피할 수 있음
  // - X-40의 레일건처럼 빠른 유도가 아닌, 포탑의 물리 회전 속도(초당 19도)대로만 조준선이 움직이므로 빠르게 이동하면 피할 수 있음!
  const RGSPEC = MISSION7.aaRailgun;
  const halfSecRad = RGSPEC.halfSectorDeg * D2R;
  const aliveRgs = sub.parts.filter((p) => p.wpnKind === 'railgun' && p.alive);

  for (const rg of aliveRgs) {
    if (rg.rgCd > 0) rg.rgCd = Math.max(0, rg.rgCd - dt);
    const centerDir = V.mul(sub.f, rg.sectorDir || 1); // +f(함수) 또는 -f(함미)

    const inSector = (targetPos) => {
      const rel = V.sub(targetPos, rg.pos), d = V.len(rel);
      if (d > RGSPEC.range || d < 250) return false;
      const dir = V.mul(rel, 1 / d);
      const elevDeg = Math.asin(clamp(dir[1], -1, 1)) * R2D;
      if (elevDeg < RGSPEC.minElevDeg || elevDeg > RGSPEC.maxElevDeg) return false;
      const hRel = V.norm([dir[0], 0, dir[2]]);
      return V.angle(hRel, centerDir) <= halfSecRad;
    };

    if (rg.rgState === 'IDLE') {
      if (rg.rgCd <= 0 && P && P.alive && inSector(P.pos)) {
        rg.rgState = 'CHARGE';
        rg.rgTimer = RGSPEC.chargeT;
        // 포탑 초기 조준 방향에서 시작하여 회전 속도로만 플레이어를 따라감
        if (!rg.rgAimDir || V.len(rg.rgAimDir) < 0.1) {
          rg.rgAimDir = V.norm([centerDir[0], 0.25, centerDir[2]]);
        }
        call(W, `WARNING — ALICORN ${rg.name} TRACKING!`, '#ff2255');
        msg(W, `경고: 알리콘 [${rg.callsign}] 조준 개시! 포탑 회전보다 빠르게 횡기동하거나 사선 밖으로 이탈하십시오! (직격 시 즉사)`, 3.5);
      }
    } else if (rg.rgState === 'CHARGE') {
      rg.rgTimer -= dt;
      // 표적이 사선 밖으로 완전히 벗어나면 조준 취소!
      if (!P || !P.alive || !inSector(P.pos)) {
        rg.rgState = 'IDLE';
        rg.rgCd = 2.5;
        continue;
      }

      // 포탑 회전 속도(초당 19도)로만 천천히 플레이어의 현재 위치를 향해 조준선 회전 (리드 예측 없이 포탑 회전만 수행)
      const wantDir = V.norm(V.sub(P.pos, rg.pos));
      const maxTurn = RGSPEC.rotSpeedDeg * D2R * dt;
      const curAng = V.angle(rg.rgAimDir, wantDir);
      rg.rgAimDir = curAng <= maxTurn
        ? wantDir
        : V.norm(rotV(rg.rgAimDir, V.norm(V.cross(rg.rgAimDir, wantDir)), maxTurn));

      // 플레이어가 조준선 근처에 있으면 경보음 및 경고 표시
      const toP = V.sub(P.pos, rg.pos);
      const projL = V.dot(toP, rg.rgAimDir);
      if (projL > 0 && projL <= RGSPEC.range) {
        const perpD = V.dist(P.pos, V.madd(rg.pos, rg.rgAimDir, projL));
        if (perpD <= RGSPEC.warnRadius) W.subRailWarn = true;
      }

      // 차징 완료 시 현재 포탑이 가리키는 방향(rg.rgAimDir)으로 발포!
      if (rg.rgTimer <= 0) {
        const p0 = [rg.pos[0], rg.pos[1] + 3, rg.pos[2]];
        const p1 = V.madd(p0, rg.rgAimDir, RGSPEC.range);
        const fxObj = emitRailgunFx(W, { p0, p1, scale: 2.0, palette: 'naval_blue', dur: 2.2, owner: sub });
        triggerRailgunShake(W, p0, 2.0, false);

        if (P && P.alive) {
          const toPl = V.sub(P.pos, p0);
          const plLen = V.dot(toPl, rg.rgAimDir);
          if (plLen > 0 && plLen <= RGSPEC.range) {
            const closest = V.madd(p0, rg.rgAimDir, plLen);
            const distToBeam = V.dist(P.pos, closest);
            if (distToBeam <= RGSPEC.hitRadius + (P.radius || 6)) {
              fxObj.impactPts.push({ pos: P.pos.slice(), big: true, scale: 2.0 });
              call(W, 'ALICORN RAILGUN DIRECT HIT!', '#ff0000');
              hurt(W, P, RGSPEC.dmg, `알리콘 ${rg.callsign} 직격`);
            } else if (distToBeam <= RGSPEC.hitRadius * 3.0) {
              fxObj.impactPts.push({ pos: closest.slice(), big: false, scale: 1.4 });
              P.w[2] += rsym(2.2);
              call(W, 'RAILGUN NEAR MISS!', '#ffaa33');
            }
          }
        }
        rg.rgState = 'IDLE';
        rg.rgCd = RGSPEC.cooldown;
      }
    }
  }
}

function startTutorial(W, key, refObj) {
  if (!W || W.isMultiplayer || typeof TUTORIAL_DEFS === 'undefined' || !TUTORIAL_DEFS[key]) return false;
  if (typeof hasSeenTutorial === 'function' && hasSeenTutorial(key)) return false;
  if (typeof markTutorialSeen === 'function') markTutorialSeen(key);

  const def = TUTORIAL_DEFS[key];
  W.tutorial = {
    key,
    title: def.title,
    col: def.col || '#ffea55',
    steps: def.steps,
    stepIdx: 0,
    stepT: 0,
    totalT: 0,
    refObj: refObj || null,
    timeScale: 0.08, // 8% 속도의 초슬로모션
    hits: [],
  };
  return true;
}

function triggerSignatureHint(W, key, refObj) {
  if (!W || W.isMultiplayer || W.over || W.cutscene || W.tutorial) return false;
  if (!W.player || !W.player.alive || W.player.onGround) return false;
  if (W._tutLastCloseT != null && (W.t - W._tutLastCloseT) < 1.8) return false;
  return startTutorial(W, key, refObj);
}

function advanceTutorial(W) {
  const tut = W && W.tutorial;
  if (!tut) return false;
  // 팝업 직후 0.32초 이내에는 사격 클릭 등과 겹쳐 실수로 넘어가는 것을 방지
  if (tut.totalT < 0.32) return true;
  if (tut.stepIdx < tut.steps.length - 1) {
    tut.stepIdx++;
    tut.stepT = 0;
    return true;
  }
  W.tutorial = null;
  W._tutLastCloseT = W.t;
  return true;
}

function skipTutorial(W) {
  if (!W || !W.tutorial) return false;
  W.tutorial = null;
  W._tutLastCloseT = W.t;
  return true;
}

function stepTutorialRealTime(W, realDt) {
  const tut = W && W.tutorial;
  if (!tut) return;
  if (W.isMultiplayer || W.over || W.cutscene || !W.player || !W.player.alive) {
    W.tutorial = null;
    return;
  }
  tut.totalT += realDt;
  tut.stepT += realDt;
}

function checkSituationalTutorials(W) {
  if (!W || W.isTraining || W.isMultiplayer || W.over || W.cutscene || W.tutorial || W.mission === 11) return;
  const P = W.player;
  if (!P || !P.alive || P.onGround) return;
  if (typeof hasSeenTutorial !== 'function') return;

  // 1. RWR에 M이 뜰 정도로 레이더 유도 미사일이 근접했을 때 (rwr_m_close)
  if (!hasSeenTutorial('rwr_m_close')) {
    const rwrHasRadarM = (W.rwr || []).some((r) => r.missile && !r.irMissile);
    if (rwrHasRadarM) {
      let closeMsl = (W.missiles || []).find((m) => m.alive && !m.lost && m.tgt === P && m.radiating);
      if (!closeMsl) closeMsl = (W.sams || []).find((s) => s.alive && !s.lost && s.tgt === P && s.radiating);
      if (!closeMsl) closeMsl = (W.altMissiles || []).find((a) => a.alive && !a.lost);
      if (closeMsl && startTutorial(W, 'rwr_m_close', closeMsl)) return;
    }
  }

  // 2. 중거리 능동/반능동 레이더 유도 미사일 접근 시 (arh_incoming)
  if (!hasSeenTutorial('arh_incoming')) {
    const arhMsl = (W.missiles || []).find((m) =>
      m.alive && !m.lost && m.owner && m.owner.side === 1 && m.orig === P &&
      m.w && (m.w.seek === 'ARH' || m.w.seek === 'SARH') &&
      m.t >= 0.45 && m.trail && m.trail.length >= 4 &&
      V.dist(m.pos, P.pos) > 7200
    );
    if (arhMsl && startTutorial(W, 'arh_incoming', arhMsl)) return;
  }

  // 3. 적외선 유도(IR) 미사일 접근 시 (ir_incoming)
  if (!hasSeenTutorial('ir_incoming')) {
    const irMsl = (W.missiles || []).find((m) =>
      m.alive && !m.lost && m.owner && m.owner.side === 1 && (m.tgt === P || m.orig === P) &&
      m.w && m.w.seek === 'IR' && m.t >= 0.25 && V.dist(m.pos, P.pos) <= 9000
    );
    if (irMsl && startTutorial(W, 'ir_incoming', irMsl)) return;
  }

  // 4. 고출력 직사 병기(레일건 / TLS 레이저) 조준 포착 시 (beam_railgun_warn)
  if (!hasSeenTutorial('beam_railgun_warn')) {
    let beamSrc = null;
    const x40 = (W.escorts || []).find((e) => e.alive && e.isX40 && e.rg && e.rg.state === 'CHARGE' && e.rg.timer < RAILGUN.chargeT - 0.35);
    if (x40) beamSrc = { kind: 'x40_rg', unit: x40, pos: x40.pos, aimDir: x40.rg.aimDir };
    else if (W.aas && W.aas.alive && W.aas.tls && W.aas.tls.state === 'CHARGE' && W.tlsWarn) {
      beamSrc = { kind: 'aas_tls', unit: W.aas, pos: aasToWorld(W.aas, AAS_SPEC.tls.relPos), aimDir: W.aas.tls.aimDir };
    } else if (W.sub && W.sub.alive && !W.sub.submerged) {
      const subRg = (W.sub.parts || []).find((p) => p.wpnKind === 'railgun' && p.alive && p.rgState === 'CHARGE' && p.rgTimer < MISSION7.aaRailgun.chargeT - 0.4);
      if (subRg) beamSrc = { kind: 'sub_rg', unit: subRg, pos: subRg.pos, aimDir: subRg.rgAimDir };
    }
    if (beamSrc && startTutorial(W, 'beam_railgun_warn', beamSrc)) return;
  }

  // 5. 지대공·함대공 방공 레이더 락온 시 (sam_lock_alert)
  if (!hasSeenTutorial('sam_lock_alert')) {
    const lockSite = (W.ground || []).find((g) =>
      g.alive && (g.kind === 'sam' || g.kind === 'ship') &&
      g.state === 'LOCK' && (!g.samTgt || g.samTgt === P) && (g.lockT || 0) >= 0.35
    );
    if (lockSite && startTutorial(W, 'sam_lock_alert', lockSite)) return;
  }

  // 6. 적 전투기와 처음 근접 선회전(3.4km 이내)에 진입했을 때 (dogfight_merge)
  if (!hasSeenTutorial('dogfight_merge')) {
    const mergeEnemy = (W.escorts || []).find((e) =>
      e.alive && !e.isM6Uav && !e.isSluav && V.dist(e.pos, P.pos) <= 3400 && V.angle(V.sub(e.pos, P.pos), P.f) <= 75 * D2R
    );
    if (mergeEnemy && startTutorial(W, 'dogfight_merge', mergeEnemy)) return;
  }

  // 7. 미션 7 알리콘 광역 탐색 구역 진입 시 (alicorn_search_zone)
  if (!hasSeenTutorial('alicorn_search_zone') && W.mission === 8 && W.sub && W.sub.alive && !W.sub.detected) {
    const sc = W.sub.searchCenter || W.sub.pos;
    const dToZone = Math.hypot(P.pos[0] - sc[0], P.pos[2] - sc[2]);
    if (dToZone <= (W.sub.searchR || 16000) + 1500 && P.t > 4.0) {
      if (startTutorial(W, 'alicorn_search_zone', W.sub)) return;
    }
  }

  // 8. 실속(Stall) 및 양력 상실 진입 시 (stall_warning)
  if (!hasSeenTutorial('stall_warning')) {
    const aStall = swingAero(P).aStall;
    if (Math.abs(P.aoa) > aStall + 1.5 * D2R && P.pos[1] - terrainH(P.pos[0], P.pos[2]) > 80 && P.t > 3.0) {
      if (startTutorial(W, 'stall_warning', P)) return;
    }
  }

  // 9. 미션 5 협곡 고도제한 초과 경보 시 (canyon_alt_breach)
  if (!hasSeenTutorial('canyon_alt_breach') && W.mission === 6 && W.altWarnT >= 0.4) {
    if (startTutorial(W, 'canyon_alt_breach', P)) return;
  }

  // 10. 미션 4.5 역원뿔 레이더 탐지 구역 및 35자리 신관 코드 조우 시 (stealth_cone_pal)
  if (!hasSeenTutorial('stealth_cone_pal') && W.mission === 5.5 && P.t > 3.5) {
    const nearRadar = (W.ground || []).find((g) => g.alive && g.kind === 'sam' && V.dist(g.pos, P.pos) <= 13500);
    if (nearRadar && startTutorial(W, 'stealth_cone_pal', nearRadar)) return;
  }

  // 11. 미션 7 알리콘 강제 부상 직후 무장 환장 안내 (alicorn_surface_resupply)
  if (!hasSeenTutorial('alicorn_surface_resupply') && W.mission === 8 && W.sub && W.sub.alive && W.sub.phase === 2 && !W.sub.submerged) {
    if (startTutorial(W, 'alicorn_surface_resupply', W.sub)) return;
  }

  // 12. 적 함정/잠수함 CIWS 근접방어기관포 탄막 사거리 돌입 시 (ciws_wall_fire)
  if (!hasSeenTutorial('ciws_wall_fire')) {
    let ciwsHost = (W.ground || []).find((g) => g.alive && g.kind === 'ship' && g.burstT > 0.2 && V.dist(g.pos, P.pos) <= CIWS.range);
    if (!ciwsHost && W.sub && W.sub.alive && !W.sub.submerged) {
      const subCw = (W.sub.parts || []).find((p) => p.wpnKind === 'ciws' && p.alive && p.burstT > 0.2 && V.dist(p.pos, P.pos) <= CIWS.range);
      if (subCw) ciwsHost = subCw;
    }
    if (ciwsHost && startTutorial(W, 'ciws_wall_fire', ciwsHost)) return;
  }

  // 13. 아군 핵심 지원 자산(초계기 / 항모) 피격 위기 발생 시 (ally_asset_danger)
  if (!hasSeenTutorial('ally_asset_danger') && W.mission === 8) {
    let endangeredAsset = null, attacker = null;
    // (a) 초계기를 추격 중인 SLUAV 확인
    const alivePatrols = (W.patrols || []).filter((p) => p.alive);
    if (alivePatrols.length > 0) {
      for (const e of (W.escorts || [])) {
        if (!e.alive || !e.isSluav) continue;
        const nearP = alivePatrols.find((p) => V.dist(p.pos, e.pos) <= 3600);
        if (nearP) { endangeredAsset = nearP; attacker = e; break; }
      }
    }
    // (b) 항모를 공습 중인 라팔 편대 확인
    if (!endangeredAsset && W.carrier && W.carrier.alive) {
      const raf = (W.escorts || []).find((e) => e.alive && e.isSubRafale && V.dist(e.pos, W.carrier.pos) <= 6500);
      if (raf) { endangeredAsset = W.carrier; attacker = raf; }
    }
    if (endangeredAsset && attacker) {
      if (startTutorial(W, 'ally_asset_danger', { asset: endangeredAsset, attacker })) return;
    }
  }
}

function enemyDisplayName(e) {
  if (!e) return 'UNKNOWN';
  return e.callsign || (typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[e.code] && ENEMY_TYPES[e.code].name) || e.name || (e.kind === 'bomber' ? '폭격기' : `호위기 "${e.code || 'FTR'}"`);
}

function relClockDir(P, targetPos) {
  const hf = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
  const hr = [hf[2], 0, -hf[0]];
  const rel = V.sub(targetPos, P.pos);
  const ang = Math.atan2(V.dot(rel, hr), V.dot(rel, hf));
  let clk = Math.round(((ang * R2D + 360) % 360) / 30);
  if (clk === 0) clk = 12;
  return clk;
}

function getPlayerGuidingState(W, P) {
  if (W.guidedMissile && W.guidedMissile.alive) {
    return { active: true, kind: 'MANUAL_TV', wpnName: 'Kh-59ME', tgtId: null, tgtName: '수동 TV 카메라 유도' };
  }
  if (W.kh29Guide && W.kh29Guide.alive && W.kh29Guide.pip && !W.kh29Guide.locked) {
    return { active: true, kind: 'PIP_SEEKER', wpnName: 'Kh-29TE', tgtId: null, tgtName: 'PIP 시커 조준' };
  }
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.lost || m.owner !== P) continue;
    const tName = enemyDisplayName(m.orig);
    if (m.w.seek === 'SARH' && (!m.w.twsLaunch || m.illum)) {
      return { active: true, kind: 'SARH', wpnName: wpnDisplayName(P, m.type), tgtId: m.orig && m.orig.id, tgtName: tName };
    }
    if (m.loal && !m.seekOn) {
      return { active: true, kind: 'LOAL', wpnName: wpnDisplayName(P, m.type) + ' (LOAL)', tgtId: m.orig && m.orig.id, tgtName: tName };
    }
    if (m.w.seek === 'ARH' && !m.pit) {
      return { active: true, kind: 'ARH_MID', wpnName: wpnDisplayName(P, m.type), tgtId: m.orig && m.orig.id, tgtName: tName };
    }
  }
  const sttTgt = typeof sttLockedTarget === 'function' ? sttLockedTarget(P) : null;
  if (sttTgt && sttTgt.alive && P.wsel === 4) {
    return { active: true, kind: 'GUN_LCOS', wpnName: (P.ac && P.ac.gunName) || '기관포', tgtId: sttTgt.id, tgtName: enemyDisplayName(sttTgt) };
  }
  return null;
}

function initBlackbox(W) {
  if (!W.blackbox) {
    const P = W && W.player;
    const ag0 = (P && typeof storesAgility === 'function') ? storesAgility(P) : { totalLb: 0, roll: 1, pitch: 1, hardMode: false };
    const ag2g0 = P && P.st ? (((P.st.bomb) || 0) + ((P.st.agm) || 0) + ((P.st.kh59) || 0) + ((P.st && P.st.kh69) || 0) + ((P.st.kh29) || 0) + ((P.st.kh47) || 0) + ((P.st.ashm) || 0) + ((P.st.kh31p) || 0) + ((P.st.sdb) || 0)) : 0;
    W.blackbox = {
      timer: 0,
      samples: [],
      cmEvents: [],
      dmgEvents: [],
      killHighlights: [],
      sortieInit: {
        t: (W && W.t) || 0,
        storesLb: ag0.totalLb || 0,
        agRoll: ag0.roll || 1,
        agPitch: ag0.pitch || 1,
        ag2gCount: ag2g0,
        maxDroppedLb: 0,
        droppedAg2g: 0,
        bestRollAfter: ag0.roll || 1,
        jettisonTime: null,
      },
      enemyLedger: {},
    };
  }
  return W.blackbox;
}

function getAircraftRoleMeta(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key) || 'f16';
  const ac = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k]) || (typeof acOrKey === 'object' ? acOrKey : AIRCRAFT.f16);
  const bfm = (typeof BFM_PROFILE !== 'undefined' && BFM_PROFILE[k]) || { rateScore: 7.5, radiusScore: 7.0, energyScore: 7.5, cornerSpd: 210, style: 'TWO_CIRCLE' };
  const isAtk = typeof isAttackAc === 'function' && isAttackAc(k);
  const isInt = typeof isInterceptorAc === 'function' && isInterceptorAc(k);
  const isBmb = k === 'tu22';
  const isExp = ['x40', 'cfa44', 'pwmk1'].includes(k);
  const isCar = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(k);
  let roleKey = 'FIGHTER', roleName = '다목적 전투기';
  if (isAtk) { roleKey = 'ATTACK'; roleName = k === 'a10' ? '중장갑 근접항공지원 공격기(CAS)' : '전술 타격 공격기'; }
  else if (isInt) { roleKey = 'INTERCEPTOR'; roleName = '초고속 고고도 장거리 요격기'; }
  else if (isBmb) { roleKey = 'BOMBER'; roleName = '초음속 전략 폭격기'; }
  else if (isExp) { roleKey = 'EXPERIMENTAL'; roleName = '차세대 초고기동 실험기'; }
  else if (bfm.style === 'ONE_CIRCLE') { roleKey = 'ALPHA_FIGHTER'; roleName = isCar ? '함재 고받음각(One-Circle) 전투기' : '고받음각 초고기동 제공기'; }
  else if (bfm.style === 'VERTICAL') { roleKey = 'VERTICAL_FIGHTER'; roleName = '고추중비 수직 에너지(Boom & Zoom) 제공기'; }
  else { roleKey = 'RATE_FIGHTER'; roleName = '지속선회(Two-Circle Rate) 제공기'; }
  return { key: k, name: (ac && ac.name) || k.toUpperCase(), roleKey, roleName, bfm, isAtk, isInt, isBmb, isExp, isCar };
}

function getEnemyBfmMeta(e) {
  if (!e) return getAircraftRoleMeta('f16');
  const k = e.ace || e.model || e.code || (e.kind === 'bomber' ? 'tu22' : '16');
  const bfm = (typeof BFM_PROFILE !== 'undefined' && (BFM_PROFILE[k] || BFM_PROFILE[e.code])) || { rateScore: 7.5, radiusScore: 7.0, energyScore: 7.5, cornerSpd: 215, style: 'TWO_CIRCLE' };
  const dispName = enemyDisplayName(e);
  const isBossOrAce = !!(e.ace || e.isX40 || e.isKhan || e.isTengri);
  const isExp = ['x40', 'cfa44', 'pwmk1'].includes(k) || !!e.isX40;
  return { key: k, name: dispName, bfm, isBossOrAce, isExp, kind: e.kind };
}

function compareBfmMatchup(playerAc, enemyEntity) {
  const pm = getAircraftRoleMeta(playerAc);
  const em = getEnemyBfmMeta(enemyEntity);
  const pTotal = pm.bfm.rateScore + pm.bfm.radiusScore + pm.bfm.energyScore;
  const eTotal = em.bfm.rateScore + em.bfm.radiusScore + em.bfm.energyScore;
  const diff = pTotal - eTotal;
  const rateDiff = pm.bfm.rateScore - em.bfm.rateScore;
  const radiusDiff = pm.bfm.radiusScore - em.bfm.radiusScore;
  const energyDiff = pm.bfm.energyScore - em.bfm.energyScore;

  // 체급 열세/우위 다단계 분류:
  // 1) isMiracleUnderdog: 공격기/폭격기/요격기(A-10C, Su-24M, Su-34, Tu-22M3, MiG-31BM/K)로 보스/에이스 또는 상위 제공기를 상대한 극단적 비대칭 열세
  // 2) isTacticalUnderdog: 4~4.5세대 전투기(F-16C/V, F/A-18E, F-15E, 라팔 등)로 5세대·초고기동 보스(Su-35S, F-22A, Su-57, X-40)를 상대한 열세(diff <= -1.2)
  // 3) isOverpowerPlayer: 차세대 실험기(CFA-44, X-40, PW-Mk.I)로 일반/기존 에이스를 상대한 체급 우위(diff >= 2.2)
  const isMiracleUnderdog = (pm.isAtk || pm.isBmb || pm.isInt) && (em.isBossOrAce || em.kind === 'escort') && diff <= -2.5;
  const isTacticalUnderdog = !isMiracleUnderdog && (diff <= -1.2 || (em.isBossOrAce && diff < -0.4));
  const isUnderdog = isMiracleUnderdog || isTacticalUnderdog;
  const isOverpowerPlayer = pm.isExp && !em.isExp && diff >= 1.8;
  const isPeerApex = !isUnderdog && !isOverpowerPlayer && em.isBossOrAce;

  return {
    pm, em, pTotal, eTotal, diff,
    isMiracleUnderdog, isTacticalUnderdog, isUnderdog, isOverpowerPlayer, isPeerApex,
    rateDiff, radiusDiff, energyDiff
  };
}

function recordBlackboxCm(W, P) {
  const bb = initBlackbox(W);
  bb.cmEvents.push({ t: W.t, pos: P.pos.slice(), ab: !!P.ab });
  bb.cmEvents = bb.cmEvents.filter((e) => W.t - e.t <= 14);
}

function recordBlackboxDamage(W, amt, src, meta) {
  const bb = initBlackbox(W);
  const P = W.player;
  bb.dmgEvents.push({
    t: W.t,
    amt,
    src,
    meta: meta || null,
    pPos: P ? P.pos.slice() : [0, 0, 0],
    pSpdKt: P ? V.len(P.vel) * 1.944 : 0,
    pAb: P ? !!P.ab : false,
  });
  bb.dmgEvents = bb.dmgEvents.filter((e) => W.t - e.t <= 14);
}

function recordBlackboxSample(W, force) {
  const P = W.player;
  if (!P) return;
  const bb = initBlackbox(W);
  const spd = V.len(P.vel), spdKt = spd * 1.944;
  const alt = P.pos[1], agl = Math.max(0, alt - terrainH(P.pos[0], P.pos[2]));
  const mach = spd / soundSpd(alt);
  const pEnergy = alt + (spd * spd) / (2 * G0);
  const numSlots = (P.ac && P.ac.cmSlots) || CM_BUNDLE.playerSlots;
  const cmArr = P.cmReady || Array(numSlots).fill(0);
  const cmReadyCnt = cmArr.filter((r) => W.t >= r).length;
  const cmNextWait = cmReadyCnt > 0 ? 0 : Math.max(0, Math.min(...cmArr) - W.t);
  const guiding = getPlayerGuidingState(W, P);
  const vsp = typeof vSpeeds === 'function' ? vSpeeds(P) : { vs: 120, vr: 140, vref: 160 };
  const pitchDeg = Math.asin(clamp(P.f[1], -1, 1)) * R2D;
  const bankDeg = Math.asin(clamp(P.r[1], -1, 1)) * R2D;
  const effStallDeg = (swingAero(P).aStall + (P.flapDStall || 0)) * R2D;

  const agNow = typeof storesAgility === 'function' ? storesAgility(P) : { totalLb: 0, roll: 1, pitch: 1, hardMode: false };
  const ag2gLeft = ((P.st && P.st.bomb) || 0) + ((P.st && P.st.agm) || 0) + ((P.st && P.st.kh59) || 0) + ((P.st && P.st.kh69) || 0) + ((P.st && P.st.kh29) || 0) + ((P.st && P.st.kh47) || 0) + ((P.st && P.st.ashm) || 0) + ((P.st && P.st.kh31p) || 0) + ((P.st && P.st.sdb) || 0);

  // 출격 초기 무장 상태 기록 및 공중전 도중 발생한 전술적 무장 경량화 투기(Jettison) 누적 추적
  if (!bb.sortieInit || (bb.sortieInit.storesLb === 0 && agNow.totalLb > 0 && W.t < 2.0)) {
    bb.sortieInit = {
      t: W.t,
      storesLb: agNow.totalLb || 0,
      agRoll: agNow.roll || 1,
      agPitch: agNow.pitch || 1,
      ag2gCount: ag2gLeft,
      maxDroppedLb: 0,
      droppedAg2g: 0,
      bestRollAfter: agNow.roll || 1,
      jettisonTime: null,
    };
  } else if (bb.sortieInit && bb.sortieInit.ag2gCount > ag2gLeft) {
    const shedLb = Math.max(0, (bb.sortieInit.storesLb || 0) - (agNow.totalLb || 0));
    const droppedCnt = bb.sortieInit.ag2gCount - ag2gLeft;
    // 지상/해상 표적 명중 수보다 훨씬 많은 공대지 무장을 공중전 중에 털어냈거나 공대공 아레나/보스전에서 털어낸 경우 기록
    const gndHits = (W.stats && W.stats.hits) ? ((W.stats.hits.agm || 0) + (W.stats.hits.bomb || 0) + (W.stats.hits.ashm || 0)) : 0;
    if (shedLb >= 350 && droppedCnt > gndHits) {
      bb.sortieInit.maxDroppedLb = Math.max(bb.sortieInit.maxDroppedLb || 0, shedLb);
      bb.sortieInit.droppedAg2g = Math.max(bb.sortieInit.droppedAg2g || 0, droppedCnt - gndHits);
      bb.sortieInit.bestRollAfter = Math.max(bb.sortieInit.bestRollAfter || 1, agNow.roll || 1);
      if (bb.sortieInit.jettisonTime == null) bb.sortieInit.jettisonTime = W.t;
    }
  }

  const ownMsls = [];
  const playerTargetedIds = new Set();
  if (guiding && guiding.tgtId) playerTargetedIds.add(guiding.tgtId);
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.owner !== P) continue;
    if (m.orig && m.orig.id) playerTargetedIds.add(m.orig.id);
    const seduced = !!(m.orig && m.tgt && m.tgt !== m.orig);
    const passed = !!(m.orig && m.orig.alive && m.t > 1.2 && V.dist(m.pos, m.orig.pos) < 1600 && rangeRate(m.pos, m.vel, m.orig.pos, m.orig.vel) > 35);
    const isMissed = !!(m.lost || seduced || passed);
    ownMsls.push({
      id: m.id,
      name: wpnDisplayName(P, m.type),
      seek: m.w.seek,
      pos: m.pos.slice(),
      tgtId: m.orig ? m.orig.id : null,
      tgtName: enemyDisplayName(m.orig),
      pit: !!m.pit,
      lost: isMissed,
      missReason: seduced ? 'DECOY' : m.lost ? 'LOST' : passed ? 'OVERSHOOT' : null,
      keBonus: !!(m.keBonus && m.keBonus.active),
      burning: m.burning != null ? !!m.burning : (m.t <= (m.w.burn || 6)),
      energyLost: !!(m.lost && V.len(m.vel) / soundSpd(m.pos[1]) <= (m.w.minMach || 0.75) * 1.15),
      needsGuide: !isMissed && ((m.w.seek === 'SARH' && (!m.w.twsLaunch || m.illum)) || (!m.pit && m.w.seek === 'ARH') || (m.loal && !m.seekOn)),
    });
  }

  const threats = [];
  const enemyShooterIds = new Set();
  for (const m of (W.missiles || [])) {
    if (!m.alive || !m.owner || m.owner.side !== 1) continue;
    if (m.tgt !== P && m.orig !== P) continue;
    const seduced = (m.orig === P && m.tgt !== P);
    const passed = (m.t > 1.2 && V.dist(m.pos, P.pos) < 1600 && rangeRate(m.pos, m.vel, P.pos, P.vel) > 35);
    const isMissed = !!(m.lost || seduced || passed);
    if (!isMissed) enemyShooterIds.add(m.owner.id);
    threats.push({
      id: m.id,
      name: wpnDisplayName(m.owner, m.type),
      seek: m.w.seek,
      pos: m.pos.slice(),
      d: V.dist(m.pos, P.pos),
      pit: !!m.pit,
      lost: isMissed,
      missReason: seduced ? 'DECOY' : m.lost ? 'LOST' : passed ? 'EVADED' : null,
      burning: m.burning != null ? !!m.burning : (m.t <= (m.w.burn || 6)),
      energyLost: !!(m.lost && V.len(m.vel) / soundSpd(m.pos[1]) <= (m.w.minMach || 0.75) * 1.15),
      radiating: !isMissed && !!m.radiating,
      ownerId: m.owner.id,
      ownerName: enemyDisplayName(m.owner),
      clock: relClockDir(P, m.pos),
      dAlt: m.pos[1] - alt,
    });
  }
  for (const s of (W.sams || [])) {
    if (!s.alive || (s.tgt !== P && s.orig !== P)) continue;
    const seduced = (s.orig === P && s.tgt !== P);
    const passed = (s.t > 1.2 && V.dist(s.pos, P.pos) < 1800 && rangeRate(s.pos, s.vel, P.pos, P.vel) > 35);
    const isMissed = !!(s.lost || seduced || passed);
    const sName = (s.w && s.w.name) || 'SAM';
    threats.push({
      id: s.id,
      name: sName,
      seek: 'SAM',
      pos: s.pos.slice(),
      d: V.dist(s.pos, P.pos),
      pit: true,
      lost: isMissed,
      missReason: seduced ? 'CHAFF' : s.lost ? 'LOST' : passed ? 'EVADED' : null,
      radiating: !isMissed && !!s.radiating,
      ownerId: s.site ? s.site.id : null,
      ownerName: (s.site && s.site.name) || '방공포대(SAM)',
      clock: relClockDir(P, s.pos),
      dAlt: s.pos[1] - alt,
    });
  }
  for (const am of (W.altMissiles || [])) {
    if (!am.alive) continue;
    const passed = (am.t > 1.0 && V.dist(am.pos, P.pos) < 1800 && rangeRate(am.pos, am.vel, P.pos, P.vel) > 35);
    const isMissed = !!(am.lost || passed);
    threats.push({
      id: am.id,
      name: '고도제한 요격미사일',
      seek: 'ALTSAM',
      pos: am.pos.slice(),
      d: V.dist(am.pos, P.pos),
      pit: true,
      lost: isMissed,
      missReason: am.lost ? 'MASKED' : passed ? 'EVADED' : null,
      radiating: !isMissed,
      ownerId: null,
      ownerName: '협곡 고도제한 요격망',
      clock: relClockDir(P, am.pos),
      dAlt: am.pos[1] - alt,
    });
  }

  const enemies = [];
  const R = P.radar || {};
  if (!bb.enemyLedger) bb.enemyLedger = {};

  for (const e of [...(W.escorts || []), ...(W.bombers || [])]) {
    if (!e || !e.alive || e.isAasPart || e.isSubPart) continue;
    const d = V.dist(e.pos, P.pos);
    const shotByP = playerTargetedIds.has(e.id) || !!(e.pDmg && (e.pDmg.gun > 0 || Object.keys(e.pDmg).length > 0));
    const shotAtP = enemyShooterIds.has(e.id);
    const lockedByP = (typeof isStt === 'function' && isStt(P, e.id)) || !!(R.tracks && R.tracks[e.id] && R.tracks[e.id].tws);
    const lockingP = !!(e.rad && (e.rad.state === 'STT' || e.rad.state === 'TWS'));
    if (!shotByP && !shotAtP && !lockedByP && !lockingP && d > 18000) continue;

    const eSpd = V.len(e.vel), eSpdKt = eSpd * 1.944, eAlt = e.pos[1];
    const eEnergy = eAlt + (eSpd * eSpd) / (2 * G0);
    const ef = e.f || (eSpd > 1 ? V.norm(e.vel) : [0, 0, 1]);
    const relToE = V.sub(e.pos, P.pos);
    const relToP = V.sub(P.pos, e.pos);
    const ataDeg = V.angle(P.f, relToE) * R2D;
    const aaDeg = V.angle(V.mul(ef, -1), relToP) * R2D;
    const headingCrossDot = V.dot(P.f, ef);
    const closureKt = -rangeRate(P.pos, P.vel, e.pos, e.vel) * 1.944;

    // [장기 교전 누적 원장(Enemy Ledger) 기록]
    // 10초 슬라이딩 윈도우 밖에서 일어난 수 분간의 머지 횟수, 원서클/투서클 체류 시간, 지형 차폐(LOS 차단) 시간, 회피한 적 미사일 수를 전 생애주기에 걸쳐 누적!
    const isActivelyEngaged = d <= 12500 || shotByP || shotAtP || lockedByP || lockingP;
    if (isActivelyEngaged) {
      let led = bb.enemyLedger[e.id];
      if (!led) {
        led = bb.enemyLedger[e.id] = {
          firstEngageT: W.t,
          lastEngageT: W.t,
          engagedTime: 0,
          wvrTime: 0,
          oneCircleTime: 0,
          twoCircleTime: 0,
          terrainMaskTime: 0,
          lowAltTime: 0,
          mergePassCount: 0,
          inMergeCooldown: 0,
          minDistEver: d,
          maxPlayerG: Math.abs(P.G),
          minPlayerSpdKt: spdKt,
          enemyMslIds: {},
          enemyMslsFiredCount: 0,
        };
      }
      const dtSample = force ? 0.05 : 0.2;
      led.lastEngageT = W.t;
      led.engagedTime += dtSample;
      if (d < led.minDistEver) led.minDistEver = d;
      if (Math.abs(P.G) > led.maxPlayerG) led.maxPlayerG = Math.abs(P.G);
      if (spdKt < led.minPlayerSpdKt) led.minPlayerSpdKt = spdKt;
      if (agl < 180 || P.inGroundEffect) led.lowAltTime += dtSample;
      if (d <= 11000 && !hasLOS(P.pos, e.pos)) led.terrainMaskTime += dtSample;

      if (d <= 5200) {
        led.wvrTime += dtSample;
        if (headingCrossDot < -0.10) led.oneCircleTime += dtSample;
        else if (headingCrossDot >= 0.10) led.twoCircleTime += dtSample;
      }
      if (led.inMergeCooldown > 0) led.inMergeCooldown = Math.max(0, led.inMergeCooldown - dtSample);
      if (d < 1900 && headingCrossDot < -0.35 && closureKt > 180 && led.inMergeCooldown <= 0) {
        led.mergePassCount++;
        led.inMergeCooldown = 6.0; // 한 번의 정면 교차(Merge)를 중복 카운트하지 않도록 6초 쿨다운
      }
      for (const th of threats) {
        if (th.ownerId === e.id && !led.enemyMslIds[th.id]) {
          led.enemyMslIds[th.id] = th.name;
          led.enemyMslsFiredCount++;
        }
      }
    }

    enemies.push({
      id: e.id,
      name: enemyDisplayName(e),
      code: e.code || (e.kind === 'bomber' ? 'BMB' : 'FTR'),
      ace: e.ace || null,
      isX40: !!e.isX40,
      isKhan: !!e.isKhan,
      kind: e.kind,
      pos: e.pos.slice(),
      vel: e.vel.slice(),
      f: ef.slice(),
      hp: e.hp,
      hpMax: e.hpMax || e.hp,
      spdKt: eSpdKt,
      alt: eAlt,
      dAlt: eAlt - alt,
      d,
      clock: relClockDir(P, e.pos),
      energy: eEnergy,
      dEnergy: eEnergy - pEnergy,
      ataDeg,
      aaDeg,
      headingCrossDot,
      closureKt,
      shotByPlayer: shotByP,
      shotAtPlayer: shotAtP,
      lockedByPlayer: lockedByP,
      lockingPlayer: lockingP,
    });
  }

  bb.samples.push({
    t: W.t,
    p: {
      pos: P.pos.slice(), vel: P.vel.slice(), f: P.f.slice(),
      spdKt, mach, alt, agl, vs: P.vel[1], pitchDeg, bankDeg,
      ab: !!P.ab, thr: P.thr, sb: P.sb || 0,
      flap: P.activeFlap || P.flapMode || 'UP',
      inGroundEffect: !!P.inGroundEffect,
      gunFiring: !!P.gunRecoilActive,
      gear: !!P.gear,
      G: P.G,
      aoaDeg: P.aoa * R2D, aStallDeg: effStallDeg, vsKt: vsp.vs,
      hp: P.hp, energy: pEnergy,
      storesLb: agNow.totalLb || 0, agRoll: agNow.roll || 1, agPitch: agNow.pitch || 1, hardStores: !!agNow.hardMode, ag2gLeft,
      aamLeft: ((P.st && P.st.aim9) || 0) + ((P.st && P.st.aim120) || 0) + ((P.st && P.st.aim7) || 0),
      cmReadyCnt, cmNextWait, cmStock: (P.st && P.st.cm) || 0,
      guiding,
    },
    ownMsls,
    threats,
    enemies,
  });

  while (bb.samples.length > 56 && W.t - bb.samples[0].t > 10.4) {
    bb.samples.shift();
  }
}

function stepBlackbox(W, dt) {
  if (!W || W.over || W.cutscene || !W.player || !W.player.alive) return;
  const bb = initBlackbox(W);
  bb.timer -= dt;
  if (bb.timer <= 0) {
    bb.timer = 0.2;
    recordBlackboxSample(W, false);
  }
}

function recordBlackboxKill(W, victim, src, wpnType) {
  const P = W && W.player;
  if (!P || !P.alive || !victim || victim.isAasPart || victim.isSubPart) return;
  if (victim.kind !== 'escort' && victim.kind !== 'bomber') return;

  recordBlackboxSample(W, true);
  const bb = initBlackbox(W);
  const samples = (bb.samples || []).slice();
  if (!samples.length) return;

  const tEnd = W.t;
  const tStart = samples[0].t;
  const lastS = samples[samples.length - 1];
  const matchup = compareBfmMatchup(P.ac, victim);
  const pm = matchup.pm, em = matchup.em;

  // 장기 교전 원장(Enemy Ledger) 조회
  const led = (bb.enemyLedger && bb.enemyLedger[victim.id]) || null;
  const totalFightSpan = led ? Math.max(tEnd - led.firstEngageT, led.engagedTime) : (tEnd - tStart);
  const isLongDuel = totalFightSpan >= 35 || (led && (led.wvrTime >= 18 || led.mergePassCount >= 2));
  const mergeCnt = led ? led.mergePassCount : 0;
  const oneCircleRatio = (led && led.wvrTime > 3) ? (led.oneCircleTime / Math.max(0.1, led.oneCircleTime + led.twoCircleTime)) : 0.5;
  const twoCircleRatio = (led && led.wvrTime > 3) ? (led.twoCircleTime / Math.max(0.1, led.oneCircleTime + led.twoCircleTime)) : 0.5;
  const terrainMaskSec = led ? led.terrainMaskTime : 0;
  const evadedMslCnt = led ? led.enemyMslsFiredCount : 0;

  // 격추된 적기(victim.id)의 직전 10초간 기하학 시계열 추출
  const vicSamples = [];
  let hadEnemyMslAtPlayer = evadedMslCnt > 0;
  const enemyMslNames = new Set(led && led.enemyMslIds ? Object.values(led.enemyMslIds) : []);
  let playerFiredMslAtVictim = false;
  let hadCloseMergePass = mergeCnt >= 1;

  for (const s of samples) {
    for (const th of s.threats) {
      if (th.ownerId === victim.id || tEnd - s.t <= 8.0) {
        hadEnemyMslAtPlayer = true;
        enemyMslNames.add(th.name);
      }
    }
    for (const om of s.ownMsls) {
      if (om.tgtId === victim.id) playerFiredMslAtVictim = true;
    }
    const ve = s.enemies.find((x) => x.id === victim.id);
    if (ve) {
      vicSamples.push({ t: s.t, p: s.p, e: ve });
      if (ve.d < 1600 && ve.headingCrossDot < -0.35) hadCloseMergePass = true;
    }
  }

  // 마지막 4초간의 평균 교전 거리, 기수 교차각(headingCrossDot), Aspect Angle(aaDeg), ATA(ataDeg), 고도차(dAlt) 계산
  const recentVic = vicSamples.filter((v) => tEnd - v.t <= 4.2);
  const poolVic = recentVic.length ? recentVic : vicSamples;
  let avgDot = 0, avgAa = 90, avgAta = 30, avgDist = V.dist(victim.pos, P.pos), avgDAlt = victim.pos[1] - P.pos[1], maxClosure = 0;
  let minDist = led ? Math.min(led.minDistEver, avgDist) : avgDist;
  if (poolVic.length) {
    avgDot = poolVic.reduce((acc, v) => acc + v.e.headingCrossDot, 0) / poolVic.length;
    avgAa = poolVic.reduce((acc, v) => acc + v.e.aaDeg, 0) / poolVic.length;
    avgAta = poolVic.reduce((acc, v) => acc + v.e.ataDeg, 0) / poolVic.length;
    avgDist = poolVic.reduce((acc, v) => acc + v.e.d, 0) / poolVic.length;
    avgDAlt = poolVic.reduce((acc, v) => acc + v.e.dAlt, 0) / poolVic.length;
    maxClosure = Math.max(...poolVic.map((v) => v.e.closureKt || 0));
    minDist = Math.min(minDist, ...vicSamples.map((v) => v.e.d));
  }

  // 직전 8초 동안 플레이어가 입은 피해(기총 맞다이 교환비 확인용)
  const recentDmgs = (bb.dmgEvents || []).filter((d) => tEnd - d.t <= 8.5);
  const dmgTaken = recentDmgs.reduce((acc, d) => acc + d.amt, 0);
  const tookGunDmg = recentDmgs.some((d) => /기총|GSh|M61|GAU|GIAT/i.test(String(d.src)));

  const isManeuverKill = /기동 격추|지형 충돌/.test(String(src));
  const isGunKill = wpnType === 'gun' || /기총|GAU-8|GSh|M61|GIAT/i.test(String(src));
  const isRailKill = /레일건|EML/i.test(String(src));
  const isIrKill = wpnType === 'aim9' || wpnType === 'aim9m' || wpnType === 'r60m' || wpnType === 'r73' || wpnType === 'r74' || wpnType === 'magic2' || wpnType === 'pl5e' || wpnType === 'pl10' || wpnType === 'iris_t' || wpnType === 'mica_ir' || wpnType === 'mica_ir_ng' || /\(IR\)/.test(String(src));
  const isBvrKill = !isGunKill && !isRailKill && !isManeuverKill && avgDist >= 11500;
  const winchesterGun = isGunKill && lastS.p.aamLeft === 0;
  const lowAltFight = lastS.p.agl < 110 || lastS.p.inGroundEffect || (led && led.lowAltTime >= 8);

  // 기하학 판별 (종말 4초 + 장기 교전 누적 비율 결합)
  const isHeadOnTerminal = (avgDot < -0.42 || (poolVic.length && poolVic[poolVic.length - 1].e.aaDeg >= 120)) && avgAta < 42 && (maxClosure > 240 || avgAa >= 115);
  // 진짜 초기 머지 즉결 헤드온: 장기 교전이 아니면서(35초 미만, 머지 1회 이내) 정면 교차 사격으로 끝낸 경우
  const isEarlyHeadOnJoust = (isGunKill || isRailKill) && isHeadOnTerminal && avgDist < 3400 && !isLongDuel;
  // 투서클(Two-Circle Rate Fight) 후미 점유: 종말 4초가 같은 방향 선회(avgDot >= -0.05)이거나, 장기 선회전 중 투서클 비중이 58% 이상이면서 후미(avgAa < 85°)를 잡은 경우
  const isTwoCircleWin = !isBvrKill && avgDist < 4800 && ((avgDot >= -0.05 && avgAa < 105) || (isLongDuel && twoCircleRatio >= 0.58 && avgAa < 95));
  // 원서클(One-Circle Radius Fight) 최소반경/교차 사격: 근접전(4.5km 이내)에서 기수 대 기수 반경 싸움으로 잡았거나 장기 기동전 끝에 교차 사격각(Aspect 110°+ 포함)을 꽂아 넣은 경우
  const isOneCircleWin = !isBvrKill && (isGunKill || isIrKill || isRailKill) && avgDist < 4500 && !isTwoCircleWin;

  // =========================================================================
  // [희소성 · 실제 달성 난이도 순서대로 배열된 10단계 전술 승리 판정 래더]
  //   위쪽(1순위)일수록 실제로 달성하기가 불가능에 가까운 기적적인 전술 성취이며,
  //   아래쪽(10순위)으로 갈수록 기체 체급이나 무장 성능이 뒷받침된 정석/우위 승리입니다.
  // =========================================================================
  let tacticTag = '표준 교전 격추';
  let tacticCol = '#7dff8a';
  let headline = '';
  const factors = [];
  let advice = '';
  // 기본 표적 가치 점수 (보스/네임드 에이스 +500, 일반 전투기 +100, 폭격기 +40) + 체급 열세 가점(-diff * 18)
  let priorityScore = (em.isBossOrAce ? 500 : victim.kind === 'escort' ? 100 : 40) + Math.round(Math.max(-15, Math.min(25, -matchup.diff)) * 12);

  const isRearTurretKill = wpnType === 'rear_turret' || /후방 방어 터렛|GSh-23 후방/.test(String(src));

  // -------------------------------------------------------------------------
  // [특수 최상위 — Tu-22M3 후방 60° GSh-23 방어 터렛 요격 승리 (Tail-Gunner Defense Kill)]
  // 초음속 전략폭격기(Tu-22M3)의 후방 60도 GSh-23 방어 기총(자동 사수 또는 후방 시점 수동 조준)으로 추격 적기를 역격추!
  // -------------------------------------------------------------------------
  if (isRearTurretKill) {
    const tr = P.turret;
    const isManualTurret = /수동/.test(String(src)) || (victim.cred && victim.cred.mode === 'MANUAL') || (tr && tr.mode === 'MANUAL');
    const hitRatePct = (tr && tr.shotsFired > 0) ? Math.round((tr.shotsHit / tr.shotsFired) * 100) : 0;
    priorityScore += (em.isBossOrAce ? 430 : 355) + (isManualTurret ? 25 : 0);
    tacticTag = isManualTurret
      ? '전술적 기적 — Tu-22M3 후방 GSh-23 수동 사수 저격승'
      : '방어 터렛 요격 승 — Tu-22M3 후방 GSh-23 6시 화망 역격추';
    tacticCol = '#ffd24a';
    headline = `★ [${tacticTag}] 추격해 온 ${em.name}를 Tu-22M3 후방 60° GSh-23 방어 터렛으로 역격추!`;
    factors.push({
      tag: isManualTurret ? '후방 시점 수동 사수 조준 & 자동 수평 비행' : '후방 60° 자동 방어 화망 & 추격 벡터 포착',
      col: '#ffd24a',
      text: isManualTurret
        ? `기체를 자동 수평 비행으로 전환한 뒤 후방 터렛 시점(+키)에서 초당 85° 포신 회전과 탄도 리드선을 직접 맞춰 [${em.name}](거리 ${Math.round(avgDist)}m)를 정밀 저격했습니다.`
        : `내 6시 후방 사각(60°) 안으로 파고든 [${em.name}](거리 ${Math.round(avgDist)}m)의 추격 궤적을 포착해 GSh-23 23mm 방어 터렛의 정밀 리드 사격으로 요격했습니다.`
    });
    factors.push({
      tag: `GSh-23 방어 사격 효율 (잔탄 ${tr ? tr.ammo : 0}/600발 · 명중률 ${hitRatePct}%)`,
      col: '#7dff8a',
      text: `총 ${tr ? tr.shotsFired : 0}발 사격 중 ${tr ? tr.shotsHit : 0}발을 명중(명중률 ${hitRatePct}%)시키며 공대공 미사일이 없는 전략폭격기로 적 전투기를 완벽히 제압했습니다.`
    });
    advice = '적 전투기가 후미 1.8km 이내로 붙거나 직선으로 미사일 조준을 시도할 때 기체를 수평으로 안정시키면 후방 GSh-23 사수가 최고의 명중률을 발휘합니다. 교전 공백기에는 U키로 35초 조기 재장전을 활용해 600발 만재를 유지하십시오.';
  }
  // -------------------------------------------------------------------------
  // [1순위 — 최고 난도 / 사실상 불가능한 기적]
  // 공격기·폭격기·요격기(A-10C, Su-24M, Su-34, MiG-31BM, Tu-22M3)로
  // 상위 제공기·보스 에이스(X-40, Su-35S, F-22A, Su-57 등)를 상대의 안방인 '투서클(Two-Circle) 지속선회전'으로 후미를 물어 격추!
  // -------------------------------------------------------------------------
  else if (matchup.isMiracleUnderdog && isTwoCircleWin && !isManeuverKill) {
    priorityScore += 420;
    tacticTag = winchesterGun
      ? '전술적 기적 — 공격기·중량기 투서클 지속선회 & 기총 후미 역전승'
      : '전술적 기적 — 열세 기체 투서클(Two-Circle) 지속선회 후미 장악 승';
    tacticCol = '#ffd24a';
    headline = `★ [${tacticTag}] ${pm.name}(${pm.roleName})로 최상위 기체 ${em.name}를 지속선회(Rate)로 제압해 6시 후미 격추!`;
    factors.push({
      tag: `공중전 교리 파괴 (선회율 격차 ${matchup.rateDiff.toFixed(1)} 극복)`,
      col: '#ffd24a',
      text: `${pm.name}는 지속선회율(${pm.bfm.rateScore})과 추중비(${pm.bfm.energyScore})에서 ${em.name}(선회율 ${em.bfm.rateScore})에게 절대 열세입니다. 상대가 가장 강한 투서클 지속선회전에서 플랩(${lastS.p.flap})과 코너 속도(${Math.round(lastS.p.spdKt)}kt) 제어만으로 6시 후방(Aspect ${Math.round(avgAa)}°)을 물어 [${src}]로 격추한 기적적인 도그파이트입니다.`
    });
    advice = `${pm.name}로 상위 제공기의 주무대인 투서클 지속선회전을 이겨낸 최고 난도의 승리입니다. 플랩 수동 제어와 중량 무장 투기, 지면효과(초저공)를 결합한 조종 기량이 빛을 발했습니다.`;
  }

  // -------------------------------------------------------------------------
  // [2순위 — 초고난도 비대칭 도그파이트 역전극]
  // 공격기·폭격기·요격기(A-10C 등)로 상위 제공기·보스(Su-57, X-40, Su-35S 등)를
  // 원서클(One-Circle) 최소 반경 싸움 또는 장기 소모전 끝 기총/단거리 교차 사격으로 격추!
  // (예: 만재 A-10C로 3분간 원서클 + 협곡 지형 차폐 끝에 Su-57 GHOST 1을 GAU-8/A로 격추한 사례!)
  // -------------------------------------------------------------------------
  else if (matchup.isMiracleUnderdog && (isOneCircleWin || isHeadOnTerminal) && !isEarlyHeadOnJoust && !isManeuverKill) {
    priorityScore += 390;
    tacticTag = isLongDuel
      ? `전술적 이변 — ${Math.round(totalFightSpan)}초 장기 기동전 & 원서클 기총 역전승`
      : `전술적 이변 — 원서클(One-Circle) 최소 반경 역전승`;
    tacticCol = '#ffd24a';
    headline = isLongDuel
      ? `★ [전술적 이변 달성] ${pm.name}로 ${em.name} 상대 ${Math.round(totalFightSpan)}초 장기 원서클·지형 기동전 끝에 [${src}] 역전 격추!`
      : `★ [전술적 이변 달성] ${pm.name}로 상위 기체 ${em.name}를 원서클(One-Circle) 최소 반경 근접전으로 격추!`;

    factors.push({
      tag: `비대칭 상성 완벽 역전 (${pm.name} vs ${em.name})`,
      col: '#ffd24a',
      text: `${pm.name}(${pm.roleName})는 ${em.name} 상대로 고도·속도를 쓰는 에너지 파이팅이 통하지 않습니다. 대신 속도를 ${Math.round(led ? led.minPlayerSpdKt : lastS.p.spdKt)}~${Math.round(lastS.p.spdKt)}kt 저속 영역으로 끌어내리고 플랩(${lastS.p.flap})으로 원서클 최소 회전 반경을 강제해 상대의 추중비·스텔스 우위를 완전히 무력화했습니다.`
    });
    if (isHeadOnTerminal) {
      factors.push({
        tag: `장기 기동전 끝 교차 사선 포착 (Aspect ${Math.round(avgAa)}°)`,
        col: '#7dff8a',
        text: `초반 단순 맞다이가 아니라 ${Math.round(totalFightSpan)}초간의 집요한 반경 싸움(${mergeCnt}회 머지 교차)으로 적의 기동 에너지를 깎아낸 뒤, 적이 기수를 돌린 교차각(Aspect ${Math.round(avgAa)}°, 거리 ${Math.round(avgDist)}m)에 [${src}] 정밀 리드 사격을 꽂아 넣었습니다.`
      });
    } else {
      factors.push({
        tag: `원서클 최소 반경 점유 (최단 교차 ${Math.round(minDist)}m)`,
        col: '#7dff8a',
        text: `머지 교차 후 최대 ${(led ? led.maxPlayerG : Math.max(...samples.map((s) => Math.abs(s.p.G)))).toFixed(1)}G · 받음각 ${Math.max(...samples.map((s) => Math.abs(s.p.aoaDeg))).toFixed(0)}°(플랩 ${lastS.p.flap}) 기동으로 안쪽 반경을 파고들어 [${src}] 사격각을 잡아냈습니다.`
      });
    }
    advice = '열세 공격기로 최상위 제공기를 장기 원서클 반경 싸움과 지형 활용으로 말려 죽인 교과서적인 비대칭 마스터피스입니다.';
  }

  // -------------------------------------------------------------------------
  // [3순위 — 무탄약 기동 격추 (Maneuver Kill / CFIT 유도)]
  // 탄약 소모 없이 저공·협곡 기동전으로 적기 스스로 고도 여유를 잃고 지면에 충돌(CFIT)하게 만든 승리
  // -------------------------------------------------------------------------
  else if (isManeuverKill) {
    priorityScore += 360 + (matchup.isUnderdog ? 25 : 0);
    tacticTag = isLongDuel ? `장기 소모전 끝 기동 격추 (Maneuver Kill)` : `기동 격추 (Maneuver Kill)`;
    tacticCol = '#ffd24a';
    headline = `★ [기동 격추 달성] 탄약 소모 없이 ${isLongDuel ? Math.round(totalFightSpan) + '초간의 ' : ''}저공·지형 기동전으로 ${em.name}의 지면 충돌 유도!`;
    factors.push({
      tag: '공력 한계 압박 및 지형 충돌(CFIT) 유도',
      col: '#ffd24a',
      text: `적기(${em.name})와의 거리 ${(avgDist / 1000).toFixed(1)}km 근접 기동전에서 고도 ${Math.round(lastS.p.agl)}m 저공·지형 고저차 영역으로 적을 끝까지 몰아붙여, 적이 급기동 중 회복 고도(Pull-up Margin)를 상실하고 지면에 충돌하게 만들었습니다.`
    });
    advice = '기동 격추는 무장을 아끼고 탑승 기체와 모든 장착 무장의 마스터리를 동시에 +2 올려주는 최고 난도의 전술 성취입니다.';
  }

  // -------------------------------------------------------------------------
  // [4순위 — 중고급기(4~4.5세대: F-16V, F/A-18E 등)로 최상위 보스 에이스(Su-35S, F-22A, Su-57, X-40) 도그파이트 상성 극복 승리]
  // -------------------------------------------------------------------------
  else if (matchup.isTacticalUnderdog && (isTwoCircleWin || isOneCircleWin)) {
    const isOneC = isOneCircleWin;
    priorityScore += 330 + (winchesterGun ? 15 : 0);
    tacticTag = isOneC
      ? '상성 극복 — 원서클(One-Circle) 최소 반경 보스 제압'
      : '상성 극복 — 투서클(Two-Circle) 지속선회 보스 후미 장악';
    tacticCol = '#ffd24a';
    headline = `★ [${tacticTag}] ${pm.name}로 상위 체급 ${em.name}와의 근접 도그파이트 열세를 뒤집고 격추!`;
    factors.push({
      tag: `기체 스펙 열세 극복 (${pm.name} vs ${em.name})`,
      col: '#ffd24a',
      text: `${em.name}는 기동 한계와 추중비에서 ${pm.name}보다 상위 체급(BFM 격차 ${matchup.diff.toFixed(1)})이지만, ${isOneC ? '안쪽 회전 반경을 파고드는 원서클 고받음각 기동' : '코너 속도(' + Math.round(lastS.p.spdKt) + 'kt)와 전투 플랩(' + lastS.p.flap + ')을 유지한 지속선회'}으로 기체 성능 차이를 조종 기량으로 극복했습니다.`
    });
    factors.push({
      tag: isOneC ? `원서클 사격각 선점 (최단 ${Math.round(minDist)}m)` : `후미 6시 장악 (Aspect ${Math.round(avgAa)}°)`,
      col: '#7dff8a',
      text: `적기와의 거리 ${Math.round(avgDist)}m에서 Aspect ${Math.round(avgAa)}°의 유리한 사격 기하학을 완성하고 [${src}]로 결정타를 명중시켰습니다.`
    });
    advice = '상위 체급 보스 에이스를 상대로 정면 도그파이트를 이겨낸 훌륭한 기동전입니다. 전투 플랩(COMBAT/TAKEOFF)과 코너 속도 관리가 승부를 갈랐습니다.';
  }

  // -------------------------------------------------------------------------
  // [5순위 — 초기 머지 정면 헤드온 기총·레일건 맞다이 제압 (Early Merge Head-On Gun Joust)]
  // 장기 선회전으로 가기 전, 초기 머지(첫 정면 교차)에서 화력과 맷집 교환비로 단숨에 승부를 끝낸 경우
  // -------------------------------------------------------------------------
  else if (isEarlyHeadOnJoust) {
    priorityScore += 300 + (matchup.isUnderdog ? 20 : 0);
    const mslEvadedBoth = hadEnemyMslAtPlayer && (playerFiredMslAtVictim || bb.cmEvents.length > 0);
    tacticTag = mslEvadedBoth ? '초기 머지 미사일 회피 후 정면 기총 맞다이 승' : '초기 머지 정면 헤드온 화력 압도 (Head-On Gun Joust)';
    tacticCol = '#ffd24a';
    const gunName = (P.ac && P.ac.gunName) || '기관포';
    const armorNote = pm.isAtk ? '공격기 티타늄 장갑(총탄·파편 피해 30% 경감)과 높은 기본 내구도, 그리고 ' : '기체 내구도 우위와 ';
    headline = `★ [${tacticTag}] ${pm.name}로 ${em.name} 상대 초기 머지 정면 사격전 화력·맷집 우위 제압!`;

    if (mslEvadedBoth) {
      factors.push({
        tag: '초기 머지 미사일 공방 무력화',
        col: '#5cf',
        text: `정면 머지(접근 속도 최고 ${Math.round(maxClosure)}kt) 구간에서 적의 미사일(${Array.from(enemyMslNames).join('·') || 'AAM'})을 회피하고 최소 사거리 안쪽의 초근접 기총 사거리(${Math.round(avgDist)}m)로 돌입했습니다.`
      });
    }
    factors.push({
      tag: tookGunDmg ? `정면 맞다이 화력 교환 우위 (피해 -${Math.round(dmgTaken)} 감수)` : '정면 헤드온 선제 사격 제압',
      col: '#ffd24a',
      text: tookGunDmg
        ? `선회전으로 말려드는 대신 초기 정면 맞사격을 택해 적 사격에 ${Math.round(dmgTaken)}의 피해를 입었으나, ${armorNote}[${gunName}]의 압도적인 초당 화력 교환비로 적기를 먼저 분쇄했습니다.`
        : `불리한 장기 선회전에 말려들기 전, 초기 정면 교차각(Aspect ${Math.round(avgAa)}°)에서 [${gunName}]의 정밀한 리드 사격을 꽂아 넣어 무피해로 정면 제압했습니다.`
    });
    advice = '정면 헤드온 기총전 승리 후에는 적 잔해와의 공중 충돌을 피하기 위해 사격 직후 배럴 롤(Barrel Roll)로 축선을 비껴 이탈하십시오.';
  }

  // -------------------------------------------------------------------------
  // [6순위 — 동급 최정상 에이스 간 정면 도그파이트 결전승 (Peer-to-Peer Apex WVR Duel)]
  // 예: F-22A, Su-57, Su-35S 등 5세대/정상급 제공기로 X-40, Su-57, F-22A 등 동급 보스 에이스와 WVR 도그파이트를 벌여 승리
  // -------------------------------------------------------------------------
  else if (matchup.isPeerApex && (isTwoCircleWin || isOneCircleWin || !isBvrKill)) {
    priorityScore += 270;
    const isOneC = isOneCircleWin;
    tacticTag = isOneC
      ? '최정상 에이스 결전 — 원서클(One-Circle) 고받음각 제압'
      : '최정상 에이스 결전 — 투서클(Two-Circle) 에너지·후미 제압';
    tacticCol = '#7dff8a';
    headline = `★ [${tacticTag}] 동급 최강 ${pm.name} vs ${em.name} 맞대결에서 ${isOneC ? '안쪽 선회 반경' : '6시 후미와 에너지 우위'}를 장악해 격추!`;
    factors.push({
      tag: `동급 최정상 제공기 맞대결 (${pm.name} vs ${em.name})`,
      col: '#7dff8a',
      text: `하늘의 최강자를 가리는 피어 투 피어(Peer-to-Peer) 근접전에서 최고 ${(led ? led.maxPlayerG : Math.max(...samples.map((s) => Math.abs(s.p.G)))).toFixed(1)}G 기동과 속도 ${Math.round(lastS.p.spdKt)}kt(플랩 ${lastS.p.flap}) 제어로 상대의 초고기동 회피를 제압하고 [${src}]를 꽂아 넣었습니다.`
    });
    advice = '동급 최정상 에이스 간의 근접전에서는 한 번의 오버슈트나 에너지 고갈이 곧 패배로 직결됩니다. TVC/플랩과 애프터버너 점화 타이밍을 정교하게 배분하셨습니다.';
  }

  // -------------------------------------------------------------------------
  // [7순위 — 표준 동급 기체 간 원서클 / 투서클 근접 도그파이트 승리]
  // -------------------------------------------------------------------------
  else if (!matchup.isOverpowerPlayer && (isOneCircleWin || isTwoCircleWin)) {
    const isOneC = isOneCircleWin;
    priorityScore += isOneC ? 230 : 215;
    tacticTag = isOneC
      ? '원서클(One-Circle) 최소 반경 근접전 승리'
      : (winchesterGun ? '미사일 소진(Winchester) 후미 기총 결전승' : '투서클(Two-Circle) 지속 선회율 & 후미 장악 승');
    tacticCol = '#7dff8a';
    headline = isOneC
      ? `★ [원서클 최소반경 승리] 머지 교차 직후 안쪽 선회 반경을 파고들어 ${em.name} 근접 격추!`
      : `★ [${tacticTag}] 코너 속도와 에너지를 유지하며 ${em.name}의 6시 후미를 점유해 격추!`;
    factors.push({
      tag: isOneC ? `원서클 반경 점유 (교차 거리 ${Math.round(minDist)}m)` : `지속 선회(Rate) 후미 점유 (Aspect ${Math.round(avgAa)}°)`,
      col: '#7dff8a',
      text: isOneC
        ? `머지 교차 후 최대 ${Math.max(...samples.map((s) => Math.abs(s.p.G))).toFixed(1)}G · 받음각 ${Math.max(...samples.map((s) => Math.abs(s.p.aoaDeg))).toFixed(0)}°(플랩 ${lastS.p.flap}) 기동으로 회전 반경을 압축하여 [${src}] 사격각을 정확히 포착했습니다.`
        : `적기(${em.name})와 같은 방향 선회 원에서 속도 ${Math.round(lastS.p.spdKt)}kt(플랩 ${lastS.p.flap})를 유지하며 선회율 우위로 적의 후방(Aspect ${Math.round(avgAa)}°, 거리 ${Math.round(avgDist)}m)을 완벽히 물고 [${src}]로 마무리했습니다.`
    });
    advice = isOneC
      ? '원서클(One-Circle) 교전에서는 이륙/전투 플랩과 에어브레이크로 코너 속도 이하의 최소 회전 반경을 만드는 것이 승패를 가릅니다.'
      : '지속 선회전(Two-Circle)에서는 스틱을 끝까지 당겨 속도를 깎아먹기보다 기체별 코너 속도(330~420kt)를 유지하는 것이 가장 빠른 선회 각속도를 냅니다.';
  }

  // -------------------------------------------------------------------------
  // [8순위 — 초음속 운동에너지(Supersonic KE) 장거리 BVR 저격 승리]
  // -------------------------------------------------------------------------
  else if (!matchup.isOverpowerPlayer && samples.some((s) => s.p.mach > 1.05 && s.ownMsls.some((m) => m.tgtId === victim.id && m.keBonus))) {
    priorityScore += 190;
    tacticTag = '초음속 운동에너지(Supersonic KE) 장거리 저격';
    tacticCol = '#5cf';
    headline = `★ [초음속 운동에너지 저격] 마하 ${Math.max(...samples.map((s) => s.p.mach)).toFixed(2)} 초음속 비행 중 발사 보너스로 ${em.name} 장거리 격추!`;
    factors.push({
      tag: '초음속 발사 운동에너지 보너스',
      col: '#5cf',
      text: `모기의 초음속 속도를 미사일 초기 운동에너지로 전환하여, 거리 ${(avgDist / 1000).toFixed(1)}km 밖의 [${em.name}]에게 회피 불능의 고속 타격을 가했습니다.`
    });
    advice = '장거리 BVR 사격 후에는 적의 반격 미사일에 대비해 즉시 레이더 짐벌 한계(±50°)로 기수를 비트는 크랭크(Crank) 기동으로 접근 속도를 늦추십시오.';
  }

  // -------------------------------------------------------------------------
  // [9순위 — 스텔스 무피탐 선제 암살 (First-Look, First-Kill) 또는 일반 BVR 유도 타격]
  // -------------------------------------------------------------------------
  else if (!matchup.isOverpowerPlayer) {
    const stealthAmbush = isStealthAc(P) && !vicSamples.some((v) => v.e.lockingPlayer);
    if (stealthAmbush) {
      priorityScore += 175;
      tacticTag = '스텔스 무피탐 선제 암살 (First-Look Kill)';
      tacticCol = '#7dff8a';
      headline = `★ [스텔스 선제 암살] ${em.name}의 레이더 피탐 거리 바깥에서 일방적인 선제 타격으로 격추!`;
      factors.push({
        tag: '스텔스 피탐 억제 및 일격',
        col: '#7dff8a',
        text: `적이 내 기체를 레이더로 락온조차 하지 못한 상태에서 거리 ${(avgDist / 1000).toFixed(1)}km에서 [${src}]로 완벽한 암살을 달성했습니다.`
      });
    } else {
      priorityScore += 145;
      tacticTag = avgDAlt < -350 ? '고고도 에너지 우위 일격이탈 (Boom & Zoom)' : '중·장거리 BVR 유도 타격 승';
      tacticCol = '#8de4ff';
      headline = `★ [${tacticTag}] 거리 ${(avgDist / 1000).toFixed(1)}km에서 ${em.name} 정밀 타격 격추!`;
      factors.push({
        tag: avgDAlt < -350 ? `상공 고도 우위 (+${Math.round(-avgDAlt)}m)` : '유효 사거리 및 유도 관리',
        col: '#8de4ff',
        text: `적기 대비 ${avgDAlt < -200 ? '상공 +' + Math.round(-avgDAlt) + 'm 고도 우위에서 ' : ''}속도 ${Math.round(lastS.p.spdKt)}kt를 유지하며 [${src}]를 명중시켰습니다.`
      });
    }
    advice = '장거리 BVR 사격 후에는 적의 반격 미사일에 대비해 즉시 레이더 짐벌 한계(±50°)로 기수를 비트는 크랭크(Crank) 기동으로 접근 속도를 늦추십시오.';
  }

  // -------------------------------------------------------------------------
  // [10순위 — 가장 낮은 희소성 / 차세대 실험기(CFA-44, X-40, PW-Mk.I) 체급·특수무장 압도 승리]
  // 예: CFA-44(ADMM/EML), X-40, PW-Mk.I(BML-U/AOA 리미터)로 하위 체급 기체(F-22A, Su-35S, 일반기 등)를 압도한 경우
  // -------------------------------------------------------------------------
  else {
    priorityScore += 115;
    tacticTag = `차세대 실험기(${pm.name}) 체급·화력 압도 승`;
    tacticCol = '#8de4ff';
    headline = `★ [${tacticTag}] 초고기동 실험기 ${pm.name}의 압도적인 기체 스펙과 [${src}] 화력으로 ${em.name} 제압!`;
    factors.push({
      tag: `실험기 체급 및 무장 우위 (${pm.name} vs ${em.name})`,
      col: '#8de4ff',
      text: `${pm.name}(${pm.roleName})의 우월한 기동성과 특수 무장([${src}])을 앞세워 거리 ${(avgDist / 1000).toFixed(1)}km에서 ${em.name}를 안정적으로 제압했습니다.`
    });
    advice = '실험기의 강력한 화력과 기동 한계는 다수기 난전에서 진가를 발휘합니다. 더 높은 난도의 전술 성취를 원한다면 4세대 전투기나 공격기로 보스 에이스 격추에 도전해 보십시오.';
  }

  // =========================================================================
  // [보조 전술 디테일 카드 자동 추가: ① 장기전 & 지형 차폐 / ② 무장 경량화 투기 / ③ 초저공 지면효과]
  // =========================================================================
  // ① 35초 이상 진행된 장기 소모전(Long-Term Attrition & Terrain Masking) 누적 데이터 카드
  if (isLongDuel) {
    priorityScore += Math.min(45, Math.round(totalFightSpan / 4));
    const maskNote = terrainMaskSec >= 3.0 ? ` · 산악·협곡 지형 차폐(LOS 차단) ${terrainMaskSec.toFixed(0)}초 활용` : '';
    const evadeNote = evadedMslCnt > 0 ? ` · 적 미사일 ${evadedMslCnt}발 무력화` : '';
    const turnNote = (led && led.wvrTime > 5)
      ? ` (원서클 ${Math.round(oneCircleRatio * 100)}% : 투서클 ${Math.round(twoCircleRatio * 100)}%)`
      : '';
    factors.push({
      tag: mergeCnt > 0
        ? `장기 기동 소모전 완승 (${Math.round(totalFightSpan)}초 교전 · 머지 ${mergeCnt}회)`
        : `장기 원거리 대치·포지셔닝 완승 (${Math.round(totalFightSpan)}초 교전 · 머지 0회)`,
      col: '#5cf',
      text: mergeCnt > 0
        ? `단기 결전이 아닌 총 ${Math.round(totalFightSpan)}초에 걸친 장기 기동전${turnNote} 동안 ${mergeCnt}회의 근접 교차(Merge)${evadeNote}${maskNote}를 버텨내며 적의 에너지와 탄약을 완전히 소진시켰습니다.`
        : `총 ${Math.round(totalFightSpan)}초에 걸친 교전 동안 단 한 번의 근접 교차(Merge)도 허용하지 않고 거리를 통제${evadeNote}${maskNote}하며 원거리 우위를 끝까지 지켜냈습니다.`
    });
  }

  // ② 전술적 무장 경량화 투기 (10초 윈도우 내 투기 OR 출격 초반에 미리 털어내고 장기전을 치른 경우 모두 포착!)
  const firstP = samples[0].p;
  const winDroppedAg2g = (firstP.ag2gLeft || 0) - (lastS.p.ag2gLeft || 0);
  const winShedLb = (firstP.storesLb || 0) - (lastS.p.storesLb || 0);
  const initShedLb = (bb.sortieInit && bb.sortieInit.maxDroppedLb) || 0;
  const initDroppedAg2g = (bb.sortieInit && bb.sortieInit.droppedAg2g) || 0;

  if ((winDroppedAg2g > 0 && winShedLb >= 350) || (initDroppedAg2g > 0 && initShedLb >= 350)) {
    const shedLb = Math.max(winShedLb, initShedLb);
    const droppedCnt = Math.max(winDroppedAg2g, initDroppedAg2g);
    const rollBefore = Math.round(((winShedLb >= 350 ? firstP.agRoll : (bb.sortieInit && bb.sortieInit.agRoll)) || 1) * 100);
    const rollAfter = Math.round((lastS.p.agRoll || (bb.sortieInit && bb.sortieInit.bestRollAfter) || 1) * 100);
    priorityScore += 45;
    if (W.guidedMissile && W.guidedMissile.alive) W.guidedMissile = null;
    factors.push({
      tag: `전술적 무장 투기(Jettison) 경량화 (-${Math.round(shedLb).toLocaleString()}lb)`,
      col: '#5cf',
      text: `공중전 중 불필요한 중량 공대지 무장(${droppedCnt}발, -${Math.round(shedLb).toLocaleString()}lb)을 과감히 투기하여, 기체 롤·피치 기동성을 ${rollBefore}% → ${rollAfter}%로 즉시 끌어올리고 유도·기생항력을 줄여 도그파이트 승기를 잡았습니다.`
    });
  } else if (lowAltFight && factors.length < 3) {
    factors.push({
      tag: lastS.p.inGroundEffect ? '초저공 지면효과(G-EFF) 활용' : '초저공 지형 밀착 기동',
      col: '#5cf',
      text: `지면고도(AGL) ${Math.round(lastS.p.agl)}m 초저공 영역에서 유도항력 감소와 지형 클러터를 활용해 선회 에너지를 보존했습니다.`
    });
  }

  // 해당 10초 윈도우의 트랙 데이터 패키징 (승리 AAR 리플레이 스코프용)
  const enemyMap = new Map();
  const ownMslMap = new Map();
  const threatMap = new Map();

  for (const s of samples) {
    for (const th of s.threats) {
      if (!threatMap.has(th.id)) {
        threatMap.set(th.id, { id: th.id, name: th.name, seek: th.seek, ownerId: th.ownerId, ownerName: th.ownerName, isFatal: false, missedAt: null, missReason: null, clock: th.clock, dAlt: th.dAlt, pts: [] });
      }
      const tm = threatMap.get(th.id);
      if (th.lost && tm.missedAt == null) { tm.missedAt = s.t; tm.missReason = th.missReason || 'LOST'; }
      tm.pts.push({ t: s.t, x: th.pos[0], y: th.pos[1], z: th.pos[2], burning: !!th.burning, energyLost: !!th.energyLost, lost: !!th.lost || tm.missedAt != null });
    }
    for (const om of s.ownMsls) {
      if (!ownMslMap.has(om.id)) {
        ownMslMap.set(om.id, { id: om.id, name: om.name, seek: om.seek, tgtId: om.tgtId, tgtName: om.tgtName, needsGuide: om.needsGuide, missedAt: null, missReason: null, pts: [] });
      }
      const oEntry = ownMslMap.get(om.id);
      if (om.lost && oEntry.missedAt == null) { oEntry.missedAt = s.t; oEntry.missReason = om.missReason || 'LOST'; }
      oEntry.pts.push({ t: s.t, x: om.pos[0], y: om.pos[1], z: om.pos[2], burning: !!om.burning, energyLost: !!om.energyLost, lost: !!om.lost || oEntry.missedAt != null });
    }
    for (const e of s.enemies) {
      if (!enemyMap.has(e.id)) {
        enemyMap.set(e.id, {
          id: e.id, name: e.name, code: e.code, kind: e.kind,
          shotByPlayer: e.id === victim.id || e.shotByPlayer,
          shotAtPlayer: e.shotAtPlayer, lockedByPlayer: e.lockedByPlayer, lockingPlayer: e.lockingPlayer,
          isKiller: e.id === victim.id,
          dAltSum: 0, dEnergySum: 0, cnt: 0,
          finalDAlt: e.dAlt, finalSpdKt: e.spdKt, finalDEnergy: e.dEnergy, finalClock: e.clock, finalDist: e.d,
          pts: []
        });
      }
      const emEntry = enemyMap.get(e.id);
      emEntry.dAltSum += e.dAlt; emEntry.dEnergySum += e.dEnergy; emEntry.cnt++;
      emEntry.finalDAlt = e.dAlt; emEntry.finalSpdKt = e.spdKt; emEntry.finalDEnergy = e.dEnergy; emEntry.finalClock = e.clock; emEntry.finalDist = e.d;
      emEntry.pts.push({
        t: s.t, x: e.pos[0], y: e.pos[1], z: e.pos[2],
        spdKt: e.spdKt, alt: e.alt, dAlt: e.dAlt,
        energy: e.energy, dEnergy: e.dEnergy, d: e.d,
        ataDeg: e.ataDeg, aaDeg: e.aaDeg,
        lockingPlayer: !!e.lockingPlayer, lockedByPlayer: !!e.lockedByPlayer,
      });
    }
  }

  const engagedList = Array.from(enemyMap.values()).map((eItem) => {
    const aAlt = eItem.cnt ? eItem.dAltSum / eItem.cnt : eItem.finalDAlt;
    const aEn = eItem.cnt ? eItem.dEnergySum / eItem.cnt : eItem.finalDEnergy;
    const isMainVictim = eItem.id === victim.id;
    const role = isMainVictim ? `★ 격추 표적 [${tacticTag}]` : (eItem.shotAtPlayer ? '주변 위협 적기' : '주변 교전기');
    const roleCol = isMainVictim ? tacticCol : '#8de4ff';
    const altTag = aAlt > 220 ? `▲ 적 상공 +${Math.round(aAlt)}m` : aAlt < -220 ? `▼ 적 하방 ${Math.round(aAlt)}m (내 고도 우위)` : `━ 동고도 (${aAlt >= 0 ? '+' : ''}${Math.round(aAlt)}m)`;
    const energyVerdict = aEn > 450 ? 'ENEMY_HIGH' : aEn < -450 ? 'PLAYER_HIGH' : 'EVEN';
    const energyTag = energyVerdict === 'ENEMY_HIGH'
      ? `적 에너지 우위 극복 (적 ${Math.round(eItem.finalSpdKt)}kt vs 나 ${Math.round(lastS.p.spdKt)}kt)`
      : energyVerdict === 'PLAYER_HIGH'
        ? `내 에너지 우위 유지 (나 ${Math.round(lastS.p.spdKt)}kt vs 적 ${Math.round(eItem.finalSpdKt)}kt)`
        : `에너지 대등 교전 (나 ${Math.round(lastS.p.spdKt)}kt vs 적 ${Math.round(eItem.finalSpdKt)}kt)`;
    return Object.assign(eItem, { avgDAlt: aAlt, avgDEnergy: aEn, role, roleCol, altTag, energyVerdict, energyTag });
  }).sort((a, b) => (b.id === victim.id ? 1 : 0) - (a.id === victim.id ? 1 : 0));

  bb.killHighlights.push({
    t: W.t,
    priorityScore,
    victimName: em.name,
    isBossOrAce: em.isBossOrAce,
    tacticTag,
    tacticCol,
    headline,
    factors,
    advice,
    tStart,
    tEnd,
    duration: Math.max(0.5, tEnd - tStart),
    engagedList: engagedList.slice(0, 3),
    playerTrack: samples.map((s) => ({
      t: s.t, x: s.p.pos[0], y: s.p.pos[1], z: s.p.pos[2],
      spdKt: s.p.spdKt, mach: s.p.mach, alt: s.p.alt, ab: s.p.ab, G: s.p.G,
      aoaDeg: s.p.aoaDeg, aStallDeg: s.p.aStallDeg, energy: s.p.energy,
      guiding: s.p.guiding ? s.p.guiding.wpnName : null,
    })),
    ownMslTracks: Array.from(ownMslMap.values()),
    threatTracks: Array.from(threatMap.values()),
    cmPts: bb.cmEvents.map((c) => ({ t: c.t, x: c.pos[0], y: c.pos[1], z: c.pos[2] })),
  });
}

function buildVictoryBlackboxAar(W) {
  if (!W || W.aar) return;
  recordBlackboxSample(W, true);
  const bb = initBlackbox(W);
  const P = W.player;
  const pm = getAircraftRoleMeta(P && P.ac);
  const st = W.stats || {};
  const sf = st.shotsFired || { aam: 0, agm: 0, ashm: 0, kh47: 0, bomb: 0 };
  const ht = st.hits || { aam: 0, agm: 0, ashm: 0, kh47: 0, bomb: 0 };
  const hpPct = P ? Math.round((Math.max(0, P.hp) / Math.max(1, P.ac.hp)) * 100) : 100;
  const fuelPct = P ? Math.round((Math.max(0, P.fuel) / Math.max(1, P.ac.fuelLb)) * 100) : 100;

  // 가장 희소성·난이도 점수가 높은(1순위 기적의 투서클 역전승 ~ 10순위 실험기 체급 압도 순) 하이라이트 선택
  const highlights = (bb.killHighlights || []).slice().sort((a, b) => b.priorityScore - a.priorityScore);
  const best = highlights[0] || null;

  if (best) {
    // 만약 하이라이트 팩터가 이미 3개(예: 비대칭 상성 역전 + 장기 소모전/지형차폐 + 무장 경량화 투기)로 꽉 차 있다면 그 3개를 모두 보존!
    const factors = best.factors.slice(0, 3);
    if (factors.length < 3) {
      if (highlights.length > 1) {
        const otherTags = highlights.slice(1, 4).map((h) => `${h.victimName}(${h.tacticTag})`).join(' · ');
        factors.push({
          tag: `출격 교전 종합 (${highlights.length}기 공중전 분석)`,
          col: '#8de4ff',
          text: `주요 격추 기록: ${otherTags}  |  귀환 시 기체 내구도 ${hpPct}% · 잔여 연료 ${fuelPct}%`
        });
      } else {
        const effNote = hpPct < 45
          ? `승리했으나 교전 중 내구도가 ${hpPct}%까지 손실되었습니다. 사격 후 이탈 각도를 더 빠르게 확보하면 피탄을 줄일 수 있습니다.`
          : fuelPct < 20
            ? `내구도(${hpPct}%)를 잘 보존했으나 애프터버너 과다 사용으로 잔여 연료가 ${fuelPct}%뿐입니다. 순항 구간에서는 MIL 파워(Z키 AB 해제)를 활용하십시오.`
            : `기체 내구도 ${hpPct}%, 잔여 연료 ${fuelPct}%로 손실을 최소화하며 교과서적인 출격을 완수했습니다.`;
        factors.push({
          tag: '출격 생존성 & 에너지 효율 평가',
          col: hpPct < 45 ? '#ffaa44' : '#7dff8a',
          text: effNote
        });
      }
    }

    W.aar = {
      isVictory: true,
      tStart: best.tStart,
      tEnd: best.tEnd,
      duration: best.duration,
      headline: best.headline,
      factors: factors.slice(0, 3),
      advice: best.advice,
      engagedList: best.engagedList,
      playerTrack: best.playerTrack,
      ownMslTracks: best.ownMslTracks,
      threatTracks: best.threatTracks,
      cmPts: best.cmPts,
      viewTab: 'AAR',
    };
    return;
  }

  // 공중전 격추 없이 대지/대함/핵투하/도주 등으로 클리어한 경우 마지막 10초 블랙박스 기반 승리 리포트 생성
  const samples = bb.samples || [];
  const tEnd = W.t;
  const tStart = samples.length ? samples[0].t : Math.max(0, tEnd - 10);
  const totalShots = sf.aam + sf.agm + sf.ashm + sf.kh47 + sf.bomb;
  const totalHits = ht.aam + ht.agm + ht.ashm + ht.kh47 + ht.bomb;
  const hitRate = totalShots > 0 ? Math.round((totalHits / totalShots) * 100) : 100;

  W.aar = {
    isVictory: true,
    tStart,
    tEnd,
    duration: Math.max(0.5, tEnd - tStart),
    headline: `★ [작전 완수 전술 리포트] ${pm.name}(${pm.roleName})로 ${typeof getMissionShortCode === 'function' ? getMissionShortCode(W.mission) : '미션 ' + W.mission} 목표 달성! (내구도 ${hpPct}% · 명중률 ${hitRate}%)`,
    factors: [
      {
        tag: '임무 목표 달성 및 생존성',
        col: '#7dff8a',
        text: `총 ${W.kills}기 격파(누적 피해 ${Math.round(st.damageDealt || 0)}) 및 기체 내구도 ${hpPct}% 상태로 작전을 성공적으로 완수했습니다.`
      },
      {
        tag: '무장 투사 및 연료 관리 효율',
        col: '#5cf',
        text: `전체 무장 명중률 ${hitRate}% (${totalHits}/${totalShots}발 명중), 잔여 연료 ${fuelPct}% (${P ? Math.round(P.fuel) : 0} lb)를 기록했습니다.`
      }
    ],
    advice: hpPct < 50
      ? '방공망 돌파 시 지형 차폐나 초저공 비행(AGL 85m 이하), 그리고 스탠드오프 유도무장 사거리를 최대한 활용하면 피탄율을 더욱 낮출 수 있습니다.'
      : '기체 특성에 맞춘 안정적인 고도·속도 관리로 임무를 완벽히 수행했습니다.',
    engagedList: [],
    playerTrack: samples.map((s) => ({
      t: s.t, x: s.p.pos[0], y: s.p.pos[1], z: s.p.pos[2],
      spdKt: s.p.spdKt, mach: s.p.mach, alt: s.p.alt, ab: s.p.ab, G: s.p.G,
      aoaDeg: s.p.aoaDeg, aStallDeg: s.p.aStallDeg, energy: s.p.energy,
      guiding: s.p.guiding ? s.p.guiding.wpnName : null,
    })),
    ownMslTracks: [],
    threatTracks: [],
    cmPts: bb.cmEvents.map((c) => ({ t: c.t, x: c.pos[0], y: c.pos[1], z: c.pos[2] })),
    viewTab: 'AAR',
  };
}

function buildBlackboxAar(W, deathCause) {
  recordBlackboxSample(W, true);
  const bb = initBlackbox(W);
  const samples = bb.samples || [];
  if (!samples.length) return;

  const P = W.player;
  const pm = getAircraftRoleMeta(P && P.ac);
  const tEnd = W.t;
  const tStart = samples[0].t;
  const lastS = samples[samples.length - 1];
  const lastDmg = bb.dmgEvents.length ? bb.dmgEvents[bb.dmgEvents.length - 1] : null;
  const hitMeta = (lastDmg && lastDmg.meta) || null;

  const isIrKill = (hitMeta && hitMeta.seek === 'IR') || /\(IR\)/.test(deathCause);
  const isArhKill = (hitMeta && hitMeta.seek === 'ARH') || /\(ARH\)/.test(deathCause);
  const isSarhKill = (hitMeta && hitMeta.seek === 'SARH') || /\(SARH/.test(deathCause);
  const isSamKill = /SAM|SM-2|ESSM|함대공|지대공/.test(deathCause) && !/고도제한/.test(deathCause);
  const isAltSamKill = /고도제한/.test(deathCause);
  const isRailOrTls = /레일건|RAILGUN|TLS|레이저/.test(deathCause);
  const isGunOrCiws = /기총|CIWS|AAG|대공포/.test(deathCause);
  const isOverG = /과G/.test(deathCause);
  const isCrash = /CRASH|충돌/.test(deathCause) && !isOverG;

  let hadRadarThreat10s = false, radarThreatNames = new Set();
  let hadIrThreat10s = false, irThreatNames = new Set();
  let abTime10s = 0, abAtImpact = lastS.p.ab;
  let guidingSamples = [], lastGuiding = null;
  let minSpdKt = lastS.p.spdKt, maxSpdKt = lastS.p.spdKt, maxG = 1;
  let starvedInLast3s = false;
  let stallSampleCntLast4s = 0, totalSamplesLast4s = 0;
  let maxSinkRateLast4s = 0, maxBankLast4s = 0, maxGInLast4s = 1;

  const enemyMap = new Map();
  const ownMslMap = new Map();
  const threatMap = new Map();

  for (const s of samples) {
    const dtEst = 0.2;
    if (s.p.ab) abTime10s += dtEst;
    if (s.p.spdKt < minSpdKt) minSpdKt = s.p.spdKt;
    if (s.p.spdKt > maxSpdKt) maxSpdKt = s.p.spdKt;
    if (Math.abs(s.p.G) > maxG) maxG = Math.abs(s.p.G);
    if (s.p.guiding && s.p.guiding.active) {
      guidingSamples.push({ t: s.t, g: s.p.guiding });
      if (tEnd - s.t <= 4.5) lastGuiding = s.p.guiding;
    }
    if (tEnd - s.t <= 3.0 && s.p.cmReadyCnt === 0 && s.p.cmNextWait > 1.0) {
      starvedInLast3s = true;
    }
    if (tEnd - s.t <= 4.2) {
      totalSamplesLast4s++;
      const isStallingNow = Math.abs(s.p.aoaDeg) >= (s.p.aStallDeg - 0.5) || s.p.spdKt <= (s.p.vsKt || 120) * 1.06;
      if (isStallingNow) stallSampleCntLast4s++;
      if (-s.p.vs > maxSinkRateLast4s) maxSinkRateLast4s = -s.p.vs;
      if (Math.abs(s.p.bankDeg || 0) > maxBankLast4s) maxBankLast4s = Math.abs(s.p.bankDeg || 0);
      if (Math.abs(s.p.G) > maxGInLast4s) maxGInLast4s = Math.abs(s.p.G);
    }

    for (const th of s.threats) {
      if (!th.lost) {
        if (th.seek === 'ARH' || th.seek === 'SARH' || th.seek === 'SAM' || th.seek === 'ALTSAM') {
          hadRadarThreat10s = true;
          radarThreatNames.add(th.name);
        } else if (th.seek === 'IR') {
          hadIrThreat10s = true;
          irThreatNames.add(th.name);
        }
      }
      if (!threatMap.has(th.id)) {
        threatMap.set(th.id, {
          id: th.id, name: th.name, seek: th.seek, ownerId: th.ownerId, ownerName: th.ownerName,
          isFatal: !!(hitMeta && hitMeta.mslId === th.id),
          missedAt: null, missReason: null,
          clock: th.clock, dAlt: th.dAlt, pts: []
        });
      }
      const tm = threatMap.get(th.id);
      tm.clock = th.clock; tm.dAlt = th.dAlt;
      if (hitMeta && hitMeta.mslId === th.id) { tm.isFatal = true; tm.missedAt = null; }
      else if (th.lost && tm.missedAt == null) { tm.missedAt = s.t; tm.missReason = th.missReason || 'LOST'; }
      tm.pts.push({ t: s.t, x: th.pos[0], y: th.pos[1], z: th.pos[2], burning: !!th.burning, energyLost: !!th.energyLost, lost: !tm.isFatal && (!!th.lost || tm.missedAt != null) });
    }

    for (const om of s.ownMsls) {
      if (!ownMslMap.has(om.id)) {
        ownMslMap.set(om.id, {
          id: om.id, name: om.name, seek: om.seek, tgtId: om.tgtId, tgtName: om.tgtName,
          needsGuide: om.needsGuide, missedAt: null, missReason: null, pts: []
        });
      }
      const oEntry = ownMslMap.get(om.id);
      if (om.needsGuide) oEntry.needsGuide = true;
      if (om.lost && oEntry.missedAt == null) { oEntry.missedAt = s.t; oEntry.missReason = om.missReason || 'LOST'; }
      oEntry.pts.push({ t: s.t, x: om.pos[0], y: om.pos[1], z: om.pos[2], burning: !!om.burning, energyLost: !!om.energyLost, lost: !!om.lost || oEntry.missedAt != null });
    }

    for (const e of s.enemies) {
      if (!enemyMap.has(e.id)) {
        enemyMap.set(e.id, {
          id: e.id, name: e.name, code: e.code, ace: e.ace, isX40: e.isX40, isKhan: e.isKhan, kind: e.kind,
          shotByPlayer: false, shotAtPlayer: false, lockedByPlayer: false, lockingPlayer: false,
          isKiller: !!(hitMeta && hitMeta.ownerId === e.id),
          wpnByPlayer: null, wpnAtPlayer: null,
          dAltSum: 0, dEnergySum: 0, dotSum: 0, aaSum: 0, cnt: 0,
          finalDAlt: e.dAlt, finalSpdKt: e.spdKt, finalDEnergy: e.dEnergy, finalClock: e.clock, finalDist: e.d,
          pts: []
        });
      }
      const em = enemyMap.get(e.id);
      if (e.shotByPlayer) em.shotByPlayer = true;
      if (e.shotAtPlayer) em.shotAtPlayer = true;
      if (e.lockedByPlayer) em.lockedByPlayer = true;
      if (e.lockingPlayer) em.lockingPlayer = true;
      if (hitMeta && hitMeta.ownerId === e.id) em.isKiller = true;
      em.dAltSum += e.dAlt;
      em.dEnergySum += e.dEnergy;
      em.dotSum += (e.headingCrossDot || 0);
      em.aaSum += (e.aaDeg || 90);
      em.cnt++;
      em.finalDAlt = e.dAlt;
      em.finalSpdKt = e.spdKt;
      em.finalDEnergy = e.dEnergy;
      em.finalClock = e.clock;
      em.finalDist = e.d;
      em.pts.push({
        t: s.t, x: e.pos[0], y: e.pos[1], z: e.pos[2],
        spdKt: e.spdKt, alt: e.alt, dAlt: e.dAlt,
        energy: e.energy, dEnergy: e.dEnergy, d: e.d,
        ataDeg: e.ataDeg, aaDeg: e.aaDeg,
        lockingPlayer: !!e.lockingPlayer, lockedByPlayer: !!e.lockedByPlayer,
      });
    }
  }

  for (const om of ownMslMap.values()) {
    if (om.tgtId && enemyMap.has(om.tgtId)) {
      const em = enemyMap.get(om.tgtId);
      em.shotByPlayer = true;
      em.wpnByPlayer = om.name;
    }
  }
  for (const tm of threatMap.values()) {
    if (tm.ownerId && enemyMap.has(tm.ownerId)) {
      const em = enemyMap.get(tm.ownerId);
      em.shotAtPlayer = true;
      em.wpnAtPlayer = tm.name;
      if (tm.isFatal) em.isKiller = true;
    }
  }

  let fatalThreat = Array.from(threatMap.values()).find((t) => t.isFatal);
  if (!fatalThreat && threatMap.size > 0) {
    const wantSeek = isIrKill ? 'IR' : isArhKill ? 'ARH' : isSarhKill ? 'SARH' : isSamKill ? 'SAM' : isAltSamKill ? 'ALTSAM' : null;
    const cands = Array.from(threatMap.values()).filter((t) => !wantSeek || t.seek === wantSeek);
    if (cands.length) {
      fatalThreat = cands[cands.length - 1];
      fatalThreat.isFatal = true;
    }
  }

  const engagedList = Array.from(enemyMap.values()).map((em) => {
    const avgDAlt = em.cnt ? em.dAltSum / em.cnt : em.finalDAlt;
    const avgDEnergy = em.cnt ? em.dEnergySum / em.cnt : em.finalDEnergy;
    const avgDot = em.cnt ? em.dotSum / em.cnt : 0;
    const avgAa = em.cnt ? em.aaSum / em.cnt : 90;
    let role = '근접 교전기';
    let roleCol = '#9cf';
    if (em.isKiller && (em.shotByPlayer || em.lockedByPlayer)) {
      role = '상호 교전 · 가해기 (내가 공격 중 반격당함)';
      roleCol = '#ff5a5a';
    } else if (em.isKiller) {
      role = '가해 적기 (나를 격추함)';
      roleCol = '#ff5a5a';
    } else if (em.shotByPlayer) {
      role = `내 공격 표적 (${em.wpnByPlayer || '미사일'} 발사)`;
      roleCol = '#5cf';
    } else if (em.shotAtPlayer) {
      role = `미사일 발사 적기 (${em.wpnAtPlayer || 'AAM'})`;
      roleCol = '#ffaa44';
    } else if (em.lockedByPlayer) {
      role = '내 레이더 락온 표적';
      roleCol = '#7dff8a';
    }
    const altTag = avgDAlt > 220 ? `▲ 상공 +${Math.round(avgDAlt)}m (고고도 우위)`
                 : avgDAlt < -220 ? `▼ 하방 ${Math.round(avgDAlt)}m (저고도)`
                 : `━ 동고도 (${avgDAlt >= 0 ? '+' : ''}${Math.round(avgDAlt)}m)`;
    const energyVerdict = avgDEnergy > 450 ? 'ENEMY_HIGH' : avgDEnergy < -450 ? 'PLAYER_HIGH' : 'EVEN';
    const energyTag = energyVerdict === 'ENEMY_HIGH'
      ? `적 에너지 우위 (+${(avgDEnergy / 1000).toFixed(1)}km 급 · 적 ${Math.round(em.finalSpdKt)}kt vs 나 ${Math.round(lastS.p.spdKt)}kt)`
      : energyVerdict === 'PLAYER_HIGH'
        ? `내 에너지 우위 (적 ${Math.round(em.finalSpdKt)}kt vs 나 ${Math.round(lastS.p.spdKt)}kt)`
        : `에너지 대등 (적 ${Math.round(em.finalSpdKt)}kt vs 나 ${Math.round(lastS.p.spdKt)}kt)`;

    return Object.assign(em, { avgDAlt, avgDEnergy, avgDot, avgAa, role, roleCol, altTag, energyVerdict, energyTag });
  }).sort((a, b) => {
    const score = (x) => (x.isKiller ? 100 : 0) + (x.shotByPlayer ? 50 : 0) + (x.shotAtPlayer ? 30 : 0) + (x.lockedByPlayer ? 15 : 0) - x.finalDist * 0.0005;
    return score(b) - score(a);
  });

  const primaryEnemy = engagedList.find((e) => e.isKiller) || engagedList[0] || null;
  const myTargetEnemy = engagedList.find((e) => e.shotByPlayer || e.lockedByPlayer) || null;
  const refEnemy = primaryEnemy || myTargetEnemy;

  const factors = [];
  let headline = '';
  let advice = '';

  // =========================================================================
  // [A] 지형/해수면 충돌(CRASH) 및 과G 파손의 5단계 정밀 물리 진단
  //     (기동전 도중 CFIT vs 양력 상실 실속 vs 저속 에너지 고갈 vs 고속 반경 초과 vs 착륙 불량)
  // =========================================================================
  if (isOverG) {
    headline = `[과G 공중 분해] FCS OFF 상태에서 기체 구조 한계(${P.ac.structG}G)를 넘는 ${maxG.toFixed(1)}G 하중 지속으로 기골 파손`;
    factors.push({
      tag: `구조 한계 초과 (${maxG.toFixed(1)}G > ${P.ac.structG}G)`,
      col: '#ff4a4a',
      text: `비행보조(FCS)를 해제한 상태에서 최대 ${maxG.toFixed(1)}G의 급기동을 지속하여 날개와 기골이 하중을 견디지 못하고 파손되었습니다.`
    });
    advice = '고속(450kt 이상)에서는 FCS를 끄고 조종간을 끝까지 당기면 순식간에 15G 이상이 걸립니다. FCS 해제 기동은 중·저속에서 순간 기수 지향이 필요할 때만 짧게 쓰고 즉시 V키로 다시 켜십시오.';
  } else if (isCrash) {
    const isLandingFailure = /기어|강하율|접지|착함|활주로/.test(deathCause) && !/외 지점/.test(deathCause);
    const stallRatio = totalSamplesLast4s > 0 ? (stallSampleCntLast4s / totalSamplesLast4s) : 0;
    const wasTrueStall = stallRatio >= 0.38 || (lastS.p.spdKt <= (lastS.p.vsKt || 120) * 1.08) || (Math.abs(lastS.p.aoaDeg) >= lastS.p.aStallDeg + 1.0 && lastS.p.spdKt < 210);
    const wasCombatManeuvering = !!(refEnemy && refEnemy.finalDist < 6500) || hadRadarThreat10s || hadIrThreat10s || maxGInLast4s >= 3.2 || lastS.p.gunFiring;
    const turnRadiusM = ( (lastS.p.spdKt / 1.944) ** 2 ) / (G0 * Math.sqrt(Math.max(1.2, maxGInLast4s * maxGInLast4s - 1)));

    if (isLandingFailure) {
      headline = `[착륙·착함 어프로치 실패] ${deathCause.replace(/^CRASH:\s*/, '')} (접지 속도 ${Math.round(lastS.p.spdKt)}kt · 강하율 ${maxSinkRateLast4s.toFixed(1)}m/s)`;
      factors.push({
        tag: '접지 파라미터 한계 초과',
        col: '#ffaa44',
        text: `접지 순간 속도 ${Math.round(lastS.p.spdKt)}kt(권장 Vref ${Math.round((lastS.p.vsKt || 120) * 1.35)}kt), 강하율 ${maxSinkRateLast4s.toFixed(1)}m/s, 플랩 [${lastS.p.flap}], 기어 [${lastS.p.gear ? 'DOWN' : 'UP'}] 상태에서 착륙 한계를 초과했습니다.`
      });
      advice = '착륙·착함 접근 시에는 300kt 이하에서 G키로 기어를 내리고 K키로 착륙 플랩(LANDING)을 펼쳐 실속 속도를 낮춘 뒤, 강하율을 10m/s 이내로 줄여 완만하게 접지하십시오.';
    } else if (wasTrueStall) {
      // [진짜 실속 추락]: 양력이 무너져 대책 없이 떨어진 케이스
      headline = `[양력 붕괴 실속 추락] 받음각 한계 초과(AoA ${lastS.p.aoaDeg.toFixed(0)}° / 실속각 ${lastS.p.aStallDeg.toFixed(0)}°) 및 속도 붕괴(${Math.round(lastS.p.spdKt)}kt)로 양력 상실 추락`;
      factors.push({
        tag: `공력 실속 (AoA ${lastS.p.aoaDeg.toFixed(0)}° · ${Math.round(lastS.p.spdKt)}kt)`,
        col: '#ff5a5a',
        text: `직전 4초간 기체 실속 속도(${Math.round(lastS.p.vsKt || 125)}kt) 부근까지 속도가 무너진 상태에서 조종간을 계속 당겨 받음각이 실속 한계(${lastS.p.aStallDeg.toFixed(0)}°)를 넘었고, 날개 양력이 붕괴해 침하율(${maxSinkRateLast4s.toFixed(0)}m/s)을 제어하지 못했습니다.`
      });
      if (refEnemy) {
        factors.push({
          tag: `교전 중 무리한 기수 당김 (${refEnemy.name})`,
          col: '#ffd24a',
          text: `[${refEnemy.name}]를 조준·추적하려고 저속에서 무리하게 피치를 당기다 유도항력이 폭증하며 에너지를 완전히 잃었습니다.`
        });
      }
      advice = '실속 경보(STALL)가 울릴 때 조종간을 더 당기면 양력이 오히려 더 떨어집니다. 즉시 조종간을 밀어(W키) 받음각을 줄이고, 애프터버너 점화 및 이륙/전투 플랩(K키)으로 양력을 회복하십시오.';
    } else if (wasCombatManeuvering) {
      // [교전 기동 중 CFIT]: 양력과 속도는 충분했으나 적과 기동전/회피전/공격 중 고도 여유나 뱅크각을 놓쳐 지면에 충돌한 케이스!
      const contextStr = (hadRadarThreat10s || hadIrThreat10s)
        ? `접근하는 적 미사일(${Array.from(radarThreatNames).concat(Array.from(irThreatNames)).join('·') || '미사일'})을 회피하기 위해 급기동하던 중`
        : refEnemy
          ? `적기 [${refEnemy.name}](거리 ${(refEnemy.finalDist / 1000).toFixed(1)}km)와 ${maxGInLast4s.toFixed(1)}G 근접 기동전을 벌이던 중`
          : `저고도 급기동(${maxGInLast4s.toFixed(1)}G) 및 사격 기동 중`;

      headline = `[교전 중 지형 충돌 (Combat CFIT)] 실속 없이 양력은 살아있었으나(${Math.round(lastS.p.spdKt)}kt), ${refEnemy ? refEnemy.name + '와 기동전' : '회피 기동'} 중 고도 여유 상실`;
      factors.push({
        tag: `비실속 조종 중 지형 충돌 (CFIT)`,
        col: '#ff9a3c',
        text: `충돌 시점 속도 ${Math.round(lastS.p.spdKt)}kt(실속속도 ${Math.round(lastS.p.vsKt || 125)}kt), 받음각 ${lastS.p.aoaDeg.toFixed(1)}°(실속한계 ${lastS.p.aStallDeg.toFixed(0)}°)로 날개 양력과 조종면 반응은 완전히 정상이었습니다. 실속 추락이 아니라 ${contextStr} 지면 회피 고도(Pull-up Margin)가 부족해 충돌했습니다.`
      });
      if (maxBankLast4s >= 55 || maxSinkRateLast4s >= 25) {
        factors.push({
          tag: `저고도 급강하·뱅크 손실 (강하율 ${maxSinkRateLast4s.toFixed(0)}m/s · 롤 ${Math.round(maxBankLast4s)}°)`,
          col: '#ffd24a',
          text: `기체가 옆으로 ${Math.round(maxBankLast4s)}° 기울어진(Bank) 상태에서 조종간을 당기면 양력 벡터가 지면 수직 방향이 아닌 옆으로 작용해(추정 선회반경 ${Math.round(turnRadiusM)}m) 고도가 회복되지 않고 지면으로 파고듭니다.`
        });
      }
      advice = '저고도 도그파이트나 미사일 회피 중 지면이 가까워지면(AGL 350m 이하), 먼저 롤(A/D키)로 날개를 수평(0°)으로 바로 세운 뒤 에어브레이크(B키)와 이륙 플랩(K키)을 써서 선회 반경을 줄이며 기수를 들어 올려야 합니다.';
    } else if (lastS.p.spdKt >= 410 && (W.mission === 6 || W.mission === 5.5 || terrainH(lastS.p.pos[0], lastS.p.pos[2]) > 80)) {
      headline = `[고속 선회 반경 초과 CFIT] 고속(${Math.round(lastS.p.spdKt)}kt) 비행으로 인해 최소 선회 반경(${Math.round(turnRadiusM)}m)이 산악·협곡 지형 폭을 초과해 충돌`;
      factors.push({
        tag: `과속에 의한 선회 반경 팽창 (${Math.round(turnRadiusM)}m)`,
        col: '#ff9a3c',
        text: `실속과는 반대로 속도가 너무 빨라(${Math.round(lastS.p.spdKt)}kt, 마하 ${lastS.p.mach.toFixed(2)}), ${maxGInLast4s.toFixed(1)}G로 당겨도 물리적 최소 회전 반경이 ${Math.round(turnRadiusM)}m에 달해 급격한 지형 굴곡을 돌아나가지 못했습니다.`
      });
      advice = '협곡이나 험준한 산악 계곡을 저공 돌파할 때는 속도를 320~380kt 이하로 줄이고 코너 진입 전에 에어브레이크(B키)로 감속해야 선회 반경이 줄어 벽면 충돌을 피할 수 있습니다.';
    } else {
      headline = `[저고도 지형 충돌 (CFIT)] 속도 ${Math.round(lastS.p.spdKt)}kt · 강하율 ${maxSinkRateLast4s.toFixed(1)}m/s 상태에서 고도 회복 지연으로 지면 충돌`;
      factors.push({
        tag: '저고도 강하율 제어 지연',
        col: '#ff8a7a',
        text: `양력은 유지된 상태(${Math.round(lastS.p.spdKt)}kt, AoA ${lastS.p.aoaDeg.toFixed(0)}°)였으나 강하율(${maxSinkRateLast4s.toFixed(1)}m/s) 대비 기수 당김 시점이 늦어 지면에 접지했습니다.`
      });
      advice = '저공 비행 중에는 HUD 우측 고도 테이프 하단의 지면고도(AGL)와 승강률(VS)을 수시로 확인하고, PULL UP 경보가 뜨면 즉시 날개를 수평으로 맞춘 뒤 상승하십시오.';
    }
  }

  // =========================================================================
  // [B] 공중전 피격 시: 기체 역할·상성(공격기/요격기/폭격기 vs 제공기) 및 복합 위협 정밀 진단
  // =========================================================================
  if (!isCrash && !isOverG) {
    if (isIrKill && hadRadarThreat10s && (abAtImpact || abTime10s >= 2.0)) {
      const rList = Array.from(radarThreatNames).join('·') || '레이더 미사일';
      const clkStr = fatalThreat ? `${fatalThreat.clock}시 방향 ` : '';
      headline = `[복합 위협 딜레마] ${rList} 회피를 위해 AB 가속 기동 중, 열원을 포착한 ${clkStr}적외선(IR) 미사일에 연속 피격됨`;
      factors.push({
        tag: '복합 위협 딜레마',
        col: '#ff9a3c',
        text: `직전 10초간 ${rList}의 추격을 뿌리치기 위해 애프터버너(AB)를 ${abTime10s.toFixed(1)}초간 가동하며 기동하던 중, 높아진 엔진 배기열을 노린 근거리 IR 미사일에 피격되었습니다.`
      });
      advice = '레이더 미사일과 IR 미사일이 동시에 날아올 때는 90° 노칭 선회를 유지하되, IR 미사일이 4km 이내로 접근한 순간에만 1~2초간 짧게 AB를 끄고(Z키) 플레어(F키)를 2연속 사출한 뒤 즉시 AB를 재점화하십시오.';
    }

    if (isGunOrCiws && (!hitMeta || hitMeta.kind === 'GUN')) {
      const killer = primaryEnemy || refEnemy;
      const kName = (hitMeta && hitMeta.ownerName) || (killer && killer.name) || '적기';
      const isHeadOnGun = !killer || killer.avgDot < -0.25 || killer.avgAa >= 110;
      const diffTargetGun = lastGuiding && lastGuiding.kind === 'GUN_LCOS' && killer && lastGuiding.tgtId && lastGuiding.tgtId !== killer.id;

      if (isHeadOnGun) {
        headline = `[정면 헤드온 기총 교차 피격] ${kName}와 정면 헤드온 사격전 중 추력(${Math.round(lastS.p.thr * 100)}%)·속도(${Math.round(lastS.p.spdKt)}kt) 부족으로 사선 이탈 실패`;
        factors.push({
          tag: killer && killer.shotByPlayer ? '정면 헤드온 기총 맞다이 (동반 피격)' : '정면 헤드온 사선 노출',
          col: '#ff6a5a',
          text: `${kName}와 정면으로 마주치며 초근접 교차(Head-On)하던 중, 스로틀 ${Math.round(lastS.p.thr * 100)}%(${lastS.p.ab ? 'AB ON' : 'AB OFF'}) · 속도 ${Math.round(lastS.p.spdKt)}kt 상태에서 선회로 기총 사선을 비껴내지 못하고 정면 탄막에 직격당했습니다.`
        });
      }
      if (diffTargetGun) {
        factors.push({
          tag: `다수기 근접전 타겟 분산 (${lastGuiding.tgtName} 조준 중)`,
          col: '#5cf',
          text: `[${lastGuiding.tgtName}]를 기총으로 처리하기 위해 STT 락온(LCOS 조준경)을 걸고 기수를 맞추던 중, 다른 적기인 [${kName}]가 정면 사선으로 파고들며 가한 기총 사격에 피격되었습니다.`
        });
      }
      advice = '적기와 정면 헤드온으로 마주칠 때 속도와 추력이 부족하면 선회로 사선을 피할 수 없습니다. 애프터버너를 점화해 에너지를 유지한 채 배럴 롤(Barrel Roll)로 적의 기총 축선을 비껴나거나, 다수기 난전에서는 한 표적에 기총 조준을 길게 고정하지 마십시오.';
    }

    if (lastGuiding && lastGuiding.active && !(isGunOrCiws && (!hitMeta || hitMeta.kind === 'GUN'))) {
      const g = lastGuiding;
      const isHardGuide = g.kind === 'SARH' || g.kind === 'MANUAL_TV' || g.kind === 'PIP_SEEKER' || g.kind === 'GUN_LCOS';
      const gDesc = g.kind === 'GUN_LCOS'
        ? `[${g.tgtName}]를 기총(${g.wpnName})으로 격추하기 위해 STT 리드 조준경(LCOS)에 기수를 고정하던 중`
        : g.kind === 'SARH'
          ? `내가 [${g.tgtName}]에게 발사한 ${g.wpnName}의 반능동 레이더 유도(STT 락 유지)를 위해 기수를 적 쪽으로 고정하던 중`
          : (g.kind === 'MANUAL_TV' || g.kind === 'PIP_SEEKER')
            ? `${g.wpnName}의 PIP 카메라 수동 조준에 시선이 묶여 기체 회피 기동을 하지 못하던 중`
            : `[${g.tgtName}]를 향해 발사한 ${g.wpnName}의 중간유도(데이터링크)를 유지하며 접근하던 중`;

      if (!headline) {
        headline = g.kind === 'GUN_LCOS'
          ? `[근접 기총 조준 집중 중 피격] ${g.tgtName} 기총 조준(LCOS)에 기수를 고정하느라 적의 반격 회피가 지연됨`
          : `[공격 유도 집중 중 피격] ${g.tgtName} 대상 ${g.wpnName} 유도에 집중하느라 적의 반격 미사일 회피가 지연됨`;
      }
      factors.push({
        tag: g.kind === 'GUN_LCOS' ? '기총 조준 집중 (터널 비전)' : (isHardGuide ? '유도 집중 (터널 비전)' : '교전 중 동시 피격'),
        col: '#5cf',
        text: `${gDesc} 적의 반격(${deathCause})에 직격당했습니다.`
      });
      if (!advice) {
        advice = g.kind === 'GUN_LCOS'
          ? '다수기 난전에서 한 표적을 기총으로 쫓느라 직선 비행이 길어지면 다른 적기나 미사일의 표적이 됩니다. RWR 경보가 울리면 즉시 사격을 멈추고 회피 기동을 우선하십시오.'
          : g.kind === 'SARH'
            ? 'AIM-7(반능동) 유도 중 적도 미사일을 쐈다면, 적을 레이더 시야각 끝(±50°)에 걸치게 비스듬히 비껴 나는 F-Pole(크랭크) 기동으로 접근 속도를 줄이거나, RWR에 M 경보가 울리면 과감히 유도를 포기하고 90° 노칭으로 생존을 택하십시오.'
            : '공대공/공대지 유도무장 운용 중 RWR 근접 경보(M)가 울리면 즉시 공격 유도를 중단하고 수평 90° 회피 기동과 기만체 사출을 우선하십시오.';
      }
    }

    if (refEnemy) {
      const matchup = compareBfmMatchup(P.ac, refEnemy);
      const dAlt = refEnemy.avgDAlt;
      const pLowSpd = lastS.p.spdKt < 245 || minSpdKt < 215;

      // 1) 공격기(A-10C, Su-24M, Su-34)로 제공 전투기/에이스와 공중전을 벌이다 피격된 경우:
      //    "에너지전으로 말렸다 / 속도를 높여 선회하라"는 전투기 기준 조언 대신 공격기 전용 실전 생존·역습 교리를 제시!
      if (pm.isAtk && refEnemy.kind === 'escort') {
        if (!headline) {
          headline = `[비대칭 기체 상성 교전] 대지 공격기(${pm.name})로 제공 전투기(${refEnemy.name})의 ${refEnemy.finalDist < 4200 ? '근접 기동전' : '중거리 미사일 공세'}에 노출됨`;
        }
        factors.push({
          tag: `공격기 vs 제공기 체급 차 (${pm.name} vs ${refEnemy.name})`,
          col: '#ffd24a',
          text: `${pm.name}는 대지 타격용 공격기여서 ${refEnemy.name}(속도 ${Math.round(refEnemy.finalSpdKt)}kt, 상공 ${dAlt >= 0 ? '+' + Math.round(dAlt) : Math.round(dAlt)}m)와 일반적인 에너지 파이팅이나 투서클 지속선회전을 벌이면 추중비와 속도 한계로 인해 일방적으로 불리합니다.`
        });
        if (!advice) {
          advice = pm.key === 'a10'
            ? `A-10C로 제공 전투기(${refEnemy.name})를 상대할 때는 에너지전을 피하고 ① 초저공(AGL 85m 이하 지면효과 G-EFF)으로 내려가 지형 차폐와 AN/ALQ-131 재머·30% 장갑 감쇄를 활용하고, ② 초기 머지 정면 헤드온에서 GAU-8/A 30mm 화력·맷집 맞다이로 승부를 보거나, ③ 이륙 플랩(K키)을 펴고 극저속 원서클(One-Circle) 최소 반경 선회로 적의 오버슈트를 유도하십시오.`
            : `${pm.name} 공격기로 적 전투기와 마주쳤을 때는 지속 선회전을 피하고 초저공(AGL 85m 이하 지면효과) 지형 차폐로 적 미사일을 무력화한 뒤, 정면 헤드온 대구경 기총/단거리 IR 일격 후 즉시 아군 윙맨 쪽으로 이탈하십시오.`;
        }
      }
      // 2) 초고속 요격기(MiG-31BM/K) 또는 전략폭격기(Tu-22M3)로 저속 근접전에 말린 경우
      else if ((pm.isInt || pm.isBmb) && refEnemy.finalDist < 7500 && lastS.p.spdKt < 420) {
        if (!headline) {
          headline = `[요격기 교리 이탈] 중량 고속기(${pm.name})로 저속(${Math.round(lastS.p.spdKt)}kt) 근접 선회전에 진입하여 기동 한계(${P.ac.fcsG}G) 노출`;
        }
        factors.push({
          tag: `근접 선회전 불가 기종 (${pm.name} · ${P.ac.fcsG}G 한계)`,
          col: '#ffd24a',
          text: `${pm.name}(${pm.roleName})는 선회 한계가 ${P.ac.fcsG}G에 불과해 거리 ${(refEnemy.finalDist / 1000).toFixed(1)}km 근접전에서 [${refEnemy.name}]의 기동력을 따라갈 수 없습니다.`
        });
        if (!advice) {
          advice = `${pm.name}는 절대 적기와 선회전을 벌이지 마십시오. 애프터버너를 켜고 고도 10,000m 이상 마하 2.0+ 초음속 직선 비행으로 거리를 벌린 뒤, 초음속 발사 운동에너지 보너스(KE+240% 배율)를 실은 장거리 미사일 일격이탈(Boom & Zoom)로만 교전해야 합니다.`;
        }
      }
      // 3) 제공/다목적 전투기 간의 정석 에너지·기하학 열세 분석
      else if (refEnemy.energyVerdict === 'ENEMY_HIGH') {
        const posDesc = dAlt > 220
          ? `적기(${refEnemy.name})가 내 기준 상공(+${Math.round(dAlt)}m) 고지대에서 고속(${Math.round(refEnemy.finalSpdKt)}kt)으로 내리꽂는 고에너지 우위를 점한 상태`
          : `적기(${refEnemy.name})가 고속(${Math.round(refEnemy.finalSpdKt)}kt) 에너지를 유지한 상태`;
        const myDesc = pLowSpd
          ? `내 기체는 급선회·상승으로 속도가 ${Math.round(lastS.p.spdKt)}kt(최저 ${Math.round(minSpdKt)}kt)까지 빠져 회피 기동력을 잃고 에너지전으로 말렸습니다.`
          : `상대적인 고도·속도 에너지 열세 속에서 적 미사일의 회피 불가 구역(NEZ)에 노출되었습니다.`;

        if (!headline) {
          headline = `[고도·에너지 열세] ${dAlt > 220 ? '상공(+' + Math.round(dAlt) + 'm) ' : ''}고에너지 적기(${refEnemy.name})에게 에너지 우위를 내주어 회피 기동력 상실`;
        }
        factors.push({
          tag: dAlt > 220 ? `적 상공 우위 (+${Math.round(dAlt)}m)` : '에너지(속도) 열세',
          col: '#ffd24a',
          text: `${posDesc}에서, ${myDesc}`
        });
        if (!advice) {
          advice = matchup.radiusDiff > 1.2
            ? `내 기체(${pm.name})는 ${refEnemy.name}보다 저속 고받음각 원서클(One-Circle) 반경 싸움에 강점이 있습니다. 적이 고속으로 파고들 때 맞상승하지 말고, 급격히 기수를 안쪽으로 꺾어 원서클 최소 반경 교차를 유도하십시오.`
            : '적이 내 위쪽(상공)에서 더 빠른 속도로 압박할 때 기수를 들어 맞상승하면 속도가 급격히 빠져 미사일의 표적이 됩니다. 먼저 기수를 수평 아래로 낮춰 코너 속도(360kt 이상)를 회복한 뒤 전투 플랩(AUTO/COMBAT)으로 선회하십시오.';
        }
      } else {
        factors.push({
          tag: `교전기 위치 (${refEnemy.altTag.split(' ')[0]} ${refEnemy.altTag.split(' ')[1]})`,
          col: '#8de4ff',
          text: `교전 적기 [${refEnemy.name}]는 내 기준 ${dAlt >= 0 ? '상공 +' + Math.round(dAlt) + 'm' : '하방 ' + Math.round(dAlt) + 'm'} (${refEnemy.finalClock}시 방향, 거리 ${(refEnemy.finalDist / 1000).toFixed(1)}km)에서 교전 중이었습니다.`
        });
      }
    }

    if (starvedInLast3s && !isRailOrTls && !isGunOrCiws && !isAltSamKill) {
      factors.push({
        tag: '기만체 쿨다운 고갈',
        col: '#ff6a6a',
        text: `피격 직전 3초 동안 기만체 묶음 슬롯이 모두 재장전 대기 중(잔여 ${lastS.p.cmNextWait.toFixed(1)}s)이어서 종말 단계에서 채프/플레어를 사출할 수 없었습니다.`
      });
      if (!advice) {
        advice = '기만체는 원거리에서 미리 다 써버리면 정작 미사일이 코앞(4km 이내)에 왔을 때 10초 쿨타임에 걸립니다. 원거리에서는 90° 노칭만으로 대응하고 기만체는 RWR에 M이 떴을 때 아껴 쓰십시오.';
      }
    }
  }

  if (!headline) {
    const clkStr = fatalThreat ? `${fatalThreat.clock}시 방향에서 접근한 ` : '';
    headline = `${clkStr}${deathCause} 피격 (피격 시점 속도 ${Math.round(lastS.p.spdKt)}kt · 고도 ${Math.round(lastS.p.alt)}m)`;
  }
  if (!factors.length) {
    factors.push({
      tag: '최종 피격 상황',
      col: '#ff8a7a',
      text: `피격 직전 10초간 평균 속도 ${Math.round(lastS.p.spdKt)}kt, 최대 기동 ${maxG.toFixed(1)}G 상태에서 [${deathCause}]에 의해 손실되었습니다.`
    });
  }
  if (!advice) {
    advice = (typeof deathHint === 'function' && deathHint(deathCause)) || '위협 방향을 RWR 3시·9시(90°)에 두고 지형 차폐와 기만체를 병행하십시오.';
  }

  W.aar = {
    isVictory: false,
    tStart,
    tEnd,
    duration: Math.max(0.5, tEnd - tStart),
    headline,
    factors: factors.slice(0, 3),
    advice,
    engagedList: engagedList.slice(0, 4),
    playerTrack: samples.map((s) => ({
      t: s.t, x: s.p.pos[0], y: s.p.pos[1], z: s.p.pos[2],
      spdKt: s.p.spdKt, mach: s.p.mach, alt: s.p.alt, ab: s.p.ab, G: s.p.G,
      aoaDeg: s.p.aoaDeg, aStallDeg: s.p.aStallDeg, energy: s.p.energy,
      guiding: s.p.guiding ? s.p.guiding.wpnName : null,
    })),
    ownMslTracks: Array.from(ownMslMap.values()),
    threatTracks: Array.from(threatMap.values()),
    cmPts: bb.cmEvents.map((c) => ({ t: c.t, x: c.pos[0], y: c.pos[1], z: c.pos[2] })),
    viewTab: 'AAR',
  };
}

function initRearTurret(P) {
  if (!P || !P.ac || !P.ac.hasRearTurret) return null;
  if (!P.turret) {
    const S = P.ac.turretSpec || TU22_TURRET_SPEC;
    P.turret = {
      mode: 'AUTO',          // 'AUTO' | 'OFF' | 'MANUAL'
      ammo: S.ammoMax,
      ammoMax: S.ammoMax,
      reloadT: -1,
      gunAcc: 0,
      firing: false,
      curYaw: 0,             // 후미 중심(-P.f) 기준 현재 포신 수평 각도 (rad)
      curPitch: 0,           // 후미 중심(-P.f) 기준 현재 포신 수직 각도 (rad)
      cmdYaw: 0,             // 수동 조작 시 목표 조준 수평 각도 (rad)
      cmdPitch: 0,           // 수동 조작 시 목표 조준 수직 각도 (rad)
      assistTgt: null,       // 수동 조작 시 미세 조준보정이 작동 중인 표적
      aimDir: [-P.f[0], -P.f[1], -P.f[2]],
      autoTgt: null,
      steadyMap: {},         // 적기별 속도 벡터 안정 유지 시간 추적
      leadSolutions: [],     // 후방 60도 사각 내 모든 적기의 리드선 데이터
      shotsFired: 0,
      shotsHit: 0,
    };
  }
  P.st.gun = P.turret.ammo;
  return P.turret;
}

function turretAnglesToDir(P, yaw, pitch) {
  const bF = V.mul(P.f, -1);
  const bR = V.mul(P.r, -1);
  const bU = P.u;
  const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  return V.norm(V.add(V.add(V.mul(bF, cosP * cosY), V.mul(bR, cosP * sinY)), V.mul(bU, sinP)));
}

function dirToTurretAngles(P, dir) {
  const bF = V.mul(P.f, -1);
  const bR = V.mul(P.r, -1);
  const bU = P.u;
  const x = V.dot(dir, bR);
  const y = V.dot(dir, bU);
  const z = Math.max(1e-5, V.dot(dir, bF));
  return { yaw: Math.atan2(x, z), pitch: Math.asin(clamp(y, -1, 1)) };
}

function toggleRearTurretAuto(W) {
  const P = W && W.player;
  const tr = initRearTurret(P);
  if (!tr) return;
  if (tr.mode === 'MANUAL') {
    tr.mode = 'AUTO';
  } else {
    tr.mode = tr.mode === 'OFF' ? 'AUTO' : 'OFF';
  }
  P.wsel = 4;
  call(W, `REAR TURRET: ${tr.mode}`, tr.mode === 'AUTO' ? '#7dff8a' : '#aaa');
  msg(W, tr.mode === 'AUTO'
    ? '후방 GSh-23 방어 터렛: AUTO 가동 (후미 60° 내 1.8km 접근 또는 직선 추격 적기 자동 사격 / +키: 후방 수동 조준 / U키: 조기 재장전)'
    : '후방 GSh-23 방어 터렛: OFF (사격 중지 / 4번: 자동 가동 / +키: 후방 수동 조준)', 3.2);
}

function toggleRearTurretManual(W, view) {
  const P = W && W.player;
  const tr = initRearTurret(P);
  if (!tr) {
    if (P && P.alive) msg(W, '후방 방어 터렛이 없는 기체입니다 (Tu-22M3 전용)', 1.5);
    return;
  }
  if (tr.mode === 'MANUAL') {
    tr.mode = 'AUTO';
    if (view && view.look) { view.look = false; view.lookYaw = 0; view.lookPitch = 0; }
    call(W, 'TURRET MANUAL EXIT — AUTO ENGAGED', '#7dff8a');
    msg(W, '후방 터렛 수동 조작 종료 — 전방 시점으로 복귀하며 터렛은 자동 방어(AUTO) 모드로 유지됩니다', 3.0);
  } else {
    tr.mode = 'MANUAL';
    tr.cmdYaw = tr.curYaw;
    tr.cmdPitch = tr.curPitch;
    P.wsel = 4;
    if (view) { view.map = false; view.look = false; view.lookYaw = 0; view.lookPitch = 0; }
    call(W, 'REAR TURRET MANUAL CONTROL (AUTO-LEVEL FLIGHT)', '#ffd24a');
    msg(W, 'Tu-22M3 후방 GSh-23 수동 사수 시점! (기체 자동 수평 비행 · 마우스/WASD/화살표: 조준 · 좌클릭: 발사 · U: 조기 재장전 · +: 복귀)', 4.5);
  }
}

function reloadRearTurretEarly(W) {
  const P = W && W.player;
  const tr = initRearTurret(P);
  if (!tr) return false;
  const S = P.ac.turretSpec || TU22_TURRET_SPEC;
  if (tr.reloadT > 0) {
    msg(W, `GSh-23 후방 터렛 재장전 진행 중입니다 (${tr.reloadT.toFixed(1)}s 남음)`, 1.5);
    return true;
  }
  if (tr.ammo >= S.ammoMax) {
    msg(W, `GSh-23 후방 터렛 탄약이 이미 가득 차 있습니다 (${S.ammoMax}/${S.ammoMax})`, 1.5);
    return true;
  }
  const discarded = tr.ammo;
  tr.ammo = 0;
  P.st.gun = 0;
  tr.reloadT = S.reloadT;
  tr.gunAcc = 0;
  tr.firing = false;
  call(W, `GSh-23 EARLY RELOAD (${S.reloadT}s)`, '#fa4');
  msg(W, `후방 터렛 조기 재장전 개시! (잔탄 ${discarded}발 교체 → ${S.reloadT}초 후 ${S.ammoMax}발 만재 보급)`, 3.5);
  return true;
}

function stepRearTurret(W, P, inp, dt) {
  if (!P || !P.alive || !P.ac || !P.ac.hasRearTurret || P.ac.hasMultiTurrets) return;
  const tr = initRearTurret(P);
  if (!tr) return;
  const S = P.ac.turretSpec || TU22_TURRET_SPEC;
  const maxArcRad = S.halfArcDeg * D2R; // 반각 30도 (후방 60도 콘)
  const turretPos = V.madd(P.pos, P.f, S.tailOffset || -13.5);
  const bF = V.mul(P.f, -1);

  // 기지/공중 재보급으로 P.st.gun이 복구되었을 때 터렛 탄약도 함께 동기화
  if (P.rsT === 0 && W.airResupplyCd > 14.5 && tr.ammo < S.ammoMax) {
    tr.ammo = S.ammoMax;
    tr.reloadT = -1;
  }

  // 1) 탄약 소진 또는 조기 장전 타이머 (35초 후 600발 완충)
  if (tr.ammo <= 0 && tr.reloadT < 0) {
    tr.reloadT = S.reloadT;
    call(W, `GSh-23 AMMO EXPENDED — RELOADING (${S.reloadT}s)`, '#fa4');
    msg(W, `후방 방어 터렛 탄약 소진! ${S.reloadT}초 후 ${S.ammoMax}발이 재보급됩니다`, 3.0);
  }
  if (tr.reloadT > 0) {
    tr.reloadT -= dt;
    if (tr.reloadT <= 0) {
      tr.reloadT = -1;
      tr.ammo = S.ammoMax;
      P.st.gun = S.ammoMax;
      call(W, `GSh-23 TURRET RELOADED (${S.ammoMax}/${S.ammoMax})`, '#7dff8a');
      msg(W, `후방 GSh-23 방어 터렛 ${S.ammoMax}발 재보급 완료!`, 3.0);
    }
  }
  P.st.gun = tr.ammo;

  // 2) 후방 60도 사각 내 적기 탐색, 속도 벡터 안정도(Steady Vector) 누적 및 리드선(Lead Solution) 계산
  tr.leadSolutions = [];
  let bestAuto = null, bestScore = Infinity;

  for (const e of [...(W.escorts || []), ...(W.bombers || [])]) {
    if (!e || !e.alive || e.isAasPart || e.isSubPart) continue;
    const rel = V.sub(e.pos, turretPos);
    const d = V.len(rel);
    if (d > S.maxRange * 1.4 || d < 15) continue;

    // 속도 벡터 변화율(가속도 크기) 계산 -> 긴 시간 동안 속도 벡터가 크게 변하지 않은 직선 추격기 판별
    let stEntry = tr.steadyMap[e.id];
    if (!stEntry) stEntry = tr.steadyMap[e.id] = { prevVel: (e.vel || ZERO).slice(), steadyT: 0 };
    const dv = V.len(V.sub(e.vel || ZERO, stEntry.prevVel)) / Math.max(dt, 1e-4);
    stEntry.prevVel = (e.vel || ZERO).slice();
    if (dv <= S.steadyMaxAcc) stEntry.steadyT = Math.min(10, stEntry.steadyT + dt);
    else stEntry.steadyT = Math.max(0, stEntry.steadyT - dt * 1.6);

    // 탄도 낙하 및 상대 속도를 반영한 정밀 리드 지점 반복 계산
    const rv = V.sub(e.vel || ZERO, P.vel || ZERO);
    let tof = d / S.muzzle, aimRel = rel;
    for (let i = 0; i < 4; i++) {
      aimRel = [rel[0] + rv[0] * tof, rel[1] + rv[1] * tof + 0.5 * G0 * tof * tof, rel[2] + rv[2] * tof];
      tof = V.len(aimRel) / S.muzzle;
    }
    const leadWorld = V.add(turretPos, aimRel);
    const leadDir = V.norm(aimRel);
    const angFromRear = V.angle(bF, leadDir);
    const rawAngFromRear = V.angle(bF, rel);

    // 사각(후방 60도) 내에 있는 모든 적기는 리드선 목록에 등록 (수동 조작 시 화면에 전원 표시!)
    if (rawAngFromRear <= maxArcRad * 1.15 || angFromRear <= maxArcRad) {
      const inRange = d <= S.maxRange;
      const isClose = d <= S.closeRange; // 1.8km 이내
      const isSteady = inRange && stEntry.steadyT >= S.steadyTrackT; // 속도 벡터 안정 유지 적기
      const validAutoTgt = inRange && angFromRear <= maxArcRad && (isClose || isSteady) && hasLOS(turretPos, e.pos);
      const leadAngs = dirToTurretAngles(P, leadDir);

      tr.leadSolutions.push({
        e, d, tof, leadWorld, leadDir,
        leadYaw: leadAngs.yaw, leadPitch: leadAngs.pitch,
        inArc: angFromRear <= maxArcRad,
        inRange, isClose, isSteady,
        steadyT: stEntry.steadyT,
      });

      if (validAutoTgt) {
        const score = (isClose ? 0 : 1200) + d + angFromRear * 900;
        if (score < bestScore) {
          bestScore = score;
          bestAuto = { e, d, leadDir, leadWorld, isClose, isSteady };
        }
      }
    }
  }

  tr.autoTgt = bestAuto ? bestAuto.e : null;
  tr.assistTgt = null;

  // 3) 모드별 목표 포신 각도(wantYaw, wantPitch) 산출 + 수동 조준 시 미세 조준보정(Soft Aim Assist) + 초당 85도 회전속도 제한 적용
  let wantYaw = 0, wantPitch = 0, wantFire = false;

  if (tr.mode === 'MANUAL') {
    const keyRate = S.slewRateDeg * 1.05 * D2R;
    const dYawKey = (inp.turretYaw || 0) * keyRate * dt;
    const dPitchKey = (inp.turretPitch || 0) * keyRate * dt;
    tr.cmdYaw = clamp(tr.cmdYaw + dYawKey, -maxArcRad, maxArcRad);
    tr.cmdPitch = clamp(tr.cmdPitch + dPitchKey, -maxArcRad, maxArcRad);
    const cmdHyp = Math.hypot(tr.cmdYaw, tr.cmdPitch);
    if (cmdHyp > maxArcRad) {
      tr.cmdYaw *= maxArcRad / cmdHyp;
      tr.cmdPitch *= maxArcRad / cmdHyp;
    }

    wantYaw = tr.cmdYaw;
    wantPitch = tr.cmdPitch;

    // [수동 조준 미세 보정 (Gentle Magnetic Aim Assist)]:
    // 수동 조준점(cmdYaw, cmdPitch)이 사각 내 적기의 리드 피퍼(leadYaw, leadPitch)로부터 3.4도 이내에 들어오면,
    // 조종사의 의도를 해치지 않는 선에서 목표 포신 각도를 리드점 쪽으로 최대 38% 부드럽게 당겨주어 고속 교차 사격의 명중감을 높임!
    const assistRad = (S.assistConeDeg || 3.4) * D2R;
    let bestSol = null, bestErr = assistRad;
    for (const sol of tr.leadSolutions) {
      if (!sol.inArc || !sol.inRange) continue;
      const err = Math.hypot(sol.leadYaw - tr.cmdYaw, sol.leadPitch - tr.cmdPitch);
      if (err < bestErr) {
        bestErr = err;
        bestSol = sol;
      }
    }
    if (bestSol) {
      tr.assistTgt = bestSol.e;
      const pull = (1 - bestErr / assistRad) * (S.assistStrength || 0.38);
      wantYaw = tr.cmdYaw + (bestSol.leadYaw - tr.cmdYaw) * pull;
      wantPitch = tr.cmdPitch + (bestSol.leadPitch - tr.cmdPitch) * pull;
      // 미세하게 cmdYaw/cmdPitch도 리드점의 이동을 초당 조금씩 따라가도록 보정
      tr.cmdYaw += (bestSol.leadYaw - tr.cmdYaw) * Math.min(1, 2.2 * pull * dt);
      tr.cmdPitch += (bestSol.leadPitch - tr.cmdPitch) * Math.min(1, 2.2 * pull * dt);
    }

    wantFire = !!inp.turretFire && tr.reloadT <= 0 && tr.ammo > 0;
  } else if (tr.mode === 'AUTO') {
    if (bestAuto && tr.reloadT <= 0 && tr.ammo > 0) {
      const angs = dirToTurretAngles(P, bestAuto.leadDir);
      wantYaw = angs.yaw;
      wantPitch = angs.pitch;
      const hyp = Math.hypot(wantYaw, wantPitch);
      if (hyp > maxArcRad) {
        wantYaw *= maxArcRad / hyp;
        wantPitch *= maxArcRad / hyp;
      }
      const curDir = turretAnglesToDir(P, tr.curYaw, tr.curPitch);
      if (V.angle(curDir, bestAuto.leadDir) <= S.fireAlignDeg * D2R) {
        wantFire = true;
      }
    } else {
      wantYaw = 0;
      wantPitch = 0;
    }
  } else {
    wantYaw = 0;
    wantPitch = 0;
  }

  // 포신 회전속도 제한: 초당 85도 (S.slewRateDeg)
  const maxStep = S.slewRateDeg * D2R * dt;
  const errYaw = wantYaw - tr.curYaw, errPitch = wantPitch - tr.curPitch;
  const errLen = Math.hypot(errYaw, errPitch);
  if (errLen <= maxStep || errLen < 1e-6) {
    tr.curYaw = wantYaw;
    tr.curPitch = wantPitch;
  } else {
    tr.curYaw += (errYaw / errLen) * maxStep;
    tr.curPitch += (errPitch / errLen) * maxStep;
  }
  tr.aimDir = turretAnglesToDir(P, tr.curYaw, tr.curPitch);
  tr.firing = wantFire;

  // 4) GSh-23 탄환 발사 처리 (공중 적기 및 지상 표적 모두 타격 가능)
  if (wantFire && tr.ammo > 0 && tr.reloadT <= 0) {
    tr.gunAcc += S.rate * dt;
    const spread = tr.mode === 'MANUAL' ? S.spreadManual : S.spreadAuto;
    const bR = V.mul(P.r, -1), bU = P.u;
    while (tr.gunAcc >= 1 && tr.ammo > 0) {
      tr.gunAcc -= 1;
      tr.ammo--;
      P.st.gun = tr.ammo;
      tr.shotsFired++;
      const jitDir = V.norm(V.add(tr.aimDir, V.add(V.mul(bR, rsym(spread)), V.mul(bU, rsym(spread)))));
      W.bullets.push({
        pos: V.madd(turretPos, tr.aimDir, 3.0),
        vel: V.madd(P.vel, jitDir, S.muzzle),
        t: 0,
        life: S.life,
        side: 0,
        dmg: S.dmg,
        isRearTurret: true,
        turretMode: tr.mode,
        owner: P,
        ownerId: P.id,
        ownerName: 'Tu-22M3 후방 GSh-23 터렛',
        src: `GSh-23 후방 방어 터렛 (${tr.mode === 'MANUAL' ? '수동 조준' : '자동 사수'})`,
        alive: true,
      });
    }
  } else {
    tr.gunAcc = 0;
  }
}

const SUBSYS_KEYS = ['radome', 'cockpit', 'wingL', 'wingR', 'fuselage', 'engL', 'engR', 'computer'];

const SUBSYS_LABELS = {
  radome: '레이돔(RADAR)',
  cockpit: '콕핏(PILOT)',
  wingL: '좌측 주익(L-WING)',
  wingR: '우측 주익(R-WING)',
  fuselage: '중앙 동체(FUSELAGE)',
  engL: '좌측 엔진(L-ENG)',
  engR: '우측 엔진(R-ENG)',
  eng1: '1번 엔진(ENG-1)',
  eng2: '2번 엔진(ENG-2)',
  eng3: '3번 엔진(ENG-3)',
  eng4: '4번 엔진(ENG-4)',
  eng5: '5번 엔진(ENG-5)',
  eng6: '6번 엔진(ENG-6)',
  computer: '비행·무장 컴퓨터(FCS)',
};

function getPlayerEngineCount(P) {
  if (!P || !P.ac) return 2;
  if (typeof getEngineCount === 'function') return Math.max(1, getEngineCount(P.ac, P));
  return (typeof isSingleEngineAc === 'function' && isSingleEngineAc(P.ac, P)) ? 1 : 2;
}

function getEngineSlotKeys(P) {
  const n = getPlayerEngineCount(P);
  if (n <= 1) return ['L'];
  if (n === 2) return ['L', 'R'];
  const out = [];
  for (let i = 1; i <= n; i++) out.push(String(i));
  return out;
}

function engSlotToPartKey(slotKey) {
  if (slotKey === 'L') return 'engL';
  if (slotKey === 'R') return 'engR';
  return 'eng' + String(slotKey);
}

function engPartKeyToSlot(partKey) {
  if (partKey === 'engL') return 'L';
  if (partKey === 'engR') return 'R';
  if (typeof partKey === 'string' && /^eng[1-6]$/.test(partKey)) return partKey.slice(3);
  return 'L';
}

function isEnginePartKey(partKey) {
  return partKey === 'engL' || partKey === 'engR' || (typeof partKey === 'string' && /^eng[1-6]$/.test(partKey));
}

function resolveEngineSlotArg(P, arg) {
  const n = getPlayerEngineCount(P);
  if (n <= 1) {
    if (arg === 'L' || arg === 1 || arg === '1' || arg == null) return 'L';
    return null;
  }
  if (n === 2) {
    if (arg === 'L' || arg === 1 || arg === '1') return 'L';
    if (arg === 'R' || arg === 2 || arg === '2') return 'R';
    return null;
  }
  if (arg === 'L') return '1';
  if (arg === 'R') return String(n);
  const idx = parseInt(arg, 10);
  if (idx >= 1 && idx <= n) return String(idx);
  return null;
}

function getEngineSlotLabel(P, slotKey) {
  const n = getPlayerEngineCount(P);
  if (n <= 1) return '단발 엔진';
  if (n === 2) return slotKey === 'L' ? '좌측 엔진(1번)' : '우측 엔진(2번)';
  return `${slotKey}번 엔진`;
}

function syncMultiEngineAggregates(P) {
  if (!P || !P.subsys) return;
  const n = getPlayerEngineCount(P);
  if (n < 3) return;
  const sys = P.subsys;
  const half = Math.floor(n / 2);
  const leftKeys = [];
  const rightKeys = [];
  for (let i = 1; i <= n; i++) {
    const pk = 'eng' + i;
    if (!sys[pk]) continue;
    if (i <= half) leftKeys.push(pk);
    else rightKeys.push(pk);
  }
  const agg = (dst, keys) => {
    if (!dst || !keys.length) return;
    let sumRatio = 0, sumSev = 0, allDead = true;
    for (const k of keys) {
      const pt = sys[k];
      sumRatio += pt.ratio || 0;
      sumSev += pt.sev || 0;
      if (!pt.dead) allDead = false;
    }
    dst.ratio = clamp(sumRatio / keys.length, 0, 1);
    dst.dmg = dst.max * dst.ratio;
    dst.sev = clamp(sumSev / keys.length, 0, 1);
    dst.dead = allDead;
  };
  agg(sys.engL, leftKeys);
  agg(sys.engR, rightKeys);
}

function initSubsystems(P) {
  if (!P || !P.ac) return null;
  if (!P.subsys) {
    const baseHp = P.ac.hp || 120;
    const isAtk = typeof isAttackAc === 'function' && isAttackAc(P.ac);
    const R = SUBSYS_SPEC.hpRatio;
    const mkPart = (ratio, armorMul) => {
      const mx = Math.round(baseHp * ratio * (armorMul || 1));
      return { dmg: 0, max: mx, ratio: 0, sev: 0, dead: false };
    };
    P.subsys = {
      radome:   mkPart(R.radome, 1),
      cockpit:  mkPart(R.cockpit, isAtk ? 2.1 : 1.15),
      wingL:    mkPart(R.wingL, 1),
      wingR:    mkPart(R.wingR, 1),
      fuselage: mkPart(R.fuselage, isAtk ? 1.25 : 1),
      engL:     mkPart(R.engL, 1),
      engR:     mkPart(R.engR, 1),
      computer: mkPart(R.computer, 1),
      shockWinT: 0,
      shockAccum: 0,
      rearmDone: false,
      repairTotalT: 0,
      repairElapsedT: 0,
      fires: {},
    };
    const engCnt = getPlayerEngineCount(P);
    if (engCnt >= 3) {
      for (let i = 1; i <= engCnt; i++) {
        P.subsys['eng' + i] = mkPart(R.engL, 1);
      }
    }
  }
  return P.subsys;
}

function repairAllSubsystemsExceptCockpit(P) {
  const sys = initSubsystems(P);
  if (!sys) return;
  for (const k of ['computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR', 'eng1', 'eng2', 'eng3', 'eng4', 'eng5', 'eng6']) {
    const pt = sys[k];
    if (pt) { pt.dmg = 0; pt.ratio = 0; pt.sev = 0; pt.dead = false; }
  }
  sys.fires = {};
  const allSlots = ['L', 'R', '1', '2', '3', '4', '5', '6'];
  for (const s of allSlots) {
    if (P.engFuelCut) P.engFuelCut[s] = false;
    if (P.engExtinguished) P.engExtinguished[s] = false;
    if (P.engExploded) P.engExploded[s] = false;
    if (P.engFireSec) P.engFireSec[s] = 0;
    if (P.engThermalDmg) P.engThermalDmg[s] = null;
    if (P.engSpoolT) P.engSpoolT[s] = 0;
  }
  P.engVibAmp = 0;
  P.fireFuelBurnLbPerSec = 0;
  const isRavenAc = !!(P.ac && P.ac.key === 'adf11f');
  if (isRavenAc && sys.cockpit) {
    sys.cockpit.dmg = 0; sys.cockpit.ratio = 0; sys.cockpit.sev = 0; sys.cockpit.dead = false;
  }
  P.hp = Math.max(1, Math.round(P.ac.hp * (isRavenAc ? 1 : (1 - sys.cockpit.ratio))));
}

function applySeveredWingStoreLoss(W, P, wingKey) {
  if (!P || !P.st) return 0;
  const sideSign = wingKey === 'wingL' ? -1 : 1;
  const sideKr = wingKey === 'wingL' ? '좌익' : '우익';
  let totalLost = 0;
  const lostParts = [];

  if (P.pylonItems && P.pylonItems.length) {
    const dtTotalBefore = P.pylonItems.reduce((s, it) => s + (it.cat === 'droptank' && it.qty > 0 ? it.qty : 0), 0);
    let lostTanks = 0;
    const catToSt = (it) => {
      if (it.cat === 'ir') return 'aim9';
      if (it.cat === 'sarh') return 'aim7';
      if (it.cat === 'arh' || it.cat === 'bvr') {
        const wid = String(it.wpnId || it.resolvedKey || '').toLowerCase();
        if (wid === 'aim7' || wid === 'r27er' || wid === 'r27r' || wid === 'super530d' || wid === 'r530') return 'aim7';
        return 'aim120';
      }
      if (it.cat === 'bomb') return 'bomb';
      if (it.cat === 'glide') return 'sdb';
      if (it.cat === 'agm' || it.cat === 'kab500') return 'agm';
      if (it.cat === 'kh59') return 'kh59';
      if (it.cat === 'cruise') return 'kh69';
      if (it.cat === 'kh29') return 'kh29';
      if (it.cat === 'kh47') return 'kh47';
      if (it.cat === 'ashm') return 'ashm';
      if (it.cat === 'arm') return 'kh31p';
      if (it.cat === 'rocket') return 'rocket';
      if (it.cat === 'vikhr') return 'vikhr';
      if (it.cat === 'torpedo') return 'torpedo';
      if (it.cat === 'asroc') return 'asroc';
      return null;
    };
    const catToVarBucket = { bomb: 'bomb', glide: 'glide', agm: 'agm', kab500: 'agm', arm: 'arm', cruise: 'cruise' };

    for (const it of P.pylonItems) {
      if (!(it.qty > 0)) continue;
      if (it.zone !== 'external') continue; // 내부 무장창은 동체에 있으므로 보존
      if ((it.arm || 0) * sideSign <= 0.05) continue; // 반대편 날개 및 중앙선 파일런은 보존
      const lostQty = it.qty;
      it.qty = 0;
      totalLost += lostQty;
      if (it.cat === 'droptank') {
        lostTanks += lostQty;
      } else {
        const sk = catToSt(it);
        if (sk && (P.st[sk] || 0) > 0) {
          P.st[sk] = Math.max(0, P.st[sk] - lostQty);
        }
        const vb = catToVarBucket[it.cat];
        if (vb && P.variantAmmo && P.variantAmmo[vb]) {
          const sub = it.resolvedKey || it.wpnId;
          if (sub && P.variantAmmo[vb][sub] != null) {
            P.variantAmmo[vb][sub] = Math.max(0, P.variantAmmo[vb][sub] - lostQty);
          }
        }
        if (sk === 'bomb' && Array.isArray(P.bombArms) && P.bombArms.length) {
          let rem = lostQty;
          for (let i = P.bombArms.length - 1; i >= 0 && rem > 0; i--) {
            if (P.bombArms[i] * sideSign > 0.05) { P.bombArms.splice(i, 1); rem--; }
          }
        }
        lostParts.push(`${it.name || it.cat} x${lostQty}`);
      }
    }
    if (lostTanks > 0 && dtTotalBefore > 0) {
      const lostFuel = Math.round((P.extFuel || 0) * clamp(lostTanks / dtTotalBefore, 0, 1));
      P.extFuel = Math.max(0, (P.extFuel || 0) - lostFuel);
      lostParts.push(`보조탱크 x${lostTanks}`);
    }
    recalcPlayerPylonState(P);
  } else {
    // 커스텀 파일런 메타가 없는 기본 로드아웃: 내부 무장창 전용 스텔스기는 보존, 외부 장착 기체는 외장 무장의 절반 손실
    const isInternalOnly = !!(typeof STORES !== 'undefined' && STORES.internalAc && STORES.internalAc.includes(P.ac.key) && !P.externalStrike);
    if (!isInternalOnly) {
      const wingKeys = ['aim9', 'aim120', 'aim7', 'bomb', 'sdb', 'agm', 'kh59', 'kh69', 'kh29', 'ashm', 'kh31p', 'rocket', 'vikhr', 'torpedo'];
      for (const k of wingKeys) {
        const cur = P.st[k] || 0;
        if (cur <= 0) continue;
        const dropN = Math.floor(cur / 2);
        if (dropN > 0) {
          P.st[k] = cur - dropN;
          totalLost += dropN;
          lostParts.push(`${k.toUpperCase()} x${dropN}`);
        }
      }
      if (P.hasDropTank && (P.dropTankCount || 2) >= 2 && (P.extFuel || 0) > 0) {
        const lostF = Math.round(P.extFuel * 0.5);
        P.extFuel = Math.max(0, P.extFuel - lostF);
        P.dropTankCount = Math.max(1, (P.dropTankCount || 2) - 1);
        totalLost += 1;
        lostParts.push(`보조탱크 x1`);
      }
    }
  }

  if (totalLost > 0 && lostParts.length) {
    msg(W, `${sideKr} 절단으로 외장 파일런 무장 소실: ${lostParts.slice(0, 4).join(', ')}`, 4.5);
  }
  return totalLost;
}

function addSubsysDmg(W, P, key, amount) {
  const sys = initSubsystems(P);
  if (!sys || amount <= 0) return;
  const singleEng = isSingleEngineAc(P.ac, P);
  if (singleEng && (key === 'engL' || key === 'engR')) {
    for (const ek of ['engL', 'engR']) {
      const pt = sys[ek];
      const wasDead = pt.dead;
      pt.dmg = Math.min(pt.max, pt.dmg + amount);
      pt.ratio = clamp(pt.dmg / pt.max, 0, 1);
      pt.sev = subsysSeverity(pt.ratio);
      pt.dead = pt.ratio >= 1 - 1e-5;
      if (!wasDead && pt.dead && ek === 'engL') {
        call(W, 'ENGINE DESTROYED — FLAME OUT!', '#ff3333');
        msg(W, '단발 엔진 완파! 추력이 완전히 상실되었습니다!', 4.5);
      }
    }
    return;
  }

  const pt = sys[key];
  if (!pt) return;
  const wasDead = pt.dead;
  const wasSev = pt.sev > 0;
  pt.dmg = Math.min(pt.max, pt.dmg + amount);
  pt.ratio = clamp(pt.dmg / pt.max, 0, 1);
  pt.sev = subsysSeverity(pt.ratio);
  pt.dead = pt.ratio >= 1 - 1e-5;

  // 비AESA 레이더 기체(다중 STT나 STT 주변추적이 없는 기체): 레이돔 유효 피탄 시 12% 확률로 레이더 즉시 고장!
  if (key === 'radome' && !pt.dead && amount >= 3.5 && !isAesaRadarAc(P.ac) && !P.ac.noRadar) {
    if (rnd() < SUBSYS_SPEC.nonAesaRadarFailProb) {
      pt.dmg = pt.max;
      pt.ratio = 1;
      pt.sev = 1;
      pt.dead = true;
      call(W, 'RADAR GIMBAL SHATTERED — RADAR OFFLINE!', '#ff4a4a');
      msg(W, '레이돔 피탄 충격으로 비AESA 레이더 구동부가 즉시 파손되었습니다! (레이더 사용 불가)', 4.5);
    }
  }

  if (!wasDead && pt.dead) {
    if (key === 'radome' && !P.ac.noRadar) {
      call(W, 'RADOME DESTROYED — RADAR OFFLINE!', '#ff4a4a');
      msg(W, '레이돔 완파! 레이더 기능이 완전히 상실되었습니다!', 4);
    } else if (key === 'wingL' || key === 'wingR') {
      if (checkRavenCatastrophicDetach(W, P, `${SUBSYS_LABELS[key]} 절단`)) return;
      const liftOk = isLiftingBodyAc(P.ac);
      call(W, `${key === 'wingL' ? 'LEFT' : 'RIGHT'} WING SEVERED!`, '#ff2222');
      msg(W, liftOk
        ? `${SUBSYS_LABELS[key]} 완파(절단)! 리프팅 바디 기체입니다 — FCS ON 및 255kt 이상 고속을 유지하면 스핀을 억제하고 생환할 수 있습니다!`
        : `${SUBSYS_LABELS[key]} 완파(절단)! 비대칭 양력 상실로 급격한 스핀 추락에 들어갑니다!`, 5);
      applySeveredWingStoreLoss(W, P, key);
    } else if (isEnginePartKey(key)) {
      syncMultiEngineAggregates(P);
      const inopL = !!(sys.engL.dead || (P.engExtinguished && P.engExtinguished.L) || (P.engExploded && P.engExploded.L));
      const inopR = !!(sys.engR.dead || (P.engExtinguished && P.engExtinguished.R) || (P.engExploded && P.engExploded.R));
      if (inopL && inopR && checkRavenCatastrophicDetach(W, P, 'RAW-F 양발 엔진 동작 불능')) return;
      const eLbl = getEngineSlotLabel(P, engPartKeyToSlot(key));
      call(W, `${eLbl} DESTROYED!`, '#ff5533');
      msg(W, `${eLbl} 완파! 잔여 엔진 추력 비행 및 비대칭 요잉이 발생합니다!`, 4);
    } else if (key === 'computer') {
      if (checkRavenCatastrophicDetach(W, P, 'RAW-F FCS 컴퓨터 완파')) return;
      P.fcs = false;
      call(W, 'FCS COMPUTER DESTROYED — FBW OFFLINE!', '#ff3355');
      msg(W, '비행·무장 제어 컴퓨터 완파! FCS가 강제 해제됩니다!', 4.5);
    }
  } else if (!wasSev && pt.sev > 0) {
    msg(W, `[계통 손상 30%+] ${SUBSYS_LABELS[key]} 성능 저하 시작 (${Math.round(pt.ratio * 100)}% 손상)`, 2.8);
  }
}

function applyPlayerSubsystemHit(W, P, amt, src, atkPos, atkVel) {
  const sys = initSubsystems(P);
  if (!sys || !P.alive) return;

  // 1) 어디에 피탄되든 한 순간에 받은 피해량(Impulse Shock)에 비례해 컴퓨터(무장제어/FCS) 손상 누적
  if (W.t - (sys.shockWinT || 0) > 0.25) {
    sys.shockWinT = W.t;
    sys.shockAccum = 0;
  }
  sys.shockAccum += amt;
  const shockRatio = sys.shockAccum / Math.max(1, P.ac.hp);
  if (shockRatio >= 0.06) {
    const compDmg = amt * clamp(0.22 + shockRatio * 0.95, 0.22, 0.85);
    addSubsysDmg(W, P, 'computer', compDmg);
  }

  // 2) 과G 구조 손상 또는 기총 과열 반동 손상
  if (/과G/.test(String(src))) {
    addSubsysDmg(W, P, 'wingL', amt * 0.45);
    addSubsysDmg(W, P, 'wingR', amt * 0.45);
    addSubsysDmg(W, P, 'fuselage', amt * 0.55);
  } else if (/과열/.test(String(src))) {
    addSubsysDmg(W, P, 'radome', amt * 0.35);
    addSubsysDmg(W, P, 'fuselage', amt * 0.65);
  } else {
    // 3) 피탄 로컬 좌표(lx: 좌-/우+, ly: 하-/상+, lz: 후-/전+) 산출
    let lx = 0, ly = 0, lz = 0;
    const hitPt = atkPos || (W.lastHitMeta && W.lastHitMeta.mslPos) || null;
    const hitVel = atkVel || (W.lastHitMeta && W.lastHitMeta.mslVel) || null;
    if (hitPt) {
      const rel = V.sub(hitPt, P.pos);
      const d = V.len(rel);
      if (d > 0.01 && d < 35) {
        lx = V.dot(rel, P.r);
        ly = V.dot(rel, P.u);
        lz = V.dot(rel, P.f);
      } else if (hitVel && V.len(hitVel) > 1) {
        const inc = V.norm(V.mul(hitVel, -1));
        lx = V.dot(inc, P.r) * 3.2 + rsym(1.2);
        ly = V.dot(inc, P.u) * 1.5 + rsym(0.6);
        lz = V.dot(inc, P.f) * 6.0 + rsym(1.5);
      }
    } else {
      lx = rsym(3.5); ly = rsym(1.2); lz = rsym(6.0);
    }

    const isIrMsl = /\(IR\)/.test(String(src)) || (W.lastHitMeta && W.lastHitMeta.seek === 'IR');
    const isSamFrag = /SAM|SM-2ER|ESSM|AAS-SAM|고도제한|후폭풍/.test(String(src));
    if (isIrMsl) {
      lz = -4.5 + rsym(1.0);
      lx = clamp(lx, -2.2, 2.2);
    }

    let hitPartForFire = 'fuselage';
    let isBulletHit = false;
    if (isSamFrag) {
      const centers = {
        radome:   [0, 0, 7.0],
        cockpit:  [0, 1.1, 3.8],
        fuselage: [0, 0, 0],
        wingL:    [-4.2, 0, -0.8],
        wingR:    [4.2, 0, -0.8],
        engL:     [-1.2, 0, -6.2],
        engR:     [1.2, 0, -6.2],
      };
      const weights = {};
      let wSum = 0, bestW = -1;
      for (const k of Object.keys(centers)) {
        const c = centers[k];
        const distSq = Math.pow(lx - c[0], 2) + Math.pow(ly - c[1], 2) + Math.pow(lz - c[2], 2) + 6.0;
        const w = (k === 'cockpit' ? 0.45 : 1.0) / distSq;
        weights[k] = w;
        wSum += w;
        if (w > bestW) { bestW = w; hitPartForFire = k; }
      }
      for (const k of Object.keys(weights)) {
        addSubsysDmg(W, P, k, amt * 1.35 * (weights[k] / wSum));
      }
    } else {
      let primary = 'fuselage';
      if (Math.abs(lx) >= 2.0 && lz > -5.5 && lz < 3.5) {
        primary = lx < 0 ? 'wingL' : 'wingR';
      } else if (lz >= 3.8 && Math.abs(lx) < 1.5) {
        primary = (ly > 0.35 && lz < 6.2) ? 'cockpit' : 'radome';
      } else if (lz >= 1.5 && ly > 0.42 && Math.abs(lx) < 1.1) {
        primary = 'cockpit';
      } else if (lz <= -2.4) {
        const engCnt = getPlayerEngineCount(P);
        if (engCnt >= 3) {
          // 다발기(3/4/6발): 좌·우 피탄 횡방향 좌표(lx)에 따라 정확히 개별 엔진(eng1..engN) 1기만 타격!
          const normX = clamp((lx + 4.5) / 9.0, 0, 0.9999);
          const eIdx = Math.min(engCnt, Math.max(1, Math.floor(normX * engCnt) + 1));
          primary = 'eng' + eIdx;
        } else {
          primary = lx < 0 ? 'engL' : 'engR';
        }
      } else {
        primary = 'fuselage';
      }
      hitPartForFire = primary;

      const isBullet = /기총|기관포|AAG|CIWS|GSh|M61|GAU|GIAT|DEFA|NR-30|M39|BK-27|Type 23|20mm|23mm|30mm|펄스 레이저/i.test(String(src));
      isBulletHit = isBullet;
      if (isBullet) {
        addSubsysDmg(W, P, primary, amt * 0.92);
        if (primary !== 'fuselage') addSubsysDmg(W, P, 'fuselage', amt * 0.18);
      } else {
        addSubsysDmg(W, P, primary, amt * 0.78);
        addSubsysDmg(W, P, 'fuselage', amt * 0.32);
        if (isEnginePartKey(primary)) {
          const isLeftSide = primary === 'engL' || (parseInt(primary.slice(3), 10) <= Math.floor(getPlayerEngineCount(P) / 2));
          addSubsysDmg(W, P, isLeftSide ? 'wingL' : 'wingR', amt * 0.25);
        } else if (primary === 'radome') {
          addSubsysDmg(W, P, 'cockpit', amt * 0.22);
        }
      }
    }

    // 4) 고폭·소이탄 / 미사일·SAM 파편 피탄 시 부위별 화재(Fire) 발화 판정
    if (typeof tryIgnitePart === 'function' && P.alive && !W.god) {
      const fm = W._pendingFireMeta;
      if (fm && fm.fireProb > 0) {
        tryIgnitePart(W, P, hitPartForFire, fm.fireProb, fm.rateNorm, fm.attacker, true);
      } else if (!isBulletHit && amt >= 8) {
        tryIgnitePart(W, P, hitPartForFire, isIrMsl ? 0.18 : 0.12, 1.0, null, true);
      }
    }
  }

  // 새로운 피해 발생 시 1단계 보급 플래그 리셋(기지 착륙 시 수리 가능하도록)
  sys.rearmDone = false;
  const isRavenAc = !!(P.ac && P.ac.key === 'adf11f');
  const coreRem = isRavenAc ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
  P.hp = Math.max(1, Math.round(P.ac.hp * coreRem));

  if (isRavenAc) {
    // ADF-11F는 무인 AI 코어(컴퓨터)로 파일럿 즉사 판정이 없으며, 콕핏(광학 코어 모듈) 중파(60%+) 시 RAW-F를 즉시 분리·제거한다.
    if (!P.ravenCoreDetached && (sys.cockpit.ratio >= 0.60 || sys.cockpit.dead)) {
      if (typeof triggerRavenCoreDetach === 'function') {
        triggerRavenCoreDetach(W, P, `${src} — Z.O.E. 광학 코어 모듈 중파`);
      }
      return;
    }
  } else if (sys.cockpit.dead) {
    P.hp = 0;
    killAc(W, P, `${src} — 조종석(Cockpit) 완파 / 파일럿 전사`);
    return;
  }
  if (sys.fuselage.dead) {
    P.hp = 0;
    killAc(W, P, `${src} — 중앙 동체(Fuselage) 완파 및 기골 분해`);
    return;
  }
  if (sys.wingL.dead && sys.wingR.dead) {
    P.hp = 0;
    killAc(W, P, `${src} — 양측 주익(Left & Right Wings) 모두 완파`);
    return;
  }
}

function resolveAirAcSpec(a) {
  if (!a) return (typeof AIRCRAFT !== 'undefined' ? AIRCRAFT.f16 : null);
  if (a.ac) return a.ac;
  if (typeof AIRCRAFT !== 'undefined') {
    if (a.ace && AIRCRAFT[a.ace]) return AIRCRAFT[a.ace];
    if (a.model && AIRCRAFT[a.model]) return AIRCRAFT[a.model];
    if (a.code && typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[a.code] && ENEMY_TYPES[a.code].model && AIRCRAFT[ENEMY_TYPES[a.code].model]) {
      return AIRCRAFT[ENEMY_TYPES[a.code].model];
    }
    if (a.kind === 'bomber') return AIRCRAFT.tu22m3 || AIRCRAFT.su34 || AIRCRAFT.f15;
    return AIRCRAFT.f16;
  }
  return null;
}

function usesAirSubsys(a) {
  if (!a || !a.alive) return false;
  if (a.kind === 'player') return false; // 플레이어는 applyPlayerSubsystemHit 경유
  if (a.isAasPart || a.isSubPart || a.isXanxusPart || a.isChandelierPart || a.isStonehengePart || a.isBfmDrone) return false;
  return a.kind === 'wingman' || a.kind === 'escort' || a.kind === 'bomber';
}

function initAirSubsystems(a) {
  if (!a || typeof SUBSYS_SPEC === 'undefined') return null;
  if (!a.subsys) {
    const ac = resolveAirAcSpec(a);
    const isEnemy = a.side === 1;
    const isAceClass = !!(a.ace || a.isX40 || a.isAdfx02 || a.isAquila || a.isKhan);
    const isAtk = !!(ac && typeof isAttackAc === 'function' && isAttackAc(ac));
    const baseHp = Math.max(85, a.hpMax || a.hp || (ac && ac.hp) || 100);
    // 에이스기는 소폭 내구 보정(1.30x, X-40 1.40x) 적용, 일반 공중 적기는 외곽 부위 파괴를 유도하기 위해 동체·콕핏 내구 소폭 보정
    const aceMul = isEnemy && isAceClass ? (a.isX40 ? 1.40 : 1.30) : 1.0;
    const fuseArmor = isAtk ? 1.25 : (isEnemy ? 1.24 : 1.0);
    const cockArmor = isAtk ? 2.10 : (isEnemy ? (isAceClass ? 1.42 : 1.18) : 1.15);
    const R = SUBSYS_SPEC.hpRatio;
    const mkPart = (ratio, armorMul) => {
      const mx = Math.max(12, Math.round(baseHp * ratio * aceMul * (armorMul || 1)));
      return { dmg: 0, max: mx, ratio: 0, sev: 0, dead: false };
    };
    a.subsys = {
      radome:   mkPart(R.radome, 1),
      cockpit:  mkPart(R.cockpit, cockArmor),
      wingL:    mkPart(R.wingL, isEnemy ? 0.92 : 1),
      wingR:    mkPart(R.wingR, isEnemy ? 0.92 : 1),
      fuselage: mkPart(R.fuselage, fuseArmor),
      engL:     mkPart(R.engL, isEnemy ? 0.94 : 1),
      engR:     mkPart(R.engR, isEnemy ? 0.94 : 1),
      computer: mkPart(R.computer, 1),
      shockWinT: 0,
      shockAccum: 0,
      fires: {},
    };
  }
  return a.subsys;
}

function repairAirSubsystems(a) {
  const sys = initAirSubsystems(a);
  if (!sys) return;
  for (const k of SUBSYS_KEYS) {
    const pt = sys[k];
    if (pt) { pt.dmg = 0; pt.ratio = 0; pt.sev = 0; pt.dead = false; }
  }
  sys.fires = {};
  if (a.engFuelCut) { a.engFuelCut.L = false; a.engFuelCut.R = false; }
  a.hp = a.hpMax || (a.ac && a.ac.hp) || 100;
  a.crippledSpin = 0;
  a.fcsStall = 0;
  a.flameout = false;
  a.radomeDead = false;
  a.fcsDead = false;
  a.dmgRtb = false;
}

function updateAirSubsysState(a) {
  const sys = a && a.subsys;
  if (!sys) return;
  const ac = resolveAirAcSpec(a);
  const singleEng = a.kind !== 'bomber' && !a.isX40 && ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, a);
  const liftBody = !!(ac && typeof isLiftingBodyAc === 'function' && isLiftingBodyAc(ac));
  a.singleEngine = singleEng;
  a.radomeDead = !!(sys.radome && sys.radome.dead);
  a.fcsDead = !!(sys.computer && sys.computer.dead);
  const engDeadCnt = singleEng ? (sys.engL.dead ? 2 : 0) : ((sys.engL.dead ? 1 : 0) + (sys.engR.dead ? 1 : 0));
  a.engDeadCnt = engDeadCnt;
  a.flameout = engDeadCnt >= 2;
  const oneWingDead = !!(sys.wingL.dead !== sys.wingR.dead);
  a.oneWingSevered = oneWingDead;
  if (oneWingDead && !liftBody) {
    a.crippledSpin = sys.wingL.dead ? -1 : 1;
  } else if (!oneWingDead) {
    a.crippledSpin = 0;
  }
  if (a.fcsDead) {
    if (a.psm) a.psm = null;
    if (a.sig && a.sig.active) {
      a.sig.active = false;
      a.sig.overrideAttitude = false;
      a.sig.dopplerNotch = false;
    }
    // RSS(정적 불안정) 판정 기체(Su-24 제외 수호이 계열, F-16, F/A-18, F-22 등)는 FCS 파괴 시 즉시 회복 불가능한 영구 실속 돌입
    if (!a.fcsStall && !a.isX40 && !a.isAasPart && !a.isSubPart && typeof isRssAc === 'function' && isRssAc(ac)) {
      a.fcsStall = rnd() < 0.5 ? -1 : 1;
    }
  }
}

function addAirSubsysDmg(W, a, key, amount) {
  const sys = initAirSubsystems(a);
  if (!sys || amount <= 0) return;
  const ac = resolveAirAcSpec(a);
  const singleEng = a.kind !== 'bomber' && !a.isX40 && ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, a);
  if (singleEng && (key === 'engL' || key === 'engR')) {
    for (const ek of ['engL', 'engR']) {
      const pt = sys[ek];
      pt.dmg = Math.min(pt.max, pt.dmg + amount);
      pt.ratio = clamp(pt.dmg / pt.max, 0, 1);
      pt.sev = subsysSeverity(pt.ratio);
      pt.dead = pt.ratio >= 1 - 1e-5;
    }
    return;
  }
  const pt = sys[key];
  if (!pt) return;
  pt.dmg = Math.min(pt.max, pt.dmg + amount);
  pt.ratio = clamp(pt.dmg / pt.max, 0, 1);
  pt.sev = subsysSeverity(pt.ratio);
  pt.dead = pt.ratio >= 1 - 1e-5;

  // 비AESA 레이더 기체(적기/윙맨 공통): 레이돔 유효 피탄 시 12% 확률로 레이더 구동부 즉시 고장
  if (key === 'radome' && !pt.dead && amount >= 3.5 && ac && !ac.noRadar && typeof isAesaRadarAc === 'function' && !isAesaRadarAc(ac)) {
    if (rnd() < SUBSYS_SPEC.nonAesaRadarFailProb) {
      pt.dmg = pt.max;
      pt.ratio = 1;
      pt.sev = 1;
      pt.dead = true;
    }
  }
}

function applyAirSubsystemHit(W, a, amt, src, cred, atkPos, atkVel) {
  const sys = initAirSubsystems(a);
  if (!sys || !a.alive) return;
  const prevDead = {
    wingL: !!sys.wingL.dead,
    wingR: !!sys.wingR.dead,
    engL: !!sys.engL.dead,
    engR: !!sys.engR.dead,
    radome: !!sys.radome.dead,
    computer: !!sys.computer.dead,
    fcsStall: !!a.fcsStall,
  };
  if (cred) a.cred = cred;
  else if (!a.cred) a.cred = null;

  // 대형기 5방향 잔해 피탄각 배제용 입사 방향(표적 -> 공격원) 기록
  if (a.pos) {
    if (atkVel && V.len(atkVel) > 1) a._lastHitFromDir = V.norm(V.mul(atkVel, -1));
    else if (atkPos && V.dist(atkPos, a.pos) > 0.1) a._lastHitFromDir = V.norm(V.sub(atkPos, a.pos));
  }

  const baseHp = Math.max(85, a.hpMax || a.hp || 100);
  // 1) 순간 충격량(Impulse Shock)에 비례한 비행·무장 제어 컴퓨터(FCS) 손상
  if (W.t - (sys.shockWinT || 0) > 0.25) {
    sys.shockWinT = W.t;
    sys.shockAccum = 0;
  }
  sys.shockAccum += amt;
  const shockRatio = sys.shockAccum / baseHp;
  if (shockRatio >= 0.06) {
    const compDmg = amt * clamp(0.22 + shockRatio * 0.90, 0.22, 0.80);
    addAirSubsysDmg(W, a, 'computer', compDmg);
  }

  // 2) 기체 로컬 좌표(lx: 좌-/우+, ly: 하-/상+, lz: 후-/전+) 산출
  let lx = 0, ly = 0, lz = 0;
  const af = a.f || [0, 0, 1], ar = a.r || [1, 0, 0], au = a.u || [0, 1, 0];
  if (atkPos) {
    const rel = V.sub(atkPos, a.pos);
    const d = V.len(rel);
    if (d > 0.01 && d < 40) {
      lx = V.dot(rel, ar);
      ly = V.dot(rel, au);
      lz = V.dot(rel, af);
    } else if (atkVel && V.len(atkVel) > 1) {
      const inc = V.norm(V.mul(atkVel, -1));
      lx = V.dot(inc, ar) * 3.8 + rsym(1.6);
      ly = V.dot(inc, au) * 1.5 + rsym(0.7);
      lz = V.dot(inc, af) * 6.2 + rsym(1.8);
    } else {
      lx = rsym(4.2); ly = rsym(1.3); lz = rsym(6.2);
    }
  } else {
    lx = rsym(4.2); ly = rsym(1.3); lz = rsym(6.2);
  }

  const srcStr = String(src || '');
  const isIrMsl = /\(IR\)/.test(srcStr);
  const isSamFrag = /SAM|SM-2ER|ESSM|AAS-SAM|고도제한|후폭풍/.test(srcStr);
  const isBullet = /기총|기관포|AAG|CIWS|GSh|M61|GAU|GIAT|DEFA|NR-30|M39|BK-27|Type 23|20mm|23mm|30mm|펄스 레이저/i.test(srcStr);
  if (isIrMsl) {
    lz = -4.5 + rsym(1.2);
    lx = clamp(lx, -2.6, 2.6);
  }

  let primary = 'fuselage';
  if (isSamFrag) {
    const centers = {
      radome:   [0, 0, 7.0],
      cockpit:  [0, 1.1, 3.8],
      fuselage: [0, 0, 0],
      wingL:    [-4.2, 0, -0.8],
      wingR:    [4.2, 0, -0.8],
      engL:     [-1.2, 0, -6.2],
      engR:     [1.2, 0, -6.2],
    };
    const weights = {};
    let wSum = 0, bestW = -1;
    for (const k of Object.keys(centers)) {
      const c = centers[k];
      const distSq = Math.pow(lx - c[0], 2) + Math.pow(ly - c[1], 2) + Math.pow(lz - c[2], 2) + 6.0;
      const w = (k === 'cockpit' ? 0.48 : 1.0) / distSq;
      weights[k] = w;
      wSum += w;
      if (w > bestW) { bestW = w; primary = k; }
    }
    for (const k of Object.keys(weights)) {
      addAirSubsysDmg(W, a, k, amt * 1.32 * (weights[k] / wSum));
    }
  } else {
    if (Math.abs(lx) >= 1.85 && lz > -5.5 && lz < 3.6) {
      primary = lx < 0 ? 'wingL' : 'wingR';
    } else if (lz >= 3.6 && Math.abs(lx) < 1.6) {
      primary = (ly > 0.32 && lz < 6.2) ? 'cockpit' : 'radome';
    } else if (lz >= 1.4 && ly > 0.38 && Math.abs(lx) < 1.15) {
      primary = 'cockpit';
    } else if (lz <= -2.2) {
      primary = lx < 0 ? 'engL' : 'engR';
    } else {
      primary = 'fuselage';
    }

    if (isBullet) {
      // 기총은 조준 부위에 집중 타격(주익 절단·엔진 파손·조종석 파일럿 킬·동체 마무리 효율 극대화)
      addAirSubsysDmg(W, a, primary, amt * 0.96);
      if (primary !== 'fuselage') addAirSubsysDmg(W, a, 'fuselage', amt * 0.24);
    } else {
      // 공대공 미사일: 중앙 동체·조종석 직격 시 즉사 가능, 외곽(주익·엔진·레이돔) 피탄 시 부위 완파 + 동체 손상 억제해 기총 마무리 여지 확보
      const fuseSplash = primary === 'fuselage' ? 0.34 : 0.24;
      addAirSubsysDmg(W, a, primary, amt * 0.82);
      addAirSubsysDmg(W, a, 'fuselage', amt * fuseSplash);
      if (primary === 'engL' || primary === 'engR') {
        addAirSubsysDmg(W, a, primary === 'engL' ? 'wingL' : 'wingR', amt * 0.22);
      } else if (primary === 'radome') {
        addAirSubsysDmg(W, a, 'cockpit', amt * 0.20);
      }
    }

    // 3) 측·후방 피탄 시 난이도별 인접 부위 피해 전이 (적기·아군 AI 전용, 저난이도일수록 전이 확률 높음)
    if (typeof SUBSYS_PROPAGATION !== 'undefined' && amt >= (SUBSYS_PROPAGATION.minAmt || 6)) {
      const isSideOrRear = (
        primary === 'wingL' || primary === 'wingR' ||
        primary === 'engL' || primary === 'engR' ||
        (primary === 'fuselage' && (Math.abs(lx) >= 0.7 || lz <= 1.2))
      );
      if (isSideOrRear && SUBSYS_PROPAGATION.weights && SUBSYS_PROPAGATION.weights[primary]) {
        const dk = (typeof DIFF !== 'undefined' && DIFF.key) || 'normal';
        const pProp = (SUBSYS_PROPAGATION.probByDiff && SUBSYS_PROPAGATION.probByDiff[dk] != null)
          ? SUBSYS_PROPAGATION.probByDiff[dk] : 0.25;
        if (rnd() < pProp) {
          const table = SUBSYS_PROPAGATION.weights[primary];
          let roll = rnd(), picked = table[0][0];
          for (let i = 0; i < table.length; i++) {
            roll -= table[i][1];
            if (roll <= 0) { picked = table[i][0]; break; }
          }
          const frac = (SUBSYS_PROPAGATION.dmgFracMin || 0.45) + rnd() * ((SUBSYS_PROPAGATION.dmgFracMax || 0.65) - (SUBSYS_PROPAGATION.dmgFracMin || 0.45));
          let propDmg = amt * frac;
          // 외곽(주익·엔진) 피탄의 2차 전이 파편이 온전한 동체·조종석을 단발 즉사시키지 않도록 1회 전이 상한 적용 (누적 시 격추 가능)
          if ((picked === 'cockpit' || picked === 'fuselage') && primary !== picked && sys[picked] && sys[picked].dmg < sys[picked].max * 0.30) {
            const cap = Math.max(0, sys[picked].max * 0.82 - sys[picked].dmg);
            propDmg = Math.min(propDmg, cap);
          }
          addAirSubsysDmg(W, a, picked, propDmg);
          a._lastPropagatedTo = picked;
        }
      }
    }
  }

  // AI 공중기 피탄 시 고폭·소이탄 / 미사일 화재(Fire) 발화 판정
  if (typeof tryIgnitePart === 'function' && a.alive) {
    const fm = W._pendingFireMeta;
    const atkUnit = (fm && fm.attacker) || (cred && cred.by === 'player' ? W.player : null);
    if (fm && fm.fireProb > 0) {
      tryIgnitePart(W, a, primary, fm.fireProb, fm.rateNorm, atkUnit, false);
    } else if (!isBullet && amt >= 8) {
      tryIgnitePart(W, a, primary, isIrMsl ? 0.18 : 0.12, 1.0, atkUnit, false);
    }
  }

  updateAirSubsysState(a);
  const airAcSpec = (typeof resolveAirAcSpec === 'function') ? resolveAirAcSpec(a) : (a && a.ac);
  const isRavenAir = !!((airAcSpec && airAcSpec.key === 'adf11f') || (a && (a.model === 'adf11f' || a.ace === 'adf11f')));
  const coreRem = isRavenAir ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
  a.hp = Math.max(1, Math.round((a.hpMax || baseHp) * coreRem));

  if (!isRavenAir && sys.cockpit.dead) {
    a.hp = 0;
    const isUnmanned = !!(a.isUav || a.isM6Uav || a.isSluav || a.isUav45 || a.isX40TlsUav);
    a.pilotKilled = !isUnmanned;
    killAc(W, a, isUnmanned ? `${src} — 제어 코어 완파` : `${src} — 조종석 관통 / 파일럿 킬`);
    return;
  }
  if (sys.fuselage.dead) {
    a.hp = 0;
    killAc(W, a, `${src} — 중앙 동체 완파`);
    return;
  }
  if (sys.wingL.dead && sys.wingR.dead) {
    a.hp = 0;
    killAc(W, a, `${src} — 양측 주익 절단`);
    return;
  }

  const newSubsysBreak = (
    (!prevDead.wingL && sys.wingL.dead) ||
    (!prevDead.wingR && sys.wingR.dead) ||
    (!prevDead.engL && sys.engL.dead) ||
    (!prevDead.engR && sys.engR.dead) ||
    (!prevDead.radome && sys.radome.dead) ||
    (!prevDead.computer && sys.computer.dead)
  );

  // 4) 저피해 조기 사출 기믹 (일반 적기 및 아군 윙맨만 대상 — 네임드 에이스·보스·무인기 제외)
  if (a.alive && typeof tryEarlyEjection === 'function') {
    if (tryEarlyEjection(W, a, amt, src, !isBullet, newSubsysBreak)) return;
  }

  // 플레이어 공격으로 적기 핵심 부위(주익·엔진·레이돔·FCS·RSS 실속)가 새로 완파됐으나 생존(무력화/추락)한 경우 치명타 히트마커 피드백 발동
  if (a.alive && a.kind !== 'wingman' && cred && cred.by === 'player') {
    const newFcsStall = !prevDead.fcsStall && !!a.fcsStall;
    let critTag = null;
    if ((!prevDead.wingL && sys.wingL.dead) || (!prevDead.wingR && sys.wingR.dead)) critTag = 'WING';
    else if (newFcsStall) critTag = 'FCS STALL';
    else if ((!prevDead.engL && sys.engL.dead) || (!prevDead.engR && sys.engR.dead)) critTag = 'ENG';
    else if (!prevDead.radome && sys.radome.dead) critTag = 'RADAR';
    else if (!prevDead.computer && sys.computer.dead) critTag = 'FCS';
    if (critTag) {
      recordHitFeedback(W, { kill: false, crit: true, partTag: critTag });
    }
    if (newFcsStall) {
      msg(W, `적기 FCS 파괴! 정적 불안정(RSS) 기체가 영구 실속 상태로 추락합니다!`, 3.2);
    }
  }
}

function ensureSubsysFires(sys) {
  if (!sys) return null;
  if (!sys.fires) sys.fires = {};
  return sys.fires;
}

function isEngineFuelCut(unit, partKey) {
  if (!unit || !unit.engFuelCut) return false;
  const ac = unit.ac || (typeof resolveAirAcSpec === 'function' ? resolveAirAcSpec(unit) : null);
  const singleEng = !!(ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, unit));
  if (singleEng) return !!unit.engFuelCut.L;
  if (partKey === 'engL') return !!unit.engFuelCut.L;
  if (partKey === 'engR') return !!unit.engFuelCut.R;
  if (typeof partKey === 'string' && /^eng[1-6]$/.test(partKey)) return !!unit.engFuelCut[partKey.slice(3)];
  return false;
}

function getActiveFireParts(unit) {
  const fires = unit && unit.subsys && unit.subsys.fires;
  if (!fires) return [];
  return Object.keys(fires).filter((k) => fires[k] && fires[k].active);
}

function igniteAircraftPart(W, unit, partKey, attacker, isPlayer) {
  if (!unit || !unit.alive || typeof AIR_FIRE_SPEC === 'undefined') return false;
  const sys = isPlayer ? initSubsystems(unit) : initAirSubsystems(unit);
  if (!sys) return false;
  const fires = ensureSubsysFires(sys);
  const ac = unit.ac || (typeof resolveAirAcSpec === 'function' ? resolveAirAcSpec(unit) : null);
  const singleEng = !!(ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, unit));
  let pk = partKey;
  if (singleEng && pk === 'engR') pk = 'engL';
  if (AIR_FIRE_SPEC.partBurnRatioPerSec[pk] == null) return false;
  if (fires[pk] && fires[pk].active) return false;
  fires[pk] = {
    active: true,
    t: 0,
    tickT: AIR_FIRE_SPEC.tickInterval || 2.0,
    intensity: 1.0,
    attacker: attacker || null,
  };
  const label = (typeof SUBSYS_LABELS !== 'undefined' && SUBSYS_LABELS[pk]) ? SUBSYS_LABELS[pk] : pk;
  if (isPlayer) {
    if (pk === 'engL' || pk === 'engR') {
      const engLabel = singleEng ? 'ENGINE' : (pk === 'engL' ? 'LEFT ENGINE' : 'RIGHT ENGINE');
      call(W, `🔥 ${engLabel} FIRE! [Shift+F] 소화기(엔진포기) / [Shift+1·2] 연료차단`, '#ff3318');
      msg(W, `화재 경고! ${label}에 불이 붙었습니다! [Shift+F] 엔진 소화기(즉시 소화·엔진 포기) 또는 [Shift+1/2] 연료 차단 후 저확률 자연 소화를 시도하세요!`, 5.5);
    } else {
      call(W, `🔥 FIRE: ${label}!`, '#ff5522');
      msg(W, `기체 화재 발생: ${label}! 주위 부위로 화염이 확산되고 연료가 급속 연소합니다!`, 4.5);
    }
  } else if (attacker && W && attacker === W.player && unit.side === 1) {
    call(W, `🔥 TARGET ON FIRE (${label})`, '#ff8833');
  }
  return true;
}

function tryIgnitePart(W, unit, partKey, baseFireProb, rateNorm, attacker, isPlayer) {
  if (!unit || !unit.alive || typeof AIR_FIRE_SPEC === 'undefined') return false;
  if (!(baseFireProb > 0)) return false;
  const mulKey = (typeof partKey === 'string' && /^eng[1-6]$/.test(partKey)) ? 'engL' : partKey;
  const mul = (AIR_FIRE_SPEC.partIgnitionMul && AIR_FIRE_SPEC.partIgnitionMul[mulKey]) || 0;
  if (!(mul > 0)) return false;
  const rn = rateNorm != null ? rateNorm : 1.0;
  const prob = clamp(baseFireProb * rn * mul, 0, 0.85);
  if (rnd() < prob) {
    return igniteAircraftPart(W, unit, partKey, attacker, isPlayer);
  }
  return false;
}

function triggerPlayerEngineExtinguisher(W, P) {
  if (!P || !P.alive) return false;
  const sys = initSubsystems(P);
  const fires = ensureSubsysFires(sys);
  const slots = getEngineSlotKeys(P);
  const burningSlots = slots.filter((s) => {
    const pk = engSlotToPartKey(s);
    return fires[pk] && fires[pk].active;
  });
  if (!burningSlots.length) {
    msg(W, '소화할 엔진 화재가 없습니다.', 2.0);
    return false;
  }
  const singleEng = slots.length === 1;
  if (!P.engExtinguished) P.engExtinguished = { L: false, R: false };
  if (!P.engFuelCut) P.engFuelCut = { L: false, R: false };
  const extNames = [];
  for (const s of burningSlots) {
    const ek = engSlotToPartKey(s);
    delete fires[ek];
    if (singleEng) {
      P.engExtinguished.L = true;
      P.engExtinguished.R = true;
      for (const k2 of ['engL', 'engR']) {
        if (sys[k2]) { sys[k2].dmg = sys[k2].max; sys[k2].ratio = 1; sys[k2].sev = 1; sys[k2].dead = true; }
      }
      extNames.push('단발 엔진');
    } else {
      P.engExtinguished[s] = true;
      P.engFuelCut[s] = true;
      if (sys[ek]) { sys[ek].dmg = sys[ek].max; sys[ek].ratio = 1; sys[ek].sev = 1; sys[ek].dead = true; }
      extNames.push(getEngineSlotLabel(P, s));
    }
  }
  syncMultiEngineAggregates(P);
  const inopL = !!(sys.engL.dead || P.engExtinguished.L || (P.engExploded && P.engExploded.L));
  const inopR = !!(sys.engR.dead || P.engExtinguished.R || (P.engExploded && P.engExploded.R));
  if (inopL && inopR && checkRavenCatastrophicDetach(W, P, 'RAW-F 양발 엔진 소화 정지')) return true;
  call(W, `HALON DISCHARGED — ${extNames.join('·')} 화재 진압 (해당 엔진 영구 정지)`, '#55e5ff');
  msg(W, `엔진 할론 소화기 작동! ${extNames.join(', ')} 화재를 즉시 진압했으나 해당 엔진은 영구 정지되었습니다 (기지 착륙 수리 시 복구).`, 5.0);
  return true;
}

function getPlayerEngineRestartRisk(P, side) {
  const s = resolveEngineSlotArg(P, side) || 'L';
  const partKey = engSlotToPartKey(s);
  const fireSec = (P && P.engFireSec && P.engFireSec[s]) || 0;
  const fires = P && P.subsys && P.subsys.fires;
  const isStillBurning = !!(fires && fires[partKey] && fires[partKey].active);
  if (typeof getEngineRestartRiskSpec === 'function') {
    return getEngineRestartRiskSpec(fireSec, isStillBurning);
  }
  return { tier: 'NONE', col: '#7dff8a', reigniteProb: 0, explodeProb: 0, totalFailProb: 0, fireSec, burning: isStillBurning };
}

function computeEngineThermalDegradation(fireSec) {
  const td = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.thermalDegradation) || {
    baseThrustLoss: 0.10, thrustLossPerSec: 0.018, minThrustMul: 0.52, abLockSec: 8.0,
    baseFuelPenalty: 0.15, fuelPenaltyPerSec: 0.025, maxFuelMul: 1.65,
    baseVibAmp: 0.018, vibAmpPerSec: 0.0032, maxVibAmp: 0.082,
  };
  const t = Math.max(0.1, Number(fireSec) || 0.1);
  const thrustMul = clamp(1 - (td.baseThrustLoss + t * td.thrustLossPerSec), td.minThrustMul, 0.95);
  const fuelMul = clamp(1 + td.baseFuelPenalty + t * td.fuelPenaltyPerSec, 1.05, td.maxFuelMul);
  const vibAmp = clamp(td.baseVibAmp + t * td.vibAmpPerSec, td.baseVibAmp, td.maxVibAmp);
  const abLocked = t >= td.abLockSec;
  const severity = clamp(t / 20, 0.08, 1.0);
  return { fireSec: t, severity, thrustMul, fuelMul, vibAmp, abLocked };
}

function triggerUncontainedEngineExplosion(W, P, side) {
  const sys = initSubsystems(P);
  const fires = ensureSubsysFires(sys);
  const engCnt = getPlayerEngineCount(P);
  const singleEng = engCnt <= 1;
  const s = resolveEngineSlotArg(P, side) || 'L';
  const ek = engSlotToPartKey(s);
  const isLeftSide = s === 'L' || (engCnt >= 3 && parseInt(s, 10) <= Math.floor(engCnt / 2));
  const oppEk = engCnt >= 3 ? null : (s === 'L' ? 'engR' : 'engL');
  const adjWing = isLeftSide ? 'wingL' : 'wingR';
  if (!P.engExploded) P.engExploded = { L: false, R: false };
  if (!P.engFuelCut) P.engFuelCut = { L: false, R: false };
  if (!P.engSpoolT) P.engSpoolT = { L: 0, R: 0 };

  delete fires[ek];
  P.engFuelCut[s] = true;
  P.engSpoolT[s] = 0;
  if (singleEng) {
    P.engExploded.L = true;
    P.engExploded.R = true;
    for (const k2 of ['engL', 'engR']) {
      if (sys[k2]) { sys[k2].dmg = sys[k2].max; sys[k2].ratio = 1; sys[k2].sev = 1; sys[k2].dead = true; }
    }
  } else {
    P.engExploded[s] = true;
    if (sys[ek]) { sys[ek].dmg = sys[ek].max; sys[ek].ratio = 1; sys[ek].sev = 1; sys[ek].dead = true; }
    syncMultiEngineAggregates(P);
  }

  // 비격납 엔진 폭발(Uncontained Failure): 인접 부위 고정 폭압 피해 (이미 손상된 기체는 즉사 가능)
  const bl = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.uncontainedBlast) || {
    fuselageRatio: 0.48, wingRatio: 0.38, computerRatio: 0.25, oppEngRatio: 0.22, fuselageFireProb: 0.55,
  };
  if (sys.fuselage && !sys.fuselage.dead) addSubsysDmg(W, P, 'fuselage', sys.fuselage.max * bl.fuselageRatio);
  if (sys[adjWing] && !sys[adjWing].dead) addSubsysDmg(W, P, adjWing, sys[adjWing].max * bl.wingRatio);
  if (sys.computer && !sys.computer.dead) addSubsysDmg(W, P, 'computer', sys.computer.max * bl.computerRatio);
  if (!singleEng && oppEk && sys[oppEk] && !sys[oppEk].dead) addSubsysDmg(W, P, oppEk, sys[oppEk].max * bl.oppEngRatio);
  if (P.ac && P.ac.key === 'adf11f' && P.ravenCoreDetached) return;
  const inopL = !!(sys.engL.dead || (P.engExtinguished && P.engExtinguished.L) || P.engExploded.L);
  const inopR = !!(sys.engR.dead || (P.engExtinguished && P.engExtinguished.R) || P.engExploded.R);
  if (inopL && inopR && checkRavenCatastrophicDetach(W, P, 'RAW-F 양발 엔진 폭발 불능')) return;

  // 폭발 충격(자세 요동) 및 3D 폭발 화구 FX
  if (P.w) {
    P.w[0] += rsym(0.55);
    P.w[1] += (isLeftSide ? -0.45 : 0.45);
    P.w[2] += (isLeftSide ? 0.65 : -0.65);
  }
  if (W && W.fx && P.pos) {
    const rVec = P.r || [1, 0, 0], uVec = P.u || [0, 1, 0], fVec = P.f || [0, 0, 1];
    const lx = singleEng ? 0 : (isLeftSide ? -1.25 : 1.25);
    const fxPos = [
      P.pos[0] + rVec[0] * lx + uVec[0] * (-0.10) + fVec[0] * (-5.6),
      P.pos[1] + rVec[1] * lx + uVec[1] * (-0.10) + fVec[1] * (-5.6),
      P.pos[2] + rVec[2] * lx + uVec[2] * (-0.10) + fVec[2] * (-5.6),
    ];
    W.fx.push({ type: 'boom', pos: fxPos, t: 0, big: true });
  }

  const label = getEngineSlotLabel(P, s);
  call(W, `💥 UNCONTAINED ENGINE FAILURE — ${label} 폭발!`, '#ff2211');
  msg(W, `치명적 사고! ${label} 재시동 중 비격납 터빈 폭발 발생! 엔진 영구 완파 및 동체·인접 주익에 심대한 폭압 피해!`, 5.5);

  const isRavenAc = !!(P.ac && P.ac.key === 'adf11f');
  const coreRem = isRavenAc ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
  P.hp = Math.max(1, Math.round(P.ac.hp * coreRem));
  if (sys.fuselage.dead || (!isRavenAc && sys.cockpit.dead) || (sys.wingL.dead && sys.wingR.dead)) {
    P.hp = 0;
    killAc(W, P, `${label} 재시동 비격납 폭발 — 동체 완파`);
    return;
  }
  if (rnd() < (bl.fuselageFireProb || 0.55)) {
    igniteAircraftPart(W, P, 'fuselage', null, true);
  }
}

function togglePlayerEngineFuelCut(W, P, side, opts) {
  if (!P || !P.alive) return false;
  const engCnt = getPlayerEngineCount(P);
  const s = resolveEngineSlotArg(P, side);
  if (!s) return false;
  const ek = engSlotToPartKey(s);
  if (!P.engFuelCut) P.engFuelCut = { L: false, R: false };
  if (!P.engExtinguished) P.engExtinguished = { L: false, R: false };
  if (!P.engExploded) P.engExploded = { L: false, R: false };
  if (!P.engFireSec) P.engFireSec = { L: 0, R: 0 };
  if (!P.engThermalDmg) P.engThermalDmg = { L: null, R: null };
  if (!P.engSpoolT) P.engSpoolT = { L: 0, R: 0 };
  if (P.engExploded[s]) {
    msg(W, `${getEngineSlotLabel(P, s)}: 비격납 폭발로 완파된 엔진은 공중 재시동할 수 없습니다 (기지 수리 필요).`, 3.0);
    return false;
  }
  if (P.engExtinguished[s]) {
    msg(W, `${getEngineSlotLabel(P, s)}: 소화기로 영구 정지된 엔진은 공중 재시동할 수 없습니다 (기지 수리 필요).`, 3.0);
    return false;
  }
  const label = getEngineSlotLabel(P, s);
  const cutHint = engCnt <= 1 ? '[Shift+1]' : (engCnt === 2 ? '[Shift+1/2]' : `[Shift+1~${engCnt}]`);
  P.engFuelCut[s] = !P.engFuelCut[s];
  if (P.engFuelCut[s]) {
    P.engSpoolT[s] = 0;
    P.lastEngRestartOutcome = { side: s, outcome: 'cut', risk: getPlayerEngineRestartRisk(P, s) };
    call(W, `${label} 연료 차단 — 추력 정지 (엔진 화재 자연 소화 허용)`, '#ffbb44');
    msg(W, `${label} 연료 공급 차단! 추력이 정지되며, 엔진 화재 시 저확률 자연 소화 판정이 활성화됩니다.`, 3.8);
    return true;
  }

  // 연료 재공급(공중 재시동 시도): 화재 누적 노출 이력이 있으면 위험도 판정 수행!
  const risk = getPlayerEngineRestartRisk(P, s);
  const fireSec = P.engFireSec[s] || 0;
  if (fireSec > 0 || risk.burning) {
    const roll = (opts && typeof opts.roll === 'number') ? opts.roll : rnd();
    if (roll < risk.explodeProb) {
      triggerUncontainedEngineExplosion(W, P, s);
      P.lastEngRestartOutcome = { side: s, outcome: 'exploded', risk };
      return false;
    }
    if (roll < risk.explodeProb + risk.reigniteProb) {
      const addSec = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.reigniteExposureAddSec) || 2.5;
      const dmgRatio = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.reigniteEngDmgRatio) || 0.12;
      P.engFireSec[s] = fireSec + addSec;
      const sys = initSubsystems(P);
      if (sys && sys[ek] && !sys[ek].dead) addSubsysDmg(W, P, ek, sys[ek].max * dmgRatio);
      P.engSpoolT[s] = 0;
      igniteAircraftPart(W, P, ek, null, true);
      call(W, `🔥 ENGINE FIRE REIGNITED — ${label} 재시동 중 화재 재발!`, '#ff3318');
      msg(W, `${label} 재시동 실패! 잔열에 연료가 점화되어 화재가 재발했습니다! 즉시 [Shift+F] 소화기 또는 ${cutHint} 연료 차단을 실행하세요!`, 5.0);
      P.lastEngRestartOutcome = { side: s, outcome: 'reignited', risk };
      return true;
    }
    // 생존 재시동 성공 → 영구 열손상 후유증 확정 (추력 감소 · AB 봉인 · 지속 진동 · 연비 악화)
    const td = computeEngineThermalDegradation(fireSec);
    const prev = P.engThermalDmg[s];
    P.engThermalDmg[s] = prev
      ? {
          fireSec: Math.max(prev.fireSec, td.fireSec),
          severity: Math.max(prev.severity, td.severity),
          thrustMul: Math.min(prev.thrustMul, td.thrustMul),
          fuelMul: Math.max(prev.fuelMul, td.fuelMul),
          vibAmp: Math.max(prev.vibAmp, td.vibAmp),
          abLocked: !!(prev.abLocked || td.abLocked),
        }
      : td;
    const spool = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.extinguisherSpoolRestartSec) || 3.5;
    P.engSpoolT[s] = spool;
    const abNote = P.engThermalDmg[s].abLocked ? ' · AB 봉인' : '';
    call(W, `${label} 재시동 성공 (열손상: 추력↓·진동·연비악화${abNote})`, '#ffaa44');
    msg(W, `${label} 공중 재시동 성공! 화염 열손상으로 출력 감소·기체 진동·연비 악화가 지속됩니다${abNote} (기지 수리 시 복구).`, 4.8);
    P.lastEngRestartOutcome = { side: s, outcome: 'degraded', risk, thermal: P.engThermalDmg[s] };
    return true;
  }

  // 화재 이력 없는 깨끗한 엔진 재시동
  const spool = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.extinguisherSpoolRestartSec) || 3.5;
  P.engSpoolT[s] = spool;
  P.lastEngRestartOutcome = { side: s, outcome: 'clean', risk };
  call(W, `${label} 연료 재공급 — 엔진 재시동 (${spool.toFixed(1)}s 스풀업)`, '#66ffaa');
  msg(W, `${label} 연료 밸브 개방! ${spool.toFixed(1)}초 동안 출력이 회복됩니다.`, 3.0);
  return true;
}

function stepAircraftFires(W, unit, dt, isPlayer) {
  if (!unit || !unit.alive || typeof AIR_FIRE_SPEC === 'undefined') return;
  const sys = unit.subsys;
  if (!sys || !sys.fires) {
    if (isPlayer) unit.fireFuelBurnLbPerSec = 0;
    return;
  }
  const activeKeys = Object.keys(sys.fires).filter((k) => sys.fires[k] && sys.fires[k].active);
  if (!activeKeys.length) {
    if (isPlayer) unit.fireFuelBurnLbPerSec = 0;
    return;
  }
  const ac = unit.ac || (typeof resolveAirAcSpec === 'function' ? resolveAirAcSpec(unit) : null);
  const singleEng = !!(ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, unit));
  const addDmgFn = isPlayer ? addSubsysDmg : addAirSubsysDmg;
  const rVec = unit.r || [1, 0, 0], uVec = unit.u || [0, 1, 0], fVec = unit.f || [0, 0, 1];
  const spdKt = V.len(unit.vel || ZERO) * 1.944;
  const isWetWeather = (W.weather === 'rain' || W.weather === 'storm');
  let totalFuelBurnLbPerSec = 0;
  let lastAttacker = null;

  for (const partKey of activeKeys) {
    const f = sys.fires[partKey];
    if (!f || !f.active) continue;
    if (f.attacker) lastAttacker = f.attacker;
    f.t += dt;
    f.tickT -= dt;

    const isEng = isEnginePartKey(partKey);
    const fuelCut = isEng && isEngineFuelCut(unit, partKey);
    const intensityMul = fuelCut ? 0.45 : 1.0;
    const burnSpecKey = (isEng && partKey !== 'engL' && partKey !== 'engR') ? 'engL' : partKey;
    const baseRate = AIR_FIRE_SPEC.partBurnRatioPerSec[burnSpecKey] || 0.02;

    // 0) 엔진 화재 지속 시간 누적 (재시동 시 폭발·재발화 확률 및 열손상 후유증 산정 기준)
    if (isEng) {
      if (!unit.engFireSec) unit.engFireSec = { L: 0, R: 0 };
      const expMul = fuelCut ? ((AIR_FIRE_SPEC.fireExposureCutMul != null) ? AIR_FIRE_SPEC.fireExposureCutMul : 0.35) : 1.0;
      const sideK = singleEng ? 'L' : engPartKeyToSlot(partKey);
      unit.engFireSec[sideK] = (unit.engFireSec[sideK] || 0) + dt * expMul;
    }

    // 1) 발화 부위 자체 지속 피해
    const pt = sys[partKey];
    if (pt && !pt.dead) {
      addDmgFn(W, unit, partKey, pt.max * baseRate * intensityMul * dt);
    }

    // 2) 인접 부위 화염/열 확산 피해
    const adjSpecKey = (isEng && partKey !== 'engL' && partKey !== 'engR')
      ? (parseInt(partKey.slice(3), 10) <= Math.floor(getPlayerEngineCount(unit) / 2) ? 'engL' : 'engR')
      : partKey;
    const adjs = (AIR_FIRE_SPEC.adjacentParts && AIR_FIRE_SPEC.adjacentParts[adjSpecKey]) || [];
    for (const adjKey of adjs) {
      if (singleEng && adjKey === 'engR') continue;
      const apt = sys[adjKey];
      if (apt && !apt.dead) {
        addDmgFn(W, unit, adjKey, apt.max * baseRate * (AIR_FIRE_SPEC.spreadRatio || 0.40) * intensityMul * dt);
      }
    }

    // 3) 동체/엔진/주익 화재 연료 급속 연소 (기존 연료 누출보다 훨씬 빠름!)
    if (isPlayer && unit.fuel > 0) {
      const fRates = AIR_FIRE_SPEC.fuelBurnRatioPerSec || {};
      const fRate = isEng ? (fuelCut ? (fRates.engCut || 0.002) : (fRates[partKey] || 0.016)) : (fRates[partKey] || 0);
      if (fRate > 0) {
        const acFuelMax = (ac && ac.fuelLb) || 7000;
        const lbPerSec = acFuelMax * fRate;
        totalFuelBurnLbPerSec += lbPerSec;
        unit.fuel = Math.max(0, unit.fuel - lbPerSec * dt);
      }
    }

    // 4) AI 쌍발기 엔진 화재 시 3.5초 경과 후 해당 엔진 연료 차단 시도
    if (!isPlayer && isEng && !singleEng && !fuelCut && f.t >= 3.5) {
      if (!unit.engFuelCut) unit.engFuelCut = { L: false, R: false };
      unit.engFuelCut[partKey === 'engL' ? 'L' : 'R'] = true;
    }

    // 5) 부위 로컬 좌표 기준 3D 화염/흑연 파티클 방출 (~15Hz)
    if (unit.pos && (((f.t * 15) | 0) !== (((f.t - dt) * 15) | 0))) {
      const offMap = AIR_FIRE_SPEC.partLocalOffset || {};
      const off = (singleEng && partKey === 'engL') ? [0, -0.10, -5.8] : (offMap[partKey] || [0, 0.2, -1]);
      const fxPos = [
        unit.pos[0] + rVec[0] * off[0] + uVec[0] * off[1] + fVec[0] * off[2],
        unit.pos[1] + rVec[1] * off[0] + uVec[1] * off[1] + fVec[1] * off[2],
        unit.pos[2] + rVec[2] * off[0] + uVec[2] * off[1] + fVec[2] * off[2],
      ];
      if (W.fx && W.fx.length < 480) {
        W.fx.push({
          type: 'fireFlame',
          pos: fxPos,
          vel: V.add(V.mul(unit.vel || ZERO, 0.22), [rsym(2.2), 2.5 + rnd() * 3.0, rsym(2.2)]),
          t: 0,
          dur: 0.48,
          scale: (partKey === 'fuselage' || isEng) ? 1.25 : 0.85,
          fuelCut,
          partKey,
        });
      }
    }

    // 6) 주기적 자동 소화 판정 (2.0초 틱)
    // 단, 엔진 화재는 연료가 공급 중인 한 절대 자동 소화 불가(0%)! 연료 차단 시에만 낮은 확률 돌파 가능!
    if (f.tickT <= 0) {
      f.tickT += (AIR_FIRE_SPEC.tickInterval || 2.0);
      const probs = AIR_FIRE_SPEC.autoExtinguishProb || {};
      let extProb = 0;
      if (isEng) {
        extProb = fuelCut ? (probs.engFuelCut != null ? probs.engFuelCut : 0.12) : (probs.engActive != null ? probs.engActive : 0.00);
      } else {
        extProb = probs[partKey] != null ? probs[partKey] : 0.14;
      }
      if (extProb > 0) {
        if (spdKt >= (AIR_FIRE_SPEC.highSpeedDiveKt || 450)) extProb += (AIR_FIRE_SPEC.highSpeedBonus || 0.06);
        if (isWetWeather) extProb += (AIR_FIRE_SPEC.rainBonus || 0.06);
        if (rnd() < clamp(extProb, 0, 0.92)) {
          delete sys.fires[partKey];
          const label = (typeof SUBSYS_LABELS !== 'undefined' && SUBSYS_LABELS[partKey]) ? SUBSYS_LABELS[partKey] : partKey;
          if (isPlayer) {
            call(W, `FIRE EXTINGUISHED — ${label}`, '#55ff99');
            msg(W, isEng
              ? `${label} 화재가 자연 소화되었습니다! [Shift+1/2]로 연료를 다시 공급해 엔진을 재시동할 수 있습니다.`
              : `${label} 화재가 소화되었습니다!`, 4.0);
          }
          continue;
        }
      }
    }
  }

  if (isPlayer) {
    unit.fireFuelBurnLbPerSec = totalFuelBurnLbPerSec;
    const isRavenAc = !!(unit.ac && unit.ac.key === 'adf11f');
    const coreRem = isRavenAc ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
    unit.hp = Math.max(1, Math.round(unit.ac.hp * coreRem));
    if (isRavenAc) {
      if (!unit.ravenCoreDetached && (sys.cockpit.ratio >= 0.60 || sys.cockpit.dead)) {
        if (typeof triggerRavenCoreDetach === 'function') {
          triggerRavenCoreDetach(W, unit, '기체 화재 연소 — 광학 코어 모듈 중파');
        }
      } else if (sys.fuselage.dead) {
        unit.hp = 0;
        killAc(W, unit, '기체 화재 연소 — 중앙 동체 완파 및 폭발');
      } else if (sys.wingL.dead && sys.wingR.dead) {
        unit.hp = 0;
        killAc(W, unit, '기체 화재 연소 — 양측 주익 완파');
      }
    } else if (sys.cockpit.dead) {
      unit.hp = 0;
      killAc(W, unit, '기체 화재 연소 — 조종석 완파');
    } else if (sys.fuselage.dead) {
      unit.hp = 0;
      killAc(W, unit, '기체 화재 연소 — 중앙 동체 완파 및 폭발');
    } else if (sys.wingL.dead && sys.wingR.dead) {
      unit.hp = 0;
      killAc(W, unit, '기체 화재 연소 — 양측 주익 완파');
    }
  } else {
    updateAirSubsysState(unit);
    const isRavenAir = !!(ac && ac.key === 'adf11f');
    const baseHp = Math.max(85, unit.hpMax || unit.hp || (ac && ac.hp) || 100);
    const coreRem = isRavenAir ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
    unit.hp = Math.max(1, Math.round(baseHp * coreRem));
    if ((!isRavenAir && sys.cockpit.dead) || sys.fuselage.dead || (sys.wingL.dead && sys.wingR.dead)) {
      if (!unit.cred && lastAttacker && lastAttacker === W.player) {
        unit.cred = { by: 'player', type: 'gun' };
      }
      unit.hp = 0;
      killAc(W, unit, '기체 화재 연소 격추');
    }
  }
}

function isEarlyEjectEligible(a) {
  if (!a || !a.alive) return false;
  if (a.kind !== 'escort' && a.kind !== 'bomber' && a.kind !== 'wingman') return false;
  if (a.ace || a.isX40 || a.isAdfx02 || a.isAquila || a.isKhan || a.isMolido || a.werewolfId) return false;
  if (a.isUav || a.isM6Uav || a.isSluav || a.isUav45 || a.isX40TlsUav || a.isAasPart || a.isSubPart || a.isBfmDrone || a.isPatrol) return false;
  return true;
}

function tryEarlyEjection(W, a, amt, src, isHeavy, newSubsysBreak) {
  if (!isEarlyEjectEligible(a)) return false;
  if (a.crippledSpin || a.fcsStall || a.flameout) return false;
  const cfg = typeof EARLY_EJECT_SPEC !== 'undefined' ? EARLY_EJECT_SPEC : {
    cooldown: 1.5, minAmt: 8, minHpFrac: 0.30, maxHpFrac: 0.96,
    enemyHeavyProb: 0.07, enemyLightProb: 0.035, wingHeavyProb: 0.065, wingLightProb: 0.045, subsysBreakBonus: 0.025,
  };
  if (amt < (cfg.minAmt || 8)) return false;
  const hpFrac = (a.hp || 0) / Math.max(1, a.hpMax || 100);
  if (hpFrac < (cfg.minHpFrac || 0.30) || hpFrac > (cfg.maxHpFrac || 0.96)) return false;
  if (a._ejectCheckT != null && (W.t - a._ejectCheckT) < (cfg.cooldown || 1.5)) return false;
  a._ejectCheckT = W.t;

  const isWing = a.kind === 'wingman';
  let prob = isWing
    ? (isHeavy ? cfg.wingHeavyProb : cfg.wingLightProb)
    : (isHeavy ? cfg.enemyHeavyProb : cfg.enemyLightProb);
  if (newSubsysBreak) prob += (cfg.subsysBreakBonus || 0.025);
  if (rnd() >= prob) return false;

  a.ejected = true;
  a.pilotKilled = false;
  a.hp = 0;
  killAc(W, a, `${src || '위협 감지'} — 긴급 조기 사출`);
  return true;
}

function stepDebris(W, dt) {
  if (!W || !W.debris || !W.debris.length) return;
  const cfg = typeof DEBRIS_SPEC !== 'undefined' ? DEBRIS_SPEC : { drag: 0.045 };
  const dragK = cfg.drag || 0.045;
  const P = W.player;
  const victims = [
    ...(P && P.alive && !P.onGround ? [P] : []),
    ...(W.bombers || []).filter((u) => u && u.alive && !u.isAasPart && !u.isSubPart && !u.isXanxusPart && !u.isChandelierPart && !u.isStonehengePart),
    ...(W.escorts || []).filter((u) => u && u.alive && !u.isBfmDrone),
    ...(W.wingmen || []).filter((w) => w && w.alive && !w.gs),
    ...(W.patrols || []).filter((p) => p && p.alive),
  ];

  for (const d of W.debris) {
    if (!d.alive) continue;
    d.t += dt;
    if (d.t >= d.life) { d.alive = false; continue; }
    const p0 = d.pos.slice();
    const dragMul = Math.max(0.2, 1 - dragK * dt);
    d.vel[0] *= dragMul;
    d.vel[2] *= dragMul;
    d.vel[1] = d.vel[1] * dragMul - G0 * dt;
    d.pos = V.madd(d.pos, d.vel, dt);

    if (((d.t * 22) | 0) !== (((d.t - dt) * 22) | 0)) {
      d.trail.push(d.pos.slice());
      if (d.trail.length > 26) d.trail.shift();
    }

    // 지면 충돌 소멸
    if (d.pos[1] <= terrainH(d.pos[0], d.pos[2]) + 1.5) {
      d.alive = false;
      W.fx.push({ type: 'boom', pos: d.pos.slice(), t: 0.25, big: false });
      continue;
    }

    // 다른 항공기와의 공중 선분 충돌 판정
    for (const v of victims) {
      if (!v.alive || v.id === d.sourceId) continue;
      const hitR = (d.radius || 7.5) + (v.radius || 6);
      const d0 = V.sub(v.pos, p0);
      const sc = segClosest(d0, V.sub(v.vel || [0, 0, 0], d.vel), dt);
      if (sc.dist <= hitR) {
        d.alive = false;
        W.fx.push({ type: 'boom', pos: v.pos.slice(), t: 0, big: true });
        if (v.kind === 'player') {
          if (!W.god) {
            killAc(W, v, '대형기 폭발 잔해 공중 충돌');
          }
        } else {
          v._debrisChainDepth = d.chainDepth || 1;
          v._lastHitFromDir = V.len(d.vel) > 0.1 ? V.norm(V.mul(d.vel, -1)) : null;
          if (d.cred && d.cred.by === 'player' && v.side === 1) {
            v.cred = Object.assign({}, d.cred, { type: d.cred.type || 'debris' });
            v.pDmg = v.pDmg || {};
            v.pDmg.player = Math.max(v.pDmg.player || 0, v.hpMax || 100);
            call(W, 'CHAIN KILL — DEBRIS IMPACT!', '#7dff8a');
          }
          killAc(W, v, '폭격기 잔해 충돌 (연쇄 격추)');
        }
        break;
      }
    }
  }
}

function stepFallingMidAirCollisions(W, dt) {
  if (!W) return;
  const P = W.player;
  const fallers = [
    ...(W.escorts || []).filter((u) => u && u.alive && !u.isBfmDrone && (u.crippledSpin || u.fcsStall || u.flameout)),
    ...(W.wingmen || []).filter((w) => w && w.alive && !w.gs && (w.crippledSpin || w.fcsStall || w.flameout)),
  ];
  if (!fallers.length) return;

  const others = [
    ...(P && P.alive && !P.onGround ? [P] : []),
    ...(W.escorts || []).filter((u) => u && u.alive && !u.isBfmDrone),
    ...(W.bombers || []).filter((u) => u && u.alive && !u.isAasPart && !u.isSubPart && !u.isXanxusPart && !u.isChandelierPart && !u.isStonehengePart),
    ...(W.wingmen || []).filter((w) => w && w.alive && !w.gs),
    ...(W.patrols || []).filter((p) => p && p.alive),
  ];

  for (const u of fallers) {
    if (!u.alive) continue;
    for (const v of others) {
      if (!v.alive || v.id === u.id) continue;
      const hitR = (u.radius || 6) + (v.radius || 6) + 2;
      const d0 = V.sub(v.pos, u.pos);
      const sc = segClosest(d0, V.sub(v.vel || [0, 0, 0], u.vel || [0, 0, 0]), dt);
      if (sc.dist <= hitR) {
        W.fx.push({ type: 'boom', pos: v.pos.slice(), t: 0, big: true });
        if (v.kind === 'player') {
          if (!W.god) {
            killAc(W, v, u.kind === 'wingman' ? '추락 아군기와 공중 충돌' : '추락 적기와 공중 충돌');
          }
          if (u.alive) killAc(W, u, '플레이어와 공중 충돌');
        } else {
          if (u.cred && u.cred.by === 'player' && v.side === 1) {
            v.cred = Object.assign({}, u.cred);
            v.pDmg = v.pDmg || {};
            v.pDmg.player = Math.max(v.pDmg.player || 0, v.hpMax || 100);
            call(W, 'MID-AIR COLLISION — CHAIN KILL!', '#7dff8a');
          }
          if (v.kind === 'bomber' && u.vel && V.len(u.vel) > 0.1) {
            v._lastHitFromDir = V.norm(V.mul(u.vel, -1));
          }
          killAc(W, v, '추락 기체 공중 충돌 (연쇄 격추)');
          if (u.alive) killAc(W, u, '추락 중 공중 충돌');
        }
        break;
      }
    }
  }
}

function stepAirDamageFx(W, dt) {
  if (!W || !W.fx) return;
  const units = [...(W.bombers || []), ...(W.escorts || []), ...(W.wingmen || [])];
  for (const a of units) {
    if (!a || !a.alive || !a.subsys) continue;
    const sys = a.subsys;
    const maxDmg = Math.max(sys.engL.ratio, sys.engR.ratio, sys.fuselage.ratio, sys.wingL.ratio, sys.wingR.ratio);
    const hasFire = sys.engL.dead || sys.engR.dead || sys.wingL.dead || sys.wingR.dead || sys.fuselage.ratio >= 0.65;
    if (maxDmg < 0.35 && !hasFire && !a.crippledSpin && !a.flameout) continue;
    a.smokeAcc = (a.smokeAcc || 0) + dt;
    const interval = hasFire ? 0.08 : 0.14;
    if (a.smokeAcc < interval) continue;
    a.smokeAcc = 0;
    if (W.fx.length >= 240) continue;
    const af = a.f || [0, 0, 1], ar = a.r || [1, 0, 0];
    let emitPos = V.madd(a.pos, af, -5.5);
    if (sys.wingL.dead && !sys.engL.dead && !sys.engR.dead) emitPos = V.madd(a.pos, ar, -2.4);
    else if (sys.wingR.dead && !sys.engL.dead && !sys.engR.dead) emitPos = V.madd(a.pos, ar, 2.4);
    else if (sys.engL.dead && !sys.engR.dead) emitPos = V.add(V.madd(a.pos, af, -6.5), V.mul(ar, -1.2));
    else if (sys.engR.dead && !sys.engL.dead) emitPos = V.add(V.madd(a.pos, af, -6.5), V.mul(ar, 1.2));
    W.fx.push({
      type: 'dmgSmoke',
      pos: [emitPos[0] + rsym(0.8), emitPos[1] + rsym(0.8), emitPos[2] + rsym(0.8)],
      t: 0,
      dur: hasFire ? 1.5 : 1.15,
      r0: hasFire ? 2.6 : 1.8,
      r1: hasFire ? 15 : 10,
      dark: hasFire ? 0.85 : 0.62,
    });
    if (hasFire && W.fx.length < 240) {
      W.fx.push({
        type: 'dmgFire',
        pos: emitPos.slice(),
        t: 0,
        dur: 0.28,
        r0: 2.2,
        r1: 5.8,
      });
    }
  }
}

function getActiveCarrierPos(W) {
  if (!W) return null;
  if (W.mission === 5.5 && typeof MISSION45 !== 'undefined') return MISSION45.carrierPos;
  if (W.mission === 8 && W.carrier && W.carrier.alive) return W.carrier.pos;
  return null;
}

function awardEquippedWeaponMasteryBonus(W, P, bonusPts) {
  if (!P || !P.ac || !bonusPts) return [];
  if (typeof MASTERY_CFG === 'undefined' || !MASTERY_CFG.count || typeof MASTERY_KILLS === 'undefined') return [];
  const equippedFams = new Set();
  if (P.slot1 === 'mica_ir' || P.slot1 === 'mica_ir_ng') equippedFams.add('mica_ir');
  if (P.slot2 === 'mica_em' || P.slot2 === 'mica_em_ng') equippedFams.add('mica_em');
  else if (P.slot2 === 'aim120d' || P.slot2 === 'r77m' || (P.st && P.st.aim120 > 0) || (P.ac.loadouts && P.ac.loadouts[0] && P.ac.loadouts[0].aim120 > 0)) equippedFams.add('aim120');
  if (P.slot3 === 'aim7p' || (!P.slot3 && ((P.st && P.st.aim7 > 0) || (P.ac.loadouts && P.ac.loadouts[0] && P.ac.loadouts[0].aim7 > 0)))) equippedFams.add('aim7');

  const awarded = [];
  for (const fam of equippedFams) {
    if (MASTERY_KILLS[fam] != null) {
      const before = typeof masteryOn === 'function' && masteryOn(fam);
      MASTERY_KILLS[fam] += bonusPts;
      awarded.push((MASTERY[fam] && MASTERY[fam].label) || fam.toUpperCase());
      if (!before && typeof masteryOn === 'function' && masteryOn(fam)) {
        msg(W, `★ ${MASTERY[fam].name} 마스터리 달성! (3번 와이어 착함 보너스)`, 5);
      }
    }
  }
  if (awarded.length && typeof saveMastery === 'function') saveMastery();
  return awarded;
}

function evaluateCarrierWireTouchdown(W, p, cPos) {
  const sys = initSubsystems(p);
  const C = typeof CARRIER_LANDING_SPEC !== 'undefined' ? CARRIER_LANDING_SPEC : null;
  const wires = (C && C.wires) || [
    { num: 1, relDist: -230, snapR: 22, label: '1-WIRE (LOW / RAMP RISK)', col: '#ffaa44', fuselageDmgRatio: 0.16, decelRate: 92, timeMul: 1.0, masteryBonus: 0 },
    { num: 2, relDist: -190, snapR: 22, label: '2-WIRE (FAIR PASS)',       col: '#7dff8a', fuselageDmgRatio: 0.00, decelRate: 92, timeMul: 1.0, masteryBonus: 0 },
    { num: 3, relDist: -150, snapR: 24, label: '★ OK 3-WIRE! (TARGET WIRE)', col: '#ffd24a', fuselageDmgRatio: 0.00, decelRate: 96, timeMul: 0.5, masteryBonus: 1 },
    { num: 4, relDist: -110, snapR: 22, label: '4-WIRE (FAIR PASS)',       col: '#7dff8a', fuselageDmgRatio: 0.00, decelRate: 92, timeMul: 1.0, masteryBonus: 0 },
    { num: 5, relDist:  -70, snapR: 22, label: '5-WIRE (LONG / SLOW STOP)', col: '#55d8ff', fuselageDmgRatio: 0.00, decelRate: 54, timeMul: 1.0, masteryBonus: 0 },
  ];

  // 플레이어의 진입 방향(북진 +z 진입이면 +1, 남진 -z 진입이면 -1)을 기준으로 갑판 상대 착함 위치 계산
  const appSign = (p.vel[2] >= 0 ? 1 : -1);
  const relAlong = (p.pos[2] - cPos[2]) * appSign; // 음수(-)가 진입 램프 쪽, 양수(+)가 이탈 함수 쪽

  let caught = null, bestD = Infinity;
  for (const w of wires) {
    const d = Math.abs(relAlong - w.relDist);
    if (d <= (w.snapR || 28) && d < bestD) {
      bestD = d;
      caught = w;
    }
  }

  // [F-35B STOVL/VTOL 수직·단거리 착함 특례: 노즐 45° 이상 전개 및 저속(110kt 이하) 접지 시 어레스팅 와이어 위치와 무관하게 갑판 어디서든 즉시 수직/STOVL 착함 성공!]
  if (!caught && p.ac && p.ac.hasViff && (p.viffAngle || 0) >= 35 && V.len(p.vel) * 1.944 <= 115) {
    caught = { num: 3, relDist: 0, snapR: 999, label: '★ STOVL / VTOL VERTICAL TOUCHDOWN!', col: '#55ffff', fuselageDmgRatio: 0.0, decelRate: 140, timeMul: 0.5, masteryBonus: 1 };
  }
  // [BOLTER 판정: 와이어 1~5번 구역을 벗어나 접지한 경우]
  if (!caught) {
    p.carrierBolter = true;
    p.carrierWire = null;
    p.carrierTrapDone = false;
    p.thr = Math.max(p.thr, 0.95);
    call(W, 'BOLTER! BOLTER! BOLTER! — GO AROUND!', '#ff3a3a');
    msg(W, `볼터(BOLTER)! 어레스팅 와이어 포착 실패(갑판 상대위치 ${relAlong >= 0 ? '+' : ''}${Math.round(relAlong)}m) — 감속 및 보급이 되지 않습니다! 즉시 복행(Go-Around)하여 재진입하십시오!`, 6);
    return false;
  }

  // [WIRE #1 ~ #5 포착 성공!]
  p.carrierBolter = false;
  p.carrierWire = caught;
  p.carrierTrapDone = false;
  p.resupplyTimeMul = caught.timeMul || 1.0;

  if (caught.num === 1) {
    // 와이어 1: 약한 동체 손상 부여
    if (sys) {
      const dmgAmt = sys.fuselage.max * (caught.fuselageDmgRatio || 0.16);
      addSubsysDmg(W, p, 'fuselage', dmgAmt);
    }
    call(W, 'TRAP — 1-WIRE! (HARD LANDING / FUSELAGE STRESS)', '#ffaa44');
    msg(W, '어레스팅 와이어 #1 포착 (너무 이른 접지)! 강한 충격으로 중앙 동체에 경미한 구조 손상이 발생했습니다', 5);
  } else if (caught.num === 2 || caught.num === 4) {
    call(W, `TRAP — ${caught.num}-WIRE! (FAIR PASS)`, '#7dff8a');
    msg(W, `어레스팅 와이어 #${caught.num} 포착! 손상 없이 안전하게 착함했습니다`, 4.5);
  } else if (caught.num === 3) {
    const awarded = awardEquippedWeaponMasteryBonus(W, p, caught.masteryBonus || 1);
    const mStr = awarded.length ? ` · 장착 무장(${awarded.join('/')}) 마스터리 +1` : '';
    call(W, '★ OK 3-WIRE! PERFECT TRAP (REARM/REPAIR -50% · MASTERY +1)', '#ffd24a');
    msg(W, `★ 완벽한 #3 타겟 와이어 포착(OK PASS)! 무손상 착함 + 보급·수리 시간 50% 단축${mStr}!`, 6);
  } else if (caught.num === 5) {
    call(W, 'TRAP — 5-WIRE! (LONG TOUCHDOWN / SLOW DECEL)', '#55d8ff');
    msg(W, '어레스팅 와이어 #5 포착 (늦은 접지)! 와이어 신장 한계로 제동 감속이 평소보다 느리게 진행됩니다', 5);
  }
  return true;
}

function completeCarrierWireTrap(W, p) {
  if (!p || p.carrierTrapDone) return;
  p.carrierTrapDone = true;
  const wNum = (p.carrierWire && p.carrierWire.num) || 3;
  p.vel = [0, 0, 0];
  p.thr = 0;
  p.autoLand = false;

  // 수동 착함 보너스 KP 지급 (자동착함 ACLS 미사용 시 #3 와이어 +35 KP, 기타 와이어 +25 KP)
  if (!p.usedAutoLand && !p.manualLandBonusGiven) {
    p.manualLandBonusGiven = true;
    const bonusKp = wNum === 3 ? 35 : 25;
    if (typeof _bpAwardSmallKp === 'function') _bpAwardSmallKp(bonusKp, p.ac && p.ac.key);
    call(W, `★ 수동 항모 착함 보너스! (+${bonusKp} KP)`, '#ffd24a');
  }

  if (W.mission === 5.5) {
    if (W.phase === 'RTB' || W.b61Detonated) {
      W.phase = 'CLEAR'; W.over = 'CLEAR';
      if (typeof unlockAce === 'function' && unlockAce('f35c')) W.unlocked = 'f35c';
      call(W, `ARRESTED STOP (#${wNum} WIRE) — MISSION CLEAR`, '#7dff8a');
      msg(W, `PTOS 엔터프라이즈 #${wNum} 어레스팅 와이어 완전 정지 확인 — F-35C Lightning II 정식 해금!`, 10);
    } else if (W.phase === 'ABORT_RTB' && p.pal && p.pal.lockedOut) {
      W.over = 'DEAD';
      W.deathCause = 'MISSION ABORTED: EAM 신관 3회 인증 실패로 인한 작전 포기 및 모함 귀환';
      call(W, 'CARRIER TRAP — MISSION ABORTED', '#fa4');
    }
  } else if (W.mission === 8) {
    const waitRearm = ((SUBSYS_SPEC.rearmHoldT || 4.0) * (p.resupplyTimeMul || 1.0)).toFixed(1);
    msg(W, `엔터프라이즈 #${wNum} 와이어 완전 정지! ${waitRearm}초간 정지를 유지하면 1단계 무장·연료 보급이 완료되며, 계속 대기 시 기체 수리가 진행됩니다`, 5.5);
  }
}

function hasJettisonableStores(p) {
  if (!p || !p.st) return false;
  if (p.hasDropTank) return true;
  const st = p.st;
  // 가상 기체 특수 무장(ADMM, BML-U, UAV-45, EML 레일건)은 기체 통합 특수 체계이므로 제티슨(비상 투하) 대상에서 제외!
  const nonAaKeys = ['bomb', 'sdb', 'agm', 'kh59', 'kh69', 'kh29', 'kh47', 'ashm', 'kh31p', 'torpedo', 'asroc'];
  return nonAaKeys.some((k) => (st[k] || 0) > 0);
}

function executeEmergencyJettison(W, p) {
  if (!p || !p.alive) return false;
  if (!hasJettisonableStores(p)) {
    const hasSpecial = p.hasAdmm || p.hasUav45 || p.hasRailgun || (p.ac && p.ac.hasRailgun);
    msg(W, hasSpecial
      ? '비상 투하(JETTISON): 제거할 일반 공대지 탑재물이나 보조 연료탱크가 없습니다 (공대공 무장 및 가상기 특수 무장은 투하 불가)'
      : '비상 투하(JETTISON): 제거할 공대지 무장이나 보조 연료탱크가 없습니다 (공대공 무장은 보존됨)', 2.8);
    return false;
  }

  const droppedNames = [];
  if (p.hasDropTank) {
    const dtCnt = p.dropTankCount || (typeof DROP_TANK_SPEC !== 'undefined' ? DROP_TANK_SPEC.count : 2);
    droppedNames.push(`보조 연료탱크 x${dtCnt} (잔여 ${Math.round(p.extFuel || 0)}lb)`);
    p.hasDropTank = false;
    p.dropTankCount = 0;
    p.extFuel = 0;
  }

  const st = p.st;
  // 가상기 특수 무장(admm/bmlu, uav45)은 절대 제거하지 않고 그대로 보존!
  const dropList = [
    ['bomb',    p.bombType && BOMB[p.bombType] ? BOMB[p.bombType].name : '폭탄'],
    ['sdb',     typeof sdbSpec === 'function' ? sdbSpec(p).name : 'SDB/JDAM'],
    ['agm',     typeof agmSpec === 'function' ? agmSpec(p).name : 'AGM-65'],
    ['kh59',    'Kh-59ME'],
    ['kh69',    typeof kh69Spec === 'function' ? kh69Spec(p).name : 'Kh-69'],
    ['kh29',    'Kh-29TE'],
    ['kh47',    'Kh-47M2'],
    ['ashm',    typeof ashmName === 'function' ? ashmName(p.ac) : '대함미사일'],
    ['kh31p',   typeof armSpec === 'function' ? armSpec(p).name : 'Kh-31P'],
    ['torpedo', typeof torpedoName === 'function' ? torpedoName(p.ac) : '경어뢰'],
    ['asroc',   'VL-ASROC 포드'],
  ];

  for (const [k, label] of dropList) {
    if ((st[k] || 0) > 0) {
      droppedNames.push(`${label} x${st[k]}`);
      st[k] = 0;
    }
  }
  p.bombArms = [];
  p.jettisonDone = true;

  // 커스텀 파일런 모드: 투하된 공대지 무장·보조연료탱크의 파일런 잔여 수량 제거 후 무게중심·동적 스텔스 RCS 즉시 재계산
  if (p.pylonItems && p.pylonItems.length) {
    const jettCats = new Set(['droptank', 'bomb', 'glide', 'agm', 'kab500', 'kh59', 'cruise', 'kh29', 'kh47', 'ashm', 'arm', 'torpedo', 'asroc']);
    for (const it of p.pylonItems) {
      if (jettCats.has(it.cat)) it.qty = 0;
    }
    if (p.variantAmmo) {
      for (const vk of ['bomb', 'glide', 'agm', 'arm', 'cruise']) {
        if (p.variantAmmo[vk]) {
          for (const sub of Object.keys(p.variantAmmo[vk])) p.variantAmmo[vk][sub] = 0;
        }
      }
    }
    recalcPlayerPylonState(p);
  }

  // 투하된 외부 무장/연료탱크가 기체 하부에서 분리되어 낙하하는 시각 이펙트 생성
  if (!W.jettisonObjs) W.jettisonObjs = [];
  for (let i = 0; i < Math.min(6, Math.max(2, droppedNames.length * 2)); i++) {
    const side = (i % 2 === 0 ? -1 : 1) * (1.8 + (i >> 1) * 1.1);
    const jPos = V.add(p.pos, V.add(V.mul(p.r, side), V.mul(p.u, -1.5)));
    const jVel = V.add(p.vel, V.add(V.mul(p.r, side * 3.5), [0, -6 - (i % 3) * 2, 0]));
    W.jettisonObjs.push({ pos: jPos, vel: jVel, t: 0, alive: true });
  }

  // 현재 선택된 무장이 투하된 슬롯(5~9)이더라도 가상기 특수 무장(6번 ADMM/BML-U, 7번 UAV-45)이 남아 있으면 유지하고, 비었으면 공대공 슬롯으로 전환
  if (p.wsel >= 5) {
    const keep6 = p.wsel === 6 && p.hasAdmm;
    const keep7 = p.wsel === 7 && p.hasUav45 && (st.uav45 || 0) > 0;
    if (!keep6 && !keep7) {
      p.wsel = (st.aim120 || 0) > 0 ? 2 : (st.aim7 || 0) > 0 ? 3 : (st.aim9 || 0) > 0 ? 1 : 4;
    }
  }

  const agAfter = storesAgility(p);
  call(W, 'EMERGENCY JETTISON — AIR COMBAT CLEAN!', '#ffd24a');
  msg(W, `비상 무장 투하 완료! [${droppedNames.join(', ')}] 제거 — 공대공 및 특수 무장 보존 · 기동성 ${(agAfter.roll * 100).toFixed(0)}% 해방!`, 5.5);
  return true;
}

function stepJettisonHold(W, p, wantHoldJ, dt) {
  if (!p || !p.alive) return;
  if (W.jettisonObjs && W.jettisonObjs.length) {
    for (const jo of W.jettisonObjs) {
      if (!jo.alive) continue;
      jo.t += dt;
      jo.vel[1] -= G0 * dt;
      jo.pos = V.madd(jo.pos, jo.vel, dt);
      if (jo.pos[1] <= terrainH(jo.pos[0], jo.pos[2]) || jo.t > 8) jo.alive = false;
    }
    W.jettisonObjs = W.jettisonObjs.filter((jo) => jo.alive);
  }
  const reqT = (typeof JETTISON_SPEC !== 'undefined' && JETTISON_SPEC.holdTime) || 0.65;
  if (wantHoldJ) {
    if (!p._jettisonTriggeredThisHold) {
      p.jettisonHoldT = (p.jettisonHoldT || 0) + dt;
      if (p.jettisonHoldT >= reqT) {
        p._jettisonTriggeredThisHold = true;
        p.jettisonHoldT = 0;
        executeEmergencyJettison(W, p);
      }
    }
  } else {
    // J키를 짧게 탭(0.28초 미만)하고 뗐을 때 EA-18G 전자전기라면 재밍 포드, 예인형 레이더 디코이 보유 기체(B-1B/EF2000/F/A-18E)라면 디코이 전개!
    if (p.jettisonHoldT > 0 && p.jettisonHoldT < 0.28 && !p._jettisonTriggeredThisHold) {
      if (p.ac && p.ac.hasJammer) toggleJam(W);
      else if (p.ac && p.ac.towedDecoy) toggleTowedDecoy(W);
    }
    p.jettisonHoldT = 0;
    p._jettisonTriggeredThisHold = false;
  }
}

function toggleTfrMode(W) {
  const p = W && W.player;
  if (!p || !p.alive) return;
  if (!(typeof hasTfrSystem === 'function' && hasTfrSystem(p.ac))) {
    msg(W, `${p.ac.name} 기체에는 지형추적 레이더(TFR) 자동 초저공 비행 모드가 탑재되어 있지 않습니다 (Su-24M / Su-34 / 가상 기체 전용)`, 2.5);
    return;
  }
  if (!p.tfrOn) {
    const sys = p.subsys;
    if (sys && sys.radome && sys.radome.dead) {
      call(W, 'TFR FAIL — RADOME DESTROYED', '#ff4a4a');
      msg(W, '레이돔이 완파되어 지형추적 레이더(TFR)를 가동할 수 없습니다 (기지 수리 필요)', 2.8);
      return;
    }
    if (sys && sys.computer && sys.computer.dead) {
      call(W, 'TFR FAIL — FCS COMPUTER DESTROYED', '#ff3355');
      msg(W, '비행제어 컴퓨터(FCS)가 완파되어 지형추적 레이더(TFR)를 가동할 수 없습니다 (기지 수리 필요)', 2.8);
      return;
    }
  }
  p.tfrOn = !p.tfrOn;
  if (p.tfrOn) {
    p.fcs = true; // TFR은 비행제어 컴퓨터와 연동되어 작동
    updateTfrRibbon(W, p);
    call(W, 'TFR ENGAGED — AUTO AGL 100m & CORRIDOR GUIDE', '#7dff8a');
    msg(W, '지형추적 레이더(TFR) 가동! 모든 지점에서 AGL 100m를 자동 유지하며, 선회력(+24%)·받음각(+5.5°) 보정 및 최적 진입 경로 띠가 활성화됩니다!', 5);
  } else {
    call(W, 'TFR DISENGAGED — MANUAL ALTITUDE', '#8cf');
    msg(W, '지형추적 레이더(TFR) 해제 — 수동 고도 제어로 복귀합니다', 2.5);
  }
}

function isCanyonTerrainActive(W) {
  return (typeof MISSION4_ACTIVE !== 'undefined' && MISSION4_ACTIVE) || (W && W.mission === 6);
}

function getCanyonTravelSign(W, dirZ) {
  if (W && W.mission === 6 && W.phase === 'RETREAT' && Math.abs(dirZ) < 0.28) return -1;
  if (W && W.mission === 6 && W.phase === 'CANYON' && Math.abs(dirZ) < 0.28) return 1;
  return dirZ >= 0 ? 1 : -1;
}

function sampleTfrOptimalStep(W, wx, wz, dirX, dirZ, stepD, canyonDirSign, stepIdx, destPt) {
  const targetAgl = (typeof TFR_SPEC !== 'undefined' && TFR_SPEC.targetAGL) || 100;
  const canyonActive = isCanyonTerrainActive(W) && typeof canyonCenterX === 'function';
  let bestAng = 0;

  // 전술 지도 핑(destPt)이 지정되어 있고 스텝 1회 거리 이내로 근접했다면 최종 목적지 상공에서 리본을 종결
  if (!canyonActive && destPt) {
    const dxG = destPt[0] - wx, dzG = destPt[2] - wz;
    const dGoal = Math.hypot(dxG, dzG);
    if (dGoal <= stepD * 1.15) {
      const gx = dGoal > 1e-3 ? (dxG / dGoal) : dirX;
      const gz = dGoal > 1e-3 ? (dzG / dGoal) : dirZ;
      const crossY = dirX * gz - dirZ * gx;
      const dot = clamp(dirX * gx + dirZ * gz, -1, 1);
      const turnRad = clamp(Math.atan2(crossY, dot), -34 * D2R, 34 * D2R);
      const gH = Math.max(0, terrainH(destPt[0], destPt[2]));
      const bankRad = clamp(turnRad * 2.35, -62 * D2R, 62 * D2R);
      return {
        pos: [destPt[0], gH + targetAgl, destPt[2]],
        dirX: gx,
        dirZ: gz,
        turnRad,
        bankRad,
        groundH: gH,
        reachedDest: true,
      };
    }
  }

  if (canyonActive) {
    // 협곡 지형(미션 6 진입/복귀 & 아레나 협곡): 진행 방향 기준 전방 협곡 중심선 곡률을 따라 좌/우 진입 각도 산출
    const zSign = canyonDirSign || getCanyonTravelSign(W, dirZ);
    const lookDz = Math.max(stepD * 1.45, 220);
    const lookZ = wz + zSign * lookDz;
    const idealX = canyonCenterX(lookZ);
    const toIdealX = idealX - wx;
    const toIdealZ = lookZ - wz;
    const idealDir = V.norm([toIdealX, 0, toIdealZ]);
    // crossY = dirX * idealDir[2] - dirZ * idealDir[0]: > 0이면 idealDir이 진행방향 왼쪽(+bestAng), < 0이면 오른쪽(-bestAng)
    const crossY = dirX * idealDir[2] - dirZ * idealDir[0];
    const dot = clamp(dirX * idealDir[0] + dirZ * idealDir[2], -1, 1);
    bestAng = clamp(Math.atan2(crossY, dot), -34 * D2R, 34 * D2R);
  } else {
    // 일반 산악 / 미션 4.5 블랙 마운틴(역원뿔 레이더 회피 포함) + 전술 지도 핑 목적지 유도:
    // 전방 부채꼴(-32° ~ +32°)을 스캔해 지형 고도·레이더 위협을 피하면서 최종 목적지 핑(destPt) 방향으로 수렴
    let bestCost = Infinity;
    const failCnt = (W.player && W.player.pal) ? W.player.pal.failCount : 0;
    let goalDirX = 0, goalDirZ = 0, goalWeight = 0;
    if (destPt) {
      const dxG = destPt[0] - wx, dzG = destPt[2] - wz;
      const dGoal = Math.hypot(dxG, dzG);
      if (dGoal > 1e-2) {
        goalDirX = dxG / dGoal;
        goalDirZ = dzG / dGoal;
        goalWeight = dGoal < 2500 ? 18.0 : 12.5;
      }
    }
    for (let deg = -32; deg <= 32; deg += 4) {
      const rad = deg * D2R;
      const ca = Math.cos(rad), sa = Math.sin(rad);
      const nx = dirX * ca - dirZ * sa;
      const nz = dirX * sa + dirZ * ca;
      const tx1 = wx + nx * stepD, tz1 = wz + nz * stepD;
      const tx2 = wx + nx * stepD * 2.1, tz2 = wz + nz * stepD * 2.1;
      const h1 = terrainH(tx1, tz1), h2 = terrainH(tx2, tz2);

      // 지형 고도 비용 + 직진 유지 선호 비용
      let cost = h1 * 1.1 + h2 * 1.35 + Math.abs(deg) * (goalWeight > 0 ? 2.4 : 5.2);

      // 전술 지도 핑(최종 목적지) 방위 편차 비용: 지형·레이더를 회피하면서도 핑을 향해 부드럽게 커브 유도
      if (goalWeight > 0) {
        const angToGoalDeg = Math.acos(clamp(nx * goalDirX + nz * goalDirZ, -1, 1)) * R2D;
        cost += angToGoalDeg * goalWeight;
      }

      // 미션 4.5에서는 레이더 역원뿔 내부로 들어가는 방향에 큰 페널티를 부여해 띠가 자동으로 레이더 사각지대 골짜기로 휘어지게 함!
      if (W.mission === 5.5 && !W.b61Detonated) {
        const testPt = [tx1, h1 + targetAgl, tz1];
        for (const g of W.ground) {
          if (!g.alive || g.kind !== 'sam') continue;
          const d = Math.hypot(tx1 - g.pos[0], tz1 - g.pos[2]);
          if (d < (g.curDetectR || 4200) * 1.05) {
            if (typeof isPointInRadarCone === 'function' && isPointInRadarCone(g, testPt, failCnt)) {
              cost += 4500;
            }
          }
        }
      }
      if (cost < bestCost) {
        bestCost = cost;
        bestAng = rad;
      }
    }
  }

  const ca = Math.cos(bestAng), sa = Math.sin(bestAng);
  let newDirX = dirX * ca - dirZ * sa;
  let newDirZ = dirX * sa + dirZ * ca;
  let nx = wx + newDirX * stepD;
  let nz = wz + newDirZ * stepD;
  let gH = Math.max(0, terrainH(nx, nz));

  if (canyonActive) {
    // 협곡 모드: 리본 노드가 절벽 위(700m+)로 튀어 오르지 않도록 협곡 바닥 안전 회랑 내부로 부드럽게 수렴시키고 바닥 고도로 고정
    const floorH = (typeof MISSION4 !== 'undefined' && MISSION4.floorH != null) ? MISSION4.floorH : 60;
    const cx = canyonCenterX(nz);
    const hw = typeof canyonHalfWidthEff === 'function' ? canyonHalfWidthEff(nz) : ((typeof MISSION4 !== 'undefined' && MISSION4.halfWidthBase) || 205);
    const safeHalf = Math.max(95, hw * 0.65);
    const latOff = nx - cx;
    if (Math.abs(latOff) > safeHalf) {
      const clampedX = cx + Math.sign(latOff) * safeHalf;
      const pullK = (stepIdx || 1) >= 2 ? 0.65 : 0.45;
      nx = nx * (1 - pullK) + clampedX * pullK;
      const adjDir = V.norm([nx - wx, 0, nz - wz]);
      if (adjDir && Math.hypot(adjDir[0], adjDir[2]) > 1e-3) {
        newDirX = adjDir[0];
        newDirZ = adjDir[2];
        const adjCross = dirX * newDirZ - dirZ * newDirX;
        const adjDot = clamp(dirX * newDirX + dirZ * newDirZ, -1, 1);
        bestAng = clamp(Math.atan2(adjCross, adjDot), -38 * D2R, 38 * D2R);
      }
    }
    gH = Math.min(gH, floorH + 22);
  }

  // 곡률(bestAng)에 비례해 해당 구간에서 감아야 하는 최적 롤(뱅크) 각도 계산 (+: 좌뱅크, -: 우뱅크)
  const bankRad = clamp(bestAng * (canyonActive ? 2.65 : 2.35), -62 * D2R, 62 * D2R);
  return {
    pos: [nx, gH + targetAgl, nz],
    dirX: newDirX,
    dirZ: newDirZ,
    turnRad: bestAng,
    bankRad,
    groundH: gH,
    reachedDest: false,
  };
}

function updateTfrRibbon(W, p) {
  if (!p || !p.hasTfr) return;
  const steps = (typeof TFR_SPEC !== 'undefined' && TFR_SPEC.lookAheadSteps) || 18;
  const stepD = (typeof TFR_SPEC !== 'undefined' && TFR_SPEC.stepDist) || 165;
  const targetAgl = (typeof TFR_SPEC !== 'undefined' && TFR_SPEC.targetAGL) || 100;
  // 기체 날개폭(wingspan)을 기체 주익 면적(p.ac.S)으로부터 실측 비례 산출 (반폭 halfSpan: 약 7.5m ~ 11.5m)
  const halfSpan = clamp(Math.sqrt((p.ac.S || 45) * 3.4) * 0.55, 7.5, 12.0);
  const canyonActive = isCanyonTerrainActive(W) && typeof canyonCenterX === 'function';
  const destPt = (p.kh29Pt && Array.isArray(p.kh29Pt) && p.kh29Pt.length >= 3) ? p.kh29Pt : null;

  // 전술 지도 핑(최종 목적지) 거리·방위 및 도달 판정 갱신
  if (destPt) {
    const dxD = destPt[0] - p.pos[0], dzD = destPt[2] - p.pos[2];
    const distD = Math.hypot(dxD, dzD);
    p.tfrDestDist = distD;
    p.tfrDestBrg = ((Math.atan2(dxD, dzD) * R2D) + 360) % 360;
    if (p.tfrOn && distD < 450 && !p.tfrDestReached) {
      p.tfrDestReached = true;
      if (typeof msg === 'function') msg(W, 'TFR: 전술 지도 지정 목표 지점(PING) 도달', 2.6);
    }
  } else {
    p.tfrDestDist = null;
    p.tfrDestBrg = null;
    p.tfrDestReached = false;
  }

  const hf = V.norm([p.f[0], 0, p.f[2]]);
  let dirX = hf[0] || 0, dirZ = hf[2] || 1;
  if (Math.hypot(dirX, dirZ) < 1e-3) { dirX = 0; dirZ = 1; }
  let canyonDirSign = canyonActive ? getCanyonTravelSign(W, dirZ) : 1;
  if (canyonActive && destPt && Math.abs(destPt[2] - p.pos[2]) > 350) {
    canyonDirSign = destPt[2] >= p.pos[2] ? 1 : -1;
  }

  let wx = p.pos[0], wz = p.pos[2];
  const floorH = (typeof MISSION4 !== 'undefined' && MISSION4.floorH != null) ? MISSION4.floorH : 60;
  let g0 = Math.max(0, terrainH(wx, wz));
  if (canyonActive) g0 = Math.min(g0, floorH + 22);
  const ribbon = [];

  // 첫 시작점(기체 바로 앞 35m)
  const r0 = [dirZ, 0, -dirX];
  const startCenter = [wx + dirX * 35, g0 + targetAgl, wz + dirZ * 35];
  ribbon.push({
    center: startCenter,
    left:  [startCenter[0] - r0[0] * halfSpan, startCenter[1], startCenter[2] - r0[2] * halfSpan],
    right: [startCenter[0] + r0[0] * halfSpan, startCenter[1], startCenter[2] + r0[2] * halfSpan],
    bankDeg: 0,
    turnDeg: 0,
    groundH: g0,
  });

  let smoothBank = 0;
  for (let i = 1; i <= steps; i++) {
    const st = sampleTfrOptimalStep(W, wx, wz, dirX, dirZ, stepD, canyonDirSign, i, destPt);
    wx = st.pos[0]; wz = st.pos[2];
    dirX = st.dirX; dirZ = st.dirZ;
    smoothBank = (i === 1) ? st.bankRad : (smoothBank * 0.45 + st.bankRad * 0.55);

    // 진행 방향의 수평 우측 벡터 [dirZ, 0, -dirX]를 권장 롤(smoothBank)만큼 회전시켜 띠 자체가 코너에서 기울어지도록 구성!
    // smoothBank > 0(좌뱅크) -> 우측 날개 상승(+sb), 좌측 날개 하강(-sb)
    const hRight = [dirZ, 0, -dirX];
    const cb = Math.cos(smoothBank), sb = Math.sin(smoothBank);
    const wingR = [hRight[0] * cb, sb, hRight[2] * cb];

    ribbon.push({
      center: st.pos,
      left:  [st.pos[0] - wingR[0] * halfSpan, st.pos[1] - wingR[1] * halfSpan, st.pos[2] - wingR[2] * halfSpan],
      right: [st.pos[0] + wingR[0] * halfSpan, st.pos[1] + wingR[1] * halfSpan, st.pos[2] + wingR[2] * halfSpan],
      bankDeg: smoothBank * R2D,
      turnDeg: st.turnRad * R2D,
      groundH: st.groundH,
      reachedDest: !!st.reachedDest,
    });
    if (st.reachedDest) break;
  }

  p.tfrRibbon = ribbon;
  p.tfrRecBankDeg = ribbon.length > 2
    ? (ribbon[1].bankDeg * 0.55 + ribbon[2].bankDeg * 0.45)
    : (ribbon.length > 1 ? ribbon[1].bankDeg : 0);

  // 협곡 벽 근접 경고 산출 (0: 안전, +1: 좌뱅크 긴급 필요, -1: 우뱅크 긴급 필요)
  p.tfrWallWarn = 0;
  if (canyonActive) {
    const spd = Math.max(V.len(p.vel), 90);
    const lookT = 0.85;
    const px = p.pos[0] + (hf[0] || 0) * spd * lookT;
    const pz = p.pos[2] + (hf[2] || 1) * spd * lookT;
    const cx = canyonCenterX(pz);
    const hw = typeof canyonHalfWidthEff === 'function' ? canyonHalfWidthEff(pz) : ((typeof MISSION4 !== 'undefined' && MISSION4.halfWidthBase) || 205);
    const wallH = terrainH(px, pz);
    if (Math.abs(px - cx) > hw * 0.78 || wallH > floorH + 90) {
      const toCenter = V.norm([cx - p.pos[0], 0, (pz - p.pos[2]) || canyonDirSign * 120]);
      const crossW = (hf[0] || 0) * toCenter[2] - (hf[2] || 1) * toCenter[0];
      p.tfrWallWarn = crossW >= 0 ? 1 : -1;
    }
  }
}

function stepTfrAutopilot(W, p, inp, dt) {
  updateTfrRibbon(W, p);
  const targetAgl = (typeof TFR_SPEC !== 'undefined' && TFR_SPEC.targetAGL) || 100;
  const spd = Math.max(V.len(p.vel), 55);
  const hf = V.norm([p.f[0], 0, p.f[2]]) || [0, 0, 1];
  const canyonActive = isCanyonTerrainActive(W) && typeof canyonCenterX === 'function';
  const curGround = Math.max(0, terrainH(p.pos[0], p.pos[2]));

  let desiredGamma;
  if (canyonActive) {
    // [협곡 전용 피치 제어]: 직선 전방 1km의 외벽 절벽을 보고 위로 솟구치지 않도록,
    // 휘어진 협곡 바닥 리본(tfrRibbon) 기준 AGL 100m 고도를 추종하며, 초근거리(0.22~0.65초) 진짜 충돌 임박 시에만 비상 회피 개입!
    const floorH = (typeof MISSION4 !== 'undefined' && MISSION4.floorH != null) ? MISSION4.floorH : 60;
    const limitAgl = (typeof MISSION4 !== 'undefined' && MISSION4.limitAGL != null) ? MISSION4.limitAGL : 700;
    const canyonCeilCap = (W.mission === 6 && W.phase === 'CANYON')
      ? (floorH + limitAgl - 140)
      : 1e6;
    const curFloorRef = Math.min(curGround, floorH + 25);
    const rib = p.tfrRibbon || [];
    let corridorTargetY = curFloorRef + targetAgl;
    for (let i = 1; i <= Math.min(4, rib.length - 1); i++) {
      corridorTargetY = Math.max(corridorTargetY, rib[i].center[1]);
    }
    corridorTargetY = Math.min(corridorTargetY, canyonCeilCap);

    const aglErr = corridorTargetY - p.pos[1];
    const corridorGamma = clamp(aglErr / Math.max(125, spd * 0.62), -24 * D2R, 26 * D2R);

    // 초근거리 비상 지면·절벽 충돌 방지 가드 (유저 롤이 늦어 실제로 0.22~0.65초 안에 벽에 부딪히려 할 때만 작동)
    let emgClimb = -99;
    for (const tLook of [0.22, 0.44, 0.65]) {
      const dLook = spd * tLook;
      const lx = p.pos[0] + hf[0] * dLook, lz = p.pos[2] + hf[2] * dLook;
      const gLook = Math.max(0, terrainH(lx, lz));
      if (p.pos[1] < gLook + 55) {
        const emgY = Math.min(gLook + 75, canyonCeilCap + 80);
        const ang = Math.atan2(emgY - p.pos[1], Math.max(55, dLook));
        if (ang > emgClimb) emgClimb = ang;
      }
    }
    desiredGamma = emgClimb > -90
      ? clamp(Math.max(corridorGamma, emgClimb), -24 * D2R, 30 * D2R)
      : corridorGamma;
  } else {
    // 일반 산악/계곡 지형: 전방 다중 거리(0.35초 ~ 2.2초 앞)의 지형 고도를 스캔하여 산봉우리에서도 AGL 100m 유지
    let reqClimbAngle = -99;
    for (const tLook of [0.35, 0.70, 1.15, 1.65, 2.20]) {
      const dLook = spd * tLook;
      const lx = p.pos[0] + hf[0] * dLook, lz = p.pos[2] + hf[2] * dLook;
      const gLook = Math.max(0, terrainH(lx, lz));
      const targetY = gLook + targetAgl;
      const dy = targetY - p.pos[1];
      const ang = Math.atan2(dy, Math.max(60, dLook));
      if (ang > reqClimbAngle) reqClimbAngle = ang;
    }

    const aglErr = (curGround + targetAgl) - p.pos[1];
    const immediateAngle = clamp(aglErr / Math.max(110, spd * 0.65), -28 * D2R, 34 * D2R);
    desiredGamma = clamp(Math.max(reqClimbAngle, immediateAngle * 0.85 + reqClimbAngle * 0.15), -26 * D2R, 36 * D2R);
  }

  const curGamma = Math.asin(clamp(p.vel[1] / spd, -1, 1));
  const curBank = Math.asin(clamp(p.r[1], -1, 1));
  const gammaErr = desiredGamma - curGamma;

  // 플레이어가 수동으로 스틱을 강하게 당기거나 밀면(|inp.pitch| > 0.35) 수동 조작을 우선하되, 지면 충돌(AGL < 75m) 위험 시에는 TFR이 강제 풀업!
  // 선회(roll)는 100% 플레이어 수동 입력을 그대로 유지하며, TFR은 뱅크각에 비례한 피치 양력 보상만 자동 입력한다.
  const curAgl = p.pos[1] - curGround;
  let tfrPitchCmd;
  if (Math.abs(inp.pitch) > 0.35 && curAgl > 75) {
    tfrPitchCmd = inp.pitch;
  } else {
    const cosBank = Math.max(0.32, Math.cos(curBank));
    const bankComp = 1 / cosBank;
    // 유저가 수동 롤로 코너를 감을 때(뱅크 선회 시) 기수 침하 없이 고도 AGL 100m를 유지하는 선회 양력 트림 보상
    const turnLiftTrim = (p.u[1] > 0.08) ? clamp((1 / Math.max(0.36, Math.cos(curBank)) - 1) * 0.24, 0, 0.42) : 0;
    tfrPitchCmd = clamp(gammaErr * 4.0 * bankComp + turnLiftTrim, -0.88, 0.96);
    // 배면 비행(|bank| > 95°) 중일 때는 피치 방향 반전 방지
    if (p.u[1] < -0.1) tfrPitchCmd = -tfrPitchCmd * 0.5;
  }

  return Object.assign({}, inp, { pitch: tfrPitchCmd });
}

function stepUav45SuperAgility(W, u, dt) {
  if (!u || !u.alive) return;
  const parentDead = (u.uavParent && !u.uavParent.alive) || (!u.uavParent && W && W.player && !W.player.alive);
  if (parentDead) {
    u.alive = false;
    u.hp = 0;
    if (W && W.fx && u.pos) W.fx.push({ type: 'boom', pos: u.pos.slice(), t: 0, big: false });
    return;
  }
  if (!u || !u.alive) return;
  const S = u.uavSpec || (u.isX40TlsUav && typeof X40_TLS_UAV_SPEC !== 'undefined' ? X40_TLS_UAV_SPEC : (typeof UAV45_SPEC !== 'undefined' ? UAV45_SPEC : {
    gMax: 28, turnDeg: 155, evadeTurnDeg: 245, minSpd: 135, cornerSpd: 195, maxSpd: 580,
    accel: 185, decel: 225, evadeDetectR: 4200, evadeBreakR: 980,
  }));
  u.t = (u.t || 0) + dt;
  u.gMax = S.gMax || 28;
  if (u.isX40TlsUav) {
    if (!u.uavTls) u.uavTls = { activeT: 0, cd: 0, beamP0: null, beamP1: null };
    u.uavTls.beamP0 = null;
    u.uavTls.beamP1 = null;
    if (u.uavTls.cd > 0) u.uavTls.cd = Math.max(0, u.uavTls.cd - dt);
  }

  let spd = V.len(u.vel) || 220;
  let dir = V.norm(u.vel) || u.f || [0, 0, 1];

  // 1) 나를 노리는 모든 미사일(AAM / SAM) 감지 및 직교 스냅 징크(Snap-Jink) 회피
  let threat = null, bestD = S.evadeDetectR || 4200;
  for (const m of [...(W.missiles || []), ...(W.sams || [])]) {
    if (!m || !m.alive || m.lost) continue;
    if (m.tgt === u || m.orig === u) {
      const d = V.dist(m.pos, u.pos);
      if (d < bestD) { bestD = d; threat = m; }
    }
  }

  let wantDir = dir.slice();
  let targetSpd = S.cornerSpd || 195;
  let maxTurnRate = (S.turnDeg || 155) * D2R;
  u.uavEvading = false;

  if (threat) {
    // [미사일 회피 모드] 미사일 진행 벡터에 직교(90°)하는 방향으로 배럴롤 스냅 기동 + 급가감속 변칙 기동!
    u.uavEvading = true;
    if (u.isX40TlsUav && u.uavTls && u.uavTls.activeT > 0) {
      u.uavTls.activeT = 0;
      u.uavTls.cd = Math.max(u.uavTls.cd, (S.tlsCooldown || 2.4) * 0.5);
    }
    maxTurnRate = (S.evadeTurnDeg || 245) * D2R;
    const mDir = V.norm(threat.vel || V.sub(u.pos, threat.pos));
    const sideSign = ((u.id + ((u.t * 4.5) | 0)) % 2 === 0) ? 1 : -1;
    const ortho = V.norm(V.cross(mDir, [0, 1, 0])) || [1, 0, 0];
    const vertJink = Math.sin(u.t * 11 + u.id) * 0.55;
    wantDir = V.norm(V.add(V.mul(ortho, sideSign), [0, vertJink, 0]));
    // 종말 구간에서는 급브레이크/급가속을 교차하며 미사일 리드각을 완전히 무너뜨림
    targetSpd = (bestD < (S.evadeBreakR || 980)) ? (S.minSpd || 135) : (S.maxSpd || 580) * 0.88;
    if (bestD <= (S.evadeBreakR || 980)) threat.lost = true;
  } else if (u.tgt && u.tgt.alive) {
    // [자율 추적·격멸 모드] 거리와 각도에 따라 폭발적으로 가속하거나 코너 속도로 급감속하여 적기 꼬리를 즉각 점유
    u.status = 'ENGAGE';
    const T = u.tgt;
    const rel = V.sub(T.pos, u.pos), d = V.len(rel) || 1;
    const tlsDirectDir = V.norm(rel);
    if (u.isX40TlsUav) {
      // 저출력 TLS는 광속 직사 무장이므로 표적 중심을 직접 지향
      wantDir = tlsDirectDir;
    } else if (u.isRavenPlslUav) {
      const pSpd = S.plslSpeed || 2600;
      const tof = clamp(d / pSpd, 0, 1.2);
      const leadPt = V.madd(T.pos, T.vel || ZERO, tof);
      wantDir = V.norm(V.sub(leadPt, u.pos));
    } else {
      const tof = clamp(d / GUN_MUZZLE, 0, 1.5);
      const leadPt = V.add(V.madd(T.pos, V.sub(T.vel || ZERO, u.vel), tof), [0, 0.5 * G0 * tof * tof, 0]);
      wantDir = V.norm(V.sub(leadPt, u.pos));
    }

    const offBore = V.angle(dir, wantDir);
    const tSpd = V.len(T.vel || ZERO);
    if (d > ((u.isX40TlsUav || u.isRavenPlslUav) ? 2800 : 2400)) {
      targetSpd = S.maxSpd || 580;
    } else if (offBore > 38 * D2R) {
      targetSpd = S.minSpd || 135;
      maxTurnRate = (S.evadeTurnDeg || 245) * 0.9 * D2R;
    } else if (d < ((u.isX40TlsUav || u.isRavenPlslUav) ? 580 : 420)) {
      targetSpd = Math.max(S.minSpd || 135, tSpd * 0.95);
    } else {
      targetSpd = Math.max(S.cornerSpd || 195, tSpd + 45);
    }

    if (u.isRavenPlslUav) {
      // ADF-11F PLSL Weapon UAV: 사거리 2.6km · 정면 ±18° 내 4연발 청백색 PLSL 펄스 레이저 자율 점사
      if (!u.ravenPlsl) u.ravenPlsl = { burstLeft: 0, burstT: 0, cd: 0 };
      const rp = u.ravenPlsl;
      if (rp.cd > 0) rp.cd = Math.max(0, rp.cd - dt);
      if (rp.burstT > 0) rp.burstT = Math.max(0, rp.burstT - dt);
      const pRange = S.plslRange || 2600;
      const pCone = (S.plslConeDeg || 18) * D2R;
      const inArc = d <= pRange && offBore <= pCone && hasLOS(u.pos, T.pos);
      if (rp.burstLeft <= 0 && rp.cd <= 0 && inArc) {
        rp.burstLeft = S.plslBurstN || 4;
        rp.burstT = 0;
      }
      if (rp.burstLeft > 0 && rp.burstT <= 0 && inArc) {
        const pSpd = S.plslSpeed || 2600;
        const shotDir = V.norm(V.add(V.add(wantDir, V.mul(u.r || [1, 0, 0], rsym(0.002))), V.mul(u.u || [0, 1, 0], rsym(0.002))));
        W.bullets.push({
          pos: V.madd(u.pos, dir, 5),
          vel: V.mul(shotDir, pSpd),
          t: 0, life: pRange / pSpd,
          side: 0, dmg: S.plslDmg || 28, splashR: 0, splashDmg: 0, isDu: false,
          isPlsl: true, isPulseLaser: true, noGravity: true,
          src: 'PLSL Weapon UAV',
          owner: u, ownerId: u.id, ownerName: u.code || 'WPN-UAV',
          alive: true, wing: u, wingMul: 1.0,
        });
        rp.burstLeft--;
        if (rp.burstLeft > 0) rp.burstT = S.plslBurstInt || 0.08;
        else rp.cd = S.plslCooldown || 1.25;
      } else if (!inArc && rp.burstLeft > 0) {
        rp.burstLeft = 0;
        rp.cd = Math.max(rp.cd, (S.plslCooldown || 1.25) * 0.5);
      }
    } else if (u.isX40TlsUav) {
      // X-40 TLS UAV: 장탄 무제한 저출력 TLS (사거리 3.2km · 정면 ±20° · 2.2초 연속 × 65 DPS · 냉각 2.4초)
      const tlsRange = S.tlsRange || 3200;
      const tlsCone = (S.tlsConeDeg || 20) * D2R;
      const inArc = d <= tlsRange && V.angle(dir, tlsDirectDir) <= tlsCone && hasLOS(u.pos, T.pos);
      if (u.uavTls.activeT > 0) {
        if (inArc) {
          const dmg = (S.tlsDps || 65) * dt;
          const podPos = V.add(u.pos, V.add(V.mul(u.u || [0, 1, 0], -0.55), V.mul(dir, 2.4)));
          u.uavTls.beamP0 = podPos;
          u.uavTls.beamP1 = T.pos.slice();
          if (typeof recordPlayerDmg === 'function') recordPlayerDmg(T, 'gun', dmg);
          hurt(W, T, dmg, 'X-40 TLS UAV 저출력 레이저', { by: 'player', type: 'uav_tls' }, podPos, tlsDirectDir);
          u.uavTls.activeT -= dt;
          if (u.uavTls.activeT <= 0 || !T.alive) {
            u.uavTls.activeT = 0;
            u.uavTls.cd = S.tlsCooldown || 2.4;
          }
        } else {
          u.uavTls.activeT = 0;
          u.uavTls.cd = S.tlsCooldown || 2.4;
        }
      } else if (u.uavTls.cd <= 0 && inArc) {
        u.uavTls.activeT = Math.max(0, (S.tlsDur || 2.2) - dt);
        const dmg = (S.tlsDps || 65) * dt;
        const podPos = V.add(u.pos, V.add(V.mul(u.u || [0, 1, 0], -0.55), V.mul(dir, 2.4)));
        u.uavTls.beamP0 = podPos;
        u.uavTls.beamP1 = T.pos.slice();
        if (typeof recordPlayerDmg === 'function') recordPlayerDmg(T, 'gun', dmg);
        hurt(W, T, dmg, 'X-40 TLS UAV 저출력 레이저', { by: 'player', type: 'uav_tls' }, podPos, tlsDirectDir);
        if (!T.alive) {
          u.uavTls.activeT = 0;
          u.uavTls.cd = S.tlsCooldown || 2.4;
        }
      }
    } else if (d <= 1800 && offBore <= 9 * D2R && (u.st.gun || 0) > 0 && hasLOS(u.pos, T.pos)) {
      // UAV-45 말레볼제: 사거리 1.8km 이내 & 기수 오차 9° 이내에서 M61A2 기관포 고밀도 사격
      gunFire(W, u, dt, 0.0028, 7.5, 115);
    }
  } else {
    // 표적 없을 때: 모기(플레이어) 상공 고속 초계
    u.status = 'WAIT';
    if (u.isX40TlsUav && u.uavTls && u.uavTls.activeT > 0) {
      u.uavTls.activeT = 0;
      u.uavTls.cd = S.tlsCooldown || 2.4;
    }
    const P = W.player;
    if (P && P.alive) {
      const side = (u.idx % 2 === 0 ? -1 : 1) * (u.isX40TlsUav ? (150 + (u.idx % 4) * 35) : 180);
      const formPt = V.add(P.pos, V.add(V.mul(P.r, side), [0, 65, 0]));
      const dForm = V.dist(formPt, u.pos);
      wantDir = dForm > 60 ? V.norm(V.sub(formPt, u.pos)) : P.f.slice();
      targetSpd = dForm > 600 ? (S.maxSpd || 580) : Math.max(160, V.len(P.vel));
    }
  }

  // 2) 저공 지형 충돌 방지 자동 풀업
  const gh = terrainH(u.pos[0] + dir[0] * spd * 0.9, u.pos[2] + dir[2] * spd * 0.9);
  const minAlt = gh + 95;
  if (u.pos[1] < minAlt && wantDir[1] < 0.45) {
    wantDir = V.norm([wantDir[0], Math.max(0.55, (minAlt - u.pos[1]) / 120), wantDir[2]]);
    maxTurnRate = (S.evadeTurnDeg || 245) * D2R;
  }

  // 3) 28G 초고각 선회 및 급가감속 적분
  const gTurnCap = ((S.gMax || 28) * G0) / Math.max(spd, 110);
  const effTurn = Math.min(maxTurnRate, gTurnCap) * dt;
  const ang = V.angle(dir, wantDir);
  if (ang > 1e-5) {
    const axis = V.norm(V.cross(dir, wantDir));
    dir = (ang <= effTurn || V.len(axis) < 1e-5) ? wantDir : V.norm(rotV(dir, axis, effTurn));
  }

  if (spd < targetSpd) spd = Math.min(targetSpd, spd + (S.accel || 185) * dt);
  else spd = Math.max(targetSpd, spd - (S.decel || 225) * dt);

  u.ab = spd > 310 || targetSpd > spd + 35;
  u.vel = V.mul(dir, spd);
  u.pos = V.madd(u.pos, u.vel, dt);
  u.f = dir.slice();
  const baseR = V.norm(V.cross([0, 1, 0], u.f)) || [1, 0, 0];
  const baseU = V.cross(u.f, baseR);
  const bankAng = u.uavEvading ? (u.t * 14) : clamp(V.dot(wantDir, baseR) * 2.4, -1.35, 1.35);
  u.r = rotV(baseR, u.f, bankAng);
  u.u = rotV(baseU, u.f, bankAng);

  // 연료 소모
  if (u.fuel > 0) {
    const burn = (S.burnDry || 1.8) * (u.ab ? 1.8 : 0.85) * dt;
    u.fuel = Math.max(0, u.fuel - burn);
    if (u.fuel <= 0) killAc(W, u, '연료 소진');
  }
}

function stepWingmenWithUav45Autonomy(W, dt) {
  const ws = W.wingmen || [];
  const uavs = ws.filter((w) => w && w.alive && w.isUav45);
  const hasRemote = ws.some((w) => w && w.isRemotePlayer);
  if (!uavs.length && !hasRemote) {
    stepWingmen(W, dt);
    return;
  }

  // 1) 일반 AI 윙맨만 기존 W.order 명령대로 스텝 실행 (멀티플레이 원격 아군 제외)
  const normalWings = ws.filter((w) => !w || (!w.isUav45 && !w.isRemotePlayer));
  W.wingmen = normalWings;
  stepWingmen(W, dt);
  W.wingmen = ws;

  // 2) UAV-45 말레볼제는 편대 명령과 무관하게 시야 내 최우선 표적을 잡고 28G 초고기동·급가감속·미사일 스냅 회피 스텝 실행!
  const assigned = new Set();
  for (const u of uavs) {
    if (!u.tgt || !u.tgt.alive) {
      u.tgt = pickUav45FirstSightTarget(W, u, assigned);
    }
    if (u.tgt) assigned.add(u.tgt);
    stepUav45SuperAgility(W, u, dt);
  }
}

function enforceSluavMinAltitude(e, dt) {
  e.stalling = false;
  e.cfErrT = 0;
  const minSafeAlt = 150;
  const bufferAlt = 280;
  const alt = e.pos[1];

  if (alt < bufferAlt) {
    const spd = Math.max(V.len(e.vel) || 160, 175);
    let dir = V.norm(e.vel);
    const frac = clamp((bufferAlt - alt) / (bufferAlt - minSafeAlt), 0, 1);
    const minDirY = -0.05 + frac * 0.30;

    if (dir[1] < minDirY) {
      const hLen = Math.hypot(dir[0], dir[2]);
      const hDir = hLen > 1e-4 ? [dir[0] / hLen, 0, dir[2] / hLen] : [e.f[0], 0, e.f[2]];
      const cosY = Math.sqrt(Math.max(0.01, 1 - minDirY * minDirY));
      dir = V.norm([hDir[0] * cosY, minDirY, hDir[2] * cosY]);

      e.vel = V.mul(dir, spd);
      e.spd = spd;
      e.f = dir.slice();
      e.r = V.norm(V.cross([0, 1, 0], e.f)) || [1, 0, 0];
      e.u = V.cross(e.f, e.r);
    }
    if (e.pos[1] < 50) {
      e.pos[1] = 50;
      if (e.vel[1] < 30) e.vel[1] = 30;
    }
  }
}
