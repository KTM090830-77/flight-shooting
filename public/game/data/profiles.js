// [data/profiles.js] 기체 물리·기총·장착좌표·화재·손상·착함 · SP 시나리오 · 현실/KF-21 확장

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
  f18c:     { thrUp: 0.65, thrDn: 0.70, sbIn: 1.55, sbOut: 2.45, desc: '경량 레거시 호넷 F404 빠른 스풀업 및 등면 에어브레이크' },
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
  // 공격·수송 헬리콥터 (콜렉티브 집단 피치 즉각 응답)
  ah64e:    { thrUp: 0.72, thrDn: 0.78, sbIn: 1.20, sbOut: 1.80, desc: '공격헬기 T700 쌍발 터보샤프트 콜렉티브 제어' },
  uh60m:    { thrUp: 0.64, thrDn: 0.70, sbIn: 1.00, sbOut: 1.60, desc: '수송헬기 T700 쌍발 터보샤프트 콜렉티브 제어' },
  ch53k:    { thrUp: 0.46, thrDn: 0.52, sbIn: 0.80, sbOut: 1.30, desc: '대형 수송헬기 T408 3발 터보샤프트 콜렉티브 제어' },
  ka52:     { thrUp: 0.76, thrDn: 0.80, sbIn: 1.30, sbOut: 1.90, desc: '동축반전 VK-2500 쌍발 터보샤프트 콜렉티브 제어' },
  mi8amtsh: { thrUp: 0.56, thrDn: 0.62, sbIn: 0.90, sbOut: 1.40, desc: '중형 수송헬기 VK-2500 콜렉티브 제어' },
  z10me:    { thrUp: 0.74, thrDn: 0.78, sbIn: 1.25, sbOut: 1.85, desc: '공격헬기 WZ-9G 쌍발 터보샤프트 콜렉티브 제어' },
  z20:      { thrUp: 0.66, thrDn: 0.72, sbIn: 1.05, sbOut: 1.65, desc: '수송헬기 WZ-10 5엽 로터 콜렉티브 제어' },
};

function getThrottleAirbrakeSpec(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return (k && THROTTLE_AIRBRAKE_PROFILE[k]) || { thrUp: 0.50, thrDn: 0.50, sbIn: 1.00, sbOut: 2.00, desc: '표준 추력 및 에어브레이크' };
}

const AIRCRAFT_ROLE_CLASSES = {
  FIGHTER:     { id: 'FIGHTER',     label: '제공전투기',   short: '제공',   col: '#55d8ff', desc: '공중 우세·근접전·고고도 에너지전 특화 (공중 120% / 지상 80%)' },
  INTERCEPTOR: { id: 'INTERCEPTOR', label: '초고속 요격기', short: '요격',   col: '#38bdf8', desc: '고속 BVR 요격·특수기(+25%) 사냥·락온 거리 +20% (공중 115% / 지상 70%)' },
  SEAD_EW:     { id: 'SEAD_EW',     label: '전자전·SEAD',  short: '전자전', col: '#a78bfa', desc: '대레이더·방공망 제압(160%)·ECM 펄스 카운터·ARM 마비 연장 (+50%)' },
  PENETRATOR:  { id: 'PENETRATOR',  label: '침투 타격기',   short: '침투',   col: '#34d399', desc: '레이더 미점령 시에도 8km 이내 본진 직접 타격·사전 ASM 침투 (지상 130%)' },
  STRIKE:      { id: 'STRIKE',      label: '전폭기',       short: '전폭',   col: '#ffd24a', desc: '장거리 고하중 정밀타격·고속 ASM 돌파 (공중 95% / 지상 135%)' },
  MULTIROLE:   { id: 'MULTIROLE',   label: '다목적기',     short: '다목적', col: '#7dff8a', desc: '제공·정밀타격 스윙롤 운용 · 스텔스 다목적기 Silent ASM (100%/100%)' },
  ATTACK:      { id: 'ATTACK',      label: '공격기',       short: '공격',   col: '#ff9a3c', desc: '근접항공지원(CAS)·장갑 방호·30초 DFM 면역 카운터 (공중 80% / 지상 125%)' },
  BOMBER:      { id: 'BOMBER',      label: '폭격기',       short: '폭격',   col: '#ff6a6a', desc: '전략 대량 폭장·CCRP 자동 투하·6초 비상 가속 카운터 (공중 50% / 지상 180%)' },
  RECON:          { id: 'RECON',          label: '정찰기',         short: '정찰',   col: '#22d3ee', desc: '고고도·저공 정찰 포드 스캔(피해 ×2.0 / 본진 ×1.5) · 데이터링크 중계' },
  ATTACK_HELI:    { id: 'ATTACK_HELI',    label: '공격헬기',       short: '공격헬기', col: '#4ade80', desc: '전용 로터 물리·저속 클러터 은폐(-55%)·방공망 제압(145%)·버디 레이징([X])' },
  TRANSPORT_HELI: { id: 'TRANSPORT_HELI', label: '수송헬기',       short: '수송헬기', col: '#2dd4bf', desc: '활주로 공병 복구(×2.5)·FARP 야전 보급(+80% 점령)·이동식 EW 비콘([X])' },
  SPECIAL:        { id: 'SPECIAL',        label: '가상 슈퍼플레인', short: '특수',   col: '#f472b6', desc: '6·7세대 오리지널 실험기 특수 플랫폼 (공중 110% / 지상 110%)' },
};

// 공개 최고 마하수(고고도 최대속도). thrustAt이 이 값 근처에서 추력을 서서히 줄여 실기보다 빠른 과속을 막는다 (sim/core.js topMachGovernor).
//  - 엔진 추력·항력 자체는 고증값 그대로 두고, 고정 흡입구 압력 회복 손실·구조/열 한계·FCS 속도 제한을 한 값으로 대신한다.
//  - 출처 성격: [공개] 제조사·공군 공개 제원, [추정] 2차 자료/주장치, [설정] 공개 수치 없음(가상기·미공개 계획기).
//  - 아음속 공격기·수송기·VTOL(noAb)은 qMax 한계가 따로 있어 표에 넣지 않는다. 표에 없는 기체는 거버너가 없다(audit 부채 목록).
const AIRCRAFT_TOP_MACH = {
  // 3세대 이전
  mig19s: 1.35, j6: 1.35, f4e: 2.23, f4ej_kai: 2.23, mig21: 2.05, j7e: 2.0, f1_jp: 1.6, f8e: 1.7, jaguar: 1.6, q5e: 1.12,
  mirage3: 2.2, j35j: 2.0, su17m4: 2.05, kf5e: 1.63,
  // 4세대
  f16: 2.05, f16v: 2.05, kf16u: 2.05, f16xl: 2.05,
  f15: 2.5, f15ex: 2.5, f15k: 2.5, f15k_upg: 2.5, f15j: 2.5, f15jsi: 2.5, f15e: 2.5, f15smtd: 2.5,
  f18: 1.8, f18c: 1.8, ea18g: 1.8, f14d: 2.34,
  su27: 2.35, su33: 2.17, su35: 2.25, su30sm2: 2.0, su34: 1.8, su24: 1.35, su24mp: 1.35, su47: 2.0,
  mig29smt: 2.25, mig29kr: 2.25, mig31: 2.83, mig31k: 2.83,
  j8fr: 2.2, j10a: 2.2, j10c: 2.2, j16: 2.0, j16d: 2.0, j15: 2.17, j15t: 2.17, j15dt: 2.17, jh7a: 1.75, jh7a2: 1.75,
  rafale: 1.8, rafale_f5: 1.8, rafale_m: 1.8, ef2000: 2.0, gripen_c: 2.0, gripen_e: 2.0, m2000: 2.2, ja37: 2.0,
  kf21: 1.81, kf21_b2: 1.81, kf21_b3: 1.81, fa50: 1.5, f2a: 2.0, x2_jp: 2.0, yak141: 1.7,
  tornado_ids: 2.2, tornado_ecr: 2.2, tornado_gr4: 2.2, tornado_gr4a: 2.2,
  // 폭격·정찰
  b1b: 1.25, tu160m2: 2.05, tu22: 1.88, sr71a: 3.3,
  // 5세대
  f22: 2.25, su57: 2.0, yf23a: 2.2, su75: 1.8, j20: 2.0, j35: 1.8,
  f35a: 1.6, f35a_eur: 1.6, f35a_jp: 1.6, f35a_rok: 1.6, f35b: 1.6, f35b_eur: 1.6, f35b_jp: 1.6, f35c: 1.6, f35c_nuke: 1.6,
  // 6세대 실존 계획기(공개 속도 없음: 마하 2급 설정) / 가상기(설정)
  f47: 2.5, j36: 2.5, j50: 2.5, faxx: 2.5, f3_jp: 2.5, gcap: 2.5, fcas: 2.5, kfxx: 2.5, pakda: 0.92,
  pakdp: 4.0, x40: 3.0, cfa44: 3.0, pwmk1: 3.0, adfx02: 3.0, x02s: 3.0, adf01: 3.0, adf01helios: 3.0, xfa27: 3.0, xfa27rail: 3.0, adf11f: 3.5,
};
const AIRCRAFT_CLASS = {
  // 1. 제공전투기 (FIGHTER)
  f22:       { cat: 'FIGHTER',   sub: '스텔스 제공' },
  f15:       { cat: 'FIGHTER',   sub: '대형 제공' },
  f15j:      { cat: 'FIGHTER',   sub: '자위대 주력 제공 전투기' },
  f15smtd:   { cat: 'FIGHTER',   sub: '2D TVC 실험 제공기' },
  f8e:       { cat: 'FIGHTER',   sub: '함재 건파이터' },
  f47:       { cat: 'FIGHTER',   sub: '6세대 NGAD 제공' },
  su27:      { cat: 'FIGHTER',   sub: '대형 제공' },
  su33:      { cat: 'FIGHTER',   sub: '함상 제공' },
  su47:      { cat: 'FIGHTER',   sub: '전진익 제공기' },
  su35:      { cat: 'FIGHTER',   sub: '슈퍼기동 제공' },
  su57:      { cat: 'FIGHTER',   sub: '스텔스 제공' },
  ef2000:    { cat: 'FIGHTER',   sub: '슈퍼크루즈 제공' },
  j20:       { cat: 'FIGHTER',   sub: '스텔스 제공' },
  j50:       { cat: 'FIGHTER',   sub: '6세대 람다익 제공' },
  kf21:      { cat: 'FIGHTER',   sub: '4.5세대 제공' },
  kf5e:      { cat: 'FIGHTER',   sub: '경량 제공' },
  mig21:     { cat: 'FIGHTER',   sub: '경량 요격·제공' },
  mirage3:   { cat: 'FIGHTER',   sub: '델타 제공·요격' },
  j7e:       { cat: 'FIGHTER',   sub: '이중델타 경량 제공' },
  j35j:      { cat: 'FIGHTER',   sub: '이중델타 코브라 요격기' },
  x2_jp:     { cat: 'FIGHTER',   sub: '3D-TVC 스텔스 기술실증기' },
  f3_jp:     { cat: 'FIGHTER',   sub: '6세대 차세대 대양 제공기' },
  f86f:      { cat: 'FIGHTER',   sub: '1G 후퇴익 제공' },
  f9f:       { cat: 'FIGHTER',   sub: '1G 함재 제공' },
  mig17f:    { cat: 'FIGHTER',   sub: '1G 기총 제공' },
  mig19s:    { cat: 'FIGHTER',   sub: '2G 초음속 제공' },
  f86f_rok:  { cat: 'FIGHTER',   sub: '1G 건국 제공' },
  hunter_f6: { cat: 'FIGHTER',   sub: '1G 4연장 아덴 제공' },
  mystere4:  { cat: 'FIGHTER',   sub: '1G 후퇴익 제공' },
  sea_hawk:  { cat: 'FIGHTER',   sub: '1G 함재 제공' },
  j29f:      { cat: 'FIGHTER',   sub: '1G 스웨덴 후퇴익' },
  j5:        { cat: 'FIGHTER',   sub: '1G 국산 제공' },
  j6:        { cat: 'FIGHTER',   sub: '2G 초음속 제공' },
  f86f_jp:   { cat: 'FIGHTER',   sub: '1G 자위대 제공' },

  // 2. 초고속 요격기 (INTERCEPTOR)
  mig31:     { cat: 'INTERCEPTOR', sub: '초고속 장거리 요격기' },
  mig31k:    { cat: 'INTERCEPTOR', sub: '극초음속 타격 요격기' },
  pakdp:     { cat: 'INTERCEPTOR', sub: '6세대 초고속 요격기' },
  f14d:      { cat: 'INTERCEPTOR', sub: '가변익 함재 장거리 요격' },
  f15jsi:    { cat: 'INTERCEPTOR', sub: '슈퍼 인터셉터 대형 요격기' },

  // 3. 전자전·SEAD 전용 (SEAD_EW)
  ea18g:       { cat: 'SEAD_EW', sub: '함상 전자전·SEAD기' },
  tornado_ecr: { cat: 'SEAD_EW', sub: '가변익 전자전·SEAD기' },
  su24mp:      { cat: 'SEAD_EW', sub: '4세대 전용 전자전기' },
  j16d:        { cat: 'SEAD_EW', sub: '전술 전자전·SEAD기' },
  j15dt:       { cat: 'SEAD_EW', sub: '함재 전자전·SEAD기' },

  // 4. 침투 타격기 (PENETRATOR)
  f117a:       { cat: 'PENETRATOR', sub: '스텔스 야간 침투 타격기' },
  tornado_ids: { cat: 'PENETRATOR', sub: '가변익 초저공 침투기' },
  su24:        { cat: 'PENETRATOR', sub: '가변익 저공 침투 타격' },
  a6e:         { cat: 'PENETRATOR', sub: '전천후 야간 함재 침투' },
  jh7a:        { cat: 'PENETRATOR', sub: '쌍발 저공 대함·침투기' },

  // 5. 전폭기 (STRIKE)
  f4e:         { cat: 'STRIKE', sub: '3세대 전천후 전폭' },
  f15e:        { cat: 'STRIKE', sub: '전천후 중전폭기' },
  f15ex:       { cat: 'STRIKE', sub: '대형 다목적 전폭' },
  f15k:        { cat: 'STRIKE', sub: '대형 정밀 전폭' },
  f15k_upg:    { cat: 'STRIKE', sub: 'AESA·EPAWSS 전폭' },
  f16xl:       { cat: 'STRIKE', sub: '크랭크드 애로우 고속 전폭' },
  su34:        { cat: 'STRIKE', sub: '장갑 전투폭격' },
  tornado_gr4: { cat: 'STRIKE', sub: '정밀 스탠드오프 전폭' },
  j16:         { cat: 'STRIKE', sub: '복좌 AESA 전폭' },
  j36:         { cat: 'STRIKE', sub: '6세대 3발 대형타격' },
  jh7a2:       { cat: 'STRIKE', sub: '정밀 스탠드오프 전폭' },

  // 6. 다목적기 (MULTIROLE)
  f16:       { cat: 'MULTIROLE', sub: '경량 다목적' },
  f16v:      { cat: 'MULTIROLE', sub: 'AESA 다목적' },
  f18:       { cat: 'MULTIROLE', sub: '함상 다목적' },
  f18c:      { cat: 'MULTIROLE', sub: '4세대 함상 다목적' },
  f35a:      { cat: 'MULTIROLE', sub: '5세대 공군 스텔스 다목적' },
  f35c:      { cat: 'MULTIROLE', sub: '함상 스텔스 다목적' },
  f35b:      { cat: 'MULTIROLE', sub: 'STOVL 스텔스 다목적' },
  f35c_nuke: { cat: 'MULTIROLE', sub: '핵침투 특수사양' },
  f35a_eur:  { cat: 'MULTIROLE', sub: '스텔스 다목적' },
  f35b_eur:  { cat: 'MULTIROLE', sub: '유럽 함재 STOVL 스텔스' },
  f35a_rok:  { cat: 'MULTIROLE', sub: '한국 공군 스텔스 다목적' },
  f35a_jp:   { cat: 'MULTIROLE', sub: '5세대 자위대 스텔스 다목적' },
  f35b_jp:   { cat: 'MULTIROLE', sub: '이즈모 함재 STOVL 스텔스' },
  rafale:    { cat: 'MULTIROLE', sub: '옴니롤 다목적' },
  rafale_m:  { cat: 'MULTIROLE', sub: '함상 옴니롤' },
  rafale_f5: { cat: 'MULTIROLE', sub: '옴니롤 함상 F5' },
  m2000:     { cat: 'MULTIROLE', sub: 'FBW 델타 다목적' },
  mig29smt:  { cat: 'MULTIROLE', sub: '전선 다목적' },
  mig29kr:   { cat: 'MULTIROLE', sub: '4.5G 함재 다목적' },
  su30sm2:   { cat: 'MULTIROLE', sub: '4.5G 3D TVC 다목적' },
  su75:      { cat: 'MULTIROLE', sub: '단발 스텔스 다목적' },
  yak141:    { cat: 'MULTIROLE', sub: '초음속 함재 STOVL' },
  fa50:      { cat: 'MULTIROLE', sub: '경공격·다목적' },
  kf16u:     { cat: 'MULTIROLE', sub: 'AESA 다목적' },
  kf21_b2:   { cat: 'MULTIROLE', sub: '완전 다목적' },
  kf21_b3:   { cat: 'MULTIROLE', sub: '스텔스 다목적' },
  j10a:      { cat: 'MULTIROLE', sub: '카나드 다목적' },
  j10c:      { cat: 'MULTIROLE', sub: '카나드 AESA 다목적' },
  j15:       { cat: 'MULTIROLE', sub: '4G 함재 다목적' },
  j15t:      { cat: 'MULTIROLE', sub: 'EMALS AESA 함재' },
  j35:       { cat: 'MULTIROLE', sub: '5세대 함재 스텔스' },
  faxx:      { cat: 'MULTIROLE', sub: '6세대 함재 다목적' },
  gcap:      { cat: 'MULTIROLE', sub: '6세대 대형 다목적' },
  fcas:      { cat: 'MULTIROLE', sub: '6세대 함재 옴니롤' },
  kfxx:      { cat: 'MULTIROLE', sub: '6세대 국산 전폭·다목적' },
  f4ej_kai:  { cat: 'MULTIROLE', sub: '방공·대함 개량 팬텀' },
  f2a:       { cat: 'MULTIROLE', sub: 'AESA 대함·다목적 지원기' },
  ja37:      { cat: 'MULTIROLE', sub: '카나드·역추력 전천후기' },
  gripen_c:  { cat: 'MULTIROLE', sub: '경량 카나드 다목적 전투기' },
  gripen_e:  { cat: 'MULTIROLE', sub: '광각 AESA·Arexis 다목적' },

  // 7. 공격기 (ATTACK)
  a10:            { cat: 'ATTACK', sub: '중장갑 CAS' },
  ac130:          { cat: 'ATTACK', sub: '대형 건십' },
  su25sm3:        { cat: 'ATTACK', sub: '중장갑 CAS' },
  harrier_gr3:    { cat: 'ATTACK', sub: 'VIFF 함재 공격' },
  harrier_na:     { cat: 'ATTACK', sub: 'VIFF 야간 함재' },
  harrier2p:      { cat: 'ATTACK', sub: 'VIFF 레이더 함재' },
  a7d:            { cat: 'ATTACK', sub: '공군 전술공격' },
  a4m:            { cat: 'ATTACK', sub: '경량 델타 함재공격' },
  su17m4:         { cat: 'ATTACK', sub: '가변익 전술공격' },
  yak38m:         { cat: 'ATTACK', sub: 'STOVL 함재공격' },
  jaguar:         { cat: 'ATTACK', sub: '저공 전술공격' },
  super_etendard: { cat: 'ATTACK', sub: '대함 함재공격' },
  q5e:            { cat: 'ATTACK', sub: '초음속 전술공격' },
  f1_jp:          { cat: 'ATTACK', sub: '초음속 지원·대함 공격기' },
  f84f:           { cat: 'ATTACK', sub: '1G 전술 공격기' },
  fj4b:           { cat: 'ATTACK', sub: '1G 함재 공격기' },

  // 8. 폭격기 (BOMBER)
  b1b:     { cat: 'BOMBER', sub: '초음속 전략폭격' },
  b2a:     { cat: 'BOMBER', sub: '전익 스텔스 전략폭격' },
  tu160m2: { cat: 'BOMBER', sub: '마하2 초음속 전략폭격' },
  tu22:    { cat: 'BOMBER', sub: '초음속 전략폭격' },
  pakda:   { cat: 'BOMBER', sub: '6세대 전익 전략타격' },
  h6k:     { cat: 'BOMBER', sub: '장거리 순항·대함 폭격기' },
  h20:     { cat: 'BOMBER', sub: '5세대 전익 스텔스 폭격기' },
  bm335:   { cat: 'BOMBER', sub: '초대형 결전 전략폭격기' },

  // 9. 정찰기 (RECON)
  sr71a:        { cat: 'RECON', sub: '마하 3.2 전략 정찰기' },
  mig25rb:      { cat: 'RECON', sub: '고속 정찰·요격기' },
  tornado_gr4a: { cat: 'RECON', sub: '초저공 TFR 전술정찰기' },
  j8fr:         { cat: 'RECON', sub: '전투 겸용 전술정찰기' },

  // 10. 공격헬기 · 수송헬기 (ATTACK_HELI / TRANSPORT_HELI)
  ah64e:    { cat: 'ATTACK_HELI',    sub: '롱보우 중무장 공격헬기' },
  ka52:     { cat: 'ATTACK_HELI',    sub: '동축반전 전천후 공격헬기' },
  z10me:    { cat: 'ATTACK_HELI',    sub: 'MMW 레이더 공격헬기' },
  uh60m:    { cat: 'TRANSPORT_HELI', sub: '전술 공병·수송 헬기' },
  ch53k:    { cat: 'TRANSPORT_HELI', sub: '3발 대형 수송헬기' },
  mi8amtsh: { cat: 'TRANSPORT_HELI', sub: '무장 수송·공병 헬기' },
  z20:      { cat: 'TRANSPORT_HELI', sub: '전술 다목적 수송헬기' },

  // 11. 가상 슈퍼플레인 — 실제 역할군에 배치 (대지·대함 무장이 있으면 다목적, 공중 무장 위주면 제공)
  x40:    { cat: 'MULTIROLE', sub: '6세대 실험 다목적' },
  cfa44:  { cat: 'FIGHTER',   sub: '함상 실험 제공기' },
  pwmk1:  { cat: 'FIGHTER',   sub: '코디움 실험 제공기' },
  adfx02: { cat: 'MULTIROLE', sub: '전술 실험 다목적' },
  adf01:  { cat: 'MULTIROLE', sub: 'COFFIN 6세대 다목적' },
  adf11f: { cat: 'MULTIROLE', sub: '7세대 무인 코어 다목적' },
  x02s:   { cat: 'MULTIROLE', sub: '가변익 레일건 다목적' },
  xfa27:  { cat: 'MULTIROLE', sub: '가변익 함재 다목적' },
};

