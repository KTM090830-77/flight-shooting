function isTestCeasefire(W) {
  return !!(W && (W.testNoEnemyFire || (typeof window !== 'undefined' && window.location && window.location.search.includes('test'))));
}
// BGM 제어는 bgm.js의 전역 BGM 컨트롤러(11트랙 + IndexedDB/정적폴더 하이브리드)에서 통합 관리합니다.

// sim.js - 월드/플레이어 물리/무장/센서 (DOM 비의존) test
const DT = 1 / 60;
let _id = 0;

function call(W, text, col) { W.callout = { text, t: W.t, col: col || '#fff' }; } // 화면 중앙 대형 콜아웃 (FOX/PITBULL/V1/ROTATE)
// V속도(kt): 현재 중량·해면 밀도·기어 다운 CLmax 기준. V1=의사결정, Vr=회전, Vref=착륙 기준(1.35Vs)
function vSpeeds(p) {
  const vs = Math.sqrt((2 * massKg(p) * G0) / (1.225 * p.ac.S * (swingAero(p).clMax + 0.3)));
  return { vs: vs * 1.944, vr: vs * 1.15 * 1.944, v1: vs * 1.15 * 0.92 * 1.944, vref: vs * 1.35 * 1.944 };
}
function msg(W, text, dur) { W.msgs.push({ text, t: dur || 4 }); if (W.msgs.length > 5) W.msgs.shift(); }

// ---------- 엔티티 ----------
function mkAc(kind, pos, vel, extra) {
  const f = V.norm(vel), r = V.norm(V.cross([0, 1, 0], f)), u = V.cross(f, r);
  return Object.assign({ id: ++_id, kind, pos, vel, f, r, u, alive: true, hp: 100, t: 0, heat: 1, ab: false, abToggle: false, radius: 6, acc: [0, 0, 0] }, extra);
}
// acKey: 'f16' | 'f15' | 'f18'. lo: 무장 구성 번호(0부터), 구버전 호환으로 'A'=0 / 'B'=1 도 허용.
// 선택한 무장 구성(L)의 만재 상태. 출격 시 초기값이자 보급(stepResupply)으로 채워지는 목표값.
const sdbSpec = (p) => (p && p.hasAasm && typeof AASM !== 'undefined') ? AASM : (p && p.hasGbu32 && typeof GBU32 !== 'undefined') ? GBU32 : (p && p.hasGbu31 ? GBU31 : SDB);
const kh69Spec = (p) => (p && p.hasScalp && typeof SCALP !== 'undefined') ? SCALP : KH69;
const armSpec = (p) => (p && p.hasAargm ? AARGM : KH31P);
function loadoutStores(ac, L) {
  const cmBase = L.cm != null ? L.cm : ((ac && ac.cmMax) || 30);
  return {
    aim9: L.aim9 || 0, aim120: L.aim120 || 0, aim7: L.aim7 || 0,
    gun: L.gun != null ? L.gun : (L.gunPod ? GAU22_POD.gun : ac.gun),
    cm: cmBase, flare: cmBase, chaff: cmBase,
    bomb: L.bombs || 0,
    sdb: (L.sdb || L.gbu31 || L.gbu32 || L.aasm) || 0,
    agm: L.agm || 0, kh59: L.kh59 || 0, kh69: (L.kh69 || L.scalp) || 0, kh29: L.kh29 || 0, kh47: L.kh47 || 0, ashm: L.ashm || 0,
    kh31p: (L.kh31p || L.aargm) || 0,
    admm: (L.admm || L.bmlu) || 0, uav45: L.uav45 || 0,
    torpedo: L.torpedo || 0, asroc: L.asroc || 0,
    c105: L.c105 || 0, c40: L.c40 || 0,
    mpbm: L.mpbm || 0,
  };
}
function makePlayer(air, lo, acKey, mission, hasDropTankOpt) {
  const ac = AIRCRAFT[acKey] || AIRCRAFT.f16, list = loadoutsOf(ac, mission || 1);
  const li = clamp(lo === 'B' ? 1 : typeof lo === 'number' ? lo : 0, 0, list.length - 1), L = list[li];
  const hasGunPod = !!L.gunPod;
  const effStealthLock = ac.stealthLock ? ac.stealthLock + (hasGunPod ? GAU22_POD.stealthPenalty : 0) : 0;
  const isAc130 = !!(ac.isAc130 || L.ac130);
  const p = mkAc('player', air ? [0, 3000, -6000] : [0, ac.gearH, AIRPORT.rwStartZ], air ? [0, 0, 230] : [0, 0, 0.01], {
    ac, loadoutIdx: li, maxAim9: L.aim9 || 0,
    isAc130,
    c105ReloadT: 0, c105Mode: 'HE',
    c40Clip: 5, c40ReloadT: 0, c40Acc: 0,
    ac130AutoEvadeT: 0, ac130AutoMode: '',
    hasGunPod, stealthLock: effStealthLock,
    hasSdb: !!(L.sdb || L.gbu31 || L.gbu32 || L.aasm), hasGbu31: !!(L.gbu31 || L.gbu32 || L.aasm), hasGbu32: !!L.gbu32, hasAasm: !!L.aasm,
    hasViff: !!ac.hasViff, viffIdx: 0, viffTarget: 0, viffAngle: 0,
    hasAgm: !!L.agm, hasKh59: !!L.kh59, hasKh69: !!(L.kh69 || L.scalp), hasScalp: !!L.scalp, hasKh29: !!L.kh29, hasKh47: !!L.kh47, hasAshm: !!L.ashm,
    hasKh31p: !!(L.kh31p || L.aargm), hasAargm: !!L.aargm,
    hasAdmm: !!(L.admm || L.bmlu), hasBmlu: !!L.bmlu, maxAdmm: (L.admm || L.bmlu) || 0, admmRegenT: -1, admmLocks: [],
    hasUav45: !!L.uav45, uavType: L.uavType || null,
    hasTorpedo: !!L.torpedo, hasAsroc: !!L.asroc, asrocCd: 0, slot6Mode: (L.admm || L.bmlu) ? 'ADMM' : (L.mpbm ? 'MPBM' : L.agm ? 'AGM' : L.kh29 ? 'KH29' : (L.kh31p || L.aargm) ? 'KH31P' : 'ASROC'), slotMode: {},
    hasAoaLimiter: !!ac.hasAoaLimiter, aoaLimActive: false, aoaLimUsedT: 0, aoaLimCd: 0,
    hasMpbm: !!L.mpbm, maxMpbm: L.mpbm || 0, mpbmRegenT: -1,
    hasTls: !!(ac.hasTls || L.hasTls), tls: (ac.hasTls || L.hasTls) ? { state: 'IDLE', timer: 0, cd: 0, aimDir: [0, 0, 1] } : null,
    hasIepws: !!L.hasIepws, iepwsT: 0, iepwsReady: null,
    hasRailgun: !!(ac.hasRailgun || L.hasRailgun),
    railgunSpec: L.railgunSpec || ac.railgunSpec || null,
    rg: (ac.hasRailgun || L.hasRailgun) ? (() => {
      const sp = L.railgunSpec || ac.railgunSpec || RAILGUN;
      const ch = (sp && sp.charges > 1) ? sp.charges : 1;
      return { state: 'IDLE', timer: 0, burstLeft: 0, burstT: 0, cd: 0, chargeCds: ch > 1 ? Array(ch).fill(0) : null, barrelSide: -1, aimDir: [0, 0, 1] };
    })() : null,
    agmKind: L.agmKind || null, slot1: L.aim9Type ? (L.aim9Type === 'mica_ir' && micaIrNgUnlocked() ? 'mica_ir_ng' : L.aim9Type) : null,
    slot2: L.aim120Type ? (L.aim120Type === 'mica_em' && micaEmNgUnlocked() ? 'mica_em_ng' : L.aim120Type) : (L.aim120 > 0 && aim120dUnlocked() ? 'aim120d' : null),
    slot3: L.aim7Type || (L.aim7 > 0 && aim7pUnlocked() ? 'aim7p' : null),   // agmKind: 6번 슬롯 무장(kab500), slot3: 3번 슬롯 무장(r37)
    side: 0, hp: ac.hp, thr: air ? 0.8 : 0, fuel: ac.fuelLb, gear: !air, fcs: true, brake: false, onGround: !air,
    w: [0, 0, 0], st: loadoutStores(ac, L), wsel: isAc130 ? 1 : L.torpedo ? 5 : L.kh47 ? 8 : (L.kh31p || L.aargm || L.mpbm) ? 6 : L.ashm ? 9 : (L.kh69 || L.scalp) ? 7 : (L.bombs || L.sdb || L.gbu31 || L.gbu32 || L.aasm) ? 5 : (L.aim7Type === 'r37' || ((L.aim7Type === 'meteor' || L.aim7Type === 'r27er') && !L.aim120)) ? 3 : 2, regenT: -1, G: 1, gTime: 0, aoa: 0, jamT: 0,
    bombType: L.bomb || null, bombArms: (L.bombArms || []).slice().sort((a, b) => b - a), bombSide: 1,
    gunAcc: 0, side9: 1, lastSrc: '', radar: { mode: 'RWS', tgt: null, tracks: {}, timer: 0, sttSet: [] }, irLockT: 0, irLockPrev: null,
    gunHeat: 0, gunLockT: 0, gunOverheated: false,
    sweep: ac.swing ? ac.swing.min : null, sweepTarget: ac.swing ? ac.swing.min : null, sweepAutoMode: false, sdbPts: [], tgpTgt: null, tgpPt: null, tgpMode: 'BORE',
    hasDropTank: !!(hasDropTankOpt && typeof canEquipDropTank === 'function' && canEquipDropTank(ac, mission || 1)),
    extFuel: (hasDropTankOpt && typeof canEquipDropTank === 'function' && canEquipDropTank(ac, mission || 1)) ? DROP_TANK_SPEC.totalFuelLb : 0,
    extFuelMax: (hasDropTankOpt && typeof canEquipDropTank === 'function' && canEquipDropTank(ac, mission || 1)) ? DROP_TANK_SPEC.totalFuelLb : 0,
    jettisonHoldT: 0, jettisonDone: false,
    hasTfr: typeof hasTfrSystem === 'function' && hasTfrSystem(ac),
    tfrOn: false, tfrRibbon: [], tfrRecBankDeg: 0,
    flapMode: (typeof hasCombatFlaps === 'function' && hasCombatFlaps(ac)) ? 'AUTO' : (!air ? 'TAKEOFF' : 'UP'),
    activeFlap: !air ? 'TAKEOFF' : 'UP',
    flapDCl0: !air ? 0.24 : 0, flapDClMax: !air ? 0.28 : 0, flapDStall: !air ? 2.5 * D2R : 0, flapDCd: !air ? 0.0125 : 0, flapTurnMul: !air ? 1.05 : 1.0,
    gunRecoilActive: false, gunRecoilN: 0, asymRollTrim: 0,
  });
  if (!air) p.f = V.norm([0, 0, 1]);
  return p;
}
// 가변익 보간: p.sweep(현재 각도, swing.min~max)에 따라 cd0/clA/aStall/clMax/maxAoA/롤레이트를 편다(min)↔접는다(max) 사이로 보간.
// swing 설정이 없는 기체는 기본 ac 수치를 그대로 돌려준다(0개 분기 비용, 기존 기체는 전혀 영향받지 않음).
function swingAero(p) {
  const ac = p.ac, sw = ac.swing;
  if (!sw) return { cd0: ac.cd0, clA: ac.clA, aStall: ac.aStall, clMax: ac.clMax, maxAoA: ac.maxAoA, rollMul: 1 };
  const t = clamp((p.sweep - sw.min) / (sw.max - sw.min), 0, 1), lerp = (a, b) => a + (b - a) * t;
  return {
    cd0: lerp(ac.cd0, sw.cd0Max), clA: lerp(ac.clA, sw.clAMax), aStall: lerp(ac.aStall, sw.aStallMax),
    clMax: lerp(ac.clMax, sw.clMaxMax), maxAoA: lerp(ac.maxAoA, sw.maxAoAMax), rollMul: lerp(1, sw.rollMul),
  };
}
// AUTO 모드용: 현재 마하수로 후퇴각 목표를 연속 보간(swing.autoMachMin 이하=완전 펼침, autoMachMax 이상=완전 접음, smoothstep).
function swingAutoTarget(ac, mach) {
  const sw = ac.swing, t = clamp((mach - sw.autoMachMin) / (sw.autoMachMax - sw.autoMachMin), 0, 1), s = t * t * (3 - 2 * t);
  return sw.min + (sw.max - sw.min) * s;
}
// N키: 날개 후퇴각 프리셋(펼침/중간/최대후퇴)을 순환하고, 마지막 프리셋 다음엔 AUTO(속도 연동 자동 가변)로 넘어간다.
// AUTO 중 한 번 더 누르면 수동 조작(첫 프리셋)으로 돌아간다. 실제 액추에이터처럼 swing.rate(°/s)로 서서히 움직인다(stepPlayer).
function cycleSweep(W) {
  const p = W.player, sw = p.ac.swing; if (!sw) return;
  if (p.sweepAutoMode) { p.sweepAutoMode = false; p.sweepTarget = sw.presets[0]; msg(W, '날개 후퇴각 → ' + p.sweepTarget + '°(수동)', 2); return; }
  const i = sw.presets.findIndex((v) => Math.abs(v - p.sweepTarget) < 1);
  if (i < 0 || i >= sw.presets.length - 1) { p.sweepAutoMode = true; msg(W, '날개 후퇴각 → AUTO(속도에 따라 자동 조절)', 3); return; }
  p.sweepTarget = sw.presets[i + 1];
  msg(W, '날개 후퇴각 → ' + p.sweepTarget + '°(수동)', 2);
}

// K키 (또는 [ / ]): 플랩 모드 전환
// - 전투기: AUTO -> UP -> COMBAT -> TAKEOFF -> LANDING 순환
// - 비전투기(공격기/폭격기/순수요격기): UP -> TAKEOFF -> LANDING 순환
function cycleFlap(W, dir) {
  const p = W.player; if (!p || !p.alive) return;
  const order = typeof getFlapModeOrder === 'function' ? getFlapModeOrder(p.ac) : ['UP', 'TAKEOFF', 'LANDING'];
  const cur = p.flapMode || (typeof hasCombatFlaps === 'function' && hasCombatFlaps(p.ac) ? 'AUTO' : (p.onGround ? 'TAKEOFF' : 'UP'));
  const step = dir === -1 ? -1 : 1;
  const next = order[(order.indexOf(cur) + step + order.length) % order.length];
  p.flapMode = next;
  const desc = next === 'AUTO'
    ? 'AUTO (고도·속도·기어·적기 거리 기반 자동 최적 제어)'
    : (typeof FLAP_SPEC !== 'undefined' && FLAP_SPEC.modes[next] ? FLAP_SPEC.modes[next].label : next);
  call(W, `FLAPS: ${next}`, '#8de4ff');
  msg(W, `플랩 모드 전환 → ${desc}`, 2.5);
}

// AUTO 플랩 최적 결정: 내 고도(AGL), 속도(kt/Mach/실속비), 기어 상태, 적기 위치를 고려하여 최적 플랩 반환
function resolveActiveFlap(W, p) {
  const canCombat = typeof hasCombatFlaps === 'function' && hasCombatFlaps(p.ac);
  const mode = p.flapMode || (canCombat ? 'AUTO' : (p.onGround ? 'TAKEOFF' : 'UP'));
  p.flapMode = mode;
  if (mode !== 'AUTO') return (!canCombat && mode === 'COMBAT') ? 'TAKEOFF' : mode;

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

// 무장(폭탄·경어뢰·중량 미사일) 비대칭 투하 시 실제 물리 기반 롤 모멘트 충격 적용 (공격기는 자동 트림 보상기로 82% 상쇄)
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
function bombLb(p) { return p.bombType && BOMB[p.bombType] ? BOMB[p.bombType].lb * (p.st.bomb || 0) : 0; }

// 현재 기체(p)의 무장 목록을 [중량 lb, 파일런 롤 암(arm), 항력면적(cdA)] 배열로 수집한다.
// 하드코딩된 수치 대신 각 무장 상수(WPN, BOMB, AGM, KAB, SDB, KH59, KH69, KH29, KH31P, KH47, ASHM)의 실제 lb를 동적으로 참조한다.
// includeMissiles가 false(EASY / NORMAL 난이도의 조종성·항력 계산)이면 폭탄만 포함하고,
// true(HARD / ACE 난이도 또는 전체 중량 계산)이면 모든 미사일류를 중량별로 함께 포함한다.
function collectStoreItems(p, includeMissiles) {
  const s = p.st || {}, ac = p.ac || AIRCRAFT.f16;
  const isInternal = !!(STORES.internalAc && STORES.internalAc.includes(ac.key));
  const items = []; // 각 원소: { lb, arm, cdA }

  // 1) 자유낙하 폭탄 (전 난이도 공통 적용)
  const nb = s.bomb || 0;
  if (p.bombType && BOMB[p.bombType] && nb > 0) {
    const B = BOMB[p.bombType];
    const arms = p.bombArms || [];
    for (let i = 0; i < nb; i++) {
      const arm = arms[i] != null ? arms[i] : 0.6;
      items.push({ lb: B.lb, arm, cdA: B.cdA });
    }
  }

  // 보조 연료탱크(Drop Tanks x2): 투하하기 전까지 모든 난이도에서 탱크 자체 구조 중량 + 잔여 외부 연료 중량 및 기생항력 발생!
  if (p.hasDropTank && typeof DROP_TANK_SPEC !== 'undefined') {
    const dtCnt = DROP_TANK_SPEC.count || 2;
    const perTankLb = DROP_TANK_SPEC.emptyTankLb + ((p.extFuel || 0) / dtCnt);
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
  addMsl(s.sdb, sdbSpec(p).lb, p.hasGbu31 ? armsCfg.gbu31 : armsCfg.sdb, false);
  addMsl(s.kh59, KH59.lb, armsCfg.kh59, true);
  addMsl(s.kh69, kh69Spec(p).lb, armsCfg.kh69, false);
  addMsl(s.kh29, KH29.lb, armsCfg.kh29, true);
  addMsl(s.kh47, KH47.lb, armsCfg.kh47, true);
  addMsl(s.ashm, (typeof ashmSpec === 'function' ? ashmSpec(p.ac).lb : ASHM.lb), armsCfg.ashm, true); // 대형 대함미사일은 외부 파일런 장착
  addMsl(s.kh31p, armSpec(p).lb, p.hasAargm ? armsCfg.aargm : armsCfg.kh31p, !p.hasAargm);
  addMsl(s.admm, p.hasBmlu ? (typeof BMLU_SPEC !== 'undefined' ? BMLU_SPEC.lb : 18) : (typeof ADMM_SPEC !== 'undefined' ? ADMM_SPEC.lb : 85), p.hasBmlu ? armsCfg.bmlu : armsCfg.admm, false);
  const uavLb = (p.uavType === 'x40tls' && typeof X40_TLS_UAV_SPEC !== 'undefined') ? X40_TLS_UAV_SPEC.lb : (typeof UAV45_SPEC !== 'undefined' ? UAV45_SPEC.lb : 450);
  addMsl(s.uav45, uavLb, armsCfg.uav45, true);
  addMsl(s.mpbm, (typeof MPBM_SPEC !== 'undefined' ? MPBM_SPEC.lb : 620), armsCfg.mpbm, true);
  addMsl(s.torpedo, (typeof TORPEDO_SPEC !== 'undefined' ? TORPEDO_SPEC.lb : 608), armsCfg.torpedo, false);
  if (p.hasAsroc) addMsl(1, (typeof ASROC_SPEC !== 'undefined' ? ASROC_SPEC.lb : 180), armsCfg.asroc, true);
  if (p.hasGunPod) addMsl(1, GAU22_POD.lb, armsCfg.gunPod, true); // 외장 스텔스 건포드는 동체 하부 외부 장착

  return items;
}

function massKg(p) {
  const s = p.st || {};
  const w1 = WPN[resolveIrWpnKey(p)] || WPN.aim9;
  const w2 = p.slot2 && WPN[p.slot2] ? WPN[p.slot2] : WPN.aim120;
  const w3 = p.slot3 && WPN[p.slot3] ? WPN[p.slot3] : WPN.aim7;
  const weaponsLb =
    w1.lb * (s.aim9 || 0) +
    w2.lb * (s.aim120 || 0) +
    w3.lb * (s.aim7 || 0) +
    agmSpec(p).lb * (s.agm || 0) +
    sdbSpec(p).lb * (s.sdb || 0) +
    KH59.lb * (s.kh59 || 0) +
    kh69Spec(p).lb * (s.kh69 || 0) +
    KH29.lb * (s.kh29 || 0) +
    KH47.lb * (s.kh47 || 0) +
    (typeof ashmSpec === 'function' ? ashmSpec(p.ac).lb : ASHM.lb) * (s.ashm || 0) +
    armSpec(p).lb * (s.kh31p || 0) +
    (p.hasBmlu ? (typeof BMLU_SPEC !== 'undefined' ? BMLU_SPEC.lb : 18) : (typeof ADMM_SPEC !== 'undefined' ? ADMM_SPEC.lb : 85)) * (s.admm || 0) +
    ((p.uavType === 'x40tls' && typeof X40_TLS_UAV_SPEC !== 'undefined') ? X40_TLS_UAV_SPEC.lb : (typeof UAV45_SPEC !== 'undefined' ? UAV45_SPEC.lb : 450)) * (s.uav45 || 0) +
    (typeof MPBM_SPEC !== 'undefined' ? MPBM_SPEC.lb : 620) * (s.mpbm || 0) +
    (typeof TORPEDO_SPEC !== 'undefined' ? TORPEDO_SPEC.lb : 608) * (s.torpedo || 0) +
    (p.hasAsroc ? (typeof ASROC_SPEC !== 'undefined' ? ASROC_SPEC.lb : 180) : 0) +
    (p.hasGunPod ? GAU22_POD.lb : 0) +
    bombLb(p);
  const dropTankLb = (p.hasDropTank && typeof DROP_TANK_SPEC !== 'undefined')
    ? (DROP_TANK_SPEC.count * DROP_TANK_SPEC.emptyTankLb + (p.extFuel || 0))
    : 0;
  const effFuelLb = p.ac.cordiumFuelWeightLb != null ? Math.min(p.fuel || 0, p.ac.cordiumFuelWeightLb) : (p.fuel || 0);
  return (p.ac.emptyLb + effFuelLb + weaponsLb + dropTankLb) * LB;
}

// 외부 무장 장착에 의한 회전 둔화 및 항력 계수:
// - EASY / NORMAL: 폭탄(BOMB)과 F-15EX 과적재만 적용
// - HARD / ACE: 모든 미사일류의 중량·파일런 위치에 따른 롤/피치/요 둔화 및 기생항력(stDrag) 적용 (발사 시 실시간 회복)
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
  return res;
}

// 적 편대 스폰 위치: 기지 기준 방위각/거리 랜덤. opt.spawnAz(deg)/opt.spawnRange(m)로 고정 가능(테스트용).
function rollSpawn(opt, rng) {   // rng: [최소, 최대] m (생략 시 SPAWN 범위). 난수 소비 횟수는 동일
  const azDeg = opt.spawnAz != null ? opt.spawnAz : rsym(SPAWN.azDeg);
  const range = opt.spawnRange != null ? opt.spawnRange : (rng ? rng[0] : SPAWN.rangeMin) + rnd() * ((rng ? rng[1] : SPAWN.rangeMax) - (rng ? rng[0] : SPAWN.rangeMin));
  const az = azDeg * D2R, out = [Math.sin(az), 0, Math.cos(az)];   // 기지 -> 스폰 방향
  const fwd = V.mul(out, -1);                                        // 폭격기 진행 방향 (기지 직진)
  return { azDeg, range, out, fwd, side: [-fwd[2], 0, fwd[0]] };
}

// 편대 구성 랜덤화. 좌표는 편대 중심 기준 [fo: 진행방향 앞이 +, so: 측면 오프셋]. 폭격기 4기/호위기 2기 수는 고정.
// 폭격기: 폭격기 4기의 무게중심이 편대 중심(=스폰 지점)에 오도록 보정, 선두(fo 최대)가 bombers[0].
// 호위기: 폭격기와 최소 이격 보장(전방/측방/후방 배치 모두 폭격기 군집 외곽에서 2km 이상).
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
  if (opt.difficulty && typeof setDifficulty === 'function') setDifficulty(opt.difficulty);
  if (opt.seed != null) setSeed(opt.seed);
  const mission = [1, 2, 3, 4, 5, 5.5, 6, 6.5, 7, 8, 9, 10, 11, 12, 13].includes(opt.mission) ? opt.mission : 1;
  if (mission === 5.5) opt.aircraft = 'f35c_nuke';         // 미션 5.5(구 4.5)는 F-35C(B61-12 전술핵 1발, 자위 무장 없음) 고정
  MISSION3_ACTIVE = mission === 4 || mission === 5 || mission === 7 || mission === 8 || mission === 10 || mission === 12 || mission === 13;   // 미션 4/5/7/8/10은 전역 평지/해면(고도 0), 미션 3/9는 육상 기지 지형 사용!
  MISSION4_ACTIVE = mission === 6;                    // 미션 6(구 5)은 협곡 지형
  MISSION45_ACTIVE = mission === 5.5;                 // 미션 5.5(구 4.5)는 남쪽 해역(항모) + 북쪽 블랙 마운틴 분지 지형
  const W = {
    t: 0, player: null, bombers: [], escorts: [], missiles: [], decoys: [], bullets: [], fx: [], msgs: [],
    mission, ground: [], bombs: [], sdbs: [], sams: [], agms: [], kh59s: [], kh69s: [], kh29s: [], kh47s: [], ashms: [], kh31ps: [], admms: [], torpedoes: [], asrocs: [], mpbms: [], mpbmBlasts: [], altMissiles: [], altWarnT: 0, altReloadT: 0, silo: null, guidedMissile: null, kh29Guide: null,
    testNoEnemyFire: !!(opt.test || (typeof window !== 'undefined' && window.location && window.location.search.includes('test'))),
    phase: mission === 10 ? 'CHAND_COOLING' : mission === 9 ? 'XANXUS_BLOCKADE' : mission === 8 ? (opt.air ? 'SUB_HUNT' : 'TAKEOFF') : mission === 7 ? 'AAS_RAID' : mission === 6 ? 'CANYON' : (mission === 4 || mission === 5) ? 'COMBAT' : mission === 3 ? 'STRIKE' : opt.air ? (mission === 2 ? 'STRIKE' : 'INTERCEPT') : 'TAKEOFF', over: null, deathCause: '', kills: 0, god: !!opt.god,
    wingmen: [], order: 'HOLD', orderT: -99, wingT: 0, allies: [], alliesTotal: 0, friendlyLost: 0, cutscene: null,
    rwr: [], rwrT: 0, retreatT: -1, hitSeq: 0, callout: null, hitInfo: null, gunHitT: -9, flash: 0, irLock: false,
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
  };
  if (typeof initMissionEnvironment === 'function') initMissionEnvironment(W);
  W.player = makePlayer(!!opt.air || mission === 13 || mission === 12 || mission === 10 || mission === 9 || mission === 7 || mission === 6 || mission === 5 || mission === 4 || mission === 3, opt.loadout, opt.aircraft, W.mission, !!opt.dropTank);
  if (W.mission === 2) { buildMission2(W, opt); spawnWingmen(W, !!opt.air); return W; }
  if (W.mission === 3) { buildMission10(W, opt); return W; }
  if (W.mission === 4) { initMission3Fleet(W); return W; }
  if (W.mission === 5) { buildMission3(W, opt); return W; }
  if (W.mission === 5.5) { buildMission45(W, opt); return W; }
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
// 미션 1 웨이브 스폰. 1파는 기존과 같은 난수 순서(rollSpawn → rollFormation)를 유지한다. 2, 3파는 방위각 랜덤(opt.spawnAz로 고정 가능)이고
// 거리는 MISSION1_WAVES가 정한다. 각 기체는 자기 파의 진행방향(hfwd/hside)과 파 번호(wave)를 들고 있어 파마다 방향이 달라도 된다.
function spawnWave(W, opt, wave) {
  const WV = (typeof getMission1WaveSpec === 'function') ? getMission1WaveSpec() : MISSION1_WAVES;
  const o = wave === 1 ? opt : { spawnAz: opt.spawnAz, spawnRange: wave === 2 ? WV.w2.range : WV.w3.range };
  const sp = rollSpawn(o);
  if (wave === 1) { W.spawn = sp; W.fwd = sp.fwd; W.side = sp.side; }
  // 편대 좌표: 스폰 중심에서 진행방향(fo, 앞이 +) / 측면(so) 오프셋
  const at = (fo, so, y) => { const p = V.madd(V.madd(V.mul(sp.out, sp.range), sp.fwd, fo), sp.side, so); p[1] = y; return p; };
  const tag = (x) => { x.wave = wave; x.hfwd = sp.fwd; x.hside = sp.side; x.hpMax = x.hp; return x; };
  if (wave === 3) {   // 초고속 폭격기: 횡대, 마하 mach0에서 시작 (이후 aiBomber가 가속)
    const n = WV.w3.bombers;
    for (let i = 0; i < n; i++) {
      const b = tag(mkBomber(at(0, (i - (n - 1) / 2) * WV.w3.spacing, 6000), sp.fwd, { fast: true }));
      b.vel = V.mul(sp.fwd, WV.w3.mach0 * soundSpd(6000)); b.form = { fo: 0, so: (i - (n - 1) / 2) * WV.w3.spacing };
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
  for (const f of fm.bombers) { const b = tag(mkBomber(at(f.fo, f.so, 6000), sp.fwd)); b.form = f; W.bombers.push(b); }
  escorts.forEach((f, i) => {
    const code = (i % 2 === 1) ? '27' : '16';
    const e = tag(mkEscort(code, at(f.fo, f.so, f.y), i % 2 ? 1 : -1, sp.fwd));
    if (code !== '16' && ENEMY_TYPES[code]) e.gMax = ENEMY_TYPES[code].g;
    e.sta = f;
    W.escorts.push(e);
  });
}
// ---------- 미션 3: 편대 교전 ----------
// 공중 시작(기지에서 멀리 떨어진 평지 전장). 적 8기(F-16/F-15/F/A-18 혼성)는 SPAWN 방위·거리(플레이어 start 기준)에서 플레이어를 추적하며 접근한다.
function buildMission3(W, opt) {
  const C = MISSION3, P = W.player, sp = rollSpawn(opt, C.spawnRange), E = C.enemies;
  P.pos = C.start.slice();   // 속도/자세는 공중 시작 기본값(북쪽 +z, 230m/s)
  const fwd = V.norm([-sp.out[0], 0, -sp.out[2]]), side = [-fwd[2], 0, fwd[0]], center = V.madd(P.pos, sp.out, sp.range);
  W.fwd = fwd; W.side = side; W.spawn = sp;
  const mix = E.mix.slice(); for (let i = mix.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [mix[i], mix[j]] = [mix[j], mix[i]]; }
  mix.forEach((code, i) => {
    const so = ((i % 4) - 1.5) * E.lateral + rsym(E.lateral * 0.15), fo = (i < 4 ? 0 : -E.depth) + rsym(E.depth * 0.15);
    const pos = V.madd(V.madd(center, fwd, fo), side, so); pos[1] = E.altMin + rnd() * E.altSpan;
    const e = mkEscort(code, pos, i % 2 ? 1 : -1, fwd);
    e.hfwd = fwd; e.hside = side; e.hunt = true; e.m3tgt = true; e.isShaheen = true; e.hpMax = e.hp;
    if (code !== '16') e.gMax = ENEMY_TYPES[code].g;
    W.escorts.push(e);
  });
  W.retreatPt = [C.retreat.x, C.retreat.alt, C.retreat.z];
  spawnWingmen(W, true, C.wingmen.count, C.wingmen.ac);   // 윙맨 F-15E 1기 (난수 미사용: 적 스폰 시드 재현성 유지)
  msg(W, '교전 개시: 적기 8기(F-16/F-15/F/A-18 혼성)를 전멸시켜라 - 전멸 시 서쪽 퇴각 지점이 표시된다', 8);
}
// 윙맨 스폰(미션 1): 공중 시작이면 내 편대 슬롯, 지상 시작이면 비행장 상공 선회 궤도에 3분의 1씩 배치. 난수를 쓰지 않는다(기존 시드 재현성 유지).
function spawnWingmen(W, air, count, acKey) {
  const P = W.player;
  for (let i = 0; i < (count != null ? count : WINGMAN.count); i++) {
    let pos, vel;
    let gs = null;
    if (air) { const s = WINGMAN.slots[i % WINGMAN.slots.length]; pos = V.add(P.pos, [s[0], s[2], s[1]]); vel = P.vel.slice(); }
    else {   // 지상 출격: 활주로에 주기. 0번기=플레이어와 편대이륙(FORM), 나머지=미션 업데이트까지 대기(PARK)
      const s = WINGMAN.parkSlots[i % WINGMAN.parkSlots.length];
      pos = [s[0], terrainH(s[0], s[1]) + P.ac.gearH, s[1]]; vel = [0, 0, 0.01]; gs = i === 0 ? 'FORM' : 'PARK';
    }
    const wm = mkWingman(i, pos, vel, acKey); wm.gs = gs; if (gs) wm.status = gs === 'FORM' ? 'TKOFF' : 'PARKED';
    W.wingmen.push(wm);
  }
}
// ---------- 미션 2: 대공망 배치 ----------
// 지상 표적 객체 (mkAc 재사용: pos/radius/hp/alive). 위치 y는 지형 위 2m(폭발 판정 중심).
function mkGround(kind, x, z, extra) {
  const S = kind === 'sam' ? SAM : kind === 'silo' ? SILO : kind === 'redtarget' ? TEST_TARGET : AAG;
  const g = mkAc(kind, [x, terrainH(x, z) + 2, z], [0, 0, 1], Object.assign({ side: 1, hp: S.hp, radius: S.radius, heat: 1 }, extra));
  g.vel = [0, 0, 0]; g.hpMax = g.hp; return g;
}
// 묶음(AAG 2 + SAM 1) x MISSION2.clusters. 묶음은 기지 기준 좌우 반대편에 하나씩, 비교적 평탄한 지점을 고른다.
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
  sites.forEach((s, k) => {
    const u = V.norm([s.x, 0, s.z]), t = [-u[2], 0, u[0]], sp = C.spacing;
    const sam = mkGround('sam', s.x, s.z, { cluster: k, state: 'IDLE', lockT: 0, stock: SAM.stock, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0 });
    const a1 = mkGround('aag', s.x + t[0] * sp + u[0] * 4, s.z + t[2] * sp + u[2] * 4, { cluster: k, burstT: 0, pauseT: rnd() * 1.0, gunAcc: 0 });
    const a2 = mkGround('aag', s.x - t[0] * sp * 0.9 - u[0] * 5, s.z - t[2] * sp * 0.9 - u[2] * 5, { cluster: k, burstT: 0, pauseT: rnd() * 1.0, gunAcc: 0 });
    W.ground.push(sam, a1, a2);
  });
  W.fwd = [0, 0, -1]; W.side = [1, 0, 0];
  msg(W, `이륙 → 대공망 제압: SAM ${W.ground.filter((g) => g.kind === 'sam').length} / AAG ${W.ground.filter((g) => g.kind === 'aag').length} 파괴 (폭탄 key 5, 좌클릭 투하, CCIP 십자 표시)`, 9);
}
// ---------- 미션 4: 협곡 침투 (공중 스폰, 제한고도 700m + 고도제한 요격망) ----------
// 사일로(목표) + 주변 SAM 2 / AAG 2를 분지(canyonHalfWidthEff의 사일로 보정 구간)에 배치한다.
function buildMission4(W, opt) {
  const siloX = canyonCenterX(MISSION4.totalDist), siloZ = MISSION4.totalDist;
  const silo = mkGround('silo', siloX, siloZ, {});
  W.ground.push(silo); W.silo = silo;
  const defs = [
    [-650, -350, 'sam'], [650, 300, 'sam'], [-420, 220, 'aag'], [430, -260, 'aag'],
  ];
  for (const [dx, dz, kind] of defs) {
    const extra = kind === 'sam'
      ? { state: 'IDLE', lockT: 0, stock: SAM.stock, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0 }
      : { burstT: 0, pauseT: rnd() * 1.0, gunAcc: 0 };
    W.ground.push(mkGround(kind, siloX + dx, siloZ + dz, extra));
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

// ---------- 미션 4.5: 극비 작전 — 후방 침투 (F-35C + B61-12 전술핵 단독 잠입) ----------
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

// 미션 4.5 전용 EAM 실패 처리 (시간 초과 시 호출: 레이더망이 더 촘촘해지고 3회 실패 시 영구 잠금 -> 복귀 명령)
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

// 적 지상기지 활주로에서 요격기 편대 이륙 스폰
function spawnM45Scramble(W, code, label, count, hpVal, aim120Cnt, aim9Cnt) {
  const af = MISSION45.airfieldPos, P = W.player;
  for (let i = 0; i < count; i++) {
    const sx = af[0] + ((i % 2) * 90 - 45), sz = af[2] - Math.floor(i / 2) * 180;
    const sy = terrainH(sx, sz) + 180 + (i * 35);
    const dir = V.norm(V.sub(P.pos, [sx, sy, sz]));
    const e = mkEscort(code, [sx, sy, sz], i % 2 ? 1 : -1, dir);
    e.callsign = `${label} ${i + 1}`;
    e.hfwd = dir; e.hside = [-dir[2], 0, dir[0]]; e.hunt = true;
    e.hp = e.hpMax = hpVal;
    e.gMax = 9.0;
    e.st.aim120 = aim120Cnt;
    e.st.aim9 = aim9Cnt;
    W.escorts.push(e);
  }
}

// 레이더 피탐지망 발각 트리거: 경보 단계 상승 + SAM 일제사격 2배수 증가 + 최초 발각 시 F-16V 4기 즉시 이륙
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

// 지점 pos가 레이더 사이트 g의 역원뿔(위로 갈수록 넓어지는 조사각) 내부에 있고 지형(산벽)에 가려지지 않았는지 판정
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

// 미션4 고도제한 요격망: 기만체/빔 전부 무효 - 지형 차폐로만 유도를 끊을 수 있다(영구 상실, 재추적 불가).
// 사일로 파괴 전(CANYON 단계)에만 적용된다 - 사일로가 깨져 RETREAT로 넘어가면 고도제한이 풀려 자유 고도로 귀환할 수 있다.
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

// ---------- 피해 ----------
function killAc(W, a, src) {
  if (!a.alive) return;
  a.alive = false; a.hp = Math.min(a.hp, 0);
  W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: a.kind === 'bomber' });
  if (a.kind === 'player') {
    W.over = 'DEAD'; W.deathCause = src || '격추/추락';
    const safePos = (a.pos && a.pos.slice) ? a.pos.slice() : [0, 0, 0];
    const safeVel = (a.vel && a.vel.slice) ? a.vel.slice() : [0, 0, 0];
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
    W.kills++; masteryKill(W, a); acMasteryKill(W, a);
    W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
    if (a.partType === 'coolingUnit') {
      const remC = (W.chandelier && W.chandelier.parts) ? W.chandelier.parts.filter((p) => p.partType === 'coolingUnit' && !p.destroyed && p.alive).length : 0;
      call(W, `${a.name} DESTROYED! (COOLING LEFT: ${remC}/10)`, '#7dff8a');
      msg(W, `${a.callsign} 파괴 완료! (잔여 주 냉각 장치: ${remC}/10기)`, 3.8);
    } else if (a.partType === 'coolingCover') {
      if (W.chandelier && W.chandelier.parts) {
        const cool = W.chandelier.parts.find((p) => p.partKey === a.targetCoolKey);
        if (cool) { cool.covered = false; cool.hitDirRule = null; }
      }
      call(W, `${a.name} BLOWN OFF! — COOLING UNIT EXPOSED!`, '#ffd24a');
      msg(W, `${a.callsign} 파괴! 이제 아래쪽 냉각 장치를 위에서도 자유롭게 타격할 수 있습니다!`, 4.0);
    } else if (a.partType === 'backupCooling') {
      call(W, `BACKUP COOLING DESTROYED! — MAIN BARREL OPENING!`, '#ff9a3c');
      msg(W, `하부 통로 예비 냉각 장치 완파! 통로 북쪽 출구로 그대로 직진해 탈출하십시오!`, 5.0);
    } else if (a.partType === 'barrelCore') {
      call(W, `CHANDELIER CORE DESTROYED!`, '#7dff8a');
      msg(W, `주포신 내부 중심 코어 완파!`, 4.5);
    } else {
      call(W, `${a.name} DESTROYED!`, '#7dff8a');
      msg(W, `샹들리에 방공포 [${a.callsign}] 파괴!`, 3.0);
    }
  }
  else if (a.isXanxusPart) {
    a.destroyed = true;
    W.kills++; masteryKill(W, a); acMasteryKill(W, a);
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
      msg(W, `${a.callsign} 파괴 완료! 안쪽의 보조 무한궤도 2개가 노출되었습니다! (잔여 스커트: ${remS}/4)`, 4.2);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'skirtBroken', false);
    } else if (a.partType === 'auxTrack') {
      const remT = (W.xanxus && W.xanxus.parts) ? W.xanxus.parts.filter((p) => p.partType === 'auxTrack' && !p.destroyed).length : 0;
      call(W, `${a.name} DESTROYED! (TRACKS LEFT: ${remT}/8)`, '#ff9a3c');
      msg(W, `${a.callsign} 파괴! (잔여 보조 무한궤도: ${remT}/8개)`, 3.5);
    } else if (a.partType === 'primaryPower') {
      const remP = (W.xanxus && W.xanxus.parts) ? W.xanxus.parts.filter((p) => p.partType === 'primaryPower' && !p.destroyed).length : 0;
      call(W, `${a.name} DESTROYED! — DAMPER FAILING! (${remP}/2)`, '#ffd24a');
      msg(W, `${a.callsign} 파괴! 유압 완충기가 정지하며 차체가 기울기 시작합니다! (잔여 1차 동력원: ${remP}/2기)`, 4.2);
    } else if (a.partType === 'thruster') {
      const remTh = (W.xanxus && W.xanxus.parts) ? W.xanxus.parts.filter((p) => p.partType === 'thruster' && !p.destroyed).length : 0;
      call(W, `${a.name} DESTROYED! (THRUSTERS LEFT: ${remTh}/2)`, '#ff5555');
      msg(W, `${a.callsign} 폭발! (잔여 로켓 스러스터 블록: ${remTh}/2기)`, 4.0);
    } else if (a.partType === 'xanxusCore') {
      call(W, `REACTOR CORE DESTROYED!`, '#7dff8a');
      msg(W, `육상전함 주포 하부 중앙 원자로 코어 완파!`, 4.5);
    } else {
      call(W, `${a.name} DESTROYED!`, '#7dff8a');
      msg(W, `육상전함 무장 [${a.callsign}] 파괴 완료! (재생 불가)`, 3.5);
    }
  }
  else if (a.kind === 'silo') {
    W.kills++; msg(W, 'SILO DESTROYED - 협곡을 빠져나가면 CLEAR', 6); acMasteryKill(W, null);
    W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
  }
  else if (a.kind === 'ship') {
    W.kills++; const left = W.ground.filter((g) => g.kind === 'ship' && g.alive).length;
    msg(W, 'SUNK: ' + a.name + ' 격침! (잔여 함선 ' + left + '/' + W.ground.filter((g) => g.kind === 'ship').length + ')', 4); acMasteryKill(W, null);
    W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
  }
  else if (a.kind === 'aag' || a.kind === 'sam' || (!a.friendly && (a.kind === 'tank' || a.kind === 'bunker' || a.kind === 'truck'))) {
    W.kills++; const left = W.ground.filter((g) => g.alive).length;
    const tLabel = a.name || (a.kind === 'sam' ? 'SAM' : a.kind === 'aag' ? 'AAG' : a.kind.toUpperCase());
    msg(W, `DESTROYED: ${tLabel}  (잔여 지상표적 ${left}/${W.ground.length})`, 3); acMasteryKill(W, null);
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
    call(W, `${a.code} LOST`, '#fa4');
    msg(W, `아군 ${a.isUav45 ? '슬레이브 무인기 ' + a.code + ' (UAV-45 Malebolge)' : a.squadLabel ? a.squadLabel + ' [' + a.code + ']' : '윙맨 ' + a.code} 격추! (원인: ${src || '격추/추락'})`, 4);
  }
  else if (a.isSubPart) {
    W.kills++; masteryKill(W, a); acMasteryKill(W, a);
    W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
    if (a.partType === 'ballast') {
      const remB = (W.sub && W.sub.parts) ? W.sub.parts.filter((p) => p.partType === 'ballast' && p.alive).length : 0;
      call(W, `${a.name} DESTROYED! (BALLAST LEFT: ${remB}/4)`, '#ff9a3c');
      msg(W, `${a.callsign} 파괴 완료! (잔여 밸러스트 탱크: ${remB}/4기)`, 4);
    } else if (a.partType === 'subWpn') {
      call(W, `${a.name} DESTROYED!`, '#7dff8a');
      msg(W, `알리콘 무장 [${a.callsign}] 완전 파괴! (재생 불가)`, 3.5);
    } else if (a.partType === 'cannonCore') {
      if (W.sub) {
        W.sub.alive = false;
        for (let k = -4; k <= 4; k++) {
          W.fx.push({ type: 'boom', pos: V.add(W.sub.pos, V.mul(W.sub.f, k * 50)), t: 0, big: true });
        }
      }
      for (const u of W.escorts) if (u.alive && u.isSluav) killAc(W, u, '모함(알리콘) 격침으로 인한 제어 상실');
      call(W, 'ALICORN RAIL CANNON DESTROYED — TARGET SUNK!', '#7dff8a');
      msg(W, '초대형 전략 레일건 하부 구동부 유폭! 잠수항공모함 알리콘이 침몰합니다!', 7);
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
      W.kills++; masteryKill(W, a); acMasteryKill(W, a);
      W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
      if (W.aas) {
        W.aas.alive = false;
        for (let k = -4; k <= 4; k++) {
          W.fx.push({ type: 'boom', pos: V.add(W.aas.pos, V.mul(W.aas.r, k * 115)), t: 0, big: true });
        }
      }
      for (const u of W.escorts) if (u.alive && u.isM6Uav) killAc(W, u, '모함(AAS) 추락으로 인한 제어 상실');
      call(W, 'AAS VENTRAL CORE DESTROYED — TARGET SPLASH!', '#7dff8a');
      msg(W, 'AAS 동체 하부 코어 완전 파괴! 전략 공중전함 아스널 버드가 연쇄 폭발하며 추락합니다!', 7);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'aasDestroyed', true);
    } else if (a.partType === 'aasWeapon') {
      W.kills++; masteryKill(W, a); acMasteryKill(W, a);
      W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
      if (a.wpnKind === 'tls' && W.aas && W.aas.tls) {
        W.aas.tls.state = 'DEAD';
        W.aas.tls.timer = 0;
        W.tlsWarn = false;
        call(W, 'AAS FORWARD TLS DESTROYED!', '#7dff8a');
        msg(W, 'AAS 전방 TLS 대구경 레이저 유닛 완전 파괴! (재생 불가 — 전방 레이저 위협 소멸)', 4.5);
      } else if (a.wpnKind === 'plsl') {
        call(W, 'AAS REAR PLSL TURRET DESTROYED!', '#7dff8a');
        msg(W, 'AAS 후방 펄스 레이저(PLSL) 포대 완전 파괴! (재생 불가 — 후방 레이저 위협 소멸)', 4.5);
      } else {
        const remSam = (W.aas && W.aas.parts) ? W.aas.parts.filter((p) => p.wpnKind === 'sam' && p.alive).length : 0;
        call(W, `${a.name} DESTROYED! (SAM LEFT: ${remSam}/12)`, '#7dff8a');
        msg(W, `${a.callsign} 파괴 완료! (잔여 AAS 상부 SAM 포대: ${remSam}/12기)`, 3.2);
      }
    } else {
      W.kills++; masteryKill(W, a); acMasteryKill(W, a);
      W.hitSeq++; W.hitInfo = { t: W.t, kill: true };
      const rem = (W.aas && W.aas.parts) ? W.aas.parts.filter((p) => (p.partType === 'mainProp' || p.partType === 'subProp') && (p.alive || p.regenTimer > 0)).length : 0;
      call(W, `${a.name} DESTROYED! (PROPS LEFT: ${rem})`, '#ff9a3c');
      msg(W, `${a.callsign} 완전 파괴! (잔여 프로펠러: ${rem}기)`, 3.5);
      if (a.partType === 'mainProp' || rem === 5 || rem === 2) {
        if (typeof spawnAasUavSwarm === 'function') spawnAasUavSwarm(W, AAS_SPEC.uav.emergencyCount, 'EMERGENCY');
      }
    }
  }
  else if (a.ace) {
    W.kills++;
    if (typeof recordBlackboxKill === 'function') recordBlackboxKill(W, a, src, (a.cred && a.cred.type) || null);
    msg(W, 'SPLASH: ' + a.callsign + ' 격추', 5); masteryKill(W, a); acMasteryKill(W, a);
  }
  else {
    W.kills++;
    if (typeof recordBlackboxKill === 'function') recordBlackboxKill(W, a, src, (a.cred && a.cred.type) || null);
    masteryKill(W, a); acMasteryKill(W, a);
    msg(W, 'SPLASH: ' + (a.kind === 'bomber' ? '폭격기' : (W.mission === 4 || W.mission === 5) && ENEMY_TYPES[a.code] ? (a.callsign || ENEMY_TYPES[a.code].name) : '호위기 "' + a.code + '"') + ' 격추', 3);
    if (W.mission === 12 && a.isAquila && W.aquilaEntered30km && !W.over) {
      if (typeof triggerStonehengeAquilaVictory === 'function') triggerStonehengeAquilaVictory(W, a);
    }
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
// sim.js — 기동 격추(Maneuver Kill) 시 탑승 기체 및 장착한 모든 마스터리 무장 +2 지급 함수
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
    else if (P.slot2 === 'aim120d' || (!P.slot2 && P.st && (P.st.aim120 > 0 || (P.baseSt && P.baseSt.aim120 > 0)))) equippedFams.add('aim120');
    // 슬롯 3 (SARH/BVR): AIM-7 계열 (R-37M, Meteor 제외)
    if (P.slot3 === 'aim7p' || (!P.slot3 && P.st && (P.st.aim7 > 0 || (P.baseSt && P.baseSt.aim7 > 0)))) equippedFams.add('aim7');

    if (equippedFams.size > 0) {
      for (const fam of equippedFams) {
        if (MASTERY_KILLS[fam] != null) MASTERY_KILLS[fam] += 2;
      }
      if (typeof saveMastery === 'function') saveMastery();
    }
  }

  W.kills = (W.kills || 0) + 1;
  call(W, 'MANEUVER KILL! (ALL MASTERY +2)', '#ffd24a');
  msg(W, `기동 격추 성공! (${victim.callsign || victim.name || '적기'} 지형 충돌 유도 — 탑승 기체 및 장착 무장 마스터리 +2)`, 5);
}
// 기체 마스터리 킬 인정: 공중 표적(a.pDmg 존재)은 무기 마스터리와 같은 기준(막타 또는 누적 피해 70% 이상 어시스트)을 플레이어 전과로 본다.
// 지상 표적/사일로(a=null로 호출)는 적이 그 무기(AGM/폭탄/Kh)를 쓰지 않으므로 명중 자체가 곧 플레이어 전과라 조건 없이 인정한다.
function acMasteryKill(W, a) {
  if (!AC_MASTERY_CFG.count) return;
  if (a) {   // a=null(지상 표적/사일로)이면 항상 인정. a가 있으면(공중 표적) 플레이어 전과인지 확인 - 윙맨 단독 격추(a.pDmg 없음)는 제외.
    const d = a.pDmg || {}; let total = 0;
    for (const k in d) total += d[k];
    const credited = (a.cred && a.cred.by === 'player') || a.aesaJamCred || total >= MASTERY.assistFrac * (a.pMax || a.hpMax || 1);
    if (!credited) return;
  }
  const fam = AC_FAMILY[W.player.ac.key] || W.player.ac.key;
  if (!(fam in AC_MASTERY_KILLS)) return;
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
    return;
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
}
// 플레이어가 입힌 피해 기록(무장 종류별, 남은 HP로 상한): 마스터리 킬 인정(70% 어시스트)에 사용
function recordPlayerDmg(A, type, dmg) {
  if (!A.pDmg) { A.pDmg = {}; A.pMax = A.hpMax || A.hp; }
  A.pDmg[type] = (A.pDmg[type] || 0) + clamp(dmg, 0, Math.max(0, A.hp));
}
// 무장 마스터리 킬: 막타를 플레이어 미사일이 쳤으면 그 미사일 종류 +1, 아니면 플레이어 누적 피해가 최대 HP의 MASTERY.assistFrac 이상일 때 가장 큰 피해를 준 미사일 종류 +1
function masteryKill(W, a) {
  const d = a.pDmg; if (!d) return;
  let total = 0, best = null, bv = 0;
  for (const k in d) { total += d[k]; if (k !== 'gun' && d[k] > bv) { best = k; bv = d[k]; } }
  let type = null;
  if (a.cred && a.cred.by === 'player' && a.cred.type !== 'gun') type = a.cred.type;
  else if (best && total >= MASTERY.assistFrac * (a.pMax || a.hpMax || 1)) type = best;
  if (!type) return;
  const fam = type === 'aim7p' ? 'aim7' : type === 'aim120d' ? 'aim120' : type === 'mica_ir_ng' ? 'mica_ir' : type === 'mica_em_ng' ? 'mica_em' : type;
  if (!MASTERY_CFG.count || !(fam in MASTERY_KILLS)) return;
  const before = masteryOn(fam);
  MASTERY_KILLS[fam]++; saveMastery();
  W.masteryKills = W.masteryKills || {}; W.masteryKills[fam] = (W.masteryKills[fam] || 0) + 1;
  const M = MASTERY[fam];
  if (!before && masteryOn(fam)) msg(W, M.name + ' 마스터리 달성! 다음 출격부터 ' + M.label + ' 대신 ' + M.name + ' 사용', 6);
  else if (!masteryOn(fam)) msg(W, M.label + ' 마스터리 ' + MASTERY_KILLS[fam] + '/' + M.need, 2.5);
}
// AAS 파괴 가능 무장(TLS / PLSL / SAM) 방향별 타격 조건 판정
// - TLS (FRONT): 무조건 정면에서 타격해야 함 (공격자/발사체가 타겟 기준 AAS 전방(+f) 반구에 있거나 정면에서 날아와야 함)
// - SAM (TOP): 무조건 상부에서 타격해야 함 (공격자/발사체가 타겟 기준 상부(+u)에 있거나 위에서 아래로 내리꽂혀야 함)
// - PLSL (REAR_LOWER): 무조건 후방 아래쪽에서 타격해야 함 (공격자/발사체가 타겟 기준 후방(-f)이면서 하부(-u)에서 타격해야 함)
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
    if (isGunHit) {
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
  a.cred = cred || null;   // 마지막 피해의 출처(플레이어 막타 판정용)
  a.hp -= amt;
  if (a.hp <= 0) killAc(W, a, src);
}

// ---------- 지형 시선 / 노치 ----------
function hasLOS(a, b) {
  const d = V.sub(b, a), n = Math.max(2, Math.min(40, Math.floor(V.len(d) / 1500)));
  for (let i = 1; i < n; i++) {
    const t = i / n, x = a[0] + d[0] * t, z = a[2] + d[2] * t, y = a[1] + d[1] * t;
    if (y < terrainH(x, z)) return false;
  }
  return true;
}
// 틱(0.1s)당 락 해제 확률: |range-rate| 40~20 매우 낮음, 20~0 급상승, 10에서 5%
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

// ---------- 플레이어 ----------
// 조파항력: 일반 기체는 음속 장벽(M0.95~1.05)에서 급증해 AB 없이는 음속 돌파가 불가능하며, 슈퍼크루즈 기체(F-22A/Su-57)는 천음속 파형항력이 낮아 100% 밀파워로 음속 돌파 가능
function waveCD(M, sc) {
  if (M < 0.85) return 0;
  if (sc) {
    if (M < 1.1) return 0.018 * (M - 0.85) / 0.25;
    return 0.018 - 0.008 * clamp((M - 1.1) / 0.9, 0, 1);
  }
  if (M < 1.05) return 0.068 * Math.pow((M - 0.85) / 0.20, 1.4);
  return 0.045 - 0.022 * clamp((M - 1.05) / 0.95, 0, 1);
}
// 미사일 발사 가능 거리: 고도가 높을수록 길어지며, 초음속 비행 중 발사 시 운동에너지 보너스(요격기는 2.4배)가 추가 적용됨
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
function clOf(a, gear, aero, ac, p) {
  const flapCl0 = (p && p.flapDCl0) || 0;
  const flapClMax = (p && p.flapDClMax) || 0;
  const flapStall = (p && p.flapDStall) || 0;
  const tfrStallBonus = (p && p.tfrOn && !p.onGround && typeof TFR_SPEC !== 'undefined') ? (TFR_SPEC.aoaStallBonusDeg || 5.5) * D2R : 0;
  const effStall = aero.aStall + flapStall + tfrStallBonus;
  const effClMax = aero.clMax + flapClMax;
  const cl0 = (gear ? 0.3 : 0) + flapCl0, aa = Math.abs(a);
  // 함재기 저속 안정성: 실속 임계각 초과 시에도 양력 붕괴 기울기를 35% 완화하여 저속 고받음각 양력 유지
  const isCarrier = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(ac);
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
  return clVal;
}

function stepPlayer(W, p, inp, dt) {
  p.t += dt;
  const sys = (typeof initSubsystems === 'function') ? initSubsystems(p) : null;
  if (sys) {
    if (sys.computer.dead) p.fcs = false;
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
  if (inp.thr != null) p.thr = clamp(inp.thr, 0, 1);
  p.brake = !!inp.brake;
  if (p.ac.swing) { // 가변익 액추에이터: AUTO면 현재 마하수로 목표를 매 프레임 갱신, 아니면 수동 프리셋 그대로. swing.rate(°/s)로 서서히 수렴.
    if (p.sweepAutoMode) p.sweepTarget = swingAutoTarget(p.ac, V.len(p.vel) / soundSpd(p.pos[1]));
    const maxStep = p.ac.swing.rate * dt;
    p.sweep += clamp(p.sweepTarget - p.sweep, -maxStep, maxStep);
  }
  if (p.ac.hasViff) { // F-35B 3베어링 회전 노즐 & 리프트 팬 액추에이터: 목표 각도(0° / 45° / 90°)로 초당 viffRate(40°)씩 실제 회전!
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
    p.tvcOn = !!((p.ac.tvc && p.tvcToggle && !p.onGround) || (p.ac.hasAoaLimiter && p.aoaLimActive && !p.onGround));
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

  const geLiftMul = 1 + atkGroundEffect * ((typeof ATTACK_ARMOR_SPEC !== 'undefined' && ATTACK_ARMOR_SPEC.groundEffectLiftBoost) || 0.14);
  const cl = clOf(aoa, p.gear, sw, ac, p) * geLiftMul;
  const L = q * ac.S * cl * highAltLiftMul, Fs = -q * ac.S * 1.0 * beta;
  const M = spd / soundSpd(alt);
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
  const inducedCd = ac.k * cl * cl * (efSpec.turnDragMul || 1.0) * geInducedDragMul * (spdAg.dragMul || 1.0);
  const isSc = !!(ac.supercruise && (!p.st || !p.st.bomb) && stDrag < 0.006); // 외부 고항력 무장 장착이 없는 F-22A / Su-57 슈퍼크루즈
  const isInternalClean = !!(STORES.internalAc && STORES.internalAc.includes(ac.key) && stDrag < 0.006); // 내부 무장창 스텔스기(F-35C 포함)는 외부 파일런 조파항력 감소
  const wcd = waveCD(M, isSc) * (isInternalClean && !isSc ? 0.58 : 1.0);
  const baseStallDrag = (Math.abs(aoa) > (sw.aStall + (p.flapDStall || 0)) && ac.stallDrop) ? 0.085 : 0;
  const deepAoaFrac = clamp((Math.abs(aoa) - 45 * D2R) / (45 * D2R), 0, 1);
  const sinAoa = Math.sin(aoa);
  const revFlowFrac = (!p.onGround && vl < 0) ? clamp(-vl / Math.max(spd, 15), 0, 1) : 0;
  const stallDrag = baseStallDrag + 0.52 * sinAoa * sinAoa * deepAoaFrac + 0.45 * revFlowFrac;
  const cd = (sw.cd0 + inducedCd) * groundMul + (p.flapDCd || 0) + stDrag + stallDrag + (p.gear ? 0.035 : 0) + wcd + 0.30 * (p.sb || 0);
  // 추력편향(TVC, X 토글): 공기력만으로는 못 내는 낮은 속도에서도 스틱 입력에 비례해 최대 ac.tvc.g(7G, fcsG 이하)의 법선 가속을 노즐 힘으로 보충한다
  // (공기역학적 양력이 이미 그 이상이면 보충 없음 = 고속에서는 일반 기동과 동일). 요 입력은 측면 가속(gYaw). 보충한 만큼 항력이 늘어 에너지를 잃는다.
  let tvcA = 0, tvcY = 0;
  const aoaLimOn = !!(ac.hasAoaLimiter && p.aoaLimActive && !p.onGround);
  if (aoaLimOn) {
    const limSpec = typeof AOA_LIMITER_SPEC !== 'undefined' ? AOA_LIMITER_SPEC : { maxG: 20, drag: 0.055 };
    const gp = limSpec.maxG * G0, gn = (limSpec.maxG * 0.55) * G0, stk = clamp(inp.pitch, -1, 1), aero = L / m;
    tvcA = stk > 0 ? Math.max(0, stk * gp - Math.max(aero, 0)) : stk < 0 ? Math.min(0, stk * gn - Math.min(aero, 0)) : 0;
    tvcY = clamp(inp.yaw, -1, 1) * 5.0 * G0;
  } else if (p.tvcOn && ac.tvc) {
    const gp = Math.min(ac.tvc.g, ac.fcsG) * G0, gn = Math.min(ac.tvc.gNeg, ac.fcsG) * G0, stk = clamp(inp.pitch, -1, 1), aero = L / m;
    tvcA = stk > 0 ? Math.max(0, stk * gp - Math.max(aero, 0)) : stk < 0 ? Math.min(0, stk * gn - Math.min(aero, 0)) : 0;
    tvcY = clamp(inp.yaw, -1, 1) * ac.tvc.gYaw * G0;
  }
  const tvcDragCoeff = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.drag) || 0.055) : (ac.tvc ? ac.tvc.drag : 0);
  const tvcDrag = (Math.abs(tvcA) + Math.abs(tvcY)) * m * tvcDragCoeff;
  const D = q * ac.S * cd + tvcDrag;
  // 추력/연료 (애프터버너 토글식: 스로틀 50% 이상에서만 가동 가능, 미만으로 내리면 자동 해제)
  const t = p.thr;
  if (ac.noAb) p.abToggle = false;
  if (t < 0.5 - 1e-6 && p.abToggle) {
    p.abToggle = false;
    msg(W, 'AFTERBURNER OFF (스로틀 50% 미만 자동 해제)', 1.5);
  }
  const engAbBlocked = !!(sys && (sys.engL.ratio >= 0.60 || sys.engR.ratio >= 0.60));
  if (engAbBlocked && p.abToggle) {
    p.abToggle = false;
    msg(W, 'AFTERBURNER FAIL (엔진 60%+ 손상으로 애프터버너 점화 불가)', 2.0);
  }
  p.ab = !!(!ac.noAb && !engAbBlocked && p.abToggle && t >= 0.5 - 1e-6 && p.fuel > 0);
  p.heat = p.ab ? 2.2 : (0.75 + 0.45 * t);
  let T = 0, burn = 0;
  if (p.fuel > 0) {
    const altFactor = Math.pow(rho / 1.225, 0.7);
    if (p.ab) {
      // 애프터버너 ON (스로틀 50%~100% 구간에서 AB 점화: 추력 대폭 상승 + 연료 소비 급증)
      // 슈퍼크루즈 기체는 초음속 흡입구 효율이 높아 AB 가동 시에도 램 추력 보너스(0.55)를 온전히 받도록 보정
      const abFrac = clamp((t - 0.5) / 0.5, 0, 1);
      const ramWet = isSc ? (1 + 0.55 * clamp(M - 0.4, 0, 1.8)) : (1 + 0.45 * clamp(M - 0.4, 0, 1.6));
      const dfWet = altFactor * ramWet;
      const baseDryAt50 = ac.dryN * (0.04 + 0.96 * 0.5) * dfWet;
      const wetMin = Math.max(baseDryAt50 * 1.25, ac.wetN * 0.76 * dfWet);
      const wetMax = ac.wetN * dfWet;
      T = wetMin + (wetMax - wetMin) * abFrac;
      burn = ac.burnDry * ac.abMul * (0.75 + 0.25 * abFrac);
    } else {
      // 애프터버너 OFF: 스로틀 0~100% 전 구간을 순수 밀파워(Dry 추력 0~100%)로 사용
      // 일반 기체는 천음속(M>0.92)에서 드라이 램 추력 한계로 M0.95~0.98에서 정체되며, F-22A/Su-57(supercruise)은 100% 밀파워로 음속 돌파 가능!
      const ramDry = isSc
        ? (1 + 0.50 * clamp(M - 0.4, 0, 1.3))
        : (1 + 0.22 * clamp(M - 0.4, 0, 0.50)) * clamp(1 - 3.5 * Math.max(0, M - 0.92), 0.15, 1);
      const dfDry = altFactor * ramDry;
      T = ac.dryN * (0.04 + 0.96 * t) * dfDry;
      burn = ac.burnDry * (0.12 + 0.88 * t);
    }
    if (sys) {
      const effL = sys.engL.dead ? 0 : (1 - 0.42 * sys.engL.sev);
      const effR = sys.engR.dead ? 0 : (1 - 0.42 * sys.engR.sev);
      const engMul = 0.5 * (effL + effR);
      T *= engMul;
      burn *= Math.max(0.15, engMul);
      // 손상된 엔진에서 검은 연기 트레일 생성
      if (!p.onGround && (sys.engL.sev > 0.15 || sys.engR.sev > 0.15) && (((p.t * 18) | 0) !== (((p.t - dt) * 18) | 0))) {
        const smokeX = (sys.engL.sev >= sys.engR.sev ? -1.2 : 1.2);
        const sPos = V.add(V.madd(p.pos, p.f, -9), V.mul(p.r, smokeX));
        W.decoys.push({ type: 'chaff', pos: sPos, vel: V.mul(p.vel, 0.25), t: 0, life: 0.7, alive: true, heat: 0, ownerId: p.id });
      }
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
  // F-35B STOVL/VIFF: 노즐이 꺾이는 동안 리프트 팬(LiftFan) 클러치가 연결되어 최대 STOVL 추력(stovlMaxN)을 내며,
  // 실제 추력 벡터가 기수 전방(cos θ)과 기체 상방(sin θ)으로 분해되어 이동한다!
  const viffRad = (p.viffAngle || 0) * D2R;
  const viffSin = Math.sin(viffRad), viffCos = Math.cos(viffRad);
  if (p.ac.hasViff && p.viffAngle > 0.5 && p.fuel > 0 && p.ac.stovlMaxN) {
    const altFactor = Math.pow(rho / 1.225, 0.7);
    const stovlT = p.ac.stovlMaxN * (0.08 + 0.92 * t) * altFactor * (sys ? 0.5 * ((sys.engL.dead ? 0 : 1 - 0.42 * sys.engL.sev) + (sys.engR.dead ? 0 : 1 - 0.42 * sys.engR.sev)) : 1);
    const blend = clamp(p.viffAngle / 45, 0, 1);
    T = T * (1 - blend) + Math.max(T, stovlT) * blend;
  }
  const Wt = m * G0;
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
    const viffFrac = p.ac.hasViff ? clamp((p.viffAngle || 0) / 45, 0, 1) : 0;
    const minEff = viffFrac > 0.05 ? Math.max(0.56, 0.88 * viffFrac) : ((isCarrier && typeof LOW_SPEED_STABILITY_SPEC !== 'undefined') ? LOW_SPEED_STABILITY_SPEC.minControlEff : 0.15);
    const fullSpd = (isCarrier && typeof LOW_SPEED_STABILITY_SPEC !== 'undefined') ? LOW_SPEED_STABILITY_SPEC.fullEffSpd : 120;
    const baseEff = clamp(spd / fullSpd, minEff, 1);
    const eff = (p.tvcOn || viffFrac > 0.2) ? Math.max(baseEff, 0.85 + 0.25 * viffFrac) : baseEff;
    const effY = (p.tvcOn && !aoaLimOn && ac.tvc && ac.tvc.gYaw <= 0) ? baseEff : eff;
    const rss = typeof RSS_PROFILE !== 'undefined' ? RSS_PROFILE[ac.key] : null;
    const fcsOffBoost = (!p.fcs && rss) ? rss.pitchBoost : 1.0;
    const limPitchMul = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.pitchMul) || 2.35) : 1.0;
    const limRollMul  = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.rollMul) || 1.35) : 1.0;
    const limYawMul   = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.yawMul) || 1.50) : 1.0;
    const tfrBoost = (p.hasTfr && p.tfrOn && !p.onGround && typeof TFR_SPEC !== 'undefined') ? (TFR_SPEC.turnBoost || 1.24) : 1.0;
    const flapTurn = (p.flapTurnMul || 1.0) * tfrBoost;

    // 3단계 조종사 G-LOC 생리학 (1단계 시야 암전 -> 2단계 조종 둔화 -> 3단계 장시간 초과 시 일시적 조종 불능 2.4s)
    const glocOn = !(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.glocEnabled === false)
      && !W.god && !W.arenaGod && !p.onGround && !ac.isAc130;
    if (glocOn) {
      if (p.gLocProtectT > 0) p.gLocProtectT = Math.max(0, p.gLocProtectT - dt);
      if (p.gLocT > 0) {
        p.gLocT = Math.max(0, p.gLocT - dt);
        p.gStrain = Math.max(0.28, (p.gStrain || 0) - 0.34 * dt);
        p.negStrain = Math.max(0.28, (p.negStrain || 0) - 0.38 * dt);
        p.gInputMul = 0;
        if (p.gLocT <= 0) {
          p.gLocProtectT = 1.6;
          p.gStrain = Math.min(p.gStrain || 0, 0.32);
          p.negStrain = Math.min(p.negStrain || 0, 0.32);
        }
      } else {
        const aoaMit = aoaLimOn ? 0.38 : 1.0;
        const glocDiffMul = (typeof DIFF !== 'undefined' && DIFF.key === 'easy') ? 0.72
          : (typeof DIFF !== 'undefined' && DIFF.key === 'normal') ? 0.85
          : (typeof DIFF !== 'undefined' && DIFF.key === 'hard') ? 0.93 : 1.0;
        if (p.G > 5.5 && !(p.gLocProtectT > 0)) {
          const ratePos = Math.pow((p.G - 5.2) / 4.2, 1.55) * 0.24 * aoaMit * glocDiffMul;
          p.gStrain = clamp((p.gStrain || 0) + ratePos * dt, 0, 1);
        } else if (p.G <= 4.9) {
          p.gStrain = Math.max(0, (p.gStrain || 0) - 0.36 * dt);
        }
        if (p.G < -2.2 && !(p.gLocProtectT > 0)) {
          const rateNeg = Math.pow((-p.G - 1.9) / 2.2, 1.45) * 0.34 * glocDiffMul;
          p.negStrain = clamp((p.negStrain || 0) + rateNeg * dt, 0, 1);
        } else if (p.G >= -1.6) {
          p.negStrain = Math.max(0, (p.negStrain || 0) - 0.48 * dt);
        }
        if ((p.gStrain >= 1.0 || p.negStrain >= 1.0) && !(p.gLocProtectT > 0)) {
          p.gLocT = 2.4;
          p.gInputMul = 0;
          msg(W, '⚠ G-LOC! 조종사 일시 의식 상실 — 하중 해제 및 시야 회복 중 (2.4s)', 2.8);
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
    const saTurn = spdAg.turnMul || 1.0;
    const saRoll = spdAg.rollMul || 1.0;
    wp = effPitch * ac.pr * eff * ag.pitch * fcsOffBoost * limPitchMul * flapTurn * saTurn * Math.sqrt(highAltLiftMul);
    wr = effRoll * ac.rr * eff * ag.roll * sw.rollMul * limRollMul * saRoll;
    wy = effYaw * ac.yr * effY * ag.yaw * limYawMul * (0.5 + 0.5 * saTurn);

    const effFcsG = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.maxG) || 20) : ac.fcsG;
    const fcsAoA = aoaLimOn ? ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.maxAoA) || 78 * D2R) : Math.min(ac.fcsAoA + (p.flapDStall || 0), sw.maxAoA + (p.flapDStall || 0) - 1 * D2R);
    if (p.fcs || aoaLimOn) {
      const a1g = clamp((Wt / Math.max(q * ac.S, 1) - (p.gear ? 0.3 : 0) - (p.flapDCl0 || 0)) / sw.clA, -0.1, 0.35);
      const stab = clamp(3 * (a1g - aoa), -0.5, 0.5);
      const gRate = Math.sqrt(effFcsG * effFcsG - 1) * G0 / Math.max(spd, 45) * ag.pitch * flapTurn * saTurn * (aoaLimOn ? 1.45 : 1.0);
      const ip = Math.min(1, Math.abs(effPitch) * 4);
      wp = Math.sign(wp) * Math.min(Math.abs(wp), gRate) * ip + stab * (1 - ip);
      if (vl < 0 && !aoaLimOn) wp += -Math.sign(aoa || 1) * 0.85 * clamp(-vl / Math.max(spd, 15), 0.25, 1);
      if (wp > 0 && ((!p.tvcOn && aoa >= fcsAoA) || p.G >= effFcsG)) wp = 0;
      if (wp > 0) wp *= clamp((effFcsG + 0.3 - p.G) / 1.2, 0, 1);
      if (wp < 0 && p.G <= (aoaLimOn ? -9 : -3)) wp = 0;
    } else if (rss) {
      const qFactor = clamp(spd / 180, 0.25, 1.4);
      const aa = Math.abs(aoa);
      // 순방향 중·고받음각에서만 RSS 피치 발산 적용 (90°/±180° 부호 반전 고착 원천 차단)
      const rssFade = clamp(1 - Math.max(0, aa - 38 * D2R) / (24 * D2R), 0, 1);
      const divergence = clamp(rss.div * Math.sin(aoa) * Math.max(0, Math.cos(aoa)) * 1.15 * rssFade * qFactor, -0.95, 0.95);
      // 딥스톨(|aoa| > 36°) 초과 시 자연 공력 복원 모멘트(풍향계 안정성)로 기수를 순방향 기류로 복원 (수동 트림 생환 가능)
      const deepExcess = clamp((aa - 36 * D2R) / (30 * D2R), 0, 1);
      const aeroRestore = -Math.sin(aoa) * (1.25 * deepExcess + 0.55 * (vl < 0 ? 1 : 0)) * Math.max(0.45, qFactor);
      // 역기류(vl < 0) ±180° 정점(sin π = 0) 불감대 탈출 편향
      const revEscape = vl < 0 ? -Math.sign(aoa || 1) * 0.95 * clamp(-vl / Math.max(spd, 15), 0.25, 1) * Math.max(0.5, qFactor) : 0;
      const buffetMul = (isCarrier && typeof LOW_SPEED_STABILITY_SPEC !== 'undefined') ? LOW_SPEED_STABILITY_SPEC.buffetDampMul : 1.0;
      const buffet = aa > sw.aStall ? Math.sin(p.t * 23) * 0.16 * buffetMul * clamp((aa - sw.aStall) / 0.3, 0, 1.35) : 0;
      wp += divergence + aeroRestore + revEscape + buffet;
      wDamp = rss.damp;
    } else {
      const stab = clamp(-1.0 * Math.sin(aoa), -0.35, 0.35) * (1 - Math.min(1, Math.abs(inp.pitch) * 4));
      const revEscape = vl < 0 ? -Math.sign(aoa || 1) * 0.90 * clamp(-vl / Math.max(spd, 15), 0.25, 1) : 0;
      wp += stab + revEscape;
    }

    const betaMul = (isCarrier && typeof LOW_SPEED_STABILITY_SPEC !== 'undefined') ? LOW_SPEED_STABILITY_SPEC.betaStabMul : 1.0;
    if (Math.abs(inp.yaw) < 0.05 && spd > 28) wy += clamp((p.fcs ? 2.0 : 0.4) * betaMul * beta, -0.5, 0.5);
    if (aoa > (sw.maxAoA + (p.flapDStall || 0)) && !hang && !p.tvcOn && (!rss || p.fcs)) {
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

      // 쌍발기 좌우 엔진 손상 불균형 시 비대칭 추력 요잉(Yaw) 토크 발생
      if (!(typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac)) && t > 0.1) {
        const effL = sys.engL.dead ? 0 : (1 - 0.42 * sys.engL.sev);
        const effR = sys.engR.dead ? 0 : (1 - 0.42 * sys.engR.sev);
        if (Math.abs(effL - effR) > 0.04) {
          const yawAsym = (effL - effR) * t * (p.ab ? 0.38 : 0.22);
          wy += yawAsym * (p.fcs && !sys.computer.dead ? 0.32 : 1.0);
        }
      }
    }

    // 무장 비대칭 투하 롤 모멘트 트림 감쇠 및 반영
    if (p.asymRollTrim) {
      wr += p.asymRollTrim;
      const trimRecoverRate = isAtk ? 3.8 : (p.fcs ? 1.8 : 0.55);
      p.asymRollTrim *= Math.exp(-trimRecoverRate * dt);
      if (Math.abs(p.asymRollTrim) < 0.002) p.asymRollTrim = 0;
    }

    // 실측 자료 기반 기관포 사격 반동 토크(장착 오프셋) 및 고주파 기수 진동 + 공격기 PAC(Precision Attitude Control) 85% 자동 보완
    if (p.gunRecoilActive && p.gunSpec) {
      const gs = p.gunSpec;
      const pacMul = isAtk ? (1 - ((typeof ATTACK_ARMOR_SPEC !== 'undefined' && ATTACK_ARMOR_SPEC.pacRecoilComp) || 0.85)) : 1.0;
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

    // 실험기(X-40, CFA-44, PW-Mk.I)는 조종면 반응지연 없이 즉각 목표 각속도에 도달
    if (zeroLag && (p.fcs || aoaLimOn)) {
      p.w[0] = wp; p.w[1] = wy; p.w[2] = wr;
    } else {
      for (const [i, c] of [[0, wp], [1, wy], [2, wr]]) p.w[i] += (c - p.w[i]) * Math.min(1, wDamp * dt);
    }
    rotateBasis(p, [-p.w[0], p.w[1], -p.w[2]], dt);
  }

  // 지상 마찰/조향 (항모 어레스팅 와이어 감속 & 볼터 무감속 복행 연동)
  if (p.onGround) {
    const fh = V.norm([p.f[0], 0, p.f[2]]);
    let sf = Math.max(0, V.dot(p.vel, fh));
    if (p.carrierBolter) {
      // 볼터(BOLTER) 판정: 와이어를 놓쳤으므로 속도를 줄여주지 않으며 갑판 끝으로 그대로 질주해 재이함 복행해야 함!
      sf = Math.max(sf, 78);
    } else if (p.carrierWire && !p.carrierTrapDone) {
      // 어레스팅 와이어 포착(1~4번 표준 감속, 5번 와이어는 조금 느린 감속)
      const wDecel = p.carrierWire.decelRate || 88;
      sf = Math.max(0, sf - wDecel * dt);
      if (sf <= 0.5 && typeof completeCarrierWireTrap === 'function') {
        sf = 0;
        completeCarrierWireTrap(W, p);
      }
    } else {
      sf = Math.max(0, sf - (0.025 * G0 + (p.brake ? 0.5 * G0 : 0)) * dt);
    }
    p.vel = [fh[0] * sf, p.vel[1], fh[2] * sf];
    let yaw = Math.atan2(p.f[0], p.f[2]), pit = Math.asin(clamp(p.f[1], -1, 1));
    const yawAuth = (p.ac.hasViff && p.viffAngle >= 20) ? Math.max(0.65, clamp(sf / 15, 0, 1)) : clamp(sf / 15, 0, 1);
    yaw += (inp.yaw + 0.6 * inp.roll) * 0.35 * yawAuth * dt;
    const pmax = (p.ac.hasViff && p.viffAngle >= 25) ? 10 * D2R : (sf > 60 ? 14 * D2R : 0);
    pit = clamp(pit + inp.pitch * 0.26 * dt, 0, pmax);
    p.f = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)];
    p.r = V.norm(V.cross([0, 1, 0], p.f)); p.u = V.cross(p.f, p.r);
    p.w = [0, 0, 0];
    p.G = 1;
  }

  // 적분: F-35B 노즐 각도(p.viffAngle)에 따라 실제 추력 벡터가 기수(p.f * cos θ)와 상방(p.u * sin θ)으로 회전!
  // 또한 리프트 팬 가동 시 흡입구 모멘텀 항력(Ram Intake Drag)이 발생하여 공중 VIFF 시 강력한 급제동 효과를 발휘하고,
  // 호버링/수직 착륙 중(viffAngle >= 60°)에는 과도한 상승/하강 속도를 부드럽게 감쇠해 정밀 수직 착륙을 돕는다.
  const netT = T - (!p.onGround && p.gunRecoilActive ? (p.gunRecoilN || 0) : 0);
  const netFwdT = netT * viffCos;
  let netUpT = netT * viffSin;
  if (!p.onGround && p.ac.hasViff && p.viffAngle >= 55 && spd < 75) {
    // 저속 호버링(VTOL) 구간에서 스로틀 미세 조절만으로 부드럽게 호버링·수직 강하할 수 있도록 수직 속도 댐핑 보조
    const hoverDamp = -p.vel[1] * m * 0.85 * clamp((p.viffAngle - 55) / 35, 0, 1);
    netUpT = Math.max(0, netUpT + hoverDamp);
  }
  const viffRamDrag = (!p.onGround && p.ac.hasViff && p.viffAngle > 1)
    ? (0.5 * rho * spd * spd * ac.S * 0.26 * viffSin * viffSin + m * spd * 0.22 * viffSin * clamp(spd / 90, 0, 1))
    : 0;
  const F = V.add(
    V.add(V.mul(p.f, netFwdT), V.mul(p.u, L + m * tvcA + netUpT)),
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
  const a = V.add(V.mul(F, 1 / m), [0, -effG, 0]);
  p.acc = a;
  p.vel = V.madd(p.vel, a, dt);
  p.pos = V.madd(p.pos, p.vel, dt);

  // 과G 지속 피해 (FCS 리밋 해제 시에만 현실적으로 도달)
  const gAbs = p.G >= 0 ? p.G : -p.G * 2;
  if (gAbs > ac.structG && !aoaLimOn) {
    p.gTime += dt;
    if (p.gTime > 0.5) hurt(W, p, 100 * 0.6 * Math.pow(gAbs / ac.structG - 1, 2) * dt * 4 + 2 * dt, '과G 구조 손상 (FCS OFF 상태에서 ' + gAbs.toFixed(1) + 'G 지속)');
  } else p.gTime = Math.max(0, p.gTime - 2 * dt);

  // 미션 4.5 및 미션 7 항모 비행갑판 고도(해수면 위 16m) 및 증기 캐터펄트 사출 가속 / 미션 7 섬 기지 활주로(해수면 위 4m) 지원
  let deckH = terrainH(p.pos[0], p.pos[2]);
  if (W.mission === 5.5 || W.mission === 8) {
    const cPos = W.mission === 8 ? (W.carrier && W.carrier.alive ? W.carrier.pos : null) : MISSION45.carrierPos;
    if (cPos && Math.abs(p.pos[0] - cPos[0]) < 140 && Math.abs(p.pos[2] - cPos[2]) < 520) {
      deckH = Math.max(deckH, 16);
      if (p.onGround && W.phase === 'TAKEOFF' && p.thr >= 0.65 && V.len(p.vel) < 95) {
        p.vel = V.madd(p.vel, p.f, 38 * dt); // 항모 캐터펄트 사출 가속
      }
    }
    if (W.mission === 8) {
      const abPos = MISSION7.airbasePos;
      if (Math.abs(p.pos[0] - abPos[0]) < MISSION7.airbaseHalfX + 220 && Math.abs(p.pos[2] - abPos[2]) < MISSION7.airbaseHalfZ + 300) {
        deckH = Math.max(deckH, 4);
      }
    }
  }
  // 지면
  const gy = deckH + ac.gearH;
  if (p.pos[1] <= gy) {
    if (!p.onGround && !touchdown(W, p)) return;
    p.onGround = true; p.pos[1] = gy; if (p.vel[1] < 0) p.vel[1] = 0;
  } else {
    p.onGround = false;
    if (p.pos[1] > gy + 3.5) { p.carrierBolter = false; p.carrierWire = null; p.carrierTrapDone = false; }
  }

  if (p.onGround && W.phase === 'TAKEOFF') { // V1 / Vr 콜아웃
    const vsp = vSpeeds(p), k = V.len(p.vel) * 1.944;
    if (!p.cV1 && k >= vsp.v1) { p.cV1 = 1; call(W, 'V1', '#fff'); }
    if (!p.cVr && k >= vsp.vr) { p.cVr = 1; call(W, 'ROTATE', '#ff5'); }
  }
  stepResupply(W, p, dt);
  // 재생(AIM-9 기본무장: 전량 소진 후 45s 일괄) / AIM-120,7 비재생
  if (p.maxAim9 > 0 && p.st.aim9 === 0) { if (p.regenT < 0) p.regenT = 45; p.regenT -= dt; if (p.regenT <= 0) { p.st.aim9 = p.maxAim9; p.regenT = -1; msg(W, wpnDisplayName(p, resolveIrWpnKey(p)) + ' 재장전 완료', 3); } }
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
  if (p.fuel <= 0 && !p._fuelMsg) { p._fuelMsg = 1; msg(W, 'FUEL EMPTY - FLAME OUT', 5); }
}

// 접지 시 기수 피치각(pit)이 양(+)의 방향으로 과도하게 들려 있을 때(> 15°) 꼬리 배기 노즐이 활주로/갑판에 긁히는 테일스트라이크(Tailstrike) 엔진 손상 부여
function applyTailstrikeEngineDmg(W, p, pitRad) {
  const pitDeg = pitRad * R2D;
  if (pitDeg <= 15) return false;
  const sys = typeof initSubsystems === 'function' ? initSubsystems(p) : p.subsys;
  if (!sys) return false;
  // 15° 초과분에 비례해 좌·우(또는 단발) 엔진 최대 내구도의 22% ~ 65% 손상 부여
  const dmgFrac = clamp(0.22 + (pitDeg - 15) * 0.032, 0.22, 0.65);
  if (typeof isSingleEngineAc === 'function' && isSingleEngineAc(p.ac)) {
    addSubsysDmg(W, p, 'engL', sys.engL.max * dmgFrac);
  } else {
    addSubsysDmg(W, p, 'engL', sys.engL.max * dmgFrac);
    addSubsysDmg(W, p, 'engR', sys.engR.max * dmgFrac);
  }
  call(W, `TAILSTRIKE! — ENGINE NOZZLE DAMAGED (+${pitDeg.toFixed(1)}°)`, '#ff9a3c');
  msg(W, `테일스트라이크 발생(접지 피치 +${pitDeg.toFixed(1)}° 과다)! 후미 엔진 노즐이 지면에 충돌해 엔진 손상을 입었습니다!`, 5);
  return true;
}

function touchdown(W, p) {
  // 롤링 및 배면 비행(뒤집힌 상태: p.u[1] <= 0) 검사를 위해 atan2(p.r[1], p.u[1])로 -180° ~ +180° 전 범위 롤 각도 산출
  const sink = -p.vel[1], pit = Math.asin(clamp(p.f[1], -1, 1)), bank = Math.atan2(p.r[1], p.u[1]);
  const inverted = p.u[1] <= 0;
  if (W.mission === 5.5) {
    const cPos = MISSION45.carrierPos;
    const inCarrier = Math.abs(p.pos[0] - cPos[0]) < 140 && Math.abs(p.pos[2] - cPos[2]) < 520;
    let why = null;
    if (!inCarrier) why = '항공모함 갑판 외 해수면/지형 충돌';
    else if (!p.gear) why = '기어 미전개 착함';
    else if (sink > LAND_LIM.maxSink * ((p.ac.hasViff && p.viffAngle >= 40) ? 1.85 : 1.35)) why = '착함 강하율 과다 ' + sink.toFixed(1) + 'm/s';
    else if (inverted || Math.abs(bank) > 15 * D2R) why = '착함 롤 과다';
    else if (V.len(p.vel) > LAND_LIM.maxSpeed * 1.15) why = '착함 속도 과다 ' + (V.len(p.vel) * 1.944).toFixed(0) + 'kt';
    if (why) { killAc(W, p, 'CRASH: ' + why); return false; }
    applyTailstrikeEngineDmg(W, p, pit);
    evaluateCarrierWireTouchdown(W, p, cPos);
    return true;
  }
  if (W.mission === 8) {
    const cPos = (W.carrier && W.carrier.alive) ? W.carrier.pos : null;
    const abPos = MISSION7.airbasePos;
    const inCarrier = !!(cPos && Math.abs(p.pos[0] - cPos[0]) < 140 && Math.abs(p.pos[2] - cPos[2]) < 520);
    const inAirbase = Math.abs(p.pos[0] - abPos[0]) < MISSION7.airbaseHalfX && Math.abs(p.pos[2] - abPos[2]) < MISSION7.airbaseHalfZ;
    const canCarrier = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(p.ac);
    let why = null;
    if (inCarrier && !canCarrier) why = `${p.ac.name} 기체는 함재기가 아니므로 항모에 착함할 수 없습니다 (남서쪽 지상 활주로 이용)`;
    else if (!inCarrier && !inAirbase) why = '활주로/항모 갑판 외 해수면 충돌';
    else if (!p.gear) why = '기어 미전개 접지';
    else if (sink > LAND_LIM.maxSink * ((p.ac.hasViff && p.viffAngle >= 40) ? 1.85 : (inCarrier ? 1.35 : 1.15))) why = '접지 강하율 과다 ' + sink.toFixed(1) + 'm/s';
    else if (inverted || Math.abs(bank) > 15 * D2R) why = '착함 롤 과다';
    else if (V.len(p.vel) > LAND_LIM.maxSpeed * (inCarrier ? 1.15 : 1.05)) why = '접지 속도 과다 ' + (V.len(p.vel) * 1.944).toFixed(0) + 'kt';
    if (why) { killAc(W, p, 'CRASH: ' + why); return false; }
    const tailStruck = applyTailstrikeEngineDmg(W, p, pit);
    if (inCarrier) {
      evaluateCarrierWireTouchdown(W, p, cPos);
      return true;
    }
    p.resupplyTimeMul = 1.0;
    if (!tailStruck) msg(W, '전방 활주로 안전 접지 - 정지하면 1단계 보급(4초) 후 즉시 재이륙하거나 계속 정지해 부위별 수리를 받을 수 있습니다', 4.5);
    return true;
  }
  const inAP = Math.abs(p.pos[0]) < AIRPORT.halfX && Math.abs(p.pos[2]) < AIRPORT.halfZ;
  let why = null;
  if (!inAP) why = '비행장 외 지점 접지(지형 충돌)';
  else if (!p.gear) why = '기어 미전개 접지';
  else if (sink > LAND_LIM.maxSink * ((p.ac.hasViff && p.viffAngle >= 40) ? 1.75 : 1.0)) why = '강하율 과다 ' + sink.toFixed(1) + 'm/s';
  else if (inverted || Math.abs(bank) > 12 * D2R) why = '접지 롤 과다';
  else if (V.len(p.vel) > LAND_LIM.maxSpeed) why = '접지 속도 과다 ' + (V.len(p.vel) * 1.944).toFixed(0) + 'kt';
  if (why) { killAc(W, p, 'CRASH: ' + why); return false; }
  const tailStruck = applyTailstrikeEngineDmg(W, p, pit);
  p.resupplyTimeMul = 1.0;
  if (W.mission === 5 && W.phase === 'LANDING') { W.phase = 'CLEAR'; msg(W, '안전 접지 - MISSION 5 CLEAR', 10); }
  else if (W.mission !== 6 && !tailStruck) msg(W, '안전 접지 - 정지하면 1단계 보급(4초) 후 즉시 이륙하거나 계속 정지해 기체 수리를 진행합니다', 4.5);
  return true;
}

function calcTotalRepairTime(p) {
  const sys = typeof initSubsystems === 'function' ? initSubsystems(p) : p.subsys;
  if (!sys) return 0;
  const R = SUBSYS_SPEC.repairSec;
  const mul = p.resupplyTimeMul || 1.0;
  let total = 0;
  for (const k of ['computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR']) {
    if (typeof isSingleEngineAc === 'function' && isSingleEngineAc(p.ac) && k === 'engR') continue;
    total += (sys[k].ratio || 0) * (R[k] || 3.0) * mul;
  }
  return total;
}

function resupplyNeeds(W, p) {
  const list = W.mission === 8 ? getMission7Loadouts(p.ac, !!(W.sub && W.sub.phase >= 2)) : loadoutsOf(p.ac, W.mission);
  const L = list[clamp(p.loadoutIdx || 0, 0, list.length - 1)];
  const full = loadoutStores(p.ac, L);
  if (p.fuel < p.ac.fuelLb - 1) return true;
  if (p.hasDropTank && (p.extFuel || 0) < (p.extFuelMax || 4000) - 1) return true;
  if (p.turret && p.turret.ammo < p.turret.ammoMax) return true;
  if (W.mission === 8 && !!(W.sub && W.sub.phase >= 2) && p.hasTorpedo) return true;
  return Object.keys(full).some((k) => (p.st[k] || 0) < full[k]);
}

function stepResupply(W, p, dt) {
  const sys = typeof initSubsystems === 'function' ? initSubsystems(p) : p.subsys;
  let inBase = false, baseKind = 'AIRPORT';
  if (W.mission === 8) {
    const cPos = (W.carrier && W.carrier.alive) ? W.carrier.pos : null;
    const abPos = MISSION7.airbasePos;
    const inCarrier = !!(cPos && Math.abs(p.pos[0] - cPos[0]) < 140 && Math.abs(p.pos[2] - cPos[2]) < 520);
    const inAirbase = Math.abs(p.pos[0] - abPos[0]) < MISSION7.airbaseHalfX && Math.abs(p.pos[2] - abPos[2]) < MISSION7.airbaseHalfZ;
    if (inCarrier && !p.carrierBolter && p.carrierTrapDone) { inBase = true; baseKind = 'CARRIER'; }
    else if (inAirbase) { inBase = true; baseKind = 'AIRBASE'; }
  } else {
    inBase = Math.abs(p.pos[0]) < AIRPORT.halfX && Math.abs(p.pos[2]) < AIRPORT.halfZ;
  }

  const isHardcoreApex = typeof isHardcoreApexDiff === 'function' && isHardcoreApexDiff();
  const rearmMaxSpd = isHardcoreApex ? RESUPPLY.maxSpeed : Math.max(RESUPPLY.maxSpeed, 8);
  if (W.mission === 6 || W.mission === 5.5 || !p.onGround || !inBase || V.len(p.vel) > rearmMaxSpd) {
    p.rsT = 0;
    if (sys && !p.onGround) { sys.rearmDone = false; sys.repairElapsedT = 0; }
    return;
  }

  const timeMul = p.resupplyTimeMul || 1.0;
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
        const _L = loadoutsOf(p.ac, W.mission)[p.loadoutIdx];
        p.st = loadoutStores(p.ac, _L);
        p.bombArms = (_L.bombArms || []).slice().sort((a, b) => b - a);
        p.fuel = p.ac.fuelLb; if (p.hasDropTank) { p.extFuel = p.extFuelMax || DROP_TANK_SPEC.totalFuelLb; p._extTankEmptyMsg = false; } p.regenT = -1; p.admmRegenT = -1;
        p.gunHeat = 0; p.gunOverheated = false; p.gunLockT = 0; p._fuelMsg = 0;
        p.dircmReady = null; p.dircmTgt = null; p.dircmTime = 0;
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
    const R = SUBSYS_SPEC.repairSec;
    for (const k of ['computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR']) {
      const pt = sys[k];
      if (!pt || pt.dmg <= 0) continue;
      const fullSec = (R[k] || 3.0) * timeMul;
      pt.dmg = Math.max(0, pt.dmg - (pt.max / Math.max(0.2, fullSec)) * dt);
      pt.ratio = clamp(pt.dmg / pt.max, 0, 1);
      pt.sev = subsysSeverity(pt.ratio);
      pt.dead = false;
    }
    p.hp = Math.max(1, Math.round(p.ac.hp * Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio)));
    if (calcTotalRepairTime(p) <= 0.02) {
      call(W, 'STAGE 2 AIRFRAME REPAIR COMPLETE!', '#5cf');
      msg(W, '기체 전 계통 정밀 수리 완료! (조종석 파일럿 부상은 수리 불가)', 4);
    }
  }
}

// ---------- 미션 4 에이스전 분기 + 컷신 ----------
// 클리어 판정 시점의 아군 손실률: 0% -> su57, 0% 초과~10% 미만 -> su35, 70% 초과 -> f22, 그 밖 -> null(그냥 클리어). 0%를 먼저 본다.
function aceBranch(W) {
  const n = W.alliesTotal; if (!n) return null;
  const lost = W.friendlyLost, r = lost / n, eps = 1e-9;
  if (lost === 0) return 'su57';
  if (r < ACE_BRANCH.su35Below - eps) return 'su35';
  if (r > ACE_BRANCH.f22Above + eps) return 'f22';
  return null;
}
// 컷신 시작: 월드 전체가 정지한다(stepWorld가 stepCutscene만 호출).
// - su57: 배경 지상에서 거대 ICBM이 화염과 연기를 뿜으며 솟아오르고, 그 앞(전경)으로 Su-57이 가로질러 나타나는 연출
// - su35: 기존 측면 망원 고속 통과 연출 유지
// - f22: F-22A의 시점(어깨 너머 HUD 시점)에서 플레이어 기체를 조준하고 미사일을 발사하는 연출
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

// Su-57 에이스전 2분 30초 시간 초과 특수 실패 컷신: 아군 사령부 위로 떨어지는 R-36 ICBM 재진입 탄두를 측면에서 비추고 거대 핵폭발 묘사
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

function stepCutscene(W, dt) {
  stepCamShake(W, dt);
  const cs = W.cutscene, C = CUTSCENE;
  if (cs.mode === 'x40_intro') return stepX40Cutscene(W, dt);
  if (cs.mode === 'squad_reinforce') return stepSquadReinforceCutscene(W, dt);
  if (cs.mode === 'm6_grand_formation') return stepM6GrandFormationCutscene(W, dt);
  if (cs.mode === 'sub_cannon_intro') return stepSubCannonCutscene(W, dt);
  if (cs.mode === 'm9_w2_trench') return stepM9W2TrenchCutscene(W, dt);
  if (cs.mode === 'stonehenge_intro') return stepStonehengeIntroCutscene(W, dt);
  if (cs.mode === 'aquila_victory_break') return stepAquilaVictoryBreakCutscene(W, dt);
  if (cs.mode === 'adfx02_intro') return stepAdfx02IntroCutscene(W, dt);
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

// 컷신 종료: 컷신 진입 위치 그대로 에이스전 시작.
// Su-57 / Su-35S는 플레이어 정면(+hv)에서 마주 보고 나타나고,
// F-22A(커미사르 1)는 컷신 연출과 동일하게 플레이어 후미(6시 방향, -hv)에서 추격하며 발사한 미사일도 후미에서 날아온다!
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
  Object.assign(e.st, ACE_STORES);   // 공통 무장 (AIM-120 x4, AIM-9X x2)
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

// ---------- 플레이어 조작 액션 ----------
function toggleGear(W) {
  const p = W.player;
  if (!p.gear && V.len(p.vel) * 1.944 >= 300) { msg(W, 'GEAR 불가: 300kt 이상', 2); return; } // 전개 속도 제한
  if (p.gear && p.onGround) { msg(W, 'GEAR 올림 불가: 접지 중', 1.5); return; } // 지상에서는 기어를 올릴 수 없음(바퀴에 중량이 걸린 상태)
  p.gear = !p.gear; msg(W, p.gear ? 'GEAR DOWN' : 'GEAR UP', 1.5); }
// X키: 추력편향 노즐(TVC) 토글. TVC 기체(Su-35S/F-22A/Su-57)만 해당. 지상에서는 켜 둬도 작동하지 않고 이륙하면 적용된다.
function toggleTvc(W) {
  const p = W.player;
  if (p && p.ac && p.ac.hasViff) {
    const angles = p.ac.viffAngles || [0, 45, 90];
    p.viffIdx = ((p.viffIdx || 0) + 1) % angles.length;
    p.viffTarget = angles[p.viffIdx];
    const mKg = massKg(p), wtN = mKg * G0;
    const maxV = (p.ac.stovlMaxN || p.ac.wetN) * Math.sin(p.viffTarget * D2R);
    const twPct = Math.round((maxV / Math.max(1, wtN)) * 100);
    if (p.viffTarget === 0) {
      call(W, 'NOZZLE 0° — CRUISE MODE', '#7dff8a');
      msg(W, '3BSM 노즐 0° (기본 비행 모드) 복귀 중 — 리프트 팬 클러치 해제 및 전방 추력 100% 전환', 2.8);
    } else if (p.viffTarget === 45) {
      call(W, 'NOZZLE 45° — STOL & VIFF', '#55d8ff');
      msg(W, `3BSM 노즐 & 리프트 팬 45° 회전 중 (STOL 단거리 이착륙 & VIFF 공중 급선회·감속 / 최대 수직부양력 ${twPct}%)`, 3.2);
    } else {
      const canVtol = maxV > wtN * 1.01;
      call(W, `NOZZLE 90° — VTOL & VIFF (수직 T/W ${twPct}%)`, canVtol ? '#ffd24a' : '#ff9a3c');
      msg(W, canVtol
        ? `3BSM 노즐 90° 수직 전환 중! (현재 중량 대비 수직 추중비 ${twPct}% — 스로틀 최대 시 제자리 VTOL 수직 이륙 가능!)`
        : `3BSM 노즐 90° 수직 전환 중! (현재 중무장 수직 추중비 ${twPct}% < 100% — 제자리 수직 부양 불가, 무장 소모/투하 또는 45° STOL 활주 필요!)`, 4.0);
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
// E키(또는 캡스락/Z키): 애프터버너(AB) 수동 토글. 스로틀 50% 이상에서만 점화 가능하며, 끄면 100% 밀파워(MIL)까지 연비 비행 가능.
function toggleAb(W) {
  const p = W.player; if (!p || !p.alive) return;
  if (p.ac && p.ac.noAb) { msg(W, '애프터버너 미장착 기체입니다 (TF34 고바이패스 터보팬)', 2); return; }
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
  p.abToggle = true;
  call(W, 'AFTERBURNER ON', '#fa4');
  msg(W, `애프터버너 ON (연료 소모 ${p.ac.abMul}배 급증 / 추력 극대화 - 스로틀 50% 미만 시 자동 해제)`, 2.5);
}
function toggleFcs(W) {
  const p = W.player;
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

// =====================================================================
// 통합 무장 슬롯 해석기 (Single Source of Truth)
// - 동일 슬롯(5/6/7/0)에 2종 이상 무장이 공존할 때 재입력 순환 토글 지원
// - 선택·발사·시커·카메라 줌·HUD 무장 랙이 모두 이 해석기를 단일 참조
// =====================================================================
function getSlotWeaponEntries(P, slot) {
  if (!P || P.isAc130) return [];
  const st = P.st || {};
  const list = [];
  if (slot === 5) {
    if (P.hasTorpedo) list.push({ id: 'TORPEDO', name: typeof torpedoName === 'function' ? torpedoName(P.ac) : '경어뢰', ammo: st.torpedo || 0 });
    if (P.hasSdb) list.push({ id: 'SDB', name: typeof sdbSpec === 'function' ? sdbSpec(P).name : 'SDB', ammo: st.sdb || 0 });
    if (P.bombType) list.push({ id: 'BOMB', name: (typeof BOMB !== 'undefined' && BOMB[P.bombType]) ? BOMB[P.bombType].name : '폭탄', ammo: st.bomb || 0 });
  } else if (slot === 6) {
    if (P.hasMpbm) list.push({ id: 'MPBM', name: 'MPBM 산탄', ammo: st.mpbm || 0, regen: true });
    if (P.hasAdmm) list.push({ id: 'ADMM', name: P.hasBmlu ? 'BML-U' : 'ADMM', ammo: st.admm || 0, regen: true });
    if (P.hasAgm) list.push({ id: 'AGM', name: typeof agmSpec === 'function' ? agmSpec(P).name : 'AGM-65', ammo: st.agm || 0 });
    if (P.hasKh29) list.push({ id: 'KH29', name: typeof KH29 !== 'undefined' ? KH29.name : 'Kh-29TE', ammo: st.kh29 || 0 });
    if (P.hasKh31p) list.push({ id: 'KH31P', name: typeof armSpec === 'function' ? armSpec(P).name : 'Kh-31P', ammo: st.kh31p || 0 });
    if (P.hasAsroc) list.push({ id: 'ASROC', name: typeof ASROC_SPEC !== 'undefined' ? ASROC_SPEC.name : 'VL-ASROC', ammo: st.asroc || 0 });
  } else if (slot === 7) {
    if (P.hasUav45) list.push({ id: 'UAV45', name: (P.uavType === 'x40tls' || (P.ac && P.ac.key === 'x40')) ? 'X-40 TLS UAV' : 'UAV-45', ammo: st.uav45 || 0 });
    if (P.hasKh69) list.push({ id: 'KH69', name: typeof kh69Spec === 'function' ? kh69Spec(P).name : 'Kh-69', ammo: st.kh69 || 0 });
    if (P.hasKh59) list.push({ id: 'KH59', name: typeof KH59 !== 'undefined' ? KH59.name : 'Kh-59ME', ammo: st.kh59 || 0 });
  } else if (slot === 0) {
    if (P.hasTls || (P.ac && P.ac.hasTls)) list.push({ id: 'TLS', name: 'ZOI-TLS', ammo: 1, infinite: true });
    if (P.hasRailgun || (P.ac && P.ac.hasRailgun)) list.push({ id: 'RAILGUN', name: typeof getRailgunSpec === 'function' ? getRailgunSpec(P).name : 'EML', ammo: 1, infinite: true });
  }
  return list;
}

function getActiveSlotWeapon(P, slot) {
  const list = getSlotWeaponEntries(P, slot);
  if (!list.length) return null;
  P.slotMode = P.slotMode || {};
  let cur = P.slotMode[slot];
  if (slot === 6 && !cur && P.slot6Mode) cur = P.slot6Mode;
  if (cur && list.some((it) => it.id === cur)) {
    if (slot === 6) P.slot6Mode = cur;
    return cur;
  }
  const withAmmo = list.find((it) => it.ammo > 0 || it.regen || it.infinite);
  const chosen = (withAmmo || list[0]).id;
  P.slotMode[slot] = chosen;
  if (slot === 6) P.slot6Mode = chosen;
  return chosen;
}

function setActiveSlotWeapon(P, slot, id) {
  if (!P) return null;
  const list = getSlotWeaponEntries(P, slot);
  if (!list.some((it) => it.id === id)) return getActiveSlotWeapon(P, slot);
  P.slotMode = P.slotMode || {};
  P.slotMode[slot] = id;
  if (slot === 6) P.slot6Mode = id;
  return id;
}

function isSlotWeaponActive(P, slot, id) {
  return !!(P && P.wsel === slot && getActiveSlotWeapon(P, slot) === id);
}

function isAsrocActiveOnSlot6(P) {
  return !!(P && P.hasAsroc && getActiveSlotWeapon(P, 6) === 'ASROC');
}
function isAdmmActiveOnSlot6(P) {
  return !!(P && P.hasAdmm && getActiveSlotWeapon(P, 6) === 'ADMM');
}
function isAgmActiveOnSlot6(P) {
  return !!(P && P.hasAgm && getActiveSlotWeapon(P, 6) === 'AGM');
}
function isKh31pActiveOnSlot6(P) {
  return !!(P && P.hasKh31p && getActiveSlotWeapon(P, 6) === 'KH31P');
}
function isKh29ActiveOnSlot6(P) {
  return !!(P && P.hasKh29 && getActiveSlotWeapon(P, 6) === 'KH29');
}
function isMpbmActiveOnSlot6(P) {
  return !!(P && P.hasMpbm && getActiveSlotWeapon(P, 6) === 'MPBM');
}

function selectWeapon(W, n) {
  const P = W && W.player;
  if (!P || !P.alive) return;
  if (P.isAc130) {
    if (typeof initAc130Turret === 'function') initAc130Turret(P);
    if (n === 1) {
      P.wsel = 1;
      P.ac130AutoMode = '';
      call(W, 'PILOT FLIGHT CONTROL (SLOT 1)', '#7dff8a');
      msg(W, '1번 [직접 조종 모드] 전환 — 전방 조종 시점으로 복귀하며 직접 비행합니다 (2번:105mm / 3번:40mm / 5번:20mm 선택 시 좌현 포수 시점 & AI 자동 조종·회피 가동)', 3.2);
      return;
    }
    if (n === 2 || n === 3 || n === 5) {
      if (n === 2 && P.wsel === 2 && typeof toggleAc130ShellMode === 'function') {
        toggleAc130ShellMode(W, P);
        return;
      }
      P.wsel = n;
      const sMode = P.c105Mode || 'HE';
      const wName = n === 2 ? `105mm M102 곡사포 [${sMode}] (2번 재입력/U키: HE↔HEAT 전환)` : n === 3 ? '40mm L/60 보포스 (5발 클립·5s 장전)' : '20mm M61 고폭기관포 (풀연사)';
      call(W, `PORT GUNNER VIEW — ${wName}`, '#ffd24a');
      msg(W, `좌현 측면 포수 시점 [${wName}] 전환! (마우스/WASD/화살표: 포신 조준 · 좌클릭: 사격 · 2번 재입력 또는 U키: 105mm HE/HEAT 탄종 변경 · 1번: 직접 조종 복귀)`, 3.8);
      return;
    }
    msg(W, 'AC-130J 슬롯 안내 — [1] 직접 조종 모드  |  [2] 105mm 곡사포  |  [3] 40mm 보포스  |  [5] 20mm 고폭기관포', 2.0);
    return;
  }

  // 0번: 레일건/TLS 미탑재 시 대레이더 미사일(Kh-31P/AARGM-ER) 6번 모드 빠른 전환 지원
  if (n === 0) {
    const entries0 = getSlotWeaponEntries(P, 0);
    if (!entries0.length) {
      if (P.hasKh31p) {
        P.wsel = 6;
        setActiveSlotWeapon(P, 6, 'KH31P');
        const armNm = typeof armSpec === 'function' ? armSpec(P).name : 'Kh-31P';
        const hasOther6 = getSlotWeaponEntries(P, 6).length > 1;
        msg(W, `대레이더 무장 선택: ${armNm}${hasOther6 ? ' (6번 재입력 시 동일 슬롯 무장 순환 전환)' : ''}`, 2.0);
        return;
      }
      msg(W, '0번 특수무장(EML 레일건 / ZOI-TLS / 대레이더) 없음', 1.5);
      return;
    }
  }

  // 9번: 대함 미사일 미탑재 + ADMM/VL-ASROC 공존 시 VL-ASROC 빠른 선택
  if (n === 9 && !P.hasAshm) {
    if (P.hasAsroc && P.hasAdmm) {
      P.wsel = 6;
      setActiveSlotWeapon(P, 6, 'ASROC');
      msg(W, 'VL-ASROC 유도장비 선택 (6번 재입력으로 ADMM/BML-U 전환 가능)', 2.0);
      return;
    }
    msg(W, '9번 무장(대함 미사일) 없음', 1.5);
    return;
  }

  if (n === 8 && !P.hasKh47) {
    msg(W, '8번 무장(Kh-47M2 킨잘) 없음', 1.5);
    return;
  }

  // 슬롯 5 / 6 / 7 / 0 통합 선택 & 동일 슬롯 재입력 순환 토글
  if (n === 5 || n === 6 || n === 7 || n === 0) {
    const entries = getSlotWeaponEntries(P, n);
    if (!entries.length) {
      const emptyMsg = n === 5
        ? '5번 무장(폭탄 / SDB / JDAM / 경어뢰) 없음'
        : n === 6
          ? '6번 무장(AGM-65/KAB-500/Kh-29TE/Kh-31P/AARGM-ER/ADMM/VL-ASROC) 없음'
          : n === 7
            ? '7번 무장(Kh-59ME / Kh-69 / SCALP-EG / UAV-45) 없음'
            : '0번 특수무장(EML 레일건 / ZOI-TLS) 없음';
      msg(W, emptyMsg, 1.5);
      return;
    }
    const curId = getActiveSlotWeapon(P, n);
    if (entries.length > 1) {
      if (P.wsel === n) {
        const idx = entries.findIndex((it) => it.id === curId);
        const next = entries[(idx + 1) % entries.length];
        setActiveSlotWeapon(P, n, next.id);
        const afterNext = entries[(idx + 2) % entries.length];
        msg(W, `${n}번 무장 전환: ${next.name} (${n}번 재입력 시 ${afterNext.name} 전환)`, 2.2);
      } else {
        P.wsel = n;
        const curEnt = entries.find((it) => it.id === curId) || entries[0];
        const nextEnt = entries[(entries.indexOf(curEnt) + 1) % entries.length];
        msg(W, `${n}번 무장 선택: ${curEnt.name} (${n}번 재입력 시 ${nextEnt.name} 전환)`, 2.2);
      }
      return;
    }
    setActiveSlotWeapon(P, n, entries[0].id);
    P.wsel = n;
    return;
  }

  P.wsel = n;
}
function liveTracks(P) {
  return Object.values(P.radar.tracks).filter((tr) => tr.e.alive && tr.age < 8).sort((a, b) => V.dist(a.pos, P.pos) - V.dist(b.pos, P.pos));
}
// 동시 STT: 기체별 P.ac.maxStt(기본 1). R.sttSet = STT 락 중인 표적 id들, R.tgt = 선택(커서) 표적. R.mode==='STT' 이면 sttSet이 비어있지 않다.
// (구버전 호환: sttSet이 비었는데 mode==='STT' && tgt이면 그 표적을 STT로 본다 - stepRadar가 sttSet으로 이관한다.)
const maxStt = (P) => (P && P.hasIepws && typeof IEPWS_SPEC !== 'undefined') ? Math.min(P.ac.maxStt || 1, IEPWS_SPEC.equipMaxStt || 2) : (P.ac.maxStt || 1);
function isStt(P, id) {
  const R = P.radar;
  return (R.sttSet && R.sttSet.includes(id)) || (R.mode === 'STT' && R.tgt === id && !(R.sttSet && R.sttSet.length));
}
function setStt(R, ids) { R.sttSet = ids; if (ids.length) R.mode = 'STT'; else if (R.mode === 'STT') R.mode = 'TWS'; }
function cycleTgpTarget(W, P) {
  const maxR = (typeof LANTIRN !== 'undefined' ? LANTIRN.range : 28000);
  const gimb = ((typeof LANTIRN !== 'undefined' ? LANTIRN.gimbalDeg : 135) * D2R);
  const cands = (W.ground || []).filter((g) => {
    if (!g.alive) return false;
    const rel = V.sub(g.pos, P.pos), d = V.len(rel);
    return d <= maxR && V.angle(rel, P.f) <= gimb && hasLOS(P.pos, [g.pos[0], g.pos[1] + 6, g.pos[2]]);
  }).sort((a, b) => V.angle(V.sub(a.pos, P.pos), P.f) - V.angle(V.sub(b.pos, P.pos), P.f));
  if (!cands.length) {
    P.tgpTgt = null; P.tgpPt = null; P.tgpMode = 'BORE';
    msg(W, 'LANTIRN TGP: 사거리(28km) 및 시야각 내 포착 가능한 지상 표적이 없습니다', 2);
    return;
  }
  const curIdx = cands.indexOf(P.tgpTgt);
  const next = cands[(curIdx + 1) % cands.length];
  P.tgpTgt = next;
  P.tgpPt = next.pos.slice();
  P.tgpMode = 'POINT';
  const tName = next.name || (next.kind === 'sam' ? 'SAM' : next.kind === 'aag' ? 'AAG' : next.kind.toUpperCase());
  call(W, `LANTIRN POINT TRACK [${tName}]`, '#7dff8a');
  msg(W, `LANTIRN 타게팅 포드 락온: ${tName} (${(V.dist(next.pos, P.pos) / 1000).toFixed(1)}km) — AGM-65 매버릭 자동 슬레이빙 완료`, 3);
}
function lockTgpArea(W) {
  const P = W.player;
  if (!P || !P.alive || !P.ac || !P.ac.hasTgp) return false;
  if (P.tgpMode === 'POINT' || P.tgpMode === 'AREA') {
    const pt = agmPoint(P.pos, V.norm(P.seekDir || P.f), 28000);
    if (pt) {
      let snap = null, bestD = 350;
      for (const g of (W.ground || [])) {
        if (!g.alive) continue;
        const d = Math.hypot(g.pos[0] - pt[0], g.pos[2] - pt[2]);
        if (d < bestD) { snap = g; bestD = d; }
      }
      if (snap) {
        P.tgpTgt = snap; P.tgpPt = snap.pos.slice(); P.tgpMode = 'POINT';
        msg(W, `LANTIRN POINT TRACK: ${snap.name || snap.kind.toUpperCase()} 표적 고정`, 2);
      } else {
        P.tgpTgt = null; P.tgpPt = pt.slice(); P.tgpMode = 'AREA';
        msg(W, `LANTIRN AREA TRACK: 지면 좌표 고정 (${(V.dist(pt, P.pos) / 1000).toFixed(1)}km)`, 2);
      }
      return true;
    }
  }
  cycleTgpTarget(W, P);
  return true;
}
function cycleTarget(W) {
  const P = W.player;
  if (P.ac.hasTgp && (P.ac.noRadar || P.wsel === 5 || P.wsel === 6)) { cycleTgpTarget(W, P); return; }
  if (P.ac.noRadar) return; // 레이더 없음: 추적 파일 자체가 없다
  const R = P.radar, ids = liveTracks(P).map((t) => t.e.id);
  for (const l of linkOnly(W)) if (!ids.includes(l.e.id)) ids.push(l.e.id);   // 윙맨이 찾은 링크 표적도 순환에 포함
  if (!ids.length) { R.tgt = null; return; }
  const i = ids.indexOf(R.tgt);
  R.tgt = ids[(i + 1) % ids.length]; if (maxStt(P) === 1 && R.mode === 'STT') setStt(R, []);   // 단일 STT 기체는 표적을 바꾸면 STT가 풀린다
}
// ---------- 스텔스기 무장창 개방 딜레이(0.1s) & 2.0s 노출 + IRST / 레이더 OFF 토글 ----------
function isStealthAc(a) {
  return !!(a && ((a.ac && a.ac.stealthLock) || a.stealthLock));
}
function triggerStealthBayOpen(a) {
  if (isStealthAc(a)) a.bayOpenT = (typeof STEALTH_BAY !== 'undefined' ? STEALTH_BAY.exposeDur : 2.0);
}
// IRST 탐지 거리: 정면(aspect=0) + Dry(minRange) ~ 직후방(aspect=1) + AB(maxRange) 능동 변화, 스텔스 무시
function irstDetectRange(sh, e) {
  const rel = V.sub(e.pos, sh.pos), d = V.len(rel) || 1;
  const aspect = clamp(0.5 * (1 - V.dot(e.f, V.mul(rel, -1 / d))), 0, 1); // 0=정면, 1=직후방
  const isAb = !!(e.ab || (e.heat && e.heat > 1.3));
  const minR = (typeof IRST_SPEC !== 'undefined' ? IRST_SPEC.minRange : 20000);
  const maxR = (typeof IRST_SPEC !== 'undefined' ? IRST_SPEC.maxRange : 80000);
  const span = Math.max(0, maxR - minR);
  // Dry: 정면 minR(20km) ~ 직후방 minR+0.38*span(43km) / AB: 정면 minR+0.30*span(38km) ~ 직후방 maxR(80km) 연속 보간
  const dryR = minR + 0.38 * span * aspect;
  const abR  = (minR + 0.30 * span) + 0.70 * span * aspect;
  return isAb ? abR : dryR;
}
// 스텔스 표적 레이더 락온 제한 판정:
// - 발사기가 IRST 모드이거나 표적이 무장창을 열어 2초간 노출 중(bayOpenT > 0)이면 스텔스 차단 무효(언제든 락온 가능)
// - 2초 노출이 끝났더라도 이미 STT로 락온된 상태(keepIfStt)라면 풀리지 않고 유지됨 (TWS는 풀림)
function isStealthBlocked(sh, e, keepIfStt) {
  if (!e) return false;
  if (sh && sh.kind === 'player' && sh.radar && sh.radar.sensor === 'IRST') return false;
  if (e.bayOpenT && e.bayOpenT > 0) return false;
  if (e.radarImmune) return true;
  const lockDist = e.stealthLock || (e.ac && e.ac.stealthLock) || 0;
  if (lockDist > 0) {
    // 지상/함선 SAM은 스텔스 모드(무장창 닫힘) 상태의 스텔스기를 아예 락온할 수 없음
    if (sh && (sh.kind === 'sam' || sh.kind === 'ship')) return true;
    const csMul = (sh && sh.ac && sh.ac.counterStealth) ? sh.ac.counterStealth.stealthMul : 1;
    if (sh && V.dist(sh.pos, e.pos) > lockDist * csMul) return true;
  }
  return false;
}
function stealthLockMsg(W, e) {
  const lockDist = e && (e.stealthLock || (e.ac && e.ac.stealthLock));
  if (lockDist) msg(W, `LOCK 불가: 스텔스 표적 (${(lockDist / 1000).toFixed(0)}km 이내 또는 무장 발사 직후 2초간만 레이더 락온 가능)`, 2.5);
  else msg(W, 'LOCK 불가: 스텔스 표적 (레이더 TWS/STT 불가)', 2.5);
}
// 동일 키(I 또는 O)로 동작: IRST 탑재기(동구권+F-22A)는 RADAR <-> IRST 전환, 미탑재기는 RADAR <-> OFF(레이더 끔) 전환
function toggleRadarSensor(W) {
  const P = W.player; if (!P || !P.alive) return;
  if (P.ac.noRadar) { msg(W, '레이더 및 IRST 미탑재 기체입니다', 1.5); return; }
  const R = P.radar;
  if (P.ac.hasIrst) {
    R.sensor = R.sensor === 'IRST' ? 'RADAR' : 'IRST';
    setStt(R, []);
    for (const id in R.tracks) R.tracks[id].tws = false;
    call(W, R.sensor === 'IRST' ? 'SENSOR: IRST' : 'SENSOR: RADAR', R.sensor === 'IRST' ? '#fa5' : '#5f5');
    msg(W, R.sensor === 'IRST'
      ? 'IRST 모드 전환 - 레이더 전파 차단 / 스텔스 무시 열원 추적 (20~80km, ±40°, 표적 거리 확인 불가)'
      : '레이더(RADAR) 모드 복귀 - 전파 방사 재개 및 정밀 거리 측정 활성화', 3.5);
  } else {
    R.sensor = R.sensor === 'OFF' ? 'RADAR' : 'OFF';
    setStt(R, []);
    if (R.sensor === 'OFF') {
      R.tracks = {}; R.tgt = null; R.mode = 'OFF';
      call(W, 'RADAR OFF (SILENT)', '#aaa');
      msg(W, '레이더 OFF - 자체 탐지 및 TGT 표시 비활성화 (아군 데이터링크 DL 부정확 유도만 가능)', 3.5);
    } else {
      R.mode = 'RWS';
      call(W, 'RADAR ON', '#5f5');
      msg(W, '레이더 ON - 자체 탐색 및 TGT 표시 재개', 2.5);
    }
  }
}
function stepStealthBay(W, a, dt) {
  if (!a || !a.alive) return;
  const wasOpen = a.bayOpenT > 0;
  if (a.bayOpenT > 0) a.bayOpenT = Math.max(0, a.bayOpenT - dt);

  // 스텔스 모드 유지 및 무장창 닫힘(2초 노출 종료) 순간 처리:
  // STT가 걸려 있었더라도 스텔스 모드에 들어가면 즉시 해제되며, SAM도 락온할 수 없다!
  // (단, 이미 PITBULL에 들어간 ARH 미사일 m.pit === true 는 자체 시커로 추적하므로 풀리지 않음)
  if (isStealthAc(a) && !(a.bayOpenT > 0)) {
    if (a.kind === 'player') {
      // 1) 적기 레이더: 스텔스 거리 밖이면 TWS뿐만 아니라 STT까지 즉시 해제
      for (const e of W.escorts) {
        if (e.alive && e.rad && e.rad.state !== 'NONE' && isStealthBlocked(e, a)) {
          e.rad.state = 'RWS'; e.rad.t = 0;
        }
      }
      // 2) 지상 SAM 및 함선 SAM: 스텔스 모드에서는 플레이어를 절대 락온 불가 (기존 락온 및 반능동 SAM 유도 즉시 해제)
      for (const g of W.ground) {
        if (!g.alive) continue;
        if (g.kind === 'sam' && isStealthBlocked(g, a)) {
          g.state = 'IDLE'; g.lockT = 0; g.salvoLeft = 0;
        } else if (g.kind === 'ship' && isStealthBlocked(g, a)) {
          if (g.samTgt === a) { g.state = 'IDLE'; g.lockT = 0; g.samTgt = null; }
          if (g.samBurstTgt === a) { g.samBurstLeft = 0; g.samBurstTgt = null; }
          if (g.essmTgt === a) { g.essmState = 'IDLE'; g.essmLockT = 0; g.essmTgt = null; }
          if (g.essmBurstTgt === a) { g.essmBurstLeft = 0; g.essmBurstTgt = null; }
        }
      }
      for (const s of (W.sams || [])) {
        if (s.alive && !s.lost && s.orig === a) {
          s.lost = true; s.radiating = false;
        }
      }
      // 3) 적기가 쏜 공대공 레이더 미사일: 아직 PITBULL에 들어가지 않은(!m.pit) SARH/ARH는 모기 STT/TWS가 풀렸으므로 유도 차단 (이미 m.pit 인 ARH는 유지!)
      if (wasOpen) {
        for (const m of W.missiles) {
          if (m.alive && !m.lost && m.orig === a && (m.w.seek === 'SARH' || m.w.seek === 'ARH') && !m.pit) {
            if (isStealthBlocked(m.owner, a)) {
              if (m.w.seek === 'SARH') m.lost = true;
              else m.fresh = false;
            }
          }
        }
      }
    } else {
      // 적 스텔스기(Su-57 / F-22A)의 무장창이 닫혔을 때: 플레이어가 IRST가 아닌 일반 RADAR 모드이고 스텔스 거리 밖이면 TWS와 STT 모두 즉시 해제!
      // (단, 플레이어가 쏜 ARH 미사일 중 이미 PITBULL에 들어간 미사일은 풀리지 않음)
      const P = W.player, R = P && P.radar;
      if (R && R.sensor !== 'IRST' && isStealthBlocked(P, a)) {
        const hadStt = isStt(P, a.id);
        const hadTws = !!(R.tracks[a.id] && R.tracks[a.id].tws);
        if (R.tracks[a.id]) R.tracks[a.id].tws = false;
        if (hadStt) {
          R.sttSet = (R.sttSet || []).filter((id) => id !== a.id);
          R.mode = R.sttSet.length ? 'STT' : Object.values(R.tracks).some((t) => t.tws && t.e.alive) ? 'TWS' : 'RWS';
        }
        if (wasOpen && (hadStt || hadTws)) {
          msg(W, (hadStt ? 'STT' : 'TWS') + ' LOST (적 스텔스 모드 진입)', 2);
        }
      }
    }
  }

  // 플레이어 스텔스기 무장 발사 0.1초 딜레이 타이머
  if (a.kind === 'player' && a.bayFireDelay > 0) {
    a.bayFireDelay -= dt;
    if (a.bayFireDelay <= 0) {
      a.bayFireDelay = 0;
      a._bayReadyFire = true;
      fire(W);
      a._bayReadyFire = false;
    }
  }
}

// ---------- Su-57 전용 DIRCM (지향성 적외선 방해장비, 항시 자동 가동) ----------
// 조건:
// 1) 기본적으로 항시 자동 가동 상태 (별도 키 입력 불필요)
// 2) 나를 노리는(m.tgt === a || (m.loal && m.orig === a)) 적 IR/IIR 미사일(m.w.seek === 'IR')이 감지 거리(DIRCM.range = 7km) 이내이고,
//    기수 전방 180° 이내(기수 벡터 a.f 와 미사일 방향 벡터의 각도 <= 90°, 즉 V.dot(rel, a.f) >= 0, 후방 사각지대 제외)이며 가시선(LOS)이 있을 때 작동.
// 3) 동시 대응은 1기만 가능. 새 미사일에 레이저 조사를 시작할 때 축전 슬롯 1개(총 3개, 슬롯당 30초 재충전)를 소모.
// 4) 최대 1.5초간 붉은 레이저(a.dircmTgt)를 발사하며, 조사 시간(m.dircmT)에 비례해 미사일 유도력(가속도)을 (1 - m.dircmT / 1.5)로 깎고,
//    1.5초에 도달하면 무조건 유도가 완전히 풀린다(m.lost = true).
function hasDircm(a) {
  return !!(a && a.alive && ((a.ac && a.ac.dircm) || a.dircm));
}
function isValidDircmMissile(a, m) {
  if (!m || !m.alive || m.lost || !m.w || m.w.seek !== 'IR') return false;
  // 시커가 켜진 IR/IIR 미사일로서 현재 이 기체(a)를 추적 중이어야 함 (플레어에 이미 속았거나 LOAL 시커 미작동 구간은 제외)
  if (m.loal && !m.seekOn) return false;
  if (m.tgt !== a) return false;
  const rel = V.sub(m.pos, a.pos), d = V.len(rel);
  const maxR = (typeof DIRCM !== 'undefined' ? DIRCM.range : 7000);
  if (d > maxR || d < 1) return false;
  // 기수 방향 180도(전방 반구, 반각 90도) 이내만 조사 가능 (단, AC-130 등 dircm360 탑재기는 360도 전방위 조사!)
  if (!(a.ac && a.ac.dircm360) && V.dot(rel, a.f) < 0) return false;
  return hasLOS(a.pos, m.pos);
}
function stepDircm(W, a, dt) {
  if (!hasDircm(a)) { a.dircmTgt = null; a.dircmTime = 0; return; }
  const cfg = typeof DIRCM !== 'undefined' ? DIRCM : { range: 7000, fovDeg: 90, maxT: 1.5, cooldown: 30, charges: 3 };
  if (!a.dircmReady) a.dircmReady = Array(cfg.charges).fill(0);

  // 현재 레이저로 지지고 있는 대상이 여전히 유효한지 확인
  if (a.dircmTgt) {
    if (!isValidDircmMissile(a, a.dircmTgt)) {
      a.dircmTgt = null;
      a.dircmTime = 0;
    }
  }

  // 대응 중인 미사일이 없으면, 전방 180도 내 가장 가까운 위협 IR/IIR 미사일 1기를 찾아 새 슬롯 소모 후 레이저 조사 개시
  const isKulbitDircm = !!(a.sig && a.sig.active && a.sig.kind === 'KULBIT_DIRCM');
  if (!a.dircmTgt) {
    let slotIdx = a.dircmReady.findIndex((r) => W.t >= r);
    // Su-57 쿨비트 시그니처 기동 중에는 기동당 1회 전방 DIRCM 축전기를 긴급 방전하여 전방 IR 회피 연계 강화 (후방 사각지대는 여전히 미작동)
    if (slotIdx < 0 && isKulbitDircm && !a.sig.dircmBoosted) {
      slotIdx = 0;
      a.dircmReady[0] = W.t;
      a.sig.dircmBoosted = true;
    }
    if (slotIdx >= 0) {
      let best = null, bestD = Infinity;
      for (const m of W.missiles) {
        if (!isValidDircmMissile(a, m)) continue;
        const d = V.dist(m.pos, a.pos);
        if (d < bestD) { best = m; bestD = d; }
      }
      if (best) {
        a.dircmReady[slotIdx] = W.t + cfg.cooldown;
        a.dircmTgt = best;
        a.dircmTime = best.dircmT || 0;
        if (a.kind === 'player') {
          call(W, 'DIRCM LASER ACTIVE', '#ff3a3a');
          msg(W, `DIRCM 작동 - 전방 접근 ${wpnDisplayName(best.owner, best.type)} 시커에 레이저 조사 개시! (1.5초 유지 시 유도 완전 무력화)`, 2.5);
        }
      }
    }
  }

  // 레이저 조사 중: 시간에 비례해 m.dircmT 누적 -> 1.5초 도달 시 미사일 유도 완전 상실(m.lost = true)
  if (a.dircmTgt) {
    const m = a.dircmTgt;
    const sd = (typeof SIG_DIFF_SCALE !== 'undefined' && typeof DIFF !== 'undefined' && SIG_DIFF_SCALE[DIFF.key]) ? SIG_DIFF_SCALE[DIFF.key] : { powerMul: 1 };
    const kulbitRate = isKulbitDircm ? clamp(1.15 * sd.powerMul, 0.95, 1.45) : 1.0;
    m.dircmT = (m.dircmT || 0) + dt * kulbitRate;
    a.dircmTime = m.dircmT;
    if (m.dircmT >= cfg.maxT - 1e-6) {
      m.dircmT = cfg.maxT;
      m.lost = true;
      a.dircmTgt = null;
      a.dircmTime = 0;
      if (a.kind === 'player') {
        call(W, 'DIRCM JAMMED (IR LOST)', '#7dff8a');
        msg(W, 'DIRCM 레이저 1.5초 조사 완료 - 적 적외선 미사일의 시커가 완전히 무력화되었습니다!', 3);
      } else if (m.owner && m.owner.kind === 'player') {
        msg(W, `적 ${a.callsign || 'Su-57'}의 DIRCM 레이저에 의해 ${wpnDisplayName(m.owner, m.type)} 시커가 무력화되었습니다!`, 3);
      }
    }
  }
}

function toggleStt(W) {
  if (W.player.ac.noRadar) { msg(W, '레이더 없음 - 육안 교전만 가능', 2); return; }
  if (W.player.radar.sensor === 'OFF') { msg(W, '레이더 OFF 상태입니다 (I키로 켜기)', 1.5); return; }
  const P = W.player, R = P.radar;
  if (R.mode === 'STT') { setStt(R, []); msg(W, 'TWS', 1.5); return; }
  const tr = R.tgt && R.tracks[R.tgt];
  if (tr && isIepwsRearBlocked(P.pos, tr.e)) { msg(W, 'LOCK 불가: ADFX-02 후방 IEPWS(ECM+DIRCM) 재밍 방어막 작동 중! (정면 헤드온 각도에서만 락온 가능)', 2.5); return; }
  if (tr && isStealthBlocked(P, tr.e)) { stealthLockMsg(W, tr.e); return; }
  if (tr && tr.age < 2 && tr.e.alive) { tr.tws = true; setStt(R, [tr.e.id]); msg(W, 'STT LOCK', 1.5); } else msg(W, 'STT 불가: 표적 트랙 없음', 2);
}
// R키: 한 번=선택 표적 TWS 추적 추가(복수 가능), 두 번(0.35s)=STT, STT 중 한 번=STT 해제
function pressR(W) {
  if (W.player.ac.noRadar) { msg(W, '레이더 없음 - 육안 교전만 가능', 2); return; }
  if (W.player.radar.sensor === 'OFF') { msg(W, '레이더 OFF 상태입니다 - DL 표적은 T키로 선택 후 바로 발사 가능 (I키로 레이더 켜기)', 2); return; }
  const P = W.player, R = P.radar, now = W.t, mx = maxStt(P);
  if (mx === 1) {   // 단일 STT 기체: 기존 동작 (STT 중 R 한 번 = STT 해제)
    if (R.mode === 'STT') { setStt(R, []); msg(W, 'STT 해제 - TWS', 1.5); R.lastR = now; return; }
  } else if (R.tgt != null && isStt(P, R.tgt) && R.sttSet.length) {   // 다중 STT: 선택 표적이 STT 중이면 한 번 눌러 그 락만 해제
    setStt(R, R.sttSet.filter((id) => id !== R.tgt)); msg(W, 'STT 해제 (' + R.sttSet.length + '/' + mx + ')', 1.5); R.lastR = now; return;
  }
  const tr = R.tgt && R.tracks[R.tgt];
  if (!tr || !tr.e.alive || tr.age > 6) { msg(W, '선택된 표적 없음', 1.5); return; }
  const hasInFlightManualSarh = tr.tws && (W.missiles || []).some((m) => m.alive && !m.lost && m.owner === P && m.orig === tr.e && m.w && m.w.manualTerminalStt && !m.illum);
  if (isIepwsRearBlocked(P.pos, tr.e)) { msg(W, 'LOCK 불가: ADFX-02 후방 IEPWS(ECM+DIRCM) 재밍 방어막 작동 중! (정면 헤드온 각도에서만 락온 가능)', 2.5); return; }
  if (isIepwsActiveOn(tr.e) && !tr.tws) {
    tr.iepwsLockProg = (tr.iepwsLockProg || 0) + 1;
    if (tr.iepwsLockProg < 2) {
      msg(W, 'IEPWS 정면 재밍 간섭 중 — 락온에 시간이 더 걸립니다 (R키를 한 번 더 눌러 정면 락온 확정)', 2.0);
      return;
    }
  }
  if (isStealthBlocked(P, tr.e)) { stealthLockMsg(W, tr.e); return; }
  if ((hasInFlightManualSarh || (R.lastR != null && now - R.lastR < 0.35)) && tr.tws) {
    R.lastR = null;
    if (mx > 1 && R.sttSet.length >= mx) { msg(W, 'STT 한도 (' + mx + '기 동시)', 2); return; }
    if (tr.age < 2) { setStt(R, mx > 1 ? R.sttSet.concat([tr.e.id]) : [tr.e.id]); msg(W, 'STT LOCK' + (mx > 1 ? ' (' + R.sttSet.length + '/' + mx + ')' : ''), 1.5); } else msg(W, 'STT 불가: 트랙 갱신 대기', 2);
    return;
  }
  if (!tr.tws) { tr.tws = true; if (R.mode !== 'STT') R.mode = 'TWS'; msg(W, 'TWS 추적 추가 (재탭: STT)', 1.5); }
  R.lastR = now;
}
// Y키: 선택 표적의 TWS 추적 해제. 그 표적이 STT 중이면 STT도 함께 풀린다. (TWS 파일에서 빼면 AIM-120 미드코스 데이터링크도 끊긴다)
// Ctrl+R: 시야 내 모든 유효 트랙을 기체 maxStt(X-40은 10기) 한도까지 일괄 STT 락온
function lockAllStt(W) {
  const P = W.player;
  if (!P || !P.alive || P.ac.noRadar || P.radar.sensor === 'OFF') return;
  const R = P.radar, mx = maxStt(P);
  const cands = liveTracks(P).filter((tr) => tr.age < 2.5 && !isStealthBlocked(P, tr.e));
  if (!cands.length) { msg(W, '일괄 STT 실패: 유효한 트랙이 없습니다', 1.5); return; }
  const ids = cands.slice(0, mx).map((tr) => { tr.tws = true; return tr.e.id; });
  setStt(R, ids);
  if (!ids.includes(R.tgt)) R.tgt = ids[0];
  call(W, `MULTI-STT LOCK (${ids.length}/${mx})`, '#7dff8a');
  msg(W, `시야 내 표적 ${ids.length}기 일괄 STT 락온 완료!`, 2);
}
function dropTws(W) {
  if (W.player.ac.noRadar) { msg(W, '레이더 없음 - 육안 교전만 가능', 2); return; }
  const R = W.player.radar, tr = R.tgt != null && R.tracks[R.tgt];
  if (!tr || !tr.e.alive) { msg(W, '선택된 표적 없음', 1.5); return; }
  const wasStt = isStt(W.player, tr.e.id);
  if (!tr.tws && !wasStt) { msg(W, '선택 표적이 TWS 추적 중이 아님', 1.5); return; }
  if (wasStt) setStt(R, R.sttSet.filter((id) => id !== tr.e.id));
  tr.tws = false; R.lastR = null;
  R.mode = R.sttSet.length ? 'STT' : Object.values(R.tracks).some((t) => t.tws && t.e.alive) ? 'TWS' : 'RWS';
  msg(W, 'TWS 해제' + (wasStt ? ' (STT 포함)' : ''), 1.5);
}
function ensureSplitCm(a) {
  if (!a || !a.st) return;
  const st = a.st;
  if (st.flare == null || st.chaff == null) {
    const base = Math.max(0, st.cm || 0);
    if (st.flare == null) st.flare = base;
    if (st.chaff == null) st.chaff = base;
  }
  // 미션 스크립트 등에서 st.cm을 직접 보충한 경우 분리 탄창도 자동 동기화
  if (st.cm > Math.max(st.flare, st.chaff)) {
    st.flare = Math.max(st.flare, st.cm);
    st.chaff = Math.max(st.chaff, st.cm);
  }
  st.cm = Math.max(st.flare, st.chaff);
}
function cycleCmMode(W) {
  const P = W && W.player; if (!P || !P.alive) return;
  const modes = ['AUTO', 'FLARE', 'CHAFF', 'BOTH'];
  const cur = P.cmMode || 'AUTO';
  const next = modes[(modes.indexOf(cur) + 1) % modes.length];
  P.cmMode = next;
  const labels = {
    AUTO: 'AUTO (위협별 플레어/채프 자동 분배)',
    FLARE: 'FLARE ONLY (적외선 미사일 전용)',
    CHAFF: 'CHAFF ONLY (레이더·SAM 노칭 전용)',
    BOTH: 'BOTH (플레어+채프 동시 사출)',
  };
  msg(W, `기만체 모드: ${labels[next]}`, 2.2);
}
function toggleCmProg(W) {
  const P = W && W.player; if (!P || !P.alive) return;
  P.cmProg = (P.cmProg === 'BURST') ? 'STD' : 'BURST';
  if (P.cmProg === 'STD') { P.cmBurstLeft = 0; P.cmBurstT = 0; }
  msg(W, P.cmProg === 'BURST' ? '기만체 프로그램: BURST (F키 1회당 0.45초 간격 3연사)' : '기만체 프로그램: STD (단발 수동 사출)', 2.4);
}
function resolveAutoCmTypes(W, P) {
  const rwr = W.rwr || [];
  const hasRadarThreat = rwr.some((it) => (it.missile && !it.irMissile) || (!it.missile && it.mode === 'STT'))
    || (W.sams || []).some((s) => s.alive && s.radiating)
    || (W.altMissiles || []).some((m) => m.alive && !m.lost);
  const hasIrThreat = (W.missiles || []).some((m) => m.alive && m.tgt === P && !m.radiating && m.w && m.w.seek === 'IR' && V.dist(m.pos, P.pos) < 8500)
    || rwr.some((it) => it.irMissile);
  const closeEnemyNoStt = !hasRadarThreat && (W.escorts || []).some((e) => e.alive && V.dist(e.pos, P.pos) < 4200);
  if (hasRadarThreat && hasIrThreat) return ['flare', 'chaff'];
  if (hasIrThreat || closeEnemyNoStt) return ['flare'];
  if (hasRadarThreat) return ['chaff'];
  return ['flare', 'chaff'];
}
function triggerPlayerCM(W, P) {
  if (!P || !P.alive) return false;
  ensureSplitCm(P);
  if (P.cmProg === 'BURST') {
    const ok = dropCM(W, P, 3, null, true);
    if (ok) {
      P.cmBurstLeft = 2;
      P.cmBurstT = 0.45;
    }
    return ok;
  }
  return dropCM(W, P, 3);
}
function stepCmBurst(W, P, dt) {
  if (!P || !P.alive || !(P.cmBurstLeft > 0)) return;
  P.cmBurstT -= dt;
  if (P.cmBurstT <= 0) {
    const ok = dropCM(W, P, 2, null, true);
    if (ok) {
      P.cmBurstLeft--;
      P.cmBurstT = 0.45;
    } else {
      P.cmBurstLeft = 0;
    }
  }
}
function dropCM(W, a, pairs, forcedMode, bypassSlotLimit) { // pairs: 1회 사출당 발수. 플레이어는 플레어/채프 분리 운용
  const st = a.st;
  if (a.kind !== 'player') {
    if (st.cm <= 0) return false;
    const numCmSlots = CM_BUNDLE.slots;
    if (!a.cmReady || a.cmReady.length !== numCmSlots) a.cmReady = Array(numCmSlots).fill(0);
    const k = a.cmReady.findIndex((r) => W.t >= r);
    if (k < 0) return false;
    a.cmReady[k] = W.t + CM_BUNDLE.reload;
    st.cm--;
    for (let i = 0; i < (pairs || 3); i++) {
      for (const type of ['flare', 'chaff']) {
        const off = V.add(V.mul(a.r, rsym(10)), V.mul(a.u, rsym(8)));
        W.decoys.push({ type, pos: V.madd(V.madd(a.pos, a.f, -12 - i * 6), off, 0.3), vel: V.add(V.mul(a.vel, 0.9), off), t: 0, life: type === 'flare' ? 5 : 4, alive: true, heat: 3, ownerId: a.id });
      }
    }
    return true;
  }

  ensureSplitCm(a);
  const mode = forcedMode || a.cmMode || 'AUTO';
  let types = mode === 'FLARE' ? ['flare'] : mode === 'CHAFF' ? ['chaff'] : mode === 'BOTH' ? ['flare', 'chaff'] : resolveAutoCmTypes(W, a);
  // 선택한 탄창이 비었을 때 AUTO/BOTH는 잔여 탄창으로 안전 폴백, 수동 전용 모드는 경고 표시
  types = types.filter((tp) => (tp === 'flare' ? st.flare > 0 : st.chaff > 0));
  if (types.length === 0) {
    if (mode === 'AUTO') {
      if (st.flare > 0) types = ['flare'];
      else if (st.chaff > 0) types = ['chaff'];
    }
    if (types.length === 0) {
      msg(W, mode === 'FLARE' ? 'FLARE EMPTY (,키로 모드 전환)' : mode === 'CHAFF' ? 'CHAFF EMPTY (,키로 모드 전환)' : 'CM EMPTY', 1.5);
      return false;
    }
  }

  const numCmSlots = (a.ac && a.ac.cmSlots) || CM_BUNDLE.playerSlots;
  if (!a.cmReady || a.cmReady.length !== numCmSlots) a.cmReady = Array(numCmSlots).fill(0);
  if (!bypassSlotLimit) {
    const k = a.cmReady.findIndex((r) => W.t >= r);
    if (k < 0) { msg(W, 'CM 재장전 중 (' + (Math.min(...a.cmReady) - W.t).toFixed(1) + 's)', 1.2); return false; }
    const cmReloadSec = (a.ac && a.ac.cmReload) ? a.ac.cmReload : CM_BUNDLE.reload;
    a.cmReady[k] = W.t + cmReloadSec;
  } else {
    const k = a.cmReady.findIndex((r) => W.t >= r);
    if (k >= 0) {
      const cmReloadSec = (a.ac && a.ac.cmReload) ? a.ac.cmReload : CM_BUNDLE.reload;
      a.cmReady[k] = W.t + cmReloadSec * 0.75;
    }
  }

  for (const tp of types) {
    if (tp === 'flare') st.flare = Math.max(0, st.flare - 1);
    else st.chaff = Math.max(0, st.chaff - 1);
  }
  st.cm = Math.max(st.flare, st.chaff);
  if (typeof recordBlackboxCm === 'function') recordBlackboxCm(W, a);

  const count = pairs || 3;
  for (let i = 0; i < count; i++) {
    for (const type of types) {
      const off = V.add(V.mul(a.r, rsym(10)), V.mul(a.u, rsym(8)));
      W.decoys.push({ type, pos: V.madd(V.madd(a.pos, a.f, -12 - i * 6), off, 0.3), vel: V.add(V.mul(a.vel, 0.9), off), t: 0, life: type === 'flare' ? 5 : 4, alive: true, heat: 3, ownerId: a.id });
    }
  }
  return true;
}

// BVR 동적 사거리 바(DLZ: Rmax / Rtr(NEZ) / Rmin / Vc) 연산
function calcAamDlz(W, P) {
  if (!P || !P.alive || (P.wsel !== 1 && P.wsel !== 2 && P.wsel !== 3)) return null;
  let wpnKey = null;
  if (P.wsel === 1) {
    if (!(P.st && P.st.aim9 > 0)) return null;
    wpnKey = resolveIrWpnKey(P);
  } else if (P.wsel === 2) {
    if (!(P.st && P.st.aim120 > 0)) return null;
    wpnKey = P.slot2 || 'aim120';
  } else if (P.wsel === 3) {
    if (!(P.st && P.st.aim7 > 0)) return null;
    wpnKey = P.slot3 || 'aim7';
  }
  const w = WPN[wpnKey];
  if (!w) return null;

  // 표적 선정: IR 락 표적 또는 레이더/링크 선택 표적
  const R = P.radar;
  let tgt = null, trPos = null, trVel = null, noRange = false;
  if (w.seek === 'IR' && P.irTgt && P.irTgt.alive) {
    tgt = P.irTgt; trPos = tgt.pos; trVel = tgt.vel;
  } else if (R && R.tgt != null && R.tracks[R.tgt] && R.tracks[R.tgt].e.alive) {
    const tr = R.tracks[R.tgt];
    tgt = tr.e;
    trPos = V.madd(tr.pos, tr.vel, tr.age);
    trVel = tr.vel;
    noRange = (R.sensor === 'IRST' || tr.noRange) && !P.ac.eotsRange;
  } else if (R && R.tgt != null && W.link && W.link[R.tgt] && W.link[R.tgt].e.alive) {
    const l = W.link[R.tgt];
    tgt = l.e;
    trPos = V.madd(l.pos, l.vel, W.t - l.t);
    trVel = l.vel;
  }
  if (!tgt || !trPos) return null;

  const d = V.dist(trPos, P.pos);
  const rr = rangeRate(P.pos, P.vel, trPos, trVel || ZERO);
  const vc = -rr; // m/s (양수 = 접근 중)
  const vcKt = vc * 1.944;
  const alt = P.pos[1];

  let rMax, lockR = null;
  if (w.seek === 'IR' && w.irFrontRange && w.irRearRange) {
    // R-27ET 장거리 열추적 BVR: 70km급 로켓 비행 사거리(rMax) + 정면24/후면50km LOBL 락온 거리(lockR) 동시 산출
    const baseR = maxLaunchRange(wpnKey, alt, P);
    const vcMul = clamp(1 + vc / 950, 0.56, 1.32);
    rMax = baseR * vcMul;
    lockR = typeof irRange === 'function' ? irRange(P, tgt, wpnKey) : w.irFrontRange;
  } else if (w.seek === 'IR') {
    const irBase = typeof irRange === 'function' ? irRange(P, tgt, wpnKey) : 11000;
    rMax = irBase * clamp(1 + vc / 1100, 0.62, 1.35);
  } else {
    const baseR = maxLaunchRange(wpnKey, alt, P);
    // 헤드온 접근 시 사거리 증가, 테일 추격 시 사거리 축소
    const vcMul = clamp(1 + vc / 950, 0.52, 1.32);
    rMax = baseR * vcMul;
  }
  const altDiffMul = clamp(1 + (alt - trPos[1]) / 26000, 0.78, 1.24);
  const nezFrac = (w.seek === 'IR' && !w.irFrontRange) ? 0.52 : (w.seek === 'ARH' ? 0.45 : 0.42);
  const rTr = clamp(rMax * nezFrac * altDiffMul, 1800, rMax * 0.85);
  const rMin = (w.seek === 'IR' && !w.irFrontRange) ? 550 : 1800;

  return {
    wpnName: w.name || wpnKey.toUpperCase(),
    seek: w.seek,
    d, rMax, rTr, rMin, vcKt, lockR,
    irLocked: !!(w.seek === 'IR' && P.irTgt === tgt),
    noLoal: !!w.noLoal,
    inMax: d <= rMax && d >= rMin,
    inNez: d <= rTr && d >= rMin,
    tooClose: d < rMin,
    noRange,
    targetName: tgt.callsign || tgt.code || 'TGT',
  };
}

// 아군 공대공 미사일 실시간 TTI(명중 예상) 및 피트불(ACT/PIT) / 직전 STT 타이머
function getPlayerActiveAamTimers(W, P) {
  if (!P || !P.alive) return [];
  const list = [];
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.lost || m.owner !== P || !m.orig || !m.orig.alive || !m.w) continue;
    const d = V.dist(m.pos, m.orig.pos);
    const closing = Math.max(130, -rangeRate(m.pos, m.vel, m.orig.pos, m.orig.vel || ZERO));
    const tti = clamp(d / closing, 0.5, 99);
    const seek = m.w.seek;
    const isArh = seek === 'ARH';
    const pitDist = m.w.pit || 7000;
    const isPit = !!(isArh && (m.pit || d <= pitDist));
    const actSec = (isArh && !isPit) ? clamp((d - pitDist) / closing, 0.5, 99) : 0;
    const manualSarh = !!(m.w.manualTerminalStt && !m.illum);
    const sttNow = manualSarh && tti <= 6.5;
    list.push({
      name: (m.w.name || m.type || 'MSL').replace('AIM-120', '120').replace('AIM-7', '7').replace('AIM-9', '9'),
      seek, d, tti, isArh, isPit, actSec, manualSarh, sttNow,
      reacq: !!m.reacq,
    });
  }
  list.sort((a, b) => a.tti - b.tti);
  return list.slice(0, 2);
}
// 적외선 탐지 한계: AIM-9X급 전방위(All-Aspect IIR) 시커는 구형 시커(꼬리 열원만 추적)와 달리 양상 의존도가 낮다.
// 실사 평가 기준 전방위 교전(헤드온 포함) 8~12km 내외를 목표로, 전방(헤드온) 0.667~후방(테일) 1.0 사이로만 변동시킨다
// (구버전은 전방 0.3까지 떨어져 헤드온 사거리가 2.5km로 지나치게 짧았다).
// 기체(플레이어/적기/윙맨)가 사용하는 1번 슬롯 IR 미사일 키('aim9' | 'aim9m' | 'r73' | 'r74' | 'mica_ir' | 'mica_ir_ng') 반환
function resolveIrWpnKey(u) {
  if (!u) return 'aim9';
  if (u.slot1 && WPN[u.slot1]) return u.slot1;
  const an = u.ac && u.ac.ammoNames && u.ac.ammoNames.aim9;
  if (an === 'R-73') return 'r73';
  if (an === 'R-74') return 'r74';
  return 'aim9';
}

// 현재 플레이어가 선택 중인 슬롯이 IR 시커 미사일(1번 R-73/AIM-9X 또는 2번 R-27ET 등)이면 해당 WPN 키 반환, 아니면 null
function activeIrWpnKey(u) {
  if (!u) return null;
  if (u.wsel === 1) return resolveIrWpnKey(u);
  if (u.wsel === 2 && u.slot2 && WPN[u.slot2] && WPN[u.slot2].seek === 'IR') return u.slot2;
  return null;
}

function irRange(sh, e, wpnKey) {
  const rel = V.sub(e.pos, sh.pos), d = V.len(rel) || 1;
  const aspect = clamp(0.5 * (1 - V.dot(e.f, V.mul(rel, -1 / d))), 0, 1); // 0=헤드온, 1=테일(열원 직접 노출)
  const k = wpnKey || activeIrWpnKey(sh) || resolveIrWpnKey(sh);
  const w = WPN[k] || WPN.aim9;
  let envIrMul = 1.0;
  const W_ref = (typeof window !== 'undefined' && window.W) || null;
  if (W_ref && W_ref.env && typeof WEATHER_TYPES !== 'undefined') {
    const wt = WEATHER_TYPES[W_ref.env.weather] || WEATHER_TYPES.CLEAR;
    const cDens = typeof calcEntityCloudDensity === 'function' ? Math.max(calcEntityCloudDensity(W_ref, sh.pos), calcEntityCloudDensity(W_ref, e.pos)) : 0;
    envIrMul = (wt.irMul || 1.0) * (1 - 0.26 * cDens);
  }
  // R-27ET 등 장거리 열추적 시커: 명시된 정면(24km) ~ 후면(50km) 비대칭 락온 거리 보간
  if (w && w.irFrontRange && w.irRearRange) {
    const baseAspectR = w.irFrontRange + (w.irRearRange - w.irFrontRange) * aspect;
    const heatMul = clamp(e.heat || 1.0, 0.55, 1.35);
    return baseAspectR * envIrMul * heatMul;
  }
  const rear = 0.667 + 0.333 * aspect;
  const rangeMul = (w && w.lockRangeMul) || 1.0; // R-73은 0.78배(락온 거리 감소)
  return 12000 * rangeMul * envIrMul * (e.heat || 1.0) * rear;
}

// 프리 플레어링(Pre-flaring) 판정: 표적이 시커에 물리기 전(또는 발사 전) 플레어를 미리 뿌려 시커 시야 안에 더 강한 열원이 존재하면 락온 획득을 방해!
function isPreFlared(W, sh, e, lookDir, wSpec) {
  if (!W || !W.decoys || !W.decoys.length) return false;
  const rel = V.sub(e.pos, sh.pos);
  const irccm = (wSpec && wSpec.irccm) || {};
  const pfCone = ((irccm.preFlareConeDeg || 2.4) * (sh && sh.kind === 'player' ? 1.0 : 1.35)) * D2R;
  const tgtHeat = e.heat || 1.0;

  for (const d of W.decoys) {
    if (!d.alive || d.type !== 'flare') continue;
    if (V.dist(d.pos, e.pos) > 1100) continue;
    const curFlareHeat = d.heat * (1 - d.t / d.life);
    if (curFlareHeat < tgtHeat * 0.85) continue;
    const dm = V.sub(d.pos, sh.pos);
    if (V.angle(dm, rel) <= pfCone || V.angle(dm, lookDir || sh.f) <= pfCone) {
      return true;
    }
  }
  return false;
}

// coneDeg 생략 시 IR_CONE_DEG(플레이어용 좁은 시야각) 사용. ai.js는 AI_IR_CONE_DEG를 명시로 넘겨 기존 난이도를 유지한다.
// 레이더 슬레이빙(SEAM)으로 조준 중에는 coneDeg=180을 넘겨 시야각 제한을 건너뛴다(각도 무관하게 사거리/후방탐지/LOS만 본다).
function isIepwsActiveOn(u) {
  return !!(u && u.alive && ((u.isAdfx02 && u.adfxPhase === 3) || (u.hasIepws && u.iepwsT > 0)));
}
function isIepwsRearBlocked(shooterPos, target) {
  if (!isIepwsActiveOn(target)) return false;
  // 특전 기체(플레이어 ADFX-02 등 hasIepws 가동 시)는 예외적으로 전방위(360°) 모든 락온 자체와 미사일/SAM 유도를 즉시 끊는다 (HOJ 전환 없음!)
  if (target.hasIepws && target.iepwsT > 0) return true;
  const toShooter = V.sub(shooterPos, target.pos);
  const d = V.len(toShooter);
  if (d < 1e-3) return false;
  const frontCone = ((typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.frontConeDeg) || 32) * D2R;
  // 보스 ADFX-02 Phase 3는 기수 정면 ±frontCone 바깥(측면·후방)에서 오는 모든 락온 및 미사일 유도를 완벽 차단!
  return V.angle(toShooter, target.f) > frontCone;
}
function isIepwsRearGunArc(atkPos, atkVel, target) {
  if (!isIepwsActiveOn(target)) return false;
  let toShooter = null;
  if (atkPos && V.dist(atkPos, target.pos) > 30) {
    toShooter = V.sub(atkPos, target.pos);
  } else if (atkVel && V.len(atkVel) > 1e-3) {
    toShooter = V.mul(V.norm(atkVel), -1);
  } else if (atkPos) {
    toShooter = V.sub(atkPos, target.pos);
  }
  if (!toShooter || V.len(toShooter) < 1e-3) return false;
  const frontCone = ((typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.frontConeDeg) || 32) * D2R;
  return V.angle(toShooter, target.f) > frontCone;
}
function irLockOK(sh, e, dir, coneDeg, W_opt, wpnKeyOpt) {
  if (isIepwsRearBlocked(sh.pos, e)) return false;
  const W_ref = W_opt || (typeof window !== 'undefined' && window.W) || null;
  const wKey = wpnKeyOpt || activeIrWpnKey(sh) || resolveIrWpnKey(sh);
  const wSpec = WPN[wKey] || WPN.aim9;
  const rel = V.sub(e.pos, sh.pos), d = V.len(rel);
  const cd = coneDeg == null ? IR_CONE_DEG : coneDeg;
  if (V.angle(rel, dir || sh.f) >= cd * D2R || d >= irRange(sh, e, wKey) || !hasLOS(sh.pos, e.pos)) return false;
  if (W_ref && isPreFlared(W_ref, sh, e, dir || sh.f, wSpec)) return false;
  return true;
}

// 기체별 무장 명칭 오버라이드(AIRCRAFT.*.ammoNames). 물리(WPN[type])는 그대로 두고 표시 이름만 바꾼다.
function wpnDisplayName(owner, type) {
  const an = owner && owner.ac && owner.ac.ammoNames, ov = an && (an[type] || (type === 'aim120d' && an.aim120 ? an.aim120 + ' 개량형' : null));
  return ov || (WPN[type] ? WPN[type].name : type);
}
// IIR(영상 적외선) 사전 락온 누적 면역 여부: 플레이어가 발사한 IIR 미사일(AIM-9X, R-74, MICA IR/NG)에만 적용 (적기는 IIR 면역 제외!)
function isIirAim9(m) {
  if (!m || !m.w || m.w.noIir) return false;
  if (!m.owner || m.owner.kind !== 'player') return false;
  return !!(m.w.irccm && m.w.irccm.type === 'IIR');
}
function iirFullLockT(pOrWpn) {
  const w = (pOrWpn && pOrWpn.w) ? pOrWpn.w : (pOrWpn && WPN[resolveIrWpnKey(pOrWpn)]) ? WPN[resolveIrWpnKey(pOrWpn)] : WPN.aim9;
  return (w && w.irccm && w.irccm.fullLockT) || (w && w.iirFullT) || 3.5;
}
function launch(W, owner, type, tgt) {
  if (owner && owner.side === 1 && isTestCeasefire(W)) {
    return { id: ++_id, type, w: WPN[type], owner, tgt, orig: tgt, pos: owner.pos.slice(), vel: owner.vel.slice(), t: 0, alive: false, pit: false, lost: true, trail: [] };
  }
  const w = WPN[type], side = (owner.side9 = -(owner.side9 || 1));
  const pos = V.madd(V.madd(owner.pos, owner.r, side * 2.5), owner.u, -0.6);
  // 초음속 비행 중 무장 발사 운동에너지 보너스 (요격기 MiG-31BM/K는 2.4배 적용)
  const ke = (owner && owner.ac && typeof calcSupersonicLaunchBonus === 'function')
    ? calcSupersonicLaunchBonus(owner.ac, V.len(owner.vel || ZERO), owner.pos[1])
    : { active: false, bonusVel: 0, rangeMul: 1.0, dragCutT: 0 };
  const m = {
    id: ++_id, type, w, owner, tgt, orig: tgt, pos,
    vel: V.madd(owner.vel, owner.f, 15 + (ke.bonusVel || 0)),
    keBonus: ke.active ? ke : null,
    keDragCutT: ke.dragCutT || 0,
    t: 0, alive: true, pit: false, lost: false,
    trail: [], tick: 0.1, blockT: 0, zeroT: 0, lostT: 0, blind: 0, radiating: false, la: 0, lockT: 0,
    est: { pos: tgt.pos.slice(), vel: tgt.vel.slice() },
  };
  // 중량급 외부 미사일(R-37M 등 500lb 이상) 발사 시 비대칭 롤 모멘트 충격 반영
  if (owner.kind === 'player' && w && w.lb >= 450 && typeof applyStoreReleaseRollImpulse === 'function') {
    applyStoreReleaseRollImpulse(owner, w.lb, side, 0.5);
  }
  triggerStealthBayOpen(owner);
  W.missiles.push(m); W.stats.launched++;
  if (owner.kind === 'player' && W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;
  return m;
}
function fire(W) {
  const P = W.player; if (!P.alive) return;
  const R = P.radar, w = P.wsel;
  if (P.isAc130) {
    if (w === 1) { msg(W, '현재 1번 [직접 조종 모드]입니다 — 사격하려면 2번(105mm), 3번(40mm), 5번(20mm) 포수 모드로 전환하세요', 1.8); return; }
    if (w === 2) { fireAc130Cannon105(W, P); return; }
    if (w === 3) {
      if (P.c40ReloadT > 0) { msg(W, `40mm L/60 보포스 클립 장전 중 (${P.c40ReloadT.toFixed(1)}s 남음)`, 1.2); return; }
      if ((P.st.c40 || 0) <= 0) { msg(W, '40mm L/60 보포스 탄약 소진', 1.5); return; }
      fireAc130Bofors40Single(W, P);
      return;
    }
    if (w === 5) return; // 5번 20mm는 연속 입력(stepAc130WeaponsAndAutoDefense)으로 처리
    return;
  }
  if (w === 4) return; // 기총은 연속 입력
  // 스텔스기 무장 발사 0.1초 딜레이: 아직 무장창이 닫혀 있고 딜레이 전이면 0.1초 대기 후 자동 발사
  if (isStealthAc(P) && !(P.bayOpenT > 0) && !P._bayReadyFire) {
    if (!(P.bayFireDelay > 0)) {
      P.bayFireDelay = (typeof STEALTH_BAY !== 'undefined' ? STEALTH_BAY.openDelay : 0.1);
    }
    return;
  }
  if (w === 5 || w === 6 || w === 7 || w === 0) {
    const entries = getSlotWeaponEntries(P, w);
    let actId = getActiveSlotWeapon(P, w);
    if (entries.length > 1) {
      const curEnt = entries.find((it) => it.id === actId);
      if (curEnt && curEnt.ammo <= 0 && !curEnt.regen && !curEnt.infinite) {
        const alt = entries.find((it) => it.id !== actId && (it.ammo > 0 || it.regen || it.infinite));
        if (alt) {
          actId = setActiveSlotWeapon(P, w, alt.id);
          msg(W, `${w}번 무장 자동 전환: ${alt.name} (${curEnt.name} 소진)`, 2.2);
        }
      }
    }
    if (w === 5) {
      triggerStealthBayOpen(P);
      if (actId === 'TORPEDO') return dropTorpedo(W);
      if (actId === 'SDB') return fireSdb(W);
      return dropBomb(W);
    }
    if (w === 6) {
      triggerStealthBayOpen(P);
      if (actId === 'MPBM') return fireMpbm(W);
      if (actId === 'ADMM') return fireAdmm(W);
      if (actId === 'ASROC') return callVlAsroc(W);
      if (actId === 'KH31P') return fireKh31p(W);
      if (actId === 'KH29') return fireKh29(W);
      return fireAgm(W);
    }
    if (w === 7) {
      triggerStealthBayOpen(P);
      if (actId === 'UAV45') return deployUav45(W);
      if (actId === 'KH69') return fireKh69(W);
      return fireKh59(W);
    }
    if (w === 0) {
      if (actId === 'TLS') { triggerStealthBayOpen(P); return startPlayerAdfxTls(W); }
      if (actId === 'RAILGUN') { triggerStealthBayOpen(P); return startPlayerRailgun(W); }
      if (P.hasKh31p) { triggerStealthBayOpen(P); return fireKh31p(W); }
      return;
    }
  }
  if (w === 8) { triggerStealthBayOpen(P); return fireKh47(W); }
  if (w === 9) { triggerStealthBayOpen(P); return fireAshm(W); }
  const sk = w === 1 ? 'aim9' : w === 2 ? 'aim120' : 'aim7', type = w === 3 && P.slot3 ? P.slot3 : w === 2 && P.slot2 ? P.slot2 : w === 1 ? resolveIrWpnKey(P) : sk;
  if (P.st[sk] <= 0) { msg(W, wpnDisplayName(P, type) + ' 소진', 1.5); return; }
  const isIrWeapon = (w === 1) || (WPN[type] && WPN[type].seek === 'IR');
  if (isIrWeapon) { // IR 시커 무장 (1번 AIM-9X/R-73/R-74/MICA IR 또는 2번 R-27ET 장거리 열추적)
    const wSpec = WPN[type] || WPN.aim9;
    if (!P.irTgt) {
      if (wSpec.noLoal) {
        // R-27ET: 데이터링크 부재로 LOAL 불가 — 반드시 발사 전 LOBL 락온 필수!
        msg(W, `${wpnDisplayName(P, type)}: LOBL 전용 — 발사 전 IR 락온 필수 (데이터링크·LOAL 미지원)`, 2.2);
        return;
      }
      // IR 락 없음: STT(또는 IRST STT) 락이나 DL 표적이 있으면 LOAL(락온 후 발사)
      const lt = loalTarget(P, W);
      if (lt && lt.ok) {
        triggerStealthBayOpen(P);
        P.st[sk]--; const ml = launch(W, P, type, lt.e); ml.loal = true; ml.seekOn = false; ml.lockT = 0; P.irLockT = 0; P.irLockPrev = null;
        if (lt.link) ml.linkLoal = true;
        call(W, lt.link ? 'FOX TWO (LOAL/LINK)' : 'FOX TWO (LOAL)', '#fff'); return;
      }
      const maxLoalR = (lt && lt.maxRange) || LOAL.range;
      msg(W, lt ? (lt.d > maxLoalR ? 'LOAL: 사거리 초과 (' + maxLoalR / 1000 + 'km)' : 'LOAL: 지형에 가려 데이터링크 불가') : 'IR NO LOCK', 1.5); return;
    }
    triggerStealthBayOpen(P);
    const fullT = iirFullLockT(P);
    P.st[sk]--; const m9 = launch(W, P, type, P.irTgt);
    m9.lockT = wSpec.noIir ? 0 : clamp(P.irLockT, 0, fullT); P.irLockT = 0; P.irLockPrev = null;
    call(W, type === 'r27et' ? 'FOX TWO (R-27ET)' : 'FOX TWO', '#fff'); return;
  }

  // 레이더 유도 미사일 (ARH: AIM-120 / R-77M / R-37M, SARH: AIM-7M / AIM-7P)
  const arh = WPN[type].seek === 'ARH', tws = arh || !!WPN[type].twsLaunch;
  let tr = R.tgt ? R.tracks[R.tgt] : null;
  let e = (tr && tr.e && tr.e.alive) ? tr.e : null;
  if (!e && R.tgt && W.link && W.link[R.tgt] && W.link[R.tgt].e.alive) {
    e = W.link[R.tgt].e;
  }
  if (!e) {
    const ts = liveTracks(P).filter((t) => t.age < 2.5);
    if (ts.length) { R.tgt = ts[0].e.id; tr = ts[0]; e = tr.e; }
    else {
      const lo = linkOnly(W).filter((l) => W.t - l.t <= LINK.holdT);
      if (lo.length) { R.tgt = lo[0].e.id; e = lo[0].e; tr = R.tracks[R.tgt] || null; }
      else { msg(W, 'NO TARGET', 1.5); return; }
    }
  }
  const d = V.dist(e.pos, P.pos);
  const isIrst = R.sensor === 'IRST';
  const isRadarOff = R.sensor === 'OFF';
  const hasOwnRadarTrack = !isRadarOff && !isIrst && tr && tr.tws && tr.age <= 2.5;
  const hasIrstTrack = isIrst && tr && (tr.tws || isStt(P, e.id)) && tr.age <= 2.5;
  const dlAvailable = arh && linkFresh(W, e); // 능동 레이더 미사일(ARH)은 아군 DL 정보로도 레이더 없이 발사/유도 가능!

  if (isIepwsRearBlocked(P.pos, e)) {
    call(W, 'REAR LOCK BLOCKED BY IEPWS!', '#55d8ff');
    msg(W, '사격 불가: 적 ADFX-02의 후방·측면 IEPWS 방어막이 락온을 차단 중입니다! 정면(헤드온) 각도에서 사격하십시오!', 2.8);
    return;
  }
  if (!isIrst && !dlAvailable && isStealthBlocked(P, e, isStt(P, e.id))) { stealthLockMsg(W, e); return; }

  if (tws) {
    if (! arh && (isIrst || isRadarOff)) {
      msg(W, wpnDisplayName(P, type) + ': 반능동 미사일은 레이더 조명이 필수입니다 (레이더 ON 필요)', 2); return;
    }
    if (!hasOwnRadarTrack && !hasIrstTrack && !dlAvailable) {
      if (isRadarOff) { msg(W, '레이더 OFF: 아군 데이터링크(DL) 표적이 있을 때만 발사 가능합니다', 2); return; }
      msg(W, (isIrst ? 'IRST 추적 필요 (R 한 번)' : wpnDisplayName(P, type) + ': TWS 추적(R키) 또는 아군 DL 표적 필요'), 2);
      return;
    }
    // IRST 모드에서는 거리를 알 수 없으므로 사거리 제한 검사를 생략(너무 멀면 미사일 에너지가 다해 빗나감)
    if (!isIrst && d > maxLaunchRange(type, P.pos[1], P)) {
      msg(W, 'OUT OF RANGE (고도에 따라 사거리 증가)', 2); return;
    }
  } else {
    // AIM-7M (순수 SARH): 반드시 레이더 ON + STT 락 필요
    if (isIrst || isRadarOff || !isStt(P, e.id)) {
      msg(W, 'AIM-7M: 레이더 ON 및 STT 락 필수 (R키)', 2); return;
    }
    if (d > maxLaunchRange('aim7', P.pos[1], P)) { msg(W, 'OUT OF RANGE (고도에 따라 사거리 증가)', 2); return; }
  }

  triggerStealthBayOpen(P);
  P.st[sk]--;
  const m = launch(W, P, type, e);
  // 자체 레이더 정밀 트랙 없이 DL 또는 IRST(거리 미상)로 쏜 미사일은 상대적으로 부정확한 중간유도(impreciseDl) 플래그 부여
  if (!hasOwnRadarTrack || isIrst) {
    m.impreciseDl = true;
    m.dlMode = hasIrstTrack ? 'IRST' : 'DL';
  }
  call(W, arh ? (m.impreciseDl ? `FOX THREE (${m.dlMode})` : 'FOX THREE') : 'FOX ONE', '#fff');
}
function gunFire(W, a, dt, spread, dmg, rate) {
  if (a && a.side === 1 && isTestCeasefire(W)) { a.gunAcc = 0; return; }
  a.gunAcc = (a.gunAcc || 0) + rate * dt;
  let fired = false;
  const mix = a.ac && a.ac.gunMix;
  while (a.gunAcc >= 1 && a.st.gun > 0) {
    a.gunAcc -= 1; a.st.gun--; fired = true;
    a.gunShotCnt = (a.gunShotCnt || 0) + 1;
    let shotDmg = dmg, splashR = 0, splashDmg = 0, isDu = false;
    if (mix) {
      // 5발당 1발(5번째 탄)은 열화우라늄탄(DU, 32 데미지), 나머지 4발은 고폭소이탄(HEI, 18 데미지 + 착탄지 광역 피해)
      if (a.gunShotCnt % mix.cycle === 0) {
        shotDmg = mix.duDmg;
        isDu = true;
      } else {
        shotDmg = mix.heiDmg;
        splashR = mix.splashR;
        splashDmg = mix.splashDmg;
      }
    }
    const dir = V.norm(V.add(V.add(a.f, V.mul(a.r, rsym(spread))), V.mul(a.u, rsym(spread))));
    W.bullets.push({
      pos: V.madd(a.pos, a.f, 8),
      vel: V.madd(a.vel, dir, GUN_MUZZLE),
      t: 0, side: a.side, dmg: shotDmg, splashR, splashDmg, isDu,
      owner: a, ownerId: a.id, ownerName: typeof enemyDisplayName === 'function' ? enemyDisplayName(a) : (a.callsign || a.name || '적기'),
      alive: true, wing: a.kind === 'wingman' ? a : undefined
    });
  }
  if (fired) triggerStealthBayOpen(a);
  if (a.st.gun <= 0) a.gunAcc = 0;
}
// 플레이어 기총: 기체별 연사력(ac.gunRate)을 적용하고, 과열 게이지가 있는 기체(ac.gunOverheat, 예 Su-24M Gsh-6-23M)는
// 연사 1.5초(fillT)에 게이지가 가득 차며 그 순간 자기 기체에 피해를 주고 coolT(2s)간 사격을 막는다. 쏘지 않으면
// 같은 coolT 동안 게이지가 식는다(과열로 막힌 동안도 이 속도로 식어 정확히 coolT 뒤 0이 된다). 매 틱 호출되어야
// 하며(무장 선택을 바꿔도 식는 시간은 그대로 흐른다), 실제 발사 여부는 wantFire로만 판단한다.
// ---------- 기총 조준경 (LCOS 선두각 + 탄도 낙하 보정) ----------
// 조건: 레이더 보유 기체, 4번(기총) 선택, 선택한 표적이 TWS 또는 STT로 락온(스텔스 등 락온 불가 표적 제외), 트랙이 너무 낡지 않음.
// 해법: 탄이 표적 상대운동 선 위에서 만나도록 tof를 반복 계산한다 (탄은 발사기 속도를 물려받고 GUN_MUZZLE로 나가며 중력으로 떨어진다 - stepBullet과 같은 모델).
// 반환: { e, d, tof, dir(겨눌 방향), aimPoint(그 방향으로 표적 거리만큼 간 점), inRange, onTarget(현재 기수가 해법과 일치), errDeg, stt } 또는 null.
function gunLeadSolution(W, P) {
  if (!P.alive || P.wsel !== 4) return null;
  if (P.ac.noRadar) return gunLeadVisual(W, P);
  const R = P.radar, tr = R.tgt != null ? R.tracks[R.tgt] : null;
  if (!tr || !tr.e.alive || isStealthBlocked(P, tr.e) || tr.age > 2.5) return null;
  const stt = isStt(P, tr.e.id);
  if (!stt && !tr.tws) return null;                       // 락온(TWS/STT)된 표적만
  const s = gunSolve(P, tr.e, V.madd(tr.pos, tr.vel, tr.age), tr.vel, GUN_SIGHT.range);
  s.stt = stt; return s;
}
// 레이더 없는 기체의 육안 조준경: 기수 앞 원뿔 안에서 기수에 가장 가까운 공중 표적 (스텔스 여부는 상관없음 - 눈으로 본다). 사거리 밖이면 표시 없음.
function gunLeadVisual(W, P) {
  let best = null, ba = GUN_SIGHT_VIS.coneDeg * D2R;
  for (const e of [...W.bombers, ...W.escorts]) {
    if (!e.alive) continue;
    const rel = V.sub(e.pos, P.pos), d = V.len(rel), a = V.angle(rel, P.f);
    if (a < ba && d <= GUN_SIGHT_VIS.range && hasLOS(P.pos, e.pos)) { best = e; ba = a; }
  }
  if (!best) return null;
  const s = gunSolve(P, best, best.pos, best.vel, GUN_SIGHT_VIS.range);
  s.stt = false; s.visual = true; return s;
}
// 공통 해법: 탄이 표적 상대운동 선 위에서 만나도록 비행시간을 반복 계산한다 (stepBullet과 같은 모델)
function gunSolve(P, e, tp, tv, range) {
  const rel = V.sub(tp, P.pos), rv = V.sub(tv, P.vel), d = V.len(rel);
  let t = d / GUN_MUZZLE, aim = rel;
  for (let i = 0; i < 5; i++) { aim = [rel[0] + rv[0] * t, rel[1] + rv[1] * t + 0.5 * G0 * t * t, rel[2] + rv[2] * t]; t = V.len(aim) / GUN_MUZZLE; }
  const dir = V.norm(aim), errAng = V.angle(P.f, dir), tol = Math.atan((e.radius + 1.5) / Math.max(d, 1)) + 0.0035;
  const inRange = d <= range && d >= GUN_SIGHT.minRange && t <= GUN_SIGHT.maxTof;
  return { e, d, tof: t, dir, aimPoint: V.madd(P.pos, dir, d), inRange, onTarget: errAng <= tol, errDeg: errAng * R2D, range };
}
function stepPlayerGun(W, P, inp, dt) {
  if (P && P.isAc130) { P.gunRecoilActive = false; P.gunRecoilN = 0; return; }
  const ac = P.ac, rate = P.hasGunPod ? GAU22_POD.gunRate : (ac.gunRate || 100), oh = ac.gunOverheat;
  let wantFire = !!inp.gun && P.wsel === 4;
  if (wantFire && isStealthAc(P)) {
    if (!(P.bayOpenT > 0)) {
      P.gunBayDelay = (P.gunBayDelay || 0) + dt;
      if (P.gunBayDelay < (typeof STEALTH_BAY !== 'undefined' ? STEALTH_BAY.openDelay : 0.1)) wantFire = false;
      else triggerStealthBayOpen(P);
    } else {
      triggerStealthBayOpen(P);
    }
  } else {
    P.gunBayDelay = 0;
  }
  const canShootNow = wantFire && P.st.gun > 0 && !(oh && (P.gunLockT || 0) > 0);
  if (canShootNow && typeof getGunBallisticsSpec === 'function') {
    const gs = getGunBallisticsSpec(ac, P.hasGunPod);
    P.gunRecoilActive = true;
    P.gunRecoilN = gs.recoilN || 14700;
    P.gunSpec = gs;
  } else {
    P.gunRecoilActive = false;
    P.gunRecoilN = 0;
  }
  if (!oh) { if (wantFire) gunFire(W, P, dt, 0.0035, P.hasGunPod ? GAU22_POD.gunDmg : (ac.gunDmg || 6 * (ac.gunDmgMul || 1)), rate); return; }
  P.gunLockT = Math.max(0, (P.gunLockT || 0) - dt);
  if (wantFire && P.gunLockT <= 0 && P.st.gun > 0) {
    gunFire(W, P, dt, 0.0035, ac.gunDmg || 6 * (ac.gunDmgMul || 1), rate);
    P.gunHeat = Math.min(1, (P.gunHeat || 0) + dt / oh.fillT);
    // 부동소수 오차로 정확히 fillT초 뒤 합산값이 1보다 미세하게(예 0.999999999996) 모자라 트리거를 못 거는 경우를
    // 막기 위해 아주 작은 허용오차(1e-6)를 둔다 - 체감상 "가득 찼다"와 동일한 순간이다.
    if (P.gunHeat >= 1 - 1e-6 && !P.gunOverheated) {
      P.gunHeat = 1; P.gunOverheated = true; P.gunLockT = oh.coolT;
      hurt(W, P, oh.dmg, (ac.gunName || 'GUN') + ' 과열 - 반동 손상');
      msg(W, (ac.gunName || 'GUN') + ' 과열! ' + oh.coolT + 's간 사격 불가', 3);
    }
  } else {
    P.gunHeat = Math.max(0, (P.gunHeat || 0) - dt / oh.coolT);
    if (P.gunHeat <= 0) P.gunOverheated = false;
  }
}

// ---------- 폭탄 (무유도 자유낙하) ----------
// 중력 + 2차 항력. 투하 시 기체 속도를 그대로 물려받는다. 실제 낙하와 CCIP 예측이 같은 적분식을 쓴다.
function bombAccel(type, pos, vel) {
  const sp = V.len(vel), k = 0.5 * dens(pos[1]) * BOMB[type].cdA * sp / BOMB[type].massKg;
  return [-k * vel[0], -G0 - k * vel[1], -k * vel[2]];
}
// dt 간격으로 적분하며 지면(지형) 교차 지점을 선형 보간으로 구한다. {pos, t} 또는 null(maxT 내 미착탄)
function bombImpact(type, pos0, vel0, dt, maxT) {
  let pos = pos0.slice(), vel = vel0.slice(), t = 0;
  while (t < maxT) {
    const a = bombAccel(type, pos, vel), v1 = V.madd(vel, a, dt), p1 = V.madd(pos, v1, dt);
    const h0 = pos[1] - terrainH(pos[0], pos[2]), h1 = p1[1] - terrainH(p1[0], p1[2]);
    if (h1 <= 0) { const f = h0 > h1 ? clamp(h0 / (h0 - h1), 0, 1) : 1; return { pos: V.madd(pos, V.sub(p1, pos), f), t: t + dt * f }; }
    pos = p1; vel = v1; t += dt;
  }
  return null;
}
// 폭탄 투하 시 이탈 지점: 기체 아래, 좌우 번갈아 (파일런 거리 반영)
function bombReleaseState(p) {
  const arm = p.bombArms.length ? p.bombArms[0] : 0.6;
  return { pos: V.madd(V.madd(p.pos, p.u, -1.4), p.r, p.bombSide * arm * 3.5), vel: p.vel.slice() };
}
// CCIP: 지금 투하하면 폭탄이 떨어질 지면 지점 (HUD 투하 조준점)
function ccipPoint(p) {
  if (p.onGround) return null;
  if (p.hasTorpedo && isSlotWeaponActive(p, 5, 'TORPEDO') && (p.st.torpedo || 0) > 0) {
    const s = bombReleaseState(p);
    return bombImpact('mk83', s.pos, s.vel, 1 / 30, 80);
  }
  if (!p.bombType || !isSlotWeaponActive(p, 5, 'BOMB') || (p.st.bomb || 0) <= 0) return null;
  const s = bombReleaseState(p); return bombImpact(p.bombType, s.pos, s.vel, 1 / 30, 80);
}
function dropBomb(W) {
  const P = W.player; if (!P.alive) return;
  if (!P.bombType || (P.st.bomb || 0) <= 0) { msg(W, '폭탄 없음', 1.5); return; }
  if (P.onGround) { msg(W, '지상에서는 투하 불가', 1.5); return; }
  if (P.bombType === 'b61') {
    if (!P.pal) return;
    if (P.pal.lockedOut) {
      msg(W, 'B61-12: 3회 인증 실패로 신관이 영구 잠금(LOCKOUT)되었습니다! 남쪽 항모로 즉시 복귀하십시오!', 3);
      return;
    }
    if (!P.pal.armed) {
      msg(W, P.pal.active ? 'B61-12: 먼저 기체를 수평 중립으로 유지하고 35자리 EAM 신관 코드를 모두 입력하십시오!' : 'B61-12: 목표 반경 38km 이내 진입 후 EAM 신관 인증 절차를 먼저 완료해야 합니다!', 2.5);
      return;
    }
    const tgtPos = W.silo ? W.silo.pos : MISSION45.targetPos;
    const dToTgt = Math.hypot(P.pos[0] - tgtPos[0], P.pos[2] - tgtPos[2]);
    if (dToTgt > 9500) {
      msg(W, `B61-12: 목표 복합단지 반경 9.5km 이내까지 접근해야 정밀 투하할 수 있습니다 (현재 ${(dToTgt / 1000).toFixed(1)}km)`, 2.5);
      return;
    }
    const s = bombReleaseState(P);
    W.bombs.push({ id: ++_id, type: 'b61', pos: s.pos, vel: s.vel, t: 0, alive: true, trail: [], target: tgtPos.slice() });
    P.st.bomb--; P.bombArms.shift(); P.bombSide = -P.bombSide; W.stats.bombs = (W.stats.bombs || 0) + 1;
    if (W.stats && W.stats.shotsFired) W.stats.shotsFired.bomb++;
    W.b61Dropped = true;
    W.b61DetonationT = MISSION45.detonationDelay;
    W.b61ImpactPos = [tgtPos[0], terrainH(tgtPos[0], tgtPos[2]), tgtPos[2]];
    W.phase = 'ESCAPE';
    call(W, 'SPECIAL WEAPON AWAY — ESCAPE NOW!', '#ff3a3a');
    msg(W, `B61-12 투하 완료! 기폭까지 ${MISSION45.detonationDelay}초 — 즉시 기수를 돌려 반경 ${(MISSION45.lethalRadius / 1000).toFixed(0)}km 바깥으로 전력 이탈하십시오!`, 5);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'bombDropped', true);
    return;
  }
  const s = bombReleaseState(P);
  const relArm = P.bombArms.length ? P.bombArms[0] : 0.6;
  const relSide = P.bombSide;
  W.bombs.push({ id: ++_id, type: P.bombType, pos: s.pos, vel: s.vel, t: 0, alive: true, trail: [] });
  P.st.bomb--; P.bombArms.shift(); P.bombSide = -P.bombSide; W.stats.bombs = (W.stats.bombs || 0) + 1;
  if (typeof applyStoreReleaseRollImpulse === 'function' && BOMB[P.bombType]) {
    applyStoreReleaseRollImpulse(P, BOMB[P.bombType].lb, relSide, relArm);
  }
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.bomb++;
  call(W, 'BOMB AWAY', '#fff');
}

// 알리콘 선체/부위(isSubPart)에 대한 폭탄류 장갑 저항 계수
function subBombResistMul(type) {
  if (type === 'cbu87') return 0.30;
  if (type === 'kab500' || type === 'gbu31' || type === 'sdb') return 0.80;
  return 0.55; // Mk 83, Mk 84, FAB-1500 등 일반 자유낙하 폭탄
}

function bombExplode(W, b, pos) {
  const B = BOMB[b.type]; W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const wingMul = b.fromWing ? 0.5 : 1.0; // 증원 아군/윙맨이 투하한 폭탄은 피해량 절반(50%)
  let hit = 0;
  for (const g of [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies]) {
    if (!g.alive) continue;
    const d = V.dist(g.pos, pos); if (d > B.radius + g.radius) continue;
    const k = clamp(d / B.radius, 0, 1);
    const resMul = g.isSubPart ? subBombResistMul(b.type) : 1.0;
    const dmg = B.dmg * (1 - 0.7 * k) * resMul * wingMul;       // 반경 끝에서 30% + 잠수함 장갑 저항 + 아군 폭탄 50% 반영
    hurt(W, g, dmg, B.name); if (!g.friendly) hit++;
  }
  if (hit > 0 && !b.fromWing && W.stats && W.stats.hits) {
    if (b.type === 'kab500') W.stats.hits.agm++;
    else W.stats.hits.bomb++;
  }
  if (!hit && !b.fromWing && W.mission === 2) msg(W, B.name + ' 빗나감 (표적에서 ' + (W.ground.filter((g) => g.alive).reduce((m, g) => Math.min(m, V.dist(g.pos, pos)), 1e9) | 0) + 'm)', 3);
}
// CBU-87 클러스터 확산탄 공중 개방(Airburst): SUU-65B 디스펜서가 지면 상공 burstAGL(180m)에서 회전 개방되며
// BLU-97/B 자탄(submunitions)들을 원뿔 형태로 흩뿌려 광역 융단 폭격을 가한다.
function cbuAirburst(W, b, burstPos) {
  b.alive = false;
  const B = BOMB[b.type] || BOMB.cbu87;
  W.fx.push({ type: 'boom', pos: burstPos.slice(), t: 0.35, big: false });
  call(W, 'CBU-87 AIRBURST (BLU-97 DISPENSE)', '#ffd24a');

  const nSub = B.subCount || 30;
  for (let i = 0; i < nSub; i++) {
    const ringFrac = Math.sqrt((i + 0.5) / nSub);
    const theta = i * 2.39996 + rnd() * 0.35;
    const spreadSpd = 48 * ringFrac;
    const sv = [
      b.vel[0] * (0.90 + 0.16 * (rnd() - 0.5)) + Math.cos(theta) * spreadSpd,
      Math.min(-18, b.vel[1] * (0.85 + 0.25 * rnd())) - 12 * rnd(),
      b.vel[2] * (0.90 + 0.16 * (rnd() - 0.5)) + Math.sin(theta) * spreadSpd,
    ];
    W.bombs.push({
      id: ++_id,
      type: b.type,
      isSub: true,
      masterSub: i === 0,
      pos: [burstPos[0] + Math.cos(theta) * 4 * ringFrac, burstPos[1], burstPos[2] + Math.sin(theta) * 4 * ringFrac],
      vel: sv,
      t: 0,
      alive: true,
      trail: [],
    });
  }
}

function stepBomb(W, b, dt) {
  b.t += dt;
  const B = BOMB[b.type] || BOMB.mk83;
  const a = bombAccel(b.type, b.pos, b.vel); let v1 = V.madd(b.vel, a, dt);
  if (b.target && !b.isSub) {   // KAB-500 및 B61-12(TKA 꼬리날개 키트): 낙하하며 지정 지점 쪽으로 유도 선회
    const gLim = b.type === 'b61' ? 5.5 : KAB.gmax;
    const sp = V.len(v1) || 1, cur = V.mul(v1, 1 / sp), want = V.norm(V.sub(b.target, b.pos)), ang = V.angle(cur, want), mx = (gLim * G0 / sp) * dt;
    v1 = V.mul(ang <= mx || ang < 1e-6 ? want : rotV(cur, V.norm(V.cross(cur, want)), mx), sp);
  }
  const p1 = V.madd(b.pos, v1, dt);
  const h0 = b.pos[1] - terrainH(b.pos[0], b.pos[2]), h1 = p1[1] - terrainH(p1[0], p1[2]);
  if (!b.isSub && ((b.t * 12) | 0) !== (((b.t - dt) * 12) | 0)) { b.trail.push(b.pos.slice()); if (b.trail.length > 40) b.trail.shift(); }
  else if (b.isSub && ((b.t * 20) | 0) !== (((b.t - dt) * 20) | 0)) { b.trail.push(b.pos.slice()); if (b.trail.length > 10) b.trail.shift(); }

  // CBU-87 디스펜서: 하강 중 지면 상공 burstAGL(180m) 이하 도달 시 공중 개방(Airburst)하여 자탄 살포!
  if (B.cluster && !b.isSub) {
    const burstH = B.burstAGL || 180;
    if ((b.t >= 0.35 && v1[1] < 0 && h1 <= burstH) || h1 <= 0) {
      const bp = h1 <= 0 ? [p1[0], terrainH(p1[0], p1[2]) + Math.min(75, Math.max(35, h0)), p1[2]] : p1;
      cbuAirburst(W, b, bp);
      return;
    }
  }

  if (h1 <= 0) {
    b.alive = false;
    const f = h0 > h1 ? clamp(h0 / (h0 - h1), 0, 1) : 1;
    const hitPt = V.madd(b.pos, V.sub(p1, b.pos), f);
    if (b.type === 'b61') { W.b61ImpactPos = hitPt; return; } // B61-12는 지연 신관 타이머(W.b61DetonationT) 만료 시 기폭
    if (b.isSub) {
      W.fx.push({ type: 'boom', pos: hitPt.slice(), t: 0.25, big: false });
      const subR = B.subRadius || 36, subD = B.subDmg || 240;
      let hit = 0;
      for (const g of [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies]) {
        if (!g.alive) continue;
        const d = V.dist(g.pos, hitPt);
        const resMul = g.isSubPart ? subBombResistMul(b.type) : 1.0;
        if (d <= subR + (g.radius || 0)) {
          hurt(W, g, subD * (1 - 0.4 * clamp(d / subR, 0, 1)) * resMul, B.name + ' BLU-97/B 자탄');
          if (!g.friendly) hit++;
        } else if (b.masterSub && d <= B.radius + (g.radius || 0)) {
          hurt(W, g, B.dmg * (1 - 0.55 * clamp(d / B.radius, 0, 1)) * resMul, B.name);
          if (!g.friendly) hit++;
        }
      }
      if (b.masterSub && hit > 0 && W.stats && W.stats.hits) W.stats.hits.bomb++;
      return;
    }
    bombExplode(W, b, hitPt);
    return;
  }
  b.pos = p1; b.vel = v1;
}


// ---------- GBU-39 SDB (F-22A) & GBU-31 JDAM (F-35C) INS/GPS 정밀유도 활공·낙하 폭탄 (key 5) ----------
// 1) 모기의 현재 고도(AGL)와 속도(spd)로부터 실제 투하/활공 가능 최대 사거리(maxRange)를 동적으로 계산한다.
function calcSdbMaxRange(P, tgtY) {
  const S = sdbSpec(P);
  const spd = V.len(P.vel);
  const hDiff = Math.max(80, P.pos[1] - (tgtY != null ? tgtY : terrainH(P.pos[0], P.pos[2])));
  if (P.hasAasm) {
    // AASM Hammer: 후방 고체 로켓 부스터 추진으로 초저공·저속에서도 기본 25.5km 사거리를 보장하며 고도·속도에 따라 최대 42km까지 도달!
    const rocketBase = S.rocketBoostRange || 25500;
    const altBonus = hDiff * 3.0;
    const spdBonus = Math.max(0, spd - 110) * 32;
    return clamp(rocketBase + altBonus + spdBonus, rocketBase, S.maxCapRange || 42000);
  }
  const glideFromAlt = hDiff * S.glideLD * 0.78;
  const speedBoost = Math.max(0, (spd * spd - 160 * 160) / (2 * G0)) * (P.hasGbu31 ? 1.8 : 3.2);
  return clamp(glideFromAlt + speedBoost, P.hasGbu31 ? 2500 : 3500, S.maxCapRange);
}

// 맵에서 찍은 단일 좌표(rawPt) 주변 1.5km 이내에 살아있는 지상/함선 표적이 있으면 자동 스냅하여 { pt, entity, label, d, maxRange, ok } 반환
function resolveSdbPoint(W, P, rawPt, idx) {
  const S = sdbSpec(P);
  let pt = rawPt.slice(), entity = null, label = `TGT #${(idx || 0) + 1}`;
  let bestG = null, bestD = 1500;
  const sdbPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of sdbPool) {
    if (!g.alive) continue;
    const d = Math.hypot(g.pos[0] - pt[0], g.pos[2] - pt[2]);
    if (d < bestD) { bestG = g; bestD = d; }
  }
  if (bestG) {
    entity = bestG;
    pt = bestG.pos.slice();
    label = bestG.name || (bestG.kind === 'silo' ? 'SILO' : bestG.kind.toUpperCase());
  }
  const maxR = calcSdbMaxRange(P, pt[1]);
  const d = Math.hypot(pt[0] - P.pos[0], pt[2] - P.pos[2]);
  const ok = d <= maxR && d >= S.minRange && !P.onGround;
  return { pt, entity, label, d, maxRange: maxR, ok, rawPt };
}

// 2) 목표 획득:
//    - 전술 맵(M키)에서 지정한 다중 타겟 배열(P.sdbPts, SDB 최대 8개 / GBU-31 최대 2개)이 있으면 다중 동시 타격(MULTI-GPS) 해법 반환
//    - 맵에 찍은 타겟이 없으면 기수/프리캠 전방(autoSnapConeDeg) 내 가장 조준선에 가까운 적 지상/해상 표적을 자동 포착(AUTO-TGT)
function getSdbSolution(W, P) {
  if (!P || !P.alive || !P.hasSdb) return null;
  const S = sdbSpec(P);
  if (P.sdbPts && P.sdbPts.length > 0) {
    const targets = P.sdbPts.map((rp, idx) => resolveSdbPoint(W, P, rp, idx));
    const inRangeList = targets.filter((t) => t.ok);
    const maxD = Math.max(...targets.map((t) => t.d));
    const maxR = calcSdbMaxRange(P, targets[0].pt[1]);
    return {
      multi: true,
      targets,
      inRangeCount: inRangeList.length,
      totalCount: targets.length,
      ok: inRangeList.length > 0,
      pt: targets[0].pt,
      entity: targets[0].entity,
      d: maxD,
      maxRange: maxR,
      mode: `MULTI-GPS (${inRangeList.length}/${targets.length})`,
      label: `${targets.length}개 타겟 지정됨`
    };
  }

  let pt = null, label = '', entity = null, mode = 'NONE';
  const dir = P.seekDir || P.f;
  let best = null, bestScore = Infinity;
  const sdbPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of sdbPool) {
    if (!g.alive) continue;
    const rel = V.sub(g.pos, P.pos), d = V.len(rel);
    const ang = V.angle(rel, dir);
    if (ang > S.autoSnapConeDeg * D2R) continue;
    const inFlight = (W.sdbs || []).filter((m) => m.alive && m.targetEntity === g).length;
    const score = ang * 18000 + d * 0.35 + inFlight * 12000;
    if (score < bestScore) { best = g; bestScore = score; }
  }
  if (best) {
    entity = best;
    pt = best.pos.slice();
    mode = P.hasAasm ? 'IIR-AUTO' : P.hasGbu31 ? 'EOTS-AUTO' : 'AUTO-TGT';
    label = best.name || (best.kind === 'silo' ? 'SILO' : best.kind.toUpperCase());
  }

  const maxR = calcSdbMaxRange(P, pt ? pt[1] : 0);
  const maxPinCnt = P.hasAasm ? 4 : P.hasGbu31 ? 2 : 8;
  if (!pt) return { ok: false, maxRange: maxR, mode: 'NO TGT', label: `맵(M) 좌표 지정(최대 ${maxPinCnt}개) 또는 전방 표적 조준 필요` };
  const d = Math.hypot(pt[0] - P.pos[0], pt[2] - P.pos[2]);
  const inRange = d <= maxR && d >= S.minRange && !P.onGround;
  return { multi: false, ok: inRange, pt, entity, d, maxRange: maxR, mode, label };
}

function launchSingleSdb(W, P, tgtPt, tgtEntity, idxOffset) {
  const S = sdbSpec(P);
  const side = (P.bombSide = -(P.bombSide || 1));
  const bayIdx = idxOffset || 0;
  const pos = V.madd(V.madd(V.madd(P.pos, P.r, side * (1.0 + (bayIdx % 2) * 0.5)), P.u, -1.1 - (bayIdx * 0.12)), P.f, (1.5 - (bayIdx % 4)) * 0.8);
  const initBoost = P.hasAasm ? V.mul(P.f, 35) : [0, 0, 0];
  const vel = V.add(V.add(P.vel.slice(), initBoost), [side * (1.2 + (bayIdx % 3) * 0.6), P.hasAasm ? -1.5 : (-4 - (bayIdx % 3) * 0.8), 0]);
  if (!W.sdbs) W.sdbs = [];
  W.sdbs.push({
    id: ++_id, type: P.hasAasm ? 'aasm' : P.hasGbu31 ? 'gbu31' : 'sdb', name: S.name, spec: S, owner: P,
    hp: S.hp, hpMax: S.hp, radius: P.hasGbu31 ? 4.5 : 3, hitRadius: S.hitRadius,
    pos, vel, target: tgtPt.slice(), targetEntity: tgtEntity || null,
    wingsOpen: false, rocketBoosting: !!P.hasAasm, phase: 'DEPLOY', t: 0, alive: true, trail: []
  });
  P.st.sdb--;
  W.stats.launched++;
  if (W.stats && W.stats.shotsFired) {
    if (P.hasGbu31 && !P.hasAasm) W.stats.shotsFired.bomb++;
    else W.stats.shotsFired.agm++;
  }
}

function fireSdb(W) {
  const P = W.player; if (!P.alive) return;
  const S = sdbSpec(P);
  if ((P.st.sdb || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  if (P.onGround) { msg(W, '지상에서는 투하 불가', 1.5); return; }
  const sol = getSdbSolution(W, P);
  if (!sol || (!sol.pt && !sol.multi)) {
    msg(W, `${S.name}: 맵(M)에서 표적을 찍거나 전방 ±${S.autoSnapConeDeg}° 내 지상 표적을 바라보세요`, 2);
    return;
  }

  // [다중 표적 동시 일제 투하 모드 (MULTI-GPS SALVO)]
  if (sol.multi) {
    const readyList = sol.targets.filter((t) => t.ok);
    const outList = sol.targets.filter((t) => !t.ok);
    if (readyList.length === 0) {
      const minD = (Math.min(...sol.targets.map((t) => t.d)) / 1000).toFixed(1);
      msg(W, `${S.name}: 지정된 ${sol.totalCount}개 타겟 모두 투하 가능 사거리(${(sol.maxRange / 1000).toFixed(1)}km) 밖입니다! (최단 표적 ${minD}km — 고도·속도를 높이거나 더 접근하세요)`, 2.8);
      return;
    }
    const fireCount = Math.min(P.st.sdb, readyList.length);
    for (let i = 0; i < fireCount; i++) {
      const t = readyList[i];
      launchSingleSdb(W, P, t.pt, t.entity, i);
    }
    const remainingTargets = readyList.slice(fireCount).concat(outList);
    P.sdbPts = remainingTargets.map((t) => t.rawPt);
    P.kh29Pt = P.sdbPts.length ? P.sdbPts[P.sdbPts.length - 1].slice() : null;

    const wTag = P.hasAasm ? 'AASM HAMMER' : P.hasGbu31 ? 'JDAM' : 'SDB';
    call(W, `${wTag} SALVO AWAY x${fireCount}`, '#7dff8a');
    msg(W, `${S.name} ${fireCount}발 동시 일제 발사! ${P.hasAasm ? '로켓 부스터 점화 및 INS/GPS+IIR' : 'INS/GPS'} 정밀 유도됩니다${P.sdbPts.length ? ' (사거리 밖 잔여 핀 ' + P.sdbPts.length + '개 유지)' : ''}`, 3.5);
    return;
  }

  // [단일 전방 자동 포착 모드 (AUTO-TGT / EOTS-AUTO / IIR-AUTO)]
  if (!sol.ok) {
    if (sol.d > sol.maxRange) {
      msg(W, `${S.name}: 사거리 부족! (거리 ${(sol.d / 1000).toFixed(1)}km > 현재 사거리 ${(sol.maxRange / 1000).toFixed(1)}km — 더 접근하세요)`, 2.5);
    } else {
      msg(W, `${S.name}: 최소 사거리(${S.minRange}m) 이내입니다`, 1.5);
    }
    return;
  }

  launchSingleSdb(W, P, sol.pt, sol.entity, 0);
  const wTag = P.hasAasm ? 'AASM HAMMER' : P.hasGbu31 ? 'JDAM' : 'SDB';
  call(W, `${wTag} AWAY [${sol.mode}]`, '#7dff8a');
  msg(W, `${S.name} 발사 [${sol.label}] — ${P.hasAasm ? '고체 로켓 부스터 가속 및 INS/GPS+IIR' : 'INS/GPS'} 유도로 목표까지 정밀 타격합니다`, 3);
}

function sdbExplode(W, a, pos) {
  const S = a.spec || SDB;
  a.alive = false;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    const d = V.dist(A.pos, pos);
    if (d > S.radius + (A.radius || 0)) continue;
    const k = clamp(d / S.radius, 0, 1);
    const resMul = A.isSubPart ? subBombResistMul(a.type) : 1.0;
    const dmg = (A.kind === 'ship' ? S.dmg : S.dmg * (1 - 0.35 * k)) * resMul;
    hurt(W, A, dmg, S.name);
    if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) {
    if (a.type === 'gbu31') W.stats.hits.bomb++;
    else W.stats.hits.agm++;
  }
  if (!hit) msg(W, `${S.name} 착탄 폭발`, 2);
}

function stepSdbBomb(W, a, dt) {
  const S = a.spec || SDB;
  a.t += dt;
  const prevPos = a.pos.slice();

  if (a.targetEntity && a.targetEntity.alive) {
    a.target = a.targetEntity.pos.slice();
  }
  const tgtPos = [a.target[0], Math.max(0, terrainH(a.target[0], a.target[2])), a.target[2]];
  if (a.targetEntity && a.targetEntity.alive) tgtPos[1] = a.targetEntity.pos[1];

  let spd = V.len(a.vel) || 1;
  let dir = V.mul(a.vel, 1 / spd);
  const dx = tgtPos[0] - a.pos[0], dz = tgtPos[2] - a.pos[2];
  const horizDist = Math.hypot(dx, dz);
  const hDir = horizDist > 1 ? [dx / horizDist, 0, dz / horizDist] : [dir[0], 0, dir[2]];

  const isAasm = a.type === 'aasm' || !!S.boostAccel;
  const boosting = isAasm && a.t >= S.deployT && a.t < (S.boostDur || 16.0);
  a.rocketBoosting = boosting;

  if (a.t < S.deployT) {
    a.phase = 'DEPLOY';
    a.vel[1] -= G0 * (isAasm ? 0.35 : 0.75) * dt;
  } else {
    if (!a.wingsOpen) a.wingsOpen = true;
    const altAboveTgt = a.pos[1] - tgtPos[1];

    if (horizDist <= S.diveDist || (!boosting && altAboveTgt > horizDist * 0.85)) {
      a.phase = 'DIVE';
      const wantDir = V.norm(V.sub([tgtPos[0], tgtPos[1] + 1.5, tgtPos[2]], a.pos));
      const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
      const maxTurn = S.turn * 1.45 * D2R * dt;
      dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
      const diveSin = -dir[1];
      const boostAcc = boosting ? (S.boostAccel || 135) : 0;
      const maxDiveSpd = isAasm ? (S.maxBoostSpd || 540) : 420;
      spd = clamp(spd + (boostAcc + G0 * diveSin - 0.00014 * spd * spd) * dt, S.minGlideSpd, maxDiveSpd);
      a.vel = V.mul(dir, spd);
    } else {
      a.phase = boosting ? 'BOOST' : 'GLIDE';
      let maxTerr = Math.max(0, terrainH(a.pos[0], a.pos[2]));
      for (const lookD of [400, 900, 1600, 2400]) {
        if (lookD > horizDist) break;
        const lx = a.pos[0] + hDir[0] * lookD, lz = a.pos[2] + hDir[2] * lookD;
        maxTerr = Math.max(maxTerr, terrainH(lx, lz));
      }
      // AASM 로켓 부스트 중에는 저공에서 발사해도 순항 고도(표적+320m 또는 지형+140m)로 상승·유지하며 미사일처럼 고속 비행!
      let reqSlope;
      if (boosting) {
        const cruiseY = Math.max(tgtPos[1] + 280, maxTerr + S.terrainMargin + 60);
        reqSlope = clamp((cruiseY - a.pos[1]) / Math.max(horizDist * 0.35, 600), -0.15, 0.28);
      } else {
        reqSlope = clamp((tgtPos[1] + 35 - a.pos[1]) / Math.max(horizDist, 1), -0.22, -0.045);
      }
      let wantVy = spd * reqSlope;
      if (a.pos[1] < maxTerr + S.terrainMargin) {
        wantVy = Math.max(wantVy, boosting ? 65 : 25);
      }
      const wantDir = V.norm([hDir[0], wantVy / Math.max(spd, 1), hDir[2]]);
      const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
      const maxTurn = S.turn * (boosting ? 1.25 : 1.0) * D2R * dt;
      dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

      if (boosting) {
        spd = Math.min(S.maxBoostSpd || 520, spd + (S.boostAccel || 135) * dt);
      } else {
        const sinGamma = -dir[1];
        const dragDecel = (G0 / S.glideLD) * (spd / 230);
        spd = Math.max(S.minGlideSpd, spd + (G0 * sinGamma - dragDecel) * dt);
      }
      a.vel = V.mul(dir, spd);
    }
  }

  a.pos = V.madd(a.pos, a.vel, dt);
  if (((a.t * 15) | 0) !== (((a.t - dt) * 15) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 40) a.trail.shift();
  }

  const scTgt = segClosest(V.sub(tgtPos, prevPos), V.mul(a.vel, -1), dt);
  if (scTgt.dist <= 16) {
    sdbExplode(W, a, tgtPos);
    return;
  }
  const sdbPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of sdbPool) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 12) + 8) {
      sdbExplode(W, a, g.pos);
      return;
    }
  }
  const gh = terrainH(a.pos[0], a.pos[2]);
  if (a.pos[1] <= gh) {
    sdbExplode(W, a, a.pos.slice());
    return;
  }
  if (a.t > S.life) a.alive = false;
}

// ---------- AGM-65 (공대지 정밀유도미사일, 좌표 고정형) ----------
// 시커/프리캠 시선(dir) 방향으로 지형까지 레이캐스트해 조준 지점을 구한다 (AIM-9 시커와 동일한 입력을 재사용).
// 지형이 가까우면(산에 막히면) 그 지점이 지정되어 그대로 거기 명중한다 - 시야가 트여야 정확히 조준된다는 뜻.
function agmPoint(pos, dir, maxD) {
  maxD = maxD || 26000;
  const step = 60;
  const W = (typeof window !== 'undefined' && window.W) ? window.W : null;
  let prevH = pos[1] - terrainH(pos[0], pos[2]), prevP = pos;
  for (let d = step; d <= maxD; d += step) {
    const p = V.madd(pos, dir, d);
    if (W && W.mission === 10 && W.chandelier && W.chandelier.alive && typeof hitChandelierStructure === 'function' && hitChandelierStructure(W, p, 0)) {
      return p;
    }
    const h = p[1] - terrainH(p[0], p[2]);
    if (h <= 0) { const f = prevH > h ? clamp(prevH / (prevH - h), 0, 1) : 1; return V.madd(prevP, V.sub(p, prevP), f); }
    prevH = h; prevP = p;
  }
  return null;
}
function launchAgm(W, owner, point) {
  let targetEntity = null, bestD = 220;
  for (const boss of [W.xanxus, W.chandelier]) {
    if (boss && boss.alive && boss.parts) {
      for (const p of boss.parts) {
        if (!p.alive) continue;
        const d = V.dist(p.pos, point);
        if (d < bestD) { bestD = d; targetEntity = p; }
      }
    }
  }
  const fromWing = !!(owner && owner.kind !== 'player');
  const a = { id: ++_id, fromWing, pos: V.madd(owner.pos, owner.u, -0.6), vel: V.madd(owner.vel, owner.f, 10), t: 0, alive: true, target: targetEntity ? targetEntity.pos.slice() : point.slice(), targetEntity, trail: [] };
  W.agms.push(a); if (!fromWing) W.stats.launched++;
  return a;
}
function fireAgm(W) {
  const P = W.player; if (!P.alive) return;
  const S = agmSpec(P);
  if ((P.st.agm || 0) <= 0) { msg(W, S.name + ' 소진', 1.5); return; }
  if (!P.agmPt) { msg(W, S.name + ': 조준 지점 없음', 1.5); return; }
  const dist = P.agmDist != null ? P.agmDist : V.dist(P.agmPt, P.pos);
  if (dist > S.range) { msg(W, S.name + ': 사거리 초과 (' + (S.range / 1000) + 'km)', 1.5); return; }
  if (P.agmKind === 'kab500') {   // KAB-500: 매버릭처럼 지점을 지정하지만 추진기관 없이 낙하하는 유도 폭탄 (stepBomb이 b.target 쪽으로 제한적으로 선회)
    P.st.agm--; W.bombs.push({ id: ++_id, type: 'kab500', pos: V.madd(P.pos, P.u, -0.8), vel: P.vel.slice(), t: 0, alive: true, trail: [], target: P.agmPt.slice() });
    W.stats.bombs = (W.stats.bombs || 0) + 1; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++; call(W, 'KAB AWAY', '#fff'); return;
  }
  P.st.agm--; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  if (typeof applyStoreReleaseRollImpulse === 'function') applyStoreReleaseRollImpulse(P, agmSpec(P).lb, (P.bombSide = -(P.bombSide || 1)), 0.55);
  launchAgm(W, P, P.agmPt); call(W, 'RIFLE (AGM-65 AWAY)', '#fff');
  // LANTIRN 타게팅 포드 POINT TRACK 중 발사 시, 다음 생존 표적으로 자동 인계(Auto-Handoff)하여 연속 사격 지원
  if (P.ac && P.ac.hasTgp && P.tgpTgt) {
    const prevTgt = P.tgpTgt;
    const nextCands = (W.ground || []).filter((g) => g.alive && g !== prevTgt && V.dist(g.pos, prevTgt.pos) < 3500);
    if (nextCands.length > 0) {
      nextCands.sort((a, b) => V.dist(a.pos, prevTgt.pos) - V.dist(b.pos, prevTgt.pos));
      P.tgpTgt = nextCands[0];
      P.tgpPt = P.tgpTgt.pos.slice();
    }
  }
}
function agmExplode(W, a, pos) {
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const wingMul = a.fromWing ? 0.5 : 1.0; // 증원 아군/윙맨이 발사한 AGM-65는 피해량 절반(50%)
  let hit = 0;
  for (const g of [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies]) {
    if (!g.alive) continue;
    if (V.dist(g.pos, pos) > AGM.radius + g.radius) continue;
    hurt(W, g, AGM.dmg * wingMul, AGM.name); if (!g.friendly) hit++;
  }
  if (hit > 0 && !a.fromWing && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit && !a.fromWing && W.mission === 2) msg(W, AGM.name + ' 빗나감 (표적에서 ' + (W.ground.filter((g) => g.alive).reduce((m, g) => Math.min(m, V.dist(g.pos, pos)), 1e9) | 0) + 'm)', 3);
}
// 지정 좌표(a.target)로 직행하는 좌표 고정형 유도: 선회율 제한 내에서 목표 방향으로 기수를 돌리며 가속한다.
// 표적을 추적하는 레이더/IR 미사일과 달리 채프/플레어/빔에 영향받지 않고, 발사 시점에 고른 지점에 정확히 명중한다.
function stepAgmMissile(W, a, dt) {
  if (a.targetEntity && a.targetEntity.alive) a.target = a.targetEntity.pos.slice();
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1;
  const dir = V.mul(a.vel, 1 / spd), wantDir = V.norm(V.sub(a.target, a.pos));
  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1)), maxTurn = AGM.turn * D2R * dt;
  const newDir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
  spd = Math.min(AGM.speed, spd + AGM.accel * dt);
  a.vel = V.mul(newDir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);
  a.t += dt;
  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) { a.trail.push(a.pos.slice()); if (a.trail.length > 50) a.trail.shift(); }
  const d0 = V.sub(a.target, prevPos), sc = segClosest(d0, V.mul(a.vel, -1), dt); // 표적(고정)-미사일 상대운동 선분 최근접점
  if (sc.dist <= AGM.radius || a.pos[1] <= terrainH(a.pos[0], a.pos[2])) { a.alive = false; agmExplode(W, a, V.madd(prevPos, a.vel, sc.t)); return; }
  if (a.t > AGM.life) { a.alive = false; agmExplode(W, a, a.pos); }
}

// ---------- Kh-59ME (수동유도, PIP 화면 + 화살표키) ----------
// ProNav/좌표고정형이 아니라 player.js의 W.missileArrow(화살표 입력, 매 프레임 main.js에서 채움)를 그대로 읽어
// yaw/pitch를 직접 꺾는다(롤 없음). 발사기(W.guidedMissile)는 한 번에 하나만 수동유도할 수 있다 - 조종사가 화면을 하나만 볼 수 있다는 제약.
function fireKh59(W) {
  const P = W.player; if (!P.alive) return;
  if ((P.st.kh59 || 0) <= 0) { msg(W, 'Kh-59ME 소진', 1.5); return; }
  if (W.guidedMissile && W.guidedMissile.alive) { msg(W, '이미 유도 중인 Kh-59ME가 있음', 1.5); return; }
  const yaw = Math.atan2(P.f[0], P.f[2]), pitch = Math.asin(clamp(P.f[1], -1, 1));
  // 발사 시점 모기 속도를 그대로 물려받는다(고정 80m/s로 시작하면 빠르게 날던 중 쏴도 미사일이 느려 보여 손해였다).
  // 상한(capMach)도 그 순간의 마하수 + KH59.machBonus로 미사일마다 고정 - 빠르게 날다 쏘면 그만큼 더 빨리 날 수 있는 미사일이 된다.
  const launchSpd = Math.max(V.len(P.vel), 60), launchMach = launchSpd / soundSpd(P.pos[1]);
  const m = {
    id: ++_id, type: 'kh59', owner: P, pos: V.madd(V.madd(P.pos, P.f, 6), P.u, -0.6), vel: V.mul(P.f, launchSpd),
    capMach: launchMach + KH59.machBonus, yaw, pitch, pr: 0, yr: 0, t: 0, alive: true, trail: [],
  };
  W.kh59s.push(m); W.guidedMissile = m; P.st.kh59--; P.wsel = 7;
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++; call(W, 'Kh-59 MANUAL GUIDANCE', '#fa5');
  msg(W, 'Kh-59ME 발사 - 화살표키로 조종 (↑하강 ↓상승 ←좌선회 →우선회)', 4);
}
function kh59Explode(W, a, pos) {
  a.alive = false; if (W.guidedMissile === a) W.guidedMissile = null;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...(W.ground || []), ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    if (V.dist(A.pos, pos) > KH59.radius + (A.radius || 0)) continue;
    hurt(W, A, KH59.dmg, KH59.name); if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit) msg(W, KH59.name + ' 빗나감', 3);
}
// 화살표 입력(W.missileArrow: {pitch,yaw}, main.js가 매 프레임 채움)으로 yaw/pitch를 직접 조종한다 - 기체처럼 롤을 거치지 않는
// "탑다운" 조향이라 요구사항의 "롤링 불필요"를 그대로 만족한다. 선회율은 KH59.turn(°/s)로 제한하고 부드럽게 수렴시킨다.
function stepKh59Missile(W, a, dt) {
  const want = W.missileArrow || { pitch: 0, yaw: 0 };
  const maxRate = KH59.turn * D2R;
  a.pr += (want.pitch * maxRate - a.pr) * Math.min(1, 6 * dt);
  a.yr += (want.yaw * maxRate - a.yr) * Math.min(1, 6 * dt);
  a.yaw += a.yr * dt;
  a.pitch = clamp(a.pitch + a.pr * dt, -75 * D2R, 75 * D2R);
  const dir = [Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), Math.cos(a.yaw) * Math.cos(a.pitch)];
  let spd = V.len(a.vel) || 1;
  const vmax = (a.capMach || KH59.maxMach) * soundSpd(a.pos[1]); // capMach: 발사 순간 마하수 + machBonus로 미사일마다 고정된 상한
  spd = a.t < KH59.burn ? Math.min(vmax, spd + KH59.accel * dt) : Math.max(vmax * 0.4, spd - 12 * dt); // 연료 소진 후 서서히 감속(활공)
  a.vel = V.mul(dir, spd);
  const prevPos = a.pos.slice();
  a.pos = V.madd(a.pos, a.vel, dt);
  a.t += dt;
  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) { a.trail.push(a.pos.slice()); if (a.trail.length > 50) a.trail.shift(); }
  // 근접신관/직격: 공대공(폭격기·호위기)·공대지(미션2/4 지상표적) 모두 대상 - 수동유도라 "어디를 겨누느냐"가 전부다.
  const pool = [...W.bombers, ...W.escorts, ...(W.ground || []), ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies].filter((x) => x.alive);
  for (const A of pool) {
    const d0 = V.sub(A.pos, prevPos), sc = segClosest(d0, V.sub(A.vel || ZERO, a.vel), dt);
    if (sc.dist < KH59.radius + (A.radius || 0)) { kh59Explode(W, a, V.madd(prevPos, a.vel, sc.t)); return; }
  }
  if (a.pos[1] < terrainH(a.pos[0], a.pos[2])) { kh59Explode(W, a, a.pos.slice()); return; }
  if (a.t > KH59.life) { a.alive = false; if (W.guidedMissile === a) W.guidedMissile = null; msg(W, KH59.name + ' 연료 소진', 2); }
}

// ---------- Kh-29TE (Su-34 전용, key 6): 맵 지정 좌표로 자동 비행(지형 추적) + 접근 후 PIP 시커 지정 ----------
// 흐름: (1) M키로 맵을 열고 좌클릭 → P.kh29Pt(발사 전 목표 지점) 지정. (2) 발사하면 그 지점 쪽으로 자동 비행하며
// 전방 지형보다 margin 위를 유지(지형회피), 순항고도(cruiseAlt) 이상은 올라가지 않는다. (3) 수평거리 10km(lockRange)
// 이내 진입 시 PIP(미사일 전방 카메라) 활성 - 화살표키가 "조종"이 아니라 시커 커서(desYaw/desPitch, 초당 seekTurn°,
// 정면 ±seekFov°)를 움직이고, 그 방향의 지형 교차점(agmPoint 재사용)이 실시간 조준점(a.aimPt)이 된다.
// (4) 우측 Shift(lockKh29)로 그 순간의 조준점을 확정(a.locked) → 이후는 AGM-65와 같은 좌표고정형 종말 유도.
// 한 번 고정하면 재지정 불가(요구사항). autoLockDist 이내로 접근했는데도 못 고정했으면 현재 조준점으로 자동 고정한다
// (선회 반경 때문에 영원히 못 맞추는 상황 방지). Kh-29TE는 690kg급(storesAgility에 반영)이라 폭탄처럼 무겁다.
function fireKh29(W) {
  const P = W.player; if (!P.alive) return;
  if ((P.st.kh29 || 0) <= 0) { msg(W, KH29.name + ' 소진', 1.5); return; }
  if (!P.kh29Pt) { msg(W, KH29.name + ': 맵(M)에서 목표 지점을 먼저 지정하세요', 2); return; }
  const m = {
    id: ++_id, type: 'kh29', owner: P, pos: V.madd(V.madd(P.pos, P.f, 6), P.u, -0.6), vel: V.madd(P.vel, P.f, 20),
    waypoint: P.kh29Pt.slice(), t: 0, alive: true, locked: false, pip: false, target: null, aimPt: null,
    desYaw: 0, desPitch: 0, trail: [],
  };
  W.kh29s.push(m); P.st.kh29--; P.wsel = 6;
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++; call(W, 'Kh-29TE AWAY', '#fa5');
  msg(W, KH29.name + ' 발사 - 지정 지점 10km 이내 접근 시 PIP 활성 (화살표: 조준 이동, 우측Shift: 고정)', 4);
}
function kh29Explode(W, a, pos) {
  a.alive = false; if (W.kh29Guide === a) W.kh29Guide = null;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...(W.ground || []), ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    if (V.dist(A.pos, pos) > KH29.radius + (A.radius || 0)) continue;
    hurt(W, A, KH29.dmg, KH29.name); if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit) msg(W, KH29.name + ' 빗나감', 3);
}
// 조준점 확정: PIP 활성 중(pip)이고 아직 고정 전(!locked)일 때 우측 Shift로 호출(main.js).
function lockKh29(W) {
  const m = W.kh29Guide;
  if (!m || !m.alive || m.locked) return;   // 조준 중인 미사일이 없거나 이미 고정됨 - 조용히 무시
  if (!m.pip || !m.aimPt) { msg(W, 'Kh-29TE: 아직 PIP 조준 전(10km 이내 접근해야 함)', 1.5); return; }   // 사용자 피드백: 왜 안 먹혔는지 알 수 있게
  m.locked = true; m.target = m.aimPt.slice(); m.lockedAt = m.t; W.kh29Guide = null;
  call(W, 'Kh-29TE LOCK', '#fa5'); msg(W, 'Kh-29TE 조준점 고정 - 재지정 불가', 2.5);
}
function stepKh29Missile(W, a, dt) {
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  if (a.locked) {   // 종말: AGM-65와 동일한 좌표고정형 유도
    const wantDir = V.norm(V.sub(a.target, a.pos));
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1)), maxTurn = KH29.turn * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    spd = Math.min(KH29.speed * 1.3, spd + KH29.accel * 2 * dt);
  } else {
    const toWp = V.sub(a.waypoint, a.pos), hz = [toWp[0], 0, toWp[2]], hzLen = Math.hypot(hz[0], hz[2]) || 1;
    const wantHz = V.norm(hz), curHz = V.norm([dir[0], 0.0001, dir[2]]);
    const hAng = Math.acos(clamp(V.dot(curHz, wantHz), -1, 1)), hMax = KH29.turn * D2R * dt;
    const newHz = hAng <= hMax ? wantHz : rotV(curHz, V.norm(V.cross(curHz, wantHz)), hMax);
    const lookPt = V.madd(a.pos, newHz, 2000), wantAlt = Math.max(terrainH(lookPt[0], lookPt[2]) + KH29.terrainMargin, Math.min(a.pos[1], KH29.cruiseAlt));
    const vRate = clamp((wantAlt - a.pos[1]) * 0.6, -KH29.climbRate, KH29.climbRate);
    dir = V.norm([newHz[0], vRate / Math.max(spd, 1), newHz[2]]);
    spd = Math.min(KH29.speed, spd + KH29.accel * dt);
    if (hzLen <= KH29.lockRange) {
      if (!a.pip) { a.pip = true; W.kh29Guide = a; msg(W, KH29.name + ' PIP 활성 - 화살표: 조준 이동, 우측Shift: 고정', 3); }
      const ma = W.missileArrow || { pitch: 0, yaw: 0 };
      a.desYaw = clamp(a.desYaw + ma.yaw * KH29.seekTurn * dt, -KH29.seekFov, KH29.seekFov);
      a.desPitch = clamp(a.desPitch + -ma.pitch * KH29.seekTurn * dt, -KH29.seekFov, KH29.seekFov);
      const rr = V.norm(V.cross([0, 1, 0], dir)), uu = V.cross(dir, rr);
      let cdir = V.norm(V.add(V.mul(dir, Math.cos(a.desYaw * D2R)), V.mul(rr, Math.sin(a.desYaw * D2R))));
      cdir = V.norm(V.add(V.mul(cdir, Math.cos(a.desPitch * D2R)), V.mul(uu, Math.sin(a.desPitch * D2R))));
      a.aimPt = agmPoint(a.pos, cdir, 12000) || V.madd(a.pos, cdir, 12000);
      if (hzLen <= KH29.autoLockDist) lockKh29(W);   // 영원히 못 맞추는 상황 방지: 너무 가까워지면 현재 조준점으로 자동 고정
    } else if (a.pip) { a.pip = false; if (W.kh29Guide === a) W.kh29Guide = null; }
  }
  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);
  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) { a.trail.push(a.pos.slice()); if (a.trail.length > 50) a.trail.shift(); }
  const pool = [...W.bombers, ...W.escorts, ...(W.ground || []), ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  for (const A of pool) {
    if (!A.alive) continue;
    const d0 = V.sub(A.pos, prevPos), sc = segClosest(d0, V.sub(A.vel || [0, 0, 0], a.vel), dt);
    if (sc.dist < KH29.radius + (A.radius || 0)) { kh29Explode(W, a, V.madd(prevPos, a.vel, sc.t)); return; }
  }
  if (a.pos[1] < terrainH(a.pos[0], a.pos[2])) { kh29Explode(W, a, a.pos.slice()); return; }
  if (a.t > KH29.life) { a.alive = false; if (W.kh29Guide === a) W.kh29Guide = null; msg(W, KH29.name + ' 연료 소진', 2); }
}


// ---------- Kh-69 (Su-57 전용 장거리 스텔스 지형추적 순항미사일, key 7) ----------
// 맵(M)에서 찍은 목표 좌표(P.kh29Pt)를 향해 발사 후 완전 자동(Fire & Forget)으로 지형회피(TERCOM) 비행하여 정밀 타격한다.
// 전방 지형(산악 능선 및 협곡 벽면)을 다중 거리 샘플링으로 미리 읽어들여 충돌 없이 고도를 타 넘으며,
// 목표 지점 주변의 함선/사일로/방공망 진지에 1,000 피해(반경 36m)를 가한다.
function fireKh69(W) {
  const P = W.player; if (!P.alive) return;
  const S = kh69Spec(P);
  if ((P.st.kh69 || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  let tgtPt = P.kh29Pt ? P.kh29Pt.slice() : null;
  if (!tgtPt && P.hasScalp) {
    // SCALP-EG 편의 기능: 맵 좌표가 없으면 전방 시야 내 가장 가까운 지상/함선/보스 부위를 자동 타겟팅
    const dir = P.seekDir || P.f;
    let bestG = null, bestAng = 50 * D2R;
    const pool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
    for (const g of pool) {
      if (!g.alive) continue;
      const a = V.angle(V.sub(g.pos, P.pos), dir);
      if (a < bestAng) { bestAng = a; bestG = g; }
    }
    if (bestG) tgtPt = bestG.pos.slice();
  }
  if (!tgtPt) { msg(W, `${S.name}: 맵(M)에서 타격 목표 지점을 먼저 지정하세요`, 2); return; }
  const m = {
    id: ++_id, type: P.hasScalp ? 'scalp' : 'kh69', name: S.name, spec: S, owner: P,
    hp: S.hp, hpMax: S.hp, radius: 5, hitRadius: S.hitRadius,
    weavePhase: rnd() * Math.PI * 2,
    weavePhase2: rnd() * Math.PI * 2,
    jinkT: 0, jinkYaw: 0, jinkPitch: 0, jinkAltOff: 0,
    pos: V.madd(V.madd(P.pos, P.f, 8), P.u, -1.0),
    vel: V.madd(P.vel, P.f, 35),
    target: tgtPt,
    t: 0, alive: true, trail: []
  };
  if (!W.kh69s) W.kh69s = [];
  W.kh69s.push(m); P.st.kh69--; P.wsel = 7;
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  call(W, `${S.name} CRUISE AWAY`, '#5cf');
  msg(W, `${S.name} 스텔스 순항미사일 발사 - 자동 지형회피(TERCOM) 및 종말 3차원 불규칙 회피기동 후 타격합니다`, 3.5);
}

function kh69Explode(W, a, pos) {
  const S = a.spec || KH69;
  a.alive = false;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    const d = V.dist(A.pos, pos);
    if (d > S.radius + (A.radius || 0)) continue;
    const k = clamp(d / S.radius, 0, 1);
    const dmg = A.kind === 'ship' ? S.dmg : S.dmg * (1 - 0.35 * k);
    hurt(W, A, dmg, S.name);
    if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit) msg(W, `${S.name} 지정 좌표 착탄 폭발`, 2.5);
}

function stepKh69Missile(W, a, dt) {
  const S = a.spec || KH69;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  spd = Math.min(S.speed, spd + S.accel * dt);

  // 지정 좌표 근처(2.5km 이내)에 생존 중인 적 함선이 있으면 이동/위치 보정을 위해 그 함선 좌표를 최종 탄착점으로 삼고,
  // 그 외에는 맵에 찍은 좌표(a.target) 그대로 날아간다.
  let tgtPos = [a.target[0], terrainH(a.target[0], a.target[2]), a.target[2]];
  for (const g of W.ground) {
    if (g.alive && g.kind === 'ship' && Math.hypot(g.pos[0] - a.target[0], g.pos[2] - a.target[2]) <= 2500) {
      tgtPos = [g.pos[0], g.pos[1] + 4, g.pos[2]];
      break;
    }
  }

  const dx = tgtPos[0] - a.pos[0], dz = tgtPos[2] - a.pos[2];
  const horizDist = Math.hypot(dx, dz);
  const hDir = horizDist > 1 ? [dx / horizDist, 0, dz / horizDist] : [dir[0], 0, dir[2]];

  let wantDir;
  if (horizDist <= (S.weaveRange || 4200)) {
    // 종말 단계(4.2km 이내): 신형 미사일 특유의 3차원 불규칙 회피기동(고도 + 좌우 방향 동시 랜덤 변조)
    a.jinkT = (a.jinkT || 0) - dt;
    if (a.jinkT <= 0) {
      const iv = S.jinkInterval || [0.22, 0.48];
      a.jinkT = iv[0] + rnd() * (iv[1] - iv[0]);
      a.jinkYaw = rsym(S.weaveYawDeg || 26);
      a.jinkPitch = rsym(S.weavePitchDeg || 18);
      a.jinkAltOff = rsym(55);
    }

    const env = clamp((horizDist - 420) / 1800, 0, 1);
    const localGround = Math.max(0, terrainH(a.pos[0], a.pos[2]));

    let aimPt = [tgtPos[0], tgtPos[1] + 2, tgtPos[2]];
    if (horizDist > 450) {
      // 종말 진입 구간에서도 전방 능선/협곡 벽면이 있으면 충돌하지 않도록 전방 최고 지형 높이를 감안해 부드럽게 강하
      let maxTermTerr = localGround;
      for (const lookD of [250, 550, 900]) {
        if (lookD >= horizDist) break;
        const lx = a.pos[0] + hDir[0] * lookD, lz = a.pos[2] + hDir[2] * lookD;
        maxTermTerr = Math.max(maxTermTerr, terrainH(lx, lz));
      }
      if (maxTermTerr > tgtPos[1] + 20 && horizDist > 850) {
        aimPt = [a.pos[0] + hDir[0] * 600, maxTermTerr + 65, a.pos[2] + hDir[2] * 600];
      } else {
        const chaosAlt = (a.jinkAltOff || 0) + 28 * Math.sin(a.t * 5.3 + (a.weavePhase || 0)) + 18 * Math.cos(a.t * 8.7 + (a.weavePhase2 || 0));
        aimPt[1] = Math.max(localGround + 18, aimPt[1] + chaosAlt * env);
      }
    }

    wantDir = V.norm(V.sub(aimPt, a.pos));
    if (env > 0.01) {
      const p1 = a.weavePhase || 0, p2 = a.weavePhase2 || 0;
      const yawDeg = ((a.jinkYaw || 0) * 0.65 + 14 * Math.sin(a.t * 4.1 + p1) + 9 * Math.cos(a.t * 9.3 + p2)) * env;
      let pitchDeg = ((a.jinkPitch || 0) * 0.65 + 11 * Math.cos(a.t * 5.7 + p2) + 7 * Math.sin(a.t * 11.1 + p1)) * env;
      if (a.pos[1] - localGround < 38 && pitchDeg < 0) pitchDeg = -pitchDeg * 0.8 + 6;

      wantDir = rotV(wantDir, [0, 1, 0], yawDeg * D2R);
      const rt = V.norm(V.cross([0, 1, 0], wantDir));
      wantDir = V.norm(rotV(wantDir, rt, pitchDeg * D2R));
    }
  } else {
    // 순항 단계: 전방 200m ~ 4,500m 구간의 지형을 촘촘하게 스캔 + 고도 홀드(Altitude Hold Envelope) 적용!
    // 구불구불한 협곡에서 협곡 고원(760m) 위로 올라간 뒤 잠시 협곡 바닥(60m) 상공을 가로지를 때
    // 수직으로 급강하했다가 다음 협곡 벽에서 대각선으로 급상승하는 톱니바퀴(Sawtooth) 궤적을 방지하기 위해,
    // 전방 4.5km 내에 고지대/협곡 벽이 계속 존재하면 고도를 떨어뜨리지 않고 수평 직선 순항을 유지한다!
    let maxTerr = Math.max(0, terrainH(a.pos[0], a.pos[2]));
    for (let lookD = 200; lookD <= 4500; lookD += 250) {
      if (lookD > horizDist) break;
      const lx = a.pos[0] + hDir[0] * lookD, lz = a.pos[2] + hDir[2] * lookD;
      maxTerr = Math.max(maxTerr, terrainH(lx, lz));
    }
    const margin = maxTerr <= 2 ? (S.seaSkimAlt || 30) : (S.terrainMargin || 110);
    // 미션 5 협곡 지형에서도 억지로 협곡 고도(760m) 아래인 720m로 눌러 벽에 충돌·급강하하지 않도록 제한 캡을 제거하고,
    // 고원 위(760m + margin)에서 일직선 수평 비행하도록 홀드 필터(tercomFloor) 적용
    const rawFloor = maxTerr + margin;
    if (a.tercomFloor == null || rawFloor >= a.tercomFloor) {
      a.tercomFloor = rawFloor;
    } else {
      // 전방 4.5km 전체가 완전히 평지로 낮아졌을 때만 초당 18m의 완만한 비율로 순항 고도를 낮춤 (급강하 금지)
      a.tercomFloor = Math.max(rawFloor, a.tercomFloor - 18 * dt);
    }
    const wantAlt = a.tercomFloor;
    const altErr = wantAlt - a.pos[1];
    // 상승은 신속하게(climbRate), 하강은 아주 완만하게(최대 -22m/s) 제한하여 수평 직선 순항 궤적 유지
    const vRate = altErr >= 0
      ? Math.min(S.climbRate || 160, altErr * 1.4)
      : Math.max(-22, altErr * 0.45);
    wantDir = V.norm([hDir[0], vRate / Math.max(spd, 1), hDir[2]]);
  }

  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
  const maxTurn = (horizDist <= (S.weaveRange || 4200) ? S.turn * 1.65 : S.turn) * D2R * dt;
  dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 50) a.trail.shift();
  }

  // 1) 지정 목표 좌표 도달 판정 (스윕 판정)
  const scTgt = segClosest(V.sub(tgtPos, prevPos), V.mul(a.vel, -1), dt);
  if (scTgt.dist <= 24) {
    kh69Explode(W, a, tgtPos);
    return;
  }

  // 2) 경로상 지상/해상 표적 직격 판정
  const hitPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of hitPool) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 15) + 12) {
      kh69Explode(W, a, g.pos);
      return;
    }
  }

  // 3) 지면 충돌 시: 순항 구간에서 급경사 산지에 닿을 뻔하면 살짝 밀어 올려 지형회피를 보장하고, 종말 구간이면 즉시 폭발
  const gh = terrainH(a.pos[0], a.pos[2]);
  if (a.pos[1] <= gh + 2) {
    if (horizDist <= S.diveDist * 0.6) {
      kh69Explode(W, a, a.pos.slice());
      return;
    }
    a.pos[1] = gh + 18;
    if (a.vel[1] < 20) a.vel[1] = 20;
  }

  if (a.t > S.life) { a.alive = false; msg(W, `${S.name} 연료 소진`, 2); }
}

// ---------- 미사일 ----------
// 공개 중량/직경을 직접 사용. 추진제 중량·평균추력·Cd 곡선은 data.js에 추정값으로 분리한다.
function missileMass(w, t) { return t < w.burn ? w.massKg - w.propMassKg * (t / w.burn) : w.dryMassKg; }
function missileCd(w, mach) {
  if (mach <= 0.8) return w.cdSub;
  if (mach < 1.15) return w.cdSub + (w.cdTrans - w.cdSub) * ((mach - 0.8) / 0.35);
  // 초음속에서는 파형항력이 줄어드는 단순 곡선. Mach 4 이상에서도 cdSup를 유지한다.
  return w.cdTrans + (w.cdSup - w.cdTrans) * clamp((mach - 1.15) / 1.35, 0, 1);
}
function missileArea(w) { return Math.PI * w.diaM * w.diaM / 4; }
function missileThrustN(w, t, alt) {
  if (w.altSustain) {
    // Meteor: 1단 부스터(boostT초 동안 boostN 추력) 연소 후, 2단 서스테인 모터는 고도에 반비례(고도가 올라갈수록 추력이 낮아짐)하여 총 burn초까지 연소
    if (t >= w.burn) return 0;
    const as = w.altSustain;
    if (t < as.boostT) return as.boostN;
    const h = Math.max(0, alt || 0);
    const altFactor = Math.max(as.minFrac || 0.2, 1 / (1 + h / (as.hScale || 9000)));
    return as.sustainN0 * altFactor;
  }
  if (w.stages) { let tt = t; for (const [dur, n] of w.stages) { if (tt < dur) return n; tt -= dur; } return 0; }   // 다단 추력 (R-37M: 7초 46000N, 이후 18초 14000N)
  if (t >= w.burn) return 0;
  // AIM-7M의 MK-58은 dual-thrust 계열: 초기 부스트 후 저추력 유지. 수치는 평균추력 보정값을 보존한 추정 분배.
  if (w.boostThrustN) return t < w.boostTime ? w.boostThrustN : w.sustainThrustN;
  return w.thrustN;
}
// TPNG (True Proportional Navigation Guidance, 참비례항법):
// 기존 PPNG(Pure PN: 속도 벡터 수직 방향 N * Ω × V_m)와 달리, 시선(LOS) 단위벡터 Rh에 수직인 방향으로
// 폐쇄속도(Closing Velocity, Vc = - (Vr · Rh))에 비례하는 가속도 a = N * Vc * (Ω × Rh) (+ APN 표적 가속도 보정)를 생성한다.
function guide(m, tp, tv, ta, N, apn) {
  const R = V.sub(tp, m.pos), d = V.len(R) || 1, Rh = V.mul(R, 1 / d);
  const Vr = V.sub(tv, m.vel), R2 = d * d;
  const Om = V.mul(V.cross(R, Vr), 1 / R2); // 시선각 변화율 벡터 (LOS rotation rate vector Ω)
  const Vc = Math.max(80, -V.dot(Vr, Rh));  // 폐쇄속도 Vc (양수 유지로 발산 방지)
  let a = V.mul(V.cross(Om, Rh), N * Vc);   // TPNG 가속도: a_TPN = N * Vc * (Ω × Rh)
  if (apn && ta) {
    const aT = V.sub(ta, V.mul(Rh, V.dot(ta, Rh))); // 시선에 수직인 표적 가속도 성분
    a = V.madd(a, aT, N / 2);
  }
  const vDir = V.norm(m.vel);
  return V.sub(a, V.mul(vDir, V.dot(a, vDir)));
}

// HOJ (Home-on-Jam, 각도 변화율 기반 순수 비례항법 Angle-Only Pure PN):
// 강력한 노이즈 재밍(EA-18G / 베리타스 / ALQ-131) 하에서 거리(R)·폐쇄속도(Vc)·표적가속도(aT)를 측정할 수 없을 때,
// 안테나 짐벌이 추적하는 전파 발신원 시선 단위벡터(uNow)의 프레임 간 각도 변화율(Ω_gimbal = uPrev × uNow / dt)과
// 미사일 자체 속도(V_m)만으로 순수 비례항법(a = N_hoj * Ω_gimbal × V_m)을 수행한다. (단, IEPWS는 HOJ조차 불가능하게 락온/유도를 완전 차단)
function guideHoj(m, tp, N, dt) {
  const uNow = V.norm(V.sub(tp, m.pos));
  const uPrev = m.hojPrevLos || uNow;
  m.hojPrevLos = uNow;
  const safeDt = Math.max(dt || (1 / 60), 1 / 240);
  const rawOm = V.mul(V.cross(uPrev, uNow), 1 / safeDt);
  // 짐벌 추적 필터 지연(Low-pass lag) 및 재밍 각도 노이즈(Angular Jitter) 반영
  const prevOm = m.hojOm || rawOm;
  const alpha = Math.min(1, safeDt * 7.5);
  const filtOm = V.add(V.mul(prevOm, 1 - alpha), V.mul(rawOm, alpha));
  m.hojOm = filtOm;
  const tNoise = (m.t || 0) * 13.7 + (m.id || 1) * 2.3;
  const jitter = [Math.sin(tNoise) * 0.032, Math.cos(tNoise * 1.13) * 0.032, Math.sin(tNoise * 0.79) * 0.032];
  const effOm = V.add(filtOm, jitter);
  const a = V.mul(V.cross(effOm, m.vel), (N || 3.4) * 0.88);
  const vDir = V.norm(m.vel);
  return V.sub(a, V.mul(vDir, V.dot(a, vDir)));
}

// 초저공 지면/해수면 멀티패스(Multipath) 레이더 반사 왜곡:
// 표적이 지면/해수면 위 초저공(AGL <= 35m)으로 비행할 때, 레이더 유도 미사일(ARH/SARH/SAM)의 전파가 수면/지면에 반사되어
// 거울상(Mirror Image) 간섭을 일으키므로 조준점이 실제 고도보다 14~26m 아래쪽(해수면/지면 아래)으로 끌려 내려간다.
function applyMultipathOffset(m, tp, T) {
  if (!tp || !T || !T.pos) return tp;
  const surfH = Math.max(0, terrainH(T.pos[0], T.pos[2]));
  const agl = T.pos[1] - surfH;
  if (agl > 35 || agl < -5) return tp;
  const k = clamp(1 - agl / 35, 0, 1); // 초저공일수록 1.0에 근접
  const phase = (m.t || 0) * 9.5 + (m.id || 0) * 1.9;
  const downBias = (15 + 11 * Math.sin(phase) * 0.5 + 6 * k) * k;
  const latGlint = Math.cos(phase * 1.3) * 14 * k;
  return [tp[0] + latGlint, tp[1] - downBias, tp[2] - latGlint * 0.7];
}
function reacquire(W, m, dir, maxAng) {
  const o = m.orig;
  const wantType = m.w.seek === 'IR' ? 'flare' : 'chaff';
  const ang = (x) => V.angle(V.sub(x.pos, m.pos), dir);
  if (o.alive && ang(o) < maxAng && hasLOS(m.pos, o.pos)) { m.tgt = o; return; }
  let best = null;
  for (const d of W.decoys) if (d.alive && d.type === wantType && ang(d) < maxAng * 1.6 && (!best || ang(d) < ang(best))) best = d;
  if (best) m.tgt = best; else m.lost = true;
}
function aesaSpotJamState(W, e) {
  const P = W && W.player;
  if (!P || !P.alive || !P.ac || !P.ac.aesaSpotJam || !e || !e.alive || e.side !== 1) return 'NONE';
  if (e.isAasPart || e.isSubPart || e.isXanxusPart || e.isChandelierPart || e.isStonehengePart) return 'NONE';
  const R = P.radar;
  if (!R || R.sensor !== 'RADAR' || R.mode === 'FAIL' || R.mode === 'OFF') return 'NONE';
  const tr = R.tracks && R.tracks[e.id];
  if (!isStt(P, e.id) || !tr || tr.age >= 3.0) return 'NONE';
  // 주 STT 표적 1기 집중 재밍 (선택된 R.tgt 우선, 미선택 시 첫 STT 표적)
  const sttList = R.sttSet || [];
  const primaryId = (R.tgt != null && sttList.includes(R.tgt)) ? R.tgt : sttList[0];
  if (e.id !== primaryId) return 'SECONDARY';
  const band = Array.isArray(P.ac.aesaSpotJamRange) ? P.ac.aesaSpotJamRange : [6000, 35000];
  const d = V.dist(P.pos, e.pos);
  if (d < band[0]) return 'BURN_THROUGH';
  if (d > band[1]) return 'OUT_OF_RANGE';
  return 'JAMMED';
}
function isAesaSpotJammed(W, e) {
  return aesaSpotJamState(W, e) === 'JAMMED';
}
function ownerTracks(own, tgt) {
  if (!own.alive || own.aesaJammed) return false;
  if (own.kind === 'player') { const tr = own.radar.tracks[tgt.id]; return !!tr && (tr.tws || isStt(own, tgt.id)) && tr.age < 1.6; }
  return own.rad && (own.rad.state === 'TWS' || own.rad.state === 'STT');
}
function ownerStt(own, tgt) {
  if (!own.alive || own.aesaJammed) return false;
  if (own.kind === 'player') return isStt(own, tgt.id);
  return own.rad && own.rad.state === 'STT';
}

// 내(플레이어/윙맨) 미사일이 적 폭격기·호위기에 주는 피해. 계열/표적별 일격 확률은 data.js MISSILE_DMG.
// 미션 5 보스 에이스(T.ace)는 일격사(c.kill)를 적용하지 않으며, 미사일(사이드와인더 등) 최소 3발을 명중시켜야 격추되도록 1발당 최대 체력의 35% 피해를 입힌다.
function missileDmgVsAir(m, T) {
  if (T.isXanxusPart) {
    // 육상전함의 복합장갑 사이드 스커트(sideSkirt)는 일반 공대공 미사일(AAM)로는 피해를 줄 수 없음 (폭탄/공대지/대함 미사일/레일건 필요)
    if (T.partType === 'sideSkirt') return 0;
    // 스커트를 제외한 모든 육상전함 부위(보조 무한궤도, 상부 무장, 로켓 스러스터, 원자로 코어)는 공대공 미사일로도 피해 가능!
    const isLightIr = m.w.seek === 'IR' && m.type !== 'r27et';
    return m.type === 'r37' ? 175 : isLightIr ? 95 : 125;
  }
  const isLightIr = m.w.seek === 'IR' && m.type !== 'r27et';
  if (T.isAasPart) return m.type === 'r37' ? 165 : isLightIr ? 85 : 115;
  if (T.isX40) return m.type === 'r37' ? 115 : isLightIr ? 75 : 95;
  if (T.ace) return (T.hpMax || T.hp) * 0.35;
  const dmgTable = (typeof isHardcoreApexDiff === 'function' && !isHardcoreApexDiff() && typeof MISSILE_DMG_STD !== 'undefined') ? MISSILE_DMG_STD : MISSILE_DMG;
  const fam = m.type === 'r37' ? 'r37' : isLightIr ? 'ir' : 'radar', c = dmgTable[fam][T.kind === 'bomber' ? 'bomber' : 'escort'];
  if (rnd() < c.kill) return T.hp;
  return (T.hpMax || T.hp) * (c.frac[0] + rnd() * (c.frac[1] - c.frac[0]));
}
function stepMissile(W, m, dt) {
  const w = m.w; m.t += dt; m.tick -= dt;
  const doTick = m.tick <= 0; if (doTick) m.tick += 0.1;
  let spd = V.len(m.vel); const dir = V.mul(m.vel, 1 / spd), p0 = m.pos.slice();
  let tp = null, tv = null, ta = ZERO; m.radiating = false;
  const dTarget = (x) => x.alive === false || (x.life && x.t >= x.life);
  if (!m.lost && m.orig && isIepwsRearBlocked(m.pos, m.orig)) {
    m.lost = true;
    m.radiating = false;
    if (m.owner && m.owner.kind === 'player' && !m._iepwsMsg) {
      m._iepwsMsg = true;
      call(W, 'JAMMED BY IEPWS — HEAD-ON ONLY!', '#55d8ff');
      msg(W, `${wpnDisplayName(m.owner, m.type)} 유도가 적 ADFX-02의 후방 IEPWS(ECM+DIRCM) 방어막에 차단되었습니다! 정면(헤드온)에서 공격하십시오!`, 3.0);
    } else if (m.orig && m.orig.kind === 'player' && !m._iepwsDefMsg) {
      m._iepwsDefMsg = true;
      call(W, 'IEPWS DEFLECTED MISSILE!', '#7dff8a');
    }
  }
  const pa = m.owner.kind === 'player' && w.seek === 'ARH';
  const sarhNow = () => w.seek === 'SARH' && (!w.twsLaunch || m.illum);   // AIM-7P는 종말 조명(m.illum) 전에는 SARH가 아니라 TWS 중간유도   // 플레이어 능동 레이더 미사일: 재포착(REACQ) 대상
  if (!m.lost) {
    if (w.seek === 'IR') {
      if (m.loal && !m.seekOn) {   // LOAL 데이터링크 구간: 시커 꺼짐(플레어 무관). 발사기가 STT를 유지하면 표적 위치를 갱신, 아니면 마지막 추정을 외삽. 표적 8km 이내에서 시커 활성.
        const o = m.orig, own = m.owner;
        if (doTick) { m.fresh = own.alive && o.alive && ((isStt(own, o.id) && hasLOS(own.pos, o.pos)) || (m.linkLoal && linkFresh(W, o))); if (m.fresh) m.est = { pos: o.pos.slice(), vel: o.vel.slice() }; }
        if (!m.fresh) m.est.pos = V.madd(m.est.pos, m.est.vel, dt);
        if (!o.alive) m.lost = true;
        else if (V.dist(m.pos, o.pos) <= (w.loalSeekerRange || LOAL.seekerRange)) { m.seekOn = true; m.tgt = o; }
        else { tp = m.est.pos; tv = m.est.vel; ta = ZERO; }
      } else if (dTarget(m.tgt)) reacquire(W, m, dir, 12 * D2R);
      if (!m.lost && !(m.loal && !m.seekOn)) {
        const T = m.tgt, rel = V.sub(T.pos, m.pos);
        const gimbalLim = (w.gimbal || w.fov || 42) * D2R;
        // 실제 표적 추적 유지 판정: 넓은 시커 짐벌 한계각(42°~48°)을 기준으로 판정하여 측면 리드 기동 시 유도가 끊기지 않음
        if ((m.t > 1.5 && V.angle(rel, dir) > gimbalLim) || (doTick && !hasLOS(m.pos, T.pos))) {
          m.lost = true;
        } else {
          const irccm = w.irccm || { type: 'IIR', flareMul: 1.0 };

          // [1] Tracking Suspension (AIM-9M): 플레어 급등 감지 시 시커를 일시 정지(Suspend)하고 직전 속도 벡터로 관성 외삽 비행
          if (irccm.type === 'SUSPEND') {
            if (m.irSuspendT > 0) {
              m.irSuspendT -= dt;
              m.est.pos = V.madd(m.est.pos, m.est.vel, dt);
              tp = m.est.pos; tv = m.est.vel; ta = ZERO;
              if (m.irSuspendT <= 0) {
                const relNow = V.sub(T.pos, m.pos);
                if (T.alive && V.angle(relNow, dir) <= gimbalLim && hasLOS(m.pos, T.pos)) {
                  m.tgt = T;
                  tp = T.pos; tv = T.vel; ta = T.acc || ZERO;
                } else {
                  m.lost = true;
                }
              }
            } else {
              if (doTick && T.kind) {
                for (const d of W.decoys) {
                  if (d.alive && d.type === 'flare' && d.t < 0.65 && V.dist(d.pos, T.pos) < (irccm.triggerRange || 1450)) {
                    const dm = V.sub(d.pos, m.pos);
                    if (V.angle(dm, rel) < 18 * D2R) {
                      if (rnd() < (irccm.triggerProb || 0.86)) {
                        m.irSuspendT = irccm.suspendDur || 1.15;
                        m.est = { pos: T.pos.slice(), vel: T.vel.slice() };
                        if (m.owner && m.owner.kind === 'player' && !m._suspNotice) {
                          m._suspNotice = true;
                          msg(W, `${w.name} IRCCM 작동 (시커 추적 일시정지 — 관성 외삽 추적 중)`, 1.8);
                        }
                      } else if (rnd() < 0.25 * (irccm.flareMul || 0.45)) {
                        m.tgt = d;
                      }
                      break;
                    }
                  }
                }
              }
              if (!(m.irSuspendT > 0)) {
                tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO;
              }
            }
          }
          // [2] Gatewidth (R-73): 초반/원거리에는 게이트 시야각이 넓다가(±7.5°) 표적에 근접할수록 극단적으로 좁아짐(±1.4°)
          else if (irccm.type === 'GATEWIDTH') {
            if (doTick && T.kind) {
              const distToTgt = V.len(rel);
              const nearD = irccm.nearDist || 800, farD = irccm.farDist || 4500;
              const nearG = irccm.nearGateDeg || 1.4, farG = irccm.farGateDeg || 7.5;

              // 거리 비율(0: 초근접 ~ 1: 원거리) + 발사 직후 0.8초간은 초기 포착을 위해 넓은 게이트 유지
              const distFrac = clamp((distToTgt - nearD) / Math.max(1, farD - nearD), 0, 1);
              const timeFrac = clamp(1 - m.t / 0.8, 0, 1);
              const baseGateDeg = nearG + (farG - nearG) * Math.max(distFrac, timeFrac * 0.7);

              // 표적의 횡이동 각속도(LOS Rate)가 매우 크면 짐벌 추적 지연으로 게이트가 소폭 벌어짐
              const Vr = V.sub(T.vel, m.vel), R2 = Math.max(1, V.dot(rel, rel));
              const losRateDeg = (V.len(V.cross(rel, Vr)) / R2) * R2D;
              const effGateDeg = clamp(baseGateDeg + Math.max(0, losRateDeg - 14) * 0.10, nearG, irccm.maxGateDeg || 8.5);
              const gateRad = effGateDeg * D2R;

              for (const d of W.decoys) {
                if (d.alive && d.type === 'flare' && V.dist(d.pos, T.pos) < 1200) {
                  const dm = V.sub(d.pos, m.pos);
                  if (V.angle(dm, rel) <= gateRad) {
                    const ch = clamp((d.heat * (1 - d.t / d.life) / (T.heat || 1)) * 0.05 * (irccm.flareMul || 0.38), 0, 0.65);
                    if (rnd() < ch) { m.tgt = d; break; }
                  }
                }
              }
            }
            tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO;
          }
          // [3] IIR (AIM-9X / R-74 / MICA IR / MICA IR NG): 플레이어는 사전 락온(lockT) 면역 적용, 적기는 기본 flareMul/게이트만 적용
          else {
            const iir = isIirAim9(m);
            const fMul = (irccm && irccm.flareMul != null) ? irccm.flareMul : 1.0;
            const subGateDeg = (irccm && irccm.gateDeg) || 20;
            if (doTick && T.kind) {
              for (const d of W.decoys) {
                if (d.alive && d.type === 'flare' && V.dist(d.pos, T.pos) < 1500) {
                  const dm = V.sub(d.pos, m.pos);
                  if (V.angle(dm, dir) < gimbalLim) {
                    let ch = clamp(d.heat * (1 - d.t / d.life) / (T.heat || 1) * 0.05, 0, 0.7) * fMul * (V.angle(dm, rel) < subGateDeg * D2R ? 1 : 0.25);
                    if (iir) ch *= 1 - clamp(m.lockT / iirFullLockT(m), 0, 1);
                    if (rnd() < ch) { m.tgt = d; break; }
                  }
                }
              }
            }
            tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO;
          }
        }
      }
    } else {
      const own = m.owner, o = m.orig;
      if (!m.pit) {
        if (doTick) {
          const los = own.alive ? hasLOS(own.pos, o.pos) : true;
          if (own.alive && !los) m.blockT += 0.1; else m.blockT = Math.max(0, m.blockT - 0.1);
          const dlActive = (!!w.linkGuide || m.impreciseDl || (own.kind === 'player' && own.radar && own.radar.sensor !== 'RADAR')) && w.seek === 'ARH' && linkFresh(W, o);
          const ownTrk = los && ownerTracks(own, o) && m.blind <= 0;
          const fresh = ownTrk || dlActive;
          const isImprecise = m.impreciseDl || (!ownTrk && dlActive && !w.linkGuide) || (own.kind === 'player' && own.radar && own.radar.sensor === 'IRST');
          if (pa) {   // 중간유도 단절 판정(재포착 트리거)
            const tr = own.radar.tracks[o.id], sw = own.radar.mode === 'STT' && maxStt(own) === 1 && !isStt(own, o.id);
            m.cutNow = !dlActive && (!own.alive || !los || m.blind > 0 || sw || !tr || (!tr.tws && !isStt(own, o.id)) || tr.age > REACQ.staleT);
          }
          if (m.blind > 0) m.blind -= 0.1;
          m.fresh = fresh;
          if (w.manualTerminalStt && !m.lost) {
            // R-27ER: 플레이어가 원하는 시점/거리에서 직접 STT를 걸면(또는 발사 시점부터 STT이면) 즉시 종말 연속파(CW) 조명 활성화!
            const distNow = V.dist(m.pos, o.pos);
            if (los && ownerStt(own, o)) {
              if (!m.illum) {
                m.illum = true; m.lostT = 0;
                if (own.kind === 'player') {
                  call(W, `R-27ER CW ILLUMINATION (${(distNow / 1000).toFixed(1)}KM)`, '#7dff8a');
                  msg(W, `${wpnDisplayName(own, m.type)} 수동 STT 종말 조명 가동! (표적 거리 ${(distNow / 1000).toFixed(1)}km)`, 2.0);
                }
              }
            } else if (!m.illum) {
              if (distNow <= (w.sttWarnDist || 5500) && !m._sttPrompted && own.kind === 'player') {
                m._sttPrompted = true;
                call(W, 'R-27ER TERMINAL — PRESS [R] FOR STT!', '#ffd24a');
                msg(W, `${wpnDisplayName(own, m.type)} 표적 ${(distNow / 1000).toFixed(1)}km 접근! 명중시키려면 지금 [R키]를 눌러 STT 조명을 거십시오!`, 3.0);
              }
              if (distNow <= 750) {
                // 표적 750m 이내까지 수동 STT 조명을 걸어주지 않으면 반능동 시커가 반사파를 받지 못해 유도 상실(빗나감)
                m.lost = true;
                if (own.kind === 'player') msg(W, `${wpnDisplayName(own, m.type)} 미조명 빗나감 (종말 단계 전 수동 STT 전환 필요!)`, 2.5);
              }
            }
          } else if (w.terminalStt && !m.illum && !m.lost && V.dist(m.pos, o.pos) <= w.terminalStt) {   // AIM-7P 자동 종말 조명: 레이더가 표적에 자동으로 STT를 건다
            const Rr = own.radar, trk = Rr && Rr.tracks[o.id], inStt = own.alive && own.kind === 'player' && isStt(own, o.id);
            const can = own.alive && own.kind === 'player' && !own.ac.noRadar && trk && trk.age < 2 && !isStealthBlocked(own, o) && los && V.angle(V.sub(o.pos, own.pos), own.f) < 60 * D2R && (inStt || Rr.sttSet.length < maxStt(own));
            if (can) { if (!inStt) setStt(Rr, maxStt(own) > 1 ? Rr.sttSet.concat([o.id]) : [o.id]); m.illum = true; m.lostT = 0; if (own.kind === 'player') msg(W, wpnDisplayName(own, m.type) + ' 종말 조명 STT', 1.5); }
            else { m.lost = true; if (own.kind === 'player') msg(W, wpnDisplayName(own, m.type) + ' 종말 조명 실패 (STT 슬롯/시야/트랙)', 2); }
          }
          if (sarhNow()) {
            if (los && ownerStt(own, o)) m.lostT = 0; else m.lostT += 0.1;
            if (m.lostT > 0.8) m.lost = true;
          }
          if (m.blockT > 1.0 && !pa) m.lost = true; // 지형 차단: 재추적 불가 (플레이어 ARH는 자체 레이더 재포착으로 넘어간다)
          if (w.seek === 'ARH' && own.kind === 'player' && !pa && own.radar.mode === 'STT' && maxStt(own) === 1 && !isStt(own, o.id)) m.lost = true; // STT가 다른 표적에 걸리면 데이터링크 상실
          if (own.alive && fresh && !m.lost && !dlActive) {
            const rr = rangeRate(own.pos, own.vel, o.pos, o.vel);
            m.zeroT = Math.abs(rr) < 5 ? m.zeroT + 0.1 : 0;
            const sigNotch = !!(o && o.sig && o.sig.active && o.sig.dopplerNotch);
            if (rnd() < notchProb(rr) * NOTCH.probMul * (w.brk || 1) || m.zeroT >= NOTCH.holdT) {
              if (sarhNow()) m.lost = true; else { m.blind = 3; m.zeroT = 0; }
            } else if (sigNotch && rnd() < 0.36 * (w.brk || 1)) {
              // 방어 빔 노치/테일슬라이드 시그니처 기동 중 도플러 필터 교란 (IRST·IR 미사일 무관)
              if (sarhNow()) m.lost = true; else { m.blind = Math.max(m.blind, 1.4); m.zeroT = 0; }
            }
          }
          if (fresh && !m.lost) {
            if (isImprecise) {
              // DL(레이더 OFF) 또는 IRST(거리 미상) 중간유도: 위치/속도에 오차가 섞여 정밀 레이더 유도보다 부정확함
              const nr = (typeof IRST_SPEC !== 'undefined' ? IRST_SPEC.dlNoise : 280);
              m.est = {
                pos: [o.pos[0] + rsym(nr), o.pos[1] + rsym(nr * 0.6), o.pos[2] + rsym(nr)],
                vel: [o.vel[0] + rsym(35), o.vel[1] + rsym(20), o.vel[2] + rsym(35)],
              };
            } else {
              m.est = { pos: o.pos.slice(), vel: o.vel.slice() };
            }
          }
        }
        if (!m.fresh) m.est.pos = V.madd(m.est.pos, m.est.vel, dt);
        if (pa && !m.lost) {
          const want = m.cutNow || m.hold;
          if (w.insFlyout) {
            // MICA EM NG: 중간유도가 끊겨도 추진을 유지한 채 관성항법(INS)으로 예상 위치(m.est.pos)까지 비행, 예상 지점 8km(insPitRange) 이전에서 자체 AESA 레이더 시커 액티브!
            if (want && !m.insMode && !m.pit) {
              m.insMode = true;
              msg(W, wpnDisplayName(m.owner, m.type) + ' 중간유도 단절 - INS 관성항법 예상 위치 비행', 2.5);
            } else if (!want && m.insMode) {
              m.insMode = false;
            }
            const pitDist = w.insPitRange || w.pit || 8000;
            if (!m.pit && V.dist(m.pos, m.est.pos) <= pitDist) {
              m.pit = true; m.insMode = false; m.reacq = false; m.hold = false;
              const o = m.orig, ro = V.sub(o.pos, m.pos);
              if (o.alive && V.len(ro) <= pitDist * 1.35 && V.angle(ro, dir) <= (w.gimbal || w.fov) * D2R && hasLOS(m.pos, o.pos)) {
                m.tgt = o; m.est = { pos: o.pos.slice(), vel: o.vel.slice() };
                if (m.owner.kind === 'player') call(W, 'PITBULL (INS ACTIVE)', '#ff5');
              } else {
                if (m.owner.kind === 'player') call(W, 'PITBULL (INS SEARCH)', '#fa5');
              }
            }
          } else {
            // 일반 ARH 재포착: 단절되면 즉시 자체 레이더 가동(추진 중단), 실표적이 PITBULL 거리 + 시야각 안일 때만 락온
            if (want && !m.reacq) { m.reacq = true; m.reacqT = 0; msg(W, wpnDisplayName(m.owner, m.type) + ' 중간유도 단절 - 자체 탐색', 2); }
            else if (!want && m.reacq) m.reacq = false;
            if (m.reacq && doTick) {
              m.reacqT += 0.1;
              const o = m.orig, ro = V.sub(o.pos, m.pos);
              if (m.reacqT > REACQ.maxT) m.lost = true;
              else if (o.alive && V.len(ro) <= w.pit && V.angle(ro, dir) <= (w.gimbal || w.fov) * D2R && hasLOS(m.pos, o.pos)) {
                m.pit = true; m.reacq = false; m.hold = false; m.tgt = o; m.est = { pos: o.pos.slice(), vel: o.vel.slice() }; call(W, 'PITBULL (RELOCK)', '#ff5');
              }
            }
          }
        }
        if (w.seek === 'ARH' && !m.reacq && !m.pit && V.dist(m.pos, m.est.pos) <= (w.insPitRange || w.pit)) { m.pit = true; m.insMode = false; if (m.owner.kind === 'player') call(W, 'PITBULL', '#ff5'); }
        if (!m.lost) {
          if (sarhNow()) { // 발사기 조명으로 실제 표적 위치 사용 + 채프 유혹
            m.radiating = true;
            if (dTarget(m.tgt)) reacquire(W, m, dir, 8 * D2R);
            if (!m.lost) { chaffSeduce(W, m, dir, doTick, w.fov); tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO; }
          } else {
            tp = m.est.pos; tv = m.est.vel;
            const lf = w.loft; let loftAlt = 0;
            if (lf && !m.reacq) {
              if (lf.bands) {   // AIM-120D: 발사 시점 표적 거리로 천장 고도를 한 번 정하고, 1단 추진(climbT) 동안 천장까지 상승
                if (m.loftAlt === undefined) { const d0 = V.dist(m.pos, m.est.pos); m.loftAlt = (lf.bands.find((b) => d0 <= b[0]) || lf.bands[lf.bands.length - 1])[1]; }
                if (m.t < lf.climbT && m.pos[1] < m.loftAlt) loftAlt = m.loftAlt;
              } else if (m.t < lf.t && V.dist(m.pos, m.est.pos) > lf.minRange) loftAlt = lf.alt;   // R-37M: loft.t 전까지, 가까워지면 해제
            }
            if (loftAlt > 0) {   // 표적 방향의 고고도 가상점으로 솟구쳤다가, 해제되면 실제 표적으로 유도
              const hx = m.est.pos[0] - m.pos[0], hz = m.est.pos[2] - m.pos[2], hl = Math.hypot(hx, hz) || 1;
              tp = [m.pos[0] + (hx / hl) * lf.lead, loftAlt, m.pos[2] + (hz / hl) * lf.lead]; tv = ZERO;
            }
          }
        }
      }
      if (m.pit && !m.lost) { // 능동 탐색기
        m.radiating = true;
        if (dTarget(m.tgt)) reacquire(W, m, dir, 8 * D2R);
        if (pa && !m.lost) {
          const o = m.orig;
          if (m.tgt === o) m.est = { pos: o.pos.slice(), vel: o.vel.slice() };   // 락온 중에는 추정을 실표적에 맞춰 둔다(탐색 전환 시 마지막 위치/속도)
          else {
            m.est.pos = V.madd(m.est.pos, m.est.vel, dt);
            // 채프에 속은 상태: 실표적이 채프와 분리되고 PITBULL 거리 + 시야각 안이면 확률적으로 재락
            const T0 = m.tgt, ro = V.sub(o.pos, m.pos);
            if (doTick && T0.type === 'chaff' && o.alive && (m.relocks || 0) < REACQ.maxRelock && V.len(ro) <= w.pit && V.angle(ro, dir) <= (w.gimbal || w.fov) * D2R
              && V.angle(ro, V.sub(T0.pos, m.pos)) >= REACQ.sepDeg * D2R && hasLOS(m.pos, o.pos) && rnd() < REACQ.relockP) {
              m.tgt = o; m.relocks = (m.relocks || 0) + 1; msg(W, wpnDisplayName(m.owner, m.type) + ' 재락온', 1.5);
            }
          }
        }
        if (!m.lost) {
          const T = m.tgt;
          if (V.angle(V.sub(T.pos, m.pos), dir) > (w.gimbal || w.fov) * D2R || (doTick && !hasLOS(m.pos, T.pos))) {
            if (pa && T !== m.orig && T.type === 'chaff' && m.orig.alive) { m.pit = false; m.reacq = true; m.hold = true; m.reacqT = 0; m.tgt = m.orig; }   // 채프에 끌려 시야 이탈: 자체 탐색으로 전환
            else m.lost = true;
          } else {
            chaffSeduce(W, m, dir, doTick, w.fov);
            // 재밍 여부 판정 (IEPWS는 위에서 이미 m.lost = true 처리되므로 여기서는 일반 ECM인 EA-18G/베리타스/ALQ-131만 HOJ 전환 대상)
            const isEnemyMsl = !(m.owner.kind === 'player' || m.owner.kind === 'wingman');
            const ecmJammed = (w.seek === 'ARH' || w.seek === 'SARH') && (
              (isEnemyMsl && inJamRange(W, m.pos)) ||
              (m.orig && m.orig.alive && m.orig.ac && m.orig.ac.alq131 && V.dist(m.pos, m.orig.pos) <= (typeof ALQ131 !== 'undefined' ? ALQ131.range : 15000)) ||
              (!isEnemyMsl && m.orig && m.orig.aesaJammed)
            );
            const distToTgtNow = V.dist(m.pos, m.tgt.pos);
            // 번스루(Burn-through, 2.2km) 바깥에서 재밍 전파를 받으면 HOJ(Home-on-Jam) 모드로 작동하며, 재밍 전파가 비콘 역할을 하므로 도플러 노칭으로 락이 풀리지 않는다
            m.hojMode = !!(ecmJammed && distToTgtNow > 2200 && !isIepwsActiveOn(m.orig));
            // PITBULL도 노칭 가능 (단, HOJ 모드에서는 재밍 전파 방위각을 직접 역추적하므로 노칭 면제)
            if (doTick && m.tgt.kind && !m.hojMode) {
              const rrp = V.dot(m.tgt.vel, V.norm(V.sub(m.tgt.pos, m.pos)));
              m.zeroP = Math.abs(rrp) < 5 ? (m.zeroP || 0) + 0.1 : 0;
              const sigNotchP = !!(m.tgt && m.tgt.sig && m.tgt.sig.active && m.tgt.sig.dopplerNotch);
              const notchP = notchProb(rrp) * NOTCH.probMul + (sigNotchP ? 0.24 : 0);
              if (rnd() < notchP || m.zeroP >= NOTCH.holdT) m.lost = true;
            }
            if (!m.lost) { tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO; }
          }
        }
      }
    }
  }
  // 기동: 평시에는 TPNG(참비례항법) + 초저공 멀티패스 반사 왜곡을 적용하고, 재밍 시에는 각도 변화율 기반 순수 비례항법(HOJ)으로 전환
  let a = ZERO; m.la = 0;
  if (tp) {
    const isRadarMsl = (w.seek === 'ARH' || w.seek === 'SARH');
    const isEnemyMsl = !(m.owner.kind === 'player' || m.owner.kind === 'wingman');
    const inEcm = isRadarMsl && (
      (isEnemyMsl && inJamRange(W, m.pos)) ||
      (m.orig && m.orig.alive && m.orig.ac && m.orig.ac.alq131 && V.dist(m.pos, m.orig.pos) <= (typeof ALQ131 !== 'undefined' ? ALQ131.range : 15000))
    );
    const dCurr = V.dist(m.pos, tp);
    const useHoj = isRadarMsl && inEcm && dCurr > 2200 && !isIepwsActiveOn(m.orig);
    m.hojMode = useHoj;

    const effTp = isRadarMsl ? applyMultipathOffset(m, tp, m.tgt || m.orig) : tp;
    if (useHoj) {
      // HOJ: 거리·폐쇄속도·표적가속도 없이 오직 시선 단위벡터 각도 변화율(LOS Rate)에만 비례하는 순수 비례항법(Angle-Only Pure PN)
      a = guideHoj(m, effTp, w.apnN || 4, dt);
    } else {
      // TPNG: 폐쇄속도(Vc)와 시선각 변화율(Ω), 시선 법선(Rh) 기반 참비례항법
      a = guide(m, effTp, tv, ta, w.apnN || 4, w.guid === 'APN');
      if (isRadarMsl && inJamRange(W, m.pos) && !isEnemyMsl) {
        a = V.mul(a, JAM.allyMul); // 아군 미사일은 EA-18G 전자전 지원 시 유도 이득 증폭
      }
    }
    if (m.orig && m.orig.kind === 'player' && m.orig.alive && m.orig.aoaLimActive) {
      // PW-Mk.I AOA 리미터 활성화: 나를 추적 중인 모든 미사일(IR/ARH/SARH)의 유도력을 절반(50%)으로 감쇄!
      a = V.mul(a, (typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.mslGuideMul) || 0.5);
    }
    if (m.orig && m.orig.isUav45 && m.orig.alive) {
      // UAV-45 말레볼제 / X-40 TLS UAV 초고기동 회피: 추적 미사일 유도 가속도 감쇄 + 스냅 회피 중 유도 완전 상실
      const uSpec = m.orig.uavSpec || (m.orig.isX40TlsUav && typeof X40_TLS_UAV_SPEC !== 'undefined' ? X40_TLS_UAV_SPEC : (typeof UAV45_SPEC !== 'undefined' ? UAV45_SPEC : null));
      a = V.mul(a, (uSpec && uSpec.mslGuideMul) || 0.28);
      if (m.orig.uavEvading && V.dist(m.pos, m.orig.pos) <= ((uSpec && uSpec.evadeBreakR) || 980)) {
        m.lost = true;
      }
    }
    if (w.seek === 'IR' && m.dircmT > 0) {   // Su-57 DIRCM: 레이저 조사 시간(0~1.5초)에 비례해 유도력(유도 가속도)이 100% -> 0%로 감소
      const maxDT = (typeof DIRCM !== 'undefined' ? DIRCM.maxT : 1.5);
      const dircmMul = clamp(1 - m.dircmT / maxDT, 0, 1);
      a = V.mul(a, dircmMul);
    }
    let turn = w.turn, gm = w.gmax; // AIM-9X의 TVC는 초기 선회율만 증대. 75G 상한은 전 구간 유지.
    if (w.boostT && m.t < w.boostT) { const k = 1 - m.t / w.boostT; turn += (w.turnL - w.turn) * k; }
    const amax = Math.min(turn * D2R * spd, gm * G0) * clamp(Math.sqrt(dens(m.pos[1]) / 1.225), 0.45, 1);
    if (w.boostT) { // 오프보어사이트 발사 직후: 시선각 오차가 크면 최대 선회율로 표적 방향으로 즉시 꺾음 (PN은 LOS rate 0이면 안 꺾이므로)
      const los = V.norm(V.sub(tp, m.pos)), h = V.angle(los, dir), wg = clamp((h - 6 * D2R) / (25 * D2R), 0, 1);
      if (wg > 0) { const perp = V.sub(los, V.mul(dir, V.dot(los, dir))), pl = V.len(perp); if (pl > 1e-6) a = V.add(V.mul(a, 1 - wg), V.mul(perp, (amax * wg) / pl)); }
    }
    const al = V.len(a); if (al > amax) a = V.mul(a, amax / al);
    m.la = Math.min(al, amax);
  }
  // 추진: 연소 중에는 평균추력/현재 질량, 코스트에는 1/2 ρv²CdA + 선회 유도손실.
  // 탄속 상한은 없다(WPN의 maxMach 필드는 삭제됨): 속도는 추력/항력(고도별 대기밀도)만으로 정해진다. Kh-59ME는 별도 경로(stepKh59Missile)라 상한 유지.
  const mm = missileMass(w, m.t), rhoM = dens(m.pos[1]), machM = spd / soundSpd(m.pos[1]);
  m.noThrust = !!(pa && m.reacq && !m.pit);   // 재포착 탐색 중에는 추진 중단(코스트)
  const thrustN = m.noThrust ? 0 : missileThrustN(w, m.t, m.pos[1]);
  const keDragMul = (m.keDragCutT && m.t < m.keDragCutT) ? 0.72 : 1.0;
  const dragN = 0.5 * rhoM * spd * spd * missileCd(w, machM) * missileArea(w) * keDragMul;
  const turnDragN = mm * w.turnLoss * m.la;
  spd += ((thrustN - dragN - turnDragN) / mm) * dt;
  spd = Math.max(spd, 0);
  m.vel = V.mul(V.norm(V.add(V.mul(dir, spd), V.mul(a, dt))), spd);
  if (m.lost) m.vel[1] -= G0 * dt;
  m.pos = V.madd(m.pos, m.vel, dt);
  if (((m.t * 20) | 0) !== (((m.t - dt) * 20) | 0)) { m.trail.push(m.pos.slice()); if (m.trail.length > 50) m.trail.shift(); }

  // 직격/근접신관: 상대운동 선분 최근접점
  const pool = m.owner.side === 0 ? [...W.bombers, ...W.escorts] : [W.player, ...(W.wingmen || []).filter((w) => w.alive && (w.isUav45 || w.isSquadAlly)), ...(W.patrols || []).filter((p) => p.alive), ...(W.mission === 8 && W.carrier && W.carrier.alive ? [W.carrier] : [])];
  for (const A of pool) {
    if (!A.alive) continue;
    const d0 = V.sub(V.madd(A.pos, A.vel, -dt), p0), vr = V.sub(A.vel, m.vel);
    const sc = segClosest(d0, vr, dt);
    const R = A.radius + (m.owner.kind === 'player' ? 8 : 0);
    if (sc.dist < R) {
      m.alive = false; W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
      const dmg = m.owner.side === 0 ? missileDmgVsAir(m, A) : (A === W.carrier ? 240 : MISSILE_DMG_VS_PLAYER[0] + rnd() * (MISSILE_DMG_VS_PLAYER[1] - MISSILE_DMG_VS_PLAYER[0]));
      const hitSrc = wpnDisplayName(m.owner, m.type) + (w.seek === 'IR' ? ' (IR)' : w.seek === 'SARH' ? ' (SARH, 발사기 STT 유지)' : ' (ARH)');
      if (A.kind === 'player' && m.owner) {
        W.lastHitMeta = {
          kind: 'MISSILE', mslId: m.id, wpnName: wpnDisplayName(m.owner, m.type), seek: w.seek,
          ownerId: m.owner.id, ownerName: m.owner.callsign || (ENEMY_TYPES[m.owner.code] && ENEMY_TYPES[m.owner.code].name) || m.owner.name || ('적기 "' + (m.owner.code || 'FTR') + '"'),
          ownerPos: m.owner.pos ? m.owner.pos.slice() : null, ownerVel: m.owner.vel ? m.owner.vel.slice() : null,
          mslPos: p0.slice(), mslVel: m.vel.slice()
        };
      }
      if (A.isXanxusPart && A.partType === 'sideSkirt') {
        if (m.owner.kind === 'player') {
          call(W, `SKIRT ARMOR DEFLECTED — USE BOMBS / AGM!`, '#aaa');
          msg(W, `[복합장갑 도탄] ${A.callsign}는 공대공 미사일이 통하지 않습니다! 폭탄이나 공대지 미사일(AGM/Kh/SDB)로 타격하십시오!`, 2.8);
        }
        return;
      }
      if (m.owner.kind === 'wingman') wingHurt(W, A, dmg, hitSrc, m.owner, p0, m.vel);
      else {
        const pl = m.owner.kind === 'player';
        if (A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, m.vel).ok) {
          hurt(W, A, dmg, hitSrc, pl ? { by: 'player', type: m.type } : null, p0, m.vel);
          return;
        }
        if (pl) recordPlayerDmg(A, m.type, dmg);
        hurt(W, A, dmg, hitSrc, pl ? { by: 'player', type: m.type } : null, p0, m.vel);
      }
      if (m.owner.kind === 'player') { // 명중 피드백
        if (W.stats && W.stats.hits) W.stats.hits.aam++;
        W.hitSeq++; W.hitInfo = { t: W.t, kill: !A.alive };
        if (A.alive) msg(W, 'HIT - ' + (A.ace ? A.callsign : A.kind === 'bomber' ? '폭격기' : '호위기') + ' 잔여 ' + Math.max(0, Math.round((A.hp / A.hpMax) * 100)) + '%', 3);
        if (A.ace && A.alive && typeof triggerScenarioEvent === 'function') {
          A.aceMslHits = (A.aceMslHits || 0) + 1;
          if (A.aceMslHits === 1) triggerScenarioEvent(W, 'aceHit_' + A.ace, true);
          else if (A.aceMslHits >= 2) triggerScenarioEvent(W, 'aceLow_' + A.ace, true);
        }
      }
      return;
    }
  }
  const missMsg = (why) => { if (m.owner.kind === 'player') msg(W, wpnDisplayName(m.owner, m.type) + ' ' + why + ' (MISS)', 2.5); };
  if (m.pos[1] < terrainH(m.pos[0], m.pos[2])) { m.alive = false; W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 }); missMsg('지면 충돌'); return; }
  if (m.t > w.life || (m.t > w.burn && spd < w.minMach * soundSpd(m.pos[1]))) { m.alive = false; missMsg(m.lost ? '유도 상실 후 소실' : '에너지 소진'); return; }
  if (m.lost && !m.lostMsg && m.owner.kind === 'player') { m.lostMsg = 1; msg(W, wpnDisplayName(m.owner, m.type) + ' 유도 상실', 2); }
}
// 시야각(fov) 밖의 채프는 애초에 시커에 보이지 않으므로 무시한다 - 실표적 방향과 무관하게 아무 채프나 주워듣던 문제 해결.
// fov는 호출자가 명시로 넘긴다(m.w가 없는 호출자도 있음 - 예: SAM 미사일은 자기 객체에 w를 들고 있지 않고 지역변수로만 WPN.sam을 쓴다).
function chaffSeduce(W, m, dir, doTick, fov) {
  if (!doTick || !m.tgt.kind) return;
  const fd = fov == null ? 40 : fov;
  const T = m.tgt, rel = V.sub(T.pos, m.pos), rr = rangeRate(m.pos, m.vel, T.pos, T.vel);
  const jamMul = inJamRange(W, m.pos) ? ((m.owner && (m.owner.kind === 'player' || m.owner.kind === 'wingman')) ? JAM.allyChaffMul : JAM.enemyChaffMul) : 1;   // EA-18G 재밍: 아군은 채프에 덜 속고, 적은 더 잘 속는다
  for (const d of W.decoys) if (d.alive && d.type === 'chaff' && V.dist(d.pos, T.pos) < 800 && V.angle(V.sub(d.pos, m.pos), dir) < fd * D2R) {
    if (V.angle(V.sub(d.pos, m.pos), rel) < 10 * D2R && rnd() < (0.02 + (Math.abs(rr) < 60 ? 0.12 : 0)) * (T.kind === 'player' ? CHAFF.player : CHAFF.enemy) * ((m.w && m.w.chaffMul) || 1) * jamMul) { m.tgt = d; return; }
  }
}
// ---------- EA-18G 재밍 포드 (J키, 토글형 기체 마스터리) ----------
// 반경 JAM.range(50km) 안에서 레이더 유도 미사일(ARH/SARH)의 유도 가속을 적은 JAM.enemyMul(0.3)로 깎고 아군은 JAM.allyMul(1.5)로 늘리며,
// 채프에 낚일 확률도 아군은 줄이고(allyChaffMul) 적은 늘린다(enemyChaffMul). 범위는 "미사일의 현재 위치"를 기준으로 판정한다(단순화).
// CM_BUNDLE과 같은 슬롯 방식: 포드 JAM.charges(3)개, 슬롯당 재장전 JAM.cooldown(60s), 1회 작동 시 JAM.duration(45s) 지속.
function inJamRange(W, pos) {
  if (W.player && W.player.alive && W.player.jamT > 0 && V.dist(pos, W.player.pos) <= JAM.range) return true;
  if (W.wingmen && W.wingmen.length) {
    for (const w of W.wingmen) {
      if (w.alive && w.hasJamAura && V.dist(pos, w.pos) <= JAM.range) return true;
    }
  }
  return false;
}
function toggleJam(W) {
  const P = W.player; if (!P.alive || !P.ac.hasJammer) { if (P.alive) msg(W, '재밍 포드 없음', 1.5); return; }
  if (P.jamT > 0) { msg(W, '재밍 포드 이미 작동 중 (' + P.jamT.toFixed(0) + 's)', 1.2); return; }
  if (!P.jamReady) P.jamReady = Array(JAM.charges).fill(0);
  const k = P.jamReady.findIndex((r) => W.t >= r);
  if (k < 0) { msg(W, '재밍 포드 재충전 중 (' + (Math.min(...P.jamReady) - W.t).toFixed(0) + 's)', 1.5); return; }
  P.jamReady[k] = W.t + JAM.cooldown; P.jamT = JAM.duration;
  call(W, 'JAMMING ACTIVE', '#8f8'); msg(W, '재밍 포드 작동 - ' + JAM.duration + 's간 반경 ' + (JAM.range / 1000) + 'km 교란', 3);
}

function stepBullet(W, b, dt) {
  b.t += dt; const p0 = b.pos.slice();
  b.vel[1] -= G0 * dt; b.pos = V.madd(b.pos, b.vel, dt);
  // 적 CIWS 탄막(b.isCiws === true)만 비행 중인 미사일(AGM/하푼/Kh-35/Kh-31P/Kh-69/Kh-59/Kh-29)을 요격 가능!
  // 일반 대공포(AAG)는 미사일을 요격하지 못하며, CIWS도 폭탄류(자유낙하 폭탄, SDB, JDAM, KAB-500)는 요격하지 못한다.
  if (b.side === 1 && b.isCiws) {
    const interceptPool = [...(W.ashms || []), ...(W.kh31ps || []), ...(W.kh69s || []), ...(W.agms || []), ...(W.kh59s || []), ...(W.kh29s || [])];
    for (const m of interceptPool) {
      if (!m.alive) continue;
      const d0 = V.sub(V.madd(m.pos, m.vel, -dt), p0), sc = segClosest(d0, V.sub(m.vel, b.vel), dt);
      if (sc.dist < (m.hitRadius || 2.5) + 2.0) {
        b.alive = false;
        m.hp = (m.hp == null ? 105 : m.hp) - b.dmg;
        if (m.hp <= 0) {
          m.alive = false;
          if (W.stats && W.stats.interceptedByEnemy) {
            if (m.type === 'kh31p' || m.type === 'kh69' || m.type === 'sdb') W.stats.interceptedByEnemy.agm++;
            else W.stats.interceptedByEnemy.ashm++;
          }
          W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
          msg(W, `${m.name} 미사일이 적 CIWS 탄막에 요격당했습니다!`, 2.5);
        }
        return;
      }
    }
  }
  const applyHeiSplash = (hitPos, directTarget) => {
    if (!b.splashR || b.side !== 0) return;
    const is105 = b.isAc130Shell === '105mm';
    const is40 = b.isAc130Shell === '40mm';
    W.fx.push({ type: 'boom', pos: hitPos.slice(), t: is105 ? 0.15 : is40 ? 0.75 : 1.35, big: is105 });
    const sPool = [
      ...W.bombers, ...W.escorts, ...W.ground,
      ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
      ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
      ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
      ...W.allies
    ];
    let bestAffTag = '';
    for (const T of sPool) {
      if (!T.alive || T === directTarget) continue;
      const d = V.dist(T.pos, hitPos);
      if (d <= b.splashR + (T.radius || 0)) {
        const k = clamp(d / b.splashR, 0, 1);
        let sDmg = b.splashDmg * (1 - 0.5 * k);
        if (is105 && typeof calc105mmArmorAffinity === 'function') {
          const aff = calc105mmArmorAffinity(T, b.shellMode || 'HE');
          sDmg *= aff.mul;
          if (aff.tag && !bestAffTag) bestAffTag = aff.tag;
        }
        if (T.isAasPart && T.hitDirRule && !checkAasWeaponDir(W, T, hitPos, b.vel).ok) continue;
        recordPlayerDmg(T, 'gun', sDmg);
        hurt(W, T, sDmg, b.src || 'GAU-8/A 30mm 고폭소이탄(HEI 광역)', { by: 'player', type: 'gun' }, hitPos, b.vel);
        if (!T.friendly) W.gunHitT = W.t;
      }
    }
    if (is105 && bestAffTag && !directTarget) {
      call(W, `105MM [${b.shellMode || 'HE'}] — ${bestAffTag}`, (b.shellMode === 'HEAT') ? '#55ffff' : '#ff9a3c');
    }
  };

  const pool = b.side === 0
    ? [
        ...W.bombers, ...W.escorts, ...W.ground,
        ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
        ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
        ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
        ...W.allies
      ]
    : [W.player, ...(W.wingmen || []).filter((w) => w.alive && (w.isUav45 || w.isSquadAlly)), ...(W.patrols || []).filter((p) => p.alive), ...(W.mission === 8 && W.carrier && W.carrier.alive ? [W.carrier] : [])];
  for (const A of pool) {
    if (!A.alive) continue;
    const d0 = V.sub(V.madd(A.pos, A.vel || ZERO, -dt), p0), sc = segClosest(d0, V.sub(A.vel || ZERO, b.vel), dt);
    const hitTol = (b.isAc130Shell === '105mm') ? 4.5 : (b.isAc130Shell === '40mm') ? 2.8 : 1.5;
    if (sc.dist < (A.radius || 6) + hitTol) {
      b.alive = false;
      if (b.wing) { wingHurt(W, A, b.dmg, '기총 (윙맨)', b.wing, p0, b.vel); return; }
      const shooterName = b.ownerName || (b.owner && typeof enemyDisplayName === 'function' ? enemyDisplayName(b.owner) : null);
      const hitLabel = b.side === 0
        ? (b.src || (b.isDu ? 'GAU-8/A 30mm 열화우라늄탄(DU)' : b.splashR ? 'GAU-8/A 30mm 고폭소이탄(HEI)' : '기총'))
        : (b.src || (shooterName ? `${shooterName} 기총` : '기총 (적)'));
      let effDirectDmg = b.dmg;
      if (b.side === 0 && b.isAc130Shell === '105mm' && typeof calc105mmArmorAffinity === 'function') {
        const aff = calc105mmArmorAffinity(A, b.shellMode || 'HE');
        effDirectDmg *= aff.mul;
        if (aff.tag) {
          call(W, `105MM [${b.shellMode || 'HE'}] — ${aff.tag}`, aff.mul > 1 ? '#7dff8a' : '#ffaa44');
        }
      }
      if (b.side === 0 && A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, b.vel).ok) {
        hurt(W, A, effDirectDmg, hitLabel, { by: 'player', type: 'gun' }, p0, b.vel);
        return;
      }
      if (A.kind === 'player' && b.side === 1) {
        W.lastHitMeta = {
          kind: b.isCiws ? 'CIWS' : b.isPulseLaser ? 'PLSL' : 'GUN',
          wpnName: hitLabel,
          seek: 'GUN',
          ownerId: b.ownerId || (b.owner && b.owner.id) || null,
          ownerName: shooterName || hitLabel,
          ownerPos: (b.owner && b.owner.pos) ? b.owner.pos.slice() : p0.slice(),
          ownerVel: (b.owner && b.owner.vel) ? b.owner.vel.slice() : b.vel.slice(),
          mslPos: p0.slice(),
          mslVel: b.vel.slice(),
        };
      }
      const finalLabel = (b.side === 0 && b.isRearTurret) ? (b.src || 'GSh-23 후방 방어 터렛') : hitLabel;
      const credType = (b.side === 0 && b.isRearTurret) ? 'rear_turret' : 'gun';
      if (b.side === 0) {
        recordPlayerDmg(A, 'gun', effDirectDmg);
        if (b.isRearTurret && W.player && W.player.turret) W.player.turret.shotsHit = (W.player.turret.shotsHit || 0) + 1;
      }
      hurt(W, A, effDirectDmg, finalLabel, b.side === 0 ? { by: 'player', type: credType, mode: b.turretMode || null } : null, p0, b.vel);
      if (b.side === 0) {
        W.gunHitT = W.t;
        if (b.splashR > 0) applyHeiSplash(V.madd(p0, b.vel, sc.t), A);
      }
      return;
    }
  }
  const gh = terrainH(b.pos[0], b.pos[2]);
  if (b.pos[1] < gh) {
    b.alive = false;
    if (b.splashR > 0 && b.side === 0) {
      const h0 = Math.max(0, p0[1] - terrainH(p0[0], p0[2])), h1 = b.pos[1] - gh;
      const f = h0 > h1 ? clamp(h0 / (h0 - h1), 0, 1) : 1;
      const hitPos = V.madd(p0, V.sub(b.pos, p0), f);
      applyHeiSplash(hitPos, null);
    }
    return;
  }
  if (b.t > (b.life || 2.5)) b.alive = false;
}
function stepDecoy(d, dt) {
  d.t += dt;
  if (d.type === 'chaff') d.vel = V.mul(d.vel, Math.exp(-1.2 * dt)); else { d.vel = V.mul(d.vel, Math.exp(-0.25 * dt)); d.vel[1] -= 3 * dt; }
  d.pos = V.madd(d.pos, d.vel, dt);
  if (d.t >= d.life) d.alive = false;
}

// ---------- 플레이어 레이더 / RWR ----------
const RCS_RANGE = { bomber: 120000, escort: 100000 };   // 레이더 탐지: 폭격기 100->120km (R-37M 발사 한도 120km에 맞춤), 호위기/적 전투기 75->100km (미션 3 AIM-120D 장거리 교전용)
function stepRadar(W, P, dt) {
  const R = P.radar;
  if (P.ac.noRadar) { R.mode = 'NONE'; R.tgt = null; return; }
  if (!R.sensor) R.sensor = 'RADAR';
  const rSys = (P.subsys && P.subsys.radome) ? P.subsys.radome : null;
  if (rSys && rSys.dead && R.sensor === 'RADAR') {
    if (P.ac.hasIrst) {
      R.sensor = 'IRST';
      setStt(R, []);
      msg(W, '레이돔 완파로 레이더가 고장나 IRST 광학 모드로 자동 전환되었습니다', 3);
    } else {
      R.mode = 'FAIL'; R.tracks = {}; R.sttSet = []; R.tgt = null;
      return;
    }
  }
  if (R.sensor === 'OFF') {
    R.mode = 'OFF'; R.tracks = {}; R.sttSet = [];
    return;
  }
  R.timer -= dt; if (R.timer > 0) return; R.timer += 0.1;
  if (!R.sttSet) R.sttSet = [];
  if (R.mode === 'STT' && !R.sttSet.length && R.tgt != null) R.sttSet = [R.tgt];
  const isIrst = R.sensor === 'IRST';
  const sttN = R.sttSet.length, per = P.ac.sttPeriphery || 0;
  const twsN = Object.values(R.tracks).filter((t) => t.tws && t.e.alive).length, twsPen = (P.hasIepws && typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.equipTwsPenalty != null) ? Math.max(P.ac.twsPenalty || 0.3, IEPWS_SPEC.equipTwsPenalty) : (P.ac.twsPenalty != null ? P.ac.twsPenalty : 1);
  for (const e of [...W.bombers, ...W.escorts]) {
    let tr = R.tracks[e.id];
    if (!tr) tr = R.tracks[e.id] = { e, age: 99, pos: e.pos.slice(), vel: e.vel.slice(), nt: 0, blockT: 0, zeroT: 0, noRange: isIrst };
    if (!e.alive) { delete R.tracks[e.id]; R.sttSet = R.sttSet.filter((id) => id !== e.id); if (R.tgt === e.id) { R.tgt = null; if (!R.sttSet.length) R.mode = 'TWS'; } continue; }
    tr.age += 0.1; tr.nt -= 0.1; tr.blockT = Math.max(0, tr.blockT - 0.1); if (tr.age > 8) tr.tws = false;
    const isS = R.sttSet.includes(e.id);
    if (sttN > 0 && !isS && !per) continue;
    if (!isS && tr.nt > 0) continue;
    const iv = isS ? 0 : sttN > 0 ? per : tr.tws ? 0.9 + 0.35 * Math.max(0, twsN - 1) * twsPen : 2.4; tr.nt = iv;
    const rel = V.sub(e.pos, P.pos), d = V.len(rel);
    let det = false;
    if (isIrst) {
      // IRST 모드: 스텔스를 무시하고 적의 추력(AB/Dry) 및 방향에 따라 탐지 (노칭 무관, 거리 확인 불가, 시야각 IRST_SPEC.fovDeg 적용)
      const maxIrD = irstDetectRange(P, e);
      const irFov = ((typeof IRST_SPEC !== 'undefined' && IRST_SPEC.fovDeg) || 40) * D2R;
      det = d <= maxIrD && V.angle(rel, P.f) < irFov && hasLOS(P.pos, e.pos);
    } else {
      const rSev = (P.subsys && P.subsys.radome) ? P.subsys.radome.sev : 0;
      const radomeRangeMul = 1 - 0.58 * rSev;
      const rcsMul = ((P.ac && P.ac.counterStealth) ? P.ac.counterStealth.normalMul : 1) * radomeRangeMul * ((P.hasIepws && typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.equipRcsMul != null) ? IEPWS_SPEC.equipRcsMul : 1.0);
      det = d < RCS_RANGE[e.kind] * rcsMul && V.angle(rel, P.f) < 60 * D2R && tr.blockT <= 0 && hasLOS(P.pos, e.pos);
      if (det && d > 6000) {
        const rr = rangeRate(P.pos, P.vel, e.pos, e.vel);
        tr.zeroT = Math.abs(rr) < 5 ? tr.zeroT + (isS ? 0.1 : iv + 0.1) : 0;
        if (rnd() < notchProb(rr) * NOTCH.probMul * (isS ? 1 : (iv + 0.1) * 10) || tr.zeroT >= NOTCH.holdT) { det = false; tr.blockT = 2.5; tr.zeroT = 0; }
      }
      // 크보추어의 벨(Kvochur's Bell) 정점 테일슬라이드: 대지/상대 속도가 0에 근접해 도플러 레이더 필터에 걸려 일시적 락온 교란 (IRST 및 IR 미사일은 무관!)
      if (e.sig && e.sig.active && e.sig.dopplerNotch) {
        det = false;
        tr.blockT = Math.max(tr.blockT || 0, 0.55);
        tr.tws = false;
        if (R.sttSet.includes(e.id)) {
          R.sttSet = R.sttSet.filter((x) => x !== e.id);
        }
      }
    }
    if (det) { tr.pos = e.pos.slice(); tr.vel = e.vel.slice(); tr.age = 0; tr.noRange = isIrst; }
    // ADFX-02 IEPWS 후방·측면 락온 완전 봉인: 보스 후방/측면에 위치하면 TWS/STT 락이 즉시 풀림
    if (isIepwsRearBlocked(P.pos, e)) {
      tr.tws = false;
      tr.iepwsLockProg = 0;
      if (R.sttSet.includes(e.id)) { R.sttSet = R.sttSet.filter((x) => x !== e.id); msg(W, 'STT LOST (적 후방 IEPWS 재밍 영역 진입)', 2); }
    }
    // 스텔스기 거리 제한: 레이더 모드에서 무장창이 닫혀 있고 STT가 아니라면 TWS 락 해제 (STT는 2초 노출 중 걸었으면 유지!)
    if (!isIrst && isStealthBlocked(P, e, isS)) {
      tr.tws = false;
      if (R.sttSet.includes(e.id)) { R.sttSet = R.sttSet.filter((x) => x !== e.id); msg(W, 'STT LOST (스텔스 거리 이탈)', 2); }
    }
  }
  for (const id of R.sttSet.slice()) { const tr = R.tracks[id]; if (!tr || tr.age > 3) { R.sttSet = R.sttSet.filter((x) => x !== id); msg(W, 'STT LOST', 2); } }
  R.mode = R.sttSet.length ? 'STT' : Object.values(R.tracks).some((t) => t.tws && t.e.alive) ? 'TWS' : 'RWS';

  // F-16V AESA 스팟 재밍(aesaSpotJam): 주 STT 표적 1기(6~35km, 6km 미만 번스루)의 레이더를 먹통(NONE)으로 만들고 유도 중인 비능동 레이더 미사일 차단!
  for (const e of [...W.bombers, ...W.escorts]) {
    if (!e || !e.alive) continue;
    const jammed = isAesaSpotJammed(W, e);
    e.aesaJammed = jammed;
    if (jammed) {
      e.aesaJamCred = true; // 아군 윙맨이 격추하더라도 플레이어의 전자전 어시스트 전과로 인정
      if (e.rad && e.rad.state !== 'NONE') {
        e.rad.state = 'NONE'; e.rad.t = 0; e.rad.lost = 99;
      }
      for (const m of (W.missiles || [])) {
        if (m.alive && !m.lost && m.owner === e && (m.w.seek === 'ARH' || m.w.seek === 'SARH') && !m.pit) {
          m.fresh = false;
          if (m.w.seek === 'SARH') m.lost = true;
        }
      }
    }
  }
}
// 레이더 STT로 추적 중인 표적이 있으면 그 엔티티를 돌려준다(없으면 null). SEAM 슬레이빙 판단에 사용.
function sttLockedTarget(P) {
  if (P.ac.noRadar) return null; // 레이더가 없는 기체는 STT 자체가 불가능 -> SEAM 슬레이빙도 불가
  const R = P.radar, ids = R.sttSet && R.sttSet.length ? R.sttSet : (R.mode === 'STT' && R.tgt != null ? [R.tgt] : []);   // 다중 STT면 선택 표적(없으면 첫 STT 표적)으로 슬레이빙
  const id = ids.includes(R.tgt) ? R.tgt : ids[0], tr = id != null ? R.tracks[id] : null;
  return tr && tr.e.alive ? tr.e : null;
}
// ---------- 윙맨-플레이어 데이터링크 (LINK) ----------
// W.link[id] = { e, pos, vel, t, by }: 윙맨 레이더가 찾은 적. 내 자체 레이더에 안 잡혀도(후방/측방/차폐) 화면에 올라온다.
function stepLink(W, dt) {
  if (!W.link) W.link = {};
  W.linkT = (W.linkT || 0) - dt;
  if (W.linkT <= 0) {
    W.linkT += LINK.period;
    for (const w of W.wingmen || []) {
      if (!w.alive || w.gs) continue;
      for (const e of [...W.bombers, ...W.escorts]) {
        if (!e.alive || isStealthBlocked(w, e)) continue;
        const rel = V.sub(e.pos, w.pos);
        if (V.len(rel) < RCS_RANGE[e.kind] && V.angle(rel, w.f) < LINK.radarDeg * D2R && hasLOS(w.pos, e.pos)) W.link[e.id] = { e, pos: e.pos.slice(), vel: e.vel.slice(), t: W.t, by: w.code };
      }
    }
  }
  for (const id in W.link) { const l = W.link[id]; if (!l.e.alive || W.t - l.t > LINK.showT) delete W.link[id]; }
}
// 링크 정보가 신선한가(IIR LOAL 유도 가능)
function linkFresh(W, e) { const l = W.link && W.link[e.id]; return !!l && e.alive && W.t - l.t <= LINK.holdT; }
// 내 자체 레이더가 직접 추적하지 못하고 링크로만 아는 표적 목록(가까운 순)
function linkOnly(W) {
  const P = W.player, R = P.radar, out = [];
  for (const id in (W.link || {})) { const l = W.link[id], tr = R.tracks[id]; if (l.e.alive && !(tr && tr.age < 2.5)) out.push(l); }
  return out.sort((a, b) => V.dist(a.pos, P.pos) - V.dist(b.pos, P.pos));
}
// LOAL 가능 기체/표적: 레이더 STT 락 표적(선택 중인 STT 또는 첫 STT)이 있고 AIM-9X/R-74(IIR)를 쓰는 기체. ok = 15km 이내 + 지형 시선.
function loalTarget(P, W) {
  const w1 = WPN[resolveIrWpnKey(P)] || WPN.aim9;
  if (P.ac.noRadar || (w1 && w1.noIir)) return null;
  let e = sttLockedTarget(P), link = false;
  if (!e && W && P.radar.tgt != null) { const l = W.link && W.link[P.radar.tgt]; if (l && linkFresh(W, l.e)) { e = l.e; link = true; } }   // STT가 없으면 선택한 링크 표적(윙맨이 찾은 적)으로
  if (!e) return null;
  const d = V.dist(e.pos, P.pos);
  const maxRange = (w1 && w1.loalRange) || LOAL.range;
  const seekerRange = (w1 && w1.loalSeekerRange) || LOAL.seekerRange;
  return { e, d, link, maxRange, seekerRange, ok: d <= maxRange && (link || hasLOS(P.pos, e.pos)) };
}
function updateSeeker(W, P) {
  P.loalTgt = null; P.irTgt = null; W.irLock = false; P.agmPt = null; P.agmDist = null; P.seekSlaved = false;
  P.irPreFlared = false; P.irSlaveTgt = null; P.irSlaveLockR = 0; P.irSlaveOutOfGimbal = false;
  if (!P.alive) return;
  const irKey = activeIrWpnKey(P);
  if (irKey) {
    // 1번 단거리 IR(AIM-9X/R-73/R-74/MICA IR) 및 2번 장거리 열추적(R-27ET) 통합 시커 제어
    // SEAM / IRST 슬레이빙: 레이더 STT 표적 (R-27ET는 레이더 TWS / IRST 선택 표적 포함)이 있으면 그쪽으로 시커를 자동 지향한다.
    const wSpec = WPN[irKey] || WPN.aim9;
    const maxGimbalDeg = (wSpec && (wSpec.hmdConeDeg || wSpec.gimbal)) || 80;
    let slaved = sttLockedTarget(P);
    if (!slaved && wSpec.irFrontRange && P.radar && P.radar.sensor !== 'OFF' && P.radar.tgt != null) {
      const tr = P.radar.tracks[P.radar.tgt];
      if (tr && tr.e && tr.e.alive && tr.age < 3.5) slaved = tr.e;
    }
    if (slaved) {
      P.seekSlaved = true;
      P.irSlaveTgt = slaved;
      const relS = V.sub(slaved.pos, P.pos);
      const offGimbal = wSpec.noLoal && (V.angle(relS, P.f) > maxGimbalDeg * D2R);
      P.irSlaveOutOfGimbal = offGimbal;
      P.irSlaveLockR = irRange(P, slaved, irKey);
      if (!offGimbal) {
        if (isPreFlared(W, P, slaved, null, wSpec)) P.irPreFlared = true;
        if (irLockOK(P, slaved, null, wSpec.noLoal ? maxGimbalDeg : 180, W, irKey)) {
          P.irTgt = slaved;
          W.irLock = true;
        }
      }
    }
    // 슬레이브 락이 없거나 보어사이트 직접 조준 모드일 때: 기수/자유시점 시커 원뿔 내 표적 직접 포착
    if (!P.irTgt && (!slaved || wSpec.noLoal)) {
      const dir = P.seekDir || P.f; let best = null, ba = 9;
      for (const e of [...W.bombers, ...W.escorts]) {
        if (!e.alive) continue;
        const rel = V.sub(e.pos, P.pos), ang = V.angle(rel, dir);
        if (ang < IR_CONE_DEG * D2R && V.angle(rel, P.f) < maxGimbalDeg * D2R && isPreFlared(W, P, e, dir, wSpec)) {
          P.irPreFlared = true;
        }
        if (ang < ba && V.angle(rel, P.f) < maxGimbalDeg * D2R && irLockOK(P, e, dir, null, W, irKey)) { best = e; ba = ang; }
      }
      if (best) { P.irTgt = best; W.irLock = true; }
    }
    // 발사 전 락온 유지 시간(dwell): IIR 미사일 전용 (R-27ET/R-73 등 noIir는 누적 생략)
    P.irLockT = (!wSpec.noIir && P.irTgt && P.irTgt === P.irLockPrev) ? P.irLockT + DT : 0;
    P.irLockPrev = P.irTgt;
    if (!P.irTgt && !wSpec.noLoal) P.loalTgt = loalTarget(P, W);
  } else {
    P.irLockT = 0; P.irLockPrev = null; // 시커를 다른 데로 돌리면(무장 변경) 추적이 끊긴 것으로 간주
    // AN/AAQ-14 LANTIRN 타게팅 포드 업데이트 (A-10C 등 hasTgp 기체)
    if (P.ac && P.ac.hasTgp) {
      const maxR = (typeof LANTIRN !== 'undefined' ? LANTIRN.range : 28000);
      const gimb = ((typeof LANTIRN !== 'undefined' ? LANTIRN.gimbalDeg : 135) * D2R);
      if (P.tgpTgt) {
        if (!P.tgpTgt.alive) {
          const prevPos = P.tgpPt || P.tgpTgt.pos;
          const next = (W.ground || []).filter((g) => g.alive && V.dist(g.pos, prevPos) < 4000).sort((a, b) => V.dist(a.pos, prevPos) - V.dist(b.pos, prevPos))[0] || null;
          if (next) {
            P.tgpTgt = next; P.tgpPt = next.pos.slice(); P.tgpMode = 'POINT';
          } else {
            P.tgpTgt = null; P.tgpMode = P.tgpPt ? 'AREA' : 'BORE';
          }
        } else {
          P.tgpPt = P.tgpTgt.pos.slice();
          P.tgpMode = 'POINT';
        }
      }
      if (P.seekDir) {
        const ptLook = agmPoint(P.pos, V.norm(P.seekDir), maxR);
        if (ptLook) {
          let snap = null, bestD = 320;
          for (const g of (W.ground || [])) {
            if (!g.alive) continue;
            const d = Math.hypot(g.pos[0] - ptLook[0], g.pos[2] - ptLook[2]);
            if (d < bestD) { snap = g; bestD = d; }
          }
          if (snap) { P.tgpTgt = snap; P.tgpPt = snap.pos.slice(); P.tgpMode = 'POINT'; }
          else { P.tgpTgt = null; P.tgpPt = ptLook; P.tgpMode = 'AREA'; }
        }
      } else if (!P.tgpPt) {
        const autoG = (W.ground || []).filter((g) => g.alive && V.dist(g.pos, P.pos) <= maxR && V.angle(V.sub(g.pos, P.pos), P.f) <= 35 * D2R)
          .sort((a, b) => V.angle(V.sub(a.pos, P.pos), P.f) - V.angle(V.sub(b.pos, P.pos), P.f))[0];
        if (autoG) { P.tgpTgt = autoG; P.tgpPt = autoG.pos.slice(); P.tgpMode = 'POINT'; }
      }
      if (P.tgpPt && (V.dist(P.tgpPt, P.pos) > maxR * 1.15 || V.angle(V.sub(P.tgpPt, P.pos), P.f) > gimb)) {
        P.tgpTgt = null; P.tgpPt = null; P.tgpMode = 'BORE';
      }
    }
    if (P.wsel === 6 && isAsrocActiveOnSlot6(P)) {
      if (P.kh29Pt) {
        P.asrocPt = [P.kh29Pt[0], 0, P.kh29Pt[2]];
      } else {
        const pt = agmPoint(P.pos, V.norm(P.seekDir || P.f), ASROC_SPEC.range);
        const fallbackSubPt = W.sub ? (W.sub.detected ? [W.sub.pos[0], 0, W.sub.pos[2]] : (W.sub.searchCenter || [W.sub.pos[0], 0, W.sub.pos[2]])) : null;
        P.asrocPt = pt ? [pt[0], 0, pt[2]] : fallbackSubPt;
      }
      P.asrocDist = P.asrocPt ? V.dist(P.asrocPt, P.pos) : null;
    } else {
      P.asrocPt = null; P.asrocDist = null;
    }
    if (P.wsel === 6 && isAgmActiveOnSlot6(P)) { // AGM-65: LANTIRN 타게팅 포드 락온 표적이 있으면 포드로 자동 슬레이빙, 없으면 프리캠/기수 시선 지형 교차점 사용
      if (P.ac && P.ac.hasTgp && P.tgpPt && !P.seekDir) {
        P.agmPt = P.tgpPt.slice();
        P.agmDist = V.dist(P.agmPt, P.pos);
      } else {
        const pt = agmPoint(P.pos, V.norm(P.seekDir || P.f));
        if (pt) { P.agmPt = pt; P.agmDist = V.dist(pt, P.pos); }
        else { P.agmPt = null; P.agmDist = null; }
      }
    } else {
      P.agmPt = null; P.agmDist = null;
    }
    const armSlotActive = (P.wsel === 6 && isKh31pActiveOnSlot6(P)) || (P.wsel === 0 && P.hasKh31p && !getSlotWeaponEntries(P, 0).length);
    if (armSlotActive) {
      P.armTgt = findArmEmitter(W, P);
    } else {
      P.armTgt = null;
    }
    if (P.wsel === 5 && isSlotWeaponActive(P, 5, 'SDB')) {
      P.sdbSol = getSdbSolution(W, P);
    } else {
      P.sdbSol = null;
    }
    if (P.wsel === 6 && isAdmmActiveOnSlot6(P)) {
      P.admmLocks = calcAdmmSmartLocks(W, P);
    } else {
      P.admmLocks = [];
    }
  }
}
function stepRwr(W, P, dt) {
  W.rwrT -= dt; if (W.rwrT > 0) return; W.rwrT += 0.4;
  const out = [];
  // 롤/피치에 영향받지 않도록 기수 방향(수평 투영)을 기준으로 방위 계산
  const hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]];
  const effRwrDeg = (typeof isL150Upgraded === 'function' && isL150Upgraded(P.ac)) ? (P.ac.rwrDeg * 0.65) : P.ac.rwrDeg;
  const brgOf = (pos) => { const rel = V.sub(pos, P.pos); return Math.atan2(V.dot(rel, hr), V.dot(rel, hf)) + rsym(effRwrDeg * D2R) * DIFF.rwrErr; };
  const pwrOf = (d, mode, maxR) => {
    const base = clamp(1 - d / (maxR || 55000), 0.06, 1);
    if (mode === 'MSL') return clamp(0.45 + clamp(1 - d / 28000, 0, 1) * 0.55, 0.45, 1);
    if (mode === 'STT') return clamp(base * 0.82 + 0.24, 0.28, 1);
    return clamp(base * 0.78, 0.06, 0.82);
  };
  for (const e of W.escorts) if (e.alive && e.rad.state !== 'NONE') {
    const d = V.dist(e.pos, P.pos);
    const dy = e.pos[1] - P.pos[1];
    const isAw = !!(e.isAwacs || e.code === 'AWACS' || /AWACS/i.test(e.callsign || ''));
    const cat = isAw ? 'C' : 'П';
    out.push({ brg: brgOf(e.pos), code: d > RWR_ID_RANGE ? '?' : e.code, mode: e.rad.state, d, dy, cat, pwr: pwrOf(d, e.rad.state, 56000) });
  }
  for (const m of W.missiles) if (m.alive && m.tgt === P && m.radiating) {
    const d = V.dist(m.pos, P.pos);
    out.push({ brg: brgOf(m.pos), missile: true, d, dy: m.pos[1] - P.pos[1], cat: 'П', pwr: pwrOf(d, 'MSL', 28000) });
  }
  // MAWS(Su-57): 레이더를 내지 않는 IR 미사일은 range 이내에서 접근 시 RWR에 `I`(IR 미사일 전용 마커)로 구분 표시
  if (P.ac.maws) for (const m of W.missiles) if (m.alive && m.tgt === P && !m.radiating && V.dist(m.pos, P.pos) < P.ac.maws.range) {
    const d = V.dist(m.pos, P.pos);
    out.push({ brg: brgOf(m.pos), missile: true, irMissile: m.w && m.w.seek === 'IR', d, dy: m.pos[1] - P.pos[1], cat: 'П', pwr: pwrOf(d, 'MSL', 14000), maws: true });
  }
  // 지상 SAM / 함정 레이더: 탐색(RWS 심볼) / 록온(STT, 점멸) / 발사된 미사일(M). 심볼 코드 'S' + SPO-15 키릴 분류(З/X/H/F)
  for (const g of W.ground) if (g.alive && (g.kind === 'sam' || g.kind === 'ship') && ((g.state && g.state !== 'IDLE') || (g.essmState && g.essmState !== 'IDLE'))) {
    const d = V.dist(g.pos, P.pos);
    const dy = g.pos[1] - P.pos[1];
    const essmLock = (g.essmState === 'LOCK' && g.essmTgt === P);
    const isStt = ((g.state === 'LOCK' && (g.kind !== 'ship' || g.samTgt === P)) || essmLock);
    const mode = isStt ? 'STT' : 'RWS';
    let cat = 'X';
    if (g.isEw || g.kind === 'radar') cat = 'F';
    else if (g.kind === 'ship') cat = essmLock ? 'X' : 'З';
    else if (g.shortRange || (g.range && g.range < 14000)) cat = 'H';
    else if (g.range && g.range >= 32000) cat = 'З';
    out.push({ brg: brgOf(g.pos), code: 'S', mode, d, dy, cat, pwr: pwrOf(d, mode, 52000) });
  }
  for (const s of W.sams) if (s.alive && s.radiating) {
    const d = V.dist(s.pos, P.pos);
    const cat = (s.site && s.site.kind === 'ship' && !s.isEssm) ? 'З' : 'X';
    out.push({ brg: brgOf(s.pos), missile: true, d, dy: s.pos[1] - P.pos[1], cat, pwr: pwrOf(d, 'MSL', 28000) });
  }
  for (const m of W.altMissiles) if (m.alive && !m.lost) {
    const d = V.dist(m.pos, P.pos);
    out.push({ brg: brgOf(m.pos), missile: true, d, dy: m.pos[1] - P.pos[1], cat: 'З', pwr: pwrOf(d, 'MSL', 30000) });
  }
  W.rwr = out;
}

// ---------- 월드 스텝 ----------
function stepWorld(W, inp) {
  const dt = DT, P = W.player;
  if (W.cutscene) { stepCutscene(W, dt); return; }   // 컷신 중에는 월드(플레이어 포함) 전체 정지
  for (const f of W.fx) f.t += dt; W.fx = W.fx.filter((f) => f.t < (f.dur || 2));
  for (const m of W.msgs) m.t -= dt; W.msgs = W.msgs.filter((m) => m.t > 0);
  W.flash = Math.max(0, W.flash - dt);
  stepCamShake(W, dt);
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  if (W.over && W.over !== 'CLEAR') {
    for (const m of W.missiles) if (m.alive) stepMissile(W, m, dt); W.missiles = W.missiles.filter((m) => m.alive);
    for (const b of W.bombs) if (b.alive) stepBomb(W, b, dt); W.bombs = W.bombs.filter((b) => b.alive);
    for (const a of (W.sdbs || [])) if (a.alive) stepSdbBomb(W, a, dt); if (W.sdbs) W.sdbs = W.sdbs.filter((a) => a.alive);
    for (const a of W.agms) if (a.alive) stepAgmMissile(W, a, dt); W.agms = W.agms.filter((a) => a.alive);
    for (const a of W.kh59s) if (a.alive) stepKh59Missile(W, a, dt); W.kh59s = W.kh59s.filter((a) => a.alive);
    for (const a of (W.kh69s || [])) if (a.alive) stepKh69Missile(W, a, dt); if (W.kh69s) W.kh69s = W.kh69s.filter((a) => a.alive);
    for (const a of W.kh29s) if (a.alive) stepKh29Missile(W, a, dt); W.kh29s = W.kh29s.filter((a) => a.alive);
    for (const a of W.kh47s) if (a.alive) stepKh47Missile(W, a, dt); W.kh47s = W.kh47s.filter((a) => a.alive);
    for (const a of (W.ashms || [])) if (a.alive) stepAshmMissile(W, a, dt); if (W.ashms) W.ashms = W.ashms.filter((a) => a.alive);
    for (const a of (W.kh31ps || [])) if (a.alive) stepKh31pMissile(W, a, dt); if (W.kh31ps) W.kh31ps = W.kh31ps.filter((a) => a.alive);
    for (const a of (W.admms || [])) if (a.alive) stepAdmmMissile(W, a, dt); if (W.admms) W.admms = W.admms.filter((a) => a.alive);
    for (const m of (W.mpbms || [])) if (m.alive) stepMpbmMissile(W, m, dt); if (W.mpbms) W.mpbms = W.mpbms.filter((m) => m.alive);
    if (typeof stepMpbmBlasts === 'function') stepMpbmBlasts(W, dt);
    for (const t of (W.torpedoes || [])) if (t.alive) stepTorpedo(W, t, dt); if (W.torpedoes) W.torpedoes = W.torpedoes.filter((t) => t.alive);
    for (const r of (W.asrocs || [])) if (r.alive) stepAsrocRocket(W, r, dt); if (W.asrocs) W.asrocs = W.asrocs.filter((r) => r.alive);
    for (const m of W.altMissiles) if (m.alive) stepAltMissile(W, m, dt); W.altMissiles = W.altMissiles.filter((m) => m.alive);
    if (!W._apexLearned && typeof commitAiSortieLearning === 'function') commitAiSortieLearning(W);
    if (!W._replaySaved && typeof finalizeAndSaveSortieReplay === 'function') finalizeAndSaveSortieReplay(W);
    W.t += dt; return;
  }
  W.t += dt;
  if (typeof stepEnvironment === 'function') stepEnvironment(W, dt);
  if (W.mission === 8 && W.carrier && W.carrier.alive) stepMission7Carrier(W, dt);
  if (W.mission === 8) stepMission7Patrols(W, dt);
  if (P.alive) {
    stepPlayer(W, P, inp, dt);
    stepCmBurst(W, P, dt);
    stepPlayerGun(W, P, inp, dt);
    if (typeof stepRearTurret === 'function') stepRearTurret(W, P, inp, dt);
    stepStealthBay(W, P, dt);
    stepDircm(W, P, dt);
    stepRailgun(W, P, dt);
    if (typeof stepAdfxTls === 'function') stepAdfxTls(W, P, dt);
  }
  if (typeof stepApexTelemetry === 'function') stepApexTelemetry(W, dt);
  if (typeof stepApexSquadronCoordinator === 'function') stepApexSquadronCoordinator(W, dt);
  if (typeof stepOmegaAiCommander === 'function') stepOmegaAiCommander(W, dt);
  if (typeof stepSquadronDragBag === 'function') stepSquadronDragBag(W, dt);
  for (const b of W.bombers) if (b.alive) aiBomber(W, b, dt);
  for (const e of W.escorts) if (e.alive) {
    if (e.isBfmDrone) {
      // 비무장 BFM 훈련 표적기: stepTrainingWorld의 협조 드론 컨트롤러가 단독 제어
      continue;
    }
    if (e.isSluav && e.sluavClimbing && e.pos[1] < (e.sluavClimbAlt || 200)) {
      stepSluavLaunchClimb(W, e, dt);
    } else {
      e.sluavClimbing = false;
      aiEscort(W, e, dt);
      if (e.isSluav) enforceSluavMinAltitude(e, dt);
    }
    stepStealthBay(W, e, dt); stepDircm(W, e, dt); stepRailgun(W, e, dt); if (typeof stepAdfxTls === 'function') stepAdfxTls(W, e, dt);
  }
  stepWingmenWithUav45Autonomy(W, dt);
  // AI 기체(폭격기/호위기/에이스) 및 UAV-45 말레볼제 지형 충돌 판정 + 기동 격추(Maneuver Kill) 보상 연동
  if (W.mission === 7 && W.aas && W.aas.alive) stepAas(W, dt);
  if (W.mission === 8 && W.sub && W.sub.alive) stepSubmarine(W, dt);
  if (W.mission === 9 && W.xanxus && W.xanxus.alive) stepXanxus(W, dt);
  if (W.mission === 10 && W.chandelier && W.chandelier.alive) stepChandelier(W, dt);
  if (W.mission === 12) stepStonehenge(W, dt);
  if (W.mission === 13 && typeof stepMission13 === 'function') stepMission13(W, dt);
  for (const u of [...W.bombers, ...W.escorts]) {
    if (!u.alive || u.isAasPart || u.isSubPart || u.isBfmDrone) continue;
    const gh = terrainH(u.pos[0], u.pos[2]);
    if (u.pos[1] <= gh + (u.radius || 6) * 0.5) {
      if (P.alive && V.dist(u.pos, P.pos) <= 5500) {
        awardManeuverKillMastery(W, u);
      }
      killAc(W, u, '지형 충돌 (기동 격추)');
    }
  }
  for (const w of (W.wingmen || [])) {
    if (!w.alive || !w.isUav45) continue;
    const gh = terrainH(w.pos[0], w.pos[2]);
    if (w.pos[1] <= gh + (w.radius || 6) * 0.5) {
      killAc(W, w, '저공 기동 중 지면 충돌');
    }
  }
  for (const m of W.missiles) if (m.alive) stepMissile(W, m, dt);
  for (const b of W.bullets) if (b.alive) stepBullet(W, b, dt);
  for (const d of W.decoys) if (d.alive) stepDecoy(d, dt);
  for (const b of W.bombs) if (b.alive) stepBomb(W, b, dt);
  for (const a of (W.sdbs || [])) if (a.alive) stepSdbBomb(W, a, dt);
  for (const a of W.agms) if (a.alive) stepAgmMissile(W, a, dt);
  for (const a of W.kh59s) if (a.alive) stepKh59Missile(W, a, dt);
  for (const a of (W.kh69s || [])) if (a.alive) stepKh69Missile(W, a, dt);
  for (const a of W.kh29s) if (a.alive) stepKh29Missile(W, a, dt);
  for (const a of W.kh47s) if (a.alive) stepKh47Missile(W, a, dt);
  for (const a of (W.ashms || [])) if (a.alive) stepAshmMissile(W, a, dt);
  for (const a of (W.kh31ps || [])) if (a.alive) stepKh31pMissile(W, a, dt);
  for (const a of (W.admms || [])) if (a.alive) stepAdmmMissile(W, a, dt);
  for (const m of (W.mpbms || [])) if (m.alive) stepMpbmMissile(W, m, dt);
  if (typeof stepMpbmBlasts === 'function') stepMpbmBlasts(W, dt);
  for (const t of (W.torpedoes || [])) if (t.alive) stepTorpedo(W, t, dt);
  for (const r of (W.asrocs || [])) if (r.alive) stepAsrocRocket(W, r, dt);
  // 미션 4.5에서는 레이더 역원뿔에 걸려 발각되기 전(alertLevel === 0)에는 모든 SAM과 대공포가 완전히 미작동(IDLE) 상태를 유지한다!
  if (W.ground.length || W.sams.length) {
    if (W.mission === 5.5 && W.m45 && W.m45.alertLevel === 0) {
      for (const g of W.ground) {
        if (g.kind === 'sam') { g.state = 'IDLE'; g.lockT = 0; }
      }
    } else {
      stepGround(W, dt);   // ai.js: AAG / SAM 사이트 + SAM 미사일
    }
  }
  if (W.mission === 5.5) stepMission45(W, inp, dt);
  if (W.mission === 6) { stepAltLimit(W, dt); for (const m of W.altMissiles) if (m.alive) stepAltMissile(W, m, dt); }
  W.missiles = W.missiles.filter((m) => m.alive); W.bullets = W.bullets.filter((b) => b.alive); W.decoys = W.decoys.filter((d) => d.alive);
  W.bombs = W.bombs.filter((b) => b.alive);
  if (W.sdbs) W.sdbs = W.sdbs.filter((a) => a.alive); W.sams = W.sams.filter((s) => s.alive); W.agms = W.agms.filter((a) => a.alive); W.kh59s = W.kh59s.filter((a) => a.alive);
  W.kh29s = W.kh29s.filter((a) => a.alive);
  if (W.kh69s) W.kh69s = W.kh69s.filter((a) => a.alive);
  W.kh47s = W.kh47s.filter((a) => a.alive);
  if (W.ashms) W.ashms = W.ashms.filter((a) => a.alive);
  if (W.kh31ps) W.kh31ps = W.kh31ps.filter((a) => a.alive);
  if (W.admms) W.admms = W.admms.filter((a) => a.alive);
  if (W.mpbms) W.mpbms = W.mpbms.filter((m) => m.alive);
  if (W.torpedoes) W.torpedoes = W.torpedoes.filter((t) => t.alive);
  if (W.asrocs) W.asrocs = W.asrocs.filter((r) => r.alive);
  W.altMissiles = W.altMissiles.filter((m) => m.alive);
  if (P.alive) { stepRadar(W, P, dt); stepLink(W, dt); stepRwr(W, P, dt); updateSeeker(W, P); }
  if (W.isTraining && typeof stepTrainingWorld === 'function') stepTrainingWorld(W, dt);
  else stepMission(W, dt);
  if (typeof stepBlackbox === 'function') stepBlackbox(W, dt);
  if (typeof stepReplayRecorder === 'function') stepReplayRecorder(W, dt);
  checkSituationalTutorials(W);
  if (!W.isTraining && (W.over === 'CLEAR' || W.phase === 'CLEAR') && !W._clearRecorded && typeof recordWorldClear === 'function') {
    W._clearRecorded = true;
    recordWorldClear(W);
  }
  if (!W.isTraining && W.over && !W._apexLearned && typeof commitAiSortieLearning === 'function') {
    commitAiSortieLearning(W);
  }
  if (!W.isTraining && W.over && !W._replaySaved && typeof finalizeAndSaveSortieReplay === 'function') {
    finalizeAndSaveSortieReplay(W);
  }
}


function fireKh47(W) {
  const P = W.player; if (!P.alive) return;
  if ((P.st.kh47 || 0) <= 0) { msg(W, 'Kh-47M2 킨잘 소진', 1.5); return; }
  if (!P.kh29Pt) { msg(W, 'Kh-47M2: 맵(M)에서 타격 목표 지점을 먼저 지정하세요', 2); return; }
  
  const m = {
    id: ++_id, type: 'kh47', name: KH47.name, owner: P,
    hp: KH47.hp || 90, hpMax: KH47.hp || 90, radius: 5, hitRadius: 2.5,
    spiralPhase: rnd() * Math.PI * 2,
    pos: V.madd(V.madd(P.pos, P.f, 10), P.u, -1.0),
    vel: V.madd(P.vel, P.f, 50 + ((typeof calcSupersonicLaunchBonus === 'function' ? calcSupersonicLaunchBonus(P.ac, V.len(P.vel), P.pos[1]).bonusVel : 0) * 1.5)),
    target: P.kh29Pt.slice(), t: 0, alive: true,
    phase: 'CLIMB',
    trail: [],
  };
  W.kh47s.push(m); P.st.kh47--;
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.kh47++; call(W, 'Kh-47M2 KINZHAL AWAY', '#fa5');
  msg(W, 'Kh-47M2 킨잘 발사 - 고고도 상승 후 종말 나선 회피 기동으로 극초음속 급강하합니다', 4);
}

function kh47Explode(W, a, pos) {
  a.alive = false;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...W.ground, ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    if (V.dist(A.pos, pos) > KH47.radius + (A.radius || 0)) continue;
    hurt(W, A, KH47.dmg, KH47.name); if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.kh47++;
  if (!hit) msg(W, KH47.name + ' 목표 주변 낙하 폭발', 3);
}

function stepKh47Missile(W, a, dt) {
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);

  const dx = a.target[0] - a.pos[0], dz = a.target[2] - a.pos[2];
  const horizDist = Math.hypot(dx, dz);
  const horizDir = horizDist > 1 ? [dx / horizDist, 0, dz / horizDist] : [dir[0], 0, dir[2]];

  if (a.phase === 'CLIMB') {
    // 표적 방향으로 전진하며 약 55도 각도로 성층권(30,000m)까지 급상승
    const wantDir = V.norm([horizDir[0] * 0.57, 0.82, horizDir[2] * 0.57]);
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
    const maxTurn = (KH47.turn || 65) * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    spd = Math.min(KH47.speed, spd + KH47.accel * dt);

    if (a.pos[1] >= KH47.cruiseAlt) {
      a.phase = 'CRUISE';
    } else if (horizDist <= (KH47.diveDist || 22000)) {
      a.phase = 'DIVE';
    }
  } else if (a.phase === 'CRUISE') {
    // 고도 30,000m에서 마하 9(3000m/s)로 수평 순항 비행하다가 목표 수평거리 22km 이내 진입 시 급강하 전환
    const vy = clamp((KH47.cruiseAlt - a.pos[1]) * 2.0, -200, 200);
    const wantDir = V.norm([horizDir[0], vy / Math.max(spd, 1), horizDir[2]]);
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
    const maxTurn = (KH47.turn || 65) * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    spd = Math.min(KH47.speed, spd + KH47.accel * dt);

    if (horizDist <= (KH47.diveDist || 22000)) {
      a.phase = 'DIVE';
    }
  } else {
    // 종말 단계(DIVE): 30,000m 고도에서 마하 9로 급강하하며 나선(Corkscrew) 회피 기동 수행 후 목표 정밀 타격
    const targetSpot = [a.target[0], terrainH(a.target[0], a.target[2]), a.target[2]];
    const toTgt = V.sub(targetSpot, a.pos), d3d = V.len(toTgt) || 1;
    const baseDir = V.mul(toTgt, 1 / d3d);
    const rt = V.norm(V.cross([0, 1, 0], baseDir)), up = V.cross(baseDir, rt);
    // 목표 거리 800m~3000m 구간까지 나선 회피 유지 후 마지막 800m에서 탄착점으로 수렴
    const env = clamp((d3d - 800) / 2200, 0, 1);
    const amp = (KH47.spiralAmp || 1500) * env;
    const angS = a.t * (KH47.spiralFreq || 4.0) + (a.spiralPhase || 0);
    const spiralOffset = V.add(V.mul(rt, Math.cos(angS) * amp), V.mul(up, Math.sin(angS) * amp));
    const aimSpot = V.add(targetSpot, spiralOffset);

    const wantDir = V.norm(V.sub(aimSpot, a.pos));
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
    const maxTurn = (KH47.turn || 65) * 1.4 * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    spd = Math.min(KH47.speed, spd + KH47.accel * 1.5 * dt);
  }

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 50) a.trail.shift();
  }

  // 초속 3000m/s(프레임당 50m 이동)에서도 목표를 뚫고 지나치지 않도록 선분 최근접(스윕) + 지면 보간 판정 적용
  const targetSpot = [a.target[0], terrainH(a.target[0], a.target[2]), a.target[2]];
  const scTgt = segClosest(V.sub(targetSpot, prevPos), V.mul(a.vel, -1), dt);
  if (a.phase === 'DIVE' && scTgt.dist <= 40) {
    kh47Explode(W, a, targetSpot);
    return;
  }
  const gh = terrainH(a.pos[0], a.pos[2]);
  if (a.pos[1] <= gh) {
    const h0 = Math.max(0, prevPos[1] - terrainH(prevPos[0], prevPos[2]));
    const h1 = a.pos[1] - gh;
    const frac = h0 > h1 ? clamp(h0 / (h0 - h1), 0, 1) : 1;
    const hitPos = V.madd(prevPos, V.sub(a.pos, prevPos), frac);
    kh47Explode(W, a, Math.hypot(hitPos[0] - targetSpot[0], hitPos[2] - targetSpot[2]) < 75 ? targetSpot : hitPos);
    return;
  }

  if (a.t > KH47.life) { a.alive = false; msg(W, KH47.name + ' 연료 소진', 2); }
}

// ---------- 미션 3: 해상 함대 돌파 & 대함 미사일 (AGM-84 / Kh-35) ----------
function initMission3Fleet(W) {
  const P = W.player;
  P.pos = MISSION3_FLEET.start.slice();
  P.vel = [0, 0, 220]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.75;
  if (P.hasAshm) P.wsel = 9;
  W.ground = []; W.escorts = []; W.bombers = []; W.ashms = [];
  W.fleetAlert = false; W.fleetReinfT = 0; W.fleetInited = true; W.cvnSunkMsg = false;

  const fc = MISSION3_FLEET.fleetCenter;
  for (const s of MISSION3_FLEET.ships) {
    const spec = SHIPS[s.type];
    const korName = s.type === 'ddg' ? '캅카스급 구축함' : s.type === 'cg' ? '스푸트니크급 방공순양함' : 'ESF 기함 항공모함';
    W.ground.push({
      id: ++_id, kind: 'ship', shipType: s.type, name: korName,
      side: 1, alive: true, hp: spec.hp, hpMax: spec.hp, radius: spec.radius,
      pos: [fc[0] + s.dx, 0, fc[2] + s.dz], vel: [0, 0, 0],
      state: 'IDLE', lockT: 0, reloadT: 1.5, stock: spec.samStock,
      samBurstLeft: 0, samBurstT: 0, samBurstTgt: null,
      essmState: 'IDLE', essmLockT: 0, essmReloadT: 1.0, essmStock: spec.essmStock || 0,
      essmBurstLeft: 0, essmBurstT: 0, essmBurstTgt: null, essmTgt: null,
      ciwsMounts: spec.ciwsMounts || 1, ciwsAmmo: spec.ciwsAmmo, burstT: 0, coolT: 0, gunAcc: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0
    });
  }

  // 텐그리 스카이레이더 선봉 편대 3기(칸, 신풍, 신수) 초기 스폰
  const tengriDefs = [
    { callsign: "텐그리 1 '칸'", dx: 0, dz: -12000, alt: 1200, isKhan: true, hp: 220 },
    { callsign: "텐그리 2 '신풍'", dx: -1800, dz: -10500, alt: 900, isKhan: false, hp: 150 },
    { callsign: "텐그리 3 '신수'", dx: 1800, dz: -10500, alt: 900, isKhan: false, hp: 150 },
  ];
  for (let i = 0; i < tengriDefs.length; i++) {
    const td = tengriDefs[i];
    const sp = [fc[0] + td.dx, td.alt, fc[2] + td.dz];
    const dir = [0, 0, -1];
    const e = mkEscort('18', sp, i % 2 ? 1 : -1, dir);
    e.hfwd = dir; e.hside = [-dir[2], 0, dir[0]]; e.hunt = true;
    e.hp = e.hpMax = td.hp; e.gMax = ENEMY_TYPES['18'].g;
    e.isTengri = true; e.isKhan = td.isKhan; e.callsign = td.callsign;
    W.escorts.push(e);
  }

  msg(W, `미션 4: 고래 사냥 작전 - 맵(M)에서 함선 위치에 핑을 찍고 ${ashmName(P.ac)}(Key 9)를 발사하세요!`, 8);
}

function stepMission3Fleet(W, dt) {
  if (!W.fleetInited) initMission3Fleet(W);
  const P = W.player;
  const ships = W.ground.filter((g) => g.kind === 'ship');
  const aliveShips = ships.filter((g) => g.alive);
  const sunkCount = ships.length - aliveShips.length;
  const cvnAlive = aliveShips.find((s) => s.shipType === 'cvn');
  if (sunkCount >= 3 && (!W.checkpoint || !W.checkpoint.saved) && typeof saveCheckpoint === 'function') {
    saveCheckpoint(W, '적 함선 3척 격침 완료');
  }

  // 공중 재보급 라인 통과 판정
  W.airResupplyCd = Math.max(0, (W.airResupplyCd || 0) - dt);
  if (P.alive && !W.over && W.airResupplyCd <= 0 && P.pos[2] <= MISSION3_FLEET.resupplyLineZ && Math.abs(P.pos[0]) <= MISSION3_FLEET.resupplyHalfX) {
    if (resupplyNeeds(W, P)) {
      const L = loadoutsOf(P.ac, W.mission)[P.loadoutIdx];
      P.st = loadoutStores(P.ac, L);
      P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
      P.fuel = P.ac.fuelLb; P.regenT = -1; P.admmRegenT = -1; P.gunHeat = 0; P.gunOverheated = false; P.gunLockT = 0; P._fuelMsg = 0; P.dircmReady = null; P.dircmTgt = null; P.dircmTime = 0;
      if (RESUPPLY.repair) {
        P.hp = P.ac.hp;
        if (typeof repairAllSubsystemsExceptCockpit === 'function') repairAllSubsystemsExceptCockpit(P);
      }
      W.airResupplyCd = MISSION3_FLEET.resupplyCooldown;
      call(W, 'AIR RESUPPLY COMPLETE', '#7dff8a');
      msg(W, '공중 재보급 라인 통과 - 모든 무장·연료·기만체 및 체력이 초기화되었습니다!', 5);
    }
  }

  // 항공모함 격침 시 추가 함재기 증원 중단 안내
  if (!cvnAlive && !W.cvnSunkMsg && ships.some((s) => s.shipType === 'cvn')) {
    W.cvnSunkMsg = true;
    call(W, 'CARRIER SUNK - NO MORE REINFORCEMENTS', '#7dff8a');
    msg(W, '적 항공모함 격침 확인! 함재기 증원과 10km 이내 ESSM 방공망이 무력화되었습니다!', 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'cvnSunk');
  }

// 방공망 미가동(대기) 상태에서도 플레이어가 30km 이내로 접근하면 경고 목적으로 SAM 발사 준비(락온)를 건다 (Kh-31P 역추적 가능)
  const warnR = MISSION3_FLEET.warnLockRange || 30000;
  let warnCount = 0;
  if (!W.fleetAlert && P.alive) {
    for (const s of aliveShips) {
      const ant = [s.pos[0], s.pos[1] + SHIP_SAM.antennaH, s.pos[2]];
      const dp = V.dist(ant, P.pos), agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
      if (!isStealthBlocked(s, P) && dp <= warnR && agl >= SHIP_SAM.minAGL && hasLOS(ant, P.pos)) {
        s.state = 'LOCK'; s.samTgt = P; warnCount++;
      } else {
        s.state = 'IDLE'; s.samTgt = null;
      }
    }
    if (warnCount > 0 && !W.fleetWarnMsg) {
      W.fleetWarnMsg = true;
      call(W, 'WARNING - FLEET SAM LOCK (30KM)', '#fa4');
      msg(W, '경고: 적 함대 30km 반경 진입! 적함이 접근 차단 경고용 SAM 락온(발사 준비)을 걸었습니다! (Kh-31P 사격 가능)', 5);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'fleetWarn30km');
    } else if (warnCount === 0) {
      W.fleetWarnMsg = false;
    }
  }

  // 적함이 1척 이상 격침되거나 미사일(하푼/Kh-35/Kh-31P 10km 이내, Kh-47M2 55km 이내)이 접근하면 방공망 본격 가동
  const incomingMsl = aliveShips.some((s) =>
    (W.ashms || []).some((m) => m.alive && V.dist(s.pos, m.pos) <= SHIP_ESSM.ashmLockRange) ||
    (W.kh31ps || []).some((m) => m.alive && V.dist(s.pos, m.pos) <= SHIP_ESSM.ashmLockRange) ||
    (W.kh69s || []).some((m) => m.alive && V.dist(s.pos, m.pos) <= SHIP_ESSM.ashmLockRange) ||
    (W.sdbs || []).some((m) => m.alive && V.dist(s.pos, m.pos) <= SHIP_ESSM.ashmLockRange) ||
    (W.kh47s || []).some((m) => m.alive && V.dist(s.pos, m.pos) <= SHIP_SAM.kh47LockRange)
  );
  if ((sunkCount >= 1 || incomingMsl) && !W.fleetAlert) {
    W.fleetAlert = true;
    W.fleetReinfT = sunkCount >= 1 ? 0.1 : MISSION3_FLEET.reinforceInterval;
    call(W, 'FLEET ALERT - AIR DEFENSE ACTIVE', '#f44');
    msg(W, '함대 방공망 가동! 10km 바깥은 SM-2ER(3점사), 10km 이내는 항모 ESSM 및 다연장 CIWS가 요격합니다!', 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'fleetAlert');
  }

  if (W.fleetAlert && !W.over) {
    if (cvnAlive) {
      W.fleetReinfT -= dt;
      if (W.fleetReinfT <= 0) {
        W.fleetReinfT = MISSION3_FLEET.reinforceInterval;
        const refPos = cvnAlive.pos;
        for (let i = 0; i < 2; i++) {
          const sp = [refPos[0] + (i === 0 ? -600 : 600), 2500, refPos[2]];
          const dir = V.norm(V.sub(P.pos, sp));
          const rCode = i === 0 ? '18' : '33';
          const e = mkEscort(rCode, sp, i % 2 ? 1 : -1, dir);
          e.hfwd = dir; e.hside = [-dir[2], 0, dir[0]]; e.hunt = true; e.hpMax = e.hp; e.gMax = ENEMY_TYPES[rCode].g;
          W.escorts.push(e);
        }
        call(W, 'BANDIT REINFORCEMENT', '#fa4');
        msg(W, '적 항공모함에서 F/A-18E 요격기 2기가 증원되었습니다! (2분 주기)', 4);
      }
    }

    for (const s of aliveShips) stepShipDefense(W, s, dt);
  }

  if (!W.over && aliveShips.length === 0) {
    W.phase = 'CLEAR'; W.over = 'CLEAR';
    call(W, 'MISSION ACCOMPLISHED', '#5f5');
    msg(W, '적 해상 함대 전멸 - MISSION 4 CLEAR!', 10);
  }
}

function stepShipDefense(W, s, dt) {
  const P = W.player, rm = DIFF.rangeMul || 1;
  if (isTestCeasefire(W)) {
    // ?test 모드: 적 함선이 레이더 LOCK 전파는 방사(대레이더 미사일 역추적 테스트 가능)하되 실제 미사일·CIWS는 발사하지 않음
    const ant = [s.pos[0], s.pos[1] + SHIP_SAM.antennaH, s.pos[2]];
    if (P && P.alive && !isStealthBlocked(s, P) && V.dist(ant, P.pos) <= SHIP_SAM.lockRange * rm) {
      s.state = 'LOCK'; s.samTgt = P;
    } else {
      s.state = 'IDLE'; s.samTgt = null;
    }
    s.samBurstLeft = 0; s.essmBurstLeft = 0;
    return;
  }
  const ant = [s.pos[0], s.pos[1] + SHIP_SAM.antennaH, s.pos[2]]; // <--- 함수 상단에 이 줄이 있어야 합니다!

  // 미사일에 현재 배정된 요격 미사일(비행 중 + 점사 대기 중) 수 집계
  const countAssignedSams = (m, wpnFilter) => {
    let cnt = 0;
    for (const sm of (W.sams || [])) {
      if (sm.alive && !sm.lost && sm.orig === m && (!wpnFilter || sm.w === wpnFilter)) cnt++;
    }
    for (const sh of W.ground) {
      if (!sh.alive || sh.kind !== 'ship') continue;
      if ((!wpnFilter || wpnFilter === WPN.shipSam) && sh.samBurstLeft > 0 && sh.samBurstTgt === m) cnt += sh.samBurstLeft;
      if ((!wpnFilter || wpnFilter === WPN.essm) && sh.essmBurstLeft > 0 && sh.essmBurstTgt === m) cnt += sh.essmBurstLeft;
    }
    return cnt;
  };

  // --- 0. 진행 중인 장거리 SM-2ER 3점사(Burst) 발사 처리 (10km 이상 표적만 사격) ---
  if (s.samBurstLeft > 0) {
    s.samBurstT -= dt;
    if (s.samBurstT <= 0) {
      const bTgt = (s.samBurstTgt && s.samBurstTgt.alive) ? s.samBurstTgt : (P.alive ? P : null);
      const dTgt = bTgt ? V.dist(ant, bTgt.pos) : 0;
      if (bTgt && s.stock > 0 && dTgt >= SHIP_SAM.minRange) {
        s.stock--;
        s.samBurstLeft--;
        s.samBurstT = SHIP_SAM.burstGap || 0.22;
        const shotIdx = (SHIP_SAM.salvo || 3) - s.samBurstLeft;
        const isMsl = bTgt !== P;
        const baseDir = V.norm(V.sub(bTgt.pos, ant));
        const loftUp = isMsl ? 0.04 : clamp(dTgt / 25000, 0.05, 0.38);
        const dir = V.norm(V.add(baseDir, [rsym(0.015), loftUp + shotIdx * 0.015, rsym(0.015)]));
        W.sams.push({
          id: ++_id, site: s, w: WPN.shipSam, tgt: bTgt, orig: bTgt,
          pos: [ant[0] + (shotIdx - 2) * 3, ant[1] + 2, ant[2]], vel: V.mul(dir, 140),
          t: 0, tick: 0.1, alive: true, lost: false, active: isMsl && dTgt <= WPN.shipSam.seekerRange, radiating: bTgt === P, supT: 0, zeroP: 0, trail: [], la: 0
        });
        W.stats.samLaunched = (W.stats.samLaunched || 0) + 1;
        if (W.stats && W.stats.enemySamFired) W.stats.enemySamFired.sm2++;
      } else {
        s.samBurstLeft = 0;
      }
    }
  }

  // --- 1. 장거리 SM-2ER 표적 선정: 최소 사거리 10km(SHIP_SAM.minRange) ~ 95km 구간만 교전 ---
  s.reloadT = Math.max(0, s.reloadT - dt);
  let samTgt = null, bestScore = Infinity;

  // (a) Kh-47M2 킨잘: 10km ~ 55km 구간에서 인식해 SM-2ER 요격 배정 (Kh-31P는 SM-2ER이 요격 사격하지 않음)
  for (const m of (W.kh47s || [])) {
    if (!m.alive) continue;
    const dm = V.dist(ant, m.pos);
    if (dm <= SHIP_SAM.kh47LockRange * rm && dm >= SHIP_SAM.minRange && hasLOS(ant, m.pos)) {
      const assigned = countAssignedSams(m, WPN.shipSam);
      if (assigned >= 3) continue;
      const score = dm + assigned * 25000;
      if (score < bestScore) { samTgt = m; bestScore = score; }
    }
  }
// (b) 플레이어 기체: 10km ~ 95km 구간에서 조준 (스텔스 모드 기체는 SAM 락온 불가)
  if (!samTgt && P.alive && !isStealthBlocked(s, P)) {
    const dp = V.dist(ant, P.pos), agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
    if (dp <= SHIP_SAM.searchRange * rm && dp >= SHIP_SAM.minRange && agl >= SHIP_SAM.minAGL && hasLOS(ant, P.pos)) {
      samTgt = P;
    }
  }

  if (s.stock > 0 && samTgt) {
    const dTgt = V.dist(ant, samTgt.pos);
    const isMsl = samTgt !== P;
    const lockLim = (isMsl ? SHIP_SAM.kh47LockRange : SHIP_SAM.lockRange) * rm;
    if (dTgt <= lockLim && dTgt >= SHIP_SAM.minRange) {
      if (s.samTgt !== samTgt) { s.samTgt = samTgt; s.lockT = isMsl ? SHIP_SAM.lockTime * 0.6 : 0; }
      s.state = 'LOCK'; s.lockT += dt;
      if (s.lockT >= SHIP_SAM.lockTime && s.reloadT <= 0 && (!s.samBurstLeft || s.samBurstLeft <= 0)) {
        s.lockT = 0; s.reloadT = SHIP_SAM.reload;
        const salvo = Math.min(SHIP_SAM.salvo || 3, s.stock);
        s.samBurstLeft = salvo;
        s.samBurstT = 0;
        s.samBurstTgt = samTgt;
        if (isMsl) {
          call(W, `SM-2ER 3-BURST INTERCEPT`, '#fa4');
          msg(W, `${s.name}에서 ${samTgt.name} 요격용 SM-2ER ${salvo}점사 발사!`, 2.5);
        } else {
          call(W, `FLEET SM-2ER 3-BURST`, '#f44');
          msg(W, `${s.name}에서 장거리 함대공 미사일(SM-2ER) ${salvo}점사 발사! (10km+ 장거리 방공)`, 2.5);
        }
      }
    } else {
      s.state = 'SEARCH'; s.lockT = 0;
    }
  } else {
    s.state = 'IDLE'; s.lockT = 0; s.samTgt = null;
  }

  // --- 1-B. 항공모함(CVN) 전용 근거리 ESSM 방공망: 10km 이내(0.3km ~ 10km) 미사일 및 항공기 전담 커버 ---
  if (s.essmStock > 0 || s.essmBurstLeft > 0) {
    const eAnt = [s.pos[0], s.pos[1] + SHIP_ESSM.antennaH, s.pos[2]];
    if (s.essmBurstLeft > 0) {
      s.essmBurstT -= dt;
      if (s.essmBurstT <= 0) {
        const bTgt = (s.essmBurstTgt && s.essmBurstTgt.alive) ? s.essmBurstTgt : null;
        const dTgt = bTgt ? V.dist(eAnt, bTgt.pos) : Infinity;
        if (bTgt && s.essmStock > 0 && dTgt <= SHIP_ESSM.lockRange && dTgt >= SHIP_ESSM.minRange) {
          s.essmStock--;
          s.essmBurstLeft--;
          s.essmBurstT = SHIP_ESSM.burstGap || 0.18;
          const shotIdx = (SHIP_ESSM.salvo || 2) - s.essmBurstLeft;
          const isMsl = bTgt !== P;
          const baseDir = V.norm(V.sub(bTgt.pos, eAnt));
          const dir = V.norm(V.add(baseDir, [rsym(0.015), 0.05 + shotIdx * 0.015, rsym(0.015)]));
          W.sams.push({
            id: ++_id, site: s, w: WPN.essm, tgt: bTgt, orig: bTgt,
            pos: [eAnt[0] + (shotIdx === 1 ? -4 : 4), eAnt[1] + 2, eAnt[2]], vel: V.mul(dir, 160),
            t: 0, tick: 0.1, alive: true, lost: false, active: true, radiating: bTgt === P, supT: 0, zeroP: 0, trail: [], la: 0
          });
          W.stats.samLaunched = (W.stats.samLaunched || 0) + 1;
          if (W.stats && W.stats.enemySamFired) W.stats.enemySamFired.essm++;
        } else {
          s.essmBurstLeft = 0;
        }
      }
    }

    s.essmReloadT = Math.max(0, (s.essmReloadT || 0) - dt);
    let essmTgt = null, essmBest = Infinity;

    // 10km 이내 대함 미사일(AGM-84 / Kh-35) 최우선 요격
// 10km 이내 대함 미사일(AGM-84 / Kh-35) 요격: 미사일 1기당 ESSM 1발까지만 배정
    for (const m of (W.ashms || [])) {
      if (!m.alive) continue;
      const dm = V.dist(eAnt, m.pos);
      if (dm <= SHIP_ESSM.ashmLockRange && dm >= SHIP_ESSM.minRange && hasLOS(eAnt, m.pos)) {
        const assigned = countAssignedSams(m, WPN.essm);
        if (assigned >= 1) continue; // 2 -> 1로 변경 (ESSM 1발만 맞으면 체력 120 중 65만 깎여 생존!)
        const score = dm + assigned * 8000;
      if (score < essmBest) { essmTgt = m; essmBest = score; }
  }
}
    // 10km 이내 Kh-31P 대레이더 미사일 및 Kh-47M2 킨잘 요격 시도
    if (!essmTgt) {
      for (const m of [...(W.kh31ps || []), ...(W.kh69s || []), ...(W.kh47s || [])]) {
        if (!m.alive) continue;
        const dm = V.dist(eAnt, m.pos);
        if (dm <= SHIP_ESSM.kh47LockRange && dm >= SHIP_ESSM.minRange && hasLOS(eAnt, m.pos)) {
          const assigned = countAssignedSams(m, WPN.essm);
          if (assigned >= ((m.type === 'kh31p' || m.type === 'kh69') ? 1 : 2)) continue;
          const score = dm + assigned * 8000;
          if (score < essmBest) { essmTgt = m; essmBest = score; }
        }
      }
    }
// 10km 이내 미사일이 없으면 10km 이내로 접근한 플레이어 기체 사격 (스텔스 모드 기체는 ESSM 락온 불가)
    if (!essmTgt && P.alive && !isStealthBlocked(s, P)) {
      const dp = V.dist(eAnt, P.pos), agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
      if (dp <= SHIP_ESSM.lockRange && dp >= SHIP_ESSM.minRange && agl >= SHIP_ESSM.minAGL && hasLOS(eAnt, P.pos)) {
        essmTgt = P;
      }
    }

    if (s.essmStock > 0 && essmTgt) {
      const isMsl = essmTgt !== P;
      if (s.essmTgt !== essmTgt) { s.essmTgt = essmTgt; s.essmLockT = isMsl ? SHIP_ESSM.lockTime * 0.5 : 0; }
      s.essmState = 'LOCK'; s.essmLockT += dt;
      if (s.essmLockT >= SHIP_ESSM.lockTime && s.essmReloadT <= 0 && (!s.essmBurstLeft || s.essmBurstLeft <= 0)) {
        s.essmLockT = 0; s.essmReloadT = SHIP_ESSM.reload;
        const salvo = Math.min(SHIP_ESSM.salvo || 2, s.essmStock);
        s.essmBurstLeft = salvo;
        s.essmBurstT = 0;
        s.essmBurstTgt = essmTgt;
        if (isMsl) {
          call(W, `CARRIER ESSM INTERCEPT`, '#fa4');
          msg(W, `${s.name}에서 10km 이내 접근 ${essmTgt.name} 요격용 RIM-162 ESSM ${salvo}발 발사!`, 2.5);
        } else {
          call(W, `CARRIER ESSM LAUNCH`, '#f44');
          msg(W, `${s.name}에서 근거리 방공 미사일(RIM-162 ESSM) ${salvo}발 발사! (10km 이내 커버)`, 2.5);
        }
      }
    } else {
      s.essmState = 'IDLE'; s.essmLockT = 0; s.essmTgt = null;
    }
  }

  // --- 2. 다연장 CIWS (항모 3개 / 순양 2개 / 구축 1개 장착): 포탑별 독립 리드 사격 및 표적 분산 ---
  const mounts = s.ciwsMounts || (SHIPS[s.shipType] && SHIPS[s.shipType].ciwsMounts) || 1;
  const inRangeAshms = [];
  for (const m of [...(W.ashms || []), ...(W.kh31ps || []), ...(W.kh69s || []), ...(W.agms || []), ...(W.kh59s || []), ...(W.kh29s || [])]) {
    if (!m.alive) continue;
    const dm = V.dist(s.pos, m.pos);
    if (dm <= CIWS.range * rm && dm >= CIWS.minRange) inRangeAshms.push({ m, dm });
  }
  inRangeAshms.sort((a, b) => a.dm - b.dm);

  const playerInRange = P.alive && V.dist(s.pos, P.pos) <= CIWS.range * rm && V.dist(s.pos, P.pos) >= CIWS.minRange;
  const hasCiwsTgt = inRangeAshms.length > 0 || playerInRange;

  if (s.ciwsAmmo > 0 && hasCiwsTgt) {
    if (s.coolT > 0) {
      s.coolT -= dt;
    } else {
      s.burstT += dt;
      s.gunAcc += CIWS.rate * dt;
      while (s.gunAcc >= 1 && s.ciwsAmmo > 0) {
        s.gunAcc -= 1;
        for (let mIdx = 0; mIdx < mounts && s.ciwsAmmo > 0; mIdx++) {
          s.ciwsAmmo--;
          const zOff = mounts === 1 ? 0 : (mIdx - (mounts - 1) / 2) * 28;
          const xOff = mounts === 3 && mIdx === 1 ? 10 : 0;
          const gunPos = [s.pos[0] + xOff, s.pos[1] + 12, s.pos[2] + zOff];
          let cTgt = P, cDist = V.dist(gunPos, P.pos);
          if (inRangeAshms.length > 0) {
            const pick = inRangeAshms[(s.id + mIdx) % inRangeAshms.length];
            cTgt = pick.m; cDist = V.dist(gunPos, cTgt.pos);
          }
          const spread = cTgt === P ? CIWS.sigma : (CIWS.sigmaMsl || 0.022);
          const tof = cDist / CIWS.muzzle;
          const lead = V.madd(cTgt.pos, cTgt.vel, tof); lead[1] += 0.5 * G0 * tof * tof;
          const aimDir = V.norm(V.sub(lead, gunPos));
          const jit = [rsym(spread), rsym(spread), rsym(spread)];
          const fireDir = V.norm(V.add(aimDir, jit));
          W.bullets.push({
            pos: gunPos,
            vel: V.mul(fireDir, CIWS.muzzle),
            t: 0, life: CIWS.life, side: 1, dmg: CIWS.dmg, isCiws: true, alive: true, src: `${s.name} CIWS #${mIdx + 1}`
          });
        }
      }
      if (s.burstT >= CIWS.burstOn) { s.burstT = 0; s.coolT = CIWS.burstOff; s.gunAcc = 0; }
    }
  } else {
    s.burstT = 0; s.gunAcc = 0;
  }
}

function fireAshm(W) {
  const P = W.player; if (!P.alive) return;
  const name = ashmName(P.ac);
  if ((P.st.ashm || 0) <= 0) { msg(W, `${name} 소진`, 1.5); return; }
  if (!P.kh29Pt) { msg(W, `${name}: 맵(M)에서 함선 위치에 핑을 표시할 것`, 2); return; }

  const S = typeof ashmSpec === 'function' ? ashmSpec(P.ac) : ASHM;
  const m = {
    id: ++_id, type: 'ashm', name, spec: S, owner: P,
    hp: S.hp || 120, hpMax: S.hp || 130, radius: 5, hitRadius: 2,
    weavePhase: rnd() * Math.PI * 2,
    pos: V.madd(V.madd(P.pos, P.f, 8), P.u, -1.2),
    vel: V.madd(P.vel, P.f, 40),
    waypoint: P.kh29Pt.slice(),
    active: false, target: null, t: 0, alive: true, trail: []
  };
  if (!W.ashms) W.ashms = [];
  W.ashms.push(m); P.st.ashm--;
  if (W.isTraining && W.trainingKey === 'T3_ASHM_FLEET') {
    // [안전장치] 대함 미사일 발사 즉시 플레이어 기체 무적 판정 및 고도 10,000m 상공으로 자동 이동 (충돌 원천 차단)
    W.god = true;
    P.pos[1] = 10000;
    P.vel = [0, 0, 220];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    W.ashmCamActive = true;
    W.ashmCamTarget = m;
    W.ashmCamHoldT = 0;

    const activeAshms = W.ashms.filter((x) => x.alive);
    if (W.trainingStep === 0) {
      // 1단계(1발 단독 사격): CIWS 탄막에 의한 확정 요격 관찰용 내구도 보정
      m.forceCiwsIntercept = true;
      m.hp = 35;
    } else if (W.trainingStep === 1) {
      // 2단계(2발 연속 살보): 1번탄이 CIWS 화력을 끄는 사이 2번탄이 확정 돌파하여 격침하도록 보정
      if (activeAshms.length === 1) {
        m.forceCiwsIntercept = true;
        m.hp = 45;
      } else if (activeAshms.length >= 2) {
        m.hp = 9999;
        W.ashmCamTarget = m;
      }
    }
  }
  if (typeof applyStoreReleaseRollImpulse === 'function') applyStoreReleaseRollImpulse(P, ASHM.lb, (P.bombSide = -(P.bombSide || 1)), 0.65);
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.ashm++; call(W, 'BRUISER', '#5cf');
  msg(W, `${name} 발사 (HP ${m.hp}) - 목표 15km 반경 진입 시 능동 추적 및 종말 회피기동을 수행`, 3.5);
}

function stepAshmMissile(W, a, dt) {
  const S = a.spec || ASHM;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  spd = Math.min(S.speed, spd + S.accel * dt);

  // 지정 핑 또는 가장 가까운 적함과 15km 이내에 들어오면 자체 능동 레이더 가동
  let minShipDist = Math.hypot(a.waypoint[0] - a.pos[0], a.waypoint[2] - a.pos[2]);
  const ashmTargets = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of ashmTargets) {
    if (g.alive) minShipDist = Math.min(minShipDist, V.dist(a.pos, g.pos));
  }
  if (!a.active && minShipDist <= ASHM.seekerRange) {
    a.active = true;
    call(W, `${a.name} ACTIVE`, '#ff5');
  }

  // 자체 레이더 가동 시 15km 내 가장 가까운 함선 탐색 및 락온
  if (a.active && (!a.target || !a.target.alive)) {
    let best = null, bestD = ASHM.seekerRange;
    for (const g of ashmTargets) {
      if (!g.alive) continue;
      const d = V.dist(a.pos, g.pos);
      if (d <= bestD) { best = g; bestD = d; }
    }
    if (best) a.target = best;
  }

  // 시스키밍(해수면 밀착 비행) 및 종말 S자 회피기동(Jinking) 유도
  let tgtX, tgtZ, dTgt = Infinity;
  if (a.target && a.target.alive) {
    tgtX = a.target.pos[0]; tgtZ = a.target.pos[2];
    dTgt = Math.hypot(tgtX - a.pos[0], tgtZ - a.pos[2]);
  } else {
    tgtX = a.waypoint[0]; tgtZ = a.waypoint[2];
    dTgt = Math.hypot(tgtX - a.pos[0], tgtZ - a.pos[2]);
  }

  const groundY = Math.max(terrainH(a.pos[0], a.pos[2]), 0);
  const skimY = groundY + (S.skimAlt || ASHM.skimAlt);
  const altDiff = a.pos[1] - skimY;

  let aimPt;
  if (altDiff > 15 && dTgt > 2500) {
    // 1단계(급강하): 아직 시스키밍 고도보다 높으면, 목표 방향 전방 1.2km 지점의 해수면으로 즉시 내려꽂음
    const hDir = [ (tgtX - a.pos[0]) / (dTgt || 1), 0, (tgtZ - a.pos[2]) / (dTgt || 1) ];
    const diveLook = clamp(altDiff * 1.2, 400, 1200);
    aimPt = [a.pos[0] + hDir[0] * diveLook, skimY, a.pos[2] + hDir[2] * diveLook];
  } else {
    // 2단계(시스키밍 순항 & 종말 타격): 해수면 밀착 고도에 진입하면 수평을 유지하며 목표로 직행
    const finalY = dTgt > 2500 ? skimY : (a.target ? a.target.pos[1] + 4 : skimY);
    aimPt = [tgtX, finalY, tgtZ];
  }

  let wantDir = V.norm(V.sub(aimPt, a.pos));
  // 적함 3.6km 이내~450m 구간에서 CIWS 리드 사격을 흔드는 좌우 S자 회피기동 수행
  if (dTgt < (S.weaveRange || 3600) && dTgt > 450) {
    const env = clamp((dTgt - 450) / 1500, 0, 1);
    const wAng = Math.sin(a.t * (S.weaveFreq || 2.6) + (a.weavePhase || 0)) * (S.weaveDeg || 18) * D2R * env;
    wantDir = rotV(wantDir, [0, 1, 0], wAng);
  }

  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
  // 초기 급강하 중이거나 종말 회피 구간일 때는 선회력을 1.45배로 높여 해수면 충돌 없이 칼같이 수평 전환
  const maxTurn = ((altDiff > 15 || dTgt < 3600) ? ASHM.turn * 1.45 : ASHM.turn) * D2R * dt;
  dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 45) a.trail.shift();
  }

  // 함선 및 부상 잠수함 부위 명중 판정 (스윕 판정 + 반경 충돌)
  for (const g of ashmTargets) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 20) + ASHM.radius) {
      a.alive = false;
      if (W.stats && W.stats.hits) W.stats.hits.ashm++;
      W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
      hurt(W, g, S.dmg || ASHM.dmg, a.name);
      return;
    }
  }

  // 지면/해수면 충돌 또는 수명 종료
  if (a.pos[1] <= terrainH(a.pos[0], a.pos[2])) {
    a.alive = false;
    W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: false });
    return;
  }
  if (a.t > ASHM.life) { a.alive = false; msg(W, `${a.name} 연료 소진`, 2); }
}


// ---------- 장기·보스 임무 통합 체크포인트 저장/복원 및 브라우저 이어하기(localStorage) ----------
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
      hasSdb: !!P.hasSdb, hasGbu31: !!P.hasGbu31, hasAasm: !!P.hasAasm, hasAgm: !!P.hasAgm,
      hasKh59: !!P.hasKh59, hasKh69: !!P.hasKh69, hasKh29: !!P.hasKh29, hasKh47: !!P.hasKh47,
      hasAshm: !!P.hasAshm, hasKh31p: !!P.hasKh31p, hasAargm: !!P.hasAargm,
      hasAdmm: !!P.hasAdmm, hasBmlu: !!P.hasBmlu, hasUav45: !!P.hasUav45, uavType: P.uavType || null,
      hasTorpedo: !!P.hasTorpedo, hasAsroc: !!P.hasAsroc, hasB61: !!P.hasB61,
      hasRailgun: !!P.hasRailgun, railgunSpec: P.railgunSpec ? Object.assign({}, P.railgunSpec) : null,
      hasTls: !!P.hasTls, hasIepws: !!P.hasIepws, hasMpbm: !!P.hasMpbm,
      regenT: P.regenT, admmRegenT: P.admmRegenT, G: P.G, gTime: P.gTime, aoa: P.aoa, jamT: P.jamT,
      jamReady: P.jamReady ? P.jamReady.slice() : null,
      cmReady: P.cmReady ? P.cmReady.slice() : null,
      dircmReady: P.dircmReady ? P.dircmReady.slice() : null,
      iepwsReady: P.iepwsReady ? P.iepwsReady.slice() : null,
      iepwsT: P.iepwsT || 0,
      bombArms: (P.bombArms || []).slice(), bombSide: P.bombSide,
      gunAcc: P.gunAcc, side9: P.side9, gunHeat: P.gunHeat, gunLockT: P.gunLockT, gunOverheated: P.gunOverheated,
      sweep: P.sweep, sweepTarget: P.sweepTarget, sweepAutoMode: P.sweepAutoMode,
      tvcToggle: P.tvcToggle, abToggle: P.abToggle, kh29Pt: P.kh29Pt ? P.kh29Pt.slice() : null,
      sdbPts: (P.sdbPts || []).map((pt) => pt.slice()),
      subsys: P.subsys ? JSON.parse(JSON.stringify(P.subsys)) : null,
      pal: P.pal ? JSON.parse(JSON.stringify(P.pal)) : null,
      madActive: !!P.madActive, madSignal: P.madSignal || 0, madHoldT: P.madHoldT || 0,
      hasDropTank: !!P.hasDropTank, extFuel: P.extFuel || 0, jettisonDone: !!P.jettisonDone,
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
  W.kh59s = []; W.kh69s = []; W.kh29s = []; W.kh47s = []; W.ashms = []; W.kh31ps = []; W.admms = [];
  W.mpbms = []; W.mpbmBlasts = []; W.torpedoes = []; W.asrocs = []; W.subRailBeams = []; W.shShells = []; W.shShockwaves = [];
  W.altMissiles = []; W.bullets = []; W.decoys = []; W.fx = []; W.rwr = []; W.link = {};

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
  for (const fk of ['hasSdb', 'hasGbu31', 'hasAasm', 'hasAgm', 'hasKh59', 'hasKh69', 'hasKh29', 'hasKh47', 'hasAshm', 'hasKh31p', 'hasAargm', 'hasAdmm', 'hasBmlu', 'hasUav45', 'hasTorpedo', 'hasAsroc', 'hasB61', 'hasRailgun', 'hasTls', 'hasIepws', 'hasMpbm']) {
    if (fk in sp) P[fk] = !!sp[fk];
  }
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
  P.tvcToggle = sp.tvcToggle; P.abToggle = !!sp.abToggle; P.kh29Pt = sp.kh29Pt ? sp.kh29Pt.slice() : null;
  P.sdbPts = (sp.sdbPts || []).map((pt) => pt.slice());
  if (sp.subsys) P.subsys = JSON.parse(JSON.stringify(sp.subsys));
  if ('pal' in sp) P.pal = sp.pal ? JSON.parse(JSON.stringify(sp.pal)) : null;
  P.madActive = !!sp.madActive; P.madSignal = sp.madSignal || 0; P.madHoldT = sp.madHoldT || 0;
  P.hasDropTank = !!sp.hasDropTank; P.extFuel = sp.extFuel || 0; P.jettisonDone = !!sp.jettisonDone;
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


// ---------- Kh-31P 대레이더 미사일 (Anti-Radiation Missile, MiG-31BM 전용, key 6) ----------
// 적 함선(ship) 또는 지상 방공포대(sam)가 플레이어를 락온(LOCK)하고 있거나 플레이어에게 유도 중인 SAM 미사일의 발신원일 때
// 그 전파 발신원을 패시브 추적한다. 기수 기준 전방 ±75° 내 가장 가까운(혹은 기수 중앙에 가까운) 발신원을 자동 포착한다.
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
  if (best) return best;

  // 2) AGM-88G AARGM-ER 전용 다중모드(INS/GPS + 밀리미터파 능동 레이더 시커):
  //    적 레이더가 꺼져 있어도 전술 지도(M키) 지정 좌표 근처 표적이나 기수 전방(±65°)의 적 함선/SAM/사일로/대공포를 즉시 포착!
  if (P.hasAargm) {
    if (P.kh29Pt) {
      const dPin = V.dist(P.kh29Pt, P.pos);
      if (dPin <= S.range) {
        let nearG = null, nearD = 2500;
        for (const g of (W.ground || [])) {
          if (!g.alive) continue;
          const dg = Math.hypot(g.pos[0] - P.kh29Pt[0], g.pos[2] - P.kh29Pt[2]);
          if (dg < nearD) { nearG = g; nearD = dg; }
        }
        if (nearG) return nearG;
        return { alive: true, pos: P.kh29Pt.slice(), name: 'GPS 지정 좌표', isCoord: true };
      }
    }
    const aargmPool = [...(W.ground || []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
    for (const g of aargmPool) {
      if (!g.alive) continue;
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
  const m = {
    id: ++_id, type: P.hasAargm ? 'aargm' : 'kh31p', name: S.name, spec: S, owner: P,
    hp: S.hp, hpMax: S.hp, radius: 4, hitRadius: S.hitRadius,
    weavePhase: rnd() * Math.PI * 2,
    pos: V.madd(V.madd(P.pos, P.f, 8), P.u, -1.0),
    vel: V.madd(P.vel, P.f, 45 + (typeof calcSupersonicLaunchBonus === 'function' ? calcSupersonicLaunchBonus(P.ac, V.len(P.vel), P.pos[1]).bonusVel : 0)),
    target: tgt, lastKnownPos: tgt.pos.slice(), emitting: true,
    t: 0, alive: true, trail: []
  };
  if (!W.kh31ps) W.kh31ps = [];
  W.kh31ps.push(m); P.st.kh31p--;
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  call(W, `MAGNUM (${S.name} AWAY)`, '#ff5');
  msg(W, `${S.name} 발사! [${tgt.name || (tgt.kind ? tgt.kind.toUpperCase() : 'TGT')}] 초음속 다중모드 추적 개시`, 3.5);
}

function stepKh31pMissile(W, a, dt) {
  const S = a.spec || KH31P;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  spd = Math.min(S.speed, spd + S.accel * dt);

  const P = W.player;
  // 발신원이 살아있고 전파를 방사 중이거나 AGM-88G AARGM-ER(INS/GPS + 능동 밀리미터파 레이더 시커)이면 실시간 위치를 지속 갱신
  if (a.target && a.target.alive) {
    a.emitting = (a.type === 'aargm') || isEmitterLockingPlayer(W, a.target, P) || a.target.state === 'SEARCH' || a.target.state === 'LOCK';
    if (a.emitting) a.lastKnownPos = a.target.pos.slice();
  } else {
    a.emitting = false;
  }

  const aimBase = (a.target && a.target.alive && a.emitting) ? a.target.pos : a.lastKnownPos;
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

  // 좌표 지정 발사 시 목표 좌표 도달 판정
  if (a.target && a.target.isCoord && V.dist(a.pos, a.lastKnownPos) <= S.radius) {
    a.alive = false;
    W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
    let hitC = 0;
    for (const o of W.ground) {
      if (o.alive && V.dist(o.pos, a.pos) <= S.radius * 2.2) { hurt(W, o, S.dmg, S.name); hitC++; }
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
      hurt(W, g, S.dmg, S.name);
      // 주변 밀집 대공포(AAG)에도 파편 스플래시 피해 부여
      for (const o of W.ground) {
        if (o !== g && o.alive && V.dist(o.pos, g.pos) <= S.radius * 2.2) {
          hurt(W, o, S.dmg * 0.5, S.name);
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


// ---------- 인게임 시나리오 무전(Radio Comms) 큐 및 상황별 자동 트리거 ----------
function triggerScenarioEvent(W, eventKey, clearExisting) {
  if (!W || W.isTraining || typeof SCENARIO === 'undefined') return;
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
  if (!W || W.isTraining || typeof SCENARIO === 'undefined') return;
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




// ---------- X-40 NIGHTMARE EML 레일건 (5초 조준 + 3점사 + 60초 쿨다운, 30km STT 리드 추적) ----------
// sim.js — calcRailgunAimDir 교체 (AI 발사 시 예측 지점에서 미세하게 비껴간 각도 조준)
function getRailgunSpec(u) {
  return (u && (u.railgunSpec || (u.ac && u.ac.railgunSpec))) || RAILGUN;
}

function ensureRailgunState(u, RSPEC) {
  const ch = (RSPEC && RSPEC.charges > 1) ? RSPEC.charges : 1;
  if (!u.rg) {
    u.rg = {
      state: 'IDLE', timer: 0, burstLeft: 0, burstT: 0, cd: 0,
      chargeCds: ch > 1 ? Array(ch).fill(0) : null,
      barrelSide: -1,
      aimDir: (u.f || [0, 0, 1]).slice(),
    };
  } else if (ch > 1 && (!Array.isArray(u.rg.chargeCds) || u.rg.chargeCds.length !== ch)) {
    u.rg.chargeCds = Array(ch).fill(0);
    if (u.rg.barrelSide == null) u.rg.barrelSide = -1;
  }
  return u.rg;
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
  const hasReadyCharge = Array.isArray(rg.chargeCds) ? rg.chargeCds.some((c) => c <= 0) : (rg.cd <= 0);
  if (!hasReadyCharge) {
    const rem = Array.isArray(rg.chargeCds) ? Math.min(...rg.chargeCds) : rg.cd;
    msg(W, `${RSPEC.name} 냉각·재장전 중 (${rem.toFixed(1)}s 남음)`, 1.5);
    return;
  }
  if (rg.state !== 'IDLE') {
    msg(W, `${RSPEC.name} 조준·차징 진행 중입니다`, 1.2);
    return;
  }
  const t = sttLockedTarget(P);
  if (t && V.dist(t.pos, P.pos) > RSPEC.range) {
    msg(W, `${RSPEC.name}: 사거리 초과 (${(RSPEC.range / 1000).toFixed(0)}km 이내 표적 필요)`, 2);
    return;
  }
  rg.state = 'CHARGE';
  rg.timer = RSPEC.chargeT;
  rg.aimDir = t ? calcRailgunAimDir(P, t) : P.f.slice();
  const barrelTag = RSPEC.twinBarrels ? (rg.barrelSide < 0 ? ' [L-BARREL]' : ' [R-BARREL]') : '';
  call(W, `${RSPEC.name.toUpperCase()}${barrelTag} CHARGING (${RSPEC.chargeT.toFixed(2)}s)`, '#ff4a4a');
  msg(W, `${RSPEC.name}${barrelTag} 차징 개시 — ${RSPEC.chargeT.toFixed(2)}초 후 ${RSPEC.burstCnt > 1 ? RSPEC.burstCnt + '점사' : '단발(DMG ' + RSPEC.directDmg + ')'} 발사합니다!`, 2.2);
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
    impactPts: Array.isArray(opts.impactPts) ? opts.impactPts.slice() : [],
    owner: opts.owner || null,
    seed: (Math.random() * 1000) | 0,
  };
  W.fx.push(fxObj);
  return fxObj;
}

function fireRailgunShot(W, shooter, aimDir) {
  if (shooter && shooter.side === 1 && isTestCeasefire(W)) return;
  const RSPEC = getRailgunSpec(shooter);
  let p0 = V.madd(shooter.pos, shooter.f, 10);
  if (RSPEC.twinBarrels && RSPEC.barrelOffset) {
    const side = (shooter.rg && shooter.rg.barrelSide) ? shooter.rg.barrelSide : -1;
    p0 = V.madd(p0, shooter.r || [1, 0, 0], side * RSPEC.barrelOffset);
  }
  const p1 = V.madd(p0, aimDir, RSPEC.range);
  const acId = (shooter && ((shooter.ac && (shooter.ac.key || shooter.ac.id)) || shooter.ace)) || '';
  let rgScale = 1.0, rgPalette = 'eml_cyan', rgDur = 1.7;
  if (acId === 'pwmk1' || (RSPEC.name && RSPEC.name.includes('코디움'))) {
    rgScale = 1.45; rgPalette = 'cordium_orange'; rgDur = 2.1;
  } else if (acId === 'cfa44' || RSPEC.twinBarrels) {
    rgScale = 1.15; rgPalette = 'cfa_gold'; rgDur = 1.9;
  }
  const fxObj = emitRailgunFx(W, { p0, p1, scale: rgScale, palette: rgPalette, dur: rgDur, owner: shooter });
  triggerRailgunShake(W, p0, rgScale, shooter.kind === 'player');
  if (shooter.kind === 'player' && W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;

  const pool = shooter.side === 0 ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])] : [W.player];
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

    if (dist <= RSPEC.directR + (A.radius || 6)) {
      if (A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, aimDir).ok) {
        hurt(W, A, RSPEC.directDmg, `${RSPEC.name} (직격)`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, p0, aimDir);
        continue;
      }
      if (shooter.kind === 'player') {
        recordPlayerDmg(A, 'gun', RSPEC.directDmg);
        if (W.stats && W.stats.hits) W.stats.hits.aam++;
        W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= RSPEC.directDmg };
      }
      fxObj.impactPts.push({ pos: A.pos.slice(), big: true, scale: rgScale });
      hurt(W, A, RSPEC.directDmg, `${RSPEC.name} (직격)`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, p0, aimDir);
      W.fx.push({ type: 'boom', pos: A.pos.slice(), t: 0, big: true });
      if (A.kind === 'player') call(W, `RAILGUN DIRECT HIT (-${RSPEC.directDmg})`, '#ff2222');
    } else if (dist <= RSPEC.grazeR + (A.radius || 6)) {
      if (A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, aimDir).ok) continue;
      if (shooter.kind === 'player') {
        recordPlayerDmg(A, 'gun', RSPEC.grazeDmg);
        if (W.stats && W.stats.hits) W.stats.hits.aam++;
        W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= RSPEC.grazeDmg };
      }
      fxObj.impactPts.push({ pos: closestPt.slice(), big: false, scale: rgScale * 0.72 });
      hurt(W, A, RSPEC.grazeDmg, `${RSPEC.name} (충격파 스침)`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, p0, aimDir);
      if (A.kind === 'player') {
        A.w[2] += rsym(2.5);
        call(W, `RAILGUN GRAZE (-${RSPEC.grazeDmg})`, '#ffaa33');
      }
    }
  }
}

function stepRailgun(W, u, dt) {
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
  }

  const tgt = u.kind === 'player' ? sttLockedTarget(u) : W.player;

  if (u.kind === 'player' && !u.onGround && tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) {
    const activeAim = (u.wsel === 0 && rg.cd <= 0) || rg.state === 'CHARGE' || rg.state === 'BURST';
    if (activeAim) {
      const leadDir = calcRailgunAimDir(u, tgt);
      const angErr = V.angle(u.f, leadDir);
      const maxCone = (RSPEC.assistConeDeg || 28) * D2R;
      if (angErr > 1e-4 && angErr <= maxCone) {
        const pullRate = (rg.state === 'CHARGE' || rg.state === 'BURST' ? (RSPEC.assistRate || 0.12) * 1.35 : (RSPEC.assistRate || 0.12)) * dt;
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

  if (rg.state === 'CHARGE') {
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
      rg.burstT = 0;
      rg.biasSeed = null;
    }
  } else if (rg.state === 'BURST') {
    rg.burstT -= dt;
    if (rg.burstT <= 0 && rg.burstLeft > 0) {
      if (u.kind === 'player' && tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) {
        rg.aimDir = calcRailgunAimDir(u, tgt);
      }
      fireRailgunShot(W, u, rg.aimDir);
      rg.burstLeft--;
      rg.burstT = RSPEC.burstGap;
      if (rg.burstLeft <= 0) {
        rg.state = 'IDLE';
        if (Array.isArray(rg.chargeCds)) {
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
}

// ---------- 미션 5.5 MOON 11 (X-40 NIGHTMARE) 전용 등장 컷신 (AC8 M26 쇼츠 오마주: 수직 급강하 & 레일건 섬광 -> 초고속 풀업 -> 성층권 수직 상승) ----------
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



// ---------- 미션 5.5 아군 증원 편대 합류 연출 컷신 (스트라이더 / 가루다 / 조커) ----------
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

// ---------- CFA-44 전용: ADMM (12채널 스마트 탄수 배분 + 상하 수직 콜드런치) & UAV-45 Malebolge 사출 ----------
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
      W.hitSeq++; W.hitInfo = { t: W.t, kill: !T.alive };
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

// UAV-45 말레볼제 전용 자율 표적 획득: 편대 명령(W.order)과 무관하게 사출 직후 시야(FOV)에서 가장 먼저 보이는 적부터 즉시 물고 교전!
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

// UAV-45 Malebolge (CFA-44, 2기) 및 X-40 Wing-Unit TLS UAV (X-40, 4기) 공중 사출
function deployUav45(W) {
  const P = W.player; if (!P || !P.alive) return;
  const isX40Tls = P.uavType === 'x40tls' || (P.ac && P.ac.key === 'x40');
  const spec = (isX40Tls && typeof X40_TLS_UAV_SPEC !== 'undefined') ? X40_TLS_UAV_SPEC : UAV45_SPEC;
  if ((P.st.uav45 || 0) <= 0) {
    msg(W, isX40Tls
      ? `${spec.name}: 이미 ${spec.maxCount}기를 모두 사출했습니다 (저출력 TLS 자율 교전 중)`
      : 'UAV-45 Malebolge: 이미 2기를 모두 사출했습니다 (명령 무관 시야 내 적 자율 교전 중)', 2);
    return;
  }
  if (!W.wingmen) W.wingmen = [];
  const count = P.st.uav45;
  const assigned = new Set();
  for (let i = 0; i < count; i++) {
    const side = (i % 2 === 0) ? -1 : 1;
    const latOff = isX40Tls ? (i < 2 ? 16 : 28) : 18;
    const vOff = isX40Tls ? (i < 2 ? -1.8 : 1.6) : -2.5;
    const spawnPos = V.add(P.pos, V.add(V.mul(P.r, side * latOff), V.mul(P.u, vOff)));
    const idx = W.wingmen.length;
    const uav = mkWingman(idx, spawnPos, V.madd(P.vel, P.r, side * 12), 'f16');
    uav.isUav45 = true;
    uav.isX40TlsUav = isX40Tls;
    uav.uavSpec = spec;
    uav.autonomousSightHunt = true; // 편대 명령(HOLD 등)과 무관하게 시야 내 표적 자율 추적
    uav.ace = '16';
    uav.code = isX40Tls ? `TLS-UAV-${i + 1}` : `UAV-${i + 1}`;
    uav.model = isX40Tls ? (spec.model || 'x40uav') : 'f16';
    uav.hp = uav.hpMax = spec.hp;
    uav.gMax = spec.gMax || 28;
    uav.fuel = uav.fuelMax = spec.fuelLb;
    if (isX40Tls) {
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
  if (isX40Tls) {
    call(W, `X-40 WING-UNIT TLS UAV x${count} DEPLOYED!`, '#ff6a8a');
    msg(W, `X-40 윙 유닛 저출력 TLS UAV ${count}기 사출 완료! (HP ${spec.hp} · ${spec.gMax}G 초고기동 · 장탄 무제한 저출력 TLS ${spec.tlsDps} DPS 자율 교전!)`, 5);
  } else {
    call(W, 'UAV-45 MALEBOLGE DEPLOYED — AUTONOMOUS HUNT!', '#6cf');
    msg(W, 'UAV-45 말레볼제 2기 사출 완료! (편대 명령과 무관하게 사출 직후 시야에서 가장 먼저 보이는 적부터 자율 추적·격멸합니다!)', 5);
  }
}

// [보조 훅] main.js의 구버전 무기 슬롯 검사에서 6번(ADMM) / 7번(UAV-45) 선택이 차단되는 경우를 자동으로 우회·복구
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


// ---------- 미션 6: AAS (Aerial Arsenal Ship, 전폭 1.1km) 빌드, MQ-101 무인기 사출 패턴 및 물리·무장 스텝 ----------
function aasToWorld(aas, rel) {
  return V.add(aas.pos, V.add(V.add(V.mul(aas.r, rel[0]), V.mul(aas.u, rel[1])), V.mul(aas.f, rel[2])));
}

// AAS 주익 하부 도킹 베이에서 MQ-101 무인 전투기 편대 수직 콜드런치 사출
// mode: 'PERIODIC' (정기 편대 사출: 헌터+실드 혼합) | 'EMERGENCY' (부위 피격 대응 긴급 사출) | 'OVERDRIVE' (코어 노출 시 최후의 대편대 사출)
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
    const e = mkEscort(code, gp, idx % 2 ? 1 : -1, [0, 0, -1]);
    e.hfwd = [0, 0, -1]; e.hside = [1, 0, 0]; e.hunt = true; e.hpMax = e.hp;
    W.escorts.push(e);
  });

  msg(W, 'SP1 정의와 자유: 전폭 1.1km 공중전함 AAS의 주 프로펠러(2기·1회 재생)와 보조 프로펠러(6기)를 모두 파괴해 하부 코어를 개방하라! (MQ-101 무인기 사출 주의)', 9);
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


// =====================================================================
// 미션 7: 초대형 잠수항공모함 '알리콘(ALICORN)' 빌드, 어뢰/VL-ASROC 유도, 착륙 재보급·재이륙 및 3페이즈 보스 스텝
// =====================================================================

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

// L키: 플레이어 판단 하에 MAD 자기탐색장치 가동/중단 토글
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

// 알리콘 위치 최종 확정 처리 (MAD 저속·저공 측정 완료 또는 어뢰 음향 포착 시 호출)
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

// 남서쪽 지상기지에서 일정 시간마다 아군 대잠초계기(세이렌 편대) 이륙 및 탐색 해역 선회·탐색망 축소 가속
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

//潜항/부상 페이즈에 맞춰 착륙(지상 활주로) 또는 착함(항모) 즉시 무장 교체 및 재이륙(TAKEOFF) 페이즈 전환
function applyMission7PhaseResupplyAndTakeoff(W, p, baseKind, noRepair) {
  const sub = W.sub;
  // 2페이즈 이상(한 번이라도 강제 부상 완료 후)이고 밸러스트가 남아서 일시 잠항 중이 아닐 때는 공대지·대함 타격 무장으로 보급,
  // 1페이즈(초기 잠항 중)에는 경어뢰 + VL-ASROC 대잠 무장으로 보급!
  const isSurfaceLoadout = !!(sub && sub.phase >= 2);
  const list = getMission7Loadouts(p.ac, isSurfaceLoadout);
  const L = list[0];

  p.st = loadoutStores(p.ac, L);
  p.maxAim9 = L.aim9 || 0;
  p.hasGunPod = !!L.gunPod;
  p.stealthLock = p.ac.stealthLock ? p.ac.stealthLock + (p.hasGunPod ? GAU22_POD.stealthPenalty : 0) : 0;
  p.hasTorpedo = !!L.torpedo;
  p.hasAsroc = !!L.asroc;
  p.asrocCd = 0;
  p.bombType = L.bomb || null;
  p.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
  p.hasSdb = !!(L.sdb || L.gbu31 || L.gbu32 || L.aasm);
  p.hasGbu31 = !!(L.gbu31 || L.gbu32 || L.aasm);
  p.hasGbu32 = !!L.gbu32;
  p.hasAasm = !!L.aasm;
  p.hasAgm = !!L.agm;
  p.agmKind = L.agmKind || null;
  p.hasKh59 = !!L.kh59;
  p.hasKh69 = !!(L.kh69 || L.scalp);
  p.hasScalp = !!L.scalp;
  p.hasKh29 = !!L.kh29;
  p.hasKh47 = !!L.kh47;
  p.hasAshm = !!L.ashm;
  p.hasKh31p = !!(L.kh31p || L.aargm);
  p.hasAargm = !!L.aargm;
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
  p.slot6Mode = (L.admm || L.bmlu) ? 'ADMM' : (L.mpbm ? 'MPBM' : L.agm ? 'AGM' : L.kh29 ? 'KH29' : (L.kh31p || L.aargm) ? 'KH31P' : 'ASROC');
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

// 5번 슬롯: 현대식 음향 유도 경어뢰 투하 (Mk.54 / APR-3E)
function dropTorpedo(W) {
  const P = W.player; if (!P || !P.alive) return;
  const tName = torpedoName(P.ac);
  if ((P.st.torpedo || 0) <= 0) { msg(W, `${tName} 소진 (기지/항모 착륙으로 재보급 가능)`, 1.8); return; }
  if (P.onGround) { msg(W, '지상/갑판에서는 어뢰를 투하할 수 없습니다', 1.5); return; }

  const s = bombReleaseState(P);
  if (!W.torpedoes) W.torpedoes = [];
  W.torpedoes.push({
    id: ++_id,
    name: tName,
    owner: P,
    state: 'AIR',              // 'AIR' (낙하 중) -> 'WATER' (입수 후 수중 음향 유도)
    fromAsroc: false,
    chute: false,
    pos: s.pos,
    vel: s.vel,
    locked: false,
    t: 0,
    waterT: 0,
    alive: true,
    trail: [],
  });
  if (typeof applyStoreReleaseRollImpulse === 'function') applyStoreReleaseRollImpulse(P, TORPEDO_SPEC.lb, P.bombSide || 1, 0.55);
  P.st.torpedo--;
  P.bombSide = -P.bombSide;
  W.stats.launched++;
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.bomb++;
  call(W, `TORPEDO AWAY (${tName})`, '#5cf');
  msg(W, `${tName} 투하! 해수면 입수 지점 반경 ${(TORPEDO_SPEC.acqRadius / 1000).toFixed(1)}km 내 잠수함을 자동 음향 추적합니다`, 3);
}

// 6번 슬롯: AN/ASQ-233 VL-ASROC 유도장비 (맵 외곽 아군 구축함에서 로켓 비래 -> 목표 상공 낙하산 경어뢰 투하)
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

// 잠항 중 어뢰 피탄 시 수중에서 SLUAV(Submarine-Launched UAV) 편대 고각 사출 (시작 속력 마하 0.4, 고도 200m까지 급상승 후 비행 개시!)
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

// 알리콘 SLUAV 수중 사출 직후 고도 200m 도달 전까지 마하 0.4 고각 상승 부스트 단계 제어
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

// 부상 중 2분(120초)마다 잠수함 비행갑판에서 라팔(Rafale) 함재기 편대 발함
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

// 경어뢰 공중 낙하 -> 해수면 입수 -> 수평 1.5km 반경 내 잠수함 자동 음향 유도 및 명중 처리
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

// 잠수함 부상 상태 전환 (부위 활성화)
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

// 1페이즈 잠항 체력 소진 -> 2페이즈 강제 부상!
function triggerSubForcedSurface(W) {
  const sub = W.sub;
  if (!sub) return;
  sub.phase = 2;
  sub.cycleTimer = MISSION7.surfaceDuration; // 1분 10초(70초) 부상 유지
  sub.rafaleTimer = 10.0;
  setSubSurfacedState(W, true);
  W.phase = 'SUB_SURFACE';
  for (let k = -2; k <= 2; k++) {
    W.fx.push({ type: 'boom', pos: [sub.pos[0], 6, sub.pos[2] + k * 70], t: 0, big: true });
  }
  call(W, 'ALICORN FORCED TO SURFACE — DESTROY BALLAST TANKS!', '#7dff8a');
  msg(W, '알리콘 강제 부상! 남서쪽 활주로 또는 남동쪽 항모(함재기)에 착륙해 부상 타격 무장으로 재보급하고 밸러스트 탱크 4기를 파괴하십시오!', 7);
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'forcedSurface', true);
  if (typeof saveCheckpoint === 'function') {
    saveCheckpoint(W, '알리콘 강제 부상 (Phase 2 밸러스트 공략)', { resupplyOnLoad: true, persistent: true });
  }
}

// 밸러스트 탱크 4기 전원 파괴 -> 카메라가 잠수함 주위를 돌면서 거대 레일건이 포신을 들어올리는 컷신!
function startSubCannonCutscene(W) {
  const sub = W.sub;
  if (!sub) return;
  W.phase = 'CUTSCENE';
  sub.submerged = false;
  sub.pos[1] = 0;

  const camPos = [sub.pos[0] + 360, 115, sub.pos[2]];
  const lookAt = [sub.pos[0], 24, sub.pos[2] - 20];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'sub_cannon',
    mode: 'sub_cannon_intro',
    t: 0,
    dur: 7.0,
    cam: { pos: camPos, f: cf, r: cr, u: cu },
  };
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'cannonCutscene', true);
  // SP2 알리콘: 1·2페이즈 무음 유지 후 주포 상승 컷신 시작 시 Hero of the Comberth Harbor 재생 개시
  // (이후 번역 가사 대사 출력 시 BGM.onRadioLine이 합창 타임스탬프로 자동 싱크)
  if (typeof BGM !== 'undefined') {
    BGM.playTrack('hero_of_comberth_harbor', { startTime: 0, fadeIn: 1.0, restart: true });
  }
  stepSubCannonCutscene(W, 0);
}

function stepSubCannonCutscene(W, dt) {
  const cs = W.cutscene, sub = W.sub;
  if (!cs || !sub) return;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);

  // 1) 카메라가 잠수함 주위를 360도 선회
  const ang = -Math.PI * 0.35 + (cs.t / cs.dur) * Math.PI * 1.45;
  const dist = 340 - Math.sin((cs.t / cs.dur) * Math.PI) * 75;
  const camH = 85 + Math.sin((cs.t / cs.dur) * Math.PI) * 55;
  const camPos = [
    sub.pos[0] + Math.cos(ang) * dist,
    camH,
    sub.pos[2] + Math.sin(ang) * dist,
  ];
  const lookAt = subToWorld(sub, [0, 26, -35]);
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
  const cu = V.cross(cf, cr);
  cs.cam = { pos: camPos, f: cf, r: cr, u: cu };

  // 2) 거대 레일건 포신이 서서히 0도 -> 38도로 들어올려짐
  const raiseFrac = clamp((cs.t - 1.0) / 4.8, 0, 1);
  const smooth = raiseFrac * raiseFrac * (3 - 2 * raiseFrac);
  sub.cannonPitch = smooth * 38;

  if (cs.t >= cs.dur) {
    W.cutscene = null;
    sub.phase = 3;
    sub.cannonPitch = 38;
    W.phase = 'SUB_CANNON';
    setSubSurfacedState(W, true); // 파괴되지 않은 모든 무장 유지 + 추가 대공포 2문 및 레일건 하부 코어 활성화!
    call(W, 'PHASE 3: RAIL CANNON DEPLOYED — STRIKE LOWER CORE!', '#ff2255');
    msg(W, '레일건 페이즈 돌입! 증설 대공포 2문이 추가 전개되었습니다 — 초대형 레일건 하부 구동부(4,500HP)를 타격해 격침하십시오!', 7);
    if (typeof saveCheckpoint === 'function') {
      saveCheckpoint(W, '밸러스트 완파 · 거대 레일건 전개 (Phase 3)', { resupplyOnLoad: true, persistent: true });
    }
  }
}

// 미션 7 아군 항모(PTOS 엔터프라이즈) 24노트 기동 + 착함 플레이어 갑판 동기화 + 자체 방공망(ESSM & CIWS)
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


// =====================================================================
// 초회차 & ?firstplay 상황 조우형 슬로모션 튜토리얼 감지 및 진행 제어
// =====================================================================
function startTutorial(W, key, refObj) {
  if (!W || typeof TUTORIAL_DEFS === 'undefined' || !TUTORIAL_DEFS[key]) return false;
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

// 전 난이도 공통: 에이스·정예 편대·일반 전투기 시그니처 기동 최초 조우 시 슬로모션 튜토리얼 (이미 본 기동은 재표시 안 함)
function triggerSignatureHint(W, key, refObj) {
  if (!W || W.over || W.cutscene || W.tutorial) return false;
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
  if (W.over || W.cutscene || !W.player || !W.player.alive) {
    W.tutorial = null;
    return;
  }
  tut.totalT += realDt;
  tut.stepT += realDt;
}

function checkSituationalTutorials(W) {
  if (!W || W.isTraining || W.over || W.cutscene || W.tutorial || W.mission === 11) return;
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


// =====================================================================
// 10초 전술 블랙박스(Flight Recorder) & 복합 피격 원인 분석(Tactical AAR)
// =====================================================================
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

// 기체 역할군 및 BFM 상성 메타데이터 판별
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

// 내 기체와 적 기체 간의 도그파이트 체급·상성 비교 (다단계 난이도 티어 포함)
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
      burning: m.t <= (m.w.burn || 6),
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
      burning: m.t <= (m.w.burn || 6),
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

// =====================================================================
// 적기 격추 순간의 10초 교전 기하학 + 장기 교전 누적 원장(Ledger) + 희소성·난이도 기반 우선순위 판정
// =====================================================================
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
  const isIrKill = wpnType === 'aim9' || wpnType === 'aim9m' || wpnType === 'mica_ir' || wpnType === 'mica_ir_ng' || /\(IR\)/.test(String(src));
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

// =====================================================================
// 승리(MISSION CLEAR) 시 전술 블랙박스 하이라이트 & 운용 효율 통합 리포트 생성
// =====================================================================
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

// =====================================================================
// 패배(DEAD / FAIL) 시 초정밀 블랙박스 원인 분석 (CFIT vs 실속 vs 기체 상성 완벽 분리)
// =====================================================================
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


// =====================================================================
// Tu-22M3 후방 60도 GSh-23 (GSh-2-23) 방어 터렛 시스템 (자동/OFF/수동 조작 + 조기 재장전 + 미세 조준보정)
// =====================================================================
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

// 터렛 기준 좌표계: 정면이 기체 후미(-P.f), 우측이 -P.r (후방 카메라 화면 우측과 일치), 상방이 P.u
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

// 4번 키: 후방 터렛 AUTO <-> OFF 온오프 토글 (MANUAL 중 누르면 AUTO로 복귀)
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

// + 키 (Equal / NumpadAdd): 수동 조작 모드 토글 (화면이 자동으로 Tu-22M3 후방 화면으로 바뀌고 기체는 자동 수평 비행)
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

// U 키 (비행 중): 조기 재장전 (잔탄이 200발 남았더라도 플레이어 재량으로 즉시 35초 재장전 개시 -> 600발 만재 복구)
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
  if (!P || !P.alive || !P.ac || !P.ac.hasRearTurret) return;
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


// =====================================================================
// 부위별 계통 손상(Subsystem Damage) 엔진 & 항모 광학착함유도장치(IFLOLS) · 와이어 1~5 / 볼터 판정
// =====================================================================
const SUBSYS_KEYS = ['radome', 'cockpit', 'wingL', 'wingR', 'fuselage', 'engL', 'engR', 'computer'];
const SUBSYS_LABELS = {
  radome: '레이돔(RADAR)',
  cockpit: '콕핏(PILOT)',
  wingL: '좌측 주익(L-WING)',
  wingR: '우측 주익(R-WING)',
  fuselage: '중앙 동체(FUSELAGE)',
  engL: '좌측 엔진(L-ENG)',
  engR: '우측 엔진(R-ENG)',
  computer: '비행·무장 컴퓨터(FCS)',
};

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
    };
  }
  return P.subsys;
}

function repairAllSubsystemsExceptCockpit(P) {
  const sys = initSubsystems(P);
  if (!sys) return;
  for (const k of ['computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR']) {
    const pt = sys[k];
    if (pt) { pt.dmg = 0; pt.ratio = 0; pt.sev = 0; pt.dead = false; }
  }
  P.hp = Math.max(1, Math.round(P.ac.hp * (1 - sys.cockpit.ratio)));
}

function addSubsysDmg(W, P, key, amount) {
  const sys = initSubsystems(P);
  if (!sys || amount <= 0) return;
  const singleEng = isSingleEngineAc(P.ac);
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
      const liftOk = isLiftingBodyAc(P.ac);
      call(W, `${key === 'wingL' ? 'LEFT' : 'RIGHT'} WING SEVERED!`, '#ff2222');
      msg(W, liftOk
        ? `${SUBSYS_LABELS[key]} 완파(절단)! 리프팅 바디 기체입니다 — FCS ON 및 255kt 이상 고속을 유지하면 스핀을 억제하고 생환할 수 있습니다!`
        : `${SUBSYS_LABELS[key]} 완파(절단)! 비대칭 양력 상실로 급격한 스핀 추락에 들어갑니다!`, 5);
    } else if (key === 'engL' || key === 'engR') {
      call(W, `${key === 'engL' ? 'LEFT' : 'RIGHT'} ENGINE DESTROYED!`, '#ff5533');
      msg(W, `${SUBSYS_LABELS[key]} 완파! 단발 추력 비행 및 비대칭 요잉이 발생합니다!`, 4);
    } else if (key === 'computer') {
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
      let wSum = 0;
      for (const k of Object.keys(centers)) {
        const c = centers[k];
        const distSq = Math.pow(lx - c[0], 2) + Math.pow(ly - c[1], 2) + Math.pow(lz - c[2], 2) + 6.0;
        const w = (k === 'cockpit' ? 0.45 : 1.0) / distSq;
        weights[k] = w;
        wSum += w;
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
        primary = lx < 0 ? 'engL' : 'engR';
      } else {
        primary = 'fuselage';
      }

      const isBullet = /기총|AAG|CIWS|GSh|M61|GAU|GIAT|펄스 레이저/.test(String(src));
      if (isBullet) {
        addSubsysDmg(W, P, primary, amt * 0.92);
        if (primary !== 'fuselage') addSubsysDmg(W, P, 'fuselage', amt * 0.18);
      } else {
        addSubsysDmg(W, P, primary, amt * 0.78);
        addSubsysDmg(W, P, 'fuselage', amt * 0.32);
        if (primary === 'engL' || primary === 'engR') {
          addSubsysDmg(W, P, primary === 'engL' ? 'wingL' : 'wingR', amt * 0.25);
        } else if (primary === 'radome') {
          addSubsysDmg(W, P, 'cockpit', amt * 0.22);
        }
      }
    }
  }

  // 새로운 피해 발생 시 1단계 보급 플래그 리셋(기지 착륙 시 수리 가능하도록)
  sys.rearmDone = false;
  const coreRem = Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
  P.hp = Math.max(1, Math.round(P.ac.hp * coreRem));

  if (sys.cockpit.dead) {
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

// ---------- 항모 착함 광학유도장치(IFLOLS) 계산 및 1~5번 어레스팅 와이어 / 볼터(BOLTER) 판정 ----------
function getActiveCarrierPos(W) {
  if (!W) return null;
  if (W.mission === 5.5 && typeof MISSION45 !== 'undefined') return MISSION45.carrierPos;
  if (W.mission === 8 && W.carrier && W.carrier.alive) return W.carrier.pos;
  return null;
}

// 3번 와이어(OK 3-WIRE) 착함 성공 시 현재 장착한 모든 마스터리 무장 계열에 포인트 +1 지급!
function awardEquippedWeaponMasteryBonus(W, P, bonusPts) {
  if (!P || !P.ac || !bonusPts) return [];
  if (typeof MASTERY_CFG === 'undefined' || !MASTERY_CFG.count || typeof MASTERY_KILLS === 'undefined') return [];
  const equippedFams = new Set();
  if (P.slot1 === 'mica_ir' || P.slot1 === 'mica_ir_ng') equippedFams.add('mica_ir');
  if (P.slot2 === 'mica_em' || P.slot2 === 'mica_em_ng') equippedFams.add('mica_em');
  else if (P.slot2 === 'aim120d' || (P.st && P.st.aim120 > 0) || (P.ac.loadouts && P.ac.loadouts[0] && P.ac.loadouts[0].aim120 > 0)) equippedFams.add('aim120');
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
    { num: 1, relDist: -250, snapR: 28, label: '1-WIRE (LOW / RAMP RISK)', col: '#ffaa44', fuselageDmgRatio: 0.16, decelRate: 88, timeMul: 1.0, masteryBonus: 0 },
    { num: 2, relDist: -170, snapR: 28, label: '2-WIRE (FAIR PASS)',       col: '#7dff8a', fuselageDmgRatio: 0.00, decelRate: 88, timeMul: 1.0, masteryBonus: 0 },
    { num: 3, relDist: -90,  snapR: 30, label: '★ OK 3-WIRE! (TARGET WIRE)', col: '#ffd24a', fuselageDmgRatio: 0.00, decelRate: 92, timeMul: 0.5, masteryBonus: 1 },
    { num: 4, relDist: -10,  snapR: 28, label: '4-WIRE (FAIR PASS)',       col: '#7dff8a', fuselageDmgRatio: 0.00, decelRate: 88, timeMul: 1.0, masteryBonus: 0 },
    { num: 5, relDist:  70,  snapR: 30, label: '5-WIRE (LONG / SLOW STOP)', col: '#55d8ff', fuselageDmgRatio: 0.00, decelRate: 46, timeMul: 1.0, masteryBonus: 0 },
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


// =====================================================================
// 비상 무장 투하(Emergency Jettison — J키 길게 누르기) & 외부 보조 연료탱크(Drop Tanks) &
// 지형추적 레이더(TFR — Su-24M / Su-34 / 가상 기체 X-40 · CFA-44 · PW-Mk.I 전용, AGL 100m 자동 유지 + 휘어지는 최적 진입 띠)
// =====================================================================
function hasJettisonableStores(p) {
  if (!p || !p.st) return false;
  if (p.hasDropTank) return true;
  const st = p.st;
  // 가상 기체 특수 무장(ADMM, BML-U, UAV-45, EML 레일건)은 기체 통합 특수 체계이므로 제티슨(비상 투하) 대상에서 제외!
  const nonAaKeys = ['bomb', 'sdb', 'agm', 'kh59', 'kh69', 'kh29', 'kh47', 'ashm', 'kh31p', 'torpedo', 'asroc'];
  return nonAaKeys.some((k) => (st[k] || 0) > 0);
}

// J키 길게 누르기(0.65초 홀드) 완료 시: 공대공 무장(AIM-9/120/7, R-73/77/37, MICA, Meteor, 기총) 및 가상기 특수 무장(ADMM/BML-U/UAV-45/EML)을 제외한 모든 탑재물 + 보조 연료탱크를 한 번에 제거!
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
    droppedNames.push(`보조 연료탱크 x2 (잔여 ${Math.round(p.extFuel || 0)}lb)`);
    p.hasDropTank = false;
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
    // J키를 짧게 탭(0.28초 미만)하고 뗐을 때 EA-18G 전자전기라면 기존 재밍 포드 가동 지원
    if (p.jettisonHoldT > 0 && p.jettisonHoldT < 0.28 && !p._jettisonTriggeredThisHold && p.ac && p.ac.hasJammer) {
      toggleJam(W);
    }
    p.jettisonHoldT = 0;
    p._jettisonTriggeredThisHold = false;
  }
}

// TFR (지형추적 레이더) 비행 모드 토글: Su-24M, Su-34, 그리고 모든 가상 기체(X-40, CFA-44, PW-Mk.I)만 보유
function toggleTfrMode(W) {
  const p = W && W.player;
  if (!p || !p.alive) return;
  if (!(typeof hasTfrSystem === 'function' && hasTfrSystem(p.ac))) {
    msg(W, `${p.ac.name} 기체에는 지형추적 레이더(TFR) 자동 초저공 비행 모드가 탑재되어 있지 않습니다 (Su-24M / Su-34 / 가상 기체 전용)`, 2.5);
    return;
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

// 협곡 지형(미션 6 진입/복귀 + 아레나 협곡 지형) 활성 여부 판별
function isCanyonTerrainActive(W) {
  return (typeof MISSION4_ACTIVE !== 'undefined' && MISSION4_ACTIVE) || (W && W.mission === 6);
}

// 협곡 진행 부호(+1: 사일로 방향 북상, -1: 복귀 방향 남하) 판별
function getCanyonTravelSign(W, dirZ) {
  if (W && W.mission === 6 && W.phase === 'RETREAT' && Math.abs(dirZ) < 0.28) return -1;
  if (W && W.mission === 6 && W.phase === 'CANYON' && Math.abs(dirZ) < 0.28) return 1;
  return dirZ >= 0 ? 1 : -1;
}

// 특정 지점(wx, wz)과 현재 진행 방향(dirX, dirZ)에서 가장 안전하고 낮은 최적 진입 방향(산능선 회피/계곡·협곡 중심선 유도)과 권장 롤(뱅크) 각도를 계산
// 좌표계 규약: bestAng > 0 = 기수 좌선회(LEFT), bestAng < 0 = 기수 우선회(RIGHT)
// 뱅크 규약: bankRad > 0 = 좌뱅크(p.r[1] > 0, wingR.y > 0), bankRad < 0 = 우뱅크(p.r[1] < 0, wingR.y < 0)
function sampleTfrOptimalStep(W, wx, wz, dirX, dirZ, stepD, canyonDirSign, stepIdx) {
  const targetAgl = (typeof TFR_SPEC !== 'undefined' && TFR_SPEC.targetAGL) || 100;
  const canyonActive = isCanyonTerrainActive(W) && typeof canyonCenterX === 'function';
  let bestAng = 0;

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
    // 일반 산악 / 미션 4.5 블랙 마운틴(역원뿔 레이더 회피 포함): 전방 부채꼴(-32° ~ +32°)을 스캔해 지형 고도와 레이더 위협이 가장 낮은 계곡 진입로 탐색
    let bestCost = Infinity;
    const failCnt = (W.player && W.player.pal) ? W.player.pal.failCount : 0;
    for (let deg = -32; deg <= 32; deg += 4) {
      const rad = deg * D2R;
      const ca = Math.cos(rad), sa = Math.sin(rad);
      const nx = dirX * ca - dirZ * sa;
      const nz = dirX * sa + dirZ * ca;
      const tx1 = wx + nx * stepD, tz1 = wz + nz * stepD;
      const tx2 = wx + nx * stepD * 2.1, tz2 = wz + nz * stepD * 2.1;
      const h1 = terrainH(tx1, tz1), h2 = terrainH(tx2, tz2);

      // 지형 고도 비용 + 직진 유지 선호 비용
      let cost = h1 * 1.1 + h2 * 1.35 + Math.abs(deg) * 5.2;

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

  const hf = V.norm([p.f[0], 0, p.f[2]]);
  let dirX = hf[0] || 0, dirZ = hf[2] || 1;
  if (Math.hypot(dirX, dirZ) < 1e-3) { dirX = 0; dirZ = 1; }
  const canyonDirSign = canyonActive ? getCanyonTravelSign(W, dirZ) : 1;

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
    const st = sampleTfrOptimalStep(W, wx, wz, dirX, dirZ, stepD, canyonDirSign, i);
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
    });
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


// UAV-45 말레볼제 / X-40 TLS UAV 전용 초고기동 · 급가감속 · 전방위 미사일 스냅 회피 물리 스텝
function stepUav45SuperAgility(W, u, dt) {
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
    } else {
      const tof = clamp(d / GUN_MUZZLE, 0, 1.5);
      const leadPt = V.add(V.madd(T.pos, V.sub(T.vel || ZERO, u.vel), tof), [0, 0.5 * G0 * tof * tof, 0]);
      wantDir = V.norm(V.sub(leadPt, u.pos));
    }

    const offBore = V.angle(dir, wantDir);
    const tSpd = V.len(T.vel || ZERO);
    if (d > (u.isX40TlsUav ? 2800 : 2400)) {
      targetSpd = S.maxSpd || 580;
    } else if (offBore > 38 * D2R) {
      targetSpd = S.minSpd || 135;
      maxTurnRate = (S.evadeTurnDeg || 245) * 0.9 * D2R;
    } else if (d < (u.isX40TlsUav ? 580 : 420)) {
      targetSpd = Math.max(S.minSpd || 135, tSpd * 0.95);
    } else {
      targetSpd = Math.max(S.cornerSpd || 195, tSpd + 45);
    }

    if (u.isX40TlsUav) {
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

// UAV-45 말레볼제 자율 교전 래퍼: 일반 윙맨은 플레이어의 편대 명령(W.order: HOLD/TAIL/VIEW/FOCUS)을 따르지만,
// UAV-45(isUav45)는 명령과 무관하게 사출 직후 시야에서 가장 먼저 포착한 적을 끝까지 추적·격멸하고 28G 초고기동·급가감속·미사일 스냅 회피를 수행!
function stepWingmenWithUav45Autonomy(W, dt) {
  const ws = W.wingmen || [];
  const uavs = ws.filter((w) => w && w.alive && w.isUav45);
  if (!uavs.length) {
    stepWingmen(W, dt);
    return;
  }

  // 1) 일반 윙맨들은 기존 W.order 명령대로 스텝 실행
  const normalWings = ws.filter((w) => !w || !w.isUav45);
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


// SLUAV 저고도 추락 방지 가드:
// 고도 280m 이하에서 미사일 회피 기동 시 실속 노즈 드롭(e.stalling)을 즉시 해제하고 수평/상승 횡기동으로만 회피하도록 강제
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

// =====================================================================
// 미션 8: 육상 전함 절대 저지선 (타르판급 육상전함 1번함 '잔자스') 빌드 및 스텝
// =====================================================================
function xanxusToWorld(xb, rel) {
  return V.add(xb.pos, V.add(V.add(V.mul(xb.r, rel[0]), V.mul(xb.u, rel[1])), V.mul(xb.f, rel[2])));
}

// 육상전함 3연장 레일건 주포 대공 근접신관(20m 이내) 폭발 시: 조종석(cockpit)을 제외한 모든 부위에 최대 내구도의 80% 피해 부여!
function applyXanxusProxFuzeDamage(W, P, srcName) {
  if (!P || !P.alive || W.god) return;
  const sys = typeof initSubsystems === 'function' ? initSubsystems(P) : P.subsys;
  const frac = (MISSION8.mainRailgun && MISSION8.mainRailgun.proxSubsysDmgFrac) || 0.80;
  W.flash = 0.45;
  P.w[0] += rsym(2.2);
  P.w[2] += rsym(3.2);

  if (sys && typeof addSubsysDmg === 'function') {
    const keys = ['radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR', 'computer'];
    for (const k of keys) {
      if (typeof isSingleEngineAc === 'function' && isSingleEngineAc(P.ac) && k === 'engR') continue;
      if (sys[k]) {
        // 완파(100%)로 즉사하지 않도록 최대 96%까지만 누적하거나 80% 피해를 가함
        const addAmt = sys[k].max * frac;
        const capAmt = Math.max(0, sys[k].max * 0.96 - sys[k].dmg);
        addSubsysDmg(W, P, k, Math.min(addAmt, capAmt));
      }
    }
    sys.rearmDone = false;
    const coreRem = Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
    P.hp = Math.max(5, Math.round(P.ac.hp * coreRem));
  } else {
    P.hp = Math.max(5, P.hp - Math.round(P.ac.hp * frac));
  }
  call(W, 'RAILGUN PROXIMITY FUZE HIT (20m) — ALL SUBSYSTEMS -80%!', '#ff3333');
  msg(W, `[근접신관 폭발] ${srcName} 탄도 20m 이내 피격! 조종석을 제외한 기체 전 계통에 80% 중대 손상이 발생했습니다! (남쪽 8km 기지 착륙 수리 가능)`, 6);
}

function buildMission8(W, opt) {
  const P = W.player, C = MISSION8;
  // 미션 8은 남쪽 원점([0, 0, 0])에 아군 기지 활주로가 있고, 기본 스폰 지점([0, 1800, 8000])은 기지에서 정확히 8km 북쪽!
  const air = opt.air !== false;
  if (air) {
    P.pos = [C.startPos[0], terrainH(C.startPos[0], C.startPos[2]) + C.startPos[1], C.startPos[2]]; // [0, 1800, 8000] -> 기지([0, 0, 0])까지 거리 8.0km
    P.vel = [0, 0, 235];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    P.onGround = false; P.gear = false; P.thr = 0.80;
  } else {
    P.pos = [0, P.ac.gearH, AIRPORT.rwStartZ];
    P.vel = [0, 0, 0.01];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    P.onGround = true; P.gear = true; P.thr = 0;
  }

  // 공대지 무장 세팅 기본 선택 (5번 폭탄/SDB 또는 6번 AGM/ADMM)
  P.wsel = (P.bombType || P.hasSdb) ? 5 : (P.hasAgm || P.hasAdmm || P.hasKh29 || P.hasKh31p) ? 6 : P.hasAshm ? 9 : P.hasKh47 ? 8 : P.hasKh69 || P.hasKh59 ? 7 : 2;

  W.m55Awacs = '벨루가';
  spawnWingmen(W, air, 3, 'f15ex');
  // 안티레인 편대 기체 구성: 1-F-15EX(루니샤/플레이어), 2-EA-18G(아스테리아), 3-F-16V(소프), 4-F-35C(로벨라)
  const arSpecs = [
    { ac: 'ea18g', code: 'AR-2', label: "ANTI-RAIN 2 'ASTERIA'", jam: true,  st: { aim120: 8, aim7: 0, aim9: 0, gun: 0,   cm: 0 } },
    { ac: 'f16v',  code: 'AR-3', label: "ANTI-RAIN 3 'SOP'",     jam: false, st: { aim120: 6, aim7: 0, aim9: 2, gun: 511, cm: 0 } },
    { ac: 'f35c',  code: 'AR-4', label: "ANTI-RAIN 4 'ROBELLA'", jam: false, st: { aim120: 6, aim7: 0, aim9: 2, gun: 220, cm: 0 } },
  ];
  for (let i = 0; i < W.wingmen.length; i++) {
    const w = W.wingmen[i], sp = arSpecs[i];
    if (!sp) continue;
    const acObj = AIRCRAFT[sp.ac] || AIRCRAFT.f15;
    w.ac = acObj;
    w.model = sp.ac;
    w.code = sp.code;
    w.squadName = 'ANTI-RAIN';
    w.squadLabel = sp.label;
    w.hp = w.hpMax = acObj.hp;
    w.stealthLock = acObj.stealthLock || 0;
    w.hasJamAura = !!sp.jam;
    w.st = Object.assign({}, w.st, sp.st);
    w.baseSt = Object.assign({}, w.st);
  }
  W.order = 'VIEW';

  const xbY = terrainH(C.xanxusStartPos[0], C.xanxusStartPos[2]);
  const xb = {
    id: ++_id,
    kind: 'xanxus',
    name: 'XANXUS (TARPAN-CLASS #1)',
    alive: true,
    capsized: false,
    phase: 1,                  // 1: 사이드 스커트 4판 & 보조 무한궤도 8개, 2: 고가 철교 교각 4곳 직접 폭파, 3: 로켓 스러스터 2기 & 원자로 코어
    aceSpawned: false,
    jokerJoined: false,
    t: 0,
    pos: [C.xanxusStartPos[0], xbY, C.xanxusStartPos[2]],
    vel: [0, 0, -C.spdFull],
    f: [0, 0, -1],
    r: [-1, 0, 0],
    u: [0, 1, 0],
    samTimer: 4.5,
    uavTimer: 22.0,
    parts: [],
    bridgePiers: [],
  };

  for (const p of C.parts) {
    const wPos = xanxusToWorld(xb, p.relPos);
    const isTrack = p.partType === 'auxTrack';
    const isPhase2 = !!p.phase2Only;
    const isPhase3 = !!p.phase3Only;
    const part = mkBomber(wPos, xb.f, {
      isAasPart: true,
      isXanxusPart: true,
      partKey: p.key,
      partType: p.partType,
      sideKey: p.sideKey || null,
      parentSkirt: p.parentSkirt || null,
      wpnKind: p.wpnKind || null,
      phase2Only: isPhase2,
      phase3Only: isPhase3,
      name: p.name,
      callsign: p.label,
      code: p.partType === 'sideSkirt' ? 'SKT' : isTrack ? 'TRK' : p.partType === 'primaryPower' ? 'PWR' : p.partType === 'thruster' ? 'THR' : p.partType === 'xanxusCore' ? 'COR' : 'WPN',
      hp: p.hp,
      hpMax: p.hp,
      radius: p.radius,
      relPos: p.relPos.slice(),
      destroyed: false,
      alive: !isTrack && !isPhase2 && !isPhase3, // 보조 궤도는 스커트 파괴 시, Phase 2(1차 동력원)는 보조 궤도 완파 시, Phase 3은 완충기 정지 후 활성화
      rgState: 'IDLE',
      rgTimer: 0,
      rgCd: 4.0 + (p.key === 'X_RG2' ? 5.0 : 0),
      rgAimDir: [0, 0.25, -1],
      burstT: 0,
      coolT: 0.4,
      gunAcc: 0,
    });
    xb.parts.push(part);
    W.bombers.push(part);
  }

  // 초동 호위 전투기 제거 (사이드 스커트 1판 파괴 시 조건부 스폰되는 적 에이스 Su-35S '스파이더 1 몰리도'만 등장)

  W.xanxus = xb;
  W.phase = 'XANXUS_BLOCKADE';
  msg(W, 'SP3 육상 전함 절대 저지선: 폭탄·공대지 미사일로 잔자스의 사이드 스커트 4곳을 뜯어내고 보조 무한궤도 8개를 파괴하라! (남쪽 8km 기지 착륙 재보급 가능)', 9);
}

// 미션 8 중간 이벤트: 조커 편대(JOKER 1~4) 단독 합류!
function spawnM8JokerSquadron(W) {
  const P = W.player;
  if (!W.wingmen) W.wingmen = [];
  W.m55Awacs = '딜러';
  const hv = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
  const hr = [hv[2], 0, -hv[0]];
  const members = [
    { ac: 'f18', code: 'JKR1', label: 'JOKER 1', tier: 'ace',      fo: 220, so: 0,    yo: -120 },
    { ac: 'f18', code: 'JKR2', label: 'JOKER 2', tier: 'ace_std',  fo: 140, so: -240, yo: -160 },
    { ac: 'f18', code: 'JKR3', label: 'JOKER 3', tier: 'ace_std',  fo: 140, so: 240,  yo: -160 },
    { ac: 'f18', code: 'JKR4', label: 'JOKER 4', tier: 'easy_std', fo: 60,  so: 0,    yo: -200 },
  ];
  for (const m of members) {
    if (W.wingmen.some((w) => w.alive && w.code === m.code)) continue;
    const ac = AIRCRAFT[m.ac] || AIRCRAFT.f18;
    const idx = W.wingmen.length;
    const pos = V.add(V.madd(P.pos, hv, m.fo), V.add(V.mul(hr, m.so), [0, m.yo, 0]));
    const w = mkWingman(idx, pos, V.mul(hv, 305), m.ac);
    // 조커 편대 공대지 무장 세팅 장착 (F/A-18E 공대지 폭장: Mk 84 x2 + AGM-65 매버릭 x4 + AIM-120 x2 + AIM-9X x2)
    const agLoadout = (loadoutsOf(ac, 9) && loadoutsOf(ac, 9)[0]) || { bomb: 'mk84', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim7: 0, aim9: 2, agm: 4 };
    const agStores = Object.assign({}, loadoutStores(ac, agLoadout), { agm: 4, bomb: 2 });
    w.st = Object.assign({}, agStores);
    w.baseSt = Object.assign({}, agStores);
    w.bombType = agLoadout.bomb || 'mk84';
    w.hasAgm = true;
    w.agmT = 2.5 + idx * 0.8;
    w.isSquadAlly = true;
    w.isJokerAg = true;
    w.code = m.code;
    w.squadName = 'JOKER';
    w.squadLabel = m.label;
    w.model = m.ac;
    w.aiTier = m.tier;
    w.ace = m.tier === 'ace' ? '18' : null;
    w.hp = w.hpMax = Math.round(ac.hp * 0.55);
    w.gMax = m.tier === 'ace' ? 9.5 : m.tier === 'ace_std' ? 8.5 : 6.5;
    W.wingmen.push(w);
  }
  if (W.order === 'HOLD') W.order = 'VIEW';
  W.wingT = 0;
  call(W, 'JOKER SQUADRON JOINED — AWACS: DEALER', '#ffd24a');
  msg(W, '유지아 연합 해군 제830전술비행대대 제2편대 "JOKER" 합류! (F/A-18E x4 / 관제 지원: E-2D AWACS 딜러)', 6);
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'jokerJoin', true);
}

function stepXanxus(W, dt) {
  const xb = W.xanxus, P = W.player, C = MISSION8;
  if (!xb || !xb.alive || W.cutscene) return;
  xb.t += dt;
  W.subRailWarn = false;

  const skirtsLeft = xb.parts.filter((p) => p.partType === 'sideSkirt' && !p.destroyed && p.alive).length;
  const tracksLeft = xb.parts.filter((p) => p.partType === 'auxTrack' && !p.destroyed).length;
  const powerLeft  = xb.parts.filter((p) => p.partType === 'primaryPower' && !p.destroyed).length;
  const thrustersLeft = xb.parts.filter((p) => p.partType === 'thruster' && !p.destroyed).length;
  const corePart = xb.parts.find((p) => p.partType === 'xanxusCore');

  // [조커 편대 단독 합류 이벤트] 사이드 스커트가 2판 이상 파괴되거나 교전 개시 55초 경과 시 조커 편대 등장 컷신!
  if (!xb.jokerJoined && (skirtsLeft <= 2 || xb.t >= 55.0) && P && P.alive && !W.over) {
    xb.jokerJoined = true;
    if (typeof startSquadReinforceCutscene === 'function') {
      startSquadReinforceCutscene(W, 2, 'joker');
      return;
    } else {
      spawnM8JokerSquadron(W);
    }
  }

  // 첫 사이드 스커트 탈거 시(skirtsLeft <= 3) 적 에이스 스파이더 1 '몰리도' (Su-35S) 등장!
  if (!xb.aceSpawned && skirtsLeft <= 3 && P && P.alive && !W.over) {
    xb.aceSpawned = true;
    const ace = mkEscort('15', [xb.pos[0] - 2800, 2600, xb.pos[2] + 3500], 1, [0, 0, -1]);
    ace.ace = 'su35';
    ace.code = '35S';
    ace.callsign = 'SPIDER 1 "MOLIDO"';
    ace.hp = ace.hpMax = 280;
    ace.gMax = 11.0;
    ace.hunt = true;
    W.escorts.push(ace);
    call(W, 'HOSTILE ACE — Su-35S SPIDER 1 "MOLIDO"!', '#ff4a6a');
    msg(W, '북쪽 상공에서 적 에이스 「스파이더 1 몰리도 (Su-35S)」가 난입했습니다!', 6);
  }

  // [Phase 1 -> Phase 2] 보조 무한궤도 8개 모두 파괴 시: 외부 노출 1차 동력원 2기 개방!
  if (xb.phase === 1 && tracksLeft === 0) {

    xb.phase = 2;
    for (const p of xb.parts) {
      if (p.phase2Only) {
        p.alive = true;
        p.destroyed = false;
      }
    }
    call(W, 'PHASE 2 — DESTROY EXPOSED PRIMARY POWER UNITS!', '#ff9a3c');
    msg(W, '보조 무한궤도 8개 완파! 과부하 냉각을 위해 상부 양현에 노출된 「외부 1차 동력원(PRIMARY POWER)」 2기를 파괴해 완충기를 정지시키십시오!', 6.5);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'phase2Bridge', true);
    if (typeof saveCheckpoint === 'function') saveCheckpoint(W, '보조 무한궤도 8개 완파 (Phase 2 진입)', { resupplyOnLoad: true, persistent: true });
  }

  // [Phase 2 -> Phase 3] 외부 1차 동력원 2기 모두 파괴 시: 완충기 정지로 전복될 뻔하며 비상 로켓 스러스터 2기 점화 + 중앙 원자로 코어 노출!
  if (xb.phase === 2 && powerLeft === 0) {
    xb.phase = 3;
    xb.damperFailT = 3.5; // 3.5초간 완충기 정지로 차체가 급격히 기우뚱거리며 전복될 뻔하는 연출
    for (let k = -2; k <= 2; k++) {
      W.fx.push({ type: 'boom', pos: [xb.pos[0] + k * 25, xb.pos[1] + 28, xb.pos[2] - 32], t: 0, big: true });
    }
    for (const p of xb.parts) {
      if (p.phase3Only) {
        p.alive = true;
        p.destroyed = false;
      }
    }
    call(W, 'DAMPERS FAILED! — DESTROY ROCKET THRUSTERS & REACTOR CORE!', '#ff3a5a');
    msg(W, '1차 동력원 완파로 완충기가 정지해 잔자스가 전복될 뻔했습니다! 차체 균형을 유지하려 점화한 「로켓 스러스터 블록」 2기와 「중앙 원자로 코어」를 모두 파괴해 완전히 전복시키십시오!', 7);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'phase3Thruster', true);
    if (typeof saveCheckpoint === 'function') saveCheckpoint(W, '1차 동력원 완파 · 완충기 정지 (Phase 3 진입)', { resupplyOnLoad: true, persistent: true });
  }

  // [Phase 3 클리어 판정] 로켓 스러스터 블록 2기와 중앙 원자로 코어 모두 파괴 시 완전 전복 클리어!
  const coreDead = !corePart || !corePart.alive || corePart.destroyed;
  if (xb.phase === 3 && thrustersLeft === 0 && coreDead && !xb.capsized) {
    xb.capsized = true;
    xb.alive = false;
    for (const p of xb.parts) p.alive = false;
    for (let k = -3; k <= 3; k++) {
      W.fx.push({ type: 'boom', pos: [xb.pos[0] + rsym(35), xb.pos[1] + 20, xb.pos[2] + k * 45], t: 0, big: true });
    }
    call(W, 'XANXUS CAPSIZED — SPECIAL MISSION 3 ACCOMPLISHED!', '#7dff8a');
    msg(W, '로켓 스러스터 및 원자로 코어 완파! 완충기가 정지한 육상전함 잔자스가 완전히 전복되어 무력화되었습니다! — SP3 CLEAR!', 9);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'xanxusCapsized', true);
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    return;
  }

  // 1) 전진 이동 및 완충기 정지에 따른 차체 롤 기울기(Roll Tilt) 동기화
  const brokenTrackRatio = (8 - tracksLeft) / 8;
  const curSpd = xb.phase === 3
    ? C.spdClimbDebris * (0.5 + 0.25 * thrustersLeft)
    : xb.phase === 2
      ? C.spdTracksBroken * (0.75 + 0.125 * powerLeft)
      : (C.spdFull - (C.spdFull - C.spdTracksBroken) * brokenTrackRatio);
  xb.vel = [0, 0, -curSpd];
  xb.pos = V.madd(xb.pos, xb.vel, dt);
  xb.pos[1] = terrainH(xb.pos[0], xb.pos[2]);

  // 완충기 손상/정지 연출: 1차 동력원이 파괴되면 차체가 한쪽으로 크게 기울어져(최대 22도 → 스러스터 점화 후 12도) 전복 위기를 시각적으로 표현
  if (xb.damperFailT > 0) xb.damperFailT = Math.max(0, xb.damperFailT - dt);
  const targetRollDeg = xb.phase === 3
    ? (xb.damperFailT > 0 ? 22 * Math.cos(xb.t * 3.5) : 12 + (2 - thrustersLeft) * 5)
    : xb.phase === 2
      ? (2 - powerLeft) * 7
      : 0;
  xb.rollDeg = (xb.rollDeg || 0) + (targetRollDeg - (xb.rollDeg || 0)) * Math.min(1, dt * 3.5);
  const rollRad = (xb.rollDeg || 0) * D2R;
  xb.f = [0, 0, -1];
  xb.r = [-Math.cos(rollRad), Math.sin(rollRad), 0];
  xb.u = V.cross(xb.f, xb.r);

  for (const p of xb.parts) {
    if (p.hp <= 0 && !p.destroyed) p.destroyed = true;
    p.pos = xanxusToWorld(xb, p.relPos);
    p.vel = xb.vel.slice();
    p.f = xb.f.slice(); p.r = xb.r.slice(); p.u = xb.u.slice();
  }

  // 최종 저지선(기지 북방 4.5km) 돌파 시 임무 실패
  if (xb.pos[2] <= C.finalLimitZ && !W.over) {
    W.over = 'FAIL';
    W.deathCause = '육상전함 잔자스가 크릭 포스트 최종 방어선을 돌파함 (임무 실패)';
    call(W, 'FINAL DEFENSE LINE BREACHED — MISSION FAILED', '#ff3333');
    return;
  }

  if (!P || !P.alive) return;
  const alliesPool = [P, ...(W.wingmen || [])].filter((u) => u && u.alive);

  if (isTestCeasefire(W)) return;
  // 2) VLS SAM 발사 (초저공 AGL 110m 이하 비행 시 지면 클러터로 락온 불가)
  const aliveSams = xb.parts.filter((p) => p.wpnKind === 'sam' && p.alive);
  xb.samTimer -= dt;
  if (xb.samTimer <= 0 && aliveSams.length > 0) {
    xb.samTimer = 4.6;
    const sp = aliveSams[(xb.t | 0) % aliveSams.length];
    const aglP = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
    if (V.dist(sp.pos, P.pos) <= 24000 && aglP > 110 && !(typeof isStealthBlocked === 'function' && isStealthBlocked({ kind: 'sam', pos: xb.pos }, P))) {
      const dir = V.norm(V.add(V.norm(V.sub(P.pos, sp.pos)), [rsym(0.03), 0.35, rsym(0.03)]));
      W.sams.push({
        id: ++_id, site: { kind: 'ship', alive: true, pos: xb.pos, state: 'LOCK' },
        w: WPN.aasSam, tgt: P, orig: P,
        pos: [sp.pos[0], sp.pos[1] + 3, sp.pos[2]], vel: V.mul(dir, 115),
        t: 0, tick: 0.1, alive: true, lost: false, active: true, radiating: true, supT: 0, zeroP: 0, trail: [], la: 0,
      });
      if (W.stats && W.stats.enemySamFired) W.stats.enemySamFired.groundSam++;
    }
  }

  // 3) 상부 CIWS (미사일 및 근접 항공기 요격) & 대공포(AAG) 사격
  for (const wpn of xb.parts) {
    if (!wpn.alive || (wpn.wpnKind !== 'ciws' && wpn.wpnKind !== 'aag')) continue;
    const isCiws = wpn.wpnKind === 'ciws';
    const maxR = isCiws ? CIWS.range : AAG.range;
    let cTgt = null, bestD = maxR;

    if (isCiws) {
      const mslPool = [...(W.ashms || []), ...(W.kh31ps || []), ...(W.kh69s || []), ...(W.agms || []), ...(W.kh59s || []), ...(W.kh29s || [])];
      for (const m of mslPool) {
        if (!m.alive) continue;
        const dm = V.dist(wpn.pos, m.pos);
        if (dm < bestD && dm >= 60) { bestD = dm; cTgt = m; }
      }
    }
    if (!cTgt) {
      const dp = V.dist(wpn.pos, P.pos);
      if (dp <= maxR && dp >= 120) { cTgt = P; bestD = dp; }
    }
    if (!cTgt) { wpn.burstT = 0; wpn.gunAcc = 0; continue; }

    if (wpn.coolT > 0) { wpn.coolT -= dt; continue; }
    wpn.burstT = (wpn.burstT || 0) + dt;
    const rate = isCiws ? CIWS.rate * 0.75 : AAG.rate;
    const muz = isCiws ? CIWS.muzzle : AAG.muzzle;
    wpn.gunAcc = (wpn.gunAcc || 0) + rate * dt;
    while (wpn.gunAcc >= 1) {
      wpn.gunAcc -= 1;
      const tof = bestD / theMuz(isCiws);
      const lead = V.madd(cTgt.pos, cTgt.vel || ZERO, tof);
      lead[1] += 0.5 * G0 * tof * tof;
      const spread = isCiws ? (cTgt === P ? CIWS.sigma : CIWS.sigmaMsl) : AAG.sigma;
      const fireDir = V.norm(V.add(V.norm(V.sub(lead, wpn.pos)), [rsym(spread), rsym(spread), rsym(spread)]));
      W.bullets.push({
        pos: [wpn.pos[0], wpn.pos[1] + 2, wpn.pos[2]],
        vel: V.mul(fireDir, theMuz(isCiws)),
        t: 0, life: isCiws ? CIWS.life : AAG.life, side: 1,
        dmg: isCiws ? CIWS.dmg : AAG.dmg, isCiws, alive: true, src: wpn.callsign,
      });
    }
    if (wpn.burstT >= (isCiws ? CIWS.burstOn : AAG.burstOn)) {
      wpn.burstT = 0; wpn.coolT = isCiws ? CIWS.burstOff : AAG.burstOff; wpn.gunAcc = 0;
    }
  }

  // 4) 3연장 대구경 레일건 주포탑 2기 대공사격:
  //    - 초당 2도(rotSpeedDeg: 2.0°/s)의 극도로 느린 포탑 회전 속도
  //    - 직격(directRadius: 5.5m) 시 기체 완전 파괴(즉사)
  //    - 탄도 반경 20m 이내(proxFuzeRadius: 20m) 통과 시 근접신관 폭발 -> 콕핏 제외 모든 부위 80% 피해!
  const RGS = C.mainRailgun;
  for (const rg of xb.parts) {
    if (rg.wpnKind !== 'railgun' || !rg.alive) continue;
    if (rg.rgCd > 0) rg.rgCd = Math.max(0, rg.rgCd - dt);
    const dP = V.dist(rg.pos, P.pos);
    const aglP = P.pos[1] - terrainH(P.pos[0], P.pos[2]);

    if (rg.rgState === 'IDLE') {
      if (rg.rgCd <= 0 && dP <= RGS.range && aglP >= RGS.minAimAlt) {
        rg.rgState = 'CHARGE';
        rg.rgTimer = RGS.chargeT;
        // 차징 시작 시점 플레이어 방향으로 포신을 겨누기 시작 (이후 초당 2도로만 매우 느리게 선회!)
        rg.rgAimDir = V.norm(V.sub(V.madd(P.pos, P.vel, Math.min(2.2, dP / 3500)), rg.pos));
        call(W, `WARNING — ${rg.name} AIMING (2°/s · 20m PROX FUZE)!`, '#ff3344');
      }
    } else if (rg.rgState === 'CHARGE') {
      rg.rgTimer -= dt;
      const wantDir = V.norm(V.sub(V.madd(P.pos, P.vel, Math.min(1.8, dP / 4000)), rg.pos));
      // 극도로 느린 초당 2도(2.0°/s) 포탑 선회!
      const maxTurn = (RGS.rotSpeedDeg || 2.0) * D2R * dt;
      const ang = V.angle(rg.rgAimDir, wantDir);
      if (ang > 1e-5) {
        const ax = V.norm(V.cross(rg.rgAimDir, wantDir));
        rg.rgAimDir = (ang <= maxTurn || V.len(ax) < 1e-5) ? wantDir : V.norm(rotV(rg.rgAimDir, ax, maxTurn));
      }
      // 포신이 지면 아래를 향하지 않도록 최소 고각 보정
      if (rg.rgAimDir[1] < 0.03) rg.rgAimDir = V.norm([rg.rgAimDir[0], 0.03, rg.rgAimDir[2]]);

      const p0 = [rg.pos[0], rg.pos[1] + 4, rg.pos[2]];
      const toP = V.sub(P.pos, p0);
      const projL = V.dot(toP, rg.rgAimDir);
      if (projL > 0 && projL <= RGS.range) {
        const perpD = V.dist(P.pos, V.madd(p0, rg.rgAimDir, projL));
        if (perpD <= RGS.warnRadius) W.subRailWarn = true;
      }

      if (rg.rgTimer <= 0) {
        const p1 = V.madd(p0, rg.rgAimDir, RGS.range);
        const fxObj = emitRailgunFx(W, { p0, p1, scale: 2.6, palette: 'xanxus_amber', dur: 2.3, owner: rg });
        triggerRailgunShake(W, p0, 2.6, false);

        for (const u of alliesPool) {
          const toU = V.sub(u.pos, p0);
          const uProj = V.dot(toU, rg.rgAimDir);
          if (uProj <= 0 || uProj > RGS.range) continue;
          const closestPt = V.madd(p0, rg.rgAimDir, uProj);
          const missD = V.dist(u.pos, closestPt);

          if (missD <= (RGS.directRadius || 5.5) + (u.radius || 6)) {
            // 1) 직격: 기체 완전 파괴(즉사)
            fxObj.impactPts.push({ pos: u.pos.slice(), big: true, scale: 2.6 });
            W.fx.push({ type: 'boom', pos: u.pos.slice(), t: 0, big: true });
            killAc(W, u, `${rg.callsign} 직격 (기체 완전 파괴)`);
          } else if (missD <= (RGS.proxFuzeRadius || 20.0) + (u.radius || 6)) {
            // 2) 20m 이내 근접신관 작동: 콕핏 제외 모든 부위 80% 피해!
            fxObj.impactPts.push({ pos: closestPt.slice(), big: true, scale: 2.2 });
            W.fx.push({ type: 'boom', pos: closestPt.slice(), t: 0, big: true });
            if (u === P) {
              applyXanxusProxFuzeDamage(W, P, rg.callsign);
            } else {
              hurt(W, u, (u.hpMax || 100) * 0.80, `${rg.callsign} (20m 근접신관 폭발)`);
            }
          }
        }
        rg.rgState = 'IDLE';
        rg.rgCd = RGS.cooldown;
      }
    }
  }
}

function theMuz(isCiws) { return isCiws ? CIWS.muzzle : AAG.muzzle; }

function stepMission8(W, dt) {
  const P = W.player;
  if (!P || !P.alive || W.cutscene) return;
  if (W.xanxus && !W.xanxus.alive && !W.over) {
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
  }
}

// =====================================================================
// 미션 9: 샹들리에(CHANDELIER) 초대형 고정 레일건 포대 공략 로직
// =====================================================================
function chandToWorld(ch, rel) {
  return [ch.pos[0] + rel[0], ch.pos[1] + rel[1], ch.pos[2] + rel[2]];
}

// 기체의 모든 서브시스템(조종석 포함!) 및 내구도를 100% 완전 수리하는 특수 함수
function repairAllSubsystemsFull(P) {
  const sys = typeof initSubsystems === 'function' ? initSubsystems(P) : (P && P.subsys);
  if (sys) {
    for (const k of ['cockpit', 'computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR']) {
      if (sys[k]) {
        sys[k].dmg = 0;
        sys[k].ratio = 0;
        sys[k].sev = 0;
        sys[k].dead = false;
      }
    }
  }
  P.hp = P.ac.hp;
}

function buildMission9(W, opt) {
  const P = W.player, C = MISSION9;
  P.pos = C.startPos.slice();
  P.vel = [0, 0, 240];
  P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.80;
  P.wsel = (P.bombType || P.hasSdb) ? 5 : (P.hasAgm || P.hasAdmm || P.hasKh29 || P.hasKh31p) ? 6 : P.hasAshm ? 9 : P.hasKh47 ? 8 : (P.hasKh69 || P.hasKh59) ? 7 : 2;

  W.m55Awacs = '플라스크';
  spawnWingmen(W, true, 3, 'f15'); // W1, W2(하부 통로 정찰 및 격추 이벤트 주역), W3
  W.order = 'VIEW';

  const ch = {
    id: ++_id,
    kind: 'chandelier',
    name: 'CHANDELIER FORTRESS',
    alive: true,
    phase: 1,                  // 1: 주 냉각장치 10기(6기 커버), 2: 하부 탄두 운반 통로 예비 냉각장치, 3: 개방된 주포신 내부 코어
    barrelOpen: false,
    barrelOpenFrac: 0,
    w2CutscenePlayed: false,
    t: 0,
    pos: C.chandelierPos.slice(),
    vel: [0, 0, 0],
    f: [0, 0, -1],
    r: [-1, 0, 0],
    u: [0, 1, 0],
    parts: [],
  };

  for (const p of C.parts) {
    const wPos = chandToWorld(ch, p.relPos);
    const isP2 = !!p.phase2Only;
    const isP3 = !!p.phase3Only;
    const part = mkBomber(wPos, [0, 0, -1], {
      isAasPart: true,
      isChandelierPart: true,
      partKey: p.key,
      partType: p.partType,
      covered: !!p.covered,
      coverKey: p.coverKey || null,
      targetCoolKey: p.targetCoolKey || null,
      hitDirRule: p.covered ? 'CHAND_COVERED' : (p.partType === 'backupCooling' ? 'CHAND_TRENCH' : (p.partType === 'barrelCore' ? 'CHAND_BARREL' : null)),
      phase2Only: isP2,
      phase3Only: isP3,
      name: p.name,
      callsign: p.label,
      code: p.partType === 'coolingUnit' ? 'CLU' : p.partType === 'coolingCover' ? 'COV' : p.partType === 'backupCooling' ? 'BCU' : p.partType === 'barrelCore' ? 'COR' : 'FLK',
      hp: p.hp,
      hpMax: p.hp,
      radius: p.radius,
      relPos: p.relPos.slice(),
      destroyed: false,
      alive: !isP2 && !isP3,
      burstT: 0,
      coolT: rnd() * 0.8,
      gunAcc: 0,
    });
    part.vel = [0, 0, 0];
    ch.parts.push(part);
    W.bombers.push(part);
  }

  // 상공 초계 호위기 4기 배치
  ['15', '15', '18', '16'].forEach((code, idx) => {
    const ep = [ch.pos[0] + (idx - 1.5) * 950, 2400, ch.pos[2] - 3200];
    const e = mkEscort(code, ep, idx % 2 ? 1 : -1, [0, 0, -1]);
    e.hfwd = [0, 0, -1]; e.hside = [1, 0, 0]; e.hunt = true; e.hpMax = e.hp;
    W.escorts.push(e);
  });

  W.chandelier = ch;
  W.phase = 'CHAND_COOLING';
  msg(W, 'SP4 얼어붙은 샹들리에: 냉각 장치 10기를 모두 파괴하라! (6기는 상부 커버로 보호됨 — 저고도 측면 사격 또는 커버 파괴 / 남쪽 보급선 통과 시 완전 수리)', 9);
}

// 샹들리에 부위별 타격 조건 검사 (checkAasWeaponDir 확장 연동)
const _origCheckAasWeaponDir = checkAasWeaponDir;
checkAasWeaponDir = function(W, part, atkPos, atkVel) {
  if (part && part.isChandelierPart && W.chandelier && W.chandelier.alive) {
    const ch = W.chandelier;
    // 1) 상부 보호 커버가 살아있는 주 냉각 장치 6기: 위에서 떨어지는 폭탄이나 고각 하강 공격은 상부 커버에 막힘!
    if (part.hitDirRule === 'CHAND_COVERED') {
      const cov = ch.parts.find((p) => p.partKey === part.coverKey);
      if (!cov || !cov.alive || cov.destroyed) return { ok: true };
      const refPos = atkPos || (W.player ? W.player.pos : part.pos);
      const dy = refPos[1] - part.pos[1];
      const horizD = Math.hypot(refPos[0] - part.pos[0], refPos[2] - part.pos[2]) || 1;
      const elevAngle = Math.atan2(dy, horizD) * R2D;
      const velDown = (atkVel && V.len(atkVel) > 1) ? (-atkVel[1] / V.len(atkVel)) : 0;
      if (elevAngle > 24 || velDown > 0.45) {
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'coverDeflect', false);
        return { ok: false, reason: '상부 보호 커버에 막혔습니다! 저고도 측면에서 수평 사격하거나 상부 커버(ARMOR COVER)를 먼저 파괴' };
      }
      return { ok: true };
    }
    // 2) 하부 탄두 운반 통로 내부의 예비 냉각 장치: 플레이어가 통로 라인(저고도 y < 95m, |x| < 110m)으로 진입해 사격해야 명중!
    if (part.hitDirRule === 'CHAND_TRENCH') {
      const P = W.player;
      const pInLine = P && Math.abs(P.pos[0] - ch.pos[0]) < 115 && P.pos[1] < 98;
      const aInLine = atkPos && Math.abs(atkPos[0] - ch.pos[0]) < 85 && atkPos[1] < 85;
      if (!pInLine && !aInLine) {
        return { ok: false, reason: '하부 탄두 운반 통로(고도 72m 이하 중앙 통로) 내부로 진입해야 타격 가능' };
      }
      return { ok: true };
    }
    // 3) 주포신 배럴 내부 코어: 포신 전면 개구부(고도 115~218m, |x| < 115m) 라인으로 진입해 사격해야 명중! (영상 17:30~17:51)
    if (part.hitDirRule === 'CHAND_BARREL') {
      const P = W.player;
      const pInBarrel = P && Math.abs(P.pos[0] - ch.pos[0]) < 120 && P.pos[1] >= 115 && P.pos[1] <= 218 && P.pos[2] >= MISSION9.barrel.zMouth - 900;
      const aInBarrel = atkPos && Math.abs(atkPos[0] - ch.pos[0]) < 85 && atkPos[1] >= 120 && atkPos[1] <= 212;
      if (!pInBarrel && !aInBarrel) {
        return { ok: false, reason: '개방된 상부 주포신 배럴 입구 [ENTRY](고도 128~206m) 안으로 직접 진입해야 타격 가능' };
      }
      return { ok: true };
    }
  }
  return _origCheckAasWeaponDir(W, part, atkPos, atkVel);
};

// W2 하부 탄두 운반 통로 진입 및 약점 발견 후 격추 컷신 (6.6초)
function startM9W2TrenchCutscene(W) {
  const ch = W.chandelier;
  if (!ch) return;
  W.phase = 'CUTSCENE';
  ch.w2CutscenePlayed = true;

  let w2 = (W.wingmen || []).find((w) => w.code === 'W2' && w.alive) || (W.wingmen || []).find((w) => w.alive);
  const startPos = [ch.pos[0], 38, MISSION9.trench.zStart - 450];
  const camPos = [ch.pos[0] + 22, 46, MISSION9.trench.zStart - 560];
  const cf = [0, -0.05, 1], cr = [1, 0, 0], cu = [0, 1, 0];

  W.cutscene = {
    key: 'm9_w2',
    mode: 'm9_w2_trench',
    t: 0,
    dur: 6.6,
    w2Ref: w2,
    w2Pos: startPos.slice(),
    shotDown: false,
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    actors: [],
  };
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'w2TrenchCutscene', true);
  stepM9W2TrenchCutscene(W, 0);
}

function stepM9W2TrenchCutscene(W, dt) {
  const cs = W.cutscene, ch = W.chandelier;
  if (!cs || !ch) return;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < 2.5);

  const t = cs.t;
  const flySpd = 265;
  const curZ = (MISSION9.trench.zStart - 450) + t * flySpd;
  const bank = Math.sin(t * 2.8) * 12;
  const curY = t < 4.4 ? 36 + Math.sin(t * 3.5) * 3 : Math.max(14, 36 - (t - 4.4) * 18);
  const w2Pos = [ch.pos[0] + Math.sin(t * 2.2) * 8, curY, curZ];
  cs.w2Pos = w2Pos;

  if (t > 1.5 && t < 4.6 && (((t * 15) | 0) !== (((t - dt) * 15) | 0))) {
    W.fx.push({ type: 'boom', pos: [w2Pos[0] + rsym(18), w2Pos[1] + rsym(10), w2Pos[2] + 60], t: 1.4, big: false });
  }
  if (t >= 4.4 && !cs.shotDown) {
    cs.shotDown = true;
    W.fx.push({ type: 'boom', pos: w2Pos.slice(), t: 0, big: true });
    if (cs.w2Ref && cs.w2Ref.alive) {
      cs.w2Ref.alive = false;
      cs.w2Ref.hp = 0;
    }
  }

  const flyDir = V.norm([0, t >= 4.4 ? -0.25 : 0, 1]);
  let r = [1, 0, 0], u = [0, 1, 0];
  const rollAng = (t >= 4.4 ? (t - 4.4) * 140 : bank) * D2R;
  r = rotV(r, flyDir, rollAng);
  u = rotV(u, flyDir, rollAng);

  const oldTr = (cs.actors && cs.actors[0] && cs.actors[0].trail) ? cs.actors[0].trail : [];
  if (((t * 25) | 0) !== (((t - dt) * 25) | 0)) {
    oldTr.push(w2Pos.slice());
    if (oldTr.length > 28) oldTr.shift();
  }
  cs.actors = [{ modelKey: 'f15', col: [90, 145, 210], pos: w2Pos, f: flyDir, r, u, ab: true, scale: [1, 1, 1], trail: oldTr }];

  const camPos = [ch.pos[0] + 18, 44, curZ - 95];
  const lookAt = [w2Pos[0], w2Pos[1] - 2, curZ + 120];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
  const cu = V.cross(cf, cr);
  cs.cam = { pos: camPos, f: cf, r: cr, u: cu };

  if (t >= cs.dur) {
    W.cutscene = null;
    ch.phase = 2;
    W.phase = 'CHAND_TRENCH';
    for (const p of ch.parts) {
      if (p.phase2Only) {
        p.alive = true;
        p.destroyed = false;
      }
    }
    call(W, 'W2 DOWN — ENTER LOWER TRENCH & DESTROY BACKUP COOLING!', '#ff9a3c');
    msg(W, 'W2가 하부 탄두 운반 통로 내부의 「예비 냉각 장치(BACKUP COOLING UNIT)」를 밝혀내고 격추되었습니다! 남쪽 하부 통로 입구로 진입해 파괴하고 뒤쪽 출구로 직진 탈출하십시오!', 7.5);
    if (typeof saveCheckpoint === 'function') saveCheckpoint(W, '주 냉각 장치 10기 완파 (Phase 2 하부 통로 진입)', { resupplyOnLoad: true, persistent: true });
  }
}


// 샹들리에 요새 각 구조물(전방 삼각 쐐기 빙하 플랫폼, 양현 외곽 성벽 & 좌·우 스트리곤 활주로, 내측 냉각 둑 & SHIELDING 방어벽 6기, 하부 탄두 운반 통로 & 천장 크로스빔, 공중 현수 육각 주포신 배럴 & 하부 대형 받침 기둥, 7열 트윈 수직 마스트 & 사선 A-프레임 갠트리 철골, 후방 카운터웨이트 포미 요새)의 1:1 3D 지형 충돌 판정 (에이스 컴뱃 6 미션 15 영상 06:28~18:35 완벽 고증)
const CHAND_GANTRY_Z     = [-920, -680, -440, -200, 40, 280, 520];
const CHAND_CROSSBEAM_Z  = [-840, -600, -360, -120, 120, 360, 600, 840];
const CHAND_RIB_Z        = [-760, -480, -200, 80, 360, 640];

function getChandelierCollisionBoxes(ch) {
  if (!ch || !ch.alive) return [];
  const cx = ch.pos[0], cy = ch.pos[1], cz = ch.pos[2];
  const openQ = Math.round((ch.barrelOpenFrac || 0) * 100);
  let coverMask = 0;
  if (ch.parts) {
    let bit = 1;
    for (let i = 0; i < ch.parts.length; i++) {
      const p = ch.parts[i];
      if (p.partType === 'coolingCover') {
        if (p.alive && !p.destroyed) coverMask |= bit;
        bit <<= 1;
      }
    }
  }
  const cacheKey = cx + '|' + cy + '|' + cz + '|' + openQ + '|' + coverMask;
  if (ch._boxCacheKey === cacheKey && ch._boxCache) return ch._boxCache;
  const boxes = [
    // 0) 거대 빙하 바지선 하부 데크 좌대 (Iceberg Barge Foundation: y = 0 ~ 14m) & 전방 삼각 쐐기 선수부 (z: cz-1480 ~ cz-980, 영상 06:28, 09:51)
    { label: '샹들리에 주 빙하 좌대 데크',   x0: cx - 385, x1: cx + 385, y0: cy,      y1: cy + 14, z0: cz - 980,  z1: cz + 980 },
    { label: '샹들리에 전방 쐐기 좌대(중)',  x0: cx - 250, x1: cx + 250, y0: cy,      y1: cy + 14, z0: cz - 1240, z1: cz - 980 },
    { label: '샹들리에 전방 쐐기 선수(첨단)', x0: cx - 120, x1: cx + 120, y0: cy,      y1: cy + 14, z0: cz - 1480, z1: cz - 1240 },

    // 1) 좌·우 최외곽 중장갑 방파 성벽 (Outer Embankment Walls: x = -365..-235 / +235..+365, y = 14..64m, z = cz-880..cz+880, 영상 04:23, 06:28)
    //    -> 성벽 안쪽(x = ±135 ~ ±235)이 폭 100m의 좌·우 활주로(Runway) 평지!
    { label: '샹들리에 좌현 외곽 방파 성벽', x0: cx - 365, x1: cx - 235, y0: cy + 14, y1: cy + 64, z0: cz - 880,  z1: cz + 880 },
    { label: '샹들리에 우현 외곽 방파 성벽', x0: cx + 235, x1: cx + 365, y0: cy + 14, y1: cy + 64, z0: cz - 880,  z1: cz + 880 },

    // 2) 중앙 하부 탄두 운반 통로(x: -54 ~ +54, y: 14 ~ 78m)를 감싸는 좌·우 내측 냉각 둑 (Inner Cooling Embankment Walls: x = -135..-54 / +54..+135)
    //    - 통로 바로 옆 내벽 코어 림 (x: -74..-54 / +54..+74, y: 14..78m)
    //    - 냉각장치 10기가 매립된 단차 선반 바닥 (x: -135..-74 / +74..+135, y: 14..26m)
    { label: '샹들리에 하부 통로 좌측 내벽', x0: cx - 74,  x1: cx - 54,  y0: cy + 14, y1: cy + 78, z0: cz - 960,  z1: cz + 940 },
    { label: '샹들리에 하부 통로 우측 내벽', x0: cx + 54,  x1: cx + 74,  y0: cy + 14, y1: cy + 78, z0: cz - 960,  z1: cz + 940 },
    { label: '샹들리에 좌현 냉각 둑 기단',   x0: cx - 135, x1: cx - 74,  y0: cy + 14, y1: cy + 26, z0: cz - 920,  z1: cz + 900 },
    { label: '샹들리에 우현 냉각 둑 기단',   x0: cx + 74,  x1: cx + 135, y0: cy + 14, y1: cy + 26, z0: cz - 920,  z1: cz + 900 },

    // 3) 주포신을 떠받치는 거대 하부 받침 구조물 (Main Barrel Rear Pedestal Collar: 영상 05:04~05:08 고증)
    //    하부 통로(y: 14~78m) 위쪽인 y: 84~128m 구간에서 상부 주포신(y: 128~208m)을 육중하게 받쳐주며, 하부 통로는 완전히 관통됨!
    { label: '샹들리에 주포신 하부 받침 교각', x0: cx - 108, x1: cx + 108, y0: cy + 84, y1: cy + 128, z0: cz + 60,   z1: cz + 860 },

    // 4) 상부 공중 현수 육각 레일건 주포신 배럴 (Suspended Hexagonal Main Barrel: 영상 05:10, 17:33~17:52 고증)
    //    하부 통로 위에 50m의 개방된 공중 트러스 공간을 두고 y = 128 ~ 218m 고도에 매달려 전방 해상(cz - 1420)까지 길게 돌출!
    //    내부 비행 터널: 폭 116m (x: -58 ~ +58), 높이 78m (y: 128 ~ 206m)
    { label: '샹들리에 주포신 하부 장갑판',   x0: cx - 86,  x1: cx + 86,  y0: cy + 116, y1: cy + 128, z0: cz - 1420, z1: cz + 800 },
    { label: '샹들리에 주포신 좌측 육각 격벽', x0: cx - 88,  x1: cx - 58,  y0: cy + 128, y1: cy + 206, z0: cz - 1420, z1: cz + 800 },
    { label: '샹들리에 주포신 우측 육각 격벽', x0: cx + 58,  x1: cx + 88,  y0: cy + 128, y1: cy + 206, z0: cz - 1420, z1: cz + 800 },
    { label: '샹들리에 주포신 상부 장갑 천장', x0: cx - 86,  x1: cx + 86,  y0: cy + 206, y1: cy + 218, z0: cz - 1420, z1: cz + 800 },
    { label: '샹들리에 주포신 후미 약실 마감벽', x0: cx - 58, x1: cx + 58,  y0: cy + 128, y1: cy + 206, z0: cz + 740,  z1: cz + 800 },

    // 5) 후방 거대 카운터웨이트 포미·장전 요새 블록 (Rear Breech Citadel: 영상 05:04, 17:53 고증)
    //    중앙 하부 통로(x: -54 ~ +54, y: 14 ~ 78m)는 북쪽 끝까지 완전히 비워 두어 예비 냉각장치 타격 후 직진 탈출이 100% 보장됨!
    { label: '샹들리에 후방 포미 요새 좌측동', x0: cx - 235, x1: cx - 74,  y0: cy + 26,  y1: cy + 155, z0: cz + 380,  z1: cz + 920 },
    { label: '샹들리에 후방 포미 요새 우측동', x0: cx + 74,  x1: cx + 235, y0: cy + 26,  y1: cy + 155, z0: cz + 380,  z1: cz + 920 },
    { label: '샹들리에 후방 상부 카운터웨이트', x0: cx - 165, x1: cx + 165, y0: cy + 218, y1: cy + 256, z0: cz + 440,  z1: cz + 920 },
  ];

  // 6) 하부 탄두 운반 통로 천장을 가로지르는 8개의 수평 강철 크로스빔 (Trench Overhead Cross-Beams: 영상 14:46~14:49, 16:34~17:02 고증)
  //    y = 78 ~ 86m 높이에 가로로 걸쳐져 있어 통로 내부 비행(y: 14~78m) 시 머리 위로 스쳐 지나감!
  for (const bz of CHAND_CROSSBEAM_Z) {
    boxes.push({ label: '샹들리에 하부 통로 천장 크로스빔', x0: cx - 74, x1: cx + 74, y0: cy + 78, y1: cy + 86, z0: cz + bz - 16, z1: cz + bz + 16 });
  }

  // 7) 냉각 둑 사이사이의 중장갑 격벽 블록 & 4쌍의 수직 열교환·배기 타워 (영상 05:04 좌측 타워 및 05:13 단차 블록 고증)
  for (const tz of [-680, -420, -160, 100, 360]) {
    boxes.push({ label: '샹들리에 좌현 냉각 구획 격벽', x0: cx - 135, x1: cx - 74, y0: cy + 26, y1: cy + 62, z0: cz + tz - 24, z1: cz + tz + 24 });
    boxes.push({ label: '샹들리에 우현 냉각 구획 격벽', x0: cx + 74,  x1: cx + 135, y0: cy + 26, y1: cy + 62, z0: cz + tz - 24, z1: cz + tz + 24 });
  }
  for (const tz of [-680, -420, -160, 100]) {
    boxes.push({ label: '샹들리에 좌현 수직 배기 타워', x0: cx - 132, x1: cx - 106, y0: cy + 62, y1: cy + 136, z0: cz + tz - 18, z1: cz + tz + 18 });
    boxes.push({ label: '샹들리에 우현 수직 배기 타워', x0: cx + 106, x1: cx + 132, y0: cy + 62, y1: cy + 136, z0: cz + tz - 18, z1: cz + tz + 18 });
  }

  // 8) 외곽 성벽 바깥쪽 계단식 버트레스 6쌍 & 얼음 바다 위로 길게 뻗은 빙하 고정 아웃리거 지지대 6쌍 (영상 04:09, 06:28 고증)
  for (const rz of CHAND_RIB_Z) {
    boxes.push({ label: '샹들리에 좌현 외벽 버트레스',     x0: cx - 420, x1: cx - 365, y0: cy + 14, y1: cy + 52, z0: cz + rz - 44, z1: cz + rz + 44 });
    boxes.push({ label: '샹들리에 우현 외벽 버트레스',     x0: cx + 365, x1: cx + 420, y0: cy + 14, y1: cy + 52, z0: cz + rz - 44, z1: cz + rz + 44 });
    boxes.push({ label: '샹들리에 좌현 외곽 빙하 아웃리거', x0: cx - 560, x1: cx - 420, y0: cy,      y1: cy + 20, z0: cz + rz - 26, z1: cz + rz + 26 });
    boxes.push({ label: '샹들리에 우현 외곽 빙하 아웃리거', x0: cx + 420, x1: cx + 560, y0: cy,      y1: cy + 20, z0: cz + rz - 26, z1: cz + rz + 26 });
  }

  // 9) 샹들리에 상징 구조물: 7열 초고층 트윈 수직 마스트(Twin Vertical Suspension Masts: y = 218 ~ 410m) 및 수평 사다리 크로스바 (영상 04:08, 05:11 고증)
  for (const gz of CHAND_GANTRY_Z) {
    boxes.push({ label: '샹들리에 주포 현수 수직 마스트(좌)', x0: cx - 84, x1: cx - 62, y0: cy + 218, y1: cy + 410, z0: cz + gz - 14, z1: cz + gz + 14 });
    boxes.push({ label: '샹들리에 주포 현수 수직 마스트(우)', x0: cx + 62, x1: cx + 84, y0: cy + 218, y1: cy + 410, z0: cz + gz - 14, z1: cz + gz + 14 });
    for (const cyBar of [255, 305, 355]) {
      boxes.push({ label: '샹들리에 마스트 수평 크로스바', x0: cx - 62, x1: cx + 62, y0: cy + cyBar - 5, y1: cy + cyBar + 5, z0: cz + gz - 8, z1: cz + gz + 8 });
    }
  }

  // 10) 주포신 전면 육각 방열 셔터 게이트 (z = cz - 1405, 예비 냉각장치 파괴로 열리기 전까지 포구 입구를 물리적으로 차단, 영상 17:08, 17:33)
  const openShift = (ch.barrelOpenFrac || 0) * 56;
  if (openShift < 54) {
    const gateW = (58 - openShift) * 0.5;
    const lx = cx - 29 - openShift * 0.5;
    const rx = cx + 29 + openShift * 0.5;
    boxes.push({ label: '샹들리에 주포신 전면 방열 게이트', x0: lx - gateW, x1: lx + gateW, y0: cy + 128, y1: cy + 206, z0: cz - 1418, z1: cz - 1390 });
    boxes.push({ label: '샹들리에 주포신 전면 방열 게이트', x0: rx - gateW, x1: rx + gateW, y0: cy + 128, y1: cy + 206, z0: cz - 1418, z1: cz - 1390 });
  }

  // 11) 아직 파괴되지 않은 상부 방어벽(SHIELDING #5 ~ #10) 지형 판정 (폭탄·미사일을 막아내고 타격 시 300 HP가 깎여 파괴됨!)
  if (ch.parts) {
    for (const p of ch.parts) {
      if (!p.alive || p.destroyed) continue;
      if (p.partType === 'coolingCover') {
        boxes.push({
          label: p.callsign || '냉각장치 상부 방어벽 [SHIELDING]',
          partRef: p,
          x0: p.pos[0] - 28, x1: p.pos[0] + 28,
          y0: p.pos[1] - 6,  y1: p.pos[1] + 6,
          z0: p.pos[2] - 42, z1: p.pos[2] + 42,
        });
      }
    }
  }
  ch._boxCacheKey = cacheKey;
  ch._boxCache = boxes;
  return boxes;
}

// 점(pos, 반경 pad)이 샹들리에 3D 구조물(AABB 블록 + 7열 사선 A-프레임 지지 철골 + 주포신-하부통로 사이 트러스 기둥)에 닿았는지 정밀 검사
function hitChandelierStructure(W, pos, pad) {
  const ch = W && W.chandelier;
  if (!ch || !ch.alive || !pos) return null;
  const r = pad || 0;
  const cx = ch.pos[0], cy = ch.pos[1], cz = ch.pos[2];

  // 빠른 광역 바운딩 체크
  if (Math.abs(pos[0] - cx) > 600 || pos[1] > cy + 430 || Math.abs(pos[2] - cz) > 1550) return null;

  // 1) AABB 구조물 블록 검사
  const boxes = getChandelierCollisionBoxes(ch);
  for (const b of boxes) {
    if (pos[0] + r >= b.x0 && pos[0] - r <= b.x1 &&
        pos[1] + r >= b.y0 && pos[1] - r <= b.y1 &&
        pos[2] + r >= b.z0 && pos[2] - r <= b.z1) {
      return b;
    }
  }

  // 2) 7열 외곽 사선 A-프레임 갠트리 지지 다리 (Diagonal A-Frame Gantry Struts: 영상 04:08, 05:09, 14:33 고증)
  //    주포신 상단 마스트(x = ±78, y = cy+250)에서 활주로 안쪽 기단(x = ±225, y = cy+14)으로 비스듬히 뻗어 내려오는 거대 사선 철골 다리 7쌍!
  if (pos[1] >= cy + 14 && pos[1] <= cy + 255) {
    const t = clamp((pos[1] - (cy + 14)) / (250 - 14), 0, 1);
    const strutAbsX = 225 + (78 - 225) * t;
    const dxStrut = Math.abs(Math.abs(pos[0] - cx) - strutAbsX);
    if (dxStrut <= 10 + r) {
      for (const gz of CHAND_GANTRY_Z) {
        if (Math.abs(pos[2] - (cz + gz)) <= 12 + r) {
          return {
            label: '샹들리에 A-프레임 사선 지지 철골',
            x0: pos[0] - 12, x1: pos[0] + 12,
            y0: pos[1] - 12, y1: pos[1] + 12,
            z0: cz + gz - 12, z1: cz + gz + 12,
          };
        }
      }
    }
  }

  // 3) 주포신 하단(y=120m)과 내측 통로 벽 상단(y=78m) 사이의 수직·사선 현수 트러스 기둥 (x = ±68m, z = CHAND_GANTRY_Z)
  if (pos[1] >= cy + 78 && pos[1] <= cy + 120) {
    if (Math.abs(Math.abs(pos[0] - cx) - 68) <= 9 + r) {
      for (const gz of CHAND_GANTRY_Z) {
        if (Math.abs(pos[2] - (cz + gz)) <= 10 + r) {
          return {
            label: '샹들리에 주포신 하부 현수 트러스',
            x0: pos[0] - 10, x1: pos[0] + 10,
            y0: pos[1] - 10, y1: pos[1] + 10,
            z0: cz + gz - 10, z1: cz + gz + 10,
          };
        }
      }
    }
  }

  return null;
}

function stepChandelierCollisions(W, dt) {
  const ch = W && W.chandelier;
  if (!ch || !ch.alive || W.cutscene) return;
  const P = W.player;

  // 1) 플레이어 기체와 샹들리에 각 구조물(통로 벽·바닥·천장, 포신 격벽·게이트, 상부 커버) 충돌 판정
  if (P && P.alive) {
    const hitBox = hitChandelierStructure(W, P.pos, 2.2);
    if (hitBox) {
      call(W, 'CRASH — CHANDELIER STRUCTURE COLLISION!', '#ff3a3a');
      killAc(W, P, `CRASH: ${hitBox.label} 충돌`);
      return;
    }
    // 각 파괴 가능 부위(냉각장치, 예비냉각장치, 코어, 대공포) 본체와의 직접 몸통 충돌 판정
    for (const p of (ch.parts || [])) {
      if (!p.alive || p.destroyed) continue;
      if (V.dist(P.pos, p.pos) <= 10.5) {
        call(W, `CRASH — COLLIDED WITH ${p.name}!`, '#ff3a3a');
        killAc(W, P, `CRASH: ${p.callsign || p.name} 구조물 충돌`);
        return;
      }
    }
  }

  // 2) 적기 및 아군 윙맨/무인기의 샹들리에 구조물 충돌 및 통로 외곽 고도 회피
  for (const u of [...(W.escorts || []), ...(W.wingmen || [])]) {
    if (!u || !u.alive) continue;
    const hb = hitChandelierStructure(W, u.pos, 1.8);
    if (hb) {
      if (u.side === 1 && P && P.alive && V.dist(u.pos, P.pos) <= 5500 && typeof awardManeuverKillMastery === 'function') {
        awardManeuverKillMastery(W, u);
      }
      killAc(W, u, `${hb.label} 충돌`);
    }
  }

  // 3) 자유낙하 폭탄(W.bombs): 샹들리에 상부 슬래브/기단/커버에 닿으면 그 표면에서 즉시 착탄 폭발!
  for (const b of (W.bombs || [])) {
    if (!b.alive) continue;
    const hb = hitChandelierStructure(W, b.pos, 1.5);
    if (hb) {
      b.alive = false;
      if (b.isSub) {
        const B = BOMB[b.type] || BOMB.cbu87;
        W.fx.push({ type: 'boom', pos: b.pos.slice(), t: 0.25, big: false });
        if (hb.partRef && hb.partRef.alive) hurt(W, hb.partRef, B.subDmg || 240, B.name + ' 자탄');
      } else {
        bombExplode(W, b, b.pos.slice());
      }
    }
  }

  // 4) 활공폭탄 SDB / JDAM (W.sdbs): 구조물에 닿으면 그 위치에서 폭발
  for (const a of (W.sdbs || [])) {
    if (!a.alive) continue;
    const hb = hitChandelierStructure(W, a.pos, 1.2);
    if (hb) {
      if (hb.partRef && a.targetEntity === hb.partRef) continue;
      sdbExplode(W, a, a.pos.slice());
    }
  }

  // 5) 공대지 미사일 (AGM-65, Kh-59ME, Kh-69, Kh-29TE, Kh-47M2, 대함미사일, Kh-31P/AARGM-ER, ADMM/BML-U) 구조물 충돌
  for (const a of (W.agms || [])) {
    if (!a.alive) continue;
    const hb = hitChandelierStructure(W, a.pos, 1.0);
    if (hb && (!hb.partRef || a.targetEntity !== hb.partRef)) {
      a.alive = false;
      agmExplode(W, a, a.pos.slice());
    }
  }
  for (const a of (W.kh59s || [])) {
    if (!a.alive) continue;
    if (hitChandelierStructure(W, a.pos, 1.2)) kh59Explode(W, a, a.pos.slice());
  }
  for (const a of (W.kh69s || [])) {
    if (!a.alive) continue;
    if (hitChandelierStructure(W, a.pos, 1.2)) kh69Explode(W, a, a.pos.slice());
  }
  for (const a of (W.kh29s || [])) {
    if (!a.alive) continue;
    if (hitChandelierStructure(W, a.pos, 1.2)) kh29Explode(W, a, a.pos.slice());
  }
  for (const a of (W.kh47s || [])) {
    if (!a.alive) continue;
    if (hitChandelierStructure(W, a.pos, 1.5)) kh47Explode(W, a, a.pos.slice());
  }
  for (const a of [...(W.ashms || []), ...(W.kh31ps || [])]) {
    if (!a.alive) continue;
    const hb = hitChandelierStructure(W, a.pos, 1.2);
    if (hb) {
      a.alive = false;
      W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
      if (hb.partRef && hb.partRef.alive) hurt(W, hb.partRef, a.dmg || 800, a.name || '미사일');
    }
  }
  for (const m of (W.admms || [])) {
    if (!m.alive) continue;
    const hb = hitChandelierStructure(W, m.pos, 0.8);
    if (hb) {
      if (hb.partRef && m.tgt === hb.partRef) continue;
      m.alive = false;
      W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: false });
      if (hb.partRef && hb.partRef.alive) {
        const SPEC = m.spec || ADMM_SPEC;
        hurt(W, hb.partRef, SPEC.dmg, SPEC.name, { by: 'player', type: 'aim120' }, m.pos, m.vel);
      }
    }
  }

  // 6) 공대공 미사일(W.missiles) 및 기총탄(W.bullets): 통로 벽이나 포신 격벽, 닫힌 셔터 게이트, 상부 커버에 막히면 폭발/소멸!
  for (const m of (W.missiles || [])) {
    if (!m.alive) continue;
    const hb = hitChandelierStructure(W, m.pos, 0.8);
    if (hb) {
      if (hb.partRef && m.tgt === hb.partRef) continue;
      m.alive = false;
      W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: false });
      if (hb.partRef && hb.partRef.alive && m.owner && m.owner.side === 0) {
        const dmg = missileDmgVsAir(m, hb.partRef);
        if (m.owner.kind === 'player') recordPlayerDmg(hb.partRef, m.type, dmg);
        hurt(W, hb.partRef, dmg, wpnDisplayName(m.owner, m.type), m.owner.kind === 'player' ? { by: 'player', type: m.type } : null, m.pos, m.vel);
      }
    }
  }
  for (const b of (W.bullets || [])) {
    if (!b.alive) continue;
    const hb = hitChandelierStructure(W, b.pos, 0.4);
    if (hb) {
      b.alive = false;
      if (b.side === 0 && hb.partRef && hb.partRef.alive) {
        recordPlayerDmg(hb.partRef, 'gun', b.dmg);
        hurt(W, hb.partRef, b.dmg, '기총', { by: 'player', type: 'gun' }, b.pos, b.vel);
        W.gunHitT = W.t;
      }
    }
  }
}

function stepChandelier(W, dt) {
  stepChandelierCollisions(W, dt);
  const ch = W.chandelier, P = W.player, C = MISSION9;
  if (!ch || !ch.alive || W.cutscene) return;
  ch.t += dt;

  // 스타우로스(Stauros) 다탄두 순항미사일 주기적 레일건 포구 발사 연출 (영상 05:14, 08:15, 10:17 고증 — Phase 1·2 동안 52초 주기로 포구에서 거대한 섬광과 함께 발사!)
  if (ch.phase < 3 && !W.over) {
    if (ch.staurosTimer == null) ch.staurosTimer = 24.0;
    const prevSt = ch.staurosTimer;
    ch.staurosTimer -= dt;
    if (prevSt > 12.0 && ch.staurosTimer <= 12.0) {
      call(W, 'STAUROS LOADING — CONVEYOR TRENCH ACTIVE!', '#ffaa44');
      msg(W, '샹들리에 발사실: "스타우로스 발사 준비 중. 하부 탄두 운반 통로를 통해 포신으로 탄두 이송 개시!"', 4.0);
    } else if (prevSt > 5.0 && ch.staurosTimer <= 5.0) {
      call(W, 'STAUROS LAUNCH IN 5 SECONDS!', '#ff4a4a');
    } else if (ch.staurosTimer <= 0) {
      ch.staurosTimer = C.staurosInterval || 52.0;
      ch.muzzleFlashT = 2.4;
      const mPos = [ch.pos[0], ch.pos[1] + 166, C.barrel.zMouth - 20];
      for (let k = 0; k < 5; k++) {
        W.fx.push({ type: 'boom', pos: [mPos[0] + rsym(25), mPos[1] + rsym(18), mPos[2] - k * 55], t: 0, big: true });
      }
      emitRailgunFx(W, { p0: mPos, p1: [mPos[0], mPos[1] + 2200, mPos[2] - 28000], scale: 3.6, palette: 'chandelier_icegold', dur: 2.5, owner: ch });
      triggerRailgunShake(W, mPos, 3.6, false);
      call(W, 'STAUROS CRUISE MISSILE LAUNCHED!', '#ff3a3a');
      msg(W, '경고: 샹들리에 주포신에서 스타우로스 다탄두 순항미사일이 발사되었습니다! 냉각 장치를 신속히 파괴해 발사를 저지하십시오!', 4.5);
    }
  }
  if (ch.muzzleFlashT > 0) ch.muzzleFlashT = Math.max(0, ch.muzzleFlashT - dt);

  // 0) 남쪽 특수 공중 재보급 & 기체 전 부위(콕핏 포함!) 100% 완전 수리 라인
  W.airResupplyCd = Math.max(0, (W.airResupplyCd || 0) - dt);
  if (P && P.alive && !W.over && W.airResupplyCd <= 0 && P.pos[2] <= C.resupplyLineZ && Math.abs(P.pos[0]) <= C.resupplyHalfX) {
    const sys = P.subsys;
    const hasAnyDmg = (P.hp < P.ac.hp) || (sys && ['cockpit', 'computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR'].some((k) => sys[k] && sys[k].dmg > 0));
    if (resupplyNeeds(W, P) || hasAnyDmg) {
      const L = loadoutsOf(P.ac, W.mission)[P.loadoutIdx];
      P.st = loadoutStores(P.ac, L);
      P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
      P.fuel = P.ac.fuelLb;
      if (P.hasDropTank) { P.extFuel = P.extFuelMax || 4000; P._extTankEmptyMsg = false; }
      P.regenT = -1; P.admmRegenT = -1; P.gunHeat = 0; P.gunOverheated = false; P.gunLockT = 0; P._fuelMsg = 0;
      repairAllSubsystemsFull(P);
      for (const w of (W.wingmen || [])) {
        if (w.alive) { w.st = Object.assign({}, w.baseSt || WINGMAN.stores); w.hp = w.hpMax || w.hp; w.wmDmg = 0; }
      }
      W.airResupplyCd = C.resupplyCooldown;
      call(W, 'AIR RESUPPLY & FULL AIRFRAME OVERHAUL COMPLETE!', '#7dff8a');
      msg(W, '특수 공중 보급선 통과 — 모든 무장·연료 재보급 및 조종석 포함 기체 전 부위 100% 완전 수리가 완료되었습니다!', 5);
    }
  }

  for (const p of ch.parts) {
    if (p.hp <= 0 && !p.destroyed) {
      p.destroyed = true;
      p.alive = false;
    }
    p.pos = chandToWorld(ch, p.relPos);
    if (p.partType === 'coolingUnit' && p.covered && p.coverKey) {
      const cov = ch.parts.find((c) => c.partKey === p.coverKey);
      if (cov && (!cov.alive || cov.destroyed)) {
        p.covered = false;
        p.hitDirRule = null;
      }
    }
  }

  const coolUnits = ch.parts.filter((p) => p.partType === 'coolingUnit');
  const coolLeft = coolUnits.filter((p) => !p.destroyed && p.alive).length;
  const backupPart = ch.parts.find((p) => p.partType === 'backupCooling');
  const corePart = ch.parts.find((p) => p.partType === 'barrelCore');

  if (coolLeft <= 5 && !W.radioDone.halfCooling && typeof triggerScenarioEvent === 'function') {
    triggerScenarioEvent(W, 'halfCooling', false);
  }

  // [Phase 1 -> W2 하부 통로 컷신 -> Phase 2] 주 냉각 장치 10기 모두 파괴 시!
  if (ch.phase === 1 && coolLeft === 0 && !ch.w2CutscenePlayed) {
    startM9W2TrenchCutscene(W);
    return;
  }

  // [Phase 2 -> Phase 3] 하부 통로 내부의 예비 냉각 장치 파괴 시: 거대 주포신 배럴 개방 & 내부 중심 코어 활성화!
  if (ch.phase === 2 && backupPart && (backupPart.destroyed || !backupPart.alive)) {
    ch.phase = 3;
    ch.barrelOpen = true;
    W.phase = 'CHAND_BARREL';
    for (const p of ch.parts) {
      if (p.phase3Only) {
        p.alive = true;
        p.destroyed = false;
      }
    }
    call(W, 'MAIN BARREL OPENED — FLY INSIDE BARREL & DESTROY CORE!', '#ff2a55');
    msg(W, '예비 냉각 장치 완파! 뒤쪽 통로 출구로 직진해 탈출한 뒤, 활짝 열린 상부 「주포신 배럴 입구(고도 82~160m)」 안으로 날아 들어가 내부 코어를 파괴하십시오!', 8);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'backupDestroyed', true);
    if (typeof saveCheckpoint === 'function') saveCheckpoint(W, '예비 냉각 장치 파괴 · 주포신 개방 (Phase 3 진입)', { resupplyOnLoad: true, persistent: true });
  }

  if (ch.barrelOpen) {
    ch.barrelOpenFrac = Math.min(1, (ch.barrelOpenFrac || 0) + dt * 0.45);
  }

  // [Phase 3 클리어 판정] 포신 내부 코어 파괴 시 샹들리에 대폭발 클리어 & PW-Mk.I 해금!
  if (ch.phase === 3 && corePart && (corePart.destroyed || !corePart.alive)) {
    ch.alive = false;
    for (const p of ch.parts) p.alive = false;
    for (let k = -4; k <= 4; k++) {
      W.fx.push({ type: 'boom', pos: [ch.pos[0] + rsym(80), ch.pos[1] + 95, ch.pos[2] + k * 140], t: 0, big: true });
    }
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'coreDestroyed', true);
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    if (typeof unlockAce === 'function' && unlockAce('pwmk1')) {
      W.unlocked = 'pwmk1';
      call(W, 'CHANDELIER CORE DESTROYED — PW-Mk.I UNLOCKED!', '#ffd24a');
      msg(W, '샹들리에 주포신 내부 코어 완파! 최종 실험기 PW-Mk.I이 플레이어블 기체로 해금되었습니다! — SP4 CLEAR!', 10);
    } else {
      call(W, 'CHANDELIER CORE DESTROYED — SPECIAL MISSION 4 ACCOMPLISHED!', '#7dff8a');
      msg(W, '샹들리에 주포신 내부 코어 완파! 초대형 레일건 요새가 연쇄 폭발하며 완전히 붕괴되었습니다! — SP4 CLEAR!', 9);
    }
    return;
  }

  if (!P || !P.alive) return;

  if (isTestCeasefire(W)) return;
  // 저연사 대공포(SAM 없음!) 사격 처리
  const AA = C.lowRateAag;
  for (const wpn of ch.parts) {
    if (!wpn.alive || wpn.partType !== 'chandAag') continue;
    const d = V.dist(wpn.pos, P.pos);
    if (d > AA.range || d < 120) { wpn.burstT = 0; wpn.gunAcc = 0; continue; }
    if (wpn.coolT > 0) { wpn.coolT -= dt; continue; }
    wpn.burstT = (wpn.burstT || 0) + dt;
    wpn.gunAcc = (wpn.gunAcc || 0) + AA.rate * dt;
    while (wpn.gunAcc >= 1) {
      wpn.gunAcc -= 1;
      const tof = d / AA.muzzle;
      const lead = V.madd(P.pos, P.vel, tof);
      lead[1] += 0.5 * G0 * tof * tof;
      const fireDir = V.norm(V.add(V.norm(V.sub(lead, wpn.pos)), [rsym(AA.sigma), rsym(AA.sigma), rsym(AA.sigma)]));
      W.bullets.push({
        pos: [wpn.pos[0], wpn.pos[1] + 3, wpn.pos[2]],
        vel: V.mul(fireDir, AA.muzzle),
        t: 0, life: AA.life, side: 1, dmg: AA.dmg, alive: true, src: '샹들리에 저연사 대공포',
      });
    }
    if (wpn.burstT >= AA.burstOn) {
      wpn.burstT = 0; wpn.coolT = AA.burstOff; wpn.gunAcc = 0;
    }
  }
}

function stepMission9(W, dt) {
  if (W.chandelier && !W.chandelier.alive && !W.over) {
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    if (typeof unlockAce === 'function' && unlockAce('pwmk1')) {
      W.unlocked = 'pwmk1';
    }
  }
}


// =====================================================================
// 실습형 전술 훈련장 월드 빌더 & 스텝 판정 (buildTrainingWorld / stepTrainingWorld)
// =====================================================================
function buildTrainingWorld(courseKey, preferredAcKey) {
  const course = (typeof TRAINING_COURSES !== 'undefined' && TRAINING_COURSES.find((c) => c.key === courseKey)) || TRAINING_COURSES[0];
  let acKey;
  if (course.isStealthCourse) {
    acKey = (UNLOCKS.f22 ? 'f22' : UNLOCKS.su57 ? 'su57' : UNLOCKS.f35c ? 'f35c' : 'f22');
  } else if (course.isBfmCourse && preferredAcKey && AIRCRAFT[preferredAcKey] && preferredAcKey !== 'ac130' && preferredAcKey !== 'a10' && preferredAcKey !== 'tu160') {
    acKey = preferredAcKey;
  } else {
    acKey = course.defaultAc || 'f18';
  }
  const loMission = course.key === 'T2_AG_SEAD' ? 2 : course.key === 'T3_ASHM_FLEET' ? 4 : course.key === 'T5_CANYON_BOMB' ? 6 : 1;

  const W = newWorld({ air: true, god: true, aircraft: acKey, loadout: 0, mission: loMission, difficulty: 'normal' });
  W.isTraining = true;
  W.trainingCourse = course;
  W.trainingKey = course.key;
  W.trainingCourseKey = course.key;
  W.trainingStep = 0;
  W.god = true;
  W.bombers = []; W.escorts = []; W.ground = []; W.allies = []; W.wingmen = []; W.sams = []; W.missiles = [];
  W.radioQueue = []; W.radioCur = null; W.radioDone = { start: true, airborne: true };

  const P = W.player;
  P.pos = [0, 2200, 0]; P.vel = [0, 0, 230];
  P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.80;

  if (course.isBfmCourse) {
    MISSION3_ACTIVE = true; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.st.aim9 = 0; P.st.aim120 = 0; P.st.aim7 = 0; P.st.gun = 0;
    P.wsel = 4;
    setupBfmDrillStep(W, 0);
  } else if (course.key === 'T2_AG_SEAD') {
    MISSION3_ACTIVE = false; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.bombType = 'mk84'; P.st.bomb = 6; P.bombArms = [0.6, 0.6, 0.4, 0.4, 0.2, 0.2];
    P.hasAgm = true; P.st.agm = 6;
    P.hasKh31p = true; P.st.kh31p = 6;
    P.slotMode = {};
    setActiveSlotWeapon(P, 6, 'AGM');
    P.wsel = 5;
    W.trainingTgtBomb = mkGround('aag', 0, 5800, { name: '폭격 표적 #1 (CCIP 폭탄용)', burstT: 0, pauseT: 999, gunAcc: 0 });
    W.trainingTgtAgm = mkGround('aag', 900, 10500, { name: '정밀 표적 #2 (AGM-65용)', burstT: 0, pauseT: 999, gunAcc: 0 });
    W.trainingSam = null;
    W.ground.push(W.trainingTgtBomb, W.trainingTgtAgm);
  } else if (course.key === 'T3_ASHM_FLEET') {
    MISSION3_ACTIVE = true; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.hasAshm = true; P.st.ashm = 8; P.wsel = 9;
    const spec = SHIPS.ddg;
    W.ground.push({
      id: ++_id, kind: 'ship', shipType: 'ddg', name: '표적 구축함 (CIWS 방공 가동)',
      side: 1, alive: true, hp: spec.hp, hpMax: spec.hp, radius: spec.radius,
      pos: [0, 0, 13500], vel: [0, 0, 0],
      state: 'IDLE', lockT: 0, reloadT: 999, stock: 0,
      samBurstLeft: 0, samBurstT: 0, samBurstTgt: null,
      essmState: 'IDLE', essmLockT: 0, essmReloadT: 999, essmStock: 0,
      essmBurstLeft: 0, essmBurstT: 0, essmBurstTgt: null, essmTgt: null,
      ciwsMounts: 2, ciwsAmmo: 99999, burstT: 0, coolT: 0, gunAcc: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0
    });
  } else if (course.key === 'T4_MULTI_BVR') {
    MISSION3_ACTIVE = true; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.st.aim120 = 12; P.wsel = 2;
    for (let i = 0; i < 4; i++) {
      const e = mkBomber([(i - 1.5) * 3200, 2400 + (i % 2) * 300, 22000], [0, 0, -1]);
      e.name = `연습 표적기 #${i + 1}`; e.hp = e.hpMax = 80;
      W.bombers.push(e);
    }
  } else if (course.key === 'T5_CANYON_BOMB') {
    MISSION3_ACTIVE = false; MISSION4_ACTIVE = true; MISSION45_ACTIVE = false;
    const startZ = MISSION4.totalDist - 8500;
    P.pos = [canyonCenterX(startZ), 420, startZ];
    P.bombType = 'mk84'; P.st.bomb = 6; P.bombArms = [0.6, 0.6, 0.4, 0.4, 0.2, 0.2];
    P.hasAgm = true; P.st.agm = 4; P.wsel = 5;
    const siloX = canyonCenterX(MISSION4.totalDist), siloZ = MISSION4.totalDist;
    const silo = mkGround('silo', siloX, siloZ, { name: '목표 미사일 사일로' });
    W.ground.push(silo); W.silo = silo;
    for (let i = 0; i < 5; i++) {
      const ax = siloX + (i - 2) * 28, az = siloZ - 260;
      const a = mkAc('tank', [ax, terrainH(ax, az) + 1.5, az], [0, 0, 1], { side: 0, hp: 1, hpMax: 1, radius: 4, friendly: true });
      a.vel = [0, 0, 0]; W.allies.push(a);
    }
  } else if (course.key === 'TS_STEALTH') {
    MISSION3_ACTIVE = true; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.stealthLock = P.ac.stealthLock || 5000;
    // 전역 AIRCRAFT 템플릿을 변조하지 않고 훈련 세션 인스턴스 복사본에만 IRST 활성화
    P.ac = Object.assign({}, P.ac, { hasIrst: true });
    P.hasSdb = true; P.st.sdb = 8; P.st.aim120 = 6; P.st.aim9 = 4;
    P.wsel = 5;
    const sam = mkGround('sam', 0, 18000, { name: '방공 레이더 SAM (스텔스 테스트)', state: 'IDLE', lockT: 0, stock: 20, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0 });
    W.ground.push(sam);
  }
  call(W, `TRAINING: ${course.title}`, '#7dff8a');
  msg(W, course.isBfmCourse
    ? `${course.title} 개시 — 실제 비행 기동 조건을 충족해야 다음 단계로 진행됩니다 (F7: 현재 단계 재시작 · Backspace: 격납고)`
    : `${course.title} 개시 — 무적 및 탄약 자동 보충이 적용됩니다 (Backspace: 격납고 복귀)`, 6);
  return W;
}

function bfmAngDiffDeg(a, b) {
  let d = ((a - b + 540) % 360) - 180;
  return d;
}

function bfmHdgDeg(vec) {
  const h = Math.atan2(vec[0], vec[2]) * R2D;
  return (h + 360) % 360;
}

function setupBfmDrillStep(W, stepIdx) {
  const course = W.trainingCourse;
  if (!course || !course.steps || !course.steps[stepIdx]) return;
  const step = course.steps[stepIdx];
  const id = step.id;
  const P = W.player;

  // 기본 플레이어 자세/고도/속도 프리셋
  let pPos = [0, 3500, 0], pSpd = 250, pThr = 0.85, pAb = false;
  let dPos = [0, 3500, 1400], dFwd = [0, 0, 1], dSpd = 210, dMode = 'LEVEL';

  if (id === 'BFM_UNLOADING') {
    pPos = [0, 3200, 0]; pSpd = 165; pThr = 0.72; pAb = false;
    dPos = [0, 3250, -1100]; dFwd = [0, 0, 1]; dSpd = 195; dMode = 'GENTLE_FOLLOW';
  } else if (id === 'BFM_IMMELMANN') {
    pPos = [0, 3500, 0]; pSpd = 295; pThr = 1.0; pAb = true;
    dPos = [0, 3900, 2600]; dFwd = [0, 0, -1]; dSpd = 190; dMode = 'LEVEL';
  } else if (id === 'BFM_SPLIT_S') {
    pPos = [0, 5800, 0]; pSpd = 235; pThr = 0.85; pAb = false;
    dPos = [0, 4700, -1600]; dFwd = [0, 0, -1]; dSpd = 210; dMode = 'LEVEL';
  } else if (id === 'BFM_PITCHBACK') {
    pPos = [0, 3200, 0]; pSpd = 285; pThr = 1.0; pAb = true;
    dPos = [900, 3400, 2000]; dFwd = [0, 0, -1]; dSpd = 195; dMode = 'LEVEL';
  } else if (id === 'BFM_HIGH_YOYO') {
    pPos = [0, 3600, 0]; pSpd = 295; pThr = 0.92; pAb = true;
    dPos = [220, 3600, 1350]; dFwd = [0, 0, 1]; dSpd = 195; dMode = 'ORBIT_RIGHT';
  } else if (id === 'BFM_LOW_YOYO') {
    pPos = [0, 4200, 0]; pSpd = 205; pThr = 0.88; pAb = false;
    dPos = [650, 4150, 2200]; dFwd = [0.25, 0, 0.968]; dSpd = 215; dMode = 'ORBIT_RIGHT';
  } else if (id === 'BFM_LAG_ROLL') {
    pPos = [0, 3800, 0]; pSpd = 295; pThr = 0.90; pAb = false;
    dPos = [160, 3800, 1100]; dFwd = [0, 0, 1]; dSpd = 195; dMode = 'ORBIT_RIGHT';
  } else if (id === 'BFM_SLICEBACK') {
    pPos = [0, 5500, 0]; pSpd = 245; pThr = 0.88; pAb = false;
    dPos = [480, 4600, 1200]; dFwd = [0, 0, -1]; dSpd = 205; dMode = 'LEVEL_SOUTH';
  } else if (id === 'BFM_BREAK_TURN') {
    pPos = [0, 3600, 0]; pSpd = 248; pThr = 0.95; pAb = true;
    dPos = [160, 3620, -950]; dFwd = [0, 0, 1]; dSpd = 260; dMode = 'PRESS_SIX';
  } else if (id === 'BFM_BARREL_ROLL_DEF') {
    pPos = [0, 4200, 0]; pSpd = 268; pThr = 0.65; pAb = false;
    dPos = [0, 4220, -1050]; dFwd = [0, 0, 1]; dSpd = 285; dMode = 'PRESS_SIX';
  } else if (id === 'BFM_SCISSORS') {
    pPos = [0, 3800, 0]; pSpd = 240; pThr = 0.60; pAb = false;
    dPos = [220, 3820, -900]; dFwd = [0, 0, 1]; dSpd = 235; dMode = 'PRESS_SIX';
  } else if (id === 'BFM_DEFENSIVE_SPIRAL') {
    pPos = [0, 6000, 0]; pSpd = 265; pThr = 0.55; pAb = false;
    dPos = [0, 6050, -1200]; dFwd = [0, 0, 1]; dSpd = 280; dMode = 'PRESS_SIX';
  }

  P.pos = pPos.slice();
  P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.vel = [0, 0, pSpd];
  P.thr = pThr; P.ab = pAb; P.abToggle = pAb; P.sb = 0; P.G = 1; P.gTime = 0;
  P.onGround = false; P.gear = false; P.flaps = 0;

  // 비무장 협조 표적 드론 1기 배치
  W.escorts = [];
  const drone = mkEscort('16', dPos.slice(), 1, V.norm(dFwd));
  drone.isBfmDrone = true;
  drone.callsign = 'BFM DRONE (비무장)';
  drone.name = '훈련 표적기 (BFM DRONE)';
  drone.hp = drone.hpMax = 99999;
  drone.st = { aim120: 0, aim7: 0, aim9: 0, gun: 0, cm: 0 };
  drone.vel = V.mul(V.norm(dFwd), dSpd);
  drone.droneMode = dMode;
  drone.droneSpd = dSpd;
  drone.droneOrbitAng = 0;
  drone.droneBaseAlt = dPos[1];
  W.escorts.push(drone);

  // 자동 레이더/시각 참조 추적
  if (P.radar) { P.radar.cur = drone.id; }

  const startDist = V.dist(P.pos, drone.pos);
  W.bfmDrill = {
    stepIdx,
    id,
    t: 0,
    phase: 1,
    phaseLabel: 'Phase 1',
    startPos: pPos.slice(),
    startAlt: pPos[1],
    startSpd: pSpd,
    startHdg: bfmHdgDeg(P.f),
    startDist,
    prevHdg: bfmHdgDeg(P.f),
    cumTurnDeg: 0,
    cumRollDeg: 0,
    highGTime: 0,
    unloadTime: 0,
    aimHoldT: 0,
    maxAltGain: 0,
    maxAltDrop: 0,
    minSpdSeen: pSpd,
    maxSpdSeen: pSpd,
    sawPitchUp: false,
    sawInverted: false,
    sawDive: false,
    overshot: false,
    lastBankSign: 0,
    reversals: 0,
    revCooldown: 0,
    spiralTurnDeg: 0,
    metrics: [],
    guidePos: drone.pos.slice(),
    guideDir: [0, 0, 1],
    guideHint: step.guideText || '',
    clearHoldT: 0,
    cleared: false,
  };
  if (typeof CAM !== 'undefined') CAM.init = false;
}

function resetCurrentBfmStep(W) {
  if (!W || !W.isTraining || !W.trainingCourse || !W.trainingCourse.isBfmCourse) return;
  setupBfmDrillStep(W, W.trainingStep || 0);
  call(W, 'BFM STEP RESET — POSITION RESTORED', '#5cf');
  msg(W, '현재 BFM 훈련 단계의 초기 위치·속도로 재배치되었습니다.', 3.2);
}

function stepBfmDrone(W, drone, P, D, dt) {
  if (!drone || !drone.alive) return;
  drone.hp = drone.hpMax = 99999;
  const spd = drone.droneSpd || 200;
  let dd = drone.f.slice();

  if (drone.droneMode === 'LEVEL') {
    dd = V.norm([drone.f[0], (drone.droneBaseAlt - drone.pos[1]) * 0.002, drone.f[2]]) || [0, 0, 1];
  } else if (drone.droneMode === 'LEVEL_SOUTH') {
    dd = V.norm([0, (drone.droneBaseAlt - drone.pos[1]) * 0.002, -1]);
  } else if (drone.droneMode === 'ORBIT_RIGHT') {
    // 부드러운 우측 2.4G 지속 선회 궤도 (공격 BFM 연습용)
    const curH = V.norm([drone.f[0], 0, drone.f[2]]) || [0, 0, 1];
    const nextH = V.norm(rotV(curH, [0, 1, 0], -0.24 * dt)); // 우회전
    const altErr = clamp((drone.droneBaseAlt - drone.pos[1]) * 0.0025, -0.15, 0.15);
    dd = V.norm([nextH[0], altErr, nextH[2]]);
  } else if (drone.droneMode === 'GENTLE_FOLLOW') {
    const toP = V.sub(P.pos, drone.pos);
    const distP = V.len(toP);
    dd = distP > 200 ? V.norm([toP[0], clamp(toP[1] * 0.5, -200, 200), toP[2]]) : drone.f.slice();
  } else if (drone.droneMode === 'PRESS_SIX') {
    // 방어 BFM용 비무장 추격기 (과도한 근접 시 부드럽게 흘러 지나가며 오버슈트 연출)
    const toP = V.sub(P.pos, drone.pos);
    const distP = V.len(toP);
    if (distP > 320 && V.dot(V.norm(toP), drone.f) > -0.15) {
      dd = V.norm(toP);
    } else {
      dd = V.norm([drone.f[0], 0, drone.f[2]]) || [0, 0, 1];
    }
  }
  flyAI(drone, dd, spd, 3.2, dt);
  const minAlt = terrainH(drone.pos[0], drone.pos[2]) + 450;
  if (drone.pos[1] < minAlt) { drone.pos[1] = minAlt; if (drone.vel[1] < 0) drone.vel[1] = 20; }
}

function stepBfmTrainingCourse(W, dt) {
  const course = W.trainingCourse;
  const P = W.player;
  if (!course || !course.isBfmCourse || !W.bfmDrill) return;
  const D = W.bfmDrill;
  const drone = W.escorts.find((e) => e.alive && e.isBfmDrone) || null;
  if (drone) stepBfmDrone(W, drone, P, D, dt);

  // 무장 비활성 유지 (순수 기동 실습)
  P.st.aim9 = 0; P.st.aim120 = 0; P.st.aim7 = 0; P.st.gun = 0;

  D.t += dt;
  const agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
  const spd = V.len(P.vel);
  const gLoad = P.G != null ? P.G : 1.0;
  const pitchDeg = Math.asin(clamp(P.f[1], -1, 1)) * R2D;
  const rollDeg = Math.atan2(-P.r[1], P.u[1]) * R2D;
  const absRollDeg = Math.abs(rollDeg);
  const curHdg = bfmHdgDeg(P.f);
  const hdgDeltaDeg = Math.abs(bfmAngDiffDeg(curHdg, D.startHdg));
  if (Math.abs(pitchDeg) < 82) {
    D.cumTurnDeg += Math.abs(bfmAngDiffDeg(curHdg, D.prevHdg));
    D.prevHdg = curHdg;
  }
  const bodyRollRateDeg = Math.abs((P.w && P.w[2] ? P.w[2] : 0) * R2D);
  const altDelta = P.pos[1] - D.startAlt;
  const spdDelta = spd - D.startSpd;
  D.maxAltGain = Math.max(D.maxAltGain, altDelta);
  D.maxAltDrop = Math.max(D.maxAltDrop, -altDelta);
  D.minSpdSeen = Math.min(D.minSpdSeen, spd);
  D.maxSpdSeen = Math.max(D.maxSpdSeen, spd);

  const distToDrone = drone ? V.dist(P.pos, drone.pos) : 1500;
  const toDroneDir = drone ? V.norm(V.sub(drone.pos, P.pos)) : [0, 0, 1];
  const aimAngleDeg = drone ? V.angle(P.f, toDroneDir) * R2D : 0;

  // 안전 자동 리셋 (저고도 추락 방지 또는 훈련 공역 과이탈)
  if (!D.cleared && (agl < 210 || (drone && distToDrone > 7200 && D.id !== 'BFM_UNLOADING'))) {
    const reason = agl < 210 ? '저고도 안전 한계 도달 — 현재 단계 초기 위치로 자동 복귀!' : '표적기 과이탈 — 현재 단계 초기 위치로 자동 복귀!';
    setupBfmDrillStep(W, W.trainingStep || 0);
    call(W, 'SAFETY AUTO-RESET', '#ffd24a');
    msg(W, reason, 3.5);
    return;
  }

  let stepPassed = false;
  const metrics = [];
  const mkM = (label, curText, targetText, pct, ok) => metrics.push({ label, curText, targetText, pct: clamp(pct, 0, 1), ok: !!ok });

  // ---------------- [12종 BFM 물리 텔레메트리 통과 판정] ----------------
  if (D.id === 'BFM_UNLOADING') {
    const lowGNow = gLoad >= -0.2 && gLoad <= 1.45 && pitchDeg <= 14 && (P.ab || P.thr >= 0.90);
    if (lowGNow) D.unloadTime += dt;
    const distGain = distToDrone - D.startDist;
    const okG = D.unloadTime >= 2.2;
    const okSpd = spdDelta >= 95;
    const okDist = distGain >= 700;
    mkM('0~1.4G 무부하 가속 유지', `${D.unloadTime.toFixed(1)}s`, '2.2s', D.unloadTime / 2.2, okG);
    mkM('속도 회복량', `+${Math.max(0, Math.round(spdDelta))} m/s`, '+95 m/s', spdDelta / 95, okSpd);
    mkM('표적기 이탈 거리 증가', `+${Math.max(0, Math.round(distGain))} m`, '+700 m', distGain / 700, okDist);
    D.phase = okG ? 2 : 1;
    D.phaseLabel = okSpd && okDist ? 'COMPLETE' : (lowGNow ? 'UNLOADING 가속 중' : '기수 낮추고 0~1.4G + AB 유지');
    D.guideDir = V.norm([0, -0.06, 1]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1500);
    D.guideHint = !lowGNow ? '선회를 풀고 0~1.4G 수평/완강하 + 애프터버너(Z)!' : '가속 유지 중 — 직선으로 속도와 거리를 벌리십시오!';
    stepPassed = okG && okSpd && okDist;
  }
  else if (D.id === 'BFM_IMMELMANN') {
    if (pitchDeg >= 55) D.sawPitchUp = true;
    if (D.sawPitchUp && (absRollDeg >= 120 || P.u[1] < -0.35) && altDelta >= 380) D.sawInverted = true;
    const okClimb = D.sawPitchUp && D.maxAltGain >= 550;
    const okInv = D.sawInverted;
    const okRev = D.sawInverted && absRollDeg <= 40 && Math.abs(pitchDeg) <= 32 && hdgDeltaDeg >= 145;
    mkM('1) 반루프 상승 (+55° & +550m)', `+${Math.max(0, Math.round(D.maxAltGain))} m`, '+550 m', D.maxAltGain / 550, okClimb);
    mkM('2) 배면 정점 통과 (|롤|>120°)', okInv ? 'PASS' : `${Math.round(absRollDeg)}°`, '120°+', okInv ? 1 : (D.sawPitchUp ? absRollDeg / 120 : 0), okInv);
    mkM('3) 수평 반롤 & 145°+ 방향 반전', `${Math.round(hdgDeltaDeg)}°`, '145°+ 수평', okRev ? 1 : (okInv ? hdgDeltaDeg / 145 : 0), okRev);
    D.phase = !D.sawPitchUp ? 1 : !okInv ? 2 : 3;
    D.phaseLabel = D.phase === 1 ? 'Phase 1: 반루프 상승' : D.phase === 2 ? 'Phase 2: 배면 정상 통과' : 'Phase 3: 180° 반롤 수평 회복';
    D.guideDir = D.phase === 1 ? [0, 0.94, 0.34] : D.phase === 2 ? [0, 0.45, -0.89] : [0, 0, -1];
    D.guidePos = V.madd(P.pos, D.guideDir, 1500);
    D.guideHint = D.phase === 1 ? '스틱을 당겨(S) +55° 이상 반루프 상승!' : D.phase === 2 ? '계속 당겨 고도 +550m 배면 정상까지 넘어가십시오!' : '정점에서 A/D로 180° 반롤하여 수평으로 회복하십시오!';
    stepPassed = okClimb && okInv && okRev;
  }
  else if (D.id === 'BFM_SPLIT_S') {
    if (absRollDeg >= 128 || P.u[1] < -0.60) D.sawInverted = true;
    if (D.sawInverted && pitchDeg <= -42) D.sawDive = true;
    const okInv = D.sawInverted;
    const okDive = D.sawDive && D.maxAltDrop >= 500;
    const okRec = okDive && pitchDeg >= -20 && absRollDeg <= 45 && hdgDeltaDeg >= 145 && spdDelta >= 35;
    mkM('1) 180° 배면 롤 진입', okInv ? 'PASS' : `${Math.round(absRollDeg)}°`, '130°+', okInv ? 1 : absRollDeg / 130, okInv);
    mkM('2) 급강하 반루프 (-45° & -500m)', `-${Math.max(0, Math.round(D.maxAltDrop))} m`, '-500 m', D.maxAltDrop / 500, okDive);
    mkM('3) 수평 풀업 & 145°+ 반전/가속', `${Math.round(hdgDeltaDeg)}° / +${Math.max(0, Math.round(spdDelta))}m/s`, '145°+ / +35m/s', okRec ? 1 : (okDive ? Math.min(hdgDeltaDeg / 145, Math.max(0, spdDelta) / 35) : 0), okRec);
    D.phase = !okInv ? 1 : !okDive ? 2 : 3;
    D.phaseLabel = D.phase === 1 ? 'Phase 1: 배면 반롤' : D.phase === 2 ? 'Phase 2: 급강하 반루프' : 'Phase 3: 수평 회복';
    D.guideDir = D.phase === 1 ? [0, -0.15, 0.98] : D.phase === 2 ? [0, -0.88, -0.47] : [0, 0.05, -1];
    D.guidePos = V.madd(P.pos, D.guideDir, 1500);
    D.guideHint = D.phase === 1 ? '먼저 A/D로 180° 배면(인버티드) 상태로 뒤집으십시오!' : D.phase === 2 ? '배면 상태에서 스틱을 당겨(S) -45° 이하로 급강하 반루프!' : '계속 당겨 수평 회복 및 반대 방향(145°+)으로 빠져나오십시오!';
    stepPassed = okInv && okDive && okRec;
  }
  else if (D.id === 'BFM_PITCHBACK') {
    const inChandelle = absRollDeg >= 32 && absRollDeg <= 82 && pitchDeg >= 18;
    if (inChandelle) D.highGTime += dt;
    const okForm = D.highGTime >= 1.6;
    const okAlt = D.maxAltGain >= 450;
    const okTurn = hdgDeltaDeg >= 150 || D.cumTurnDeg >= 165;
    mkM('경사 상승선회 자세 (뱅크 35~78° / 피치 +20°)', `${D.highGTime.toFixed(1)}s`, '1.6s', D.highGTime / 1.6, okForm);
    mkM('획득 고도 (속도→고도 전환)', `+${Math.max(0, Math.round(D.maxAltGain))} m`, '+450 m', D.maxAltGain / 450, okAlt);
    mkM('기수 방향 전환', `${Math.round(Math.max(hdgDeltaDeg, D.cumTurnDeg))}°`, '155°+', Math.max(hdgDeltaDeg / 150, D.cumTurnDeg / 165), okTurn);
    D.phase = okAlt ? 2 : 1;
    D.phaseLabel = inChandelle ? '경사 상승선회 유지 중' : '뱅크 45~70° + 피치 +20°+ 유지';
    D.guideDir = V.norm([0.55, 0.55, -0.62]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1500);
    D.guideHint = !inChandelle ? '기체를 45°~70° 기울이고 피치 +20° 이상 상승 선회!' : '그대로 180° 방향 전환 + 고도 +450m 이상까지 당겨 올리십시오!';
    stepPassed = okForm && okAlt && okTurn;
  }
  else if (D.id === 'BFM_HIGH_YOYO') {
    const altAboveDrone = drone ? (P.pos[1] - drone.pos[1]) : altDelta;
    D.maxAltGain = Math.max(D.maxAltGain, altAboveDrone);
    if (D.maxAltGain >= 280) D.phase = 2;
    const okUp = D.maxAltGain >= 280;
    const aiming = D.phase === 2 && aimAngleDeg <= 26 && distToDrone <= 2200;
    if (aiming) D.aimHoldT += dt; else D.aimHoldT = Math.max(0, D.aimHoldT - dt * 0.5);
    const okAim = D.aimHoldT >= 1.0;
    mkM('1) 표적기 대비 상방 상승 (+280m)', `+${Math.max(0, Math.round(D.maxAltGain))} m`, '+280 m', D.maxAltGain / 280, okUp);
    mkM('2) 6시 재하강 조준 정렬 (25° 이내 1초)', `${D.aimHoldT.toFixed(1)}s (${Math.round(aimAngleDeg)}°)`, '1.0s', D.aimHoldT / 1.0, okAim);
    D.phaseLabel = D.phase === 1 ? 'Phase 1: 상방 외측 상승' : 'Phase 2: 6시 재하강 조준';
    D.guidePos = D.phase === 1 && drone ? [drone.pos[0] - 250, drone.pos[1] + 450, drone.pos[2] - 200] : (drone ? drone.pos.slice() : P.pos);
    D.guideDir = V.norm(V.sub(D.guidePos, P.pos));
    D.guideHint = D.phase === 1 ? '기수를 올려 표적기보다 +280m 위로 상승해 속도를 고도로 저장!' : '이제 표적기 6시로 재하강하며 기수를 25° 이내로 1초 정렬!';
    stepPassed = okUp && okAim;
  }
  else if (D.id === 'BFM_LOW_YOYO') {
    const altBelowDrone = drone ? (drone.pos[1] - P.pos[1]) : -altDelta;
    D.maxAltDrop = Math.max(D.maxAltDrop, altBelowDrone);
    const spdGain = D.maxSpdSeen - D.startSpd;
    if (D.maxAltDrop >= 220 && spdGain >= 45) D.phase = 2;
    const okLow = D.maxAltDrop >= 220 && spdGain >= 45;
    const okClose = D.phase === 2 && distToDrone <= 1450 && aimAngleDeg <= 28;
    mkM('1) 내측 하방 강하 (-220m) & 가속 (+45m/s)', `-${Math.max(0, Math.round(D.maxAltDrop))}m / +${Math.max(0, Math.round(spdGain))}m/s`, '-220m / +45m/s', Math.min(D.maxAltDrop / 220, spdGain / 45), okLow);
    mkM('2) 표적기 6시 거리 단축 (<1,450m & 28°)', `${Math.round(distToDrone)}m / ${Math.round(aimAngleDeg)}°`, '<1,450m / 28°', okClose ? 1 : (okLow ? clamp((2300 - distToDrone) / 900, 0, 0.95) : 0), okClose);
    D.phaseLabel = D.phase === 1 ? 'Phase 1: 내측 하방 강하 가속' : 'Phase 2: 6시 상승 진입';
    D.guidePos = D.phase === 1 && drone ? [drone.pos[0] + 150, drone.pos[1] - 380, drone.pos[2] + 150] : (drone ? drone.pos.slice() : P.pos);
    D.guideDir = V.norm(V.sub(D.guidePos, P.pos));
    D.guideHint = D.phase === 1 ? '선회 안쪽 하방(-220m)으로 기수를 눌러 중력 가속(+45m/s)!' : '확보한 속도로 표적기 1.4km 이내·28° 안쪽으로 파고드십시오!';
    stepPassed = okLow && okClose;
  }
  else if (D.id === 'BFM_LAG_ROLL') {
    if (bodyRollRateDeg > 18) D.cumRollDeg += bodyRollRateDeg * dt;
    // 표적기 전방 추월(오버슈트) 판정: 플레이어가 드론 전방 80m 이상 앞으로 나가면 경고
    if (drone) {
      const droneToP = V.sub(P.pos, drone.pos);
      if (V.dot(droneToP, drone.f) > 120) D.overshot = true;
    }
    const okRoll = D.cumRollDeg >= 290;
    const okLag = okRoll && !D.overshot && aimAngleDeg <= 35 && distToDrone <= 2200;
    mkM('1) 외측 상방 배럴 롤 누적 회전', `${Math.round(D.cumRollDeg)}°`, '290°+', D.cumRollDeg / 290, okRoll);
    mkM('2) 오버슈트 없이 6시 재정렬 (35° 이내)', D.overshot ? '오버슈트! F7 재시도' : `${Math.round(aimAngleDeg)}°`, '35° 이내', okLag ? 1 : (okRoll && !D.overshot ? clamp((90 - aimAngleDeg) / 55, 0, 0.95) : 0), okLag);
    D.phase = okRoll ? 2 : 1;
    D.phaseLabel = D.overshot ? '오버슈트 발생 (F7 재시도)' : (okRoll ? 'Phase 2: 6시 재정렬' : 'Phase 1: 배럴 롤 360°');
    D.guidePos = drone ? [drone.pos[0], drone.pos[1] + (okRoll ? 0 : 280), drone.pos[2]] : P.pos;
    D.guideDir = V.norm(V.sub(D.guidePos, P.pos));
    D.guideHint = D.overshot ? '표적기 앞으로 추월했습니다! F7로 재시작 후 선회 외측 위로 롤하세요!' : (!okRoll ? '기수를 약간 들고 A/D를 유지해 외측 상방으로 배럴 롤(290°+)!' : '오버슈트 없이 표적기 6시(35° 이내)로 기수를 정렬하십시오!');
    stepPassed = okLag;
  }
  else if (D.id === 'BFM_SLICEBACK') {
    const overBankDive = absRollDeg >= 100 && absRollDeg <= 165 && pitchDeg <= -12;
    if (overBankDive) D.highGTime += dt;
    const okBank = D.highGTime >= 1.1 && D.maxAltDrop >= 400;
    const okTurn = hdgDeltaDeg >= 145 || D.cumTurnDeg >= 155;
    const okAim = okBank && okTurn && aimAngleDeg <= 38;
    mkM('1) 과뱅크 하강 선회 (105~160° & -400m)', `-${Math.max(0, Math.round(D.maxAltDrop))}m (${D.highGTime.toFixed(1)}s)`, '-400m / 1.1s', Math.min(D.maxAltDrop / 400, D.highGTime / 1.1), okBank);
    mkM('2) 150°+ 방향 반전 & 하방 표적 조준', `${Math.round(Math.max(hdgDeltaDeg, D.cumTurnDeg))}° / ${Math.round(aimAngleDeg)}°`, '150°+ / 38°', okAim ? 1 : (okBank ? Math.min(Math.max(hdgDeltaDeg, D.cumTurnDeg) / 150, clamp((90 - aimAngleDeg) / 52, 0, 1)) : 0), okAim);
    D.phase = okBank ? 2 : 1;
    D.phaseLabel = D.phase === 1 ? 'Phase 1: 과뱅크(120°+) 하강 선회' : 'Phase 2: 하방 표적 조준 정렬';
    D.guidePos = drone ? drone.pos.slice() : V.madd(P.pos, [0, -600, -1000], 1);
    D.guideDir = V.norm(V.sub(D.guidePos, P.pos));
    D.guideHint = !okBank ? '105°~160° 과뱅크로 기울여 스틱을 당겨 급하강 선회!' : '방향을 150° 이상 반전해 하방 표적기 38° 이내로 조준하십시오!';
    stepPassed = okAim;
  }
  else if (D.id === 'BFM_BREAK_TURN') {
    const hardPull = gLoad >= 4.8;
    if (hardPull) D.highGTime += dt;
    const okG = D.highGTime >= 1.8;
    const okTurn = hdgDeltaDeg >= 95 || D.cumTurnDeg >= 100;
    mkM('1) 최대 G 급선회 유지 (4.8G+)', `${D.highGTime.toFixed(1)}s (현재 ${gLoad.toFixed(1)}G)`, '1.8s', D.highGTime / 1.8, okG);
    mkM('2) 기수 방향 급전환 (95°+)', `${Math.round(Math.max(hdgDeltaDeg, D.cumTurnDeg))}°`, '95°+', Math.max(hdgDeltaDeg / 95, D.cumTurnDeg / 100), okTurn);
    D.phase = okG ? 2 : 1;
    D.phaseLabel = hardPull ? `브레이크 턴 ${gLoad.toFixed(1)}G!` : '즉시 90° 뱅크 + 풀 스틱(S)!';
    D.guideDir = V.norm([1, 0, 0]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1400);
    D.guideHint = !hardPull ? '즉시 90° 뱅크 후 S키로 4.8G 이상 최대로 당겨 꺾으십시오!' : '고G 브레이크 유지! 95° 이상 급전환해 추격기 사격선을 깨십시오!';
    stepPassed = okG && okTurn;
  }
  else if (D.id === 'BFM_BARREL_ROLL_DEF') {
    if (gLoad >= 3.0 && bodyRollRateDeg > 20) D.cumRollDeg += bodyRollRateDeg * dt;
    if (pitchDeg >= 14) D.sawPitchUp = true;
    const decel = D.startSpd - D.minSpdSeen;
    const okPitch = D.sawPitchUp;
    const okRoll = D.cumRollDeg >= 300;
    const okDecel = decel >= 58;
    mkM('1) 피치업 (+15°+) & 고G 배럴 롤 (300°+)', `${Math.round(D.cumRollDeg)}° (${okPitch ? '피치OK' : Math.round(pitchDeg) + '°'})`, '300°+ & +15°', Math.min(D.cumRollDeg / 300, okPitch ? 1 : clamp(pitchDeg / 15, 0, 0.9)), okPitch && okRoll);
    mkM('2) 전진 속도 급감속 (오버슈트 유도)', `-${Math.max(0, Math.round(decel))} m/s`, '-58 m/s', decel / 58, okDecel);
    D.phase = okRoll ? 2 : 1;
    D.phaseLabel = '고G 감속 배럴 롤 수행 중';
    D.guideDir = V.norm([0.45, 0.55, 0.70]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1400);
    D.guideHint = '스로틀 다운(Shift) + 브레이크(B) + S로 당기며 A/D로 300° 이상 나선 배럴 롤!';
    stepPassed = okPitch && okRoll && okDecel;
  }
  else if (D.id === 'BFM_SCISSORS') {
    if (D.revCooldown > 0) D.revCooldown -= dt;
    const sign = rollDeg >= 42 ? 1 : (rollDeg <= -42 ? -1 : 0);
    if (sign !== 0 && gLoad >= 3.3) {
      if (D.lastBankSign === 0) {
        D.lastBankSign = sign;
      } else if (sign !== D.lastBankSign && D.revCooldown <= 0) {
        D.reversals++;
        D.lastBankSign = sign;
        D.revCooldown = 0.65;
        call(W, `SCISSORS REVERSAL #${D.reversals}!`, '#7dff8a');
      }
    }
    const decel = D.startSpd - D.minSpdSeen;
    const okRev = D.reversals >= 2;
    const okDecel = decel >= 35 || spd <= 205;
    mkM('1) 3.5G+ 좌↔우 뱅크 급반전 횟수', `${D.reversals} 회 (현재 ${Math.round(rollDeg)}° / ${gLoad.toFixed(1)}G)`, '2 회+', D.reversals / 2, okRev);
    mkM('2) 감속 유지 (205m/s 이하 또는 -35m/s)', `${Math.round(spd)} m/s (-${Math.max(0, Math.round(decel))})`, '<=205 m/s', okDecel ? 1 : decel / 35, okDecel);
    D.phase = Math.min(2, D.reversals + 1);
    D.phaseLabel = `시저스 반전 ${D.reversals}/2회`;
    const wantSide = D.lastBankSign === 1 ? -1 : 1;
    D.guideDir = V.norm([wantSide * 0.85, 0.12, 0.50]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1400);
    D.guideHint = D.lastBankSign === 1 ? '이제 좌측(-45° 이하)으로 급반전하며 3.5G+ 당기십시오!' : '우측(+45° 이상)으로 뱅크를 꺾고 3.5G+ 당겨 반전하십시오!';
    stepPassed = okRev && okDecel;
  }
  else if (D.id === 'BFM_DEFENSIVE_SPIRAL') {
    const inSpiral = pitchDeg <= -22 && gLoad >= 3.3;
    if (inSpiral) {
      D.spiralTurnDeg += Math.abs(bfmAngDiffDeg(curHdg, D.prevHdg)) + Math.abs((P.w && P.w[0] ? P.w[0] : 0) * R2D * dt * 0.6);
      D.highGTime += dt;
    }
    const okSpiral = D.spiralTurnDeg >= 250 || (D.cumTurnDeg >= 270 && D.highGTime >= 2.2);
    const okDrop = D.maxAltDrop >= 700;
    const okThrottle = P.thr <= 0.72 || P.sb > 0.2 || spd < D.startSpd - 20;
    mkM('1) 급강하(-25°) + 3.5G+ 나선 누적 선회', `${Math.round(Math.max(D.spiralTurnDeg, D.cumTurnDeg))}°`, '270°+', Math.max(D.spiralTurnDeg / 250, D.cumTurnDeg / 270), okSpiral);
    mkM('2) 나선 강하 고도 소모', `-${Math.max(0, Math.round(D.maxAltDrop))} m`, '-700 m', D.maxAltDrop / 700, okDrop);
    mkM('3) 감속 / 브레이크 자세 유지', okThrottle ? 'OK' : `스로틀 ${Math.round(P.thr * 100)}%`, '감속/브레이크', okThrottle ? 1 : 0.3, okThrottle);
    D.phase = okSpiral ? 2 : 1;
    D.phaseLabel = inSpiral ? '방어 나선 강하 수행 중' : '피치 -25° 이하 + 3.5G+ 연속 선회';
    D.guideDir = V.norm([0.65, -0.68, 0.34]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1500);
    D.guideHint = !inSpiral ? '스로틀 감속(Shift/B) + 피치 -25° 이하 급강하하며 3.5G+ 연속 선회!' : '나선 강하 유지! 누적 270° 회전 및 고도 -700m까지 유지하십시오!';
    stepPassed = okSpiral && okDrop && okThrottle;
  }

  D.metrics = metrics;

  if (stepPassed && !D.cleared) {
    D.cleared = true;
    D.clearHoldT = 1.4;
    if (typeof beep === 'function') beep(880, 0.12, 0.05);
    call(W, `MANEUVER VERIFIED: ${course.steps[W.trainingStep].id.replace('BFM_', '')}!`, '#7dff8a');
    msg(W, `기동 검증 통과! (${W.trainingStep + 1}/${course.steps.length}) 잠시 후 다음 단계로 이동합니다.`, 3.0);
  }
  if (D.cleared) {
    D.clearHoldT -= dt;
    if (D.clearHoldT <= 0) {
      if (W.trainingStep + 1 < course.steps.length) {
        W.trainingStep++;
        setupBfmDrillStep(W, W.trainingStep);
        call(W, `NEXT DRILL [${W.trainingStep + 1}/${course.steps.length}]`, '#ffd24a');
      } else {
        if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(W.trainingKey);
        W.over = 'CLEAR'; W.phase = 'CLEAR';
        call(W, `${course.code || 'BFM'} COURSE COMPLETE!`, '#7dff8a');
        msg(W, `${course.title} 전 단계 실습 수료 완료!`, 6);
      }
    }
  }
}

function stepTrainingWorld(W, dt) {
  if (!W || !W.isTraining) return;
  const P = W.player, cKey = W.trainingKey;
  W.god = true; P.hp = P.ac.hp; P.fuel = P.ac.fuelLb;
  if (P.st.cm < 15) P.st.cm = 30;
  if (typeof P.st.flare === 'number' && P.st.flare < 15) P.st.flare = 30;
  if (typeof P.st.chaff === 'number' && P.st.chaff < 15) P.st.chaff = 30;
  if (P.cmReady) P.cmReady.fill(0);

  if (W.trainingCourse && W.trainingCourse.isBfmCourse) {
    stepBfmTrainingCourse(W, dt);
    return;
  }

  // [대함 미사일 훈련 안전장치 & 미사일 시점 카메라 제어]
  if (W.ashmCamActive) {
    P.pos[1] = 10000;
    P.vel = [0, 0, 220];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    const aliveAshms = (W.ashms || []).filter((m) => m.alive);
    if (aliveAshms.length > 0) {
      W.ashmCamTarget = aliveAshms[aliveAshms.length - 1];
      W.ashmCamLastPos = W.ashmCamTarget.pos.slice();
      W.ashmCamLastDir = V.norm(W.ashmCamTarget.vel);
      for (const m of aliveAshms) {
        const ship = W.ground.find((g) => g.alive && g.kind === 'ship');
        if (m.forceCiwsIntercept && ship && V.dist(m.pos, ship.pos) < 1350) {
          m.alive = false;
          W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: false });
          call(W, 'SINGLE MISSILE INTERCEPTED BY CIWS!', '#ff6a5a');
          msg(W, '[관찰 완료] 1발만 단독 발사하면 적함의 CIWS 탄막이 화력을 집중해 공중에서 요격합니다!', 6);
        }
      }
    } else {
      W.ashmCamHoldT = (W.ashmCamHoldT || 0) + dt;
      if (W.ashmCamHoldT > 2.2) {
        W.ashmCamActive = false;
        if (cKey === 'T3_ASHM_FLEET' && W.trainingStep === 0) {
          W.trainingStep = 1;
          P.st.ashm = 6;
          call(W, 'STEP 2: FIRE 2-MISSILE SALVO!', '#ffd24a');
          msg(W, '2단계: 이제 9번 대함 미사일을 연속으로 2발 발사(살보)하여 CIWS 방공망을 돌파하십시오!', 6);
        }
      }
    }
  }

  // 코스별 단계 진행 및 탄약 자동 보충
  if (cKey === 'T2_AG_SEAD') {
    if (P.st.bomb <= 0) { P.st.bomb = 4; P.bombArms = [0.6, 0.6, 0.2, 0.2]; }
    if (P.st.agm <= 0) P.st.agm = 4;
    if (P.st.kh31p <= 0) P.st.kh31p = 4;
    const tgt1 = W.trainingTgtBomb || W.ground[0];
    let tgt2 = W.trainingTgtAgm || W.ground[1];
    const hfLen = Math.hypot(P.f[0], P.f[2]);
    const hf = hfLen > 0.05 ? [P.f[0] / hfLen, 0, P.f[2] / hfLen] : [0, 0, 1];
    if (W.trainingStep === 0 && tgt1 && !tgt1.alive) {
      W.trainingStep = 1;
      P.wsel = 6;
      setActiveSlotWeapon(P, 6, 'AGM');
      P.armTgt = null;
      // 1단계 도중 실수로 2번 표적이 먼저 파괴된 경우 전방 9.5km에 새 표적 재배치
      if (!tgt2 || !tgt2.alive) {
        const ax = P.pos[0] + hf[0] * 9500, az = P.pos[2] + hf[2] * 9500;
        tgt2 = mkGround('aag', ax, az, { name: '정밀 표적 #2 (AGM-65용 · 재배치)', burstT: 0, pauseT: 999, gunAcc: 0 });
        W.trainingTgtAgm = tgt2;
        W.ground.push(tgt2);
      }
      call(W, 'STEP 1 CLEAR — SELECT [6] AGM-65', '#7dff8a');
      msg(W, '1단계 통과! 6번(AGM-65 매버릭)이 활성화되었습니다. 전방 두 번째 지상 표적을 조준해 발사하십시오. (6번 재입력 시 Kh-31P 전환 가능)', 5.5);
    } else if (W.trainingStep === 1 && tgt2 && !tgt2.alive) {
      W.trainingStep = 2;
      P.wsel = 6;
      setActiveSlotWeapon(P, 6, 'KH31P');
      P.agmPt = null; P.agmDist = null;
      // 플레이어 현재 수평 전방 13.5km 지점에 적 SAM 포대 소환
      const sx = P.pos[0] + hf[0] * 13500, sz = P.pos[2] + hf[2] * 13500;
      const sam = mkGround('sam', sx, sz, { name: '적 방공 레이더 SAM', state: 'LOCK', lockT: 0, stock: 10, reloadT: 4, rtick: 0, blockT: 0, zeroT: 0, lost: 0 });
      W.trainingSam = sam;
      W.ground.push(sam);
      call(W, 'STEP 2 CLEAR — FIRE [6] Kh-31P ARM AT LOCKING SAM!', '#ffd24a');
      msg(W, '2단계 통과! 전방 13.5km에 적 SAM 포대가 출현해 락온 중입니다. 6번(Kh-31P 대레이더 미사일)로 역추적 파괴하십시오!', 6);
    } else if (W.trainingStep === 2 && W.trainingSam && !W.trainingSam.alive) {
      if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(cKey);
      W.over = 'CLEAR'; W.phase = 'CLEAR';
      call(W, 'TRAINING 1 COMPLETE!', '#7dff8a');
    }
  } else if (cKey === 'T3_ASHM_FLEET') {
    if (P.st.ashm <= 0 && !W.ashmCamActive) P.st.ashm = 6;
    for (const s of W.ground) if (s.alive && s.kind === 'ship') stepShipDefense(W, s, dt);
    const ddg = W.ground[0];
    if (W.trainingStep === 1 && ddg && !ddg.alive && !W.ashmCamActive) {
      W.trainingStep = 2;
      P.pos = [0, 1800, 0]; P.vel = [0, 0, 230];
      P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
      const cg = {
        id: ++_id, kind: 'ship', shipType: 'cg', name: '스푸트니크급 방공순양함',
        side: 1, alive: true, hp: 1500, hpMax: 1500, radius: 45,
        pos: [0, 0, 16000], vel: [0, 0, 0], state: 'LOCK', samTgt: P,
        reloadT: 999, stock: 0, samBurstLeft: 0, essmStock: 0, essmBurstLeft: 0, ciwsAmmo: 0
      };
      W.ground.push(cg);
      const dir = V.norm(V.sub(P.pos, [0, 20, 16000]));
      W.sams.push({
        id: ++_id, site: cg, w: WPN.shipSam, tgt: P, orig: P,
        pos: [0, 25, 16000], vel: V.mul(dir, 340),
        t: 0, tick: 0.1, alive: true, lost: false, active: true, radiating: true, supT: 0, zeroP: 0, trail: [], la: 0
      });
      call(W, 'STEP 3: EVADE INCOMING SM-2ER (NOTCH 90° + CHAFF [F])', '#ff5a5a');
      msg(W, '2발 살보로 구축함 격침 확인! 이제 날아오는 장거리 SM-2ER을 해수면 초저공 하강 또는 90° 노칭 + F키(채프)로 회피하십시오!', 6);
    } else if (W.trainingStep === 2 && W.sams.every((s) => !s.alive || s.lost)) {
      if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(cKey);
      W.over = 'CLEAR'; W.phase = 'CLEAR';
      call(W, 'TRAINING 2 COMPLETE!', '#7dff8a');
    }
  } else if (cKey === 'T4_MULTI_BVR') {
    if (P.st.aim120 <= 0) P.st.aim120 = 8;
    // 연습 표적기가 훈련 공역에서 과도하게 이탈(34km 초과)하면 플레이어 측으로 완만하게 복귀 선회
    for (const b of (W.bombers || [])) {
      if (!b.alive) continue;
      const dToP = V.dist(b.pos, P.pos);
      if (dToP > 34000) {
        const toP = V.norm([P.pos[0] - b.pos[0], 0, P.pos[2] - b.pos[2]]);
        const spdB = Math.max(170, V.len(b.vel));
        b.f = V.norm(V.add(V.mul(b.f, 0.94), V.mul(toP, 0.06)));
        b.u = [0, 1, 0];
        b.r = V.norm(V.cross(b.u, b.f));
        b.vel = V.mul(b.f, spdB);
      }
    }
    const twsCnt = Object.values(P.radar.tracks || {}).filter((t) => t.tws && t.e.alive).length;
    const sttCnt = (P.radar.sttSet || []).length;
    if (W.trainingStep === 0 && (twsCnt >= 2 || sttCnt >= 2)) {
      W.trainingStep = 1;
      call(W, 'MULTI-LOCK CONFIRMED — FIRE AIM-120 AT ALL TARGETS!', '#7dff8a');
    } else if (W.trainingStep >= 1 && W.bombers.every((b) => !b.alive)) {
      if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(cKey);
      W.over = 'CLEAR'; W.phase = 'CLEAR';
      call(W, 'TRAINING 3 COMPLETE!', '#7dff8a');
    }
  } else if (cKey === 'T5_CANYON_BOMB') {
    if (P.st.bomb <= 0) { P.st.bomb = 6; P.bombArms = [0.6, 0.6, 0.4, 0.4, 0.2, 0.2]; }
    if (P.st.agm <= 0) P.st.agm = 4;
    if (W.trainingStep === 0 && P.pos[2] >= MISSION4.totalDist - 2500) {
      W.trainingStep = 1;
      call(W, 'BASIN REACHED — DESTROY SILO WITHOUT HITTING ALLIED TANKS!', '#ffd24a');
    }
    if (W.friendlyLost > 0) {
      W.friendlyLost = 0;
      for (const a of W.allies) { a.alive = true; a.hp = 1; }
      if (W.silo) { W.silo.alive = true; W.silo.hp = W.silo.hpMax; }
      call(W, 'FRIENDLY FIRE DETECTED — TARGET RESET! AIM CAREFULLY!', '#ff5a5a');
      msg(W, '아군 전차 오폭 발생! 아군 전차와 사일로가 리셋되었습니다. 아군 전차를 피해서 사일로만 정확히 타격하십시오!', 5);
    } else if (W.silo && !W.silo.alive) {
      if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(cKey);
      W.over = 'CLEAR'; W.phase = 'CLEAR';
      call(W, 'TRAINING 4 COMPLETE!', '#7dff8a');
    }
  } else if (cKey === 'TS_STEALTH') {
    if (P.st.sdb <= 0) P.st.sdb = 8;
    if (P.st.aim120 <= 0) P.st.aim120 = 6;
    if (P.st.aim9 <= 0) P.st.aim9 = 4;
    const sam = W.ground[0];
    if (W.trainingStep === 0 && sam && V.dist(P.pos, sam.pos) <= 12000) {
      W.trainingStep = 1;
      call(W, 'STEALTH VERIFIED — NOW FIRE [5] SDB TO OBSERVE 2.0s BAY EXPOSURE!', '#ffd24a');
    } else if (W.trainingStep === 1 && P.bayOpenT > 0) {
      W._sawBayOpen = true;
      if (sam && sam.alive) { sam.state = 'LOCK'; }
    } else if (W.trainingStep === 1 && W._sawBayOpen && !(P.bayOpenT > 0)) {
      W.trainingStep = 2;
      if (sam) sam.alive = false;
      const e = mkEscort('16', [P.pos[0], P.pos[1] + 200, P.pos[2] + 9500], 1, [0, 0, -1]);
      e.ace = 'su57'; e.code = '57'; e.callsign = 'STEALTH DRONE (Su-57)';
      e.stealthLock = 2500; e.hp = e.hpMax = 100; e.st = { aim120: 0, aim7: 0, aim9: 0, gun: 0, cm: 0 };
      W.escorts.push(e);
      P.wsel = 2;
      call(W, 'STEALTH RESTORED! PRESS [I] FOR IRST MODE & SPLASH THE Su-57!', '#7dff8a');
    } else if (W.trainingStep === 2 && W.escorts.every((e) => !e.alive)) {
      if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(cKey);
      W.over = 'CLEAR'; W.phase = 'CLEAR';
      call(W, 'STEALTH SPECIAL TRAINING COMPLETE!', '#7dff8a');
    }
  }
}


// =====================================================================
// AC-130J Ghostrider:
// - 1번: 직접 조종 모드 (전방 시점, 플레이어 직접 조종)
// - 2번: 105mm M102 곡사포 (50발 · 12초 장전 · 반경 75m 고폭탄)
// - 3번: 40mm L/60 보포스 (1,200발 · 5발 클립식 · 5초 장전 · 반경 34m 고폭탄)
// - 5번: 20mm M61A1 고폭기관포 (2,500발 · 풀연사 · 반경 20m 고폭탄)
// - 2/3/5번 선택 시: 좌현 측면(-P.r) 포수 전용 카메라 시점 전환 + 자체 포신 회전각(반각 45°, 초당 90° 회전, 리드선 & 미세 조준보정) +
//   AI 부조종사에게 조종 권한 자동 이양 (IR 미사일 접근 시 360° DIRCM + 플레어 + 회피기동 / 레이더 미사일 접근 시 즉시 90° 노칭 + 채프 + 회피기동)
// =====================================================================
function isAc130GunnerMode(P) {
  return !!(P && P.alive && P.isAc130 && (P.wsel === 2 || P.wsel === 3 || P.wsel === 5));
}

// AC-130 좌현 하향 포가(Gun Mount) 기준 좌표계:
// - 기체 좌현(-P.r)에서 지면 방향(-P.u)으로 기본 22°(mountDepressionDeg) 하향 경사 장착!
// - 여기에 AI가 좌현을 지면 쪽으로 28°~33° 롤링(좌선회 파일런 뱅크)해 주므로, 포수 화면 중앙이 항상 지면 타격 구역을 정면으로 내려다본다.
function getAc130MountBasis(P) {
  const depDeg = (typeof AC130_WEAPONS_SPEC !== 'undefined' && AC130_WEAPONS_SPEC.mountDepressionDeg != null)
    ? AC130_WEAPONS_SPEC.mountDepressionDeg : 22;
  const dep = depDeg * D2R;
  const port = V.mul(P.r, -1); // 좌현 방향 (-P.r)
  const cosD = Math.cos(dep), sinD = Math.sin(dep);
  // 좌현에서 아래쪽(-P.u)으로 dep만큼 숙인 벡터가 포가의 정면 중심축(bF)
  const bF = V.norm(V.add(V.mul(port, cosD), V.mul(P.u, -sinD)));
  const bU = V.norm(V.add(V.mul(port, sinD), V.mul(P.u, cosD)));
  const bR = P.f; // 포수 화면 오른쪽 = 기수 전방(+P.f)
  return { bF, bR, bU };
}

function initAc130Turret(P) {
  if (!P || !P.isAc130) return null;
  if (!P.ac130Turret) {
    const { bF } = getAc130MountBasis(P);
    P.ac130Turret = {
      curYaw: 0,
      curPitch: -4 * D2R,    // 하향 포가 중심축에서 추가로 살짝 아래 지면 지향
      cmdYaw: 0,
      cmdPitch: -4 * D2R,
      aimDir: bF.slice(),
      assistTgt: null,
      leadSolutions: [],
      firing: false,
      firingHoldT: 0,
      gun20Acc: 0,
    };
  }
  return P.ac130Turret;
}

function ac130AnglesToDir(P, yaw, pitch) {
  const { bF, bR, bU } = getAc130MountBasis(P);
  const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  return V.norm(V.add(V.add(V.mul(bF, cosP * cosY), V.mul(bR, cosP * sinY)), V.mul(bU, sinP)));
}

function dirToAc130Angles(P, dir) {
  const { bF, bR, bU } = getAc130MountBasis(P);
  const x = V.dot(dir, bR);
  const y = V.dot(dir, bU);
  const z = Math.max(1e-5, V.dot(dir, bF));
  return { yaw: Math.atan2(x, z), pitch: Math.asin(clamp(y, -1, 1)) };
}

function getAc130MuzzlePos(P, zOffset) {
  initAc130Turret(P);
  const sideOff = (typeof AC130_WEAPONS_SPEC !== 'undefined' && AC130_WEAPONS_SPEC.sideOffset) || -2.6;
  return V.add(P.pos, V.add(V.mul(P.r, sideOff), V.add(V.mul(P.u, -0.8), V.mul(P.f, zOffset || 0))));
}

function getAc130AimDir(W, P) {
  const tr = initAc130Turret(P);
  return (tr && tr.aimDir) ? tr.aimDir : getAc130MountBasis(P).bF;
}

function toggleAc130ShellMode(W, P) {
  if (!P || !P.alive || !P.isAc130) return false;
  P.c105Mode = (P.c105Mode === 'HEAT') ? 'HE' : 'HEAT';
  const S = AC130_WEAPONS_SPEC.m102_105mm;
  const sh = (S.shells && S.shells[P.c105Mode]) || S;
  call(W, `105MM AMMO: ${sh.name}`, sh.col || '#ffd24a');
  msg(W, `105mm 탄종 전환 → [${sh.name}]: ${sh.desc}`, 3.5);
  return true;
}

function fireAc130Cannon105(W, P) {
  const S = AC130_WEAPONS_SPEC.m102_105mm;
  const modeKey = P.c105Mode || 'HE';
  const sh = (S.shells && S.shells[modeKey]) || S;
  const tr = initAc130Turret(P);
  if (P.c105ReloadT > 0) {
    msg(W, `${sh.name} 장전 중 (${P.c105ReloadT.toFixed(1)}s 남음)`, 1.2);
    return false;
  }
  if ((P.st.c105 || 0) <= 0) {
    msg(W, `${S.name} 탄약 소진 (0/${S.ammo})`, 1.5);
    return false;
  }
  P.st.c105--;
  P.c105ReloadT = S.reloadT; // 12초 장전
  tr.firing = true;
  tr.firingHoldT = Math.max(tr.firingHoldT || 0, 3.5);
  const aimDir = getAc130AimDir(W, P);
  const dir = V.norm(V.add(aimDir, [rsym(S.spread), rsym(S.spread), rsym(S.spread)]));
  const muzPos = getAc130MuzzlePos(P, -1.8);
  W.fx.push({ type: 'boom', pos: muzPos.slice(), t: 1.55, big: false });
  W.bullets.push({
    pos: muzPos,
    vel: V.madd(P.vel, dir, S.muzzle),
    t: 0, life: S.life, side: 0,
    dmg: sh.dmg, splashR: sh.splashR, splashDmg: sh.splashDmg,
    isAc130Shell: '105mm', shellMode: modeKey, src: sh.name,
    owner: P, ownerId: P.id, alive: true,
  });
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  call(W, `105MM [${modeKey}] FIRED! (RELOAD ${S.reloadT}s)`, sh.col || '#ff9a3c');
  return true;
}

function fireAc130Bofors40Single(W, P) {
  const S = AC130_WEAPONS_SPEC.bofors_40mm;
  const tr = initAc130Turret(P);
  if (P.c40ReloadT > 0 || (P.st.c40 || 0) <= 0) return false;
  if (P.c40Clip == null) P.c40Clip = S.clipSize;
  if (P.c40Clip <= 0) {
    P.c40ReloadT = S.reloadT;
    return false;
  }
  P.st.c40--;
  P.c40Clip--;
  tr.firing = true;
  tr.firingHoldT = Math.max(tr.firingHoldT || 0, 2.8);
  const aimDir = getAc130AimDir(W, P);
  const dir = V.norm(V.add(aimDir, [rsym(S.spread), rsym(S.spread), rsym(S.spread)]));
  const muzPos = getAc130MuzzlePos(P, 1.2);
  W.bullets.push({
    pos: muzPos,
    vel: V.madd(P.vel, dir, S.muzzle),
    t: 0, life: S.life, side: 0,
    dmg: S.dmg, splashR: S.splashR, splashDmg: S.splashDmg,
    isAc130Shell: '40mm', src: S.name,
    owner: P, ownerId: P.id, alive: true,
  });
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  if (P.c40Clip <= 0 && P.st.c40 > 0) {
    P.c40ReloadT = S.reloadT; // 5발 클립 소진 시 5초 탄창 장전
    call(W, `40MM CLIP RELOADING (${S.reloadT}s)`, '#ffd24a');
  }
  return true;
}

function stepAc130WeaponsAndAutoDefense(W, P, inp, dt) {
  if (!P || !P.alive || !P.isAc130) return inp;
  const tr = initAc130Turret(P);
  const SPEC = AC130_WEAPONS_SPEC;
  const maxArcRad = (SPEC.halfArcDeg || 50) * D2R;

  // 1) 105mm (12초 장전) & 40mm (5발 클립 후 5초 장전) 쿨다운 업데이트
  if (P.c105ReloadT > 0) {
    P.c105ReloadT = Math.max(0, P.c105ReloadT - dt);
    if (P.c105ReloadT === 0 && (P.st.c105 || 0) > 0) {
      call(W, `105MM HOWITZER READY (${P.st.c105})`, '#7dff8a');
    }
  }
  if (P.c40ReloadT > 0) {
    P.c40ReloadT = Math.max(0, P.c40ReloadT - dt);
    if (P.c40ReloadT === 0 && (P.st.c40 || 0) > 0) {
      P.c40Clip = Math.min(SPEC.bofors_40mm.clipSize, P.st.c40);
      call(W, `40MM BOFORS CLIP LOADED (${P.c40Clip}/5)`, '#7dff8a');
    }
  }
  if (tr.firingHoldT > 0) tr.firingHoldT = Math.max(0, tr.firingHoldT - dt);

  const inGunnerMode = isAc130GunnerMode(P);
  const turretPos = getAc130MuzzlePos(P, 0);
  const { bF } = getAc130MountBasis(P); // 좌현 하향(-22°) 포가 중심축
  const curMuzzle = P.wsel === 2 ? SPEC.m102_105mm.muzzle : P.wsel === 3 ? SPEC.bofors_40mm.muzzle : SPEC.m61_20mm_he.muzzle;

  // 2) 좌현 하향 포각(반각 50°, 총 100°) 내 지상/함선/공중/보스 표적 리드선 계산 및 포신 회전(초당 95°) 업데이트
  tr.leadSolutions = [];
  tr.assistTgt = null;
  tr.firing = false;

  if (inGunnerMode) {
    const pool = [
      ...(W.ground || []),
      ...(W.escorts || []),
      ...(W.bombers || []),
      ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
      ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
      ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
    ];
    for (const e of pool) {
      if (!e || !e.alive || e.friendly) continue;
      const rel = V.sub(e.pos, turretPos);
      const d = V.len(rel);
      if (d > SPEC.maxRange || d < 20) continue;
      const rv = V.sub(e.vel || ZERO, P.vel || ZERO);
      let tof = d / curMuzzle, aimRel = rel;
      for (let i = 0; i < 4; i++) {
        aimRel = [rel[0] + rv[0] * tof, rel[1] + rv[1] * tof + 0.5 * G0 * tof * tof, rel[2] + rv[2] * tof];
        tof = V.len(aimRel) / curMuzzle;
      }
      const leadWorld = V.add(turretPos, aimRel);
      const leadDir = V.norm(aimRel);
      const angFromMount = V.angle(bF, leadDir);
      const rawAngFromMount = V.angle(bF, rel);
      if (rawAngFromMount <= maxArcRad * 1.22 || angFromMount <= maxArcRad) {
        const leadAngs = dirToAc130Angles(P, leadDir);
        tr.leadSolutions.push({
          e, d, tof, leadWorld, leadDir,
          leadYaw: leadAngs.yaw, leadPitch: leadAngs.pitch,
          inArc: angFromMount <= maxArcRad,
          inRange: d <= SPEC.maxRange,
          isAir: e.kind === 'escort' || e.kind === 'bomber',
        });
      }
    }

    // 키보드(WASD/화살표) 및 마우스 조준 입력 반영
    const keyRate = (SPEC.slewRateDeg || 95) * 1.05 * D2R;
    const dYawKey = (inp.turretYaw || 0) * keyRate * dt;
    const dPitchKey = (inp.turretPitch || 0) * keyRate * dt;
    tr.cmdYaw = clamp(tr.cmdYaw + dYawKey, -maxArcRad, maxArcRad);
    tr.cmdPitch = clamp(tr.cmdPitch + dPitchKey, -maxArcRad, maxArcRad);
    const cmdHyp = Math.hypot(tr.cmdYaw, tr.cmdPitch);
    if (cmdHyp > maxArcRad) {
      tr.cmdYaw *= maxArcRad / cmdHyp;
      tr.cmdPitch *= maxArcRad / cmdHyp;
    }

    let wantYaw = tr.cmdYaw;
    let wantPitch = tr.cmdPitch;

    // 수동 조준 미세 자석 보정(Soft Aim-Assist)
    const assistRad = (SPEC.assistConeDeg || 4.0) * D2R;
    let bestSol = null, bestErr = assistRad;
    for (const sol of tr.leadSolutions) {
      if (!sol.inArc || !sol.inRange) continue;
      const err = Math.hypot(sol.leadYaw - tr.cmdYaw, sol.leadPitch - tr.cmdPitch);
      if (err < bestErr) { bestErr = err; bestSol = sol; }
    }
    if (bestSol) {
      tr.assistTgt = bestSol.e;
      const pull = (1 - bestErr / assistRad) * (SPEC.assistStrength || 0.42);
      wantYaw = tr.cmdYaw + (bestSol.leadYaw - tr.cmdYaw) * pull;
      wantPitch = tr.cmdPitch + (bestSol.leadPitch - tr.cmdPitch) * pull;
      tr.cmdYaw += (bestSol.leadYaw - tr.cmdYaw) * Math.min(1, 2.0 * pull * dt);
      tr.cmdPitch += (bestSol.leadPitch - tr.cmdPitch) * Math.min(1, 2.0 * pull * dt);
    }

    // 포신 회전 속도 제한(초당 95°)으로 실제 포신 각도(curYaw, curPitch) 수렴
    const maxStep = (SPEC.slewRateDeg || 95) * D2R * dt;
    const dy = wantYaw - tr.curYaw, dp = wantPitch - tr.curPitch;
    const distAng = Math.hypot(dy, dp);
    if (distAng <= maxStep || distAng < 1e-6) {
      tr.curYaw = wantYaw;
      tr.curPitch = wantPitch;
    } else {
      tr.curYaw += (dy / distAng) * maxStep;
      tr.curPitch += (dp / distAng) * maxStep;
    }
    tr.aimDir = ac130AnglesToDir(P, tr.curYaw, tr.curPitch);

    // 플레이어가 포수 조준선으로 특정 타겟(assistTgt)을 노리고 사격하거나, 아직 TGP 타겟이 없을 때 해당 타겟을 TGP 선회 타겟으로 자동 동기화!
    const triggerHeld = !!(inp.turretFire || inp.gun);
    if (tr.assistTgt && tr.assistTgt.alive && (triggerHeld || !P.tgpTgt || !P.tgpTgt.alive)) {
      P.tgpTgt = tr.assistTgt;
      P.tgpPt = tr.assistTgt.pos.slice();
      P.tgpMode = 'POINT';
    }
    // 3) 무장 사격 처리 (2번=105mm, 3번=40mm 5발 클립, 5번=20mm 풀연사 고폭탄)
    if (triggerHeld) {
      tr.firingHoldT = Math.max(tr.firingHoldT || 0, 2.2);
      if (P.wsel === 2) {
        if (P.c105ReloadT <= 0 && (P.st.c105 || 0) > 0) fireAc130Cannon105(W, P);
      } else if (P.wsel === 3) {
        if (P.c40ReloadT <= 0 && (P.st.c40 || 0) > 0) {
          const S40 = SPEC.bofors_40mm;
          P.c40Acc = (P.c40Acc || 0) + S40.rate * dt;
          while (P.c40Acc >= 1 && P.c40ReloadT <= 0 && (P.st.c40 || 0) > 0) {
            P.c40Acc -= 1;
            fireAc130Bofors40Single(W, P);
          }
        }
      } else if (P.wsel === 5) {
        const S20 = SPEC.m61_20mm_he;
        if ((P.st.gun || 0) > 0) {
          tr.firing = true;
          tr.gun20Acc = (tr.gun20Acc || 0) + S20.rate * dt;
          const muz20 = getAc130MuzzlePos(P, 3.6);
          while (tr.gun20Acc >= 1 && P.st.gun > 0) {
            tr.gun20Acc -= 1;
            P.st.gun--;
            const dir = V.norm(V.add(tr.aimDir, [rsym(S20.spread), rsym(S20.spread), rsym(S20.spread)]));
            W.bullets.push({
              pos: muz20.slice(),
              vel: V.madd(P.vel, dir, S20.muzzle),
              t: 0, life: S20.life, side: 0,
              dmg: S20.dmg, splashR: S20.splashR, splashDmg: S20.splashDmg,
              isAc130Shell: '20mm', src: S20.name,
              owner: P, ownerId: P.id, alive: true,
            });
          }
        }
      }
    } else {
      P.c40Acc = 0;
      tr.gun20Acc = 0;
    }
  } else {
    tr.aimDir = ac130AnglesToDir(P, tr.curYaw, tr.curPitch);
    P.c40Acc = 0;
    tr.gun20Acc = 0;
  }

  // 4) 1번(직접 조종 모드)이거나 지상일 때는 플레이어가 직접 기체를 조종!
  //    2/3/5번(포수 무장 사용 모드)일 때는 AI가 좌현 포가 지면을 향하도록 좌측 롤링(뱅크) + 피치 당김으로 선회 비행(Pylon Turn) 및 미사일 자동 방어 수행!
  if (!inGunnerMode || P.onGround) {
    P.ac130AutoMode = '';
    P.ac130AutoEvadeT = 0;
    return inp;
  }

  P.ac130AutoEvadeT = 1.0;

  // 나를 추격 중인 가장 가까운 위협 미사일 탐색 (공대공 IR/레이더 미사일 + 지대공/함대공 SAM)
  let threatMsl = null, threatType = null, minD = Infinity;
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.lost || (m.tgt !== P && m.orig !== P)) continue;
    const d = V.dist(m.pos, P.pos);
    if (d < 14000 && d < minD) {
      minD = d; threatMsl = m;
      threatType = (m.w && m.w.seek === 'IR') ? 'IR' : 'RADAR';
    }
  }
  for (const s of (W.sams || [])) {
    if (!s.alive || s.lost || (s.tgt !== P && s.orig !== P)) continue;
    const d = V.dist(s.pos, P.pos);
    if (d < 18000 && d < minD) {
      minD = d; threatMsl = s;
      threatType = 'RADAR';
    }
  }
  let lockSourcePos = null;
  if (!threatMsl) {
    for (const g of (W.ground || [])) {
      if (g.alive && isEmitterLockingPlayer(W, g, P)) {
        const d = V.dist(g.pos, P.pos);
        if (d < minD) { minD = d; lockSourcePos = g.pos; threatType = 'RADAR_LOCK'; }
      }
    }
  }

  const curPitch = Math.asin(clamp(P.f[1], -1, 1));
  // curBank > 0 이면 우익(P.r)이 위로 들리고 좌현(-P.r, 화포 장착면)이 지면 쪽으로 내려간 좌선회 뱅크 상태!
  const curBank = Math.atan2(P.r[1], P.u[1]);
  const groundH = Math.max(0, terrainH(P.pos[0], P.pos[2]));
  const agl = P.pos[1] - groundH;

  // 현재 TGP(타게팅 포드) 또는 포수 조준선으로 노리고 있는 핵심 타겟(orbitTgtPt) 결정
  let orbitTgt = (P.tgpTgt && P.tgpTgt.alive) ? P.tgpTgt : ((tr.assistTgt && tr.assistTgt.alive) ? tr.assistTgt : null);
  if (!orbitTgt && !P.tgpPt) {
    // 아직 찍은 타겟이 없으면 사거리(22km) 내 가장 가까운 적 지상/함선/보스/공중 표적을 자동으로 TGP에 포착
    const autoPool = typeof getTgpTargetPool === 'function' ? getTgpTargetPool(W, P) : (W.ground || []);
    let bestE = null, bestD = 22000;
    for (const e of autoPool) {
      if (!e || !e.alive || e.friendly) continue;
      const d = V.dist(e.pos, P.pos);
      if (d < bestD) { bestD = d; bestE = e; }
    }
    if (bestE) {
      orbitTgt = bestE;
      P.tgpTgt = bestE;
      P.tgpPt = bestE.pos.slice();
      P.tgpMode = 'POINT';
    }
  }
  const orbitTgtPt = orbitTgt
    ? orbitTgt.pos.slice()
    : (P.tgpPt ? P.tgpPt.slice() : (P.kh29Pt ? P.kh29Pt.slice() : null));
  const orbitTgtName = orbitTgt
    ? (orbitTgt.callsign || orbitTgt.name || (orbitTgt.kind || 'TGT').toUpperCase())
    : (P.tgpPt ? 'TGP AREA' : (P.kh29Pt ? 'MAP PIN' : ''));
  tr.orbitTgtPt = orbitTgtPt;
  tr.orbitTgtName = orbitTgtName;

  if (threatMsl || lockSourcePos) {
    const tPos = threatMsl ? threatMsl.pos : lockSourcePos;
    const toThreat = V.sub(tPos, P.pos);
    const hThreat = V.norm([toThreat[0], 0, toThreat[2]]);
    const hFwd = V.norm([P.f[0], 0, P.f[2]]);

    // 위협 미사일 접근 시 2초 쿨타임 고속 기만체(채프·플레어) 자동 사출!
    if (threatMsl && minD <= 8500 && P.st.cm > 0) {
      dropCM(W, P, 3);
    }

    if (threatType === 'RADAR' || threatType === 'RADAR_LOCK') {
      // [최우선 순위 — 레이더 미사일 / 락온 회피]: 위협 방위와 90° 직교하는 방향(3시/9시 노칭)으로 기수를 꺾되,
      // 두 노칭 방향(n1, n2) 중 가능한 한 TGP 타겟(orbitTgtPt)이 좌현(-P.r) 쪽에 놓이는 방향을 우선 선택하고 좌측 뱅크를 유지!
      P.ac130AutoMode = `AI NOTCHING (90°) + CHAFF [EVADE PRIORITY${orbitTgtName ? ' · TGP:' + orbitTgtName : ''}]`;
      const n1 = [-hThreat[2], 0, hThreat[0]];
      const n2 = [hThreat[2], 0, -hThreat[0]];
      let notchDir = V.dot(hFwd, n1) >= V.dot(hFwd, n2) ? n1 : n2;
      if (orbitTgtPt) {
        const toT = V.norm([orbitTgtPt[0] - P.pos[0], 0, orbitTgtPt[2] - P.pos[2]]);
        const port1 = [-n1[2], 0, n1[0]], port2 = [-n2[2], 0, n2[0]];
        const score1 = V.dot(hFwd, n1) + V.dot(port1, toT) * 0.65;
        const score2 = V.dot(hFwd, n2) + V.dot(port2, toT) * 0.65;
        notchDir = score1 >= score2 ? n1 : n2;
      }
      const crossY = hFwd[0] * notchDir[2] - hFwd[2] * notchDir[0];
      const headErr = Math.acos(clamp(V.dot(hFwd, notchDir), -1, 1));
      const turnSign = crossY >= 0 ? -1 : 1;

      const wantBank = headErr > 8 * D2R ? (-turnSign * 44 * D2R) : (32 * D2R);
      const weavePitch = agl < 550 ? 10 * D2R : (3 * D2R + Math.cos(P.t * 2.5) * 6 * D2R);
      return Object.assign({}, inp, {
        thr: 1.0,
        roll: clamp((curBank - wantBank) * 2.8, -1, 1),
        pitch: clamp((weavePitch - curPitch) * 3.2 + 0.38, -0.75, 0.90),
        yaw: clamp(turnSign * 0.45, -1, 1),
        gun: false,
      });
    } else {
      // [최우선 순위 — IR 미사일 회피]: 전방위 360° DIRCM 자동 조사 + 플레어 사출 + 좌현 하향 뱅크를 유지한 채 피치·롤 파동 회피 선회!
      P.ac130AutoMode = `AI 360° DIRCM + FLARE [EVADE PRIORITY${orbitTgtName ? ' · TGP:' + orbitTgtName : ''}]`;
      const jinkBank = (30 + Math.sin(P.t * 3.6) * 14) * D2R; // 좌현이 계속 지면을 향하도록 +16° ~ +44° 범위에서 롤링 회피
      const jinkPitch = agl < 550 ? 11 * D2R : (2 * D2R + Math.cos(P.t * 3.2) * 7 * D2R);
      return Object.assign({}, inp, {
        thr: 1.0,
        roll: clamp((curBank - jinkBank) * 3.0, -1, 1),
        pitch: clamp((jinkPitch - curPitch) * 3.2 + 0.36, -0.75, 0.90),
        yaw: Math.sin(P.t * 3.0) * 0.35,
        gun: false,
      });
    }
  }

  // [평상시 및 사격 중: TGP 타겟 중심 포각 유지 파일런 턴 선회 (Target-Centric Pylon Turn Orbit)]:
  // - 플레이어가 TGP(T/L키)나 포수 조준선으로 노리고 있는 타겟(orbitTgtPt)이 항상 좌현 화포의 포각(반각 50°, 하향 -22° 포가) 중심에 들어오도록
  //   기체의 좌선회 궤도 반경, 롤링(뱅크각), 피치 당김(pitch pull), 요잉(yaw)을 실시간 폐루프(Closed-Loop) 제어한다!
  const isFiringNow = tr.firing || (tr.firingHoldT > 0) || !!(inp.turretFire || inp.gun);
  const depDeg = (SPEC.mountDepressionDeg != null ? SPEC.mountDepressionDeg : 22);
  const hFwd = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
  const hPort = [-hFwd[2], 0, hFwd[0]]; // 기수 기준 9시 방향(좌현 수평 벡터)

  let wantBankDeg = (SPEC.pylonBankDeg || 28) + (isFiringNow ? 5 : 0) + clamp((-tr.curPitch * R2D) * 0.22, -4, 8);
  let targetAgl = 1150;
  let turnPitchPull = 0.28 + (isFiringNow ? 0.08 : 0);
  let yawCmd = -0.18 - (isFiringNow ? 0.06 : 0);
  let arcStatusTag = '';

  if (orbitTgtPt) {
    const dx = orbitTgtPt[0] - P.pos[0], dz = orbitTgtPt[2] - P.pos[2];
    const horizD = Math.hypot(dx, dz) || 1;
    const toTgtH = [dx / horizD, 0, dz / horizD];
    const altAboveTgt = Math.max(250, P.pos[1] - orbitTgtPt[1]);

    // 타겟 고도 기준 최적 사격 고도(타겟 위 1,100m ~ 1,250m) 및 최적 선회 반경(약 1.5km ~ 2.1km) 설정
    const desiredAlt = Math.max(groundH + 1000, orbitTgtPt[1] + 1150);
    targetAgl = desiredAlt - groundH;
    const idealOrbitR = clamp(altAboveTgt * 1.38, 1250, 2300);

    // 좌선회(반시계) 접선 벡터: 좌현(hPort = 9시 방향)이 정확히 타겟(toTgtH)을 바라보게 만드는 기수 진행 방향
    const tangentH = [toTgtH[2], 0, -toTgtH[0]];
    // 원거리에서는 타겟을 좌전방 포각에 두고 나선형으로 진입(+inwardAng), 가까우면 원궤도 접선(0°), 너무 안쪽이면 바깥으로(-inwardAng) 유도
    const radErr = horizD - idealOrbitR;
    const inwardAng = clamp(radErr / 1350, -0.50, 0.85);
    const wantDirH = V.norm(V.add(V.mul(tangentH, Math.cos(inwardAng)), V.mul(toTgtH, Math.sin(inwardAng))));

    // 현재 기수(hFwd)와 목표 궤도 방향(wantDirH) 사이의 좌회전 오차각(turnLeftErr > 0 이면 좌선회 필요, < 0 이면 우선회/직진 필요)
    const crossY = hFwd[0] * wantDirH[2] - hFwd[2] * wantDirH[0];
    const turnLeftErr = Math.atan2(crossY, clamp(V.dot(hFwd, wantDirH), -1, 1));

    // 좌현 정측면(9시 방향) 기준 타겟의 수평 방위각 편차(azFromPortDeg: 0°=9시 정중앙, +면 기수 쪽, -면 꼬리 쪽)
    const portDot = V.dot(toTgtH, hPort);
    const fwdDot = V.dot(toTgtH, hFwd);
    const azFromPortDeg = Math.atan2(fwdDot, portDot) * R2D;

    // 1) 수직 고저각 매칭: 타겟을 내려다보는 부각(depToTgtDeg)에서 포가 기본 하향각(22°)을 뺀 각도로 좌측 뱅크를 잡으면 포각 수직 중심에 타겟이 정확히 들어옴!
    const depToTgtDeg = Math.atan2(altAboveTgt, Math.max(200, horizD)) * R2D;
    const elevBankDeg = clamp(depToTgtDeg - depDeg, 18, 40);

    // 2) 수평 방위각 매칭: 타겟이 우현(반대편)에 있는지, 좌현 포각 안에 있는지에 따라 선회율(뱅크+피치+요) 제어
    if (portDot < -0.28) {
      // 타겟이 기체 반대편(우현 뒤쪽)에 있을 때: 빠르게 기수를 돌려 타겟을 좌현 포각으로 집어넣음
      wantBankDeg = turnLeftErr >= -15 * D2R ? 42 : -36;
      turnPitchPull = 0.44;
      yawCmd = turnLeftErr >= -15 * D2R ? -0.45 : 0.40;
      arcStatusTag = `REACQUIRING → ${orbitTgtName}`;
    } else {
      // 타겟이 좌현 반구에 있을 때: 포가 지면을 보도록 항상 좌측 뱅크(wantBankDeg > 0)를 유지하면서,
      // 타겟이 포각 뒤쪽(azFromPortDeg < 0)으로 밀리면 좌측 뱅크와 피치 당김을 강하게 주고,
      // 타겟이 포각 앞쪽(azFromPortDeg > 0)에 있으면 뱅크를 살짝 풀고 완만하게 비행해 타겟이 9시 정중앙(0°)으로 들어오게 유지!
      const azBankMod = clamp((turnLeftErr * R2D) * 0.35 - azFromPortDeg * 0.25, -10, 12);
      wantBankDeg = clamp(elevBankDeg + azBankMod + (isFiringNow ? 2 : 0), 15, 43);

      const turnBoost = clamp(turnLeftErr * 0.42 - (azFromPortDeg * D2R) * 0.32, -0.20, 0.28);
      turnPitchPull = clamp(0.28 + (isFiringNow ? 0.06 : 0) + turnBoost, 0.06, 0.56);
      yawCmd = clamp(-0.18 + clamp(-turnLeftErr * 0.35 + (azFromPortDeg * D2R) * 0.25, -0.28, 0.32), -0.46, 0.22);

      // 현재 포각 기준 타겟 오차 각도 확인
      const rel3D = V.norm(V.sub(orbitTgtPt, turretPos));
      const arcAngDeg = Math.round(V.angle(bF, rel3D) * R2D);
      const inArcNow = arcAngDeg <= (SPEC.halfArcDeg || 50);
      tr.tgpInArc = inArcNow;
      tr.tgpArcAngDeg = arcAngDeg;
      arcStatusTag = `TGP:${orbitTgtName} ${(horizD / 1000).toFixed(1)}km [${inArcNow ? 'IN ARC ' + arcAngDeg + '°' : 'ALIGNING ' + arcAngDeg + '°'}]`;
    }
  }

  const wantBank = wantBankDeg * D2R;
  const aglErr = targetAgl - agl;
  const wantClimbRate = clamp(aglErr * 0.085, -18, 24);
  const vertVelErr = wantClimbRate - P.vel[1];
  const wantWorldPitch = clamp(vertVelErr * 0.0045 + (agl < 500 ? 10 * D2R : 1.5 * D2R), -5 * D2R, 14 * D2R);

  const pitchCmd = clamp((wantWorldPitch - curPitch) * 3.2 + turnPitchPull, -0.55, 0.82);
  const rollCmd = clamp((curBank - wantBank) * 2.8, -0.78, 0.78);

  const bankLabel = wantBankDeg >= 0 ? `L${Math.round(wantBankDeg)}°` : `R${Math.round(-wantBankDeg)}°`;
  P.ac130AutoMode = arcStatusTag
    ? `AI PYLON ORBIT (${bankLabel} · ${arcStatusTag})`
    : (isFiringNow
        ? `AI PYLON-TURN FIRING ORBIT (BANK ${bankLabel} · PITCH PULL)`
        : `AI PYLON-TURN ORBIT (BANK ${bankLabel} · ALT HOLD)`);

  return Object.assign({}, inp, {
    thr: isFiringNow ? 0.85 : 0.80,
    pitch: pitchCmd,
    roll: rollCmd,
    yaw: yawCmd,
    gun: false,
  });
}


// =====================================================================
// 미션 10: 강철의 폭풍 (OPERATION IRON RAIN) — 공중 적기 0기, 대규모 지상군(67기: 중장갑 전차·벙커 + 경장갑 SAM·AAG·트럭) 총력 섬멸전
// =====================================================================
function buildMission10(W, opt) {
  const P = W.player, C = MISSION10_GROUND;
  W.phase = 'STRIKE';
  P.pos = C.startAirPos.slice();
  P.vel = [0, 0, 210]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.78;

  W.ground = [];
  W.escorts = [];
  W.bombers = [];

  C.sectors.forEach((sec, sIdx) => {
    // 1) 중장갑(HEAVY) T-90M 중전차 (HP 650 — 105mm HEAT 추뎀 +35%로 한 방 격파, 105mm HE는 -65% 감쇄)
    (sec.mbts || []).forEach(([dx, dz], i) => {
      const x = sec.cx + dx, z = sec.cz + dz;
      const g = mkAc('tank', [x, terrainH(x, z) + 2, z], [0, 0, -1], {
        side: 1, subKind: 'mbt', armorClass: 'HEAVY', sectorIdx: sIdx,
        name: `T-90M 중전차 [HEAVY]`, callsign: `T-90M #${sIdx + 1}-${i + 1}`,
        hp: 650, hpMax: 650, radius: 11, heat: 1.2
      });
      g.vel = [0, 0, 0];
      W.ground.push(g);
    });

    // 2) 중장갑(HEAVY) 강화 콘크리트 지휘 벙커 (HP 1100 — 105mm HEAT 추뎀 +35%, 105mm HE는 -65% 감쇄)
    (sec.bunkers || []).forEach(([dx, dz], i) => {
      const x = sec.cx + dx, z = sec.cz + dz;
      const g = mkGround('silo', x, z, {
        subKind: 'bunker', armorClass: 'HEAVY', sectorIdx: sIdx,
        name: `강화 지휘벙커 [HEAVY]`, callsign: `BUNKER #${sIdx + 1}-${i + 1}`,
        hp: 1100, hpMax: 1100, radius: 18
      });
      W.ground.push(g);
    });

    // 3) 경장갑(LIGHT) 야전 SAM 포대 (HP 120 — 105mm HE 추뎀 +40%, 105mm HEAT는 -50% 감쇄)
    (sec.sams || []).forEach(([dx, dz], i) => {
      const x = sec.cx + dx, z = sec.cz + dz;
      const g = mkGround('sam', x, z, {
        armorClass: 'LIGHT', sectorIdx: sIdx, cluster: sIdx,
        name: `SAM 방공포대 [LIGHT]`,
        state: 'IDLE', lockT: 0, stock: SAM.stock, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0
      });
      W.ground.push(g);
    });

    // 4) 경장갑(LIGHT) 야전 AAG 대공포 (HP 100 — 105mm HE 추뎀 +40%, 105mm HEAT는 -50% 감쇄)
    (sec.aags || []).forEach(([dx, dz], i) => {
      const x = sec.cx + dx, z = sec.cz + dz;
      const g = mkGround('aag', x, z, {
        armorClass: 'LIGHT', sectorIdx: sIdx, cluster: sIdx,
        name: `AAG 대공포 [LIGHT]`,
        burstT: 0, pauseT: rnd() * 1.0, gunAcc: 0
      });
      W.ground.push(g);
    });

    // 5) 경장갑(LIGHT) 탄약·연료 보급 수송차량 (HP 85 — 105mm HE 추뎀 +40%)
    (sec.trucks || []).forEach(([dx, dz], i) => {
      const x = sec.cx + dx, z = sec.cz + dz;
      const g = mkAc('apc', [x, terrainH(x, z) + 2, z], [0, 0, -1], {
        side: 1, subKind: 'truck', armorClass: 'LIGHT', sectorIdx: sIdx,
        name: `군수 보급차량 [LIGHT]`, callsign: `SUPPLY #${sIdx + 1}-${i + 1}`,
        hp: 85, hpMax: 85, radius: 9, heat: 1.0
      });
      g.vel = [0, 0, 0];
      W.ground.push(g);
    });
  });

  W.m10TotalTargets = W.ground.length;
  spawnWingmen(W, true, 2, 'a10'); // 아군 A-10C 지상공격 윙맨 2기 동행 지원!
  W.order = 'VIEW';
  W.fwd = [0, 0, -1]; W.side = [1, 0, 0];
  msg(W, `미션 3 [강철의 폭풍]: 적 공중기 0기! 지상의 적 기갑·방공·벙커 총 ${W.ground.length}기를 섬멸하라! (AC-130J 105mm: 2번 재입력/U키로 HE↔HEAT 탄종 전환)`, 9);
}

function stepMission10(W, dt) {
  const P = W.player, C = MISSION10_GROUND;
  if (!P || !P.alive) return;

  // 남쪽 공중 재보급 라인 통과 또는 기지 활주로 착륙으로 언제든 무장·연료 재보급 가능
  W.airResupplyCd = Math.max(0, (W.airResupplyCd || 0) - dt);
  if (!W.over && W.airResupplyCd <= 0 && P.pos[2] <= C.resupplyLineZ && Math.abs(P.pos[0]) <= C.resupplyHalfX) {
    if (resupplyNeeds(W, P)) {
      const list = loadoutsOf(P.ac, W.mission);
      const L = list[clamp(P.loadoutIdx || 0, 0, list.length - 1)];
      P.st = loadoutStores(P.ac, L);
      P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
      P.fuel = P.ac.fuelLb; P.regenT = -1; P.admmRegenT = -1;
      P.c105ReloadT = 0; P.c40ReloadT = 0; P.c40Clip = 5;
      if (RESUPPLY.repair) {
        P.hp = P.ac.hp;
        if (typeof repairAllSubsystemsExceptCockpit === 'function') repairAllSubsystemsExceptCockpit(P);
      }
      W.airResupplyCd = C.resupplyCooldown;
      call(W, 'AIR RESUPPLY COMPLETE', '#7dff8a');
      msg(W, '남쪽 공중 재보급 라인 통과 — 모든 공대지 무장·포탄·연료·기만체가 완충되었습니다!', 4.5);
    }
  }

  const total = W.m10TotalTargets || W.ground.length;
  const alive = W.ground.filter((g) => g.alive).length;
  const dead = total - alive;

  if (dead >= 1 && !W.radioDone.firstGroundKill && typeof triggerScenarioEvent === 'function') {
    triggerScenarioEvent(W, 'firstGroundKill', false);
  }
  if (total > 0 && dead >= Math.ceil(total * 0.5) && !W.radioDone.halfGroundKill && typeof triggerScenarioEvent === 'function') {
    triggerScenarioEvent(W, 'halfGroundKill', false);
    if (typeof saveCheckpoint === 'function' && (!W.checkpoint || !W.checkpoint.saved)) {
      saveCheckpoint(W, '적 지상 군단 50% 격파 완료');
    }
  }

  if (alive === 0 && !W.over) {
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    call(W, 'ALL GROUND FORCES ELIMINATED — MISSION 3 CLEAR!', '#7dff8a');
    msg(W, '적 기갑사단 및 방공·지휘벙커 전원 격멸 확인 — MISSION 3 CLEAR!', 10);
  }
}



// =====================================================================
// SP5 (Mission 12): 스톤헨지(STONEHENGE) 1200mm 거대 레일건 포대 공략전 구현
// =====================================================================
function stonehengeTurretMuzzle(t) {
  const yaw = t.yaw || 0;
  const pit = t.pitch || 0;
  const dir = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)];
  const base = [t.pos[0], t.pos[1] + 24, t.pos[2]];
  const tip = V.madd(base, dir, 78);
  return { base, tip, dir };
}

function spawnStonehengeShockwave(W, pos, maxR, dur, col) {
  W.shShockwaves = W.shShockwaves || [];
  W.shShockwaves.push({
    pos: pos.slice(),
    r: 18,
    maxR: maxR || 420,
    t: 0,
    dur: dur || 1.35,
    col: col || 'rgba(130, 225, 255, 0.88)',
  });
}

function buildMission12(W, opt) {
  const P = W.player, C = MISSION12;
  P.pos = C.startPos.slice();
  P.vel = [0, 0, 245]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.80;

  W.phase = 'SH_APPROACH';
  W.shAltBreachT = 0;
  W.shZoneOpened = false;
  W.aquilaSpawned = false;
  W.aquilaEntered30km = false;
  W.shShells = [];
  W.shShockwaves = [];

  // 아군 윙맨 3기 스폰 (8km 밖에서는 600m 이하 저공 추종)
  spawnWingmen(W, true, 3, 'f15');
  W.order = 'VIEW';

  const cx = C.centerPos[0], cz = C.centerPos[2], R = C.ringRadius;
  const sh = {
    alive: true,
    t: 0,
    turrets: [],
    parts: [],
    stackCount: 0,
    destroyedCount: 0,
  };

  // 총 8기의 스톤헨지 포대를 원형(45도 간격)으로 배치:
  // - 0번(정남쪽 180° 방향 포대)은 비가동 파손 포탑(포신 하강, 사격 불가)
  // - 나머지 7기(#1 ~ #7)는 가동 포탑(포신 상승, 각각 좌측 전원부 + 우측 냉각부 + 엄호 CIWS 1기 + 엄호 대공포 1문 보유)
  const deadIndex = 4; // 남쪽 정면 방위(pi rad = 180도) 포대가 비가동(포신 하강) -> 남쪽 진입 시 사각지대 역할
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const tx = cx + Math.sin(ang) * R;
    const tz = cz + Math.cos(ang) * R;
    const ty = terrainH(tx, tz);
    const isOperational = i !== deadIndex;

    const turretObj = {
      idx: i,
      num: i + 1,
      operational: isOperational,
      destroyed: false,
      disabledTimer: 0,
      disabledReason: '',
      fireOneAndDisable: false,
      powerUsed: false,
      coolingUsed: false,
      pos: [tx, ty, tz],
      yaw: 0,                                  // 인트로에서는 7기 모두 정북(0도) 동일 방향 정렬
      pitch: isOperational ? (34 * D2R) : (-14 * D2R), // 비가동 1기는 포신이 아래로 내려가 있음
      state: 'IDLE',
      chargeT: 0,
      reloadT: 2.0 + (i % 4) * 1.4,
      aimDir: [0, Math.sin(34 * D2R), Math.cos(34 * D2R)],
      muzzleFlashT: 0,
      guardIds: [],
    };

    if (isOperational) {
      // 1) 포탑 본체 (영구 파괴 -> 영구 1스택)
      const bodyPart = mkAc('bomber', [tx, ty + 18, tz], [0, 0, 1], {
        side: 1, hp: C.turretHp, hpMax: C.turretHp, radius: C.turretRadius, heat: 1.5,
        isStonehengePart: true, partType: 'shTurret', turretIdx: i,
        name: `STONEHENGE #${i + 1}`, callsign: `1200mm 포탑 #${i + 1}`, code: 'SHG',
      });
      bodyPart.vel = [0, 0, 0];
      sh.parts.push(bodyPart);

      // 2) 좌측 붉은색 전원부 (파괴 시 즉시 무력화 & 60초 유지 -> 일시 1스택, 포탑당 1회)
      const pwrPart = mkAc('bomber', [tx - 32, ty + 14, tz], [0, 0, 1], {
        side: 1, hp: C.powerUnitHp, hpMax: C.powerUnitHp, radius: C.subPartRadius, heat: 1.8,
        isStonehengePart: true, partType: 'shPower', turretIdx: i,
        name: `POWER UNIT #${i + 1}`, callsign: `전원부 #${i + 1} [즉시 1분 정지]`, code: 'PWR',
      });
      pwrPart.vel = [0, 0, 0];
      sh.parts.push(pwrPart);

      // 3) 우측 파란색 냉각부 (파괴 시 다음 1발 발사 후 무력화 & 120초 유지 -> 일시 1스택, 포탑당 1회)
      const coolPart = mkAc('bomber', [tx + 32, ty + 14, tz], [0, 0, 1], {
        side: 1, hp: C.coolingUnitHp, hpMax: C.coolingUnitHp, radius: C.subPartRadius, heat: 1.8,
        isStonehengePart: true, partType: 'shCooling', turretIdx: i,
        name: `COOLING UNIT #${i + 1}`, callsign: `냉각부 #${i + 1} [차탄 후 2분 정지]`, code: 'COL',
      });
      coolPart.vel = [0, 0, 0];
      sh.parts.push(coolPart);

      // 4) 포탑 엄호용 CIWS 1기 + 샹들리에형 저연사 대공포 1문 (포탑 파괴 시 동반 무력화)
      const outDir = V.norm([tx - cx, 0, tz - cz]);
      const sideDir = [-outDir[2], 0, outDir[0]];

      const ciwsPos = [tx + outDir[0] * 55 + sideDir[0] * 35, ty + 2, tz + outDir[2] * 55 + sideDir[2] * 35];
      const ciwsG = mkAc('aag', ciwsPos, [0, 0, 1], {
        side: 1, hp: 110, hpMax: 110, radius: 10, heat: 1.0,
        isShCiws: true, turretIdx: i,
        name: `SH-${i + 1} CIWS`, callsign: `스톤헨지 #${i + 1} CIWS`,
        burstT: 0, pauseT: rnd() * 0.5, gunAcc: 0,
      });
      ciwsG.vel = [0, 0, 0];
      W.ground.push(ciwsG);
      turretObj.guardIds.push(ciwsG.id);

      const aagPos = [tx + outDir[0] * 55 - sideDir[0] * 35, ty + 2, tz + outDir[2] * 55 - sideDir[2] * 35];
      const aagG = mkAc('aag', aagPos, [0, 0, 1], {
        side: 1, hp: 120, hpMax: 120, radius: 11, heat: 1.0,
        isChandAag: true, turretIdx: i,
        name: `SH-${i + 1} FLAK AAG`, callsign: `스톤헨지 #${i + 1} 대공포`,
        burstT: 0, pauseT: rnd() * 0.8, gunAcc: 0,
      });
      aagG.vel = [0, 0, 0];
      W.ground.push(aagG);
      turretObj.guardIds.push(aagG.id);
    }

    sh.turrets.push(turretObj);
  }

  W.stonehenge = sh;
  W.fwd = [0, 0, 1]; W.side = [1, 0, 0];

  // 미션 시작 즉시 3D 인트로 컷신 실행: 7개 포대가 한 방향을 향해 일제 사격 및 파동 발생!
  startStonehengeIntroCutscene(W);
}

// ---------- SP5 인게임 3D 인트로 컷신: 7개 가동 포대가 한 방향(정북 상공)을 보고 일제 사격 ----------
function startStonehengeIntroCutscene(W) {
  const C = MISSION12;
  const cx = C.centerPos[0], cz = C.centerPos[2];
  W.phase = 'CUTSCENE';
  const camPos = [cx - 980, 340, cz - 1350];
  const lookAt = [cx, 180, cz + 250];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf));
  const cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'stonehenge_intro',
    mode: 'stonehenge_intro',
    t: 0,
    dur: 6.4,
    fired: false,
    cam: { pos: camPos, f: cf, r: cr, u: cu },
  };
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'start', true);
  stepStonehengeIntroCutscene(W, 0);
}

function stepStonehengeIntroCutscene(W, dt) {
  const cs = W.cutscene;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2.5));
  W.flash = Math.max(0, (W.flash || 0) - dt * 1.15);
  stepStonehengeShockwaves(W, dt);

  const sh = W.stonehenge;
  const cx = MISSION12.centerPos[0], cz = MISSION12.centerPos[2];

  // 카메라가 천천히 궤도를 돌며 7개 포대의 웅장한 정렬과 일제 사격을 포착
  const panAng = -0.55 + cs.t * 0.14;
  const camR = 1650;
  const camPos = [cx + Math.sin(panAng) * camR, 330 + Math.sin(cs.t * 0.8) * 25, cz - Math.cos(panAng) * camR];
  const lookAt = [cx, 160 + (cs.fired ? 140 : 0), cz + 180];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf));
  const cu = V.cross(cf, cr);
  cs.cam = { pos: camPos, f: cf, r: cr, u: cu };

  if (sh && sh.turrets) {
    for (const t of sh.turrets) {
      if (t.muzzleFlashT > 0) t.muzzleFlashT = Math.max(0, t.muzzleFlashT - dt);
    }
    // t = 2.4초 시점: 7개 가동 포대가 한 방향(정북 상공 34°)을 향해 동시에 1200mm 레일건 일제 사격!
    if (cs.t >= 2.4 && !cs.fired) {
      cs.fired = true;
      W.flash = 0.85;
      triggerCamShake(W, 2.4, 0.90);
      spawnStonehengeShockwave(W, [cx, 40, cz], 1450, 2.2, 'rgba(120, 220, 255, 0.72)');
      for (const t of sh.turrets) {
        if (!t.operational) continue;
        t.muzzleFlashT = 2.2;
        const muz = stonehengeTurretMuzzle(t);
        const p1 = V.madd(muz.tip, muz.dir, 28000);
        emitRailgunFx(W, { p0: muz.tip, p1, scale: 5.0, palette: 'stonehenge_hyper', dur: 2.8, owner: t });
        spawnStonehengeShockwave(W, muz.tip, 240, 1.5, 'rgba(160, 240, 255, 0.95)');
        spawnStonehengeShockwave(W, [t.pos[0], t.pos[1] + 4, t.pos[2]], 340, 1.8, 'rgba(225, 205, 165, 0.70)');
      }
    }
  }

  if (cs.t >= cs.dur) {
    W.cutscene = null;
    W.phase = 'SH_APPROACH';
    call(W, 'LOW ALTITUDE APPROACH — STAY BELOW AGL 600M!', '#ffd24a');
    msg(W, 'SP5 스톤헨지 공략전: 반경 8km 진입 전까지 AGL 600m(2,000ft) 이하를 유지하라! (초과 5초 시 실패)', 8);
  }
}

// ---------- 아퀼라(Aquila) Su-35S x4 빅토리 브레이크(Victory Break) 진입 컷신 ----------
function startAquilaVictoryBreakCutscene(W) {
  const C = MISSION12;
  const cx = C.centerPos[0], cz = C.centerPos[2];
  W.phase = 'CUTSCENE';

  // 스톤헨지 북쪽 80km 지점에서 마하 2.3으로 남하하며 빅토리 브레이크(4방향 상향 산개)를 펼치는 구도
  const anchor = [cx, 2400, cz + 26000];
  const camPos = [cx + 260, 2320, cz + 25450];
  const lookAt = [cx, 2460, cz + 26100];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf));
  const cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'aquila_vb',
    mode: 'aquila_victory_break',
    t: 0,
    dur: 5.8,
    anchor,
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    actors: [],
  };
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'aquilaSpawn', true);
  stepAquilaVictoryBreakCutscene(W, 0);
}

function stepAquilaVictoryBreakCutscene(W, dt) {
  const cs = W.cutscene;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  const t = cs.t, A0 = cs.anchor;
  const oldActors = cs.actors || [];
  const nextActors = [];

  // 0~2.6초: 4기 다이아몬드 밀집 편대로 정면 남하(-Z) -> 2.6초 이후: 빅토리 브레이크(상향 부채꼴 4방향 산개!)
  const breakT = Math.max(0, t - 2.6);
  const breakSpecs = [
    { so: 0,   fo: 25,  yo: 12,  yawOut: -0.48, pitchUp: 0.58, bank: -42 }, // 1번기 좌상향 급상승
    { so: -34, fo: -10, yo: 0,   yawOut: -0.82, pitchUp: 0.34, bank: -68 }, // 2번기 좌측 외곽 브레이크
    { so: 34,  fo: -10, yo: 0,   yawOut: 0.82,  pitchUp: 0.34, bank: 68 },  // 3번기 우측 외곽 브레이크
    { so: 0,   fo: -42, yo: -10, yawOut: 0.42,  pitchUp: 0.68, bank: 38 },  // 4번기 우상향 급상승
  ];

  breakSpecs.forEach((sp, idx) => {
    const fwdProgress = t * 340;
    const bx = A0[0] + sp.so + Math.sin(sp.yawOut) * breakT * breakT * 95;
    const by = A0[1] + sp.yo + Math.sin(sp.pitchUp) * breakT * breakT * 95;
    const bz = A0[2] + sp.fo - fwdProgress;
    const pos = [bx, by, bz];

    const uFrac = clamp(breakT / 1.4, 0, 1);
    const yawAng = sp.yawOut * uFrac;
    const pitAng = sp.pitchUp * uFrac;
    const flyDir = V.norm([
      Math.sin(yawAng) * Math.cos(pitAng),
      Math.sin(pitAng),
      -Math.cos(yawAng) * Math.cos(pitAng),
    ]);
    let r = V.norm(V.cross([0, 1, 0], flyDir));
    if (V.len(r) < 1e-4) r = [1, 0, 0];
    let u = V.cross(flyDir, r);
    const bRad = sp.bank * uFrac * D2R;
    r = rotV(r, flyDir, bRad);
    u = rotV(u, flyDir, bRad);

    const tr = (oldActors[idx] && oldActors[idx].trail) ? oldActors[idx].trail : [];
    if (((t * 28) | 0) !== (((t - dt) * 28) | 0)) {
      tr.push(pos.slice());
      if (tr.length > 34) tr.shift();
    }
    nextActors.push({ modelKey: 'su35', col: [115, 138, 168], pos, f: flyDir, r, u, ab: true, scale: [1, 1, 1], trail: tr });
  });

  cs.actors = nextActors;
  const focus = nextActors[0] ? nextActors[0].pos : A0;
  const cf = V.norm(V.sub([A0[0], focus[1], focus[2]], cs.cam.pos));
  const cr = V.norm(V.cross([0, 1, 0], cf));
  const cu = V.cross(cf, cr);
  cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;

  if (t >= cs.dur) {
    W.cutscene = null;
    W.phase = 'SH_ASSAULT';
    spawnAquilaSquadron(W);
  }
}

function spawnAquilaSquadron(W) {
  const C = MISSION12;
  const cx = C.centerPos[0], cz = C.centerPos[2];
  const spDist = C.aquila.spawnDist; // 스톤헨지 80km 바깥 북쪽
  for (let i = 0; i < 4; i++) {
    const sx = cx + (i - 1.5) * 420;
    const sy = 3600 + (i % 2) * 260;
    const sz = cz + spDist + Math.floor(i / 2) * 350;
    const dir = [0, 0, -1];
    const e = mkEscort('16', [sx, sy, sz], i % 2 ? 1 : -1, dir);
    e.ace = 'su35';
    e.isAquila = true;
    e.code = '35';
    e.callsign = `AQUILA ${i + 1}`;
    e.hfwd = dir; e.hside = [1, 0, 0];
    e.hunt = true;
    e.hp = e.hpMax = C.aquila.hp;
    e.gMax = C.aquila.gMax;
    e.vel = [0, 0, -C.aquila.approachSpd];
    e.st = { aim120: 4, aim7: 0, aim9: 4, gun: 500, cm: 35 };
    W.escorts.push(e);
  }
  call(W, 'WARNING — AQUILA SQUADRON (Su-35S x4) INBOUND AT MACH 2.3!', '#ff4a4a');
  msg(W, '에루지아 공군 제156전술전투비행단 아퀼라 편대(Su-35S x4)가 80km 밖에서 마하 2.3으로 직진 접근 중! 30km 진입 전 마지막 1기를 파괴하거나 아퀼라 1기를 격추하라!', 7);
}

function triggerStonehengeAquilaVictory(W, downedMember) {
  if (W.over) return;
  for (const e of W.escorts) {
    if (e.alive && e.isAquila) {
      e.retreating = true;
      e.aceRetreat = true;
      e.hunt = false;
      e.retreatSide = 0.5;
    }
  }
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'aquilaRetreat', true);
  W.phase = 'CLEAR';
  W.over = 'CLEAR';
  call(W, 'AQUILA BREAKING OFF — SPECIAL MISSION 5 ACCOMPLISHED!', '#7dff8a');
  msg(W, `아퀼라 편대기(${downedMember ? downedMember.callsign : 'Su-35S'}) 격추! 아퀼라 편대가 전의를 상실하고 퇴각합니다! — SP5 CLEAR!`, 10);
}

function onStonehengePartKilled(W, part) {
  const sh = W.stonehenge;
  if (!sh || !sh.alive) return;
  const t = sh.turrets[part.turretIdx];
  if (!t) return;

  W.kills++;
  masteryKill(W, part);
  acMasteryKill(W, part);
  W.hitSeq++;
  W.hitInfo = { t: W.t, kill: true };

  if (part.partType === 'shPower') {
    t.powerUsed = true;
    if (!t.destroyed) {
      t.disabledTimer = Math.max(t.disabledTimer || 0, MISSION12.powerDisableDur);
      t.disabledReason = 'POWER';
      t.state = 'DISABLED';
      t.chargeT = 0;
      t.fireOneAndDisable = false;
      spawnStonehengeShockwave(W, part.pos, 180, 1.2, 'rgba(255, 90, 70, 0.85)');
      call(W, `TURRET #${t.num} POWER DESTROYED — DISABLED FOR 60s!`, '#7dff8a');
      msg(W, `스톤헨지 #${t.num} 좌측 붉은 전원부 파괴! 즉시 사격·회전이 1분(60초)간 정지됩니다! (+1 스택)`, 4.5);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'powerDisabled', false);
    }
  } else if (part.partType === 'shCooling') {
    t.coolingUsed = true;
    if (!t.destroyed) {
      t.fireOneAndDisable = true;
      spawnStonehengeShockwave(W, part.pos, 180, 1.2, 'rgba(80, 200, 255, 0.85)');
      call(W, `TURRET #${t.num} COOLING DESTROYED — 1 SHOT LEFT THEN 120s DISABLE!`, '#5cf');
      msg(W, `스톤헨지 #${t.num} 우측 파란 냉각부 파괴! 다음 1발 발사 직후 과열로 2분(120초)간 정지됩니다!`, 4.5);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'coolingDisabled', false);
    }
  } else if (part.partType === 'shTurret') {
    t.destroyed = true;
    t.disabledTimer = 0;
    t.fireOneAndDisable = false;
    t.state = 'DESTROYED';
    t.pitch = -16 * D2R; // 파괴된 포신도 아래로 주저앉음
    // 해당 포탑에 붙어있던 좌/우 부위 및 보호 CIWS/대공포 동반 무력화!
    for (const p of sh.parts) {
      if (p.turretIdx === t.idx && p.alive) {
        p.alive = false;
        p.hp = 0;
      }
    }
    for (const g of W.ground) {
      if (g.turretIdx === t.idx && g.alive) {
        g.alive = false;
        g.hp = 0;
        W.fx.push({ type: 'boom', pos: g.pos.slice(), t: 0 });
      }
    }
    spawnStonehengeShockwave(W, [t.pos[0], t.pos[1] + 18, t.pos[2]], 360, 1.6, 'rgba(255, 175, 70, 0.90)');
    const stacks = countStonehengeStacks(sh);
    const destCnt = sh.turrets.filter((x) => x.operational && x.destroyed).length;
    call(W, `STONEHENGE #${t.num} DESTROYED! [STACKS ${stacks}/7]`, '#7dff8a');
    msg(W, `스톤헨지 #${t.num} 본체 완파 (영구 +1스택, 보호 CIWS·대공포 동반 파괴) — 현재 스택 ${stacks}/7 (완파 ${destCnt}/7)`, 4.5);
  }
}

function countStonehengeStacks(sh) {
  if (!sh || !sh.turrets) return 0;
  let stacks = 0;
  for (const t of sh.turrets) {
    if (!t.operational) continue;
    if (t.destroyed || (t.disabledTimer || 0) > 0) stacks++;
  }
  return stacks;
}

function stepStonehengeShockwaves(W, dt) {
  if (!W.shShockwaves || !W.shShockwaves.length) return;
  for (const sw of W.shShockwaves) {
    sw.t += dt;
    const f = clamp(sw.t / sw.dur, 0, 1);
    sw.r = 18 + (sw.maxR - 18) * (1 - Math.pow(1 - f, 2.2));
  }
  W.shShockwaves = W.shShockwaves.filter((sw) => sw.t < sw.dur);
}

function stepStonehengeShells(W, dt) {
  if (!W.shShells || !W.shShells.length) return;
  const P = W.player;
  const hitR = MISSION12.gun.hitRadius || 15;

  for (const s of W.shShells) {
    if (!s.alive) continue;
    s.t += dt;
    const p0 = s.pos.slice();
    s.pos = V.madd(s.pos, s.vel, dt);

    // 매 0.08초마다 탄자 주변 공기 파동(Sonic Shockwave Ring) 생성
    s.waveAcc = (s.waveAcc || 0) + dt;
    if (s.waveAcc >= 0.08) {
      s.waveAcc = 0;
      spawnStonehengeShockwave(W, s.pos, 68, 0.55, 'rgba(135, 230, 255, 0.72)');
    }
    if (((s.t * 30) | 0) !== (((s.t - dt) * 30) | 0)) {
      s.trail.push(s.pos.slice());
      if (s.trail.length > 36) s.trail.shift();
    }

    // 근접신관 없음 — 오직 직격 반경 15m(hitR + P.radius) 스윕 판정만 적용!
    if (P && P.alive) {
      const d0 = V.sub(V.madd(P.pos, P.vel, -dt), p0);
      const sc = segClosest(d0, V.sub(P.vel, s.vel), dt);
      if (sc.dist <= hitR + (P.radius || 6)) {
        s.alive = false;
        W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0, big: true });
        spawnStonehengeShockwave(W, s.pos, 260, 1.3, 'rgba(255, 80, 50, 0.92)');
        call(W, 'DIRECT HIT BY 1200MM RAILGUN!', '#ff2222');
        killAc(W, P, `${s.srcName} 1200mm 탄자 직격 (즉사)`);
        return;
      }
    }

    // 지면 충돌 시 거대 파동 폭발
    const gh = terrainH(s.pos[0], s.pos[2]);
    if (s.pos[1] <= gh) {
      s.alive = false;
      W.fx.push({ type: 'boom', pos: [s.pos[0], gh + 4, s.pos[2]], t: 0, big: true });
      spawnStonehengeShockwave(W, [s.pos[0], gh + 6, s.pos[2]], 280, 1.4, 'rgba(220, 200, 160, 0.85)');
      continue;
    }

    if (s.t > 14.0 || V.dist(s.pos, MISSION12.centerPos) > MISSION12.gun.range) {
      s.alive = false;
    }
  }
  W.shShells = W.shShells.filter((s) => s.alive);
}

function stepStonehenge(W, dt) {
  const P = W.player, sh = W.stonehenge, C = MISSION12;
  if (!P || !P.alive || !sh || !sh.alive) return;
  sh.t += dt;

  stepStonehengeShockwaves(W, dt);
  stepStonehengeShells(W, dt);

  // 남쪽 공중 재보급 라인 통과 처리
  W.airResupplyCd = Math.max(0, (W.airResupplyCd || 0) - dt);
  if (!W.over && W.airResupplyCd <= 0 && P.pos[2] <= C.resupplyLineZ && Math.abs(P.pos[0]) <= C.resupplyHalfX) {
    if (resupplyNeeds(W, P)) {
      const L = loadoutsOf(P.ac, W.mission)[P.loadoutIdx];
      P.st = loadoutStores(P.ac, L);
      P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
      P.fuel = P.ac.fuelLb; P.regenT = -1; P.admmRegenT = -1;
      if (RESUPPLY.repair) {
        P.hp = P.ac.hp;
        if (typeof repairAllSubsystemsExceptCockpit === 'function') repairAllSubsystemsExceptCockpit(P);
      }
      W.airResupplyCd = C.resupplyCooldown;
      call(W, 'AIR RESUPPLY COMPLETE', '#7dff8a');
      msg(W, '남쪽 공중 재보급 라인 통과 — 모든 무장·연료·기만체 및 기체 내구도가 복구되었습니다!', 4.5);
    }
  }

  const distToCenter = Math.hypot(P.pos[0] - C.centerPos[0], P.pos[2] - C.centerPos[2]);

  // [페이즈 1: 8km 바깥 접근 구간 — AGL 600m(2,000ft) 고도제한 & 5초 초과 시 실패]
  if (!W.shZoneOpened) {
    if (distToCenter <= C.engageDist) {
      W.shZoneOpened = true;
      W.phase = 'SH_ASSAULT';
      W.shAltBreachT = 0;
      call(W, '8KM PERIMETER BREACHED — ALTITUDE LIMIT LIFTED!', '#ff9a3c');
      msg(W, '스톤헨지 8km 진입: 고도제한 해제! 7기의 1200mm 레일건과 CIWS·대공포가 교전을 개시합니다!', 6);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'zoneBreach8km', true);
    } else {
      const agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
      if (agl > C.altLimitAGL) {
        if (W.shAltBreachT <= 0 && typeof triggerScenarioEvent === 'function') {
          triggerScenarioEvent(W, 'altWarn', true);
        }
        W.shAltBreachT = (W.shAltBreachT || 0) + dt;
        if (W.shAltBreachT >= C.altBreachFailT && !W.over) {
          W.over = 'FAIL';
          W.deathCause = '고도제한 초과 (AGL 600m / 2,000ft 이상 5초 지속 — 장거리 방공망 피격)';
          call(W, 'ALTITUDE LIMIT EXCEEDED — MISSION FAILED', '#ff2222');
          return;
        }
      } else {
        if (W.shAltBreachT > 0.5 && typeof triggerScenarioEvent === 'function') {
          triggerScenarioEvent(W, 'altSafe', false);
        }
        W.shAltBreachT = 0;
      }

      // 아군 편대원들도 8km 밖 접근 페이즈에서는 절대 AGL 600m(안전 마진 포함 540m) 이상으로 올라가지 않도록 고도 제한
      for (const w of (W.wingmen || [])) {
        if (!w.alive) continue;
        const maxWy = terrainH(w.pos[0], w.pos[2]) + (C.altLimitAGL - 60);
        if (w.pos[1] > maxWy) {
          w.pos[1] = maxWy;
          if (w.vel[1] > 0) w.vel[1] = -8;
        }
      }
    }
  }

  // [7기 가동 포탑 회전(방위 3°/s, 고저 1°/s), 일시 무력화 타이머 및 1200mm 사격 로직]
  const GSPEC = C.gun;
  const yawRateRad = GSPEC.yawRateDeg * D2R;
  const pitchRateRad = GSPEC.pitchRateDeg * D2R;
  const minPitch = GSPEC.minPitchDeg * D2R;
  const maxPitch = GSPEC.maxPitchDeg * D2R;

  for (const t of sh.turrets) {
    if (!t.operational || t.destroyed) continue;
    if (t.muzzleFlashT > 0) t.muzzleFlashT = Math.max(0, t.muzzleFlashT - dt);

    // 일시 무력화 상태(좌측 전원부 60초 / 우측 냉각부 120초) 카운트다운
    if ((t.disabledTimer || 0) > 0) {
      t.disabledTimer = Math.max(0, t.disabledTimer - dt);
      t.state = 'DISABLED';
      t.chargeT = 0;
      if (t.disabledTimer <= 0) {
        t.state = 'IDLE';
        t.disabledReason = '';
        call(W, `STONEHENGE #${t.num} REBOOTED!`, '#ff9a3c');
        msg(W, `경고: 일시 무력화되었던 스톤헨지 #${t.num} 포탑이 재가동되었습니다!`, 3.5);
      }
      continue;
    }

    // 8km 진입 전까지는 사격하지 않고 대기
    if (!W.shZoneOpened || (typeof isTestCeasefire === 'function' && isTestCeasefire(W))) continue;

    // 1) 포신 회전: 방위 초당 3도, 고저각 초당 1도로 플레이어 미래 예측 위치 추적
    const base = [t.pos[0], t.pos[1] + 24, t.pos[2]];
    const dToP = V.dist(P.pos, base);
    const tof = dToP / GSPEC.muzzle;
    const leadPt = V.madd(P.pos, P.vel, tof * 0.85);
    const rel = V.sub(leadPt, base);
    const horizD = Math.max(1, Math.hypot(rel[0], rel[2]));

    const wantYaw = Math.atan2(rel[0], rel[2]);
    const wantPitch = clamp(Math.atan2(rel[1], horizD), minPitch, maxPitch);

    let dYaw = wantYaw - t.yaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    t.yaw += clamp(dYaw, -yawRateRad * dt, yawRateRad * dt);
    t.pitch += clamp(wantPitch - t.pitch, -pitchRateRad * dt, pitchRateRad * dt);

    const muz = stonehengeTurretMuzzle(t);
    t.aimDir = muz.dir;

    // 2) 장전 및 차징-발사 시퀀스
    if (t.reloadT > 0) {
      t.reloadT = Math.max(0, t.reloadT - dt);
      t.state = 'RELOAD';
      continue;
    }

    const angErr = Math.acos(clamp(V.dot(muz.dir, V.norm(rel)), -1, 1)) * R2D;
    if (t.state !== 'CHARGE') {
      if (dToP <= GSPEC.range && angErr <= 18) {
        t.state = 'CHARGE';
        t.chargeT = GSPEC.chargeT;
      }
    } else {
      t.chargeT -= dt;
      if (t.chargeT <= 0) {
        // 1200mm 거포 발사! (빔 섬광 + 파동 충격파 + 초속 3800m/s 탄자 발사)
        t.state = 'RELOAD';
        t.reloadT = GSPEC.reloadT;
        t.muzzleFlashT = 1.6;
        const p1 = V.madd(muz.tip, muz.dir, GSPEC.range);
        emitRailgunFx(W, { p0: muz.tip, p1, scale: 4.4, palette: 'stonehenge_hyper', dur: 2.6, owner: t });
        triggerRailgunShake(W, muz.tip, 4.4, false);
        spawnStonehengeShockwave(W, muz.tip, 220, 1.35, 'rgba(150, 235, 255, 0.92)');
        spawnStonehengeShockwave(W, [t.pos[0], t.pos[1] + 5, t.pos[2]], 280, 1.5, 'rgba(220, 200, 160, 0.65)');

        W.shShells.push({
          id: ++_id,
          turretNum: t.num,
          srcName: `스톤헨지 #${t.num}`,
          pos: muz.tip.slice(),
          vel: V.mul(muz.dir, GSPEC.muzzle),
          t: 0,
          waveAcc: 0,
          alive: true,
          trail: [muz.tip.slice()],
        });

        // 우측 파란 냉각부가 파괴된 상태였다면, 이번 1발을 발사한 직후 즉시 2분(120초) 과열 무력화!
        if (t.fireOneAndDisable) {
          t.fireOneAndDisable = false;
          t.disabledTimer = C.coolingDisableDur;
          t.disabledReason = 'COOLING';
          t.state = 'DISABLED';
          call(W, `TURRET #${t.num} OVERHEATED — DISABLED FOR 120s!`, '#5cf');
          msg(W, `스톤헨지 #${t.num}이 마지막 포탄 발사 직후 냉각 계통 상실로 과열 정지했습니다! (2분간 무력화 · +1 스택)`, 4.5);
        }
      }
    }
  }

  // [스택 집계 및 클리어 판정 (영구 파괴 + 일시 무력화 합산 7스택 달성 시 클리어)]
  const stacks = countStonehengeStacks(sh);
  const destroyedCnt = sh.turrets.filter((t) => t.operational && t.destroyed).length;
  sh.stackCount = stacks;
  sh.destroyedCount = destroyedCnt;

  // 가동 레일건 포탑 4문 영구 파괴 달성 시 중간 체크포인트 저장
  if (!sh._cpFourTurrets && destroyedCnt >= 4 && stacks < 7 && !W.over) {
    sh._cpFourTurrets = true;
    if (typeof saveCheckpoint === 'function') {
      saveCheckpoint(W, '스톤헨지 가동 포탑 4문 영구 파괴', { resupplyOnLoad: true, persistent: true });
    }
  }

  if (stacks >= 7 && !W.over) {
    sh.alive = false;
    for (const e of W.escorts) {
      if (e.alive && e.isAquila) {
        e.retreating = true;
        e.aceRetreat = true;
        e.hunt = false;
      }
    }
    if (W.aquilaSpawned && typeof triggerScenarioEvent === 'function') {
      triggerScenarioEvent(W, 'aquilaRetreat', true);
    }
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    call(W, 'STONEHENGE SILENCED (7/7) — SPECIAL MISSION 5 ACCOMPLISHED!', '#7dff8a');
    msg(W, '스톤헨지 1200mm 레일건 포대 7기 전원 무력화/격파 완료! — SP5 CLEAR!', 10);
    return;
  }

  // [6기 완전 파괴 시 80km 밖에서 마하 2.3 아퀼라(Aquila) Su-35S x4 빅토리 브레이크 컷신 & 출격]
  if (destroyedCnt >= C.aquila.triggerDestroyedCount && !W.aquilaSpawned && !W.cutscene && !W.over) {
    W.aquilaSpawned = true;
    startAquilaVictoryBreakCutscene(W);
    return;
  }

  // [아퀼라 편대가 스톤헨지 30km 이내에 진입했는지 감지]
  if (W.aquilaSpawned && !W.aquilaEntered30km) {
    const aquilas = W.escorts.filter((e) => e.alive && e.isAquila);
    for (const aq of aquilas) {
      const dAq = Math.hypot(aq.pos[0] - C.centerPos[0], aq.pos[2] - C.centerPos[2]);
      if (dAq <= C.aquila.retreatRadius) {
        W.aquilaEntered30km = true;
        call(W, 'AQUILA ENTERED 30KM — SHOOT DOWN 1 TO FORCE RETREAT!', '#ff5a5a');
        msg(W, '경고: 아퀼라 편대가 스톤헨지 30km 반경 내에 진입했습니다! 아퀼라 편대원 중 1기를 격추하거나 남은 포대를 무력화하십시오!', 6);
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'aquila30km', true);
        break;
      }
    }
  }
}


// =====================================================================
// SP6 (Mission 13): ADFX-02 Morgan (SOLO WING PIXY) 3페이즈 결전 & ZOI-TLS / MPBM / IEPWS 구현
// =====================================================================
function buildMission13(W, opt) {
  const P = W.player, C = MISSION13;
  P.pos = [C.startPos[0], terrainH(C.startPos[0], C.startPos[2]) + C.startPos[1], C.startPos[2]];
  P.vel = [0, 0, 255]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.85;

  W.m55Awacs = 'AWACS 이글 아이';
  W.v2Timer = C.v2TimeLimit;
  W.mpbms = [];
  W.mpbmBlasts = [];
  W.wingmen = []; // 완전한 1 대 1 단독 결투 (아군 윙맨 없음)

  // 북부 아발론 댐 & V2 지하 사일로 지상 배경 오브젝트
  const silo = mkGround('silo', 0, 0, { name: '아발론 댐 V2 발사 사일로 [발사 완료]', hp: 99999, hpMax: 99999, friendly: true });
  W.ground.push(silo);

  startAdfx02IntroCutscene(W);
}

function startAdfx02IntroCutscene(W) {
  const P = W.player, C = MISSION13;
  W.phase = 'CUTSCENE';
  const stagePos = [0, 3400, -1500];
  const camPos = [320, 3320, -2100];
  const cf = V.norm(V.sub(stagePos, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf));
  const cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'adfx02',
    mode: 'adfx02_intro',
    t: 0,
    dur: 6.6,
    stagePos,
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    ac: null,
    v2Pos: [0, 400, 1800],
    v2Trail: [],
    tlsFired: false,
  };
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'start', true);
  stepAdfx02IntroCutscene(W, 0);
}

function stepAdfx02IntroCutscene(W, dt) {
  const cs = W.cutscene;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < 2.5);

  const t = cs.t;
  // 배경 아발론 댐에서 성층권으로 솟구치는 V2 전략탄도미사일
  cs.v2Pos[1] += (180 + t * 95) * dt;
  if (((t * 25) | 0) !== (((t - dt) * 25) | 0)) {
    cs.v2Trail.push(cs.v2Pos.slice());
    if (cs.v2Trail.length > 75) cs.v2Trail.shift();
  }

  // 전경에서 마주 날아오며 붉은 TLS 레이저로 카메라 위를 긋고 지나가는 ADFX-02 Morgan (붉은 편익 도장)
  const zPos = 600 - t * 380;
  const xPos = Math.sin(t * 0.9) * 140;
  const yPos = 3420 + Math.cos(t * 1.1) * 45;
  const pos = [xPos, yPos, zPos];
  const flyDir = V.norm([Math.cos(t * 0.9) * 0.18, -Math.sin(t * 1.1) * 0.08, -1]);
  let r = V.norm(V.cross([0, 1, 0], flyDir)), u = V.cross(flyDir, r);
  const bank = Math.sin(t * 1.3) * 28 * D2R;
  r = rotV(r, flyDir, bank); u = rotV(u, flyDir, bank);

  const tr = (cs.ac && cs.ac.trail) ? cs.ac.trail : [];
  if (((t * 25) | 0) !== (((t - dt) * 25) | 0)) {
    tr.push(pos.slice());
    if (tr.length > 30) tr.shift();
  }
  cs.ac = { kind: 'ace', ace: 'adfx02', pos, f: flyDir, r, u, vel: V.mul(flyDir, 380), ab: true, trail: tr };

  // t = 2.0 ~ 4.8s 동안 등 쪽 TLS 포드에서 진홍색 레이저를 휘두르는 연출
  if (t >= 2.0 && t <= 4.8) {
    const sweepYaw = Math.sin((t - 2.0) * 2.4) * 18 * D2R;
    const sweepPitch = Math.cos((t - 2.0) * 1.8) * 8 * D2R;
    let beamDir = rotV(flyDir, u, sweepYaw);
    beamDir = V.norm(rotV(beamDir, r, sweepPitch));
    cs.tlsBeam = { p0: V.add(pos, V.add(V.mul(u, 1.4), V.mul(flyDir, 2.0))), p1: V.madd(pos, beamDir, 6500) };
  } else {
    cs.tlsBeam = null;
  }

  const cf = V.norm(V.sub(pos, cs.cam.pos));
  const cr = V.norm(V.cross([0, 1, 0], cf)), cu = V.cross(cf, cr);
  cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;

  if (t >= cs.dur) {
    W.cutscene = null;
    W.phase = 'ADFX_DUEL';
    spawnAdfx02Boss(W);
  }
}

function spawnAdfx02Boss(W) {
  const C = MISSION13, A = ACES.adfx02;
  const dir = [0, 0, -1];
  const e = mkEscort('16', C.bossStartPos.slice(), 1, dir);
  e.ace = 'adfx02';
  e.isAdfx02 = true;
  e.adfxPhase = 1; // Phase 1: TLS -> Phase 2: MPBM -> Phase 3: IEPWS(ECM+DIRCM) + Head-on AI
  e.code = A.code;
  e.callsign = A.callsign;
  e.hfwd = dir; e.hside = [1, 0, 0];
  e.hunt = true;
  e.hp = e.hpMax = C.bossHp;
  e.gLimit = A.gLimit;
  e.gMax = A.aiG;
  e.st = { aim120: 6, aim7: 0, aim9: 4, gun: 9999, cm: 40 };
  e.tls = { state: 'IDLE', timer: 0, cd: 2.5, aimDir: dir.slice(), sweepSeed: 0 };
  e.mpbmCd = 3.0;
  e.joustState = 'CHARGE';
  e.joustTimer = 0;
  W.escorts.push(e);
  call(W, 'PHASE 1 // ZOI-TLS LASER ENGAGED (V2: 04:00)', '#ff3a4a');
  msg(W, 'ADFX-02 Morgan (SOLO WING PIXY) 교전 개시! [1페이즈: 휘두르는 TLS 레이저] — 4분 안에 격추해 V2를 저지하라!', 7);
}

// ---------- ZOI-TLS (전술 레이저 시스템: 보스 Phase 1 저정밀 스위핑 & 플레이어 0번 슬롯 연속 레이저) ----------
// 플레이어 ZOI-TLS 스마트 표적 포착:
// 1순위: 현재 STT 또는 선택된 레이더 트랙 표적(사거리 28km & 짐벌 ±45° 이내)
// 2순위: 기수(또는 프리캠 시선) 전방 ±45° 내 가장 조준선에 가까운 적 공중/지상/함선/보스 부위 자동 포착!
function findPlayerTlsTarget(W, P) {
  if (!P || !P.alive) return null;
  const TSPEC = ADFX_TLS_SPEC;
  const maxR = TSPEC.range || 28000;
  const maxGimbal = (TSPEC.gimbalDeg || 45) * D2R;
  const podPos = V.add(P.pos, V.add(V.mul(P.u, 1.35), V.mul(P.f, 1.5)));
  const refDir = P.seekDir || P.f;

  // 1) STT 락온 표적 또는 현재 선택된 레이더 표적이 짐벌 각도 내에 있으면 최우선 추적
  const stt = sttLockedTarget(P);
  if (stt && stt.alive) {
    const rel = V.sub(stt.pos, podPos), d = V.len(rel);
    if (d <= maxR && V.angle(rel, P.f) <= maxGimbal && hasLOS(podPos, stt.pos)) return stt;
  }
  const R = P.radar;
  if (R && R.tgt && R.tracks[R.tgt] && R.tracks[R.tgt].e && R.tracks[R.tgt].e.alive) {
    const e = R.tracks[R.tgt].e;
    const rel = V.sub(e.pos, podPos), d = V.len(rel);
    if (d <= maxR && V.angle(rel, P.f) <= maxGimbal && hasLOS(podPos, e.pos)) return e;
  }

  // 2) 전방 짐벌(±45°) 내 모든 적 공중/지상/보스 표적 중 기수 중심에 가장 가까운 표적 자동 포착
  const pool = [
    ...(W.escorts || []),
    ...(W.bombers || []),
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
  ];
  let best = null, bestScore = Infinity;
  for (const e of pool) {
    if (!e || !e.alive || e.friendly || e.side === 0) continue;
    const rel = V.sub(e.pos, podPos), d = V.len(rel);
    if (d > maxR || d < 30) continue;
    const angNose = V.angle(rel, P.f);
    if (angNose > maxGimbal) continue;
    if (!hasLOS(podPos, [e.pos[0], e.pos[1] + 4, e.pos[2]])) continue;
    const angAim = V.angle(rel, refDir);
    const isAirBonus = (e.kind === 'escort' || e.kind === 'bomber') ? 0 : 2500;
    const score = angAim * 20000 + d * 0.35 + isAirBonus;
    if (score < bestScore) { best = e; bestScore = score; }
  }
  return best;
}

function startPlayerAdfxTls(W) {
  const P = W.player;
  if (!P || !P.alive || !(P.hasTls || (P.ac && P.ac.hasTls))) return;
  const TSPEC = ADFX_TLS_SPEC;
  if (!P.tls) P.tls = { state: 'IDLE', timer: 0, cd: 0, aimDir: P.f.slice(), lockTgt: null };
  if (P.tls.cd > 0) {
    msg(W, `${TSPEC.name} 냉각·재충전 중 (${P.tls.cd.toFixed(1)}s 남음)`, 1.5);
    return;
  }
  if (P.tls.state !== 'IDLE') {
    msg(W, `${TSPEC.name} 작동 중입니다`, 1.2);
    return;
  }
  const podPos = V.add(P.pos, V.add(V.mul(P.u, 1.35), V.mul(P.f, 1.5)));
  const tgt = findPlayerTlsTarget(W, P);
  P.tls.state = 'CHARGE';
  P.tls.timer = TSPEC.chargeT;
  P.tls.lockTgt = tgt;
  P.tls.aimDir = tgt ? V.norm(V.sub(tgt.pos, podPos)) : P.f.slice();
  const lockMsg = tgt ? `[AUTO-TRACK: ${tgt.callsign || tgt.name || tgt.code || 'TGT'}]` : '[BORESIGHT]';
  call(W, `ZOI-TLS CHARGING ${lockMsg}`, '#ff2255');
  msg(W, `${TSPEC.name} 차징 개시 ${lockMsg} — 전방 ±${TSPEC.gimbalDeg || 45}° 내 표적에 레이저 포드가 자동 유도 고정됩니다!`, 2.5);
}

function stepAdfxTls(W, u, dt) {
  if (!u || !u.alive) return;
  const hasTls = u.kind === 'player' ? !!(u.hasTls || (u.ac && u.ac.hasTls)) : !!(u.isAdfx02 && u.adfxPhase === 1);
  if (!hasTls) {
    if (u.tls && u.tls.state !== 'IDLE') { u.tls.state = 'IDLE'; u.tls.timer = 0; }
    return;
  }
  const TSPEC = ADFX_TLS_SPEC;
  if (!u.tls) u.tls = { state: 'IDLE', timer: 0, cd: 0, aimDir: u.f.slice(), sweepSeed: 0, lockTgt: null };
  const tls = u.tls;
  if (tls.cd > 0) tls.cd = Math.max(0, tls.cd - dt);

  const podPos = V.add(u.pos, V.add(V.mul(u.u, 1.35), V.mul(u.f, 1.5)));

  // 플레이어 ZOI-TLS 자동 표적 획득 및 기수 유도 보정(Nose-Pull Assist + Gimbal Auto-Tracking)
  if (u.kind === 'player') {
    const maxGimbal = (TSPEC.gimbalDeg || 45) * D2R;
    // 현재 물고 있는 표적이 죽었거나 짐벌 각도(±45°)/사거리 밖으로 벗어나면 즉시 다음 표적을 자동 재포착!
    if (tls.lockTgt && (!tls.lockTgt.alive || V.dist(tls.lockTgt.pos, podPos) > TSPEC.range || V.angle(V.sub(tls.lockTgt.pos, podPos), u.f) > maxGimbal || !hasLOS(podPos, tls.lockTgt.pos))) {
      tls.lockTgt = null;
    }
    if (!tls.lockTgt) {
      tls.lockTgt = findPlayerTlsTarget(W, u);
    }
    const tgt = tls.lockTgt;
    // 0번 슬롯 선택 중(쿨다운 완료)이거나 차징/발사 중일 때 표적 방향으로 기수를 부드럽게 끌어주는 유도 보정
    if (!u.onGround && tgt && tgt.alive) {
      const activeAim = (u.wsel === 0 && tls.cd <= 0) || tls.state === 'CHARGE' || tls.state === 'FIRE';
      if (activeAim) {
        const toTgt = V.norm(V.sub(tgt.pos, podPos));
        const angErr = V.angle(u.f, toTgt);
        const maxCone = (TSPEC.assistConeDeg || 30) * D2R;
        if (angErr > 1e-4 && angErr <= maxCone) {
          const pullRate = ((tls.state === 'CHARGE' || tls.state === 'FIRE') ? (TSPEC.assistRate || 0.16) * 1.45 : (TSPEC.assistRate || 0.16)) * dt;
          const stepAng = Math.min(angErr, pullRate);
          const axis = V.norm(V.cross(u.f, toTgt));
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
  }

  const sdTls = (typeof SIG_DIFF_SCALE !== 'undefined' && typeof DIFF !== 'undefined' && SIG_DIFF_SCALE[DIFF.key]) ? SIG_DIFF_SCALE[DIFF.key] : { cdMul: 1, powerMul: 1 };
  if (tls.state === 'CHARGE') {
    tls.timer -= dt;
    if (u.kind === 'player') {
      tls.aimDir = (tls.lockTgt && tls.lockTgt.alive) ? V.norm(V.sub(tls.lockTgt.pos, podPos)) : u.f.slice();
    } else if (W.player && W.player.alive) {
      // 보스 TLS 차징: 플레이어 진행 경로 앞쪽(+lead, 동일 고도 평면)에 시작 조준점을 고정하여 수평 빗자루 스위핑 준비
      const P = W.player;
      const pvH = [P.vel[0], 0, P.vel[2]];
      const pathDir = V.len(pvH) > 15 ? V.norm(pvH) : (V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1]);
      const leadDist = clamp(V.len(P.vel) * 2.1, 380, 760);
      tls.sweepPathDir = pathDir;
      tls.sweepAlt = P.pos[1];
      tls.sweepOriginP = P.pos.slice();
      tls.sweepLead = leadDist;
      const startPt = [P.pos[0] + pathDir[0] * leadDist, P.pos[1], P.pos[2] + pathDir[2] * leadDist];
      tls.aimDir = V.norm(V.sub(startPt, podPos));
    }
    if (tls.timer <= 0) {
      tls.state = 'FIRE';
      tls.timer = TSPEC.fireT;
      if (u.kind === 'player') {
        call(W, tls.lockTgt ? 'ZOI-TLS AUTO-TRACKING BEAM!' : 'ZOI-TLS FIRING — SWEEP TARGETS!', '#ff2255');
        if (W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;
      }
    }
  } else if (tls.state === 'FIRE') {
    tls.timer -= dt;
    if (u.kind === 'player') {
      // 플레이어 TLS: 등판 포드 짐벌이 전방 ±45° 내 표적(tls.lockTgt)을 향해 레이저 빔을 100% 정밀 유도 고정!
      // 표적이 격추되면 즉시 시야 내 다음 표적으로 레이저 빔이 자동으로 옮겨 붙음!
      if (tls.lockTgt && tls.lockTgt.alive) {
        tls.aimDir = V.norm(V.sub(tls.lockTgt.pos, podPos));
      } else {
        tls.aimDir = u.f.slice();
      }
    } else if (W.player && W.player.alive) {
      // 보스(Phase 1) TLS 시그니처 스위핑: 플레이어 진행 경로 앞쪽(+lead)에서 뒤쪽(-lead)으로 수평 빗자루처럼 쓸어 내림!
      // 수평 회피는 빔 스위핑 평면 안에 걸리고, 수직 급강하/급상승을 구사하면 스위핑 평면(sweepAlt) 바깥으로 안전하게 이탈 가능!
      const P = W.player;
      const elapsed = TSPEC.fireT - tls.timer;
      const frac = clamp(elapsed / Math.max(0.1, TSPEC.fireT), 0, 1);
      const pathDir = tls.sweepPathDir || V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
      const sideH = [pathDir[2], 0, -pathDir[0]];
      const leadSpan = tls.sweepLead || 540;
      const curLead = leadSpan * (1.05 - 2.1 * frac); // +1.05*lead(전방) -> -1.05*lead(후방) 확정적 스위핑
      const horizWob = Math.sin(frac * Math.PI * 2.5 + (tls.sweepSeed || 0)) * 55;
      // 수직 고도 추종은 의도적으로 느리게 제한하여 수직 급강하/급상승 파훼가 확실히 성립하도록 설계
      const maxVertTrack = 28 * clamp(sdTls.powerMul, 0.8, 1.15) * dt;
      if (tls.sweepAlt == null) tls.sweepAlt = P.pos[1];
      tls.sweepAlt += clamp(P.pos[1] - tls.sweepAlt, -maxVertTrack, maxVertTrack);
      const sweepPt = [
        P.pos[0] + pathDir[0] * curLead + sideH[0] * horizWob,
        tls.sweepAlt,
        P.pos[2] + pathDir[2] * curLead + sideH[2] * horizWob,
      ];
      const wantDir = V.norm(V.sub(sweepPt, podPos));
      const maxStep = (TSPEC.bossTrackRateDeg || 28) * clamp(sdTls.powerMul, 0.82, 1.28) * D2R * dt;
      const ang = V.angle(tls.aimDir, wantDir);
      tls.aimDir = ang <= maxStep ? wantDir : rotV(tls.aimDir, V.norm(V.cross(tls.aimDir, wantDir)), maxStep);
    }

    // 레이저 빔 충돌 판정
    const pool = u.kind === 'player'
      ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
      : [W.player];
    const dps = u.kind === 'player' ? TSPEC.dpsPlayer : TSPEC.dpsBoss;

    for (const A of pool) {
      if (!A || !A.alive) continue;
      const toA = V.sub(A.pos, podPos);
      const projL = V.dot(toA, tls.aimDir);
      if (projL < 0 || projL > TSPEC.range) continue;
      const closest = V.madd(podPos, tls.aimDir, projL);
      const perpD = V.dist(A.pos, closest);
      if (perpD <= TSPEC.beamR + (A.radius || 6)) {
        const dmg = dps * dt;
        if (u.kind === 'player') {
          recordPlayerDmg(A, 'gun', dmg);
          W.gunHitT = W.t;
          if (!tls._countedHit && W.stats && W.stats.hits) { tls._countedHit = true; W.stats.hits.aam++; }
        } else if (A.kind === 'player') {
          W.lastHitMeta = {
            kind: 'TLS', wpnName: 'ADFX-02 ZOI-TLS 전술 레이저', seek: 'LASER',
            ownerId: u.id, ownerName: u.callsign || 'ADFX-02',
            ownerPos: u.pos.slice(), ownerVel: u.vel.slice(),
            mslPos: podPos.slice(), mslVel: V.mul(tls.aimDir, 3000),
          };
        }
        hurt(W, A, dmg, `${TSPEC.name} (연속 레이저 조사)`, u.kind === 'player' ? { by: 'player', type: 'gun' } : null, podPos, tls.aimDir);
      }
    }

    if (tls.timer <= 0) {
      tls.state = 'IDLE';
      tls.cd = u.kind === 'player' ? TSPEC.cooldown : (TSPEC.cooldown * sdTls.cdMul);
      tls._countedHit = false;
    }
  }
}

// ---------- MPBM (다목적 폭발 미사일: 보스는 무유도 로켓 + 거대 근접신관 화염폭풍, 플레이어는 정밀 유도 + 거대 화염폭풍) ----------
function launchMpbm(W, owner, tgtEntity, tgtPoint, isUnguidedRocket) {
  if (owner && owner.side === 1 && isTestCeasefire(W)) return null;
  const MSPEC = MPBM_SPEC;
  const side = (owner.side9 = -(owner.side9 || 1));
  const pos = V.madd(V.madd(owner.pos, owner.r, side * 3.2), owner.u, -0.9);
  let initDir = owner.f.slice();
  if (isUnguidedRocket && tgtPoint) {
    initDir = V.norm(V.sub(tgtPoint, pos));
  }
  const m = {
    id: ++_id,
    type: 'mpbm',
    name: MSPEC.name,
    owner,
    side: owner.side,
    unguided: !!isUnguidedRocket, // 보스(ADFX-02 Phase 2)는 유도 없이 로켓으로 직진 비행!
    tgt: isUnguidedRocket ? null : (tgtEntity || null),
    targetPt: tgtPoint ? tgtPoint.slice() : (tgtEntity ? tgtEntity.pos.slice() : V.madd(pos, initDir, 8000)),
    pos,
    vel: V.madd(owner.vel, initDir, 55),
    t: 0,
    alive: true,
    trail: [pos.slice()],
  };
  if (!W.mpbms) W.mpbms = [];
  W.mpbms.push(m);
  if (owner.kind === 'player') {
    W.stats.launched++;
    if (W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;
  }
  return m;
}

function findPlayerMpbmTarget(W, P) {
  if (!W || !P || !P.alive) return null;
  const R = P.radar;
  if (R && R.tgt && R.tracks[R.tgt] && R.tracks[R.tgt].e && R.tracks[R.tgt].e.alive) {
    return R.tracks[R.tgt].e;
  }
  const dir = P.seekDir || P.f;
  let best = null, bestScore = Infinity;
  const pool = [
    ...(W.escorts || []),
    ...(W.bombers || []),
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
  ];
  for (const e of pool) {
    if (!e || !e.alive || e.friendly) continue;
    const rel = V.sub(e.pos, P.pos), d = V.len(rel);
    if (d > MPBM_SPEC.range) continue;
    const ang = V.angle(rel, dir);
    if (ang > 55 * D2R) continue;
    const score = ang * 18000 + d * 0.4;
    if (score < bestScore) { best = e; bestScore = score; }
  }
  return best;
}

function getTgpTargetPool(W, P) {
  if (!W) return [];
  return [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
    ...(W.bombers || []),
    ...(W.escorts || []),
  ];
}

function fireMpbm(W) {
  const P = W.player;
  if (!P || !P.alive || !P.hasMpbm) return;
  if ((P.st.mpbm || 0) <= 0) {
    const rem = P.mpbmRegenT > 0 ? ` (${P.mpbmRegenT.toFixed(1)}s 후 재장전)` : '';
    msg(W, `${MPBM_SPEC.name} 재장전 중입니다${rem}`, 1.5);
    return;
  }
  // 플레이어 MPBM은 유도됨: (1) 레이더 선택 표적, (2) 전방 시야 내 가장 가까운 공중/지상/보스 표적, (3) 맵 핑 좌표 순으로 획득
  let tgtE = findPlayerMpbmTarget(W, P), tgtPt = null;
  if (tgtE && isIepwsRearBlocked(P.pos, tgtE)) {
    call(W, 'REAR LOCK BLOCKED BY IEPWS!', '#55d8ff');
    msg(W, 'MPBM 유도 불가: 적 ADFX-02의 후방 IEPWS 방어막이 락온을 차단 중입니다! 정면(헤드온) 각도에서 발사하십시오!', 2.8);
    return;
  }
  if (!tgtE && P.kh29Pt) {
    tgtPt = P.kh29Pt.slice();
  }
  if (!tgtE && !tgtPt) {
    tgtPt = agmPoint(P.pos, P.seekDir || P.f, 18000) || V.madd(P.pos, P.seekDir || P.f, 7500);
  }

  P.st.mpbm--;
  if (P.st.mpbm <= 0 && P.mpbmRegenT < 0) P.mpbmRegenT = MPBM_SPEC.reloadT;
  launchMpbm(W, P, tgtE, tgtPt, false); // 플레이어는 정밀 유도(isUnguidedRocket = false)!
  call(W, 'MPBM HYPERSTHENE AWAY!', '#ff9a3c');
  msg(W, `${MPBM_SPEC.name} 발사! (표적 근접 시 반경 ${MPBM_SPEC.blastRadius}m 대형 화염폭풍 구름 폭발)`, 3.0);
}

function triggerMpbmExplosion(W, m, detPos) {
  if (!m.alive) return;
  m.alive = false;
  const MSPEC = MPBM_SPEC;
  const isPlayer = m.owner && m.owner.kind === 'player';
  const blastR = MSPEC.blastRadius;
  const directDmg = isPlayer ? MSPEC.directDmgPlayer : MSPEC.directDmgBoss;
  const dps = isPlayer ? MSPEC.splashDpsPlayer : MSPEC.splashDpsBoss;

  W.fx.push({ type: 'boom', pos: detPos.slice(), t: 0, big: true });
  if (typeof spawnStonehengeShockwave === 'function') {
    spawnStonehengeShockwave(W, detPos, blastR * 1.15, 1.4, 'rgba(255, 130, 45, 0.90)');
  }
  if (!W.mpbmBlasts) W.mpbmBlasts = [];
  W.mpbmBlasts.push({
    id: ++_id,
    owner: m.owner,
    side: m.side,
    pos: detPos.slice(),
    maxR: blastR,
    t: 0,
    dur: MSPEC.blastDur,
    dps,
  });

  const pool = isPlayer
    ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
    : [W.player];

  let hitAny = false;
  for (const A of pool) {
    if (!A || !A.alive) continue;
    const d = V.dist(A.pos, detPos);
    if (d <= blastR + (A.radius || 6)) {
      const k = clamp(d / blastR, 0, 1);
      const dmg = directDmg * (1 - 0.55 * k);
      if (isPlayer) {
        recordPlayerDmg(A, 'aim120', dmg);
        hitAny = true;
      } else if (A.kind === 'player') {
        W.lastHitMeta = {
          kind: 'MPBM', wpnName: 'ADFX-02 MPBM 산탄 화염폭풍', seek: 'ROCKET_PROX',
          ownerId: m.owner ? m.owner.id : null, ownerName: (m.owner && m.owner.callsign) || 'ADFX-02',
          ownerPos: (m.owner && m.owner.pos) ? m.owner.pos.slice() : detPos.slice(),
          ownerVel: (m.owner && m.owner.vel) ? m.owner.vel.slice() : [0, 0, 0],
          mslPos: detPos.slice(), mslVel: m.vel.slice(),
        };
        A.w[0] += rsym(1.4); A.w[2] += rsym(2.2);
        call(W, `MPBM BLAST HIT! (-${Math.round(dmg)}HP — ESCAPE FIREBALL!)`, '#ff4a22');
      }
      hurt(W, A, dmg, `${MSPEC.name} (광역 화염폭풍)`, isPlayer ? { by: 'player', type: 'aim120' } : null, detPos, m.vel);
    }
  }
  if (isPlayer && hitAny) {
    if (W.stats && W.stats.hits) W.stats.hits.aam++;
    W.hitSeq++; W.hitInfo = { t: W.t, kill: false };
  }
}

function stepMpbmMissile(W, m, dt) {
  const MSPEC = MPBM_SPEC;
  m.t += dt;
  const p0 = m.pos.slice();
  let spd = V.len(m.vel) || 1;
  let dir = V.mul(m.vel, 1 / spd);
  spd = Math.min(MSPEC.speed, spd + MSPEC.accel * dt);

  // 플레이어가 발사한 MPBM(!m.unguided)은 표적을 정밀 유도 추적하며, 보스가 발사한 MPBM(m.unguided)은 유도 없이 로켓 직진!
  if (!m.unguided) {
    if (m.tgt && m.tgt.alive) {
      if (isIepwsRearBlocked(m.pos, m.tgt)) {
        m.tgt = null;
      } else {
        m.targetPt = V.madd(m.tgt.pos, m.tgt.vel || ZERO, clamp(V.dist(m.tgt.pos, m.pos) / Math.max(spd, 300), 0, 1.2) * 0.65);
      }
    }
    if (m.targetPt) {
      const wantDir = V.norm(V.sub(m.targetPt, m.pos));
      const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
      const maxTurn = MSPEC.turn * D2R * dt;
      dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    }
  }

  m.vel = V.mul(dir, spd);
  m.pos = V.madd(m.pos, m.vel, dt);
  if (((m.t * 20) | 0) !== (((m.t - dt) * 20) | 0)) {
    m.trail.push(m.pos.slice());
    if (m.trail.length > 48) m.trail.shift();
  }

  // 근접신관(Proximity Fuze) 판정: 표적 반경 proxFuzeR(95m) 이내 통과 또는 지정 거리 도달 시 대폭발!
  const isPlayer = m.owner && m.owner.kind === 'player';
  const pool = isPlayer
    ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
    : [W.player];

  for (const A of pool) {
    if (!A || !A.alive) continue;
    const d0 = V.sub(V.madd(A.pos, A.vel || ZERO, -dt), p0);
    const sc = segClosest(d0, V.sub(A.vel || ZERO, m.vel), dt);
    if (sc.dist <= MSPEC.proxFuzeR + (A.radius || 6)) {
      triggerMpbmExplosion(W, m, V.madd(p0, m.vel, sc.t));
      return;
    }
  }

  if (m.targetPt) {
    const scPt = segClosest(V.sub(m.targetPt, p0), V.mul(m.vel, -1), dt);
    if (scPt.dist <= (m.unguided ? 85 : 45)) {
      triggerMpbmExplosion(W, m, V.madd(p0, m.vel, scPt.t));
      return;
    }
  }

  const gh = terrainH(m.pos[0], m.pos[2]);
  if (m.pos[1] <= gh + 5 || m.t >= MSPEC.life) {
    triggerMpbmExplosion(W, m, [m.pos[0], Math.max(m.pos[1], gh + 10), m.pos[2]]);
  }
}

function stepMpbmBlasts(W, dt) {
  if (!W.mpbmBlasts || !W.mpbmBlasts.length) return;
  for (const b of W.mpbmBlasts) {
    b.t += dt;
    if (b.t >= b.dur) continue;
    const isPlayer = b.owner && b.owner.kind === 'player';
    const curR = b.maxR * (0.45 + 0.55 * Math.pow(b.t / b.dur, 0.35));
    const pool = isPlayer
      ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
      : [W.player];
    for (const A of pool) {
      if (!A || !A.alive) continue;
      if (V.dist(A.pos, b.pos) <= curR + (A.radius || 6)) {
        const dmg = b.dps * dt;
        if (isPlayer) recordPlayerDmg(A, 'aim120', dmg);
        hurt(W, A, dmg, 'MPBM 잔류 열폭풍 구름', isPlayer ? { by: 'player', type: 'aim120' } : null, b.pos, ZERO);
      }
    }
  }
  W.mpbmBlasts = W.mpbmBlasts.filter((b) => b.t < b.dur);
}

// ---------- 플레이어블 ADFX-02 IEPWS (후방·측면 통합 ECM + DIRCM 방어막, X키 가동) ----------
function toggleIepws(W) {
  const P = W.player;
  if (!P || !P.alive || !P.hasIepws) return;
  const ISPEC = IEPWS_SPEC;
  if (P.iepwsT > 0) {
    msg(W, `IEPWS 방어막이 이미 가동 중입니다 (${P.iepwsT.toFixed(1)}s 남음 — 후방·측면 레이더/IR 미사일 100% 차단)`, 1.5);
    return;
  }
  if (!P.iepwsReady) P.iepwsReady = Array(ISPEC.charges).fill(0);
  const k = P.iepwsReady.findIndex((r) => W.t >= r);
  if (k < 0) {
    msg(W, `IEPWS 재충전 대기 중 (${(Math.min(...P.iepwsReady) - W.t).toFixed(1)}s 남음)`, 1.5);
    return;
  }
  P.iepwsReady[k] = W.t + ISPEC.cooldown;
  P.iepwsT = ISPEC.duration;
  // 가동 즉시 플레이어를 향한 모든 적기 레이더 락온, 지상/함선 SAM 락온, 비행 중인 모든 미사일(ARH/SARH/IR/SAM)의 유도를 완전히 끊는다 (HOJ 불가)
  for (const e of (W.escorts || [])) {
    if (e.alive && e.rad) { e.rad.state = 'NONE'; e.rad.t = 0; e.rad.lost = 99; }
  }
  for (const g of (W.ground || [])) {
    if (!g.alive) continue;
    if (g.kind === 'sam') { g.state = 'IDLE'; g.lockT = 0; g.salvoLeft = 0; }
    else if (g.kind === 'ship') {
      if (g.samTgt === P) { g.state = 'IDLE'; g.lockT = 0; g.samTgt = null; }
      if (g.samBurstTgt === P) { g.samBurstLeft = 0; g.samBurstTgt = null; }
      if (g.essmTgt === P) { g.essmState = 'IDLE'; g.essmLockT = 0; g.essmTgt = null; }
      if (g.essmBurstTgt === P) { g.essmBurstLeft = 0; g.essmBurstTgt = null; }
    }
  }
  for (const m of (W.missiles || [])) {
    if (m.alive && !m.lost && (m.orig === P || m.tgt === P)) { m.lost = true; m.radiating = false; m.hojMode = false; }
  }
  for (const s of (W.sams || [])) {
    if (s.alive && !s.lost && (s.orig === P || s.tgt === P)) { s.lost = true; s.radiating = false; s.hojMode = false; }
  }
  call(W, `IEPWS (ECM+DIRCM) ACTIVE — ${ISPEC.duration}s ALL-LOCK & GUIDANCE BREAK!`, '#55d8ff');
  msg(W, `IEPWS 가동! ${ISPEC.duration}초 동안 적의 모든 락온(레이더·IR·SAM)과 접근 중인 미사일 유도를 완전히 차단합니다! (HOJ 면역)`, 3.8);
}

// ---------- SP6 (Mission 13) 메인 진행 스텝: V2 4분 타이머 및 보스 3페이즈 전환 ----------
function stepMission13(W, dt) {
  const P = W.player, C = MISSION13;
  if (!P || !P.alive || W.cutscene || W.over) return;

  const boss = W.escorts.find((e) => e.alive && e.isAdfx02);
  if (!boss) {
    // 보스 격추 완료! -> V2 공중 자폭 & ADFX-02 Morgan 해금!
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'bossKilled', true);
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    if (typeof unlockAce === 'function' && unlockAce('adfx02')) {
      W.unlocked = 'adfx02';
      call(W, 'SOLO WING PIXY SPLASH — ADFX-02 MORGAN UNLOCKED!', '#ffd24a');
      msg(W, 'ADFX-02 격추 및 V2 데이터링크 차단 성공! 결전 실험기 ADFX-02 Morgan이 플레이어블 기체로 해금되었습니다! — SP6 CLEAR!', 10);
    } else {
      call(W, 'SOLO WING PIXY SPLASH — V2 NEUTRALIZED! SP6 CLEAR!', '#7dff8a');
      msg(W, 'ADFX-02 격추 및 V2 데이터링크 차단 완료! — SP6 CLEAR!', 10);
    }
    return;
  }

  // 1) 전략탄도미사일 V2 진입 제한시간 4분(240초) 카운트다운
  if (W.v2Timer != null) {
    const prevT = W.v2Timer;
    W.v2Timer = Math.max(0, W.v2Timer - dt);
    if (prevT > 180 && W.v2Timer <= 180) {
      call(W, 'V2 RE-ENTRY: T-03:00', '#ffd24a');
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'v2_180', false);
    } else if (prevT > 120 && W.v2Timer <= 120) {
      call(W, 'V2 RE-ENTRY: T-02:00', '#ff9a3c');
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'v2_120', false);
    } else if (prevT > 60 && W.v2Timer <= 60) {
      call(W, 'WARNING — V2 RE-ENTRY: T-01:00!', '#ff3a3a');
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'v2_60', true);
    } else if (prevT > 30 && W.v2Timer <= 30) {
      call(W, 'CRITICAL — V2 DETONATION IN 30s!', '#ff2222');
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'v2_30', true);
    } else if (W.v2Timer <= 0) {
      W.flash = 1.6;
      W.over = 'FAIL';
      W.deathCause = '시간 초과 (4분 경과): 전략탄도미사일 V2 대기권 재진입 및 다탄두 핵 기폭';
      call(W, 'V2 DETONATED — MISSION FAILED', '#ff2222');
      msg(W, W.deathCause, 12);
      return;
    }
  }

  // 2) 보스 체력에 따른 3페이즈 무장 전환 (Phase 1: TLS -> Phase 2: MPBM -> Phase 3: IEPWS + 강제 헤드온)
  const hpFrac = boss.hp / (boss.hpMax || C.bossHp);
  if (boss.adfxPhase === 1 && hpFrac <= C.phase2HpFrac) {
    boss.adfxPhase = 2;
    if (boss.tls) { boss.tls.state = 'IDLE'; boss.tls.timer = 0; }
    boss.mpbmCd = 0.8;
    if (typeof spawnStonehengeShockwave === 'function') {
      spawnStonehengeShockwave(W, boss.pos, 260, 1.2, 'rgba(255, 145, 50, 0.90)');
    }
    call(W, 'PHASE 2 // MPBM UNGUIDED ROCKET BURST!', '#ff9a3c');
    msg(W, 'ADFX-02 2페이즈 돌입 [MPBM 개방]! 보스가 무유도 고속 로켓 산탄(반경 340m 근접신관 화염폭풍)을 발사합니다!', 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'phase2_mpbm', true);
  } else if (boss.adfxPhase < 3 && hpFrac <= C.phase3HpFrac) {
    boss.adfxPhase = 3;
    if (boss.tls) { boss.tls.state = 'IDLE'; boss.tls.timer = 0; }
    boss.joustState = 'PASS_COAST';
    boss.joustTimer = 0;
    if (typeof spawnStonehengeShockwave === 'function') {
      spawnStonehengeShockwave(W, boss.pos, 320, 1.4, 'rgba(85, 216, 255, 0.95)');
    }
    call(W, 'PHASE 3 // IEPWS REAR LOCK SEALED — HEAD-ON ONLY!', '#55d8ff');
    msg(W, 'ADFX-02 3페이즈 돌입 [IEPWS 방어막 전개]! 후방·측면 레이더 및 IR 락온이 모두 봉인됩니다! 정면(헤드온) 교차 순간에만 공격이 통합니다!', 7);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'phase3_ecm', true);
  }
}


function calcEntityCloudDensity(W, pos) {
  if (!W || !W.env || !pos) return 0;
  const env = W.env;
  const wt = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[env.weather]) || { cloudAltRange: [2000, 3200], cloudCover: 0.1 };
  let densVal = 0;
  // 미션 6 협곡 상부 다우운(CANYON_OVERCAST): 협곡 상단(고도 700m ~ 1320m) 전체에 두꺼운 구름층이 깔려 있음
  if (env.weather === 'CANYON_OVERCAST') {
    const y = pos[1];
    if (y >= 680 && y <= 1360) {
      const mid = 960, half = 320;
      densVal = Math.max(densVal, clamp(1 - Math.abs(y - mid) / half, 0.25, 0.95));
    }
  }
  if (env.clouds && env.clouds.length) {
    for (let i = 0; i < env.clouds.length; i++) {
      const c = env.clouds[i];
      const dy = Math.abs(pos[1] - c.y);
      if (dy > c.thick) continue;
      const dx = pos[0] - c.x, dz = pos[2] - c.z;
      const dh = Math.hypot(dx, dz);
      if (dh < c.r) {
        const k = (1 - dh / c.r) * (1 - dy / c.thick);
        if (k > densVal) densVal = k;
      }
    }
  }
  return clamp(densVal, 0, 1);
}

function stepEnvironment(W, dt) {
  if (!W.env && typeof initMissionEnvironment === 'function') initMissionEnvironment(W);
  const env = W.env;
  if (!env) return;

  // 1) 실시간 가속 시각 진행 (미션 5, 미션 6.5, SP 미션 등)
  if (env.dynamicTime && env.timeScale > 0 && !W.over) {
    const dMin = dt * env.timeScale;
    env.clockMin = (env.clockMin + dMin) % 1440;
    env.accumMin = (env.accumMin || 0) + dMin;

    // 미션 5: 매 30분(인게임 시간) 경과마다 40% 확률로 기상이 흐림 -> 악천후로 악화
    if (env.degradeIntervalMin > 0 && env.accumMin >= env.nextDegradeMin) {
      env.nextDegradeMin += env.degradeIntervalMin;
      if (env.weather !== 'STORM' && rnd() < (env.degradeProb || 0.40)) {
        const prevW = env.weather;
        env.weather = (prevW === 'CLEAR' || prevW === 'SCATTERED') ? 'CLOUDY' : 'STORM';
        env.clouds = typeof generateCloudCells === 'function' ? generateCloudCells(W.mission, env.weather) : env.clouds;
        const wObj = WEATHER_TYPES[env.weather] || WEATHER_TYPES.CLOUDY;
        call(W, `WEATHER DETERIORATING — ${wObj.short}`, env.weather === 'STORM' ? '#ff6a5a' : '#ffd24a');
        msg(W, `[기상 악화] 전선 기상이 [${wObj.name}] 상태로 악화되었습니다! (${formatClockHHMM(env.clockMin)})`, 4.5);
      }
    }
  }

  // 2) 플레이어 구름 진입 농도 및 악천후 번개·난기류 업데이트
  const P = W.player;
  const wt = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[env.weather]) || WEATHER_TYPES.CLEAR;
  if (P && P.alive) {
    const targetCloud = calcEntityCloudDensity(W, P.pos);
    env.inCloud = (env.inCloud || 0) + (targetCloud - (env.inCloud || 0)) * Math.min(1, dt * 4.5);

    // 악천후(STORM) 및 구름 내부 비행 시 미세 난기류(Turbulence) 적용
    const turbAmp = (wt.gustAmp || 0) + (env.inCloud || 0) * 0.10;
    if (!P.onGround && turbAmp > 0.01) {
      const t = W.t;
      P.w[0] += Math.sin(t * 6.3 + 1.1) * turbAmp * 0.28 * dt;
      P.w[1] += Math.cos(t * 4.7 + 2.3) * turbAmp * 0.22 * dt;
      P.w[2] += Math.sin(t * 8.1 + 0.5) * turbAmp * 0.55 * dt;
    }
  } else {
    env.inCloud = 0;
  }

  // 3) 악천후(STORM) 번개 섬광 타이머
  if (wt.lightning) {
    env.lightningFlash = Math.max(0, (env.lightningFlash || 0) - dt * 2.8);
    env.lightningCd = (env.lightningCd || 4) - dt;
    if (env.lightningCd <= 0) {
      env.lightningCd = 4.5 + rnd() * 8.5;
      env.lightningFlash = 0.75 + rnd() * 0.25;
    }
  } else {
    env.lightningFlash = 0;
  }
}
