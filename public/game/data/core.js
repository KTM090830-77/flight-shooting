// [data/core.js] 기본 무장 · 기체 원형 · 레이더/RWR · 대함/순항/전자전 제원

const LB = 0.45359237, LBF = 4.4482216;

const DIFFICULTIES = {
  easy: {
    key: 'easy', name: 'EASY', desc: '입문 난이도 / 적 특수 전술 비활성 · 회피·기만체·방공망 대폭 완화',
    rwrErr: 1.6, beamErr: 32, beamMinBias: 11, beamWobble: 14,
    cmErr: 0.52, precision: 0.40, reactDelay: 1.15, cmStock: 0.35,
    rangeMul: 0.65, irAbCut: false, fpoleCrank: false, aceBfm: false, apexAi: false, omegaAi: false,
    ewPowerMul: 0, ewHojDetectProb: 0,
    samLockMul: 1.45, samReloadMul: 1.50, shipSalvoMax: 1, aaDispMul: 1.45,
    maxInFlightMsl: 2, squadShotGap: 4.5, staggerSalvo: false, iadsEmcon: false
  },
  normal: {
    key: 'normal', name: 'NORMAL', desc: '표준 캠페인 / IR 피격 시 애프터버너 차단 회피 시작 · 완만한 방공망',
    rwrErr: 2.2, beamErr: 20, beamMinBias: 6.0, beamWobble: 9.0,
    cmErr: 0.36, precision: 0.62, reactDelay: 0.65, cmStock: 0.52,
    rangeMul: 0.92, irAbCut: true, fpoleCrank: false, aceBfm: false, apexAi: false, omegaAi: false,
    ewPowerMul: 0, ewHojDetectProb: 0,
    samLockMul: 1.16, samReloadMul: 1.20, shipSalvoMax: 2, aaDispMul: 1.16,
    maxInFlightMsl: 3, squadShotGap: 2.8, staggerSalvo: false, iadsEmcon: false
  },
  hard: {
    key: 'hard', name: 'HARD', desc: 'IR AB 차단 + F-Pole 크랭크 + 편대 시차 발사 + 무장 중량 페널티',
    rwrErr: 2.5, beamErr: 11, beamMinBias: 2.6, beamWobble: 5.0,
    cmErr: 0.21, precision: 0.95, reactDelay: 0.32, cmStock: 0.75,
    rangeMul: 1.00, irAbCut: true, fpoleCrank: true, aceBfm: false, apexAi: false, omegaAi: false,
    ewPowerMul: 0, ewHojDetectProb: 0,
    samLockMul: 1.00, samReloadMul: 1.00, shipSalvoMax: 2, aaDispMul: 1.00,
    maxInFlightMsl: 4, squadShotGap: 1.9, staggerSalvo: true, iadsEmcon: false
  },
  ace: {
    key: 'ace', name: 'ACE', desc: '기체 상성 BFM + F-Pole 크랭크 + 중강도 EW 재밍 + SAM EMCON',
    rwrErr: 2.5, beamErr: 4.5, beamMinBias: 1.0, beamWobble: 2.0,
    cmErr: 0.09, precision: 1.35, reactDelay: 0.15, cmStock: 0.88,
    rangeMul: 1.00, irAbCut: true, fpoleCrank: true, aceBfm: true, apexAi: false, omegaAi: false,
    ewPowerMul: 0.72, ewHojDetectProb: 0.25,
    samLockMul: 0.90, samReloadMul: 0.90, shipSalvoMax: 3, aaDispMul: 0.90,
    maxInFlightMsl: 6, squadShotGap: 1.2, staggerSalvo: true, iadsEmcon: true
  },
  apex: {
    key: 'apex', name: 'APEX', desc: '적응형 AI + 2기 유인 협공(Drag&Bag) + 전자전 엄호 + 약점 압박',
    rwrErr: 2.5, beamErr: 2.0, beamMinBias: 0.40, beamWobble: 0.9,
    cmErr: 0.05, precision: 1.75, reactDelay: 0.09, cmStock: 1.00,
    rangeMul: 1.00, irAbCut: true, fpoleCrank: true, aceBfm: true, apexAi: true, omegaAi: false, cmNoSkip: false,
    ewPowerMul: 1.00, ewHojDetectProb: 0.45,
    samLockMul: 0.84, samReloadMul: 0.84, shipSalvoMax: 3, aaDispMul: 0.84,
    maxInFlightMsl: 7, squadShotGap: 0.85, staggerSalvo: true, iadsEmcon: true
  },
  omega: {
    key: 'omega', name: 'OMEGA', desc: 'OMEGA AWACS 지휘 · Grinder 교대 압박 · 하드코어 피해/방공망',
    rwrErr: 2.5, beamErr: 1.1, beamMinBias: 0.18, beamWobble: 0.5,
    cmErr: 0.03, precision: 1.95, reactDelay: 0.04, cmStock: 1.00,
    rangeMul: 1.00, irAbCut: true, fpoleCrank: true, aceBfm: true, apexAi: true, omegaAi: true, cmNoSkip: true,
    ewPowerMul: 1.18, ewHojDetectProb: 0.65,
    samLockMul: 0.80, samReloadMul: 0.80, shipSalvoMax: 3, aaDispMul: 0.80,
    maxInFlightMsl: 8, squadShotGap: 0.65, staggerSalvo: true, iadsEmcon: true
  }
};

const DIFF_ORDER = ['easy', 'normal', 'hard', 'ace', 'apex', 'omega'];

const SIG_DIFF_SCALE = {
  easy:   { cdMul: 1.70, chanceMul: 0.60, powerMul: 0.74 },
  normal: { cdMul: 1.28, chanceMul: 0.80, powerMul: 0.86 },
  hard:   { cdMul: 1.02, chanceMul: 1.00, powerMul: 0.98 },
  ace:    { cdMul: 0.84, chanceMul: 1.22, powerMul: 1.10 },
  apex:   { cdMul: 0.68, chanceMul: 1.45, powerMul: 1.15 },
  omega:  { cdMul: 0.65, chanceMul: 1.48, powerMul: 1.15 },
};

const DIFF = Object.assign({}, DIFFICULTIES.normal);

function isHardcoreApexDiff() {
  // ACE -> APEX 급격한 절벽 완화: 하드코어 피해/아군 너프/재보급 페널티는 최종 OMEGA 전용으로 분리
  return !!(DIFF && (DIFF.key === 'omega' || DIFF.omegaAi));
}

function setDifficulty(key) {
  const d = DIFFICULTIES[key] || DIFFICULTIES.normal;
  Object.assign(DIFF, d);
  DIFF.irAbCut = !!d.irAbCut;
  DIFF.fpoleCrank = !!d.fpoleCrank;
  DIFF.apexAi = !!d.apexAi;
  DIFF.omegaAi = !!d.omegaAi;
  DIFF.cmNoSkip = !!d.cmNoSkip;
  DIFF.ewPowerMul = d.ewPowerMul || 0;
  DIFF.ewHojDetectProb = d.ewHojDetectProb || 0;
  BEAM.minBias = d.beamMinBias;
  BEAM.wobble = d.beamWobble;
  return DIFF;
}

const BFM_PROFILE = {
  // 플레이어 및 공통 기체
  f16:   { rateScore: 9.5, radiusScore: 6.0, energyScore: 8.0, cornerSpd: 225, style: 'TWO_CIRCLE' },
  f16v:  { rateScore: 9.8, radiusScore: 6.2, energyScore: 8.2, cornerSpd: 225, style: 'TWO_CIRCLE' },
  f18:   { rateScore: 6.2, radiusScore: 9.5, energyScore: 6.5, cornerSpd: 175, style: 'ONE_CIRCLE' },
  f18c:  { rateScore: 6.8, radiusScore: 9.6, energyScore: 6.8, cornerSpd: 170, style: 'ONE_CIRCLE' },
  ea18g: { rateScore: 5.8, radiusScore: 8.8, energyScore: 6.2, cornerSpd: 180, style: 'ONE_CIRCLE' },
  f15:   { rateScore: 7.4, radiusScore: 5.8, energyScore: 9.4, cornerSpd: 245, style: 'VERTICAL' },
  f15ex: { rateScore: 7.2, radiusScore: 5.6, energyScore: 9.2, cornerSpd: 245, style: 'VERTICAL' },
  su24:  { rateScore: 5.0, radiusScore: 4.5, energyScore: 7.5, cornerSpd: 250, style: 'VERTICAL' },
  su34:  { rateScore: 6.5, radiusScore: 6.0, energyScore: 7.8, cornerSpd: 235, style: 'TWO_CIRCLE' },
  tu22:   { rateScore: 3.0, radiusScore: 2.5, energyScore: 8.5, cornerSpd: 290, style: 'VERTICAL' },
  tu160m2:{ rateScore: 2.4, radiusScore: 2.0, energyScore: 9.2, cornerSpd: 310, style: 'VERTICAL' },
  mig31:  { rateScore: 4.2, radiusScore: 3.8, energyScore: 9.8, cornerSpd: 280, style: 'VERTICAL' },
  mig31k: { rateScore: 3.5, radiusScore: 3.0, energyScore: 9.5, cornerSpd: 285, style: 'VERTICAL' },
  su35:  { rateScore: 8.6, radiusScore: 9.8, energyScore: 9.0, cornerSpd: 185, style: 'ONE_CIRCLE' },
  f22:   { rateScore: 9.4, radiusScore: 9.6, energyScore: 10.0, cornerSpd: 200, style: 'VERTICAL' },
  su57:  { rateScore: 9.2, radiusScore: 9.4, energyScore: 9.5, cornerSpd: 195, style: 'ONE_CIRCLE' },
  rafale:{ rateScore: 9.4, radiusScore: 9.3, energyScore: 8.4, cornerSpd: 205, style: 'ONE_CIRCLE' },
  rafale_f5:{ rateScore: 9.6, radiusScore: 9.5, energyScore: 8.8, cornerSpd: 210, style: 'ONE_CIRCLE' },
  f35c:  { rateScore: 8.2, radiusScore: 9.0, energyScore: 8.5, cornerSpd: 195, style: 'ONE_CIRCLE' },
  f35b:  { rateScore: 8.5, radiusScore: 9.4, energyScore: 8.2, cornerSpd: 185, style: 'ONE_CIRCLE' },
  f35c_nuke: { rateScore: 8.2, radiusScore: 9.0, energyScore: 8.5, cornerSpd: 195, style: 'ONE_CIRCLE' },
  a10:   { rateScore: 7.0, radiusScore: 8.6, energyScore: 4.5, cornerSpd: 145, style: 'ONE_CIRCLE' },
  ac130: { rateScore: 3.2, radiusScore: 5.5, energyScore: 2.5, cornerSpd: 112, style: 'ONE_CIRCLE' },
  x40:   { rateScore: 10.0, radiusScore: 10.0, energyScore: 10.0, cornerSpd: 215, style: 'ONE_CIRCLE' },
  'X40': { rateScore: 10.0, radiusScore: 10.0, energyScore: 10.0, cornerSpd: 215, style: 'ONE_CIRCLE' },
  cfa44: { rateScore: 9.6, radiusScore: 9.8, energyScore: 9.6, cornerSpd: 205, style: 'ONE_CIRCLE' },
  pwmk1: { rateScore: 10.0, radiusScore: 10.0, energyScore: 10.0, cornerSpd: 215, style: 'ONE_CIRCLE' },
  adfx02:{ rateScore: 9.8, radiusScore: 9.6, energyScore: 9.9, cornerSpd: 220, style: 'VERTICAL' },
  su27:  { rateScore: 8.4, radiusScore: 9.2, energyScore: 8.8, cornerSpd: 195, style: 'ONE_CIRCLE' },
  su33:  { rateScore: 8.0, radiusScore: 9.4, energyScore: 8.3, cornerSpd: 185, style: 'ONE_CIRCLE' },
  su47:  { rateScore: 9.0, radiusScore: 9.9, energyScore: 8.6, cornerSpd: 180, style: 'ONE_CIRCLE' },
  f47:   { rateScore: 9.8, radiusScore: 9.5, energyScore: 10.0, cornerSpd: 215, style: 'VERTICAL' },
  faxx:  { rateScore: 9.6, radiusScore: 9.7, energyScore: 9.6, cornerSpd: 200, style: 'ONE_CIRCLE' },
  j50:   { rateScore: 9.6, radiusScore: 9.8, energyScore: 9.7, cornerSpd: 205, style: 'ONE_CIRCLE' },
  j36:   { rateScore: 8.8, radiusScore: 8.6, energyScore: 9.8, cornerSpd: 235, style: 'VERTICAL' },
  pakdp: { rateScore: 6.4, radiusScore: 5.8, energyScore: 10.0, cornerSpd: 275, style: 'VERTICAL' },
  pakda: { rateScore: 5.8, radiusScore: 6.4, energyScore: 7.4, cornerSpd: 180, style: 'TWO_CIRCLE' },
  gcap:  { rateScore: 9.7, radiusScore: 9.4, energyScore: 9.9, cornerSpd: 215, style: 'TWO_CIRCLE' },
  fcas:  { rateScore: 9.6, radiusScore: 9.6, energyScore: 9.7, cornerSpd: 205, style: 'TWO_CIRCLE' },
  kfxx:  { rateScore: 9.6, radiusScore: 9.7, energyScore: 9.7, cornerSpd: 205, style: 'ONE_CIRCLE' },
  // 신규 17기체 (일본 9 + 중국 3 + 유럽 5)
  f4ej_kai:    { rateScore: 6.6, radiusScore: 6.0, energyScore: 8.8, cornerSpd: 245, style: 'VERTICAL' },
  f1_jp:       { rateScore: 6.4, radiusScore: 6.8, energyScore: 6.8, cornerSpd: 205, style: 'TWO_CIRCLE' },
  f15j:        { rateScore: 8.6, radiusScore: 7.4, energyScore: 9.5, cornerSpd: 235, style: 'VERTICAL' },
  f2a:         { rateScore: 9.2, radiusScore: 8.8, energyScore: 8.8, cornerSpd: 205, style: 'TWO_CIRCLE' },
  x2_jp:       { rateScore: 9.1, radiusScore: 9.7, energyScore: 8.5, cornerSpd: 185, style: 'ONE_CIRCLE' },
  f15jsi:      { rateScore: 8.4, radiusScore: 7.4, energyScore: 9.6, cornerSpd: 238, style: 'VERTICAL' },
  f35a_jp:     { rateScore: 8.5, radiusScore: 9.0, energyScore: 8.8, cornerSpd: 205, style: 'ONE_CIRCLE' },
  f35b_jp:     { rateScore: 8.4, radiusScore: 9.2, energyScore: 8.5, cornerSpd: 195, style: 'ONE_CIRCLE' },
  f3_jp:       { rateScore: 9.7, radiusScore: 9.8, energyScore: 9.9, cornerSpd: 215, style: 'ONE_CIRCLE' },
  j16d:        { rateScore: 7.8, radiusScore: 8.5, energyScore: 8.6, cornerSpd: 202, style: 'ONE_CIRCLE' },
  h6k:         { rateScore: 3.4, radiusScore: 4.2, energyScore: 5.2, cornerSpd: 165, style: 'TWO_CIRCLE' },
  h20:         { rateScore: 5.4, radiusScore: 6.0, energyScore: 7.2, cornerSpd: 180, style: 'TWO_CIRCLE' },
  tornado_ecr: { rateScore: 6.4, radiusScore: 6.0, energyScore: 7.9, cornerSpd: 228, style: 'VERTICAL' },
  j35j:        { rateScore: 7.6, radiusScore: 8.6, energyScore: 8.0, cornerSpd: 225, style: 'ONE_CIRCLE' },
  ja37:        { rateScore: 8.0, radiusScore: 8.5, energyScore: 8.5, cornerSpd: 220, style: 'ONE_CIRCLE' },
  gripen_c:    { rateScore: 9.0, radiusScore: 9.0, energyScore: 8.7, cornerSpd: 205, style: 'TWO_CIRCLE' },
  gripen_e:    { rateScore: 9.3, radiusScore: 9.2, energyScore: 9.2, cornerSpd: 210, style: 'TWO_CIRCLE' },
  harrier_gr3: { rateScore: 7.2, radiusScore: 9.6, energyScore: 5.8, cornerSpd: 155, style: 'ONE_CIRCLE' },
  harrier_na:  { rateScore: 7.6, radiusScore: 9.7, energyScore: 6.4, cornerSpd: 162, style: 'ONE_CIRCLE' },
  harrier2p:   { rateScore: 7.8, radiusScore: 9.7, energyScore: 6.6, cornerSpd: 165, style: 'ONE_CIRCLE' },
  // 신규 18기체 (역할군·함재/비함재 다양화)
  a7d:            { rateScore: 6.0, radiusScore: 7.2, energyScore: 5.5, cornerSpd: 175, style: 'TWO_CIRCLE' },
  f15e:           { rateScore: 7.6, radiusScore: 6.6, energyScore: 9.2, cornerSpd: 235, style: 'VERTICAL' },
  f8e:            { rateScore: 8.2, radiusScore: 7.4, energyScore: 7.8, cornerSpd: 215, style: 'TWO_CIRCLE' },
  f14d:           { rateScore: 7.8, radiusScore: 8.4, energyScore: 8.8, cornerSpd: 210, style: 'ONE_CIRCLE' },
  a4m:            { rateScore: 7.4, radiusScore: 8.6, energyScore: 6.2, cornerSpd: 170, style: 'ONE_CIRCLE' },
  a6e:            { rateScore: 5.2, radiusScore: 6.5, energyScore: 5.0, cornerSpd: 165, style: 'TWO_CIRCLE' },
  su17m4:         { rateScore: 6.4, radiusScore: 6.0, energyScore: 7.4, cornerSpd: 225, style: 'VERTICAL' },
  yak38m:         { rateScore: 5.8, radiusScore: 7.8, energyScore: 5.4, cornerSpd: 160, style: 'ONE_CIRCLE' },
  mig29kr:        { rateScore: 8.6, radiusScore: 8.8, energyScore: 8.5, cornerSpd: 195, style: 'ONE_CIRCLE' },
  jaguar:         { rateScore: 6.4, radiusScore: 6.8, energyScore: 6.2, cornerSpd: 190, style: 'TWO_CIRCLE' },
  tornado_ids:    { rateScore: 6.2, radiusScore: 5.8, energyScore: 7.6, cornerSpd: 225, style: 'VERTICAL' },
  tornado_gr4:    { rateScore: 6.5, radiusScore: 6.1, energyScore: 7.8, cornerSpd: 225, style: 'VERTICAL' },
  super_etendard: { rateScore: 6.6, radiusScore: 7.4, energyScore: 6.1, cornerSpd: 185, style: 'TWO_CIRCLE' },
  q5e:            { rateScore: 6.6, radiusScore: 6.8, energyScore: 6.8, cornerSpd: 205, style: 'VERTICAL' },
  jh7a:           { rateScore: 6.4, radiusScore: 6.2, energyScore: 7.5, cornerSpd: 220, style: 'VERTICAL' },
  jh7a2:          { rateScore: 6.8, radiusScore: 6.5, energyScore: 7.7, cornerSpd: 220, style: 'VERTICAL' },
  j15:            { rateScore: 8.1, radiusScore: 9.2, energyScore: 8.4, cornerSpd: 190, style: 'ONE_CIRCLE' },
  j15t:           { rateScore: 8.5, radiusScore: 9.4, energyScore: 8.8, cornerSpd: 195, style: 'ONE_CIRCLE' },
  // 적 호위기/에이스 코드 매핑용
  '16':  { rateScore: 9.5, radiusScore: 6.0, energyScore: 8.0, cornerSpd: 225, style: 'TWO_CIRCLE' },
  '18':  { rateScore: 6.2, radiusScore: 9.5, energyScore: 6.5, cornerSpd: 175, style: 'ONE_CIRCLE' },
  '15':  { rateScore: 7.4, radiusScore: 5.8, energyScore: 9.4, cornerSpd: 245, style: 'VERTICAL' },
  '27':  { rateScore: 8.4, radiusScore: 9.2, energyScore: 8.8, cornerSpd: 195, style: 'ONE_CIRCLE' },
  '33':  { rateScore: 8.0, radiusScore: 9.4, energyScore: 8.3, cornerSpd: 185, style: 'ONE_CIRCLE' },
  '34':  { rateScore: 6.5, radiusScore: 6.0, energyScore: 7.8, cornerSpd: 235, style: 'TWO_CIRCLE' },
  '31':  { rateScore: 4.2, radiusScore: 3.8, energyScore: 9.8, cornerSpd: 280, style: 'VERTICAL' },
  '35':  { rateScore: 8.6, radiusScore: 9.8, energyScore: 9.0, cornerSpd: 185, style: 'ONE_CIRCLE' },
  '22':  { rateScore: 9.4, radiusScore: 9.6, energyScore: 10.0, cornerSpd: 200, style: 'VERTICAL' },
  '57':  { rateScore: 9.2, radiusScore: 9.4, energyScore: 9.5, cornerSpd: 195, style: 'ONE_CIRCLE' },
  // 공격·수송 헬리콥터 (전용 로터 물리 · 저속 호버링/스트레이핑 특화)
  ah64e:    { rateScore: 6.2, radiusScore: 10.0, energyScore: 2.8, cornerSpd: 58, style: 'ONE_CIRCLE' },
  uh60m:    { rateScore: 5.0, radiusScore: 9.5,  energyScore: 2.2, cornerSpd: 55, style: 'ONE_CIRCLE' },
  ch53k:    { rateScore: 3.6, radiusScore: 7.5,  energyScore: 1.8, cornerSpd: 58, style: 'ONE_CIRCLE' },
  ka52:     { rateScore: 6.8, radiusScore: 10.0, energyScore: 3.1, cornerSpd: 62, style: 'ONE_CIRCLE' },
  mi8amtsh: { rateScore: 4.5, radiusScore: 9.0,  energyScore: 2.0, cornerSpd: 50, style: 'ONE_CIRCLE' },
  z10me:    { rateScore: 6.4, radiusScore: 10.0, energyScore: 2.9, cornerSpd: 60, style: 'ONE_CIRCLE' },
  z20:      { rateScore: 5.1, radiusScore: 9.5,  energyScore: 2.3, cornerSpd: 55, style: 'ONE_CIRCLE' },
};

function getAirframeCombatProfile(acOrKey) {
  const isObj = acOrKey && typeof acOrKey === 'object';
  const rawKey = String(isObj ? (acOrKey.key || acOrKey.ace || acOrKey.code || 'f16') : (acOrKey || 'f16'));
  const k = rawKey.toLowerCase();
  const acObj = isObj ? acOrKey : (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k] ? AIRCRAFT[k] : null);
  const bfm = BFM_PROFILE[k] || BFM_PROFILE[rawKey] || BFM_PROFILE['16'];

  const isHeli = !!(acObj && acObj.isHeli) || ['ah64e', 'uh60m', 'ka52', 'mi8amtsh', 'z10me', 'z20', 'ch53k'].includes(k);
  const isGunship = k === 'ac130' || !!(acObj && acObj.isAc130);
  const isSubsonicAttacker = !isHeli && (k === 'a10' || (acObj && acObj.noAb && !isGunship));
  const isHeavyBomber = k === 'tu22' || k === 'su24' || k === 'su34' || k === '34';
  const isInterceptor = k === 'mig31' || k === 'mig31k' || k === '31';
  const isExperimental = ['x40', 'cfa44', 'pwmk1', 'adfx02', 'x02s', 'xfa27', 'xfa27rail', 'adf01', 'adf01helios', 'adf11f', 'nightmare', 'fa36', 'ea36'].includes(k);
  const isGen5 = ['f22', 'su57', 'f35a', 'f35a_rok', 'f35a_eur', 'f35a_jp', 'f35b', 'f35b_eur', 'f35b_jp', 'f35c', 'f35c_nuke', 'j20', 'j35', 'su75', 'kf21_b3', '22', '22s', '57', '57s', '35', '35c', '75', 'k21b3'].includes(k) || !!(acObj && acObj.stealthLock);
  const isGen45 = ['su35', 'su30sm2', 'rafale', 'rafale_f5', 'rafale_m', 'ef2000', 'f15ex', 'f15k_upg', 'f15jsi', 'f16v', 'kf16u', 'kf21', 'kf21_b2', 'gripen_e', 'j16', 'j15t', '16v', '15x', 'ef', 'rf', 'k21', 'f2a', 'grpe', 'j16', '47'].includes(k);

  let airframeClass = 'GEN4_FIGHTER';
  let classLabelKo = '4세대 전술 전투기';
  let powerRating = 72;
  let maxKt = 1150;
  let optimalBandKt = [330, 460];
  let stallWarnMs = 102;
  let doctrineKo = '코너 속도 유지와 에너지 관리·BVR/WVR 균형 교전';

  if (isHeli) {
    const isTrans = !!(acObj && acObj.isTransportHeli) || ['uh60m', 'mi8amtsh', 'z20', 'ch53k'].includes(k);
    airframeClass = isTrans ? 'TRANSPORT_HELI' : 'ATTACK_HELI';
    classLabelKo = isTrans ? '전술 수송·공병 헬기' : '중무장 공격 헬기';
    powerRating = isTrans ? 28 : 44;
    maxKt = isTrans ? 155 : 168;
    optimalBandKt = [0, 120];
    stallWarnMs = 0;
    doctrineKo = isTrans
      ? '초저공 은폐 침투, 아군 활주로 공병 복구 가속(×2.5), FARP 야전 보급 및 이동식 EW 비콘 전개'
      : '능선 은엄폐·호버링 팝업 사격, 저속 도플러 클러터 은폐, 방공망 정밀 제압 및 아군 스텔스 버디 레이징';
  } else if (isGunship) {
    airframeClass = 'GUNSHIP';
    classLabelKo = '저속 중무장 화력지원 건십';
    powerRating = 34;
    maxKt = 320;
    optimalBandKt = [125, 210];
    stallWarnMs = 56; // ~109kt
    doctrineKo = '저속 선회 궤도 유지, DIRCM/MAWS/대량 CM 기반 방어 및 포격 화력 집중';
  } else if (isSubsonicAttacker) {
    airframeClass = 'SUBSONIC_ATTACKER';
    classLabelKo = '아음속 중장갑 근접공격기';
    powerRating = 42;
    maxKt = 385;
    optimalBandKt = [145, 245];
    stallWarnMs = 64; // ~124kt (A-10C 정상 전투 저속 원서클 150~220kt를 실속으로 오탐하지 않음)
    doctrineKo = '아음속 저속 원서클 선회 반경 우위, 중장갑 내구도 및 대구경 GAU-8 근접 기총전 유도';
  } else if (isHeavyBomber) {
    airframeClass = 'STRIKE_BOMBER';
    classLabelKo = '고속 전술/전략 타격기';
    powerRating = k === 'tu22' ? 54 : 64;
    maxKt = k === 'tu22' ? 1280 : 1050;
    optimalBandKt = k === 'tu22' ? [420, 580] : [350, 490];
    stallWarnMs = k === 'tu22' ? 116 : 104;
    doctrineKo = '고속 이탈·원거리 스탠드오프 타격 중심, 저속 근접 선회전 회피';
  } else if (isInterceptor) {
    airframeClass = 'INTERCEPTOR';
    classLabelKo = '초고속 장거리 요격기';
    powerRating = 74;
    maxKt = 1620;
    optimalBandKt = [440, 620];
    stallWarnMs = 118;
    doctrineKo = '고고도 초고속 BVR 장거리 사격 및 일격이탈(Boom & Zoom), 저속 도그파이트 회피';
  } else if (isExperimental) {
    airframeClass = 'EXPERIMENTAL';
    classLabelKo = '차세대 특수/실험기';
    powerRating = 97;
    maxKt = 1520;
    optimalBandKt = [310, 500];
    stallWarnMs = 82;
    doctrineKo = '초기동·특수무장 기반 전 영역 압도적 에너지 및 사각 장악';
  } else if (isGen5) {
    airframeClass = 'GEN5_STEALTH';
    classLabelKo = '5세대 스텔스 제공기';
    powerRating = (k === 'f22' || k === 'su57' || k === '22' || k === '22s' || k === '57' || k === '57s') ? 92 : 86;
    maxKt = 1350;
    optimalBandKt = [300, 470];
    stallWarnMs = 88;
    doctrineKo = '스텔스 선제 BVR 타격, 고에너지 수직 기동 및 TVC/고받음각 근접 제압';
  } else if (isGen45) {
    airframeClass = 'GEN45_SUPERMANEUVER';
    classLabelKo = '4.5세대 최상위 제공기';
    powerRating = (k === 'su35' || k === 'su30sm2') ? 87 : 83;
    maxKt = 1320;
    optimalBandKt = (k === 'su35' || k === 'su30sm2' || k === 'rafale' || k === 'rafale_f5') ? [285, 430] : [330, 475];
    stallWarnMs = (k === 'su35' || k === 'su30sm2' || k === 'rafale' || k === 'rafale_f5') ? 84 : 96;
    doctrineKo = '고추중비 에너지전·BVR 압박과 필요 시 TVC/원서클 고받음각 마무리';
  } else {
    // 4세대 전투기 세부 조정
    if (k === 'f18' || k === 'f18c' || k === 'ea18g' || k === '18') {
      powerRating = k === 'f18c' ? 72 : 73;
      optimalBandKt = [270, 400];
      stallWarnMs = 84;
      doctrineKo = '저속 고받음각 원서클 기동 우위 및 안정적 기수 지향';
    } else if (k === 'f15' || k === '15') {
      powerRating = 78;
      optimalBandKt = [370, 510];
      stallWarnMs = 104;
      doctrineKo = '고추중비 수직 에너지전 및 장거리 BVR 주도권 확보';
    } else if (k === 'su27' || k === 'su33' || k === '27' || k === '33') {
      powerRating = 79;
      optimalBandKt = [295, 435];
      stallWarnMs = 86;
      doctrineKo = '고받음각 원서클·에너지 균형 및 R-73/R-77 복합 압박';
    } else {
      powerRating = 74;
      optimalBandKt = [345, 465];
      stallWarnMs = 98;
      doctrineKo = '코너 속도(350~450kt) 유지 기반 고속 투서클 선회율 우위';
    }
  }

  const cornerKt = Math.round((bfm.cornerSpd || 200) * 1.94384);
  const stallWarnKt = Math.round(stallWarnMs * 1.94384);
  const aStallRad = (acObj && acObj.aStall) ? acObj.aStall : (24 * D2R);
  const hp = (acObj && acObj.hp) ? acObj.hp : 150;
  const noRadar = !!(acObj && acObj.noRadar) || isSubsonicAttacker || isGunship;
  const hasTvc = !!(acObj && acObj.tvc) || ['su35', '35', 'f22', '22', 'su57', '57', 'x40', 'pwmk1', 'cfa44'].includes(k);
  const hasStealth = isGen5 || !!(acObj && acObj.stealthLock);
  const hasEcm = !!(acObj && (acObj.alq131 || acObj.jamPod || acObj.dircm));
  const hasHeavyArmor = isSubsonicAttacker || isGunship || hp >= 240;

  return {
    key: k,
    name: (acObj && acObj.name) || rawKey.toUpperCase(),
    airframeClass,
    classLabelKo,
    powerRating,
    bfmStyle: bfm.style || 'TWO_CIRCLE',
    rateScore: bfm.rateScore || 7.5,
    radiusScore: bfm.radiusScore || 7.0,
    energyScore: bfm.energyScore || 7.5,
    cornerSpdMs: bfm.cornerSpd || 200,
    cornerKt,
    optimalBandKt,
    stallWarnMs,
    stallWarnKt,
    maxKt,
    aStallRad,
    hp,
    noRadar,
    hasBvr: !noRadar,
    hasTvc,
    hasStealth,
    hasEcm,
    hasHeavyArmor,
    doctrineKo,
  };
}