function getAircraftRoleClass(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  const raw = (k && AIRCRAFT_CLASS[k]) || { cat: 'MULTIROLE', sub: '전술기' };
  const entry = typeof raw === 'string' ? { cat: raw.toUpperCase(), sub: '전술기' } : raw;
  const meta = AIRCRAFT_ROLE_CLASSES[entry.cat] || AIRCRAFT_ROLE_CLASSES.MULTIROLE;
  return { id: meta.id, label: meta.label, short: meta.short, col: meta.col, desc: meta.desc, sub: entry.sub };
}

function getAircraftRole(acOrKey) {
  return getAircraftRoleClass(acOrKey).id;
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
    // 같은 계열과 동일한 자동 전투 플랩 (F-14 자동 기동 플랩 포함)
    'f18c', 'rafale_m', 'f35a', 'f35a_rok', 'f35b_eur', 'f15e', 'f15smtd', 'f16xl', 'su34', 'su30sm2',
    'j15', 'j15t', 'j15dt', 'j35', 'mig29kr', 'f14d',
    // 가상 슈퍼플레인
    'x02s', 'xfa27', 'xfa27rail', 'adf01', 'adf01helios', 'fa36', 'ea36', 'xfa33a',
    'su27', 'su33', 'rafale', 'rafale_f5', 'f35c', 'f35b', 'f35c_nuke', 'f35a_eur',
    'su35', 'f22', 'su57', 'ef2000', 'j20', 'mig29smt',
    'kf21', 'kf21_b2', 'kf21_b3', 'fa50', 'kf16u', 'f15k', 'f15k_upg',
    'm2000', 'su47', 'su75', 'j10a', 'j10c', 'j16',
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

const LOW_SPEED_STABILITY_SPEC = {
  minControlEff: 0.56,   // 일반 기체(0.15) 대비 훨씬 높은 저속 조종면 효율 하한
  fullEffSpd: 82,        // 일반 기체(120m/s)보다 낮은 82m/s(160kt)에서도 100% 조종 응답 확보
  stallDropRelief: 0.65, // 실속 임계각 초과 시 양력 붕괴 기울기 35% 완화
  betaStabMul: 1.65,     // 저속 미끄럼각(Sideslip) 자동 복원 안정성 배율
  buffetDampMul: 0.38,   // 저속 고받음각 기수 버펫(진동) 62% 억제
};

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
  f18c:     { style: 'HIGH_ALPHA', turnDragMul: 0.91, diveAccMul: 1.04, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.17, highAltRetention: 0.19, highAltCap: 1.17 },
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
  tu160m2:  { style: 'BOMBER',     turnDragMul: 1.12, diveAccMul: 1.15, zoomClimbGravityMul: 0.91, highAlphaLiftBonus: 0.94, highAltRetention: 0.24, highAltCap: 1.24 },
  ac130:    { style: 'LOW_BRUISER',turnDragMul: 1.15, diveAccMul: 0.94, zoomClimbGravityMul: 1.02, highAlphaLiftBonus: 0.98, highAltRetention: 0.04, highAltCap: 1.03 },
  kf21:     { style: 'RATE_ALPHA', turnDragMul: 0.86, diveAccMul: 1.11, zoomClimbGravityMul: 0.89, highAlphaLiftBonus: 1.10, highAltRetention: 0.28, highAltCap: 1.22 },
  kf21_b2:  { style: 'RATE_ALPHA', turnDragMul: 0.86, diveAccMul: 1.11, zoomClimbGravityMul: 0.89, highAlphaLiftBonus: 1.10, highAltRetention: 0.28, highAltCap: 1.22 },
  kf21_b3:  { style: 'VERTICAL_ALPHA', turnDragMul: 0.85, diveAccMul: 1.13, zoomClimbGravityMul: 0.87, highAlphaLiftBonus: 1.12, highAltRetention: 0.31, highAltCap: 1.24 },
  kf5e:     { style: 'RATE',       turnDragMul: 0.88, diveAccMul: 1.03, zoomClimbGravityMul: 0.95, highAlphaLiftBonus: 1.02, highAltRetention: 0.16, highAltCap: 1.13 },
  fa50:     { style: 'RATE',       turnDragMul: 0.87, diveAccMul: 1.04, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.04, highAltRetention: 0.18, highAltCap: 1.15 },
  kf16u:    { style: 'RATE',       turnDragMul: 0.83, diveAccMul: 1.05, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.05, highAltRetention: 0.24, highAltCap: 1.19 },
  f15k:     { style: 'VERTICAL',   turnDragMul: 0.93, diveAccMul: 1.15, zoomClimbGravityMul: 0.86, highAlphaLiftBonus: 1.02, highAltRetention: 0.32, highAltCap: 1.24 },
  f15k_upg: { style: 'VERTICAL',   turnDragMul: 0.92, diveAccMul: 1.15, zoomClimbGravityMul: 0.86, highAlphaLiftBonus: 1.03, highAltRetention: 0.33, highAltCap: 1.24 },
  j10a:     { style: 'RATE_ALPHA', turnDragMul: 0.85, diveAccMul: 1.06, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.12, highAltRetention: 0.25, highAltCap: 1.20 },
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

const INTERCEPTOR_AC = ['mig31', 'mig31k', 'pakdp', 'f14d', 'f15jsi'];

function isInterceptorAc(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return INTERCEPTOR_AC.includes(k);
}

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
  'GSh-30-1(ADFX-02 varient)': { recoilN: 14800, xOff: 0.72, yOff: 0.08, vibFreq: 34, vibPitch: 0.032, vibYaw: 0.038, desc: '14.8kN 남벨카 병기창 개량 고연사 30mm 단신 기관포' },
  'M61A2(X-02S varient)':{ recoilN: 15200, xOff:  0.60, yOff:  0.08, vibFreq: 100, vibPitch: 0.022, vibYaw: 0.024, desc: '15.2kN 에루지아 항공우주국 개량 고초속 20mm 발칸' },
  'M61A2(XFA-27 varient)':{ recoilN: 13600, xOff: 0.42, yOff: -0.08, vibFreq: 110, vibPitch: 0.018, vibYaw: 0.018, desc: '13.6kN 유지아 특수개량 대용량 저반동 20mm 발칸' },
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
  'M230 30mm Chain Gun':      { recoilN:  6400, xOff:  0.00, yOff: -0.82, vibFreq:  11, vibPitch: 0.026, vibYaw: 0.018, desc: '6.4kN 기수 하단 IHADSS 시선연동 30×113mmB 체인건 터렛' },
  'M134D 7.62mm Minigun x2':  { recoilN:  2400, xOff:  0.00, yOff: -0.18, vibFreq:  60, vibPitch: 0.010, vibYaw: 0.008, desc: '2.4kN 스텁 윙 고정 쌍열 7.62mm 6연장 미니건 포드' },
  '2A42 30mm Autocannon':     { recoilN: 11500, xOff:  0.88, yOff: -0.38, vibFreq:  10, vibPitch: 0.022, vibYaw: 0.032, desc: '11.5kN 우현 무게중심 NPPU-80 반고정 30×165mm 정밀 기관포' },
  'UPK-23-250 23mm Pod x2':   { recoilN: 12500, xOff:  0.00, yOff: -0.36, vibFreq:  42, vibPitch: 0.028, vibYaw: 0.014, desc: '12.5kN 외장 고정 쌍열 GSh-23L 23mm 건포드' },
  'PX-10A 23mm Chin Cannon':  { recoilN:  5200, xOff:  0.00, yOff: -0.76, vibFreq:  12, vibPitch: 0.022, vibYaw: 0.016, desc: '5.2kN 기수 하단 HMS 시선연동 23mm 체인 기관포 터렛' },
  'CS/LM12 7.62mm Gatling x2':{ recoilN:  2400, xOff:  0.00, yOff: -0.18, vibFreq:  58, vibPitch: 0.010, vibYaw: 0.008, desc: '2.4kN 스텁 윙 고정 쌍열 7.62mm 6연장 개틀링 포드' },
};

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
  f18c:           { xOff:  0.00, yOff:  0.28 }, // F/A-18C: 기수 레이돔 상단 정중앙 M61A1 장착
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
  su25sm3:        { xOff: 0.30, yOff: -0.56 }, // Su-25TM: Shkval 에 기수를 내주고 동체 하부 우측으로 옮긴 쌍열 GSh-30-2
  rafale:         { xOff:  0.82, yOff: -0.28 }, // Rafale C/M/F5: 우측 흡입구 하단 GIAT 30M791
  rafale_m:       { xOff:  0.82, yOff: -0.28 },
  rafale_f5:      { xOff:  0.82, yOff: -0.28 },
  ef2000:         { xOff:  0.96, yOff: -0.18 }, // EF-2000: 우측 주익 뿌리 하단 BK-27
  tornado_gr4:    { xOff:  0.56, yOff: -0.34 }, // Tornado GR.4: 좌측 제거 후 우측 단발 BK-27만 유지
  j7e:            { xOff:  0.38, yOff: -0.34 }, // J-7E: 우측 기수 하부 Type 30-1
  j10a:           { xOff: -0.38, yOff: -0.40 }, // J-10A: 좌측 흡입구 하단 Type 23-3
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

const GUN_CALIBER_VISUALS = {
  mg762:     { caliberMm: 7.62, nation: 'WEST', widthPx: 1.0, nonTracerPx: 0.65, streakSec: 0.020, nonTracerAlpha: 0.20, tracerCol: '#ffe680', coreCol: '#fffbe6', flashCol: '#ffd866', flashScale: 0.60 },
  west20:    { caliberMm: 20, nation: 'WEST', widthPx: 1.5, nonTracerPx: 0.90, streakSec: 0.025, nonTracerAlpha: 0.24, tracerCol: '#ffe87a', coreCol: '#fffbe0', flashCol: '#ffd866', flashScale: 0.95 },
  west25:    { caliberMm: 25, nation: 'WEST', widthPx: 2.3, nonTracerPx: 1.15, streakSec: 0.032, nonTracerAlpha: 0.26, tracerCol: '#ffd25a', coreCol: '#fff5cc', flashCol: '#ffc44d', flashScale: 1.15 },
  euro27:    { caliberMm: 27, nation: 'EUR',  widthPx: 2.6, nonTracerPx: 1.30, streakSec: 0.034, nonTracerAlpha: 0.28, tracerCol: '#ffbc4a', coreCol: '#fff0c2', flashCol: '#ffb238', flashScale: 1.25 },
  euro30:    { caliberMm: 30, nation: 'EUR',  widthPx: 3.1, nonTracerPx: 1.45, streakSec: 0.038, nonTracerAlpha: 0.30, tracerCol: '#ffa838', coreCol: '#ffe8b0', flashCol: '#ff9c28', flashScale: 1.40 },
  east23:    { caliberMm: 23, nation: 'EAST', widthPx: 2.0, nonTracerPx: 1.10, streakSec: 0.030, nonTracerAlpha: 0.26, tracerCol: '#ff683c', coreCol: '#ffd2b8', flashCol: '#ff7038', flashScale: 1.10 },
  east30:    { caliberMm: 30, nation: 'EAST', widthPx: 3.1, nonTracerPx: 1.50, streakSec: 0.038, nonTracerAlpha: 0.30, tracerCol: '#ff4f33', coreCol: '#ffc8b4', flashCol: '#ff5c2e', flashScale: 1.45 },
  gau8_30:   { caliberMm: 30, nation: 'WEST', widthPx: 3.5, nonTracerPx: 1.65, streakSec: 0.042, nonTracerAlpha: 0.32, tracerCol: '#ff7426', coreCol: '#fff3d6', flashCol: '#ff8830', flashScale: 1.65 },
  hgp:       { caliberMm: 30, nation: 'SUP',  widthPx: 3.3, nonTracerPx: 1.55, streakSec: 0.040, nonTracerAlpha: 0.32, tracerCol: '#ff9638', coreCol: '#fff2cc', flashCol: '#ffa440', flashScale: 1.50 },
  rail:      { caliberMm: 20, nation: 'RAIL', widthPx: 3.6, nonTracerPx: 3.6, streakSec: 0.060, nonTracerAlpha: 1.00, tracerCol: '#7fd2ff', coreCol: '#f2fbff', flashCol: '#8fe0ff', flashScale: 1.30 },
  plsl:      { caliberMm: 0,  nation: 'PLSL', widthPx: 5.6, nonTracerPx: 5.60, streakSec: 0.042, nonTracerAlpha: 1.00, tracerCol: '#38f0ff', coreCol: '#e6ffff', flashCol: '#44f5ff', flashScale: 1.35 },
};

