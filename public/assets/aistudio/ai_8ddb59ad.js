// ai.js - 폭격기/호위기 AI, 미션1 페이즈 (DOM 비의존)
const ENGAGE_RANGE = 35000; // 호위기는 플레이어가 35km 이내에 들어오기 전에는 미사일 사격 안 함 (기존 15km)
function mkBomber(pos, fwd, extra) {
  return mkAc('bomber', pos, V.mul(fwd || [0, 0, -1], 230), Object.assign({ side: 1, hp: 160, radius: 14, heat: 1.2, gunT: 0, code: 'B' }, extra));
}
// 초고속 폭격기(3파)의 현재 속도: 마하 mach0에서 rampT초에 걸쳐 mach1까지 선형 가속 (MISSION1_WAVES.w3)
function fastBomberSpeed(b) {
  const C = MISSION1_WAVES.w3, mach = C.mach0 + (C.mach1 - C.mach0) * clamp(b.t / C.rampT, 0, 1);
  return mach * soundSpd(b.pos[1]);
}
function mkEscort(code, pos, slot, fwd) {
  return mkAc('escort', pos, V.mul(fwd || [0, 0, -1], 250), {
    side: 1, code, slot, hp: ENEMY_TYPES[code] ? ENEMY_TYPES[code].hp : 150, radius: 6, evade: ENEMY_TYPES[code] ? ENEMY_TYPES[code].evade : 0.06,
    st: { aim120: 2, aim7: 0, aim9: 4, gun: 400, cm: Math.floor(30 * DIFF.cmStock) }, rad: { state: 'NONE', t: 0, lost: 0 },
    def: null, mslT: 0, msl9T: 0, rtick: 0, spd: 250, side9: 1, gunAcc: 0, weave: rnd() * 6,
  });
}

function aiBomber(W, b, dt) {
  if (b.isAasPart || b.isSubPart) return;
  b.t += dt;
  const fw = b.hfwd || W.fwd, sp = b.fast ? fastBomberSpeed(b) : 230;
  b.vel = [fw[0] * sp, (6000 - b.pos[1]) * 0.1, fw[2] * sp]; b.pos = V.madd(b.pos, b.vel, dt);
  b.f = V.norm(b.vel); b.r = V.norm(V.cross([0, 1, 0], b.f)); b.u = V.cross(b.f, b.r);
  if (typeof isTestCeasefire === 'function' && isTestCeasefire(W)) return;
  // 꼬리 터릿: 후방 70° 원뿔, 1.8km 이내
  const P = W.player; if (!P.alive) return;
  const rel = V.sub(P.pos, b.pos), d = V.len(rel);
  b.gunT -= dt;
  const bGunRange = 1800 * (DIFF.rangeMul || 1);
  if (d < bGunRange && V.dot(V.norm(rel), V.mul(b.f, -1)) > Math.cos(70 * D2R) && b.gunT <= 0) {
    b.gunT = 0.06;
    const tof = d / 900, aim = V.norm(V.add(V.madd(rel, V.sub(P.vel, b.vel), tof), [rsym(d * 0.018), rsym(d * 0.018), rsym(d * 0.018)]));
    W.bullets.push({ pos: b.pos.slice(), vel: V.madd(b.vel, aim, 900), t: 0, side: 1, dmg: 3, alive: true });
  }
}

