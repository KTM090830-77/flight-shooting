// ai.js - 폭격기/호위기 AI, 미션1 페이즈 (DOM 비의존)
const ENGAGE_RANGE = 35000; // 호위기는 플레이어가 35km 이내에 들어오기 전에는 미사일 사격 안 함 (기존 15km)
function mkBomber(pos, fwd, extra, W) {
  const isSpecialPart = !!(extra && (extra.isAasPart || extra.isSubPart || extra.isXanxusPart || extra.isChandelierPart));
  const isFast = !!(extra && extra.fast);
  const bp = (!isSpecialPart && W && typeof resolveBomberProfileForWorld === 'function')
    ? resolveBomberProfileForWorld(W, isFast)
    : null;
  const initSpd = bp
    ? (isFast && bp.mach0 ? bp.mach0 * soundSpd((pos && pos[1]) || 6000) : (bp.spd || 230))
    : 230;
  const base = {
    side: 1,
    hp: bp ? bp.hp : 160,
    radius: 14,
    heat: 1.2,
    gunT: 0,
    code: 'B',
  };
  if (bp) {
    base.spd = bp.spd || 230;
    base.mach0 = bp.mach0;
    base.mach1 = bp.mach1;
    base.rampT = bp.rampT;
    base.gunRange = bp.gunRange || 1800;
    base.gunCd = bp.gunCd || 0.06;
    base.gunDmg = bp.gunDmg || 3;
    base.cm = bp.cm || 0;
    base.cmCd = 0;
    base.stealthLock = bp.stealthLock || 0;
    base.bomberTier = (W && W.bomberTier) || 1;
    base.name = bp.name;
    base.shortName = bp.short || bp.shortName || bp.name;
    base.model = bp.model;
    base.col = bp.col;
    base.scale = bp.scale;
  }
  return mkAc('bomber', pos, V.mul(fwd || [0, 0, -1], initSpd), Object.assign(base, extra));
}
// 초고속 폭격기(3파)의 현재 속도: 마하 mach0에서 rampT초에 걸쳐 mach1까지 선형 가속 (세대 티어별 오버라이드 지원)
function fastBomberSpeed(b) {
  if (b && b.mach0 != null && b.mach1 != null && b.rampT > 0) {
    const mach = b.mach0 + (b.mach1 - b.mach0) * clamp(b.t / b.rampT, 0, 1);
    return mach * soundSpd(b.pos[1]);
  }
  const WV = (typeof getMission1WaveSpec === 'function') ? getMission1WaveSpec() : MISSION1_WAVES;
  const C = WV.w3, mach = C.mach0 + (C.mach1 - C.mach0) * clamp(b.t / C.rampT, 0, 1);
  return mach * soundSpd(b.pos[1]);
}
function mkEscort(code, pos, slot, fwd) {
  const et = ENEMY_TYPES[code];
  const treeScaled = !!(typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled && et);
  const st = treeScaled
    ? {
        aim120: et.aim120 != null ? et.aim120 : 2,
        aim7: et.aim7 != null ? et.aim7 : 0,
        aim9: et.aim9 != null ? et.aim9 : 4,
        gun: 400,
        cm: Math.floor(30 * (et.cmMul || 1) * DIFF.cmStock),
      }
    : { aim120: 2, aim7: 0, aim9: 4, gun: 400, cm: Math.floor(30 * DIFF.cmStock) };
  const extra = {
    side: 1, code, slot, hp: et ? et.hp : 150, radius: 6, evade: et ? et.evade : 0.06,
    st, rad: { state: 'NONE', t: 0, lost: 0 },
    def: null, mslT: 0, msl9T: 0, rtick: 0, spd: 250, side9: 1, gunAcc: 0, weave: rnd() * 6,
  };
  if (treeScaled) {
    extra.gMax = et.g || 8.0;
    extra.radarMul = et.radarMul || 1.0;
    extra.stealthLock = et.stealthLock || 0;
    extra.genIdx = et.genIdx != null ? et.genIdx : 1;
    extra.slot1 = et.irSlot || 'aim9';
    extra.slot2 = et.bvrSlot || 'aim120';
  }
  return mkAc('escort', pos, V.mul(fwd || [0, 0, -1], 250), extra);
}

// 부위 손상을 비행에 반영한다 (호위기 flyAI와 같은 규칙): 엔진 손상 = 감속, 양발 정지 = 활공 강하,
// 편익 절단 = 스핀 추락, RSS FCS 파괴 = 실속 추락, FCS 손상 = 기수 흔들림. 손상이 없으면 false를 돌려주고 정속 비행한다.
function stepDamagedBomber(b, dt, fw, sp) {
  const sub = b.subsys;
  const eng = sub ? 0.5 * (sub.engL.ratio + sub.engR.ratio) : 0;
  const fcs = sub ? sub.computer.ratio : 0;
  const etd = b.engThermalDmg;
  const thermal = etd && (etd.L || etd.R) ? 0.5 * (((etd.L && etd.L.thrustMul) || 1) + ((etd.R && etd.R.thrustMul) || 1)) : 1;
  if (b.oneWingSevered && !b.crippledSpin && V.len(b.vel) < 126) b.crippledSpin = sub.wingL.dead ? -1 : 1;
  const falling = !!(b.fcsStall || b.crippledSpin);
  if (!falling && !b.flameout && eng <= 0 && thermal >= 1 && fcs <= 0.30 && b._spd == null) return false;
  let target = sp * clamp(1 - 0.46 * eng, 0.35, 1) * thermal;
  if (b.flameout) target = Math.min(target, 110);
  if (b.fcsStall) target = Math.min(target, 115);
  const cur = b._spd != null ? b._spd : (V.len(b.vel) || sp);
  b._spd = cur + clamp(target - cur, -12 * dt, 6 * dt);
  let vy = (6000 - b.pos[1]) * 0.1;
  if (falling) vy = Math.max(-150, (b._vy != null ? b._vy : b.vel[1]) - 25 * dt);
  else if (b.flameout) vy = Math.max(-60, Math.min(b._vy != null ? b._vy : b.vel[1], 0) - 8 * dt);
  b._vy = vy;
  const wob = fcs > 0.30 ? (fcs - 0.30) * 14 * D2R * Math.sin(b.t * 4.3 + b.id) : 0;
  const h = Math.sqrt(Math.max(b._spd * b._spd - vy * vy, 900));
  b.vel = [(fw[0] * Math.cos(wob) + fw[2] * Math.sin(wob)) * h, vy, (fw[2] * Math.cos(wob) - fw[0] * Math.sin(wob)) * h];
  if (b.flameout) b.heat = 0.35;
  return true;
}
function aiBomber(W, b, dt) {
  if (b.isAasPart || b.isSubPart) return;
  b.t += dt;
  // HPM 마이크로파탄 엔진 정지(b.hpmFlameoutT → hpmSpoolT 스풀업): 폭격기는 정속 비행이라 속도 배율(_hpmSpdMul)이 정지 중 서서히 줄고(최저 0.5) 스풀업 중 1.0으로 돌아온다
  if (b.hpmFlameoutT > 0) {
    b.hpmFlameoutT = Math.max(0, b.hpmFlameoutT - dt);
    b._hpmSpdMul = Math.max(0.5, (b._hpmSpdMul != null ? b._hpmSpdMul : 1) - 0.06 * dt);
    if (b.hpmFlameoutT <= 0) b.hpmSpoolT = (typeof HPM_SPEC !== 'undefined' && HPM_SPEC.spoolT) || 3.5;
  } else if (b.hpmSpoolT > 0) {
    b.hpmSpoolT = Math.max(0, b.hpmSpoolT - dt);
    b._hpmSpdMul = Math.min(1, (b._hpmSpdMul != null ? b._hpmSpdMul : 1) + 0.15 * dt);
    if (b.hpmSpoolT <= 0) b._hpmSpdMul = 1;
  }
  const fw = b.hfwd || W.fwd, sp = (b.fast ? fastBomberSpeed(b) : (b.spd || 230)) * (b._hpmSpdMul != null ? b._hpmSpdMul : 1);
  if (!stepDamagedBomber(b, dt, fw, sp)) b.vel = [fw[0] * sp, (6000 - b.pos[1]) * 0.1, fw[2] * sp];
  b.pos = V.madd(b.pos, b.vel, dt);
  b.f = V.norm(b.vel); b.r = V.norm(V.cross([0, 1, 0], b.f)); b.u = V.cross(b.f, b.r);
  if (b.crippledSpin || b.fcsStall) {
    b.spinAngle = (b.spinAngle || 0) + (b.fcsStall ? b.fcsStall * 4.4 : b.crippledSpin * 5.2) * dt;
    b.r = V.norm(rotV(b.r, b.f, b.spinAngle)); b.u = V.cross(b.f, b.r);
  }
  if (typeof isTestCeasefire === 'function' && isTestCeasefire(W)) return;
  // 2단계(현대 전략폭격기) 자체 플레어 방어: 접근 중인 아군 IR 미사일 감지 시 주기적 사출
  if ((b.cm || 0) > 0) {
    b.cmCd = Math.max(0, (b.cmCd || 0) - dt);
    if (b.cmCd <= 0 && W.missiles && W.missiles.length) {
      const threat = W.missiles.find((m) => m.alive && m.owner && m.owner.side === 0 && m.tgt === b && m.w && m.w.seek === 'IR' && V.dist(m.pos, b.pos) < 2400);
      if (threat) {
        b.cm--;
        b.cmCd = 3.2;
        W.decoys.push({
          pos: b.pos.slice(),
          vel: V.add(b.vel, [rsym(24), -18, rsym(24)]),
          kind: 'flare', side: 1, t: 0, life: 4.5, heat: 2.4, alive: true,
        });
      }
    }
  }
  // 꼬리 터릿: 후방 70° 원뿔, 티어별 사거리 (스핀 · 실속 추락 중에는 사격 불가)
  const P = W.player; if (!P.alive || b.crippledSpin || b.fcsStall) return;
  const rel = V.sub(P.pos, b.pos), d = V.len(rel);
  b.gunT -= dt;
  const bGunRange = (b.gunRange || 1800) * (DIFF.rangeMul || 1);
  if (d < bGunRange && V.dot(V.norm(rel), V.mul(b.f, -1)) > Math.cos(70 * D2R) && b.gunT <= 0) {
    b.gunT = b.gunCd || 0.06;
    const tof = d / 900, aim = V.norm(V.add(V.madd(rel, V.sub(P.vel, b.vel), tof), [rsym(d * 0.018), rsym(d * 0.018), rsym(d * 0.018)]));
    W.bullets.push({ pos: b.pos.slice(), vel: V.madd(b.vel, aim, 900), t: 0, side: 1, dmg: b.gunDmg || 3, alive: true });
  }
}

// ----- 호위기 레이더 상태: RWS → (2s) TWS → (1s) STT -----
// T: 레이더 표적(생략 시 플레이어). 윙맨은 자기 표적(적기)을 넣어 같은 RWS→TWS→STT 절차를 쓴다.
// 1) aiRadar 함수 (순수 레이더 로직만 유지)
function aiRadar(W, e, T) {
  const P = T || W.player, R = e.rad;
  if (e.radomeDead || (e.subsys && e.subsys.radome && e.subsys.radome.dead)) {
    R.state = 'NONE'; R.t = 0; R.lost = 99;
    return;
  }
  if (e.side === 1 && typeof isAesaSpotJammed === 'function' && isAesaSpotJammed(W, e)) {
    e.aesaJammed = true; e.aesaJamCred = true;
    R.state = 'NONE'; R.t = 0; R.lost = 99;
    return;
  }
  if (e.side === 1) e.aesaJammed = false;
  // [APEX EMCON 은밀 침투]: 측면 사각지대 매복(FLANKER) 중 레이더 침묵으로 플레이어 RWR 경보를 지연
  if (e.side === 1 && DIFF.apexAi && e.apex && e.apex.emcon) {
    R.state = 'NONE'; R.t = 0; R.lost = 99;
    return;
  }
  const radSev = (e.subsys && e.subsys.radome) ? (e.subsys.radome.sev || 0) : 0;
  const rm = ((e.side === 1 && DIFF.rangeMul) ? DIFF.rangeMul : 1) * ((e.side === 1 && e.radarMul) ? e.radarMul : 1) * (1 - 0.55 * radSev);
  const rel = V.sub(P.pos, e.pos), d = V.len(rel);
  const bayExposed = !!(P.bayOpenT && P.bayOpenT > 0);
  const baseLockR = (P.ac && P.ac.stealthLock) || P.stealthLock || 1e9;
  const lockR = bayExposed ? 1e9 : baseLockR;
  if (typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(e.pos, P)) {
    R.state = 'NONE'; R.t = 0; R.lost = 99;
    return;
  }
  const iepwsFrontDelay = (typeof isIepwsActiveOn === 'function' && isIepwsActiveOn(P) && typeof IEPWS_SPEC !== 'undefined') ? (IEPWS_SPEC.frontLockTimeMul || 1.9) : 1.0;
  // 실제 EW 거리별 감쇄 재밍 효과: 사거리 끝으로 갈수록 재밍 약화(레이더 효율 회복), 락온 속도 저하는 제거
  const jamSrcE = (e.side === 1 && typeof findActiveJammerSource === 'function')
    ? (findActiveJammerSource(W, e.pos, P) || findActiveJammerSource(W, P.pos, P))
    : null;
  const jamBt = (jamSrcE && jamSrcE.burnThrough) || 4200;
  const ewJamEff = (jamSrcE && d > jamBt) ? (jamSrcE.jamEff || 0) : 0;
  const ewRangeMul = 1 - 0.52 * ewJamEff;
  let det = P.alive && d < 60000 * rm * ewRangeMul && V.angle(rel, e.f) < 60 * D2R && hasLOS(e.pos, P.pos);
  // 광학 위장 표적: 레이더 규칙(6km 밖 탐지 불가, sim/optical_camo.js cloakVisibility)
  if (det && P.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(e.pos, P).radar) det = false;
  // PD 레이더 기체별 노칭 속도 폭: 임계 이내 진입 시 RWS/TWS/STT 즉시 완전 소실
  const rProf = typeof getRadarProfile === 'function' ? getRadarProfile(e.ac || e.ace || e.model || e.code) : { notchGateMs: 26, notchBlockT: 2.8 };
  if (R.blockT > 0) {
    R.blockT = Math.max(0, R.blockT - 0.1);
    R.state = 'NONE'; R.t = 0; R.lost = 99;
    return;
  }
  if (det && d > 4500) {
    const rr = (typeof notchSpeed === 'function') ? notchSpeed(e.pos, P.pos, P.vel) : Math.abs(rangeRate(e.pos, e.vel, P.pos, P.vel));
    if (rr <= rProf.notchGateMs) {
      R.state = 'NONE'; R.t = 0; R.lost = 99; R.blockT = rProf.notchBlockT || 2.8; R.zeroT = 0;
      return;
    }
  }
  if (det) {
    R.lost = 0; R.t += 0.1 / iepwsFrontDelay;
    if (R.state === 'NONE') { R.state = 'RWS'; R.t = 0; }
    else if (R.state === 'RWS' && (R.t >= 2 || bayExposed) && d < Math.min(55000 * rm * ewRangeMul, lockR)) { R.state = 'TWS'; R.t = 0; }
    else if (R.state === 'TWS' && R.t >= 0.8 && d < Math.min(38000 * rm * ewRangeMul, lockR) && (e.st.aim7 > 0 || bayExposed)) { R.state = 'STT'; R.t = 0; }
    if (R.state === 'TWS' && !bayExposed && d > baseLockR * 1.1) { R.state = 'RWS'; R.t = 0; }
  } else {
    R.lost += 0.1;
    if (R.lost > 2) { R.state = 'NONE'; R.t = 0; }
    else if (R.state === 'STT' && R.lost > 0.6) { R.state = 'TWS'; R.t = 0; }
  }
}
// ----- 미사일 대응: 반응지연 → 빔/회피 + 채프/플레어 (타이밍·빔 오차 × 정밀도) -----
// 위협 미사일 1발에 대한 방어 계획: 반응 시각, 빔 오차(편향+흔들림), CM 사출 시각표. 미사일별로 한 번만 생성해 보관한다.
// base: 이미 진행 중인 방어(다른 미사일)가 있으면 빔 방향/오차/흔들림은 그것을 공유한다 (미사일이 바뀔 때 기동 방향이 뒤집히지 않도록).
function mkDef(W, m, tti, base, e) {
  const rwrProf = (e && e.side === 1 && typeof getEnemyRwrEvasionProfile === 'function')
    ? getEnemyRwrEvasionProfile(e)
    : { reactAddSec: 0, beamErrMul: 1, beamErrAddDeg: 0, wobMul: 1, cmErrMul: 1 };
  const err = (DIFF.cmErr / DIFF.precision) * (rwrProf.cmErrMul || 1);
  const hi = DIFF.beamErr / DIFF.precision;
  const minB = DIFF.beamMinBias != null ? DIFF.beamMinBias : BEAM.minBias;
  const wobDeg = (DIFF.beamWobble != null ? DIFF.beamWobble : BEAM.wobble) * (rwrProf.wobMul || 1);
  const effReactDelay = DIFF.reactDelay + (rwrProf.reactAddSec || 0);
  let smartSide = rnd() < 0.5 ? 1 : -1;
  // [APEX 지능형 노치 방향 선택]: 지형이 낮아 충돌 위험이 적은 쪽, 그리고 여유 편대원(COVER/FLANKER)이 대기 중인 쪽으로 노치 방향 선정
  if (!base && DIFF.apexAi && e && m) {
    const los = V.norm([m.pos[0] - e.pos[0], 0, m.pos[2] - e.pos[2]]);
    const pPos = [los[2], 0, -los[0]];
    const hPlus  = terrainH(e.pos[0] + pPos[0] * 1800, e.pos[2] + pPos[2] * 1800);
    const hMinus = terrainH(e.pos[0] - pPos[0] * 1800, e.pos[2] - pPos[2] * 1800);
    if (Math.abs(hPlus - hMinus) > 160) {
      smartSide = hPlus < hMinus ? 1 : -1;
    } else if (W.escorts && W.escorts.length > 1) {
      let bestAllyScore = 0;
      for (const o of W.escorts) {
        if (o === e || !o.alive || o.isUav || o.isM6Uav || o.isSluav) continue;
        const toAlly = V.sub(o.pos, e.pos);
        const da = V.len(toAlly);
        if (da > 500 && da < 16000) {
          const proj = (toAlly[0] * pPos[0] + toAlly[2] * pPos[2]) / da;
          if (Math.abs(proj) > Math.abs(bestAllyScore)) bestAllyScore = proj;
        }
      }
      if (Math.abs(bestAllyScore) > 0.15) smartSide = bestAllyScore >= 0 ? 1 : -1;
    }
  }
  const rawBeamDeg = (minB + rnd() * Math.max(0, hi - minB)) * (rwrProf.beamErrMul || 1) + (rwrProf.beamErrAddDeg || 0);
  const beam = base ? { t0: base.t0, side: base.side, beamErr: base.beamErr, wob: base.wob, wobW: base.wobW, wobP: base.wobP } : {
    t0: W.t, side: smartSide,
    beamErr: (rnd() < 0.5 ? -1 : 1) * rawBeamDeg * D2R,
    wob: wobDeg * D2R, wobW: 2 * Math.PI / (BEAM.periodMin + rnd() * (BEAM.periodMax - BEAM.periodMin)), wobP: rnd() * 2 * Math.PI,
  };
  return Object.assign({ m, react: W.t + effReactDelay, rel: CM.taus.map((tau) => W.t + Math.max(effReactDelay, tti - tau) + rsym(err)) }, beam);
}
function isEnemyRadarMissileDetected(e, m, d, defaultRadarD) {
  const mSpec = m.w || (typeof WPN !== 'undefined' ? WPN.sam : { seek: 'SARH' });
  if (mSpec.seek === 'IR') return d < 4500;
  // 수동 HOJ(Home-on-Jam) 및 공대공 ARM은 RWR 경고가 뜨지 않음! (MAWS 근거리 또는 난이도별 1회 확률 감지로만 탐지)
  if (m.passiveHoj || m.passiveArm || m.radiating === false) {
    const hasMaws = !!(e && (e.ace || e.code === 'ea18g' || e.code === 'j16d' || e.code === 'su35' || e.code === 'su57' || e.code === 'f22' || e.code === 'f35'));
    if (hasMaws && d < 7200) {
      if (e) e._ewEmconT = Math.max(e._ewEmconT || 0, 5.5);
      return true;
    }
    if (d < 12500 && e && typeof DIFF !== 'undefined' && (DIFF.ewHojDetectProb || 0) > 0) {
      e._hojDetectRoll = e._hojDetectRoll || {};
      if (e._hojDetectRoll[m.id] == null) {
        e._hojDetectRoll[m.id] = rnd() < DIFF.ewHojDetectProb;
      }
      if (e._hojDetectRoll[m.id]) {
        e._ewEmconT = Math.max(e._ewEmconT || 0, 5.5);
        return true;
      }
    }
    return false;
  }
  const prof = (e && e.side === 1 && typeof getEnemyRwrEvasionProfile === 'function')
    ? getEnemyRwrEvasionProfile(e)
    : { detectDistMul: 1, lateNotch: false, lateNotchDist: 1200, lateNotchProbMul: 1 };
  const maxD = (defaultRadarD || 20000) * (prof.detectDistMul || 1);
  if (prof.lateNotch) {
    e._lateNotchRoll = e._lateNotchRoll || {};
    if (e._lateNotchRoll[m.id] == null) {
      const cfg = typeof ANALOG_RWR_LATE_NOTCH !== 'undefined' ? ANALOG_RWR_LATE_NOTCH : { dist: 1200, probByDiff: {} };
      const dk = (typeof DIFF !== 'undefined' && DIFF.key) || 'normal';
      const baseProb = (cfg.probByDiff && cfg.probByDiff[dk] != null) ? cfg.probByDiff[dk] : 0.78;
      const prob = Math.min(0.96, baseProb * (prof.lateNotchProbMul || 1));
      e._lateNotchRoll[m.id] = rnd() < prob;
    }
    if (e._lateNotchRoll[m.id]) {
      const lateDist = prof.lateNotchDist || (typeof ANALOG_RWR_LATE_NOTCH !== 'undefined' && ANALOG_RWR_LATE_NOTCH.dist) || 1200;
      return d < lateDist;
    }
  }
  return d < maxD;
}
function aiDefense(W, e, dt) {
  const stepDt = (typeof dt === 'number' && dt > 0) ? dt : (1 / 60);
  e.defs = e.defs || {};
  for (const id in e.defs) if (!e.defs[id].m.alive) delete e.defs[id];
  if (e._lateNotchRoll) {
    const liveIds = new Set();
    for (const m of (W.missiles || [])) if (m.alive) liveIds.add(String(m.id));
    for (const id in e._lateNotchRoll) if (!liveIds.has(id)) delete e._lateNotchRoll[id];
  }
  let best = null, bt = 1e9, base = e.def && e.def.m.alive ? e.def : null;
  const threats = [...(W.missiles || []), ...(e.side === 0 ? (W.sams || []) : [])];
  for (const m of threats) if (m.alive && m.tgt === e) {
    const d = V.dist(m.pos, e.pos), known = isEnemyRadarMissileDetected(e, m, d, 20000);
    const tti = d / Math.max(150, -rangeRate(m.pos, m.vel, e.pos, e.vel));
    if (known && !e.defs[m.id]) base = e.defs[m.id] = mkDef(W, m, tti, base, e);
    if (known && tti < bt) { best = m; bt = tti; }
  }
  if (!best) {
    if (e.def) {
      const mDead = !e.def.m || !e.def.m.alive || e.def.m.lost;
      if (mDead) {
        e._defClearT = (e._defClearT || 0) + stepDt;
        if (e._defClearT >= 0.8 || W.t - e.def.t0 > 6) { e.def = null; e._defClearT = 0; }
      } else if (W.t - e.def.t0 > 6) {
        e.def = null; e._defClearT = 0;
      }
    }
    return;
  }
  e._defClearT = 0;
  e.def = e.defs[best.id];
  // CM 사출: 미사일마다 계획표를 따라가되, 확률적으로 건너뛰고 직전 사출과 minGap 이내면 생략 (동시 다발 위협에도 몰아쏘지 않음)
  for (const D of Object.values(e.defs)) {
    for (let i = 0; i < D.rel.length; i++) {
      if (D.rel[i] === null || W.t < D.rel[i]) continue;
      D.rel[i] = null;
      const effCmProb = DIFF.cmNoSkip ? 1.0 : CM.fireProb;
      if ((effCmProb >= 1.0 || rnd() < effCmProb) && W.t - (e.cmLast == null ? -99 : e.cmLast) >= CM.minGap) { if (dropCM(W, e, CM.pairs)) e.cmLast = W.t; }   // 묶음 슬롯이 없으면(재장전 중) 이번 시도는 무산
    }
  }
}
function defDir(W, e) {
  const D = e.def; const m = D.m;
  // [X-40 전용] 미사일 종말 접근 시 플레이어는 불가능한 초고G 3차원 직각 스냅 브레이크(Snap-Break) 회피
  if (e.isX40 && (e.gLimit || 60) >= 15) {
    const relM = V.sub(e.pos, m.pos), dM = V.len(relM);
    const mDir = V.norm(m.vel);
    const tti = dM / Math.max(200, V.len(V.sub(m.vel, e.vel)));
    if (dM < 2600 || tti < 1.85) {
      // 미사일 진행 방향(mDir)에 완전히 수직인 평면 위에서 시간(W.t)에 따라 급격히 회전하는 나선형 브레이크 벡터 산출
      let sideVec = V.cross(mDir, [0, 1, 0]);
      if (V.len(sideVec) < 0.05) sideVec = [1, 0, 0];
      sideVec = V.norm(sideVec);
      const upVec = V.cross(sideVec, mDir);
      // 미사일이 가까워질수록 반대편으로 기동 축을 한 번 더 비틀어(Jink) 비례항법(APN)의 리드 예측을 무력화
      const snapPhase = (D.side || 1) * ((dM < 1100 ? Math.PI * 0.75 : 0) + (W.t - D.t0) * 5.2);
      const breakVec = V.add(V.mul(sideVec, Math.cos(snapPhase)), V.mul(upVec, Math.sin(snapPhase)));
      return V.norm(V.add(V.mul(breakVec, 0.94), V.mul(mDir, 0.25)));
    }
  }
  const los = V.norm([m.pos[0] - e.pos[0], 0, m.pos[2] - e.pos[2]]);
  let perp = [los[2] * D.side, 0, -los[0] * D.side];
  if (V.dot(perp, [e.f[0], 0, e.f[2]]) < 0) perp = V.mul(perp, -1);
  perp = rotV(perp, [0, 1, 0], D.beamErr + D.wob * Math.sin(D.wobW * (W.t - D.t0) + D.wobP));
  const curAgl = e.pos[1] - terrainH(e.pos[0], e.pos[2]);
  if (e.isSluav || curAgl < 450) {
    const upBias = curAgl < 240 ? 0.22 : 0.08;
    return V.norm([perp[0], upBias, perp[2]]);
  }
  const mSpec = m.w || (typeof WPN !== 'undefined' ? WPN.sam : { seek: 'SARH' });
  if (DIFF.apexAi && !e.isX40) {
    const dM = V.dist(m.pos, e.pos);
    if (mSpec && mSpec.seek === 'IR') {
      // [APEX/OMEGA IR 방어]: 근접 시 AB 차단(열원 축소) + 인근 구름층(W.clouds)이 있으면 구름 속으로 파고들어 IR 시커 차폐!
      if (dM < 3600) e._apexCutAb = true;
      if (Array.isArray(W.clouds) && W.clouds.length) {
        let bestCloud = null, bestCd = 4200;
        for (const cl of W.clouds) {
          const cd = V.dist(e.pos, cl.pos || [cl.x || 0, cl.y || 2400, cl.z || 0]);
          if (cd < bestCd) { bestCd = cd; bestCloud = cl; }
        }
        if (bestCloud) {
          const cp = bestCloud.pos || [bestCloud.x || 0, bestCloud.y || 2400, bestCloud.z || 0];
          const toCl = V.norm(V.sub(cp, e.pos));
          return V.norm(V.add(V.mul(perp, 0.55), V.mul(toCl, 0.45)));
        }
      }
      return V.norm([perp[0] * 0.86, curAgl > 900 ? -0.32 : -0.10, perp[2] * 0.86]);
    }
    // [APEX/OMEGA BVR 레이더 방어]: 저고도/해수면 인근에서 미사일 접근 시 의도적으로 55m 멀티패스(Multipath) 고도로 급강하 + 빔 노칭!
    if (curAgl < 1650 && dM < 9500) {
      const targetAgl = 55;
      const diveBias = clamp((targetAgl - curAgl) / 480, -0.46, 0.20);
      return V.norm([perp[0] * 0.90, diveBias, perp[2] * 0.90]);
    }
    const dPlayerDef = (W && W.player && W.player.alive) ? V.dist(W.player.pos, e.pos) : 0;
    const allowColdSkate = dM > 6500 && dPlayerDef < 13500 && (e.recommitT || 0) <= 0 && (e.coldStreakT || 0) < 4.5;
    if (allowColdSkate) {
      const skate = [perp[0] * 0.90 - los[0] * 0.20, curAgl > 1400 ? -0.20 : -0.06, perp[2] * 0.90 - los[2] * 0.20];
      return V.norm(skate);
    }
    return V.norm([perp[0], curAgl > 1000 ? -0.16 : -0.05, perp[2]]);
  }
  if (mSpec && mSpec.seek === 'IR') return V.norm([perp[0] * 0.8, -0.35, perp[2] * 0.8]);   // IR: 급선회+강하+플레어
  return V.norm([perp[0], -0.12, perp[2]]);                                       // 레이더: 빔(노치)+약강하
}

function flyAI(e, dd, spd, nmax, dt) {
  const dr = Math.min(1, dens(e.pos[1]) / 1.225); // 고고도: 양력(최대 G) 감소, 최대 속도(TAS)는 증가
  const v = Math.max(V.len(e.vel), 1), dir = V.mul(e.vel, 1 / v);
  const aiRefKey = e.isX40 ? 'x40' : (e.acKey || e.ace || (typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[e.code] && ENEMY_TYPES[e.code].model) || e.code || 'f16');
  const aiRefAc = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[aiRefKey]) ? AIRCRAFT[aiRefKey] : (e.ac || AIRCRAFT.f16);
  const useAiEnv = !!(typeof FM_V2 !== 'undefined' && FM_V2.aiEnvelope && typeof sampleEnvelope === 'function'
    && aiRefAc && !aiRefAc.isHeli && !e.isX40 && !e.isUav && !e.isM6Uav && !e.isSluav);
  const aiMach = v / soundSpd(e.pos[1]);
  if (useAiEnv) {
    const aiEnv = sampleEnvelope(aiRefAc, e.pos[1], aiMach);
    nmax = Math.min(nmax, Math.max(1.5, aiEnv.nInst));
  } else {
    nmax *= clamp(Math.pow(dr, 0.7), 0.35, 1);
  }
  if (spd > 260) {
    spd *= 1 + 0.45 * (1 - dr);
    // 고고도 TAS 폭주 상한 캡 (F-22A 시그니처 줌클라임 등 고고도에서 마하 2.1+ 무한 도주 원천 차단)
    const maxTasCap = e.isX40
      ? 460
      : ((e.sig && e.sig.active && e.sig.kind === 'MIG31_ZOOM_CRANK') ? 455
        : (e.sig && e.sig.active && e.sig.kind === 'STEALTH_JTURN') ? 435
        : (e.ace ? 420 : 405));
    spd = Math.min(spd, maxTasCap);
  }
  const sub = e.subsys || null;
  let engDmgRatio = 0, fcsDmgRatio = 0, wingDmgRatio = 0;
  if (sub) {
    engDmgRatio = e.singleEngine ? (sub.engL ? sub.engL.ratio : 0) : 0.5 * ((sub.engL ? sub.engL.ratio : 0) + (sub.engR ? sub.engR.ratio : 0));
    wingDmgRatio = Math.max(sub.wingL ? sub.wingL.ratio : 0, sub.wingR ? sub.wingR.ratio : 0);
    fcsDmgRatio = sub.computer ? sub.computer.ratio : 0;
    spd *= clamp(1 - 0.46 * engDmgRatio, 0.35, 1.0);
    nmax *= clamp(1 - 0.50 * wingDmgRatio, 0.28, 1.0) * clamp(1 - 0.34 * fcsDmgRatio, 0.45, 1.0);
    if (e.oneWingSevered && !e.crippledSpin) {
      // 리프팅 바디 편익 비행: 255kt(131m/s) 이상 고속 유지 시 스핀 억제, 미달 시 스핀 추락
      if (v < 126) e.crippledSpin = sub.wingL.dead ? -1 : 1;
      else nmax = Math.min(nmax, 2.3);
    }
    if (fcsDmgRatio > 0.30) {
      const fWob = (fcsDmgRatio - 0.30) * 14 * D2R;
      dd = V.norm(V.add(dd, V.add(V.mul(e.r || [1, 0, 0], Math.sin(e.t * 4.3 + e.id) * fWob), V.mul(e.u || [0, 1, 0], Math.cos(e.t * 3.1 + e.id) * fWob))));
    }
  }
  // HPM 마이크로파탄 엔진 정지(부착 중 sp_weapons.js hpmStepAttached가 unit.hpmFlameoutT를 3초 이상으로 계속 갱신 → 해제 뒤 소진되면 hpmSpoolT 3.5초 스풀업): 정지 중 추력 0 · 목표 속도를 활공 속도(150m/s)로 낮추고 AB 봉인,
  //  스풀업 중에는 플레이어 engSpoolT와 같은 식으로 추력 배율이 0.12 → 1로 회복하고 AB는 계속 봉인된다 (경고 없음 [확정])
  const hpmSpoolDur = (typeof HPM_SPEC !== 'undefined' && HPM_SPEC.spoolT) || 3.5;
  if (e.hpmFlameoutT > 0) {
    e.hpmFlameoutT = Math.max(0, e.hpmFlameoutT - dt);
    if (e.hpmFlameoutT <= 0) e.hpmSpoolT = hpmSpoolDur;
  } else if (e.hpmSpoolT > 0) {
    e.hpmSpoolT = Math.max(0, e.hpmSpoolT - dt);
  }
  const hpmCut = e.hpmFlameoutT > 0;
  const hpmThr = hpmCut ? 0 : (e.hpmSpoolT > 0 ? clamp(1 - e.hpmSpoolT / hpmSpoolDur, 0.12, 1) : 1);
  if (hpmCut) spd = Math.min(spd, 150);
  // 엔진 열손상(XFA-33A HPM 등 engThermalDmg {L,R}): 플레이어 thrustAt과 같은 의미로 추력 배율을 목표 속도에 반영 (쌍발은 좌우 평균)
  const etd = e.engThermalDmg || null;
  const thermalAbLock = hpmThr < 1 || !!(etd && ((etd.L && etd.L.abLocked) || (etd.R && etd.R.abLocked)));
  if (etd && (etd.L || etd.R)) {
    const tmL = etd.L ? (etd.L.thrustMul || 1) : 1, tmR = etd.R ? (etd.R.thrustMul || 1) : 1;
    spd *= e.singleEngine ? tmL : 0.5 * (tmL + tmR);
  }
  const isCrippledSpin = !!e.crippledSpin;
  const isFcsStall = !!e.fcsStall;
  const isFlameout = !!e.flameout;
  if (isFcsStall) {
    // RSS 기체 FCS 파괴 영구 실속: 통제 불능 고받음각 텀블·플랫스핀 상태로 영구 추락 (회복 불가)
    e.stalling = true;
    const sr = e.r || [1, 0, 0];
    const osc = Math.sin((e.t || 0) * 3.8 + (e.id || 0));
    dd = V.norm([dir[0] * 0.42 + sr[0] * e.fcsStall * (0.45 + 0.25 * osc), -0.84, dir[2] * 0.42 + sr[2] * e.fcsStall * (0.45 + 0.25 * osc)]);
    spd = Math.min(spd, 115);
    nmax = Math.max(nmax, 4.8);
    if (e.psm) e.psm = null;
    if (e.sig && e.sig.active) { e.sig.active = false; e.sig.overrideAttitude = false; e.sig.dopplerNotch = false; }
  } else if (isCrippledSpin) {
    const sr = e.r || [1, 0, 0];
    dd = V.norm([dir[0] * 0.62 + sr[0] * e.crippledSpin * 0.55, -0.78, dir[2] * 0.62 + sr[2] * e.crippledSpin * 0.55]);
    if (e.psm) e.psm = null;
    if (e.sig && e.sig.active) { e.sig.active = false; e.sig.overrideAttitude = false; }
  } else if (isFlameout) {
    dd = V.norm([dd[0] * 0.85, Math.min(dd[1], -0.24), dd[2] * 0.85]);
  }

  // [1] X-40 전용: ENSI 신경·시신경 손상률(0.0 ~ 1.0)에 따른 기동 정확도 저하 및 비행 흔들림
  let nerveDmg = 0;
  if (e.isX40 && typeof MISSION55 !== 'undefined') {
    nerveDmg = clamp((MISSION55.initG - (e.gLimit || 60)) / (MISSION55.initG - MISSION55.minG), 0, 1);
    if (nerveDmg > 0.25 && !(e.psm && e.psm.active)) {
      const wobbleAmp = Math.pow((nerveDmg - 0.25) / 0.75, 1.4) * 14 * D2R;
      const wx = Math.sin(e.t * 3.7 + e.id) * wobbleAmp;
      const wy = Math.cos(e.t * 2.9 + e.id * 1.7) * wobbleAmp;
      dd = V.norm(V.add(dd, V.add(V.mul(e.r, wx), V.mul(e.u, wy))));
    }
  }

  // [2] 선회 가속도(actualG) 및 요구 받음각(reqAoA > aStall) 기반 실제 공기역학적 실속 판정
  const rotCap = (e.isX40 ? clamp(1.2 + (e.gLimit / 60) * 2.6, 1.2, 3.8) : (e.isUav45 ? 1.55 : 1.2)) * clamp(1 - 0.38 * fcsDmgRatio, 0.45, 1.0);
  const preStallMul = (e.stalling && !isFcsStall) ? 0.18 : 1.0;
  const preAng = V.angle(dir, dd);
  const preMaxRot = Math.min(nmax * G0 / Math.max(v, 90), rotCap) * preStallMul * dt;
  const preTurnRate = Math.min(preAng, preMaxRot) / Math.max(dt, 1e-4);
  const actualG = (preTurnRate * v) / G0;

  const isPsm = !!(e.psm && e.psm.active);
  const sigActive = !!(e.sig && e.sig.active);
  const isSigPsm = !!(sigActive && e.sig.overrideAttitude);
  const anyPsm = isPsm || isSigPsm;
  if (isFcsStall) {
    e.stalling = true;
  } else if ((e.kind === 'escort' || e.isUav45) && !e.isUav && !e.isM6Uav && !e.isSluav && !anyPsm) {
    // 기종별 공기역학 참조 (F-18/Su-35/Su-57/F-22 등 고받음각 기체 특성 반영)
    const refKey = e.isX40 ? 'x40' : (e.ace || (ENEMY_TYPES[e.code] && ENEMY_TYPES[e.code].model) || 'f16');
    const refAc = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[refKey]) ? AIRCRAFT[refKey] : AIRCRAFT.f16;
    const aStall = refAc.aStall || (20 * D2R);
    const clA = refAc.clA || (0.08 * R2D);

    // 동압(q) 대비 현재 기동(중력 + 선회 G)을 유지하기 위해 필요한 요구 양력계수(reqCl) 및 유효 받음각(reqAoA) 산출
    const rho = dens(e.pos[1]);
    const q = Math.max(0.5 * rho * v * v, 1);
    const wingLoading = (refAc.emptyLb * 0.62 * G0) / (refAc.S || 30); // 전투 중량 기준 익면하중(N/m^2)
    const loadG = Math.hypot(1.0, actualG); // 중력(1G)과 수평 선회G의 합성 하중 배수
    const reqCl = (wingLoading * loadG) / q;
    const reqAoA = reqCl / clA;
    e.aoa = reqAoA;

    const effStallAoA = e.isX40 ? aStall * 1.35 : aStall;

    if (!e.stalling && reqAoA > effStallAoA) {
      e.stalling = true;
      e.stallRoll = (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.6);
    } else if (e.stalling && reqAoA < effStallAoA * 0.72 && dir[1] < -0.15) {
      e.stalling = false;
    }

    if (e.stalling) {
      // 유동 박리(실속) 발생: 양력 상실로 기수가 아래로 처지고(노즈 드롭) 기체가 기울며 받음각 해소 시도
      dd = V.norm([dir[0] * 0.45 + e.r[0] * (e.stallRoll || 0.5) * 0.35, -0.88, dir[2] * 0.45 + e.r[2] * (e.stallRoll || 0.5) * 0.35]);
      spd = Math.max(spd, 230);
    }
  } else {
    e.stalling = false;
  }

  // [3] 지형 회피 및 일반기/에이스기/UAV-45 저공 추격 실수(터널 비전 / CFIT) 판정
  const fx = e.pos[0] + dir[0] * v * 4, fz = e.pos[2] + dir[2] * v * 4;
  const curAgl = e.pos[1] - terrainH(e.pos[0], e.pos[2]);
  const predAgl = (e.pos[1] + dir[1] * v * 4) - terrainH(fx, fz);

  let safeMargin = e.isX40 ? (500 - 320 * nerveDmg) : (e.isUav45 ? 340 : 500);
  const canCfErr = !e.isUav && (e.kind === 'escort' || e.isUav45) && !e.stalling && !sigActive && (e.ace ? e.t > 35 : e.t > 5);
  const errAltLim = (e.ace || e.isUav45) ? 420 : 480;

  if (canCfErr && curAgl < errAltLim && dir[1] < 0.05) {
    e.cfErrCd = Math.max(0, (e.cfErrCd || 0) - dt);
    if ((e.cfErrT || 0) > 0) {
      e.cfErrT -= dt;
      safeMargin = (e.ace || e.isUav45) ? 45 : 30;
    } else if (e.cfErrCd <= 0) {
      // UAV-45도 에이스 AI처럼 공격적으로 저공 추격하다가 낮은 확률(5%/s)로 지면 충돌 가능
      const baseProb = e.isUav45 ? 0.05 : e.ace ? (0.045 + 0.095 * nerveDmg) : 0.12;
      if (rnd() < baseProb * dt) {
        e.cfErrT = (e.ace || e.isUav45) ? (0.55 + rnd() * 0.45 + nerveDmg * 0.35) : (0.70 + rnd() * 0.50);
        e.cfErrCd = (e.ace || e.isUav45) ? 9.0 : 6.0;
      }
    }
  }

  // 지형 충돌 방지 최우선 안전장치: 시그니처 기동 중이라도 저공 위험 시 즉시 기동 중단 후 기수 상승
  const sigClimbSafe = sigActive && (
    e.sig.kind === 'STEALTH_JTURN'
    || (e.sig.kind === 'KVOCHUR_BELL' && e.sig.phase === 'CLIMB_STALL')
    || (e.sig.kind === 'F22_POWER_LOOP' && e.sig.phase === 'LOOP_UP')
    || (e.sig.kind === 'F15_HIGH_YOYO' && e.sig.phase === 'ZOOM_UP')
    || (e.sig.kind === 'F16_LAG_ROLL' && e.sig.phase === 'ARC_UP')
    || e.sig.kind === 'MIG31_ZOOM_CRANK'
    || e.sig.kind === 'MIG31_ZOOM_LOFT'
  );
  if (!e.stalling && !isCrippledSpin && !isFcsStall && !isFlameout && !sigClimbSafe && (predAgl < safeMargin || curAgl < safeMargin)) {
    const pullUpWeight = (e.cfErrT && e.cfErrT > 0) ? 0.45 : (1.0 - 0.35 * nerveDmg);
    dd = V.norm([dd[0] * 0.3, Math.max(0.35, pullUpWeight), dd[2] * 0.3]);
    if (e.psm) e.psm = null;
    if (sigActive && curAgl < Math.max(320, safeMargin * 0.72)) {
      e.sig.active = false;
      e.sig.dopplerNotch = false;
      e.sig.overrideAttitude = false;
      e.sig.pitchAng = 0;
      e.sig.yawAng = 0;
      e.sig.rollBurst = 0;
      e.sig.heatMul = null;
    }
  }
  if (e.pos[1] > 11000) dd = V.norm([dd[0], Math.min(dd[1], -0.1), dd[2]]);

  // 최종 회전 각속도 적용 (실속 상태가 방금 트리거되었으면 즉시 조종면 효율 18%로 급감; FCS 영구실속은 중력 강하 유지)
  const sigRotBoost = (sigActive && e.sig.rotCapMul) ? e.sig.rotCapMul : 1.0;
  const stallRotMul = (e.stalling && !isFcsStall) ? 0.18 : 1.0;
  const ang = V.angle(dir, dd);
  let maxRot = Math.min(nmax * G0 / Math.max(v, 70), rotCap * sigRotBoost) * stallRotMul * dt;
  let nd;
  if (useAiEnv && !anyPsm && !isFcsStall && !isCrippledSpin && ang > 1e-4) {
    // 1차 롤 지연: 선회 방향이 반전될 때 횡가속 부호가 1틱 만에 뒤집히지 않도록 기체 롤레이트(rr) 기반 감쇠
    const latRaw = V.sub(dd, V.mul(dir, V.dot(dd, dir)));
    const latLen = V.len(latRaw);
    if (latLen > 1e-5) {
      const wantLat = V.mul(latRaw, 1 / latLen);
      const tauRoll = clamp(1.0 / Math.max(2.0, (aiRefAc && aiRefAc.rr) || 3.2), 0.14, 0.36);
      const rollAlpha = Math.min(1, dt / tauRoll);
      // 초기화 임계값은 rollAlpha(=dt/tauRoll, 60Hz·rr<3rad/s에서 0.046~0.05)보다 반드시 작아야 함.
      // 0.05로 두면 재초기화 값(wantLat×rollAlpha)이 다시 임계값 미만이 되어 매 틱 리셋 → 횡가속이 5%에 고착,
      // 선회율 ~0.7°/s로 반대 방향 재돌입이 불가능해져 "적기 무한 도주"가 재발했음
      if (!e._aiLatDir || V.len(e._aiLatDir) < 1e-3) {
        e._aiLatDir = V.mul(wantLat, rollAlpha);
      } else {
        // 평행이동 보정: 기존 횡가속 방향을 현재 속도 직교 평면에 투영하되 길이를 보존한 뒤 목표 방향으로 1차 보간
        const prevLen = Math.min(1, V.len(e._aiLatDir));
        const rawProj = V.sub(e._aiLatDir, V.mul(dir, V.dot(e._aiLatDir, dir)));
        const rawProjLen = V.len(rawProj);
        const prevProj = rawProjLen > 1e-5 ? V.mul(rawProj, prevLen / rawProjLen) : [0, 0, 0];
        e._aiLatDir = [
          prevProj[0] + (wantLat[0] - prevProj[0]) * rollAlpha,
          prevProj[1] + (wantLat[1] - prevProj[1]) * rollAlpha,
          prevProj[2] + (wantLat[2] - prevProj[2]) * rollAlpha,
        ];
      }
      const curLatLen = V.len(e._aiLatDir);
      if (curLatLen > 1e-4) {
        const turnAxis = V.mul(e._aiLatDir, 1 / curLatLen);
        const effRot = Math.min(ang, maxRot * clamp(curLatLen, 0.05, 1.0));
        nd = V.norm(V.add(V.mul(dir, Math.cos(effRot)), V.mul(turnAxis, Math.sin(effRot))));
      } else {
        nd = dir;
      }
    } else {
      nd = dd;
    }
  } else {
    nd = ang <= maxRot || ang < 1e-5 ? dd : V.norm(V.add(V.mul(dir, Math.sin(ang - maxRot) / Math.sin(ang)), V.mul(dd, Math.sin(maxRot) / Math.sin(ang))));
  }
  const actualTurnG = (V.angle(dir, nd) / Math.max(dt, 1e-4)) * v / G0;

  // [3-2] X-40 ENSI 신경 손상(gLimit 감소) 처리 (공격 스냅 & 방어 사이드스텝 모두 동일 누적)
  if (e.isX40 && typeof MISSION55 !== 'undefined') {
    const psmG = isPsm ? (e.gLimit * 0.55) : 0;
    const sigG = (sigActive && e.sig.kind === 'ENSI_SNAP')
      ? (e.sig.phase === 'SNAP' ? e.gLimit * 0.92 : e.gLimit * 0.48)
      : (sigActive && e.sig.kind === 'X40_SIDESTEP')
        ? (e.gLimit * 0.84)
        : 0;
    const usedG = Math.max(actualG, psmG, sigG);
    e.curG = usedG;
    if (usedG >= e.gLimit * MISSION55.degradeRatio && e.gLimit > MISSION55.minG) {
      const snapExtra = (sigActive && e.sig.kind === 'ENSI_SNAP' && e.sig.phase === 'SNAP') ? 2.1
        : (sigActive && e.sig.kind === 'X40_SIDESTEP') ? 1.85
        : 1.0;
      e.gLimit = Math.max(MISSION55.minG, e.gLimit - MISSION55.degradeRate * snapExtra * dt);
      e.gMax = e.gLimit;
    }
  }

  // [4] 유도 항력(선회 에너지 손실) 및 중력 가감속 반영
  let maxDecel = e.isX40 ? (anyPsm ? 195 : 115) : ((e.ace || e.isUav45) ? 65 : 30);
  let maxAccel = (e.isX40 ? 55 : ((e.ace || e.isUav45) ? 24 : 12)) * (isFlameout ? 0 : clamp(1 - 0.72 * engDmgRatio, 0.18, 1.0)) * hpmThr;
  if (sigActive) {
    if (e.sig.maxDecel) maxDecel = Math.max(maxDecel, e.sig.maxDecel);
    if (e.sig.maxAccel) maxAccel = Math.max(maxAccel, e.sig.maxAccel);
  }
  const minSpdFloor = (sigActive && e.sig.minSpd) ? e.sig.minSpd : 40;
  let nv;
  if (useAiEnv && !anyPsm && !isFlameout && !(sigActive && e.sig.maxAccel) && typeof thrustAt === 'function') {
    // 비추력 여유 Ps = (T - D(n)) / m - g*sin(gamma) 기반 속도 갱신 (고G 선회 중 부당한 가속 방지)
    const rhoAi = dens(e.pos[1]);
    const qAi = 0.5 * rhoAi * v * v;
    const sAi = Math.max(8, aiRefAc.S || 30);
    const qSAi = Math.max(1, qAi * sAi);
    const mAi = Math.max(2500, ((aiRefAc.emptyLb || 20000) + 0.65 * (aiRefAc.fuelLb || 8000) + 1800) * LB);
    const tPairAi = thrustAt(aiRefAc, 1.0, !aiRefAc.noAb, e.pos[1], aiMach, { rho: rhoAi, isSc: !!aiRefAc.supercruise });
    const engHealthAi = clamp(1 - 0.72 * engDmgRatio, 0.18, 1.0);
    const tAi = (!aiRefAc.noAb ? tPairAi.wetT : tPairAi.dryT) * engHealthAi * hpmThr;
    const loadGAi = Math.hypot(1.0, Math.max(actualTurnG, actualG * 0.85));
    const clAi = (loadGAi * mAi * G0) / qSAi;
    const efAi = typeof getEnergyFightSpec === 'function' ? getEnergyFightSpec(aiRefAc) : { turnDragMul: 1 };
    const cd0Ai = (aiRefAc.cd0 || 0.016) + 0.004;
    const kAi = (aiRefAc.k || 0.08) * (efAi.turnDragMul || 1.0);
    const wcdAi = typeof waveCD === 'function' ? waveCD(aiMach, !!aiRefAc.supercruise, aiRefAc) : 0;
    const qWallAi = typeof qWallCdAt === 'function' ? qWallCdAt(aiRefAc, qAi) : 0;
    const dAi = qSAi * (cd0Ai + wcdAi + qWallAi + kAi * clAi * clAi);
    const climbG = (sigActive && e.sig.kind === 'STEALTH_JTURN') ? 0 : nd[1] * G0;
    const psAccel = clamp((tAi - dAi) / mAi - climbG, -maxDecel, Math.max(maxAccel * 1.45, 22));
    const wantSpd = e.stalling ? (v + 35) : Math.max(minSpdFloor, spd);
    if (psAccel < 0) {
      // 선회 항력이 추력을 초과(지속 G 초과): 목표 속도와 무관하게 에너지 감속
      const decelRate = wantSpd < v ? Math.max(-maxDecel, psAccel - 6) : psAccel;
      nv = v + decelRate * dt;
    } else if (wantSpd >= v) {
      nv = v + Math.min(wantSpd - v, psAccel * dt);
    } else {
      // 감속 명령: 스로틀 다운/에어브레이크로 부드럽게 감속
      nv = v + Math.max(wantSpd - v, -maxDecel * dt);
    }
    nv = Math.max(minSpdFloor, nv);
  } else {
    const turnBleed = ((e.kind === 'escort' || e.isUav45) && !anyPsm) ? Math.max(0, actualG - 5.5) * (e.isX40 ? 1.8 : (e.isUav45 ? 2.8 : 4.2)) : 0;
    const climbGravity = ((e.kind === 'escort' || e.isUav45 || isFlameout) && !anyPsm && !(sigActive && e.sig.kind === 'STEALTH_JTURN')) ? nd[1] * G0 * 1.15 : 0;
    const effTargetSpd = isFlameout ? Math.min(v, 110) : (e.stalling ? (v + 35) : Math.max(minSpdFloor, spd - turnBleed * 1.5));

    nv = v + clamp(effTargetSpd - v, -maxDecel * dt, maxAccel * dt) - (turnBleed + climbGravity + (isFlameout ? 4.5 : 0)) * dt;
    nv = Math.max(minSpdFloor, nv);
  }

  const old = e.vel; e.vel = V.mul(nd, nv);
  e.acc = V.mul(V.sub(e.vel, old), 1 / dt);
  e.pos = V.madd(e.pos, e.vel, dt);

  const lat = V.madd(V.mul(nd, 0), e.acc, 1);
  let u = V.add([0, G0, 0], lat); u = V.sub(u, V.mul(nd, V.dot(u, nd)));
  // 수직 급상승(+Y)·테일슬라이드(크보추어의 벨) 시 짐벌락 NaN 방지
  if (V.len(u) < 1e-4) {
    const refUp = (e.u && V.len(e.u) > 0.5) ? e.u : [0, 0, 1];
    u = V.sub(refUp, V.mul(nd, V.dot(refUp, nd)));
    if (V.len(u) < 1e-4) u = V.sub([1, 0, 0], V.mul(nd, nd[0]));
  }
  let fBasis = nd, uBasis = V.norm(u), rBasis = V.cross(uBasis, fBasis);
  if (V.len(rBasis) < 1e-4) rBasis = (e.r && V.len(e.r) > 0.5) ? e.r.slice() : [1, 0, 0];
  else rBasis = V.norm(rBasis);
  uBasis = V.cross(fBasis, rBasis);

  if (isSigPsm) {
    const pAng = e.sig.pitchAng || 0;
    if (Math.abs(pAng) > 1e-4) {
      const pitchAxis = (e.sig.axis && V.len(e.sig.axis) > 0.5) ? V.norm(e.sig.axis) : rBasis;
      fBasis = V.norm(rotV(fBasis, pitchAxis, pAng));
      uBasis = V.norm(rotV(uBasis, pitchAxis, pAng));
      const cr = V.cross(uBasis, fBasis);
      rBasis = V.len(cr) > 1e-4 ? V.norm(cr) : rBasis;
      uBasis = V.cross(fBasis, rBasis);
    }
    const yAng = e.sig.yawAng || 0;
    if (Math.abs(yAng) > 1e-4) {
      fBasis = V.norm(rotV(fBasis, uBasis, yAng));
      rBasis = V.norm(rotV(rBasis, uBasis, yAng));
      const cu = V.cross(fBasis, rBasis);
      uBasis = V.len(cu) > 1e-4 ? V.norm(cu) : uBasis;
    }
    const rBurst = e.sig.rollBurst || 0;
    if (Math.abs(rBurst) > 1e-4) {
      rBasis = V.norm(rotV(rBasis, fBasis, rBurst));
      uBasis = V.norm(rotV(uBasis, fBasis, rBurst));
    }
  } else if (isPsm) {
    const pitchAxis = e.psm.axis || rBasis;
    fBasis = V.norm(rotV(nd, pitchAxis, e.psm.pitchAng));
    uBasis = V.norm(rotV(uBasis, pitchAxis, e.psm.pitchAng));
    rBasis = V.norm(V.cross(uBasis, fBasis));
    uBasis = V.cross(fBasis, rBasis);
  }

  if (isFcsStall) {
    // 영구 실속 기체는 고받음각 피치 발산 + 불규칙 스핀 롤을 동반하며 추락
    e.spinAngle = (e.spinAngle || 0) + e.fcsStall * 4.4 * dt;
    e.stallPitchPhase = (e.stallPitchPhase || 0) + 3.6 * dt;
    const pitchTumble = (42 + 24 * Math.sin(e.stallPitchPhase)) * D2R;
    fBasis = V.norm(rotV(fBasis, rBasis, pitchTumble));
    uBasis = V.norm(V.cross(fBasis, rBasis));
    rBasis = V.norm(rotV(rBasis, fBasis, e.spinAngle));
    uBasis = V.norm(V.cross(fBasis, rBasis));
  } else if (isCrippledSpin) {
    e.spinAngle = (e.spinAngle || 0) + e.crippledSpin * 5.2 * dt;
    rBasis = V.norm(rotV(rBasis, fBasis, e.spinAngle));
    uBasis = V.norm(V.cross(fBasis, rBasis));
  }
  e.f = fBasis; e.u = uBasis; e.r = rBasis;
  e.sigSupercruise = !!(sigActive && e.sig.kind === 'STEALTH_JTURN' && e.sig.phase === 'ZOOM_CLIMB');
  if (isFlameout || hpmCut) {
    e.ab = false;
    e.heat = 0.35;
  } else if (e._apexCutAb) {
    e.ab = false;
    e.heat = 0.72;
    e._apexCutAb = false;
  } else if (sigActive && e.sig.heatMul != null) {
    e.ab = false;
    e.heat = clamp(e.sig.heatMul, 0.45, 2.5);
  } else {
    e.ab = !e.isCasWingman && !thermalAbLock && (nv > 280 || anyPsm || e.sigSupercruise || !!e.abForce);
    e.heat = e.sigSupercruise ? 2.5 : (e.ab ? 2.2 : 1);
  }
}

// ----- ACE 난이도 전용: 자신과 상대 기체의 상성을 비교해 원서클(Radius) / 투서클(Rate) / 수직 에너지전(Vertical) 선택 -----
function aceDogfightBfm(W, e, P, rel, d) {
  const myKey = e.isUav45 ? 'f16' : (e.ace || e.code || '16');
  const plKey = (P.ac && P.ac.key) || P.ace || P.code || 'f16';
  const myP = BFM_PROFILE[myKey] || BFM_PROFILE['16'];
  const plP = BFM_PROFILE[plKey] || BFM_PROFILE.f16;

  const curSpd = V.len(e.vel);
  const altDiff = e.pos[1] - P.pos[1];
  const isAllRounder = myP.rateScore >= 8.2 && myP.radiusScore >= 8.2 && myP.energyScore >= 8.2;

  const wRate   = Math.max(0.1, (myP.rateScore - plP.rateScore) * 1.4 + myP.rateScore * 0.35 + (Math.abs(curSpd - myP.cornerSpd) < 35 ? 2.2 : 0));
  const wRadius = Math.max(0.1, (myP.radiusScore - plP.radiusScore) * 1.4 + myP.radiusScore * 0.35 + (d < 2200 ? 2.5 : 0));
  const wVert   = Math.max(0.1, (myP.energyScore - plP.energyScore) * 1.4 + myP.energyScore * 0.35 + (curSpd > myP.cornerSpd + 30 || altDiff > 300 ? 2.6 : 0));

  const pFwdH = V.norm([P.f[0], 0, P.f[2]]);
  const eFwdH = V.norm([e.f[0], 0, e.f[2]]);
  const losH  = V.norm([rel[0], 0, rel[2]]);
  const pTurnSign = (losH[2] * pFwdH[0] - losH[0] * pFwdH[2]) >= 0 ? 1 : -1;
  const sidePerp  = [losH[2], 0, -losH[0]];
  const headOn    = V.dot(eFwdH, pFwdH) < -0.15;

  const offsetSign = headOn ? -pTurnSign : pTurnSign;
  const tailPt = V.madd(P.pos, P.f, -clamp(d * 0.28, 120, 900));
  const pt2C = V.madd(tailPt, sidePerp, offsetSign * clamp(d * 0.38, 220, 1400));
  pt2C[1] = P.pos[1] + clamp(altDiff * 0.3, -250, 350);

  const leadPt = V.madd(P.pos, P.vel, Math.min(d / 750, 1.4));
  const pt1C = V.madd(leadPt, sidePerp, pTurnSign * clamp(d * 0.18, 80, 450));
  pt1C[1] = P.pos[1] + 120;

  const climbPhase = e.pos[1] < P.pos[1] + 650 && d > 1100;
  const ptVert = V.madd(P.pos, P.vel, d / 650);
  ptVert[1] += climbPhase ? 950 : 100;

  let targetPt, spd = myP.cornerSpd || 220, nmax = (e.gMax || 8.5) + 1.0;
  if (isAllRounder) {
    const sumW = wRate + wRadius + wVert;
    const kr = wRate / sumW, kd = wRadius / sumW, kv = wVert / sumW;
    targetPt = [
      pt2C[0] * kr + pt1C[0] * kd + ptVert[0] * kv,
      pt2C[1] * kr + pt1C[1] * kd + ptVert[1] * kv,
      pt2C[2] * kr + pt1C[2] * kd + ptVert[2] * kv,
    ];
    spd = myP.cornerSpd * kr + Math.max(155, myP.cornerSpd - 22) * kd + (myP.cornerSpd + 50) * kv;
    nmax += 0.8 * kd + 0.4 * kv;
    e.bfmMode = 'HYBRID';
  } else if (wRate >= wRadius && wRate >= wVert) {
    targetPt = pt2C; spd = myP.cornerSpd; e.bfmMode = 'TWO_CIRCLE';
  } else if (wRadius >= wRate && wRadius >= wVert) {
    targetPt = pt1C; spd = d < 2200 ? Math.max(155, myP.cornerSpd - 25) : myP.cornerSpd; nmax += 0.8; e.bfmMode = 'ONE_CIRCLE';
  } else {
    targetPt = ptVert; spd = Math.max(myP.cornerSpd + 45, 295); e.bfmMode = 'VERTICAL';
  }

  let dd = V.norm(V.sub(targetPt, e.pos));
  if (V.angle(rel, e.f) < 22 * D2R && d < 2200) {
    const tof = d / 900;
    dd = V.norm(V.sub(V.madd(P.pos, P.vel, tof), e.pos));
  }
  return { dd, spd, nmax };
}

// 적 호위기/에이스 기종(동구권 vs 서방권)에 따라 1번 IR 미사일 슬롯 및 플랭커 전용 장거리 열추적 R-27ET 자동 매핑
// 그 기체가 단 무장의 키. 슬롯이 비었거나 종류가 다르면 서방 기본값.
function enemyIrKey(e) { return (e.slot1 && WPN[e.slot1] && WPN[e.slot1].seek === 'IR') ? e.slot1 : 'aim9'; }
function enemyArhKey(e) { return (e.slot2 && WPN[e.slot2] && WPN[e.slot2].seek === 'ARH') ? e.slot2 : 'aim120'; }
function ensureEnemyIrSlot(e) {
  if (!e) return;
  if (!e.st) e.st = { aim120: 2, aim7: 0, aim9: 4, gun: 400, cm: 20 };
  const et = ENEMY_TYPES[e.code];
  const k = e.ace || (et && et.model) || '';
  if ((k === 'su27' || k === 'su33' || k === 'su35' || e.isAquila) && e.st.r27et == null) {
    const isLowDiff = typeof DIFF !== 'undefined' && (DIFF.key === 'easy' || DIFF.key === 'normal');
    e.st.r27et = isLowDiff ? 1 : 2;
    e.mslEtT = isLowDiff ? 5.0 : 2.0;
  }
  if (e.slot1) return;
  if (!e.ace && et && et.irSlot) { e.slot1 = et.irSlot; return; }
  if (k === 'su57') e.slot1 = 'r74';
  else if (k === 'su27' || k === 'su33' || k === 'su35' || k === 'su34' || k === 'su24' || k === 'mig31') e.slot1 = 'r73';
  else if (k === 'rafale' || e.isSubRafale) e.slot1 = 'mica_ir';
  else if (k === 'a10') e.slot1 = 'aim9m';
  else e.slot1 = 'aim9';
}

// =====================================================================
// 에이스 & 정예 편대(샤힌/텐그리) 시그니처 기동 시스템
// =====================================================================
function getSigDiff() {
  const k = (typeof DIFF !== 'undefined' && DIFF.key) ? DIFF.key : 'normal';
  return (typeof SIG_DIFF_SCALE !== 'undefined' && SIG_DIFF_SCALE[k]) ? SIG_DIFF_SCALE[k] : { cdMul: 1, chanceMul: 1, powerMul: 1 };
}

function spawnSigFx(W, type, pos, extra) {
  if (!W || !W.fx || W.fx.length >= 180) return;
  W.fx.push(Object.assign({ type, pos: pos.slice(), t: 0, dur: 0.75, r0: 5, r1: 28 }, extra || {}));
}

function emitSigWingVapor(W, e, spread, dur) {
  if (!W || !e || !e.r) return;
  const s = spread || 5.2;
  spawnSigFx(W, 'sigVapor', V.madd(e.pos, e.r, s), { dur: dur || 0.72, r0: 3.5, r1: 22 });
  spawnSigFx(W, 'sigVapor', V.madd(e.pos, e.r, -s), { dur: dur || 0.72, r0: 3.5, r1: 22 });
}

// 정예 편대(샤힌 편대: isShaheen / 텐그리 스카이레이더: isTengri) 전용 협동 Drag & Bag 코디네이터
// 일반 양산기(F-16C, F-15E, F/A-18E 호위기 및 아레나 혼성/미션 5 추격기)에는 절대 적용되지 않음!
function stepSquadronDragBag(W, dt) {
  if (!W || !W.escorts || !W.player || !W.player.alive) return;
  const P = W.player;
  const sd = getSigDiff();

  // 이전 틱의 역할 태그 초기화
  for (const e of W.escorts) {
    if (e.dragBagRole) { e.dragBagRole = null; e.dragBagSide = 0; e.dragBagStage = null; }
  }

  // 샤힌 편대(M5 주 목표) / 텐그리 스카이레이더(M4)만 별도 풀로 분리
  const squads = [
    { key: 'SHAHEEN', members: W.escorts.filter((e) => e.alive && !e.retreating && e.isShaheen) },
    { key: 'TENGRI',  members: W.escorts.filter((e) => e.alive && !e.retreating && e.isTengri) },
  ];
  const activeSquad = squads.find((sq) => sq.members.length >= 2);
  if (!activeSquad) {
    W.dragBag = null;
    return;
  }

  if (!W.dragBag || W.dragBag.squad !== activeSquad.key) {
    W.dragBag = { squad: activeSquad.key, stage: 'IDLE', dragId: null, bagId: null, t: 0, cd: 3.0 * sd.cdMul, side: 1 };
  }
  const db = W.dragBag;
  if (db.cd > 0) db.cd = Math.max(0, db.cd - dt);

  const byId = (id) => activeSquad.members.find((m) => m.id === id) || null;
  let drag = byId(db.dragId);
  let bag = byId(db.bagId);

  if (db.stage === 'SETUP' || db.stage === 'DIVE') {
    db.t += dt;
    // 생존 또는 교전 유효성 상실 시 해제
    if (!drag || !bag || drag === bag) {
      db.stage = 'IDLE'; db.dragId = null; db.bagId = null; db.cd = 10 * sd.cdMul;
      return;
    }
    const dBag = V.dist(bag.pos, P.pos);
    const pAimAtBag = V.angle(V.sub(bag.pos, P.pos), P.f) < 28 * D2R && dBag < 5500;
    const mslAtBag = !!(bag.def && W.t >= bag.def.react);
    // 파훼법: 플레이어가 RWR/B-Scope로 고고도 Bag 기체를 먼저 확인하고 기수를 돌리거나 미사일로 견제하면 즉시 협공 해제!
    if (pAimAtBag || mslAtBag || db.t > 12.0) {
      db.stage = 'IDLE';
      db.dragId = null;
      db.bagId = null;
      db.cd = 15.0 * sd.cdMul;
      return;
    }
    if (db.stage === 'SETUP') {
      const altGain = bag.pos[1] - P.pos[1];
      if ((altGain >= 950 && dBag <= 3400 && db.t >= 2.2) || db.t >= 4.8) {
        db.stage = 'DIVE';
        db.t = 0;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_drag_bag', bag);
      }
    } else if (db.stage === 'DIVE') {
      if (dBag < 750 || db.t >= 4.6) {
        db.stage = 'IDLE';
        db.dragId = null;
        db.bagId = null;
        db.cd = 16.0 * sd.cdMul;
        return;
      }
    }
    drag.dragBagRole = 'DRAG';
    drag.dragBagSide = db.side;
    drag.dragBagStage = db.stage;
    bag.dragBagRole = 'BAG';
    bag.dragBagSide = db.side;
    bag.dragBagStage = db.stage;
    return;
  }

  // IDLE -> 발동 체크: 플레이어가 정예 편대 1기를 2.8km 이내 전방 ±30°로 집요하게 추격 중일 때
  if (db.cd > 0) return;
  const R = P.radar;
  let chased = null, bestAng = 30 * D2R;
  for (const m of activeSquad.members) {
    const relP = V.sub(m.pos, P.pos), dm = V.len(relP);
    if (dm > 2800 || dm < 280) continue;
    const angP = V.angle(relP, P.f);
    const isTgt = R && R.tgt === m.id;
    if (angP < bestAng || (isTgt && angP < 36 * D2R && !chased)) {
      bestAng = angP;
      chased = m;
    }
  }
  if (!chased) return;

  // 여유 편대원 중 가장 유리한 고도/거리의 기체를 Bag으로 지정 (미사일 회피 중인 기체 제외)
  let bestBag = null, bestScore = -1e9;
  for (const o of activeSquad.members) {
    if (o === chased) continue;
    if (o.def && W.t >= o.def.react) continue;
    const dO = V.dist(o.pos, P.pos);
    if (dO > 12000) continue;
    const score = (o.pos[1] - P.pos[1]) * 0.8 - dO * 0.35;
    if (score > bestScore) { bestScore = score; bestBag = o; }
  }
  if (!bestBag) return;

  if (rnd() < clamp(1.4 * sd.chanceMul * dt, 0, 1)) {
    const pFwdH = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
    const pRightH = [pFwdH[2], 0, -pFwdH[0]];
    const sideDot = V.dot(V.sub(bestBag.pos, P.pos), pRightH);
    db.stage = 'SETUP';
    db.dragId = chased.id;
    db.bagId = bestBag.id;
    db.t = 0;
    db.side = sideDot >= 0 ? 1 : -1;
    chased.dragBagRole = 'DRAG';
    chased.dragBagSide = db.side;
    chased.dragBagStage = 'SETUP';
    bestBag.dragBagRole = 'BAG';
    bestBag.dragBagSide = db.side;
    bestBag.dragBagStage = 'SETUP';
  }
}

// 방어 시그니처 기동 중 위협 유형(IR/ARH/SARH)에 맞춰 최적 기만체 자동 사출 헬퍼
function fireSigCountermeasure(W, e, pairs, preferredMode) {
  if (!e || !e.st || (e.st.cm || 0) <= 0 || typeof dropCM !== 'function') return false;
  let mode = preferredMode || 'BOTH';
  if (e.def && e.def.m && e.def.m.alive && e.def.m.w) {
    mode = e.def.m.w.seek === 'IR' ? 'FLARE' : 'CHAFF';
  }
  dropCM(W, e, pairs || 2, mode);
  return true;
}

// 개별 에이스 시그니처 기동 상태 머신 (공격 + 방어 쌍 체계, 전 난이도 발동, 크보추어의 벨은 NORMAL+):
// - DRAGONFLY 1 (su35): [공격] 푸가초프 코브라 역전 + 크보추어의 벨(NORMAL+) / [방어] 3D TVC 플랫 빔 노치 브레이크
// - COMMISSAR (f22):    [공격] 2D TVC 파워 루프 스냅샷 / [방어] 스텔스 J-턴 & 줌 클라임 (채프 연동)
// - GHOST 1 (su57):     [공격] 3D TVC 플랫 피벗 스냅샷 / [방어] 쿨비트 & DIRCM 복합 회피
// - MOON 11 (x40):      [공격] ENSI 60G 스냅 페이크 & 레일건 스냅샷 / [방어] ENSI 직교 사이드스텝 회피 (신경손상 동일 누적)
// (SOLO WING PIXY / adfx02는 전용 3페이즈 블록에서 통합 제어, 일반 양산기는 stepStandardSignatureManeuver에서 처리)
function stepAceSignatureManeuver(W, e, P, rel, d, dt) {
  const isTargetAce = e.ace === 'su35' || e.ace === 'f22' || e.ace === 'su57' || !!e.isX40;
  if (!isTargetAce || !P || !P.alive || e.retreating) return null;

  const sd = getSigDiff();
  const agl = e.pos[1] - terrainH(e.pos[0], e.pos[2]);
  const spdCur = V.len(e.vel);
  const spdKt = spdCur * 1.94384;
  const toPlayerDir = V.norm(rel);
  const playerOnMyTail = V.dot(toPlayerDir, e.f) < -0.20 && V.dot(P.f, V.mul(toPlayerDir, -1)) > 0.35;
  const defending = !!(e.def && W.t >= e.def.react);

  let inboundMsl = null, inboundRadarMsl = null, inboundIrMsl = null, nearestMslD = 1e9;
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.lost || m.tgt !== e) continue;
    const dm = V.dist(m.pos, e.pos);
    if (!isEnemyRadarMissileDetected(e, m, dm, 11000)) continue;
    if (dm < 11000 && dm < nearestMslD) { nearestMslD = dm; inboundMsl = m; }
    if (m.w && m.w.seek !== 'IR' && dm < 11000 && !inboundRadarMsl) inboundRadarMsl = m;
    if (m.w && m.w.seek === 'IR' && dm < 5500 && !inboundIrMsl) inboundIrMsl = m;
  }

  if (e.sigGlobalCd > 0) e.sigGlobalCd = Math.max(0, e.sigGlobalCd - dt);
  if (e.sigOffCd > 0) e.sigOffCd = Math.max(0, e.sigOffCd - dt);
  if (e.sigDefCd > 0) e.sigDefCd = Math.max(0, e.sigDefCd - dt);
  if (e.sigCobraCd > 0) e.sigCobraCd = Math.max(0, e.sigCobraCd - dt);
  if (e.sigBellCd > 0) e.sigBellCd = Math.max(0, e.sigBellCd - dt);

  // ---------------- [A] 이미 시그니처 기동 수행 중인 경우: 단계 진행 ----------------
  if (e.sig && e.sig.active && !e.sig.isStd && !e.sig.isBfm) {
    const S = e.sig;
    S.t += dt;
    S.fxT = (S.fxT || 0) - dt;

    // 공격 기동 중 초근접 미사일 위협(2.2km 이내) 시 즉각 중단하고 방어 전환 허용 (단 크보추어 벨·스냅은 예외)
    if (S.role === 'OFFENSE' && S.kind !== 'KVOCHUR_BELL' && S.kind !== 'ENSI_SNAP' && inboundMsl && nearestMslD < 2200) {
      S.active = false; S.overrideAttitude = false; S.pitchAng = 0; S.yawAng = 0; S.rollBurst = 0; S.dopplerNotch = false; S.heatMul = null;
      return null;
    }

    // 1-a) DRAGONFLY 1 (Su-35S) [공격] — 푸가초프 코브라 역전 (Cobra Reversal)
    if (S.kind === 'COBRA_REV') {
      if (S.phase === 'PITCH_UP') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.pitchAng = Math.sin(u * Math.PI * 0.5) * (95 * D2R);
        S.yawAng = 0;
        S.overrideAttitude = true;
        S.maxDecel = 245 * clamp(sd.powerMul, 0.85, 1.2);
        S.maxAccel = 45;
        if (S.fxT <= 0) { S.fxT = 0.08; emitSigWingVapor(W, e, 5.5, 0.85); }
        const holdDir = V.norm(V.add(S.initDir, [0, 0.14, 0]));
        if (S.t >= S.dur1) {
          S.phase = 'NOSE_DROP';
          S.t = 0;
          S.shotDone = false;
        }
        return { dd: holdDir, spd: 92, nmax: (e.gMax || 12) * 1.2, allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.pitchAng = (1 - u) * (95 * D2R) * (1 - u);
        S.yawAng = 0;
        S.overrideAttitude = true;
        S.maxDecel = 90;
        S.maxAccel = 95 * clamp(sd.powerMul, 0.85, 1.2);
        if (S.fxT <= 0 && u < 0.6) { S.fxT = 0.1; emitSigWingVapor(W, e, 5.2, 0.6); }
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 850, 0.65));
        const aimDir = V.norm(V.sub(leadPt, e.pos));
        const angNow = V.angle(rel, e.f);
        if (!S.shotDone && d < 3200 && angNow < 36 * D2R && e.st.aim9 > 0 && irLockOK(e, P, null, 40)) {
          e.st.aim9--; e.msl9T = 4.5 * sd.cdMul; S.shotDone = true;
          launch(W, e, enemyIrKey(e), P);
        }
        if (d < 1550 && angNow < 14 * D2R) {
          gunFire(W, e, dt, 0.013, 4, 85);
        }
        if (S.t >= S.dur2) {
          S.active = false; S.overrideAttitude = false; S.pitchAng = 0;
        }
        return { dd: aimDir, spd: 295, nmax: (e.gMax || 12) * 1.35 * clamp(sd.powerMul, 0.85, 1.2), allowWeapons: true };
      }
    }

    // 1-b) DRAGONFLY 1 (Su-35S) [공격·복합] — 크보추어의 벨 (Kvochur's Bell, NORMAL 이상 한정)
    if (S.kind === 'KVOCHUR_BELL') {
      if (S.phase === 'CLIMB_STALL') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = u > 0.72;
        S.minSpd = 36;
        S.maxDecel = 195 * clamp(sd.powerMul, 0.9, 1.2);
        S.maxAccel = 50;
        S.pitchAng = Math.sin(u * Math.PI * 0.5) * (24 * D2R);
        S.rotCapMul = 1.65;
        const upDir = V.norm([S.initH[0] * 0.14, 0.99, S.initH[2] * 0.14]);
        if (S.fxT <= 0) { S.fxT = 0.09; emitSigWingVapor(W, e, 5.6, 0.85); }
        if (S.t >= S.dur1) {
          S.phase = 'TAILSLIDE_PIVOT';
          S.t = 0;
          S.cmDropped = false;
          spawnSigFx(W, 'sigVapor', e.pos, { dur: 1.05, r0: 7, r1: 36 });
        }
        return { dd: upDir, spd: 42, nmax: (e.gMax || 12) * 1.3, allowWeapons: false };
      } else if (S.phase === 'TAILSLIDE_PIVOT') {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = true;
        S.minSpd = 35;
        S.maxDecel = 160;
        S.maxAccel = 55;
        S.rotCapMul = 2.1;
        S.pitchAng = (24 * D2R) + u * (152 * D2R);
        if (!S.cmDropped && e.st.cm > 0 && inboundRadarMsl) {
          S.cmDropped = true;
          fireSigCountermeasure(W, e, 2, 'CHAFF');
        }
        if (S.fxT <= 0) { S.fxT = 0.11; spawnSigFx(W, 'sigVapor', e.pos, { dur: 0.9, r0: 5, r1: 28 }); }
        const downDir = V.norm([toPlayerDir[0] * 0.35, -0.92, toPlayerDir[2] * 0.35]);
        if (S.t >= S.dur2) {
          S.phase = 'BELL_DIVE';
          S.t = 0;
          S.dopplerNotch = false;
          S.shotDone = false;
        }
        return { dd: downDir, spd: 38, nmax: (e.gMax || 12) * 1.5, allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur3, 0, 1);
        S.overrideAttitude = u < 0.35;
        S.pitchAng = Math.max(0, (1 - u / 0.35) * (32 * D2R));
        S.dopplerNotch = false;
        S.minSpd = 40;
        S.maxDecel = 80;
        S.maxAccel = 145 * clamp(sd.powerMul, 0.9, 1.2);
        S.rotCapMul = 1.45;
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 850, 0.7));
        const diveAim = V.norm(V.sub(leadPt, e.pos));
        const angNow = V.angle(rel, e.f);
        if (!S.shotDone && u > 0.25 && d < 3500 && angNow < 36 * D2R && e.st.aim9 > 0 && irLockOK(e, P, null, 40)) {
          e.st.aim9--; e.msl9T = 4.5 * sd.cdMul; S.shotDone = true;
          launch(W, e, enemyIrKey(e), P);
        }
        if (u > 0.2 && d < 1650 && angNow < 14 * D2R) {
          gunFire(W, e, dt, 0.013, 4, 85);
        }
        if (S.t >= S.dur3 || agl < 420) {
          S.active = false; S.overrideAttitude = false; S.dopplerNotch = false; S.pitchAng = 0;
        }
        return { dd: diveAim, spd: 335 * clamp(sd.powerMul, 0.95, 1.15), nmax: (e.gMax || 12) * 1.35, allowWeapons: true };
      }
    }

    // 1-c) DRAGONFLY 1 (Su-35S) [신규 방어] — 3D TVC 플랫 빔 노치 브레이크 (TVC Flat Beam Notch)
    if (S.kind === 'SU35_BEAM_BREAK') {
      if (S.phase === 'BEAM_PIVOT') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = u > 0.12 && u < 0.92;
        S.heatMul = 0.58; // 아이들 추력 억제 + 플레어 기만 효율 상승
        S.pitchAng = Math.sin(u * Math.PI * 0.7) * (24 * D2R);
        S.yawAng = S.side * Math.sin(u * Math.PI) * (54 * D2R); // 3D TVC 수평 요 편향 빔 고정
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.85) * (62 * D2R);
        S.rotCapMul = 2.0;
        S.maxDecel = 170 * clamp(sd.powerMul, 0.88, 1.18);
        S.maxAccel = 55;
        if (!S.cmDropped && u > 0.14) {
          S.cmDropped = true;
          fireSigCountermeasure(W, e, 2, 'BOTH');
          spawnSigFx(W, 'sigVapor', e.pos, { dur: 0.85, r0: 6, r1: 30 });
        }
        if (S.cmStage < 2 && u > 0.58) {
          S.cmStage = 2;
          fireSigCountermeasure(W, e, 2, 'BOTH');
        }
        if (S.fxT <= 0) { S.fxT = 0.085; emitSigWingVapor(W, e, 5.6, 0.82); }
        const beamDir = V.norm([S.beamH[0], -0.22 * u, S.beamH[2]]);
        if (S.t >= S.dur1) {
          S.phase = 'DIVE_ACCEL';
          S.t = 0;
          S.dopplerNotch = false;
          S.heatMul = null;
        }
        return { dd: beamDir, spd: 165, nmax: (e.gMax || 12) * 1.4, allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = u < 0.45;
        S.dopplerNotch = false;
        S.heatMul = null;
        S.pitchAng = Math.max(0, (1 - u / 0.45) * (16 * D2R));
        S.yawAng = S.side * Math.max(0, (1 - u / 0.45)) * (24 * D2R);
        S.rollBurst = S.side * Math.max(0, (1 - u / 0.5)) * (32 * D2R);
        S.maxAccel = 135 * clamp(sd.powerMul, 0.9, 1.18);
        S.maxDecel = 60;
        if (S.fxT <= 0 && u < 0.55) { S.fxT = 0.11; emitSigWingVapor(W, e, 5.3, 0.6); }
        const diveY = agl > 750 ? -0.34 * (1 - u * 0.6) : 0.08;
        const escapeDir = V.norm([S.beamH[0], diveY, S.beamH[2]]);
        if (S.t >= S.dur2) {
          S.active = false; S.overrideAttitude = false; S.pitchAng = 0; S.yawAng = 0; S.rollBurst = 0;
        }
        return { dd: escapeDir, spd: 340 * clamp(sd.powerMul, 0.92, 1.14), nmax: (e.gMax || 12) * 1.25, allowWeapons: false };
      }
    }

    // 2-a) COMMISSAR (F-22A) [방어] — 스텔스 J-턴 & 줌 클라임 + 채프 연계
    if (S.kind === 'STEALTH_JTURN') {
      if (S.phase === 'JTURN') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = Math.sin(u * Math.PI) * (68 * D2R);
        S.rotCapMul = 1.85 * clamp(sd.powerMul, 0.85, 1.2);
        S.maxDecel = 145;
        S.maxAccel = 70;
        if (!S.cmDropped && u > 0.16 && (inboundMsl || defending)) {
          S.cmDropped = true;
          fireSigCountermeasure(W, e, 2, 'CHAFF');
        }
        if (S.fxT <= 0) { S.fxT = 0.09; emitSigWingVapor(W, e, 5.2, 0.75); }
        const pullDir = V.norm([S.escapeH[0] * 0.25, 0.96, S.escapeH[2] * 0.25]);
        if (S.t >= S.dur1) {
          S.phase = 'ZOOM_CLIMB';
          S.t = 0;
          S.pitchAng = 0;
          S.overrideAttitude = false;
        }
        return { dd: pullDir, spd: 210, nmax: (e.gMax || 11) * 1.55 * clamp(sd.powerMul, 0.85, 1.2), allowWeapons: false };
      } else if (S.phase === 'ZOOM_CLIMB') {
        S.overrideAttitude = false;
        S.pitchAng = 0;
        S.maxAccel = 95 * clamp(sd.powerMul, 0.85, 1.15);
        S.maxDecel = 65;
        const climbDir = V.norm([S.escapeH[0] * 0.40, 0.91, S.escapeH[2] * 0.40]);
        const targetSpd = 365 * clamp(sd.powerMul, 0.88, 1.12);
        if (S.t >= S.dur2 || e.pos[1] >= 8800 || d > 3600 || (d > 2600 && e.pos[1] > P.pos[1] + 1350) || (e.recommitT || 0) > 0) {
          S.phase = 'RECOMMIT_CURVE';
          S.t = 0;
          e.sigSupercruise = false;
        }
        return { dd: climbDir, spd: targetSpd, nmax: (e.gMax || 11) * 1.2, allowWeapons: false };
      } else {
        S.overrideAttitude = false;
        S.pitchAng = 0;
        e.sigSupercruise = false;
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 850, 1.1));
        const diveDir = V.norm(V.sub(leadPt, e.pos));
        if (S.t >= (S.dur3 || 1.25) || V.angle(rel, e.f) < 28 * D2R) {
          S.active = false;
          e.recommitT = Math.max(e.recommitT || 0, 5.5);
          e.coldStreakT = 0;
        }
        return { dd: diveDir, spd: 345, nmax: (e.gMax || 11) * 1.25, allowWeapons: true };
      }
    }

    // 2-b) COMMISSAR (F-22A) [신규 공격] — 2D TVC 파워 루프 스냅샷 (2D Pitch TVC Power Loop)
    if (S.kind === 'F22_POWER_LOOP') {
      if (S.phase === 'LOOP_UP') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = Math.sin(u * Math.PI * 0.55) * (60 * D2R); // 2D 피치 추력편향 전용(요 스핀 없음)
        S.yawAng = 0;
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.5) * (22 * D2R);
        S.rotCapMul = 1.92 * clamp(sd.powerMul, 0.88, 1.18);
        S.maxDecel = 145;
        S.maxAccel = 65;
        if (S.fxT <= 0) { S.fxT = 0.085; emitSigWingVapor(W, e, 5.2, 0.80); }
        const toH = V.norm([toPlayerDir[0], 0, toPlayerDir[2]]) || S.initH;
        const upLoopDir = V.norm([toH[0] * (0.35 + 0.35 * u), 0.90 - 0.35 * u, toH[2] * (0.35 + 0.35 * u)]);
        if (S.t >= S.dur1 || e.pos[1] > 9400) {
          S.phase = 'PITCH_OVER';
          S.t = 0;
          S.shotDone = false;
          spawnSigFx(W, 'sigVapor', e.pos, { dur: 0.75, r0: 5, r1: 26 });
        }
        return { dd: upLoopDir, spd: 185, nmax: (e.gMax || 11) * 1.55 * clamp(sd.powerMul, 0.88, 1.18), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = u < 0.75;
        S.pitchAng = Math.max(0, (1 - u / 0.75) * (54 * D2R));
        S.yawAng = 0;
        S.rollBurst = S.side * Math.max(0, 1 - u) * (40 * D2R);
        S.rotCapMul = 1.65;
        S.maxAccel = 125 * clamp(sd.powerMul, 0.9, 1.18);
        S.maxDecel = 65;
        if (S.fxT <= 0 && u < 0.55) { S.fxT = 0.10; emitSigWingVapor(W, e, 5.1, 0.62); }
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 860, 0.65));
        const snapDir = V.norm(V.sub(leadPt, e.pos));
        const angNow = V.angle(rel, e.f);
        if (!S.shotDone && u > 0.18 && d < 3600 && angNow < 38 * D2R && e.st.aim9 > 0 && irLockOK(e, P, null, 42)) {
          e.st.aim9--; e.msl9T = 4.5 * sd.cdMul; S.shotDone = true;
          launch(W, e, enemyIrKey(e), P);
        }
        if (u > 0.15 && d < 1600 && angNow < 13 * D2R) {
          gunFire(W, e, dt, 0.013, 4, 85);
        }
        if (S.t >= S.dur2) {
          S.active = false; S.overrideAttitude = false; S.pitchAng = 0; S.rollBurst = 0;
        }
        return { dd: snapDir, spd: 340, nmax: (e.gMax || 11) * 1.38, allowWeapons: true };
      }
    }

    // 3-a) GHOST 1 (Su-57) [방어] — 쿨비트 & DIRCM 복합 회피 (Kulbit Dive)
    if (S.kind === 'KULBIT_DIRCM') {
      const u = clamp(S.t / S.dur1, 0, 1);
      S.overrideAttitude = true;
      S.pitchAng = u * Math.PI * 2;
      S.yawAng = 0;
      S.maxDecel = 175;
      S.maxAccel = 95 * clamp(sd.powerMul, 0.85, 1.2);
      S.rotCapMul = 1.55;
      if (S.fxT <= 0) { S.fxT = 0.08; emitSigWingVapor(W, e, 5.4, 0.8); }
      const loopLift = Math.sin(u * Math.PI) * 0.72;
      const ddLoop = u < 0.72 ? V.norm(V.add(S.initDir, [0, loopLift, 0])) : toPlayerDir;
      const spdLoop = u < 0.48 ? 125 : (355 * clamp(sd.powerMul, 0.88, 1.15));
      if (S.t >= S.dur1) {
        S.active = false; S.overrideAttitude = false; S.pitchAng = 0;
      }
      return { dd: ddLoop, spd: spdLoop, nmax: (e.gMax || 11) * 1.35, allowWeapons: u > 0.75 };
    }

    // 3-b) GHOST 1 (Su-57) [신규 공격] — 3D TVC 플랫 피벗 스냅샷 (Flat Turn Ambush)
    if (S.kind === 'SU57_FLAT_PIVOT') {
      if (S.phase === 'FLAT_YAW') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = Math.sin(u * Math.PI * 0.5) * (26 * D2R);
        S.yawAng = S.side * Math.sin(u * Math.PI * 0.55) * (108 * D2R); // 3D TVC 수평 180°급 플랫 피벗
        S.rollBurst = S.side * Math.sin(u * Math.PI) * (18 * D2R);
        S.rotCapMul = 2.15 * clamp(sd.powerMul, 0.88, 1.18);
        S.maxDecel = 195 * clamp(sd.powerMul, 0.88, 1.18);
        S.maxAccel = 55;
        if (S.fxT <= 0) { S.fxT = 0.08; emitSigWingVapor(W, e, 5.5, 0.85); }
        const blendDir = V.norm(V.add(V.mul(S.initDir, 1 - u * 0.65), V.mul(toPlayerDir, u * 0.65)));
        if (S.t >= S.dur1) {
          S.phase = 'PIVOT_SHOT';
          S.t = 0;
          S.shotDone = false;
          spawnSigFx(W, 'sigVapor', e.pos, { dur: 0.85, r0: 6, r1: 32 });
        }
        return { dd: blendDir, spd: 115, nmax: (e.gMax || 11) * 1.5, allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = u < 0.72;
        const decay = Math.max(0, 1 - u / 0.72);
        S.pitchAng = decay * (24 * D2R);
        S.yawAng = S.side * decay * decay * (95 * D2R);
        S.rollBurst = 0;
        S.rotCapMul = 1.75;
        S.maxDecel = 70;
        S.maxAccel = 118 * clamp(sd.powerMul, 0.88, 1.18);
        if (S.fxT <= 0 && u < 0.55) { S.fxT = 0.10; emitSigWingVapor(W, e, 5.3, 0.64); }
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 850, 0.65));
        const aimDir = V.norm(V.sub(leadPt, e.pos));
        const angNow = V.angle(rel, e.f);
        if (!S.shotDone && d < 3400 && angNow < 42 * D2R && e.st.aim9 > 0 && irLockOK(e, P, null, 45)) {
          e.st.aim9--; e.msl9T = 4.5 * sd.cdMul; S.shotDone = true;
          launch(W, e, enemyIrKey(e), P);
        }
        if (d < 1600 && angNow < 15 * D2R) {
          gunFire(W, e, dt, 0.013, 4, 85);
        }
        if (S.t >= S.dur2) {
          S.active = false; S.overrideAttitude = false; S.pitchAng = 0; S.yawAng = 0;
        }
        return { dd: aimDir, spd: 325, nmax: (e.gMax || 11) * 1.4, allowWeapons: true };
      }
    }

    // 4-a) MOON 11 (X-40) [공격] — ENSI 60G 스냅 페이크 & 레일건 스냅샷 (ENSI Snap)
    if (S.kind === 'ENSI_SNAP') {
      if (S.phase === 'FAKE') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = 0;
        S.yawAng = 0;
        S.rollBurst = S.fakeSign * Math.sin(u * Math.PI * 0.5) * (72 * D2R);
        S.rotCapMul = 1.9;
        const fakeDir = V.norm(V.add(V.mul(S.initDir, 0.72), V.mul(S.sideAxis, S.fakeSign * 0.69)));
        if (S.t >= S.dur1) {
          S.phase = 'SNAP';
          S.t = 0;
          S.snappedAim = false;
          spawnSigFx(W, 'sigSnap', e.pos, { dur: 0.48, r0: 6, r1: 42 });
          emitSigWingVapor(W, e, 5.0, 0.65);
        }
        return { dd: fakeDir, spd: 325, nmax: Math.min(e.gLimit, 28), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = 0;
        S.yawAng = 0;
        S.rollBurst = -S.fakeSign * (1 - u * 0.45) * (110 * D2R);
        S.rotCapMul = 2.6;
        const snapDir = V.norm(V.add(V.mul(toPlayerDir, 0.65), V.mul(S.sideAxis, -S.fakeSign * 0.76)));
        if (!S.snappedAim && e.rg && e.rg.state === 'CHARGE') {
          S.snappedAim = true;
          e.rg.aimDir = typeof calcRailgunAimDir === 'function' ? calcRailgunAimDir(e, P) : toPlayerDir.slice();
        }
        if (S.t >= S.dur2) {
          S.active = false; S.overrideAttitude = false; S.rollBurst = 0;
        }
        const snapG = Math.min(e.gLimit, 58 * clamp(sd.powerMul, 0.82, 1.06));
        return { dd: snapDir, spd: 350, nmax: Math.max(MISSION55.minG, snapG), allowWeapons: false };
      }
    }

    // 4-b) MOON 11 (X-40) [신규 방어] — ENSI 직교 사이드스텝 회피 (2-Stage S-Snap Evade)
    if (S.kind === 'X40_SIDESTEP') {
      const stepG = Math.max(MISSION55.minG, Math.min(e.gLimit, 52 * clamp(sd.powerMul, 0.82, 1.06)));
      if (S.phase === 'STEP1') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = true;
        S.heatMul = 0.62;
        S.pitchAng = 0;
        S.yawAng = S.side * Math.sin(u * Math.PI) * (34 * D2R);
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.7) * (105 * D2R);
        S.rotCapMul = 2.55;
        if (!S.cmDropped && u > 0.1) {
          S.cmDropped = true;
          fireSigCountermeasure(W, e, 2, 'BOTH');
          spawnSigFx(W, 'sigSnap', e.pos, { dur: 0.45, r0: 6, r1: 38 });
        }
        if (S.fxT <= 0) { S.fxT = 0.08; emitSigWingVapor(W, e, 5.2, 0.78); }
        const step1Dir = V.norm(V.add(V.mul(S.sideAxis, S.side * 0.90), [0, 0.28, 0]));
        if (S.t >= S.dur1) {
          S.phase = 'STEP2';
          S.t = 0;
          spawnSigFx(W, 'sigSnap', e.pos, { dur: 0.45, r0: 6, r1: 38 });
          fireSigCountermeasure(W, e, 2, 'BOTH');
        }
        return { dd: step1Dir, spd: 335, nmax: stepG, allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = u < 0.65;
        S.heatMul = u < 0.5 ? 0.68 : null;
        S.pitchAng = 0;
        S.yawAng = -S.side * (1 - u) * (28 * D2R);
        S.rollBurst = -S.side * (1 - u * 0.5) * (96 * D2R);
        S.rotCapMul = 2.55;
        if (S.fxT <= 0) { S.fxT = 0.085; emitSigWingVapor(W, e, 5.2, 0.72); }
        const step2Dir = V.norm(V.add(V.mul(S.sideAxis, -S.side * 0.82), [0, agl > 750 ? -0.30 : 0.25, 0]));
        if (S.t >= S.dur2) {
          S.active = false; S.overrideAttitude = false; S.dopplerNotch = false; S.heatMul = null; S.yawAng = 0; S.rollBurst = 0;
        }
        return { dd: step2Dir, spd: 360, nmax: stepG, allowWeapons: false };
      }
    }
  }

  // ---------------- [B] 발동 조건(Trigger) 체크 (방어 우선 평가 + 공격/방어 쿨다운 분리) ----------------
  if ((e.sigGlobalCd || 0) > 0) return null;
  const sideSign = rnd() < 0.5 ? 1 : -1;
  const initDir = V.norm(e.vel);
  const initH = V.norm([e.f[0], 0, e.f[2]]) || [0, 0, 1];
  const R = P.radar;

  // 1) DRAGONFLY 1 (Su-35S): [방어] 3D TVC 플랫 빔 브레이크 / [공격] 코브라 역전 & 크보추어의 벨(NORMAL+)
  if (e.ace === 'su35') {
    // (1-Def) 3D TVC 플랫 빔 노치 브레이크 (미사일 위협 또는 6시 근접 압박 시)
    const su35Threat = !!(inboundMsl || (defending && d < 9500) || (playerOnMyTail && d >= 380 && d <= 2200 && spdKt >= 220));
    if (su35Threat && agl > 550 && (e.sigDefCd || 0) <= 0) {
      if (rnd() < clamp((inboundMsl ? 2.6 : 1.45) * sd.chanceMul * dt, 0, 1)) {
        const threatRef = inboundMsl ? V.sub(inboundMsl.pos, e.pos) : V.sub(P.pos, e.pos);
        const threatH = V.norm([threatRef[0], 0, threatRef[2]]) || initH;
        const beamH = V.norm(rotV(threatH, [0, 1, 0], sideSign * 90 * D2R));
        e.sig = {
          active: true, role: 'DEFENSE', kind: 'SU35_BEAM_BREAK', phase: 'BEAM_PIVOT', t: 0,
          dur1: 0.95, dur2: 0.85, pitchAng: 0, yawAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: true, heatMul: 0.58,
          cmDropped: false, cmStage: 1, side: sideSign, beamH, fxT: 0,
        };
        e.sigDefCd = 15.5 * sd.cdMul;
        e.sigGlobalCd = 4.2 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_su35_beam_break', e);
        return { dd: V.norm([beamH[0], -0.1, beamH[2]]), spd: 165, nmax: (e.gMax || 12) * 1.4, allowWeapons: false };
      }
    }
    // (1-Off-a) 푸가초프 코브라 역전: 플레이어가 후방 1.8km 이내 추격 중 + 속도 320~460kt
    if (playerOnMyTail && d >= 260 && d <= 1800 && spdKt >= 320 && spdKt <= 460 && agl > 550 && (e.sigCobraCd || 0) <= 0) {
      if (rnd() < clamp(2.1 * sd.chanceMul * dt, 0, 1)) {
        e.sig = {
          active: true, role: 'OFFENSE', kind: 'COBRA_REV', phase: 'PITCH_UP', t: 0,
          dur1: 0.85, dur2: 0.75, pitchAng: 0, yawAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false,
          axis: e.r.slice(), initDir, fxT: 0,
        };
        e.sigCobraCd = 14.0 * sd.cdMul;
        e.sigGlobalCd = 4.2 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_su35_cobra', e);
        return { dd: initDir, spd: 95, nmax: (e.gMax || 12) * 1.2, allowWeapons: false };
      }
    }
    // (1-Off-b) 크보추어의 벨 (NORMAL / HARD / ACE / APEX / OMEGA 한정 — EASY 제외)
    if (typeof DIFF !== 'undefined' && DIFF.key !== 'easy' && d <= 2400 && d >= 300 && agl > 950 && spdKt >= 240 && (e.sigBellCd || 0) <= 0) {
      const pRProf = (P && P.ac && typeof getRadarProfile === 'function') ? getRadarProfile(P.ac) : null;
      const pLpiStealth = !!(pRProf && pRProf.lpi && d > 18000);
      const radarLockedByP = !!(R && R.sensor !== 'IRST' && ((R.sttSet && R.sttSet.includes(e.id)) || (!pLpiStealth && R.tracks && R.tracks[e.id] && R.tracks[e.id].tws)));
      const turnStalemate = d <= 1750 && Math.abs(V.dot(toPlayerDir, e.f)) < 0.75;
      if ((radarLockedByP || inboundRadarMsl || turnStalemate) && rnd() < clamp(1.35 * sd.chanceMul * dt, 0, 1)) {
        e.sig = {
          active: true, role: 'OFFENSE', kind: 'KVOCHUR_BELL', phase: 'CLIMB_STALL', t: 0,
          dur1: 1.10, dur2: 0.70, dur3: 0.90, pitchAng: 0, yawAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false,
          axis: e.r.slice(), initH, fxT: 0,
        };
        e.sigBellCd = 18.0 * sd.cdMul;
        e.sigGlobalCd = 4.5 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_su35_bell', e);
        return { dd: V.norm([initH[0] * 0.14, 0.99, initH[2] * 0.14]), spd: 45, nmax: (e.gMax || 12) * 1.3, allowWeapons: false };
      }
    }
    return null;
  }

  // 2) COMMISSAR (F-22A): [방어] 스텔스 J-턴 & 줌 클라임 / [공격] 2D TVC 파워 루프 스냅샷
  if (e.ace === 'f22') {
    // (2-Def) 스텔스 J-턴 & 줌 클라임 (피탐/미사일 위협/교차 직후 이탈)
    if (agl > 550 && e.pos[1] < 7600 && (e.sigDefCd || 0) <= 0 && (e.recommitT || 0) <= 0 && (e.coldStreakT || 0) < 3.5) {
      const pRProf2 = (P && P.ac && typeof getRadarProfile === 'function') ? getRadarProfile(P.ac) : null;
      const pLpiHide = !!(pRProf2 && pRProf2.lpi && !(R && R.sttSet && R.sttSet.includes(e.id)) && d > 18000);
      const pTracked = !pLpiHide && !!(R && R.tracks && R.tracks[e.id] && R.tracks[e.id].age < 2.2);
      const pSightOnMe = d <= 3200 && V.angle(V.sub(e.pos, P.pos), P.f) < 25 * D2R;
      const justMerged = d < 1350 && d >= 320 && V.dot(e.f, P.f) < -0.18;
      const mslThreat = !!(inboundMsl && nearestMslD < 9500);
      if ((mslThreat || ((d <= 3200 && d >= 320) && (pTracked || pSightOnMe || justMerged))) && rnd() < clamp((mslThreat ? 2.4 : 1.35) * sd.chanceMul * dt, 0, 1)) {
        const awayH = V.norm([e.pos[0] - P.pos[0], 0, e.pos[2] - P.pos[2]]) || initH;
        e.sig = {
          active: true, role: 'DEFENSE', kind: 'STEALTH_JTURN', phase: 'JTURN', t: 0,
          dur1: 0.85, dur2: 2.05, dur3: 1.25, pitchAng: 0, yawAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false, cmDropped: false,
          axis: e.r.slice(), escapeH: awayH, fxT: 0,
        };
        e.sigDefCd = 18.0 * sd.cdMul;
        e.sigGlobalCd = 4.5 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_f22_jturn', e);
        return { dd: V.norm([awayH[0] * 0.25, 0.96, awayH[2] * 0.25]), spd: 210, nmax: (e.gMax || 11) * 1.5, allowWeapons: false };
      }
    }
    // (2-Off) 2D TVC 파워 루프 스냅샷 (비방어 중·근거리 각도전 우위 탈취)
    if (!defending && !inboundMsl && d >= 450 && d <= 3100 && agl > 750 && e.pos[1] < 8600 && spdKt >= 210 && V.dot(toPlayerDir, e.f) < 0.78 && (e.sigOffCd || 0) <= 0) {
      if (rnd() < clamp(1.35 * sd.chanceMul * dt, 0, 1)) {
        e.sig = {
          active: true, role: 'OFFENSE', kind: 'F22_POWER_LOOP', phase: 'LOOP_UP', t: 0,
          dur1: 0.95, dur2: 0.95, pitchAng: 0, yawAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false, shotDone: false,
          axis: e.r.slice(), side: sideSign, initH, fxT: 0,
        };
        e.sigOffCd = 15.5 * sd.cdMul;
        e.sigGlobalCd = 4.2 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_f22_power_loop', e);
        return { dd: V.norm([initH[0] * 0.35, 0.92, initH[2] * 0.35]), spd: 185, nmax: (e.gMax || 11) * 1.55, allowWeapons: false };
      }
    }
    return null;
  }

  // 3) GHOST 1 (Su-57): [방어] 쿨비트 & DIRCM 복합 회피 / [공격] 3D TVC 플랫 피벗 스냅샷
  if (e.ace === 'su57') {
    // (3-Def) 쿨비트 & DIRCM 복합 회피 (전방 IR 위협 또는 근접 방어)
    if (agl > 750 && (e.sigDefCd || 0) <= 0) {
      const frontIrThreat = (W.missiles || []).some((m) => {
        if (!m.alive || m.lost || m.tgt !== e || !m.w || m.w.seek !== 'IR') return false;
        const rmV = V.sub(m.pos, e.pos), dm = V.len(rmV);
        return dm <= 4500 && V.dot(rmV, e.f) >= 0;
      });
      const frontBeamClose = defending && d <= 2600 && d >= 350 && V.dot(toPlayerDir, e.f) > -0.25;
      if ((frontIrThreat || frontBeamClose) && rnd() < clamp((frontIrThreat ? 3.2 : 1.55) * sd.chanceMul * dt, 0, 1)) {
        e.sig = {
          active: true, role: 'DEFENSE', kind: 'KULBIT_DIRCM', phase: 'LOOP', t: 0,
          dur1: 1.90 / clamp(sd.powerMul, 0.85, 1.18), pitchAng: 0, yawAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false, dircmBoosted: false,
          axis: e.r.slice(), initDir, fxT: 0,
        };
        e.sigDefCd = 15.0 * sd.cdMul;
        e.sigGlobalCd = 4.2 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_su57_kulbit', e);
        return { dd: initDir, spd: 130, nmax: (e.gMax || 11) * 1.35, allowWeapons: false };
      }
    }
    // (3-Off) 3D TVC 플랫 피벗 스냅샷 (근접 측면 우회 시 수평 180° 기수 비틀기 역습)
    if (!defending && !inboundIrMsl && agl > 650 && d >= 400 && d <= 2450 && spdKt >= 180 && spdKt <= 430 && V.dot(toPlayerDir, e.f) < 0.65 && (e.sigOffCd || 0) <= 0) {
      if (rnd() < clamp(1.45 * sd.chanceMul * dt, 0, 1)) {
        const rightDot = V.dot(toPlayerDir, e.r);
        const pivotSide = rightDot >= 0 ? -1 : 1; // rotV(f, u, +yaw)는 좌회전, -yaw는 우회전
        e.sig = {
          active: true, role: 'OFFENSE', kind: 'SU57_FLAT_PIVOT', phase: 'FLAT_YAW', t: 0,
          dur1: 0.88, dur2: 0.82, pitchAng: 0, yawAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false, shotDone: false,
          axis: e.r.slice(), side: pivotSide, initDir, fxT: 0,
        };
        e.sigOffCd = 15.5 * sd.cdMul;
        e.sigGlobalCd = 4.2 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_su57_flat_pivot', e);
        return { dd: initDir, spd: 115, nmax: (e.gMax || 11) * 1.5, allowWeapons: false };
      }
    }
    return null;
  }

  // 4) MOON 11 (X-40): [방어] ENSI 직교 사이드스텝 회피 / [공격] ENSI 60G 스냅 페이크 & 레일건 스냅샷
  if (e.isX40 && typeof MISSION55 !== 'undefined') {
    if ((e.gLimit || 60) >= 18 && agl > 480) {
      let sideAxis = V.cross(initDir, [0, 1, 0]);
      sideAxis = V.len(sideAxis) > 0.1 ? V.norm(sideAxis) : e.r.slice();

      // (4-Def) ENSI 직교 사이드스텝 회피 (미사일 근접 또는 6시 사격선 노출)
      const x40DefThreat = !!(inboundMsl && nearestMslD <= 3200) || (playerOnMyTail && d <= 1900 && V.angle(V.sub(e.pos, P.pos), P.f) < 16 * D2R);
      if (x40DefThreat && (e.sigDefCd || 0) <= 0) {
        if (rnd() < clamp(2.4 * sd.chanceMul * dt, 0, 1)) {
          const threatDir = inboundMsl ? V.norm(V.sub(inboundMsl.pos, e.pos)) : toPlayerDir;
          let orthoAxis = V.cross(threatDir, [0, 1, 0]);
          orthoAxis = V.len(orthoAxis) > 0.1 ? V.norm(orthoAxis) : sideAxis;
          e.sig = {
            active: true, role: 'DEFENSE', kind: 'X40_SIDESTEP', phase: 'STEP1', t: 0,
            dur1: 0.38, dur2: 0.42, pitchAng: 0, yawAng: 0, rollBurst: 0,
            overrideAttitude: true, dopplerNotch: true, heatMul: 0.62, cmDropped: false,
            side: sideSign, sideAxis: orthoAxis, initDir, fxT: 0,
          };
          e.sigDefCd = 11.5 * sd.cdMul;
          e.sigGlobalCd = 3.6 * sd.cdMul;
          if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_x40_sidestep', e);
          return { dd: V.norm(V.add(V.mul(orthoAxis, sideSign * 0.90), [0, 0.28, 0])), spd: 335, nmax: Math.min(e.gLimit, 52), allowWeapons: false };
        }
      }

      // (4-Off) ENSI 60G 스냅 페이크 & 레일건 스냅샷
      const rgEvading = !!(e.rg && e.rg.state === 'CHARGE' && e.rg.timer > 0.45 && e.rg.aimDir && V.angle(e.rg.aimDir, toPlayerDir) > 12 * D2R);
      const closeFace = !defending && d >= 600 && d <= 2800 && V.dot(toPlayerDir, e.f) > 0.2;
      if ((rgEvading || closeFace) && (e.sigOffCd || 0) <= 0) {
        if (rnd() < clamp((rgEvading ? 2.8 : 1.35) * sd.chanceMul * dt, 0, 1)) {
          e.sig = {
            active: true, role: 'OFFENSE', kind: 'ENSI_SNAP', phase: 'FAKE', t: 0,
            dur1: 0.30, dur2: 0.35, pitchAng: 0, yawAng: 0, rollBurst: 0,
            overrideAttitude: true, dopplerNotch: false,
            fakeSign: sideSign, sideAxis, initDir, fxT: 0,
          };
          e.sigOffCd = 10.5 * sd.cdMul;
          e.sigGlobalCd = 3.6 * sd.cdMul;
          if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_x40_snap', e);
          return { dd: V.norm(V.add(V.mul(initDir, 0.72), V.mul(sideAxis, sideSign * 0.69))), spd: 325, nmax: Math.min(e.gLimit, 28), allowWeapons: false };
        }
      }
    }
    return null;
  }

  return null;
}

// =====================================================================
// HARD 이상 일반 전투기 현실 고증 공격·방어 시그니처 기동 상태 머신
// (최초 조우 시 전 난이도 공통 슬로모션 튜토리얼 지원)
// - F-16C ('16'):      [공격] 9G 고속 래그 롤           / [방어] 9G 슬라이스백 브레이크 (노치·기만체)
// - F-15E ('15'):      [공격] 수직 하이 요요 / 임멜만   / [방어] 고속 다이브 빔 노치 & 채프 브레이크
// - F/A-18E ('18'):    [공격] 하이-알파 피루엣 브레이크 / [방어] 저속 롤링 시저스 (열신호 억제·오버슈트)
// - Su-27/33 ('27/33'):[공격] 전술 훅 / 제한형 코브라   / [방어] 고받음각 배럴 롤 디펜스 (기만체 커튼)
// - Su-34 ('34'):      [공격] 고속 슬래싱 붐앤줌 패스   / [방어] 스플릿-S 고속 이탈 (기만체·저공 돌파)
// - MiG-31 ('31'):     [공격] 초음속 줌-로프트 요격     / [방어] 초음속 줌 & F-폴 크랭크 이탈 (채프·빔)
// =====================================================================
function getStdSigTier() {
  const k = (typeof DIFF !== 'undefined' && DIFF.key) ? DIFF.key : 'normal';
  if (k === 'hard')  return { cdMul: 1.35, chanceMul: 0.65, gBoost: 1.00 };
  if (k === 'ace')   return { cdMul: 1.00, chanceMul: 1.00, gBoost: 1.04 };
  if (k === 'apex')  return { cdMul: 0.78, chanceMul: 1.45, gBoost: 1.08 };
  if (k === 'omega') return { cdMul: 0.66, chanceMul: 1.80, gBoost: 1.12 };
  return null;
}

function stepStandardSignatureManeuver(W, e, P, rel, d, dt) {
  const st = getStdSigTier();
  if (!st || !P || !P.alive || e.retreating) return null;
  if (e.ace || e.isX40 || e.isAdfx02 || e.isUav || e.isM6Uav || e.isSluav || e.isSubRafale) return null;
  const code = String(e.code || '');
  if (!['16', '15', '18', '27', '33', '34', '31'].includes(code)) return null;

  if (e.stdGlobalCd > 0) e.stdGlobalCd = Math.max(0, e.stdGlobalCd - dt);
  if (e.stdOffCd > 0) e.stdOffCd = Math.max(0, e.stdOffCd - dt);
  if (e.stdDefCd > 0) e.stdDefCd = Math.max(0, e.stdDefCd - dt);

  const agl = e.pos[1] - terrainH(e.pos[0], e.pos[2]);
  const spdCur = V.len(e.vel);
  const spdKt = spdCur * 1.94384;
  const toPlayerDir = V.norm(rel);
  const playerOnMyTail = V.dot(toPlayerDir, e.f) < -0.18 && V.dot(P.f, V.mul(toPlayerDir, -1)) > 0.35;
  const defending = !!(e.def && W.t >= e.def.react);
  const baseG = (e.gMax || 8.0) * st.gBoost;

  let inboundMsl = null, inboundRadarMsl = null, inboundIrMsl = null, nearestMslD = 1e9;
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.lost || m.tgt !== e) continue;
    const dm = V.dist(m.pos, e.pos);
    if (!isEnemyRadarMissileDetected(e, m, dm, 12000)) continue;
    if (dm < 12000 && dm < nearestMslD) { nearestMslD = dm; inboundMsl = m; }
    if (m.w && m.w.seek !== 'IR' && dm < 12000 && !inboundRadarMsl) inboundRadarMsl = m;
    if (m.w && m.w.seek === 'IR' && dm < 5500 && !inboundIrMsl) inboundIrMsl = m;
  }

  // ---------------- [A] 진행 중인 일반 기체 시그니처 기동 실행 ----------------
  if (e.sig && e.sig.active && e.sig.isStd && !e.sig.isBfm) {
    const S = e.sig;
    S.t += dt;
    S.fxT = (S.fxT || 0) - dt;

    // 지면 충돌 안전 중단 및 근거리 미사일 위협 시 공격형 기동 즉시 중단
    const minSafeAgl = S.kind === 'SU34_KHIBINY_MASK' ? 160
      : (S.kind === 'F15_DIVING_NOTCH' || S.kind === 'F16_SNAP_BEAM') ? 480 : 420;
    const criticalMsl = S.role === 'OFFENSE' && ((defending && e.def.m && e.def.m.alive && V.dist(e.def.m.pos, e.pos) < 2800) || (inboundMsl && nearestMslD < 2600));
    if (agl < minSafeAgl || criticalMsl) {
      S.active = false; S.overrideAttitude = false; S.rollBurst = 0; S.pitchAng = 0; S.yawAng = 0; S.dopplerNotch = false; S.heatMul = null;
      return null;
    }

    // 1-Def) F-16C [방어]: 240°/s 스냅-롤 9G 빔 브레이크 & 채프 노치
    if (S.kind === 'F16_SNAP_BEAM') {
      if (S.phase === 'SNAP_ROLL') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = u > 0.25;
        S.pitchAng = 0;
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.5) * (96 * D2R);
        S.maxDecel = 32; S.maxAccel = 34;
        if (!S.cmDropped && u > 0.18) {
          S.cmDropped = true;
          fireSigCountermeasure(W, e, 2, 'CHAFF');
        }
        if (S.fxT <= 0) { S.fxT = 0.085; emitSigWingVapor(W, e, 4.7, 0.78); }
        const beamDir = V.norm([S.beamH[0], -0.10 * (1 - u), S.beamH[2]]);
        if (S.t >= S.dur1) { S.phase = 'BEAM_9G'; S.t = 0; }
        return { dd: beamDir, spd: 242, nmax: Math.min(9.5, baseG * 1.15), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = u < 0.78;
        S.pitchAng = 0;
        S.rollBurst = S.side * (1 - u) * (88 * D2R);
        S.maxAccel = 44;
        if (S.cmStage < 2 && u > 0.35) {
          S.cmStage = 2;
          fireSigCountermeasure(W, e, 2, 'BOTH');
        }
        if (S.fxT <= 0 && u < 0.75) { S.fxT = 0.095; emitSigWingVapor(W, e, 4.6, 0.65); }
        const breakOut = V.norm(V.add(V.mul(S.beamH, 0.78), [0, agl > 900 ? -0.18 : 0.15, 0]));
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.rollBurst = 0; S.dopplerNotch = false; }
        return { dd: breakOut, spd: 252, nmax: Math.min(9.4, baseG * 1.12), allowWeapons: false };
      }
    }

    // 1-Off) F-16C [공격]: 9G 코너속도 2-서클 지속선회 락 (450kt Corner-Speed Sustained Rate Lock)
    if (S.kind === 'F16_RATE_LOCK') {
      if (S.phase === 'CORNER_RATE') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = 0;
        S.rollBurst = S.side * (82 * D2R);
        S.maxAccel = 46; S.maxDecel = 30;
        if (S.fxT <= 0) { S.fxT = 0.09; emitSigWingVapor(W, e, 4.7, 0.72); }
        // 플레이어 선회 궤적 안쪽을 450kt(232m/s) 코너 속도로 지속 9G 잠식
        const tang = V.norm(V.add(V.mul(toPlayerDir, 0.66), V.mul(S.sideAxis, S.side * 0.56)));
        const rateDir = V.norm([tang[0], clamp(toPlayerDir[1] * 0.55, -0.25, 0.25), tang[2]]);
        if (S.t >= S.dur1) { S.phase = 'RATE_KILL'; S.t = 0; }
        return { dd: rateDir, spd: 234, nmax: Math.min(9.5, baseG * 1.16), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = u < 0.55;
        S.pitchAng = 0;
        S.rollBurst = S.side * Math.max(0, 1 - u / 0.55) * (62 * D2R);
        S.maxAccel = 44;
        if (S.fxT <= 0 && u < 0.6) { S.fxT = 0.10; emitSigWingVapor(W, e, 4.6, 0.60); }
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 850, 0.62));
        const aimDir = V.norm(V.sub(leadPt, e.pos));
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.rollBurst = 0; }
        return { dd: aimDir, spd: 244, nmax: Math.min(9.5, baseG * 1.14), allowWeapons: true };
      }
    }

    // 2-Off) F-15E [공격]: 버티컬 로켓 에너지 트랩 (High-T/W Straight-Up Rope-a-Dope)
    if (S.kind === 'F15_VERTICAL_TRAP') {
      if (S.phase === 'ROCKET_UP') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = false;
        S.pitchAng = 0; S.rollBurst = 0;
        S.maxAccel = 48; S.maxDecel = 38;
        if (S.fxT <= 0 && u < 0.7) { S.fxT = 0.10; emitSigWingVapor(W, e, 5.6, 0.72); }
        const toH = V.norm([toPlayerDir[0], 0, toPlayerDir[2]]) || S.initH;
        const rocketDir = V.norm([toH[0] * (0.14 + 0.12 * u), 0.98 - 0.08 * u, toH[2] * (0.14 + 0.12 * u)]);
        if (S.t >= S.dur1 || e.pos[1] > 9600) { S.phase = 'TOP_OVER'; S.t = 0; }
        return { dd: rocketDir, spd: 305, nmax: Math.min(9.0, baseG * 1.08), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = 0;
        S.rollBurst = S.side * Math.sin(u * Math.PI) * (172 * D2R);
        S.maxAccel = 52;
        if (S.fxT <= 0 && u > 0.15 && u < 0.85) { S.fxT = 0.11; emitSigWingVapor(W, e, 5.6, 0.58); }
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 880, 0.72));
        const diveAim = V.norm(V.sub(leadPt, e.pos));
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.rollBurst = 0; }
        return { dd: diveAim, spd: 330, nmax: Math.min(9.0, baseG * 1.08), allowWeapons: true };
      }
    }

    // 2-Def) F-15E [방어]: 고속 다이브 빔 노치 & 채프 브레이크
    if (S.kind === 'F15_DIVING_NOTCH') {
      if (S.phase === 'BEAM_DIVE') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = u > 0.18 && u < 0.92;
        S.pitchAng = 0;
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.85) * (95 * D2R);
        S.maxAccel = 56; S.maxDecel = 34;
        if (!S.cmDropped && u > 0.12) {
          S.cmDropped = true;
          fireSigCountermeasure(W, e, 2, 'CHAFF');
        }
        if (S.cmStage < 2 && u > 0.56) {
          S.cmStage = 2;
          fireSigCountermeasure(W, e, 2, 'CHAFF');
        }
        if (S.fxT <= 0) { S.fxT = 0.10; emitSigWingVapor(W, e, 5.5, 0.70); }
        const beamDiveDir = V.norm([S.beamH[0], -0.42 * (1 - u * 0.35), S.beamH[2]]);
        if (S.t >= S.dur1) { S.phase = 'LOW_EXTEND'; S.t = 0; S.dopplerNotch = false; }
        return { dd: beamDiveDir, spd: 345, nmax: Math.min(9.0, baseG * 1.08), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = false;
        S.dopplerNotch = false;
        S.rollBurst = 0;
        S.maxAccel = 48;
        const extDir = V.norm([S.beamH[0], agl > 900 ? -0.14 : 0.08, S.beamH[2]]);
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.dopplerNotch = false; }
        return { dd: extDir, spd: 360, nmax: Math.min(8.8, baseG * 1.05), allowWeapons: false };
      }
    }

    // 3-Off) F/A-18E [공격]: 하이-알파 피루엣 브레이크
    if (S.kind === 'F18_PIROUETTE') {
      if (S.phase === 'ALPHA_SNAP') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = Math.sin(u * Math.PI * 0.65) * (46 * D2R);
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.85) * (78 * D2R);
        S.maxDecel = 115; S.maxAccel = 26;
        if (S.fxT <= 0) { S.fxT = 0.085; emitSigWingVapor(W, e, 5.1, 0.78); }
        const snapDir = V.norm(V.add(V.mul(toPlayerDir, 0.78), [0, 0.22 * (1 - u), 0]));
        if (S.t >= S.dur1) { S.phase = 'SNAP_SHOT'; S.t = 0; }
        return { dd: snapDir, spd: 145, nmax: Math.min(8.4, baseG * 1.15), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = (1 - u) * (40 * D2R);
        S.rollBurst = S.side * (1 - u) * (32 * D2R);
        S.maxAccel = 40;
        if (S.fxT <= 0 && u < 0.5) { S.fxT = 0.11; emitSigWingVapor(W, e, 5.0, 0.55); }
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 820, 0.6));
        const aimDir = V.norm(V.sub(leadPt, e.pos));
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.pitchAng = 0; S.rollBurst = 0; }
        return { dd: aimDir, spd: 235, nmax: Math.min(8.2, baseG * 1.10), allowWeapons: true };
      }
    }

    // 3-Def) F/A-18E [방어]: 하이-알파 페달 턴 & 급감속 브레이크 (LERX 저속 편향 + 아이들 열억제 + 플레어)
    if (S.kind === 'F18_PEDAL_BREAK') {
      if (S.phase === 'PEDAL_DUMP') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.heatMul = 0.52;
        S.pitchAng = Math.sin(u * Math.PI * 0.72) * (42 * D2R);
        S.yawAng = S.side * Math.sin(u * Math.PI * 0.85) * (38 * D2R);
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.75) * (58 * D2R);
        S.maxDecel = 155; S.maxAccel = 22;
        if (!S.cmDropped && u > 0.10) {
          S.cmDropped = true;
          fireSigCountermeasure(W, e, 3, 'FLARE');
        }
        if (S.fxT <= 0) { S.fxT = 0.08; emitSigWingVapor(W, e, 5.1, 0.84); }
        const pedalDir = V.norm(V.add(V.mul(S.sideAxis, S.side * 0.84), [0, 0.18 * (1 - u), 0]));
        if (S.t >= S.dur1) { S.phase = 'PEDAL_REC'; S.t = 0; }
        return { dd: pedalDir, spd: 118, nmax: Math.min(8.4, baseG * 1.18), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.heatMul = u < 0.65 ? 0.58 : null;
        S.pitchAng = (1 - u) * (34 * D2R);
        S.yawAng = S.side * (1 - u) * (28 * D2R);
        S.rollBurst = S.side * (1 - u) * (36 * D2R);
        S.maxDecel = 85; S.maxAccel = 48;
        if (S.cmStage < 2 && u > 0.25) {
          S.cmStage = 2;
          fireSigCountermeasure(W, e, 2, 'FLARE');
        }
        if (S.fxT <= 0 && u < 0.65) { S.fxT = 0.095; emitSigWingVapor(W, e, 5.0, 0.65); }
        const recDir = V.norm(V.add(V.mul(S.sideAxis, S.side * 0.62), [0, agl > 700 ? -0.22 : 0.12, 0]));
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.pitchAng = 0; S.yawAng = 0; S.rollBurst = 0; S.heatMul = null; }
        return { dd: recDir, spd: u < 0.55 ? 140 : 225, nmax: Math.min(8.4, baseG * 1.14), allowWeapons: u > 0.72 };
      }
    }

    // 4-Off) Su-27 / Su-33 [공격]: 전술 훅 / 제한형 코브라
    if (S.kind === 'FLANKER_HOOK') {
      if (S.phase === 'HOOK_PULL') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = Math.sin(u * Math.PI * 0.5) * (68 * D2R);
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.6) * (22 * D2R);
        S.maxDecel = 175; S.maxAccel = 32;
        if (S.fxT <= 0) { S.fxT = 0.08; emitSigWingVapor(W, e, 5.7, 0.82); }
        const holdDir = V.norm(V.add(S.initDir, [0, 0.12, 0]));
        if (S.t >= S.dur1) { S.phase = 'RECOVER'; S.t = 0; }
        return { dd: holdDir, spd: 125, nmax: Math.min(9.5, baseG * 1.12), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = (1 - u) * (1 - u) * (68 * D2R);
        S.rollBurst = S.side * (1 - u) * (18 * D2R);
        S.maxDecel = 65; S.maxAccel = 56;
        if (S.fxT <= 0 && u < 0.55) { S.fxT = 0.10; emitSigWingVapor(W, e, 5.5, 0.60); }
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 840, 0.6));
        const aimDir = V.norm(V.sub(leadPt, e.pos));
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.pitchAng = 0; S.rollBurst = 0; }
        return { dd: aimDir, spd: 270, nmax: Math.min(9.5, baseG * 1.12), allowWeapons: true };
      }
    }

    // 4-Def) Su-27 / Su-33 [방어]: 스파인 에어브레이크 고받음각 덤프 & 수평 훅 (Su-33 카나드 응답 보정)
    if (S.kind === 'FLANKER_AIRBRAKE_HOOK') {
      const canardBonus = code === '33' ? 5 : 0;
      if (S.phase === 'BRAKE_DUMP') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = u > 0.25 && u < 0.90;
        S.pitchAng = Math.sin(u * Math.PI * 0.65) * ((44 + canardBonus) * D2R);
        S.yawAng = S.side * Math.sin(u * Math.PI * 0.8) * (24 * D2R);
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.6) * (76 * D2R);
        S.maxDecel = 195; S.maxAccel = 28;
        if (!S.cmDropped && u > 0.10) {
          S.cmDropped = true;
          fireSigCountermeasure(W, e, 3, 'BOTH');
        }
        if (S.fxT <= 0) { S.fxT = 0.08; emitSigWingVapor(W, e, 5.7, 0.86); }
        const hookDir = V.norm(V.add(V.mul(S.beamH, 0.85), [0, 0.14 * (1 - u), 0]));
        if (S.t >= S.dur1) { S.phase = 'LATERAL_EXT'; S.t = 0; S.dopplerNotch = false; }
        return { dd: hookDir, spd: 145, nmax: Math.min(9.5, baseG * 1.16), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = false;
        S.pitchAng = (1 - u) * ((32 + canardBonus) * D2R);
        S.yawAng = S.side * (1 - u) * (16 * D2R);
        S.rollBurst = S.side * (1 - u) * (42 * D2R);
        S.maxAccel = 64; S.maxDecel = 55;
        if (S.cmStage < 2 && u > 0.22) {
          S.cmStage = 2;
          fireSigCountermeasure(W, e, 2, 'BOTH');
        }
        if (S.fxT <= 0 && u < 0.65) { S.fxT = 0.10; emitSigWingVapor(W, e, 5.5, 0.62); }
        const exitDir = V.norm(V.add(V.mul(S.beamH, 0.82), [0, agl > 800 ? -0.22 : 0.16, 0]));
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.pitchAng = 0; S.yawAng = 0; S.rollBurst = 0; S.dopplerNotch = false; }
        return { dd: exitDir, spd: 268, nmax: Math.min(9.3, baseG * 1.12), allowWeapons: false };
      }
    }

    // 5-Def) Su-34 [방어]: 히비니(Khibiny) ECM 빔 노치 & 초저공 TFR 터레인 마스킹 이탈
    if (S.kind === 'SU34_KHIBINY_MASK') {
      if (S.phase === 'ECM_BEAM') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = true;
        S.pitchAng = 0;
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.85) * (84 * D2R);
        S.maxAccel = 58; S.maxDecel = 26;
        if (!S.cmDropped && u > 0.12) {
          S.cmDropped = true;
          fireSigCountermeasure(W, e, 3, 'CHAFF');
        }
        if (S.fxT <= 0) { S.fxT = 0.10; emitSigWingVapor(W, e, 5.8, 0.70); }
        const wantSink = agl > 420 ? -0.34 : (agl > 240 ? -0.10 : 0.08);
        const ecmDir = V.norm([S.beamH[0], wantSink, S.beamH[2]]);
        if (S.t >= S.dur1) { S.phase = 'TFR_HUG'; S.t = 0; }
        return { dd: ecmDir, spd: 350, nmax: Math.min(8.0, baseG * 1.08), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = false;
        S.dopplerNotch = u < 0.85;
        S.rollBurst = 0;
        S.maxAccel = 62;
        if (S.cmStage < 2 && u > 0.35) {
          S.cmStage = 2;
          fireSigCountermeasure(W, e, 2, 'CHAFF');
        }
        const hugY = agl > 300 ? -0.22 : (agl < 200 ? 0.18 : 0.02);
        const maskDir = V.norm([S.escapeH[0], hugY, S.escapeH[2]]);
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.dopplerNotch = false; }
        return { dd: maskDir, spd: 380, nmax: Math.min(7.8, baseG * 1.05), allowWeapons: false };
      }
    }

    // 5-Off) Su-34 [공격]: 고속 슬래싱 붐앤줌 패스 (선회전 회피 일격 이탈)
    if (S.kind === 'SU34_SLASHING_PASS') {
      if (S.phase === 'SLASH_IN') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = false;
        S.pitchAng = 0; S.rollBurst = 0;
        S.maxAccel = 56; S.maxDecel = 24;
        if (S.fxT <= 0 && u > 0.2) { S.fxT = 0.12; emitSigWingVapor(W, e, 5.8, 0.56); }
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 880, 0.75));
        const slashDir = V.norm(V.sub(leadPt, e.pos));
        if (S.t >= S.dur1 || d < 780) {
          S.phase = 'EGRESS';
          S.t = 0;
          S.egressH = V.norm([e.f[0], 0, e.f[2]]) || S.initH;
        }
        return { dd: slashDir, spd: 385, nmax: Math.min(7.4, baseG * 1.04), allowWeapons: true };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = 0;
        S.rollBurst = S.side * Math.sin(u * Math.PI) * (35 * D2R);
        S.maxAccel = 60; S.maxDecel = 20;
        const egressDir = V.norm([S.egressH[0], 0.16 * u, S.egressH[2]]);
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.rollBurst = 0; }
        return { dd: egressDir, spd: 395, nmax: Math.min(7.0, baseG), allowWeapons: false };
      }
    }

    // 6-Def) MiG-31 [방어]: 초음속 줌 & F-폴 크랭크 이탈 (채프·빔 에너지 고갈)
    if (S.kind === 'MIG31_ZOOM_CRANK') {
      const u = clamp(S.t / S.dur1, 0, 1);
      S.overrideAttitude = true;
      S.pitchAng = 0;
      S.rollBurst = S.side * Math.sin(u * Math.PI) * (44 * D2R);
      S.maxAccel = 48; S.maxDecel = 20;
      if (!S.cmDropped && u > 0.12) {
        S.cmDropped = true;
        fireSigCountermeasure(W, e, 2, 'CHAFF');
      }
      if (S.fxT <= 0 && u < 0.75) { S.fxT = 0.14; emitSigWingVapor(W, e, 5.2, 0.52); }
      const crankDir = V.norm([S.crankH[0], 0.24 * (1 - u * 0.45), S.crankH[2]]);
      if (S.t >= S.dur1 || e.pos[1] > 10200) { S.active = false; S.overrideAttitude = false; S.rollBurst = 0; }
      return { dd: crankDir, spd: 455, nmax: Math.min(6.2, baseG * 1.05), allowWeapons: false };
    }

    // 6-Off) MiG-31 [공격]: 초음속 줌-로프트 요격 (Supersonic Zoom-Loft Intercept)
    if (S.kind === 'MIG31_ZOOM_LOFT') {
      if (S.phase === 'LOFT_CLIMB') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = false;
        S.pitchAng = 0; S.rollBurst = 0;
        S.maxAccel = 58; S.maxDecel = 20;
        if (S.fxT <= 0 && u > 0.25) { S.fxT = 0.14; emitSigWingVapor(W, e, 5.2, 0.50); }
        const toH = V.norm([toPlayerDir[0], 0, toPlayerDir[2]]) || S.initH;
        const loftDir = V.norm([toH[0] * 0.88, 0.47, toH[2] * 0.88]);
        if (!S.shotDone && u > 0.58 && d > 5500 && e.st.aim120 > 0 && V.angle(rel, e.f) < 42 * D2R) {
          e.st.aim120--; e.mslT = 8.5; S.shotDone = true;
          launch(W, e, enemyArhKey(e), P);
        }
        if (S.t >= S.dur1 || e.pos[1] > 10200) {
          S.phase = 'LOFT_CRANK';
          S.t = 0;
          S.crankH = V.norm(rotV(toH, [0, 1, 0], S.side * 46 * D2R));
        }
        return { dd: loftDir, spd: 465, nmax: Math.min(6.0, baseG * 1.05), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = 0;
        S.rollBurst = S.side * Math.sin(u * Math.PI) * (38 * D2R);
        S.maxAccel = 46;
        const crankOut = V.norm([S.crankH[0], 0.08 * (1 - u), S.crankH[2]]);
        if (S.t >= S.dur2) { S.active = false; S.overrideAttitude = false; S.rollBurst = 0; }
        return { dd: crankOut, spd: 455, nmax: Math.min(5.8, baseG * 1.05), allowWeapons: false };
      }
    }
  }

  // ---------------- [B] 발동 조건 체크 (공격/방어 쿨다운, 편대 스태거 분리 + BFM 콤보 연계) ----------------
  if (e.sig && e.sig.active) return null;
  if (e.bfmChainPending && W.t > e.bfmChainPending.expiresAt) e.bfmChainPending = null;
  const chainRole = (e.bfmChainPending && W.t <= e.bfmChainPending.expiresAt) ? e.bfmChainPending.role : null;
  const chainOff = chainRole === 'OFFENSE';
  const chainDef = chainRole === 'DEFENSE';

  if (!chainRole && (e.stdGlobalCd || 0) > 0) return null;
  const canOffSquad = chainOff || W._stdSigOffLastT == null || (W.t - W._stdSigOffLastT) >= 5.0;
  const canDefSquad = chainDef || W._stdSigDefLastT == null || (W.t - W._stdSigDefLastT) >= 2.2;

  const sideSign = rnd() < 0.5 ? 1 : -1;
  const initDir = V.norm(e.vel);
  const initH = V.norm([e.f[0], 0, e.f[2]]) || [0, 0, 1];
  let sideAxis = V.cross(initDir, [0, 1, 0]);
  sideAxis = V.len(sideAxis) > 0.1 ? V.norm(sideAxis) : e.r.slice();

  // 1) F-16C ('16'): [방어] 240°/s 스냅-롤 9G 빔 브레이크 / [공격] 9G 코너속도 2-서클 지속선회 락
  if (code === '16') {
    if (canDefSquad && (chainDef || (e.stdDefCd || 0) <= 0) && agl > 700 && spdKt >= 230 && (chainDef || (playerOnMyTail && d >= 300 && d <= 2200) || (defending && d <= 7800) || !!inboundMsl)) {
      if (chainDef || rnd() < clamp((inboundMsl ? 0.58 : 0.34) * st.chanceMul * dt, 0, 1)) {
        const tRef = inboundMsl ? V.sub(inboundMsl.pos, e.pos) : V.sub(P.pos, e.pos);
        const tH = V.norm([tRef[0], 0, tRef[2]]) || initH;
        const beamH = V.norm(rotV(tH, [0, 1, 0], sideSign * 90 * D2R));
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'DEFENSE', defensive: true, kind: 'F16_SNAP_BEAM', phase: 'SNAP_ROLL',
          t: 0, dur1: 0.72, dur2: 1.25, pitchAng: 0, rollBurst: 0, overrideAttitude: true, dopplerNotch: true,
          cmDropped: false, cmStage: 1, side: sideSign, beamH, initDir, fxT: 0,
        };
        e.stdDefCd = 34.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigDefLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_f16_snap_beam', e);
        return { dd: V.norm([beamH[0], -0.10, beamH[2]]), spd: 242, nmax: Math.min(9.5, baseG * 1.15), allowWeapons: false };
      }
    }
    if (canOffSquad && (chainOff || (e.stdOffCd || 0) <= 0) && !inboundMsl && agl > 650 && spdKt >= 245 && d >= 450 && d <= 3100 && (chainOff || (!defending && V.dot(toPlayerDir, e.f) > 0.10))) {
      if (chainOff || rnd() < clamp(0.32 * st.chanceMul * dt, 0, 1)) {
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'OFFENSE', defensive: false, kind: 'F16_RATE_LOCK', phase: 'CORNER_RATE',
          t: 0, dur1: 1.20, dur2: 1.15, pitchAng: 0, rollBurst: 0, overrideAttitude: true,
          side: sideSign, sideAxis, initDir, fxT: 0,
        };
        e.stdOffCd = 34.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigOffLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_f16_rate_lock', e);
        return { dd: V.norm(V.add(V.mul(toPlayerDir, 0.66), V.mul(sideAxis, sideSign * 0.56))), spd: 234, nmax: Math.min(9.5, baseG * 1.16), allowWeapons: false };
      }
    }
  }

  // 2) F-15E ('15'): [방어] 고속 다이브 빔 노치 & 채프 브레이크 / [공격] 버티컬 로켓 에너지 트랩
  if (code === '15') {
    const f15RadarThreat = !!(inboundRadarMsl || (defending && d <= 9500) || (playerOnMyTail && d >= 600 && d <= 3600) || chainDef);
    if (canDefSquad && (chainDef || (e.stdDefCd || 0) <= 0) && agl > 950 && spdKt >= 250 && f15RadarThreat) {
      if (chainDef || rnd() < clamp((inboundRadarMsl ? 0.60 : 0.34) * st.chanceMul * dt, 0, 1)) {
        const tRef = inboundRadarMsl ? V.sub(inboundRadarMsl.pos, e.pos) : V.sub(P.pos, e.pos);
        const tH = V.norm([tRef[0], 0, tRef[2]]) || initH;
        const beamH = V.norm(rotV(tH, [0, 1, 0], sideSign * 90 * D2R));
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'DEFENSE', defensive: true, kind: 'F15_DIVING_NOTCH', phase: 'BEAM_DIVE',
          t: 0, dur1: 1.25, dur2: 0.95, pitchAng: 0, rollBurst: 0, overrideAttitude: true, dopplerNotch: true,
          cmDropped: false, cmStage: 1, side: sideSign, beamH, fxT: 0,
        };
        e.stdDefCd = 36.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigDefLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_f15_diving_notch', e);
        return { dd: V.norm([beamH[0], -0.40, beamH[2]]), spd: 345, nmax: Math.min(9.0, baseG * 1.08), allowWeapons: false };
      }
    }
    if (canOffSquad && (chainOff || (e.stdOffCd || 0) <= 0) && !inboundMsl && agl > 750 && e.pos[1] < 8600 && spdKt >= 305 && d >= 700 && d <= 3800 && (chainOff || (!defending && Math.abs(V.dot(toPlayerDir, e.f)) < 0.85))) {
      if (chainOff || rnd() < clamp(0.30 * st.chanceMul * dt, 0, 1)) {
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'OFFENSE', defensive: false, kind: 'F15_VERTICAL_TRAP', phase: 'ROCKET_UP',
          t: 0, dur1: 1.50, dur2: 1.25, pitchAng: 0, rollBurst: 0, overrideAttitude: false,
          side: sideSign, initH, fxT: 0,
        };
        e.stdOffCd = 36.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigOffLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_f15_vertical_trap', e);
        return { dd: V.norm([initH[0] * 0.16, 0.98, initH[2] * 0.16]), spd: 305, nmax: Math.min(9.0, baseG * 1.08), allowWeapons: false };
      }
    }
  }

  // 3) F/A-18E ('18'): [방어] 하이-알파 페달 턴 & 급감속 브레이크 / [공격] 하이-알파 피루엣 브레이크
  if (code === '18') {
    const f18DefCond = (playerOnMyTail && d >= 280 && d <= 2000) || (inboundIrMsl && nearestMslD < 4500) || (defending && d <= 3200) || chainDef;
    if (canDefSquad && (chainDef || (e.stdDefCd || 0) <= 0) && agl > 650 && spdKt >= 155 && f18DefCond) {
      if (chainDef || rnd() < clamp((inboundIrMsl ? 0.58 : 0.36) * st.chanceMul * dt, 0, 1)) {
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'DEFENSE', defensive: true, kind: 'F18_PEDAL_BREAK', phase: 'PEDAL_DUMP',
          t: 0, dur1: 1.00, dur2: 1.00, pitchAng: 0, yawAng: 0, rollBurst: 0, overrideAttitude: true, heatMul: 0.52,
          cmDropped: false, cmStage: 1, side: sideSign, sideAxis, initDir, fxT: 0,
        };
        e.stdDefCd = 34.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigDefLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_f18_pedal_break', e);
        return { dd: V.norm(V.add(V.mul(sideAxis, sideSign * 0.84), [0, 0.18, 0])), spd: 118, nmax: Math.min(8.4, baseG * 1.18), allowWeapons: false };
      }
    }
    if (canOffSquad && (chainOff || (e.stdOffCd || 0) <= 0) && !inboundMsl && agl > 750 && spdKt >= 175 && spdKt <= 390 && d >= 320 && d <= 2200 && (chainOff || (!defending && V.dot(toPlayerDir, e.f) < 0.72))) {
      if (chainOff || rnd() < clamp(0.32 * st.chanceMul * dt, 0, 1)) {
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'OFFENSE', defensive: false, kind: 'F18_PIROUETTE', phase: 'ALPHA_SNAP',
          t: 0, dur1: 1.10, dur2: 0.95, pitchAng: 0, rollBurst: 0, overrideAttitude: true,
          axis: e.r.slice(), side: sideSign, initDir, fxT: 0,
        };
        e.stdOffCd = 34.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigOffLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_f18_pirouette', e);
        return { dd: toPlayerDir, spd: 145, nmax: Math.min(8.4, baseG * 1.15), allowWeapons: false };
      }
    }
  }

  // 4) Su-27 / Su-33 ('27', '33'): [방어] 스파인 에어브레이크 고받음각 덤프 & 수평 훅 / [공격] 전술 훅 / 제한형 코브라
  if (code === '27' || code === '33') {
    const flankerDefCond = (inboundMsl && nearestMslD < 6500) || (defending && d <= 6000) || (playerOnMyTail && d >= 350 && d <= 2200 && spdKt < 330) || chainDef;
    if (canDefSquad && (chainDef || (e.stdDefCd || 0) <= 0) && agl > 700 && spdKt >= 195 && flankerDefCond) {
      if (chainDef || rnd() < clamp((inboundMsl ? 0.56 : 0.34) * st.chanceMul * dt, 0, 1)) {
        const tRef = inboundMsl ? V.sub(inboundMsl.pos, e.pos) : V.sub(P.pos, e.pos);
        const tH = V.norm([tRef[0], 0, tRef[2]]) || initH;
        const beamH = V.norm(rotV(tH, [0, 1, 0], sideSign * 90 * D2R));
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'DEFENSE', defensive: true, kind: 'FLANKER_AIRBRAKE_HOOK', phase: 'BRAKE_DUMP',
          t: 0, dur1: 0.95, dur2: 0.95, pitchAng: 0, yawAng: 0, rollBurst: 0, overrideAttitude: true, dopplerNotch: true,
          cmDropped: false, cmStage: 1, side: sideSign, beamH, sideAxis, initDir, fxT: 0,
        };
        e.stdDefCd = 36.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigDefLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_flanker_airbrake_hook', e);
        return { dd: V.norm(V.add(V.mul(beamH, 0.85), [0, 0.14, 0])), spd: 145, nmax: Math.min(9.5, baseG * 1.16), allowWeapons: false };
      }
    }
    if (canOffSquad && (chainOff || (e.stdOffCd || 0) <= 0) && !inboundMsl && agl > 700 && spdKt >= 245 && spdKt <= 460 && d >= 300 && d <= 2000 && (chainOff || (!defending && playerOnMyTail))) {
      if (chainOff || rnd() < clamp(0.32 * st.chanceMul * dt, 0, 1)) {
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'OFFENSE', defensive: false, kind: 'FLANKER_HOOK', phase: 'HOOK_PULL',
          t: 0, dur1: 0.80, dur2: 0.85, pitchAng: 0, rollBurst: 0, overrideAttitude: true,
          axis: e.r.slice(), side: sideSign, initDir, fxT: 0,
        };
        e.stdOffCd = 38.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigOffLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_flanker_hook', e);
        return { dd: V.norm(V.add(initDir, [0, 0.12, 0])), spd: 125, nmax: Math.min(9.5, baseG * 1.12), allowWeapons: false };
      }
    }
  }

  // 5) Su-34 ('34'): [방어] 히비니 ECM 빔 노치 & 초저공 TFR 마스킹 / [공격] 고속 슬래싱 붐앤줌 패스
  if (code === '34') {
    const pAim = V.angle(V.sub(e.pos, P.pos), P.f) < 24 * D2R;
    const threat = agl > 260 && spdKt >= 220 && (defending || !!inboundMsl || chainDef || (d >= 900 && d <= 5500 && (playerOnMyTail || pAim)));
    if (canDefSquad && (chainDef || (e.stdDefCd || 0) <= 0) && threat) {
      if (chainDef || rnd() < clamp((inboundMsl ? 0.54 : 0.30) * st.chanceMul * dt, 0, 1)) {
        const tRef = inboundMsl ? V.sub(inboundMsl.pos, e.pos) : V.sub(P.pos, e.pos);
        const tH = V.norm([tRef[0], 0, tRef[2]]) || initH;
        const beamH = V.norm(rotV(tH, [0, 1, 0], sideSign * 90 * D2R));
        const awayH = V.norm([e.pos[0] - P.pos[0], 0, e.pos[2] - P.pos[2]]) || V.mul(initH, -1);
        const escapeH = V.norm(rotV(awayH, [0, 1, 0], sideSign * 28 * D2R));
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'DEFENSE', defensive: true, kind: 'SU34_KHIBINY_MASK', phase: 'ECM_BEAM',
          t: 0, dur1: 1.05, dur2: 1.25, pitchAng: 0, rollBurst: 0, overrideAttitude: true, dopplerNotch: true,
          cmDropped: false, cmStage: 1, side: sideSign, beamH, escapeH, initDir, fxT: 0,
        };
        e.stdDefCd = 38.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigDefLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_su34_khibiny_mask', e);
        return { dd: V.norm([beamH[0], agl > 420 ? -0.32 : -0.05, beamH[2]]), spd: 350, nmax: Math.min(8.0, baseG * 1.08), allowWeapons: false };
      }
    }
    if (canOffSquad && (chainOff || (e.stdOffCd || 0) <= 0) && !inboundMsl && agl > 800 && spdKt >= 260 && d >= 1100 && d <= 5200 && (chainOff || (!defending && V.dot(toPlayerDir, e.f) > 0.35))) {
      if (chainOff || rnd() < clamp(0.28 * st.chanceMul * dt, 0, 1)) {
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'OFFENSE', defensive: false, kind: 'SU34_SLASHING_PASS', phase: 'SLASH_IN',
          t: 0, dur1: 1.35, dur2: 1.05, pitchAng: 0, rollBurst: 0, overrideAttitude: false,
          side: sideSign, initH, fxT: 0,
        };
        e.stdOffCd = 38.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigOffLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_su34_slashing', e);
        return { dd: toPlayerDir, spd: 385, nmax: Math.min(7.4, baseG * 1.04), allowWeapons: true };
      }
    }
  }

  // 6) MiG-31 ('31'): [방어] 초음속 줌 & F-폴 크랭크 이탈 / [공격] 초음속 줌-로프트 요격
  if (code === '31') {
    const bvrDef = agl > 700 && e.pos[1] < 9200 && spdKt >= 300 && (defending || !!inboundMsl || chainDef);
    if (canDefSquad && (chainDef || (e.stdDefCd || 0) <= 0) && bvrDef) {
      if (chainDef || rnd() < clamp((inboundMsl ? 0.56 : 0.32) * st.chanceMul * dt, 0, 1)) {
        const awayH = V.norm([e.pos[0] - P.pos[0], 0, e.pos[2] - P.pos[2]]) || initH;
        const crankH = V.norm(rotV(awayH, [0, 1, 0], sideSign * 50 * D2R));
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'DEFENSE', defensive: true, kind: 'MIG31_ZOOM_CRANK', phase: 'CRANK_EXTEND',
          t: 0, dur1: 2.10, pitchAng: 0, rollBurst: 0, overrideAttitude: true,
          cmDropped: false, side: sideSign, crankH, fxT: 0,
        };
        e.stdDefCd = 38.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigDefLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_mig31_zoom_crank', e);
        return { dd: V.norm([crankH[0], 0.24, crankH[2]]), spd: 455, nmax: Math.min(6.2, baseG * 1.05), allowWeapons: false };
      }
    }
    const bvrOff = !inboundMsl && agl > 700 && e.pos[1] < 9200 && spdKt >= 300
      && d >= 5500 && d <= 28000 && (e.st.aim120 || 0) > 0 && (chainOff || (!defending && V.dot(toPlayerDir, e.f) > 0.35));
    if (canOffSquad && (chainOff || (e.stdOffCd || 0) <= 0) && bvrOff) {
      if (chainOff || rnd() < clamp(0.30 * st.chanceMul * dt, 0, 1)) {
        e.bfmChainPending = null;
        e.sig = {
          active: true, isStd: true, role: 'OFFENSE', defensive: false, kind: 'MIG31_ZOOM_LOFT', phase: 'LOFT_CLIMB',
          t: 0, dur1: 1.45, dur2: 1.05, pitchAng: 0, rollBurst: 0, overrideAttitude: false,
          shotDone: false, side: sideSign, initH, fxT: 0,
        };
        e.stdOffCd = 38.0 * st.cdMul;
        e.stdGlobalCd = 8.0 * st.cdMul;
        W._stdSigOffLastT = W.t;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_mig31_zoom_loft', e);
        const toH = V.norm([toPlayerDir[0], 0, toPlayerDir[2]]) || initH;
        return { dd: V.norm([toH[0] * 0.88, 0.47, toH[2] * 0.88]), spd: 465, nmax: Math.min(6.0, baseG * 1.05), allowWeapons: false };
      }
    }
  }

  return null;
}

// =====================================================================
// 공용 BFM (Basic Fighter Maneuvers) 12종 AI 엔진 (NORMAL 이상 전 전투기 공통)
// - Wikipedia BFM 12종 전체 구현:
//   [에너지·전환] Unloading, Immelmann, Split-S, Pitchback/Chandelle
//   [공격]        High Yo-Yo, Low Yo-Yo, Lag Displacement Roll, Sliceback
//   [방어]        Break Turn, High-G Barrel Roll, Flat/Rolling Scissors, Defensive Spiral
// - EASY 비활성 / NORMAL→OMEGA 난이도 상승에 따라 빈도 및 시그니처 기동 콤보 연계율 증가
// - 기체 물리·교리별 가중치 적용 + 방어 BFM 직후 공격 시그니처 반격 콤보 포함
// - 실전 최초 조우 시 8% 슬로모션 대응 튜토리얼(bfm_*) 1회 표시
// =====================================================================
function getCommonBfmTier() {
  const k = (typeof DIFF !== 'undefined' && DIFF.key) ? DIFF.key : 'normal';
  if (k === 'easy')   return null;
  if (k === 'normal') return { chanceMul: 0.55, cdBase: 13.5, comboChance: 0.10, revComboChance: 0.00, aceOnlyCombo: true,  gBoost: 1.00 };
  if (k === 'hard')   return { chanceMul: 0.85, cdBase: 10.5, comboChance: 0.28, revComboChance: 0.18, aceOnlyCombo: false, gBoost: 1.02 };
  if (k === 'ace')    return { chanceMul: 1.15, cdBase: 8.0,  comboChance: 0.48, revComboChance: 0.35, aceOnlyCombo: false, gBoost: 1.05 };
  if (k === 'apex')   return { chanceMul: 1.40, cdBase: 6.2,  comboChance: 0.66, revComboChance: 0.52, aceOnlyCombo: false, gBoost: 1.08 };
  if (k === 'omega')  return { chanceMul: 1.65, cdBase: 4.8,  comboChance: 0.82, revComboChance: 0.68, aceOnlyCombo: false, gBoost: 1.12 };
  return { chanceMul: 0.55, cdBase: 13.5, comboChance: 0.10, revComboChance: 0.00, aceOnlyCombo: true, gBoost: 1.00 };
}

function getBfmAirframeWeights(e) {
  const code = String(e.code || '');
  const isEnergy = e.ace === 'f22' || e.ace === 'su35' || e.ace === 'su57' || code === '15' || code === '27' || code === '33' || code === '35' || code === '57';
  const isAgile  = code === '16' || code === '18' || !!e.isX40;
  const isHeavy  = code === '34' || code === '31';
  if (isHeavy) {
    return {
      BFM_UNLOADING: 1.65, BFM_IMMELMANN: 0.90, BFM_SPLIT_S: 1.60, BFM_PITCHBACK: 1.10,
      BFM_HIGH_YOYO: 1.25, BFM_LOW_YOYO: 1.15, BFM_LAG_ROLL: 0.70, BFM_SLICEBACK: 1.50,
      BFM_BREAK_TURN: 0.85, BFM_BARREL_ROLL_DEF: 0.75, BFM_SCISSORS: 0.30, BFM_DEFENSIVE_SPIRAL: 1.45,
    };
  }
  if (isAgile) {
    return {
      BFM_UNLOADING: 0.95, BFM_IMMELMANN: 1.00, BFM_SPLIT_S: 1.05, BFM_PITCHBACK: 1.10,
      BFM_HIGH_YOYO: 1.15, BFM_LOW_YOYO: 1.45, BFM_LAG_ROLL: 1.55, BFM_SLICEBACK: 1.15,
      BFM_BREAK_TURN: 1.55, BFM_BARREL_ROLL_DEF: 1.35, BFM_SCISSORS: 1.60, BFM_DEFENSIVE_SPIRAL: 1.00,
    };
  }
  if (isEnergy) {
    return {
      BFM_UNLOADING: 1.35, BFM_IMMELMANN: 1.55, BFM_SPLIT_S: 1.15, BFM_PITCHBACK: 1.50,
      BFM_HIGH_YOYO: 1.55, BFM_LOW_YOYO: 1.15, BFM_LAG_ROLL: 1.15, BFM_SLICEBACK: 1.25,
      BFM_BREAK_TURN: 1.15, BFM_BARREL_ROLL_DEF: 1.20, BFM_SCISSORS: 1.00, BFM_DEFENSIVE_SPIRAL: 1.05,
    };
  }
  return {
    BFM_UNLOADING: 1.0, BFM_IMMELMANN: 1.0, BFM_SPLIT_S: 1.0, BFM_PITCHBACK: 1.0,
    BFM_HIGH_YOYO: 1.0, BFM_LOW_YOYO: 1.0, BFM_LAG_ROLL: 1.0, BFM_SLICEBACK: 1.0,
    BFM_BREAK_TURN: 1.0, BFM_BARREL_ROLL_DEF: 1.0, BFM_SCISSORS: 1.0, BFM_DEFENSIVE_SPIRAL: 1.0,
  };
}

function finishCommonBfm(W, e, S, d, bt) {
  S.active = false;
  S.overrideAttitude = false;
  S.pitchAng = 0; S.yawAng = 0; S.rollBurst = 0;
  S.dopplerNotch = false; S.heatMul = null;
  if (!bt) return;
  const isTargetAce = e.ace === 'su35' || e.ace === 'f22' || e.ace === 'su57' || !!e.isX40;
  const isStdFighter = !e.ace && !e.isX40 && ['16', '15', '18', '27', '33', '34', '31'].includes(String(e.code || ''));
  const canChainSig = isTargetAce || (!bt.aceOnlyCombo && isStdFighter);
  if (!canChainSig) return;

  // 방어 BFM 직후 근접/오버슈트 구간이면 방어 BFM -> 공격 시그니처 반격 콤보 우선 판정
  if (S.role === 'DEFENSE' && d < 2900 && bt.revComboChance > 0 && rnd() < bt.revComboChance) {
    e.bfmChainPending = { role: 'OFFENSE', fromBfm: S.kind, expiresAt: W.t + 1.85 };
    return;
  }
  if (rnd() < bt.comboChance) {
    const wantRole = S.role === 'DEFENSE' ? 'DEFENSE' : 'OFFENSE';
    e.bfmChainPending = { role: wantRole, fromBfm: S.kind, expiresAt: W.t + 1.85 };
  }
}

function stepCommonBfmManeuver(W, e, P, rel, d, dt) {
  const bt = getCommonBfmTier();
  if (!bt || !P || !P.alive || e.retreating || W.isTraining) return null;
  if (e.isAdfx02 || e.isUav || e.isM6Uav || e.isSluav || e.isSubRafale || e.isBfmDrone) return null;

  if (e.bfmCd > 0) e.bfmCd = Math.max(0, e.bfmCd - dt);

  const agl = e.pos[1] - terrainH(e.pos[0], e.pos[2]);
  const spdCur = V.len(e.vel);
  const spdKt = spdCur * 1.94384;
  const toPlayerDir = V.norm(rel);
  const closingRate = -rangeRate(e.pos, e.vel, P.pos, P.vel);
  const playerOnMyTail = V.dot(toPlayerDir, e.f) < -0.18 && V.dot(P.f, V.mul(toPlayerDir, -1)) > 0.35;
  const chasingPlayer = V.dot(toPlayerDir, e.f) > 0.35 && d >= 450 && d <= 3600;
  const defending = !!(e.def && W.t >= e.def.react);
  const baseG = (e.gMax || 8.0) * bt.gBoost;

  let inboundMsl = null, nearestMslD = 1e9;
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.lost || m.tgt !== e) continue;
    const dm = V.dist(m.pos, e.pos);
    if (!isEnemyRadarMissileDetected(e, m, dm, 11000)) continue;
    if (dm < 11000 && dm < nearestMslD) { nearestMslD = dm; inboundMsl = m; }
  }

  // ---------------- [A] 진행 중인 공용 BFM 실행 ----------------
  if (e.sig && e.sig.active && e.sig.isBfm) {
    const S = e.sig;
    S.t += dt;
    S.fxT = (S.fxT || 0) - dt;

    const minSafeAgl = (S.kind === 'BFM_SPLIT_S' || S.kind === 'BFM_SLICEBACK' || S.kind === 'BFM_DEFENSIVE_SPIRAL') ? 540 : 380;
    const urgentMslAbort = S.role !== 'DEFENSE' && inboundMsl && nearestMslD < 2400;
    if (agl < minSafeAgl || urgentMslAbort) {
      S.active = false; S.overrideAttitude = false; S.pitchAng = 0; S.yawAng = 0; S.rollBurst = 0;
      return null;
    }

    // 1) 언로딩 가속 이탈 (Unloading / Extension)
    if (S.kind === 'BFM_UNLOADING') {
      const u = clamp(S.t / S.dur1, 0, 1);
      S.overrideAttitude = false; S.pitchAng = 0; S.rollBurst = 0;
      S.maxAccel = 62; S.maxDecel = 18;
      const extDir = V.norm([S.escapeH[0], agl > 950 ? -0.14 : 0.04, S.escapeH[2]]);
      if (S.t >= S.dur1 || spdKt > 470) finishCommonBfm(W, e, S, d, bt);
      return { dd: extDir, spd: 365, nmax: Math.min(3.5, baseG), allowWeapons: false };
    }

    // 2) 임멜만 턴 (Immelmann Turn)
    if (S.kind === 'BFM_IMMELMANN') {
      if (S.phase === 'HALF_LOOP') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = 0;
        S.rollBurst = (u > 0.72) ? S.side * ((u - 0.72) / 0.28) * (175 * D2R) : 0;
        S.maxAccel = 40; S.maxDecel = 45;
        if (S.fxT <= 0 && u < 0.75) { S.fxT = 0.11; emitSigWingVapor(W, e, 4.8, 0.62); }
        const ang = u * Math.PI;
        const loopDir = V.norm([S.initH[0] * Math.cos(ang), Math.sin(ang) * 0.92 + 0.08, S.initH[2] * Math.cos(ang)]);
        if (S.t >= S.dur1 || e.pos[1] > 9400) { S.phase = 'ROLL_OUT'; S.t = 0; }
        return { dd: loopDir, spd: 255, nmax: Math.min(8.5, baseG), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.rollBurst = S.side * (1 - u) * (175 * D2R);
        const revH = V.mul(S.initH, -1);
        const outDir = V.norm(V.add(V.mul(revH, 0.7), V.mul(toPlayerDir, 0.3)));
        if (S.t >= S.dur2) finishCommonBfm(W, e, S, d, bt);
        return { dd: outDir, spd: 265, nmax: Math.min(8.0, baseG), allowWeapons: u > 0.55 };
      }
    }

    // 3) 스플릿-S (Split-S)
    if (S.kind === 'BFM_SPLIT_S') {
      if (S.phase === 'INV_ROLL') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.rollBurst = S.side * u * (178 * D2R);
        if (S.t >= S.dur1) { S.phase = 'DIVE_LOOP'; S.t = 0; }
        return { dd: S.initDir, spd: Math.max(220, spdCur), nmax: Math.min(7.5, baseG), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.rollBurst = S.side * (1 - u) * (175 * D2R);
        S.maxAccel = 56;
        if (S.fxT <= 0 && u > 0.2) { S.fxT = 0.10; emitSigWingVapor(W, e, 4.9, 0.66); }
        const revH = V.mul(S.initH, -1);
        const ang = u * Math.PI;
        const diveDir = V.norm([S.initH[0] * Math.cos(ang) * 0.4 + revH[0] * u * 0.6, -Math.sin(ang) * 0.86 - 0.08, S.initH[2] * Math.cos(ang) * 0.4 + revH[2] * u * 0.6]);
        if (S.t >= S.dur2) finishCommonBfm(W, e, S, d, bt);
        return { dd: diveDir, spd: 335, nmax: Math.min(8.8, baseG * 1.05), allowWeapons: false };
      }
    }

    // 4) 피치백 / 샹델 (Pitchback / Chandelle)
    if (S.kind === 'BFM_PITCHBACK') {
      const u = clamp(S.t / S.dur1, 0, 1);
      S.overrideAttitude = true;
      S.rollBurst = S.side * Math.sin(u * Math.PI * 0.85) * (62 * D2R);
      S.maxAccel = 38;
      if (S.fxT <= 0 && u < 0.8) { S.fxT = 0.11; emitSigWingVapor(W, e, 4.7, 0.60); }
      const turnH = V.norm(rotV(S.initH, [0, 1, 0], S.side * u * Math.PI));
      const pbDir = V.norm([turnH[0] * 0.80, 0.56 * Math.sin(u * Math.PI * 0.85) + 0.12, turnH[2] * 0.80]);
      if (S.t >= S.dur1 || e.pos[1] > 9400) finishCommonBfm(W, e, S, d, bt);
      return { dd: pbDir, spd: 265, nmax: Math.min(8.2, baseG), allowWeapons: u > 0.72 };
    }

    // 5) 하이 요요 (High Yo-Yo)
    if (S.kind === 'BFM_HIGH_YOYO') {
      if (S.phase === 'CLIMB_OUT') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.rollBurst = S.side * Math.sin(u * Math.PI) * (72 * D2R);
        S.maxDecel = 45;
        if (S.fxT <= 0) { S.fxT = 0.10; emitSigWingVapor(W, e, 4.8, 0.62); }
        const upDir = V.norm(V.add(V.mul(toPlayerDir, 0.62), V.add(V.mul(S.sideAxis, S.side * 0.34), [0, 0.68 * (1 - u * 0.35), 0])));
        if (S.t >= S.dur1) { S.phase = 'DROP_SIX'; S.t = 0; }
        return { dd: upDir, spd: 225, nmax: Math.min(8.5, baseG), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = false; S.rollBurst = 0;
        const leadPt = V.madd(V.madd(P.pos, P.f, -110), P.vel, Math.min(d / 850, 0.55));
        const aimDir = V.norm(V.sub(leadPt, e.pos));
        if (S.t >= S.dur2) finishCommonBfm(W, e, S, d, bt);
        return { dd: aimDir, spd: 285, nmax: Math.min(8.8, baseG * 1.05), allowWeapons: true };
      }
    }

    // 6) 로우 요요 (Low Yo-Yo)
    if (S.kind === 'BFM_LOW_YOYO') {
      if (S.phase === 'DIVE_CUT') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.rollBurst = S.side * Math.sin(u * Math.PI) * (88 * D2R);
        S.maxAccel = 54;
        if (S.fxT <= 0) { S.fxT = 0.10; emitSigWingVapor(W, e, 4.8, 0.62); }
        const cutPt = V.madd(P.pos, P.vel, 0.65);
        const cutVec = V.norm(V.sub(cutPt, e.pos));
        const lowDir = V.norm([cutVec[0], -0.44 * (1 - u * 0.4), cutVec[2]]);
        if (S.t >= S.dur1) { S.phase = 'PULL_UP'; S.t = 0; }
        return { dd: lowDir, spd: 325, nmax: Math.min(8.6, baseG), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = false; S.rollBurst = 0;
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 850, 0.6));
        const aimDir = V.norm(V.sub(leadPt, e.pos));
        if (S.t >= S.dur2) finishCommonBfm(W, e, S, d, bt);
        return { dd: aimDir, spd: 300, nmax: Math.min(8.8, baseG * 1.05), allowWeapons: true };
      }
    }

    // 7) 래그 디스플레이스먼트 롤 (Lag Displacement Roll)
    if (S.kind === 'BFM_LAG_ROLL') {
      if (S.phase === 'ROLL_ARC') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.rollBurst = S.side * u * (240 * D2R);
        S.maxDecel = 40;
        if (S.fxT <= 0) { S.fxT = 0.095; emitSigWingVapor(W, e, 4.7, 0.65); }
        const arcDir = V.norm(V.add(V.mul(toPlayerDir, 0.52), V.add(V.mul(S.sideAxis, S.side * 0.52), [0, 0.58 * Math.sin(u * Math.PI), 0])));
        if (S.t >= S.dur1) { S.phase = 'LAG_SET'; S.t = 0; }
        return { dd: arcDir, spd: 230, nmax: Math.min(8.6, baseG), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = u < 0.55;
        S.rollBurst = S.side * (240 + u * 120) * D2R;
        const sixPt = V.madd(P.pos, P.f, -150);
        const aimDir = V.norm(V.sub(sixPt, e.pos));
        if (S.t >= S.dur2) finishCommonBfm(W, e, S, d, bt);
        return { dd: aimDir, spd: 255, nmax: Math.min(8.8, baseG), allowWeapons: true };
      }
    }

    // 8) 슬라이스백 (Sliceback)
    if (S.kind === 'BFM_SLICEBACK') {
      if (S.phase === 'OVERBANK') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.rollBurst = S.side * Math.sin(u * Math.PI * 0.85) * (135 * D2R);
        S.maxAccel = 42;
        if (S.fxT <= 0) { S.fxT = 0.095; emitSigWingVapor(W, e, 4.8, 0.68); }
        const turnH = V.norm(rotV(S.initH, [0, 1, 0], S.side * u * Math.PI * 0.85));
        const slDir = V.norm([turnH[0] * 0.82, -0.52 * (1 - u * 0.3), turnH[2] * 0.82]);
        if (S.t >= S.dur1) { S.phase = 'PULL_AIM'; S.t = 0; }
        return { dd: slDir, spd: 285, nmax: Math.min(9.0, baseG * 1.06), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = u < 0.5;
        S.rollBurst = S.side * Math.max(0, 1 - u / 0.5) * (60 * D2R);
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 850, 0.6));
        const aimDir = V.norm(V.sub(leadPt, e.pos));
        if (S.t >= S.dur2) finishCommonBfm(W, e, S, d, bt);
        return { dd: aimDir, spd: 295, nmax: Math.min(8.8, baseG * 1.05), allowWeapons: true };
      }
    }

    // 9) 브레이크 턴 (Break Turn)
    if (S.kind === 'BFM_BREAK_TURN') {
      const u = clamp(S.t / S.dur1, 0, 1);
      S.overrideAttitude = true;
      S.rollBurst = S.side * (88 * D2R);
      S.maxDecel = 72;
      if (S.fxT <= 0) { S.fxT = 0.085; emitSigWingVapor(W, e, 4.9, 0.78); }
      const brkDir = V.norm(V.add(V.mul(S.sideAxis, S.side * 0.92), [0, agl > 750 ? -0.16 : 0.14, 0]));
      if (S.t >= S.dur1) finishCommonBfm(W, e, S, d, bt);
      return { dd: brkDir, spd: 195, nmax: Math.min(9.5, baseG * 1.15), allowWeapons: false };
    }

    // 10) 방어형 고G 배럴 롤 (High-G Barrel Roll)
    if (S.kind === 'BFM_BARREL_ROLL_DEF') {
      const u = clamp(S.t / S.dur1, 0, 1);
      S.overrideAttitude = true;
      S.pitchAng = Math.sin(u * Math.PI) * (22 * D2R);
      S.rollBurst = S.side * u * (360 * D2R);
      S.maxDecel = 115;
      if (S.fxT <= 0) { S.fxT = 0.085; emitSigWingVapor(W, e, 4.9, 0.76); }
      const ang = u * Math.PI * 2;
      const helixDir = V.norm(V.add(V.mul(S.initDir, 0.42), V.add(V.mul(S.sideAxis, S.side * 0.68 * Math.cos(ang)), [0, 0.56 * Math.sin(ang), 0])));
      if (S.t >= S.dur1) finishCommonBfm(W, e, S, d, bt);
      return { dd: helixDir, spd: 165, nmax: Math.min(9.0, baseG * 1.10), allowWeapons: false };
    }

    // 11) 플랫 / 롤링 시저스 (Flat & Rolling Scissors)
    if (S.kind === 'BFM_SCISSORS') {
      if (S.phase === 'REV_1') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.rollBurst = S.side * Math.sin(u * Math.PI) * (115 * D2R);
        S.maxDecel = 110;
        if (S.fxT <= 0) { S.fxT = 0.085; emitSigWingVapor(W, e, 4.8, 0.74); }
        const s1Dir = V.norm(V.add(V.mul(S.initDir, 0.40), V.add(V.mul(S.sideAxis, S.side * 0.85), [0, 0.26 * Math.sin(u * Math.PI), 0])));
        if (S.t >= S.dur1) { S.phase = 'REV_2'; S.t = 0; }
        return { dd: s1Dir, spd: 158, nmax: Math.min(9.0, baseG * 1.10), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.rollBurst = -S.side * Math.sin(u * Math.PI) * (115 * D2R);
        S.maxDecel = 95;
        if (S.fxT <= 0) { S.fxT = 0.09; emitSigWingVapor(W, e, 4.8, 0.70); }
        const s2Dir = V.norm(V.add(V.mul(S.initDir, 0.40), V.add(V.mul(S.sideAxis, -S.side * 0.85), [0, -0.18 * (1 - u), 0])));
        if (S.t >= S.dur2) finishCommonBfm(W, e, S, d, bt);
        return { dd: s2Dir, spd: 162, nmax: Math.min(9.0, baseG * 1.10), allowWeapons: u > 0.72 };
      }
    }

    // 12) 방어 나선 강하 (Defensive Spiral)
    if (S.kind === 'BFM_DEFENSIVE_SPIRAL') {
      const u = clamp(S.t / S.dur1, 0, 1);
      S.overrideAttitude = true;
      S.rollBurst = S.side * (96 * D2R);
      S.maxDecel = 85;
      if (S.fxT <= 0) { S.fxT = 0.09; emitSigWingVapor(W, e, 4.9, 0.74); }
      const spirH = V.norm(rotV(S.initH, [0, 1, 0], S.side * u * Math.PI * 1.65));
      const spirDir = V.norm([spirH[0] * 0.72, -0.68, spirH[2] * 0.72]);
      if (S.t >= S.dur1) finishCommonBfm(W, e, S, d, bt);
      return { dd: spirDir, spd: 205, nmax: Math.min(9.0, baseG * 1.08), allowWeapons: false };
    }
  }

  // ---------------- [B] 공용 BFM 발동 조건 체크 ----------------
  if ((e.sig && e.sig.active) || (e.bfmCd || 0) > 0 || d > 5800 || agl < 580) return null;
  if (W._commonBfmLastT != null && (W.t - W._commonBfmLastT) < 1.6) return null;

  const wMap = getBfmAirframeWeights(e);
  const cands = [];
  const pushCand = (kind, role, tutKey, baseW) => {
    const w = baseW * (wMap[kind] || 1.0);
    if (w > 0.05) cands.push({ kind, role, tutKey, w });
  };

  // 방어 상황 후보
  if (playerOnMyTail && d >= 300 && d <= 2200) {
    pushCand('BFM_BREAK_TURN', 'DEFENSE', 'bfm_break_turn', 1.25);
    if (closingRate > 28 && d < 1650 && spdKt >= 180) pushCand('BFM_BARREL_ROLL_DEF', 'DEFENSE', 'bfm_barrel_roll_def', 1.15);
    if (d < 1350 && spdKt < 360) pushCand('BFM_SCISSORS', 'DEFENSE', 'bfm_scissors', 1.05);
    if (agl > 1800 && d < 1900) pushCand('BFM_DEFENSIVE_SPIRAL', 'DEFENSE', 'bfm_defensive_spiral', 0.95);
  }
  // 공격 상황 후보
  if (!defending && !inboundMsl && chasingPlayer) {
    if (closingRate > 35 && d < 2000 && e.pos[1] < 8500) {
      pushCand('BFM_HIGH_YOYO', 'OFFENSE', 'bfm_high_yoyo', 1.25);
      if (d < 1550 && spdKt > 290) pushCand('BFM_LAG_ROLL', 'OFFENSE', 'bfm_lag_roll', 1.10);
    }
    if (closingRate < 18 && d > 1300 && agl > 1100) {
      pushCand('BFM_LOW_YOYO', 'OFFENSE', 'bfm_low_yoyo', 1.20);
    }
    if (e.pos[1] > P.pos[1] + 550 && agl > 1600 && d < 3200) {
      pushCand('BFM_SLICEBACK', 'OFFENSE', 'bfm_sliceback', 1.15);
    }
  }
  // 에너지·전환 후보
  if (!inboundMsl && d >= 700 && d <= 4200) {
    if (spdKt < 230 && agl > 700) pushCand('BFM_UNLOADING', 'ENERGY', 'bfm_unloading', 1.35);
    if (spdKt >= 320 && e.pos[1] < 7800 && Math.abs(V.dot(toPlayerDir, e.f)) < 0.55) {
      pushCand('BFM_IMMELMANN', 'ENERGY', 'bfm_immelmann', 1.05);
      pushCand('BFM_PITCHBACK', 'ENERGY', 'bfm_pitchback', 1.15);
    }
    if (agl > 2400 && spdKt >= 220 && spdKt <= 380 && V.dot(toPlayerDir, e.f) < 0.2) {
      pushCand('BFM_SPLIT_S', 'ENERGY', 'bfm_split_s', 1.05);
    }
  }

  if (cands.length === 0) return null;
  const triggerRate = (playerOnMyTail ? 0.42 : 0.28) * bt.chanceMul;
  if (rnd() >= clamp(triggerRate * dt, 0, 1)) return null;

  const totalW = cands.reduce((a, c) => a + c.w, 0);
  let pickR = rnd() * totalW, chosen = cands[0];
  for (const c of cands) { pickR -= c.w; if (pickR <= 0) { chosen = c; break; } }

  const sideSign = rnd() < 0.5 ? 1 : -1;
  const initDir = V.norm(e.vel);
  const initH = V.norm([e.f[0], 0, e.f[2]]) || [0, 0, 1];
  let sideAxis = V.cross(initDir, [0, 1, 0]);
  sideAxis = V.len(sideAxis) > 0.1 ? V.norm(sideAxis) : e.r.slice();
  const awayH = V.norm([e.pos[0] - P.pos[0], 0, e.pos[2] - P.pos[2]]) || initH;
  const escapeH = V.norm(rotV(awayH, [0, 1, 0], sideSign * 22 * D2R));

  const phaseMap = {
    BFM_UNLOADING:        { phase: 'EXTEND',    dur1: 1.85, dur2: 0 },
    BFM_IMMELMANN:        { phase: 'HALF_LOOP', dur1: 1.55, dur2: 0.75 },
    BFM_SPLIT_S:          { phase: 'INV_ROLL',  dur1: 0.60, dur2: 1.50 },
    BFM_PITCHBACK:        { phase: 'CLIMB_TURN',dur1: 1.95, dur2: 0 },
    BFM_HIGH_YOYO:        { phase: 'CLIMB_OUT', dur1: 1.15, dur2: 1.10 },
    BFM_LOW_YOYO:         { phase: 'DIVE_CUT',  dur1: 1.15, dur2: 1.05 },
    BFM_LAG_ROLL:         { phase: 'ROLL_ARC',  dur1: 1.15, dur2: 0.95 },
    BFM_SLICEBACK:        { phase: 'OVERBANK',  dur1: 1.25, dur2: 0.95 },
    BFM_BREAK_TURN:       { phase: 'BREAK',     dur1: 1.55, dur2: 0 },
    BFM_BARREL_ROLL_DEF:  { phase: 'HELIX',     dur1: 1.75, dur2: 0 },
    BFM_SCISSORS:         { phase: 'REV_1',     dur1: 0.95, dur2: 0.95 },
    BFM_DEFENSIVE_SPIRAL: { phase: 'SPIRAL',    dur1: 1.90, dur2: 0 },
  };
  const cfg = phaseMap[chosen.kind];
  e.sig = {
    active: true, isBfm: true, isStd: false, role: chosen.role, defensive: chosen.role === 'DEFENSE',
    kind: chosen.kind, phase: cfg.phase, t: 0, dur1: cfg.dur1, dur2: cfg.dur2,
    pitchAng: 0, yawAng: 0, rollBurst: 0, overrideAttitude: chosen.kind !== 'BFM_UNLOADING',
    side: sideSign, sideAxis, initDir, initH, escapeH, fxT: 0,
  };
  e.bfmCd = bt.cdBase * (0.85 + rnd() * 0.35);
  W._commonBfmLastT = W.t;
  if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, chosen.tutKey, e);
  return { dd: initDir, spd: spdCur, nmax: baseG, allowWeapons: false };
}

// =====================================================================
// APEX 최상위 적응형 전술 AI 엔진 (무치트 공정 물리 · 60fps 로컬 실행 · 외부 비용 0)
// 1) 실시간 유저 습관 원격 분석 (stepApexTelemetry) + 로컬 저장소 누적 학습 연동
// 2) 2기 이상 편대 동적 역할 분담 (stepApexSquadronCoordinator: BAIT / FLANKER / COVER / BRACKET)
// 3) 개별 파일럿 전술 의사결정 (apexTacticalDecision: BVR 크랭크·펌프·클라임 / BFM 요요·시저스·에너지전 / 페인트·EMCON 매복)
// 4) 심리전 무장 운용 (apexFireWeapons: 브래킷 시차 사격 · NEZ 대기 · 플레어 유인 사격 · 리드 기총)
// =====================================================================
function ensureApexState(e) {
  if (!e.apex) {
    const seedSide = ((e.id || 1) % 2 === 0) ? 1 : -1;
    e.apex = {
      role: 'SOLO',
      doctrine: 'STANDARD',
      tactic: 'BVR_CLIMB',
      emcon: false,
      counterPress: false,
      winchesterBvr: false,
      omegaRangeKm: 13,
      flankSide: seedSide,
      crankSide: seedSide,
      feintT: 0,
      feintDir: seedSide,
      feintCd: 4.5 + (e.id % 4),
      pumpT: 0,
      pumpCd: 0,
      extendT: 0,
      extendCd: 0,
      zoomT: 0,
      zoomCd: 0,
      scissorsPhase: 0,
      salvoDelay: 0,
      decisionT: 0,
      flareBaitT: -99,
      flareBaitReady: false,
    };
  }
  return e.apex;
}

// 전역 무한 도주 원천 차단 리시 (Anti-Kite Combat Leash — 전 난이도·전 에이스 공통)
// 어떤 적기도 F-22A 포함 16~24km 이상 또는 7.5초 이상 연속 후방 도주할 수 없도록 강제 재돌입(FORCE_RECOMMIT) 보장
function stepAntiKiteLeash(W, e, tgt, rel, d, dt) {
  if (!e || !tgt || !tgt.alive || e.retreating) return false;
  if (e.isUav || e.isM6Uav || e.isSluav || e.isSubRafale || e.isAasPart || e.isSubPart) return false;
  if (e.isAdfx02 && e.adfxPhase === 3) return false;
  // 교전·피격 이력이 없는 원거리 호위기가 편대 비행 중 FORCE_RECOMMIT으로 진동하지 않도록 방지
  const hasCombatHistory = !!(e._engaged || e.hunt || e.ace || e.isMpBot || (e.hpMax && e.hp < e.hpMax) || (e.def && e.def.m));
  if (d < ENGAGE_RANGE) e._engaged = true;
  if (!hasCombatHistory && d >= ENGAGE_RANGE) return false;

  e.recommitT = Math.max(0, (e.recommitT || 0) - dt);
  e.coldStreakT = e.coldStreakT || 0;

  const vLen = V.len(e.vel);
  const velDir = vLen > 1 ? V.mul(e.vel, 1 / vLen) : e.f;
  const toTgt = d > 1 ? V.mul(rel, 1 / d) : e.f;
  const align = V.dot(velDir, toTgt);
  const closingRate = -rangeRate(e.pos, e.vel, tgt.pos, tgt.vel);
  const defending = !!(e.def && W.t >= e.def.react);
  // 플레이어가 비슷한/약간 빠른 속도로 추격 중(closingRate >= -10)이어도 적이 기수를 반대쪽으로 두고 도주(align < -0.20)하면 즉시 포착!
  const runningAway = align < -0.20;
  const draggingAway = align < 0.12 && closingRate < -5;
  const flyingCold = runningAway || draggingAway;

  if (flyingCold && !defending) {
    e.coldStreakT += dt;
  } else if (align > 0.30 && closingRate > 10) {
    e.coldStreakT = Math.max(0, e.coldStreakT - dt * 2.2);
  } else {
    e.coldStreakT = Math.max(0, e.coldStreakT - dt * 0.45);
  }

  const hasBvrMsl = (((e.st && e.st.aim120) || 0) + ((e.st && e.st.aim7) || 0)) > 0;
  const isSoloOrAce = !!(e.ace || (e.apex && e.apex.role === 'SOLO'));
  const maxLeashD = e.isMpBot ? 10500 : (!hasBvrMsl ? 7500 : (isSoloOrAce ? 13500 : 18000));

  const shouldTrigger = (
    e.coldStreakT >= (e.isMpBot ? 3.5 : 4.5)
    || (runningAway && !defending && d > (e.isMpBot ? 4500 : 6500) && e.coldStreakT >= 1.8)
    || (flyingCold && !defending && d > maxLeashD)
    || (d > maxLeashD + 2500 && align < 0.45)
  );

  if (shouldTrigger && e.recommitT <= 0) {
    e.recommitT = 7.0;
    e.coldStreakT = 0;
    if (e.apex) {
      e.apex.pumpT = 0;
      e.apex.extendT = 0;
      e.apex.zoomT = 0;
    }
    // 이탈성 시그니처/공용 BFM 기동 즉시 취소하여 강제 재돌입 보장
    if (e.sig && e.sig.active) {
      if (e.sig.kind === 'STEALTH_JTURN' && e.sig.phase === 'ZOOM_CLIMB') {
        e.sig.phase = 'RECOMMIT_CURVE';
        e.sig.t = 0;
        e.sigSupercruise = false;
      } else if (e.sig.phase === 'EXTEND' || e.sig.phase === 'LOW_EXTEND' || e.sig.phase === 'CRANK_EXTEND') {
        e.sig.active = false;
      }
    }
    if (e.cb && e.cb.active && e.cb.phase === 'EXTEND') {
      e.cb.active = false;
    }
  }
  return e.recommitT > 0;
}

function isApexEligibleEscort(e) {
  return !!(e && e.alive && e.kind === 'escort' && !e.isUav && !e.isM6Uav && !e.isSluav && !e.isSubRafale && !e.isAasPart && !e.isSubPart && !e.retreating);
}

// 1) 출격 중 플레이어 비행·교전 습관 실시간 분석 (0.25초 주기)
function stepApexTelemetry(W, dt) {
  const P = W && W.player;
  if (!P || !P.alive || W.isTraining) return;
  if (!W.apexTel) {
    W.apexTel = {
      tickT: 0, samples: 0,
      turnSum: 0, turnN: 0,
      wvrTime: 0, bvrTime: 0,
      oneCircleN: 0, twoCircleN: 0,
      deckTime: 0, airTime: 0,
      flareEarlySum: 0, flareEarlyN: 0,
      notchOk: 0, notchTry: 0,
      tunnelTime: 0, multiTime: 0,
      lastCm: P.st ? P.st.cm : 0,
      lastTgtId: null, sameTgtT: 0,
    };
  }
  const tel = W.apexTel;
  // CM 소모 이벤트는 매 틱 감지 (조기 플레어·채프 남발 판별)
  const curCm = P.st ? P.st.cm : 0;
  if (curCm < tel.lastCm) {
    let minMslD = 99999, minIrD = 99999;
    for (const m of (W.missiles || [])) {
      if (!m.alive || m.tgt !== P) continue;
      const md = V.dist(m.pos, P.pos);
      if (md < minMslD) minMslD = md;
      if (m.w && m.w.seek === 'IR' && md < minIrD) minIrD = md;
    }
    const isEarly = (minMslD > 3400 && minIrD > 2600);
    tel.flareEarlySum += isEarly ? 1.0 : 0.12;
    tel.flareEarlyN += 1;
  }
  tel.lastCm = curCm;

  tel.tickT += dt;
  if (tel.tickT < 0.25) return;
  const stepDt = tel.tickT;
  tel.tickT = 0;

  let nearE = null, nearD = 1e9, nearCount16 = 0;
  let focusE = null, focusAng = 99;
  for (const e of (W.escorts || [])) {
    if (!e.alive || e.isAasPart || e.isSubPart) continue;
    const relP = V.sub(e.pos, P.pos);
    const d = V.len(relP);
    if (d < nearD) { nearD = d; nearE = e; }
    if (d < 16000) {
      nearCount16++;
      const ang = V.angle(relP, P.f);
      if (ang < focusAng) { focusAng = ang; focusE = e; }
    }
  }
  if (!nearE || nearD > 45000) return;

  tel.samples += 1;
  const pSpd = V.len(P.vel);
  const pAgl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);

  // 선회 방향 편향 (P.r[1] > 0: 좌뱅크, < 0: 우뱅크)
  if (nearD < 13000 && pSpd > 110 && Math.abs(P.r[1]) > 0.30) {
    tel.turnSum += P.r[1] > 0 ? 1 : -1;
    tel.turnN += 1;
  }
  // 교전 거리 성향 (BVR vs WVR)
  if (nearD < 6500) tel.wvrTime += stepDt;
  else if (nearD < 36000) tel.bvrTime += stepDt;

  // BFM 서클 선호 (원서클 저속 고받음각 vs 투서클 고속 에너지/수직)
  if (nearD < 4800 && pSpd > 90) {
    const pKey = (P.ac && P.ac.key) || 'f16';
    const pCorner = (BFM_PROFILE[pKey] && BFM_PROFILE[pKey].cornerSpd) || 215;
    if (pSpd < pCorner - 22 || Math.abs(P.f[1]) < 0.25 && focusAng < 32 * D2R && pSpd < pCorner) {
      tel.oneCircleN += 1;
    } else if (pSpd >= pCorner + 8 || Math.abs(P.f[1]) > 0.38) {
      tel.twoCircleN += 1;
    }
  }

  // 저공 은폐 성향
  if (nearD < 26000) {
    tel.airTime += stepDt;
    if (pAgl < 750) tel.deckTime += stepDt;
  }

  // 노칭 숙련도 관측
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.tgt !== P || !m.w || m.w.seek === 'IR') continue;
    const md = V.dist(m.pos, P.pos);
    if (md < 14000 && md > 1200) {
      const rr = Math.abs(rangeRate(m.pos, m.vel, P.pos, P.vel));
      tel.notchTry += 1;
      if (rr < 36) tel.notchOk += 1;
    }
  }

  // 다수기 교전 중 단일 표적 고착(터널 비전) 분석
  if (nearCount16 >= 2 && focusE) {
    tel.multiTime += stepDt;
    if (focusAng < 28 * D2R && tel.lastTgtId === focusE.id) {
      tel.sameTgtT += stepDt;
      if (tel.sameTgtT >= 4.0) tel.tunnelTime += stepDt;
    } else {
      tel.lastTgtId = focusE.id;
      tel.sameTgtT = 0;
    }
  } else {
    tel.sameTgtT = 0;
  }
}

// 2) APEX 편대 전술 코디네이터 (단독기 1v1 + 2기 이상 동적 역할 분담: SOLO / BAIT / FLANKER / COVER / BRACKET / DRAGGER)
function stepApexSquadronCoordinator(W, dt) {
  if (!DIFF.apexAi || !W || !W.player || !W.player.alive) return;
  W._apexCoordT = (W._apexCoordT || 0) - dt;
  if (W._apexCoordT > 0) return;
  W._apexCoordT = 0.35;

  const P = W.player;
  const squad = [];
  for (const e of (W.escorts || [])) {
    if (isApexEligibleEscort(e)) {
      ensureApexState(e);
      squad.push(e);
    }
  }
  if (!squad.length) return;

  const prof = typeof getEffectiveAiProfile === 'function' ? getEffectiveAiProfile(W) : { turnBias: 0, tunnelVision: 0.35, notchSkill: 0.35 };
  if (squad.length === 1) {
    const solo = squad[0].apex;
    solo.role = 'SOLO';
    solo.doctrine = 'STANDARD';
    solo.emcon = false;
    solo.counterPress = false;
    solo.salvoDelay = 0;
    solo.winchesterBvr = (((squad[0].st && squad[0].st.aim120) || 0) + ((squad[0].st && squad[0].st.aim7) || 0)) <= 0;
  } else {
    // 플레이어가 주시 중이거나 꼬리를 물고 있는 아군 탐색
    let tailedAlly = null, focusAlly = null, bestFocusScore = 1e9;
    for (const e of squad) {
      const relPE = V.sub(e.pos, P.pos);
      const d = V.len(relPE);
      const angFromP = V.angle(relPE, P.f);
      const relEP = V.mul(relPE, -1);
      const onTail = d < 5200 && V.dot(V.norm(relEP), e.f) < -0.22 && angFromP < 36 * D2R;
      if (onTail && (!tailedAlly || d < V.dist(tailedAlly.pos, P.pos))) tailedAlly = e;
      const bvrPenalty = (((e.st && e.st.aim120) || 0) + ((e.st && e.st.aim7) || 0)) <= 0 ? 7500 : 0;
      const hpPenalty = (e.hp / Math.max(1, e.hpMax || 150)) < 0.35 ? 6000 : 0;
      const score = d * (0.45 + angFromP) + bvrPenalty + hpPenalty;
      if (score < bestFocusScore) { bestFocusScore = score; focusAlly = e; }
    }

    const bait = tailedAlly || focusAlly || squad[0];
    let flankerCount = 0;
    let coverAssigned = false;

    // 플레이어 선회 편향의 반대쪽 사각지대를 1순위 측면 매복 방향으로 설정
    const primarySide = prof.turnBias >= 0.15 ? -1 : (prof.turnBias <= -0.15 ? 1 : ((bait.id % 2 === 0) ? 1 : -1));

    for (const e of squad) {
      const ax = e.apex;
      ax.doctrine = 'STANDARD';
      ax.counterPress = false;
      ax.winchesterBvr = (((e.st && e.st.aim120) || 0) + ((e.st && e.st.aim7) || 0)) <= 0;
      if (e === bait) {
        ax.role = 'BAIT';
        ax.emcon = false; // 미끼는 레이더 점등으로 플레이어 시선·RWR 유인
        ax.salvoDelay = 0;
        continue;
      }
      const relPE = V.sub(e.pos, P.pos);
      const d = V.len(relPE);
      const offAxis = V.angle(relPE, P.f);

      // 플레이어가 미끼(bait) 꼬리를 물고 있으면 가장 가까운 여유 편대원이 COVER로 전환해 즉각 꼬리 제거!
      if (tailedAlly && !coverAssigned && d < 14000) {
        coverAssigned = true;
        ax.role = 'COVER';
        ax.emcon = (d > 4800 && offAxis > 42 * D2R);
        ax.salvoDelay = 1.6;
        continue;
      }

      // 나머지 편대원은 FLANKER(좌/우 교대 배치 + 사각 EMCON 침투 + 3.2초 브래킷 시차 사격)
      ax.role = 'FLANKER';
      ax.flankSide = (flankerCount % 2 === 0) ? primarySide : -primarySide;
      ax.salvoDelay = 3.2 + flankerCount * 2.8;
      const baitFiredRecently = (W.apexSquadShotT != null) && (W.t - W.apexSquadShotT) >= Math.max(0, ax.salvoDelay - 2.6) && (W.t - W.apexSquadShotT) <= ax.salvoDelay + 7.0;
      const wantsBracketHot = baitFiredRecently && d < 28000;
      ax.emcon = (d > 4600 && d < 32000 && offAxis > 36 * D2R && !wantsBracketHot && !(e.def && W.t >= e.def.react));
      flankerCount++;
    }
  }

  // [OMEGA AI 지휘관 명령 오버라이드]: 1v1 단독기 포함 전 편대에 상성 교리·역할·측면·거리·EMCON·시차·역공 반영
  if (DIFF.omegaAi && W.omegaCmd && W.omegaCmd.ordersById) {
    const salvo = W.omegaSalvo || null;
    for (const e of squad) {
      const ord = W.omegaCmd.ordersById[e.id];
      if (!ord || W.t > ord.expiresAt) continue;
      const ax = e.apex;
      const d = V.dist(e.pos, P.pos);
      const offAxis = V.angle(V.sub(e.pos, P.pos), P.f);
      ax.role = squad.length === 1 ? 'SOLO' : ord.role;
      ax.doctrine = ord.doctrine || 'STANDARD';
      ax.flankSide = ord.flankSide < 0 ? -1 : 1;
      ax.salvoDelay = ord.counterPress ? 0 : clamp(ord.salvoDelaySec || 0, 0, 4.5);
      ax.omegaRangeKm = clamp(ord.preferredRangeKm || 13, 2, 24);
      ax.counterPress = !!ord.counterPress;
      ax.winchesterBvr = !!ord.winchesterBvr;
      const leadShotT = (salvo && salvo.leadShotT != null) ? salvo.leadShotT : (W.apexSquadShotT != null ? W.apexSquadShotT : -99);
      const baitFired = (W.t - leadShotT) >= Math.max(0, ax.salvoDelay - 2.4) && (W.t - leadShotT) <= ax.salvoDelay + 7.0;
      ax.emcon = !!(
        ord.emcon
        && !ax.counterPress
        && ax.role !== 'BAIT'
        && ax.role !== 'DRAGGER'
        && ax.role !== 'SOLO'
        && d > 4400
        && offAxis > 34 * D2R
        && !baitFired
        && !(e.def && W.t >= e.def.react)
      );
    }
  }
}

// 2-A) OMEGA 적 AWACS 실전 군 무전 감청 대사 선택기 (대규모 국면 전환 시에만 호출 · 타 무전 절대 비중복)
function pickOmegaInterceptLine(eventType, directive, isSolo) {
  if (eventType === 'FIRST_CONTACT') {
    return isSolo
      ? '적기 포착 확인. 에너지 우위를 확보한 뒤 선제 요격에 돌입하라.'
      : '적기 포착. 전 기, 지정된 방위로 산개해 포위망을 형성하라.';
  }
  if (eventType === 'BVR_TO_WVR_PRESS') {
    return isSolo
      ? '요격기, 원거리 견제를 중단하고 접근하라. 근접 기동전으로 마무리해.'
      : '전 기, 원거리 교전을 종료한다. 적에게 접근하여 기동전으로 진입하라.';
  }
  if (eventType === 'BOOM_AND_ZOOM_SHIFT') {
    return isSolo
      ? '선회전에 말려들지 마라. 고도를 선점하고 고속 강하 일격 후 즉시 이탈해.'
      : '전 기, 저속 선회전을 금지한다. 고도를 높여 일격 이탈 전술로 전환하라.';
  }
  if (eventType === 'DRAG_AND_BAG') {
    return '피추격기는 적을 아군 사선 쪽으로 유인하라. 측면 편대, 침묵 해제하고 즉시 역공 개시!';
  }
  if (eventType === 'SQUAD_ATTRITION') {
    return isSolo
      ? '편대가 너 하나뿐이다. 무리한 정면 승부를 피하고 에너지 우위를 유지하라.'
      : '아군기 손실 확인. 잔여 전 기, 진형을 재정비하고 교차 엄호 체제로 전환하라.';
  }
  if (eventType === 'ROLE_HANDOFF') {
    return isSolo
      ? '장거리 미사일 소진 확인. 거리를 좁혀 단거리 무장과 기총으로 승부를 봐라.'
      : '선도기 장거리 무장 소진 확인. 예비 기체가 정면 유인을 인계하고 선도기는 엄호로 전환하라.';
  }
  if (directive === 'NOTCH_PUNISH') {
    return isSolo
      ? '적이 노칭으로 회피 중이다. 측면 각도를 벌려 사정권 안쪽에서 재사격하라.'
      : '적이 레이더 회피 기동을 쓰고 있다. 편대를 좌우로 전개해 시차 사격으로 퇴로를 봉쇄하라.';
  }
  if (directive === 'HIGH_LOW_AMBUSH') {
    return isSolo
      ? '적이 저공으로 숨어들었다. 상공 우위를 유지하며 수직 강하로 압박하라.'
      : '적이 저공으로 숨어들었다. 상공을 장악하고 사각에서 급강하 매복을 전개하라.';
  }
  if (directive === 'ALL_OUT_PRESSURE') {
    return isSolo
      ? '적기 손상 확인. 거리를 좁혀 기동전으로 끝내라.'
      : '적기 약화 포착! 전 기, 거리를 좁혀 적 후미를 압박하라.';
  }
  if (directive === 'ENERGY_DRAIN') {
    return isSolo
      ? '적기와 정면 선회전을 피하고 수직 기동으로 에너지를 소모시켜라.'
      : '전 기, 수직 에너지전으로 전환하라. 적기의 속도를 고갈시켜라.';
  }
  return isSolo
    ? '사각 지대로 우회해 측면 기습 각을 확보하라.'
    : '전 기, 좌우 협공 진형으로 전환한다. 미끼가 시선을 끌고 측면이 사각을 찔러라.';
}

function emitOmegaInterceptRadio(W, cmd, eventType, directive, isSolo) {
  if (!W || !cmd || W.over || W.cutscene || W.isTraining || W.isMultiplayer) return false;
  // 절대 비중복 가드: 현재 무전이 재생 중이거나 대기열이 1건이라도 있으면 감청 대사는 즉시 생략
  if (W.radioCur || (W.radioQueue && W.radioQueue.length > 0)) return false;

  const cdSec = eventType === 'FIRST_CONTACT' ? 0 : (eventType === 'SQUAD_ATTRITION' ? 14.0 : 22.0);
  if ((W.t - (cmd.lastInterceptT != null ? cmd.lastInterceptT : -99)) < cdSec) return false;

  const text = pickOmegaInterceptLine(eventType, directive, isSolo);
  if (!text) return false;

  W.radioCur = {
    speaker: '감청 // 적 AWACS',
    role: '암호화 전술 채널 감청',
    col: '#ff5c8a',
    text,
    dur: 3.8,
    maxDur: 3.8,
    isOmegaIntercept: true,
  };
  cmd.lastInterceptT = W.t;
  cmd.lastAnnouncedDirective = directive;
  return true;
}

// 2-B) OMEGA 고빈도 로컬 전술 지휘관 엔진 (API 호출 0회 · 1.8초 주기 + 위기 0ms 인터럽트 · 상성/드래그앤백/역할교체/시차동기화)
function computeLocalOmegaDirective(W, squad, prof, ctxInfo) {
  const P = W.player;
  const pSpd = Math.max(V.len(P.vel), 40);
  const pAlt = P.pos[1];
  const pAgl = Math.max(0, pAlt - (typeof terrainH === 'function' ? terrainH(P.pos[0], P.pos[2]) : 0));
  const pEs = pAlt + (pSpd * pSpd) / (2 * G0);
  const pProfile = typeof getAirframeCombatProfile === 'function'
    ? getAirframeCombatProfile(P.ac)
    : { airframeClass: 'GEN4_FIGHTER', energyScore: 7.5, radiusScore: 7.0, hasBvr: true, cornerSpdMs: 210 };

  let nearD = 1e9;
  let avgEnemyEnergy = 0;
  let avgEnemyRadius = 0;
  let totalBvrMsl = 0;
  let tailThreatUnit = null;
  let dragTargetUnit = null;

  // 플레이어가 발사해 현재 적 편대를 추적 중인 미사일 스캔 (Drag & Bag 발동 판정용)
  const playerThreatSet = new Set();
  for (const m of (W.missiles || [])) {
    if (m.alive && !m.lost && m.owner === P && m.tgt && m.tgt.alive) {
      playerThreatSet.add(m.tgt.id);
    }
  }

  const unitMeta = squad.map((e) => {
    const relPE = V.sub(e.pos, P.pos);
    const d = V.len(relPE);
    if (d < nearD) nearD = d;
    const relEP = V.mul(relPE, -1);
    const offAxisDeg = V.angle(relPE, P.f) * R2D;
    const playerOnTail = d < 5400 && V.dot(V.norm(relEP), e.f) < -0.20 && offAxisDeg < 38;
    const spd = Math.max(V.len(e.vel), 50);
    const es = e.pos[1] + (spd * spd) / (2 * G0);
    const ep = typeof getAirframeCombatProfile === 'function'
      ? getAirframeCombatProfile(e.ace || e.code || '16')
      : { energyScore: 8.0, radiusScore: 7.5, hasStealth: false, hasBvr: true };
    avgEnemyEnergy += ep.energyScore;
    avgEnemyRadius += ep.radiusScore;
    const aim120 = (e.st && e.st.aim120) || 0;
    const aim7 = (e.st && e.st.aim7) || 0;
    const aim9 = (e.st && e.st.aim9) || 0;
    const bvrCount = aim120 + aim7;
    const winchesterBvr = bvrCount <= 0;
    const hpPct = clamp((e.hp / Math.max(1, e.hpMax || 150)) * 100, 0, 100);
    const damaged = hpPct < 35;
    const defending = !!(e.def && W.t >= e.def.react);
    const targetedByPlayerMsl = playerThreatSet.has(e.id);
    totalBvrMsl += bvrCount;

    if (playerOnTail && (!tailThreatUnit || d < tailThreatUnit.d)) {
      tailThreatUnit = { e, d };
    }
    if ((defending || targetedByPlayerMsl || playerOnTail) && d < 22000) {
      if (!dragTargetUnit || d < dragTargetUnit.d) dragTargetUnit = { e, d };
    }
    return {
      e,
      d,
      offAxisDeg,
      playerOnTail,
      defending,
      targetedByPlayerMsl,
      es,
      dEs: es - pEs,
      aim120,
      aim7,
      aim9,
      bvrCount,
      winchesterBvr,
      hpPct,
      damaged,
      ep,
    };
  });

  avgEnemyEnergy /= Math.max(1, unitMeta.length);
  avgEnemyRadius /= Math.max(1, unitMeta.length);

  const playerIsSlowTurn = pProfile.airframeClass === 'SUBSONIC_ATTACKER'
    || pProfile.airframeClass === 'GUNSHIP'
    || (pProfile.energyScore + 2.0 < avgEnemyEnergy && pProfile.radiusScore >= avgEnemyRadius - 1.2);
  const playerIsFastBvr = pProfile.airframeClass === 'INTERCEPTOR'
    || pProfile.airframeClass === 'STRIKE_BOMBER';
  const playerHpPct = clamp((P.hp / Math.max(1, (P.ac && P.ac.hp) || 100)) * 100, 0, 100);
  const playerCm = (P.st && P.st.cm) || 0;

  // 1) 상성 + 지형 + 플레이어 성향 + 교전 거리 기반 최상위 편대 지령 선정
  let directive = 'PINCER_TRAP';
  let radioCallout = '편대 좌우 협공 전개.';

  if (tailThreatUnit && squad.length >= 2) {
    directive = 'PINCER_TRAP';
    radioCallout = '아군 꼬리 피추격 확인, 엄호기 즉시 역포위 전환.';
  } else if (playerIsSlowTurn) {
    if (pAgl < 1600 || nearD < 8500) {
      directive = 'HIGH_LOW_AMBUSH';
      radioCallout = '고고도 퍼치 후 수직 붐앤줌 유지.';
    } else {
      directive = 'ENERGY_DRAIN';
      radioCallout = '에너지 우위 유지하며 원거리 교차 압박.';
    }
  } else if ((prof.notchSkill > 0.52 || playerIsFastBvr) && nearD > 8500 && totalBvrMsl > 0) {
    directive = 'NOTCH_PUNISH';
    radioCallout = '좌우 브래킷 시차 사격으로 노칭 퇴로 봉쇄.';
  } else if (prof.deckHabit > 0.52 || pAgl < 950) {
    directive = 'HIGH_LOW_AMBUSH';
    radioCallout = '상공 퍼치 선점 후 하향 급강하 매복.';
  } else if ((prof.circlePref < -0.18 && nearD < 7500) || (avgEnemyEnergy > pProfile.energyScore + 1.1 && nearD < 9000)) {
    directive = 'ENERGY_DRAIN';
    radioCallout = '고속 수직 에너지전으로 표적 속도 고갈.';
  } else if (squad.length === 1) {
    if (playerHpPct < 45 || playerCm <= 4 || totalBvrMsl === 0) {
      directive = 'ALL_OUT_PRESSURE';
      radioCallout = '근접 기동전으로 즉시 마무리 돌입.';
    } else if (avgEnemyEnergy > pProfile.energyScore + 0.6) {
      directive = 'ENERGY_DRAIN';
      radioCallout = '단독 요격기 에너지 우위 확보 및 압박.';
    } else {
      directive = 'ALL_OUT_PRESSURE';
      radioCallout = '단독 에이스 근접 기동전 압박.';
    }
  } else if (playerHpPct < 40 || playerCm <= 5 || totalBvrMsl === 0) {
    directive = 'ALL_OUT_PRESSURE';
    radioCallout = '전 편대 근접 포위 화력 집중.';
  } else if (prof.tunnelVision > 0.45) {
    directive = 'PINCER_TRAP';
    radioCallout = '미끼 점등 후 측면 침묵 사각 매복.';
  }

  // 2) 플레이어 선회 편향 반대편을 주 매복 사각으로 선정
  const primarySide = prof.turnBias >= 0.14 ? -1 : (prof.turnBias <= -0.14 ? 1 : ((Math.floor(W.t / 18) % 2 === 0) ? 1 : -1));

  // 3) 드래그 앤 백(Drag & Bag) 발동 여부 판별 (2기 이상 + 1기 방어/피추격 + 여유 기체 1기 이상 역공 가능)
  const counterPressIds = new Set();
  let dragBagActive = false;
  let draggerId = null;

  const assigned = new Map();
  let baitId = null;

  if (squad.length === 1) {
    assigned.set(unitMeta[0].e.id, 'SOLO');
    baitId = unitMeta[0].e.id;
  } else {
    // 3-a) Drag & Bag 체크: 피추격·미사일 방어 중인 아군이 있고, 방어 중이 아닌 여유 편대원이 26km 이내에 있으면 즉시 연계!
    if (dragTargetUnit) {
      const counters = unitMeta
        .filter((um) => um.e.id !== dragTargetUnit.e.id && !um.defending && um.d < 26000)
        .sort((a, b) => {
          const sa = -a.d * 0.001 + (a.bvrCount * 1.5) + (a.aim9 * 0.9) + (a.hpPct * 0.02);
          const sb = -b.d * 0.001 + (b.bvrCount * 1.5) + (b.aim9 * 0.9) + (b.hpPct * 0.02);
          return sb - sa;
        });
      if (counters.length > 0) {
        dragBagActive = true;
        draggerId = dragTargetUnit.e.id;
        assigned.set(draggerId, 'DRAGGER');
        const maxPress = Math.min(2, counters.length);
        for (let i = 0; i < maxPress; i++) {
          counterPressIds.add(counters[i].e.id);
        }
      }
    }

    // 3-b) 꼬리 잡힌 아군이 있으면 가장 가깝고 여유로운 다른 기체 1기를 즉시 COVER 지정
    if (tailThreatUnit) {
      let bestCover = null;
      let bestScore = -1e9;
      for (const um of unitMeta) {
        if (um.e.id === tailThreatUnit.e.id || assigned.has(um.e.id)) continue;
        const sc = -um.d * 0.001 + (um.defending ? -6 : 3) + (um.aim9 * 1.3) + (um.winchesterBvr ? 2.5 : 0) + (um.hpPct * 0.03);
        if (sc > bestScore) { bestScore = sc; bestCover = um; }
      }
      if (bestCover) {
        assigned.set(bestCover.e.id, 'COVER');
      }
    }

    // 3-c) BAIT 선정 (무장 잔탄·손상도 기반 동적 역할 자동 교체):
    // 건강(hp >= 35%) + BVR 미사일 보유 + 비방어 기체를 최우선 BAIT로 승격하고, Winchester/중파 기체는 자동 하향 교체!
    let bestBait = null;
    let bestBaitScore = -1e9;
    for (const um of unitMeta) {
      if (assigned.has(um.e.id)) continue;
      const sc = (180 - um.offAxisDeg) * 0.05
        + um.aim120 * 1.8 + um.aim7 * 1.2
        + (um.winchesterBvr ? -14.0 : 8.0)
        + (um.damaged ? -8.5 : 4.0)
        + (um.defending ? -6.0 : 3.0)
        + (um.dEs / 1200)
        - (um.ep.hasStealth ? 2.2 : 0);
      if (sc > bestBaitScore) { bestBaitScore = sc; bestBait = um; }
    }
    if (bestBait) {
      assigned.set(bestBait.e.id, 'BAIT');
      baitId = bestBait.e.id;
    }

    // 3-d) 나머지 기체는 측면 사각 침투(FLANKER)와 양면 포위 브래킷(BRACKET)으로 균형 분배
    const remaining = unitMeta.filter((um) => !assigned.has(um.e.id));
    remaining.sort((a, b) => (b.offAxisDeg + (b.ep.hasStealth ? 25 : 0)) - (a.offAxisDeg + (a.ep.hasStealth ? 25 : 0)));
    remaining.forEach((um, idx) => {
      let role;
      if (um.winchesterBvr && um.d < 10000) {
        role = 'COVER'; // BVR 소진 근접기는 근접 엄호/추격으로 전환
      } else if (directive === 'NOTCH_PUNISH' || directive === 'PINCER_TRAP') {
        role = (idx % 2 === 0) ? 'BRACKET' : 'FLANKER';
      } else {
        role = (idx % 2 === 0) ? 'FLANKER' : 'BRACKET';
      }
      assigned.set(um.e.id, role);
    });
  }

  let flankCounter = 0;
  const unitOrders = unitMeta.map((um) => {
    const role = assigned.get(um.e.id) || 'FLANKER';
    const isCounterPress = counterPressIds.has(um.e.id);
    const flankSide = (role === 'BAIT' || role === 'DRAGGER')
      ? -primarySide
      : (role === 'COVER' ? primarySide : ((flankCounter++ % 2 === 0) ? primarySide : -primarySide));

    // 기체 상성 기반 개별 교리 (상황별 절충 붐앤줌 vs 표준 기동전)
    const hasEnergyAdv = (um.ep.energyScore >= pProfile.energyScore + 1.8 && pProfile.radiusScore >= um.ep.radiusScore - 0.8);
    const useBnZ = (playerIsSlowTurn || hasEnergyAdv) && !(um.winchesterBvr && um.aim9 <= 0 && nearD < 4500);
    const doctrine = useBnZ ? 'BOOM_AND_ZOOM' : 'STANDARD';

    const wantEmcon = !isCounterPress
      && (role === 'FLANKER' || role === 'BRACKET')
      && squad.length >= 2
      && (prof.tunnelVision > 0.36 || um.ep.hasStealth || directive === 'PINCER_TRAP' || directive === 'HIGH_LOW_AMBUSH');

    let salvoDelaySec = 0;
    if (isCounterPress || role === 'BAIT' || role === 'SOLO' || role === 'DRAGGER') {
      salvoDelaySec = 0;
    } else if (role === 'COVER') {
      salvoDelaySec = 1.1;
    } else if (role === 'FLANKER') {
      salvoDelaySec = directive === 'NOTCH_PUNISH' ? 2.7 : 2.3;
    } else if (role === 'BRACKET') {
      salvoDelaySec = directive === 'NOTCH_PUNISH' ? 3.5 : 2.9;
    }

    let preferredRangeKm = 12.5;
    if (um.winchesterBvr) preferredRangeKm = useBnZ ? 5.5 : 3.2;
    else if (useBnZ) preferredRangeKm = (role === 'BAIT' || role === 'SOLO') ? 13.5 : 11.5;
    else if (directive === 'NOTCH_PUNISH') preferredRangeKm = 16.5;
    else if (directive === 'HIGH_LOW_AMBUSH') preferredRangeKm = 12.0;
    else if (directive === 'ENERGY_DRAIN') preferredRangeKm = 11.0;
    else if (directive === 'ALL_OUT_PRESSURE') preferredRangeKm = 6.5;

    return {
      id: um.e.id,
      role,
      doctrine,
      flankSide,
      emcon: wantEmcon,
      counterPress: isCounterPress,
      winchesterBvr: um.winchesterBvr,
      salvoDelaySec: Number(clamp(salvoDelaySec, 0, 4.5).toFixed(2)),
      preferredRangeKm: Number(clamp(preferredRangeKm, 2, 24).toFixed(1)),
    };
  });

  // 4) 시차 사격(salvoCycle) 선제 사격자 상태 산출
  const leadMeta = unitMeta.find((um) => um.e.id === baitId) || unitMeta.find((um) => !um.winchesterBvr && !um.defending);
  const leadReady = !!(leadMeta && !leadMeta.winchesterBvr && !leadMeta.defending && leadMeta.d < 32000 && leadMeta.d > 2600);

  return {
    squadDirective: directive,
    radioCallout,
    unitOrders,
    hasTailThreat: !!tailThreatUnit,
    dragBagActive,
    baitId,
    leadId: leadMeta ? leadMeta.e.id : null,
    leadReady,
    playerIsSlowTurn,
    totalBvrMsl,
    nearD,
  };
}

function applyOmegaCommandResult(W, cmd, data) {
  if (!W || !cmd || !data) return;
  cmd.status = 'LOCAL_TAC';
  cmd.fallbackReason = '';
  cmd.directive = data.squadDirective || 'PINCER_TRAP';
  cmd.radioCallout = data.radioCallout || '';
  cmd.lastUpdateT = W.t;
  const map = {};
  for (const ord of (data.unitOrders || [])) {
    map[ord.id] = Object.assign({}, ord, { expiresAt: W.t + 5.0 });
  }
  cmd.ordersById = map;

  // 시차 사격(W.omegaSalvo) 동기화 상태 갱신
  if (!W.omegaSalvo) {
    W.omegaSalvo = { leadId: null, leadReady: false, leadShotT: -99, cycleStartT: W.t };
  }
  if (W.omegaSalvo.leadId !== data.leadId || !data.leadReady) {
    W.omegaSalvo.cycleStartT = W.t;
  }
  W.omegaSalvo.leadId = data.leadId;
  W.omegaSalvo.leadReady = !!data.leadReady;
}

function stepOmegaAiCommander(W, _dt) {
  if (!DIFF.omegaAi || !W || !W.player || !W.player.alive || W.isTraining || W.over) return;
  if (!W.omegaCmd) {
    W.omegaCmd = {
      status: 'IDLE',
      fallbackReason: '',
      directive: 'PINCER_TRAP',
      radioCallout: '',
      lastReqT: -99,
      lastUpdateT: -99,
      lastInterceptT: -99,
      lastAnnouncedDirective: '',
      lastCount: 0,
      lastBand: '',
      lastTailAlert: false,
      lastDragBag: false,
      lastBaitId: null,
      lastTotalBvr: -1,
      lastIncoming: 0,
      inFlight: false,
      failStreak: 0,
      ordersById: {},
      reqSeq: 0,
    };
  }
  const cmd = W.omegaCmd;
  const P = W.player;
  const squad = [];
  let minD = 1e9;
  let anyTail = false;
  let anyDef = false;
  for (const e of (W.escorts || [])) {
    if (isApexEligibleEscort(e)) {
      ensureApexState(e);
      squad.push(e);
      const relPE = V.sub(e.pos, P.pos);
      const d = V.len(relPE);
      if (d < minD) minD = d;
      const offAxisDeg = V.angle(relPE, P.f) * R2D;
      if (d < 5400 && V.dot(V.norm(V.mul(relPE, -1)), e.f) < -0.20 && offAxisDeg < 38) {
        anyTail = true;
      }
      if (e.def && W.t >= e.def.react) anyDef = true;
    }
  }
  if (!squad.length || minD > 60000) return;

  let incomingCount = 0;
  for (const m of (W.missiles || [])) {
    if (m.alive && m.tgt === P) incomingCount++;
  }
  const distBand = minD < 7500 ? 'WVR' : (minD < 21000 ? 'MID' : 'BVR');
  const elapsed = W.t - cmd.lastReqT;

  // 1.8초 고빈도 주기 + 핵심 전술 변화(편대 수 변동, 꼬리 피추격, 방어/드래그앤백, BVR↔WVR 전환, 미사일 발사) 시 0ms 즉시 인터럽트
  const wasIdle = cmd.status === 'IDLE';
  const prevCount = cmd.lastCount;
  const prevBand = cmd.lastBand;
  const prevDragBag = cmd.lastDragBag;
  const prevBaitId = cmd.lastBaitId;
  const prevTotalBvr = cmd.lastTotalBvr;
  const prevDir = cmd.directive;

  const criticalInterrupt = (
    wasIdle
    || squad.length !== prevCount
    || (anyTail && !cmd.lastTailAlert)
    || (anyDef && !prevDragBag && squad.length >= 2)
    || distBand !== prevBand
    || (incomingCount !== cmd.lastIncoming && elapsed >= 0.6)
  );
  if (elapsed < 1.8 && !criticalInterrupt) return;

  cmd.lastReqT = W.t;
  cmd.lastCount = squad.length;
  cmd.lastBand = distBand;
  cmd.lastTailAlert = anyTail;
  cmd.lastIncoming = incomingCount;

  const prof = typeof getEffectiveAiProfile === 'function' ? getEffectiveAiProfile(W) : {
    sorties: 0, turnBias: 0, aggression: 0.5, circlePref: 0, deckHabit: 0.3, flareEarly: 0.4, notchSkill: 0.35, tunnelVision: 0.35,
  };

  const localData = computeLocalOmegaDirective(W, squad, prof, { distBand, incomingCount });
  applyOmegaCommandResult(W, cmd, localData);

  // 대규모 전술 국면 전환 감지 → 실제 군 무전 감청 대사 출력 (다른 대사와 절대 겹치지 않게 자동 필터링)
  const isSolo = squad.length === 1;
  let interceptEvent = null;
  if (wasIdle && minD < 48000) {
    interceptEvent = 'FIRST_CONTACT';
  } else if (prevCount > squad.length && squad.length >= 1) {
    interceptEvent = 'SQUAD_ATTRITION';
  } else if (localData.dragBagActive && !prevDragBag && squad.length >= 2) {
    interceptEvent = 'DRAG_AND_BAG';
  } else if (prevBand && prevBand !== 'WVR' && distBand === 'WVR' && !localData.playerIsSlowTurn) {
    interceptEvent = 'BVR_TO_WVR_PRESS';
  } else if (
    (squad.length >= 2 && prevBaitId != null && localData.baitId != null && prevBaitId !== localData.baitId
      && prevCount === squad.length && squad.some((u) => u.id === prevBaitId))
    || (isSolo && prevTotalBvr > 0 && localData.totalBvrMsl === 0)
  ) {
    interceptEvent = 'ROLE_HANDOFF';
  } else if (localData.playerIsSlowTurn && (localData.squadDirective === 'HIGH_LOW_AMBUSH' || localData.squadDirective === 'ENERGY_DRAIN') && cmd.lastAnnouncedDirective !== localData.squadDirective) {
    interceptEvent = 'BOOM_AND_ZOOM_SHIFT';
  } else if (localData.squadDirective !== prevDir && localData.squadDirective !== cmd.lastAnnouncedDirective) {
    interceptEvent = 'MAJOR_DIRECTIVE_SHIFT';
  }

  cmd.lastDragBag = !!localData.dragBagActive;
  cmd.lastBaitId = localData.baitId;
  cmd.lastTotalBvr = localData.totalBvrMsl;

  if (interceptEvent) {
    emitOmegaInterceptRadio(W, cmd, interceptEvent, localData.squadDirective, isSolo);
  }
}

// 3) 개별 파일럿 APEX 전술 의사결정 (공정 물리 — 기체 스펙 치트 0%)
function apexTacticalDecision(W, e, tgt, rel, d, dt) {
  const ax = ensureApexState(e);
  const prof = typeof getEffectiveAiProfile === 'function' ? getEffectiveAiProfile(W) : {
    turnBias: 0, aggression: 0.5, circlePref: 0, deckHabit: 0.3, flareEarly: 0.4, notchSkill: 0.35, tunnelVision: 0.35
  };
  const myKey = e.isUav45 ? 'f16' : (e.ace || e.code || '16');
  const plKey = (tgt.ac && tgt.ac.key) || tgt.ace || tgt.code || 'f16';
  const myP = BFM_PROFILE[myKey] || BFM_PROFILE['16'];
  const plP = BFM_PROFILE[plKey] || BFM_PROFILE.f16;

  const curSpd = Math.max(V.len(e.vel), 50);
  const tgtSpd = Math.max(V.len(tgt.vel), 50);
  const eEs = e.pos[1] + (curSpd * curSpd) / (2 * G0);
  const tEs = tgt.pos[1] + (tgtSpd * tgtSpd) / (2 * G0);
  const dEs = eEs - tEs;
  const toTgt = V.norm(rel);
  const losH = V.norm([rel[0], 0, rel[2]]) || [0, 0, 1];
  const sidePerp = [losH[2], 0, -losH[0]];
  const pFwdH = V.norm([tgt.f[0], 0, tgt.f[2]]) || [0, 0, 1];
  const pRightH = [pFwdH[2], 0, -pFwdH[0]];

  const playerOnMyTail = V.dot(toTgt, e.f) < -0.20 && V.dot(tgt.f, V.mul(toTgt, -1)) > 0.35;
  const behindPlayer = V.dot(toTgt, tgt.f) > 0.35 && V.dot(toTgt, e.f) > 0.58;
  const closingRate = -rangeRate(e.pos, e.vel, tgt.pos, tgt.vel);
  const curAgl = e.pos[1] - terrainH(e.pos[0], e.pos[2]);
  const angToTgt = V.angle(rel, e.f);
  const headOn = V.dot(V.norm([e.f[0], 0, e.f[2]]) || losH, pFwdH) < -0.20;
  const hasBvrMsl = (((e.st && e.st.aim120) || 0) + ((e.st && e.st.aim7) || 0)) > 0;
  const prefRangeM = clamp((ax.omegaRangeKm || 13) * 1000, 2500, 22000);

  // 공정 기체 G 한계 (X-40 원작 ENSI 보스기만 기존 ENSI G-limit 유지, 일반기·비초기동 에이스는 치트 0%)
  const fairNmax = e.isX40
    ? Math.max(MISSION55.minG, (e.gLimit || 60) * 0.62)
    : (e.gMax || (e.code === '16' ? 8.5 : 7.5));

  // 자신이 발사한 AIM-120이 아직 자체 레이더(Pitbull) 이전 유도 중인지 확인 -> F-Pole 크랭크 판단
  let ownFox3Guiding = false;
  for (const m of (W.missiles || [])) {
    if (m.alive && m.owner === e && m.type === 'aim120' && !m.pit) { ownFox3Guiding = true; break; }
  }

  ax.decisionT = Math.max(0, (ax.decisionT || 0) - dt);
  ax.feintCd = Math.max(0, (ax.feintCd || 0) - dt);
  ax.pumpCd = Math.max(0, (ax.pumpCd || 0) - dt);
  ax.extendCd = Math.max(0, (ax.extendCd || 0) - dt);
  ax.zoomCd = Math.max(0, (ax.zoomCd || 0) - dt);
  if (ax.feintT > 0) ax.feintT = Math.max(0, ax.feintT - dt);
  if (ax.pumpT > 0) ax.pumpT = Math.max(0, ax.pumpT - dt);
  if (ax.extendT > 0) ax.extendT = Math.max(0, ax.extendT - dt);
  if (ax.zoomT > 0) ax.zoomT = Math.max(0, ax.zoomT - dt);

  // 이탈 타이머 거리 상한 조기 종료 (무한 도주 차단)
  if (ax.pumpT > 0 && (d > 14200 || !hasBvrMsl || (e.recommitT || 0) > 0)) ax.pumpT = 0;
  if (ax.extendT > 0 && (d > 6800 || curSpd > (myP.cornerSpd || 210) + 15 || (e.recommitT || 0) > 0)) ax.extendT = 0;
  if (ax.zoomT > 0 && (d > Math.min(prefRangeM * 0.72, 9200) || e.pos[1] > tgt.pos[1] + 2400 || (e.recommitT || 0) > 0)) ax.zoomT = 0;

  // 상황별 절충 붐앤줌 킬각(Clean Kill Window) 판정
  const tgtHpPct = clamp((tgt.hp / Math.max(1, (tgt.ac && tgt.ac.hp) || 100)) * 100, 0, 100);
  const tgtStalled = !!(tgt.stall || tgtSpd < ((plP.cornerSpd || 150) * 0.72));
  const isCleanKillWindow = (
    (behindPlayer && d < 2500)
    || ((tgtHpPct < 35 || tgtStalled) && d < 2800 && !headOn)
    || (angToTgt < 16 * D2R && d < 1850 && !headOn && curSpd > (myP.cornerSpd || 210) * 0.85)
  );
  const forceRecommit = (e.recommitT || 0) > 0;
  const hasAliveBuddy = (W.escorts || []).some((o) => o !== e && o.alive && !o.retreating && !o.isUav && V.dist(o.pos, e.pos) < 22000);
  const coldOk = (e.coldStreakT || 0) < 2.8;

  // 전술 상태 재평가 (히스테리시스 0.3초, 긴급 상황 즉시 전환)
  const urgentChange = forceRecommit
    || ax.counterPress
    || (playerOnMyTail && d < 1900 && ax.tactic !== 'BFM_SCISSORS' && ax.tactic !== 'DRAG_EVADE')
    || (ownFox3Guiding && d > 9000 && ax.tactic !== 'BVR_CRANK');

  if (ax.decisionT <= 0 || urgentChange) {
    ax.decisionT = 0.30;
    if (forceRecommit) {
      ax.tactic = 'FORCE_RECOMMIT';
    } else if (ax.counterPress && d < 26000) {
      ax.tactic = 'COUNTER_PRESS';
    } else if (hasAliveBuddy && coldOk && ax.role === 'DRAGGER' && d < 9500) {
      ax.tactic = 'DRAG_EVADE';
    } else if (d >= 7200) {
      if (ownFox3Guiding && d > 8200) {
        ax.tactic = 'BVR_CRANK';
        ax.crankSide = prof.turnBias >= 0.15 ? -1 : (prof.turnBias <= -0.15 ? 1 : ax.flankSide);
      } else if (coldOk && (ax.pumpT > 0 || (hasBvrMsl && ax.pumpCd <= 0 && d < 13500 && dEs < -1700 && closingRate > 120 && ax.role !== 'COVER'))) {
        ax.tactic = 'BVR_PUMP';
        if (ax.pumpT <= 0) { ax.pumpT = 3.8; ax.pumpCd = 16.0; }
      } else if (ax.role === 'BRACKET') {
        ax.tactic = 'BVR_BRACKET';
      } else if (ax.role === 'FLANKER') {
        ax.tactic = 'BLIND_AMBUSH';
      } else if (DIFF.omegaAi && hasBvrMsl && d < prefRangeM * 0.72 && ax.doctrine === 'BOOM_AND_ZOOM') {
        ax.tactic = 'BVR_CRANK';
        ax.crankSide = ax.flankSide || 1;
      } else {
        ax.tactic = 'BVR_CLIMB';
      }
    } else {
      // WVR / BFM
      if (playerOnMyTail && d < 1850 && curAgl > 420) {
        ax.tactic = 'BFM_SCISSORS';
      } else if (coldOk && ax.doctrine === 'BOOM_AND_ZOOM' && !isCleanKillWindow && (ax.zoomT > 0 || (ax.zoomCd <= 0 && (d < 2600 || (d < Math.min(prefRangeM * 0.58, 5600) && curSpd < (myP.cornerSpd || 215) * 0.96))))) {
        // 상황별 절충 붐앤줌: 킬각이 아니면 저속 선회전에 말려들기 전 고고도로 고속 이탈(Zoom)
        ax.tactic = 'BFM_BOOM_ZOOM_OUT';
        if (ax.zoomT <= 0) { ax.zoomT = 4.4; ax.zoomCd = 11.5; }
      } else if (ax.doctrine === 'BOOM_AND_ZOOM' && !isCleanKillWindow && d >= 2400) {
        // 붐앤줌 강하 일격(Boom Slash)
        ax.tactic = 'BFM_BOOM_ZOOM_IN';
      } else if (ax.feintT > 0) {
        ax.tactic = 'FEINT_BREAK';
      } else if (ax.feintCd <= 0 && d > 2100 && d < 5400 && V.angle(V.mul(rel, -1), tgt.f) < 24 * D2R && curSpd > 190) {
        ax.tactic = 'FEINT_BREAK';
        ax.feintT = 1.05;
        ax.feintCd = 11.5 + rnd() * 5.0;
        ax.feintDir = prof.turnBias >= 0 ? -1 : 1;
      } else if (behindPlayer && d < 1650 && closingRate > 32 && curAgl > 450) {
        ax.tactic = 'BFM_YOYO';
      } else if (ax.role === 'COVER' && d > 1300) {
        ax.tactic = 'BFM_COVER';
      } else if (ax.role === 'BRACKET' && d > 2800) {
        ax.tactic = 'BVR_BRACKET';
      } else if (ax.role === 'FLANKER' && d > 2600 && V.angle(V.sub(e.pos, tgt.pos), tgt.f) > 40 * D2R) {
        ax.tactic = 'BLIND_AMBUSH';
      } else if (ax.role === 'BAIT' && prof.tunnelVision > 0.45 && d > 1400 && d < 5000) {
        ax.tactic = 'BFM_BAIT';
      } else if (coldOk && (ax.extendT > 0 || (ax.extendCd <= 0 && curSpd < Math.max(145, (myP.cornerSpd || 210) - 55) && d > 1550 && d < 6200 && !behindPlayer && curAgl > 550))) {
        ax.tactic = 'BFM_EXTEND';
        if (ax.extendT <= 0) { ax.extendT = 4.2; ax.extendCd = 11.5; }
      } else {
        const oDir = (DIFF.omegaAi && W.omegaCmd) ? W.omegaCmd.directive : null;
        const sRate = (myP.rateScore - plP.rateScore) * 1.25 + myP.rateScore * 0.35
          + (prof.circlePref < -0.20 ? 3.2 : 0)
          + (Math.abs(curSpd - (myP.cornerSpd || 215)) < 38 ? 1.8 : 0)
          + (oDir === 'ENERGY_DRAIN' ? 2.0 : 0);
        const sRad  = (myP.radiusScore - plP.radiusScore) * 1.25 + myP.radiusScore * 0.35
          + (prof.circlePref > 0.20 ? 2.6 : 0)
          + (d < 2100 ? 1.8 : 0)
          + (oDir === 'ALL_OUT_PRESSURE' ? 1.8 : 0);
        const sVert = (myP.energyScore - plP.energyScore) * 1.25 + myP.energyScore * 0.35
          + (dEs > 650 ? 2.8 : (dEs < -650 ? -2.2 : 0))
          + (prof.deckHabit > 0.55 && curAgl > 900 ? 1.6 : 0)
          + ((oDir === 'HIGH_LOW_AMBUSH' || oDir === 'ENERGY_DRAIN') && curAgl > 850 ? 2.2 : 0);
        if (sVert >= sRate && sVert >= sRad) ax.tactic = 'BFM_VERTICAL';
        else if (sRad >= sRate && sRad >= sVert) ax.tactic = 'BFM_RADIUS';
        else ax.tactic = 'BFM_RATE';
      }
    }
  }

  let dd = toTgt;
  let spd = myP.cornerSpd || 225;
  let nmax = fairNmax;

  if (ax.tactic === 'FORCE_RECOMMIT') {
    // 강제 재돌입(Anti-Kite Leash): 모든 도주 기동을 중단하고 고에너지 선회로 교전에 복귀
    const leadPt = V.madd(tgt.pos, tgt.vel, Math.min(d / 850, 1.8));
    leadPt[1] = clamp(Math.max(tgt.pos[1] + 450, terrainH(leadPt[0], leadPt[2]) + 850), 1200, 8200);
    dd = V.norm(V.sub(leadPt, e.pos));
    spd = 350;
    nmax = fairNmax;
  } else if (ax.tactic === 'COUNTER_PRESS') {
    // 드래그 앤 백 측면 역공: EMCON 해제 후 최단 리드로 플레이어 측면·후미를 직격해 락온 붕괴 유도
    const leadPt = V.madd(tgt.pos, tgt.vel, Math.min(d / 820, 1.6));
    leadPt[1] = clamp(tgt.pos[1] + 550, terrainH(leadPt[0], leadPt[2]) + 750, 8600);
    dd = V.norm(V.sub(leadPt, e.pos));
    spd = 355;
    nmax = fairNmax;
  } else if (ax.tactic === 'DRAG_EVADE') {
    // 드래그 앤 백 미끼 유인: 측면 아군 사선 방향으로 80° 빔-드래그 기동 (단순 후방 도주 대신 교차 사선 유도)
    const dragH = rotV(losH, [0, 1, 0], -(ax.flankSide || 1) * 82 * D2R);
    dd = V.norm([dragH[0], curAgl > 1100 ? -0.10 : 0.14, dragH[2]]);
    spd = 325;
    nmax = Math.min(fairNmax, 7.2);
  } else if (ax.tactic === 'BVR_BRACKET') {
    // BRACKET 전용 양면 협공 기동: BAIT 반대편 ±50° 광폭 우회로 플레이어 노칭 퇴로를 정면 봉쇄
    const side = ax.flankSide || 1;
    const bracketAng = (d > 14000 ? 48 : 54) * D2R;
    const brkH = rotV(losH, [0, 1, 0], side * bracketAng);
    const altGoal = clamp(Math.max(tgt.pos[1] + 1250, 5600), 2200, 8600);
    dd = V.norm([brkH[0], clamp((altGoal - e.pos[1]) / 3200, -0.20, 0.26), brkH[2]]);
    spd = 355;
    nmax = Math.min(fairNmax, 6.8);
  } else if (ax.tactic === 'BFM_BOOM_ZOOM_OUT') {
    // 상황별 절충 붐앤줌 — 고속 수직 이탈(Zoom-Extend): 수평 도주 대신 사선 상향(+42°)으로 고도 퍼치 회복
    const zoomH = rotV(losH, [0, 1, 0], (ax.flankSide || 1) * 62 * D2R);
    const climbComp = e.pos[1] < 8000 ? 0.44 : 0.08;
    dd = V.norm([zoomH[0], climbComp, zoomH[2]]);
    spd = 355;
    nmax = Math.min(fairNmax, 5.2);
  } else if (ax.tactic === 'BFM_BOOM_ZOOM_IN') {
    // 상황별 절충 붐앤줌 — 고고도 일격 강하(Boom Slash): 상공 퍼치 선점 후 고속 강하 사격
    const needPerch = e.pos[1] < tgt.pos[1] + 950 && d > 3600;
    const leadPt = V.madd(tgt.pos, tgt.vel, Math.min(d / 850, 1.3));
    if (needPerch) {
      const perchPt = V.madd(leadPt, sidePerp, (ax.flankSide || 1) * clamp(d * 0.22, 700, 2200));
      perchPt[1] = clamp(tgt.pos[1] + 1650, terrainH(perchPt[0], perchPt[2]) + 1200, 8600);
      dd = V.norm(V.sub(perchPt, e.pos));
      spd = 345;
    } else {
      dd = V.norm(V.sub(leadPt, e.pos));
      spd = 350;
    }
    nmax = Math.min(fairNmax, 7.6);
  } else if (ax.tactic === 'BVR_CRANK') {
    // 48° F-Pole 크랭크: 레이더 짐벌(60°) 안쪽에 표적을 유지하며 접근 속도를 급감시켜 적 미사일 사거리 최소화
    const crankH = rotV(losH, [0, 1, 0], (ax.crankSide || 1) * 48 * D2R);
    const altGoal = clamp(Math.max(tgt.pos[1] + 900, 5200), 2200, 8600);
    dd = V.norm([crankH[0], clamp((altGoal - e.pos[1]) / 3600, -0.18, 0.24), crankH[2]]);
    spd = 340;
    nmax = Math.min(fairNmax, 6.2);
  } else if (ax.tactic === 'BVR_PUMP') {
    // 스케이트-펌프(Cold 이탈): 3.8초 시간 캡 + 16초 쿨다운
    const pumpH = rotV(losH, [0, 1, 0], (ax.crankSide || 1) * 132 * D2R);
    dd = V.norm([pumpH[0], curAgl > 1800 ? -0.14 : 0.14, pumpH[2]]);
    spd = 355;
    nmax = Math.min(fairNmax, 7.0);
  } else if (ax.tactic === 'BLIND_AMBUSH') {
    // 사각지대 측면 우회 + 고고도(또는 저공) 매복 퍼치 점령
    const side = ax.flankSide || 1;
    const latDist = clamp(d * 0.42, 1600, 6200);
    const perchAlt = prof.deckHabit > 0.60
      ? clamp(tgt.pos[1] + 1850, terrainH(tgt.pos[0], tgt.pos[2]) + 1500, 8600)
      : clamp(tgt.pos[1] + 1350, terrainH(tgt.pos[0], tgt.pos[2]) + 1100, 8600);
    const ambushPt = [
      tgt.pos[0] + pRightH[0] * side * latDist - pFwdH[0] * clamp(d * 0.16, 400, 2000),
      perchAlt,
      tgt.pos[2] + pRightH[2] * side * latDist - pFwdH[2] * clamp(d * 0.16, 400, 2000),
    ];
    dd = d < 3600 ? V.norm(V.sub(V.madd(tgt.pos, tgt.vel, Math.min(d / 850, 1.0)), e.pos)) : V.norm(V.sub(ambushPt, e.pos));
    spd = d > 6000 ? 350 : 315;
  } else if (ax.tactic === 'BVR_CLIMB') {
    // 고에너지 BVR 퍼치 상승 + 미세 각도 오프셋으로 정면 1차원 돌진 방지
    const leadPt = V.madd(tgt.pos, tgt.vel, Math.min(d / 900, 2.2));
    const offsetSide = prof.turnBias >= 0 ? -1 : 1;
    const aimPt = V.madd(leadPt, sidePerp, offsetSide * clamp(d * 0.18, 900, 3800));
    aimPt[1] = clamp(Math.max(tgt.pos[1] + 1400, 6000), 2500, 8800);
    dd = V.norm(V.sub(aimPt, e.pos));
    spd = 355;
    nmax = Math.min(fairNmax, 6.0);
  } else if (ax.tactic === 'BFM_SCISSORS') {
    ax.scissorsPhase = (ax.scissorsPhase || 0) + dt * 2.1;
    const sSign = Math.sin(ax.scissorsPhase) >= 0 ? 1 : -1;
    const scisH = rotV(losH, [0, 1, 0], sSign * 82 * D2R);
    const scisV = Math.cos(ax.scissorsPhase) * 0.34;
    dd = V.norm([scisH[0], clamp(scisV, -0.28, 0.38), scisH[2]]);
    spd = clamp(tgtSpd - 32, 158, 215);
    e._apexCutAb = (curSpd > 205);
    nmax = fairNmax;
  } else if (ax.tactic === 'FEINT_BREAK') {
    const fakeH = rotV(losH, [0, 1, 0], (ax.feintDir || 1) * 74 * D2R);
    dd = V.norm([fakeH[0], curAgl > 900 ? 0.18 : 0.28, fakeH[2]]);
    spd = myP.cornerSpd || 220;
    nmax = fairNmax;
  } else if (ax.tactic === 'BFM_YOYO') {
    const yoyoPt = [
      tgt.pos[0] - tgt.f[0] * 180 + tgt.vel[0] * 0.75,
      tgt.pos[1] + clamp(420 + closingRate * 4.5, 320, 880),
      tgt.pos[2] - tgt.f[2] * 180 + tgt.vel[2] * 0.75,
    ];
    dd = V.norm(V.sub(yoyoPt, e.pos));
    spd = clamp(tgtSpd + 10, 185, 290);
  } else if (ax.tactic === 'BFM_COVER') {
    const leadPt = V.madd(tgt.pos, tgt.vel, Math.min(d / 800, 1.3));
    dd = V.norm(V.sub(leadPt, e.pos));
    spd = 325;
  } else if (ax.tactic === 'BFM_BAIT') {
    const curH = V.norm([e.f[0], 0, e.f[2]]) || losH;
    const baitH = rotV(curH, [0, 1, 0], -(ax.flankSide || 1) * 32 * D2R);
    dd = V.norm([baitH[0], clamp((tgt.pos[1] - e.pos[1]) / 1600, -0.16, 0.20), baitH[2]]);
    spd = clamp(tgtSpd + 15, 235, 305);
    nmax = fairNmax * 0.76;
  } else if (ax.tactic === 'BFM_EXTEND') {
    // 에너지 회복 이탈: 4.2초 캡 + 11.5초 쿨다운 + 6.8km 거리 캡
    const extH = rotV(losH, [0, 1, 0], (ax.crankSide || 1) * 108 * D2R);
    dd = V.norm([extH[0], curAgl > 950 ? -0.20 : 0.08, extH[2]]);
    spd = 335;
    nmax = Math.min(fairNmax, 4.2);
  } else {
    // 에너지·상성·습관 카운터 BFM (BFM_RATE / BFM_RADIUS / BFM_VERTICAL)
    const pTurnSign = (losH[2] * pFwdH[0] - losH[0] * pFwdH[2]) >= 0 ? 1 : -1;
    if (ax.tactic === 'BFM_RATE') {
      const offsetSign = headOn ? -pTurnSign : pTurnSign;
      const tailPt = V.madd(tgt.pos, tgt.f, -clamp(d * 0.25, 110, 750));
      const pt = V.madd(tailPt, sidePerp, offsetSign * clamp(d * 0.34, 190, 1150));
      pt[1] = tgt.pos[1] + clamp((e.pos[1] - tgt.pos[1]) * 0.35, -200, 380);
      dd = V.norm(V.sub(pt, e.pos));
      spd = myP.cornerSpd || 225;
    } else if (ax.tactic === 'BFM_RADIUS') {
      const leadPt = V.madd(tgt.pos, tgt.vel, Math.min(d / 780, 1.35));
      const pt = V.madd(leadPt, sidePerp, pTurnSign * clamp(d * 0.15, 70, 380));
      pt[1] = tgt.pos[1] + 100;
      dd = V.norm(V.sub(pt, e.pos));
      spd = d < 2000 ? Math.max(162, (myP.cornerSpd || 210) - 24) : (myP.cornerSpd || 210);
    } else {
      const climbPhase = e.pos[1] < tgt.pos[1] + 750 && d > 1150;
      const pt = V.madd(tgt.pos, tgt.vel, Math.min(d / 700, 1.2));
      pt[1] += climbPhase ? 1050 : 120;
      dd = V.norm(V.sub(pt, e.pos));
      spd = Math.max((myP.cornerSpd || 220) + 45, 305);
    }
    if (V.angle(rel, e.f) < 20 * D2R && d < 2200) {
      const tof = d / 950;
      dd = V.norm(V.sub(V.madd(tgt.pos, tgt.vel, tof), e.pos));
    }
  }

  e.bfmMode = ax.tactic;
  return { dd, spd, nmax };
}

// 전역 편대 미사일 살보 페이서: 난이도별 동시 비행 미사일 상한 및 발사 시차 강제
function canSquadFireMissile(W, e, tgt, ignoreGap) {
  if (!W || !e || e.side !== 1) return true;
  if (!tgt || tgt !== W.player) return true;
  if (typeof DIFF === 'undefined') return true;
  const maxInFlight = DIFF.maxInFlightMsl || 4;
  let activeCount = 0;
  for (const m of (W.missiles || [])) {
    const isEnemyMsl = m.side != null ? m.side === 1 : !!(m.owner && m.owner.side === 1);
    if (m.alive && !m.lost && isEnemyMsl && m.tgt === tgt) activeCount++;
  }
  if (activeCount >= maxInFlight) return false;
  if (!ignoreGap) {
    const gap = DIFF.squadShotGap != null ? DIFF.squadShotGap : 2.0;
    if (gap > 0 && W.lastEnemyMslT != null && (W.t - W.lastEnemyMslT) < gap) return false;
  }
  return true;
}
function markSquadMissileFired(W, e, tgt) {
  if (W && e && e.side === 1 && tgt === W.player) {
    W.lastEnemyMslT = W.t;
  }
}

// 4) APEX 심리전 무장 발사 통제 (정밀 salvoCycle 시차 동기화 · 드래그앤백 즉각 역공 · NEZ 대기 · 플레어 유인 사격 · 정밀 리드 기총)
function apexFireWeapons(W, e, tgt, rel, d, dt, effEngageRange, rm) {
  const ax = ensureApexState(e);
  const prof = typeof getEffectiveAiProfile === 'function' ? getEffectiveAiProfile(W) : { notchSkill: 0.35, flareEarly: 0.4 };
  const ang = V.angle(rel, e.f);
  const isAce = !!e.ace;
  const closingRate = -rangeRate(e.pos, e.vel, tgt.pos, tgt.vel);
  const tgtCold = V.dot(V.norm(rel), tgt.f) > 0.45 && closingRate < -25;

  // 정밀 브래킷 시차 사격 상태 머신:
  // - counterPress(드래그 앤 백 역공) 시 시차 대기 무시하고 즉시 사격
  // - 선제 사격자(BAIT)가 BVR 사격 가능 상태면 선제 발사 직후 salvoDelay(2.3~3.5s) 간격으로 후속 브래킷 발사
  // - 선제 사격자가 방어/Winchester/4.5초 이상 미발사 시 교착 방지를 위해 자동 대기 해제
  let squadWait = false;
  if (!ax.counterPress && ax.salvoDelay > 0) {
    const salvo = W.omegaSalvo;
    if (DIFF.omegaAi && salvo && salvo.leadReady && salvo.leadId && salvo.leadId !== e.id) {
      const sinceLeadShot = W.t - (salvo.leadShotT != null ? salvo.leadShotT : -99);
      const sinceCycleStart = W.t - (salvo.cycleStartT != null ? salvo.cycleStartT : -99);
      if (sinceLeadShot < ax.salvoDelay) {
        squadWait = true;
      } else if (sinceLeadShot > 9.0 && sinceCycleStart < 4.5 && d > 7500) {
        // 새 교전 사이클에서 선제 사격자가 아직 첫 발을 쏘기 전 -> 최대 4.5초까지만 선제 발사 대기
        squadWait = true;
      }
    } else {
      squadWait = (W.t - (W.apexSquadShotT || -99)) < ax.salvoDelay;
    }
  }

  // 노칭 숙련 플레이어에게는 40km 허공 낭비 대신 24~27km NEZ 이내에서 발사!
  const fox3MaxR = prof.notchSkill > 0.55 ? Math.min(effEngageRange, 26500 * rm) : effEngageRange;
  const fox3MinR = isAce ? 2400 : 3600;
  const goodFox3Geometry = !(tgtCold && d > 19500);

  const recordLeadShot = () => {
    markSquadMissileFired(W, e, tgt);
    const isLead = ax.role === 'BAIT' || ax.role === 'SOLO' || (W.omegaSalvo && W.omegaSalvo.leadId === e.id);
    if (isLead) {
      W.apexSquadShotT = W.t;
      if (W.omegaSalvo) {
        W.omegaSalvo.leadShotT = W.t;
        W.omegaSalvo.cycleStartT = W.t;
      }
    }
  };

  if ((e.rad.state === 'TWS' || e.rad.state === 'STT') && !squadWait && goodFox3Geometry && d < fox3MaxR && d > fox3MinR * rm && e.st.aim120 > 0 && e.mslT <= 0 && ang < 48 * D2R && canSquadFireMissile(W, e, tgt, ax.counterPress)) {
    e.st.aim120--;
    e.mslT = isAce ? 6.5 : 10.5;
    const fox3Key = (e.slot2 && WPN[e.slot2] && WPN[e.slot2].seek === 'ARH') ? e.slot2 : 'aim120';
    launch(W, e, fox3Key, tgt);
    recordLeadShot();
  }

  if (e.rad.state === 'STT' && !squadWait && goodFox3Geometry && d < fox3MaxR && d > 3800 * rm && e.st.aim7 > 0 && e.mslT <= 0 && ang < 42 * D2R && canSquadFireMissile(W, e, tgt, ax.counterPress)) {
    e.st.aim7--;
    e.mslT = 13;
    const fox1Key = (e.slot2 && WPN[e.slot2] && WPN[e.slot2].seek === 'SARH') ? e.slot2 : 'aim7';
    launch(W, e, fox1Key, tgt);
    recordLeadShot();
  }

  // IR 미사일 & 플레어 유인 심리전: 조기 플레어 유저에게는 미끼탄 발사 후 2.9초 뒤 킬샷 연사!
  const irMaxR = (isAce ? 6500 : 5400) * rm;
  const irAngLim = (isAce ? 36 : 28) * D2R;
  if (d < irMaxR && ang < irAngLim && e.st.aim9 > 0 && e.msl9T <= 0 && irLockOK(e, tgt, null, AI_IR_CONE_DEG) && canSquadFireMissile(W, e, tgt, true)) {
    const canFlareBait = (prof.flareEarly > 0.52 && e.st.aim9 >= 2 && !ax.flareBaitReady && d > 1400);
    e.st.aim9--;
    if (canFlareBait) {
      ax.flareBaitReady = true;
      ax.flareBaitT = W.t;
      e.msl9T = 2.9;
    } else {
      ax.flareBaitReady = false;
      e.msl9T = isAce ? 5.0 : 7.5;
    }
    const irKey = (e.slot1 && WPN[e.slot1] && WPN[e.slot1].seek === 'IR') ? e.slot1 : 'aim9';
    launch(W, e, irKey, tgt);
    markSquadMissileFired(W, e, tgt);
  }

  // 플랭커 계열 적기 전용 R-27ET 장거리 패시브 열추적 사격 (레이더 STT 불필요, 정면 24km / 후면 50km LOBL 충족 시 무경보 기습)
  if ((e.st.r27et || 0) > 0 && (e.mslEtT || 0) <= 0 && !squadWait && d > 4800 && d < 52000 * rm && ang < 34 * D2R && irLockOK(e, tgt, null, 34, W, 'r27et') && canSquadFireMissile(W, e, tgt, ax.counterPress)) {
    e.st.r27et--;
    markSquadMissileFired(W, e, tgt);
    e.mslEtT = isAce ? 11 : 16;
    launch(W, e, 'r27et', tgt);
    recordLeadShot();
  }

  // 정밀 리드 기총 사격
  if ((!e.isX40 || e.gLimit <= MISSION55.gunEnableG) && d < (isAce ? 1450 : 1200) * rm && ang < 7.5 * D2R) {
    gunFire(W, e, dt, isAce ? 0.014 : 0.008, e.isX40 ? 6 : 4, e.isX40 ? 100 : (isAce ? 85 : 68));
  }
}

// 적기·SAM·AAG 공통 표적 우선순위: 플레이어 최우선, 단 윙맨이 현저히 더 위협적이거나 플레이어 사격 불가/여유 화력일 때 윙맨 공격
function pickEnemyAirTarget(W, shooter, maxR, mode) {
  const P = W.player;
  const wings = (W.wingmen || []).filter((w) => w.alive && !w.gs && w.rtbState !== 'ROLLOUT' && w.rtbState !== 'REARM');
  const pAlive = !!(P && P.alive);
  const dp = pAlive ? V.dist(P.pos, shooter.pos) : 1e9;

  if (mode === 'escort') {
    if (!wings.length) return P;
    let bestThreat = null, bestScore = 1e9;
    let bestSurplus = null, bestSurplusD = 1e9;
    const pMasked = !pAlive || dp > maxR || !hasLOS(shooter.pos, P.pos);
    const playerHasIncoming = pAlive && (W.missiles || []).some((m) => m.alive && m.owner === shooter && m.tgt === P);
    const surplusAmmo = shooter.st && ((shooter.st.aim120 || 0) + (shooter.st.aim9 || 0)) >= 2;
    for (const w of wings) {
      const relW = V.sub(w.pos, shooter.pos), dw = V.len(relW);
      if (dw > maxR) continue;
      const angW = shooter.f ? V.angle(relW, shooter.f) : 0;
      const losW = hasLOS(shooter.pos, w.pos);
      if (!losW) continue;
      const wThreateningMe = (w.tgt === shooter && dw < 7200 && dw < dp * 0.82);
      const wMuchCloser = (dw < 5200 && dw < dp * 0.65 && angW < 65 * D2R);
      if (wThreateningMe || wMuchCloser) {
        const sc = dw * (w.tgt === shooter ? 0.78 : 1.0);
        if (sc < bestScore) { bestScore = sc; bestThreat = w; }
      }
      if (dw < bestSurplusD && angW < 55 * D2R) { bestSurplusD = dw; bestSurplus = w; }
    }
    if (bestThreat) return bestThreat;
    if ((pMasked || (playerHasIncoming && surplusAmmo && bestSurplusD < 14000)) && bestSurplus) return bestSurplus;
    return P;
  }

  // 지상 방공 (AAG / SAM)
  const pAgl = pAlive ? (P.pos[1] - terrainH(P.pos[0], P.pos[2])) : 0;
  const pStealthBlock = pAlive && mode === 'sam' && typeof isStealthAc === 'function' && isStealthAc(P) && !(P.bayOpenT > 0) && typeof isStealthBlocked === 'function' && isStealthBlocked(shooter, P);
  const pIepwsBlock = pAlive && mode === 'sam' && typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(shooter.pos, P);
  // 광학 위장: 레이더 유도 SAM은 레이더 규칙, 육안 조준 대공포는 육안 규칙
  const pCamoBlock = pAlive && P.cloaked && typeof cloakVisibility === 'function'
    && !(mode === 'aag' ? cloakVisibility(shooter.pos, P).eye : cloakVisibility(shooter.pos, P).radar);
  const pCanEngage = pAlive && dp <= maxR && !pStealthBlock && !pIepwsBlock && !pCamoBlock
    && (mode === 'aag' ? (dp >= AAG.minRange && aagClearShot(shooter, P.pos)) : (pAgl > SAM.minAGL && hasLOS(samAnt(shooter), P.pos)));

  let bestThreat = null, bestThreatD = 1e9;
  let bestFallback = null, bestFallbackD = 1e9;
  for (const w of wings) {
    const dw = V.dist(w.pos, shooter.pos);
    if (dw > maxR) continue;
    const wAgl = w.pos[1] - terrainH(w.pos[0], w.pos[2]);
    const ok = mode === 'aag'
      ? (dw >= AAG.minRange && aagClearShot(shooter, w.pos))
      : (wAgl > SAM.minAGL && dw > SAM.minRange && hasLOS(samAnt(shooter), w.pos));
    if (!ok) continue;
    if (dw < bestFallbackD) { bestFallbackD = dw; bestFallback = w; }
    const attackingMe = w.tgt === shooter && dw < dp * 0.88;
    const muchCloser = dw < dp * 0.68;
    if ((attackingMe || muchCloser) && dw < bestThreatD) {
      bestThreatD = dw;
      bestThreat = w;
    }
  }
  if (bestThreat) return bestThreat;
  if (pCanEngage) return P;
  if (bestFallback) return bestFallback;
  return P;
}

function aiEscort(W, e, dt) {
  e.t += dt; e.mslT -= dt; e.msl9T -= dt; e.mslEtT = (e.mslEtT || 0) - dt;
  const P = W.player, rm = DIFF.rangeMul || 1;
  let tgt = P;
  if (e.isSubRafale && W.carrier && W.carrier.alive) {
    const dCarrier = V.dist(W.carrier.pos, e.pos);
    const dPlayer = V.dist(P.pos, e.pos);
    // 라팔 편대: 플레이어가 7.5km 이내로 근접 요격에 나서지 않으면 전진하는 아군 항공모함(PTOS 엔터프라이즈)을 우선 공습!
    if (dPlayer > 7500 || dCarrier < dPlayer * 1.25) {
      tgt = W.carrier;
    }
  } else if (!e.isUav && W.wingmen && W.wingmen.length) {
    tgt = pickEnemyAirTarget(W, e, 48000 * rm, 'escort');
  }
  if (typeof stepAiLaserWarning === 'function') tgt = stepAiLaserWarning(W, e, tgt, dt);   // 레이저 경보: 조준자를 표적으로
  e.rtick -= dt; if (e.rtick <= 0) { e.rtick += 0.1; aiRadar(W, e, tgt); }
  ensureEnemyIrSlot(e);
  // [적기 AI 프리 플레어링]: 플레이어(또는 아군기)가 IR 미사일로 나를 조준 중이거나 근접(5.8km 이내)에서 기수/HMD 시선을 겨누고 있을 때 선제 플레어를 뿌려 락온 자체를 방해!
  if (P && P.alive && e.st && e.st.cm > 0) {
    const dToP = V.dist(e.pos, P.pos);
    e.preFlareCd = Math.max(0, (e.preFlareCd || 0) - dt);
    if (dToP < 5800 && e.preFlareCd <= 0) {
      const pLook = P.seekDir || P.f;
      const pAng = V.angle(V.sub(e.pos, P.pos), pLook);
      const isAimedIr = (P.wsel === 1 && (P.irTgt === e || pAng < 6.5 * D2R)) || (dToP < 3200 && V.angle(V.sub(e.pos, P.pos), P.f) < 12 * D2R);
      if (isAimedIr && W.t - (e.cmLast == null ? -99 : e.cmLast) >= 1.4) {
        e.preFlareCd = 2.6 + rnd() * 1.8;
        if (rnd() < clamp(0.62 * (DIFF.precision || 0.8), 0.25, 0.90)) {
          if (dropCM(W, e, 1)) e.cmLast = W.t;
        }
      }
    }
  }
  aiDefense(W, e, dt);
  const rel = V.sub(tgt.pos, e.pos), d = V.len(rel);

  // [ACE+ 적기 능동 EW 재밍]: 적기 전용 3모드(BARRAGE / SPOT / EMCON) — ACE(0.72) / APEX(1.00) / OMEGA(1.18) 차등 재밍 + 수동 HOJ/AIR-ARM 확률 감지 시 EMCON 소등!
  if (e._ewEmconT > 0) {
    e._ewEmconT = Math.max(0, e._ewEmconT - dt);
    e.ewMode = 'EMCON';
    e.ewActive = false;
    e.jamT = 0;
  } else if (typeof DIFF !== 'undefined' && (DIFF.ewPowerMul || 0) > 0 && tgt === P && P && P.alive && !e.isUav && !e.isM6Uav) {
    const isEwHostile = !!(e.ace || e.code === 'ea18g' || e.code === 'j16d' || e.code === 'tornado_ecr' || e.code === 'su35' || e.code === 'su34' || e.code === 'f22' || e.code === 'su57' || (e.apex && e.apex.role === 'COVER'));
    if (isEwHostile && d > 2800 && d < 34000) {
      // 공대공 ARM(W.kh31ps)이 접근 중일 때도 RWR 무경고 -> 12.5km 이내에서 난이도 확률로만 감지해 EMCON 소등
      for (const armM of (W.kh31ps || [])) {
        if (!armM.alive || !armM.isAirTarget || armM.target !== e) continue;
        const dArm = V.dist(armM.pos, e.pos);
        if (dArm < 12500) {
          e._hojDetectRoll = e._hojDetectRoll || {};
          if (e._hojDetectRoll['arm_' + armM.id] == null) {
            e._hojDetectRoll['arm_' + armM.id] = rnd() < (DIFF.ewHojDetectProb || 0.25);
          }
          if (e._hojDetectRoll['arm_' + armM.id]) {
            e._ewEmconT = 5.5;
            e.ewMode = 'EMCON';
            e.ewActive = false;
            e.jamT = 0;
            break;
          }
        }
      }
      if (!(e._ewEmconT > 0)) {
        const angToP = V.angle(rel, e.f || [0, 0, 1]);
        const isSpot = angToP < 20 * D2R;
        const maxJamR = isSpot ? 34000 : 18000;
        if (d < maxJamR) {
          const atten = clamp(1 - d / maxJamR, 0.12, 1.0);
          const jamStr = (isSpot ? 0.85 : 0.48) * atten * DIFF.ewPowerMul;
          e.ewMode = isSpot ? 'SPOT' : 'BARRAGE';
          e.ewActive = true;
          e.jamT = 0.5;
          P._radarJamLevel = Math.min(1.0, Math.max(P._radarJamLevel || 0, jamStr));
        } else {
          e.ewMode = 'EMCON';
          e.ewActive = false;
        }
      }
    } else if (isEwHostile) {
      e.ewMode = 'EMCON';
      e.ewActive = false;
    }
  }

  // [0-MP] 멀티플레이 AI 봇 전용 DFM 추격 / 공방전 ASM 고속 침투 / 역할군 능동 작전 컨트롤러 (테스트 모드: W.mpBotTestNoFire 시 무장 미발사)
  if (e.isMpBot && W.isMultiplayer) {
    const testNoFire = W.mpBotTestNoFire !== false;
    const cq = W.mpMatch && W.mpMatch.conquest;
    const myTeam = W.mpTeam || 'BLUE';
    const enemyTeam = myTeam === 'BLUE' ? 'RED' : 'BLUE';
    const botTeam = e.mpBotTeam || (e.isFriendly ? myTeam : enemyTeam);
    const botEnemyTeam = botTeam === 'BLUE' ? 'RED' : 'BLUE';
    const isHeliBot = !!(e.isHeliBot || (e.ac && e.ac.isHeli));
    const botRole = e.mpBotRole || (isHeliBot ? 'ATTACK_HELI' : 'MULTIROLE');

    // 회전익(헬기) AI는 절대 DFM/ASM을 개시할 수 없음 (고정익이 헬기 상대로 DFM 거는 것은 허용)
    if (isHeliBot) {
      e.asmActive = false;
      e.mpAiDfmActive = false;
    }

    // [AWACS 전술 핑 & 자연어 지령 & 역할군 능동 작전]: 회피 중(!e.def)이 아니면 우선 수행
    if (!e.def && cq) {
      const teamDirs = (cq.squadDirectives && cq.squadDirectives[botTeam]) || (e.isFriendly ? W.mpSquadDirectives : null) || {};
      const myDir = (e.squadId && teamDirs[e.squadId] && teamDirs[e.squadId].expiresAt > Date.now())
        ? teamDirs[e.squadId]
        : (teamDirs.ALL && teamDirs.ALL.expiresAt > Date.now() ? teamDirs.ALL : null);
      const teamPings = (cq.tacticalPings && Array.isArray(cq.tacticalPings[botTeam])) ? cq.tacticalPings[botTeam] : [];
      const activePing = teamPings.length ? teamPings[teamPings.length - 1] : null;
      const goalIntent = (myDir && myDir.intent) || (activePing && activePing.kind) || null;
      const cruiseAlt = isHeliBot ? 220 : (botRole === 'STRIKE' || botRole === 'SEAD_EW' ? 1200 : 3200);
      const cruiseSpd = isHeliBot ? 66 : (botRole === 'INTERCEPTOR' ? 355 : 305);

      if (goalIntent === 'RUNWAY_REPAIR' || goalIntent === 'REPAIR_RUNWAY') {
        const myRw = cq.runways && cq.runways[botTeam];
        if (myRw && myRw.pos && (botRole === 'TRANSPORT_HELI' || botRole === 'FIGHTER' || myDir)) {
          const rwPt = [myRw.pos[0] + Math.cos(W.t * 0.5 + (e.id || 1)) * (isHeliBot ? 180 : 1800), isHeliBot ? 45 : 2400, myRw.pos[2] + Math.sin(W.t * 0.5 + (e.id || 1)) * (isHeliBot ? 180 : 1800)];
          flyAI(e, V.norm(V.sub(rwPt, e.pos)), isHeliBot ? 52 : 295, isHeliBot ? 3.5 : 7.0, dt);
          return;
        }
      }
      if ((goalIntent === 'TANKER_HUNT' || (!goalIntent && botRole === 'INTERCEPTOR')) && cq.tankers && cq.tankers[botEnemyTeam] && cq.tankers[botEnemyTeam].alive) {
        const etk = cq.tankers[botEnemyTeam];
        if (etk.pos && (goalIntent === 'TANKER_HUNT' || ((e.mpBotSlot || 0) % 4 === 0))) {
          flyAI(e, V.norm(V.sub(etk.pos, e.pos)), cruiseSpd, isHeliBot ? 3.5 : 7.5, dt);
          return;
        }
      }
      if ((goalIntent === 'EVENT' || goalIntent === 'EVENT_HUNT') && cq.dynamicEvent && Array.isArray(cq.dynamicEvent.units)) {
        const liveU = cq.dynamicEvent.units.find((u) => u && u.alive && u.pos);
        if (liveU) {
          const evPt = [liveU.pos[0], Math.max(cruiseAlt, liveU.pos[1] || 0), liveU.pos[2]];
          flyAI(e, V.norm(V.sub(evPt, e.pos)), cruiseSpd, isHeliBot ? 3.5 : 7.5, dt);
          return;
        }
      }
      if (activePing && Array.isArray(activePing.pos) && (
        (activePing.kind === 'CAP' && (botRole === 'FIGHTER' || botRole === 'INTERCEPTOR' || botRole === 'MULTIROLE')) ||
        (activePing.kind === 'SEAD' && (botRole === 'SEAD_EW' || botRole === 'MULTIROLE')) ||
        (activePing.kind === 'CAS' && (botRole === 'STRIKE' || botRole === 'ATTACK_HELI')) ||
        (activePing.kind === 'HELI_SUPPORT' && isHeliBot)
      )) {
        const orbR = isHeliBot ? 420 : 1600;
        const pPt = [activePing.pos[0] + Math.cos(W.t * 0.45 + (e.id || 1)) * orbR, cruiseAlt, activePing.pos[2] + Math.sin(W.t * 0.45 + (e.id || 1)) * orbR];
        flyAI(e, V.norm(V.sub(pPt, e.pos)), cruiseSpd, isHeliBot ? 3.5 : 7.4, dt);
        return;
      }
      if (myDir && myDir.intent === 'ESCORT_AWACS') {
        const myAw = W.mpAwacs && W.mpAwacs[botTeam];
        const awPos = (myAw && myAw.pos) || (e.isFriendly && W.player && W.player.pos);
        if (awPos) {
          const escPt = [awPos[0] + Math.cos(W.t * 0.6 + (e.id || 1)) * 1200, Math.max(1500, awPos[1] - 120), awPos[2] + Math.sin(W.t * 0.6 + (e.id || 1)) * 1200];
          flyAI(e, V.norm(V.sub(escPt, e.pos)), Math.min(cruiseSpd, 260), isHeliBot ? 3.5 : 7.8, dt);
          return;
        }
      }
      if (myDir && (myDir.intent === 'BASE_STRIKE' || myDir.intent === 'CAS') && cq.bases && cq.bases[botEnemyTeam] && cq.bases[botEnemyTeam].pos) {
        const bPos = cq.bases[botEnemyTeam].pos;
        flyAI(e, V.norm(V.sub([bPos[0], isHeliBot ? 180 : 750, bPos[2]], e.pos)), cruiseSpd, isHeliBot ? 3.5 : 7.2, dt);
        return;
      }
      if (myDir && myDir.intent === 'CAPTURE_RADAR' && cq.radarSite && cq.radarSite.pos) {
        const capPt = [cq.radarSite.pos[0] + Math.cos(W.t * 0.4 + (e.id || 1)) * 1400, cruiseAlt, cq.radarSite.pos[2] + Math.sin(W.t * 0.4 + (e.id || 1)) * 1400];
        flyAI(e, V.norm(V.sub(capPt, e.pos)), cruiseSpd, isHeliBot ? 3.5 : 7.5, dt);
        return;
      }
    }

    // [AWACS 빠른 명령 추종]: 아군 AI 편대원은 현재 회피 기동(!e.def)이 없으면 AWACS 명령(공대공/공대지/점령/AWACS호위)을 최우선 수행!
    if (e.isFriendly && !e.def && W.mpSquadOrders) {
      const activeOrders = Object.values(W.mpSquadOrders).filter((o) => o && o.t > W.t);
      const ord = activeOrders.length ? activeOrders[activeOrders.length - 1] : null;
      if (ord) {
        if (ord.orderKey === 'CAPTURE' && cq && cq.radarSite && cq.radarSite.pos) {
          const capPt = [cq.radarSite.pos[0] + Math.cos(W.t * 0.4 + (e.id || 1)) * 1400, isHeliBot ? 240 : 2600, cq.radarSite.pos[2] + Math.sin(W.t * 0.4 + (e.id || 1)) * 1400];
          flyAI(e, V.norm(V.sub(capPt, e.pos)), isHeliBot ? 64 : 305, isHeliBot ? 3.5 : 7.5, dt);
          return;
        }
        if (ord.orderKey === 'ESCORT_AWACS') {
          const myAw = W.mpAwacs && W.mpAwacs[myTeam];
          const awPos = (myAw && myAw.pos) || (W.player && W.player.pos);
          if (awPos) {
            const escPt = [awPos[0] + Math.cos(W.t * 0.6 + (e.id || 1)) * 1200, Math.max(1500, awPos[1] - 120), awPos[2] + Math.sin(W.t * 0.6 + (e.id || 1)) * 1200];
            flyAI(e, V.norm(V.sub(escPt, e.pos)), isHeliBot ? 64 : 260, isHeliBot ? 3.5 : 7.8, dt);
            return;
          }
        }
        if (ord.orderKey === 'A2G' && cq && cq.bases && cq.bases[enemyTeam] && cq.bases[enemyTeam].pos) {
          const bPos = cq.bases[enemyTeam].pos;
          const strikePt = [bPos[0], isHeliBot ? 180 : 750, bPos[2]];
          flyAI(e, V.norm(V.sub(strikePt, e.pos)), isHeliBot ? 66 : 325, isHeliBot ? 3.5 : 7.2, dt);
          return;
        }
      }
    }
    // 봇 항공기는 ASM 루트를 따라가지 않는다 (소유자 결정: ASM은 JTAC 지정 루트를 사람 조종사만 돌파, docs/MP_ASM_JTAC_SPEC.md §7)
    e.asmActive = false;

    // 헬기 AI는 DFM 추격 루프에 진입하지 않고 저공 전술 비행/교전만 수행
    if (isHeliBot) {
      const targetPt = (cq && cq.radarSite && cq.radarSite.pos)
        ? [cq.radarSite.pos[0] + Math.cos(W.t * 0.35 + (e.id || 1)) * 2200, 190 + ((e.id || 0) % 3) * 45, cq.radarSite.pos[2] + Math.sin(W.t * 0.35 + (e.id || 1)) * 2200]
        : [0, 220, 0];
      flyAI(e, V.norm(V.sub(targetPt, e.pos)), 62, 3.2, dt);
      return;
    }

    if (P && P.alive) {
      // 고고도 AWACS 지휘관기 보호: 일반 적 AI는 타겟에서 제외되어 추격/격추 불가(요격기만 예외적으로 고고도 추격·요격 가능!)
      const awacsProtected = (typeof isHighAltAwacsProtected === 'function') && isHighAltAwacsProtected(W, P, e);
      if (awacsProtected) {
        e.asmActive = false;
        e.mpAiDfmActive = false;
        const aliveWingmen = (W.wingmen || []).filter((wm) => wm && wm.alive);
        if (aliveWingmen.length > 0) {
          let nearW = aliveWingmen[0], nearD = V.dist(e.pos, aliveWingmen[0].pos);
          for (let wi = 1; wi < aliveWingmen.length; wi++) {
            const dw = V.dist(e.pos, aliveWingmen[wi].pos);
            if (dw < nearD) { nearD = dw; nearW = aliveWingmen[wi]; }
          }
          flyAI(e, V.norm(V.sub(nearW.pos, e.pos)), 310, 7.8, dt);
        } else {
          const capCenter = (cq && cq.radarSite && cq.radarSite.pos) ? cq.radarSite.pos : [0, 3200, 0];
          const orbPt = [capCenter[0] + Math.cos(W.t * 0.25 + (e.id || 1)) * 4500, 3200, capCenter[2] + Math.sin(W.t * 0.25 + (e.id || 1)) * 4500];
          flyAI(e, V.norm(V.sub(orbPt, e.pos)), 290, 6.5, dt);
        }
        return;
      }
      // 멀티플레이 전투기 봇: 테스트 모드에서는 후미 추격기(TAIL) 1기 + 전방 표적기(LEAD) 1기로 역할 분담
      e.asmActive = false;
      const pSpd = V.len(P.vel || ZERO);
      const pFwd = P.f || [0, 0, 1];
      const pRight = P.r || [1, 0, 0];
      const isPlayerChasingMe = !!(W.mpDfmState && W.mpDfmState.active && W.mpDfmState.tgt === e);
      const role = testNoFire ? (e.mpBotTestRole || ((e.mpBotSlot || 0) === 0 ? 'TAIL' : (e.mpBotSlot || 0) === 1 ? 'LEAD' : 'TAIL')) : 'TAIL';

      if (testNoFire && (role === 'LEAD' || isPlayerChasingMe)) {
        // [TEST-LEAD] 내 앞쪽으로 와서 같은 방향으로 비행하며 DFM 진입·추격 테스트를 돕는 전방 표적기
        e.mpAiDfmActive = false;
        const weave = Math.sin((e.t || 0) * 0.55 + (e.mpBotSlot || 0)) * 260;
        const leadDist = isPlayerChasingMe ? 1100 : 1250;
        const leadPtRaw = V.madd(V.madd(P.pos, pFwd, leadDist), pRight, weave);
        const leadPt = [leadPtRaw[0], clamp(leadPtRaw[1], terrainH(leadPtRaw[0], leadPtRaw[2]) + 350, 9500), leadPtRaw[2]];
        const toLead = V.sub(leadPt, e.pos);
        const dLead = V.len(toLead);
        const aheadDot = V.dot(V.norm(V.sub(e.pos, P.pos)), pFwd);
        const aheadOfP = aheadDot > 0.25;
        const inFront = aheadOfP && d <= 1850;
        // 전방 너무 멀리(1.85km 초과) 앞서 있으면 감속하며 플레이어 쪽(leadPt)으로 선회 복귀 — 절대 도망치지 않음!
        const aimDir = (inFront && dLead < 650)
          ? V.norm(V.add(V.mul(pFwd, 0.72), V.mul(V.norm(toLead), 0.28)))
          : V.norm(toLead);
        const botSpd = inFront
          ? clamp(pSpd * 0.88, 165, Math.max(175, pSpd - 10))
          : (aheadOfP
            ? clamp(pSpd * 0.72, 160, 230)
            : clamp(Math.max(pSpd + 70, 320), 250, 410));
        flyAI(e, aimDir, botSpd, inFront ? 7.0 : 10.5, dt);
        return;
      }

      // [TEST-TAIL / 일반 전투기 봇] 절대 멀어지지 않고 적극적으로 플레이어 후방(6시 방향 DFM 반격 구역) 추격
      const tailOffset = testNoFire ? 850 : clamp(d * 0.25, 220, 750);
      const tailPt = (testNoFire || d < 5500) ? V.madd(P.pos, pFwd, -tailOffset) : P.pos;
      const aimPt = [tailPt[0], clamp(tailPt[1], terrainH(tailPt[0], tailPt[2]) + 350, 9500), tailPt[2]];
      const toTail = V.sub(aimPt, e.pos);
      const dTail = V.len(toTail);
      const ddDfm = dTail > 60 ? V.norm(toTail) : pFwd;
      const behindP = V.dot(V.norm(V.sub(P.pos, e.pos)), e.f || [0, 0, 1]) > 0.72 && V.dot(pFwd, e.f || [0, 0, 1]) > 0.30;
      e.mpAiDfmActive = !!(behindP && d <= 2600);
      const botSpd = e.mpAiDfmActive
        ? clamp(pSpd + (d - 820) * 0.28, 165, 390)
        : (testNoFire ? clamp(Math.max(pSpd + 90, 345), 260, 450) : (d > 4000 ? 355 : 315));
      const botG = (testNoFire || d < 3500) ? 10.2 : 8.2;
      flyAI(e, ddDfm, botSpd, botG, dt);
      // 비테스트 멀티플레이 전투기 봇: 단일 flyAI 완료 후 여기서 무장 발사만 수행하고 즉시 return (싱글 AI 이중 이동·도주 오버라이드 방지)
      if (!testNoFire && !e.fcsStall && !e.crippledSpin) {
        const angMp = V.angle(rel, e.f);
        if ((e.rad.state === 'TWS' || e.rad.state === 'STT') && d < 28000 && d > 3200 && e.st.aim120 > 0 && e.mslT <= 0 && angMp < 48 * D2R && canSquadFireMissile(W, e, P, false)) {
          e.st.aim120--; e.mslT = 10.5;
          const fox3Key = (e.slot2 && WPN[e.slot2] && WPN[e.slot2].seek === 'ARH') ? e.slot2 : 'aim120';
          launch(W, e, fox3Key, P);
          markSquadMissileFired(W, e, P);
        }
        if (e.rad.state === 'STT' && d < 28000 && d > 3800 && e.st.aim7 > 0 && e.mslT <= 0 && angMp < 42 * D2R && canSquadFireMissile(W, e, P, false)) {
          e.st.aim7--; e.mslT = 13;
          launch(W, e, (e.slot2 && WPN[e.slot2] && WPN[e.slot2].seek === 'SARH') ? e.slot2 : 'aim7', P);
          markSquadMissileFired(W, e, P);
        }
        if (d < 5400 && angMp < 32 * D2R && e.st.aim9 > 0 && e.msl9T <= 0 && irLockOK(e, P, null, AI_IR_CONE_DEG) && canSquadFireMissile(W, e, P, false)) {
          e.st.aim9--; e.msl9T = 7.5;
          const irKey = (e.slot1 && WPN[e.slot1] && WPN[e.slot1].seek === 'IR') ? e.slot1 : 'aim9';
          launch(W, e, irKey, P);
          markSquadMissileFired(W, e, P);
        }
        if (d < 1300 && angMp < 8.5 * D2R) {
          gunFire(W, e, dt, 0.010, 4, 72);
        }
      }
      return;
    } else {
      // 플레이어 리스폰 대기 중에는 전장 중앙 선회 초계
      e.asmActive = false;
      e.mpAiDfmActive = false;
      const ang = (e.t || 0) * 0.22 + (e.mpBotSlot || 0) * 1.1;
      const patrolPt = [Math.cos(ang) * 3200, 3000, Math.sin(ang) * 3200];
      flyAI(e, V.norm(V.sub(patrolPt, e.pos)), 275, 6.5, dt);
      return;
    }
  }

  // [0] 미션 6 AAS 함재 무인기 MQ-101 전용 패턴 AI (1: 주익 하부 수직 콜드런치 사출 -> 2: SHIELD 프로펠러 방어막 선회 / HUNTER 15G 고기동 추격)
  if (e.isM6Uav && P.alive && typeof AAS_SPEC !== 'undefined') {
    const USPEC = AAS_SPEC.uav;
    // (a) 주익 하부 도킹 베이 수직 콜드런치 낙하 단계
    if (e.m6DropT > 0) {
      e.m6DropT -= dt;
      e.vel[1] -= G0 * 0.45 * dt;
      e.pos = V.madd(e.pos, e.vel, dt);
      if (W.aas && W.aas.alive) {
        e.f = W.aas.f.slice(); e.r = W.aas.r.slice(); e.u = W.aas.u.slice();
      }
      if (e.m6DropT <= 0 && !e.m6Ignited) {
        e.m6Ignited = true;
        W.fx.push({ type: 'boom', pos: e.pos.slice(), t: 1.4, big: false });
      }
      return;
    }

    // (b) 방어막(SHIELD) 패턴: AAS 프로펠러 후방 220~750m 공역을 8자 위빙 선회하며 플레이어의 멀티락/암람을 분산시키고 후방 접근기를 요격
    if (e.uavRole === 'SHIELD' && W.aas && W.aas.alive) {
      const sIdx = e.shieldIdx || 0;
      const lat = Math.sin(e.t * 1.45 + sIdx * 1.3) * 440;
      const vert = Math.cos(e.t * 1.85 + sIdx * 1.1) * 105;
      const back = -195 - (sIdx % 3) * 165;
      const guardPt = aasToWorld(W.aas, [lat, vert, back]);
      const dPlayerToAas = V.dist(P.pos, W.aas.pos);
      let ddShield, spdShield = USPEC.spd;
      if (e.def && W.t >= e.def.react) {
        ddShield = defDir(W, e);
        spdShield = 370;
      } else if (dPlayerToAas < 4800 && d < 3200) {
        // 플레이어가 프로펠러 사격 거리로 파고들면 즉시 기수를 돌려 견제 사격
        const tof = Math.min(d / 850, 1.1);
        ddShield = V.norm(V.sub(V.madd(P.pos, P.vel, tof), e.pos));
        spdShield = 365;
      } else {
        const toGuard = V.sub(guardPt, e.pos);
        ddShield = V.len(toGuard) > 120 ? V.norm(toGuard) : W.aas.f.slice();
        spdShield = clamp(V.len(W.aas.vel) + V.len(toGuard) * 0.45, 215, 380);
      }
      flyAI(e, ddShield, spdShield, USPEC.gMax, dt);
      const angS = V.angle(rel, e.f);
      if (d < 4800 && angS < 28 * D2R && e.st.aim9 > 0 && e.msl9T <= 0 && irLockOK(e, tgt, null, AI_IR_CONE_DEG)) {
        e.st.aim9--; e.msl9T = 7.0; launch(W, e, 'aim9', tgt);
      }
      if (d < 1350 && angS < 9 * D2R) {
        gunFire(W, e, dt, 0.012, USPEC.gunDmg, USPEC.gunRate);
      }
      return;
    }

    // (c) 헌터 킬러(HUNTER) 패턴: 15G 고기동 선회로 플레이어(또는 아군 편대기)를 집요하게 추격하여 단거리 미사일 및 기관포 사격
    let ddHunt, spdHunt = USPEC.spd;
    if (e.def && W.t >= e.def.react) {
      ddHunt = defDir(W, e);
      spdHunt = 375;
    } else {
      const tof = Math.min(d / 820, 1.25);
      const weaveOff = V.add(V.mul(e.r, Math.sin(e.t * 2.2 + e.id) * 35), V.mul(e.u, Math.cos(e.t * 1.8 + e.id) * 25));
      const aimPt = V.add(V.madd(tgt.pos, tgt.vel, tof), weaveOff);
      ddHunt = V.norm(V.sub(aimPt, e.pos));
      spdHunt = d < 900 ? clamp(V.len(tgt.vel) + (d - 420) * 0.35, 175, 385) : USPEC.spd;
    }
    flyAI(e, ddHunt, spdHunt, USPEC.gMax, dt);
    const angH = V.angle(rel, e.f);
    if (d < 5600 && angH < 32 * D2R && e.st.aim9 > 0 && e.msl9T <= 0 && irLockOK(e, tgt, null, AI_IR_CONE_DEG)) {
      e.st.aim9--; e.msl9T = 5.5; launch(W, e, 'aim9', tgt);
    }
    if (d < 1400 && angH < 8.5 * D2R) {
      gunFire(W, e, dt, 0.011, USPEC.gunDmg, USPEC.gunRate);
    }
    return;
  }

  // [1] X-40 슬레이브 UAV 2기 전용 AI: 플레이어 6시 후미를 집요하게 잡되, GSh-30-2(2500rpm) 조준 오차 및 큰 탄퍼짐 적용
  if (e.isUav && P.alive && typeof X40_UAV !== 'undefined') {
    const behindPt = V.madd(P.pos, P.f, -220);
    const toBehind = V.sub(behindPt, e.pos);
    const ddUav = V.len(toBehind) > 90 ? V.norm(toBehind) : V.norm(rel);
    const spdUav = d < 450 ? clamp(V.len(P.vel) + (d - 220) * 0.4, 150, 380) : X40_UAV.spd;
    flyAI(e, ddUav, spdUav, e.gMax, dt);
    const angUav = V.angle(rel, e.f);
    if (d < 1350 && angUav < 24 * D2R) {
      const origF = e.f;
      const biasYaw = Math.sin(e.t * 2.7 + e.id) * X40_UAV.aimBias;
      const biasPitch = Math.cos(e.t * 3.1 + e.id) * X40_UAV.aimBias;
      e.f = V.norm(V.add(e.f, V.add(V.mul(e.r, biasYaw), V.mul(e.u, biasPitch))));
      gunFire(W, e, dt, X40_UAV.gunSpread, X40_UAV.gunDmg, X40_UAV.gunRate);
      e.f = origF;
    }
    return;
  }

  // [1-B] ADFX-02 MORGAN (SOLO WING PIXY) 보스 3페이즈 전용 AI:
  // - Phase 1 (TLS): 휘두르는 저정밀 레이저 사격 + 표준 고기동 도그파이트
  // - Phase 2 (MPBM): 무유도 로켓 직진 사격(근접신관 + 반경 340m 거대 화염폭풍)
  // - Phase 3 (IEPWS): 후방·측면 락온 봉인 + 억지로라도 플레이어에게 정면 승부(Head-On Jousting)를 거는 AI!
  if (e.isAdfx02 && P.alive && typeof MISSION13 !== 'undefined') {
    const sdPixy = getSigDiff();
    // 아레나(M11)에서도 HP 비율에 따라 1→2→3 페이즈 전환이 정상 동작하도록 보강
    if (W.mission !== 13) {
      const hpFracA = e.hp / (e.hpMax || MISSION13.bossHp);
      if (e.adfxPhase === 1 && hpFracA <= MISSION13.phase2HpFrac) {
        e.adfxPhase = 2;
        if (e.tls) { e.tls.state = 'IDLE'; e.tls.timer = 0; }
        e.mpbmCd = 1.0;
        spawnSigFx(W, 'sigSnap', e.pos, { dur: 0.7, r0: 12, r1: 90 });
      } else if (e.adfxPhase < 3 && hpFracA <= MISSION13.phase3HpFrac) {
        e.adfxPhase = 3;
        if (e.tls) { e.tls.state = 'IDLE'; e.tls.timer = 0; }
        e.joustState = 'PASS_COAST';
        e.joustTimer = 0;
        spawnSigFx(W, 'sigSnap', e.pos, { dur: 0.8, r0: 14, r1: 110 });
      }
    }
    if (e.st.aim9 < 2) {
      e.aim9RegenTimer = (e.aim9RegenTimer || 0) + dt;
      if (e.aim9RegenTimer >= 28) { e.aim9RegenTimer = 0; e.st.aim9++; }
    }
    if (e.st.aim120 < 2) {
      e.aim120RegenTimer = (e.aim120RegenTimer || 0) + dt;
      if (e.aim120RegenTimer >= 34) { e.aim120RegenTimer = 0; e.st.aim120++; }
    }

    // Phase 1: TLS 전방→후방 수평 빗자루 스위핑 발사 트리거
    if (e.adfxPhase === 1 && e.tls) {
      if (e.tls.state === 'IDLE' && e.tls.cd <= 0 && d < 18000 && V.angle(rel, e.f) < 52 * D2R) {
        e.tls.state = 'CHARGE';
        e.tls.timer = ADFX_TLS_SPEC.chargeT;
        e.tls.sweepSeed = rnd() * Math.PI * 2;
        e.tls.aimDir = V.norm(rel);
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_pixy_joust', e);
      }
    }

    // Phase 2: MPBM 무유도 로켓 직진 발사 트리거 (유도 없이 플레이어 예측 위치 쪽으로 로켓 발사 -> 근접신관 340m 화염폭풍)
    if (e.adfxPhase === 2) {
      e.mpbmCd = Math.max(0, (e.mpbmCd || 0) - dt);
      if (e.mpbmCd <= 0 && d < 16000 && d > 950 && V.angle(rel, e.f) < 38 * D2R) {
        e.mpbmCd = 7.5 * sdPixy.cdMul;
        const tof = d / MPBM_SPEC.speed;
        const aimPt = V.madd(P.pos, P.vel, tof * 0.55);
        if (typeof launchMpbm === 'function') {
          launchMpbm(W, e, null, aimPt, true); // isUnguidedRocket = true (보스는 무유도 로켓!)
        }
      }
    }

    // Phase 3: 초근접 정면 돌진 + 교차 직후 포스트스톨 푸가체프 코브라 180°(최대 수직 기립~전방 180° 반전) 기동으로 즉시 정면 승부 복귀!
    if (e.adfxPhase === 3) {
      const toP = V.norm(rel);
      const cobraCooldown = e.cobraCd || 0;
      if (cobraCooldown > 0) e.cobraCd = Math.max(0, cobraCooldown - dt);

      if (e.joustState === 'PASS_COAST') {
        // 교차 직후 속도를 유지하며 수평 직선 관성 비행으로 1.65km~2.1km 이격 거리 확보
        e.joustTimer = (e.joustTimer || 0) + dt;
        const levelForward = V.norm([e.f[0], clamp(e.f[1], -0.04, 0.14), e.f[2]]) || e.f;
        flyAI(e, levelForward, 320, 10.0, dt);

        // 플레이어가 선회를 마치고 픽시 방향(전방 약 60° 이내)을 바라보기 시작했는지 판정
        const dirPtoE = V.norm(V.sub(e.pos, P.pos));
        const playerFacingPixy = V.dot(P.f, dirPtoE) > 0.5;

        // 최소 1.65km 이격 + (플레이어가 마주 보기 시작했거나 2.2초 경과), 또는 2.1km 이상 멀어지거나 3.2초 상한 도달 시 코브라 개시
        const readyForCobra = (d >= 1650 && (playerFacingPixy || e.joustTimer >= 2.2)) || d >= 2100 || e.joustTimer >= 3.2;

        if (readyForCobra) {
          e.joustState = 'COBRA_PULL';
          e.joustTimer = 0;
          e.cobraStartF = V.norm([e.f[0], 0, e.f[2]]) || e.f.slice();
          e.cobraTargetDir = V.norm(V.sub(P.pos, e.pos));
          e.cobraPitchAng = 0;
          emitSigWingVapor(W, e, 5.4, 0.85);
          if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_pixy_joust', e);
        }
      } else if (e.joustState === 'COBRA_PULL') {
        // 푸가체프 코브라 기동 (최대 180°까지 피치업 기립 전환 — X-40의 360° 쿨비트와 달리 배면 루프 없이 180° 정면 대치까지 기립 후 회복!)
        e.joustTimer = (e.joustTimer || 0) + dt;
        const spdCur = V.len(e.vel);
        // 포스트스톨 공기역학적 급감속(Airbrake + 고받음각 항력)으로 속도를 급격히 줄여 선회 반경 최소화
        const brkSpd = Math.max(125, spdCur - 195 * dt);
        const startHoriz = e.cobraStartF || V.norm([e.f[0], 0, e.f[2]]) || [0, 0, 1];
        const pullAxis = V.norm(V.cross(startHoriz, [0, 1, 0])) || e.r;

        // 난이도 강도에 맞춰 기수 반전 속도 스케일링 (최대 180° 정면 대치)
        const maxCobraRad = 180 * D2R;
        const pullRate = (145 * D2R) * clamp(sdPixy.powerMul, 0.85, 1.25);
        e.cobraPitchAng = Math.min(maxCobraRad, (e.cobraPitchAng || 0) + pullRate * dt);
        if (((e.joustTimer * 12) | 0) !== (((e.joustTimer - dt) * 12) | 0)) emitSigWingVapor(W, e, 5.0, 0.65);

        const pitchedF = V.norm(rotV(startHoriz, pullAxis, e.cobraPitchAng));
        // 후반부(110° 이상)부터는 플레이어 방향과 수평 정렬을 맞추어 기수가 정확히 플레이어 정면을 향하도록 보정
        const blend = clamp((e.cobraPitchAng - 105 * D2R) / (75 * D2R), 0, 1);
        const toPNow = V.norm(V.sub(P.pos, e.pos));
        const finalF = V.norm(V.add(V.mul(pitchedF, 1 - blend * 0.72), V.mul(toPNow, blend * 0.72)));

        // 기체는 정면으로 일어서되(high AoA), 비행 속도 벡터는 코브라 특유의 급감속 관성을 유지하다가 기수 정렬과 함께 재가속
        e.f = finalF;
        e.r = V.norm(V.cross([0, 1, 0], e.f)) || e.r;
        e.u = V.cross(e.f, e.r);
        const velBlend = clamp((e.cobraPitchAng - 95 * D2R) / (85 * D2R), 0, 1);
        const curVelDir = spdCur > 1 ? V.mul(e.vel, 1 / spdCur) : startHoriz;
        const newVelDir = V.norm(V.add(V.mul(curVelDir, 1 - velBlend * 0.45), V.mul(e.f, velBlend * 0.45)));
        e.vel = V.mul(newVelDir, brkSpd);
        e.pos = V.madd(e.pos, e.vel, dt);
        const minH = terrainH(e.pos[0], e.pos[2]) + 280;
        if (e.pos[1] < minH) { e.pos[1] = minH; if (e.vel[1] < 0) e.vel[1] = 25; }

        // 180° 기립 완료 또는 기수가 플레이어 정면 24° 이내로 정렬되면 즉시 정면 돌진(CHARGE) 개시!
        if (e.cobraPitchAng >= maxCobraRad - 0.02 || (e.joustTimer >= 0.75 && V.angle(e.f, toPNow) <= 24 * D2R)) {
          e.joustState = 'CHARGE';
          e.joustTimer = 0;
          e.cobraCd = 2.2 * sdPixy.cdMul;
        }
      } else {
        // 'CHARGE': 이탈 거리 없이 플레이어 기체 본체(정면 직격 코스)를 직접 조준하며 초근접 정면 승부!
        e.joustTimer = (e.joustTimer || 0) + dt;
        const directAim = V.madd(P.pos, P.vel, clamp(d / 1200, 0, 0.25));
        directAim[1] = Math.max(directAim[1], terrainH(directAim[0], directAim[2]) + 320);
        const ddCharge = V.norm(V.sub(directAim, e.pos));
        // 코브라 회복 직후 1.2초 동안은 애프터버너 재가속으로 기수 처짐을 방지하고 이후 315m/s 정면 교전 속도 유지
        const chargeSpd = e.joustTimer < 1.2 ? 360 : 315;
        flyAI(e, ddCharge, chargeSpd, 13.5, dt);

        const angToP = V.angle(rel, e.f);
        // 정면 교차 중 적극적인 정면 사격 (AIM-9X / AIM-120C / 30mm 기관포)
        if (d < 7500 && d > 650 && angToP < 25 * D2R) {
          if (e.st.aim9 > 0 && e.msl9T <= 0 && irLockOK(e, P, null, 28)) {
            e.st.aim9--; e.msl9T = 4.2 * sdPixy.cdMul; launch(W, e, enemyIrKey(e), P);
          } else if (e.st.aim120 > 0 && e.mslT <= 0 && d > 1400) {
            e.st.aim120--; e.mslT = 5.5 * sdPixy.cdMul; launch(W, e, enemyArhKey(e), P);
          }
        }
        if (d < 1900 && angToP < 14 * D2R) {
          gunFire(W, e, dt, 0.007, 14, 42);
        }

        // 플레이어를 스쳐 지나갔는지 판정: 초근접(260m 이내) 통과 또는 플레이어 뒤쪽으로 교차(dot(rel, e.f) < -40)하면 PASS_COAST -> 코브라 180° 기동!
        const passedBehind = d < 1200 && V.dot(rel, e.f) < -45;
        if ((d <= 260 || passedBehind) && (e.cobraCd || 0) <= 0 && e.joustTimer >= 0.6) {
          e.joustState = 'PASS_COAST';
          e.joustTimer = 0;
        }
      }
      return;
    }
  }

    // [2] X-40 NIGHTMARE (MOON 11) 보스 전용 업데이트: HP 80 이하 UAV 2기 사출, 40초마다 AIM-9X 1발 재보급, 레일건 차징, G 저하 무전
  if (e.isX40 && P.alive && typeof MISSION55 !== 'undefined') {
    const uavWave = (e.uavWaveCount || 0) + 1;
    const nextHpThresh = (e.hpMax || MISSION55.bossHp) - uavWave * 100;
    if (uavWave <= 3 && e.hp <= nextHpThresh) {
      spawnX40Uavs(W, e, uavWave);
      return;
    }
    if (e.st.aim9 < MISSION55.aim9Max) {
      e.aim9RegenTimer = (e.aim9RegenTimer || 0) + dt;
      if (e.aim9RegenTimer >= MISSION55.aim9RegenT) { e.aim9RegenTimer -= MISSION55.aim9RegenT; e.st.aim9++; }
    }
    if (!e.msgG30 && e.gLimit <= 30) {
      e.msgG30 = true;
      msg(W, 'AWACS: 적기 ENSI가 과부하 중인것 같다! 기동 한계가 떨어졌다!', 4);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'g30', true);
    }
    if (!e.msgG15 && e.gLimit <= 15) {
      e.msgG15 = true;
      msg(W, 'AWACS: 적 파일럿 신경 손상 심화! 기동 한계 추가로 저하!', 4);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'g15', true);
    }
    if (!e.msgG10 && e.gLimit <= 10) {
      e.msgG10 = true;
      call(W, 'X-40 G-LIMIT <= 10G — GUN ACTIVE!', '#fa4');
      msg(W, 'AWACS: 적기 기동 한계 도달! 마지막까지 저항할 거다! 주의하라!', 5);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'g10', true);
    }
    if (e.rg && e.rg.state === 'IDLE' && e.rg.cd <= 0 && d < 28000 && V.angle(rel, e.f) < 48 * D2R) {
      if (typeof isTestCeasefire === 'function' && isTestCeasefire(W)) {
        e.rg.cd = RAILGUN.cooldown;
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'emlFirstFire', false);
      } else {
        e.rg.state = 'CHARGE';
      e.rg.timer = RAILGUN.chargeT;
      e.rg.aimDir = typeof calcRailgunAimDir === 'function' ? calcRailgunAimDir(e, P) : V.norm(rel);
      call(W, `WARNING — MOON 11 EML CHARGING (${RAILGUN.chargeT.toFixed(1)}s)!`, '#ff3a3a');
      msg(W, `경고: X-40(달 11)이 레일건 조준을 시작했습니다! 붉은 레이저 궤적에서 벗어나십시오! (${RAILGUN.chargeT.toFixed(1)}초 후 3점사)`, 3.5);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'emlFirstFire', false);
      }
    }
  }

  const lead = W.bombers.find((b) => b.alive && (b.wave || 1) === (e.wave || 1));
  const fwd = e.hfwd || W.fwd || [0, 0, -1], sideV = e.hside || W.side || [1, 0, 0];
  let dd, spd = 250, nmax = e.gMax || (e.code === '16' ? 8 : 7);
  // [AM5] 인섹트 편대: 출격 직후 스톤헨지 방향 직진 돌입(애프터버너 ON) — 접근/피격/위협 시 일반 AI로 전환
  if (e.insectRun && typeof stepInsectRun === 'function' && stepInsectRun(W, e, dt)) return;
  const nearBomber = lead ? V.dist(e.pos, lead.pos) : 99999;
  const effEngageRange = ENGAGE_RANGE * rm;

  // [2-A] 전역 무한 도주 원천 차단 리시 (Anti-Kite Combat Leash — 전 난이도·전 에이스 공통)
  const antiKiteRecommit = (tgt === P) ? stepAntiKiteLeash(W, e, P, rel, d, dt) : false;

  // [2-B] 미사일 위협 회피 최우선 판정: 진행 중인 시그니처/BFM 기동보다 회피를 먼저 평가해 위협 무시 방지
  const mustEvadeNow = !!(e.def && W.t >= e.def.react);

  // [2-C] 시그니처 기동 + 공용 BFM(NORMAL+) 상태 머신 (단, 회피 중이거나 강제 재돌입/MP 봇은 건너뜀)
  const sigOut = (!mustEvadeNow && tgt === P && !antiKiteRecommit && !e.isMpBot)
    ? (stepAceSignatureManeuver(W, e, P, rel, d, dt)
      || stepStandardSignatureManeuver(W, e, P, rel, d, dt)
      || stepCommonBfmManeuver(W, e, P, rel, d, dt))
    : null;
  if (sigOut) {
    flyAI(e, sigOut.dd, sigOut.spd, sigOut.nmax, dt);
    if (sigOut.allowWeapons) {
      const angSig = V.angle(rel, e.f);
      if (d < 6500 * rm && angSig < 35 * D2R && e.st.aim9 > 0 && e.msl9T <= 0 && irLockOK(e, tgt, null, AI_IR_CONE_DEG)) {
        e.st.aim9--; e.msl9T = e.ace ? 4.5 : 7.5; launch(W, e, enemyIrKey(e), tgt);
      }
      if ((!e.isX40 || e.gLimit <= MISSION55.gunEnableG) && d < (e.ace ? 1450 : 1150) * rm && angSig < (e.ace ? 9 : 7) * D2R) {
        gunFire(W, e, dt, e.ace ? 0.014 : 0.008, e.isX40 ? 6 : 4, e.isX40 ? 100 : (e.ace ? 85 : 65));
      }
    }
    return;
  }

  if (mustEvadeNow) {
    if (e.psm) e.psm = null;
    dd = defDir(W, e);
    if (e.isX40) {
      const m = e.def.m;
      const dM = m && m.alive ? V.dist(m.pos, e.pos) : 9999;
      const turnNeed = V.angle(V.norm(e.vel), dd);
      const distUrgency = clamp((3000 - dM) / 2100, 0, 1);
      const angUrgency  = clamp((turnNeed - 10 * D2R) / (55 * D2R), 0, 1);
      const urgency = distUrgency * (0.35 + 0.65 * angUrgency);
      const gFrac = 0.34 + 0.66 * urgency;
      nmax = Math.max(MISSION55.minG, e.gLimit * gFrac);
      spd = 340 + 60 * urgency;
    } else {
      spd = 330;
      nmax = (e.gMax || 8.5) * ((DIFF.aceBfm && !DIFF.apexAi) ? 1.12 : 1);
    }
    e.bfmMode = 'DEFEND';
  }
  else if (tgt.alive && (e.hunt || antiKiteRecommit || ((e.rad.state !== 'NONE' || d < 12000 * rm) && (nearBomber < 25000 || d < effEngageRange))) && !e.retreating) {
    const pSpd = V.len(tgt.vel);
    const toPlayerDir = V.norm(rel); // 적기(e) -> 표적(tgt) 방향 단위벡터
    const playerOnMyTail = V.dot(toPlayerDir, e.f) < -0.20 && V.dot(tgt.f, V.mul(toPlayerDir, -1)) > 0.35;

    // [X-40 전용 동적 포스트스톨(코브라 / 쿨비트) 트리거 & 상태 머신]
    if (e.isX40) {
      e.psmCd = Math.max(0, (e.psmCd || 0) - dt);
      const agl = e.pos[1] - terrainH(e.pos[0], e.pos[2]);
      if (!e.psm && e.psmCd <= 0 && e.gLimit >= 20 && agl > 700) {
        if (playerOnMyTail && d > 420 && d < 1850 && V.len(e.vel) > 190) {
          const doKulbit = e.gLimit >= 32 && d < 1250 && rnd() < 0.45;
          e.psm = {
            active: true,
            kind: doKulbit ? 'KULBIT' : 'COBRA',
            t: 0,
            dur: doKulbit ? 2.0 : 1.65,
            pitchAng: 0,
            axis: e.r.slice(),
            initDir: V.norm(e.vel),
          };
          e.psmCd = 11.0 + rnd() * 6.0;
        }
      }

      if (e.psm && e.psm.active) {
        e.psm.t += dt;
        const u = clamp(e.psm.t / e.psm.dur, 0, 1);
        if (e.psm.kind === 'COBRA') {
          const cobraCurve = u < 0.45 ? Math.sin((u / 0.45) * (Math.PI * 0.5)) : Math.cos(((u - 0.45) / 0.55) * (Math.PI * 0.5));
          e.psm.pitchAng = cobraCurve * (105 * D2R);
          dd = u < 0.65 ? V.norm(V.add(e.psm.initDir, [0, 0.22, 0])) : toPlayerDir;
          spd = u < 0.65 ? 88 : 340;
          nmax = e.gLimit * 0.65;
        } else {
          e.psm.pitchAng = u * Math.PI * 2;
          const loopLift = Math.sin(u * Math.PI) * 0.65;
          dd = V.norm(V.add(toPlayerDir, [0, loopLift, 0]));
          spd = u < 0.5 ? 115 : 350;
          nmax = e.gLimit * 0.70;
        }
        if (e.psm.t >= e.psm.dur) {
          e.psm = null;
        }
      }
    }

    // [APEX 최상위 적응형 전술 AI]: 공정 물리(스펙 치트 없음) + 실시간 습관 카운터 + BVR/BFM + 편대 협공 + 심리전
    const useApexAi = !!(DIFF.apexAi && !(e.isX40 && e.psm && e.psm.active) && !e.isSubRafale);
    if (e.isX40 && e.psm && e.psm.active) {
      // 포스트스톨 기동 중에는 위 블록에서 계산된 dd, spd, nmax 그대로 유지
    } else if (useApexAi) {
      const ap = apexTacticalDecision(W, e, tgt, rel, d, dt);
      dd = ap.dd; spd = ap.spd; nmax = ap.nmax;
    } else if (antiKiteRecommit) {
      // 일반/HARD/ACE 난이도에서도 무한 도주 리시 발동 시 강제 선회 재교전
      const leadPt = V.madd(tgt.pos, tgt.vel, Math.min(d / 850, 1.5));
      leadPt[1] = clamp(Math.max(tgt.pos[1] + 400, terrainH(leadPt[0], leadPt[2]) + 800), 1200, 8200);
      dd = V.norm(V.sub(leadPt, e.pos));
      spd = 350;
      nmax = (e.gMax || 9);
      e.bfmMode = 'FORCE_RECOMMIT';
    } else if (e.ace && d < 4500) {
      const behindPlayer = V.dot(toPlayerDir, tgt.f) > 0.35 && V.dot(toPlayerDir, e.f) > 0.65;
      const tof = Math.min(d / 750, 1.2);
      const aimOffset = V.add(
        V.mul(e.r, Math.sin(e.t * 1.4 + e.id) * 26),
        V.mul(e.u, Math.cos(e.t * 1.1 + e.id) * 20)
      );
      let aimPt = V.add(V.madd(tgt.pos, tgt.vel, tof), aimOffset);
      dd = V.norm(V.sub(aimPt, e.pos));

      if (behindPlayer && d < 2200) {
        spd = clamp(pSpd + (d - 750) * 0.22, 130, 360);
        if (d < 650 && V.len(e.vel) > pSpd + 15) {
          aimPt = [tgt.pos[0], tgt.pos[1] + 220, tgt.pos[2]];
          dd = V.norm(V.sub(aimPt, e.pos));
        }
      } else if (e.isX40) {
        const turnNeed = V.angle(V.norm(e.vel), dd);
        const turnRatio = clamp((turnNeed - 20 * D2R) / (100 * D2R), 0, 1);
        spd = d > 2400 ? (350 - 110 * turnRatio) : (275 - 60 * turnRatio);
      } else {
        spd = d > 2500 ? 330 : 245;
      }

      if (e.isX40) {
        const turnNeed = V.angle(V.norm(e.vel), dd);
        const angFactor = clamp((turnNeed - 25 * D2R) / (85 * D2R), 0, 1);
        const closeFactor = clamp((3600 - d) / 2400, 0.35, 1);
        const gFrac = 0.34 + 0.34 * angFactor * closeFactor;
        nmax = Math.max(MISSION55.minG, e.gLimit * gFrac);
      } else {
        nmax = (e.gMax || 9) * 1.15;
      }
    } else if (DIFF.aceBfm && d < 9000) {
      const bfm = aceDogfightBfm(W, e, tgt, rel, d);
      dd = bfm.dd; spd = bfm.spd;
      if (e.isX40) {
        const turnNeed = V.angle(V.norm(e.vel), dd);
        const angFactor = clamp((turnNeed - 20 * D2R) / (80 * D2R), 0, 1);
        nmax = Math.max(MISSION55.minG, e.gLimit * (0.34 + 0.50 * angFactor));
      } else {
        nmax = bfm.nmax;
      }
    } else {
      e.bfmMode = null;
      const tof = Math.min(d / 600, 2.5), lp = V.madd(tgt.pos, tgt.vel, tof);
      dd = V.norm(V.sub(lp, e.pos));
      const wvAmp = e.ace && d < 6000 ? 1.5 : (4 + e.evade * 60);
      const wv = Math.sin(e.t * 0.9 + e.weave) * wvAmp * D2R; dd = rotV(dd, [0, 1, 0], wv);
      spd = e.ace ? 350 : 310;
      // [HARD+ F-Pole 크랭크]: BVR 미사일 발사 직후 무작정 돌진하지 않고 44° 비스듬히 틀어(Crank) 레이더 유도 유지 + 적 미사일 에너지 소모 유도
      if (typeof DIFF !== 'undefined' && DIFF.fpoleCrank && e.mslT > 4.2 && d > 11000 && !e.def) {
        const crankSign = (e.id || 1) % 2 ? 1 : -1;
        dd = rotV(dd, [0, 1, 0], crankSign * 44 * D2R);
        spd = Math.max(spd, 325);
      }
      // [APEX+ 플레이어 약점 압박]: 플레이어가 저속(에너지 고갈)이거나 엔진/레이돔 손상 시 공격 압박 강화
      if (typeof DIFF !== 'undefined' && DIFF.apexAi && tgt === P && P && P.alive) {
        const pSpdNow = V.len(P.vel || ZERO);
        const pWeak = pSpdNow < 165 || !!(P.subsys && ((P.subsys.engL && P.subsys.engL.sev > 0.35) || (P.subsys.radome && P.subsys.radome.dead)));
        if (pWeak && d < 18000) {
          spd += 32;
          nmax = Math.min(e.gLimit || 10, (nmax || 8.5) * 1.08);
        }
      }
      if (e.isX40) {
        nmax = Math.max(MISSION55.minG, e.gLimit * 0.35);
      }
    }
    // [NORMAL+ IR 피격 시 애프터버너 차단]: EASY 제외 NORMAL부터 IR 미사일 회피 중 AB를 꺼서 열신호 감소
    if (typeof DIFF !== 'undefined' && DIFF.irAbCut && e.def && e.def.m && e.def.m.w && e.def.m.w.seek === 'IR') {
      e.ab = false;
      spd = Math.min(spd, 235);
    }
    if (e.m3tgt && d > MISSION3.spread.minD) {
      const SP = MISSION3.spread; let sx = 0, sy = 0, sz = 0;
      for (const o of W.escorts) {
        if (o === e || !o.alive || !o.m3tgt) continue;
        const r = V.sub(e.pos, o.pos), dist = V.len(r); if (dist < 1 || dist > SP.range) continue;
        const k = 1 - dist / SP.range; sx += (r[0] / dist) * k; sy += (r[1] / dist) * k * 0.5; sz += (r[2] / dist) * k;
      }
      if (sx || sy || sz) dd = V.norm(V.add(dd, [sx * SP.gain, sy * SP.gain, sz * SP.gain]));
    }
    // [2-C] 정예 편대(샤힌 / 텐그리) 전용 협동 Drag & Bag 전술 기동 오버라이드
    if ((e.isShaheen || e.isTengri) && e.dragBagRole && tgt === P) {
      const sdDb = getSigDiff();
      const pFwdH = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
      const pRightH = [pFwdH[2], 0, -pFwdH[0]];
      const sideS = e.dragBagSide || 1;
      if (e.dragBagRole === 'DRAG') {
        // 피추격기(Drag): 급기동 대신 완만한 지속 수평 선회로 플레이어의 속도와 시선을 유도·고정
        const curH = V.norm([e.f[0], 0, e.f[2]]) || pFwdH;
        const dragTurn = rotV(curH, [0, 1, 0], -sideS * 34 * D2R);
        dd = V.norm([dragTurn[0], clamp((P.pos[1] - e.pos[1]) / 1800, -0.15, 0.15), dragTurn[2]]);
        spd = 252;
        nmax = Math.min(e.gMax || 8, 5.2);
      } else if (e.dragBagRole === 'BAG') {
        // 여유 편대원(Bag): 고고도(+1500m) 측면 90° 사각지대로 상승 후 급강하 기습
        if (e.dragBagStage === 'SETUP') {
          const perch = [
            P.pos[0] + pRightH[0] * sideS * 1900 - pFwdH[0] * 350,
            clamp(P.pos[1] + 1500, terrainH(P.pos[0], P.pos[2]) + 1200, 9200),
            P.pos[2] + pRightH[2] * sideS * 1900 - pFwdH[2] * 350,
          ];
          dd = V.norm(V.sub(perch, e.pos));
          spd = 335 * clamp(sdDb.powerMul, 0.88, 1.15);
          nmax = DIFF.apexAi ? (e.gMax || 8.5) : ((e.gMax || 8.5) * 1.1);
        } else {
          const diveLead = V.madd(P.pos, P.vel, Math.min(d / 750, 0.95));
          dd = V.norm(V.sub(diveLead, e.pos));
          spd = 365 * clamp(sdDb.powerMul, 0.9, 1.18);
          nmax = DIFF.apexAi ? (e.gMax || 8.5) : ((e.gMax || 8.5) * 1.25);
        }
      }
    }
    if (e.isSubRafale && tgt === W.carrier) {
      // 항모 공습 기동: 해수면 충돌 방지를 위해 거리별 고도를 제어하며 스트레이핑 및 대함 미사일 발사
      const cAim = [tgt.pos[0], d > 2400 ? 420 : 85, tgt.pos[2]];
      dd = d < 650 ? V.norm([e.f[0], 0.55, e.f[2]]) : V.norm(V.sub(cAim, e.pos));
      spd = 305;
      if (e.st.aim120 <= 0 && e.mslT <= -8) e.st.aim120 = 2; // 함재 라팔 대함 타격탄 주기적 재장전
    }
    if (e.arclightJam) {
      e.arclightJam.activeT = Math.max(0, (e.arclightJam.activeT || 0) - dt);
      e.arclightJam.sideLockT = Math.max(0, (e.arclightJam.sideLockT || 0) - dt);
      e.arclightJam.fireDelayT = Math.max(0, (e.arclightJam.fireDelayT || 0) - dt);
      if (e.arclightJam.activeT <= 0 && e.arclightJam.fireDelayT <= 0) {
        e.arclightJam = null;
      }
    }
    const arclightFireBlocked = !!(e.arclightJam && e.arclightJam.fireDelayT > 0);
    if (!e.fcsStall && !e.crippledSpin && !arclightFireBlocked) {
      if (useApexAi) {
        apexFireWeapons(W, e, tgt, rel, d, dt, effEngageRange, rm);
      } else {
        const ang = V.angle(rel, e.f), isAce = !!e.ace;
        const staggerBonus = (typeof DIFF !== 'undefined' && DIFF.staggerSalvo) ? (0.4 + rnd() * 0.8) : 0;
        if ((e.rad.state === 'TWS' || e.rad.state === 'STT' || (e.isSubRafale && tgt === W.carrier)) && d < effEngageRange && d > (isAce ? 2200 : (tgt === W.carrier ? 1400 : 4000)) * rm && e.st.aim120 > 0 && e.mslT <= 0 && ang < 50 * D2R && canSquadFireMissile(W, e, tgt, false)) {
          e.st.aim120--; e.mslT = (isAce ? 6 : 12) + staggerBonus;
          const fox3Key = (e.slot2 && WPN[e.slot2] && WPN[e.slot2].seek === 'ARH') ? e.slot2 : 'aim120';
          const m = launch(W, e, fox3Key, tgt);
          if (tgt === W.carrier) m.pit = true;
          markSquadMissileFired(W, e, tgt);
        }
        if (e.rad.state === 'STT' && d < effEngageRange && d > 4000 * rm && e.st.aim7 > 0 && e.mslT <= 0 && ang < 45 * D2R && canSquadFireMissile(W, e, tgt, false)) {
          e.st.aim7--; e.mslT = 14 + staggerBonus;
          const fox1Key = (e.slot2 && WPN[e.slot2] && WPN[e.slot2].seek === 'SARH') ? e.slot2 : 'aim7';
          launch(W, e, fox1Key, tgt);
          markSquadMissileFired(W, e, tgt);
        }
        if ((e.st.r27et || 0) > 0 && (e.mslEtT || 0) <= 0 && d > 4800 && d < 52000 * rm && ang < 34 * D2R && irLockOK(e, tgt, null, 34, W, 'r27et') && canSquadFireMissile(W, e, tgt, false)) {
          const isLowDiff = typeof DIFF !== 'undefined' && (DIFF.key === 'easy' || DIFF.key === 'normal');
          e.st.r27et--;
          e.mslEtT = isLowDiff ? 24 : (isAce ? 12 : 18);
          launch(W, e, 'r27et', tgt);
          markSquadMissileFired(W, e, tgt);
        }
        if (d < (isAce ? 6500 : 5000) * rm && ang < (isAce ? 35 : 25) * D2R && e.st.aim9 > 0 && e.msl9T <= 0 && irLockOK(e, tgt, null, AI_IR_CONE_DEG) && canSquadFireMissile(W, e, tgt, false)) {
          e.st.aim9--; e.msl9T = (isAce ? 4.5 : 8) + staggerBonus * 0.5;
          const irKey = (e.slot1 && WPN[e.slot1] && WPN[e.slot1].seek === 'IR') ? e.slot1 : 'aim9';
          launch(W, e, irKey, tgt);
          markSquadMissileFired(W, e, tgt);
        }
        if ((!e.isX40 || e.gLimit <= MISSION55.gunEnableG) && d < (isAce ? 1400 : 1000) * rm && ang < (isAce || DIFF.aceBfm ? 7.5 : 4) * D2R) {
          gunFire(W, e, dt, isAce ? 0.014 : 0.005, e.isX40 ? 6 : 4, e.isX40 ? 100 : (isAce ? 85 : 60));
        }
      }
    }
  } else if (e.retreating) {
    if (e.aceRetreat) {
      dd = V.norm([e.retreatSide || 0.35, 0.28, 1]);
      spd = 380;
      nmax = e.gMax || 9;
      e.cmRetreatT = (e.cmRetreatT || 0) - dt;
      if (e.cmRetreatT <= 0 && e.st.cm > 0) {
        e.cmRetreatT = 1.1;
        dropCM(W, e, 2);
      }
    } else {
      dd = V.norm(V.add(V.mul(fwd, -1), [sideV[0] * 0.2, 0.05, sideV[2] * 0.2]));
      spd = 300;
    }
  }
  else {
    let slot = null;
    if (lead && lead.form && e.sta) {
      slot = V.madd(V.madd(lead.pos, fwd, e.sta.fo - lead.form.fo), sideV, e.sta.so - lead.form.so);
      slot[1] = e.sta.y;
    } else if (e.isMpBot || W.isMultiplayer) {
      // 멀티플레이 봇은 타겟 부재/리스폰 대기 중에도 맵 밖으로 직진하지 않고 전장 중앙을 선회 초계
      const ang = (e.t || 0) * 0.18 + (e.mpBotSlot || 0) * 1.1;
      slot = [Math.cos(ang) * 3200, 3200, Math.sin(ang) * 3200];
    } else if (P && P.alive) {
      slot = P.pos;
    } else {
      slot = [0, 3500, 0];
    }
    dd = V.norm(V.sub(slot, e.pos));
    if (V.dist(slot, e.pos) < 400) dd = V.norm([-(slot[2] - e.pos[2]) || 1, 0, (slot[0] - e.pos[0]) || 0]);
    spd = lead ? 250 : 270;
  }
  if (e.arclightJam && e.arclightJam.activeT > 0) {
    const aj = e.arclightJam;
    const ad = aj.aimDir || [0, 0, -1];
    const horizRight = V.norm([ad[2], 0, -ad[0]]) || [1, 0, 0];
    const agl = e.pos[1] - terrainH(e.pos[0], e.pos[2]);
    const climbBias = agl < 900 ? 0.38 : (e.pos[1] > 8500 ? -0.22 : (aj.stage >= 3 ? 0.16 : 0.06));
    const breakDir = V.norm([
      horizRight[0] * (aj.breakSide || 1),
      climbBias,
      horizRight[2] * (aj.breakSide || 1),
    ]);
    const blend = [0.45, 0.72, 0.90, 1.0][clamp((aj.stage || 1) - 1, 0, 3)];
    dd = V.norm(V.add(V.mul(dd, 1 - blend), V.mul(breakDir, blend)));
    spd = Math.max(spd, 295 + (aj.stage || 1) * 18);
    nmax = Math.max(nmax, (e.gMax || 9) * (aj.breakGMul || 0.85));
  }
  flyAI(e, dd, spd, nmax, dt);
}
function stepMission(W, dt) {
  if (W.mission === 5.5 || W.mission === 5.6) return;
  if (W.mission === 2) return stepMission2(W, dt);
  if (W.mission === 3 && typeof stepMission10 === 'function') return stepMission10(W, dt);
  if (W.mission === 4) return stepMission3Fleet(W, dt);
  if (W.mission === 5) return stepMission3(W, dt);
  if (W.mission === 6) return stepMission4(W, dt);
  if (W.mission === 6.5) return stepMission55(W, dt);
  if (W.mission === 7) return stepMission6(W, dt);
  if (W.mission === 8) return stepMission7(W, dt);
  if (W.mission === 9 && typeof stepMission8 === 'function') return stepMission8(W, dt);
  if (W.mission === 10 && typeof stepMission9 === 'function') return stepMission9(W, dt);
  if (W.mission === 12 || W.mission === 13) return; // weapons.js stepWorld에서 틱당 1회 실행
  const P = W.player;
  if (W.phase === 'TAKEOFF' && P.pos[1] - terrainH(P.pos[0], P.pos[2]) > 150 && V.len(P.vel) > 110) {
    W.phase = 'INTERCEPT'; msg(W, 'INTERCEPT: 폭격기 4기를 모두 격추하라 (호위기 2기 주의)', 6);
  }
  const alive = W.bombers.filter((b) => b.alive);
  if (W.phase === 'INTERCEPT' && alive.length === 0 && !W.over) {
    for (const e of W.escorts) if (e.alive && e.retreatIn == null && !e.retreating) e.retreatIn = MISSION1_WAVES.retreatDelay;   // 남은 호위기는 일정 시간 뒤 철수
    if (W.wave < W.waveMax) {
      const clearedWave = W.wave;
      W.wave++; spawnWave(W, W.opt || {}, W.wave);
      const WV = (typeof getMission1WaveSpec === 'function') ? getMission1WaveSpec() : MISSION1_WAVES;
      if (W.wave === 2) msg(W, 'WAVE 2: 폭격기 4기 + 호위기 4기 접근 중 (' + Math.round(WV.w2.range / 1000) + 'km) - 기지에 착륙해 보급을 받을 수 있다', 8);
      else msg(W, 'WAVE 3: 초고속 폭격기 2기 (' + Math.round(WV.w3.range / 1000) + 'km, 마하 ' + WV.w3.mach0 + '에서 시작해 마하 ' + WV.w3.mach1 + '까지 가속) - 서둘러라', 8);
      call(W, 'WAVE ' + W.wave, '#ff5');
      if (typeof saveCheckpoint === 'function') saveCheckpoint(W, `WAVE ${clearedWave} 폭격기 격추 완료`);
    } else { W.phase = 'CLEAR'; msg(W, '마지막 파 격추 - MISSION 1 CLEAR', 10); }
  }
  let retMsg = false;
  for (const e of W.escorts) if (e.alive && e.retreatIn > 0) { e.retreatIn -= dt; if (e.retreatIn <= 0) { e.retreating = true; retMsg = true; } }
  if (retMsg) msg(W, '적 호위기 철수 개시', 3);
  // 추락 중인 폭격기는 기지에 도달해도 폭격하지 못한다
  if (!W.over && W.phase !== 'CLEAR') for (const b of alive) if (!(b.crippledSpin || b.fcsStall || b.flameout) && Math.hypot(b.pos[0], b.pos[2]) < 3500) {
    W.over = 'FAIL'; W.deathCause = '폭격기가 기지에 도달 (임무 실패)'; msg(W, W.deathCause, 20); break;
  }
  if (W.phase === 'CLEAR' && !W.over) W.over = 'CLEAR';
}



// =====================================================================
// 미션 3: 편대 교전 -> 퇴각(추격기) -> 기지 착륙 접근으로 순간이동 -> 착륙
// =====================================================================
function stepMission3(W, dt) {
  const P = W.player, R = MISSION3.retreat;
  if (W.phase === 'COMBAT' && !W.escorts.some((e) => e.alive && e.m3tgt)) startRetreat(W);
  else if (W.phase === 'RETREAT' && P.alive && Math.hypot(P.pos[0] - R.x, P.pos[2] - R.z) < R.radius) teleportToBase(W);
  if (W.phase === 'CLEAR' && !W.over) W.over = 'CLEAR';
}
// 적기 8기 전멸 -> 퇴각 페이즈: 서쪽 RETREAT 지점 표시 + 추격기 4기(사이드와인더만)를 내 정후방 12km에 스폰
function startRetreat(W) {
  W.phase = 'RETREAT';
  const P = W.player, C = MISSION3.pursuer, hz = V.len([P.vel[0], 0, P.vel[2]]) > 20 ? V.norm([P.vel[0], 0, P.vel[2]]) : V.norm([P.f[0], 0, P.f[2]]);
  const hr = [hz[2], 0, -hz[0]], n = C.mix.length, spd = Math.max(V.len(P.vel), 250);
  for (let i = 0; i < n; i++) {
    const pos = V.madd(V.madd(P.pos, hz, -C.dist), hr, (i - (n - 1) / 2) * C.spacing);
    pos[1] = Math.max(P.pos[1], terrainH(pos[0], pos[2]) + 800);
    const rCode = typeof resolveEnemyCodeForWorld === 'function' ? resolveEnemyCodeForWorld(W, C.mix[i], { slotIdx: i, waveKey: 'm3_retreat' }) : C.mix[i];
    const e = mkEscort(rCode, pos, 0, hz);
    e.vel = V.mul(hz, spd); e.hfwd = hz; e.hside = hr; e.hunt = true; e.pursuer = true; e.hpMax = e.hp;
    e.st = { aim120: 0, aim7: 0, aim9: 0, gun: e.st.gun, cm: e.st.cm };   // 미사일 없음, 기총만(호위기 기본 탄수)
    if (rCode !== '16' && ENEMY_TYPES[rCode]) e.gMax = ENEMY_TYPES[rCode].g;
    if (i === 0) {
      e.isFlightLead = true;
      e.callsign = ((ENEMY_TYPES[rCode] && ENEMY_TYPES[rCode].name) || rCode) + ' [LEAD]';
    }
    W.escorts.push(e);
  }
  call(W, 'RETREAT', '#ff5');
  msg(W, '적기 전멸 - 서쪽 RETREAT 지점으로 이탈하라! 후방 ' + (C.dist / 1000) + 'km에 추격기 ' + n + '기 (미사일 없이 기총만 장착)', 8);
  if (typeof saveCheckpoint === 'function' && (!W.checkpoint || !W.checkpoint.saved)) saveCheckpoint(W, '퇴각 페이즈 진입');
}
// RETREAT 지점 도달 -> 기지 근처(활주로 정렬 접근 경로)로 강제 순간이동, 연료 land.fuel lb. 추격기와 비행 중인 탄/기만체는 제거한다.
function teleportToBase(W) {
  const P = W.player, L = MISSION3.land, f = V.norm([0, -0.04, 1]), r = [1, 0, 0];
  P.pos = L.pos.slice(); P.f = f; P.r = r; P.u = V.cross(f, r); P.vel = V.mul(f, L.speed); P.w = [0, 0, 0];
  P.fuel = L.fuel; P._fuelMsg = 0; P.gear = false; P.thr = 0.5; P.onGround = false;
  W.escorts = W.escorts.filter((e) => !e.pursuer);
  W.missiles = []; W.bullets = []; W.decoys = []; W.rwr = []; W.link = {};
  for (const w of W.wingmen) if (w.alive) {   // 윙맨도 내 편대 슬롯으로 함께 이동
    const s = WINGMAN.slots[w.idx % WINGMAN.slots.length];
    w.pos = V.add(P.pos, [s[0], s[2], s[1]]); w.vel = P.vel.slice(); w.f = P.f.slice(); w.r = P.r.slice(); w.u = P.u.slice(); w.w = [0, 0, 0]; w.tgt = null; w.rad = { state: 'NONE', t: 0, lost: 0 };
  }
  P.radar = { mode: 'RWS', tgt: null, tracks: {}, timer: 0, sttSet: [] };
  W.tpAt = W.t; W.phase = 'LANDING';
  call(W, 'RETREAT OK', '#7dff8a');
  msg(W, '퇴각 완료 - 기지 접근 중, 연료 ' + L.fuel + 'lb! 기어를 내리고 착륙하라 (강하율 ' + LAND_LIM.maxSink + 'm/s 이하)', 8);
}

// =====================================================================
// 미션 2: 대공망 (AAG + SAM) 제압  — docs 02 §4 미션2, 04 §4
// =====================================================================
function stepMission2(W, dt) {
  const P = W.player;
  if (W.phase === 'TAKEOFF' && P.pos[1] - terrainH(P.pos[0], P.pos[2]) > 150 && V.len(P.vel) > 110) {
    const sams = W.ground.filter((g) => g.kind === 'sam').length, aags = W.ground.filter((g) => g.kind === 'aag').length;
    W.phase = 'STRIKE'; msg(W, `STRIKE: 대공망(SAM ${sams} / AAG ${aags})을 모두 파괴하라 - 무장이 떨어지면 기지에 착륙해 보급을 받을 수 있다`, 7);
  }
  // SAM이 reinforce.trigger기 이상 파괴되면(1회) 증원 전투기 편대 출격 - 적도 가만히 당하지만은 않는다.
  if (W.phase === 'STRIKE' && !W.m2Reinf && W.ground.filter((g) => g.kind === 'sam' && !g.alive).length >= MISSION2.reinforce.trigger) {
    W.m2Reinf = true; spawnMission2Reinforcement(W);
    if (typeof saveCheckpoint === 'function' && (!W.checkpoint || !W.checkpoint.saved)) saveCheckpoint(W, 'SAM 2기 파괴 완료');
  }
  const alive = W.ground.filter((g) => g.alive).length;
  if (W.phase === 'STRIKE' && alive === 0) { W.phase = 'CLEAR'; msg(W, '대공망 제압 완료 - MISSION 2 CLEAR', 10); }
  // (무장 소진 FAIL은 없다: 기지에 착륙하면 보급으로 다시 채울 수 있다. 연료가 바닥나거나 격추되면 그쪽 판정으로 끝난다.)
  if (W.phase === 'CLEAR' && !W.over) W.over = 'CLEAR';
}
// 증원 편대: 플레이어 현재 진행방향 기준 전방 dist(m)에 횡대(spacing m)로 스폰해 즉시 교전(hunt)한다. 무장은 mkEscort 기본값(AIM-120 2 + AIM-9 4 + 기총 400) 그대로.
function spawnMission2Reinforcement(W) {
  const P = W.player, C = MISSION2.reinforce;
  const hz = V.len([P.vel[0], 0, P.vel[2]]) > 20 ? V.norm([P.vel[0], 0, P.vel[2]]) : V.norm([P.f[0], 0, P.f[2]]);
  const hr = [hz[2], 0, -hz[0]], n = C.mix.length, back = V.mul(hz, -1);
  for (let i = 0; i < n; i++) {
    const pos = V.madd(V.madd(P.pos, hz, C.dist), hr, (i - (n - 1) / 2) * C.spacing);
    pos[1] = Math.max(P.pos[1], terrainH(pos[0], pos[2]) + 800);
    const rCode = typeof resolveEnemyCodeForWorld === 'function' ? resolveEnemyCodeForWorld(W, C.mix[i], { slotIdx: i, waveKey: 'm2_reinf' }) : C.mix[i];
    const e = mkEscort(rCode, pos, i % 2 ? 1 : -1, back);   // back(플레이어 쪽) 방향으로 접근
    e.hfwd = back; e.hside = hr; e.hunt = true; e.hpMax = e.hp; e.m2reinf = true;
    if (rCode !== '16' && ENEMY_TYPES[rCode]) e.gMax = ENEMY_TYPES[rCode].g;
    if (i === 0) {
      e.isFlightLead = true;
      e.callsign = ((ENEMY_TYPES[rCode] && ENEMY_TYPES[rCode].name) || rCode) + ' [LEAD]';
    }
    W.escorts.push(e);
  }
  call(W, 'ENEMY REINFORCEMENT', '#f55');
  msg(W, 'SAM ' + MISSION2.reinforce.trigger + '기 파괴 - 적 증원 편대(F-15 x2 + F-16 x2)가 전방에서 출격!', 7);
}

function stepGround(W, dt) {   // ai.js: AAG / SAM 사이트 + SAM 미사일
  const P = W.player;
  // kind==='silo'는 반격하지 않는 정적 목표물이라 둘 다 건너뛴다(그 외 kind가 생겨도 안전하게 무시).
  for (const g of W.ground) {
    if (!g.alive) continue;
    if (g.friendly) {
      if (g.kind === 'sam') { g.state = 'IDLE'; g.lockT = 0; }
      continue;
    }
    if (g.kind === 'aag') aiAag(W, g, dt);
    else if (g.kind === 'sam') aiSam(W, g, dt);
  }
  // 스텔스 모드(무장창 닫힘) 상태에서는 지상 SAM이 플레이어를 락온할 수 없도록 즉시 해제
  if (P && P.alive && typeof isStealthAc === 'function' && isStealthAc(P) && !(P.bayOpenT > 0)) {
    for (const g of W.ground) {
      if (g.alive && !g.friendly && g.kind === 'sam' && isStealthBlocked(g, P)) {
        g.state = 'IDLE'; g.lockT = 0;
      }
    }
  }
  for (const s of W.sams) if (s.alive) stepSamMissile(W, s, dt);
}

// =====================================================================
// 미션 4: 협곡 침투 (제한고도 + 고도제한 요격망) — docs 13 §2 미션4 변형
// =====================================================================
function stepMission4(W, dt) {
  const P = W.player;
  if (W.phase === 'CANYON' && W.silo && !W.silo.alive) {
    W.phase = 'RETREAT'; msg(W, '사일로 파괴 확인 - 협곡을 빠져나가라(제한고도 유지)', 7);
  } else if (W.phase === 'RETREAT' && P.pos[2] < MISSION4.entryDist - 300) {
    // 클리어 판정: 지상 아군 손실률에 따라 에이스전 컷신으로 분기 (해당 없으면 그대로 클리어)
    const ace = aceBranch(W);
    if (ace) startCutscene(W, ace); else W.phase = 'CLEAR';
  } else if (W.phase === 'ACE') {
    const aceAlive = W.escorts.some((e) => e.alive && e.ace);
    if (!aceAlive) {
      if (W.aceKey && unlockAce(W.aceKey)) {
        W.unlocked = W.aceKey;
        const acInfo = AIRCRAFT[W.aceKey];
        const aceMeta = ACES[W.aceKey];
        call(W, `ACE UNLOCKED: ${acInfo ? acInfo.name : W.aceKey.toUpperCase()}`, '#ffd24a');
        msg(W, `에이스 격추 · 기체 즉시 해금 완료: ${acInfo ? acInfo.name : W.aceKey} (${aceMeta ? aceMeta.callsign : ''})`, 8);
      }
      beginMission55Transition(W, W.aceKey || 'su57');
      return;
    } else if (W.aceKey === 'su57') {
      // [Su-57 에이스전] R-36 ICBM 대기권 재진입 2분 30초(150초) 타임어택
      if (W.icbmTimer == null) W.icbmTimer = MISSION4.su57TimeLimit || 150;
      const prevT = W.icbmTimer;
      W.icbmTimer = Math.max(0, W.icbmTimer - dt);
      const curT = W.icbmTimer;
      if (prevT > 120 && curT <= 120) {
        call(W, 'ICBM RE-ENTRY: 2 MIN REMAINING', '#fa4');
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'icbm120', true);
      } else if (prevT > 90 && curT <= 90) {
        call(W, 'ICBM RE-ENTRY: 1 MIN 30 SEC', '#fa4');
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'icbm90', true);
      } else if (prevT > 60 && curT <= 60) {
        call(W, 'WARNING — ICBM RE-ENTRY: 1 MIN!', '#f44');
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'icbm60', true);
      } else if (prevT > 30 && curT <= 30) {
        call(W, 'DANGER — ICBM RE-ENTRY: 30 SEC!!', '#f44');
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'icbm30', true);
      } else if (prevT > 10 && curT <= 10) {
        call(W, 'CRITICAL — ICBM RE-ENTRY: 10 SEC!!', '#ff2222');
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'icbm10', true);
      } else if (curT <= 0 && !W.over) {
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'icbm0', true);
        if (typeof startIcbmFailCutscene === 'function') startIcbmFailCutscene(W);
        else { W.over = 'FAIL'; W.deathCause = '시간 초과: R-36 ICBM 대기권 재진입 (아군 사령부 핵 피격)'; }
        return;
      }
// stepMission4 내부의 `} else if (P.alive) {` 블록을 아래 코드로 교체하세요.
    } else if (P.alive) {
      // [Su-35S / F-22A 에이스전] 후방 15km 아군 방공포대 라인 도주 및 5초간의 대공 사격 연출
      const escapeZ = MISSION4.aceEscapeZ != null ? MISSION4.aceEscapeZ : (MISSION4.entryDist - 300 - 15000);
      if (!W.aceEscapeSeq && P.pos[2] <= escapeZ) {
        W.aceEscapeSeq = true;
        W.aceEscapeT = 5.0; // 5초 연출 타이머
        W.aceEscaped = true;
        W.god = true;       // 연출 중 플레이어 무적 처리

        const hv = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, -1];
        const hr = [hv[2], 0, -hv[0]];

        for (const m of W.missiles) if (m.owner !== P) m.lost = true;
        for (const e of W.escorts) {
          if (e.alive && e.ace) {
            e.pos = V.add(V.madd(P.pos, hv, 900), [hr[0] * 180, 140, hr[2] * 180]);
            e.vel = V.mul(hv, 320);
            e.f = hv.slice();
            e.retreating = true;
            e.aceRetreat = true;
            e.hunt = false;
            e.retreatSide = 0.45;
            dropCM(W, e, 3);
          }
        }
        call(W, 'FRIENDLY AA BARRAGE — ACE BREAKING OFF!', '#7dff8a');
        msg(W, '아군 방공망 진입! 전방의 대공포대들이 일제히 대공 사격을 개시하며 에이스기가 급선회해 도주합니다!', 5);
      }

      if (W.aceEscapeSeq) {
        W.aceEscapeT -= dt;
        const ace = W.escorts.find((e) => e.alive && e.ace);
        const hv = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, -1];
        const skyTarget = ace ? ace.pos : V.add(V.madd(P.pos, hv, 1200), [0, 350, 0]);

        for (const aag of W.allies) {
          if (!aag.alive || !aag.isFriendlyAA) continue;
          if (V.dot(V.sub(aag.pos, P.pos), hv) < -200) {
            aag.pos[0] = P.pos[0] + rsym(900);
            aag.pos[2] = P.pos[2] + hv[2] * (600 + rnd() * 1800);
            aag.pos[1] = terrainH(aag.pos[0], aag.pos[2]) + 2;
          }
          aag.gunAcc = (aag.gunAcc || 0) + 28 * dt;
          while (aag.gunAcc >= 1) {
            aag.gunAcc -= 1;
            const gunPos = [aag.pos[0], aag.pos[1] + 4, aag.pos[2]];
            const d = V.dist(skyTarget, gunPos);
            const aimVec = V.add(V.sub(skyTarget, gunPos), [rsym(d * 0.08), 80 + rnd() * 180, rsym(d * 0.08)]);
            const aimDir = V.norm(aimVec);
            W.bullets.push({
              pos: gunPos,
              vel: V.mul(aimDir, AAG.muzzle),
              t: 0, side: 0, dmg: 0, isDu: true, alive: true, life: 4.5
            });
          }
        }

        if (W.aceEscapeT <= 0) {
          W.aceEscapeSeq = false;
          W.phase = 'CLEAR';
          msg(W, '에이스 추적 포기 확인 — MISSION 6 CLEAR (단, 미격추로 에이스 기체 해금 제외)', 10);
        }
      }
    }
  }if (W.phase === 'CLEAR' && !W.over) W.over = 'CLEAR';

  // 사일로가 아직 살아있을 때 공대지 타격 수단(재고 + 현재 비행 중인 탄)이 모두 0이면 무장 소진 실패
  if (W.phase === 'CANYON' && W.silo && W.silo.alive && !W.over) {
    const st = P.st;
    const hasAmmo =
      (st.bomb || 0) > 0 ||
      (st.sdb || 0) > 0 ||      // GBU-39 SDB 및 GBU-31 JDAM
      (st.agm || 0) > 0 ||      // AGM-65 및 KAB-500
      (st.kh59 || 0) > 0 ||
      (st.kh69 || 0) > 0 ||     // Kh-69 스텔스 순항미사일
      (st.kh29 || 0) > 0 ||
      (st.kh31p || 0) > 0 ||    // Kh-31P 및 AGM-88G AARGM-ER
      (st.admm || 0) > 0 ||     // CFA-44 ADMM (또는 재장전 대기 중 P.hasAdmm)
      P.hasAdmm ||
      P.hasMpbm ||
      (st.mpbm || 0) > 0 ||
      P.hasTls ||
      P.hasRailgun ||
      (st.c105 || 0) > 0 ||
      (st.c40 || 0) > 0 ||
      (st.kh47 || 0) > 0 ||     // Kh-47M2 킨잘
      (st.gun || 0) > 0;

    const inFlight =
      W.bombs.length > 0 ||
      (W.sdbs && W.sdbs.length > 0) ||
      W.agms.length > 0 ||
      W.kh59s.length > 0 ||
      (W.kh69s && W.kh69s.length > 0) ||
      W.kh29s.length > 0 ||
      (W.kh31ps && W.kh31ps.length > 0) ||
      (W.admms && W.admms.length > 0) ||
      (W.mpbms && W.mpbms.length > 0) ||
      (W.kh47s && W.kh47s.length > 0) ||
      W.bullets.some((b) => b.side === 0);

    if (!hasAmmo && !inFlight) {
      W.over = 'FAIL';
      W.deathCause = '공대지 무장 소진 (사일로 파괴 불가)';
    }
  }
} // <--- 여기서 stepMission4가 닫혀야 합니다!

// AAG 사격 가능 여부: 포구에서 표적까지 시선을 50m 간격으로 촘촘히 검사한다 (hasLOS는 1.5km 간격이라 가까운 능선을 놓쳐,
// 시선이 트였다고 보고 쏜 탄이 곧바로 지형에 맞아 사라지는 문제가 있었다).
function aagClearShot(g, tp) {
  const a = [g.pos[0], g.pos[1] + 3, g.pos[2]], dv = V.sub(tp, a), len = V.len(dv), n = Math.min(120, Math.max(2, Math.ceil(len / 50)));
  for (let i = 1; i < n; i++) { const t = i / n; if (a[1] + dv[1] * t < terrainH(a[0] + dv[0] * t, a[2] + dv[2] * t) + 1) return false; }
  return true;
}
// ----- AAG: 리드(중력 보정) 예측사격 + 버스트 + 산포. 직선 비행은 잘 맞고 기동하면 빗나간다 (docs 02 §4) -----
function aiAag(W, g, dt) {
  if (typeof isTestCeasefire === 'function' && isTestCeasefire(W)) { g.burstT = 0; g.gunAcc = 0; return; }
  const rm = DIFF.rangeMul || 1;
  const isCiws = !!g.isShCiws && typeof CIWS !== 'undefined';
  const isFlak = !!g.isChandAag;
  const aagEra = (!isCiws && !isFlak && typeof resolveAagProfileForWorld === 'function') ? resolveAagProfileForWorld(W) : null;
  let maxR = isCiws ? CIWS.range * rm : (aagEra ? aagEra.range : AAG.range) * rm;
  let minR = isCiws ? 80 : AAG.minRange;
  let P = pickEnemyAirTarget(W, g, maxR, 'aag');
  if (!P || !P.alive) return;
  let tgt = P, tgtVel = P.vel || ZERO;
  // 스톤헨지 엄호 CIWS: 사거리 내 플레이어 미사일/유도폭탄 요격 최우선
  if (isCiws) {
    let bestM = null, bestMD = CIWS.mslRange || maxR;
    const incoming = [
      ...(W.agms || []), ...(W.kh59s || []), ...(W.kh69s || []),
      ...(W.kh29s || []), ...(W.kh31ps || []), ...(W.ashms || []),
      ...(W.sdbs || []), ...(W.admms || []), ...(W.mpbms || []),
    ];
    for (const m of incoming) {
      if (!m || !m.alive) continue;
      const dm = V.dist(m.pos, g.pos);
      if (dm < bestMD && dm >= 60) { bestMD = dm; bestM = m; }
    }
    if (bestM) { tgt = bestM; tgtVel = bestM.vel || ZERO; }
  }
  const rel = V.sub(tgt.pos, g.pos), d = V.len(rel);
  if (d > maxR || d < minR || (tgt === P && !aagClearShot(g, tgt.pos))) { g.burstT = 0; g.gunAcc = 0; return; }
  // 광학 위장 표적: 육안 조준 대공포는 육안 규칙(8km 밖 불가)
  if (tgt.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(g.pos, tgt).eye) { g.burstT = 0; g.gunAcc = 0; return; }
  if (g.pauseT > 0) { g.pauseT -= dt; return; }
  const burstOn = isCiws ? CIWS.burstOn : isFlak ? AAG.burstOn * 0.85 : AAG.burstOn;
  const burstOff = isCiws ? CIWS.burstOff : isFlak ? AAG.burstOff * 1.45 : AAG.burstOff;
  const rate = isCiws ? CIWS.rate * 0.72 : isFlak ? AAG.rate * 0.55 : (aagEra ? aagEra.rate : AAG.rate);
  const muz = isCiws ? CIWS.muzzle : AAG.muzzle;
  const aaDisp = (tgt === P && typeof DIFF !== 'undefined' && DIFF.aaDispMul) ? DIFF.aaDispMul : 1.0;
  const sigma = (isCiws ? (tgt === P ? CIWS.sigma : CIWS.sigmaMsl) : (aagEra ? aagEra.sigma : AAG.sigma)) * aaDisp;
  const dmg = isCiws ? CIWS.dmg : isFlak ? AAG.dmg * 1.25 : (aagEra ? aagEra.dmg : AAG.dmg);
  const life = isCiws ? CIWS.life : AAG.life;
  g.burstT += dt;
  if (g.burstT > burstOn) { g.burstT = 0; g.pauseT = burstOff; g.gunAcc = 0; return; }
  g.gunAcc += rate * dt;
  while (g.gunAcc >= 1) {
    g.gunAcc -= 1;
    const tof = d / muz, lead = V.madd(tgt.pos, tgtVel, tof); lead[1] += 0.5 * G0 * tof * tof;   // 탄도 낙하 보정
    const s = sigma * d, dir = V.norm(V.add(V.sub(lead, g.pos), [rsym(s), rsym(s), rsym(s)]));
    W.bullets.push({ pos: [g.pos[0], g.pos[1] + 3, g.pos[2]], vel: V.mul(dir, muz), t: 0, side: 1, dmg, isCiws, alive: true, life, src: g.callsign || (isCiws ? 'CIWS' : 'AAG 대공포') });
  }
}

// ----- SAM 사이트: IDLE → SEARCH(탐지) → LOCK(록온, 난이도별 경고 시간) → 발사 (docs 02 §4, 04 §4.5) -----
// 록온 해제 조건: 지형 차폐(LOS), 저고도(AGL <= minAGL), PD 노칭(시선 속도 폭 이내), ACE+ 대레이더 미사일 회피 EMCON 소등
function samAnt(g) { return [g.pos[0], g.pos[1] + SAM.antennaH, g.pos[2]]; }
function aiSam(W, g, dt) {
  if (typeof isTestCeasefire === 'function' && isTestCeasefire(W)) {
    g.state = 'IDLE'; g.lockT = 0; g.samTgt = null;
    return;
  }
  g.reloadT = Math.max(0, g.reloadT - dt);
  g.emconOffT = Math.max(0, (g.emconOffT || 0) - dt);
  g.emconCdT = Math.max(0, (g.emconCdT || 0) - dt);
  g.rtick -= dt; if (g.rtick > 0) return; g.rtick += 0.1;
  if (g.emconOffT > 0) {
    g.state = 'IDLE'; g.lockT = 0; g.samTgt = null;
    return;
  }
  const ant = samAnt(g), rm = DIFF.rangeMul || 1;
  // ACE+ 통합방공망 EMCON: 대레이더 미사일이 18km 이내로 접근하면 4.5~6.5초간 레이더 긴급 소등 (24초 쿨다운)
  if (typeof DIFF !== 'undefined' && DIFF.iadsEmcon && g.emconCdT <= 0 && (g.state === 'SEARCH' || g.state === 'LOCK')) {
    let armThreat = false;
    for (const m of (W.kh31ps || [])) {
      if (!m.alive || m.owner === g) continue;
      const dm = V.dist(m.pos, ant);
      if (dm > 18000) continue;
      const spdM = V.len(m.vel);
      if (m.target === g || m.tgt === g || (spdM > 50 && V.dot(V.mul(m.vel, 1 / spdM), V.norm(V.sub(ant, m.pos))) > 0.86)) {
        armThreat = true;
        break;
      }
    }
    if (armThreat) {
      g.emconOffT = 4.5 + rnd() * 2.0;
      g.emconCdT = 24.0;
      g.state = 'IDLE';
      g.lockT = 0;
      g.samTgt = null;
      msg(W, '적 SAM 포대 대레이더 미사일 탐지 — 레이더 긴급 소등 EMCON', 2.5);
      return;
    }
  }
  const samProf = typeof resolveSamProfileForWorld === 'function' ? resolveSamProfileForWorld(W) : null;
  const sSearchR = samProf ? samProf.searchRange : SAM.searchRange;
  const sLockR = samProf ? samProf.lockRange : SAM.lockRange;
  const sMinR = samProf ? samProf.minRange : SAM.minRange;
  const sMinAgl = samProf ? samProf.minAGL : SAM.minAGL;
  const sLockTime = samProf ? samProf.lockTime : SAM.lockTime;
  const P = pickEnemyAirTarget(W, g, sLockR * rm, 'sam');
  if (!P || !P.alive) { g.state = 'IDLE'; g.samTgt = null; return; }
  if (g.samTgt && g.samTgt !== P) { g.lockT = 0; }
  g.samTgt = P;
  if (g.blockT > 0) {
    g.blockT = Math.max(0, g.blockT - 0.1);
    g.state = 'IDLE'; g.lockT = 0;
    return;
  }
  const rel = V.sub(P.pos, ant), d = V.len(rel), agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
  let det = d < (g.state === 'LOCK' ? sLockR * rm * 1.1 : sSearchR * rm) && hasLOS(ant, P.pos);
  // 광학 위장 표적: 레이더 규칙(6km 밖 탐지·락온 불가)
  if (det && P.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(ant, P).radar) det = false;
  if (det && d > 3000) { // PD 노칭: 시선 방향 속도 성분이 도플러 게이트 이내면 즉시 완전 소실
    const rr = rangeRate(ant, ZERO, P.pos, P.vel);
    if (Math.abs(rr) <= 28) {
      g.state = 'IDLE'; g.lockT = 0; g.blockT = 2.6; g.zeroT = 0;
      return;
    }
  }
  const iepwsBlocked = typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(ant, P);
  const canLock = !iepwsBlocked && det && d < sLockR * rm && agl > sMinAgl && g.stock >= 0;
  const ewBeaconMul = (typeof getEwBeaconSamDelayMul === 'function') ? getEwBeaconSamDelayMul(W, P) : 1.0;
  const effLockT = sLockTime * ((typeof DIFF !== 'undefined' && DIFF.samLockMul) || 1.0) * ewBeaconMul;
  if (det) {
    g.lost = 0;
    if (g.state === 'IDLE') g.state = 'SEARCH';
    if (g.state === 'SEARCH' && canLock && (g.stock > 0)) { g.state = 'LOCK'; g.lockT = 0; }
    else if (g.state === 'LOCK') {
      if (!canLock) { g.lost = 0.1; g.lockT = 0; g.state = 'SEARCH'; }   // 저고도/사거리 이탈 -> 록온 해제
      else {
        g.lockT += 0.1;
        if (g.lockT >= effLockT && g.reloadT <= 0 && g.stock > 0 && d > sMinR) launchSam(W, g, P);
      }
    }
  } else {
    g.lost += 0.1;
    if (g.state === 'LOCK' && g.lost > 0.6) { g.state = 'SEARCH'; g.lockT = 0; }
    if (g.lost > 3) { g.state = 'IDLE'; g.lockT = 0; }
  }
}
function launchSam(W, g, P) {
  const samProf = typeof resolveSamProfileForWorld === 'function' ? resolveSamProfileForWorld(W) : null;
  const effReload = (samProf ? samProf.reload : SAM.reload) * ((typeof DIFF !== 'undefined' && DIFF.samReloadMul) || 1.0);
  if (typeof isTestCeasefire === 'function' && isTestCeasefire(W)) { g.reloadT = effReload; return; }
  // 발사 방향: 표적 방향 + 상향 보정. 상향은 거리에 비례(가까우면 거의 직선, 멀면 높이)해서 근접 발사 때 시커 시야각을 벗어나지 않게 한다.
  // 발사대 바로 앞 지형은 아래 stepSamMissile의 전방 지형 회피가 비행 중 계속 감시해 넘는다.
  const ant = samAnt(g), dd = V.dist(P.pos, ant), dir = V.norm(V.add(V.norm(V.sub(P.pos, ant)), [0, clamp(dd / 12000, 0.05, 0.6), 0]));
  const samMslObj = { id: ++_id, site: g, tgt: P, pos: [ant[0], ant[1] + 2, ant[2]], vel: V.mul(dir, 60), t: 0, tick: 0.1, alive: true, lost: false, active: false, radiating: P === W.player, supT: 0, zeroP: 0, trail: [], la: 0 };
  if (samProf && samProf.mslSpec) samMslObj.w = samProf.mslSpec;
  W.sams.push(samMslObj);
  g.stock--; g.reloadT = effReload; W.stats.samLaunched = (W.stats.samLaunched || 0) + 1;
  if (W.stats && W.stats.enemySamFired) W.stats.enemySamFired.groundSam++;
  const samTag = (samProf && samProf.mslSpec && samProf.mslSpec.name) ? samProf.mslSpec.name : 'SAM';
  msg(W, P === W.player ? `${samTag} 발사!` : `${samTag} 발사! — 표적 ${P.code || '아군기'}`, 2);
}
// ----- SAM 미사일: 비례항법, 근접신관 + RNG 파편 피해 (docs 04 §4) -----
function stepSamMissile(W, s, dt) {
  const P = W.player, w = s.w || WPN.sam, g = s.site;
  if (!s.orig) s.orig = s.tgt;
  const orig = s.orig;
  const isMslTgt = !!(orig && (
    orig.type === 'ashm' || orig.type === 'kh47' || orig.type === 'kh31p' ||
    orig.type === 'kh69' || orig.type === 'jassm' || orig.type === 'cruise' ||
    orig.type === 'sdb' || orig.type === 'agm' || orig.type === 'kh59' || orig.type === 'kh29' ||
    orig.isIncomingOrd
  ));
  const isKinzhalTgt = !!(orig && orig.type === 'kh47');
  const effFov = isMslTgt ? Math.max(w.mslFov || 45, 45) : w.fov;
  const effGmax = isMslTgt ? Math.max(w.mslGmax || 42, isKinzhalTgt ? 68 : 42) : w.gmax;
  const effTurn = isMslTgt ? Math.max(w.mslTurn || 55, isKinzhalTgt ? 88 : 55) : w.turn;

  s.t += dt; s.tick -= dt; const doTick = s.tick <= 0; if (doTick) s.tick += 0.1;
  let spd = V.len(s.vel); let dir = V.mul(s.vel, 1 / spd); const p0 = s.pos.slice();
  let tp = null, tv = null; s.la = 0;

  if (!s.lost && orig && typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(s.pos, orig)) {
    // 특전 기체 IEPWS 가동 시 지대공/함대공 SAM도 예외 없이 즉시 락온 및 유도 완전 차단 (HOJ 전환 없음)
    s.lost = true;
    s.radiating = false;
  }
  // 광학 위장 표적: 비행 중 SAM 시커(레이더 유도는 레이더 규칙 / IR은 육안 규칙)가 현재 거리에서 볼 수 없으면 유도 상실
  if (!s.lost && orig && orig.cloaked && s.tgt === orig && typeof cloakVisibility === 'function') {
    const cvS = cloakVisibility(s.pos, orig);
    if (!(w.seek === 'IR' ? cvS.eye : cvS.radar)) { s.lost = true; s.radiating = false; }
  }
  if (!s.lost) {
    if (!orig || !orig.alive) {
      s.lost = true;
    } else if (s.tgt !== orig && (!s.tgt.alive || s.tgt.t >= s.tgt.life)) { // 미끼 소멸 -> 실표적 재획득 시도
      if (V.angle(V.sub(orig.pos, s.pos), dir) < 8 * D2R && hasLOS(s.pos, orig.pos)) s.tgt = orig; else s.lost = true;
    }
  }
  if (!s.lost && orig && orig.alive) {
    if (!s.active && V.dist(s.pos, orig.pos) < w.seekerRange) s.active = true; // 종말: 자체 시커 가동
    if (s.active) {
      if ((!isMslTgt && s.t > 0.8 && V.angle(V.sub(s.tgt.pos, s.pos), dir) > effFov * D2R) || (doTick && s.t > 0.8 && !hasLOS(s.pos, s.tgt.pos))) s.lost = true;
      else if (doTick && s.tgt === P) { // 플레이어 항공기는 정밀 빔으로 노칭 가능
        const rrp = (typeof notchSpeed === 'function') ? notchSpeed(s.pos, P.pos, P.vel) : Math.abs(V.dot(P.vel, V.norm(V.sub(P.pos, s.pos))));
        s.zeroP = rrp < 5 ? s.zeroP + 0.1 : 0;
        if (rnd() < notchProb(rrp) * NOTCH.probMul || s.zeroP >= NOTCH.holdT) s.lost = true;
      }
    } else if (doTick) { // 중간유도: 지상 SAM은 LOCK 유지 필요, 함선(이지스 다중채널) 또는 기지 특수 SAM은 발사대 생존+LOS 유지 시 유도
      if (s.isBaseSam) {
        const ok = (!g || g.alive) && hasLOS(s.sitePos || (g ? g.pos : s.pos), orig.pos);
        s.supT = ok ? 0 : s.supT + 0.1; if (s.supT > 2.2) s.lost = true;
      } else {
        const antH = g.kind === 'ship' ? SHIP_SAM.antennaH : SAM.antennaH;
        const antPos = [g.pos[0], g.pos[1] + antH, g.pos[2]];
        const aglOk = orig !== P || (orig.pos[1] - terrainH(orig.pos[0], orig.pos[2])) >= (g.kind === 'ship' ? SHIP_SAM.minAGL : SAM.minAGL);
        const ok = g.alive && (g.kind === 'ship' ? aglOk : g.state === 'LOCK') && hasLOS(antPos, orig.pos);
        s.supT = ok ? 0 : s.supT + 0.1; if (s.supT > (g.kind === 'ship' ? 2.0 : 0.8)) s.lost = true;
      }
    }
    if (!s.lost) {
      if (!isMslTgt) chaffSeduce(W, s, dir, doTick, effFov);
      tp = s.tgt.pos; tv = s.tgt.vel;
    }
  }
  s.radiating = !s.lost && s.tgt === P;
  let a = ZERO;
  if (tp) {
    const effTp = (typeof applyMultipathOffset === 'function' && !isMslTgt) ? applyMultipathOffset(W, s, tp, s.tgt || orig) : tp;
    const samJammed = s.tgt === P && P.alive && (
      inJamRange(W, s.pos) ||
      (P.ac && P.ac.alq131 && V.dist(s.pos, P.pos) <= (typeof ALQ131 !== 'undefined' ? ALQ131.range : 15000))
    );
    const dSam = V.dist(s.pos, effTp);
    if (samJammed && dSam > 2200 && typeof guideHoj === 'function' && !(typeof isIepwsActiveOn === 'function' && isIepwsActiveOn(P))) {
      // 일반 재밍(EA-18G / 베리타스 / ALQ-131) 하에서는 각도 변화율 기반 순수 비례항법(HOJ)으로 유도
      s.hojMode = true;
      a = guideHoj(s, effTp, 4, dt);
    } else {
      s.hojMode = false;
      let guideVel = tv || ZERO;
      // 킨잘(Kh-47M2) 나선(스크류) 종말 강하 시 순간 나선 진동 대신 평균 탄도 중심축 속도로 예측 유도
      if (isKinzhalTgt && orig && orig.target) {
        const tgtSpd = V.len(guideVel) || 1800;
        const axisDir = V.norm(V.sub(orig.target, effTp));
        const curDir = V.len(guideVel) > 1 ? V.mul(guideVel, 1 / tgtSpd) : axisDir;
        guideVel = V.mul(V.norm(V.add(V.mul(axisDir, 0.72), V.mul(curDir, 0.28))), tgtSpd);
      }
      const pnGain = isKinzhalTgt ? 5.5 : (isMslTgt ? 4.8 : 4);
      a = guide(s, effTp, guideVel, ZERO, pnGain, false);
    }
    if (s.tgt === P && P.alive && P.aoaLimActive) {
      // PW-Mk.I AOA 리미터 활성화: 나를 향하는 지대공/함대공 SAM 미사일 유도력도 50% 반감!
      a = V.mul(a, (typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.mslGuideMul) || 0.5);
    }
    const amax = Math.min(effTurn * D2R * spd, effGmax * G0) * clamp(Math.sqrt(dens(s.pos[1]) / 1.225), 0.45, 1), al = V.len(a);
    if (al > amax) a = V.mul(a, amax / al);
    s.la = Math.min(al, amax);
  }
  { // 전방 지형/해수면 회피 (미사일 요격 종말 구간에서는 시스키밍 표적 추격을 위해 해수면 마진 3m로 하향)
    const dToOrig = (isMslTgt && orig && orig.alive) ? V.dist(s.pos, orig.pos) : 99999;
    const effMargin = (isMslTgt && dToOrig < 2400) ? Math.min(w.terrainMargin || 18, 3.0) : (w.terrainMargin || 18);
    const look = Math.max(isMslTgt && dToOrig < 2400 ? 120 : w.terrainLook, spd * (isMslTgt && dToOrig < 2400 ? 0.22 : 0.6));
    const fp = V.madd(s.pos, dir, look);
    const clear = fp[1] - terrainH(fp[0], fp[2]);
    if (clear < effMargin) {
      const bias = clamp((effMargin - clear) / Math.max(1, effMargin), 0, 1);
      dir = V.norm(V.add(V.mul(dir, 1 - bias * 0.6), [0, bias, 0]));
      a = V.mul(a, 1 - bias);
    }
  }
  if (s.t < w.burn) spd = Math.min(w.vmax, spd + w.acc * dt); else spd -= w.coastDecel * dt;
  spd = Math.max(spd, 1);
  s.vel = V.mul(V.norm(V.add(V.mul(dir, spd), V.mul(a, dt))), spd);
  if (s.lost) s.vel[1] -= G0 * dt;
  s.pos = V.madd(s.pos, s.vel, dt);
  if (((s.t * 20) | 0) !== (((s.t - dt) * 20) | 0)) { s.trail.push(s.pos.slice()); if (s.trail.length > 60) s.trail.shift(); }

  // 미사일 요격 판정 — 2단 구조 (1단계: CPA 물리 교차 + 2단계: 의도된 요격 확률 Pk 판정)
  if (isMslTgt && orig.alive) {
    const d0 = V.sub(V.madd(orig.pos, orig.vel, -dt), p0), sc = segClosest(d0, V.sub(orig.vel, s.vel), dt);
    const cpaR = isKinzhalTgt
      ? (s.abmCpaR || w.abmCpaR || 56)
      : Math.max((w.fuze || 12) + (orig.hitRadius || 2.5), 22);
    if (sc.dist < cpaR && !s._pkChecked) {
      s._pkChecked = true;
      let pk;
      if (s.pkOverride != null) {
        pk = s.pkOverride;
      } else if (isKinzhalTgt) {
        pk = s.isAbm ? 0.60 : 0.28;
      } else {
        const basePk = s.isEssm ? 0.48 : 0.34;
        const stealthPenalty = (orig.spec && orig.spec.ciwsInterceptMul != null && orig.spec.ciwsInterceptMul < 0.75) ? 0.62 : 1.0;
        pk = basePk * stealthPenalty;
      }
      if (s.friendly && s.isBaseSam && W.mpTeam && orig.owner && orig.owner.team === W.mpTeam) pk = 0;
      s.alive = false;
      W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0 });
      if (rnd() < clamp(pk, 0, 0.96)) {
        orig.hp = (orig.hp == null ? 90 : orig.hp) - (w.mslDmg || 120);
        if (orig.hp <= 0) {
          orig.alive = false;
          if (!s.friendly && W.stats && W.stats.interceptedByEnemy) {
            if (orig.type === 'ashm') W.stats.interceptedByEnemy.ashm++;
            else if (orig.type === 'kh47') W.stats.interceptedByEnemy.kh47++;
            else W.stats.interceptedByEnemy.agm++;
          }
          W.fx.push({ type: 'boom', pos: orig.pos.slice(), t: 0, big: isKinzhalTgt });
          const prefix = s.isBaseSam ? '기지 특수 방공망' : '함대공 미사일';
          if (s.isBaseSam && s.friendly && typeof window !== 'undefined' && typeof window.mpRecordTelemetryEvent === 'function') {
            const refP = s.sitePos || (W.mpBaseAa && W.mpBaseAa.pos) || W.player.pos;
            const dInt = refP ? V.dist(refP, orig.pos) : 9999;
            window.mpRecordTelemetryEvent('intercept', { method: 'SAM', distM: dInt, isNuke: false });
          }
          msg(W, `${orig.name || '미사일'}이(가) ${prefix}(${w.name})에 요격되었습니다!`, 3);
        }
      } else if (s.isBaseSam) {
        msg(W, `${w.name} 근접 기폭 — ${orig.name || '표적'} 요격 빗나감!`, 2.0);
      }
      return;
    }
  }
  else if (s.friendly && orig && orig !== P && orig.alive) {
    // 아군 기지 특수 SAM / 판치르 57E6-E가 적 항공기(AI 또는 멀티 적기)에 근접 기폭
    const d0 = V.sub(V.madd(orig.pos, orig.vel || ZERO, -dt), p0), sc = segClosest(d0, V.sub(orig.vel || ZERO, s.vel), dt);
    const fuzeR = (w.fuze || 16) + (orig.radius || 7);
    if (sc.dist < fuzeR) {
      s.alive = false; W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0, big: (w.dmg || 0) >= 85 });
      const dmg = w.dmg || 78;
      if (orig.isRemotePlayer && orig.peerId && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendHitClaim === 'function') {
        window.MP_NET.sendHitClaim(orig.peerId, dmg, w.name + ' (기지 방공)');
      } else {
        const wasAlive = orig.alive;
        hurt(W, orig, dmg, w.name + ' (기지 방공)', { by: 'player', type: 'sam' }, p0, s.vel);
        if (wasAlive && !orig.alive && s.isBaseSam && typeof window !== 'undefined' && typeof window.mpRecordTelemetryEvent === 'function') {
          const refP = s.sitePos || (W.mpBaseAa && W.mpBaseAa.pos) || W.player.pos;
          const dInt = refP ? V.dist(refP, orig.pos) : 9999;
          window.mpRecordTelemetryEvent('intercept', { method: 'SAM', distM: dInt, isNuke: false });
        }
      }
      if (typeof call === 'function') call(W, `${w.name} SPLASH HIT`, '#4af');
      return;
    }
  }
  else if (orig && orig !== P && orig.kind === 'wingman' && orig.alive) {
    const d0 = V.sub(V.madd(orig.pos, orig.vel, -dt), p0), sc = segClosest(d0, V.sub(orig.vel, s.vel), dt);
    if (sc.dist < w.fuze + (orig.radius || 6)) {
      s.alive = false; W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0 });
      const r = rnd(); let row = SAM_FRAG[SAM_FRAG.length - 1];
      for (const f of SAM_FRAG) if (r < f[0]) { row = f; break; }
      const dmg = row[1] + rnd() * (row[2] - row[1]);
      if (dmg > 0) hurt(W, orig, dmg, w.name + ' (지대공/함대공, 근접신관)', null, p0, s.vel);
      return;
    }
  }
  else if (P.alive) { // 플레이어 근접신관 (스윕 판정, 12m 신관 적용) + RNG 파편 피해
    const d0 = V.sub(V.madd(P.pos, P.vel, -dt), p0), sc = segClosest(d0, V.sub(P.vel, s.vel), dt);
    if (sc.dist < w.fuze + P.radius) {
      s.alive = false; W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0 });
      const r = rnd(); let row = SAM_FRAG[SAM_FRAG.length - 1];
      for (const f of SAM_FRAG) if (r < f[0]) { row = f; break; }
      const dmg = row[1] + rnd() * (row[2] - row[1]);
      if (dmg <= 0) { msg(W, w.name + ' 파편: 피해 없음 (운이 좋았다)', 3); W.flash = Math.max(W.flash, 0.08); }
      else hurt(W, P, dmg, w.name + ' (함대공/지대공, 근접신관)');
      return;
    }
  }
  if (s.pos[1] < terrainH(s.pos[0], s.pos[2])) { s.alive = false; W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0 }); return; }
  if (s.t > w.life || (s.t > w.burn && spd < w.minSpd)) { s.alive = false; if (!s.lostMsg && !isMslTgt) msg(W, w.name + ' 에너지 소진', 2); }
}

// =====================================================================
// 윙맨 3기 (미션 1) — docs 03. 적 호위기 AI(aiEscort)와 같은 골격: 레이더 RWS→TWS→STT, 리드 추적, AIM-120/AIM-9/기총.
// 명령은 W.order (HOLD/TAIL/VIEW/FOCUS)로 정해지고, 0.5초마다 assignWingTargets가 윙맨별 표적(w.tgt)을 배정한다.
// 윙맨은 적의 사격 대상이 아니다(적 AI는 플레이어만 노린다). 적에게 입히는 누적 피해 상한은 WINGMAN.hpCap(기본 1 = 상한 없음, 윙맨도 격추 가능; 0.2 등으로 두면 그 비율까지만 피해)이다(wingHurt).
// =====================================================================
function mkWingman(idx, pos, vel, acKey) {
  // acKey가 있으면 그 기체의 기본 로드아웃/체력/무장 타입(slot1/slot2/slot3)을 쓴다. 없으면 기존 윙맨 구성(WINGMAN.stores).
  const isHardcoreApex = typeof isHardcoreApexDiff === 'function' && isHardcoreApexDiff();
  const baseStores = isHardcoreApex ? Object.assign({}, WINGMAN.stores) : Object.assign({}, WINGMAN.stores, { aim120: Math.max(4, WINGMAN.stores.aim120 || 2) });
  const ac = acKey ? AIRCRAFT[acKey] : null;
  const lo0 = ac ? (loadoutsOf(ac, 1)[0] || null) : null;
  const stores = (ac && lo0) ? loadoutStores(ac, lo0) : baseStores;
  const stWithCm = Object.assign({ cm: 24 }, stores);
  if (!stWithCm.cm) stWithCm.cm = 24;
  const slot1 = (lo0 && lo0.aim9Type && typeof WPN !== 'undefined' && WPN[lo0.aim9Type]) ? lo0.aim9Type : 'aim9';
  const slot2 = (lo0 && lo0.aim120Type && typeof WPN !== 'undefined' && WPN[lo0.aim120Type]) ? lo0.aim120Type : 'aim120';
  const slot3 = (lo0 && lo0.aim7Type && typeof WPN !== 'undefined' && WPN[lo0.aim7Type]) ? lo0.aim7Type : 'aim7';
  const gMax = ac ? clamp(ac.fcsG || 9.0, 6.0, 10.5) : 8.5;
  return mkAc('wingman', pos, vel, {
    side: 0, code: 'W' + (idx + 1), idx, hp: ac ? ac.hp : 100, hpMax: ac ? ac.hp : 100, radius: 6, model: acKey || null, ac: ac || null,
    slot1, slot2, slot3, gMax,
    baseSt: Object.assign({}, stWithCm),
    st: Object.assign({}, stWithCm), rad: { state: 'NONE', t: 0, lost: 0 },
    tgt: null, status: 'WAIT', mslT: 0, msl9T: 0, rtick: 0, side9: 1, gunAcc: 0, weave: idx * 2.1,
  });
}
function casWingDmgMul() {
  return (typeof isHardcoreApexDiff === 'function' && isHardcoreApexDiff()) ? 0.55 : 0.72;
}
function configureMission2Wingman(w, idx) {
  if (!w) return w;
  w.isMultiRoleWingman = true;
  w.bombType = 'mk83';
  w.baseSt = { aim120: 4, aim9: 2, aim7: 0, agm: 4, bomb: 4, gun: 511, cm: 30 };
  w.st = Object.assign({}, w.baseSt);
  w.agmT = 2.0 + idx * 1.5;
  w.bombCd = 0;
  w.egressT = 0;
  if (typeof initAirSubsystems === 'function') initAirSubsystems(w);
  return w;
}
function configureCasWingman(w, idx) {
  if (!w) return w;
  if (!w.customSlot) {
    w.ac = AIRCRAFT.a10;
    w.model = 'a10';
  }
  w.isCasWingman = true;
  w.bombType = 'mk84';
  w.clusterType = 'cbu87';
  w.rocketKind = 'hydra70';
  w.laneX = (idx % 2 === 0) ? -24 : 24;
  w.baseSt = { aim9: 2, aim120: 0, aim7: 0, cbu87: 4, bomb: 4, agm: 6, rocket: 38, gun: 1174, cm: 30 };
  w.st = Object.assign({}, w.baseSt);
  w.rtbState = null;
  w.dmgRtb = false;
  w.rearmT = 0;
  w.rearmCount = 0;
  w.bombCd = 0;
  w.rocketCd = 0;
  w.rocketBurstRem = 0;
  w.egressT = 0;
  w.agmT = 1.5 + idx * 1.5;
  w.status = 'ENGAGE';
  if (typeof initAirSubsystems === 'function') initAirSubsystems(w);
  return w;
}
function isCasWinchester(w) {
  if (!w || !w.isCasWingman || !w.st) return false;
  return (w.st.cbu87 || 0) <= 0 && (w.st.bomb || 0) <= 0 && (w.st.agm || 0) <= 0 && (w.st.rocket || 0) <= 0 && (w.st.gun || 0) < 250;
}
function isCasSevereDamage(w) {
  if (!w || !w.isCasWingman || !w.alive) return false;
  if (w.crippledSpin || w.fcsStall || w.flameout) return true;
  if (w.hp <= (w.hpMax || 100) * 0.48) return true;
  const s = w.subsys;
  if (!s) return false;
  if (s.wingL && s.wingL.ratio >= 0.45) return true;
  if (s.wingR && s.wingR.ratio >= 0.45) return true;
  if (s.engL && s.engL.ratio >= 0.50) return true;
  if (s.engR && s.engR.ratio >= 0.50) return true;
  if (s.computer && s.computer.ratio >= 0.65) return true;
  if (s.fuselage && s.fuselage.ratio >= 0.55) return true;
  return false;
}
function casRepairExtraSec(w) {
  if (!w) return 0;
  const missingFrac = clamp(1 - (w.hp || 0) / Math.max(1, w.hpMax || 100), 0, 1);
  let sevParts = 0;
  if (w.subsys) {
    for (const k of Object.keys(w.subsys)) {
      const p = w.subsys[k];
      if (!p) continue;
      if (p.dead) sevParts += 1.5;
      else if (p.ratio >= 0.40) sevParts += 0.7;
    }
  }
  if (!w.dmgRtb && missingFrac < 0.12 && sevParts <= 0) return 0;
  return Math.round(clamp(missingFrac * 6.5 + sevParts * 1.4, 2, 10));
}
function wingPickCasBombType(W, w, T) {
  const hasCbu = (w.st.cbu87 || 0) > 0;
  const hasMk84 = (w.st.bomb || 0) > 0;
  if (!hasCbu && !hasMk84) return null;
  if (!hasMk84) return 'cbu87';
  if (!hasCbu) return 'mk84';
  let clusterCnt = 0;
  for (const g of (W.ground || [])) {
    if (g.alive && V.dist(g.pos, T.pos) <= 115) clusterCnt++;
  }
  const isLight = T.armorClass === 'LIGHT' || T.kind === 'aag' || T.kind === 'sam' || T.subKind === 'truck';
  const isHeavySingle = (T.armorClass === 'HEAVY' || T.kind === 'silo' || T.kind === 'tank') && clusterCnt <= 2;
  if (isHeavySingle) return 'mk84';
  return (clusterCnt >= 2 || isLight) ? 'cbu87' : 'mk84';
}
// 개별 CAS 윙맨 자율 귀환(RTB/DMG_RTB) -> 착륙 접근(APPROACH) -> 활주로 감속(ROLLOUT) -> 수리·재무장(REARM/REPAIR) -> 재이륙(gs='ROLL')
function stepWingmanRtb(W, w, dt) {
  // 일반 전투기 편대원의 수동 RTB(기지·항모 귀환 후 재보급 및 자동 복귀)
  if (!w.isCasWingman && w.manualRtb) {
    w.ab = false; w.heat = 1;
    const home = (W.carrier && W.carrier.alive)
      ? [W.carrier.pos[0], 1100, W.carrier.pos[2]]
      : [0, 1200, -4500];
    if (w.rtbState === 'REARM') {
      w.status = 'REARM';
      const orbitDir = wingOrbitDir(w);
      flyAI(w, orbitDir, 220, 4.5, dt);
      w.rearmT = Math.max(0, (w.rearmT || 0) - dt);
      if (w.rearmT <= 0) {
        if (w.baseSt) w.st = Object.assign({}, w.baseSt);
        w.hp = w.hpMax || w.hp;
        if (typeof repairAirSubsystems === 'function') repairAirSubsystems(w);
        w.rtbState = null; w.manualRtb = false; w.dmgRtb = false;
        if (w.order === 'RTB') w.order = null;
        w.status = 'WAIT';
        msg(W, `${w.code}: 기지 재보급 완료 — 전선 복귀`, 3);
      }
      return;
    }
    w.status = 'RTB';
    const toHome = V.sub(home, w.pos);
    const hd = Math.hypot(toHome[0], toHome[2]);
    if (hd < 1800) {
      w.rtbState = 'REARM';
      w.rearmT = 6.0;
      w.status = 'REARM';
      msg(W, `${w.code}: 기지 상공 도달 — 무장 재보급 및 정비 중`, 2.5);
    } else {
      flyAI(w, V.norm(toHome), 265, 5.5, dt);
      const minY = terrainH(w.pos[0], w.pos[2]) + 220;
      if (w.pos[1] < minY) w.pos[1] = minY;
    }
    return;
  }
  const lx = w.laneX != null ? w.laneX : (w.idx % 2 === 0 ? -24 : 24);
  const gh = (w.ac && w.ac.gearH) || 1.8;
  w.ab = false;
  w.heat = 1;
  if (w.rtbState === 'RTB') {
    w.status = w.dmgRtb ? 'DMG_RTB' : 'RTB';
    const fix = [lx, 620, -4500];
    const toFix = V.sub(fix, w.pos);
    const hd = Math.hypot(toFix[0], toFix[2]);
    if (hd < 680 && w.pos[2] <= -3600 && !w.crippledSpin && !w.fcsStall && !w.flameout) {
      w.rtbState = 'APPROACH';
      w.status = 'LAND';
      msg(W, w.dmgRtb ? `${w.code} (A-10C): 비상 착륙 최종 접근 진입` : `${w.code} (A-10C): 기지 최종 접근 진입 (착륙 중)`, 2.5);
    } else {
      const dd = V.norm(toFix);
      flyAI(w, dd, w.dmgRtb ? 175 : 195, w.dmgRtb ? 4.5 : 5.5, dt);
      if (!w.crippledSpin && !w.fcsStall && !w.flameout) {
        const minY = terrainH(w.pos[0], w.pos[2]) + 180;
        if (w.pos[1] < minY) w.pos[1] = minY;
      }
    }
    return;
  }
  if (w.rtbState === 'APPROACH') {
    w.status = 'LAND';
    const tdZ = -1450;
    const tdY = terrainH(lx, tdZ) + gh;
    const distZ = tdZ - w.pos[2];
    const curSpd = Math.max(40, V.len(w.vel));
    const curDir = V.mul(w.vel, 1 / curSpd);
    let aimPt;
    if (curDir[2] < 0.25 && distZ > 1200) {
      // 최종 접근선(+Z)으로 선회 정렬 중에는 고도를 유지하며 우회 선회
      aimPt = [lx + (lx < 0 ? -380 : 380), Math.max(320, tdY + 300), tdZ - 2600];
    } else {
      // 활주로 시단(tdZ)으로 3~8도 글라이드슬로프 진입 + 접지 직전 플레어
      const lookZ = Math.min(tdZ + 220, w.pos[2] + 650);
      const gsY = tdY + clamp(Math.max(0, tdZ - lookZ) * 0.15, 0, 540);
      aimPt = [lx, gsY, lookZ];
    }
    const toAim = V.sub(aimPt, w.pos);
    const dd = V.len(toAim) > 1 ? V.norm(toAim) : [0, -0.04, 1];
    const dTd = V.dist([lx, tdY, tdZ], w.pos);
    const tgtSpd = clamp(72 + (dTd / 2600) * 48, 70, 125);
    const ang = V.angle(curDir, dd);
    const maxRot = Math.min(4.2 * G0 / Math.max(curSpd, 65), 1.35) * dt;
    const nd = (ang <= maxRot || ang < 1e-5)
      ? dd
      : V.norm(V.add(V.mul(curDir, Math.sin(ang - maxRot) / Math.sin(ang)), V.mul(dd, Math.sin(maxRot) / Math.sin(ang))));
    const nv = curSpd + clamp(tgtSpd - curSpd, -26 * dt, 18 * dt);
    const oldVel = w.vel;
    w.vel = V.mul(nd, nv);
    w.acc = V.mul(V.sub(w.vel, oldVel), 1 / Math.max(dt, 1e-3));
    w.pos = V.madd(w.pos, w.vel, dt);
    wingSetBasis(w, nd);
    const curGround = terrainH(w.pos[0], w.pos[2]) + gh;
    const agl = w.pos[1] - curGround;
    if (agl <= 3.0 || (w.pos[2] >= tdZ - 80 && agl <= 24)) {
      w.pos[0] = lx;
      w.pos[1] = curGround;
      const rollSpd = clamp(nv, 55, 86);
      w.vel = [0, 0, rollSpd];
      wingSetBasis(w, [0, 0, 1]);
      w.rtbState = 'ROLLOUT';
      w.status = 'LAND';
    }
    return;
  }
  if (w.rtbState === 'ROLLOUT') {
    w.status = 'LAND';
    const curSpd = Math.max(0, V.len([w.vel[0], 0, w.vel[2]]) - 18 * dt);
    w.vel = [0, 0, curSpd];
    w.pos[0] = lx;
    w.pos[2] = Math.min(1800, w.pos[2] + curSpd * dt);
    w.pos[1] = terrainH(w.pos[0], w.pos[2]) + gh;
    wingSetBasis(w, [0, 0, 1]);
    if (curSpd <= 2.5) {
      w.vel = [0, 0, 0.01];
      const extraSec = casRepairExtraSec(w);
      const isRepair = !!(w.dmgRtb || extraSec > 0);
      w.rtbState = 'REARM';
      w.rearmT = 8.0 + extraSec;
      w.status = isRepair ? 'REPAIR' : 'REARM';
      msg(W, isRepair
        ? `${w.code} (A-10C): 비상 착륙 완료 — 기체 수리 및 재무장 중 (${Math.ceil(w.rearmT)}초)`
        : `${w.code} (A-10C): 활주로 착륙 완료 — 탄약·연료 재무장 중 (8초)`, 3);
    }
    return;
  }
  if (w.rtbState === 'REARM') {
    w.status = (w.dmgRtb || w.status === 'REPAIR') ? 'REPAIR' : 'REARM';
    w.vel = [0, 0, 0.01];
    w.pos[0] = lx;
    w.pos[1] = terrainH(w.pos[0], w.pos[2]) + gh;
    wingSetBasis(w, [0, 0, 1]);
    w.rearmT = Math.max(0, (w.rearmT || 0) - dt);
    if (w.rearmT <= 0) {
      const wasRepair = w.dmgRtb || w.status === 'REPAIR';
      w.st = Object.assign({}, w.baseSt);
      w.hp = w.hpMax;
      if (typeof repairAirSubsystems === 'function') repairAirSubsystems(w);
      w.dmgRtb = false;
      w.rearmCount = (w.rearmCount || 0) + 1;
      w.bombCd = 0; w.rocketCd = 0; w.rocketBurstRem = 0; w.agmT = 1.5; w.egressT = 0;
      // 충분한 이륙 활주 거리 확보
      w.pos[2] = Math.min(w.pos[2], -1100);
      w.pos[1] = terrainH(w.pos[0], w.pos[2]) + gh;
      w.rtbState = null;
      w.gs = 'ROLL';
      w.status = 'TKOFF';
      msg(W, wasRepair
        ? `${w.code} (A-10C): 기체 수리·재무장 완료 — 재출격 이륙!`
        : `${w.code} (A-10C): 재무장 완료 — 활주로 재이륙!`, 3.5);
    }
  }
}
// 윙맨 누적 피해가 상한에 닿았는지 (상한 해제 설정이면 항상 false)
function wingCapped(e) {
  if (WINGMAN.hpCap >= 1) return false;
  return (e.wmDmg || 0) >= (e.hpMax || 100) * WINGMAN.hpCap - 1e-6 || e.hp <= 1;
}
// 윙맨이 입힌 피해: 상한까지만 반영하고, 상한이 켜져 있으면 절대 격추하지 않는다(HP 1 이상 남김).
function wingHurt(W, A, amt, src, w, atkPos, atkVel) {
  if (!A.alive) return;
  const isHardcoreApex = typeof isHardcoreApexDiff === 'function' && isHardcoreApexDiff();
  // EASY~ACE: 아군 윙맨·증원 편대 피해 50% 반감 해제(100% 화력 정상화), F-16V AESA 스팟 재밍 표적은 125% 협공 보너스!
  // APEX·OMEGA: 현행 하드코어 규칙(평시 50% 반감, AESA 재밍 표적 100%) 유지
  if (w && (w.isSquadAlly || w.kind === 'wingman')) {
    if (isHardcoreApex) {
      if (!A.aesaJammed) amt *= 0.5;
    } else if (A.aesaJammed) {
      amt *= 1.25;
    }
  }
  if (A.isAasPart || A.isSubPart) amt *= 0.22; // 미션 6 AAS/미션 7/미션 8 중장갑 부위는 아군 AI 사격 피해 추가 감쇄
  let allow = amt;
  if (WINGMAN.hpCap < 1) allow = Math.max(0, Math.min(amt, (A.hpMax || 100) * WINGMAN.hpCap - (A.wmDmg || 0), A.hp - 1));
  if (allow <= 0) return;
  A.wmDmg = (A.wmDmg || 0) + allow;
  hurt(W, A, allow, src, null, atkPos, atkVel);
  if (wingCapped(A) && !A.wmCapMsg) { A.wmCapMsg = true; msg(W, (w ? w.code : 'WINGMAN') + ': 표적 약화 완료 - 마무리 부탁합니다', 3); }
}
// 플레이어가 레이더로 지정한 표적: STT 우선, 아니면 선택한 TWS 트랙, 아니면 가장 가까운 TWS 트랙. 없으면 null.
function wingFocusTarget(W) {
  const P = W.player, R = P.radar; if (P.ac.noRadar) return null;
  const live = (tr) => tr && tr.e.alive && tr.age < 8;
  if (R.mode === 'STT' && R.tgt != null && live(R.tracks[R.tgt])) return R.tracks[R.tgt].e;
  const sel = R.tracks[R.tgt]; if (live(sel) && sel.tws) return sel.e;
  const tws = Object.values(R.tracks).filter((tr) => live(tr) && tr.tws).sort((a, b) => V.dist(a.e.pos, P.pos) - V.dist(b.e.pos, P.pos));
  return tws.length ? tws[0].e : null;
}
// 미션 2 집중 공격: 내 기수 ±40°, groundRange 안에서 기수에 가장 가까운 지상 표적 (레이더가 지상 표적을 못 잡으므로 기수 기준)
function wingGroundFocus(W, cand) {
  const P = W.player; let best = null, ba = 40 * D2R;
  for (const g of cand) {
    const rel = V.sub(g.pos, P.pos), a = V.angle(rel, P.f);
    if (a < ba && V.len(rel) < WINGMAN.groundRange && hasLOS(P.pos, g.pos)) { best = g; ba = a; }
  }
  return best;
}
function wingSetTgt(w, t, status) {
  if (w.tgt !== t) { w.tgt = t; w.rad = { state: 'NONE', t: 0, lost: 0 }; w.rtick = 0; }
  w.status = status;
}
// 기본 편대원 최대 4기 조회 — 합류 증원 편대(squadLabel 보유)는 제외하고 항상 전체 명령을 따른다
function getCoreWingmen(W) {
  if (!W || !W.wingmen) return [];
  return W.wingmen.filter((w) => !w.isUav45 && !w.squadLabel).slice(0, 4);
}
function normalizeWingOrder(ord) {
  if (ord === 'TAIL') return 'COVER';
  if (ord === 'VIEW') return 'ENGAGE';
  if (ord === 'COVER' || ord === 'FOCUS' || ord === 'ENGAGE' || ord === 'HOLD' || ord === 'RTB') return ord;
  return 'ENGAGE';
}
function getWingmanOrder(W, w) {
  const globalOrd = normalizeWingOrder(W && W.order);
  if (!w || w.squadLabel || w.isUav45) return globalOrd;
  const core = getCoreWingmen(W);
  if (!core.includes(w)) return globalOrd;
  return w.order ? normalizeWingOrder(w.order) : globalOrd;
}
function cycleWingmanSelect(W) {
  if (!W || !W.wingmen || !W.wingmen.length) return;
  const core = getCoreWingmen(W);
  if (!core.length) { W.wingSel = 0; return; }
  const cur = Math.max(0, Math.min(core.length, W.wingSel || 0));
  let next = (cur + 1) % (core.length + 1);
  let tries = 0;
  while (next > 0 && core[next - 1] && !core[next - 1].alive && tries <= core.length) {
    next = (next + 1) % (core.length + 1);
    tries++;
  }
  W.wingSel = next;
  if (next === 0) {
    msg(W, '편대 지시 대상: 전체 편대 ALL — 합류 편대 포함', 2.2);
  } else {
    const w = core[next - 1];
    msg(W, `편대 지시 대상: ${next}번기 ${w.code || ('WING ' + next)} 단독 지시`, 2.2);
  }
}
function assignWingTargets(W) {
  const P = W.player, ws = W.wingmen.filter((w) => w.alive && !w.gs && !w.rtbState);   // 이륙·귀환·착륙·재무장 중인 윙맨은 방해하지 않음
  if (!P.alive) { for (const w of ws) wingSetTgt(w, null, 'WAIT'); return; }
  const aliveEscorts = W.escorts.filter((e) => e.alive);
  const m9Ground = ((W.mission === 9 || W.mission === 10 || W.mission === 12) && W.ground) ? W.ground.filter((g) => g.alive) : [];
  const back = V.mul(P.f, -1);
  const dir = P.seekDir || P.f;

  // 미션 2 멀티롤 편대: 개별 윙맨 명령별 동적 공대공·공대지 배정
  if (W.mission === 2) {
    const airCand = [...W.bombers, ...aliveEscorts].filter((e) => e.alive && !wingCapped(e));
    const gndCand = (W.ground || []).filter((g) => g.alive && !wingCapped(g));
    const coverAir = airCand.filter((e) => {
      const rel = V.sub(e.pos, P.pos), d = V.len(rel);
      return (d < WINGMAN.tailRange && V.angle(rel, back) < WINGMAN.tailDeg * D2R) || d < 14000;
    }).sort((a, b) => V.dist(a.pos, P.pos) - V.dist(b.pos, P.pos));
    let gndPool = gndCand.filter((e) => { const rel = V.sub(e.pos, P.pos); return V.len(rel) < WINGMAN.groundRange && V.angle(rel, dir) < WINGMAN.viewDeg * D2R && hasLOS(P.pos, e.pos); });
    if (!gndPool.length && gndCand.length) gndPool = gndCand.slice();
    const takenAir = new Set(), takenGnd = new Set();
    for (const w of ws) {
      const ord = getWingmanOrder(W, w);
      if (ord === 'HOLD' || ord === 'RTB') { wingSetTgt(w, null, ord === 'RTB' ? 'RTB' : 'WAIT'); continue; }
      if (ord === 'FOCUS') {
        const airT = wingFocusTarget(W);
        const gndT = !airT ? wingGroundFocus(W, gndCand) : null;
        const t = airT || gndT;
        wingSetTgt(w, t && !wingCapped(t) ? t : null, !t ? 'NO TGT' : wingCapped(t) ? 'CAPPED' : 'ENGAGE');
        continue;
      }
      if (ord === 'COVER') {
        const free = coverAir.filter((e) => !takenAir.has(e)), from = free.length ? free : coverAir;
        const t = from[0] || null;
        if (t) takenAir.add(t);
        wingSetTgt(w, t, t ? 'ENGAGE' : 'COVER');
        continue;
      }
      // ENGAGE
      const hasA2a = (w.st.aim120 || 0) + (w.st.aim9 || 0) > 0 || (w.st.gun || 0) > 60;
      const nearAir = airCand.filter((e) => V.dist(e.pos, w.pos) < 42000 || V.dist(e.pos, P.pos) < 38000);
      let t = w.tgt && w.tgt.alive && !wingCapped(w.tgt) ? w.tgt : null;
      if (t && (t.kind === 'sam' || t.kind === 'aag') && nearAir.length > 0 && hasA2a && takenAir.size < nearAir.length) t = null;
      if (!t && nearAir.length > 0 && hasA2a) {
        const freeA = nearAir.filter((e) => !takenAir.has(e)), fromA = freeA.length ? freeA : nearAir;
        fromA.sort((a, b) => V.dist(a.pos, w.pos) - V.dist(b.pos, w.pos));
        t = fromA[0];
      }
      if (!t && gndPool.length > 0) {
        const freeG = gndPool.filter((e) => !takenGnd.has(e)), fromG = freeG.length ? freeG : gndPool;
        fromG.sort((a, b) => ((V.dist(a.pos, w.pos) + (a.kind === 'sam' ? -2500 : 0)) - (V.dist(b.pos, w.pos) + (b.kind === 'sam' ? -2500 : 0))));
        t = fromG[0];
      }
      if (t) {
        if (t.kind === 'sam' || t.kind === 'aag') takenGnd.add(t);
        else takenAir.add(t);
      }
      wingSetTgt(w, t, t ? 'ENGAGE' : 'NO TGT');
    }
    return;
  }

  // 미션 5.6 ESF 호위 전투기(Su-27·MiG-29SMT): 긴급발진기 교전 + 폭격 구간/잔여 표적 발생 시 공대지 합동 마무리
  if (W.mission === 5.6) {
    const airCand = aliveEscorts.filter((e) => e.alive);
    const gndCand = (W.ground || []).filter((g) => g && g.alive && !g.friendly);
    const cleanupPhase = !!(P && P.pos[2] >= 16500);
    const takenAir = new Set(), takenGnd = new Set();
    for (const w of ws) {
      const ord = getWingmanOrder(W, w);
      if (ord === 'HOLD' || ord === 'RTB') { wingSetTgt(w, null, ord === 'RTB' ? 'RTB' : 'WAIT'); continue; }
      let t = null;
      // 폭격 구역 이전에는 공중 긴급발진기 우선 교전, 폭격 구역 후반 이후(또는 공중 위협 제거 시)엔 잔여 공항 지상 표적 적극 소탕!
      const preferGround = gndCand.length > 0 && (airCand.length === 0 || (cleanupPhase && (w.idx % 2 === 0 || airCand.length <= 2)));
      if (!preferGround && airCand.length > 0) {
        const freeA = airCand.filter((e) => !takenAir.has(e)), fromA = freeA.length ? freeA : airCand;
        fromA.sort((a, b) => V.dist(a.pos, w.pos) - V.dist(b.pos, w.pos));
        t = fromA[0];
      }
      if (!t && gndCand.length > 0 && (P && P.pos[2] >= 13500 || airCand.length === 0)) {
        const freeG = gndCand.filter((g) => !takenGnd.has(g)), fromG = freeG.length ? freeG : gndCand;
        fromG.sort((a, b) => V.dist(a.pos, w.pos) - V.dist(b.pos, w.pos));
        t = fromG[0];
      }
      if (t) {
        if (t.kind === 'silo' || t.kind === 'aag' || t.kind === 'sam') takenGnd.add(t);
        else takenAir.add(t);
      }
      wingSetTgt(w, t, t ? 'ENGAGE' : 'COVER');
    }
    return;
  }

  const hasUav45 = ws.some((w) => w.isUav45);
  const allAirTargets = [...W.bombers, ...aliveEscorts, ...m9Ground].filter((e) => e.alive);
  const ground = W.mission === 3 || (hasUav45 && allAirTargets.length === 0 && W.ground.some((g) => g.alive));
  const filterCand = (list) => list.filter((e) => !wingCapped(e) && !(e.isChandelierPart && (e.partType === 'backupCooling' || e.partType === 'barrelCore')));
  const candDefault = filterCand(ground ? W.ground.filter((e) => e.alive) : (W.mission === 7 && aliveEscorts.length > 0 ? aliveEscorts : allAirTargets));
  const candFocus = filterCand(ground ? W.ground.filter((e) => e.alive) : allAirTargets);

  const coverPool = ground ? [] : candDefault.filter((e) => {
    const rel = V.sub(e.pos, P.pos), d = V.len(rel);
    return (d < WINGMAN.tailRange && V.angle(rel, back) < WINGMAN.tailDeg * D2R) || d < 14000;
  }).sort((a, b) => V.dist(a.pos, P.pos) - V.dist(b.pos, P.pos));

  let engagePool = candDefault.filter((e) => {
    const rel = V.sub(e.pos, P.pos);
    return V.len(rel) < (ground ? WINGMAN.groundRange : WINGMAN.viewRange) && V.angle(rel, dir) < WINGMAN.viewDeg * D2R && hasLOS(P.pos, e.pos);
  });
  if (W.mission === 3 && engagePool.length === 0 && candDefault.length > 0) engagePool = candDefault.slice();
  if (!ground && engagePool.length === 0 && candDefault.length > 0) {
    engagePool = candDefault.filter((e) => V.dist(e.pos, P.pos) < WINGMAN.viewRange);
  }

  const R = P.radar;
  const sttTargets = (!ground && R && R.sttSet && R.sttSet.length > 1)
    ? R.sttSet.map((id) => R.tracks[id] && R.tracks[id].e).filter((e) => e && e.alive && !wingCapped(e))
    : [];
  const focusSingle = ground ? wingGroundFocus(W, candFocus) : wingFocusTarget(W);

  const taken = new Set();
  const takenPos = [];
  let focusIdx = 0;

  for (const w of ws) {
    const ord = getWingmanOrder(W, w);
    if (ord === 'HOLD' || ord === 'RTB') {
      wingSetTgt(w, null, ord === 'RTB' ? 'RTB' : 'WAIT');
      continue;
    }
    if (ord === 'FOCUS') {
      if (sttTargets.length > 0) {
        const pick = sttTargets[focusIdx % sttTargets.length];
        focusIdx++;
        wingSetTgt(w, pick, 'ENGAGE');
      } else {
        wingSetTgt(w, focusSingle && !wingCapped(focusSingle) ? focusSingle : null, !focusSingle ? 'NO TGT' : wingCapped(focusSingle) ? 'CAPPED' : 'ENGAGE');
      }
      continue;
    }
    const pool = ord === 'COVER' ? coverPool : engagePool;
    let t = w.tgt && w.tgt.alive && !wingCapped(w.tgt) && (ord === 'ENGAGE' || pool.includes(w.tgt)) ? w.tgt : null;
    if (!t && pool.length) {
      const jammedPool = pool.filter((e) => e.aesaJammed && !taken.has(e));
      if (jammedPool.length) {
        t = jammedPool[0];
      } else if (w.isCasWingman && ground) {
        const free = pool.filter((e) => !taken.has(e));
        const spread = free.filter((e) => takenPos.every((tp) => V.dist(e.pos, tp) > 160));
        const from = spread.length ? spread : (free.length ? free : pool);
        from.sort((a, b) => {
          const pa = (a.kind === 'sam' ? -2400 : a.kind === 'aag' ? -1100 : a.kind === 'silo' ? -700 : 0);
          const pb = (b.kind === 'sam' ? -2400 : b.kind === 'aag' ? -1100 : b.kind === 'silo' ? -700 : 0);
          return (V.dist(a.pos, w.pos) + pa) - (V.dist(b.pos, w.pos) + pb);
        });
        t = from[0];
      } else {
        const free = pool.filter((e) => !taken.has(e)), from = free.length ? free : pool;
        t = ord === 'ENGAGE' ? from[(rnd() * from.length) | 0] : from[0];
      }
    }
    if (t) { taken.add(t); takenPos.push(t.pos); }
    wingSetTgt(w, t, t ? 'ENGAGE' : (ord === 'COVER' ? 'COVER' : 'NO TGT'));
  }
}
// 편대 전술 지시 5종 — F1 호위 · F2 집중 · F3 자유 · F4 대기 · F6 귀환, 넘버패드 1~5 동시 지원
const WING_ORDERS = {
  1: ['COVER', '호위 — 아군 후미·근접 위협 우선 요격'],
  2: ['FOCUS', '집중 — 플레이어 지정 표적 집중 타격'],
  3: ['ENGAGE', '자유 교전 — 시야 및 전구 표적 적극 소탕'],
  4: ['HOLD', '대기 — 교전 중지 및 편대 대형 복귀'],
  5: ['RTB', '귀환·재보급 — 기지 귀환 및 재무장 토글'],
};
function toggleWingRtbOrder(w, forceStart) {
  if (!w || !w.alive || w.gs) return false;
  if (w.rtbState && !forceStart) {
    if (w.dmgRtb) return true; // 중파 강제 귀환은 해제 불가
    w.rtbState = null; w.manualRtb = false; w.tgt = null; w.status = 'WAIT';
    if (w.order === 'RTB') w.order = 'COVER';
    return false;
  }
  if (!w.rtbState) {
    if (!w.baseSt && w.st) w.baseSt = Object.assign({}, w.st);
    w.rtbState = 'RTB'; w.manualRtb = true; w.dmgRtb = false; w.tgt = null; w.status = 'RTB'; w.order = 'RTB';
    return true;
  }
  return true;
}
function wingCommand(W, n) {
  const o = WING_ORDERS[n]; if (!o || !W.wingmen || !W.wingmen.length) return;
  const core = getCoreWingmen(W);
  let sel = W.wingSel || 0;
  if (sel > core.length || (sel > 0 && (!core[sel - 1] || !core[sel - 1].alive))) {
    sel = 0; W.wingSel = 0;
  }
  if (sel >= 1) {
    // 개별 편대원 1~4 단독 지시 (나머지 편대원 및 합류 증원 편대에는 영향 없음)
    const tw = core[sel - 1];
    if (o[0] === 'RTB') {
      const started = toggleWingRtbOrder(tw, false);
      msg(W, `${tw.code || ('WING ' + sel)}: ${started ? '라저 — 기지 귀환·재보급 진입' : '라저 — 귀환 취소, 호위 복귀'}`, 2.8);
    } else {
      if (tw.manualRtb && tw.rtbState) { tw.rtbState = null; tw.manualRtb = false; }
      if (normalizeWingOrder(tw.order || W.order) !== o[0]) tw.tgt = null;
      tw.order = o[0];
      msg(W, `${tw.code || ('WING ' + sel)} 단독 지시: ${o[1]}`, 2.8);
    }
  } else {
    // 전체 편대 지시 ALL — 합류 증원 편대 포함 전역 적용
    if (o[0] === 'RTB') {
      const eligible = core.filter((w) => w.alive && !w.gs);
      const anyNotRtb = eligible.some((w) => !w.rtbState);
      for (const w of eligible) toggleWingRtbOrder(w, anyNotRtb);
      msg(W, anyNotRtb ? '전체 편대: 라저 — 기지 귀환 및 재보급 진입' : '전체 편대: 라저 — 귀환 취소, 전선 복귀', 3);
    } else {
      const wasSame = normalizeWingOrder(W.order) === o[0];
      W.order = o[0];
      for (const w of W.wingmen) {
        if (!w.squadLabel && !w.isUav45) {
          if (w.manualRtb && w.rtbState) { w.rtbState = null; w.manualRtb = false; }
          if (w.order && normalizeWingOrder(w.order) !== o[0]) w.tgt = null;
          w.order = null; // 전체 명령 시 개별 오버라이드 동기화
        }
        if (!wasSame) w.tgt = null;
      }
      msg(W, `전체 편대: ${o[1]}`, 3);
    }
  }
  W.orderT = W.t; W.wingT = 0;
}
// 지상 출격 윙맨의 이륙 스크립트 (w.gs: PARK 대기 → ROLL 활주 → CLIMB 상승 → null=공중 AI). FORM은 플레이어를 따라 활주하다 플레이어가 뜨면 CLIMB.
function wingSetBasis(w, dir) { w.f = dir; w.r = V.norm(V.cross([0, 1, 0], dir)); w.u = V.cross(dir, w.r); }
function wingTakeoff(W, w, dt) {
  const P = W.player, T = WINGMAN.takeoff;
  const gh = (w.ac && w.ac.gearH) || (P && P.ac && P.ac.gearH) || 1.8;
  const gy = () => terrainH(w.pos[0], w.pos[2]) + gh;
  w.ab = false; w.heat = 1;
  if (w.gs === 'PARK') {
    if (W.phase === 'TAKEOFF') { w.status = 'PARKED'; return; }   // 미션 업데이트(INTERCEPT/STRIKE 진입) 즉시 출발
    w.gs = 'ROLL';
  }
  if (w.gs === 'FORM') {
    if (P.alive && P.onGround) {   // 플레이어와 같은 속도로 나란히 활주
      w.vel = [P.vel[0], 0, P.vel[2]]; w.pos = V.madd(w.pos, w.vel, dt); w.pos[1] = gy(); w.status = 'TKOFF';
      if (V.len(w.vel) > 1) wingSetBasis(w, V.norm(w.vel));
      return;
    }
    w.gs = 'CLIMB';   // 플레이어가 떴다 → 같이 이륙
  }
  const hv = V.len([w.vel[0], 0, w.vel[2]]), hdir = hv > 1 ? [w.vel[0] / hv, 0, w.vel[2] / hv] : [0, 0, 1];
  w.status = 'TKOFF';
  if (w.gs === 'ROLL') {
    const spd = V.len(w.vel) + T.accel * dt;
    w.vel = V.mul(hdir, spd); w.pos = V.madd(w.pos, w.vel, dt); w.pos[1] = gy(); wingSetBasis(w, hdir);
    if (spd >= T.vr) w.gs = 'CLIMB';
    return;
  }
  // CLIMB: 상승각 고정 + 속도 증가, 충분히 올라가면 일반 AI로 넘긴다
  const spd = Math.min(Math.max(V.len(w.vel), T.vr) + 4 * dt, T.climbSpd), c = T.climbDeg * D2R;
  const dir = V.norm([hdir[0] * Math.cos(c), Math.sin(c), hdir[2] * Math.cos(c)]);
  w.vel = V.mul(dir, spd); w.pos = V.madd(w.pos, w.vel, dt); wingSetBasis(w, dir); w.ab = !w.isCasWingman && spd > 100;
  if (w.pos[1] - terrainH(w.pos[0], w.pos[2]) > T.handoffAGL) {
    w.gs = null;
    w.status = w.isCasWingman ? 'ENGAGE' : 'WAIT';
    if (w.isCasWingman && (w.rearmCount || 0) > 0) {
      msg(W, `${w.code} (A-10C): 재이륙 완료 — 전선 복귀!`, 3);
    }
  }
}
function wingOrbitDir(w) {
  const rx = w.pos[0], rz = w.pos[2], r = Math.hypot(rx, rz) || 1, R = WINGMAN.orbitR;
  const tan = [-rz / r, 0, rx / r], rad = [rx / r, 0, rz / r], k = clamp((R - r) / R, -1, 1) * 1.5;   // 반경 안쪽이면 바깥으로, 바깥이면 안쪽으로
  const d = V.add(tan, V.mul(rad, k)); d[1] = clamp((WINGMAN.orbitAlt - w.pos[1]) * 0.002, -0.2, 0.2);
  return V.norm(d);
}
function aiWingman(W, w, dt) {
  w.t += dt; w.mslT -= dt; w.msl9T -= dt;
  if (w.gs) { wingTakeoff(W, w, dt); return; }
  // 윙맨 공용 미사일/SAM 방어 기만체(채프·플레어) 대응
  if (!w.isUav45 && w.rtbState !== 'ROLLOUT' && w.rtbState !== 'REARM') {
    aiDefense(W, w, dt);
  }
  // 미션 3 아군 A-10C: 중파 손상 또는 탄약 소진 시 개별적으로 기지 활주로 귀환 -> 착륙 -> 수리/재무장 -> 재이륙 복귀
  if (w.rtbState) { stepWingmanRtb(W, w, dt); return; }
  if (w.isCasWingman && isCasSevereDamage(w)) {
    w.rtbState = 'RTB';
    w.dmgRtb = true;
    w.status = 'DMG_RTB';
    w.tgt = null;
    w.rocketBurstRem = 0;
    msg(W, `${w.code} (A-10C): 중파 피해 발생 — 긴급 기지 귀환 및 수리 시도!`, 3.5);
    stepWingmanRtb(W, w, dt);
    return;
  }
  if (w.isCasWingman && isCasWinchester(w) && W.ground && W.ground.some((g) => g.alive)) {
    w.rtbState = 'RTB';
    w.dmgRtb = false;
    w.status = 'RTB';
    w.tgt = null;
    w.rocketBurstRem = 0;
    msg(W, `${w.code} (A-10C): 무장 소진 — 기지 활주로 귀환·재무장 진행`, 3.5);
    stepWingmanRtb(W, w, dt);
    return;
  }

  // [UAV-45 Malebolge 전용] 10,000 lb 연료 소모 (F-16C 연비 기준, 애프터버너 가동 시 3배) 및 미사일 회피
  if (w.isUav45 && w.fuel != null) {
    const burn = UAV45_SPEC.burnDry * (w.ab ? UAV45_SPEC.abMul : 1);
    w.fuel = Math.max(0, w.fuel - burn * dt);
    if (w.fuel <= 0) {
      msg(W, `${w.code} (UAV-45): 연료 소진으로 자폭합니다`, 3);
      killAc(W, w, 'UAV-45 연료 소진');
      return;
    }
  }

  const P = W.player, T = w.tgt && w.tgt.alive ? w.tgt : null;
  w.agmT = Math.max(0, (w.agmT || 0) - dt);
  w.bombCd = Math.max(0, (w.bombCd || 0) - dt);
  w.rocketCd = Math.max(0, (w.rocketCd || 0) - dt);
  w.egressT = Math.max(0, (w.egressT || 0) - dt);
  let dd, spd = 250, nmax = w.isUav45 ? 9.5 : 8;
  const isSurfaceOrXanxus = T && (T.kind === 'aag' || T.kind === 'sam' || T.kind === 'silo' || T.kind === 'ship' || T.kind === 'tank' || T.kind === 'apc' || T.isXanxusPart);
  if (isSurfaceOrXanxus) {
    const rel = V.sub(T.pos, w.pos), d = V.len(rel), ang = V.angle(rel, w.f);
    if (w.isCasWingman) {
      const agl = w.pos[1] - terrainH(w.pos[0], w.pos[2]);
      const dMul = casWingDmgMul();
      const hasAnyBomb = (w.st.cbu87 || 0) > 0 || (w.st.bomb || 0) > 0;
      if (d < 520 || (agl < 155 && d < 1200)) w.egressT = Math.max(w.egressT || 0, 4.4);
      if (w.egressT > 0) {
        // 공격 통과 후 상승 이탈하여 다음 폭격/소사 패스 고도(750m+) 확보
        const away = V.norm([w.f[0], 0.42, w.f[2]]);
        dd = away;
        spd = 195;
        nmax = 6.2;
      } else {
        // 폭탄 보유 시 중거리에서 폭격 고도(650~850m)를 유지하며 CCIP 진입, 소사 시 표적 정조준 강하
        const aimAltOff = (hasAnyBomb && d > 1900) ? clamp(720 - agl, -180, 460) : (d > 2400 ? 320 : 22);
        dd = V.norm(V.add(rel, [0, aimAltOff, 0]));
        spd = d > 4500 ? 205 : 185;
        nmax = 6.5;
      }
      if (!wingCapped(T) && w.egressT <= 0) {
        // 1) 원거리 AGM-65 매버릭 (4.0~13.5km)
        if ((w.st.agm || 0) > 0 && w.agmT <= 0 && d < 13500 && d > 3200 && ang < 32 * D2R) {
          w.st.agm--;
          w.agmT = 6.5;
          if (typeof launchAgm === 'function') {
            const agm = launchAgm(W, w, T.pos);
            agm.targetEntity = T;
            agm.wingMul = dMul;
          }
          msg(W, `${w.code} (A-10C): RIFLE (AGM-65)`, 2);
        }
        // 2) CBU-87 확산탄 / Mk 84 자유낙하폭탄 — 실제 CCIP 탄도(bombImpact) 일치 시점 정밀 투하
        if (hasAnyBomb && w.bombCd <= 0 && d < 4800 && d > 650 && ang < 28 * D2R && agl > 210) {
          const bType = wingPickCasBombType(W, w, T);
          if (bType) {
            const relPos = V.madd(w.pos, w.u, -1.2);
            const imp = typeof bombImpact === 'function' ? bombImpact(bType, relPos, w.vel, 1 / 30, 35) : null;
            const tol = bType === 'cbu87' ? 88 : 50;
            const ccipHit = imp && V.dist(imp.pos, T.pos) <= tol;
            const closeFallback = d < 1450 && ang < 14 * D2R && w.vel[1] <= 12;
            if (ccipHit || closeFallback) {
              if (bType === 'cbu87') w.st.cbu87--; else w.st.bomb--;
              w.bombCd = 5.5;
              W.bombs.push({ id: ++_id, fromWing: true, wingMul: dMul, type: bType, pos: relPos, vel: w.vel.slice(), t: 0, alive: true, trail: [] });
              msg(W, bType === 'cbu87' ? `${w.code} (A-10C): CBU-87 확산탄 투하!` : `${w.code} (A-10C): Mk 84 자유낙하폭탄 투하!`, 2.2);
            }
          }
        }
        // 3) Hydra-70 2.75인치 로켓 4~6발 연사 살보 (0.95~3.6km)
        if ((w.rocketBurstRem || 0) > 0 && (w.st.rocket || 0) > 0) {
          if (w.rocketCd <= 0 && d < 3900 && d > 650 && ang < 20 * D2R && typeof fireWingRocket === 'function') {
            fireWingRocket(W, w, T, dMul);
            w.rocketBurstRem--;
            w.rocketCd = w.rocketBurstRem > 0 ? 0.14 : 5.0;
          }
        } else if ((w.st.rocket || 0) > 0 && w.rocketCd <= 0 && d < 3600 && d > 950 && ang < 15 * D2R && typeof fireWingRocket === 'function') {
          const cnt = Math.min(w.st.rocket, 4 + ((rnd() * 3) | 0));
          fireWingRocket(W, w, T, dMul);
          w.rocketBurstRem = cnt - 1;
          w.rocketCd = 0.14;
          msg(W, `${w.code} (A-10C): Hydra-70 로켓 일제 사격!`, 2);
        }
        // 4) GAU-8/A 30mm 어벤저 기관포 소사 (컴뱃 믹스: DU + HEI 22m 광역)
        if ((w.st.gun || 0) > 0 && d < 2050 && d > 420 && ang < 6.5 * D2R) {
          gunFire(W, w, dt, 0.0055, 18, 65);
        }
      }
    } else {
      const agl = w.pos[1] - terrainH(w.pos[0], w.pos[2]);
      if (d < 560 || (agl < 180 && d < 1200)) w.egressT = Math.max(w.egressT || 0, 4.0);
      if (w.egressT > 0) {
        dd = V.norm([w.f[0], 0.45, w.f[2]]);
        spd = w.isUav45 ? 340 : 280;
      } else {
        const hasBomb = (w.st.bomb || 0) > 0;
        const aimOff = (hasBomb && d > 1900) ? clamp(760 - agl, -160, 480) : 35;
        dd = V.norm(V.add(rel, [0, aimOff, 0]));
        spd = w.isUav45 ? 340 : (hasBomb && d < 4200 ? 245 : 295);
      }
      // 미션 2 멀티롤 편대 및 미션 5.6 ESF 호위 전투기 공대지 마무리(AGM / 유도폭탄 KAB-500 / 기총 소사)
      if (!w.isUav45 && w.egressT <= 0 && (w.m56Cleanup || !wingCapped(T))) {
        const agmMaxD = w.m56Cleanup ? 16000 : 14000;
        const agmMinD = w.m56Cleanup ? 1600 : 2200;
        if ((w.st.agm || 0) > 0 && w.agmT <= 0 && d < agmMaxD && d > agmMinD && ang < 36 * D2R) {
          w.st.agm--;
          w.agmT = w.m56Cleanup ? 3.8 : 7.5;
          if (typeof launchAgm === 'function') {
            const agm = launchAgm(W, w, T.pos);
            agm.targetEntity = T;
            if (w.m56Cleanup) agm.wingMul = 1.0;
          }
          msg(W, `${w.squadLabel || w.code}: RIFLE (${w.m56Cleanup ? 'Kh-29T' : 'AGM-65'})`, 2);
        } else if ((w.st.bomb || 0) > 0 && w.bombCd <= 0 && d < (w.m56Cleanup ? 6200 : 4600) && d > 550 && ang < 30 * D2R && agl > 180) {
          const bType = w.bombType || 'mk84';
          const relPos = V.madd(w.pos, w.u, -1.0);
          if (bType === 'kab500') {
            w.st.bomb--; w.bombCd = w.m56Cleanup ? 3.4 : 8.0;
            W.bombs.push({
              id: ++_id, fromWing: true, wingMul: w.m56Cleanup ? 1.0 : 0.5,
              stealthGuided: !!w.m56Cleanup, guideGmax: 7.0, targetEntity: T,
              type: bType, pos: relPos, vel: w.vel.slice(), t: 0, alive: true, trail: [], target: T.pos.slice(),
            });
            msg(W, `${w.squadLabel || w.code}: BOMBS AWAY (KAB-500)`, 2);
          } else {
            const imp = typeof bombImpact === 'function' ? bombImpact(bType, relPos, w.vel, 1 / 30, 35) : null;
            const ccipHit = imp && V.dist(imp.pos, T.pos) <= 56;
            const closeFallback = d < 1450 && ang < 14 * D2R && w.vel[1] <= 12;
            if (ccipHit || closeFallback) {
              w.st.bomb--; w.bombCd = 6.5;
              W.bombs.push({ id: ++_id, fromWing: true, type: bType, pos: relPos, vel: w.vel.slice(), t: 0, alive: true, trail: [] });
              msg(W, `${w.squadLabel || w.code}: BOMBS AWAY (${bType.toUpperCase()})`, 2);
            }
          }
        }
        if (w.m56Cleanup && (w.st.gun || 0) > 0 && d < 2200 && d > 380 && ang < 8.5 * D2R) {
          gunFire(W, w, dt, 0.006, 22, 45);
        }
      }
      // 스커트가 아닌 육상전함 부위는 공대공 미사일(AIM-120 / AIM-9X)로도 사격 가능
      if (!w.isUav45 && T.isXanxusPart && T.partType !== 'sideSkirt' && !wingCapped(T)) {
        const inFlight = () => W.missiles.some((m) => m.alive && m.owner === w && m.tgt === T);
        if (!w.radomeDead && d < 12000 && d > 1800 && (w.st.aim120 || 0) > 0 && w.mslT <= 0 && ang < 40 * D2R && !inFlight()) {
          w.st.aim120--; w.mslT = 9; launch(W, w, 'aim120', T); msg(W, `${w.squadLabel || w.code}: FOX THREE`, 2);
        } else if (d < 5500 && (w.st.aim9 || 0) > 0 && w.msl9T <= 0 && ang < 28 * D2R && !inFlight()) {
          w.st.aim9--; w.msl9T = 7; launch(W, w, 'aim9', T); msg(W, `${w.squadLabel || w.code}: FOX TWO`, 2);
        }
      }
      if (w.egressT <= 0 && d < (w.isUav45 ? 2300 : 2100) && d > 420 && ang < (w.isUav45 ? 6.5 : 5) * D2R && !(T.isXanxusPart && T.partType === 'sideSkirt')) {
        gunFire(W, w, dt, w.isUav45 ? 0.0045 : 0.006, w.isUav45 ? 6 : 4, w.isUav45 ? 100 : 60);
      }
    }
  } else if (T) {
    if ((w.ac && w.ac.noRadar) || w.silent) {
      w.rad = { state: 'NONE', t: 0, lost: 0 };
    } else {
      w.rtick -= dt; if (w.rtick <= 0) { w.rtick += 0.1; aiRadar(W, w, T, dt); }
    }
    const rel = V.sub(T.pos, w.pos), d = V.len(rel);
    const ang = V.angle(rel, w.f);
    const w1Key = (w.slot1 && WPN[w.slot1]) ? w.slot1 : 'aim9';
    const w2Key = (w.slot2 && WPN[w.slot2]) ? w.slot2 : 'aim120';
    const w3Key = (w.slot3 && WPN[w.slot3]) ? w.slot3 : 'aim7';
    const w2IsIr = !!(WPN[w2Key] && WPN[w2Key].seek === 'IR');
    const w3IsArh = !!(WPN[w3Key] && WPN[w3Key].seek === 'ARH');

    if (w.isUav45 || w.aiTier === 'ace' || w.aiTier === 'ace_std') {
      const isTrueAce = w.isUav45 || w.aiTier === 'ace';
      const baseG = w.gMax || (isTrueAce ? 9.5 : 8.5);
      if (d < (isTrueAce ? 6500 : 8500)) {
        const bfm = aceDogfightBfm(W, w, T, rel, d);
        dd = bfm.dd;
        spd = d < 1400 ? clamp(V.len(T.vel) + (d - 550) * 0.25, 160, 380) : Math.max(bfm.spd, isTrueAce ? 330 : 295);
        nmax = Math.max(bfm.nmax, baseG);
        if (isTrueAce && ang < 28 * D2R && d < 2200) {
          const tof = d / GUN_MUZZLE;
          const leadPt = [
            T.pos[0] + (T.vel[0] - w.vel[0]) * tof,
            T.pos[1] + (T.vel[1] - w.vel[1]) * tof + 0.5 * G0 * tof * tof,
            T.pos[2] + (T.vel[2] - w.vel[2]) * tof,
          ];
          dd = V.norm(V.sub(leadPt, w.pos));
        }
      } else {
        const lp = V.madd(T.pos, T.vel, d / 750);
        dd = V.norm(V.sub(lp, w.pos));
        spd = isTrueAce ? 410 : 370;
        nmax = baseG;
      }
      if (!w.isUav45) {
        const inFlight = () => W.missiles.some((m) => m.alive && m.owner === w && m.tgt === T);
        if ((w2IsIr ? irLockOK(w, T, null, AI_IR_CONE_DEG) : wingRadarOk(W, w, T)) && d < ENGAGE_RANGE && d > (isTrueAce ? 2400 : 3500) && (w.st.aim120 || 0) > 0 && w.mslT <= 0 && ang < 50 * D2R && !inFlight()) {
          w.st.aim120--; w.mslT = isTrueAce ? 7 : 10; launch(W, w, w2Key, T); msg(W, `${w.squadLabel || w.code}: ${w2IsIr ? 'FOX TWO' : 'FOX THREE'}`, 2);
        } else if ((w3IsArh ? wingRadarOk(W, w, T) : w.rad.state === 'STT') && d < ENGAGE_RANGE && d > 3000 && (w.st.aim7 || 0) > 0 && w.mslT <= 0 && ang < 45 * D2R && !inFlight()) {
          w.st.aim7--; w.mslT = isTrueAce ? 8 : 11; launch(W, w, w3Key, T); msg(W, `${w.squadLabel || w.code}: ${w3IsArh ? 'FOX THREE' : 'FOX ONE'}`, 2);
        }
        if (d < 6000 && ang < 30 * D2R && (w.st.aim9 || 0) > 0 && w.msl9T <= 0 && !inFlight() && irLockOK(w, T, null, AI_IR_CONE_DEG)) {
          w.st.aim9--; w.msl9T = isTrueAce ? 5 : 7; launch(W, w, w1Key, T); msg(W, `${w.squadLabel || w.code}: FOX TWO`, 2);
        }
      }
      if (d < (isTrueAce ? 1750 : 1250) && ang < (isTrueAce ? 7.5 : 5.5) * D2R) {
        gunFire(W, w, dt, isTrueAce ? 0.0045 : 0.0055, isTrueAce ? 6 : 5, isTrueAce ? 100 : 80);
      }
    } else if (w.aiTier === 'easy_std') {
      const lp = V.madd(T.pos, T.vel, d / 540);
      dd = rotV(V.norm(V.sub(lp, w.pos)), [0, 1, 0], Math.sin(w.t * 0.8 + w.weave) * 7 * D2R);
      spd = d > 15000 ? 360 : 285;
      nmax = 6.5;
      const inFlight = () => W.missiles.some((m) => m.alive && m.owner === w && m.tgt === T);
      if ((w2IsIr ? irLockOK(w, T, null, AI_IR_CONE_DEG) : wingRadarOk(W, w, T)) && d < ENGAGE_RANGE * 0.75 && d > 4500 && (w.st.aim120 || 0) > 0 && w.mslT <= 0 && ang < 40 * D2R && !inFlight()) {
        w.st.aim120--; w.mslT = 16; launch(W, w, w2Key, T); msg(W, `${w.squadLabel || w.code}: ${w2IsIr ? 'FOX TWO' : 'FOX THREE'}`, 2);
      } else if ((w3IsArh ? wingRadarOk(W, w, T) : w.rad.state === 'STT') && d < ENGAGE_RANGE * 0.75 && d > 4000 && (w.st.aim7 || 0) > 0 && w.mslT <= 0 && ang < 38 * D2R && !inFlight()) {
        w.st.aim7--; w.mslT = 16; launch(W, w, w3Key, T); msg(W, `${w.squadLabel || w.code}: ${w3IsArh ? 'FOX THREE' : 'FOX ONE'}`, 2);
      }
      if (d < 3800 && ang < 20 * D2R && (w.st.aim9 || 0) > 0 && w.msl9T <= 0 && !inFlight() && irLockOK(w, T, null, AI_IR_CONE_DEG)) {
        w.st.aim9--; w.msl9T = 12; launch(W, w, w1Key, T); msg(W, `${w.squadLabel || w.code}: FOX TWO`, 2);
      }
      if (d < 850 && ang < 3.5 * D2R) gunFire(W, w, dt, 0.008, 4, 50);
    } else {
      const lp = V.madd(T.pos, T.vel, d / 600);
      dd = rotV(V.norm(V.sub(lp, w.pos)), [0, 1, 0], Math.sin(w.t * 0.9 + w.weave) * 3 * D2R);
      spd = d > 15000 ? 420 : 330;
      const isHardcoreApex = typeof isHardcoreApexDiff === 'function' && isHardcoreApexDiff();
      const inFlight = () => W.missiles.some((m) => m.alive && m.owner === w && m.tgt === T);
      if ((w2IsIr ? irLockOK(w, T, null, AI_IR_CONE_DEG) : wingRadarOk(W, w, T)) && d < ENGAGE_RANGE && d > 4000 && (w.st.aim120 || 0) > 0 && w.mslT <= 0 && ang < 50 * D2R && !inFlight()) {
        w.st.aim120--; w.mslT = isHardcoreApex ? 12 : 8.5; launch(W, w, w2Key, T); msg(W, `${w.code}: ${w2IsIr ? 'FOX TWO' : 'FOX THREE'}`, 2);
      } else if ((w3IsArh ? wingRadarOk(W, w, T) : w.rad.state === 'STT') && d < ENGAGE_RANGE && d > 3500 && (w.st.aim7 || 0) > 0 && w.mslT <= 0 && ang < 45 * D2R && !inFlight()) {
        w.st.aim7--; w.mslT = isHardcoreApex ? 13 : 9.5; launch(W, w, w3Key, T); msg(W, `${w.code}: ${w3IsArh ? 'FOX THREE' : 'FOX ONE'}`, 2);
      }
      if (d < 5000 && ang < 25 * D2R && (w.st.aim9 || 0) > 0 && w.msl9T <= 0 && !inFlight() && irLockOK(w, T, null, AI_IR_CONE_DEG)) {
        w.st.aim9--; w.msl9T = isHardcoreApex ? 8 : 6; launch(W, w, w1Key, T); msg(W, `${w.code}: FOX TWO`, 2);
      }
      if (d < 1000 && ang < 4 * D2R) gunFire(W, w, dt, 0.006, 4, 60);
    }
  } else {
    if (w.rad.state !== 'NONE') w.rad = { state: 'NONE', t: 0, lost: 0 };
    const landing = P.gear && P.pos[1] - terrainH(P.pos[0], P.pos[2]) < 1200;
    if (P.onGround || landing || !P.alive) { dd = wingOrbitDir(w); spd = 250; }
    else {
      const hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]], s = WINGMAN.slots[w.idx % WINGMAN.slots.length];
      const slot = V.add(V.add(V.add(P.pos, V.mul(hr, s[0])), V.mul(hf, s[1])), [0, s[2], 0]), to = V.sub(slot, w.pos), dist = V.len(to);
      dd = dist < 150 ? V.norm(P.vel.map((x, i) => i === 1 ? x * 0.3 : x)) : V.norm(to);
      spd = clamp(V.len(P.vel) + clamp(V.dot(to, hf) * 0.3, -80, 120), 150, 450);
    }
  }
  if (!w.isUav45 && w.def && W.t >= w.def.react && w.def.m && w.def.m.alive) {
    dd = defDir(W, w);
    spd = Math.max(spd, w.isCasWingman ? 195 : 320);
  }
  flyAI(w, dd, spd, nmax, dt);
}
function stepWingmen(W, dt) {
  if (!W.wingmen || !W.wingmen.length) return;
  W.wingT -= dt; if (W.wingT <= 0) { W.wingT += WINGMAN.retarget; assignWingTargets(W); }
  for (const w of W.wingmen) if (w.alive) aiWingman(W, w, dt);
}


// =====================================================================
// 미션 5.5: X-40 NIGHTMARE (에이스 격추 직후 대사창 브릿지 -> 30km 비행 -> 보스전)
// =====================================================================
function beginMission55Transition(W, killedAceKey) {
  if (typeof markMissionClearKey === 'function') {
    markMissionClearKey('m6');
    if (killedAceKey) markMissionClearKey('ace_' + killedAceKey);
  }
  const P = W.player;
  W.m5AceKey = killedAceKey || 'su57';
  W.mission = 6.5;
  if (typeof initMissionEnvironment === 'function') initMissionEnvironment(W);
  W.phase = 'M55_APPROACH';
  W.over = null;
  W.outroDone = false;
  W.escorts = [];
  W.bombers = [];
  W.missiles = [];
  W.sams = [];
  W.altMissiles = [];
  W.radioQueue = [];
  W.radioCur = null;

  // M6 -> M6.5 긴급 공중 재보급·완전 복구: 연료·탄약·기만체·기체 내구도 및 모든 서브시스템(레이더/FCS/엔진/주익/동체/화재) 100% 복구!
  P.fuel = P.ac.fuelLb;
  if (P.extFuelMax > 0) P.extFuel = P.extFuelMax;
  P.hp = P.ac.hp;
  if (P.subsys) {
    for (const sk of ['cockpit', 'computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR']) {
      const sb = P.subsys[sk];
      if (!sb) continue;
      sb.dead = false;
      sb.ratio = 0;
      sb.dmg = 0;
      sb.sev = 0;
    }
    P.subsys.fires = {};
  }
  P.engFuelCut = { L: false, R: false };
  P.engExtinguished = { L: false, R: false };
  P.engExploded = { L: false, R: false };
  P.engFireSec = { L: 0, R: 0 };
  P.engThermalDmg = { L: null, R: null };
  P.engSpoolT = { L: 0, R: 0 };
  P.engVibAmp = 0;
  P.fireFuelBurnLbPerSec = 0;
  const refList = typeof loadoutsOf === 'function' ? loadoutsOf(P.ac, 6) : null;
  const refL = P.customLoadout || (refList && refList[clamp(P.loadoutIdx || 0, 0, Math.max(0, refList.length - 1))]);
  if (refL && typeof loadoutStores === 'function' && P.st) {
    const fullSt = loadoutStores(P.ac, refL);
    for (const k of Object.keys(fullSt)) {
      P.st[k] = Math.max(P.st[k] || 0, fullSt[k] || 0);
    }
    restorePylonStores(P, refL);
  } else if (P.st) {
    const cmMax = (P.ac && P.ac.cmMax) || 30;
    P.st.cm = Math.max(P.st.cm || 0, cmMax);
    P.st.chaff = Math.max(P.st.chaff || 0, cmMax);
    P.st.flare = Math.max(P.st.flare || 0, cmMax);
  }

  const hv = V.len([P.f[0], 0, P.f[2]]) > 0.1 ? V.norm([P.f[0], 0, P.f[2]]) : [0, 0, -1];
  const navDir = hv[2] <= 0 ? hv : [0, 0, -1];
  W.m55NavPt = [P.pos[0] + navDir[0] * MISSION55.baseDist, Math.max(2500, P.pos[1]), P.pos[2] + navDir[2] * MISSION55.baseDist];

  W.pendingM55Story = true;
  if (typeof saveCheckpoint === 'function') {
    saveCheckpoint(W, 'X-40 긴급 요격 (기지 30km 복귀)', { resupplyOnLoad: true, persistent: true });
  }
  call(W, 'EMERGENCY RESUPPLY COMPLETE — FLY 30KM SOUTH TO BASE!', '#ff3a3a');
  msg(W, '긴급 공중 재보급·완전 복구 완료(연료·탄약·기만체·내구도·부위 100%)! 기지 상공에 미확인 실험기(X-40) 포착 — 남쪽 기지(30km)로 복귀하라!', 9);
}

// 기지 상공(30km 지점) 도달 및 등장 컷신 완료 시: 대공 무장 세팅 강제 변경 + 연료 만재 재보급 + 보스 스폰!
function applyMission55ResupplyAndSpawn(W) {
  const P = W.player;
  const aaList = loadoutsOf(P.ac, 1);
  const aaL = aaList[0];
  P.st = loadoutStores(P.ac, aaL);
  restorePylonStores(P, aaL);   // 강제 대공 무장: 커스텀 파일런 재고가 남으면 발사가 막힌다
  P.maxAim9 = aaL.aim9;
  P.bombType = null;
  P.bombArms = [];
  P.hasSdb = !!(aaL.sdb || aaL.gbu31);
  P.hasGbu31 = !!aaL.gbu31;
  P.hasAgm = !!aaL.agm;
  P.hasKh59 = !!aaL.kh59;
  P.hasKh69 = !!aaL.kh69;
  P.hasKh29 = !!aaL.kh29;
  P.hasKh47 = !!aaL.kh47;
  P.hasAshm = !!aaL.ashm;
  P.hasKh31p = !!(aaL.kh31p || aaL.aargm);
  P.hasAargm = !!aaL.aargm;
  P.hasAdmm = !!(aaL.admm || aaL.bmlu);
  P.hasBmlu = !!aaL.bmlu;
  P.maxAdmm = (aaL.admm || aaL.bmlu) || 0;
  P.admmRegenT = -1;
  P.hasUav45 = !!aaL.uav45;
  P.uavType = aaL.uavType || null;
  P.hasRailgun = !!(P.ac.hasRailgun || aaL.hasRailgun);
  P.railgunSpec = aaL.railgunSpec || P.ac.railgunSpec || null;
  if (P.hasRailgun && typeof ensureRailgunState === 'function') ensureRailgunState(P, getRailgunSpec(P));
  P.slot1 = aaL.aim9Type ? (aaL.aim9Type === 'mica_ir' && micaIrNgUnlocked() ? 'mica_ir_ng' : aaL.aim9Type) : null;
  P.slot2 = aaL.aim120Type ? (aaL.aim120Type === 'mica_em' && micaEmNgUnlocked() ? 'mica_em_ng' : aaL.aim120Type) : (aaL.aim120 > 0 && aim120dUnlocked() ? 'aim120d' : null);
  P.slot3 = aaL.aim7Type || (aaL.aim7 > 0 && aim7pUnlocked() ? 'aim7p' : null);
  P.wsel = P.st.aim120 > 0 ? 2 : P.st.aim7 > 0 ? 3 : 1;
  P.hp = Math.max(P.hp, P.ac.hp);
  P.fuel = P.ac.fuelLb;
  if (P.subsys) {
    for (const sk of ['cockpit', 'computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR']) {
      const sb = P.subsys[sk];
      if (!sb) continue;
      sb.dead = false;
      sb.ratio = 0;
      sb.dmg = 0;
      sb.sev = 0;
    }
    P.subsys.fires = {};
  }
  P.engFuelCut = { L: false, R: false };
  P.engExtinguished = { L: false, R: false };
  P.engExploded = { L: false, R: false };
  P.engFireSec = { L: 0, R: 0 };
  P.engThermalDmg = { L: null, R: null };
  P.engSpoolT = { L: 0, R: 0 };
  P.engVibAmp = 0;
  P.fireFuelBurnLbPerSec = 0;
  P.regenT = -1;
  if (P.cmReady) P.cmReady.fill(0);
  if (P.dircmReady) P.dircmReady.fill(0);

  W.phase = 'M55_BOSS';
  spawnX40Boss(W);
  if (typeof saveCheckpoint === 'function') {
    saveCheckpoint(W, 'MOON 11 (X-40 나이트메어) 결전', { resupplyOnLoad: true, persistent: true });
  }
}

function getMission55BridgeLines(W) {
  const aceKey = (W && W.m5AceKey) || 'su57';
  const S5 = typeof SCENARIO !== 'undefined' ? SCENARIO[6] : null;
  const S55 = typeof SCENARIO !== 'undefined' ? SCENARIO[6.5] : null;
  const aceOutro = (S5 && S5.outroByAce && (S5.outroByAce[aceKey] || S5.outroByAce.su57)) || [];
  const alertLines = (S55 && S55.ingame && S55.ingame.alert) ? S55.ingame.alert.map(([s, t]) => [s, t]) : [];
  const raw = aceOutro.concat(alertLines);
  return raw.map(([spk, tx]) => {
    const realSpk = formatLineText(spk, W);
    const m = speakerMeta(realSpk);
    return { speaker: m.name, role: m.role, col: m.col, text: formatLineText(tx, W), isFinalTitle: false };
  });
}

function spawnX40Boss(W) {
  const P = W.player;
  W.m55Awacs = '플라스크';
  const hv = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, -1];
  const spawnPos = [P.pos[0] + hv[0] * 12000, Math.max(3200, P.pos[1] + 500), P.pos[2] + hv[2] * 12000];
  const fwd = V.mul(hv, -1);
  const e = mkEscort('16', spawnPos, 0, fwd);
  e.ace = 'x40';
  e.isX40 = true;
  e.code = 'X40';
  e.callsign = 'MOON 11';
  e.hfwd = fwd; e.hside = [-fwd[2], 0, fwd[0]]; e.hunt = true;
  e.hp = e.hpMax = MISSION55.bossHp;
  e.gLimit = MISSION55.initG;
  e.gMax = MISSION55.initG;
  e.stealthLock = 0;
  e.hasRailgun = true;
  e.rg = { state: 'IDLE', timer: 0, burstLeft: 0, burstT: 0, cd: 5.0, aimDir: fwd.slice() };
  e.st = { aim120: 0, aim7: 0, aim9: MISSION55.aim9Max, gun: 9999, cm: 45 };
  e.aim9RegenTimer = 0;
  e.uavSpawned = false;
  e.uavWaveCount = 0;
  W.escorts.push(e);
  W.aceKey = 'x40';
  call(W, 'AIR RESUPPLY & AA LOADOUT — ENGAGE MOON 11!', '#ff3a3a');
  msg(W, '기지 상공 도달: 연료 재급유 및 대공 무장 전환 완료! MOON 11 (X-40 Nightmare) 교전 개시!', 8);
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'bossSpawn', true);
}

function spawnX40Uavs(W, boss, waveNum) {
  const wNum = waveNum || ((boss.uavWaveCount || 0) + 1);
  boss.uavWaveCount = wNum;
  boss.uavSpawned = true;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const pos = V.add(boss.pos, V.mul(boss.r, side * 35));
    const uav = mkEscort('16', pos, side, boss.f.slice());
    uav.isUav = true;
    uav.code = 'UAV';
    uav.callsign = `SLAVE UAV #${(wNum - 1) * 2 + i + 1}`;
    uav.hp = uav.hpMax = X40_UAV.hp;
    uav.radius = 4.5;
    uav.gMax = X40_UAV.gMax;
    uav.hunt = true;
    uav.st = { aim120: 0, aim7: 0, aim9: 0, gun: 99999, cm: 0 };
    W.escorts.push(uav);
  }
  if (typeof startSquadReinforceCutscene === 'function') {
    startSquadReinforceCutscene(W, wNum);
  } else {
    spawnM55AlliedSquadron(W, wNum);
  }
}

function spawnM55AlliedSquadron(W, waveNum) {
  const P = W.player;
  if (!W.wingmen) W.wingmen = [];
  const hv = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, -1];
  const hr = [hv[2], 0, -hv[0]];

  const addAlliedWingman = (acKey, code, squadName, squadLabel, aiTier, pos, vel, customSt, hasJamAura) => {
    const ac = AIRCRAFT[acKey] || AIRCRAFT.f15;
    const idx = W.wingmen.length;
    const w = mkWingman(idx, pos, vel, acKey);
    w.isSquadAlly = true;
    w.code = code;
    w.squadName = squadName;
    w.squadLabel = squadLabel;
    w.model = acKey;
    w.aiTier = aiTier;
    w.ace = aiTier === 'ace' ? (acKey === 'f35c' ? 'f35c' : acKey === 'f16v' ? '16' : acKey === 'ea18g' ? '18' : '15') : null;
    w.hp = w.hpMax = Math.round(ac.hp * 0.5);
    w.gMax = aiTier === 'ace' ? 9.5 : aiTier === 'ace_std' ? 8.5 : 6.5;
    w.stealthLock = ac.stealthLock || 0;
    if (customSt) {
      w.st = Object.assign({}, w.st, customSt);
      w.baseSt = Object.assign({}, w.st);
    }
    if (hasJamAura) {
      w.hasJamAura = true;
    }
    W.wingmen.push(w);
  };

  if (waveNum === 1) {
    // 1차 증원: 나이트 편대 (F-35C 2기: 블랙 호크, 부두) + 베리타스 편대 (EA-18G 4기: 치히로, 코타마, 하레, 마키 — 플레이어 및 주변 기체 전자전 재밍 지원!)
    W.m55Awacs = '플라스크';
    if (P && P.alive) P.jamT = Math.max(P.jamT || 0, JAM.duration); // 베리타스 합류 즉시 플레이어에게도 광역 전자전 버프 부여
    const members = [
      { ac: 'f35c',  code: 'KNT2', squad: 'KNIGHT',  label: "나이트 2 '블랙 호크'", tier: 'ace_std', fo: -180, so: -220, yo: 90,  st: { aim120: 6, aim7: 0, aim9: 2, gun: 220, cm: 0 }, jam: false },
      { ac: 'f35c',  code: 'KNT5', squad: 'KNIGHT',  label: "나이트 5 '부두'",      tier: 'ace_std', fo: -180, so: 220,  yo: 90,  st: { aim120: 6, aim7: 0, aim9: 2, gun: 220, cm: 0 }, jam: false },
      { ac: 'f16v',  code: 'VRT1', squad: 'VERITAS', label: "베리타스 1 '치히로'",  tier: 'ace',     fo: -300, so: -360, yo: 40,  st: { aim120: 6, aim7: 0, aim9: 2, gun: 511, cm: 0 }, jam: true  },
      { ac: 'f16v',  code: 'VRT2', squad: 'VERITAS', label: "베리타스 2 '코타마'",  tier: 'ace_std', fo: -300, so: -120, yo: 40,  st: { aim120: 6, aim7: 0, aim9: 2, gun: 511, cm: 0 }, jam: true  },
      { ac: 'f16v',  code: 'VRT3', squad: 'VERITAS', label: "베리타스 3 '하레'",    tier: 'ace_std', fo: -300, so: 120,  yo: 40,  st: { aim120: 6, aim7: 0, aim9: 2, gun: 511, cm: 0 }, jam: true  },
      { ac: 'f16v',  code: 'VRT4', squad: 'VERITAS', label: "베리타스 4 '마키'",    tier: 'ace_std', fo: -300, so: 360,  yo: 40,  st: { aim120: 6, aim7: 0, aim9: 2, gun: 511, cm: 0 }, jam: true  },
    ];
    for (const m of members) {
      const pos = V.add(V.madd(P.pos, hv, m.fo), V.add(V.mul(hr, m.so), [0, m.yo, 0]));
      addAlliedWingman(m.ac, m.code, m.squad, m.label, m.tier, pos, V.mul(hv, 310), m.st, m.jam);
    }
    if (W.order === 'HOLD') W.order = 'VIEW';
    W.wingT = 0;
    call(W, 'KNIGHT (F-35C) & VERITAS (F-16V AESA ECM) JOINED!', '#8f8');
    msg(W, '나이트 편대(F-35C x2) & 제404 항공전자부대 베리타스 편대(F-16V x4) 합류! [베리타스 전자전 재밍이 플레이어와 주변 아군기를 상시 보호합니다]', 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'uavDeploy1', true);
  } else if (waveNum === 2) {
    // 2차 증원: 중앙아시아 항공사령부 그리폰 편대 (F-15EX 5기: 네게브, 갈릴, 우지, 타보르, 제리코 — 각 8발 암람 탑재!)
    const gSt = { aim120: 8, aim7: 0, aim9: 4, gun: 512, cm: 0 };
    const members = [
      { ac: 'f15ex', code: 'GRF1', label: "그리폰 1 '네게브'", tier: 'ace',     fo: 360, so: 0,    yo: 660 },
      { ac: 'f15ex', code: 'GRF2', label: "그리폰 2 '갈릴'",   tier: 'ace_std', fo: 290, so: -220, yo: 630 },
      { ac: 'f15ex', code: 'GRF3', label: "그리폰 3 '우지'",   tier: 'ace_std', fo: 290, so: 220,  yo: 630 },
      { ac: 'f15ex', code: 'GRF4', label: "그리폰 4 '타보르'", tier: 'ace_std', fo: 220, so: -440, yo: 600 },
      { ac: 'f15ex', code: 'GRF5', label: "그리폰 5 '제리코'", tier: 'ace_std', fo: 220, so: 440,  yo: 600 },
    ];
    for (const m of members) {
      const pos = V.add(V.madd(P.pos, hv, m.fo), V.add(V.mul(hr, m.so), [0, m.yo, 0]));
      addAlliedWingman(m.ac, m.code, 'GRIFFON', m.label, m.tier, pos, V.mul(hv, 330), gSt, false);
    }
    if (W.order === 'HOLD') W.order = 'VIEW';
    W.wingT = 0;
    call(W, 'GRIFFON SQUADRON (F-15EX x5 · 8 AMRAAM) JOINED!', '#6cf');
    msg(W, '중앙아시아 항공사령부 정예 "그리폰 편대" 합류! (F-15EX x5기 · 기체당 AIM-120 8발 무장 — NumPad 1~4 지휘 가능)', 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'uavDeploy2', true);
  } else if (waveNum === 3) {
    // 3차 증원: PTO군 특수외인부대 페이블 편대 (F-16V 4기: 릴리바이스, 레드 후드, 라푼젤, 스노우 화이트)
    const fSt = { aim120: 6, aim7: 0, aim9: 2, gun: 511, cm: 0 };
    const members = [
      { ac: 'f16v', code: 'FBL1', label: "페이블 1 '릴리바이스'",   tier: 'ace',     fo: 220, so: 0,    yo: -120 },
      { ac: 'f16v', code: 'FBL2', label: "페이블 2 '레드 후드'",    tier: 'ace_std', fo: 140, so: -240, yo: -160 },
      { ac: 'f16v', code: 'FBL3', label: "페이블 3 '라푼젤'",       tier: 'ace_std', fo: 140, so: 240,  yo: -160 },
      { ac: 'f16v', code: 'FBL4', label: "페이블 4 '스노우 화이트'", tier: 'ace_std', fo: 60,  so: 0,    yo: -200 },
    ];
    for (const m of members) {
      const pos = V.add(V.madd(P.pos, hv, m.fo), V.add(V.mul(hr, m.so), [0, m.yo, 0]));
      addAlliedWingman(m.ac, m.code, 'FABLE', m.label, m.tier, pos, V.mul(hv, 315), fSt, false);
    }
    if (W.order === 'HOLD') W.order = 'VIEW';
    W.wingT = 0;
    call(W, 'FABLE SQUADRON (F-16V x4) JOINED — POLARIS 1!', '#ffd24a');
    msg(W, 'PTO군 특수외인부대 "페이블 편대" 합류! (F-16V x4기 — 전 지원 편대 집결 완료!)', 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'uavDeploy3', true);
  }
}

function stepMission55(W, dt) {
  const P = W.player;
  if (!P || !P.alive) return;

  if (W.phase === 'M55_APPROACH') {
    if (!W.m55NavPt) W.m55NavPt = [P.pos[0], 2500, P.pos[2] - MISSION55.baseDist];
    const dNav = Math.hypot(P.pos[0] - W.m55NavPt[0], P.pos[2] - W.m55NavPt[2]);
    if (dNav <= 2500) {
      if (typeof startX40Cutscene === 'function') startX40Cutscene(W);
      else {
        W.phase = 'M55_BOSS';
        applyMission55ResupplyAndSpawn(W);
      }
    }
  } else if (W.phase === 'M55_BOSS') {
    const boss = W.escorts.find((e) => e.alive && e.isX40);
    if (!boss && !W.over) {
      for (const u of W.escorts) if (u.alive && u.isUav) killAc(W, u, '모기(X-40) 격추로 인한 제어 상실');
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'bossKilled', true);
      W.phase = 'CLEAR';
      W.over = 'CLEAR';
      if (typeof unlockAce === 'function' && unlockAce('x40')) {
        W.unlocked = 'x40';
      }
      call(W, 'MOON 11 SPLASH — MISSION 6.5 CLEAR!', '#7dff8a');
      msg(W, '달 11 (X-40 Nightmare) 격추 확인! 실험기 X-40 Nightmare가 플레이어블 기체로 해금되었습니다!', 10);
    }
  }
}


// =====================================================================
// 미션 6: 탈취된 창공 (AAS 요격 작전 & 1분 간격 7개 지원 편대 순차 합류)
// =====================================================================
function spawnM6Squadron(W, waveNum) {
  const P = W.player;
  if (!W.wingmen) W.wingmen = [];
  const cfg = (typeof MISSION6_SQUADRONS !== 'undefined') ? MISSION6_SQUADRONS.find((s) => s.wave === waveNum) : null;
  if (!cfg) return;

  if (cfg.awacsAfter) W.m55Awacs = cfg.awacsAfter;
  const hv = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
  const hr = [hv[2], 0, -hv[0]];

  for (const m of cfg.members) {
    if (W.wingmen.some((w) => w.alive && w.code === m.code)) continue;
    const ac = AIRCRAFT[m.ac] || AIRCRAFT.f15;
    const idx = W.wingmen.length;
    const pos = V.add(V.madd(P.pos, hv, m.fo), V.add(V.mul(hr, m.so), [0, m.yo, 0]));
    const w = mkWingman(idx, pos, V.mul(hv, 310), m.ac);
    w.isSquadAlly = true;
    w.code = m.code;
    w.squadName = cfg.squadName;
    w.squadLabel = m.label;
    w.model = m.ac;
    w.aiTier = m.tier;
    w.ace = m.tier === 'ace' ? (m.ac === 'f22' ? 'f22' : m.ac === 'f18' ? '18' : '15') : null;
    w.hp = w.hpMax = Math.round(ac.hp * 0.5);
    w.gMax = m.tier === 'ace' ? 9.5 : m.tier === 'ace_std' ? 8.5 : 6.5;
    w.stealthLock = ac.stealthLock || 0;
    W.wingmen.push(w);
  }
  if (W.order === 'HOLD') W.order = 'VIEW';
  W.wingT = 0;

  call(W, `SQUADRON ${waveNum}/7 JOINED — ${cfg.callsignText}`, cfg.badgeCol || '#7dff8a');
  msg(W, `[증원 ${waveNum}/7] ${cfg.unitText} ${cfg.callsignText} 합류! (현재 관제: AWACS ${W.m55Awacs})`, 6);
  if (cfg.radioKey && typeof triggerScenarioEvent === 'function' && waveNum !== 7) {
    triggerScenarioEvent(W, cfg.radioKey, true);
  }
}

function triggerNextM6Wave(W) {
  if ((W.m6WaveIdx || 0) >= 7) return;
  W.m6WaveIdx = (W.m6WaveIdx || 0) + 1;
  const wNum = W.m6WaveIdx;
  const cfg = MISSION6_SQUADRONS.find((s) => s.wave === wNum);
  if (!cfg) return;

  if (cfg.cutsceneType === 'garuda' || cfg.cutsceneType === 'joker' || cfg.cutsceneType === 'strider') {
    startSquadReinforceCutscene(W, wNum, cfg.cutsceneType);
  } else if (cfg.cutsceneType === 'grand_v') {
    spawnM6Squadron(W, wNum);
    startM6GrandFormationCutscene(W);
  } else {
    spawnM6Squadron(W, wNum);
  }
}

function stepMission6(W, dt) {
  const P = W.player;
  if (!P || !P.alive) return;

  // 남쪽 공중 재보급 라인 통과 시 무장·연료 재보급
  W.airResupplyCd = Math.max(0, (W.airResupplyCd || 0) - dt);
  if (!W.over && W.airResupplyCd <= 0 && P.pos[2] <= MISSION6.resupplyLineZ && Math.abs(P.pos[0]) <= MISSION6.resupplyHalfX) {
    if (resupplyNeeds(W, P)) {
      const L = P.customLoadout || loadoutsOf(P.ac, W.mission)[P.loadoutIdx];
      P.st = loadoutStores(P.ac, L);
      restorePylonStores(P, L);
      P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
      P.fuel = P.ac.fuelLb; P.regenT = -1; P.admmRegenT = -1;
      if (RESUPPLY.repair) P.hp = P.ac.hp;
      W.airResupplyCd = MISSION6.resupplyCooldown;
      call(W, 'AIR RESUPPLY COMPLETE', '#7dff8a');
      msg(W, '공중 재보급 라인 통과 — 모든 무장·연료·기만체 및 기체 내구도가 복구되었습니다!', 4.5);
    }
  }

  // 1분(60초) 간격 아군 편대 증원 타이머 (총 7개 편대)
  if ((W.m6WaveIdx || 0) < 7 && !W.cutscene && !W.over) {
    const coreOpen = W.aas && W.aas.parts && W.aas.parts.some((p) => p.partType === 'bellyCore' && p.alive);
    W.m6Elapsed = (W.m6Elapsed || 0) + dt * (coreOpen ? 1.8 : 1.0);
    const nextWaveT = ((W.m6WaveIdx || 0) + 1) * MISSION6.reinforceInterval;
    if (W.m6Elapsed >= nextWaveT) {
      triggerNextM6Wave(W);
      return;
    }
  }

  // AAS 동체 하부 코어 파괴 시 미션 7 클리어 & CFA-44 Nosferatu 해금!
  if (W.aas && !W.aas.alive && !W.over) {
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    if (typeof unlockAce === 'function' && unlockAce('cfa44')) {
      W.unlocked = 'cfa44';
      call(W, 'AAS DESTROYED — CFA-44 NOSFERATU UNLOCKED!', '#ffd24a');
      msg(W, '탈취된 전략 공중전함 AAS 격추 확인 — 실험기 CFA-44 Nosferatu가 플레이어블 기체로 해금되었습니다! — SP1 CLEAR!', 10);
    } else {
      call(W, 'AAS DESTROYED — SPECIAL MISSION 1 ACCOMPLISHED!', '#7dff8a');
      msg(W, '탈취된 전략 공중전함 AAS 격추 확인 — SP1 CLEAR!', 10);
    }
  }
}

// ---------- 미션 7: 초대형 잠수항공모함 알리콘(Alicorn) 결전 진행 스텝 ----------
function stepMission7(W, dt) {
  const P = W.player;
  if (!P || !P.alive || W.cutscene) return;

  // 알리콘의 초대형 전략 레일건 하부 코어 파괴 시 미션 7 클리어!
  if (W.sub && !W.sub.alive && !W.over) {
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    call(W, 'ALICORN SUNK — SPECIAL MISSION 2 ACCOMPLISHED!', '#7dff8a');
    msg(W, '초대형 잠수항공모함 알리콘 격침 확인 — SP2 CLEAR!', 10);
  }
}