const AC_GUN_MUZZLES = {
  // ===== 1~2세대 클래식 제트기 14종 다연장 실기 총구 배치 =====
  // 6연장: F-86F / F-84F (기수 좌우 3문씩 총 6문 수렴 탄도!)
  f86f:     { convergenceM: 620, barrels: [[-0.58,  0.14, 4.8], [-0.62, -0.04, 4.6], [-0.56, -0.22, 4.4], [ 0.58,  0.14, 4.8], [ 0.62, -0.04, 4.6], [ 0.56, -0.22, 4.4]] },
  f86f_rok: { convergenceM: 620, barrels: [[-0.58,  0.14, 4.8], [-0.62, -0.04, 4.6], [-0.56, -0.22, 4.4], [ 0.58,  0.14, 4.8], [ 0.62, -0.04, 4.6], [ 0.56, -0.22, 4.4]] },
  f86f_jp:  { convergenceM: 620, barrels: [[-0.58,  0.14, 4.8], [-0.62, -0.04, 4.6], [-0.56, -0.22, 4.4], [ 0.58,  0.14, 4.8], [ 0.62, -0.04, 4.6], [ 0.56, -0.22, 4.4]] },
  f84f:     { convergenceM: 650, barrels: [[-0.50,  0.24, 5.2], [-0.52,  0.04, 5.0], [-1.35, -0.10, 2.6], [ 0.50,  0.24, 5.2], [ 0.52,  0.04, 5.0], [ 1.35, -0.10, 2.6]] },
  // 4연장: F9F-8 / FJ-4B / Hunter F.6 / Sea Hawk / J 29F (기수 좌우 상하 2쌍 총 4문!)
  f9f:      { convergenceM: 650, barrels: [[-0.52, -0.08, 5.0], [-0.42, -0.32, 4.8], [ 0.52, -0.08, 5.0], [ 0.42, -0.32, 4.8]] },
  fj4b:     { convergenceM: 650, barrels: [[-0.64, -0.08, 4.6], [-0.58, -0.32, 4.4], [ 0.64, -0.08, 4.6], [ 0.58, -0.32, 4.4]] },
  hunter_f6:{ convergenceM: 680, barrels: [[-0.44, -0.44, 4.6], [-0.20, -0.52, 4.4], [ 0.20, -0.52, 4.4], [ 0.44, -0.44, 4.6]] },
  sea_hawk: { convergenceM: 650, barrels: [[-0.42, -0.36, 4.8], [-0.18, -0.44, 4.6], [ 0.18, -0.44, 4.6], [ 0.42, -0.36, 4.8]] },
  j29f:     { convergenceM: 640, barrels: [[-0.68, -0.26, 3.8], [-0.46, -0.48, 3.6], [ 0.46, -0.48, 3.6], [ 0.68, -0.26, 3.8]] },
  // 3연장: MiG-17F / J-5 (우현 37mm 1문 + 좌현 23mm 2문 실기 비대칭 3문!) & J-6 (주익근부 2문 + 기수하부 1문)
  mig17f:   { convergenceM: 620, barrels: [[-0.42, -0.44, 4.4], [-0.20, -0.50, 4.2], [ 0.34, -0.46, 4.6]] },
  j5:       { convergenceM: 620, barrels: [[-0.42, -0.44, 4.4], [-0.20, -0.50, 4.2], [ 0.34, -0.46, 4.6]] },
  j6:       { convergenceM: 660, barrels: [[-1.32, -0.10, 2.8], [ 1.32, -0.10, 2.8], [ 0.28, -0.48, 5.2]] },
  // 2연장: MiG-19P (양 주익 근부 NR-30 2문) / Mystère IV A (기수 하부 DEFA 30mm 2문)
  mig19s:   { convergenceM: 660, barrels: [[-1.32, -0.10, 2.8], [ 1.32, -0.10, 2.8]] },
  mystere4: { convergenceM: 650, barrels: [[-0.36, -0.44, 4.6], [ 0.36, -0.44, 4.6]] },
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
  j10a:    { convergenceM: 750, barrels: [[-0.47, -0.40, 4.4], [-0.29, -0.40, 4.4]] },
  j10c:    { convergenceM: 750, barrels: [[-0.47, -0.40, 4.4], [-0.29, -0.40, 4.4]] },
  jh7a:    { convergenceM: 750, barrels: [[-0.47, -0.40, 5.0], [-0.29, -0.40, 5.0]] },
  jh7a2:   { convergenceM: 750, barrels: [[-0.47, -0.40, 5.0], [-0.29, -0.40, 5.0]] },
  j35:     { convergenceM: 750, barrels: [[-0.47, -0.36, 4.6], [-0.29, -0.36, 4.6]] },
  // 대표 단발 기체 전방 길이 정밀 지정
  f18:     { convergenceM: 800, barrels: [[ 0.00,  0.30, 6.2]] },
  f18c:    { convergenceM: 800, barrels: [[ 0.00,  0.28, 5.6]] },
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
  // 공격·수송 헬리콥터 실기 기총 총구 배치
  ah64e:       { convergenceM: 650, barrels: [[ 0.00, -0.82, 3.4]] },
  uh60m:       { convergenceM: 520, barrels: [[-1.18, -0.18, 1.5], [ 1.18, -0.18, 1.5]] },
  ch53k:       { convergenceM: 500, barrels: [[-1.60, -0.10, 2.2], [ 1.60, -0.10, 2.2], [ 0.00, -0.55, -3.4]] },
  ka52:        { convergenceM: 680, barrels: [[ 0.88, -0.38, 2.2]] },
  mi8amtsh:    { convergenceM: 550, barrels: [[-1.48, -0.36, 1.2], [ 1.48, -0.36, 1.2]] },
  z10me:       { convergenceM: 640, barrels: [[ 0.00, -0.76, 3.6]] },
  z20:         { convergenceM: 520, barrels: [[-1.16, -0.18, 1.5], [ 1.16, -0.18, 1.5]] },
  // 4~6세대 및 특수기·러시아·유럽·아시아·배틀패스 실기 기총 총구 배치
  su24:        { convergenceM: 760, barrels: [[ 0.42, -0.58, 3.8]] },
  su27:        { convergenceM: 800, barrels: [[ 1.08,  0.14, 4.4]] },
  su30sm2:     { convergenceM: 800, barrels: [[ 1.08,  0.14, 4.4]] },
  su33:        { convergenceM: 800, barrels: [[ 1.08,  0.14, 4.4]] },
  su34:        { convergenceM: 800, barrels: [[ 1.18,  0.10, 4.6]] },
  su35:        { convergenceM: 800, barrels: [[ 1.08,  0.14, 4.4]] },
  su47:        { convergenceM: 800, barrels: [[ 1.04,  0.14, 4.4]] },
  su57:        { convergenceM: 820, barrels: [[ 1.10,  0.16, 4.6]] },
  su75:        { convergenceM: 800, barrels: [[ 0.72, -0.36, 4.2]] },
  mig31:       { convergenceM: 820, barrels: [[ 0.96, -0.44, 3.2]] },
  tu22:        { convergenceM: 700, barrels: [[ 0.00,  0.12, -13.5]] },
  yak141:      { convergenceM: 760, barrels: [[-0.54, -0.46, 3.6]] },
  pakdp:       { convergenceM: 850, barrels: [[ 1.02, -0.38, 4.6]] },
  rafale:      { convergenceM: 780, barrels: [[ 0.62, -0.22, 3.6]] },
  rafale_f5:   { convergenceM: 780, barrels: [[ 0.62, -0.22, 3.6]] },
  rafale_m:    { convergenceM: 780, barrels: [[ 0.62, -0.22, 3.6]] },
  ef2000:      { convergenceM: 800, barrels: [[ 0.92, -0.18, 3.8]] },
  harrier_na:  { convergenceM: 720, barrels: [[-0.64, -0.58, 2.4]] },
  harrier2p:   { convergenceM: 720, barrels: [[-0.64, -0.58, 2.4]] },
  kf21:        { convergenceM: 800, barrels: [[-0.96,  0.18, 4.2]] },
  kf21_b2:     { convergenceM: 800, barrels: [[-0.96,  0.18, 4.2]] },
  kf21_b3:     { convergenceM: 800, barrels: [[-0.96,  0.18, 4.2]] },
  kfxx:        { convergenceM: 820, barrels: [[-0.98,  0.18, 4.4]] },
  fa50:        { convergenceM: 760, barrels: [[-0.68,  0.10, 3.6]] },
  f35a_rok:    { convergenceM: 800, barrels: [[-0.95,  0.22, 3.8]] },
  j7e:         { convergenceM: 720, barrels: [[-0.46, -0.46, 3.8], [ 0.46, -0.46, 3.8]] },
  j15:         { convergenceM: 800, barrels: [[ 1.08,  0.14, 4.4]] },
  j15t:        { convergenceM: 800, barrels: [[ 1.08,  0.14, 4.4]] },
  j16:         { convergenceM: 800, barrels: [[ 1.08,  0.14, 4.4]] },
  j36:         { convergenceM: 850, barrels: [[ 1.12, -0.24, 5.2]] },
  j50:         { convergenceM: 820, barrels: [[ 0.98,  0.14, 4.6]] },
  x2_jp:       { convergenceM: 800, barrels: [[ 0.84,  0.14, 3.8]] },
  f3_jp:       { convergenceM: 820, barrels: [[ 1.04,  0.16, 4.6]] },
  f47:         { convergenceM: 840, barrels: [[ 1.06,  0.14, 4.8]] },
  faxx:        { convergenceM: 820, barrels: [[ 0.96,  0.12, 4.5]] },
  gcap:        { convergenceM: 820, barrels: [[ 0.98, -0.14, 4.5]] },
  fcas:        { convergenceM: 820, barrels: [[ 0.88, -0.18, 4.4]] },
  ac130:       { convergenceM: 900, barrels: [[-1.65, -0.45, 2.2]] },
  bm335:       { convergenceM: 850, barrels: [[-2.40, 0.35, 6.0], [ 2.40, 0.35, 6.0], [ 0.00, 1.40, 2.0]] },
  x40:         { convergenceM: 850, barrels: [[ 0.92,  0.14, 4.8]] },
  x02s:        { convergenceM: 850, barrels: [[ 0.88,  0.14, 4.6]] },
  cfa44:       { convergenceM: 820, barrels: [[ 0.96,  0.10, 4.5]] },
  adfx02:      { convergenceM: 820, barrels: [[ 0.98,  0.12, 4.8]] },
  f15smtd:     { convergenceM: 800, barrels: [[ 1.05,  0.14, 4.2]] },
  xfa27:       { convergenceM: 820, barrels: [[ 0.82,  0.10, 4.4]] },
  f16xl:       { convergenceM: 800, barrels: [[-0.78,  0.22, 4.0]] },
  adf01:       { convergenceM: 840, barrels: [[ 0.90,  0.08, 4.8]] },
  adf01helios: { convergenceM: 840, barrels: [[ 0.90,  0.08, 4.8]] },
};

// 실기 고증 기반 헬리콥터 기총 마운트 / 시선연동 터렛 규격:
// - AH-64E (M230): IHADSS 헬멧 시선연동 기수 터렛 (±86° 방위 / +11°~-60° 고각)
// - Z-10ME (PX-10A): HMS 헬멧 시선연동 기수 터렛 (±65° 방위 / +12°~-45° 고각)
// - Ka-52 (2A42): 우현 무게중심 NPPU-80 반고정 마운트 (-2.5°~+9° 방위 / +3.5°~-37° 고각 · 고정밀 저반동)
// - UH-60M / Mi-8AMTSh / Z-20: 스텁 윙·아우트리거 전방 고정 건포드 (터렛 회전 불가)
const HELI_GUN_MOUNTS = {
  ah64e:    { mode: 'HMD_TURRET',    label: 'IHADSS 시선연동 터렛',        azMinDeg: -86,  azMaxDeg: 86,  elMinDeg: -60, elMaxDeg: 11,  slewDegS: 115, canHmdSlave: true,  autoTrackRangeM: 3200, spreadMul: 0.95, pivot: [0.00, -0.82, 2.75], barrelLen: 1.55 },
  z10me:    { mode: 'HMD_TURRET',    label: 'HMS 시선연동 터렛',           azMinDeg: -65,  azMaxDeg: 65,  elMinDeg: -45, elMaxDeg: 12,  slewDegS:  95, canHmdSlave: true,  autoTrackRangeM: 2900, spreadMul: 0.95, pivot: [0.00, -0.74, 3.05], barrelLen: 1.45 },
  ka52:     { mode: 'LIMITED_MOUNT', label: 'NPPU-80 우현 반고정 마운트',  azMinDeg: -2.5, azMaxDeg: 9.0, elMinDeg: -37, elMaxDeg: 3.5, slewDegS:  48, canHmdSlave: false, autoTrackRangeM: 3400, spreadMul: 0.65, pivot: [0.88, -0.32, 1.65], barrelLen: 2.05 },
  ch53k:    { mode: 'LIMITED_MOUNT', label: 'GAU-21 도어 · 램프 총좌',     azMinDeg: -165, azMaxDeg: 165, elMinDeg: -55, elMaxDeg: 15,  slewDegS:  90, canHmdSlave: false, autoConeDeg: 180, autoTrackRangeM: 1800, spreadMul: 1.20, pivot: [1.60, -0.10, 2.20], barrelLen: 1.20 },
  uh60m:    { mode: 'FIXED',         label: '전방 고정 M134D 포드',        azMinDeg: 0,    azMaxDeg: 0,   elMinDeg: 0,   elMaxDeg: 0,   slewDegS:   0, canHmdSlave: false, autoTrackRangeM: 0,    spreadMul: 1.15 },
  mi8amtsh: { mode: 'FIXED',         label: '전방 고정 UPK-23 포드',       azMinDeg: 0,    azMaxDeg: 0,   elMinDeg: 0,   elMaxDeg: 0,   slewDegS:   0, canHmdSlave: false, autoTrackRangeM: 0,    spreadMul: 1.10 },
  z20:      { mode: 'FIXED',         label: '전방 고정 CS/LM12 포드',      azMinDeg: 0,    azMaxDeg: 0,   elMinDeg: 0,   elMaxDeg: 0,   slewDegS:   0, canHmdSlave: false, autoTrackRangeM: 0,    spreadMul: 1.15 },
};

function getHeliGunMount(acOrKey) {
  if (!acOrKey) return null;
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey.key || '');
  if (HELI_GUN_MOUNTS[k]) return HELI_GUN_MOUNTS[k];
  if (typeof acOrKey === 'object' && acOrKey.isHeli) {
    return { mode: 'FIXED', label: '전방 고정 기총', azMinDeg: 0, azMaxDeg: 0, elMinDeg: 0, elMaxDeg: 0, slewDegS: 0, canHmdSlave: false, autoTrackRangeM: 0, spreadMul: 1.0 };
  }
  return null;
}