function evaluateAirframeMatchup(playerAc, enemyList, diffKey) {
  const p = getAirframeCombatProfile(playerAc);
  const list = Array.isArray(enemyList) ? enemyList : [];
  if (!list.length) {
    return {
      tier: 'EVEN',
      labelKo: '단독/일반 교전',
      powerDelta: 0,
      avgEnemyPower: p.powerRating,
      enemyCount: 0,
      playerStrengthsKo: p.doctrineKo,
      playerWeaknessesKo: '',
      enemySummary: '교전 적기 기록 없음',
    };
  }

  let sumPower = 0;
  let maxPower = 0;
  let sumEnergy = 0;
  let sumRadius = 0;
  let hasBvrEnemy = false;
  let aceCount = 0;
  const counts = {};

  for (const en of list) {
    const ep = getAirframeCombatProfile(en.ace || en.code || en.key || '16');
    const aceBonus = en.isAce || en.ace ? 7 : 0;
    const effPower = Math.min(100, ep.powerRating + aceBonus);
    sumPower += effPower;
    if (effPower > maxPower) maxPower = effPower;
    sumEnergy += ep.energyScore;
    sumRadius += ep.radiusScore;
    if (ep.hasBvr) hasBvrEnemy = true;
    if (en.isAce || en.ace) aceCount++;
    const lbl = en.label || (en.ace ? ep.name + ' [ACE]' : ep.name);
    counts[lbl] = (counts[lbl] || 0) + (en.count || 1);
  }

  const totalUnits = list.reduce((acc, en) => acc + (en.count || 1), 0);
  const avgEnemyPower = Math.round(sumPower / list.length);
  const avgEnemyEnergy = sumEnergy / list.length;
  const avgEnemyRadius = sumRadius / list.length;
  const diffPenalty = diffKey === 'omega' ? 10 : diffKey === 'apex' ? 6 : diffKey === 'ace' ? 3 : 0;
  const multiPenalty = Math.min(14, Math.max(0, totalUnits - 1) * 3.5);
  const effectiveEnemyThreat = Math.round(Math.max(avgEnemyPower, maxPower - 2) + diffPenalty + multiPenalty);
  const powerDelta = p.powerRating - effectiveEnemyThreat;

  let tier = 'EVEN';
  let labelKo = '호각 상성';
  if (powerDelta <= -32) {
    tier = 'EXTREME_UNDERDOG';
    labelKo = '극심한 언더독 (대이변 상성)';
  } else if (powerDelta <= -16) {
    tier = 'UNDERDOG';
    labelKo = '열세 상성 (언더독)';
  } else if (powerDelta <= -6) {
    tier = 'SLIGHT_UNDERDOG';
    labelKo = '소폭 열세 상성';
  } else if (powerDelta >= 14) {
    tier = 'ADVANTAGED';
    labelKo = '기체 우위 상성';
  }

  const strengths = [];
  const weaknesses = [];
  if (p.hasHeavyArmor) strengths.push('중장갑 내구도 및 근접 화력');
  if (p.radiusScore >= avgEnemyRadius - 0.5 && (p.airframeClass === 'SUBSONIC_ATTACKER' || p.bfmStyle === 'ONE_CIRCLE')) {
    strengths.push(`저속 원서클 선회 반경(${p.optimalBandKt[0]}~${p.optimalBandKt[1]}kt)`);
  }
  if (p.energyScore > avgEnemyEnergy + 0.8) strengths.push('고속 수직 에너지·추중비 우위');
  if (p.hasStealth) strengths.push('스텔스 선제 BVR 탐지 우위');
  if (p.hasEcm) strengths.push('전자전/재밍 생존성');
  if (!strengths.length) strengths.push(p.doctrineKo);

  if (p.noRadar && hasBvrEnemy) weaknesses.push('레이더·BVR 원거리 교전 능력 부재');
  if (p.energyScore < avgEnemyEnergy - 1.5) weaknesses.push('최고 속도·추중비·상승 에너지 절대 열세');
  if (p.radiusScore < avgEnemyRadius - 1.5) weaknesses.push('초근접 저속 선회 반경 열세');
  if (totalUnits >= 3) weaknesses.push(`다수 편대(${totalUnits}기) 동시 협공 부담`);
  if (aceCount > 0 && diffKey === 'omega') weaknesses.push('OMEGA 에이스급 전술 압박');

  const enemySummary = Object.entries(counts)
    .slice(0, 5)
    .map(([kName, cnt]) => (cnt > 1 ? `${kName} ×${cnt}` : kName))
    .join(', ');

  return {
    tier,
    labelKo,
    powerDelta,
    avgEnemyPower,
    enemyCount: totalUnits,
    playerStrengthsKo: strengths.join(' · '),
    playerWeaknessesKo: weaknesses.join(' · ') || '뚜렷한 구조적 열세 없음',
    enemySummary,
  };
}

const NOTCH = { probMul: 0.4, holdT: 3.5 };

const CM = { taus: [5, 3.5, 2], fireProb: 0.85, pairs: 2, minGap: 2.0 };

const CM_BUNDLE = { slots: 2, playerSlots: 5, reload: 10 };

const BEAM = { minBias: 3, wobble: 6, periodMin: 3, periodMax: 6 };

const CHAFF = { enemy: 0.7, player: 1.0 };

const RSS_PROFILE = {
  f16:   { div: 2.2, pitchBoost: 1.45, damp: 3.5 }, // 세계 최초 정적 불안정 FBW 전투기
  f16v:  { div: 2.3, pitchBoost: 1.45, damp: 3.5 },
  f18:   { div: 1.5, pitchBoost: 1.35, damp: 4.5 }, // 고받음각 특화
  f18c:  { div: 1.45, pitchBoost: 1.38, damp: 4.5 }, // 레거시 호넷 고받음각 특화
  ea18g: { div: 1.4, pitchBoost: 1.30, damp: 4.5 },
  su34:  { div: 1.1, pitchBoost: 1.25, damp: 5.0 }, // 카나드 장착 불안정 설계
  su27:  { div: 2.2, pitchBoost: 1.48, damp: 3.2 }, // 플랭커 기본형 정적 불안정 FBW (코브라 기동 특화)
  su33:  { div: 2.3, pitchBoost: 1.52, damp: 3.3 }, // 카나드 장착 함상형 플랭커-D (저속 고받음각 기수 지향 특화)
  su35:  { div: 2.8, pitchBoost: 1.65, damp: 2.8 }, // 극한의 불안정성 + 추력편향(코브라/쿨비트 특화)
  f22:   { div: 2.4, pitchBoost: 1.50, damp: 3.2 },
  su57:  { div: 2.6, pitchBoost: 1.60, damp: 3.0 },
  rafale:{ div: 2.3, pitchBoost: 1.48, damp: 3.3 },
  rafale_f5:{ div: 2.35, pitchBoost: 1.50, damp: 3.3 }, // 클로즈드 커플드 카나드 + 델타익 정적 불안정 FBW
  f35c:  { div: 2.0, pitchBoost: 1.42, damp: 3.5 },
  f35b:  { div: 2.05, pitchBoost: 1.45, damp: 3.4 },
  f35c_nuke: { div: 2.0, pitchBoost: 1.42, damp: 3.5 },
  f35a_eur:  { div: 2.0, pitchBoost: 1.42, damp: 3.5 },
  kf16u: { div: 2.25, pitchBoost: 1.45, damp: 3.5 }, // 디지털 FBW 정적 불안정 바이퍼
  fa50:  { div: 1.45, pitchBoost: 1.32, damp: 4.3 }, // 디지털 FBW 경공격/다목적기
  m2000: { div: 2.25, pitchBoost: 1.46, damp: 3.4 }, // 디지털 FBW 정적 불안정 델타익
  su75:  { div: 2.45, pitchBoost: 1.54, damp: 3.1 }, // 5세대 단발 스텔스 불안정 FBW
  j10a:  { div: 2.35, pitchBoost: 1.50, damp: 3.3 }, // 카나드 델타 정적 불안정 FBW
  j10c:  { div: 2.35, pitchBoost: 1.50, damp: 3.3 }, // 카나드 델타 정적 불안정 FBW
  j16:   { div: 2.10, pitchBoost: 1.44, damp: 3.4 }, // 복좌 플랭커 디지털 FBW
  su47:  { div: 2.75, pitchBoost: 1.64, damp: 2.85 }, // 전진익 4.5세대 정적 불안정 디지털 FBW
  f47:   { div: 2.55, pitchBoost: 1.56, damp: 3.0 }, // 6세대 무미익 디지털 FBW + TVC
  faxx:  { div: 2.50, pitchBoost: 1.55, damp: 3.05 }, // 6세대 함재 무미익 디지털 FBW + TVC
  j50:   { div: 2.65, pitchBoost: 1.60, damp: 2.9 }, // 6세대 무미익 람다익 2D-TVC FBW
  j36:   { div: 2.25, pitchBoost: 1.46, damp: 3.35 }, // 6세대 3발 대형 무미익 다이아몬드 BWB 디지털 FBW
  pakdp: { div: 1.95, pitchBoost: 1.38, damp: 3.8 }, // 6세대 초고속 스텔스 요격기 디지털 FBW
  pakda: { div: 1.65, pitchBoost: 1.28, damp: 4.1 }, // 6세대 전익기 스텔스 전략폭격기 디지털 FBW
  gcap:  { div: 2.45, pitchBoost: 1.54, damp: 3.1 }, // 6세대 이중델타 디지털 FBW
  fcas:  { div: 2.50, pitchBoost: 1.55, damp: 3.05 }, // 6세대 함재 옴니롤 크랭크드 델타 디지털 FBW
  kfxx:  { div: 2.55, pitchBoost: 1.56, damp: 3.0 }, // 6세대 국산 무미익 람다익 2D-TVC FBW
  f2a:   { div: 2.30, pitchBoost: 1.48, damp: 3.4 }, // F-2A 디지털 FBW 대형 복합재 주익 바이퍼 제로
  x2_jp: { div: 2.60, pitchBoost: 1.58, damp: 2.95 }, // X-2 신신 3패들 3D-TVC 스텔스 실증기 FBW
  f35a_jp:{ div: 2.30, pitchBoost: 1.48, damp: 3.3 }, // F-35A(JASDF) 디지털 FBW 스텔스기
  f35b_jp:{ div: 2.30, pitchBoost: 1.48, damp: 3.3 }, // F-35B(이즈모) STOVL 디지털 FBW 스텔스기
  f3_jp: { div: 2.62, pitchBoost: 1.58, damp: 2.92 }, // F-3 6세대 무미익 3D-TVC 디지털 FBW
  j16d:  { div: 2.08, pitchBoost: 1.42, damp: 3.45 }, // J-16D 플랭커 전자전기 디지털 FBW
  h20:   { div: 1.62, pitchBoost: 1.26, damp: 4.15 }, // H-20 5세대 전익기 스텔스 전략폭격기 디지털 FBW
  gripen_c:{ div: 2.40, pitchBoost: 1.52, damp: 3.2 }, // JAS 39C 그리펜 카나드-델타 정적 불안정 FBW
  gripen_e:{ div: 2.48, pitchBoost: 1.55, damp: 3.1 }, // JAS 39E 그리펜 카나드-델타 고추력 디지털 FBW
  // f4e, kf5e, mig21, mirage3, j7e, su25sm3, mig29smt, f15 계열, su24, mig31, mig31k, tu22, b1b, f4ej_kai, f1_jp, f15j, f15jsi, h6k, tornado_ecr, j35j, ja37은 정적 안정 기체(RSS 없음)로 유지
};

const AIRCRAFT = {
  f16: {
    key: 'f16', name: 'F-16C', desc: '경량 기동형 / 롤 최강',
    emptyLb: 18236, fuelLb: 7000,
    wetN: 29200 * LBF, dryN: 17800 * LBF,
    burnDry: (0.76 * 17800 / 3600) * 0.8, abMul: 3,
    S: 27.87, cd0: 0.021, k: 0.12,
    clA: 0.08 * R2D, aStall: 20 * D2R, clMax: 1.6, maxAoA: 26 * D2R, fcsAoA: 25 * D2R,
    pr: 55 * D2R, rr: 180 * D2R, yr: 28 * D2R,
    fcsG: 9, structG: 12, hp: 100, gearH: 1.6,
    gun: 511, rwrDeg: 2.0,
    loadouts: [{ aim120: 4, aim7: 0, aim9: 2 }, { aim120: 2, aim7: 2, aim9: 2 }],
  },
  // F-16V (기체 마스터리, AC_MASTERY.f16): F-16C로 45킬 달성 시 다음 출격부터 선택 화면의 F-16C 카드가 이것으로 완전히 바뀐다(되돌릴 수 없음, 무기 마스터리와 동일 방식).
  // AESA 레이더 장착으로 다중 STT 3기 + 주 STT 1기 집중 스팟 재밍(6~35km, 6km 미만 번스루) + TWS 다표적 갱신 패널티 완화, FCS 한도 9→9.5G.
  f16v: {
    key: 'f16v', name: 'F-16V', desc: 'AESA 스팟 재밍(주 STT 1기 · 6~35km) / SEAD·다목적 개량형',
    emptyLb: 18236, fuelLb: 7000,
    wetN: 29200 * LBF, dryN: 17800 * LBF, // F100-PW-229(29,100lbf) / F110-GE-129(29,500lbf) 급. F-16C와 동일 엔진 등급 (이전 31,500/19,200은 실기 근거 없음)
    burnDry: (0.76 * 17800 / 3600) * 0.8, abMul: 3,
    S: 27.87, cd0: 0.020, k: 0.115,
    clA: 0.08 * R2D, aStall: 20 * D2R, clMax: 1.65, maxAoA: 26 * D2R, fcsAoA: 25 * D2R,
    pr: 58 * D2R, rr: 185 * D2R, yr: 30 * D2R,
    fcsG: 9.5, structG: 12.5, hp: 115, gearH: 1.6,
    gun: 511, rwrDeg: 1.5,
    maxStt: 3, sttPeriphery: 3.2, twsPenalty: 0.40,
    aesaSpotJam: true, // 주 STT 표적 1기 집중 AESA 스팟 재밍 (유효거리 6~35km, 6km 이내 적 레이더 번스루)
    aesaSpotJamRange: [6000, 35000],
    loadouts: [
      { aim120: 6, aim7: 0, aim9: 2 },
      { aim120: 4, aim7: 0, aim9: 4 },
    ],
  },
  f15: {
    key: 'f15', name: 'F-15C Eagle', desc: '대형 고속 제공 / 에너지·내구 강자',
    emptyLb: 29000, fuelLb: 13455,
    wetN: 47540 * LBF, dryN: 29180 * LBF,   // F100-PW-220 2기 (기당 23,770 / 14,590 lbf)
    burnDry: (0.76 * 29180 / 3600) * 0.8, abMul: 3,
    S: 56.5, cd0: 0.015, k: 0.10,
    clA: 0.085 * R2D, aStall: 17 * D2R, clMax: 1.5, maxAoA: 22 * D2R, fcsAoA: 21 * D2R,
    pr: 45 * D2R, rr: 130 * D2R, yr: 24 * D2R,
    fcsG: 9, structG: 12, hp: 170, gearH: 1.9,
    gun: 940, rwrDeg: 1.0,
    // 공대공 최대 8발: 주익 레일 4 + 동체 반매립 4
    loadouts: [{ aim120: 6, aim7: 0, aim9: 2 }, { aim120: 4, aim7: 0, aim9: 4 }, { aim120: 2, aim7: 4, aim9: 2 }],
  },
  // F-15EX (기체 마스터리, AC_MASTERY.f15): F-15E로 25킬 달성 시 다음 출격부터 F-15E 카드가 완전히 바뀐다(F-16V와 같은 swap형, 되돌릴 수 없음).
  // 비행 특성은 F-15E와 동일하지만 AIM-120을 22발까지 싣는다(aim120Penalty) - 다 실어도 롤/피치/요 50%까지만 깎이고(storesAgility, 생각보다 덜 둔해지도록 완화),
  // 쏴서 재고가 줄어들수록 선형으로 원복된다(0발이면 페널티 없음). 공대지(미션2)는 기존 F-15E 구성에서 폭탄 2발 + AGM-65 2발 증가.
  f15ex: {
    key: 'f15ex', name: 'F-15EX', desc: 'AIM-120 22발 / 과적재 시 기동성 급감',
    emptyLb: 31700, fuelLb: 13455,
    wetN: 58400 * LBF, dryN: 35600 * LBF,
    burnDry: (0.76 * 35600 / 3600) * 0.8, abMul: 3,
    S: 56.5, cd0: 0.015, k: 0.10,
    clA: 0.085 * R2D, aStall: 17 * D2R, clMax: 1.5, maxAoA: 22 * D2R, fcsAoA: 21 * D2R,
    pr: 45 * D2R, rr: 130 * D2R, yr: 24 * D2R,
    fcsG: 9, structG: 12, hp: 188, gearH: 1.9,
    gun: 512, rwrDeg: 1.0,
    maxStt: 6, sttPeriphery: 3.0, twsPenalty: 0.28, maws: { range: 8500 },
    aim120Penalty: { atFull: 22, capRoll: 0.5, capPitch: 0.5, capYaw: 0.5 },   // 22발 만재 시 롤/피치/요 x0.5 (쏠수록 선형 회복)
    // 슬라이더 무장: AIM-120을 0~22발까지 2발 단위(12단계, slider.step)로 조정한다. loadouts[level].aim120 = level*step.
    // 기존 인덱스 기반 선택(sel.lo, 화살표/숫자키) 구조를 그대로 재사용하고, 선택 화면(render.js drawSelect)만 막대(슬라이더)로 다르게 그린다.
    slider: { field: 'aim120', step: 2 },
    loadouts: Array.from({ length: 12 }, (_, i) => ({ aim120: i * 2, aim7: 0, aim9: 4 })),
  },
  f18: {
    key: 'f18', name: 'F/A-18E', desc: '고받음각 기동 강자 / FCS 7.5G',
    emptyLb: 32081, fuelLb: 14400,
    wetN: 44000 * LBF, dryN: 26000 * LBF,
    burnDry: (0.84 * 26000 / 3600) * 0.8, abMul: 3,
    S: 46.45, cd0: 0.020, k: 0.12,
    clA: 0.07 * R2D, aStall: 26 * D2R, clMax: 1.8, maxAoA: 42 * D2R, fcsAoA: 38 * D2R,
    pr: 65 * D2R, rr: 150 * D2R, yr: 32 * D2R,
    fcsG: 7.5, structG: 12, hp: 150, gearH: 1.8,
    gun: 411, rwrDeg: 1.5,
    maxStt: 6, sttPeriphery: 5.0, twsPenalty: 0.40,   // 동시 STT 6기(스텔스/TVC가 없는 대신 각색) / STT 중 주변 표적을 5초 간격으로 느리게 갱신 / TWS 다표적 갱신 지연 40%
    loadouts: [{ aim120: 8, aim7: 0, aim9: 2 }, { aim120: 0, aim7: 8, aim9: 2 }],   // 2번 구성: AIM-7M x8 (킬로 AIM-7P 마스터리, MASTERY)
  },
  // F/A-18C Hornet (Legacy Hornet, Lot 16+ / AN/APG-73 기계식 레이더 · F404-GE-402 EPE 쌍발 · 경량 고기동)
  f18c: {
    key: 'f18c', name: 'F/A-18C Hornet', desc: '레거시 함재 다목적기 / AN/APG-73 기계식·고받음각 7.5G',
    emptyLb: 23000, fuelLb: 10860,
    wetN: 35400 * LBF, dryN: 22000 * LBF,
    burnDry: (0.81 * 22000 / 3600) * 0.8, abMul: 3,
    S: 38.0, cd0: 0.0185, k: 0.118,
    clA: 0.072 * R2D, aStall: 26 * D2R, clMax: 1.82, maxAoA: 42 * D2R, fcsAoA: 38 * D2R,
    pr: 68 * D2R, rr: 162 * D2R, yr: 34 * D2R,
    fcsG: 7.5, structG: 12, hp: 140, gearH: 1.75,
    gun: 578, rwrDeg: 1.8,
    maxStt: 4, sttPeriphery: 5.5, twsPenalty: 0.48,
    loadouts: [{ aim120: 6, aim7: 0, aim9: 2 }, { aim120: 0, aim7: 4, aim9: 2, aim9Type: 'aim9m' }],
  },
  // Su-24M "펜서": 가변익 전술타격기. cd0/clA/aStall/clMax/maxAoA/pr/rr/yr는 날개를 최대로 펼친(swing.min=16°) 상태의 기준값이고,
  // swing 블록이 접은(swing.max=69°) 상태에서의 수치를 함께 정의해 stepPlayer가 현재 p.sweep 각도로 둘을 보간한다(swingAero 참고).
  // 펼치면 양력·저속 기동성이 좋아지고(이착륙/저속 선회), 접으면 항력이 줄어 고속에 유리해지되 선회는 둔해진다(rollMul>1=롤은 오히려 빨라짐, 무게가 안쪽으로 몰려 관성↓).
  su24: {
    key: 'su24', name: 'Su-24M', desc: '가변익 전술타격기 / Kh-59ME 수동유도',
    emptyLb: 49163, fuelLb: 24250,
    wetN: 49400 * LBF, dryN: 34400 * LBF,
    burnDry: (0.78 * 34400 / 3600) * 0.8, abMul: 3,
    S: 42, cd0: 0.024, k: 0.11,
    clA: 0.082 * R2D, aStall: 17 * D2R, clMax: 1.45, maxAoA: 19 * D2R, fcsAoA: 18 * D2R,
    pr: 36 * D2R, rr: 95 * D2R, yr: 20 * D2R,
    fcsG: 6.5, structG: 10, hp: 185, gearH: 2.0,
    // Gsh-6-23M: 6연장 개틀링식 23mm 기관포, 분당 9,000발(초당 150발)의 매우 높은 연사력이 특징이다.
    // 다른 기체의 M61(초당 100발)보다 1.5배 빠르며, 탑재량도 늘려 화력을 보강했다.
    gun: 900, gunName: 'Gsh-6-23M', gunRate: 150, gunDmg: 10, rwrDeg: 2.3,   // gunDmg: 한 발 피해(기본 6). 23mm라 M61(20mm)보다 강하게 10
    // 과열 게이지: 연속 사격 1.5초면 가득 차고, 쏘지 않으면 2초에 걸쳐 식는다. 가득 찬 순간(과열) 즉시 자기 기체에
    // 120 피해를 주고 2초간 사격을 막는다 - 실제로도 과도한 반동·고열로 기체 손상을 일으키기로 유명했던 무장을 반영.
    gunOverheat: { fillT: 1.5, coolT: 2.0, dmg: 120 },
    // autoMachMin/Max: AUTO 모드(N키로 프리셋 이후 순환)에서 현재 마하수로 후퇴각을 연속 보간하는 구간.
    // 이 마하 이하는 완전히 펼침(min), 이 마하 이상은 완전히 접음(max), 사이는 완만하게(smoothstep) 전환.
    swing: { min: 16, max: 69, rate: 8, presets: [16, 45, 69], cd0Max: 0.014, clAMax: 0.05 * R2D, aStallMax: 12 * D2R, clMaxMax: 0.9, maxAoAMax: 13 * D2R, rollMul: 1.35, autoMachMin: 0.55, autoMachMax: 1.15 },
    // 실기 고증: Su-24M은 레이더 공대공 능력이 없으며 자위용 단거리 R-60M 2발만 주익 외측 파일런에 탑재한다.
    ammoNames: { aim9: 'R-60M' },
    // 레이더 자체가 없는 기체라 RWS/TWS/STT 전부 못 쓴다(stepRadar/toggleStt/pressR이 noRadar를 보고 전부 막음) - 육안(HMD)로만 교전.
    // SEAM 레이더 슬레이빙도 STT가 전제이므로 자동으로 불가능해진다. HMD(시커 원) 자체는 Su-24M2 실기에 탑재된 사례가 있어 그대로 사용 가능.
    noRadar: true,
    loadouts: [
      { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r60m', kh59: 2 },
      { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r60m', kh59: 2, bomb: 'rbk500', bombs: 6, bombArms: [0.6, 0.6, 0.35, 0.35, 0.2, 0.2] },
      { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r60m', kh59: 2, bomb: 'pbk500u', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35] },
    ],
  },
};

const SU34_LOADOUT = [
  { aim120: 4, aim7: 0, aim9: 2, kh29: 2, bomb: 'fab1500', bombs: 1, bombArms: [0.6] },
  { aim120: 4, aim7: 0, aim9: 2, kh59: 2, bomb: 'fab1500', bombs: 1, bombArms: [0.6] },
  { aim120: 4, aim7: 0, aim9: 2, kh29: 2, bomb: 'rbk500', bombs: 6, bombArms: [0.55, 0.55, 0.35, 0.35, 0.15, 0.15] },
  { aim120: 4, aim7: 0, aim9: 2, kh29: 2, bomb: 'pbk500u', bombs: 4, bombArms: [0.55, 0.55, 0.35, 0.35] },
];

AIRCRAFT.su34 = {
  key: 'su34', name: 'Su-34', desc: '복좌 다목적 타격기 / Kh-29TE LOAL 종말유도',
  emptyLb: 49604, fuelLb: 26676,
  wetN: 59560 * LBF, dryN: 34250 * LBF,
  burnDry: (0.80 * 34250 / 3600) * 0.8, abMul: 6,
  S: 62, cd0: 0.022, k: 0.11,
  clA: 0.08 * R2D, aStall: 18 * D2R, clMax: 1.5, maxAoA: 20 * D2R, fcsAoA: 19 * D2R,
  pr: 40 * D2R, rr: 110 * D2R, yr: 22 * D2R,
  fcsG: 9, structG: 11, hp: 185, gearH: 2.0,
  gun: 180, gunName: 'Gsh-30-1', gunRate: 30, gunDmgMul: 3, rwrDeg: 1.8,
  ammoNames: { aim120: 'R-77M', aim9: 'R-73' },
  loadouts: SU34_LOADOUT,
};

AIRCRAFT.su34.loadouts2 = SU34_LOADOUT;

AIRCRAFT.su34.loadouts4 = [{ aim120: 8, aim7: 0, aim9: 4, kh29: 2, bomb: 'fab1500', bombs: 1, bombArms: [0.6] }];

AIRCRAFT.ea18g = Object.assign({}, AIRCRAFT.f18, {
  key: 'ea18g', name: 'EA-18G', desc: '전자전기 / 재밍 포드, 기총 없음',
  gun: 0, hasJammer: true,
  pr: AIRCRAFT.f18.pr * 0.92, rr: AIRCRAFT.f18.rr * 0.92, yr: AIRCRAFT.f18.yr * 0.92,
  loadouts: [{ aim120: 8, aim7: 0, aim9: 0 }, { aim120: 0, aim7: 8, aim9: 0 }],
});

AIRCRAFT.ea18g.loadouts2 = [{ bomb: 'mk84', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim7: 0, aim9: 0, agm: 2 }];

AIRCRAFT.ea18g.loadouts4 = [{ bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], aim120: 4, aim7: 0, aim9: 0 }];

const JAM = { range: 50000, duration: 45, cooldown: 60, charges: 3, enemyMul: 0.3, allyMul: 1.5, enemyChaffMul: 1.3, allyChaffMul: 0.7 };

const DIRCM = { range: 7000, fovDeg: 90, maxT: 1.5, cooldown: 30, charges: 3 };

AIRCRAFT.f16.loadouts2 = [{ bomb: 'mk83', bombs: 2, bombArms: [0.6, 0.6], aim120: 0, aim7: 0, aim9: 2, agm: 2 }];

AIRCRAFT.f16v.loadouts2 = [
  { bomb: 'mk83', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], aim120: 2, aim7: 0, aim9: 2, agm: 4 },
  { aargm: 2, agm: 4, aim120: 2, aim7: 0, aim9: 2 },
  { sdb: 8, agm: 2, aim120: 2, aim7: 0, aim9: 2 },
];

AIRCRAFT.f16v.loadouts4 = [
  { bomb: 'mk83', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 4, aim120: 4, aim7: 0, aim9: 4 },
  { sdb: 8, agm: 2, aim120: 4, aim7: 0, aim9: 4 },
];

AIRCRAFT.f15.loadouts2 = [{ bomb: 'mk84', bombs: 3, bombArms: [0.56, 0.56, 0.0], aim120: 4, aim7: 0, aim9: 2 }];   // 스테이션 2 · 5 · 8 의 범용 폭탄만

AIRCRAFT.f15ex.loadouts2 = [{ bomb: 'mk84', bombs: 6, bombArms: [0.6, 0.6, 0.6, 0.2, 0.2, 0.2], aim120: 2, aim7: 0, aim9: 2, agm: 4 }];

AIRCRAFT.f18.loadouts2 = [{ bomb: 'mk84', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim7: 0, aim9: 2, agm: 2 }];
AIRCRAFT.f18c.loadouts2 = [{ bomb: 'mk83', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim7: 0, aim9: 2, agm: 2 }];

AIRCRAFT.su24.loadouts2 = [
  { bomb: 'mk83', bombs: 2, bombArms: [0.6, 0.6], aim120: 0, aim7: 0, aim9: 4, agm: 0, kh59: 2 },
  { bomb: 'rbk500', bombs: 6, bombArms: [0.6, 0.6, 0.35, 0.35, 0.2, 0.2], aim120: 0, aim7: 0, aim9: 4, agm: 0, kh59: 2 },
  { bomb: 'pbk500u', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], aim120: 0, aim7: 0, aim9: 4, agm: 0, kh59: 2 },
];

AIRCRAFT.f18.loadouts4 = [{ bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], aim120: 2, aim7: 0, aim9: 4 }];
AIRCRAFT.f18c.loadouts4 = [{ bomb: 'mk83', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], aim120: 2, aim7: 0, aim9: 2 }];

AIRCRAFT.su24.loadouts4 = [
  { bomb: 'mk83', bombs: 2, bombArms: [0.6, 0.6], aim120: 0, aim7: 0, aim9: 4, kh59: 2 },
  { bomb: 'rbk500', bombs: 6, bombArms: [0.6, 0.6, 0.35, 0.35, 0.2, 0.2], aim120: 0, aim7: 0, aim9: 4, kh59: 2 },
  { bomb: 'pbk500u', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], aim120: 0, aim7: 0, aim9: 4, kh59: 2 },
];

AIRCRAFT.su35 = {
  key: 'su35', name: 'Su-35S', desc: 'DRAGONFLY 1',
  emptyLb: 40100, fuelLb: 25350,
  wetN: 63800 * LBF, dryN: 38600 * LBF,
  burnDry: (0.78 * 38600 / 3600) * 0.8, abMul: 3,
  S: 62, cd0: 0.018, k: 0.10,
  clA: 0.085 * R2D, aStall: 24 * D2R, clMax: 1.6, maxAoA: 36 * D2R, fcsAoA: 32 * D2R,
  pr: 58 * D2R, rr: 150 * D2R, yr: 36 * D2R,
  fcsG: 11, structG: 14.5, hp: 165, gearH: 2.1,
  // Gsh-30-1: 분당 1,800발(초당 30발), 한 발 피해 = 기존 기총(6)의 3배(gunDmgMul 3). 탄수가 적어(150발) 약 5초분.
  gun: 150, gunName: 'Gsh-30-1', gunRate: 30, gunDmgMul: 3, rwrDeg: 2.0,
  ammoNames: { aim120: 'R-77M', aim9: 'R-73' },   // R-77M = AIM-120C 동일 스펙, R-73 = 비영상 IR(플레어 내성 보정 적용)
  // 추력편향 노즐(TVC): X 키로 토글. 지상에서는 노즐 모멘트(조기 기수 들기 · 3D 저속 조향)만 작동하고 아래 G 값은 공중 전용. g=당김 시 낮은 속도에서도 보장되는 법선 가속(G, fcsG 이하), gNeg=미는 방향, gYaw=요 방향 측면 가속,
  // drag=TVC 가속 1G(기체 중량 기준)당 추가되는 항력 비율(에너지 손실). 꺼져 있으면 일반 기체와 동일하게 동작한다.
  tvc: { g: 7, gNeg: 3.5, gYaw: 3, drag: 0.07 },
  loadouts: [
    { aim120: 10, aim7: 0, aim9: 2 },
    { aim120: 4, aim120Type: 'r27et', aim7: 4, aim7Type: 'r27er', aim9: 4 },
  ],
};

AIRCRAFT.f22 = {
  key: 'f22', name: 'F-22A', desc: 'COMMISSAR LEADER',
  emptyLb: 43340, fuelLb: 18000,
  wetN: 70000 * LBF, dryN: 47000 * LBF,
  burnDry: (0.72 * 47000 / 3600) * 0.8, abMul: 3,
  S: 78, cd0: 0.016, k: 0.10,
  clA: 0.08 * R2D, aStall: 22 * D2R, clMax: 1.5, maxAoA: 30 * D2R, fcsAoA: 28 * D2R,
  pr: 55 * D2R, rr: 140 * D2R, yr: 30 * D2R,
  fcsG: 10, structG: 13, hp: 150, gearH: 1.9,
  gun: 480, gunName: 'M61A2', rwrDeg: 1.0,
  stealthLock: 3000, maws: { range: 7000 }, maxStt: 4, sttPeriphery: 2.4, twsPenalty: 0.25,
  tvc: { g: 7, gNeg: 3.5, gYaw: 0, drag: 0.07 },   // F-22A TVC는 피치(상하) 노즐이라 요(좌우)에는 영향 없음 -> gYaw 0 (요 조종 효과도 TVC로 올리지 않음). 롤/피치는 TVC 적용
  // 실제 F-22A 내부 주 무장창(좌/우 2개) 공대지 규격: 베이당 GBU-39 SDB 4발(BRU-61/A 랙) + AIM-120C 1발 = 총 SDB 8발 + AIM-120 2발 + 측면 무장창 AIM-9X 2발
  loadouts: [{ aim120: 6, aim7: 0, aim9: 2 }],
  loadouts2: [{ sdb: 8, aim120: 2, aim7: 0, aim9: 2 }],
  loadouts3: [{ sdb: 8, aim120: 2, aim7: 0, aim9: 2 }],
  loadouts4: [{ sdb: 8, aim120: 2, aim7: 0, aim9: 2 }],
};

