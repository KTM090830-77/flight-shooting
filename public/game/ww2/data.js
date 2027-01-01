// [ww2/data.js] 2차대전 기체 제원. 본편 AIRCRAFT 표와 별개다 (AGENTS.md 의 "2차대전 기체" 절).
// 기준값
//  Spitfire Mk Ia : 시험 비행 기록 인용값 (+6¼ lb 부스트: 해면 283mph/455km/h, 18,900ft 354mph/570km/h), 상승률 약 2,500ft/min
//  Bf 109 E-4     : Il-2 BoX 제원표 (비상 출력: 해면 477km/h, 5,000m 564km/h, 상승률 14m/s, 선회 20.5초, 실속 152~159km/h)
//  Do 17 Z-2      : 날개폭 18m, 날개면적 55m², 만재 약 8.6t, Bramo 323P 1,000PS x2, MG 15 x3, 폭탄 1,000kg
//  Bf 110 C-4     : 확인값(Wikipedia "Messerschmitt Bf 110" Bf 110 C-1 제원표): 날개폭 16.25m, 날개면적 38.4m², 공허 4,425kg, 총중량 6,028kg,
//                   최대 이륙 6,749kg, 연료 1,272L(중앙익 탱크 4개), DB 601A-1 x2 (이륙 1,050hp, 3,700m 1,100hp), 해면 475km/h, 4,000m 525km/h,
//                   6,000m 541km/h, 상승률 11m/s (총중량 6,028kg), 착륙 속도 150km/h, 무장 MG FF/M 20mm x2 (180발/문, 드럼 60발 x3, 후방 기관총수가 교체),
//                   MG 17 7.92mm x4 (1,000발/문), 후방 MG 15 7.92mm. C-4 는 C-3 에서 조종석 방탄을 강화한 형식.
//                   게임 설계값: 질량 6,700kg(최대 이륙 중량에 가깝게 잡음), 5,000m 기준 535km/h(4,000m 525 · 6,000m 541 의 보간), 지속 선회 약 25초 (Bf 109 E 21.6초 · Spitfire 17.5초보다 확실히 느리게),
//                   실속 약 155km/h, 롤률 · 조종력 한계, 엔진 출력 곡선(Bf 109 E 의 DB 601A 와 같은 값 x2), cd0 · e · clMax, 정지 추력,
//                   후방 MG 15 장탄 450발(75발 드럼 6개), 기총 좌표 · 수렴 거리 300m, 체력 · 히트박스, 방탄 보정 pilot 8.
//  Hurricane Mk I : 확인값(wwiiaircraftperformance.org 의 A&AEE 시험 기록, Merlin III · Rotol 정속 프로펠러 L.2026, 전개 스로틀 +6¼ lb): 진대기속도 5,000ft 276mph,
//                   10,000ft 291mph, 15,000ft 307mph, 20,000ft 316mph(509km/h), 상승률 5,000ft 2,625ft/min(13.3m/s). 시험기 L.1547 중량 6,363lb, 8정 장비.
//                   보간값: 해면 약 255mph(410km/h), 5,000m(16,400ft) 약 310mph(498km/h). +12 lb 비상 과급은 해면~4,600m 에서 25~35mph 를 더하고
//                   Merlin III 는 9,000ft 에서 1,310hp (Wikipedia "Hawker Hurricane"). 날개폭 12.19m, 날개면적 23.97m², 총중량 6,661lb(3,021kg) (wardrawings.be ·
//                   aircraft.fandom.com 제원표). 무장 .303 Browning x8 (날개, 동체 가까이 모여 있다). 내부 연료 97 영국갤런, 정당 334발, GM2 조준기는 기억에 의한 값이며 직접 확인하지 못했다.
//                   게임 설계값: 질량 3,000kg, 엔진 곡선은 Spitfire 의 Merlin III 와 같은 값(같은 엔진 · 같은 과급압), 해면 410km/h · 5,000m 약 515km/h(공개 보간 498km/h 보다 조금 위),
//                   상승률 약 12m/s, 실속 약 135km/h, 지속 선회 약 16초(Spitfire 와 비슷), cd0 0.0215 (두꺼운 날개 · 동체 탱크 · 큰 정면면적), 롤 최대 88deg/s(Spitfire 105),
//                   승강타 고속 한계 G, 체력(엔진 33 · 날개 105 · 꼬리 42), 기총 좌표 · 수렴 거리 250m, 방루 partial(날개 탱크만 방루), 히트박스.
//  He 111 H-3     : 확인값(Wikipedia "Heinkel He 111" H-16 제원표 · warbirdsresourcegroup.org He 111H-3 제원 · geocities.ws/pentagon He 111 자료): 날개폭 22.6m, 날개면적 87.6m²,
//                   총중량 12,030kg(H-16), 최대 이륙 14,000kg, 연료 3,400L(날개 탱크), Jumo 211D-2 x2 (약 1,200hp, 액랭 도립 V12), 최고속도 415km/h (H-3, 5,000m, 경하중)
//                   이고 최대 중량에서는 330km/h 를 넘지 못한다, 실용 상승한도 약 7,800m. 방어 무장 MG 15 x5 (기수 · 후상방 · 후하방 곤돌라 · 좌우 창) + 선택 고정 기총.
//                   게임 설계값: 질량 12,000kg(만재), 엔진 곡선 x2(해면 1,080hp · 4,500m 1,120hp, 비상 출력 없음), 해면 약 300km/h · 5,000m 약 345km/h (Do 17 Z-2 보다 느리다),
//                   상승률 약 3m/s, 실속 약 142km/h, 지속 선회 약 31초(Do 17 27초보다 무겁다), 롤 · 조종력 한계, 장탄 MG 15 600발(75발 드럼 8개), 체력(엔진 46 · 날개 230 · 꼬리 100 · 연료 80),
//                   방루 full, 총좌 각도, 히트박스.
// 게임용 출력값: 램 압력과 배기 추력까지 합친 유효 마력이라 엔진 명판 값과 다를 수 있다.
// 좌표는 기체 기준 m (x 오른쪽, y 위, z 기수 방향). fuel 은 kg, sfc 는 kg/kWh.
const HP = 745.7;   // 1 hp = 745.7 W

