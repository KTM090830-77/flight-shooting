// =============================================================================
//  Flight Performance Envelope Table (Lazy-cached per aircraft on ac._env)
//  Derives instantaneous max G (nInst) and sustained max G (nSust) across
//  Altitude [0..20 km, 2 km step] x Mach [0.2..2.6, 0.1 step] directly from
//  standard aircraft specs (S, clA, aStall, clMax, fcsAoA, cd0, k, wetN/dryN,
//  emptyLb, fuelLb, swing, supercruise) using the same pure aero/thrust
//  functions as stepPlayer.
// =============================================================================

const ENV_GRID = {
  altMin: 0,
  altStep: 2000,
  altN: 11,      // 0, 2000, ..., 20000 m
  machMin: 0.2,
  machStep: 0.1,
  machN: 25,     // 0.2, 0.3, ..., 2.6
};

function _evalSweepAtMach(ac, M) {
  if (!ac || !ac.swing) return null;
  const sw = ac.swing;
  const mn = Number.isFinite(sw.min) ? sw.min : 20;
  const mx = Number.isFinite(sw.max) ? sw.max : 68;
  const mMin = Number.isFinite(sw.autoMachMin) ? sw.autoMachMin : 0.60;
  const mMax = Number.isFinite(sw.autoMachMax) ? sw.autoMachMax : 1.15;
  const u = clamp((M - mMin) / Math.max(0.05, mMax - mMin), 0, 1);
  return mn + (mx - mn) * u;
}

function _aeroAtSweep(ac, sweepDeg) {
  if (!ac || !ac.swing || sweepDeg == null) {
    return {
      cd0: ac.cd0,
      clA: ac.clA,
      aStall: ac.aStall,
      clMax: ac.clMax,
      maxAoA: ac.maxAoA,
      rollMul: 1,
    };
  }
  const s = ac.swing;
  const f = clamp((sweepDeg - s.min) / Math.max(1, s.max - s.min), 0, 1);
  return {
    cd0: ac.cd0 + ((s.cd0Max != null ? s.cd0Max : ac.cd0) - ac.cd0) * f,
    clA: ac.clA + ((s.clAMax != null ? s.clAMax : ac.clA) - ac.clA) * f,
    aStall: ac.aStall + ((s.aStallMax != null ? s.aStallMax : ac.aStall) - ac.aStall) * f,
    clMax: ac.clMax + ((s.clMaxMax != null ? s.clMaxMax : ac.clMax) - ac.clMax) * f,
    maxAoA: ac.maxAoA + ((s.maxAoAMax != null ? s.maxAoAMax : ac.maxAoA) - ac.maxAoA) * f,
    rollMul: 1 + ((s.rollMul || 1) - 1) * f,
  };
}