AIRCRAFT.su57 = {
  key: 'su57', name: 'Su-57', desc: 'GHOST 1',
  emptyLb: 40000, fuelLb: 22700,
  wetN: 66000 * LBF, dryN: 43000 * LBF,
  burnDry: (0.76 * 43000 / 3600) * 0.8, abMul: 3,
  S: 78.8, cd0: 0.017, k: 0.10,
  clA: 0.085 * R2D, aStall: 24 * D2R, clMax: 1.6, maxAoA: 38 * D2R, fcsAoA: 34 * D2R,
  pr: 58 * D2R, rr: 150 * D2R, yr: 34 * D2R,
  fcsG: 10, structG: 13, hp: 140, gearH: 2.0,
  gun: 250, gunName: 'Gsh-30-1', gunRate: 30, gunDmgMul: 3, rwrDeg: 1.5,
  ammoNames: { aim120: 'R-77M', aim9: 'R-74' },   // R-74 = AIM-9X 완전 동일(IIR 포함)
  stealthLock: 15000, maws: { range: 7000 }, dircm: true, maxStt: 2, sttPeriphery: 5.0, twsPenalty: 0.5,
  tvc: { g: 7, gNeg: 3.5, gYaw: 3, drag: 0.06 },   // 추력편향 노즐 (X 토글), Su-35S 주석 참고
  // 1번 구성: R-77M x4 + R-74 x2 / 2번 구성: R-37M x4(3번 슬롯, aim7Type) + R-74 x2
  loadouts: [{ aim120: 4, aim7: 0, aim9: 2 }, { aim120: 0, aim7: 4, aim7Type: 'r37', aim9: 2 }],
  loadouts2: [{ kh69: 4, aim120: 2, aim7: 0, aim9: 2 }],
  loadouts3: [{ kh69: 4, aim120: 4, aim7: 0, aim9: 2 }, { ashm: 2, kh69: 2, aim120: 2, aim7: 0, aim9: 2 }],
  loadouts4: [{ kh69: 4, aim120: 8, aim7: 0, aim9: 4 }],
};

AIRCRAFT.su35.loadouts2 = [{ bomb: 'fab1500', bombs: 3, bombArms: [0.6, 0.6, 0.2], aim120: 0, aim7: 0, aim9: 0, agm: 4, agmKind: 'kab500' }];

AIRCRAFT.su35.loadouts4 = [{ bomb: 'fab1500', bombs: 3, bombArms: [0.6, 0.6, 0.2], aim120: 8, aim7: 0, aim9: 4, agm: 4, agmKind: 'kab500' }];

let loadoutsOf;

const BOMB = {
  // 한 발로 묶음(SAM + AAG 2, 약 30m)을 정리할 수 있도록 반경·피해를 넉넉히 잡았다 (아케이드).
  // 피해 = dmg x (1 - 0.7 x 거리/radius). 계산상 SAM 중심에서 Mk83 약 12m / Mk84 약 29m 이내면 묶음 3기 모두 파괴, 그보다 멀면 일부만 파괴.
  mk83: { name: 'Mk 83', lb: 1000, massKg: 454, cdA: 0.020, radius: 35, dmg: 750 },
  mk84: { name: 'Mk 84', lb: 2000, massKg: 907, cdA: 0.025, radius: 45, dmg: 1050 },
  // 동구권 무유도 폭탄 (FAB-250 / FAB-500) 과 같은 급의 중국제 항공폭탄
  fab250: { name: 'FAB-250', lb: 551, massKg: 250, cdA: 0.017, radius: 28, dmg: 580 },
  fab500: { name: 'FAB-500', lb: 1102, massKg: 500, cdA: 0.022, radius: 37, dmg: 800 },
  type250: { name: '250-3 항공폭탄', lb: 551, massKg: 250, cdA: 0.017, radius: 28, dmg: 580 },
  type500: { name: '500kg 항공폭탄', lb: 1102, massKg: 500, cdA: 0.022, radius: 37, dmg: 800 },
  // BK90 Mjölner (스웨덴 DWS39): 활강 자탄 살포기
  bk90: { name: 'BK90 Mjölner', lb: 1320, massKg: 600, cdA: 0.019, radius: 200, dmg: 760, cluster: true, wcmd: true, glideLift: 0.34, wcmdRange: 10000, wcmdGmax: 4.0, burstAGL: 180, subCount: 36, subSpreadSpd: 52, subHorizDrag: 0.22, subTermSpd: 150, subRadius: 34, subDmg: 200, maxHitsPerTgt: 6, subLabel: ' BK90 자탄', burstCall: 'BK90 MJÖLNER DISPENSE' },
  // FAB-1500 (Su-35S/Su-34): 675kg 초중량 탄두 반영 (반경 55m, 피해 1,280)
  fab1500: { name: 'FAB-1500', lb: 3300, massKg: 1500, cdA: 0.032, radius: 55, dmg: 1280 },
  faeb:    { name: 'FAEB 기화폭탄', lb: 1650, massKg: 750, cdA: 0.022, radius: 185, dmg: 1450 },
  // FAB-5000 (BM-335 Lindwurm 전용): 5,000kg급 초거대 전략 고폭 항공폭탄 (반경 260m 광역 초토화, 피해 2,400)
  fab5000: { name: 'FAB-5000', lb: 11000, massKg: 5000, cdA: 0.036, radius: 260, dmg: 2400, heavyBlast: true },
  kab500: { name: 'KAB-500', lb: 1100, massKg: 500, cdA: 0.022, radius: 38, dmg: 800 },
  gbu31: { name: 'GBU-31 JDAM', lb: 2036, massKg: 924, cdA: 0.021, radius: 48, dmg: 1100 },
  gbu32: { name: 'GBU-32 JDAM', lb: 1013, massKg: 459, cdA: 0.017, radius: 37, dmg: 780 },
  // GBU-57A/B MOP (초대형 관통 폭탄): B-2A Spirit 전용 30,000lb(13.6톤) GPS/INS 유도 벙커버스터 — 강화 구조물 직격 최강
  gbu57: { name: 'GBU-57A/B MOP', lb: 30000, massKg: 13608, cdA: 0.032, radius: 55, dmg: 4400, wcmd: true, wcmdRange: 14000, wcmdGmax: 3.0, isMop: true },
  // T-12 Cloudmaker (XB-70A 전용 각색): 43,600lb(19.8톤) 무유도 관통 지진탄 · 트리토날 17,600lb · 내부 폭탄창 1발 (피해 = 3500 x (1 - 0.7 x 거리/120m))
  t12: { name: 'T-12 Cloudmaker', lb: 43600, massKg: 19800, cdA: 0.040, radius: 120, dmg: 3500, heavyBlast: true },
  b61: { name: 'B-61 Mod 12', lb: 825, massKg: 374, cdA: 0.012, radius: 6000, dmg: 99999 },
  // CBU-87 CEM (저고도 집중형 집속탄): SUU-65B 디스펜서가 260m AGL에서 개방되어 좁고 밀도 높은 탄착군에 BLU-97/B 자탄 32발을 집중 살포한다.
  cbu87: { name: 'CBU-87', lb: 950, massKg: 430, cdA: 0.024, radius: 135, dmg: 860, cluster: true, burstAGL: 260, subCount: 32, subSpreadSpd: 42, subHorizDrag: 0.22, subTermSpd: 155, subRadius: 34, subDmg: 225, maxHitsPerTgt: 7 },
  // CBU-58B (고고도 초광역 융단 집속탄): SUU-30 디스펜서가 1,550m AGL 고고도에서 개방되어 구형 고항력 BLU-63/B 자탄 650발(64발 군집)을 반경 580m 일대에 융단 살포한다.
  cbu58: { name: 'CBU-58B', lb: 800, massKg: 363, cdA: 0.024, radius: 580, dmg: 520, cluster: true, highAltCluster: true, burstAGL: 1550, subCount: 64, subSpreadSpd: 96, subHorizDrag: 0.14, subTermSpd: 135, subRadius: 48, subDmg: 82, maxHitsPerTgt: 3, subLabel: ' BLU-63/B 광역자탄', burstCall: 'CBU-58B HIGH-ALT AIRBURST — 650× BLU-63 CARPET DISPENSE' },
  // CBU-105 WCMD SFW (풍향보정 센서 신관 대전차 확산탄): WCMD 정밀 유도 낙하 후 680m AGL에서 BLU-108 자탄 10기를 1차 투하,
  // 각 BLU-108 자탄이 낙하산 감속으로 표적 상공을 탐색한 뒤 ~95m AGL에서 회전 로켓으로 4개의 스키트(Skeet, 총 40발)를 2차 분리해 EFP 탑어택 직격한다.
  cbu105: { name: 'CBU-105 WCMD', lb: 950, massKg: 430, cdA: 0.023, radius: 220, dmg: 700, cluster: true, wcmd: true, wcmdRange: 18000, wcmdGmax: 5.0, burstAGL: 680, smartSub: true, subCount: 10, subSpreadSpd: 52, subChuteSpd: 46, subSeekRange: 360, subGmax: 14.0, efpSplitAGL: 95, efpPerSkeet: 4, efpSpd: 420, efpGmax: 28.0, efpSeekRange: 260, efpRadius: 15, efpDmg: 115, maxEfpHitsPerTgt: 6, subRadius: 22, subDmg: 220, subLabel: ' Skeet (EFP)', burstCall: 'CBU-105 WCMD AIRBURST — 10× BLU-108 DEPLOY (40 SKEETS)' },
  // RBK-500 러시아 저고도 집중형 집속탄: 500kg급 디스펜서가 280m AGL에서 개방되어 PTAB-1M 자탄 36발을 밀집 살포
  rbk500: { name: 'RBK-500', lb: 1100, massKg: 500, cdA: 0.025, radius: 145, dmg: 900, cluster: true, burstAGL: 280, subCount: 36, subSpreadSpd: 45, subHorizDrag: 0.22, subTermSpd: 155, subRadius: 36, subDmg: 235, maxHitsPerTgt: 7, subLabel: ' PTAB-1M 자탄', burstCall: 'RBK-500 AIRBURST — PTAB-1M DISPENSE' },
  // RBK-500 AO-2.5RT (러시아 고고도 초광역 융단 집속탄): 1,650m AGL 고고도에서 108발 AO-2.5RT 고폭파편 자탄(68발 군집)을 반경 620m 일대에 광역 융단 살포
  rbk500ao: { name: 'RBK-500 AO-2.5RT', lb: 1100, massKg: 500, cdA: 0.025, radius: 620, dmg: 550, cluster: true, highAltCluster: true, burstAGL: 1650, subCount: 68, subSpreadSpd: 102, subHorizDrag: 0.14, subTermSpd: 140, subRadius: 50, subDmg: 86, maxHitsPerTgt: 3, subLabel: ' AO-2.5RT 광역자탄', burstCall: 'RBK-500 AO-2.5RT HIGH-ALT AIRBURST — CARPET DISPENSE' },
  // PBK-500U 드렐 러시아 유도 활강 집속탄: GLONASS·관성 활강 유도 최대 24km 후 700m AGL에서 SPBE-K 지능형 자탄 10기 1차 투하 → 각 자탄에서 4개의 스키트형 EFP 자탄두(총 40발) 2차 분리 탑어택
  pbk500u: { name: 'PBK-500U Drel', lb: 1190, massKg: 540, cdA: 0.019, radius: 235, dmg: 740, cluster: true, wcmd: true, glideLift: 0.34, wcmdRange: 24000, wcmdGmax: 4.6, burstAGL: 700, smartSub: true, subCount: 10, subSpreadSpd: 56, subChuteSpd: 48, subSeekRange: 390, subGmax: 14.5, efpSplitAGL: 100, efpPerSkeet: 4, efpSpd: 440, efpGmax: 28.0, efpSeekRange: 280, efpRadius: 16, efpDmg: 122, maxEfpHitsPerTgt: 6, subRadius: 24, subDmg: 240, subLabel: ' SPBE-K (EFP)', burstCall: 'PBK-500U DREL AIRBURST — 10× SPBE-K DEPLOY (40 EFP)' },
  // MW-1 (Mehrzweckwaffe 1, 토네이도 전용 초저공 직접 통과 112연장 횡방향 살포 포드): 기체 좌우로 4,536발 복합 자탄(KB-44/STABO/MUSA)을 3.2초간 연속 횡방향 사출
  mw1: { name: 'MW-1 Dispenser', lb: 10360, massKg: 4700, cdA: 0.042, radius: 420, dmg: 1400, cluster: true, mw1Dispenser: true, dispenseDur: 3.2, waves: 14, perSidePerWave: 4, lateralSpdMin: 35, lateralSpdMax: 138, subHorizDrag: 0.28, subTermSpd: 140, subRadius: 42, subDmg: 215, maxHitsPerTgt: 8, subLabel: ' MW-1 KB-44/STABO 자탄', burstCall: 'MW-1 DISPENSER ACTIVE — 112-TUBE LATERAL CARPET RUN!' },
  // AGM-62 Walleye (미국 냉전기 1,100파운드 TV 광학유도 활공폭탄, 3세대 기본 정밀타격 무장)
  walleye: { name: 'AGM-62 Walleye', lb: 1125, massKg: 510, cdA: 0.017, radius: 28, dmg: 920, glideLift: 0.36, walleyeGlide: true },
  // BL755 (영국 냉전기 600파운드 저고도 집중 대전차·대함 클러스터 폭탄, 230m AGL 개방 · 147발 성형작약 자탄 살포)
  bl755: { name: 'BL755', lb: 600, massKg: 277, cdA: 0.020, radius: 115, dmg: 760, cluster: true, burstAGL: 230, subCount: 28, subSpreadSpd: 36, subHorizDrag: 0.22, subTermSpd: 155, subRadius: 30, subDmg: 205, maxHitsPerTgt: 7, subLabel: ' BL755 자탄', burstCall: 'BL755 AIRBURST — 147 SUBMUNITIONS DISPENSE' },
};

const STORES = {
  rollK: 2.4, pitchK: 1.15, pitchArm: 0.42, dragMul: 3.0,
  cdAPerLb: 0.000009, // 외부 파일런 장착 미사일 1lb당 항력면적(m^2): 예) 500lb 미사일 = 0.0045m^2, 4500lb 킨잘 = 0.0405m^2
  internalAc: ['f22', 'su57', 'f35c', 'f35b', 'f35c_nuke', 'f35a', 'f35a_eur', 'f35a_rok', 'f35a_jp', 'b2a', 'f117a', 'su75', 'x40', 'cfa44', 'pwmk1'], // 내부 무장창 탑재 기체(외부 파일런 기생항력 면제 및 동체 중심 가까이에 수납되어 롤 관성 팔 길이 축소)
  missileArm: {
    aim9:  [0.75, 0.75, 0.50, 0.50],
    aim120:[0.55, 0.55, 0.35, 0.35, 0.20, 0.20],
    aim7:  [0.55, 0.55, 0.25, 0.25],
    r37:   [0.50, 0.50, 0.25, 0.25],
    agm:   [0.60, 0.60, 0.35, 0.35],
    sdb:   [0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15],
    kh59:  [0.60, 0.60],
    kh69:  [0.20, 0.20, 0.35, 0.35],
    kh29:  [0.60, 0.60],
    kh31p: [0.65, 0.65, 0.45, 0.45, 0.25, 0.25],
    aargm: [0.20, 0.20],
    gbu27: [0.18, 0.18],
    gbu31: [0.20, 0.20],
    gunPod:[0.15],
    kh47:  [0.25, 0.45, 0.45, 0.60],
    ashm:  [0.65, 0.65, 0.40, 0.40],
  },
};

function isHardStoresPenalty(diffKey) {
  const k = diffKey || (typeof DIFF !== 'undefined' && DIFF.key) || 'normal';
  return k === 'hard' || k === 'ace' || k === 'apex' || k === 'omega';
}

const AAG = { name: 'AAG', hp: 100, radius: 10, range: 4500, minRange: 200, rate: 18, burstOn: 1.2, burstOff: 0.4, muzzle: 1000, dmg: 3, sigma: 0.015, life: 6.0 };

const SAM = { name: 'SAM', hp: 120, radius: 15, searchRange: 30000, lockRange: 25000, minRange: 1500, lockTime: 4.0, reload: 14, stock: 4, minAGL: 50, antennaH: 6 };

const SAM_FRAG = [[0.10, 0, 0], [0.50, 10, 30], [0.85, 30, 50], [1.01, 50, 70]];

const AGM = { name: 'AGM-65', lb: 463, speed: 320, accel: 65, boostDur: 4.5, glideDecel: 4.2, minGlideSpd: 215, trackSnapRange: 450, turn: 22, radius: 10, dmg: 540, range: 20000, life: 90, zoom: 2.2, lookSensMul: 0.35 };

const KAB = { name: 'KAB-500', lb: 1100, range: 15000, gmax: 3, radius: 38, dmg: 800 };

const AGM12 = { key: 'agm12', name: 'AGM-12B Bullpup', lb: 571, speed: 580, accel: 165, boostDur: 2.2, glideDecel: 14, minGlideSpd: 260, trackSnapRange: 280, turn: 16, radius: 12, dmg: 430, range: 11500, life: 45, zoom: 1.8, lookSensMul: 0.42 };

const KH23 = { key: 'kh23', name: 'Kh-23M', lb: 637, speed: 680, accel: 200, boostDur: 2.0, glideDecel: 16, minGlideSpd: 290, trackSnapRange: 270, turn: 15, radius: 13, dmg: 440, range: 10500, life: 40, zoom: 1.8, lookSensMul: 0.42 };

const AS30 = { key: 'as30', name: 'AS.30', lb: 1146, speed: 490, accel: 145, boostDur: 2.6, glideDecel: 10, minGlideSpd: 245, trackSnapRange: 280, turn: 15, radius: 17, dmg: 640, range: 11500, life: 48, zoom: 1.8, lookSensMul: 0.42 };

// GMTI / A2G 레이더 락온 필수 현실 공대지 미사일 3종 (서방: MBDA Brimstone / 러시아: Kh-25MR / 중국: CM-400AKG)
const BRIMSTONE = { key: 'brimstone', name: 'MBDA Brimstone', lb: 110, speed: 450, accel: 145, boostDur: 3.5, glideDecel: 6.0, minGlideSpd: 280, trackSnapRange: 900, turn: 32, radius: 10, dmg: 580, range: 28000, life: 75, requiresGmti: true, zoom: 2.0, lookSensMul: 0.35 };
const KH25MR = { key: 'kh25mr', name: 'Kh-25MR', lb: 661, speed: 820, accel: 220, boostDur: 3.2, glideDecel: 12.0, minGlideSpd: 340, trackSnapRange: 850, turn: 26, radius: 16, dmg: 680, range: 20000, life: 55, requiresGmti: true, zoom: 2.0, lookSensMul: 0.35 };
const CM400AKG = { key: 'cm400akg', name: 'CM-400AKG', lb: 2006, speed: 1250, accel: 310, boostDur: 5.0, glideDecel: 14.0, minGlideSpd: 520, trackSnapRange: 1100, turn: 24, radius: 26, dmg: 1050, range: 45000, life: 70, requiresGmti: true, zoom: 2.0, lookSensMul: 0.35 };
// 헬기 전용 정밀 대전차 미사일 2종 (서방: AGM-114L/R Hellfire / 중국: AKD-10)
const HELLFIRE = { key: 'hellfire', name: 'AGM-114L/R Hellfire', lb: 108, speed: 450, accel: 165, boostDur: 3.0, glideDecel: 6.2, minGlideSpd: 260, trackSnapRange: 800, turn: 36, radius: 12, dmg: 520, range: 11000, life: 45, isLaserGuided: true, zoom: 2.4, lookSensMul: 0.35 };
const AKD10 = { key: 'akd10', name: 'AKD-10', lb: 104, speed: 430, accel: 155, boostDur: 2.9, glideDecel: 6.4, minGlideSpd: 250, trackSnapRange: 750, turn: 34, radius: 12, dmg: 500, range: 10000, life: 44, isLaserGuided: true, zoom: 2.4, lookSensMul: 0.35 };
// 9M120 Ataka (Mi-8AMTSh) · AGR-20 APKWS II (70mm 레이저 유도 로켓, 소형 유도탄으로 취급)
const ATAKA = { key: 'ataka', name: '9M120 Ataka', lb: 109, speed: 500, accel: 170, boostDur: 3.0, glideDecel: 6.2, minGlideSpd: 270, trackSnapRange: 800, turn: 34, radius: 12, dmg: 520, range: 8000, life: 40, isLaserGuided: true, zoom: 2.4, lookSensMul: 0.35 };
const APKWS = { key: 'apkws', name: 'AGR-20 APKWS II', lb: 32, speed: 600, accel: 220, boostDur: 1.2, glideDecel: 8.0, minGlideSpd: 280, trackSnapRange: 600, turn: 30, radius: 9, dmg: 260, range: 6000, life: 25, isLaserGuided: true, zoom: 2.4, lookSensMul: 0.35 };

const WALLEYE = { key: 'walleye', name: 'AGM-62 Walleye', lb: 1125, range: 18000, gmax: 4.0, radius: 28, dmg: 920, isGlideBomb: true, zoom: 2.0, lookSensMul: 0.38 };

const AGM45 = { key: 'agm45', name: 'AGM-45 Shrike', lb: 390, speed: 680, speedSea: 540, speedHigh: 720, highAlt: 6000, accel: 185, turn: 22, hp: 55, hitRadius: 1.4, radius: 15, dmg: 520, range: 18000, weaveRange: 1800, weaveDeg: 8, weaveFreq: 2.0, life: 70 };

const KH25MP = { key: 'kh25mp', name: 'Kh-25MP', lb: 705, speed: 840, speedSea: 640, speedHigh: 860, highAlt: 6000, accel: 210, turn: 24, hp: 65, hitRadius: 1.5, radius: 18, dmg: 620, range: 26000, weaveRange: 2200, weaveDeg: 10, weaveFreq: 2.2, life: 85 };

const AS37_MARTEL = { key: 'martel', name: 'AS.37 Martel', lb: 1168, speed: 620, speedSea: 510, speedHigh: 650, highAlt: 6000, accel: 145, turn: 22, hp: 75, hitRadius: 1.7, radius: 22, dmg: 700, range: 28000, weaveRange: 2000, weaveDeg: 8, weaveFreq: 2.0, life: 95 };

const ROCKET_ZUNI = { key: 'zuni', name: 'LAU-10 Zuni', lb: 125, speed: 720, accel: 240, burnT: 1.2, life: 8.5, radius: 21, dmg: 440, fireInterval: 0.16, spread: 0.0075, range: 6200 };

const ROCKET_S24B = { key: 's24b', name: 'S-24B', lb: 518, speed: 430, accel: 170, burnT: 1.1, life: 8.0, radius: 28, dmg: 760, fireInterval: 0.24, spread: 0.0065, range: 5200 };

const ROCKET_SNEB68 = { key: 'sneb68', name: 'SNEB 68mm', lb: 16, speed: 690, accel: 230, burnT: 1.0, life: 8.0, radius: 15, dmg: 215, fireInterval: 0.09, spread: 0.009, range: 5200 };

const ROCKET_TYPE90 = { key: 'type90', name: 'Type 90-1', lb: 38, speed: 680, accel: 225, burnT: 1.05, life: 8.0, radius: 18, dmg: 315, fireInterval: 0.13, spread: 0.0085, range: 5400 };
const ROCKET_S5 = { key: 's5', name: 'S-5', lb: 11, speed: 620, accel: 220, burnT: 0.7, life: 7.0, radius: 12, dmg: 140, fireInterval: 0.07, spread: 0.011, range: 4000 };
const ROCKET_S13 = { key: 's13', name: 'S-13', lb: 132, speed: 650, accel: 210, burnT: 1.2, life: 8.5, radius: 20, dmg: 500, fireInterval: 0.2, spread: 0.0065, range: 5500 };
const ROCKET_S25 = { key: 's25ofm', name: 'S-25OFM', lb: 1060, speed: 450, accel: 160, burnT: 1.3, life: 8.5, radius: 38, dmg: 1100, fireInterval: 0.35, spread: 0.006, range: 5000 };

function isGen3StarterAgm(kind) { return kind === 'agm12' || kind === 'kh23' || kind === 'as30' || kind === 'walleye'; }

function isGen3StarterArm(kind) { return kind === 'agm45' || kind === 'kh25mp' || kind === 'martel'; }

const agmSpec = (p) => {
  const k = p && p.agmKind;
  if (k === 'kab500') return KAB;
  if (k === 'agm12') return AGM12;
  if (k === 'kh23') return KH23;
  if (k === 'as30') return AS30;
  if (k === 'walleye') return WALLEYE;
  if (k === 'brimstone') return BRIMSTONE;
  if (k === 'kh25mr') return KH25MR;
  if (k === 'cm400akg') return CM400AKG;
  if (k === 'hellfire') return HELLFIRE;
  if (k === 'akd10') return AKD10;
  if (k === 'ataka') return ATAKA;
  if (k === 'apkws') return APKWS;
  return AGM;
};

const SDB = {
  name: 'GBU-39 SDB', lb: 285, massKg: 129,
  deployT: 0.7, glideLD: 16.5, turn: 26, gmax: 4.5,
  minGlideSpd: 145, diveDist: 1800, terrainMargin: 85,
  hp: 65, hitRadius: 1.5, radius: 18, dmg: 560,
  samDetectMul: 0.45, ciwsInterceptMul: 0.50,
  minRange: 1200, maxCapRange: 55000, autoSnapConeDeg: 35, life: 260
};

const GBU27 = {
  name: 'GBU-27 Paveway III', lb: 2170, massKg: 984,
  deployT: 0.35, glideLD: 6.4, turn: 28, gmax: 5.0,
  minGlideSpd: 150, diveDist: 1450, terrainMargin: 55,
  hp: 105, hitRadius: 2.0, radius: 42, dmg: 1250,
  laserGuided: true, bunkerBuster: true,
  minRange: 500, maxCapRange: 19000, autoSnapConeDeg: 45, life: 165
};

const GBU31 = {
  name: 'GBU-31 JDAM', lb: 2036, massKg: 924,
  deployT: 0.4, glideLD: 5.2, turn: 24, gmax: 4.5,
  minGlideSpd: 155, diveDist: 1400, terrainMargin: 60,
  hp: 95, hitRadius: 2.0, radius: 48, dmg: 1100,
  minRange: 600, maxCapRange: 24000, autoSnapConeDeg: 45, life: 180
};

const GBU32 = {
  name: 'GBU-32 JDAM 1000lb', lb: 1013, massKg: 459,
  deployT: 0.35, glideLD: 6.0, turn: 26, gmax: 4.8,
  minGlideSpd: 150, diveDist: 1400, terrainMargin: 60,
  hp: 85, hitRadius: 1.8, radius: 37, dmg: 780,
  minRange: 550, maxCapRange: 26000, autoSnapConeDeg: 45, life: 185
};

const AASM = {
  name: 'AASM-250 Hammer', lb: 750, massKg: 340,
  deployT: 0.20, glideLD: 12.5, turn: 34, gmax: 6.5,
  rocketBoostRange: 25500, boostDur: 16.0, boostAccel: 135, maxBoostSpd: 520,
  minGlideSpd: 250, diveDist: 1800, terrainMargin: 75,
  hp: 90, hitRadius: 1.8, radius: 28, dmg: 660,
  minRange: 450, maxCapRange: 42000, autoSnapConeDeg: 55, life: 240
};

const JSOW = {
  name: 'AGM-154C JSOW', lb: 1095, massKg: 497,
  deployT: 0.55, glideLD: 15.5, turn: 24, gmax: 4.4,
  minGlideSpd: 145, diveDist: 1600, terrainMargin: 80,
  hp: 85, hitRadius: 1.9, radius: 56, dmg: 1240,
  samDetectMul: 0.45, ciwsInterceptMul: 0.55,
  minRange: 1400, maxCapRange: 64000, autoSnapConeDeg: 40, life: 280
};

const SPEAR3 = {
  name: 'MBDA SPEAR 3', lb: 200, massKg: 90,
  deployT: 0.25, glideLD: 18.0, turn: 34, gmax: 6.8,
  rocketBoostRange: 48000, boostDur: 28.0, boostAccel: 85, maxBoostSpd: 315,
  minGlideSpd: 245, diveDist: 1700, terrainMargin: 75,
  hp: 75, hitRadius: 1.4, radius: 26, dmg: 740,
  samDetectMul: 0.42, ciwsInterceptMul: 0.50,
  minRange: 700, maxCapRange: 85000, autoSnapConeDeg: 50, life: 320
};

const B61_13 = {
  name: 'B61-13', lb: 850, massKg: 385,
  deployT: 0.45, glideLD: 6.2, turn: 24, gmax: 4.6,
  minGlideSpd: 155, diveDist: 1500, terrainMargin: 65,
  hp: 140, hitRadius: 2.0, radius: 9000, shockRadius: 14500, dmg: 18000,
  isNukeGlide: true,
  minRange: 1200, maxCapRange: 28000, autoSnapConeDeg: 45, life: 210
};

const AARGM = {
  name: 'AGM-88G AARGM-ER', lb: 1030, speed: 1320, speedSea: 880, speedHigh: 1320, highAlt: 7000, accel: 320, turn: 36,
  hp: 125, radius: 26, hitRadius: 2.0, dmg: 680, range: 130000, life: 180,
  weaveRange: 4000, weaveDeg: 22, weaveFreq: 3.5
};

const GAU22_POD = {
  name: 'GAU-22/A', gun: 220, gunRate: 55, gunDmg: 12, lb: 330, stealthPenalty: 2000
};

const KH59 = { name: 'Kh-59ME', lb: 2050, accel: 40, maxMach: 0.95, machBonus: 0.8, turn: 28, burn: 160, life: 340, radius: 20, dmg: 960 };

const KH29 = { name: 'Kh-29TE', lb: 690 / LB, speed: 580, boostDur: 7.0, boostAccel: 95, glideDecel: 5.5, minGlideSpd: 260, accel: 55, turn: 28, cruiseAlt: 1500, terrainMargin: 300, climbRate: 65, lockRange: 12000, autoLockDist: 2800, seekTurn: 24, seekFov: 60, snapRange: 650, radius: 20, dmg: 880, life: 120 };

const SLAM_ER = {
  name: 'AGM-84H SLAM-ER', lb: 1488, massKg: 675, speed: 285, boostDur: 4.0, boostAccel: 65,
  glideDecel: 0, minGlideSpd: 265, accel: 58, turn: 34, cruiseAlt: 650, terrainMargin: 120, climbRate: 110,
  lockRange: 12000, autoLockDist: 0, noAutoLock: true, retargetMax: 2,
  seekTurn: 28, seekFov: 65, snapRange: 750, radius: 62, dmg: 1150, life: 210,
  hp: 95, hitRadius: 1.8, isSlamEr: true,
};
// KD-88: AGM-84H 와 같은 방식(발사 후 지도 핑 재지정 + 영상 수동 락온)으로 운용한다
const KD88 = {
  name: 'KD-88', lb: 1323, massKg: 600, speed: 270, boostDur: 4.0, boostAccel: 65,
  glideDecel: 0, minGlideSpd: 250, accel: 55, turn: 32, cruiseAlt: 650, terrainMargin: 120, climbRate: 110,
  lockRange: 12000, autoLockDist: 0, noAutoLock: true, retargetMax: 2,
  seekTurn: 28, seekFov: 65, snapRange: 750, radius: 55, dmg: 1000, life: 220,
  hp: 95, hitRadius: 1.8, isSlamEr: true, isKd88: true,
};

const KH69 = {
  name: 'Kh-69', lb: 770 / LB, speed: 320, accel: 80, turn: 38,
  terrainMargin: 110, seaSkimAlt: 30, climbRate: 160, diveDist: 3800,
  hp: 115, hitRadius: 2.0, radius: 36, dmg: 1040, life: 360,
  weaveRange: 4200, weaveYawDeg: 26, weavePitchDeg: 18, jinkInterval: [0.22, 0.48]
};

const SCALP = {
  name: 'SCALP-EG', lb: 1300 / LB, speed: 335, accel: 90, turn: 42,
  terrainMargin: 95, seaSkimAlt: 22, climbRate: 175, diveDist: 3800,
  hp: 135, hitRadius: 2.0, radius: 42, dmg: 1300, life: 400,
  weaveRange: 4400, weaveYawDeg: 28, weavePitchDeg: 20, jinkInterval: [0.20, 0.44]
};
// Kh-101 (러시아 PAK DA 시그니처 초저피탐 전략 순항미사일): 초저공 지형추적 + 극저피탐 방공망 회피 특화
const KH101 = {
  name: 'Kh-101', lb: 2400 / LB, speed: 345, accel: 92, turn: 44,
  terrainMargin: 75, seaSkimAlt: 18, climbRate: 180, diveDist: 4200,
  hp: 160, hitRadius: 1.7, radius: 46, dmg: 1450, life: 480, ciwsInterceptMul: 0.35,
  weaveRange: 4800, weaveYawDeg: 32, weavePitchDeg: 22, jinkInterval: [0.18, 0.40]
};
// YJ-21 (중국 H-20 / H-6K 시그니처 공중발사 극초음속 대함 탄도미사일): 마하 8+ 급강하 함대·항모 킬러
const YJ21 = {
  name: 'YJ-21', hp: 135, lb: 4200, speed: 2850, speedLow: 1650, decelAlt: 12000, accel: 680,
  turn: 62, cruiseAlt: 20500, diveDist: 21000, radius: 44, dmg: 2200, life: 220, isAntiShipBallistic: true
};

