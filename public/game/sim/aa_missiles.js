// Extracted from sim/weapons.js — AAM DLZ/IR/Launch/Fire, Missile Guidance/Physics, Gun & Decoys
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
    noRange = (R.sensor === 'IRST' || tr.noRange) && !P.ac.eotsRange && !(typeof lrfRanging === 'function' && lrfRanging(P, tgt));
  } else if (R && R.tgt != null && W.link && W.link[R.tgt] && W.link[R.tgt].e.alive) {
    const l = W.link[R.tgt];
    tgt = l.e;
    trPos = V.madd(l.pos, l.vel, W.t - l.t);
    trVel = l.vel;
  } else if (R && R.tgt != null && typeof passiveSolution === 'function' && passiveSolution(P, R.tgt)) {
    const s = passiveSolution(P, R.tgt);
    tgt = s.e; trPos = passiveEstPos(s); trVel = s.e.vel;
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
  const nezFrac = w.nezFrac != null ? w.nezFrac : ((w.seek === 'IR' && !w.irFrontRange) ? 0.52 : (w.seek === 'ARH' ? 0.45 : 0.42));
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

function getPlayerActiveAamTimers(W, P) {
  if (!P || !P.alive) return [];
  const list = [];
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.lost || m.hpmAttached || m.owner !== P || !m.orig || !m.orig.alive || !m.w) continue;
    const d = V.dist(m.pos, m.orig.pos);
    const closing = Math.max(130, -rangeRate(m.pos, m.vel, m.orig.pos, m.orig.vel || ZERO));
    const tti = clamp(d / closing, 0.5, 99);
    const seek = m.w.seek;
    const isArh = seek === 'ARH';
    const pitDist = m.w.pit || 7000;
    const isPit = !!(isArh && (m.pit || d <= pitDist));
    const actSec = (isArh && !isPit) ? clamp((d - pitDist) / closing, 0.5, 99) : 0;
    const manualSarh = !!((m.w.manualTerminalStt || m.w.insCoastSarh) && !m.illum);
    const sttNow = manualSarh && tti <= 6.5;
    list.push({
      name: (m.w.name || m.type || 'MSL').replace('AIM-120', '120').replace('AIM-7', '7').replace('AIM-9', '9'),
      seek, d, tti, isArh, isPit, actSec, manualSarh, sttNow,
      reacq: !!m.reacq,
      ramState: m.ramState || null,
    });
  }
  list.sort((a, b) => a.tti - b.tti);
  return list.slice(0, 2);
}

function resolveIrWpnKey(u) {
  if (!u) return 'aim9';
  if (u.slot1 && WPN[u.slot1]) return u.slot1;
  const an = u.ac && u.ac.ammoNames && u.ac.ammoNames.aim9;
  if (an === 'AIM-9B') return 'aim9b';
  if (an === 'R-3S') return 'r3s';
  if (an === 'R-60M') return 'r60m';
  if (an === 'R-73') return 'r73';
  if (an === 'R-74' || an === 'R-74M') return 'r74';
  if (an === 'Magic 2') return 'magic2';
  if (an === 'Magic 1') return 'magic1';
  if (an === 'AIM-9D') return 'aim9d';
  if (an === 'PL-5E II') return 'pl5e';
  if (an === 'PL-10') return 'pl10';
  if (an === 'AIM-9M') return 'aim9m';
  if (an === 'IRIS-T') return 'iris_t';
  if (an === 'MICA IR') return 'mica_ir';
  if (an === 'AIM-92 Stinger') return 'stinger';
  if (an === '9K338 Igla-S') return 'igla_s';
  if (an === 'TY-90') return 'ty90';
  return 'aim9';
}

function activeIrWpnKey(u) {
  if (!u) return null;
  if (u.wsel === 1) return resolveIrWpnKey(u);
  if (u.wsel === 2 && u.slot2 && WPN[u.slot2] && WPN[u.slot2].seek === 'IR') return u.slot2;
  // FA-36 0번 HPAA: 1번 IR 미사일과 같은 시커 락온 흐름(P.irTgt / irLockOK)을 HPAA 제원으로 사용
  if (u.wsel === 0 && u.ac && u.ac.fa36Specials && WPN.hpaa && typeof isSlotWeaponActive === 'function' && isSlotWeaponActive(u, 0, 'HPAA')) return 'hpaa';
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
  // 1~2세대 후방 전용 구형 IR(AIM-9B / R-3S): 적기 후방(배기구 노출, aspect >= 0.62)에서만 락온 가능!
  if (w && w.rearAspectOnly && aspect < 0.62) return 0;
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

function isIepwsActiveOn(u) {
  return !!(u && u.alive && ((u.isAdfx02 && u.adfxPhase === 3) || (u.hasIepws && u.iepwsT > 0)));
}

function isIepwsRearBlocked(shooterPos, target) {
  if (!isIepwsActiveOn(target)) return false;
  // 특전 기체(플레이어 ADFX-02 등 hasIepws 가동 시)는 예외적으로 전방위(360°) 모든 락온 자체와 미사일/SAM 유도를 즉시 끊는다 (HOJ 전환 없음!)
  if (target.hasIepws && target.iepwsT > 0) return true;
  // 보스 ADFX-02 Phase 3는 락온 자체는 막지 않는다. 후방·측면에서 날아드는 미사일은 isIepwsRearDeflect / iepwsDeflectAim으로 기체 옆으로 흘려보낸다.
  return false;
}
// 보스 ADFX-02 Phase 3: 기수 정면 ±frontCone 바깥(측면·후방)에서 접근하는 미사일은 유도가 어긋나 기체 옆으로 빗나간다
function isIepwsRearDeflect(fromPos, target) {
  if (!target || !target.alive || !target.isAdfx02 || target.adfxPhase !== 3) return false;
  const toShooter = V.sub(fromPos, target.pos);
  if (V.len(toShooter) < 1e-3) return false;
  const frontCone = ((typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.frontConeDeg) || 32) * D2R;
  return V.angle(toShooter, target.f) > frontCone;
}
// 조준점(aim)을 표적 옆으로 점점 밀어낸다: 6km부터 시작해 1.8km에서 최대 횡오프셋, 마지막엔 유도를 끊고 빗나가게 둔다.
function iepwsDeflectAim(W, m, aim, T) {
  const SP = (typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC) || {};
  const startR = SP.deflectStartR || 6000, fullR = SP.deflectFullR || 1800;
  const off = SP.deflectOffset || 520, loseR = SP.deflectLoseR || 650;
  if (V.dist(aim, T.pos) > 3500) return aim; // 기만체 등 다른 대상을 추적 중이면 영향 없음
  const d = V.dist(m.pos, T.pos);
  if (!m._iepwsSide) {
    // 보스 기수축 기준 좌/우 횡벡터 중 미사일이 이미 가까운 쪽으로 흘려보낸다
    let lat = V.cross(T.f, [0, 1, 0]);
    if (V.len(lat) < 1e-3) lat = (T.r && V.len(T.r) > 0.5) ? T.r.slice() : [1, 0, 0];
    lat = V.norm(lat);
    m._iepwsSide = V.mul(lat, V.dot(V.sub(m.pos, T.pos), lat) >= 0 ? 1 : -1);
  }
  const k = clamp((startR - d) / Math.max(1, startR - fullR), 0, 1);
  if (k > 0 && !m._iepwsDeflMsg) {
    m._iepwsDeflMsg = true;
    if (m.owner && m.owner.kind === 'player') {
      call(W, 'ECM POD DEFLECTED MISSILE — HEAD-ON ONLY!', '#55d8ff');
      msg(W, `${wpnDisplayName(m.owner, m.type)} 유도가 ADFX-02의 ECM 포드에 흐트러져 기체 옆으로 빗나갑니다! 정면(헤드온)에서 공격하십시오!`, 3.0);
    } else if (m.orig && m.orig.kind === 'player') {
      call(W, 'IEPWS DEFLECTED MISSILE!', '#7dff8a');
    }
  }
  if (k >= 1 && d < loseR) m.lost = true; // 옆으로 비껴 나간 뒤에는 유도 종료(탄도 비행)
  return V.madd(aim, m._iepwsSide, off * k);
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

function isTargetHeliEntity(e) {
  if (!e) return false;
  if (e.isHeli || (e.ac && e.ac.isHeli)) return true;
  const k = String((e.ac && e.ac.key) || e.acKey || e.model || e.code || '').toLowerCase();
  return k === 'ah64e' || k === 'ka52' || k === 'z10me' || k === 'uh60m' || k === 'mi8amtsh' || k === 'z20' || k === 'ch53k';
}

function isHeliIrImmuneToWeapon(e, wpnKey, wSpec) {
  if (!isTargetHeliEntity(e)) return false;
  const k = String(wpnKey || '').toLowerCase();
  const w = wSpec || (typeof WPN !== 'undefined' ? WPN[k] : null);
  if (!w || w.seek !== 'IR') return false;
  // 헬리콥터 적외선 유도 조건부 면역: 영상적외선(IIR: AIM-9X, IRIS-T, AAM-5, PL-10, MICA-IR 등) 및 대헬기 전용 TY-90만 락온 가능
  if (k === 'ty90' || w.heliLock) return false;
  const isIir = !w.noIir && !!(w.irccm && w.irccm.type === 'IIR');
  return !isIir;
}

function irLockOK(sh, e, dir, coneDeg, W_opt, wpnKeyOpt) {
  if (isIepwsRearBlocked(sh.pos, e)) return false;
  const W_ref = W_opt || (typeof window !== 'undefined' && window.W) || null;
  const wKey = wpnKeyOpt || activeIrWpnKey(sh) || resolveIrWpnKey(sh);
  const wSpec = WPN[wKey] || WPN.aim9;
  if (isHeliIrImmuneToWeapon(e, wKey, wSpec)) return false;
  const rel = V.sub(e.pos, sh.pos), d = V.len(rel);
  const cd = coneDeg == null ? IR_CONE_DEG : coneDeg;
  if (V.angle(rel, dir || sh.f) >= cd * D2R || d >= irRange(sh, e, wKey) || !hasLOS(sh.pos, e.pos)) return false;
  // 광학 위장: IR 시커는 육안 규칙(8km 초과 은신)을 따른다
  if (e.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(sh.pos, e).eye) return false;
  if (W_ref && isPreFlared(W_ref, sh, e, dir || sh.f, wSpec)) return false;
  return true;
}

function wpnDisplayName(owner, type) {
  const an = owner && owner.ac && owner.ac.ammoNames, ov = an && (an[type] || (type === 'aim120d' && an.aim120 ? an.aim120 + ' 개량형' : null));
  return ov || (WPN[type] ? WPN[type].name : type);
}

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
  const mSide = (owner && owner.side != null) ? owner.side : (owner && owner.kind === 'player' ? 0 : 1);
  if (owner && owner.side === 1 && !owner.isRemotePlayer && isTestCeasefire(W)) {
    return { id: ++_id, side: mSide, type, w: WPN[type], owner, tgt, orig: tgt, pos: owner.pos.slice(), vel: owner.vel.slice(), t: 0, alive: false, pit: false, lost: true, trail: [] };
  }
  const w = WPN[type], side = (owner.side9 = -(owner.side9 || 1));
  const aamCat = (w && w.seek === 'IR' && type !== 'r27et') ? 'ir' : (type === 'aim7' || type === 'aim7p' || type === 'r37' || type === 'meteor' || type === 'r27er' || type === 'aim174' || type === 'r3r' || type === 'aim9c' || type === 'r530' || type === 'super530d' || type === 'pl11') ? 'bvr' : 'arh';
  let rel = null;
  if (owner.kind === 'player' && w && (w.slot0Special || owner._slot0LaunchStation)) {
    // 0번 특수 격납부 고정 무장(FA-36 HPAA · EA-36 4AAM): 일반 파일런 재고를 소모하지 않고 특수 격납부/전용 무장창에서 사출
    rel = { arm: side * 0.05, zone: 'internal', unitLb: w.lb || 0, stationId: owner._slot0LaunchStation || 'SP-FA36' };
  } else if (owner.kind === 'player') {
    rel = consumePylonStore(owner, aamCat, type, side);
  }
  const mnt = (typeof resolveWeaponLaunchMount === 'function')
    ? resolveWeaponLaunchMount(owner, aamCat, type, rel, side)
    : { pos: V.madd(V.madd(owner.pos, owner.r, side * 2.5), owner.u, -0.6), ejectVel: [0, 0, 0], mountType: 'underwing', stationId: null };
  const pos = mnt.pos;
  // 초음속 비행 중 무장 발사 운동에너지 보너스 (요격기 MiG-31BM/K는 2.4배 적용)
  const ke = (owner && owner.ac && typeof calcSupersonicLaunchBonus === 'function')
    ? calcSupersonicLaunchBonus(owner.ac, V.len(owner.vel || ZERO), owner.pos[1])
    : { active: false, bonusVel: 0, rangeMul: 1.0, dragCutT: 0 };
  const initVel = V.add(V.madd(owner.vel, owner.f, 15 + (ke.bonusVel || 0)), mnt.ejectVel || [0, 0, 0]);
  const initDir = V.norm(initVel);
  let initUp = (owner && owner.u) ? V.sub(owner.u, V.mul(initDir, V.dot(owner.u, initDir))) : [0, 1, 0];
  if (V.len(initUp) < 1e-4) initUp = Math.abs(initDir[1]) < 0.9 ? V.sub([0, 1, 0], V.mul(initDir, initDir[1])) : V.sub([1, 0, 0], V.mul(initDir, initDir[0]));
  initUp = V.norm(initUp);
  const m = {
    id: ++_id, side: mSide, type, w, owner, tgt, orig: tgt, pos,
    vel: initVel,
    up: initUp,
    mountType: mnt.mountType, stationId: mnt.stationId || null,
    keBonus: ke.active ? ke : null,
    keDragCutT: ke.dragCutT || 0,
    t: 0, alive: true, pit: false, lost: false,
    illum: !!(w && w.insCoastSarh),
    pulsePhase: (w && w.dualPulse) ? 'P1' : null, pulseT: 0, coastT: 0, propBurnedKg: 0, burning: true, p2Ignited: false,
    ramState: (w && w.ductedRocket) ? 'BOOST' : null,
    ramFuelKg: (w && w.ductedRocket) ? w.ductedRocket.ramPropKg : 0,
    ramThrottle: (w && w.ductedRocket) ? 1.0 : 0,
    flameoutT: 0, relightCount: 0, stallCount: 0, aoaDeg: 0, bttRollErrDeg: 0,
    trail: [], tick: 0.1, blockT: 0, zeroT: 0, lostT: 0, blind: 0, radiating: false, la: 0, lockT: 0,
    est: { pos: tgt.pos.slice(), vel: tgt.vel.slice() },
  };
  // 커스텀 파일런 무장 소모 및 중량급 외부 미사일(R-37M 등) 발사 시 비대칭 롤 모멘트 충격 반영
  if (owner.kind === 'player') {
    if (w && (w.lb >= 450 || (rel && rel.zone === 'external' && w.lb >= 300)) && typeof applyStoreReleaseRollImpulse === 'function') {
      const impSide = rel ? (rel.arm < 0 ? -1 : rel.arm > 0 ? 1 : side) : side;
      const impArm = rel ? Math.abs(rel.arm) : 0.5;
      applyStoreReleaseRollImpulse(owner, w.lb, impSide, impArm);
    }
  }
  triggerStealthBayOpen(owner, W);
  if (owner.kind === 'player' && typeof noteCamoFired === 'function') noteCamoFired(W, owner);   // 광학 위장 3초 해제
  W.missiles.push(m); W.stats.launched++;
  if (owner.kind === 'player' && typeof window !== 'undefined' && window.SFX) {
    window.SFX.playMissileLaunch(!!(w && w.lb >= 450));
  }
  if (owner.kind === 'player' && W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;
  if (W && W.isMultiplayer && owner.kind === 'player' && W.mpDfmState && W.mpDfmState.active && W.mpDfmState.redLock) {
    // 레드 락 상태에서 미사일 발사 시 레드 락 해제 -> 어설트 서클 초기 락부터 다시 축적
    W.mpDfmState.holdT = 0;
    W.mpDfmState.circleProg = 0;
    W.mpDfmState.redLock = false;
  }
  if (owner && (owner._psvShot || owner.silent)) m.psv = true;   // 수동 위치탐지 발사: 중간유도는 passiveTrackFor가 담당
  if (W && W.isMultiplayer && owner.kind === 'player' && !m._fromRemote && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
    window.MP_NET.sendWeaponFire({
      kind: 'missile',
      passive: !!m.psv,
      wpnKey: type,
      origin: m.pos.slice(),
      vel: m.vel.slice(),
      dir: owner.f.slice(),
      targetPeerId: (tgt && tgt.peerId) || null,
    });
  }
  return m;
}

function fire(W) {
  const P = W.player; if (!P.alive) return;
  if (P.isAwacsPlayer) { msg(W, 'AWACS 지휘관기는 비무장 기체입니다 (F1~F4 지휘 스킬 / F5 기지 방공 사용)', 1.8); return; }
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
  if (w === 1 && P.ac && P.ac.stdEml) { triggerStealthBayOpen(P, W); return fireStdEml(W); }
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
      triggerStealthBayOpen(P, W);
      if (actId === 'TORPEDO') return dropTorpedo(W);
      if (actId === 'SDB' || (actId && actId.startsWith('SDB:'))) { syncPlayerVariantFlags(P, 5, actId); return fireSdb(W); }
      if (actId === 'ROCKET') return fireRocketSingle(W, P);
      if (actId && actId.startsWith('BOMB:')) syncPlayerVariantFlags(P, 5, actId);
      return dropBomb(W);
    }
    if (w === 6) {
      triggerStealthBayOpen(P, W);
      if (actId === 'MPBM') return fireMpbm(W);
      if (actId === 'ADMM') return fireAdmm(W);
      if (actId === 'VIKHR') return fireVikhr(W);
      if (actId === 'ASROC') return callVlAsroc(W);
      if (actId === 'KH31P' || (actId && actId.startsWith('KH31P:'))) { syncPlayerVariantFlags(P, 6, actId); return fireKh31p(W); }
      if (actId === 'KH29') return fireKh29(W);
      if (actId && actId.startsWith('AGM:')) syncPlayerVariantFlags(P, 6, actId);
      return fireAgm(W);
    }
    if (w === 7) {
      triggerStealthBayOpen(P, W);
      if (actId === 'UAV45') return deployUav45(W);
      if (actId === 'KH69' || (actId && actId.startsWith('KH69:'))) { syncPlayerVariantFlags(P, 7, actId); return fireKh69(W); }
      return fireKh59(W);
    }
    if (w === 0) {
      if (actId === 'TLS') { triggerStealthBayOpen(P, W); return startPlayerAdfxTls(W); }
      if (actId === 'RAILGUN' || (actId && actId.startsWith('RAILGUN:'))) { triggerStealthBayOpen(P, W); return startPlayerRailgun(W); }
      if (actId && actId.startsWith('HELIOS:')) { triggerStealthBayOpen(P, W); return startPlayerHeliosCore(W); }
      if (actId === 'HPAA' && typeof fireHpaa === 'function') return fireHpaa(W);
      if (actId === 'SOD' && typeof fireSod === 'function') return fireSod(W);
      if (actId === 'LSWM' && typeof fireLswm === 'function') return fireLswm(W);
      if (actId === 'IEWS' && typeof startIews === 'function') return startIews(W);
      if (actId === '4AAM' && typeof fire4aam === 'function') return fire4aam(W);
      if (actId === 'HPM' && typeof fireHpm === 'function') return fireHpm(W);
      if (P.hasKh31p) { triggerStealthBayOpen(P, W); return fireKh31p(W); }
      return;
    }
  }
  if (w === 8) { triggerStealthBayOpen(P, W); return fireKh47(W); }
  if (w === 9) { triggerStealthBayOpen(P, W); return fireAshm(W); }
  if (w === 1 || w === 2 || w === 3) {
    const aamEntries = getSlotWeaponEntries(P, w);
    if (aamEntries.length > 1) {
      let actAam = getActiveSlotWeapon(P, w);
      const curAamEnt = aamEntries.find((it) => it.id === actAam);
      if (curAamEnt && curAamEnt.ammo <= 0) {
        const altAam = aamEntries.find((it) => it.id !== actAam && it.ammo > 0);
        if (altAam) {
          actAam = setActiveSlotWeapon(P, w, altAam.id);
          msg(W, `${w}번 무장 자동 전환: ${altAam.name} (${curAamEnt.name} 소진)`, 2.0);
        }
      }
    }
  }
  const vaCatAam = w === 1 ? 'ir' : w === 2 ? 'arh' : 'bvr';
  const decAamVariant = (wpnKey) => {
    if (P.variantAmmo && P.variantAmmo[vaCatAam] && P.variantAmmo[vaCatAam][wpnKey] != null) {
      P.variantAmmo[vaCatAam][wpnKey] = Math.max(0, P.variantAmmo[vaCatAam][wpnKey] - 1);
    }
  };
  const sk = w === 1 ? 'aim9' : w === 2 ? 'aim120' : 'aim7', type = w === 3 && P.slot3 ? P.slot3 : w === 2 && P.slot2 ? P.slot2 : w === 1 ? resolveIrWpnKey(P) : sk;
  if (P.st[sk] <= 0 || (P.variantAmmo && P.variantAmmo[vaCatAam] && P.variantAmmo[vaCatAam][type] != null && P.variantAmmo[vaCatAam][type] <= 0)) { msg(W, wpnDisplayName(P, type) + ' 소진', 1.5); return; }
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
        P.st[sk]--; decAamVariant(type); const ml = launch(W, P, type, lt.e); ml.loal = true; ml.seekOn = false; ml.lockT = 0; P.irLockT = 0; P.irLockPrev = null;
        if (lt.link) ml.linkLoal = true;
        call(W, lt.link ? 'FOX TWO (LOAL/LINK)' : 'FOX TWO (LOAL)', '#fff'); return;
      }
      const maxLoalR = (lt && lt.maxRange) || LOAL.range;
      msg(W, lt ? (lt.d > maxLoalR ? 'LOAL: 사거리 초과 (' + maxLoalR / 1000 + 'km)' : 'LOAL: 지형에 가려 데이터링크 불가') : 'IR NO LOCK', 1.5); return;
    }
    triggerStealthBayOpen(P);
    const fullT = iirFullLockT(P);
    P.st[sk]--; decAamVariant(type); const m9 = launch(W, P, type, P.irTgt);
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
  const psvSol = arh && R.tgt != null && typeof passiveSolution === 'function' ? passiveSolution(P, R.tgt) : null;   // 수동 위치탐지 항적 (ARH 전용)
  if (!e && psvSol) e = psvSol.e;
  if (!e) {
    // 능동 HOJ(Home-on-Jam): 레이더 재밍으로 트랙이 끊겼어도, 전방(±55°)에 재밍을 방사 중인 적 전자전기/재머가 있고 미사일이 HOJ를 지원하면 즉시 수동 역추적 발사 가능!
    if (typeof missileSupportsHoj === 'function' && missileSupportsHoj(WPN[type])) {
      let bestJam = null, bestJamAng = 55 * D2R;
      for (const je of (W.escorts || [])) {
        if (!je || !je.alive || je.isFriendly || !(je.ewActive || je.jamTgt === P || (je.jamT || 0) > 0)) continue;
        const jRel = V.sub(je.pos, P.pos);
        const jD = V.len(jRel);
        if (jD > maxLaunchRange(type, P.pos[1], P) * 1.15) continue;
        const jAng = V.angle(jRel, P.f);
        if (jAng < bestJamAng) { bestJamAng = jAng; bestJam = je; }
      }
      if (bestJam) {
        triggerStealthBayOpen(P);
        P.st[sk]--; decAamVariant(type);
        const hm = launch(W, P, type, bestJam);
        hm.hojMode = true;
        hm.wasHojMode = true;
        hm.hojTgt = bestJam;
        hm.radiating = false; // 수동 HOJ 역추적: 적 RWR에 발사/락온 경고가 뜨지 않음! (확률 감지·MAWS로만 탐지)
        hm.passiveHoj = true;
        call(W, arh ? 'FOX THREE (HOJ PASSIVE)' : 'FOX ONE (HOJ PASSIVE)', '#ff9a55');
        msg(W, `⚡ HOJ 수동 역추적 발사! [${bestJam.callsign || bestJam.code || 'JAMMER'}] 재밍원 추적 중 (적 RWR 무경고)`, 2.6);
        return;
      }
    }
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
  const psvOk = !!(psvSol && psvSol.e === e);

  if (isIepwsRearBlocked(P.pos, e)) {
    call(W, 'REAR LOCK BLOCKED BY IEPWS!', '#55d8ff');
    msg(W, '사격 불가: 적 ADFX-02의 후방·측면 IEPWS 방어막이 락온을 차단 중입니다! 정면(헤드온) 각도에서 사격하십시오!', 2.8);
    return;
  }
  if (!isIrst && !dlAvailable && !psvOk && isStealthBlocked(P, e, isStt(P, e.id))) { stealthLockMsg(W, e); return; }

  const isPassiveHojJammer = !!(e && (e.ewActive || (e.jamT || 0) > 0) && typeof missileSupportsHoj === 'function' && missileSupportsHoj(WPN[type]));
  if (tws) {
    if (!arh && (isIrst || isRadarOff) && !isPassiveHojJammer) {
      msg(W, wpnDisplayName(P, type) + ': 반능동 미사일은 레이더 조명이 필수입니다 (레이더 ON 필요)', 2); return;
    }
    if (!hasOwnRadarTrack && !hasIrstTrack && !dlAvailable && !isPassiveHojJammer && !psvOk) {
      if (isRadarOff) {
        const canDl = (typeof playerCanUseDatalink === 'function') ? playerCanUseDatalink(P.ac) : true;
        msg(W, canDl ? '레이더 OFF: 호환 아군 데이터링크(DL) 표적이 있을 때만 발사 가능합니다' : '레이더 OFF: 현재 기체는 데이터링크(DL) 미탑재 기체입니다 (레이더 ON 필요)', 2.4);
        return;
      }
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
      msg(W, wpnDisplayName(P, type) + ': 레이더 ON 및 STT 락 필수 (R키)', 2); return;
    }
    if (d > maxLaunchRange(type, P.pos[1], P)) { msg(W, wpnDisplayName(P, type) + ': OUT OF RANGE', 2); return; }
  }

  // TWS 다표적 동시 교전 살보 (2~4표적, 0.22초 간격 자동 연속 발사)
  if (arh && P.twsSalvo && R.mode === 'TWS' && P.ac && getTwsSalvoMax(P.ac) >= 2 && !isIrst && !isRadarOff && !(psvOk && !hasOwnRadarTrack)) {
    const salvoTargets = getTwsSalvoTargets(W, P, type);
    if (salvoTargets.length >= 2) {
      triggerStealthBayOpen(P);
      const firstTgt = salvoTargets[0];
      P.st[sk]--; decAamVariant(type);
      launch(W, P, type, firstTgt);
      P.twsSalvoQueue = P.twsSalvoQueue || [];
      const maxMore = Math.min(salvoTargets.length - 1, P.st[sk]);
      for (let i = 0; i < maxMore; i++) {
        P.twsSalvoQueue.push({ sk, type, tgt: salvoTargets[i + 1], delay: (i + 1) * 0.22 });
      }
      call(W, `FOX THREE ×${1 + maxMore} (TWS SALVO)`, '#5cf');
      msg(W, `TWS 다표적 동시 교전 살보 개시! ${1 + maxMore}개 표적에 ${wpnDisplayName(P, type)} 순차 발사`, 2.6);
      return;
    }
  }

  triggerStealthBayOpen(P);
  P.st[sk]--; decAamVariant(type);
  P._psvShot = psvOk && !hasOwnRadarTrack && !hasIrstTrack;
  const m = launch(W, P, type, e);
  P._psvShot = false;
  if (isPassiveHojJammer && !hasOwnRadarTrack && !dlAvailable && !m.psv) {
    m.hojMode = true;
    m.wasHojMode = true;
    m.hojTgt = e;
    m.radiating = false; // 수동 HOJ 역추적: 적 RWR 무경고
    m.passiveHoj = true;
    call(W, arh ? 'FOX THREE (HOJ PASSIVE)' : 'FOX ONE (HOJ PASSIVE)', '#ff9a55');
    return;
  }
  // 자체 레이더 정밀 트랙 없이 DL 또는 IRST로 쏜 미사일:
  // 양방향 DL 특화탄(AIM-120D/AIM-260/Meteor/PL-15/R-77M) 또는 아군 AWACS DL 강화(precise) 상태에서는 정밀 중간유도 적용!
  const lEntry = W.link && W.link[e.id];
  const dlPreciseMsl = (type === 'aim120d' || type === 'aim260' || type === 'meteor' || type === 'pl15' || type === 'r77m' || !!(lEntry && lEntry.precise));
  if (!hasOwnRadarTrack || isIrst) {
    const lrf = typeof lrfRanging === 'function' && lrfRanging(P, e);   // 레이저로 거리를 알면 중간유도 오차가 없다
    m.impreciseDl = lrf ? false : hasIrstTrack ? true : !dlPreciseMsl;
    m.dlMode = lrf && hasIrstTrack ? 'LRF' : hasIrstTrack ? 'IRST' : (dlPreciseMsl ? 'DL-CEC' : 'DL');
  }
  if (m.psv) { m.impreciseDl = false; m.dlMode = 'PSV'; }
  // 국가 교리: 중국(bvrSpeedMul) 중장거리 미사일 추진/속도 보너스 적용
  const docFire = (typeof getNationDoctrine === 'function' && P.ac) ? getNationDoctrine(P.ac.key) : null;
  if (docFire && docFire.bvrSpeedMul > 1.0 && (arh || type === 'aim7' || type === 'r27er')) {
    m.spdMul = (m.spdMul || 1) * docFire.bvrSpeedMul;
  }
  call(W, arh ? (m.dlMode ? `FOX THREE (${m.dlMode})` : 'FOX THREE') : 'FOX ONE', m.dlMode === 'DL-CEC' ? '#54f0a0' : '#fff');
}