function buildAircraftEnvelope(ac) {
  if (!ac) return null;
  const { altMin, altStep, altN, machMin, machStep, machN } = ENV_GRID;
  const total = altN * machN;
  const nInstArr = new Float32Array(total);
  const nSustArr = new Float32Array(total);

  // 기준 중량: 공허중량 + 연료 50% (실행 시 W_ref / W_now로 현재 중량·무장 반영)
  const refMassKg = Math.max(1500, ((ac.emptyLb || 20000) + 0.5 * (ac.fuelLb || 8000)) * LB);
  const refWeightN = refMassKg * G0;
  const S = Math.max(5, ac.S || 30);
  const kBase = Math.max(0.015, ac.k || 0.08);
  const isSc = !!ac.supercruise;
  const isInternalClean = !!(typeof STORES !== 'undefined' && STORES.internalAc && STORES.internalAc.includes(ac.key));
  const efSpec = typeof getEnergyFightSpec === 'function' ? getEnergyFightSpec(ac) : { turnDragMul: 1 };
  const docPhys = typeof getNationDoctrine === 'function' ? getNationDoctrine(ac.key) : null;
  const docThrustMul = (docPhys && docPhys.accelMul) ? docPhys.accelMul : 1.0;

  // 마하 의존 항(25칸)을 고도 루프 밖에서 1회만 산출해 기체당 빌드 비용을 1ms 미만으로 유지
  const mClLim = new Float32Array(machN);
  const mCdBase = new Float32Array(machN);
  const mEffK = new Float32Array(machN);
  const mTurnDragMul = efSpec.turnDragMul || 1.0;
  const hasWingEval = typeof evalWingPlanformAero === 'function';
  for (let im = 0; im < machN; im++) {
    const M = machMin + im * machStep;
    const sweepDeg = _evalSweepAtMach(ac, M);
    const aero = _aeroAtSweep(ac, sweepDeg);
    const aoaLim = clamp(Math.min(ac.fcsAoA || aero.aStall, aero.aStall), 4 * D2R, 65 * D2R);
    const wingAero = hasWingEval
      ? evalWingPlanformAero(ac.key, M, aoaLim * R2D, sweepDeg, ac, ac.morph ? morphAutoTarget(ac, M, aoaLim * R2D) : undefined)
      : { liftMul: 1, inducedDragMul: 1, waveDragMul: 1, extraCd: 0 };
    const clLimRaw = clOf(aoaLim, false, aero, ac, null) * (wingAero.liftMul || 1.0);
    mClLim[im] = Number.isFinite(clLimRaw) ? Math.max(0.15, clLimRaw) : 1.0;
    const wcd = waveCD(M, isSc, ac) * (isInternalClean && !isSc ? 0.62 : 1.0) * (wingAero.waveDragMul || 1.0);
    mCdBase[im] = Math.max(0.005, aero.cd0 + wcd + (wingAero.extraCd || 0));
    mEffK[im] = Math.max(0.015, kBase * mTurnDragMul * (wingAero.inducedDragMul || 1.0));
  }

  const hasQWall = typeof qWallCdAt === 'function';
  const thrustOpts = { rho: 1.225, isSc, docThrustMul };

  for (let ia = 0; ia < altN; ia++) {
    const h = altMin + ia * altStep;
    const rho = dens(h);
    const aSpd = soundSpd(h);
    thrustOpts.rho = rho;

    for (let im = 0; im < machN; im++) {
      const M = machMin + im * machStep;
      const V = M * aSpd;
      const q = 0.5 * rho * V * V;
      const qS = Math.max(1, q * S);

      const nInst = clamp((qS * mClLim[im]) / refWeightN, 0.25, 60.0);

      // 최대 추력 (애프터버너 탑재기는 AB 최대, 비탑재기는 밀리터리 최대)
      const tPair = thrustAt(ac, 1.0, !ac.noAb, h, M, thrustOpts);
      const T = (!ac.noAb ? tPair.wetT : tPair.dryT);

      const qWallCd = hasQWall ? qWallCdAt(ac, q) : 0;
      const cdMin = mCdBase[im] + qWallCd;

      const excessCoeff = (T / qS) - cdMin;
      let nSust = 0;
      if (excessCoeff > 0) {
        const clSust = Math.sqrt(excessCoeff / mEffK[im]);
        nSust = clamp((qS * clSust) / refWeightN, 0, nInst);
      }

      const idx = ia * machN + im;
      nInstArr[idx] = Number.isFinite(nInst) ? nInst : 1.0;
      nSustArr[idx] = Number.isFinite(nSust) ? nSust : 0.0;
    }
  }

  return {
    altMin,
    altStep,
    altN,
    machMin,
    machStep,
    machN,
    refWeightN,
    nInst: nInstArr,
    nSust: nSustArr,
  };
}

function getAircraftEnvelope(ac) {
  if (!ac) return null;
  if (!ac._env) ac._env = buildAircraftEnvelope(ac);
  return ac._env;
}

function invalidateAircraftEnvelope(ac) {
  if (ac && ac._env) delete ac._env;
}

// 쌍선형 보간 조회 + 실행 시 현재 중량(weightN) 보정
function sampleEnvelope(ac, altM, mach, weightN) {
  const env = getAircraftEnvelope(ac);
  if (!env) return { nInst: 9.0, nSust: 5.0, nInstRef: 9.0, nSustRef: 5.0 };

  const fa = clamp((Math.max(0, altM || 0) - env.altMin) / env.altStep, 0, env.altN - 1);
  const fm = clamp(((mach || 0.2) - env.machMin) / env.machStep, 0, env.machN - 1);
  const a0 = Math.min(env.altN - 2, Math.floor(fa));
  const m0 = Math.min(env.machN - 2, Math.floor(fm));
  const ta = fa - a0;
  const tm = fm - m0;

  const i00 = a0 * env.machN + m0;
  const i01 = i00 + 1;
  const i10 = i00 + env.machN;
  const i11 = i10 + 1;

  const w00 = (1 - ta) * (1 - tm);
  const w01 = (1 - ta) * tm;
  const w10 = ta * (1 - tm);
  const w11 = ta * tm;

  const nInstRef = env.nInst[i00] * w00 + env.nInst[i01] * w01 + env.nInst[i10] * w10 + env.nInst[i11] * w11;
  const nSustRef = env.nSust[i00] * w00 + env.nSust[i01] * w01 + env.nSust[i10] * w10 + env.nSust[i11] * w11;

  const wtScale = (weightN && weightN > 1000) ? clamp(env.refWeightN / weightN, 0.35, 2.2) : 1.0;
  return {
    nInst: nInstRef * wtScale,
    nSust: nSustRef * wtScale,
    nInstRef,
    nSustRef,
  };
}