// ----- 호위기 레이더 상태: RWS → (2s) TWS → (1s) STT -----
// T: 레이더 표적(생략 시 플레이어). 윙맨은 자기 표적(적기)을 넣어 같은 RWS→TWS→STT 절차를 쓴다.
// 1) aiRadar 함수 (순수 레이더 로직만 유지)
function aiRadar(W, e, T) {
  const P = T || W.player, R = e.rad;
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
  const rm = (e.side === 1 && DIFF.rangeMul) ? DIFF.rangeMul : 1;
  const rel = V.sub(P.pos, e.pos), d = V.len(rel);
  const bayExposed = !!(P.bayOpenT && P.bayOpenT > 0);
  const baseLockR = (P.ac && P.ac.stealthLock) || P.stealthLock || 1e9;
  const lockR = bayExposed ? 1e9 : baseLockR;
  if (typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(e.pos, P)) {
    R.state = 'NONE'; R.t = 0; R.lost = 99;
    return;
  }
  const iepwsFrontDelay = (typeof isIepwsActiveOn === 'function' && isIepwsActiveOn(P) && typeof IEPWS_SPEC !== 'undefined') ? (IEPWS_SPEC.frontLockTimeMul || 1.9) : 1.0;
  let det = P.alive && d < 60000 * rm && V.angle(rel, e.f) < 60 * D2R && hasLOS(e.pos, P.pos);
  if (det && d > 6000) {
    const rr = rangeRate(e.pos, e.vel, P.pos, P.vel);
    R.zeroT = Math.abs(rr) < 5 ? (R.zeroT || 0) + 0.1 : 0;
    if (rnd() < notchProb(rr) * NOTCH.probMul * 0.5 || R.zeroT >= NOTCH.holdT) { det = false; R.blockT = 2.5; R.zeroT = 0; }
  }
  if (R.blockT > 0) { R.blockT -= 0.1; det = false; }
  if (det) {
    R.lost = 0; R.t += 0.1 / iepwsFrontDelay;
    if (R.state === 'NONE') { R.state = 'RWS'; R.t = 0; }
    else if (R.state === 'RWS' && (R.t >= 2 || bayExposed) && d < Math.min(55000 * rm, lockR)) { R.state = 'TWS'; R.t = 0; }
    else if (R.state === 'TWS' && R.t >= 0.8 && d < Math.min(38000 * rm, lockR) && (e.st.aim7 > 0 || bayExposed)) { R.state = 'STT'; R.t = 0; }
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
  const err = DIFF.cmErr / DIFF.precision, hi = DIFF.beamErr / DIFF.precision;
  const minB = DIFF.beamMinBias != null ? DIFF.beamMinBias : BEAM.minBias;
  const wobDeg = DIFF.beamWobble != null ? DIFF.beamWobble : BEAM.wobble;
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
  const beam = base ? { t0: base.t0, side: base.side, beamErr: base.beamErr, wob: base.wob, wobW: base.wobW, wobP: base.wobP } : {
    t0: W.t, side: smartSide,
    beamErr: (rnd() < 0.5 ? -1 : 1) * (minB + rnd() * Math.max(0, hi - minB)) * D2R,
    wob: wobDeg * D2R, wobW: 2 * Math.PI / (BEAM.periodMin + rnd() * (BEAM.periodMax - BEAM.periodMin)), wobP: rnd() * 2 * Math.PI,
  };
  return Object.assign({ m, react: W.t + DIFF.reactDelay, rel: CM.taus.map((tau) => W.t + Math.max(DIFF.reactDelay, tti - tau) + rsym(err)) }, beam);
}
function aiDefense(W, e) {
  e.defs = e.defs || {};
  for (const id in e.defs) if (!e.defs[id].m.alive) delete e.defs[id];
  let best = null, bt = 1e9, base = e.def && e.def.m.alive ? e.def : null;
  for (const m of W.missiles) if (m.alive && m.tgt === e) {
    const d = V.dist(m.pos, e.pos), known = m.w.seek === 'IR' ? d < 4500 : d < 20000;
    const tti = d / Math.max(150, -rangeRate(m.pos, m.vel, e.pos, e.vel));
    if (known && !e.defs[m.id]) base = e.defs[m.id] = mkDef(W, m, tti, base, e);
    if (known && tti < bt) { best = m; bt = tti; }
  }
  if (!best) { if (e.def && W.t - e.def.t0 > 6) e.def = null; return; }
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
  if (DIFF.apexAi && !e.isX40) {
    const dM = V.dist(m.pos, e.pos);
    if (m.w.seek === 'IR') {
      // [APEX IR 방어]: 근접 시 AB 차단(열원 축소) + 직각 브레이크 강하 + 플레어
      if (dM < 3600) e._apexCutAb = true;
      return V.norm([perp[0] * 0.86, curAgl > 900 ? -0.32 : -0.10, perp[2] * 0.86]);
    }
    // [APEX BVR 레이더 방어]: 원거리(>6.5km)에서는 90° 노치 + 살짝 콜드 이탈(Pump) + 고밀도 하층 강하로 미사일 에너지 소진
    if (dM > 6500) {
      const skate = [perp[0] * 0.86 - los[0] * 0.28, curAgl > 1400 ? -0.22 : -0.06, perp[2] * 0.86 - los[2] * 0.28];
      return V.norm(skate);
    }
    return V.norm([perp[0], curAgl > 1000 ? -0.16 : -0.05, perp[2]]);
  }
  if (m.w.seek === 'IR') return V.norm([perp[0] * 0.8, -0.35, perp[2] * 0.8]);   // IR: 급선회+강하+플레어
  return V.norm([perp[0], -0.12, perp[2]]);                                       // 레이더: 빔(노치)+약강하
}

function flyAI(e, dd, spd, nmax, dt) {
  const dr = Math.min(1, dens(e.pos[1]) / 1.225); // 고고도: 양력(최대 G) 감소, 최대 속도(TAS)는 증가
  nmax *= clamp(Math.pow(dr, 0.7), 0.35, 1);
  if (spd > 260) spd *= 1 + 0.45 * (1 - dr);
  const v = Math.max(V.len(e.vel), 1), dir = V.mul(e.vel, 1 / v);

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
  const rotCap = e.isX40 ? clamp(1.2 + (e.gLimit / 60) * 2.6, 1.2, 3.8) : (e.isUav45 ? 1.55 : 1.2);
  const preStallMul = e.stalling ? 0.18 : 1.0;
  const preAng = V.angle(dir, dd);
  const preMaxRot = Math.min(nmax * G0 / Math.max(v, 90), rotCap) * preStallMul * dt;
  const preTurnRate = Math.min(preAng, preMaxRot) / Math.max(dt, 1e-4);
  const actualG = (preTurnRate * v) / G0;

  const isPsm = !!(e.psm && e.psm.active);
  const sigActive = !!(e.sig && e.sig.active);
  const isSigPsm = !!(sigActive && e.sig.overrideAttitude);
  const anyPsm = isPsm || isSigPsm;
  if ((e.kind === 'escort' || e.isUav45) && !e.isUav && !e.isM6Uav && !e.isSluav && !anyPsm) {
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
  const sigClimbSafe = sigActive && (e.sig.kind === 'STEALTH_JTURN' || (e.sig.kind === 'KVOCHUR_BELL' && e.sig.phase === 'CLIMB_STALL'));
  if (!e.stalling && !sigClimbSafe && (predAgl < safeMargin || curAgl < safeMargin)) {
    const pullUpWeight = (e.cfErrT && e.cfErrT > 0) ? 0.45 : (1.0 - 0.35 * nerveDmg);
    dd = V.norm([dd[0] * 0.3, Math.max(0.35, pullUpWeight), dd[2] * 0.3]);
    if (e.psm) e.psm = null;
    if (sigActive && curAgl < Math.max(320, safeMargin * 0.72)) {
      e.sig.active = false;
      e.sig.dopplerNotch = false;
      e.sig.overrideAttitude = false;
    }
  }
  if (e.pos[1] > 11000) dd = V.norm([dd[0], Math.min(dd[1], -0.1), dd[2]]);

  // 최종 회전 각속도 적용 (실속 상태가 방금 트리거되었으면 즉시 조종면 효율 18%로 급감)
  const sigRotBoost = (sigActive && e.sig.rotCapMul) ? e.sig.rotCapMul : 1.0;
  const stallRotMul = e.stalling ? 0.18 : 1.0;
  const ang = V.angle(dir, dd), maxRot = Math.min(nmax * G0 / Math.max(v, 70), rotCap * sigRotBoost) * stallRotMul * dt;
  const nd = ang <= maxRot || ang < 1e-5 ? dd : V.norm(V.add(V.mul(dir, Math.sin(ang - maxRot) / Math.sin(ang)), V.mul(dd, Math.sin(maxRot) / Math.sin(ang))));

  // [3-2] X-40 ENSI 신경 손상(gLimit 감소) 처리
  if (e.isX40 && typeof MISSION55 !== 'undefined') {
    const psmG = isPsm ? (e.gLimit * 0.55) : 0;
    const sigG = (sigActive && e.sig.kind === 'ENSI_SNAP') ? (e.sig.phase === 'SNAP' ? e.gLimit * 0.92 : e.gLimit * 0.48) : 0;
    const usedG = Math.max(actualG, psmG, sigG);
    e.curG = usedG;
    if (usedG >= e.gLimit * MISSION55.degradeRatio && e.gLimit > MISSION55.minG) {
      const snapExtra = (sigActive && e.sig.kind === 'ENSI_SNAP' && e.sig.phase === 'SNAP') ? 2.1 : 1.0;
      e.gLimit = Math.max(MISSION55.minG, e.gLimit - MISSION55.degradeRate * snapExtra * dt);
      e.gMax = e.gLimit;
    }
  }

  // [4] 유도 항력(선회 에너지 손실) 및 중력 가감속 반영
  let maxDecel = e.isX40 ? (anyPsm ? 195 : 115) : ((e.ace || e.isUav45) ? 65 : 30);
  let maxAccel = e.isX40 ? 55 : ((e.ace || e.isUav45) ? 24 : 12);
  if (sigActive) {
    if (e.sig.maxDecel) maxDecel = Math.max(maxDecel, e.sig.maxDecel);
    if (e.sig.maxAccel) maxAccel = Math.max(maxAccel, e.sig.maxAccel);
  }
  const turnBleed = ((e.kind === 'escort' || e.isUav45) && !anyPsm) ? Math.max(0, actualG - 5.5) * (e.isX40 ? 1.8 : (e.isUav45 ? 2.8 : 4.2)) : 0;
  const climbGravity = ((e.kind === 'escort' || e.isUav45) && !anyPsm && !(sigActive && e.sig.kind === 'STEALTH_JTURN')) ? nd[1] * G0 * 1.15 : 0;
  const minSpdFloor = (sigActive && e.sig.minSpd) ? e.sig.minSpd : 40;
  const effTargetSpd = e.stalling ? (v + 35) : Math.max(minSpdFloor, spd - turnBleed * 1.5);

  let nv = v + clamp(effTargetSpd - v, -maxDecel * dt, maxAccel * dt) - (turnBleed + climbGravity) * dt;
  nv = Math.max(minSpdFloor, nv);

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

  e.f = fBasis; e.u = uBasis; e.r = rBasis;
  e.sigSupercruise = !!(sigActive && e.sig.kind === 'STEALTH_JTURN' && e.sig.phase === 'ZOOM_CLIMB');
  if (e._apexCutAb) {
    e.ab = false;
    e.heat = 0.72;
    e._apexCutAb = false;
  } else {
    e.ab = nv > 280 || anyPsm || e.sigSupercruise;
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

// 적 호위기/에이스 기종(동구권 vs 서방권)에 따라 1번 IR 미사일 슬롯(r73 / r74 / aim9m / aim9)을 자동 매핑
function ensureEnemyIrSlot(e) {
  if (!e) return;
  if (!e.st) e.st = { aim120: 2, aim7: 0, aim9: 4, gun: 400, cm: 20 };
  if (e.slot1) return;
  const et = ENEMY_TYPES[e.code];
  if (!e.ace && et && et.irSlot) { e.slot1 = et.irSlot; return; }
  const k = e.ace || (et && et.model) || '';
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

// 개별 에이스 시그니처 기동 상태 머신:
// - DRAGONFLY 1 (su35): 푸가초프 코브라 역전 (전 난이도) + 크보추어의 벨 (NORMAL 이상 한정)
// - COMMISSAR (f22): 스텔스 J-턴 & 줌 클라임
// - GHOST 1 (su57): 쿨비트 & DIRCM 복합 회피
// - MOON 11 (x40): ENSI 60G 스냅 페이크 & 레일건 스냅샷
// (SOLO WING PIXY / adfx02는 전용 3페이즈 블록에서 통합 제어, 일반 양산기 절대 제외!)
function stepAceSignatureManeuver(W, e, P, rel, d, dt) {
  const isTargetAce = e.ace === 'su35' || e.ace === 'f22' || e.ace === 'su57' || !!e.isX40;
  if (!isTargetAce || !P || !P.alive || e.retreating) return null;

  const sd = getSigDiff();
  const agl = e.pos[1] - terrainH(e.pos[0], e.pos[2]);
  const spdCur = V.len(e.vel);
  const spdKt = spdCur * 1.94384;
  const toPlayerDir = V.norm(rel);
  const playerOnMyTail = V.dot(toPlayerDir, e.f) < -0.20 && V.dot(P.f, V.mul(toPlayerDir, -1)) > 0.35;

  if (e.sigCd > 0) e.sigCd = Math.max(0, e.sigCd - dt);
  if (e.sigCobraCd > 0) e.sigCobraCd = Math.max(0, e.sigCobraCd - dt);
  if (e.sigBellCd > 0) e.sigBellCd = Math.max(0, e.sigBellCd - dt);

  // ---------------- [A] 이미 시그니처 기동 수행 중인 경우: 단계 진행 ----------------
  if (e.sig && e.sig.active) {
    const S = e.sig;
    S.t += dt;
    S.fxT = (S.fxT || 0) - dt;

    // 1) DRAGONFLY 1 (Su-35S) — 푸가초프 코브라 역전 (Cobra Reversal)
    if (S.kind === 'COBRA_REV') {
      if (S.phase === 'PITCH_UP') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.pitchAng = Math.sin(u * Math.PI * 0.5) * (95 * D2R);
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
        S.overrideAttitude = true;
        S.maxDecel = 90;
        S.maxAccel = 95 * clamp(sd.powerMul, 0.85, 1.2);
        if (S.fxT <= 0 && u < 0.6) { S.fxT = 0.1; emitSigWingVapor(W, e, 5.2, 0.6); }
        const leadPt = V.madd(P.pos, P.vel, Math.min(d / 850, 0.65));
        const aimDir = V.norm(V.sub(leadPt, e.pos));
        // 기수를 내리꽂으며 플레이어 6시에 R-73 / 30mm 기관포 즉각 역습
        const angNow = V.angle(rel, e.f);
        if (!S.shotDone && d < 3200 && angNow < 36 * D2R && e.st.aim9 > 0 && irLockOK(e, P, null, 40)) {
          e.st.aim9--; e.msl9T = 4.5 * sd.cdMul; S.shotDone = true;
          launch(W, e, 'aim9', P);
        }
        if (d < 1550 && angNow < 14 * D2R) {
          gunFire(W, e, dt, 0.013, 4, 85);
        }
        if (S.t >= S.dur2) {
          S.active = false; S.overrideAttitude = false;
        }
        return { dd: aimDir, spd: 295, nmax: (e.gMax || 12) * 1.35 * clamp(sd.powerMul, 0.85, 1.2), allowWeapons: true };
      }
    }

    // 2) DRAGONFLY 1 (Su-35S) — 크보추어의 벨 (Kvochur's Bell, NORMAL 이상 한정)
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
          // 정점 테일슬라이드 순간 진한 실속 와류 연무 생성
          spawnSigFx(W, 'sigVapor', e.pos, { dur: 1.05, r0: 7, r1: 36 });
        }
        return { dd: upDir, spd: 42, nmax: (e.gMax || 12) * 1.3, allowWeapons: false };
      } else if (S.phase === 'TAILSLIDE_PIVOT') {
        // 정점에서 속도 0 근접(테일슬라이드) → 도플러 레이더 락온 교란 + 종(Bell)처럼 180° 급반전
        // 파훼법: 이 0.7초 구간은 저에너지/고열원 노출 상태이므로 IR 미사일(AIM-9X)과 기총에 100% 취약!
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.dopplerNotch = true;
        S.minSpd = 35;
        S.maxDecel = 160;
        S.maxAccel = 55;
        S.rotCapMul = 2.1;
        S.pitchAng = (24 * D2R) + u * (152 * D2R);
        if (!S.cmDropped && e.st.cm > 0 && e.def && e.def.m && e.def.m.alive && e.def.m.w.seek !== 'IR') {
          S.cmDropped = true;
          dropCM(W, e, 2);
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
        // BELL_DIVE: 수직 급강하하며 고속 에너지 회복 + R-73/기관포 역습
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
          launch(W, e, 'aim9', P);
        }
        if (u > 0.2 && d < 1650 && angNow < 14 * D2R) {
          gunFire(W, e, dt, 0.013, 4, 85);
        }
        if (S.t >= S.dur3 || agl < 420) {
          S.active = false; S.overrideAttitude = false; S.dopplerNotch = false;
        }
        return { dd: diveAim, spd: 335 * clamp(sd.powerMul, 0.95, 1.15), nmax: (e.gMax || 12) * 1.35, allowWeapons: true };
      }
    }

    // 3) COMMISSAR (F-22A) — 스텔스 J-턴 & 줌 클라임 (Stealth J-Turn)
    if (S.kind === 'STEALTH_JTURN') {
      if (S.phase === 'JTURN') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = Math.sin(u * Math.PI) * (68 * D2R);
        S.rotCapMul = 1.85 * clamp(sd.powerMul, 0.85, 1.2);
        S.maxDecel = 145;
        S.maxAccel = 70;
        if (S.fxT <= 0) { S.fxT = 0.09; emitSigWingVapor(W, e, 5.2, 0.75); }
        const pullDir = V.norm([S.escapeH[0] * 0.25, 0.96, S.escapeH[2] * 0.25]);
        if (S.t >= S.dur1) {
          S.phase = 'ZOOM_CLIMB';
          S.t = 0;
          S.pitchAng = 0;
          S.overrideAttitude = false;
        }
        return { dd: pullDir, spd: 210, nmax: (e.gMax || 11) * 1.55 * clamp(sd.powerMul, 0.85, 1.2), allowWeapons: false };
      } else {
        // ZOOM_CLIMB: 슈퍼크루징 추력으로 성층권 급상승 → 레이더 스텔스 거리(1km) 밖으로 은폐
        S.overrideAttitude = false;
        S.pitchAng = 0;
        S.maxAccel = 115 * clamp(sd.powerMul, 0.85, 1.2);
        S.maxDecel = 65;
        const climbDir = V.norm([S.escapeH[0] * 0.48, 0.87, S.escapeH[2] * 0.48]);
        const targetSpd = 435 * clamp(sd.powerMul, 0.85, 1.15);
        if (S.t >= S.dur2 || e.pos[1] >= 9600 || (d > 2900 && e.pos[1] > P.pos[1] + 1600)) {
          S.active = false;
          e.sigSupercruise = false;
        }
        return { dd: climbDir, spd: targetSpd, nmax: (e.gMax || 11) * 1.2, allowWeapons: false };
      }
    }

    // 4) GHOST 1 (Su-57) — 쿨비트 & DIRCM 복합 회피 (Kulbit Dive)
    if (S.kind === 'KULBIT_DIRCM') {
      const u = clamp(S.t / S.dur1, 0, 1);
      S.overrideAttitude = true;
      S.pitchAng = u * Math.PI * 2; // 360° 수직 루프
      S.maxDecel = 175;
      S.maxAccel = 95 * clamp(sd.powerMul, 0.85, 1.2);
      S.rotCapMul = 1.55;
      if (S.fxT <= 0) { S.fxT = 0.08; emitSigWingVapor(W, e, 5.4, 0.8); }
      const loopLift = Math.sin(u * Math.PI) * 0.72;
      const ddLoop = u < 0.72 ? V.norm(V.add(S.initDir, [0, loopLift, 0])) : toPlayerDir;
      const spdLoop = u < 0.48 ? 125 : (355 * clamp(sd.powerMul, 0.88, 1.15));
      if (S.t >= S.dur1) {
        S.active = false; S.overrideAttitude = false;
      }
      return { dd: ddLoop, spd: spdLoop, nmax: (e.gMax || 11) * 1.35, allowWeapons: u > 0.75 };
    }

    // 5) MOON 11 (X-40) — ENSI 60G 스냅 페이크 & 레일건 스냅샷 (ENSI Snap)
    if (S.kind === 'ENSI_SNAP') {
      if (S.phase === 'FAKE') {
        const u = clamp(S.t / S.dur1, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = 0;
        S.rollBurst = S.fakeSign * Math.sin(u * Math.PI * 0.5) * (72 * D2R);
        S.rotCapMul = 1.9;
        const fakeDir = V.norm(V.add(V.mul(S.initDir, 0.72), V.mul(S.sideAxis, S.fakeSign * 0.69)));
        if (S.t >= S.dur1) {
          S.phase = 'SNAP';
          S.t = 0;
          S.snappedAim = false;
          // 50G+ 반대 방향 스냅 뱅크 충격파 FX
          spawnSigFx(W, 'sigSnap', e.pos, { dur: 0.48, r0: 6, r1: 42 });
          emitSigWingVapor(W, e, 5.0, 0.65);
        }
        return { dd: fakeDir, spd: 325, nmax: Math.min(e.gLimit, 28), allowWeapons: false };
      } else {
        const u = clamp(S.t / S.dur2, 0, 1);
        S.overrideAttitude = true;
        S.pitchAng = 0;
        S.rollBurst = -S.fakeSign * (1 - u * 0.45) * (110 * D2R);
        S.rotCapMul = 2.6;
        const snapDir = V.norm(V.add(V.mul(toPlayerDir, 0.65), V.mul(S.sideAxis, -S.fakeSign * 0.76)));
        // 레일건 차징 중이면 반대편 스냅 뱅크와 동시에 레일건 조준선을 플레이어 예상 경로에 강제 재정렬!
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
  }

  // ---------------- [B] 발동 조건(Trigger) 체크 ----------------
  // 1) DRAGONFLY 1 (Su-35S): 코브라 역전 (전 난이도) & 크보추어의 벨 (NORMAL 이상 한정)
  if (e.ace === 'su35') {
    // (1-a) 푸가초프 코브라 역전: 플레이어가 후방 1.8km 이내 추격 중 + 속도 320~460kt
    if (playerOnMyTail && d >= 260 && d <= 1800 && spdKt >= 320 && spdKt <= 460 && agl > 550 && (e.sigCobraCd || 0) <= 0) {
      if (rnd() < clamp(2.1 * sd.chanceMul * dt, 0, 1)) {
        e.sig = {
          active: true, kind: 'COBRA_REV', phase: 'PITCH_UP', t: 0,
          dur1: 0.85, dur2: 0.75, pitchAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false,
          axis: e.r.slice(), initDir: V.norm(e.vel), fxT: 0,
        };
        e.sigCobraCd = 14.0 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_su35_cobra', e);
        return { dd: V.norm(e.vel), spd: 95, nmax: (e.gMax || 12) * 1.2, allowWeapons: false };
      }
    }
    // (1-b) 크보추어의 벨 (NORMAL / HARD / ACE 한정 — EASY에서는 절대 발동하지 않음!)
    if (typeof DIFF !== 'undefined' && DIFF.key !== 'easy' && d <= 2400 && d >= 300 && agl > 950 && spdKt >= 240 && (e.sigBellCd || 0) <= 0) {
      const R = P.radar;
      const radarLockedByP = !!(R && R.sensor !== 'IRST' && ((R.sttSet && R.sttSet.includes(e.id)) || (R.tracks && R.tracks[e.id] && R.tracks[e.id].tws)));
      const inboundRadarMsl = (W.missiles || []).some((m) => m.alive && !m.lost && m.tgt === e && m.w && m.w.seek !== 'IR' && V.dist(m.pos, e.pos) < 9000);
      const turnStalemate = d <= 1750 && Math.abs(V.dot(toPlayerDir, e.f)) < 0.75;
      if ((radarLockedByP || inboundRadarMsl || turnStalemate) && rnd() < clamp(1.35 * sd.chanceMul * dt, 0, 1)) {
        const initH = V.norm([e.f[0], 0, e.f[2]]) || [0, 0, 1];
        e.sig = {
          active: true, kind: 'KVOCHUR_BELL', phase: 'CLIMB_STALL', t: 0,
          dur1: 1.10, dur2: 0.70, dur3: 0.90, pitchAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false,
          axis: e.r.slice(), initH, fxT: 0,
        };
        e.sigBellCd = 18.0 * sd.cdMul;
        return { dd: V.norm([initH[0] * 0.14, 0.99, initH[2] * 0.14]), spd: 45, nmax: (e.gMax || 12) * 1.3, allowWeapons: false };
      }
    }
    return null;
  }

  // 2) COMMISSAR (F-22A): 스텔스 J-턴 & 줌 클라임
  if (e.ace === 'f22') {
    if (d <= 3200 && agl > 550 && e.pos[1] < 7800 && (e.sigCd || 0) <= 0) {
      const R = P.radar;
      const pTracked = !!(R && R.tracks && R.tracks[e.id] && R.tracks[e.id].age < 2.2);
      const pSightOnMe = V.angle(V.sub(e.pos, P.pos), P.f) < 25 * D2R;
      const justMerged = d < 1350 && V.dot(e.f, P.f) < -0.18;
      if ((pTracked || pSightOnMe || justMerged) && rnd() < clamp(1.5 * sd.chanceMul * dt, 0, 1)) {
        const awayH = V.norm([e.pos[0] - P.pos[0], 0, e.pos[2] - P.pos[2]]) || V.norm([e.f[0], 0, e.f[2]]) || [0, 0, 1];
        e.sig = {
          active: true, kind: 'STEALTH_JTURN', phase: 'JTURN', t: 0,
          dur1: 0.90, dur2: 2.60, pitchAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false,
          axis: e.r.slice(), escapeH: awayH, fxT: 0,
        };
        e.sigCd = 16.0 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_f22_jturn', e);
        return { dd: V.norm([awayH[0] * 0.25, 0.96, awayH[2] * 0.25]), spd: 210, nmax: (e.gMax || 11) * 1.5, allowWeapons: false };
      }
    }
    return null;
  }

  // 3) GHOST 1 (Su-57): 쿨비트 & DIRCM 복합 회피
  if (e.ace === 'su57') {
    if (agl > 750 && (e.sigCd || 0) <= 0) {
      // 전방 반구 IR 미사일 접근 확인 (후방 사각지대 공격은 트리거하지 않음!)
      const frontIrThreat = (W.missiles || []).some((m) => {
        if (!m.alive || m.lost || m.tgt !== e || !m.w || m.w.seek !== 'IR') return false;
        const rmV = V.sub(m.pos, e.pos), dm = V.len(rmV);
        return dm <= 4500 && V.dot(rmV, e.f) >= 0;
      });
      const frontBeamClose = d <= 2200 && d >= 350 && V.dot(toPlayerDir, e.f) > -0.22;
      if ((frontIrThreat || frontBeamClose) && rnd() < clamp((frontIrThreat ? 3.2 : 1.35) * sd.chanceMul * dt, 0, 1)) {
        e.sig = {
          active: true, kind: 'KULBIT_DIRCM', phase: 'LOOP', t: 0,
          dur1: 1.90 / clamp(sd.powerMul, 0.85, 1.18), pitchAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false, dircmBoosted: false,
          axis: e.r.slice(), initDir: V.norm(e.vel), fxT: 0,
        };
        e.sigCd = 15.0 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_su57_kulbit', e);
        return { dd: V.norm(e.vel), spd: 130, nmax: (e.gMax || 11) * 1.35, allowWeapons: false };
      }
    }
    return null;
  }

  // 4) MOON 11 (X-40): ENSI 60G 스냅 페이크 & 레일건 스냅샷
  if (e.isX40 && typeof MISSION55 !== 'undefined') {
    if ((e.gLimit || 60) >= 18 && agl > 450 && (e.sigCd || 0) <= 0) {
      const rgEvading = !!(e.rg && e.rg.state === 'CHARGE' && e.rg.timer > 0.45 && e.rg.aimDir && V.angle(e.rg.aimDir, toPlayerDir) > 12 * D2R);
      const terminalMsl = (W.missiles || []).some((m) => m.alive && !m.lost && m.tgt === e && V.dist(m.pos, e.pos) <= 1800);
      if ((rgEvading || terminalMsl) && rnd() < clamp((rgEvading ? 2.8 : 2.2) * sd.chanceMul * dt, 0, 1)) {
        const fakeSign = rnd() < 0.5 ? 1 : -1;
        let sideAxis = V.cross(V.norm(e.vel), [0, 1, 0]);
        sideAxis = V.len(sideAxis) > 0.1 ? V.norm(sideAxis) : e.r.slice();
        e.sig = {
          active: true, kind: 'ENSI_SNAP', phase: 'FAKE', t: 0,
          dur1: 0.30, dur2: 0.35, pitchAng: 0, rollBurst: 0,
          overrideAttitude: true, dopplerNotch: false,
          fakeSign, sideAxis, initDir: V.norm(e.vel), fxT: 0,
        };
        e.sigCd = 10.5 * sd.cdMul;
        if (typeof triggerSignatureHint === 'function') triggerSignatureHint(W, 'sig_x40_snap', e);
        return { dd: V.norm(V.add(V.mul(V.norm(e.vel), 0.72), V.mul(sideAxis, fakeSign * 0.69))), spd: 325, nmax: Math.min(e.gLimit, 28), allowWeapons: false };
      }
    }
    return null;
  }

  return null;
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
      tactic: 'BVR_CLIMB',
      emcon: false,
      flankSide: seedSide,
      crankSide: seedSide,
      feintT: 0,
      feintDir: seedSide,
      feintCd: 4.5 + (e.id % 4),
      pumpT: 0,
      scissorsPhase: 0,
      salvoDelay: 0,
      decisionT: 0,
      flareBaitT: -99,
      flareBaitReady: false,
    };
  }
  return e.apex;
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

// 2) APEX 편대 전술 코디네이터 (2기 이상 동적 역할 분담: BAIT / FLANKER / COVER / BRACKET)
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
    solo.emcon = false;
    solo.salvoDelay = 0;
    return;
  }

  // 플레이어가 주시 중이거나 꼬리를 물고 있는 아군 탐색
  let tailedAlly = null, focusAlly = null, bestFocusScore = 1e9;
  for (const e of squad) {
    const relPE = V.sub(e.pos, P.pos);
    const d = V.len(relPE);
    const angFromP = V.angle(relPE, P.f);
    const relEP = V.mul(relPE, -1);
    const onTail = d < 5200 && V.dot(V.norm(relEP), e.f) < -0.22 && angFromP < 36 * D2R;
    if (onTail && (!tailedAlly || d < V.dist(tailedAlly.pos, P.pos))) tailedAlly = e;
    const score = d * (0.45 + angFromP);
    if (score < bestFocusScore) { bestFocusScore = score; focusAlly = e; }
  }

  const bait = tailedAlly || focusAlly || squad[0];
  let flankerCount = 0;
  let coverAssigned = false;

  // 플레이어 선회 편향의 반대쪽 사각지대를 1순위 측면 매복 방향으로 설정
  const primarySide = prof.turnBias >= 0.15 ? -1 : (prof.turnBias <= -0.15 ? 1 : ((bait.id % 2 === 0) ? 1 : -1));

  for (const e of squad) {
    const ax = e.apex;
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

  // [OMEGA AI 지휘관 명령 오버라이드]: 유효한 Gemini/로컬 폴백 편대 명령이 있으면 역할·측면·EMCON·시차 사격에 반영
  if (DIFF.omegaAi && W.omegaCmd && W.omegaCmd.ordersById) {
    for (const e of squad) {
      const ord = W.omegaCmd.ordersById[e.id];
      if (!ord || W.t > ord.expiresAt) continue;
      const ax = e.apex;
      const d = V.dist(e.pos, P.pos);
      const offAxis = V.angle(V.sub(e.pos, P.pos), P.f);
      ax.role = squad.length === 1 ? 'SOLO' : ord.role;
      ax.flankSide = ord.flankSide < 0 ? -1 : 1;
      ax.salvoDelay = clamp(ord.salvoDelaySec || 0, 0, 4.5);
      ax.omegaRangeKm = clamp(ord.preferredRangeKm || 14, 2, 30);
      const baitFired = (W.apexSquadShotT != null) && (W.t - W.apexSquadShotT) >= Math.max(0, ax.salvoDelay - 2.4) && (W.t - W.apexSquadShotT) <= ax.salvoDelay + 7.0;
      ax.emcon = !!(ord.emcon && ax.role !== 'BAIT' && ax.role !== 'SOLO' && d > 4400 && offAxis > 34 * D2R && !baitFired && !(e.def && W.t >= e.def.react));
    }
  }
}

// 2-B) OMEGA 하이브리드 AI 전술 지휘관 (7초 주기 서버 Gemini 4 Flash 호출 · 장애 시 로컬 전술 지휘 투명 폴백)
function computeLocalOmegaDirective(W, squad, prof) {
  const P = W.player;
  const nearD = squad.reduce((mn, e) => Math.min(mn, V.dist(e.pos, P.pos)), 1e9);
  let directive = 'PINCER_TRAP';
  let radioCallout = '편대 좌우 협공 전개. 미끼가 시선을 끌고 측면이 사각을 찔러라.';
  if (prof.notchSkill > 0.55 && nearD > 9000) {
    directive = 'NOTCH_PUNISH';
    radioCallout = '표적 노칭 숙련 확인. 브래킷 시차 사격으로 회피각을 봉쇄한다.';
  } else if (prof.deckHabit > 0.55) {
    directive = 'HIGH_LOW_AMBUSH';
    radioCallout = '표적 저공 은폐 성향. 상공 퍼치 선점 후 하향 급강하 압박.';
  } else if (prof.circlePref < -0.20 && nearD < 7500) {
    directive = 'ENERGY_DRAIN';
    radioCallout = '표적 저속 원서클 경향. 고속 에너지·수직 기동으로 고갈시켜라.';
  } else if (squad.length === 1) {
    directive = 'ALL_OUT_PRESSURE';
    radioCallout = '단독 요격기 전술 우위 확보. 에너지와 사각을 점유하라.';
  }

  const primarySide = prof.turnBias >= 0.15 ? -1 : (prof.turnBias <= -0.15 ? 1 : 1);
  const unitOrders = squad.map((e, idx) => {
    const ax = ensureApexState(e);
    const role = squad.length === 1 ? 'BAIT' : (idx === 0 ? 'BAIT' : (ax.role === 'COVER' ? 'COVER' : (idx % 2 === 1 ? 'FLANKER' : 'BRACKET')));
    const flankSide = (idx % 2 === 1) ? primarySide : -primarySide;
    return {
      id: e.id,
      role,
      flankSide,
      emcon: role === 'FLANKER' && prof.tunnelVision > 0.40,
      salvoDelaySec: role === 'BAIT' ? 0 : (role === 'COVER' ? 1.4 : 2.8 + (idx - 1) * 1.4),
      preferredRangeKm: directive === 'NOTCH_PUNISH' ? 18 : directive === 'ALL_OUT_PRESSURE' ? 8 : 14,
    };
  });
  return { squadDirective: directive, radioCallout, unitOrders };
}

function applyOmegaCommandResult(W, cmd, data, source, fallbackReason) {
  if (!W || !cmd || !data) return;
  cmd.status = source === 'gemini' ? 'LIVE' : 'FALLBACK';
  cmd.fallbackReason = source === 'gemini' ? '' : (fallbackReason || '로컬 전술 지휘 폴백');
  cmd.directive = data.squadDirective || 'PINCER_TRAP';
  cmd.radioCallout = data.radioCallout || '';
  cmd.lastUpdateT = W.t;
  const map = {};
  for (const ord of (data.unitOrders || [])) {
    map[ord.id] = Object.assign({}, ord, { expiresAt: W.t + 11.5 });
  }
  cmd.ordersById = map;
}

function stepOmegaAiCommander(W, dt) {
  if (!DIFF.omegaAi || !W || !W.player || !W.player.alive || W.isTraining || W.over) return;
  if (!W.omegaCmd) {
    W.omegaCmd = {
      status: 'IDLE',
      fallbackReason: '',
      directive: 'PINCER_TRAP',
      radioCallout: '',
      lastReqT: -99,
      lastUpdateT: -99,
      lastCount: 0,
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
  for (const e of (W.escorts || [])) {
    if (isApexEligibleEscort(e)) {
      ensureApexState(e);
      squad.push(e);
      const d = V.dist(e.pos, P.pos);
      if (d < minD) minD = d;
    }
  }
  if (!squad.length || minD > 55000) return;

  const baseInterval = cmd.failStreak >= 2 ? 14.0 : 7.0;
  const countDropped = cmd.lastCount > 0 && squad.length < cmd.lastCount;
  const due = (W.t - cmd.lastReqT >= baseInterval) || (countDropped && W.t - cmd.lastReqT >= 3.5);
  if (!due || cmd.inFlight) return;

  cmd.lastReqT = W.t;
  cmd.lastCount = squad.length;

  const prof = typeof getEffectiveAiProfile === 'function' ? getEffectiveAiProfile(W) : {
    sorties: 0, turnBias: 0, aggression: 0.5, circlePref: 0, deckHabit: 0.3, flareEarly: 0.4, notchSkill: 0.35, tunnelVision: 0.35,
  };

  if (typeof fetch !== 'function') {
    const localData = computeLocalOmegaDirective(W, squad, prof);
    applyOmegaCommandResult(W, cmd, localData, 'fallback', '오프라인/로컬 환경');
    return;
  }

  let incomingCount = 0;
  for (const m of (W.missiles || [])) {
    if (m.alive && m.tgt === P) incomingCount++;
  }
  const payload = {
    tSec: Number(W.t.toFixed(1)),
    mission: String(W.mission || 1),
    player: {
      ac: (P.ac && P.ac.name) || 'F-16C',
      altM: Math.round(P.pos[1]),
      aglM: Math.round(Math.max(0, P.pos[1] - terrainH(P.pos[0], P.pos[2]))),
      spdMs: Math.round(V.len(P.vel)),
      hpPct: Math.round(clamp((P.hp / Math.max(1, (P.ac && P.ac.hp) || 100)) * 100, 0, 100)),
      cm: (P.st && P.st.cm) || 0,
      activeMissilesIncoming: incomingCount,
    },
    profile: prof,
    units: squad.slice(0, 12).map((e) => {
      const relPE = V.sub(e.pos, P.pos);
      const d = V.len(relPE);
      const relEP = V.mul(relPE, -1);
      const offAxisDeg = Math.round(V.angle(relPE, P.f) * R2D);
      const playerOnTail = d < 5200 && V.dot(V.norm(relEP), e.f) < -0.22 && offAxisDeg < 36;
      return {
        id: e.id,
        code: e.ace || e.code || '16',
        distKm: Number((d / 1000).toFixed(1)),
        altM: Math.round(e.pos[1]),
        spdMs: Math.round(V.len(e.vel)),
        hpPct: Math.round(clamp((e.hp / Math.max(1, e.hpMax || 150)) * 100, 0, 100)),
        aim120: (e.st && e.st.aim120) || 0,
        aim9: (e.st && e.st.aim9) || 0,
        cm: (e.st && e.st.cm) || 0,
        offAxisDeg,
        playerOnTail,
        defending: !!(e.def && W.t >= e.def.react),
        curRole: (e.apex && e.apex.role) || 'SOLO',
      };
    }),
  };

  cmd.inFlight = true;
  const seq = ++cmd.reqSeq;
  if (cmd.status === 'IDLE') cmd.status = 'PENDING';

  fetch('/api/ai/tactical-command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
    .then(async (res) => {
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const reason = body.detail || body.error || `HTTP ${res.status}`;
        throw new Error(reason);
      }
      if (seq !== cmd.reqSeq || W.over) return;
      cmd.failStreak = 0;
      applyOmegaCommandResult(W, cmd, body, 'gemini', '');
    })
    .catch((err) => {
      if (seq !== cmd.reqSeq || W.over) return;
      cmd.failStreak += 1;
      const reason = err instanceof Error ? err.message : '네트워크 오류';
      const localData = computeLocalOmegaDirective(W, squad, prof);
      applyOmegaCommandResult(W, cmd, localData, 'fallback', reason);
    })
    .finally(() => {
      if (seq === cmd.reqSeq) cmd.inFlight = false;
    });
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
  if (ax.feintT > 0) ax.feintT = Math.max(0, ax.feintT - dt);
  if (ax.pumpT > 0) ax.pumpT = Math.max(0, ax.pumpT - dt);

  // 전술 상태 재평가 (히스테리시스 0.3초, 긴급 상황 즉시 전환)
  const urgentChange = (playerOnMyTail && d < 1900 && ax.tactic !== 'BFM_SCISSORS')
    || (ownFox3Guiding && d > 9500 && ax.tactic !== 'BVR_CRANK');
  if (ax.decisionT <= 0 || urgentChange) {
    ax.decisionT = 0.30;
    if (d >= 7500) {
      if (ownFox3Guiding && d > 8500) {
        ax.tactic = 'BVR_CRANK';
        // 플레이어 선회 편향 반대쪽으로 크랭크해 측면 우위 확보
        ax.crankSide = prof.turnBias >= 0.15 ? -1 : (prof.turnBias <= -0.15 ? 1 : ax.flankSide);
      } else if (ax.pumpT > 0 || (d < 15500 && dEs < -1700 && closingRate > 120 && ax.role !== 'COVER')) {
        ax.tactic = 'BVR_PUMP';
        if (ax.pumpT <= 0) ax.pumpT = 5.2;
      } else if (ax.role === 'FLANKER') {
        ax.tactic = 'BLIND_AMBUSH';
      } else {
        ax.tactic = 'BVR_CLIMB';
      }
    } else {
      // WVR / BFM
      if (playerOnMyTail && d < 1850 && curAgl > 420) {
        ax.tactic = 'BFM_SCISSORS';
      } else if (ax.feintT > 0) {
        ax.tactic = 'FEINT_BREAK';
      } else if (ax.feintCd <= 0 && d > 2100 && d < 5400 && V.angle(V.mul(rel, -1), tgt.f) < 24 * D2R && curSpd > 190) {
        // 심리전 페인트: 유저가 주로 선회하는 방향의 반대로 1.05초간 거짓 브레이크 후 역방향 전환!
        ax.tactic = 'FEINT_BREAK';
        ax.feintT = 1.05;
        ax.feintCd = 11.5 + rnd() * 5.0;
        ax.feintDir = prof.turnBias >= 0 ? -1 : 1;
      } else if (behindPlayer && d < 1650 && closingRate > 32 && curAgl > 450) {
        ax.tactic = 'BFM_YOYO';
      } else if (ax.role === 'COVER' && d > 1300) {
        ax.tactic = 'BFM_COVER';
      } else if (ax.role === 'FLANKER' && d > 2600 && V.angle(V.sub(e.pos, tgt.pos), tgt.f) > 40 * D2R) {
        ax.tactic = 'BLIND_AMBUSH';
      } else if (ax.role === 'BAIT' && prof.tunnelVision > 0.45 && d > 1400 && d < 5000) {
        ax.tactic = 'BFM_BAIT';
      } else if (curSpd < Math.max(145, (myP.cornerSpd || 210) - 55) && d > 1550 && !behindPlayer && curAgl > 550) {
        ax.tactic = 'BFM_EXTEND';
      } else {
        // 에너지 상태 + 기체 상성 + 유저 습관(circlePref/deckHabit) + OMEGA 편대 지령 카운터 유틸리티 스코어링
        const oDir = (DIFF.omegaAi && W.omegaCmd) ? W.omegaCmd.directive : null;
        const sRate = (myP.rateScore - plP.rateScore) * 1.25 + myP.rateScore * 0.35
          + (prof.circlePref < -0.20 ? 3.2 : 0) // 유저가 저속 원서클 선호 -> 고속 투서클 레이트로 카운터
          + (Math.abs(curSpd - (myP.cornerSpd || 215)) < 38 ? 1.8 : 0)
          + (oDir === 'ENERGY_DRAIN' ? 2.0 : 0);
        const sRad  = (myP.radiusScore - plP.radiusScore) * 1.25 + myP.radiusScore * 0.35
          + (prof.circlePref > 0.20 ? 2.6 : 0)  // 유저가 고속 투서클 선호 -> 기수 지향 원서클로 절단
          + (d < 2100 ? 1.8 : 0)
          + (oDir === 'ALL_OUT_PRESSURE' ? 1.8 : 0);
        const sVert = (myP.energyScore - plP.energyScore) * 1.25 + myP.energyScore * 0.35
          + (dEs > 650 ? 2.8 : (dEs < -650 ? -2.2 : 0))
          + (prof.deckHabit > 0.55 && curAgl > 900 ? 1.6 : 0) // 유저 저공 선호 시 상공 퍼치 장악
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

  if (ax.tactic === 'BVR_CRANK') {
    // 48° F-Pole 크랭크: 레이더 짐벌(60°) 안쪽에 표적을 유지하며 접근 속도를 급감시켜 적 미사일 사거리 최소화
    const crankH = rotV(losH, [0, 1, 0], (ax.crankSide || 1) * 48 * D2R);
    const altGoal = clamp(Math.max(tgt.pos[1] + 900, 5200), 2200, 8800);
    dd = V.norm([crankH[0], clamp((altGoal - e.pos[1]) / 3600, -0.18, 0.24), crankH[2]]);
    spd = 345;
    nmax = Math.min(fairNmax, 6.2);
  } else if (ax.tactic === 'BVR_PUMP') {
    // 스케이트-펌프(Cold 이탈): 에너지 열세 시 135° 후방 이탈로 가속 후 재돌입
    const pumpH = rotV(losH, [0, 1, 0], (ax.crankSide || 1) * 138 * D2R);
    dd = V.norm([pumpH[0], curAgl > 1800 ? -0.14 : 0.14, pumpH[2]]);
    spd = 375;
    nmax = Math.min(fairNmax, 7.2);
  } else if (ax.tactic === 'BLIND_AMBUSH') {
    // 사각지대 측면 우회 + 고고도(또는 저공) 매복 퍼치 점령
    const side = ax.flankSide || 1;
    const latDist = clamp(d * 0.42, 1600, 6200);
    const perchAlt = prof.deckHabit > 0.60
      ? clamp(tgt.pos[1] + 1850, terrainH(tgt.pos[0], tgt.pos[2]) + 1500, 8600)
      : clamp(tgt.pos[1] + 1350, terrainH(tgt.pos[0], tgt.pos[2]) + 1100, 8800);
    const ambushPt = [
      tgt.pos[0] + pRightH[0] * side * latDist - pFwdH[0] * clamp(d * 0.16, 400, 2000),
      perchAlt,
      tgt.pos[2] + pRightH[2] * side * latDist - pFwdH[2] * clamp(d * 0.16, 400, 2000),
    ];
    dd = d < 3600 ? V.norm(V.sub(V.madd(tgt.pos, tgt.vel, Math.min(d / 850, 1.0)), e.pos)) : V.norm(V.sub(ambushPt, e.pos));
    spd = d > 6000 ? 355 : 315;
  } else if (ax.tactic === 'BVR_CLIMB') {
    // 고에너지 BVR 퍼치 상승 + 미세 각도 오프셋으로 정면 1차원 돌진 방지
    const leadPt = V.madd(tgt.pos, tgt.vel, Math.min(d / 900, 2.2));
    const offsetSide = prof.turnBias >= 0 ? -1 : 1;
    const aimPt = V.madd(leadPt, sidePerp, offsetSide * clamp(d * 0.18, 900, 3800));
    aimPt[1] = clamp(Math.max(tgt.pos[1] + 1400, 6200), 2500, 9200);
    dd = V.norm(V.sub(aimPt, e.pos));
    spd = 360;
    nmax = Math.min(fairNmax, 6.0);
  } else if (ax.tactic === 'BFM_SCISSORS') {
    // 방어적 롤링/플랫 시저스: 스로틀 감속 + 주기적 좌우 78° 역전 선회로 플레이어 오버슈트 유도!
    ax.scissorsPhase = (ax.scissorsPhase || 0) + dt * 2.1;
    const sSign = Math.sin(ax.scissorsPhase) >= 0 ? 1 : -1;
    const scisH = rotV(losH, [0, 1, 0], sSign * 82 * D2R);
    const scisV = Math.cos(ax.scissorsPhase) * 0.34;
    dd = V.norm([scisH[0], clamp(scisV, -0.28, 0.38), scisH[2]]);
    spd = clamp(tgtSpd - 32, 158, 215);
    e._apexCutAb = (curSpd > 205);
    nmax = fairNmax;
  } else if (ax.tactic === 'FEINT_BREAK') {
    // 심리전 페이크 브레이크: 반대 방향으로 강하게 꺾어 플레이어의 리드/선회 방향을 속임
    const fakeH = rotV(losH, [0, 1, 0], (ax.feintDir || 1) * 74 * D2R);
    dd = V.norm([fakeH[0], curAgl > 900 ? 0.18 : 0.28, fakeH[2]]);
    spd = myP.cornerSpd || 220;
    nmax = fairNmax;
  } else if (ax.tactic === 'BFM_YOYO') {
    // 하이 요요: 후방 과속 근접 시 상공(+38°)으로 에너지를 저축해 오버슈트를 방지하고 회전 반경 축소
    const yoyoPt = [
      tgt.pos[0] - tgt.f[0] * 180 + tgt.vel[0] * 0.75,
      tgt.pos[1] + clamp(420 + closingRate * 4.5, 320, 880),
      tgt.pos[2] - tgt.f[2] * 180 + tgt.vel[2] * 0.75,
    ];
    dd = V.norm(V.sub(yoyoPt, e.pos));
    spd = clamp(tgtSpd + 10, 185, 290);
  } else if (ax.tactic === 'BFM_COVER') {
    // 꼬리 제거 커버: 플레이어 선회 궤적 안쪽을 최단 리드로 절단
    const leadPt = V.madd(tgt.pos, tgt.vel, Math.min(d / 800, 1.3));
    dd = V.norm(V.sub(leadPt, e.pos));
    spd = 325;
  } else if (ax.tactic === 'BFM_BAIT') {
    // 미끼 유인: 측면 편대원 사선 쪽으로 플레이어를 완만하게 끌어들이는 드래그 선회
    const curH = V.norm([e.f[0], 0, e.f[2]]) || losH;
    const baitH = rotV(curH, [0, 1, 0], -(ax.flankSide || 1) * 32 * D2R);
    dd = V.norm([baitH[0], clamp((tgt.pos[1] - e.pos[1]) / 1600, -0.16, 0.20), baitH[2]]);
    spd = clamp(tgtSpd + 15, 235, 305);
    nmax = fairNmax * 0.76;
  } else if (ax.tactic === 'BFM_EXTEND') {
    // 에너지 회복 이탈: 1G 언로드 가속 강하로 코너 속도 회복 후 재교전
    const extH = rotV(losH, [0, 1, 0], (ax.crankSide || 1) * 115 * D2R);
    dd = V.norm([extH[0], curAgl > 950 ? -0.22 : 0.08, extH[2]]);
    spd = 340;
    nmax = Math.min(fairNmax, 4.2);
  } else {
    // 에너지·상성·습관 카운터 BFM (BFM_RATE / BFM_RADIUS / BFM_VERTICAL)
    const pTurnSign = (losH[2] * pFwdH[0] - losH[0] * pFwdH[2]) >= 0 ? 1 : -1;
    const headOn = V.dot(V.norm([e.f[0], 0, e.f[2]]) || losH, pFwdH) < -0.15;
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
    // 사격 창 정렬 시 정밀 탄도 리드 보정
    if (V.angle(rel, e.f) < 20 * D2R && d < 2200) {
      const tof = d / 950;
      dd = V.norm(V.sub(V.madd(tgt.pos, tgt.vel, tof), e.pos));
    }
  }

  e.bfmMode = ax.tactic;
  return { dd, spd, nmax };
}

// 4) APEX 심리전 무장 발사 통제 (브래킷 시차 발사 · NEZ 대기 · 플레어 유인 사격 · 정밀 리드 기총)
function apexFireWeapons(W, e, tgt, rel, d, dt, effEngageRange, rm) {
  const ax = ensureApexState(e);
  const prof = typeof getEffectiveAiProfile === 'function' ? getEffectiveAiProfile(W) : { notchSkill: 0.35, flareEarly: 0.4 };
  const ang = V.angle(rel, e.f);
  const isAce = !!e.ace;
  const closingRate = -rangeRate(e.pos, e.vel, tgt.pos, tgt.vel);
  const tgtCold = V.dot(V.norm(rel), tgt.f) > 0.45 && closingRate < -25;

  // 브래킷 시차 사격: 편대 선행 발사 후 자신의 salvoDelay가 채워질 때까지 Fox-3 발사 대기
  const squadWait = (ax.salvoDelay > 0 && (W.t - (W.apexSquadShotT || -99)) < ax.salvoDelay);
  // 노칭 숙련 플레이어에게는 40km 허공 낭비 대신 24~27km NEZ 이내에서 발사!
  const fox3MaxR = prof.notchSkill > 0.55 ? Math.min(effEngageRange, 26500 * rm) : effEngageRange;
  const fox3MinR = isAce ? 2400 : 3600;
  const goodFox3Geometry = !(tgtCold && d > 19500);

  if ((e.rad.state === 'TWS' || e.rad.state === 'STT') && !squadWait && goodFox3Geometry && d < fox3MaxR && d > fox3MinR * rm && e.st.aim120 > 0 && e.mslT <= 0 && ang < 48 * D2R) {
    e.st.aim120--;
    e.mslT = isAce ? 6.5 : 10.5;
    launch(W, e, 'aim120', tgt);
    if (ax.role === 'BAIT' || ax.role === 'SOLO') W.apexSquadShotT = W.t;
  }

  if (e.rad.state === 'STT' && !squadWait && goodFox3Geometry && d < fox3MaxR && d > 3800 * rm && e.st.aim7 > 0 && e.mslT <= 0 && ang < 42 * D2R) {
    e.st.aim7--;
    e.mslT = 13;
    launch(W, e, 'aim7', tgt);
  }

  // IR 미사일 & 플레어 유인 심리전: 조기 플레어 유저에게는 미끼탄 발사 후 2.9초 뒤 킬샷 연사!
  const irMaxR = (isAce ? 6500 : 5400) * rm;
  const irAngLim = (isAce ? 36 : 28) * D2R;
  if (d < irMaxR && ang < irAngLim && e.st.aim9 > 0 && e.msl9T <= 0 && irLockOK(e, tgt, null, AI_IR_CONE_DEG)) {
    const canFlareBait = (prof.flareEarly > 0.52 && e.st.aim9 >= 2 && !ax.flareBaitReady && d > 1400);
    e.st.aim9--;
    if (canFlareBait) {
      // 1발 미끼 발사 -> 2.9초 후 플레이어 플레어 소모 직후 재발사
      ax.flareBaitReady = true;
      ax.flareBaitT = W.t;
      e.msl9T = 2.9;
    } else {
      ax.flareBaitReady = false;
      e.msl9T = isAce ? 5.0 : 7.5;
    }
    launch(W, e, 'aim9', tgt);
  }

  // 정밀 리드 기총 사격
  if ((!e.isX40 || e.gLimit <= MISSION55.gunEnableG) && d < (isAce ? 1450 : 1200) * rm && ang < 7.5 * D2R) {
    gunFire(W, e, dt, isAce ? 0.014 : 0.008, e.isX40 ? 6 : 4, e.isX40 ? 100 : (isAce ? 85 : 68));
  }
}

function aiEscort(W, e, dt) {
  e.t += dt; e.mslT -= dt; e.msl9T -= dt;
  const P = W.player, rm = DIFF.rangeMul || 1;
  let tgt = P;
  if (e.isSubRafale && W.carrier && W.carrier.alive) {
    const dCarrier = V.dist(W.carrier.pos, e.pos);
    const dPlayer = V.dist(P.pos, e.pos);
    // 라팔 편대: 플레이어가 7.5km 이내로 근접 요격에 나서지 않으면 전진하는 아군 항공모함(PTOS 엔터프라이즈)을 우선 공습!
    if (dPlayer > 7500 || dCarrier < dPlayer * 1.25) {
      tgt = W.carrier;
    }
  }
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
  aiDefense(W, e);

  if (!e.isUav && W.wingmen && W.wingmen.length) {
    for (const w of W.wingmen) {
      if (w.alive && (w.isUav45 || w.isSquadAlly)) {
        const dw = V.dist(w.pos, e.pos), dp = V.dist(P.pos, e.pos);
        if (dw < 3200 && dw < dp * 0.78 && V.angle(V.sub(w.pos, e.pos), e.f) < 40 * D2R) {
          tgt = w;
          break;
        }
      }
    }
  }
  const rel = V.sub(tgt.pos, e.pos), d = V.len(rel);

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
            e.st.aim9--; e.msl9T = 4.2 * sdPixy.cdMul; launch(W, e, 'aim9', P);
          } else if (e.st.aim120 > 0 && e.mslT <= 0 && d > 1400) {
            e.st.aim120--; e.mslT = 5.5 * sdPixy.cdMul; launch(W, e, 'aim120', P);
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
  const nearBomber = lead ? V.dist(e.pos, lead.pos) : 99999;
  const effEngageRange = ENGAGE_RANGE * rm;

  // [2-B] 개별 에이스 시그니처 기동 상태 머신 (Su-35S / F-22A / Su-57 / X-40 전용, 일반 양산기 완전 제외)
  const sigOut = (tgt === P) ? stepAceSignatureManeuver(W, e, P, rel, d, dt) : null;
  if (sigOut) {
    flyAI(e, sigOut.dd, sigOut.spd, sigOut.nmax, dt);
    if (sigOut.allowWeapons) {
      const angSig = V.angle(rel, e.f);
      if (d < 6500 * rm && angSig < 35 * D2R && e.st.aim9 > 0 && e.msl9T <= 0 && irLockOK(e, tgt, null, AI_IR_CONE_DEG)) {
        e.st.aim9--; e.msl9T = 4.5; launch(W, e, 'aim9', tgt);
      }
      if ((!e.isX40 || e.gLimit <= MISSION55.gunEnableG) && d < 1450 * rm && angSig < 9 * D2R) {
        gunFire(W, e, dt, 0.014, e.isX40 ? 6 : 4, e.isX40 ? 100 : 85);
      }
    }
    return;
  }

  if (e.def && W.t >= e.def.react) {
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
  else if (tgt.alive && (e.hunt || ((e.rad.state !== 'NONE' || d < 12000 * rm) && (nearBomber < 25000 || d < effEngageRange))) && !e.retreating) {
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
      const tof = d / 600, lp = V.madd(tgt.pos, tgt.vel, tof);
      dd = V.norm(V.sub(lp, e.pos));
      const wvAmp = e.ace && d < 6000 ? 1.5 : (4 + e.evade * 60);
      const wv = Math.sin(e.t * 0.9 + e.weave) * wvAmp * D2R; dd = rotV(dd, [0, 1, 0], wv);
      spd = e.ace ? 350 : 310;
      if (e.isX40) {
        nmax = Math.max(MISSION55.minG, e.gLimit * 0.35);
      }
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
    if (useApexAi) {
      apexFireWeapons(W, e, tgt, rel, d, dt, effEngageRange, rm);
    } else {
      const ang = V.angle(rel, e.f), isAce = !!e.ace;
      if ((e.rad.state === 'TWS' || e.rad.state === 'STT' || (e.isSubRafale && tgt === W.carrier)) && d < effEngageRange && d > (isAce ? 2200 : (tgt === W.carrier ? 1400 : 4000)) * rm && e.st.aim120 > 0 && e.mslT <= 0 && ang < 50 * D2R) { e.st.aim120--; e.mslT = isAce ? 6 : 12; const m = launch(W, e, 'aim120', tgt); if (tgt === W.carrier) m.pit = true; }
      if (e.rad.state === 'STT' && d < effEngageRange && d > 4000 * rm && e.st.aim7 > 0 && e.mslT <= 0 && ang < 45 * D2R) { e.st.aim7--; e.mslT = 14; launch(W, e, 'aim7', tgt); }
      if (d < (isAce ? 6500 : 5000) * rm && ang < (isAce ? 35 : 25) * D2R && e.st.aim9 > 0 && e.msl9T <= 0 && irLockOK(e, tgt, null, AI_IR_CONE_DEG)) { e.st.aim9--; e.msl9T = isAce ? 4.5 : 8; launch(W, e, 'aim9', tgt); }
      if ((!e.isX40 || e.gLimit <= MISSION55.gunEnableG) && d < (isAce ? 1400 : 1000) * rm && ang < (isAce || DIFF.aceBfm ? 7.5 : 4) * D2R) {
        gunFire(W, e, dt, isAce ? 0.014 : 0.005, e.isX40 ? 6 : 4, e.isX40 ? 100 : (isAce ? 85 : 60));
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
    let slot = e.pos;
    if (lead && lead.form && e.sta) { slot = V.madd(V.madd(lead.pos, fwd, e.sta.fo - lead.form.fo), sideV, e.sta.so - lead.form.so); slot[1] = e.sta.y; }
    dd = V.norm(V.sub(slot, e.pos)); if (V.dist(slot, e.pos) < 400) dd = (fwd && fwd.slice) ? fwd.slice() : [0, 0, -1];
    spd = lead ? 250 : 260;
  }
  flyAI(e, dd, spd, nmax, dt);
}
function stepMission(W, dt) {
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
  if (W.mission === 12 && typeof stepStonehenge === 'function') return stepStonehenge(W, dt);
  if (W.mission === 13 && typeof stepMission13 === 'function') return stepMission13(W, dt);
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
      if (W.wave === 2) msg(W, 'WAVE 2: 폭격기 4기 + 호위기 4기 접근 중 (' + Math.round(MISSION1_WAVES.w2.range / 1000) + 'km) - 기지에 착륙해 보급을 받을 수 있다', 8);
      else msg(W, 'WAVE 3: 초고속 폭격기 2기 (' + Math.round(MISSION1_WAVES.w3.range / 1000) + 'km, 마하 0.8에서 시작해 마하 2까지 가속) - 서둘러라', 8);
      call(W, 'WAVE ' + W.wave, '#ff5');
      if (typeof saveCheckpoint === 'function') saveCheckpoint(W, `WAVE ${clearedWave} 폭격기 격추 완료`);
    } else { W.phase = 'CLEAR'; msg(W, '마지막 파 격추 - MISSION 1 CLEAR', 10); }
  }
  let retMsg = false;
  for (const e of W.escorts) if (e.alive && e.retreatIn > 0) { e.retreatIn -= dt; if (e.retreatIn <= 0) { e.retreating = true; retMsg = true; } }
  if (retMsg) msg(W, '적 호위기 철수 개시', 3);
  if (!W.over && W.phase !== 'CLEAR') for (const b of alive) if (Math.hypot(b.pos[0], b.pos[2]) < 3500) {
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
    const e = mkEscort(C.mix[i], pos, 0, hz);
    e.vel = V.mul(hz, spd); e.hfwd = hz; e.hside = hr; e.hunt = true; e.pursuer = true; e.hpMax = e.hp;
    e.st = { aim120: 0, aim7: 0, aim9: 0, gun: e.st.gun, cm: e.st.cm };   // 미사일 없음, 기총만(호위기 기본 탄수)
    if (C.mix[i] !== '16') e.gMax = ENEMY_TYPES[C.mix[i]].g;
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
    const e = mkEscort(C.mix[i], pos, i % 2 ? 1 : -1, back);   // back(플레이어 쪽) 방향으로 접근
    e.hfwd = back; e.hside = hr; e.hunt = true; e.hpMax = e.hp; e.m2reinf = true;
    if (C.mix[i] !== '16') e.gMax = ENEMY_TYPES[C.mix[i]].g;
    W.escorts.push(e);
  }
  call(W, 'ENEMY REINFORCEMENT', '#f55');
  msg(W, 'SAM ' + MISSION2.reinforce.trigger + '기 파괴 - 적 증원 편대(F-15 x2 + F-16 x2)가 전방에서 출격!', 7);
}

function stepGround(W, dt) {   // ai.js: AAG / SAM 사이트 + SAM 미사일
  const P = W.player;
  // kind==='silo'는 반격하지 않는 정적 목표물이라 둘 다 건너뛴다(그 외 kind가 생겨도 안전하게 무시).
  for (const g of W.ground) if (g.alive) { if (g.kind === 'aag') aiAag(W, g, dt); else if (g.kind === 'sam') aiSam(W, g, dt); }
  // 스텔스 모드(무장창 닫힘) 상태에서는 지상 SAM이 플레이어를 락온할 수 없도록 즉시 해제
  if (P && P.alive && typeof isStealthAc === 'function' && isStealthAc(P) && !(P.bayOpenT > 0)) {
    for (const g of W.ground) {
      if (g.alive && g.kind === 'sam' && isStealthBlocked(g, P)) {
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
        msg(W, '기체 해금: ' + AIRCRAFT[W.aceKey].name + ' (' + ACES[W.aceKey].callsign + ')', 8);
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
  let P = W.player; if (!P.alive) return;
  if (W.wingmen && W.wingmen.length) {
    for (const w of W.wingmen) {
      if (w.alive && w.isUav45 && V.dist(w.pos, g.pos) < V.dist(P.pos, g.pos) * 0.8) P = w;
    }
  }
  const rm = DIFF.rangeMul || 1;
  const isCiws = !!g.isShCiws && typeof CIWS !== 'undefined';
  const isFlak = !!g.isChandAag;
  let tgt = P, tgtVel = P.vel || ZERO;
  let maxR = isCiws ? CIWS.range * rm : AAG.range * rm;
  let minR = isCiws ? 80 : AAG.minRange;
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
  if (g.pauseT > 0) { g.pauseT -= dt; return; }
  const burstOn = isCiws ? CIWS.burstOn : isFlak ? AAG.burstOn * 0.85 : AAG.burstOn;
  const burstOff = isCiws ? CIWS.burstOff : isFlak ? AAG.burstOff * 1.45 : AAG.burstOff;
  const rate = isCiws ? CIWS.rate * 0.72 : isFlak ? AAG.rate * 0.55 : AAG.rate;
  const muz = isCiws ? CIWS.muzzle : AAG.muzzle;
  const sigma = isCiws ? (tgt === P ? CIWS.sigma : CIWS.sigmaMsl) : AAG.sigma;
  const dmg = isCiws ? CIWS.dmg : isFlak ? AAG.dmg * 1.25 : AAG.dmg;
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

// ----- SAM 사이트: IDLE → SEARCH(탐지) → LOCK(록온, 3초 경고) → 발사 (docs 02 §4, 04 §4.5) -----
// 록온 해제 조건: 지형 차폐(LOS), 저고도(AGL <= minAGL, 지면 클러터), 빔 기동(range-rate≈0). 미사일은 사이트 조명(LOCK 유지)이 필요하다.
function samAnt(g) { return [g.pos[0], g.pos[1] + SAM.antennaH, g.pos[2]]; }
function aiSam(W, g, dt) {
  g.reloadT = Math.max(0, g.reloadT - dt);
  g.rtick -= dt; if (g.rtick > 0) return; g.rtick += 0.1;
  const P = W.player, ant = samAnt(g), rm = DIFF.rangeMul || 1;
  if (!P.alive) { g.state = 'IDLE'; return; }
  const rel = V.sub(P.pos, ant), d = V.len(rel), agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
  let det = d < (g.state === 'LOCK' ? SAM.lockRange * rm * 1.1 : SAM.searchRange * rm) && hasLOS(ant, P.pos);
  if (det && d > 3000) { // 빔(노칭): 시선 방향 속도 성분 ~0이면 도플러 필터에 묻힘
    const rr = rangeRate(ant, ZERO, P.pos, P.vel);
    g.zeroT = Math.abs(rr) < 5 ? g.zeroT + 0.1 : 0;
    if (rnd() < notchProb(rr) * NOTCH.probMul * 0.5 || g.zeroT >= NOTCH.holdT) { det = false; g.blockT = 2.5; g.zeroT = 0; }
  }
  if (g.blockT > 0) { g.blockT -= 0.1; det = false; }
  const iepwsBlocked = typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(ant, P);
  const canLock = !iepwsBlocked && det && d < SAM.lockRange * rm && agl > SAM.minAGL && g.stock >= 0;
  if (det) {
    g.lost = 0;
    if (g.state === 'IDLE') g.state = 'SEARCH';
    if (g.state === 'SEARCH' && canLock && (g.stock > 0)) { g.state = 'LOCK'; g.lockT = 0; }
    else if (g.state === 'LOCK') {
      if (!canLock) { g.lost = 0.1; g.lockT = 0; g.state = 'SEARCH'; }   // 저고도/사거리 이탈 -> 록온 해제
      else {
        g.lockT += 0.1;
        if (g.lockT >= SAM.lockTime && g.reloadT <= 0 && g.stock > 0 && d > SAM.minRange) launchSam(W, g, P);
      }
    }
  } else {
    g.lost += 0.1;
    if (g.state === 'LOCK' && g.lost > 0.6) { g.state = 'SEARCH'; g.lockT = 0; }
    if (g.lost > 3) { g.state = 'IDLE'; g.lockT = 0; }
  }
}
function launchSam(W, g, P) {
  if (typeof isTestCeasefire === 'function' && isTestCeasefire(W)) { g.reloadT = SAM.reload; return; }
  // 발사 방향: 표적 방향 + 상향 보정. 상향은 거리에 비례(가까우면 거의 직선, 멀면 높이)해서 근접 발사 때 시커 시야각을 벗어나지 않게 한다.
  // 발사대 바로 앞 지형은 아래 stepSamMissile의 전방 지형 회피가 비행 중 계속 감시해 넘는다.
  const ant = samAnt(g), dd = V.dist(P.pos, ant), dir = V.norm(V.add(V.norm(V.sub(P.pos, ant)), [0, clamp(dd / 12000, 0.05, 0.6), 0]));
  W.sams.push({ id: ++_id, site: g, tgt: P, pos: [ant[0], ant[1] + 2, ant[2]], vel: V.mul(dir, 60), t: 0, tick: 0.1, alive: true, lost: false, active: false, radiating: true, supT: 0, zeroP: 0, trail: [], la: 0 });
  g.stock--; g.reloadT = SAM.reload; W.stats.samLaunched = (W.stats.samLaunched || 0) + 1;
  if (W.stats && W.stats.enemySamFired) W.stats.enemySamFired.groundSam++;
  msg(W, 'SAM 발사!', 2);
}
// ----- SAM 미사일: 비례항법, 근접신관 + RNG 파편 피해 (docs 04 §4) -----
function stepSamMissile(W, s, dt) {
  const P = W.player, w = s.w || WPN.sam, g = s.site;
  if (!s.orig) s.orig = s.tgt;
  const orig = s.orig;
  const isMslTgt = orig && (orig.type === 'ashm' || orig.type === 'kh47' || orig.type === 'kh31p');
  const effFov = isMslTgt ? (w.mslFov || 18) : w.fov;
  const effGmax = isMslTgt ? (w.mslGmax || 22) : w.gmax;
  const effTurn = isMslTgt ? (w.mslTurn || 22) : w.turn;

  s.t += dt; s.tick -= dt; const doTick = s.tick <= 0; if (doTick) s.tick += 0.1;
  let spd = V.len(s.vel); let dir = V.mul(s.vel, 1 / spd); const p0 = s.pos.slice();
  let tp = null, tv = null; s.la = 0;

  if (!s.lost && orig && typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(s.pos, orig)) {
    // 특전 기체 IEPWS 가동 시 지대공/함대공 SAM도 예외 없이 즉시 락온 및 유도 완전 차단 (HOJ 전환 없음)
    s.lost = true;
    s.radiating = false;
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
        const rrp = V.dot(P.vel, V.norm(V.sub(P.pos, s.pos)));
        s.zeroP = Math.abs(rrp) < 5 ? s.zeroP + 0.1 : 0;
        if (rnd() < notchProb(rrp) * NOTCH.probMul || s.zeroP >= NOTCH.holdT) s.lost = true;
      }
    } else if (doTick) { // 중간유도: 지상 SAM은 LOCK 유지 필요, 함선(이지스 다중채널)은 함선이 생존해 있고 가시선/최소고도가 유지되면 다중 유도 지속
      const antH = g.kind === 'ship' ? SHIP_SAM.antennaH : SAM.antennaH;
      const antPos = [g.pos[0], g.pos[1] + antH, g.pos[2]];
      const aglOk = orig !== P || (orig.pos[1] - terrainH(orig.pos[0], orig.pos[2])) >= (g.kind === 'ship' ? SHIP_SAM.minAGL : SAM.minAGL);
      const ok = g.alive && (g.kind === 'ship' ? aglOk : g.state === 'LOCK') && hasLOS(antPos, orig.pos);
      s.supT = ok ? 0 : s.supT + 0.1; if (s.supT > (g.kind === 'ship' ? 2.0 : 0.8)) s.lost = true;
    }
    if (!s.lost) {
      if (!isMslTgt) chaffSeduce(W, s, dir, doTick, effFov);
      tp = s.tgt.pos; tv = s.tgt.vel;
    }
  }
  s.radiating = !s.lost && s.tgt === P;
  let a = ZERO;
  if (tp) {
    const effTp = (typeof applyMultipathOffset === 'function' && !isMslTgt) ? applyMultipathOffset(s, tp, s.tgt || orig) : tp;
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
      a = guide(s, effTp, tv || ZERO, ZERO, 4, false);
    }
    if (s.tgt === P && P.alive && P.aoaLimActive) {
      // PW-Mk.I AOA 리미터 활성화: 나를 향하는 지대공/함대공 SAM 미사일 유도력도 50% 반감!
      a = V.mul(a, (typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.mslGuideMul) || 0.5);
    }
    const amax = Math.min(effTurn * D2R * spd, effGmax * G0) * clamp(Math.sqrt(dens(s.pos[1]) / 1.225), 0.45, 1), al = V.len(a);
    if (al > amax) a = V.mul(a, amax / al);
    s.la = Math.min(al, amax);
  }
  { // 전방 지형/해수면 회피
    const look = Math.max(w.terrainLook, spd * 0.6), fp = V.madd(s.pos, dir, look);
    const clear = fp[1] - terrainH(fp[0], fp[2]);
    if (clear < w.terrainMargin) {
      const bias = clamp((w.terrainMargin - clear) / w.terrainMargin, 0, 1);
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

// 미사일 요격 판정 (Kh-35/하푼 및 Kh-47M2, 근접신관 12m 적용)
  if (isMslTgt && orig.alive) {
    const d0 = V.sub(V.madd(orig.pos, orig.vel, -dt), p0), sc = segClosest(d0, V.sub(orig.vel, s.vel), dt);
    if (sc.dist < w.fuze + (orig.hitRadius || 2.5)) {
      s.alive = false; W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0 });
      orig.hp = (orig.hp == null ? 90 : orig.hp) - (w.mslDmg || 95);
      if (orig.hp <= 0) {
        orig.alive = false;
        if (W.stats && W.stats.interceptedByEnemy) {
          if (orig.type === 'ashm') W.stats.interceptedByEnemy.ashm++;
          else if (orig.type === 'kh47') W.stats.interceptedByEnemy.kh47++;
          else if (orig.type === 'kh31p') W.stats.interceptedByEnemy.agm++;
        }
        W.fx.push({ type: 'boom', pos: orig.pos.slice(), t: 0 });
        msg(W, `${orig.name || '미사일'}이(가) 함대공 미사일(${w.name})에 요격당했습니다!`, 3);
      }
      return;
    }
  }
  else if (orig && orig !== P && orig.kind === 'wingman' && orig.alive) {
    const d0 = V.sub(V.madd(orig.pos, orig.vel, -dt), p0), sc = segClosest(d0, V.sub(orig.vel, s.vel), dt);
    if (sc.dist < w.fuze + (orig.radius || 6)) {
      s.alive = false; W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0 });
      hurt(W, orig, 22 + rnd() * 25, w.name);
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
  // acKey가 있으면 그 기체의 미션 3(=미션 1) 기본 로드아웃/체력을 쓴다(마스터리 무관, 무기는 항상 일반형 aim120/aim9). 없으면 기존 윙맨 구성(WINGMAN.stores).
  const ac = acKey ? AIRCRAFT[acKey] : null, stores = ac ? loadoutStores(ac, loadoutsOf(ac, 1)[0]) : Object.assign({}, WINGMAN.stores);
  return mkAc('wingman', pos, vel, {
    side: 0, code: 'W' + (idx + 1), idx, hp: ac ? ac.hp : 100, hpMax: ac ? ac.hp : 100, radius: 6, model: acKey || null, baseSt: stores,
    st: Object.assign({}, stores), rad: { state: 'NONE', t: 0, lost: 0 },
    tgt: null, status: 'WAIT', mslT: 0, msl9T: 0, rtick: 0, side9: 1, gunAcc: 0, weave: idx * 2.1,
  });
}
// 윙맨 누적 피해가 상한에 닿았는지 (상한 해제 설정이면 항상 false)
function wingCapped(e) {
  if (WINGMAN.hpCap >= 1) return false;
  return (e.wmDmg || 0) >= (e.hpMax || 100) * WINGMAN.hpCap - 1e-6 || e.hp <= 1;
}
// 윙맨이 입힌 피해: 상한까지만 반영하고, 상한이 켜져 있으면 절대 격추하지 않는다(HP 1 이상 남김).
function wingHurt(W, A, amt, src, w, atkPos, atkVel) {
  if (!A.alive) return;
  // 플레이어(F-16V)가 AESA 스팟 재밍(STT)으로 레이더를 마비시킨 표적에게는 아군 윙맨이 피해 반감 없이 100% 화력으로 협공 타격!
  if (w && (w.isSquadAlly || w.kind === 'wingman') && !A.aesaJammed) amt *= 0.5; // 평시 증원 아군 및 윙맨 사격 피해 50% 반감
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
function assignWingTargets(W) {
  const P = W.player, ws = W.wingmen.filter((w) => w.alive && !w.gs), order = W.order;   // 이륙 중인 윙맨은 이륙 완료 후 배정
  if (order === 'HOLD' || !P.alive) { for (const w of ws) wingSetTgt(w, null, 'WAIT'); return; }
  const aliveEscorts = W.escorts.filter((e) => e.alive);
  const m9Ground = ((W.mission === 9 || W.mission === 10 || W.mission === 12) && W.ground) ? W.ground.filter((g) => g.alive) : [];
  const airTargets = (W.mission === 7 && order !== 'FOCUS' && aliveEscorts.length > 0)
    ? aliveEscorts
    : [...W.bombers, ...aliveEscorts, ...m9Ground].filter((e) => e.alive);
  const hasUav45 = ws.some((w) => w.isUav45);
  const ground = W.mission === 2 || W.mission === 3 || (hasUav45 && airTargets.length === 0 && W.ground.some((g) => g.alive));
  const live = ground ? W.ground.filter((e) => e.alive) : airTargets;
  const cand = live.filter((e) => !wingCapped(e) && !(e.isChandelierPart && (e.partType === 'backupCooling' || e.partType === 'barrelCore')));
  if (order === 'FOCUS') {
    // 다중 STT 기체(F-16V 등)가 여러 표적을 동시에 STT(AESA 스팟 재밍)로 묶었을 때는 윙맨들이 STT 표적들을 골고루 분담하여 동시 협공!
    const R = P.radar;
    if (!ground && R && R.sttSet && R.sttSet.length > 1) {
      const sttTargets = R.sttSet.map((id) => R.tracks[id] && R.tracks[id].e).filter((e) => e && e.alive && !wingCapped(e));
      if (sttTargets.length > 0) {
        ws.forEach((w, idx) => {
          const pick = sttTargets[idx % sttTargets.length];
          wingSetTgt(w, pick, 'ENGAGE');
        });
        return;
      }
    }
    const t = ground ? wingGroundFocus(W, cand) : wingFocusTarget(W);
    for (const w of ws) wingSetTgt(w, t && !wingCapped(t) ? t : null, !t ? 'NO TGT' : wingCapped(t) ? 'CAPPED' : 'ENGAGE');
    return;
  }
  let pool;
  if (order === 'TAIL' && ground) pool = [];   // 지상 표적은 내 후미를 물지 않는다
  else if (order === 'TAIL') {
    const back = V.mul(P.f, -1);
    pool = cand.filter((e) => { const rel = V.sub(e.pos, P.pos); return V.len(rel) < WINGMAN.tailRange && V.angle(rel, back) < WINGMAN.tailDeg * D2R; })
      .sort((a, b) => V.dist(a.pos, P.pos) - V.dist(b.pos, P.pos));
  } else { // VIEW
    const dir = P.seekDir || P.f;
    pool = cand.filter((e) => { const rel = V.sub(e.pos, P.pos); return V.len(rel) < (ground ? WINGMAN.groundRange : WINGMAN.viewRange) && V.angle(rel, dir) < WINGMAN.viewDeg * D2R && hasLOS(P.pos, e.pos); });
  }
  const taken = new Set();
  for (const w of ws) {
    let t = w.tgt && w.tgt.alive && !wingCapped(w.tgt) && (order === 'VIEW' || pool.includes(w.tgt)) ? w.tgt : null;   // 이미 잡은 표적은 유지 (VIEW는 시선을 벗어나도 유지)
    if (!t && pool.length) {
      const jammedPool = pool.filter((e) => e.aesaJammed && !taken.has(e));
      if (jammedPool.length) {
        t = jammedPool[0]; // F-16V가 AESA 스팟 재밍으로 눈을 멀게 만든 표적을 아군 윙맨이 최우선 협공!
      } else {
        const free = pool.filter((e) => !taken.has(e)), from = free.length ? free : pool;
        t = order === 'VIEW' ? from[(rnd() * from.length) | 0] : from[0];                                            // VIEW=랜덤, TAIL=가까운 순
      }
    }
    if (t) taken.add(t);
    wingSetTgt(w, t, t ? 'ENGAGE' : 'NO TGT');
  }
}
// 명령 입력 (넘버패드 1~4)
const WING_ORDERS = { 1: ['TAIL', '후미 적 우선 공격'], 2: ['VIEW', '시선 내 적 랜덤 공격'], 3: ['FOCUS', 'TWS/STT 표적 집중 공격'], 4: ['HOLD', '공격 대기'] };
function wingCommand(W, n) {
  const o = WING_ORDERS[n]; if (!o || !W.wingmen || !W.wingmen.length) return;
  const wasT = W.order === o[0]; W.order = o[0];
  if (!wasT) for (const w of W.wingmen) w.tgt = null;   // 새 명령이면 표적을 처음부터 다시 정한다
  W.orderT = W.t; W.wingT = 0;
  msg(W, 'WINGMEN: ' + o[1], 3);
}
// 지상 출격 윙맨의 이륙 스크립트 (w.gs: PARK 대기 → ROLL 활주 → CLIMB 상승 → null=공중 AI). FORM은 플레이어를 따라 활주하다 플레이어가 뜨면 CLIMB.
function wingSetBasis(w, dir) { w.f = dir; w.r = V.norm(V.cross([0, 1, 0], dir)); w.u = V.cross(dir, w.r); }
function wingTakeoff(W, w, dt) {
  const P = W.player, T = WINGMAN.takeoff, gy = () => terrainH(w.pos[0], w.pos[2]) + P.ac.gearH;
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
  w.vel = V.mul(dir, spd); w.pos = V.madd(w.pos, w.vel, dt); wingSetBasis(w, dir); w.ab = spd > 100;
  if (w.pos[1] - terrainH(w.pos[0], w.pos[2]) > T.handoffAGL) { w.gs = null; w.status = 'WAIT'; }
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
  let dd, spd = 250, nmax = w.isUav45 ? 9.5 : 8;
  const isSurfaceOrXanxus = T && (T.kind === 'aag' || T.kind === 'sam' || T.kind === 'silo' || T.kind === 'ship' || T.kind === 'tank' || T.kind === 'apc' || T.isXanxusPart);
  if (isSurfaceOrXanxus) {
    const rel = V.sub(T.pos, w.pos), d = V.len(rel), ang = V.angle(rel, w.f);
    dd = d < 550 ? V.norm([w.f[0], 0.55, w.f[2]]) : V.norm(V.add(rel, [0, 35, 0]));
    spd = w.isUav45 ? 340 : 305;
    // 조커 편대 등 공대지 무장(AGM-65 / Mk 84 폭탄)을 탑재한 윙맨의 대지 타격 사격
    if (!w.isUav45 && (w.st.agm || 0) > 0 && w.agmT <= 0 && d < 14000 && d > 1100 && ang < 32 * D2R && !wingCapped(T)) {
      w.st.agm--;
      w.agmT = 8.5;
      if (typeof launchAgm === 'function') {
        const agm = launchAgm(W, w, T.pos);
        agm.targetEntity = T;
      }
      msg(W, `${w.squadLabel || w.code}: RIFLE (AGM-65)`, 2);
    } else if (!w.isUav45 && (w.st.bomb || 0) > 0 && w.agmT <= 0 && d < 2600 && d > 450 && ang < 25 * D2R && !wingCapped(T)) {
      w.st.bomb--;
      w.agmT = 10.0;
      W.bombs.push({ id: ++_id, fromWing: true, type: w.bombType || 'mk84', pos: V.madd(w.pos, w.u, -1.0), vel: w.vel.slice(), t: 0, alive: true, trail: [], target: T.pos.slice() });
      msg(W, `${w.squadLabel || w.code}: BOMBS AWAY`, 2);
    }
    // 스커트가 아닌 육상전함 부위는 공대공 미사일(AIM-120 / AIM-9X)로도 사격 가능
    if (!w.isUav45 && T.isXanxusPart && T.partType !== 'sideSkirt' && !wingCapped(T)) {
      const inFlight = () => W.missiles.some((m) => m.alive && m.owner === w && m.tgt === T);
      if (d < 12000 && d > 1800 && (w.st.aim120 || 0) > 0 && w.mslT <= 0 && ang < 40 * D2R && !inFlight()) {
        w.st.aim120--; w.mslT = 9; launch(W, w, 'aim120', T); msg(W, `${w.squadLabel || w.code}: FOX THREE`, 2);
      } else if (d < 5500 && (w.st.aim9 || 0) > 0 && w.msl9T <= 0 && ang < 28 * D2R && !inFlight()) {
        w.st.aim9--; w.msl9T = 7; launch(W, w, 'aim9', T); msg(W, `${w.squadLabel || w.code}: FOX TWO`, 2);
      }
    }
    if (d < (w.isUav45 ? 2300 : 2100) && d > 420 && ang < (w.isUav45 ? 6.5 : 5) * D2R && !(T.isXanxusPart && T.partType === 'sideSkirt')) {
      gunFire(W, w, dt, w.isUav45 ? 0.0045 : 0.006, w.isUav45 ? 6 : 4, w.isUav45 ? 100 : 60);
    }
  } else if (T) {
    w.rtick -= dt; if (w.rtick <= 0) { w.rtick += 0.1; aiRadar(W, w, T, dt); }
    const rel = V.sub(T.pos, w.pos), d = V.len(rel);
    const ang = V.angle(rel, w.f);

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
        if ((w.rad.state === 'TWS' || w.rad.state === 'STT') && d < ENGAGE_RANGE && d > (isTrueAce ? 2400 : 3500) && w.st.aim120 > 0 && w.mslT <= 0 && ang < 50 * D2R && !inFlight()) {
          w.st.aim120--; w.mslT = isTrueAce ? 7 : 10; launch(W, w, 'aim120', T); msg(W, `${w.squadLabel || w.code}: FOX THREE`, 2);
        }
        if (d < 6000 && ang < 30 * D2R && w.st.aim9 > 0 && w.msl9T <= 0 && !inFlight() && irLockOK(w, T, null, AI_IR_CONE_DEG)) {
          w.st.aim9--; w.msl9T = isTrueAce ? 5 : 7; launch(W, w, 'aim9', T); msg(W, `${w.squadLabel || w.code}: FOX TWO`, 2);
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
      if ((w.rad.state === 'TWS' || w.rad.state === 'STT') && d < ENGAGE_RANGE * 0.75 && d > 4500 && w.st.aim120 > 0 && w.mslT <= 0 && ang < 40 * D2R && !inFlight()) {
        w.st.aim120--; w.mslT = 16; launch(W, w, 'aim120', T); msg(W, `${w.squadLabel || w.code}: FOX THREE`, 2);
      }
      if (d < 3800 && ang < 20 * D2R && w.st.aim9 > 0 && w.msl9T <= 0 && !inFlight() && irLockOK(w, T, null, AI_IR_CONE_DEG)) {
        w.st.aim9--; w.msl9T = 12; launch(W, w, 'aim9', T); msg(W, `${w.squadLabel || w.code}: FOX TWO`, 2);
      }
      if (d < 850 && ang < 3.5 * D2R) gunFire(W, w, dt, 0.008, 4, 50);
    } else {
      const lp = V.madd(T.pos, T.vel, d / 600);
      dd = rotV(V.norm(V.sub(lp, w.pos)), [0, 1, 0], Math.sin(w.t * 0.9 + w.weave) * 3 * D2R);
      spd = d > 15000 ? 420 : 330;
      const inFlight = () => W.missiles.some((m) => m.alive && m.owner === w && m.tgt === T);
      if ((w.rad.state === 'TWS' || w.rad.state === 'STT') && d < ENGAGE_RANGE && d > 4000 && w.st.aim120 > 0 && w.mslT <= 0 && ang < 50 * D2R && !inFlight()) {
        w.st.aim120--; w.mslT = 12; launch(W, w, 'aim120', T); msg(W, w.code + ': FOX THREE', 2);
      }
      if (d < 5000 && ang < 25 * D2R && w.st.aim9 > 0 && w.msl9T <= 0 && !inFlight() && irLockOK(w, T, null, AI_IR_CONE_DEG)) {
        w.st.aim9--; w.msl9T = 8; launch(W, w, 'aim9', T); msg(W, w.code + ': FOX TWO', 2);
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

  // 전환 직후에는 현재 무장과 연료를 그대로 유지한 채 기지(30km)까지 비행! (단, 30km 비행에 필요한 최소 비상 연료만 보장)
  P.fuel = Math.max(P.fuel, Math.min(P.ac.fuelLb, 2800));

  const hv = V.len([P.f[0], 0, P.f[2]]) > 0.1 ? V.norm([P.f[0], 0, P.f[2]]) : [0, 0, -1];
  const navDir = hv[2] <= 0 ? hv : [0, 0, -1];
  W.m55NavPt = [P.pos[0] + navDir[0] * MISSION55.baseDist, Math.max(2500, P.pos[1]), P.pos[2] + navDir[2] * MISSION55.baseDist];

  W.pendingM55Story = true;
  call(W, 'EMERGENCY — FLY 30KM SOUTH TO BASE!', '#ff3a3a');
  msg(W, 'AWACS 긴급 경보: 기지 상공에 미확인 실험기(X-40) 포착! 남쪽 기지 상공(30km)까지 비행하면 공중 재급유 및 대공 무장 재보급 후 교전에 돌입합니다!', 9);
}

// 기지 상공(30km 지점) 도달 및 등장 컷신 완료 시: 대공 무장 세팅 강제 변경 + 연료 만재 재보급 + 보스 스폰!
function applyMission55ResupplyAndSpawn(W) {
  const P = W.player;
  const aaList = loadoutsOf(P.ac, 1);
  const aaL = aaList[0];
  P.st = loadoutStores(P.ac, aaL);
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
  P.regenT = -1;
  if (P.cmReady) P.cmReady.fill(0);
  if (P.dircmReady) P.dircmReady.fill(0);

  spawnX40Boss(W);
  if (typeof saveCheckpoint === 'function') saveCheckpoint(W, 'MOON 11 (X-40 나이트메어) 결전');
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
      const L = loadoutsOf(P.ac, W.mission)[P.loadoutIdx];
      P.st = loadoutStores(P.ac, L);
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