function calcPlayerGunAimAssist(W, P) {
  if (!W || !P || P.kind !== 'player' || !P.alive || P.wsel !== 4) return null;
  // 헬리콥터는 실기 기총 마운트(HMD 시선연동 터렛 / Ka-52 반고정 마운트 / 수송헬기 전방 고정 포드)가 직접 조준을 담당
  if (P.ac && P.ac.isHeli) return null;
  const s = gunLeadSolution(W, P);
  if (!s || !s.inRange) return null;
  const baseCfg = (typeof GUN_AIM_ASSIST !== 'undefined') ? GUN_AIM_ASSIST : { coneDeg: 4.2, maxDeflectDeg: 2.4, centerPull: 0.62 };
  const isClassic = !!(P.ac && P.ac.isClassicJet);
  const inDfm = !!(W.isMultiplayer && W.mpDfmState && W.mpDfmState.active);
  const inRedLock = !!(inDfm && W.mpDfmState.redLock);
  // 1~2세대 클래식 제트기 한정: 레일건식 강력한 기총 리드 보조 / 일반 비행: 소폭 강화 / DFM: 대폭 강화
  const coneDeg = isClassic ? Math.max(18.0, inRedLock ? 18.0 : 18.0) : (inRedLock ? 11.5 : (inDfm ? 8.5 : baseCfg.coneDeg * 1.25));
  const maxDeflectDeg = isClassic ? 12.0 : (inRedLock ? 9.0 : (inDfm ? 6.2 : baseCfg.maxDeflectDeg * 1.25));
  const centerPull = isClassic ? 0.96 : (inRedLock ? 0.98 : (inDfm ? 0.92 : Math.min(0.88, baseCfg.centerPull * 1.18)));
  const maxBlend = isClassic ? 0.96 : (inRedLock ? 0.98 : (inDfm ? 0.95 : 0.88));
  const errDeg = s.errDeg || 0;
  if (errDeg > coneDeg) return { active: false, sol: s, deflectDeg: 0, coneDeg };
  const edgeFrac = clamp(1 - errDeg / Math.max(0.1, coneDeg), 0, 1);
  const smoothFactor = inDfm ? (0.55 + 0.45 * edgeFrac) : (0.40 + 0.60 * edgeFrac);
  const deflectDeg = Math.min(maxDeflectDeg, errDeg * centerPull * smoothFactor);
  const blend = errDeg > 1e-4 ? clamp(deflectDeg / errDeg, 0, maxBlend) : 0;
  const dir = blend > 1e-5 ? V.norm(V.add(V.mul(P.f, 1 - blend), V.mul(s.dir, blend))) : P.f.slice();
  return { active: true, sol: s, dir, deflectDeg, coneDeg, inDfm, inRedLock };
}