const WW2_FIGHTER_HP = { engine: 30, pilot: 6, wingL: 90, wingR: 90, tail: 35, fuel: 25 };

// 탄띠 탄종 (게임 설계값). guns.js 가 탄에 kind 로 붙이고 ww2Damage 가 읽는다. 탄도와 기본 피해는 탄종과 무관하다.
// pierce 방탄판 무시, engine 엔진 피해 · 냉각수 파손 확률 배수, fire 화재 확률 배수, tracer 항상 예광,
// flash 명중 섬광, score 폭격기 이탈 점수
const WW2_ROUNDS = {
  ball: { name: '보통' },
  ap: { name: '철갑', pierce: true, engine: 1.3 },
  inc: { name: '소이예광', fire: 1.5, tracer: true },
  dw: { name: 'De Wilde', fire: 2.5, tracer: true, flash: true, score: 1.5 },
};
// 탄띠 구성 (8발 순환). belt: true 인 기총만 쓴다. 총마다 시작 칸이 달라 8정이 한 번 쏘면 구성 비율 그대로 나간다
const WW2_BELTS = {
  std: { name: '표준', rounds: ['ball', 'ap', 'inc', 'ball', 'dw', 'ap', 'ball', 'inc'] },          // 보통 3 · 철갑 2 · 소이 2 · DW 1
  trace: { name: '예광 위주', rounds: ['inc', 'ball', 'inc', 'ap', 'inc', 'ball', 'inc', 'dw'] },   // 보통 2 · 철갑 1 · 소이 4 · DW 1
  ap: { name: '철갑 위주', rounds: ['ap', 'ball', 'ap', 'inc', 'ap', 'ball', 'ap', 'dw'] },         // 보통 2 · 철갑 4 · 소이 1 · DW 1
  inc: { name: '소이 위주', rounds: ['dw', 'ball', 'inc', 'dw', 'ap', 'ball', 'dw', 'inc'] },       // 보통 2 · 철갑 1 · 소이 2 · DW 3
};
const WW2_AIRCRAFT = {
  spit1: {
    name: 'Spitfire Mk Ia', side: 'raf', mass: 2700, S: 22.5, span: 11.23, e: 0.85,
    cd0: 0.0170, cl0: 0.15, clMax: 1.45, stallDeg: 16.5, stallSharp: 1.5,
    engine: {
      name: 'Merlin III',
      rated: { sl: 950 * HP, peak: 1180 * HP, peakAlt: 4950 },
      wep: { type: 'boost', sl: 1240 * HP, peak: 1340 * HP, peakAlt: 2750, limit: 300 },
      propEff: 0.83, staticThrust: 11500, negGCut: true,
    },
    fuel: 278, sfc: 0.30,   // 내부 연료 85 영국갤런
    seal: 'partial',        // 아래 탱크만 방루 처리
    // 보조익이 천으로 되어 있어 고속에서 롤이 크게 무거워진다
    roll: [[150, 55], [250, 95], [320, 105], [450, 75], [600, 42], [750, 25]],   // [IAS km/h, 최대 롤 deg/s]
    stickG: [[0, 8], [500, 8], [650, 7], [800, 5]],                               // 조종력으로 당길 수 있는 최대 G
    guns: [
      { name: '.303 Browning', belt: true, rpm: 1150, ammo: 300, muzzle: 744, dmg: 1, drag: 0.85, spread: 0.0035,
        pos: [[-2.15, -0.12, 0.7], [-2.40, -0.10, 0.65], [-3.55, -0.05, 0.4], [-3.80, -0.03, 0.35], [2.15, -0.12, 0.7], [2.40, -0.10, 0.65], [3.55, -0.05, 0.4], [3.80, -0.03, 0.35]] },
    ],
    converge: 250,
    // GM2 반사 조준기. 리드를 계산하지 않는다. 원의 반지름은 100mph(44.7m/s)로 가로지르는 표적의 편차(250m), 가운데 틈은
    // 조준기에 맞춰 둔 적 날개폭(Bf 109)이 250m 에서 보이는 크기다. 자이로(리드 계산) 조준기는 1941년 이후라 이 시기 기체에는 없다.
    sight: { ringDeg: 4.1, span: 9.87, range: 250 },
    fuelTankZ: [0.5, 1.6],   // 조종석 앞 연료탱크
    cockpit: [0, 0.78, -0.15],
    gearH: 1.9,              // 바퀴가 닿을 때의 기체 중심 높이
  },
  // Hurricane Mk I: 날개 8정(정당 334발)의 직선 두꺼운 날개 단발기. Spitfire 와 같은 Merlin III 를 쓰지만 항력이 커서 더 느리다.
  // 중첩 객체(engine · guns · sight · hp · hitBoxes 등)는 spit1 과 공유하지 않고 새로 적었다
  hurricane1: {
    name: 'Hurricane Mk I', side: 'raf', mass: 3000, S: 23.97, span: 12.19, e: 0.77,
    cd0: 0.0215, cl0: 0.15, clMax: 1.40, stallDeg: 17, stallSharp: 0.9,
    engine: {
      name: 'Merlin III',
      rated: { sl: 950 * HP, peak: 1180 * HP, peakAlt: 4950 },
      wep: { type: 'boost', sl: 1240 * HP, peak: 1340 * HP, peakAlt: 2750, limit: 300 },
      propEff: 0.83, staticThrust: 11500, negGCut: true,   // 부력식 기화기라 음의 G 에서 연료가 끊긴다
    },
    fuel: 318, sfc: 0.30,   // 내부 연료 97 영국갤런 (날개 탱크 2개 + 동체 탱크)
    seal: 'partial',        // 날개 탱크는 방루, 조종석 앞 동체 탱크는 방루가 없다
    // 날개가 두껍고 길어 롤이 Spitfire 보다 무겁다. 보조익이 천이라 고속에서 더 무거워진다
    roll: [[150, 45], [250, 80], [320, 88], [450, 62], [600, 34], [750, 20]],   // [IAS km/h, 최대 롤 deg/s]
    stickG: [[0, 7.5], [450, 7.5], [600, 6], [750, 4], [850, 3]],               // 고속에서 승강타가 굳는다
    guns: [
      // 날개 8정이 동체 가까이 모여 있다 (안쪽 x 1.78 ~ 바깥 x 2.62). 한쪽 4정씩 좌우 대칭
      { name: '.303 Browning', belt: true, rpm: 1150, ammo: 334, muzzle: 744, dmg: 1, drag: 0.85, spread: 0.0033,
        pos: [[-1.78, -0.13, 1.14], [-2.06, -0.13, 1.12], [-2.34, -0.14, 1.10], [-2.62, -0.15, 1.08], [1.78, -0.13, 1.14], [2.06, -0.13, 1.12], [2.34, -0.14, 1.10], [2.62, -0.15, 1.08]] },
    ],
    converge: 250,
    // GM2 반사 조준기. Spitfire 와 같은 규격이다 (리드를 계산하지 않고, 원 반지름은 100mph 로 가로지르는 표적의 편차, 틈은 Bf 109 날개폭)
    sight: { ringDeg: 4.1, span: 9.87, range: 250 },
    hp: { engine: 33, pilot: 6, wingL: 105, wingR: 105, tail: 42, fuel: 25 },   // Spitfire 보다 날개 · 꼬리 · 엔진이 조금 튼튼하다
    // 모델(models.js hurricane1)과 맞춘 좌표: 스피너 z +4.2 · 꼬리 z -5.6, 날개 반폭 6.09, 캐노피 z -1.1 ~ +0.95
    // 엔진은 앞쪽, 연료는 조종석 앞 동체 탱크, 조종사는 캐노피 상자. 날개 탱크는 날개 상자에 포함한다
    hitBoxes: [
      ['pilot', [-0.36, 0.0, -0.55], [0.36, 1.25, 0.45]],
      ['engine', [-0.55, -0.62, 1.78], [0.55, 0.66, 3.75]],
      ['fuel', [-0.5, -0.55, 0.78], [0.5, 0.72, 1.78]],
      ['wingL', [-6.15, -0.6, -1.85], [-0.55, 0.15, 1.25]],
      ['wingR', [0.55, -0.6, -1.85], [6.15, 0.15, 1.25]],
      ['tail', [-2.0, -0.1, -5.7], [2.0, 1.65, -4.1]],
      ['fuselage', [-0.5, -0.62, -0.55], [0.5, 0.0, 0.78]],      // 조종석 아래
      ['fuselage', [-0.5, 0.0, 0.45], [0.5, 0.8, 0.78]],         // 풍방 유리 앞
      ['fuselage', [-0.5, -0.62, -4.1], [0.5, 1.0, -0.55]],      // 험프백 뒷동체
    ],
    fuelTankZ: [0.78, 1.78],   // 조종석 앞 동체 탱크
    cockpit: [0, 0.92, -0.05],
    gearH: 1.95,               // 바퀴가 닿을 때의 기체 중심 높이
  },
  bf109e: {
    name: 'Bf 109 E-4', side: 'lw', mass: 2610, S: 16.4, span: 9.87, e: 0.75,
    cd0: 0.0205, cl0: 0.15, clMax: 1.40, stallDeg: 20, stallSharp: 0.6, slats: true,
    engine: {
      name: 'DB 601A',
      rated: { sl: 910 * HP, peak: 1040 * HP, peakAlt: 5000 },
      wep: { type: 'boost', sl: 990 * HP, peak: 1120 * HP, peakAlt: 4500, limit: 300 },
      propEff: 0.83, staticThrust: 10800, negGCut: false,   // 연료 분사식이라 음의 G 에서 끊기지 않는다
    },
    fuel: 304, sfc: 0.30,
    seal: 'partial',        // 고무 피복이라 보호가 약하다
    roll: [[150, 50], [250, 85], [350, 95], [450, 80], [600, 50], [750, 30]],
    stickG: [[0, 8], [400, 7.5], [500, 6], [650, 4], [800, 3]],   // 고속에서 승강타가 굳는다
    guns: [
      { name: 'MG 17 7.92mm', rpm: 1200, ammo: 1000, muzzle: 755, dmg: 1, drag: 0.80, spread: 0.0030,
        pos: [[-0.22, 0.42, 2.6], [0.22, 0.42, 2.6]] },
      { name: 'MG FF 20mm', rpm: 540, ammo: 60, muzzle: 690, dmg: 9, drag: 0.60, spread: 0.0040, shell: true,
        pos: [[-2.25, -0.20, 0.7], [2.25, -0.20, 0.7]] },
    ],
    converge: 220,
    fuelTankZ: [-1.7, -0.6],   // 조종석 뒤 연료탱크
    cockpit: [0, 0.72, -0.35],
    gearH: 1.7,
  },
  // Bf 110 C-4: AI 전용 쌍발 호위전투기. 날개 중앙 연료탱크 4개, 기수에 MG 17 4정(위) + MG FF/M 2문(아래), 후방 MG 15 1정
  bf110c4: {
    name: 'Bf 110 C-4', side: 'lw', mass: 6700, S: 38.4, span: 16.25, e: 0.62,
    cd0: 0.0190, cl0: 0.15, clMax: 1.50, stallDeg: 17, stallSharp: 0.7, slats: true,
    engine: {
      name: 'DB 601A ×2',   // 유효 마력 합산 (한쪽 엔진을 잃으면 ww2EngineFactor 가 절반 이하로 줄인다)
      rated: { sl: 2 * 910 * HP, peak: 2 * 1040 * HP, peakAlt: 5000 },
      wep: { type: 'boost', sl: 2 * 1085 * HP, peak: 2 * 1120 * HP, peakAlt: 4500, limit: 300 },
      propEff: 0.82, staticThrust: 20800, negGCut: false,   // 연료 분사식이라 음의 G 에서 끊기지 않는다
      liquidCooled: true,   // 쌍발의 액랭 표시 (단발의 hp.engine 은 항상 액랭으로 본다)
    },
    fuel: 916, sfc: 0.30,   // 1,272L x 0.72
    seal: 'partial',
    roll: [[150, 35], [250, 58], [350, 66], [450, 58], [600, 36], [750, 22]],
    stickG: [[0, 6.5], [400, 6], [500, 5], [650, 3.5], [800, 2.5]],
    guns: [
      { name: 'MG 17 7.92mm', rpm: 1200, ammo: 1000, muzzle: 755, dmg: 1, drag: 0.80, spread: 0.0030,
        pos: [[-0.16, 0.16, 5.55], [0.16, 0.16, 5.55], [-0.30, 0.04, 5.45], [0.30, 0.04, 5.45]] },
      { name: 'MG FF 20mm', rpm: 540, ammo: 180, muzzle: 690, dmg: 9, drag: 0.60, spread: 0.0040, shell: true,
        pos: [[-0.22, -0.30, 5.40], [0.22, -0.30, 5.40]] },
    ],
    converge: 300,
    // 뒤쪽 조종석의 기관총수. 총좌를 실제로 쏘게 하는 처리는 ww2FireTurrets 를 전투기에 부르는 쪽에서 맡는다
    turrets: [
      { pos: [0, 1.05, -1.0], dir: [0, 0.2, -1], cone: 50 },   // 후상방 (쌍수직미익이 사각을 만든다)
    ],
    gun: { name: 'MG 15 7.92mm', rpm: 1000, ammo: 450, muzzle: 755, dmg: 1, drag: 0.80, spread: 0.022 },
    hp: { engineL: 30, engineR: 30, pilot: 8, wingL: 120, wingR: 120, tail: 45, fuel: 40 },
    // 모델(models.js bf110c4)과 맞춘 좌표: 기수 z +6.0 · 꼬리 z -6.2, 엔진실 x ±2.4, 날개 반폭 8.12, 쌍수직미익 x ±2.45
    // 탄은 가장 먼저 닿는 상자를 맞히므로 상자끼리 겹쳐 가려지지 않게 나눴다. 엔진은 앞쪽(프로펠러 쪽), 연료는 중앙익 아래, 기관총수는 캐노피 상자
    hitBoxes: [
      ['pilot', [-0.5, 0.2, 1.9], [0.5, 1.2, 3.5]],
      ['engineL', [-2.95, -0.7, 0.2], [-1.85, 0.4, 3.4]],
      ['engineR', [1.85, -0.7, 0.2], [2.95, 0.4, 3.4]],
      ['fuel', [-1.85, -0.6, -1.9], [1.85, 0.2, 1.1]],
      ['wingL', [-8.2, -0.6, -2.6], [-1.85, 0.4, 1.4]],
      ['wingR', [1.85, -0.6, -2.6], [8.2, 0.4, 1.4]],
      ['tail', [-2.8, -0.2, -6.3], [2.8, 2.1, -4.6]],
      ['fuselage', [-0.6, -0.75, 3.5], [0.6, 0.6, 6.0]],     // 기수 (총구 · 탄약)
      ['fuselage', [-0.6, -0.75, 1.1], [0.6, 0.2, 3.5]],     // 조종석 아래
      ['fuselage', [-0.6, 0.2, -1.9], [0.6, 1.25, 1.9]],     // 긴 온실형 캐노피 (기관총수 구역)
      ['fuselage', [-0.6, -0.75, -4.6], [0.6, 0.8, -1.9]],   // 뒷동체
    ],
    fuelTankZ: [-1.9, 1.1],   // 중앙익 탱크
    cockpit: [0, 0.85, 2.7],
    gearH: 2.3,
  },
  do17z: {
    name: 'Do 17 Z-2', side: 'lw', bomber: true, mass: 8500, S: 55, span: 18, e: 0.75,
    cd0: 0.028, cl0: 0.20, clMax: 1.40, stallDeg: 15, stallSharp: 0.6,
    engine: {
      name: 'Bramo 323P ×2',
      rated: { sl: 1600 * HP, peak: 1750 * HP, peakAlt: 4000 },
      wep: { type: 'boost', sl: 1600 * HP, peak: 1750 * HP, peakAlt: 4000, limit: 60 },
      propEff: 0.80, staticThrust: 26000, negGCut: false,
    },
    fuel: 1500, sfc: 0.32,
    seal: 'full',
    roll: [[150, 25], [300, 40], [450, 30]],
    stickG: [[0, 3], [600, 3]],
    guns: [],
    // 방어 총좌: 위치, 겨눌 수 있는 방향(기체 기준)과 그 둘레 각도
    turrets: [
      { pos: [0, 1.1, 4.6], dir: [0, 0.25, -1], cone: 55 },    // 후상방
      { pos: [0, -0.8, 2.5], dir: [0, -0.40, -1], cone: 45 },  // 후하방
      { pos: [0, 0.1, 7.7], dir: [0, 0, 1], cone: 30 },        // 기수
    ],
    gun: { name: 'MG 15 7.92mm', rpm: 1050, ammo: 750, muzzle: 755, dmg: 1, drag: 0.80, spread: 0.022 },
    hp: { engineL: 40, engineR: 40, pilot: 14, wingL: 200, wingR: 200, tail: 90, fuel: 70 },
    hitBoxes: [
      ['pilot', [-0.75, -0.5, 4.4], [0.75, 1.15, 7.5]],
      ['fuel', [-0.6, -0.4, 0.4], [0.6, 0.95, 3.0]],
      ['engineL', [-3.6, -0.3, 1.0], [-2.2, 1.3, 4.3]],
      ['engineR', [2.2, -0.3, 1.0], [3.6, 1.3, 4.3]],
      ['wingL', [-9, 0.3, -0.8], [-0.75, 1.15, 2.6]],
      ['wingR', [0.75, 0.3, -0.8], [9, 1.15, 2.6]],
      ['tail', [-3.4, -0.3, -8.4], [3.4, 1.7, -6.2]],
      ['fuselage', [-0.7, -0.7, -6.2], [0.7, 0.95, 4.4]],
    ],
    fuelTankZ: [0.4, 3.0],
    cockpit: [0, 0.8, 6.0],
    converge: 250,
    gearH: 2.4,
  },
  // He 111 H-3: 액랭 Jumo 211 쌍발 중형 폭격기. Do 17 보다 크고 무겁고 느리며 더 튼튼하다. 방어 기관총 5정(기수 · 후상방 · 후하방 · 좌우 창)
  he111h: {
    name: 'He 111 H-3', side: 'lw', bomber: true, mass: 12000, S: 87.6, span: 22.6, e: 0.78,
    cd0: 0.0265, cl0: 0.20, clMax: 1.40, stallDeg: 15, stallSharp: 0.6,
    engine: {
      name: 'Jumo 211D ×2',   // 유효 마력 합산
      rated: { sl: 2 * 1080 * HP, peak: 2 * 1120 * HP, peakAlt: 4500 },
      wep: { type: 'boost', sl: 2 * 1080 * HP, peak: 2 * 1120 * HP, peakAlt: 4500, limit: 60 },   // 폭격기는 비상 출력이 없다 (Do 17 과 같다)
      propEff: 0.80, staticThrust: 30000, negGCut: false,   // 연료 분사식이라 음의 G 에서 끊기지 않는다
      liquidCooled: true,   // 액랭 (fm.js ww2CooledParts 가 읽는다: 냉각수 누출 · 과열)
    },
    fuel: 2450, sfc: 0.32,   // 날개 탱크 3,400L x 0.72
    seal: 'full',
    roll: [[150, 18], [300, 30], [450, 22]],
    stickG: [[0, 2.2], [600, 2.2]],
    guns: [],
    // 방어 총좌 (MG 15 5정): 위치, 겨눌 수 있는 방향(기체 기준)과 그 둘레 각도
    turrets: [
      { pos: [0, 0.45, 7.9], dir: [0, 0, 1], cone: 30 },          // 기수 (A-Stand)
      { pos: [0, 1.0, 3.7], dir: [0, 0.35, -1], cone: 60 },       // 후상방 (B-Stand)
      { pos: [0, -0.8, 2.6], dir: [0, -0.45, -1], cone: 50 },     // 후하방 (Bola 곤돌라)
      { pos: [-0.8, 0.15, 1.7], dir: [-1, 0.05, -0.15], cone: 55 },   // 왼쪽 창
      { pos: [0.8, 0.15, 1.7], dir: [1, 0.05, -0.15], cone: 55 },     // 오른쪽 창
    ],
    gun: { name: 'MG 15 7.92mm', rpm: 1050, ammo: 600, muzzle: 755, dmg: 1, drag: 0.80, spread: 0.022 },   // 75발 드럼 8개
    hp: { engineL: 46, engineR: 46, pilot: 16, wingL: 230, wingR: 230, tail: 100, fuel: 80 },
    // 모델(models.js he111h)과 맞춘 좌표: 기수 z +8.2 · 꼬리 z -8.2, 엔진실 x ±3.4 (반지름 0.78), 날개 반폭 11.3, 수직미익 끝 y 2.25
    // 날개는 타원이라 폭에 따라 상자를 넷으로 나눴다. 엔진 상자는 날개 앞쪽에서 엔진실을 감싼다
    hitBoxes: [
      ['pilot', [-0.85, -0.8, 4.2], [0.85, 1.4, 8.25]],       // 유리 기수와 조종석 (승무원)
      ['fuel', [-0.85, -0.85, 0.4], [0.85, 1.05, 4.2]],
      ['engineL', [-4.2, -1.1, 0.2], [-2.6, 0.5, 4.7]],
      ['engineR', [2.6, -1.1, 0.2], [4.2, 0.5, 4.7]],
      ['wingL', [-2.6, -0.95, -2.65], [-0.85, 0.1, 2.35]],
      ['wingL', [-4.2, -0.95, -2.55], [-2.6, 0.1, 0.2]],
      ['wingL', [-6.4, -0.85, -2.45], [-4.2, 0.1, 2.2]],
      ['wingL', [-8.4, -0.8, -2.15], [-6.4, 0.1, 1.95]],
      ['wingL', [-10.0, -0.7, -1.7], [-8.4, 0.15, 1.65]],
      ['wingL', [-11.35, -0.55, -1.1], [-10.0, 0.2, 1.25]],
      ['wingR', [0.85, -0.95, -2.65], [2.6, 0.1, 2.35]],
      ['wingR', [2.6, -0.95, -2.55], [4.2, 0.1, 0.2]],
      ['wingR', [4.2, -0.85, -2.45], [6.4, 0.1, 2.2]],
      ['wingR', [6.4, -0.8, -2.15], [8.4, 0.1, 1.95]],
      ['wingR', [8.4, -0.7, -1.7], [10.0, 0.15, 1.65]],
      ['wingR', [10.0, -0.55, -1.1], [11.35, 0.2, 1.25]],
      ['tail', [-3.7, -0.3, -8.3], [3.7, 2.3, -5.5]],
      ['fuselage', [-0.85, -0.85, -5.5], [0.85, 1.05, 0.4]],
    ],
    fuelTankZ: [0.4, 4.2],
    cockpit: [0, 1.0, 5.8],
    converge: 250,
    gearH: 2.6,
  },
};