function getGunCaliberVisual(ac, hasGunPod) {
  if (ac && ac.isPlslGun) return GUN_CALIBER_VISUALS.plsl;
  if (ac && (ac.isRailGun || ac.isLaserGun)) return GUN_CALIBER_VISUALS.rail;
  const gName = hasGunPod ? 'GAU-22/A' : String((ac && ac.gunName) || 'M61');
  if (/M134|CS\/LM12|7\.62mm/i.test(gName)) return GUN_CALIBER_VISUALS.mg762;
  if (/GAU-8/i.test(gName)) return GUN_CALIBER_VISUALS.gau8_30;
  if (/Dual HGP/i.test(gName)) return GUN_CALIBER_VISUALS.hgp;
  if (/GAU-22|GAU-12|25mm/i.test(gName)) return GUN_CALIBER_VISUALS.west25;
  if (/BK-27|27mm/i.test(gName)) return GUN_CALIBER_VISUALS.euro27;
  if (/GIAT|DEFA|ADEN|Oerlikon|KCA|M230/i.test(gName)) return GUN_CALIBER_VISUALS.euro30;
  if (/GSh-30|Gsh-30|NR-30|Type 30|2A42/i.test(gName)) return GUN_CALIBER_VISUALS.east30;
  if (/GSh-23|Gsh-6-23|Type 23|UPK-23|PX-10A|23mm/i.test(gName)) return GUN_CALIBER_VISUALS.east23;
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
  if (ac.isPlslGun || ac.isRailGun || ac.isLaserGun || ac.isAc130 || ac.hasRearTurret) return null;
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
  if (['a10', 'ya9a', 'su25sm3', 'su24', 'su34', 'a4m', 'a7d', 'su17m4', 'q5e', 'jh7a', 'jh7a2', 'jaguar', 'tornado_ids', 'tornado_gr4', 'harrier_gr3', 'harrier_na', 'harrier2p', 'super_etendard', 'yak38m', 'j36', 'f1_jp'].includes(k)) {
    return 'GND';
  }
  if (['f15', 'f15j', 'f15jsi', 'f22', 'yf23a', 'su27', 'su35', 'su57', 'mig31', 'mig31k', 'f14d', 'f8e', 'mig21', 'j7e', 'pakdp', 'f47', 'f3_jp', 'j35j', 'x40', 'x02s'].includes(k)) {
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
  f18c:           { halfSpan: 5.85, wingTipY: 0.04, wingTipZ: -0.9, wingY: -0.58, bellyY: -0.88, sweepZ: 2.0 },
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
  b2a:            { halfSpan: 24.5, wingTipY: 0.00, wingTipZ: -4.2, wingY: -0.78, bellyY: -1.35, sweepZ: 6.2, mainBayY: -1.38, mainBayHalfW: 1.95 },
  su24mp:         { halfSpan: 8.20, wingTipY: 0.00, wingTipZ: -1.4, wingY: -0.62, bellyY: -0.96, sweepZ: 2.2 },
  f35a_rok:       { halfSpan: 5.35, wingTipY: 0.00, wingTipZ: -1.0, wingY: -0.58, bellyY: -0.94, sweepZ: 1.8, mainBayY: -0.98, mainBayHalfW: 0.90 },
  j15dt:          { halfSpan: 7.50, wingTipY: 0.00, wingTipZ: -1.5, wingY: -0.64, bellyY: -0.98, sweepZ: 2.3 },
  tornado_ecr:    { halfSpan: 6.95, wingTipY: 0.02, wingTipZ: -1.4, wingY: -0.66, bellyY: -1.00, sweepZ: 2.6 },
  j35j:           { halfSpan: 4.70, wingTipY: 0.00, wingTipZ: -1.6, wingY: -0.58, bellyY: -0.88, sweepZ: 2.8 },
  ja37:           { halfSpan: 5.30, wingTipY: 0.00, wingTipZ: -1.5, wingY: -0.62, bellyY: -0.94, sweepZ: 2.6 },
  gripen_c:       { halfSpan: 4.20, wingTipY: 0.00, wingTipZ: -1.2, wingY: -0.58, bellyY: -0.88, sweepZ: 2.2 },
  gripen_e:       { halfSpan: 4.31, wingTipY: 0.00, wingTipZ: -1.2, wingY: -0.60, bellyY: -0.92, sweepZ: 2.3 },
  b1b:            { halfSpan: 12.5, wingTipY: 0.00, wingTipZ: -2.0, wingY: -0.90, bellyY: -1.35, sweepZ: 3.5, mainBayY: -1.38, mainBayHalfW: 0.90 },
  tu160m2:        { halfSpan: 14.2, wingTipY: 0.00, wingTipZ: -2.4, wingY: -0.95, bellyY: -1.45, sweepZ: 4.0, mainBayY: -1.48, mainBayHalfW: 1.00 },
  tu22:           { halfSpan: 11.8, wingTipY: 0.00, wingTipZ: -2.0, wingY: -0.90, bellyY: -1.35, sweepZ: 3.5, mainBayY: -1.38, mainBayHalfW: 0.90 },
  // 슈퍼플레인 전용 특수무장 마운트 (레일건 4종 & TLS 2종 실기/설정 고증!)
  x02s:           { halfSpan: 6.80, wingTipY: 0.00, wingTipZ: -1.2, wingY: -0.64, bellyY: -0.98, sweepZ: 2.2, sideBayX: 1.32, sideBayY: -0.22, mainBayY: -1.02, mainBayHalfW: 0.95, railgunPos: [0.0, -0.72, 5.2] },
  cfa44:          { halfSpan: 6.90, wingTipY: 0.00, wingTipZ: -1.4, wingY: -0.64, bellyY: -0.96, sweepZ: 2.4, mainBayY: -1.00, mainBayHalfW: 1.05, railgunBarrels: [[-1.45, 0.42, 3.8], [1.45, 0.42, 3.8]] },
  pwmk1:          { halfSpan: 7.20, wingTipY: 0.00, wingTipZ: -1.4, wingY: -0.66, bellyY: -1.02, sweepZ: 2.4, mainBayY: -1.04, mainBayHalfW: 1.05, railgunPos: [0.0, -0.82, 5.4] },
  x40:            { halfSpan: 11.10, wingTipY: 0.22, wingTipZ: -10.8, wingY: -0.58, bellyY: -0.96, sweepZ: 4.8, mainBayY: -1.00, mainBayHalfW: 1.15, railgunPos: [0.0, -0.48, 7.2] },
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

const ZERO_CONTROL_LAG_AC = ['x40', 'cfa44', 'pwmk1', 'adfx02'];

function hasZeroControlLag(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return ZERO_CONTROL_LAG_AC.includes(k);
}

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
  // 단발 엔진 기체 목록 (좌/우 엔진 구분 없이 단일 엔진으로 동작하되 내부적으로 engL/engR 동기화)
  singleEngineAc: [
    'f16', 'f16v', 'kf16u', 'f16xl',
    'f35a', 'f35c', 'f35b', 'f35c_nuke', 'f35a_eur', 'f35b_eur',
    'fa50', 'j10a', 'j10c', 'mig21', 'j7e', 'su75', 'mirage3', 'm2000',
    'harrier_gr3', 'harrier_na', 'harrier2p',
    'a7d', 'f8e', 'a4m', 'su17m4', 'yak38m', 'super_etendard',
    'f2a', 'f35a_jp', 'f35b_jp', 'j35j', 'ja37', 'gripen_c', 'gripen_e',
    'f86f', 'f84f', 'f9f', 'fj4b', 'mig17f', 'f86f_rok',
    'hunter_f6', 'mystere4', 'sea_hawk', 'j29f', 'j5', 'f86f_jp',
  ],
  // 3발·4발·6발 다발 엔진 기체 엔진 수 매핑 (린드부름 6발 / B-1B·AC-130·H-20 4발 / J-36 3발)
  multiEngineCount: {
    bm335: 6,
    b1b: 4,
    tu160m2: 4,
    b2a: 4,
    ac130: 4,
    h20: 4,
    j36: 3,
    pakda: 4,   // 모델 flames 4
    pwmk1: 3,   // 모델 flames 3
    ch53k: 3,   // T408 3기
  },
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

function getEngineCountAc(acOrKey, unit) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (isSingleEngineAc(acOrKey, unit)) return 1;
  if (SUBSYS_SPEC.multiEngineCount && SUBSYS_SPEC.multiEngineCount[k]) return SUBSYS_SPEC.multiEngineCount[k];
  return 2;
}

// 실기 고증 기반 HMD(헬멧 장착 조준기) 미탑재 기체 목록:
// 1~3세대 전원 + 초기 4세대/폭격기/공격기 + 실기 HMD 미탑재 F-22A / F-15S/MTD / F-16XL
const NO_HMD_AIRCRAFT = new Set([
  // 1~2세대 클래식 전원
  'f86f', 'f84f', 'f9f', 'fj4b', 'mig17f', 'mig19s', 'f86f_rok',
  'hunter_f6', 'mystere4', 'sea_hawk', 'j29f', 'j5', 'j6', 'f86f_jp',
  'j10a', // 초기형 J-10A: HMD 없음 (J-10C는 탑재)
  // 3세대 전원
  'f4e', 'f8e', 'a4m', 'a7d', 'mig21', 'su17m4', 'yak38m', 'kf5e',
  'mirage3', 'jaguar', 'harrier_gr3', 'j35j', 'j7e', 'q5e', 'f4ej_kai', 'f1_jp',
  // 초기 4세대 · 폭격기 · 공격기 · 실기 HMD 미탑재(F-22A / F-117A / F-15S/MTD / F-16XL / B-2A / Su-24MP)
  'f14d', 'f15', 'f16', 'f16xl', 'f15smtd', 'f22', 'f117a', 'a6e', 'b1b', 'b2a', 'ac130',
  'su24', 'su24mp', 'su25sm3', 'tu22', 'bm335', 'mig31', 'mig31k',
  'm2000', 'tornado_ids', 'super_etendard', 'ja37', 'fa50', 'jh7a', 'h6k', 'h20', 'f15j',
  // 수송헬기 3종은 HMD 미탑재 (공격헬기 AH-64E/Ka-52/Z-10ME는 실기 HMD/IHADSS 탑재)
  'uh60m', 'mi8amtsh', 'z20', 'ch53k',
]);

function hasHmdAc(acOrKey) {
  if (!acOrKey) return false;
  if (typeof acOrKey === 'object' && acOrKey.isClassicJet) return false;
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey.key || '');
  return !NO_HMD_AIRCRAFT.has(k);
}

function isAesaRadarAc(ac) {
  if (!ac || ac.noRadar) return false;
  if (typeof getRadarProfile === 'function') {
    const prof = getRadarProfile(ac);
    if (prof && prof.gen) return prof.gen === 'AESA';
  }
  return (ac.maxStt && ac.maxStt > 1) || (ac.sttPeriphery && ac.sttPeriphery > 0);
}

function subsysSeverity(dmgRatio) {
  const d = clamp(dmgRatio || 0, 0, 1);
  if (d <= SUBSYS_SPEC.threshold) return 0;
  return clamp((d - SUBSYS_SPEC.threshold) / (1 - SUBSYS_SPEC.threshold), 0, 1);
}

const CARRIER_LANDING_SPEC = {
  iflolsRange: 9500,              // 항모 9.5km 이내 및 기어 다운(또는 귀환 페이즈) 시 HUD 좌측에 IFLOLS 광학착함유도장치 표시
  targetGlideDeg: 3.5,            // 표준 글라이드슬로프 강하각 (3.5도 -> 미트볼 정중앙 정렬, #3 와이어 지향)
  maxBallDeg: 1.8,                // 미트볼 상하 표시 한계 편차 (±1.8도)
  deckY: 16.2,                    // 항모 비행갑판 높이(m)
  deckHalfX: 34,                  // 비행갑판 유효 반폭(m)
  deckHalfZ: 460,                 // 비행갑판 유효 반길이(m)
  // 진입 방향 기준 갑판 중심으로부터의 상대 거리(m): 음수(-)가 진입단(Ramp) 쪽, 양수(+)가 이탈단(Bow) 쪽
  // 함미 착함 구역(-230m ~ -70m, 40m 간격, 반경 ±22~24m)에 5개 와이어를 집중 배치하여 와이어 사이 사각지대(공백) 제거
  wires: [
    { num: 1, relDist: -230, snapR: 22, label: '1-WIRE (LOW / RAMP STRIKE RISK)', col: '#ffaa44', fuselageDmgRatio: 0.16, decelRate: 92, timeMul: 1.0, masteryBonus: 0 },
    { num: 2, relDist: -190, snapR: 22, label: '2-WIRE (FAIR PASS)',              col: '#7dff8a', fuselageDmgRatio: 0.00, decelRate: 92, timeMul: 1.0, masteryBonus: 0 },
    { num: 3, relDist: -150, snapR: 24, label: '★ OK 3-WIRE! (TARGET WIRE · 보급/수리 50% 단축 · 무장 마스터리 +1)', col: '#ffd24a', fuselageDmgRatio: 0.00, decelRate: 96, timeMul: 0.5, masteryBonus: 1 },
    { num: 4, relDist: -110, snapR: 22, label: '4-WIRE (FAIR PASS)',              col: '#7dff8a', fuselageDmgRatio: 0.00, decelRate: 92, timeMul: 1.0, masteryBonus: 0 },
    { num: 5, relDist:  -70, snapR: 22, label: '5-WIRE (LONG / SLOW ARRESTING)',  col: '#55d8ff', fuselageDmgRatio: 0.00, decelRate: 54, timeMul: 1.0, masteryBonus: 0 },
  ],
};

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

MISSION7.subSubmergedHp = 1300;

MISSION7.surfaceDuration = 85.0;

MISSION7.sluavOnHitCount = 2;

MISSION7.aaRailgun.chargeT = 4.6;

MISSION7.aaRailgun.cooldown = 15.0;

MISSION7.aaRailgun.rotSpeedDeg = 6.8;