function gunFire(W, a, dt, spread, dmg, rate) {
  if (a && a.side === 1 && isTestCeasefire(W)) { a.gunAcc = 0; return; }
  const isPlsl = !!(a && a.ac && a.ac.isPlslGun);
  const isRail = !!(a && a.ac && a.ac.isRailGun);   // XFA-27 Rail 속사 레일건 (무중력·무항력 초고속 슬러그)
  const railSpec = (typeof RAIL_GUN_SPEC !== 'undefined') ? RAIL_GUN_SPEC : { speed: 3400, maxRange: 6500 };
  const plslSpec = (typeof RAVEN_PLSL_SPEC !== 'undefined') ? RAVEN_PLSL_SPEC : { speed: 2600, maxRange: 2800, cloudAltMin: 2600, cloudAltMax: 4600, cloudAtten: 0.45 };
  const g6m = (a && a.gen6Trait && a.gen6Trait.mods) || null;
  const effRate = isPlsl && g6m && g6m.plslRateMul ? rate * g6m.plslRateMul : rate;
  const effDmgBase = isPlsl && g6m && g6m.plslDmgMul ? dmg * g6m.plslDmgMul : dmg;
  const hMount = (a && a.ac && a.ac.isHeli && typeof getHeliGunMount === 'function') ? getHeliGunMount(a.ac) : null;
  const effSpread = ((isPlsl || isRail) ? spread * 0.25 : spread) * ((hMount && hMount.spreadMul) ? hMount.spreadMul : 1.0);
  a.gunAcc = (a.gunAcc || 0) + effRate * dt;
  let fired = false;
  const mix = a.ac && a.ac.gunMix;
  const assist = (a && a.kind === 'player') ? calcPlayerGunAimAssist(W, a) : null;
  // [1~2세대 클래식 제트기 한정]: 기총 사격 시 레일건 조준과 동일한 방식으로 기수를 리드 지점으로 정렬 보조!
  if (a && a.kind === 'player' && a.ac && a.ac.isClassicJet && !a.onGround && assist && assist.active && assist.sol && assist.sol.dir) {
    const leadDir = assist.sol.dir;
    const angErr = V.angle(a.f, leadDir);
    if (angErr > 1e-4 && angErr <= 22 * D2R) {
      const stepAng = Math.min(angErr, 0.24 * dt * 6.5);
      const axis = V.norm(V.cross(a.f, leadDir));
      if (V.len(axis) > 1e-5 && typeof rotV === 'function') {
        a.f = V.norm(rotV(a.f, axis, stepAng));
        a.r = V.norm(rotV(a.r, axis, stepAng));
        a.u = V.cross(a.f, a.r);
        const spd = V.len(a.vel);
        if (spd > 20) a.vel = V.mul(V.norm(V.add(V.mul(V.norm(a.vel), 1 - Math.min(1, dt * 6)), V.mul(a.f, Math.min(1, dt * 6)))), spd);
      }
    }
  }
  const useHeliTurretDir = !!(hMount && hMount.mode !== 'FIXED' && a.heliGunDir && V.len(a.heliGunDir) > 0.1);
  const baseDir = useHeliTurretDir ? a.heliGunDir : ((assist && assist.active && assist.dir) ? assist.dir : a.f);
  const inOvercastCloud = isPlsl && a.pos && a.pos[1] >= plslSpec.cloudAltMin && a.pos[1] <= plslSpec.cloudAltMax &&
    (W.weather === 'overcast' || W.weather === 'storm' || W.weather === 'rain');
  const layout = (typeof getGunMuzzleLayout === 'function')
    ? getGunMuzzleLayout(a.ac, !!a.hasGunPod)
    : { barrels: [[0, -0.15, 4.4]], convergenceM: 750, vis: null, isMultiBarrel: false };
  const vis = (layout && layout.vis) || { caliberMm: 20, widthPx: 1.5, nonTracerPx: 0.9, streakSec: 0.025, nonTracerAlpha: 0.24, tracerCol: '#ffe87a', coreCol: '#fffbe0', flashCol: '#ffd866', flashScale: 1.0 };
  const barrels = (layout && layout.barrels && layout.barrels.length) ? layout.barrels : [[0, -0.15, 4.4]];
  const belt = (!isPlsl && !isRail && typeof getGunBeltSpec === 'function')
    ? getGunBeltSpec(a.ac, a.gunBelt || null, !!a.hasGunPod)
    : null;
  const heliTrackDist = (useHeliTurretDir && a.heliGunTrackTgt && a.heliGunTrackTgt.alive && a.heliGunTrackTgt.pos)
    ? V.dist(a.pos, a.heliGunTrackTgt.pos)
    : 0;
  const lcosDist = (assist && assist.sol && assist.sol.d) ? assist.sol.d : heliTrackDist;
  const convDist = lcosDist > 0 ? clamp(lcosDist, 250, 1600) : ((layout && layout.convergenceM) || 750);
  const convPt = V.madd(a.pos, baseDir, convDist);
  const rateNorm = clamp(18 / Math.max(10, effRate || 30), 0.22, 1.0);
  const rVec = a.r || [1, 0, 0], uVec = a.u || [0, 1, 0], fVec = a.f || [0, 0, 1];
  while (a.gunAcc >= 1 && a.st.gun > 0) {
    a.gunAcc -= 1; a.st.gun--; fired = true;
    a.gunShotCnt = (a.gunShotCnt || 0) + 1;
    const bIdx = (a.gunShotCnt - 1) % barrels.length;
    const bOff = barrels[bIdx];
    const muzzlePos = [
      a.pos[0] + rVec[0] * bOff[0] + uVec[0] * bOff[1] + fVec[0] * bOff[2],
      a.pos[1] + rVec[1] * bOff[0] + uVec[1] * bOff[1] + fVec[1] * bOff[2],
      a.pos[2] + rVec[2] * bOff[0] + uVec[2] * bOff[1] + fVec[2] * bOff[2],
    ];
    let shotDmg = effDmgBase, splashR = 0, splashDmg = 0, isDu = false;
    let roundCode = isPlsl ? 'PLSL' : null;
    let roundLabel = isPlsl ? 'PLSL 펄스 레이저' : null;
    let isTracer = true;
    let airMul = 1.0, softGndMul = 1.0, armorMul = 1.0, velMul = 1.0;
    let fireProb = isPlsl ? 0.06 : 0.08;
    let tracerCol = vis.tracerCol || '#ffe87a';
    let coreCol = vis.coreCol || '#fffbe0';
    if (inOvercastCloud) shotDmg *= (plslSpec.cloudAtten || 0.45);
    const rd = (belt && belt.rounds && belt.rounds.length)
      ? belt.rounds[(a.gunShotCnt - 1) % belt.rounds.length]
      : null;
    if (rd) {
      roundCode = rd.code;
      roundLabel = rd.label;
      isTracer = !!rd.isTracer;
      airMul = rd.airMul != null ? rd.airMul : 1.0;
      softGndMul = rd.softGndMul != null ? rd.softGndMul : 1.0;
      armorMul = rd.armorMul != null ? rd.armorMul : 1.0;
      velMul = rd.velMul != null ? rd.velMul : 1.0;
      fireProb = rd.fireProb != null ? rd.fireProb : 0.08;
      if (rd.colorOverride) tracerCol = rd.colorOverride;
      if (rd.isDu) isDu = true;
      if (mix) {
        shotDmg = mix.heiDmg;
        if (rd.isDu) {
          isDu = true;
        } else if (rd.splashR > 0) {
          splashR = mix.splashR;
          splashDmg = mix.splashDmg;
        }
      } else if (rd.splashR > 0) {
        const calScale = clamp((vis.caliberMm || 20) / 30, 0.55, 1.1);
        splashR = rd.splashR * calScale;
        splashDmg = shotDmg * (rd.splashMul || 0.36);
      }
    } else if (mix) {
      if (a.gunShotCnt % mix.cycle === 0) {
        shotDmg = mix.duDmg;
        isDu = true;
        roundCode = 'API-DU';
        fireProb = 0.28;
        armorMul = 1.75;
      } else {
        shotDmg = mix.heiDmg;
        splashR = mix.splashR;
        splashDmg = mix.splashDmg;
        roundCode = 'HEI-T';
        fireProb = 0.18;
      }
    }
    const aimFromBarrel = V.norm(V.sub(convPt, muzzlePos));
    const dir = V.norm(V.add(V.add(aimFromBarrel, V.mul(rVec, rsym(effSpread))), V.mul(uVec, rsym(effSpread))));
    const muzzleSpd = isPlsl ? (plslSpec.speed || 2600) : isRail ? (railSpec.speed || 3400) : GUN_MUZZLE * velMul;
    const plslRange = isPlsl ? (plslSpec.maxRange || 2800) * (g6m && g6m.plslRangeMul ? g6m.plslRangeMul : 1.0) : 0;
    const dfmGunMul = (a === W.player && W.isMultiplayer && W.mpDfmState && W.mpDfmState.redLock) ? 1.35 : 1.0;
    W.bullets.push({
      pos: muzzlePos,
      vel: (isPlsl || isRail) ? V.mul(dir, muzzleSpd) : V.madd(a.vel, dir, muzzleSpd),
      t: 0, life: isPlsl ? (plslRange / muzzleSpd) : isRail ? ((railSpec.maxRange || 6500) / muzzleSpd) : undefined,
      side: a.side, dmg: shotDmg * dfmGunMul, splashR, splashDmg, isDu,
      barrelIdx: bIdx, barrelCount: barrels.length, convergenceM: convDist,
      roundCode, roundLabel, caliberMm: vis.caliberMm != null ? vis.caliberMm : 20,
      isTracer, tracerCol, coreCol,
      widthPx: vis.widthPx || 1.5, nonTracerPx: vis.nonTracerPx || 0.9,
      nonTracerAlpha: vis.nonTracerAlpha != null ? vis.nonTracerAlpha : 0.24,
      streakSec: vis.streakSec || 0.025,
      airMul, softGndMul, armorMul, fireProb, rateNorm,
      isPlsl, isPulseLaser: isPlsl || isRail, noGravity: isPlsl || isRail, isRailSlug: isRail, _cloudAttened: inOvercastCloud,
      src: isPlsl ? 'PLSL 펄스 레이저' : (isRail ? ((a.ac && a.ac.gunName) || '속사 레일건') : undefined),
      owner: a, ownerId: a.id, ownerName: typeof enemyDisplayName === 'function' ? enemyDisplayName(a) : (a.callsign || a.name || '적기'),
      alive: true, wing: a.kind === 'wingman' ? a : undefined,
      wingMul: (a.kind === 'wingman' && a.isCasWingman && typeof casWingDmgMul === 'function') ? casWingDmgMul() : undefined,
    });
    if (a && a.kind === 'player' && typeof window !== 'undefined' && window.SFX) {
      window.SFX.playGun(vis.caliberMm || 20, isPlsl);
    }
    if (W.muzzleFlashes) {
      if (W.muzzleFlashes.length >= 64) W.muzzleFlashes.shift();
      W.muzzleFlashes.push({
        pos: muzzlePos.slice(),
        owner: a,
        localOff: bOff,
        col: vis.flashCol || '#ffd866',
        scale: vis.flashScale || 1.0,
        isPlsl,
        t: 0,
        dur: 0.055,
      });
    }
  }
  if (fired) triggerStealthBayOpen(a);
  if (fired && a.kind === 'player' && typeof noteCamoFired === 'function') noteCamoFired(W, a);   // 광학 위장 3초 해제
  if (a.st.gun <= 0) a.gunAcc = 0;
}

function gunLeadSolution(W, P) {
  if (!P.alive || P.wsel !== 4) return null;
  if (P.ac.noRadar) return gunLeadVisual(W, P);
  const R = P.radar, tr = R.tgt != null ? R.tracks[R.tgt] : null;
  if (!tr || !tr.e.alive || isStealthBlocked(P, tr.e) || tr.age > 2.5) return null;
  const stt = isStt(P, tr.e.id);
  if (!stt && !tr.tws) return null;                       // 락온(TWS/STT)된 표적만
  const g6m = (P.gen6Trait && P.gen6Trait.mods) || null;
  const sightRange = (P.ac && P.ac.isPlslGun && typeof RAVEN_PLSL_SPEC !== 'undefined')
    ? RAVEN_PLSL_SPEC.maxRange * (g6m && g6m.plslRangeMul ? g6m.plslRangeMul : 1.0)
    : (P.ac && P.ac.isRailGun && typeof RAIL_GUN_SPEC !== 'undefined')
      ? RAIL_GUN_SPEC.sightRange
      : (P.ac && P.ac.isLaserGun && typeof HELIOS_GUN_SPEC !== 'undefined')
        ? HELIOS_GUN_SPEC.range
        : GUN_SIGHT.range;
  const s = gunSolve(P, tr.e, V.madd(tr.pos, tr.vel, tr.age), tr.vel, sightRange);
  s.stt = stt; return s;
}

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

function gunSolve(P, e, tp, tv, range) {
  const isPlsl = !!(P && P.ac && P.ac.isPlslGun);
  const isLaser = !!(P && P.ac && P.ac.isLaserGun);   // Helios 연속 레이저: 사실상 즉착 (리드 없음)
  const isRail = !!(P && P.ac && (P.ac.isRailGun || isLaser));
  const muzzle = (isPlsl && typeof RAVEN_PLSL_SPEC !== 'undefined') ? RAVEN_PLSL_SPEC.speed
    : (isLaser && typeof HELIOS_GUN_SPEC !== 'undefined') ? HELIOS_GUN_SPEC.speed
    : (isRail && typeof RAIL_GUN_SPEC !== 'undefined') ? RAIL_GUN_SPEC.speed : GUN_MUZZLE;
  const d = V.dist(tp, P.pos);
  const vis = (typeof getGunCaliberVisual === 'function' && P && P.ac) ? getGunCaliberVisual(P.ac, !!P.hasGunPod) : null;
  const calMm = (vis && vis.caliberMm != null) ? vis.caliberMm : 20;
  const isDu = !!(P && P.ac && P.ac.key === 'a10');
  let dir, t, aimPoint, impactSpd = muzzle;
  if (typeof solveBallisticIntercept === 'function') {
    const sol = solveBallisticIntercept(
      P.pos,
      (isPlsl || isRail) ? [0, 0, 0] : P.vel,
      tp,
      tv,
      muzzle,
      { caliberMm: calMm, isDu, isPlsl, isPulseLaser: isRail, noGravity: isPlsl || isRail },
      null
    );
    dir = sol.dir;
    t = sol.tof;
    aimPoint = sol.aimPoint;
    impactSpd = sol.impactSpd;
  } else {
    const rel = V.sub(tp, P.pos), rv = (isPlsl || isRail) ? tv : V.sub(tv, P.vel);
    t = d / muzzle;
    let aim = rel;
    for (let i = 0; i < 5; i++) {
      aim = [rel[0] + rv[0] * t, rel[1] + rv[1] * t + (isPlsl ? 0 : 0.5 * G0 * t * t), rel[2] + rv[2] * t];
      t = V.len(aim) / muzzle;
    }
    dir = V.norm(aim);
    aimPoint = V.madd(P.pos, dir, d);
  }
  const aimR = (typeof hitShapeAimRadius === 'function' && hitShapeAimRadius(e)) || (e.radius + 1.5);
  const errAng = V.angle(P.f, dir), tol = Math.atan(aimR / Math.max(d, 1)) + 0.0035;
  const inRange = d <= range && d >= GUN_SIGHT.minRange && t <= GUN_SIGHT.maxTof;
  return { e, d, tof: t, dir, aimPoint, impactSpd, inRange, onTarget: errAng <= tol, errDeg: errAng * R2D, range };
}

// 기총 기수 추종 보정 (전 기체 공통): 사격 중 리드 피퍼(gunLeadSolution)가 기수 GUN_NOSE_ASSIST.coneDeg 이내면
// 기수와 비행 방향을 피퍼 쪽으로 부드럽게 끌어당겨 "기수가 적기를 따라가는" 감각을 준다
function applyGunNoseAssist(W, P, dt) {
  if (!P || P.onGround || (P.ac && (P.ac.isHeli || P.isAc130))) return false;
  const cfg = (typeof GUN_NOSE_ASSIST !== 'undefined') ? GUN_NOSE_ASSIST : { coneDeg: 10, rate: 0.25, gain: 3 };
  const s = gunLeadSolution(W, P);
  if (!s || !s.inRange || !s.dir) return false;
  const angErr = V.angle(P.f, s.dir);
  if (angErr < 1e-4 || angErr > cfg.coneDeg * D2R) return false;
  // 오차 비례 추종(gain) + 최소 각속도(rate): 오차가 클수록 빠르게 당겨 피퍼에 수렴
  const stepAng = Math.min(angErr, Math.max(cfg.rate || 0, angErr * (cfg.gain || 0)) * dt);
  const axis = V.norm(V.cross(P.f, s.dir));
  if (V.len(axis) < 1e-5) return false;
  P.f = V.norm(rotV(P.f, axis, stepAng));
  P.r = V.norm(rotV(P.r, axis, stepAng));
  P.u = V.cross(P.f, P.r);
  const spd = V.len(P.vel);
  if (spd > 20) P.vel = V.mul(V.norm(V.add(V.mul(V.norm(P.vel), 1 - Math.min(1, dt * 8)), V.mul(P.f, Math.min(1, dt * 8)))), spd);
  return true;
}