const MISSION2 = {
  clusters: 5, azMin: 8, azMax: 50, rangeMin: 30000, rangeMax: 52000, minSep: 8000, spacing: 15, tries: 200, minH: 150, maxSlope: 16,
  reinforce: { trigger: 2, dist: 15000, spacing: 600, mix: ['15', '27', '16', '34'] },
};

const KH31P = {
  name: 'Kh-31P', lb: 600 / LB, speed: 1000, speedSea: 680, speedHigh: 1000, highAlt: 6000, accel: 260, turn: 32,
  hp: 105, radius: 18, hitRadius: 2.2, dmg: 620, range: 110000, life: 160,
  weaveRange: 3800, weaveDeg: 20, weaveFreq: 3.2
};

const MIG31_LOADOUTS = [
  { aim120: 2, aim7: 4, aim7Type: 'r37', aim9: 2, kh31p: 0 },
  { aim120: 0, aim7: 0, aim9: 2, kh31p: 6 },
];

AIRCRAFT.mig31 = {
  key: 'mig31', name: 'MiG-31BM', desc: '초고속 요격·SEAD기 / PESA 레이더 / R-37M·Kh-31P',
  emptyLb: 48105, fuelLb: 35560,
  wetN: 68340 * LBF, dryN: 41900 * LBF,
  burnDry: (0.78 * 41900 / 3600) * 0.8, abMul: 3.6,
  S: 61.6, cd0: 0.015, k: 0.10,
  clA: 0.072 * R2D, aStall: 16 * D2R, clMax: 1.35, maxAoA: 18 * D2R, fcsAoA: 17 * D2R,
  pr: 34 * D2R, rr: 115 * D2R, yr: 18 * D2R,
  fcsG: 5.0, structG: 7.0, hp: 200, gearH: 2.2,
  gun: 260, gunName: 'Gsh-6-23M', gunRate: 150, gunDmg: 10, rwrDeg: 1.5,
  gunOverheat: { fillT: 1.5, coolT: 2.0, dmg: 120 },
  maxStt: 1, twsPenalty: 0.55,
  ammoNames: { aim120: 'R-77M', aim9: 'R-73' },
  loadouts: MIG31_LOADOUTS,
  loadouts2: MIG31_LOADOUTS,
  loadouts3: MIG31_LOADOUTS,
  loadouts4: [
    { aim120: 4, aim7: 8, aim7Type: 'r37', aim9: 4, kh31p: 0 },
    { aim120: 0, aim7: 0, aim9: 4, kh31p: 6 },
  ],
};

const MIG31K_LOADOUTS = [{ aim120: 0, aim7: 0, aim9: 0, kh47: 1 }];

AIRCRAFT.mig31k = Object.assign({}, AIRCRAFT.mig31, {
  key: 'mig31k', name: 'MiG-31K', desc: '극초음속 타격기 / Kh-47M2 1발 (레이더·공대공 무장 불가)',
  gun: 0, gunOverheat: null, noRadar: true,
  loadouts: MIG31K_LOADOUTS,
  loadouts2: MIG31K_LOADOUTS,
  loadouts3: MIG31K_LOADOUTS,
  loadouts4: MIG31K_LOADOUTS,
});

AIRCRAFT.rafale = {
  key: 'rafale', name: 'Rafale C F4', desc: '프랑스 공군 다목적 델타-카나드 / RBE2 AESA / Meteor·MICA',
  emptyLb: 22000, fuelLb: 10360,
  wetN: 33720 * LBF, dryN: 22480 * LBF,
  burnDry: (0.78 * 22480 / 3600) * 0.8, abMul: 3,
  S: 45.7, cd0: 0.018, k: 0.11,
  clA: 0.082 * R2D, aStall: 24 * D2R, clMax: 1.75, maxAoA: 32 * D2R, fcsAoA: 29 * D2R,
  pr: 60 * D2R, rr: 175 * D2R, yr: 30 * D2R,
  fcsG: 9.0, structG: 12.0, hp: 135, gearH: 1.8,
  gun: 125, gunName: 'GIAT 30/M791', gunRate: 42, gunDmg: 15, rwrDeg: 1.2,
  maxStt: 3, sttPeriphery: 4.0, twsPenalty: 0.45,
  hasIrst: true, maws: { range: 7000 },
  loadouts: [{ aim9: 2, aim9Type: 'mica_ir', aim120: 4, aim120Type: 'mica_em', aim7: 2, aim7Type: 'meteor' }],
  loadouts2: [{ bomb: 'mk84', bombs: 2, bombArms: [0.6, 0.6], aim9: 2, aim9Type: 'mica_ir', aim120: 0, aim7: 2, aim7Type: 'meteor' }],
  loadouts3: [{ ashm: 2, aim9: 2, aim9Type: 'mica_ir', aim120: 0, aim7: 2, aim7Type: 'meteor' }],
  loadouts4: [{ bomb: 'mk84', bombs: 2, bombArms: [0.6, 0.6], aim9: 4, aim9Type: 'mica_ir', aim120: 0, aim7: 4, aim7Type: 'meteor' }],
};

const RAFALE_F5_MULTI_LOADOUTS = [
  { aasm: 4, scalp: 2, aim9: 2, aim9Type: 'mica_ir', aim120: 2, aim120Type: 'mica_em', aim7: 2, aim7Type: 'meteor' },
  { scalp: 4, aasm: 2, aim9: 2, aim9Type: 'mica_ir', aim120: 2, aim120Type: 'mica_em', aim7: 2, aim7Type: 'meteor' },
  { ashm: 4, aasm: 2, aim9: 2, aim9Type: 'mica_ir', aim120: 0, aim7: 2, aim7Type: 'meteor' },
];

AIRCRAFT.rafale_f5 = Object.assign({}, AIRCRAFT.rafale, {
  key: 'rafale_f5', name: 'Rafale C F5', desc: '프랑스 공군 차세대 스탠다드 / SPECTRA MAWS · SCALP-EG · AASM',
  wetN: 36500 * LBF, dryN: 24200 * LBF,
  fcsG: 9.5, structG: 12.5, hp: 145, rwrDeg: 0.9,
  maxStt: 4, sttPeriphery: 3.2, twsPenalty: 0.35,
  maws: { range: 8000 },
  loadouts: [
    { aim9: 2, aim9Type: 'mica_ir', aim120: 4, aim120Type: 'mica_em', aim7: 4, aim7Type: 'meteor' },
    { aim9: 4, aim9Type: 'mica_ir', aim120: 4, aim120Type: 'mica_em', aim7: 2, aim7Type: 'meteor', aasm: 2 },
  ],
  loadouts2: RAFALE_F5_MULTI_LOADOUTS,
  loadouts3: [
    { ashm: 4, scalp: 2, aim9: 2, aim9Type: 'mica_ir', aim120: 2, aim120Type: 'mica_em', aim7: 2, aim7Type: 'meteor' },
    { ashm: 4, aasm: 4, aim9: 2, aim9Type: 'mica_ir', aim120: 0, aim7: 2, aim7Type: 'meteor' },
  ],
  loadouts4: [
    { aasm: 4, scalp: 2, aim9: 4, aim9Type: 'mica_ir', aim120: 2, aim120Type: 'mica_em', aim7: 4, aim7Type: 'meteor' },
    { scalp: 4, aasm: 2, aim9: 4, aim9Type: 'mica_ir', aim120: 2, aim120Type: 'mica_em', aim7: 4, aim7Type: 'meteor' },
  ],
});

const F35C_AA_BASE = [
  { aim120: 4, aim7: 0, aim9: 0, gunPod: false },
  { aim120: 4, aim7: 0, aim9: 0, gunPod: true },
];

const F35C_AA_MASTERY = [
  { aim120: 6, aim7: 0, aim9: 0, gunPod: false },
  { aim120: 6, aim7: 0, aim9: 0, gunPod: true },
];

const F35C_MULTI_LOADOUTS = [
  { gbu31: 2, aim120: 2, aim7: 0, aim9: 0, gunPod: false },
  { gbu31: 2, aim120: 2, aim7: 0, aim9: 0, gunPod: true },
  { aargm: 2, aim120: 0, aim7: 0, aim9: 0, gunPod: false },
  { aargm: 2, aim120: 0, aim7: 0, aim9: 0, gunPod: true },
];

AIRCRAFT.f35c = {
  key: 'f35c', name: 'F-35C Lightning II', desc: '함재형 스텔스 다목적기 / EO-DAS·EOTS·4타겟 STT',
  emptyLb: 34800, fuelLb: 19750,
  wetN: 52000 * LBF, dryN: 32500 * LBF, // 대추력 F135-PW-100 (ECU 보정): 넓은 날개 면적(62.1m²)을 이기고 마하 1.6까지 시원하게 돌파하도록 상향
  burnDry: (0.74 * 28000 / 3600) * 0.8, abMul: 3,
  S: 62.1, cd0: 0.013, k: 0.095,        // 내부 무장창 수납에 따른 클린 스텔스 저항력 형상 반영
  clA: 0.082 * R2D, aStall: 24 * D2R, clMax: 1.65, maxAoA: 34 * D2R, fcsAoA: 30 * D2R,
  pr: 54 * D2R, rr: 145 * D2R, yr: 28 * D2R,
  fcsG: 8.5, structG: 10.5, hp: 150, gearH: 1.9,
  gun: 0, gunName: 'GAU-22/A', gunRate: 55, gunDmg: 12, rwrDeg: 1.0,
  stealthLock: 5000, maws: { range: 7500 }, maxStt: 4, sttPeriphery: 2.8, twsPenalty: 0.30,
  hasIrst: true,
  loadouts: F35C_AA_BASE,
  loadouts2: F35C_MULTI_LOADOUTS,
  loadouts3: F35C_MULTI_LOADOUTS,
  loadouts4: F35C_MULTI_LOADOUTS,
};

const F35B_MULTI_LOADOUTS = [
  { gbu32: 2, aim120: 2, aim7: 0, aim9: 0, gunPod: false },
  { gbu32: 2, aim120: 2, aim7: 0, aim9: 0, gunPod: true },
  { bomb: 'mk83', bombs: 2, bombArms: [0.18, 0.18], aim120: 2, aim7: 0, aim9: 0, gunPod: true },
  { sdb: 8, aim120: 2, aim7: 0, aim9: 0, gunPod: false },
];

AIRCRAFT.f35b = Object.assign({}, AIRCRAFT.f35c, {
  key: 'f35b', name: 'F-35B Lightning II', desc: 'STOVL 수직·단거리 이착륙 스텔스기 (200kt 이하 전용) / EO-DAS · 1000lb GBU-32',
  emptyLb: 32300, fuelLb: 13500,
  wetN: 43000 * LBF, dryN: 28000 * LBF,
  stovlMaxN: 43800 * LBF, // 리프트 팬 + 3BSM 노즐 합산 STOVL 추력 (가벼운 상태에서는 VTOL 수직 이륙 가능, 만재+외장포드 과적 시에는 STOL 단거리 활주 필요!)
  S: 42.7, cd0: 0.014, k: 0.10,
  pr: 57 * D2R, rr: 158 * D2R, yr: 32 * D2R,
  fcsG: 7.8, structG: 10.0, hp: 145,
  hasViff: true,
  viffMode: 'STOVL_ONLY',
  viffMaxKt: 200,         // 실기 고증: 200kt 초과 시 리프트 팬 클러치·도어 인터록으로 STOVL 노즐 편향 차단 (전투 VIFF 불가)
  viffAutoRetractKt: 205, // 205kt 초과 가속 시 보호 인터록 자동 0° 복귀
  viffAngles: [0, 45, 90],
  viffRate: 40, // 노즐 및 리프트 팬 구동 각속도: 초당 40° (0°->45° 약 1.12초, 45°->90° 약 1.12초, 90°->0° 약 2.25초 동안 실제 추력 벡터가 연속 이동!)
  loadouts: F35C_AA_BASE,
  loadouts2: F35B_MULTI_LOADOUTS,
  loadouts3: F35B_MULTI_LOADOUTS,
  loadouts4: F35B_MULTI_LOADOUTS,
});

const B61_LOADOUT = [{ bomb: 'b61', bombs: 1, bombArms: [0.15], aim120: 0, aim7: 0, aim9: 0 }];

const B61_13_LOADOUT = [{ b61_13: 2, aim120: 0, aim7: 0, aim9: 0 }];

AIRCRAFT.f35c_nuke = Object.assign({}, AIRCRAFT.f35c, {
  key: 'f35c_nuke', name: 'F-35C(Nuke)', desc: '[기밀 등급: TOP SECRET] 침묵의 재 작전 사양 · 일반전 B61-13 전술핵 운용',
  gun: 0, stealthLock: 5000,
  loadouts: B61_13_LOADOUT,
  loadouts2: B61_13_LOADOUT,
  loadouts3: B61_13_LOADOUT,
  loadouts4: B61_13_LOADOUT,
});

const MISSION45 = {
  carrierPos: [0, 0, -12000],        // 남쪽 해상 PTOS 엔터프라이즈 위치 (이함 및 귀환 착함 지점)
  airfieldPos: [-11000, 0, 42000],   // 적 전방 공군기지 활주로 (발각 시 F-16V / F-15EX / F-16C 스크램블 지점)
  targetPos: [0, 0, 68000],          // 북쪽 블랙 마운틴 분지 중앙 적 후방 전략 군수·지휘 복합단지
  palStartDist: 38000,               // 목표 반경 38km 진입 시 35자리 EAM 코드 수신 및 입력 개시
  palStepWindow: 999999,             // 코드 입력 자체에는 시간제한 없음 (활성화 후 투하 제한시간만 적용)
  palDropWindow: 35,                 // 35자리 입력 완료(ARMED) 후 투하 제한시간(초) — 초과 시 실패 1회 누적
  palMaxFails: 3,                    // 3회 실패 시 신관 영구 잠금(PERMANENT LOCKOUT) -> 즉시 항모 복귀 명령
  detonationDelay: 14.0,             // B61-12 투하 후 기폭까지 카운트다운(초)
  lethalRadius: 6000,                // 기폭 순간 6km 이내 잔류 시 열선·초과압으로 즉시 폭사
  shockwaveRadius: 10500,            // 6km~10.5km 구간은 폭풍파 흔들림 및 구조 데미지
  proxScanRange: 26000,              // F-35C 특수 센서: 내 기체 주변 26km 이내의 레이더 역원뿔 빔 및 위협 링 노출
  baseDetectRange: 5200,             // 역원뿔 상단 최대 피탐 반경(m)
  coneDeg: 52,                       // 레이더 역원뿔 조사각(반각, 위로 갈수록 넓어지는 원뿔형 조사 범위)
  coneMaxH: 3800,                    // 역원뿔 기둥 최대 표시 고도(m)
  radarSites: [
    { x:  -1125, z: 13000, r: 3600, deg: 52 },
    { x:   5020, z: 14000, r: 4400, deg: 55 },
    { x:   2036, z: 15200, r: 3600, deg: 52 },
    { x:  -4167, z: 16500, r: 4400, deg: 55 },
    { x:  -1204, z: 17500, r: 3700, deg: 52 },
    { x:   2221, z: 19800, r: 3600, deg: 52 },
    { x:   5289, z: 21000, r: 4500, deg: 55 },
    { x:  -1321, z: 22000, r: 3600, deg: 52 },
    { x:   1368, z: 24200, r: 3700, deg: 52 },
    { x:  -5676, z: 25500, r: 4500, deg: 55 },
    { x:  -2977, z: 26500, r: 3700, deg: 52 },
    { x:   -624, z: 28800, r: 3600, deg: 52 },
    { x:   2091, z: 30000, r: 4500, deg: 55 },
    { x:  -4408, z: 31000, r: 3700, deg: 52 },
    { x:   -910, z: 33200, r: 3700, deg: 52 },
    { x:  -6927, z: 34500, r: 4500, deg: 55 },
    { x:  -3467, z: 35500, r: 3600, deg: 52 },
    { x:    970, z: 37800, r: 3700, deg: 52 },
    { x:   4705, z: 39000, r: 4600, deg: 55 },
    { x:  -1368, z: 40000, r: 3700, deg: 52 },
    { x:   2614, z: 42200, r: 3600, deg: 52 },
    { x:  -3687, z: 43500, r: 4600, deg: 55 },
    { x:   -523, z: 44500, r: 3700, deg: 52 },
    { x:   2652, z: 46800, r: 3700, deg: 52 },
    { x:   5535, z: 48000, r: 4500, deg: 55 },
    { x:   -880, z: 49000, r: 3600, deg: 52 },
    { x:   2479, z: 51200, r: 3700, deg: 52 },
    { x:  -3686, z: 52500, r: 4500, deg: 55 },
    { x:   -480, z: 53500, r: 3700, deg: 52 },
    { x:   3416, z: 55800, r: 3600, deg: 52 },
    { x:   6797, z: 57000, r: 4500, deg: 55 },
    { x:    460, z: 58000, r: 3700, deg: 52 },
    { x:   3636, z: 60200, r: 3700, deg: 52 },
    { x:  -3061, z: 61500, r: 4500, deg: 55 },
    { x:   -457, z: 62500, r: 3600, deg: 52 },
    { x:   1912, z: 64500, r: 3600, deg: 52 },
    { x:  -2400, z: 67500, r: 3800, deg: 52 },
    { x:   2400, z: 67500, r: 3800, deg: 52 },
  ],
};

function genEamCode35() {
  // 조작키(W, A, S, D, Q, E, V)를 완전히 제외한 알파벳 및 숫자 풀
  const chars = 'BCFGHIJKLMNOPRTUXYZ23456789';
  const segs = [];
  for (let s = 0; s < 6; s++) {
    let part = '';
    for (let i = 0; i < 5; i++) part += chars[(Math.random() * chars.length) | 0];
    segs.push(part);
  }
  return segs.join('-'); // 5*6 + 5 hyphens = 정확히 35자리 EAM 코드
}

const ALQ131 = { name: 'AN/ALQ-131', range: 15000, enemyMul: 0.80 };

const LANTIRN = { name: 'AN/AAQ-14 LANTIRN', range: 28000, gimbalDeg: 135, slewRate: 35 };

const A10_LOADOUTS = [{
  aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0,
  bomb: 'cbu87', bombs: 3, bombArms: [0.6, 0.6, 0.2],
  agm: 4
}];

AIRCRAFT.a10 = {
  key: 'a10', name: 'A-10C', desc: '중장갑 근접항공지원기 / GAU-8·CBU-87·LANTIRN',
  emptyLb: 24959, fuelLb: 11000,
  wetN: 18130 * LBF, dryN: 18130 * LBF, noAb: true,
  burnDry: (0.45 * 18130 / 3600) * 0.8, abMul: 1,
  S: 47.0, cd0: 0.030, k: 0.085,
  clA: 0.095 * R2D, aStall: 22 * D2R, clMax: 1.85, maxAoA: 26 * D2R, fcsAoA: 24 * D2R,
  pr: 48 * D2R, rr: 140 * D2R, yr: 28 * D2R,
  fcsG: 7.3, structG: 9.5, hp: 260, gearH: 1.8,
  // GAU-8/A 어벤저 30mm 컴뱃 믹스(Combat Mix): 5발 주기 중 4발은 PGU-13/B 고폭소이탄(직격 18 + 착탄지 반경 22m 광역 폭발 피해 14),
  // 5번째 1발은 PGU-14/B 열화우라늄 철갑소이탄(직격 32)으로 발사된다.
  gun: 1174, gunName: 'GAU-8/A', gunRate: 65, gunDmg: 18,
  gunMix: { cycle: 5, duDmg: 32, heiDmg: 18, splashR: 22, splashDmg: 14 },
  rwrDeg: 1.5,
  noRadar: true, hasTgp: true, alq131: true,
  loadouts: A10_LOADOUTS,
  loadouts2: A10_LOADOUTS,
  loadouts3: A10_LOADOUTS,
  loadouts4: A10_LOADOUTS,
};

const AC130_WEAPONS_SPEC = {
  halfArcDeg: 50,          // 좌현 하향 포가 기준 반각 50도 (총 100도 광각 포각 — 지면 직하방 조준 완벽 지원)
  mountDepressionDeg: 22,  // 기본 포가 자체가 좌현 아래쪽(-22도) 지면을 향하도록 하향 장착
  pylonBankDeg: 28,        // 포수 모드 / 사격 시 좌현(-P.r)이 지면을 향하도록 좌측 28도 뱅크(롤링) 유지
  slewRateDeg: 95,         // 포신 회전 속도 제한: 초당 95도
  assistConeDeg: 4.0,      // 수동 포수 시점 미세 조준보정 반경
  assistStrength: 0.42,    // 수동 조준 미세 보정 강도
  maxRange: 14000,
  sideOffset: -2.6,        // 기체 좌현(-P.r) 포구 위치 오프셋
  // 1번 슬롯: 직접 조종 모드 (PILOT FLIGHT CONTROL)
  // 2번 무장: 105mm M102 대구경 곡사포 (50발 공유, 단발 발사 후 12초 장전, 2번 재입력 또는 U키로 [HE 고폭탄 ↔ HEAT 대전차고폭탄] 탄종 즉시 전환!)
  m102_105mm: {
    slot: 2, name: '105mm M102 곡사포', shortName: '105mm M102', ammo: 50, clipSize: 1, reloadT: 12.0,
    muzzle: 1550, dmg: 320, splashR: 98, splashDmg: 450, life: 10.0, spread: 0.0018,
    shells: {
      HE: {
        key: 'HE', name: '105mm M1 고폭탄 (HE)', shortName: '105mm HE',
        dmg: 320, splashR: 98, splashDmg: 450,
        col: '#ff9a3c', desc: '광역 파편폭풍 (반경 98m · 경장갑/방공진지 +40% 추뎀 · 함선/중장갑 -65% 감쇄)'
      },
      HEAT: {
        key: 'HEAT', name: '105mm M67 대전차고폭탄 (HEAT)', shortName: '105mm HEAT',
        dmg: 960, splashR: 22, splashDmg: 140,
        col: '#55ffff', desc: '성형작약 장갑관통 (반경 22m · 함선/전차/벙커/중장갑 +35% 추뎀 · 경장갑/방공진지 -50% 감쇄)'
      }
    }
  },
  // 3번 무장: 40mm L/60 보포스 기관포 (1,200발, 5발 탄창 클립식 연사 후 5초 장전, 중구경 고폭탄 범위피해)
  bofors_40mm: {
    slot: 3, name: '40mm L/60 보포스', shortName: '40mm L/60', ammo: 1200, clipSize: 5, rate: 4.5, reloadT: 5.0,
    muzzle: 1450, dmg: 260, splashR: 34, splashDmg: 190, life: 7.5, spread: 0.0032,
  },
  // 5번 무장: 20mm M61A1 개틀링 고폭소이탄 (2,500발, 풀 연사 가능, 착탄지 고폭 범위피해)
  m61_20mm_he: {
    slot: 5, name: '20mm M61 고폭기관포', shortName: '20mm M61 HE', ammo: 2500, rate: 85,
    muzzle: 1350, dmg: 22, splashR: 20, splashDmg: 16, life: 4.5, spread: 0.0045,
  },
};

function getTargetArmorClassFor105(T) {
  if (!T) return 'NORMAL';
  if (T.armorClass === 'HEAVY') return 'HEAVY';
  if (T.armorClass === 'LIGHT') return 'LIGHT';
  if (T.kind === 'ship' || T.kind === 'silo' || T.kind === 'tank' || T.subKind === 'mbt' || T.subKind === 'bunker') return 'HEAVY';
  if (T.isSubPart) return (T.partType === 'ballast' || T.partType === 'cannonCore') ? 'HEAVY' : 'LIGHT';
  if (T.isXanxusPart) return (T.partType === 'xanxusWpn') ? 'LIGHT' : 'HEAVY';
  if (T.isChandelierPart) return (T.partType === 'chandAag') ? 'LIGHT' : 'HEAVY';
  if (T.isAasPart) return (T.partType === 'bellyCore' || T.partType === 'mainProp') ? 'HEAVY' : 'LIGHT';
  if (T.kind === 'aag' || T.kind === 'sam' || T.kind === 'apc' || T.subKind === 'truck' || T.isM6Uav || T.isSluav || T.isUav) return 'LIGHT';
  return 'NORMAL';
}

function calc105mmArmorAffinity(T, shellKey) {
  const cls = getTargetArmorClassFor105(T);
  const isHeat = shellKey === 'HEAT';
  if (isHeat) {
    if (cls === 'HEAVY') return { mul: 1.35, tag: 'HEAT CRITICAL (+35%)', cls };
    if (cls === 'LIGHT') return { mul: 0.50, tag: 'OVERPENETRATED (-50%)', cls };
    return { mul: 1.0, tag: '', cls };
  } else {
    if (cls === 'LIGHT') return { mul: 1.40, tag: 'HE FRAG BONUS (+40%)', cls };
    if (cls === 'HEAVY') return { mul: 0.35, tag: 'ARMOR RESISTED (-65%)', cls };
    return { mul: 1.0, tag: '', cls };
  }
}

const AC130_LOADOUTS = [{
  aim9: 0, aim120: 0, aim7: 0,
  ac130: true,
  c105: 50, c40: 1200, gun: 2500, cm: 150,
}];

AIRCRAFT.ac130 = {
  key: 'ac130', name: 'AC-130J Ghostrider', desc: '중무장 화력지원 건십 / 105mm·40mm·20mm HE / AI 자동 방어·노칭',
  emptyLb: 42000, fuelLb: 26000,
  wetN: 36000 * LBF, dryN: 36000 * LBF, noAb: true,
  burnDry: (0.40 * 24000 / 3600) * 0.8, abMul: 1,
  S: 162.1, cd0: 0.028, k: 0.075,
  clA: 0.098 * R2D, aStall: 22 * D2R, clMax: 1.95, maxAoA: 26 * D2R, fcsAoA: 24 * D2R,
  pr: 38 * D2R, rr: 95 * D2R, yr: 26 * D2R,
  fcsG: 5.5, structG: 8.0, hp: 420, gearH: 2.4,
  gun: 2500, gunName: '20mm M61 HE', gunRate: 85, gunDmg: 22,
  gunMix: { cycle: 1, duDmg: 22, heiDmg: 22, splashR: 20, splashDmg: 16 },
  rwrDeg: 1.0,
  noRadar: true, hasTgp: true,
  isAc130: true,
  dircm: true, dircm360: true,           // 전방위 360° DIRCM 레이저 방어
  maws: { range: 9000 },                 // 전방위 MAWS 미사일 접근 경보
  alq131: true,                          // A-10C와 동일한 상시 전자전 재밍 포드 (15km 내 적 레이더 미사일 유도력 -20%)
  cmMax: 150, cmSlots: 5, cmReload: 2.0, // 기만체 150발 탑재 & 재장전 쿨타임 2.0초 (일반 기체 10초 대비 5배 고속!)
  loadouts: AC130_LOADOUTS,
  loadouts2: AC130_LOADOUTS,
  loadouts3: AC130_LOADOUTS,
  loadouts4: AC130_LOADOUTS,
};

const SU27_AA_LOADOUTS = [
  { aim120: 2, aim120Type: 'r27et', aim7: 4, aim7Type: 'r27er', aim9: 4, aim9Type: 'r73' },
  { aim120: 0, aim7: 6, aim7Type: 'r27er', aim9: 4, aim9Type: 'r73' },
  { aim120: 2, aim120Type: 'r27et', aim7: 2, aim7Type: 'r27er', aim9: 6, aim9Type: 'r73' },
];

const SU27_AG_LOADOUTS = [
  { bomb: 'fab1500', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim120Type: 'r27et', aim7: 2, aim7Type: 'r27er', aim9: 4, aim9Type: 'r73', agm: 2, agmKind: 'kab500' },
  { kh31p: 4, aim120: 0, aim7: 2, aim7Type: 'r27er', aim9: 4, aim9Type: 'r73' },
];

const SU27_ASHM_LOADOUTS = [
  { ashm: 2, aim120: 2, aim120Type: 'r27et', aim7: 2, aim7Type: 'r27er', aim9: 4, aim9Type: 'r73' },
  { kh31p: 4, aim120: 0, aim7: 2, aim7Type: 'r27er', aim9: 4, aim9Type: 'r73' },
];

AIRCRAFT.su27 = {
  key: 'su27', name: 'Su-27S', desc: '주력 대형 제공기 / R-73·R-27ER·R-27ET·OLS-27 IRST',
  emptyLb: 36112, fuelLb: 20724,
  wetN: 55120 * LBF, dryN: 33500 * LBF,
  burnDry: (0.77 * 33500 / 3600) * 0.8, abMul: 3,
  S: 62.0, cd0: 0.0175, k: 0.105,
  clA: 0.084 * R2D, aStall: 24 * D2R, clMax: 1.65, maxAoA: 34 * D2R, fcsAoA: 30 * D2R,
  pr: 55 * D2R, rr: 145 * D2R, yr: 32 * D2R,
  fcsG: 9.0, structG: 12.0, hp: 165, gearH: 2.0,
  gun: 150, gunName: 'Gsh-30-1', gunRate: 30, gunDmgMul: 3, rwrDeg: 1.8,
  maxStt: 1, twsPenalty: 0.52, hasIrst: true,
  ammoNames: { aim7: 'R-27ER', aim9: 'R-73' },
  loadouts: SU27_AA_LOADOUTS,
  loadouts2: SU27_AG_LOADOUTS,
  loadouts3: SU27_ASHM_LOADOUTS,
  loadouts4: [
    { bomb: 'fab1500', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim120Type: 'r27et', aim7: 4, aim7Type: 'r27er', aim9: 4, aim9Type: 'r73', agm: 2, agmKind: 'kab500' },
  ],
};

const SU33_AA_LOADOUTS = [
  { aim120: 2, aim120Type: 'r27et', aim7: 4, aim7Type: 'r27er', aim9: 6 },
  { aim120: 4, aim120Type: 'r27et', aim7: 4, aim7Type: 'r27er', aim9: 4 },
  { aim120: 0, aim7: 8, aim7Type: 'r27er', aim9: 4 },
];

const SU33_AG_LOADOUTS = [
  { bomb: 'fab1500', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim120Type: 'r27et', aim7: 2, aim7Type: 'r27er', aim9: 4, agm: 4, agmKind: 'kab500' },
  { ashm: 4, aim120: 2, aim120Type: 'r27et', aim7: 2, aim7Type: 'r27er', aim9: 4 },
];

const SU33_ASHM_LOADOUTS = [
  { ashm: 4, aim120: 2, aim120Type: 'r27et', aim7: 2, aim7Type: 'r27er', aim9: 4 },
  { ashm: 2, kh31p: 2, aim120: 2, aim120Type: 'r27et', aim7: 2, aim7Type: 'r27er', aim9: 4 },
];

AIRCRAFT.su33 = {
  key: 'su33', name: 'Su-33', desc: '함상 제공·타격기(항모 착함) / 카나드·주익 확장 / R-27ET·R-27ER·R-73·S-25OFM',
  emptyLb: 40565, fuelLb: 20944,
  wetN: 56400 * LBF, dryN: 33500 * LBF,
  burnDry: (0.78 * 33500 / 3600) * 0.8, abMul: 3,
  S: 67.84, cd0: 0.0195, k: 0.102,
  clA: 0.088 * R2D, aStall: 26 * D2R, clMax: 1.82, maxAoA: 37 * D2R, fcsAoA: 33 * D2R,
  pr: 57 * D2R, rr: 138 * D2R, yr: 34 * D2R,
  fcsG: 8.0, structG: 10.5, hp: 175, gearH: 2.05,
  gun: 150, gunName: 'Gsh-30-1', gunRate: 30, gunDmgMul: 3, rwrDeg: 1.8,
  maxStt: 1, twsPenalty: 0.54, hasIrst: true,
  ammoNames: { aim7: 'R-27ER', aim9: 'R-73' },
  loadouts: SU33_AA_LOADOUTS,
  loadouts2: SU33_AG_LOADOUTS,
  loadouts3: SU33_ASHM_LOADOUTS,
  loadouts4: [
    { bomb: 'fab1500', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim120Type: 'r27et', aim7: 4, aim7Type: 'r27er', aim9: 4, agm: 4, agmKind: 'kab500' },
  ],
};

const AC_ORDER = ['f16', 'f15', 'f18', 'su27', 'rafale', 'a10', 'su24', 'mig31'];

const F16 = AIRCRAFT.f16;