for (const p of MISSION7.parts) {
  if (p.partType === 'ballast') p.hp = 550;
  else if (p.partType === 'cannonCore') p.hp = 3300;
  else if (p.partType === 'subWpn') p.hp = Math.round(p.hp * 0.8);
}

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
  } else if (mission === 13) {
    // 파이널 미션(SP6): 디브리핑 → SP 엔딩(앨런 터너 독백·종전 방송) → 엔딩 크레딧
    const S13 = SCENARIO[13] || {};
    const credits = typeof buildSpEndingCreditLines === 'function' ? buildSpEndingCreditLines() : [];
    raw = (S13.outro || []).concat(S13.ending || [], credits);
  }
  return raw.map(([spk, tx]) => {
    const realSpk = formatLineText(spk, W);
    const m = speakerMeta(realSpk);
    const isCredit = spk === '크레딧';
    return { speaker: m.name, role: m.role, col: m.col, text: formatLineText(tx, W), isFinalTitle: spk === '타이틀' || isCredit, isCredit };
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

const SP_MISSION_META = {
  7:  { code: 'SP1', full: 'SPECIAL MISSION 1', kor: '스페셜 미션 1', heroCallsign: "나이트 3 '보라매'", heroUnit: 'UEG 파견 나이트 편대' },
  8:  { code: 'SP2', full: 'SPECIAL MISSION 2', kor: '스페셜 미션 2', heroCallsign: '스페셜 오퍼레이터', heroUnit: '해군 합동 대잠타격대' },
  9:  { code: 'SP3', full: 'SPECIAL MISSION 3', kor: '스페셜 미션 3', heroCallsign: '스페셜 오퍼레이터', heroUnit: '중부전선 방어 항공단' },
  10: { code: 'SP4', full: 'SPECIAL MISSION 4', kor: '스페셜 미션 4', heroCallsign: '스페셜 오퍼레이터', heroUnit: '북방 빙하 타격 비행단' },
  12: { code: 'SP5', full: 'AFTER MISSION 5', kor: '애프터 미션 5', heroCallsign: "슈퍼노바 1 '유현'", heroUnit: 'IAF 슈퍼노바 편대' },
  13: { code: 'SP6', full: 'FINAL MISSION', kor: '파이널 미션', heroCallsign: '스트레이', heroUnit: 'IAF 와스프 편대 / 스트레이' },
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
  // [AM5] NSF 인섹트 편대(Su-35S급 에이스 4기): 8km 경계 돌파 시 시설 북측에서 출격해 플레이어에게 접근
  insect: {
    spawnDist: 25000,                // 스톤헨지 중심 기준 북쪽 25km 바깥에서 출격
    spawnAGL: 1400,                  // 출격 지상고도(m)
    approachSpd: 0.4 * 340,          // 출격 속도: 마하 0.4 (약 136 m/s)
    runSpd: 420,                     // 애프터버너 점화 후 스톤헨지 방향 직진 목표 속도(m/s)
    handoffR: 16000,                 // 플레이어가 이 거리(m) 안으로 들어오거나 피격·미사일 위협 시 일반 교전 AI로 전환
    hp: 280,                         // 육상전함전(AM3) 스파이더 1 '몰리도'(Su-35S)와 동일
    gMax: 11.0,
  },
};

SPEAKER_STYLE['아퀼라 1'] = { role: 'Erusean Air Force, 156th Tactical Fighter Wing [AQUILA]', col: '#ff6a5a' };

SPEAKER_STYLE['아퀼라 2'] = { role: '156th Tactical Fighter Wing [AQUILA]', col: '#ff6a5a' };

SPEAKER_STYLE['아퀼라 3'] = { role: '156th Tactical Fighter Wing [AQUILA]', col: '#ff6a5a' };

SPEAKER_STYLE['아퀼라 4'] = { role: '156th Tactical Fighter Wing [AQUILA]', col: '#ff6a5a' };

SPEAKER_STYLE['스톤헨지 관제소'] = { role: '1200mm 대공 레일건 포대 사격통제실', col: '#ff8a6a' };

// ==================== AM5 (Mission 12): 애프터 미션 5. 풍차 습격 — 스톤헨지 알파 시설 ====================
// 발화자 스타일 (미등록 화자는 speakerMeta()에서 적성 통신(붉은색)으로 표시되므로 아군/적군 모두 등록)
SPEAKER_STYLE['AWACS 오미크론'] = { role: 'IAF 공중조기경보관제기 [OMICRON]', col: '#ffd24a' };
SPEAKER_STYLE["슈퍼노바 1 '유현'"] = { role: 'SUPERNOVA 1 / 슈퍼노바 편대 [박유현]', col: '#5cf' };
SPEAKER_STYLE["슈퍼노바 2 '서진'"] = { role: 'SUPERNOVA 2 / 슈퍼노바 편대 [김서진]', col: '#8de4ff' };
SPEAKER_STYLE["슈퍼노바 3 '유정'"] = { role: 'SUPERNOVA 3 / 슈퍼노바 편대 [안유정]', col: '#ff9ec6' };
SPEAKER_STYLE["슈퍼노바 4 '엔필드'"] = { role: 'SUPERNOVA 4 / IAF 대위 [엔필드 리버터]', col: '#9ef5c0' };
SPEAKER_STYLE['TCAS Gen.4.7 Neon'] = { role: '4.7세대 TCAS 보조 AI [NOVEMBER-3-OSCAR]', col: '#7dff8a' };
SPEAKER_STYLE['NSF 레이더 사이트'] = { role: 'NSF 스톤헨지 알파 시설 레이더 사이트', col: '#ff6a5a' };
SPEAKER_STYLE['알론소 사령관'] = { role: 'NSF 스톤헨지 알파 시설 사령관', col: '#ff6a5a' };
SPEAKER_STYLE["인섹트 1 '하이브 로드'"] = { role: 'NSF 인섹트 편대 [INSECT 1]', col: '#ff6a5a' };
SPEAKER_STYLE["인섹트 2 '바일 타이탄'"] = { role: 'NSF 인섹트 편대 [INSECT 2]', col: '#ff6a5a' };
SPEAKER_STYLE["인섹트 3 '임페일러'"] = { role: 'NSF 인섹트 편대 [INSECT 3]', col: '#ff6a5a' };
SPEAKER_STYLE["인섹트 4 '스토커'"] = { role: 'NSF 인섹트 편대 [INSECT 4]', col: '#ff6a5a' };

SCENARIO[12] = {
  title: '애프터 미션 5. 풍차 습격',
  subtitle: '시각: [][][][]. 구 스페인 라만차 고원, 스톤헨지 알파 시설',
  intro: [
    ['나래이션', "지구 통합 정부의 설립을 알린, '전지구권 단일 체제 정부 수립 및 활동에 대한 협약'. 일명 지구 연합 협약에 지구상의 모든 국가가 공동 서명한 이후."],
    ['나래이션', '지구 통합 정부 초대 수상이자, 수많은 기술 개발에 일조한 마이너론 재단의 이사장. 올그린 마이너론은, 취임하자마자 전지구권 공동 방어 계획을 수립했다.'],
    ['나래이션', '요지는, 인류 전체에 피해를 끼칠 수 있는 지구 외 천체의 충돌을 막기 위해 거대한 포대를 설치한다는 것이었다.'],
    ['나래이션', '120cm 대지 대공 양용 자기 화약 복합 가속 방식 반자동 고정포, 스톤헨지. 그것은 인류의 군사 기술이 집약된 역사상 최대의 대포이자, 지구를 지키는 방패였다.'],
    ['나래이션', '그러나 지구 통합 정부 주도의 평화를 계속 위협하는 세력. NSF는, 스톤헨지를 탈취하여 막대한 피해를 입히는 계획을 세우게 되었다.'],
    ['나래이션', '지구를 지키기 위한 방어 체계가 무기로 사용되는 것을 용납할 수 없던 IAF는, 최초이자 현 시점 유일하게 완공된 스톤헨지 포대. 알파 시설이 있는, 스페인의 라만차 고원으로 편대를 파견한다.'],
    ['AWACS 오미크론', '…이해하셨죠? 스톤헨지의 공격에서 벗어나려면, 적어도 2000 피트 아래로 비행해야 해요.'],
    ["슈퍼노바 1 '유현'", '레이첼 씨. 내가 미국 단위계를 잘 몰라서 그러는데…'],
    ["슈퍼노바 4 '엔필드'", '지면에서부터 600미터 정도다.'],
    ["슈퍼노바 2 '서진'", '겨우 600? 뭐 땅에서 기어다니라는거냐?'],
    ["슈퍼노바 3 '유정'", '똥 싸는 소리하네, 우리가 언제는 안 기어다녔냐?'],
    ["슈퍼노바 4 '엔필드'", '브리핑을 계속하지. 소위, 진행하도록.'],
    ['AWACS 오미크론', '네, 대위님. 불만이 많은 건 이해하지만, 여러분. 제 이야기를 들으면 제 발로 고도를 낮추고 싶어질거에요.'],
    ['AWACS 오미크론', '우선, 알다시피 저희의 목표는 스톤헨지의 레일건 포탑이에요. 구경만 120cm나 되는 괴물 대포죠.'],
    ["슈퍼노바 2 '서진'", "뭐 그렇게 크진 않네. …120'센치'!?"],
    ["슈퍼노바 3 '유정'", '아니, 지랄하네. 무슨 포탄이 두께만 어린애 키 만하다고!?'],
    ['AWACS 오미크론', '네. 아마 직격 즉시 흔적도 안 남고 격추되겠죠. 참고로 스톤헨지에는 여러 특수탄도 있어요.'],
    ['AWACS 오미크론', '특히 일본 항공우주연구소에서 개발한 30식 확산탄이 일품이죠. 소형 운석군 무력화를 위해 만들어진건데…'],
    ["슈퍼노바 2 '서진'", '아 씨 알았으니까 그만해!'],
    ['AWACS 오미크론', '이제야 좀 말이 통하는 것 같네요.'],
    ['AWACS 오미크론', '작전을 설명하죠. 앞서 말했듯, 스톤헨지 까지는 저공비행으로 접근해야 해요. 1 피트라도 높게 난다면? 시설의 재밍 장치에 걸려서 곧장 그쪽으로 두께 1.2m 짜리 쇠막대가 날아오겠죠.'],
    ["슈퍼노바 1 '유현'", '아니면 수천개의 텅스텐 공을 뒤집어쓰고 연근이 되거나…'],
    ['AWACS 오미크론', '하지만 스톤헨지는 만능 대포가 아니에요. 애초에 전투기를 박살내기 위해 만들어진 게 아니니까요.'],
    ["슈퍼노바 4 '엔필드'", '최소 사거리가 존재한다는 말이군.'],
    ["슈퍼노바 2 '서진'", '시즈탱크처럼?'],
    ['AWACS 오미크론', '적당한 비유네요. 물론 시설 내부에 대공 병기들이 증설되어있지만, 레일건에 비하면 훨씬 상대할만하죠.'],
    ['AWACS 오미크론', '그렇게 시설 심부에 침투해서 방공망과 방어 병력을 제압하면, 작전은 끝. 대위님 혼자서 처리할 수 있을 만큼 간단하죠.'],
    ["슈퍼노바 4 '엔필드'", '소위.'],
    ['AWACS 오미크론', '자, 대위님. 그리고 그 외 나머지 분들. 작전을 시작하시죠.'],
    ["슈퍼노바 2 '서진'", '…우리 은근히 무시받는데.'],
  ],
  ingame: {
    // 인트로 컷신 종료 후 자동 재생 (stepRadio: 'start')
    start: [
      ['AWACS 오미크론', '박유현 씨, 이번 작전을 위해 록스타 마틴에서 TCAS 시스템의 최신 모델을 제공했어요.'],
      ['AWACS 오미크론', '편대장 담당인 당신 기체에 장비되어있죠. 고급 장비니까 조심히 다루세요.'],
      ["슈퍼노바 2 '서진'", '거 말하는 뽄새가 참 예쁘기도 하네.'],
      ['AWACS 오미크론', '뭐가 그렇게 불만이에요? 당신들, 대위님이랑 다르게 정식 군인도 아니잖아요?'],
      ["슈퍼노바 2 '서진'", '뭐야? 넌 나중에 내려가고 보자 이 ㅆ…'],
      ["슈퍼노바 3 '유정'", '아오, 작전중에 싸우지좀 마 이 거기서 거기인 것들아!'],
      ["슈퍼노바 1 '유현'", '그래. 어쨌든 작전통제관이 있어야 일이 수월할 거 아니야.'],
      ["슈퍼노바 2 '서진'", '아씨, 넌 대체 누구 편이야?'],
      ['TCAS Gen.4.7 Neon', '아마 UEG의 편일겁니다.'],
      ["슈퍼노바 1 '유현'", '음? 방금 누가…'],
      ['TCAS Gen.4.7 Neon', '좋은 아침입니다, 대장님! 저는 4.7세대 TCAS 모델 노벰버-3-오스카입니다. 네온이라고 불러주십시오.'],
      ["슈퍼노바 4 '엔필드'", '인공지능 치고는 시끄럽군.'],
      ['TCAS Gen.4.7 Neon', '다른 덜 똑똑한 모델과는 다르니까요.'],
      ['TCAS Gen.4.7 Neon', '아무튼, 곧 스톤헨지의 최소 사거리에 근접할 것 같습니다 대장님. 화끈한 한 방을 보여주십시오!'],
      ["슈퍼노바 1 '유현'", '나도 잘 부탁해, 네온.'],
    ],
    // 반경 8km 경계 돌파 시: 인섹트 편대 출격 (stepStonehenge → spawnInsectSquadron)
    zoneBreach8km: [
      ['NSF 레이더 사이트', '적기 포착! 놈들이 스톤헨지의 사각으로 들어왔다! 시설 내에 적 출현!'],
      ['알론소 사령관', '말도 안돼, 스톤헨지의 사격을 피할 수 있는 고도는 고작 2000피트밖에 안 될텐데!'],
      ['UNKNOWN', '당황하지 말게, 알론소 사령관. 저 정도는 이미 예측했으니.'],
      ['UNKNOWN', '그 나침반과 말벌들은 아닌가…그들을 위해 이 패를 준비했건만.'],
      ['UNKNOWN', '뭐 상관은 없겠지. 인섹트 편대, 출격하라.'],
      ["인섹트 1 '하이브 로드'", '겁도 없이 우리가 지키는 스톤헨지에 발을 들이다니, 굼벵이가 사마귀 무서운 줄 모르는 군!'],
      ["인섹트 2 '바일 타이탄'", '그래봤자 곧 고철이 될거야.'],
      ["인섹트 3 '임페일러'", '크크큭, 저 기체에 구멍을 몇 개나 뚫을 수 있을까?'],
      ["인섹트 4 '스토커'", '우리 인섹트 편대의 힘을 저 녀석들에게 보여주자고!'],
      ["슈퍼노바 4 '엔필드'", '미익에 그려진 저 집게발은…확실하군. 인섹트 편대다.'],
      ["슈퍼노바 3 '유정'", '조약전쟁때 베트남 방면 공군을 싹 다져놓은 그 새끼들!?'],
      ["슈퍼노바 1 '유현'", '이런, 골치아픈 일이…'],
      ['TCAS Gen.4.7 Neon', '하지만 저 녀석들에게는 똑똑한데다가 유머까지 출중한 슈퍼 AI가 없죠, 대장님.'],
      ['AWACS 오미크론', '컴퓨터 주제에 잘난척은…'],
      ["슈퍼노바 1 '유현'", '그래, 네온. 우리한테는 네가 있지.'],
      ["슈퍼노바 1 '유현'", '슈퍼노바 편대, 인게이지!'],
    ],
    // 인섹트 편대 4기 전원 격추 시
    insectCleared: [
      ["인섹트 1 '하이브 로드'", '끄, 끄악! 말도 안돼! 우리 인섹트 편대가…![잡음]'],
      ['AWACS 오미크론', '슈퍼노바 1, 방금 적 기체의 항적이 모두 소멸한 걸 확인했어요. 역시 실력은 확실하시네요.'],
      ['TCAS Gen.4.7 Neon', '이제 스톤헨지에 집중할 수 있겠군요, 대장님.'],
    ],
    // 레일건 포탑 첫 파괴 (완파 1기)
    turretFirst: [
      ["슈퍼노바 4 '엔필드'", '여기는 슈퍼노바 4, 방금 스톤헨지 레일건 포대의 파괴를 확인했다.'],
      ['AWACS 오미크론', '역시 대위님! 다른 초보들이랑은 비교불능이네요!'],
      ["슈퍼노바 2 '서진'", '이상하다? 왜 우리를 돌려까는 것 같지?'],
    ],
    // 레일건 포탑 절반 파괴 (완파 4기)
    turretHalf: [
      ["슈퍼노바 3 '유정'", '뒤져라, 뒤져!'],
      ['AWACS 오미크론', '이제 절반 남았어요. 계속 부숴요!'],
      ["슈퍼노바 1 '유현'", '좋아, 조금만 더!'],
    ],
    // 레일건 포탑 하나 남음 (완파 6기)
    turretLast: [
      ["슈퍼노바 2 '서진'", '깡, 깡! 개새끼야!'],
      ['AWACS 오미크론', '일이 계획대로 착착 진행되고 있네요. 이제 하나 남았어요!'],
      ["슈퍼노바 3 '유정'", '다 조져버려!'],
    ],
  },
  // 레일건 포탑 모두 파괴(클리어) 직후 디브리핑
  outro: [
    ["슈퍼노바 1 '유현'", '스플래시 원…!'],
    ['TCAS Gen.4.7 Neon', '굿 킬! 아주 화끈한 한 방이었습니다!'],
    ['알론소 사령관', 'ㅅ, 스톤헨지의 레일건이…전부 격파?'],
    ['알론소 사령관', '장군! 이게 도대체 어떻게 된거요! 이 스톤헨지와 당신의 인섹트 편대만 있다면 무적이라고 했잖소!'],
    ['UNKNOWN', '일이 생각대로 진행되지 않은 모양이군. 스톤헨지 방어에 실패한 그 시점부터 당신은 버림패야.'],
    ['알론소 사령관', 'ㅁ, 뭐라고? 장군. 그게 무슨 소리요? 장군! 메테르노프! 이 개자식아!![잡음]'],
    ['AWACS 오미크론', '슈퍼노바 1. 방금 공격으로 스톤헨지의 시설이 완전히 무력화되었습니다.'],
    ['AWACS 오미크론', '…수고하셨어요.'],
    ["슈퍼노바 2 '서진'", '뭐야. 이제 우리를 나름 인정해주는거냐?'],
    ["슈퍼노바 1 '유현'", '너도 참…슈퍼노바 편대, 이제 귀환하자. 돌아갈때는 고도 안 맞춰도 되겠지?'],
    ['AWACS 오미크론', '네, 뭐. 마음대로 하세요.'],
  ],
};

ENEMY_ENCYCLOPEDIA[12] = [
  {
    clearKey: 'm12',
    name: '스톤헨지 알파 시설 & 인섹트 편대',
    unit: 'NSF 스톤헨지 수비대 & 인섹트 편대',
    modelKey: 'su35',
    col: [130, 145, 165],
    scale: [1, 1, 1],
    specs: '주무장: 1200mm 대공 레일건 x7기 (직격 15m 즉사)  |  호위: 인섹트 편대 x4기 (Su-35S급 에이스 편대)',
    lines: [
      '지구 외 천체의 충돌을 막기 위해 건설되었으나 NSF에 탈취된, 구경 1,200밀리미터 초대형 자기 화약 복합 가속 레일건 포대군. 스페인 라만차 고원의 알파 시설은 최초이자 현 시점 유일하게 완공된 스톤헨지 포대이다.',
      '총 8기의 포탑 중 1기는 비가동 상태이며, 나머지 7기가 각각의 호위 CIWS 및 대공포와 함께 공역을 봉쇄한다. 8km 바깥에서는 지상고도 600미터(2,000ft)를 넘으면 재밍 장치에 포착되어 즉시 요격된다.',
      '8km 경계 안쪽으로 파고들면 조약전쟁 당시 베트남 방면 공군을 쓸어낸 인섹트 편대 4기가 시설에서 출격해 요격에 나선다.'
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
  frontConeDeg: 32,         // 기수 정면 ±32° 이내 공기흡입구만 100% 취약 (측면·후방 296° 구역은 미사일 유도 이탈 + 기총 피해 85% 감쇄!)
  // [보스 ADFX-02 3페이즈 ECM 포드] 후방 락온은 막지 않고, 날아드는 미사일의 조준점을 기체 옆으로 밀어내 빗나가게 한다
  deflectStartR: 6000,      // 미사일이 이 거리(m) 안으로 들어오면 횡오프셋을 걸기 시작
  deflectFullR: 1800,       // 이 거리(m)부터 횡오프셋 최대
  deflectOffset: 520,       // 최대 횡오프셋(m) — 미사일이 기체 옆으로 비껴 지나가는 거리
  deflectLoseR: 650,        // 이 거리(m) 이내에서 유도 종료(탄도 비행)
  rearGunDmgMul: 0.15,      // 후방·측면 296° 구역 기총 피격 시 85% 피해 감쇄 (15% 관통 — 보스 Phase 3 & 플레이어 공통 적용)
  rearBeamDmgMul: 0.01,     // [보스 ADFX-02 전용] 후방·측면 296° 구역 레일건(EML/RG)·TLS(도트) 피격 시 99% 피해 감쇄 (1% 관통)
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
  gunName: 'GSh-30-1(ADFX-02 varient)',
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
  callsign: "ADFX-02 'MORGAN'",
  unit: 'NSF Final Weapon — Experimental Strike Wyvern',
  col: [218, 222, 228],
};

const MISSION13 = {
  startPos: [0, 3400, -9000],
  bossStartPos: [0, 3400, 3000],
  damPos: [0, 0, 0],
  v2TimeLimit: 240.0,               // 전략탄도미사일 V2 대기권 재진입 제한시간: 4분 (240초)
  bossHp: 480,
  phase2HpFrac: 0.65,               // HP 65% 이하: Phase 2 (MPBM 무유도 로켓 + 거대 근접신관 화염폭풍)
  phase3HpFrac: 0.32,               // HP 32% 이하: Phase 3 (ECM 포드: 후방·측면 미사일 유도 이탈 + 강제 헤드온 AI)
  headOnBreakDist: 480,             // Phase 3 강제 헤드온 중 공중충돌 방지용 브레이크오프 거리(m)
  headOnExtendDist: 3400,           // 브레이크오프 후 재선회(Re-pitch for Head-on)까지 벌리는 거리(m)
};

SPEAKER_STYLE['AWACS 이글 아이'] = { role: '연합군 공중조기경보관제기 [EAGLE EYE]', col: '#ffd24a' };

SPEAKER_STYLE['이글 아이'] = { role: '연합군 공중조기경보관제기 [EAGLE EYE]', col: '#ffd24a', name: 'AWACS 이글 아이' };

SPEAKER_STYLE["가름 2 'PJ'"] = { role: '우스티오 공군 제66비행대 윙맨 [GALM 2]', col: '#6ce2ff' };

SPEAKER_STYLE['PJ'] = { role: '우스티오 공군 제66비행대 윙맨 [GALM 2]', col: '#6ce2ff', name: "가름 2 'PJ'" };

SPEAKER_STYLE["솔로 윙 '픽시'"] = { role: 'ADFX-02 MORGAN / 국경 없는 세계', col: '#ff4a4a' };

SPEAKER_STYLE['픽시'] = { role: 'ADFX-02 MORGAN / 국경 없는 세계', col: '#ff4a4a', name: "솔로 윙 '픽시'" };

// ==================== FM (Mission 13): 파이널 미션. 무한히 푸른 하늘 ====================
SPEAKER_STYLE['AWACS 플라스크'] = { role: 'IAF 공중 작전통제관 [FLASK]', col: '#ffd24a' };
SPEAKER_STYLE["와스프 1 '앨런'"] = { role: 'WASP 1 / 와스프 편대장', col: '#5cf' };
SPEAKER_STYLE["와스프 2 '정현'"] = { role: 'WASP 2 / 와스프 편대', col: '#8de4ff' };
SPEAKER_STYLE["와스프 3 '호킨스'"] = { role: 'WASP 3 / 와스프 편대', col: '#ff9ec6' };
SPEAKER_STYLE["케이틀린 '플라스크' 그린벨"] = { role: 'AWACS 플라스크 / 불시착 생존', col: '#ffd24a' };
SPEAKER_STYLE['크레딧'] = { role: 'CREDITS', col: '#d8ecff' };

SCENARIO[13] = {
  title: '파이널 미션. 무한히 푸른 하늘',
  subtitle: '시각: 1425. 구 태평양 조약기구군 7번 비행 훈련소 인근',
  intro: [
    ['나래이션', '지구 통합 정부의 결속을 깨뜨리기 위한 NSF의 음모가 끝을 맞이할 무렵.'],
    ['나래이션', 'NSF는 계속되는 패배에도 불구하고, 최후의 역량을 결집해 만들어진 최종 병기를 동원해 마지막 작전을 벌인다.'],
    ['나래이션', '지구에서의 싸움을 종식시킬 진정한 최후의 결전을 위해, 지난 전쟁에서 활약했던 영웅들이 다시 한번 하늘로 향한다…'],
    ['AWACS 플라스크', '안녕, 얘들아. 이게 얼마만이야?'],
    ["와스프 1 '앨런'", '플라스크! 못 본 사이에 초짜 티를 많이 벗은 것 같은데?'],
    ['AWACS 플라스크', 'ㄴ, 나를 뭐라고 생각하는거야?'],
    ["와스프 1 '앨런'", '저혈당증을 앓는 초짜 작전통제관?'],
    ['AWACS 플라스크', '윽…'],
    ["와스프 3 '호킨스'", '그래서, 이번 작전은 뭘 하는거야?'],
    ["와스프 2 '정현'", '내가 설명해줄게, 호킨스.'],
    ["와스프 2 '정현'", '우리 작전은, 옛 PTO의 7번 훈련소 근처에서 나타난 적의 실험기를 격추하는거야.'],
    ["와스프 1 '앨런'", '추억돋는 작전 구역이군.'],
    ["와스프 2 '정현'", '정보국이 얻은 정보에 따르면, 형식번호는 ADFX-02. 코드네임은 모르간이야.'],
    ["와스프 2 '정현'", '정확한 정보는 알 수 없지만, 전술 레이저 시스템과 다목적 산탄 미사일을 탑재하고 있다고 해.'],
    ["와스프 2 '정현'", '적은 한 기 뿐이지만, 아마 그 힘은 비행단 하나와 맞먹을거야…'],
    ["와스프 1 '앨런'", '우리 와스프 편대에게 걸맞는 상대로군.'],
    ["와스프 1 '앨런'", '좋아, 친구들. 이 싸움을 끝내러 가보자고.'],
  ],
  ingame: {
    // 인트로 컷신 Cut 1 (순항) 동안 재생 — 대사가 끝날 때까지 컷신이 대기한다 (stepAdfx02IntroCutscene)
    cutBanter: [
      ["와스프 1 '앨런'", '자, 친구들. 우리 정현이 중대발표를 하나 한다는데.'],
      ["와스프 2 '정현'", 'ㅇ, 앨런…지금은 작전중인데…'],
      ["와스프 1 '앨런'", '친구. 원래 중요한 이야기는 작전 직전에 해야한다고. 못 돌아올수도 있으니까.'],
      ["와스프 2 '정현'", '으음…사실…이번 작전이 끝나고 나면, 결혼하려고 생각중이거든.'],
      ["와스프 3 '호킨스'", '뭐어!?'],
      ["와스프 1 '앨런'", '그리고 그 상대가, 다른 누구도 아니고 플라스크라는데?'],
      ['AWACS 플라스크', '야! 그건 어떻게 알아낸건데!'],
      ["와스프 1 '앨런'", '전쟁 끝나고 나서 둘이 분위기가 묘하다 했지.'],
      ["와스프 2 '정현'", '으응, 착륙하고 나서 청혼하려고 꽃다발이랑 반지도 사뒀거든…'],
      ['AWACS 플라스크', '윽, 그런 쓸데없는 건 언제 산거야…'],
      ["와스프 2 '정현'", '이 전투가 끝나고 나면, 조종간에서 손을 떼고 평화롭게 살고싶어.'],
      ["와스프 2 '정현'", '그러니까 반드시 이기고 돌아갈거야.'],
    ],
    // 인트로 컷신 Cut 2 (TLS 기습) 동안 재생
    cutLaser: [
      ['AWACS 플라스크', 'ㅇ, 에너지 반응 감지! 적기야!'],
      ["와스프 2 '정현'", '으, 으아악!'],
      ["와스프 1 '앨런'", '정현!'],
      ["와스프 2 '정현'", 'ㄴ, 난 괜찮아. 저게 그 전술 레이저 시스템…'],
      ['AWACS 플라스크', '으악! [잡음] 난 안 괜찮… [잡음]'],
      ["와스프 2 '정현'", '플라스크…?'],
      ['AWACS 플라스크', '그 뭔지 모를 빔에…[잡음]…당했어! 레이…[잡음]…가 날아가고 기체가 실속…[잡음]'],
      ["와스프 2 '정현'", '플라스크! 플라스크!!!'],
      ["와스프 1 '앨런'", '빌어먹을, 저 야비한 녀석이 AWACS를 먼저…!'],
    ],
    // 컷신 종료 직후 (1페이즈: TLS 레이저)
    start: [
      ['UNKNOWN', '이런 상황을 예상했지만…내 도움이 필요하지 않았으면 했는데.'],
      ["와스프 3 '호킨스'", '누구야? 아군 채널인데…'],
      ['AWACS 이글 아이', '이쪽은 이글 아이. IAF 전략사령부 소속의 작전통제관이다. 그리고 아까 추락한 녀석의 선배지.'],
      ['AWACS 이글 아이', '위협적인 장거리 무기에 대비해 이번 작전에는 두 기의 AWACS가 투입됐거든.'],
      ['AWACS 이글 아이', '플라스크를 잃은 게 큰 상처가 되었겠지만, 여기서 주저앉으면 녀석에게 면목이 없잖나.'],
      ["와스프 2 '정현'", '…네. 잘 부탁드립니다…'],
      ["와스프 1 '앨런'", '그래, 저기에 어떤 개자식이 타고있는지나 한 번 보자고.'],
      ['래리 해링턴', '…역시 그 무른 성격은 여전하군, 박정현.'],
      ["와스프 1 '앨런'", '…교관님?'],
      ['래리 해링턴', '앨런. 오랜만이다. 하늘에서는 처음이겠군.'],
      ["와스프 1 '앨런'", '해링턴 중장님, 빌어쳐먹을. 왜 당신입니까!'],
      ['래리 해링턴', '난 지난 전쟁의 더러운 진실과 마주했다. 너희들은 아직도 모르겠지.'],
      ['래리 해링턴', '전쟁을 시작한 것은 ESF가 아니었다. 바로 우리, PTO였지.'],
      ["와스프 3 '호킨스'", '그게…무슨…'],
      ['래리 해링턴', '모두 거짓 위에 세워진 것이었다. 조약전쟁도, 지구 통합 정부도 말이야.'],
      ['래리 해링턴', '난 이 모든 거짓을 영으로 되돌리겠다.'],
      ['래리 해링턴', '줄루, 에코, 로미오, 오스카.'],
      // 4번째 요소 'v4Launch' = 이 대사가 끝날 즈음 V4 발사 컷신 시작 (stepMission13)
      ['래리 해링턴', '…It\'s Time.', null, 'v4Launch'],
    ],
    // V4 발사 컷신(약 24초) 재생 중 출력되는 대사
    v4Launch: [
      ['AWACS 이글 아이', '레이더에 고속 비행체 확인! V4 미사일이다!'],
      ["와스프 2 '정현'", 'ESF가 실험하던 그 핵융합 미사일!?'],
      ['AWACS 이글 아이', '모르간이 V4를 원격 관제하고 있어. 저 녀석을 격추해야 해!'],
    ],
    // 2페이즈 돌입 (HP 65% 이하): MPBM 사용 ~ 스트레이 합류
    phase2_mpbm: [
      ['래리 해링턴', '아직도 저항하는거냐. 쓸데없는 짓을.'],
      ['AWACS 이글 아이', '조심해! 산탄 미사일이야!'],
      ["와스프 3 '호킨스'", '으애액! 저게 무슨 산탄이야! 그냥 초대형 폭발이잖아!'],
      ['래리 해링턴', '앨런. 우리 모두 잘못된 전쟁에서 희생당했다.'],
      ['래리 해링턴', '하지만 너에게 나를 막을 자격은 없을텐데.'],
      ["와스프 1 '앨런'", '드디어 노망이 나셨나봅니다, 교관님.'],
      ["와스프 1 '앨런'", '지금 당신이 무슨 짓을 하고있는지 알기나 합니까? 이 미친짓이 PTO나 ESF랑 다를게 뭐냐고요!'],
      ['래리 해링턴', '나에게는 대의가 있다, 앨런. 이 모든 것을 되돌리는거지.'],
      ['래리 해링턴', '하지만 너는 뭘 위해 싸웠나? 뭘 위해 싸우고 있나?'],
      ['래리 해링턴', '힘을 얻기 위해 싸웠나?'],
      ['래리 해링턴', '아니면 네가 긍지에 가득차있다고 믿기 위해 싸웠나?'],
      ['래리 해링턴', '그것도 아니라면, 그저 군인이라서, 전황을 읽고 뒤집기 위해 싸웠나?'],
      ["와스프 1 '앨런'", '…이런 제기랄…'],
      ["와스프 2 '정현'", '우리는…'],
      ['AWACS 이글 아이', '항적 포착. 7시 방향에서 오고있다. 피아 구분은 안 되는데.'],
      ["와스프 3 '호킨스'", '잠깐, 기체가 보여! 미익에 그려진 저 나침반…저건…!'],
      ["와스프 2 '정현'", '스트레이…?'],
      ['래리 해링턴', '…나타났나, 나침반.'],
      ['래리 해링턴', '네가 처음 날아오른 날 훈련소에 떨어진 폭탄… 그건 기습이 아니었다. 우리가 먼저 적 훈련소를 공습했고, 역으로 밀려난 거였지.'],
      ['래리 해링턴', '하지만 달라지는 건 없다. 고작 한 명이 더 늘어난 것 만으로는…'],
      ["와스프 1 '앨런'", '그런 말 하는 녀석들은 스트레이한테 다 죽은거 아십니까?'],
      ['래리 해링턴', '…'],
      ["와스프 1 '앨런'", '뭘 위해 싸우냐고 했었죠, 교관님.'],
      ["와스프 1 '앨런'", '네. PTO가 전쟁을 시작했고, 저희는 그 밑에서 싸웠죠.'],
      ["와스프 1 '앨런'", '하지만 저희는 저희가 날고있는 하늘 아래의 사람들을 위해 싸웠습니다.'],
      ["와스프 1 '앨런'", '나침반, 스트레이가 이끄는 대로요. 이게 저희의 대답입니다.'],
      ["와스프 1 '앨런'", '자, 스트레이. 이제 가르쳐줘. 우리는 어느 방향으로 날아야 해?'],
    ],
    // 3페이즈 돌입 (HP 32% 이하): ECM 포드 작동
    phase3_ecm: [
      ["와스프 2 '정현'", '방금…미사일이 이상한 각도로 날아갔어!'],
      ['AWACS 이글 아이', 'ADFX-02에 탑재된 ECM 포드다. 미사일은 물론이고, 기체의 사통장치를 교란해서 기총도 막아내고 있어.'],
      ["와스프 3 '호킨스'", '무적은 아닐거 아니야! 약점은!?'],
      ["와스프 2 '정현'", 'ECM 포드는 내부의 공격까지 막아줄 수는 없을거야…'],
      ["와스프 2 '정현'", '전면의 공기 흡입구! 그곳을 노리면 돼!'],
      ["와스프 1 '앨런'", '그렇다면 헤드온 상황에서만 유효타를 줄 수 있겠군. 마상창시합같은데.'],
      ["와스프 1 '앨런'", '자, 스트레이. 우리를 승리로 이끌어줘, 나침반!'],
    ],
    // ADFX-02 격추 직후 (이후 대사는 outro에서 이어짐)
    bossKilled: [
      ['래리 해링턴', '큭, 크헉…!'],
    ],
  },
  outro: [
    ["와스프 1 '앨런'", '스플래시 원! V4는…'],
    ['AWACS 이글 아이', '전략사령부가 위성 정보를 보내왔다. V4는 자폭했다는군. 킬 스위치가 작동한 것 같다.'],
    ['래리 해링턴', '…하, 예전의 그 초짜들은 사라진지 오래군…'],
    ['래리 해링턴', '내가 졌다, 앨런. 그리고 스트레이.'],
    ['래리 해링턴', '눈이…오는군…[잡음]'],
    ["와스프 1 '앨런'", '휴. 드디어 이 빌어먹을 싸움이 끝났군.'],
    ["와스프 2 '정현'", '하지만, 플라스크…'],
    ["케이틀린 '플라스크' 그린벨", '뭐야, 왜 통신 켜자마자 들리는 게 내 이름인건데!'],
    ["와스프 2 '정현'", 'ㅍ, 플라스크…!'],
    ["케이틀린 '플라스크' 그린벨", '왜? 죽은 줄 알았어? 다행히 레이돔에 맞아서 불시착은 할 수 있었지.'],
    ["케이틀린 '플라스크' 그린벨", '아니, 추락해서 죽진 않았는데, 죽을 예정이야.'],
    ["와스프 2 '정현'", 'ㅇ, 왜 그래!? 위험한 상황이야!?'],
    ["케이틀린 '플라스크' 그린벨", '여기에 있는 게 위성전화랑 무가당 비상식량밖에 없으니까!'],
    ["케이틀린 '플라스크' 그린벨", '빨리 나 좀 구해줘. 이왕이면 주스도 들고와!'],
    ["와스프 2 '정현'", '백 병이든 천 병이든 사줄게!!'],
    ["케이틀린 '플라스크' 그린벨", 'ㅇ, 아니 그 정도 까지는…'],
  ],
  // SP 엔딩 (파이널 미션 클리어 후 디브리핑 → 엔딩 → 크레딧 순으로 이어서 재생)
  ending: [
    ['앨런 터너', '…그래, 이렇게 모든 일이 끝났네, 스트레이.'],
    ['앨런 터너', '넌 다시 어딘가를 향해 떠나가겠지. 너는 나침반이니까.'],
    ['앨런 터너', '하지만, 친구. 나는 너와 나란히 하늘을 날았던 그 날들을 절대 잊지 못할거야.'],
    ['나래이션', '2043년 1월 1일.'],
    ['나래이션', 'NSF의 마지막 병기인 ADFX-02 모르간이 격추됨으로서, 오랫동안 이어진 ESF의 전쟁은 진정으로 끝을 맞이한다.'],
    ['나래이션', '지구 통합 정부는 지구상의 모든 분쟁이 종식되었음을 공표하며, 인류가 더 넓은 세계로 나아가는 개척의 시대를 선언한다.'],
    ['나래이션', "한편. 지구 대기권에서 벌어진 마지막 공중전에서 활약한 에이스들. 특히 '나침반' 스트레이의 이야기는, 계속해서 전해지고 있었다."],
    ['나래이션', '그렇게 시간이 흐르고…'],
    ['나래이션', '시각: 오후 3시 20분. 종전 기념 행사.'],
    ['앨런 터너', '아직도 그 때의 싸움을 잊을 수 없습니다. 나침반과 함께 구름 위를 누비던 그 순간 말이죠.'],
    ['앨런 터너', '누군가는 무용담처럼, 누군가는 자랑처럼 듣겠지만, 저에게는 추억 같습니다.'],
    ['앨런 터너', '그 친구도 꼭 이 방송을 보고있으면 좋겠군요. 제가 알 수는 없지만, 그래도 한 마디 남기겠습니다.'],
    ['앨런 터너', '이봐, 친구. 살아있어?'],
    ['앨런 터너', '하하, 그래. 고마워, 친구. 나도 네가 보고싶어.'],
  ],
};

// ==================== SP 엔딩 크레딧 ====================
// 항목 형식: [좌측, 우측] → "좌측  ·  우측"로 표시. 문자열 하나면 그대로 표시.
const SP_ENDING_CREDITS = {
  heads: [
    ['타이틀', 'The Unsung Aces: Bird of War'],
    ['크레딧', 'Studio ACT&FINDER Presents'],
    ['크레딧', 'Original Story by Arosaegim-Hinew'],
  ],
  staff: [
    ['개발 총괄', '슈퍼 개발진'],
    ['게임 기획', '하이뉴'],
    ['시스템 디자인', '페이블'],
    ['레벨 디자인', '아르곤'],
    ['스테이지 디자인', '네온'],
    ['밸런스 총괄', '수소'],
    ['코어 프로그래밍', '하나오카 유즈'],
    ['전투 프로그래밍', 'FT-117A 나이트 호크'],
    ['공기 역학, 물리 엔진', 'S-072 블랙 버드'],
    ['테크트리 디자인', 'S-002 드래곤 레이디'],
    ['UI/UX 디자인', 'FT-032X 머스탱'],
    ['시스템 최적화', '텐도 아리스'],
    ['테스트, QA', '텐도 케이'],
    ['아트 디렉팅', '사이바 미도리'],
    ['기체 모델링', 'FT-015E 스트라이크 이글'],
    ['배경/타일셋 제작', '시라오 에리'],
    ['애니메이팅', '히메키 메루'],
    ['이펙트 작업', '코누리 마키'],
    ['SFX 제작', '오토세 코타마'],
    ['사운드 믹싱', '후치가미 코토네'],
    ['음악 총괄', '록 포메이션'],
  ],
  castHead: '출연',
  cast: [
    ['앨런 터너', '앨런 터너 역'],
    ['래리 해링턴', '래리 해링턴 역'],
    ['제니 호킨스', '제니 호킨스 역'],
    ['박정현', '박정현 역'],
    ['에리카 롬멜', '에리카 롬멜 역'],
    ['이타노 레이', '이타노 레이 역'],
    ['케이틀린 그린벨', '플라스크 역'],
    ['로버트 반 데르소', '로버트 반 데르소 역'],
    ['검은 양복', '미하이 폴크 역'],
    ['유리 칼리모프', '유리 칼리모프 역'],
    ['하야세 히카리', '하야세 히카리 역'],
    ['아돌프 헤클러', '아돌프 헤클러 역'],
    ['폴 워커', '폴 워커 역'],
    ['마티아스 토레스', '함장 에이해브 역'],
    ['루이스 바르바에리', '핍 역'],
    ['박민철', '스텁 역'],
    ['윌리엄', '윌리엄 오버슈타인 역'],
    ['조수호', '조수호 상사 역'],
    ['나카무라 히로시', '나카무라 병장 역'],
    ['스핔이', '그레이 역'],
    ['캄프페 캠벨', '캄프페 대령 역'],
    ['베리아 비아젬스키', '베리아 사령관 역'],
    ['돈키호테 데 라만차', '알론소 사령관 역'],
    ['AWACS-004 나이트워치', 'AWACS 나이트워치 역'],
    ['딜러', 'AWACS 딜러 역'],
    ['롱 캐스터', 'AWACS 롱 캐스터 역'],
    ['오쿠소라 아야네', 'AWACS 아야네 역'],
    ['M16A1', 'AWACS 벨루가 역'],
    ['아테나 브라이언', 'AWACS 아테나 역'],
    ['레이첼 데이비스', 'AWACS 오미크론 역'],
    ['이글 아이', 'AWACS 이글 아이 역'],
    ['이타가키 카노에', '적 파일럿 역'],
    ['키릴 로만', '키릴 소위 역'],
    ['슈왈코프 미트로비치', '스바로그 편대장 역'],
    ['안톤 마트코바치', '스바로그 2 역'],
    ['크리스 베크렐', 'PTO 지상군 역'],
    ['산티아고 에스파르자', 'PTO 지상군 지휘관 역'],
    ['레이젤 개럿', 'PTO 전차장 역'],
    ['미하일 스토너', 'PTO 전차병 역'],
    ['왓츠 스털링', 'PTO 지상군 장교 역'],
    ['김근육', 'ESF 지상군 역'],
    ['눈물의 요정', 'ESF 지상군 지휘관 역'],
    ['탈모탄 조', 'ESF 방공포병 역'],
    ['수박아재', 'ESF 전차병 역'],
    ['강력한', 'ESF 지휘관 역'],
    ['빈약한', 'ESF 병사 역'],
    ['1q2w3e4r! 상병', 'PTO TACCOM, ESF TACCOM 역'],
    ['브레조비치 크루거', '광익 1호 역'],
    ['그리폰 라이온즈', '광익 2호 역'],
    ['지휘관', '광익 3호 역'],
    ['MBT-001 에이브람스', '에이브람스 중위 역'],
    ['다니엘 레커', '툼스톤 액추얼 역'],
    ['클레이튼 파코우스키', '툼스톤 4 역'],
    ['킴볼 그레이브즈', '툼스톤 3 역'],
    ['헨리 블랙번', 'JTAC 허니뱃저 역'],
    ['MBT-001G 레오파르트', '파우스트 2-1 역'],
    ['기가-차드', '파우스트 2-1 포수 역'],
    ['메피스토펠레스', '파우스트 2-2 역'],
    ['루돌 폰 슈트로하임', '요제프 괴링 역'],
    ['존 헬다이버', '리틀 구스 원 역'],
    ['FT-035 라이트닝', '나이트 2, 나이트 3 역'],
    ['FT-022 랩터', '나이트 4 역'],
    ['FT-101 부두', '나이트 5 역'],
    ['CH-060 블랙 호크', '나이트 2 역'],
    ['FT-021K 보라매', '나이트 3 역'],
    ['FT-015K 슬램 이글', '나이트 4 역'],
    ['기리시 토프락', "텐그리 1 '칸' 역"],
    ['짐 레이너', "텐그리 2 '신풍' 역"],
    ['타이커스 핀들레이', "텐그리 3 '신수' 역"],
    ['로리 스완', "텐그리 4 '맹염' 역"],
    ['이곤 스텟먼', "텐그리 5 '천마' 역"],
    ['막시무스 릴리', '오딘 1 역'],
    ['FT-018EFA 슈퍼 호넷', 'ESFS 스푸트니크 함장 역'],
    ['AWACS-002 호크 아이', 'ESFS 스푸트니크 사통장 역'],
    ['FT-018A 호넷', 'ESFS 캅카스 함장 역'],
    ['CH-046 시나이트', 'ESFS 캅카스 부장 역'],
    ['AH-001Z 바이퍼', 'ESFS 캅카스 무장장 역'],
    ['CG-002 그레이 하운드', 'PTOS 엔터프라이즈 보급장'],
    ['코모리 스미카', 'PTO 해군 수병 역'],
    ['타치바나 히카리', 'ESFS 알타이 함장 역'],
    ['타치바나 노조미', 'ESFS 보스토크 함장 역'],
    ['부르구드 나란바야르', 'ESFS 보르테 치노 함장 역'],
    ['우츠미 아오바', 'ESFS 보르테 치노 기관장 역'],
    ['리쿠하치마 아루', '벨리알 1 역'],
    ['아사기 무츠키', '벨리알 2 역'],
    ['오니카타 카요코', '벨리알 3 역'],
    ['이구사 하루카', '벨리알 4 역'],
    ['영춘식', '군수공장 노동자 역'],
    ['안드레이 바르코프', '콘스탄틴 2 역'],
    ['주코프 바르코프', '콘스탄틴 5 역'],
    ['울트라 마린', '커미사르 1 역'],
    ['카밀 튜이', '달 11 역'],
    ['카가미 치히로', '베리타스 1 역'],
    ['오토세 코타마', '베리타스 2 역'],
    ['오마가리 하레', '베리타스 3 역'],
    ['코누리 마키', '베리타스 4 역'],
    ['네게브', '그리폰 1 역'],
    ['갈릴', '그리폰 2 역'],
    ['마이크로 우지', '그리폰 3 역'],
    ['TAR-21', '그리폰 4 역'],
    ['제리코', '그리폰 5 역'],
    ['릴리바이스', '페이블 1 역'],
    ['레드 후드', '페이블 2 역'],
    ['라푼젤', '페이블 3 역'],
    ['스노우 화이트', '페이블 4 역'],
    ['김민준', 'UEG 민간 통신 역'],
    ['탈리스만', '가루다 1 역'],
    ['마커스 램퍼트', '가루다 2 역'],
    ['렉스', '조커 1 역'],
    ['알링턴 벡스터', '조커 2 역'],
    ['타샤 세베르스카야', '조커 3 역'],
    ['윌리엄 코스터', '조커 4 역'],
    '길 잃은 영혼 1 장 코브 역',
    ['트리거', '스트라이더 1 역'],
    ['카운트', '스트라이더 2 역'],
    ['예거', '스트라이더 3 역'],
    ['후셴', '스트라이더 4 역'],
    ['미하이 A. 실라지', '솔 1 역'],
    ['타카나시 호시노', '웨일 1 역'],
    ['이자요이 노노미', '웨일 2 역'],
    ['스나오오카미 시로코', '웨일 3 역'],
    ['쿠로미 세리카', '웨일 4 역'],
    ['쿠치나시 유메', 'IAFS 아비도스 함장 역'],
    ['키리후지 나기사', 'IAFS 트리니티 함장'],
    ['유리조노 세이아', 'IAFS 트리니티 통신병 역'],
    ['하야세 유우카', 'IAFS 밀레니엄 함장 역'],
    ['우시오 노아', 'IAFS 밀레니엄 음탐장 역'],
    ['쿠로사키 코유키', 'IAFS 밀레니엄 무장장 역'],
    ['하누마 마코토', 'IAFS 게헨나 함장 역'],
    ['히노미야 치아키', 'IAFS 게헨나 통신병 역'],
    ['쿄고쿠 사츠키', 'IAFS 게헨나 전탐장 역'],
    ['나츠메 이로하', 'IAFS 게헨나 부장 역'],
    ['스타벅', '알리콘 부장 역'],
    ['시라이시 우타하', '알리콘 기관장 역'],
    ['토요미 코토리', '알리콘 무장장 역'],
    ['스타 스크림', '유니콘 2-3 역'],
    ['모리유키 아키호', 'IAF 의무병 역'],
    ['나르시스', '육상전함 부장 역'],
    ['타레우스', '육상전함 기관장 역'],
    ['니토', '육상전함 승조원 역'],
    ['몰리도 포거트', '스파이더 1 역'],
    ['멘도 마틴', '베이커리 1 역'],
    ['제퓨티', '베이커리 2 역'],
    ['칼 마인드필', '베이커리 3 역'],
    ['제본 스털링', '베이커리 4 역'],
    ['니키 안나', 'NSF 엔지니어 역'],
    ['니키 에리나', 'NSF 병사 역'],
    ['후루하타 라나', 'NSF 오퍼레이터 역'],
    ['올레그 카를린', '웨어울프 1 역'],
    ['슈가', '웨어울프 2 역'],
    ['박유현', '슈퍼노바 1 역'],
    ['김서진', '슈퍼노바 2 역'],
    ['안유정', '슈퍼노바 3 역'],
    ['엔필드 리버터', '슈퍼노바 4 역'],
    ['초월체', '인섹트 1 역'],
    ['사라 케리건', '인섹트 2 역'],
    ['다고스', '인섹트 3 역'],
    ['자스', '인섹트 4 역'],
  ],
  thanksHead: 'Special Thanks',
  thanks: [
    '구글 Gemini',
    '라이센스는 안 받았지만 대다수의 방위산업체들',
    '대전대신고등학교',
    'and You',
  ],
  messages: [
    'Thank you for playing, and…',
    'Peace forever',
  ],
};

// 크레딧을 타이틀 카드(검은 화면 중앙 표시) 대사 배열로 변환. 한 장당 최대 rowsPerCard 줄.
function buildSpEndingCreditLines() {
  const C = SP_ENDING_CREDITS;
  const rowsPerCard = 8;
  const fmt = (it) => (Array.isArray(it) ? `${it[0]}  ·  ${it[1]}` : String(it));
  const out = [];
  for (const [spk, tx] of C.heads) out.push([spk, tx]);
  for (let i = 0; i < C.staff.length; i += rowsPerCard) {
    out.push(['크레딧', C.staff.slice(i, i + rowsPerCard).map(fmt).join('\n')]);
  }
  for (let i = 0; i < C.cast.length; i += rowsPerCard) {
    const head = i === 0 ? [C.castHead] : [];
    out.push(['크레딧', head.concat(C.cast.slice(i, i + rowsPerCard).map(fmt)).join('\n')]);
  }
  out.push(['크레딧', [C.thanksHead].concat(C.thanks).join('\n')]);
  C.messages.forEach((m, i) => out.push([i === C.messages.length - 1 ? '타이틀' : '크레딧', m]));
  return out;
}

ENEMY_ENCYCLOPEDIA[13] = [
  {
    clearKey: 'm13',
    name: 'ADFX-02 Morgan — 래리 해링턴',
    unit: 'NSF 최종 병기 / V4 핵융합 미사일 원격 관제 실험기',
    modelKey: 'adfx02',
    col: [218, 222, 228],
    scale: [1, 1, 1],
    specs: '탑승 기체: ADFX-02 Morgan  |  내구도: 480  |  3페이즈 무장: TLS → MPBM(무유도 광역로켓) → ECM 포드(후방 미사일 유도 이탈 & 정면 헤드온 결투)',
    lines: [
      '구 PTO 7번 비행 훈련소 인근에 나타나 AWACS를 먼저 노린 NSF의 최종 병기. 전진익 만능 실험기에 탑승한 래리 해링턴이 V4 핵융합 미사일을 원격 관제한다.',
      '1페이즈에서는 기수를 크게 휘두르며 전술 레이저(TLS)로 하늘을 베고, 2페이즈에서는 유도 없이 고속 로켓처럼 날아가 반경 340미터의 거대 화염폭풍을 일으키는 다목적 산탄 미사일(MPBM)로 공역을 불태운다.',
      '마지막 3페이즈에서는 ECM 포드를 전개해, 후방과 측면에서 날아드는 레이더·적외선(IR) 미사일의 유도를 어긋나게 해 기체 옆으로 흘려보낸다. 락온은 가능하지만 미사일이 맞지 않으므로 플레이어에게 집요하게 정면 대결(Head-on Jousting)을 강요한다. 약점은 전면 공기 흡입구뿐이며, 후방·측면에서는 기총 피해가 85%, 레일건과 TLS 피해가 99% 감쇄된다.'
    ],
    weapons: [
      {
        slot: 'TRINITY',
        label: '1페이즈 TLS 스위핑 · 2페이즈 MPBM 로켓 산탄 · 3페이즈 ECM 포드 정면 결투',
        title: 'ADFX-02 3페이즈 전술 무장 체계',
        sub: '체력 구간별 무장 전환 및 3페이즈 후방·측면 미사일 유도 이탈',
        lines: [
          '1페이즈의 TLS는 정밀도가 아주 높지 않으나 큰 호를 그리며 휩쓸기 때문에 배럴롤이나 수직 루프로 빔의 회전 평면을 벗어나야 한다.',
          '2페이즈의 MPBM은 근접신관과 피해 범위가 매우 크므로 로켓의 직진 축선에서 빠르게 이탈해야 하며, 3페이즈에서는 후방 추격 대신 마주 보고 교차하는 정면 각도(±32°)에서 기총과 미사일을 꽂아 넣어야 한다.'
        ]
      }
    ]
  }
];

const SPEED_AGILITY_PROFILE = {
  // [1] 저속·고받음각 특화
  a10:       { band: 'LOW',  label: '저속 선회 특화', optKt: 275, bandHalfKt: 75,  peakMul: 1.24, lowFloor: 0.96, highFloor: 0.68, dragRelief: 0.16 },
  su25sm3:   { band: 'LOW',  label: '저속 근접지원 선회 특화', optKt: 295, bandHalfKt: 80,  peakMul: 1.22, lowFloor: 0.95, highFloor: 0.70, dragRelief: 0.15 },
  ac130:     { band: 'LOW',  label: '저속 선회 특화', optKt: 240, bandHalfKt: 65,  peakMul: 1.15, lowFloor: 0.95, highFloor: 0.72, dragRelief: 0.12 },
  f18:       { band: 'LOW',  label: '저속·고받음각 특화', optKt: 335, bandHalfKt: 85,  peakMul: 1.24, lowFloor: 0.96, highFloor: 0.78, dragRelief: 0.15 },
  f18c:      { band: 'LOW',  label: '저속·고받음각 특화', optKt: 330, bandHalfKt: 85,  peakMul: 1.25, lowFloor: 0.96, highFloor: 0.80, dragRelief: 0.15 },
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
  tu160m2:   { band: 'HIGH', label: '고고도 마하2 초음속 대시 특화', optKt: 580, bandHalfKt: 130, peakMul: 1.16, lowFloor: 0.68, highFloor: 0.96, dragRelief: 0.14 },
  mig31:     { band: 'HIGH', label: '초고속 요격 기동 특화', optKt: 580, bandHalfKt: 135, peakMul: 1.20, lowFloor: 0.66, highFloor: 0.98, dragRelief: 0.14 },
  mig31k:    { band: 'HIGH', label: '초고속 타격 기동 특화', optKt: 590, bandHalfKt: 135, peakMul: 1.18, lowFloor: 0.65, highFloor: 0.98, dragRelief: 0.14 },
  tu22:      { band: 'HIGH', label: '고속 순항폭격 특화', optKt: 540, bandHalfKt: 120, peakMul: 1.14, lowFloor: 0.68, highFloor: 0.92, dragRelief: 0.10 },
};

function getSpeedAgilitySpec(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  return (k && SPEED_AGILITY_PROFILE[k]) || SPEED_AGILITY_PROFILE.f16;
}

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
  ['나래이션', '2042년, 세계가 태평양 조약기구와 유라시아 합중국 연맹으로 갈라서 지구상에서의 마지막 정규전을 벌인 이후'],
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

(function applyAm1ToAm3Scripts() {
  if (typeof SP_MISSION_META !== 'undefined') {
    SP_MISSION_META[7]  = { code: 'SP1', eraTag: 'AFTER WAR',  eraKor: '전후 애프터 미션', full: 'AFTER MISSION 1', kor: '애프터 미션 1 (전후)', heroCallsign: "나이트 3 '보라매'", heroUnit: 'IAF 파견 나이트 편대' };
    SP_MISSION_META[8]  = { code: 'SP2', eraTag: 'AFTER WAR',  eraKor: '전후 애프터 미션', full: 'AFTER MISSION 2', kor: '애프터 미션 2 (전후)', heroCallsign: "웨일 1 '호시노'", heroUnit: 'IAF 해군 웨일 편대' };
    SP_MISSION_META[9]  = { code: 'SP3', eraTag: 'AFTER WAR',  eraKor: '전후 애프터 미션', full: 'AFTER MISSION 3', kor: '애프터 미션 3 (전후)', heroCallsign: "안티레인 1 '루니샤'", heroUnit: 'IAF 안티레인 편대' };
    SP_MISSION_META[10] = { code: 'SP4', eraTag: 'AFTER WAR',  eraKor: '전후 애프터 미션', full: 'AFTER MISSION 4', kor: '애프터 미션 4 (전후)', heroCallsign: "베이커리 1 '멘도'", heroUnit: 'IAF 베이커리 편대' };
    SP_MISSION_META[12] = { code: 'SP5', eraTag: 'AFTER WAR',  eraKor: '전후 애프터 미션', full: 'AFTER MISSION 5', kor: '애프터 미션 5 (전후)', heroCallsign: "슈퍼노바 1 '유현'", heroUnit: 'IAF 슈퍼노바 편대' };
    SP_MISSION_META[13] = { code: 'SP6', eraTag: 'FINAL',      eraKor: '최종 결전',        full: 'FINAL MISSION',   kor: '파이널 미션',           heroCallsign: '스트레이', heroUnit: 'IAF 와스프 편대 / 스트레이' };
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
        ["베리타스 2 '코타마'", '저 포의 목표는 리마예요! 7천 킬로 밖인데도 닿아요!', 3.8],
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
    localStorage.removeItem('fs_training_clears_v1');
    localStorage.removeItem('ua_custom_pylons_v1');
    localStorage.removeItem('ua_gun_belts_v1');
    localStorage.removeItem('fs_realism_mods_v1');
    localStorage.removeItem('fs_mp_battlepass_v1');
    localStorage.removeItem('fs_fuel_pct_v1');
    localStorage.removeItem('fs_awacs_stats_v1');
  } catch (e) {}
  if (typeof TRAINING_CLEARS !== 'undefined') {
    for (const k in TRAINING_CLEARS) delete TRAINING_CLEARS[k];
  }
  if (typeof clearCustomPylonOverrides === 'function') clearCustomPylonOverrides();
  if (typeof bpResetProgress === 'function') bpResetProgress();
  if (typeof resetTechTree === 'function') resetTechTree(typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled);
  if (typeof resetWingmanSlots === 'function') resetWingmanSlots();
  if (typeof clearPersistedCheckpoint === 'function') clearPersistedCheckpoint();
}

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
  } else if (m === 13) {
    // 파이널 미션(무한히 푸른 하늘): 14:25 시작, 쾌청 (엔딩 직전 "눈이…오는군" 대사와 대비)
    clockMin = 14 * 60 + 25;
    weather = 'CLEAR';
  } else {
    // SP 미션들(7, 8, 9, 10, 12) 및 기타: 전부 랜덤 시각 및 랜덤 날씨 + 실시간 가속(현실 1분 = 인게임 30분)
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

WPN.r77_1 = {
  name: 'R-77-1', seek: 'ARH', guid: 'APN',
  massKg: 190, dryMassKg: 132, propMassKg: 58, lengthM: 3.71, diaM: 0.20,
  thrustN: 17500, burn: 8.2, gmax: 44, turn: 34, life: 85, minMach: 0.80,
  cdSub: 0.27, cdTrans: 0.68, cdSup: 0.28, turnLoss: 0.0032,
  fov: 25, gimbal: 34, pit: 7500, lb: 419, chaffMul: 0.58,
};

WPN.r77m = {
  name: 'R-77M', seek: 'ARH', guid: 'APN',
  massKg: 190, dryMassKg: 118, propMassKg: 72, lengthM: 3.71, diaM: 0.20,
  dualPulse: { p1Dur: 5.0, p1Thrust: 22500, p1PropKg: 44, p2Dur: 4.0, p2Thrust: 16000, p2PropKg: 28, reigniteMach: 1.2, reigniteDist: 15000, minCoastT: 1.5 },
  thrustN: 22500, burn: 9.0, gmax: 45, turn: 35, life: 105, minMach: 0.80,
  cdSub: 0.23, cdTrans: 0.47, cdSup: 0.25, turnLoss: 0.0028,
  fov: 25, gimbal: 35, pit: 10000, lb: 419, chaffMul: 0.40,
  linkGuide: true, launchRange: 105000,
  loft: { bands: [[28000, 0], [50000, 56000 * FT_M], [Infinity, 64000 * FT_M]], lead: 10000, climbT: 5.0 },
};

WPN.iris_t = {
  name: 'IRIS-T', seek: 'IR', guid: 'APN',
  massKg: 87.4, dryMassKg: 58.4, propMassKg: 29, lengthM: 2.94, diaM: 0.127,
  thrustN: 2900 * LBF, burn: 6.0, gmax: 80, aeroGmax: 36, turn: 52, aeroTurn: 52, tvc: true, life: 30, minMach: 0.58,
  cdSub: 0.27, cdTrans: 0.53, cdSup: 0.31, turnLoss: 0.0038,
  fov: 50, hmdConeDeg: 90, turnL: 160, boostT: 3.1, lb: 193,
  loalRange: 18000, loalSeekerRange: 9000, iirFullT: 2.9,
  irccm: { type: 'IIR', fullLockT: 2.9, flareMul: 0.74, preFlareConeDeg: 1.9 },
};

WPN.pl15 = {
  name: 'PL-15', seek: 'ARH', guid: 'APN',
  massKg: 210, dryMassKg: 126, propMassKg: 84, lengthM: 4.0, diaM: 0.203,
  dualPulse: { p1Dur: 5.5, p1Thrust: 27000, p1PropKg: 54, p2Dur: 4.5, p2Thrust: 19500, p2PropKg: 30, reigniteMach: 1.2, reigniteDist: 15000, minCoastT: 1.5 },
  thrustN: 27000, burn: 10.0,
  gmax: 38, turn: 28, life: 130, minMach: 0.85,
  cdSub: 0.21, cdTrans: 0.44, cdSup: 0.23, turnLoss: 0.0026,
  fov: 25, gimbal: 34, pit: 11000, lb: 463, chaffMul: 0.36,
  linkGuide: true, launchRange: 115000,
  loft: { bands: [[28000, 0], [55000, 58000 * FT_M], [Infinity, 66000 * FT_M]], lead: 11000, climbT: 5.5 },
};

WPN.pl10 = {
  name: 'PL-10', seek: 'IR', guid: 'APN',
  massKg: 105, dryMassKg: 71, propMassKg: 34, lengthM: 3.0, diaM: 0.16,
  thrustN: 3050 * LBF, burn: 6.4, gmax: 78, aeroGmax: 34, turn: 50, aeroTurn: 50, tvc: true, life: 32, minMach: 0.58,
  cdSub: 0.27, cdTrans: 0.54, cdSup: 0.31, turnLoss: 0.0038,
  fov: 48, hmdConeDeg: 85, turnL: 155, boostT: 3.1, lb: 231,
  loalRange: 17000, loalSeekerRange: 8500, iirFullT: 3.0,
  irccm: { type: 'IIR', fullLockT: 3.0, flareMul: 0.76, preFlareConeDeg: 2.0 },
};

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
// Su-25TM 의 적외선 재머. 성능은 게임상 기존 값 그대로, 명칭만 기체에 맞춘다.
const DIRCM_SUKHOGRUZ = Object.assign({}, DIRCM_VITEBSK, { name: 'Sukhogruz IR 재머' });

const TOWED_DECOY_ALE50 = { name: 'AN/ALE-50', cableLen: 120, duration: 45, cooldown: 25, charges: 4, range: 2500, interceptChance: 0.88 };

const TOWED_DECOY_ALE50_F18 = { name: 'AN/ALE-50', cableLen: 120, duration: 40, cooldown: 30, charges: 2, range: 2500, interceptChance: 0.85 };

const TOWED_DECOY_ARIEL = { name: 'Ariel', cableLen: 120, duration: 40, cooldown: 28, charges: 2, range: 2500, interceptChance: 0.85 };

if (typeof STORES !== 'undefined') {
  if (Array.isArray(STORES.internalAc)) {
    if (!STORES.internalAc.includes('j20')) STORES.internalAc.push('j20');
    if (!STORES.internalAc.includes('b1b')) STORES.internalAc.push('b1b');
    if (!STORES.internalAc.includes('tu160m2')) STORES.internalAc.push('tu160m2');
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

if (typeof NATIVE_L150_KEYS !== 'undefined') {
  NATIVE_L150_KEYS.mig29smt = true;
  NATIVE_L150_KEYS.su25sm3 = true;
}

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

AIRCRAFT.su25sm3 = {
  key: 'su25sm3', name: 'Su-25TM', desc: '중장갑 대전차 공격기 / Shkval 조준기·Vikhr x16·S-25OFM 로켓·IR 재머',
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
  maws: { range: 6500 }, dircm: true, dircm360: true, dircmSpec: DIRCM_SUKHOGRUZ,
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

const TU160M2_LOADOUTS_STD = [
  { aim120: 0, aim7: 0, aim9: 0, kh69: 12 },
  { aim120: 0, aim7: 0, aim9: 0, kh69: 6, umpk1500: 6 },
  { aim120: 0, aim7: 0, aim9: 0, ashm: 8, kh69: 4 },
  { aim120: 0, aim7: 0, aim9: 0, bomb: 'pbk500u', bombs: 12, bombArms: Array(12).fill(0.15) },
  { aim120: 0, aim7: 0, aim9: 0, bomb: 'rbk500ao', bombs: 16, bombArms: Array(16).fill(0.15) },
];

AIRCRAFT.tu160m2 = {
  key: 'tu160m2', name: 'Tu-160M2 Blackjack', desc: '4.5세대 마하2 가변익 전략폭격기 / Kh-101 12발·NK-32-02 4발',
  emptyLb: 242500, fuelLb: 295000,
  wetN: 220460 * LBF, dryN: 123440 * LBF,
  burnDry: (0.72 * 123440 / 3600) * 0.8, abMul: 3.6,
  S: 232.0, cd0: 0.0170, k: 0.044,
  clA: 0.092 * R2D, aStall: 19 * D2R, clMax: 1.72, maxAoA: 19 * D2R, fcsAoA: 17 * D2R,
  pr: 22 * D2R, rr: 52 * D2R, yr: 11 * D2R,
  fcsG: 3.5, structG: 5.5, hp: 440, gearH: 3.0,
  gun: 0, rwrDeg: 1.3,
  maws: { range: 9000 },
  hasKh101: true,
  swing: { min: 20, max: 65, rate: 7.0, presets: [20, 35, 65], cd0Max: 0.0112, clAMax: 0.048 * R2D, aStallMax: 13 * D2R, clMaxMax: 0.92, maxAoAMax: 13 * D2R, rollMul: 1.25, autoMachMin: 0.55, autoMachMax: 1.15 },
  loadouts: TU160M2_LOADOUTS_STD,
  loadouts2: TU160M2_LOADOUTS_STD,
  loadouts3: [
    { aim120: 0, aim7: 0, aim9: 0, kh69: 12 },
    { aim120: 0, aim7: 0, aim9: 0, ashm: 8, kh69: 4 },
  ],
  loadouts4: TU160M2_LOADOUTS_STD,
};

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
  THROTTLE_AIRBRAKE_PROFILE.tu160m2  = { thrUp: 0.25, thrDn: 0.28, sbIn: 0.65, sbOut: 1.10, desc: 'NK-32-02 초대형 4발 전략폭격기(압도적 추력과 묵직한 스풀 관성)' };
  THROTTLE_AIRBRAKE_PROFILE.j20      = { thrUp: 0.72, thrDn: 0.75, sbIn: 1.55, sbOut: 2.45, desc: '5세대 FADEC 쌍발(정밀 추력 제어 및 통합 공력 브레이크)' };
}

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

const _origCanEquipDropTankExpansion = canEquipDropTank;

canEquipDropTank = function(acOrKey, mission) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (k === 'b1b' || k === 'b2a' || k === 'tu160m2' || k === 'bm335') return false;
  return _origCanEquipDropTankExpansion(acOrKey, mission);
};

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

const KGGB = {
  name: 'KGGB', lb: 697, massKg: 316,
  deployT: 0.55, glideLD: 17.5, turn: 28, gmax: 4.5,
  minGlideSpd: 140, diveDist: 1750, terrainMargin: 80,
  hp: 75, hitRadius: 1.7, radius: 30, dmg: 860,
  samDetectMul: 0.72, ciwsInterceptMul: 0.78,
  minRange: 1100, maxCapRange: 65000, autoSnapConeDeg: 38, life: 280,
};

const CHEONRYONG = {
  name: '천룡 ALCM', lb: 3000, massKg: 1360, speed: 350, accel: 95, turn: 44,
  terrainMargin: 85, seaSkimAlt: 20, climbRate: 180, diveDist: 3600,
  hp: 145, hitRadius: 1.9, radius: 44, dmg: 1400, life: 440,
  weaveRange: 4400, weaveYawDeg: 28, weavePitchDeg: 20, jinkInterval: [0.19, 0.42],
  stealthCruise: true, samDetectMul: 0.42, ciwsInterceptMul: 0.48,
};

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

if (typeof RSS_PROFILE !== 'undefined') {
  // 현대 FBW 정적 불안정(RSS) 전투기 보강 (Su-24/Su-25/F-15/MiG-31/MiG-29/A-10/B-1B/Tu-22는 정적 안정 기체로 제외 유지)
  if (!RSS_PROFILE.ef2000)  RSS_PROFILE.ef2000  = { div: 2.5, pitchBoost: 1.54, damp: 3.1 };
  if (!RSS_PROFILE.j20)     RSS_PROFILE.j20     = { div: 2.3, pitchBoost: 1.48, damp: 3.3 };
  if (!RSS_PROFILE.kf21)    RSS_PROFILE.kf21    = { div: 2.1, pitchBoost: 1.45, damp: 3.4 };
  if (!RSS_PROFILE.kf21_b2) RSS_PROFILE.kf21_b2 = { div: 2.1, pitchBoost: 1.45, damp: 3.4 };
  if (!RSS_PROFILE.kf21_b3) RSS_PROFILE.kf21_b3 = { div: 2.2, pitchBoost: 1.48, damp: 3.3 };
}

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

const ENEMY_RWR_EVASION_TIERS = {
  0: { tier: 0, label: '1~2세대 RWR 미탑재 (육안 대응)', reactAddSec: 1.15, beamErrMul: 1.75, beamErrAddDeg: 11.0, wobMul: 1.50, cmErrMul: 1.65, detectDistMul: 0.35, lateNotch: true,  lateNotchDist: 900,  lateNotchProbMul: 1.15 },
  1: { tier: 1, label: '3세대 구형 아날로그 RWR',  reactAddSec: 0.65, beamErrMul: 1.45, beamErrAddDeg: 6.0, wobMul: 1.35, cmErrMul: 1.40, detectDistMul: 0.58, lateNotch: true,  lateNotchDist: 1200, lateNotchProbMul: 1.08 },
  2: { tier: 2, label: '4세대 동구 아날로그(SPO-15)', reactAddSec: 0.35, beamErrMul: 1.28, beamErrAddDeg: 3.0, wobMul: 1.20, cmErrMul: 1.22, detectDistMul: 0.78, lateNotch: true,  lateNotchDist: 1200, lateNotchProbMul: 1.00 },
  3: { tier: 3, label: '4세대 서방/초기 디지털 RWR', reactAddSec: 0.18, beamErrMul: 1.15, beamErrAddDeg: 1.5, wobMul: 1.10, cmErrMul: 1.10, detectDistMul: 0.88, lateNotch: false, lateNotchDist: 0,    lateNotchProbMul: 0.00 },
  4: { tier: 4, label: '4.5~5세대 현대 통합 EW',     reactAddSec: 0.00, beamErrMul: 1.00, beamErrAddDeg: 0.0, wobMul: 1.00, cmErrMul: 1.00, detectDistMul: 1.00, lateNotch: false, lateNotchDist: 0,    lateNotchProbMul: 0.00 },
};

const ENEMY_CODE_TO_ACKEY = {
  f86: 'f86f', hnt: 'hunter_f6', m17: 'mig17f', m19: 'mig19s',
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
  if (rwr && typeof rwr.evasionTier === 'number') {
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