function stepPlayerGun(W, P, inp, dt) {
  if (P && (P.isAc130 || P.isAwacsPlayer)) { P.gunRecoilActive = false; P.gunRecoilN = 0; return; }
  // 5번 슬롯 CAS 다연장 로켓 포드(Hydra-70 / S-8KOM): 좌클릭 홀드 시 0.11초 간격 연속 살보 발사
  if (P.rocketCd > 0) P.rocketCd = Math.max(0, P.rocketCd - dt);
  if (inp.gun && P.wsel === 5 && P.hasRocket && isSlotWeaponActive(P, 5, 'ROCKET') && (P.st.rocket || 0) > 0 && P.rocketCd <= 0) {
    fireRocketSingle(W, P);
  }
  if (P.ac && P.ac.isLaserGun && typeof stepHeliosGun === 'function') { stepHeliosGun(W, P, inp, dt); return; }   // ADF-01 Helios 연속 레이저 기총
  const ac = P.ac, oh = ac.gunOverheat;
  let rate = P.hasGunPod ? GAU22_POD.gunRate : (ac.gunRate || 100);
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
  // 속사 레일건(XFA-27 Rail): 누르는 즉시 첫 발 발사, 누르고 있는 동안 gunSpoolT(2.4초)에 걸쳐 연사가
  // gunRateMin → gunRate(최대 800RPM)로 빨라지고, 놓으면 gunSpoolDecayT(1.2초)에 걸쳐 감속
  if (ac.gunSpoolT > 0) {
    const holdFire = !!inp.gun && P.wsel === 4 && P.st.gun > 0;
    P.gunSpool = P.gunSpool || 0;
    if (holdFire) P.gunSpool = Math.min(1, P.gunSpool + dt / ac.gunSpoolT);
    else P.gunSpool = Math.max(0, P.gunSpool - dt / (ac.gunSpoolDecayT || ac.gunSpoolT * 0.5));
    if (ac.gunRateMin != null) rate = ac.gunRateMin + (rate - ac.gunRateMin) * P.gunSpool;
    P.gunRateNow = rate;
    if (wantFire && !P._gunWasFiring) P.gunAcc = Math.max(P.gunAcc || 0, 1);   // 즉발
    P._gunWasFiring = wantFire;
  }
  const canShootNow = wantFire && P.st.gun > 0 && !(oh && (P.gunLockT || 0) > 0);
  if (canShootNow && !ac.isClassicJet) applyGunNoseAssist(W, P, dt);
  if (canShootNow && typeof getGunBallisticsSpec === 'function') {
    const gs = getGunBallisticsSpec(ac, P.hasGunPod);
    P.gunRecoilActive = !!(gs.recoilN && gs.recoilN > 0);
    P.gunRecoilN = gs.recoilN || 0;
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


function missileMass(w, t) { return t < w.burn ? w.massKg - w.propMassKg * (t / w.burn) : w.dryMassKg; }

function missileMassFor(m) {
  const w = m && m.w;
  if (w && w.sustain) return w.massKg;   // 지속추진(QAAM): 연료 소모 개념 없음 -> 질량 고정
  if (w && (w.dualPulse || w.ductedRocket)) return Math.max(w.dryMassKg, w.massKg - (m.propBurnedKg || 0));
  return missileMass(w, m.t);
}

function stepDualPulse(m, w, machM, distToTgt, dt) {
  const dp = w && w.dualPulse;
  if (!dp) return null;
  if (!m.pulsePhase) { m.pulsePhase = 'P1'; m.pulseT = 0; m.coastT = 0; m.propBurnedKg = 0; }
  if (m.noThrust && m.pulsePhase !== 'DONE') {
    if (m.pulsePhase === 'COAST') m.coastT = (m.coastT || 0) + dt;
    return 0;
  }
  if (m.pulsePhase === 'P1') {
    const rem = Math.max(0, dp.p1Dur - (m.pulseT || 0));
    const burnDt = Math.min(dt, rem);
    if (dp.p1Dur > 0 && burnDt > 0) {
      m.propBurnedKg = Math.min(w.propMassKg, (m.propBurnedKg || 0) + dp.p1PropKg * (burnDt / dp.p1Dur));
    }
    m.pulseT = (m.pulseT || 0) + dt;
    if (m.pulseT >= dp.p1Dur) {
      m.pulsePhase = 'COAST';
      m.pulseT = 0;
      m.coastT = 0;
    }
    return burnDt > 0 ? dp.p1Thrust : 0;
  }
  if (m.pulsePhase === 'COAST') {
    m.coastT = (m.coastT || 0) + dt;
    const minCoast = dp.minCoastT != null ? dp.minCoastT : 1.4;
    const machTrig = machM <= (dp.reigniteMach || 1.2);
    const distTrig = distToTgt != null && distToTgt <= (dp.reigniteDist || 15000);
    if (m.coastT >= minCoast && (machTrig || distTrig)) {
      m.pulsePhase = 'P2';
      m.pulseT = 0;
      m.p2Ignited = true;
      m.p2Trigger = (distTrig && !machTrig) ? 'DIST' : (machTrig && !distTrig) ? 'MACH' : 'BOTH';
    } else {
      return 0;
    }
  }
  if (m.pulsePhase === 'P2') {
    const rem = Math.max(0, dp.p2Dur - (m.pulseT || 0));
    const burnDt = Math.min(dt, rem);
    if (dp.p2Dur > 0 && burnDt > 0) {
      m.propBurnedKg = Math.min(w.propMassKg, (m.propBurnedKg || 0) + dp.p2PropKg * (burnDt / dp.p2Dur));
    }
    m.pulseT = (m.pulseT || 0) + dt;
    if (m.pulseT >= dp.p2Dur) {
      m.pulsePhase = 'DONE';
      m.pulseT = 0;
    }
    return burnDt > 0 ? dp.p2Thrust : 0;
  }
  return 0;
}

function stepDuctedRocket(W, m, w, machM, alt, distToTgt, dt) {
  const dr = w && w.ductedRocket;
  if (!dr) return null;
  if (!m.ramState) {
    m.ramState = 'BOOST';
    m.ramFuelKg = dr.ramPropKg;
    m.propBurnedKg = 0;
    m.ramThrottle = 1.0;
    m.flameoutT = 0;
    m.relightCount = 0;
    m.stallCount = 0;
  }
  if (m.noThrust && m.ramState !== 'DONE') {
    m.ramThrottle = 0;
    return 0;
  }
  if (m.ramState === 'DONE') {
    m.ramThrottle = 0;
    return 0;
  }
  // 1단 통합 고체 부스터: 대기 흡입 무관하게 3초간 안정 점화하여 램제트 작동 마하수로 급가속
  if (m.ramState === 'BOOST') {
    const rem = Math.max(0, dr.boostT - Math.max(0, m.t - dt));
    const burnDt = Math.min(dt, rem);
    if (dr.boostT > 0 && burnDt > 0) {
      const used = dr.boostPropKg * (burnDt / dr.boostT);
      m.propBurnedKg = Math.min(w.propMassKg, (m.propBurnedKg || 0) + used);
    }
    m.ramThrottle = 1.0;
    if (m.t >= dr.boostT) {
      const wantTerm0 = !!m.pit || (distToTgt != null && distToTgt <= dr.terminalDist) || machM <= dr.terminalMach;
      m.ramState = wantTerm0 ? 'TERMINAL' : 'CRUISE';
    }
    return burnDt > 0 ? dr.boostN : 0;
  }
  const h = Math.max(0, alt || 0);
  // 인테이크 스톨(FLAMEOUT) 상태: 연료 소비 중단(보존), 쿨다운 후 저받음각 & 충분한 램압력(Mach>=1.65) 회복 시 자동 재점화
  if (m.ramState === 'FLAMEOUT') {
    m.flameoutT = (m.flameoutT || 0) + dt;
    m.ramThrottle = 0;
    if ((m.ramFuelKg || 0) <= 1e-5) { m.ramState = 'DONE'; return 0; }
    const canRelight =
      m.flameoutT >= (dr.relightCooldown || 1.6) &&
      (m.aoaDeg || 0) <= (dr.relightAoaDeg || 11.0) &&
      machM >= (dr.relightMinMach || 1.65) &&
      h <= (dr.relightMaxAlt || 18000);
    if (!canRelight) return 0;
    const wantTerm = !!m.pit || (distToTgt != null && distToTgt <= dr.terminalDist) || machM <= dr.terminalMach;
    m.ramState = wantTerm ? 'TERMINAL' : 'CRUISE';
    m.flameoutT = 0;
    m.relightCount = (m.relightCount || 0) + 1;
    m._ramRelightFx = true;
  }
  if ((m.ramFuelKg || 0) <= 1e-5) {
    m.ramState = 'DONE';
    m.ramThrottle = 0;
    return 0;
  }
  // 고받음각 인테이크 스톨 / 아음속 램압 상실 판정 (낮은 확률적 언스타트)
  const aoa = m.aoaDeg || 0;
  const subsonicUnstart = machM < 1.15;
  if (aoa > (dr.stallAoaDeg || 16.0) || subsonicUnstart) {
    const ex = clamp((aoa - (dr.stallAoaDeg || 16.0)) / 12.0, 0, 1);
    const altRisk = 1 + clamp((h - 7000) / 12000, 0, 0.55);
    const pPerSec = subsonicUnstart ? 0.45 : ((dr.stallBaseProb || 0.025) + ((dr.stallMaxProb || 0.12) - (dr.stallBaseProb || 0.025)) * ex) * altRisk;
    const pFrame = 1 - Math.exp(-pPerSec * dt);
    if (rnd() < pFrame) {
      m.ramState = 'FLAMEOUT';
      m.flameoutT = 0;
      m.ramThrottle = 0;
      m.stallCount = (m.stallCount || 0) + 1;
      m._ramStallFx = true;
      return 0;
    }
  }
  // 가변 유량 스로틀(Throttling): 중거리 순항 시 연료 절약, 종말 18km/Pitbull/감속 시 100% 풀스로틀 개방
  const wantTerminal = !!m.pit || (distToTgt != null && distToTgt <= dr.terminalDist) || machM <= dr.terminalMach;
  if (wantTerminal) {
    m.ramState = 'TERMINAL';
    m.ramThrottle = 1.0;
  } else {
    m.ramState = 'CRUISE';
    const mErr = clamp(((dr.cruiseTargetMach || 3.4) - machM) / 0.8, 0, 1);
    m.ramThrottle = (dr.cruiseThrottleMin || 0.38) + ((dr.cruiseThrottleMax || 0.62) - (dr.cruiseThrottleMin || 0.38)) * mErr;
  }
  // 고고도 공기밀도 연동 램제트 흡기 추력 감쇠: 얇은 대기에서 산소 흡입량 감소 -> 항력 저하와 균형
  const rhoRatio = clamp(dens(h) / 1.225, 0.08, 1.0);
  const altFactor = Math.max(dr.minFrac || 0.22, Math.pow(rhoRatio, 0.58));
  m.ramIntakeFactor = altFactor;
  const fuelNeed = (dr.maxFuelRateKgS || 2.4) * m.ramThrottle * (0.45 + 0.55 * altFactor) * dt;
  const fuelUsed = Math.min(m.ramFuelKg, fuelNeed);
  const burnFrac = fuelNeed > 1e-6 ? (fuelUsed / fuelNeed) : 0;
  m.ramFuelKg = Math.max(0, m.ramFuelKg - fuelUsed);
  m.propBurnedKg = Math.min(w.propMassKg, (m.propBurnedKg || 0) + fuelUsed);
  if (m.ramFuelKg <= 1e-5) m.ramState = 'DONE';
  return (dr.maxThrustN || 15800) * altFactor * m.ramThrottle * burnFrac;
}

function applyBankToTurn(m, w, a, dir, spd, rhoM, dt) {
  const btt = w && w.btt;
  if (!btt) return a;
  let up = m.up ? V.sub(m.up, V.mul(dir, V.dot(m.up, dir))) : [0, 1, 0];
  if (V.len(up) < 1e-4) up = Math.abs(dir[1]) < 0.9 ? V.sub([0, 1, 0], V.mul(dir, dir[1])) : V.sub([1, 0, 0], V.mul(dir, dir[0]));
  up = V.norm(up);
  const aMag = V.len(a);
  if (aMag <= 1e-4) {
    m.up = up;
    m.bttRollErrDeg = 0;
    m.aoaDeg = Math.max(0, (m.aoaDeg || 0) - 40 * dt);
    return a;
  }
  const aDir = V.mul(a, 1 / aMag);
  const cosE = clamp(V.dot(up, aDir), -1, 1);
  const absErr = Math.acos(cosE);
  const maxStep = (btt.rollRateDeg || 420) * D2R * dt;
  let remErr = 0;
  if (absErr <= maxStep) {
    up = aDir.slice();
    remErr = 0;
  } else {
    let ax = V.cross(up, aDir);
    const axL = V.len(ax);
    ax = axL > 1e-5 ? V.mul(ax, 1 / axL) : dir; // 정확히 180° 반전 시 동체 축(dir) 기준 롤링
    up = V.add(V.mul(up, Math.cos(maxStep)), V.mul(V.cross(ax, up), Math.sin(maxStep)));
    up = V.norm(V.sub(up, V.mul(dir, V.dot(up, dir))));
    remErr = Math.max(0, absErr - maxStep);
  }
  m.up = up;
  m.bttRollErrDeg = remErr * R2D;
  const yawAuth = btt.yawAuthority != null ? btt.yawAuthority : 0.22;
  const pitchComp = V.dot(a, up);
  const latVec = V.sub(a, V.mul(up, pitchComp));
  const effPitch = pitchComp >= 0 ? pitchComp : pitchComp * yawAuth;
  const effA = V.add(V.mul(up, effPitch), V.mul(latVec, yawAuth));
  // 유효 받음각(AoA) 추정: 피치 선회 G / 동압 제곱근 + 롤 미정렬 구간 측면 유동 왜곡 가산
  const effG = V.len(effA) / G0;
  const qFactor = clamp((0.5 * rhoM * spd * spd) / 145000, 0.38, 2.2);
  const sideslipAoa = (aMag / G0) * Math.sin(remErr) * 0.28;
  m.aoaDeg = clamp(effG * (btt.aoaPerG || 0.58) / Math.sqrt(qFactor) + sideslipAoa, 0, 38);
  return effA;
}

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
  if (w.stages) { let tt = t; for (const [dur, n] of w.stages) { if (tt < dur) return n; tt -= dur; } return 0; }   // 다단 추력 (AIM-120D: 1단 부스트 + 2단 서스테인)
  if (t >= w.burn) return 0;
  // AIM-7M의 MK-58은 dual-thrust 계열: 초기 부스트 후 저추력 유지. 수치는 평균추력 보정값을 보존한 추정 분배.
  if (w.boostThrustN) return t < w.boostTime ? w.boostThrustN : w.sustainThrustN;
  return w.thrustN;
}

// 지속추진 미사일(QAAM): 목표 속도(cruiseMach)를 유지하도록 항력 + 속도 오차 보정만큼만 추력을 낸다(상한 w.thrustN).
function sustainThrustN(m, w, spd, rho, mach) {
  const s = w.sustain;
  const vT = (s.cruiseMach || 2.2) * soundSpd(m.pos[1]);
  const drag = 0.5 * rho * spd * spd * missileCd(w, mach) * missileArea(w);
  return clamp(drag + w.massKg * (vT - spd) / (s.tau || 1.5), 0, w.thrustN);
}

// 게이트위드 IRCCM 플레어 낚임 판정(일반 추적과 재추적 선회 중 공용): 거리·시간에 따라 게이트가 좁아지고, 게이트 안 플레어가 확률적으로 시커를 가져간다.
function gatewidthFlareLure(W, m, T, rel, irccm, doTick) {
  if (!doTick || !T || !T.kind) return;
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

function getCloudCoverAt(W, pos) {
  if (!W || !pos) return 0;
  const env = W.env;
  if (W.player && W.player.pos && V.dist(pos, W.player.pos) < 80 && env && env.inCloud > 0.05) {
    return clamp(env.inCloud, 0, 1);
  }
  const wx = (env && env.weather) || W.weather || 'CLEAR';
  const wxDens = (wx === 'STORM') ? 0.95 : (wx === 'RAIN' || wx === 'OVERCAST' || wx === 'CANYON_OVERCAST') ? 0.75 : (wx === 'CLOUDY') ? 0.55 : 0;
  if (wxDens <= 0) return 0;
  const alt = pos[1];
  if (alt < 2200 || alt > 5000) return wx === 'STORM' ? 0.28 : 0;
  const centerDist = Math.abs(alt - 3600) / 1400;
  return clamp((1 - centerDist) * wxDens, 0, 1);
}

function getMultipathEnv(W, T) {
  if (!T || !T.pos) return { active: false, seaGroundK: 0, isSea: false, building: null, nearChaff: null, synergyMul: 1 };
  const surfH = Math.max(0, terrainH(T.pos[0], T.pos[2]));
  const agl = T.pos[1] - surfH;
  const isSea = surfH <= 2.5;
  // 지면·해수면 멀티패스 고도 상향: ~60m AGL 최대 강도(1.0), 60~150m 선형 감쇠(1.0→0.12), 150m 초과 비활성
  const seaGroundK = (agl >= -5 && agl <= 60)
    ? 1.0
    : (agl > 60 && agl <= 150)
      ? clamp(1.0 - ((agl - 60) / 90) * 0.88, 0.12, 1.0)
      : 0;
  let building = null;
  let bDist = Infinity;
  const blds = (typeof window !== 'undefined' && Array.isArray(window._activeMpCityBuildings)) ? window._activeMpCityBuildings : null;
  if (blds && blds.length && T.pos[1] < 560) {
    for (let i = 0; i < blds.length; i++) {
      const b = blds[i];
      if (T.pos[1] > b.h + 45) continue;
      const dx = Math.abs(T.pos[0] - b.x) - b.hw;
      const dz = Math.abs(T.pos[2] - b.z) - b.hd;
      if (dx > 220 || dz > 220) continue;
      const dEdge = Math.hypot(Math.max(0, dx), Math.max(0, dz));
      if (dEdge < 220 && dEdge < bDist) { bDist = dEdge; building = b; }
    }
  }
  let nearChaff = null;
  let cDist = Infinity;
  if (W && W.decoys && W.decoys.length) {
    for (let i = 0; i < W.decoys.length; i++) {
      const d = W.decoys[i];
      if (!d.alive || d.type !== 'chaff' || d.t > 2.8) continue;
      const cd = V.dist(d.pos, T.pos);
      if (cd < 420 && cd < cDist) { cDist = cd; nearChaff = d; }
    }
  }
  const active = seaGroundK > 0.08 || !!building;
  const synergyMul = (active && nearChaff) ? 1.85 : 1.0;
  return { active, seaGroundK, isSea, building, bDist, nearChaff, cDist, synergyMul };
}

function applyMultipathOffset(W, m, tp, T) {
  if (!tp || !T || !T.pos) return tp;
  const mp = getMultipathEnv(W, T);
  let ox = tp[0], oy = tp[1], oz = tp[2];
  const phase = (m.t || 0) * 9.5 + (m.id || 0) * 1.9;
  if (mp.seaGroundK > 0.05) {
    // 해수면(거울 반사) / 지면 초저공 멀티패스: 하향 반사 허상으로 미사일을 지표로 유도
    const k = mp.seaGroundK;
    const seaBoost = mp.isSea ? 1.32 : 1.0;
    const downBias = (22 + 12 * Math.sin(phase) * 0.5 + 10 * k) * k * seaBoost * mp.synergyMul;
    const latGlint = Math.cos(phase * 1.3) * 18 * k * mp.synergyMul;
    ox += latGlint; oy -= downBias; oz -= latGlint * 0.7;
  }
  if (mp.building) {
    // 도시 빌딩숲 멀티패스: 인접 초고층 빌딩 벽면 쪽으로 레이더 반사 중심 이탈
    const bk = clamp(1 - (mp.bDist || 0) / 220, 0.15, 1.0) * mp.synergyMul;
    const pull = clamp(0.42 * bk, 0, 0.78);
    ox += (mp.building.x - ox) * pull;
    oz += (mp.building.z - oz) * pull;
    oy = Math.max(12, oy - 14 * bk);
  }
  if (mp.nearChaff) {
    // 채프 클라우드 물리 반사체: 채프가 퍼진 구름 중심 쪽으로 미사일 추적점 편향
    const spreadFrac = clamp((mp.nearChaff.spreadR || 24) / 95, 0.25, 1.0);
    const ck = clamp(1 - (mp.cDist || 0) / 420, 0.12, 1.0) * spreadFrac * (mp.active ? 0.62 : 0.34);
    ox += (mp.nearChaff.pos[0] - ox) * ck;
    oy += (mp.nearChaff.pos[1] - oy) * ck;
    oz += (mp.nearChaff.pos[2] - oz) * ck;
  }
  return [ox, oy, oz];
}

function reacquire(W, m, dir, maxAng) {
  const o = m.orig;
  const wantType = m.w.seek === 'IR' ? 'flare' : 'chaff';
  const ang = (x) => V.angle(V.sub(x.pos, m.pos), dir);
  if (o && o.alive && ang(o) < maxAng && hasLOS(m.pos, o.pos)) { m.tgt = o; return; }
  let best = null;
  for (const d of W.decoys) if (d.alive && d.type === wantType && ang(d) < maxAng * 1.6 && (!best || ang(d) < ang(best))) best = d;
  if (best) m.tgt = best; else m.lost = true;
}

// 락 상실 후 INS 비행 중인 능동 레이더 미사일(MICA-EM 제외)이 자체 시커 콘 내 가장 가까운 항공기(적·아군 불문)를 자동 포착
function findNearestRadarSeekerTarget(W, m, dir, maxRange, fovRad) {
  if (!W || !m || !dir) return null;
  const candidates = [];
  if (W.player && W.player.alive) candidates.push(W.player);
  for (const e of (W.escorts || [])) if (e && e.alive) candidates.push(e);
  for (const b of (W.bombers || [])) if (b && b.alive) candidates.push(b);
  for (const w of (W.wingmen || [])) if (w && w.alive) candidates.push(w);
  for (const a of (W.allies || [])) if (a && a.alive) candidates.push(a);
  for (const p of (W.patrols || [])) if (p && p.alive) candidates.push(p);
  if (W.mpPeers && typeof W.mpPeers.forEach === 'function') {
    W.mpPeers.forEach((mp) => { if (mp && mp.alive) candidates.push(mp); });
  }

  let best = null;
  let bestDist = maxRange;
  for (const c of candidates) {
    if (c === m.owner) continue; // 발사기 자신은 시커 포착 제외
    if (c.isSurface) continue;
    if (m.w && m.w.hpmAttachR) {   // XFA-33A HPM: 노치·채프 뒤 재탐색은 적 기체만 포착한다 (아군 오인 없음 · 부착탄이 헛되이 사라지지 않게)
      const cs = c.side != null ? c.side : ((c.kind === 'player' || c.kind === 'wingman') ? 0 : 1);
      if (cs === m.side || c.friendly) continue;
    }
    const rel = V.sub(c.pos, m.pos);
    const d = V.len(rel);
    if (d < 80 || d > bestDist) continue;
    if (V.angle(rel, dir) > fovRad) continue;
    if (isIepwsRearBlocked(m.pos, c)) continue;
    if (c.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(m.pos, c).radar) continue;   // 광학 위장: 레이더 규칙
    if (!hasLOS(m.pos, c.pos)) continue;
    // 원거리에서 완벽히 빔 노치 중인 표적은 레이더 반사 약화로 건너뜀 (2.5km 이내 근접 시 강제 포착)
    const ns = (typeof notchSpeed === 'function') ? notchSpeed(m.pos, c.pos, c.vel) : 999;
    if (d > 2500 && ns < 12) continue;
    bestDist = d;
    best = c;
  }
  return best;
}

function aesaSpotJamState(W, e) {
  const P = W && W.player;
  if (!P || !P.alive || !P.ac || (!P.ac.aesaSpotJam && !P.ac.aesaJammer) || !e || !e.alive || e.side !== 1) return 'NONE';
  if (e.isAasPart || e.isSubPart || e.isXanxusPart || e.isChandelierPart || e.isStonehengePart) return 'NONE';
  const R = P.radar;
  if (!R || R.sensor !== 'RADAR' || R.mode === 'FAIL' || R.mode === 'OFF') return 'NONE';
  const tr = R.tracks && R.tracks[e.id];
  if (!isStt(P, e.id) || !tr || tr.age >= 3.0) return 'NONE';
  // 주 STT 표적 1기 집중 재밍 (선택된 R.tgt 우선, 미선택 시 첫 STT 표적)
  const sttList = R.sttSet || [];
  const primaryId = (R.tgt != null && sttList.includes(R.tgt)) ? R.tgt : sttList[0];
  if (e.id !== primaryId) return 'SECONDARY';
  const g6JamMul = (P.gen6Trait && P.gen6Trait.mods && P.gen6Trait.mods.jamMul) || 1.0;
  const rawBand = Array.isArray(P.ac.aesaSpotJamRange)
    ? P.ac.aesaSpotJamRange
    : (P.ac.aesaJammer ? [5500, P.ac.aesaJammer.range || 26000] : [6000, 35000]);
  const band = [rawBand[0] / Math.max(0.75, g6JamMul), rawBand[1] * g6JamMul];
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
  const baseMax = T.hpMax || T.hp || 100;
  // 부위 파괴 모델 적용 공중 적기: 강력한 직격 시 동체·조종석 즉사 가능, 외곽(주익·엔진·레이돔) 피탄 시 부위 완파 및 무력화 유도
  if (typeof usesAirSubsys === 'function' && usesAirSubsys(T)) {
    const heavyMul = m.type === 'r37' ? 1.25 : 1.0;
    if (rnd() < c.kill) return baseMax * (0.86 + rnd() * 0.16) * heavyMul;
    return baseMax * (c.frac[0] + rnd() * (c.frac[1] - c.frac[0])) * heavyMul;
  }
  if (rnd() < c.kill) return T.hp;
  return baseMax * (c.frac[0] + rnd() * (c.frac[1] - c.frac[0]));
}

// 아군(플레이어·윙맨) 미사일의 공중 표적 명중 피해: 기본 피해 x 무장별 선택 배율 w.dmgMul (현재 FA-36 HPAA x2만 사용, 그 밖의 미사일은 1)
function missileHitDmgVsAir(m, T) {
  const base = missileDmgVsAir(m, T);
  const mul = (m && m.w && Number.isFinite(m.w.dmgMul) && m.w.dmgMul > 0) ? m.w.dmgMul : 1;
  return base * mul;
}

function stepMissile(W, m, dt) {
  if (m.hpmAttached) { hpmStepAttached(W, m, dt); return; }   // XFA-33A HPM: 표적에 부착한 상태는 일반 유도 · 피격 · 지면 충돌 · 연료 소진 처리를 하지 않는다 (sp_weapons.js)
  const w = m.w; m.t += dt; m.tick -= dt;
  const doTick = m.tick <= 0; if (doTick) m.tick += 0.1;
  let spd = V.len(m.vel); const dir = V.mul(m.vel, 1 / spd), p0 = m.pos.slice();
  let tp = null, tv = null, ta = ZERO; m.radiating = false;
  const dTarget = (x) => !x || x.alive === false || (x.life && x.t >= x.life);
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
  // 광학 위장 표적: 비행 중 시커가 지금 거리에서 표적을 볼 수 없으면 유도 상실 (IR = 육안 규칙 / 레이더 유도 = 레이더 규칙)
  if (!m.lost && m.orig && m.orig.cloaked && (m.tgt === m.orig || !m.tgt || (m.loal && !m.seekOn)) && typeof cloakVisibility === 'function') {
    const cvM = cloakVisibility(m.pos, m.orig);
    if (!(w.seek === 'IR' ? cvM.eye : cvM.radar)) {
      m.lost = true;
      m.radiating = false;
      m.camoLost = true;
    }
  }
  const pa = m.owner.kind === 'player' && w.seek === 'ARH';
  const sarhNow = () => w.seek === 'SARH' && (!w.insCoastSarh ? (!w.twsLaunch || m.illum) : !!m.illum);   // 개량형 SARH(AIM-7P/R-27ER): STT/DTT 조명 중일 때만 SARH 유도, 락 이탈 시 INS 관성 직선 비행 후 재락 시 재포착
  if (!m.lost) {
    if (w.seek === 'IR') {
      if (m.tgt && isHeliIrImmuneToWeapon(m.tgt, m.type, w)) {
        m.lost = true;
        m.tgt = null;
      }
      if (!m.lost) {
        if (m.loal && !m.seekOn) {   // LOAL 데이터링크 구간: 시커 꺼짐(플레어 무관). 발사기가 STT를 유지하면 표적 위치를 갱신, 아니면 마지막 추정을 외삽. 표적 8km 이내에서 시커 활성.
          const o = m.orig, own = m.owner;
          if (doTick) { m.fresh = own.alive && o.alive && ((isStt(own, o.id) && hasLOS(own.pos, o.pos)) || (m.linkLoal && linkFresh(W, o))); if (m.fresh) m.est = { pos: o.pos.slice(), vel: o.vel.slice() }; }
          if (!m.fresh) m.est.pos = V.madd(m.est.pos, m.est.vel, dt);
          if (!o.alive) m.lost = true;
          else if (V.dist(m.pos, o.pos) <= (w.loalSeekerRange || LOAL.seekerRange)) { m.seekOn = true; m.tgt = o; }
          else { tp = m.est.pos; tv = m.est.vel; ta = ZERO; }
        } else if (dTarget(m.tgt)) {
          // 지속추진 시커(QAAM): 낚인 플레어가 소멸하면 각도와 무관하게 진짜 표적으로 즉시 재지정(360° 인지) -> 재선회가 이어진다
          if (w.sustain && m.orig && m.orig.alive) { m.tgt = m.orig; m.lureT = 0; }
          else reacquire(W, m, dir, 12 * D2R);
        }
      }
      // 지속추진 시커(QAAM) 재지정 유예: 플레어에 낚인 채 relookT초가 지나면 강제로 진짜 표적을 다시 본다
      if (!m.lost && w.sustain && w.sustain.relookT && m.orig && m.orig.alive && m.tgt && m.tgt !== m.orig && m.tgt.type === 'flare') {
        m.lureT = (m.lureT || 0) + dt;
        if (m.lureT >= w.sustain.relookT) { m.tgt = m.orig; m.lureT = 0; }
      } else {
        m.lureT = 0;
      }
      if (!m.lost && m.tgt && !(m.loal && !m.seekOn)) {
        const T = m.tgt, rel = V.sub(T.pos, m.pos);
        const gimbalLim = (w.gimbal || w.fov || 42) * D2R;
        const offAng = V.angle(rel, dir);
        // QAAM 진성 재선회 추격(루프백): 빗나가 시커 각도를 벗어나도 잔여 수명·속도·재추격 횟수 내에서는 180° 급선회해 재추격!
        // 지속추진형(w.sustain)은 시간 수명 대신 비행거리 한도(maxPathM)까지 횟수 제한 없이 재추적한다.
        if (w.reattackMax > 0 && T.alive && m.t > 1.5) {
          const loopLifeOk = w.sustain ? ((m.pathM || 0) < w.sustain.maxPathM - 500) : (m.t < (w.life || 36) - 4.0);
          const canLoop = loopLifeOk && (spd > (w.reattackMinSpeed || 185)) && (!doTick || hasLOS(m.pos, T.pos));
          if (m.reattacking) {
            if (!canLoop) {
              m.lost = true;
              m.reattacking = false;
            } else if (offAng <= gimbalLim * 0.85) {
              m.reattacking = false;
            }
          } else if (offAng > gimbalLim) {
            if (canLoop && (m.reattacks || 0) < w.reattackMax) {
              m.reattacking = true;
              m.reattacks = (m.reattacks || 0) + 1;
              if (m.owner && m.owner.kind === 'player' && m.reattacks === 1) {
                msg(W, `${w.name} 빗나감 감지 — 고기동 재선회 추격 개시!`, 1.8);
              }
            } else {
              m.lost = true;
            }
          }
        } else if ((m.t > 1.5 && offAng > gimbalLim) || (doTick && !hasLOS(m.pos, T.pos))) {
          m.lost = true;
        }
        if (!m.lost && m.reattacking) {
          // 지속추진 시커(QAAM): 재선회 중에도 게이트위드 플레어 낚임 판정을 유지한다(낚이면 relookT 뒤 진짜 표적으로 강제 재지정)
          if (w.sustain && w.irccm && w.irccm.type === 'GATEWIDTH') gatewidthFlareLure(W, m, T, rel, w.irccm, doTick);
          tp = m.tgt.pos; tv = m.tgt.vel; ta = ZERO;
        } else if (!m.lost) {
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
            gatewidthFlareLure(W, m, T, rel, irccm, doTick);
            tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO;
          }
          // [3] NONE (R-60M 등 비-IRCCM 구형 시커): 게이트 축소나 IIR 락온 면역 없이 플레어에 취약
          else if (irccm.type === 'NONE') {
            const fMul = (irccm && irccm.flareMul != null) ? irccm.flareMul : 1.5;
            if (doTick && T.kind) {
              const cloudCov = getCloudCoverAt(W, T.pos);
              if (cloudCov > 0.35 && rnd() < 0.14 * cloudCov) { m.lost = true; }
              const cloudFlareMul = 1 + 1.2 * cloudCov;
              for (const d of W.decoys) {
                if (d.alive && d.type === 'flare' && V.dist(d.pos, T.pos) < 1600) {
                  const dm = V.sub(d.pos, m.pos);
                  if (V.angle(dm, dir) < gimbalLim) {
                    const ch = clamp(d.heat * (1 - d.t / d.life) / (T.heat || 1) * 0.05 * fMul * cloudFlareMul, 0, 0.88) * (V.angle(dm, rel) < 25 * D2R ? 1 : 0.35);
                    if (rnd() < ch) { m.tgt = d; break; }
                  }
                }
              }
            }
            tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO;
          }
          // [4] IIR (AIM-9X / R-74 / MICA IR / IRIS-T / PL-10 / AAM-5 / QAAM): 사전 락온 시간(lockT)에 비례해 플레어 저항 상승
          else {
            const iir = isIirAim9(m);
            const fMul = (irccm && irccm.flareMul != null) ? irccm.flareMul : 0.80;
            const subGateDeg = (irccm && irccm.gateDeg) || 18;
            if (doTick && T.kind) {
              const cloudCov = getCloudCoverAt(W, T.pos);
              if (cloudCov > 0.40 && rnd() < (iir ? 0.045 : 0.11) * cloudCov) { m.lost = true; }
              const cloudFlareMul = 1 + 1.15 * cloudCov;
              for (const d of W.decoys) {
                if (d.alive && d.type === 'flare' && V.dist(d.pos, T.pos) < 1500) {
                  const dm = V.sub(d.pos, m.pos);
                  if (V.angle(dm, dir) < gimbalLim) {
                    let ch = clamp(d.heat * (1 - d.t / d.life) / (T.heat || 1) * 0.05 * cloudFlareMul, 0, 0.78) * fMul * (V.angle(dm, rel) < subGateDeg * D2R ? 1 : 0.25);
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
          const psvTrk = m.psv && typeof passiveTrackFor === 'function' ? passiveTrackFor(W, own, o, m) : null;
          const radTrk = ownerTracks(own, o);
          const psvOnly = !!psvTrk && !radTrk;
          const ownTrk = los && (radTrk || !!psvTrk) && m.blind <= 0;
          const fresh = ownTrk || dlActive;
          const lrfNow = own.kind === 'player' && typeof lrfRanging === 'function' && lrfRanging(own, o);
          const isImprecise = !lrfNow && (m.impreciseDl || (!ownTrk && dlActive && !w.linkGuide) || (own.kind === 'player' && own.radar && own.radar.sensor === 'IRST'));
          if (pa) {   // 중간유도 단절 판정(재포착 트리거)
            const tr = own.radar.tracks[o.id], sw = own.radar.mode === 'STT' && maxStt(own) === 1 && !isStt(own, o.id);
            m.cutNow = !psvTrk && !dlActive && (!own.alive || !los || m.blind > 0 || sw || !tr || (!tr.tws && !isStt(own, o.id)) || tr.age > REACQ.staleT);
          }
          if (m.blind > 0) m.blind -= 0.1;
          m.fresh = fresh;
          if (w.insCoastSarh && !m.lost) {
            // AIM-7P / R-27ER 정석 고증: STT/DTT로 발사 → 중간에 락이 끊어져 RWS/TWS가 되어도 즉시 자폭하지 않고 INS 관성 직선 비행(m.illum=false) 유지 → 표적이 시커 FOV 내일 때 STT/DTT를 다시 걸면 즉시 재포착(Re-illuminate)!
            const distNow = V.dist(m.pos, o.pos);
            const sttHeld = own.alive && los && ownerStt(own, o);
            const relToTgt = V.sub(o.pos, m.pos);
            const inSeekerFov = V.angle(relToTgt, dir) <= (w.gimbal || w.fov || 28) * D2R;
            if (sttHeld && (m.t < 1.2 || (inSeekerFov && hasLOS(m.pos, o.pos)))) {
              const wasCoasting = m._insCoasting;
              m.illum = true;
              m._insCoasting = false;
              m.lostT = 0;
              m.est = { pos: o.pos.slice(), vel: o.vel.slice() };
              if (wasCoasting && own.kind === 'player') {
                call(W, `${wpnDisplayName(own, m.type)} RE-ILLUMINATED!`, '#7dff8a');
                msg(W, `${wpnDisplayName(own, m.type)} STT/DTT 재조명 포착! 종말 유도 재개 (${(distNow / 1000).toFixed(1)}km)`, 2.0);
              }
            } else {
              if (m.illum && !sttHeld) {
                m.illum = false;
                m._insCoasting = true;
                if (own.kind === 'player' && !m._coastMsg) {
                  m._coastMsg = true;
                  msg(W, `${wpnDisplayName(own, m.type)} 락 해제 — INS 관성 직선 비행 중 (종말 전 STT/DTT 재락 시 유도 재개)`, 2.4);
                }
              }
              // 관성 비행 중에는 TWS 갱신 금지(순수 직선 외삽)
              m.fresh = false;
              if (distNow <= (w.sttWarnDist || 5500) && !m._sttPrompted && own.kind === 'player') {
                m._sttPrompted = true;
                call(W, `${wpnDisplayName(own, m.type)} COASTING — [R] RE-LOCK STT!`, '#ffd24a');
                msg(W, `${wpnDisplayName(own, m.type)} 표적 ${(distNow / 1000).toFixed(1)}km 접근! 명중시키려면 [R키]로 STT/DTT 재조명을 거십시오!`, 2.6);
              }
              if (distNow <= 2200) {
                // 표적 2.2km 이내까지 재조명이 복구되지 않으면 반능동 시커 반사파 부재로 유도 상실
                m.lost = true;
                if (own.kind === 'player') msg(W, `${wpnDisplayName(own, m.type)} 미조명 빗나감 (종말 단계 STT/DTT 재조명 필요)`, 2.2);
              }
            }
          } else if (w.manualTerminalStt && !m.lost) {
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
            const effOwn = own.alive && own.kind === 'player' ? getEffectiveRadarRanges(own, o) : { fovRad: 60 * D2R, lockR: 999999 };
            const can = own.alive && own.kind === 'player' && !own.ac.noRadar && trk && trk.age < 2 && !isStealthBlocked(own, o) && los && V.dist(o.pos, own.pos) <= effOwn.lockR && radarInScan(own, V.sub(o.pos, own.pos)) && (inStt || Rr.sttSet.length < maxStt(own));
            if (can) { if (!inStt) setStt(Rr, maxStt(own) > 1 ? Rr.sttSet.concat([o.id]) : [o.id]); m.illum = true; m.lostT = 0; if (own.kind === 'player') msg(W, wpnDisplayName(own, m.type) + ' 종말 조명 STT', 1.5); }
            else { m.lost = true; if (own.kind === 'player') msg(W, wpnDisplayName(own, m.type) + ' 종말 조명 실패 (STT 슬롯/거리/시야/트랙)', 2); }
          }
          if (sarhNow()) {
            if (los && ownerStt(own, o)) m.lostT = 0; else m.lostT += 0.1;
            if (m.lostT > 0.8) m.lost = true;
          }
          if (m.blockT > 1.0 && !pa) m.lost = true; // 지형 차단: 재추적 불가 (플레이어 ARH는 자체 레이더 재포착으로 넘어간다)
          if (w.seek === 'ARH' && own.kind === 'player' && !pa && own.radar.mode === 'STT' && maxStt(own) === 1 && !isStt(own, o.id)) m.lost = true; // STT가 다른 표적에 걸리면 데이터링크 상실
          if (own.alive && fresh && !m.lost && !dlActive && !psvOnly) {
            const rr = (typeof notchSpeed === 'function') ? notchSpeed(own.pos, o.pos, o.vel) : Math.abs(rangeRate(own.pos, own.vel, o.pos, o.vel));
            m.zeroT = rr < 5 ? m.zeroT + 0.1 : 0;
            const sigNotch = !!(o && o.sig && o.sig.active && o.sig.dopplerNotch);
            if (rnd() < notchProb(rr) * NOTCH.probMul * (w.brk || 1) || m.zeroT >= NOTCH.holdT) {
              if (sarhNow()) m.lost = true; else { m.blind = 3; m.zeroT = 0; }
            } else if (sigNotch && rnd() < 0.36 * (w.brk || 1)) {
              // 방어 빔 노치/테일슬라이드 시그니처 기동 중 도플러 필터 교란 (IRST·IR 미사일 무관)
              if (sarhNow()) m.lost = true; else { m.blind = Math.max(m.blind, 1.4); m.zeroT = 0; }
            }
          }
          if (fresh && !m.lost) {
            if (psvOnly && !dlActive) {
              m.est = { pos: V.add(o.pos, psvTrk.errVec || ZERO), vel: o.vel.slice() };   // 수동 항적: 거리 오차를 실은 추정 위치
            } else if (isImprecise) {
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
        m.dlActive = !!m.fresh;
        if (!m.fresh) {
          m.dlLostT = (m.dlLostT || 0) + dt;
          m.est.pos = V.madd(m.est.pos, m.est.vel, dt);
        } else {
          m.dlLostT = 0;
        }
        const isMicaEm = (m.type === 'mica_em' || m.type === 'mica_em_ng');
        if (w.seek === 'ARH' && !m.lost && !m.pit) {
          const want = m.cutNow || m.hold || (!m.dlActive && (m.blind > 0 || !m.fresh));
          if (isMicaEm && pa) {
            // MICA-EM / MICA-EM NG: 기존 동작 현행 유지
            if (w.insFlyout) {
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
                  if (m.owner.kind === 'player') call(W, 'PITBULL INS ACTIVE', '#ff5');
                } else {
                  m.lost = true;
                  if (m.owner.kind === 'player') call(W, 'PITBULL INS MISS', '#fa5');
                }
              }
            } else {
              if (want && !m.reacq) { m.reacq = true; m.reacqT = 0; msg(W, wpnDisplayName(m.owner, m.type) + ' 데이터링크 단절 — INS 관성 예측 비행', 2); }
              else if (!want && m.reacq) m.reacq = false;
              if (m.reacq && doTick) {
                m.reacqT += 0.1;
                const o = m.orig, ro = V.sub(o.pos, m.pos);
                if (m.reacqT > REACQ.maxT) m.lost = true;
                else if (o.alive && V.len(ro) <= w.pit && V.angle(ro, dir) <= (w.gimbal || w.fov) * D2R && hasLOS(m.pos, o.pos)) {
                  m.pit = true; m.reacq = false; m.hold = false; m.tgt = o; m.est = { pos: o.pos.slice(), vel: o.vel.slice() }; call(W, 'PITBULL RELOCK', '#ff5');
                }
              }
            }
          } else if (!isMicaEm) {
            // 일반 ARH (MICA-EM 제외): 락 상실 시 모터 유지 + INS 관성 비행하며 자체 시커 콘 내 가장 가까운 표적(적·아군 불문) 자동 재포착
            if (want && !m.reacq) {
              m.reacq = true; m.reacqT = 0;
              if (pa) msg(W, wpnDisplayName(m.owner, m.type) + ' 락 상실 — INS 비행 및 자체 레이더 최근접 표적 탐색(아군 오인 주의)', 2.4);
            } else if (!want && m.reacq && m.dlActive) {
              m.reacq = false;
            }
            if (m.reacq && doTick) {
              m.reacqT = (m.reacqT || 0) + 0.1;
              m.radiating = true;
              const fovRad = (w.gimbal || w.fov || 45) * D2R;
              const pitLim = w.pit || 12000;
              const found = findNearestRadarSeekerTarget(W, m, dir, pitLim, fovRad);
              if (found) {
                m.pit = true; m.reacq = false; m.hold = false;
                m.tgt = found; m.orig = found;
                m.est = { pos: found.pos.slice(), vel: found.vel.slice() };
                m.friendlyFireLock = !!(m.owner && found.side === m.owner.side);
                if (pa) {
                  if (m.friendlyFireLock) {
                    call(W, '⚠ MADDOG — LOCKED FRIENDLY!', '#ff4a4a');
                    msg(W, `⚠ 경고! ${wpnDisplayName(m.owner, m.type)} 자체 레이더가 아군기를 최근접 표적으로 재포착했습니다!`, 3.0);
                  } else {
                    call(W, 'PITBULL RELOCK', '#ff5');
                  }
                }
              } else if (m.reacqT > Math.max(REACQ.maxT || 12, 14)) {
                m.lost = true;
              }
            }
          }
        }
        if (w.seek === 'ARH' && !m.pit && !m.lost && V.dist(m.pos, m.est.pos) <= (w.insPitRange || w.pit)) {
          m.pit = true; m.insMode = false; m.reacq = false;
          // 데이터링크가 끊긴 상태에서 피트불 진입 시: MICA-EM은 원표적만, 그 외 ARH는 자체 시커 내 최근접 표적(적·아군 불문) 포착
          if (!m.dlActive) {
            const pitLim = (w.insPitRange || w.pit || 12000) * 1.25;
            const fovRad = (w.gimbal || w.fov || 45) * D2R;
            if (isMicaEm) {
              if (m.orig) {
                const ro = V.sub(m.orig.pos, m.pos);
                if (!m.orig.alive || V.len(ro) > pitLim || V.angle(ro, dir) > fovRad || !hasLOS(m.pos, m.orig.pos)) {
                  m.lost = true;
                }
              }
            } else {
              const found = findNearestRadarSeekerTarget(W, m, dir, pitLim, fovRad);
              if (found) {
                m.tgt = found; m.orig = found;
                m.est = { pos: found.pos.slice(), vel: found.vel.slice() };
                m.friendlyFireLock = !!(m.owner && found.side === m.owner.side);
                if (m.friendlyFireLock && m.owner.kind === 'player') {
                  call(W, '⚠ PITBULL LOCKED FRIENDLY!', '#ff4a4a');
                }
              } else {
                m.lost = true;
              }
            }
          }
          if (!m.lost && !m.friendlyFireLock && m.owner.kind === 'player') call(W, 'PITBULL', '#ff5');
        }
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
        if (!(m.passiveHoj && m.hojMode)) m.radiating = true;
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
            // 실제 EW(거리별 감쇄 + RPVGO 거리·속도 게이트 이탈) + 확률 기반 HOJ(Home-on-Jam) 판정
            // [ESM vs EMCON 분리]: 플레이어는 BARRAGE/SPOT/ESM, 적기는 BARRAGE/SPOT/EMCON 사용
            const isEnemyMsl = !(m.owner.kind === 'player' || m.owner.kind === 'wingman');
            const isRadarSeek = (w.seek === 'ARH' || w.seek === 'SARH');
            let jamSrc = isRadarSeek ? (isEnemyMsl ? findActiveJammerSource(W, m.pos, m.orig) : null) : null;
            // 플레이어 미사일도 적기의 능동 재밍(ewActive/jamT: BARRAGE/SPOT)을 정상 인식하도록 보강
            if (!isEnemyMsl && isRadarSeek && !jamSrc) {
              const je = (m.hojTgt && m.hojTgt.alive) ? m.hojTgt : m.orig;
              if (je && je.alive && (je.ewActive || (je.jamT || 0) > 0) && je.ewMode !== 'EMCON') {
                const em = je.ewMode === 'SPOT' ? 'SPOT' : 'BARRAGE';
                const ecfg = EW_MODES[em] || EW_MODES.BARRAGE;
                const dJe = V.dist(m.pos, je.pos);
                const eEff = clamp(1 - Math.pow(clamp(dJe / Math.max(1, ecfg.range), 0, 1), ecfg.falloffPow), 0.12, 1.0);
                jamSrc = { ent: je, pos: je.pos, dist: dJe, range: ecfg.range, burnThrough: ecfg.burnThrough, jamEff: eEff, mode: em, coneDeg: ecfg.coneDeg, hojDetectBase: ecfg.hojDetectBase, isEscort: false };
              }
            }
            const aesaJammedEnemy = !isEnemyMsl && m.orig && m.orig.aesaJammed;
            const ecmJammed = isRadarSeek && (!!jamSrc || aesaJammedEnemy) && !isIepwsActiveOn(m.orig);
            const jamEff = jamSrc ? (jamSrc.jamEff || 0.5) : (aesaJammedEnemy ? 0.75 : 0);
            const burnThroughR = calcBurnThroughRange(w, jamSrc);
            const distToTgtNow = V.dist(m.pos, m.tgt.pos);
            const canHoj = missileSupportsHoj(w);
            // 재밍 중단 시 분기: 멀티플레이(ESM 즉각 회피) vs 싱글플레이(적 EMCON 시 ARH 능동 복귀/재탐색, 플레이어 ESM 시 시커 거리 판정)
            if (m.wasHojMode && !ecmJammed && distToTgtNow > burnThroughR) {
              m.hojMode = false;
              m.wasHojMode = false;
              m.passiveHoj = false;
              m.hojTgt = null;
              m._hojRollMode = null;
              if (W.isMultiplayer) {
                // [멀티플레이 ESM 회피]: 번스루 바깥에서 ESM 전환 시 HOJ 락 즉시 해제
                m.lost = true;
              } else if (!isEnemyMsl) {
                // [싱글플레이 적 EMCON]: 적이 재밍을 꺼도 ARH는 즉시 소멸하지 않고 능동 복귀 또는 INS 재탐색(reacq)으로 전환!
                if (w.seek === 'ARH') {
                  const o = m.orig;
                  const ro = o && o.alive ? V.sub(o.pos, m.pos) : null;
                  const pitLim = (w.insPitRange || w.pit || 12000);
                  if (o && o.alive && V.len(ro) <= pitLim && V.angle(ro, dir) <= (w.gimbal || w.fov) * D2R && hasLOS(m.pos, o.pos)) {
                    m.tgt = o;
                    m.pit = true;
                    m.radiating = true;
                    m.est = { pos: o.pos.slice(), vel: o.vel.slice() };
                    if (m.owner.kind === 'player') call(W, 'HOJ→ARH ACTIVE', '#ff5');
                  } else if (o && o.alive) {
                    m.tgt = o;
                    m.pit = false;
                    m.reacq = true;
                    m.hold = true;
                    m.reacqT = 0;
                    m.est = { pos: o.pos.slice(), vel: o.vel.slice() };
                    if (m.owner.kind === 'player') msg(W, wpnDisplayName(m.owner, m.type) + ' 적 EMCON — INS 능동 재탐색 전환', 2);
                  } else {
                    m.lost = true;
                  }
                } else {
                  // SARH는 자체 능동 시커가 없으므로 모기 STT 조명이 없으면 락 상실
                  if (!(m.owner && m.owner.alive && m.orig && isStt(m.owner, m.orig.id))) m.lost = true;
                  else m.radiating = true;
                }
              } else {
                // [싱글플레이 플레이어 ESM]: 번스루 바깥에서 ESM 전환 시 적 ARH가 자체 시커(pit) 사거리 안이면 능동 복귀(노칭 가능), 밖이면 락 해제
                const pitLim = (w.pit || 10000);
                if (w.seek === 'ARH' && distToTgtNow <= pitLim) {
                  m.radiating = true;
                } else {
                  m.lost = true;
                }
              }
            } else if (ecmJammed && distToTgtNow > burnThroughR) {
              const curModeKey = (jamSrc && jamSrc.mode) || 'AESA';
              // 확률 기반 HOJ 전환: 최신 DRFM 재머(특히 SPOT)는 미사일이 속고 있는지조차 모르게 RPVGO 기만 (수동 패시브 HOJ 발사는 유지)
              if (m.passiveHoj) {
                m._hojRollMode = curModeKey;
                m._hojDetected = true;
              } else if (m._hojRollMode !== curModeKey) {
                m._hojRollMode = curModeKey;
                const hojBase = (jamSrc && jamSrc.hojDetectBase != null) ? jamSrc.hojDetectBase : 0.30;
                const hojProb = canHoj ? clamp(hojBase * (0.65 + 0.55 * jamEff), 0, 0.75) : 0;
                m._hojDetected = rnd() < hojProb;
              }
              if (m._hojDetected) {
                m.hojMode = true;
                m.wasHojMode = true;
                m.rpvgoT = 0;
                if (jamSrc && jamSrc.ent && jamSrc.ent.alive && V.angle(V.sub(jamSrc.pos, m.pos), dir) < 48 * D2R) {
                  m.hojTgt = jamSrc.ent;
                  m.tgt = jamSrc.ent;
                }
              } else {
                // RPVGO (Range-Velocity Gate Pull-Off): 미사일이 속고 있는지 모른 채 거리·속도 게이트가 서서히 이탈
                m.hojMode = false;
                m.rpvgoT = (m.rpvgoT || 0) + (doTick ? 0.1 : dt) * (0.75 + 1.05 * jamEff);
                if (m.rpvgoT * 145 * jamEff > 460 && doTick && rnd() < 0.25 * jamEff) {
                  m.lost = true; // 게이트 완전 이탈 시 락 상실
                }
              }
            } else {
              // 번스루(Burn-through) 이내 진입: 능동/반능동 레이더가 재밍을 뚫고 정상 정밀 추적으로 복귀
              if (m.hojMode && m.passiveHoj) {
                m.passiveHoj = false;
                m.radiating = true;
                if (m.owner && m.owner.kind === 'player') call(W, 'BURN-THROUGH ARH', '#ff5');
              }
              m.hojMode = false;
              m.hojTgt = null;
              m.rpvgoT = Math.max(0, (m.rpvgoT || 0) - dt * 2.5);
            }
            // PITBULL도 노칭 가능 (단, HOJ 모드에서는 재밍 전파 방위각을 직접 역추적하므로 노칭 면제)
            if (!m.lost && doTick && m.tgt.kind && !m.hojMode) {
              const rrp = (typeof notchSpeed === 'function') ? notchSpeed(m.pos, m.tgt.pos, m.tgt.vel) : Math.abs(V.dot(m.tgt.vel, V.norm(V.sub(m.tgt.pos, m.pos))));
              m.zeroP = rrp < 5 ? (m.zeroP || 0) + 0.1 : 0;
              const sigNotchP = !!(m.tgt && m.tgt.sig && m.tgt.sig.active && m.tgt.sig.dopplerNotch);
              const notchP = notchProb(rrp) * NOTCH.probMul + (sigNotchP ? 0.24 : 0);
              if (rnd() < notchP || m.zeroP >= NOTCH.holdT) {
                const isMicaEmPit = (m.type === 'mica_em' || m.type === 'mica_em_ng');
                if (w.seek === 'ARH' && !isMicaEmPit) {
                  // PITBULL 노칭 시 즉시 영구 소실 대신 INS + 자체 시커 재탐색(적·아군 최근접 표적 재포착)으로 전환
                  m.pit = false;
                  m.reacq = true;
                  m.hold = true;
                  m.reacqT = 0;
                  m.zeroP = 0;
                } else {
                  m.lost = true;
                }
              }
            }
            if (!m.lost) {
              const trackEnt = (m.hojMode && m.hojTgt && m.hojTgt.alive) ? m.hojTgt : m.tgt;
              if (!m.hojMode && m.rpvgoT > 0.05 && jamEff > 0) {
                // RPVGO 위장 표적 위치(거리 게이트 이탈) 및 속도(도플러 속도 게이트 이탈) 생성
                const losU = V.norm(V.sub(trackEnt.pos, m.pos));
                const sideU = V.norm(V.cross(losU, [0, 1, 0])) || [1, 0, 0];
                const signR = (m.id % 2 === 0) ? 1 : -1;
                const rangePull = clamp(m.rpvgoT * 145 * jamEff, 0, 520);
                const velPull = clamp(m.rpvgoT * 85 * jamEff, 0, 260);
                tp = V.madd(V.madd(trackEnt.pos, losU, rangePull * 0.72), sideU, signR * rangePull * 0.58);
                tv = V.madd(V.madd(trackEnt.vel, losU, -velPull * 0.75), sideU, signR * velPull * 0.45);
                ta = ZERO;
              } else {
                tp = trackEnt.pos; tv = trackEnt.vel; ta = trackEnt.acc || ZERO;
              }
            }
          }
        }
      }
    }
  }
  // 추진 상태 선계산: 고체 로켓 모터는 락 상실 시에도 연소 유지 (MICA-EM만 현행 유지), 중국 교리 m.spdMul 반영
  const rhoM = dens(m.pos[1]), machM = spd / soundSpd(m.pos[1]);
  const isMicaEmThrust = (m.type === 'mica_em' || m.type === 'mica_em_ng');
  m.noThrust = isMicaEmThrust ? !!(pa && m.reacq && !m.pit) : false;
  const dpRefPos = (m.orig && m.orig.alive) ? m.orig.pos : (m.est && m.est.pos) ? m.est.pos : tp;
  const distToTgtDp = dpRefPos ? V.dist(m.pos, dpRefPos) : null;
  const spdMulEff = (m.spdMul && Number.isFinite(m.spdMul)) ? m.spdMul : 1.0;
  const thrustN = (m.noThrust ? 0
    : w.dualPulse ? stepDualPulse(m, w, machM, distToTgtDp, dt)
    : w.ductedRocket ? stepDuctedRocket(W, m, w, machM, m.pos[1], distToTgtDp, dt)
    : w.sustain ? sustainThrustN(m, w, spd, rhoM, machM)
    : missileThrustN(w, m.t, m.pos[1])) * spdMulEff;
  m.thrustN = thrustN;
  m.burning = thrustN > 0;
  // 지속추진형은 TVC·오프보어사이트 급선회를 부스트 구간(boostT)에만 허용하고, 이후에는 공력 한계로 선회한다
  const boostLive = w.sustain ? (m.burning && m.t < (w.boostT || 0)) : m.burning;
  const mm = missileMassFor(m);
  if (w.dualPulse && m.p2Ignited && !m._p2FxDone) {
    m._p2FxDone = true;
    W.fx.push({ type: 'sigSnap', pos: m.pos.slice(), t: 0, dur: 0.35, r0: 1.5, r1: 12 });
  }
  if (w.ductedRocket && m._ramRelightFx) {
    m._ramRelightFx = false;
    if (W && W.fx) W.fx.push({ type: 'sigSnap', pos: m.pos.slice(), t: 0, dur: 0.32, r0: 1.5, r1: 11 });
  }
  if (w.ductedRocket && m._ramStallFx) {
    m._ramStallFx = false;
    if (W && W.fx) W.fx.push({ type: 'sigSnap', pos: m.pos.slice(), t: 0, dur: 0.28, r0: 1.0, r1: 7 });
  }
  const tvcActive = !!(w.tvc && boostLive);
  m.tvcActive = tvcActive;
  const rhoRef4k = dens(4000);
  const aeroAltGMul = (tvcActive || m.pos[1] <= 4000) ? 1.0 : clamp(Math.pow(clamp(rhoM / rhoRef4k, 0.12, 1.0), 0.34), 0.58, 1.0);
  m.aeroAltGMul = aeroAltGMul;
  m.curGmax = (tvcActive ? w.gmax : (w.aeroGmax != null ? w.aeroGmax : w.gmax)) * aeroAltGMul;

  // 기동: 평시에는 TPNG(참비례항법) + 초저공 멀티패스 반사 왜곡을 적용하고, 재밍 시에는 각도 변화율 기반 순수 비례항법(HOJ)으로 전환
  let a = ZERO; m.la = 0;
  if (tp) {
    // ADFX-02 3페이즈 ECM 포드: 후방·측면 접근 미사일의 조준점을 기체 옆으로 흘려보냄 (락온 자체는 허용)
    if (m.orig && m.orig.isAdfx02 && isIepwsRearDeflect(m.pos, m.orig)) tp = iepwsDeflectAim(W, m, tp, m.orig);
    const isRadarMsl = (w.seek === 'ARH' || w.seek === 'SARH');
    const isEnemyMsl = !(m.owner.kind === 'player' || m.owner.kind === 'wingman');
    const useHoj = !!(isRadarMsl && m.hojMode && !isIepwsActiveOn(m.orig));

    const effTp = isRadarMsl ? applyMultipathOffset(W, m, tp, (useHoj && m.hojTgt) || m.tgt || m.orig) : tp;
    if (m.reattacking) {
      // QAAM 재선회 추격 기동: 표적 방향으로 최대 횡가속(TVC/공력 G한계)을 인가해 180° 급선회 복귀
      const toT = V.norm(V.sub(effTp, m.pos));
      const perp = V.sub(toT, V.mul(dir, V.dot(toT, dir)));
      const turnAxis = V.len(perp) > 1e-4
        ? V.norm(perp)
        : (Math.abs(dir[1]) < 0.9 ? V.norm(V.cross(dir, [0, 1, 0])) : [1, 0, 0]);
      a = V.mul(turnAxis, m.curGmax * G0);
    } else if (useHoj) {
      // HOJ: 거리·폐쇄속도 미상 수동 방위 추적(0.68x 기동 효율 + 각도 지터) -> 고속 횡기동으로 회피 여지 증가, EW 소등 시 락 해제
      a = V.mul(guideHoj(m, effTp, w.apnN || 4, dt), 0.68);
      if (isEnemyMsl && (m.hojTgt === W.player || m.tgt === W.player)) {
        W.playerHojThreat = true;
      }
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
    // 연소 연동 TVC: 모터가 연소 중(m.burning)일 때만 TVC 최대 G 및 오프보어 선회율 발휘, 연소 종료 후 고고도 공력 감쇠 한계로 전환
    let turn = tvcActive ? w.turn : ((w.aeroTurn != null ? w.aeroTurn : w.turn) * aeroAltGMul);
    let gm = m.curGmax;
    if (w.boostT && boostLive) {
      if (w.dualPulse && m.pulsePhase === 'P2') {
        const p2Frac = clamp(1 - (m.pulseT || 0) / Math.max(0.5, w.dualPulse.p2Dur), 0, 1);
        turn += ((w.turnL || w.turn) - turn) * (0.65 * p2Frac + 0.35);
      } else if (m.t < w.boostT) {
        const k = 1 - m.t / w.boostT;
        turn += ((w.turnL || w.turn) - turn) * k;
      }
    }
    const amax = Math.min(turn * D2R * spd, gm * G0);
    if (w.boostT && boostLive) { // 오프보어사이트 연소 중 TVC: 시선각 오차가 크면 최대 선회율로 표적 방향으로 즉시 꺾음
      const los = V.norm(V.sub(tp, m.pos)), h = V.angle(los, dir), wg = clamp((h - 6 * D2R) / (25 * D2R), 0, 1);
      if (wg > 0) { const perp = V.sub(los, V.mul(dir, V.dot(los, dir))), pl = V.len(perp); if (pl > 1e-6) a = V.add(V.mul(a, 1 - wg), V.mul(perp, (amax * wg) / pl)); }
    }
    const al = V.len(a); if (al > amax) a = V.mul(a, amax / al);
    if (w.btt) a = applyBankToTurn(m, w, a, dir, spd, rhoM, dt);
    m.la = Math.min(V.len(a), amax);
  } else if (w.btt) {
    applyBankToTurn(m, w, ZERO, dir, spd, rhoM, dt);
  }
  // 추진: 연소 중에는 현재 펄스/단 추력/실제 잔여 질량, 코스트에는 1/2 ρv²CdA + 선회 유도손실 + 중력 위치에너지(-G0·dir_y) 상시 반영.
  const keDragMul = (m.keDragCutT && m.t < m.keDragCutT) ? 0.72 : 1.0;
  const spdDragRelief = spdMulEff > 1.0 ? (1 / Math.sqrt(spdMulEff)) : 1.0;
  const dragN = 0.5 * rhoM * spd * spd * missileCd(w, machM) * missileArea(w) * keDragMul * spdDragRelief;
  const turnDragN = mm * w.turnLoss * m.la;
  spd += ((thrustN - dragN - turnDragN) / mm - G0 * dir[1]) * dt;
  spd = Math.max(spd, 0);
  m.vel = V.mul(V.norm(V.add(V.mul(dir, spd), V.mul(a, dt))), spd);
  if (m.lost || !tp) m.vel[1] -= G0 * dt;
  m.pos = V.madd(m.pos, m.vel, dt);
  m.pathM = (m.pathM || 0) + spd * dt;   // 누적 비행거리(지속추진형의 사거리 한도 판정)
  if (((m.t * 20) | 0) !== (((m.t - dt) * 20) | 0)) { m.trail.push(m.pos.slice()); if (m.trail.length > 50) m.trail.shift(); }

  // 직격/근접신관: 상대운동 선분 최근접점 (INS 자체 시커가 아군기를 오인 포착한 경우 아군기도 신관 풀에 포함)
  const pool = m.owner.side === 0 ? [...W.bombers, ...W.escorts] : [W.player, ...(W.wingmen || []).filter((w) => w.alive), ...(W.patrols || []).filter((p) => p.alive), ...(W.mission === 8 && W.carrier && W.carrier.alive ? [W.carrier] : [])];
  if (m.friendlyFireLock && m.tgt && m.tgt.alive && !pool.includes(m.tgt)) pool.push(m.tgt);
  // 마이크로파탄(w.hpmAttachR, XFA-33A HPM): 직격 피해 · 폭발이 없다 — 시커가 잡은 적 항공기가 hpmAttachR 안에 들어오면 그 기체에 부착한다(sp_weapons.js hpmTryAttach). 다른 미사일은 이 분기를 타지 않는다
  if (w.hpmAttachR && typeof hpmTryAttach === 'function' && hpmTryAttach(W, m, pool)) return;
  for (const A of pool) {
    if (!A.alive) continue;
    const d0 = V.sub(V.madd(A.pos, A.vel, -dt), p0), vr = V.sub(A.vel, m.vel);
    const sc = segClosest(d0, vr, dt);
    const R = A.radius + (m.owner.kind === 'player' ? 8 : 0);
    if (sc.dist < R && w.hpmAttachR) {   // HPM: 탄두 없음 — 부착하지 못한 채 기체에 닿으면 피해 없이 사라진다
      m.alive = false;
      if (W.fx && W.fx.length < 480) W.fx.push({ type: 'sigSnap', pos: m.pos.slice(), t: 0, dur: 0.5, r0: 4, r1: 40, col: [200, 150, 255] });
      return;
    }
    // 항공기는 탄두가 기체에 닿아야 명중(기총과 같은 형상 판정), 그 밖의 대상은 구 판정. HPM 은 위의 부착 규칙대로
    const zone = (!w.hpmAttachR && typeof hitShapeTest === 'function' && sc.dist < 90) ? hitShapeTest(A, p0, m.vel, dt, 0) : null;
    if (zone === null ? sc.dist < R : !!zone) {
      m.alive = false; W.fx.push({ type: 'boom', pos: zone ? hitZoneWorld(A, zone) : m.pos.slice(), t: 0 });
      const isFriendlyHit = !!(m.owner && A.side === m.owner.side);
      const dmg = isFriendlyHit ? 75 : (m.owner.side === 0 ? missileHitDmgVsAir(m, A) : (A === W.carrier ? 240 : MISSILE_DMG_VS_PLAYER[0] + rnd() * (MISSILE_DMG_VS_PLAYER[1] - MISSILE_DMG_VS_PLAYER[0])));
      const hitSrc = (isFriendlyHit ? '[아군 오인 피격] ' : '') + wpnDisplayName(m.owner, m.type) + (w.seek === 'IR' ? ' (IR)' : w.seek === 'SARH' ? ' (SARH, 발사기 STT 유지)' : ' (ARH)');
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
      // 적외선 유도탄은 고정익이면 기존 배기부 피해 규칙을 쓴다(헬기에는 그 규칙이 없어 닿은 부위를 쓴다)
      W._hitZone = (w.seek !== 'IR' || (A.ac && A.ac.isHeli)) ? zone : null;
      if (m.owner.kind === 'wingman') wingHurt(W, A, dmg, hitSrc, m.owner, p0, m.vel);
      else {
        const pl = m.owner.kind === 'player';
        const mCred = pl
          ? { by: 'player', type: m.type }
          : {
              by: (m._fromRemote || (m.owner && m.owner.isRemotePlayer)) ? 'remote_player' : 'ai',
              fromRemoteMp: !!(m._fromRemote || (m.owner && m.owner.isRemotePlayer)),
              attackerCallsign: m.owner ? (m.owner.callsign || m.owner.name || (ENEMY_TYPES[m.owner.code] && ENEMY_TYPES[m.owner.code].name) || 'AI BANDIT') : 'AI BANDIT',
              attackerTeam: (m.owner && m.owner.mpBotTeam) || null,
              type: m.type,
            };
        if (A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, m.vel).ok) {
          hurt(W, A, dmg, hitSrc, mCred, p0, m.vel);
          return;
        }
        if (pl) recordPlayerDmg(A, m.type, dmg);
        hurt(W, A, dmg, hitSrc, mCred, p0, m.vel);
      }
      W._hitZone = null;
      if (m.owner.kind === 'player') { // 명중 피드백
        if (W.stats && W.stats.hits) W.stats.hits.aam++;
        recordHitFeedback(W, { kill: !A.alive });
        if (A.alive) {
          const tgtLabel = A.callsign || (A.ace ? A.callsign : A.kind === 'bomber' ? '폭격기' : '호위기');
          const hasValidHp = Number.isFinite(A.hp) && Number.isFinite(A.hpMax) && A.hpMax > 0;
          if (W.isMultiplayer && (A.isRemotePlayer || !hasValidHp)) {
            msg(W, `HIT - ${tgtLabel}`, 2.5);
          } else if (hasValidHp) {
            msg(W, `HIT - ${tgtLabel} 잔여 ${clamp(Math.round((A.hp / A.hpMax) * 100), 0, 100)}%`, 3);
          } else {
            msg(W, `HIT - ${tgtLabel}`, 2.5);
          }
        }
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
  if (m.pos[1] < terrainH(m.pos[0], m.pos[2])) {
    m.alive = false; W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
    if (m.owner && m.owner.kind !== 'player' && m.orig === W.player && W.player && W.player.alive && W.player._multipathActive) {
      if (!W.mpBonusPopups) W.mpBonusPopups = [];
      W.mpBonusPopups.push({ label: '🌊 멀티패스 미사일 회피', pts: 80, col: '#55d8ff', t: 0, dur: 2.5 });
      call(W, '🌊 MULTIPATH EVADE! 적 미사일 지면 추락 (+80 PT)', '#55d8ff');
    }
    missMsg('지면 충돌'); return;
  }
  // 도시 빌딩숲 미사일 물리 충돌 판정 (빌딩 뒤로 꺾거나 멀티패스로 적 미사일 자폭 유도)
  const bldsM = (typeof window !== 'undefined' && Array.isArray(window._activeMpCityBuildings)) ? window._activeMpCityBuildings : null;
  if (bldsM && bldsM.length && m.pos[1] < 540) {
    for (let bi = 0; bi < bldsM.length; bi++) {
      const b = bldsM[bi];
      if (m.pos[1] <= b.h && Math.abs(m.pos[0] - b.x) <= b.hw + 3 && Math.abs(m.pos[2] - b.z) <= b.hd + 3) {
        m.alive = false;
        W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
        if (typeof window !== 'undefined' && window.SFX && W.player && W.player.pos) {
          window.SFX.playExplosion(V.dist(W.player.pos, m.pos), false);
        }
        if (m.owner && m.owner.kind !== 'player' && m.orig === W.player && W.player && W.player.alive) {
          if (!W.mpBonusPopups) W.mpBonusPopups = [];
          W.mpBonusPopups.push({ label: '🏙 빌딩 차폐 미사일 회피', pts: 80, col: '#7dff8a', t: 0, dur: 2.5 });
          call(W, '🏙 BUILDING SHIELD! 적 미사일 빌딩 충돌 (+80 PT)', '#7dff8a');
        }
        missMsg('빌딩 충돌');
        return;
      }
    }
  }
  if (w.sustain && (m.pathM || 0) > w.sustain.maxPathM) {   // 지속추진형: 비행거리 한도 초과 시 자폭
    m.alive = false; W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
    missMsg('사거리 한계 자폭'); return;
  }
  const motorExhausted = w.sustain ? false : w.dualPulse ? (m.pulsePhase === 'DONE')
    : w.ductedRocket ? (m.ramState === 'DONE' || (m.ramState === 'FLAMEOUT' && machM < (w.ductedRocket.relightMinMach || 1.65) * 0.72))
    : (m.t > w.burn);
  if (m.t > w.life || (motorExhausted && spd < w.minMach * soundSpd(m.pos[1]))) { m.alive = false; missMsg(m.lost ? '유도 상실 후 소실' : '에너지 소진'); return; }
  if (m.lost && !m.lostMsg && m.owner.kind === 'player') { m.lostMsg = 1; msg(W, wpnDisplayName(m.owner, m.type) + ' 유도 상실', 2); }
}

function chaffSeduce(W, m, dir, doTick, fov) {
  if (!doTick || !m.tgt.kind) return;
  const fd = fov == null ? 40 : fov;
  const T = m.tgt, rel = V.sub(T.pos, m.pos), rr = rangeRate(m.pos, m.vel, T.pos, T.vel);
  const g6EwChaff = (T && T.kind === 'player' && T.gen6Trait && T.gen6Trait.mods && T.gen6Trait.mods.jamMul) ? T.gen6Trait.mods.jamMul : 1.0;
  const jamSrcC = findActiveJammerSource(W, m.pos, m.orig);
  const inJam = !!jamSrcC;
  const isEnemyChaffMsl = !(m.owner && (m.owner.kind === 'player' || m.owner.kind === 'wingman'));
  // RPVGO 기만 중(비-HOJ 또는 미탐지 DRFM) 거리 감쇄 반영 채프 유인 배율 + 초저공/빌딩 멀티패스 채프 시너지(×2.4)
  const rpvgoChaffMul = (inJam && isEnemyChaffMsl && !m.hojMode) ? (1 + 1.8 * (jamSrcC.jamEff || 0.5)) : 1.0;
  const mpEnvC = getMultipathEnv(W, T);
  const mpChaffSynergy = mpEnvC.active ? 2.4 : 1.0;
  const jamMul = (inJam ? (isEnemyChaffMsl ? JAM.enemyChaffMul : JAM.allyChaffMul) : 1) * g6EwChaff * rpvgoChaffMul * mpChaffSynergy;
  for (const d of W.decoys) if (d.alive && d.type === 'chaff' && V.dist(d.pos, T.pos) < 800 && V.angle(V.sub(d.pos, m.pos), dir) < fd * D2R) {
    if (V.angle(V.sub(d.pos, m.pos), rel) < 10 * D2R && rnd() < (0.02 + (Math.abs(rr) < 60 ? 0.12 : 0)) * (T.kind === 'player' ? CHAFF.player : CHAFF.enemy) * ((m.w && m.w.chaffMul) || 1) * jamMul) { m.tgt = d; return; }
  }
}


// 포탑별 활공폭탄 격추 판정 (폭탄마다 한 번 정해지고 유지된다)
function ciwsCanKillGlide(m, key, ciwsMul) {
  const rolls = m._ciwsRolls || (m._ciwsRolls = {});
  if (rolls[key] === undefined) rolls[key] = rnd() < CIWS_GLIDE.pkBase + CIWS_GLIDE.pkPerMul * ciwsMul;
  return rolls[key];
}
function stepBullet(W, b, dt) {
  b.t += dt; const p0 = b.pos.slice();
  const mpSurfT = (b.side === 0 && typeof getMpEnemySurfaceTargets === 'function') ? getMpEnemySurfaceTargets(W) : [];
  if (!b.isPlsl && !b.isPulseLaser) {
    if (typeof stepBallisticVelocity === 'function') {
      stepBallisticVelocity(b.vel, b.pos, b, dt, W && W.env && W.env.windVec);
    } else if (!b.noGravity) {
      b.vel[1] -= G0 * dt;
    }
  }
  b.pos = V.madd(b.pos, b.vel, dt);
  if (W.hpmAtt && W.hpmAtt.length && typeof hpmBulletHit === 'function' && hpmBulletHit(W, b, p0, dt)) return;   // 표적에 부착한 HPM은 어느 쪽 기총탄이든 맞으면 HP가 깎인다
  if (b.isPlsl && !b._cloudAttened && b.pos[1] >= 2600 && b.pos[1] <= 4600 && (W.weather === 'overcast' || W.weather === 'storm' || W.weather === 'rain')) {
    const atten = (typeof RAVEN_PLSL_SPEC !== 'undefined' && RAVEN_PLSL_SPEC.cloudAtten) || 0.45;
    b.dmg *= atten;
    b._cloudAttened = true;
  }
  // 적 CIWS 탄막(b.isCiws === true)만 비행 중인 미사일(AGM/하푼/Kh-35/Kh-31P/Kh-69/Kh-59/Kh-29)과 활공폭탄(W.sdbs)을 요격 가능!
  // 일반 대공포(AAG)는 요격하지 못하며, CIWS도 자유낙하 계열 폭탄(W.bombs)은 요격하지 못한다.
  if (b.side === 1 && b.isCiws) {
    const interceptPool = [...(W.ashms || []), ...(W.kh31ps || []), ...(W.kh69s || []), ...(W.agms || []), ...(W.kh59s || []), ...(W.kh29s || []), ...(W.sdbs || [])];
    for (const m of interceptPool) {
      if (!m.alive) continue;
      const d0 = V.sub(V.madd(m.pos, m.vel, -dt), p0), sc = segClosest(d0, V.sub(m.vel, b.vel), dt);
      const ciwsMul = (m.spec && m.spec.ciwsInterceptMul != null) ? m.spec.ciwsInterceptMul : 1.0;
      const isGlide = !!(W.sdbs && W.sdbs.includes(m));
      if (sc.dist < ((m.hitRadius || 2.5) + 2.0) * (isGlide ? 1.0 : ciwsMul)) {
        let dmg = b.dmg;
        if (isGlide) {
          if (!ciwsCanKillGlide(m, b.ciwsKey || b.src, ciwsMul)) continue;
          if (m.hpMax == null) m.hpMax = m.hp == null ? 105 : m.hp;
          dmg = m.hpMax / CIWS_GLIDE.killHits + 0.01;
        } else if (ciwsMul < 1.0 && rnd() > ciwsMul) continue;
        b.alive = false;
        m.hp = (m.hp == null ? 105 : m.hp) - dmg;
        if (m.hp <= 0) {
          m.alive = false;
          if (W.stats && W.stats.interceptedByEnemy) {
            if (isGlide || m.type === 'kh31p' || m.type === 'kh69' || m.type === 'jassm' || m.type === 'cheonryong' || m.type === 'taurus' || m.type === 'slamer' || m.type === 'sdb') W.stats.interceptedByEnemy.agm++;
            else W.stats.interceptedByEnemy.ashm++;
          }
          W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
          msg(W, `${m.name} ${isGlide ? '활공폭탄' : '미사일'}이 적 CIWS 탄막에 요격당했습니다!`, 2.5);
        }
        return;
      }
    }
  }
  // 아군 AWACS 기지 CIWS 탄막 및 플레이어 수동 기총: 접근 중인 적 미사일 + 유도 폭탄 직접 요격! (무유도 폭탄은 요격 불가)
  if (b.side === 0) {
    const guidedBombs = (W.bombs || []).filter((bm) => bm && bm.alive && isGuidedBombObj(bm));
    const fPool = b.isFriendlyBaseCiws
      ? [...(W.kh47s || []), ...(W.ashms || []), ...(W.kh31ps || []), ...(W.kh69s || []), ...(W.sdbs || []), ...(W.agms || []), ...(W.kh59s || []), ...(W.kh29s || []), ...guidedBombs]
      : [...(W.sdbs || []), ...guidedBombs];
    for (const m of fPool) {
      if (!m || !m.alive) continue;
      if (m.owner === W.player || (m.owner && m.owner.team && m.owner.team === W.mpTeam)) continue;
      const d0 = V.sub(V.madd(m.pos, m.vel || [0, 0, 0], -dt), p0), sc = segClosest(d0, V.sub(m.vel || [0, 0, 0], b.vel), dt);
      if (sc.dist < (m.hitRadius || 2.8) + (b.isFriendlyBaseCiws ? 5.2 : 4.0)) {
        b.alive = false;
        m.hp = (m.hp == null ? 75 : m.hp) - (b.mslDmg || b.dmg || 35);
        if (m.hp <= 0) {
          m.alive = false;
          const isNuke = isNukeBombObj(m);
          W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: isNuke || m.type === 'kh47' });
          const refPos = (b.isFriendlyBaseCiws && W.mpBaseAa && W.mpBaseAa.pos) ? W.mpBaseAa.pos : (W.player ? W.player.pos : p0);
          const dInt = V.dist(refPos, m.pos);
          if (typeof window !== 'undefined' && typeof window.mpRecordTelemetryEvent === 'function') {
            window.mpRecordTelemetryEvent('intercept', {
              method: b.isFriendlyBaseCiws ? 'CIWS' : 'GUN',
              distM: dInt,
              isNuke,
            });
          }
          if (m.mpBombId && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendWeaponIntercepted === 'function') {
            window.MP_NET.sendWeaponIntercepted(m.mpBombId, isNuke, m.name || m.type || '유도폭탄');
          }
          if (isNuke) {
            msg(W, `☢ [SDI] ${b.isFriendlyBaseCiws ? `기지 CIWS(${b.src || 'CIWS'})` : '기총 수동 사격'}으로 낙하 중인 핵폭탄(${m.name || 'B61'})을 공중 요격했습니다!`, 4.0);
          } else {
            msg(W, `🛡 ${b.isFriendlyBaseCiws ? `기지 CIWS(${b.src || 'CIWS'})` : '수동 기총'}이(가) ${m.name || '유도무장'}을(를) 격추했습니다! (${Math.round(dInt)}m)`, 2.5);
          }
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
      ...W.bombers, ...W.escorts, ...W.ground, ...mpSurfT,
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
        if (b.wing) {
          wingHurt(W, T, sDmg * (b.wingMul != null ? b.wingMul : 1.0), 'GAU-8/A 30mm HEI (윙맨)', b.wing, hitPos, b.vel);
        } else {
          recordPlayerDmg(T, 'gun', sDmg);
          hurt(W, T, sDmg, b.src || 'GAU-8/A 30mm 고폭소이탄(HEI 광역)', { by: 'player', type: 'gun' }, hitPos, b.vel);
          if (!T.friendly) W.gunHitT = W.t;
        }
      }
    }
    if (is105 && bestAffTag && !directTarget) {
      call(W, `105MM [${b.shellMode || 'HE'}] — ${bestAffTag}`, (b.shellMode === 'HEAT') ? '#55ffff' : '#ff9a3c');
    }
  };

  const pool = b.side === 0
    ? [
        ...W.bombers, ...W.escorts, ...W.ground, ...mpSurfT,
        ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
        ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
        ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
        ...W.allies
      ]
    : [W.player, ...(W.wingmen || []).filter((w) => w.alive), ...(W.patrols || []).filter((p) => p.alive), ...(W.mission === 8 && W.carrier && W.carrier.alive ? [W.carrier] : [])];
  const classifyGunTarget = (T) => {
    if (!T) return 'softGnd';
    if (T.isSurface) return 'armor';
    if (T.kind === 'player' || T.kind === 'escort' || T.kind === 'bomber' || T.kind === 'wingman' || T.kind === 'patrol') return 'air';
    if (T.isShip || T.isCarrier || T.isSubPart || T.isAasPart || T.isChandPart || T.isStonehengePart || T.isXanxusPart || T.isBunker || T.isArmor) return 'armor';
    const tag = `${T.kind || ''} ${T.type || ''} ${T.name || ''} ${T.gtype || ''}`;
    if (/tank|t-72|t-90|m1a|btr|bmp|apc|ifv|ship|ddg|cg|cvn|cruiser|destroyer|frigate|corvette|bunker|silo|sam|sub|xanxus|chand|stonehenge|aas|carrier|armored/i.test(tag)) return 'armor';
    return 'softGnd';
  };
  for (const A of pool) {
    if (!A.alive) continue;
    const d0 = V.sub(V.madd(A.pos, A.vel || ZERO, -dt), p0), sc = segClosest(d0, V.sub(A.vel || ZERO, b.vel), dt);
    const hitTol = (b.isAc130Shell === '105mm') ? 4.5 : (b.isAc130Shell === '40mm') ? 2.8 : 1.5;
    // 항공기는 형상(메시) 판정, 그 밖의 대상은 구 판정
    const zone = (typeof hitShapeTest === 'function' && sc.dist < 90) ? hitShapeTest(A, p0, b.vel, dt, hitTol - 1.5) : null;
    if (zone === null ? sc.dist < (A.radius || 6) + hitTol : !!zone) {
      b.alive = false;
      W._hitZone = zone;
      const fireMeta = (b.fireProb > 0)
        ? { fireProb: b.fireProb, rateNorm: b.rateNorm != null ? b.rateNorm : 1, roundCode: b.roundCode || '', attacker: b.owner || null, side: b.side }
        : null;
      if (b.wing) {
        const wMul = b.wingMul != null ? b.wingMul : 1.0;
        W._pendingFireMeta = fireMeta;
        wingHurt(W, A, b.dmg * wMul, b.isDu ? 'GAU-8/A 30mm DU (윙맨)' : '기총 (윙맨)', b.wing, p0, b.vel);
        W._pendingFireMeta = null;
        W._hitZone = null;
        if (b.splashR > 0) applyHeiSplash(V.madd(p0, b.vel, sc.t), A);
        return;
      }
      const shooterName = b.ownerName || (b.owner && typeof enemyDisplayName === 'function' ? enemyDisplayName(b.owner) : null);
      const roundTag = b.roundCode ? ` [${b.roundCode}]` : '';
      const hitLabel = b.side === 0
        ? (b.src || (b.isDu ? `GAU-8/A 30mm 열화우라늄탄${roundTag}` : b.splashR ? `고폭소이탄${roundTag}` : `기총${roundTag}`))
        : (b.src || (shooterName ? `${shooterName} 기총${roundTag}` : `기총 (적)${roundTag}`));
      let effDirectDmg = b.dmg;
      if (b.side === 0 && b.isAc130Shell === '105mm' && typeof calc105mmArmorAffinity === 'function') {
        const aff = calc105mmArmorAffinity(A, b.shellMode || 'HE');
        effDirectDmg *= aff.mul;
        if (aff.tag) {
          call(W, `105MM [${b.shellMode || 'HE'}] — ${aff.tag}`, aff.mul > 1 ? '#7dff8a' : '#ffaa44');
        }
      } else if (!b.isAc130Shell) {
        const tClass = classifyGunTarget(A);
        const beltMul = tClass === 'air' ? (b.airMul != null ? b.airMul : 1.0)
          : tClass === 'armor' ? (b.armorMul != null ? b.armorMul : 1.0)
          : (b.softGndMul != null ? b.softGndMul : 1.0);
        effDirectDmg *= beltMul;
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
      W._pendingFireMeta = fireMeta;
      const bCred = b.side === 0
        ? { by: 'player', type: credType, mode: b.turretMode || null, caliberMm: b.caliberMm }
        : {
            by: (b._fromRemote || (b.owner && b.owner.isRemotePlayer)) ? 'remote_player' : 'ai',
            fromRemoteMp: !!(b._fromRemote || (b.owner && b.owner.isRemotePlayer)),
            attackerCallsign: shooterName || (b.owner && (b.owner.callsign || b.owner.name)) || (b.isCiws ? 'CIWS' : 'AI BANDIT'),
            attackerTeam: (b.owner && b.owner.mpBotTeam) || null,
            type: 'gun',
          };
      hurt(W, A, effDirectDmg, finalLabel, bCred, p0, b.vel);
      W._pendingFireMeta = null;
      W._hitZone = null;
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
  if (d.type === 'chaff') {
    // 채프: 강한 공기저항으로 빠르게 감속, 시간 경과에 따라 확산(spreadR), 속도 0 상태가 일정 시간 지속 시 즉시 소멸
    d.vel = V.mul(d.vel, Math.exp(-3.4 * dt));
    d.vel[1] -= 1.6 * dt;
    d.spreadR = Math.min(95, (d.spreadR || 12) + 34 * dt);
    const hSpd = Math.hypot(d.vel[0], d.vel[2]);
    if (hSpd < 12) {
      d.zeroSpdT = (d.zeroSpdT || 0) + dt;
      if (d.zeroSpdT >= 2.2) { d.alive = false; return; }
    } else {
      d.zeroSpdT = 0;
    }
  } else {
    d.vel = V.mul(d.vel, Math.exp(-0.25 * dt));
    d.vel[1] -= 3 * dt;
  }
  d.pos = V.madd(d.pos, d.vel, dt);
  if (d.t >= d.life) d.alive = false;
}