const WPN = {
  // AIM-9X: 열영상(IIR) 시커 + TVC 75G 기동(연소 중 한정, 연소 종료 후 순수 공력 34G). 사전 락온 시간(lockT)에 따라 플레어 면역 누적.
  aim9: {
    name: 'AIM-9X', seek: 'IR', guid: 'APN', massKg: 85, dryMassKg: 56, propMassKg: 29, lengthM: 3.0, diaM: 0.13,
    thrustN: 2800 * LBF, burn: 6.0, gmax: 75, aeroGmax: 34, turn: 48, aeroTurn: 48, tvc: true, life: 28, minMach: 0.60,
    cdSub: 0.28, cdTrans: 0.55, cdSup: 0.32, turnLoss: 0.004, fov: 45, hmdConeDeg: 80, turnL: 150, boostT: 3.0, lb: 190,
    irccm: { type: 'IIR', fullLockT: 3.2, flareMul: 0.78, preFlareConeDeg: 2.0 },
  },
  // QAAM (고기동 공대공 미사일, 에이스 컴뱃 7·8 기준): 지속추진 + 비행거리 한도(25km, 초과 시 자폭) + 무제한 재추적.
  //  - sustain: 연료 개념이 없는 원작 방식. 추력은 cruiseMach 유지용 조절(속도 거버너)로 상시 작동하고, 수명은 시간이 아닌 비행거리(maxPathM)로 끝난다.
  //  - TVC 최대 G(gmax 62)는 부스트(boostT 4.5초) 구간에만 유효하고, 이후에는 공력 한계(aeroGmax 44)를 쓴다 (지속추진 상태의 밸런스 안전장치).
  //  - 시커: 게이트위드 IRCCM(IIR 학습 면역 없음). 재추적 중에도 플레어에 낚일 수 있고, relookT(초) 뒤 진짜 표적으로 강제 재지정(360° 인지).
  //  - 재추적 횟수 제한 없음(reattackMax 999): 비행거리 한도·지형·시선 차폐·속도 하한이 끝을 결정한다.
  //  - noIir=true(IIR 학습 HUD/램프 대상 아님) + heliLock/loalCapable로 헬기 락온·LOAL은 유지.
  qaam: {
    name: 'QAAM', seek: 'IR', guid: 'APN', massKg: 98, dryMassKg: 62, propMassKg: 36, lengthM: 3.1, diaM: 0.14,
    thrustN: 3400 * LBF, burn: 8.5, gmax: 62, aeroGmax: 44, turn: 56, aeroTurn: 52, tvc: true, life: 90, minMach: 0.55,
    cdSub: 0.25, cdTrans: 0.48, cdSup: 0.29, turnLoss: 0.003, fov: 55, gimbal: 65, hmdConeDeg: 95, turnL: 165, boostT: 4.5, lb: 215,
    lockRangeMul: 1.25,
    sustain: { cruiseMach: 2.2, tau: 1.5, maxPathM: 25000, relookT: 1.2 },
    reattackMax: 999, reattackMinSpeed: 185,
    noIir: true, heliLock: true, loalCapable: true,
    irccm: { type: 'GATEWIDTH', nearGateDeg: 1.2, farGateDeg: 6.5, nearDist: 700, farDist: 4200, maxGateDeg: 7.5, flareMul: 0.34, preFlareConeDeg: 2.2 },
  },
  // AIM-9M: TVC 없음(순수 공력 35G) + Tracking Suspension IRCCM 탑재 + 시커 짐벌 추적 한계각 42°.
  aim9m: {
    name: 'AIM-9M', seek: 'IR', guid: 'APN', massKg: 85, dryMassKg: 56, propMassKg: 29, lengthM: 3.0, diaM: 0.13,
    thrustN: 2800 * LBF, burn: 6.0, gmax: 35, aeroGmax: 35, turn: 44, aeroTurn: 44, tvc: false, life: 28, minMach: 0.60,
    cdSub: 0.28, cdTrans: 0.55, cdSup: 0.32, turnLoss: 0.004, fov: 42, hmdConeDeg: 45, turnL: 44, boostT: 0, lb: 190, noIir: true,
    irccm: { type: 'SUSPEND', suspendDur: 1.15, triggerRange: 1450, triggerProb: 0.86, flareMul: 0.45, preFlareConeDeg: 3.6 },
  },
  // AIM-9D (1965, 해군형): 냉각 시커 · 후방 위주 · 케이지드
  aim9d: {
    name: 'AIM-9D', seek: 'IR', guid: 'PN', massKg: 88.5, dryMassKg: 60.5, propMassKg: 28.0, lengthM: 2.87, diaM: 0.127,
    thrustN: 2100 * LBF, burn: 4.4, gmax: 18, aeroGmax: 18, turn: 30, aeroTurn: 30, tvc: false, life: 22, minMach: 0.50,
    cdSub: 0.32, cdTrans: 0.60, cdSup: 0.38, turnLoss: 0.007, fov: 24, hmdConeDeg: 4, turnL: 28, boostT: 0, lb: 195, noIir: true,
    rearAspectOnly: true,
    cagedOnly: true,
    lockRangeMul: 0.55,
    irccm: { type: 'NONE', flareMul: 2.0, preFlareConeDeg: 7.0 },
  },
  // AIM-9C: F-8 전용 반능동 레이더(SARH) 사이드와인더
  aim9c: {
    name: 'AIM-9C', launchRange: 16000, seek: 'SARH', guid: 'PN', massKg: 95, dryMassKg: 67, propMassKg: 28, lengthM: 2.91, diaM: 0.127,
    thrustN: 2100 * LBF, burn: 4.4, gmax: 18, turn: 26, life: 30, minMach: 0.60,
    cdSub: 0.31, cdTrans: 0.60, cdSup: 0.36, turnLoss: 0.008, fov: 24, brk: 0.95, lb: 209,
  },
  // Matra R.550 Magic 1: 후방 위주 · 급기동 단거리 IR (Magic 2 이전형)
  magic1: {
    name: 'Magic 1', seek: 'IR', guid: 'APN', massKg: 89, dryMassKg: 61, propMassKg: 28, lengthM: 2.72, diaM: 0.157,
    thrustN: 5600 * LBF, burn: 1.9, gmax: 35, aeroGmax: 35, turn: 48, aeroTurn: 46, tvc: false, life: 15, minMach: 0.60,
    cdSub: 0.31, cdTrans: 0.61, cdSup: 0.39, turnLoss: 0.006, fov: 30, hmdConeDeg: 4, turnL: 40, boostT: 0, lb: 196, noIir: true,
    rearAspectOnly: true,
    lockRangeMul: 0.50,
    irccm: { type: 'NONE', flareMul: 1.8, preFlareConeDeg: 6.0 },
  },
  // R-73: Gatewidth IRCCM + 연소 중 TVC 베인 60G(연소 종료 후 공력 30G).
  r73: {
    name: 'R-73', seek: 'IR', guid: 'APN', massKg: 105, dryMassKg: 74, propMassKg: 31, lengthM: 2.9, diaM: 0.17,
    thrustN: 2950 * LBF, burn: 5.8, gmax: 60, aeroGmax: 30, turn: 46, aeroTurn: 46, tvc: true, life: 26, minMach: 0.60,
    cdSub: 0.29, cdTrans: 0.56, cdSup: 0.33, turnLoss: 0.004, fov: 45, hmdConeDeg: 75, turnL: 145, boostT: 2.6, lb: 231, noIir: true,
    lockRangeMul: 0.78, // R-73: 기본 IR 락온 거리 감소 (12km -> 약 9.36km)
    irccm: {
      type: 'GATEWIDTH',
      nearGateDeg: 1.4,     // 근거리(800m 이내)에서 조여지는 최소 게이트 반각 (±1.4°)
      farGateDeg: 7.5,      // 발사 초기/원거리(4.5km 이상)에서의 넓은 게이트 반각 (±7.5°)
      nearDist: 800,        // 게이트가 완전히 조여지는 거리(m)
      farDist: 4500,        // 게이트 축소가 시작되는 거리(m)
      maxGateDeg: 8.5,      // 고각속도 흔들림 포함 상한
      flareMul: 0.38,
      preFlareConeDeg: 2.4,
    },
  },
  // R-74M: 다중대역 IIR/게이트 복합 시커 + 연소 중 TVC 72G(연소 종료 후 공력 33G).
  r74: {
    name: 'R-74', seek: 'IR', guid: 'APN', massKg: 105, dryMassKg: 74, propMassKg: 31, lengthM: 2.9, diaM: 0.17,
    thrustN: 3000 * LBF, burn: 6.2, gmax: 72, aeroGmax: 33, turn: 48, aeroTurn: 48, tvc: true, life: 28, minMach: 0.60,
    cdSub: 0.28, cdTrans: 0.55, cdSup: 0.32, turnLoss: 0.004, fov: 48, hmdConeDeg: 80, turnL: 150, boostT: 3.0, lb: 231,
    lockRangeMul: 1.0,
    irccm: { type: 'IIR', fullLockT: 3.2, flareMul: 0.72, gateDeg: 6.0, preFlareConeDeg: 2.0 },
  },
  // AIM-120C-5 공개: 161.5kg, 3.65m, Ø178mm, Mach4, 약90km, 40G. 추진계 수치는 보정 추정.
  aim120: {
    name: 'AIM-120C', seek: 'ARH', guid: 'APN', massKg: 161.5, dryMassKg: 115.0, propMassKg: 46.5, lengthM: 3.65, diaM: 0.178,
    // 추진: 15000N x 7.6s (총 충격량 114kN·s). 추진제 질량 = 충격량 / (Isp 250s x g) = 46.5kg, 총중량 161.5kg 고정 -> 건조 115.0kg.
    thrustN: 15000, burn: 7.6, gmax: 40, turn: 28, life: 80, minMach: 0.80,
    // fov: 25(기존 40) - 채프 인지 시야각을 좁혀, 시야각 밖 채프는 무시하게 한다(아래 chaffSeduce 참고).
    // gimbal: 33 - 능동 시커의 추적 한계각(시선 이탈 시 유도 상실/재탐색 수용각). fov와 별개다: 횡이동 표적을 요격하는 충돌 항로는 미사일 속도벡터(=시커 보어사이트)가 시선보다
    //   asin(표적횡속도/미사일속도)만큼 앞서므로(횡속 410m/s vs 850m/s = 29°) 이 각이 25°면 빔 기동 표적에 PITBULL 직후 전탄이 이탈한다(진단: 30km 6발 전부 빗나감).
    //   측정(미션 3 호위기 방어 AI 상대, 30km 사격): 25°=0/18, 28°=5/28, 30°=10/28, 40°=28/28 명중 -> 33°로 빔 기동이 일부 먹히되 정상 조준은 맞도록 절충.
    cdSub: 0.25, cdTrans: 0.53, cdSup: 0.28, turnLoss: 0.003, fov: 25, gimbal: 33, pit: 7000, lb: 356, chaffMul: 0.55, // cd 약 6~8% 완화(장거리 코스트 보존)
  },
  // AIM-7M 공개: 230kg, 3.7m, Ø200mm, Mach4, 약70km. Hercules MK-58 평균추력/추진제는 보정 추정.
  aim7: {
    name: 'AIM-7M', seek: 'SARH', guid: 'PN', massKg: 230, dryMassKg: 154, propMassKg: 76, lengthM: 3.7, diaM: 0.20,
    thrustN: 19500, boostThrustN: 33000, sustainThrustN: 15750, boostTime: 2.0, burn: 9.0, gmax: 35, turn: 35, life: 70, minMach: 0.80,
    // fov: 25(기존 40) - 시커 시야각을 좁혀, 시야각 밖 채프는 무시하게 한다(아래 chaffSeduce 참고).
    cdSub: 0.27, cdTrans: 0.55, cdSup: 0.30, turnLoss: 0.005, fov: 25, brk: 0.7, lb: 510, // cd 약 6~8% 완화(장거리 코스트 보존)
  },
  // ---------- 1~2세대 초기형 후방 전용 IR 미사일 2종 ----------
  // AIM-9B Sidewinder (1956): 초기형 후방 전용 · 영구 케이지드(Caged) 시커 — 10G 한계, 짧은 사거리, 태양·플레어 극취약
  aim9b: {
    name: 'AIM-9B', seek: 'IR', guid: 'PN', massKg: 70.4, dryMassKg: 49.0, propMassKg: 21.4, lengthM: 2.83, diaM: 0.127,
    thrustN: 1750 * LBF, burn: 2.2, gmax: 10, aeroGmax: 10, turn: 24, aeroTurn: 24, tvc: false, life: 16, minMach: 0.50,
    cdSub: 0.34, cdTrans: 0.62, cdSup: 0.40, turnLoss: 0.008, fov: 24, hmdConeDeg: 4, turnL: 22, boostT: 0, lb: 155, noIir: true,
    rearAspectOnly: true,
    cagedOnly: true,
    lockRangeMul: 0.42,
    irccm: { type: 'NONE', flareMul: 2.6, preFlareConeDeg: 9.0 },
  },
  // R-3S (K-13 / AA-2 Atoll): AIM-9B 소련 역설계판 — 후방 전용 · 영구 케이지드(Caged) 시커, 11G 한계, 플레어 취약
  r3s: {
    name: 'R-3S', seek: 'IR', guid: 'PN', massKg: 75.3, dryMassKg: 52.3, propMassKg: 23.0, lengthM: 2.84, diaM: 0.127,
    thrustN: 1800 * LBF, burn: 2.3, gmax: 11, aeroGmax: 11, turn: 25, aeroTurn: 25, tvc: false, life: 16, minMach: 0.50,
    cdSub: 0.34, cdTrans: 0.62, cdSup: 0.40, turnLoss: 0.008, fov: 25, hmdConeDeg: 4, turnL: 23, boostT: 0, lb: 166, noIir: true,
    rearAspectOnly: true,
    cagedOnly: true,
    lockRangeMul: 0.44,
    irccm: { type: 'NONE', flareMul: 2.5, preFlareConeDeg: 8.8 },
  },
  // ---------- 3세대·초기 4세대 실기 고증 신규 미사일 6종 ----------
  // R-60M (AA-8 Aphid): 초경량 단거리 전방위 IR(비-IIR), 높은 근접 기동성(30G)이지만 짧은 연소(3.8s)·짧은 시커 탐지거리·플레어 취약
  r60m: {
    name: 'R-60M', seek: 'IR', guid: 'APN', massKg: 43.5, dryMassKg: 30.5, propMassKg: 13.0, lengthM: 2.09, diaM: 0.12,
    thrustN: 1550 * LBF, burn: 3.8, gmax: 30, aeroGmax: 30, turn: 40, aeroTurn: 40, tvc: false, life: 18, minMach: 0.55,
    cdSub: 0.30, cdTrans: 0.58, cdSup: 0.35, turnLoss: 0.006, fov: 36, hmdConeDeg: 34, turnL: 38, boostT: 0, lb: 96, noIir: true,
    lockRangeMul: 0.62,
    irccm: { type: 'NONE', flareMul: 1.5, preFlareConeDeg: 5.5 },
  },
  // Matra R.550 Magic 2: 프랑스 3~4세대 초근접 전방위 IR(비-IIR) — SNPE Romeo 2.2초 초고추력 부스터(폭발적 가속)·50G 급기동·게이트위드 IRCCM, 대신 짧은 락온거리와 실사거리
  magic2: {
    name: 'Magic 2', seek: 'IR', guid: 'APN', massKg: 89, dryMassKg: 61, propMassKg: 28, lengthM: 2.75, diaM: 0.157,
    thrustN: 5950 * LBF, burn: 2.2, gmax: 50, aeroGmax: 42, turn: 54, aeroTurn: 50, tvc: false, life: 16, minMach: 0.62,
    cdSub: 0.30, cdTrans: 0.60, cdSup: 0.38, turnLoss: 0.0055, fov: 44, hmdConeDeg: 46, turnL: 52, boostT: 0, lb: 196, noIir: true,
    lockRangeMul: 0.62,
    irccm: {
      type: 'GATEWIDTH',
      nearGateDeg: 1.5,
      farGateDeg: 7.2,
      nearDist: 750,
      farDist: 4200,
      maxGateDeg: 8.2,
      flareMul: 0.36,
      preFlareConeDeg: 2.6,
    },
  },
  // PL-5E II: 중국 3~4세대 단거리 전방위 IR(비-IIR), 경량 고가속 35G·초기형 IRCCM
  pl5e: {
    name: 'PL-5E II', seek: 'IR', guid: 'APN', massKg: 83, dryMassKg: 55, propMassKg: 28, lengthM: 2.89, diaM: 0.127,
    thrustN: 2700 * LBF, burn: 5.2, gmax: 35, aeroGmax: 35, turn: 43, aeroTurn: 43, tvc: false, life: 24, minMach: 0.58,
    cdSub: 0.29, cdTrans: 0.56, cdSup: 0.33, turnLoss: 0.005, fov: 40, hmdConeDeg: 42, turnL: 42, boostT: 0, lb: 183, noIir: true,
    lockRangeMul: 0.74,
    irccm: { type: 'SUSPEND', suspendDur: 0.75, triggerRange: 1150, triggerProb: 0.68, flareMul: 0.30, preFlareConeDeg: 4.5 },
  },
  // R-3R (AA-2D Atoll-D): MiG-21bis 구형 반능동 레이더(SARH), 단거리·저기동(18G)·노치 취약
  r3r: {
    name: 'R-3R', launchRange: 8000, seek: 'SARH', guid: 'PN', massKg: 83, dryMassKg: 57, propMassKg: 26, lengthM: 3.42, diaM: 0.127,
    thrustN: 9500, burn: 5.5, gmax: 18, turn: 22, life: 32, minMach: 0.72,
    cdSub: 0.31, cdTrans: 0.60, cdSup: 0.36, turnLoss: 0.008, fov: 24, brk: 0.95, lb: 183,
  },
  // Matra R.530: Mirage IIIE 구형 중거리 반능동(SARH), 20G·중단거리
  r530: {
    name: 'Matra R.530', launchRange: 20000, seek: 'SARH', guid: 'PN', massKg: 192, dryMassKg: 132, propMassKg: 60, lengthM: 3.28, diaM: 0.263,
    thrustN: 16500, burn: 6.5, gmax: 20, turn: 24, life: 42, minMach: 0.75,
    cdSub: 0.30, cdTrans: 0.58, cdSup: 0.35, turnLoss: 0.007, fov: 25, brk: 0.90, lb: 423,
  },
  // Matra Super 530D: Mirage 2000 4세대 고속 중거리 반능동(SARH), 마하 4.5급·30G·AIM-7M급 성능
  super530d: {
    name: 'Super 530D', seek: 'SARH', guid: 'PN', massKg: 270, dryMassKg: 180, propMassKg: 90, lengthM: 3.80, diaM: 0.263,
    thrustN: 22500, boostThrustN: 36000, sustainThrustN: 17500, boostTime: 2.2, burn: 8.8, gmax: 30, turn: 32, life: 64, minMach: 0.80,
    cdSub: 0.27, cdTrans: 0.54, cdSup: 0.30, turnLoss: 0.005, fov: 25, brk: 0.65, lb: 595,
  },
  // AIM-174B Gunslinger: F/A-18E/F 슈퍼 호넷 전용 SM-6 공중발사 초장거리 AESA 능동 요격 미사일 (마하 3.5+, 200km+ 고고도 정찰기·AWACS·폭격기 요격 특화)
  aim174: {
    name: 'AIM-174B', seek: 'ARH', guid: 'APN', massKg: 860, dryMassKg: 430, propMassKg: 430, lengthM: 6.55, diaM: 0.343,
    thrustN: 46000, boostThrustN: 72000, sustainThrustN: 34000, boostTime: 4.5, burn: 18.0,
    gmax: 34, turn: 34, life: 135, minMach: 0.85,
    cdSub: 0.21, cdTrans: 0.44, cdSup: 0.19, turnLoss: 0.0038,
    pit: 24000, fov: 38, gimbal: 42, brk: 0.22, lb: 1890,
    linkGuide: true, loft: { t: 28, alt: 24000, minRange: 30000, lead: 22000 },
    launchPlus: 95000,
  },
  // ---------- 헬기 전용 단거리 공대공 자위·요격 미사일 3종 ----------
  // AIM-92 Stinger ATAS: 10.1kg 경량 공대공 스팅어 — IR/UV 2파장 로제트 스캔 시커(IRCCM), 18G, 사거리 ~6km
  stinger: {
    name: 'AIM-92 Stinger', seek: 'IR', guid: 'APN', massKg: 10.1, dryMassKg: 7.0, propMassKg: 3.1, lengthM: 1.52, diaM: 0.070,
    thrustN: 980 * LBF, burn: 2.2, gmax: 18, aeroGmax: 18, turn: 36, aeroTurn: 36, tvc: false, life: 16, minMach: 0.45,
    cdSub: 0.30, cdTrans: 0.56, cdSup: 0.34, turnLoss: 0.006, fov: 36, gimbal: 38, hmdConeDeg: 42, turnL: 36, boostT: 0, lb: 34, noIir: true,
    lockRangeMul: 0.52,
    irccm: { type: 'SUSPEND', suspendDur: 0.95, triggerRange: 1300, triggerProb: 0.82, flareMul: 0.42, preFlareConeDeg: 3.2 },
  },
  // 9K338 Igla-S (9M342): 러시아 헬기용 2파장 IR/UV 단거리 자위 미사일 — 18G, 사거리 ~6km
  igla_s: {
    name: '9K338 Igla-S', seek: 'IR', guid: 'APN', massKg: 11.7, dryMassKg: 8.1, propMassKg: 3.6, lengthM: 1.63, diaM: 0.072,
    thrustN: 1050 * LBF, burn: 2.4, gmax: 18, aeroGmax: 18, turn: 36, aeroTurn: 36, tvc: false, life: 17, minMach: 0.45,
    cdSub: 0.30, cdTrans: 0.56, cdSup: 0.34, turnLoss: 0.006, fov: 36, gimbal: 38, hmdConeDeg: 42, turnL: 36, boostT: 0, lb: 26, noIir: true,
    lockRangeMul: 0.54,
    irccm: { type: 'SUSPEND', suspendDur: 0.90, triggerRange: 1250, triggerProb: 0.80, flareMul: 0.44, preFlareConeDeg: 3.3 },
  },
  // TY-90 (천연-90): 세계 최초 헬기 공중전 전용 설계 AAM — 20kg, 20G, 3.2초 연소, 2파장 IRCCM, 사거리 ~7.5km
  ty90: {
    name: 'TY-90', seek: 'IR', guid: 'APN', massKg: 20.0, dryMassKg: 13.5, propMassKg: 6.5, lengthM: 1.86, diaM: 0.090,
    thrustN: 1450 * LBF, burn: 3.2, gmax: 20, aeroGmax: 20, turn: 40, aeroTurn: 40, tvc: false, life: 20, minMach: 0.48,
    cdSub: 0.28, cdTrans: 0.54, cdSup: 0.32, turnLoss: 0.005, fov: 40, gimbal: 44, hmdConeDeg: 48, turnL: 40, boostT: 0, lb: 44, noIir: true,
    lockRangeMul: 0.64,
    irccm: { type: 'GATEWIDTH', nearGateDeg: 1.6, farGateDeg: 7.0, nearDist: 750, farDist: 4000, maxGateDeg: 8.0, flareMul: 0.38, preFlareConeDeg: 2.8 },
  },
};

WPN.sam = { name: 'SAM', seek: 'SARH', guid: 'PN', burn: 10, acc: 180, vmax: 1000, coastDecel: 15, turn: 35, gmax: 35, life: 50, minSpd: 280, fov: 40, fuze: 20, seekerRange: 5000, terrainLook: 150, terrainMargin: 40 };

const MASTERY_UPGRADE = { aim7p: { dragMul: 0.85, burnPlus: 2, launchPlus: 10000 }, aim120d: { dragMul: 0.85, launchPlus: 10000 } };

const FT_M = 0.3048;

const AIM120D_STAGES = [[3.5, 22500], [6.5, 11500]];

function masteryVariant(base, up, over) {
  const w = Object.assign({}, base, over);
  w.cdSub = base.cdSub * up.dragMul; w.cdTrans = base.cdTrans * up.dragMul; w.cdSup = base.cdSup * up.dragMul;
  if (up.burnPlus) { w.burn = base.burn + up.burnPlus; w.propMassKg = base.propMassKg * (w.burn / base.burn); w.massKg = base.massKg + (w.propMassKg - base.propMassKg); }   // 추진시간 연장형(추력 유지, 추진제 비례 증가)
  w.launchPlus = up.launchPlus; return w;
}

// PL-11 (霹雳-11): Aspide 계열 반능동(SARH) 중거리탄. 성능은 AIM-7M 급, 질량·치수만 공개값(약 220kg · 3.69m · Ø208mm).
//  중국 트리의 무료 기본 중거리탄: PL-12/15를 해금하지 않은 기체는 PL-11로 출격한다 (techtree.js resolveTreeLoadout · pylons.js 필터)
WPN.pl11 = Object.assign({}, WPN.aim7, { name: 'PL-11', massKg: 220, dryMassKg: 147, propMassKg: 73, lengthM: 3.69, diaM: 0.208, lb: 485 });
WPN.aim7p = masteryVariant(WPN.aim7, MASTERY_UPGRADE.aim7p, {
  name: 'AIM-7P', twsLaunch: false, insCoastSarh: true, sttWarnDist: 5500, brk: 0.4,
});

WPN.r27er = {
  name: 'R-27ER', seek: 'SARH', guid: 'PN',
  massKg: 350, dryMassKg: 205, propMassKg: 145, lengthM: 4.78, diaM: 0.26,
  thrustN: 30000, boostThrustN: 44000, sustainThrustN: 24500, boostTime: 3.2, burn: 11.0,
  gmax: 35, turn: 34, life: 85, minMach: 0.80,
  cdSub: 0.22, cdTrans: 0.46, cdSup: 0.21, turnLoss: 0.0042,
  fov: 25, brk: 0.4, lb: 772,
  twsLaunch: false, insCoastSarh: true, sttWarnDist: 5500, launchPlus: 20000,
};

WPN.r27et = {
  name: 'R-27ET', seek: 'IR', guid: 'APN',
  massKg: 343, dryMassKg: 198, propMassKg: 145, lengthM: 4.50, diaM: 0.26,
  thrustN: 30000, boostThrustN: 44000, sustainThrustN: 24500, boostTime: 3.2, burn: 11.0,
  gmax: 35, turn: 34, life: 85, minMach: 0.80,
  cdSub: 0.22, cdTrans: 0.46, cdSup: 0.21, turnLoss: 0.0042,
  fov: 40, gimbal: 40, hmdConeDeg: 40, lb: 756,
  irFrontRange: 24000, irRearRange: 50000, launchPlus: 20000,
  noIir: true, noLoal: true, noDatalink: true,
  irccm: {
    type: 'GATEWIDTH',
    nearGateDeg: 1.3,
    farGateDeg: 6.5,
    nearDist: 1000,
    farDist: 6000,
    maxGateDeg: 8.0,
    flareMul: 0.36,
    preFlareConeDeg: 2.2,
  },
};

WPN.aim120d = masteryVariant(WPN.aim120, MASTERY_UPGRADE.aim120d, {
  name: 'AIM-120D', linkGuide: true, chaffMul: 0.4, pit: 11000,
  // 추진: 3.5초 22,500N 1단(부스트) + 6.5초 11,500N 2단(서스테인, 총 10초 / 충격량 153.5kN·s) -> 마하 4.1~4.3 유지
  stages: AIM120D_STAGES, burn: 10.0, thrustN: 22500, propMassKg: 62.5, dryMassKg: 99.0, massKg: 161.5,
  loft: { bands: [[30000, 0], [50000, 60000 * FT_M], [Infinity, 80000 * FT_M]], lead: 10000, climbT: AIM120D_STAGES[0][0] },
});

WPN.aim260 = {
  name: 'AIM-260 JATM', seek: 'ARH', guid: 'APN',
  massKg: 170, dryMassKg: 98, propMassKg: 72, lengthM: 3.68, diaM: 0.178,
  dualPulse: { p1Dur: 4.4, p1Thrust: 26500, p1PropKg: 43, p2Dur: 5.4, p2Thrust: 16800, p2PropKg: 29, reigniteMach: 2.1, reigniteDist: 24000, minCoastT: 1.5 },
  thrustN: 26500, burn: 9.8, gmax: 45, turn: 44, life: 145, minMach: 0.85,
  cdSub: 0.19, cdTrans: 0.39, cdSup: 0.19, turnLoss: 0.0026,
  fov: 32, gimbal: 42, pit: 15000, lb: 375, chaffMul: 0.24, linkGuide: true, launchRange: 145000,
  loft: { bands: [[28000, 0], [55000, 65000 * FT_M], [Infinity, 88000 * FT_M]], lead: 12000, climbT: 4.4 },
};

WPN.aim54 = {
  name: 'AIM-54C Phoenix', seek: 'ARH', guid: 'APN',
  massKg: 463, dryMassKg: 300, propMassKg: 163, lengthM: 4.01, diaM: 0.381,
  thrustN: 16800, burn: 27.0, gmax: 18, turn: 16, life: 165, minMach: 0.9,
  cdSub: 0.21, cdTrans: 0.43, cdSup: 0.22, turnLoss: 0.0024,
  fov: 26, gimbal: 34, pit: 18000, lb: 1020, chaffMul: 0.36, linkGuide: true, launchRange: 155000,
  loft: { t: 38, alt: 19000, lead: 12000, minRange: 30000 },
};

WPN.pl17 = {
  name: 'PL-17', seek: 'ARH', guid: 'APN',
  massKg: 430, dryMassKg: 255, propMassKg: 175, lengthM: 5.8, diaM: 0.31,
  dualPulse: { p1Dur: 7.2, p1Thrust: 44000, p1PropKg: 108, p2Dur: 6.8, p2Thrust: 23000, p2PropKg: 67, reigniteMach: 2.0, reigniteDist: 26000, minCoastT: 2.0 },
  thrustN: 44000, burn: 14.0, gmax: 32, turn: 28, life: 175, minMach: 0.95,
  cdSub: 0.20, cdTrans: 0.40, cdSup: 0.20, turnLoss: 0.0024,
  fov: 30, gimbal: 40, pit: 21000, lb: 950, chaffMul: 0.22, linkGuide: true, launchRange: 168000,
  loft: { bands: [[32000, 0], [60000, 70000 * FT_M], [Infinity, 92000 * FT_M]], lead: 14000, climbT: 7.2 },
};

WPN.darkfire = {
  name: 'Darkfire BVRAAM', seek: 'ARH', guid: 'APN',
  massKg: 168, dryMassKg: 94, propMassKg: 74, lengthM: 3.65, diaM: 0.178,
  dualPulse: { p1Dur: 4.6, p1Thrust: 28000, p1PropKg: 44, p2Dur: 5.6, p2Thrust: 18000, p2PropKg: 30, reigniteMach: 2.2, reigniteDist: 25000, minCoastT: 1.4 },
  thrustN: 28000, burn: 10.2, gmax: 48, turn: 46, life: 150, minMach: 0.85,
  cdSub: 0.18, cdTrans: 0.37, cdSup: 0.18, turnLoss: 0.0023,
  fov: 35, gimbal: 46, pit: 17000, lb: 370, chaffMul: 0.18, linkGuide: true, launchRange: 165000, regenT: 14.0,
  loft: { bands: [[28000, 0], [52000, 64000 * FT_M], [Infinity, 86000 * FT_M]], lead: 12000, climbT: 4.6 },
};

WPN.aam3 = Object.assign({}, WPN.aim9, {
  name: 'AAM-3', massKg: 91, dryMassKg: 62, propMassKg: 29, lb: 201,
  gmax: 42, aeroGmax: 42, turn: 40, aeroTurn: 40, tvc: false, boostT: 0,
  fov: 45, gimbal: 45, hmdConeDeg: 45,
  noIir: true,
  irccm: { type: 'GATEWIDTH', nearGateDeg: 1.5, farGateDeg: 6.8, nearDist: 1000, farDist: 5500, maxGateDeg: 8.5, flareMul: 0.34, preFlareConeDeg: 2.2 },
});

WPN.aam5 = Object.assign({}, WPN.iris_t || WPN.aim9, {
  name: 'AAM-5', massKg: 95, dryMassKg: 64, propMassKg: 31, lb: 209,
  gmax: 72, turn: 50, fov: 50, gimbal: 60, hmdConeDeg: 85, noIir: false, linkGuide: true,
  irccm: { type: 'IIR', fullLockT: 3.1, flareMul: 0.78, preFlareConeDeg: 2.0 },
});

WPN.aam4b = Object.assign({}, WPN.aim120d, {
  name: 'AAM-4B', massKg: 222, dryMassKg: 138, propMassKg: 84, lengthM: 3.66, diaM: 0.203, lb: 489,
  gmax: 40, turn: 38, pit: 14500, chaffMul: 0.24, linkGuide: true, launchRange: 122000,
});

WPN.r37 = {
  name: 'R-37M', seek: 'ARH', guid: 'APN', massKg: 600, dryMassKg: 366, propMassKg: 234, lengthM: 4.2, diaM: 0.38,
  dualPulse: { p1Dur: 8.0, p1Thrust: 48000, p1PropKg: 145, p2Dur: 8.0, p2Thrust: 24000, p2PropKg: 89, reigniteMach: 1.6, reigniteDist: 20000, minCoastT: 2.0 },
  thrustN: 48000, burn: 16.0, gmax: 15, turn: 12, life: 170, minMach: 1.0,
  cdSub: 0.20, cdTrans: 0.42, cdSup: 0.22, turnLoss: 0.002, fov: 25, gimbal: 33, pit: 20000, lb: 1323, chaffMul: 0.3, launchRange: 120000,
  loft: { t: 40, alt: 18000, lead: 12000, minRange: 35000 },
};

