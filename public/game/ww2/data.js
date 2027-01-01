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
};
