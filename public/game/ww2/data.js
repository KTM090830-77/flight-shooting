// [ww2/data.js] 2차대전 기체 제원. 본편 AIRCRAFT 표와 별개다 (AGENTS.md 의 "2차대전 기체" 절).
// 기준값
//  Spitfire Mk Ia : 시험 비행 기록 인용값 (+6¼ lb 부스트: 해면 283mph/455km/h, 18,900ft 354mph/570km/h), 상승률 약 2,500ft/min
//  Bf 109 E-4     : Il-2 BoX 제원표 (비상 출력: 해면 477km/h, 5,000m 564km/h, 상승률 14m/s, 선회 20.5초, 실속 152~159km/h)
//  Do 17 Z-2      : 날개폭 18m, 날개면적 55m², 만재 약 8.6t, Bramo 323P 1,000PS x2, MG 15 x3, 폭탄 1,000kg
// 게임용 출력값: 램 압력과 배기 추력까지 합친 유효 마력이라 엔진 명판 값과 다를 수 있다.
// 좌표는 기체 기준 m (x 오른쪽, y 위, z 기수 방향). fuel 은 kg, sfc 는 kg/kWh.
const HP = 745.7;   // 1 hp = 745.7 W

const WW2_FIGHTER_HP = { engine: 30, pilot: 6, wingL: 90, wingR: 90, tail: 35, fuel: 25 };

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
      { name: '.303 Browning', rpm: 1150, ammo: 300, muzzle: 744, dmg: 1, drag: 0.85, spread: 0.0035,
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