WPN.meteor = {
  name: 'Meteor', seek: 'ARH', guid: 'APN', massKg: 190, dryMassKg: 120, propMassKg: 70, lengthM: 3.65, diaM: 0.178,
  burn: 23.0, gmax: 44, turn: 34, life: 130, minMach: 0.85, nezFrac: 0.64,
  altSustain: { boostT: 3.0, boostN: 19500, sustainN0: 15800, hScale: 12500, minFrac: 0.34 },
  ductedRocket: {
    boostT: 3.0, boostN: 19500, boostPropKg: 22,
    ramPropKg: 48, maxThrustN: 15800, hScale: 12500, minFrac: 0.34,
    cruiseThrottleMin: 0.38, cruiseThrottleMax: 0.62, cruiseTargetMach: 3.4,
    terminalDist: 18000, terminalMach: 2.3, maxFuelRateKgS: 2.4,
    stallAoaDeg: 16.0, stallBaseProb: 0.025, stallMaxProb: 0.12,
    relightCooldown: 1.6, relightAoaDeg: 11.0, relightMinMach: 1.65, relightMaxAlt: 18000,
  },
  btt: {
    rollRateDeg: 420,
    yawAuthority: 0.22,
    aoaPerG: 0.58,
  },
  cdSub: 0.23, cdTrans: 0.46, cdSup: 0.24, turnLoss: 0.0022, fov: 25, gimbal: 36, pit: 12000, lb: 419, chaffMul: 0.34, launchRange: 115000,
};

WPN.mica_ir = {
  name: 'MICA IR', seek: 'IR', guid: 'APN', massKg: 112, dryMassKg: 70, propMassKg: 42, lengthM: 3.1, diaM: 0.16,
  thrustN: 3100 * LBF, burn: 8.2, gmax: 65, aeroGmax: 32, turn: 46, aeroTurn: 46, tvc: true, life: 42, minMach: 0.60,
  cdSub: 0.26, cdTrans: 0.52, cdSup: 0.30, turnLoss: 0.0035, fov: 45, hmdConeDeg: 80, turnL: 150, boostT: 3.2, lb: 247,
  loalRange: 25000, loalSeekerRange: 10000, iirFullT: 3.2,
  irccm: { type: 'IIR', fullLockT: 3.2, flareMul: 0.80, preFlareConeDeg: 2.0 },
};

WPN.mica_ir_ng = Object.assign({}, WPN.mica_ir, {
  name: 'MICA IR NG', burn: 7.5, propMassKg: 48, massKg: 112, dryMassKg: 64,
  dualPulse: { p1Dur: 4.5, p1Thrust: 15000, p1PropKg: 28, p2Dur: 3.0, p2Thrust: 13000, p2PropKg: 20, reigniteMach: 1.2, reigniteDist: 10000, minCoastT: 1.4 },
  loalRange: 30000, loalSeekerRange: 11000, iirFullT: 2.0,
  irccm: { type: 'IIR', fullLockT: 2.0, flareMul: 0.65, preFlareConeDeg: 1.8 },
});

WPN.mica_em = {
  name: 'MICA EM', seek: 'ARH', guid: 'APN', apnN: 5.5, brk: 0.45,
  massKg: 112, dryMassKg: 72, propMassKg: 40, lengthM: 3.1, diaM: 0.16,
  thrustN: 14200, burn: 6.8, gmax: 50, aeroGmax: 34, turn: 38, aeroTurn: 38, tvc: true, life: 70, minMach: 0.80,
  cdSub: 0.25, cdTrans: 0.52, cdSup: 0.28, turnLoss: 0.003, fov: 25, gimbal: 35, pit: 8000, lb: 247, chaffMul: 0.42,
  baseRange: [48000, 82000, 3.0],
};

WPN.mica_em_ng = Object.assign({}, WPN.mica_em, {
  name: 'MICA EM NG', burn: 7.5, thrustN: 17500, propMassKg: 48, dryMassKg: 64, massKg: 112,
  dualPulse: { p1Dur: 4.2, p1Thrust: 17500, p1PropKg: 29, p2Dur: 3.3, p2Thrust: 14500, p2PropKg: 19, reigniteMach: 1.2, reigniteDist: 15000, minCoastT: 1.4 },
  cdSub: WPN.mica_em.cdSub * 0.85, cdTrans: WPN.mica_em.cdTrans * 0.85, cdSup: WPN.mica_em.cdSup * 0.85,
  launchPlus: 18000, linkGuide: true, insFlyout: true, insPitRange: 8000, pit: 8000, chaffMul: 0.28, brk: 0.30, life: 85,
});

const MASTERY = { aim7: { need: 20, name: 'AIM-7P', label: 'AIM-7' }, aim120: { need: 30, name: 'AIM-120D', label: 'AIM-120' }, mica_ir: { need: 30, name: 'MICA IR NG', label: 'MICA IR' }, mica_em: { need: 30, name: 'MICA EM NG', label: 'MICA EM' }, assistFrac: 0.7 };

const MASTERY_KILLS = { aim7: 0, aim120: 0, mica_ir: 0, mica_em: 0 };

const MASTERY_CFG = { count: true };

let MASTERY_NOSAVE = false;

const masteryOn = (fam) => MASTERY_KILLS[fam] >= MASTERY[fam].need;

function masteryAll() { for (const k in MASTERY_KILLS) MASTERY_KILLS[k] = MASTERY[k].need; MASTERY_NOSAVE = true; }

function loadMastery() { 
  try { 
    const s = JSON.parse(localStorage.getItem('fs_mastery') || '{}'); 
    for (const k in MASTERY_KILLS) MASTERY_KILLS[k] = Math.max(0, +s[k] || 0); 
  } catch (e) { /* 저장소 없음(Node 등) */ } 
}

function saveMastery() { if (MASTERY_NOSAVE) return; try { localStorage.setItem('fs_mastery', JSON.stringify(MASTERY_KILLS)); } catch (e) { /* 무시 */ } }

const aim7pUnlocked = () => masteryOn('aim7'), aim120dUnlocked = () => masteryOn('aim120'), micaIrNgUnlocked = () => masteryOn('mica_ir'), micaEmNgUnlocked = () => masteryOn('mica_em');

const AC_MASTERY = {
  f16: { need: 45, name: 'F-16V', label: 'F-16C', swap: true, up: 'f16v' },
  f15: { need: 35, name: 'F-15EX', label: 'F-15C Eagle', swap: true, up: 'f15ex' },
  f18: { need: 20, name: 'EA-18G', label: 'F/A-18E', swap: false, up: 'ea18g' },   // swap:false = 카드가 사라지지 않고 U키로 토글(selAcOrder는 그대로 'f18')
  rafale: { need: 35, name: 'Rafale F5', label: 'Rafale F4', swap: true, up: 'rafale_f5' },
  a10: { need: 15, name: 'AC-130J', label: 'A-10C', swap: false, up: 'ac130' },
  su24: { need: 15, name: 'Su-34', label: 'Su-24M', swap: false, up: 'su34' },
  su34: { need: 20, name: 'Tu-22M3', label: 'Su-34', swap: false, up: 'tu22' },    // Su-34 마스터리 달성 시 Tu-22M3로 연속 토글 연동
  su27: { need: 0, masterNeed: 20, name: 'Su-33 (함상형)', label: 'Su-27SM', swap: false, up: 'su33' }, // Su-27SM <-> Su-33 함상형 (U키 즉시 전환, 합산 20킬 시 L-150 디지털 RWR 영구 교체)
  mig31: { need: 0, name: 'MiG-31K', label: 'MiG-31BM', swap: false, up: 'mig31k' }, // MiG-31BM <-> MiG-31K (U키 즉시 교체 가능)
  f35c: { need: 0, masterNeed: 15, name: 'F-35B (STOVL/VIFF)', label: 'F-35C', swap: false, up: 'f35b' }, // 15킬 마스터리 시 공대공 암람 6발 확장 + 도감(I창)에서 U키로 기밀 사양 F-35C(Nuke) 열람 가능
  su35: { need: 25, name: 'Su-35S (+R-37M x2)', label: 'Su-35S', swap: false, up: 'su35', inspectOnlyToggle: true }, // 25킬 마스터리 시 전 로드아웃 R-37M 2발 추가 탑재
  tu22: { need: 15, name: 'Tu-22M3 (L-150 RWR)', label: 'Tu-22M3', swap: false, up: 'tu22', inspectOnlyToggle: true }, // 15킬 마스터리 시 SPO-15LM -> L-150 디지털 RWR 영구 교체
  kf21: { need: 20, name: 'KF-21 Block II', label: 'KF-21 Blk I', swap: true, up: 'kf21_b2' },     // 20킬 달성 시 Block II(공대지 통합형) 영구 승급
  kf21_b2: { need: 25, name: 'KF-21 Block III', label: 'KF-21 Blk II', swap: false, up: 'kf21_b3' }, // 25킬 달성 시 U키로 Block III(5세대 스텔스 내부창) 자유 전환
};

const AC_MASTERY_KILLS = { f16: 0, f15: 0, f18: 0, su27: 0, rafale: 0, a10: 0, su24: 0, su34: 0, tu22: 0, mig31: 0, f35c: 0, su35: 0, kf21: 0, kf21_b2: 0 };

const AC_FAMILY = { f16v: 'f16', f15ex: 'f15', ea18g: 'f18', su33: 'su27', rafale_f5: 'rafale', ac130: 'a10', mig31k: 'mig31', f35b: 'f35c', f35c_nuke: 'f35c', kf21_b3: 'kf21_b2' };

const f35SixAmraamUnlocked = () => (AC_MASTERY_KILLS.f35c || 0) >= (AC_MASTERY.f35c.masterNeed || 15);

const SPO15_SPEC = {
  su27:     { fam: 'su27',     need: 20, label: 'Su-27S/Su-33',   model: 'SPO-15LM Beryoza', short: 'SPO-15' },
  su33:     { fam: 'su27',     need: 20, label: 'Su-27S/Su-33',   model: 'SPO-15LM Beryoza', short: 'SPO-15' },
  su24:     { fam: 'su24',     need: 15, label: 'Su-24M',         model: 'SPO-15LM Beryoza', short: 'SPO-15' },
  tu22:     { fam: 'tu22',     need: 15, label: 'Tu-22M3',        model: 'SPO-15LM Beryoza', short: 'SPO-15' },
  mig29smt: { fam: 'mig29smt', need: 15, label: 'MiG-29SMT',      model: 'SPO-15LM Beryoza', short: 'SPO-15' },
  mig21:    { fam: 'mig21',    need: 9999, permanentAnalog: true, label: 'MiG-21bis', model: 'SPO-10 Sirena-3M', short: 'SPO-10' },
  j7e:      { fam: 'j7e',      need: 9999, permanentAnalog: true, label: 'J-7E',      model: 'KJ-8602 아날로그',  short: 'KJ-8602' },
};

const NATIVE_L150_KEYS = { mig31: true, mig31k: true, su34: true, su35: true, su47: true, su57: true, su75: true, su25sm3: true };

function getSpo15Info(acOrKey) {
  const key = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  const spec = key ? SPO15_SPEC[key] : null;
  if (!spec) return null;
  if (spec.permanentAnalog) {
    return { key, fam: spec.fam, kills: 0, need: 0, upgraded: false, permanentAnalog: true, label: spec.label, model: spec.model, short: spec.short };
  }
  const kills = (typeof AC_MASTERY_KILLS !== 'undefined' && AC_MASTERY_KILLS[spec.fam]) || 0;
  return { key, fam: spec.fam, kills, need: spec.need, upgraded: kills >= spec.need, permanentAnalog: false, label: spec.label, model: spec.model, short: spec.short };
}

function isSpo15Active(acOrKey) {
  const info = getSpo15Info(acOrKey);
  return !!(info && !info.upgraded);
}

function isL150Upgraded(acOrKey) {
  const info = getSpo15Info(acOrKey);
  return !!(info && !info.permanentAnalog && info.upgraded);
}

