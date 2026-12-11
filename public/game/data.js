// data.js - 미션1 Normal 고정 상수 (docs 01/05/08/09/10/14 기준)
const LB = 0.45359237, LBF = 4.4482216;
// 난이도 5단계: Easy / Normal / Hard / Ace / Apex
// rangeMul: 적 교전·탐지·락온 사거리 배율 (Easy는 사거리 70%로 축소, Ace/Apex는 사거리·기체 스펙 치트 없이 전술 지능과 반응 정밀도로 압박)
// beamMinBias / beamWobble: 호위기 빔(노치) 기동 시 최소 편향각 및 흔들림 진폭 (낮을수록 칼같은 90° 노칭 수행)
const DIFFICULTIES = {
  easy: {
    key: 'easy', name: 'EASY', desc: '적 사거리 35% 감소 / 회피·기만체·방공망 대폭 완화 / 아군 화력 정상화',
    rwrErr: 1.6, beamErr: 32, beamMinBias: 11, beamWobble: 14,
    cmErr: 0.52, precision: 0.40, reactDelay: 1.15, cmStock: 0.35,
    rangeMul: 0.65, aceBfm: false, apexAi: false,
    samLockMul: 1.45, samReloadMul: 1.50, shipSalvoMax: 1, aaDispMul: 1.45,
    maxInFlightMsl: 2, squadShotGap: 4.5, staggerSalvo: false, iadsEmcon: false
  },
  normal: {
    key: 'normal', name: 'NORMAL', desc: '표준 캠페인 밸런스 / 적 회피·기만체·방공 압박 완화 및 탄약 효율 개선',
    rwrErr: 2.2, beamErr: 22, beamMinBias: 6.5, beamWobble: 9.5,
    cmErr: 0.38, precision: 0.60, reactDelay: 0.72, cmStock: 0.50,
    rangeMul: 0.92, aceBfm: false, apexAi: false,
    samLockMul: 1.18, samReloadMul: 1.22, shipSalvoMax: 2, aaDispMul: 1.18,
    maxInFlightMsl: 3, squadShotGap: 3.0, staggerSalvo: false, iadsEmcon: false
  },
  hard: {
    key: 'hard', name: 'HARD', desc: '적 노칭·반응 상승 + 전 무장 중량별 기동·항력 페널티 적용',
    rwrErr: 2.5, beamErr: 13, beamMinBias: 3.0, beamWobble: 5.5,
    cmErr: 0.23, precision: 0.92, reactDelay: 0.36, cmStock: 0.75,
    rangeMul: 1.00, aceBfm: false, apexAi: false,
    samLockMul: 1.00, samReloadMul: 1.00, shipSalvoMax: 2, aaDispMul: 1.00,
    maxInFlightMsl: 4, squadShotGap: 2.0, staggerSalvo: false, iadsEmcon: false
  },
  ace: {
    key: 'ace', name: 'ACE', desc: '고정밀 노칭 + 전 무장 중량 페널티 + 기체 상성 기반 전술 BFM AI + SAM EMCON',
    rwrErr: 2.5, beamErr: 6.0, beamMinBias: 1.3, beamWobble: 2.6,
    cmErr: 0.13, precision: 1.25, reactDelay: 0.20, cmStock: 0.88,
    rangeMul: 1.00, aceBfm: true, apexAi: false,
    samLockMul: 0.88, samReloadMul: 0.88, shipSalvoMax: 3, aaDispMul: 0.88,
    maxInFlightMsl: 6, squadShotGap: 1.2, staggerSalvo: true, iadsEmcon: true
  },
  apex: {
    key: 'apex', name: 'APEX', desc: '스펙 치트 없음 · 인간급 로컬 적응형 AI + 편대 협공 + SAM EMCON',
    rwrErr: 2.5, beamErr: 1.4, beamMinBias: 0.25, beamWobble: 0.7,
    cmErr: 0.04, precision: 1.85, reactDelay: 0.06, cmStock: 1.00,
    rangeMul: 1.00, aceBfm: true, apexAi: true, omegaAi: false, cmNoSkip: false,
    samLockMul: 0.82, samReloadMul: 0.82, shipSalvoMax: 3, aaDispMul: 0.82,
    maxInFlightMsl: 7, squadShotGap: 0.8, staggerSalvo: true, iadsEmcon: true
  },
  omega: {
    key: 'omega', name: 'OMEGA', desc: '고빈도 로컬 OMEGA AWACS 전술 지휘 · CM 누락 제거 · 무치트 공정 물리 · SAM EMCON',
    rwrErr: 2.5, beamErr: 1.1, beamMinBias: 0.18, beamWobble: 0.5,
    cmErr: 0.03, precision: 1.95, reactDelay: 0.04, cmStock: 1.00,
    rangeMul: 1.00, aceBfm: true, apexAi: true, omegaAi: true, cmNoSkip: true,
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
  return !!(DIFF && (DIFF.key === 'apex' || DIFF.key === 'omega' || DIFF.apexAi || DIFF.omegaAi));
}
function setDifficulty(key) {
  const d = DIFFICULTIES[key] || DIFFICULTIES.normal;
  Object.assign(DIFF, d);
  DIFF.apexAi = !!d.apexAi;
  DIFF.omegaAi = !!d.omegaAi;
  DIFF.cmNoSkip = !!d.cmNoSkip;
  BEAM.minBias = d.beamMinBias;
  BEAM.wobble = d.beamWobble;
  return DIFF;
}

// ACE 난이도 전용 도그파이트(BFM) 상성 프로필:
// rateScore: 지속 선회율(Two-Circle Rate Fight, 에너지 유지 선회) 강점 지수
// radiusScore: 순간 기수 지향 및 고받음각 최소 반경 선회(One-Circle Radius Fight) 강점 지수
// energyScore: 추중비·고속 수직 기동(Vertical / Boom & Zoom) 강점 지수
// cornerSpd: 각 기체가 최적 선회율을 발휘하는 코너 속도(m/s)
const BFM_PROFILE = {
  // 플레이어 및 공통 기체
  f16:   { rateScore: 9.5, radiusScore: 6.0, energyScore: 8.0, cornerSpd: 225, style: 'TWO_CIRCLE' },
  f16v:  { rateScore: 9.8, radiusScore: 6.2, energyScore: 8.2, cornerSpd: 225, style: 'TWO_CIRCLE' },
  f18:   { rateScore: 6.2, radiusScore: 9.5, energyScore: 6.5, cornerSpd: 175, style: 'ONE_CIRCLE' },
  ea18g: { rateScore: 5.8, radiusScore: 8.8, energyScore: 6.2, cornerSpd: 180, style: 'ONE_CIRCLE' },
  f15:   { rateScore: 7.4, radiusScore: 5.8, energyScore: 9.4, cornerSpd: 245, style: 'VERTICAL' },
  f15ex: { rateScore: 7.2, radiusScore: 5.6, energyScore: 9.2, cornerSpd: 245, style: 'VERTICAL' },
  su24:  { rateScore: 5.0, radiusScore: 4.5, energyScore: 7.5, cornerSpd: 250, style: 'VERTICAL' },
  su34:  { rateScore: 6.5, radiusScore: 6.0, energyScore: 7.8, cornerSpd: 235, style: 'TWO_CIRCLE' },
  tu22:   { rateScore: 3.0, radiusScore: 2.5, energyScore: 8.5, cornerSpd: 290, style: 'VERTICAL' },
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
};

// 기체별 비행 포락선(Envelope) · 전투 교리 · 전력 지수 통합 산출 (로컬 OMEGA AWACS & 리플레이 코칭 공용)
function getAirframeCombatProfile(acOrKey) {
  const isObj = acOrKey && typeof acOrKey === 'object';
  const rawKey = String(isObj ? (acOrKey.key || acOrKey.ace || acOrKey.code || 'f16') : (acOrKey || 'f16'));
  const k = rawKey.toLowerCase();
  const acObj = isObj ? acOrKey : (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k] ? AIRCRAFT[k] : null);
  const bfm = BFM_PROFILE[k] || BFM_PROFILE[rawKey] || BFM_PROFILE['16'];

  const isGunship = k === 'ac130' || !!(acObj && acObj.isAc130);
  const isSubsonicAttacker = k === 'a10' || (acObj && acObj.noAb && !isGunship);
  const isHeavyBomber = k === 'tu22' || k === 'su24' || k === 'su34' || k === '34';
  const isInterceptor = k === 'mig31' || k === 'mig31k' || k === '31';
  const isExperimental = ['x40', 'cfa44', 'pwmk1', 'adfx02'].includes(k);
  const isGen5 = ['f22', 'su57', 'f35c', 'f35b', 'f35c_nuke', '22', '57'].includes(k) || !!(acObj && acObj.stealthLock);
  const isGen45 = ['su35', '35', 'rafale', 'rafale_f5', 'f15ex', 'f16v'].includes(k);

  let airframeClass = 'GEN4_FIGHTER';
  let classLabelKo = '4세대 전술 전투기';
  let powerRating = 72;
  let maxKt = 1150;
  let optimalBandKt = [330, 460];
  let stallWarnMs = 102;
  let doctrineKo = '코너 속도 유지와 에너지 관리·BVR/WVR 균형 교전';

  if (isGunship) {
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
    powerRating = (k === 'f22' || k === 'su57' || k === '22' || k === '57') ? 92 : 86;
    maxKt = 1350;
    optimalBandKt = [300, 470];
    stallWarnMs = 88;
    doctrineKo = '스텔스 선제 BVR 타격, 고에너지 수직 기동 및 TVC/고받음각 근접 제압';
  } else if (isGen45) {
    airframeClass = 'GEN45_SUPERMANEUVER';
    classLabelKo = '4.5세대 최상위 제공기';
    powerRating = (k === 'su35' || k === '35') ? 87 : 83;
    maxKt = 1320;
    optimalBandKt = (k === 'su35' || k === '35' || k === 'rafale') ? [285, 430] : [330, 475];
    stallWarnMs = (k === 'su35' || k === '35' || k === 'rafale') ? 84 : 96;
    doctrineKo = '고추중비 에너지전·BVR 압박과 필요 시 TVC/원서클 고받음각 마무리';
  } else {
    // 4세대 전투기 세부 조정
    if (k === 'f18' || k === 'ea18g' || k === '18') {
      powerRating = 73;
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

// 노칭(빔) 난이도. 레이더/미사일 락 해제 판정 4곳 공통 (플레이어 레이더, 적 레이더, 미사일 데이터링크, PITBULL 시커).
// probMul: notchProb 곡선(틱당 해제 확률) 배율 (1.0 = 이전 동작). holdT: |range-rate|<5m/s 가 이 시간(s) 지속되면 확정 해제 (이전 2.0).
const NOTCH = { probMul: 0.4, holdT: 3.5 };
// 호위기 기만체(CM) 사출: taus=충돌 몇 초 전에 사출 시도할지, fireProb=각 시도가 실제 실행될 확률,
// pairs=1회 사출당 (플레어+채프) 쌍 수 (플레이어 F키는 3쌍), minGap=연속 사출 최소 간격(s).
const CM = { taus: [5, 3.5, 2], fireProb: 0.85, pairs: 2, minGap: 2.0 };
// 기만체 묶음(플레어+채프 1회 사출분) 쿨타임: 적은 슬롯 slots개, 플레이어는 playerSlots개를 갖고, 한 번 쓴 슬롯은 reload초 뒤에 다시 쓸 수 있다.
// 즉 짧은 시간에 뿌릴 수 있는 건 최대 slots묶음이고 나머지는 재장전을 기다려야 한다(재고 st.cm과는 별개).
const CM_BUNDLE = { slots: 2, playerSlots: 5, reload: 10 };   // 적 2묶음 / 플레이어 5묶음(최대 5세트까지 연속 사출)
// 호위기 빔 기동 오차: 방향 편향 = 부호 랜덤 x [minBias, DIFF.beamErr/DIFF.precision]°(최소값 이상이라 '완벽한 빔' 없음)
// + 시간에 따라 흔들리는 성분(진폭 wobble°, 주기 periodMin~periodMax s).
const BEAM = { minBias: 3, wobble: 6, periodMin: 3, periodMax: 6 };
// 채프가 레이더 유도 미사일(AIM-120/AIM-7)을 유혹할 확률 배율. enemy=적기가 뿌린 채프(플레이어 미사일 대상), player=플레이어가 뿌린 채프.
const CHAFF = { enemy: 0.7, player: 1.0 };

// 플레이어 기체 3종 (docs 01 §3.1.1 제원표, 05 §1.1 체력, 09 RWR 오차). 추력 lbf, 중량 lb 기준.
// 표에 없는 값(날개면적 S, cd0, k, clA, aStall, clMax, gearH)은 실제 제원/F-16 기준 추정값 -> 플레이테스트로 조정.
// loadouts: 미션1 선택 가능 무장 (aim120/aim7/aim9 발수). gun: 기총 탄수. rwrDeg: RWR 기본 방위 오차(deg, 난이도 배율 DIFF.rwrErr 별도).
// 연료 소모율 burnDry = SFC x 드라이 추력 / 3600 x 0.8 (lb/s), AB = x3.
// 기체별 정적 불안정성(Relaxed Static Stability) 프로필
// div: 받음각(AoA) 발산 계수 (클수록 FCS OFF 시 기수가 작은 받음각에도 스스로 확 들리거나 꺾임)
// pitchBoost: FCS OFF 시 해방되는 순간 피치 기동성 배율
// damp: 각속도 감쇠율 (낮을수록 관성으로 미끄러지듯 휙 돌아가 수동 제어가 어려워짐)
const RSS_PROFILE = {
  f16:   { div: 2.2, pitchBoost: 1.45, damp: 3.5 }, // 세계 최초 정적 불안정 FBW 전투기
  f16v:  { div: 2.3, pitchBoost: 1.45, damp: 3.5 },
  f18:   { div: 1.5, pitchBoost: 1.35, damp: 4.5 }, // 고받음각 특화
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
    wetN: 31500 * LBF, dryN: 19200 * LBF,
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
    emptyLb: 31700, fuelLb: 13455,
    wetN: 58400 * LBF, dryN: 35600 * LBF,
    burnDry: (0.76 * 35600 / 3600) * 0.8, abMul: 3,
    S: 56.5, cd0: 0.015, k: 0.10,
    clA: 0.085 * R2D, aStall: 17 * D2R, clMax: 1.5, maxAoA: 22 * D2R, fcsAoA: 21 * D2R,
    pr: 45 * D2R, rr: 130 * D2R, yr: 24 * D2R,
    fcsG: 9, structG: 12, hp: 170, gearH: 1.9,
    gun: 512, rwrDeg: 1.0,
    loadouts: [{ aim120: 8, aim7: 0, aim9: 4 }, { aim120: 4, aim7: 4, aim9: 4 }],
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
    fcsG: 9, structG: 12, hp: 170, gearH: 1.9,
    gun: 512, rwrDeg: 1.0,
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
    maxStt: 6, sttPeriphery: 5.0, twsPenalty: 0.75,   // 동시 STT 6기(스텔스/TVC가 없는 대신 각색) / STT 중 주변 표적을 5초 간격으로 느리게 갱신 / TWS 다표적 갱신 지연을 75%만 받음
    loadouts: [{ aim120: 8, aim7: 0, aim9: 2 }, { aim120: 0, aim7: 8, aim9: 2 }],   // 2번 구성: AIM-7M x8 (킬로 AIM-7P 마스터리, MASTERY)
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
// Su-34 (기체 마스터리, AC_MASTERY.su24): Su-24M으로 25킬 달성 시 선택 화면에서 U키로 Su-24M과 토글(카드가 사라지지 않음 - swap형 F-16V와 다름).
// 레이더를 탑재해 R-77M(aim120 표시명)·R-73(aim9 표시명)을 운용하고(noRadar 아님), 가변익 없이 고정 후퇴익. 실제 제원: 자체중량 22,500kg, 내부연료 12,100kg,
// AL-31FM1 x2(추력 약 132.5kN/76kN x2). 애프터버너 연료 소모(abMul)는 다른 기체(3)의 2배(6) - 함부로 쓰면 금방 바닥난다는 의도.
// 비무장 FCS 9G / 구조한계 11G. 무장은 미션 구분 없이 한 세트(다목적기 컨셉): Gsh-30-1 180발 + R-77M x4 + R-73 x2 + Kh-29TE x2(아래 KH29) + FAB-1500 x1.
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
AIRCRAFT.su34.loadouts4 = [{ aim120: 8, aim7: 0, aim9: 4, kh29: 2, bomb: 'fab1500', bombs: 1, bombArms: [0.6] }];   // 미션 5(협곡/에이스전): 공대공 미사일 2배 (R-77M x8, R-73 x4) + Kh-29TE LOAL x2
// EA-18G "그라울러" (기체 마스터리, AC_MASTERY.f18): F/A-18E로 25킬 달성 시 해금되는 토글형(U키로 F/A-18E ↔ EA-18G, 카드는 안 사라짐).
// 실기와 같이 내부 기총이 없다(gun:0, 그 공간에 재밍 장비). 사이드와인더(AIM-9)도 빼고 재밍 포드(hasJammer, JAM/toggleJam/inJamRange, J키)를 싣는다.
// 포드 무게로 기동성 소폭 저하(pr/rr/yr x0.92). AIM-120은 F/A-18E와 동일(x8), maxStt/twsPenalty도 그대로 계승.
AIRCRAFT.ea18g = Object.assign({}, AIRCRAFT.f18, {
  key: 'ea18g', name: 'EA-18G', desc: '전자전기 / 재밍 포드, 기총 없음',
  gun: 0, hasJammer: true,
  pr: AIRCRAFT.f18.pr * 0.92, rr: AIRCRAFT.f18.rr * 0.92, yr: AIRCRAFT.f18.yr * 0.92,
  loadouts: [{ aim120: 8, aim7: 0, aim9: 0 }, { aim120: 0, aim7: 8, aim9: 0 }],
});
AIRCRAFT.ea18g.loadouts2 = [{ bomb: 'mk84', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim7: 0, aim9: 0, agm: 2 }];   // F/A-18E 미션2 구성과 동일(AIM-9만 제외)
AIRCRAFT.ea18g.loadouts4 = [{ bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], aim120: 4, aim7: 0, aim9: 0 }];   // 미션 5: F/A-18E 기반 공대공 암람 2배(4발)
// JAM: EA-18G 재밍 포드. range(50km) 안의 레이더 유도 미사일 유도가속을 적은 enemyMul(0.3)로 깎고 아군은 allyMul(1.5)로 늘리며,
// 채프 유혹 확률도 아군은 allyChaffMul(0.7, 덜 속음)·적은 enemyChaffMul(1.3, 더 잘 속음)로 바꾼다. charges(3)묶음, 묶음당 cooldown(60s), 1회 duration(45s).
const JAM = { range: 50000, duration: 45, cooldown: 60, charges: 3, enemyMul: 0.3, allyMul: 1.5, enemyChaffMul: 1.3, allyChaffMul: 0.7 };
// DIRCM (Su-57 전용 지향성 적외선 방해장비, 101KS-O): 항시 자동 가동. MAWS(7km)에 감지된 적 IR/IIR 미사일 중
// 기수 전방 180°(반각 90°, 후방 사각지대 제외) 이내의 미사일 1기에 붉은 레이저를 최대 maxT(1.5초)간 조사한다.
// 조사 시간에 비례해 미사일의 유도력(가속도)이 100% -> 0%로 선형 감소하며, 1.5초 도달 시 유도가 완전히 풀린다(lost = true).
// 동시 대응 1기, 슬롯 charges(3)회, 슬롯당 재충전 대기시간 cooldown(30초).
const DIRCM = { range: 7000, fovDeg: 90, maxT: 1.5, cooldown: 30, charges: 3 };
// 미션 2 무장 구성 (대공망 제압). bomb=폭탄 종류, bombs=발수, bombArms=파일런별 롤축 거리 계수(바깥일수록 큼, 큰 값부터 먼저 투하).
// agm=AGM-65 발수 (정밀유도 공대지미사일, 아래 AGM 정의 참고). 암람(aim120)을 기체별로 2발씩 줄이고 그만큼 AGM-65를 싣는다.
// 파일런 계수(docs 01 §3.4.1): 동체 0.2 / 날개 안쪽 0.6 / 바깥 1.0. 무거운 폭탄은 동체·안쪽에 단다.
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
AIRCRAFT.f15.loadouts2 = [{ bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], aim120: 2, aim7: 0, aim9: 2, agm: 2 }];
AIRCRAFT.f15ex.loadouts2 = [{ bomb: 'mk84', bombs: 6, bombArms: [0.6, 0.6, 0.6, 0.2, 0.2, 0.2], aim120: 2, aim7: 0, aim9: 2, agm: 4 }];   // F-15E 대비 폭탄 +2·AGM-65 +2
AIRCRAFT.f18.loadouts2 = [{ bomb: 'mk84', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim7: 0, aim9: 2, agm: 2 }];
// Su-24M 미션2: AGM-65 없이 Mk83 + Kh-59ME(수동유도, key 7)로 공대지를 수행 - 자동유도(AGM)와는 다른 플레이스타일.
AIRCRAFT.su24.loadouts2 = [
  { bomb: 'mk83', bombs: 2, bombArms: [0.6, 0.6], aim120: 0, aim7: 0, aim9: 4, agm: 0, kh59: 2 },
  { bomb: 'rbk500', bombs: 6, bombArms: [0.6, 0.6, 0.35, 0.35, 0.2, 0.2], aim120: 0, aim7: 0, aim9: 4, agm: 0, kh59: 2 },
  { bomb: 'pbk500u', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], aim120: 0, aim7: 0, aim9: 4, agm: 0, kh59: 2 },
];
// 미션 5 로드아웃 (협곡 침투 & 에이스전 대비 - 공대공 미사일 수량 2배 증량)
AIRCRAFT.f18.loadouts4 = [{ bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], aim120: 2, aim7: 0, aim9: 4 }];   // 공대지(Mk84 x4) 유지 + 공대공 2배(AIM-120 x4, AIM-9X x8)
AIRCRAFT.su24.loadouts4 = [
  { bomb: 'mk83', bombs: 2, bombArms: [0.6, 0.6], aim120: 0, aim7: 0, aim9: 4, kh59: 2 },
  { bomb: 'rbk500', bombs: 6, bombArms: [0.6, 0.6, 0.35, 0.35, 0.2, 0.2], aim120: 0, aim7: 0, aim9: 4, kh59: 2 },
  { bomb: 'pbk500u', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], aim120: 0, aim7: 0, aim9: 4, kh59: 2 },
];
// ---------- 해금 기체 3종 (미션 4 에이스전에서 해당 에이스를 격추하면 플레이어블로 해금, ACE_PLAYABLE/UNLOCKS 참고) ----------
// 해금 후에는 실기 명칭을 그대로 보여준다(해금 전에는 어디에도 노출되지 않으며, 미션 4 에이스는 콜사인/RWR 숫자만 쓴다 - docs 15 §0 변형). 기동한계=structG(초과 시 손상), FCS 락=fcsG.
// 물리 수치 중 사용자 지정이 아닌 값(날개면적, 추력, 중량, 받음각 등)은 실제 제원 기반 추정값이다.
// stealthLock: 적기 레이더 유도 미사일에 락온되는 거리(m, aiRadar). maxStt: 동시 STT 수. sttPeriphery: STT 중 나머지 표적을 갱신하는 간격(s, 클수록 느림). twsPenalty: TWS 다표적 갱신 지연(표적이 늘수록 길어지는 주기)을 받는 비율(기본 1, F-22A 0.25 / Su-57 0.5 / F/A-18E 0.75).
// maws: 7km 이내 접근 미사일(IR 포함)을 RWR에 `M`으로 표시.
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
  // 추력편향 노즐(TVC): X 키로 토글(공중에서만 작동). g=당김 시 낮은 속도에서도 보장되는 법선 가속(G, fcsG 이하), gNeg=미는 방향, gYaw=요 방향 측면 가속,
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
// Su-35S 미션 2·4: 공대지 (FAB-1500 x3 = 폭탄 슬롯 5번, KAB-500 x4 = AGM 슬롯 6번에 `agmKind`로 대체). 공대공 무장 없음. F-22A/Su-57은 공대지 무장이 없어 미션 2·4 불가.
AIRCRAFT.su35.loadouts2 = [{ bomb: 'fab1500', bombs: 3, bombArms: [0.6, 0.6, 0.2], aim120: 0, aim7: 0, aim9: 0, agm: 4, agmKind: 'kab500' }];
AIRCRAFT.su35.loadouts4 = [{ bomb: 'fab1500', bombs: 3, bombArms: [0.6, 0.6, 0.2], aim120: 8, aim7: 0, aim9: 4, agm: 4, agmKind: 'kab500' }];   // 미션 5: 공대지 + 에이스전 대비 공대공 2배(R-77M x8, R-73 x4)
let loadoutsOf = (ac, mission) => {
  if (mission === 7 && typeof getMission7Loadouts === 'function') {
    return getMission7Loadouts(ac, false);
  }
  if (ac && (ac.key === 'f35c' || ac.key === 'f35b') && (mission === 1 || mission === 4 || mission === 6)) {
    return (typeof f35SixAmraamUnlocked === 'function' && f35SixAmraamUnlocked()) ? F35C_AA_MASTERY : F35C_AA_BASE;
  }
  let baseList;
  if (mission === 12 || mission === 13) {
    baseList = ac.loadouts4 || ac.loadouts2 || ac.loadouts3 || ac.loadouts;
  } else if (mission === 10 && typeof getMission10Loadouts === 'function') {
    baseList = getMission10Loadouts(ac);
  } else if (mission === 8 || mission === 9) {
    baseList = ac.loadouts9 || ac.loadouts8 || ac.loadouts2 || ac.loadouts3 || ac.loadouts;
  } else {
    baseList = mission === 2 ? ac.loadouts2 : mission === 3 ? (ac.loadouts3 || ac.loadouts2 || ac.loadouts) : mission === 5 ? ac.loadouts4 : ac.loadouts;
  }
  if (ac && ac.key === 'su35' && typeof acMasteryOn === 'function' && acMasteryOn('su35') && Array.isArray(baseList)) {
    return baseList.map((lo) => Object.assign({}, lo, { aim7: (lo.aim7 || 0) + 2, aim7Type: 'r37' }));
  }
  return baseList;
};

// ---------- 미션 2: 폭탄 / 지상 위협 ----------
// 폭탄: lb=중량(질량·둔화 계산), cdA=항력면적(m^2), radius=폭발 반경(m), dmg=중심 피해량. 반경 끝에서 피해는 30%로 감쇠(docs 08 §9).
const BOMB = {
  // 한 발로 묶음(SAM + AAG 2, 약 30m)을 정리할 수 있도록 반경·피해를 넉넉히 잡았다 (아케이드).
  // 피해 = dmg x (1 - 0.7 x 거리/radius). 계산상 SAM 중심에서 Mk83 약 12m / Mk84 약 29m 이내면 묶음 3기 모두 파괴, 그보다 멀면 일부만 파괴.
  mk83: { name: 'Mk 83', lb: 1000, massKg: 454, cdA: 0.020, radius: 35, dmg: 750 },
  mk84: { name: 'Mk 84', lb: 2000, massKg: 907, cdA: 0.025, radius: 45, dmg: 1050 },
  // FAB-1500 (Su-35S/Su-34): 675kg 초중량 탄두 반영 (반경 55m, 피해 1,280)
  fab1500: { name: 'FAB-1500', lb: 3300, massKg: 1500, cdA: 0.032, radius: 55, dmg: 1280 },
  // FAB-5000 (BM-335 Lindwurm 전용): 5,000kg급 초거대 전략 고폭 항공폭탄 (반경 260m 광역 초토화, 피해 2,400)
  fab5000: { name: 'FAB-5000', lb: 11000, massKg: 5000, cdA: 0.036, radius: 260, dmg: 2400, heavyBlast: true },
  kab500: { name: 'KAB-500', lb: 1100, massKg: 500, cdA: 0.022, radius: 38, dmg: 800 },
  gbu31: { name: 'GBU-31 JDAM', lb: 2036, massKg: 924, cdA: 0.021, radius: 48, dmg: 1100 },
  gbu32: { name: 'GBU-32 JDAM', lb: 1013, massKg: 459, cdA: 0.017, radius: 37, dmg: 780 },
  b61: { name: 'B-61 Mod 12', lb: 825, massKg: 374, cdA: 0.012, radius: 6000, dmg: 99999 },
  // CBU-87 CEM (Combined Effects Munition): SUU-65B 디스펜서가 낙하하다가 지면 상공 burstAGL(180m)에서 공중 개방(Airburst)되어
  // BLU-97/B 자탄(submunitions) 다수를 원뿔 형태로 살포, 반경 115m 일대를 융단 폭격한다.
  cbu87: { name: 'CBU-87', lb: 950, massKg: 430, cdA: 0.024, radius: 115, dmg: 850, cluster: true, burstAGL: 180, subCount: 30, subRadius: 36, subDmg: 240 },
  // CBU-105 WCMD SFW (풍향보정 센서 신관 대전차 확산탄): GPS/INS 꼬리날개(WCMD)로 고고도 정밀 유도 낙하(최대 18km, 4.2G 보정) 후
  // 상공 220m에서 개방되어 BLU-108 지능형 스키트(Skeet) 자탄 20발이 반경 165m 내 지상·방공·장갑·함정 표적을 능동 추적 타격한다.
  cbu105: { name: 'CBU-105 WCMD', lb: 950, massKg: 430, cdA: 0.023, radius: 130, dmg: 900, cluster: true, wcmd: true, wcmdRange: 18000, wcmdGmax: 4.2, burstAGL: 220, smartSub: true, subCount: 20, subSeekRange: 165, subGmax: 9.0, subRadius: 24, subDmg: 360, subLabel: ' BLU-108 Skeet', burstCall: 'CBU-105 WCMD AIRBURST — BLU-108 SKEET DEPLOY' },
  // RBK-500 러시아 무유도 집속탄: 500kg급 디스펜서가 지면 상공 200m에서 공중 개방되어 PTAB-1M·AO-2.5RT 자탄 34발을 광역 원뿔 살포
  rbk500: { name: 'RBK-500', lb: 1100, massKg: 500, cdA: 0.025, radius: 125, dmg: 920, cluster: true, burstAGL: 200, subCount: 34, subRadius: 38, subDmg: 245, subLabel: ' PTAB-1M 자탄', burstCall: 'RBK-500 AIRBURST — PTAB-1M DISPENSE' },
  // PBK-500U 드렐 러시아 유도 활강 집속탄: GLONASS·관성 활강 유도 최대 24km 후 240m 상공에서 SPBE-K 지능형 대전차 자탄 15발 능동 탑어택
  pbk500u: { name: 'PBK-500U Drel', lb: 1190, massKg: 540, cdA: 0.019, radius: 140, dmg: 980, cluster: true, wcmd: true, glideLift: 0.34, wcmdRange: 24000, wcmdGmax: 3.8, burstAGL: 240, smartSub: true, subCount: 15, subSeekRange: 185, subGmax: 9.2, subRadius: 25, subDmg: 440, subLabel: ' SPBE-K 자탄', burstCall: 'PBK-500U DREL AIRBURST — SPBE-K DEPLOY' },
  // AGM-62 Walleye (미국 냉전기 1,100파운드 TV 광학유도 활공폭탄, 3세대 기본 정밀타격 무장)
  walleye: { name: 'AGM-62 Walleye', lb: 1125, massKg: 510, cdA: 0.017, radius: 28, dmg: 920, glideLift: 0.36, walleyeGlide: true },
  // BL755 (영국 냉전기 600파운드 대전차·대함 클러스터 폭탄, 147발 성형작약 자탄 살포)
  bl755: { name: 'BL755', lb: 600, massKg: 277, cdA: 0.020, radius: 95, dmg: 680, cluster: true, burstAGL: 165, subCount: 24, subRadius: 30, subDmg: 205, subLabel: ' BL755 자탄', burstCall: 'BL755 AIRBURST — 147 SUBMUNITIONS DISPENSE' },
};
// 외부 무장 둔화 (docs 01 §3.4 / §3.4.1): massRatio = 1 + 폭탄중량/공허중량.
// 회전속도 = 기본 / massRatio x 파일런 계수. 롤 계수 = 1/(1 + Σ(w·rollArm²)·rollK), 피치 계수 = 1/(1 + Σ(w·pitchArm)·pitchK) (w = 폭탄중량/공허중량).
// 미사일(AIM-9/AIM-120/AIM-7/R-37M/AGM-65/Kh-59ME/Kh-29TE)도 질량(가속·실속·V속도)뿐 아니라 폭탄과 같은 식으로 회전 둔화에 반영한다 (발사하면 재고가 줄어 즉시 회복).
// 이전에는 미사일이 회전 둔화에서 빠져 있었다(미션 1 조종감 유지 목적). 되돌리려면 sim.js storesAgility 의 '미사일 중량' 블록을 제거.
// missileArm: 미사일 종류별 파일런 계수(롤 둔화의 지렛대 팔). i번째 발이 배열[i]를 쓰고 발수가 더 많으면 마지막 값을 반복한다. 0.6=바깥 파일런, 0.2=안쪽/동체 쪽.
// dragMul: 폭탄+랙 외부 항력 = 발수 x cdA x dragMul / 날개면적.
// 외부 무장 둔화 및 항력 페널티:
// - EASY / NORMAL: 폭탄(BOMB)과 F-15EX 과적재만 둔화·항력 페널티에 반영되고 일반 미사일은 조종성/외부항력 페널티에서 제외된다.
// - HARD / ACE (isHardStoresPenalty): 폭탄뿐 아니라 모든 미사일류가 각자의 실제 중량(lb)과 파일런 위치(missileArm)에 비례해
//   롤·피치·요 회전 관성 둔화 및 외부 기생항력(cdA = lb * cdAPerLb, 단 스텔스기 내부무장창 탑재 무장은 외부항력 0)을 발생시킨다.
const STORES = {
  rollK: 2.4, pitchK: 1.15, pitchArm: 0.42, dragMul: 3.0,
  cdAPerLb: 0.000009, // 외부 파일런 장착 미사일 1lb당 항력면적(m^2): 예) 500lb 미사일 = 0.0045m^2, 4500lb 킨잘 = 0.0405m^2
  internalAc: ['f22', 'su57', 'f35c', 'f35b', 'f35c_nuke', 'f35a_eur', 'su75', 'x40', 'cfa44', 'pwmk1'], // 내부 무장창 탑재 기체(외부 파일런 기생항력 면제 및 동체 중심 가까이에 수납되어 롤 관성 팔 길이 축소)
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
// 지상 위협. AAG=대공포(예측사격+탄막), SAM=3단계 레이더(탐색→록온→발사).
// AAG sigma: 조준 오차(rad, 균등분포 ±). 거리 3km에서 ±sigma*3000 m 산포.
// rate↑(연사력), burstOff↓(점사 간 휴지)로 사격 템포를 높임: 버스트당 더 많은 탄 + 버스트 사이 간격 축소.
const AAG = { name: 'AAG', hp: 100, radius: 10, range: 4500, minRange: 200, rate: 18, burstOn: 1.2, burstOff: 0.4, muzzle: 1000, dmg: 3, sigma: 0.015, life: 6.0 };
// SAM: lockTime=록온 후 발사까지(경고) 시간, minAGL=이 고도 이하는 지면 클러터로 록온 불가, reload=재장전, stock=사이트당 미사일 수.
const SAM = { name: 'SAM', hp: 120, radius: 15, searchRange: 30000, lockRange: 25000, minRange: 1500, lockTime: 4.0, reload: 14, stock: 4, minAGL: 50, antennaH: 6 };
const SAM_FRAG = [[0.10, 0, 0], [0.50, 10, 30], [0.85, 30, 50], [1.01, 50, 70]]; // [누적확률, 최소, 최대]
// AGM-65 매버릭 (공대지 정밀유도미사일, 미션2). TV/레이저 시커로 조준점을 고정해 발사 - 표적을 추적하는 게 아니라
// "발사 시점에 지정한 좌표"로 직행해 정확히 명중한다 (채프/빔/노칭 무관). 실제 제원 참고: massKg~210kg(463lb), 사정거리 약 20km.
// speed/accel/turn은 좌표 고정형 유도를 구현하기 위한 게임용 단순 운동 모델(가속→순항속도, 선회율 제한)이며 실측값이 아니다.
// zoom: 6번(AGM) 선택 시 추가되는 화면 확대 배율 (우클릭 확대와 별도로 중첩).
// lookSensMul: 6번(AGM) 선택 중 Left Alt 프리캠 마우스 감도 배율. 확대된 화면에서 정밀 조준이 가능하도록 기본 감도보다 낮춘다.
const AGM = { name: 'AGM-65', lb: 463, speed: 320, accel: 65, boostDur: 4.5, glideDecel: 4.2, minGlideSpd: 215, trackSnapRange: 450, turn: 22, radius: 10, dmg: 540, range: 20000, life: 90, zoom: 2.2, lookSensMul: 0.35 };
// KAB-500 (Su-35S, 미션 2·4): AGM-65 슬롯(6번)에 대신 들어가는 유도 폭탄. 매버릭처럼 조준(확대 + 프리캠으로 지점 지정, range 안에서 발사)하지만
// 추진기관이 없어 폭탄처럼 중력+항력으로 떨어진다(BOMB.kab500 물리). 낙하하면서 지정 지점 쪽으로 선회할 수 있는 힘은 gmax(G)뿐이라,
// 고도·속도가 부족하면 지정 지점에 못 미친다. 채프/빔 무관. zoom/감도는 AGM과 공유.
const KAB = { name: 'KAB-500', lb: 1100, range: 15000, gmax: 3, radius: 38, dmg: 800 };
// 냉전기 3세대 실존 공대지/대함 지령유도미사일 & 광학유도 활공폭탄 (무료 기본 무장)
const AGM12 = { key: 'agm12', name: 'AGM-12B Bullpup', lb: 571, speed: 580, accel: 165, boostDur: 2.2, glideDecel: 14, minGlideSpd: 260, trackSnapRange: 280, turn: 16, radius: 12, dmg: 430, range: 11500, life: 45, zoom: 1.8, lookSensMul: 0.42 };
const KH23 = { key: 'kh23', name: 'Kh-23M', lb: 637, speed: 680, accel: 200, boostDur: 2.0, glideDecel: 16, minGlideSpd: 290, trackSnapRange: 270, turn: 15, radius: 13, dmg: 440, range: 10500, life: 40, zoom: 1.8, lookSensMul: 0.42 };
const AS30 = { key: 'as30', name: 'AS.30', lb: 1146, speed: 490, accel: 145, boostDur: 2.6, glideDecel: 10, minGlideSpd: 245, trackSnapRange: 280, turn: 15, radius: 17, dmg: 640, range: 11500, life: 48, zoom: 1.8, lookSensMul: 0.42 };
const WALLEYE = { key: 'walleye', name: 'AGM-62 Walleye', lb: 1125, range: 18000, gmax: 4.0, radius: 28, dmg: 920, isGlideBomb: true, zoom: 2.0, lookSensMul: 0.38 };
// 냉전기 3세대 실존 대레이더 미사일 (무료 기본 무장)
const AGM45 = { key: 'agm45', name: 'AGM-45 Shrike', lb: 390, speed: 680, speedSea: 540, speedHigh: 720, highAlt: 6000, accel: 185, turn: 22, hp: 55, hitRadius: 1.4, radius: 15, dmg: 520, range: 18000, weaveRange: 1800, weaveDeg: 8, weaveFreq: 2.0, life: 70 };
const KH25MP = { key: 'kh25mp', name: 'Kh-25MP', lb: 705, speed: 840, speedSea: 640, speedHigh: 860, highAlt: 6000, accel: 210, turn: 24, hp: 65, hitRadius: 1.5, radius: 18, dmg: 620, range: 26000, weaveRange: 2200, weaveDeg: 10, weaveFreq: 2.2, life: 85 };
const AS37_MARTEL = { key: 'martel', name: 'AS.37 Martel', lb: 1168, speed: 620, speedSea: 510, speedHigh: 650, highAlt: 6000, accel: 145, turn: 22, hp: 75, hitRadius: 1.7, radius: 22, dmg: 700, range: 28000, weaveRange: 2000, weaveDeg: 8, weaveFreq: 2.0, life: 95 };
// 냉전기 3세대 실존 중·소구경 비유도 로켓 (무료 기본 무장)
const ROCKET_ZUNI = { key: 'zuni', name: 'LAU-10 Zuni', lb: 125, speed: 720, accel: 240, burnT: 1.2, life: 8.5, radius: 21, dmg: 440, fireInterval: 0.16, spread: 0.0075, range: 6200 };
const ROCKET_S24B = { key: 's24b', name: 'S-24B', lb: 518, speed: 430, accel: 170, burnT: 1.1, life: 8.0, radius: 28, dmg: 760, fireInterval: 0.24, spread: 0.0065, range: 5200 };
const ROCKET_SNEB68 = { key: 'sneb68', name: 'SNEB 68mm', lb: 16, speed: 690, accel: 230, burnT: 1.0, life: 8.0, radius: 15, dmg: 215, fireInterval: 0.09, spread: 0.009, range: 5200 };
const ROCKET_TYPE90 = { key: 'type90', name: 'Type 90-1', lb: 38, speed: 680, accel: 225, burnT: 1.05, life: 8.0, radius: 18, dmg: 315, fireInterval: 0.13, spread: 0.0085, range: 5400 };
function isGen3StarterAgm(kind) { return kind === 'agm12' || kind === 'kh23' || kind === 'as30' || kind === 'walleye'; }
function isGen3StarterArm(kind) { return kind === 'agm45' || kind === 'kh25mp' || kind === 'martel'; }
const agmSpec = (p) => {
  const k = p && p.agmKind;
  if (k === 'kab500') return KAB;
  if (k === 'agm12') return AGM12;
  if (k === 'kh23') return KH23;
  if (k === 'as30') return AS30;
  if (k === 'walleye') return WALLEYE;
  return AGM;
};   // 6번 슬롯 무장 사양
// GBU-39 SDB (F-22A 내부 무장창 전용 소구경 정밀유도 활공폭탄, key 5):
// 실제 제원: 중량 285lb(129kg), 길이 1.8m, DiamondBack 접이식 활공 날개 전개 시 활공비(L/D) 약 17:1.
// 250lb 소구경 정밀 관통탄으로 폭발 반경은 18m로 좁지만 강화 구조물(×1.30)·장갑(×1.15) 관통 효율이 높고 극소형 RCS로 방공망 탐지 거리가 축소된다.
const SDB = {
  name: 'GBU-39 SDB', lb: 285, massKg: 129,
  deployT: 0.7, glideLD: 16.5, turn: 26, gmax: 4.5,
  minGlideSpd: 145, diveDist: 1800, terrainMargin: 85,
  hp: 65, hitRadius: 1.5, radius: 18, dmg: 560,
  samDetectMul: 0.45, ciwsInterceptMul: 0.50,
  minRange: 1200, maxCapRange: 55000, autoSnapConeDeg: 35, life: 260
};
// GBU-31(V)3/B JDAM (F-35C 내부 무장창 탑재 2,000lb급 INS/GPS 정밀유도폭탄, key 5):
const GBU31 = {
  name: 'GBU-31 JDAM', lb: 2036, massKg: 924,
  deployT: 0.4, glideLD: 5.2, turn: 24, gmax: 4.5,
  minGlideSpd: 155, diveDist: 1400, terrainMargin: 60,
  hp: 95, hitRadius: 2.0, radius: 48, dmg: 1100,
  minRange: 600, maxCapRange: 24000, autoSnapConeDeg: 45, life: 180
};
// GBU-32(V)2/B JDAM (F-35B 내부 무장창 전용 1,000lb급 INS/GPS 정밀유도폭탄, key 5):
const GBU32 = {
  name: 'GBU-32 JDAM 1000lb', lb: 1013, massKg: 459,
  deployT: 0.35, glideLD: 6.0, turn: 26, gmax: 4.8,
  minGlideSpd: 150, diveDist: 1400, terrainMargin: 60,
  hp: 85, hitRadius: 1.8, radius: 37, dmg: 780,
  minRange: 550, maxCapRange: 26000, autoSnapConeDeg: 45, life: 185
};
// AASM-250 Hammer (Rafale F5 전용 340kg급 로켓 부스터 장착 정밀유도폭탄, key 5):
// 250kg급 Mk 82 탄체에 INS/GPS+IIR 유도 키트와 고체 로켓 부스터를 결합하여 6발 다중 동시 타격에 최적화된 표준 실전 사양.
const AASM = {
  name: 'AASM-250 Hammer', lb: 750, massKg: 340,
  deployT: 0.20, glideLD: 12.5, turn: 34, gmax: 6.5,
  rocketBoostRange: 25500, boostDur: 16.0, boostAccel: 135, maxBoostSpd: 520,
  minGlideSpd: 250, diveDist: 1800, terrainMargin: 75,
  hp: 90, hitRadius: 1.8, radius: 28, dmg: 660,
  minRange: 450, maxCapRange: 42000, autoSnapConeDeg: 55, life: 240
};
// AGM-154C JSOW (미국·한국 공용 저피탐 활공 확산 유도탄, key 5):
const JSOW = {
  name: 'AGM-154C JSOW', lb: 1095, massKg: 497,
  deployT: 0.55, glideLD: 15.5, turn: 24, gmax: 4.4,
  minGlideSpd: 145, diveDist: 1600, terrainMargin: 80,
  hp: 85, hitRadius: 1.9, radius: 56, dmg: 1240,
  samDetectMul: 0.45, ciwsInterceptMul: 0.55,
  minRange: 1400, maxCapRange: 64000, autoSnapConeDeg: 40, life: 280
};
// MBDA SPEAR 3 (유럽 차세대 소형 터보젯 초장거리 스탠드오프 군집 미사일, key 5):
const SPEAR3 = {
  name: 'MBDA SPEAR 3', lb: 200, massKg: 90,
  deployT: 0.25, glideLD: 18.0, turn: 34, gmax: 6.8,
  rocketBoostRange: 48000, boostDur: 28.0, boostAccel: 85, maxBoostSpd: 315,
  minGlideSpd: 245, diveDist: 1700, terrainMargin: 75,
  hp: 75, hitRadius: 1.4, radius: 26, dmg: 740,
  samDetectMul: 0.42, ciwsInterceptMul: 0.50,
  minRange: 700, maxCapRange: 85000, autoSnapConeDeg: 50, life: 320
};
// B61-13 전술핵 활공폭탄 (F-35C(Nuke) 일반 미션·아레나·자유비행 전용 · 미션 5.5 EAM B61-12와 완전 분리, key 5):
// 지도 핑(M) INS/GPS 유도(JDAM 동일 방식) + 정직한 3D 거리 기반 광역 폭발 (치사 9.0km / 외곽 충격파 14.5km)
const B61_13 = {
  name: 'B61-13', lb: 850, massKg: 385,
  deployT: 0.45, glideLD: 6.2, turn: 24, gmax: 4.6,
  minGlideSpd: 155, diveDist: 1500, terrainMargin: 65,
  hp: 140, hitRadius: 2.0, radius: 9000, shockRadius: 14500, dmg: 18000,
  isNukeGlide: true,
  minRange: 1200, maxCapRange: 28000, autoSnapConeDeg: 45, life: 210
};
// AGM-88G AARGM-ER (F-35C 내부 무장창 수납형 차세대 사거리 연장 초음속 대레이더/다중모드 미사일, key 6):
// 66kg WDU-48/B 파편 탄두: 레이더·방공 표적에 ×2.6 치명타, 함선 상부 레이더/마스트 ×1.35, 콘크리트 강화 벙커 ×0.65.
const AARGM = {
  name: 'AGM-88G AARGM-ER', lb: 1030, speed: 1320, speedSea: 880, speedHigh: 1320, highAlt: 7000, accel: 320, turn: 36,
  hp: 125, radius: 26, hitRadius: 2.0, dmg: 680, range: 130000, life: 180,
  weaveRange: 4000, weaveDeg: 22, weaveFreq: 3.5
};
// GAU-22/A Equalizer 25mm 외장 스텔스 건포드 (F-35C 선택 장착 옵션):
const GAU22_POD = {
  name: 'GAU-22/A', gun: 220, gunRate: 55, gunDmg: 12, lb: 330, stealthPenalty: 2000
};
// Kh-59ME (Su-24M/Su-34, key 7): TV 데이터링크 수동유도, 320kg 중탄두 반영.
const KH59 = { name: 'Kh-59ME', lb: 2050, accel: 40, maxMach: 0.95, machBonus: 0.8, turn: 28, burn: 160, life: 340, radius: 20, dmg: 960 };
// Kh-29TE (Su-34 전용 SLAM-ER식 LOAL 종말 광학유도 중공대지 미사일, key 6): 320kg 중탄두, 12km LOAL PIP 자동 조준선 + 이동표적 스냅 추적.
const KH29 = { name: 'Kh-29TE', lb: 690 / LB, speed: 580, boostDur: 7.0, boostAccel: 95, glideDecel: 5.5, minGlideSpd: 260, accel: 55, turn: 28, cruiseAlt: 1500, terrainMargin: 300, climbRate: 65, lockRange: 12000, autoLockDist: 2800, seekTurn: 24, seekFov: 60, snapRange: 650, radius: 20, dmg: 880, life: 120 };
// AGM-84H/K SLAM-ER (F-15K 전용 MITL/데이터링크 정밀 스탠드오프 미사일):
// 타우러스 대비 중단거리(life 210s)인 대신 넓은 폭발 반경(62m)과 다표적(경장갑·방공·전차·함선) 우수 피해배율을 보유.
// 현실 MITL 방식: 맵 핑 순항 중 최대 2회 목표 핑 재지정 가능, 목표 12km 내 종말 광학 PIP 수동 락온 필수(개량 전 사양: 미락온 시 자동 돌입 없음).
const SLAM_ER = {
  name: 'AGM-84H SLAM-ER', lb: 1488, massKg: 675, speed: 285, boostDur: 4.0, boostAccel: 65,
  glideDecel: 0, minGlideSpd: 265, accel: 58, turn: 34, cruiseAlt: 650, terrainMargin: 120, climbRate: 110,
  lockRange: 12000, autoLockDist: 0, noAutoLock: true, retargetMax: 2,
  seekTurn: 28, seekFov: 65, snapRange: 750, radius: 62, dmg: 1150, life: 210,
  hp: 95, hitRadius: 1.8, isSlamEr: true,
};
// Kh-69 (Su-57 내부 무장창 탑재용 차세대 스텔스 장거리 순항미사일, key 7): 310kg 관통 탄두.
const KH69 = {
  name: 'Kh-69', lb: 770 / LB, speed: 320, accel: 80, turn: 38,
  terrainMargin: 110, seaSkimAlt: 30, climbRate: 160, diveDist: 3800,
  hp: 115, hitRadius: 2.0, radius: 36, dmg: 1040, life: 360,
  weaveRange: 4200, weaveYawDeg: 26, weavePitchDeg: 18, jinkInterval: [0.22, 0.48]
};
// SCALP-EG (Rafale F5 전용 장거리 스텔스 지형추적 순항미사일, key 7): BROACH 450kg 이중 관통 탄두.
const SCALP = {
  name: 'SCALP-EG', lb: 1300 / LB, speed: 335, accel: 90, turn: 42,
  terrainMargin: 95, seaSkimAlt: 22, climbRate: 175, diveDist: 3800,
  hp: 135, hitRadius: 2.0, radius: 42, dmg: 1300, life: 400,
  weaveRange: 4400, weaveYawDeg: 28, weavePitchDeg: 20, jinkInterval: [0.20, 0.44]
};
// 미션 2 배치: 묶음(AAG 2 + SAM 1) 2개.
const MISSION2 = {
  clusters: 5, azMin: 8, azMax: 50, rangeMin: 30000, rangeMax: 52000, minSep: 8000, spacing: 15, tries: 200, minH: 150, maxSlope: 16,
  reinforce: { trigger: 2, dist: 15000, spacing: 600, mix: ['15', '27', '16', '34'] },
};

// Kh-31P "Krypton" (대레이더 미사일, key 6 / key 0): 87kg 대레이더 파편 탄두. SAM/레이더 ×2.4, 함선 ×1.25, 벙커 ×0.60.
const KH31P = {
  name: 'Kh-31P', lb: 600 / LB, speed: 1000, speedSea: 680, speedHigh: 1000, highAlt: 6000, accel: 260, turn: 32,
  hp: 105, radius: 18, hitRadius: 2.2, dmg: 620, range: 110000, life: 160,
  weaveRange: 3800, weaveDeg: 20, weaveFreq: 3.2
};

// MiG-31BM "Foxhound": 공허중량 21,820kg(48,105lb), 내부연료 16,130kg(35,560lb), 주익면적 61.6m²,
// 솔로비예프 D-30F6 터보팬 x2 (드라이 추력 20,950lbf x2 = 41,900lbf / 애프터버너 34,170lbf x2 = 68,340lbf), G한계 5G(구조 7G),
// GSh-6-23M 23mm 6연장 기관포 260발, Zaslon-M PESA 레이더(다중 STT 불가 maxStt:1, 다중 TWS 갱신 패널티 0.7배수 twsPenalty:0.7).
// 로드아웃 선택: [1] R-37M x4 + R-77M x2 + R-73 x2 / [2] Kh-31P 대레이더 미사일 x6 + R-73 x2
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
  maxStt: 1, twsPenalty: 0.7,
  ammoNames: { aim120: 'R-77M', aim9: 'R-73' },
  loadouts: MIG31_LOADOUTS,
  loadouts2: MIG31_LOADOUTS,
  loadouts3: MIG31_LOADOUTS,
  loadouts4: [
    { aim120: 4, aim7: 8, aim7Type: 'r37', aim9: 4, kh31p: 0 },
    { aim120: 0, aim7: 0, aim9: 4, kh31p: 6 },
  ],
};

// MiG-31K (U키 토글): Kh-47M2 킨잘 1발 전용 플랫폼. 레이더 및 모든 공대공 무장·기관포가 제거됨(noRadar: true, gun: 0).
const MIG31K_LOADOUTS = [{ aim120: 0, aim7: 0, aim9: 0, kh47: 1 }];
AIRCRAFT.mig31k = Object.assign({}, AIRCRAFT.mig31, {
  key: 'mig31k', name: 'MiG-31K', desc: '극초음속 타격기 / Kh-47M2 1발 (레이더·공대공 무장 불가)',
  gun: 0, gunOverheat: null, noRadar: true,
  loadouts: MIG31K_LOADOUTS,
  loadouts2: MIG31K_LOADOUTS,
  loadouts3: MIG31K_LOADOUTS,
  loadouts4: MIG31K_LOADOUTS,
});


// Dassault Rafale F4: 공허중량 10t(22,000lb)급, 내부연료 4.7t(10,360lb), 주익면적 45.7m²,
// Safran M88-2 터보팬 x2 (드라이 50kN x2 = 22,480lbf / 애프터버너 75kN x2 = 33,720lbf), 기동한계 +9G(구조 12G),
// GIAT 30/M791 30mm 리볼버 기관포 125발(2,500rpm = 초당 42발), RBE2 AESA 레이더(3기 멀티 STT, TWS 다표적 갱신 패널티 55% 경감 -> twsPenalty: 0.45), 전방 섹터 OSF IRST 탑재.
// 공대공 로드아웃(미션 1, 4): MICA IR x2 + MICA EM x4 + Meteor x2
// 공대지/다목적 로드아웃(미션 2, 5): Mk 84 x2 + MICA IR x2 + Meteor x2 (MICA EM 제외)
// 해상 타격 로드아웃(미션 3): 대함미사일(AGM-84/Exocet) x2 + MICA IR x2 + Meteor x2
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
// Rafale C F5 (공군형 25킬 개량형): SPECTRA 전방위 MAWS(8km IR 미사일 경보) 추가 + 다중 STT 4기 + 공대지(AASM Mk 84 x4, SCALP-EG x4) 및 대함(AM39 Exocet Blk2 x4) 대폭 확장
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


// ---------- F-35C Lightning II (미션 4.5 클리어 시 정식 해금) & F-35C(Nuke) (미션 4.5 전용 및 도감 U키 기밀 파생형) ----------
// 공대공 임무(미션 1, 4): 기본 4 암람(F-35C 15킬 마스터리 달성 후 최대 6 암람) + GAU-22/A 기총 포드 탈부착 선택(장착 시 스텔스 피탐 5km -> 7km)
// 공대공대지/대함 임무(미션 2, 3, 5): [GBU-31 JDAM x2 + AIM-120 x2] 또는 [AGM-88G AARGM-ER x2 (암람 없음)] x 기총 포드 유무 = 총 4가지 선택 가능!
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
// data.js 내 AIRCRAFT.f35c 부분 수정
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

// F-35B Lightning II (STOVL 수직/단거리 이착륙 & VIFF 리프트팬 추력편향 강습형, U키로 F-35C와 전환):
// 리프트 팬 탑재로 인해 내부 연료량(13,500 lb)이 C형보다 적고 내부 무장창에 2,000lb 폭탄(GBU-31)을 넣을 수 없어
// 1,000lb급 GBU-32 JDAM x2 (또는 Mk 83 1,000lb x2 / GBU-39 SDB x8)을 탑재한다.
// 대신 X키를 누를 때마다 [0° 기본 비행 -> 45° STOL/VIFF -> 90° VTOL/VIFF -> 0° 기본] 순서로 3베어링 스위블 노즐과 리프트 팬이 회전(초당 40°)하며 실제 추력 벡터를 꺾는다!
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

// AN/ALQ-131 ECM 재머 포드 (A-10C 탑재, 항시 자동 가동): 나를 향하는 15km 이내의 모든 적 레이더 유도 미사일(ARH/SARH/SAM)의 유도 가속도를 20% 감소(x0.80)시킨다.
const ALQ131 = { name: 'AN/ALQ-131', range: 15000, enemyMul: 0.80 };
// AN/AAQ-14 LANTIRN 타게팅 포드 (A-10C 탑재): 공대지 무장(CBU-87 / AGM-65) 운용 시 우상단 FLIR/TV 카메라 PIP 화면 제공,
// T키로 전방 지상/해상 표적 자동 포인트 트랙(POINT TRACK) 락온 및 화살표키 슬루잉(AREA TRACK) 조준, AGM-65 매버릭 자동 슬레이빙 지원!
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
// AC-130J Ghostrider (A-10C 25킬 기체 마스터리 파생형, U키 토글):
// 105mm M102 곡사포(50발 · 12초 장전) + 40mm L/60 보포스(1,200발 · 5발 클립 · 5초 장전) + 20mm M61 고폭탄(2,500발 · 풀연사 범위피해) 탑재!
// 에비오닉스: 전방위(360°) DIRCM + MAWS + AN/ALQ-131 상시 재밍포드 + 기만체 150세트(쿨타임 2.0초, 타 기체보다 5배 고속 사출).
// 무장 사용(화기 사격 또는 수동 포수 시점) 시 AI 자동 조종 및 위협 미사일 자동 대응(IR: 전방위 DIRCM + 기만체 + 회피기동 / 레이더: 즉시 90° 노칭 + 기만체 + 회피기동)!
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
// 105mm 탄종(HE vs HEAT)별 타겟 장갑 상성(추뎀 / 감쇄) 판정 함수:
// - HEAVY (중장갑: 함선, 중전차, 강화 벙커/사일로, 잠수함 밸러스트/주포코어, 육상전함 장갑스커트/궤도/동력원/원자로, 샹들리에 방어벽/예비냉각/코어)
//   -> HEAT 탄에 +35% 추가 피해(x1.35) / HE 탄에 -65% 피해 감쇄(x0.35)
// - LIGHT (경장갑·노출 진지: SAM, AAG, 보급트럭/레이다, 보스 노출 방공포좌, 무인기)
//   -> HE 탄에 +40% 추가 피해(x1.40) / HEAT 탄에 -50% 피해 감쇄(x0.50)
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

// ---------- Su-27SM "Flanker-B/J1" & Su-33 "Flanker-D" (U키 함상형 배리에이션 즉시 전환) ----------
// 실제 제원 반영:
// - Su-27SM: 공허중량 16,380kg(36,112lb), 내부연료 9,400kg(20,724lb), 주익면적 62.0m²,
//   Saturn AL-31F 터보팬 x2 (드라이 74.5kN x2 = 33,500lbf / 애프터버너 122.6kN x2 = 55,120lbf),
//   최고속도 마하 2.35, 기동한계 +9.0G(구조 12.0G), GSh-30-1 30mm 기관포 150발, N001VEP 레이더 + OLS-27 IRST.
// - Su-33 (Su-27K): 쿠즈네초프급 항모 운용 함재기. 카나드(전방 수평익)와 대형 주익(67.84m²), 접이식 날개, 어레스팅 후크 장착으로
//   공허중량이 18,400kg(40,565lb)로 무거워지고 기동한계가 +8.0G(구조 10.5G), 최고속도가 마하 2.17로 소폭 낮아진 대신,
//   AL-31F3 엔진(애프터버너 125.5kN x2 = 56,400lbf)과 넓은 주익·카나드 덕분에 실속 임계각(26°)과 저속 받음각 안정성이 뛰어나며 항공모함 이착함이 가능하다!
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
  key: 'su27', name: 'Su-27S', desc: '주력 대형 제공기 / R-73·R-27ER·R-27ET·OLS-27 IRST (U키: Su-33 전환)',
  emptyLb: 36112, fuelLb: 20724,
  wetN: 55120 * LBF, dryN: 33500 * LBF,
  burnDry: (0.77 * 33500 / 3600) * 0.8, abMul: 3,
  S: 62.0, cd0: 0.0175, k: 0.105,
  clA: 0.084 * R2D, aStall: 24 * D2R, clMax: 1.65, maxAoA: 34 * D2R, fcsAoA: 30 * D2R,
  pr: 55 * D2R, rr: 145 * D2R, yr: 32 * D2R,
  fcsG: 9.0, structG: 12.0, hp: 165, gearH: 2.0,
  gun: 150, gunName: 'Gsh-30-1', gunRate: 30, gunDmgMul: 3, rwrDeg: 1.8,
  maxStt: 1, twsPenalty: 0.75, hasIrst: true,
  ammoNames: { aim7: 'R-27ER', aim9: 'R-73' },
  loadouts: SU27_AA_LOADOUTS,
  loadouts2: SU27_AG_LOADOUTS,
  loadouts3: SU27_ASHM_LOADOUTS,
  loadouts4: [
    { bomb: 'fab1500', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim120Type: 'r27et', aim7: 4, aim7Type: 'r27er', aim9: 4, aim9Type: 'r73', agm: 2, agmKind: 'kab500' },
  ],
};

// Su-33 (Su-27K) 실제 무장 고증: N001 구형 화력통제 계통 특성상 능동 레이더 미사일(R-77)을 운용하지 못하며,
// 주력 중장거리 무장으로 R-27ET(장거리 열추적, 2번 슬롯) + R-27ER(반능동 레이더, 3번 슬롯) + R-73(단거리 IR, 1번 슬롯) 3단 조합을 12개 하드포인트에 탑재한다.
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
  key: 'su33', name: 'Su-33', desc: '함상 제공·타격기(항모 착함) / 카나드·주익 확장 / R-27ET·R-27ER·R-73·Kh-35',
  emptyLb: 40565, fuelLb: 20944,
  wetN: 56400 * LBF, dryN: 33500 * LBF,
  burnDry: (0.78 * 33500 / 3600) * 0.8, abMul: 3,
  S: 67.84, cd0: 0.0195, k: 0.102,
  clA: 0.088 * R2D, aStall: 26 * D2R, clMax: 1.82, maxAoA: 37 * D2R, fcsAoA: 33 * D2R,
  pr: 57 * D2R, rr: 138 * D2R, yr: 34 * D2R,
  fcsG: 8.0, structG: 10.5, hp: 175, gearH: 2.05,
  gun: 150, gunName: 'Gsh-30-1', gunRate: 30, gunDmgMul: 3, rwrDeg: 1.8,
  maxStt: 1, twsPenalty: 0.72, hasIrst: true,
  ammoNames: { aim7: 'R-27ER', aim9: 'R-73' },
  loadouts: SU33_AA_LOADOUTS,
  loadouts2: SU33_AG_LOADOUTS,
  loadouts3: SU33_ASHM_LOADOUTS,
  loadouts4: [
    { bomb: 'fab1500', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim120Type: 'r27et', aim7: 4, aim7Type: 'r27er', aim9: 4, agm: 4, agmKind: 'kab500' },
  ],
};

const AC_ORDER = ['f16', 'f15', 'f18', 'su27', 'rafale', 'a10', 'su24', 'mig31'];
const F16 = AIRCRAFT.f16; // 하위 호환 (테스트 코드 등)

// seek: IR / ARH / SARH. 공개 제원: massKg, lengthM, diaM, gmax. (최고 마하 상한은 없다 - 속도는 추력/항력으로만 결정, 단 Kh-59ME는 예외)
// dryMassKg/propMassKg/thrustN/Cd/turnLoss는 기밀·비공개 영역이라, 공개 최고속도·사거리에 맞춘 명시적 추정/보정값이다.
const WPN = {
  // AIM-9X: 열영상(IIR) 시커 + TVC 75G 기동(연소 중 한정, 연소 종료 후 순수 공력 34G). 사전 락온 시간(lockT)에 따라 플레어 면역 누적.
  aim9: {
    name: 'AIM-9X', seek: 'IR', guid: 'APN', massKg: 85, dryMassKg: 56, propMassKg: 29, lengthM: 3.0, diaM: 0.13,
    thrustN: 2800 * LBF, burn: 6.0, gmax: 75, aeroGmax: 34, turn: 48, aeroTurn: 48, tvc: true, life: 28, minMach: 0.60,
    cdSub: 0.28, cdTrans: 0.55, cdSup: 0.32, turnLoss: 0.004, fov: 45, hmdConeDeg: 80, turnL: 150, boostT: 3.0, lb: 190,
    irccm: { type: 'IIR', fullLockT: 3.5, flareMul: 1.0, preFlareConeDeg: 2.2 },
  },
  // QAAM: 고기동 전방위 단거리 공대공 미사일 (ADF-11F Raven 특화 · 62G TVC + 장기 연소 재추적 능력)
  qaam: {
    name: 'QAAM', seek: 'IR', guid: 'APN', massKg: 98, dryMassKg: 62, propMassKg: 36, lengthM: 3.1, diaM: 0.14,
    thrustN: 3400 * LBF, burn: 8.5, gmax: 62, aeroGmax: 44, turn: 56, aeroTurn: 52, tvc: true, life: 36, minMach: 0.55,
    cdSub: 0.25, cdTrans: 0.48, cdSup: 0.29, turnLoss: 0.003, fov: 55, gimbal: 65, hmdConeDeg: 95, turnL: 165, boostT: 4.5, lb: 215,
    lockRangeMul: 1.25,
    reattackMax: 2, reattackMinSpeed: 185,
    irccm: { type: 'IIR', fullLockT: 2.6, flareMul: 1.12, preFlareConeDeg: 1.8 },
  },
  // AIM-9M: TVC 없음(순수 공력 35G) + Tracking Suspension IRCCM 탑재 + 시커 짐벌 추적 한계각 42°.
  aim9m: {
    name: 'AIM-9M', seek: 'IR', guid: 'APN', massKg: 85, dryMassKg: 56, propMassKg: 29, lengthM: 3.0, diaM: 0.13,
    thrustN: 2800 * LBF, burn: 6.0, gmax: 35, aeroGmax: 35, turn: 44, aeroTurn: 44, tvc: false, life: 28, minMach: 0.60,
    cdSub: 0.28, cdTrans: 0.55, cdSup: 0.32, turnLoss: 0.004, fov: 42, hmdConeDeg: 45, turnL: 44, boostT: 0, lb: 190, noIir: true,
    irccm: { type: 'SUSPEND', suspendDur: 1.15, triggerRange: 1450, triggerProb: 0.86, flareMul: 0.45, preFlareConeDeg: 3.6 },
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
    irccm: { type: 'IIR', fullLockT: 3.2, flareMul: 0.58, gateDeg: 2.6, preFlareConeDeg: 2.0 },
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
    cdSub: 0.25, cdTrans: 0.53, cdSup: 0.28, turnLoss: 0.003, fov: 25, gimbal: 33, pit: 7000, lb: 356, // cd 약 6~8% 완화(장거리 코스트 보존)
  },
  // AIM-7M 공개: 230kg, 3.7m, Ø200mm, Mach4, 약70km. Hercules MK-58 평균추력/추진제는 보정 추정.
  aim7: {
    name: 'AIM-7M', seek: 'SARH', guid: 'PN', massKg: 230, dryMassKg: 154, propMassKg: 76, lengthM: 3.7, diaM: 0.20,
    thrustN: 19500, boostThrustN: 33000, sustainThrustN: 15750, boostTime: 2.0, burn: 9.0, gmax: 35, turn: 35, life: 70, minMach: 0.80,
    // fov: 25(기존 40) - 시커 시야각을 좁혀, 시야각 밖 채프는 무시하게 한다(아래 chaffSeduce 참고).
    cdSub: 0.27, cdTrans: 0.55, cdSup: 0.30, turnLoss: 0.005, fov: 25, brk: 0.7, lb: 510, // cd 약 6~8% 완화(장거리 코스트 보존)
  },
  // ---------- 3세대·초기 4세대 실기 고증 신규 미사일 6종 ----------
  // R-60M (AA-8 Aphid): 초경량 단거리 전방위 IR(비-IIR), 높은 근접 기동성(30G)이지만 짧은 연소(3.8s)·짧은 시커 탐지거리·플레어 취약
  r60m: {
    name: 'R-60M', seek: 'IR', guid: 'APN', massKg: 43.5, dryMassKg: 30.5, propMassKg: 13.0, lengthM: 2.09, diaM: 0.12,
    thrustN: 1550 * LBF, burn: 3.8, gmax: 30, aeroGmax: 30, turn: 40, aeroTurn: 40, tvc: false, life: 18, minMach: 0.55,
    cdSub: 0.30, cdTrans: 0.58, cdSup: 0.35, turnLoss: 0.006, fov: 36, hmdConeDeg: 34, turnL: 38, boostT: 0, lb: 96, noIir: true,
    lockRangeMul: 0.62,
    irccm: { type: 'NONE', flareMul: 0.18, preFlareConeDeg: 5.5 },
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
    name: 'R-3R', seek: 'SARH', guid: 'PN', massKg: 83, dryMassKg: 57, propMassKg: 26, lengthM: 3.42, diaM: 0.127,
    thrustN: 9500, burn: 5.5, gmax: 18, turn: 22, life: 32, minMach: 0.72,
    cdSub: 0.31, cdTrans: 0.60, cdSup: 0.36, turnLoss: 0.008, fov: 24, brk: 0.95, lb: 183,
  },
  // Matra R.530: Mirage IIIE 구형 중거리 반능동(SARH), 20G·중단거리
  r530: {
    name: 'Matra R.530', seek: 'SARH', guid: 'PN', massKg: 192, dryMassKg: 132, propMassKg: 60, lengthM: 3.28, diaM: 0.263,
    thrustN: 16500, burn: 6.5, gmax: 20, turn: 24, life: 42, minMach: 0.75,
    cdSub: 0.30, cdTrans: 0.58, cdSup: 0.35, turnLoss: 0.007, fov: 25, brk: 0.90, lb: 423,
  },
  // Matra Super 530D: Mirage 2000 4세대 고속 중거리 반능동(SARH), 마하 4.5급·30G·AIM-7M급 성능
  super530d: {
    name: 'Super 530D', seek: 'SARH', guid: 'PN', massKg: 270, dryMassKg: 180, propMassKg: 90, lengthM: 3.80, diaM: 0.263,
    thrustN: 22500, boostThrustN: 36000, sustainThrustN: 17500, boostTime: 2.2, burn: 8.8, gmax: 30, turn: 32, life: 64, minMach: 0.80,
    cdSub: 0.27, cdTrans: 0.54, cdSup: 0.30, turnLoss: 0.005, fov: 25, brk: 0.65, lb: 595,
  },
};

// SAM 미사일: 중간유도는 사이트 레이더 조명 필요(지형/빔으로 끊김), seekerRange 이내에서 자체 시커. 근접신관 fuze(m) + RNG 파편 피해(docs 04 §4.3).
// terrainLook/terrainMargin: 전방 지형 회피. 진행 방향으로 terrainLook(m) 앞 지점이 지형에서 terrainMargin(m) 이내로 가까우면
// 그만큼 위로 방향을 보정한다(유도 비중은 줄임) - 평소엔 정상 ProNav를 그대로 쓰고, 발사대 주변처럼 실제로 지형이 임박했을 때만 개입한다.
// (값이 너무 크면 일반 순항 중에도 자주 끼어들어 유도를 방해하니, 발사 직후의 급박한 충돌만 잡을 정도로 작게 유지한다.)
WPN.sam = { name: 'SAM', seek: 'SARH', guid: 'PN', burn: 10, acc: 180, vmax: 1000, coastDecel: 15, turn: 35, gmax: 35, life: 50, minSpd: 280, fov: 40, fuze: 20, seekerRange: 5000, terrainLook: 150, terrainMargin: 40 };

// AIM-7P: AIM-7M 기반 개량형(마스터리). TWS 트랙으로 발사하고 중간유도는 AIM-120처럼 TWS 갱신으로 받다가, 표적 terminalStt(m) 이내에서 레이더가 표적에 STT를 걸어 조명한다(자동).
// 그 순간부터는 일반 SARH(조명이 끊기면 유도 상실). STT 슬롯이 없거나(단일 STT 기체가 다른 표적 STT 중) 표적이 레이더 시야/가시선 밖이면 종말 조명 실패 = 유도 상실.
// (WPN.aim7 정의 뒤에서 복사하므로 아래 r37 앞에 둔다)
// 마스터리 개량형 공통: 항력계수 x dragMul, 추진시간 +burnPlus(s; 추력은 그대로, 추진제는 비례 증가 = 총 충격량 증가), 발사/락온 거리 +launchPlus(m).
const MASTERY_UPGRADE = { aim7p: { dragMul: 0.85, burnPlus: 2, launchPlus: 10000 }, aim120d: { dragMul: 0.85, launchPlus: 10000 } };   // aim120d는 추진을 아래 over(stages)로 직접 정의(burnPlus 없음)
const FT_M = 0.3048;   // 1 ft = 0.3048 m
const AIM120D_STAGES = [[3.5, 22500], [6.5, 11500]];   // [지속시간 s, 추력 N] 현실 연장형 부스트-서스테인 (총 10초, 적정 마하 4.1~4.3)
function masteryVariant(base, up, over) {
  const w = Object.assign({}, base, over);
  w.cdSub = base.cdSub * up.dragMul; w.cdTrans = base.cdTrans * up.dragMul; w.cdSup = base.cdSup * up.dragMul;
  if (up.burnPlus) { w.burn = base.burn + up.burnPlus; w.propMassKg = base.propMassKg * (w.burn / base.burn); w.massKg = base.massKg + (w.propMassKg - base.propMassKg); }   // 추진시간 연장형(추력 유지, 추진제 비례 증가)
  w.launchPlus = up.launchPlus; return w;
}
WPN.aim7p = masteryVariant(WPN.aim7, MASTERY_UPGRADE.aim7p, { name: 'AIM-7P', twsLaunch: true, terminalStt: 2000, brk: 0.4 });   // brk: 빔(노치) 기동에 락을 놓칠 확률 배율. AIM-7M 0.7 -> AIM-7P 0.4 (AIM-120 계열은 1)
// R-27ER (AA-10C Alamo-C, Su-33 주력 중장거리 미사일, 3번 슬롯):
// 실제 제원: 발사중량 350kg(772lb), 길이 4.78m, 대형 고체로켓 모터 탑재 사거리 연장형 반능동(SARH) 미사일.
// AIM-7P와 동일하게 TWS 트랙으로 발사·중간유도(데이터링크)를 받다가 표적 2,000m(terminalStt) 이내에서 자동으로 STT 종말 조명을 걸며,
// 대형 부스터-서스테인 로켓 모터(1단 44,000N 3.2s + 2단 24,500N 7.8s = 총 11.0초 연소)와 낮은 초음속 항력으로 AIM-7P보다 탄속과 가속력이 훨씬 빠르다!
WPN.r27er = {
  name: 'R-27ER', seek: 'SARH', guid: 'PN',
  massKg: 350, dryMassKg: 205, propMassKg: 145, lengthM: 4.78, diaM: 0.26,
  thrustN: 30000, boostThrustN: 44000, sustainThrustN: 24500, boostTime: 3.2, burn: 11.0,
  gmax: 35, turn: 34, life: 85, minMach: 0.80,
  cdSub: 0.22, cdTrans: 0.46, cdSup: 0.21, turnLoss: 0.0042,
  fov: 25, brk: 0.4, lb: 772,
  twsLaunch: true, manualTerminalStt: true, sttWarnDist: 5500, launchPlus: 20000,
};
// R-27ET (AA-10D Alamo-D, Extended Thermal, 2번 슬롯 장거리 열추적 BVR 미사일):
// R-27ER과 동일한 대형 2단 고체로켓 모터(70km급 비행 사거리)에 36T 초고감도 냉각 적외선 시커를 탑재.
// 정면(헤드온) 24km / 후면(테일) 50km 락온 가능, Gatewidth IRCCM으로 근접 플레어 내성이 높으며 발사 후 적 RWR 경보를 울리지 않는다.
// 대신 무선 데이터링크가 없어 LOAL(발사 후 락온)은 절대 불가하며 발사 전 LOBL(시커 직접 락온)이 필수다.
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
// AIM-120D: AIM-120C 개량형(마스터리). 윙맨 데이터링크(W.link)로도 발사/중간유도 가능(linkGuide) - 내 레이더 트랙이 끊겨도 윙맨 정보로 유도가 이어진다.
WPN.aim120d = masteryVariant(WPN.aim120, MASTERY_UPGRADE.aim120d, {
  name: 'AIM-120D', linkGuide: true, chaffMul: 0.4, pit: 11000,
  // 추진: 3.5초 22,500N 1단(부스트) + 6.5초 11,500N 2단(서스테인, 총 10초 / 충격량 153.5kN·s) -> 마하 4.1~4.3 유지
  stages: AIM120D_STAGES, burn: 10.0, thrustN: 22500, propMassKg: 62.5, dryMassKg: 99.0, massKg: 161.5,
  loft: { bands: [[30000, 0], [50000, 60000 * FT_M], [Infinity, 80000 * FT_M]], lead: 10000, climbT: AIM120D_STAGES[0][0] },
});

// AIM-260 JATM (Joint Advanced Tactical Missile, F-47 6세대 주력 초장거리 BVR 미사일):
// AIM-120과 동일한 내부 무장창 규격(Ø178mm)에 고충격 이중펄스 모터·AESA 능동 시커·양방향 데이터링크를 집약한 차세대 공대공 미사일.
WPN.aim260 = {
  name: 'AIM-260 JATM', seek: 'ARH', guid: 'APN',
  massKg: 170, dryMassKg: 98, propMassKg: 72, lengthM: 3.68, diaM: 0.178,
  dualPulse: { p1Dur: 4.4, p1Thrust: 26500, p1PropKg: 43, p2Dur: 5.4, p2Thrust: 16800, p2PropKg: 29, reigniteMach: 2.1, reigniteDist: 24000, minCoastT: 1.5 },
  thrustN: 26500, burn: 9.8, gmax: 45, turn: 44, life: 145, minMach: 0.85,
  cdSub: 0.19, cdTrans: 0.39, cdSup: 0.19, turnLoss: 0.0026,
  fov: 32, gimbal: 42, pit: 15000, lb: 375, chaffMul: 0.24, linkGuide: true, launchRange: 145000,
  loft: { bands: [[28000, 0], [55000, 65000 * FT_M], [Infinity, 88000 * FT_M]], lead: 12000, climbT: 4.4 },
};

// AIM-54C Phoenix (F-14D Super Tomcat 전용 155km급 초장거리 함대방공 능동 미사일):
// Mk.47 장연소 고체로켓(27초)으로 성층권 로프트 비행 후 종말 18km에서 자체 능동 시커(Pitbull) 가동.
WPN.aim54 = {
  name: 'AIM-54C Phoenix', seek: 'ARH', guid: 'APN',
  massKg: 463, dryMassKg: 300, propMassKg: 163, lengthM: 4.01, diaM: 0.381,
  thrustN: 16800, burn: 27.0, gmax: 18, turn: 16, life: 165, minMach: 0.9,
  cdSub: 0.21, cdTrans: 0.43, cdSup: 0.22, turnLoss: 0.0024,
  fov: 26, gimbal: 34, pit: 18000, lb: 1020, chaffMul: 0.36, linkGuide: true, launchRange: 155000,
  loft: { t: 38, alt: 19000, lead: 12000, minRange: 30000 },
};

// PL-17 (중국 400km급 초장거리 이중펄스 AESA 공대공 미사일): 대형 탄체와 이중펄스 추진체로 조기경보기·스텔스기를 초원거리에서 요격
WPN.pl17 = {
  name: 'PL-17', seek: 'ARH', guid: 'APN',
  massKg: 430, dryMassKg: 255, propMassKg: 175, lengthM: 5.8, diaM: 0.31,
  dualPulse: { p1Dur: 7.2, p1Thrust: 44000, p1PropKg: 108, p2Dur: 6.8, p2Thrust: 23000, p2PropKg: 67, reigniteMach: 2.0, reigniteDist: 26000, minCoastT: 2.0 },
  thrustN: 44000, burn: 14.0, gmax: 32, turn: 28, life: 175, minMach: 0.95,
  cdSub: 0.20, cdTrans: 0.40, cdSup: 0.20, turnLoss: 0.0024,
  fov: 30, gimbal: 40, pit: 21000, lb: 950, chaffMul: 0.22, linkGuide: true, launchRange: 168000,
  loft: { bands: [[32000, 0], [60000, 70000 * FT_M], [Infinity, 92000 * FT_M]], lead: 14000, climbT: 7.2 },
};

// Darkfire BVRAAM (X-02S Strike Wyvern 전용 4AAM 내부무장창 스텔스 장거리 능동 레이더 공대공 미사일)
WPN.darkfire = {
  name: 'Darkfire BVRAAM', seek: 'ARH', guid: 'APN',
  massKg: 168, dryMassKg: 94, propMassKg: 74, lengthM: 3.65, diaM: 0.178,
  dualPulse: { p1Dur: 4.6, p1Thrust: 28000, p1PropKg: 44, p2Dur: 5.6, p2Thrust: 18000, p2PropKg: 30, reigniteMach: 2.2, reigniteDist: 25000, minCoastT: 1.4 },
  thrustN: 28000, burn: 10.2, gmax: 48, turn: 46, life: 150, minMach: 0.85,
  cdSub: 0.18, cdTrans: 0.37, cdSup: 0.18, turnLoss: 0.0023,
  fov: 35, gimbal: 46, pit: 17000, lb: 370, chaffMul: 0.18, linkGuide: true, launchRange: 165000, regenT: 14.0,
  loft: { bands: [[28000, 0], [52000, 64000 * FT_M], [Infinity, 86000 * FT_M]], lead: 12000, climbT: 4.6 },
};

// AAM-3 (일본 90식 공대공 유도탄): 독자 개발 2파장 적외선·자외선 IRCCM 시커와 전방 카나드 조종면을 갖춘 4세대 고기동 단거리 미사일
WPN.aam3 = Object.assign({}, WPN.aim9, {
  name: 'AAM-3', massKg: 91, dryMassKg: 62, propMassKg: 29, lb: 201,
  gmax: 42, turn: 40, fov: 45, gimbal: 45, hmdConeDeg: 45,
  noIir: true,
  irccm: { type: 'GATEWIDTH', nearGateDeg: 1.5, farGateDeg: 6.8, nearDist: 1000, farDist: 5500, maxGateDeg: 8.5, flareMul: 0.34, preFlareConeDeg: 2.2 },
});

// AAM-5 (일본 04식 공대공 유도탄): 3D 추력편향 노즐과 다중소자 적외선 영상(IIR) 시커·LOAL 데이터링크를 갖춘 5세대 초고기동 단거리 미사일
WPN.aam5 = Object.assign({}, WPN.iris_t || WPN.aim9, {
  name: 'AAM-5', massKg: 95, dryMassKg: 64, propMassKg: 31, lb: 209,
  gmax: 54, turn: 52, fov: 85, gimbal: 85, hmdConeDeg: 85, noIir: false, linkGuide: true,
});

// AAM-4B (일본 99식 공대공 유도탄 개량형): 세계 최초 GaN AESA 능동 레이더 시커 탑재 BVR 미사일(압도적 채프·노치 저항력 및 자체 포착 거리)
WPN.aam4b = Object.assign({}, WPN.aim120d, {
  name: 'AAM-4B', massKg: 222, dryMassKg: 138, propMassKg: 84, lengthM: 3.66, diaM: 0.203, lb: 489,
  gmax: 40, turn: 38, pit: 14500, chaffMul: 0.24, linkGuide: true, launchRange: 122000,
});

// R-37M: 600kg급 대형 이중 펄스 고체로켓 + 9B-1103M 대형 능동 시커(Pitbull 20km) + 성층권 로프트
WPN.r37 = {
  name: 'R-37M', seek: 'ARH', guid: 'APN', massKg: 600, dryMassKg: 366, propMassKg: 234, lengthM: 4.2, diaM: 0.38,
  dualPulse: { p1Dur: 8.0, p1Thrust: 48000, p1PropKg: 145, p2Dur: 8.0, p2Thrust: 24000, p2PropKg: 89, reigniteMach: 1.6, reigniteDist: 20000, minCoastT: 2.0 },
  thrustN: 48000, burn: 16.0, gmax: 15, turn: 12, life: 170, minMach: 1.0,
  cdSub: 0.20, cdTrans: 0.42, cdSup: 0.22, turnLoss: 0.002, fov: 25, gimbal: 33, pit: 20000, lb: 1323, chaffMul: 0.3, launchRange: 120000,
  loft: { t: 40, alt: 18000, lead: 12000, minRange: 35000 },
};

// AIM-7P 마스터리 (WPN.aim7p): 플레이어가 AIM-7(M)로 need킬을 달성하면 이후 출격부터 3번 슬롯이 AIM-7P(TWS 발사 + 종말 terminalStt m에서 STT 조명)가 된다. 누적 킬은 localStorage 'fs_mastery'.
// 킬 인정: (1) 플레이어 미사일이 막타 -> 그 미사일 종류 +1, (2) 플레이어가 입힌 누적 피해가 대상 최대 HP의 assistFrac 이상인 대상이 격추(누가 막았든) -> 플레이어가 가장 큰 피해를 준 미사일 종류 +1.

// MBDA Meteor (라팔 F4/F5, 유로파이터 타이푼): 190kg(419lb), 3.65m, Ø178mm.
// 가변 유량 덕티드 로켓(VFDR): 1단 부스터(19.5kN, 3초) 후 순항 시 저출력 연료 절약(0.38~0.62 스로틀) → 종말 18km/감속 시 100% 풀스로틀(15.8kN)로 압도적 NEZ 유지.
// 인테이크 보호용 뱅크-투-턴(BTT: 420°/s 롤 정렬 후 피치 선회) 및 고받음각(>16°) 인테이크 스톨(Flameout) / 저받음각·초음속 회복 시 자동 재점화 구현.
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
  cdSub: 0.23, cdTrans: 0.46, cdSup: 0.24, turnLoss: 0.0022, fov: 25, gimbal: 36, pit: 12000, lb: 419, chaffMul: 0.38, launchRange: 115000,
};

// MBDA MICA IR (라팔 F4 1번 슬롯): 112kg(247lb), 3.1m, Ø160mm, TVC 기동 50G+.
// AIM-9X와 동일한 IIR 시커(발사 전 락온 유지 시 플레어 면역 누적, 기본 3.5s)를 쓰되, 연소 시간이 더 길고(6.0s -> 8.2s) LOAL 사거리가 더 길다(15km -> 25km).
WPN.mica_ir = {
  name: 'MICA IR', seek: 'IR', guid: 'APN', massKg: 112, dryMassKg: 70, propMassKg: 42, lengthM: 3.1, diaM: 0.16,
  thrustN: 3100 * LBF, burn: 8.2, gmax: 65, aeroGmax: 32, turn: 46, aeroTurn: 46, tvc: true, life: 42, minMach: 0.60,
  cdSub: 0.26, cdTrans: 0.52, cdSup: 0.30, turnLoss: 0.0035, fov: 45, hmdConeDeg: 80, turnL: 150, boostT: 3.2, lb: 247,
  loalRange: 25000, loalSeekerRange: 10000, iirFullT: 3.5,
  irccm: { type: 'IIR', fullLockT: 3.5, flareMul: 0.85, preFlareConeDeg: 2.0 },
};
// MICA IR NG (MICA IR 30킬 마스터리 개량형): 매트릭스 IIR 시커(1.8s 면역) + 이중 펄스 모터(마하 1.2 이하 감속 또는 10km 종말 진입 시 2차 재점화, TVC 재활성화!).
WPN.mica_ir_ng = Object.assign({}, WPN.mica_ir, {
  name: 'MICA IR NG', burn: 7.5, propMassKg: 48, massKg: 112, dryMassKg: 64,
  dualPulse: { p1Dur: 4.5, p1Thrust: 15000, p1PropKg: 28, p2Dur: 3.0, p2Thrust: 13000, p2PropKg: 20, reigniteMach: 1.2, reigniteDist: 10000, minCoastT: 1.4 },
  loalRange: 30000, loalSeekerRange: 11000, iirFullT: 1.8,
  irccm: { type: 'IIR', fullLockT: 1.8, flareMul: 0.70, preFlareConeDeg: 1.8 },
});

// MBDA MICA EM (라팔 F4 2번 슬롯): 112kg(247lb), 3.1m, Ø160mm.
WPN.mica_em = {
  name: 'MICA EM', seek: 'ARH', guid: 'APN', apnN: 5.5, brk: 0.45,
  massKg: 112, dryMassKg: 72, propMassKg: 40, lengthM: 3.1, diaM: 0.16,
  thrustN: 14200, burn: 6.8, gmax: 50, aeroGmax: 34, turn: 38, aeroTurn: 38, tvc: true, life: 70, minMach: 0.80,
  cdSub: 0.25, cdTrans: 0.52, cdSup: 0.28, turnLoss: 0.003, fov: 25, gimbal: 35, pit: 8000, lb: 247, chaffMul: 0.55,
  baseRange: [48000, 82000, 3.0],
};
// MICA EM NG (MICA EM 30킬 마스터리 개량형): 이중 펄스 로켓 모터(마하 1.2 이하 또는 15km 종말 진입 시 재점화) + AESA 시커 + INS 관성항법 비행.
WPN.mica_em_ng = Object.assign({}, WPN.mica_em, {
  name: 'MICA EM NG', burn: 7.5, thrustN: 17500, propMassKg: 48, dryMassKg: 64, massKg: 112,
  dualPulse: { p1Dur: 4.2, p1Thrust: 17500, p1PropKg: 29, p2Dur: 3.3, p2Thrust: 14500, p2PropKg: 19, reigniteMach: 1.2, reigniteDist: 15000, minCoastT: 1.4 },
  cdSub: WPN.mica_em.cdSub * 0.85, cdTrans: WPN.mica_em.cdTrans * 0.85, cdSup: WPN.mica_em.cdSup * 0.85,
  launchPlus: 18000, linkGuide: true, insFlyout: true, insPitRange: 8000, pit: 8000, chaffMul: 0.35, brk: 0.30, life: 85,
});

const MASTERY = { aim7: { need: 20, name: 'AIM-7P', label: 'AIM-7' }, aim120: { need: 30, name: 'AIM-120D', label: 'AIM-120' }, mica_ir: { need: 30, name: 'MICA IR NG', label: 'MICA IR' }, mica_em: { need: 30, name: 'MICA EM NG', label: 'MICA EM' }, assistFrac: 0.7 };
const MASTERY_KILLS = { aim7: 0, aim120: 0, mica_ir: 0, mica_em: 0 };
const MASTERY_CFG = { count: true };   // false면 킬을 집계하지 않는다(테스트에서 전역 누적 방지)
let MASTERY_NOSAVE = false;            // ?unlock=all 디버그 해금은 저장하지 않는다
const masteryOn = (fam) => MASTERY_KILLS[fam] >= MASTERY[fam].need;
function masteryAll() { for (const k in MASTERY_KILLS) MASTERY_KILLS[k] = MASTERY[k].need; MASTERY_NOSAVE = true; }   // ?unlock=all: 모든 마스터리 무장으로 출격
function loadMastery() { 
  try { 
    const s = JSON.parse(localStorage.getItem('fs_mastery') || '{}'); 
    for (const k in MASTERY_KILLS) MASTERY_KILLS[k] = Math.max(0, +s[k] || 0); 
  } catch (e) { /* 저장소 없음(Node 등) */ } 
}
function saveMastery() { if (MASTERY_NOSAVE) return; try { localStorage.setItem('fs_mastery', JSON.stringify(MASTERY_KILLS)); } catch (e) { /* 무시 */ } }
const aim7pUnlocked = () => masteryOn('aim7'), aim120dUnlocked = () => masteryOn('aim120'), micaIrNgUnlocked = () => masteryOn('mica_ir'), micaEmNgUnlocked = () => masteryOn('mica_em');

// ---------- 기체 마스터리 (기체별 25킬 -> 상위 기체) ----------
// swap:true(F-16V/F-15EX 예정): 달성하면 다음 출격부터 선택 화면의 기존 카드가 상위 기체로 완전히 바뀌고 원래 기체는 더 이상 선택할 수 없다(되돌릴 수 없음).
// swap:false(EA-18G/Su-34 예정): 달성해도 기존 카드가 남고, 카드 안에서 기존/상위 기체를 토글해 오갈 수 있다. 현재는 F-16만 구현.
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
const f35SixAmraamUnlocked = () => (AC_MASTERY_KILLS.f35c || 0) >= (AC_MASTERY.f35c.masterNeed || 15);   // 상위 기체 키 -> 집계 기준(계열) 기체 키

// 동구권 구형 아날로그 RWR(SPO-15LM "베료자") 장착 기체 및 마스터리(L-150 파스텔 디지털 영구 교체) 사양
// MiG-31BM/K, Su-34, Su-35S, Su-57은 실기 기준 L-150 파스텔 디지털 RWR 기본 장착이므로 제외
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

// 전 49기체 현실 기준 RWR 사양 (3계통: SPO15 아날로그 / WEST_ANALOG 서방 구형 CRT / DIGITAL 현대 디지털)
// evasionTier: 1=3세대 아날로그, 2=4세대 동구 아날로그(SPO-15), 3=4세대 서방/초기 디지털, 4=4.5~5세대 최신 통합 EW
const AIRCRAFT_RWR = {
  // 🇺🇸 미국
  f4e:       { type: 'WEST_ANALOG', model: 'AN/ALR-46 (아날로그 CRT)', short: 'ALR-46',   noThreatId: true, coarseAzDeg: 15, evasionTier: 1 },
  f16:       { type: 'DIGITAL',     model: 'AN/ALR-56M',               short: 'ALR-56M',  evasionTier: 3 },
  f16v:      { type: 'DIGITAL',     model: 'AN/ALQ-254 Viper Shield',  short: 'ALQ-254',  evasionTier: 4 },
  f15:       { type: 'DIGITAL',     model: 'AN/ALR-56C',               short: 'ALR-56C',  evasionTier: 3 },
  f15ex:     { type: 'DIGITAL',     model: 'AN/ALQ-250 EPAWSS',        short: 'EPAWSS',   evasionTier: 4 },
  f18:       { type: 'DIGITAL',     model: 'AN/ALR-67(V)3',            short: 'ALR-67',   evasionTier: 3 },
  ea18g:     { type: 'DIGITAL',     model: 'AN/ALQ-218 EW',            short: 'ALQ-218',  evasionTier: 4 },
  a10:       { type: 'DIGITAL',     model: 'AN/ALR-69A',               short: 'ALR-69A',  evasionTier: 3 },
  ac130:     { type: 'DIGITAL',     model: 'AN/ALR-69A',               short: 'ALR-69A',  evasionTier: 3 },
  b1b:       { type: 'DIGITAL',     model: 'AN/ALQ-161A',              short: 'ALQ-161',  evasionTier: 3 },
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
  su25sm3:   { type: 'DIGITAL',     model: 'L-150 Pastel / Vitebsk',   short: 'L-150',    evasionTier: 3 },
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
};
function getAircraftRwrSpec(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key) || 'f16';
  const base = AIRCRAFT_RWR[k] || { type: 'DIGITAL', model: 'DIGITAL RWR', short: 'RWR', evasionTier: 3 };
  if (base.type === 'SPO15' && !base.permanentAnalog && isL150Upgraded(k)) {
    return { type: 'DIGITAL', model: 'L-150 Pastel (업그레이드)', short: 'L-150', evasionTier: 4, upgradedFromSpo15: true };
  }
  return base;
}
function isWestAnalogRwr(acOrKey) {
  const sp = getAircraftRwrSpec(acOrKey);
  return !!(sp && sp.type === 'WEST_ANALOG');
}
function isRussianDigitalRwr(acOrKey) {
  const key = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return !!(key && (NATIVE_L150_KEYS[key] || isL150Upgraded(key)));
}

// 토글형(swap:false) 기체의 실제 선택 키: Su-24M 계열은 누적된 toggled 횟수에 따라 3단계로 순환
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

const AC_MASTERY_CFG = { count: true };   // false면 킬을 집계하지 않는다(테스트에서 전역 누적 방지, MASTERY_CFG와 동일한 용도)
let AC_MASTERY_NOSAVE = false;            // ?unlock=all 디버그 해금은 저장하지 않는다
const acMasteryOn = (fam) => AC_MASTERY_KILLS[fam] >= AC_MASTERY[fam].need;
function acMasteryAll() { 
  for (const k in AC_MASTERY_KILLS) {
    const M = AC_MASTERY[k];
    AC_MASTERY_KILLS[k] = M ? Math.max(M.need || 0, M.masterNeed || 0) : 0;
  }
  AC_MASTERY_NOSAVE = true; 
}   // ?unlock=all: 모든 기체 마스터리까지 해금

function loadAcMastery() { 
  try { 
    const s = JSON.parse(localStorage.getItem('fs_ac_mastery') || '{}'); 
    for (const k in AC_MASTERY_KILLS) AC_MASTERY_KILLS[k] = Math.max(0, +s[k] || 0); 
  } catch (e) { /* 저장소 없음(Node 등) */ } 
}
function saveAcMastery() { if (AC_MASTERY_NOSAVE) return; try { localStorage.setItem('fs_ac_mastery', JSON.stringify(AC_MASTERY_KILLS)); } catch (e) { /* 무시 */ } }
// 플레이어/윙맨 미사일의 적(폭격기·호위기) 피해. 무기 계열(IR=AIM-9X/R-73/R-74·R-73, radar=AIM-120/R-77M/AIM-7M, r37=R-37M) x 표적 종류.
// kill: 한 방에 격추(남은 HP 전부)될 확률. 격추가 아니면 최대 HP의 frac[0]~frac[1] 비율만큼 피해(누적되므로 두 번째 명중에는 격추될 수 있다).
// IR: 호위기 35% 일격 / 폭격기는 일격 불가(1발 최대 95%). 레이더: 호위기 50% / 폭격기 35%. R-37M: 폭격기 80% / 호위기 100%(거대 탄두).
// APEX·OMEGA 전용 현행 치명률 (하드코어 유지)
const MISSILE_DMG = {
  ir:    { escort: { kill: 0.35, frac: [0.5, 0.95] }, bomber: { kill: 0,    frac: [0.5, 0.95] } },
  radar: { escort: { kill: 0.5,  frac: [0.5, 0.95] }, bomber: { kill: 0.35, frac: [0.5, 0.95] } },
  r37:   { escort: { kill: 1,    frac: [0.5, 0.95] }, bomber: { kill: 0.8,  frac: [0.5, 0.95] } },
};
// EASY~ACE 전용 상향 치명률 (플레이어 무장 수량 고정 상태에서 미사일 소모 절감)
const MISSILE_DMG_STD = {
  ir:    { escort: { kill: 0.65, frac: [0.68, 0.98] }, bomber: { kill: 0.25, frac: [0.60, 0.95] } },
  radar: { escort: { kill: 0.82, frac: [0.75, 1.00] }, bomber: { kill: 0.68, frac: [0.68, 0.98] } },
  r37:   { escort: { kill: 1,    frac: [0.80, 1.00] }, bomber: { kill: 0.95, frac: [0.80, 1.00] } },
};
const MISSILE_DMG_VS_PLAYER = [15, 105]; // 플레이어 HP 기체별로 다름 -> F-16은 1발 격추될수도 있음
// IR 시커 FOV(시야각) 반각: 실제 AIM-9류 시커의 시야는 매우 좁다(수 도). 락온 "전" 획득 단계에만 적용되며,
// 이 각도 안에 표적이 들어와야(기수 보어사이트 또는 HMD/프리캠 시선) 처음 락을 잡는다. 플레이어 전용 - irLockOK(coneDeg) 참고.
// (락온 "후"에는 이 값이 아니라 WPN.aim9.fov(시커 짐벌/추적 제한각)로 계속 표적을 따라가며, 그 각을 넘으면 락이 풀린다 - stepMissile 참고.)
const IR_CONE_DEG = 1.5;
// 적기(AI)는 HMD/레이더 슬레이빙이 없는 단순 보어사이트 판정이라, 플레이어의 좁은 IR_CONE_DEG(1.5°)를 그대로 적용하면
// 너무 쉽게 못 쏘게 되어 난이도가 왜곡된다. 적기 전용으로 기존 값(15°)을 유지한다 (ai.js에서 irLockOK 호출 시 사용).
const AI_IR_CONE_DEG = 15;
// R-73(Su-24M의 1번 무장, 비영상형 IR이라 IIR 면역은 없음)이 플레어에 낚일 확률 배율. 1.0이면 AIM-9X(면역 0%)와 같다. 낮출수록 기만체에 잘 안 속는다.
const R73_FLARE_MUL = 0.08;
// LOAL (Lock-On After Launch, AIM-9X / R-74 전용 - 비영상 R-73과 레이더 없는 기체는 불가): IR 락온이 없어도 레이더 STT 락 표적이 range(m) 이내면 그쪽으로 발사하고,
// 시커가 꺼진 채 STT 데이터링크로 중간유도하다가 표적과 seekerRange(m) 이내에서 자동으로 시커를 켜 종말유도한다. 이렇게 쏜 미사일은 IIR 면역(lockT)이 0이라 플레어에 대한
// 기본 기만 확률 그대로다(면역 없음). 시커가 켜지기 전에는 플레어에 낚이지 않는다(보고 있지 않으므로).
const LOAL = { range: 15000, seekerRange: 8000 };
// 플레이어 ARH(AIM-120/R-37M) 재포착: 중간유도가 끊기면(지형 차폐/노칭/다른 표적 STT/TWS 해제/트랙 staleT초 이상 갱신 없음) 즉시 자체 레이더를 켜고
// 추진을 멈춘 채 마지막 표적 추정 방향으로 비행, 표적이 미사일 PITBULL 거리(WPN.pit) 이내 + 시커 시야각(WPN.fov) 안에 들어와야만 락온한다.
// 채프에 속은 상태에서도 실표적이 채프와 sepDeg 이상 분리되고 같은 조건이면 틱(0.1s)당 relockP 확률로 재락(미사일당 maxRelock회).
// 채프에 끌려 시야각/가시선을 잃으면 같은 탐색 상태로 들어간다. maxT: 탐색 제한시간(s), 넘기면 유도 상실.
// 윙맨-플레이어 데이터링크: 윙맨이 자기 레이더(전방 radarDeg°, RCS_RANGE, 가시선)로 찾은 적은 period초마다 내 화면에 링크 표적(팔각형)으로 올라온다.
// 내가 직접 추적 중인 표적(자체 트랙 나이 2.5s 미만)은 일반 박스로 표시. 링크 정보는 holdT초 안에 갱신되면 "신선"하고(IIR LOAL 유도 가능), showT초 후 사라진다.
// 레이더 미사일(AIM-7/AIM-120/R-77M/R-37M)은 링크 정보로 유도할 수 없다(자체 TWS/STT 필요).
const LINK = { period: 0.5, radarDeg: 60, holdT: 1.5, showT: 6 };
const REACQ = { staleT: 3, sepDeg: 4, relockP: 0.35, maxRelock: 2, maxT: 20 };
// 기총 탄속(m/s). gunFire와 기총 조준경(gunLeadSolution)이 같은 값을 쓴다.
const GUN_MUZZLE = 1050;
// 기총 조준경(LCOS 피퍼): 레이더로 락온(TWS/STT)한 표적에 기총(4번)을 선택했을 때, range(m) 안이면 "어디를 겨누면 맞는지" 선두 예측점을 띄운다.
// maxTof: 이 비행시간(s) 넘으면 탄 수명(2.5s) 때문에 해법을 내지 않는다. holdWarn: 사거리 밖이라도 이 배수 거리 안이면 접근 안내만 표시.
const GUN_SIGHT = { range: 2000, minRange: 80, maxTof: 2.3, holdWarn: 2.5 };
// 레이더 없는 기체(Su-24M)용 육안 조준경: 락온 개념이 없어 기수 앞 coneDeg(반각) 안에서 기수에 가장 가까운 공중 표적(시선 확보)을 대상으로,
// visRange(m) 안에서만 피퍼를 띄운다 (레이더 기체의 range보다 훨씬 가깝다). 위치/속도는 육안이라 트랙 지연 없이 실제 값을 쓴다.
const GUN_SIGHT_VIS = { range: 800, coneDeg: 10 };
// 플레이어 기총 근거리 소프트 에임보정: 리드 피퍼가 표시되는 사거리 내(inRange)이고 기수가 피퍼 ±coneDeg 이내일 때만
// 탄 발사 기준 벡터를 리드 해법 쪽으로 부드럽게 부분 편향(최대 maxDeflectDeg, 중앙 보정률 centerPull — 레일건/TLS보다 명백히 약함).
const GUN_AIM_ASSIST = { coneDeg: 4.2, maxDeflectDeg: 2.4, centerPull: 0.62 };
const RWR_ID_RANGE = 45000;
const AIRPORT = { halfX: 350, halfZ: 2400, rwStartZ: -1400 };
// 미션1 적 스폰 랜덤 범위. 방위각은 기지(원점) 기준, +z(활주로 방향)=0°, +x 쪽이 양수. 폭격기는 항상 기지를 향해 직진.
// 거리 55~75km: 폭격기 기지 도달까지 약 220~310s (기존 고정값 65km = 약 267s).
const SPAWN = { azDeg: 45, rangeMin: 55000, rangeMax: 75000 };

// ---------- 윙맨 (미션 1 전용, docs 03) ----------
// 넘버패드 1~4로 명령: 1=TAIL(내 후미 적 우선) 2=VIEW(시선 안 적 랜덤) 3=FOCUS(TWS/STT 표적 집중) 4=HOLD(공격 대기)
// hpCap: 윙맨이 적 한 기에 입힐 수 있는 누적 피해 상한(적 최대 HP 비율). 0.2로 두면 docs 03 §4의 킬 스틸 방지(마지막 일격은 항상 플레이어 몫).
//        1 이상이면 상한 해제(윙맨도 격추 가능).
// tailDeg/tailRange: 내 6시 기준 반각/거리 안에 있으면 "후미에 붙은 적". viewDeg/viewRange: 시선(프리캠 또는 기수) 원뿔.
// slots: 편대 위치 [오른쪽, 앞, 위] (m, 내 수평 진행방향 기준). orbitR/orbitAlt: 이륙/착륙 중 비행장 상공 대기 선회.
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

// ---------- 미션 1 웨이브 / 착륙 / 보급 ----------
// 웨이브: 1파=기존(폭격기 4 + 호위기 2, SPAWN 범위). 폭격기를 전부 격추하면 다음 파가 스폰한다(남은 호위기는 90초 뒤 철수).
//   2파=폭격기 4 + 호위기 4, range(m) 지점. 3파=초고속 폭격기 2기만, range 지점에서 마하 mach0로 등장해 rampT초에 걸쳐 mach1까지 선형 가속.
//   3파 격추 = 미션 클리어(착륙 불필요).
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
// 착륙(접지) 판정 한계. maxSink: 접지 강하율(m/s), maxSpeed: 접지 속도(m/s).
const LAND_LIM = { maxSink: 10, maxSpeed: 150 };
// 보급: 비행장 구역에서 지상 정지(속도 maxSpeed m/s 이하) 상태를 holdT초 유지하면 연료·무장·기만체를 선택한 장비의 초기값으로 채운다.
// repair=true면 기체 HP도 복구(수리, 생존한 윙맨 HP 포함). 미션 1, 2에서만 동작(미션 4는 공중 스폰이라 착륙 없음).
const RESUPPLY = { holdT: 4, maxSpeed: 3, repair: true };

// ---------- 미션 3: 편대 교전 (공중 시작, 평지 전장) ----------
// 적 전투기 기종: code는 RWR 다이아몬드 숫자. g=AI가 쓰는 G(FCS 한계보다 약간 낮게), evade=위빙 크기. F-16은 기존 호위기와 동일.
const ENEMY_TYPES = {
  // 3세대 (genIdx: 0) — Fox-3 없음, Fox-1 또는 단거리 IR/기총 중심
  'f4':   { name: 'F-4E',       hp: 125, g: 6.6, evade: 0.08, model: 'f4e',     irSlot: 'aim9m',   bvrSlot: null,      aim120: 0, aim7: 2, aim9: 4, radarMul: 0.68, cmMul: 0.45, genIdx: 0, bloc: 'west' },
  'f5':   { name: 'F-5E',       hp: 88,  g: 7.2, evade: 0.14, model: 'kf5e',    irSlot: 'aim9m',   bvrSlot: null,      aim120: 0, aim7: 0, aim9: 4, radarMul: 0.55, cmMul: 0.40, genIdx: 0, bloc: 'west' },
  '21':   { name: 'MiG-21bis',  hp: 92,  g: 7.0, evade: 0.13, model: 'mig21',   irSlot: 'aim9m',   bvrSlot: null,      aim120: 0, aim7: 0, aim9: 4, radarMul: 0.58, cmMul: 0.40, genIdx: 0, bloc: 'east' },
  'j7':   { name: 'J-7E',       hp: 90,  g: 7.3, evade: 0.14, model: 'j7e',     irSlot: 'aim9m',   bvrSlot: null,      aim120: 0, aim7: 0, aim9: 4, radarMul: 0.58, cmMul: 0.40, genIdx: 0, bloc: 'east' },
  'm3':   { name: 'Mirage III', hp: 100, g: 6.8, evade: 0.11, model: 'mirage3', irSlot: 'aim9m',   bvrSlot: null,      aim120: 0, aim7: 2, aim9: 2, radarMul: 0.64, cmMul: 0.45, genIdx: 0, bloc: 'west' },
  // 4세대 (genIdx: 1) — 초기/중기 4세대 전투기
  '16':   { name: 'F-16',       hp: 100, g: 8.0, evade: 0.18, model: 'f16',     irSlot: 'aim9',    bvrSlot: null,      aim120: 2, aim7: 0, aim9: 4, radarMul: 0.92, cmMul: 0.85, genIdx: 1, bloc: 'west' },
  '15':   { name: 'F-15',       hp: 170, g: 8.0, evade: 0.10, model: 'f15',     irSlot: 'aim9',    bvrSlot: null,      aim120: 2, aim7: 0, aim9: 4, radarMul: 1.00, cmMul: 0.90, genIdx: 1, bloc: 'west' },
  '18':   { name: 'F/A-18',     hp: 150, g: 6.5, evade: 0.14, model: 'f18',     irSlot: 'aim9',    bvrSlot: null,      aim120: 2, aim7: 0, aim9: 4, radarMul: 0.95, cmMul: 0.90, genIdx: 1, bloc: 'west' },
  '27':   { name: 'Su-27',      hp: 165, g: 8.5, evade: 0.16, model: 'su27',    irSlot: 'r73',     bvrSlot: null,      aim120: 2, aim7: 0, aim9: 4, radarMul: 0.95, cmMul: 0.90, genIdx: 1, bloc: 'east' },
  '29':   { name: 'MiG-29SMT',  hp: 125, g: 8.3, evade: 0.17, model: 'mig29smt',irSlot: 'r73',     bvrSlot: 'r77_1',   aim120: 2, aim7: 0, aim9: 4, radarMul: 0.88, cmMul: 0.80, genIdx: 1, bloc: 'east' },
  '33':   { name: 'Su-33',      hp: 175, g: 8.0, evade: 0.15, model: 'su33',    irSlot: 'r73',     bvrSlot: null,      aim120: 2, aim7: 0, aim9: 4, radarMul: 0.95, cmMul: 0.90, genIdx: 1, bloc: 'east' },
  '31':   { name: 'MiG-31',     hp: 200, g: 5.5, evade: 0.08, model: 'mig31',   irSlot: 'r73',     bvrSlot: null,      aim120: 2, aim7: 0, aim9: 4, radarMul: 1.15, cmMul: 0.90, genIdx: 1, bloc: 'east' },
  'm2':   { name: 'Mirage 2000',hp: 120, g: 8.2, evade: 0.17, model: 'm2000',   irSlot: 'mica_ir', bvrSlot: 'mica_em', aim120: 2, aim7: 0, aim9: 4, radarMul: 0.92, cmMul: 0.85, genIdx: 1, bloc: 'west' },
  'j10':  { name: 'J-10C',      hp: 130, g: 8.4, evade: 0.18, model: 'j10c',    irSlot: 'pl10',    bvrSlot: 'pl12',    aim120: 2, aim7: 0, aim9: 4, radarMul: 0.98, cmMul: 0.90, genIdx: 1, bloc: 'east' },
  // 4.5세대 (genIdx: 2) — AESA·장거리 ARH·고기동
  '34':   { name: 'Su-34',      hp: 185, g: 7.0, evade: 0.11, model: 'su34',    irSlot: 'r73',     bvrSlot: 'r77m',    aim120: 3, aim7: 0, aim9: 4, radarMul: 1.12, cmMul: 1.05, genIdx: 2, bloc: 'east' },
  '16v':  { name: 'F-16V',      hp: 125, g: 8.8, evade: 0.21, model: 'f16v',    irSlot: 'aim9',    bvrSlot: 'aim120d', aim120: 4, aim7: 0, aim9: 4, radarMul: 1.15, cmMul: 1.05, genIdx: 2, bloc: 'west' },
  '15x':  { name: 'F-15EX',     hp: 195, g: 8.6, evade: 0.14, model: 'f15ex',   irSlot: 'aim9',    bvrSlot: 'aim120d', aim120: 4, aim7: 0, aim9: 4, radarMul: 1.18, cmMul: 1.10, genIdx: 2, bloc: 'west' },
  'ef':   { name: 'EF2000',     hp: 155, g: 9.0, evade: 0.20, model: 'ef2000',  irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 4, aim7: 0, aim9: 4, radarMul: 1.16, cmMul: 1.10, genIdx: 2, bloc: 'west' },
  'rf':   { name: 'Rafale F4',  hp: 150, g: 8.8, evade: 0.20, model: 'rafale',  irSlot: 'mica_ir', bvrSlot: 'meteor',  aim120: 4, aim7: 0, aim9: 4, radarMul: 1.15, cmMul: 1.10, genIdx: 2, bloc: 'west' },
  'j16':  { name: 'J-16',       hp: 190, g: 8.5, evade: 0.16, model: 'j16',     irSlot: 'pl10',    bvrSlot: 'pl15',    aim120: 4, aim7: 0, aim9: 4, radarMul: 1.18, cmMul: 1.10, genIdx: 2, bloc: 'east' },
  '47':   { name: 'Su-47',      hp: 175, g: 9.2, evade: 0.21, model: 'su47',    irSlot: 'r74',     bvrSlot: 'r77m',    aim120: 4, aim7: 0, aim9: 4, radarMul: 1.16, cmMul: 1.10, genIdx: 2, genNum: 4.5, bloc: 'east', family: 'su47' },
  'k21':  { name: 'KF-21',      hp: 165, g: 8.8, evade: 0.19, model: 'kf21',    irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 4, aim7: 0, aim9: 4, radarMul: 1.16, cmMul: 1.10, genIdx: 2, bloc: 'west' },
  // 5세대 (genIdx: 3) — 스텔스 RCS·최신 BVR·HMD IR (서방 4종 / 동방 3종 다양화 일반 스텔스 풀)
  '35':   { name: 'F-35A',      hp: 175, g: 8.8, evade: 0.20, model: 'f35a_eur',irSlot: 'aim9',    bvrSlot: 'aim120d', aim120: 4, aim7: 0, aim9: 4, radarMul: 1.24, cmMul: 1.20, stealthLock: 28000, genIdx: 3, genNum: 5.0, bloc: 'west', family: 'f35' },
  '35c':  { name: 'F-35C',      hp: 180, g: 8.7, evade: 0.19, model: 'f35c',    irSlot: 'aim9',    bvrSlot: 'aim120d', aim120: 4, aim7: 0, aim9: 4, radarMul: 1.24, cmMul: 1.20, stealthLock: 28000, genIdx: 3, genNum: 5.0, bloc: 'west', family: 'f35' },
  '22s':  { name: 'F-22A',      hp: 195, g: 9.2, evade: 0.21, model: 'f22',     irSlot: 'aim9',    bvrSlot: 'aim120d', aim120: 4, aim7: 0, aim9: 4, radarMul: 1.28, cmMul: 1.22, stealthLock: 26000, genIdx: 3, genNum: 5.0, bloc: 'west', family: 'f22' },
  '75':   { name: 'Su-75',      hp: 170, g: 9.0, evade: 0.21, model: 'su75',    irSlot: 'r74',     bvrSlot: 'r77m',    aim120: 4, aim7: 0, aim9: 4, radarMul: 1.22, cmMul: 1.20, stealthLock: 30000, genIdx: 3, genNum: 5.0, bloc: 'east', family: 'su75' },
  'j20':  { name: 'J-20',       hp: 195, g: 8.9, evade: 0.20, model: 'j20',     irSlot: 'pl10',    bvrSlot: 'pl15',    aim120: 4, aim7: 0, aim9: 4, radarMul: 1.26, cmMul: 1.20, stealthLock: 29000, genIdx: 3, genNum: 5.0, bloc: 'east', family: 'j20' },
  '57s':  { name: 'Su-57',      hp: 200, g: 9.2, evade: 0.21, model: 'su57',    irSlot: 'r74',     bvrSlot: 'r77m',    aim120: 4, aim7: 0, aim9: 4, radarMul: 1.27, cmMul: 1.22, stealthLock: 27000, genIdx: 3, genNum: 5.0, bloc: 'east', family: 'su57' },
  'k21b3':{ name: 'KF-21 B3',   hp: 185, g: 9.1, evade: 0.21, model: 'kf21_b3', irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 4, aim7: 0, aim9: 4, radarMul: 1.24, cmMul: 1.20, stealthLock: 29000, genIdx: 3, genNum: 5.0, bloc: 'west', family: 'kf21' },
  // 6세대 (genIdx: 4) — 현실 6세대 9종 (7세대 ADF-11F 탑승 시 웨이브당 1~2기 투입)
  'f47':  { name: 'F-47 NGAD',  hp: 215, g: 9.8, evade: 0.23, model: 'f47',     irSlot: 'aim9',    bvrSlot: 'aim260',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.38, cmMul: 1.32, stealth: true, stealthLock: 21000, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'f47' },
  'fx':   { name: 'F/A-XX',     hp: 215, g: 9.6, evade: 0.22, model: 'faxx',    irSlot: 'aim9',    bvrSlot: 'aim260',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.37, cmMul: 1.32, stealth: true, stealthLock: 21500, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'faxx' },
  'gc':   { name: 'GCAP Tempest',hp: 215, g: 9.6, evade: 0.22, model: 'gcap',    irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.36, cmMul: 1.30, stealth: true, stealthLock: 22000, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'gcap' },
  'fc':   { name: 'FCAS NGF',   hp: 210, g: 9.7, evade: 0.23, model: 'fcas',    irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.36, cmMul: 1.31, stealth: true, stealthLock: 21500, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'fcas' },
  'kx':   { name: 'KF-XX',      hp: 210, g: 9.6, evade: 0.22, model: 'kfxx',    irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.35, cmMul: 1.30, stealth: true, stealthLock: 22000, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'kfxx' },
  'j50':  { name: 'J-50',       hp: 210, g: 9.7, evade: 0.23, model: 'j50',     irSlot: 'pl10',    bvrSlot: 'pl17',    aim120: 5, aim7: 0, aim9: 4, radarMul: 1.36, cmMul: 1.30, stealth: true, stealthLock: 21500, genIdx: 4, genNum: 6.0, bloc: 'east', family: 'j50' },
  'j36':  { name: 'J-36',       hp: 235, g: 9.1, evade: 0.20, model: 'j36',     irSlot: 'pl10',    bvrSlot: 'pl17',    aim120: 6, aim7: 0, aim9: 4, radarMul: 1.40, cmMul: 1.32, stealth: true, stealthLock: 21000, genIdx: 4, genNum: 6.0, bloc: 'east', family: 'j36' },
  'pd':   { name: 'PAK-DP',     hp: 225, g: 9.5, evade: 0.21, model: 'pakdp',   irSlot: 'r74',     bvrSlot: 'r37',     aim120: 5, aim7: 0, aim9: 4, radarMul: 1.40, cmMul: 1.32, stealth: true, stealthLock: 23000, genIdx: 4, genNum: 6.0, bloc: 'east', family: 'pakdp' },
  'pda':  { name: 'PAK-DA',     hp: 265, g: 6.8, evade: 0.16, model: 'pakda',   irSlot: 'r74',     bvrSlot: 'r37',     aim120: 4, aim7: 0, aim9: 2, radarMul: 1.38, cmMul: 1.36, stealth: true, stealthLock: 18500, genIdx: 4, genNum: 6.0, bloc: 'east', family: 'pakda' },
  'f3':   { name: 'F-3',        hp: 215, g: 9.7, evade: 0.23, model: 'f3_jp',   irSlot: 'aam5',    bvrSlot: 'meteor',  aim120: 5, aim7: 0, aim9: 4, radarMul: 1.37, cmMul: 1.32, stealth: true, stealthLock: 21500, genIdx: 4, genNum: 6.0, bloc: 'west', family: 'f3_jp' },
  'f2a':  { name: 'F-2A',       hp: 155, g: 8.8, evade: 0.19, model: 'f2a',     irSlot: 'aam5',    bvrSlot: 'aam4b',   aim120: 4, aim7: 0, aim9: 4, radarMul: 1.15, cmMul: 1.10, genIdx: 2, bloc: 'west' },
  'grpe': { name: 'JAS 39E',    hp: 162, g: 9.0, evade: 0.21, model: 'gripen_e',irSlot: 'iris_t',  bvrSlot: 'meteor',  aim120: 4, aim7: 0, aim9: 4, radarMul: 1.20, cmMul: 1.16, genIdx: 2, bloc: 'west' },
};

// 미션 1 적 폭격기 2단계 세대 티어 (1단계: 3~4세대 구세대 / 2단계: 4.5~5세대 현대·차세대)
const ENEMY_BOMBER_TIERS = {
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

// 지상 방공망(SAM / AAG) 및 해상 함대 2단계 세대 티어 (폭격기 티어와 동일하게 최고 해금 세대 3~4G -> 1단계 / 4.5~5G -> 2단계)
const ENEMY_SAM_TIERS = {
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
  1: { tier: 1, label: '구형 대공포 (광학 사통)', hpMul: 0.85, rangeMul: 0.82, rateMul: 0.80, sigmaMul: 1.35, dmgMul: 0.85 },
  2: { tier: 2, label: '현대 레이더 대공포',       hpMul: 1.10, rangeMul: 1.12, rateMul: 1.12, sigmaMul: 0.82, dmgMul: 1.05 },
};

const ENEMY_SHIP_TIERS = {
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
  const raw = W.eraTier || W.bomberTier || (W.enemyGenWindow && W.enemyGenWindow.bomberTier);
  if (!raw) return null;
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
// 흐름: COMBAT(평지 전장에서 적 8기 전멸) -> RETREAT(서쪽 RETREAT 지점 표시 + 추격기 4기가 내 정후방 dist에 스폰, 사이드와인더만)
//       -> RETREAT 지점 도달 -> 기지 근처 착륙 접근 위치로 강제 순간이동(추격기 제거, 연료 land.fuel lb) = LANDING -> 접지 성공 = CLEAR.
// 좌표: 기지(원점), +z=북(활주로 방향), +x=동, 서쪽=-x. 전장은 기지에서 멀리 떨어진 평지(고도 0 전체 평탄)이고, 시작/적 스폰은 start 기준이다.
// enemies: SPAWN(방위 ±45°, 55~75km)을 start 기준으로 적용하고 플레이어를 추적(hunt)한다. pursuer: 횡대(spacing m), 미사일 없이 기총만(호위기 기본 탄수).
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

// ---------- 미션 4: 협곡 침투 (제한고도 + 고도제한 요격망) ----------
// entryDist: 스폰~협곡 입구 거리(5km, 공중 스폰). totalDist: 스폰~사일로 직선거리(=입구~사일로 약 55km).
// floorH: 협곡 바닥 고도(평탄). limitAGL: 바닥 기준 허용 고도 - 이 고도를 넘으면(협곡 구간 한정) 고도제한 요격망이 반응한다.
const MISSION4 = {
  entryDist: 5000, totalDist: 80000, floorH: 60, limitAGL: 700,
  wallMargin: 115, halfWidthBase: 205, halfWidthVar: 65, basinRadius: 1500, // 협곡 총 거리 80km로 확장 + 바닥 반폭 및 경사면 축소
  // 저고도 항력 완화: 협곡 구간(entryDist 이후) 안에서 바닥에 가까울수록 cd0(조파/유도 항력 제외, 순수 기생항력)를
  // 최대 canyonDragCut만큼 깎는다(채널링된 기류로 가속·최고속이 좋아지는 느낌). 제한고도(limitAGL)에 다다르면 0으로
  // 사라져 "제한고도 안에 머물 때만 받는 보너스"가 되고, 넘으면 보너스도 없이 요격망 위험만 남는다(stepPlayer).
  canyonDragCut: 0.40,
};
// 벽 높이 = 제한고도. 벽이 제한고도보다 훨씬 높으면(예전 1700m) "양쪽이 벽으로 막혀 있는데도 고도제한 요격망에 걸린다"는
// 어색함이 생긴다(요격망은 발사 지점을 플레이어 바로 옆에 두므로 먼 벽이 실제로 가리지 못함). 벽을 제한고도에 맞추면
// 제한고도를 넘는 순간 그대로 벽 위로 노출되는 것과 같아져 자연스럽다 - 그 아래서는 양쪽 벽에 완전히 둘러싸인다.
MISSION4.wallRise = MISSION4.limitAGL;
MISSION4.su57TimeLimit = 150; // Su-57 에이스전 R-36 ICBM 재진입 시간제한: 2분 30초(150초)
MISSION4.aceEscapeZ = MISSION4.entryDist - 300 - 15000; // Su-35S / F-22A 에이스전: 기존 탈출 성공 라인(4700m)보다 15km 뒤(-10300m) 아군 방공포대 라인
// 고도제한 요격망: 기만체(채프/플레어)·빔 전부 무효 - 오직 지형 차폐로만 유도를 끊을 수 있다(10 §3.5와 동일 원리, 재추적 불가).
const ALTSAM = { warnTime: 2.0, reload: 7, speed: 1450, accel: 300, gmax: 60, life: 25, fuze: 25, dmg: [50, 95] };
// 사일로 (미션4 목표 지상 표적). 체력 800 = Mk84 약 2~3발 또는 Kh-59ME 1발.
const SILO = { name: 'Silo', hp: 720, radius: 20 };

// ---------- 미션 4 지상 아군 + 에이스전 분기 (docs 15 변형) ----------
// 사일로(최종 타격점) 주변에 아군 지상군 2묶음(전차 15 + 장갑차 5)을 둔다. 플레이어의 타격(폭탄/Kh-59ME/AGM/기총)에 맞으면 hp 1이라 즉시 파괴된다.
// center: 사일로 기준 [dx, dz](m), cols: 한 줄 개수, dx/dz: 간격. 미션 4는 +z 방향으로 사일로를 향해 날아가므로 dz<0이 접근로 쪽이다.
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
// [테스트용] 붉은 목표: 사일로 뒤쪽(협곡 안쪽, dz m)에 둔다. 이걸 타격하면 지상 아군 20기가 전부 즉사 -> 아군 손실 100%라 F-22A 급(70% 초과) 분기로 바로 갈 수 있다.
// enabled=false면 생성하지 않는다. 폭탄/Kh-59ME/AGM/기총 어느 것으로든 hp만큼 피해를 주면 파괴된다.
const TEST_TARGET = { enabled: true, hp: 100, radius: 15, dz: 1300 };
// 클리어 판정 시점의 아군 손실률로 분기: 0%=Su-57 / 0% 초과~10% 미만=Su-35S / 70% 초과=F-22A / 그 밖=그대로 클리어.
const ACE_BRANCH = { su35Below: 0.10, f22Above: 0.70 };
// 에이스: code=RWR 다이아몬드 숫자. hp=체력, gLimit=기동 한계 G, aiG=AI가 실제로 쓰는 G(gLimit 이하),
// stealthLock: 스텔스기의 레이더 락온 허용 거리(m). 플레이어 스텔스기(5km/15km)와 동일한 메커니즘이되, 근거리 시작을 감안해 F-22A는 1km(1000m), Su-57은 5km(5000m) 이내에서만 레이더 락온(TWS/STT)이 가능하도록 조정.
const ACES = {
  su57: { hp: 300, gLimit: 10, aiG: 9, radarImmune: false, stealthLock: 5000, code: '57', callsign: 'GHOST 1', unit: 'ESF republic / 44th air division / 4th tactical fighter sq', col: [112, 122, 128] },
  su35: { hp: 360, gLimit: 12, aiG: 11, radarImmune: false, stealthLock: 0, code: '35', callsign: 'DRAGONFLY 1', unit: 'ESF republic / 32nd air division / 1st strike fighter sq', col: [150, 150, 138] },
  f22: { hp: 300, gLimit: 9, aiG: 8, radarImmune: false, stealthLock: 1000, code: '22', callsign: 'COMMISSAR LEADER', unit: 'PTO federation / 66th night fighter air wing / 6th tactical fighter sq', col: [74, 80, 92] },
  f35c: { hp: 140, gLimit: 9.5, aiG: 8, radarImmune: false, stealthLock: 6000, code: '35C', callsign: 'OPERATION SILENT ASH', unit: 'PTO Navy / PTOS Enterprise Special Detachment', col: [115, 124, 138] },
};
// 에이스 공통 무장 (세 기체 동일): AIM-120 x4 + AIM-9X x2. 기총/기만체는 호위기(mkEscort) 기본값 그대로.
const ACE_STORES = { aim120: 4, aim9: 2 };
// 컷신(8초): 플레이어와 월드는 정지. 카메라는 플레이어 오른쪽 camDist(m)에서 플레이어 쪽을 망원(focalMul배)으로 보고, 카메라 앞 laneDist 지점의
// 비행 레인을 에이스가 speed(m/s)로 좌→우 통과한다. passStart초에 레인 진입(s0=진입 위치). 글자는 textIn~textOut초에 표시.
// spawnDist: 컷신 종료 후 에이스가 플레이어 정면 이 거리에서 마주 보고 나타난다.
const CUTSCENE = {
  dur: 8, camDist: 900, camUp: 30, laneDist: 380, focalMul: 2.0, speed: 330, passStart: 1.0, s0: -320,
  textIn: 2.0, textOut: 7.0, fadeIn: 0.5, fadeOut: 0.8, spawnDist: 9000,
};
// 협곡 중심선 x좌표: 단조로운 주기적 반복을 없애기 위해 위상 변조(warp)와 서로소 주파수 5단계(대사행 + 중굽이 + S자 코너 + 국소 시케인)를 합성.
// 구간마다 완만한 직선 가속 구간과 급격한 S자/도그렉 코너가 비주기적으로 번갈아 나타난다. entryDist 지점에서 x=0이 되도록 보정.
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
// 협곡 폭 변화도 단일 사인파 대신 비대칭 다중 파형을 합성해 좁은 병목(Gorge) 구간과 약간 숨통이 트이는 구간이 불규칙하게 교차하도록 구성
function canyonHalfWidth(z) {
  const wMod = 0.55 * Math.sin(z * 0.00017 + 1.7) + 0.30 * Math.cos(z * 0.00043 - 0.6) + 0.15 * Math.sin(z * 0.00089 + 0.9);
  return MISSION4.halfWidthBase + MISSION4.halfWidthVar * wMod;
}
// 유효 반폭: 사일로 주변은 방공시설 배치를 위해 분지처럼 넓어지고, 입구 이전(스폰 쪽 개활지)은 벽이 없도록 아주 넓게 처리한다.
function canyonHalfWidthEff(z) {
  let hw = canyonHalfWidth(z);
  const dSilo = Math.abs(z - MISSION4.totalDist);
  if (dSilo < MISSION4.basinRadius) hw += (1 - dSilo / MISSION4.basinRadius) * 1400;
  if (z < MISSION4.entryDist) hw += clamp((MISSION4.entryDist - z) / 900, 0, 1) * 6000;
  return hw;
}
// 협곡 지형: 중심선 기준 반폭 안쪽은 평탄한 바닥(floorH), 바깥쪽은 wallMargin 구간에서 부드럽게 벽 높이(floorH+wallRise)까지 올라간다.
function canyonTerrainH(x, z) {
  const d = Math.abs(x - canyonCenterX(z)) - canyonHalfWidthEff(z);
  if (d <= 0) return MISSION4.floorH;
  const k = clamp(d / MISSION4.wallMargin, 0, 1);
  return MISSION4.floorH + MISSION4.wallRise * (k * k * (3 - 2 * k));
}
const AC_ORDER4 = ['f18', 'su27', 'rafale', 'a10', 'su24', 'mig31']; // 미션5(협곡) 선택 가능 기체 (F/A-18E, Su-24M, MiG-31BM/K)
// 해금 기체: 미션 4 에이스전에서 해당 에이스를 격추하면 해금된다. 값=출격 가능한 미션 (F-22A/Su-57은 공대지 무기가 없어 미션 1·3만).
const ACE_PLAYABLE = { f35c: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], su35: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], f22: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], su57: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], x40: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], cfa44: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], pwmk1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], adfx02: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] };
const UNLOCKS = { f35c: false, su35: false, f22: false, su57: false, x40: false, cfa44: false, pwmk1: false, adfx02: false };
function loadUnlocks() { try { const s = JSON.parse(localStorage.getItem('fs_unlocks') || '{}'); for (const k in UNLOCKS) UNLOCKS[k] = !!s[k]; } catch (e) { /* 저장소 없음(Node 등) */ } }
function saveUnlocks() { try { localStorage.setItem('fs_unlocks', JSON.stringify(UNLOCKS)); } catch (e) { /* 무시 */ } }
function unlockAce(key) { if (!ACE_PLAYABLE[key] || UNLOCKS[key]) return false; UNLOCKS[key] = true; saveUnlocks(); return true; }
// 선택 가능 기체: 기본 4종(미션 4는 F/A-18E, Su-24M) + 해금한 에이스 기체(해당 미션에서 쓸 수 있는 것만)
function selAcOrder(mission) {
  const raw = mission === 5 ? AC_ORDER4 : AC_ORDER;
  const base = raw.map((k) => (AC_MASTERY[k] && AC_MASTERY[k].swap && acMasteryOn(k)) ? AC_MASTERY[k].up : k);   // swap형 기체 마스터리 달성 시 카드를 상위 기체로 교체
  const extra = Object.keys(ACE_PLAYABLE).filter((k) => UNLOCKS[k] && ACE_PLAYABLE[k].includes(mission));
  return extra.length ? base.concat(extra) : base;
}

// 대기: 밀도/음속
// 밀도: 9000m(knee) 아래는 기존 지수(스케일 높이 8500m) 그대로라 기체 비행 성능은 변하지 않는다. 그 위는 더 빨리 옅어져 4만ft(12192m)에서 해면의 13%가 되도록 이어 붙인다(미사일 high-loft 상승용).
const DENS = { h0: 8500, knee: 9000, ft40k: 0.13 };
DENS.rKnee = Math.exp(-DENS.knee / DENS.h0);
DENS.h1 = (40000 * FT_M - DENS.knee) / Math.log(DENS.rKnee / DENS.ft40k);   // 상층 스케일 높이 (약 3250m)
function dens(h) { h = Math.max(h, 0); return 1.225 * (h <= DENS.knee ? Math.exp(-h / DENS.h0) : DENS.rKnee * Math.exp(-(h - DENS.knee) / DENS.h1)); }
function soundSpd(h) { return Math.max(295, 340 - 0.004 * h); }

// 지형: 미션1/2는 공항 반경 5.5km 평지 + 바깥 산(ringTerrainH), 미션4는 협곡(canyonTerrainH). newWorld가 MISSION4_ACTIVE를 설정한다.
let MISSION4_ACTIVE = false, MISSION3_ACTIVE = false, MISSION45_ACTIVE = false;   // 미션 3은 전역 평지(고도 0, 기지와 같은 높이)
// 미션 4.5 지형 (블랙 마운틴 분지): 남쪽 해상(z < 8km, 항모 구역)은 바다(0m)이고, 북상할수록 해발 2,000m급 험준한 산맥과 은밀 침투용 협곡 골짜기가 이어지며,
// 목표 지점(z=68km) 주변은 삼면이 산맥으로 둘러싸인 분지(Black Mountain Basin)를 형성한다.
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

// Tu-22M3 및 Kh-47M2 추가 설정 (연쇄 토글 체인 반영)
// Tu-22M3 및 Kh-47M2 추가 설정 (필수 비행 물리/무장 필드 보완)
AC_MASTERY.su24.up = 'su34'; // Su-24M -> Su-34
AC_MASTERY.su34 = { need: 20, name: 'Tu-22M3', label: 'Su-34', swap: false, up: 'tu22' }; // Su-34 -> Tu-22M3
// Tu-22M3는 독립 마스터리(AC_MASTERY_KILLS.tu22, 15킬)로 SPO-15LM -> L-150 디지털 RWR 현대화 추적

const KH47 = { name: 'Kh-47M2', hp: 120, lb: 4500, speed: 2700, speedLow: 1550, decelAlt: 12000, accel: 600, turn: 60, spiralAmp: 280, spiralFreq: 2.2, cruiseAlt: 30000, diveDist: 22000, climbRate: 550, radius: 55, dmg: 1750, range: 200000, life: 180 };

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
  // 렌더링 시 기체 모델이 없어서 멈추는 것을 방지하기 위해 기존 su24 모델을 공용으로 참조하도록 지정
  model: 'su24',
  loadouts: TU22_LOADOUT,
};
AIRCRAFT.tu22.loadouts2 = AIRCRAFT.tu22.loadouts4 = TU22_LOADOUT;

// ---------- 미션 3/4: 해상 함대 돌파 & 대함 미사일 3종 개별 분화 (AGM-84 Harpoon / Kh-35 Uran / AM39 Exocet) ----------
// AGM-84 Harpoon (서방 터보젯): 마하 0.85(290m/s), 12m 시스키밍 후 표적 1.6km 전방에서 120m로 팝업(Pop-up) 급강하 타격!
const ASHM_HARPOON = {
  key: 'harpoon', name: 'AGM-84', nameUS: 'AGM-84', nameRU: 'Kh-35', nameFR: 'AM39 Exocet',
  lb: 1500, speed: 290, accel: 45, turn: 28,
  skimAlt: 12, terminalSkimAlt: 12, popupDist: 1600, popupPeakDist: 850, popupAlt: 120,
  seekerRange: 15000, fov: 45,
  hp: 125, radius: 22, dmg: 1350, life: 450,
  weaveRange: 3400, weaveDeg: 14, weaveFreq: 2.4
};
// Kh-35 Uran (러시아 터보팬): 마하 0.83(285m/s), 8m 초저공 시스키밍 → 종말 3km 이내 해수면 4m 밀착 + 수평 S자 회피기동
const ASHM_KH35 = {
  key: 'kh35', name: 'Kh-35',
  lb: 1320, speed: 285, accel: 42, turn: 30,
  skimAlt: 8, terminalSkimAlt: 4, popupDist: 0,
  seekerRange: 15000, fov: 45,
  hp: 120, radius: 22, dmg: 1280, life: 450,
  weaveRange: 3800, weaveDeg: 20, weaveFreq: 2.8
};
// AM39 Exocet (프랑스 고체로켓): 빠른 초기 가속(accel 95), 마하 0.93(315m/s), 9m 시스키밍 수면 직격(팝업 없음)
const ASHM_EXOCET = {
  key: 'exocet', name: 'AM39 Exocet',
  lb: 1477, speed: 315, accel: 95, turn: 32,
  skimAlt: 9, terminalSkimAlt: 6, popupDist: 0,
  seekerRange: 16000, fov: 48,
  hp: 130, radius: 23, dmg: 1320, life: 460,
  weaveRange: 3600, weaveDeg: 18, weaveFreq: 2.7
};
// AM39 Exocet Block 2 Mod 2 (Rafale F5 전용 개량형 고체로켓 대함 미사일: 6m 초저공 직격, 고속·고내구)
const EXOCET_F5 = {
  key: 'exocet_f5', name: 'AM39 Exocet Blk2',
  lb: 1444, speed: 325, accel: 105, turn: 34,
  skimAlt: 6, terminalSkimAlt: 4, popupDist: 0,
  seekerRange: 18000, fov: 50,
  hp: 145, radius: 26, dmg: 1450, life: 480,
  weaveRange: 4200, weaveDeg: 24, weaveFreq: 3.1
};
// YJ-12 (중국 마하 3.5+ 램제트 초음속 시스키밍 대함미사일): 초고속 돌파로 방공 반응시간을 극단적으로 압축
const ASHM_YJ12 = {
  key: 'yj12', name: 'YJ-12',
  lb: 2650, speed: 980, accel: 185, turn: 24,
  skimAlt: 12, terminalSkimAlt: 8, popupDist: 0,
  seekerRange: 22000, fov: 46,
  hp: 155, radius: 28, dmg: 1750, life: 420,
  weaveRange: 4800, weaveDeg: 18, weaveFreq: 3.4
};
// Starfire ASM (X-02S Strike Wyvern / ADF-11F Raven 전용 마하 4.2+ 극초음속 저피탐 대함/장거리 정밀타격 미사일)
const ASHM_STARFIRE = {
  key: 'starfire', name: 'Starfire ASM',
  lb: 1380, speed: 1420, accel: 320, turn: 46, regenT: 22.0,
  skimAlt: 6, terminalSkimAlt: 4, popupDist: 0,
  seekerRange: 26000, fov: 58,
  hp: 165, radius: 30, dmg: 1720, life: 500,
  weaveRange: 5200, weaveDeg: 26, weaveFreq: 3.4
};
// YJ-8 (C-801) 중국 1세대 공대함 시스키밍 미사일 (Q-5E 3세대 기본 대함 무장)
const ASHM_YJ8 = {
  key: 'yj8', name: 'YJ-8',
  lb: 1800, speed: 305, accel: 70, turn: 24,
  skimAlt: 15, terminalSkimAlt: 8, popupDist: 0,
  seekerRange: 14000, fov: 42,
  hp: 95, radius: 20, dmg: 1080, life: 360,
  weaveRange: 2200, weaveDeg: 10, weaveFreq: 2.2
};
// ASM-2 (일본 93식 공대함 유도탄): 적외선 영상 시커로 전파 침묵 상태에서 해면 6m 초저공 시스키밍 타격
const ASHM_ASM2 = {
  key: 'asm2', name: 'ASM-2',
  lb: 1170, speed: 315, accel: 88, turn: 32,
  skimAlt: 10, terminalSkimAlt: 5, popupDist: 0,
  seekerRange: 18000, fov: 50,
  hp: 135, radius: 24, dmg: 1420, life: 480,
  weaveRange: 3800, weaveDeg: 22, weaveFreq: 3.0
};
// ASM-3 (일본 초음속 램제트 대함미사일): 마하 3.0+ 초고속 시스키밍으로 이지스함 CIWS·함대공 방어막을 정면 돌파
const ASHM_ASM3 = {
  key: 'asm3', name: 'ASM-3',
  lb: 1980, speed: 1020, accel: 210, turn: 28,
  skimAlt: 10, terminalSkimAlt: 6, popupDist: 0,
  seekerRange: 24000, fov: 48,
  hp: 165, radius: 28, dmg: 1780, life: 430,
  weaveRange: 5000, weaveDeg: 22, weaveFreq: 3.5
};
// RBS-15F (스웨덴 사브 공대함 미사일): 북유럽 다도해 저고도 시스키밍·회피기동 특화 대함미사일
const ASHM_RBS15 = {
  key: 'rbs15', name: 'RBS-15F',
  lb: 1390, speed: 315, accel: 85, turn: 30,
  skimAlt: 10, terminalSkimAlt: 5, popupDist: 0,
  seekerRange: 19000, fov: 50,
  hp: 140, radius: 25, dmg: 1460, life: 500,
  weaveRange: 4400, weaveDeg: 24, weaveFreq: 3.1
};
const ASHM = ASHM_HARPOON; // 하위 호환 별칭
const isRuAc = (key) => ['su27', 'su33', 'su24', 'su34', 'tu22', 'su35', 'su57', 'mig31', 'mig31k', 'mig29smt', 'su25sm3', 'su17m4', 'yak38m', 'yak141', 'mig29kr', 'su30sm2', 'pakda'].includes(key);
const isFrAc = (key) => ['rafale', 'rafale_f5', 'rafale_m', 'super_etendard', 'fcas'].includes(key);
const isSweAc = (key) => ['j35j', 'ja37', 'gripen_c', 'gripen_e'].includes(key);
const isJpAsm3Ac = (key) => ['f2a', 'f15jsi', 'f3_jp'].includes(key);
const isJpAc = (key) => ['f4ej_kai', 'f1_jp', 'f15j', 'f2a', 'x2_jp', 'f15jsi', 'f35a_jp', 'f35b_jp', 'f3_jp'].includes(key);
const isChnYj12Ac = (key) => ['jh7a2', 'j15t', 'j16', 'j16d', 'j35', 'j50', 'j36', 'h6k', 'h20'].includes(key);
const ashmSpec = (ac) => {
  const k = ac && ac.key;
  if (k === 'x02s' || k === 'adf11f') return ASHM_STARFIRE;
  if (k === 'q5e') return ASHM_YJ8;
  if (isJpAsm3Ac(k) && (typeof TECH_TREE_CFG === 'undefined' || !TECH_TREE_CFG.enabled || (typeof isTreeWeaponUnlocked === 'function' && isTreeWeaponUnlocked('jp_asm3')))) return ASHM_ASM3;
  if (isJpAc(k)) return ASHM_ASM2;
  if (isSweAc(k)) return ASHM_RBS15;
  if (isChnYj12Ac(k) && (typeof TECH_TREE_CFG === 'undefined' || !TECH_TREE_CFG.enabled || (typeof isTreeWeaponUnlocked === 'function' && isTreeWeaponUnlocked('cn_yj12')))) return ASHM_YJ12;
  if (k === 'rafale_f5' || k === 'fcas') return EXOCET_F5;
  if (isFrAc(k)) return ASHM_EXOCET;
  if (isRuAc(k)) return ASHM_KH35;
  return ASHM_HARPOON;
};
const ashmName = (ac) => ashmSpec(ac).name;

// 함선 제원 (구축함 CIWS 1문 / 순양함 CIWS 2문 / 항공모함 CIWS 3문 + 근거리 방공용 ESSM 48발 탑재)
const SHIPS = {
  ddg: { name: 'DDG 구축함', hp: 1000, radius: 35, samStock: 24, essmStock: 0,  ciwsMounts: 1, ciwsAmmo: 3000 },
  cg:  { name: 'CG 순양함',  hp: 1500, radius: 45, samStock: 36, essmStock: 0,  ciwsMounts: 2, ciwsAmmo: 6000 },
  cvn: { name: 'CVN 항공모함', hp: 3000, radius: 75, samStock: 3, essmStock: 96, ciwsMounts: 3, ciwsAmmo: 9000 },
};

// 장거리 함대공 미사일(SHIP_SAM - SM-2ER): 최소 사거리 10km(10km 이내 사격 불가) ~ 최대 95km, 3점사 버스트, 장전 11초
const SHIP_SAM = {
  searchRange: 100000, lockRange: 95000, minRange: 10000,
  ashmLockRange: 0, kh47LockRange: 55000, kh31pLockRange: 0,
  lockTime: 1.8, reload: 11.0, salvo: 3, burstGap: 0.22, minAGL: 15, antennaH: 18
};

// 항공모함 전용 근거리 함대공 미사일(SHIP_ESSM - RIM-162 ESSM): SM-2ER의 사각지대인 10km 이내(0.3km~10km) 전담 커버
const SHIP_ESSM = {
  searchRange: 10000, lockRange: 15000, minRange: 300,
  ashmLockRange: 10000, kh47LockRange: 10000,
  lockTime: 1.0, reload: 5.0, salvo: 2, burstGap: 0.18, minAGL: 10, antennaH: 20
};

// CIWS: 기본 산탄(sigma) 및 대함미사일 사격 산탄(sigmaMsl) 적용 (함급별로 1~3문 동시 가동)
const CIWS = { range: 3500, minRange: 50, rate: 65, burstOn: 2.2, burstOff: 0.15, muzzle: 1250, dmg: 5, sigma: 0.012, sigmaMsl: 0.022, life: 3.5 };

// 장거리 함대공 미사일(SM-2ER): 대미사일 기동제한(20G)은 유지하되, 시커각 제한(mslFov)을 90도로 대폭 완화
WPN.shipSam = {
  name: 'SM-2ER', seek: 'SARH', guid: 'PN', burn: 40, acc: 340, vmax: 1500, coastDecel: 1.5,
  turn: 34, gmax: 35, mslFov: 90, mslGmax: 20, mslTurn: 20, mslDmg: 95, life: 160, minSpd: 200, fov: 40, fuze: 12, seekerRange: 14000, terrainLook: 100, terrainMargin: 15
};

// 항공모함 근거리 함대공 미사일(RIM-162 ESSM): 기동제한(32G) 유지, 시커각 제한(mslFov) 90도로 완화
WPN.essm = {
  name: 'RIM-162 ESSM', seek: 'SARH', guid: 'PN', burn: 16, acc: 420, vmax: 1360, coastDecel: 2.5,
  turn: 48, gmax: 50, mslFov: 90, mslGmax: 32, mslTurn: 30, mslDmg: 65, life: 45, minSpd: 220, fov: 45, fuze: 12, seekerRange: 10000, terrainLook: 80, terrainMargin: 12
};

// 미션 3 초기 배치, 공중 재보급 라인 및 F/A-18E 증원 설정
// resupplyLineZ: 남쪽 후방 공중 재보급 라인 Z좌표(이 선 아래로 통과하거나 반경 내에 진입하면 무장/연료/기만체 즉시 초기화, 재사용 쿨타임 15초)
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

// 기체별 미션 3(해상 함대 돌파) 무장 로드아웃 (9번 슬롯: ashm = AGM-84 / Kh-35)
// - F-16 계열(F-16C / F-16V): 종류 불문 하푼 2발 + 사와 2발 + 암람 2발
// - F-15 계열(F-15E / F-15EX): 종류 불문 하푼 4발 + 암람 4발 + 사와 2발
// - F/A-18 계열: 슈퍼 호넷(F/A-18E)은 하푼 4발 + 사와 2발 + 암람 2발, 그라울러(EA-18G)는 대함무장 불가(암람 8발 또는 스패로우 8발)
// - Su-24M / Su-34 / Tu-22M3(백파이어): 기존 변경 없음
AIRCRAFT.f16.loadouts3   = [{ aim120: 2, aim7: 0, aim9: 2, ashm: 2 }];
AIRCRAFT.f16v.loadouts3  = [
  { aim120: 2, aim7: 0, aim9: 2, ashm: 4 },
  { aim120: 2, aim7: 0, aim9: 2, ashm: 2, aargm: 2 },
];
AIRCRAFT.f15.loadouts3   = [{ aim120: 4, aim7: 0, aim9: 2, ashm: 4 }];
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


// ?unlock=all 디버깅 파라미터 확인 및 자동 해금 처리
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

// =====================================================================
// The Unsung Aces 시나리오 & 무전 대사 시스템 (미션 1~5 인트로 브리핑 / 인게임 무전 / 아웃트로 디브리핑)
// 플레이어는 태평양 조약기구(PTO) 7번 비행 훈련소 소속 훈련생(콜사인: 와스프 2 / '스트레이')이며,
// 유라시아 합중국 연맹(ESF)의 기습으로 훈련소 교관(래리 해링턴 대령) 및 동기 훈련생(앨런 터너, 박정현, 제니 호킨스)과 함께 실전에 투입되어 현지 임관한다.
// {AC} 토큰은 플레이어가 선택한 실제 기체명(예: F-16C, F-15E, F/A-18E, Su-24M, MiG-31BM 등)으로 자동 치환된다.
// =====================================================================
const SPEAKER_STYLE = {
  '나래이션': { role: 'NARRATION', col: '#a8d8ff' },
  '타이틀': { role: 'MISSION', col: '#ffd24a' },
  '서브 타이틀': { role: 'LOCATION', col: '#a8d8ff' },
  '서브타이틀': { role: 'LOCATION', col: '#a8d8ff' },
  '브리핑': { role: '7번 훈련소 교관 / 대령', col: '#7dff8a', name: '래리 해링턴' },
  '래리 해링턴': { role: '훈련소 교관 / 대령', col: '#7dff8a' },
  '로버트 반 데르소': { role: 'PTOS 엔터프라이즈 함장', col: '#9ef5c0' },
  '앨런 터너': { role: '와스프 1 / 수석 훈련생', col: '#5cf' },
  '제니 호킨스': { role: '와스프 4 / 훈련비행대', col: '#ff9ec6' },
  '호킨스': { role: '훈련비행대 생도', col: '#ff9ec6', name: '제니 호킨스' },
  '박정현': { role: '와스프 3 / 훈련비행대', col: '#8de4ff' },
  '플라스크': { role: 'AWACS 공중 작전통제관', col: '#ffd24a' },
  '에어 플라이트 컨트롤': { role: '7번 훈련소 관제탑', col: '#9ef5c0' },
  '이타노 레이': { role: '나이트 1 / 엔터프라이즈 함재기 편대장', col: '#6ef2b8' },
  '나이트 2': { role: 'PTOS 엔터프라이즈 나이트 편대', col: '#6ef2b8' },
  "나이트 3 '라이트닝'": { role: 'PTOS 엔터프라이즈 나이트 편대', col: '#6ef2b8' },
  "나이트 4 '랩터'": { role: 'PTOS 엔터프라이즈 나이트 편대', col: '#6ef2b8' },
  '리틀 구스 원': { role: '해병대 V-22 수송기 조종사', col: '#9ef5c0' },
  '에리카 롬멜': { role: 'PTO 육군 사단장', col: '#9ef5c0' },
  '폴 워커': { role: 'PTO 군사경찰 특수조사대 수사관', col: '#6ef2b8' },
  "텐그리 1 '칸'": { role: 'ESF 항모비행단장 [텐그리 스카이레이더]', col: '#ff6a5a' },
  "텐그리 2 '신풍'": { role: 'ESF 항모비행단 [텐그리 편대]', col: '#ff6a5a' },
  '텐그리 2': { role: 'ESF 항모비행단 [텐그리 편대]', col: '#ff6a5a' },
  "텐그리 3 '신수'": { role: 'ESF 항모비행단 [텐그리 편대]', col: '#ff6a5a' },
  '텐그리 3': { role: 'ESF 항모비행단 [텐그리 편대]', col: '#ff6a5a' },
  'ESF 캅카스급 함장': { role: 'ESF 기동함대 구축함장', col: '#ff6a5a' },
  'ESF 스푸트니크급 함장': { role: 'ESF 기동함대 방공순양함장', col: '#ff6a5a' },
  'ESF 항모 함장': { role: 'ESF 기동함대 기함 항공모함장', col: '#ff6a5a' },
};

function speakerMeta(spk) {
  if (SPEAKER_STYLE[spk]) return { name: SPEAKER_STYLE[spk].name || spk, role: SPEAKER_STYLE[spk].role, col: SPEAKER_STYLE[spk].col };
  if (/PTO/.test(spk)) return { name: spk, role: '아군 지상/사령부', col: '#9ef5c0' };
  if (spk === '???' || spk === 'UNKNOWN') return { name: spk, role: '미식별 통신', col: '#ffb36a' };
  return { name: spk, role: 'ESF 적성 통신 [OPEN CH]', col: '#ff6a5a' };
}

function formatLineText(text, W) {
  const acName = (W && W.player && W.player.ac && W.player.ac.name) ? W.player.ac.name : 'F-16C';
  const awacsName = (W && W.m55Awacs) || '플라스크';
  return String(text || '').replace(/\{AC\}/g, acName).replace(/\{AWACS55\}/g, awacsName);
}

const SCENARIO = {
  // ==================== MISSION 1: 보라매 훈련 ====================
  1: {
    title: '미션 1. 보라매 훈련',
    subtitle: '시각: 1430. 태평양 조약기구군 7번 비행 훈련소 상공',
    intro: [
      ['나래이션', '시각: 1425. 태평양 조약기구군 7번 비행 훈련소'],
      ['브리핑', '7번 훈련소에 온 걸 환영한다, 신참.'],
      ['브리핑', '너는 오늘 평범한 책상물림에서 정식 조종사로 거듭나기 위한 기초 비행 훈련을 받게 될 것이다.'],
      ['브리핑', '나는 네가 임관할 때 까지 봐야 할 훈련 교관, 래리 해링턴 대령이다. 나를 부를 때는 교관이라고 부르도록.'],
      ['나래이션', '(폭발음)'],
      ['브리핑', '방금 뭐였지? 아무나 상황 보고해!'],
      ['호킨스', '교관님. 방금 유라시아 놈들이 폭탄을 날렸습니다! 3번 활주로를 두동갈 낼 기세입니다!'],
      ['브리핑', '젠장, 어쩐지 오늘 아침부터 날씨가 더럽더라니!'],
      ['브리핑', '훈련병, 아무래도 네 첫 훈련은 실전으로 치뤄야 할 것 같군. 비행 교본 정도는 읽어두었겠지?'],
      ['브리핑', '안 쓰는 {AC}가 있으니 그걸 써라. 여차하면 너와 같이 훈련 받을 머저리 2호들이 도움을 줄지도 모르지. 자, 어서 움직여!'],
    ],
    ingame: {
      start: [
        ['래리 해링턴', '실전 훈련에 온 걸 환영한다, 신참. 승차감은 어떻지? 내가 타던 물건이니 아마 최악일거다.', 4.2],
        ['래리 해링턴', '실전이라고 긴장하지 마라. 네가 할 일은 머저리에서 벗어난 엘리트 조종사들이 올 때 까지 버티는 것 뿐이다.', 4.5],
        ['래리 해링턴', '설마, 이륙하는 법도 가르쳐줘야 하는 건 아니겠지?', 3.0],
        ['래리 해링턴', '스틱을 너무 세게 잡아당기지 마라! 기수가 올라가면 받음각이 커진다.', 3.8],
        ['래리 해링턴', '그렇게 되면 무슨 일이 일어나냐고? 당연히 실속으로 땅에 처박히겠지!', 3.8],
        ['에어 플라이트 컨트롤', '에어 플라이트 컨트롤이 블랙 이글 2에게. Clear to take off. 신속한 이륙 바란다. 굿 헌팅.', 4.2],
      ],
      airborne: [
        ['래리 해링턴', '잘 했다. 내가 생각했던 것 보다는 재능있는 녀석이었군.', 3.4],
        ['래리 해링턴', '하지만 비행에서 이륙은 걸음마에 불과하다. 추락해버리면 의미가 없지.', 3.8],
        ['래리 해링턴', '훈련 받은대로 하면 네 다리 사이에 있는 노란색 레버를 잡아당길 일은 없을거다. 긴장하지 마라, 훈련병.', 4.5],
        ['래리 해링턴', '네 기체는 지금 양력으로 날고 있다. 날개에서 발생하는 공기의 흐름이지.', 3.8],
        ['래리 해링턴', '만약 네가 내 훈련생들 중 최악이라면, 양력의 도움을 받고도 땅에 떨어지게 될거다. 지구의 중력 때문이지. 그렇게 되지 않길 바란다.', 4.8],
        ['래리 해링턴', '속도가 부족하면 추력을 높혀라. 엔진이 기체를 앞으로 밀어낼거다. 비행의 기본 2번이지.', 4.2],
        ['래리 해링턴', '하지만 그렇다고 무한히 빨라질 수는 없을거다. 공기는 양력을 주지만, 항력도 주기 때문이지. 공기 저항이 네 기체를 방해할거다.', 4.8],
        ['래리 해링턴', '이제 실전에서 더 유용한 기술을 가르쳐주지. 전투기를 움직이는 법이다.', 3.8],
        ['래리 해링턴', '조종간을 몸 쪽으로 당기면 기수가 올라가고, 밀면 내려간다. 고개를 끄덕이는 것과 같지. 이게 피치다.', 4.5],
        ['래리 해링턴', '롤은, 말 그대로 한 쪽 날개를 기울여서 도는 모습을 만드는 동작이다. 방향을 꺾을 때는 롤을 기억해라.', 4.5],
        ['래리 해링턴', '섬세한 조작이 필요하다면 요잉을 하도록. 큰 움직임 없이 기수를 좌우로 움직이는 기동이다.', 4.2],
        ['래리 해링턴', '이런, 저 녀석들. 착하게도 기다려주는군. 아까 배운 걸 잘 기억해라. 놈들이 뭘 날려도 맞지만 않으면 된다!', 4.5],
        ['적 파일럿', '여기는 스바로그 3. PTO군 기지에서 이륙한 {AC}를 확인.', 3.6],
        ['스바로그 편대장', '아마 훈련생이 타고있을 것이다. 날개를 펴기 전에 떨어뜨려라.', 3.8],
        ['래리 해링턴', '신참! 조심해라!', 2.6],
        ['???', '이런, 친구. 뭔가 삐삐 울리면 채프와 플레어를 뿌려야지.', 3.6],
        ['래리 해링턴', '넌…', 2.0],
        ['앨런 터너', '265번 훈련생, 콜사인 와스프 1. 내키지 않으면 앨런 터너라고 불러도 좋아. 잘 부탁한다고.', 4.2],
        ['래리 해링턴', '앨런, 수석 훈련생인 네가 있으니 마음이 놓이는 군. 저 초짜 혼자 어떡하나 했는데.', 4.0],
        ['앨런 터너', '글세, 초짜 치고는 감이 좀 느껴지는데요. 저는 압니다.', 3.6],
        ['앨런 터너', '친구, 보아하니 급하게 나오느라 기체만 챙긴 모양이군. 마땅한 선배가 없다면 내 윙맨을 하는 건 어때?', 4.4],
        ['앨런 터너', '거절할 생각은 없는 것 같군. 자진 합류를 환영한다, 와스프 2!', 3.8],
        ['래리 해링턴', '와스프 편대. 지금부터 내 지시에 따라 기지에 접근하는 적기를 소탕하라.', 4.0],
        ['래리 해링턴', '가장 중요한 임무가 하나 있다. 정식 임관하기 전에 죽지 마라.', 3.8],
        ['앨런 터너', '하지만 한 대도 못 떨어뜨리고 격추당하는 건 재미없지. 안 그래?', 3.8],
        ['앨런 터너', '눈앞에 정확히 놈들의 꼬리가 보이거나, 맞출 자신이 있다면 기총을 사용해. 마음껏 쏘기 좋은 사나이의 무기지.', 4.5],
        ['앨런 터너', '하지만 대부분은 미사일을 쓰게 될거야. 싫은 녀석을 쳐다보고, 기체가 적을 포착할 때 까지 시선을 떼지 마. 락온을 하는거야.', 4.8],
        ['앨런 터너', '어우, 그렇다고 날 락온하면 안돼. 알겠지? 하하하.', 3.5],
      ],
      wave2: [
        ['래리 해링턴', '신참 치고는 대단하군. 편대장과 단 둘이 편대 몇 팀을 갈아마시다니.', 4.0],
        ['앨런 터너', '역시 제가 촉이 좀 좋다니까요. 아니면 이 친구가 제 어시스트를 훌륭하게 했거나.', 4.0],
        ['앨런 터너', '잠깐, 와스프 2. 저 쪽에서 통신을 보내고 있어. 오픈 채널이야.', 3.6],
        ['스바로그 편대장', '놀랐다. 태평양 조약 기구에 우리 스바로그 편대를 위협할 인재가 있을 줄이야.', 4.2],
        ['래리 해링턴', '저 콜사인은…', 2.2],
        ['앨런 터너', "'불의 신' 스바로그.", 2.4],
        ['앨런 터너', '다른 말로는 루키 킬러라고 하지. 젠장, 우리 다같이 잘못 걸렸는데.', 4.0],
        ['스바로그 편대장', '그 움직임은 마치 공기의 흐름을 읽는 것 같군. 하지만 바람은 산에 막히는 법이지.', 4.2],
        ['스바로그 편대장', '스바로그. 지금부터 내가 루키의 날개를 꺾어두겠다.', 3.6],
        ['스바로그 편대', 'Ура! (ypa!)', 2.2],
        ['스바로그 편대장', '공기가 뜨거우면 바람은 불 수 없다. 전원, 불태워라.', 3.8],
        ['스바로그 편대', 'Ура!! (ypa!!)', 2.4],
        ['앨런 터너', '와스프 2, 저 러시아 소설 중독자들의 말에 겁먹지 마.', 3.6],
        ['앨런 터너', '적을 보고, 쏴서, 맞추면 돼. 참 쉽지? 한 번 해보자고!', 3.8],
        ['앨런 터너', '알겠으면, 내 말을 복창해. 후-아!', 3.0],
      ],
      wave3: [
        ['스바로그 2', 'ㅁ, 맞았다! 기체 균형을 못 잡겠어! 사, 사출을…으아아아악!!', 4.0],
        ['스바로그 편대장', '안드레이. 넌 훌륭한 전사였다. 네 몫까지 내가 떨어뜨려주겠다.', 4.0],
        ['앨런 터너', '놈은 이제 혼자나 다름없어! 저 녀석을 끝장내버려!', 3.8],
      ],
    },
    outro: [
      ['스바로그 편대장', '설마, 이 정도의 재능을 가진 파일럿이 있을 줄은…'],
      ['스바로그 편대장', '패배를 인정한다. 적의 수준을 과소평가했군. 그리고 루키의 실력도…'],
      ['스바로그 편대장', '전원…수고했다…[잡음]'],
      ['앨런 터너', '흡…! 후우…우리가 해냈어, 와스프 2. 넌 슈퍼 루키로 역사에 남게 될거야.'],
      ['래리 해링턴', '추락하지 않고 안전하게 착륙했을 때의 얘기지.'],
      ['래리 해링턴', '와스프 1, 와스프 2. 모두 수고했다. 이만 기지로 귀환하도록.'],
      ['래리 해링턴', '잘 했다, 와스프 2. 기체를 격납고에 넣어두고, 작전실로 오도록. 할 이야기가 많을거다.'],
    ],
  },

  // ==================== MISSION 2: 스크램블 ====================
  2: {
    title: '미션 2. 스크램블',
    subtitle: "시각: 0800. 태평양 조약기구군 주둔 기지 '크릭 포스트'",
    intro: [
      ['나래이션', "시각: 0745. 태평양 조약기구군 주둔 기지 '크릭 포스트' 인근."],
      ['PTO 지상군', '1차 저지선이 뚫렸다!!'],
      ['PTO 지상군', '부상병들을 막사로 옮겨! 포병대에 포가 작살나는 한이 있어도 계속 쏘라고 전해!'],
      ['PTO 지상군 지휘관', '알파 소대, 원위치! 찰리 소대는 일보 후퇴해 델타 소대와 함께 화망을 형성하라! 제기랄, 빌어먹을 공중 지원은 언제야! 으, 으악!'],
      ['래리 해링턴', '…보다시피 긴급한 상황이다, 신참. 놈들이 우리 훈련소를 공격하는 사이에, 우리 육군의 전진기지를 공격했다.'],
      ['앨런 터너', '저 친구들은 도살장에 들어간 양 신세입니다. 아마 2시간도 버티지 못하고 모두 죽을거에요! 공군은 뭘 한답니까?'],
      ['래리 해링턴', '우리를 제외하고 가장 가까운 비행단은 3시간 거리에 있다. 공중 급유를 받는다면 더 오래 걸리겠지.'],
      ['래리 해링턴', '그래서, 전략 사령부는 너희 훈련생들 중 가장 좋은 성적을 가진 녀석들을 급히 임관시켜서 전투에 투입하기로 결정했다.'],
      ['래리 해링턴', '윙맨과 함께 진급 이벤트에 당첨된 소감이 어떠냐? 앨런.'],
      ['앨런 터너', '나중에 소감문 써서 제출해드리죠. 저희 둘만 나갑니까?'],
      ['래리 해링턴', '아니, 두 명이 더 나간다. 호킨스와 박이 너희 뒤를 따를거다.'],
      ['앨런 터너', '4인 풀 파티라, 재밌겠는데요. 자, 와스프 편대. 출동이다!'],
    ],
    ingame: {
      start: [
        ['앨런 터너', '안녕, 스트레이. 이 {AC} 마음에 들어? 지상 공격에 특화된 사양이래.', 3.8],
        ['앨런 터너', '스트레이가 뭐냐고? 네 또 다른 콜사인이지. 멋지지 않아?', 3.4],
        ['앨런 터너', '비행의 기술을 하나 가르쳐주지. 바닥에 가까워질수록, 우리 비행기는 점점 느려져. 공기의 밀도 때문이지.', 4.4],
        ['앨런 터너', '반대로 고고도로 올라가면, 공기가 희박해서 더 빨라져. 하지만 그만큼 양력도 줄어들지. 움직임이 둔해지는 건 감수하라고!', 4.6],
        ['제니 호킨스', '그럼 높이 올라갈수록 더 빨리 날 수 있겠네!', 3.2],
        ['앨런 터너', '호킨스! 이게 얼마만이야? 하늘에서 보니까 반갑네.', 3.4],
        ['제니 호킨스', '소식 들었어. 내가 네 편대의 마지막 번호라면서? 이왕이면 홀수 번호를 원했는데!', 4.0],
        ['앨런 터너', '성적순이라 어쩔 수 없었잖아? 내 다음으로 훌륭한 훈련생이 3번기를 차지한거지.', 4.0],
        ['박정현', '저기, 주파수 맞추느라 못 들었는데…혹시 내 얘기 했어?', 3.4],
        ['앨런 터너', '그래, 네 칭찬을 하고있었지, 친구.', 3.0],
        ['래리 해링턴', '담소는 거기까지. 곧 작전 지역이다. 와스프 편대. 전투 대형으로.', 3.8],
        ['앨런 터너', '라저. 와스프 편대, 습격이다!', 2.8],
      ],
      airborne: [
        ['제니 호킨스', '적 지상부대 발견! 숫자는…어…많아!', 3.2],
        ['박정현', '대공포야! 으, 으아아! 나 맞은 것 같아!', 3.2],
        ['앨런 터너', '안 맞았으니까 진정해, 친구! 스트레이. 저 녀석들에게 폭탄을 날려서, 폭발적으로 날려버려!', 4.2],
        ['앨런 터너', '아니면, 얄미운 녀석들의 머리 위에 공대지 미사일을 꽂아줘도 좋고. 그것도 화끈하지!', 4.0],
        ['ESF 지상군', '사령부. 상공에 PTO군 공군이 있다. 전투기 넷이 보인다.', 3.6],
        ['ESF 지상군 지휘관', '급조 편대일 것이다. 우리 에이스 파일럿들이 저들을 격추하는 걸 감상하면 되겠군.', 4.0],
        ['PTO 지상군', '버텨! 2차 저지선이 뚫리게 놔둘 수 없다!', 3.2],
      ],
      firstGroundKill: [
        ['PTO 전차장', '포수! 목표, 전방 적 전차. 쏴!', 2.8],
        ['PTO 전차병', '차장님! 방금 제가 겨냥한 전차가 폭탄에 맞아 터졌습니다!', 3.6],
        ['PTO 전차장', '공중 지원이다. 공중 지원이 왔어!', 3.2],
        ['PTO 전차병', '다음 목표는…', 2.0],
        ['PTO 전차장', '공군!!', 2.2],
      ],
      halfGroundKill: [
        ['PTO 지상군 장교', '사단장님. 저희 공군이 유라시아 놈들을 몰아내고 있습니다. 소식에 따르면, 적 병력의 절반이 날아갔다고 합니다!', 4.5],
        ['에리카 롬멜', '그럼 뭐 하고 있어? 진격해.', 2.6],
        ['PTO 지상군 장교', '네? 이대로 공군이 지역을 정리하는 걸 지켜보는게…', 3.4],
        ['에리카 롬멜', '이 바보야! 공군이 일 하는 사이에 우리는 놀고있으면, 너도 나도 진급 심사가 징계위원회로 변신하는 걸 보게될거야!', 4.8],
        ['PTO 지상군 장교', '히, 히익…모두 돌격 앞으로! 육군의 저력을 보여주자!', 3.6],
        ['PTO 지상군', '가자! 가자!!', 2.2],
        ['PTO 지상군', '이건 방금 죽은 후임의 몫! 이건 그 후임의 아내의 몫! 그리고 그 후임의 강아지의 몫이다!!', 4.4],
        ['앨런 터너', '잘 하고 있어, 와스프 2. 와스프 3, 그쪽은 어때?', 3.4],
        ['제니 호킨스', '내 초특급 빵주머니를 받아라!', 2.8],
        ['박정현', '목표를 센터에 넣고 스위치, 목표를 센터에 넣고 스위치, 목표를 센터에 넣고…', 3.8],
        ['앨런 터너', '잘 놀고들 있구만. 계속 터뜨려보자고, 스트레이.', 3.4],
      ],
      reinforce: [
        ['래리 해링턴', '와스프 편대. 4시 방향에서 뭔가 다가오고 있다. 놈들도 공군을 보낸 모양이군.', 4.0],
        ['앨런 터너', '네 쪽이야! 정현, 조심해!', 2.8],
        ['박정현', '히이익! 채프! 플레어!!', 2.8],
        ['???', '광익 3호다. 미사일은 빗나갔다. 아깝군…', 3.2],
        ['???', '하지만 요행으로 맞춘 공격은 즐겁지 않지. 난 마지막 한 발의 쾌락을 원해.', 3.8],
        ['광익 1호', '광익 편대, 전원 산개. 저 양놈들에게 대륙의 기상을 보여주자!', 3.8],
        ['광익 편대', '존명!', 2.0],
        ['제니 호킨스', '광익 편대…아시아 전선에서 활약하던 에이스들이야!', 3.5],
        ['앨런 터너', '까마득한 중국에서 우릴 환영하러 여기까지 와주다니, 기쁜데.', 3.6],
        ['앨런 터너', '스트레이, 저 깜찍한 친구들을 같이 박살내자!', 3.2],
        ['광익 1호', '쉬엔! 리우! 저 요기에게 썬더 클라우드 어택을 건다!', 3.6],
        ['광익 2호', '알았다! 내 기관포 사격술을 보여주지!', 3.0],
        ['광익 3호', '대륙의 미사일을 받아라! 크하하!', 3.0],
        ['박정현', '스트레이, 조심해!', 2.4],
        ['제니 호킨스', '썬더 클라우드 어택…! 홋카이도 방면 비행단의 에이스들을 여럿 쓰러뜨린 연계 기술이야!', 4.2],
        ['앨런 터너', '침착해, 친구들. 저 녀석들은 셋이지만 우린 넷이야. 그리고 우리에겐 스트레이가 있다고!', 4.2],
        ['광익 3호', '우리의 썬더 클라우드 어택을 간파하다니, 제법이군!', 3.4],
        ['광익 1호', '상대의 비행사는 초보라고 들었다. 하지만 저 움직임은 예사롭지 않아.', 3.8],
        ['광익 1호', '정보가 잘못되었거나, 아니면…', 2.8],
      ],
    },
    outro: [
      ['광익 3호', '으, 으아악! 기체가 폭발한다! 난 죽고싶지 않아! 탈출을…!'],
      ['광익 2호', '동양의 용인 우리 광익 편대가 여기서 모두 쓰러지다니…!'],
      ['광익 1호', '제법이군, 초보 비행사…우리를 여기까지 몰아붙이다니…'],
      ['광익 1호', '하지만 이걸로 끝이라 생각한다면 오산이다. 우리 연맹군은 너희의 30배의 전력을 가지고 있다. 그리고 더 많은 정예 비행사들이 있지…'],
      ['앨런 터너', '어이, 중국인! 죽고싶지 않으면 빨리 사출해!'],
      ['광익 1호', '중화의 기상이어, 영원하라!![잡음]'],
      ['박정현', '적기 폭발! 낙하산은…안 보여…'],
      ['앨런 터너', '젠장…저 녀석은 죽음을 자처한거야.'],
      ['앨런 터너', '수고했어, 스트레이. 넌 이제 누가 뭐래도 명명백백한 에이스야. 와스프 편대, 모두 기수 돌려. 귀환한다.'],
    ],
  },

  // ==================== MISSION 3: 고래 사냥 작전 (해상 함대 돌파 & 텐그리 편대 교전) ====================
  // * 인게임 미션 순서(M3: 함대전 -> M4: 비상 탈출)와 시트의 설정이 충돌하지 않도록,
  //   엔터프라이즈의 이타노 레이가 무선 파견 지휘를 맡고 미션 4에서 직접 구원 등장하도록 맥락을 매끄럽게 연결했습니다.
  3: {
    title: '미션 3. 고래 사냥 작전',
    subtitle: "시각: 1230. '니힐루스 해역' 상공.",
    intro: [
      ['나래이션', '시각: 1225. 태평양 조약기구군 7번 비행 훈련소 — 제3 연합 기동함대 합동 브리핑'],
      ['로버트 반 데르소', '잘 싸워주었나, 공군의 참새들? 화면으로나마 얼굴을 보게 되어 반갑군. 나는 제3 연합 기동함대 항공모함 PTOS 엔터프라이즈의 함장, 로버트 반 데르소다.'],
      ['래리 해링턴', '오랜만이군, 로버트. 슬슬 본론으로 들어가지 그래.'],
      ['로버트 반 데르소', '네가 말 안 해도 안다고, 래리. 와스프 편대. 크릭 포스트에서 막 빠져나온 뒤에 또 일을 맡겨서 미안하지만, 지금은 꽤 긴박한 상황이다.'],
      ['로버트 반 데르소', 'ESF군의 눈길을 제대로 끌었나 보군. 놈들이 오세아니아 방면에서 항해하던 항모 전단을 니힐루스 해역까지 끌고 왔다. 악명 높은 항모 비행단 텐그리 스카이레이더가 배치된 해상 마구간이지.'],
      ['제니 호킨스', '그 악명 높은 몽골인 부대요!?'],
      ['앨런 터너', '바다와 몽골이라니, 젠장할. 이게 무슨 인지부조화야?'],
      ['로버트 반 데르소', '뿐만 아니라 놈들이 신형 캅카스급 구축함과 스푸트니크급 방공순양함을 배치했다. 여기에서 슈퍼 에이스의 전설을 끊어놓겠다는 뜻이겠지.'],
      ['이타노 레이', '외람된 말씀입니다만, 저 녀석들이 함대를 끌고 와도 스트레이를 떨어뜨릴 수는 없을 겁니다. 본대가 합류하기 전까지 제가 통신으로 이번 작전을 지휘해도 되겠습니까, 함장님?'],
      ['로버트 반 데르소', '얼마든지, 이타노. 래리, 이번 해상 타격 작전의 지휘권은 우리 엔터프라이즈의 나이트 1, 이타노 레이에게 잠시 맡기겠다.'],
      ['이타노 레이', '자, 설명은 필요 없겠지? 대물을 낚으러 가보자고. 지금부터 고래 사냥 작전을 시작한다!'],
    ],
    ingame: {
    start: [
        ['이타노 레이', '자, 친구들. 고래 사냥 작전에 참여한 걸 환영한다. 지금부터 나를 이슈마엘이라고 부르도록.', 4.8],
        ['앨런 터너', '저 인간이 마침내 병이 도졌나?', 3.0],
        ['이타노 레이', '고전 명작 소설 이야기를 하고 있었는데 반응이 썰렁하군.', 3.8],
        ['이타노 레이', '자, 스트레이. 이곳은 진영을 안 가리고 해군들에게 무덤이라 불리는 니힐루스 해역이다.', 4.8],
        ['이타노 레이', '즉, 저 놈들은 이 바다에 가라앉는 첫 번째 물고기집이 될 거란 뜻이지.', 4.0],
        ['이타노 레이', '간단하게 설명하지. 저 놈들의 시야에 들어오면 함대 방공망이 사방에서 불을 뿜을 거다.', 4.8],
        ['이타노 레이', '즉, 최대한 멀리서 공격한 다음에 잽싸게 도망쳐야 살아남을 수 있다는 소리다.', 4.8],
        ['제니 호킨스', '저 녀석들 마음에 안 드는데, 그냥 근접해서 공격하면 안 돼?', 3.8],
        ['앨런 터너', '호킨스, 벌써 삶을 포기하면 안 돼. 넌 아직 젊고 앞날이 창창하잖아.', 4.0],
        ['제니 호킨스', '무슨 뜬금없는 소리야!', 2.8],
        ['앨런 터너', '근접하면 죽는 거나 다름없다는 뜻이지, 이 멍청아! 저 CIWS 탄막에 벌집이 되고 싶냐?', 4.8],
        ['박정현', '아니면 내일 2계급 정도 특진하거나…', 3.2],
    ],
      tengriSpawn: [
        ['플라스크', '통신 신호가… 오픈 채널이야. 놈들이 오픈 채널로 뭔가를 쏘고 있어!', 4.0], // 💡 2. 이 대사가 뜨는 순간 BGM 폭발!
        ['앨런 터너', '이건… 노래?', 2.5],
        ['제니 호킨스', '들어본 적 있어. 나타날 때마다 오픈 채널로 주제가를 틀고 나타난다는 그 부대!', 4.2],
        ["텐그리 1 '칸'", '우리의 보금자리를 노리는 이리 떼가 나타났는가…', 3.8],
        ["텐그리 2 '신풍'", '칸! 안장에 발 거는 법도 모르는 저런 초짜들은 제가 처리하겠습니다!', 4.2],
        ["텐그리 3 '신수'", '침착하라, 신풍. 스바로그와 광익을 꺾은 부대다.', 4.0],
        ['이타노 레이', '자신감 한 번 대단하군. 누가 보면 사무라이인 줄 알겠어.', 3.8],
        ['앨런 터너', '사무라이든, 뭐든 미사일 맞으면 터지는 건 똑같지. 스트레이, 저 녀석들을 쓸어버리자!', 4.2],
        ['플라스크', '적 함재기 다수 접근 중! 놈들은… 어…', 3.2],
        ['제니 호킨스', '바다에 붙어서 날고 있는 거 안 보여!?', 3.5],
        ['박정현', '스트레이, 적기들이 선회 기동에 들어갔어! 꼬리를 잡히지 마!', 3.8],
      ],
      tengriFirstKill: [
        ['텐그리 3', '크악! 저 기동은 대체 뭐냐!? 내 뒤를… 으아악!', 3.6],
        ['플라스크', '나이스 샷, 스트레이! 적기 한 기 격추 확인! 저 괴물, 바다 위에서도 날아다니네!', 4.2],
        ["텐그리 1 '칸'", '동요하지 마라! 우리 뒤에는 무적의 함대가 버티고 있다. 사냥꾼들을 사선(死線)으로 유인하라!', 4.5],
        ['이타노 레이', '놈들이 슬슬 함대 방공망 안으로 도망치려 하는군. 저 방공망을 뚫지 못하면 함선에 접근도 못 해.', 4.5],
      ],
      fleetWarn30km: [
        ['플라스크', '경고! 스트레이, 적 함대 30km 반경 안으로 들어갔어! 적 함선들이 접근 차단용 SAM 발사 준비 전파를 쏘고 있어!', 4.8],
        ['박정현', '오히려 기회야! 만약 대레이더 미사일을 달고 왔다면, 적이 우리를 락온한 지금 전파를 역추적해서 그대로 꽂아버릴 수 있어!', 4.8],
      ],
      fleetAlert: [
        ['앨런 터너', '구축함에서 대공 미사일을 발사하기 시작했어! 사방이 불꽃놀이 판이잖아!', 4.0],
        ['플라스크', '경보! 미사일 경보! 캅카스급 구축함에서 함대공 미사일 일제 발사! 회피해, 회피!!', 4.2],
        ['박정현', '너무 많아! 단순한 대공포가 아니야, 장거리 함대공 미사일 포화망이야!', 4.0],
        ['이타노 레이', '당황하지 마라! 채프를 뿌리며 급강하해! 파도 높이까지 고도를 낮추면 미사일 시커가 빗나간다!', 4.6],
        ['앨런 터너', '우워어어! 수면과 뽀뽀할 뻔했네! 스트레이, 방금 봤어? 저 구축함부터 가라앉혀야 숨통이 트이겠어!', 4.5],
        ['제니 호킨스', '구축함 상부 구조물에 대함 미사일을 꽂아버려! 레이더를 날리면 장님이 될 거야!', 4.2],
        ['ESF 캅카스급 함장', '적기 접근! CIWS 전 포문 개방! 격추해라, 저 날파리를 당장 떨어뜨려!', 4.2],
      ],
      firstEscortSunk: [
        ['플라스크', '스트레이, 대함 미사일 히트! 캅카스급 구축함 폭발! 대공 화망이 붕괴되고 있어!', 4.2],
        ['이타노 레이', '훌륭하다, 스트레이! 바로 그거야! 고래의 호위병들을 하나씩 뜯어내!', 4.0],
        ['ESF 스푸트니크급 함장', '바보 같은 놈들! 방공순양함의 화력을 얕보지 마라! 전 대공포 최대 출력으로 일제 사격 개시!', 4.5],
        ['박정현', '저 순양함의 방공 시스템은 아직 살아있어! 접근하면 CIWS의 십자포화에 찢겨나갈 거야!', 4.2],
        ['앨런 터너', '정현이 말이 맞아. 하지만 사각지대가 있을 거야. 후방 엔진 쪽을 노려봐!', 4.2],
        ["텐그리 1 '칸'", '내 눈앞에서 우리 바다의 형제들을 침몰시키게 둘 순 없다! 나침반, 네 목숨을 거두어가겠다!', 4.5],
        ['제니 호킨스', '칸이 스트레이 뒤에 붙었어! 스트레이, 떨쳐내!', 3.5],
      ],
      cruiserSunk: [
        ['플라스크', '적 순양함 격침! 슬슬 저 녀석들도 버거울 거야! 이제 항모 주변의 주력 방공망이 무너졌어!', 4.5],
        ["텐그리 1 '칸'", '크윽… 방패가 모두 부서졌단 말인가… 하지만 텐그리의 날개는 아직 꺾이지 않았다!', 4.2],
        ['이타노 레이', '고래가 알몸을 드러냈다. 저 적 항공모함의 비행갑판을 박살 내면 출격도 착함도 끝장이다!', 4.5],
      ],
      khanKilled: [
        ["텐그리 1 '칸'", '커헉…! 텐그리의 하늘이… 불타고 있구나… 내 날개가… 바다로…!', 4.2],
        ['플라스크', '칸 격추 확인! 적 편대장이 떨어졌어! 남은 적기들 전의를 상실하고 퇴각 중이야!', 4.2],
      ],
      cvnSunk: [
        ['ESF 항모 함장', '퇴함 명령을 내려라! 침수를 막을 수 없다! 항모 전단이… 일개 편대에 괴멸당하다니…!', 4.5],
        ['제니 호킨스', '적 항공모함 침몰 시작! 해냈다! 진짜로 해상 마구간을 수족관으로 만들어버렸어!', 4.2],
        ['앨런 터너', '하하하! 대어를 낚았구만! 스트레이, 네 작살 솜씨는 세계 제일이야!', 4.0],
      ],
    },
    outro: [
      ['이타노 레이', '작전 구역 내 적 해상 및 공중 전력 전멸 확인. 훌륭한 고래 사냥이었다, 와스프 편대.'],
      ['플라스크', '적 기동함대 6척 전원 침몰 확인! 세상에, 와스프 편대가 적 항모 전단을 통째로 바다 밑으로 보내버렸어!'],
      ['래리 해링턴', '축배를 들기엔 이르다. 함대를 잃은 ESF 사령부가 보복으로 주력 공중기동특전편대를 우리 7번 훈련소 본진으로 총출격시켰다는군! 즉시 기지로 귀환해 비상 철수를 준비한다!'],
    ],
  },

  // ==================== MISSION 4: 비상 탈출 (샤힌 편대 교전 -> 퇴각 -> 엔터프라이즈 합류) ====================
  4: {
    title: '미션 4. 비상 탈출',
    subtitle: '시각: 0535. 태평양 조약기구군 7번 비행 훈련소 상공',
    intro: [
      ['나래이션', '시각: 0530. 태평양 조약기구군 7번 비행 훈련소'],
      ['래리 해링턴', '상황 보고해!'],
      ['앨런 터너', '좋은 아침입니다, 교관님. 저희 기지가 저 자식들의 아침밥이 되고 있지 뭡니까!'],
      ['래리 해링턴', '이런 빌어먹을! 저 놈들은 이 기지를 지도에서 지워버릴 심산이야!'],
      ['제니 호킨스', '으윽, 나 제대로 자지도 못했는데…'],
      ['박정현', '어쩌지? 이대로 모두 죽고 말 거야…'],
      ['래리 해링턴', '죽기는! 우리는 모두 살아남을 거다. 스트레이, 당장 격납고로 뛰어가. 정비병이 쓸만한 기체를 준비해 뒀을 거다.'],
      ['앨런 터너', '이건 위대한 탈출이 될 거야. 자, 저 놈들을 뚫고 열심히 도망쳐보자고!'],
    ],
    ingame: {
      start: [
        ['앨런 터너', '자, 스트레이. 이건 소탕 작전이 아니야. 저 놈들이 이 기지를 박살내도, 우리가 안전하게 탈출하면 임무 성공이지.', 4.4],
        ['앨런 터너', '하지만, 네가 저 녀석들에게 화가 많이 났다면…뭐, 몇 놈 정도는 데리고 가도 좋아. 선택은 네 몫이라고 친구.', 4.4],
        ['박정현', '교관님은…', 2.2],
        ['래리 해링턴', '설마, 지하 벙커에 숨었다가 벙커 버스터를 맞아 폭사했다는 상상을 하기라도 했나?', 4.0],
        ['래리 해링턴', '제기랄, 이 V-22는 승차감이 정말 구리군. 해병대 놈들은 이런 딱딱한 시트를 쓰나?', 4.0],
        ['리틀 구스 원', '아쉽게도, 푹신한 시트와 와인이 있는 퍼스트 클래스는 없습니다 고객님.', 3.8],
        ['래리 해링턴', '스트레이. 보다시피 나는 열심히 도망가는 중이다. 나도 네 녀석과 날고 싶지만, 군의관이 한 번만 더 전투기에 타면 내 폐가 망가질거라고 해서.', 4.8],
        ['래리 해링턴', '다행스럽게도, 전략 사령부가 또 플라스크를 비상 출격시켰다. 이번에도 잘 맞춰보도록.', 4.2],
        ['플라스크', '아아, 또 나야, 콜사인 플라스크! 지난 니힐루스 해역 때보다 상황이 훨씬 안 좋아… 아주 나빠.', 4.2],
        ['앨런 터너', '설마 3억 짜리 레이더랑 13개의 머리를 가지고 줄 수 있는 정보가 그것 뿐이라는 말은 하지 않겠지?', 4.2],
        ['플라스크', '조용히 좀 해봐! 나 원래 비번이었는데 또 너희 때문에 긴급 출격 걸렸단 말이야!', 4.0],
        ['플라스크', '어쨌든, 와스프 2. 네 HMD에 탈출 포인트를 표시해뒀어. 거기까지 가면…그러니까…아군이 도와줄거야.', 4.4],
        ['플라스크', '그리고 적의 숫자는…IFF가 있는데 이런 귀찮은 건 왜 알려줘야 하는거야…', 3.8],
        ['제니 호킨스', '레이더 밖에 있는 적도 IFF로 잡아낼 수는 없잖아!', 3.2],
        ['플라스크', '너희 레이더에 안 잡히는 적을 뭐하러 신경쓰는데?', 3.2],
        ['박정현', '그야, 최대한 먼 거리에 있는 적의 존재까지 알고 있어야 위험에 대응할 수 있…', 3.8],
        ['플라스크', '아아, 그런 소리는 됐어. 뭐가 됐든 저 대단한 파일럿이 어떻게든 할 거 아니야?', 3.8],
        ['플라스크', '그럼 난 마실 것좀 가져올게. 목이 마르면 집중력이 떨어지거든.', 3.6],
        ['앨런 터너', '…저 인간은 매번 출격할 때마다 저러네.', 2.8],
        ['제니 호킨스', '지난 해상전 때보다 더 정신없어 보이는데? 스트레이, 미사일 한 발 스쳐보면 정신을 차리지 않을까?', 4.2],
        ['박정현', '아무리 그래도 아군을 격추해버리면 안돼…', 3.0],
        ['플라스크', 'ㅁ, 뭐야? 누구 격추됐어? 아니면 누가 격추했어? 뭐 놓치면 선배가 반성문 써오라고 한단 말이야!', 4.2],
        ['앨런 터너', '아무도 격추 안 됐고 격추 안 했으니까 댁은 레이더나 잘 보셔…', 3.6],
        ['플라스크', '휴…와스프 2, 접근하는 적기가 있어. 어림잡아 한…다섯 기?', 3.6],
        ['앨런 터너', "'어림 잡아'?", 2.2],
        ['플라스크', '항적이 겹쳐서 안 보이는 걸 어떡하라고!', 3.2],
        ['제니 호킨스', '…항적이 겹친다고?', 2.4],
        ['???', '알라의 이름으로 죽어라!!', 2.8],
        ['플라스크', '깜짝이야! 놈들이 통신을 걸어왔어! 여긴 오픈 채널로 소리지르는 게 유행이냐!?', 4.0],
        ['샤힌 편대장', '저 녀석들의 신이 도운 것이 분명하다. 그렇지 않으면 저 기지에서 무언가가 뜬다는 것은 불가능해.', 4.4],
        ['앨런 터너', '저 녀석들은…', 2.2],
        ['샤힌 편대장', '바르샤바 합중국 연맹군, 제9 공중기동특전편대. 샤힌이다.', 3.6],
        ['샤힌 편대장', '신 께서 함께하시는 우리 군대에 맞서는 자, 곱절로 보복당하리라!', 4.0],
        ['앨런 터너', '빌어먹을, 저 표식을 잊을리가 없지. 저 광신도들이랑 싸워서 이긴 파일럿은 없어! 스트레이, 도망쳐!', 4.4],
        ['플라스크', '무슨 소리야? 도망치면 저 녀석들에게 꼬리를 잡히게 되잖아. 맞서 싸워야지!', 3.8],
        ['제니 호킨스', '싸우든 도망치든 뭐든 좋으니까 죽지 마, 스트레이!', 3.6],
      ],
      retreat: [
        ['샤힌 3', '아, 안 돼… 여기서 죽을 순 없어…!', 3.2],
        ['샤힌 4', '멍청하긴, 우린 천국에 가는 거다! 알라 후…! 아크바르!! [잡음]', 3.8],
        ['샤힌 편대장', '그렇군, 신은 저쪽의 편이었나… 하지만 나는 죽지 않는다. 네가 하늘에 오를 때마다 저주해주마, 악마의 파일럿…', 4.8],
        ['플라스크', '레이더의 적 본대 반응 소멸… 이게 진짜야? 정말 저 녀석들을 다 해치웠다고!?', 4.2],
        ['앨런 터너', '네가… 네가 해냈어, 스트레이! 젠장할, 넌 우리들의 영웅이야!', 4.0],
        ['플라스크', '잠깐! 후방 20km에서 적 추격기 4기가 따라붙고 있어! 서쪽 노란색 [RETREAT] 탈출 포인트까지 전속력으로 이탈해! 거기까지 가면 엔터프라이즈 함대기가 도와줄 거야!', 5.2],
      ],
      landing: [
        ['이타노 레이', '거기, PTO군 파일럿. 이쪽은 제3 연합 기동함대 소속 PTOS 엔터프라이즈의 이타노 레이야. 나이트 편대를 이끌고 직접 마중 나왔지.', 5.0],
        ['앨런 터너', '이 목소리는… 이타노, 직접 날아온 거야?', 3.5],
        ['이타노 레이', '얼씨구, 터너 군. 임관하고 나니까 나에 대한 존경이 좀 옅어졌나 봐? 솔직히 파라레스큐가 출격 준비를 하고 있었는데, 샤힌 본대를 다 쓸어버리고 탈출하다니 대단한 업적을 세웠군.', 5.5],
        ['이타노 레이', '추격기는 우리 나이트 편대가 물렸다. 안전한 전방 비행장까지 인도했으니 연료가 바닥나기 전에 기어를 내리고 착륙해! 그다음은 엔터프라이즈 본함으로 모시지.', 5.5],
        ['래리 해링턴', '와스프 2, 침착하게 활주로로 접근해라. 강하율을 줄이고 속도를 너무 올리지 마라. 천천히 기어를 내리고 접지하도록!', 5.0],
      ],
    },
    outro: [
      ['래리 해링턴', '됐다. 나름대로 버터 랜딩이군. 딱딱하게 얼어붙은 버터지만 말이야.'],
      ['이타노 레이', '나이트 편대로 데려가고 싶을 정도의 재능이야, 스트레이. 이제 우리 항공모함 엔터프라이즈로 이동해서 많은 얘기를 나눠보자고.'],
      ['앨런 터너', '수고했어, 스트레이. 돌아가면, 아무래도 잠잘 시간은 많이 없겠네.'],
      ['래리 해링턴', '스트레이… 이제 평범한 초짜의 수준은 넘어섰군.'],
    ],
  },

  
  // ==================== MISSION 4.5: 미션 [CLASSIFIED] (히든 미션) ====================
  4.5: {
    title: '미션 [CLASSIFIED]',
    subtitle: '[PTO군 정보부 1급 기밀]',
    intro: [
      ['나래이션', '시각: [][][][]. 위치: [][][][][][][][]'],
      ['미하이 폴크', '감청 차단.'],
      ['TCAS Gen.4 Argon', '외부 신호 차단. 사운드 캔슬링 온. 외부 환경 차단 완료.'],
      ['미하이 폴크', '반갑다, 슈퍼 루키. 콜사인이 스트레이라고 했나? 난 PTO군 전략 사령부의 미하이 폴크다. 가명이니 전쟁이 끝난 뒤에 찾을 생각은 접도록.'],
      ['미하이 폴크', '간단히 말하지. 정보부가 너의 잠재력과 능력을 진작에 알아봤고, 극비 명령서를 전달했다.'],
      ['미하이 폴크', '즉 극비 임무라는 것이다. 앞으로의 내용을 함부로 유출한다면, 태평양 조약기구군 전시 군법 16조에 따라 즉결 처분될 수 있다는 사실을 기억하도록.'],
      ['로버트 반 데르소', '이 배의 책임자인 나에게도 짐을 지우려는 심산인가.'],
      ['미하이 폴크', '데르소 대령. 네가 이 일에 왈가왈부할 권한 따위는 없다는 걸 잘 알텐데.'],
      ['미하이 폴크', '작전 자체는 복잡하지 않다. 우리의 목표는 멀지 않은 곳에 있는 블랙 마운틴 분지다. 유라시아 놈들의 핵심 병참이 있는 곳이지.'],
      ['로버트 반 데르소', '군수공장 노동자, 군인 가족, 그 외 나머지까지. 수백이 넘는 민간인이 있는 거주 구역이기도 하고.'],
      ['미하이 폴크', '전략 사령부는 ESF군에 치명적인 타격을 가하기 위해 이번 작전을 계획했다. 얼마든지 실행할 수 있었지만, 임무를 맡을 적임자가 없었다고 하더군.'],
      ['미하이 폴크', '이번 작전에는 항공수송사령부가 특별히 조달한 F-35C가 사용될 것이다. 작전이 끝나면 바로 반납해야하니 되도록 손상을 입히지 말도록.'],
      ['미하이 폴크', '네가 극비 명령 수행을 수락한 후, 얼마 지나지 않아 이 함선의 격납고에 들어왔다. 지금 B61을 탑재하고 대기중이지.'],
      ['로버트 반 데르소', '뭐? 핵무기를 사용한단 말인가? 제기랄, 전략 사령부의 똥별들이 단단히 미쳤나보군! 도대체 어떤 개자식이 이런 작전을 계획하고…윽…!'],
      ['미하이 폴크', '말단 놈들은 폭력을 써야 알아먹는다니까.'],
      ['미하이 폴크', '스트레이. 네가 극비 명령서를 열람하고 10초가 지난 시점부터, 이미 이 작전은 취소할 수 없다.'],
      ['미하이 폴크', '적의 레이더 망을 피해 목표 지점에 폭탄을 떨어뜨리면 끝이다. 설마 어렵다는 이야기는 하지 않겠지.'],
      ['미하이 폴크', '시간을 너무 많이 지체했군. 작전을 시작하지.'],
    ],
    ingame: {
      start: [
        ['미하이 폴크', '외롭나, 스트레이? 넌 지금 혼자니까 당연하겠지.', 4.0],
        ['미하이 폴크', '너의 옆에는 아무도 없다. 심지어 저혈당증을 앓는 초짜 작전통제관마저도.', 4.4],
        ['미하이 폴크', '이번 임무에서 전사하면, 넌 혼자 죽는다. 네 동료들은 침묵을 지시받고, 너의 존재는 조용히 묻히겠지.', 4.8],
        ['미하이 폴크', '실수할 생각은 버려라. 레이더 망을 통과하기 전까지 무선 침묵을 유지하도록.', 4.4],
        ['ESF 레이더 사이트', '마르코프. 또 그 망할 가위바위보 하고있냐?', 3.4],
        ['ESF SAM 사이트', '피곤하니까 말 걸지마 첸. 빨리 근무시간이 끝났으면 좋겠어.', 3.8],
        ['ESF 레이더 사이트', '퇴근해봤자 네가 술 먹고 노름하는거 말고 달리 하는 게 있냐?', 3.8],
        ['ESF SAM1 사이트', '너 이새끼, 너 지금 포인트 크산티페지? 내가 니 뒷구멍에 미사일을 처박아버리겠ㅇ…', 4.2],
        ['ESF 지휘관', '이 머저리들이, 경계중에 통신으로 뭐 하는거야?', 3.5],
        ['ESF 방공병들', '죄송함다!', 2.5],
      ],
      detected1: [
        ['ESF 레이더 사이트', '밴딧! 적기 발견!', 3.0],
        ['ESF 방공망 관제소', '비상! 블랙 마운틴 섹터에 침입기 포착! 활주로의 F-16V 대기 편대 4기, 즉시 스크램블하라! 전 포대 발사수를 2배로 올려!', 4.8],
        ['미하이 폴크', '[비화 채널] 젠장, 레이더망에 걸렸군. 너에겐 자위용 무장이 없다. 교전하려 하지 말고 지형 뒤로 숨어라, 스트레이.', 4.5],
      ],
      detectedF15EX: [
        ['ESF 방공망 관제소', '침입기가 아직 구역 내에 있다! 본대 F-15EX 8기는 즉시 이륙하라! 매 분마다 F-16C 추격대를 추가로 내보내라!', 4.8],
      ],
      palStart: [
        ['미하이 폴크', '[비화 채널] 목표 38km 반경 진입 확인. 35자리 신관 해제 코드를 하달한다. 기체 조종간을 중립으로 놓은 상태에서 코드를 입력하라.', 5.0],
      ],
      palFail1: [
        ['미하이 폴크', '[비화 채널] 신관 인증 실패(1/3). 암호화 펄스 누출로 적 레이더망의 감도가 올라갔다. 침착하게 새 코드를 입력해라.', 4.8],
      ],
      palFail2: [
        ['미하이 폴크', '[비화 채널] 두 번째 인증 실패다(2/3). 한 번만 더 실패하면 B61의 안전장치가 영구 잠금되어 작전을 포기해야 한다. 똑바로 입력해라.', 5.0],
      ],
      palLockout: [
        ['미하이 폴크', '[비화 채널] 3회 인증 실패로 B61 안전장치가 영구 잠금되었다. 즉시 기수를 돌려 남쪽 엔터프라이즈로 복귀하라.', 5.0],
      ],
      palArmed: [
        ['미하이 폴크', '[비화 채널] 35자리 코드 인증 완료 — B61 신관 활성화! 35초 이내에 목표 지점에 투하하지 않으면 신관이 다시 잠긴다. 서둘러라.', 5.0],
      ],
      bombDropped: [
        ['미하이 폴크', '[비화 채널] B61 투하 확인! 기폭까지 14초다. 폭발에 휘말려 기체를 망가뜨리지 말고 당장 기수를 남쪽으로 돌려 반경 6km 바깥으로 전속력 이탈해라!!', 5.2],
      ],
      nukeDetonated: [
        ['ESF 후방기지 통신', '무, 무슨 빛이야—?! 사령부! 블랙 마운틴 군수기지 중심부에 강한 빛이— [강한 전자기 잡음과 함께 신호 소멸]', 4.8],
        ['ESF 서부군구 사령부', '응답하라, 블랙 마운틴! 제3보급창! …세상에, 기지 반경 수 킬로미터가 통째로 증발했다… 거긴 군인가족 거주구도 있었단 말이다!!', 5.5],
        ['ESF 전략사령부', '…전 전선이 무너진다. 재래식 전력만으로는 더 이상 PTO를 막을 수 없다. 콘스탄틴 편대에 전하라… 최종 보복 수단의 봉인을 해제한다…!', 5.8],
        ['미하이 폴크', '[비화 채널] …탄착 및 목표 완전 소멸 확인. 이걸로 유라시아군의 병참선은 끝장났다. 남쪽 엔터프라이즈 갑판으로 조용히 귀환해 착함하도록.', 5.2],
      ],
    },
    outro: [
      ['나래이션', '시각: [][][][]. 항공모함 PTOS 엔터프라이즈 — 격납고 갑판'],
      ['미하이 폴크', '…수고했다, 스트레이. 기체는 항공수송사령부가 회수했고 네 블랙박스와 비행 기록은 방금 정보부 요원들이 모두 초기화했다.'],
      ['미하이 폴크', '오늘 밤 네가 어디에 다녀왔는지는 존재하지 않는 일이다. 태평양 조약기구군 전시 군법 16조를 잊지 말도록.'],
      ['나래이션', '그리고 몇 시간 뒤, 보복에 눈이 먼 유라시아 전략사령부가 최후의 탄도미사일 사일로를 가동하면서… 전쟁의 마지막 장이 열리게 된다.'],
    ],
  },

  // ==================== MISSION 5: 하늘의 영웅 (협곡 저공 침투 & 에이스 분기) ====================
  5: {
    title: '미션 5. 하늘의 영웅',
    subtitle: '시각: 2020. PTO군 항공모함 PTOS 엔터프라이즈 갑판',
    intro: [
      ['나래이션', '시각: 2020. PTO군 항공모함 PTOS 엔터프라이즈'],
      ['래리 해링턴', '간단히 설명해주지. 대형… 아니, 초대형 사건이 터졌다.'],
      ['래리 해링턴', '간밤 01시 20분, ESF 전략폭격사령부가 우리 군민 겸용 국제공항을 잿더미로 만든 데 이어 양측의 보복전이 임계점을 넘었다. 결국 ESF군이 전략탄도미사일 사일로까지 열어젖힌 정황이 포착됐다.'],
      ['앨런 터너', '뉴욕, 토론토, 시드니, 런던, 서울, 도쿄… 그 모든 곳이 쑥대밭이 될 겁니다. 저 녀석들은 지금 이 전쟁을 끝낼 심산이에요!'],
      ['제니 호킨스', '그것도 우리가 지는 쪽으로 말이야. 그런 건 절대 안 돼!'],
      ['래리 해링턴', '스트레이. 전략사령부는 네 공적을 모두 인정했다. 이번 임무의 적임자로 너를 선정했어. 쉽지 않은 임무가 될 거다. 하지만 모두가 너를 믿고 있다.'],
      ['래리 해링턴', '간단하게 설명하지. 이번 임무는 저공 침투, 그리고 정밀 타격이다. 놈들이 대공 레이더를 빼곡히 깔아둬서 협곡을 통과할 수밖에 없다.'],
      ['래리 해링턴', '고도가 너무 높아지면 대공 레이더가 너를 찾아낼 거다. 협곡 돌파에 성공하면 탄도미사일 기지에 정밀 타격을 가한다.'],
      ['래리 해링턴', '주변에는 아군 기갑 전력이 포진해 있다. 오폭에 주의하여 목표를 타격하도록.'],
      ['래리 해링턴', '이번 작전에는 너 혼자 참여한다. 와스프 편대의 나머지는 작전 지역 밖에서 엄호와 적기 유인을 맡는다. 나이트 편대가 지원할 거다.'],
      ['앨런 터너', '외로운 싸움이 되겠군. 내 윙맨의 빈자리가 꽤 크겠는데. 스트레이. 사냥 잘해. 그리고… 죽지 말라고, 친구. 이 전쟁이 끝나면, 축하 파티의 주인공이 되어야지.'],
    ],
    ingame: {
      start: [
        ['앨런 터너', '있잖아, 스트레이. 나가기 전에 할 말이 있어. 네 꼬리날개의 그거, 마음에 들어? 호킨스가 그려줬어.', 4.5],
        ['제니 호킨스', '그 나침반 모양은, 네가 가는 곳이 곧 길이라는 뜻이야. 넌 길을 만드는 파일럿이니까!', 4.2],
        ['앨런 터너', '그래. 남이 만든 길을 따라가지 않지. 공기의 흐름을 읽는 파일럿. 넌 누가 뭐래도 진정한 에이스야, 스트레이.', 4.5],
        ['박정현', '부탁할게, 스트레이. 이 전쟁을… 막아줘.', 3.6],
        ['앨런 터너', '자, 항모 이함은 처음이지? 걱정하지 마. 그냥… 어… 롤러코스터 탄다고 생각해.', 4.2],
        ['이타노 레이', '좋아, 제군들. 우리 나이트 편대는 불사신이다. 저 나침반을 따라가면 우린 이길 수 있어.', 4.2],
        ["나이트 3 '라이트닝'", '저게 그 괴물 신입이란 말이지? 하핫, 나도 저 녀석이랑 싸워보고 싶어!', 3.8],
        ["나이트 4 '랩터'", '너도 저 파일럿은 버거울걸, 라이트닝.', 3.4],
        ['이타노 레이', '스트레이. 뭘 해야 할지 알겠지? 길을 열어줘!', 3.6],
      ],
      canyonAlpha: [
        ['플라스크', '스트레이, 포인트 알파에 도달. 저대로 절벽에 부딪히면 이제…', 3.8],
        ['앨런 터너', '불길한 소리 할 거면 가서 음료수나 따시지!', 3.4],
        ['플라스크', '걱정하는 거야! 진짜 무슨 말을 해도 난리냐…', 3.4],
        ['제니 호킨스', '걱정할 필요가 뭐가 있어? 스트레이잖아!', 3.2],
        ['박정현', '응. 스트레이가 길을 열어줄 거야!', 3.2],
      ],
      canyonBeta: [
        ['플라스크', '스트레이, 방금 포인트 베타를 통과했어. 저 녀석, 정말 길을 열고 있잖아…', 4.2],
        ["나이트 3 '라이트닝'", 'FOX-3! FOX-3! 아 좀 죽어 진짜!', 3.4],
        ["나이트 4 '랩터'", '라이트닝, 이 멍청아. 채프를 뿌릴 때 미사일을 쏘면 어떡해?', 3.8],
        ['앨런 터너', '봤지, 스트레이? 다들 자기 자리에서 잘 싸우고 있어. 네가 열어준 길을 따라가고 있다고. 네가 가는 길이 곧 길이야. 자, 밟아! 애프터버너로!', 5.0],
      ],
      canyonTheta: [
        ['플라스크', '헉, 허억… 스트레이, 들려? 곧 포인트 세타야! 이제 곧 놈들의 미사일 사일로가 보일 거라고! 흐억… 허억…', 4.5],
        ['앨런 터너', '플라스크? 괜찮아?', 2.5],
        ['플라스크', '살짝 긴장한 것뿐이야… 포인트 세타 도달! 스트레이, 폭격 지점까지 ETA… 아무튼 가까워!', 4.2],
        ['앨런 터너', '날려버려!!', 2.8],
      ],
      siloDestroyed: [
        ['플라스크', '스트레이, Bombs Away! 피해 판정은…', 3.2],
        ['앨런 터너', '…굿 킬, 굿 킬! 스트레이가 해냈어!', 3.0],
        ['제니 호킨스', '좋았어! 끼얏호우!!', 2.6],
        ['박정현', '스트레이!', 2.2],
        ['플라스크', '휴우… 이제야 아껴뒀던 에너지 드링크를 딸 수 있겠네…', 3.4],
        ['앨런 터너', '요즘 AWACS기는 냉장고도 들여놓는 거냐?', 3.0],
        ['플라스크', '말했잖아, 배가 고프면 집중력이 떨어진다고. 당분을 보충하려면 음료수가 적절하지.', 3.6],
        ['앨런 터너', '여전하군… 스트레이. 이제 집으로 돌아와. 훈장 수여식에서 어떤 말을 할지 같이 정해보자고.', 3.8],
      ],
      retreat1: [
        ['플라스크', '잠깐, 정현! 네 정면에서… 으아악, 조심해!', 3.2],
        ['유리 칼리모프', '적 기체 확인. 나침반 놈의 편대원이다.', 3.2],
        ['콘스탄틴 2', '저 한 기가 탄도미사일을 모두 무력화했단 말인가?', 3.2],
        ['유리 칼리모프', '한 기가 아니다. 저 기체의 파일럿은 1개 비행단을 능가하는 실력을 가지고 있다고 들었다.', 3.8],
        ['앨런 터너', '저 목소리는…', 2.4],
        ['제니 호킨스', '난민 캠프에서 본 것 같아! 분명 딸을 돌보고 있다고 했는데!', 3.4],
        ['유리 칼리모프', '내 딸… 레지나는, 너희 공군의 핵폭격에 죽었다. 이 전쟁은 그런 것이다. 몇 개의 전선에서 승기를 잡아도, 결국 누군가가 죽는 건 달라지지 않아.', 4.5],
        ['플라스크', '뭐? 핵폭격? 그게 무슨 소리야?', 3.0],
        ['유리 칼리모프', '아아.. 모르겠는가?', 2.0],
        ['박정현', '하지만 그 전쟁은 너희들… ESF가 먼저 시작한 거잖아!', 3.2],
        ['유리 칼리모프', 'PTO의 병사들은 모를 것이다. 우리 유라시아가 무엇을 위해 이 투쟁을 이어가는지. 너와 결착을 내겠다, 나침반. 전쟁에서 지더라도, 이곳에서는 이긴다.', 4.6],
        ['앨런 터너', '스트레이, 겁먹지 마. 지금까지 그랬던 것처럼, 저 녀석들도 해치워!', 3.8],
      ],
      retreat2: [
        ['플라스크', '스트레이, 레이더에 보이는 항적이 절반 정도 줄었어! 저 녀석들은 무적이 아니라고!', 3.6],
        ['콘스탄틴 5', '죄송합니다, 편대장님… 사샤의 원수를…! [잡음]', 3.0],
        ['유리 칼리모프', '안드레이… 너의 아들은 레지나와 좋은 친구였지. 편히 쉬어라. 나침반은 내가 잡겠다.', 3.8],
        ['플라스크', '스플래시 원! 녀석은…', 2.8],
        ['유리 칼리모프', '들리나, 나침반… 넌 우리 콘스탄틴 편대를 모두 격추했다. 유라시아의 마지막 날개가 꺾인 셈이지.', 3.8],
        ['유리 칼리모프', '하지만, 전쟁은 끝나지 않는다… ESF군은 아직 상당한 전력이 남아있다. 이제 겨우 서부 군구의 병력을 소진했을 뿐. 아직 우리는…', 4.2],
        ['박정현', '정신 좀 차려!!', 2.4],
        ['제니 호킨스', '정현…?', 2.2],
        ['박정현', '누군가가 죽는 건 달라지지 않는다고 했잖아! 그런데도 전쟁을… 레지나를 죽게 만든 전쟁을 계속할 셈이야!?', 4.0],
      ],
      retreat3: [
        ['유리 칼리모프', '…레지나… 내가 어리석었군. 이 전쟁이 계속될수록… 누군가는 또 한 명의 레지나를 죽게 만든다…', 4.0],
        ['유리 칼리모프', '나침반… 내 말은 틀렸다. 동부 군구의 병력은 예비대에 불과하다. 그것도 훈련이 부족한 후방 부대지…', 3.8],
        ['유리 칼리모프', '그리고 우리에게는 네가 없다. 유라시아군이 곧 항복하길 바라지… 레지나… 금방 따라가마… [잡음]', 4.0],
        ['플라스크', '…콘스탄틴 1, 격추…', 2.6],
        ['앨런 터너', '젠장… 수고했어, 스트레이. 이제 다 끝났어.', 3.2],
      ],
      retreat4_su57: [
        ['UNKNOWN', 'TACCOM. 콘스탄틴 편대의 전원 무력화를 확인.', 3.0],
        ['ESF TACCOM', '프로젝트 폭스트롯을 시행한다. 작전 코드를 입력하도록.', 3.0],
        ['UNKNOWN', '작전 코드는… 줄루, 에코, 로미오, 오스카.', 3.2],
        ['UNKNOWN', "…It's time.", 2.6],
      ],
      retreat4_su35: [
        ['UNKNOWN', '콘스탄틴은 실패했고, 미사일 발사는 저지당했다. 뭐, 완전히 실패군.', 3.4],
        ['ESF TACCOM', '계약은 이행하지 않는 건가?', 2.6],
        ['UNKNOWN', '아니. 오히려 계약금을 깎아주고 싶을 정도다. 재미있어, 이 상황…', 3.4],
      ],
      retreat4_f22: [
        ['UNKNOWN', '사령부. ESF군 편대의 무력화를 확인했다.', 3.0],
        ['PTO TACCOM?', '피해 판정 보고.', 2.4],
        ['UNKNOWN', '아군 피해가 적지 않다. 대부분은… 오사로 인한 것이다.', 3.2],
        ['PTO TACCOM?', '집행이 필요하겠군. 진행하라, 커미사르 리더.', 3.0],
        ['커미사르 리더', '라저.', 2.2],
      ],
      aceSpawn_su57: [
        ['플라스크', '어, 어어…? 미사일 발사 확인! R-36 타입 ICBM이야! 예상 착탄 지점은… 진해..?', 4.0],
        ['앨런 터너', 'PTO군의 아시아 사령부가 있는 곳이야. 제기랄, 저 녀석들은 우리의 손발을 자를 셈이야!', 3.8],
        ['박정현', '거기에는 우리 가족들이 있어!!', 2.8],
        ['플라스크', '진정, 진정해. 우리 아직 안 끝났어! 스트레이, 데이터 링크 신호가 감지되고 있어. 방금 나타난 적기가 미사일을 이끌고 있는 거야. 놈들의 길을 닫아버려!', 4.8],
        ['앨런 터너', '이번에는 대체 어떤 놈이야? 기종이 뭐냐고!', 3.0],
        ['플라스크', '레이더에 잘 안 잡혀. 5세대기야! 저건…', 2.8],
        ['이타노 레이', 'Su-57… 설마…! 하야세, 너냐!', 3.0],
        ['하야세 히카리', '…', 2.0],
        ['앨런 터너', '이타노, 아는 녀석이야?', 2.5],
        ['이타노 레이', '알고 말고. 원래는 내 전우였으니까. 아프리카에서 죽은 줄 알았는데, 설마 저쪽에 붙었을 줄은… 스트레이, 저 녀석을 막아줘. 지금 자기가 뭘 하는지도 모를 거야.', 4.8],
        ['앨런 터너', '따라가지도 못하겠어. 제기랄, 대체 뭐 하는 녀석이야!', 3.2],
        ['박정현', 'Su-57에는 추력편향노즐이 있어. 저건… 공기역학을 무시하는 괴물이야!', 3.6],
        ['이타노 레이', '아니. 스트레이는… 저 녀석을 따라잡고 있어.', 3.2],
        ['제니 호킨스', '스트레이가 길을 열고 있어!', 3.0],
      ],
      aceHit_su57: [
        ['하야세 히카리', '크윽, 허억…!', 2.5],
        ['플라스크', '스트레이, Su-57에 명중!', 2.8],
        ['앨런 터너', '좋았어! 저 녀석도 역시 무적이 아니군!', 3.2],
        ['제니 호킨스', '이 기세로 몰아붙이는 거야!', 3.0],
      ],
      aceLow_su57: [
        ['플라스크', '스트레이! 놈의 기체에서 연기가 나!', 3.2],
        ['하야세 히카리', '흡… 하아… 아직…', 2.8],
        ['이타노 레이', '그만 포기해, 하야세! 젠장. 저 녀석 우리 말을 들을 순 있는 거야?', 3.8],
        ['플라스크', '발신 전용으로 해두기라도 했나 보지! 스트레이. 말을 들을 생각이 없다면 그냥 떨어뜨려!', 4.2],
      ],
      icbm120: [
        ['플라스크', '스트레이! R-36 ICBM 대기권 재진입까지 앞으로 2분 남았어! 그 안에 Su-57을 격추해서 데이터링크를 끊어야 해!', 4.2],
      ],
      icbm90: [
        ['플라스크', 'ICBM 재진입까지 1분 30초! 탄두가 대기권 상층부에 진입하기 시작했어! 서둘러, 스트레이!', 4.0],
      ],
      icbm60: [
        ['플라스크', '남은 시간 1분! 60초 뒤면 아군 사령부 상공으로 탄두가 떨어진다고! 지금 끝내야 해!', 4.0],
      ],
      icbm30: [
        ['플라스크', '재진입까지 30초!! 더 이상 시간이 없어! 제발 맞춰, 스트레이!!', 3.6],
      ],
      icbm10: [
        ['플라스크', '10초 전! 9, 8… 아, 안 돼… 탄두가 이미 종말 낙하 단계에 들어갔어…!', 3.6],
      ],
      icbm0: [
        ['플라스크', '아… 안 돼… R-36 탄두 대기권 재진입 확인!! 아군 사령부 상공… 피할 수가 없어—!! [신호 두절]', 4.8],
      ],
      aceSpawn_su35: [
        ['플라스크', '레이더에 뭔가 잡혔어! 새로운 적기야!', 3.0],
        ['UNKNOWN', '저게 그 나침반인가… 나 같은 용병꾼이랑은 다른 기류가 느껴지는데. 그런데 너… 감히 내 새하얗고 깨끗한 시트로 정돈한 침대 위에 흙발로 올라왔겠다!!', 4.6],
        ['플라스크', 'Su-35S의 항적 확인! 저 자식, 단단히 미쳤어… 스트레이! 조심해!', 3.5],
        ['아돌프 헤클러', '나는 유니콘 1. 지나가던 용병이다. 원래는 이곳을 지키는 게 계약이었지만… 네놈이 망쳤어. 그러니 네 기체를 가져가서 만회해야겠다! 이건 백만 루블짜리 계약이라고!', 4.8],
        ['제니 호킨스', '저 녀석, 움직이는 걸 보니까 목숨이 안 아까운가 봐! 아니, 죽고 싶어 환장한 것 같은데!?', 3.6],
        ['아돌프 헤클러', '으하하하하! 들이받아서라도 격추해야 계약 성립이니까!', 3.2],
        ['박정현', '움직임을 못 따라가겠어… 중력의 영향을 전혀 받지 않는 것 같아…!', 3.4],
        ['앨런 터너', '하지만 스트레이는 따라가고 있어. 자, 스트레이! 저 녀석에게 혼쭐을 내줘!', 3.6],
      ],
      aceHit_su35: [
        ['플라스크', '스트레이, 적기에 명중! 저 녀석도 이제 힘이 빠지나 본데!', 3.5],
        ['아돌프 헤클러', '내 기체가… 조약 전쟁 내내 흠집 한 번 나지 않았던 내 기체가… 피탄당했다고…? 나침반, 네놈이 내 커리어에 먹칠을 했겠다!!', 4.8],
        ['제니 호킨스', '화낼수록 불리한 싸움이야! 스트레이! 저 녀석을 해치워줘!', 3.5],
      ],
      aceLow_su35: [
        ['플라스크', '저 녀석, 움직임이 흔들리고 있어. 조금만 더 있으면 이제 끝이야!', 3.6],
        ['아돌프 헤클러', '모르겠나? 모르겠나!? 이건 엘레강스한 내 계획의 일부다! 그 기체의 콕핏에서 불타 죽어라!', 4.2],
        ['제니 호킨스', '말 하나하나가 무섭네 진짜!', 2.8],
        ['앨런 터너', '미친 자식의 헛소리일 뿐이야. 스트레이, 이대로 저 녀석을 격추해버려!', 3.8],
      ],
      aceSpawn_f22: [
        ['플라스크', '스트레이, 조심해! 미사일이다!', 3.0],
        ['박정현', '잠깐! 우린 같은 PTO군이잖아!', 2.8],
        ['커미사르 리더', '스트레이, 그리고 와스프 편대. 너희는 아군 사살 혐의로 군법 회의에 회부되었다. 그리고 판결은… 전원, 처형이다.', 4.4],
        ['커미사르 리더', '얌전히 저항을 멈춰라. 사출좌석에 매달린 채로 죽고 싶지 않다면 말이야.', 3.6],
        ['앨런 터너', '단단히 미쳤군, 우리 변호사는 어디 있는 거야? 당장 항소하겠어!', 3.4],
        ['플라스크', '전시 상황의 군사 재판은 단심제인 거 알아?', 3.0],
        ['박정현', '사형은 예외거든!? 괜찮을 거야, 앨런. 우리에게는 최고의 변호사, 스트레이가 있어! 스트레이, 우리를 변호해 줘!', 4.4],
        ['앨런 터너', '재미있는데. 그럼 나는 암람 씨를 증인으로 신청하지!', 3.2],
        ['커미사르 리더', '싸울 생각이라면 피하지 않겠다.', 2.8],
        ['플라스크', '놈의 기체가 레이더에 안 잡혀! 대체 뭘 타고 있는 거야?', 3.2],
        ['제니 호킨스', '보인다! 으앗, F-22A야! 우릴 죽이려고 작정했나 봐!', 3.4],
        ['앨런 터너', '놈이 방금 수직으로 상승했어! 제기랄, 저게 물리적으로 가능한 거야?', 3.4],
        ['박정현', '랩터의 추력 대비 중량비는 1을 넘으니까! 하지만 묘기일 뿐이야. 스트레이는 이길 수 있어!', 4.0],
      ],
      aceHit_f22: [
        ['플라스크', '이의 있음!', 2.5],
        ['커미사르 리더', '명중당했나. 당당하게 아군을 공격할 수 있던 건 이런 이유였군. 저항할수록 형량만 늘어날 뿐이다. 어서 항복해라!', 4.5],
        ['앨런 터너', '젠장, 어차피 총살형이 교수형으로 바뀔 뿐이잖아!', 3.5],
      ],
      aceLow_f22: [
        ['플라스크', '자, 최종 변론이다!', 2.8],
        ['PTO TACCOM?', '커미사르 리더, 이게 무슨 상황인가?', 3.0],
        ['커미사르 리더', '변수가 생겼다. 타겟이 기체의 성능차를 능가한다.', 3.6],
        ['PTO TACCOM?', '네 역량이 그 정도밖에 안 되는 거냐! 어서 형을 집행해!', 3.5],
        ['박정현', '아니, 우리는 무죄야!', 2.8],
      ],
    },
    outroByAce: {
      su57: [
        ['하야세 히카리', '크윽… 끄아악…!'],
        ['플라스크', '스플래시 원! ICBM 신호가 끊겼어! 우리가 해냈다고, 스트레이!'],
        ['이타노 레이', '하야세, 그 기체는 이제 끝났어! 어서 탈출해!'],
        ['하야세 히카리', '…임무를 실패한 나에게… 살아남을 길은 없어…'],
        ['이타노 레이', '정신 차려, 히카리! 이 바보 자식아! 전쟁은 끝났어. 네가 싸울 이유는 이제 없다고! 죽어서 도망칠 생각 하지 마!'],
        ['하야세 히카리', '…고마워, 레이 군. 그리고… 나침반. 나를 막아줘서…'],
        ['플라스크', 'Su-57이 추락한다! 낙하산은… ㅂ, 보인다. 저 녀석, 결국 탈출했어…'],
        ['이타노 레이', '도망치지 않은 거야.'],
      ],
      su35: [
        ['아돌프 헤클러', '큭, 커헉…! 기체가…!'],
        ['플라스크', '스플래시 원! 저 녀석의 광기도 이제 끝이야!'],
        ['아돌프 헤클러', '크큭… 모르겠나…? 백만이다, 백만! 으아하하하하하하하하하!!! [잡음]'],
        ['제니 호킨스', '갈 때도 그림처럼 가네, 저 사람… 수고했어, 스트레이. 이제 집에 가자!'],
      ],
      f22: [
        ['커미사르 리더', '크억, 말도 안 돼…!'],
        ['플라스크', '됐어! 저 녀석은 이제 끝이야! 우리가 악덕 검사를 이겼다고!'],
        ['앨런 터너', '자, 배심원단의 평의 결과를 들어볼까?'],
        ['박정현', '한 치의 의심도 없이, 무죄를 선고합니다!'],
        ['커미사르 리더', 'PTO 공군의 독전대인 내가… 여기서 쓰러지다니… [잡음]'],
        ['PTO TACCOM?', '커미사르 리더? 커미사르 리더! 제기랄, 이게 대체 어떻게 되먹은 일이야! 뭐야… 넌 누구냐! 감히 PTO군의 작전 지휘실에 무장 상태로… [총성] …어어억…! [잡음]'],
        ['제니 호킨스', 'ㅁ, 뭐야? 무슨 일이… 일어난 거야?'],
        ['폴 워커', '아아, 거기 파일럿들. 들리나? 나는 태평양 조약기구군 군사경찰 특수조사대의 폴 워커 수사관이다.'],
        ['폴 워커', '방금 전에 싸운 F-22의 파일럿과, 내가 바람 구멍을 만든 작전 통제관은 ESF군의 스파이였어. 다행스럽게도 무슨 일이 일어나기 전에 쓰러뜨렸지.'],
        ['앨런 터너', '그럼, 우리 모두 무죄라는 건가?'],
        ['폴 워커', '아군 오사에 대해서는 조사를 받아야겠지만, 뭐… 세운 공적이 한둘이어야지. PTO군 총사령관도 같은 생각이라더군.'],
        ['박정현', '네 덕분이야, 스트레이! 이제 돌아갈 수 있겠어!'],
      ],
      su35_escaped: [
        ['플라스크', '스트레이가 후방 15km 아군 대공포대 진지 상공에 진입했어! 전 방공포대, 추격기를 향해 일제 대공 사격 개시!'],
        ['아돌프 헤클러', '칫… 본진 방공망까지 기어들어 갔나. 백만 루블짜리 사냥감이지만 대공미사일 세례를 맞으며 죽을 생각은 없지. 오늘 운 좋은 줄 알아라, 나침반!'],
        ['제니 호킨스', '적 Su-35S가 추적을 포기하고 기수를 돌렸어! 아군 대공포대 덕분에 살았네! 이제 진짜로 집에 가자, 스트레이!'],
      ],
      f22_escaped: [
        ['플라스크', '스트레이, 후방 15km 아군 본진 방공포대 진입 확인! 지상 대공포대들이 저 소속 불명의 F-22를 조준하고 있어!'],
        ['커미사르 리더', '…아군 방공망까지 도주했나. 여기서 지상 방공포대와 교전하면 공작이 탄로난다. 추적을 중단하고 이탈한다.'],
        ['폴 워커', '아아, 거기 파일럿들. 나는 태평양 조약기구군 군사경찰 특수조사대의 폴 워커 수사관이다. 방금 너희를 쫓던 F-22와 작전 통제관은 ESF군의 스파이였어. 작전실의 내통자는 내가 방금 체포했으니 안심하고 귀환하도록.'],
        ['박정현', '네 덕분이야, 스트레이! 끝까지 포기하지 않고 날아서 모두가 살아남았어!'],
      ],
      normal: [
        ['유리 칼리모프', '들리나, 나침반… 너희 동료가 우리 콘스탄틴 편대를 모두 격추했다. 유라시아의 마지막 날개가 꺾인 셈이지.'],
        ['박정현', '누군가가 죽는 건 달라지지 않는다고 했잖아! 그런데도 레지나를 죽게 만든 전쟁을 계속할 셈이야!?'],
        ['유리 칼리모프', '…내가 어리석었군. 이 전쟁이 계속될수록… 누군가는 또 한 명의 레지나를 죽게 만든다… 유라시아군이 곧 항복하길 바라지… 레지나… 금방 따라가마… [잡음]'],
        ['앨런 터너', '젠장… 수고했어, 스트레이. 이제 다 끝났어.'],
      ],
    },
    ending: [
      ['앨런 터너', '…그래, 이제 모든 일이 끝났네, 스트레이.'],
      ['앨런 터너', '이름 없는 루키에서, 우리의 하늘을 구한 전쟁 영웅까지. 네 이름은 아마 역사에 남게 될 거야.'],
      ['앨런 터너', '누군가는 너를 헐뜯고, 누군가는 이 이야기가 거짓말이라고 생각하겠지.'],
      ['앨런 터너', '하지만… 그게 뭐가 중요하겠어? 넌 길에서 벗어난 파일럿이잖아, 스트레이.'],
      ['앨런 터너', '네가 가는 길이 곧 길이고, 넌 우리의 길을 여는 나침반이야, 친구.'],
      ['앨런 터너', '자. 가르쳐줘, 스트레이. 네가 지나갈 하늘은 지금 무슨 색이야?'],
      ['나래이션', '2028년. 태평양 조약 기구와 유라시아 합중국 연맹의 조약 전쟁은, 전략 무기와 실험기를 모두 상실한 유라시아군의 무조건 항복 선언으로 종결되었다.'],
      ['나래이션', 'PTO 공군의 훈련 교관 래리 해링턴 대령은, 종전 이후에도 복무. 중장이 되어 아시아 방면 항공 사령관의 자리에 오른다.'],
      ['나래이션', "수석 훈련생으로서 현지 임관 편대 '와스프'의 편대장을 담당한 앨런 터너 대위는, 공적을 인정받아 2계급 특진 후 최종 중령으로 퇴역. 훗날 제니 호킨스 소위, 박정현 중위와 함께 우주 개발에 참여한다."],
      ['나래이션', '그리고… 전쟁 기간 동안 초단기 슈퍼 에이스에 등극해 화제의 중심에 오른 파일럿. 스트레이는, 종전 선언 후 제대. 이후 행방은 묘연하다고 전해진다.'],
      ['나래이션', '그러나 세계 각지에서 종종, 미익에 나침반이 그려진 항공기의 목격담이 전해진다고 한다…'],
      ['타이틀', 'The Unsung Aces, The End.'],
    ],
  },
};

function getMissionIntroLines(mission, W) {
  const S = SCENARIO[mission] || SCENARIO[1];
  return (S.intro || []).map(([spk, tx]) => {
    const realSpk = formatLineText(spk, W);
    const m = speakerMeta(realSpk);
    return { speaker: m.name, role: m.role, col: m.col, text: formatLineText(tx, W), isFinalTitle: false };
  });
}

function getMissionOutroLines(W) {
  const mission = (W && W.mission) || 1;
  const S = SCENARIO[mission] || SCENARIO[5] || SCENARIO[1];
  let raw = S.outro || [];
  if (mission === 5) {
    const S5 = SCENARIO[5];
    let aceKey = (W && W.aceKey) || 'normal';
    if (W && W.aceEscaped && S5.outroByAce && S5.outroByAce[aceKey + '_escaped']) {
      aceKey = aceKey + '_escaped';
    }
    const ep = (S5.outroByAce && (S5.outroByAce[aceKey] || S5.outroByAce.normal)) || [];
    raw = ep.concat(S5.ending || []);
  } else if (mission === 5.5) {
    const S5 = SCENARIO[5];
    const x40Ep = (SCENARIO[5.5] && SCENARIO[5.5].outro) ? SCENARIO[5.5].outro : [];
    raw = x40Ep.concat((S5 && S5.ending) || []);
  }
  return raw.map(([spk, tx]) => {
    const realSpk = formatLineText(spk, W);
    const m = speakerMeta(realSpk);
    return { speaker: m.name, role: m.role, col: m.col, text: formatLineText(tx, W), isFinalTitle: spk === '타이틀' };
  });
}


// ---------- 스텔스 무장창 딜레이 & IRST / DL 부정확 유도 설정 ----------
const STEALTH_BAY = {
  openDelay: 0.1,   // 무장 발사 및 기총 발사 전 무장창 개방 딜레이(초)
  exposeDur: 2.0,   // 발사 후 스텔스가 풀려 레이더에 락온당할 수 있는 시간(초)
};

// IRST 탐지 거리: 정면(aspect=0) + Dry = 20km ~ 직후방(aspect=1) + AB = 80km
// 거리를 확인할 수 없는 패시브 열상 센서이며, 스텔스를 무시하고 탐지/추적한다.
const IRST_SPEC = {
  minRange: 20000,  // 최소 20km (정면, Dry)
  maxRange: 80000,  // 최대 80km (직후방, AB)
  fovDeg: 40,       // 전방 탐색 시야각 (±40°)
  dlNoise: 280,     // DL / IRST 기반 레이더 미사일 중간유도 시 거리 미상·간접 유도에 의한 위치 오차 반경(m)
};

// 동구권 레이더 탑재 기체(Su-34, Su-35S, Su-57, MiG-31BM) 및 F-22A에 IRST 탑재 부여
['su27', 'su33', 'su34', 'su35', 'su57', 'mig31', 'f22'].forEach((k) => {
  if (AIRCRAFT[k]) AIRCRAFT[k].hasIrst = true;
});


// F-22A 및 Su-57은 100% 밀파워(드라이 추력, AB OFF)만으로 마하 1.0 돌파(슈퍼크루징) 가능
['f22', 'su57'].forEach((k) => {
  if (AIRCRAFT[k]) AIRCRAFT[k].supercruise = true;
});


// =====================================================================
// 기체 및 무장 도감 플레이버 텍스트 (브리핑 화면에서 I키로 상세 모델링 창 진입 시 표시)
// =====================================================================
const AC_FLAVOR = {
  f16: [
    '대형 주력 제공 전투기의 보좌 등의 목적으로 개발된 소형 경량 전투기.',
    '소수의 고비용 대형 제공 전투기를 운용하고 다수의 저비용 소형 전투기를 조합하여 운용상의 약점을 서로 보완하는 전술 운용인 「하이-로우 믹스」를 위해 개발되었다.',
    '플라이 바이 와이어를 비롯한 당시 최첨단 기술을 도입하여 높은 수준의 기동성과 안정성을 갖추고 있다.',
    '본 기체는 소형 경량 전투기를 이용한 도그파이트의 유용성을 증명하였고, 거듭되는 개수로 그 기체 성능을 계속 향상시킨 끝에 대지 공격 능력 또한 대폭 증가하게 되었다.',
    '애칭은 「파이팅 팰컨(싸우는 매)」.'
  ],
  f16v: [
    '베스트셀러 경량 다목적 전투기인 F-16 계열의 최종 진화형(Block 70/72).',
    '최신예 AN/APG-83 SABR AESA 레이더와 바이퍼 실드 전자전 체계를 통합하여 최대 3기의 공중 표적을 동시에 STT 락온할 수 있으며, STT 락온된 적기에는 고출력 AESA 지향성 전자공격(AESA Spot Jamming)을 가해 적기의 레이더를 완전히 먹통으로 만들고 다른 표적을 탐지하거나 레이더 미사일을 쏘지 못하게 마비시킨다.',
    '단독 무장량에 의존하기보다 핵심 적기 3기의 눈을 멀게 만들어 아군 편대와 함께 일방적으로 사냥하는 전술 연계에 특화되어 있으며, 공대지·대함 임무에서도 AGM-88G 대레이더 미사일, GBU-39 SDB, 4발의 AGM-84 하푼 및 매버릭 등 대폭 확장된 정밀 무장을 운용한다.',
    '애칭은 오리지널 기종의 별칭을 정식 계승한 「바이퍼(독사)」.'
  ],
  f15: [
    '압도적인 제공권을 바탕으로 적 종심 타격을 수행하기 위해 개발된 전천후 복좌 다목적 타격 전투기.',
    '공중전 무패의 신화를 기록한 제공 전투기 F-15의 설계를 기반으로 기체 구조를 재설계하고 컨포멀 연료탱크를 장착하여 항속거리와 폭장량을 비약적으로 끌어올렸다.',
    '쌍발 대추력 엔진에서 뿜어져 나오는 잉여 추력 덕분에 중무장 상태에서도 고속 돌파와 공중전을 동시에 수행할 수 있는 독보적인 기종이다.',
    '애칭은 「스트라이크 이글(타격 독수리)」.'
  ],
  f15ex: [
    '기존 F-15 계열의 기골 수명 한계를 극복하고 현대 전장에 맞게 전면 재설계된 최신예 중전투기.',
    '디지털 플라이 바이 와이어 비행제어 시스템과 차세대 전자전 장비, 대용량 무장 스테이션을 도입하여 단일 전투기로는 유례없는 최대 22발의 공대공 미사일 적재 능력을 자랑한다.',
    '과적재 시에는 막대한 중량으로 인해 선회 성능이 둔화되지만, 압도적인 미사일 투사량으로 전장의 제공권을 일거에 제압하는 「미사일 트럭」 전술의 중심에 서 있는 기체이다.',
    '애칭은 「이글 II(독수리 II)」.'
  ],
  f18: [
    '항공모함이라는 가혹한 운용 환경에서 제공 전투와 대지·대함 타격을 모두 수행하기 위해 탄생한 함상 다목적 전투기.',
    '기존 호넷의 기체를 대형화하고 주익 앞전 연장부를 재설계하여, 극한의 고받음각 영역에서도 기수 지향성과 조종성을 잃지 않는 뛰어난 저속 기동 성능을 확보하였다.',
    '최고 속도는 다소 낮은 편이나, AESA 레이더를 통한 다중 표적 교전 능력과 폭넓은 무장 운용성 덕분에 해군 항공대의 핵심 주력으로 활약하고 있다.',
    '애칭은 「슈퍼 호넷(말벌)」.'
  ],
  ea18g: [
    '슈퍼 호넷의 복좌형 기체를 기반으로 개발된 함재 전자전기.',
    '기수 내부의 기관포를 철거한 자리에 정밀 전자파 수신 장비를 탑재하고, 날개와 동체 하부에 고출력 전술 재밍 포드를 장착하여 적의 방공망과 미사일 유도 체계를 무력화한다.',
    '단순히 전파를 교란하는 지원을 넘어 스스로 중거리 공대공 미사일을 운용하며 적의 위협에 직접 대응할 수 있는 현대 전자전의 핵심 자산이다.',
    '애칭은 「그라울러(으르렁거리는 자)」.'
  ],
  rafale: [
    '단일 기종으로 공중 우세 확보부터 정밀 대지 타격, 해상 저공 침투까지 모든 임무를 완수하는 「옴니롤」 개념으로 개발된 다목적 전투기.',
    '클로즈드 커플드 카나드와 델타익을 결합한 공력 설계 및 디지털 비행제어 기술을 통해 전 속도 영역에서 기민한 선회율과 탁월한 안정성을 동시에 달성하였다.',
    'F4 표준 개량을 거치며 RBE2 AESA 레이더와 전방 광학 센서, 차세대 네트워크 데이터링크가 통합되어, 장거리 교전과 근접 격투전 모두에서 최상위권의 전투력을 발휘한다.',
    '애칭은 프랑스어로 「라팔(돌풍)」.'
  ],
  su24: [
    '적의 촘촘한 방공망 아래를 초저공 고속으로 돌파하여 핵심 표적을 정밀 타격하기 위해 개발된 전천후 가변익 공격기.',
    '비행 속도에 따라 주익의 후퇴각을 조절하는 가변익 구조를 채택하여, 저속 이착륙 안정성과 초저공 초음속 돌입 능력을 한 기체에 구현하였다.',
    '공대공 레이더는 탑재되어 있지 않으나 조종사와 무장관제사가 나란히 탑승하는 병렬 복좌 설계를 통해 장거리 수동유도 미사일과 대구경 개틀링 기관포를 효과적으로 운용한다.',
    '나토 코드명은 「펜서(검객)」.'
  ],
  su34: [
    '기존 가변익 타격기의 한계를 넘어 전투기급의 기동성과 장거리 폭격 능력을 결합한 복좌 전투폭격기.',
    '독특한 오리주둥이 형태의 편평한 기수 레이돔과 병렬 좌석 장갑 캡슐을 채택하였으며, 카나드를 포함한 후퇴익 설계로 대형 폭장 상태에서도 안정적인 기동이 가능하다.',
    '고출력 위상배열 레이더를 탑재하여 장거리 정밀 공대지 타격은 물론 중거리 공대공 미사일을 이용한 자체 방어 공중전까지 독자적으로 수행할 수 있다.',
    '나토 코드명은 「풀백(측면 수비수)」.'
  ],
  tu22: [
    '적의 핵심 전략 기지와 항모 강습단을 원거리에서 괴멸시키기 위해 개발된 대형 가변익 초음속 전략 폭격기.',
    '거대한 체구에도 불구하고 대출력 터보팬 엔진 두 기를 장착하여 고고도 및 중고도에서 음속을 돌파할 수 있으며, 극초음속 공중발사 탄도미사일을 다수 운용하는 플랫폼으로 개량되었다.',
    '자체 공대공 무장이나 기총은 없으나, 적의 방공망 사거리 밖에서 성층권으로 솟구치는 극초음속 미사일을 투사하여 전황을 단숨에 뒤집는 전략적 파괴력을 지닌다.',
    '나토 코드명은 「백파이어(역화)」.'
  ],
  mig31: [
    '광활한 영공에 침투하는 순항미사일과 초음속 폭격기를 원거리에서 요격하기 위해 개발된 초고속 장거리 요격기.',
    '마하 2.8에 달하는 고속 비행 시 발생하는 고열을 견디기 위해 기체 주요 부위에 티타늄과 스테인리스강 합금을 대거 사용하였으며, 그 대가로 기동 한계는 낮으나 직선 가속력과 상승력은 타의 추종을 불허한다.',
    '대구경 수동형 위상배열 레이더와 결합된 초장거리 공대공 미사일 및 대레이더 미사일을 통해 적이 대응하기도 전에 장거리에서 일격을 가하는 저격형 기체이다.',
    '나토 코드명은 「폭스하운드(사냥개)」.'
  ],
  mig31k: [
    '초고속 고고도 비행 능력을 지닌 MiG-31의 특성을 살려, 극초음속 공중발사 탄도미사일의 발사 플랫폼으로 개조한 특수 타격 파생형.',
    '거대한 극초음속 미사일을 동체 하부에 탑재하고 초음속으로 가속·상승하여 발사함으로써, 미사일이 초기 가속에 소모하는 에너지를 줄이고 사거리와 종말 속도를 극대화한다.',
    '임무 특성상 기존 요격용 레이더와 공대공 무장, 내장 기관포가 모두 제거되어 자체 공중전 능력은 완전히 상실하였으나, 단 한 발로 전략 목표를 소멸시키는 절대적인 타격력을 보유하고 있다.',
    '콜사인 및 분류는 「폭스하운드 K」.'
  ],
  su27: [
    '서방권의 대형 제공 전투기에 대응하기 위해 개발된 구소련·러시아 항공우주군의 주력 4세대 중형 제공 전투기.',
    '동체와 주익이 부드럽게 이어지는 블렌디드 윙 바디(Blended Wing-Body) 형상과 정적 불안정 플라이 바이 와이어(FBW) 설계를 결합하여, 9,400kg의 막대한 내부 연료를 탑재하고도 경전투기를 압도하는 선회율과 푸가초프 코브라로 대표되는 고받음각 기동성을 달성하였다.',
    'SM 현대화 개량을 거치며 R-77M 능동 레이더 유도 미사일과 헬멧 조준기 연동형 R-73 단거리 적외선 미사일, 기수 전방 광학 추적 장비(OLS-27 IRST) 및 공대지 정밀유도 무장 운용 능력을 모두 갖추었다.',
    '나토 코드명은 「플랭커(측면 공격수)」.'
  ],
  su33: [
    '항공모함 쿠즈네초프급에서의 함상 운용을 위해 Su-27을 전면 재설계한 해군 항공대 전용 함재 제공·타격 전투기(구 명칭 Su-27K).',
    '주익 면적을 62.0m²에서 67.84m²로 대폭 확장하고 기수 전방에 카나드(전방 수평익)와 이중 슬롯 플랩을 추가하여, 스키점프대 단거리 이함과 저속 고받음각 착함 어프로치에서 탁월한 양력과 기수 지향성을 확보하였다.',
    '접이식 주익·수평미익 기구와 착함용 어레스팅 후크, 보강된 착륙장치로 인해 공허중량이 약 2톤 증가하고 기동 한계가 +8G로 낮아졌으나, AL-31F3 엔진의 비상 추력과 카나드 와류 제어 덕분에 저속 도그파이트와 대함(Kh-35 4발)·공대지 타격에서 높은 전술적 가치를 발휘한다.',
    '나토 코드명은 「플랭커-D」 혹은 러시아 해군 별칭 「바다 독수리」.'
  ],
  su35: [
    '4세대 주력 제공 전투기인 Su-27 플랭커 계열의 설계를 극한까지 끌어올린 4.5세대 초고기동 다목적 전투기.',
    '카나드를 제거하는 대신 기체 구조재를 경량화하고 3차원 추력편향 노즐(TVC)이 결합된 고출력 엔진을 탑재하여, 실속 속도를 밑도는 영역에서도 물리 법칙을 거스르는 듯한 포스트 스톨 기동을 구사한다.',
    '강력한 출력의 패시브 위상배열 레이더와 광학 추적 장비, 넉넉한 무장 탑재량을 겸비하여 중장거리 교전과 근접 도그파이트 양면에서 최강의 위력을 발휘한다.',
    '나토 코드명은 「플랭커-E(측면 우회)」.'
  ],
  f22: [
    '세계 최초로 실전 배치된 5세대 스텔스 제공 전투기.',
    '레이더 반사 면적을 극단적으로 줄인 스텔스 형상 설계와 내부 무장창, 애프터버너 없이 초음속으로 순항하는 「슈퍼크루징」, 그리고 2차원 추력편향 노즐을 통한 고기동성을 하나의 기체에 융합하였다.',
    '적의 레이더망에 포착되지 않는 거리에서 일방적으로 선제 타격을 가하는 「First Look, First Shot, First Kill」 교리를 완성한 현대 공중전의 정점이다.',
    '애칭은 「랩터(맹금)」.'
  ],
  su57: [
    '스텔스 성능과 플랭커 계열 특유의 초고기동성을 결합하기 위해 개발된 5세대 다목적 스텔스 전투기.',
    '전방위 3차원 추력편향 노즐과 주익 앞전 고양력 장치(LEVCON)로 극한의 선회 성능을 발휘하며, 미사일 접근 경보(MAWS) 및 적외선 시커를 레이저로 직접 지져 무력화하는 지향성 적외선 방해장비(DIRCM)를 탑재해 독보적인 생존성을 자랑한다.',
    '내부 무장창을 통해 레이더 피탐을 억제하면서도 초장거리 공대공 미사일까지 운용할 수 있어, 은밀한 암살과 격렬한 근접전을 모두 소화한다.',
    '나토 코드명은 「펠론(중죄인)」.'
  ],
  f35b: [
    '조종석 후방의 샤프트 구동식 리프트 팬과 90도까지 하방으로 꺾이는 3베어링 회전 노즐을 결합하여 단거리 이륙 및 수직 착륙을 실현한 F-35의 강습상륙함·전진기지 운용 파생형.',
    '동체 중앙의 리프트 팬 공간 때문에 내부 연료량이 C형보다 적고 내부 무장창 길이가 줄어들어 2,000파운드급 대형 폭탄은 수납할 수 없으며, 1,000파운드급 GBU-32 JDAM과 Mk 83, GBU-39 SDB까지만 탑재할 수 있다.',
    '리프트 팬 클러치·상부 도어의 고속 공력 하중 제한 고증에 따라 STOVL 노즐 편향은 200노트 이하 저속 영역에서만 허용되며, 200노트를 넘긴 고속 공중전에서는 인터록으로 차단되어 순수 강습상륙·단거리 이착륙에 특화되어 있다.',
    '애칭은 「라이트닝 II」.'
  ],
  f35c: [
    '주익 면적을 늘리고 착륙장치를 대폭 보강한 F-35. C형은 Carrier의 약자로, 함재기임을 드러낸다.',
    '주력 스텔스 제공전투기와 같은 초음속 순항이나 추력편향 기동성 대신, 고화력 공대지 타격과 스텔스 공중전을 모두 소화 가능하게 설계되어 높은 임무 자유도를 지녔다. 또한 기수 하단 전자광학 표적지시시스템(EOTS)과 AN/APG-81 레이더의 센서 융합을 통해 전장의 모든 위협을 조기 탐지, 공유하는 데 특화되어 있다.',
    '내부 무장만으로 초스텔스 침투(피탐 5km)를 수행하거나, 동체 하부에 GAU-22/A 기관포 포드를 장착(피탐 7km)하여 도그파이팅 능력을 보완하는 운용이 가능하다.',
    '애칭은 「라이트닝 II(번개 II)」.'
  ],
  f35c_nuke: [
    '[기밀 등급: TOP SECRET]',
    '작전명 「침묵의 재(Silent Ash)」 투입을 목적으로 PTOS 엔터프라이즈에서 비공식 개조된 특수 임무 사양.',
    '방공망 탐지 확률을 극한으로 낮추기 위해 모든 공대공 무장과 기총 포드, 통신 안테나 등을 철거하고, 대신 기체 주변 레이더 위협을 실시간 추적하는 비인가 전자전 수신기만을 장착했다.',
    '해당 기체에는 단 한 발의 항공폭탄을 달 수 있는 내부 무장창 공간이 있는데, 정작 공식 출격 목록에는 해당 기체가 출격한 기록이 없으며, 전용으로 보이는 항공 폭탄도 공식 보급 목록에 없는 미상의 기체이다.',
    '별칭은 원형과 같은 「라이트닝 II(번개 II)」.'
  ],
  a10: [
    '아군 지상군에 대한 근접항공지원(CAS)과 적 기갑부대 격멸이라는 단일 목적을 위해, 거대한 30mm GAU-8/A 어벤저 개틀링 기관포를 중심으로 설계된 중장갑 공격기.',
    '초음속 비행 능력을 포기하는 대신 넓고 두꺼운 직선익과 고바이패스 TF34 터보팬 엔진을 채택하여, 저속·저고도에서 탁월한 선회 안정성과 긴 체공 시간을 확보하였다.',
    '조종석 주변을 감싼 티타늄 장갑 욕조(Bathtub)와 이중·삼중 비행제어 계통 덕분에 대공포와 미사일 파편을 뒤집어쓰고도 살아 돌아오는 경이적인 생존성(HP 260)을 자랑한다.',
    '기수 하부의 AN/AAQ-14 LANTIRN 타게팅 포드로 원거리 표적을 정밀 포착해 AGM-65 매버릭과 CBU-87 확산탄을 투사하며, 주익 하부의 AN/ALQ-131 전자전 포드가 상시 작동해 적 레이더 미사일을 교란한다.',
    '정식 명칭은 「선더볼트 II(천둥번개 II)」이나, 특유의 투박하고 강인한 인상 덕분에 「워트호그(혹멧돼지)」라는 별칭으로 더 널리 불린다.'
  ]
};

const WPN_FLAVOR = {
  aim9: {
    title: 'AIM-9X Sidewinder',
    sub: '단거리 전방위 적외선 유도 공대공 미사일 (IIR · 연소 연동 TVC)',
    lines: [
      '열추적 미사일의 대명사인 사이드와인더 계열의 최신 개량형 단거리 공대공 미사일.',
      '열원을 단순한 점으로 인식하던 구형 시커와 달리, 적기의 형상까지 식별하는 열영상(IIR) 시커와 추력편향(TVC) 노즐을 결합하여 로켓 모터가 연소하는 6초 동안 75G급 초고각 오프보어 기동으로 표적을 즉각 추격한다.',
      '모터 연소가 종료된 무동력 활공 구간에서는 순수 공력 조종면 한계(34G)로 전환되므로 근거리 연소 구간 내 사격이 핵심이며, 사전 락온 유지 시 플레어 면역 누적과 LOAL(발사 후 락온)을 지원한다.',
      '별칭은 「사이드와인더(방울뱀)」.'
    ]
  },
  r60m: {
    title: 'R-60M',
    sub: '소련 3세대 초경량 단거리 적외선 유도 공대공 미사일 · 비-IIR · 30G',
    lines: [
      'MiG-21bis와 Su-24M 등 냉전기 동구권 전술기의 초근접 도그파이트를 위해 개발된 중량 43.5kg급 초경량 단거리 적외선 유도 공대공 미사일.',
      '질소 냉각식 코마르 시커를 적용해 제한적인 전방위 교전이 가능하며, 3.8초의 짧은 고체로켓 연소 동안 가벼운 동체로 30G급 기동력을 발휘해 근거리에서 즉각 반응한다.',
      '다만 시커 탐지 거리가 짧고 별도의 IRCCM 필터가 없어 적기의 플레어 기만에 취약하므로, 적기 후미 2~3km 이내로 바짝 파고들어 플레어 대응 여유를 주지 않고 사격하는 것이 핵심이다.',
      '나토 코드명은 진딧물을 뜻하는 「에이피드(Aphid)」.'
    ]
  },
  magic2: {
    title: 'Matra R.550 Magic 2',
    sub: '프랑스 3~4세대 초근접 전방위 적외선 공대공 미사일 · GATEWIDTH IRCCM · 50G · 2.2s 부스터',
    lines: [
      'Mirage IIIE와 Mirage 2000 계열에 탑재되는 프랑스 마트라사의 초근접 도그파이트 특화 적외선 유도 공대공 미사일.',
      '89kg의 경량 동체에 2.2초 동안 강력한 추력을 쏟아붓는 SNPE 로메오 단기 고추력 부스터를 결합해 발사 직후 폭발적인 초고가속과 50G급 예리한 급선회 기동력을 발휘한다.',
      '표적에 근접할수록 시커 시야각을 좁혀 플레어를 배제하는 게이트위드(Gatewidth) IRCCM을 갖췄으나, 짧은 부스터 연소와 축소된 락온 거리 탓에 중원거리 추격에는 불리하므로 근접 스냅샷으로 결정타를 넣는 운용이 핵심이다.',
      '별칭은 프랑스어로 마법을 뜻하는 「매직(Magic)」.'
    ]
  },
  pl5e: {
    title: 'PL-5E II',
    sub: '중국 3~4세대 전방위 단거리 적외선 유도 공대공 미사일 · SUSPEND IRCCM · 35G',
    lines: [
      'J-7E와 초기 J-10 계열의 주력 근접전 무장으로 운용되는 중국제 전방위 단거리 적외선 유도 공대공 미사일.',
      '중량 83kg의 가벼운 탄체와 5.2초 연소 저연기 고체로켓 모터, 디지털 레이저 근접신관을 결합해 빠른 초기 가속과 35G급 선회 기동력을 겸비했다.',
      '플레어 감지 시 0.75초간 관성 추적을 유지하는 기본 IRCCM을 갖춰 동세대 구형 IR 미사일보다 기만 저항력이 우수하며, PL-10 열영상 미사일 해금 이전 중국 트리 초반 근접 공중전의 표준 무장 역할을 수행한다.',
      '별칭은 천둥과 번개를 뜻하는 「벽력-5E(霹雳-5E)」.'
    ]
  },
  r3r: {
    title: 'R-3R',
    sub: '소련 3세대 단·중거리 반능동 레이더 유도 공대공 미사일 · SARH · 18G',
    lines: [
      'AIM-9B를 역설계한 R-3S 탄체에 반능동 레이더 시커를 결합해 전천후·정면 요격 능력을 부여한 구소련 3세대 레이더 유도 공대공 미사일.',
      'MiG-21bis의 RP-22 사피르 레이더가 표적에 비추는 전파 반사파를 추적하며, 5.5초간 로켓을 연소해 구름이나 정면 헤드온 상황에서 구형 열추적 미사일의 사각을 메워준다.',
      '기동 한계가 18G로 낮고 노칭에 쉽게 유도가 끊어지므로, 급기동 전투기보다는 직진 접근하는 적기나 폭격기를 상대로 정면 STT 조명을 유지한 채 사격해야 명중률을 높일 수 있다.',
      '나토 코드명은 환초를 뜻하는 「아톨-D(Atoll-D)」.'
    ]
  },
  r530: {
    title: 'Matra R.530',
    sub: '프랑스 3세대 중거리 반능동 레이더 유도 공대공 미사일 · SARH · 20G',
    lines: [
      '1960년대 Mirage IIIE의 주력 중거리 요격 무장으로 개발되어 동체 중앙 파일런에 1~2발 탑재되는 프랑스제 반능동 레이더 유도 공대공 미사일.',
      '중량 192kg의 대형 탄체와 6.5초 연소 고체로켓, 대형 십자 날개를 통해 고고도 고속 표적 요격에 필요한 안정적인 비행 궤적과 20G 기동 한계를 확보했다.',
      '발사 직후부터 명중하는 순간까지 모기의 시라노 레이더 STT 조명이 필수적이며 노치 저항력이 낮으므로, 가시거리 밖 선제 견제나 대형 폭격기 요격에 운용하는 것이 효과적이다.',
      '정식 명칭은 프랑스 공군 제식 번호 「마트라 R.530」.'
    ]
  },
  super530d: {
    title: 'Matra Super 530D',
    sub: '프랑스 4세대 고속 중거리 반능동 레이더 유도 공대공 미사일 · SARH · 30G',
    lines: [
      'Mirage 2000의 펄스도플러 레이더와 연동되어 고고도 고속 침입기와 저공 침투기를 모두 요격하도록 개발된 프랑스 4세대 중거리 반능동 레이더 유도 미사일.',
      '2.2초 부스터와 6.6초 서스테이너로 구성된 2단 고체로켓으로 총 8.8초간 연소하며 마하 4.5급 초고속으로 가속해 30G 기동력으로 표적을 압박한다.',
      'AIM-7M 스패로우에 대응하는 유럽 4세대 주력 BVR 무장으로, 발사 후 명중까지 STT 레이더 유지를 요구하지만 높은 돌입 속도 덕분에 MICA EM 해금 이전 중거리 제공권 다툼의 중추를 담당한다.',
      '별칭은 도플러 개량형을 뜻하는 「슈퍼 530D」.'
    ]
  },
  'R-73': {
    title: 'R-73 (AA-11 Archer)',
    sub: '단거리 전방위 적외선 유도 공대공 미사일 [Gatewidth IRCCM · 연소 연동 TVC]',
    lines: [
      '헬멧 연동 조준기(HMS, ±75°)와 추력편향 베인을 결합하여 서방권에 큰 충격을 주었던 구소련/러시아제 단거리 적외선 유도 미사일.',
      '표적에 근접할수록 시커 게이트를 ±7.5°에서 ±1.4°까지 조이는 「게이트위스(Gatewidth) IRCCM」을 사용하여 근접 플레어 저항력이 높으며, 최대 락온 거리는 AIM-9X/R-74 대비 약 22% 짧다.',
      '로켓 연소 중(5.8초)에는 TVC 베인으로 60G급 급선회를 발휘하고 연소 종료 후에는 순수 공력 30G로 전환되므로 근접 격투전에서 치명적이다.',
      '나토 코드명은 「아처(궁수)」.'
    ]
  },
  'R-74': {
    title: 'R-74M (RVV-MD)',
    sub: '단거리 다중대역 적외선 유도 공대공 미사일 [다중대역 IIR · 연소 연동 TVC]',
    lines: [
      '기존 R-73의 시커와 디지털 제어 계통을 전면 개량한 최신형 단거리 공대공 미사일.',
      'R-73의 짧았던 락온 거리를 AIM-9X 수준(최대 12km)으로 끌어올렸으며, 다중대역 열상 필터로 플레어 기만 확률을 대폭 낮추고 사전 락온 면역 및 LOAL(발사 후 락온)을 지원한다.',
      '로켓 연소 중(6.2초) 추력편향(TVC)으로 최대 72G 급기동을 수행하며, 연소 종료 후에는 공력 한계(33G)로 비행한다. 나토 코드명은 「아처(궁수)」.'
    ]
  },
  mica_ir: {
    title: 'MBDA MICA IR',
    sub: '단·중거리 겸용 열영상 유도 공대공 미사일 (IIR · 연소 연동 TVC)',
    lines: [
      '단거리 격투전과 가시거리 밖(BVR) 교전을 하나의 미사일 체제로 통합하기 위해 개발된 프랑스제 독창적 공대공 미사일.',
      '일반적인 단거리 미사일보다 긴 8.2초 로켓 연소 시간과 낮은 항력을 지녀 최대 25km 거리의 표적에도 데이터링크 기반 발사 후 락온(LOAL) 사격이 가능하다.',
      '로켓 연소 중 추력편향(TVC) 노즐로 65G급의 날카로운 선회력을 발휘하며, 연소 종료 후 무동력 활공 구간에서는 공력 한계(32G)로 전환된다.',
      '별칭은 프랑스어로 요격·전투·자위 미사일의 약자이자 광물 운모를 뜻하는 「미카(운모)」.'
    ]
  },
  mica_ir_ng: {
    title: 'MBDA MICA IR NG [마스터리 개량형]',
    sub: '차세대 매트릭스 열영상 & 이중 펄스 공대공 미사일 (IIR · Dual-Pulse TVC)',
    lines: [
      'MICA IR로 30기 격추 마스터리를 달성하면 해금되는 차세대(Nouvelle Génération) 개량형 미사일.',
      '고해상도 매트릭스 적외선 시커가 탑재되어 발사 전 플레어 면역 도달 시간이 기존 3.5초에서 1.8초로 단축되었으며 LOAL 사거리도 30km로 연장되었다.',
      '이중 펄스 고체로켓(1차 4.5s → 무동력 활공 → 마하 1.2 감속 또는 10km 종말 진입 시 2차 3.0s 자동 재점화)이 적용되어, 2차 펄스 재점화 순간 추력편향(TVC 65G)까지 다시 활성화되는 위협적인 종말 기동성을 발휘한다.',
      '별칭은 차세대 미카를 뜻하는 「미카 NG(신세대 운모)」.'
    ]
  },
  aim120: {
    title: 'AIM-120C AMRAAM',
    sub: '중거리 능동 레이더 유도 공대공 미사일 (ARH)',
    lines: [
      '현대 가시거리 밖(BVR) 공중전의 표준을 정립한 전천후 능동 레이더 유도 미사일.',
      '발사 후 초기에는 모기의 TWS/STT 레이더 데이터링크로 중간유도를 받으며 비행하다가, 표적 7km 이내에 진입하면 미사일 자체 레이더 시커를 켜고 독자적으로 표적을 추적한다.',
      'PITBULL 진입 이후에는 발사기가 기수를 돌려 회피 기동에 들어가도 스스로 명중까지 유도를 이어가는 「Fire & Forget」 능력을 제공한다.',
      '별칭은 「암람(고등 중거리 공대공 미사일)」.'
    ]
  },
  aim120d: {
    title: 'AIM-120D AMRAAM [마스터리 개량형]',
    sub: '장거리 고고도 로프트 능동 레이더 공대공 미사일 (ARH)',
    lines: [
      'AIM-120 계열로 30기 격추 마스터리를 달성하면 해금되는 최신예 장거리 개량형.',
      '연장형 2단 부스트-서스테인 모터(총 10초 연소, 마하 4.1~4.3)와 고고도 로프트(High-Loft) 탄도 알고리즘으로 성층권(최대 8만ft)을 경유해 사거리와 종말 에너지를 극대화한다.',
      '개량형 시커로 자체 능동 추적(PITBULL) 거리가 11km로 확장되었으며, 양방향 데이터링크를 통해 윙맨의 레이더 정보(DL)로도 중간유도가 지속된다.',
      '별칭은 원형과 같은 「암람(고등 중거리 공대공 미사일)」.'
    ]
  },
  'R-77M': {
    title: 'R-77M (Izdeliye 180 / K-77M)',
    sub: '이중 펄스 십자핀 중장거리 능동 레이더 공대공 미사일 (Dual-Pulse ARH)',
    lines: [
      '구형 R-77-1의 격자형 그리드 핀을 제거하고 공기저항이 낮은 전통적 십자핀과 이중 펄스 고체로켓 모터를 결합한 러시아 차세대 주력 BVR 미사일.',
      '1차 펄스(5.0s)로 고고도 로프트 가속 후 무동력 활공하다가 속도가 마하 1.2 이하로 떨어지거나 표적 15km 종말 구간에 진입하면 2차 펄스(4.0s)가 자동 재점화되어 회피 불가 구역을 크게 넓힌다.',
      '천음속 항력 벽이 해소되고 45G 고기동성, Pitbull 10km 능동 시커, 양방향 데이터링크까지 겸비하여 구형 R-77-1 대비 전 영역에서 압도적 우위를 발휘한다.',
      '나토 코드명은 「애더(살무사)」.'
    ]
  },
  mica_em: {
    title: 'MBDA MICA EM',
    sub: '중거리 고기동 능동 레이더 유도 공대공 미사일 (ARH · 연소 연동 TVC)',
    lines: [
      'MICA 미사일의 능동 전자기파(레이더) 시커 탑재형으로, 근접전부터 중거리 BVR 교전까지 폭넓게 커버하는 다목적 공대공 미사일.',
      '표준 암람보다 최대 사거리는 약간 짧으나, 로켓 연소 중 추력편향 50G 기동(연소 후 공력 34G), 높은 비례항법 유도 이득(APN 5.5), 그리고 노칭 저항성이 뛰어난 정밀 도플러 시커를 갖추고 있다.',
      '별칭은 프랑스어로 요격·전투·자위 미사일의 약자이자 광물 운모를 뜻하는 「미카(운모)」.'
    ]
  },
  mica_em_ng: {
    title: 'MBDA MICA EM NG [마스터리 개량형]',
    sub: '차세대 AESA 시커 & 이중 펄스 능동 공대공 미사일 (Dual-Pulse ARH)',
    lines: [
      'MICA EM으로 30기 격추 마스터리를 달성하면 해금되는 차세대(NG) 개량형 미사일.',
      '이중 펄스 로켓 모터(1차 4.2s → 활공 → 마하 1.2 감속 또는 15km 종말 진입 시 2차 3.3s 자동 재점화)로 사거리가 18km 연장되고 2차 연소 중 TVC 기동력이 되살아난다.',
      '비행 도중 모기의 레이더 유도가 끊기더라도 관성항법(INS)으로 예상 위치까지 비행해 8km 앞에서 자체 AESA 레이더 시커를 활성화하며 아군 데이터링크(DL) 유도도 완벽히 지원한다.',
      '별칭은 차세대 미카를 뜻하는 「미카 NG(신세대 운모)」.'
    ]
  },
  aim7: {
    title: 'AIM-7M Sparrow',
    sub: '중거리 반능동 레이더 유도 공대공 미사일 (SARH)',
    lines: [
      '오랜 기간 서방권 전투기의 주력 중거리 무장으로 활약한 반능동 레이더 유도 미사일.',
      '미사일 자체에는 전파 발신기가 없으므로, 발사부터 명중하는 순간까지 모기가 표적에 단일 표적 락온을 계속 유지하여 레이더 전파를 비춰주어야만 유도가 유지된다.',
      '대신 강력한 연속파(CW) 조명을 바탕으로 적의 노칭 기동에 쉽게 풀리지 않는 안정적인 추적 성능을 보여준다.',
      '별칭은 「스패로우(참새)」.'
    ]
  },
  r27er: {
    title: 'R-27ER (AA-10C Alamo-C)',
    sub: '장거리 초고속 수동 종말조명(TWS→수동 STT) 반능동 레이더 미사일 (SARH)',
    lines: [
      'Su-27 및 함상형 Su-33 플랭커 계열의 주력 중장거리 무장으로 개발된 사거리 연장형(Extended-Range) 반능동 레이더 유도 미사일.',
      'TWS 추적 상태에서 은밀하게 먼저 발사하여 무선 데이터링크로 중간유도를 유지하다가, 조종사가 원하는 시점·거리에서 직접 R키를 눌러 STT(단일 표적 락온)로 전환해야 반능동 종말 시커가 활성화되어 명중한다.',
      '적기의 RWR 락온 경보를 최대한 늦추고 종말 직전에 기습적으로 STT를 걸어 회피 시간을 빼앗는 전술이 가능하지만, 명중 전까지 STT 조명을 걸어주지 않으면 종말 유도가 작동하지 않아 빗나간다.',
      '350kg의 대형 탄체에 강력한 2단 고체로켓 부스터-서스테인 모터를 탑재하여 서방권의 스패로우(AIM-7P)보다 가속력과 최고 탄속이 월등히 빠르며 최대 사거리 또한 20km 더 길다. 나토 코드명은 「알라모-C」.'
    ]
  },
  r27et: {
    title: 'R-27ET (AA-10D Alamo-D)',
    sub: '장거리 초고속 패시브 열추적 BVR 미사일 (IR · Gatewidth IRCCM · LOBL 전용)',
    lines: [
      'R-27ER의 대형 2단 고체로켓 추진체(최대 비행 사거리 약 70km)에 36T 초고감도 냉각 적외선 시커를 결합한 장거리 열추적 공대공 미사일.',
      '적기 정면(헤드온) 최대 24km, 후면(테일) 최대 50km에서 열추적 락온이 가능하며 레이더·IRST 슬레이브 지향과 기수 보어사이트 직접 조준을 모두 지원한다.',
      '근접할수록 시커 게이트 시야각을 ±1.3°까지 좁히는 Gatewidth IRCCM을 탑재하고 발사 후 적 RWR 경보를 전혀 울리지 않는 완전 패시브 은밀 교전이 강점이다.',
      '단, 무선 데이터링크가 없어 LOAL(발사 후 락온)은 작동하지 않으며 반드시 발사 전 IR 시커 락온(LOBL)을 체결해야 발사할 수 있다. 나토 코드명은 「알라모-D」.'
    ]
  },
  aim7p: {
    title: 'AIM-7P Sparrow [마스터리 개량형]',
    sub: '중간유도 데이터링크 개량형 반능동 공대공 미사일 (SARH)',
    lines: [
      'AIM-7M으로 20기 격추 마스터리를 달성하면 해금되는 최후기 개량형 스패로우.',
      '발사 직후부터 STT를 강제하던 기존 모델과 달리 TWS 상태에서도 발사 및 중간유도가 가능하며, 미사일이 표적 2km 이내에 접근했을 때만 자동으로 STT 종말 조명을 걸어 명중시킨다.',
      '항력 감소와 연소 시간 연장으로 사거리가 늘어났으며 적의 노칭에 대한 저항력도 한층 강화되었다.',
      '별칭은 원형과 같은 「스패로우(참새)」.'
    ]
  },
  r37: {
    title: 'R-37M (RVV-BD / AA-13 Axehead)',
    sub: '초장거리 성층권 로프트 & 이중 펄스 능동 공대공 미사일 (Dual-Pulse ARH)',
    lines: [
      '적의 조기경보기와 폭격기를 초장거리에서 저격하기 위해 개발된 600kg급 초대형 공대공 미사일.',
      '1차 대형 펄스(8.0s)로 고도 18,000m 성층권까지 솟구쳐 활공하다가 마하 1.6 이하로 감속하거나 표적 20km 종말 구간에 진입하면 2차 펄스(8.0s)가 자동 재점화되며, 대구경 9B-1103M 능동 시커가 20km 전방에서 PITBULL을 개시한다.',
      '거대한 탄두 중량 덕분에 폭격기조차 단 한 발에 높은 확률로 일격사시키나, 기동 한계(15G)가 낮아 근거리 고기동 전투기 상대로는 신중한 사격각이 요구된다.',
      '나토 코드명은 「액스헤드(도끼날)」.'
    ]
  },
  meteor: {
    title: 'MBDA Meteor',
    sub: '가변 추력 덕티드 로켓 장거리 능동 레이더 공대공 미사일 (VFDR · BTT)',
    lines: [
      '유럽 6개국이 공동 개발한 현존 최강급 BVR 공대공 미사일. 3초 통합 부스터 가속 후 가변 유량 덕티드 로켓(VFDR)으로 중거리 순항 시 연료를 아끼고, 표적 18km 종말 구간 진입 시 100% 풀스로틀(MAX)을 개방해 44G 고기동·압도적 「회피 불가 구역(NEZ)」을 형성한다.',
      '하부 비대칭 공기흡입구의 스톨을 막기 위해 전투기처럼 롤링 후 피치로 꺾는 뱅크-투-턴(BTT)으로 기동하며, 근거리 급반전 시 짧은 롤 정렬 지연이 발생한다.',
      '무리한 고받음각(>16°) 기동 중에는 낮은 확률로 인테이크 스톨(Flameout)이 일어날 수 있으나, 연료가 보존되며 저받음각·초음속(마하 1.65+) 회복 시 자동 재점화된다.',
      '별칭은 「미티어(운석)」.'
    ]
  },
  mk83: {
    title: 'Mk 83 (1,000 lb GP Bomb)',
    sub: '무유도 자유낙하 범용 항공폭탄',
    lines: [
      '공기역학적으로 다듬어진 강철 탄체 내부에 고폭약을 충전한 1,000파운드(약 454kg)급 표준 무유도 항공폭탄.',
      '유도 장치가 없어 전파 방해나 기만체의 영향을 전혀 받지 않으며, HUD에 표시되는 탄착 예측점(CCIP)을 지상 표적에 일치시켜 투하하면 반경 35m 내의 방공망 묶음을 일거에 제압할 수 있다.',
      '조종사들 사이에서 불리는 별칭은 유선형 탄체에서 유래한 「슬릭(매끈이)」.'
    ]
  },
  mk84: {
    title: 'Mk 84 (2,000 lb GP Bomb)',
    sub: '무유도 자유낙하 대형 항공폭탄',
    lines: [
      'Mk 80 시리즈 중 가장 거대한 2,000파운드(약 907kg)급 대구경 무유도 범용 항공폭탄.',
      '장착 시 기체의 롤과 피치 기동성이 눈에 띄게 둔화될 만큼 무겁지만, 투하 시 반경 45m에 달하는 강력한 폭발 범위와 높은 중심 피해량으로 밀집된 지상 표적과 강화 시설물을 확실하게 파괴한다.',
      '조종사들 사이에서 불리는 별칭은 「슬릭(매끈이)」 혹은 「철제 망치」.'
    ]
  },
  fab1500: {
    title: 'FAB-1500 (1,500 kg GP Bomb)',
    sub: '초대형 무유도 고폭 항공폭탄',
    lines: [
      '러시아 항공우주군이 운용하는 1.5톤(3,300파운드)급 초대형 무유도 고폭 항공폭탄.',
      '압도적인 작약량을 바탕으로 반경 55m의 광범위한 초토화 반경과 900에 달하는 중심 파괴력을 지녀, 강화 콘크리트로 방호된 미사일 사일로조차 단 한 발의 직격으로 완파할 수 있다.',
      '분류명은 러시아어로 고폭 항공폭탄을 뜻하는 「FAB(고폭탄)」.'
    ]
  },
  'GBU-39': {
    title: 'GBU-39/B SDB (Small Diameter Bomb)',
    sub: '소형 RCS 정밀 활공폭탄 (다중 표적 동시타격 INS/GPS)',
    lines: [
      '내부 무장창과 BRU-61/A 4연장 공압 랙에 다량 수납되는 250파운드급 소구경 정밀유도 활공폭탄.',
      '투하 직후 등 쪽의 「다이아몬드 백(DiamondBack)」 접이식 날개가 펼쳐져 최대 55km 밖까지 활공하며, 극도로 작은 탄체 반사 면적(소형 RCS) 덕분에 적 함대 ESSM·CIWS 요격 탐지 거리를 절반 이하로 억제한다.',
      '소구경 탄두 특성상 폭발 반경은 18m로 정밀한 대신 직격 관통력(피해 800)이 뛰어나며, 전술 맵(M키) 다중 표적 일제 투하(Ripple Salvo)와 전방 자동 포착을 지원한다.',
      '별칭은 소구경 폭탄을 뜻하는 「SDB」.'
    ]
  },
  kab500: {
    title: 'KAB-500Kr',
    sub: 'TV 광학 정밀유도 활공 폭탄',
    lines: [
      '500kg급 범용 폭탄에 TV 전자광학 시커와 조종 날개를 결합한 러시아제 정밀유도 폭탄.',
      '공대지 미사일처럼 프리캠 시선으로 지상의 목표 지점을 지정해 투하하면 낙하하는 동안 스스로 날개를 움직여 목표 좌표로 선회(최대 3G)하지만, 자체 추진 모터가 없으므로 충분한 고도와 속도를 확보한 상태에서 투하해야 한다.',
      '분류명은 러시아어로 교정식 항공폭탄을 뜻하는 「KAB(교정 폭탄)」.'
    ]
  },
  'AGM-65': {
    title: 'AGM-65 Maverick',
    sub: 'EO/IIR 이동 표적 추적 단·중거리 전술 공대지 미사일',
    lines: [
      '서방권 전술기들이 가장 널리 운용하는 대표적인 Fire & Forget 정밀 공대지 미사일.',
      '조준 화면(Alt 프리캠/TGP 연동)으로 최대 20km 밖의 지상·함선 표적을 지정해 발사하면 EO/IIR 시커가 조준점 인근의 이동 차량과 함선에 자동 락온해 끝까지 추적한다.',
      '발사 후 4.5초간 고체로켓 모터로 가속한 뒤 활공하며 돌입하므로 방공포대 사거리 밖에서 SAM과 기갑·함선을 안전하게 저격할 수 있다.',
      '별칭은 「매버릭(이단아)」.'
    ]
  },
  'Kh-69': {
    title: 'Kh-69 Stealth Cruise Missile',
    sub: '장거리 스텔스 지형추적 정밀 순항미사일 (ALCM)',
    lines: [
      'Su-57의 내부 무장창 규격에 맞춰 사각형 단면과 스텔스 형상으로 설계된 러시아의 차세대 장거리 공대지 순항미사일.',
      '전술 맵(M키)에서 목표 지점을 찍고 발사하면 별도의 수동 조작 없이 스스로 전방의 산악·협곡 지형을 감지하여 능선 위로 초저공 지형회피(TERCOM) 비행을 수행한다.',
      '목표 4.2km 이내 종말 구간에서는 구형 대함미사일의 단순 S자 기동을 넘어, 고도와 좌우 방향을 모두 불규칙하게 비트는 3차원 랜덤 회피 기동(3D Erratic Jinking)으로 적 CIWS의 탄도 예측을 완전히 무력화하며 내리꽂힌다.',
      '분류명은 차세대 스텔스 순항유도탄 「Kh-69」.'
    ]
  },
  'Kh-59ME': {
    title: 'Kh-59ME Ovod-ME',
    sub: '장거리 TV 데이터링크 수동유도 순항미사일',
    lines: [
      '소형 터보팬 엔진을 장착하여 장거리 비행을 수행하는 러시아제 TV 수동유도 공대지 미사일.',
      '발사 직후 화면 우측 상단에 미사일 기수 카메라 영상(PIP)이 송출되며, 조종사가 방향키(상하좌우)로 미사일의 비행 궤적을 직접 조종하여 산악 지형 너머나 원거리의 표적에 정밀하게 꽂아 넣을 수 있다.',
      '모기가 고속으로 비행하던 상태에서 발사할수록 미사일의 순항 상한 속도 또한 함께 높아진다.',
      '나토 코드명은 「카주(피리)」.'
    ]
  },
  'Kh-29TE': {
    title: 'Kh-29TE (AS-14 Kedge)',
    sub: '초음속 고체로켓 & TV 종말유도 중(重)공대지 미사일',
    lines: [
      '대형 탄두를 탑재하여 교량, 벙커, 군함 등 견고한 표적을 일격에 파괴하는 690kg급 초음속 중공대지 미사일.',
      '발사 직후 7초간 강력한 고체로켓으로 마하 1.7(580m/s)까지 급가속한 뒤 고에너지 활공으로 지정 목표에 고속 접근한다.',
      '목표 반경 10km 이내에 진입하면 PIP 시커 화면을 통해 정밀 조준점을 최종 확정(우측 Shift)하여 고속 급강하 타격한다. 나토 코드명은 「켓지(작은 닻)」.'
    ]
  },
  'Kh-31P': {
    title: 'Kh-31P (AS-17 Krypton)',
    sub: '고도 연동 램제트 초음속 대레이더 미사일 (ARM)',
    lines: [
      '적의 지대공 미사일(SAM) 포대나 방공함정의 레이더 안테나를 파괴하기 위해 개발된 램제트 추진 초음속 대레이더 미사일.',
      '적 레이더가 아군기를 락온하거나 전파를 방사할 때 발사 가능하며, 대기밀도에 따라 해수면에서는 마하 2.0(680m/s), 고고도(6km 이상)에서는 마하 3.1(1,000m/s)로 초고속 역추적한다.',
      '고고도에서 발사할수록 훨씬 빠른 속도로 방공망을 침묵시킬 수 있으며 종말 구간에서 불규칙 좌우 회피 기동으로 CIWS를 교란한다.',
      '나토 코드명은 「크립톤(원소기호 36번)」.'
    ]
  },
  'Kh-47M2': {
    title: 'Kh-47M2 Kinzhal',
    sub: '성층권 준탄도 극초음속 공중발사 탄도미사일 (ALBM)',
    lines: [
      '이스칸데르 전술 탄도미사일을 공중 발사용으로 개조하여 성층권에서 극초음속으로 타격하는 전략 대지·대함 미사일.',
      '발사 후 고도 30,000m 성층권까지 급상승해 마하 8~9의 극초음속으로 순항하다가, 고도 12km 이하 밀집 대기권으로 급강하하면서 공기저항으로 마하 4.6(1,550m/s) 수준까지 감속하며 준탄도 고속 S자 회피 기동으로 내리꽂힌다.',
      '압도적인 하강 에너지와 종말 기동 덕분에 적 함대의 장거리 요격망을 뚫고 반경 55m에 막대한 피해를 입힌다.',
      '별칭은 「킨잘(단검)」.'
    ]
  },
  'AGM-84': {
    title: 'AGM-84 Harpoon',
    sub: '시스키밍 & 종말 팝업 급강하 능동 레이더 대함 미사일',
    lines: [
      '서방권 해군 및 공군의 표준 중장거리 터보젯 대함 유도탄.',
      '전술 맵(M키)에서 지정한 함선 좌표를 향해 해수면 위 12m 고도로 아음속(마하 0.85) 시스키밍 비행을 수행하며, 목표 15km 진입 시 자체 능동 레이더로 적함을 포착한다.',
      '목표 함선 1.6km 전방에 도달하면 120m 상공으로 급상승하는 종말 팝업(Pop-up) 후 갑판으로 수직에 가깝게 급강하하여 적함의 수평 방어선과 CIWS를 교란한다.',
      '별칭은 「하푼(작살)」.'
    ]
  },
  'Kh-35': {
    title: 'Kh-35 Uran (AS-20 Kayak)',
    sub: '극초저공(4m) 시스키밍 능동 레이더 대함 미사일',
    lines: [
      '러시아 해군 및 항공우주군이 운용하는 터보팬 추진 극초저공 시스키밍 대함 유도탄.',
      '해수면 위 8m 고도로 은밀히 접근하다가 목표 3km 이내 종말 구간에서는 파도 위 단 4m까지 고도를 더 낮춰 함선 레이더 수평선과 CIWS 탄도를 회피한다.',
      '종말 S자 회피 기동과 함께 적함의 수선부를 정밀 타격한다. 별칭은 「우란(천왕성)」.'
    ]
  },
  'DIRCM': {
    title: '101KS-O DIRCM (Directional IR Countermeasure)',
    sub: '전방 반구 지향성 레이저 적외선 방해 시스템 (자동 가동)',
    lines: [
      'Su-57의 조종석 후방 상단과 기수 하단에 장착된 광학 레이저 방어 포탑으로, 미사일 접근 경보와 연동되어 별도 조작 없이 항시 자동으로 작동한다.',
      '기수 전방 180° 이내로 접근하는 적의 적외선 미사일 1기에 고출력 적색 변조 레이저를 최대 1.5초간 조사하여, 조사 시간에 비례해 미사일 유도력을 0%까지 깎고 1.5초 도달 시 락온을 완전히 풀어버린다.',
      '동시에 1기의 미사일에만 대응할 수 있으며, 3회 연속 작동이 가능한 축전 슬롯을 갖추고 있다.',
      '별칭은 「솔라 블라인더(태양의 눈뽕)」.'
    ]
  },
  'ALQ-99': {
    title: 'AN/ALQ-99 Tactical Jamming System',
    sub: '고출력 광역 전술 전자전 재밍 포드 (ECM)',
    lines: [
      '기체 하부와 주익 파일런에 장착되어 기수 하단 램 에어 터빈으로 자체 전력을 생산하는 고출력 전자전 포드.',
      '작동 시 45초 동안 반경 50km 이내의 모든 적 레이더 유도 미사일의 유도 가속도를 30%로 급감시키고 채프 기만 확률을 높이며, 반대로 아군 미사일의 유도 성능은 1.5배로 증폭시킨다.',
      '총 3개의 충전 슬롯을 가지며 사용 후 슬롯당 60초의 냉각·재충전 시간이 필요하다.',
      '별칭은 「재밍 포드(전파 교란기)」.'
    ]
  },
  M61: {
    title: 'M61A1 / M61A2 Vulcan (20mm)',
    sub: '6연장 20mm 개틀링 내장 기관포',
    lines: [
      '서방권 전투기의 표준 무장으로 자리 잡은 20mm 6연장 개틀링 기관포.',
      '분당 6,000발(초당 100발)의 높은 연사 속도와 안정적인 탄도를 갖추고 있으며, 레이더 락온 시 HUD에 표시되는 선두 예측 조준원에 맞춰 사격하면 근접전에서 적기를 순식간에 격추할 수 있다.',
      '별칭은 로마 신화의 대장장이 신에서 따온 「발칸(불카누스)」.'
    ]
  },
  'M61A2': {
    title: 'M61A2 Vulcan (20mm)',
    sub: '경량화 6연장 20mm 개틀링 내장 기관포',
    lines: [
      '기존 M61A1 발칸의 포신과 구동부를 경량화하여 스텔스 전투기 내부에 탑재한 20mm 개틀링 기관포.',
      '초당 100발의 압도적인 탄막 형성 능력은 그대로 유지하면서 중량을 줄였으며, 스텔스기가 사격할 때는 무장창/포구 개방으로 인해 일시적으로 스텔스 상태가 해제된다.',
      '별칭은 원형과 같은 「발칸(불카누스)」.'
    ]
  },
  'GIAT 30/M791': {
    title: 'GIAT 30/M791 (30mm)',
    sub: '단포신 30mm 리볼버 내장 기관포',
    lines: [
      '다쏘 라팔 전용으로 개발된 30mm 단포신 7약실 리볼버 기관포.',
      '단포신 구조임에도 분당 2,500발이라는 경이적인 연사 속도를 구현하였으며, 30mm 대구경 고폭소이탄을 사용하여 20mm 발칸보다 한 발당 파괴력이 2.5배 강력하다.',
      '설계 사상에서 유래한 별칭은 「리볼버 캐논」.'
    ]
  },
  'Gsh-30-1': {
    title: 'GSh-30-1 (30mm)',
    sub: '초경량 단포신 30mm 내장 기관포',
    lines: [
      '수호이 계열 전투기에 탑재되는 초경량 대구경 30mm 단포신 기관포.',
      '연사 속도는 초당 30발로 서방권 개틀링보다 느리고 휴행 탄수도 150~250발로 적지만, 한 발 한 발의 위력이 20mm 기관포의 3배에 달해 단 몇 발의 명중만으로도 적기를 공중분해시킨다.',
      '설계자 그랴제프와 시푸노프의 이름을 딴 약칭은 「그샤(GSh)」.'
    ]
  },
  'Gsh-6-23M': {
    title: 'GSh-6-23M (23mm)',
    sub: '초고속 6연장 23mm 개틀링 내장 기관포',
    lines: [
      '분당 9,000~10,000발이라는 현존 최고 수준의 연사력을 자랑하는 괴물 같은 23mm 6연장 개틀링 기관포.',
      '순간 화력은 타의 추종을 불허하나 반동과 발열이 워낙 극심하여, 1.5초 이상 끊지 않고 연속 사격할 경우 포신이 과열되어 기체 자체에 심각한 구조 손상(120 피해)을 입히고 2초간 사격이 정지된다.',
      '경이적인 연사음에서 유래한 별칭은 「지옥의 톱날」.'
    ]
  },
  'GAU-22/A': {
    title: 'GAU-22/A Equalizer 건포드',
    sub: '25mm 4연장 외장 스텔스 개틀링 건포드 · GPU-9/A',
    lines: [
      '내부 고정 기관포가 없는 F-35B와 F-35C의 동체 중앙 하부에 선택 장착되는 저피탐 형상의 25mm 외장 기총 포드.',
      '4연장 회전 포신으로 25mm 고폭소이 철갑탄 220발을 분당 3,300발의 속도로 투사해 기존 20mm 발칸보다 월등한 단발 파괴력과 장갑 관통력을 발휘한다.',
      '근접 공중전과 지상 기총 소사 능력이 크게 향상되는 대신, 외부 포드 장착으로 인해 기체의 스텔스 탐지 거리가 소폭 증가하므로 임무 성격에 따라 탑재 여부를 결정해야 한다.',
      '별칭은 전장의 균형을 맞춘다는 뜻의 「이퀄라이저(Equalizer)」.'
    ]
  },
  b61: {
    title: 'B-61 Mod 12',
    sub: '[기밀 등급: TOP SECRET] 가변 수율 전술 핵폭탄(PAL 암호화)',
    lines: [
      '기존 무유도 핵폭탄에 관성항법과 미익 유도키트를 결합해 정밀 타격 능력을 얻은 전술핵폭탄.',
      '오발 및 탈취 방지를 위해 각군 최고사령부에서 하달하는 35자리의 긴급 행동 메시지 코드를 입력해야만 신관 잠금이 해제되며, 35초 이내에 투하하지 않으면 신관이 잠긴다.',
      '실전에서는 과거 단 한 번 운용된 기록이 있으며, 그 이후에는 사용 기록은 없으나 여전히 현역 등급을 받고 있는 기묘한 무기이다.'
    ]
  },
  'GBU-32': {
    title: 'GBU-32(V)2/B JDAM (1,000 lb)',
    sub: 'F-35B 내부 무장창 전용 1,000파운드급 INS/GPS 정밀유도 활공폭탄',
    lines: [
      '리프트 팬 탑재로 인해 2,000파운드급 폭탄을 내부 무장창에 넣을 수 없는 F-35B를 위해 1,000파운드급 Mk 83 탄체에 위성·관성항법 유도 키트를 결합한 정밀유도폭탄.',
      'GBU-31보다 폭발 반경과 중심 피해량은 약간 낮지만 무게가 절반 수준이라 기동성과 수직이착륙 추중비 확보에 훨씬 유리하며, 최대 26km 밖에서 다중 표적 지정 또는 EOTS 자동 포착으로 정밀 타격한다.',
      '별칭은 합동직격탄을 뜻하는 「제이담」.'
    ]
  },
  'STOVL / VIFF': {
    title: 'STOVL 리프트시스템 · 페가수스 VIFF',
    sub: 'X키 실추력 벡터 회전 · F-35B 200노트 인터록 · 해리어 전속도 VIFF',
    lines: [
      'F-35B의 리프트 팬과 3베어링 노즐은 200노트 이하 저속에서만 0도에서 45도와 90도로 전환되어 단거리 이륙과 수직 착륙을 수행하며, 200노트를 초과하면 인터록으로 차단되고 205노트 이상 가속 시 자동으로 순항 모드로 복귀한다.',
      '반면 해리어 계열의 페가수스 4노즐은 전 속도 영역에서 0도, 45도, 82도, 98도 전방 역추력 각도까지 자유롭게 편향할 수 있어 고속 교전 중에도 폭발적인 급감속과 반전 기동을 구사한다.',
      '98도 브레이킹 벡터를 전개하면 추력이 기수 반대 방향의 역추력으로 작용해 후방 추격기를 강제 오버슈트시키는 실전 「VIFF」 도그파이트를 재현한다.'
    ]
  },
  'GBU-31': {
    title: 'GBU-31(V)3/B JDAM (2,000 lb)',
    sub: '대구경 INS/GPS 정밀유도 활공·관통 폭탄',
    lines: [
      '2,000파운드급 Mk 84 대형 항공폭탄에 관성항법·위성항법 유도 키트와 동체 스트레이크를 결합한 합동 정밀직격탄(JDAM).',
      'F-35C의 대형 내부 주 무장창에 좌우 1발씩 총 2발이 수납되며, 전술 맵에서 최대 2개 좌표를 지정해 일제 투하하거나 기수 전방 표적을 EOTS로 자동 포착해 최대 24km 밖에서 발사 후 망각 방식으로 정밀 타격한다.',
      '2,000파운드 탄두 특유의 막대한 작약량과 정밀 탄착이 결합되어 반경 48m에 650의 강력한 파괴력을 발휘한다.',
      '별칭은 합동직격탄을 뜻하는 「제이담(JDAM)」.'
    ]
  },
  'AGM-88G': {
    title: 'AGM-88G AARGM-ER',
    sub: '차세대 사거리 연장형 초음속 대레이더·다중모드 유도 미사일',
    lines: [
      'F-35C의 내부 무장창에 탑재하기 위해 제어 날개와 추진 기관을 전면 재설계한 최신예 초음속 대레이더/대지·대함 유도 미사일.',
      '전파를 방사 중인 적 방공 레이더를 역추적할 뿐 아니라, INS/GPS와 종말 밀리미터파 능동 레이더 시커로 레이더를 끈 지상 표적이나 적 함선에도 최대 130km 밖에서 발사할 수 있다.',
      '고도 대기밀도에 따라 해수면 마하 2.6(880m/s), 고고도(7km 이상) 마하 4.0(1,320m/s)의 초고속으로 돌입하며 종말 회피 기동으로 1,850의 치명적인 타격을 가한다.',
      '별칭은 진화형 대레이더 유도탄을 뜻하는 「AARGM-ER」.'
    ]
  },
  aim9m: {
    title: 'AIM-9M Sidewinder',
    sub: '단거리 전방위 적외선 유도 공대공 미사일 [Tracking Suspension IRCCM · 공력 35G]',
    lines: [
      '서방권 전투기 및 A-10C 공격기가 널리 운용하는 전방위 적외선 유도 미사일(추력편향 없음 · 순수 공력 35G · 시커 짐벌 한계 ±42°).',
      '플레어 점화로 인한 급격한 적외선 신호 상승이 감지되면 시커 추적을 1.15초간 일시 정지하고 표적의 직전 속도 벡터로 관성 외삽 비행하는 「트래킹 서스펜션(Tracking Suspension) IRCCM」을 탑재하여, 플레어 사출 직후 급기동으로 예측 경로를 벗어나야만 회피할 수 있다.',
      '별칭은 「사이드와인더(방울뱀)」.'
    ]
  },
  cbu87: {
    title: 'CBU-87/B CEM (Combined Effects Munition)',
    sub: '공중 개방형 다목적 확산탄 (202발 BLU-97/B 자탄 내장)',
    lines: [
      'SUU-65B 전술 탄약 디스펜서 내부에 성형작약·파편·소이 효과를 겸비한 BLU-97/B 자탄 202발을 수납한 950파운드급 클러스터 확산탄.',
      '투하 후 자유낙하하다가 설정된 공중 개방 고도에 도달하면 회전하며 외피가 분리되고, 원심력으로 자탄들을 넓은 원뿔 형태로 흩뿌려 반경 115m 일대를 융단 폭격한다.',
      '산개한 SAM·대공포 진지 묶음이나 기갑 행렬을 정밀 조준 없이도 한 번의 투하로 싹쓸이할 수 있는 광역 제압 무장이다.',
      '분류명은 복합효과탄을 뜻하는 「CEM」.'
    ]
  },
  'GAU-8/A': {
    title: 'GAU-8/A Avenger (30mm)',
    sub: '7연장 30mm 대구경 열화우라늄 개틀링 기관포',
    lines: [
      'A-10C 동체 중심선을 따라 기수 하부에 탑재된 인류 역사상 가장 강력하고 거대한 항공기 탑재용 7연장 30mm 개틀링 기관포.',
      '분당 3,900발로 발사되는 탄띠는 5발당 4발의 고폭소이탄과 1발의 열화우라늄 관통탄이 혼합된 「컴뱃 믹스」로 구성되어, 지면 소사만으로도 진지 일대를 초토화한다.',
      '특유의 낮고 웅장한 발사음으로 전장의 아군에게는 사기를, 적에게는 공포를 안겨주는 상징적 무장이며 별칭은 「어벤저(복수자)」.'
    ]
  },
  'LANTIRN': {
    title: 'AN/AAQ-14 LANTIRN Targeting Pod',
    sub: '전천후 열상(FLIR)/TV 표적지시 및 레이저 거리측정 포드',
    lines: [
      'A-10C의 주익 파일런에 장착되어 공대지 무장 선택 시 우측 상단에 고배율 안정화 표적 카메라 화면을 제공하는 타게팅 포드.',
      'T키를 누르면 전방 28km 이내의 지상/해상 표적을 자동으로 포착해 기체가 선회해도 시선을 고정하는 포인트 트랙이 작동하며, 화살표키로 조준점을 미세 이동할 수도 있다.',
      '타게팅 포드가 표적을 물고 있는 동안에는 AGM-65 매버릭 시커가 포드 조준점에 자동 슬레이빙되어, 프리캠으로 일일이 찾지 않고도 즉각적인 연속 정밀 사격이 가능하다.'
    ]
  },
  'ALQ-131': {
    title: 'AN/ALQ-131 ECM Pod',
    sub: '자가방어용 상시 가동 전술 전자전 재밍 포드',
    lines: [
      '저속으로 적 방공망 상공에 오래 체공하는 A-10C와 AC-130J의 생존성을 높이기 위해 외부 파일런에 장착되는 서방권 표준 자가방어 전자전 포드.',
      '별도의 수동 조작이나 충전 대기 없이 출격 내내 항시 자동으로 작동하며, 내 기체를 향해 반경 15km 이내로 접근한 모든 적 레이더 유도 미사일의 추적 신호를 교란해 유도력을 20% 저하시킨다.',
      '재밍만으로는 미사일을 완전히 떼어낼 수 없으므로, 채프 사출과 저고도 지형 차폐·노칭 기동을 병행할 때 생존 효과가 극대화된다.',
      '미군 제식 명칭은 모듈형 전술 전자전 포드 「AN/ALQ-131」.'
    ]
  },
  'M61A2(X-40 varient)': {
    title: 'M61A2 Vulcan 20mm',
    sub: '경량화 6연장 20mm 고속 개틀링 내장 기관포 · X-40 전용',
    lines: [
      'X-40 나이트메어의 동체 중심선 하부에 내장된 개량형 6연장 20mm 개틀링 기관포.',
      '표준 M61A2의 경량 구조를 유지하면서 탄약 적재량을 650발, 연사 속도를 분당 6,600발로 끌어올려 대공 근접전과 지상 표적 소사에서 압도적인 탄막 화력을 투사한다.',
      '중심선 대칭 장착과 16.2kN 반동 제어 설계 덕분에 고속 급기동 중 연속 사격 시에도 조준선 흔들림이 극히 적어 정밀 사격에 최적화되어 있다.',
      '별칭은 원형과 같은 「발칸(불카누스)」.'
    ]
  },
  'GIAT 30/M791(CFA-44 varient)': {
    title: 'GIAT 30/M791 30mm',
    sub: '고출력 단포신 30mm 리볼버 내장 기관포 · CFA-44 전용',
    lines: [
      'CFA-44 노스페라투의 특수 임무 사양에 맞춰 탄약고와 화력을 대폭 강화한 30mm 단포신 7약실 리볼버 기관포.',
      '300발의 넉넉한 적재량과 분당 2,500발 이상 고속 연사, 발당 30 DMG에 달하는 고폭소이탄 화력을 결합해 짧은 점사만으로도 적 전투기를 단번에 격추한다.',
      '착탄 시 미세한 고폭 파편 범위 피해까지 동반하여 근접 도그파이트는 물론 지상 방공 진지 및 경장갑 표적 제압에도 뛰어난 범용성을 발휘한다.',
      '별칭은 원형과 같은 「리볼버 캐논」.'
    ]
  }
};


// =====================================================================
// 미션 5.5 & X-40 NIGHTMARE (ENSI 뇌신경 인터페이스 전진익 박스윙 시작기)
// =====================================================================
const MISSION55 = {
  baseDist: 30000,          // 미션 5 에이스 격추 후 기지 방향으로 30km 추가 비행
  bossHp: 450,              // X-40 보스 체력 450
  initG: 60,                // 초기 기동 한계 60G (AI도 현재 최대 G까지 100% 사용)
  minG: 5,                  // 뇌신경 손상 누적 시 하한선 5G
  degradeRatio: 0.40,       // 현재 최대 G의 40% 이상 사용 시 영구 기동 한계 저하
  degradeRate: 1.35,        // 과부하 조건 충족 시 초당 영구 감소하는 G (기존 4.5 -> 1.35로 대폭 완화)
  gunEnableG: 10,           // 보스 M61A2 기총 사격 조건: 최대 G가 10G 이하로 떨어졌을 때만 발포
  uavTriggerHp: 80,         // 체력 80 이하 도달 시 슬레이브 UAV 2기 사출
  aim9RegenT: 40,           // AIM-9X 40초마다 1발씩 순차 재보급
  aim9Max: 4,               // AIM-9X 최대 4발
};

const RAILGUN = {
  name: 'EML 레일건',
  range: 45000,             // 사거리 45km
  chargeT: 2.2,             // 발사 전 2.2초간 붉은 레이저 조준
  burstCnt: 3,              // 3점사 (전탄 명중 시 375 DMG 일격 격파, 단발 피해는 절제)
  burstGap: 0.22,           // 3점사 간격 0.22초
  cooldown: 20.0,           // 재발사 쿨다운 20초
  muzzle: 4500,             // 탄속 4,500m/s
  directR: 14,              // 직격 판정 반경 (발당 125 데미지)
  grazeR: 50,               // 스침 충격파 판정 반경 (발당 24 데미지)
  directDmg: 125,
  grazeDmg: 24,
  warnConeR: 165,           // 조준선 반경 165m 이내에 플레이어가 있으면 RAILGUN WARNING 표시
  assistConeDeg: 28,        // 플레이어 레일건 리드 조준점 표시 시 기수 자동 보정 작동 각도(28도 이내)
  assistRate: 0.10,         // 레일건 조준점 방향으로 기수를 끌어당기는 보정 각속도(rad/s)
};

const X40_UAV = {
  hp: 20,
  gMax: 20,
  spd: 400,
  gunRate: 2500 / 60,       // GSh-30-2: 분당 2,500발(초당 41.67발)
  gunDmg: 18,               // GSh-30-1(6 * gunDmgMul 3 = 18)과 동일한 단발 피해량
  gunSpread: 0.052,         // 탄퍼짐이 매우 큼
  aimBias: 0.062,           // 조준점 자체가 약간 틀어져 있어 뒤를 잡고도 잘 못 맞춤
};

ACES.x40 = {
  hp: MISSION55.bossHp,
  gLimit: MISSION55.initG,
  aiG: MISSION55.initG,
  radarImmune: false,
  stealthLock: 0,
  code: 'X40',
  callsign: 'MOON 11',      // 카밀 튜이 오마주 콜사인
  unit: 'ESF Special Prototype Evaluation Unit / Project ENSI',
  col: [222, 224, 228],
};
ACES.cfa44 = {
  hp: 90, gLimit: 10, aiG: 9, radarImmune: false, stealthLock: 12000,
  code: 'CFA44', callsign: 'NOSFERATU',
  unit: 'Next-Gen Carrier Stealth Experimental Strike Fighter',
  col: [78, 84, 102],
};
ACES.pwmk1 = {
  hp: 110, gLimit: 11, aiG: 10, radarImmune: false, stealthLock: 20000,
  code: 'PWMK1', callsign: 'PROJECT WINGMAN',
  unit: 'Cordium-Powered Experimental Dominance Fighter',
  col: [58, 62, 74],
};

const X40_TLS_UAV_SPEC = {
  name: 'X-40 TLS UAV',
  maxCount: 4,              // 윙 유닛 좌·우 2기씩 총 4기 탑재 및 사출
  hp: 45,                   // 말레볼제(80)보다 격추되기 쉬운 유리 내구도 (HP 45)
  fuelLb: 10000,            // 자체 연료 10,000 lb
  burnDry: AIRCRAFT.f16.burnDry,
  abMul: 3,
  lb: 220,
  model: 'x40uav',          // MQ-101 기반 람다 전익기 + 하부 저출력 TLS 포드 전용 3D 모델
  // 말레볼제(28G/155°/245°/580) 대비 기동성 소폭 상향
  gMax: 32,
  turnDeg: 175,
  evadeTurnDeg: 270,
  minSpd: 130,
  cornerSpd: 205,
  maxSpd: 620,
  accel: 210,
  decel: 245,
  evadeDetectR: 4400,
  evadeBreakR: 1020,
  mslGuideMul: 0.26,
  // 장탄 무제한 저출력 TLS (에너지 냉각 방식)
  tlsRange: 3200,           // 사거리 3.2km
  tlsConeDeg: 20,           // 정면 ±20° 포착 시 자동 조사
  tlsDur: 2.2,              // 2.2초 연속 레이저 조사
  tlsDps: 65,               // 초당 65 피해 (1회 풀 조사 약 143 DMG)
  tlsCooldown: 2.4,         // 조사 후 2.4초 냉각 (장탄 무제한)
};

const X40_LOADOUTS = [
  { aim120: 8, aim7: 0, aim9: 4, uav45: 4, uavType: 'x40tls' },
  { aim120: 6, aim7: 0, aim9: 4, sdb: 8, uav45: 4, uavType: 'x40tls' },
  { aim120: 6, aim7: 0, aim9: 4, ashm: 4, uav45: 4, uavType: 'x40tls' },
];

AIRCRAFT.x40 = {
  key: 'x40',
  name: 'X-40 Nightmare',
  desc: '6세대 스텔스 실험기 / EML · TLS UAV x4 · 10기 STT',
  emptyLb: 24500,
  fuelLb: 28000,
  wetN: 108000 * LBF,       // 압도적인 가속력과 마하 3+ 최고속도를 위한 대출력 상향
  dryN: 78000 * LBF,
  burnDry: (0.68 * 43500 / 3600) * 0.8,
  abMul: 2.5,
  S: 58.0,
  cd0: 0.0110,              // 초음속 항력 최소화
  k: 0.075,
  clA: 0.095 * R2D,
  aStall: 32 * D2R,
  clMax: 2.35,
  maxAoA: 55 * D2R,
  fcsAoA: 42 * D2R,
  pr: 70 * D2R,
  rr: 190 * D2R,
  yr: 40 * D2R,
  fcsG: 15.0,
  structG: 22.0,
  hp: 180,
  gearH: 2.0,
  gun: 650,
  gunName: 'M61A2(X-40 varient)',
  gunRate: 110,
  gunDmg: 10,
  rwrDeg: 0.02,
  stealthLock: 7000,        // 6세대 무미익 대형 스텔스 피탐 거리 (7km)
  supercruise: true,
  tvc: { g: 12, gNeg: 9.0, gYaw: 6.0, drag: 0.01 },
  maxStt: 10,
  sttPeriphery: 1.5,
  twsPenalty: 0.10,
  hasIrst: true,
  eotsRange: true,
  counterStealth: { normalMul: 1.5, stealthMul: 2.0 },
  hasRailgun: true,
  loadouts: X40_LOADOUTS,
  loadouts2: [X40_LOADOUTS[1], X40_LOADOUTS[0]],
  loadouts3: [X40_LOADOUTS[2], X40_LOADOUTS[0]],
  loadouts4: [X40_LOADOUTS[1], X40_LOADOUTS[0]],
};

SPEAKER_STYLE['롱 캐스터'] = { role: '오시아 국방공군 AWACS 공중 작전통제관', col: '#ffd24a' };
SPEAKER_STYLE['딜러'] = { role: '유지아 연합 해군 AWACS 관제관', col: '#ffd24a' };
SPEAKER_STYLE['Dealer'] = { role: '유지아 연합 해군 AWACS 관제관', col: '#ffd24a', name: '딜러' };
SPEAKER_STYLE['카운트'] = { role: 'STRIDER 2/ OADF WINGMAN', col: '#6cf' };
SPEAKER_STYLE['트리거'] = { role: 'STRIDER 1 / OADF LRSSG', col: '#6cf' };
SPEAKER_STYLE['탈리스만'] = { role: 'GARUDA 1 / Emmerian AF', col: '#6cf' };
SPEAKER_STYLE['조커 1'] = { role: 'JOKER 1 / Federation of Central Usea Navy FAS-830', col: '#6cf' };

// 미션 5.5 정식 등장인물 및 지원 편대 스타일
SPEAKER_STYLE['TCAS Gen.6 Astra'] = { role: 'X-40 뉴럴 커넥트 통제 AI', col: '#ff7a9a' };
SPEAKER_STYLE['달 11'] = { role: 'MOON 11 / X-40 NIGHTMARE', col: '#ff5a5a' };
SPEAKER_STYLE['PTO 전략 통신망'] = { role: 'PTO 전략사령부 광역 채널', col: '#9ef5c0' };
SPEAKER_STYLE['PTO 전략통신망'] = { role: 'PTO 전략사령부 광역 채널', col: '#9ef5c0' };
SPEAKER_STYLE["나이트 5 '부두'"] = { role: 'KNIGHT 5 / PTOS 엔터프라이즈 나이트 편대 (F-35C)', col: '#6ef2b8' };
SPEAKER_STYLE["나이트 2 '블랙 호크'"] = { role: 'KNIGHT 2 / PTOS 엔터프라이즈 나이트 편대 (F-35C)', col: '#6ef2b8' };
SPEAKER_STYLE["베리타스 1 '치히로'"] = { role: 'VERITAS 1 / 제404 항공전자부대 (EA-18G)', col: '#8f8' };
SPEAKER_STYLE["베리타스 2 '코타마'"] = { role: 'VERITAS 2 / 제404 항공전자부대 (EA-18G)', col: '#8f8' };
SPEAKER_STYLE["베리타스 3 '하레'"] = { role: 'VERITAS 3 / 제404 항공전자부대 (EA-18G)', col: '#8f8' };
SPEAKER_STYLE["베리타스 4 '마키'"] = { role: 'VERITAS 4 / 제404 항공전자부대 (EA-18G)', col: '#8f8' };
SPEAKER_STYLE["그리폰 1 '네게브'"] = { role: 'GRIFFON 1 / 중앙아시아 항공사령부 (F-15EX)', col: '#6cf' };
SPEAKER_STYLE["그리폰 2 '갈릴'"] = { role: 'GRIFFON 2 / 중앙아시아 항공사령부 (F-15EX)', col: '#6cf' };
SPEAKER_STYLE["그리폰 3 '우지'"] = { role: 'GRIFFON 3 / 중앙아시아 항공사령부 (F-15EX)', col: '#6cf' };
SPEAKER_STYLE["그리폰 4 '타보르'"] = { role: 'GRIFFON 4 / 중앙아시아 항공사령부 (F-15EX)', col: '#6cf' };
SPEAKER_STYLE["그리폰 5 '제리코'"] = { role: 'GRIFFON 5 / 중앙아시아 항공사령부 (F-15EX)', col: '#6cf' };
SPEAKER_STYLE["페이블 1 '릴리바이스'"] = { role: 'FABLE 1 / PTO군 특수외인부대 (F-16V)', col: '#ffd24a' };
SPEAKER_STYLE["페이블 2 '레드 후드'"] = { role: 'FABLE 2 / PTO군 특수외인부대 (F-16V)', col: '#ffd24a' };
SPEAKER_STYLE["페이블 3 '라푼젤'"] = { role: 'FABLE 3 / PTO군 특수외인부대 (F-16V)', col: '#ffd24a' };
SPEAKER_STYLE["페이블 4 '스노우 화이트'"] = { role: 'FABLE 4 / PTO군 특수외인부대 (F-16V)', col: '#ffd24a' };

SCENARIO[5.5] = {
  title: '긴급 작전. 달의 악몽',
  subtitle: '시각: 2115. 아군 본진 — 미확인 초기동 실험기 긴급 요격',
  ingame: {
    // M5.5_G001 ~ M5.5_G006: 에이스 교전 완료 후 2차 히든 전투 진입
    alert: [
      ['이타노 레이', '에휴, 이제 진짜 끝난거겠지?', 3.4],
      ['플라스크', '이 때를 위해, 냉장고에 루트비어를 아껴뒀지. 착륙하면 같이 먹자!', 4.0],
      ['앨런 터너', '하하하, 내가 루트비어 좋아하는 건 또 어떻게 알고?', 3.6],
      ['제니 호킨스', '…잠깐. 이 노래 뭐야? 어디서 들어봤는데…', 3.6],
      ['앨런 터너', '뭐야. 그 몽골인들은 우리가 다 쓸어버렸잖아?', 3.6],
      ['플라스크', 'ㅇ, 아니야. 이번에는 달라. 오픈 채널이 아니야. 저 녀석 우리 주파수를 알아냈어!', 4.4],
    ],
    // M5.5_G007 ~ M5.5_G012: X-40 등장 및 조우
    bossSpawn: [
      ['TCAS Gen.6 Astra', '뉴럴 커넥트 시스템, 온라인. 작동 개시.', 3.4],
      ['달 11', '…보였다.', 2.4],
      ['플라스크', '우앗! 고열원체 발견! 대체 뭘 하길래 열원인거야!?', 3.8],
      ['이타노 레이', '제기랄, 저 자식 인간은 맞아? 저 정도면 이미 60G 이상이야!', 4.0],
      ['앨런 터너', '미사일이냐!?', 2.4],
      ['달 11', '나침반도 자기력이 없다면 무용하지.', 3.4],
    ],
    // M5.5_G013 ~ M5.5_G017: X-40이 EML 최초 발사(차징)
    emlFirstFire: [
      ['플라스크', '스트레이! 뭔진 몰라도 전자기장 반응이 감지됐어! 놈의 전방에서 피해!', 4.2],
      ['박정현', '자기가속포야! 함선용 무기로 연구되고 있다고 들었는데…', 3.8],
      ['앨런 터너', '전투기에 저걸 달고 있다고? 뭐하는 괴물이야!', 3.6],
      ['플라스크', '저 미확인기의 코드를 X-40으로 할게! 별명은 더럽게 악몽같으니까 나이트메어!', 4.4],
      ['이타노 레이', '작명 센스 좋은데.', 2.6],
    ],
    // M5.5_G018 ~ M5.5_G036: 1차 UAV 사출 + 나이트 편대(F-35C) & 베리타스 편대(EA-18G 전자전) 합류
    uavDeploy1: [
      ['TCAS Gen.6 Astra', '경고. 신경 접속 과부하. 100% 초과.', 3.4],
      ['달 11', '…어시스트. 사출.', 2.6],
      ['앨런 터너', '잘 싸우고 있는데, 저 날파리들은 뭐야!', 3.4],
      ['제니 호킨스', '무인기야! 본 적 있어. 고등학교 때 견학에서…', 3.6],
      ['제니 호킨스', '벨카 코퍼레이션, 이 개자식들!', 3.0],
      ['박정현', '으흑…무리야…우리가 위기를 이겨낼수록…또 다른 고난이 기다리고 있어…', 4.2],
      ['앨런 터너', '정현…', 2.0],
      ['박정현', '우린 여기서 끝인가…', 2.6],
      ['PTO 전략 통신망', '이 멍청이들아! 거기서 포기하지 마!', 3.4],
      ['이타노 레이', '이 목소리...부두, 너냐?', 2.8],
      ["나이트 5 '부두'", '그래, 편대장. 랩터한테 당신이랑 라이트닝을 다 맡기기 불안해서 따라 나왔지!', 4.2],
      ["나이트 2 '블랙 호크'", '저희 나이트 편대가 전투를 지원하겠습니다. 이미 지원군이 오고있습니다.', 4.0],
      ['박정현', '지원군...?', 2.2],
      ['플라스크', '항적 확인! 아군기야! 아군이 오고있어! 기종은...EA-18?', 3.8],
      ["베리타스 3 '하레'", '베리타스 3, 뮤직 온. 우리는 아직 그렇게 유명한 편이 아닌가보네.', 4.0],
      ["베리타스 2 '코타마'", '와스프 편대의 명성은 이미 PTO군 전체에 널리 퍼져있으니까요.', 3.8],
      ["베리타스 4 '마키'", '우리도 질 수 없지! 베리타스 4, 뮤직 온! 저 빠른 비둘기에게 지지 마, 나침반!', 4.2],
      ["베리타스 1 '치히로'", '어쨌든, 전자전은 우리 제404 항공전자부대, 베리타스 편대에게 맡겨둬.', 4.2],
      ['이타노 레이', '아, 카가미. 네가 이렇게 반가운 건 처음인데.', 3.6],
    ],
    // M5.5_G037 ~ M5.5_G043: 2차 증원 — 그리폰 편대 (F-15EX, 8발 암람) 합류
    uavDeploy2: [
      ["그리폰 2 '갈릴'", '너희들, 설마 우리만 빼고 너희끼리 싸우려고 했냐?', 3.8],
      ['플라스크', 'F-15 다수 접근! 저 마크는...', 3.0],
      ["그리폰 3 '우지'", '우리를 못 알아본거야? 뭐, 한 번은 봐주지!', 3.6],
      ["그리폰 4 '타보르'", '저희보다 유명한 그 나침반이 여기에 있으니까요.', 3.6],
      ["그리폰 5 '제리코'", '그래도 변하는 건 없다. 우리는 우리가 해야 할 일을 한다.', 3.8],
      ["그리폰 1 '네게브'", '중앙아시아 항공사령부의 정예인, 우리 그리폰 편대에게 뒤를 맡겨두라고. 햇병아리들아!', 4.4],
      ['앨런 터너', '이스라엘 친구들이 왔나 보군! 근성 있어서 마음에 들어!', 3.8],
    ],
    // M5.5_G044 ~ M5.5_G057: 3차 증원 — 페이블 편대 (F-16V) 합류 & 폴라리스 각성
    uavDeploy3: [
      ["페이블 2 '레드 후드'", '어이! 그 유명하신 나침반 나으리!', 3.4],
      ['플라스크', 'F-16...뭐야, 미익에 ESF군 로고가 있는데...세 줄을 그어서 가려놨잖아?', 4.2],
      ["페이블 3 '라푼젤'", '나침반...스트레이라고 하던가요? 한 번 겨뤄보고 싶었는데.', 3.8],
      ["페이블 4 '스노우 화이트'", 'IFF를 보고 판단해주길 바라지. 우린 지금 아군이니까.', 3.8],
      ["페이블 1 '릴리바이스'", '오세아니아 방면 방위공군 소속...이었던, 현 PTO군 특수외인부대 소속 페이블 편대. 여러분의 곁에서 싸우겠습니다.', 4.8],
      ['박정현', '네 모습이 ESF의 군인들도 움직이게 했나봐! 스트레이!', 3.8],
      ['달 11', '...사람을 이끌고, 모이게 한다. 저것이 나침반...', 3.8],
      ['TCAS Gen.6 Astra', '경고. 신경 접속 과부하 120% 이상. 강제 차단...', 3.8],
      ['달 11', '...거부.', 2.2],
      ['앨런 터너', '이거야 원, 이제 편대장 자리는 내려놔야겠는데.', 3.6],
      ['박정현', '우리가 스트레이를 따라가면, 모두가 우리를 따라와줘.', 3.8],
      ['박정현', '그래. 우리는...북극성(Polaris)이야!', 3.4],
      ['앨런 터너', '폴라리스. 좋은 이름이군.', 2.8],
      ['앨런 터너', '자, 폴라리스 1. 길을 열어줘!', 3.2],
    ],
    g30: [
      ['플라스크', '효과가 있어! X-40의 선회 반경이 눈에 띄게 넓어졌어! 기동 한계가 떨어지고 있어!', 4.2],
    ],
    g15: [
      ['박정현', '적기의 기동 한계가 더욱 떨어졌어! 파일럿의 뇌신경 손상이 한계에 달하고 있어!', 4.0],
    ],
    g10: [
      ['플라스크', 'X-40의 최대 기동력이 급락했어! 하지만 방심하지 마, 놈이 최후의 발악으로 기관포까지 쏠 테니!', 4.4],
    ],
    // M5.5_G058 ~ M5.5_G063: X-40을 격추
    bossKilled: [
      ['달 11', '큭...크흑...!', 2.6],
      ['플라스크', 'ㄴ, 놈이 떨어진다!', 2.8],
      ['PTO 전략통신망', '[환호성]', 2.6],
      ['이타노 레이', '드디어 사라졌군, 이 빌어먹을 전쟁의 망령 녀석.', 3.8],
      ['앨런 터너', '이제 정말 모든게 끝났겠지?', 3.2],
      ['제니 호킨스', '싸움은 됐어! 이제 집에 가자!', 3.4],
    ],
  },
  outro: [
    ['달 11', '큭...크흑...!'],
    ['플라스크', 'ㄴ, 놈이 떨어진다!'],
    ['PTO 전략통신망', '[환호성]'],
    ['이타노 레이', '드디어 사라졌군, 이 빌어먹을 전쟁의 망령 녀석.'],
    ['앨런 터너', '이제 정말 모든게 끝났겠지?'],
    ['제니 호킨스', '싸움은 됐어! 이제 집에 가자!'],
  ],
};

AC_FLAVOR.x40 = [
  '유라시아 특수기술연구소가 극비리에 개발한 차세대 6세대 스텔스(7km) 전진익 박스윙 초고기동 실험기.',
  '원형 실험기(MOON 11)는 조종사의 뇌신경을 직결하는 ENSI 신경 과부하 체계를 탑재했으나, 아군 배치 사양(플레이어블 X-40)은 안전성을 위해 ENSI를 제거하고 정안정성 기체 설계와 3차원 추력편향 노즐만으로 극한의 기동성을 구현했다.',
  '동체 하부 30km STT 리드 추적 3점사 「EML 레일건」과 더불어, 좌·우 윙 유닛에 저출력 전술 레이저(TLS · 장탄 무제한)를 탑재한 람다 전익 자율 전투 UAV 4기(7번 슬롯)를 수납해 공중 사출할 수 있다.',
  '진화형 EOTS 광학표적지시체계와 카운터 스텔스 파형 처리로 일반 전투기는 1.5배, 스텔스기는 2배 거리에서 락온하고 최대 10기를 동시에 STT로 묶는 궁극의 제공 전투기이다.',
  '코드네임 및 별칭은 「나이트메어(악몽)」.'
];

WPN_FLAVOR['EML 레일건'] = {
  title: 'EML (Electromagnetic Railgun)',
  sub: '사거리 30km STT 리드 추적 3점사 초고속 전자기 레일건',
  lines: [
    'X-40 나이트메어의 동체 중심선에 내장된 공중발사형 전자기 가속포.',
    '화약 대신 로렌츠 전자기력으로 탄자를 초속 4,500m로 가속하여 발사하며, 발사 버튼 입력 후 1.5초간 축전기 차징과 동시에 STT 락온된 표적의 이동 경로를 정밀 리드 추적한다.',
    '차징이 완료되면 0.25초 간격으로 3발을 연속 점사하며, 탄도 주변 충격파에 스치기만 해도 발당 30의 피해와 기체 요동을, 직격 시에는 발당 140의 치명적인 파괴력을 입힌다.'
  ]
};

WPN_FLAVOR['X-40 TLS UAV'] = {
  title: 'X-40 Wing-Unit TLS UAV (x4)',
  sub: '32G 초고기동 · 장탄 무제한 저출력 TLS(65 DPS × 2.2s) 탑재 람다 전익 자율 UAV',
  lines: [
    'X-40 나이트메어의 좌·우 윙 유닛에서 사출되는 MQ-101 기반 소형 람다 전익 스텔스 무인 전투기 4기(체력 45).',
    'UAV-45 말레볼제와 동일한 초고기동 자율 사냥·스냅 회피 AI를 탑재하면서도 기동성을 한층 끌어올렸으나(32G · 선회 175°/s · 회피 270°/s · 최고속 620m/s), 경량 설계로 내구도가 낮아 적 대공화력이나 미사일에 피격되면 격추될 수 있다.',
    '기총 대신 기체 하부 포드에 장탄 무제한 저출력 TLS 레이저를 탑재해 3.2km 이내 정면 ±20°의 표적에게 2.2초간 연속 조사(65 DPS, 1회 약 143 DMG · 2.4초 냉각)로 정밀 타격을 가한다.'
  ]
};


// =====================================================================
// CFA-44 Nosferatu (유리대포 초고기동 스텔스 타격기 / ADMM 12채널 / UAV-45 x2)
// =====================================================================
BFM_PROFILE.cfa44 = { rateScore: 9.2, radiusScore: 9.4, energyScore: 9.8, cornerSpd: 195, style: 'ONE_CIRCLE' };
RSS_PROFILE.cfa44 = { div: 3.1, pitchBoost: 1.65, damp: 2.3 }; // FCS 해제 시 극단적 받음각 발산(고리스크)

const ADMM_SPEC = {
  name: 'ADMM',
  maxLocks: 12,             // 최대 12발 동시 락온·발사
  dmg: 75,                  // 발당 고정 피해량 75 (표적 잔여 HP / 75 올림만큼 스마트 배분)
  range: 26000,             // 락온 사거리 26km
  fovDeg: 65,               // 전방 다중 포착 시야각 (±65°)
  coldT: 0.35,              // 상·하단 수직 콜드런치 사출 구간(0.35초 후 메인 로켓 점화 및 급선회)
  coldSpd: 32,              // 수직 사출 초기 속도(m/s)
  speed: 1050,              // 순항 최고속도(m/s)
  accel: 340,               // 부스터 점화 가속도
  turn: 95,                 // 초고각 선회율(deg/s)
  gmax: 55,                 // 최대 55G 유도
  reloadT: 22,              // 12발 살보 소진 후 자동 재장전 쿨다운(초)
  radius: 14,               // 근접신관/폭발 반경
  life: 32,
  lb: 85,
};

const UAV45_SPEC = {
  name: 'UAV-45 Malebolge',
  maxCount: 2,              // 최대 2대 탑재 및 사출
  hp: 80,                   // 체력 80 (적 공격에 피격·격추되거나 저공 기동 중 지면 충돌 가능)
  gun: 800,                 // M61A2 800발 탑재 (오직 기총으로만 공대공/공대지 수행)
  fuelLb: 10000,            // 연료 10,000 lb (F-16C 연비 기준 소모)
  burnDry: AIRCRAFT.f16.burnDry,
  abMul: 3,
  lb: 450,
  // [에이스 컴뱃 6 말레볼제 고증 초고기동 UAV 비행 제원]
  gMax: 28,                 // 무인기 한계 28G 초고G 선회 (유인기 G제한 완전 초월)
  turnDeg: 155,             // 기본 선회율 155°/s
  evadeTurnDeg: 245,        // 미사일 회피 스냅 징크 시 순간 선회율 245°/s
  minSpd: 135,              // 급감속 코너링 최저 속력 (m/s)
  cornerSpd: 195,           // 근접 도그파이트 최적 선회 속력 (m/s)
  maxSpd: 580,              // 초고속 추격 최고 속력 (m/s, 약 마하 1.7)
  accel: 185,               // 폭발적인 가속력 (185 m/s²)
  decel: 225,               // 무인기 특유의 급브레이크 감속력 (225 m/s²)
  evadeDetectR: 4200,       // 접근 미사일 감지 및 회피 기동 개시 반경 (m)
  evadeBreakR: 980,         // 종말 스냅 회피로 미사일(ADMM/QAAM/SAAM급 포함) 유도 상실 유발 거리 (m)
  mslGuideMul: 0.28,        // 말레볼제를 노리는 미사일의 유도 가속도 72% 감쇄
};

const CFA44_EML_SPEC = {
  name: 'Purgatorio EML',
  charges: 1,
  twinBarrels: true,
  barrelOffset: 2.2,        // 좌(-2.2m) / 우(+2.2m) 포신 교대 속사 오프셋
  magSize: 12,              // 12발 유한 탄창 (전탄 소진 시 긴 전체 재장전)
  shotCd: 1.0,              // 발당 ~1.0초 초고속 속사 사이클
  magReloadT: 28.0,         // 전체 탄창 소진 후 28초 긴 재장전
  range: 36000,             // 사거리 36km
  chargeT: 0.12,            // 0.12초 즉각 격발
  burstCnt: 1,
  burstGap: 0.1,
  cooldown: 1.0,
  muzzle: 5200,
  directR: 15,
  grazeR: 42,
  directDmg: 300,           // 근거리(<=8km) 최대 직격 300 DMG
  minDirectDmg: 85,         // 원거리(36km) 최소 직격 85 DMG (거리별 선형 감쇄)
  grazeDmg: 55,             // 근거리 스침 55 DMG
  minGrazeDmg: 16,          // 원거리 스침 16 DMG
  falloffStart: 8000,       // 8km까지 최대 화력 유지
  falloffEnd: 36000,        // 36km에서 최소 화력 도달
  assistConeDeg: 28,
  assistRate: 0.14,
};

STORES.missileArm.admm = [0.15];
STORES.missileArm.uav45 = [0.20, 0.20, 0.28, 0.28];

const CFA44_LOADOUTS = [
  { aim9: 2, aim120: 4, aim7: 0, admm: 12, uav45: 2 },
  { aim9: 2, aim120: 6, aim7: 0, uav45: 2, hasRailgun: true, railgunSpec: CFA44_EML_SPEC },
];

AIRCRAFT.cfa44 = {
  key: 'cfa44',
  name: 'CFA-44 Nosferatu',
  desc: '초고기동 스텔스 실험기 / ADMM · Purgatorio EML · UAV-45',
  emptyLb: 38500,
  fuelLb: 13500,            // 내부 연료량 (13,500 lb)
  wetN: 78000 * LBF,        // 쌍발 고출력 엔진 (매우 높은 최고속과 가속력)
  dryN: 49500 * LBF,
  burnDry: (0.76 * 43000 / 3600) * 0.8,
  abMul: 1.5,               // 뛰어난 애프터버너 연비 (연료소모 1.5배만 증가)
  S: 76.0,
  cd0: 0.0145,              // 낮은 기생항력으로 빠른 최고속도 달성
  k: 0.115,
  clA: 0.085 * R2D,
  aStall: 25 * D2R,         // 슈퍼 호넷(26°) 바로 아래의 높은 실속 임계각
  clMax: 1.75,
  maxAoA: 38 * D2R,
  fcsAoA: 34 * D2R,
  stallDrop: 2.35,          // 실속 임계각 초과 시 양력이 급격히 붕괴되어 실속 회복이 매우 느림
  pr: 58 * D2R,             // Su-57 펠론과 동급의 기동성
  rr: 150 * D2R,
  yr: 34 * D2R,
  fcsG: 10,
  structG: 13,
  hp: 115,                  // 내구도 115 (유리대포)
  gearH: 1.9,
  gun: 300,
  gunName: 'GIAT 30/M791(CFA-44 varient)',  // 30mm 고속 리볼버 기관포
  gunRate: 42,
  gunDmg: 30,
  splashR: 15,
  rwrDeg: 1.2,
  stealthLock: 8000,        // 8km 스텔스
  maxStt: 5,                // 5기 동시 STT
  sttPeriphery: 3.5,
  twsPenalty: 0.35,
  supercruise: true,
  hasIrst: true,
  tvc: { g: 7, gNeg: 3.5, gYaw: 0, drag: 0.08 }, // 2축 피치 TVC (요잉 기동향상 불가: gYaw = 0)
  loadouts: CFA44_LOADOUTS,
  loadouts2: CFA44_LOADOUTS,
  loadouts3: CFA44_LOADOUTS,
  loadouts4: CFA44_LOADOUTS,
};

AC_FLAVOR.cfa44 = [
  '함재 운용을 염두에 두고 개발된 차세대 쌍발 스텔스 초고기동 실험 전투기.',
  '임무에 따라 동체 상·하부 무장창에 12채널 전방위 다목적 미사일 「ADMM」(1번 프리셋) 또는 좌·우 포신에서 2발을 독립 장탄·개별 발사하는 고속 「쌍열 EML 레일건」(2번 프리셋) 중 하나를 선택해 탑재한다.',
  '모든 프리셋에서 M61A2 기관포로 무장한 무인 슬레이브 전투기 「UAV-45 말레볼제」 2기(HP 80, 28G 에이스 도그파이트 AI 탑재)를 공중 사출해 자율 엄호·사냥에 투입할 수 있다.',
  '2축 추력편향 노즐과 카나드-델타익 설계로 펠론과 동급의 선회력과 높은 실속 임계각(25°), 뛰어난 애프터버너 연비(x1.5)를 자랑하지만, 기골 경량화로 내구도가 115로 낮고 실속 진입 시 양력 회복이 매우 느려 정교한 에너지 관리가 요구된다.',
  '코드네임 및 별칭은 「노스페라투(불사자)」.'
];

WPN_FLAVOR['쌍열 EML'] = {
  title: 'Twin EML (Dual Electromagnetic Launcher)',
  sub: '2발 독립 장탄 · 좌/우 포신 개별 발사 고속 레일건 (발당 DMG 260 · 슬롯별 16초 충전)',
  lines: [
    'CFA-44 노스페라투 2번 무장 프리셋 선택 시 동체 좌·우 내부 무장창에 병렬 탑재되는 쌍열 전자기 레일건.',
    '좌·우 2개 포신이 독립된 축전기를 사용해 2발 장탄 상태로 운용되며, 1발을 발사한 뒤에도 남은 1발을 원하는 타이밍에 즉시 추가 사격할 수 있다(각 슬롯 16초 독립 재충전).',
    '0.65초의 빠른 차징과 40km 사거리, 발당 직격 260 DMG(스침 60 DMG)의 정밀 저격 화력으로 원거리 적 에이스나 거대무기 부위를 2연타로 정교하게 분쇄한다.'
  ]
};

WPN_FLAVOR.ADMM = {
  title: 'ADMM (All Direction Multi-Purpose Missile)',
  sub: '12채널 스마트 배분 & 상하 콜드런치 다목적 유도 미사일',
  lines: [
    'CFA-44 노스페라투의 동체 상·하부 마이크로 셀에 수납되는 전천후 다목적 미사일.',
    '전방 시야 내의 공중·지상·해상 표적을 자동으로 스캔하여 각 표적의 남은 체력을 정확히 격파할 수 있는 발수(발당 피해량 75 기준)만큼만 최대 12발까지 스마트 배분하여 락온한다.',
    '발사 시 기체 위쪽과 아래쪽으로 수직 콜드런치 사출된 뒤 공중에서 로켓 모터를 점화하며 표적 방향으로 급격히 방향을 꺾어 날아가며, 전량 발사 후 일정 시간의 냉각·재장전을 거쳐 반복 사용할 수 있다.',
    '무장 코드명은 「전방위 다목적 미사일(ADMM)」.'
  ]
};

WPN_FLAVOR['UAV-45'] = {
  title: 'UAV-45 Malebolge (x2)',
  sub: '28G 초고기동 · 급가감속 & 전방위 미사일 회피 AI 탑재 슬레이브 무인 전투기',
  lines: [
    'CFA-44의 주익 하부에서 사출되어 편대 명령과 무관하게 사출 직후 시야에 가장 먼저 들어온 적부터 자율적으로 물고 늘어지는 초고기동 무인 전투기(내구도 80).',
    '인간 파일럿의 한계를 초월한 28G 급선회(최대 245°/s)와 폭발적인 가감속(가속 185m/s² · 급감속 225m/s²) 능력을 갖추고 있어, 원작(AC6)에서 ADMM·QAAM·SAAM을 모조리 피해내던 악명 높은 무인기 특유의 변칙 스냅 회피 기동을 그대로 재현한다.',
    '10,000파운드의 자체 연료와 800발의 M61A2 20mm 기관포를 탑재해 적기의 꼬리에 즉각 달라붙어 정밀 리드 사격을 퍼붓는다.',
    '코드네임 및 별칭은 「말레볼제(지옥 제 8옥)」.'
  ]
};


// =====================================================================
// PW-Mk.I (코디움 추진 실험기 / 추중비 2.8 / BML-U 46발 일제 사격 마이크로 미사일 / 저출력 고속 EML / AOA 리미터)
// =====================================================================
BFM_PROFILE.pwmk1 = { rateScore: 9.8, radiusScore: 10.0, energyScore: 10.0, cornerSpd: 210, style: 'ONE_CIRCLE' };
RSS_PROFILE.pwmk1 = { div: 5.45, pitchBoost: 2.80, damp: 1.0 }; // 극단적 정적 불안정(RSS): 일반 FCS 해제(V키)는 제어 난이도가 매우 높음

const BMLU_SPEC = {
  name: 'BML-U',
  maxLocks: 46,             // 원작 고증: 46발 전탄 일제 사격(Full Salvo) 마이크로 미사일 베이
  dmg: 24,                  // 발당 피해량 24 (46발 일제 사격 시 총합 1,104 피해 투사)
  fullSalvo: true,          // 잔여 HP 기반 부분 발사가 아니라 시야 내 포착된 표적들에 46발 전탄을 일제 배분·사격!
  range: 34000,             // ADMM(26km)보다 강화된 34km 사거리
  fovDeg: 85,               // 전방 ±85° 광각 다중 포착
  coldT: 0.3,              // 콜드런치 사출 구간(0.3초 후 코디움 마이크로 부스터 점화)
  coldSpd: 38,
  speed: 1100,              // ADMM(1050m/s)보다 빠른 초고속 순항
  accel: 440,
  turn: 140,                // ADMM(95°/s)보다 대폭 강화된 초고각 선회율(140°/s)
  gmax: 60,                 // 최대 60G 유도
  reloadT: 28,              // 1회 살보 발사 시 28초 전체 재장전 쿨다운
  radius: 14,
  life: 40,
  lb: 18,                   // 46발 완충 시 총중량 약 828lb (기존 24발x35lb=840lb와 동일하여 추중비 2.8 유지)
};

const PW_EML_SPEC = {
  name: '코디움 RG',
  range: 44000,             // 사거리 44km
  chargeT: 0.85,            // 0.85초 코디움 코일 차징
  burstCnt: 1,              // 단발 광역 코디움 포
  burstGap: 0.1,
  cooldown: 12.0,           // 12초 재장전 (저직격 + 광역 + 8초 잔류 궤적 특화)
  muzzle: 6000,
  directR: 18,
  grazeR: 58,
  directDmg: 145,           // 발당 직격 피해는 대폭 하향(145 DMG), 대신 광역 폭발 + 8초 궤적 DoT로 승부
  grazeDmg: 55,             // 충격파 스침 55 DMG
  aoeRadius: 95,            // 탄착·명중점 반경 95m 코디움 광역 폭발
  aoeDmg: 115,              // 광역 코디움 폭발 피해 115 DMG
  trailDur: 8.0,            // 8초간 붉은 코디움 고열 피해 궤적 잔류
  trailRadius: 68,          // 궤적 반경 68m 통과·체류 시 지속 화상
  trailDps: 52,             // 초당 52 지속 피해 (0.25초 주기)
  trailMaxLen: 18000,       // 최대 18km 공중 궤적 형성
  assistConeDeg: 28,
  assistRate: 0.14,
};

const AOA_LIMITER_SPEC = {
  maxG: 40,                 // 활성화 동안 구조 피해 없이 40G 수준의 초고속 기수 지향
  pitchMul: 4,           // 피치 기동성 증폭 배율
  rollMul: 2,            // 롤 기동성 증폭 배율
  yawMul: 1.50,
  maxAoA: 78 * D2R,         // 실속/받음각 제한 해제 (프로젝트 윙맨식 드리프트 기동)
  mslGuideMul: 0.5,         // 나를 추적 중인 모든 미사일(IR/ARH/SARH/SAM)의 유도력 50% 반감
  cdMultiplier: 8,          // 사용 시간(초) * 8배의 쿨다운 적용 (해제 순간부터 쿨다운 개시)
  drag: 0.055,
};

STORES.missileArm.bmlu = [0.12];

const PWMK1_LOADOUTS = [
  { aim9: 4, aim120: 4, aim7: 0, bmlu: 46 },
];

// 추중비 2.8 세팅: 공허중량 31,000 lb + 기본 무장 약 1,500 lb + 코디움 코어 질량 5,000 lb ≈ 37,500 lb 전투중량 기준,
// 애프터버너 추력 105,000 lbf (105,000 / 37,500 = 추중비 2.80!)
// 연료(fuelLb): 99,999 lb + burnDry 극소량(코디움 열핵 제트 엔진이라 사실상 무한 연료)
// 항력(cd0: 0.03, k: 0.20): 극단적인 추중비를 제어하고 속도 상한 균형을 맞추되 급선회 실속 완화
AIRCRAFT.pwmk1 = {
  key: 'pwmk1',
  name: 'PW-Mk.I',
  desc: '코디움 실험기 / BML-U · 코디움 RG · Dual HGP · AOA',
  emptyLb: 31000,
  fuelLb: 99999,            // 코디움 동력원 (사실상 무제한 연료)
  cordiumFuelWeightLb: 5000,// 연료 표시량은 99,999lb이나 코디움 반응로의 실제 물리 질량은 5,000lb로 고정해 추중비 2.8 보장
  wetN: 105000 * LBF,       // 전투중량 대비 추중비 2.8 (극단적인 가속·수직 상승력)
  dryN: 72000 * LBF,
  burnDry: 0.2,            // 코디움 엔진: 연료가 거의 줄지 않음
  abMul: 1.2,
  S: 68.0,
  cd0: 0.03,               // 큰 기본 기생항력
  k: 0.20,                 // 선회 유도항력 완화 (0.30 -> 0.20)
  clA: 0.088 * R2D,
  aStall: 27 * D2R,
  clMax: 1.90,
  maxAoA: 42 * D2R,
  fcsAoA: 36 * D2R,
  pr: 64 * D2R,
  rr: 175 * D2R,
  yr: 38 * D2R,
  fcsG: 11,
  structG: 14,
  hp: 130,                  // 내구도 130 (유리대포 보강)
  gearH: 1.9,
  gun: 550,
  gunName: 'Dual HGP',      // 프로젝트 윙맨 시그니처 쌍열 중기관포 (550발 · 16발/s · 34 DMG)
  gunRate: 16,
  gunDmg: 34,
  rwrDeg: 0.5,
  stealthLock: 20000,       // 20km 스텔스
  cmSlots: 3,               // 기만체 총 30세트이나 3발 장탄 슬롯으로만 운용 가능
  maxStt: 6,
  sttPeriphery: 2.5,
  twsPenalty: 0.25,
  supercruise: true,
  hasIrst: true,
  ammoNames: { aim120: 'R-77', aim9: 'R-73' }, // R-73 4발, R-77 4발
  hasRailgun: true,
  railgunSpec: PW_EML_SPEC, // 0번 슬롯: 코디움 RG (560 데미지, 1.0초 차징, 34초 쿨다운, 50km)
  hasAoaLimiter: true,      // X키(또는 AOA 리미터 토글): 프로젝트 윙맨식 40G 무피해 기수 기동 + 적 미사일 유도력 반감 + 회피각 HUD 가이드 (사용시간 * 8 쿨다운)
  loadouts: PWMK1_LOADOUTS,
  loadouts2: PWMK1_LOADOUTS,
  loadouts3: PWMK1_LOADOUTS,
  loadouts4: PWMK1_LOADOUTS,
};

AC_FLAVOR.pwmk1 = [
  '다국적 용병 기술단이 코디움 지열 반응로와 발전형 비행제어 체계를 결합해 완성한 궁극의 초고기동 실험 전투기.',
  '코디움 엔진에서 뿜어져 나오는 추중비 2.8이라는 상식을 초월한 추력과 사실상 무한에 가까운 연료 지속력을 지녔으나, 기체 형상과 방열 구조로 인해 공기저항이 크고 장갑을 덜어내 내구도가 130으로 낮다. 또한 기만체도 30세트 중 한 번에 3발 장탄 슬롯으로만 운용할 수 있다.',
  '특수 장비인 「AOA 리미터(X키)」를 가동하면 구조 손상 없이 40G 수준의 초고속 기수 들기가 가능해지며, 작동 중에는 나를 추적하는 모든 미사일의 유도력이 절반으로 깎이고 HUD에 최적 회피각 가이드가 표시된다. 단, 해제 시 사용 시간의 8배에 달하는 냉각 쿨다운이 적용되며, 극단적인 정적 불안정 설계 탓에 일반 FCS 해제는 제어 난이도가 극도로 높다.',
  '무장으로는 R-73 4발·R-77 4발과 함께 저연사·초고화력 쌍열 중기관포 「Dual HGP」(550발 · 16발/s · 발당 34 DMG)를 기본 탑재하며, 46발 마이크로 미사일을 전탄 일제 사격하는 「BML-U」와 단발 560 DMG로 거대 함선·보스 부위를 일격에 분쇄하는 「코디움 RG」(34초 쿨다운 · 50km)를 동시에 운용한다.',
  '프로젝트 코드명은 「프로젝트 윙맨 마크 원(PW-Mk.I)」.'
];

WPN_FLAVOR['BML-U'] = {
  title: 'BML-U (Burst Missile Launcher - Universal)',
  sub: '46연장 전탄 일제 사격 마이크로 미사일 발사기 (46발 살보 · 발당 DMG 24 · 총합 1,104 · 28초 장전)',
  lines: [
    'PW-Mk.I의 동체 상·하부 다연장 마이크로 셀에 탑재된 전방위 군집 미사일 발사 시스템.',
    '원작 고증에 맞춰 단 한 번의 격발로 무려 46발의 마이크로 미사일을 전탄 일제 사출(Full Salvo)하며, 발당 피해량은 24(전탄 명중 시 도합 1,104 피해)로 사거리(34km)와 초고각 선회 기동성(140°/s · 60G)이 극대화되어 있다.',
    '시야(전방 ±85°) 내의 모든 적 표적에게 각 표적을 격파할 만큼 1차 스마트 배분한 뒤, 남은 미사일도 포착된 표적들에게 끝까지 순환 분배하여 무조건 46발 전탄을 한 번에 쏟아붓고 28초간 냉각·재장전에 들어간다.'
  ]
};

WPN_FLAVOR['코디움 RG'] = {
  title: 'Cordium Railgun',
  sub: '코디움 반응로 직결 초고화력 전자기 레일건 · 560 DMG · 50km · 34초 재장전',
  lines: [
    'PW-Mk.I의 코디움 열핵 반응로 출력을 직접 축전기에 쏟아부어 초속 6,200m의 초고속으로 전자기 탄자를 가속하는 궁극의 단발 주포.',
    '1.0초 차징 후 사거리 50km까지 직격 560 DMG와 충격파 스침 120 DMG의 가공할 관통 화력을 투사해 적 대형 함선과 거대무기 핵심 부위를 일격에 분쇄한다.',
    '발사 시 발생하는 막대한 열에너지를 식히기 위해 34초의 재충전 시간이 필요하므로, AOA 리미터로 기수를 정확히 정렬한 결정적 순간에 발사하는 것이 핵심이다.',
    '별칭은 동력원에서 유래한 「코디움 레일건」.'
  ]
};

WPN_FLAVOR['Dual HGP'] = {
  title: 'Dual HGP',
  sub: '저연사·초고화력 쌍열 중기관포 · 550발 · 초당 16발 · 발당 34 DMG',
  lines: [
    'PW-Mk.I 동체 좌·우에 대칭 내장된 프로젝트 윙맨 시그니처 대구경 쌍열 중기관포.',
    '일반 20mm 발칸보다 연사 속도는 초당 16발로 느리지만 단발 피해량이 무려 34 DMG에 달하고 550발의 넉넉한 탄약을 보유해, 단 몇 발의 명중만으로도 적 전투기를 두 동강 내버린다.',
    '중심선 대칭 배치로 반동 흔들림이 적어 AOA 리미터 급선회 드리프트 직후 적기 기체에 정밀한 대구경 점사를 꽂아 넣는 데 최적화되어 있다.',
    '별칭은 중화기 건 포드의 약자인 「헤비 건 포드(HGP)」.'
  ]
};

WPN_FLAVOR['저출력 EML'] = WPN_FLAVOR['코디움 RG'];

WPN_FLAVOR['AOA 리미터'] = {
  title: 'AOA Limiter Module (Project Wingman Flight System)',
  sub: '40G 무피해 초고기동 & 적 미사일 유도력 50% 반감 + 회피각 HUD 표시 (X키 토글)',
  lines: [
    'PW-Mk.I 전용 비행제어 오버라이드 모듈. X키로 활성화하는 동안 기체 구조 손상이 완전히 면제되며 최대 40G 수준의 폭발적인 피치·기수 지향 기동이 가능해진다.',
    '가동 중에는 코디움 플라즈마 교란장이 형성되어 나를 노리는 모든 미사일의 유도 가속도를 절반으로 약화시키고, HUD에 미사일과 직교하는 최적 회피 방향을 실시간으로 표시해 준다.',
    '단, 해제하는 순간 「가동했던 시간 × 8배」의 재충전 쿨다운이 발생하므로 필요한 순간에만 짧게 끊어 쓰는 정교한 시간 관리가 요구된다.'
  ]
};


// =====================================================================
// 미션 6: 탈취된 창공 — AAS (Aerial Arsenal Ship / 아스널 버드) 요격 작전 & 7개 편대 대집결
// =====================================================================
const MISSION6 = {
  startPos: [0, 3200, 0],
  aasStartPos: [0, 3500, 14500],
  aasSpdKt: 400,                 // AAS 순항 속도 400kt (약 205.8 m/s)
  aasSpd: 400 / 1.944,
  aasOrbitR: 14500,              // 매우 큰 선회 반경 (완만한 선회)
  aasAlt: 3500,
  reinforceInterval: 60,         // 임무 시작 후 1분(60초)마다 아군 편대 증원 (총 7개 편대)
  mainPropHp: 2800,              // 주 프로펠러 2개 체력 (각 1회 재생 — 도합 11,200 HP)
  mainPropRegenT: 16,            // 주 프로펠러 파괴 후 1회 재생까지 걸리는 시간(초)
  subPropHp: 1450,               // 보조 프로펠러 6개 체력 (도합 8,700 HP, 재생 없음)
  bellyCoreHp: 5200,             // 최후 동체 하부 코어(추가 목표물) 체력 (총합 25,100 HP)
  resupplyLineZ: -12000,         // 남쪽 후방 공중 재보급 라인
  resupplyHalfX: 28000,
  resupplyCooldown: 15,
};

const AAS_SPEC = {
  name: 'AAS (Aerial Arsenal Ship)',
  wingspan: 1100,                // 고증 반영: 전폭 1.1km (1,100m, 좌우 -550m ~ +550m)
  // 1) 전방 60도 커버 TLS (전술 레이저 시스템, 반각 30도 = 총 60도)
  tls: {
    name: 'AAS 전방 TLS',
    relPos: [0, -10, 95],
    halfConeDeg: 30,             // 전방 60도(±30도) 커버
    range: 28000,
    chargeT: 1.9,                // 발사 전 조준 경고 시간(초) (코어 노출 시 1.35초로 단축)
    fireT: 5.2,                  // 레이저 지속 조사 시간(초)
    cooldown: 6.8,               // 재발사 쿨다운(초) (코어 노출 시 4.0초로 단축)
    dps: 95,                     // 초당 지속 피해량
    beamR: 30,                   // 빔 피격 반경(m)
    warnConeR: 175,              // 플레이어 근처 조준 시 TLS WARNING 경보 반경(m)
    trackRateDeg: 17,            // 조사 중 레이저 빔 추적 각속도(deg/s)
  },
  // 2) 후방 커버 펄스 레이저 포대 (낮은 연사력, 매우 높은 정확도 및 높은 단발 피해량)
  pulseLaser: {
    name: 'AAS 후방 펄스 레이저',
    relPos: [0, -10, -115],
    range: 9200,
    minRearDot: -0.05,           // 후방 반구 커버
    rate: 2.8,                   // 일반 대공포(18발/s)보다 낮은 연사력 (초당 2.8발, 코어 노출 시 4.5발)
    burstOn: 4.2,
    burstOff: 1.0,
    muzzle: 2050,                // 초고속 레이저 펄스 탄속(m/s)
    dmg: 28,                     // 높은 단발 피해량
    sigma: 0.0042,               // 매우 높은 명중 정밀도
    life: 5.0,
  },
  // 3) 무제한 탄약 SAM 12개 포대 (기동한계 12G, 1.1km 주익 전역에 배치)
  sam: {
    launcherCount: 12,
    range: 34000,
    minRange: 1000,
    salvoInterval: 2.8,          // 12개 발사대에서 순차 살보 발사 주기(초) (코어 노출 시 1.7초)
    salvoSize: 4,                // 1회 살보당 동시 발사 수 (탄약 무제한, 코어 노출 시 6발)
    launcherOffsets: [
      [-440, 10, -28], [-360, 11, -24], [-280, 12, -20], [-200, 13, -16], [-120, 14, -12], [-55, 15, -8],
      [55, 15, -8],    [120, 14, -12],  [200, 13, -16],  [280, 12, -20],  [360, 11, -24],  [440, 10, -28],
    ],
  },
  // 4) MQ-101 무인 전투기(UAV) 사출 패턴 (주기적 웨이브 사출 + 부위 파괴 대응 긴급 사출 + 코어 노출 광폭화 사출)
  uav: {
    name: 'MQ-101',
    periodicInterval: 32,        // 32초마다 정기 무인기 편대 사출
    periodicCount: 6,            // 정기 사출 시 6기 동시 언더윙 콜드런치
    emergencyCount: 8,           // 주 프로펠러 파괴 또는 보조 프로펠러 절반 파괴 시 8기 긴급 사출
    coreOverdriveCount: 10,      // 동체 하부 코어 노출 시 최후 호위 무인기 10기 일제 사출
    maxActive: 18,               // 전장 내 동시 기동 가능한 MQ-101 최대 대수
    hp: 135,                     // MQ-101 내구도 (미사일 1~2발 또는 기총/BML-U 다수 명중 필요)
    gMax: 15,                    // 무인기 특유의 15G 고기동 선회
    spd: 355,
    aim9Stock: 0,                // MQ-101 무인기 AIM-9X 제거 (기관포 전용)
    gunRate: 75,                 // 고속 기관포 연사력
    gunDmg: 5,
    dropDuration: 1.1,           // 주익 하부에서 수직 낙하 후 부스터 점화까지 걸리는 시간(초)
    bayOffsets: [
      [-470, -6, -18], [-350, -6, -22], [-235, -5, -24], [-115, -5, -20],
      [115, -5, -20],  [235, -5, -24],  [350, -6, -22],  [470, -6, -18],
    ],
  },
  // 파괴 목표 부위: 주 프로펠러 2개(1회 재생) + 보조 프로펠러 6개 + 파괴 가능 무장(TLS 200HP[정면 타격], PLSL 140HP[후방 하단 타격], SAM x12 각 120HP[상부 타격], 재생 불가) -> 이후 동체 하부 코어 노출
  parts: [
    { key: 'MAIN_L', name: 'MAIN PROP L', label: '주 프로펠러 L', partType: 'mainProp', relPos: [-175, 2, -76], hp: 2800, radius: 28, regenMax: 1 },
    { key: 'MAIN_R', name: 'MAIN PROP R', label: '주 프로펠러 R', partType: 'mainProp', relPos: [175, 2, -76],  hp: 2800, radius: 28, regenMax: 1 },
    { key: 'SUB_L1', name: 'SUB PROP L1', label: '보조 프로펠러 L1', partType: 'subProp', relPos: [-305, 0, -64], hp: 1450, radius: 22, regenMax: 0 },
    { key: 'SUB_L2', name: 'SUB PROP L2', label: '보조 프로펠러 L2', partType: 'subProp', relPos: [-415, -1, -50], hp: 1450, radius: 22, regenMax: 0 },
    { key: 'SUB_L3', name: 'SUB PROP L3', label: '보조 프로펠러 L3', partType: 'subProp', relPos: [-515, -3, -36], hp: 1450, radius: 22, regenMax: 0 },
    { key: 'SUB_R1', name: 'SUB PROP R1', label: '보조 프로펠러 R1', partType: 'subProp', relPos: [305, 0, -64],  hp: 1450, radius: 22, regenMax: 0 },
    { key: 'SUB_R2', name: 'SUB PROP R2', label: '보조 프로펠러 R2', partType: 'subProp', relPos: [415, -1, -50],  hp: 1450, radius: 22, regenMax: 0 },
    { key: 'SUB_R3', name: 'SUB PROP R3', label: '보조 프로펠러 R3', partType: 'subProp', relPos: [515, -3, -36], hp: 1450, radius: 22, regenMax: 0 },
    { key: 'CORE',   name: 'VENTRAL CORE', label: '동체 하부 코어', partType: 'bellyCore', relPos: [0, -34, -18], hp: 5200, radius: 32, regenMax: 0 },
    // 파괴 가능 무장 부위 (재생 없음, 지정 방향에서만 타격 가능)
    { key: 'TLS',    name: 'TLS UNIT',     label: '전방 TLS 레이저 [정면 타격]', partType: 'aasWeapon', wpnKind: 'tls',  hitDirRule: 'FRONT',      relPos: [0, -10, 95],   hp: 200, radius: 22, regenMax: 0 },
    { key: 'PLSL',   name: 'PLSL TURRET',  label: '후방 펄스 레이저 [후방하단 타격]', partType: 'aasWeapon', wpnKind: 'plsl', hitDirRule: 'REAR_LOWER', relPos: [0, -10, -115], hp: 140, radius: 20, regenMax: 0 },
    { key: 'SAM_1',  name: 'AAM/SAM L6',   label: '상부 SAM 포대 L6 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 0,  hitDirRule: 'TOP', relPos: [-440, 14, -28], hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_2',  name: 'AAM/SAM L5',   label: '상부 SAM 포대 L5 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 1,  hitDirRule: 'TOP', relPos: [-360, 15, -24], hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_3',  name: 'AAM/SAM L4',   label: '상부 SAM 포대 L4 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 2,  hitDirRule: 'TOP', relPos: [-280, 16, -20], hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_4',  name: 'AAM/SAM L3',   label: '상부 SAM 포대 L3 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 3,  hitDirRule: 'TOP', relPos: [-200, 17, -16], hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_5',  name: 'AAM/SAM L2',   label: '상부 SAM 포대 L2 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 4,  hitDirRule: 'TOP', relPos: [-120, 18, -12], hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_6',  name: 'AAM/SAM L1',   label: '상부 SAM 포대 L1 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 5,  hitDirRule: 'TOP', relPos: [-55, 19, -8],   hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_7',  name: 'AAM/SAM R1',   label: '상부 SAM 포대 R1 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 6,  hitDirRule: 'TOP', relPos: [55, 19, -8],    hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_8',  name: 'AAM/SAM R2',   label: '상부 SAM 포대 R2 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 7,  hitDirRule: 'TOP', relPos: [120, 18, -12],  hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_9',  name: 'AAM/SAM R3',   label: '상부 SAM 포대 R3 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 8,  hitDirRule: 'TOP', relPos: [200, 17, -16],  hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_10', name: 'AAM/SAM R4',   label: '상부 SAM 포대 R4 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 9,  hitDirRule: 'TOP', relPos: [280, 16, -20],  hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_11', name: 'AAM/SAM R5',   label: '상부 SAM 포대 R5 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 10, hitDirRule: 'TOP', relPos: [360, 15, -24],  hp: 120, radius: 18, regenMax: 0 },
    { key: 'SAM_12', name: 'AAM/SAM R6',   label: '상부 SAM 포대 R6 [상부 타격]', partType: 'aasWeapon', wpnKind: 'sam', samIdx: 11, hitDirRule: 'TOP', relPos: [440, 14, -28],  hp: 120, radius: 18, regenMax: 0 },
  ],
};

// AAS 전용 12G 기동한계 지대공/공대공 겸용 SAM (탄약 무제한)
WPN.aasSam = {
  name: 'AAS-SAM', seek: 'SARH', guid: 'PN',
  burn: 11, acc: 185, vmax: 1020, coastDecel: 10,
  turn: 14, gmax: 12,            // 기동한계 12G
  life: 42, minSpd: 210, fov: 45, fuze: 18, seekerRange: 7500,
  terrainLook: 120, terrainMargin: 35,
};

// 미션 6 1분 간격 아군 증원 편대 테이블 (1~3차 네임드: 가루다 -> 조커 -> 스트라이더 / 4~7차 비네임드 지원 편대 슬롯)
// 추후 4~7차 편대 대본이 완성되면 unitText, callsignText, members, SCENARIO[6].ingame.wave4~7 대사만 수정하여 즉시 반영 가능
const MISSION6_SQUADRONS = [
  {
    wave: 1,
    squadName: 'GARUDA',
    unitText: 'Emmerian air force, 8th div, 28th Fighter Squadron',
    callsignText: '"GARUDA"',
    badgeCol: '#7dff8a',
    cutsceneType: 'garuda',
    awacsAfter: '나이트워치',
    radioKey: 'wave1_garuda',
    members: [
      { ac: 'f15', code: 'GRD1', label: 'GARUDA 1', tier: 'ace_std', fo: 350, so: -220, yo: 650 },
      { ac: 'f15', code: 'GRD2', label: 'GARUDA 2', tier: 'ace_std', fo: 280, so: 220,  yo: 620 },
    ],
  },
  {
    wave: 2,
    squadName: 'JOKER',
    unitText: 'Federation of Central Usea Navy, FAS-830, 2nd Flight',
    callsignText: '"JOKER"',
    badgeCol: '#ffd24a',
    cutsceneType: 'joker',
    awacsAfter: '딜러',
    radioKey: 'wave2_joker',
    members: [
      { ac: 'f18', code: 'JKR1', label: 'JOKER 1', tier: 'ace',      fo: 220, so: 0,    yo: -120 },
      { ac: 'f18', code: 'JKR2', label: 'JOKER 2', tier: 'ace_std',  fo: 140, so: -240, yo: -160 },
      { ac: 'f18', code: 'JKR3', label: 'JOKER 3', tier: 'ace_std',  fo: 140, so: 240,  yo: -160 },
      { ac: 'f18', code: 'JKR4', label: 'JOKER 4', tier: 'easy_std', fo: 60,  so: 0,    yo: -200 },
    ],
  },
  {
    wave: 3,
    squadName: 'STRIDER',
    unitText: 'OADF, LRSSG, 124TH TACTICAL FIGHTER SQUADRON',
    callsignText: '"STRIDER"',
    badgeCol: '#6cf',
    cutsceneType: 'strider',
    awacsAfter: '롱 캐스터',
    radioKey: 'wave3_strider',
    members: [
      { ac: 'f22', code: 'STR1', label: 'STRIDER 1', tier: 'ace',     fo: -220, so: -280, yo: 80 },
      { ac: 'f15', code: 'STR2', label: 'STRIDER 2', tier: 'ace_std', fo: -320, so: -440, yo: 40 },
      { ac: 'f15', code: 'STR3', label: 'STRIDER 3', tier: 'ace_std', fo: -320, so: -120, yo: 40 },
      { ac: 'f15', code: 'STR4', label: 'STRIDER 4', tier: 'ace_std', fo: -420, so: 40,   yo: 0 },
    ],
  },
  {
    wave: 4,
    squadName: 'WASP',
    unitText: 'PTO Air Force, Special Veteran Squadron',
    callsignText: '"WASP"',
    badgeCol: '#5cf',
    cutsceneType: null,
    awacsAfter: '롱 캐스터',
    radioKey: 'wave4_support',
    members: [
      { ac: 'f22', code: 'WSP1', label: "WASP 1 'STRAY'",   tier: 'ace',     fo: -480, so: -560, yo: 120 },
      { ac: 'f15', code: 'WSP2', label: "WASP 2 'ALAN'",    tier: 'ace_std', fo: -560, so: -680, yo: 140 },
      { ac: 'f15', code: 'WSP3', label: "WASP 3 'PARK'",    tier: 'ace_std', fo: -560, so: -440, yo: 140 },
      { ac: 'f16v',code: 'WSP4', label: "WASP 4 'HAWKINS'", tier: 'ace_std', fo: -640, so: -560, yo: 160 },
    ],
  },
  {
    wave: 5,
    squadName: 'SOL',
    unitText: 'Erusean Air Force, 68th Experimental Fighter Squadron',
    callsignText: '"SOL"',
    badgeCol: '#ff9a3c',
    cutsceneType: null,
    awacsAfter: '롱 캐스터',
    radioKey: 'wave5_support',
    members: [
      { ac: 'su35', code: 'SOL1', label: "SOL 1 'MIHALY'", tier: 'ace',     fo: -480, so: 520, yo: 120 },
      { ac: 'su35', code: 'SOL2', label: "SOL 2 'WIT'",    tier: 'ace_std', fo: -560, so: 640, yo: 140 },
      { ac: 'su35', code: 'SOL3', label: "SOL 3 'SEYMOUR'",tier: 'ace_std', fo: -560, so: 400, yo: 140 },
      { ac: 'su35', code: 'SOL4', label: "SOL 4 'HERMANN'",tier: 'ace_std', fo: -640, so: 520, yo: 160 },
    ],
  },
  {
    wave: 6,
    squadName: 'IAF_6',
    unitText: 'International Air Force — 6th Detachment',
    callsignText: '"IAF BRAVO"',
    badgeCol: '#9ef5c0',
    cutsceneType: null,
    awacsAfter: '롱 캐스터',
    radioKey: 'wave6_support',
    members: [
      { ac: 'su35', code: 'IAF6A', label: 'IAF 6-1', tier: 'ace_std', fo: -640, so: -820, yo: 180 },
      { ac: 'su35', code: 'IAF6B', label: 'IAF 6-2', tier: 'ace_std', fo: -720, so: -940, yo: 200 },
    ],
  },
  {
    wave: 7,
    squadName: 'IAF_7',
    unitText: 'International Air Force — 7th Detachment',
    callsignText: '"IAF OMEGA"',
    badgeCol: '#ffd24a',
    cutsceneType: 'grand_v',
    awacsAfter: '나이트워치',
    radioKey: 'wave7_grand',
    members: [
      { ac: 'f15', code: 'IAF7A', label: 'IAF 7-1', tier: 'ace_std', fo: -640, so: 820, yo: 180 },
      { ac: 'f15', code: 'IAF7B', label: 'IAF 7-2', tier: 'ace_std', fo: -720, so: 940, yo: 200 },
    ],
  },
];

SPEAKER_STYLE['미하이 폴크'] = { role: 'PTO 전략사령부 정보부 요원 (가명)', col: '#c8a2ff' };
SPEAKER_STYLE['TCAS Gen.4 Argon'] = { role: '보안 환경 통제 시스템', col: '#7dff8a' };
SPEAKER_STYLE['게임 타이틀 1'] = { role: 'PRESENTATION', col: '#a8d8ff' };
SPEAKER_STYLE['게임 타이틀 2'] = { role: 'ORIGINAL STORY', col: '#a8d8ff' };
SPEAKER_STYLE['게임 타이틀 3'] = { role: 'AFTER CAMPAIGN', col: '#ffd24a' };
SPEAKER_STYLE["나이트 2 '라이트닝'"] = { role: 'KNIGHT 2 / UEG 파견 나이트 편대', col: '#6ef2b8' };
SPEAKER_STYLE["나이트 3 '보라매'"] = { role: 'KNIGHT 3 / UEG 파견 나이트 편대 (주인공)', col: '#7dff8a' };
SPEAKER_STYLE["나이트 4 '슬램'"] = { role: 'KNIGHT 4 / UEG 파견 나이트 편대', col: '#6ef2b8' };
SPEAKER_STYLE['UEG 민간 통신'] = { role: '포인트 니모 궤도 엘리베이터 건설 현장', col: '#ffb36a' };
SPEAKER_STYLE['AWACS 나이트워치'] = { role: 'UEG 공중 작전통제관', col: '#ffd24a' };
SPEAKER_STYLE['AWACS 나이트 워치'] = { role: 'UEG 공중 작전통제관', col: '#ffd24a', name: 'AWACS 나이트워치' };
SPEAKER_STYLE['나이트워치'] = { role: 'UEG 공중 작전통제관', col: '#ffd24a', name: 'AWACS 나이트워치' };
SPEAKER_STYLE['AWACS 딜러'] = { role: 'Federation of Central Usea Navy AWACS', col: '#ffd24a' };
SPEAKER_STYLE['AWACS 롱 캐스터'] = { role: 'OADF LRSSG AWACS', col: '#ffd24a' };
SPEAKER_STYLE["가루다 1 '탈리스만'"] = { role: 'GARUDA 1 / Emmerian AF', col: '#7dff8a' };
SPEAKER_STYLE["가루다 2 '섐록'"] = { role: 'GARUDA 2 / Emmerian AF', col: '#7dff8a' };
SPEAKER_STYLE["조커 1 '렉스'"] = { role: 'JOKER 1 / Federation of Central Usea Navy FAS-830', col: '#ffd24a' };
SPEAKER_STYLE["조커 2 '벡스터'"] = { role: 'JOKER 2 / Federation of Central Usea Navy FAS-830', col: '#ffd24a' };
SPEAKER_STYLE["조커 3 '타샤'"] = { role: 'JOKER 3 / Federation of Central Usea Navy FAS-830', col: '#ffd24a' };
SPEAKER_STYLE["조커 4 '코스터'"] = { role: 'JOKER 4 / Federation of Central Usea Navy FAS-830', col: '#ffd24a' };
SPEAKER_STYLE["스트라이더 1 '트리거'"] = { role: 'STRIDER 1 / OADF LRSSG', col: '#6cf' };
SPEAKER_STYLE["스트라이더 2 '카운트'"] = { role: 'STRIDER 2 / OADF LRSSG', col: '#6cf' };
SPEAKER_STYLE["스트라이더 3 '예거'"] = { role: 'STRIDER 3 / OADF LRSSG', col: '#6cf' };
SPEAKER_STYLE["스트라이더 4 '후셴'"] = { role: 'STRIDER 4 / OADF LRSSG', col: '#6cf' };
SPEAKER_STYLE["와스프 1 '스트레이'"] = { role: 'WASP 1 / 조약 전쟁의 전설 [나침반]', col: '#5cf' };
SPEAKER_STYLE["와스프 2 '앨런'"] = { role: 'WASP 2 / 와스프 편대', col: '#5cf' };
SPEAKER_STYLE["와스프 3 '정현'"] = { role: 'WASP 3 / 와스프 편대', col: '#8de4ff' };
SPEAKER_STYLE["와스프 4 '호킨스'"] = { role: 'WASP 4 / 와스프 편대', col: '#ff9ec6' };
SPEAKER_STYLE['IAF 파일럿'] = { role: '국제연합공군 지원 비행대', col: '#9ef5c0' };
SPEAKER_STYLE['코브'] = { role: '미식별 교신', col: '#c8a2ff' };
SPEAKER_STYLE['텐도 케이'] = { role: '우주 개발 공단 유지보수팀 [필그림 1]', col: '#9ef5c0' };
SPEAKER_STYLE['하야세 히카리'] = { role: '우주 개발 공단 유지보수팀 [필그림 1]', col: '#8de4ff' };
SPEAKER_STYLE['ATAS Gen.5 Claude'] = { role: '궤도 엘리베이터 승강기 AI', col: '#7dff8a' };
SPEAKER_STYLE['렉스'] = { role: 'JOKER 1 / Federation of Central Usea Navy FAS-830', col: '#6cf' };
SPEAKER_STYLE['연합 지원편대'] = { role: '연합군 증원 비행대', col: '#9ef5c0' };

SCENARIO[6] = {
  title: 'SP1. 정의와 자유',
  subtitle: '시각: [][][][]. 포인트 니모, 센터 프라임 인근.',
  intro: [
    ['게임 타이틀 1', 'Studio ACT&FINDER present'],
    ['게임 타이틀 2', 'Original Story by Arosaegim-Hinew'],
    ['게임 타이틀 3', 'The Unsung Aces: bird of War'],
    ["나이트 2 '라이트닝'", '도는 하얀 도화지~ 레는 둥근 레코드~'],
    ["나이트 2 '라이트닝'", '미는 미끌 미끄럼~ 파는 예쁜 파랑새~'],
    ["나이트 3 '보라매'", '파견 나가는건데, 뭐가 그렇게 즐거워? 라이트닝.'],
    ["나이트 2 '라이트닝'", '헤헤, 그거야 오랜만에 비행하는거니까 그렇지!'],
    ['이타노 레이', '그래. 전쟁 끝나고 한동안 에어쇼에나 불려갔으니까.'],
    ['이타노 레이', '자, 나이트 편대. 이번 임무는 간단해. 포인트 니모에 지어지고 있는 궤도 엘리베이터 건설 현장 감시야.'],
    ['이타노 레이', '이곳은 지구 통합 정부의 주요 인프라가 될 곳이니까, 아마 NSF가 호시탐탐 노리고 있겠지.'],
    ['이타노 레이', '그래도 뭐…우리가 할 일은 가끔씩 나타나는 유라시아 잔당 찌끄래기 처리밖에 없을걸?'],
    ['UEG 민간 통신', 'ㅈ, 저건 뭐야? 뭔가 커다란 게 온다! 다들 장비 버리고 튀어! 응야아아악!!'],
    ["나이트 3 '보라매'", '…편대장님…부정타는 말 하는 버릇 좀 고치라니까…!'],
    ['이타노 레이', 'ㅈ, 잠깐. 이게 왜 내 잘못인데?'],
    ['이타노 레이', '나이트 편대, 모두 전속력으로! 무슨 일인지는 몰라도 큰일이다!'],
  ],
  ingame: {
    start: [
      ['AWACS 나이트워치', '나이트 편대. 작전 지역 인근에 대형 비행체가 감지되었습니다. 레이더 반응으로 보아 약 1.1km급입니다.', 4.5],
      ["나이트 3 '보라매'", '1km가 넘는 비행체라고? 그런 게 날아다니는게 물리적으로 말이 돼!? 크기가 커질 수록 부피와 무게는 세제곱이 되잖아!', 4.8],
      ["나이트 4 '슬램'", '요즘 시대에 그런 과학을 논해봤자…', 3.0],
      ['이타노 레이', '물리 수업도 좋지만, 일단 저 녀석을 박살내야겠는데. 이런 곳에 저런 상식적이지 않은 무기를 가져다놓을 놈은 하나 뿐이야.', 4.8],
      ["나이트 2 '라이트닝'", 'NSF…!', 2.2],
      ['이타노 레이', '나이트워치. 저 커다란 놈을 분석할 수 있어?', 3.4],
      ['AWACS 나이트워치', '데이터베이스에 저런 기체가…있다. ESF군이 카자흐스탄에서 개발하던 병기와 거의 일치합니다.', 4.4],
      ['AWACS 나이트 워치', '정식 명칭은 공중무인기모함 아스널 버드. 그 중에서도 정식 배치형인 AAS-02 저스티스함인 것 같습니다.', 4.6],
      ['이타노 레이', '공중항모라도 만들었다는거야? 허, 세상에.', 3.4],
    ],
    uavSwarm1: [
      ["나이트 3 '보라매'", '타겟…아스널 버드로부터 소형 비행체 사출!', 3.2],
      ["나이트 4 '슬램'", '함재기인 MQ-101인 것 같군. 근접해서 모함을 노리면…', 3.6],
      ["나이트 2 '라이트닝'", '엄마야! 뭐가 지나간거야!?', 2.8],
      ['AWACS 나이트워치', '고열원 반응 확인. 근접방어용 순간조사형 광학병기 체계입니다!', 4.0],
      ["나이트 2 '라이트닝'", '그, 근접 뭐?', 2.2],
      ['이타노 레이', '레이저라고! 함부로 저 녀석 밑에 접근하면 전기 통닭이 될거야!', 4.0],
      ["나이트 3 '보라매'", '상단에는 공대공 미사일이 탑재되어 있어요. 원거리는 함재기, 근거리는 미사일이랑 레이저…난공불락이라고요!', 4.6],
      ['이타노 레이', '포기하기는 일러. 어차피 공중전은 상대가 못 날게 하는거야.', 3.8],
      ['이타노 레이', '나이트 편대, 놈의 프로펠러를 무력화한다! 엔진이 없으면 아무리 강해도 의미없어!', 4.2],
    ],
    uavEmergency: [
      ['AWACS 나이트워치', '아스널 버드가 추진기 피격에 반응해 추가 함재기 MQ-101 편대를 사출했습니다!', 4.0],
    ],
    wave1_garuda: [
      ['AWACS 나이트 워치', '나이트 1. 작전 지역 밖에서 항적이 감지됩니다. 아군인 것 같습니다.', 3.8],
      ["가루다 2 '섐록'", '천사와 춤 출 준비는 됐나, 탈리스만?', 3.4],
      ["가루다 1 '탈리스만'", '물론이지, 섐록. 나이트 편대, 우리가 고공에서 저 새의 상단 무장을 공격하겠다.', 4.4],
      ['이타노 레이', '새 엠블렘…그 유명한 가루다 편대가 전장에 납시었군!', 3.8],
      ["가루다 1 '탈리스만'", '함재기들을 맡아주길 바란다. 이 빚은 저 미사일들로 갚겠다.', 4.0],
      ["가루다 2 '섐록'", '가족들이 기다리는 그레이스메리아로 돌아가기 전 까지 죽을 생각은 없어.', 4.2],
    ],
    wave2_joker: [
      ['AWACS 나이트 워치', '하아…하아…아스널 버드에서 고열원체 반응…큭…!', 3.6],
      ['이타노 레이', '나이트워치, 무리하지 마! 제길, 저 빔이 우리 프로듀서를 괴롭히고 있어.', 4.0],
      ['AWACS 딜러', '나는 여러분이 살아남는 쪽에 걸었는데, 포기하면 안되지.', 3.8],
      ['AWACS 나이트워치', '…딜러, 당신…!', 2.4],
      ["조커 4 '코스터'", '손이 부족한 것 같아서 도우러 왔어.', 3.2],
      ["조커 2 '벡스터'", '전쟁도 끝났으니 평화롭게 나무를 기르려고 했는데, 아직은 조종간을 놓을 때가 아닌가봐.', 4.4],
      ["조커 3 '타샤'", '레이가 같이 있으니까, 오래 걸리지 않을거야!', 3.4],
      ['이타노 레이', '응? 나?', 2.0],
      ["조커 1 '렉스'", '…나를 말하는거야.', 2.4],
      ["조커 1 '렉스'", '조커 편대. 아스널 버드의 후면 공격을 지원하겠다.', 3.6],
      ["나이트 2 '라이트닝'", '저 퍼스널 마크…시브의 날개야! 완전 팬인데! 나중에 사인해줘!', 4.0],
      ["조커 1 '렉스'", '네.', 1.8],
    ],
    wave3_strider: [
      ['AWACS 딜러', '패는 많을 수록 좋지만, 점점 지휘가 힘들어지는데.', 3.6],
      ['AWACS 롱 캐스터', '큰 식당에는 사람이 많이 필요하지. 안 그래?', 3.4],
      ["나이트 3 '보라매'", '또 지원군이…', 2.2],
      ["스트라이더 2 '카운트'", '아아. 들리나? 이쪽은 LRSSG의 카운트. 동부 전선에서 16기를 격추했지.', 4.2],
      ["스트라이더 4 '후셴'", '카운트, 이 망할 자식. 여기서도 거짓말이냐?', 3.4],
      ["스트라이더 3 '예거'", '카운트의 몇 안되는 장기니까. 발휘하게 해줘야지.', 3.6],
      ["스트라이더 1 '트리거'", '우리 스트라이더 편대가, 아스널 버드의 길을 막겠다.', 3.8],
      ["나이트 3 '보라매'", '세 줄의 파일럿…역시 트리거야! 아스널 버드 1호기도 저 편대에게 격추되었다고 하던데…!', 4.4],
      ["나이트 4 '슬램'", '연예인을 만난 기분인가보네, 보라매.', 3.2],
    ],
    wave4_support: [
      ["와스프 2 '앨런'", '어이, 이타노! 우리가 도착하기 전에 죽은 건 아니겠지?', 3.8],
      ['이타노 레이', '앨런! 제기랄, 헬멧 쓴 채로는 눈물을 못 닦는다고!', 3.8],
      ["와스프 4 '호킨스'", '또 전쟁이 일어났다길래, 우주에서 바로 내려왔지!', 3.6],
      ["와스프 3 '정현'", '플라스크도 같이 오면 좋았을텐데…', 3.0],
      ["와스프 1 '스트레이'", '…', 2.0],
      ["와스프 2 '앨런'", '스트레이가, 우리 와스프 편대에게 뒤를 맡기라는데!', 3.6],
      ["나이트 4 '슬램'", "저번 전쟁의 주역이었던 '나침반'의 재림…후훗, 그 실력을 한 번 볼까?", 4.2],
    ],
    wave5_support: [
      ['IAF 파일럿', '저 커다란 녀석을 함께 떨어뜨리자!', 3.2],
      ['IAF 파일럿', '우리도 시간 끌기는 충분히 할 수 있다고!', 3.4],
      ['이타노 레이', '계속해서 지원군이 오고있어. 이건…반드시 이긴다!', 3.8],
    ],
    wave6_support: [
      ['IAF 파일럿', '제6지원 비행대, 작전 공역 합류 완료! 아스널 버드의 함재기들을 솎아내겠다!', 4.0],
    ],
    wave7_grand: [
      ['AWACS 롱 캐스터', '전 연합 지원 편대 집결 완료! 나이트 편대를 중심으로 총공격을 가하라!', 4.4],
    ],
    mainPropRegen: [
      ['AWACS 나이트 워치', '프로펠러가 모두 멈췄습니다! 이제 곧…', 3.2],
      ["나이트 3 '보라매'", '…뭐야? 왜 아직도…날고 있지?', 3.0],
      ['AWACS 나이트워치', '프로펠러가…재기동? 말도 안돼, 완전히 파괴했을텐데!', 3.8],
      ['이타노 레이', '보라매. 네가 아까 전에 뭐라고 했더라? 저건 물리적으로 못 난다고 했잖아?', 4.2],
      ["나이트 3 '보라매'", '그건…단순한 물리 법칙이에요. 크기가 커질수록 질량과 부피는 세제곱으로 불어나요.', 4.4],
      ['이타노 레이', '그럼 저 무거운 게 어떻게 날고있을까?', 3.0],
      ["나이트 3 '보라매'", '크기와 장갑의 수준, 탑재 무장과 함재기를 고려하면 적어도 10만톤…', 4.0],
      ["나이트 3 '보라매'", '…편대장님. 어차피 이 상황 자체가 말이 안 되겠다, 문학적 상상력을 좀 발휘했는데…', 4.4],
      ["나이트 2 '라이트닝'", '뭐 공중 부양이겠지! 사이비 교주들이 쓰는 그거!', 3.4],
      ['이타노 레이', '그래. 정확히는 반중력이겠지. 이거야 원, 저 자식들은 집에서 외계인이라도 키우는거야?', 4.4],
      ["나이트 3 '보라매'", '하지만 그것도 맹점이 있어요. 원자로를 쓴다고 해도, 분명 중력에 반하는 힘을 내는데는 막대한 에너지가…', 4.6],
      ["나이트 4 '슬램'", '…전력을 외부에서 공급받는다면?', 2.8],
      ['이타노 레이', '빙고! 나이트워치. 이 공역의 에너지 반응을 찾을 수 있겠어?', 3.8],
      ['AWACS 나이트워치', '아스널 버드로 송신되는 마이크로파 신호가 잡혀요. 발신지는…궤도 엘리베이터!', 4.4],
      ['이타노 레이', '놈들이 저곳에 수작을 부렸군! 당장 부숴버리자!', 3.4],
      ["와스프 4 '호킨스'", '뭐? 안돼! 저거 우리가 첫번째로 타기로 했단 말이야!', 3.6],
      ["나이트 2 '라이트닝'", '전쟁 중에 그게 뭐가 중요해!?', 2.8],
      ["와스프 3 '정현'", '궤도 엘리베이터는, 인류 공동의 자산이에요. 여기에서 파괴해버리면…저희가 싸우는 의미도 없어요!', 4.6],
      ['이타노 레이', '소중하게 간직했다가 리본 커팅식에도 참여할테니까 누가 대책 좀 세워봐!', 4.2],
      ['코브', '(언제나 방법은 있어. 그게 사기나 속임수라도 말이지)', 3.6],
      ['이타노 레이', '어? 방금 누가 말한거야?', 2.6],
      ['UNKNOWN', '포기하지 마, 레이…', 2.4],
      ['이타노 레이', '이 목소리…하야세!?', 2.4],
      ["나이트 2 '라이트닝'", '뭐야? 우리 주파수를 어떻게 알아낸거야!?', 3.2],
      ["나이트 3 '보라매'", '오픈 채널이야. 궤도 엘리베이터의 통신 설비를 이용했나봐.', 3.8],
      ['텐도 케이', '들리십니까? 저희는 우주 개발 공단 소속의 유지보수팀, 필그림 1입니다.', 4.2],
      ["나이트 3 '보라매'", '궤도 엘리베이터의 우주비행사들인가?', 3.0],
      ['텐도 케이', '저희는, 인류의 우주 진출과 발전을 위한 초석인 궤도 엘리베이터가 전쟁의 도구로 쓰이는 것을 원하지 않습니다.', 4.8],
      ['하야세 히카리', '레이의 동료들이 만들어낸 평화를…우리도 지키고 싶어.', 3.8],
      ['하야세 히카리', '지금 승강기를 타고 마이크로파가 감지되는 곳 까지 내려가는 중이야. 조금만 더 버텨줘.', 4.4],
      ['이타노 레이', '히카리…', 2.0],
      ['이타노 레이', '모두 잘 들었지? 전원, 필그림 1이 도착할 때 까지 버틴다!', 3.8],
      ['이타노 레이', '전력 공급이 끊기면, 저 녀석은 반중력 장치를 못 쓸거야.', 3.8],
      ["나이트 3 '보라매'", '질량보다 더 강한 양력을 만들어내지 못하면, 아스널 버드는 자기 무게를 못 버티고 자괴하겠죠!', 4.5],
      ["나이트 2 '라이트닝'", '무한 버티기 작전이다!!', 2.8],
    ],
    coreExposed: [
      ['하야세 히카리', '크흑…!', 2.0],
      ['텐도 케이', '하야세 씨, 괜찮아요?', 2.4],
      ['하야세 히카리', '괜찮아, 조금 흔들려서 놀란 것 뿐이야…', 3.2],
      ['ATAS Gen.5 Claude', '지면 시설까지 거리, 11km.', 2.8],
      ['텐도 케이', '여기가 마이크로파 반응이 가장 강해요. 내리죠.', 3.4],
      ['하야세 히카리', '조금…아니, 많이 떨려…', 2.8],
      ['텐도 케이', '제 손 잡아요. 천천히, 그렇지. 조심히 움직이죠.', 3.6],
      ["나이트 2 '라이트닝'", '조심히 빨리!!', 2.2],
      ["나이트 3 '보라매'", '재촉하지 마, 라이트닝. 그러다가 사고나면 작전은 완벽하게 망한다고!', 4.2],
      ['하야세 히카리', '…도착했어. 저게 아마 마이크로파 송신 모듈일거야…어떻게 하지?', 4.2],
      ['텐도 케이', '하아앗![금속 타격음]', 2.6],
      ['하야세 히카리', 'ㅋ, 케이?', 2.0],
      ['텐도 케이', '부숴버려요! 쇠지랫대든 뭐든 들고! 죽어라, 죽어! 이 망할 비행 고철!', 4.4],
      ['이타노 레이', '외람된 말이지만 아스널 버드는 죽일 수 있는 게…', 3.4],
      ['텐도 케이', '선박 살해라고 못 들어봤어요? 아무튼 공격할 준비나 해요!', 4.0],
      ['AWACS 나이트워치', '마이크로파 반응 소실! 아스널 버드…추락합니다!', 3.8],
      ["나이트 3 '보라매'", '공격은 안 멈췄어! 끝까지 저항할 셈인가… 동체 하부 코어를 파괴해 완전히 끝장을 내자!', 4.6],
    ],
    aasDestroyed: [
      ['AWACS 나이트워치', 'AAS-02 저스티스함 동체 하부 코어 직격 확인!! 주 구조물 연쇄 폭발 시작! 아스널 버드가 완전히 추락합니다!!', 5.0],
      ['이타노 레이', '해냈어! 필그림 1과 모든 지원 편대 덕분에 저 괴물 같은 공중항모를 바다에 처박았다고! 수고했어, 보라매!', 5.0],
    ],
  },
  outro: [
    ['AWACS 나이트워치', '공중무인기모함 AAS-02 저스티스함의 완전 파괴 및 포인트 니모 궤도 엘리베이터 시설의 안전을 확인했습니다.'],
    ['이타노 레이', '히카리, 그리고 필그림 1 유지보수팀 여러분도 정말 고마워. 덕분에 리본 커팅식 표를 버리지 않아도 되겠군!'],
    ["와스프 2 '앨런'", '다음에 우주에 올라갈 때는 우리 와스프 편대가 에스코트해 주지. 나이트 편대도 수고 많았어!'],
  ],
};

// =====================================================================
// 미션 7: 심해의 백조 — 초대형 잠수항공모함 '알리콘(ALICORN)' 대잠·대함 3페이즈 결전
// =====================================================================
const CARRIER_CAPABLE_AC = [
  // 미국 함재기 (10)
  'f8e', 'f14d', 'f18', 'ea18g', 'a4m', 'a6e', 'f35c', 'f35b', 'f35c_nuke', 'faxx',
  // 러시아 함재기 (4)
  'yak38m', 'yak141', 'su33', 'mig29kr',
  // 유럽 함재기 (7 — Rafale C F4/F5는 공군 전환, Rafale M F4 · F-35B(RN) · FCAS NGF(PANG) 함재 배치)
  'harrier_gr3', 'harrier_na', 'harrier2p', 'super_etendard', 'rafale_m', 'f35b_eur', 'fcas',
  // 중국 함재기 (3)
  'j15', 'j15t', 'j35',
  // 일본 함재기 (1 — 이즈모급 경항모 STOVL)
  'f35b_jp',
  // 보스 가상 함재기 (1)
  'cfa44',
];
const CARRIER_TRAIT_SPEC = {
  gearSinkMul: 1.45,        // 강화 랜딩기어: 접지 허용 강하율 +45% (거친 착함 충격 흡수)
  gearBankDeg: 15,          // 강화 기어/폭넓은 트랙: 일반 활주로 허용 롤각 15° (비함재 12°)
  tailstrikeMarginDeg: 3.0, // 강화 테일후크·후방구조: 테일스트라이크 피치 여유 +3°
  hookBrakeMul: 1.65,       // 어레스팅 후크 비상 제동: 140kt 이하 활주로 브레이크 감속력 +65%
  approachMaxKt: 220,       // 저속 접근 고양력 장치 작동 상한 속도 (kt)
  approachLiftMul: 1.14,    // 기어/플랩 전개 시 저속 접근 양력 +14%
  approachCl0Bonus: 0.16,   // 블로운 플랩·드룹 슬랫 저속 기본 양력 보너스
  approachStallDeg: 4.0,    // 저속 접근 실속 받음각 여유 +4°
  launchThrustMul: 1.16,    // 항모 사출·단거리 갑판 이륙 초기 가속 보정 (<120kt)
};
function isCarrierCapableAc(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return CARRIER_CAPABLE_AC.includes(k);
}

// 5번 슬롯(잠항 페이즈): 현대식 음향 유도 경어뢰 (Mk.54 / APR-3E)
// 입수 지점 수평 거리(XZ) acqRadius(1,500m) 내에 잠수함이 있으면 자체 음향 시커가 자동 포착하여 수중 선회 유도
const TORPEDO_SPEC = {
  nameUS: 'Mk.54 경어뢰',
  nameRU: 'APR-3E 경어뢰',
  name: 'Mk.54 경어뢰',
  lb: 608,
  massKg: 276,
  cdA: 0.018,
  acqRadius: 1500,          // 입수 지점 수평 반경 1.5km 이내 잠수함 자동 음향 유도
  waterSpd: 75,             // 수중 추진 속도(m/s, 게임 템포 보정 고속 어뢰)
  waterTurnDeg: 68,         // 수중 음향 유도 선회율(deg/s)
  hitRadius: 28,
  dmg: 650,                 // 잠항 중 잠수함에 650 피해 (3발 명중 시 강제 부상)
  lifeAir: 60,
  lifeWater: 42,
};
const torpedoName = (ac) => isRuAc(ac && ac.key) ? TORPEDO_SPEC.nameRU : TORPEDO_SPEC.nameUS;

// 6번 슬롯(잠항 페이즈): AN/ASQ-233 VL-ASROC 함대 대잠 화력지원 유도 포드
// 항공기에서 직접 발사하지 않고, 조준점/맵 핑 좌표를 외곽 아군 이지스 구축함으로 데이터링크 전송하면
// 맵 남쪽 외곽 상공에서 RUM-139 VL-ASROC 로켓이 비래해 목표 상공에서 낙하산 경어뢰를 입수시킨다.
const ASROC_SPEC = {
  name: 'VL-ASROC 유도장비',
  fullName: 'AN/ASQ-233 VL-ASROC 유도 포드',
  lb: 180,
  cooldown: 14.0,           // 함정 VLS 재발사 데이터링크 쿨다운(초)
  spawnDistZ: -16000,       // 맵 남쪽 외곽 아군 구축함 발사 위치 Z
  spawnAlt: 2200,           // 비래 고도
  rocketSpd: 920,           // 로켓 비래 속도(m/s)
  dropDist: 450,            // 목표 수평 450m 이내 도달 시 부스터 분리 및 낙하산 경어뢰 투하
  chuteSinkSpd: 55,         // 낙하산 감속 입수 속도(m/s)
  range: 75000,
};

STORES.missileArm.torpedo = [0.55, 0.55, 0.35, 0.35, 0.20, 0.20];
STORES.missileArm.asroc = [0.20];

WPN_FLAVOR['Mk.54 경어뢰'] = {
  title: 'Mk.54 / APR-3E Acoustic Homing Torpedo',
  sub: '현대식 능동·수동 음향 유도 대잠 경어뢰 (수평 1.5km 자동 추적)',
  lines: [
    '잠항 중인 전략 잠수함을 타격하기 위해 항공기에서 투하하는 현대식 음향 유도 경어뢰.',
    'HUD의 CCIP 탄착 예측점을 보고 해수면에 투하하면, 입수 직후 자체 음향 시커를 가동하여 입수 지점 기준 수평 반경 1.5km 이내의 수중 잠수함을 자동으로 포착·추적한다.',
    '잠항 중인 잠수함은 일반 폭탄이나 미사일로는 타격할 수 없으며 오직 경어뢰와 VL-ASROC으로만 피해를 입혀 강제 부상시킬 수 있다.'
  ]
};
WPN_FLAVOR['VL-ASROC 유도장비'] = {
  title: 'AN/ASQ-233 VL-ASROC Datalink Pod',
  sub: '외곽 아군 함대 RUM-139 VL-ASROC 대잠 로켓 원격 유도 장비',
  lines: [
    '작전 해역 외곽의 아군 구축함 수직발사관(Mk 41 VLS)과 연동되는 대잠 화력지원 표적지시 포드.',
    'VL-ASROC은 함정 발사 무기이므로 항공기에서 직접 발사하지 않으며, 전술 맵(M키) 핑 또는 전방 해수면 조준점으로 호출하면 맵 바깥 아군 함정에서 대잠 로켓이 날아와 목표 상공에서 낙하산으로 경어뢰를 입수시킨다.',
    '입수한 어뢰는 항공 투하 경어뢰와 동일하게 수평 1.5km 반경 내 잠수함을 자동 음향 추적하여 타격한다.'
  ]
};

// 미션 7 페이즈별 로드아웃 생성:
// - isSurfacePhase === false (잠항 대잠 페이즈): 자위용 공대공 소량 + 5번 경어뢰 6발 + 6번 VL-ASROC 유도장비 4회
// - isSurfacePhase === true  (부상/레일건 대지타격 페이즈): 공대공 미사일은 최소화(단거리 2발)하고 기체별 공대지·대함 폭장 극대화!
function getMission7Loadouts(ac, isSurfacePhase) {
  const k = (ac && ac.key) || 'f18';
  const baseL = (ac && (ac.loadouts3 || ac.loadouts2 || ac.loadouts) && (ac.loadouts3 || ac.loadouts2 || ac.loadouts)[0]) || { aim120: 2, aim7: 0, aim9: 2 };
  const aim9Type = baseL.aim9Type || undefined;
  const aim120Type = baseL.aim120Type || undefined;

  if (!isSurfacePhase) {
    if (k === 'ac130') {
      return [{ aim9: 0, aim120: 0, aim7: 0, ac130: true, c105: 50, c40: 1200, gun: 2500, cm: 150, torpedo: 6, asroc: 4 }];
    }
    const su35Mastery = k === 'su35' && typeof acMasteryOn === 'function' && acMasteryOn('su35');
    return [{
      aim9: (k === 'tu22' || k === 'mig31k' || k === 'ea18g' || k === 'f35c' || k === 'f35b' || k === 'f35c_nuke' || k === 'f35b_jp') ? 0 : 2,
      aim9Type,
      aim120: (ac && ac.noRadar) ? 0 : 2,
      aim120Type: k === 'su33' ? 'r27et' : aim120Type,
      aim7: (baseL.aim7Type === 'meteor' || baseL.aim7Type === 'r37' || baseL.aim7Type === 'r27er' || su35Mastery) ? 2 : 0,
      aim7Type: su35Mastery ? 'r37' : ((baseL.aim7Type === 'meteor' || baseL.aim7Type === 'r37' || baseL.aim7Type === 'r27er') ? baseL.aim7Type : undefined),
      torpedo: 6,
      asroc: 4,
      admm: k === 'cfa44' ? 12 : undefined,
      uav45: k === 'cfa44' ? 2 : k === 'x40' ? 4 : undefined,
      uavType: k === 'x40' ? 'x40tls' : undefined,
      bmlu: k === 'pwmk1' ? 46 : undefined,
      kh47: (k === 'tu22' || k === 'mig31k') ? (k === 'tu22' ? 4 : 1) : undefined,
      gunPod: (k === 'f35c' || k === 'f35b' || k === 'f35c_nuke' || k === 'f35b_jp') ? true : undefined,
    }];
  }
  if (k === 'ac130') {
    return [{ aim9: 0, aim120: 0, aim7: 0, ac130: true, c105: 50, c40: 1200, gun: 2500, cm: 150 }];
  }
  if (k === 'rafale_f5') {
    return [{ aim9: 2, aim9Type: 'mica_ir', aim120: 2, aim120Type: 'mica_em', aim7: 2, aim7Type: 'meteor', aasm: 4, scalp: 4, ashm: 4 }];
  }

  // [부상 / 레일건 페이즈: 공대지·대함 무장 위주, 공대공 최소화]
  if (k === 'f22') {
    return [{ aim9: 2, aim120: 0, aim7: 0, sdb: 8, ashm: 4 }];
  }
  if (k === 'x40') {
    return [{ aim9: 2, aim120: 0, aim7: 0, sdb: 8, ashm: 4, uav45: 4, uavType: 'x40tls' }];
  }
  if (k === 'f35b') {
    return [{ aim9: 0, aim120: 2, aim7: 0, gbu32: 4, bomb: 'mk83', bombs: 2, bombArms: [0.18, 0.18], gunPod: true }];
  }
  if (k === 'f35c' || k === 'f35c_nuke') {
    return [{ aim9: 0, aim120: 2, aim7: 0, gbu31: 4, aargm: 4, gunPod: true }];
  }
  if (k === 'su57') {
    return [{ aim9: 2, aim120: 0, aim7: 0, kh69: 6, ashm: 4 }];
  }
  if (k === 'cfa44') {
    return [
      { aim9: 2, aim120: 0, aim7: 0, admm: 12, uav45: 2, ashm: 4 },
      { aim9: 2, aim120: 0, aim7: 0, uav45: 2, ashm: 4, hasRailgun: true, railgunSpec: CFA44_EML_SPEC },
    ];
  }
  if (k === 'pwmk1') {
    return [{ aim9: 2, aim120: 0, aim7: 0, bmlu: 46, ashm: 4 }];
  }
  if (k === 'a10') {
    return [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'cbu87', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 6 }];
  }
  if (k === 'su24') {
    return [{ aim9: 2, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], kh59: 4, ashm: 4 }];
  }
  if (k === 'su34') {
    return [{ aim9: 2, aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 3, bombArms: [0.6, 0.6, 0.2], kh59: 4, ashm: 4 }];
  }
  if (k === 'tu22' || k === 'mig31k') {
    return [{ aim9: 0, aim120: 0, aim7: 0, kh47: 4, ashm: 4, bomb: 'fab1500', bombs: 2, bombArms: [0.6, 0.6] }];
  }
  if (k === 'mig31') {
    return [{ aim9: 2, aim120: 0, aim7: 0, kh31p: 6, ashm: 4 }];
  }
  if (k === 'su27' || k === 'su33' || k === 'su35') {
    return [{
      aim9: 2, aim120: k === 'su33' ? 2 : 0, aim120Type: k === 'su33' ? 'r27et' : undefined,
      aim7: k === 'su33' ? 2 : 0, aim7Type: k === 'su33' ? 'r27er' : undefined,
      bomb: 'fab1500', bombs: k === 'su35' ? 3 : 2, bombArms: k === 'su35' ? [0.6, 0.6, 0.2] : [0.6, 0.6],
      agm: 4, agmKind: 'kab500', ashm: 4
    }];
  }
  if (k === 'rafale') {
    return [{ aim9: 2, aim9Type: 'mica_ir', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 4, ashm: 4 }];
  }
  // F-16C/V, F-15E/EX, F/A-18E, EA-18G 등 서방권 표준기 (SET 1: 대함·중폭격, SET 2: 대함 집중 + 호위 CAP)
  return [
    {
      aim9: k === 'ea18g' ? 0 : 2,
      aim120: k === 'ea18g' ? 2 : 0,
      aim7: 0,
      bomb: 'mk84',
      bombs: 4,
      bombArms: [0.6, 0.6, 0.2, 0.2],
      agm: 4,
      ashm: 4,
    },
    {
      aim9: k === 'ea18g' ? 0 : 2,
      aim120: 4,
      aim7: 0,
      agm: 2,
      ashm: 6,
    },
  ];
}

const MISSION7 = {
  startPos: [0, 1800, -9000],
  // 아군 전방 지상기지 활주로(모든 기체 이착륙·재보급 가능, 항모보다 훨씬 남쪽에 위치한 원거리 섬 기지)
  airbasePos: [-5500, 0, -24000],
  airbaseHalfX: 380,
  airbaseHalfZ: 2200,
  // 아군 항공모함 PTOS 엔터프라이즈(함재기 선택 시에만 스폰, 전진 해역에서 24노트로 북진)
  carrierPos: [4500, 0, -10000],
  carrierSpd: 12.35,            // 항모 이동 속도: 24노트 (24 * 0.514444 ≈ 12.35 m/s)
  carrierHp: 2400,              // 항모 내구도 (라팔 편대 공습 방치 시 격침 가능)
  // 잠수함 초기 위치 및 스펙 (지상기지 기준 약 48km 떨어진 원거리 해역)
  subStartPos: [0, -35, 24000],
  subSpdSubmerged: 21.61,       // 알리콘 최대 수중 속력: 42노트
  subSpdSurfaced: 19.03,        // 알리콘 최대 수상 속력: 37노트
  subSubmergedHp: 1800,         // 1페이즈 잠항 체력
  surfaceDuration: 70.0,        // 밸러스트 탱크 생존 시 부상 유지 시간: 70초
  diveDuration: 20.0,           // 밸러스트 탱크 생존 시 재잠항 시간: 20초
  surfacePreviewT: 5.0,         // 부상 5초 전에 해수면에 부상 예정 지점 미리 표시
  rafaleInterval: 120.0,        // 부상 중 120초마다 라팔 편대 발함
  sluavOnHitCount: 3,           // 잠항 중 어뢰 피탄 시 사출되는 무인기 대수
  // 1페이즈 초반 광역 탐색망 & 초계기 호위 & 자기탐색장치 최종 확정 설정
  searchInitR: 16000,           // 초기 광역 탐색 원 반경: 16km
  searchMinR: 1500,             // 탐색 원 최소 수렴 반경: 1.5km
  searchCenteredR: 3800,        // 이 반경보다 클 때는 알리콘이 원 중심에 있지 않고 비대칭 오프셋 위치에 존재
  searchBaseShrink: 45,         // 기본 탐색망 축소 속도: 초당 45m
  searchPatrolBonus: 105,       // 작전 중인 생존 초계기 1기당 추가 축소 속도: 초당 +105m
  patrolSpawnInterval: 38.0,    // 남서쪽 지상기지 초계기 이륙 주기: 38초
  patrolMaxActive: 3,           // 동시 체공 초계기 최대 대수: 3기
  patrolHp: 160,                // 아군 대잠 초계기 내구도
  patrolSpd: 175,               // 아군 대잠 초계기 순항 속력
  searchUavInterval: 34.0,      // 탐색 단계에서 초계기 요격용 수중 무인기 사출 주기: 34초
  searchUavCount: 2,            // 탐색 단계 1회 사출 무인기 대수: 2기
  madMaxAlt: 450,               // 자기탐색장치 유효 고도 상한: 해수면 위 450m 이하 저공
  madMaxSpdKt: 340,             // 자기탐색장치 유효 속도 상한: 340노트 이하 저속
  madSenseRange: 4800,          // 자기장 파형 반응 시작 거리: 4.8km
  madConfirmRange: 1650,        // 자기 이상 반응 확정 반경: 1.65km
  madConfirmHoldT: 2.2,         // 확정 반경 내 저속·저공 유지 필요 시간: 2.2초
  // 대공 레일건 2기 스펙 (직격 시 즉사, 각각 사선에서만 사격 가능, 포탑 회전 속도대로만 느리게 조준)
  aaRailgun: {
    name: '잠수함 대공 레일건',
    range: 24000,
    chargeT: 3.8,               // 조준선 노출 및 차징 시간
    cooldown: 11.0,
    rotSpeedDeg: 8.5,           // 대폭 하향된 포탑 선회 속도: 초당 8.5도 회전으로 근거리 교전 시 쉽게 회피 가능
    maxElevDeg: 48,             // 상한 고각 48도로 축소: 고각 상공 진입 시 사각지대 형성
    minElevDeg: 12,             // 하한 저각 12도로 상향: 초저공 시스키밍 진입 시 사각지대 형성
    halfSectorDeg: 55,          // 방위 사계 ±55도로 축소: 좌우 측면 70도 구간이 완전한 사각지대
    hitRadius: 14,
    warnRadius: 180,
    dmg: 9999,
  },
  // 부상 및 레일건 페이즈 파괴 가능 부위
  parts: [
    // 밸러스트 탱크 4기 (전부 파괴 시 잠항 불가 & 컷신 후 레일건 페이즈 돌입)
    { key: 'BAL_FL', name: 'BALLAST TANK FL', label: '함수 좌현 밸러스트 탱크', partType: 'ballast', relPos: [-28, 4, 95],  hp: 750, radius: 22 },
    { key: 'BAL_FR', name: 'BALLAST TANK FR', label: '함수 우현 밸러스트 탱크', partType: 'ballast', relPos: [28, 4, 95],   hp: 750, radius: 22 },
    { key: 'BAL_RL', name: 'BALLAST TANK RL', label: '함미 좌현 밸러스트 탱크', partType: 'ballast', relPos: [-28, 4, -85], hp: 750, radius: 22 },
    { key: 'BAL_RR', name: 'BALLAST TANK RR', label: '함미 우현 밸러스트 탱크', partType: 'ballast', relPos: [28, 4, -85],  hp: 750, radius: 22 },

    // SM-2ER 발사대 2기 (동시 살보는 1발만 발사)
    { key: 'VLS_1',  name: 'SM-2ER VLS #1',   label: 'SM-2ER 수직발사대 #1',    partType: 'subWpn', wpnKind: 'sm2',  relPos: [0, 12, 135],  hp: 350, radius: 18 },
    { key: 'VLS_2',  name: 'SM-2ER VLS #2',   label: 'SM-2ER 수직발사대 #2',    partType: 'subWpn', wpnKind: 'sm2',  relPos: [0, 12, -135], hp: 350, radius: 18 },

    // CIWS 4기 (미사일 요격 가능, 단 폭탄류는 요격 불가)
    { key: 'CIWS_1', name: 'SUB CIWS FL',     label: '전방 좌현 CIWS',          partType: 'subWpn', wpnKind: 'ciws', relPos: [-22, 14, 65],  hp: 240, radius: 16 },
    { key: 'CIWS_2', name: 'SUB CIWS FR',     label: '전방 우현 CIWS',          partType: 'subWpn', wpnKind: 'ciws', relPos: [22, 14, 65],   hp: 240, radius: 16 },
    { key: 'CIWS_3', name: 'SUB CIWS RL',     label: '후방 좌현 CIWS',          partType: 'subWpn', wpnKind: 'ciws', relPos: [-22, 14, -55], hp: 240, radius: 16 },
    { key: 'CIWS_4', name: 'SUB CIWS RR',     label: '후방 우현 CIWS',          partType: 'subWpn', wpnKind: 'ciws', relPos: [22, 14, -55],  hp: 240, radius: 16 },

    // 일반 대공포 2기 (미사일 요격 불가, 항공기만 사격)
    { key: 'AAG_1',  name: 'SUB AA GUN #1',   label: '갑판 대공포 #1',          partType: 'subWpn', wpnKind: 'aag',  relPos: [-18, 15, 10],  hp: 220, radius: 16 },
    { key: 'AAG_2',  name: 'SUB AA GUN #2',   label: '함교 대공포 #2',          partType: 'subWpn', wpnKind: 'aag',  relPos: [18, 18, -10],  hp: 220, radius: 16 },

    // 대공 레일건 2기 (직격 시 즉사, 전방/후방 사선 제한 및 느린 포탑 회전)
    { key: 'RG_FWD', name: 'AA RAILGUN FWD',  label: '함수 대공 레일건 [전방사선]', partType: 'subWpn', wpnKind: 'railgun', sectorDir: 1,  relPos: [0, 16, 175],  hp: 420, radius: 20 },
    { key: 'RG_AFT', name: 'AA RAILGUN AFT',  label: '함미 대공 레일건 [후방사선]', partType: 'subWpn', wpnKind: 'railgun', sectorDir: -1, relPos: [0, 16, -175], hp: 420, radius: 20 },

    // 3페이즈(레일건 페이즈) 추가 전개 일반 대공포 2문 (초기 비활성, 3페이즈 돌입 시 전개)
    { key: 'AAG_P3_1', name: 'EXTRA AA GUN L', label: '증설 대공포 L',          partType: 'subWpn', wpnKind: 'aag', phase3Only: true, relPos: [-25, 15, -120], hp: 220, radius: 16 },
    { key: 'AAG_P3_2', name: 'EXTRA AA GUN R', label: '증설 대공포 R',          partType: 'subWpn', wpnKind: 'aag', phase3Only: true, relPos: [25, 15, -120],  hp: 220, radius: 16 },

    // 3페이즈 최종 타격 목표: 초대형 전략 레일건 하부 코어
    { key: 'CANNON_BASE', name: 'RAIL CANNON LOWER CORE', label: '초대형 레일건 하부 구동부', partType: 'cannonCore', phase3Only: true, relPos: [0, 22, -35], hp: 4500, radius: 30 },
  ],
};

SPEAKER_STYLE['마티아스 토레스'] = { role: '잠수항공모함 알리콘 함장', col: '#ff5a4a' };
SPEAKER_STYLE['알리콘 부장'] = { role: '잠수항공모함 알리콘 부함장', col: '#ff8a6a' };

SPEAKER_STYLE['세이렌 1'] = { role: '해군 대잠초계기 편대장', col: '#6ef2b8' };

SCENARIO[7] = {
  title: 'SP2. 심해의 백조',
  subtitle: '시각: 0915. 북태평양 베링 해역 — 탈주 전략 잠수항공모함 탐색 및 격침 작전',
  intro: [
    ['나래이션', '시각: 0850. 항공모함 PTOS 엔터프라이즈 브리핑 룸.'],
    ['로버트 반 데르소', '긴급 상황이다. 구 유라시아 해군 소속의 초대형 전략 잠수항공모함 알리콘이 항복 명령을 거부하고 심해로 잠적했다.'],
    ['래리 해링턴', '전장 495미터에 함재기 비행갑판과 2기의 대공 레일건, 그리고 함체 중앙에 대도시 하나를 사거리 안에 두는 초대형 전략 레일 캐논을 탑재한 괴물 잠수함이다.'],
    ['앨런 터너', '잠수함이 함재기를 띄우고 레일건을 쏜다고요? 제정신이 아닌 설계군요!'],
    ['로버트 반 데르소', '현재 알리콘은 북쪽 해역의 광대한 수중 어딘가에 숨어 있다. 초기 예상 해역이 워낙 넓어 당장은 정확한 위치를 알 수 없다.'],
    ['래리 해링턴', '남서쪽 전진 지상기지에서 우리 해군의 대잠 초계기들이 일정 간격으로 이륙해 탐색 해역 상공으로 합류할 거다. 초계기들이 음향 부표를 투하할수록 예상 탐색 원이 점점 좁혀진다.'],
    ['박정현', '하지만 탐색 원이 충분히 줄어들기 전까지는 알리콘이 원의 정중앙에 있지 않을 수도 있어. 게다가 잠수함에서 수중 발사 무인기를 띄워 우리 초계기들을 격추하려 들 거야!'],
    ['래리 해링턴', '맞다. 무인기로부터 초계기들을 지켜낼수록 탐색망이 훨씬 빠르게 조여진다. 그 후 네 판단에 따라 자기탐색장치를 켜고 해수면 가까이 저속·저공으로 비행해 자기 이상 반응을 잡아내면 알리콘의 위치를 최종 확정할 수 있다.'],
    ['이타노 레이', '위치가 확정되면 음향 유도 경어뢰와 함대 지원 대잠 로켓으로 압력선체에 충격을 누적시켜 수면 위로 끌어올려라. 부상한 뒤에는 남쪽 활주로나 엔터프라이즈 갑판에 착륙해 대함·공대지 폭장으로 갈아타고 양현의 밸러스트 탱크 네 곳을 모두 부숴야 한다.'],
    ['앨런 터너', '초계기들을 호위하며 포위망을 좁히고, 바다 위를 스치듯 날아 심해의 괴물을 찾아내자고! 와스프 편대, 출격!'],
  ],
  ingame: {
    start: [
      ['플라스크', '작전 해역 진입 완료! 전방에 알리콘의 예상 잠항 구역을 표시했어. 아직 범위가 매우 넓고 잠수함이 원 중심에서 벗어난 곳에 숨어 있을 가능성이 높아!', 5.0],
      ['세이렌 1', '여기는 대잠초계기 세이렌 1. 남서쪽 기지에서 이륙해 탐색 해역으로 진입 중이다. 우리가 살아있는 한 탐색 범위를 빠르게 좁혀주겠다!', 4.8],
      ['앨런 터너', '스트레이! 수중에서 올라오는 무인기들이 초계기를 노릴 거야. 초계기를 호위하면서 원이 좁혀지길 기다리거나, L키로 자기탐색장치를 켜고 고도 450미터와 속도 340노트 이하로 낮춰 직접 바다를 훑어보자!', 5.4],
      ['마티아스 토레스', '<< 심해의 어둠 속에서 사냥꾼들을 맞이하자. 수중 무인기를 사출해 상공의 눈부터 멀게 만들어라! >>', 4.6],
    ],
    patrolSpawn: [
      ['세이렌 1', '후속 대잠초계기가 기지에서 추가 이륙했다! 탐색 해역 상공에서 대잠 포위망 축소 속도를 높이겠다!', 4.2],
    ],
    patrolUnderAttack: [
      ['세이렌 1', '메이데이! 수중에서 솟구친 무인기들이 우리 초계기를 추격하고 있다! 와스프 편대, 엄호를 부탁한다!', 4.4],
    ],
    patrolLost: [
      ['플라스크', '아군 대잠초계기가 격추당했어! 탐색 원이 줄어드는 속도가 느려지고 있어! 남은 초계기를 지켜야 해!', 4.4],
    ],
    madConfirmed: [
      ['플라스크', '강력한 자기 이상 반응 포착! 알리콘의 정확한 수중 위치가 최종 확정되었어! 지금부터 경어뢰와 대잠 로켓으로 정밀 타격이 가능해!', 5.0],
      ['앨런 터너', '드디어 꼬리를 잡았군! 해수면의 어뢰 유도권 안으로 경어뢰를 투하하거나 함대 대잠 로켓을 호출해서 수면 위로 끌어내자!', 4.8],
      ['마티아스 토레스', '<< 위치를 들켰는가… 상관없다! 함체를 틀어 어뢰를 회피하고 무인기를 전부 사출하라! >>', 4.5],
    ],
    torpedoHit: [
      ['알리콘 부장', '<< 함장님! 경어뢰 직격! 외부 압력선체에 충격이 누적되고 있습니다! 무인기 편대를 사출해 상공의 적기를 쫓아내겠습니다! >>', 4.6],
      ['플라스크', '어뢰 명중 확인! 해수면 아래에서 무인기들이 솟구쳐 오르고 있어! 계속 어뢰를 꽂아 넣어 강제 부상시켜!', 4.5],
    ],
    forcedSurface: [
      ['알리콘 부장', '<< 주 부력 제어실 침수! 더 이상 심도를 유지할 수 없습니다! 긴급 부상합니다!! >>', 4.5],
      ['마티아스 토레스', '<< 허둥대지 마라! 수면 위로 올라가 갑판의 모든 방공 화기와 대공 레일건으로 맞서라! 비행갑판에서 라팔 편대를 발함시켜라! >>', 5.0],
      ['플라스크', '알리콘 강제 부상 확인!! 지금부터는 일반 공대지·대함 무장으로 타격할 수 있어! 남쪽 기지나 항모에 착륙하면 부상 타격용 폭장으로 즉시 재보급하고 재출격할 수 있어!', 5.4],
      ['앨런 터너', '선체 양옆의 밸러스트 탱크 네 곳이 목표야! 저걸 다 부수기 전까지는 주기적으로 다시 잠항하니까 서둘러! 그리고 놈의 대공 레일건 두 문은 사선 안에서 맞으면 즉사지만 포탑 회전이 느리니까 빠르게 기동해서 피해!', 5.5],
    ],
    tempDive: [
      ['알리콘 부장', '<< 밸러스트 탱크 주수 완료! 긴급 잠항으로 적의 폭격을 회피합니다! >>', 4.0],
      ['플라스크', '알리콘이 다시 수중으로 잠항했어! 잠시 뒤에 다시 부상할 거야! 잠항 중에는 어뢰 무장만 유효해!', 4.2],
    ],
    surfacePreview: [
      ['플라스크', '소나 급상승 반응 포착! 5초 뒤 전방 표식 지점으로 알리콘이 부상한다! 사격 각도를 잡으면서 대기해!', 4.2],
    ],
    rafaleLaunch: [
      ['알리콘 부장', '<< 비행갑판 캐터펄트 개방! 함재 라팔 편대, 발함 개시! >>', 4.0],
      ['플라스크', '경고! 알리콘의 비행갑판에서 함재기 라팔 편대가 발함했어!', 4.0],
    ],
    cannonCutscene: [
      ['마티아스 토레스', '<< 밸러스트 탱크가 모두 터졌다고? 상관없다! 더 이상 숨을 필요도 없다! 주포 잠금 해제! 초대형 전략 레일 캐논을 전개하라!! >>', 5.2],
      ['알리콘 부장', '<< 주포 원자로 출력 최대! 증설 대공포 두 문 추가 전개 완료! >>', 4.2],
      ['플라스크', '세상에… 잠수함 등판이 갈라지면서 거대한 레일건 포신이 솟아올랐어! 스트레이, 포신 아래쪽의 레일건 하부 구동부를 집중 타격해서 완전히 끝장을 내!!', 5.2],
    ],
    subSunk: [
      ['알리콘 부장', '<< 주포 하부 원자로 유폭!! 함체 두 동강 납니다! 전원 퇴함— 크아아악!! >>', 4.5],
      ['마티아스 토레스', '<< 아아… 나의 백조가… 심해의 구원이… 이렇게 가라앉는단 말인가…!! >>', 4.8],
      ['플라스크', '초대형 잠수항공모함 알리콘 완파 및 침몰 확인!! 해냈어, 스트레이! 바다와 하늘을 모두 구했어!!', 5.0],
    ],
  },
  outro: [
    ['로버트 반 데르소', '초대형 잠수항공모함 알리콘의 침몰을 최종 확인했다. 광역 대잠 탐색부터 정밀 폭격까지 완벽하게 해냈군, 스트레이.'],
    ['래리 해링턴', '초계기 호위와 자기탐색장치 저공 비행, 그리고 함포 사각지대 돌파까지… 이제 네가 다루지 못하는 전장은 이 지구상에 없는 것 같군.'],
    ['앨런 터너', '심해의 괴물까지 바다 밑으로 돌려보냈으니, 이제 진짜로 휴가 좀 받아야겠어! 수고했어, 파트너!'],
  ],
};

// =====================================================================
// 미션 및 에이스 루트 클리어 기록 & 적 도감 데이터 (I키 도감 창에서 E키로 열람)
// =====================================================================
const MISSION_CLEARS = {
  m1: false,
  m2: false,
  m3: false,
  m4: false,
  m45: false,
  m56: false,
  m5: false,
  ace_su57: false,
  ace_su35: false,
  ace_f22: false,
  ace_x40: false,
  m6: false,
  m7: false,
  m8: false,
  m9: false,
  m10: false,
  m12: false,
  m13: false,
  m5DualEpilogueSeen: false,
};

function loadMissionClears() {
  try {
    const s = JSON.parse(localStorage.getItem('fs_mission_clears') || '{}');
    for (const k in MISSION_CLEARS) {
      if (s[k]) MISSION_CLEARS[k] = true;
    }
    // 기존 에이스 기체 해금 기록이 있으면 해당 클리어 기록도 연동
    if (typeof UNLOCKS !== 'undefined') {
      if (UNLOCKS.f35c) MISSION_CLEARS.m45 = true;
      if (UNLOCKS.bm335) MISSION_CLEARS.m56 = true;
      if (UNLOCKS.su57) { MISSION_CLEARS.m5 = true; MISSION_CLEARS.ace_su57 = true; }
      if (UNLOCKS.su35) { MISSION_CLEARS.m5 = true; MISSION_CLEARS.ace_su35 = true; }
      if (UNLOCKS.f22)  { MISSION_CLEARS.m5 = true; MISSION_CLEARS.ace_f22 = true; }
      if (UNLOCKS.x40)  { MISSION_CLEARS.m5 = true; MISSION_CLEARS.ace_x40 = true; }
    }
  } catch (e) {}
}

function saveMissionClears() {
  if (typeof MASTERY_NOSAVE !== 'undefined' && MASTERY_NOSAVE) return;
  try {
    localStorage.setItem('fs_mission_clears', JSON.stringify(MISSION_CLEARS));
  } catch (e) {}
}

function markMissionClearKey(key) {
  if (!key || !(key in MISSION_CLEARS)) return false;
  if (!MISSION_CLEARS[key]) {
    MISSION_CLEARS[key] = true;
    saveMissionClears();
    return true;
  }
  return false;
}

function recordWorldClear(W) {
  if (!W || W.isTraining) return;
  if (W.mission === 1) markMissionClearKey('m1');
  else if (W.mission === 2) markMissionClearKey('m2');
  else if (W.mission === 3) markMissionClearKey('m3');
  else if (W.mission === 4) markMissionClearKey('m4');
  else if (W.mission === 4.5) markMissionClearKey('m45');
  else if (W.mission === 5.6) markMissionClearKey('m56');
  else if (W.mission === 5) {
    markMissionClearKey('m5');
    if (W.aceKey === 'su57') markMissionClearKey('ace_su57');
    else if (W.aceKey === 'su35') markMissionClearKey('ace_su35');
    else if (W.aceKey === 'f22') markMissionClearKey('ace_f22');
  } else if (W.mission === 5.5) {
    markMissionClearKey('m5');
    if (W.aceKey === 'su57') markMissionClearKey('ace_su57');
    else if (W.aceKey === 'su35') markMissionClearKey('ace_su35');
    else if (W.aceKey === 'f22') markMissionClearKey('ace_f22');
    markMissionClearKey('ace_x40');
  } else if (W.mission === 6) markMissionClearKey('m6');
  else if (W.mission === 7) markMissionClearKey('m7');
  else if (W.mission === 10) markMissionClearKey('m10');
  else if (W.mission === 12) markMissionClearKey('m12');
  else if (W.mission === 13) markMissionClearKey('m13');
}

// 미션 탭별로 도감에서 조회할 수 있는 적 항목 목록
// 미션 5는 기본 콘스탄틴 편대와 3개의 에이스 분기 루트, 히든 보스 루트가 각각 별도 클리어 조건을 가진다.
const ENEMY_ENCYCLOPEDIA = {
  1: [
    {
      clearKey: 'm1',
      name: '스바로그 편대 & 장거리 폭격기단',
      unit: '유라시아 합중국 연맹 항공우주군 선봉 타격대',
      modelKey: 'f16',
      col: [175, 85, 70],
      scale: [1, 1, 1],
      specs: '주요 전력: 전술 호위 전투기 및 초음속 전략 폭격기  |  출현 공역: 7번 비행 훈련소 상공',
      lines: [
        '개전 직후 태평양 조약기구군 7번 비행 훈련소를 기습 타격한 유라시아군의 선봉 항공 부대.',
        '불의 신에서 이름을 따온 스바로그 편대는 훈련을 막 마친 신참 조종사들을 상대로 무자비한 사냥을 벌여 루키 킬러라는 악명을 떨쳤다.',
        '다수의 폭격기 편대를 엄호하며 총 3차례의 파상 공세를 가해 오며, 마지막 3차 공세에서는 음속의 두 배로 가속하는 초고속 폭격기를 투입해 방공망 돌파를 시도한다.'
      ],
      weapons: [
        {
          slot: 'PRIMARY',
          label: '중·단거리 공대공 미사일 및 기관포',
          title: '스바로그 호위 편대 무장 체계',
          sub: '공대공 미사일 및 근접 기관포 교전',
          lines: [
            '호위기들은 중거리 레이더 유도 미사일과 단거리 열추적 미사일을 혼용하여 훈련소 상공의 제공권을 압박한다.',
            '폭격기 본대는 자체 후방 방어 기총 터릿을 갖추고 있어 꼬리 뒤에 일직선으로 느리게 붙는 추격기에 대응 사격을 가한다.'
          ]
        }
      ]
    }
  ],
  2: [
    {
      clearKey: 'm2',
      name: '광익 편대 & 전방 방공 포대',
      unit: '유라시아 합중국 연맹 동부군구 지상 방공망 및 증원 에이스 편대',
      modelKey: 'f15',
      col: [175, 85, 70],
      scale: [1, 1, 1],
      specs: '주요 전력: 지대공 미사일 진지 · 대공포 진지 · 주력 제공 전투기  |  출현 공역: 크릭 포스트 전진기지',
      lines: [
        '크릭 포스트 아군 육군 전진기지를 포위한 유라시아 지상군의 야전 방공 진지와, 방공망이 타격받자 긴급 투입된 아시아 전선의 베테랑 비행대.',
        '지상 진지는 산악 지형의 능선과 골짜기마다 장거리 지대공 미사일 발사대와 예측 사격 대공포를 묶어 배치해 저공 접근을 차단한다.',
        '지대공 미사일 진지가 둘 이상 무력화되면 광익 편대가 전장에 난입하며, 편대원 간의 유기적인 협공 전술인 썬더 클라우드 어택으로 아군기를 압박한다.'
      ],
      weapons: [
        {
          slot: 'GROUND AD',
          label: '야전 지대공 미사일 및 대공포망',
          title: '통합 야전 방공 체계',
          sub: '반능동 레이더 유도 지대공 미사일 및 탄막 대공포',
          lines: [
            '지대공 미사일 포대는 탐색과 락온 단계를 거쳐 고기동 미사일을 발사하며, 산 능선 뒤로 숨거나 초저공으로 비행하면 레이더 시선이 차단되어 유도가 끊어진다.',
            '대공포 진지는 반경 4.5킬로미터 이내로 진입한 항공기의 이동 경로를 예측해 고속 탄막을 형성하므로 직선 비행을 피하고 끊임없이 기동해야 한다.'
          ]
        }
      ]
    }
  ],
  3: [
    {
      clearKey: 'm3',
      name: "텐그리 스카이레이더 '칸' & 기동함대",
      unit: '유라시아 합중국 연맹 태평양 원정 항모강습단 및 직속 함재 비행단',
      modelKey: 'f18',
      col: [185, 75, 65],
      scale: [1, 1, 1],
      specs: '주요 전력: 기함 항공모함 · 스푸트니크급 순양함 · 캅카스급 구축함 · 함재 전투기  |  출현 공역: 니힐루스 해역',
      lines: [
        '와스프 편대의 연승을 저지하기 위해 오세아니아 방면에서 니힐루스 해역으로 급파된 유라시아 해군의 주력 항모 전단.',
        '전장에 등장할 때마다 공개 통신 채널로 고유 선율을 송출하는 함재 비행단 텐그리 스카이레이더가 상공을 수호하며, 편대장 칸을 필두로 해수면에 밀착한 저공 기동전을 펼친다.',
        '함대 본대는 캅카스급 구축함과 스푸트니크급 방공순양함이 외곽 방공망을 형성하고 기함 항공모함이 중앙에서 함재기를 주기적으로 증원한다.'
      ],
      weapons: [
        {
          slot: 'FLEET AD',
          label: '다층 함대 방공망 및 근접방어무기',
          title: '함대 통합 방공 시스템',
          sub: '장거리 함대공 미사일 · 단거리 함대공 미사일 · 다연장 근접방어기관포',
          lines: [
            '함대에서 10킬로미터 바깥 공역은 구축함과 순양함의 장거리 함대공 미사일 3점사 탄막이 담당하고, 10킬로미터 안쪽 공역은 항공모함의 고기동 단거리 함대공 미사일이 방어한다.',
            '함선에 육박한 대함 미사일과 항공기에 대해서는 함급별로 최대 3문까지 탑재된 근접방어기관포가 고속 탄막을 퍼부어 요격한다.'
          ]
        }
      ]
    }
  ],
  4: [
    {
      clearKey: 'm4',
      name: '제9 공중기동특전편대 샤힌',
      unit: '유라시아 합중국 연맹 직할 공중기동특전비행대',
      modelKey: 'f15',
      col: [170, 90, 68],
      scale: [1, 1, 1],
      specs: '주요 전력: 정예 공중우세 전투기 8기 본대 및 고속 추격대 4기  |  출현 공역: 7번 비행 훈련소 상공',
      lines: [
        '기동함대 격침에 대한 보복으로 7번 비행 훈련소를 지도에서 지워버리기 위해 새벽 기습을 감행한 유라시아군의 정예 특전 비행대.',
        '광신적인 투지와 공격성을 지닌 파일럿들로 구성되어 있으며, 세 종류의 주력 전투기를 혼성 편조하여 사방에서 동시다발적인 중거리 미사일 포화를 가한다.',
        '본대 8기를 모두 격파하고 서쪽 탈출 공역으로 이탈하는 순간에도 후방에서 4기의 고속 추격대가 끝까지 따라붙어 집요하게 꼬리를 노린다.'
      ],
      weapons: [
        {
          slot: 'AIR SUP',
          label: '혼성 편대 다방향 공대공 미사일 포화',
          title: '샤힌 편대 전술 무장',
          sub: '능동 레이더 유도 미사일 및 전방위 열추적 미사일',
          lines: [
            '넓게 산개한 대형을 유지하며 기만체 구름이 겹치지 않도록 거리를 벌리고, 다수의 능동 레이더 미사일로 퇴로를 차단한다.',
            '후방에서 증원되는 추격대 4기는 열추적 단거리 미사일과 기관포로 무장한 채 전속력으로 거리를 좁혀 근접 격투전을 강요한다.'
          ]
        }
      ]
    }
  ],
  4.5: [
    {
      clearKey: 'm45',
      name: '블랙 마운틴 방공망 & 요격 비행대',
      unit: '유라시아 합중국 연맹 서부군구 후방 전략 군수·방공 사령부',
      modelKey: 'f15ex',
      col: [155, 165, 185],
      scale: [1, 1, 1],
      specs: '주요 전력: 역원뿔 조기경보 레이더 38개소 · 긴급 요격 전투기 편대  |  출현 공역: 블랙 마운틴 분지',
      lines: [
        '유라시아 서부 전선의 모든 물자와 예비대를 총괄하는 블랙 마운틴 분지 복합단지와 이를 호위하는 철통같은 산악 방공 레이더망.',
        '계곡과 능선 곳곳에 배치된 38개소의 방공 레이더가 하늘을 향해 역원뿔 형태의 탐지 빔을 쏘아 올리며, 산벽 뒤에 숨어 저공으로 비행하지 않으면 즉각 탐지된다.',
        '한 번이라도 레이더망에 포착되면 전방 공군기지 활주로에서 최신예 바이퍼 편대가 즉시 긴급 이륙하고, 시간이 지날수록 대량의 미사일을 적재한 중전투기 본대와 후속 추격대가 끝없이 증원된다.'
      ],
      weapons: [
        {
          slot: 'RADAR NET',
          label: '경보 단계 연동 다연장 지대공 미사일 & 요격기',
          title: '블랙 마운틴 통합 방공 경보 체계',
          sub: '경보 단계별 기하급수적 미사일 일제 사격 및 요격기 스크램블',
          lines: [
            '레이더 역원뿔에 재차 발각될 때마다 경보 단계가 상승하며, 지대공 미사일 포대가 한 번에 발사하는 미사일 숫자가 두 배씩 폭증한다.',
            '신관 해제 코드 입력에 실패할 경우 암호화 전파 누출로 인해 모든 레이더 진지의 탐지 반경과 조사각이 더욱 촘촘하게 확장된다.'
          ]
        }
      ]
    }
  ],
  5: [
    {
      clearKey: 'm5',
      name: '콘스탄틴 편대 — 유리 칼리모프',
      unit: '유라시아 합중국 연맹 서부군구 최후 방위 비행대',
      modelKey: 'su35',
      col: [145, 155, 165],
      scale: [1, 1, 1],
      specs: '주요 전력: 고도제한 협곡 요격망 · 전략 미사일 사일로 · 정예 요격 편대  |  출현 공역: 탄도미사일 기지 협곡',
      lines: [
        '전쟁의 패색이 짙어진 유라시아 전략사령부가 최후의 보복 수단으로 가동한 탄도미사일 사일로와, 이를 사수하기 위해 출격한 유리 칼리모프 편대장의 비행대.',
        '협곡 상공에는 기만체와 노칭이 전혀 통하지 않고 오직 지형 차폐로만 피할 수 있는 고도제한 요격망이 깔려 있어 초저공 협곡 돌파를 강제한다.',
        '사일로가 파괴된 뒤 퇴각하는 아군기 앞에 나타난 유리 칼리모프는 핵폭격으로 딸 레지나를 잃은 비통함을 안고 마지막 결전을 벌인다.'
      ],
      weapons: [
        {
          slot: 'CANYON AD',
          label: '협곡 고도제한 초고속 요격 미사일 및 공대공 무장',
          title: '고도제한 요격망 & 콘스탄틴 편대 무장',
          sub: '60G 고기동 요격 미사일 및 중·단거리 공대공 미사일',
          lines: [
            '협곡 바닥 기준 허용 고도를 초과해 벽 위로 노출되면 즉각 경보가 울리며, 기만체에 속지 않는 초고속 요격 미사일이 발사된다.',
            '콘스탄틴 편대는 협곡을 빠져나가는 길목을 막아서며 중거리 레이더 미사일과 고기동 근접전으로 퇴각로를 압박한다.'
          ]
        }
      ]
    },
    {
      clearKey: 'ace_su57',
      name: "하야세 히카리 — 'GHOST 1'",
      unit: '유라시아 합중국 연맹 제44항공사단 제4전술전투비행대대 [아군 무손실 루트]',
      modelKey: 'su57',
      col: [112, 122, 128],
      scale: [1, 1, 1],
      specs: '탑승 기체: Su-57 Felon  |  내구도: 300  |  기동 한계: 10G  |  스텔스 피탐: 5km',
      lines: [
        '사일로 타격 과정에서 아군 지상군에 단 한 명의 오사 피해도 입히지 않고 임무를 완수했을 때 프로젝트 폭스트롯에 의해 투입되는 스텔스 에이스.',
        '과거 아군 나이트 편대장 이타노 레이의 전우였으나 아프리카 전선에서 실종된 뒤 유라시아군에 몸담게 되었으며, 기체 데이터링크를 통해 진해 아시아 사령부로 향하는 대륙간 탄도미사일을 유도한다.',
        '3차원 추력편향 노즐을 활용한 초고기동과 스텔스 성능, 그리고 전방에서 날아오는 적외선 미사일을 레이저로 태워버리는 지향성 적외선 방해장비를 갖추고 있다.'
      ],
      weapons: [
        {
          slot: 'ICBM LINK',
          label: '대륙간 탄도미사일 데이터링크 & 101KS-O 레이저 방어',
          title: '프로젝트 폭스트롯 & 스텔스 교전 체계',
          sub: '재진입 제한시간 150초 타임어택 및 전방 적외선 미사일 무력화',
          lines: [
            '탄도미사일 탄두가 대기권에 재진입하기까지 주어진 2분 30초 안에 고스트 1을 격추하여 데이터링크를 끊지 못하면 아군 사령부가 핵 타격을 입는다.',
            '5킬로미터 바깥에서는 레이더 락온이 불가능하며, 정면 반구에서 발사된 열추적 미사일은 레이저 방어 장비에 의해 유도가 무력화된다.'
          ]
        }
      ]
    },
    {
      clearKey: 'ace_su35',
      name: "아돌프 헤클러 — 'DRAGONFLY 1'",
      unit: '유라시아 합중국 연맹 제32항공사단 제1타격전투비행대대 배속 용병 [경미 손실 루트]',
      modelKey: 'su35',
      col: [150, 150, 138],
      scale: [1, 1, 1],
      specs: '탑승 기체: Su-35S Flanker-E  |  내구도: 360  |  기동 한계: 12G',
      lines: [
        '사일로 타격 시 아군 지상군 오사 손실률이 0퍼센트를 초과하되 10퍼센트 미만일 때 등장하는 광기 어린 백만 루블짜리 청부 용병 에이스.',
        '조약 전쟁 내내 기체에 흠집 한 번 나지 않았다는 자부심과 특유의 결벽증에 가까운 미학을 지녔으며, 사일로 방어 계약이 깨지자 나침반의 목을 가져가 계약을 만회하려 든다.',
        '중력을 무시하는 듯한 12G 급선회와 360에 달하는 높은 기체 내구도를 바탕으로 들이받을 듯이 공격적인 근접 격투전을 걸어온다.'
      ],
      weapons: [
        {
          slot: 'SUPER BFM',
          label: '12G 추력편향 초고기동 & 고화력 30mm 기관포',
          title: '드래곤플라이 1 근접 격투 체계',
          sub: '전 영역 포스트 스톨 기동 및 중·단거리 미사일 연사',
          lines: [
            '일반 전투기의 구조 한계를 뛰어넘는 12G 선회로 순식간에 공격 각도를 선점하며, 피탄될수록 대사가 격앙되며 더욱 거세게 몰아붙인다.',
            '정면 대결로 격추하거나 남쪽 15킬로미터 후방의 아군 본진 방공포대 안전선까지 유인해 퇴각시킬 수 있다.'
          ]
        }
      ]
    },
    {
      clearKey: 'ace_f22',
      name: "커미사르 리더 — 'COMMISSAR LEADER'",
      unit: '태평양 조약기구 연방 제66야간전투항공단 제6전술전투비행대대 위장 독전대 [중대 손실 루트]',
      modelKey: 'f22',
      col: [74, 80, 92],
      scale: [1, 1, 1],
      specs: '탑승 기체: F-22A Raptor  |  내구도: 300  |  기동 한계: 9G  |  스텔스 피탐: 1km',
      lines: [
        '사일로 타격 과정에서 아군 지상군 오사 손실률이 70퍼센트를 초과했을 때, 아군 사살 혐의에 대한 즉결 처형을 명분으로 후방 6시 방향에서 기습해 오는 암살자.',
        '표면상으로는 태평양 조약기구군의 군기 유지 독전대를 자처하지만, 실제로는 작전 통제관과 내통하여 최강의 에이스인 나침반을 제거하려 한 유라시아군의 스파이였다.',
        '1킬로미터 이내로 접근하기 전에는 레이더 락온이 전혀 걸리지 않는 극단적인 스텔스 성능과 압도적인 수직 기동성을 이용해 사각지대에서 사냥감을 노린다.'
      ],
      weapons: [
        {
          slot: 'STEALTH',
          label: '1km 초근접 스텔스 & 후미 기습 미사일 사격',
          title: '커미사르 리더 암살 교전 체계',
          sub: '초근거리 스텔스 은폐 및 내부 무장창 기습 타격',
          lines: [
            '교전 시작과 동시에 플레이어의 정후방에서 능동 레이더 미사일을 발사하며 덮쳐오므로 즉각적인 회피 기동이 요구된다.',
            '무장창이 열리는 찰나의 순간이나 1킬로미터 이내 근접전, 혹은 열상 추적 센서와 기관포를 활용해야만 포착할 수 있다.'
          ]
        }
      ]
    },
    {
      clearKey: 'ace_x40',
      name: "나이트메어 1 — 'MOON 11'",
      unit: '유라시아 특수기술연구소 직할 실험비행대 / 프로젝트 ENSI [미션 5.5 히든 보스]',
      modelKey: 'x40',
      col: [222, 224, 228],
      scale: [1, 1, 1],
      specs: '탑승 기체: X-40 Nightmare  |  내구도: 450  |  초기 기동 한계: 60G -> 뇌신경 손상 시 5G까지 저하',
      lines: [
        '미션 5에서 에이스를 직접 격추한 뒤 본진으로 귀환하던 중, 전쟁이 끝났음에도 단독으로 아군 본진 기지 상공을 유린하며 등장하는 최후의 실험기 보스.',
        '전진익과 후방 안정판이 결합된 다이아몬드 박스윙 기체에 조종사의 뇌신경을 비행제어 컴퓨터와 직결하는 인터페이스를 탑재하여, 인간이 견딜 수 없는 60G의 초상식적 기동을 구현했다.',
        '그러나 급기동을 반복할수록 파일럿의 신경 회로가 타들어 가며 기동 한계가 영구적으로 하락하고, 체력이 한계에 달하면 무인 슬레이브 전투기들을 사출하며 최후의 발악을 벌인다.'
      ],
      weapons: [
        {
          slot: 'EML & UAV',
          label: '초고속 전자기 레일건 3점사 & 슬레이브 무인기 사출',
          title: 'X-40 나이트메어 복합 무장 체계',
          sub: '사거리 60km 전자기 가속포 · 자동 재장전 열추적 미사일 · 무인기 사출',
          lines: [
            '동체 하부의 전자기 레일건은 2.5초간 붉은 레이저로 표적을 조준한 뒤 초속 4,500미터의 탄자를 3점사로 발사하여 직격 시 치명적인 피해를 입힌다.',
            '초반에는 레일건 조준선을 피하며 고기동을 강요해 파일럿의 신경 과부하를 유발하고, 스트라이더·가루다·조커 편대가 증원되면 합동 공격으로 격추해야 한다.'
          ]
        }
      ]
    }
  ],
  6: [
    {
      clearKey: 'm6',
      name: '전략 공중전함 아스널 버드 & MQ-101',
      unit: '유라시아 강경 잔당 세력이 탈취한 초대형 공중 요새',
      modelKey: 'mq101',
      col: [215, 225, 238],
      scale: [1.4, 1.4, 1.4],
      specs: '전폭: 1,100m  |  순항 속도: 400kt  |  추진부: 주 프로펠러 2기 · 보조 프로펠러 6기  |  총합 내구도: 25,100+',
      lines: [
        '조약 전쟁 종결 6개월 후, 항복에 불복한 유라시아 강경 잔당 세력이 탈취하여 전방 기지와 도시를 초토화한 전폭 1.1킬로미터의 초대형 전략 공중전함.',
        '주익 후방의 주 프로펠러 2기와 보조 프로펠러 6개로 거대한 기체를 띄우며, 주 프로펠러는 파괴되더라도 예비 발전 계통을 통해 한 차례 자가 재생한다.',
        '모든 프로펠러를 완전히 파괴하면 동체 하부의 장갑이 열리며 중앙 코어 유닛이 노출되고, 동시에 함체 전체가 광폭화 상태에 돌입하며 전 화력의 출력이 극대화된다.'
      ],
      weapons: [
        {
          slot: 'ARSENAL',
          label: '전방 대구경 레이저 · 후방 펄스 레이저 · 12연장 미사일 · 무인기 군단',
          title: '아스널 버드 전방위 방공 및 무인기 투사 체계',
          sub: '방향별 조건부 타격 가능 무장 및 MQ-101 무인 전투기 대량 사출',
          lines: [
            '기수 전방 60도 구역은 고출력 전술 레이저가 쓸어버리고 후방은 고정밀 펄스 레이저 포대가 방어하며, 주익 상부의 12개 미사일 포대가 탄약 제한 없이 대공 미사일을 쏟아낸다.',
            '이 무장들은 각각 정면, 후방 하단, 상부에서 공격해야만 장갑을 뚫고 파괴할 수 있으며, 주익 하부 도킹 베이에서는 호위 및 추격 임무를 띤 무인 전투기 편대가 주기적으로 사출된다.'
          ]
        }
      ]
    }
  ],
  7: [
    {
      clearKey: 'm7',
      name: '잠수항공모함 알리콘 — 마티아스 토레스',
      unit: '구 유라시아 해군 탈주 전략 잠수항공모함',
      modelKey: 'rafale',
      col: [68, 78, 94],
      scale: [1.1, 1.1, 1.1],
      specs: '전장: 495m  |  수중 속력: 42kt / 수상 속력: 37kt  |  함재기: 라팔 비행대 & 수중 발사 무인기',
      lines: [
        '항복 명령을 거부하고 심해로 잠적한 마티아스 토레스 함장과 승조원들이 운용하는 전장 495미터급 초대형 전략 잠수항공모함.',
        '잠항 중에는 어떠한 일반 미사일이나 폭탄도 통하지 않으며, 오직 음향 유도 경어뢰와 함대 지원 대잠 로켓으로만 압력선체에 충격을 누적시켜 수면 위로 강제 부상시킬 수 있다.',
        '부상 후에는 좌우 현측의 밸러스트 탱크 4기를 모두 파괴해야 재잠항을 막을 수 있으며, 모든 밸러스트 탱크가 파괴되면 등판이 갈라지며 대도시를 타격할 수 있는 초대형 전략 레일 캐논을 전개한다.'
      ],
      weapons: [
        {
          slot: 'SUB ARMS',
          label: '대공 레일건 2문 · 함재 라팔 편대 · 수직발사관 · 근접방어화기',
          title: '알리콘 대공 방어 및 항공 타격 체계',
          sub: '함수·함미 대공 레일건, 함재기 발함 갑판 및 다층 방공망',
          lines: [
            '함수와 함미에 배치된 2기의 대공 레일건은 직격 시 항공기를 일격에 격추하지만, 포탑 선회 속도가 느리고 고저각과 좌우 사계가 제한되어 있어 근거리에서 빠르게 횡기동하거나 사각지대로 파고들면 회피할 수 있다.',
            '잠항 중 어뢰에 피탄될 때마다 수중 발사 무인기를 사출하며, 부상 중에는 비행갑판에서 2분마다 라팔 함재기 편대를 발함시켜 아군기와 항공모함 엔터프라이즈를 위협한다.'
          ]
        }
      ]
    }
  ],
};


// =====================================================================
// 초회차 플레이어 & ?firstplay 전용: 상황 조우형 슬로모션 전술 튜토리얼 데이터
// =====================================================================
const TUTORIAL_DEFS = {
  arh_incoming: {
    key: 'arh_incoming',
    title: 'TACTICAL ALERT // 중거리 레이더 유도 미사일 접근',
    col: '#ffea55',
    steps: [
      { text: '능동 레이더 유도 미사일이 접근 중입니다.', focus: 'MISSILE_BODY', dur: 4.2 },
      { text: '모든 미사일에는 배기연이 있습니다.', focus: 'MISSILE_TRAIL', dur: 4.2 },
      { text: '배기연의 위치를 보고 미사일의 위치를 추정하여 최대한 90도로 비행하십시오.', focus: 'NOTCH_90', dur: 4.8 },
    ],
  },
  rwr_m_close: {
    key: 'rwr_m_close',
    title: 'TACTICAL ALERT // 레이더 유도 미사일 종말 근접',
    col: '#ff4a4a',
    steps: [
      { text: '레이더 유도 미사일이 근접했습니다.', focus: 'MISSILE_BODY', dur: 4.0 },
      { text: '화면 우하단에는 RWR이 있습니다.', focus: 'HUD_RWR', dur: 4.2 },
      { text: '표시되는 M을 3시 방향 또는 9시 방향에 두고, F 키를 눌러 기만체를 사출하십시오.', focus: 'HUD_RWR_3_9', dur: 5.0 },
    ],
  },
  ir_incoming: {
    key: 'ir_incoming',
    title: 'TACTICAL ALERT // 적외선 유도 미사일 접근',
    col: '#ff9a3c',
    steps: [
      { text: '적외선 유도 미사일이 접근 중입니다.', focus: 'MISSILE_BODY', dur: 4.0 },
      { text: '이 미사일은 뜨거운 것을 따라갑니다.', focus: 'PLAYER_HEAT', dur: 4.2 },
      { text: '애프터버너를 끄고, 최대한 미사일의 시야에서 벗어나는 한편, F키로 기만체를 사출하십시오.', focus: 'HUD_THR_CM', dur: 5.0 },
    ],
  },
  dogfight_merge: {
    key: 'dogfight_merge',
    title: 'TACTICAL GUIDE // 근접 선회전 진입',
    col: '#5cf',
    steps: [
      { text: '적기와 근접 교전 거리에 진입했습니다.', focus: 'ENEMY_AC', dur: 4.0 },
      { text: '선회 중 속도가 너무 떨어지면 실속하고, 너무 빠르면 선회 반경이 넓어집니다.', focus: 'HUD_SPD_TAPE', dur: 4.6 },
      { text: '적절한 선회 속도를 유지하며 적기의 꼬리를 잡거나 근거리 무장으로 대응하십시오.', focus: 'ENEMY_AC', dur: 4.6 },
    ],
  },
  sam_lock_alert: {
    key: 'sam_lock_alert',
    title: 'TACTICAL ALERT // 지대공·함대공 방공 레이더 락온',
    col: '#ff6a4a',
    steps: [
      { text: '적 방공 레이더가 기체를 락온했습니다.', focus: 'SAM_SITE', dur: 4.0 },
      { text: '지상·함선 레이더는 지형이나 해수면 근처의 저고도 목표를 추적하기 어렵습니다.', focus: 'HUD_ALT_TAPE', dur: 4.5 },
      { text: '산 능선 뒤로 숨거나 해수면 가까이 초저공으로 하강하여 레이더 시선을 차단하십시오.', focus: 'HUD_ALT_TAPE', dur: 4.8 },
    ],
  },
  beam_railgun_warn: {
    key: 'beam_railgun_warn',
    title: 'TACTICAL WARNING // 고출력 직사 병기 조준 포착',
    col: '#ff2255',
    steps: [
      { text: '적의 고출력 직사 병기가 조준을 개시했습니다.', focus: 'BEAM_LINE', dur: 4.0 },
      { text: '이 공격은 기만체로 교란할 수 없으며 직격 시 치명적인 피해를 입습니다.', focus: 'BEAM_LINE', dur: 4.4 },
      { text: '발사 전까지 조준선의 사선 바깥으로 급기동하여 이탈하십시오.', focus: 'BEAM_LINE', dur: 4.6 },
    ],
  },
  alicorn_search_zone: {
    key: 'alicorn_search_zone',
    title: 'TACTICAL GUIDE // 광역 대잠 탐색 및 자기탐색장치',
    col: '#6ef2b8',
    steps: [
      { text: '적 잠수함이 이 탐색 구역 어딘가에 잠항해 있습니다.', focus: 'SEARCH_ZONE', dur: 4.2 },
      { text: '아군 초계기를 적 무인기로부터 지켜낼수록 탐색 원이 빠르게 좁혀집니다.', focus: 'PATROL_AC', dur: 4.5 },
      { text: 'L키로 자기탐색장치를 켠 뒤 고도 450m · 속도 340kt 이하로 저공 비행하여 정확한 위치를 확정하십시오.', focus: 'HUD_MAD_PANEL', dur: 5.2 },
    ],
  },
  stall_warning: {
    key: 'stall_warning',
    title: 'FLIGHT WARNING // 실속 및 양력 상실',
    col: '#ffaa33',
    steps: [
      { text: '기체가 실속 상태에 진입했습니다.', focus: 'HUD_SPD_TAPE', dur: 4.0 },
      { text: '받음각이 한계를 넘어 날개가 양력을 잃었습니다. 이 상태에서 기수를 더 당기면 추락합니다.', focus: 'HUD_SPD_TAPE', dur: 4.5 },
      { text: '스로틀을 높이고 기수를 수평 아래로 낮춰 속도를 먼저 회복하십시오.', focus: 'HUD_STALL_RECOVERY', dur: 4.6 },
    ],
  },
  canyon_alt_breach: {
    key: 'canyon_alt_breach',
    title: 'TACTICAL ALERT // 협곡 고도제한 초과 경보',
    col: '#ff3333',
    steps: [
      { text: '협곡 제한고도를 초과하여 고도제한 요격망에 포착되었습니다.', focus: 'HUD_ALT_TAPE', dur: 4.0 },
      { text: '고도제한 요격 미사일은 기만체와 회피 기동이 전혀 통하지 않습니다.', focus: 'HUD_ALT_TAPE', dur: 4.4 },
      { text: '즉시 협곡 벽 아래로 하강하여 지형으로 미사일의 시선을 차단하십시오.', focus: 'CANYON_FLOOR', dur: 4.8 },
    ],
  },
  stealth_cone_pal: {
    key: 'stealth_cone_pal',
    title: 'CLASSIFIED GUIDE // 역원뿔 레이더망 회피 및 신관 인증',
    col: '#7dff8a',
    steps: [
      { text: '적 조기경보 레이더의 역원뿔 조사 구역이 전방에 전개되어 있습니다.', focus: 'RADAR_CONE_SITE', dur: 4.2 },
      { text: '산 능선 뒤쪽 저공으로 비행하면 녹색 레이더 빔을 차단하여 발각을 피할 수 있습니다.', focus: 'HUD_MINI_RADAR', dur: 4.6 },
      { text: '목표 반경 38km 진입 후에는 조종간에서 손을 떼고 수평 중립 상태에서 신관 코드를 입력하십시오.', focus: 'HUD_MINI_RADAR', dur: 5.0 },
    ],
  },
  alicorn_surface_resupply: {
    key: 'alicorn_surface_resupply',
    title: 'TACTICAL GUIDE // 잠수함 부상 및 타격 무장 환장',
    col: '#ffd24a',
    steps: [
      { text: '알리콘이 수면 위로 강제 부상했습니다.', focus: 'SURFACED_SUB', dur: 4.0 },
      { text: '부상한 잠수함의 밸러스트 탱크와 갑판 무장은 공대지·대함 폭장으로 타격해야 합니다.', focus: 'HUD_WPN_RACK', dur: 4.5 },
      { text: '남쪽 활주로 또는 항공모함에 착륙하면 부상 타격용 폭장으로 즉시 재보급할 수 있습니다.', focus: 'RESUPPLY_BASE', dur: 5.0 },
    ],
  },
  ciws_wall_fire: {
    key: 'ciws_wall_fire',
    title: 'TACTICAL ALERT // 적 함정 근접방어기관포 탄막',
    col: '#ff8844',
    steps: [
      { text: '적 함정의 근접방어기관포 사거리에 진입했습니다.', focus: 'CIWS_SHIP', dur: 4.0 },
      { text: '정면으로 돌진하면 항공기가 큰 피해를 입고 발사한 미사일도 공중에서 요격당합니다.', focus: 'CIWS_SHIP', dur: 4.5 },
      { text: '사거리 밖에서 대함 미사일을 발사하거나 빠르게 횡기동하여 탄막을 회피하십시오.', focus: 'CIWS_SHIP', dur: 4.8 },
    ],
  },
  ally_asset_danger: {
    key: 'ally_asset_danger',
    title: 'TACTICAL ALERT // 아군 핵심 지원 자산 피격 위기',
    col: '#6cf',
    steps: [
      { text: '적기가 아군 핵심 지원 자산을 공격하고 있습니다.', focus: 'ALLY_ASSET_TGT', dur: 4.0 },
      { text: '초계기가 격추되면 탐색 원 축소가 느려지고, 항공모함이 격침되면 전진 재보급 거점을 잃게 됩니다.', focus: 'ALLY_ASSET_TGT', dur: 4.8 },
      { text: '아군 자산 주변의 적 무인기나 함재기를 우선 요격하여 보호하십시오.', focus: 'ALLY_ASSET_ATTACKER', dur: 4.8 },
    ],
  },
  // 전 난이도 최초 조우 시 슬로모션 튜토리얼: 에이스·정예 편대·일반 전투기 공격/방어 시그니처 기동 파훼 힌트
  sig_su35_cobra: {
    key: 'sig_su35_cobra',
    title: 'ACE OFFENSE // 푸가초프 코브라 역전 (DRAGONFLY 1 · Su-35S)',
    col: '#ffaa44',
    steps: [
      { text: 'DRAGONFLY 1이 기수를 95°까지 치켜세워 에어브레이크처럼 급감속하며 오버슈트를 유도하고 있습니다!', focus: 'SIG_ACE', dur: 4.6 },
      { text: '파훼법: 같이 감속하지 말고 애프터버너로 수직 상승(High Yo-Yo)해 에너지를 보존한 뒤 위에서 내리꽂으십시오.', focus: 'HUD_SPD_TAPE', dur: 5.0 },
    ],
  },
  sig_su35_bell: {
    key: 'sig_su35_bell',
    title: 'ACE OFFENSE // 크보추어의 벨 (DRAGONFLY 1 · Su-35S)',
    col: '#ff8844',
    steps: [
      { text: 'DRAGONFLY 1이 수직 급상승 후 정점 테일슬라이드로 상대속도 0을 만들어 도플러 레이더 락온을 교란하고 180° 급강하 역습을 노립니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 정점 정지 0.7초 구간은 레이더 락이 풀리지만 저에너지·고열원 노출 상태이므로 IRST(I키), IR 미사일, 기관포에 극도로 취약합니다.', focus: 'SIG_ACE', dur: 5.2 },
    ],
  },
  sig_su35_beam_break: {
    key: 'sig_su35_beam_break',
    title: 'ACE DEFENSE // 3D TVC 플랫 빔 노치 브레이크 (DRAGONFLY 1 · Su-35S)',
    col: '#55d8ff',
    steps: [
      { text: 'DRAGONFLY 1이 3D 추력편향 노즐로 기수를 위협 직각(90° 빔)에 순간 고정하며 도플러 노치와 채프·플레어 사출, 추력 억제를 동시 전개합니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 빔 노치 중에는 레이더 미사일 낭비를 피하고 IRST(I키)로 추적을 유지한 뒤, 기동 직후 에너지가 빠진 하강 회복 구간을 추격하십시오.', focus: 'SIG_ACE', dur: 5.2 },
    ],
  },
  sig_f22_jturn: {
    key: 'sig_f22_jturn',
    title: 'ACE DEFENSE // 스텔스 J-턴 & 줌 클라임 (COMMISSAR · F-22A)',
    col: '#74d4ff',
    steps: [
      { text: 'COMMISSAR가 2D 추력편향 J-턴과 채프 전개 직후 슈퍼크루징 급상승으로 레이더 피탐 거리(1km) 밖으로 은폐를 시도합니다!', focus: 'SIG_ACE', dur: 4.6 },
      { text: '파훼법: 무리하게 수직 추격해 실속하지 말고 IRST(I키)로 추적하거나 적 무장창 개방(2초) 타이밍에 중거리 사격하십시오.', focus: 'HUD_ALT_TAPE', dur: 5.0 },
    ],
  },
  sig_f22_power_loop: {
    key: 'sig_f22_power_loop',
    title: 'ACE OFFENSE // 2D TVC 파워 루프 스냅샷 (COMMISSAR · F-22A)',
    col: '#ff9944',
    steps: [
      { text: 'COMMISSAR가 2D 피치 추력편향으로 60° 고받음각 초소반경 파워 루프를 그려 정점에서 즉각 AIM-9X와 20mm 기관포 스냅샷을 노립니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 같은 수직면에서 맞선회하면 기수 지향 속도에 밀리므로, 측면으로 수평 이탈(2-Circle)해 루프 정점의 저속 구간을 역공하십시오.', focus: 'HUD_SPD_TAPE', dur: 5.0 },
    ],
  },
  sig_su57_kulbit: {
    key: 'sig_su57_kulbit',
    title: 'ACE DEFENSE // 쿨비트 & DIRCM 복합 회피 (GHOST 1 · Su-57)',
    col: '#55d8ff',
    steps: [
      { text: 'GHOST 1이 360° 쿨비트 수직 루프를 돌며 전방 101KS-O DIRCM 레이저로 적외선 미사일 시커를 태워버립니다!', focus: 'SIG_ACE', dur: 4.6 },
      { text: '파훼법: 정면 반구 IR 사격을 피하고, DIRCM이 작동하지 않는 적기 후방 사각지대에서 기관포나 레이더 사격을 노리십시오.', focus: 'SIG_ACE', dur: 5.0 },
    ],
  },
  sig_su57_flat_pivot: {
    key: 'sig_su57_flat_pivot',
    title: 'ACE OFFENSE // 3D TVC 플랫 피벗 스냅샷 (GHOST 1 · Su-57)',
    col: '#ff6677',
    steps: [
      { text: 'GHOST 1이 3D 추력편향으로 급감속하며 수평면에서 기수를 180° 가까이 강제 비틀어(Flat Pivot) 측면 표적에 R-74M·기관포 스냅샷을 꽂습니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 수평 선회전으로 정면에 서지 말고 수직 고도를 확보(Boom & Zoom)한 뒤 속도가 바닥난 피벗 직후를 상공에서 덮치십시오.', focus: 'HUD_ALT_TAPE', dur: 5.0 },
    ],
  },
  sig_x40_snap: {
    key: 'sig_x40_snap',
    title: 'ACE OFFENSE // ENSI 60G 스냅 페이크 & 레일건 스냅샷 (MOON 11 · X-40)',
    col: '#ff7a3d',
    steps: [
      { text: 'MOON 11이 한쪽으로 페이크 기동 후 0.3초 만에 50G+ 스냅 뱅크로 반전하며 레일건 조준선을 강제 재정렬합니다!', focus: 'BEAM_LINE', dur: 4.6 },
      { text: '파훼법: 기동 자체는 무적이 아니므로 계속 급선회를 강요해 파일럿 ENSI 신경 과부하(최대 G 영구 하락)를 누적시키십시오.', focus: 'SIG_ACE', dur: 5.0 },
    ],
  },
  sig_x40_sidestep: {
    key: 'sig_x40_sidestep',
    title: 'ACE DEFENSE // ENSI 직교 사이드스텝 회피 (MOON 11 · X-40)',
    col: '#55eeff',
    steps: [
      { text: 'MOON 11이 접근 위협에 직교하는 2단 S-스냅 급기동과 채프·플레어 커튼, 순간 도플러 노치로 미사일 종말 유도를 붕괴시킵니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 방어 사이드스텝 역시 극심한 ENSI 신경 손상을 유발하므로, 미사일을 시차 발사(더블 탭)해 반복 회피를 강요해 최대 G를 깎아내십시오.', focus: 'SIG_ACE', dur: 5.2 },
    ],
  },
  sig_pixy_joust: {
    key: 'sig_pixy_joust',
    title: 'ACE MANEUVER // TLS 스위핑 & 헤드온 크로스 (SOLO WING PIXY)',
    col: '#ff2255',
    steps: [
      { text: 'SOLO WING PIXY가 진행 경로 앞→뒤로 ZOI-TLS 빔을 수평으로 쓸어 내리거나(1P), 후방 방어막 전개 후 정면 돌격(3P)을 시도합니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 1페이즈 빔 스위핑은 수평이 아닌 수직 급강하/급상승으로 회피하고, 3페이즈는 정면 교차 순간에만 사격하십시오.', focus: 'HUD_ALT_TAPE', dur: 5.0 },
    ],
  },
  sig_drag_bag: {
    key: 'sig_drag_bag',
    title: 'SQUADRON TACTIC // 협동 드래그 & 백 (Drag & Bag)',
    col: '#ffd24a',
    steps: [
      { text: '정예 편대 1기가 완만한 선회로 시선을 묶는(Drag) 동안, 다른 편대원이 고고도 측면 사각지대에서 급강하(Bag) 기습을 노립니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 한 기체에만 시야가 갇히지 말고 RWR/B-Scope로 고고도 측면기를 확인해 먼저 기수를 돌려 견제하십시오.', focus: 'HUD_RWR', dur: 5.0 },
    ],
  },
  // 일반 전투기 시그니처 기동 (HARD 이상 발동, 전 난이도 최초 조우 시 1회 슬로모션 튜토리얼)
  sig_f16_rate_lock: {
    key: 'sig_f16_rate_lock',
    title: 'FIGHTER OFFENSE // F-16C 9G 코너속도 2-서클 지속선회 락',
    col: '#ffaa44',
    steps: [
      { text: 'F-16C가 450kt 코너 속도와 풀 애프터버너를 유지한 채 9G 최대 지속선회율(2-Circle Rate Fight)로 당신의 6시 각도를 빠르게 잠식합니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 수평 2-서클 지속선회에서 F-16C를 이기려 하지 말고, 감속 원서클(1-Circle)로 반경을 좁히거나 수직면으로 선회 평면을 꺾어 각도를 깨십시오.', focus: 'HUD_SPD_TAPE', dur: 5.0 },
    ],
  },
  sig_f16_snap_beam: {
    key: 'sig_f16_snap_beam',
    title: 'FIGHTER DEFENSE // F-16C 240°/s 스냅-롤 9G 빔 브레이크',
    col: '#55d8ff',
    steps: [
      { text: 'F-16C가 초고속 롤 레이트로 즉각 90° 빔 자세에 돌입한 뒤 9G 수평 브레이크와 채프 살포로 도플러 레이더 락온과 사격선을 단숨에 끊습니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 빔 노치 구간에서는 레이더 미사일 낭비를 피하고, 선회 안쪽으로 과도하게 꺾지 말고 IRST 전환 또는 수직 고도 우위를 확보해 재진입하십시오.', focus: 'HUD_RWR', dur: 5.0 },
    ],
  },
  sig_f15_vertical_trap: {
    key: 'sig_f15_vertical_trap',
    title: 'FIGHTER OFFENSE // F-15C 버티컬 로켓 에너지 트랩 (Rope-a-Dope)',
    col: '#ffaa44',
    steps: [
      { text: 'F-15C가 1.0을 넘는 쌍발 추중비로 80° 이상 수직 로켓 상승하여 추격기를 저속 실속으로 유인한 뒤, 정점에서 하방 피치오버로 역습합니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 저속으로 무리하게 수직 추격하면 먼저 실속해 표적이 되므로, 하단에서 수평 속도를 보존하며 상승 정점에 기수를 미리 맞춰 사격하십시오.', focus: 'HUD_ALT_TAPE', dur: 5.0 },
    ],
  },
  sig_f15_diving_notch: {
    key: 'sig_f15_diving_notch',
    title: 'FIGHTER DEFENSE // F-15C 고속 다이브 빔 노치 & 채프 브레이크',
    col: '#55d8ff',
    steps: [
      { text: 'F-15C가 위협 방향 90° 측면으로 급강하 빔 노치와 채프 연속 살포를 수행해 도플러 레이더 락온을 끊고 미사일 에너지를 저고도에서 고갈시킵니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 빔 노치 구간에서는 레이더 미사일 추가 발사를 자제하고, IRST(I키) 전환 또는 근접 후 IR 미사일·기총으로 마무리하십시오.', focus: 'SIG_ACE', dur: 5.0 },
    ],
  },
  sig_f18_pirouette: {
    key: 'sig_f18_pirouette',
    title: 'FIGHTER OFFENSE // F/A-18E 하이-알파 피루엣 브레이크',
    col: '#ffaa44',
    steps: [
      { text: 'F/A-18E가 46° 고받음각 저속 선회(피루엣)로 좁은 원서클 반경 안에서 기수를 급속 지향해 단거리 미사일·기총 스냅샷을 노립니다!', focus: 'SIG_ACE', dur: 4.6 },
      { text: '파훼법: 저속 원서클 싸움에 말려들지 말고 애프터버너로 속도를 유지해 반경 밖으로 이탈한 뒤 에너지 우위로 재진입하십시오.', focus: 'HUD_SPD_TAPE', dur: 5.0 },
    ],
  },
  sig_f18_pedal_break: {
    key: 'sig_f18_pedal_break',
    title: 'FIGHTER DEFENSE // F/A-18E 하이-알파 페달 턴 & 급감속 브레이크',
    col: '#55d8ff',
    steps: [
      { text: 'F/A-18E가 LERX 저속 고받음각 조종성과 러더 페달 편향 급감속, 아이들 열신호 억제 및 플레어 집중 살포로 추격기의 오버슈트와 IR 락온 붕괴를 유도합니다!', focus: 'SIG_ACE', dur: 4.9 },
      { text: '파훼법: 저속 감속전에 끌려들어가면 역전당하므로, 하이 요요로 상공으로 빠져 에너지를 보존한 뒤 저속 회복 구간에 상방에서 압박하십시오.', focus: 'HUD_SPD_TAPE', dur: 5.1 },
    ],
  },
  sig_flanker_hook: {
    key: 'sig_flanker_hook',
    title: 'FIGHTER OFFENSE // Su-27/33 전술 훅 & 제한형 코브라',
    col: '#ffaa44',
    steps: [
      { text: '플랭커(Su-27/33)가 정적 불안정 FBW로 기수를 68°까지 급격히 치켜세워 에어브레이크처럼 감속하며 6시 추격기를 앞으로 흘려보냅니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 급감속한 기체 뒤로 바짝 붙지 말고 고도를 올려 거리를 벌린 뒤, 재가속으로 기수가 내려가는 회복 구간에 사격하십시오.', focus: 'HUD_SPD_TAPE', dur: 5.0 },
    ],
  },
  sig_flanker_airbrake_hook: {
    key: 'sig_flanker_airbrake_hook',
    title: 'FIGHTER DEFENSE // Su-27/33 스파인 에어브레이크 고받음각 덤프 & 수평 훅',
    col: '#55d8ff',
    steps: [
      { text: '플랭커(Su-27/33)가 대형 등부 에어브레이크 전개와 순간 고받음각 수평 훅 편향, 채프·플레어 커튼 살포로 근접 사격선과 미사일 유도를 한꺼번에 무너뜨립니다!', focus: 'SIG_ACE', dur: 4.9 },
      { text: '파훼법: 급감속 수평 훅에 맞춰 따라 꺾으면 오버슈트 위험이 크므로, 속도를 유지한 채 상방으로 선회면을 분리해 재가속 순간을 노리십시오.', focus: 'SIG_ACE', dur: 5.0 },
    ],
  },
  sig_su34_slashing: {
    key: 'sig_su34_slashing',
    title: 'FIGHTER OFFENSE // Su-34 고속 슬래싱 붐앤줌 패스',
    col: '#ffaa44',
    steps: [
      { text: '대형 전폭기 Su-34가 불리한 선회전을 피하고 380m/s+ 고속 사선 강하로 일격을 가한 뒤 속도를 유지해 그대로 돌파 이탈합니다!', focus: 'SIG_ACE', dur: 4.6 },
      { text: '파훼법: 정면 사선을 측면으로 비켜 지나보낸 뒤, 선회 반경이 큰 Su-34가 재진입을 위해 넓게 회전하는 후방 이탈 구간을 추격하십시오.', focus: 'SIG_ACE', dur: 5.0 },
    ],
  },
  sig_su34_khibiny_mask: {
    key: 'sig_su34_khibiny_mask',
    title: 'FIGHTER DEFENSE // Su-34 히비니 ECM 빔 노치 & 초저공 TFR 마스킹',
    col: '#55d8ff',
    steps: [
      { text: 'Su-34가 윙팁 히비니(Khibiny) 전자전 재밍과 90° 빔 노치, 채프 살포를 병행하며 초저공 고속 지형 은폐(Terrain Masking)로 레이더 추적을 끊습니다!', focus: 'SIG_ACE', dur: 4.9 },
      { text: '파훼법: 저고도 지면 클러터와 ECM 노치로 레이더 미사일 명중률이 급감하므로, 중·고고도에서 IRST로 시야를 유지하며 후방 IR 미사일·기총으로 압박하십시오.', focus: 'HUD_ALT_TAPE', dur: 5.1 },
    ],
  },
  sig_mig31_zoom_loft: {
    key: 'sig_mig31_zoom_loft',
    title: 'FIGHTER OFFENSE // MiG-31 초음속 줌-로프트 요격 (Zoom-Loft)',
    col: '#ffaa44',
    steps: [
      { text: '초음속 요격기 MiG-31이 마하 1.4+ 가속과 함께 28° 로프트 상승하여 장거리 미사일의 운동에너지와 사거리를 극대화해 발사합니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 정면 고고도에서 맞서면 사거리와 속도에 밀리므로, 저고도 지형 차폐나 90° 빔 노치로 장거리 미사일을 먼저 무력화하십시오.', focus: 'HUD_RWR', dur: 5.0 },
    ],
  },
  sig_mig31_zoom_crank: {
    key: 'sig_mig31_zoom_crank',
    title: 'FIGHTER DEFENSE // MiG-31 초음속 줌 & F-폴 크랭크 이탈',
    col: '#55d8ff',
    steps: [
      { text: 'MiG-31이 채프를 살포하며 50° 측면 크랭크와 초음속 상승 이탈로 장거리 미사일의 추진 연료와 운동에너지를 소진시킵니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '파훼법: 원거리 미사일 남발을 피하고, 선회력이 5.5G로 둔한 MiG-31이 재돌입할 때 근접전으로 끌어들여 제압하십시오.', focus: 'HUD_SPD_TAPE', dur: 5.0 },
    ],
  },
  // 공용 BFM 12종 (NORMAL 이상 모든 전투기 조종사 구사, 최초 조우 시 대응 튜토리얼)
  bfm_unloading: {
    key: 'bfm_unloading',
    title: 'COMMON BFM · ENERGY // 언로딩 가속 이탈 (Unloading / Extension)',
    col: '#6ef5c8',
    steps: [
      { text: '적기가 선회를 풀고 0~1G 무부하 직선·완강하 가속(Unloading)으로 실속 속도를 신속히 회복하며 교전 이탈을 시도합니다!', focus: 'SIG_ACE', dur: 4.6 },
      { text: '대응법: 적이 직선 가속 중일 때는 측면 선회 기동이 없으므로 기수를 즉각 정렬해 후방 IR 미사일이나 장거리 샷으로 이탈 전에 차단하십시오.', focus: 'HUD_SPD_TAPE', dur: 4.9 },
    ],
  },
  bfm_immelmann: {
    key: 'bfm_immelmann',
    title: 'COMMON BFM · ENERGY // 임멜만 턴 (Immelmann Turn)',
    col: '#6ef5c8',
    steps: [
      { text: '적기가 고속 에너지를 고도로 바꾸며 수직 반루프 상승 후 정상에서 180° 반롤하는 임멜만 턴으로 고도 우위와 방향 반전을 동시에 노립니다!', focus: 'SIG_ACE', dur: 4.7 },
      { text: '대응법: 정점 부근은 속도가 가장 느리고 기동성이 떨어지는 취약 구간입니다. 무리한 수직 추격 대신 내측 각도를 절단해 정점 회복 순간을 사격하십시오.', focus: 'HUD_ALT_TAPE', dur: 5.0 },
    ],
  },
  bfm_split_s: {
    key: 'bfm_split_s',
    title: 'COMMON BFM · ENERGY // 스플릿-S (Split-S)',
    col: '#6ef5c8',
    steps: [
      { text: '적기가 배면으로 반롤한 뒤 하방 반루프 급강하(Split-S)로 고도를 속도로 전환하며 180° 방향을 반전합니다!', focus: 'SIG_ACE', dur: 4.6 },
      { text: '대응법: 급강하를 끝까지 따라 내려가면 고도 우위를 내주게 됩니다. 상공에서 선회 우위를 유지하다가 적이 하단에서 수평 회복할 때 내리꽂으십시오.', focus: 'HUD_ALT_TAPE', dur: 5.0 },
    ],
  },
  bfm_pitchback: {
    key: 'bfm_pitchback',
    title: 'COMMON BFM · ENERGY // 피치백 / 샹델 (Pitchback / Chandelle)',
    col: '#6ef5c8',
    steps: [
      { text: '적기가 45°~70° 경사 상승 선회(피치백/샹델)로 속도를 고도로 치환하며 180° 방향 전환과 에너지 재축적을 수행합니다!', focus: 'SIG_ACE', dur: 4.6 },
      { text: '대응법: 적의 상승 호 바깥으로 따라가지 말고, 코너 속도를 유지한 채 안쪽 수평면으로 파고들어 하강 전환 시점에 사격각을 확보하십시오.', focus: 'SIG_ACE', dur: 4.9 },
    ],
  },
  bfm_high_yoyo: {
    key: 'bfm_high_yoyo',
    title: 'COMMON BFM · OFFENSE // 하이 요요 (High Yo-Yo)',
    col: '#ffbe55',
    steps: [
      { text: '추격 중인 적기가 오버슈트를 피하려 선회 외측 상방으로 상승(High Yo-Yo)해 속도를 고도로 저장한 뒤 당신의 6시로 재하강하려 합니다!', focus: 'SIG_ACE', dur: 4.7 },
      { text: '대응법: 적이 위로 빠져 사격각이 일시적으로 비는 순간 즉시 선회 방향을 반전(리버스)하거나 급강하로 선회 평면을 분리해 추적을 흐트러뜨리십시오.', focus: 'HUD_ALT_TAPE', dur: 5.0 },
    ],
  },
  bfm_low_yoyo: {
    key: 'bfm_low_yoyo',
    title: 'COMMON BFM · OFFENSE // 로우 요요 (Low Yo-Yo)',
    col: '#ffbe55',
    steps: [
      { text: '적기가 선회 내측 하방으로 급강하 컷인(Low Yo-Yo)하여 중력 가속으로 거리를 단축하고 당신의 6시 사격권으로 빠르게 접근합니다!', focus: 'SIG_ACE', dur: 4.7 },
      { text: '대응법: 적의 접근 속도가 빨라졌으므로 브레이크 턴으로 급선회하거나 상방 수직 기동으로 고도 차를 벌려 적의 오버슈트를 유도하십시오.', focus: 'HUD_SPD_TAPE', dur: 5.0 },
    ],
  },
  bfm_lag_roll: {
    key: 'bfm_lag_roll',
    title: 'COMMON BFM · OFFENSE // 래그 디스플레이스먼트 롤 (Lag Roll)',
    col: '#ffbe55',
    steps: [
      { text: '고속 추격 중인 적기가 선회 외측 상방으로 배럴 호(Lag Roll)를 그려 전진 거리를 소모하면서 당신의 6시 통제권을 유지하려 합니다!', focus: 'SIG_ACE', dur: 4.7 },
      { text: '대응법: 적이 선회면 바깥으로 떠 있는 정점 구간이 탈출 기회입니다. 그 순간 반대 방향 브레이크 턴으로 각도를 깨고 시야 밖으로 빠져나가십시오.', focus: 'SIG_ACE', dur: 5.0 },
    ],
  },
  bfm_sliceback: {
    key: 'bfm_sliceback',
    title: 'COMMON BFM · OFFENSE // 슬라이스백 (Sliceback)',
    col: '#ffbe55',
    steps: [
      { text: '상공의 적기가 120°~150° 과뱅크 경사 하강 선회(Sliceback)로 중력을 실어 급선회율 180° 반전을 걸며 내려옵니다!', focus: 'SIG_ACE', dur: 4.6 },
      { text: '대응법: 하강 가속을 탄 적기와 정면 교차를 피하고, 적의 하강 선회면에 수직인 방향으로 급선회(브레이크)해 사격 해법을 무너뜨리십시오.', focus: 'HUD_ALT_TAPE', dur: 4.9 },
    ],
  },
  bfm_break_turn: {
    key: 'bfm_break_turn',
    title: 'COMMON BFM · DEFENSE // 브레이크 턴 (Break Turn)',
    col: '#55d8ff',
    steps: [
      { text: '적기가 당신 쪽으로 최대 허용 G 급선회(Break Turn)를 걸어 시선각속도(LOS Rate)를 극대화하며 사격선을 벗어나려 합니다!', focus: 'SIG_ACE', dur: 4.6 },
      { text: '대응법: 무작정 따라 급선회하면 에너지가 함께 고갈되거나 오버슈트합니다. 하이 요요로 상공으로 빠져 고도 우위를 확보한 뒤 느려진 적을 덮치십시오.', focus: 'HUD_SPD_TAPE', dur: 5.0 },
    ],
  },
  bfm_barrel_roll_def: {
    key: 'bfm_barrel_roll_def',
    title: 'COMMON BFM · DEFENSE // 방어형 고G 배럴 롤 (High-G Barrel Roll)',
    col: '#55d8ff',
    steps: [
      { text: '적기가 급감속과 360° 고G 나선 배럴 롤을 결합해 전진 속도를 급격히 떨어뜨리며 당신을 앞쪽으로 흘려보내는(오버슈트) 함정을 겁니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '대응법: 그대로 돌진하면 즉시 6시를 내주게 됩니다. 스로틀을 줄이거나 하이 요요·래그 롤로 위쪽으로 비켜나 추월을 방지하십시오.', focus: 'HUD_SPD_TAPE', dur: 5.0 },
    ],
  },
  bfm_scissors: {
    key: 'bfm_scissors',
    title: 'COMMON BFM · DEFENSE // 플랫 / 롤링 시저스 (Flat & Rolling Scissors)',
    col: '#55d8ff',
    steps: [
      { text: '적기가 근거리에서 좌·우 연속 고G 선회 반전(시저스)을 걸어 속도를 줄이며 당신을 전방으로 밀어내는 오버슈트 역전을 시도합니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '대응법: 기체 저속 기동력이 불리하다면 시저스에 말려들지 말고 애프터버너 언로딩 이탈 또는 수직 상승(하이 요요)으로 싸움을 리셋하십시오.', focus: 'HUD_SPD_TAPE', dur: 5.0 },
    ],
  },
  bfm_defensive_spiral: {
    key: 'bfm_defensive_spiral',
    title: 'COMMON BFM · DEFENSE // 방어 나선 강하 (Defensive Spiral)',
    col: '#55d8ff',
    steps: [
      { text: '적기가 급강하와 고G 연속 나선 회전(Defensive Spiral)을 결합해 고도를 버리면서 고속 추격기의 통제 불능 오버슈트를 유도합니다!', focus: 'SIG_ACE', dur: 4.8 },
      { text: '대응법: 나선 중심을 향해 급강하로 따라 들어가면 속도가 지나치게 붙어 추월당합니다. 상공에서 천천히 선회 반경을 유지하며 회복 시점을 노리십시오.', focus: 'HUD_ALT_TAPE', dur: 5.0 },
    ],
  },
};

const TUTORIALS_SEEN = {};
let TUTORIAL_FIRSTPLAY_SESSION = false;

function loadTutorialsSeen() {
  try {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    if (search.includes('firstplay')) {
      // ?firstplay 태그가 붙어 있으면 해금 단계는 건드리지 않고 이번 세션에서 모든 상황별 튜토리얼을 다시 표시
      TUTORIAL_FIRSTPLAY_SESSION = true;
      for (const k in TUTORIAL_DEFS) TUTORIALS_SEEN[k] = false;
      return;
    }
    const saved = JSON.parse(localStorage.getItem('fs_tutorials_seen') || '{}');
    for (const k in TUTORIAL_DEFS) {
      TUTORIALS_SEEN[k] = !!saved[k];
    }
  } catch (e) {}
}

function saveTutorialsSeen() {
  if (TUTORIAL_FIRSTPLAY_SESSION) return;
  try {
    localStorage.setItem('fs_tutorials_seen', JSON.stringify(TUTORIALS_SEEN));
  } catch (e) {}
}

function hasSeenTutorial(key) {
  return !!TUTORIALS_SEEN[key];
}

function markTutorialSeen(key) {
  if (!key) return;
  TUTORIALS_SEEN[key] = true;
  saveTutorialsSeen();
}


// =====================================================================
// 기체별 스로틀 응답 속도(thrUp/thrDn: 초당 스로틀 변화량, 기존 기본값 0.50) 및
// 에어브레이크 전개/수납 속도(sbIn/sbOut: 초당 전개·수납 변화량, 기존 기본값 1.00 / 2.00) 프로필
// - 공격기(A-10C, Su-24M, Su-34): 급강하 폭격·기총 소사 시 즉각적인 감속이 필수이므로 에어브레이크 전개가 매우 빠르고(1.8~2.4/s), 추력 변환(스풀업)은 묵직하고 완만함(0.28~0.38/s)
// - 전략폭격기/중요격기(Tu-22M3, MiG-31): 대형 터보팬/터보제트 엔진 관성으로 스로틀과 에어브레이크 모두 묵직함
// - 함재기(F/A-18E, EA-18G, Rafale, F-35C): 착함 복행(Wave-off)과 어프로치 속도 제어를 위해 스로틀과 에어브레이크 모두 민첩함
// - 제공기/실험기(F-16, F-22A, Su-57, X-40, PW-Mk.I): FADEC/코디움 직결 제어로 칼같은 추력 변환 보유
// =====================================================================
const THROTTLE_AIRBRAKE_PROFILE = {
  // 공격기 / 전술타격기: 느린 추력 변환 + 초고속 에어브레이크 전개
  a10:      { thrUp: 0.28, thrDn: 0.35, sbIn: 2.40, sbOut: 3.00, desc: '고바이패스 터보팬 완만한 추력 변환 / 익단 디셀러론 초고속 에어브레이크' },
  ac130:    { thrUp: 0.22, thrDn: 0.28, sbIn: 0.85, sbOut: 1.40, desc: '4발 터보프롭 대형 건십 완만한 추력·감속 응답' },
  su24:     { thrUp: 0.34, thrDn: 0.40, sbIn: 1.90, sbOut: 2.50, desc: '전술타격기 묵직한 추력 변환 / 고속 에어브레이크 전개' },
  su34:     { thrUp: 0.38, thrDn: 0.44, sbIn: 1.80, sbOut: 2.40, desc: '중장갑 전폭기 완만한 추력 변환 / 대형 등판 에어브레이크 고속 전개' },
  // 중폭격기 / 초고속 요격기: 큰 엔진 관성과 고속 기골 보호로 완만한 반응
  tu22:     { thrUp: 0.22, thrDn: 0.26, sbIn: 0.65, sbOut: 1.10, desc: '대형 전략폭격기 대형 엔진 관성으로 느린 추력·에어브레이크 응답' },
  mig31:    { thrUp: 0.32, thrDn: 0.38, sbIn: 0.75, sbOut: 1.40, desc: '대구경 고속 요격기 묵직한 스풀업 / 초음속 보호형 완만 에어브레이크' },
  mig31k:   { thrUp: 0.30, thrDn: 0.36, sbIn: 0.72, sbOut: 1.35, desc: '극초음속 타격 플랫폼 묵직한 스풀업 / 완만 에어브레이크' },
  // 함재 다목적기: 착함 어프로치 및 웨이브오프 대응용 빠른 추력·에어브레이크
  f18:      { thrUp: 0.62, thrDn: 0.68, sbIn: 1.50, sbOut: 2.40, desc: '함재 전투기 착함 복행용 빠른 추력 응답 및 고속 에어브레이크' },
  ea18g:    { thrUp: 0.58, thrDn: 0.65, sbIn: 1.45, sbOut: 2.35, desc: '함재 전자전기 빠른 추력 응답 및 고속 에어브레이크' },
  rafale:   { thrUp: 0.68, thrDn: 0.72, sbIn: 1.50, sbOut: 2.50, desc: '경량 쌍발 M88 민첩한 스풀업 및 디지털 공력 브레이크' },
  rafale_f5:{ thrUp: 0.72, thrDn: 0.75, sbIn: 1.58, sbOut: 2.55, desc: '개량형 M88-4E FADEC 초민첩 추력 응답 및 통합 공력 브레이크' },
  f35c:     { thrUp: 0.56, thrDn: 0.62, sbIn: 1.45, sbOut: 2.30, desc: '함재 스텔스기 FADEC 정밀 추력 제어 및 통합 조종면 브레이크' },
  f35b:     { thrUp: 0.68, thrDn: 0.72, sbIn: 1.65, sbOut: 2.50, desc: 'STOVL 스텔스기(200kt 이하 리프트 팬 수직이착륙 특화)' },
  f35c_nuke:{ thrUp: 0.56, thrDn: 0.62, sbIn: 1.45, sbOut: 2.30, desc: '함재 스텔스기(FADEC 정밀 추력 제어 및 통합 조종면 브레이크)' },
  // 경량·중형 제공/다목적기
  f16:      { thrUp: 0.65, thrDn: 0.65, sbIn: 1.15, sbOut: 2.00, desc: '경량 단발 제공기(기민한 추력 변환 / 표준 스플릿 에어브레이크)' },
  f16v:     { thrUp: 0.66, thrDn: 0.66, sbIn: 1.15, sbOut: 2.00, desc: '경량 단발 제공기(기민한 추력 변환 / 표준 스플릿 에어브레이크)' },
  f15:      { thrUp: 0.52, thrDn: 0.55, sbIn: 1.25, sbOut: 2.00, desc: '대출력 쌍발 제공기(균형 잡힌 추력 응답 및 대형 도살 에어브레이크)' },
  f15ex:    { thrUp: 0.54, thrDn: 0.58, sbIn: 1.25, sbOut: 2.00, desc: '디지털 FADEC 쌍발(균형 잡힌 추력 응답 및 대형 도살 에어브레이크)' },
  // 4.5 / 5세대 초고기동 제공기
  su27:     { thrUp: 0.60, thrDn: 0.64, sbIn: 1.35, sbOut: 2.20, desc: '플랭커 제공기(AL-31F 빠른 추력 응답 및 등판 대형 에어브레이크)' },
  su33:     { thrUp: 0.64, thrDn: 0.68, sbIn: 1.50, sbOut: 2.40, desc: '함상 플랭커-D(착함 복행용 AL-31F3 추력 응답 및 대형 에어브레이크)' },
  su35:     { thrUp: 0.64, thrDn: 0.68, sbIn: 1.35, sbOut: 2.20, desc: '초고기동 제공기(빠른 추력 응답 및 고효율 에어브레이크)' },
  f22:      { thrUp: 0.75, thrDn: 0.78, sbIn: 1.45, sbOut: 2.40, desc: '5세대 제공기(F119 FADEC 초고속 추력 변환 및 조종면 통합 브레이크)' },
  su57:     { thrUp: 0.72, thrDn: 0.75, sbIn: 1.40, sbOut: 2.30, desc: '5세대 스텔스기(초고속 추력 변환 및 조종면 통합 브레이크)' },
  // 차세대 초상식 실험기
  cfa44:    { thrUp: 0.78, thrDn: 0.82, sbIn: 1.65, sbOut: 2.60, desc: '함재 초고기동 실험기(초고속 추력 응답 및 급감속 에어브레이크)' },
  x40:      { thrUp: 0.90, thrDn: 0.95, sbIn: 1.85, sbOut: 3.00, desc: 'ENSI 신경 직결 실험기(즉각적인 추력 변환 및 초고속 에어브레이크)' },
  pwmk1:    { thrUp: 0.95, thrDn: 0.95, sbIn: 2.00, sbOut: 3.20, desc: '코디움 반응로 직결(지연 없는 추력 변환 및 초고속 에어브레이크)' },
};

function getThrottleAirbrakeSpec(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return (k && THROTTLE_AIRBRAKE_PROFILE[k]) || { thrUp: 0.50, thrDn: 0.50, sbIn: 1.00, sbOut: 2.00, desc: '표준 추력 및 에어브레이크' };
}


// =====================================================================
// 기체 분류별 공력·전술 특성 통합 프로필
// 1) 플랩 시스템 (FLAP_SPEC):
//    - 모든 기체 공통: 접음(UP), 이륙(TAKEOFF: 비교적 고양력·적은 항력, 전투 시 활용 가능), 착륙(LANDING: 최고 양력·큰 속도 저하)
//    - 전투기 추가 세팅: 전투 플랩(COMBAT: 최소 항력·선회 양력 및 실속 한계 보강) + AUTO(고도, 속도, 기어 상태, 적기 위치 기반 자동 최적 제어)
// 2) 함재기 전용 저속 안정성 (LOW_SPEED_STABILITY_AC):
//    - 함재기(F/A-18E, EA-18G, Rafale F4, F-35C, CFA-44)는 착함 어프로치 및 저속 고받음각 비행 시 조종면 효율 하한이 높고 미끄럼각 복원력 및 실속 후 양력 유지력이 우수함
// 3) 기체 특성별 에너지 파이팅 (ENERGY_FIGHT_PROFILE):
//    - 지속선회(Rate)형, 수직기동(Boom & Zoom)형, 고받음각(High-Alpha)형, 저공중장갑(Bruiser)형별 선회 유도항력 보존율·급강하 가속·줌클라임 에너지 보존 차별화
// 4) 제한적 고고도 선회력 유지 (HIGH_ALT_TURN_RETENTION):
//    - 고고도 밀도 저하로 인한 양력/선회율 손실의 일부만 제한적으로 보전(상한 캡 적용)
// 5) 초음속 비행 중 무장 발사 운동에너지 보너스 (SUPERSONIC_LAUNCH_KE):
//    - 초음속(M > 1.0) 발사 시 미사일 초기 속도·관성 유지·유효 사거리 증가 (요격기 MiG-31BM/K는 2.4배 적용)
// 6) 공격기(A-10C, Su-24M, Su-34) 전용 특성:
//    - 파편(SAM/레일건 스침 등) 및 총탄(AAG/CIWS/기총) 피해 30% 경감 (armorBulletFragMul: 0.70)
//    - 초저공 지면효과 (Ground Effect: 날개폭 이하 고도에서 유도항력 최대 38% 감소 및 양력 14% 증가)
//    - 실측 데이터 기반 기총 반동·기수 진동 및 무장 비대칭 투하 롤 모멘트 물리 + 공격기 PAC(정밀 자세 제어)/자동 트림 82% 보완
// 7) 실험기(X-40, CFA-44, PW-Mk.I) 조종면 반응지연 없음 (ZERO_CONTROL_LAG_AC)
// =====================================================================

// =====================================================================
// 전 49기 6대 역할 분류 레지스트리 (제공 · 다목적 · 전폭 · 공격 · 폭격 · 요격/특수)
// =====================================================================
const AIRCRAFT_ROLE_CLASSES = {
  FIGHTER:   { id: 'FIGHTER',   label: '제공전투기', short: '제공',   col: '#55d8ff', desc: '공중 우세·근접전·고고도 에너지전 특화' },
  MULTIROLE: { id: 'MULTIROLE', label: '다목적기',   short: '다목적', col: '#7dff8a', desc: '제공·정밀타격 전천후 스윙롤 운용' },
  STRIKE:    { id: 'STRIKE',    label: '전폭기',     short: '전폭',   col: '#ffd24a', desc: '장거리 고하중 정밀타격·종심 침투' },
  ATTACK:    { id: 'ATTACK',    label: '공격기',     short: '공격',   col: '#ff9a3c', desc: '근접항공지원(CAS)·장갑 방호·저고도 지면효과' },
  BOMBER:    { id: 'BOMBER',    label: '폭격기',     short: '폭격',   col: '#ff6a6a', desc: '전략 대량 폭장·CCRP 자동 투하·초음속 타격' },
  SPECIAL:   { id: 'SPECIAL',   label: '요격·특수기', short: '특수',   col: '#c48bff', desc: '고속 요격·전자전·차세대 실험기 특수 플랫폼' },
};

const AIRCRAFT_CLASS = {
  // 제공전투기 (12)
  f22:       { cat: 'FIGHTER',   sub: '스텔스 제공' },
  su27:      { cat: 'FIGHTER',   sub: '대형 제공' },
  su33:      { cat: 'FIGHTER',   sub: '함상 제공' },
  su47:      { cat: 'FIGHTER',   sub: '전진익 제공기' },
  su35:      { cat: 'FIGHTER',   sub: '슈퍼기동 제공' },
  su57:      { cat: 'FIGHTER',   sub: '스텔스 제공' },
  ef2000:    { cat: 'FIGHTER',   sub: '슈퍼크루즈 제공' },
  j20:       { cat: 'FIGHTER',   sub: '스텔스 제공' },
  kf21:      { cat: 'FIGHTER',   sub: '4.5세대 제공' },
  kf5e:      { cat: 'FIGHTER',   sub: '경량 제공' },
  mig21:     { cat: 'FIGHTER',   sub: '경량 요격·제공' },
  mirage3:   { cat: 'FIGHTER',   sub: '델타 제공·요격' },
  j7e:       { cat: 'FIGHTER',   sub: '이중델타 경량 제공' },
  // 다목적기 (17)
  f16:       { cat: 'MULTIROLE', sub: '경량 다목적' },
  f16v:      { cat: 'MULTIROLE', sub: 'AESA 다목적' },
  f18:       { cat: 'MULTIROLE', sub: '함상 다목적' },
  f35c:      { cat: 'MULTIROLE', sub: '함상 스텔스 다목적' },
  f35b:      { cat: 'MULTIROLE', sub: 'STOVL 스텔스 다목적' },
  f35c_nuke: { cat: 'MULTIROLE', sub: '핵침투 특수사양' },
  f35a_eur:  { cat: 'MULTIROLE', sub: '스텔스 다목적' },
  rafale:    { cat: 'MULTIROLE', sub: '옴니롤 함상' },
  rafale_f5: { cat: 'MULTIROLE', sub: '옴니롤 함상 F5' },
  m2000:     { cat: 'MULTIROLE', sub: 'FBW 델타 다목적' },
  mig29smt:  { cat: 'MULTIROLE', sub: '전선 다목적' },
  su75:      { cat: 'MULTIROLE', sub: '단발 스텔스 다목적' },
  fa50:      { cat: 'MULTIROLE', sub: '경공격·다목적' },
  kf16u:     { cat: 'MULTIROLE', sub: 'AESA 다목적' },
  kf21_b2:   { cat: 'MULTIROLE', sub: '완전 다목적' },
  kf21_b3:   { cat: 'MULTIROLE', sub: '스텔스 다목적' },
  j10c:      { cat: 'MULTIROLE', sub: '카나드 AESA 다목적' },
  // 전폭기 (7)
  f4e:       { cat: 'STRIKE',    sub: '3세대 전천후 전폭' },
  f15:       { cat: 'FIGHTER',   sub: '대형 제공' },
  f15ex:     { cat: 'STRIKE',    sub: '대형 다목적 전폭' },
  f15k:      { cat: 'STRIKE',    sub: '대형 정밀 전폭' },
  f15k_upg:  { cat: 'STRIKE',    sub: 'AESA·EPAWSS 전폭' },
  su34:      { cat: 'STRIKE',    sub: '장갑 전투폭격' },
  j16:       { cat: 'STRIKE',    sub: '복좌 AESA 전폭' },
  // 공격기 (7)
  a10:       { cat: 'ATTACK',    sub: '중장갑 CAS' },
  ac130:     { cat: 'ATTACK',    sub: '대형 건십' },
  su24:      { cat: 'ATTACK',    sub: '저공 침투 타격' },
  su25sm3:   { cat: 'ATTACK',    sub: '중장갑 CAS' },
  harrier_gr3: { cat: 'ATTACK',  sub: 'VIFF 함재 공격' },
  harrier_na:  { cat: 'ATTACK',  sub: 'VIFF 야간 함재' },
  harrier2p:   { cat: 'ATTACK',  sub: 'VIFF 레이더 함재' },
  // 신규 18기체 역할군 분류
  a7d:            { cat: 'ATTACK',    sub: '공군 전술공격' },
  f15e:           { cat: 'STRIKE',    sub: '전천후 중전폭기' },
  f8e:            { cat: 'FIGHTER',   sub: '함재 건파이터' },
  f14d:           { cat: 'FIGHTER',   sub: '가변익 함재 요격' },
  a4m:            { cat: 'ATTACK',    sub: '경량 델타 함재공격' },
  a6e:            { cat: 'ATTACK',    sub: '전천후 중함재공격' },
  su17m4:         { cat: 'ATTACK',    sub: '가변익 전술공격' },
  yak38m:         { cat: 'ATTACK',    sub: 'STOVL 함재공격' },
  mig29kr:        { cat: 'MULTIROLE', sub: '4.5G 함재 다목적' },
  jaguar:         { cat: 'ATTACK',    sub: '저공 전술공격' },
  tornado_ids:    { cat: 'STRIKE',    sub: '가변익 저공전폭' },
  tornado_gr4:    { cat: 'STRIKE',    sub: '정밀 스탠드오프 전폭' },
  super_etendard: { cat: 'ATTACK',    sub: '대함 함재공격' },
  q5e:            { cat: 'ATTACK',    sub: '초음속 전술공격' },
  jh7a:           { cat: 'STRIKE',    sub: '쌍발 대함전폭' },
  jh7a2:          { cat: 'STRIKE',    sub: '정밀 스탠드오프 전폭' },
  j15:            { cat: 'MULTIROLE', sub: '4G 함재 다목적' },
  j15t:           { cat: 'MULTIROLE', sub: 'EMALS AESA 함재' },
  // 폭격기 (2)
  b1b:       { cat: 'BOMBER',    sub: '초음속 전략폭격' },
  tu22:      { cat: 'BOMBER',    sub: '초음속 전략폭격' },
  // 요격·특수기 (7)
  mig31:     { cat: 'SPECIAL',   sub: '초고속 요격기' },
  mig31k:    { cat: 'SPECIAL',   sub: '극초음속 타격 요격' },
  ea18g:     { cat: 'SPECIAL',   sub: '함상 전자전기' },
  x40:       { cat: 'SPECIAL',   sub: '차세대 실험기' },
  cfa44:     { cat: 'SPECIAL',   sub: '함상 실험기' },
  pwmk1:     { cat: 'SPECIAL',   sub: '코디움 실험기' },
  adfx02:    { cat: 'SPECIAL',   sub: '전술 실험기' },
  // 6세대 현실 전투·함재·타격기 (9)
  f47:       { cat: 'FIGHTER',   sub: '6세대 NGAD 제공' },
  faxx:      { cat: 'MULTIROLE', sub: '6세대 함재 다목적' },
  j50:       { cat: 'FIGHTER',   sub: '6세대 람다익 제공' },
  j36:       { cat: 'ATTACK',    sub: '6세대 3발 대형타격' },
  pakdp:     { cat: 'SPECIAL',   sub: '6세대 초고속 요격기' },
  pakda:     { cat: 'BOMBER',    sub: '6세대 전익 전략타격' },
  gcap:      { cat: 'MULTIROLE', sub: '6세대 대형 다목적' },
  fcas:      { cat: 'MULTIROLE', sub: '6세대 함재 옴니롤' },
  kfxx:      { cat: 'MULTIROLE', sub: '6세대 국산 전폭·다목적' },
  // 일본 항공자위대 (9)
  f4ej_kai:  { cat: 'MULTIROLE', sub: '방공·대함 개량 팬텀' },
  f1_jp:     { cat: 'ATTACK',    sub: '초음속 지원·대함 공격기' },
  f15j:      { cat: 'FIGHTER',   sub: '자위대 주력 제공 전투기' },
  f2a:       { cat: 'MULTIROLE', sub: 'AESA 대함·다목적 지원기' },
  x2_jp:     { cat: 'FIGHTER',   sub: '3D-TVC 스텔스 기술실증기' },
  f15jsi:    { cat: 'STRIKE',    sub: '슈퍼 인터셉터 대형 전폭기' },
  f35a_jp:   { cat: 'MULTIROLE', sub: '5세대 자위대 스텔스 다목적' },
  f35b_jp:   { cat: 'MULTIROLE', sub: '이즈모 함재 STOVL 스텔스' },
  f3_jp:     { cat: 'FIGHTER',   sub: '6세대 차세대 대양 제공기' },
  // 중국 전자전·폭격기 (3)
  j16d:      { cat: 'SPECIAL',   sub: '전술 전자전·SEAD기' },
  h6k:       { cat: 'BOMBER',    sub: '장거리 순항·대함 폭격기' },
  h20:       { cat: 'BOMBER',    sub: '5세대 전익 스텔스 폭격기' },
  // 유럽 전자전·스웨덴 사브 (5)
  tornado_ecr:{ cat: 'SPECIAL',  sub: '가변익 전자전·SEAD기' },
  j35j:      { cat: 'FIGHTER',   sub: '이중델타 코브라 요격기' },
  ja37:      { cat: 'MULTIROLE', sub: '카나드·역추력 전천후기' },
  gripen_c:  { cat: 'MULTIROLE', sub: '경량 카나드 다목적 전투기' },
  gripen_e:  { cat: 'MULTIROLE', sub: '광각 AESA·Arexis 다목적' },
};

function getAircraftRoleClass(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  const entry = (k && AIRCRAFT_CLASS[k]) || { cat: 'MULTIROLE', sub: '전술기' };
  const meta = AIRCRAFT_ROLE_CLASSES[entry.cat] || AIRCRAFT_ROLE_CLASSES.MULTIROLE;
  return { id: meta.id, label: meta.label, short: meta.short, col: meta.col, desc: meta.desc, sub: entry.sub };
}

const FLAP_SPEC = {
  rate: 1.8, // 플랩 전개·수납 액추에이터 속도 (초당 180% 전환)
  modes: {
    UP:      { key: 'UP',      label: 'UP (접음)',       short: 'UP',  dCl0: 0.00, dClMax: 0.00, dStallDeg: 0.0, dCd: 0.0000, turnRateBonus: 1.00 },
    COMBAT:  { key: 'COMBAT',  label: 'COMBAT (전투)',   short: 'CMB', dCl0: 0.16, dClMax: 0.22, dStallDeg: 3.0, dCd: 0.0055, turnRateBonus: 1.08 },
    TAKEOFF: { key: 'TAKEOFF', label: 'TAKEOFF (이륙)',  short: 'T/O', dCl0: 0.24, dClMax: 0.28, dStallDeg: 2.5, dCd: 0.0125, turnRateBonus: 1.05 },
    LANDING: { key: 'LANDING', label: 'LANDING (착륙)',  short: 'LND', dCl0: 0.48, dClMax: 0.50, dStallDeg: 4.5, dCd: 0.0480, turnRateBonus: 0.96 },
  },
  // 1단계 AUTO + COMBAT 보유 (4~6세대 FBW·자동 가변 캠버 전투기·전폭기·전자전기·실험기)
  fighterKeys: [
    'f16', 'f16v', 'f15', 'f15ex', 'f18', 'ea18g',
    'su27', 'su33', 'rafale', 'rafale_f5', 'f35c', 'f35b', 'f35c_nuke', 'f35a_eur',
    'su35', 'f22', 'su57', 'ef2000', 'j20', 'mig29smt',
    'kf21', 'kf21_b2', 'kf21_b3', 'fa50', 'kf16u', 'f15k', 'f15k_upg',
    'm2000', 'su47', 'su75', 'j10c', 'j16',
    'f47', 'faxx', 'j50', 'j36', 'pakdp', 'gcap', 'fcas', 'kfxx',
    'f15j', 'f2a', 'x2_jp', 'f15jsi', 'f35a_jp', 'f35b_jp', 'f3_jp',
    'j16d', 'ja37', 'gripen_c', 'gripen_e',
    'x40', 'cfa44', 'pwmk1', 'adfx02',
  ],
  // 2단계 수동 COMBAT 전용 (실기 Agile Eagle 기동 슬랫 F-4E / 수동 기동 플랩 KF-5E — AUTO 없음)
  // Mirage IIIE(무미익 순수 델타)·MiG-21bis(SPS 착륙플랩)·J-7E 및 공격기·폭격기·순수요격기는 3단계 일반 플랩
  manualCombatKeys: ['f4e', 'f4ej_kai', 'kf5e'],
};

function hasAutoFlaps(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return FLAP_SPEC.fighterKeys.includes(k);
}

function hasCombatFlaps(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return FLAP_SPEC.fighterKeys.includes(k) || FLAP_SPEC.manualCombatKeys.includes(k);
}

function getFlapModeOrder(acOrKey) {
  if (hasAutoFlaps(acOrKey)) return ['AUTO', 'UP', 'COMBAT', 'TAKEOFF', 'LANDING'];
  if (hasCombatFlaps(acOrKey)) return ['UP', 'COMBAT', 'TAKEOFF', 'LANDING'];
  return ['UP', 'TAKEOFF', 'LANDING'];
}

function getFlapTierLabel(acOrKey) {
  if (hasAutoFlaps(acOrKey)) return 'AUTO · 전투 플랩';
  if (hasCombatFlaps(acOrKey)) return '수동 전투 플랩';
  return '일반 이착륙 플랩';
}

// 2) 함재기 전용 저속 안정성 (isCarrierCapableAc 연동: f18, ea18g, rafale, f35c, f35c_nuke, cfa44)
const LOW_SPEED_STABILITY_SPEC = {
  minControlEff: 0.56,   // 일반 기체(0.15) 대비 훨씬 높은 저속 조종면 효율 하한
  fullEffSpd: 82,        // 일반 기체(120m/s)보다 낮은 82m/s(160kt)에서도 100% 조종 응답 확보
  stallDropRelief: 0.65, // 실속 임계각 초과 시 양력 붕괴 기울기 35% 완화
  betaStabMul: 1.65,     // 저속 미끄럼각(Sideslip) 자동 복원 안정성 배율
  buffetDampMul: 0.38,   // 저속 고받음각 기수 버펫(진동) 62% 억제
};

// 3) 기체 특성별 에너지 파이팅 및 4) 제한적 고고도 선회력 유지 프로필
// - turnDragMul: 선회 시 유도항력(k * cl^2) 배율 (낮을수록 지속 선회 시 속도/에너지 손실이 적음 — Rate 파이터 강점)
// - diveAccMul: 급강하 시 위치에너지 -> 운동에너지 가속 변환 효율 (높을수록 붐앤줌 강하 가속이 빠름)
// - zoomClimbGravityMul: 고속 급상승(Zoom Climb) 시 중력 감속 저항 계수 (낮을수록 수직 상승 시 에너지를 오래 보존함)
// - highAlphaLiftBonus: 고받음각(|AoA| > 14°) 영역에서의 와류 양력 보너스 (One-Circle 반경 파이터 강점)
// - highAltRetention: 고고도(4,000m~14,000m) 대기밀도 감소에 따른 양력/선회율 손실 보전율 (제한적 보전: 최대 capBonus 상한까지만 보전)
const ENERGY_FIGHT_PROFILE = {
  // 지속선회(Rate) 특화 제공/다목적기
  f16:      { style: 'RATE',       turnDragMul: 0.84, diveAccMul: 1.05, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.04, highAltRetention: 0.22, highAltCap: 1.18 },
  f16v:     { style: 'RATE',       turnDragMul: 0.83, diveAccMul: 1.05, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.05, highAltRetention: 0.24, highAltCap: 1.19 },
  rafale:   { style: 'RATE_ALPHA', turnDragMul: 0.85, diveAccMul: 1.04, zoomClimbGravityMul: 0.93, highAlphaLiftBonus: 1.12, highAltRetention: 0.25, highAltCap: 1.20 },
  // 수직 에너지(Boom & Zoom) 특화 대형 제공기/요격기
  f15:      { style: 'VERTICAL',   turnDragMul: 0.93, diveAccMul: 1.15, zoomClimbGravityMul: 0.86, highAlphaLiftBonus: 1.02, highAltRetention: 0.32, highAltCap: 1.24 },
  f15ex:    { style: 'VERTICAL',   turnDragMul: 0.94, diveAccMul: 1.15, zoomClimbGravityMul: 0.86, highAlphaLiftBonus: 1.02, highAltRetention: 0.32, highAltCap: 1.24 },
  f22:      { style: 'VERTICAL_ALPHA', turnDragMul: 0.86, diveAccMul: 1.16, zoomClimbGravityMul: 0.84, highAlphaLiftBonus: 1.12, highAltRetention: 0.36, highAltCap: 1.26 },
  mig31:    { style: 'INTERCEPT',  turnDragMul: 1.06, diveAccMul: 1.22, zoomClimbGravityMul: 0.82, highAlphaLiftBonus: 0.96, highAltRetention: 0.28, highAltCap: 1.22 },
  mig31k:   { style: 'INTERCEPT',  turnDragMul: 1.08, diveAccMul: 1.22, zoomClimbGravityMul: 0.82, highAlphaLiftBonus: 0.95, highAltRetention: 0.28, highAltCap: 1.22 },
  tu22:     { style: 'BOMBER',     turnDragMul: 1.12, diveAccMul: 1.14, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 0.95, highAltRetention: 0.15, highAltCap: 1.12 },
  // 고받음각 최소반경(One-Circle / High-Alpha) 특화기
  f18:      { style: 'HIGH_ALPHA', turnDragMul: 0.92, diveAccMul: 1.02, zoomClimbGravityMul: 0.95, highAlphaLiftBonus: 1.16, highAltRetention: 0.18, highAltCap: 1.15 },
  ea18g:    { style: 'HIGH_ALPHA', turnDragMul: 0.94, diveAccMul: 1.02, zoomClimbGravityMul: 0.96, highAlphaLiftBonus: 1.14, highAltRetention: 0.18, highAltCap: 1.15 },
  f35c:     { style: 'HIGH_ALPHA', turnDragMul: 0.90, diveAccMul: 1.06, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.13, highAltRetention: 0.24, highAltCap: 1.19 },
  f35b:     { style: 'HIGH_ALPHA', turnDragMul: 0.89, diveAccMul: 1.05, zoomClimbGravityMul: 0.93, highAlphaLiftBonus: 1.16, highAltRetention: 0.22, highAltCap: 1.18 },
  f35c_nuke:{ style: 'HIGH_ALPHA', turnDragMul: 0.90, diveAccMul: 1.06, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.13, highAltRetention: 0.24, highAltCap: 1.19 },
  su27:     { style: 'HIGH_ALPHA', turnDragMul: 0.89, diveAccMul: 1.09, zoomClimbGravityMul: 0.89, highAlphaLiftBonus: 1.14, highAltRetention: 0.28, highAltCap: 1.22 },
  su33:     { style: 'HIGH_ALPHA', turnDragMul: 0.90, diveAccMul: 1.06, zoomClimbGravityMul: 0.91, highAlphaLiftBonus: 1.16, highAltRetention: 0.25, highAltCap: 1.20 },
  su35:     { style: 'HIGH_ALPHA', turnDragMul: 0.88, diveAccMul: 1.10, zoomClimbGravityMul: 0.88, highAlphaLiftBonus: 1.16, highAltRetention: 0.30, highAltCap: 1.23 },
  su57:     { style: 'HIGH_ALPHA', turnDragMul: 0.86, diveAccMul: 1.14, zoomClimbGravityMul: 0.85, highAlphaLiftBonus: 1.15, highAltRetention: 0.34, highAltCap: 1.25 },
  // 공격기 / 전술타격기 (저고도 에너지 유지 특화, 고고도 보전은 낮음)
  a10:      { style: 'LOW_BRUISER',turnDragMul: 0.91, diveAccMul: 0.98, zoomClimbGravityMul: 0.98, highAlphaLiftBonus: 1.08, highAltRetention: 0.06, highAltCap: 1.05 },
  su24:     { style: 'STRIKE',     turnDragMul: 0.96, diveAccMul: 1.08, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.00, highAltRetention: 0.10, highAltCap: 1.08 },
  su34:     { style: 'STRIKE_RATE',turnDragMul: 0.90, diveAccMul: 1.08, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.06, highAltRetention: 0.16, highAltCap: 1.13 },
  // 차세대 실험기
  cfa44:    { style: 'EXP_ALPHA',  turnDragMul: 0.85, diveAccMul: 1.15, zoomClimbGravityMul: 0.85, highAlphaLiftBonus: 1.16, highAltRetention: 0.32, highAltCap: 1.24 },
  x40:      { style: 'EXP_TOTAL',  turnDragMul: 0.80, diveAccMul: 1.18, zoomClimbGravityMul: 0.82, highAlphaLiftBonus: 1.18, highAltRetention: 0.38, highAltCap: 1.28 },
  pwmk1:    { style: 'EXP_TOTAL',  turnDragMul: 0.82, diveAccMul: 1.20, zoomClimbGravityMul: 0.80, highAlphaLiftBonus: 1.18, highAltRetention: 0.38, highAltCap: 1.28 },
  adfx02:   { style: 'EXP_ALPHA',  turnDragMul: 0.84, diveAccMul: 1.16, zoomClimbGravityMul: 0.84, highAlphaLiftBonus: 1.17, highAltRetention: 0.34, highAltCap: 1.26 },
  // 25기 추가 기체 전수 에너지 파이팅 고증 프로필
  rafale_f5:{ style: 'RATE_ALPHA', turnDragMul: 0.84, diveAccMul: 1.05, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.13, highAltRetention: 0.26, highAltCap: 1.21 },
  ef2000:   { style: 'VERTICAL_RATE', turnDragMul: 0.84, diveAccMul: 1.14, zoomClimbGravityMul: 0.85, highAlphaLiftBonus: 1.09, highAltRetention: 0.34, highAltCap: 1.25 },
  j20:      { style: 'VERTICAL_ALPHA', turnDragMul: 0.88, diveAccMul: 1.15, zoomClimbGravityMul: 0.85, highAlphaLiftBonus: 1.13, highAltRetention: 0.34, highAltCap: 1.25 },
  mig29smt: { style: 'HIGH_ALPHA', turnDragMul: 0.90, diveAccMul: 1.06, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.13, highAltRetention: 0.24, highAltCap: 1.19 },
  su25sm3:  { style: 'LOW_BRUISER',turnDragMul: 0.92, diveAccMul: 1.00, zoomClimbGravityMul: 0.97, highAlphaLiftBonus: 1.06, highAltRetention: 0.06, highAltCap: 1.05 },
  b1b:      { style: 'BOMBER',     turnDragMul: 1.10, diveAccMul: 1.13, zoomClimbGravityMul: 0.93, highAlphaLiftBonus: 0.95, highAltRetention: 0.16, highAltCap: 1.12 },
  ac130:    { style: 'LOW_BRUISER',turnDragMul: 1.15, diveAccMul: 0.94, zoomClimbGravityMul: 1.02, highAlphaLiftBonus: 0.98, highAltRetention: 0.04, highAltCap: 1.03 },
  kf21:     { style: 'RATE_ALPHA', turnDragMul: 0.86, diveAccMul: 1.11, zoomClimbGravityMul: 0.89, highAlphaLiftBonus: 1.10, highAltRetention: 0.28, highAltCap: 1.22 },
  kf21_b2:  { style: 'RATE_ALPHA', turnDragMul: 0.86, diveAccMul: 1.11, zoomClimbGravityMul: 0.89, highAlphaLiftBonus: 1.10, highAltRetention: 0.28, highAltCap: 1.22 },
  kf21_b3:  { style: 'VERTICAL_ALPHA', turnDragMul: 0.85, diveAccMul: 1.13, zoomClimbGravityMul: 0.87, highAlphaLiftBonus: 1.12, highAltRetention: 0.31, highAltCap: 1.24 },
  kf5e:     { style: 'RATE',       turnDragMul: 0.88, diveAccMul: 1.03, zoomClimbGravityMul: 0.95, highAlphaLiftBonus: 1.02, highAltRetention: 0.16, highAltCap: 1.13 },
  fa50:     { style: 'RATE',       turnDragMul: 0.87, diveAccMul: 1.04, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.04, highAltRetention: 0.18, highAltCap: 1.15 },
  kf16u:    { style: 'RATE',       turnDragMul: 0.83, diveAccMul: 1.05, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.05, highAltRetention: 0.24, highAltCap: 1.19 },
  f15k:     { style: 'VERTICAL',   turnDragMul: 0.93, diveAccMul: 1.15, zoomClimbGravityMul: 0.86, highAlphaLiftBonus: 1.02, highAltRetention: 0.32, highAltCap: 1.24 },
  f15k_upg: { style: 'VERTICAL',   turnDragMul: 0.92, diveAccMul: 1.15, zoomClimbGravityMul: 0.86, highAlphaLiftBonus: 1.03, highAltRetention: 0.33, highAltCap: 1.24 },
  j10c:     { style: 'RATE_ALPHA', turnDragMul: 0.85, diveAccMul: 1.06, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.12, highAltRetention: 0.25, highAltCap: 1.20 },
  j16:      { style: 'STRIKE_RATE',turnDragMul: 0.90, diveAccMul: 1.10, zoomClimbGravityMul: 0.89, highAlphaLiftBonus: 1.11, highAltRetention: 0.26, highAltCap: 1.21 },
  f4e:      { style: 'VERTICAL',   turnDragMul: 0.98, diveAccMul: 1.14, zoomClimbGravityMul: 0.88, highAlphaLiftBonus: 0.98, highAltRetention: 0.24, highAltCap: 1.18 },
  mig21:    { style: 'INTERCEPT',  turnDragMul: 1.01, diveAccMul: 1.12, zoomClimbGravityMul: 0.89, highAlphaLiftBonus: 1.04, highAltRetention: 0.22, highAltCap: 1.17 },
  su75:     { style: 'HIGH_ALPHA', turnDragMul: 0.87, diveAccMul: 1.12, zoomClimbGravityMul: 0.87, highAlphaLiftBonus: 1.13, highAltRetention: 0.31, highAltCap: 1.23 },
  mirage3:  { style: 'INTERCEPT',  turnDragMul: 1.03, diveAccMul: 1.11, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.06, highAltRetention: 0.22, highAltCap: 1.17 },
  m2000:    { style: 'HIGH_ALPHA', turnDragMul: 0.91, diveAccMul: 1.06, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.14, highAltRetention: 0.24, highAltCap: 1.19 },
  f35a_eur: { style: 'HIGH_ALPHA', turnDragMul: 0.89, diveAccMul: 1.07, zoomClimbGravityMul: 0.91, highAlphaLiftBonus: 1.12, highAltRetention: 0.25, highAltCap: 1.20 },
  j7e:      { style: 'RATE',       turnDragMul: 0.89, diveAccMul: 1.06, zoomClimbGravityMul: 0.93, highAlphaLiftBonus: 1.06, highAltRetention: 0.19, highAltCap: 1.15 },
  su47:     { style: 'HIGH_ALPHA', turnDragMul: 0.88, diveAccMul: 1.07, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.19, highAltRetention: 0.27, highAltCap: 1.21 },
  f47:      { style: 'EXP_TOTAL',  turnDragMul: 0.82, diveAccMul: 1.17, zoomClimbGravityMul: 0.82, highAlphaLiftBonus: 1.16, highAltRetention: 0.37, highAltCap: 1.27 },
  faxx:     { style: 'EXP_ALPHA',  turnDragMul: 0.83, diveAccMul: 1.14, zoomClimbGravityMul: 0.84, highAlphaLiftBonus: 1.18, highAltRetention: 0.34, highAltCap: 1.25 },
  j50:      { style: 'EXP_ALPHA',  turnDragMul: 0.83, diveAccMul: 1.15, zoomClimbGravityMul: 0.84, highAlphaLiftBonus: 1.17, highAltRetention: 0.35, highAltCap: 1.26 },
  j36:      { style: 'STRIKE_RATE',turnDragMul: 0.86, diveAccMul: 1.18, zoomClimbGravityMul: 0.82, highAlphaLiftBonus: 1.13, highAltRetention: 0.38, highAltCap: 1.28 },
  pakdp:    { style: 'INTERCEPT',  turnDragMul: 0.95, diveAccMul: 1.22, zoomClimbGravityMul: 0.78, highAlphaLiftBonus: 1.04, highAltRetention: 0.42, highAltCap: 1.32 },
  pakda:    { style: 'STANDARD',   turnDragMul: 0.98, diveAccMul: 1.02, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.12, highAltRetention: 0.32, highAltCap: 1.22 },
  gcap:     { style: 'EXP_TOTAL',  turnDragMul: 0.83, diveAccMul: 1.16, zoomClimbGravityMul: 0.83, highAlphaLiftBonus: 1.15, highAltRetention: 0.36, highAltCap: 1.27 },
  fcas:     { style: 'EXP_TOTAL',  turnDragMul: 0.83, diveAccMul: 1.15, zoomClimbGravityMul: 0.84, highAlphaLiftBonus: 1.17, highAltRetention: 0.35, highAltCap: 1.26 },
  kfxx:     { style: 'EXP_ALPHA',  turnDragMul: 0.83, diveAccMul: 1.15, zoomClimbGravityMul: 0.84, highAlphaLiftBonus: 1.17, highAltRetention: 0.35, highAltCap: 1.26 },
  // 신규 17기체 에너지 파이팅 프로필
  f4ej_kai:    { style: 'VERTICAL',   turnDragMul: 0.97, diveAccMul: 1.14, zoomClimbGravityMul: 0.88, highAlphaLiftBonus: 0.99, highAltRetention: 0.24, highAltCap: 1.18 },
  f1_jp:       { style: 'STRIKE',     turnDragMul: 0.99, diveAccMul: 1.04, zoomClimbGravityMul: 0.95, highAlphaLiftBonus: 1.02, highAltRetention: 0.16, highAltCap: 1.11 },
  f15j:        { style: 'VERTICAL',   turnDragMul: 0.92, diveAccMul: 1.15, zoomClimbGravityMul: 0.86, highAlphaLiftBonus: 1.03, highAltRetention: 0.32, highAltCap: 1.24 },
  f2a:         { style: 'RATE_ALPHA', turnDragMul: 0.84, diveAccMul: 1.07, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.10, highAltRetention: 0.25, highAltCap: 1.20 },
  x2_jp:       { style: 'HIGH_ALPHA', turnDragMul: 0.86, diveAccMul: 1.08, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.18, highAltRetention: 0.27, highAltCap: 1.21 },
  f15jsi:      { style: 'VERTICAL',   turnDragMul: 0.93, diveAccMul: 1.16, zoomClimbGravityMul: 0.85, highAlphaLiftBonus: 1.03, highAltRetention: 0.33, highAltCap: 1.25 },
  f35a_jp:     { style: 'HIGH_ALPHA', turnDragMul: 0.89, diveAccMul: 1.07, zoomClimbGravityMul: 0.91, highAlphaLiftBonus: 1.12, highAltRetention: 0.25, highAltCap: 1.20 },
  f35b_jp:     { style: 'HIGH_ALPHA', turnDragMul: 0.89, diveAccMul: 1.05, zoomClimbGravityMul: 0.93, highAlphaLiftBonus: 1.16, highAltRetention: 0.22, highAltCap: 1.18 },
  f3_jp:       { style: 'EXP_TOTAL',  turnDragMul: 0.82, diveAccMul: 1.16, zoomClimbGravityMul: 0.83, highAlphaLiftBonus: 1.17, highAltRetention: 0.37, highAltCap: 1.27 },
  j16d:        { style: 'STRIKE_RATE',turnDragMul: 0.92, diveAccMul: 1.08, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.10, highAltRetention: 0.25, highAltCap: 1.20 },
  h6k:         { style: 'BOMBER',     turnDragMul: 1.14, diveAccMul: 0.98, zoomClimbGravityMul: 1.00, highAlphaLiftBonus: 0.96, highAltRetention: 0.16, highAltCap: 1.10 },
  h20:         { style: 'STANDARD',   turnDragMul: 1.00, diveAccMul: 1.01, zoomClimbGravityMul: 0.96, highAlphaLiftBonus: 1.10, highAltRetention: 0.30, highAltCap: 1.20 },
  tornado_ecr: { style: 'VERTICAL',   turnDragMul: 1.01, diveAccMul: 1.10, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.03, highAltRetention: 0.22, highAltCap: 1.17 },
  j35j:        { style: 'HIGH_ALPHA', turnDragMul: 0.96, diveAccMul: 1.10, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.14, highAltRetention: 0.22, highAltCap: 1.17 },
  ja37:        { style: 'RATE_ALPHA', turnDragMul: 0.91, diveAccMul: 1.09, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.13, highAltRetention: 0.24, highAltCap: 1.19 },
  gripen_c:    { style: 'RATE_ALPHA', turnDragMul: 0.85, diveAccMul: 1.06, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.12, highAltRetention: 0.25, highAltCap: 1.20 },
  gripen_e:    { style: 'RATE_ALPHA', turnDragMul: 0.83, diveAccMul: 1.09, zoomClimbGravityMul: 0.89, highAlphaLiftBonus: 1.14, highAltRetention: 0.29, highAltCap: 1.23 },
  harrier_gr3: { style: 'HIGH_ALPHA', turnDragMul: 0.94, diveAccMul: 0.98, zoomClimbGravityMul: 0.96, highAlphaLiftBonus: 1.16, highAltRetention: 0.14, highAltCap: 1.10 },
  harrier_na:  { style: 'HIGH_ALPHA', turnDragMul: 0.91, diveAccMul: 1.00, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.18, highAltRetention: 0.16, highAltCap: 1.12 },
  harrier2p:   { style: 'HIGH_ALPHA', turnDragMul: 0.91, diveAccMul: 1.01, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.18, highAltRetention: 0.17, highAltCap: 1.13 },
  // 신규 18기체 에너지전 프로필
  a7d:            { style: 'STANDARD',   turnDragMul: 1.02, diveAccMul: 0.98, zoomClimbGravityMul: 1.00, highAlphaLiftBonus: 1.04, highAltRetention: 0.12, highAltCap: 1.06 },
  f15e:           { style: 'VERTICAL',   turnDragMul: 0.94, diveAccMul: 1.11, zoomClimbGravityMul: 0.87, highAlphaLiftBonus: 1.06, highAltRetention: 0.28, highAltCap: 1.22 },
  f8e:            { style: 'RATE',       turnDragMul: 0.95, diveAccMul: 1.05, zoomClimbGravityMul: 0.93, highAlphaLiftBonus: 1.07, highAltRetention: 0.21, highAltCap: 1.16 },
  f14d:           { style: 'VERTICAL',   turnDragMul: 0.92, diveAccMul: 1.10, zoomClimbGravityMul: 0.88, highAlphaLiftBonus: 1.12, highAltRetention: 0.27, highAltCap: 1.21 },
  a4m:            { style: 'HIGH_ALPHA', turnDragMul: 0.96, diveAccMul: 1.00, zoomClimbGravityMul: 0.96, highAlphaLiftBonus: 1.12, highAltRetention: 0.14, highAltCap: 1.10 },
  a6e:            { style: 'STANDARD',   turnDragMul: 1.05, diveAccMul: 0.96, zoomClimbGravityMul: 1.02, highAlphaLiftBonus: 1.05, highAltRetention: 0.11, highAltCap: 1.05 },
  su17m4:         { style: 'VERTICAL',   turnDragMul: 1.02, diveAccMul: 1.08, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.01, highAltRetention: 0.20, highAltCap: 1.15 },
  yak38m:         { style: 'STANDARD',   turnDragMul: 1.04, diveAccMul: 0.97, zoomClimbGravityMul: 1.00, highAlphaLiftBonus: 1.05, highAltRetention: 0.12, highAltCap: 1.06 },
  mig29kr:        { style: 'HIGH_ALPHA', turnDragMul: 0.91, diveAccMul: 1.07, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.15, highAltRetention: 0.24, highAltCap: 1.19 },
  jaguar:         { style: 'STANDARD',   turnDragMul: 1.01, diveAccMul: 1.02, zoomClimbGravityMul: 0.97, highAlphaLiftBonus: 1.03, highAltRetention: 0.15, highAltCap: 1.10 },
  tornado_ids:    { style: 'VERTICAL',   turnDragMul: 1.02, diveAccMul: 1.09, zoomClimbGravityMul: 0.91, highAlphaLiftBonus: 1.02, highAltRetention: 0.21, highAltCap: 1.16 },
  tornado_gr4:    { style: 'VERTICAL',   turnDragMul: 1.00, diveAccMul: 1.10, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.04, highAltRetention: 0.22, highAltCap: 1.17 },
  super_etendard: { style: 'STANDARD',   turnDragMul: 0.99, diveAccMul: 1.01, zoomClimbGravityMul: 0.98, highAlphaLiftBonus: 1.06, highAltRetention: 0.15, highAltCap: 1.10 },
  q5e:            { style: 'VERTICAL',   turnDragMul: 1.01, diveAccMul: 1.04, zoomClimbGravityMul: 0.95, highAlphaLiftBonus: 1.02, highAltRetention: 0.17, highAltCap: 1.12 },
  jh7a:           { style: 'VERTICAL',   turnDragMul: 1.01, diveAccMul: 1.07, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.02, highAltRetention: 0.20, highAltCap: 1.15 },
  jh7a2:          { style: 'VERTICAL',   turnDragMul: 0.99, diveAccMul: 1.08, zoomClimbGravityMul: 0.91, highAlphaLiftBonus: 1.04, highAltRetention: 0.22, highAltCap: 1.16 },
  j15:            { style: 'HIGH_ALPHA', turnDragMul: 0.92, diveAccMul: 1.07, zoomClimbGravityMul: 0.90, highAlphaLiftBonus: 1.16, highAltRetention: 0.25, highAltCap: 1.20 },
  j15t:           { style: 'HIGH_ALPHA', turnDragMul: 0.90, diveAccMul: 1.09, zoomClimbGravityMul: 0.88, highAlphaLiftBonus: 1.17, highAltRetention: 0.27, highAltCap: 1.21 },
};

function getEnergyFightSpec(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return (k && ENERGY_FIGHT_PROFILE[k]) || { style: 'STANDARD', turnDragMul: 1.0, diveAccMul: 1.0, zoomClimbGravityMul: 1.0, highAlphaLiftBonus: 1.0, highAltRetention: 0.15, highAltCap: 1.12 };
}

// 5) 초음속 비행 중 무장 발사 운동에너지 보너스 (요격기는 2.4배 적용!)
const INTERCEPTOR_AC = ['mig31', 'mig31k', 'pakdp'];
function isInterceptorAc(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return INTERCEPTOR_AC.includes(k);
}
// 모기의 현재 마하수(M)와 기체 종류로부터 초음속 발사 운동에너지 보너스 계산:
// - active: M > 1.02 여부
// - mul: 요격기(MiG-31BM/K)는 2.4배, 전략폭격기(Tu-22M3)는 1.5배, 일반 전투기는 1.0배
// - bonusVel: 미사일 초기 사출 추가 속도(m/s)
// - rangeMul: 유효 사거리(maxLaunchRange) 연장 배율
// - dragCutT: 초기 모기 초음속 관성 구간(초, 이 구간 동안 미사일 초기 항력 25% 경감)
function calcSupersonicLaunchBonus(acOrKey, spd, alt) {
  const M = (spd || 0) / soundSpd(alt || 0);
  if (M <= 1.02) return { active: false, M, bonusVel: 0, rangeMul: 1.0, dragCutT: 0, mul: 1.0 };
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  const roleMul = isInterceptorAc(k) ? 2.4 : ((k === 'tu22' || k === 'b1b') ? 1.5 : 1.0);
  const supM = clamp(M - 1.0, 0, 2.2);
  const bonusVel = Math.min(220, supM * 58 * roleMul);
  const rangeMul = 1.0 + Math.min(0.42, supM * 0.11 * roleMul);
  const dragCutT = Math.min(6.0, supM * 1.8 * roleMul);
  return { active: true, M, bonusVel, rangeMul, dragCutT, mul: roleMul };
}

// 6) 공격기(A-10C, AC-130J, Su-24M, Su-25SM3, Su-34) 전용: 파편 및 총탄 피해 30% 경감 + 지면효과 + 실측 기반 반동/롤모멘트 및 PAC 보완
const ATTACK_AC = ['a10', 'ac130', 'su24', 'su25sm3', 'su34'];
function isAttackAc(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return ATTACK_AC.includes(k);
}

const ATTACK_ARMOR_SPEC = {
  bulletFragDamageMul: 0.70, // 총탄(AAG/CIWS/기총) 및 파편(SAM 근접신관/레일건 충격파 스침) 피해 30% 경감
  groundEffectMaxAlt: 85,    // 지면효과 유효 고도 상한 (AGL 85m 이하, 날개폭 기준)
  groundEffectDragCut: 0.38, // 초저공 비행 시 유도항력(k * cl^2) 최대 38% 감소
  groundEffectLiftBoost: 0.14, // 초저공 비행 시 양력(CL) 최대 14% 증가
  pacRecoilComp: 0.85,       // 공격기 정밀 자세 제어(PAC)에 의한 기총 사격 기수 진동·피치/요 편향 85% 자동 상쇄
  autoTrimRollComp: 0.82,    // 공격기 무장 투하 자동 트림 보상기에 의한 비대칭 롤 모멘트 82% 자동 상쇄
};

// 실제 확인 가능한 공개 군사·항공 자료 기반 기관포 반동력(Recoil Force) 및 장착 오프셋(Mounting Offset) 데이터:
// - recoilN: 연속 사격 시 평균 반동 추력(N). 공식: F = (m_proj + 0.5 * m_propellant) * V_muzzle * RPS
//   * GAU-8/A (30mm, A-10C): 3,900rpm(65rps), 탄두 0.395kg(PGU-14 API 425g / PGU-13 HEI 360g), 포구속도 1,010m/s -> 미 공군 실측 평균 반동력 44.5 kN (10,000 lbf). 기수 하단 중심선 장착(yOff: -0.32m).
//   * Gsh-6-23M (23mm, Su-24M / MiG-31BM): 9,000rpm(150rps), 탄두 0.175kg, 포구속도 715m/s -> 실측 평균 반동력 27.5 kN (6,180 lbf). 우측 하부 복부 장착(xOff: +0.35m, yOff: -0.45m).
//   * Gsh-30-1 (30mm, Su-34 / Su-35S / Su-57 / PW-Mk.I): 1,800rpm(30rps), 탄두 0.390kg, 포구속도 860m/s -> 실측 평균 반동력 14.2 kN (3,190 lbf). 우측 날개 뿌리(스트레이크) 비대칭 장착(xOff: +0.85m, yOff: +0.10m)으로 사격 시 우측 요잉 모멘트 발생.
//   * GIAT 30/M791 (30mm, Rafale F4 / CFA-44): 2,500rpm(42rps), 탄두 0.275kg, 포구속도 1,025m/s -> 실측 평균 반동력 16.0 kN (3,600 lbf). 우측 흡입구 하단 장착(xOff: +0.58m, yOff: -0.25m).
//   * M61 / M61A2 (20mm Vulcan, F-16 / F-15 / F/A-18 / F-22 / X-40): 6,000rpm(100rps), 탄두 0.102kg, 포구속도 1,050m/s -> 실측 평균 반동력 14.7 kN (3,300 lbf).
//   * GAU-22/A (25mm Equalizer, F-35C 동체 하부 외장 건포드): 3,300rpm(55rps), 탄두 0.184kg, 포구속도 1,035m/s -> 실측 평균 반동력 14.0 kN (3,150 lbf). 동체 정중앙 하단 포드(yOff: -0.68m) 장착으로 사격 시 기수 하강(Pitch-down) 모멘트 발생.
const GUN_BALLISTICS_SPEC = {
  'GAU-8/A':            { recoilN: 44500, xOff:  0.00, yOff: -0.32, vibFreq: 65,  vibPitch: 0.055, vibYaw: 0.035, desc: '44.5kN (10,000 lbf) 중심선 하단 / PAC 자세 보정' },
  'Gsh-6-23M':          { recoilN: 27500, xOff:  0.35, yOff: -0.45, vibFreq: 150, vibPitch: 0.070, vibYaw: 0.060, desc: '27.5kN (6,180 lbf) 우측 복부 장착 고주파 진동' },
  'Gsh-30-1':           { recoilN: 14200, xOff:  0.85, yOff:  0.10, vibFreq: 30,  vibPitch: 0.048, vibYaw: 0.065, desc: '14.2kN 우측 스트레이크 비대칭 장착 (우측 요잉 모멘트)' },
  'GIAT 30/M791':       { recoilN: 16000, xOff:  0.58, yOff: -0.25, vibFreq: 42,  vibPitch: 0.042, vibYaw: 0.048, desc: '16.0kN 우측 흡입구 하단 리볼버 포신' },
  'GAU-22/A':           { recoilN: 14000, xOff:  0.00, yOff: -0.68, vibFreq: 55,  vibPitch: 0.062, vibYaw: 0.038, desc: '14.0kN 동체 하부 건포드 (기수 하강 피치 모멘트)' },
  'M61':                { recoilN: 14700, xOff: -0.55, yOff: -0.12, vibFreq: 100, vibPitch: 0.036, vibYaw: 0.040, desc: '14.7kN (3,300 lbf) 20mm 6연장 발칸' },
  'M61A1':              { recoilN: 14700, xOff: -0.55, yOff: -0.12, vibFreq: 100, vibPitch: 0.036, vibYaw: 0.040, desc: '14.7kN (3,300 lbf) 20mm 6연장 발칸' },
  'M61A1 20mm':         { recoilN: 14700, xOff:  0.00, yOff: -0.35, vibFreq: 100, vibPitch: 0.038, vibYaw: 0.030, desc: '14.7kN 기수 하단 내장 M61A1 발칸' },
  '20mm M61 HE':        { recoilN: 14700, xOff: -1.10, yOff: -0.40, vibFreq: 100, vibPitch: 0.025, vibYaw: 0.030, desc: '14.7kN 좌현 고정 20mm M61 HE' },
  'M61A2':              { recoilN: 14700, xOff:  0.75, yOff:  0.10, vibFreq: 100, vibPitch: 0.034, vibYaw: 0.038, desc: '14.7kN (3,300 lbf) 우측 날개 뿌리 경량 발칸' },
  'M61A2(X-40 varient)':{ recoilN: 16200, xOff:  0.00, yOff: -0.15, vibFreq: 110, vibPitch: 0.020, vibYaw: 0.020, desc: '16.2kN 중심선 내장 고속 발칸' },
  'M197 20mm':          { recoilN:  6800, xOff: -0.45, yOff: -0.10, vibFreq:  50, vibPitch: 0.026, vibYaw: 0.028, desc: '6.8kN 20mm 3연장 경량 개틀링' },
  '2x M39A2 20mm':      { recoilN:  9800, xOff:  0.00, yOff:  0.08, vibFreq:  50, vibPitch: 0.034, vibYaw: 0.022, desc: '9.8kN 기수 좌우 대칭 쌍열 20mm 리볼버' },
  'GAU-22/A 25mm':      { recoilN: 14000, xOff: -0.58, yOff:  0.12, vibFreq:  55, vibPitch: 0.044, vibYaw: 0.036, desc: '14.0kN 좌측 주익 뿌리 내장 25mm 4연장' },
  'BK-27 27mm':         { recoilN: 13800, xOff:  0.65, yOff: -0.18, vibFreq:  28, vibPitch: 0.040, vibYaw: 0.044, desc: '13.8kN 우측 주익 뿌리 27mm 리볼버' },
  'DEFA 552 30mm ×2':   { recoilN: 17600, xOff:  0.00, yOff: -0.30, vibFreq:  40, vibPitch: 0.052, vibYaw: 0.026, desc: '17.6kN 하부 복부 쌍열 30mm 리볼버' },
  'DEFA 554 30mm ×2':   { recoilN: 18400, xOff:  0.00, yOff: -0.28, vibFreq:  42, vibPitch: 0.048, vibYaw: 0.024, desc: '18.4kN 하부 복부 고속 쌍열 30mm 리볼버' },
  'GSh-23L 23mm':       { recoilN: 16200, xOff:  0.00, yOff: -0.36, vibFreq:  56, vibPitch: 0.050, vibYaw: 0.028, desc: '16.2kN 동체 하부 쌍열 23mm 기관포' },
  'GSh-23':             { recoilN: 15500, xOff:  0.00, yOff:  0.20, vibFreq:  55, vibPitch: 0.015, vibYaw: 0.015, desc: '15.5kN 후방 방어 터렛 23mm' },
  'GSh-30-2':           { recoilN: 24500, xOff: -0.28, yOff: -0.40, vibFreq:  50, vibPitch: 0.058, vibYaw: 0.040, desc: '24.5kN 좌측 기수 하부 쌍열 30mm (PAC 보정)' },
  'GSh-30-1 30mm':      { recoilN: 14200, xOff:  0.85, yOff:  0.10, vibFreq:  30, vibPitch: 0.048, vibYaw: 0.065, desc: '14.2kN 우측 스트레이크 비대칭 30mm' },
  'Type 23-3 23mm':     { recoilN: 16000, xOff: -0.35, yOff: -0.32, vibFreq:  54, vibPitch: 0.044, vibYaw: 0.036, desc: '16.0kN 좌측 흡입구 하단 쌍열 23mm' },
  'Type 30-1 30mm':     { recoilN: 13500, xOff:  0.32, yOff: -0.28, vibFreq:  30, vibPitch: 0.046, vibYaw: 0.042, desc: '13.5kN 우측 하부 30mm 리볼버' },
  'GIAT 30/M791(CFA-44 varient)': { recoilN: 16000, xOff: 0.50, yOff: -0.20, vibFreq: 45, vibPitch: 0.026, vibYaw: 0.028, desc: '16.0kN 실험형 고속 30mm 리볼버' },
  'Dual HGP':           { recoilN: 19500, xOff:  0.00, yOff: -0.10, vibFreq:  60, vibPitch: 0.022, vibYaw: 0.020, desc: '19.5kN 중심선 대칭 쌍열 중기관포' },
  'M61A2 20mm':         { recoilN: 14700, xOff:  0.65, yOff:  0.10, vibFreq: 100, vibPitch: 0.026, vibYaw: 0.030, desc: '14.7kN 스텔스 도어 내장 경량 20mm 6연장 발칸' },
  'Type 30-2 30mm':     { recoilN: 14400, xOff:  0.55, yOff: -0.14, vibFreq:  28, vibPitch: 0.038, vibYaw: 0.044, desc: '14.4kN 6세대 람다익 스텔스 도어 내장 30mm 기관포' },
  'GSh-30-1M 30mm':     { recoilN: 14600, xOff:  0.72, yOff:  0.08, vibFreq:  28, vibPitch: 0.040, vibYaw: 0.050, desc: '14.6kN 초고속 요격기 내장 개량형 30mm 기관포' },
  'BK-27M 27mm':        { recoilN: 13800, xOff:  0.62, yOff: -0.16, vibFreq:  28, vibPitch: 0.034, vibYaw: 0.038, desc: '13.8kN 6세대 유럽 대형기 내장 개량 27mm 리볼버' },
  'ADEN 30mm x2':       { recoilN: 16800, xOff:  0.00, yOff: -0.44, vibFreq:  40, vibPitch: 0.052, vibYaw: 0.022, desc: '16.8kN 동체 하부 대칭 쌍열 30mm 리볼버 건포드' },
  'GAU-12/U 25mm':      { recoilN: 18200, xOff: -0.34, yOff: -0.46, vibFreq:  60, vibPitch: 0.054, vibYaw: 0.034, desc: '18.2kN 동체 좌하단 25mm 5연장 이퀄라이저 건포드' },
  'Colt Mk 12 20mm x4': { recoilN: 15200, xOff:  0.00, yOff: -0.22, vibFreq:  66, vibPitch: 0.044, vibYaw: 0.024, desc: '15.2kN 기수 좌우 대칭 4연장 20mm 리볼버 기관포' },
  'Colt Mk 12 20mm x2': { recoilN:  8200, xOff:  0.00, yOff: -0.14, vibFreq:  34, vibPitch: 0.034, vibYaw: 0.020, desc: '8.2kN 주익 뿌리 대칭 2문 20mm 기관포' },
  'NR-30 30mm x2':      { recoilN: 19600, xOff:  0.00, yOff: -0.18, vibFreq:  30, vibPitch: 0.056, vibYaw: 0.024, desc: '19.6kN 주익 뿌리 대칭 쌍열 30mm 대구경 기관포' },
  'BK-27 27mm x2':      { recoilN: 24200, xOff:  0.00, yOff: -0.30, vibFreq:  56, vibPitch: 0.048, vibYaw: 0.022, desc: '24.2kN 기수 하부 대칭 쌍열 27mm 마우저 리볼버' },
  'DEFA 553 30mm x2':   { recoilN: 18000, xOff:  0.00, yOff: -0.32, vibFreq:  42, vibPitch: 0.050, vibYaw: 0.024, desc: '18.0kN 동체 하부 대칭 쌍열 30mm 리볼버' },
  'PLSL 펄스 레이저':   { recoilN:     0, xOff:  0.00, yOff: -0.06, vibFreq:   0, vibPitch: 0.000, vibYaw: 0.000, isPlsl: true, speed: 2600, maxRange: 2800, cloudAtten: 0.45, desc: '무반동 고출력 펄스 레이저 고정 기총 · 탄속 2,600m/s · 사거리 2.8km' },
  'Type 23-2K 23mm x2': { recoilN: 14800, xOff:  0.00, yOff: -0.16, vibFreq:  46, vibPitch: 0.042, vibYaw: 0.022, desc: '14.8kN 주익 뿌리 대칭 쌍열 23mm 기관포' },
  'ADEN 30mm':          { recoilN:  9200, xOff:  0.92, yOff: -0.22, vibFreq:  22, vibPitch: 0.044, vibYaw: 0.046, desc: '9.2kN 우측 주익 뿌리 단발 30mm 리볼버 기관포' },
  'Oerlikon KCA 30mm':  { recoilN: 15800, xOff:  0.00, yOff: -0.56, vibFreq:  23, vibPitch: 0.056, vibYaw: 0.026, desc: '15.8kN 복부 중심선 고속 30×173mm 장포신 리볼버 기관포' },
};

// 기체별 실제 기관포 장착 위치 세부 오버라이드 (실기 좌/우·상/하 장착 위치 전수 고증 반영)
const AC_GUN_MOUNT_OVERRIDE = {
  f16:            { xOff: -0.68, yOff:  0.16 }, // F-16: 좌측 상단 스트레이크 장착
  f16v:           { xOff: -0.68, yOff:  0.16 },
  kf16u:          { xOff: -0.68, yOff:  0.16 },
  f15:            { xOff:  1.12, yOff:  0.14 }, // F-15: 우측 날개 뿌리 장착
  f15e:           { xOff:  1.12, yOff:  0.14 },
  f15ex:          { xOff:  1.12, yOff:  0.14 },
  f15k:           { xOff:  1.12, yOff:  0.14 },
  f15k_upg:       { xOff:  1.12, yOff:  0.14 },
  f14d:           { xOff: -0.62, yOff: -0.26 }, // F-14D: 좌측 전방 기수 하부 M61A1
  f18:            { xOff:  0.00, yOff:  0.30 }, // F/A-18E: 기수 레이돔 상단 정중앙 장착
  f22:            { xOff:  1.18, yOff:  0.20 }, // F-22A: 우측 상부 날개 뿌리 스텔스 도어 내장
  f35a:           { xOff: -0.95, yOff:  0.22 }, // F-35A: 좌측 상부 주익 뿌리 내장 GAU-22/A
  f35a_eur:       { xOff: -0.95, yOff:  0.22 },
  f35b:           { xOff:  0.00, yOff: -0.78 }, // F-35B/C: 동체 중앙 하부 GAU-22/A 건포드
  f35b_eur:       { xOff:  0.00, yOff: -0.78 },
  f35c:           { xOff:  0.00, yOff: -0.78 },
  f35c_nuke:      { xOff:  0.00, yOff: -0.78 },
  f4e:            { xOff:  0.00, yOff: -0.48 }, // F-4E: 기수 하단 턱 페어링 M61A1
  a10:            { xOff: -0.06, yOff: -0.44 }, // A-10C: 기수 하단 중심선 GAU-8/A
  a7d:            { xOff: -0.58, yOff: -0.18 }, // A-7D: 좌측 전방 동체 측면 M61A1
  harrier_na:     { xOff: -0.48, yOff: -0.56 }, // AV-8B NA/II+: 좌측 복부 스트레이크 GAU-12/U 건포드
  harrier2p:      { xOff: -0.48, yOff: -0.56 },
  kf21:           { xOff: -0.82, yOff:  0.22 }, // KF-21: 좌측 상단 LERX 내장 M61A2
  kf21_b2:        { xOff: -0.82, yOff:  0.22 },
  kf21_b3:        { xOff: -0.82, yOff:  0.22 },
  fa50:           { xOff: -0.58, yOff:  0.10 }, // FA-50: 좌측 스트레이크 내장 M197
  mig29smt:       { xOff: -0.92, yOff:  0.10 }, // MiG-29SMT/KR: 좌측 LERX GSh-30-1 (Su-27과 반대!)
  mig29kr:        { xOff: -0.92, yOff:  0.10 },
  su27:           { xOff:  0.95, yOff:  0.12 }, // Su-27/30/33/34/35/57/75/J-15/J-16: 우측 스트레이크 GSh-30-1
  su30sm2:        { xOff:  0.95, yOff:  0.12 },
  su33:           { xOff:  0.95, yOff:  0.12 },
  su34:           { xOff:  0.95, yOff:  0.12 },
  su35:           { xOff:  0.95, yOff:  0.12 },
  su57:           { xOff:  0.95, yOff:  0.14 },
  su75:           { xOff:  0.88, yOff:  0.10 },
  j15:            { xOff:  0.95, yOff:  0.12 },
  j15t:           { xOff:  0.95, yOff:  0.12 },
  j16:            { xOff:  0.95, yOff:  0.12 },
  su47:           { xOff: -0.90, yOff:  0.12 }, // Su-47: 좌측 주익 뿌리 스트레이크
  yak141:         { xOff: -0.44, yOff: -0.44 }, // Yak-141: 좌측 하부 동체 GSh-30-1
  su24:           { xOff:  0.46, yOff: -0.52 }, // Su-24M / MiG-31: 우측 복부 페어링 GSh-6-23M
  mig31:          { xOff:  0.46, yOff: -0.52 },
  mig31k:         { xOff:  0.46, yOff: -0.52 },
  su25sm3:        { xOff: -0.32, yOff: -0.44 }, // Su-25SM3: 좌측 기수 하부 쌍열 GSh-30-2
  rafale:         { xOff:  0.82, yOff: -0.28 }, // Rafale C/M/F5: 우측 흡입구 하단 GIAT 30M791
  rafale_m:       { xOff:  0.82, yOff: -0.28 },
  rafale_f5:      { xOff:  0.82, yOff: -0.28 },
  ef2000:         { xOff:  0.96, yOff: -0.18 }, // EF-2000: 우측 주익 뿌리 하단 BK-27
  tornado_gr4:    { xOff:  0.56, yOff: -0.34 }, // Tornado GR.4: 좌측 제거 후 우측 단발 BK-27만 유지
  j7e:            { xOff:  0.38, yOff: -0.34 }, // J-7E: 우측 기수 하부 Type 30-1
  j10c:           { xOff: -0.38, yOff: -0.40 }, // J-10C/JH-7A/J-35: 좌측 흡입구 하단 쌍열 Type 23-3
  jh7a:           { xOff: -0.38, yOff: -0.40 },
  jh7a2:          { xOff: -0.38, yOff: -0.40 },
  j35:            { xOff: -0.38, yOff: -0.36 },
  f47:            { xOff:  0.82, yOff:  0.14 }, // 6세대 스텔스 내장 포구
  faxx:           { xOff: -0.84, yOff:  0.18 }, // F/A-XX: 좌측 상부 LERX 내장 GAU-22/A 25mm
  gcap:           { xOff:  0.86, yOff: -0.14 },
  fcas:           { xOff:  0.84, yOff: -0.20 }, // FCAS NGF: 우측 흡입구 하단 내장 GIAT 30/M791
  j50:            { xOff:  0.76, yOff: -0.14 },
  j36:            { xOff:  0.94, yOff: -0.18 }, // J-36: 우측 동체 측면 내장 Type 30-2 30mm
  pakdp:          { xOff:  0.90, yOff:  0.10 },
  kfxx:           { xOff: -0.82, yOff:  0.20 }, // KF-XX: 좌측 상단 스트레이크 내장 M61A2 20mm
  f4ej_kai:       { xOff:  0.00, yOff: -0.48 }, // F-4EJ Kai: 기수 하단 내장 JM61A1 20mm
  f1_jp:          { xOff: -0.46, yOff: -0.34 }, // Mitsubishi F-1: 좌측 하부 내장 JM61A1 20mm
  f15j:           { xOff:  1.12, yOff:  0.14 }, // F-15J: 우측 날개 뿌리 M61A1 20mm
  f2a:            { xOff: -0.72, yOff:  0.16 }, // F-2A: 좌측 상단 스트레이크 JM61A1 20mm
  x2_jp:          { xOff:  0.68, yOff:  0.12 }, // X-2: 우측 스트레이크 실증 내장 20mm
  f15jsi:         { xOff:  1.12, yOff:  0.14 }, // F-15JSI: 우측 날개 뿌리 M61A1 20mm
  f35a_jp:        { xOff: -0.95, yOff:  0.22 }, // F-35A(JASDF): 좌측 주익 뿌리 내장 GAU-22/A 25mm
  f35b_jp:        { xOff:  0.00, yOff: -0.78 }, // F-35B(이즈모): 동체 중앙 하부 GAU-22/A 건포드
  f3_jp:          { xOff:  0.86, yOff:  0.14 }, // F-3: 우측 스텔스 도어 내장 M61A2 20mm
  j35j:           { xOff:  0.92, yOff: -0.22 }, // J 35J 드라켄: 우측 주익 뿌리 단발 ADEN 30mm
  ja37:           { xOff:  0.00, yOff: -0.56 }, // JA 37 비겐: 복부 중심선 Oerlikon KCA 30mm 포드
  gripen_c:       { xOff: -0.58, yOff: -0.34 }, // JAS 39C 그리펜: 좌측 복부 하단 내장 BK-27 27mm
  gripen_e:       { xOff: -0.58, yOff: -0.34 }, // JAS 39E 그리펜: 좌측 복부 하단 내장 BK-27 27mm
  x02s:           { xOff:  0.78, yOff:  0.12 },
  x40:            { xOff:  0.00, yOff: -0.22 },
  cfa44:          { xOff:  0.64, yOff: -0.22 },
  adfx02:         { xOff:  0.88, yOff:  0.10 },
};

function getGunBallisticsSpec(ac, hasGunPod) {
  const gName = hasGunPod ? 'GAU-22/A' : ((ac && ac.gunName) || 'M61');
  const base = GUN_BALLISTICS_SPEC[gName] || GUN_BALLISTICS_SPEC['M61'];
  const ov = (!hasGunPod && ac && AC_GUN_MOUNT_OVERRIDE[ac.key]) || null;
  return ov ? Object.assign({}, base, ov) : base;
}

// =====================================================================
// 전 기체(84기) 실기 기관포 포구 배치 · 구경별 탄환 시각 규격 · 3종 탄띠 시스템
// =====================================================================
const GUN_CALIBER_VISUALS = {
  west20:    { caliberMm: 20, nation: 'WEST', widthPx: 1.5, nonTracerPx: 0.90, streakSec: 0.025, nonTracerAlpha: 0.24, tracerCol: '#ffe87a', coreCol: '#fffbe0', flashCol: '#ffd866', flashScale: 0.95 },
  west25:    { caliberMm: 25, nation: 'WEST', widthPx: 2.3, nonTracerPx: 1.15, streakSec: 0.032, nonTracerAlpha: 0.26, tracerCol: '#ffd25a', coreCol: '#fff5cc', flashCol: '#ffc44d', flashScale: 1.15 },
  euro27:    { caliberMm: 27, nation: 'EUR',  widthPx: 2.6, nonTracerPx: 1.30, streakSec: 0.034, nonTracerAlpha: 0.28, tracerCol: '#ffbc4a', coreCol: '#fff0c2', flashCol: '#ffb238', flashScale: 1.25 },
  euro30:    { caliberMm: 30, nation: 'EUR',  widthPx: 3.1, nonTracerPx: 1.45, streakSec: 0.038, nonTracerAlpha: 0.30, tracerCol: '#ffa838', coreCol: '#ffe8b0', flashCol: '#ff9c28', flashScale: 1.40 },
  east23:    { caliberMm: 23, nation: 'EAST', widthPx: 2.0, nonTracerPx: 1.10, streakSec: 0.030, nonTracerAlpha: 0.26, tracerCol: '#ff683c', coreCol: '#ffd2b8', flashCol: '#ff7038', flashScale: 1.10 },
  east30:    { caliberMm: 30, nation: 'EAST', widthPx: 3.1, nonTracerPx: 1.50, streakSec: 0.038, nonTracerAlpha: 0.30, tracerCol: '#ff4f33', coreCol: '#ffc8b4', flashCol: '#ff5c2e', flashScale: 1.45 },
  gau8_30:   { caliberMm: 30, nation: 'WEST', widthPx: 3.5, nonTracerPx: 1.65, streakSec: 0.042, nonTracerAlpha: 0.32, tracerCol: '#ff7426', coreCol: '#fff3d6', flashCol: '#ff8830', flashScale: 1.65 },
  hgp:       { caliberMm: 30, nation: 'SUP',  widthPx: 3.3, nonTracerPx: 1.55, streakSec: 0.040, nonTracerAlpha: 0.32, tracerCol: '#ff9638', coreCol: '#fff2cc', flashCol: '#ffa440', flashScale: 1.50 },
  plsl:      { caliberMm: 0,  nation: 'PLSL', widthPx: 5.6, nonTracerPx: 5.60, streakSec: 0.042, nonTracerAlpha: 1.00, tracerCol: '#38f0ff', coreCol: '#e6ffff', flashCol: '#44f5ff', flashScale: 1.35 },
};

// 기체별 다연장·특수 포구 3D 로컬 좌표([xRight, yUp, zFwd], 단위: m)
// 미등록 단발 기체는 AC_GUN_MOUNT_OVERRIDE / GUN_BALLISTICS_SPEC의 [xOff, yOff, zFwd]를 자동 적용
const AC_GUN_MUZZLES = {
  // 4연장: F-8E Crusader (기수 좌우 상·하 2쌍, 총 4줄기 수렴 탄도!)
  f8e: {
    convergenceM: 700,
    barrels: [
      [-0.78, -0.08, 4.6],
      [-0.68, -0.34, 4.3],
      [ 0.78, -0.08, 4.6],
      [ 0.68, -0.34, 4.3],
    ],
  },
  // 넓은 주익 뿌리 쌍열 2문
  a4m:    { convergenceM: 700, barrels: [[-1.35, -0.16, 2.4], [ 1.35, -0.16, 2.4]] },
  su17m4: { convergenceM: 750, barrels: [[-1.65, -0.16, 2.6], [ 1.65, -0.16, 2.6]] },
  q5e:    { convergenceM: 700, barrels: [[-1.55, -0.16, 2.4], [ 1.55, -0.16, 2.4]] },
  // 기수 상단 쌍열 2문
  kf5e:   { convergenceM: 700, barrels: [[-0.34,  0.18, 5.8], [ 0.34,  0.18, 5.8]] },
  // 복부 흡입구 하단·건포드 쌍열 2문
  mirage3:        { convergenceM: 700, barrels: [[-0.54, -0.36, 3.8], [ 0.54, -0.36, 3.8]] },
  m2000:          { convergenceM: 700, barrels: [[-0.54, -0.36, 4.0], [ 0.54, -0.36, 4.0]] },
  super_etendard: { convergenceM: 700, barrels: [[-0.52, -0.38, 3.8], [ 0.52, -0.38, 3.8]] },
  harrier_gr3:    { convergenceM: 680, barrels: [[-0.62, -0.54, 2.2], [ 0.62, -0.54, 2.2]] },
  jaguar:         { convergenceM: 700, barrels: [[-0.50, -0.38, 4.2], [ 0.50, -0.38, 4.2]] },
  tornado_ids:    { convergenceM: 720, barrels: [[-0.56, -0.34, 4.8], [ 0.56, -0.34, 4.8]] },
  // 슈퍼플레인 쌍열 중기관포 / 쌍열 PLSL 이미터
  pwmk1:  { convergenceM: 750, barrels: [[-1.10, -0.10, 4.2], [ 1.10, -0.10, 4.2]] },
  adf11f: { convergenceM: 750, barrels: [[-0.95, -0.06, 4.6], [ 0.95, -0.06, 4.6]] },
  // 근접 쌍열 가스트 기관포 (GSh-23L / GSh-30-2 / Type 23-3)
  mig21:   { convergenceM: 750, barrels: [[-0.10, -0.54, 3.6], [ 0.10, -0.54, 3.6]] },
  yak38m:  { convergenceM: 750, barrels: [[-0.10, -0.54, 3.2], [ 0.10, -0.54, 3.2]] },
  su25sm3: { convergenceM: 750, barrels: [[-0.42, -0.44, 5.2], [-0.22, -0.44, 5.2]] },
  j10c:    { convergenceM: 750, barrels: [[-0.47, -0.40, 4.4], [-0.29, -0.40, 4.4]] },
  jh7a:    { convergenceM: 750, barrels: [[-0.47, -0.40, 5.0], [-0.29, -0.40, 5.0]] },
  jh7a2:   { convergenceM: 750, barrels: [[-0.47, -0.40, 5.0], [-0.29, -0.40, 5.0]] },
  j35:     { convergenceM: 750, barrels: [[-0.47, -0.36, 4.6], [-0.29, -0.36, 4.6]] },
  // 대표 단발 기체 전방 길이 정밀 지정
  f18:     { convergenceM: 800, barrels: [[ 0.00,  0.30, 6.2]] },
  f4e:     { convergenceM: 800, barrels: [[ 0.00, -0.48, 6.8]] },
  a10:     { convergenceM: 800, barrels: [[-0.06, -0.44, 6.4]] },
  f14d:    { convergenceM: 800, barrels: [[-0.62, -0.26, 5.6]] },
  a7d:     { convergenceM: 780, barrels: [[-0.58, -0.18, 4.6]] },
  f16:     { convergenceM: 800, barrels: [[-0.68,  0.16, 3.8]] },
  f16v:    { convergenceM: 800, barrels: [[-0.68,  0.16, 3.8]] },
  kf16u:   { convergenceM: 800, barrels: [[-0.68,  0.16, 3.8]] },
  f15:     { convergenceM: 800, barrels: [[ 1.12,  0.14, 4.2]] },
  f15e:    { convergenceM: 800, barrels: [[ 1.12,  0.14, 4.2]] },
  f15ex:   { convergenceM: 800, barrels: [[ 1.12,  0.14, 4.2]] },
  f15k:    { convergenceM: 800, barrels: [[ 1.12,  0.14, 4.2]] },
  f15k_upg:{ convergenceM: 800, barrels: [[ 1.12,  0.14, 4.2]] },
  f22:     { convergenceM: 800, barrels: [[ 1.18,  0.20, 4.4]] },
  f35a:    { convergenceM: 800, barrels: [[-0.95,  0.22, 3.8]] },
  f35a_eur:{ convergenceM: 800, barrels: [[-0.95,  0.22, 3.8]] },
  f35b:    { convergenceM: 800, barrels: [[ 0.00, -0.78, 3.2]] },
  f35b_eur:{ convergenceM: 800, barrels: [[ 0.00, -0.78, 3.2]] },
  f35c:    { convergenceM: 800, barrels: [[ 0.00, -0.78, 3.2]] },
  f35c_nuke:{ convergenceM: 800, barrels: [[ 0.00, -0.78, 3.2]] },
  mig29smt:{ convergenceM: 780, barrels: [[-0.92,  0.10, 4.2]] },
  mig29kr: { convergenceM: 780, barrels: [[-0.92,  0.10, 4.2]] },
  tornado_gr4: { convergenceM: 780, barrels: [[ 0.56, -0.34, 4.8]] },
  f4ej_kai:    { convergenceM: 800, barrels: [[ 0.00, -0.48, 6.8]] },
  f1_jp:       { convergenceM: 760, barrels: [[-0.46, -0.34, 4.6]] },
  f15j:        { convergenceM: 800, barrels: [[ 1.12,  0.14, 4.2]] },
  f15jsi:      { convergenceM: 800, barrels: [[ 1.12,  0.14, 4.2]] },
  f2a:         { convergenceM: 800, barrels: [[-0.72,  0.16, 3.9]] },
  f35a_jp:     { convergenceM: 800, barrels: [[-0.95,  0.22, 3.8]] },
  f35b_jp:     { convergenceM: 800, barrels: [[ 0.00, -0.78, 3.2]] },
  j35j:        { convergenceM: 720, barrels: [[ 0.92, -0.22, 2.8]] },
  ja37:        { convergenceM: 780, barrels: [[ 0.00, -0.56, 3.8]] },
  gripen_c:    { convergenceM: 780, barrels: [[-0.58, -0.34, 3.9]] },
  gripen_e:    { convergenceM: 780, barrels: [[-0.58, -0.34, 4.0]] },
};

function getGunCaliberVisual(ac, hasGunPod) {
  if (ac && ac.isPlslGun) return GUN_CALIBER_VISUALS.plsl;
  const gName = hasGunPod ? 'GAU-22/A' : String((ac && ac.gunName) || 'M61');
  if (/GAU-8/i.test(gName)) return GUN_CALIBER_VISUALS.gau8_30;
  if (/Dual HGP/i.test(gName)) return GUN_CALIBER_VISUALS.hgp;
  if (/GAU-22|GAU-12|25mm/i.test(gName)) return GUN_CALIBER_VISUALS.west25;
  if (/BK-27|27mm/i.test(gName)) return GUN_CALIBER_VISUALS.euro27;
  if (/GIAT|DEFA|ADEN|Oerlikon|KCA/i.test(gName)) return GUN_CALIBER_VISUALS.euro30;
  if (/GSh-30|Gsh-30|NR-30|Type 30/i.test(gName)) return GUN_CALIBER_VISUALS.east30;
  if (/GSh-23|Gsh-6-23|Type 23|23mm/i.test(gName)) return GUN_CALIBER_VISUALS.east23;
  return GUN_CALIBER_VISUALS.west20;
}

function getGunMuzzleLayout(ac, hasGunPod) {
  const vis = getGunCaliberVisual(ac, hasGunPod);
  if (hasGunPod) {
    return {
      barrels: [[0.0, -0.78, 3.2]],
      convergenceM: 800,
      vis,
      isMultiBarrel: false,
    };
  }
  const key = ac && ac.key;
  const spec = key && AC_GUN_MUZZLES[key];
  if (spec && Array.isArray(spec.barrels) && spec.barrels.length) {
    return {
      barrels: spec.barrels,
      convergenceM: spec.convergenceM || 750,
      vis,
      isMultiBarrel: spec.barrels.length > 1,
    };
  }
  const gs = getGunBallisticsSpec(ac, false);
  return {
    barrels: [[gs.xOff || 0, gs.yOff || -0.15, 4.4]],
    convergenceM: 800,
    vis,
    isMultiBarrel: false,
  };
}

// ---------- 탄종별 실제 전투 스펙 & 화재 유발 확률 (6대 탄종 + 예광 변형) ----------
const GUN_ROUND_TYPES = {
  'HEI-T':   { code: 'HEI-T',   label: '고폭소이예광탄',       isTracer: true,  airMul: 1.25, softGndMul: 1.15, armorMul: 0.62, velMul: 1.00, splashR: 11, splashMul: 0.42, fireProb: 0.18, colorOverride: null },
  'HEI':     { code: 'HEI',     label: '고폭소이탄',           isTracer: false, airMul: 1.27, softGndMul: 1.18, armorMul: 0.62, velMul: 1.00, splashR: 12, splashMul: 0.45, fireProb: 0.18, colorOverride: null },
  'HEF-I-T': { code: 'HEF-I-T', label: '고폭파편소이예광탄',   isTracer: true,  airMul: 1.34, softGndMul: 1.20, armorMul: 0.52, velMul: 0.98, splashR: 15, splashMul: 0.48, fireProb: 0.16, colorOverride: null },
  'HEF-I':   { code: 'HEF-I',   label: '고폭파편소이탄',       isTracer: false, airMul: 1.36, softGndMul: 1.22, armorMul: 0.52, velMul: 0.98, splashR: 16, splashMul: 0.50, fireProb: 0.16, colorOverride: null },
  'SAPHEI-T':{ code: 'SAPHEI-T',label: '반철갑고폭소이예광탄', isTracer: true,  airMul: 1.16, softGndMul: 1.12, armorMul: 1.08, velMul: 1.02, splashR: 8,  splashMul: 0.34, fireProb: 0.14, colorOverride: null },
  'SAPHEI':  { code: 'SAPHEI',  label: '반철갑고폭소이탄',     isTracer: false, airMul: 1.18, softGndMul: 1.14, armorMul: 1.10, velMul: 1.02, splashR: 8,  splashMul: 0.36, fireProb: 0.14, colorOverride: null },
  'API-T':   { code: 'API-T',   label: '철갑소이예광탄',       isTracer: true,  airMul: 0.90, softGndMul: 1.05, armorMul: 1.45, velMul: 1.06, splashR: 0,  splashMul: 0.00, fireProb: 0.22, colorOverride: '#ff7d38' },
  'API':     { code: 'API',     label: '철갑소이탄',           isTracer: false, airMul: 0.92, softGndMul: 1.06, armorMul: 1.48, velMul: 1.06, splashR: 0,  splashMul: 0.00, fireProb: 0.22, colorOverride: null },
  'API-DU':  { code: 'API-DU',  label: '열화우라늄 철갑소이탄',isTracer: true,  airMul: 0.95, softGndMul: 1.15, armorMul: 1.75, velMul: 1.09, splashR: 0,  splashMul: 0.00, fireProb: 0.28, colorOverride: '#ff7024', isDu: true },
  'AP-T':    { code: 'AP-T',    label: '철갑예광탄',           isTracer: true,  airMul: 0.78, softGndMul: 0.92, armorMul: 1.55, velMul: 1.08, splashR: 0,  splashMul: 0.00, fireProb: 0.02, colorOverride: '#ffaa55' },
  'AP':      { code: 'AP',      label: '고속철갑탄',           isTracer: false, airMul: 0.80, softGndMul: 0.94, armorMul: 1.58, velMul: 1.08, splashR: 0,  splashMul: 0.00, fireProb: 0.02, colorOverride: null },
};

const GUN_BELT_LABELS = {
  AIR: { key: 'AIR', name: '공대공 탄띠', short: 'AIR', color: '#55d8ff', desc: '고폭·고폭파편·소이 중심 — 항공기 파손·화재 극대화' },
  UNI: { key: 'UNI', name: '다목적 탄띠', short: 'UNI', color: '#7dff8a', desc: '복합탄(SAPHEI)·고폭·철갑소이 균형 배합' },
  GND: { key: 'GND', name: '공대지 탄띠', short: 'GND', color: '#ffaa44', desc: '철갑·철갑소이·DU 중심 — 전차·함선·중장갑 관통 특화' },
};

// 기총 계열별 3종 탄띠 현실 혼입 비율
const GUN_BELT_FAMILIES = {
  west20: {
    name: '서방 20mm (M61/M197/M39/Mk12)',
    AIR: ['HEI-T', 'HEI', 'HEI', 'SAPHEI', 'API'],
    UNI: ['SAPHEI-T', 'HEI', 'API', 'SAPHEI', 'HEI'],
    GND: ['API-T', 'API', 'AP', 'SAPHEI', 'API'],
  },
  west25: {
    name: '서방 25mm (GAU-22/A · GAU-12/U)',
    AIR: ['HEI-T', 'SAPHEI', 'HEI', 'SAPHEI'],
    UNI: ['SAPHEI-T', 'SAPHEI', 'API', 'HEI'],
    GND: ['API-T', 'API', 'SAPHEI', 'AP'],
  },
  euro27_30: {
    name: '유럽 27/30mm 리볼버 (BK-27/GIAT/DEFA/ADEN)',
    AIR: ['HEF-I-T', 'HEF-I', 'HEF-I', 'SAPHEI'],
    UNI: ['SAPHEI-T', 'HEF-I', 'API', 'SAPHEI'],
    GND: ['API-T', 'AP', 'SAPHEI', 'API'],
  },
  east23_30: {
    name: '동구권·중국 23/30mm (GSh/NR-30/Type)',
    AIR: ['HEF-I-T', 'HEF-I', 'HEF-I', 'API-T'], // 실전 3:1 OFZ:BZT 고증
    UNI: ['HEF-I', 'API-T', 'SAPHEI', 'HEF-I'],
    GND: ['API-T', 'AP', 'API', 'HEF-I'],
  },
  gau8_30: {
    name: 'A-10C 30mm GAU-8/A',
    AIR: ['HEI-T', 'HEI', 'HEI', 'SAPHEI', 'API-DU'],
    UNI: ['HEI-T', 'HEI', 'API-DU', 'HEI', 'API-DU'],
    GND: ['API-DU', 'API-DU', 'API-DU', 'API-DU', 'HEI-T'], // 실전 4:1 DU:HEI Combat Mix!
  },
};

const GUN_BELT_STORAGE_KEY = 'ua_gun_belts_v1';
let _gunBeltCache = null;

function _loadGunBeltMap() {
  if (_gunBeltCache) return _gunBeltCache;
  _gunBeltCache = {};
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(GUN_BELT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') _gunBeltCache = parsed;
      }
    }
  } catch { /* ignore storage errors */ }
  return _gunBeltCache;
}

function getGunBeltFamily(ac, hasGunPod) {
  if (!ac) return 'west20';
  if (ac.isPlslGun || ac.isAc130 || ac.hasRearTurret) return null;
  if (hasGunPod) return 'west25';
  if (ac.gun === 0) return null;
  const gName = String(ac.gunName || 'M61');
  if (/GAU-8/i.test(gName)) return 'gau8_30';
  if (/GAU-22|GAU-12|25mm/i.test(gName)) return 'west25';
  if (/BK-27|GIAT|DEFA|ADEN|Oerlikon|KCA/i.test(gName)) return 'euro27_30';
  if (/GSh|Gsh|NR-30|Type 23|Type 30/i.test(gName)) return 'east23_30';
  if (/Dual HGP/i.test(gName)) return 'euro27_30';
  return 'west20';
}

function getDefaultGunBeltKey(ac) {
  if (!ac) return 'UNI';
  const k = ac.key || '';
  if (['a10', 'su25sm3', 'su24', 'su34', 'a4m', 'a7d', 'su17m4', 'q5e', 'jh7a', 'jh7a2', 'jaguar', 'tornado_ids', 'tornado_gr4', 'harrier_gr3', 'harrier_na', 'harrier2p', 'super_etendard', 'yak38m', 'j36', 'f1_jp'].includes(k)) {
    return 'GND';
  }
  if (['f15', 'f15j', 'f15jsi', 'f22', 'su27', 'su35', 'su57', 'mig31', 'mig31k', 'f14d', 'f8e', 'mig21', 'j7e', 'pakdp', 'f47', 'f3_jp', 'j35j', 'x40', 'x02s'].includes(k)) {
    return 'AIR';
  }
  return 'UNI';
}

function getSavedGunBeltKey(acOrKey) {
  const ac = typeof acOrKey === 'string' ? (typeof AIRCRAFT !== 'undefined' ? AIRCRAFT[acOrKey] : null) : acOrKey;
  const k = typeof acOrKey === 'string' ? acOrKey : (ac && ac.key);
  const map = _loadGunBeltMap();
  if (k && map[k] && GUN_BELT_LABELS[map[k]]) return map[k];
  return getDefaultGunBeltKey(ac);
}

function setSavedGunBeltKey(acKey, beltKey) {
  if (!acKey || !GUN_BELT_LABELS[beltKey]) return;
  const map = _loadGunBeltMap();
  map[acKey] = beltKey;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(GUN_BELT_STORAGE_KEY, JSON.stringify(map));
  } catch { /* ignore */ }
}

function getGunBeltSpec(ac, beltKeyOpt, hasGunPod) {
  const famKey = getGunBeltFamily(ac, hasGunPod);
  if (!famKey) return null;
  const fam = GUN_BELT_FAMILIES[famKey] || GUN_BELT_FAMILIES.west20;
  const bKey = (beltKeyOpt && GUN_BELT_LABELS[beltKeyOpt]) ? beltKeyOpt : getSavedGunBeltKey(ac);
  const seqCodes = fam[bKey] || fam.UNI;
  const rounds = seqCodes.map((c) => GUN_ROUND_TYPES[c] || GUN_ROUND_TYPES['HEI']);
  const counts = {};
  let tracerCnt = 0;
  for (const r of rounds) {
    counts[r.code] = (counts[r.code] || 0) + 1;
    if (r.isTracer) tracerCnt++;
  }
  const summary = Object.entries(counts)
    .map(([code, cnt]) => `${code} ${Math.round((cnt / rounds.length) * 100)}%`)
    .join(' · ');
  return {
    family: famKey,
    familyName: fam.name,
    beltKey: bKey,
    meta: GUN_BELT_LABELS[bKey],
    rounds,
    tracerRatio: tracerCnt / Math.max(1, rounds.length),
    summary,
  };
}

// =====================================================================
// 기체별 무장 실장착 발사 좌표 프로파일 (윙팁 레일 · 동체 반매립 · 스텔스 내부창 · 특수무장)
// =====================================================================
const AC_WEAPON_MOUNT_PROFILE = {
  // 대표 기체별 실익폭 반폭(halfSpan, m), 윙팁 높이, 주익 파일런 높이, 동체 반매립/내부창, 특수무장 좌표
  f16:            { halfSpan: 4.95, wingTipY: 0.02, wingTipZ: -0.6, wingY: -0.62, bellyY: -0.92, sweepZ: 2.2 },
  f16v:           { halfSpan: 4.95, wingTipY: 0.02, wingTipZ: -0.6, wingY: -0.62, bellyY: -0.92, sweepZ: 2.2 },
  kf16u:          { halfSpan: 4.95, wingTipY: 0.02, wingTipZ: -0.6, wingY: -0.62, bellyY: -0.92, sweepZ: 2.2 },
  f15:            { halfSpan: 6.50, wingTipY: 0.05, wingTipZ: -1.4, wingY: -0.68, bellyY: -0.95, sweepZ: 2.8 },
  f15e:           { halfSpan: 6.50, wingTipY: 0.05, wingTipZ: -1.4, wingY: -0.68, bellyY: -0.98, sweepZ: 2.8 },
  f15ex:          { halfSpan: 6.50, wingTipY: 0.05, wingTipZ: -1.4, wingY: -0.68, bellyY: -0.98, sweepZ: 2.8 },
  f15k:           { halfSpan: 6.50, wingTipY: 0.05, wingTipZ: -1.4, wingY: -0.68, bellyY: -0.98, sweepZ: 2.8 },
  f15k_upg:       { halfSpan: 6.50, wingTipY: 0.05, wingTipZ: -1.4, wingY: -0.68, bellyY: -0.98, sweepZ: 2.8 },
  f14d:           { halfSpan: 7.40, wingTipY: 0.04, wingTipZ: -1.2, wingY: -0.64, bellyY: -1.04, sweepZ: 2.6 },
  f18:            { halfSpan: 6.80, wingTipY: 0.04, wingTipZ: -1.0, wingY: -0.64, bellyY: -0.96, sweepZ: 2.2 },
  ea18g:          { halfSpan: 6.80, wingTipY: 0.04, wingTipZ: -1.0, wingY: -0.64, bellyY: -0.96, sweepZ: 2.2 },
  f22:            { halfSpan: 6.75, wingTipY: 0.00, wingTipZ: -1.2, wingY: -0.68, bellyY: -1.02, sweepZ: 2.6, sideBayX: 1.38, sideBayY: -0.22, mainBayY: -1.04, mainBayHalfW: 0.95 },
  f35a:           { halfSpan: 5.35, wingTipY: 0.00, wingTipZ: -0.8, wingY: -0.64, bellyY: -1.02, sweepZ: 2.0, mainBayY: -1.06, mainBayHalfW: 0.92 },
  f35a_eur:       { halfSpan: 5.35, wingTipY: 0.00, wingTipZ: -0.8, wingY: -0.64, bellyY: -1.02, sweepZ: 2.0, mainBayY: -1.06, mainBayHalfW: 0.92 },
  f35b:           { halfSpan: 5.35, wingTipY: 0.00, wingTipZ: -0.8, wingY: -0.64, bellyY: -1.02, sweepZ: 2.0, mainBayY: -1.06, mainBayHalfW: 0.88 },
  f35b_eur:       { halfSpan: 5.35, wingTipY: 0.00, wingTipZ: -0.8, wingY: -0.64, bellyY: -1.02, sweepZ: 2.0, mainBayY: -1.06, mainBayHalfW: 0.88 },
  f35c:           { halfSpan: 6.55, wingTipY: 0.00, wingTipZ: -1.0, wingY: -0.64, bellyY: -1.02, sweepZ: 2.2, mainBayY: -1.06, mainBayHalfW: 0.92 },
  f35c_nuke:      { halfSpan: 6.55, wingTipY: 0.00, wingTipZ: -1.0, wingY: -0.64, bellyY: -1.02, sweepZ: 2.2, mainBayY: -1.06, mainBayHalfW: 0.92 },
  f4e:            { halfSpan: 5.85, wingTipY: 0.08, wingTipZ: -1.2, wingY: -0.68, bellyY: -0.96, sweepZ: 2.6 },
  f8e:            { halfSpan: 5.45, wingTipY: 0.16, wingTipZ: -1.0, wingY: -0.52, bellyY: -0.85, sweepZ: 2.4 },
  a10:            { halfSpan: 8.75, wingTipY: 0.00, wingTipZ: -0.2, wingY: -0.78, bellyY: -0.95, sweepZ: 0.6 },
  kf5e:           { halfSpan: 4.10, wingTipY: 0.02, wingTipZ: -0.5, wingY: -0.52, bellyY: -0.82, sweepZ: 1.6 },
  fa50:           { halfSpan: 4.72, wingTipY: 0.02, wingTipZ: -0.6, wingY: -0.56, bellyY: -0.86, sweepZ: 1.8 },
  kf21:           { halfSpan: 5.60, wingTipY: 0.02, wingTipZ: -0.9, wingY: -0.64, bellyY: -0.94, sweepZ: 2.2 },
  kf21_b2:        { halfSpan: 5.60, wingTipY: 0.02, wingTipZ: -0.9, wingY: -0.64, bellyY: -0.94, sweepZ: 2.2 },
  kf21_b3:        { halfSpan: 5.60, wingTipY: 0.02, wingTipZ: -0.9, wingY: -0.64, bellyY: -1.00, sweepZ: 2.2, sideBayX: 1.25, sideBayY: -0.24, mainBayY: -1.04, mainBayHalfW: 0.88 },
  su27:           { halfSpan: 7.35, wingTipY: 0.02, wingTipZ: -1.8, wingY: -0.70, bellyY: -1.02, sweepZ: 3.0 },
  su30sm2:        { halfSpan: 7.35, wingTipY: 0.02, wingTipZ: -1.8, wingY: -0.70, bellyY: -1.02, sweepZ: 3.0 },
  su33:           { halfSpan: 7.35, wingTipY: 0.02, wingTipZ: -1.8, wingY: -0.70, bellyY: -1.02, sweepZ: 3.0 },
  su34:           { halfSpan: 7.35, wingTipY: 0.02, wingTipZ: -1.8, wingY: -0.72, bellyY: -1.05, sweepZ: 3.0 },
  su35:           { halfSpan: 7.35, wingTipY: 0.02, wingTipZ: -1.8, wingY: -0.70, bellyY: -1.02, sweepZ: 3.0 },
  j15:            { halfSpan: 7.35, wingTipY: 0.02, wingTipZ: -1.8, wingY: -0.70, bellyY: -1.02, sweepZ: 3.0 },
  j15t:           { halfSpan: 7.35, wingTipY: 0.02, wingTipZ: -1.8, wingY: -0.70, bellyY: -1.02, sweepZ: 3.0 },
  j16:            { halfSpan: 7.35, wingTipY: 0.02, wingTipZ: -1.8, wingY: -0.70, bellyY: -1.02, sweepZ: 3.0 },
  su57:           { halfSpan: 7.05, wingTipY: 0.00, wingTipZ: -1.6, wingY: -0.68, bellyY: -1.02, sweepZ: 2.8, sideBayX: 1.48, sideBayY: -0.22, mainBayY: -1.06, mainBayHalfW: 0.90 },
  su75:           { halfSpan: 5.90, wingTipY: 0.00, wingTipZ: -1.2, wingY: -0.64, bellyY: -1.00, sweepZ: 2.4, sideBayX: 1.18, sideBayY: -0.24, mainBayY: -1.04, mainBayHalfW: 0.80 },
  mig29smt:       { halfSpan: 5.68, wingTipY: 0.02, wingTipZ: -1.2, wingY: -0.64, bellyY: -0.94, sweepZ: 2.4 },
  mig29kr:        { halfSpan: 5.95, wingTipY: 0.02, wingTipZ: -1.2, wingY: -0.64, bellyY: -0.94, sweepZ: 2.4 },
  mig31:          { halfSpan: 6.72, wingTipY: 0.00, wingTipZ: -1.5, wingY: -0.72, bellyY: -1.10, sweepZ: 2.8 },
  mig31k:         { halfSpan: 6.72, wingTipY: 0.00, wingTipZ: -1.5, wingY: -0.72, bellyY: -1.22, sweepZ: 2.8 },
  rafale:         { halfSpan: 5.45, wingTipY: 0.02, wingTipZ: -1.4, wingY: -0.60, bellyY: -0.92, sweepZ: 2.6 },
  rafale_m:       { halfSpan: 5.45, wingTipY: 0.02, wingTipZ: -1.4, wingY: -0.60, bellyY: -0.92, sweepZ: 2.6 },
  rafale_f5:      { halfSpan: 5.45, wingTipY: 0.02, wingTipZ: -1.4, wingY: -0.60, bellyY: -0.92, sweepZ: 2.6 },
  ef2000:         { halfSpan: 5.48, wingTipY: 0.02, wingTipZ: -1.4, wingY: -0.62, bellyY: -0.94, sweepZ: 2.6 },
  j20:            { halfSpan: 6.44, wingTipY: 0.00, wingTipZ: -1.5, wingY: -0.66, bellyY: -1.04, sweepZ: 2.6, sideBayX: 1.32, sideBayY: -0.22, mainBayY: -1.08, mainBayHalfW: 0.96 },
  j35:            { halfSpan: 5.75, wingTipY: 0.00, wingTipZ: -1.1, wingY: -0.64, bellyY: -1.02, sweepZ: 2.2, mainBayY: -1.04, mainBayHalfW: 0.88 },
  f47:            { halfSpan: 7.10, wingTipY: 0.00, wingTipZ: -1.5, wingY: -0.66, bellyY: -1.05, sweepZ: 2.8, sideBayX: 1.44, sideBayY: -0.20, mainBayY: -1.08, mainBayHalfW: 1.05 },
  faxx:           { halfSpan: 7.25, wingTipY: 0.00, wingTipZ: -1.4, wingY: -0.66, bellyY: -1.06, sweepZ: 2.6, sideBayX: 1.46, sideBayY: -0.20, mainBayY: -1.08, mainBayHalfW: 1.06 },
  gcap:           { halfSpan: 7.20, wingTipY: 0.00, wingTipZ: -1.6, wingY: -0.66, bellyY: -1.05, sweepZ: 2.8, sideBayX: 1.44, sideBayY: -0.20, mainBayY: -1.08, mainBayHalfW: 1.05 },
  fcas:           { halfSpan: 6.75, wingTipY: 0.00, wingTipZ: -1.4, wingY: -0.64, bellyY: -1.04, sweepZ: 2.6, sideBayX: 1.38, sideBayY: -0.20, mainBayY: -1.06, mainBayHalfW: 1.00 },
  j50:            { halfSpan: 6.90, wingTipY: 0.00, wingTipZ: -1.5, wingY: -0.66, bellyY: -1.05, sweepZ: 2.8, sideBayX: 1.40, sideBayY: -0.20, mainBayY: -1.08, mainBayHalfW: 1.00 },
  j36:            { halfSpan: 9.60, wingTipY: 0.00, wingTipZ: -2.2, wingY: -0.74, bellyY: -1.24, sweepZ: 3.4, sideBayX: 2.10, sideBayY: -0.24, mainBayY: -1.26, mainBayHalfW: 1.32 },
  pakdp:          { halfSpan: 7.40, wingTipY: 0.00, wingTipZ: -1.6, wingY: -0.68, bellyY: -1.08, sweepZ: 3.0, sideBayX: 1.46, sideBayY: -0.20, mainBayY: -1.10, mainBayHalfW: 1.08 },
  pakda:          { halfSpan: 14.5, wingTipY: 0.00, wingTipZ: -2.4, wingY: -0.82, bellyY: -1.40, sweepZ: 3.2, sideBayX: 2.60, sideBayY: -0.35, mainBayY: -1.42, mainBayHalfW: 1.60 },
  kfxx:           { halfSpan: 6.70, wingTipY: 0.00, wingTipZ: -1.4, wingY: -0.64, bellyY: -1.04, sweepZ: 2.6, sideBayX: 1.38, sideBayY: -0.20, mainBayY: -1.06, mainBayHalfW: 1.00 },
  f4ej_kai:       { halfSpan: 5.85, wingTipY: 0.08, wingTipZ: -1.2, wingY: -0.68, bellyY: -0.96, sweepZ: 2.6 },
  f1_jp:          { halfSpan: 3.94, wingTipY: 0.04, wingTipZ: -0.8, wingY: -0.54, bellyY: -0.86, sweepZ: 1.8 },
  f15j:           { halfSpan: 6.50, wingTipY: 0.05, wingTipZ: -1.4, wingY: -0.68, bellyY: -0.95, sweepZ: 2.8 },
  f2a:            { halfSpan: 5.56, wingTipY: 0.02, wingTipZ: -0.8, wingY: -0.64, bellyY: -0.94, sweepZ: 2.4 },
  x2_jp:          { halfSpan: 4.55, wingTipY: 0.00, wingTipZ: -0.8, wingY: -0.58, bellyY: -0.94, sweepZ: 1.8, mainBayY: -0.96, mainBayHalfW: 0.72 },
  f15jsi:         { halfSpan: 6.50, wingTipY: 0.05, wingTipZ: -1.4, wingY: -0.68, bellyY: -0.98, sweepZ: 2.8 },
  f35a_jp:        { halfSpan: 5.35, wingTipY: 0.00, wingTipZ: -0.8, wingY: -0.64, bellyY: -1.02, sweepZ: 2.0, mainBayY: -1.06, mainBayHalfW: 0.92 },
  f35b_jp:        { halfSpan: 5.35, wingTipY: 0.00, wingTipZ: -0.8, wingY: -0.64, bellyY: -1.02, sweepZ: 2.0, mainBayY: -1.06, mainBayHalfW: 0.88 },
  f3_jp:          { halfSpan: 7.30, wingTipY: 0.00, wingTipZ: -1.6, wingY: -0.66, bellyY: -1.06, sweepZ: 2.8, sideBayX: 1.46, sideBayY: -0.20, mainBayY: -1.08, mainBayHalfW: 1.06 },
  j16d:           { halfSpan: 7.35, wingTipY: 0.02, wingTipZ: -1.8, wingY: -0.70, bellyY: -1.02, sweepZ: 3.0 },
  h6k:            { halfSpan: 16.5, wingTipY: 0.00, wingTipZ: -2.8, wingY: -0.92, bellyY: -1.42, sweepZ: 4.0, mainBayY: -1.46, mainBayHalfW: 1.15 },
  h20:            { halfSpan: 16.0, wingTipY: 0.00, wingTipZ: -2.6, wingY: -0.84, bellyY: -1.40, sweepZ: 3.4, sideBayX: 2.50, sideBayY: -0.35, mainBayY: -1.44, mainBayHalfW: 1.55 },
  tornado_ecr:    { halfSpan: 6.95, wingTipY: 0.02, wingTipZ: -1.4, wingY: -0.66, bellyY: -1.00, sweepZ: 2.6 },
  j35j:           { halfSpan: 4.70, wingTipY: 0.00, wingTipZ: -1.6, wingY: -0.58, bellyY: -0.88, sweepZ: 2.8 },
  ja37:           { halfSpan: 5.30, wingTipY: 0.00, wingTipZ: -1.5, wingY: -0.62, bellyY: -0.94, sweepZ: 2.6 },
  gripen_c:       { halfSpan: 4.20, wingTipY: 0.00, wingTipZ: -1.2, wingY: -0.58, bellyY: -0.88, sweepZ: 2.2 },
  gripen_e:       { halfSpan: 4.31, wingTipY: 0.00, wingTipZ: -1.2, wingY: -0.60, bellyY: -0.92, sweepZ: 2.3 },
  b1b:            { halfSpan: 12.5, wingTipY: 0.00, wingTipZ: -2.0, wingY: -0.90, bellyY: -1.35, sweepZ: 3.5, mainBayY: -1.38, mainBayHalfW: 0.90 },
  tu22:           { halfSpan: 11.8, wingTipY: 0.00, wingTipZ: -2.0, wingY: -0.90, bellyY: -1.35, sweepZ: 3.5, mainBayY: -1.38, mainBayHalfW: 0.90 },
  // 슈퍼플레인 전용 특수무장 마운트 (레일건 4종 & TLS 2종 실기/설정 고증!)
  x02s:           { halfSpan: 6.80, wingTipY: 0.00, wingTipZ: -1.2, wingY: -0.64, bellyY: -0.98, sweepZ: 2.2, sideBayX: 1.32, sideBayY: -0.22, mainBayY: -1.02, mainBayHalfW: 0.95, railgunPos: [0.0, -0.72, 5.2] },
  cfa44:          { halfSpan: 6.90, wingTipY: 0.00, wingTipZ: -1.4, wingY: -0.64, bellyY: -0.96, sweepZ: 2.4, mainBayY: -1.00, mainBayHalfW: 1.05, railgunBarrels: [[-1.45, 0.42, 3.8], [1.45, 0.42, 3.8]] },
  pwmk1:          { halfSpan: 7.20, wingTipY: 0.00, wingTipZ: -1.4, wingY: -0.66, bellyY: -1.02, sweepZ: 2.4, mainBayY: -1.04, mainBayHalfW: 1.05, railgunPos: [0.0, -0.82, 5.4] },
  x40:            { halfSpan: 7.00, wingTipY: 0.00, wingTipZ: -1.2, wingY: -0.64, bellyY: -0.96, sweepZ: 2.0, mainBayY: -1.00, mainBayHalfW: 1.05, railgunPos: [0.0, -0.35, 6.5] },
  adfx02:         { halfSpan: 7.15, wingTipY: 0.00, wingTipZ: -1.4, wingY: -0.66, bellyY: -1.02, sweepZ: 2.4, tlsPos: [0.0, 1.35, 1.5] }, // 등짝 TLS 포드!
  adf11f:         { halfSpan: 6.85, wingTipY: 0.00, wingTipZ: -1.2, wingY: -0.64, bellyY: -1.00, sweepZ: 2.2, sideBayX: 1.35, sideBayY: -0.22, mainBayY: -1.04, mainBayHalfW: 0.96, tlsPos: [0.0, -0.72, 5.2] }, // 기수 하단 턱 ZOI-TLS!
};

function getWeaponMountProfile(ac) {
  const k = ac && ac.key;
  if (k && AC_WEAPON_MOUNT_PROFILE[k]) return AC_WEAPON_MOUNT_PROFILE[k];
  const halfSpan = ac && ac.S ? clamp(Math.sqrt(ac.S * 0.72), 4.2, 8.8) : 5.6;
  const isStealth = !!(ac && ac.stealthLock && ac.stealthLock > 0);
  return {
    halfSpan,
    wingTipY: 0.02,
    wingTipZ: -1.0,
    wingY: -0.64,
    bellyY: -0.96,
    sweepZ: 2.2,
    sideBayX: isStealth ? 1.32 : 0,
    sideBayY: -0.22,
    mainBayY: -1.04,
    mainBayHalfW: 0.92,
  };
}

/**
 * 기체별 실장착 위치(윙팁 레일 / 주익 파일런 / 동체 반매립 / 스텔스 측면·복부 내부창 / 커스텀 파일런) 기반
 * 3D 월드 발사 좌표 및 분리 임펄스(ejectVel) 계산기
 */
function resolveWeaponLaunchMount(owner, cat, wpnKey, rel, fallbackSide) {
  const ac = (owner && owner.ac) || null;
  const prof = getWeaponMountProfile(ac);
  const f = (owner && owner.f) || [0, 0, -1];
  const r = (owner && owner.r) || [1, 0, 0];
  const u = (owner && owner.u) || [0, 1, 0];
  const basePos = (owner && owner.pos) || [0, 0, 0];
  const side = fallbackSide || 1;
  const isStealth = !!(ac && ac.stealthLock && ac.stealthLock > 0);

  let lx = side * Math.min(3.2, prof.halfSpan * 0.48);
  let ly = prof.wingY;
  let lz = 0.6;
  let ejR = 0;
  let ejU = -0.8;
  let ejF = 0;
  let mountType = 'underwing';

  if (rel && typeof rel.arm === 'number') {
    const arm = rel.arm;
    const absArm = Math.abs(arm);
    const sgn = arm < 0 ? -1 : arm > 0 ? 1 : side;
    const stId = String(rel.stationId || '');

    if (rel.zone === 'internal') {
      const isSideBay = /IB-SL|IB-SR|^IB-L$|^IB-R$/.test(stId) && (prof.sideBayX || 0) > 0 && (cat === 'ir' || absArm >= 0.15);
      if (isSideBay) {
        mountType = 'side_bay';
        lx = sgn * (prof.sideBayX || 1.32);
        ly = prof.sideBayY != null ? prof.sideBayY : -0.22;
        lz = 0.8;
        ejR = sgn * 3.2;
        ejU = -0.5;
        ejF = 6.0;
      } else {
        mountType = 'main_bay';
        const bayW = prof.mainBayHalfW || 0.92;
        lx = absArm < 0.02 ? 0 : sgn * clamp(absArm * 4.5, 0.28, bayW);
        ly = prof.mainBayY != null ? prof.mainBayY : -1.04;
        lz = /FWD|FL|FR|MF/.test(stId) ? 1.2 : /AFT|AL|AR|MA/.test(stId) ? -1.4 : -0.2;
        ejR = 0;
        ejU = -3.4; // 공압/트라피즈 하강 분리
        ejF = 2.0;
      }
    } else if (absArm >= 0.90) {
      // 윙팁 레일 (F-16, F/A-18, KF-5E, FA-50, Rafale, KF-21, Su-27/30/33/35 등)
      mountType = 'wingtip';
      lx = sgn * prof.halfSpan;
      ly = prof.wingTipY != null ? prof.wingTipY : 0.02;
      lz = prof.wingTipZ != null ? prof.wingTipZ : -1.0;
      ejR = 0;
      ejU = 0;
      ejF = 8.0;
    } else if (absArm <= 0.02) {
      // 동체 중앙선 파일런 (CL, Kh-47M2 Kinzhal 등)
      mountType = 'centerline';
      lx = 0;
      ly = prof.bellyY != null ? prof.bellyY : -1.02;
      lz = 0.2;
      ejR = 0;
      ejU = -2.4;
      ejF = 0;
    } else if (absArm < 0.25) {
      // 동체 반매립/터널/CFT 스테이션 (F-14D 피닉스, F-15 CFT, F-4E 스패로우, MiG-31 R-33, EF-2000/KF-21 반매립)
      mountType = 'semiconformal';
      lx = sgn * Math.abs(clamp(arm * prof.halfSpan, -1.55, 1.55));
      ly = prof.bellyY != null ? prof.bellyY : -0.96;
      lz = /F|FL|FR|1$/.test(stId) ? 1.4 : -1.0;
      ejR = 0;
      ejU = -2.6;
      ejF = 2.0;
    } else {
      // 일반 주익 하부 파일런 (외측으로 갈수록 후퇴각에 따라 약간 후방 배치)
      mountType = 'underwing';
      lx = arm * prof.halfSpan;
      ly = prof.wingY != null ? prof.wingY : -0.64;
      lz = 0.8 - absArm * (prof.sweepZ || 2.2);
      ejR = 0;
      ejU = (cat === 'bomb' || cat === 'sdb' || cat === 'torpedo') ? -2.2 : -1.1;
      ejF = (cat === 'ir' || cat === 'rocket' || cat === 'vikhr') ? 6.0 : 1.0;
    }
  } else {
    // 커스텀 파일런이 없는 AI/기본 유닛용 기체 프로파일 폴백
    if (isStealth) {
      if (cat === 'ir' && (prof.sideBayX || 0) > 0) {
        mountType = 'side_bay';
        lx = side * prof.sideBayX;
        ly = prof.sideBayY != null ? prof.sideBayY : -0.22;
        lz = 0.8;
        ejR = side * 3.0;
        ejU = -0.5;
        ejF = 6.0;
      } else {
        mountType = 'main_bay';
        lx = side * (prof.mainBayHalfW || 0.85) * 0.55;
        ly = prof.mainBayY != null ? prof.mainBayY : -1.04;
        lz = 0.0;
        ejU = -3.2;
      }
    } else if (cat === 'ir') {
      mountType = 'wingtip';
      lx = side * prof.halfSpan * 0.94;
      ly = prof.wingTipY != null ? prof.wingTipY : 0.02;
      lz = prof.wingTipZ != null ? prof.wingTipZ : -1.0;
      ejU = 0;
      ejF = 7.0;
    } else if (cat === 'kh47') {
      mountType = 'centerline';
      lx = 0;
      ly = prof.bellyY != null ? prof.bellyY : -1.15;
      lz = 0.2;
      ejU = -2.8;
    } else {
      mountType = 'underwing';
      lx = side * prof.halfSpan * 0.52;
      ly = prof.wingY != null ? prof.wingY : -0.64;
      lz = 0.2;
      ejU = -1.6;
    }
  }

  const pos = [
    basePos[0] + r[0] * lx + u[0] * ly + f[0] * lz,
    basePos[1] + r[1] * lx + u[1] * ly + f[1] * lz,
    basePos[2] + r[2] * lx + u[2] * ly + f[2] * lz,
  ];
  const ejectVel = [
    r[0] * ejR + u[0] * ejU + f[0] * ejF,
    r[1] * ejR + u[1] * ejU + f[1] * ejF,
    r[2] * ejR + u[2] * ejU + f[2] * ejF,
  ];
  return { pos, ejectVel, local: [lx, ly, lz], mountType, zone: (rel && rel.zone) || (isStealth ? 'internal' : 'external'), stationId: (rel && rel.stationId) || null };
}

// =====================================================================
// 부위별 기체 화재(Fire) 상태이상 규격 (고폭·소이탄 피탄 발화 / 연료 급속 연소 / 엔진 소화기 & 연료 차단)
// =====================================================================
const AIR_FIRE_SPEC = {
  tickInterval: 2.0, // 자동 소화 판정 주기 (초)
  extinguisherSpoolRestartSec: 3.5, // 연료 차단 소화 후 재시동 스풀업 시간 (초)
  partIgnitionMul: {
    engL:     1.65, // 엔진: 연료 분사관·고온 연소실 — 최고 발화율
    engR:     1.65,
    fuselage: 1.45, // 중앙 동체: 메인 연료탱크·배관 집중 — 고발화율
    wingL:    1.00, // 주익: 주익 내부 연료탱크
    wingR:    1.00,
    radome:   0.35, // 기수/조종석: 연료 없음 — 저발화율(전자장비 화재)
    cockpit:  0.30,
  },
  // 부위 자체 초당 지속 피해 (해당 부위 max HP 대비 비율/초)
  partBurnRatioPerSec: {
    engL:     0.038,
    engR:     0.038,
    fuselage: 0.032,
    wingL:    0.022,
    wingR:    0.022,
    radome:   0.014,
    cockpit:  0.012,
  },
  // 인접 확산 부위 매핑 및 확산 비율
  adjacentParts: {
    engL:     ['fuselage', 'wingL'],
    engR:     ['fuselage', 'wingR'],
    fuselage: ['engL', 'engR', 'cockpit', 'computer'],
    wingL:    ['fuselage'],
    wingR:    ['fuselage'],
    radome:   ['cockpit', 'computer'],
    cockpit:  ['fuselage', 'computer'],
  },
  spreadRatio: 0.40,
  // 화재로 인한 추가 연료 연소율 (ac.fuelLb 대비 비율/초 — 기존 연료 누출보다 훨씬 빠름!)
  fuelBurnRatioPerSec: {
    fuselage: 0.020, // 동체 화재: ~50초 만에 만탱크 전소 (기존 누출 대비 3~4배)
    engL:     0.016, // 엔진 화재(연료 공급 중): 급속 소진
    engR:     0.016,
    engCut:   0.002, // 엔진 연료 공급 차단 시 잔류 연료만 극소 연소
    wingL:    0.009, // 주익 연료탱크 화재
    wingR:    0.009,
    radome:   0.000,
    cockpit:  0.000,
  },
  // 2.0초 틱당 기본 자동 소화 확률
  autoExtinguishProb: {
    fuselage:  0.10,
    wingL:     0.16,
    wingR:     0.16,
    radome:    0.22,
    cockpit:   0.22,
    engActive: 0.00, // 엔진 연료 공급 중에는 절대 자연 소화 불가!
    engFuelCut:0.12, // 엔진 연료 공급 차단 시에만 낮은 확률로 자동 소화 가능!
  },
  highSpeedDiveKt: 450, // 450kt+ 급강하 풍압 소화 보너스 기준
  highSpeedBonus:  0.06,
  rainBonus:       0.06,
  // 부위별 3D 화염/흑연 방출 로컬 오프셋 [xRight, yUp, zFwd]
  partLocalOffset: {
    engL:     [-1.25, -0.10, -5.8],
    engR:     [ 1.25, -0.10, -5.8],
    fuselage: [ 0.00,  0.25, -0.8],
    wingL:    [-3.10,  0.05, -0.8],
    wingR:    [ 3.10,  0.05, -0.8],
    radome:   [ 0.00,  0.05,  5.2],
    cockpit:  [ 0.00,  0.90,  2.8],
  },
  // 화재 지속 시간 기반 공중 재시동 위험도 & 열손상 후유증 규격
  fireExposureCutMul: 0.35,      // 연료 차단 잔불 구간 누적 열노출 가중치
  reigniteExposureAddSec: 2.5,   // 재발화 시 추가 열충격 누적 시간(초)
  reigniteEngDmgRatio: 0.12,     // 재발화 시 압축기/터빈 추가 피해 비율
  restartTiers: [
    // { tier, minSec, col, reigniteProb, explodeProb }
    { tier: 'LOW',      minSec: 0.01, col: '#7dff8a', reigniteProb: 0.11, explodeProb: 0.03 },
    { tier: 'MED',      minSec: 4.0,  col: '#ffd24a', reigniteProb: 0.22, explodeProb: 0.14 },
    { tier: 'HIGH',     minSec: 10.0, col: '#ff8833', reigniteProb: 0.26, explodeProb: 0.36 },
    { tier: 'CRITICAL', minSec: 18.0, col: '#ff3322', reigniteProb: 0.25, explodeProb: 0.60 },
  ],
  // 비격납 엔진 폭발(Uncontained Failure) 시 고정 폭압 피해 (인접 부위 max HP 비율)
  uncontainedBlast: {
    fuselageRatio: 0.48,
    wingRatio:     0.38,
    computerRatio: 0.25,
    oppEngRatio:   0.22,
    fuselageFireProb: 0.55,
  },
  // 재시동 생존 시 영구 열손상 후유증 (착륙 수리 전까지 유지)
  thermalDegradation: {
    baseThrustLoss: 0.10,   // 최소 추가 추력 저하 (10%)
    thrustLossPerSec: 0.018,// 초당 추가 추력 저하
    minThrustMul: 0.52,     // 최대 48% 추가 추력 손실 상한
    abLockSec: 8.0,         // 누적 8초 이상 화재 시 해당 엔진 AB 영구 봉인
    baseFuelPenalty: 0.15,  // 최소 연비 악화 (+15%)
    fuelPenaltyPerSec: 0.025,
    maxFuelMul: 1.65,       // 최대 +65% 연료 소모 증가
    baseVibAmp: 0.018,      // 터빈 불균형 기본 각속도 진동 진폭(rad/s)
    vibAmpPerSec: 0.0032,
    maxVibAmp: 0.082,
    vibFreqHz: 11.5,
  },
};

function getEngineRestartRiskSpec(fireSec, isStillBurning) {
  const spec = AIR_FIRE_SPEC;
  const t = Math.max(0, Number(fireSec) || 0);
  if (isStillBurning) {
    const crit = spec.restartTiers[spec.restartTiers.length - 1];
    return { tier: 'CRITICAL', col: crit.col, reigniteProb: crit.reigniteProb, explodeProb: crit.explodeProb, totalFailProb: crit.reigniteProb + crit.explodeProb, fireSec: t, burning: true };
  }
  if (t < 0.01) {
    return { tier: 'NONE', col: '#7dff8a', reigniteProb: 0, explodeProb: 0, totalFailProb: 0, fireSec: 0, burning: false };
  }
  let chosen = spec.restartTiers[0];
  for (const row of spec.restartTiers) {
    if (t >= row.minSec) chosen = row;
  }
  return {
    tier: chosen.tier,
    col: chosen.col,
    reigniteProb: chosen.reigniteProb,
    explodeProb: chosen.explodeProb,
    totalFailProb: chosen.reigniteProb + chosen.explodeProb,
    fireSec: t,
    burning: false,
  };
}

// 7) 실험기 조종면 반응지연 없음 (Zero Control Surface Lag)
const ZERO_CONTROL_LAG_AC = ['x40', 'cfa44', 'pwmk1', 'adfx02'];
function hasZeroControlLag(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return ZERO_CONTROL_LAG_AC.includes(k);
}


// =====================================================================
// Tu-22M3 후방 방어 터렛 (UK-9A 테일 바벳 / GSh-2-23 -> 표기명 GSh-23)
// - 후미 60도 커버 (반각 30도), 탄약 600발, 소진 또는 조기 장전(U키) 시 35초 후 재보급
// - 포신 회전속도 제한: 초당 85도 (slewRateDeg: 85)
// - 수동 조작(+키) 시: 후방 카메라 자동 전환 + 기체 자동 수평 비행 + 사각 내 모든 적기 리드선 표시 + 미세 조준 보정(3.2도 이내 리드점으로 부드러운 자석 보정)
// - 자동 조준(AUTO) 조건: 후미 60도 및 유효 사거리(2.5km) 내 (1) 1.8km 이내 접근 적기 또는 (2) 1.5초 이상 속도 벡터 변화가 작은 직선 추격 적기
// =====================================================================
const TU22_TURRET_SPEC = {
  name: 'GSh-23',
  fullName: 'GSh-23 (GSh-2-23 23mm 후방 방어 터렛)',
  ammoMax: 600,
  reloadT: 35.0,
  halfArcDeg: 30,         // 후방 60도 커버 (후미 중심선 -P.f 기준 반각 30도)
  maxRange: 2500,         // 탄약 유효 사거리 (2.5km)
  closeRange: 1800,       // 조건 1: 1.8km 이내 접근 시 즉시 자동 조준·사격
  steadyTrackT: 1.5,      // 조건 2: 1.8~2.5km 구간에서 1.5초 이상 속도 벡터 변화가 작을 때 조준·사격
  steadyMaxAcc: 18.0,     // 안정 벡터 판정 가속도 임계값 (m/s^2)
  slewRateDeg: 85,        // 포신 회전속도 제한: 초당 85도 (조준 편의성과 관성 손맛의 최적 균형)
  fireAlignDeg: 3.6,      // 포신이 리드 각도에 3.6도 이내로 정렬되었을 때 발사
  assistConeDeg: 3.4,     // 수동 조준 시 적기 리드 피퍼 3.4도 이내로 조준점이 들어오면 작동하는 미세 조준보정 반경
  assistStrength: 0.38,   // 수동 조준 미세 보정 강도 (이질감 없이 탄착군만 살짝 잡아주는 약한 자석 보정)
  rate: 110,              // 초당 발사 속도
  dmg: 9.5,               // 발당 피해량
  muzzle: 890,            // 포구 초속 (m/s)
  spreadAuto: 0.0040,     // 적 폭격기(0.018)보다 훨씬 높은 정밀 명중률
  spreadManual: 0.0026,   // 수동 조준 시 정밀 탄착군
  life: 2.85,             // 탄환 비행 수명 (약 2.5km)
  tailOffset: -13.5,      // 기체 꼬리 포탑 장착 위치 오프셋
};

if (typeof AIRCRAFT !== 'undefined' && AIRCRAFT.tu22) {
  AIRCRAFT.tu22.hasRearTurret = true;
  AIRCRAFT.tu22.turretSpec = TU22_TURRET_SPEC;
  AIRCRAFT.tu22.gun = 600;
  AIRCRAFT.tu22.gunName = 'GSh-23';
  AIRCRAFT.tu22.desc = '초음속 전략폭격기 / Kh-47M2 4발 · 후방 GSh-23 터렛';
}

if (typeof AC_FLAVOR !== 'undefined' && AC_FLAVOR.tu22) {
  AC_FLAVOR.tu22 = [
    '적의 핵심 전략 기지와 항모 강습단을 원거리에서 괴멸시키기 위해 개발된 대형 가변익 초음속 전략 폭격기.',
    '거대한 체구에도 불구하고 대출력 터보팬 엔진 두 기를 장착하여 고고도 및 중고도에서 음속을 돌파할 수 있으며, 극초음속 공중발사 탄도미사일을 다수 운용하는 플랫폼으로 개량되었다.',
    '전방 고정 무장은 없으나 기체 꼬리 끝에 후방 60도 사각을 커버하는 원격 제어식 「GSh-23」 방어 터렛을 탑재하여, 자동 방어 사격은 물론 후방 시점 수동 사수 조작으로 추격기와 지상 표적을 정밀 소사할 수 있다.',
    '나토 코드명은 「백파이어(역화)」.'
  ];
}

if (typeof WPN_FLAVOR !== 'undefined') {
  WPN_FLAVOR['GSh-23'] = {
    title: 'UK-9A Tail Turret — GSh-23 (GSh-2-23 23mm)',
    sub: '후방 60° 방어 터렛 (600발 · 35초 재장전 · 85°/s 회전 · 자동/수동 겸용)',
    lines: [
      'Tu-22M3의 수직미익 하단 꼬리 포탑에 장착된 23mm 이중 총열 가스트식 기관포.',
      '자동 모드에서는 후방 60° 사각 내 1.8km 안으로 파고든 적기나, 2.5km 유효 사거리 내에서 속도 벡터 변화 없이 일직선으로 추격해 오는 적기를 레이더 거리측정기로 포착해 초당 85°의 포신 회전으로 정밀 요격한다.',
      '[+] 키를 누르면 후방 터렛 수동 사수 시점으로 즉시 전환되며 기체는 자동 수평 비행에 들어간다. 사각 내 모든 적기의 탄도 리드선이 표시되고 리드원 근처에서 미세 조준 보정이 작동하며, 비행 중 [U] 키로 언제든 잔탄을 털고 35초 조기 재장전을 개시할 수 있다.'
    ]
  };
}


// =====================================================================
// 부위별 계통 손상(Subsystem Damage) 및 2단계 선택형 보급·수리 제원
// - 기존 단일 체력(HULL INTEGRITY HP 바)을 완전히 대체하는 7대 구획(콕핏, 레이돔, 좌/우 주익, 좌/우 엔진, 중앙 동체, 컴퓨터/FCS)
// - 모든 부위는 손상률 30%(D >= 0.30)부터 점진적 성능 저하가 시작되며 100%(D = 1.00)에서 완파
// - 리프팅 바디 기체(F-15 계열, Su-35S, F-22A, Su-57, CFA-44, X-40, PW-Mk.I)는 한쪽 주익 완파 시에도 FCS 정상 + 고속(260kt+) 유지 시 생환 비행 가능
// - 비AESA 레이더 기체(maxStt <= 1 && !sttPeriphery)는 레이돔 유효 피탄 시 12% 확률로 레이더 즉시 고장(RADAR FAILURE)
// - 콕핏(파일럿 부상)은 수리 불가하며 완파 시 즉사, 동체 완파 시 공중 분해 즉사, 양쪽 주익 모두 완파 시 추락
// =====================================================================
const SUBSYS_SPEC = {
  threshold: 0.30,                // 30% 손상부터 성능 저하 시작 (0~30% 구간은 정상 작동)
  abBlockRatio: 0.60,             // 개별 엔진 60% 이상 손상 시 해당 엔진의 애프터버너 점화 차단 (쌍발기는 정상 쪽 엔진 AB 독립 점화 가능)
  repairReviveRatio: 0.50,        // 기지 2단계 수리 중 완파(dead) 부위는 손상률이 50% 미만으로 회복될 때 비로소 복구 해제
  nonAesaRadarFailProb: 0.12,     // 비AESA 레이더 기체가 레이돔에 유효 타격(>=3.5 dmg)을 입었을 때 즉시 고장날 확률 (12%)
  liftingBodyMinSpdKt: 255,       // 리프팅 바디 기체가 편익(한쪽 날개 완파) 상태에서 스핀 없이 버틸 수 있는 최소 속도(kt)
  rearmHoldT: 4.0,                // 1단계: 무장·연료·기만체 긴급 보급 소요 시간 (4.0초 후 즉시 이륙 가능)
  // 기체 기본 내구도(ac.hp) 대비 각 부위의 최대 내구도 비율 (단일 HP가 사라지므로 각 부위가 실제 물리적 내구도를 담당)
  hpRatio: {
    radome:   0.42,               // 기수 레이돔
    cockpit:  0.52,               // 조종석 (공격기 A-10C/Su-34는 티타늄 장갑 욕조로 2.1배 보정)
    wingL:    0.58,               // 좌측 주익
    wingR:    0.58,               // 우측 주익
    fuselage: 0.95,               // 중앙 동체 및 내부 연료탱크 (100% 완파 시 기체 공중분해)
    engL:     0.62,               // 좌측(또는 단발 중앙) 엔진
    engR:     0.62,               // 우측 엔진
    computer: 0.68,               // 비행제어·무장통제 컴퓨터 (순간 충격량 기반 손상 누적)
  },
  // 완파(100% 손상) 기준 부위별 2단계 추가 수리 요구 시간(초) — 콕핏은 수리 불가(0)
  repairSec: {
    computer: 2.0,
    radome:   2.5,
    fuselage: 3.0,
    wingL:    3.5,
    wingR:    3.5,
    engL:     4.0,
    engR:     4.0,
    cockpit:  0.0,                // 조종석(파일럿 부상)은 기지 수리 불가
  },
  // 리프팅 바디(동체 양력 비중이 높은 광폭 동체) 적용 기체 목록 (F-15/Su-27·34·J-16/5세대·KF-21·가상기)
  liftingBodyAc: [
    'f15', 'f15ex', 'f15k', 'f15k_upg',
    'su27', 'su33', 'su34', 'su35', 'j16',
    'f22', 'su57', 'j20', 'kf21', 'kf21_b2', 'kf21_b3',
    'cfa44', 'x40', 'pwmk1', 'adfx02',
  ],
  // 단발 엔진 기체 목록 (총 14기 — 좌/우 엔진 구분 없이 단일 엔진으로 동작하되 내부적으로 engL/engR 동기화)
  singleEngineAc: [
    'f16', 'f16v', 'kf16u',
    'f35c', 'f35b', 'f35c_nuke', 'f35a_eur',
    'fa50', 'j10c', 'mig21', 'j7e', 'su75', 'mirage3', 'm2000',
    'harrier_gr3', 'harrier_na', 'harrier2p',
    'a7d', 'f8e', 'a4m', 'su17m4', 'yak38m', 'super_etendard',
    'f2a', 'f35a_jp', 'f35b_jp', 'j35j', 'ja37', 'gripen_c', 'gripen_e',
  ],
};

function isLiftingBodyAc(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return SUBSYS_SPEC.liftingBodyAc.includes(k);
}
function isSingleEngineAc(acOrKey, unit) {
  if (acOrKey && typeof acOrKey === 'object' && acOrKey.ravenCoreDetached && acOrKey.ac && acOrKey.ac.key === 'adf11f') return true;
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (k === 'adf11f' && unit && unit.ravenCoreDetached) return true;
  return SUBSYS_SPEC.singleEngineAc.includes(k);
}
function isAesaRadarAc(ac) {
  if (!ac || ac.noRadar) return false;
  if (typeof getRadarProfile === 'function') {
    const prof = getRadarProfile(ac);
    if (prof && prof.gen) return prof.gen === 'AESA';
  }
  return (ac.maxStt && ac.maxStt > 1) || (ac.sttPeriphery && ac.sttPeriphery > 0);
}
// 손상률 D (0~1) -> 30%부터 100%까지 0.0 ~ 1.0으로 선형 증가하는 성능 저하 계수 S
function subsysSeverity(dmgRatio) {
  const d = clamp(dmgRatio || 0, 0, 1);
  if (d <= SUBSYS_SPEC.threshold) return 0;
  return clamp((d - SUBSYS_SPEC.threshold) / (1 - SUBSYS_SPEC.threshold), 0, 1);
}


// =====================================================================
// 함상 착함 광학유도장치(IFLOLS 미트볼) & 1~5번 어레스팅 와이어 / 볼터(BOLTER) 판정 제원
// - 항모 비행갑판(z: cp[2] - 460 ~ cp[2] + 460)에 1~5번 어레스팅 와이어 배치
// - 진입 방향(남->북 또는 북->남)에 맞춰 착함 진입단부터 1번 ~ 5번 와이어로 자동 매핑
// - 와이어 1: 너무 이른 접지(Low/Short) -> 약한 중앙 동체 손상(16% 손상) 부여 + 정상 감속
// - 와이어 2: 표준 착함 -> 무손상 + 정상 감속
// - 와이어 3 (TARGET WIRE): 완벽 착함(OK 3-WIRE) -> 무손상 + 보급·수리시간 50% 반감 + 장착한 모든 마스터리 무장 포인트 +1 지급!
// - 와이어 4: 표준 착함 -> 무손상 + 정상 감속
// - 와이어 5: 늦은 접지(Long) -> 무손상 + 감속이 조금 느림(제동 감속도 55%)
// - 볼터(BOLTER): 와이어 구역을 벗어나 접지 -> 감속 없음 + 클리어/보급 불가(갑판 끝으로 그대로 굴러 재이함 복행해야 함!)
// =====================================================================
const CARRIER_LANDING_SPEC = {
  iflolsRange: 9500,              // 항모 9.5km 이내 및 기어 다운(또는 귀환 페이즈) 시 HUD 좌측에 IFLOLS 광학착함유도장치 표시
  targetGlideDeg: 3.5,            // 표준 글라이드슬로프 강하각 (3.5도 -> 미트볼 정중앙 정렬, #3 와이어 지향)
  maxBallDeg: 1.8,                // 미트볼 상하 표시 한계 편차 (±1.8도)
  deckY: 16.2,                    // 항모 비행갑판 높이(m)
  deckHalfX: 34,                  // 비행갑판 유효 반폭(m)
  deckHalfZ: 460,                 // 비행갑판 유효 반길이(m)
  // 진입 방향 기준 갑판 중심으로부터의 상대 거리(m): 음수(-)가 진입단(Ramp) 쪽, 양수(+)가 이탈단(Bow) 쪽
  // 각 와이어 포착 반경(snapR: ±26m) 내에 접지하면 해당 번호의 와이어에 걸림
  wires: [
    { num: 1, relDist: -250, snapR: 28, label: '1-WIRE (LOW / RAMP STRIKE RISK)', col: '#ffaa44', fuselageDmgRatio: 0.16, decelRate: 88, timeMul: 1.0, masteryBonus: 0 },
    { num: 2, relDist: -170, snapR: 28, label: '2-WIRE (FAIR PASS)',              col: '#7dff8a', fuselageDmgRatio: 0.00, decelRate: 88, timeMul: 1.0, masteryBonus: 0 },
    { num: 3, relDist: -90,  snapR: 30, label: '★ OK 3-WIRE! (TARGET WIRE · 보급/수리 50% 단축 · 무장 마스터리 +1)', col: '#ffd24a', fuselageDmgRatio: 0.00, decelRate: 92, timeMul: 0.5, masteryBonus: 1 },
    { num: 4, relDist: -10,  snapR: 28, label: '4-WIRE (FAIR PASS)',              col: '#7dff8a', fuselageDmgRatio: 0.00, decelRate: 88, timeMul: 1.0, masteryBonus: 0 },
    { num: 5, relDist:  70,  snapR: 30, label: '5-WIRE (LONG / SLOW ARRESTING)',  col: '#55d8ff', fuselageDmgRatio: 0.00, decelRate: 46, timeMul: 1.0, masteryBonus: 0 },
  ],
};


// =====================================================================
// 외부 보조 연료탱크(Drop Tanks) · 비상 무장 투하(Emergency Jettison, J키 홀드) ·
// 지형추적 레이더(TFR, Su-24M / Su-34 / 가상 기체 X-40 · CFA-44 · PW-Mk.I 전용) 제원
// =====================================================================
const DROP_TANK_SPEC = {
  name: '외부 보조 연료탱크 (Drop Tanks x2)',
  shortName: 'DROP TANK x2',
  count: 2,
  fuelLbPerTank: 2000,          // 탱크 1개당 2,000 lb (2개 장착 시 총 +4,000 lb 외부 연료 추가, 내부 연료보다 먼저 소모)
  totalFuelLb: 4000,
  emptyTankLb: 260,             // 빈 탱크 1개당 구조물+파일런 중량(lb) — 연료를 다 써도 투하 전까지는 빈 탱크 중량과 기생항력이 남음!
  cdAPerTank: 0.016,            // 탱크 1개당 외부 기생항력 면적(m^2)
  arm: 0.48,                    // 주익 내측 파일런 롤 모멘트 팔 계수
};

const JETTISON_SPEC = {
  holdTime: 0.65,               // J키를 0.65초 이상 길게 누르면 공대공 무장(AIM-9/120/7/R-73/77/37/MICA/Meteor)을 제외한 모든 탑재물+보조연료탱크 일괄 투하!
};

const TFR_SPEC = {
  targetAGL: 100,               // 가동 시 모든 지형·해상에서 지면 위 AGL 100m 자동 유지
  capableAc: ['su24', 'su34', 'b1b', 'f15e', 'f15ex', 'f15k', 'f15k_upg', 'f15jsi', 'rafale', 'rafale_f5', 'tornado_ids', 'tornado_gr4', 'tornado_ecr', 'x40', 'cfa44', 'pwmk1', 'adfx02'], // 실기 내장·전용 포드 TFR + 가상 실험기 4종 (총 17기, F-15C 제공기는 제외)
  turnBoost: 1.24,              // TFR 가동 중 선회력(피치·롤·요 응답 및 유도 양력) 24% 보정
  aoaStallBonusDeg: 5.5,        // TFR 컴퓨터 받음각(AoA) 자동 보정: 실속 임계각 +5.5° 확장 및 고받음각 양력 붕괴 억제로 실속 위험 대폭 감소
  lookAheadSteps: 18,           // 전방 3D 리본 띠 샘플링 구간 수
  stepDist: 165,                // 리본 마디당 전방 간격(m) -> 약 3.0km 전방까지 기체 폭 크기의 진입 경로 띠 표시
};

function hasTfrSystem(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return TFR_SPEC.capableAc.includes(k);
}

function canEquipDropTank(acOrKey, mission) {
  if (mission === 4.5) return false; // 미션 4.5 극비 핵침투(F-35C Nuke)는 내부 무장창 고정
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (k === 'pwmk1' || k === 'tu22') return false; // 코디움 무한연료기 및 전략폭격기는 제외
  return true;
}

if (typeof WPN_FLAVOR !== 'undefined') {
  WPN_FLAVOR['DROP_TANK'] = {
    title: 'External Drop Fuel Tanks',
    sub: '외부 보조 연료탱크 · 항속거리 연장 · 비상 투하 대응',
    lines: [
      '장거리 침투와 고속 애프터버너 순항을 지원하기 위해 주익 습식 파일런에 장착되는 외부 보조 연료탱크.',
      '출격 후 기체 내부 연료보다 외부 보조 연료탱크의 연료를 최우선으로 소모하므로, 전장까지 애프터버너로 빠르게 접근하면서도 내부 전투 연료를 온전히 보존할 수 있다.',
      '공중전 돌입 직전 J키를 길게 눌러 빈 탱크를 투하하면 외부 항력과 중량, 레이더 반사 면적 페널티를 즉시 제거하고 만충된 내부 연료 상태로 최상의 기동성을 발휘한다.',
      '별칭은 투하식 연료조를 뜻하는 「드롭 탱크(Drop Tank)」.'
    ]
  };
  WPN_FLAVOR['TFR'] = {
    title: 'Terrain-Following Radar',
    sub: 'AGL 100m 자동 초저공 지형추적 비행 · 전술 지도 핑 목적지 자동 유도',
    lines: [
      'B-1B, F-15E·K·EX, Rafale, Su-24M, Su-34 및 차세대 실험기 등 저공 침투 능력이 검증된 13개 기체에 탑재되는 자동 지형추적 비행 시스템.',
      '가동 시 전방 산악·협곡 지형을 실시간 스캔해 모든 지점에서 지면 위 100m 고도를 자동으로 유지하며, 비행제어 보정을 통해 급격한 지형 추종 중에도 실속 위험을 크게 낮춘다.',
      '전방 3D 공간에 기체 폭 크기의 「최적 진입 경로 띠」를 투영하여 선회 각도를 직관적으로 안내하며, M키 전술 지도에서 좌클릭으로 핑을 찍으면 해당 위치를 최종 목적지로 삼아 리본 경로가 자동 유도된다.',
      '약칭은 지형추적 레이더를 뜻하는 「TFR」.'
    ]
  };
}



// =====================================================================
// [밸런스 조정] 미션 6 아스널 버드(AAS) & 미션 7 알리콘(Alicorn) 난이도 완화
// =====================================================================
MISSION6.mainPropHp = 2100;
MISSION6.subPropHp = 1100;
MISSION6.bellyCoreHp = 3800;
AAS_SPEC.tls.dps = 65;
AAS_SPEC.tls.chargeT = 2.5;
AAS_SPEC.tls.cooldown = 8.5;
AAS_SPEC.pulseLaser.dmg = 20;
AAS_SPEC.sam.salvoInterval = 3.8;
AAS_SPEC.sam.salvoSize = 3;
AAS_SPEC.uav.periodicInterval = 42;
AAS_SPEC.uav.periodicCount = 4;
AAS_SPEC.uav.emergencyCount = 5;
AAS_SPEC.uav.coreOverdriveCount = 6;
AAS_SPEC.uav.maxActive = 12;
AAS_SPEC.uav.hp = 95;
for (const p of AAS_SPEC.parts) {
  if (p.partType === 'mainProp') p.hp = 2100;
  else if (p.partType === 'subProp') p.hp = 1100;
  else if (p.partType === 'bellyCore') p.hp = 3800;
}

MISSION7.subSubmergedHp = 1300;       // 경어뢰 2발(650x2) 명중 시 즉시 강제 부상
MISSION7.surfaceDuration = 85.0;      // 부상 유지 시간 70초 -> 85초로 연장
MISSION7.sluavOnHitCount = 2;         // 피탄 시 SLUAV 사출 3기 -> 2기
MISSION7.aaRailgun.chargeT = 4.6;     // 대공 레일건 조준 시간 3.8초 -> 4.6초
MISSION7.aaRailgun.cooldown = 15.0;   // 대공 레일건 쿨다운 11초 -> 15초
MISSION7.aaRailgun.rotSpeedDeg = 6.8;
for (const p of MISSION7.parts) {
  if (p.partType === 'ballast') p.hp = 550;
  else if (p.partType === 'cannonCore') p.hp = 3300;
  else if (p.partType === 'subWpn') p.hp = Math.round(p.hp * 0.8);
}

// =====================================================================
// 미션 8: 육상 전함 절대 저지선 (Operation Iron Tomb / Ogre Pitfall)
// - 기본 스폰 지점([0, 1800, 8000])에서 남쪽 아군 기지 활주로([0, 0, 0])까지 거리 정확히 8km (착륙 후 재보급·수리 가능!)
// - 공대지 무장 세팅 (loadouts2 기반)
// - 중간에 유지아 해군 '조커 편대(JOKER 1~4)' + AWACS 딜러 단독 합류 컷신 및 지원 이벤트
// - 3연장 대구경 주포 대공사격: 초당 2도(rotSpeedDeg: 2.0)의 극도로 느린 포탑 회전 속도, 직격 시 기체 완전 파괴(즉사),
//   탄도 반경 20m 이내 근접신관(Proximity Fuze) 작동 시 콕핏을 제외한 모든 부위(레이돔·동체·양 주익·양 엔진·컴퓨터)에 최대 내구도의 80% 피해 부여!
// =====================================================================
MISSION_CLEARS.m8 = false;

const _origRecordWorldClear = recordWorldClear;
recordWorldClear = function(W) {
  _origRecordWorldClear(W);
  if (W && W.mission === 8) markMissionClearKey('m8');
};

const MISSION8 = {
  // 기지(원점 [0, 0, 0])로부터 정확히 북쪽 8km([0, 1800, 8000]) 지점 공중 스폰 (기지 착륙 시 언제든 재보급·수리 가능)
  startPos: [0, 1800, 8000],
  basePos: [0, 0, 0],
  // 타르판급 육상전함 '잔자스(XANXUS)' 초기 위치(북쪽 z = 25,000m)에서 남쪽 최종 저지선(z = 4,500m, 기지 북방 4.5km)을 향해 남하
  xanxusStartPos: [0, 0, 25000],
  blockade1Z: 19500,                  // 제1방어선
  blockade2Z: 14000,                  // 제2방어선 (도달 전 보조 무한궤도 8개 완파 시 네임드 에이스 Su-35S 'BASTION 1' 난입!)
  bridgeZ: 9800,                      // Phase 2 대형 고가 철교 위치 (교각 4곳 직접 폭파로 진로 봉쇄)
  finalLimitZ: 4500,                  // 최종 절대 저지선 (도달 시 크릭 포스트 기지 함락 -> 임무 실패)
  spdFull: 23.0,                      // 기본 전진 속도 (m/s)
  spdTracksBroken: 9.5,               // 보조 무한궤도 8개 완파 시 감속 속도 (m/s)
  spdClimbDebris: 6.0,                // Phase 3 로켓 스러스터 점화 후 철교 잔해 돌파 속도 (m/s)
  // 3연장 대구경 레일건 주포탑 2기 대공사격 제원
  mainRailgun: {
    name: '육상전함 3연장 레일건 주포',
    range: 24000,
    chargeT: 4.5,                     // 4.5초간 붉은 조준선 노출 및 차징
    cooldown: 13.5,
    rotSpeedDeg: 2.0,                 // 원작 고증: 초당 2도(2.0°/s)의 극도로 느린 포탑 선회 속도!
    directRadius: 5.5,                // 직격 판정 반경 (직격 시 기체 완전 파괴 즉사)
    proxFuzeRadius: 20.0,             // 근접 신관 폭발 반경 20m (20m 이내 통과 시 콕핏 제외 전 부위 80% 피해!)
    proxSubsysDmgFrac: 0.80,          // 콕핏 제외 모든 부위 최대 내구도의 80% 피해
    warnRadius: 160,
    minAimAlt: 90,                    // 주포 부각 제한: 고도 90m 이하 초저공 밀착 비행 시 주포 조준 사각지대
  },
  // 파괴 가능 부위 구성 (하향된 AAS/알리콘과 동급 난이도인 도합 약 10,500 HP)
  // 함체 전체 규격: 전장 468m (z: -234 ~ +234), 전폭 80m (x: -40 ~ +40), 전고 65m (y: 0 ~ 65)
  lengthM: 468,
  widthM: 80,
  heightM: 65,
  parts: [
    // [Phase 1-A] 양현 분할식 복합장갑 사이드 스커트 4판 (각 450 HP — 폭탄/공대지·대함 미사일/레일건으로 타격해 뜯어내면 해당 현측의 보조 무한궤도 노출!)
    { key: 'SKT_LF', name: 'SIDE SKIRT LF', label: '좌현 전방 사이드 스커트', partType: 'sideSkirt', sideKey: 'LF', relPos: [-39.5, 11, 52],  hp: 450, radius: 28 },
    { key: 'SKT_LR', name: 'SIDE SKIRT LR', label: '좌현 후방 사이드 스커트', partType: 'sideSkirt', sideKey: 'LR', relPos: [-39.5, 11, -52], hp: 450, radius: 28 },
    { key: 'SKT_RF', name: 'SIDE SKIRT RF', label: '우현 전방 사이드 스커트', partType: 'sideSkirt', sideKey: 'RF', relPos: [39.5, 11, 52],   hp: 450, radius: 28 },
    { key: 'SKT_RR', name: 'SIDE SKIRT RR', label: '우현 후방 사이드 스커트', partType: 'sideSkirt', sideKey: 'RR', relPos: [39.5, 11, -52],  hp: 450, radius: 28 },

    // [Phase 1-B] 보조 무한궤도 8개 (좌 4, 우 4 — 각 사이드 스커트가 파괴될 때마다 2개씩 즉시 노출, 기총/공대공 미사일로도 타격 가능 · 각 300 HP)
    { key: 'TRK_L1', name: 'AUX TRACK L1', label: '좌현 1번 보조 궤도', partType: 'auxTrack', parentSkirt: 'LF', relPos: [-36.5, 6, 80],  hp: 300, radius: 22 },
    { key: 'TRK_L2', name: 'AUX TRACK L2', label: '좌현 2번 보조 궤도', partType: 'auxTrack', parentSkirt: 'LF', relPos: [-36.5, 6, 26],  hp: 300, radius: 22 },
    { key: 'TRK_L3', name: 'AUX TRACK L3', label: '좌현 3번 보조 궤도', partType: 'auxTrack', parentSkirt: 'LR', relPos: [-36.5, 6, -26], hp: 300, radius: 22 },
    { key: 'TRK_L4', name: 'AUX TRACK L4', label: '좌현 4번 보조 궤도', partType: 'auxTrack', parentSkirt: 'LR', relPos: [-36.5, 6, -80], hp: 300, radius: 22 },
    { key: 'TRK_R1', name: 'AUX TRACK R1', label: '우현 1번 보조 궤도', partType: 'auxTrack', parentSkirt: 'RF', relPos: [36.5, 6, 80],   hp: 300, radius: 22 },
    { key: 'TRK_R2', name: 'AUX TRACK R2', label: '우현 2번 보조 궤도', partType: 'auxTrack', parentSkirt: 'RF', relPos: [36.5, 6, 26],   hp: 300, radius: 22 },
    { key: 'TRK_R3', name: 'AUX TRACK R3', label: '우현 3번 보조 궤도', partType: 'auxTrack', parentSkirt: 'RR', relPos: [36.5, 6, -26],  hp: 300, radius: 22 },
    { key: 'TRK_R4', name: 'AUX TRACK R4', label: '우현 4번 보조 궤도', partType: 'auxTrack', parentSkirt: 'RR', relPos: [36.5, 6, -80],  hp: 300, radius: 22 },

    // 상부 방공 무장 (VLS SAM 2기, 현측 스폰손 CIWS 2기, 플라크 대공포 2기, 3연장 레일건 주포탑 2기)
    { key: 'X_VLS1', name: 'TARPAN VLS FWD', label: '전방 VLS SAM 발사대', partType: 'xanxusWpn', wpnKind: 'sam',  relPos: [0, 32, 82],    hp: 320, radius: 20 },
    { key: 'X_VLS2', name: 'TARPAN VLS AFT', label: '후방 VLS SAM 발사대', partType: 'xanxusWpn', wpnKind: 'sam',  relPos: [0, 25, -165],  hp: 320, radius: 20 },
    { key: 'X_CW1',  name: 'TARPAN CIWS L',  label: '좌현 스폰손 CIWS',    partType: 'xanxusWpn', wpnKind: 'ciws', relPos: [-32, 28, -58], hp: 220, radius: 18 },
    { key: 'X_CW2',  name: 'TARPAN CIWS R',  label: '우현 스폰손 CIWS',    partType: 'xanxusWpn', wpnKind: 'ciws', relPos: [32, 28, -58],  hp: 220, radius: 18 },
    { key: 'X_AAG1', name: 'TARPAN AA GUN L',label: '좌현 플라크 대공포',  partType: 'xanxusWpn', wpnKind: 'aag',  relPos: [-28, 30, 62],  hp: 200, radius: 18 },
    { key: 'X_AAG2', name: 'TARPAN AA GUN R',label: '우현 플라크 대공포',  partType: 'xanxusWpn', wpnKind: 'aag',  relPos: [28, 30, 62],   hp: 200, radius: 18 },
    { key: 'X_RG1',  name: 'TRIPLE RAILGUN #1', label: '전방 3연장 레일건 주포탑 [2°/s · 근접신관 20m]', partType: 'xanxusWpn', wpnKind: 'railgun', relPos: [0, 29, 148],  hp: 450, radius: 24 },
    { key: 'X_RG2',  name: 'TRIPLE RAILGUN #2', label: '후방 3연장 레일건 주포탑 [2°/s · 근접신관 20m]', partType: 'xanxusWpn', wpnKind: 'railgun', relPos: [0, 27, -112], hp: 450, radius: 24 },

    // [Phase 2] 보조 무한궤도 8개 완파 시 과부하 냉각을 위해 개방되는 외부 노출 1차 동력원 2기 (파괴 시 유압 완충기 정지 -> 차체가 옆으로 크게 기울며 전복 위기!)
    { key: 'PWR_L',  name: 'PRIMARY POWER L', label: '좌현 외부 1차 동력원', partType: 'primaryPower', phase2Only: true, relPos: [-26, 26, -32], hp: 950, radius: 24 },
    { key: 'PWR_R',  name: 'PRIMARY POWER R', label: '우현 외부 1차 동력원', partType: 'primaryPower', phase2Only: true, relPos: [26, 26, -32],  hp: 950, radius: 24 },

    // [Phase 3] 비상 로켓 스러스터 블록 2기 & 중앙 함교 하부 원자로 코어 (1차 동력원 파괴로 완충기가 정지해 전복될 뻔할 때 자세 제어용으로 점화!)
    { key: 'THR_L',  name: 'ROCKET THRUSTER L', label: '좌현 후미 로켓 스러스터 블록', partType: 'thruster', phase3Only: true, relPos: [-36, 16, -155], hp: 1350, radius: 28 },
    { key: 'THR_R',  name: 'ROCKET THRUSTER R', label: '우현 후미 로켓 스러스터 블록', partType: 'thruster', phase3Only: true, relPos: [36, 16, -155],  hp: 1350, radius: 28 },
    { key: 'X_CORE', name: 'REACTOR CORE HATCH', label: '함교 하부 중앙 원자로 코어', partType: 'xanxusCore', phase3Only: true, relPos: [0, 32, -8],     hp: 2200, radius: 30 },
  ],
};

ENEMY_ENCYCLOPEDIA[8] = [
  {
    clearKey: 'm8',
    name: "타르판급 육상전함 1번함 '잔자스(XANXUS)'",
    unit: '유라시아 합중국 연맹 육군 전략기갑군단 독립중전차연대',
    modelKey: 'su34',
    col: [94, 98, 86],
    scale: [1.35, 1.35, 1.35],
    specs: '전장: 468m  |  전폭: 80m  |  전고: 65m  |  주무장: 3연장 대구경 레일건 주포탑(초당 2° 선회 · 20m 근접신관)  |  추진: 다중 무한궤도 및 비상 로켓 스러스터',
    lines: [
      '공중전함 아스널 버드와 잠수항공모함 알리콘을 모두 상실한 유라시아 합중국 연맹 육군 강경파가 시베리아 비밀 공창에서 출격시킨 초대형 무한궤도 육상전함.',
      '전장 468미터·전폭 80미터·전고 65미터의 스텔스 전함형 강철 차체 양현을 복합장갑 사이드 스커트로 두르고, 상부에는 2기의 3연장 대구경 레일건 주포탑과 수직발사 지대공 미사일, 다연장 근접방어기관포를 탑재하여 아군 지상군 방어선을 정면으로 돌파하려 했다.',
      '주포탑은 초당 2도라는 극도로 느린 속도로 회전하지만 대공 근접신관탄을 발사하여, 직격 시 항공기를 즉사시키고 반경 20미터 이내를 스치기만 해도 조종석을 제외한 기체 전 계통에 80퍼센트의 치명적인 파편 손상을 입힌다.'
    ],
    weapons: [
      {
        slot: 'LAND BB',
        label: '3연장 대공 레일건 주포 · 복합장갑 스커트 · 비상 로켓 스러스터',
        title: '타르판급 육상전함 다층 방어 및 돌파 체계',
        sub: '초저속 선회 대구경 근접신관 레일건 및 잔해 돌파용 로켓 스러스터',
        lines: [
          '양현의 사이드 스커트 장갑판을 폭탄이나 중공대지 미사일로 먼저 뜯어내야만 내부의 보조 무한궤도 8개를 타격해 전진 속도를 늦출 수 있다.',
          '보조 궤도 8개가 모두 끊기면 과부하 냉각을 위해 상부 양현의 외부 1차 동력원 해치가 개방된다. 이 1차 동력원 2기를 파괴하면 유압 완충기가 정지하며 차체가 옆으로 크게 기울어 전복 위기에 빠지고, 자세를 유지하려 점화한 비상 로켓 스러스터와 노출된 중앙 원자로 코어를 마저 타격하면 완전히 전복시킬 수 있다.'
        ]
      }
    ]
  }
];

SCENARIO[8] = {
  title: 'SP3. 육상 전함 절대 저지선',
  subtitle: '시각: 1640. 크릭 포스트 평원 북부 방어선 — 작전명: 아이언 툼 (Operation Iron Tomb)',
  intro: [
    ['나래이션', '시각: 1620. 크릭 포스트 전진기지 지하 합동작전통제실.'],
    ['래리 해링턴', '유라시아 육군 잔당 놈들이 기어코 박물관 도면에나 있어야 할 괴물을 끌고 나왔다. 시베리아 비밀 공창에서 건조 중이던 타르판급 초대형 무한궤도 육상전함 1번함 「잔자스(Xanxus)」다.'],
    ['에리카 롬멜', '통신 잘 들리지, 공군? 그 쇳덩어리가 지금 내 기갑사단 본부와 너희 크릭 포스트 비행장을 향해 정면으로 밀고 내려오고 있어! 우리 전차포는 놈의 사이드 스커트에 흠집도 못 내는 중이다!'],
    ['앨런 터너', '하늘에선 아스널 버드가 날고 바다에선 알리콘이 잠수하더니, 이제 땅 위에서 전함이 기어 다닌다고요? 저 동네 엔지니어들은 거대 병기 중독이라도 걸린 모양이군요.'],
    ['박정현', '구조도를 분석했어. 양현의 보조 무한궤도 8개를 두꺼운 「사이드 스커트 장갑판」 4곳이 덮고 있어서, 먼저 폭탄이나 공대지 미사일로 스커트부터 뜯어내야 해! 스커트가 벗겨지면 안쪽 궤도는 기총이나 미사일로 쉽게 끊을 수 있어!'],
    ['제니 호킨스', '그리고 가장 위험한 건 등판에 달린 3연장 대구경 레일건 주포탑 2기야! 포탑이 무거워서 초당 2도밖에 못 돌 만큼 회전은 엄청나게 느리지만, 대공 근접신관탄을 쏴서 직격하면 즉사고 20미터 안쪽만 스쳐도 기체 모든 부위가 80%나 박살 난대!'],
    ['래리 해링턴', '다행히 전장은 우리 활주로에서 불과 8킬로미터 앞이다. 탄약이 떨어지거나 근접신관 파편에 기체가 손상되면 언제든 남쪽 활주로에 착륙해 재보급과 수리를 받아라. 또한 유지아 해군의 「조커 편대」가 급파되어 작전 중 합류할 예정이다.'],
    ['앨런 터너', '주포의 느린 조준선만 피하면서 스커트를 벗기고, 1차 동력원을 부숴 완충기를 멈추고 저 강철 괴물을 완전히 뒤집어엎어 주자고! 와스프 편대, 출격!'],
  ],
  ingame: {
    start: [
      ['플라스크', '작전 개시! 전방 17km 지점에서 타르판급 육상전함 「잔자스」가 남하 중이야! 남쪽 8km 뒤편에 우리 기지 활주로가 있으니 무장이 부족하면 언제든 착륙해서 재보급받아!', 5.2],
      ['에리카 롬멜', '공군, 기다리고 있었다! 놈의 3연장 레일건 주포가 하늘로 포신을 들었어! 포탑 회전은 초당 2도로 아주 느리지만 탄도 20미터 안에만 들어가도 근접신관이 터져서 기체가 걸레짝이 된다! 조준선을 잘 보고 피해!', 5.5],
      ['앨런 터너', '우선 양현의 「사이드 스커트 장갑판(SIDE SKIRT)」 4곳부터 폭탄이나 미사일로 날려버리자! 스커트를 벗겨야 보조 무한궤도 8개를 끊을 수 있어!', 4.8],
    ],
    skirtBroken: [
      ['에리카 롬멜', '나이스 히트! 사이드 스커트 장갑판이 뜯겨 나가면서 안쪽의 보조 무한궤도가 노출됐어! 측면을 훑어서 궤도를 끊어버려!', 4.6],
    ],
    aceSpawn: [
      ['플라스크', '제2방어선 도달 전에 보조 무한궤도 8개를 전부 끊었어! 육상전함의 속도가 절반 이하로 떨어졌어! …잠깐, 북쪽에서 고속 항적! 육상전함 호위 에이스 「Su-35S BASTION 1」이 난입했어!', 5.2],
    ],
    jokerJoin: [
      ['딜러', '여기는 유지아 연합 해군 AWACS 「딜러」. 기다리게 했군, 나침반! 우리 측 정예 「조커 편대」가 공역에 도착했다!', 4.8],
      ['렉스', '<< 여기는 제830전술비행대대 조커 1! 땅 위를 기어 다니는 전함이라니 진풍경이군. 상공의 호위기들과 방공망 시선은 우리 조커 편대가 끌어주지! >>', 5.0],
      ['제니 호킨스', '조커 편대가 제시간에 와줬어! 든든한데!', 3.8],
    ],
    phase2Bridge: [
      ['에리카 롬멜', '보조 궤도 8개를 모두 끊었더니 주 동력 계통에 과부하가 걸렸어! 열을 식히려고 상부 시타델 양옆의 「외부 1차 동력원(PRIMARY POWER)」 해치를 강제로 열었군!', 5.2],
      ['박정현', '저 1차 동력원이 차체 유압 완충기(Suspension Damper)에 동력을 공급하고 있어! 양현의 1차 동력원 2기를 파괴하면 완충기가 멈춰서 차체 균형이 무너질 거야!', 4.8],
    ],
    phase3Thruster: [
      ['플라스크', '외부 1차 동력원 모두 파괴 확인!! 잔자스의 유압 완충기가 완전히 정지하면서 차체가 한쪽으로 크게 기울었어! 저대로면 스스로 전복되겠는데!?', 5.2],
      ['박정현', '잠깐, 차체 후방 양현에서 고열 반응이야! 완충기가 멈춰 전복될 뻔하자 기울어진 차체를 억지로 바로잡고 밀고 나가려고 「비상용 로켓 스러스터 블록」 2기를 점화했어! 충격으로 상부 「중앙 원자로 코어」도 노출됐어!', 5.6],
      ['앨런 터너', '전복 직전에 로켓 스러스터로 버티고 있는 거야! 양현의 로켓 스러스터 블록 2기와 중앙 원자로 코어를 마저 부숴서 완전히 뒤집어엎어 버려!!', 5.0],
    ],
    xanxusCapsized: [
      ['플라스크', '로켓 스러스터 및 중앙 원자로 코어 완파 확인!! 육상전함 잔자스가 잔해 경사면에서 균형을 잃고 측면으로 전복된다!!', 5.0],
      ['에리카 롬멜', '하하하! 저 거대한 쇳덩어리가 배를 뒤집고 멈춰 섰어! 지상군 전 전선, 잔당 소탕 개시! 오늘 저녁은 내가 쏜다, 와스프 편대!!', 5.0],
      ['앨런 터너', '하늘과 바다에 이어 땅 위의 전함까지 뒤집어엎었군! 완벽한 승리야, 스트레이!!', 4.5],
    ],
  },
  outro: [
    ['래리 해링턴', '타르판급 육상전함 1번함 잔자스의 전복 및 완전 무력화를 확인했다. 크릭 포스트 방어선과 사단 본부는 무사하다.'],
    ['에리카 롬멜', '공군 신세를 톡톡히 졌군. 전복된 육상전함의 주포와 장갑 샘플은 우리 사단 공병대가 노획해서 후방 연구소로 이송 중이다.'],
    ['앨런 터너', '이제 육해공 거대 병기는 그만 좀 봤으면 좋겠네. 수고 많았어, 파트너! 기지로 돌아가서 푹 쉬자고!'],
  ],
};

// =====================================================================
// 미션 9: 얼어붙은 샹들리에 (Operation Chandelier — 에이스 컴뱃 6 오마주)
// - 고정 초대형 레일건 포대 1기 공략 / SAM 없음 (저연사 대구경 대공포만 배치)
// - 남쪽 공중 재보급 라인(z <= -8000): 무장·연료 완충 + 콕핏 포함 전 부위 100% 완전 수리!
// - Phase 1: 냉각 장치 10기 파괴 (이 중 6기는 상부 장갑 커버로 보호되어 저고도 수평 사격 또는 커버 파괴 후 타격)
// - Cutscene: W2(윙맨 2번기)가 하부 탄두 운반 통로로 진입해 예비 냉각 장치 위치를 밝혀내고 전사
// - Phase 2: 플레이어가 하부 탄두 운반 통로(후방 관통 개방형)로 진입해 예비 냉각 장치 파괴 후 후방으로 직진 탈출
// - Phase 3: 개방된 초대형 포신 배럴(X-40, A-10C도 진입 가능한 광폭 터널) 내부로 진입해 중심 코어 파괴 시 클리어!
// =====================================================================
MISSION_CLEARS.m9 = false;

const _origRecordWorldClearM9 = recordWorldClear;
recordWorldClear = function(W) {
  _origRecordWorldClearM9(W);
  if (W && W.mission === 9) markMissionClearKey('m9');
};

const MISSION9 = {
  startPos: [0, 1800, 0],
  chandelierPos: [0, 0, 22000],       // 북쪽 22km 지점 손 섬(Sonne Island) 빙하 해역 위 초대형 요새 샹들리에
  resupplyLineZ: -8000,               // 남쪽 공중 재보급 라인 (특이사항: 조종석 포함 전 부위 100% 완전 수리 제공!)
  resupplyHalfX: 28000,
  resupplyCooldown: 12,
  // 임무 시작 30초 후 스타우로스 첫 발사 시네마틱 컷신 트리거 시각 (초)
  introCutsceneDelay: 30.0,
  // 스타우로스(Stauros) 다탄두 순항미사일 주기적 장전·발사 연출 주기 (초)
  staurosInterval: 56.0,
  // 저연사 대구경 대공포(AA GUN / FLAK GUN) 제원 (SAM 없음 — 24문 확장 배치에 맞춰 발사 위상 분산)
  lowRateAag: {
    rate: 3.4,                        // 일반 대공포(18발/s)보다 훨씬 느린 저연사 대구경 대공포
    burstOn: 1.5,
    burstOff: 1.25,
    muzzle: 1080,
    dmg: 5.0,
    sigma: 0.015,
    range: 5600,
    life: 5.6,
  },
  // 중앙 하부 탄두 운반 통로(Lower Warhead Conveyor Trench) 규격 — 남쪽 ENTRY(cz-1300) -> 북쪽 출구(cz+1300) 2.6km 완전 관통형
  trench: {
    halfW: 60,                        // 폭 120m (A-10C, X-40 등 모든 기체 여유 통과)
    floorY: 16,                       // 바닥 컨베이어 레일 높이 16m
    ceilY: 88,                        // 상부 천장 크로스빔 하단 높이 88m (유효 높이 72m)
    zStart: 20700,                    // 남쪽 진입구 [ENTRY] (cz - 1300)
    zEnd: 23300,                      // 북쪽 탈출구 (cz + 1300, 뒤가 완전히 비어 있어 직진 탈출 가능!)
  },
  // 상부 초대형 경사 육각 레일건 주포신 배럴(Sloped Hexagonal Main Barrel) — 13도 상향 경사, 길이 3,800m, 12쌍 방사형 지지 철골!
  barrel: {
    originRel: [0, 165, 1250],        // 후미 약실 기점(하부 통로 천장 y=88m 위에서 시작)
    length: 3800,                     // 총 포신 길이 3,800m (참고 이미지 비율 고증)
    pitchDeg: 13.0,                   // 남쪽(-Z) 포구 방향 13° 완만 상향 경사 (포구 고도 ~1,020m)
    halfW: 68,                        // 내부 통로 폭 136m (대형 기체도 안정적 진입)
    halfH: 46,                        // 내부 통로 높이 92m
    wallThick: 22,                    // 외벽 장갑 두께 22m
    coreS: 260,                       // 후미 약실 내부 중심 코어 위치 (s = 260m)
    floorY: 119,                      // 호환용 기준 바닥 높이 (약실 기점 하단)
    ceilY: 211,                       // 호환용 기준 천장 높이 (약실 기점 상단)
    zMouth: 19547,                    // 남쪽 고공 포구(Muzzle) 중심 Z (cz + 1250 - 3800*cos13°)
    yMouth: 1020,                     // 남쪽 고공 포구(Muzzle) 중심 Y (165 + 3800*sin13°)
    zBreech: 22997,                   // 후미 코어 중심 Z (cz + 1250 - 260*cos13°)
    yBreech: 223,                     // 후미 코어 중심 Y (165 + 260*sin13°)
  },
  parts: [
    // [Phase 1-A] 노출된 일반 주 냉각 장치 4기 (SHIELDING 커버 없음 — 모든 방향에서 타격 가능, 각 500 HP)
    { key: 'COOL_1',  name: 'COOLING UNIT #1',  label: '좌현 전방 노출 냉각장치 #1', partType: 'coolingUnit', covered: false, relPos: [-148, 52, -960], hp: 500, radius: 28 },
    { key: 'COOL_2',  name: 'COOLING UNIT #2',  label: '우현 전방 노출 냉각장치 #2', partType: 'coolingUnit', covered: false, relPos: [ 148, 52, -960], hp: 500, radius: 28 },
    { key: 'COOL_3',  name: 'COOLING UNIT #3',  label: '좌현 후방 노출 냉각장치 #3', partType: 'coolingUnit', covered: false, relPos: [-148, 52,  860], hp: 500, radius: 28 },
    { key: 'COOL_4',  name: 'COOLING UNIT #4',  label: '우현 후방 노출 냉각장치 #4', partType: 'coolingUnit', covered: false, relPos: [ 148, 52,  860], hp: 500, radius: 28 },

    // [Phase 1-B] 방어벽(SHIELDING)이 씌워진 주 냉각 장치 6기 (위에서 떨어지는 공격은 SHIELDING에 막힘 -> SHIELDING을 먼저 파괴하거나 저고도 측면 사격! 각 500 HP)
    { key: 'COOL_5',  name: 'COOLING UNIT #5 [SHIELDED]',  label: '좌현 1번 냉각장치 [SHIELDING 보호]', partType: 'coolingUnit', covered: true, coverKey: 'COV_5',  relPos: [-148, 48, -520], hp: 500, radius: 28 },
    { key: 'COOL_6',  name: 'COOLING UNIT #6 [SHIELDED]',  label: '우현 1번 냉각장치 [SHIELDING 보호]', partType: 'coolingUnit', covered: true, coverKey: 'COV_6',  relPos: [ 148, 48, -520], hp: 500, radius: 28 },
    { key: 'COOL_7',  name: 'COOLING UNIT #7 [SHIELDED]',  label: '좌현 중앙 냉각장치 [SHIELDING 보호]', partType: 'coolingUnit', covered: true, coverKey: 'COV_7',  relPos: [-148, 48,  -80], hp: 500, radius: 28 },
    { key: 'COOL_8',  name: 'COOLING UNIT #8 [SHIELDED]',  label: '우현 중앙 냉각장치 [SHIELDING 보호]', partType: 'coolingUnit', covered: true, coverKey: 'COV_8',  relPos: [ 148, 48,  -80], hp: 500, radius: 28 },
    { key: 'COOL_9',  name: 'COOLING UNIT #9 [SHIELDED]',  label: '좌현 2번 냉각장치 [SHIELDING 보호]', partType: 'coolingUnit', covered: true, coverKey: 'COV_9',  relPos: [-148, 48,  360], hp: 500, radius: 28 },
    { key: 'COOL_10', name: 'COOLING UNIT #10 [SHIELDED]', label: '우현 2번 냉각장치 [SHIELDING 보호]', partType: 'coolingUnit', covered: true, coverKey: 'COV_10', relPos: [ 148, 48,  360], hp: 500, radius: 28 },

    // [상부 방어벽(SHIELDING) 6기] 각 300 HP — 파괴하면 아래쪽 COOLING UNIT이 완전히 노출됨!
    { key: 'COV_5',   name: 'SHIELDING #5',   label: '좌현 1번 냉각장치 방어벽 [SHIELDING]', partType: 'coolingCover', targetCoolKey: 'COOL_5',  relPos: [-148, 80, -520], hp: 300, radius: 30 },
    { key: 'COV_6',   name: 'SHIELDING #6',   label: '우현 1번 냉각장치 방어벽 [SHIELDING]', partType: 'coolingCover', targetCoolKey: 'COOL_6',  relPos: [ 148, 80, -520], hp: 300, radius: 30 },
    { key: 'COV_7',   name: 'SHIELDING #7',   label: '좌현 중앙 냉각장치 방어벽 [SHIELDING]', partType: 'coolingCover', targetCoolKey: 'COOL_7',  relPos: [-148, 80,  -80], hp: 300, radius: 30 },
    { key: 'COV_8',   name: 'SHIELDING #8',   label: '우현 중앙 냉각장치 방어벽 [SHIELDING]', partType: 'coolingCover', targetCoolKey: 'COOL_8',  relPos: [ 148, 80,  -80], hp: 300, radius: 30 },
    { key: 'COV_9',   name: 'SHIELDING #9',   label: '좌현 2번 냉각장치 방어벽 [SHIELDING]', partType: 'coolingCover', targetCoolKey: 'COOL_9',  relPos: [-148, 80,  360], hp: 300, radius: 30 },
    { key: 'COV_10',  name: 'SHIELDING #10',  label: '우현 2번 냉각장치 방어벽 [SHIELDING]', partType: 'coolingCover', targetCoolKey: 'COOL_10', relPos: [ 148, 80,  360], hp: 300, radius: 30 },

    // [저연사 대공포(AA GUN / FLAK GUN) 24문 증설] V자 외곽 성벽·내측 냉각 둑·통로 입구·후미 요새·경사 주포신 등줄기에 입체 배치 (SAM 없음, 각 160 HP)
    // 1) 좌·우 외곽 V-윙 방파 성벽 10문 (전방 -> 후방 5쌍)
    { key: 'C_AA1',  name: 'AA GUN L1',    label: '좌현 외곽 성벽 대공포 L1', partType: 'chandAag', relPos: [-560, 74, -1420], hp: 160, radius: 18 },
    { key: 'C_AA2',  name: 'AA GUN R1',    label: '우현 외곽 성벽 대공포 R1', partType: 'chandAag', relPos: [ 560, 74, -1420], hp: 160, radius: 18 },
    { key: 'C_AA3',  name: 'AA GUN L2',    label: '좌현 외곽 성벽 대공포 L2', partType: 'chandAag', relPos: [-545, 78,  -780], hp: 160, radius: 18 },
    { key: 'C_AA4',  name: 'AA GUN R2',    label: '우현 외곽 성벽 대공포 R2', partType: 'chandAag', relPos: [ 545, 78,  -780], hp: 160, radius: 18 },
    { key: 'C_AA5',  name: 'AA GUN L3',    label: '좌현 외곽 성벽 대공포 L3', partType: 'chandAag', relPos: [-530, 82,  -120], hp: 160, radius: 18 },
    { key: 'C_AA6',  name: 'AA GUN R3',    label: '우현 외곽 성벽 대공포 R3', partType: 'chandAag', relPos: [ 530, 82,  -120], hp: 160, radius: 18 },
    { key: 'C_AA7',  name: 'AA GUN L4',    label: '좌현 외곽 성벽 대공포 L4', partType: 'chandAag', relPos: [-520, 86,   540], hp: 160, radius: 18 },
    { key: 'C_AA8',  name: 'AA GUN R4',    label: '우현 외곽 성벽 대공포 R4', partType: 'chandAag', relPos: [ 520, 86,   540], hp: 160, radius: 18 },
    { key: 'C_AA9',  name: 'AA GUN L5',    label: '좌현 외곽 성벽 대공포 L5', partType: 'chandAag', relPos: [-510, 88,  1220], hp: 160, radius: 18 },
    { key: 'C_AA10', name: 'AA GUN R5',    label: '우현 외곽 성벽 대공포 R5', partType: 'chandAag', relPos: [ 510, 88,  1220], hp: 160, radius: 18 },
    // 2) 내측 냉각 둑 및 하부 통로 입구 경계 대공포 6문 (3쌍)
    { key: 'C_AA11', name: 'FLAK GUN L6',  label: '좌현 통로 입구 대공포 L6', partType: 'chandAag', relPos: [-155, 86, -1240], hp: 160, radius: 18 },
    { key: 'C_AA12', name: 'FLAK GUN R6',  label: '우현 통로 입구 대공포 R6', partType: 'chandAag', relPos: [ 155, 86, -1240], hp: 160, radius: 18 },
    { key: 'C_AA13', name: 'FLAK GUN L7',  label: '좌현 내측 둑 대공포 L7',   partType: 'chandAag', relPos: [-175, 86,  -300], hp: 160, radius: 18 },
    { key: 'C_AA14', name: 'FLAK GUN R7',  label: '우현 내측 둑 대공포 R7',   partType: 'chandAag', relPos: [ 175, 86,  -300], hp: 160, radius: 18 },
    { key: 'C_AA15', name: 'FLAK GUN L8',  label: '좌현 내측 둑 대공포 L8',   partType: 'chandAag', relPos: [-175, 86,   620], hp: 160, radius: 18 },
    { key: 'C_AA16', name: 'FLAK GUN R8',  label: '우현 내측 둑 대공포 R8',   partType: 'chandAag', relPos: [ 175, 86,   620], hp: 160, radius: 18 },
    // 3) 후미 포미 요새 & 전방 빙하 갑판 방공포 4문 (2쌍)
    { key: 'C_AA17', name: 'CITADEL AA L', label: '좌현 후미 요새 대공포',    partType: 'chandAag', relPos: [-280, 178, 1260], hp: 160, radius: 18 },
    { key: 'C_AA18', name: 'CITADEL AA R', label: '우현 후미 요새 대공포',    partType: 'chandAag', relPos: [ 280, 178, 1260], hp: 160, radius: 18 },
    { key: 'C_AA19', name: 'PROW FLAK L',  label: '좌현 전방 빙하 대공포',    partType: 'chandAag', relPos: [-320, 32, -1960], hp: 160, radius: 18 },
    { key: 'C_AA20', name: 'PROW FLAK R',  label: '우현 전방 빙하 대공포',    partType: 'chandAag', relPos: [ 320, 32, -1960], hp: 160, radius: 18 },
    // 4) 경사 주포신 등줄기 대공포 4문 (13° 경사 포신 상단에 정확히 밀착 배치)
    { key: 'C_AA21', name: 'BARREL AA 1',  label: '주포신 상부 대공포 1',     partType: 'chandAag', barrelS: 800,  relPos: [0, 412,  471], hp: 160, radius: 18 },
    { key: 'C_AA22', name: 'BARREL AA 2',  label: '주포신 상부 대공포 2',     partType: 'chandAag', barrelS: 1550, relPos: [0, 581, -260], hp: 160, radius: 18 },
    { key: 'C_AA23', name: 'BARREL AA 3',  label: '주포신 상부 대공포 3',     partType: 'chandAag', barrelS: 2300, relPos: [0, 750, -991], hp: 160, radius: 18 },
    { key: 'C_AA24', name: 'BARREL AA 4',  label: '주포신 상부 대공포 4',     partType: 'chandAag', barrelS: 3050, relPos: [0, 919,-1722], hp: 160, radius: 18 },

    // [Phase 2 목표] 하부 탄두 운반 통로(Trench) 내부에 위치한 예비 냉각 장치 (140 HP — 사이드와인더 2발이면 단 1회 진입으로 파괴!)
    { key: 'BACKUP_COOL', name: 'BACK-UP C.UNIT', label: '하부 통로 예비 냉각장치 [ENTRY 진입 타격]', partType: 'backupCooling', phase2Only: true, relPos: [0, 40, 300], hp: 140, radius: 32 },

    // [Phase 3 최종 목표] 예비 냉각장치 파괴로 경사 주포신 방열 게이트가 열리면 진입하는 후미 중심 코어 (150 HP)
    { key: 'BARREL_CORE', name: 'CORE', label: '주포신 내부 중심 코어 [포구 ENTRY 진입 타격]', partType: 'barrelCore', phase3Only: true, barrelS: 260, relPos: [0, 223, 997], hp: 150, radius: 40 },
  ],
};

ENEMY_ENCYCLOPEDIA[9] = [
  {
    clearKey: 'm9',
    name: "초대형 고정 레일건 포대 '샹들리에(CHANDELIER)'",
    unit: '유라시아 합중국 연맹 전략방위군 최후 보복 요새',
    modelKey: 'su34',
    col: [110, 128, 145],
    scale: [1.4, 1.4, 1.4],
    specs: '구조: 초대형 순항미사일 발사용 고정 레일건  |  방공: 저연사 대구경 대공포 (SAM 미탑재)  |  핵심 구획: 주 냉각장치 10기 · 하부 탄두 운반 통로 · 주포신 내부 코어',
    lines: [
      '유라시아 연맹 강경파가 북방 빙하 지대에 건설한 초대형 고정식 전자기 레일건 포대. 본래 소행성 요격용으로 설계되었으나 대도시 타격용 다탄두 순항미사일 발사기로 개조되었다.',
      '포대 자체에는 지대공 미사일(SAM)이 없으며 저연사 대구경 대공포만 배치되어 있다. 막대한 발사 열을 식히기 위해 양현에 10기의 주 냉각 장치가 가동 중이며, 이 중 6기는 두꺼운 상부 장갑 커버 아래에 보호되어 있다.',
      '주 냉각 장치 10기가 모두 파괴되어도 하부 탄두 운반 통로 내부의 예비 냉각 장치로 버티지만, 와스프 편대 윙맨(W2)의 살신성인 정찰로 통로 경로가 밝혀진다. 예비 냉각 장치를 파괴하면 열을 배출하기 위해 거대한 주포신이 개방되며, 포신 안으로 직접 날아 들어가 중심 코어를 파괴할 수 있다.'
    ],
    weapons: [
      {
        slot: 'FORTRESS',
        label: '상부 커버 방호 냉각장치 10기 · 하부 탄두 운반 통로 · 개방형 주포신 코어',
        title: '샹들리에 포대 열관리 및 내부 구조',
        sub: '3단계 냉각 계통 무력화 및 포신 내부 돌입(Trench & Barrel Run)',
        lines: [
          '상부 커버가 씌워진 6기의 냉각 장치는 위에서 떨어지는 폭탄을 막아내므로, 저고도 수평 사격으로 측면 틈새를 노리거나 커버를 먼저 부숴야 한다.',
          '하부 탄두 운반 통로는 뒤쪽이 완전히 뚫려 있어 예비 냉각 장치를 부순 뒤 그대로 직진해 안전하게 이탈할 수 있으며, 이후 열리는 주포신 배럴은 대형 공격기(A-10C)나 실험기(X-40)도 거뜬히 날아 들어갈 수 있을 만큼 거대하다.'
        ]
      }
    ]
  }
];

SCENARIO[9] = {
  title: 'SP4. 얼어붙은 샹들리에',
  subtitle: '시각: 1730. 북방 빙하 해역 소행성 요격 포대 유적 — 최후의 레일건 요새 공략',
  intro: [
    ['나래이션', '시각: 1710. 전선 공중 지휘소 — 최종 타격 브리핑.'],
    ['래리 해링턴', '이게 진짜 마지막 출격이다, 스트레이. 유라시아 잔당의 최후 거점인 초대형 고정 레일건 포대 「샹들리에(Chandelier)」가 가동을 시작했다.'],
    ['로버트 반 데르소', '과거 소행성 요격용으로 지어졌던 거대 레일건에 다탄두 순항미사일 탄두를 장전해 우리 주요 도시로 발사하려는 속셈이다. 오늘 여기서 저 포대를 영원히 침묵시켜야 한다.'],
    ['박정현', '위성 사진을 분석했어! 다행히 샹들리에 포대 자체에는 지대공 미사일(SAM)이 전혀 없고, 연사력이 느린 대구경 대공포만 깔려 있어. 대신 우리가 부숴야 할 목표는 레일건의 열을 식히는 「주 냉각 장치 10개」야!'],
    ['제니 호킨스', '그런데 10개 중 6개는 두꺼운 「상부 보호 커버」가 지붕처럼 덮고 있어서 위에서 그냥 폭탄을 떨구면 막힌대! 고도를 낮춰서 옆구리로 미사일이나 기총을 꽂아 넣거나, 상부 커버부터 부숴버려야 해!'],
    ['래리 해링턴', '그리고 이번 작전을 위해 남쪽 후방에 특수 공중 보급선과 공중 정비반을 띄워 두었다. 남쪽 보급 라인을 통과하면 무장과 연료는 물론, 조종석 부상을 포함한 기체의 모든 파손 부위를 100% 완벽하게 수리받을 수 있다.'],
    ['앨런 터너', '차가운 얼음 바다 위의 샹들리에를 박살 내고 이 기나긴 전쟁에 마침표를 찍자고! 와스프 편대, 최후의 출격이다!!'],
  ],
  ingame: {
    start: [
      ['플라스크', '작전 공역 진입! 전방 22km 빙하 지대에 초대형 경사 레일건 요새 「샹들리에」 확인! 포대 전역에 대공포 24문이 밀집해 있지만 SAM은 없어! 남쪽 공중 재보급 라인에서는 기체 완전 수리도 지원돼!', 5.4],
      ['앨런 터너', '우선 포대 양현의 「주 냉각 장치(COOLING UNIT)」 10개를 모두 부숴버리자! 그중 6개는 상부 커버로 덮여 있으니 측면 저공에서 쏘거나 커버를 먼저 날려버려!', 5.0],
    ],
    staurosIntroCutscene: [
      ['샹들리에 발사실', '<< 레일건 가속 코일 충전 완료. 스타우로스 제1호 순항미사일 — 발사!! >>', 3.4],
      ['플라스크', '경고!! 샹들리에 초대형 경사 포신에서 스타우로스 다탄두 순항미사일이 사출됐어!! 엄청난 전자기 충격파야!!', 3.8],
      ['앨런 터너', '저 괴물 같은 포신이 한 발 더 쏘기 전에 끝내야 해! 전 편대, 샹들리에 냉각 장치 파괴에 화력을 집중해!!', 3.6],
    ],
    coverDeflect: [
      ['박정현', '스트레이! 그 냉각 장치는 상부 커버가 덮고 있어서 위쪽 공격이 막혔어! 고도를 낮춰 측면 수평으로 쏘거나 상부 커버를 먼저 파괴해!', 4.5],
    ],
    halfCooling: [
      ['플라스크', '주 냉각 장치 절반 파괴 확인! 포대 내부 온도가 급상승하고 있어! 남은 냉각 장치도 마저 끝장내!', 4.5],
    ],
    w2TrenchCutscene: [
      ['플라스크', '주 냉각 장치 10개 전멸 확인!! …어? 잠깐만, 포대 전역에서 증기가 치솟는데도 발사 시퀀스가 멈추질 않아! 어딘가에 숨겨진 예비 냉각 계통이 작동하고 있어!', 5.4],
      ['박정현 (W2)', '<< 스트레이, 플라스크! 거대한 사선 지지대 아래 정면 중앙에 「하부 탄두 운반 통로(Warhead Trench)」 입구가 열려 있어! 내가 저공으로 들어가서 내부 열원을 확인해 볼게! >>', 5.6],
      ['앨런 터너', '<< 안 돼, W2!! 저 좁고 긴 통로 안으로 혼자 들어가면 내부 대공포에 집중 포화를 맞는다고 — 당장 기수를 돌려!! >>', 4.4],
      ['박정현 (W2)', '<< 천장 빔 사이로 돌파 중… 탄막이 거세지만 아직 버틸 수 있어! …찾았다!! 통로 중앙 내부에 거대한 「예비 냉각 장치(BACK-UP C.UNIT)」 확인! 좌표 데이터링크 전송 완료!! >>', 5.8],
      ['박정현 (W2)', '<< 이 통로, 뒤쪽 출구가 완전히 뚫려 있어서 그대로 직진 탈출이 가능해! 스트레이, 나머지는 부탁— 크아아악!! 엔진 피격!! 비상 탈출한다!! >>', 4.6],
      ['앨런 터너', '<< W2가 탈출했어!! 저 녀석이 목숨을 걸고 뚫어 놓은 길이야! 스트레이, 남쪽 하부 통로 입구 [ENTRY]로 진입해 「예비 냉각 장치」를 박살 내고 반대편 출구로 빠져나와!! >>', 4.8],
    ],
    backupDestroyed: [
      ['플라스크', '예비 냉각 장치 완전 파괴 확인!! 통로 뒤쪽 출구로 그대로 직진해서 빠져나와, 스트레이!!', 4.5],
      ['제니 호킨스', '봐봐!! 냉각 계통이 완전히 죽어버리니까 과열된 가스를 빼내려고 샹들리에의 거대한 경사 「주포신 배럴(MAIN BARREL)」 포구 게이트가 활짝 열렸어!!', 5.0],
      ['앨런 터너', '높이 1km까지 치솟은 거대 포신 구경이 엄청나게 넓어! 스트레이, 남쪽 상공의 열린 포구 [ENTRY]에 정렬해서 13도 하강 각도로 포신 안으로 날아 들어가 「중심 코어(CORE)」를 쏴버려!!', 5.6],
    ],
    coreDestroyed: [
      ['플라스크', '샹들리에 주포신 내부 코어 완파 확인!! 3.8km 주포신 전체에서 초대형 유폭이 시작됐어! 당장 포신 밖으로 빠져나와!!', 4.8],
      ['앨런 터너', '해냈어…! 저 거대한 샹들리에가 하늘을 수놓으며 무너져 내리고 있어! W2가 열어준 길로 네가 마침내 종지부를 찍었어, 스트레이!!', 5.2],
    ],
  },
  outro: [
    ['래리 해링턴', '초대형 레일건 포대 샹들리에의 완전 붕괴를 확인했다. 이제 유라시아 잔당에게 남은 전략 무기는 단 하나도 없다.'],
    ['앨런 터너', '하부 통로로 뛰어들어 길을 찾아낸 2번기 동료도 비상 탈출 비콘이 잡혔어. 구조 헬기가 지금 구출하러 가고 있대! 모두가 살아남았어, 스트레이!'],
    ['제니 호킨스', '얼어붙은 샹들리에가 무너지는 불꽃이 마치 축포 같았어. 진짜로 길고 긴 싸움이 끝났네!'],
    ['앨런 터너', '자, 우리의 나침반! 이제 따뜻한 기지로 돌아가서 다 같이 축배를 들자고!'],
  ],
};


// =====================================================================
// 실습형 전술 훈련장 (INTERACTIVE TACTICAL TRAINING COURSES)
// - 각 정규 미션 클리어 시 다음 미션 대비 실습 코스 해금 (히든 .5 미션은 제외)
// - 스텔스기 최초 해금 시 [스텔스 특별 훈련] 해금 및 즉시 진입 지원
// - 대함 미사일 훈련(T3): 1발 단독 사격(CIWS 확정 요격) vs 2발 연속 살보(방공망 돌파 격침)를
//   미사일 추적 카메라로 직접 관찰하며, 발사 즉시 플레이어 기체는 무적 판정 및 고도 10,000m로 자동 안전 이동!
// =====================================================================
const TRAINING_CLEARS_KEY = 'fs_training_clears_v1';
let TRAINING_CLEARS = {};
try {
  const _tcRaw = localStorage.getItem(TRAINING_CLEARS_KEY);
  if (_tcRaw) TRAINING_CLEARS = JSON.parse(_tcRaw) || {};
} catch (e) { TRAINING_CLEARS = {}; }
function markTrainingCourseCleared(courseKey) {
  if (!courseKey) return;
  TRAINING_CLEARS[courseKey] = true;
  try { localStorage.setItem(TRAINING_CLEARS_KEY, JSON.stringify(TRAINING_CLEARS)); } catch (e) {}
}
function isTrainingCourseCleared(courseKey) {
  return !!(courseKey && TRAINING_CLEARS[courseKey]);
}

const TRAINING_COURSES = [
  {
    key: 'T0_BFM_ENERGY',
    num: 0,
    code: '0A',
    isBfmCourse: true,
    bfmCategory: 'ENERGY',
    title: 'BFM 0A. 에너지 관리 · 방향 전환 기초 (4종)',
    sub: '최초 개방 · 언로딩 / 임멜만 / 스플릿-S / 피치백 실습 (직접 수행 필수)',
    unlockCheck: () => true,
    defaultAc: 'f16',
    steps: [
      {
        id: 'BFM_UNLOADING',
        title: '[1/4] 언로딩 가속 이탈 (Unloading / Extension)',
        desc: '저속(165m/s) 상태입니다! 기수를 수평~완강하로 낮춰 하중을 0~1.4G로 풀고 애프터버너(Z/Space)로 직선 가속하여 속도 +95m/s 이상과 표적기 이탈 거리 +700m를 확보하십시오.',
        guideText: '수평~완강하 0~1.4G 유지 + 풀 애프터버너 직선 가속',
      },
      {
        id: 'BFM_IMMELMANN',
        title: '[2/4] 임멜만 턴 (Immelmann Turn)',
        desc: '고속(295m/s) 진입 상태! 기수를 당겨 +55° 이상 반루프 상승 → 고도 +550m 이상 및 배면(|롤|>125°) 통과 → 정점에서 반롤 수평 회복하며 방향을 145° 이상 반전하십시오.',
        guideText: 'Phase 1: +55° 수직 반루프 상승 → Phase 2: 배면 통과 → Phase 3: 수평 롤 회복',
      },
      {
        id: 'BFM_SPLIT_S',
        title: '[3/4] 스플릿-S (Split-S)',
        desc: '고고도(5,800m) 순항 중! 먼저 180° 배면 롤(|롤|>130°)한 뒤 스틱을 당겨 -45° 이하 반루프 급강하(고도 -500m+) → 수평 회복하며 방향을 145° 이상 반전하고 가속하십시오.',
        guideText: 'Phase 1: 180° 배면 롤 → Phase 2: -45° 급강하 풀업 → Phase 3: 수평 회복',
      },
      {
        id: 'BFM_PITCHBACK',
        title: '[4/4] 피치백 / 샹델 (Pitchback / Chandelle)',
        desc: '고속(285m/s) 상태! 뱅크 35°~78°와 피치 +20° 이상의 경사 상승 선회를 유지하며 고도 +450m 이상 획득과 동시에 기수 방향을 155° 이상 전환하십시오.',
        guideText: '좌/우 뱅크 35°~78° + 피치 +20° 이상 경사 상승 180° 선회',
      },
    ],
  },
  {
    key: 'T0_BFM_OFFENSE',
    num: 0,
    code: '0B',
    isBfmCourse: true,
    bfmCategory: 'OFFENSE',
    title: 'BFM 0B. 공격 기동 · 6시 점유 실습 (4종)',
    sub: '최초 개방 · 하이 요요 / 로우 요요 / 래그 롤 / 슬라이스백 실습 (직접 수행 필수)',
    unlockCheck: () => true,
    defaultAc: 'f16',
    steps: [
      {
        id: 'BFM_HIGH_YOYO',
        title: '[1/4] 하이 요요 (High Yo-Yo)',
        desc: '표적기에 너무 빠르게 접근 중입니다! 선회 외측 상방으로 상승해 표적기보다 고도 +280m 이상 확보한 뒤, 표적기 6시로 재하강하며 기수를 표적기 25° 이내로 1초간 정렬하십시오.',
        guideText: 'Phase 1: 표적기 대비 +280m 상방 상승 → Phase 2: 6시 재하강 조준 정렬',
      },
      {
        id: 'BFM_LOW_YOYO',
        title: '[2/4] 로우 요요 (Low Yo-Yo)',
        desc: '표적기 외측 후방 2.3km에서 에너지가 부족합니다! 선회 내측 하방으로 표적기보다 -220m 이상 강하 컷인(+45m/s 가속)한 뒤 거리 1.4km 이내·조준각 28° 이내로 접근하십시오.',
        guideText: 'Phase 1: 내측 -220m 강하 가속 → Phase 2: 거리 1.4km 이내 6시 진입',
      },
      {
        id: 'BFM_LAG_ROLL',
        title: '[3/4] 래그 디스플레이스먼트 롤 (Lag Roll)',
        desc: '오버슈트 직전 고속 추격 상태! 표적기 전방으로 추월하지 말고 선회 외측 상방으로 290° 이상 배럴 롤 회전하여 전진 거리를 소모한 뒤 표적기 후방 35° 이내로 복귀하십시오.',
        guideText: '오버슈트 금지 · 외측 상방 290°+ 배럴 롤 후 표적기 6시 재정렬',
      },
      {
        id: 'BFM_SLICEBACK',
        title: '[4/4] 슬라이스백 (Sliceback)',
        desc: '상공(5,500m)에서 하방 표적기와 반대 방향 교차 중! 뱅크 105°~160° 과뱅크 경사 하강 선회로 고도 -400m 이상 강하 + 150°+ 방향 전환하여 하방 표적기 35° 이내로 조준하십시오.',
        guideText: '105°~160° 과뱅크 하강 선회 → 150°+ 반전 & 하방 표적기 조준',
      },
    ],
  },
  {
    key: 'T0_BFM_DEFENSE',
    num: 0,
    code: '0C',
    isBfmCourse: true,
    bfmCategory: 'DEFENSE',
    title: 'BFM 0C. 방어 기동 · 오버슈트 역전 실습 (4종)',
    sub: '최초 개방 · 브레이크 턴 / 방어 배럴 롤 / 시저스 / 방어 나선 강하 실습',
    unlockCheck: () => true,
    defaultAc: 'f16',
    steps: [
      {
        id: 'BFM_BREAK_TURN',
        title: '[1/4] 브레이크 턴 (Break Turn)',
        desc: '추격기가 후방 950m에서 접근 중! 위협 방향을 향해 즉시 4.8G 이상 최대 급선회에 돌입해 1.8초 이상 고G를 유지하며 기수를 95° 이상 급전환해 사격선을 깨십시오.',
        guideText: '즉시 90° 뱅크 + 4.8G 이상 1.8초 유지 & 기수 95°+ 급전환',
      },
      {
        id: 'BFM_BARREL_ROLL_DEF',
        title: '[2/4] 방어형 고G 배럴 롤 (High-G Barrel Roll)',
        desc: '고속 추격기가 6시로 돌진 중! 스로틀을 줄이고(Shift/B) 피치업(+15°+)과 3.2G+ 하중을 유지한 채 연속 300° 이상 배럴 롤을 수행해 속도 -60m/s 이상 급감속하십시오.',
        guideText: '감속(Shift/B) + 피치업(+15°+) + 3.2G+ 연속 300° 배럴 롤',
      },
      {
        id: 'BFM_SCISSORS',
        title: '[3/4] 플랫 / 롤링 시저스 (Flat & Rolling Scissors)',
        desc: '근접 교차 상태! 스로틀을 줄여 감속하면서 3.5G 이상 고G로 좌(-45° 이하) ↔ 우(+45° 이상) 급선회 방향 반전을 연속 2회 이상 수행해 추격기를 전방으로 흘려보내십시오.',
        guideText: '감속 유지 + 3.5G 이상 좌↔우 뱅크 급반전 2회 이상 연속 수행',
      },
      {
        id: 'BFM_DEFENSIVE_SPIRAL',
        title: '[4/4] 방어 나선 강하 (Defensive Spiral)',
        desc: '고고도(6,000m) 후방 추격 상태! 스로틀 감속·브레이크와 함께 피치 -25° 이하 급강하 + 3.5G+ 연속 나선 회전으로 누적 선회 270°+ 및 고도 -700m 이상 강하하십시오.',
        guideText: '감속 + 피치 -25° 이하 급강하 + 3.5G+ 연속 270° 나선 회전',
      },
    ],
  },
  {
    key: 'T2_AG_SEAD',
    num: 1,
    title: '훈련 1. 공대지 정밀 타격 & 대레이더(SEAD) 실습',
    sub: '해금 조건: 미션 1 클리어 (미션 2 스크램블 대비)',
    unlockCheck: () => !!(typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS.m1),
    nextForMission: 1,
    targetMission: 2,
    defaultAc: 'f15',
    steps: [
      { id: 'BOMB',  title: '[1/3] 자유낙하 폭탄(CCIP) 투하', desc: '5번 키(Mk 84 폭탄)를 선택하고 전방 지상 표적에 HUD의 CCIP 탄착 십자선(+)을 맞춘 뒤 발사하여 파괴하십시오.' },
      { id: 'AGM',   title: '[2/3] 공대지 유도미사일(AGM-65) 사격', desc: '6번 키(AGM-65 매버릭)를 선택하고 전방 20km 이내의 두 번째 지상 표적을 조준(필요 시 Alt 자유시점)하여 발사·파괴하십시오.' },
      { id: 'SEAD',  title: '[3/3] 대레이더 미사일(Kh-31P) 역추적', desc: '적 SAM 포대가 당신을 락온(STT 경보) 중입니다! 6번 키(Kh-31P 대레이더 미사일)로 전파 발신원을 역추적 발사하여 파괴하십시오.' },
    ],
  },
  {
    key: 'T3_ASHM_FLEET',
    num: 2,
    title: '훈련 2. 대함 미사일(1발 vs 2발 살보) & SM-2ER 회피',
    sub: '해금 조건: 미션 2 클리어 (미션 3 고래 사냥 작전 대비)',
    unlockCheck: () => !!(typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS.m2),
    nextForMission: 2,
    targetMission: 3,
    defaultAc: 'f18',
    steps: [
      { id: 'ASHM_SINGLE', title: '[1/3] 대함 미사일 1발 단독 사격 (미사일 시점 관찰)', desc: 'M키로 전술 지도를 열어 북쪽 적 구축함 위치에 좌클릭으로 핑을 찍고(다시 M키로 닫기), 9번 키(AGM-84 하푼)를 1발만 발사해 보십시오. (발사 즉시 내 기체는 무적 + 고도 10,000m로 안전 이동하며 미사일 카메라로 전환됩니다)' },
      { id: 'ASHM_SALVO',  title: '[2/3] 대함 미사일 2발 연속 살보 사격 (CIWS 포화 돌파)', desc: '단독 1발은 CIWS 탄막에 요격당했습니다! 이번에는 9번 대함 미사일을 2발 연속으로 발사하여 적 구축함의 방공망을 포화 돌파하십시오!' },
      { id: 'SM2_EVADE',   title: '[3/3] 장거리 함대공 미사일(SM-2ER) 회피', desc: '적 방공순양함이 장거리 함대공 미사일(SM-2ER)을 발사했습니다! 고도를 해수면 가까이 낮추거나 미사일을 RWR 3시/9시(90° 노칭)에 두고 F키(채프)를 뿌려 회피하십시오.' },
    ],
  },
  {
    key: 'T4_MULTI_BVR',
    num: 3,
    title: '훈련 3. 다중 표적 동시 교전(TWS / Multi-STT) 실습',
    sub: '해금 조건: 미션 3 클리어 (미션 4 비상 탈출 대비)',
    unlockCheck: () => !!(typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS.m3),
    nextForMission: 3,
    targetMission: 4,
    defaultAc: 'f18',
    steps: [
      { id: 'MULTI_LOCK', title: '[1/2] 다중 표적 TWS / 일괄 STT 등록', desc: '전방에 4기의 표적기가 산개해 있습니다. T키로 표적을 순환하며 R키를 눌러 2기 이상을 TWS 추적에 올리거나, Ctrl+R로 시야 내 표적을 일괄 다중 STT 락온하십시오.' },
      { id: 'MULTI_FIRE', title: '[2/2] 다중 표적 연속 사격 및 격추', desc: '2번 무장(AIM-120 암람)으로 각 표적에 미사일을 나누어 발사(T키 전환 → 발사)하여 4기를 모두 격추하십시오!' },
    ],
  },
  {
    key: 'T5_CANYON_BOMB',
    num: 4,
    title: '훈련 4. 협곡 고도제한 유지 & 아군 오폭 방지 정밀 타격',
    sub: '해금 조건: 미션 4 클리어 (미션 5 하늘의 영웅 대비)',
    unlockCheck: () => !!(typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS.m4),
    nextForMission: 4,
    targetMission: 5,
    defaultAc: 'f18',
    steps: [
      { id: 'CANYON_FLY', title: '[1/2] 협곡 제한고도(AGL 700m) 이하 돌파', desc: '협곡 바닥 기준 AGL 700m(고도 760m)를 넘기지 않고 전방 6km 지점의 타격 분지까지 초저공으로 돌파하십시오. (고도 초과 시 요격 경보가 울립니다)' },
      { id: 'PREC_STRIKE', title: '[2/2] 아군 기갑 오폭 없이 목표 사일로 정밀 파괴', desc: '사일로 바로 앞쪽에 아군 전차 대형(FRIENDLY)이 포진해 있습니다! 아군 전차를 단 1대도 오폭하지 않고 목표 사일로만 정밀 폭격하여 파괴하십시오.' },
    ],
  },
  {
    key: 'TS_STEALTH',
    num: 5,
    title: '특별 훈련. 스텔스 침투 · 무장창 개방 노출 & IRST 교전',
    sub: '해금 조건: 스텔스기(F-35C / F-22A / Su-57) 해금 시 개방',
    unlockCheck: () => !!(typeof UNLOCKS !== 'undefined' && (UNLOCKS.f35c || UNLOCKS.f22 || UNLOCKS.su57)),
    isStealthCourse: true,
    defaultAc: 'f22',
    steps: [
      { id: 'STEALTH_APPROACH', title: '[1/3] 스텔스 은폐 접근 체감', desc: '일반 전투기는 25km 밖에서 SAM에 락온당하지만, 현재 탑승한 스텔스기는 적 SAM 포대 8km 앞까지 접근해도 레이더가 전혀 반응하지 않습니다. 전방 SAM 포대 12km 이내로 접근하십시오.' },
      { id: 'BAY_EXPOSE',       title: '[2/3] 무장창 개방(2.0초 노출) 및 자동 스텔스 복귀', desc: '5번 무장(GBU-39 SDB)을 1발 발사하십시오. 발사 순간 무장창이 열려 2.0초간 스텔스가 해제되고 적 SAM이 락온을 걸지만, 2초 뒤 무장창이 닫히면 적 락온과 날아오던 SAM 유도가 즉시 무력화됩니다!' },
      { id: 'IRST_HUNT',        title: '[3/3] IRST 열상 추적 모드로 적 스텔스기 격추', desc: '전방에 적 스텔스기(Su-57)가 나타났습니다! 레이더로는 락온할 수 없으니 I키(또는 O키)를 눌러 센서를 [IRST]로 전환한 뒤, 열원을 추적(R키)하여 공대공 미사일로 격추하십시오!' },
    ],
  },
];

function isAnyStealthFighterUnlocked() {
  return !!(typeof UNLOCKS !== 'undefined' && (UNLOCKS.f35c || UNLOCKS.f22 || UNLOCKS.su57));
}

function getUnlockedTrainingAfterMission(W) {
  if (!W || W.over !== 'CLEAR') return null;
  if (W.unlocked && ['f35c', 'f22', 'su57'].includes(W.unlocked)) {
    return TRAINING_COURSES.find((c) => c.key === 'TS_STEALTH') || null;
  }
  if ([1, 2, 3, 4].includes(W.mission)) {
    return TRAINING_COURSES.find((c) => c.nextForMission === W.mission) || null;
  }
  return null;
}


AC_FLAVOR.ac130 = [
  '대형 전술 수송기 C-130J의 기체를 개조하여 대구경 중화기를 집중 탑재한 하늘의 전함(중무장 화력지원 건십).',
  '기체 내부에 105mm M102 곡사포(50발 · 12초 장전), 40mm L/60 보포스 기관포(1,200발 · 5발 클립식 · 5초 장전), 20mm M61 고폭기관포(2,500발 · 풀 연사 범위피해)를 탑재하여 지상의 적 진지와 기갑 부대는 물론 공중 표적까지 고폭 화망으로 초토화한다.',
  '전방위(360°) DIRCM 레이저 방어체계, 전방위 MAWS 미사일 접근 경보장치, AN/ALQ-131 상시 전자전 재머, 그리고 일반 전투기보다 5배 빠른 2초 쿨타임의 대용량 기만체(150발)를 갖추고 있다.',
  '특히 사격 중이거나 포수 조준 모드(+키)일 때는 AI 부조종사가 기체 조종 권한을 자동 인계받아, IR 미사일 접근 시 전방위 DIRCM과 플레어·회피기동을, 레이더 미사일 접근 시 즉각적인 90도 노칭(빔 기동)과 채프·회피기동을 자동으로 수행한다.',
  '공식 명칭은 「고스트라이더(유령 기수)」.'
];
AC_FLAVOR.rafale_f5 = [
  '프랑스 항공우주군의 차세대 네트워크 중심전을 위해 개발된 라팔 계열의 최종 진화형 스탠다드.',
  '개량형 RBE2 XG AESA 레이더로 동시 정밀 추적(Multi-STT) 능력이 4기로 확장되었으며, SPECTRA 통합 방어체계에 전방위 적외선 미사일 접근 경보장치(MAWS)가 통합되었다.',
  '공대지·대함 타격 능력이 비약적으로 확장되어, 로켓 부스터가 결합된 Mk 84 2,000파운드급 정밀유도폭탄 「AASM Hammer 1000」, 장거리 스텔스 순항미사일 「SCALP-EG」, 그리고 초저공 시스키밍 및 종말 회피기동이 강화된 「AM39 Exocet Block 2 Mod 2」 대함미사일을 대량 운용한다.'
];
if (typeof WPN_FLAVOR !== 'undefined') {
  WPN_FLAVOR['105mm M102'] = {
    title: '105mm M102 Howitzer [HE / HEAT 탄종 전환] (AC-130J)',
    sub: '대구경 항공 곡사포 (50발 · 12초 장전 · [2번 재입력/U키]로 고폭탄(HE) ↔ 대전차고폭탄(HEAT) 전환)',
    lines: [
      '육군 포병용 105mm M102 곡사포를 건십 좌현에 탑재한 대구경 주포로, 표적의 장갑 특성에 맞춰 두 가지 탄종을 실시간 전환하여 사격할 수 있다.',
      '• [M1 고폭탄 (HE)]: 직격 피해(320)는 낮으나 폭발 반경이 98m로 매우 넓고 광역 피해(450)가 높다. SAM·대공포·보급차량 등 경장갑 표적에 +40% 추가 피해를 입히지만, 함선·전차·강화벙커 등 중장갑 표적에는 장갑에 막혀 피해가 65% 감쇄된다.',
      '• [M67 대전차고폭탄 (HEAT)]: 폭발 반경(22m)과 광역 피해(140)가 대폭 줄어드는 대신 성형작약 메탈제트로 960의 강력한 직격 관통력을 발휘한다. 함선·중전차·강화벙커·보스 장갑 부위에 +35% 추가 피해를 입히며, 반대로 산개한 경장갑 방공진지에는 효율이 50% 감소한다.'
    ]
  };
  WPN_FLAVOR['40mm L/60'] = {
    title: '40mm L/60 Bofors Cannon',
    sub: '중구경 클립식 고폭 기관포 · 1,200발 · 5발 클립 · 반경 34m 범위피해',
    lines: [
      'AC-130 건십 좌현 포문에 장착되어 중·근거리 화력지원의 허리를 담당하는 40mm 중구경 클립식 고폭 기관포.',
      '5발 클립 급탄 방식으로 5발을 빠르게 연속 투사한 뒤 5초간 다음 클립을 장전하며, 착탄 지점 반경 34m에 강력한 고폭 파편 피해를 가해 이동 차량과 방공 진지를 제압한다.',
      '105mm 곡사포의 긴 재장전 공백을 메우면서도 20mm 발칸보다 넓은 살상 반경과 관통력을 제공해 기갑·야전 진지 혼합 구역 정리에 탁월하다.',
      '별칭은 개발사인 스웨덴 병기창 이름에서 유래한 「보포스(Bofors)」.'
    ]
  };
  WPN_FLAVOR['20mm M61 HE'] = {
    title: '20mm M61A1 Vulcan HEI',
    sub: '6연장 고속 고폭소이 기관포 · 2,500발 · 연속 풀연사 · 반경 20m',
    lines: [
      'AC-130 건십 좌현에 장착되어 2,500발 대용량 탄약고와 직결된 20mm 6연장 개틀링 기관포.',
      '장전 끊김 없이 지속적인 풀 연사가 가능하며, 전 탄종이 고폭소이탄으로 구성되어 직격 피해와 함께 착탄지 반경 20m에 밀집된 연속 폭발 탄막을 형성한다.',
      '산개한 대공포 진지와 보급 차량, 경장갑 표적 무리를 빗자루로 쓸어내듯 소탕할 때 가장 높은 탄약 효율을 발휘한다.',
      '별칭은 원형과 같은 「발칸(불카누스)」.'
    ]
  };
  WPN_FLAVOR['AASM'] = {
    title: 'AASM Hammer 1000',
    sub: '로켓 부스터 결합 대구경 정밀유도폭탄 · 최대 사거리 35km · 다중 GPS·열상 타격',
    lines: [
      '2,000파운드급 Mk 84 항공폭탄에 전방 INS·GPS·열영상 유도 키트와 후방 고체 로켓 부스터를 결합한 프랑스 사프란사의 모듈형 공대지 무장.',
      '자유낙하식 JDAM과 달리 자체 로켓 추진력으로 상승 가속을 얻어 저고도 침투 상태에서도 최대 35km 밖의 다중 표적을 동시 정밀 타격할 수 있다.',
      'M키 전술 지도에서 최대 4개의 목표 좌표를 지정해 일제 투하하거나 전방 표적에 즉시 스냅 투하할 수 있어, 라팔 F5의 종심 정밀타격 핵심 무장으로 활약한다.',
      '별칭은 강력한 타격력에서 유래한 「해머(Hammer)」.'
    ]
  };
  WPN_FLAVOR['SCALP-EG'] = {
    title: 'MBDA SCALP-EG',
    sub: '장거리 스텔스 지형추적 순항미사일 · TERCOM 초저공 침투 · 종말 3D 회피',
    lines: [
      '프랑스와 영국이 공동 개발해 라팔과 유로파이터에 탑재하는 유럽 주력 장거리 저피탐 공대지 순항미사일.',
      '적 방공망 사거리 밖에서 발사된 뒤 산악과 능선을 스치듯 비행하는 초저공 지형추적 비행으로 침투하며, 스텔스 각진 동체로 적 방공 레이더의 탐지 거리를 대폭 억제한다.',
      '목표 근접 종말 단계에서는 적 CIWS의 탄도 예측을 무력화하는 3차원 불규칙 회피 기동을 펼친 뒤 BROACH 이중 관통 탄두로 강화 벙커와 전략 시설을 궤멸시킨다.',
      '영국군 제식 별칭은 폭풍의 그림자를 뜻하는 「스톰 섀도우(Storm Shadow)」.'
    ]
  };
  WPN_FLAVOR['AM39 Exocet'] = {
    title: 'MBDA AM39 Exocet',
    sub: '고체로켓 초저공 직격 공대함 유도미사일 · 마하 0.93 · 해수면 9m 시스키밍',
    lines: [
      '포클랜드 전쟁을 계기로 현대 해전의 판도를 뒤바꾼 프랑스제 고체로켓 추진 공대함 유도미사일.',
      '터보젯 방식의 하푼·Kh-35와 달리 고체로켓 추진으로 발사 직후 빠르게 마하 0.93까지 가속하며, 팝업 없이 해수면 위 9m 초저공 시스키밍으로 적함 레이더 수평선 아래로 은밀히 파고든다.',
      '종말 단계에서 능동 레이더 시커로 함선을 포착해 S자 회피 기동과 함께 수선부를 직격하며, M키 전술 지도 지정 좌표를 향해 중장거리에서 안전하게 발사할 수 있다.',
      '별칭은 프랑스어로 날치를 뜻하는 「엑조세(Exocet)」.'
    ]
  };
}


// =====================================================================
// 미션 10: 강철의 폭풍 (OPERATION IRON RAIN) — 공중 적기 0기, 대규모 지상 기갑·방공·요새 군단 총력 섬멸전
// - 순수 공격기(A-10C, AC-130J, Su-24M, Su-34, Tu-22M3)와 공대지 무장(CBU-87, 105mm HE/HEAT, AGM-65, 폭탄, SDB/JDAM)이 진가를 발휘하는 지상 타격 전용 미션!
// - 타겟 구성(총 68기 대규모 지상 표적, 공중 적기 0기):
//   * [중장갑(HEAVY) — 105mm HEAT +35% 추뎀 / 105mm HE -65% 감쇄]: T-90M 중전차(MBT) 24대, 강화 지휘벙커(BUNKER) 6동
//   * [경장갑(LIGHT) — 105mm HE +40% 추뎀 / 105mm HEAT -50% 감쇄]: 야전 SAM 포대 8기, 대공포(AAG) 18문, 탄약·연료 보급트럭(TRUCK) 12대
// =====================================================================
const MISSION10_GROUND = {
  startAirPos: [0, 1450, -3500],
  resupplyLineZ: -4500,
  resupplyHalfX: 22000,
  resupplyCooldown: 12,
  sectors: [
    // 1구역 (전방 10km): 선봉 기갑대대 & 야전 방공진지 (전차 8 + 장갑트럭 4 + SAM 2 + AAG 4 = 18기)
    {
      name: 'ALPHA SECTOR (선봉 기갑대대)',
      cx: -1400, cz: 10500,
      mbts: [[-180, -140], [-60, -140], [60, -140], [180, -140], [-140, 80], [-40, 80], [60, 80], [160, 80]],
      bunkers: [[0, 220]],
      sams: [[-260, 0], [260, 0]],
      aags: [[-220, -180], [220, -180], [-220, 180], [220, 180]],
      trucks: [[-90, 260], [-30, 260], [30, 260], [90, 260]],
    },
    // 2구역 (전방 14.5km 우측): 중앙 병참·보급 집결지 & 방공망 (보급트럭 8 + 벙커 2 + 전차 4 + SAM 2 + AAG 6 = 22기)
    {
      name: 'BRAVO SECTOR (병참 보급기지)',
      cx: 2200, cz: 14500,
      mbts: [[-200, -150], [200, -150], [-200, 150], [200, 150]],
      bunkers: [[-110, 0], [110, 0]],
      sams: [[0, -240], [0, 240]],
      aags: [[-280, -120], [-280, 120], [280, -120], [280, 120], [-90, -200], [90, 200]],
      trucks: [[-60, -80], [0, -80], [60, -80], [120, -80], [-60, 80], [0, 80], [60, 80], [120, 80]],
    },
    // 3구역 (전방 19km 중앙): 주력 중전차 사단 & 사령부 요새 (중전차 12 + 강화벙커 3 + SAM 4 + AAG 8 = 27기)
    {
      name: 'OMEGA SECTOR (주력 기갑사단 & 사령부 요새)',
      cx: -400, cz: 19200,
      mbts: [
        [-320, -220], [-190, -220], [-60, -220], [70, -220], [200, -220], [330, -220],
        [-280, 40],   [-160, 40],   [-40, 40],   [80, 40],   [200, 40],   [320, 40]
      ],
      bunkers: [[-220, 240], [0, 260], [220, 240]],
      sams: [[-380, -80], [380, -80], [-180, 340], [180, 340]],
      aags: [[-420, -240], [420, -240], [-420, 120], [420, 120], [-260, -100], [260, -100], [-110, 180], [110, 180]],
      trucks: [],
    },
  ],
};

// 미션 10 전용 로드아웃: 공중 적기가 전혀 없으므로 공대공 미사일을 빼거나 최소화하고, 순수 공격기들의 폭장량(CBU-87, AGM-65, 폭탄, Kh-59/29)을 대폭 증량!
function getMission10Loadouts(ac) {
  if (!ac) return [{ aim120: 0, aim7: 0, aim9: 2 }];
  const k = ac.key;
  if (k === 'ac130') return AC130_LOADOUTS;
  if (k === 'a10') {
    return [
      { aim9: 0, aim120: 0, aim7: 0, bomb: 'cbu87', bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2], agm: 6 },
      { aim9: 0, aim120: 0, aim7: 0, bomb: 'mk84',  bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 6 },
    ];
  }
  if (k === 'su24') {
    return [
      { aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2], kh59: 4 },
      { aim9: 0, aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 3, bombArms: [0.6, 0.6, 0.2], kh59: 4 },
    ];
  }
  if (k === 'su34') {
    return [
      { aim9: 0, aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 3, bombArms: [0.6, 0.6, 0.2], kh59: 4, agm: 4, agmKind: 'kab500' },
      { aim9: 0, aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], kh29: 4 },
    ];
  }
  if (k === 'tu22') {
    return [
      { aim9: 0, aim120: 0, aim7: 0, kh47: 4, bomb: 'fab1500', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2] },
    ];
  }
  return ac.loadouts2 || ac.loadouts3 || ac.loadouts;
}

MISSION_CLEARS.m10 = false;

SCENARIO[10] = {
  title: '특별 작전. 강철의 폭풍',
  subtitle: '시각: 1510. 동부 평원 전선 — 적 기갑사단 및 병참·방공군단 총력 섬멸전 (공중 적기 없음)',
  intro: [
    ['나래이션', '시각: 1500. 태평양 조약기구군 전방 합동작전본부'],
    ['래리 해링턴', '이번 작전 구역의 제공권은 우리 전투기 비행단이 완전히 장악했다. 적 공군기는 단 한 대도 뜨지 못한다.'],
    ['에리카 롬멜', '문제는 지상에 남아 있는 유라시아군의 대규모 기갑사단과 요새화된 방공 진지들이야. 중전차 20여 대와 강화 벙커, 수십 문의 야전 방공포대가 평원 3개 섹터에 촘촘히 박혀 있지.'],
    ['앨런 터너', '공중의 방해꾼이 하나도 없다면, 그야말로 공격기와 건십을 위한 최고의 사냥터군요!'],
    ['래리 해링턴', '맞다. 특히 AC-130J 건십의 105mm 곡사포를 운용한다면 표적에 맞춰 탄종을 현명하게 골라라. 밀집한 SAM·대공포·보급트럭 같은 경장갑 표적에는 반경이 넓은 고폭탄(HE)이 추가 피해를 주지만, 두꺼운 복합장갑을 두른 T-90M 중전차나 강화 콘크리트 벙커는 대전차고폭탄(HEAT)으로 직격해야 장갑을 뚫고 추가 피해를 입힐 수 있다.'],
    ['제니 호킨스', 'A-10C의 CBU-87 클러스터 확산탄이나 GAU-8 30mm 어벤저 기관포, Su-34의 대형 폭탄으로 쓸어버리기에도 딱 좋겠어!'],
    ['앨런 터너', '좋아, 지상의 적 기갑군단에 강철의 비를 내려주자고! 전원 출격!'],
  ],
  ingame: {
    start: [
      ['플라스크', '작전 구역 상공 진입! 적 공중 전력은 0기, 지상에 총 67기의 적 기갑·방공·벙커 표적이 3개 섹터(알파·브라보·오메가)에 포진해 있어!', 5.0],
      ['앨런 터너', '기억해, 스트레이! 경장갑(SAM·대공포·보급트럭)은 고폭탄(HE)이나 클러스터 폭탄에 취약하고, 중장갑(중전차·강화벙커)은 대전차고폭탄(HEAT)이나 매버릭·대구경 직격탄에 취약해!', 5.2],
      ['에리카 롬멜', '하늘에서 적 기갑사단과 방공망을 싹 청소해 줘! 탄약이 떨어지면 기지 활주로에 착륙하거나 남쪽 재보급 라인을 통과해 언제든 재보급할 수 있어!', 4.8],
    ],
    firstGroundKill: [
      ['에리카 롬멜', '좋은 타격이야! 적 선봉 기갑대대가 혼란에 빠졌어! 그 기세로 밀어붙여!', 3.8],
    ],
    halfGroundKill: [
      ['플라스크', '적 지상 군단 전력의 절반 이상이 궤멸됐어! 남은 중전차와 사령부 벙커까지 남김없이 소탕해!', 4.2],
    ],
  },
  outro: [
    ['플라스크', '작전 구역 내 모든 적 기갑사단, 방공망, 지휘 벙커 완전 소멸 확인!'],
    ['에리카 롬멜', '세상에, 지상의 기갑 연대 하나를 항공 화력만으로 통째로 지워버리다니… 육군을 대표해서 감사를 표하지, 스트레이!'],
    ['래리 해링턴', '표적의 장갑 특성에 맞춘 완벽한 화력 투사였다. 귀환하도록!'],
  ],
};

ENEMY_ENCYCLOPEDIA[10] = [
  {
    clearKey: 'm10',
    name: '유라시아 독립 기갑사단 & 요새 방공군단',
    unit: '유라시아 합중국 연맹 육군 중전차 사단 및 야전 방공여단',
    modelKey: 'a10',
    col: [130, 145, 115],
    scale: [1, 1, 1],
    specs: '주요 전력: T-90M 중전차 24량 · 강화 지휘벙커 6동 · 야전 SAM/AAG 26기 · 보급수송대 12량',
    lines: [
      '제공권을 상실한 상황에서도 아군 육군의 진격을 저지하기 위해 3개 방어 섹터에 걸쳐 촘촘한 방공망과 기갑 화망을 구축한 대규모 지상 군단.',
      '야전 SAM과 대공포, 보급 트럭 등 경장갑 표적은 105mm 고폭탄(HE) 및 클러스터 확산탄에 +40%의 추가 피해를 입으나, 복합장갑을 두른 T-90M 중전차와 철근 콘크리트 지휘 벙커는 일반 고폭 파편을 65%나 튕겨내므로 105mm 대전차고폭탄(HEAT)이나 정밀 대전차 무장으로 직격 타격해야 한다.'
    ],
    weapons: [
      {
        slot: 'ARMOR & AD',
        label: '중장갑 전차·벙커(HEAT 취약) & 야전 방공망(HE 취약)',
        title: '장갑 등급별 복합 지상 방어 체계',
        sub: '고폭탄(HE) ↔ 대전차고폭탄(HEAT) 상성 기반 지상 타격 전장',
        lines: [
          '경장갑 방공 진지들을 먼저 광역 고폭탄(HE)으로 일소해 대공 위협을 제거한 뒤, 대전차고폭탄(HEAT)으로 전환하여 중전차와 강화 벙커를 하나씩 관통 격파하는 전술이 유효하다.'
        ]
      }
    ]
  }
];


// =====================================================================
// [미션 순서 재편성 패치]
// - 미션 3: 강철의 폭풍 (구 M10, 크릭 포스트 방어 직후 동부 평원 기갑사단 총력 섬멸)
// - 미션 4: 고래 사냥 작전 (구 M3, 해상 함대 돌파)
// - 미션 5: 비상 탈출 (구 M4, 샤힌 편대 교전 및 퇴각/착륙)
// - 미션 5.5: 미션 [CLASSIFIED] (구 M4.5, F-35C Nuke 블랙 마운틴 잠입)
// - 미션 6: 하늘의 영웅 (구 M5, 협곡 저공 침투 & 에이스 분기)
// - 미션 6.5: 긴급 작전. 달의 악몽 (구 M5.5, X-40 나이트메어 결전)
// - 미션 7: 애프터 미션 1. 정의와 자유 (구 M6, 아스널 버드 요격)
// - 미션 8: 미션 8. 심해의 백조 (구 M7, 잠수항공모함 알리콘 격침)
// - 미션 9: 미션 9. 육상 전함 절대 저지선 (구 M8, 타르판급 육상전함 잔자스 저지)
// - 미션 10: 미션 10. 얼어붙은 샹들리에 (구 M9, 초대형 레일건 포대 샹들리에 공략)
// - 미션 11: 아레나 · 자유비행
// =====================================================================
const MISSION3_GROUND = MISSION10_GROUND;
const getMission3GroundLoadouts = getMission10Loadouts;

loadoutsOf = (ac, mission) => {
  if (mission === 8 && typeof getMission7Loadouts === 'function') {
    return getMission7Loadouts(ac, false);
  }
  if (ac && (ac.key === 'f35c' || ac.key === 'f35b') && (mission === 1 || mission === 5 || mission === 7)) {
    return (typeof f35SixAmraamUnlocked === 'function' && f35SixAmraamUnlocked()) ? F35C_AA_MASTERY : F35C_AA_BASE;
  }
  let baseList;
  if (mission === 12 || mission === 13) {
    baseList = ac.loadouts4 || ac.loadouts2 || ac.loadouts3 || ac.loadouts;
  } else if (mission === 3 && typeof getMission3GroundLoadouts === 'function') {
    baseList = getMission3GroundLoadouts(ac);
  } else if (mission === 9 || mission === 10) {
    baseList = ac.loadouts9 || ac.loadouts8 || ac.loadouts2 || ac.loadouts3 || ac.loadouts;
  } else {
    baseList = mission === 2 ? (ac.loadouts2 || ac.loadouts) : mission === 4 ? (ac.loadouts3 || ac.loadouts2 || ac.loadouts) : mission === 6 ? (ac.loadouts4 || ac.loadouts2 || ac.loadouts) : ac.loadouts;
  }
  if (ac && ac.key === 'su35' && typeof acMasteryOn === 'function' && acMasteryOn('su35') && Array.isArray(baseList)) {
    return baseList.map((lo) => Object.assign({}, lo, { aim7: (lo.aim7 || 0) + 2, aim7Type: 'r37' }));
  }
  return baseList;
};

selAcOrder = function(mission) {
  const raw = mission === 6 ? AC_ORDER4 : AC_ORDER;
  const base = raw.map((k) => (AC_MASTERY[k] && AC_MASTERY[k].swap && acMasteryOn(k)) ? AC_MASTERY[k].up : k);
  const extra = Object.keys(ACE_PLAYABLE).filter((k) => UNLOCKS[k] && ACE_PLAYABLE[k].includes(mission));
  return extra.length ? base.concat(extra) : base;
};

canEquipDropTank = function(acOrKey, mission) {
  if (mission === 5.5) return false;
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (!k) return false;
  if (['tu22', 'ac130', 'f35c_nuke', 'h6k', 'h20', 'pakda', 'x40', 'cfa44', 'pwmk1', 'adfx02'].includes(k)) return false;
  return true;
};

(function applyMission3To10Shift() {
  const S_FLEET      = SCENARIO[3];
  const S_ESCAPE     = SCENARIO[4];
  const S_CLASSIFIED = SCENARIO[4.5];
  const S_HERO       = SCENARIO[5];
  const S_NIGHTMARE  = SCENARIO[5.5];
  const S_AAS        = SCENARIO[6];
  const S_ALICORN    = SCENARIO[7];
  const S_XANXUS     = SCENARIO[8];
  const S_CHANDELIER = SCENARIO[9];
  const S_IRON_RAIN  = SCENARIO[10];

  // 미션 3: 강철의 폭풍 (구 M10 이동 및 크릭 포스트 반격 대사로 수정)
  SCENARIO[3] = Object.assign({}, S_IRON_RAIN, {
    title: '미션 3. 강철의 폭풍',
    subtitle: '시각: 1510. 크릭 포스트 동부 평원 — 적 기갑사단 및 병참·방공군단 총력 섬멸전 (공중 적기 없음)',
    intro: [
      ['나래이션', '시각: 1450. 태평양 조약기구군 주둔 기지 크릭 포스트 — 전방 합동작전본부'],
      ['래리 해링턴', '지난 스크램블 작전에서 너희 와스프 편대가 광익 편대를 격멸한 덕분에 동부 평원 전선의 제공권은 우리가 완전히 장악했다. 적 공군기는 단 한 대도 뜨지 못한다.'],
      ['에리카 롬멜', '제공권을 잡았으니 이제 우리 육군이 빚을 갚아줄 차례지! 문제는 평원 3개 섹터에 버티고 있는 유라시아군의 대규모 기갑사단과 요새화된 방공 진지들이야. 중전차 24대와 강화 벙커, 수십 문의 야전 방공포대가 평원에 촘촘히 박혀 있지.'],
      ['앨런 터너', '공중의 방해꾼이 하나도 없다면, 그야말로 지상 공격기와 전폭기들을 위한 최고의 사냥터군요!'],
      ['래리 해링턴', '맞다. 3세대 전폭기라도 불펍·Kh-23M 같은 지령유도미사일이나 주니·S-24B 중로켓, 고폭 폭탄을 적절히 나눠 써라. 두꺼운 복합장갑을 두른 T-90M 중전차나 강화 콘크리트 벙커는 직격 유도탄이나 대전차탄으로 뚫고, 밀집한 SAM·대공포·보급트럭은 광역 폭탄·로켓으로 쓸어버려라.'],
      ['제니 호킨스', '장거리에서 대레이더 미사일이나 유도탄으로 방공망부터 꺼버리면 훨씬 수월하겠네!'],
      ['앨런 터너', '좋아, 크릭 포스트를 넘봤던 적 기갑군단의 머리 위에 강철의 비를 내려주자고! 와스프 편대, 전원 출격!'],
    ],
    outro: [
      ['플라스크', '작전 구역 내 모든 적 기갑사단, 방공망, 지휘 벙커 완전 소멸 확인!'],
      ['에리카 롬멜', '세상에, 지상의 기갑 연대 하나를 항공 화력만으로 통째로 지워버리다니… 육군을 대표해서 감사를 표하지, 스트레이!'],
      ['래리 해링턴', '표적의 장갑 특성에 맞춘 완벽한 화력 투사였다. 하지만 육상 기갑사단마저 괴멸당하자 다급해진 유라시아 사령부가 오세아니아 방면의 주력 항모 강습단을 니힐루스 해역으로 급파했다는 보고가 들어왔다. 즉시 기지로 귀환해 해상 타격 브리핑에 참석하도록!'],
    ],
  });

  // 미션 4: 고래 사냥 작전 (구 M3 -> M4, 도입부 브리핑 대사를 미션 3 동부 평원 기갑사단 섬멸 직후로 연결)
  SCENARIO[4] = Object.assign({}, S_FLEET, {
    title: '미션 4. 고래 사냥 작전',
    intro: [
      ['나래이션', '시각: 1225. 태평양 조약기구군 7번 비행 훈련소 — 제3 연합 기동함대 합동 브리핑'],
      ['로버트 반 데르소', '잘 싸워주었나, 공군의 참새들? 화면으로나마 얼굴을 보게 되어 반갑군. 나는 제3 연합 기동함대 항공모함 PTOS 엔터프라이즈의 함장, 로버트 반 데르소다.'],
      ['래리 해링턴', '오랜만이군, 로버트. 슬슬 본론으로 들어가지 그래.'],
      ['로버트 반 데르소', '네가 말 안 해도 안다고, 래리. 와스프 편대. 크릭 포스트 방어전에 이어 동부 평원의 적 기갑사단까지 통째로 지워버린 뒤에 또 일을 맡겨서 미안하지만, 지금은 꽤 긴박한 상황이다.'],
      ['로버트 반 데르소', '지상 전선이 붕괴되자 ESF군의 눈길을 제대로 끌었나 보군. 놈들이 오세아니아 방면에서 항해하던 항모 전단을 니힐루스 해역까지 끌고 왔다. 악명 높은 항모 비행단 텐그리 스카이레이더가 배치된 해상 마구간이지.'],
      ['제니 호킨스', '그 악명 높은 몽골인 부대요!?'],
      ['앨런 터너', '바다와 몽골이라니, 젠장할. 이게 무슨 인지부조화야?'],
      ['로버트 반 데르소', '뿐만 아니라 놈들이 신형 캅카스급 구축함과 스푸트니크급 방공순양함을 배치했다. 여기에서 슈퍼 에이스의 전설을 끊어놓겠다는 뜻이겠지.'],
      ['이타노 레이', '외람된 말씀입니다만, 저 녀석들이 함대를 끌고 와도 스트레이를 떨어뜨릴 수는 없을 겁니다. 본대가 합류하기 전까지 제가 통신으로 이번 작전을 지휘해도 되겠습니까, 함장님?'],
      ['로버트 반 데르소', '얼마든지, 이타노. 래리, 이번 해상 타격 작전의 지휘권은 우리 엔터프라이즈의 나이트 1, 이타노 레이에게 잠시 맡기겠다.'],
      ['이타노 레이', '자, 설명은 필요 없겠지? 대물을 낚으러 가보자고. 지금부터 고래 사냥 작전을 시작한다!'],
    ],
  });

  // 미션 5: 비상 탈출 (구 M4 -> M5)
  SCENARIO[5] = Object.assign({}, S_ESCAPE, {
    title: '미션 5. 비상 탈출',
  });

  // 미션 5.5: 미션 [CLASSIFIED] (구 M4.5 -> M5.5)
  SCENARIO[5.5] = Object.assign({}, S_CLASSIFIED);

  // 미션 6: 하늘의 영웅 (구 M5 -> M6)
  SCENARIO[6] = Object.assign({}, S_HERO, {
    title: '미션 6. 하늘의 영웅',
  });

  // 미션 6.5: 긴급 작전. 달의 악몽 (구 M5.5 -> M6.5)
  SCENARIO[6.5] = Object.assign({}, S_NIGHTMARE);

  // 미션 7: 애프터 미션 1. 정의와 자유 (구 M6 -> M7)
  SCENARIO[7] = Object.assign({}, S_AAS, {
    title: 'SP1. 정의와 자유',
  });

  // 미션 8: 심해의 백조 (구 M7 -> M8)
  SCENARIO[8] = Object.assign({}, S_ALICORN, {
    title: 'SP2. 심해의 백조',
  });

  // 미션 9: 육상 전함 절대 저지선 (구 M8 -> M9)
  SCENARIO[9] = Object.assign({}, S_XANXUS, {
    title: 'SP3. 육상 전함 절대 저지선',
  });

  // 미션 10: 얼어붙은 샹들리에 (구 M9 -> M10)
  SCENARIO[10] = Object.assign({}, S_CHANDELIER, {
    title: 'SP4. 얼어붙은 샹들리에',
  });

  // 적 도감 및 MISSION_CLEARS 재정렬
  const E_OLD = {
    3: ENEMY_ENCYCLOPEDIA[3],
    4: ENEMY_ENCYCLOPEDIA[4],
    4.5: ENEMY_ENCYCLOPEDIA[4.5],
    5: ENEMY_ENCYCLOPEDIA[5],
    6: ENEMY_ENCYCLOPEDIA[6],
    7: ENEMY_ENCYCLOPEDIA[7],
    8: ENEMY_ENCYCLOPEDIA[8],
    9: ENEMY_ENCYCLOPEDIA[9],
    10: ENEMY_ENCYCLOPEDIA[10],
  };

  MISSION_CLEARS.m55 = false;
  MISSION_CLEARS.m6  = false;
  MISSION_CLEARS.m7  = false;
  MISSION_CLEARS.m8  = false;
  MISSION_CLEARS.m9  = false;
  MISSION_CLEARS.m10 = false;

  ENEMY_ENCYCLOPEDIA[3]   = (E_OLD[10] || []).map((it) => Object.assign({}, it, { clearKey: 'm3' }));
  ENEMY_ENCYCLOPEDIA[4]   = (E_OLD[3]  || []).map((it) => Object.assign({}, it, { clearKey: 'm4' }));
  ENEMY_ENCYCLOPEDIA[5]   = (E_OLD[4]  || []).map((it) => Object.assign({}, it, { clearKey: 'm5' }));
  ENEMY_ENCYCLOPEDIA[5.5] = (E_OLD[4.5]|| []).map((it) => Object.assign({}, it, { clearKey: 'm55' }));
  ENEMY_ENCYCLOPEDIA[6]   = (E_OLD[5]  || []).map((it) => Object.assign({}, it, { clearKey: it.clearKey === 'm5' ? 'm6' : it.clearKey }));
  ENEMY_ENCYCLOPEDIA[7]   = (E_OLD[6]  || []).map((it) => Object.assign({}, it, { clearKey: 'm7' }));
  ENEMY_ENCYCLOPEDIA[8]   = (E_OLD[7]  || []).map((it) => Object.assign({}, it, { clearKey: 'm8' }));
  ENEMY_ENCYCLOPEDIA[9]   = (E_OLD[8]  || []).map((it) => Object.assign({}, it, { clearKey: 'm9' }));
  ENEMY_ENCYCLOPEDIA[10]  = (E_OLD[9]  || []).map((it) => Object.assign({}, it, { clearKey: 'm10' }));

  if (typeof TRAINING_COURSES !== 'undefined') {
    for (const c of TRAINING_COURSES) {
      if (c.key === 'T3_ASHM_FLEET') {
        c.sub = '해금 조건: 미션 3 클리어 (미션 4 고래 사냥 작전 대비)';
        c.unlockCheck = () => !!(typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS.m3);
        c.nextForMission = 3;
        c.targetMission = 4;
      } else if (c.key === 'T4_MULTI_BVR') {
        c.sub = '해금 조건: 미션 4 클리어 (미션 5 비상 탈출 대비)';
        c.unlockCheck = () => !!(typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS.m4);
        c.nextForMission = 4;
        c.targetMission = 5;
      } else if (c.key === 'T5_CANYON_BOMB') {
        c.sub = '해금 조건: 미션 5 클리어 (미션 6 하늘의 영웅 대비)';
        c.unlockCheck = () => !!(typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS.m5);
        c.nextForMission = 5;
        c.targetMission = 6;
      }
    }
  }
})();

loadMissionClears = function() {
  try {
    const s = JSON.parse(localStorage.getItem('fs_mission_clears') || '{}');
    for (const k in MISSION_CLEARS) {
      if (s[k]) MISSION_CLEARS[k] = true;
    }
    if (typeof UNLOCKS !== 'undefined') {
      if (UNLOCKS.f35c) MISSION_CLEARS.m55 = true;
      if (UNLOCKS.bm335) MISSION_CLEARS.m56 = true;
      if (UNLOCKS.su57) { MISSION_CLEARS.m6 = true; MISSION_CLEARS.ace_su57 = true; }
      if (UNLOCKS.su35) { MISSION_CLEARS.m6 = true; MISSION_CLEARS.ace_su35 = true; }
      if (UNLOCKS.f22)  { MISSION_CLEARS.m6 = true; MISSION_CLEARS.ace_f22 = true; }
      if (UNLOCKS.x40)  { MISSION_CLEARS.m6 = true; MISSION_CLEARS.ace_x40 = true; }
      if (UNLOCKS.cfa44) MISSION_CLEARS.m7 = true;
      if (UNLOCKS.pwmk1) MISSION_CLEARS.m10 = true;
      if (UNLOCKS.adfx02) MISSION_CLEARS.m13 = true;
    }
  } catch (e) {}
};

// M5.5(블랙 마운틴 핵투발) & M5.6(잿빛 활주로 국제공항 폭격) 양면 클리어 통합 진실 에필로그 (순서 무관)
const M5_DUAL_EPILOGUE_LINES = [
  ['나래이션', '─── 통합 기록 열람: 01:20, 두 개의 방아쇠 ───'],
  ['나래이션', '같은 날 새벽 01시 20분. 대륙의 양쪽 끝에서 두 진영은 동시에 되돌릴 수 없는 선을 넘었다.'],
  ['ESF 전략폭격사령부', '청주급 군민 겸용 국제공항 전역 완전 소실 확인. PTO 동부 공중 보급 허브가 지도에서 지워졌다.'],
  ['PTO 공항 관제탑', '…민간 터미널과 활주로가 전부 무너졌다… 대피하던 여객기들만 간신히 구름 위로 빠져나갔다…'],
  ['미하이 폴크', '같은 시각 01시 20분, 블랙 마운틴 군수기지 상공에서 B61-12가 기폭했다. 유라시아 서부 병참선은 재가 되었지.'],
  ['로버트 반 데르소', '민간 국제공항의 불길과 블랙 마운틴의 버섯구름… 어느 쪽이 먼저 방아쇠를 당겼는지는 이제 아무도 증명할 수 없다.'],
  ['ESF 전략사령부', '적의 핵 선제공격이 확인됐다. 재래식 전쟁은 끝났다—최후의 전략탄도미사일 사일로 봉인을 해제한다.'],
  ['래리 해링턴', '그날 새벽 두 곳의 하늘에서 동시에 터진 불꽃이 결국 이 전쟁을 최후의 협곡 결전으로 몰아넣었다.'],
  ['나래이션', '어느 쪽도 명분 없는 광기는 아니었고, 어느 쪽도 결백하지 않았다. 그렇게 인류는 「하늘의 영웅」의 새벽을 맞이했다.'],
];

function getM5DualEpilogueLines(W) {
  return M5_DUAL_EPILOGUE_LINES.map(([spk, tx]) => {
    const realSpk = formatLineText(spk, W);
    const m = speakerMeta(realSpk);
    return { speaker: m.name, role: m.role, col: m.col, text: formatLineText(tx, W), isFinalTitle: false };
  });
}

function hasM5DualCleared() {
  return !!(typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS.m55 && MISSION_CLEARS.m56);
}

getMissionOutroLines = function(W) {
  const mission = (W && W.mission) || 1;
  const S = SCENARIO[mission] || SCENARIO[6] || SCENARIO[1];
  let raw = S.outro || [];
  if (mission === 5.5 || mission === 5.6) {
    if (hasM5DualCleared() && !MISSION_CLEARS.m5DualEpilogueSeen) {
      raw = raw.concat(M5_DUAL_EPILOGUE_LINES);
      MISSION_CLEARS.m5DualEpilogueSeen = true;
      if (typeof saveMissionClears === 'function') saveMissionClears();
    }
  } else if (mission === 6) {
    const S6 = SCENARIO[6];
    let aceKey = (W && W.aceKey) || 'normal';
    if (W && W.aceEscaped && S6.outroByAce && S6.outroByAce[aceKey + '_escaped']) {
      aceKey = aceKey + '_escaped';
    }
    const ep = (S6.outroByAce && (S6.outroByAce[aceKey] || S6.outroByAce.normal)) || [];
    raw = ep.concat(S6.ending || []);
  } else if (mission === 6.5) {
    const S6 = SCENARIO[6];
    const x40Ep = (SCENARIO[6.5] && SCENARIO[6.5].outro) ? SCENARIO[6.5].outro : [];
    raw = x40Ep.concat((S6 && S6.ending) || []);
  }
  return raw.map(([spk, tx]) => {
    const realSpk = formatLineText(spk, W);
    const m = speakerMeta(realSpk);
    return { speaker: m.name, role: m.role, col: m.col, text: formatLineText(tx, W), isFinalTitle: spk === '타이틀' };
  });
};

recordWorldClear = function(W) {
  if (!W || W.isTraining) return;
  if (W.mission === 1) markMissionClearKey('m1');
  else if (W.mission === 2) markMissionClearKey('m2');
  else if (W.mission === 3) markMissionClearKey('m3');
  else if (W.mission === 4) markMissionClearKey('m4');
  else if (W.mission === 5) markMissionClearKey('m5');
  else if (W.mission === 5.5) markMissionClearKey('m55');
  else if (W.mission === 5.6) markMissionClearKey('m56');
  else if (W.mission === 6) {
    markMissionClearKey('m6');
    if (W.aceKey === 'su57') markMissionClearKey('ace_su57');
    else if (W.aceKey === 'su35') markMissionClearKey('ace_su35');
    else if (W.aceKey === 'f22') markMissionClearKey('ace_f22');
  } else if (W.mission === 6.5) {
    markMissionClearKey('m6');
    if (W.aceKey === 'su57') markMissionClearKey('ace_su57');
    else if (W.aceKey === 'su35') markMissionClearKey('ace_su35');
    else if (W.aceKey === 'f22') markMissionClearKey('ace_f22');
    markMissionClearKey('ace_x40');
  } else if (W.mission === 7) markMissionClearKey('m7');
  else if (W.mission === 8) markMissionClearKey('m8');
  else if (W.mission === 9) markMissionClearKey('m9');
  else if (W.mission === 10) markMissionClearKey('m10');
  else if (W.mission === 12) markMissionClearKey('m12');
  else if (W.mission === 13) markMissionClearKey('m13');
};

getUnlockedTrainingAfterMission = function(W) {
  if (!W || W.isTraining || W.over !== 'CLEAR') return null;
  if (W.unlocked && ['f35c', 'f22', 'su57'].includes(W.unlocked)) {
    return TRAINING_COURSES.find((c) => c.key === 'TS_STEALTH') || null;
  }
  if ([1, 3, 4, 5].includes(W.mission)) {
    return TRAINING_COURSES.find((c) => c.nextForMission === W.mission) || null;
  }
  return null;
};


// =====================================================================
// [SP 미션 표기 및 주인공 콜사인 시스템 (M7~M10 -> SP1~SP4, 향후 SP5 스톤헨지 / SP6 ADFX-02 확장 지원)]
// - 정규 캠페인(M1~M6.5): 주인공 와스프 2 / 폴라리스 1 '스트레이(STRAY)'
// - 스페셜 미션(SP1~SP4+): 그 시각 다른 전장 / 다른 시점의 주인공들
// =====================================================================
const SP_MISSION_META = {
  7:  { code: 'SP1', full: 'SPECIAL MISSION 1', kor: '스페셜 미션 1', heroCallsign: "나이트 3 '보라매'", heroUnit: 'UEG 파견 나이트 편대' },
  8:  { code: 'SP2', full: 'SPECIAL MISSION 2', kor: '스페셜 미션 2', heroCallsign: '스페셜 오퍼레이터', heroUnit: '해군 합동 대잠타격대' },
  9:  { code: 'SP3', full: 'SPECIAL MISSION 3', kor: '스페셜 미션 3', heroCallsign: '스페셜 오퍼레이터', heroUnit: '중부전선 방어 항공단' },
  10: { code: 'SP4', full: 'SPECIAL MISSION 4', kor: '스페셜 미션 4', heroCallsign: '스페셜 오퍼레이터', heroUnit: '북방 빙하 타격 비행단' },
  12: { code: 'SP5', full: 'SPECIAL MISSION 5', kor: '스페셜 미션 5', heroCallsign: '스페셜 오퍼레이터', heroUnit: '스톤헨지 연합 공중타격대' },
  13: { code: 'SP6', full: 'SPECIAL MISSION 6', kor: '스페셜 미션 6', heroCallsign: "가름 1 '사이퍼'", heroUnit: '우스티오 공군 제6항공단 제66비행대 [GALM]' },
};

function isSpMission(m) {
  return m === 7 || m === 8 || m === 9 || m === 10 || m === 12 || m === 13;
}

function getMissionShortCode(m) {
  if (typeof SP_MISSION_META !== 'undefined' && SP_MISSION_META[m]) return SP_MISSION_META[m].code;
  if (m === 5.5) return 'CLASSIFIED';
  if (m === 5.6) return 'ASHFALL';
  if (m === 6.5) return 'M6.5';
  if (m === 11) return 'ARENA';
  return 'M' + m;
}

function getMissionFullTitleCode(m) {
  if (typeof SP_MISSION_META !== 'undefined' && SP_MISSION_META[m]) return SP_MISSION_META[m].full;
  if (m === 5.6) return 'MISSION 5.6 [ASHFALL]';
  if (m === 11) return 'ARENA';
  return 'MISSION ' + m;
}


// =====================================================================
// SP5 (Mission 12): 스톤헨지(STONEHENGE) 1200mm 거대 레일건 포대 공략전
// - 총 8기 포대 배치: 7기 가동(포신 상승) + 1기 비가동 파손 상태(포신 하강)
// - 시작 시 3D 인트로 컷신: 7개 포대가 한 방향을 향해 일제 사격 및 파동 충격파 연출
// - 스톤헨지 반경 8km 바깥에서는 AGL 2,000ft(600m) 이하 고도제한(편대원 포함), 초과 5초 지속 시 MISSION FAILED
// - 8km 이내 돌입 시 고도제한 해제 및 7기 스톤헨지 사격 개시 (방위 3°/s, 고저 1°/s, 직격 15m 즉사, 근접신관 없음, 발사 시 파동 연출)
// - 각 가동 포탑은 CIWS 1기 + 샹들리에형 대공포 1문으로 엄호됨 (포탑 완전 파괴 시 보호장비 동반 무력화)
// - 무력화 2종 (각 포탑당 1회씩만 사용 가능):
//   * 좌측 붉은색 전원부(Left Power Unit): 파괴 시 즉시 무력화 & 60초(1분) 유지 -> 1스택
//   * 우측 파란색 냉각부(Right Cooling Unit): 파괴 시 다음 1발을 발사한 직후 무력화 & 120초(2분) 유지 -> 1스택
//   * 포탑 본체 완전 파괴: 영구 1스택 (총 7스택 달성 시 클리어)
// - 포탑 6기 완전 파괴 시 80km 밖에서 마하 2.3으로 Su-35S 4기 편대('Aquila') 빅토리 브레이크 컷신 등장
//   -> 30km 진입 전 7스택 달성 또는 30km 진입 후 아퀼라 편대 1기 격추 시 아퀼라 퇴각 및 미션 클리어!
// =====================================================================
const MISSION12 = {
  startPos: [0, 320, -18000],        // 스톤헨지 중심(0, 0, 12000)에서 30km 남쪽 저공(AGL 320m) 시작
  centerPos: [0, 0, 12000],          // 스톤헨지 8기 원형 포대 중심
  ringRadius: 850,                   // 8기 포대 원형 배치 반경 (m)
  altLimitAGL: 600,                  // AGL 2,000ft (600m) 제한고도
  altBreachFailT: 5.0,               // 제한고도 초과 후 5초 지속 시 MISSION FAILED
  engageDist: 8000,                  // 스톤헨지 반경 8km 진입 시 고도제한 해제 & 사격 개시
  resupplyLineZ: -26000,             // 남쪽 후방 공중 재보급 라인
  resupplyHalfX: 28000,
  resupplyCooldown: 15,
  turretHp: 1100,                    // 가동 포탑 본체 HP (영구 1스택)
  turretRadius: 28,
  powerUnitHp: 220,                  // 좌측 붉은색 전원부 HP (즉시 60초 무력화)
  coolingUnitHp: 240,                // 우측 파란색 냉각부 HP (다음 탄 1발 발사 후 120초 무력화)
  subPartRadius: 15,
  powerDisableDur: 60.0,             // 전원부 파괴 무력화 유지시간: 1분
  coolingDisableDur: 120.0,          // 냉각부 파괴 무력화 유지시간: 2분
  gun: {
    name: '스톤헨지 1200mm 레일건',
    range: 45000,
    yawRateDeg: 3.0,                 // 방위각 초당 3도 회전
    pitchRateDeg: 1.0,               // 고저각 초당 1도 회전
    minPitchDeg: 4.0,
    maxPitchDeg: 68.0,
    chargeT: 2.6,                    // 발사 전 붉은 예고 레이저 차징 시간(초)
    reloadT: 11.5,                   // 포탄 재장전 시간(초)
    muzzle: 3800,                    // 탄속 (m/s)
    hitRadius: 15,                   // 직격 판정 범위 15m (근접신관 없음)
    dmg: 99999,                      // 직격 시 즉시 격추
    alignTolDeg: 2.4,                // 조준 정렬 허용 오차(도)
  },
  aquila: {
    triggerDestroyedCount: 6,        // 포탑 6기 완전 파괴 시 출격
    spawnDist: 80000,                // 스톤헨지 기준 80km 바깥에서 출격
    retreatRadius: 30000,            // 스톤헨지 30km 이내 진입 판정 반경
    approachSpd: 2.3 * 340,          // 마하 2.3 (약 782 m/s) 직진 돌입
    hp: 320,
    gMax: 11.5,
  },
};

SPEAKER_STYLE['아퀼라 1'] = { role: 'Erusean Air Force, 156th Tactical Fighter Wing [AQUILA]', col: '#ff6a5a' };
SPEAKER_STYLE['아퀼라 2'] = { role: '156th Tactical Fighter Wing [AQUILA]', col: '#ff6a5a' };
SPEAKER_STYLE['아퀼라 3'] = { role: '156th Tactical Fighter Wing [AQUILA]', col: '#ff6a5a' };
SPEAKER_STYLE['아퀼라 4'] = { role: '156th Tactical Fighter Wing [AQUILA]', col: '#ff6a5a' };
SPEAKER_STYLE['스톤헨지 관제소'] = { role: '1200mm 대공 레일건 포대 사격통제실', col: '#ff8a6a' };

SCENARIO[12] = {
  title: 'SP5. 궤도의 파수꾼 — 스톤헨지 공략전',
  subtitle: '시각: 1510. 사막 중앙 고원 — 1200mm 거대 대공 레일건 네트워크 파괴 작전',
  intro: [
    ['나래이션', '시각: 1500. 사막 중앙 고원 남부 저공 침투 회랑.'],
    ['플라스크', '전방 30킬로미터 지점에 구경 1,200밀리미터 초대형 대공 레일건 포대 네트워크 「스톤헨지」를 확인했어!'],
    ['앨런 터너', '총 8기의 거포가 원형으로 늘어서 있군. 정찰 정보대로 1기는 과거 공습으로 포신이 주저앉아 비가동 상태고, 나머지 7기가 살아있어!'],
    ['박정현', '스톤헨지의 1200mm 포탄은 근접신관은 없지만 구경 자체가 거대해서 반경 15미터 안으로 스치기만 해도 기체가 즉사해! 게다가 8킬로미터 바깥 상공에서는 레이더 감시망 때문에 고도 600미터(2,000ft)를 넘기면 5초 만에 요격 경보로 작전이 실패해!'],
    ['이타노 레이', '8킬로미터 안쪽 사각지대까지 초저공으로 파고든 뒤 각 포탑을 공격해라! 각 포탑은 좌측 붉은색 전원부를 부수면 즉시 1분간 정지하고, 우측 파란색 냉각부를 부수면 다음 1발을 쏜 뒤 2분간 과열 정지한다!'],
    ['래리 해링턴', '물론 포탑 본체를 완전히 파괴하면 영구적으로 1스택이 확보되고 호위 CIWS와 대공포도 함께 날아간다. 7기 전부를 동시에 무력화하거나 완파해 7스택을 채워라!'],
  ],
  ingame: {
    start: [
      ['스톤헨지 관제소', '전 포대 방위 동기화 완료. 상공 표적을 향해 7문 일제 시험 사격 개시!', 4.2],
      ['플라스크', '방금 봤어?! 7개 포대가 동시에 쏘면서 대기가 찢어지는 충격파 파동이 발생했어! 8km 접근 전까지 무조건 AGL 600m 이하를 유지해!', 5.0],
    ],
    altWarn: [
      ['플라스크', '경고! 고도 600미터 초과! 5초 안에 고도를 낮추지 않으면 장거리 요격망에 포착되어 작전이 실패해!', 3.8],
    ],
    altSafe: [
      ['플라스크', '휴, 고도 회복 확인! 8km 경계선까지 계속 600m 아래로 붙어서 날아!', 3.2],
    ],
    zoneBreach8km: [
      ['플라스크', '스톤헨지 8km 경계 돌파! 지금부터 고도제한이 해제되었어! 대신 7기의 1200mm 레일건 포대와 호위 CIWS·대공포가 사격을 시작한다!', 5.0],
      ['앨런 터너', '방위 회전은 초당 3도, 고저각은 초당 1도로 느려! 포구에서 붉은 조준 레이저가 보이면 상하좌우로 급기동해서 15m 직격 반경을 피해!', 4.8],
    ],
    powerDisabled: [
      ['박정현', '좌측 붉은 전원부 파괴 확인! 해당 포탑이 즉시 정지했어! (1분간 무력화 · +1 스택)', 3.8],
    ],
    coolingDisabled: [
      ['박정현', '우측 파란 냉각부 파괴! 조심해, 약실에 장전된 다음 1발을 발사한 직후 2분 동안 과열 정지할 거야!', 4.4],
    ],
    aquilaSpawn: [
      ['플라스크', '긴급 경보! 포탑 6기가 완파되자 80km 바깥에서 초음속 항적 4기가 마하 2.3으로 직진 접근 중이야!', 4.6],
      ['아퀼라 1', '이쪽은 에루지아 공군 제156전술전투비행단 아퀼라 편대. 스톤헨지의 마지막 1기마저 잃을 순 없다. 전 기체, 최대 선속으로 돌입한다!', 5.0],
      ['이타노 레이', '아퀼라 편대가 스톤헨지 30km 안으로 들어오기 전에 마지막 1기를 끝장내거나, 이미 들어왔다면 편대원 중 1기라도 격추해 전의를 꺾어라!', 5.2],
    ],
    aquila30km: [
      ['플라스크', '아퀼라 편대가 스톤헨지 30km 반경 안에 진입했어! 이제 저 Su-35S 편대 중 1기만 격추해도 놈들이 퇴각하며 임무가 완료돼!', 4.8],
    ],
    aquilaRetreat: [
      ['아퀼라 2', '제기랄, 편대기가 당했어! 저 파일럿의 기동은 괴물이야!', 3.8],
      ['아퀼라 1', '…아퀼라 전 기체, 교전을 중단하고 이탈한다. 스톤헨지는 함락되었다.', 4.2],
    ],
  },
  outro: [
    ['플라스크', '스톤헨지 1200mm 레일건 포대 네트워크 전 포문 침묵 확인! 작전 성공이야!'],
    ['이타노 레이', '거대한 대공 요새의 사선과 정예 Su-35S 편대의 압박을 모두 뚫어냈군. 훌륭한 비행이었다!'],
  ],
};

ENEMY_ENCYCLOPEDIA[12] = [
  {
    clearKey: 'm12',
    name: '스톤헨지 1200mm 포대 & 아퀼라 편대',
    unit: '에루지아 공군 제156전술전투비행단 [AQUILA] & 방공포병사령부',
    modelKey: 'su35',
    col: [130, 145, 165],
    scale: [1, 1, 1],
    specs: '주무장: 1200mm 대공 레일건 x7기 (직격 15m 즉사)  |  호위: Su-35S x4기 (마하 2.3 요격대)',
    lines: [
      '원래 소행성 요격용으로 건설되었으나 대공 방어 네트워크로 전용된 구경 1,200밀리미터 초대형 전자기 레일건 포대군.',
      '총 8기의 포탑 중 1기는 과거 공습으로 포신이 파손되어 비가동 상태이며, 나머지 7기가 각각의 호위 CIWS 및 대공포와 함께 공역을 봉쇄한다.',
      '포탑 6기가 완파되면 최정예 Su-35S 4기로 구성된 아퀼라 편대가 마하 2.3의 초음속으로 급파되어 최후 방어선을 형성한다.'
    ],
    weapons: [
      {
        slot: '1200MM EML',
        label: '1200mm 거포 레일건 파동탄 & 부위별 무력화 구조',
        title: '스톤헨지 방공 화력 및 약점 체계',
        sub: '방위 3°/s · 고저 1°/s 회전 / 좌측 전원부(즉시 1분) · 우측 냉각부(차탄 후 2분)',
        lines: [
          '근접신관은 없지만 거대한 탄자 파동으로 반경 15미터 이내 직격 시 항공기를 즉사시킨다. 포신 회전 속도가 느려 급기동으로 사선을 회피할 수 있다.',
          '좌측 붉은 전원부를 파괴하면 즉시 1분간, 우측 파란 냉각부를 파괴하면 다음 1발 발사 후 2분간 포탑이 무력화되며, 7기 동시 무력화 또는 완파 달성 시 작전이 완료된다.'
        ]
      }
    ]
  }
];


// =====================================================================
// SP6 (Mission 13): 국경 없는 하늘의 잔향 — ADFX-02 Morgan (SOLO WING PIXY) 3페이즈 결전 & V2 저지
// - 시간대: 본작 협곡 돌파 임무(M6) 직후, 다른 발사 기지 방면(아발론 댐 상공)에서 일어난 1 vs 1 결전
// - 관제: AWACS 이글 아이 (Eagle Eye)
// - 전략탄도미사일 V2 진입 제한시간: 4분 (240초)
// - 보스 3페이즈 무장 전환:
//   * Phase 1 (HP 100% -> 65%): TLS (전술 레이저 시스템) — 큰 궤적으로 휘두르는(Sweeping) 저정밀 고출력 레이저
//   * Phase 2 (HP 65%  -> 30%): MPBM (다목적 폭발 미사일) — 보스는 유도 없는 고속 로켓으로 직진 발사하되, 근접신관 및 넓은 화염폭풍 반경(320m)과 큰 피해량 보유
//   * Phase 3 (HP 30%  -> 0% ): IEPWS (후방·측면 통합 ECM + DIRCM) — 후방·측면(±28° 외곽) 락온 및 미사일(레이더+IR 모두) 유도 완전 봉인 + 보스 AI가 억지로라도 플레이어와 헤드온(Jousting)을 시도
// - 클리어 시 플레이어블 기체 ADFX-02 Morgan 해금:
//   * 기본 로드아웃: TLS(0번 슬롯) + MPBM(6번 슬롯, 플레이어는 정상 유도됨!)
//   * 2번 로드아웃: TLS + MPBM + IEPWS(ECM+후방DIRCM, X키 가동) — 장착 시 레이더 성능 하향(다중 STT 4->2기, TWS 갱신 저하, 적 락온 시간 지연), 작동 중 후방 레이더/IR 미사일 완벽 방어 & 정면 적 락온 시간 지연!
// =====================================================================
BFM_PROFILE.adfx02 = { rateScore: 9.6, radiusScore: 9.8, energyScore: 9.8, cornerSpd: 205, style: 'ONE_CIRCLE' };
BFM_PROFILE['ADFX02'] = BFM_PROFILE.adfx02;
RSS_PROFILE.adfx02 = { div: 2.7, pitchBoost: 1.58, damp: 2.6 };
THROTTLE_AIRBRAKE_PROFILE.adfx02 = { thrUp: 0.85, thrDn: 0.88, sbIn: 1.75, sbOut: 2.80, desc: '대출력 쌍발 실험기(빠른 추력 응답 및 고효율 에어브레이크)' };
ENERGY_FIGHT_PROFILE.adfx02 = { style: 'EXP_ALPHA', turnDragMul: 0.84, diveAccMul: 1.16, zoomClimbGravityMul: 0.84, highAlphaLiftBonus: 1.16, highAltRetention: 0.34, highAltCap: 1.25 };
if (!SUBSYS_SPEC.liftingBodyAc.includes('adfx02')) SUBSYS_SPEC.liftingBodyAc.push('adfx02');
if (!ZERO_CONTROL_LAG_AC.includes('adfx02')) ZERO_CONTROL_LAG_AC.push('adfx02');
if (!FLAP_SPEC.fighterKeys.includes('adfx02')) FLAP_SPEC.fighterKeys.push('adfx02');

const ADFX_TLS_SPEC = {
  name: 'ZOI-TLS 레이저',
  range: 28000,
  chargeT: 1.0,             // 발사 전 1.0초 조준/차징
  fireT: 4.0,               // 4.0초간 연속 레이저 빔 조사 (자동 짐벌 추적 + 휘두르며 긁기 가능!)
  cooldown: 15.0,           // 재충전 쿨다운 15초
  dpsPlayer: 210,           // 플레이어가 쏠 때 초당 피해량 (4.0초 풀 히트 시 최대 ~840 피해)
  dpsBoss: 78,              // 보스(Phase 1)가 쏠 때 초당 피해량 (저정밀 스위핑)
  beamR: 24,                // 레이저 판정 반경(m)
  warnConeR: 165,           // 조준선 근처 경보 반경(m)
  gimbalDeg: 45,            // 플레이어 TLS 포드 짐벌 자동 유도 각도 (기수 전방 ±45° 내 표적에 레이저 빔 자동 고정·추적!)
  assistConeDeg: 30,        // 플레이어 0번 슬롯 선택 또는 조사 중 표적 방향으로 기수를 부드럽게 끌어주는 유도 보정 각도
  assistRate: 0.16,         // 기수 자동 유도 보정 각속도(rad/s)
  bossSweepAmpDeg: 22,      // 보스 TLS 휘두르기 진폭(도) — 정확도가 아주 높지 않도록 큰 호를 그리며 스윕
  bossSweepFreq: 1.75,      // 보스 TLS 휘두르기 주파수
  bossTrackRateDeg: 28,     // 보스 TLS 조사 중 각속도 제한(deg/s)
};

const MPBM_SPEC = {
  name: 'MPBM (Hypersthene)',
  stock: 4,                 // 대거대무기 전략 결전 병기: 4발 탑재
  reloadT: 40.0,            // 전량 소진 시 40초 후 자동 재보급
  speed: 820,
  accel: 240,
  turn: 24,                 // 플레이어 발사 시 유도 선회율(24°/s: 거대무기·편대 격파 특화, 보스 발사 시 무유도 직진)
  gmax: 20,
  range: 42000,
  proxFuzeR: 95,            // 근접신관 작동 반경 (95m 이내 접근 시 즉시 공중 기폭!)
  blastRadius: 340,         // 거대한 구형 화염폭풍 피해 반경 (340m)
  blastDur: 3.6,            // 화염폭풍 구름 잔류 지속시간(초)
  directDmgPlayer: 520,     // 플레이어 MPBM 폭발 중심 최대 피해량
  splashDpsPlayer: 110,     // 플레이어 MPBM 잔류 화염구름 초당 피해량
  directDmgBoss: 62,        // 보스 MPBM 근접신관 초기 폭발 피해량
  splashDpsBoss: 28,        // 보스 MPBM 잔류 화염구름 초당 지속 피해량
  life: 36,
  lb: 620,
};

const IEPWS_SPEC = {
  name: 'IEPWS (ECM+DIRCM)',
  duration: 12.0,           // 플레이어 X키 가동 시 12초간 지속 (보스 Phase 3에서는 상시 가동)
  cooldown: 36.0,           // 슬롯당 재충전 36초
  charges: 3,               // 총 3슬롯
  frontConeDeg: 32,         // 기수 정면 ±32° 이내 공기흡입구만 100% 취약 (측면·후방 296° 구역은 미사일 차단 + 기총 피해 85% 감쇄!)
  rearGunDmgMul: 0.15,      // 후방·측면 296° 구역 기총 피격 시 85% 피해 감쇄 (15% 관통 — 보스 Phase 3 & 플레이어 공통 적용)
  frontLockTimeMul: 1.90,   // 정면(±32°)에서도 적/플레이어가 락온하는 데 걸리는 시간 1.9배 지연
  equipMaxStt: 4,           // 보스기(02) 3무장 통합 고증: 상시 레이더 페널티 제거 (풀 4 STT 유지)
  equipTwsPenalty: 0.30,    // 상시 TWS 지연 페널티 제거
  equipRcsMul: 1.0,         // 상시 레이더 탐지거리 페널티 제거
};

STORES.missileArm.mpbm = [0.25, 0.25, 0.35, 0.35, 0.45, 0.45];

const ADFX02_LOADOUTS = [
  // 보스기(02) 원작 3무장 단일 통합 프리셋: ZOI-TLS + MPBM x4 + IEPWS (풀 4 STT 레이더 유지)
  { aim9: 2, aim120: 4, aim7: 0, mpbm: 4, hasTls: true, hasIepws: true },
];

AIRCRAFT.adfx02 = {
  key: 'adfx02',
  name: 'ADFX-02 Morgan',
  desc: '벨카 만능 결전 실험기 / TLS · MPBM · IEPWS(후방 ECM+DIRCM)',
  emptyLb: 36800,
  fuelLb: 24500,
  wetN: 82000 * LBF,
  dryN: 52000 * LBF,
  burnDry: (0.76 * 42000 / 3600) * 0.8,
  abMul: 2.6,
  S: 66.0,
  cd0: 0.0155,
  k: 0.095,
  clA: 0.088 * R2D,
  aStall: 26 * D2R,
  clMax: 1.92,
  maxAoA: 42 * D2R,
  fcsAoA: 36 * D2R,
  pr: 62 * D2R,
  rr: 170 * D2R,
  yr: 35 * D2R,
  fcsG: 11.0,
  structG: 15.0,
  hp: 165,
  gearH: 2.0,
  gun: 320,
  gunName: 'Gsh-30-1',
  gunRate: 34,
  gunDmgMul: 3,
  rwrDeg: 0.4,
  supercruise: true,
  hasIrst: true,
  maxStt: 4,
  sttPeriphery: 2.6,
  twsPenalty: 0.30,
  tvc: { g: 8.5, gNeg: 4.5, gYaw: 3.5, drag: 0.06 },
  hasTls: true,
  loadouts: ADFX02_LOADOUTS,
  loadouts2: ADFX02_LOADOUTS,
  loadouts3: ADFX02_LOADOUTS,
  loadouts4: ADFX02_LOADOUTS,
};

ACES.adfx02 = {
  hp: 480,
  gLimit: 11.5,
  aiG: 10.5,
  radarImmune: false,
  stealthLock: 0,
  code: 'ADFX',
  callsign: "SOLO WING 'PIXY'",
  unit: 'A World With No Boundaries — Experimental Strike Wyvern',
  col: [218, 222, 228],
};

const MISSION13 = {
  startPos: [0, 3400, -9000],
  bossStartPos: [0, 3400, 3000],
  damPos: [0, 0, 0],
  v2TimeLimit: 240.0,               // 전략탄도미사일 V2 대기권 재진입 제한시간: 4분 (240초)
  bossHp: 480,
  phase2HpFrac: 0.65,               // HP 65% 이하: Phase 2 (MPBM 무유도 로켓 + 거대 근접신관 화염폭풍)
  phase3HpFrac: 0.32,               // HP 32% 이하: Phase 3 (IEPWS 후방·측면 락온 봉인 + 강제 헤드온 AI)
  headOnBreakDist: 480,             // Phase 3 강제 헤드온 중 공중충돌 방지용 브레이크오프 거리(m)
  headOnExtendDist: 3400,           // 브레이크오프 후 재선회(Re-pitch for Head-on)까지 벌리는 거리(m)
};

SPEAKER_STYLE['AWACS 이글 아이'] = { role: '연합군 공중조기경보관제기 [EAGLE EYE]', col: '#ffd24a' };
SPEAKER_STYLE['이글 아이'] = { role: '연합군 공중조기경보관제기 [EAGLE EYE]', col: '#ffd24a', name: 'AWACS 이글 아이' };
SPEAKER_STYLE["가름 2 'PJ'"] = { role: '우스티오 공군 제66비행대 윙맨 [GALM 2]', col: '#6ce2ff' };
SPEAKER_STYLE['PJ'] = { role: '우스티오 공군 제66비행대 윙맨 [GALM 2]', col: '#6ce2ff', name: "가름 2 'PJ'" };
SPEAKER_STYLE["솔로 윙 '픽시'"] = { role: 'ADFX-02 MORGAN / 국경 없는 세계', col: '#ff4a4a' };
SPEAKER_STYLE['픽시'] = { role: 'ADFX-02 MORGAN / 국경 없는 세계', col: '#ff4a4a', name: "솔로 윙 '픽시'" };

SCENARIO[13] = {
  title: 'SP6. 국경 없는 하늘의 잔향 — ZERO',
  subtitle: '시각: 2045. 북부 산악 아발론 댐 상공 — 전략탄도미사일 V2 통제 실험기 ADFX-02 단독 결전',
  intro: [
    ['나래이션', '시각: 2040. 본작 협곡 돌파 작전(미션 6) 직후 — 그 시각, 북부 아발론 댐 지하 사일로 방면 상공.'],
    ['AWACS 이글 아이', '여기는 AWACS 이글 아이. 남부 협곡의 탄도미사일 기지가 타격받은 직후, 북부 아발론 댐 사일로에서 다탄두 전략탄도미사일 「V2」가 발사되었다.'],
    ['AWACS 이글 아이', 'V2의 대기권 재진입 및 기폭까지 남은 시간은 정확히 4분(240초). 상공에서 V2의 종말 유도 데이터링크를 통제하고 있는 적 실험기 1기를 확인했다.'],
    ['AWACS 이글 아이', '식별 코드는 ADFX-02 모르간. 동체 상부에 고출력 전술 레이저(TLS), 다목적 광역 폭발탄(MPBM), 그리고 후방의 모든 레이더와 적외선 시커를 무력화하는 통합 전자전 방어체계(IEPWS)를 모두 탑재한 괴물이다.'],
    ["솔로 윙 '픽시'", '<< 오랜만이군, 친구(Buddy). 남쪽의 나침반이 세상의 경계를 지우려 한다면… 나는 이 V2로 모든 국경선 자체를 초기화하겠다. >>'],
    ['AWACS 이글 아이', '주변에 지원 가능한 아군기는 없다. 지금부터는 완전한 1대1 결투다. 4분 안에 ADFX-02를 격추해 V2의 유도 링크를 끊어라!'],
  ],
  ingame: {
    start: [
      ['AWACS 이글 아이', '교전 개시! V2 대기권 진입까지 4분(240초) 남았다! ADFX-02가 상부 전술 레이저(TLS) 포드를 가동했다!', 4.5],
      ["솔로 윙 '픽시'", '<< 자, 살아남을 자격이 있는지 시험해 볼까, 친구! 이 눈부신 빛 속에서 춤춰보라고! >>', 4.5],
      ['AWACS 이글 아이', '놈의 레이저는 기수를 크게 휘두르며 공역을 휩쓴다! 붉은 빔의 회전 궤적을 읽고 수직 기동으로 사선을 벗어나라!', 4.8],
    ],
    phase2_mpbm: [
      ["솔로 윙 '픽시'", '<< 제법이군! 그렇다면 하늘을 통째로 태우는 산탄 폭풍은 어떨까! MPBM, 발사! >>', 4.4],
      ['AWACS 이글 아이', '경고! ADFX-02가 2페이즈 무장인 다목적 폭발 미사일(MPBM)로 전환했다! 놈은 미사일을 유도 없이 고속 로켓처럼 쏘지만, 근접신관과 폭발 반경이 엄청나게 넓다!', 5.2],
      ['AWACS 이글 아이', '폭발 지점에 거대한 화염 폭풍 구름이 남는다! 탄도 선상과 폭심지 반경 340미터 바깥으로 즉시 이탈해!', 4.6],
    ],
    phase3_ecm: [
      ["솔로 윙 '픽시'", '<< 아직도 날고 있나… 좋다, 모든 방어막을 전개하지! 뒤에서 숨어 쏘는 비겁한 공격은 더 이상 통하지 않는다. 정면으로 마주 보자고, 친구!! >>', 5.2],
      ['AWACS 이글 아이', 'ADFX-02가 통합 전자전·적외선 방어막(IEPWS)을 최대 출력으로 전개했다! 놈의 후방과 측면에서는 레이더 미사일도, 열추적(IR) 미사일도 모두 락온과 유도가 봉인된다!', 5.4],
      ['AWACS 이글 아이', '게다가 정면에서도 재밍 간섭 때문에 락온에 걸리는 시간이 평소보다 길어진다! 놈이 정면 승부(Head-On)를 걸어올 때 기수를 맞대고 정면에서 락온하거나 기관포로 숨통을 끊어라!', 5.5],
    ],
    v2_180: [
      ['AWACS 이글 아이', 'V2 대기권 재진입까지 3분(180초) 남았다! 페이스를 올려라!', 3.8],
    ],
    v2_120: [
      ['AWACS 이글 아이', 'V2 재진입까지 2분(120초)! 탄두 분리가 임박했다!', 3.8],
    ],
    v2_60: [
      ['AWACS 이글 아이', '남은 시간 1분(60초)!! 더 이상 지체할 시간이 없다! 정면에서 결판을 내라!', 4.2],
    ],
    v2_30: [
      ['AWACS 이글 아이', 'V2 기폭까지 30초 전!! 지금 당장 떨어뜨려!!', 3.6],
    ],
    bossKilled: [
      ["솔로 윙 '픽시'", '<< 크윽…! 결국… 네가 맞았다는 건가, 친구… 국경 없는 하늘은… 너희의 손에 맡기마… >>', 5.0],
      ['AWACS 이글 아이', 'ADFX-02 격추 및 유도 데이터링크 소실 확인!! V2 탄두가 대기권 상층에서 안전하게 자폭했다! 완벽한 1대1 승리다!', 5.2],
    ],
  },
  outro: [
    ['AWACS 이글 아이', '전략탄도미사일 V2의 공중 자폭과 ADFX-02 모르간의 완전 격추를 확인했다.'],
    ['AWACS 이글 아이', '누구도 돕지 못하는 고독한 하늘에서 최악의 실험기를 정면 승부로 꺾었군. 오늘 네가 보여준 비행은 전설로 남을 것이다. 귀환하라, 에이스.'],
  ],
};

ENEMY_ENCYCLOPEDIA[13] = [
  {
    clearKey: 'm13',
    name: "ADFX-02 Morgan — SOLO WING 'PIXY'",
    unit: '국경 없는 세계 (A World With No Boundaries) / V2 통제 실험기',
    modelKey: 'adfx02',
    col: [218, 222, 228],
    scale: [1, 1, 1],
    specs: '탑승 기체: ADFX-02 Morgan  |  내구도: 480  |  3페이즈 무장: TLS → MPBM(무유도 광역로켓) → IEPWS(후방락온 봉인 & 강제 헤드온)',
    lines: [
      '본작 협곡 돌파 작전 직후, 북부 아발론 댐 상공에서 전략탄도미사일 V2의 종말 유도를 통제하며 단독으로 결투를 걸어온 전진익 만능 실험기.',
      '1페이즈에서는 기수를 크게 휘두르며 고출력 레이저(TLS)로 하늘을 베고, 2페이즈에서는 유도 없이 고속 로켓처럼 날아가 반경 340미터의 거대 화염폭풍을 일으키는 산탄 미사일(MPBM)로 공역을 불태운다.',
      '마지막 3페이즈에서는 후방과 측면의 레이더 및 적외선(IR) 락온을 완전히 차단하는 IEPWS 방어막을 전개한 채, 플레이어에게 집요하게 정면 대결(Head-on Jousting)을 강요한다.'
    ],
    weapons: [
      {
        slot: 'TRINITY',
        label: '1페이즈 TLS 스위핑 · 2페이즈 MPBM 로켓 산탄 · 3페이즈 IEPWS 정면 결투',
        title: 'ADFX-02 3페이즈 전술 무장 체계',
        sub: '체력 구간별 무장 전환 및 3페이즈 후방·측면 락온 완전 봉인',
        lines: [
          '1페이즈의 TLS는 정밀도가 아주 높지 않으나 큰 호를 그리며 휩쓸기 때문에 배럴롤이나 수직 루프로 빔의 회전 평면을 벗어나야 한다.',
          '2페이즈의 MPBM은 근접신관과 피해 범위가 매우 크므로 로켓의 직진 축선에서 빠르게 이탈해야 하며, 3페이즈에서는 후방 추격 대신 마주 보고 교차하는 정면 각도(±32°)에서 기총과 미사일을 꽂아 넣어야 한다.'
        ]
      }
    ]
  }
];

AC_FLAVOR.adfx02 = [
  '구 벨카 공국이 국운을 걸고 개발한 전진익 카나드 대형 다목적 결전 실험 전투기(보스기 02 완전체 사양).',
  '동체 등 쪽의 고출력 전술 레이저 시스템 「ZOI-TLS」, 주익 하부의 반경 340m 광역 화염폭풍 미사일 「MPBM x4」, 후방 통합 방어체계 「IEPWS」 3대 특수무장을 단일 기체에 모두 통합 탑재하고도 풀 4기 동시 STT 레이더를 온전히 유지한다.',
  'X키로 「IEPWS」를 가동하는 12초 동안 적의 레이더·IR 락온 및 미사일 유도를 완벽 차단하며, 기수 정면 ±32° 공기흡입구를 제외한 후방·측면 296° 구역에서는 적 기총 피해마저 85% 감쇄시킨다(정면 헤드온 사격 시 100% 관통).',
  '코드네임 및 별칭은 「모르간(Morgan)」.'
];

WPN_FLAVOR['ZOI-TLS 레이저'] = {
  title: 'ZOI-TLS',
  sub: '동체 상부 고출력 연속 조사형 전술 레이저 포드 · 1.0초 차징 · 4.0초 연속 조사',
  lines: [
    'ADFX-02 모르간의 동체 상부 마운트에 장착된 화학 산소 요오드 고출력 전술 레이저 포드.',
    '단발 사격으로 끝나는 전자기 레일건과 달리 1.0초 차징 후 4.0초 동안 기수 정면으로 적색 고에너지 레이저 빔을 끊임없이 투사하며, 조종사가 기수를 돌려 다수의 적기나 거대 보스의 부위를 직접 긋듯이 태워버릴 수 있다.',
    '빛의 속도로 탄착하므로 리드 오차가 전혀 없어 고속 회피 중인 에이스 전투기나 원거리 함선 방공 포탑을 즉각 무력화하는 데 압도적인 위력을 발휘한다.',
    '약칭은 전술 레이저 시스템을 뜻하는 「TLS」.'
  ]
};

WPN_FLAVOR['MPBM (Hypersthene)'] = {
  title: 'MPBM Hypersthene',
  sub: '대거대무기 전략 광역 유도 미사일 · 4발 · 반경 340m · 40초 재장전',
  lines: [
    '집속 산탄 폭발 탄두를 내장해 공중 편대와 지상·해상 요새, 거대 병기를 한꺼번에 초토화하는 ADFX-02 전용 대구경 다목적 폭발 미사일.',
    '플레이어 운용 시 전방 표적이나 M키 전술 지도 지정 좌표로 정밀 유도되며, 표적 95m 이내에 접근하면 근접신관이 작동해 반경 340m에 달하는 거대한 화염 폭풍 구체를 형성한다.',
    '재장전 시간이 40초로 길고 총 4발로 제한되므로, 적 편대가 밀집한 순간이나 다수 부위가 뭉친 보스 기체 중앙을 겨냥해 발사할 때 최대의 전과를 올린다.',
    '코드네임은 자소휘석 광물에서 유래한 「하이퍼스신(Hypersthene)」.'
  ]
};

WPN_FLAVOR['IEPWS (ECM+DIRCM)'] = {
  title: 'IEPWS',
  sub: '후방·측면 296° 미사일 차단 & 기총 피해 85% 감쇄 통합 방어체계 · X키 가동',
  lines: [
    'ADFX-02 모르간 동체 후방에 상시 통합 탑재되는 전자전 재머·지향성 적외선 방해·에너지 방어막 복합 시스템.',
    '풀 4기 동시 STT 레이더 성능을 전혀 훼손하지 않으면서도 X키 가동 시 12초 동안 적의 레이더·적외선 락온과 접근 미사일 유도를 완벽하게 차단한다.',
    '가동 중에는 기수 정면 ±32° 공기흡입구를 제외한 후방·측면 296° 전 구역에서 적 기총 피해마저 85% 감쇄시키므로, 위기 탈출과 다수 적기 포위망 돌파의 절대적 보험이 된다.',
    '약칭은 통합 전자·광학 방호 무장 체계를 뜻하는 「IEPWS」.'
  ]
};


// =====================================================================
// 기체별 최적 코너 속도(Corner Speed) 및 저속 / 중속 / 고속 선회 특성 프로필
// - 기존 BFM_PROFILE.cornerSpd(m/s)가 AI 참조용으로만 쓰이고 실제 플레이어 기체 조종에는 반영되지 않던 문제를 해결!
// - band: 'LOW' (저속·고받음각 특화) | 'MID' (중속 지속선회 특화) | 'HIGH' (고속·초음속 기동 특화)
// - optKt: 최적 코너 속도(kt). 이 속도에 가까울수록 피치·롤·FCS 한계 선회율 보너스(peakMul)와 유도항력 감소 효과가 극대화됨!
// - bandHalfKt: 최적 속도 판정 반폭(kt). |현재속도 - optKt| <= bandHalfKt 구간에서 코너 속도 보너스 활성
// - lowDrop: 최적 속도보다 느릴 때(저속 구간) 선회력 감쇠율 (LOW 특화기는 감쇠가 매우 적고, HIGH 특화기는 저속에서 둔해짐)
// - highDrop: 최적 속도보다 빠를 때(고속 구간) 조종면 잠김(Mach Stiffening) 감쇠율 (HIGH 특화기는 초음속에서도 선회력 유지!)
// - dragRelief: 최적 코너 속도 구간에서 선회 시 발생하는 유도항력 추가 경감률 (최대 18% 에너지 보존)
// =====================================================================
const SPEED_AGILITY_PROFILE = {
  // [1] 저속·고받음각 특화
  a10:       { band: 'LOW',  label: '저속 선회 특화', optKt: 275, bandHalfKt: 75,  peakMul: 1.24, lowFloor: 0.96, highFloor: 0.68, dragRelief: 0.16 },
  su25sm3:   { band: 'LOW',  label: '저속 근접지원 선회 특화', optKt: 295, bandHalfKt: 80,  peakMul: 1.22, lowFloor: 0.95, highFloor: 0.70, dragRelief: 0.15 },
  ac130:     { band: 'LOW',  label: '저속 선회 특화', optKt: 240, bandHalfKt: 65,  peakMul: 1.15, lowFloor: 0.95, highFloor: 0.72, dragRelief: 0.12 },
  f18:       { band: 'LOW',  label: '저속·고받음각 특화', optKt: 335, bandHalfKt: 85,  peakMul: 1.24, lowFloor: 0.96, highFloor: 0.78, dragRelief: 0.15 },
  ea18g:     { band: 'LOW',  label: '저속·고받음각 특화', optKt: 345, bandHalfKt: 85,  peakMul: 1.20, lowFloor: 0.94, highFloor: 0.76, dragRelief: 0.14 },
  su33:      { band: 'LOW',  label: '함재 카나드 저속 기동 특화', optKt: 350, bandHalfKt: 92,  peakMul: 1.24, lowFloor: 0.96, highFloor: 0.83, dragRelief: 0.15 },
  su35:      { band: 'LOW',  label: '저속·포스트스톨 특화', optKt: 355, bandHalfKt: 95,  peakMul: 1.26, lowFloor: 0.98, highFloor: 0.85, dragRelief: 0.16 },
  su27:      { band: 'LOW',  label: '플랭커 고받음각 기동 특화', optKt: 365, bandHalfKt: 92,  peakMul: 1.24, lowFloor: 0.95, highFloor: 0.84, dragRelief: 0.15 },
  rafale:    { band: 'LOW',  label: '중저속 전영역 특화', optKt: 375, bandHalfKt: 95,  peakMul: 1.22, lowFloor: 0.94, highFloor: 0.86, dragRelief: 0.16 },
  rafale_f5: { band: 'LOW',  label: '중저속 전영역 특화', optKt: 380, bandHalfKt: 95,  peakMul: 1.24, lowFloor: 0.95, highFloor: 0.88, dragRelief: 0.17 },
  mig29smt:  { band: 'LOW',  label: '근접 도그파이트 선회 특화', optKt: 375, bandHalfKt: 90,  peakMul: 1.23, lowFloor: 0.94, highFloor: 0.82, dragRelief: 0.15 },

  // [2] 중속 지속선회 특화
  f35c:      { band: 'MID',  label: '중속 선회 특화', optKt: 390, bandHalfKt: 90,  peakMul: 1.20, lowFloor: 0.84, highFloor: 0.84, dragRelief: 0.15 },
  f35b:      { band: 'LOW',  label: '저속·고받음각 STOVL 특화', optKt: 350, bandHalfKt: 95,  peakMul: 1.24, lowFloor: 0.96, highFloor: 0.82, dragRelief: 0.16 },
  f35c_nuke: { band: 'MID',  label: '중속 선회 특화', optKt: 390, bandHalfKt: 90,  peakMul: 1.20, lowFloor: 0.84, highFloor: 0.84, dragRelief: 0.15 },
  kf21:      { band: 'MID',  label: '중속 균형선회 특화', optKt: 420, bandHalfKt: 95,  peakMul: 1.23, lowFloor: 0.86, highFloor: 0.88, dragRelief: 0.17 },
  kf21_b2:   { band: 'MID',  label: '중속 다목적 선회 특화', optKt: 425, bandHalfKt: 95,  peakMul: 1.23, lowFloor: 0.86, highFloor: 0.88, dragRelief: 0.17 },
  kf21_b3:   { band: 'MID',  label: '중고속 스텔스 선회 특화', optKt: 440, bandHalfKt: 100, peakMul: 1.24, lowFloor: 0.87, highFloor: 0.91, dragRelief: 0.17 },
  f16:       { band: 'MID',  label: '중속 지속선회 특화', optKt: 430, bandHalfKt: 95,  peakMul: 1.25, lowFloor: 0.82, highFloor: 0.86, dragRelief: 0.18 },
  f16v:      { band: 'MID',  label: '중속 지속선회 특화', optKt: 435, bandHalfKt: 95,  peakMul: 1.26, lowFloor: 0.84, highFloor: 0.88, dragRelief: 0.18 },
  su34:      { band: 'MID',  label: '중속 안정선회 특화', optKt: 440, bandHalfKt: 90,  peakMul: 1.16, lowFloor: 0.80, highFloor: 0.82, dragRelief: 0.12 },
  cfa44:     { band: 'MID',  label: '중속 고기동 특화', optKt: 410, bandHalfKt: 105, peakMul: 1.25, lowFloor: 0.90, highFloor: 0.90, dragRelief: 0.17 },
  adfx02:    { band: 'MID',  label: '중·고속 전진익 특화', optKt: 420, bandHalfKt: 110, peakMul: 1.25, lowFloor: 0.90, highFloor: 0.92, dragRelief: 0.17 },
  pwmk1:     { band: 'MID',  label: '전영역 코디움 기동', optKt: 425, bandHalfKt: 120, peakMul: 1.26, lowFloor: 0.94, highFloor: 0.94, dragRelief: 0.18 },
  x40:       { band: 'MID',  label: '전영역 박스윙 기동', optKt: 430, bandHalfKt: 120, peakMul: 1.26, lowFloor: 0.94, highFloor: 0.95, dragRelief: 0.18 },

  // [3] 고속·초음속 기동 특화
  ef2000:    { band: 'HIGH', label: '고속 델타·카나드 에너지전 특화', optKt: 465, bandHalfKt: 110, peakMul: 1.25, lowFloor: 0.86, highFloor: 0.95, dragRelief: 0.17 },
  su57:      { band: 'HIGH', label: '중고속·초음속 기동 특화', optKt: 470, bandHalfKt: 110, peakMul: 1.24, lowFloor: 0.86, highFloor: 0.95, dragRelief: 0.16 },
  j20:       { band: 'HIGH', label: '고속 장거리 슈퍼크루즈 특화', optKt: 480, bandHalfKt: 112, peakMul: 1.23, lowFloor: 0.82, highFloor: 0.95, dragRelief: 0.16 },
  f22:       { band: 'HIGH', label: '고속·슈퍼크루즈 기동 특화', optKt: 485, bandHalfKt: 115, peakMul: 1.25, lowFloor: 0.85, highFloor: 0.96, dragRelief: 0.17 },
  f15:       { band: 'HIGH', label: '고속 에너지전 특화', optKt: 490, bandHalfKt: 110, peakMul: 1.22, lowFloor: 0.76, highFloor: 0.94, dragRelief: 0.15 },
  f15ex:     { band: 'HIGH', label: '고속 에너지전 특화', optKt: 495, bandHalfKt: 110, peakMul: 1.22, lowFloor: 0.76, highFloor: 0.94, dragRelief: 0.15 },
  su24:      { band: 'HIGH', label: '고속 저공돌파 특화', optKt: 500, bandHalfKt: 105, peakMul: 1.15, lowFloor: 0.74, highFloor: 0.90, dragRelief: 0.12 },
  b1b:       { band: 'HIGH', label: '저공 고속 침투 폭격 특화', optKt: 525, bandHalfKt: 115, peakMul: 1.15, lowFloor: 0.70, highFloor: 0.92, dragRelief: 0.11 },
  mig31:     { band: 'HIGH', label: '초고속 요격 기동 특화', optKt: 580, bandHalfKt: 135, peakMul: 1.20, lowFloor: 0.66, highFloor: 0.98, dragRelief: 0.14 },
  mig31k:    { band: 'HIGH', label: '초고속 타격 기동 특화', optKt: 590, bandHalfKt: 135, peakMul: 1.18, lowFloor: 0.65, highFloor: 0.98, dragRelief: 0.14 },
  tu22:      { band: 'HIGH', label: '고속 순항폭격 특화', optKt: 540, bandHalfKt: 120, peakMul: 1.14, lowFloor: 0.68, highFloor: 0.92, dragRelief: 0.10 },
};

function getSpeedAgilitySpec(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return (k && SPEED_AGILITY_PROFILE[k]) || SPEED_AGILITY_PROFILE.f16;
}

// 현재 대기속도(spdKt)에서 기체의 최적 코너 속도 일치도(closeness: 0.0~1.0) 및 실제 물리 선회 배율(turnMul, rollMul, dragMul) 산출
function calcSpeedAgility(acOrKey, spdKt) {
  const spec = getSpeedAgilitySpec(acOrKey);
  const opt = spec.optKt || 420;
  const half = spec.bandHalfKt || 95;
  const diff = spdKt - opt; // 음수: 최적속 아래(저속), 양수: 최적속 위(고속)
  const absDiff = Math.abs(diff);

  // 최적속도 일치도(0~1): optKt에서 1.0, ±(half * 1.45) 바깥에서 0.0으로 부드럽게(smoothstep) 감쇠
  const normD = clamp(absDiff / (half * 1.45), 0, 1);
  const closeness = 1 - normD * normD * (3 - 2 * normD);

  let turnMul;
  if (diff < 0) {
    // 최적속도보다 느릴 때: optKt(peakMul) -> 저속 하한(lowFloor)으로 보간
    const lowSpan = Math.max(120, opt - 130);
    const lowFrac = clamp(-diff / lowSpan, 0, 1);
    const baseLow = 1.0 - (1.0 - (spec.lowFloor || 0.80)) * lowFrac;
    turnMul = baseLow + (spec.peakMul - baseLow) * closeness;
  } else {
    // 최적속도보다 빠를 때: optKt(peakMul) -> 고속 하한(highFloor)으로 보간
    const highSpan = Math.max(200, 320);
    const highFrac = clamp(diff / highSpan, 0, 1);
    const baseHigh = 1.0 - (1.0 - (spec.highFloor || 0.85)) * highFrac;
    turnMul = baseHigh + (spec.peakMul - baseHigh) * closeness;
  }

  const rollMul = 1.0 + (turnMul - 1.0) * 0.65;
  const dragMul = 1.0 - (spec.dragRelief || 0.14) * closeness;
  return {
    spec,
    optKt: opt,
    diffKt: diff,
    closeness, // 1에 가까울수록 최적속도(파란색), 0에 가까울수록 최적속 위(흰색) 또는 아래(빨간색)
    turnMul,
    rollMul,
    dragMul,
  };
}


// =====================================================================
// [SP 캠페인 (The Unsung Aces: bird of War) 본편 분리 & 2092년 프롤로그 시퀀스 + AM1~AM3 대본/편대 기체 구성 반영]
// - 기본편 정규 미션 M1 ~ M6 올클리어 시 해금 (.5 히든 미션인 M5.5, M6.5는 조건에서 제외)
// - 최초 SP 캠페인 모드 진입 시 2092년 나래이션 5문단 + 타이틀 카드 3연속 시퀀스 출력
// - 가루다/스트라이더/조커 유지, 솔(Su-35S), 웨일(F/A-18E), 베리타스(F-16V), 안티레인(1:F-15EX, 2:EA-18G, 3:F-16V, 4:F-35C), 스파이더(Su-35S)
// =====================================================================
Object.assign(SPEAKER_STYLE, {
  "솔 1 '미하이'": { role: 'SOL 1 / 에루지아 제68실험비행대 (Su-35S)', col: '#ff9a3c' },
  '솔 편대': { role: 'SOL SQUADRON (Su-35S)', col: '#ff9a3c' },
  'IAF 전략 통신망': { role: '국제 정전 유지 기구군 광역 채널', col: '#9ef5c0' },
  'IAFS 아비도스 관제실': { role: '빅 웨일 컨트롤 / IAFS 아비도스', col: '#9ef5c0' },
  'IAFS 아비도스 함장': { role: 'IAFS 아비도스 기함 함장', col: '#9ef5c0' },
  'IAFS 트리니티 함장': { role: '캐셜롯 / IAF 극지함대', col: '#9ef5c0' },
  'IAFS 트리니티 통신병': { role: '캐셜롯 통신실', col: '#ffb36a' },
  'IAFS 밀레니엄 함장': { role: '레비아탄 / IAF 극지함대', col: '#8de4ff' },
  'IAFS 밀레니엄 무장장': { role: '레비아탄 전술무장실', col: '#8de4ff' },
  'IAFS 밀레니엄 음탐장': { role: '레비아탄 소나실 (코유키)', col: '#ff9ec6' },
  'IAFS 게헨나 함장': { role: '포트발 함장 (마코토)', col: '#ff7a6a' },
  'IAFS 게헨나 부장': { role: '포트발 부함장 (이로하)', col: '#ff9a8a' },
  'IAFS 게헨나 통신병': { role: '포트발 통신실', col: '#ffb36a' },
  'IAFS 게헨나 전탐장': { role: '포트발 레이더실', col: '#ffb36a' },
  "웨일 1 '호시노'": { role: 'WHALE 1 / IAF 해군 전투비행대장 (F/A-18E)', col: '#ff9ec6' },
  "웨일 2 '노노미'": { role: 'WHALE 2 / IAF 해군 전투비행대 (F/A-18E)', col: '#ffd24a' },
  "웨일 3 '시로코'": { role: 'WHALE 3 / IAF 해군 전투비행대 (F/A-18E)', col: '#6cf' },
  "웨일 4 '세리카'": { role: 'WHALE 4 / IAF 해군 전투비행대 (F/A-18E)', col: '#ff7a8a' },
  "AWACS '아야네'": { role: 'IAF 해군 공중 작전통제관', col: '#7dff8a' },
  '알리콘 함장': { role: '잠수항공순양함 알리콘 함장', col: '#ff5a4a' },
  '함장 에이해브': { role: '잠수항공순양함 알리콘 함장 [AHAB]', col: '#ff4a3a' },
  '알리콘 기관장': { role: '잠수항공순양함 알리콘 기관실', col: '#ff8a6a' },
  '알리콘 무장장': { role: '잠수항공순양함 알리콘 포술장', col: '#ff8a6a' },
  '알리콘 승조원': { role: '잠수항공순양함 알리콘 승조원', col: '#ff8a6a' },
  '알리콘 항공대': { role: '알리콘 함재 비행대 [유니콘]', col: '#ff8a6a' },
  '핍': { role: '알리콘 함재기 파일럿', col: '#ffb38a' },
  "유니콘 1-1 '핍'": { role: '알리콘 항공대장 (Rafale M)', col: '#ff6a5a' },
  '유니콘 2-3': { role: '알리콘 항공대 (Rafale M)', col: '#ff6a5a' },
  '스텁': { role: '알리콘 승조원', col: '#ffb38a' },
  'AWACS 벨루가': { role: 'IAF 공중 작전통제관', col: '#ffd24a' },
  "안티레인 1 '루니샤'": { role: 'ANTI-RAIN 1 / 편대장 (F-15EX)', col: '#7dff8a' },
  "안티레인 2 '아스테리아'": { role: 'ANTI-RAIN 2 / 전자전기 (EA-18G)', col: '#8de4ff' },
  "안티레인 3 '소프'": { role: 'ANTI-RAIN 3 / 다목적기 (F-16V)', col: '#ff9ec6' },
  "안티레인 4 '로벨라'": { role: 'ANTI-RAIN 4 / 스텔스기 (F-35C)', col: '#ffd24a' },
  'IAF 의무병': { role: 'IAF 육군 제11사단 의무대', col: '#9ef5c0' },
  '에이브람스 중위': { role: 'IAF 육군 제11사단 공병장교', col: '#9ef5c0' },
  'IAF 육군 14사단': { role: 'IAF 육군 공병·기갑부대', col: '#9ef5c0' },
  '육상전함 부장': { role: '타르판급 육상전함 1번함 부함장', col: '#ff8a6a' },
  '육상전함 기관장': { role: '타르판급 육상전함 1번함 기관실', col: '#ff8a6a' },
  '육상전함 승조원': { role: '타르판급 육상전함 1번함 승조원', col: '#ffa68a' },
  '윌리엄 오버슈타인': { role: '타르판급 육상전함 1번함 지휘관', col: '#ff5a4a' },
  '그레이': { role: '타르판급 육상전함 1번함 참모', col: '#ff9a8a' },
  '조수호 상사': { role: 'IAF 육군 제11사단 공병대 상사', col: '#9ef5c0' },
  '나카무라 병장': { role: 'IAF 육군 제11사단 공병대 병장', col: '#9ef5c0' },
  'IAF 공병대': { role: 'IAF 육군 제11사단 공병 특공대', col: '#9ef5c0' },
  "스파이더 1 '몰리도'": { role: 'SPIDER 1 / 적 호위 에이스 (Su-35S)', col: '#ff4a6a' },
  '캄프페 대령': { role: 'IAF 극지작전사령부 지휘관', col: '#9ef5c0' },
  'AWACS 아테나': { role: 'IAF 극지 공중 작전통제관', col: '#ffd24a' },
  "AWACS '아테나'": { role: 'IAF 극지 공중 작전통제관', col: '#ffd24a' },
  "베이커리 1 '멘도'": { role: 'BAKERY 1 / IAF 극지 정예 편대장', col: '#7dff8a' },
  "베이커리 2 '제퓨티'": { role: 'BAKERY 2 / IAF 극지 정예 편대', col: '#8de4ff' },
  "베이커리 3 '칼'": { role: 'BAKERY 3 / IAF 극지 정예 편대', col: '#ffd24a' },
  "베이커리 4 '제본'": { role: 'BAKERY 4 / IAF 극지 정예 편대', col: '#a8f0c6' },
  'NSF 엔지니어': { role: '신 주권 전선 샹들리에 시설 기술진', col: '#ff9a7a' },
  'NSF 병사': { role: '신 주권 전선 샹들리에 방어병력', col: '#ff9a7a' },
  'NSF 오퍼레이터': { role: '신 주권 전선 샹들리에 관제실', col: '#ff8a6a' },
  '키릴 소위': { role: '신 주권 전선 샹들리에 부관', col: '#ff7a6a' },
  '베리아 사령관': { role: '신 주권 전선 샹들리에 사령관', col: '#ff4a4a' },
  "웨어울프 1 '올레그'": { role: 'WEREWOLF 1 / 구 ESF 북해 에이스 편대장', col: '#ff5a6a' },
  "웨어울프 2 '슈가'": { role: 'WEREWOLF 2 / 구 ESF 극지 에이스', col: '#ff6a9a' },
  'TCAS Gen.3 Deepseek': { role: '샹들리에 열제어·지반경보 AI', col: '#ff3a5a' },
});

function isBaseCampaignAllCleared() {
  if (typeof MISSION_CLEARS === 'undefined') return false;
  return !!(
    MISSION_CLEARS.m1 &&
    MISSION_CLEARS.m2 &&
    MISSION_CLEARS.m3 &&
    MISSION_CLEARS.m4 &&
    MISSION_CLEARS.m5 &&
    MISSION_CLEARS.m6
  );
}

let SP_INTRO_SEEN = false;
function loadSpIntroSeen() {
  try {
    SP_INTRO_SEEN = localStorage.getItem('fs_sp_intro_seen') === '1';
  } catch (e) {}
}
function markSpIntroSeen() {
  SP_INTRO_SEEN = true;
  try {
    localStorage.setItem('fs_sp_intro_seen', '1');
  } catch (e) {}
}
loadSpIntroSeen();

const SP_CAMPAIGN_PROLOGUE = [
  ['나래이션', '2092년, 세계가 태평양 조약기구와 유라시아 합중국 연맹으로 갈라서 지구상에서의 마지막 정규전을 벌인 이후'],
  ['나래이션', '지구상의 인류는 PTO의 주도로 하나의 통일 정치 체제, 지구 통합 정부의 이름아래 뭉치게 되었다.'],
  ['나래이션', "그러나, 전쟁은 아직 끝나지 않았다. '나침반' 스트레이와 편대원들의 노력에도 불구하고, ESF의 잔당은 저항 활동을 이어가며 세계를 혼란에 빠뜨린다."],
  ['나래이션', 'ESF군의 동부 군구 부대를 전신으로 하는 불법 무장조직. 신 주권 전선(NSF)은, 이전 전쟁 가운데 비밀리에 개발된 신무기들을 확보하여 새로운 전쟁을 시작한다.'],
  ['나래이션', '그리고 지금, 지구 통합 정부가 새로운 시대의 평화를 위해 설립한 군사 조직. 국제 정전 유지 기구군 IAF의 항공 부대가 수많은 전쟁의 업화를 피해갔던 포인트 니모의 바다를 향해 출발한다.'],
  ['게임 타이틀 1', 'Studio ACT&FINDER present'],
  ['게임 타이틀 2', 'Original Story by Arosaegim-Hinew'],
  ['게임 타이틀 3', 'The Unsung Aces: bird of War'],
];

function getSpPrologueLines(W) {
  return SP_CAMPAIGN_PROLOGUE.map(([spk, tx]) => {
    const isTitleCard = spk === '게임 타이틀 1' || spk === '게임 타이틀 2' || spk === '게임 타이틀 3' || spk === '타이틀';
    const m = speakerMeta(spk);
    return {
      speaker: m.name,
      role: m.role,
      col: spk === '게임 타이틀 3' ? '#ffd24a' : m.col,
      text: formatLineText(tx, W),
      isFinalTitle: isTitleCard,
      titleTier: spk,
    };
  });
}

// AM1(M7), AM2(M8), AM3(M9) 최신 시나리오 대본 및 2092년 후속 시점(The Unsung Aces: bird of War) 전면 반영
(function applyAm1ToAm3Scripts() {
  if (typeof SP_MISSION_META !== 'undefined') {
    SP_MISSION_META[7]  = { code: 'SP1', eraTag: 'AFTER WAR',  eraKor: '전후 애프터 미션', full: 'AFTER MISSION 1', kor: '애프터 미션 1 (전후)', heroCallsign: "나이트 3 '보라매'", heroUnit: 'IAF 파견 나이트 편대' };
    SP_MISSION_META[8]  = { code: 'SP2', eraTag: 'AFTER WAR',  eraKor: '전후 애프터 미션', full: 'AFTER MISSION 2', kor: '애프터 미션 2 (전후)', heroCallsign: "웨일 1 '호시노'", heroUnit: 'IAF 해군 웨일 편대' };
    SP_MISSION_META[9]  = { code: 'SP3', eraTag: 'AFTER WAR',  eraKor: '전후 애프터 미션', full: 'AFTER MISSION 3', kor: '애프터 미션 3 (전후)', heroCallsign: "안티레인 1 '루니샤'", heroUnit: 'IAF 안티레인 편대' };
    SP_MISSION_META[10] = { code: 'SP4', eraTag: 'AFTER WAR',  eraKor: '전후 애프터 미션', full: 'AFTER MISSION 4', kor: '애프터 미션 4 (전후)', heroCallsign: "베이커리 1 '멘도'", heroUnit: 'IAF 베이커리 편대' };
    SP_MISSION_META[12] = { code: 'SP5', eraTag: 'SIDE STORY', eraKor: '본편 이면 외전',   full: 'SIDE STORY 1',    kor: '이면 외전 · 스톤헨지', heroCallsign: '스페셜 오퍼레이터', heroUnit: '연합 스톤헨지 공중타격대' };
    SP_MISSION_META[13] = { code: 'SP6', eraTag: 'SIDE STORY', eraKor: 'M6 동시각 외전',   full: 'SIDE STORY 2',    kor: '이면 외전 · ZERO (M6 직후)', heroCallsign: "가름 1 '사이퍼'", heroUnit: '우스티오 공군 제66비행대 [GALM]' };
  }

  // ==================== AM1 (Mission 7): 애프터 미션 1. 정의와 자유 ====================
  SCENARIO[7] = {
    title: '애프터 미션 1. 정의와 자유',
    subtitle: '시각: [][][][]. 포인트 니모, 센터 프라임 인근.',
    intro: [
      ["나이트 2 '라이트닝'", '도는 하얀 도화지~ 레는 둥근 레코드~'],
      ["나이트 2 '라이트닝'", '미는 미끌 미끄럼~ 파는 예쁜 파랑새~'],
      ["나이트 3 '보라매'", '파견 나가는건데, 뭐가 그렇게 즐거워? 라이트닝.'],
      ["나이트 2 '라이트닝'", '헤헤, 그거야 오랜만에 비행하는거니까 그렇지!'],
      ['이타노 레이', '그래. 전쟁 끝나고 한동안 에어쇼에나 불려갔으니까.'],
      ['이타노 레이', '자, 나이트 편대. 이번 임무는 간단해. 포인트 니모에 지어지고 있는 궤도 엘리베이터 건설 현장 감시야.'],
      ['이타노 레이', '이곳은 지구 통합 정부의 주요 인프라가 될 곳이니까, 아마 NSF가 호시탐탐 노리고 있겠지.'],
      ['이타노 레이', '그래도 뭐…우리가 할 일은 가끔씩 나타나는 유라시아 잔당 찌끄래기 처리밖에 없을걸?'],
      ['UEG 민간 통신', 'ㅈ, 저건 뭐야? 뭔가 커다란 게 온다! 다들 장비 버리고 튀어! 응야아아악!!'],
      ["나이트 3 '보라매'", '…편대장님…부정타는 말 하는 버릇 좀 고치라니까…!'],
      ['이타노 레이', 'ㅈ, 잠깐. 이게 왜 내 잘못인데?'],
      ['이타노 레이', '나이트 편대, 모두 전속력으로! 무슨 일인지는 몰라도 큰일이다!'],
    ],
    ingame: {
      start: [
        ['AWACS 나이트워치', '나이트 편대. 작전 지역 인근에 대형 비행체가 감지되었습니다. 레이더 반응으로 보아 약 1.1km급입니다.', 4.5],
        ["나이트 3 '보라매'", '1km가 넘는 비행체라고? 그런 게 날아다니는게 물리적으로 말이 돼!? 크기가 커질 수록 부피와 무게는 세제곱이 되잖아!', 4.8],
        ["나이트 4 '슬램'", '요즘 시대에 그런 과학을 논해봤자…', 3.0],
        ['이타노 레이', '물리 수업도 좋지만, 일단 저 녀석을 박살내야겠는데. 이런 곳에 저런 상식적이지 않은 무기를 가져다놓을 놈은 하나 뿐이야.', 4.8],
        ["나이트 2 '라이트닝'", 'NSF…!', 2.2],
        ['이타노 레이', '나이트워치. 저 커다란 놈을 분석할 수 있어?', 3.4],
        ['AWACS 나이트워치', '데이터베이스에 저런 기체가…있습니다. ESF군이 카자흐스탄에서 개발하던 병기와 거의 일치합니다.', 4.4],
        ['AWACS 나이트 워치', '정식 명칭은 공중무인기모함 아스널 버드. 그 중에서도 정식 배치형인 AAS-02 저스티스함인 것 같습니다.', 4.6],
        ['이타노 레이', '공중항모라도 만들었다는거야? 허, 세상에.', 3.4],
      ],
      uavSwarm1: [
        ["나이트 3 '보라매'", '타겟…아스널 버드로부터 소형 비행체 사출!', 3.2],
        ["나이트 4 '슬램'", '함재기인 MQ-101인 것 같군. 근접해서 모함을 노리면…', 3.6],
        ["나이트 2 '라이트닝'", '엄마야! 뭐가 지나간거야!?', 2.8],
        ['AWACS 나이트워치', '고열원 반응 확인. 근접방어용 순간조사형 광학병기 체계입니다!', 4.0],
        ["나이트 2 '라이트닝'", '그, 근접 뭐?', 2.2],
        ['이타노 레이', '레이저라고! 함부로 저 녀석 밑에 접근하면 전기 통닭이 될거야!', 4.0],
        ["나이트 3 '보라매'", '상단에는 공대공 미사일이 탑재되어 있어요. 원거리는 함재기, 근거리는 미사일이랑 레이저…난공불락이라고요!', 4.6],
        ['이타노 레이', '포기하기는 일러. 어차피 공중전은 상대가 못 날게 하는거야.', 3.8],
        ['이타노 레이', '나이트 편대, 놈의 프로펠러를 무력화한다! 엔진이 없으면 아무리 강해도 의미없어!', 4.2],
      ],
      uavEmergency: [
        ['AWACS 나이트워치', '아스널 버드가 추진기 피격에 반응해 추가 함재기 MQ-101 편대를 사출했습니다!', 4.0],
      ],
      wave1_garuda: [
        ['AWACS 나이트 워치', '나이트 1. 작전 지역 밖에서 항적이 감지됩니다. 아군인 것 같습니다.', 3.8],
        ["가루다 2 '섐록'", '천사와 춤 출 준비는 됐나, 탈리스만?', 3.4],
        ["가루다 1 '탈리스만'", '물론이지, 섐록. 나이트 편대, 우리가 고공에서 저 새의 상단 무장을 공격하겠다.', 4.4],
        ['이타노 레이', '새 엠블렘…그 유명한 가루다 편대가 전장에 납시었군!', 3.8],
        ["가루다 1 '탈리스만'", '함재기들을 맡아주길 바란다. 이 빚은 저 미사일들로 갚겠다.', 4.0],
        ["가루다 2 '섐록'", '가족들이 기다리는 그레이스메리아로 돌아가기 전 까지 죽을 생각은 없어.', 4.2],
      ],
      wave2_joker: [
        ['AWACS 나이트 워치', '하아…하아…아스널 버드에서 고열원체 반응…큭…!', 3.6],
        ['이타노 레이', '나이트워치, 무리하지 마! 제길, 저 빔이 우리 프로듀서를 괴롭히고 있어.', 4.0],
        ['AWACS 딜러', '나는 여러분이 살아남는 쪽에 걸었는데, 포기하면 안되지.', 3.8],
        ['AWACS 나이트워치', '…딜러, 당신…!', 2.4],
        ["조커 4 '코스터'", '손이 부족한 것 같아서 도우러 왔어.', 3.2],
        ["조커 2 '벡스터'", '전쟁도 끝났으니 평화롭게 나무를 기르려고 했는데, 아직은 조종간을 놓을 때가 아닌가봐.', 4.4],
        ["조커 3 '타샤'", '레이가 같이 있으니까, 오래 걸리지 않을거야!', 3.4],
        ['이타노 레이', '응? 나?', 2.0],
        ["조커 1 '렉스'", '…나를 말하는거야.', 2.4],
        ["조커 1 '렉스'", '조커 편대. 아스널 버드의 후면 공격을 지원하겠다.', 3.6],
        ["나이트 2 '라이트닝'", '저 퍼스널 마크…시브의 날개야! 완전 팬인데! 나중에 사인해줘!', 4.0],
        ["조커 1 '렉스'", '네.', 1.8],
      ],
      wave3_strider: [
        ['AWACS 딜러', '패는 많을 수록 좋지만, 점점 지휘가 힘들어지는데.', 3.6],
        ['AWACS 롱 캐스터', '큰 식당에는 사람이 많이 필요하지. 안 그래?', 3.4],
        ["나이트 3 '보라매'", '또 지원군이…', 2.2],
        ["스트라이더 2 '카운트'", '아아. 들리나? 이쪽은 LRSSG의 카운트. 동부 전선에서 16기를 격추했지.', 4.2],
        ["스트라이더 4 '후셴'", '카운트, 이 망할 자식. 여기서도 거짓말이냐?', 3.4],
        ["스트라이더 3 '예거'", '카운트의 몇 안되는 장기니까. 발휘하게 해줘야지.', 3.6],
        ["스트라이더 1 '트리거'", '우리 스트라이더 편대가, 아스널 버드의 길을 막겠다.', 3.8],
        ["나이트 3 '보라매'", '세 줄의 파일럿…역시 트리거야! 아스널 버드 1호기도 저 편대에게 격추되었다고 하던데…!', 4.4],
        ["나이트 4 '슬램'", '연예인을 만난 기분인가보네, 보라매.', 3.2],
      ],
      wave4_support: [
        ["와스프 2 '앨런'", '어이, 이타노! 우리가 도착하기 전에 죽은 건 아니겠지?', 3.8],
        ['이타노 레이', '앨런! 제기랄, 헬멧 쓴 채로는 눈물을 못 닦는다고!', 3.8],
        ["와스프 4 '호킨스'", '또 전쟁이 일어났다길래, 우주에서 바로 내려왔지!', 3.6],
        ["와스프 3 '정현'", '플라스크도 같이 오면 좋았을텐데…', 3.0],
        ["와스프 1 '스트레이'", '…', 2.0],
        ["와스프 2 '앨런'", '스트레이가, 우리 와스프 편대에게 뒤를 맡기라는데!', 3.6],
        ["나이트 4 '슬램'", "저번 전쟁의 주역이었던 '나침반'의 재림…후훗, 그 실력을 한 번 볼까?", 4.2],
      ],
      wave5_support: [
        ["솔 1 '미하이'", '솔 편대. 저쪽에 합류해 세 줄을 돕도록 하지.', 3.6],
        ['솔 편대', '라저!', 2.2],
        ['이타노 레이', '세 줄의 라이벌이었던 대천사께서도 납셨나. 이건 이기지 않으면 중죄겠는데!', 4.2],
      ],
      wave6_support: [
        ['IAF 파일럿', '저 커다란 녀석을 함께 떨어뜨리자!', 3.2],
        ['IAF 파일럿', '우리도 시간 끌기는 충분히 할 수 있다고!', 3.4],
        ['이타노 레이', '계속해서 지원군이 오고있어. 이건…반드시 이긴다!', 3.8],
      ],
      wave7_grand: [
        ['AWACS 롱 캐스터', '전 연합 지원 편대 집결 완료! 나이트 편대를 중심으로 총공격을 가하라!', 4.4],
      ],
      mainPropRegen: [
        ['AWACS 나이트 워치', '프로펠러가 모두 멈췄습니다! 이제 곧…', 3.2],
        ["나이트 3 '보라매'", '…뭐야? 왜 아직도…날고 있지?', 3.0],
        ['AWACS 나이트워치', '프로펠러가…재기동? 말도 안돼, 완전히 파괴했을텐데!', 3.8],
        ['이타노 레이', '보라매. 네가 아까 전에 뭐라고 했더라? 저건 물리적으로 못 난다고 했잖아?', 4.2],
        ["나이트 3 '보라매'", '그건…단순한 물리 법칙이에요. 크기가 커질수록 질량과 부피는 세제곱으로 불어나요.', 4.4],
        ['이타노 레이', '그럼 저 무거운 게 어떻게 날고있을까?', 3.0],
        ["나이트 3 '보라매'", '크기와 장갑의 수준, 탑재 무장과 함재기를 고려하면 적어도 10만톤…', 4.0],
        ["나이트 3 '보라매'", '…편대장님. 어차피 이 상황 자체가 말이 안 되겠다, 문학적 상상력을 좀 발휘했는데…', 4.4],
        ["나이트 2 '라이트닝'", '뭐 공중 부양이겠지! 사이비 교주들이 쓰는 그거!', 3.4],
        ['이타노 레이', '그래. 정확히는 반중력이겠지. 이거야 원, 저 자식들은 집에서 외계인이라도 키우는거야?', 4.4],
        ["나이트 3 '보라매'", '하지만 그것도 맹점이 있어요. 원자로를 쓴다고 해도, 분명 중력에 반하는 힘을 내는데는 막대한 에너지가…', 4.6],
        ["나이트 4 '슬램'", '…전력을 외부에서 공급받는다면?', 2.8],
        ['이타노 레이', '빙고! 나이트워치. 이 공역의 에너지 반응을 찾을 수 있겠어?', 3.8],
        ['AWACS 나이트워치', '아스널 버드로 송신되는 마이크로파 신호가 잡혀요. 발신지는…궤도 엘리베이터!', 4.4],
        ['이타노 레이', '놈들이 저곳에 수작을 부렸군! 당장 부숴버리자!', 3.4],
        ["와스프 4 '호킨스'", '뭐? 안돼! 저거 우리가 첫번째로 타기로 했단 말이야!', 3.6],
        ["나이트 2 '라이트닝'", '전쟁 중에 그게 뭐가 중요해!?', 2.8],
        ["와스프 3 '정현'", '궤도 엘리베이터는, 인류 공동의 자산이에요. 여기에서 파괴해버리면…저희가 싸우는 의미도 없어요!', 4.6],
        ['이타노 레이', '소중하게 간직했다가 리본 커팅식에도 참여할테니까 누가 대책 좀 세워봐!', 4.2],
        ['코브', '(언제나 방법은 있어. 그게 사기나 속임수라도 말이지)', 3.6],
        ['이타노 레이', '어? 방금 누가 말한거야?', 2.6],
        ['UNKNOWN', '포기하지 마, 레이…', 2.4],
        ['이타노 레이', '이 목소리…하야세!?', 2.4],
        ["나이트 2 '라이트닝'", '뭐야? 우리 주파수를 어떻게 알아낸거야!?', 3.2],
        ["나이트 3 '보라매'", '오픈 채널이야. 궤도 엘리베이터의 통신 설비를 이용했나봐.', 3.8],
        ['텐도 케이', '들리십니까? 저희는 우주 개발 공단 소속의 유지보수팀, 필그림 1입니다.', 4.2],
        ["나이트 3 '보라매'", '궤도 엘리베이터의 우주비행사들인가?', 3.0],
        ['텐도 케이', '저희는, 인류의 우주 진출과 발전을 위한 초석인 궤도 엘리베이터가 전쟁의 도구로 쓰이는 것을 원하지 않습니다.', 4.8],
        ['하야세 히카리', '레이의 동료들이 만들어낸 평화를…우리도 지키고 싶어.', 3.8],
        ['하야세 히카리', '지금 승강기를 타고 마이크로파가 감지되는 곳 까지 내려가는 중이야. 조금만 더 버텨줘.', 4.4],
        ['이타노 레이', '히카리…', 2.0],
        ['이타노 레이', '모두 잘 들었지? 전원, 필그림 1이 도착할 때 까지 버틴다!', 3.8],
        ['이타노 레이', '전력 공급이 끊기면, 저 녀석은 반중력 장치를 못 쓸거야.', 3.8],
        ["나이트 3 '보라매'", '질량보다 더 강한 앙력을 만들어내지 못하면, 아스널 버드는 자기 무게를 못 버티고 자괴하겠죠!', 4.5],
        ["나이트 2 '라이트닝'", '무한 버티기 작전이다!!', 2.8],
      ],
      coreExposed: [
        ['하야세 히카리', '크흑…!', 2.0],
        ['텐도 케이', '하야세 씨, 괜찮아요?', 2.4],
        ['하야세 히카리', '괜찮아, 조금 흔들려서 놀란 것 뿐이야…', 3.2],
        ['ATAS Gen.5 Claude', '지면 시설까지 거리, 11km.', 2.8],
        ['텐도 케이', '여기가 마이크로파 반응이 가장 강해요. 내리죠.', 3.4],
        ['하야세 히카리', '조금…아니, 많이 떨려…', 2.8],
        ['텐도 케이', '제 손 잡아요. 천천히, 그렇지. 조심히 움직이죠.', 3.6],
        ["나이트 2 '라이트닝'", '조심히 빨리!!', 2.2],
        ["나이트 3 '보라매'", '재촉하지 마, 라이트닝. 그러다가 사고나면 작전은 완벽하게 망한다고!', 4.2],
        ['하야세 히카리', '…도착했어. 저게 아마 마이크로파 송신 모듈일거야…어떻게 하지?', 4.2],
        ['텐도 케이', '하아앗![금속 타격음]', 2.6],
        ['하야세 히카리', 'ㅋ, 케이?', 2.0],
        ['텐도 케이', '부숴버려요! 쇠지랫대든 뭐든 들고! 죽어라, 죽어! 이 망할 비행 고철!', 4.4],
        ['이타노 레이', '외람된 말이지만 아스널 버드는 죽일 수 있는 게…', 3.4],
        ['텐도 케이', '선박 살해라고 못 들어봤어요? 아무튼 공격할 준비나 해요!', 4.0],
        ['AWACS 나이트워치', '마이크로파 반응 소실! 아스널 버드…추락합니다!', 3.8],
        ["나이트 3 '보라매'", '공격은 안 멈췄어! 끝까지 저항할 셈인가…', 3.4],
        ['이타노 레이', '저런 물건을 굴리는데, 백업 시스템 같은 게 없을리가.', 3.4],
        ["나이트 3 '보라매'", '하지만, 전력 공급이 끊겼으니 이제 무적이 아니에요. 저희가 마무리해요! 하단부의 렉테나 기저부를 노려요!', 4.6],
      ],
      aasDestroyed: [
        ['AWACS 나이트워치', '동력 반응 소실! 아스널 버드…고도 하강! 추락합니다!', 4.2],
        ['IAF 전략 통신망', '(환호성)', 2.8],
        ["나이트 3 '보라매'", '이제…끝난거겠지?', 3.0],
        ['이타노 레이', '그래. 적어도 지금은.', 3.0],
        ['이타노 레이', '나이트 편대, 모두 수고했어. 이제 돌아가자고.', 3.8],
      ],
    },
    outro: [
      ['AWACS 나이트워치', '동력 반응 소실! 아스널 버드…고도 하강! 추락합니다!'],
      ['IAF 전략 통신망', '(환호성)'],
      ["나이트 3 '보라매'", '이제…끝난거겠지?'],
      ['이타노 레이', '그래. 적어도 지금은.'],
      ['이타노 레이', '나이트 편대, 모두 수고했어. 이제 돌아가자고.'],
    ],
  };

  // ==================== AM2 (Mission 8): 애프터 미션 2. 100만의 생명 ====================
  SCENARIO[8] = {
    title: '애프터 미션 2. 100만의 생명',
    subtitle: '시각: [][][][]. 남극 웨델해',
    intro: [
      ['나래이션', 'PTO와 ESF의 전쟁이 막을 내리기 직전, 팔디스키 잠수함 기지에서 한 척의 대형 함선이 출항했다.'],
      ['나래이션', '이미 ESF의 패배가 예견된 상황에서, 함장이 승조원들을 선동해 무단으로 항구에서 이탈한 것이었다.'],
      ['나래이션', '그 이름은, 잠수 항공순양함 알리콘. 종전 이후에도 모습을 드러내지 않은 ESF 최후의 잠수함 전력을 경계한 IAF는, 해군 소속의 전투 비행대를 남극해로 파견한다.'],
      ['나래이션', '한편. 차가운 남극의 심해에서는, 수많은 생명을 앗아갈 계획이 시작되고 있었다…'],
      ['IAFS 아비도스 관제실', '웨일 편대, 여기는 빅 웨일 컨트롤.'],
      ["웨일 1 '호시노'", '잘 들린다구~'],
      ["웨일 3 '시로코'", '응. 이번 작전명이 샤크 펀칭 작전이었지?'],
      ["웨일 2 '노노미'", '네! 커다란 상어를 잡는거에요~'],
      ["AWACS '아야네'", '이름은 상어가 아니지만요.'],
      ["웨일 4 '세리카'", '상어던 문어던 무슨 상관이야! 빨리 브리핑이나 해!'],
      ['IAFS 아비도스 함장', '알다시피, 우리의 목표는 구 ESF군의 비밀 병기인 알리콘이다.'],
      ['IAFS 아비도스 함장', '종전 이후로도 오랫동안 행방불명이었지만, 최근 해군 정보국이 소재를 파악하는 데 성공했지.'],
      ["베리타스 2 '코타마'", '여러 정보를 종합해봤을 때, 알리콘 함은 현재 웨델해에 위치한 것 같습니다.'],
      ["베리타스 2 '코타마'", 'IAF의 극지 방면 해군이 이미 해역을 봉쇄했지만…자세한 위치는 아직 특정되지 않았습니다. 그 위치를 확인하는 것이 웨일 편대 여러분의 역할입니다.'],
      ["웨일 4 '세리카'", '넓이만 280만 제곱 킬로미터인 바다에서 잠수함 한 척을 찾으라고? 사막에서 바늘 찾기잖아!'],
      ["베리타스 2 '코타마'", '네. 아마 통상적인 방법으로는 찾기 매우 어려울겁니다.'],
      ["베리타스 2 '코타마'", '하지만 이번 작전을 위해 세종 과학기지에서 공수받은 자기 이상 감지기를 사용한다면 이야기가 다르죠. 원래는 빙하 아래의 지질 층을 조사하는 데 사용하는 장비입니다.'],
      ["베리타스 2 '코타마'", '사막에서 바늘 찾기라고 하셨죠? 그 비유가 정확합니다. 그리고 저희에게는 금속 탐지기가 있죠.'],
      ["베리타스 2 '코타마'", '저희가 전달받은 MAD 장비는 하나 뿐입니다. 웨일 1의 기체에 장비해두었습니다.'],
      ["웨일 1 '호시노'", '이 아저씨가 통나무를 들어야 한다는 건가~ 자, 가보자고!'],
    ],
    ingame: {
      start: [
        ["웨일 1 '호시노'", '웨일 편대, 발함 완료~! 으헤, 역시 캐터펄트는 탈 때마다 허리가 아프다니깐.', 4.2],
        ['IAFS 트리니티 함장', '웨일 편대. 이쪽은 캐셜롯. 샤크 펀칭 작전에 참여한 걸 환영한다.', 3.8],
        ['IAFS 트리니티 함장', 'ASROC 미사일 발사 준비 완료. 신호하면 언제든지 날려줄 수 있다.', 3.8],
        ['IAFS 밀레니엄 함장', '이쪽은 레비아탄. 본함도 준비 완료했다.', 3.4],
        ['IAFS 게헨나 함장', '이쪽은 포트발. 저 상어에게 한 방 먹일 준비 끝났다.', 3.6],
        ["AWACS '아야네'", '웨일 1. MAD 장비는 수면과 가까운 곳에서 사용해야 신호를 잡아낼 수 있어요.', 4.0],
        ["웨일 1 '호시노'", '레이더 피하는 것 처럼 바다에 배를 붙이라는거지? 으헤, 간단하구만~', 4.0],
        ["웨일 2 '노노미'", '빨리 알리콘을 찾아내서, 나쁜 선원들을 혼내주는거에요!', 3.8],
        ["웨일 3 '시로코'", '응. 함선 약탈이야.', 2.8],
      ],
      madSignalChange: [
        ["웨일 1 '호시노'", '흐음…이쪽인가아~?', 3.0],
        ["웨일 4 '세리카'", '뭘 이렇게 꼭꼭 숨어있는거야! 숨바꼭질이냐!', 3.6],
      ],
      patrolSpawn: [
        ["AWACS '아야네'", '후속 대잠초계기가 기지에서 추가 이륙했어요! 탐색 해역 상공에서 대잠 포위망 축소 속도를 높이고 있어요!', 4.2],
      ],
      patrolUnderAttack: [
        ["AWACS '아야네'", '수중에서 솟구친 무인기들이 아군 초계기를 추격하고 있어요! 웨일 편대, 엄호를 부탁해요!', 4.2],
      ],
      patrolLost: [
        ["AWACS '아야네'", '아군 대잠초계기가 격추당했어요! 탐색 원이 줄어드는 속도가 느려지고 있어요!', 4.0],
      ],
      madConfirmed: [
        ["웨일 1 '호시노'", '으헤, 방금 뭐가 잡혔는데?', 2.8],
        ["AWACS '아야네'", '좌표 고정! 타겟…알리콘입니다!', 3.2],
        ['IAFS 아비도스 관제실', '웨일 편대, 여기는 빅 웨일 컨트롤. 웨일 1이 포착한 좌표에서 통신 신호가 감지됐다.', 4.2],
        ['IAFS 아비도스 관제실', '아군 통신 주파수로 송출하겠다.', 3.0],
        ['알리콘 부장', '함장님. 소나에 큰 소음이 포착되었습니다. 전투기로 추정됩니다.', 3.8],
        ['알리콘 함장', 'PTO가 우리를 찾아낸건가? 하! 가소롭긴…', 3.4],
        ['IAFS 아비도스 함장', '위치를 알아냈는데 뭘 꾸물거리고 있나! 전 함대, 무장 개방!', 3.8],
        ['IAFS 밀레니엄 함장', 'VLS 개방! ASROC, 발사 준비!', 3.0],
        ['IAFS 밀레니엄 무장장', 'VLS 개방! ASROC 발사 준비!', 3.0],
        ["AWACS '아야네'", '좌표 수신합니다! 화력 유도 준비!', 3.2],
        ['IAFS 게헨나 함장', '키히힛…우리 게헨나 함의 저력을 보여줄 때가 왔군! 전 포문…', 3.8],
        ['IAFS 트리니티 함장', 'ASROC, 발사!', 2.6],
      ],
      torpedoHit: [
        ["웨일 2 '노노미'", 'ASROC, 착탄했어요!', 2.8],
        ["웨일 3 '시로코'", '엄청난 화력이야. 저 정도라면 분명…', 3.2],
        ['알리콘 함장', '피해 판정 보고해라.', 2.6],
        ['알리콘 기관장', '복도에 럼이 쏟아졌습니다.', 2.8],
        ['알리콘 함장', '하하하…내 예상에 100% 부합하는군!', 3.4],
      ],
      forcedSurface: [
        ['IAFS 밀레니엄 함장', '수면에서 충격 반응 포착! 무언가가 올라오고 있다! 저건…', 3.8],
        ["AWACS '아야네'", '함의 상부 구조물…비행 갑판입니다!', 3.2],
        ["AWACS '아야네'", '알리콘, 수면으로 부상하고 있습니다!', 3.2],
        ['알리콘 함장', '반갑다, PTO…혹은 어디를 위해 싸우는지 모를 군대의 제군들.', 4.0],
        ['함장 에이해브', '나는 이 알리콘 함의 함장…에이해브다!', 3.4],
        ["AWACS '아야네'", '알리콘의 엔진 블록에서 무장 전개! 전자기 반응 감지!', 3.6],
        ['IAFS 트리니티 통신병', '도망쳐!!', 2.2],
        ['IAFS 밀레니엄 함장', '우아아아앗!![잡음]', 2.6],
        ['IAFS 밀레니엄 음탐장', '흐아앙! 함장님! 이건 얘기가 다르잖아요! 버튼만 누르면 된다면서요!', 4.2],
        ['IAFS 밀레니엄 함장', '조용히 해, 코유키! 빨리 네 구명조끼나 챙겨! 전원 퇴함! 전원 퇴함!', 4.2],
        ["웨일 4 '세리카'", '히익, 뭐 저런 괴물이 다 있어…!?', 3.2],
        ["웨일 1 '호시노'", '무적은 아닐거야. 자, 교전하자!', 3.2],
        ['함장 에이해브', '총원, 전투 배치! 저 증오의 고래에게 작살을 꼿아넣어라!', 3.8],
        ['알리콘 승조원', "Aye Aye Capt'n!", 2.4],
        ['함장 에이해브', '항공대, 출격! 저들에게 구원을 내려라!', 3.4],
        ['알리콘 항공대', 'Aye Aye Sir!', 2.4],
        ['함장 에이해브', '잠깐, 핍. 너는 왜 유서를 쓰지 않았지?', 3.4],
        ['핍', '가족도, 친구들도, 전쟁으로 모두 죽었으니까요.', 3.4],
        ['함장 에이해브', '유서를 받아줄 사람이 없다?', 2.8],
        ['핍', '네. 이제 죽어도 상관 없는 몸이에요.', 3.2],
        ['함장 에이해브', '가엾고, 어린 것! 넌 죽으러 가는 게 아니다!', 3.4],
        ['핍', '네…?', 2.0],
        ['함장 에이해브', '너는 위대한 별이 되러 가는 것이다. 저 증오의 고래의 심장을 꿰뚫고, 너의 가족과 친구들이 기다리는 약속의 바다로 돌아가는 것이다!', 4.8],
        ['핍', '약속의…바다…', 2.4],
        ['함장 에이해브', '그래. 들리지 않나? 저 약속의 바다에서 너를 부르는 목소리들이!', 4.0],
        ['핍', '네…네, 들려요, 함장님! 제 이름을 부르고, 저를 끌어안고, 저에게 입을 맞추겠대요!!', 4.4],
        ['함장 에이해브', '너를 항공대장으로 임명한다. 그곳으로 가라! 가서 위대해지는거다! 발함을 허가한다!', 4.4],
        ["유니콘 1-1 '핍'", '네! 함장님!! 난 약속의 바다로 갈거야!!!', 3.6],
        ["웨일 4 '세리카'", 'ㅁ, 뭐야…저 녀석들…어디가 이상해진 거 아니야?', 3.6],
        ["웨일 3 '시로코'", '그래봤자, 전쟁은 이미 ESF의 패배로 끝났어. 어서 항복해!', 3.8],
        ["웨일 1 '호시노'", '그런 말은 소용없을거야.', 2.8],
        ["웨일 2 '노노미'", '편대장님?', 2.2],
        ["웨일 1 '호시노'", '저 녀석들은 ESF를 위해 싸우는 게 아니니까.', 3.4],
        ["AWACS '아야네'", '그럼, 무엇을 위해…', 2.6],
        ["웨일 1 '호시노'", '저 배에 탄 녀석들은…함장을 숭배하고 있어.', 3.4],
        ["웨일 1 '호시노'", '무장을 집중 공격해! 우리를 공격할 수단이 사라지면 어쩔 수 없을거야!', 4.2],
      ],
      rafaleLaunch: [
        ['유니콘 2-3', '큭, 크큭…키키킥…! 함장님, 여기입니다! 으랴아아아앗!!', 3.8],
        ['IAFS 게헨나 통신병', '우앗!! 이쪽은 포트발! 뭔가 큰 충격이…어이! 무슨 일이 일어난거야!?', 4.2],
        ['IAFS 게헨나 전탐장', '저 미친놈들이 전투기로 우리 배를 들이받았어!', 3.6],
        ['IAFS 게헨나 함장', '저 놈들이 감히 나의 거함에…!', 3.0],
        ['IAFS 게헨나 부장', '저기, 함장님. 저 포탑, 저희를 조준하는데요?', 3.4],
        ['IAFS 게헨나 함장', 'ㅁ, 뭐라…!? 우아악!![잡음]', 2.8],
        ['IAFS 게헨나 함장', '쿨럭, 쿨럭…이로하, 이로하! 어디있나! 그것을…쿨럭, 쿠헥!', 4.0],
        ['IAFS 게헨나 부장', '바보같은 인간, 빨리 퇴함 명령이나 내려요, 마코토 씨!', 3.8],
      ],
      tempDive: [
        ['함장 에이해브', '숨을 고를 시간이군. 무장 수용! 잠항한다!', 3.4],
        ['알리콘 부장', '무장 수용! 잠항!', 2.6],
        ["웨일 2 '노노미'", '바닷속으로 숨었어요!', 2.6],
        ["웨일 3 '시로코'", '곧 다시 나타날거야.', 2.6],
        ["AWACS '아야네'", '수면에서 비행체 발견! 알리콘 함이 사출한 SLUAV입니다!', 3.6],
        ["웨일 1 '호시노'", '저것부터 부숴야겠네!', 2.8],
      ],
      surfacePreview: [
        ['함장 에이해브', '제 2부대 출격! 다시 싸움을 시작한다!', 3.4],
        ["AWACS '아야네'", '알리콘, 다시 부상했습니다!', 3.0],
        ["웨일 3 '시로코'", '놈이 잠항을 반복하면 끝이 없어.', 3.2],
        ["베리타스 2 '코타마'", '그렇다면 잠항하지 못하게 해야겠죠.', 3.2],
        ["베리타스 2 '코타마'", '알리콘 함에는 잠항에 사용되는 밸러스트 탱크가 4개 있습니다. 그걸 파괴하면 바닷속에 숨지 못해요.', 4.4],
        ["웨일 1 '호시노'", '다들 들었지? 탱크를 노려!', 3.0],
      ],
      cannonCutscene: [
        ['알리콘 부장', '밸러스트 탱크, 모두 파괴! 잠항할 수 없습니다!', 3.6],
        ['알리콘 무장장', '무장들도 반응이 없습니다!', 3.0],
        ['IAFS 아비도스 함장', '알리콘 함에게 알린다. 귀함은 이미 전투 지속력을 상실했다. 전원 퇴함 후 항복하라!', 4.4],
        ['함장 에이해브', '항복이라…하! 당치도 않는 소리로군.', 3.4],
        ['스텁', '이, 이건 미친 짓이야…이 노인네, 어서 퇴함 명령을 내려! 큭, 커헉…!', 4.0],
        ['알리콘 부장', '선상 반란에는 작살이 딱이죠. 안 그렇습니까?', 3.6],
        ['함장 에이해브', '아니. 스텁은 명예롭게 전사한거다. 우리를 이간질하려는 첩자와 싸우다가 말이야!', 4.4],
        ["베리타스 2 '코타마'", '…알리콘 함의 함장, 들리십니까?', 3.2],
        ['함장 에이해브', '개방 주파수인가. 말해봐라.', 3.0],
        ["베리타스 2 '코타마'", '당신의 계획은 완벽했습니다. ESF의 주력함급 함선을 탈취, 승조원 세뇌, 그리고 지금의 공격까지.', 4.4],
        ["베리타스 2 '코타마'", "하지만 모두 허사가 되었죠. 당신이 증오하는 그 '고래' 때문에.", 4.0],
        ['함장 에이해브', '…3차 세계대전. 그 까마득한 옛 전쟁 시기에, 나는 풋내기 포술장이었지.', 4.2],
        ['함장 에이해브', '아직도 북해에서 그 첫 번째 고래를 잡았을 때가 생각나는군.', 3.8],
        ['함장 에이해브', '눈 내리는 추운 날이었지…', 2.8],
        ['함장 에이해브', '해무가 가득해서 1000 야드 바깥은 보이지도 않은 데다가, 함장은 이미 전투 의지를 상실.', 4.2],
        ['함장 에이해브', '나는 그 와중에 먼 곳에서 눈을 번뜩이는 고래에게…작살을 꼿아넣었지!', 4.2],
        ['함장 에이해브', '알겠나? 이게 바로 악을 처단하는 방식이다!', 3.6],
        ["웨일 3 '시로코'", '악…? 그건, 너희들이잖아.', 3.0],
        ['함장 에이해브', '그럼 말해봐라! 온 인류의 구원을 가져오는 나, 그리고 우리 선원들을 학살하는 너희. 어느 쪽이 악이냐!', 4.6],
        ["AWACS '아야네'", '말해도 소용 없어요. 저 함장은…이미…!', 3.4],
        ['함장 에이해브', '비행 갑판, 전개! 최종 무장을 가동한다!', 3.6],
        ["AWACS '아야네'", '스스로의 신념에 잡아먹힌거에요…!', 3.2],
        ["베리타스 2 '코타마'", '600mm 레일건…설마 저런 식으로 탑재되어 있을 줄은…', 3.8],
        ["베리타스 2 '코타마'", '저 함포에는 WMD가 탑재되어 있습니다! 막아야 해요!', 3.8],
        ['알리콘 무장장', '주포, 발사…!', 2.6],
        ["웨일 1 '호시노'", '스플래시 원! 설마 늦은 건…', 3.0],
        ["AWACS '아야네'", '아닙니다! 초탄은 바다에 떨어질거에요!', 3.4],
        ['함장 에이해브', '요행으로 맞춰봤자 즐겁지 않지. 차탄 장전!', 3.6],
        ['알리콘 부장', '함장님. 놈의 공격으로 주포의 사통장치가 망가졌습니다. 포신이 올라가지 않습니다.', 4.2],
        ['알리콘 기관장', '게다가 후방 트림 탱크가 침수되고 있습니다! 함이 기웁니다!', 3.8],
        ['함장 에이해브', '사소한 문제로군. 물이 차게 두어라. 그걸로 주포의 양각을 확보한다!', 4.2],
        ['함장 에이해브', '무엇을 해야할지 잊지 않았겠지?', 3.2],
        ['알리콘 부장', '…공포의 구원, 그것이 구제이고', 3.2],
        ['알리콘 무장장', '공포의 구원, 그것이 심판이니', 3.2],
        ['알리콘 기관장', '일어나거라, 구원의 양이여', 3.2],
        ['알리콘 승조원', '양떼의 너머를 향하여!', 3.0],
        ['함장 에이해브', '공포의 구원, 그것은 회복이니, 두려워 말지어다!', 3.8],
        ['함장 에이해브', '영광스러운 해결책이니, 지옥에서부터 영원까지!', 3.8],
      ],
      subSunk: [
        ['함장 에이해브', '주포. 발사하라!!', 2.8],
        ["웨일 1 '호시노'", '안돼!!', 2.2],
        ["AWACS '아야네'", '웨일 1…코어에 명중! 알리콘, 무력화되었습니다!', 3.8],
        ['함장 에이해브', '주포가…무력화…? 어째서, 왜! 왜!!', 3.4],
        ['함장 에이해브', '이대로 끝나서는 안돼…모두, 눈을 치켜 떠! 소리 질러라…!', 3.8],
        ['함장 에이해브', '포술장! 주포를 단단히 겨냥해! 조타수는 함선을 돌려라!', 3.8],
        ['함장 에이해브', '기관장은 엔진을 켜! 양현 전속! 세상 모든 악을 뿜어내는 증오의 고래가 있는 곳으로…', 4.4],
        ['함장 에이해브', '나의 승조원들이여! 나의 비행사들이여! 출항을…출항을…!!', 4.0],
        ["웨일 1 '호시노'", '아니. 넌 이미 졌어, 에이해브. 그것도 고래에게 말이야.', 3.8],
        ['함장 에이해브', '…큭, 크흐흐흑…크하하하하…! 하하하하하하하!!', 3.8],
        ['함장 에이해브', '모르겠나? 너는 나다. 내가 바로 너의 고래다! 기름지고, 증오로 가득 차있지!', 4.2],
        ['함장 에이해브', '우리가 함께 앗아간 생명이 얼마나 되는지 알겠나? 백만이다. 백만명이다! 백만명의 생명이란 말이다! 으하하하하하하하! 하하하하하하하하하하하!![잡음]', 5.5],
        ["AWACS '아야네'", '…시그널, 로스트. 알리콘…격침했습니다.', 3.6],
        ["웨일 1 '호시노'", '으헤…뭐랄까 다시는 보고싶지 않은 부류의 적이었어.', 3.8],
        ["웨일 1 '호시노'", '자, 빨리 돌아가자. 간만에 힘 써서 배고프다구', 3.6],
      ],
    },
    outro: [
      ["AWACS '아야네'", '…시그널, 로스트. 알리콘…격침했습니다.'],
      ["웨일 1 '호시노'", '으헤…뭐랄까 다시는 보고싶지 않은 부류의 적이었어.'],
      ["웨일 1 '호시노'", '자, 빨리 돌아가자. 간만에 힘 써서 배고프다구'],
    ],
  };

  // ==================== AM3 (Mission 9): 애프터 미션 3. 육상전함 절대 저지선 ====================
  SCENARIO[9] = {
    title: '애프터 미션 3. 육상전함 절대 저지선',
    subtitle: '시각: [][][][]. 구 중국 내몽골 자치구 지역',
    intro: [
      ['나래이션', 'ESF는 패전했지만, 그 망령은 계속해서 지구 통합 정부가 주도하는 평화를 위협했다.'],
      ['나래이션', '몽골과 중국 일대에서 실행되던, 수륙양용이 가능한 전함을 이용해 PTO군의 점령지를 초토화시키는 비정상적인 계획. 일명 노매드 계획의 부활이었다.'],
      ['나래이션', "전쟁 당시에는 기술 실증을 위한 항공모함 1척과 정예 항공부대. 텐그리 스카이레이더의 육성에 그쳤으며, 그마저도 '나침반' 스트레이에게 파괴되었다."],
      ['나래이션', '그러나 지금. 파괴되지 않고 남아있던 육상전함이 비밀 공장에서 출발하여, 앞을 막는 모든 것을 파괴하기 시작했다.'],
      ['나래이션', 'IAF는 ESF 최후의 준마를 저지하기 위해, 마침 가까운 지역에서 대기하고 있던 에이스 편대를 파견한다…'],
      ['에리카 롬멜', '좋아, 제군들! 우리의 임무는 저 커다란 녀석을 확실하게 박살내는거다!'],
      ['에리카 롬멜', '공병대. 이번 작전은 내가 직접 지휘한다. 구 PTO군 최고의 미친년 아래에서 구르게 된 걸 영광으로 알라고!'],
      ['에리카 롬멜', '그래서, 우리 머리 위를 날아다닐 참새들은 어디에 있지?'],
      ['AWACS 벨루가', '바로 여기있죠, 소장님.'],
      ["안티레인 1 '루니샤'", '공중 지원은, 저희 안티레인 편대가 담당하겠습니다. 잘 부탁드립니다.'],
      ['에리카 롬멜', '니힐루스 해역에서 다섯 척을 수장시켰다는 그 공주님과 신하들인가? 이번 작전에 딱이군!'],
      ['에리카 롬멜', '나는 공병대를 지휘하느라 정신이 없을테니, 작전이 시작되면 알아서 행동하도록 해.'],
      ["안티레인 2 '아스테리아'", '그쪽이 오히려 우리에게 편하겠는데. 브리핑은?'],
      ['에리카 롬멜', '지금 하려고 했지! 우리의 목표는 타르판급 육상전함의 1번함이야. 크고, 무자비하고, 주포 구경이 1미터나 되는 괴악한 놈이지.'],
      ['에리카 롬멜', '한 번쯤 저런 놈을 몰아보는 게 소원이었지만, 안타깝게도 파괴해야 해.'],
      ["안티레인 3 '소프'", '아쉽다! 저런 거포를 내 손으로 쏴보는 게 꿈이었는데!'],
      ['에리카 롬멜', '커다란 만큼 굉장한 폭발이 일어나겠지. 크고, 아름답고, 또 존나게 시끄러운 폭발 말이야! 그걸 기대하라고!'],
      ['에리카 롬멜', '뭐, 그걸 위해서는 우선 저 자식을 멈춰야겠지만.'],
      ['에리카 롬멜', '저 놈은 크기에 걸맞게 더럽게 단단한 장갑을 갖추고 있어. 하지만 무적은 아니지. 바로 보조 궤도를 덮고 있는 사이드 스커트야.'],
      ['에리카 롬멜', '저 녀석도 결국 물에 떠다니는 기능이 있을 뿐 존나 크고 존나 단단한 탱크일 뿐이라고. 궤도가 끊어진 채로 움직일 수 있는 탱크는 존재하지 않아.'],
      ['에리카 롬멜', '너희가 저 놈의 움직임을 멈추면, 우리 공병대가 가서 저 커다란 대물 망둥어를 낱낱히 해체해서 씹어삼키는거야.'],
      ['에리카 롬멜', '이해했어? 너희 역할은 저 커다란 놈의 치마를 들춰버리는거야!'],
      ["안티레인 4 '로벨라'", '다분히 의도적이고 악의가 가득한 표현이네.'],
      ["안티레인 1 '루니샤'", "저희의 목표가 사이드 '스커트'인 건 맞으니까요."],
      ["안티레인 1 '루니샤'", '안티레인 편대, 작전 지역으로 이동합니다.'],
    ],
    ingame: {
      start: [
        ['에리카 롬멜', '우리 11사단은 불멸이다! 이 자식들아, 남자 주제에 우는 소리 내지마!', 4.0],
        ['IAF 의무병', '저는 여자입니다, 사단장님!', 2.8],
        ['에리카 롬멜', '나도 여자야, 인마! 저 참새들이 오기 전에 장비 싸들고 기다려야지!', 3.8],
        ['에이브람스 중위', '사단장님. 500야드 거리에…', 2.8],
        ['에리카 롬멜', '에이브! 이 빌어씹어먹을 미국 새끼야! 미터로 말하라고 몇 번을 쳐말해!', 4.2],
        ['에이브람스 중위', '…457미터 거리에 타겟이 보입니다.', 3.2],
        ['에리카 롬멜', '이대로 저 커다란 망둥어 새끼 반경 100미터까지 접근한다! 움직여! 후-아!', 4.2],
        ['IAF 육군 14사단', '후-아!', 2.2],
        ['AWACS 벨루가', '루니샤. 자기장 반응이 강해지고 있어. 놈들은 아마 우리에게도 주포를 날릴거야. 조심해!', 4.2],
        ["안티레인 1 '루니샤'", '알겠습니다.', 2.4],
        ["안티레인 4 '로벨라'", '흐억…! 방금 스친 것 같아!', 3.0],
        ["안티레인 3 '소프'", '로벨라! 격추당하면 내가 주워줄게! 걱정하지 마!', 3.6],
        ["안티레인 4 '로벨라'", '차라리 죽고 말지, 너한테 주워지면 이상한 사각형 기계로 부활할 것 같다고!', 4.2],
        ['육상전함 부장', '함장님. 하늘에 전투기 편대가 떴습니다.', 3.4],
        ['윌리엄 오버슈타인', '계획 변경은 없다. 계속 전진해.', 3.2],
      ],
      jokerJoin: [
        ["안티레인 2 '아스테리아'", '큭, 생각보다 더 강력해…', 3.0],
        ['AWACS 벨루가', '이거, 잘못하면 위험해지겠는데? 뭔가 대책이…', 3.4],
        ['AWACS 딜러', '덱에 새로운 패가 필요하다는 말이군. 안 그런가?', 3.8],
        ["안티레인 1 '루니샤'", '이 목소리는…', 2.4],
        ["조커 2 '벡스터'", '같이 시드니 해안 방어전에서 싸웠었는데, 기억나?', 3.6],
        ["조커 4 '코스터'", 'PTO 오세아니아 방면 해군 항공대에서 싸웠었지. 지금은 IAF 남반구 사령부 소속이고.', 4.4],
        ["안티레인 4 '로벨라'", '역시, 인듀어런스의 그 에이스들…!', 3.2],
        ["조커 3 '타샤'", '타르판급 육상전함…우리는 상대해본 적 있는 무기야.', 3.6],
        ["조커 3 '타샤'", '이 작전은, 레이와 우리 조커 편대가 도와줄게!', 3.6],
        ["안티레인 3 '소프'", '우와! 시브의 날개야! 완전 팬인데! 나중에 내 기체에 사인해줘!', 4.0],
        ["조커 1 '렉스'", '네', 2.0],
      ],
      skirtBroken: [
        ['AWACS 벨루가', '사이드 스커트가 하나 떨어진다! 시브의 날개가 도와주니 힘이 나는데!', 4.0],
        ['에리카 롬멜', '그래! 그거지! 썩 물러가라, 이 강철 개복치야!', 3.6],
        ['육상전함 부장', '함장님. 놈들이 함선에 타격을 입히기 시작했습니다.', 3.6],
        ['윌리엄 오버슈타인', '계획 변경은 없다고 했을텐데.', 3.0],
        ['UNKNOWN', '그럼, 제가 나설 차례로군요.', 3.0],
        ['AWACS 벨루가', '항적 포착! Su-35야!', 2.8],
        ["안티레인 4 '로벨라'", '미익이 검은색으로 칠해져있어. 설마…!', 3.4],
        ["스파이더 1 '몰리도'", '이렇게 빨리 원수를 갚을 때가 오다니, 참 재미있는 인연이야. 안 그래? …루니샤…!?', 4.6],
        ["안티레인 2 '아스테리아'", '역시 몰리도였나…베를린 항공전에서 우리를 괴롭혔던…!', 3.8],
        ['AWACS 딜러', '누군지는 몰라도, 너희랑 꽤 짙은 악연이 있는 것 같네.', 3.8],
        ["조커 2 '벡스터'", '육상전함의 시선은 우리가 끌테니, 저 에이스를 막아줘.', 3.8],
        ["안티레인 3 '소프'", '라저! 그 대신에, 내 기체에도 희망의 손 엠블럼 그려줘!', 3.8],
        ["스파이더 1 '몰리도'", '너와 나, 둘중에 하나는 오늘 죽는거야!', 3.6],
        ["안티레인 1 '루니샤'", '그렇다면…당신은 오늘 쓰러져 주셔야겠습니다!', 3.8],
      ],
      molidoKilled: [
        ["스파이더 1 '몰리도'", '말도 안돼, 이 내가…!', 3.0],
        ["안티레인 3 '소프'", '쓰러뜨렸다! 기체는 좀 멀쩡한 것 같은데, 엔진은 내가 찜!', 3.8],
        ["안티레인 2 '아스테리아'", '해봤자 볼트랑 너트 몇 개 밖에 못 구할걸.', 3.4],
        ['AWACS 딜러', '에이스 세 장에 킹 두 장. 에이스 풀하우스로군.', 3.8],
      ],
      aceSpawn: [
        ["스파이더 1 '몰리도'", '너와 나, 둘중에 하나는 오늘 죽는거야!', 3.6],
        ["안티레인 1 '루니샤'", '그렇다면…당신은 오늘 쓰러져 주셔야겠습니다!', 3.8],
      ],
      phase2Bridge: [
        ['에리카 롬멜', '방금 저 녀석의 궤도가 터졌다! 그것도 존나 크게 터졌다!', 4.0],
        ['에이브람스 중위', '사단장님, 위험합니다! 놈들이 기관포라도 날리면…', 3.6],
        ['에리카 롬멜', '닥쳐, 에이브! 이제 저 커다란 강철 망둥어에게 폭탄을 붙이러 간다!', 4.0],
        ['육상전함 부장', '함장님. 보조 궤도가 파손되었습니다. 험지 주행이 불가능합니다!', 4.0],
        ['윌리엄 오버슈타인', '그 정도는 사소한 문제로군. 주 궤도만 있어도 기동은 가능하다.', 4.0],
      ],
      phase3Thruster: [
        ['윌리엄 오버슈타인', '백업 시스템 가동!', 2.6],
        ['육상전함 기관장', '백업 시스템, 가동! 엔진. 분사합니다!', 3.4],
        ['에리카 롬멜', '으우아아아악!!', 2.4],
        ['에이브람스 중위', '사단장님! 아 진짜, 제가 숨어있자고 했잖아요!', 3.6],
        ['에리카 롬멜', '뭐야, 불…? 저 자식 자폭한거냐?', 3.2],
        ['AWACS 벨루가', '고열원 반응 확인! 로켓 스러스터야!', 3.4],
        ["안티레인 2 '아스테리아'", '전함에 그런 게 왜 달려있는건데!?', 3.2],
        ["안티레인 3 '소프'", '와! 존ㄴ…엄청 멋지다!', 3.0],
        ["안티레인 4 '로벨라'", '루니샤. 내 전술적인 상황 판단에 따르면…', 3.2],
        ["안티레인 4 '로벨라'", '저걸 작살내야 해!', 2.6],
        ["안티레인 1 '루니샤'", '안티레인 편대! 저걸 작살냅니다!', 3.2],
      ],
      thrusterFirstHit: [
        ["안티레인 2 '아스테리아'", '스플래시 원! 놈이 휘청인 것 같아!', 3.4],
        ['AWACS 벨루가', '역시 저 로켓 스러스터로 선체를 지탱하고 있던 모양이야.', 3.8],
        ["안티레인 3 '소프'", '아킬레스건이 끊어져서 목발을 짚고 다니는거네!', 3.6],
        ["안티레인 1 '루니샤'", '그렇다면, 전술적인 상황 판단에 따라 저걸 더 작살냅니다!', 4.0],
      ],
      thrusterHalfDestroyed: [
        ['육상전함 부장', 'ㅎ, 함장님. 백업 시스템이…!', 3.0],
        ['윌리엄 오버슈타인', '제기랄! 안티레인…그리고 시브의 날개가 모든 걸 망쳤어!', 4.0],
        ['윌리엄 오버슈타인', '계속 전진해! 서울이 내 손에 박살나는 꼴을 봐야겠다!', 4.0],
        ['AWACS 벨루가', '서울…그곳이 목적지였나. 꿈도 크네.', 3.4],
        ["안티레인 1 '루니샤'", '계속 공격하죠.', 2.6],
      ],
      xanxusCapsized: [
        ['윌리엄 오버슈타인', '으윽, 우오옥…!', 2.6],
        ['육상전함 승조원', '히익…이런 건 계약 내용에 없었잖아! 난 집에 갈래!', 3.6],
        ['윌리엄 오버슈타인', '아직이다…시브의 날개, 저 놈이라도…!', 3.4],
        ["안티레인 4 '로벨라'", '어리석은 놈! 너의 죄를 세어라!', 3.2],
        ['윌리엄 오버슈타인', '우아악![잡음]', 2.6],
      ],
    },
    outro: [
      ['윌리엄 오버슈타인', '으윽, 우오옥…!'],
      ['육상전함 승조원', '히익…이런 건 계약 내용에 없었잖아! 난 집에 갈래!'],
      ['윌리엄 오버슈타인', '아직이다…시브의 날개, 저 놈이라도…!'],
      ["안티레인 4 '로벨라'", '어리석은 놈! 너의 죄를 세어라!'],
      ['윌리엄 오버슈타인', '우아악![잡음]'],
      ['에리카 롬멜', '저 놈 뻗었다! 특공대! 돌격!'],
      ['에이브람스 중위', '사단장님은 왜 돌격하는데요!!'],
      ['에리카 롬멜', '조! 이 연병장 모래에다가 일주일동안 쳐묻어둔 비스킷 같은 문 어떻게 못 열어!?'],
      ['조수호 상사', '이걸 뜯어내려면 적어도 플라즈마 커터는 필요합니다!'],
      ['에리카 롬멜', '공돌이 새끼 주제에 장비 없다고 투덜거리지 마!'],
      ['조수호 상사', '제 전공은 경영학이란 말입니다!'],
      ['에리카 롬멜', '잘 됐네! 네 몸을 어떻게 경영해야 이 커다란 강철 대가리에 상장할 수 있는지 심사숙고해!'],
      ['나카무라 병장', '조 상사님, C2 가져왔습니다!'],
      ['조수호 상사', 'ㄴ, 날…'],
      ['에리카 롬멜', '응?'],
      ['조수호 상사', '날 기억해줘어어!!!'],
      ['IAF 공병대', '기억할게!!!!'],
      ['조수호 상사', '[비명, 잡음]'],
      ['IAF 공병대', '기억했어!!!!!'],
      ['에이브람스 중위', 'ㄴ, 너네 뭐하냐…?'],
      ['조수호 상사', '쿨럭, 쿨럭…! 뭔 연기가…어서 진입…!'],
      ['에리카 롬멜', '[금속 타격음] 멈춰, 개자식들아! IAF다!'],
      ['윌리엄 오버슈타인', 'ㄴ, 넌…뭐냐! 그레이! 저 여자를 어서…'],
      ['그레이', '[연이은 금속 타격음] 흐아앙! 그레이 네르지 마세요!!'],
      ['에리카 롬멜', '존나 큰 선체! 부품도 존나게 크겠지! 이거 자폭시키는 법 불어!'],
      ['윌리엄 오버슈타인', '멍청한 놈! 이건 원자로로 작동한다. 자폭시키면 이 주변은…으, 으우아악! [충격음]'],
      ['에리카 롬멜', '우린 이제 이걸 터뜨린다! 존나게 큰 배를 존나게 많은 폭탄으로!'],
      ['IAF 공병대', '선박! 살해!! 선박! 살해!!'],
      ['에리카 롬멜', '모두 퇴출! 얼마나 크게 터지는지 보는거다!'],
    ],
  };

  // ==================== AM4 (Mission 10): 애프터 미션 4. 겨울의 궁전 ====================
  SCENARIO[10] = {
    title: '애프터 미션 4. 겨울의 궁전',
    subtitle: '시각: [][][][]. 북극 일루리사트',
    intro: [
      ['나래이션', 'ESF와의 전쟁이 끝을 맞이한 이후. PTO를 중심으로 지구상의 유일한 정규 국가로서 연합한 지구 통합 정부는 인류 공동의 문제에 대비하기 시작했다.'],
      ['나래이션', '외부 천체의 충돌로 인한 재해를 방어하는 역할을 수행할 거대 자기가속포, 그리고 그 기술을 응용해 만들어진 우주 진출을 위한 추진장치가 그것이었다.'],
      ['나래이션', '화물 운송용 전자기 가속 사출 장치, 샹들리에. 그것은 빙하 위에 지어진 하나의 거대한 시설 전체가 장비로서 기능하는, 인류 최대 규모의 장치였다.'],
      ['나래이션', '향후 있을 2차 루나 게이트웨이 계획, 그리고 화성 정착 계획의 초석이 될 이 거대한 장치는, ESF의 사상을 계승한 극단적인 분리주의자 집단. 신 주권 전선(NSF)에 의해 무기화되고 말았다.'],
      ['나래이션', '인류 공동의 발전을 위해 개발된 장비가 초대형 레일건 병기로 변질된 지금, IAF는 이 사태를 해결하기 위해 극지 비행에 특화된 정예 편대를 투입한다…'],
      ['캄프페 대령', '간단하게 설명하지, 제군들. NSF가 샹들리에를 이미 요새화했다.'],
      ['캄프페 대령', '다수의 대공포는 물론, ESF 시절 북해에서 악명을 떨친 웨어울프 편대를 방어에 투입했다고 한다.'],
      ['캄프페 대령', '게다가 정보에 따르면, PTO 군이 종전 직전까지 개발하던 전술 병기인 님버스 순항 미사일을 탈취해서 탑재했다고 하더군.'],
      ["베이커리 2 '제퓨티'", '그럼, 우리의 승산은…'],
      ['AWACS 아테나', '있어요. 요새화된 샹들리에는 무적에 가깝지만, 파괴 불가능도 아니죠.'],
      ['AWACS 아테나', '샹들리에는 전자기력으로 화물을 발사해요. 그 과정에서 필연적으로 전기 저항과 마찰이 발생하죠.'],
      ['AWACS 아테나', '게다가 해수를 이용한 MHD 발전으로 전력을 공급해서, 막대한 폐열이 발생해요.'],
      ['AWACS 아테나', '결국 극지의 낮은 기온만으로는 설비를 냉각시킬 수 없어서, 외부 냉각 장비를 다수 탑재하고 있어요.'],
      ["베이커리 4 '제본'", '그걸 다 부수면, 샹들리에는 자기가 내는 열에 자괴하겠군.'],
      ["베이커리 2 '제퓨티'", '그럼 간단하네. 샹들리에의 방어 설비와 웨어울프 편대를 모두 돌파해서, 냉각 장치를 모두 파괴한다.'],
      ["베이커리 1 '멘도'", '그럼, 베이커리 편대. 출격한다!'],
    ],
    ingame: {
      start: [
        ["베이커리 1 '멘도'", '포메이션 FF로! 빠르게 돌파하자!', 3.4],
        ['AWACS 아테나', '멘도. 성급하게 적진으로 돌격하지 마세요.', 3.6],
        ["베이커리 4 '제본'", '생존자 편향의 오류를 직접 시험하고 싶지 않다면 말이야', 3.8],
        ["베이커리 2 '제퓨티'", '아니면 2계급 정도 특진하고 싶나보지', 3.4],
        ["베이커리 1 '멘도'", '윽…', 2.2],
      ],
      staurosIntroCutscene: [
        ['AWACS 아테나', '샹들리에에서 화물 사출! 컨테이너가 확산해서…이쪽을 향해 날아옵니다!', 3.6],
        ["베이커리 3 '칼'", '스타우로스 캡슐이다! 님버스 사출용 다탄두 미사일이야!', 3.4],
        ["베이커리 1 '멘도'", '저 많은 게 전부 님버스 순항미사일이란 말입니까!?', 3.2],
        ["AWACS '아테나'", '계획을 잊지 마요, 멘도. 샹들리에의 화물이 저희를 직접 타격할 수 있는 방법은 스타우로스 외에 없어요!', 4.2],
        ["베이커리 1 '멘도'", '알겠습니다!', 2.4],
      ],
      werewolfSpawn: [
        ['NSF 엔지니어', '소위님. 상공에 정체불명의 항적이 감지됩니다.', 3.4],
        ['키릴 소위', 'IAF인가…시도는 좋지만, 이 샹들리에의 방어를 뚫을 수는 없겠지.', 4.0],
        ['베리아 사령관', '웨어울프 편대를 투입해라! PTO의 꼬리들 따위, 여기서 잘라버리는거다!', 4.0],
        ["베이커리 2 '제퓨티'", '…멘도. 온다.', 2.6],
        ["베이커리 1 '멘도'", '온다니, 뭐가…', 2.6],
        ["베이커리 4 '제본'", '어우! 내 날개를 바닷물에 던질 뻔 했군.', 3.4],
        ["베이커리 4 '제본'", '날개의 저 표식을 잊을래야 잊을 수 없지. 너도 그렇게 생각하지 않아? …올레그.', 4.2],
        ["웨어울프 1 '올레그'", '저 기체의 기수에 칠해진 도색…확실히 제본이군.', 3.6],
        ["웨어울프 2 '슈가'", '뭐~ 그래봤자 여기서 죽어버리겠지만.', 3.2],
        ["웨어울프 2 '슈가'", '빚은 갚아줘야지…제퓨티!?!?', 3.2],
        ["베이커리 2 '제퓨티'", '저 놈들은 강해. 조심해, 멘도.', 3.2],
      ],
      olegKilled: [
        ["웨어울프 1 '올레그'", '이런…수치스러운…[잡음]', 3.0],
        ["베이커리 4 '제본'", '프랑스에서 쌓은 악연을 마침내 끊어냈군', 3.4],
        ["웨어울프 2 '슈가'", '흥, 저런 쓸모없는 구닥다리는 필요하지도 않았어!', 3.6],
      ],
      sugarKilled: [
        ["웨어울프 2 '슈가'", '크윽…! 크아아악!!', 2.8],
        ["베이커리 2 '제퓨티'", '지난 전쟁의 망령은…이제 사라져!', 3.4],
        ["웨어울프 2 '슈가'", '말도 안돼…이 내가, 극지 최고의 에이스인 내가…!![잡음]', 3.8],
      ],
      werewolfCleared: [
        ['AWACS 아테나', '적 에이스 전멸 확인. 이제 샹들리에 무력화에 집중할 수 있겠군요.', 4.0],
        ['베리아 사령관', '이런 쓸모없는 캐나다 놈들…!', 3.2],
        ['베리아 사령관', '뭐 하고있나! 대공 방어 시스템을 모조리 다 가동해라! 스타우로스도 되는대로 쏴버려!', 4.2],
        ['키릴 소위', '사령관님. 님버스의 재고는 충분하지만, 정찰팀의 분석 결과 명중률이 매우 낮습니다. 이대로는…', 4.4],
        ['베리아 사령관', '시끄럽다! 맞지 않으면 맞을 때까지 쏴!', 3.4],
      ],
      coverDeflect: [
        ['AWACS 아테나', '상부 방어벽에 막혔어요! 저고도 측면으로 사격하거나 커버를 먼저 파괴하세요!', 3.6],
      ],
      w2TrenchCutscene: [
        ['AWACS 아테나', '냉각 장치 파괴! 샹들리에의 온도가 올라갑니다. 시설 온도 52도!', 4.6],
        ['NSF 엔지니어', '사령관님. 제때 대처하지 못하면, 설비의 열이 빙하에 닿게될겁니다!', 4.8],
        ['베리아 사령관', '흥, 예비 장치를 작동하면 그건 문제도 아니지.', 4.4],
        ["베이커리 2 '제퓨티'", '뭘 해야할지 알겠지, 멘도?', 4.2],
        ["베이커리 1 '멘도'", '말 안해도 알지!', 4.0],
      ],
      backupDestroyed: [
        ['AWACS 아테나', '예비 냉각기 파괴! 온도가 다시 올라갑니다. 시설 온도 65도!', 3.6],
        ['NSF 엔지니어', '젠장, 이대로 가다간 이 시설은 빙하 째로 수장이야!', 3.6],
        ['NSF 병사', '뭐라도 좀 해봐, 이 노가다 새끼야! 그게 네가 할 일이잖아!', 3.6],
        ['NSF 엔지니어', '뭐야? 군바리 주제에, 너 지금 나랑…', 3.0],
        ['NSF 오퍼레이터', '시설 온도 85도! 이 멍청이들아! 지금도 온도는 올라가고 있다고! 싸우지 말고 생각해!', 4.2],
        ['베리아 사령관', '…레일을 개방해라.', 2.8],
        ['NSF 오퍼레이터', '시설 온도 98도! 곧 열전도 한계점에 도달합니다!', 3.6],
        ['베리아 사령관', '샹들리에의 사출 레일을 개방해라! 열을 직접 방출하는거다! 공랭식 기관총처럼!', 4.4],
        ['NSF 엔지니어', 'ㅇ, 알겠습니다! 사출 레일, 해치 오픈!', 3.4],
        ["베이커리 4 '제본'", 'ㅁ, 뭐야. 무슨 일이 일어난거지?', 3.0],
        ["베이커리 3 '칼'", '샹들리에의 레일이 열렸다. 포신을 직접 식히고 있는거야!', 3.8],
        ['NSF 엔지니어', 'ㄴ, 내려간다. 온도가 내려간다! 으하하! 공랭식은 신이야!', 3.8],
        ["베이커리 2 '제퓨티'", '샹들리에는 우리를 계속 공격할 수 있게 됐어. 어떻게 할거야, 멘도?', 4.0],
        ["베이커리 1 '멘도'", '…방법은 있어.', 2.6],
        ["베이커리 3 '칼'", '멘도? 지금 뭐 하는…', 2.8],
        ["베이커리 3 '칼'", '멘도! 미친 짓은 그만두고 돌아와!', 3.2],
        ['AWACS 아테나', '포신 내부로…돌입…?', 3.0],
        ["베이커리 1 '멘도'", '내부에서의 공격이라면, 저 녀석들도 어쩔 수 없겠지!', 3.6],
        ["베이커리 2 '제퓨티'", '멍청한 멘도…가서 죽지 마.', 3.2],
        ["베이커리 1 '멘도'", '그럴 일은 없어!', 2.6],
      ],
      barrelEntered: [
        ['NSF 병사', '사령관님. 시설 내부에서 뭔가 감지됩니다. IAF 놈이 침투했습니다!', 3.8],
        ['베리아 사령관', '뭐!? 포신으로 전투기가 들이닥쳤단 말인가? 무슨 말도 안되는 소리를…!', 4.0],
        ['AWACS 아테나', '멘도. 포신을 따라서 계속 전진하면, 샹들리에의 코어가 보일거에요.', 4.0],
        ["베이커리 1 '멘도'", '그 코어를 파괴하면, 샹들리에를 무력화할 수 있겠군…!', 3.6],
        ["베이커리 2 '제퓨티'", '괜찮겠어? 샹들리에는 인류 공동의 자산이야. 파괴해버린다면…', 3.8],
        ["베이커리 3 '칼'", '괜찮다. 올그린 박사에게 이미 전언을 받아뒀어.', 3.4],
        ["베이커리 4 '제본'", '인류 공동의 자산이라도, 무기로 쓰인 이상 파괴를 각오하고 있다…그런 말이었나.', 4.2],
        ["베이커리 1 '멘도'", '올그린 마이너론…지구 통합 정부의 수상에게 말입니까?', 3.6],
        ['AWACS 아테나', '그렇다면 남은 일은 하나 뿐이죠. 샹들리에를 파괴해요, 멘도!', 3.8],
      ],
      coreDestroyed: [
        ["베이커리 1 '멘도'", '다이렉트 히트…!', 2.8],
        ['NSF 엔지니어', 'ㅋ, 코어가…폭발한다! 여기서 나가야 해!', 3.4],
        ['TCAS Gen.3 Deepseek', '경고. 열전도 한계점 초과. 현재 온도 203도. 지반 용해가 시작됩니다.', 4.2],
        ['AWACS 아테나', '샹들리에, 붕괴합니다!', 3.2],
      ],
    },
    outro: [
      ["베이커리 1 '멘도'", '다이렉트 히트…!'],
      ['NSF 엔지니어', 'ㅋ, 코어가…폭발한다! 여기서 나가야 해!'],
      ['NSF 병사', '우릴 꺼내줘 이 망할 놈들아! 이 빌어먹을 방폭문 열라고!'],
      ['NSF 엔지니어', '으악! 병장님! 사랑해요! 그동안 신세 많이…[잡음]'],
      ['NSF 오퍼레이터', '온도 급상승! 시설 온도 120도! ㅇ, 열 전도를 막을 수가 없습니다!'],
      ['베리아 사령관', '…키릴. 이만 떠나지.'],
      ['키릴 소위', '네, 사령관님.'],
      ['NSF 오퍼레이터', '사령관님? 키릴 소위님? 야, 야! 이 개새끼들아!!'],
      ['TCAS Gen.3 Deepseek', '경고. 열전도 한계점 초과. 현재 온도 203도. 지반 용해가 시작됩니다.'],
      ['NSF 병사', '아, ㅈ…[잡음]'],
      ['AWACS 아테나', '샹들리에, 붕괴합니다!'],
      ["베이커리 2 '제퓨티'", '멘도는…'],
      ["베이커리 1 '멘도'", '여기 있어!'],
      ["베이커리 3 '칼'", '바보 자식…넌 해낼 줄 알았다, 멘도.'],
      ["베이커리 2 '제퓨티'", '결국 샹들리에는 무너져버렸네.'],
      ["베이커리 1 '멘도'", '그래. 하지만…또 다른 파괴를 막았어.'],
      ["베이커리 1 '멘도'", '베이커리 편대, 이제 귀환하자.'],
    ],
  };
})();

// =====================================================================
// 모든 기체·무장 도감 텍스트 및 기체 설명에서 괄호체(...) 일괄 제거
// =====================================================================
(function stripAllEncyclopediaParentheses() {
  const preserveCornerBrackets = true;

  function cleanText(str) {
    if (typeof str !== 'string') return str;
    if (preserveCornerBrackets) {
      const saved = [];
      let s = str.replace(/「[^」]*」/g, (m) => {
        saved.push(m);
        return `__CB_${saved.length - 1}__`;
      });
      s = s.replace(/\s*\([^()]*\)/g, '').replace(/\s*\([^()]*\)/g, '');
      s = s.replace(/__CB_(\d+)__/g, (_, i) => saved[+i]);
      return s.replace(/  +/g, ' ').trim();
    }
    return str.replace(/\s*\([^()]*\)/g, '').replace(/\s*\([^()]*\)/g, '').replace(/  +/g, ' ').trim();
  }

  if (typeof AIRCRAFT !== 'undefined') {
    for (const k in AIRCRAFT) {
      if (AIRCRAFT[k] && AIRCRAFT[k].desc) {
        AIRCRAFT[k].desc = cleanText(AIRCRAFT[k].desc);
      }
    }
  }

  if (typeof AC_FLAVOR !== 'undefined') {
    for (const k in AC_FLAVOR) {
      if (Array.isArray(AC_FLAVOR[k])) {
        AC_FLAVOR[k] = AC_FLAVOR[k].map(cleanText);
      }
    }
  }

  if (typeof WPN_FLAVOR !== 'undefined') {
    for (const k in WPN_FLAVOR) {
      const wf = WPN_FLAVOR[k];
      if (!wf) continue;
      if (wf.title) wf.title = cleanText(wf.title);
      if (wf.sub) wf.sub = cleanText(wf.sub);
      if (Array.isArray(wf.lines)) wf.lines = wf.lines.map(cleanText);
    }
  }
})();



// =====================================================================
// APEX 로컬 적응형 AI 유저 성향 누적 학습 프로필 (localStorage 영속화 · 외부 비용 0)
// =====================================================================
const AI_PROFILE_KEY = 'fs_ai_profile';
const AI_PROFILE_DEFAULT = {
  sorties: 0,
  turnBias: 0.0,      // -1.0(우측 선회 편향) ~ +1.0(좌측 선회 편향)
  aggression: 0.50,   // 0.0(BVR 장거리전 선호) ~ 1.0(WVR 근접 돌진 선호)
  circlePref: 0.0,    // -1.0(저속 원서클 선호) ~ +1.0(고속 투서클·에너지전 선호)
  deckHabit: 0.30,    // 0.0(고고도 교전) ~ 1.0(저공 지형 은폐·강하 선호)
  flareEarly: 0.40,   // 0.0(정밀 CM) ~ 1.0(조기 플레어·채프 남발 경향)
  notchSkill: 0.35,   // 0.0(미숙) ~ 1.0(고숙련 노칭)
  tunnelVision: 0.35, // 0.0(시야 분산 우수) ~ 1.0(단일 표적 추격 고착 높음)
};
const AI_PROFILE = Object.assign({}, AI_PROFILE_DEFAULT);

function loadAiProfile() {
  try {
    const raw = JSON.parse(localStorage.getItem(AI_PROFILE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      AI_PROFILE.sorties = Math.max(0, Math.floor(Number(raw.sorties) || 0));
      AI_PROFILE.turnBias = clamp(Number(raw.turnBias) || 0, -1, 1);
      AI_PROFILE.aggression = clamp(raw.aggression != null ? Number(raw.aggression) : 0.5, 0, 1);
      AI_PROFILE.circlePref = clamp(Number(raw.circlePref) || 0, -1, 1);
      AI_PROFILE.deckHabit = clamp(raw.deckHabit != null ? Number(raw.deckHabit) : 0.3, 0, 1);
      AI_PROFILE.flareEarly = clamp(raw.flareEarly != null ? Number(raw.flareEarly) : 0.4, 0, 1);
      AI_PROFILE.notchSkill = clamp(raw.notchSkill != null ? Number(raw.notchSkill) : 0.35, 0, 1);
      AI_PROFILE.tunnelVision = clamp(raw.tunnelVision != null ? Number(raw.tunnelVision) : 0.35, 0, 1);
    }
  } catch (e) {}
  return AI_PROFILE;
}

function saveAiProfile() {
  try {
    localStorage.setItem(AI_PROFILE_KEY, JSON.stringify(AI_PROFILE));
  } catch (e) {}
}

function resetAiProfile() {
  Object.assign(AI_PROFILE, AI_PROFILE_DEFAULT);
  try { localStorage.removeItem(AI_PROFILE_KEY); } catch (e) {}
}

function computeTelemetrySnapshot(tel) {
  if (!tel) return null;
  const turnBias = tel.turnN >= 6 ? clamp(tel.turnSum / tel.turnN, -1, 1) : null;
  const combatT = (tel.wvrTime || 0) + (tel.bvrTime || 0);
  const aggression = combatT >= 4 ? clamp(tel.wvrTime / combatT, 0, 1) : null;
  const circleN = (tel.oneCircleN || 0) + (tel.twoCircleN || 0);
  const circlePref = circleN >= 6 ? clamp(((tel.twoCircleN || 0) - (tel.oneCircleN || 0)) / circleN, -1, 1) : null;
  const deckHabit = (tel.airTime || 0) >= 5 ? clamp((tel.deckTime || 0) / tel.airTime, 0, 1) : null;
  const flareEarly = (tel.flareEarlyN || 0) >= 2 ? clamp((tel.flareEarlySum || 0) / tel.flareEarlyN, 0, 1) : null;
  const notchSkill = (tel.notchTry || 0) >= 6 ? clamp((tel.notchOk || 0) / tel.notchTry, 0, 1) : null;
  const tunnelVision = (tel.multiTime || 0) >= 4 ? clamp((tel.tunnelTime || 0) / tel.multiTime, 0, 1) : null;
  return { turnBias, aggression, circlePref, deckHabit, flareEarly, notchSkill, tunnelVision };
}

// 실시간 단기 관측치(최대 65%) + 누적 장기 프로필(최소 35%) 블렌딩
function getEffectiveAiProfile(W) {
  const base = Object.assign({}, AI_PROFILE);
  const tel = W && W.apexTel;
  if (!tel || (tel.samples || 0) < 4) return base;
  const snap = computeTelemetrySnapshot(tel);
  const liveW = clamp((tel.samples || 0) / 48, 0.15, AI_PROFILE.sorties > 0 ? 0.65 : 0.85);
  const blend = (longV, shortV) => (shortV == null ? longV : longV * (1 - liveW) + shortV * liveW);
  return {
    sorties: base.sorties,
    turnBias: clamp(blend(base.turnBias, snap.turnBias), -1, 1),
    aggression: clamp(blend(base.aggression, snap.aggression), 0, 1),
    circlePref: clamp(blend(base.circlePref, snap.circlePref), -1, 1),
    deckHabit: clamp(blend(base.deckHabit, snap.deckHabit), 0, 1),
    flareEarly: clamp(blend(base.flareEarly, snap.flareEarly), 0, 1),
    notchSkill: clamp(blend(base.notchSkill, snap.notchSkill), 0, 1),
    tunnelVision: clamp(blend(base.tunnelVision, snap.tunnelVision), 0, 1),
  };
}

function commitAiSortieLearning(W) {
  if (!W || W._apexLearned || W.isTraining) return false;
  const tel = W.apexTel;
  if (!tel || (tel.samples || 0) < 16) return false;
  const snap = computeTelemetrySnapshot(tel);
  if (!snap) return false;
  W._apexLearned = true;
  const alpha = clamp(1 / (AI_PROFILE.sorties + 2), 0.16, 0.45);
  const upd = (key, val, lo, hi) => {
    if (val == null || !Number.isFinite(val)) return;
    AI_PROFILE[key] = clamp(AI_PROFILE[key] * (1 - alpha) + val * alpha, lo, hi);
  };
  upd('turnBias', snap.turnBias, -1, 1);
  upd('aggression', snap.aggression, 0, 1);
  upd('circlePref', snap.circlePref, -1, 1);
  upd('deckHabit', snap.deckHabit, 0, 1);
  upd('flareEarly', snap.flareEarly, 0, 1);
  upd('notchSkill', snap.notchSkill, 0, 1);
  upd('tunnelVision', snap.tunnelVision, 0, 1);
  AI_PROFILE.sorties += 1;
  saveAiProfile();
  return true;
}

const AI_TRAIT_LABELS = {
  turnBias: '선회 편향 (좌+/우-)',
  aggression: '근접 교전 성향',
  circlePref: '서클 스타일 (투+/원-)',
  deckHabit: '저공 비행 편향',
  flareEarly: '조기 CM 남발',
  notchSkill: '노칭 방어 숙련도',
  tunnelVision: '단일 표적 고착',
};

// 리플레이 AI 심층 분석에서 도출된 핵심 실수를 1.6x 강화 가중치로 APEX/OMEGA 성향 프로필에 반영
function applyReplayMistakeReinforcement(reinforcements) {
  if (!Array.isArray(reinforcements) || !reinforcements.length) return [];
  const baseAlpha = clamp(1 / (AI_PROFILE.sorties + 2), 0.16, 0.45);
  const boostedAlpha = clamp(baseAlpha * 1.6, 0.26, 0.65);
  const changes = [];
  for (const item of reinforcements) {
    if (!item || typeof item !== 'object') continue;
    const key = String(item.traitKey || '');
    if (!(key in AI_TRAIT_LABELS)) continue;
    const lo = (key === 'turnBias' || key === 'circlePref') ? -1 : 0;
    const hi = 1;
    const targetVal = clamp(Number(item.targetValue), lo, hi);
    if (!Number.isFinite(targetVal)) continue;
    const prev = Number(AI_PROFILE[key]) || 0;
    const next = clamp(prev * (1 - boostedAlpha) + targetVal * boostedAlpha, lo, hi);
    AI_PROFILE[key] = Number(next.toFixed(3));
    changes.push({
      traitKey: key,
      label: AI_TRAIT_LABELS[key],
      prev: Number(prev.toFixed(2)),
      next: Number(next.toFixed(2)),
      delta: Number((next - prev).toFixed(2)),
      reason: String(item.reason || '리플레이 핵심 실수 강화 반영'),
      weightMul: 1.6,
    });
  }
  if (changes.length) {
    if (AI_PROFILE.sorties < 1) AI_PROFILE.sorties = 1;
    saveAiProfile();
  }
  return changes;
}

function getAiProfileSummary(diffKey) {
  const isOmega = diffKey === 'omega';
  if (!AI_PROFILE.sorties) {
    return isOmega
      ? 'Gemini AI 편대 지휘 · CM 누락 제거 · 무치트 공정 물리 (학습 0회)'
      : '적응형 학습 0회 · 무치트 공정 물리 · 실시간 습관 분석 및 편대 협공 가동';
  }
  const traits = [];
  if (AI_PROFILE.turnBias >= 0.22) traits.push('좌선회 편향');
  else if (AI_PROFILE.turnBias <= -0.22) traits.push('우선회 편향');
  if (AI_PROFILE.circlePref <= -0.22) traits.push('원서클 선호');
  else if (AI_PROFILE.circlePref >= 0.22) traits.push('투서클·에너지전 선호');
  if (AI_PROFILE.aggression >= 0.64) traits.push('근접 돌진형');
  else if (AI_PROFILE.aggression <= 0.36) traits.push('BVR 원거리형');
  if (AI_PROFILE.deckHabit >= 0.58) traits.push('저공 은폐형');
  if (AI_PROFILE.notchSkill >= 0.58) traits.push('노칭 고숙련');
  else if (AI_PROFILE.flareEarly >= 0.62) traits.push('조기 플레어 경향');
  if (AI_PROFILE.tunnelVision >= 0.55) traits.push('단일 표적 고착');
  const traitStr = traits.length ? traits.slice(0, 3).join(' · ') : '균형 잡힌 전술 스타일';
  return isOmega
    ? `Gemini 지휘 + 학습 ${AI_PROFILE.sorties}회 · ${traitStr} (CM 누락 제거 · 무치트)`
    : `적응형 학습 ${AI_PROFILE.sorties}회 · ${traitStr} (무치트 공정 물리)`;
}

loadAiProfile();

// =====================================================================
// 전체 교전 리플레이 자동 보관소 (IndexedDB 'fs_replays_v1' · 최신 5회 출격 유지)
// =====================================================================
const REPLAY_DB_NAME = 'fs_replays_v1';
const REPLAY_STORE_NAME = 'sorties';
const REPLAY_MAX_KEEP = 5;
let _replayMemCache = [];
let _replayListCache = [];

function _openReplayDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('NO_INDEXEDDB'));
      return;
    }
    try {
      const req = indexedDB.open(REPLAY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(REPLAY_STORE_NAME)) {
          db.createObjectStore(REPLAY_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IDB_OPEN_ERR'));
    } catch (e) {
      reject(e);
    }
  });
}

function _toReplaySummary(rec) {
  if (!rec) return null;
  return {
    id: rec.id,
    savedAt: rec.savedAt || Date.now(),
    meta: rec.meta || {},
    hasDebrief: !!rec.debrief,
    debriefGrade: rec.debrief ? rec.debrief.grade : null,
    debriefSource: rec.debrief ? rec.debrief.source : null,
    appliedToProfile: !!rec.appliedToProfile,
    keyframeCount: Array.isArray(rec.keyframes) ? rec.keyframes.length : 0,
    eventCount: Array.isArray(rec.events) ? rec.events.length : 0,
  };
}

async function saveSortieReplay(record) {
  if (!record || !record.id) return false;
  // 메모리 폴백 및 최신 목록 갱신
  _replayMemCache = [record, ..._replayMemCache.filter((r) => r.id !== record.id)].slice(0, REPLAY_MAX_KEEP);
  _replayListCache = _replayMemCache.map(_toReplaySummary);
  try {
    const db = await _openReplayDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(REPLAY_STORE_NAME, 'readwrite');
      const store = tx.objectStore(REPLAY_STORE_NAME);
      store.put(record);
      const allReq = store.getAll();
      allReq.onsuccess = () => {
        const all = (allReq.result || []).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
        const toDel = all.slice(REPLAY_MAX_KEEP);
        for (const d of toDel) store.delete(d.id);
        _replayListCache = all.slice(0, REPLAY_MAX_KEEP).map(_toReplaySummary);
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch (e) {
    return false;
  }
}

async function listSortieReplays() {
  try {
    const db = await _openReplayDb();
    const list = await new Promise((resolve, reject) => {
      const tx = db.transaction(REPLAY_STORE_NAME, 'readonly');
      const req = tx.objectStore(REPLAY_STORE_NAME).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const sorted = list.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)).slice(0, REPLAY_MAX_KEEP);
    _replayListCache = sorted.map(_toReplaySummary);
    return _replayListCache;
  } catch (e) {
    return _replayListCache;
  }
}

async function loadSortieReplay(id) {
  const memHit = _replayMemCache.find((r) => r.id === id);
  try {
    const db = await _openReplayDb();
    const rec = await new Promise((resolve, reject) => {
      const tx = db.transaction(REPLAY_STORE_NAME, 'readonly');
      const req = tx.objectStore(REPLAY_STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rec || memHit || null;
  } catch (e) {
    return memHit || null;
  }
}

async function updateSortieReplayDebrief(id, debrief, appliedToProfile, appliedChanges) {
  const mem = _replayMemCache.find((r) => r.id === id);
  if (mem) {
    mem.debrief = debrief;
    if (appliedToProfile != null) mem.appliedToProfile = !!appliedToProfile;
    if (appliedChanges) mem.appliedChanges = appliedChanges;
  }
  try {
    const db = await _openReplayDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(REPLAY_STORE_NAME, 'readwrite');
      const store = tx.objectStore(REPLAY_STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const rec = req.result;
        if (rec) {
          rec.debrief = debrief;
          if (appliedToProfile != null) rec.appliedToProfile = !!appliedToProfile;
          if (appliedChanges) rec.appliedChanges = appliedChanges;
          store.put(rec);
        }
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    await listSortieReplays();
    return true;
  } catch (e) {
    _replayListCache = _replayMemCache.map(_toReplaySummary);
    return false;
  }
}

async function clearAllSortieReplays() {
  _replayMemCache = [];
  _replayListCache = [];
  try {
    const db = await _openReplayDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(REPLAY_STORE_NAME, 'readwrite');
      tx.objectStore(REPLAY_STORE_NAME).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (e) {}
}

function getCachedReplayList() {
  return _replayListCache;
}

if (typeof window !== 'undefined' && typeof indexedDB !== 'undefined') {
  listSortieReplays().catch(() => {});
}

// =====================================================================
// 완전 초기화 (NEW GAME / DATA WIPE — EAM 'DELETE' 인증 완료 시 호출)
// 모든 해금 기체(UNLOCKS), 기체 마스터리(AC_MASTERY_KILLS), 무장 마스터리(MASTERY_KILLS),
// 미션 클리어 기록(MISSION_CLEARS), 튜토리얼 열람 기록(TUTORIALS_SEEN), SP 프롤로그 기록, APEX AI 학습 프로필, 리플레이 보관함을 완전 초기화한다.
// =====================================================================
function resetAllSaveData() {
  MASTERY_NOSAVE = false;
  AC_MASTERY_NOSAVE = false;
  if (typeof UNLOCKS !== 'undefined') {
    for (const k in UNLOCKS) UNLOCKS[k] = false;
  }
  if (typeof AC_MASTERY_KILLS !== 'undefined') {
    for (const k in AC_MASTERY_KILLS) AC_MASTERY_KILLS[k] = 0;
  }
  if (typeof MASTERY_KILLS !== 'undefined') {
    for (const k in MASTERY_KILLS) MASTERY_KILLS[k] = 0;
  }
  if (typeof MISSION_CLEARS !== 'undefined') {
    for (const k in MISSION_CLEARS) MISSION_CLEARS[k] = false;
  }
  if (typeof TUTORIALS_SEEN !== 'undefined') {
    for (const k in TUTORIALS_SEEN) TUTORIALS_SEEN[k] = false;
  }
  if (typeof SP_INTRO_SEEN !== 'undefined') {
    SP_INTRO_SEEN = false;
  }
  resetAiProfile();
  clearAllSortieReplays();
  try {
    localStorage.removeItem('fs_unlocks');
    localStorage.removeItem('fs_ac_mastery');
    localStorage.removeItem('fs_mastery');
    localStorage.removeItem('fs_mission_clears');
    localStorage.removeItem('fs_tutorials_seen');
    localStorage.removeItem('fs_sp_intro_seen');
    localStorage.removeItem(AI_PROFILE_KEY);
    localStorage.removeItem('unsungAce_checkpoint_v2');
    localStorage.removeItem('fs_tech_tree_v1');
    localStorage.removeItem('fs_wingman_slots_v1');
  } catch (e) {}
  if (typeof resetTechTree === 'function') resetTechTree(typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled);
  if (typeof resetWingmanSlots === 'function') resetWingmanSlots();
  if (typeof clearPersistedCheckpoint === 'function') clearPersistedCheckpoint();
}

WPN_FLAVOR.r73 = WPN_FLAVOR['R-73'];
WPN_FLAVOR.r74 = WPN_FLAVOR['R-74'];


// =====================================================================
// 캠페인 & SP 미션 기상(Weather) 및 시간대(Time of Day) 환경 시스템
// =====================================================================
const WEATHER_TYPES = {
  CLEAR: {
    key: 'CLEAR', name: '맑음 (CLEAR)', short: 'CLEAR',
    cloudCover: 0.12, cloudAlpha: 0.25, cloudAltRange: [2600, 3800],
    fogMul: 0.85, irMul: 1.00, gustAmp: 0.0, rain: false, lightning: false,
  },
  SCATTERED: {
    key: 'SCATTERED', name: '구름 약간 (SCATTERED)', short: 'SCT CLOUDS',
    cloudCover: 0.38, cloudAlpha: 0.48, cloudAltRange: [1900, 3100],
    fogMul: 1.05, irMul: 0.94, gustAmp: 0.04, rain: false, lightning: false,
  },
  CLOUDY: {
    key: 'CLOUDY', name: '흐림 (OVERCAST)', short: 'CLOUDY',
    cloudCover: 0.74, cloudAlpha: 0.68, cloudAltRange: [1300, 2500],
    fogMul: 1.35, irMul: 0.86, gustAmp: 0.08, rain: false, lightning: false,
  },
  CANYON_OVERCAST: {
    key: 'CANYON_OVERCAST', name: '협곡 상부 구름 많음 (CANYON CLOUD DECK)', short: 'CANYON CLOUDS',
    cloudCover: 0.92, cloudAlpha: 0.84, cloudAltRange: [730, 1280], // 협곡 제한고도(760m) 상부를 덮는 짙은 구름층
    fogMul: 1.40, irMul: 0.84, gustAmp: 0.09, rain: false, lightning: false,
  },
  STORM: {
    key: 'STORM', name: '악천후 (THUNDERSTORM)', short: 'STORM',
    cloudCover: 0.95, cloudAlpha: 0.85, cloudAltRange: [950, 2200],
    fogMul: 1.75, irMul: 0.75, gustAmp: 0.22, rain: true, lightning: true,
  },
};

// 미션별 초기 시각(분 단위: 0~1440) 및 기상 설정
// timeScale: 실제 1초당 흐르는 인게임 분(minutes). 예: timeScale = 1.5 이면 실제 20초마다 인게임 30분 경과!
function initMissionEnvironment(W) {
  const m = W.mission;
  let clockMin = 14 * 60 + 30; // 기본 14:30
  let weather = 'CLEAR';
  // 전 미션 공통 실시간 가속: 현실 1분(60초) = 인게임 30분 -> 현실 1초당 인게임 0.5분(30초) 경과
  let dynamicTime = true;
  let timeScale = 0.5; // 분/초 (30 인게임 분 / 60 현실 초 = 0.5)
  let degradeCheckIntervalMin = 0;
  let degradeProb = 0;

  if (m === 1) {
    // 미션 1(요격): 낮, 맑음 (14:30 시작 -> 실시간 가속)
    clockMin = 14 * 60 + 30;
    weather = 'CLEAR';
  } else if (m === 2) {
    // 미션 2(SEAD): 오전, 흐림 (09:15 시작 -> 실시간 가속)
    clockMin = 9 * 60 + 15;
    weather = 'CLOUDY';
  } else if (m === 3) {
    // 미션 3(순수 지상공격): 일출 시간, 흐림 (06:10 시작 -> 실시간 가속으로 아침·오전으로 전환)
    clockMin = 6 * 60 + 10;
    weather = 'CLOUDY';
  } else if (m === 4) {
    // 미션 4(함대): 낮, 악천후 (12:30 시작 -> 실시간 가속)
    clockMin = 12 * 60 + 30;
    weather = 'STORM';
  } else if (m === 5) {
    // 미션 5(대규모 공대공): 새벽(05:10) 시작 -> 실시간 가속(현실 1분 = 인게임 30분)으로 일출·낮으로 변화 + 매 인게임 30분(현실 1분)마다 40% 확률로 흐림->악천후 악화
    clockMin = 5 * 60 + 10;
    weather = 'CLEAR';
    degradeCheckIntervalMin = 30;
    degradeProb = 0.40;
  } else if (m === 5.5 || m === 5.6) {
    // 미션 5.5(핵투발) / 미션 5.6(잿빛 활주로): 동일 시각 야밤, 흐림 (01:20 시작 -> 실시간 가속)
    clockMin = 1 * 60 + 20;
    weather = 'CLOUDY';
  } else if (m === 6) {
    // 미션 6(협곡 돌파): 일몰 직전(17:45 시작 -> 실시간 가속으로 노을·황혼으로 진행), 협곡 상부 구름 많음
    clockMin = 17 * 60 + 45;
    weather = 'CANYON_OVERCAST';
  } else if (m === 6.5) {
    // 미션 6.5(X-40): 일몰 직후(18:20 시작 -> 실시간 가속으로 밤으로 진행), 기지 상공 구름 약간
    clockMin = 18 * 60 + 20;
    weather = 'SCATTERED';
  } else {
    // SP 미션들(7, 8, 9, 10, 12, 13) 및 기타: 전부 랜덤 시각 및 랜덤 날씨 + 실시간 가속(현실 1분 = 인게임 30분)
    const presetTimes = [
      1 * 60 + 40,  // 심야 (01:40)
      5 * 60 + 15,  // 새벽 (05:15)
      6 * 60 + 15,  // 일출 (06:15)
      9 * 60 + 30,  // 오전 (09:30)
      13 * 60 + 20, // 낮 (13:20)
      17 * 60 + 45, // 일몰 직전 (17:45)
      18 * 60 + 25, // 일몰 직후 (18:25)
      22 * 60 + 10, // 야간 (22:10)
    ];
    const presetWeathers = ['CLEAR', 'SCATTERED', 'CLOUDY', 'STORM'];
    clockMin = presetTimes[Math.floor(Math.random() * presetTimes.length)];
    weather = presetWeathers[Math.floor(Math.random() * presetWeathers.length)];
  }

  W.env = {
    clockMin,
    initClockMin: clockMin,
    accumMin: 0,
    nextDegradeMin: degradeCheckIntervalMin || 999999,
    degradeIntervalMin: degradeCheckIntervalMin,
    degradeProb,
    dynamicTime,
    timeScale,
    weather,
    lightningFlash: 0,
    lightningCd: 3 + Math.random() * 6,
    gustVec: [0, 0, 0],
    inCloud: 0, // 0.0 ~ 1.0 (구름 내부 비행 농도)
    clouds: generateCloudCells(m, weather),
  };
  return W.env;
}

function generateCloudCells(mission, weatherKey) {
  const wt = WEATHER_TYPES[weatherKey] || WEATHER_TYPES.CLEAR;
  const cells = [];
  const count = weatherKey === 'CLEAR' ? 14 : weatherKey === 'SCATTERED' ? 42 : weatherKey === 'CANYON_OVERCAST' ? 95 : 72;
  const spanXZ = mission === 6 ? 85000 : 75000;
  for (let i = 0; i < count; i++) {
    const hFrac = ((i * 73) % 100) / 100;
    const alt = wt.cloudAltRange[0] + hFrac * (wt.cloudAltRange[1] - wt.cloudAltRange[0]);
    let x, z;
    if (mission === 6) {
      // 협곡 미션: 협곡 경로(z: 0 ~ 82km) 상부를 덮는 구름 패치 집중 배치
      z = -2000 + (i / count) * 86000 + Math.sin(i * 3.7) * 1800;
      const cx = typeof canyonCenterX === 'function' ? canyonCenterX(z) : 0;
      x = cx + Math.cos(i * 5.3) * 3200;
    } else {
      x = Math.sin(i * 12.9898 + 1.3) * spanXZ;
      z = Math.cos(i * 78.233 + 0.7) * spanXZ;
    }
    const rad = (weatherKey === 'CANYON_OVERCAST' ? 1150 : 1600) + ((i * 37) % 1100);
    const thick = (weatherKey === 'CANYON_OVERCAST' ? 240 : 320) + ((i * 19) % 180);
    cells.push({ x, y: alt, z, r: rad, thick, seed: i });
  }
  return cells;
}

function formatClockHHMM(clockMin) {
  const m = ((Math.floor(clockMin) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getTimeOfDayLabel(clockMin) {
  const h = (((clockMin % 1440) + 1440) % 1440) / 60;
  if (h >= 4.5 && h < 5.75) return '새벽 (DAWN)';
  if (h >= 5.75 && h < 7.25) return '일출 (SUNRISE)';
  if (h >= 7.25 && h < 11.5) return '오전 (MORNING)';
  if (h >= 11.5 && h < 17.0) return '낮 (DAY)';
  if (h >= 17.0 && h < 18.15) return '일몰 직전 (SUNSET)';
  if (h >= 18.15 && h < 19.6) return '일몰 직후 (DUSK)';
  return '야밤 (NIGHT)';
}

// =====================================================================
// [현실 기체 5종 · 실존 무장 9종 · 현실 전술 시스템 4종 확장 팩]
// - 독립 슬롯 5기체 (미션 클리어 해금):
//   M1 -> MiG-29SMT, M2 -> Su-25SM3, M3 -> EF2000, M4 -> B-1B, M6 -> J-20
// - 신규 공대공 무장 4종: R-77-1, IRIS-T, PL-15, PL-10
// - 신규 공대지/대함/CAS 무장: FAB-500/1500 UMPK, LS-6/250, JASSM-ER, LRASM, 9K121 Vikhr-1, Hydra-70 / S-8KOM
// - 신규 전술 시스템 4종: TWS 다표적 살보, UMPK/저피탐 순항미사일, 예인형 레이더 디코이 & Vitebsk-25 DIRCM, CAS 로켓 CCIP & Vikhr SOLT-25 빔라이딩
// =====================================================================

// 1. 신규/개편 공대공 무장 (격자핀 R-77-1, 십자핀 이중펄스 R-77M, TVC IRIS-T / PL-10, 이중펄스 PL-15)
WPN.r77_1 = {
  name: 'R-77-1', seek: 'ARH', guid: 'APN',
  massKg: 190, dryMassKg: 132, propMassKg: 58, lengthM: 3.71, diaM: 0.20,
  thrustN: 17500, burn: 8.2, gmax: 44, turn: 34, life: 85, minMach: 0.80,
  cdSub: 0.27, cdTrans: 0.68, cdSup: 0.28, turnLoss: 0.0032,
  fov: 25, gimbal: 34, pit: 7500, lb: 419, chaffMul: 0.72,
};

// R-77M (Izdeliye 180, Su-35S / Su-57 / Su-27SM / Su-34 / MiG-31BM 독립 제원):
// 격자핀 제거(십자핀 저항력) + 이중 펄스 고체로켓(마하 1.2 이하 또는 15km 종말 진입 시 자동 재점화) + 45G 고기동 + Pitbull 10km
WPN.r77m = {
  name: 'R-77M', seek: 'ARH', guid: 'APN',
  massKg: 190, dryMassKg: 118, propMassKg: 72, lengthM: 3.71, diaM: 0.20,
  dualPulse: { p1Dur: 5.0, p1Thrust: 22500, p1PropKg: 44, p2Dur: 4.0, p2Thrust: 16000, p2PropKg: 28, reigniteMach: 1.2, reigniteDist: 15000, minCoastT: 1.5 },
  thrustN: 22500, burn: 9.0, gmax: 45, turn: 35, life: 105, minMach: 0.80,
  cdSub: 0.23, cdTrans: 0.47, cdSup: 0.25, turnLoss: 0.0028,
  fov: 25, gimbal: 35, pit: 10000, lb: 419, chaffMul: 0.45,
  linkGuide: true, launchRange: 105000,
  loft: { bands: [[28000, 0], [50000, 56000 * FT_M], [Infinity, 64000 * FT_M]], lead: 10000, climbT: 5.0 },
};

WPN.iris_t = {
  name: 'IRIS-T', seek: 'IR', guid: 'APN',
  massKg: 87.4, dryMassKg: 58.4, propMassKg: 29, lengthM: 2.94, diaM: 0.127,
  thrustN: 2900 * LBF, burn: 6.0, gmax: 80, aeroGmax: 36, turn: 52, aeroTurn: 52, tvc: true, life: 30, minMach: 0.58,
  cdSub: 0.27, cdTrans: 0.53, cdSup: 0.31, turnLoss: 0.0038,
  fov: 50, hmdConeDeg: 90, turnL: 160, boostT: 3.1, lb: 193,
  loalRange: 18000, loalSeekerRange: 9000, iirFullT: 3.0,
  irccm: { type: 'IIR', fullLockT: 3.0, flareMul: 0.82, preFlareConeDeg: 1.9 },
};

WPN.pl15 = {
  name: 'PL-15', seek: 'ARH', guid: 'APN',
  massKg: 210, dryMassKg: 126, propMassKg: 84, lengthM: 4.0, diaM: 0.203,
  dualPulse: { p1Dur: 5.5, p1Thrust: 27000, p1PropKg: 54, p2Dur: 4.5, p2Thrust: 19500, p2PropKg: 30, reigniteMach: 1.2, reigniteDist: 15000, minCoastT: 1.5 },
  thrustN: 27000, burn: 10.0,
  gmax: 38, turn: 28, life: 130, minMach: 0.85,
  cdSub: 0.21, cdTrans: 0.44, cdSup: 0.23, turnLoss: 0.0026,
  fov: 25, gimbal: 34, pit: 11000, lb: 463, chaffMul: 0.38,
  linkGuide: true, launchRange: 115000,
  loft: { bands: [[28000, 0], [55000, 58000 * FT_M], [Infinity, 66000 * FT_M]], lead: 11000, climbT: 5.5 },
};

WPN.pl10 = {
  name: 'PL-10', seek: 'IR', guid: 'APN',
  massKg: 105, dryMassKg: 71, propMassKg: 34, lengthM: 3.0, diaM: 0.16,
  thrustN: 3050 * LBF, burn: 6.4, gmax: 78, aeroGmax: 34, turn: 50, aeroTurn: 50, tvc: true, life: 32, minMach: 0.58,
  cdSub: 0.27, cdTrans: 0.54, cdSup: 0.31, turnLoss: 0.0038,
  fov: 48, hmdConeDeg: 85, turnL: 155, boostT: 3.1, lb: 231,
  loalRange: 17000, loalSeekerRange: 8500, iirFullT: 3.1,
  irccm: { type: 'IIR', fullLockT: 3.1, flareMul: 0.85, preFlareConeDeg: 2.0 },
};

// 2. 신규 공대지 / 대함 / CAS 무장 및 방어 장비 사양
const UMPK500 = {
  name: 'FAB-500 UMPK', lb: 1210, massKg: 550,
  deployT: 0.55, glideLD: 10.5, turn: 22, gmax: 4.0,
  minGlideSpd: 150, diveDist: 1700, terrainMargin: 80,
  hp: 85, hitRadius: 1.9, radius: 40, dmg: 900,
  samDetectMul: 1.0, ciwsInterceptMul: 1.0,
  minRange: 1100, maxCapRange: 45000, autoSnapConeDeg: 40, life: 240,
};

const UMPK1500 = {
  name: 'FAB-1500 UMPK', lb: 3420, massKg: 1550,
  deployT: 0.65, glideLD: 9.2, turn: 18, gmax: 3.5,
  minGlideSpd: 160, diveDist: 1800, terrainMargin: 85,
  hp: 110, hitRadius: 2.2, radius: 58, dmg: 1340,
  samDetectMul: 1.0, ciwsInterceptMul: 1.0,
  minRange: 1300, maxCapRange: 40000, autoSnapConeDeg: 40, life: 230,
};

const LS6 = {
  name: 'LS-6/250', lb: 560, massKg: 254,
  deployT: 0.60, glideLD: 15.0, turn: 26, gmax: 4.5,
  minGlideSpd: 145, diveDist: 1800, terrainMargin: 85,
  hp: 70, hitRadius: 1.6, radius: 31, dmg: 640,
  samDetectMul: 0.65, ciwsInterceptMul: 0.70,
  minRange: 1100, maxCapRange: 52000, autoSnapConeDeg: 38, life: 255,
};

const JASSM = {
  name: 'AGM-158B JASSM-ER', lb: 2250, speed: 325, accel: 85, turn: 40,
  terrainMargin: 95, seaSkimAlt: 26, climbRate: 170, diveDist: 3600,
  hp: 135, hitRadius: 1.8, radius: 44, dmg: 1240, life: 420,
  weaveRange: 4200, weaveYawDeg: 26, weavePitchDeg: 18, jinkInterval: [0.22, 0.46],
  stealthCruise: true, samDetectMul: 0.40, ciwsInterceptMul: 0.45,
};

const LRASM = {
  name: 'AGM-158C LRASM', lb: 2500, speed: 315, accel: 85, turn: 44,
  terrainMargin: 80, seaSkimAlt: 18, climbRate: 175, diveDist: 3200,
  hp: 150, hitRadius: 1.8, radius: 36, dmg: 1220, life: 440,
  weaveRange: 4600, weaveYawDeg: 30, weavePitchDeg: 20, jinkInterval: [0.18, 0.40],
  stealthCruise: true, antiShipPriority: true, samDetectMul: 0.35, ciwsInterceptMul: 0.35,
};

// 9K121 Vikhr-1: 8kg 탠덤 성형작약 대전차 탄두 — 전차 ×1.55(605: T-90M 1발 격파), 벙커 ×0.55, 함선 ×0.40
const VIKHR = {
  name: '9K121 Vikhr-1', lb: 100, massKg: 45,
  speed: 610, accel: 290, turn: 46, gmax: 24,
  range: 11000, life: 28, radius: 14, dmg: 390, airDmg: 110,
  proxFuzeAir: 14, maxAirTargetSpd: 260,
  spiralAmp: 10, spiralFreq: 11.5,
  gimbalDeg: 45, beamBreakT: 1.2,
  guidance: 'BEAM_RIDE', zoom: 2.2, lookSensMul: 0.35,
};

const ROCKET_HYDRA = {
  key: 'hydra70', name: 'Hydra-70', lb: 24, speed: 740, accel: 260, burnT: 1.1,
  life: 8.5, radius: 16, dmg: 220, fireInterval: 0.11, spread: 0.0085, range: 5500,
};

const ROCKET_S8 = {
  key: 's8kom', name: 'S-8KOM', lb: 28, speed: 610, accel: 240, burnT: 0.9,
  life: 8.0, radius: 18, dmg: 280, fireInterval: 0.11, spread: 0.0095, range: 5000,
};

const DIRCM_VITEBSK = { name: 'L370 Vitebsk-25', range: 6500, fovDeg: 180, maxT: 1.4, cooldown: 28, charges: 2 };
const TOWED_DECOY_ALE50 = { name: 'AN/ALE-50', cableLen: 120, duration: 45, cooldown: 25, charges: 4, range: 2500, interceptChance: 0.88 };
const TOWED_DECOY_ALE50_F18 = { name: 'AN/ALE-50', cableLen: 120, duration: 40, cooldown: 30, charges: 2, range: 2500, interceptChance: 0.85 };
const TOWED_DECOY_ARIEL = { name: 'Ariel', cableLen: 120, duration: 40, cooldown: 28, charges: 2, range: 2500, interceptChance: 0.85 };

// STORES 확장 (내부 무장창 & 파일런 모멘트 팔)
if (typeof STORES !== 'undefined') {
  if (Array.isArray(STORES.internalAc)) {
    if (!STORES.internalAc.includes('j20')) STORES.internalAc.push('j20');
    if (!STORES.internalAc.includes('b1b')) STORES.internalAc.push('b1b');
  }
  if (STORES.missileArm) {
    STORES.missileArm.umpk500 = [0.55, 0.55, 0.30, 0.30];
    STORES.missileArm.umpk1500 = [0.45, 0.45, 0.22, 0.22];
    STORES.missileArm.ls6 = [0.16, 0.16, 0.16, 0.16];
    STORES.missileArm.jassm = [0.22, 0.22, 0.35, 0.35];
    STORES.missileArm.lrasm = [0.22, 0.22, 0.35, 0.35];
    STORES.missileArm.vikhr = [0.55, 0.55, 0.55, 0.55];
    STORES.missileArm.rockets = [0.48, 0.48];
  }
}

// 러시아 디지털 RWR (L-150 파스텔) 기본 탑재 기체 등록
if (typeof NATIVE_L150_KEYS !== 'undefined') {
  NATIVE_L150_KEYS.mig29smt = true;
  NATIVE_L150_KEYS.su25sm3 = true;
}

// 3. 신규 독립 슬롯 실존 기체 5종 정의
// 3-1. MiG-29SMT (M1 클리어 해금 — 동구권 경량 전선전투기)
AIRCRAFT.mig29smt = {
  key: 'mig29smt', name: 'MiG-29SMT', desc: '경량 전선전투기 / R-77-1·IRST·높은 고받음각',
  emptyLb: 25574, fuelLb: 10913,
  wetN: 36600 * LBF, dryN: 22220 * LBF,
  burnDry: (0.78 * 22220 / 3600) * 0.8, abMul: 3.4,
  S: 38.0, cd0: 0.0205, k: 0.112,
  clA: 0.085 * R2D, aStall: 24 * D2R, clMax: 1.68, maxAoA: 30 * D2R, fcsAoA: 28 * D2R,
  pr: 60 * D2R, rr: 162 * D2R, yr: 30 * D2R,
  fcsG: 9.0, structG: 12.0, hp: 125, gearH: 1.75,
  gun: 150, gunName: 'Gsh-30-1', gunRate: 30, gunDmgMul: 3, rwrDeg: 1.8,
  hasIrst: true, maxStt: 2, sttPeriphery: 3.8, twsPenalty: 0.65, twsSalvoMax: 2,
  ammoNames: { aim120: 'R-77-1', aim7: 'R-27ER', aim9: 'R-73' },
  loadouts: [
    { aim120: 4, aim120Type: 'r77_1', aim7: 0, aim9: 2, aim9Type: 'r73' },
    { aim120: 2, aim120Type: 'r77_1', aim7: 2, aim7Type: 'r27er', aim9: 2, aim9Type: 'r73' },
  ],
  loadouts2: [
    { umpk500: 2, aim120: 2, aim120Type: 'r77_1', aim7: 0, aim9: 2, aim9Type: 'r73' },
    { kh31p: 2, agm: 2, agmKind: 'kab500', aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r73' },
  ],
  loadouts3: [
    { ashm: 2, kh31p: 2, aim120: 2, aim120Type: 'r77_1', aim7: 0, aim9: 2, aim9Type: 'r73' },
    { umpk500: 2, ashm: 2, aim120: 2, aim120Type: 'r77_1', aim7: 0, aim9: 2, aim9Type: 'r73' },
  ],
  loadouts4: [
    { umpk500: 2, aim120: 4, aim120Type: 'r77_1', aim7: 0, aim9: 4, aim9Type: 'r73' },
    { bomb: 'mk83', bombs: 2, bombArms: [0.6, 0.6], agm: 2, agmKind: 'kab500', aim120: 4, aim120Type: 'r77_1', aim7: 0, aim9: 2, aim9Type: 'r73' },
  ],
};

// 3-2. Su-25SM3 (M2 클리어 해금 — 동구권 중장갑 근접지원기)
AIRCRAFT.su25sm3 = {
  key: 'su25sm3', name: 'Su-25SM3', desc: '중장갑 근접지원기 / Vikhr·S-8 로켓·Vitebsk DIRCM',
  emptyLb: 21605, fuelLb: 6614,
  wetN: 19840 * LBF, dryN: 19840 * LBF, noAb: true,
  burnDry: (0.56 * 19840 / 3600) * 0.8, abMul: 1,
  S: 30.1, cd0: 0.026, k: 0.095,
  clA: 0.092 * R2D, aStall: 20 * D2R, clMax: 1.72, maxAoA: 24 * D2R, fcsAoA: 22 * D2R,
  pr: 46 * D2R, rr: 135 * D2R, yr: 26 * D2R,
  fcsG: 6.5, structG: 9.0, hp: 250, gearH: 1.65,
  gun: 250, gunName: 'GSh-30-2', gunRate: 50, gunDmg: 22,
  gunMix: { cycle: 4, duDmg: 30, heiDmg: 22, splashR: 18, splashDmg: 14 },
  rwrDeg: 1.8,
  noRadar: true, hasTgp: true,
  maws: { range: 6500 }, dircm: true, dircm360: true, dircmSpec: DIRCM_VITEBSK,
  ammoNames: { aim9: 'R-73' },
  loadouts: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r73', vikhr: 8, rockets: 40, rocketKind: 's8kom' },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r73', vikhr: 10, rockets: 40, rocketKind: 's8kom' },
  ],
  loadouts2: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r73', vikhr: 10, rockets: 40, rocketKind: 's8kom' },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r73', umpk500: 2, vikhr: 8 },
  ],
  loadouts3: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r73', vikhr: 10, rockets: 40, rocketKind: 's8kom', ashm: 2 },
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r73', umpk500: 2, vikhr: 8, ashm: 2 },
  ],
  loadouts4: [
    { aim120: 0, aim7: 0, aim9: 2, aim9Type: 'r73', umpk500: 2, vikhr: 10, rockets: 40, rocketKind: 's8kom' },
  ],
};

// 3-3. Eurofighter Typhoon — EF2000 (M3 클리어 해금 — 유럽 고추력 제공기)
AIRCRAFT.ef2000 = {
  key: 'ef2000', name: 'EF2000', desc: '고추력 유럽 제공기 / 슈퍼크루즈·Meteor·IRIS-T·예인 디코이',
  emptyLb: 24250, fuelLb: 11014,
  wetN: 40500 * LBF, dryN: 27000 * LBF, supercruise: true,
  burnDry: (0.74 * 27000 / 3600) * 0.8, abMul: 3.0,
  S: 51.2, cd0: 0.0162, k: 0.102,
  clA: 0.088 * R2D, aStall: 23 * D2R, clMax: 1.70, maxAoA: 30 * D2R, fcsAoA: 28 * D2R,
  pr: 62 * D2R, rr: 172 * D2R, yr: 31 * D2R,
  fcsG: 9.0, structG: 12.5, hp: 145, gearH: 1.85,
  gun: 150, gunName: 'BK-27 27mm', gunRate: 28, gunDmg: 17, rwrDeg: 1.0,
  hasIrst: true, maws: { range: 7500 },
  maxStt: 4, sttPeriphery: 2.8, twsPenalty: 0.32, twsSalvoMax: 4,
  towedDecoy: TOWED_DECOY_ARIEL,
  ammoNames: { aim120: 'Meteor', aim7: 'Meteor', aim9: 'IRIS-T' },
  loadouts: [
    { aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 4, aim9Type: 'iris_t' },
    { aim120: 6, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  ],
  loadouts2: [
    { taurus: 2, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
    { scalp: 2, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
    { gbu32: 4, sdb: 4, aim120: 2, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  ],
  loadouts3: [
    { taurus: 2, ashm: 2, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
    { scalp: 2, ashm: 2, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
    { gbu32: 4, ashm: 2, aim120: 2, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  ],
  loadouts4: [
    { taurus: 2, gbu32: 2, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 4, aim9Type: 'iris_t' },
    { scalp: 2, gbu32: 2, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 4, aim9Type: 'iris_t' },
  ],
};

// 3-4. B-1B Lancer (M4 클리어 해금 — 서방권 가변익 초음속 전략폭격기)
const B1B_LOADOUTS_STD = [
  { aim120: 0, aim7: 0, aim9: 0, jassm: 8, gbu31: 8 },
  { aim120: 0, aim7: 0, aim9: 0, lrasm: 12 },
  { aim120: 0, aim7: 0, aim9: 0, gbu31: 12 },
  { aim120: 0, aim7: 0, aim9: 0, bomb: 'cbu87', bombs: 24, bombArms: Array(24).fill(0.15) },
  { aim120: 0, aim7: 0, aim9: 0, jassm: 4, bomb: 'cbu105', bombs: 16, bombArms: Array(16).fill(0.15) },
];
AIRCRAFT.b1b = {
  key: 'b1b', name: 'B-1B Lancer', desc: '가변익 초음속 전략폭격기 / JASSM-ER·LRASM 대량 투발·ALE-50',
  emptyLb: 192000, fuelLb: 180000,
  wetN: 123120 * LBF, dryN: 69560 * LBF,
  burnDry: (0.74 * 69560 / 3600) * 0.8, abMul: 3.8,
  S: 181.2, cd0: 0.0175, k: 0.046,
  clA: 0.096 * R2D, aStall: 20 * D2R, clMax: 1.80, maxAoA: 20 * D2R, fcsAoA: 18 * D2R,
  pr: 24 * D2R, rr: 58 * D2R, yr: 12 * D2R,
  fcsG: 3.5, structG: 5.5, hp: 420, gearH: 2.8,
  gun: 0, rwrDeg: 1.2,
  stealthLock: 22000, maws: { range: 9000 },
  towedDecoy: TOWED_DECOY_ALE50,
  swing: { min: 15, max: 67.5, rate: 7.5, presets: [15, 45, 67.5], cd0Max: 0.0135, clAMax: 0.050 * R2D, aStallMax: 13 * D2R, clMaxMax: 0.95, maxAoAMax: 13 * D2R, rollMul: 1.28, autoMachMin: 0.50, autoMachMax: 1.05 },
  loadouts: B1B_LOADOUTS_STD,
  loadouts2: B1B_LOADOUTS_STD,
  loadouts3: [
    { aim120: 0, aim7: 0, aim9: 0, lrasm: 12 },
    { aim120: 0, aim7: 0, aim9: 0, jassm: 8, gbu31: 8 },
  ],
  loadouts4: B1B_LOADOUTS_STD,
};

// 3-5. Chengdu J-20 Mighty Dragon (M6 클리어 해금 — 5세대 장거리 스텔스 제공기)
AIRCRAFT.j20 = {
  key: 'j20', name: 'J-20', desc: '5세대 장거리 스텔스 제공기 / PL-15 초장거리·PL-10·기총 없음',
  emptyLb: 38800, fuelLb: 25350,
  wetN: 70000 * LBF, dryN: 43000 * LBF, supercruise: true,
  burnDry: (0.74 * 43000 / 3600) * 0.8, abMul: 3.0,
  S: 73.0, cd0: 0.0155, k: 0.100,
  clA: 0.084 * R2D, aStall: 23 * D2R, clMax: 1.58, maxAoA: 31 * D2R, fcsAoA: 29 * D2R,
  pr: 58 * D2R, rr: 145 * D2R, yr: 30 * D2R,
  fcsG: 9.5, structG: 12.5, hp: 145, gearH: 2.0,
  gun: 0, rwrDeg: 1.0,
  stealthLock: 6000, hasIrst: true, maws: { range: 8500 },
  maxStt: 4, sttPeriphery: 2.6, twsPenalty: 0.28, twsSalvoMax: 4,
  ammoNames: { aim120: 'PL-15', aim9: 'PL-10' },
  loadouts: [
    { aim120: 4, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10' },
    { aim120: 6, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10' },
  ],
  loadouts2: [
    { ls6: 4, aim120: 4, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10' },
  ],
  loadouts3: [
    { ls6: 4, aim120: 4, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10' },
  ],
  loadouts4: [
    { ls6: 4, aim120: 6, aim120Type: 'pl15', aim7: 0, aim9: 2, aim9Type: 'pl10' },
  ],
};

// 4. 기존 기체 전술 시스템 유기적 연동 (TWS 살보, 예인 디코이, Hydra-70, UMPK, JASSM/LRASM)
(function applyExistingAircraftUpgrades() {
  const twsMap = {
    f16v: 3, f15ex: 4, f18: 4, ea18g: 4, rafale: 3, rafale_f5: 4,
    su35: 3, f22: 4, su57: 3, mig31: 4, f35c: 4, f35b: 4,
  };
  for (const k in twsMap) {
    if (AIRCRAFT[k]) AIRCRAFT[k].twsSalvoMax = twsMap[k];
  }
  if (AIRCRAFT.f18) {
    AIRCRAFT.f18.towedDecoy = TOWED_DECOY_ALE50_F18;
  }
  // A-10C: 기존 CBU-87/AGM-65 외에 Hydra-70 x38 로켓 포드 로드아웃 세트 추가
  if (AIRCRAFT.a10) {
    const a10RocketLo = {
      aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0,
      rockets: 38, rocketKind: 'hydra70', agm: 4,
    };
    const ensureA10 = (arr) => {
      if (Array.isArray(arr) && !arr.some((l) => l && l.rockets)) arr.push(Object.assign({}, a10RocketLo));
    };
    AIRCRAFT.a10.loadouts = AIRCRAFT.a10.loadouts.slice();
    AIRCRAFT.a10.loadouts2 = AIRCRAFT.a10.loadouts2.slice();
    AIRCRAFT.a10.loadouts3 = AIRCRAFT.a10.loadouts3.slice();
    AIRCRAFT.a10.loadouts4 = AIRCRAFT.a10.loadouts4.slice();
    ensureA10(AIRCRAFT.a10.loadouts);
    ensureA10(AIRCRAFT.a10.loadouts2);
    ensureA10(AIRCRAFT.a10.loadouts3);
    ensureA10(AIRCRAFT.a10.loadouts4);
  }
  // Su-24M / Su-34: UMPK 활공폭탄 세트 추가
  if (AIRCRAFT.su24 && Array.isArray(AIRCRAFT.su24.loadouts2)) {
    AIRCRAFT.su24.loadouts2 = AIRCRAFT.su24.loadouts2.concat([
      { umpk500: 4, aim120: 0, aim7: 0, aim9: 4, kh59: 2 },
    ]);
  }
  if (AIRCRAFT.su34 && Array.isArray(AIRCRAFT.su34.loadouts2)) {
    AIRCRAFT.su34.loadouts2 = AIRCRAFT.su34.loadouts2.concat([
      { umpk1500: 2, aim120: 4, aim7: 0, aim9: 2, agm: 4, agmKind: 'kab500' },
    ]);
  }
  // F-15EX: JASSM-ER 공대지 스탠드오프 세트 추가
  if (AIRCRAFT.f15ex && Array.isArray(AIRCRAFT.f15ex.loadouts2)) {
    AIRCRAFT.f15ex.loadouts2 = AIRCRAFT.f15ex.loadouts2.concat([
      { jassm: 4, aim120: 4, aim7: 0, aim9: 2 },
    ]);
  }
  // F/A-18E: LRASM 저피탐 대함 세트 추가
  if (AIRCRAFT.f18 && Array.isArray(AIRCRAFT.f18.loadouts3)) {
    AIRCRAFT.f18.loadouts3 = AIRCRAFT.f18.loadouts3.concat([
      { lrasm: 4, aim120: 2, aim7: 0, aim9: 2 },
    ]);
  }
})();

// BFM 프로필 & 스로틀/에어브레이크 프로필 등록
if (typeof BFM_PROFILE !== 'undefined') {
  BFM_PROFILE.mig29smt = { rateScore: 8.2, radiusScore: 8.8, energyScore: 8.4, cornerSpd: 200, style: 'ONE_CIRCLE' };
  BFM_PROFILE.su25sm3  = { rateScore: 6.4, radiusScore: 8.2, energyScore: 5.0, cornerSpd: 160, style: 'ONE_CIRCLE' };
  BFM_PROFILE.ef2000   = { rateScore: 9.6, radiusScore: 9.1, energyScore: 9.7, cornerSpd: 220, style: 'VERTICAL' };
  BFM_PROFILE.b1b      = { rateScore: 2.6, radiusScore: 2.2, energyScore: 8.2, cornerSpd: 280, style: 'VERTICAL' };
  BFM_PROFILE.j20      = { rateScore: 8.8, radiusScore: 8.5, energyScore: 9.8, cornerSpd: 225, style: 'VERTICAL' };
}
if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
  THROTTLE_AIRBRAKE_PROFILE.mig29smt = { thrUp: 0.60, thrDn: 0.64, sbIn: 1.30, sbOut: 2.15, desc: 'RD-33 쌍발(민첩한 응답 및 후미 스플릿 에어브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.su25sm3  = { thrUp: 0.36, thrDn: 0.42, sbIn: 2.30, sbOut: 2.90, desc: 'R-195 터보젯(안정적 저공 추력 / 익단 스플릿 에어브레이크 초고속 전개)' };
  THROTTLE_AIRBRAKE_PROFILE.ef2000   = { thrUp: 0.74, thrDn: 0.78, sbIn: 1.65, sbOut: 2.60, desc: 'EJ200 디지털 FADEC(초고속 추력 응답 / 등판 에어브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.b1b      = { thrUp: 0.28, thrDn: 0.30, sbIn: 0.70, sbOut: 1.15, desc: 'F101 4발 전략폭격기(대형 엔진 관성으로 묵직한 추력 변환)' };
  THROTTLE_AIRBRAKE_PROFILE.j20      = { thrUp: 0.72, thrDn: 0.75, sbIn: 1.55, sbOut: 2.45, desc: '5세대 FADEC 쌍발(정밀 추력 제어 및 통합 공력 브레이크)' };
}

// 5. 미션 클리어 기반 독립 슬롯 해금 체계 (M1/M2/M3/M4/M5/M6)
const MISSION_UNLOCK_AC = [
  { key: 'mig29smt', clearKey: 'm1', missionLabel: 'M1 (보라매 훈련)' },
  { key: 'su25sm3',  clearKey: 'm2', missionLabel: 'M2 (대공망 제압)' },
  { key: 'ef2000',   clearKey: 'm3', missionLabel: 'M3 (강철의 폭풍)' },
  { key: 'b1b',      clearKey: 'm4', missionLabel: 'M4 (고래 사냥 작전)' },
  { key: 'kf21',     clearKey: 'm5', missionLabel: 'M5 (비상 탈출)' },
  { key: 'j20',      clearKey: 'm6', missionLabel: 'M6 (하늘의 영웅)' },
];

function isMissionAcUnlocked(key) {
  const entry = MISSION_UNLOCK_AC.find((e) => e.key === key);
  if (!entry) return true;
  if (typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS[entry.clearKey]) return true;
  return false;
}

function getLockedMissionAircraft() {
  return MISSION_UNLOCK_AC.filter((e) => !isMissionAcUnlocked(e.key));
}

// selAcOrder 래핑: 해금된 신규 독립 슬롯 기체를 모든 출격 가능 미션에 노출 (swap형 영구 승급 반영)
const _origSelAcOrderExpansion = selAcOrder;
selAcOrder = function(mission) {
  const list = _origSelAcOrderExpansion(mission).slice();
  const unlockedNew = MISSION_UNLOCK_AC
    .filter((e) => isMissionAcUnlocked(e.key))
    .map((e) => (AC_MASTERY[e.key] && AC_MASTERY[e.key].swap && acMasteryOn(e.key)) ? AC_MASTERY[e.key].up : e.key);
  for (const k of unlockedNew) {
    if (!list.includes(k)) list.push(k);
  }
  return list;
};

// canEquipDropTank 래핑: B-1B 전략폭격기는 대형 내부연료 기체이므로 외부 드롭탱크 제외
const _origCanEquipDropTankExpansion = canEquipDropTank;
canEquipDropTank = function(acOrKey, mission) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (k === 'b1b' || k === 'bm335') return false;
  return _origCanEquipDropTankExpansion(acOrKey, mission);
};

// loadoutsOf 래핑: M3(강철의 폭풍), M8(알리콘 부상/대잠)에서 신규 5기체 및 A-10C 로켓 세트 전용 로드아웃 제공
const _origLoadoutsOfExpansion = loadoutsOf;
loadoutsOf = function(ac, mission) {
  const k = ac && ac.key;
  if (mission === 3) {
    if (k === 'a10') {
      return [
        { aim9: 0, aim120: 0, aim7: 0, bomb: 'cbu87', bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2], agm: 6 },
        { aim9: 0, aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70', bomb: 'cbu87', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 4 },
        { aim9: 0, aim120: 0, aim7: 0, bomb: 'mk84',  bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 6 },
      ];
    }
    if (k === 'su25sm3') {
      return [
        { aim9: 0, aim120: 0, aim7: 0, vikhr: 12, rockets: 40, rocketKind: 's8kom', umpk500: 2 },
        { aim9: 0, aim120: 0, aim7: 0, vikhr: 16, rockets: 40, rocketKind: 's8kom' },
      ];
    }
    if (k === 'b1b') {
      return [
        { aim9: 0, aim120: 0, aim7: 0, jassm: 8, gbu31: 12 },
        { aim9: 0, aim120: 0, aim7: 0, gbu31: 16 },
      ];
    }
    if (k === 'mig29smt') {
      return [
        { aim9: 0, aim120: 0, aim7: 0, umpk500: 4, agm: 4, agmKind: 'kab500' },
        { aim9: 0, aim120: 0, aim7: 0, kh31p: 2, umpk500: 2, agm: 4, agmKind: 'kab500' },
      ];
    }
    if (k === 'ef2000') {
      return [
        { aim9: 0, aim120: 0, aim7: 0, scalp: 4, gbu32: 4 },
        { aim9: 0, aim120: 0, aim7: 0, gbu32: 4, sdb: 8 },
      ];
    }
    if (k === 'j20') {
      return [{ aim9: 0, aim120: 0, aim7: 0, ls6: 8 }];
    }
  }
  return _origLoadoutsOfExpansion(ac, mission);
};

// getMission7Loadouts(M8 알리콘) 확장: 부상 페이즈 및 대잠 페이즈에서 신규 5기체 전용 로드아웃 지원
const _origGetMission7LoadoutsExpansion = getMission7Loadouts;
getMission7Loadouts = function(ac, isSurfacePhase) {
  const k = (ac && ac.key) || 'f18';
  if (!isSurfacePhase) {
    if (k === 'b1b') {
      return [{ aim9: 0, aim120: 0, aim7: 0, torpedo: 6, asroc: 4, lrasm: 4 }];
    }
    if (k === 'su25sm3') {
      return [{ aim9: 2, aim9Type: 'r73', aim120: 0, aim7: 0, torpedo: 6, asroc: 4, vikhr: 6 }];
    }
    if (k === 'mig29smt') {
      return [{ aim9: 2, aim9Type: 'r73', aim120: 2, aim120Type: 'r77_1', aim7: 0, torpedo: 6, asroc: 4 }];
    }
    if (k === 'ef2000') {
      return [{ aim9: 2, aim9Type: 'iris_t', aim120: 2, aim120Type: 'meteor', aim7: 0, torpedo: 6, asroc: 4 }];
    }
    if (k === 'j20') {
      return [{ aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl15', aim7: 0, torpedo: 6, asroc: 4 }];
    }
  } else {
    if (k === 'b1b') {
      return [{ aim9: 0, aim120: 0, aim7: 0, lrasm: 8, jassm: 4, gbu31: 4 }];
    }
    if (k === 'su25sm3') {
      return [{ aim9: 2, aim9Type: 'r73', aim120: 0, aim7: 0, vikhr: 10, rockets: 40, rocketKind: 's8kom', umpk500: 2 }];
    }
    if (k === 'mig29smt') {
      return [{ aim9: 2, aim9Type: 'r73', aim120: 2, aim120Type: 'r77_1', aim7: 0, umpk500: 2, ashm: 4 }];
    }
    if (k === 'ef2000') {
      return [{ aim9: 2, aim9Type: 'iris_t', aim120: 2, aim120Type: 'meteor', aim7: 0, scalp: 4, ashm: 4 }];
    }
    if (k === 'j20') {
      return [{ aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl15', aim7: 0, ls6: 8 }];
    }
  }
  return _origGetMission7LoadoutsExpansion(ac, isSurfacePhase);
};

// 6. M1 APEX 디버그 치트코드 (cheatcodefordebug): 모든 기체·마스터리·본편/SP 클리어 영구 해금
function unlockAllForDebugCheat() {
  MASTERY_NOSAVE = false;
  AC_MASTERY_NOSAVE = false;
  const allMissionKeys = [
    'm1', 'm2', 'm3', 'm4', 'm45', 'm5', 'm55', 'm6', 'm65',
    'm7', 'm8', 'm9', 'm10', 'm12', 'm13',
    'ace_su57', 'ace_su35', 'ace_f22', 'ace_x40',
  ];
  if (typeof MISSION_CLEARS !== 'undefined') {
    for (const mk of allMissionKeys) MISSION_CLEARS[mk] = true;
    for (const k in MISSION_CLEARS) MISSION_CLEARS[k] = true;
    if (typeof saveMissionClears === 'function') saveMissionClears();
  }
  if (typeof UNLOCKS !== 'undefined') {
    for (const k in UNLOCKS) UNLOCKS[k] = true;
    if (typeof saveUnlocks === 'function') saveUnlocks();
  }
  if (typeof MASTERY !== 'undefined' && typeof MASTERY_KILLS !== 'undefined') {
    for (const k in MASTERY_KILLS) {
      if (MASTERY[k] && typeof MASTERY[k].need === 'number') {
        MASTERY_KILLS[k] = Math.max(MASTERY_KILLS[k] || 0, MASTERY[k].need);
      }
    }
    if (typeof saveMastery === 'function') saveMastery();
  }
  if (typeof AC_MASTERY !== 'undefined' && typeof AC_MASTERY_KILLS !== 'undefined') {
    for (const k in AC_MASTERY_KILLS) {
      const M = AC_MASTERY[k];
      if (M) {
        AC_MASTERY_KILLS[k] = Math.max(AC_MASTERY_KILLS[k] || 0, M.need || 0, M.masterNeed || 0);
      }
    }
    if (typeof saveAcMastery === 'function') saveAcMastery();
  }
  if (typeof techTreeUnlockAll === 'function') techTreeUnlockAll(true);
  return true;
}

// 7. 도감 플레이버 텍스트 (AC_FLAVOR & WPN_FLAVOR)
AC_FLAVOR.mig29smt = [
  '서방권의 F-16과 F/A-18 같은 경량 전술 전투기에 대항하여 전선 영공을 장악하기 위해 개발된 쌍발 경량 제공 전투기의 현대화 개량형.',
  '초기형의 고질적인 약점이었던 짧은 항속거리를 극복하기 위해 등줄기 척추 부분에 대형 컨포멀 연료탱크를 증설하였으며, RD-33 쌍발 엔진과 주익 앞전 연장부(LERX)의 조합으로 저속 고받음각 영역에서도 날카로운 기수 지향성을 발휘한다.',
  '주크-ME(Zhuk-ME) 레이더와 OEPS-29 광학 추적 장비(IRST), 헬멧 조준기를 통합하여 최대 2개 표적 동시 BVR 교전(R-77-1)과 근접 R-73 사격은 물론, Kh-31P 대레이더 미사일과 FAB-500 UMPK 활공폭탄을 활용한 다목적 타격까지 수행한다.',
  '나토 코드명은 「펄크럼(지렛대)」.',
];

AC_FLAVOR.su25sm3 = [
  '최전선 지상군을 직접 지원하고 적의 기갑·방공 진지를 격멸하기 위해 개발된 중장갑 근접항공지원기 Su-25의 최신예 현대화 개량형.',
  '조종석을 감싸는 용접 티타늄 장갑과 엔진 사이 방탄 격벽으로 높은 내탄성(HP 250)을 확보하였으며, 애프터버너 없는 쌍발 R-195 터보젯 엔진 덕분에 중장갑 공격기임에도 마하 0.8급의 빠른 저공 진입과 이탈 속도를 발휘한다.',
  '기수 하부의 SOLT-25 전자광학 표적지시 장비로 초음속 레이저 유도 미사일 9K121 비흐르(Vikhr)와 S-8KOM 다연장 로켓 포드, FAB-500 UMPK 활공폭탄을 운용하며, L370 비텝스크-25(Vitebsk-25) 지향성 적외선 방해장비(DIRCM)가 접근하는 열추적 미사일을 레이저로 직접 무력화한다.',
  '나토 코드명은 「프로그풋(개구리발)」, 러시아 조종사들 사이의 애칭은 「그라치(갈까마귀)」.',
];

AC_FLAVOR.ef2000 = [
  '냉전 말기 소련의 차세대 제공 전투기에 압도적인 비행 성능으로 맞서기 위해 영국·독일·이탈리아·스페인 4개국이 공동 개발한 고기동 델타-카나드 제공 전투기.',
  '정적 불안정 델타익과 전방 카나드, 그리고 높은 추력 대 중량비를 자랑하는 EJ200 쌍발 엔진을 결합하여 애프터버너 없이 음속을 돌파하는 「슈퍼크루징」과 동급 최강의 상승률 및 초음속 선회력을 달성하였다.',
  '광각 스캔이 가능한 캡터-E(Captor-E) AESA 레이더와 PIRATE 적외선 추적 장비로 최대 4개 표적에 미티어(Meteor) 장거리 미사일을 동시 투사하며, 기체 후방으로 예인하는 아리엘(Ariel) 레이더 디코이와 IRIS-T 초고기동 단거리 미사일로 장·단거리 공중전을 모두 지배한다.',
  '정식 명칭이자 별칭은 「타이푼(태풍)」.',
];

AC_FLAVOR.b1b = [
  '적의 종심 방공망을 저고도 초음속으로 돌파하여 막대한 정밀 무장을 투사하기 위해 개발된 서방권 최대 규모의 가변익 전략 폭격기.',
  '비행 속도에 맞춰 후퇴각을 15도에서 67.5도까지 조절하는 가변익과 4발의 F101 대추력 터보팬 엔진, 그리고 레이더 반사 면적을 억제한 S자 흡기 덕트 설계를 결합하여 거대한 체구에도 마하 1.25의 저공 고속 침투 능력을 확보하였다.',
  '자체 공대공 무장과 기관포는 없으나, 회전식 내부 무장창에서 저피탐 장거리 순항미사일 AGM-158B JASSM-ER과 대함미사일 LRASM, 대형 JDAM을 압도적인 물량으로 쏟아부으며 AN/ALE-50 예인형 레이더 디코이 4기를 순차 전개해 적의 요격 미사일을 따돌린다.',
  '정식 명칭은 「랜서(창기병)」, 조종사들 사이에서는 B-One에서 유래한 「본(Bone)」이라는 별칭으로 불린다.',
];

AC_FLAVOR.j20 = [
  '광활한 공역에서 적의 공중급유기·조기경보기 및 5세대 전투기를 원거리에서 선제 요격하기 위해 개발된 5세대 장거리 스텔스 제공 전투기.',
  '길고 날씬한 저항력 동체와 대형 내부 연료탱크, 카나드-델타익 공력 설계를 채택하여 뛰어난 초음속 순항(슈퍼크루즈) 능력과 5세대기 중 최상위권의 항속거리를 확보하였다.',
  '정면 스텔스 형상과 광역 AESA 레이더, 360도 분산 개구 센서(EODAS)를 바탕으로 내부 무장창에서 초장거리 듀얼펄스 미사일 PL-15를 최대 4표적에 동시 투사하며, 측면 무장창의 PL-10으로 근접 위협에 대응한다. 단, 설계 사상상 내장 기관포는 탑재하지 않아 장거리 선제 격추가 운용의 핵심이다.',
  '정식 별칭은 「웨이룽(威龍, 마이티 드래곤)」, 나토 코드명은 「파가(Fagin)」.',
];

// 신규 무장 도감 (WPN_FLAVOR) + R-77M 슬롯 헬퍼
function resolveSlot2Key(ac, L) {
  if (!L) return null;
  if (L.aim120Type) {
    return (L.aim120Type === 'mica_em' && typeof micaEmNgUnlocked === 'function' && micaEmNgUnlocked()) ? 'mica_em_ng' : L.aim120Type;
  }
  if ((L.aim120 || 0) > 0) {
    if (ac && ac.ammoNames && ac.ammoNames.aim120 === 'R-77M') return 'r77m';
    if (typeof aim120dUnlocked === 'function' && aim120dUnlocked()) return 'aim120d';
  }
  return null;
}
WPN_FLAVOR.r77m = WPN_FLAVOR['R-77M'];

WPN_FLAVOR.r77_1 = {
  title: 'R-77-1 (RVV-SD)',
  sub: '격자핀 중거리 능동 레이더 유도 공대공 미사일 (ARH)',
  lines: [
    '기존 R-77의 추진부와 탐색기를 현대화한 러시아 항공우주군 중거리 능동 레이더 유도 공대공 미사일.',
    '꼬리 부분의 격자형 그리드 핀(Lattice Fin) 덕분에 중·근거리 급기동에서 44G(34°/s)의 예리한 선회 응답성과 낮은 초음속 항력을 발휘한다.',
    '단, 마하 0.9~1.3 천음속 영역에서 격자핀 특유의 강한 항력 벽이 발생하므로 초음속 고속 발사 시 강력하고 저속 장거리 사격 시 에너지가 빠르게 감속된다.',
    '나토 코드명은 「애더(살모사)」.',
  ],
};
WPN_FLAVOR['R-77-1'] = WPN_FLAVOR.r77_1;

WPN_FLAVOR.iris_t = {
  title: 'IRIS-T',
  sub: '단거리 초고기동 열영상 유도 공대공 미사일 (IIR · 연소 연동 TVC)',
  lines: [
    '독일·이탈리아·스페인·스웨덴 등 유럽 6개국이 공동 개발한 차세대 단거리 적외선 공대공 미사일.',
    '고해상도 열영상(IIR) 시커와 추력편향 노즐(TVC)을 결합해 모터 연소 중(6.4초) 헬멧 기준 ±90도 광각 오프보어 조준과 80G급 급선회를 수행하며, 연소 종료 후에는 순수 공력 한계(36G)로 추격한다.',
    '사전 락온 3.0초 만에 플레어 면역에 도달하며, 데이터링크 기반 발사 후 락온(LOAL)으로 측면과 후방 위협까지 집요하게 추격한다.',
    '정식 명칭은 적외선 영상 시스템-추력편향 제어의 약자인 「아이리스-T」.',
  ],
};
WPN_FLAVOR['IRIS-T'] = WPN_FLAVOR.iris_t;

WPN_FLAVOR.pl15 = {
  title: 'PL-15 (벽력-15)',
  sub: '초장거리 이중 펄스 능동 레이더 유도 공대공 미사일 (Dual-Pulse AESA ARH)',
  lines: [
    'J-20의 내부 주 무장창에 수납되도록 짧은 날개로 설계된 중국군 5세대기 주력 초장거리 공대공 미사일.',
    '이중 펄스 고체로켓(1차 5.5s 고고도 로프트 → 무동력 활공 → 마하 1.2 이하 감속 또는 표적 15km 종말 진입 시 2차 4.5s 자동 재점화)을 탑재해 초장거리에서도 압도적인 종말 에너지를 보존한다.',
    '소형 AESA 능동 레이더 시커와 양방향 데이터링크를 갖춰 채프 저항성이 높고 11km 거리에서 자체 능동 추적(PITBULL)에 진입한다.',
    '별칭은 천둥과 번개를 뜻하는 「벽력-15(Pili-15)」.',
  ],
};
WPN_FLAVOR['PL-15'] = WPN_FLAVOR.pl15;

WPN_FLAVOR.pl10 = {
  title: 'PL-10 (벽력-10)',
  sub: '단거리 초고기동 열영상 유도 공대공 미사일 (IIR · 연소 연동 TVC)',
  lines: [
    'J-20 측면 무장창에서 발사 레일이 전개되어 즉시 사격할 수 있도록 설계된 고기동 단거리 적외선 공대공 미사일.',
    '105kg급 대형 추진 모터(6.5초 연소)와 추력편향 제어, ±85도 광각 IIR 시커를 결합해 연소 중 78G의 극한 기동성(연소 종료 후 공력 34G)을 확보하였다.',
    '내장 기관포가 없는 J-20이 근접 도그파이트에 말려들었을 때 최후의 결정타를 날리는 핵심 방어·격추 수단이다.',
    '별칭은 「벽력-10(Pili-10)」.',
  ],
};
WPN_FLAVOR['PL-10'] = WPN_FLAVOR.pl10;

WPN_FLAVOR.umpk500 = {
  title: 'FAB-500 UMPK',
  sub: '500kg급 위성·관성 유도 스탠드오프 활공폭탄',
  lines: [
    '기존 무유도 500kg 고폭탄 FAB-500에 접이식 활공 날개와 GLONASS/관성 유도 모듈을 결합한 러시아제 스탠드오프 활공폭탄 키트.',
    '투하 직후 접혀 있던 주익이 펼쳐지며 양항비(L/D) 10.5로 활공해, 고고도 고속 투하 시 최대 45km 밖의 적 방공망 너머에서 정밀 타격을 가한다.',
    'SDB보다 활공비는 낮지만 500kg급 대형 고폭 탄두(반경 40m, 피해 900)로 밀집된 방공 진지와 기갑 부대를 한 번에 붕괴시킨다.',
    '분류명은 「통합 활공교정 모듈(UMPK)」.',
  ],
};
WPN_FLAVOR['FAB-500 UMPK'] = WPN_FLAVOR.umpk500;

WPN_FLAVOR.umpk1500 = {
  title: 'FAB-1500 UMPK',
  sub: '1,500kg급 초대형 스탠드오프 활공폭탄',
  lines: [
    '거대한 1.5톤급 고폭탄 FAB-1500에 대형 활공 날개와 정밀 유도 키트를 결합한 동구권 최강의 스탠드오프 광역 타격 무장.',
    '무거운 탄체 때문에 활공비(L/D 9.2)와 사거리(최대 40km)는 FAB-500 UMPK보다 다소 짧으나, 착탄 시 반경 58m를 초토화하는 압도적 파괴력(피해 1,200)을 발휘한다.',
    '강화 벙커와 방공 거점, 대형 보스 부위를 적 지대공 미사일 사거리 밖에서 일격에 분쇄하는 데 특화되어 있다.',
    '분류명은 「통합 활공교정 모듈 1500(UMPK-1500)」.',
  ],
};
WPN_FLAVOR['FAB-1500 UMPK'] = WPN_FLAVOR.umpk1500;

WPN_FLAVOR.ls6 = {
  title: 'LS-6/250 (뇌석-6)',
  sub: '250kg급 내부 무장창 스탠드오프 활공폭탄',
  lines: [
    'J-20의 내부 주 무장창에 4발 이상 수납할 수 있도록 개발된 중국제 다이아몬드형 전개식 활공폭탄.',
    '서방권의 GBU-39 SDB와 유사하게 접이식 고효율 날개(양항비 15.0)와 위성·관성 복합 유도를 결합해 최대 52km 밖에서 스텔스 정밀 타격을 수행한다.',
    '전술 지도(M키) 다중 좌표 지정 및 기수 전방 자동 스냅을 모두 지원한다.',
    '별칭은 「뇌석-6(Thunder Stone-6)」.',
  ],
};
WPN_FLAVOR['LS-6/250'] = WPN_FLAVOR.ls6;

WPN_FLAVOR.jassm = {
  title: 'AGM-158B JASSM-ER',
  sub: '장거리 저피탐 지형추적 공대지 순항미사일 (Stealth TERCOM)',
  lines: [
    '각진 스텔스 탄체와 전파 흡수 도료를 적용해 적 방공 레이더의 탐지 거리를 극단적으로 줄인 미군 주력 장거리 스탠드오프 공대지 순항미사일.',
    '발사 후 지형추적(TERCOM)으로 능선과 지면을 95m 고도로 스치듯 비행하며, 종말 구간에서 불규칙 회피 기동 후 450kg급 관통 탄두로 고가치 목표를 파괴한다.',
    '저피탐 형상 덕분에 적 함대 SM-2ER·ESSM·CIWS의 탐지 및 요격 확률을 기존 순항미사일의 40% 수준으로 억제한다.',
    '별칭은 「재즘(JASSM)」.',
  ],
};
WPN_FLAVOR['AGM-158B JASSM-ER'] = WPN_FLAVOR.jassm;

WPN_FLAVOR.lrasm = {
  title: 'AGM-158C LRASM',
  sub: '장거리 저피탐 자율 대함 순항미사일 (Stealth Sea-Skimming)',
  lines: [
    'JASSM-ER의 스텔스 동체에 패시브 전파 탐지기와 열영상(IIR) 자율 식별 탐색기를 결합한 차세대 장거리 대함 순항미사일.',
    '이지스 방공망을 뚫기 위해 해수면 위 단 18m 초저공 시스키밍으로 침투하며, 스텔스 형상과 종말 3차원 회피 기동으로 적 함대 SAM·CIWS 요격 확률을 35% 수준까지 억제한다.',
    '450kg급 대형 철갑 관통 탄두(피해 1,450)로 구축함과 순양함, 초대형 해상 보스의 장갑을 정밀 격파한다.',
    '별칭은 「엘라즘(LRASM)」.',
  ],
};
WPN_FLAVOR['AGM-158C LRASM'] = WPN_FLAVOR.lrasm;

WPN_FLAVOR.vikhr = {
  title: '9K121 Vikhr-1',
  sub: '초음속 레이저 빔라이딩 대전차·다목적 미사일 (SOLT-25 연동)',
  lines: [
    'Su-25SM3의 기수 하부 SOLT-25 광학 조준 장비가 투사하는 레이저 빔 중심축을 타고 비행하는 러시아제 초음속 경량 유도 미사일.',
    '마하 1.8(610m/s)의 빠른 탄속과 나선형 비행 궤적으로 최대 11km 거리의 기갑·방공 표적을 순식간에 직격하며, 근접신관을 갖춰 드론과 폭격기 등 저속 공중 표적(260m/s 이하)까지 타격할 수 있다.',
    '발사 후에도 SOLT-25 짐벌이 기수 ±45도 범위 안에서 표적을 자동 추적하므로 안정적인 선회 이탈과 다발 연속 살보가 가능하나, 45도 밖으로 1.2초 이상 이탈하면 빔 유도가 끊어진다.',
    '별칭은 러시아어로 「비흐르(회오리바람)」.',
  ],
};
WPN_FLAVOR['9K121 Vikhr-1'] = WPN_FLAVOR.vikhr;

WPN_FLAVOR.hydra70 = {
  title: 'Hydra-70 (LAU-131 로켓 포드)',
  sub: '70mm 고속 다연장 무유도 근접지원 로켓',
  lines: [
    '서방권 근접항공지원기와 공격 헬기의 표준으로 널리 쓰이는 70mm(2.75인치) 구경의 고속 무유도 공대지 로켓.',
    '초속 740m에 달하는 빠르고 평탄한 직선 탄도와 초당 9발의 연속 살보 화력으로 밀집한 야전 방공 진지와 경장갑 부대를 순식간에 제압한다.',
    '5번 슬롯 선택 시 HUD에 실시간 CCIP 탄착 예측점이 표시되며, 사격 버튼을 누르고 있으면 포드에서 연속으로 발사된다.',
    '별칭은 다두괴물에서 유래한 「하이드라-70」.',
  ],
};
WPN_FLAVOR['Hydra-70'] = WPN_FLAVOR.hydra70;

WPN_FLAVOR.s8kom = {
  title: 'S-8KOM (B-8M1 로켓 포드)',
  sub: '80mm 대전차·고폭 다연장 무유도 로켓',
  lines: [
    'Su-25SM3 주익 하부의 20연장 B-8M1 포드에서 연속 살보 발사되는 러시아제 80mm 대구경 다연장 무유도 로켓.',
    '서방권 70mm Hydra-70보다 구경이 크고 성형작약·고폭 파편 탄두를 채택하여 탄속은 다소 느리지만 발당 파괴력(280)과 폭발 반경(18m)이 더 뛰어나다.',
    'HUD의 실시간 CCIP 탄착 예측점에 맞춰 저공 고속으로 쏟아부으면 전차 소대와 방공 거점을 단숨에 무력화할 수 있다.',
    '명칭의 KOM은 성형작약 파편탄(Kumulyativno-Oskolochnaya)을 뜻한다.',
  ],
};
WPN_FLAVOR['S-8KOM'] = WPN_FLAVOR.s8kom;

WPN_FLAVOR['GSh-30-2'] = {
  title: 'GSh-30-2 30mm 쌍열 기관포',
  sub: '고화력 가스작동식 30mm 2연장 내장 기관포',
  lines: [
    'Su-25SM3 기수 하부에 고정 장착되는 30mm 대구경 쌍열 기관포.',
    '분당 3,000발(초당 50발)의 높은 순간 연사력으로 30mm 철갑탄과 고폭소이탄을 교대 투사하며, 탄수는 250발로 제한되지만 짧은 점사만으로도 경장갑 차량과 지상 방공 진지를 즉각 파괴한다.',
    '별칭은 설계자 그랴제프·시푸노프의 이니셜을 딴 「GSh-30-2」.',
  ],
};

WPN_FLAVOR['BK-27 27mm'] = {
  title: 'Mauser BK-27 27mm 리볼버 기관포',
  sub: '유럽 표준 27mm 고속 리볼버 내장 기관포',
  lines: [
    '유로파이터 타이푼의 우현 주익 뿌리에 내장되는 독일 마우저사 개발 27mm 대구경 리볼버 기관포.',
    '20mm M61보다 구경이 커 발당 파괴력(17)이 높으며, 리볼버 방식 특유의 즉각적인 초탄 반응성 덕분에 고속 스냅샷 공중전에서 뛰어난 명중 효율을 발휘한다.',
    '정식 명칭은 항공기용 기관포를 뜻하는 「보드카노네 27(BK-27)」.',
  ],
};

WPN_FLAVOR['UMPK-500'] = WPN_FLAVOR.umpk500;
WPN_FLAVOR['UMPK-1500'] = WPN_FLAVOR.umpk1500;

WPN_FLAVOR['Vitebsk-25'] = {
  title: 'L-370P2 Vitebsk-25 DIRCM',
  sub: '전방위 360° 지향성 적외선 레이저 방어 체계 (자동 요격)',
  lines: [
    'Su-25SM3의 주익과 동체 하부에 탑재되는 러시아제 최신 전방위 광전자 생존 장비.',
    '전방위 자외선 미사일 접근 경보(MAWS)와 연동해 사방에서 접근하는 적 열추적(IR/IIR) 미사일 시커에 고출력 변조 레이저를 자동 조사하여 1.2초 만에 유도를 무력화한다.',
    '저공 근접지원(CAS) 중 쏟아지는 적 단거리 대공 미사일로부터 기체를 지켜주는 핵심 방패이다.',
  ],
};

WPN_FLAVOR['AN/ALE-50'] = {
  title: 'AN/ALE-50 예인형 레이더 디코이',
  sub: '기체 후방 120m 예인 능동 RF 유인체 (J키 전개)',
  lines: [
    '기체 꼬리 뒤 120m 길이의 케이블 끝에 매달려 비행하며 본체보다 훨씬 강력한 가짜 레이더 반사파를 방사하는 미군 표준 능동 RF 유인체.',
    'J키를 짧게 눌러 전개하면 50초간 작동하며, 반경 2.5km 이내로 접근하는 적 능동/반능동 레이더 미사일과 지대공 미사일(SAM)을 자신에게 강제 유인해 대신 피격된다.',
    '적 미사일을 유인·자폭하면 케이블이 절단되며, 보유 수량만큼 재전개할 수 있다.',
  ],
};

WPN_FLAVOR['Ariel'] = {
  title: 'Leonardo Ariel (DASS 예인형 레이더 디코이)',
  sub: '유로파이터 타이푼 전용 광섬유 예인 RF 디코이 (J키 전개)',
  lines: [
    '유로파이터 타이푼의 우현 윙팁 DASS 프래토리안 포드에서 광섬유 케이블로 후방 120m에 전개되는 유럽제 최신 예인형 전자전 유인체.',
    '본체의 전자전 컴퓨터와 광섬유로 실시간 연동되어 적 레이더 미사일과 지대공 미사일의 시커를 기만하고 본체 대신 미사일을 유인해 자폭한다.',
    '고속 BVR 교전 중 J키로 적시에 전개하면 치명적인 장거리 레이더 미사일 공격을 회피할 수 있다.',
  ],
};

// ============================================================================
// [FINAL REALISTIC AIRCRAFT] KAI KF-21 보라매 (Block I / II / III) & 한국형 공대지 무장
// ============================================================================
// 1) 신규 한국형 정밀 공대지 무장 2종 (KGGB 활공폭탄, 천룡 ALCM 스텔스 순항미사일) — CBU-105 WCMD는 BOMB.cbu105 정의
// KGGB (한국형 GPS 유도폭탄): Mk-82(227kg) + CK-100K 전개식 고종횡비 활공날개/GPS 키트(89kg) = 총 316kg(697lb).
// 고고도 투하 시 최대 111km(인게임 캡 65km), L/D 17.5의 초장거리 활공 + 500lb급 탄두(반경 30m, 피해 860).
const KGGB = {
  name: 'KGGB', lb: 697, massKg: 316,
  deployT: 0.55, glideLD: 17.5, turn: 28, gmax: 4.5,
  minGlideSpd: 140, diveDist: 1750, terrainMargin: 80,
  hp: 75, hitRadius: 1.7, radius: 30, dmg: 860,
  samDetectMul: 0.72, ciwsInterceptMul: 0.78,
  minRange: 1100, maxCapRange: 65000, autoSnapConeDeg: 38, life: 280,
};

// 천룡 ALCM (KALCM 한국형 장거리 공대지 순항미사일): 중량 1,360kg(3,000lb), 한화 터보팬 천음속(350m/s, 마하 1.02+),
// 저피탐 스텔스 각형 동체(samDetectMul 0.42), TERCOM/DSMAC 초저공 지형추적(85m / 해면 20m), 2단 탠덤 벙커버스터 탄두(피해 1,400).
const CHEONRYONG = {
  name: '천룡 ALCM', lb: 3000, massKg: 1360, speed: 350, accel: 95, turn: 44,
  terrainMargin: 85, seaSkimAlt: 20, climbRate: 180, diveDist: 3600,
  hp: 145, hitRadius: 1.9, radius: 44, dmg: 1400, life: 440,
  weaveRange: 4400, weaveYawDeg: 28, weavePitchDeg: 20, jinkInterval: [0.19, 0.42],
  stealthCruise: true, samDetectMul: 0.42, ciwsInterceptMul: 0.48,
};

// TAURUS KEPD 350 (독일·스웨덴 합작 장거리 스텔스 벙커버스터 순항미사일 — F-15K / F-15K 성능개량 / EF2000 / GCAP 운용):
// SLAM-ER 대비 초장거리(life 520s) 스텔스 지형추적 비행, MEPHISTO 2단 탠덤 관통탄두(기본 피해 1,650)로
// 피해 반경(26m)은 좁고 경장갑(SOFT) 효율은 낮지만 벙커·사일로·함선·보스 구조물에 압도적 핀포인트 관통 화력을 발휘.
const TAURUS = {
  name: 'TAURUS KEPD 350', lb: 3086, massKg: 1400, speed: 335, accel: 88, turn: 42,
  terrainMargin: 80, seaSkimAlt: 18, climbRate: 175, diveDist: 3800,
  hp: 165, hitRadius: 1.9, radius: 26, dmg: 1650, life: 520,
  weaveRange: 4500, weaveYawDeg: 26, weavePitchDeg: 18, jinkInterval: [0.20, 0.44],
  stealthCruise: true, samDetectMul: 0.40, ciwsInterceptMul: 0.46,
};

if (typeof STORES !== 'undefined') {
  if (Array.isArray(STORES.internalAc) && !STORES.internalAc.includes('kf21_b3')) {
    STORES.internalAc.push('kf21_b3');
  }
  if (STORES.missileArm) {
    STORES.missileArm.kggb = [0.55, 0.55, 0.35, 0.35];
    STORES.missileArm.cheonryong = [0.35, 0.35, 0.55, 0.55];
    STORES.missileArm.taurus = [0.35, 0.35, 0.55, 0.55];
    STORES.missileArm.slamer = [0.55, 0.55, 0.35, 0.35];
  }
}

// 2) KAI KF-21 보라매 3단계 기체 정의 (Block I -> Block II 영구 승급 -> Block III U키 스텔스 토글)
// 실제 제원: 공허중량 11,800kg(26,015lb), 내부연료 약 6,000kg(13,230lb), 주익면적 46.5m²,
// 엔진: GE F414-GE-400K x2 (슈퍼 호넷 동일 추력: 애프터버너 44,000 lbf / 드라이 26,000 lbf),
// 레이더: 한화시스템 APY-016K AESA (~1,152 T/R 모듈, 탐지 150~200km급, 4기 동시 STT / 4발 TWS 살보), 기수 IRST, M61A2 20mm 480발.
const KF21_AA_LOADOUTS = [
  { aim120: 6, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  { aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 4, aim9Type: 'iris_t' },
];
const KF21_B2_STRIKE_LOADOUTS = [
  { kggb: 4, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  { cheonryong: 2, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  { cheonryong: 4, aim120: 2, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  { bomb: 'cbu105', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
];
const KF21_B2_NAVAL_LOADOUTS = [
  { cheonryong: 2, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  { kggb: 4, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  { bomb: 'cbu105', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
];
const KF21_B3_AA_LOADOUTS = [
  { aim120: 6, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
];
const KF21_B3_STRIKE_LOADOUTS = [
  { sdb: 8, aim120: 2, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  { aim120: 6, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t' },
  { cheonryong: 2, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t', externalStrike: true },
  { kggb: 4, aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t', externalStrike: true },
  { bomb: 'cbu105', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], aim120: 4, aim120Type: 'meteor', aim7: 0, aim9: 2, aim9Type: 'iris_t', externalStrike: true },
];

AIRCRAFT.kf21 = {
  key: 'kf21', name: 'KF-21 Block I', desc: '4.5세대 세미스텔스 제공기 / F414 쌍발·APY-016K AESA·Meteor 6',
  emptyLb: 26015, fuelLb: 13230,
  wetN: 44000 * LBF, dryN: 26000 * LBF,
  burnDry: (0.84 * 26000 / 3600) * 0.8, abMul: 3.0,
  S: 46.5, cd0: 0.0168, k: 0.104,
  clA: 0.084 * R2D, aStall: 24 * D2R, clMax: 1.68, maxAoA: 34 * D2R, fcsAoA: 30 * D2R,
  pr: 60 * D2R, rr: 162 * D2R, yr: 32 * D2R,
  fcsG: 9.0, structG: 12.5, hp: 150, gearH: 1.85,
  gun: 480, gunName: 'M61A2', rwrDeg: 1.1,
  stealthLock: 20000, hasIrst: true, maws: { range: 7500 },
  maxStt: 4, sttPeriphery: 3.0, twsPenalty: 0.34, twsSalvoMax: 4,
  ammoNames: { aim120: 'Meteor', aim7: 'Meteor', aim9: 'IRIS-T' },
  loadouts: KF21_AA_LOADOUTS,
  loadouts2: KF21_AA_LOADOUTS,
  loadouts3: KF21_AA_LOADOUTS,
  loadouts4: KF21_AA_LOADOUTS,
};

AIRCRAFT.kf21_b2 = Object.assign({}, AIRCRAFT.kf21, {
  key: 'kf21_b2', name: 'KF-21 Block II', desc: '다목적 개량형 / KGGB·천룡 ALCM·CBU-105 WCMD 공대지 통합',
  model: 'kf21',
  loadouts: KF21_AA_LOADOUTS,
  loadouts2: KF21_B2_STRIKE_LOADOUTS,
  loadouts3: KF21_B2_NAVAL_LOADOUTS,
  loadouts4: KF21_B2_STRIKE_LOADOUTS,
});

AIRCRAFT.kf21_b3 = Object.assign({}, AIRCRAFT.kf21_b2, {
  key: 'kf21_b3', name: 'KF-21 Block III', desc: '5세대 스텔스 개량형 / 내부무장창 Meteor 6·저피탐 RCS·비스트모드',
  emptyLb: 27400, fuelLb: 13500,
  cd0: 0.0138, k: 0.098,
  stealthLock: 6500, externalStealthPenalty: 11500,
  maws: { range: 8500 }, maxStt: 4, sttPeriphery: 2.5, twsPenalty: 0.26, twsSalvoMax: 4, rwrDeg: 1.0,
  model: 'kf21_b3',
  loadouts: KF21_B3_AA_LOADOUTS,
  loadouts2: KF21_B3_STRIKE_LOADOUTS,
  loadouts3: KF21_B3_STRIKE_LOADOUTS,
  loadouts4: KF21_B3_STRIKE_LOADOUTS,
});

if (typeof BFM_PROFILE !== 'undefined') {
  BFM_PROFILE.kf21    = { rateScore: 9.0, radiusScore: 8.9, energyScore: 9.1, cornerSpd: 215, style: 'TWO_CIRCLE' };
  BFM_PROFILE.kf21_b2 = { rateScore: 9.0, radiusScore: 8.9, energyScore: 9.1, cornerSpd: 215, style: 'TWO_CIRCLE' };
  BFM_PROFILE.kf21_b3 = { rateScore: 9.1, radiusScore: 8.8, energyScore: 9.4, cornerSpd: 220, style: 'VERTICAL' };
}
if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
  THROTTLE_AIRBRAKE_PROFILE.kf21    = { thrUp: 0.72, thrDn: 0.76, sbIn: 1.60, sbOut: 2.50, desc: 'F414-GE-400K 쌍발 디지털 FADEC(민첩한 추력 응답 및 상면 에어브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.kf21_b2 = THROTTLE_AIRBRAKE_PROFILE.kf21;
  THROTTLE_AIRBRAKE_PROFILE.kf21_b3 = { thrUp: 0.74, thrDn: 0.78, sbIn: 1.62, sbOut: 2.55, desc: 'F414 개량 쌍발 FADEC(내부무장창 저항력 기체 및 통합 조종면 브레이크)' };
}

// M3(강철의 폭풍) 및 M8(알리콘 대잠/부상) KF-21 전용 로드아웃 래핑
const _origLoadoutsOfKf21 = loadoutsOf;
loadoutsOf = function(ac, mission) {
  const k = ac && ac.key;
  if (mission === 3) {
    if (k === 'kf21') return KF21_AA_LOADOUTS;
    if (k === 'kf21_b2') {
      return [
        { aim9: 0, aim120: 0, aim7: 0, kggb: 4, cheonryong: 2 },
        { aim9: 0, aim120: 0, aim7: 0, bomb: 'cbu105', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], cheonryong: 2 },
        { aim9: 0, aim120: 0, aim7: 0, cheonryong: 4 },
      ];
    }
    if (k === 'kf21_b3') {
      return [
        { aim9: 0, aim120: 0, aim7: 0, sdb: 8 },
        { aim9: 0, aim120: 0, aim7: 0, kggb: 4, cheonryong: 2, externalStrike: true },
        { aim9: 0, aim120: 0, aim7: 0, bomb: 'cbu105', bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], cheonryong: 2, externalStrike: true },
      ];
    }
  }
  return _origLoadoutsOfKf21(ac, mission);
};

const _origGetMission7LoadoutsKf21 = getMission7Loadouts;
getMission7Loadouts = function(ac, isSurfacePhase) {
  const k = (ac && ac.key) || 'f18';
  if (k === 'kf21' || k === 'kf21_b2' || k === 'kf21_b3') {
    if (!isSurfacePhase) {
      return [{ aim9: 2, aim9Type: 'iris_t', aim120: 2, aim120Type: 'meteor', aim7: 0, torpedo: 6, asroc: 4 }];
    }
    if (k === 'kf21') return KF21_AA_LOADOUTS;
    if (k === 'kf21_b2') return KF21_B2_NAVAL_LOADOUTS;
    return KF21_B3_STRIKE_LOADOUTS;
  }
  return _origGetMission7LoadoutsKf21(ac, isSurfacePhase);
};

// 3) KF-21 계열 & 신규 무장 도감 (AC_FLAVOR / WPN_FLAVOR)
AC_FLAVOR.kf21 = [
  '대한민국 한국항공우주산업(KAI)이 F-4·F-5 노후 전력을 대체하고 한반도 영공의 핵심 제공권을 장악하기 위해 독자 개발한 4.5세대 세미스텔스 쌍발 전투기.',
  'F/A-18E 슈퍼 호넷과 동일한 GE F414-GE-400K 쌍발 엔진(총 44,000 lbf)을 탑재하면서도 공허중량을 11.8톤(26,015 lb)급으로 억제해 동급 최상위권의 추력 대 중량비와 9G 고기동성을 확보하였다.',
  '한화시스템이 독자 개발한 APY-016K AESA 레이더(약 1,152개 T/R 모듈)와 기수 적외선 탐색추적장비(IRST)를 결합해 4개 표적 동시 STT·TWS 살보를 지원하며, 동체 반매립(Semi-Conformal) 4발을 포함한 미티어(Meteor) 6발과 IRIS-T 2발, M61A2 20mm 기관포로 Block I 제공 임무를 완벽히 수행한다.',
  '정식 명칭은 「보라매(Boramae)」. 20킬 마스터리 달성 시 공대지 무장이 통합된 Block II로 영구 승급한다.',
];

AC_FLAVOR.kf21_b2 = [
  'KF-21 Block I의 뛰어난 제공 전투 능력에 한국형 정밀 공대지·대함 타격 체계를 전면 통합한 완전 다목적 전투기 개량형.',
  '동체 하부 4개의 반매립 BVR 스테이션에 미티어(Meteor) 장거리 공대공 미사일을 유지한 채로, 주익 4개 중무장 파일런에 KGGB 초장거리 활공폭탄, 천룡(ALCM) 스텔스 순항미사일, CBU-105 WCMD 지능형 확산탄을 자유롭게 조합해 운용할 수 있다.',
  '제공 전투에서 종심 방공망 제압(SEAD), 기갑 부대 섬멸, 초대형 전략 목표 타격까지 단독으로 완수하는 대한민국 공군 차세대 주력 다목적기이다.',
  'Block II로 25킬 마스터리를 달성하면 격납고 및 도감에서 U키를 눌러 5세대 스텔스 개량형인 KF-21 Block III와 자유롭게 전환할 수 있다.',
];

AC_FLAVOR.kf21_b3 = [
  '기존 동체 반매립 스테이션을 본격적인 내부 무장창(IWB)으로 개조하고 광대역 전파흡수 도료(RAM)와 최신 GaN AESA 레이더를 통합한 KF-21의 5세대 스텔스 발전형(KF-21EX 구상 기반).',
  '내부 무장창 운용 시 F-35보다 약간 큰 수준의 스텔스 레이더 반사 면적(피탐 거리 6.5km)과 극도로 낮은 클린 항력을 달성하며, F-22 랩터와 유사한 내부창 배치에 암람 대신 램제트 추진 미티어(Meteor) 6발과 IRIS-T 2발(또는 내부 GBU-39 SDB 8발)을 수납한다는 독보적 강점을 지닌다.',
  '공대지 임무에서는 스텔스를 극대화하는 내부창(SDB 8발) 구성과, 주익 파일런에 천룡 ALCM·KGGB·CBU-105를 추가 장착하는 비스트 모드(외장 시 피탐 거리 18km로 증가) 중 전술 상황에 맞춰 선택할 수 있다.',
  '정식 별칭은 「보라매 EX / Block III」.',
];

WPN_FLAVOR.kggb = {
  title: 'KGGB (한국형 GPS 유도폭탄)',
  sub: '500lb급 초장거리 전개식 활공 정밀유도폭탄 (ADD · LIG넥스원)',
  lines: [
    '국방과학연구소(ADD)와 LIG넥스원이 기존 500파운드 Mk-82 무유도 폭탄에 전개식 고종횡비 활공 날개와 항재밍 GPS/INS 유도 키트를 결합해 개발한 국산 중거리 정밀 활공폭탄.',
    '투하 직후 펼쳐지는 대형 활공 날개 덕분에 양항비(L/D) 17.5에 달하는 압도적인 활공 성능(최대 투하거리 65km)을 발휘해, 적 장거리 지대공 미사일 사거리 밖에서 안전하게 표적을 타격한다.',
    'GBU-39 SDB보다 기체 크기와 피탐률은 다소 크지만 2배 무거운 500lb Mk-82 탄두(폭발 반경 30m, 피해 860)를 탑재해 방공 포대와 군집 지상 표적을 훨씬 광범위하게 파괴한다.',
    '전술 지도(M키) 다중 좌표 지정(최대 4표적) 및 기수 전방 자동 스냅을 모두 지원한다.',
  ],
};
WPN_FLAVOR['KGGB'] = WPN_FLAVOR.kggb;

WPN_FLAVOR.cheonryong = {
  title: '천룡 ALCM (KALCM)',
  sub: '한국형 장거리 저피탐 지형추적 공대지 순항미사일 (ADD · LIG넥스원)',
  lines: [
    'KF-21의 주력 종심 타격 무장으로 개발된 한국형 장거리 공대지 순항미사일로, 별칭은 「한국형 타우러스」.',
    '한화에어로스페이스 터보팬 엔진으로 천음속(350m/s, 마하 1.02+) 고속 침투를 수행하며, 스텔스 각형 탄체(방공망 탐지율 42%)와 TERCOM·DSMAC 초저공 지형추적 비행(지면 85m / 해면 20m)으로 적 통합 방공망을 뚫고 들어간다.',
    '종말 구간에서는 3차원 불규칙 회피 기동 후 2단 탠덤 벙커버스터 관통 탄두(피해 1,400, 반경 44m)로 강화 콘크리트 지하 표적과 적 함정·초대형 보스의 중장갑을 단숨에 분쇄한다.',
    '전술 지도(M키) 좌표 지정은 물론, 미지정 시 전방 시야 내 최우선 표적 자동 포착 발사도 지원한다.',
  ],
};
WPN_FLAVOR['천룡 ALCM'] = WPN_FLAVOR.cheonryong;

WPN_FLAVOR.cbu105 = {
  title: 'CBU-105 WCMD (SFW)',
  sub: '풍향보정 센서 신관 대전차 지능형 확산탄 (Wind Corrected Munitions Dispenser)',
  lines: [
    '고고도 투하 시 바람에 의한 낙하 오차를 GPS/INS 관성 유도 꼬리날개(WCMD)로 자동 보정(최대 18km, 4.2G 유도)해 정밀 탄착시키는 한국 공군 실전 운용 유도 확산탄.',
    '단순 무유도 자탄을 뿌리는 CBU-87과 달리, 지면 상공 220m에서 디스펜서가 개방되면 BLU-108에서 분리된 지능형 스키트(Skeet) 자탄 20발이 적외선·레이저 센서로 반경 165m 안의 지상·방공·장갑·함정 표적을 스스로 탐지해 급강하 추적한다.',
    '각 스키트 자탄은 표적 상부 장갑을 직격하는 폭발성형관통자(EFP, 피해 360)를 발사해 넓게 산개한 기갑 소대와 SAM·대공포 진지를 단 한 번의 투하로 일소한다.',
    '전술 지도(M키) 좌표 지정, 전방 지상 표적 자동 포착, 또는 CCIP 조준 투하 모두 호환된다.',
  ],
};
WPN_FLAVOR['CBU-105 WCMD'] = WPN_FLAVOR.cbu105;

WPN_FLAVOR.rbk500 = {
  title: 'RBK-500',
  sub: '러시아 500kg급 광역 무유도 집속탄',
  lines: [
    'Tu-22M3 · Su-24M · Su-34 폭격기가 운용하는 러시아제 500kg급 무유도 집속 디스펜서.',
    '지면 상공 200m에서 공중 개방되어 PTAB-1M 대전차·파편 자탄 34발을 반경 125m 구역에 넓게 살포한다.',
    '전술지도 CCRP 자동 연발 투하와 조합하면 밀집한 적 SAM·대공포 진지와 차량 종대를 단 한 번의 수평 통과로 초토화할 수 있다.',
  ],
};
WPN_FLAVOR['RBK-500'] = WPN_FLAVOR.rbk500;

WPN_FLAVOR.pbk500u = {
  title: 'PBK-500U Drel',
  sub: '러시아 GLONASS 활강 유도 지능형 집속탄',
  lines: [
    '최대 24km 거리에서 관성·GLONASS 활강 유도로 목표 상공까지 접근하는 러시아 차세대 스탠드오프 집속탄.',
    '상공 240m에서 개방되면 SPBE-K 지능형 적외선·밀리미터파 대전차 자탄 15발이 반경 185m 내 장갑·방공 표적을 능동 추적해 상부 장갑을 관통한다.',
    '전술지도 CCRP 연발 투하 시 각 발에 목표 앞뒤 오프셋 좌표가 자동 배분되어 적 기갑 대열과 방공망 전체를 원거리에서 정밀 제압한다.',
  ],
};
WPN_FLAVOR['PBK-500U Drel'] = WPN_FLAVOR.pbk500u;

// ============================================================================
// [COMBAT DYNAMICS] 아날로그 RWR 지연 노칭 · 측후방 피해 전이 · RSS FCS 영구 실속 · 조기 사출 · 5방향 잔해/추락 충돌
// ============================================================================
if (typeof RSS_PROFILE !== 'undefined') {
  // 현대 FBW 정적 불안정(RSS) 전투기 보강 (Su-24/Su-25/F-15/MiG-31/MiG-29/A-10/B-1B/Tu-22는 정적 안정 기체로 제외 유지)
  if (!RSS_PROFILE.ef2000)  RSS_PROFILE.ef2000  = { div: 2.5, pitchBoost: 1.54, damp: 3.1 };
  if (!RSS_PROFILE.j20)     RSS_PROFILE.j20     = { div: 2.3, pitchBoost: 1.48, damp: 3.3 };
  if (!RSS_PROFILE.kf21)    RSS_PROFILE.kf21    = { div: 2.1, pitchBoost: 1.45, damp: 3.4 };
  if (!RSS_PROFILE.kf21_b2) RSS_PROFILE.kf21_b2 = { div: 2.1, pitchBoost: 1.45, damp: 3.4 };
  if (!RSS_PROFILE.kf21_b3) RSS_PROFILE.kf21_b3 = { div: 2.2, pitchBoost: 1.48, damp: 3.3 };
}

// 1) 구형 아날로그 RWR(SPO-15LM) 탑재 일반 적기 1.2km 지연 노칭 설정
const ANALOG_RWR_LATE_NOTCH = {
  dist: 1200,
  probByDiff: {
    easy: 0.85,
    normal: 0.80,
    hard: 0.75,
    ace: 0.70,
    apex: 0.65,
    omega: 0.65,
  },
};

// 2) 측·후방 피탄 시 인접 핵심 부위(FCS·콕핏·동체·엔진) 피해 전이 설정 (적기·아군 AI 전용, 저난이도일수록 전이율 높음)
const SUBSYS_PROPAGATION = {
  minAmt: 6,
  probByDiff: {
    easy: 0.42,
    normal: 0.32,
    hard: 0.22,
    ace: 0.14,
    apex: 0.10,
    omega: 0.08,
  },
  dmgFracMin: 0.45,
  dmgFracMax: 0.65,
  // 주 피탄 부위별 인접 전이 가중치 표
  weights: {
    wingL:    [['computer', 0.42], ['fuselage', 0.26], ['engL', 0.20], ['cockpit', 0.12]],
    wingR:    [['computer', 0.42], ['fuselage', 0.26], ['engR', 0.20], ['cockpit', 0.12]],
    engL:     [['computer', 0.38], ['fuselage', 0.32], ['engR', 0.20], ['cockpit', 0.10]],
    engR:     [['computer', 0.38], ['fuselage', 0.32], ['engL', 0.20], ['cockpit', 0.10]],
    fuselage: [['computer', 0.45], ['engL', 0.165], ['engR', 0.165], ['cockpit', 0.22]],
  },
};

// 3) 저피해 조기 사출(긴급 탈출) 설정 (일반 적기·아군 윙맨만 대상, 에이스·보스·무인기 제외)
const EARLY_EJECT_SPEC = {
  cooldown: 1.5,
  minAmt: 8,
  minHpFrac: 0.30,
  maxHpFrac: 0.96,
  enemyHeavyProb: 0.070,
  enemyLightProb: 0.035,
  wingHeavyProb: 0.065,
  wingLightProb: 0.045,
  subsysBreakBonus: 0.025,
};

// 4) 폭격기·대형 항공기 격추 시 피탄 입사 원뿔 배제 5방향 화염 잔해 설정
const DEBRIS_SPEC = {
  count: 5,
  excludeConeDeg: 55,
  speedMin: 95,
  speedMax: 175,
  radius: 7.5,
  life: 7.5,
  drag: 0.045,
  maxChainDepth: 3,
  maxActive: 60,
};

function isRssAc(acOrKey) {
  if (!acOrKey) return false;
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey.key || acOrKey.model || '');
  if (!k || k === 'su24') return false;
  if (k === 'f35') return true;
  return !!(typeof RSS_PROFILE !== 'undefined' && RSS_PROFILE[k]);
}

// 적기 AI RWR·세대별 4단계 미사일 회피 정확도·타이밍 보정 프로필
// 1단계: 3세대 구형 아날로그 (MiG-21·J-7E·F-4E·KF-5E·Mirage IIIE)
// 2단계: 4세대 동구권 아날로그 (SPO-15LM: Su-27·Su-33·MiG-29·Su-24·Tu-22)
// 3단계: 4세대 서방/초기 디지털 (F-16C·F-15·F/A-18E·Mirage 2000·KF-16U 등 — 디지털이어도 현실적 완만 보정)
// 4단계: 4.5~5세대 최신 통합 EW 및 모든 네임드 에이스·보스 (기준 1.0배 최고 정밀도)
const ENEMY_RWR_EVASION_TIERS = {
  1: { tier: 1, label: '3세대 구형 아날로그 RWR',  reactAddSec: 0.65, beamErrMul: 1.45, beamErrAddDeg: 6.0, wobMul: 1.35, cmErrMul: 1.40, detectDistMul: 0.58, lateNotch: true,  lateNotchDist: 1200, lateNotchProbMul: 1.08 },
  2: { tier: 2, label: '4세대 동구 아날로그(SPO-15)', reactAddSec: 0.35, beamErrMul: 1.28, beamErrAddDeg: 3.0, wobMul: 1.20, cmErrMul: 1.22, detectDistMul: 0.78, lateNotch: true,  lateNotchDist: 1200, lateNotchProbMul: 1.00 },
  3: { tier: 3, label: '4세대 서방/초기 디지털 RWR', reactAddSec: 0.18, beamErrMul: 1.15, beamErrAddDeg: 1.5, wobMul: 1.10, cmErrMul: 1.10, detectDistMul: 0.88, lateNotch: false, lateNotchDist: 0,    lateNotchProbMul: 0.00 },
  4: { tier: 4, label: '4.5~5세대 현대 통합 EW',     reactAddSec: 0.00, beamErrMul: 1.00, beamErrAddDeg: 0.0, wobMul: 1.00, cmErrMul: 1.00, detectDistMul: 1.00, lateNotch: false, lateNotchDist: 0,    lateNotchProbMul: 0.00 },
};

const ENEMY_CODE_TO_ACKEY = {
  f4: 'f4e', f5: 'kf5e', m3: 'mirage3', '21': 'mig21', j7: 'j7e',
  '16': 'f16', '15': 'f15', '18': 'f18', m2: 'm2000',
  '27': 'su27', '29': 'mig29smt', '33': 'su33', '34': 'su34', '31': 'mig31', j10: 'j10c',
  '16v': 'f16v', '15x': 'f15ex', ef: 'ef2000', rf: 'rafale', k21: 'kf21', j16: 'j16',
  '35': 'f35c', k21b3: 'kf21_b3', '75': 'su75', j20: 'j20', '22': 'f22', '57': 'su57',
};

function getEnemyRwrEvasionProfile(e) {
  if (!e || e.side !== 1) return ENEMY_RWR_EVASION_TIERS[4];
  // 네임드 에이스·보스·무인기는 최고 정밀도(4단계) 예외 유지
  if (e.ace || e.isX40 || e.isAdfx02 || e.isAquila || e.isKhan || e.isMolido || e.werewolfId) return ENEMY_RWR_EVASION_TIERS[4];
  if (e.isUav || e.isM6Uav || e.isSluav || e.isUav45 || e.isX40TlsUav || e.isAasPart || e.isSubPart) return ENEMY_RWR_EVASION_TIERS[4];

  let k = (e.ac && e.ac.key) || (e.code && ENEMY_CODE_TO_ACKEY[e.code]) || e.model || '';
  if (!k && e.code && typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[e.code]) {
    k = ENEMY_TYPES[e.code].model || '';
  }
  if (!k && e.kind === 'bomber') k = 'tu22';

  const rwr = (k && typeof AIRCRAFT_RWR !== 'undefined' && AIRCRAFT_RWR[k]) || null;
  if (rwr && rwr.evasionTier) {
    return ENEMY_RWR_EVASION_TIERS[rwr.evasionTier] || ENEMY_RWR_EVASION_TIERS[3];
  }
  // 폴백: ENEMY_TYPES 세대 정보 활용
  const et = (e.code && typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[e.code]) || null;
  if (et && typeof et.genIdx === 'number') {
    if (et.genIdx === 0) return ENEMY_RWR_EVASION_TIERS[1];
    if (et.genIdx === 1) return et.bloc === 'east' ? ENEMY_RWR_EVASION_TIERS[2] : ENEMY_RWR_EVASION_TIERS[3];
    return ENEMY_RWR_EVASION_TIERS[4];
  }
  return ENEMY_RWR_EVASION_TIERS[3];
}

function isAnalogRwrEnemy(e) {
  if (!e || e.side !== 1) return false;
  const prof = getEnemyRwrEvasionProfile(e);
  return !!(prof && prof.lateNotch);
}

function isLargeDebrisAircraft(a) {
  if (!a) return false;
  if (a.isAasPart || a.isSubPart || a.isXanxusPart || a.isChandelierPart || a.isStonehengePart || a.isBfmDrone) return false;
  if (a.kind === 'bomber' || a.isPatrol) return true;
  const k = (a.ac && a.ac.key) || a.model || (a.code && typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[a.code] && ENEMY_TYPES[a.code].model) || '';
  return k === 'tu22' || k === 'b1b' || k === 'ac130';
}

// ============================================================================
// [CUSTOM PYLONS] 전 기체(35종) 파일런별 자유 무장 배치 시스템 & 컴파일러
// ============================================================================
const CUSTOM_PYLONS_STORAGE_KEY = 'ua_custom_pylons_v1';
const PYLON_DROP_TANK_FUEL_LB = 2000; // 습식 파일런 보조연료탱크 1기당 내부 연료량 (2기 = 기존 4,000 lb와 동일)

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
  if (m === 2 || m === 9) return 'naval';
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

// 개별 파일런 옵션 메타데이터 동적 산출 (이름, 중량 lb, 항력면적 cdA, 스텔스 외부 RCS 패널티, 슬롯 번호)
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
  if (['aim9', 'aim9m', 'qaam', 'iris_t', 'r60m', 'r73', 'r74', 'mica_ir', 'mica_ir_ng', 'magic2', 'pl5e', 'pl10', 'aam3', 'aam5'].includes(optId)) {
    const k = _pylonResolveIrKey(ac, optId);
    const spec = (typeof WPN !== 'undefined' && WPN[k]) || (typeof WPN !== 'undefined' && WPN[optId]) || WPN.aim9;
    const nm = (ac && optId === 'aim9' && ac.ammoNames && ac.ammoNames.aim9) ? ac.ammoNames.aim9 : spec.name;
    const lb = spec.lb || 190;
    return { id: optId, resolvedKey: WPN[k] ? k : (WPN[optId] ? optId : 'aim9'), qty: q, name: `${nm} x${q}`, shortName: `${nm.split(' ')[0]} x${q}`, cat: 'ir', slot: '1', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 1800 * q };
  }
  // 공대공 ARH (Slot 2)
  if (['aim120', 'aim120d', 'aim260', 'aim54', 'r77', 'r77_1', 'r77m', 'r27et', 'meteor', 'mica_em', 'mica_em_ng', 'pl12', 'pl15', 'pl17', 'darkfire', 'aam4b'].includes(optId)) {
    const k = _pylonResolveArhKey(ac, optId);
    const spec = (typeof WPN !== 'undefined' && WPN[k]) || (typeof WPN !== 'undefined' && WPN[optId]) || WPN.aim120;
    const nm = (WPN[k] ? WPN[k].name : (typeof k === 'string' && k.includes('-') ? k : spec.name));
    const lb = spec.lb || 355;
    return { id: optId, resolvedKey: WPN[k] ? k : (WPN[optId] ? optId : 'aim120'), qty: q, name: `${nm} x${q}`, shortName: `${nm.split(' ')[0]} x${q}`, cat: 'arh', slot: '2', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 2400 * q };
  }
  // 공대공 BVR/SARH/초장거리 (Slot 3)
  if (['aim7', 'aim7p', 'r3r', 'r27er', 'r37', 'r530', 'super530d', 'meteor_s3'].includes(optId)) {
    const k = optId === 'meteor_s3' ? 'meteor' : _pylonResolveBvrKey(ac, optId);
    const spec = (typeof WPN !== 'undefined' && WPN[k]) || WPN.aim7;
    const lb = spec.lb || 510;
    return { id: optId, resolvedKey: k, qty: q, name: `${spec.name} x${q}`, shortName: `${spec.name.split(' ')[0]} x${q}`, cat: 'bvr', slot: '3', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 2800 * q };
  }
  // 활공·GPS 유도폭탄 (Slot 5 Glide) — BOMB 테이블의 레거시 gbu31/gbu32보다 우선 매칭!
  const glideMap = {
    sdb: typeof SDB !== 'undefined' ? SDB : { name: 'GBU-39 SDB', lb: 285 },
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
  };
  if (rocketMetaMap[optId]) {
    const R = rocketMetaMap[optId];
    const shortR = R.name.split(' ')[0];
    return { id: optId, qty: q, name: `${R.name} 로켓 · ${q}발`, shortName: `${shortR} x${q}`, cat: 'rocket', slot: '5', unitLb: R.lb, totalLb: R.lb * q, cdA: 0.015, rcsPen: 3200 };
  }
  // 공대지 전술 미사일 / 냉전기 TV·유선유도탄 (Slot 6)
  const agmVarMap = {
    walleye: { spec: typeof AGM_WALLEYE !== 'undefined' ? AGM_WALLEYE : { name: 'AGM-62 Walleye', lb: 1125 }, short: 'Walleye' },
    agm12: { spec: typeof AGM_BULLPUP !== 'undefined' ? AGM_BULLPUP : { name: 'AGM-12B Bullpup', lb: 571 }, short: 'Bullpup' },
    as30: { spec: typeof AGM_AS30 !== 'undefined' ? AGM_AS30 : { name: 'Nord AS-30', lb: 1146 }, short: 'AS-30' },
    kh23: { spec: typeof AGM_KH23 !== 'undefined' ? AGM_KH23 : { name: 'Kh-23M', lb: 632 }, short: 'Kh-23M' },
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
    agm45: { spec: typeof ARM_SHRIKE !== 'undefined' ? ARM_SHRIKE : { name: 'AGM-45 Shrike', lb: 390 }, short: 'Shrike' },
    martel: { spec: typeof ARM_MARTEL !== 'undefined' ? ARM_MARTEL : { name: 'AS-37 Martel', lb: 1170 }, short: 'Martel' },
    kh25mp: { spec: typeof ARM_KH25MP !== 'undefined' ? ARM_KH25MP : { name: 'Kh-25MP', lb: 705 }, short: 'Kh-25MP' },
  };
  if (armVarMap[optId]) {
    const v = armVarMap[optId];
    const lb = v.spec.lb || 650;
    return { id: optId, qty: q, name: `${v.spec.name} x${q}`, shortName: `${v.short} x${q}`, cat: 'arm_var', slot: '6', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 3000 * q };
  }
  if (optId === 'kh31p' || optId === 'aargm') {
    const sp = optId === 'aargm' ? (typeof AARGM !== 'undefined' ? AARGM : { name: 'AGM-88G AARGM-ER', lb: 1030 }) : (typeof KH31P !== 'undefined' ? KH31P : { name: 'Kh-31P', lb: 1320 });
    return { id: optId, qty: q, name: `${sp.name} x${q}`, shortName: `${optId === 'aargm' ? 'AARGM' : 'Kh-31P'} x${q}`, cat: 'arm', slot: '6', unitLb: sp.lb, totalLb: sp.lb * q, cdA: sp.lb * q * cdaK, rcsPen: 3400 * q };
  }
  // 장거리 순항미사일 (Slot 7)
  const cruiseMap = {
    kh59: typeof KH59 !== 'undefined' ? KH59 : { name: 'Kh-59MK2', lb: 2050 },
    kh69: typeof KH69 !== 'undefined' ? KH69 : { name: 'Kh-69', lb: 1700 },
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
  // 극초음속 (Slot 8)
  if (optId === 'kh47') {
    const lb = typeof KH47 !== 'undefined' ? KH47.lb : 9480;
    return { id: 'kh47', qty: q, name: `Kh-47M2 킨잘 x${q}`, shortName: `Kh-47 x${q}`, cat: 'kh47', slot: '8', unitLb: lb, totalLb: lb * q, cdA: lb * q * cdaK, rcsPen: 6000 * q };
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

// 파일런 선택값(옵션 key 문자열 또는 옵션 index 숫자 모두 호환) -> 유효 옵션 인덱스 반환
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

// 35종 전 기체 고증 파일런 / 내부무장창 / 특수무장창 스키마 반환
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
      // 실기 F-16C/V 9개 스테이션: F-16V Block 70은 외익 쌍열 어댑터 및 내익 다목적 무장 대응
      const isV = k === 'f16v';
      const tipOpts = [_mkOpt('aim9', 1), _mkOpt('aim120', 1)];
      const outOpts = isV
        ? [_mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('aim9', 2), _mkOpt('aim9', 1)]
        : [_mkOpt('aim120', 1), _mkOpt('aim9', 1)];
      const midOpts = isV
        ? [_mkOpt('aim9', 2), _mkOpt('aim9', 1), _mkOpt('mk83', 2), _mkOpt('sdb', 4), _mkOpt('agm', 2), _mkOpt('agm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)]
        : [_mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('mk83', 2), _mkOpt('agm', 2), _mkOpt('ashm', 1)];
      const inOpts = isV
        ? [_mkOpt('droptank', 1), _mkOpt('mk83', 2), _mkOpt('sdb', 4), _mkOpt('agm', 2), _mkOpt('agm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('mk83', 2), _mkOpt('ashm', 1)];
      const clOpts = isV ? [_mkOpt('droptank', 1), _mkOpt('mk83', 4), _mkOpt('mk83', 2), _mkOpt('agm', 2)] : [_mkOpt('droptank', 1)];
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
      // 실기 F-15C Eagle 고증: 외측·내측 공대공 레일 4 + 동체·주익 8발 AMRAAM/Sparrow 대응
      const railOpts = [_mkOpt('aim9', 1), _mkOpt('aim7', 1)];
      const wingWet = [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('aim7', 2), _mkOpt('mk84', 1), _mkOpt('agm', 2), _mkOpt('ashm', 2), _mkOpt('ashm', 1)];
      const cftOpts = [_mkOpt('aim120', 2), _mkOpt('aim7', 2), _mkOpt('mk84', 2), _mkOpt('agm', 1), _mkOpt('ashm', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('mk84', 1)];
      S.push(
        _mkStation('S2A', '좌 외측 레일', 'external', -0.76, -0.82, 0.06, railOpts),
        _mkStation('S2', '좌 주익 습식', 'external', -0.56, -0.58, 0.02, wingWet, { wet: true }),
        _mkStation('S2B', '좌 내측 레일', 'external', -0.44, -0.44, -0.10, railOpts),
        _mkStation('LCFT', '좌 CFT 랙', 'external', -0.22, -0.22, 0.02, cftOpts),
        _mkStation('CL', '동체 중앙 습식', 'external', 0.0, 0.0, 0.14, clOpts, { wet: true }),
        _mkStation('RCFT', '우 CFT 랙', 'external', 0.22, 0.22, 0.02, cftOpts),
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

    case 'f18':
    case 'ea18g': {
      // 실기 F/A-18E: 11스테이션, AIM-120 최대 12발, LRASM 4발 / EA-18G: 익단 AN/ALQ-218 고정으로 9무장 스테이션
      const isG = k === 'ea18g';
      const tipOpts = [_mkOpt('aim9', 1)];
      const outOpts = isG
        ? [_mkOpt('aim120', 2), _mkOpt('aim7', 1), _mkOpt('agm', 1), _mkOpt('mk84', 1)]
        : [_mkOpt('aim120', 2), _mkOpt('aim7', 1), _mkOpt('aim9', 1), _mkOpt('agm', 1), _mkOpt('mk84', 1)];
      const midWet = isG
        ? [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('aim7', 2), _mkOpt('agm', 1), _mkOpt('mk84', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('aim7', 2), _mkOpt('lrasm', 1), _mkOpt('ashm', 1), _mkOpt('mk84', 1), _mkOpt('agm', 1)];
      const inWet = isG
        ? [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('aim120', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('lrasm', 1), _mkOpt('ashm', 1), _mkOpt('aim120', 1)];
      const cheek = [_mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('mk84', 1)];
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
        : [_mkOpt('r73', 1), _mkOpt('kh31p', 1)];
      const midOpts = is35
        ? [_mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('ashm', 1)]
        : is33
          ? [_mkOpt('r73', 1), _mkOpt('r27et', 1), _mkOpt('r27er', 1), _mkOpt('kh31p', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1)]
          : [_mkOpt('r73', 1), _mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('kh31p', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('ashm', 1)];
      const inOpts = is35
        ? (su35R37
          ? [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('r37', 1), _mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('fab1500', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('ashm', 1)]
          : [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('fab1500', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('ashm', 1)])
        : is33
          ? [_mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('kh31p', 1), _mkOpt('fab1500', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1)]
          : [_mkOpt('r27er', 1), _mkOpt('r27et', 1), _mkOpt('kh31p', 1), _mkOpt('fab1500', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('ashm', 1)];
      const intakeOpts = is35
        ? (su35R37 ? [_mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('r37', 1), _mkOpt('r27er', 1), _mkOpt('fab1500', 1)] : [_mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('r27er', 1), _mkOpt('fab1500', 1)])
        : [_mkOpt('r27er', 2), _mkOpt('r27er', 1), _mkOpt('r27et', 1)];
      const clOpts = is35
        ? [_mkOpt('aim120', 2), _mkOpt('r27er', 2), _mkOpt('fab1500', 3), _mkOpt('fab1500', 1)]
        : [_mkOpt('r27er', 2), _mkOpt('fab1500', 2), _mkOpt('fab1500', 1)];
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
      const outOpts = [_mkOpt('r60m', 2), _mkOpt('r60m', 1), _mkOpt('umpk500', 1), _mkOpt('mk83', 1), _mkOpt('rbk500', 1)];
      const midWet = [_mkOpt('droptank', 1), _mkOpt('kh59', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('mk83', 2), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 1), _mkOpt('ashm', 1)];
      const inOpts = [_mkOpt('kh59', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('fab1500', 1), _mkOpt('mk83', 1), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 1), _mkOpt('ashm', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('fab1500', 2), _mkOpt('fab1500', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('mk83', 2), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 1)];
      const clDry = [_mkOpt('fab1500', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('mk83', 2), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 1)];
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
      // 실기 Su-34 고증: 익단 R-73, R-77-1 최대 8발, UMPK-1500/FAB-1500, Kh-29/59, RBK-500 / PBK-500U 드렐
      const tipOpts = [_mkOpt('r73', 2), _mkOpt('r73', 1)];
      const outOpts = [_mkOpt('r73', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('kh29', 1), _mkOpt('rbk500', 1)];
      const midWet = [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('kh59', 2), _mkOpt('kh59', 1), _mkOpt('kh29', 2), _mkOpt('kh29', 1), _mkOpt('kab500', 2), _mkOpt('umpk1500', 1), _mkOpt('fab1500', 1), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 2), _mkOpt('pbk500u', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1)];
      const inOpts = [_mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('kh59', 2), _mkOpt('kh59', 1), _mkOpt('kh29', 2), _mkOpt('kh29', 1), _mkOpt('kab500', 2), _mkOpt('fab1500', 1), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 2), _mkOpt('pbk500u', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1)];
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
      // 실기 Su-57 고증: 내부 측창 R-73 + 전·후방 주창 + 외부 Beast 스테이션
      const sideBay = [_mkOpt('r73', 2), _mkOpt('r73', 1)];
      const mainBay = [_mkOpt('aim120', 2), _mkOpt('r37', 2), _mkOpt('kh69', 2)];
      const extOut = [_mkOpt('r73', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1)];
      const extWet = [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('r37', 1), _mkOpt('kh69', 2), _mkOpt('kh69', 1), _mkOpt('ashm', 1)];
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
      // 실기 MiG-31BM 고증: 동체 반매립 4 + 내익 2 = R-37M 최대 8발 / Kh-31P 최대 6발, 외익 R-73 쌍열 4발
      const outOpts = [_mkOpt('r73', 2), _mkOpt('r73', 1), _mkOpt('aim120', 1), _mkOpt('kh31p', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('r37', 1), _mkOpt('kh31p', 1)];
      const bellyFwd = [_mkOpt('r37', 2), _mkOpt('r37', 1), _mkOpt('aim120', 1), _mkOpt('kh31p', 1)];
      const bellyAft = [_mkOpt('r37', 2), _mkOpt('r37', 1), _mkOpt('aim120', 1), _mkOpt('kh31p', 1)];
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
      // 실기 MiG-29SMT 고증: 7스테이션, R-73/R-77-1/R-27ER, UMPK-500, KAB-500, Kh-31P, Kh-35
      const outOpts = [_mkOpt('r73', 2), _mkOpt('r73', 1), _mkOpt('r77_1', 2), _mkOpt('r77_1', 1)];
      const midOpts = [_mkOpt('r77_1', 2), _mkOpt('r77_1', 1), _mkOpt('r73', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('mk83', 1), _mkOpt('kh31p', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('r77_1', 1), _mkOpt('r27er', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('kh31p', 1), _mkOpt('kab500', 2), _mkOpt('kab500', 1), _mkOpt('mk83', 2), _mkOpt('ashm', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('umpk500', 2), _mkOpt('mk83', 2)];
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
      // 실기 Su-25SM3 고증: 10스테이션, 외측 AAM 레일 S1/S10만 R-73 자위 2발, 9K121 비흐르 5~8연장 x2(S3/S8)
      const tipOpts = [_mkOpt('r73', 1)];
      const outOpts = [_mkOpt('s8kom', 20), _mkOpt('umpk500', 1), _mkOpt('fab1500', 1)];
      const vikhrOpts = [_mkOpt('vikhr', 8), _mkOpt('vikhr', 6), _mkOpt('vikhr', 5), _mkOpt('s8kom', 20), _mkOpt('umpk500', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('umpk500', 1), _mkOpt('s8kom', 20), _mkOpt('ashm', 1)];
      const innerOpts = [_mkOpt('umpk500', 1), _mkOpt('s8kom', 20)];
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
      const outOpts = [_mkOpt('hydra70', 19), _mkOpt('cbu87', 1)];
      const midOpts = [_mkOpt('agm', 3), _mkOpt('agm', 2), _mkOpt('agm', 1), _mkOpt('hydra70', 19), _mkOpt('cbu87', 1)];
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
        ? [_mkOpt('droptank', 1), _mkOpt('scalp', 2), _mkOpt('scalp', 1), _mkOpt('aasm', 3), _mkOpt('aasm', 2), _mkOpt('aasm', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1), _mkOpt('mica_em', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('ashm', 1), _mkOpt('mica_em', 1)];
      const inWet = isF5
        ? [_mkOpt('droptank', 1), _mkOpt('scalp', 2), _mkOpt('scalp', 1), _mkOpt('aasm', 3), _mkOpt('aasm', 2), _mkOpt('aasm', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1), _mkOpt('meteor_s3', 2), _mkOpt('meteor_s3', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('ashm', 1), _mkOpt('meteor_s3', 1)];
      const cheek = isF5
        ? [_mkOpt('meteor_s3', 2), _mkOpt('meteor_s3', 1), _mkOpt('mica_em', 1)]
        : [_mkOpt('meteor_s3', 1), _mkOpt('mica_em', 1)];
      const clOpts = isF5
        ? [_mkOpt('droptank', 1), _mkOpt('mica_em', 2), _mkOpt('aasm', 2), _mkOpt('scalp', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('mica_em', 2)];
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
      // 실기 유로파이터 타이푼 고증: 반매립 4발 + 중익 2발 = 미티어/AMRAAM 최대 6발, 외익 IRIS-T
      const outOpts = [_mkOpt('iris_t', 2), _mkOpt('iris_t', 1)];
      const midOpts = [_mkOpt('iris_t', 1), _mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('taurus', 1), _mkOpt('scalp', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('sdb', 4)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('scalp', 2), _mkOpt('scalp', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('mk84', 1), _mkOpt('sdb', 4), _mkOpt('ashm', 1)];
      const semi = [_mkOpt('meteor', 1), _mkOpt('aim120', 1)];
      const clOpts = [_mkOpt('droptank', 1), _mkOpt('gbu32', 4), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('mk84', 1)];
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
      const mainBay = [_mkOpt('pl15', 3), _mkOpt('pl15', 2), _mkOpt('pl12', 2), _mkOpt('ls6', 2), _mkOpt('mk84', 1)];
      const extWet = [_mkOpt('droptank', 1), _mkOpt('pl15', 2), _mkOpt('pl12', 2), _mkOpt('ls6', 2), _mkOpt('mk84', 1)];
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
      const wingHvy = [_mkOpt('kh47', 2), _mkOpt('kh47', 1), _mkOpt('ashm', 2), _mkOpt('fab1500', 2), _mkOpt('rbk500', 4), _mkOpt('rbk500', 2), _mkOpt('pbk500u', 2)];
      const bayOpts = [_mkOpt('fab1500', 4), _mkOpt('fab1500', 2), _mkOpt('rbk500', 12), _mkOpt('rbk500', 6), _mkOpt('pbk500u', 8), _mkOpt('pbk500u', 4), _mkOpt('ashm', 4), _mkOpt('ashm', 2)];
      S.push(
        _mkStation('W-L', '좌 글러브 중무장 파일런', 'external', -0.46, -0.48, 0.02, wingHvy),
        _mkStation('IB-FWD', '전부 내부 폭탄창 Rotary', 'internal', 0.0, -0.18, 0.46, bayOpts),
        _mkStation('IB-AFT', '후부 내부 폭탄창 Rotary', 'internal', 0.0,  0.18, 0.46, bayOpts),
        _mkStation('W-R', '우 글러브 중무장 파일런', 'external', 0.46, 0.48, 0.02, wingHvy),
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
      // 실기 F-4E Phantom II: 외익 습식 2 + 내익 주무장 2 + 내익 측면 LAU-7 사이드와인더 레일 2 + 동체 반매립 스패로우 4 + 중앙 습식 1
      const outWet = [_mkOpt('droptank', 1), _mkOpt('walleye', 1), _mkOpt('agm12', 2), _mkOpt('agm12', 1), _mkOpt('agm45', 1), _mkOpt('zuni', 8), _mkOpt('zuni', 4), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('cbu87', 1), _mkOpt('hydra70', 19), _mkOpt('agm', 1)];
      const inWing = [_mkOpt('walleye', 1), _mkOpt('agm12', 2), _mkOpt('agm12', 1), _mkOpt('agm45', 1), _mkOpt('zuni', 8), _mkOpt('zuni', 4), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('cbu87', 2), _mkOpt('agm', 2), _mkOpt('hydra70', 19)];
      const sideRail = [_mkOpt('aim9m', 2), _mkOpt('aim9m', 1)];
      const well = [_mkOpt('aim7', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('mk84', 2), _mkOpt('mk84', 1), _mkOpt('mk83', 4), _mkOpt('mk83', 2), _mkOpt('cbu87', 2)];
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
      // 실기 MiG-21bis 5스테이션: 외익 2 + 내익 2 + 중앙 습식 1 (R-60M/R-3R/Kh-23/S-24B/S-8/FAB-1500)
      const outOpts = [_mkOpt('r60m', 2), _mkOpt('r60m', 1), _mkOpt('s24b', 2), _mkOpt('s24b', 1), _mkOpt('s8kom', 20), _mkOpt('s8kom', 8), _mkOpt('kh23', 1), _mkOpt('mk83', 1)];
      const inOpts = [_mkOpt('r3r', 1), _mkOpt('r60m', 1), _mkOpt('kh23', 1), _mkOpt('s24b', 2), _mkOpt('s24b', 1), _mkOpt('s8kom', 20), _mkOpt('s8kom', 8), _mkOpt('fab1500', 1), _mkOpt('mk83', 1), _mkOpt('rbk500', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('fab1500', 2), _mkOpt('fab1500', 1), _mkOpt('kh23', 2), _mkOpt('s24b', 4), _mkOpt('mk83', 1)];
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
      // 실기 Su-75 Checkmate: 내부 측창 2(R-74/R-73) + 내부 주창 3(R-77M/Kh-69/Kh-31P/UMPK-500) + 외부 습식 2
      const sideBay = [_mkOpt('r74', 2), _mkOpt('r74', 1), _mkOpt('r73', 1)];
      const mainBay = [_mkOpt('r77m', 3), _mkOpt('r77m', 2), _mkOpt('r77m', 1), _mkOpt('aim120', 1), _mkOpt('kh69', 1), _mkOpt('kh31p', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1), _mkOpt('kab500', 1), _mkOpt('fab1500', 1)];
      const extWet = [_mkOpt('droptank', 1), _mkOpt('r77m', 1), _mkOpt('aim120', 1), _mkOpt('kh69', 1), _mkOpt('kh59', 1), _mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('umpk500', 2), _mkOpt('umpk500', 1)];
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
      // 실기 Mirage IIIE 5스테이션: Magic 2 / R.530 / AS-30 / AS-37 Martel / SNEB-68 / Mk.83/84
      const outOpts = [_mkOpt('magic2', 2), _mkOpt('magic2', 1), _mkOpt('sneb68', 18), _mkOpt('as30', 1), _mkOpt('martel', 1), _mkOpt('hydra70', 19)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('magic2', 1), _mkOpt('as30', 1), _mkOpt('martel', 1), _mkOpt('sneb68', 18), _mkOpt('mk83', 1), _mkOpt('mk84', 1), _mkOpt('hydra70', 19)];
      const clOpts = [_mkOpt('r530', 1), _mkOpt('as30', 2), _mkOpt('martel', 2), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('droptank', 1)];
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
      // 실기 J-7E 쌍델타 5스테이션: PL-5E II / 90mm 로켓포드 / Mk.83·84
      const outOpts = [_mkOpt('pl5e', 2), _mkOpt('pl5e', 1), _mkOpt('type90', 14), _mkOpt('s8kom', 20), _mkOpt('mk83', 2)];
      const inOpts = [_mkOpt('pl5e', 2), _mkOpt('pl5e', 1), _mkOpt('type90', 14), _mkOpt('mk83', 2), _mkOpt('mk83', 1), _mkOpt('mk84', 1), _mkOpt('s8kom', 20)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('mk83', 4), _mkOpt('mk83', 2), _mkOpt('mk83', 1), _mkOpt('mk84', 2)];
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
      const clWet = [_mkOpt('droptank', 1), _mkOpt('mk84', 2), _mkOpt('mk84', 1), _mkOpt('mk83', 4), _mkOpt('mk83', 2), _mkOpt('mk83', 1)];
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
      // 실기 FA-50 파이팅이글 7스테이션: 익단 AIM-9M + 외익 AIM-9M/AGM/KGGB/GBU-32 + 내익 습식 + 중앙 습식
      const tipOpts = [_mkOpt('aim9m', 2), _mkOpt('aim9m', 1)];
      const outOpts = [_mkOpt('aim9m', 1), _mkOpt('agm', 2), _mkOpt('agm', 1), _mkOpt('gbu32', 1), _mkOpt('kggb', 2), _mkOpt('kggb', 1), _mkOpt('mk83', 1), _mkOpt('cbu105', 1), _mkOpt('hydra70', 19)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('agm', 2), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('kggb', 2), _mkOpt('mk83', 2), _mkOpt('mk84', 1), _mkOpt('cbu105', 1), _mkOpt('ashm', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('mk83', 1), _mkOpt('gbu32', 2)];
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
      // 실기 KF-16U 9스테이션 (한국공군 개량): 외익 쌍열 어댑터 + KGGB/GBU-32/SDB/CBU-105/AARGM/AGM-65/하푼
      const tipOpts = [_mkOpt('aim9', 1), _mkOpt('aim120', 1)];
      const outOpts = [_mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('aim9', 2), _mkOpt('aim9', 1)];
      const midOpts = [_mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('kggb', 2), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('mk83', 2), _mkOpt('sdb', 4), _mkOpt('cbu105', 1), _mkOpt('agm', 2), _mkOpt('agm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('kggb', 2), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('mk83', 2), _mkOpt('sdb', 4), _mkOpt('cbu105', 1), _mkOpt('agm', 2), _mkOpt('agm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)];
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
      // 실기 F-15K / F-15K 성능개량형 11스테이션 (4 레일 + 2 주익 습식 + 4 CFT + 중앙 습식)
      const isUpg = k === 'f15k_upg';
      const railOpts = isUpg
        ? [_mkOpt('aim9', 1), _mkOpt('aim120d', 2), _mkOpt('aim120d', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1)]
        : [_mkOpt('aim9', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const wingWet = isUpg
        ? [_mkOpt('droptank', 1), _mkOpt('aim120d', 2), _mkOpt('aim120', 2), _mkOpt('taurus', 2), _mkOpt('taurus', 1), _mkOpt('slamer', 2), _mkOpt('slamer', 1), _mkOpt('gbu31', 1), _mkOpt('kggb', 2), _mkOpt('sdb', 4), _mkOpt('cbu105', 2), _mkOpt('aargm', 2), _mkOpt('aargm', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1)]
        : [_mkOpt('droptank', 1), _mkOpt('aim120', 2), _mkOpt('taurus', 1), _mkOpt('slamer', 2), _mkOpt('slamer', 1), _mkOpt('gbu31', 1), _mkOpt('mk84', 1), _mkOpt('kggb', 2), _mkOpt('sdb', 4), _mkOpt('cbu105', 2), _mkOpt('agm', 2), _mkOpt('aargm', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1)];
      const cftOpts = isUpg
        ? [_mkOpt('aim120d', 2), _mkOpt('aim120', 2), _mkOpt('taurus', 1), _mkOpt('slamer', 2), _mkOpt('slamer', 1), _mkOpt('sdb', 4), _mkOpt('gbu31', 2), _mkOpt('gbu32', 2), _mkOpt('kggb', 2), _mkOpt('mk84', 2), _mkOpt('cbu105', 2), _mkOpt('aargm', 1), _mkOpt('ashm', 1)]
        : [_mkOpt('aim120', 2), _mkOpt('aim7', 2), _mkOpt('taurus', 1), _mkOpt('slamer', 2), _mkOpt('slamer', 1), _mkOpt('sdb', 4), _mkOpt('gbu31', 2), _mkOpt('gbu32', 2), _mkOpt('kggb', 2), _mkOpt('mk84', 2), _mkOpt('cbu105', 2), _mkOpt('agm', 1), _mkOpt('aargm', 1), _mkOpt('ashm', 1)];
      const clWet = isUpg
        ? [_mkOpt('droptank', 1), _mkOpt('aim120d', 2), _mkOpt('aim120', 2), _mkOpt('taurus', 1), _mkOpt('gbu31', 1), _mkOpt('mk84', 1), _mkOpt('cbu105', 2), _mkOpt('sdb', 4)]
        : [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('gbu31', 2), _mkOpt('gbu31', 1), _mkOpt('mk84', 1), _mkOpt('cbu105', 2)];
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

    case 'j10c': {
      // 실기 J-10C 맹룡 9스테이션: 외익 2 + 중익 2 + 내익 습식 2 + 동체 좌우 2 + 중앙 습식 1
      const outOpts = [_mkOpt('pl10', 1), _mkOpt('pl5e', 1)];
      const midOpts = [_mkOpt('pl15', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('ls6', 2), _mkOpt('mk84', 1), _mkOpt('kh31p', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('ls6', 2), _mkOpt('mk84', 1), _mkOpt('kh31p', 1), _mkOpt('ashm', 1)];
      const belly = [_mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('mk83', 1)];
      const clWet = [_mkOpt('droptank', 1), _mkOpt('mk84', 1), _mkOpt('ls6', 1)];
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
      // 실기 J-16 잠룡 11스테이션 (복좌 플랭커): PL-10, PL-12, PL-15, LS-6, YJ-83K 대함, Kh-31P 대레이더, Mk 84
      const tipOpts = [_mkOpt('pl10', 1), _mkOpt('pl5e', 1)];
      const outOpts = [_mkOpt('pl10', 1), _mkOpt('pl15', 1), _mkOpt('pl12', 1)];
      const midOpts = [_mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('ls6', 2), _mkOpt('kh31p', 1), _mkOpt('mk84', 2), _mkOpt('mk84', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1)];
      const inWet = [_mkOpt('droptank', 1), _mkOpt('pl15', 2), _mkOpt('pl12', 2), _mkOpt('ls6', 2), _mkOpt('kh31p', 1), _mkOpt('mk84', 2), _mkOpt('mk84', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1)];
      const intakeOpts = [_mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('ls6', 2)];
      const clOpts = [_mkOpt('pl15', 2), _mkOpt('pl12', 2), _mkOpt('mk84', 2), _mkOpt('mk84', 1), _mkOpt('ls6', 2)];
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
      // 러시아 4.5세대 전진익 제공기 Su-47 베르쿠트 9스테이션: 내부 무장창 4 + 전진주익/중앙 외부 5
      const bayIr = [_mkOpt('r74', 2), _mkOpt('r73', 2), _mkOpt('r77m', 1), _mkOpt('r77', 1)];
      const bayMain = [_mkOpt('r77m', 2), _mkOpt('r77', 2), _mkOpt('r27er', 1), _mkOpt('kh31p', 1), _mkOpt('kab500', 2)];
      const wingOut = [_mkOpt('r74', 1), _mkOpt('r73', 1), _mkOpt('r77m', 1), _mkOpt('r77', 1), _mkOpt('kh31p', 1)];
      const wingIn = [_mkOpt('r77m', 1), _mkOpt('r77', 1), _mkOpt('r27er', 1), _mkOpt('kh31p', 2), _mkOpt('kh31p', 1), _mkOpt('kh59', 1), _mkOpt('kh29', 1), _mkOpt('kab500', 2), _mkOpt('ashm', 1)];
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
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 2), _mkOpt('mk83', 2), _mkOpt('ashm', 2)];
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
      const inW  = [_mkOpt('gbu32', 2), _mkOpt('mk84', 2), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 2), _mkOpt('gbu32', 2)];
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
      const w2   = [_mkOpt('ashm', 1), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('mk84', 1), _mkOpt('droptank', 1)];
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
      const cl   = [_mkOpt('droptank', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('gbu32', 2)];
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
      const ibDoor = [_mkOpt('aim120', 1), _mkOpt('aam4b', 1), _mkOpt('aim7', 1)];
      const ibMain = [_mkOpt('aim120', 1), _mkOpt('aam4b', 1), _mkOpt('aim7', 1), _mkOpt('gbu31', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('ashm', 1), _mkOpt('jassm', 1)];
      const exOut  = [_mkOpt('aim9', 1), _mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1)];
      const exIn   = [_mkOpt('jassm', 1), _mkOpt('ashm', 1), _mkOpt('gbu31', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('aim120', 1), _mkOpt('droptank', 1)];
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
      const ibDoor = [_mkOpt('aim120', 1), _mkOpt('aam4b', 1), _mkOpt('aim7', 1)];
      const ibMain = [_mkOpt('aim120', 1), _mkOpt('aam4b', 1), _mkOpt('aim7', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('ashm', 1), _mkOpt('jassm', 1)];
      const exOut  = [_mkOpt('aim9', 1), _mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1)];
      const exIn   = [_mkOpt('jassm', 1), _mkOpt('ashm', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('aim120', 1), _mkOpt('droptank', 1)];
      const podOpt = [_mkOpt('gunpod', 1), _mkOpt('droptank', 1)];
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
      const midW = [_mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 1)];
      const inW  = [_mkOpt('kh31p', 2), _mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('pl15', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 2), _mkOpt('pl12', 1), _mkOpt('droptank', 1)];
      const tun  = [_mkOpt('pl15', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 2), _mkOpt('pl12', 1), _mkOpt('kh31p', 2), _mkOpt('kh31p', 1), _mkOpt('ls6', 2), _mkOpt('ashm', 1)];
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
      const wingMsl = [_mkOpt('ashm', 1), _mkOpt('kh59', 1), _mkOpt('kh31p', 1), _mkOpt('ls6', 2), _mkOpt('mk84', 2)];
      const bayOpt  = [_mkOpt('ls6', 4), _mkOpt('ls6', 2), _mkOpt('kh59', 2), _mkOpt('kh59', 1), _mkOpt('ashm', 1), _mkOpt('mk84', 2), _mkOpt('mk83', 4)];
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
      const rotBay = [_mkOpt('kh69', 2), _mkOpt('kh59', 2), _mkOpt('ashm', 2), _mkOpt('ls6', 4), _mkOpt('ls6', 2), _mkOpt('kh31p', 2), _mkOpt('mk84', 4)];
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
      const outW = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('aargm', 1)];
      const inW  = [_mkOpt('aargm', 2), _mkOpt('aargm', 1), _mkOpt('ashm', 1), _mkOpt('taurus', 1), _mkOpt('spear3', 4), _mkOpt('gbu32', 2), _mkOpt('droptank', 1)];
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
      const outW = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('sneb68', 18), _mkOpt('mk83', 1)];
      const inW  = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('sneb68', 18), _mkOpt('mk84', 1), _mkOpt('mk83', 1), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('droptank', 1), _mkOpt('mk83', 1)];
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
      const tip  = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1)];
      const outW = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('sneb68', 18)];
      const inW  = [_mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('ashm', 1), _mkOpt('mk84', 2), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('sneb68', 18)];
      const fus  = [_mkOpt('aim9m', 1), _mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('mk84', 1), _mkOpt('ashm', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 2), _mkOpt('mk84', 1)];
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
      const tip  = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1), _mkOpt('magic2', 1)];
      const outW = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1)];
      const inW  = [_mkOpt('meteor', 2), _mkOpt('meteor', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1), _mkOpt('taurus', 1), _mkOpt('droptank', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('ashm', 1), _mkOpt('meteor', 1)];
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
      const tip  = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1), _mkOpt('magic2', 1)];
      const outW = [_mkOpt('meteor', 2), _mkOpt('meteor', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('ashm', 1), _mkOpt('spear3', 4), _mkOpt('sdb', 4), _mkOpt('gbu32', 1)];
      const inW  = [_mkOpt('meteor', 2), _mkOpt('meteor', 1), _mkOpt('aim120', 2), _mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('taurus', 1), _mkOpt('ashm', 2), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('spear3', 4), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('gbu32', 1), _mkOpt('ashm', 1), _mkOpt('taurus', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('taurus', 1), _mkOpt('gbu32', 2), _mkOpt('gbu32', 1)];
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
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 2), _mkOpt('mk83', 2), _mkOpt('ashm', 2)];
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
      const inW  = [_mkOpt('gbu32', 2), _mkOpt('mk84', 2), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('aam4b', 1), _mkOpt('aim120', 1), _mkOpt('aim7', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('mk84', 2), _mkOpt('gbu32', 2)];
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
      const cl   = [_mkOpt('droptank', 1), _mkOpt('jassm', 1), _mkOpt('lrasm', 1), _mkOpt('gbu32', 2)];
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
      const ibDoor = [_mkOpt('aim120', 1), _mkOpt('aam4b', 1), _mkOpt('aim7', 1)];
      const ibMain = [_mkOpt('aim120', 1), _mkOpt('aam4b', 1), _mkOpt('aim7', 1), _mkOpt('gbu31', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('ashm', 1), _mkOpt('jassm', 1)];
      const exOut  = [_mkOpt('aim9', 1), _mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1)];
      const exIn   = [_mkOpt('jassm', 1), _mkOpt('ashm', 1), _mkOpt('gbu31', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('aim120', 1), _mkOpt('droptank', 1)];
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
      const ibDoor = [_mkOpt('aim120', 1), _mkOpt('aam4b', 1), _mkOpt('aim7', 1)];
      const ibMain = [_mkOpt('aim120', 1), _mkOpt('aam4b', 1), _mkOpt('aim7', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('ashm', 1), _mkOpt('jassm', 1)];
      const exOut  = [_mkOpt('aim9', 1), _mkOpt('aam5', 1), _mkOpt('aam3', 1), _mkOpt('aim9m', 1)];
      const exIn   = [_mkOpt('jassm', 1), _mkOpt('ashm', 1), _mkOpt('gbu32', 1), _mkOpt('sdb', 4), _mkOpt('aim120', 1), _mkOpt('droptank', 1)];
      const podOpt = [_mkOpt('gunpod', 1), _mkOpt('droptank', 1)];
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
      const midW = [_mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 1)];
      const inW  = [_mkOpt('kh31p', 1), _mkOpt('ashm', 1), _mkOpt('ls6', 2), _mkOpt('pl15', 1), _mkOpt('pl12', 1), _mkOpt('droptank', 1)];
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
      const wingMsl = [_mkOpt('ashm', 1), _mkOpt('kh59', 1), _mkOpt('kh31p', 1), _mkOpt('ls6', 2), _mkOpt('mk84', 2)];
      const bayOpt  = [_mkOpt('ls6', 4), _mkOpt('ls6', 2), _mkOpt('kh59', 1), _mkOpt('ashm', 1), _mkOpt('mk84', 2), _mkOpt('mk83', 4)];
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
      const rotBay = [_mkOpt('kh69', 2), _mkOpt('kh59', 2), _mkOpt('ashm', 2), _mkOpt('ls6', 4), _mkOpt('ls6', 2), _mkOpt('kh31p', 2), _mkOpt('mk84', 4)];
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
      const outW = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('aargm', 1)];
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
      const outW = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('sneb68', 18), _mkOpt('mk83', 1)];
      const inW  = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('sneb68', 18), _mkOpt('mk84', 1), _mkOpt('mk83', 1), _mkOpt('droptank', 1)];
      const fus  = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('droptank', 1), _mkOpt('mk83', 1)];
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
      const outW = [_mkOpt('aim9m', 1), _mkOpt('magic2', 1), _mkOpt('sneb68', 18)];
      const inW  = [_mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('ashm', 1), _mkOpt('mk84', 1), _mkOpt('mk83', 2), _mkOpt('sneb68', 18)];
      const fus  = [_mkOpt('aim9m', 1), _mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('mk84', 1), _mkOpt('ashm', 1)];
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
      const tip  = [_mkOpt('iris_t', 1), _mkOpt('aim9m', 1), _mkOpt('magic2', 1)];
      const outW = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1)];
      const inW  = [_mkOpt('meteor', 1), _mkOpt('aim120', 1), _mkOpt('super530d', 1), _mkOpt('ashm', 1), _mkOpt('sdb', 4), _mkOpt('gbu32', 1), _mkOpt('taurus', 1), _mkOpt('droptank', 1)];
      const cl   = [_mkOpt('droptank', 1), _mkOpt('gbu32', 1), _mkOpt('meteor', 1)];
      S.push(
        _mkStation('WT