const AIRCRAFT_RWR = {
  // 🇺🇸 미국
  f4e:       { type: 'WEST_ANALOG', model: 'AN/ALR-46 (아날로그 CRT)', short: 'ALR-46',   noThreatId: true, coarseAzDeg: 15, evasionTier: 1 },
  f16:       { type: 'DIGITAL',     model: 'AN/ALR-56M',               short: 'ALR-56M',  evasionTier: 3 },
  f16v:      { type: 'DIGITAL',     model: 'AN/ALQ-254 Viper Shield',  short: 'ALQ-254',  evasionTier: 4 },
  f15:       { type: 'DIGITAL',     model: 'AN/ALR-56C',               short: 'ALR-56C',  evasionTier: 3 },
  f15ex:     { type: 'DIGITAL',     model: 'AN/ALQ-250 EPAWSS',        short: 'EPAWSS',   evasionTier: 4 },
  f18:       { type: 'DIGITAL',     model: 'AN/ALR-67(V)3',            short: 'ALR-67',   evasionTier: 3 },
  f18c:      { type: 'DIGITAL',     model: 'AN/ALR-67(V)2',            short: 'ALR-67',   evasionTier: 2 },
  ea18g:     { type: 'DIGITAL',     model: 'AN/ALQ-218 EW',            short: 'ALQ-218',  evasionTier: 4 },
  a10:       { type: 'DIGITAL',     model: 'AN/ALR-69A',               short: 'ALR-69A',  evasionTier: 3 },
  ac130:     { type: 'DIGITAL',     model: 'AN/ALR-69A',               short: 'ALR-69A',  evasionTier: 3 },
  b1b:       { type: 'DIGITAL',     model: 'AN/ALQ-161A',              short: 'ALQ-161',  evasionTier: 3 },
  tu160m2:   { type: 'DIGITAL',     model: 'L-150 Pastel / Baykal',    short: 'L-150',    evasionTier: 3 },
  f35c:      { type: 'DIGITAL',     model: 'AN/ASQ-239 Barracuda',     short: 'ASQ-239',  evasionTier: 4 },
  f35b:      { type: 'DIGITAL',     model: 'AN/ASQ-239 Barracuda',     short: 'ASQ-239',  evasionTier: 4 },
  f35c_nuke: { type: 'DIGITAL',     model: 'AN/ASQ-239 Barracuda',     short: 'ASQ-239',  evasionTier: 4 },
  f22:       { type: 'DIGITAL',     model: 'AN/ALR-94',                short: 'ALR-94',   evasionTier: 4 },
  // 🇷🇺 러시아
  mig21:     { type: 'SPO15',       model: 'SPO-10 Sirena-3M (아날로그)', short: 'SPO-10', permanentAnalog: true, evasionTier: 1 },
  mig29smt:  { type: 'SPO15',       model: 'SPO-15LM Beryoza',         short: 'SPO-15',   evasionTier: 2 },
  su27:      { type: 'SPO15',       model: 'SPO-15LM Beryoza',         short: 'SPO-15',   evasionTier: 2 },
  su33:      { type: 'SPO15',       model: 'SPO-15LM Beryoza',         short: 'SPO-15',   evasionTier: 2 },
  su47:      { type: 'DIGITAL',     model: 'L-150 Pastel 디지털',       short: 'L-150',    evasionTier: 4 },
  su24:      { type: 'SPO15',       model: 'SPO-15LM Beryoza',         short: 'SPO-15',   evasionTier: 2 },
  tu22:      { type: 'SPO15',       model: 'SPO-15LM Beryoza',         short: 'SPO-15',   evasionTier: 2 },
  su25sm3:   { type: 'DIGITAL',     model: 'L-150 Pastel / Gardeniya', short: 'L-150',    evasionTier: 3 },
  su34:      { type: 'DIGITAL',     model: 'L-150-16M Pastel',         short: 'L-150',    evasionTier: 3 },
  mig31:     { type: 'DIGITAL',     model: 'L-150 Pastel',             short: 'L-150',    evasionTier: 3 },
  mig31k:    { type: 'DIGITAL',     model: 'L-150 Pastel',             short: 'L-150',    evasionTier: 3 },
  su35:      { type: 'DIGITAL',     model: 'L-150-35 Pastel / Khibiny',short: 'L-150',    evasionTier: 4 },
  su75:      { type: 'DIGITAL',     model: 'L-402 Himalayas-L',        short: 'L-402',    evasionTier: 4 },
  su57:      { type: 'DIGITAL',     model: 'L-402 Himalayas',          short: 'L-402',    evasionTier: 4 },
  // 🇰🇷 대한민국
  kf5e:      { type: 'WEST_ANALOG', model: 'AN/ALR-46 (아날로그 CRT)', short: 'ALR-46',   noThreatId: true, coarseAzDeg: 15, evasionTier: 1 },
  fa50:      { type: 'DIGITAL',     model: 'ALR-2002K',                short: 'ALR-2002', evasionTier: 3 },
  kf16u:     { type: 'DIGITAL',     model: 'AN/ALR-56M',               short: 'ALR-56M',  evasionTier: 3 },
  f15k:      { type: 'DIGITAL',     model: 'AN/ALR-56C(V)1',           short: 'ALR-56C',  evasionTier: 3 },
  f15k_upg:  { type: 'DIGITAL',     model: 'AN/ALQ-250 EPAWSS',        short: 'EPAWSS',   evasionTier: 4 },
  kf21:      { type: 'DIGITAL',     model: 'LIG EWS-21',               short: 'EWS-21',   evasionTier: 4 },
  kf21_b2:   { type: 'DIGITAL',     model: 'LIG EWS-21',               short: 'EWS-21',   evasionTier: 4 },
  kf21_b3:   { type: 'DIGITAL',     model: 'LIG EWS-21+',              short: 'EWS-21+',  evasionTier: 4 },
  // 🇪🇺 유럽
  mirage3:   { type: 'WEST_ANALOG', model: 'Thomson-CSF BF (구형 CRT)',short: 'BF RWR',   noThreatId: true, coarseAzDeg: 15, evasionTier: 1 },
  m2000:     { type: 'DIGITAL',     model: 'Thomson-CSF SERVAL',       short: 'SERVAL',   evasionTier: 3 },
  ef2000:    { type: 'DIGITAL',     model: 'Praetorian DASS',          short: 'DASS',     evasionTier: 4 },
  rafale:    { type: 'DIGITAL',     model: 'SPECTRA EW',               short: 'SPECTRA',  evasionTier: 4 },
  rafale_f5: { type: 'DIGITAL',     model: 'SPECTRA NG',               short: 'SPECTRA',  evasionTier: 4 },
  f35a_eur:  { type: 'DIGITAL',     model: 'AN/ASQ-239 Barracuda',     short: 'ASQ-239',  evasionTier: 4 },
  harrier_gr3: { type: 'WEST_ANALOG', model: 'ARI-18223 (구형 CRT)',   short: 'ARI-182',  noThreatId: true, coarseAzDeg: 15, evasionTier: 1 },
  harrier_na:  { type: 'DIGITAL',     model: 'AN/ALR-67(V)2',          short: 'ALR-67',   evasionTier: 3 },
  harrier2p:   { type: 'DIGITAL',     model: 'AN/ALR-67(V)2 디지털',   short: 'ALR-67',   evasionTier: 3 },
  jaguar:      { type: 'WEST_ANALOG', model: 'ARI-18223 (아날로그)',   short: 'ARI-182',  noThreatId: true, coarseAzDeg: 15, evasionTier: 1 },
  tornado_ids: { type: 'DIGITAL',     model: 'Sky Guardian 200',       short: 'SKYGRD',   evasionTier: 3 },
  tornado_gr4: { type: 'DIGITAL',     model: 'ARI-23284 RHWR 디지털',  short: 'RHWR',     evasionTier: 4 },
  super_etendard: { type: 'WEST_ANALOG', model: 'BF / Sherloc RWR',    short: 'SHERLOC',  noThreatId: false, coarseAzDeg: 10, evasionTier: 2 },
  // 🇺🇸 신규 미국
  a7d:         { type: 'WEST_ANALOG', model: 'AN/ALR-46 (아날로그)',   short: 'ALR-46',   noThreatId: true, coarseAzDeg: 15, evasionTier: 1 },
  f15e:        { type: 'DIGITAL',     model: 'AN/ALR-56C TEWS 디지털', short: 'ALR-56C',  evasionTier: 4 },
  f8e:         { type: 'WEST_ANALOG', model: 'AN/ALR-25 (구형 경보)',  short: 'ALR-25',   noThreatId: true, coarseAzDeg: 18, evasionTier: 1 },
  f14d:        { type: 'DIGITAL',     model: 'AN/ALR-67(V)2 디지털',   short: 'ALR-67',   evasionTier: 3 },
  a4m:         { type: 'WEST_ANALOG', model: 'AN/ALR-45F (아날로그)',  short: 'ALR-45F',  noThreatId: true, coarseAzDeg: 15, evasionTier: 1 },
  a6e:         { type: 'WEST_ANALOG', model: 'AN/ALR-67(V)1 함재',     short: 'ALR-67',   noThreatId: false, coarseAzDeg: 10, evasionTier: 2 },
  // 🇷🇺 신규 러시아
  su17m4:      { type: 'SPO15',       model: 'SPO-15LM 베료자',        short: 'SPO-15',   permanentAnalog: true, evasionTier: 1 },
  yak38m:      { type: 'SPO15',       model: 'SPO-15 베료자',          short: 'SPO-15',   permanentAnalog: true, evasionTier: 1 },
  mig29kr:     { type: 'DIGITAL',     model: 'L-150-29M 파스텔 디지털', short: 'L-150M',  evasionTier: 4 },
  // 🇨🇳 중국
  j7e:       { type: 'SPO15',       model: 'KJ-8602 (아날로그)',        short: 'KJ-8602',  permanentAnalog: true, evasionTier: 1 },
  j10a:      { type: 'DIGITAL',     model: 'KJ-8602A 디지털',           short: 'KJ-8602A', evasionTier: 3 },
  j10c:      { type: 'DIGITAL',     model: 'KJ-8602A 디지털',           short: 'KJ-8602A', evasionTier: 4 },
  j16:       { type: 'DIGITAL',     model: 'KJ-8602A / KG-600',        short: 'KJ-8602A', evasionTier: 4 },
  j20:       { type: 'DIGITAL',     model: 'J-20 통합 디지털 EW',       short: 'PLA-EW',   evasionTier: 4 },
  q5e:       { type: 'SPO15',       model: 'KJ-8602 초기형',            short: 'KJ-8602',  permanentAnalog: true, evasionTier: 1 },
  jh7a:      { type: 'DIGITAL',     model: 'KJ-8602A 전술 EW',          short: 'KJ-8602A', evasionTier: 3 },
  jh7a2:     { type: 'DIGITAL',     model: 'KJ-8602A+ 디지털 EW',       short: 'KJ-8602+', evasionTier: 4 },
  j15:       { type: 'DIGITAL',     model: 'KJ-8602A 함재 EW',          short: 'KJ-8602A', evasionTier: 3 },
  j15t:      { type: 'DIGITAL',     model: 'J-15T 디지털 통합 EW',      short: 'PLA-NEWR', evasionTier: 4 },
  // ★ 보스/가상 슈퍼플레인
  x40:       { type: 'DIGITAL',     model: 'NIGHTMARE OMNI-EW',        short: 'OMNI-EW',  evasionTier: 4 },
  cfa44:     { type: 'DIGITAL',     model: 'NOSFERATU EW',             short: 'ESM-44',   evasionTier: 4 },
  pwmk1:     { type: 'DIGITAL',     model: 'CORDIUM EW',               short: 'CRD-EW',   evasionTier: 4 },
  adfx02:    { type: 'DIGITAL',     model: 'IEPWS-02 MORGAN',          short: 'IEPWS',    evasionTier: 4 },
  // 6세대 현실 전투기·타격기 9종
  f47:       { type: 'DIGITAL',     model: 'NGAD 통합 디지털 EW',       short: 'NGAD-EW',  evasionTier: 4 },
  faxx:      { type: 'DIGITAL',     model: 'AN/ALQ-260 함재 디지털 EW', short: 'ALQ-260',  evasionTier: 4 },
  j50:       { type: 'DIGITAL',     model: 'KG-800G 광대역 디지털 EW',  short: 'KG-800G',  evasionTier: 4 },
  j36:       { type: 'DIGITAL',     model: 'KG-900X 대형 광대역 EW',    short: 'KG-900X',  evasionTier: 4 },
  pakdp:     { type: 'DIGITAL',     model: 'L-402M 히말라야 개량 EW',   short: 'L-402M',   evasionTier: 4 },
  pakda:     { type: 'DIGITAL',     model: 'L-410Z 전략 통합 디지털 EW',short: 'L-410Z',   evasionTier: 4 },
  gcap:      { type: 'DIGITAL',     model: 'ISANKE/ICS 통합 디지털 EW', short: 'ISANKE',   evasionTier: 4 },
  fcas:      { type: 'DIGITAL',     model: 'SPECTRA-NG 전투클라우드 EW',short: 'SPEC-NG',  evasionTier: 4 },
  kfxx:      { type: 'DIGITAL',     model: 'K-EW6 국산 광대역 통합 EW', short: 'K-EW6',    evasionTier: 4 },
  // 일본 항공자위대 (9)
  f4ej_kai:  { type: 'DIGITAL',     model: 'J/APR-6A 디지털 RWR',       short: 'J/APR-6A', evasionTier: 3 },
  f1_jp:     { type: 'WEST_ANALOG', model: 'J/APR-3 아날로그 RWR',      short: 'J/APR-3',  evasionTier: 2 },
  f15j:      { type: 'DIGITAL',     model: 'J/APR-4A 디지털 RWR',       short: 'J/APR-4A', evasionTier: 3 },
  f2a:       { type: 'DIGITAL',     model: 'J/ASQ-2 통합 전자전',       short: 'J/ASQ-2',  evasionTier: 4 },
  x2_jp:     { type: 'DIGITAL',     model: 'ATD-X 디지털 실증 EW',      short: 'ATD-EW',   evasionTier: 4 },
  f15jsi:    { type: 'DIGITAL',     model: 'AN/ALQ-250 EPAWSS-J',       short: 'EPAWSS-J', evasionTier: 4 },
  f35a_jp:   { type: 'DIGITAL',     model: 'AN/ASQ-239 Barracuda',      short: 'ASQ-239',  evasionTier: 4 },
  f35b_jp:   { type: 'DIGITAL',     model: 'AN/ASQ-239 Barracuda',      short: 'ASQ-239',  evasionTier: 4 },
  f3_jp:     { type: 'DIGITAL',     model: 'ISANKE-JP 차세대 통합 EW',  short: 'ISANKE-J', evasionTier: 4 },
  // 중국 전자전·폭격기 (3)
  j16d:      { type: 'DIGITAL',     model: 'KG-800/RKZ-930 전자전 RWR', short: 'RKZ-930',  evasionTier: 4 },
  h6k:       { type: 'DIGITAL',     model: 'BM/KJ-8602 전략 경보',      short: 'KJ-8602',  evasionTier: 3 },
  h20:       { type: 'DIGITAL',     model: 'KG-900S 스텔스 통합 EW',    short: 'KG-900S',  evasionTier: 4 },
  // 유럽 전자전·스웨덴 사브 (5)
  tornado_ecr:{ type: 'DIGITAL',    model: 'ELS 방사원 정밀탐지 RWR',   short: 'ELS-EW',   evasionTier: 4 },
  j35j:      { type: 'WEST_ANALOG', model: 'APP-27 아날로그 경보',      short: 'APP-27',   evasionTier: 2 },
  ja37:      { type: 'DIGITAL',     model: 'AR-770 디지털 경보',        short: 'AR-770',   evasionTier: 3 },
  gripen_c:  { type: 'DIGITAL',     model: 'BOW-21 디지털 EW',          short: 'BOW-21',   evasionTier: 4 },
  gripen_e:  { type: 'DIGITAL',     model: 'Arexis MFS-EW 광대역 EW',   short: 'AREXIS',   evasionTier: 4 },
  // 1~2세대 클래식 기체 — 실기 RWR 미탑재 (14종)
  f86f:      { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  f86f_rok:  { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  f86f_jp:   { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  f84f:      { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  f9f:       { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  fj4b:      { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  mig17f:    { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  mig19s:    { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  hunter_f6: { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  mystere4:  { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  sea_hawk:  { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  j29f:      { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  j5:        { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
  j6:        { type: 'NONE',        model: '미탑재 (NO RWR)',          short: 'NO RWR',   noRwr: true, evasionTier: 0 },
};

function getAircraftRwrSpec(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key) || 'f16';
  const base = AIRCRAFT_RWR[k] || { type: 'DIGITAL', model: 'DIGITAL RWR', short: 'RWR', evasionTier: 3 };
  if (base.type === 'SPO15' && !base.permanentAnalog && isL150Upgraded(k)) {
    return { type: 'DIGITAL', model: 'L-150 Pastel (업그레이드)', short: 'L-150', evasionTier: 4, upgradedFromSpo15: true };
  }
  return base;
}

function hasAircraftRwr(acOrKey) {
  const sp = getAircraftRwrSpec(acOrKey);
  return !(sp && (sp.type === 'NONE' || sp.noRwr));
}

function isWestAnalogRwr(acOrKey) {
  const sp = getAircraftRwrSpec(acOrKey);
  return !!(sp && sp.type === 'WEST_ANALOG');
}

function isRussianDigitalRwr(acOrKey) {
  const key = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return !!(key && (NATIVE_L150_KEYS[key] || isL150Upgraded(key)));
}

function effectiveAcKey(baseKey, toggled) {
  if (baseKey === 'su24') {
    const count = typeof toggled === 'number' ? toggled : (toggled ? 1 : 0);
    const step = count % 3;
    
    // 0단계: Su-24M
    if (step === 0) return 'su24';
    // 1단계: Su-34 (Su-24M 마스터리가 켜져 있어야 함)
    if (step === 1 && acMasteryOn('su24')) return 'su34';
    // 2단계: Tu-22M3 (Su-24M과 Su-34 마스터리가 모두 켜져 있어야 함)
    if (step === 2 && acMasteryOn('su24') && acMasteryOn('su34')) return 'tu22';
    
    return 'su24';
  }

  if (baseKey === 'f35c') {
    if (typeof toggled === 'number') {
      const st = toggled % 3;
      return st === 1 ? 'f35b' : st === 2 ? 'f35c_nuke' : 'f35c';
    }
    return toggled ? 'f35b' : 'f35c';
  }
  const M = AC_MASTERY[baseKey];
  if (M && !M.swap && toggled && acMasteryOn(baseKey)) {
    return M.up;
  }
  return baseKey;
}

const AC_MASTERY_CFG = { count: true };

let AC_MASTERY_NOSAVE = false;

const acMasteryOn = (fam) => AC_MASTERY_KILLS[fam] >= AC_MASTERY[fam].need;

function acMasteryAll() { 
  for (const k in AC_MASTERY_KILLS) {
    const M = AC_MASTERY[k];
    AC_MASTERY_KILLS[k] = M ? Math.max(M.need || 0, M.masterNeed || 0) : 0;
  }
  AC_MASTERY_NOSAVE = true; 
}

function loadAcMastery() { 
  try { 
    const s = JSON.parse(localStorage.getItem('fs_ac_mastery') || '{}'); 
    for (const k in AC_MASTERY_KILLS) AC_MASTERY_KILLS[k] = Math.max(0, +s[k] || 0); 
  } catch (e) { /* 저장소 없음(Node 등) */ } 
}

function saveAcMastery() { if (AC_MASTERY_NOSAVE) return; try { localStorage.setItem('fs_ac_mastery', JSON.stringify(AC_MASTERY_KILLS)); } catch (e) { /* 무시 */ } }

const MISSILE_DMG = {
  ir:    { escort: { kill: 0.35, frac: [0.5, 0.95] }, bomber: { kill: 0,    frac: [0.5, 0.95] } },
  radar: { escort: { kill: 0.5,  frac: [0.5, 0.95] }, bomber: { kill: 0.35, frac: [0.5, 0.95] } },
  r37:   { escort: { kill: 1,    frac: [0.5, 0.95] }, bomber: { kill: 0.8,  frac: [0.5, 0.95] } },
};

const MISSILE_DMG_STD = {
  ir:    { escort: { kill: 0.65, frac: [0.68, 0.98] }, bomber: { kill: 0.25, frac: [0.60, 0.95] } },
  radar: { escort: { kill: 0.82, frac: [0.75, 1.00] }, bomber: { kill: 0.68, frac: [0.68, 0.98] } },
  r37:   { escort: { kill: 1,    frac: [0.80, 1.00] }, bomber: { kill: 0.95, frac: [0.80, 1.00] } },
};

const MISSILE_DMG_VS_PLAYER = [15, 105];

const IR_CONE_DEG = 1.5;
// 레이더 조사각 (기체 좌표의 좌우 az · 상하 el). 고정 안테나: az = RADAR_PROFILE.azDeg || fovDeg, el = elDeg || min(fovDeg, 60)
//  가동 안테나(전자주사 + 기계 구동): 전자주사 창 ±RADAR_GIMBAL_WINDOW_DEG, 창 중심을 mech(도)까지 옮긴다 → 합산 Irbis-E ±120 · CAPTOR-E / ES-05 ±100
const RADAR_GIMBAL_WINDOW_DEG = 60;
const RADAR_SLEW_DEG_S = 60;   // 안테나 구동 속도(deg/s): O 키 순회 · 자유 시점 정렬 · STT 추종 공용
const RADAR_MECH_DRIVE_DEG = { su35: 60, su30sm2: 60, ef2000: 40, gripen_e: 40 };
// 측면 배열(고정, 항상 켜짐): 정면 조사각 밖 ~ azMax에서 탐지 · 락 거리 x rangeMul (T/R 404 / 1,514의 3/4제곱 ≈ 0.37)
const RADAR_SIDE_ARRAY = { su57: { azMax: 120, rangeMul: 0.37 } };
// 출처가 확인된 실기 조사각 [좌우 ±, 상하 ±] (근거 · 등급: docs/RADAR_SCAN_ANGLES.md). 여기 없는 기체는 RADAR_PROFILE.fovDeg 규칙을 쓴다
const RADAR_SCAN_DEG = {
  mig29smt: [85, 50], mig29kr: [85, 50],   // Zhuk-ME
  su27: [60, 55],                          // N001
  mig21: [30, 18],                         // RP-22SM
  mig25rb: [55, 45],                       // RP-25M
  f18c: [70, 60],                          // AN/APG-73
  harrier2p: [70, 60],                     // AN/APG-65
  f4e: [60, 60], xfv12a: [60, 60],         // AN/APQ-120
  rafale: [70, 60], rafale_m: [70, 60],    // RBE2 AESA
  j10c: [60, 60],                          // KLJ-7A
  jh7a: [60, 60],                          // JL-10A
};
// IR 시커 모드(P.irMode: MAN / HOLD / SCAN) 공용 상수. HOLD: 락 유지(추적 각속도 한계 초과 시 해제), SCAN: 전방 자동 탐색
const IR_TRACK_RATE_DEG = 70;      // 시커 추적 각속도 한계(deg/s). 시선(LOS) 각속도가 이를 넘는 상태가 IR_TRACK_RATE_HYST_T 지속되면 락 해제
const IR_TRACK_RATE_HYST_T = 0.15; // 한계 초과 지속 시간(초): 한 프레임 스파이크로는 해제하지 않는다
const IR_RATE_RELEASE_BLOCK_T = 1.0; // 각속도 초과로 해제한 표적을 다시 래치하지 않는 시간(초)
const IR_SCAN = { coneDeg: 20, sweepDegPerSec: 60, fovDeg: IR_CONE_DEG, minAcqT: 0.1, maxAcqT: 0.5 }; // 획득시간 = clamp(offsetDeg / sweepDegPerSec, minAcqT, maxAcqT)

const AI_IR_CONE_DEG = 15;

const R73_FLARE_MUL = 0.08;

const LOAL = { range: 15000, seekerRange: 8000 };

const LINK = { period: 0.5, radarDeg: 60, holdT: 1.5, showT: 6 };

const REACQ = { staleT: 3, sepDeg: 4, relockP: 0.35, maxRelock: 2, maxT: 20 };

const GUN_MUZZLE = 1050;

const GUN_SIGHT = { range: 2000, minRange: 80, maxTof: 2.3, holdWarn: 2.5 };

const GUN_SIGHT_VIS = { range: 800, coneDeg: 10 };

const GUN_AIM_ASSIST = { coneDeg: 4.2, maxDeflectDeg: 2.4, centerPull: 0.62 };
// 기총 기수 추종 보정: 사격(방아쇠 홀드) 중 리드 피퍼가 기수 coneDeg 이내면 기수를 피퍼 쪽으로 rate(rad/s)로 끌어당김
// (1~2세대 클래식 제트기는 gunFire의 기존 강한 정렬 보조를 그대로 사용 · 헬기/AC-130 제외)
const GUN_NOSE_ASSIST = { coneDeg: 10, rate: 0.25, gain: 3 };   // coneDeg: 작동 원뿔(도), rate: 최소 추종 각속도(rad/s), gain: 오차 비례 추종(1/s)

const RWR_ID_RANGE = 45000;

const AIRPORT = { halfX: 350, halfZ: 2400, rwStartZ: -1400 };

const SPAWN = { azDeg: 45, rangeMin: 55000, rangeMax: 75000 };

const WINGMAN = {
  stores: { aim120: 2, aim7: 0, aim9: 4, gun: 400, cm: 0 },   // 윙맨 기본 무장 (보급 시 이 값으로 복구)
  // 지상 출격(이륙 시작): 1번기(idx 0)는 플레이어 옆에서 같이 활주(편대이륙), 2·3번기는 활주로 후방에 주기해 있다가 미션 업데이트(TAKEOFF 종료) 즉시 둘이 함께 이륙.
  // parkSlots: [x, z] (활주로 +z 방향). takeoff: accel 가속(m/s²), vr 회전속도(m/s), climbDeg 상승각, climbSpd 상승 속도 상한, handoffAGL 이 고도를 넘으면 일반 AI로 전환.
  parkSlots: [[35, -1400], [-40, -1560], [40, -1560]],
  takeoff: { accel: 6, vr: 85, climbDeg: 12, climbSpd: 150, handoffAGL: 600 },
  groundRange: 25000,   // 미션 2: 지상 표적 지정 사거리 (윙맨은 기총 선회 사격으로 공격)
  count: 3, hpCap: 1, tailDeg: 60, tailRange: 10000, viewDeg: 35, viewRange: 60000, retarget: 0.5,
  slots: [[-350, -300, 40], [350, -300, 40], [0, -700, -60]], orbitR: 3500, orbitAlt: 2500,
};

const MISSION1_WAVES = {
  total: 3, retreatDelay: 90,
  w2: { range: 120000 },
  w3: { range: 180000, bombers: 2, mach0: 0.8, mach1: 2.0, rampT: 150, spacing: 700 },
};

const MISSION1_WAVES_STD = {
  total: 3, retreatDelay: 90,
  w2: { range: 135000 },
  w3: { range: 205000, bombers: 2, mach0: 0.8, mach1: 1.85, rampT: 190, spacing: 700 },
};

function getMission1WaveSpec() {
  return (typeof isHardcoreApexDiff === 'function' && isHardcoreApexDiff()) ? MISSION1_WAVES : MISSION1_WAVES_STD;
}

const LAND_LIM = { maxSink: 10, maxSpeed: 150 };

const RESUPPLY = { holdT: 4, maxSpeed: 3, repair: true };

const ENEMY_TYPES = {
  // 1~2세대 클래식 제트기 (genIdx: -1) — 기총 중심 도그파이트 · 구형 후방 IR(AIM-9B/R-3S)
  'f86':  { name: 'F-86F Sabre',  hp: 72, g: 6.2, evade: 0.12, model: 'f86f',      irSlot: 'aim9b',   bvrSlot: null,      aim120: 0, aim7: 0, aim9: 2, radarMul: 0.25, cmMul: 0.0, genIdx: -1, bloc: 'west' },
  'hnt':  { name: 'Hunter F.6',   hp: 78, g: 6.4, evade: 0.12, model: 'hunter_f6', irSlot: 'aim9b',   bvrSlot: null,      aim120: 0, aim7: 0, aim9: 2, radarMul: 0.25, cmMul: 0.0, genIdx: -1, bloc: 'west' },
  'm17':  { name: 'MiG-17F',      hp: 70, g: 6.8, evade: 0.14, model: 'mig17f',    irSlot: null,      bvrSlot: null,      aim120: 0, aim7: 0, aim9: 0, radarMul: 0.20, cmMul: 0.0, genIdx: -1, bloc: 'east' },
  'm19':  { name: 'MiG-19P',      hp: 76, g: 6.5, evade: 0.13, model: 'mig19s',    irSlot: 'r3s',     bvrSlot: null,      aim120: 0, aim7: 0, aim9: 2, radarMul: 0.30, cmMul: 0.0, genIdx: -1, bloc: 'east' },
  // 3세대 (genIdx: 0) — Fox-3 없음, Fox-1 또는 단거리 IR/기총 중심
  'f4':   { name: 'F-4E',       hp: 125, g: 6.6, evade: 0.08, model: 'f4e',     irSlot: 'aim9m',   bvrSlot: null,      aim120: 0, aim7: 2, aim9: 4, radarMul: 0.68, cmMul: 0.45, genIdx: 0, bloc: 'west' },
  'f5':   { name: 'F-5E',       hp: 88,  g: 7.2, evade: 0.14, model: 'kf5e',    irSlot: 'aim9m',   bvrSlot: null,      aim120: 0, aim7: 0, aim9: 4, radarMul: 0.55, cmMul: 0.40, genIdx: 0, bloc: 'west' },
  '21':   { name: 'MiG-21bis',  hp: 92,  g: 7.0, evade: 0.13, model: 'mig21',   irSlot: 'r60m',    bvrSlot: null,      aim120: 0, aim7: 0, aim9: 4, radarMul: 0.58, cmMul: 0.40, genIdx: 0, bloc: 'east' },
  'j7':   { name: 'J-7E',       hp: 90,  g: 7.3, evade: 0.14, model: 'j7e',     irSlot: 'pl5e',    bvrSlot: null,      aim120: 0, aim7: 0, aim9: 4, radarMul: 0.58, cmMul: 0.40, genIdx: 0, bloc: 'east' },
  'm3':   { name: 'Mirage III', hp: 100, g: 6.8, evade: 0.11, model: 'mirage3', irSlot: 'magic1',  bvrSlot: 'r530',    aim120: 0, aim7: 2, aim9: 2, radarMul: 0.64, cmMul: 0.45, genIdx: 0, bloc: 'west' },
  // 4세대 (genIdx: 1) — 초기/중기 4세대 전투기
  '16':   { name: 'F-16',       hp: 100, g: 8.0, evade: 0.18, model: 'f16',     irSlot: 'aim9',    bvrSlot: null,      aim120: 2, aim7: 0, aim9: 4, radarMul: 0.92, cmMul: 0.85, genIdx: 1, bloc: 'west' },
  '15':   { name: 'F-15',       hp: 170, g: 8.0, evade: 0.10, model: 'f15',     irSlot: 'aim9',    bvrSlot: null,      aim120: 2, aim7: 0, aim9: 4, radarMul: 1.00, cmMul: 0.90, genIdx: 1, bloc: 'west' },
  '18':   { name: 'F/A-18',     hp: 150, g: 6.5, evade: 0.14, model: 'f18',     irSlot: 'aim9',    bvrSlot: null,      aim120: 2, aim7: 0, aim9: 4, radarMul: 0.95, cmMul: 0.90, genIdx: 1, bloc: 'west' },
  '27':   { name: 'Su-27',      hp: 165, g: 8.5, evade: 0.16, model: 'su27',    irSlot: 'r73',     bvrSlot: 'r27er',   aim120: 0, aim7: 2, aim9: 4, radarMul: 0.95, cmMul: 0.90, genIdx: 1, bloc: 'east' },
  '29':   { name: 'MiG-29SMT',  hp: 125, g: 8.3, evade: 0.17, model: 'mig29smt',irSlot: 'r73',     bvrSlot: 'r77_1',   aim120: 2, aim7: 0, aim9: 4, radarMul: 0.88, cmMul: 0.80, genIdx: 1, bloc: 'east' },
  '33':   { name: 'Su-33',      hp: 175, g: 8.0, evade: 0.15, model: 'su33',    irSlot: 'r73',     bvrSlot: 'r27er',   aim120: 0, aim7: 2, aim9: 4, radarMul: 0.95, cmMul: 0.90, genIdx: 1, bloc: 'east' },
  '31':   { name: 'MiG-31',     hp: 200, g: 5.5, evade: 0.08, model: 'mig31',   irSlot: 'r73',     bvrSlot: 'r77_1',   aim120: 2, aim7: 0, aim9: 4, radarMul: 1.15, cmMul: 0.90, genIdx: 1, bloc: 'east' },
  'm2':   { name: 'Mirage 2000',hp: 120, g: 8.2, evade: 0.17, model: 'm2000',   irSlot: 'mica_ir', bvrSlot: 'mica_em', aim120: 2, aim7: 0, aim9: 4, radarMul: 0.92, cmMul: 0.85, genIdx: 1, bloc: 'west' },
  'j10':  { name: 'J-10C',      hp: 130, g: 8.4, evade: 0.18, model: 'j10c',    irSlot: 'pl10',    bvrSlot: 'pl12',    aim120: 2, aim7: 0, aim9: 4, radarMul: 0.98, cmMul: 0.90, genIdx: 2, bloc: 'east' },
  'j10a': { name: 'J-10A',      hp: 125, g: 8.3, evade: 0.15, model: 'j10a',    irSlot: 'pl5e',    bvrSlot: 'pl12',    aim120: 2, aim7: 0, aim9: 4, radarMul: 0.85, cmMul: 0.85, genIdx: 1, bloc: 'east' },
  // 4.5세대 (genIdx: 2) — AESA·장거리 ARH·고기동
  '34':   { name: 'Su-34',      hp: 185, g: 7.0, evade: 0.11, model: 'su34',    irSlot: 'r73',     bvrSlot: 'r77m',    aim120: 3, aim7: 0, aim9: 4, radarMul: 1.12, cmMul: 1.05, genIdx: 2, bloc: 'east' },
  '16v':  { name: 'F-16V',      hp: 125, g: 8.8, evade: 0.21, model: 'f16v',    irSlot: 'aim9',    bvrSlot: 'aim120d', aim120: 4, aim7: 0, aim9: 4, radarMul: 1.15, cmMul: 1.05, genIdx: 2, bloc: 'west' },
  '15x':  { name: 'F-15EX',     hp: 195, g: 8.6, evade: 0.14, model: 'f15ex',   irSlot: 'aim9',    bvrSlot: 'aim120d', aim120: 4, aim7: 0, aim9: 4, radarMul: 1.18, cmMul: 1.10, genIdx: 2, bloc: 'west' },
  'ef':   { name: 'EF2000',     hp: 155, g: 9.0, evade: 0.20, model: 'ef2000',  irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 4, aim7: 0, aim9: 4, radarMul: 1.16, cmMul: 1.10, genIdx: 2, bloc: 'west' },
  'rf':   { name: 'Rafale F4',  hp: 150, g: 8.8, evade: 0.20, model: 'rafale',  irSlot: 'mica_ir', bvrSlot: 'meteor',  aim120: 4, aim7: 0, aim9: 4, radarMul: 1.15, cmMul: 1.10, genIdx: 2, bloc: 'west' },
  'j16':  { name: 'J-16',       hp: 190, g: 8.5, evade: 0.16, model: 'j16',     irSlot: 'pl10',    bvrSlot: 'pl15',    aim120: 4, aim7: 0, aim9: 4, radarMul: 1.18, cmMul: 1.10, genIdx: 2, bloc: 'east' },
  '47':   { name: 'Su-47',      hp: 175, g: 9.2, evade: 0.21, model: 'su47',    irSlot: 'r74',     bvrSlot: 'r77m',    aim120: 4, aim7: 0, aim9: 4, radarMul: 1.16, cmMul: 1.10, genIdx: 2, genNum: 4.5, bloc: 'east', family: 'su47' },
  'k21':  { name: 'KF-21',      hp: 165, g: 8.8, evade: 0.19, model: 'kf21',    irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 4, aim7: 0, aim9: 4, radarMul: 1.16, cmMul: 1.10, genIdx: 2, bloc: 'west' },
  // 5세대 (genIdx: 3) — 스텔스 RCS·최신 BVR·HMD IR (5세대 기준 락온 6,000~8,000m / 동적 RWS 10~16km)
  '35':   { name: 'F-35A',      hp: 175, g: 8.8, evade: 0.20, model: 'f35a_eur',irSlot: 'aim9',    bvrSlot: 'aim120d', aim120: 4, aim7: 0, aim9: 4, radarMul: 1.24, cmMul: 1.20, stealthLock: 7000, genIdx: 3, genNum: 5.0, bloc: 'west', family: 'f35' },
  '35c':  { name: 'F-35C',      hp: 180, g: 8.7, evade: 0.19, model: 'f35c',    irSlot: 'aim9',    bvrSlot: 'aim120d', aim120: 4, aim7: 0, aim9: 4, radarMul: 1.24, cmMul: 1.20, stealthLock: 7200, genIdx: 3, genNum: 5.0, bloc: 'west', family: 'f35' },
  '22s':  { name: 'F-22A',      hp: 195, g: 9.2, evade: 0.21, model: 'f22',     irSlot: 'aim9',    bvrSlot: 'aim120d', aim120: 4, aim7: 0, aim9: 4, radarMul: 1.28, cmMul: 1.22, stealthLock: 6200, genIdx: 3, genNum: 5.0, bloc: 'west', family: 'f22' },
  '75':   { name: 'Su-75',      hp: 170, g: 9.0, evade: 0.21, model: 'su75',    irSlot: 'r74',     bvrSlot: 'r77m',    aim120: 4, aim7: 0, aim9: 4, radarMul: 1.22, cmMul: 1.20, stealthLock: 7800, genIdx: 3, genNum: 5.0, bloc: 'east', family: 'su75' },
  'j20':  { name: 'J-20',       hp: 195, g: 8.9, evade: 0.20, model: 'j20',     irSlot: 'pl10',    bvrSlot: 'pl15',    aim120: 4, aim7: 0, aim9: 4, radarMul: 1.26, cmMul: 1.20, stealthLock: 7400, genIdx: 3, genNum: 5.0, bloc: 'east', family: 'j20' },
  '57s':  { name: 'Su-57',      hp: 200, g: 9.2, evade: 0.21, model: 'su57',    irSlot: 'r74',     bvrSlot: 'r77m',    aim120: 4, aim7: 0, aim9: 4, radarMul: 1.27, cmMul: 1.22, stealthLock: 7800, genIdx: 3, genNum: 5.0, bloc: 'east', family: 'su57' },
  'k21b3':{ name: 'KF-21 B3',   hp: 185, g: 9.1, evade: 0.21, model: 'kf21_b3', irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 4, aim7: 0, aim9: 4, radarMul: 1.24, cmMul: 1.20, stealthLock: 7600, genIdx: 3, genNum: 5.0, bloc: 'west', family: 'kf21' },
  // 6세대 (genIdx: 4) — 현실 6세대 9종 (6세대 기준 락온 4,500~6,000m / 동적 RWS 8~12km)
  'f47':  { name: 'F-47 NGAD',  hp: 215, g: 9.8, evade: 0.23, model: 'f47',     irSlot: 'aim9',    bvrSlot: 'aim260',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.38, cmMul: 1.32, stealth: true, stealthLock: 4800, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'f47' },
  'fx':   { name: 'F/A-XX',     hp: 215, g: 9.6, evade: 0.22, model: 'faxx',    irSlot: 'aim9',    bvrSlot: 'aim260',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.37, cmMul: 1.32, stealth: true, stealthLock: 5000, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'faxx' },
  'gc':   { name: 'GCAP Tempest',hp: 215, g: 9.6, evade: 0.22, model: 'gcap',    irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.36, cmMul: 1.30, stealth: true, stealthLock: 5200, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'gcap' },
  'fc':   { name: 'FCAS NGF',   hp: 210, g: 9.7, evade: 0.23, model: 'fcas',    irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.36, cmMul: 1.31, stealth: true, stealthLock: 5200, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'fcas' },
  'kx':   { name: 'KF-XX',      hp: 210, g: 9.6, evade: 0.22, model: 'kfxx',    irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.35, cmMul: 1.30, stealth: true, stealthLock: 5400, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'kfxx' },
  'j50':  { name: 'J-50',       hp: 210, g: 9.7, evade: 0.23, model: 'j50',     irSlot: 'pl10',    bvrSlot: 'pl17',    aim120: 5, aim7: 0, aim9: 4, radarMul: 1.36, cmMul: 1.30, stealth: true, stealthLock: 5000, genIdx: 4, genNum: 6.0, bloc: 'east', family: 'j50' },
  'j36':  { name: 'J-36',       hp: 235, g: 9.1, evade: 0.20, model: 'j36',     irSlot: 'pl10',    bvrSlot: 'pl17',    aim120: 6, aim7: 0, aim9: 4, radarMul: 1.40, cmMul: 1.32, stealth: true, stealthLock: 5200, genIdx: 4, genNum: 6.0, bloc: 'east', family: 'j36' },
  'pd':   { name: 'PAK-DP',     hp: 225, g: 9.5, evade: 0.21, model: 'pakdp',   irSlot: 'r74',     bvrSlot: 'r37',     aim120: 5, aim7: 0, aim9: 4, radarMul: 1.40, cmMul: 1.32, stealth: true, stealthLock: 5800, genIdx: 4, genNum: 6.0, bloc: 'east', family: 'pakdp' },
  'pda':  { name: 'PAK-DA',     hp: 265, g: 6.8, evade: 0.16, model: 'pakda',   irSlot: 'r74',     bvrSlot: 'r37',     aim120: 4, aim7: 0, aim9: 2, radarMul: 1.38, cmMul: 1.36, stealth: true, stealthLock: 4600, genIdx: 4, genNum: 6.0, bloc: 'east', family: 'pakda' },
  'f3':   { name: 'F-3',        hp: 215, g: 9.7, evade: 0.23, model: 'f3_jp',   irSlot: 'aam5',    bvrSlot: 'meteor',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.37, cmMul: 1.32, stealth: true, stealthLock: 5100, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'f3_jp' },
  'f2a':  { name: 'F-2A',       hp: 155, g: 8.8, evade: 0.19, model: 'f2a',     irSlot: 'aam5',    bvrSlot: 'aam4b',   aim120: 4, aim7: 0, aim9: 4, radarMul: 1.15, cmMul: 1.10, genIdx: 2, bloc: 'west' },
  'grpe': { name: 'JAS 39E',    hp: 162, g: 9.0, evade: 0.21, model: 'gripen_e',irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 4, aim7: 0, aim9: 4, radarMul: 1.20, cmMul: 1.16, genIdx: 2, bloc: 'west' },
};

const ENEMY_BOMBER_TIERS = {
  0: {
    tier: 0,
    label: '2차대전·초기냉전 폭격기 (1~2세대)',
    std:  { name: 'Tu-4 / B-29 프로펠러 폭격기', short: 'Tu-4',    hp: 105, spd: 145, gunRange: 1100, gunCd: 0.11, cm: 0,  col: [132, 136, 128], scale: [3.0, 2.0, 3.2],   model: null },
    fast: { name: 'Il-28 초기 제트 폭격기',      short: 'Il-28',   hp: 115, mach0: 0.62, mach1: 0.78, rampT: 220, gunRange: 1150, gunCd: 0.10, cm: 0, col: [118, 122, 118], scale: [2.4, 1.7, 2.5], model: null },
  },
  1: {
    tier: 1,
    label: '구세대 폭격기 (3~4세대)',
    std:  { name: 'Tu-16/95 구세대 폭격기',    short: 'Tu-16',   hp: 135, spd: 205, gunRange: 1450, gunCd: 0.085, cm: 0,  col: [92, 98, 84],    scale: [3.1, 2.1, 3.4],   model: null },
    fast: { name: 'Tu-22M 초기형 고속폭격기',  short: 'Tu-22M',  hp: 150, mach0: 0.76, mach1: 1.45, rampT: 210, gunRange: 1550, gunCd: 0.075, cm: 0, col: [104, 108, 102], scale: [1.55, 1.45, 1.65], model: 'tu22' },
  },
  2: {
    tier: 2,
    label: '현대·차세대 폭격기 (4.5~5세대)',
    std:  { name: 'Tu-160 현대 전략폭격기',    short: 'Tu-160',  hp: 195, spd: 255, gunRange: 1900, gunCd: 0.055, cm: 8,  col: [148, 154, 164], scale: [1.65, 1.55, 1.85], model: 'tu22' },
    fast: { name: 'Tu-160M2 차세대 고속폭격기',short: 'Tu-160M2',hp: 215, mach0: 0.90, mach1: 2.05, rampT: 155, gunRange: 1950, gunCd: 0.050, cm: 12, stealthLock: 38000, col: [66, 72, 82], scale: [1.65, 1.55, 1.85], model: 'b1b' },
  },
};

const ENEMY_SAM_TIERS = {
  0: {
    tier: 0,
    label: '2차대전 고사포망 (SAM 없음 · 88mm Flak)',
    noSam: true,
    hpMul: 0.65,
    searchRangeMul: 0.0, lockRangeMul: 0.0,
    lockTimeMul: 9.9, reloadMul: 9.9, minAGL: 9999,
    msl: { name: 'NONE', vmaxMul: 0.5, accMul: 0.5, gmaxMul: 0.5, turnMul: 0.5, lifeMul: 0.5 },
  },
  1: {
    tier: 1,
    label: '구세대 방공 (SA-6 Kub)',
    hpMul: 0.85,
    searchRangeMul: 0.72, lockRangeMul: 0.72,
    lockTimeMul: 1.30, reloadMul: 1.25, minAGL: 85,
    msl: { name: 'SA-6 (2K12)', vmaxMul: 0.82, accMul: 0.82, gmaxMul: 0.78, turnMul: 0.80, lifeMul: 0.85 },
  },
  2: {
    tier: 2,
    label: '현대 방공 (S-300 / Patriot)',
    hpMul: 1.15,
    searchRangeMul: 1.12, lockRangeMul: 1.12,
    lockTimeMul: 0.85, reloadMul: 0.90, minAGL: 38,
    msl: { name: 'S-300 (48N6)', vmaxMul: 1.10, accMul: 1.12, gmaxMul: 1.12, turnMul: 1.12, lifeMul: 1.10 },
  },
};

const ENEMY_AAG_TIERS = {
  0: { tier: 0, label: '2차대전 40mm/88mm 대공포', hpMul: 0.65, rangeMul: 0.70, rateMul: 0.68, sigmaMul: 1.55, dmgMul: 0.70 },
  1: { tier: 1, label: '구형 대공포 (광학 사통)', hpMul: 0.85, rangeMul: 0.82, rateMul: 0.80, sigmaMul: 1.35, dmgMul: 0.85 },
  2: { tier: 2, label: '현대 레이더 대공포',       hpMul: 1.10, rangeMul: 1.12, rateMul: 1.12, sigmaMul: 0.82, dmgMul: 1.05 },
};

const ENEMY_SHIP_TIERS = {
  0: {
    tier: 0,
    label: '2차대전 함대 (전함·순양함·구축함 · 대공포 전용)',
    ww2Fleet: true,
    noSam: true,
    noEssm: true,
    hpMul: 0.55,
    samName: 'NONE', essmName: 'NONE',
    samRangeMul: 0.0, samLockTimeMul: 9.9, samReloadMul: 9.9, samSalvoCap: 0,
    samVmaxMul: 0.5, samGmaxMul: 0.5, samTurnMul: 0.5,
    essmRangeMul: 0.0, essmLockTimeMul: 9.9, essmReloadMul: 9.9,
    essmVmaxMul: 0.5, essmGmaxMul: 0.5,
    ciwsRangeMul: 0.72, ciwsRateMul: 0.58, ciwsSigmaMul: 1.65,
  },
  1: {
    tier: 1,
    label: '냉전 함대 (SM-1 · 구형 CIWS)',
    hpMul: 0.80,
    samName: 'SM-1MR', essmName: 'RIM-7 Sea Sparrow',
    samRangeMul: 0.68, samLockTimeMul: 1.30, samReloadMul: 1.25, samSalvoCap: 2,
    samVmaxMul: 0.82, samGmaxMul: 0.78, samTurnMul: 0.80,
    essmRangeMul: 0.75, essmLockTimeMul: 1.30, essmReloadMul: 1.20,
    essmVmaxMul: 0.85, essmGmaxMul: 0.80,
    ciwsRangeMul: 0.82, ciwsRateMul: 0.78, ciwsSigmaMul: 1.30,
  },
  2: {
    tier: 2,
    label: '현대 이지스 함대 (SM-2ER · ESSM)',
    hpMul: 1.05,
    samName: 'SM-2ER', essmName: 'RIM-162 ESSM',
    samRangeMul: 1.05, samLockTimeMul: 0.92, samReloadMul: 0.92, samSalvoCap: 3,
    samVmaxMul: 1.06, samGmaxMul: 1.06, samTurnMul: 1.06,
    essmRangeMul: 1.05, essmLockTimeMul: 0.92, essmReloadMul: 0.92,
    essmVmaxMul: 1.05, essmGmaxMul: 1.05,
    ciwsRangeMul: 1.05, ciwsRateMul: 1.05, ciwsSigmaMul: 0.92,
  },
};

const _eraProfileCache = { sam: {}, aag: {}, ship: {} };

function resolveEraTierForWorld(W) {
  if (typeof TECH_TREE_CFG === 'undefined' || !TECH_TREE_CFG.enabled) return null;
  if (!W || W.isTraining) return null;
  const raw = (W.eraTier !== undefined && W.eraTier !== null) ? W.eraTier
    : ((W.bomberTier !== undefined && W.bomberTier !== null) ? W.bomberTier
      : (W.enemyGenWindow && W.enemyGenWindow.bomberTier));
  if (raw === undefined || raw === null) return null;
  if (raw <= 0) return 0;
  return raw >= 2 ? 2 : 1;
}

function resolveSamProfileForWorld(W) {
  const tier = resolveEraTierForWorld(W);
  if (tier == null) return null;
  if (_eraProfileCache.sam[tier]) return _eraProfileCache.sam[tier];
  const cfg = ENEMY_SAM_TIERS[tier] || ENEMY_SAM_TIERS[1];
  const baseW = (typeof WPN !== 'undefined' && WPN.sam) ? WPN.sam : {};
  const mslSpec = Object.assign({}, baseW, {
    name: cfg.msl.name,
    vmax: Math.round((baseW.vmax || 1100) * cfg.msl.vmaxMul),
    acc: Math.round((baseW.acc || 260) * cfg.msl.accMul),
    gmax: Math.round(((baseW.gmax || 25) * cfg.msl.gmaxMul) * 10) / 10,
    turn: Math.round(((baseW.turn || 28) * cfg.msl.turnMul) * 10) / 10,
    life: Math.round((baseW.life || 36) * cfg.msl.lifeMul),
  });
  const prof = {
    tier,
    label: cfg.label,
    noSam: !!cfg.noSam,
    hpMul: cfg.hpMul,
    searchRange: Math.round(SAM.searchRange * cfg.searchRangeMul),
    lockRange: Math.round(SAM.lockRange * cfg.lockRangeMul),
    minRange: SAM.minRange,
    lockTime: +(SAM.lockTime * cfg.lockTimeMul).toFixed(2),
    reload: +(SAM.reload * cfg.reloadMul).toFixed(2),
    minAGL: cfg.minAGL,
    antennaH: SAM.antennaH,
    mslSpec,
  };
  _eraProfileCache.sam[tier] = prof;
  return prof;
}

function resolveAagProfileForWorld(W) {
  const tier = resolveEraTierForWorld(W);
  if (tier == null) return null;
  if (_eraProfileCache.aag[tier]) return _eraProfileCache.aag[tier];
  const cfg = ENEMY_AAG_TIERS[tier] || ENEMY_AAG_TIERS[1];
  const prof = {
    tier,
    label: cfg.label,
    noSam: !!cfg.noSam,
    hpMul: cfg.hpMul,
    range: Math.round(AAG.range * cfg.rangeMul),
    minRange: AAG.minRange,
    rate: +(AAG.rate * cfg.rateMul).toFixed(2),
    sigma: +(AAG.sigma * cfg.sigmaMul).toFixed(5),
    dmg: +(AAG.dmg * cfg.dmgMul).toFixed(2),
  };
  _eraProfileCache.aag[tier] = prof;
  return prof;
}

function resolveShipProfileForWorld(W) {
  const tier = resolveEraTierForWorld(W);
  if (tier == null) return null;
  if (_eraProfileCache.ship[tier]) return _eraProfileCache.ship[tier];
  const cfg = ENEMY_SHIP_TIERS[tier] || ENEMY_SHIP_TIERS[1];
  const baseSamW = (typeof WPN !== 'undefined' && WPN.shipSam) ? WPN.shipSam : {};
  const baseEssmW = (typeof WPN !== 'undefined' && WPN.essm) ? WPN.essm : {};
  const shipSamWpn = Object.assign({}, baseSamW, {
    name: cfg.samName,
    vmax: Math.round((baseSamW.vmax || 1500) * cfg.samVmaxMul),
    gmax: Math.round(((baseSamW.gmax || 35) * cfg.samGmaxMul) * 10) / 10,
    turn: Math.round(((baseSamW.turn || 34) * cfg.samTurnMul) * 10) / 10,
  });
  const essmWpn = Object.assign({}, baseEssmW, {
    name: cfg.essmName,
    vmax: Math.round((baseEssmW.vmax || 1360) * cfg.essmVmaxMul),
    gmax: Math.round(((baseEssmW.gmax || 50) * cfg.essmGmaxMul) * 10) / 10,
  });
  const prof = {
    tier,
    label: cfg.label,
    noSam: !!cfg.noSam,
    ww2Fleet: !!cfg.ww2Fleet,
    noEssm: !!cfg.noEssm,
    hpMul: cfg.hpMul,
    sam: Object.assign({}, SHIP_SAM, {
      searchRange: Math.round(SHIP_SAM.searchRange * cfg.samRangeMul),
      lockRange: Math.round(SHIP_SAM.lockRange * cfg.samRangeMul),
      kh47LockRange: Math.round(SHIP_SAM.kh47LockRange * cfg.samRangeMul),
      lockTime: +(SHIP_SAM.lockTime * cfg.samLockTimeMul).toFixed(2),
      reload: +(SHIP_SAM.reload * cfg.samReloadMul).toFixed(2),
      salvo: Math.min(SHIP_SAM.salvo || 3, cfg.samSalvoCap),
    }),
    essm: Object.assign({}, SHIP_ESSM, {
      searchRange: Math.round(SHIP_ESSM.searchRange * cfg.essmRangeMul),
      lockRange: Math.round(SHIP_ESSM.lockRange * cfg.essmRangeMul),
      ashmLockRange: Math.round(SHIP_ESSM.ashmLockRange * cfg.essmRangeMul),
      kh47LockRange: Math.round(SHIP_ESSM.kh47LockRange * cfg.essmRangeMul),
      lockTime: +(SHIP_ESSM.lockTime * cfg.essmLockTimeMul).toFixed(2),
      reload: +(SHIP_ESSM.reload * cfg.essmReloadMul).toFixed(2),
    }),
    ciws: Object.assign({}, CIWS, {
      range: Math.round(CIWS.range * cfg.ciwsRangeMul),
      rate: +(CIWS.rate * cfg.ciwsRateMul).toFixed(2),
      sigma: +(CIWS.sigma * cfg.ciwsSigmaMul).toFixed(5),
      sigmaMsl: +((CIWS.sigmaMsl || 0.022) * cfg.ciwsSigmaMul).toFixed(5),
    }),
    shipSamWpn,
    essmWpn,
  };
  _eraProfileCache.ship[tier] = prof;
  return prof;
}

const MISSION3 = {
  spawnRange: [75000, 85000],   // 적 편대 중심 스폰 거리(m, 시작점 기준). 앞줄 중심이며 뒷줄은 depth만큼 더 멀다. AIM-120D(고고도 8만ft 구간 50km+)를 쓰게 하려고 SPAWN(55~75km)보다 멀리
  start: [0, 9000, 120000],   // 공중 스폰 고도 9000 (HUD ALT 단위 m)
  enemies: { mix: ['16', '16', '15', '15', '18', '27', '27', '34'], lateral: 7000, depth: 7000, altMin: 8500, altSpan: 1000 },   // 서방권 5기 + 러시아(R-73) 3기 혼성 스폰
  spread: { range: 6000, gain: 0.9, minD: 2500 },   // 접근 중 아군끼리 range(m) 안에 들면 서로 밀어내며(gain) 산개를 유지한다. 플레이어와 minD(m) 이내면 중단(교전)
  retreat: { x: -50000, z: 120000, alt: 3000, radius: 4000 },
  pursuer: { dist: 20000, spacing: 700, mix: ['16', '27', '15', '31'] },
  land: { pos: [0, 800, -14000], speed: 150, fuel: 800 },
  wingmen: { count: 1, ac: 'f15' },   // 아군 윙맨: F-15E 1기(미션 3 기본 구성 AIRCRAFT.f15.loadouts[0] = AIM-120 x8 + AIM-9X x4, 마스터리 무관). 데이터링크(LINK)로 표적을 공유한다.
};

const MISSION4 = {
  entryDist: 5000, totalDist: 80000, floorH: 60, limitAGL: 700,
  wallMargin: 115, halfWidthBase: 205, halfWidthVar: 65, basinRadius: 1500, // 협곡 총 거리 80km로 확장 + 바닥 반폭 및 경사면 축소
  // 저고도 항력 완화: 협곡 구간(entryDist 이후) 안에서 바닥에 가까울수록 cd0(조파/유도 항력 제외, 순수 기생항력)를
  // 최대 canyonDragCut만큼 깎는다(채널링된 기류로 가속·최고속이 좋아지는 느낌). 제한고도(limitAGL)에 다다르면 0으로
  // 사라져 "제한고도 안에 머물 때만 받는 보너스"가 되고, 넘으면 보너스도 없이 요격망 위험만 남는다(stepPlayer).
  canyonDragCut: 0.40,
};

MISSION4.wallRise = MISSION4.limitAGL;

MISSION4.su57TimeLimit = 150;

MISSION4.aceEscapeZ = MISSION4.entryDist - 300 - 15000;

const ALTSAM = { warnTime: 2.0, reload: 7, speed: 1450, accel: 300, gmax: 60, life: 25, fuze: 25, dmg: [50, 95] };

const SILO = { name: 'Silo', hp: 720, radius: 20 };

const ALLIES = {
  hp: 1,
  groups: [
    // 전차 15기: 4개 기갑소대(4 + 4 + 4 + 3 = 15기)로 사일로 외곽 분지 사방에 분산 배치
    { kind: 'tank', label: 'ALPHA ARMOR PLT',   n: 4, cols: 2, center: [-220, -680], dx: 34, dz: 36, radius: 4 },
    { kind: 'tank', label: 'BRAVO ARMOR PLT',   n: 4, cols: 2, center: [-880,   40], dx: 34, dz: 36, radius: 4 },
    { kind: 'tank', label: 'CHARLIE ARMOR PLT', n: 4, cols: 2, center: [ 880,  -40], dx: 34, dz: 36, radius: 4 },
    { kind: 'tank', label: 'DELTA ARMOR PLT',   n: 3, cols: 3, center: [ -80,  640], dx: 36, dz: 34, radius: 4 },
    // 장갑차(APC) 5기: 2개 기계화보병소대(3 + 2 = 5기)로 남동·북동 외곽에 분산 배치
    { kind: 'apc',  label: 'ECHO MECH PLT',     n: 3, cols: 3, center: [ 420, -740], dx: 30, dz: 30, radius: 3.5 },
    { kind: 'apc',  label: 'FOXTROT MECH PLT',  n: 2, cols: 2, center: [ 520,  620], dx: 32, dz: 30, radius: 3.5 },
  ],
};

const TEST_TARGET = { enabled: true, hp: 100, radius: 15, dz: 1300 };

const ACE_BRANCH = { su35Below: 0.10, f22Above: 0.70 };

const ACES = {
  su57: { hp: 300, gLimit: 10, aiG: 9, radarImmune: false, stealthLock: 5000, code: '57', callsign: 'GHOST 1', unit: 'ESF republic / 44th air division / 4th tactical fighter sq', col: [112, 122, 128] },
  su35: { hp: 360, gLimit: 12, aiG: 11, radarImmune: false, stealthLock: 0, code: '35', callsign: 'DRAGONFLY 1', unit: 'ESF republic / 32nd air division / 1st strike fighter sq', col: [150, 150, 138] },
  f22: { hp: 300, gLimit: 9, aiG: 8, radarImmune: false, stealthLock: 1000, code: '22', callsign: 'COMMISSAR LEADER', unit: 'PTO federation / 66th night fighter air wing / 6th tactical fighter sq', col: [74, 80, 92] },
  f35c: { hp: 140, gLimit: 9.5, aiG: 8, radarImmune: false, stealthLock: 6000, code: '35C', callsign: 'OPERATION SILENT ASH', unit: 'PTO Navy / PTOS Enterprise Special Detachment', col: [115, 124, 138] },
};

const ACE_STORES = { aim120: 4, aim9: 2 };

const CUTSCENE = {
  dur: 8, camDist: 900, camUp: 30, laneDist: 380, focalMul: 2.0, speed: 330, passStart: 1.0, s0: -320,
  textIn: 2.0, textOut: 7.0, fadeIn: 0.5, fadeOut: 0.8, spawnDist: 9000,
};

function canyonRawX(z) {
  const warp = 0.38 * Math.sin(z * 0.000047 - 0.8) + 0.22 * Math.cos(z * 0.000113 + 1.9);
  const env = 0.5 + 0.5 * Math.sin(z * 0.000083 - 0.5); // 특정 구간에서만 급커브를 증폭하는 포락선
  return (
    1150 * Math.sin(z * 0.000073 + 0.3 + 0.35 * warp)
    + 680 * Math.sin(z * 0.000197 - 1.2 + 0.55 * warp)
    + 390 * Math.cos(z * 0.000371 + 0.7 - 0.45 * warp)
    + 210 * Math.sin(z * 0.000619 - 0.4 + 0.70 * warp) * (0.65 + 0.7 * env)
    + 115 * Math.sin(z * 0.000970 + 2.1) * env
  );
}

function canyonCenterX(z) { return canyonRawX(z) - canyonRawX(MISSION4.entryDist); }

function canyonHalfWidth(z) {
  const wMod = 0.55 * Math.sin(z * 0.00017 + 1.7) + 0.30 * Math.cos(z * 0.00043 - 0.6) + 0.15 * Math.sin(z * 0.00089 + 0.9);
  return MISSION4.halfWidthBase + MISSION4.halfWidthVar * wMod;
}

function canyonHalfWidthEff(z) {
  let hw = canyonHalfWidth(z);
  const dSilo = Math.abs(z - MISSION4.totalDist);
  if (dSilo < MISSION4.basinRadius) hw += (1 - dSilo / MISSION4.basinRadius) * 1400;
  if (z < MISSION4.entryDist) hw += clamp((MISSION4.entryDist - z) / 900, 0, 1) * 6000;
  return hw;
}

function canyonTerrainH(x, z) {
  const d = Math.abs(x - canyonCenterX(z)) - canyonHalfWidthEff(z);
  if (d <= 0) return MISSION4.floorH;
  const k = clamp(d / MISSION4.wallMargin, 0, 1);
  return MISSION4.floorH + MISSION4.wallRise * (k * k * (3 - 2 * k));
}

const AC_ORDER4 = ['f18', 'su27', 'rafale', 'a10', 'su24', 'mig31'];

const ACE_PLAYABLE = { f35c: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], su35: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], f22: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], su57: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], x40: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], cfa44: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], pwmk1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], adfx02: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] };

const UNLOCKS = { f35c: false, su35: false, f22: false, su57: false, x40: false, cfa44: false, pwmk1: false, adfx02: false };

function loadUnlocks() { try { const s = JSON.parse(localStorage.getItem('fs_unlocks') || '{}'); for (const k in UNLOCKS) UNLOCKS[k] = !!s[k]; } catch (e) { /* 저장소 없음(Node 등) */ } }

function saveUnlocks() { try { localStorage.setItem('fs_unlocks', JSON.stringify(UNLOCKS)); } catch (e) { /* 무시 */ } }

function unlockAce(key) { if (!ACE_PLAYABLE[key] || UNLOCKS[key]) return false; UNLOCKS[key] = true; saveUnlocks(); return true; }

function selAcOrder(mission) {
  const raw = mission === 5 ? AC_ORDER4 : AC_ORDER;
  const base = raw.map((k) => (AC_MASTERY[k] && AC_MASTERY[k].swap && acMasteryOn(k)) ? AC_MASTERY[k].up : k);   // swap형 기체 마스터리 달성 시 카드를 상위 기체로 교체
  const extra = Object.keys(ACE_PLAYABLE).filter((k) => UNLOCKS[k] && ACE_PLAYABLE[k].includes(mission));
  const out = extra.length ? base.concat(extra) : base;
  // 미션 4(해상 함대 돌파): 아군 항모 출격·착함 보급 임무 -> 함재기만 출격 가능!
  if (mission === 4 && typeof isCarrierCapableAc === 'function') {
    const carrierOnly = out.filter((k) => AIRCRAFT[k] && isCarrierCapableAc(AIRCRAFT[k]));
    if (carrierOnly.length) return carrierOnly;
  }
  return out;
}

const DENS = { h0: 8500, knee: 11000, ft40k: 0.246, rhoTropo: 0.363918, hStrat: 6341.62 };
DENS.rKnee = DENS.rhoTropo / 1.225;
DENS.h1 = DENS.hStrat;

function dens(h) {
  h = Math.max(h || 0, 0);
  if (h <= 11000) return 1.225 * Math.pow(1 - (0.0065 * h) / 288.15, 4.25588);
  return 0.363918 * Math.exp(-(h - 11000) / 6341.62);
}

function soundSpd(h) { return Math.max(295, 340 - 0.004 * h); }

// 비행 모델 v2 플래그 (각속도 지령 유지 + EAS 조종 효율 + 공력 성능 한계 envelope + 임계감쇠 2차 응답 + AI envelope/Ps)
const FM_V2 = {
  envelopeLimit: true,
  easControl:    true,
  secondOrder:   true,
  aiEnvelope:    true,
  wnRatio:       2.15,
  wnMax:         18,
};

let MISSION4_ACTIVE = false, MISSION3_ACTIVE = false, MISSION45_ACTIVE = false;

function blackMountainTerrainH(x, z) {
  if (z <= 8000) return 0; // 남쪽 해역 (PTOS 엔터프라이즈 작전 해역)
  const kCoast = clamp((z - 8000) / 7000, 0, 1);
  // 적 공군기지(x=-11000, z=42000) 주변 평탄화
  const dAf = Math.hypot(x - (-11000), z - 42000);
  const afFlat = clamp((dAf - 1600) / 2200, 0, 1);
  // 목표 분지(x=0, z=68000) 주변 분지 바닥 및 외곽 철갑 산맥
  const dBasin = Math.hypot(x, z - 68000);
  if (dBasin < 5500) {
    const rim = clamp((dBasin - 2200) / 3300, 0, 1);
    const rimH = 1950 * (rim * rim * (3 - 2 * rim));
    // 남쪽 진입 협곡(x ≈ 0, z < 68000) 쪽으로 골짜기 입구를 열어준다
    const southGate = (z < 68000) ? clamp(Math.abs(x) / 950, 0, 1) : 1;
    return 120 + rimH * (0.25 + 0.75 * southGate);
  }
  // 침투 경로를 따라 구불구불하게 이어지는 저공 마스킹용 계곡(Valley) 중심선
  const valleyX = 1850 * Math.sin(z * 0.00014 + 0.4) + 950 * Math.cos(z * 0.00033 - 1.1);
  const dValley = Math.abs(x - valleyX);
  const valleyMask = clamp((dValley - 680) / 1550, 0, 1); // 계곡 바닥과 양안 단구(레이더 진지 배치 구간)를 확보하고 외곽은 급격한 산악 능선 형성
  const n = 0.52 + 0.48 * Math.sin(x * 0.00037 + 1.1) * Math.cos(z * 0.00029 - 0.5)
    + 0.28 * Math.sin(x * 0.00095 + z * 0.00085) + 0.15 * Math.cos(x * 0.0023 - z * 0.0019);
  const hRaw = (140 + 2150 * n * (0.18 + 0.82 * valleyMask)) * kCoast;
  return Math.max(0, hRaw * afFlat + 85 * (1 - afFlat));
}

let MISSION56_ACTIVE = false;

function airportBasinTerrainH(x, z) {
  // 미션 5.6: 청주급 군민 겸용 국제공항 평야 분지 (z = 22000 중심 반경 8.5km 및 남쪽 접근로 평탄 0m)
  const dAp = Math.hypot(x, z - 22000);
  if (dAp < 8500 || (Math.abs(x) < 3500 && z > -2000 && z < 26000)) return 0;
  const k = clamp((dAp - 8500) / 7000, 0, 1);
  const n = 0.5 + 0.5 * Math.sin(x * 0.00028 + 0.9) * Math.cos(z * 0.00025 - 0.4)
    + 0.22 * Math.sin(x * 0.0009 + z * 0.00075);
  return Math.max(0, k * k * (3 - 2 * k) * 950 * n);
}

function terrainH(x, z) { return MISSION4_ACTIVE ? canyonTerrainH(x, z) : MISSION45_ACTIVE ? blackMountainTerrainH(x, z) : MISSION56_ACTIVE ? airportBasinTerrainH(x, z) : MISSION3_ACTIVE ? 0 : ringTerrainH(x, z); }

function ringTerrainH(x, z) {
  const d = Math.hypot(x, z);
  const k = clamp((d - 5500) / 9000, 0, 1);
  if (k <= 0) return 0;
  const n = 0.5 + 0.5 * Math.sin(x * 0.00031 + 1.3) * Math.cos(z * 0.00027 - 0.7)
    + 0.25 * Math.sin(x * 0.0011 + z * 0.0009) + 0.12 * Math.sin(x * 0.0029 - z * 0.0023);
  return Math.max(0, k * k * (3 - 2 * k) * 2200 * n);
}

AC_MASTERY.su24.up = 'su34';

AC_MASTERY.su34 = { need: 20, name: 'Tu-22M3', label: 'Su-34', swap: false, up: 'tu22' };

const KH47 = { name: 'Kh-47M2', hp: 120, lb: 4500, speed: 2700, speedLow: 1550, decelAlt: 12000, accel: 600, turn: 60, spiralAmp: 280, spiralFreq: 2.2, cruiseAlt: 30000, diveDist: 22000, climbRate: 550, radius: 55, dmg: 1750, range: 200000, life: 180 };
// GAM-87 Skybolt-C (XB-70A 전용 비핵 재래식 각색): 2단 고체 공중발사 탄도미사일 · 5,000kg · 외부 탑재 2발
//  - 비행 단계(상승 → 성층권 순항 → 급강하)는 Kh-47M2와 같은 8번 슬롯 탄도 비행을 쓰고, 사거리는 실기(약 1,850km)를 Kh-47M2(실기 2,000km → 게임 200km)와 같은 비율로 줄였다
//  - 함정 방공망 락온 거리도 Kh-47M2와 같다(SHIP_SAM.kh47LockRange 55km) · 라벨에 핵 관련 문자열을 넣지 않는다(서버 핵 판정 정규식)
//  - cdA: 외부 장착 1발당 항력면적(m²). 직경 0.89m 동체 + 꼬리 핀 + 파일런 (STORES.cdAPerLb 일반식 0.099m²보다 큼)
const SKYBOLT = Object.assign({}, KH47, { name: 'GAM-87 Skybolt-C', key: 'skybolt', hp: 130, lb: 11000, radius: 70, dmg: 2000, range: 185000, cdA: 0.20, isSkybolt: true });

const TU22_LOADOUT = [
  { aim120: 0, aim7: 0, aim9: 0, kh47: 4, bomb: 'fab1500', bombs: 2, bombArms: [0.6, 0.6] },
  { aim120: 0, aim7: 0, aim9: 0, bomb: 'rbk500', bombs: 16, bombArms: Array(16).fill(0.25) },
  { aim120: 0, aim7: 0, aim9: 0, kh47: 2, bomb: 'pbk500u', bombs: 8, bombArms: Array(8).fill(0.2) },
];

AIRCRAFT.tu22 = {
  key: 'tu22', name: 'Tu-22M3', desc: '초음속 전략폭격기 / Kh-47M2 킨잘 4발',
  emptyLb: 112000, fuelLb: 110000,
  wetN: 50400 * 2 * LBF, dryN: 29000 * 2 * LBF,
  burnDry: (0.80 * 29000 * 2 / 3600) * 0.8, abMul: 4,
  S: 148.6, cd0: 0.016, k: 0.09,
  clA: 0.075 * R2D, aStall: 20 * D2R, clMax: 1.4, maxAoA: 18 * D2R, fcsAoA: 17 * D2R,
  pr: 30 * D2R, rr: 75 * D2R, yr: 15 * D2R,
  fcsG: 5.0, structG: 7.0, hp: 350, gearH: 2.5,
  gun: 0, rwrDeg: 1.5,
  swing: { min: 20, max: 65, rate: 7.5, presets: [20, 30, 65], cd0Max: 0.013, clAMax: 0.052 * R2D, aStallMax: 13 * D2R, clMaxMax: 0.96, maxAoAMax: 13 * D2R, rollMul: 1.30, autoMachMin: 0.52, autoMachMax: 1.08 },
  loadouts: TU22_LOADOUT,
};

AIRCRAFT.tu22.loadouts2 = AIRCRAFT.tu22.loadouts4 = TU22_LOADOUT;

const ASHM_HARPOON = {
  key: 'harpoon', name: 'AGM-84', nameUS: 'AGM-84', nameRU: 'Kh-35', nameFR: 'AM39 Exocet',
  lb: 1500, speed: 290, accel: 45, turn: 28,
  skimAlt: 12, terminalSkimAlt: 12, popupDist: 1600, popupPeakDist: 850, popupAlt: 120,
  seekerRange: 15000, fov: 45,
  hp: 125, radius: 22, dmg: 1350, life: 450,
  weaveRange: 3400, weaveDeg: 14, weaveFreq: 2.4
};

const ASHM_KH35 = {
  key: 'kh35', name: 'Kh-35',
  lb: 1320, speed: 285, accel: 42, turn: 30,
  skimAlt: 8, terminalSkimAlt: 4, popupDist: 0,
  seekerRange: 15000, fov: 45,
  hp: 120, radius: 22, dmg: 1280, life: 450,
  weaveRange: 3800, weaveDeg: 20, weaveFreq: 2.8
};

const ASHM_EXOCET = {
  key: 'exocet', name: 'AM39 Exocet',
  lb: 1477, speed: 315, accel: 95, turn: 32,
  skimAlt: 9, terminalSkimAlt: 6, popupDist: 0,
  seekerRange: 16000, fov: 48,
  hp: 130, radius: 23, dmg: 1320, life: 460,
  weaveRange: 3600, weaveDeg: 18, weaveFreq: 2.7
};

const EXOCET_F5 = {
  key: 'exocet_f5', name: 'AM39 Exocet Blk2',
  lb: 1444, speed: 325, accel: 105, turn: 34,
  skimAlt: 6, terminalSkimAlt: 4, popupDist: 0,
  seekerRange: 18000, fov: 50,
  hp: 145, radius: 26, dmg: 1450, life: 480,
  weaveRange: 4200, weaveDeg: 24, weaveFreq: 3.1
};

const ASHM_YJ12 = {
  key: 'yj12', name: 'YJ-12',
  lb: 2650, speed: 980, accel: 185, turn: 24,
  skimAlt: 12, terminalSkimAlt: 8, popupDist: 0,
  seekerRange: 22000, fov: 46,
  hp: 155, radius: 28, dmg: 1750, life: 420,
  weaveRange: 4800, weaveDeg: 18, weaveFreq: 3.4
};

const ASHM_STARFIRE = {
  key: 'starfire', name: 'Starfire ASM',
  lb: 1380, speed: 1420, accel: 320, turn: 46, regenT: 22.0,
  skimAlt: 6, terminalSkimAlt: 4, popupDist: 0,
  seekerRange: 26000, fov: 58,
  hp: 165, radius: 30, dmg: 1720, life: 500,
  weaveRange: 5200, weaveDeg: 26, weaveFreq: 3.4
};

const ASHM_YJ8 = {
  key: 'yj8', name: 'YJ-8',
  lb: 1800, speed: 305, accel: 70, turn: 24,
  skimAlt: 15, terminalSkimAlt: 8, popupDist: 0,
  seekerRange: 14000, fov: 42,
  hp: 95, radius: 20, dmg: 1080, life: 360,
  weaveRange: 2200, weaveDeg: 10, weaveFreq: 2.2
};

const ASHM_ASM2 = {
  key: 'asm2', name: 'ASM-2',
  lb: 1170, speed: 315, accel: 88, turn: 32,
  skimAlt: 10, terminalSkimAlt: 5, popupDist: 0,
  seekerRange: 18000, fov: 50,
  hp: 135, radius: 24, dmg: 1420, life: 480,
  weaveRange: 3800, weaveDeg: 22, weaveFreq: 3.0
};

const ASHM_ASM3 = {
  key: 'asm3', name: 'ASM-3',
  lb: 1980, speed: 1020, accel: 210, turn: 28,
  skimAlt: 10, terminalSkimAlt: 6, popupDist: 0,
  seekerRange: 24000, fov: 48,
  hp: 165, radius: 28, dmg: 1780, life: 430,
  weaveRange: 5000, weaveDeg: 22, weaveFreq: 3.5
};

const ASHM_RBS15 = {
  key: 'rbs15', name: 'RBS-15F',
  lb: 1390, speed: 315, accel: 85, turn: 30,
  skimAlt: 10, terminalSkimAlt: 5, popupDist: 0,
  seekerRange: 19000, fov: 50,
  hp: 140, radius: 25, dmg: 1460, life: 500,
  weaveRange: 4400, weaveDeg: 24, weaveFreq: 3.1
};

const ASHM = ASHM_HARPOON;

const isRuAc = (key) => [
  'su27', 'su33', 'su24', 'su24mp', 'su34', 'tu22', 'tu160m2', 'su35', 'su47', 'su57', 'su75',
  'mig17f', 'mig19s', 'mig21', 'mig25rb', 'mig31', 'mig31k', 'mig29smt', 'mig29kr',
  'su25sm3', 'su17m4', 'yak38m', 'yak141', 'su30sm2', 'pakdp', 'pakda', 'mi8amtsh', 'ka52',
].includes(key);

const isFrAc = (key) => ['rafale', 'rafale_f5', 'rafale_m', 'super_etendard', 'fcas'].includes(key);

const isSweAc = (key) => ['j35j', 'ja37', 'gripen_c', 'gripen_e'].includes(key);

const isJpAsm3Ac = (key) => ['f2a', 'f15jsi', 'f3_jp'].includes(key);

const isJpAc = (key) => ['f86f_jp', 'f4ej_kai', 'f1_jp', 'f15j', 'f2a', 'x2_jp', 'f15jsi', 'f35a_jp', 'f35b_jp', 'f3_jp'].includes(key);

const isChnYj12Ac = (key) => ['jh7a2', 'j15t', 'j16', 'j16d', 'j35', 'j50', 'j36', 'h6k', 'h20'].includes(key);

// 중국 아음속 대함 미사일 (성능은 하푼급)
const ASHM_YJ83K = Object.assign({}, ASHM_HARPOON, { key: 'yj83k', name: 'YJ-83K' });
const isChnAcKey = (k) => typeof getAircraftNation === 'function' && !!k && getAircraftNation(k) === 'chn';
const ashmSpec = (ac) => {
  const k = ac && ac.key;
  if (k === 'x02s' || k === 'adf11f') return ASHM_STARFIRE;
  if (k === 'q5e') return ASHM_YJ8;
  if (isJpAsm3Ac(k) && (typeof TECH_TREE_CFG === 'undefined' || !TECH_TREE_CFG.enabled || (typeof isTreeWeaponUnlocked === 'function' && isTreeWeaponUnlocked('jp_asm3')))) return ASHM_ASM3;
  if (isJpAc(k)) return ASHM_ASM2;
  if (isSweAc(k)) return ASHM_RBS15;
  if (isChnYj12Ac(k) && (typeof TECH_TREE_CFG === 'undefined' || !TECH_TREE_CFG.enabled || (typeof isTreeWeaponUnlocked === 'function' && isTreeWeaponUnlocked('cn_yj12')))) return ASHM_YJ12;
  if (isChnAcKey(k)) return ASHM_YJ83K;
  if (k === 'rafale_f5' || k === 'fcas') return EXOCET_F5;
  if (isFrAc(k) || k === 'm2000') return ASHM_EXOCET;
  if (isRuAc(k)) return ASHM_KH35;
  return ASHM_HARPOON;
};

const ashmName = (ac) => ashmSpec(ac).name;

const SHIPS = {
  ddg: { name: 'DDG 구축함', hp: 1000, radius: 35, samStock: 24, essmStock: 0,  ciwsMounts: 1, ciwsAmmo: 3000 },
  cg:  { name: 'CG 순양함',  hp: 1500, radius: 45, samStock: 36, essmStock: 0,  ciwsMounts: 2, ciwsAmmo: 6000 },
  cvn: { name: 'CVN 항공모함', hp: 3000, radius: 75, samStock: 3, essmStock: 96, ciwsMounts: 3, ciwsAmmo: 9000 },
};

const SHIP_SAM = {
  searchRange: 100000, lockRange: 95000, minRange: 10000,
  ashmLockRange: 0, kh47LockRange: 55000, kh31pLockRange: 0,
  lockTime: 1.8, reload: 11.0, salvo: 3, burstGap: 0.22, minAGL: 15, antennaH: 18
};

const SHIP_ESSM = {
  searchRange: 10000, lockRange: 15000, minRange: 300,
  ashmLockRange: 10000, kh47LockRange: 10000,
  lockTime: 1.0, reload: 5.0, salvo: 2, burstGap: 0.18, minAGL: 10, antennaH: 20
};

// 적 CIWS의 활공폭탄 요격: 포탑마다 폭탄 1발당 한 번 판정하고, 성공한 포탑은 killHits발을 맞히면 격추한다.
// 판정 확률 = pkBase + pkPerMul × ciwsInterceptMul (SDB 0.5 → 0.29, KGGB 0.78 → 0.38, UMPK 1.0 → 0.45)
const CIWS_GLIDE = { pkBase: 0.13, pkPerMul: 0.32, killHits: 3 };
const CIWS = { range: 3500, minRange: 50, rate: 65, burstOn: 2.2, burstOff: 0.15, muzzle: 1250, dmg: 5, sigma: 0.012, sigmaMsl: 0.022, life: 3.5 };

WPN.shipSam = {
  name: 'SM-2ER', seek: 'SARH', guid: 'PN', burn: 40, acc: 340, vmax: 1500, coastDecel: 1.5,
  turn: 34, gmax: 35, mslFov: 90, mslGmax: 20, mslTurn: 20, mslDmg: 95, life: 160, minSpd: 200, fov: 40, fuze: 12, seekerRange: 14000, terrainLook: 100, terrainMargin: 15
};

WPN.essm = {
  name: 'RIM-162 ESSM', seek: 'SARH', guid: 'PN', burn: 16, acc: 420, vmax: 1360, coastDecel: 2.5,
  turn: 48, gmax: 50, mslFov: 90, mslGmax: 32, mslTurn: 30, mslDmg: 65, life: 45, minSpd: 220, fov: 45, fuze: 12, seekerRange: 10000, terrainLook: 80, terrainMargin: 12
};

const MISSION3_FLEET = {
  start: [0, 3500, 0],
  fleetCenter: [0, 0, 65000],
  warnLockRange: 30000, // 30km 이내 접근 시 접근 금지 경고용 SAM 락온 개시
  resupplyLineZ: -8000,
  resupplyHalfX: 25000,
  resupplyCooldown: 15,
  reinforceInterval: 120, // 2분(120초)
  ships: [
    { type: 'cvn', dx: 0, dz: 0 },
    { type: 'cg',  dx: -2500, dz: -2000 },
    { type: 'cg',  dx: 2500, dz: -2000 },
    { type: 'ddg', dx: -4500, dz: -4000 },
    { type: 'ddg', dx: 4500, dz: -4000 },
    { type: 'ddg', dx: 0, dz: -5500 },
  ]
};

AIRCRAFT.f16.loadouts3   = [{ aim120: 2, aim7: 0, aim9: 2, ashm: 2 }];

AIRCRAFT.f16v.loadouts3  = [
  { aim120: 2, aim7: 0, aim9: 2, ashm: 4 },
  { aim120: 2, aim7: 0, aim9: 2, ashm: 2, aargm: 2 },
];


AIRCRAFT.f15ex.loadouts3 = [{ aim120: 4, aim7: 0, aim9: 2, ashm: 4 }];

AIRCRAFT.f18.loadouts3   = [{ aim120: 2, aim7: 0, aim9: 2, ashm: 4 }];

AIRCRAFT.ea18g.loadouts3 = [{ aim120: 8, aim7: 0, aim9: 0, ashm: 0 }, { aim120: 0, aim7: 8, aim9: 0, ashm: 0 }];

AIRCRAFT.su24.loadouts3  = [{ aim120: 0, aim7: 0, aim9: 4, kh59: 2, ashm: 2 }];

AIRCRAFT.su34.loadouts3  = [
  { aim120: 4, aim7: 0, aim9: 2, kh29: 2, ashm: 4, bomb: 'fab1500', bombs: 1, bombArms: [0.6] },
  { aim120: 4, aim7: 0, aim9: 2, kh59: 2, ashm: 4, bomb: 'fab1500', bombs: 1, bombArms: [0.6] },
];

AIRCRAFT.su35.loadouts3  = [{ aim120: 4, aim7: 0, aim9: 2, ashm: 2 }];

AIRCRAFT.tu22.loadouts3  = [{ aim120: 0, aim7: 0, aim9: 0, kh47: 4, ashm: 4, bomb: 'fab1500', bombs: 2, bombArms: [0.6, 0.6] }];

function checkUnlockAllParam() {
  try {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    if (search.includes('unlock=all')) {
      if (typeof masteryAll === 'function') masteryAll();
      if (typeof acMasteryAll === 'function') acMasteryAll();
      if (typeof UNLOCKS !== 'undefined') {
        for (const k in UNLOCKS) { UNLOCKS[k] = true; }
        if (typeof saveUnlocks === 'function') saveUnlocks();
      }
      if (typeof MISSION_CLEARS !== 'undefined') {
        for (const k in MISSION_CLEARS) { MISSION_CLEARS[k] = true; }
      }
      console.log("[DEBUG] ?unlock=all 감지: 모든 기체, 무장 및 마스터리가 자동 해금되었습니다.");
    }
  } catch (e) {}
}

checkUnlockAllParam();
