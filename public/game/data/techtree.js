// [data/techtree.js] 국가별 테크트리 · 데이터링크 · 6~7세대/역할군 확장 · 익형 · 통합 로드아웃 엔진

const TECH_TREE_KEY = 'fs_tech_tree_v1';

const TECH_TREE_CFG = {
  enabled: false, // main.js(loadTechTree) 및 테크트리 테스트에서 활성화; 기존 레거시 테스트 호환 유지
  count: true,
};

const GEN_TIERS = [
  { id: '3',   idx: 0, label: '3세대',   short: '3G',   color: '#9db4c0' },
  { id: '4',   idx: 1, label: '4세대',   short: '4G',   color: '#58c8ff' },
  { id: '4.5', idx: 2, label: '4.5세대', short: '4.5G', color: '#54f0a0' },
  { id: '5',   idx: 3, label: '5세대',   short: '5G',   color: '#f2b84b' },
  { id: '6',   idx: 4, label: '6세대',   short: '6G',   color: '#ff70d8' },
  { id: '7',   idx: 5, label: '7세대',   short: '7G',   color: '#38f2ff' },
];

const GEN_IDX_BY_ID = { '3': 0, '4': 1, '4.5': 2, '5': 3, '6': 4, '7': 5 };

const TECH_TREE_NATIONS = [
  { id: 'usa',  flag: '🇺🇸', name: '미국',      short: 'USA',     starter: 'f4e',      accent: '#58c8ff' },
  { id: 'rus',  flag: '🇷🇺', name: '러시아',    short: 'RUS',     starter: 'mig21',    accent: '#ff7b6b' },
  { id: 'rok',  flag: '🇰🇷', name: '대한민국',  short: 'ROK',     starter: 'kf5e',     accent: '#54f0a0' },
  { id: 'eur',  flag: '🇪🇺', name: '유럽',      short: 'EUR',     starter: 'mirage3',  accent: '#a896ff' },
  { id: 'chn',  flag: '🇨🇳', name: '중국',      short: 'CHN',     starter: 'j7e',      accent: '#f2b84b' },
  { id: 'jpn',  flag: '🇯🇵', name: '일본',      short: 'JPN',     starter: 'f4ej_kai', accent: '#f472b6' },
  { id: 'boss', flag: '★',   name: '보스 해금', short: 'SPECIAL', starter: null,       accent: '#ff5a5a' },
  { id: 'bp',   flag: '🎖',  name: 'BP 기체',   short: 'BP',      starter: null,       accent: '#facc15' },
];

// 국가별 고유 교리 패시브 (테크트리 UI 표시 + 비행·레이더·DL·무장·재보급 실전 반영)
const NATION_DOCTRINES = {
  usa: {
    name: '네트워크 중심 BVR 교리',
    summary: 'DL 거리 +25% · 레이더 탐지 +8% · 연료 효율 +4%',
    dlRangeMul: 1.25, radarRangeMul: 1.08, fuelBurnMul: 0.96,
    irLockMul: 1.0, aoaTurnMul: 1.0, hullMul: 1.0, resupplySpeedMul: 1.0,
    a2gDmgMul: 1.0, antiShipDmgMul: 1.0, ewPowerMul: 1.0, cmEffMul: 1.0,
    bvrSpeedMul: 1.0, fuelCapMul: 1.0, accelMul: 1.0,
  },
  rus: {
    name: '고기동·패시브 매복 교리',
    summary: 'IRST/IR 락온 +15% · 고받음각 선회 +6% · 내구도 +8%',
    dlRangeMul: 1.0, radarRangeMul: 1.0, fuelBurnMul: 1.0,
    irLockMul: 1.15, aoaTurnMul: 1.06, hullMul: 1.08, resupplySpeedMul: 1.0,
    a2gDmgMul: 1.0, antiShipDmgMul: 1.0, ewPowerMul: 1.0, cmEffMul: 1.0,
    bvrSpeedMul: 1.0, fuelCapMul: 1.0, accelMul: 1.0,
  },
  rok: {
    name: '정밀 타격·신속 재보급 교리',
    summary: '재무장·재급유 +35% · 공대지 피해 +12% · DL 거리 +15%',
    dlRangeMul: 1.15, radarRangeMul: 1.0, fuelBurnMul: 1.0,
    irLockMul: 1.0, aoaTurnMul: 1.0, hullMul: 1.0, resupplySpeedMul: 1.35,
    a2gDmgMul: 1.12, antiShipDmgMul: 1.05, ewPowerMul: 1.0, cmEffMul: 1.0,
    bvrSpeedMul: 1.0, fuelCapMul: 1.0, accelMul: 1.0,
  },
  eur: {
    name: '카나드 에너지·전자전 교리',
    summary: 'EW/ESM 효율 +18% · 기만체 효율 +12% · 선회 유지 +6%',
    dlRangeMul: 1.10, radarRangeMul: 1.0, fuelBurnMul: 1.0,
    irLockMul: 1.0, aoaTurnMul: 1.06, hullMul: 1.0, resupplySpeedMul: 1.0,
    a2gDmgMul: 1.0, antiShipDmgMul: 1.0, ewPowerMul: 1.18, cmEffMul: 1.12,
    bvrSpeedMul: 1.0, fuelCapMul: 1.0, accelMul: 1.0,
  },
  chn: {
    name: '장거리 요격·원정 항속 교리',
    summary: '내부 연료 +10% · 중장거리 탄속 +6% · 레이더 탐지 +6%',
    dlRangeMul: 1.10, radarRangeMul: 1.06, fuelBurnMul: 1.0,
    irLockMul: 1.0, aoaTurnMul: 1.0, hullMul: 1.0, resupplySpeedMul: 1.0,
    a2gDmgMul: 1.0, antiShipDmgMul: 1.05, ewPowerMul: 1.0, cmEffMul: 1.0,
    bvrSpeedMul: 1.06, fuelCapMul: 1.10, accelMul: 1.0,
  },
  jpn: {
    name: '방공 요격·대함 정밀 교리',
    summary: '대함 피해 +18% · 스크램블 가속 +5% · 레이더 탐지 +8%',
    dlRangeMul: 1.12, radarRangeMul: 1.08, fuelBurnMul: 1.0,
    irLockMul: 1.0, aoaTurnMul: 1.0, hullMul: 1.0, resupplySpeedMul: 1.0,
    a2gDmgMul: 1.0, antiShipDmgMul: 1.18, ewPowerMul: 1.0, cmEffMul: 1.0,
    bvrSpeedMul: 1.0, fuelCapMul: 1.0, accelMul: 1.05,
  },
  boss: {
    name: '프로토타입 오버드라이브',
    summary: 'DL 거리 +20% · EW/ESM 효율 +12%',
    dlRangeMul: 1.20, radarRangeMul: 1.04, fuelBurnMul: 1.0,
    irLockMul: 1.05, aoaTurnMul: 1.0, hullMul: 1.0, resupplySpeedMul: 1.0,
    a2gDmgMul: 1.0, antiShipDmgMul: 1.0, ewPowerMul: 1.12, cmEffMul: 1.0,
    bvrSpeedMul: 1.0, fuelCapMul: 1.0, accelMul: 1.0,
  },
  bp: {
    name: '배틀패스 시험비행대 교리',
    summary: 'DL 거리 +20% · EW/ESM 효율 +10% · 레이더 탐지 +5%',
    dlRangeMul: 1.20, radarRangeMul: 1.05, fuelBurnMul: 1.0,
    irLockMul: 1.04, aoaTurnMul: 1.0, hullMul: 1.0, resupplySpeedMul: 1.0,
    a2gDmgMul: 1.0, antiShipDmgMul: 1.0, ewPowerMul: 1.10, cmEffMul: 1.0,
    bvrSpeedMul: 1.0, fuelCapMul: 1.0, accelMul: 1.0,
  },
};

function getNationDoctrine(acKeyOrNation) {
  if (!acKeyOrNation) return NATION_DOCTRINES.usa;
  const k = String(acKeyOrNation).toLowerCase();
  if (NATION_DOCTRINES[k]) return NATION_DOCTRINES[k];
  const node = (typeof TECH_TREE_AIRCRAFT !== 'undefined') ? TECH_TREE_AIRCRAFT[k] : null;
  if (node && node.nation && NATION_DOCTRINES[node.nation]) return NATION_DOCTRINES[node.nation];
  return NATION_DOCTRINES.usa;
}

const TECH_TREE_SWIMLANES = {
  usa: [
    { id: 'usa_af_ftr',  label: '공군 전투',     icon: '✈', service: 'AIR',  rowStart: 0, rowEnd: 1, color: '#58c8ff' },
    { id: 'usa_af_atk',  label: '공군 공격·폭격', icon: '✈', service: 'AIR',  rowStart: 2, rowEnd: 4, color: '#fb923c' },
    { id: 'usa_nav_ftr', label: '함재 전투',     icon: '⚓', service: 'NAVY', rowStart: 5, rowEnd: 6, color: '#38e8ff' },
    { id: 'usa_nav_atk', label: '함재 공격',     icon: '⚓', service: 'NAVY', rowStart: 7, rowEnd: 7, color: '#22d3ee' },
    { id: 'usa_classic', label: '클래식 1·2G',   icon: '★', service: 'AIR',  rowStart: 8, rowEnd: 8, color: '#d6c28b' },
    { id: 'usa_boss',    label: '보스 해금',     icon: '★', service: 'BOSS', rowStart: 9, rowEnd: 9, color: '#ff6b6b' },
    { id: 'usa_heli',    label: '회전익 (헬기)', icon: '🚁', service: 'HELI', rowStart: 10, rowEnd: 10, color: '#4ade80' },
  ],
  rus: [
    { id: 'rus_af_ftr',  label: '공군 전투',     icon: '✈', service: 'AIR',  rowStart: 0, rowEnd: 1, color: '#ff7b6b' },
    { id: 'rus_af_atk',  label: '공군 공격·폭격', icon: '✈', service: 'AIR',  rowStart: 2, rowEnd: 3, color: '#fb923c' },
    { id: 'rus_nav',     label: '해군 함재',     icon: '⚓', service: 'NAVY', rowStart: 4, rowEnd: 4, color: '#38e8ff' },
    { id: 'rus_classic', label: '클래식 1·2G',   icon: '★', service: 'AIR',  rowStart: 5, rowEnd: 5, color: '#d6c28b' },
    { id: 'rus_boss',    label: '보스 해금',     icon: '★', service: 'BOSS', rowStart: 6, rowEnd: 6, color: '#ff6b6b' },
    { id: 'rus_heli',    label: '회전익 (헬기)', icon: '🚁', service: 'HELI', rowStart: 7, rowEnd: 7, color: '#4ade80' },
  ],
  rok: [
    { id: 'rok_af_ftr',  label: '공군 전투', icon: '✈', service: 'AIR',  rowStart: 0, rowEnd: 1, color: '#54f0a0' },
    { id: 'rok_classic', label: '클래식 1·2G', icon: '★', service: 'AIR', rowStart: 2, rowEnd: 2, color: '#d6c28b' },
  ],
  eur: [
    { id: 'eur_af_ftr',  label: '공군 전투', icon: '✈', service: 'AIR',  rowStart: 0, rowEnd: 1, color: '#a896ff' },
    { id: 'eur_af_atk',  label: '공군 공격', icon: '✈', service: 'AIR',  rowStart: 2, rowEnd: 2, color: '#fb923c' },
    { id: 'eur_nav',     label: '해군 함재', icon: '⚓', service: 'NAVY', rowStart: 3, rowEnd: 4, color: '#38e8ff' },
    { id: 'eur_saab',    label: '스웨덴 사브', icon: '✈', service: 'AIR',  rowStart: 5, rowEnd: 5, color: '#38bdf8' },
    { id: 'eur_classic', label: '클래식 1·2G', icon: '★', service: 'AIR',  rowStart: 6, rowEnd: 6, color: '#d6c28b' },
  ],
  chn: [
    { id: 'chn_af_ftr',  label: '공군 전투',     icon: '✈', service: 'AIR',  rowStart: 0, rowEnd: 1, color: '#f2b84b' },
    { id: 'chn_nav',     label: '해군 함재',     icon: '⚓', service: 'NAVY', rowStart: 2, rowEnd: 3, color: '#38e8ff' },
    { id: 'chn_af_atk',  label: '공군 공격·폭격', icon: '✈', service: 'AIR',  rowStart: 4, rowEnd: 5, color: '#fb923c' },
    { id: 'chn_classic', label: '클래식 1·2G',   icon: '★', service: 'AIR',  rowStart: 6, rowEnd: 6, color: '#d6c28b' },
    { id: 'chn_heli',    label: '회전익 (헬기)', icon: '🚁', service: 'HELI', rowStart: 8, rowEnd: 8, color: '#4ade80' },
  ],
  jpn: [
    { id: 'jpn_af_ftr',  label: '방공 제공', icon: '✈', service: 'AIR',  rowStart: 0, rowEnd: 0, color: '#f472b6' },
    { id: 'jpn_af_atk',  label: '지원 대함', icon: '✈', service: 'AIR',  rowStart: 1, rowEnd: 1, color: '#fb923c' },
    { id: 'jpn_nav_exp', label: '함재·실증', icon: '⚓', service: 'NAVY', rowStart: 2, rowEnd: 2, color: '#38e8ff' },
    { id: 'jpn_classic', label: '클래식 1·2G', icon: '★', service: 'AIR', rowStart: 3, rowEnd: 3, color: '#d6c28b' },
  ],
  boss: [
    { id: 'boss_super',  label: '가상 6·7세대', icon: '★', service: 'BOSS', rowStart: 0, rowEnd: 0, color: '#ff70d8' },
  ],
};

const TECH_TREE_AIRCRAFT = {
  // 🇺🇸 USA (22기: 공군전투 7 + 공군공격 5 + 함재전투 6 + 함재공격 3 + 보스 1 · 무료 시작 4기)
  // [✈ 공군 전투] Row 0~1
  f4e:       { key: 'f4e',       nation: 'usa', gen: '3',   genIdx: 0, col: 0, row: 1, cost: 0,   prereq: [],                  starter: true, role: '3세대 공군 전폭' },
  f16:       { key: 'f16',       nation: 'usa', gen: '4',   genIdx: 1, col: 1, row: 0, cost: 15,  prereq: ['f4e'],             role: '경량 제공' },
  f16v:      { key: 'f16v',      nation: 'usa', gen: '4.5', genIdx: 2, col: 2, row: 0, cost: 30,  prereq: ['f16'],             role: 'AESA 다목적' },
  f35a:      { key: 'f35a',      nation: 'usa', gen: '5',   genIdx: 3, col: 3, row: 0, cost: 75,  prereq: ['f16v', 'f15ex'],   prereqMode: 'ANY', role: '5세대 공군 스텔스' },
  f15:       { key: 'f15',       nation: 'usa', gen: '4',   genIdx: 1, col: 1, row: 1, cost: 25,  prereq: ['f4e'],             role: '대형 제공기' },
  f15ex:     { key: 'f15ex',     nation: 'usa', gen: '4.5', genIdx: 2, col: 2, row: 1, cost: 55,  prereq: ['f15'],             role: '미사일 트럭' },
  f47:       { key: 'f47',       nation: 'usa', gen: '6',   genIdx: 4, col: 4, row: 1, cost: 130, prereq: ['f35a', 'f15ex'],   prereqMode: 'ANY', role: '6세대 NGAD 제공' },
  // [✈ 공군 공격] Row 2~4
  a7d:       { key: 'a7d',       nation: 'usa', gen: '3',   genIdx: 0, col: 0, row: 2, cost: 0,   prereq: [],                  starter: true, role: '3세대 공군 공격' },
  a10:       { key: 'a10',       nation: 'usa', gen: '4',   genIdx: 1, col: 1, row: 2, cost: 15,  prereq: ['a7d'],             role: '근접지원기' },
  f15e:      { key: 'f15e',      nation: 'usa', gen: '4.5', genIdx: 2, col: 2, row: 2, cost: 45,  prereq: ['a10', 'f15'],      prereqMode: 'ANY', role: '4.5세대 전폭기' },
  f117a:     { key: 'f117a',     nation: 'usa', gen: '4',   genIdx: 1, col: 1, row: 3, cost: 32,  prereq: ['a7d'],             role: '4세대 스텔스 침투기' },
  ac130:     { key: 'ac130',     nation: 'usa', gen: '4',   genIdx: 1, col: 2, row: 3, cost: 35,  prereq: ['a10'],             role: '중무장 건쉽' },
  b1b:       { key: 'b1b',       nation: 'usa', gen: '4',   genIdx: 1, col: 2, row: 4, cost: 55,  prereq: ['a10'],             role: '전략폭격기' },
  b2a:       { key: 'b2a',       nation: 'usa', gen: '5',   genIdx: 3, col: 3, row: 4, cost: 90,  prereq: ['b1b'],             role: '5세대 전익 스텔스폭격' },
  // [⚓ 함재 전투] Row 5~6
  f8e:       { key: 'f8e',       nation: 'usa', gen: '3',   genIdx: 0, col: 0, row: 5, cost: 0,   prereq: [],                      starter: true, role: '3세대 함재 전투' },
  f14d:      { key: 'f14d',      nation: 'usa', gen: '4',   genIdx: 1, col: 1, row: 5, cost: 28,  prereq: ['f8e'],                 role: '함재 장거리 요격' },
  f18c:      { key: 'f18c',      nation: 'usa', gen: '4',   genIdx: 1, col: 1, row: 6, cost: 22,  prereq: ['f8e', 'a4m'],          prereqMode: 'ANY', role: '4세대 함재 다목적' },
  f18:       { key: 'f18',       nation: 'usa', gen: '4.5', genIdx: 2, col: 2, row: 5, cost: 38,  prereq: ['f14d', 'f18c', 'a6e'], prereqMode: 'ANY', role: '4.5세대 함재 다목적' },
  f35c:      { key: 'f35c',      nation: 'usa', gen: '5',   genIdx: 3, col: 3, row: 5, cost: 70,  prereq: ['f18'],             role: '5세대 함재 스텔스' },
  f35c_nuke: { key: 'f35c_nuke', nation: 'usa', gen: '5',   genIdx: 3, col: 4, row: 5, cost: 90,  prereq: ['f35c'],            baseAc: 'f35c', role: '전술핵 타격' },
  f35b:      { key: 'f35b',      nation: 'usa', gen: '5',   genIdx: 3, col: 3, row: 6, cost: 65,  prereq: ['f18'],             role: 'STOVL 스텔스' },
  faxx:      { key: 'faxx',      nation: 'usa', gen: '6',   genIdx: 4, col: 4, row: 6, cost: 125, prereq: ['f35c', 'f35b'],    prereqMode: 'ANY', role: '6세대 함재 다목적' },
  // [⚓ 함재 공격] Row 7
  a4m:       { key: 'a4m',       nation: 'usa', gen: '3',   genIdx: 0, col: 0, row: 7, cost: 0,   prereq: [],                  starter: true, role: '3세대 함재 공격' },
  a6e:       { key: 'a6e',       nation: 'usa', gen: '4',   genIdx: 1, col: 1, row: 7, cost: 20,  prereq: ['a4m'],             role: '전천후 함재 폭격' },
  ea18g:     { key: 'ea18g',     nation: 'usa', gen: '4.5', genIdx: 2, col: 2, row: 7, cost: 40,  prereq: ['f18', 'a6e'],      prereqMode: 'ANY', baseAc: 'f18', role: '함재 전자전기' },
  // [★ 보스] Row 9 (bossStripHtml 별도 렌더)
  f22:       { key: 'f22',       nation: 'usa', gen: '5',   genIdx: 3, col: 0, row: 9, cost: 0,   prereq: [], bossKey: 'f22', bossHint: '에이스 보스 F-22A 격추 시 해금', role: '5세대 보스 제공기' },

  // 🇷🇺 USSR / Russia (20기: 공군전투 9 + 공군공격 5 + 해군함재 4 + 보스 2 · 무료 시작 3기)
  // [✈ 공군 전투] Row 0~1
  mig21:     { key: 'mig21',     nation: 'rus', gen: '3',   genIdx: 0, col: 0, row: 0, cost: 0,   prereq: [],                  starter: true, role: '3세대 경량 요격' },
  mig29smt:  { key: 'mig29smt',  nation: 'rus', gen: '4',   genIdx: 1, col: 1, row: 0, cost: 12,  prereq: ['mig21'],           role: '경량 전선 제공' },
  su27:      { key: 'su27',      nation: 'rus', gen: '4',   genIdx: 1, col: 2, row: 0, cost: 20,  prereq: ['mig29smt'],        role: '대형 제공기' },
  su47:      { key: 'su47',      nation: 'rus', gen: '4.5', genIdx: 2, col: 3, row: 0, cost: 38,  prereq: ['su27'],            role: '4.5세대 전진익 제공' },
  su75:      { key: 'su75',      nation: 'rus', gen: '5',   genIdx: 3, col: 4, row: 0, cost: 62,  prereq: ['su47', 'su30sm2'], prereqMode: 'ANY', role: '5세대 단발 스텔스' },
  pakdp:     { key: 'pakdp',     nation: 'rus', gen: '6',   genIdx: 4, col: 5, row: 0, cost: 98,  prereq: ['su75'],            role: '6세대 초고속 요격' },
  mig31:     { key: 'mig31',     nation: 'rus', gen: '4',   genIdx: 1, col: 1, row: 1, cost: 24,  prereq: ['mig21'],           role: '초고속 요격기' },
  mig31k:    { key: 'mig31k',    nation: 'rus', gen: '4',   genIdx: 1, col: 2, row: 1, cost: 44,  prereq: ['mig31'],           baseAc: 'mig31', role: '극초음속 타격기' },
  su30sm2:   { key: 'su30sm2',   nation: 'rus', gen: '4.5', genIdx: 2, col: 3, row: 1, cost: 40,  prereq: ['su27', 'mig31k'],  prereqMode: 'ANY', role: '4.5세대 3D TVC 다목적' },
  // [✈ 공군 공격] Row 2~3
  su17m4:    { key: 'su17m4',    nation: 'rus', gen: '3',   genIdx: 0, col: 0, row: 2, cost: 0,   prereq: [],                  starter: true, role: '3세대 가변익 공격' },
  su25sm3:   { key: 'su25sm3',   nation: 'rus', gen: '4',   genIdx: 1, col: 1, row: 2, cost: 14,  prereq: ['su17m4'],          role: '중장갑 CAS' },
  su24:      { key: 'su24',      nation: 'rus', gen: '4',   genIdx: 1, col: 2, row: 2, cost: 24,  prereq: ['su25sm3'],         role: '전술폭격기' },
  su34:      { key: 'su34',      nation: 'rus', gen: '4.5', genIdx: 2, col: 3, row: 2, cost: 40,  prereq: ['su24'],            role: '전투폭격기' },
  tu22:      { key: 'tu22',      nation: 'rus', gen: '4',   genIdx: 1, col: 3, row: 3, cost: 52,  prereq: ['su24'],            role: '초음속 폭격기' },
  tu160m2:   { key: 'tu160m2',   nation: 'rus', gen: '4.5', genIdx: 2, col: 4, row: 3, cost: 72,  prereq: ['tu22'],            role: '4.5세대 초음속 전략폭격' },
  su24mp:    { key: 'su24mp',    nation: 'rus', gen: '4',   genIdx: 1, col: 2, row: 3, cost: 34,  prereq: ['su24'],            baseAc: 'su24', role: '4세대 전용 전자전기' },
  pakda:     { key: 'pakda',     nation: 'rus', gen: '6',   genIdx: 4, col: 5, row: 2, cost: 106, prereq: ['su34', 'tu160m2'], prereqMode: 'ANY', role: '6세대 전익 전략타격' },
  // [⚓ 해군 함재] Row 4
  yak38m:    { key: 'yak38m',    nation: 'rus', gen: '3',   genIdx: 0, col: 0, row: 4, cost: 0,   prereq: [],                  starter: true, role: '3세대 함재 STOVL' },
  yak141:    { key: 'yak141',    nation: 'rus', gen: '4',   genIdx: 1, col: 1, row: 4, cost: 20,  prereq: ['yak38m'],          role: '초음속 함재 STOVL' },
  su33:      { key: 'su33',      nation: 'rus', gen: '4',   genIdx: 1, col: 2, row: 4, cost: 28,  prereq: ['yak141', 'su27'],  prereqMode: 'ANY', role: '함상 대형 제공기' },
  mig29kr:   { key: 'mig29kr',   nation: 'rus', gen: '4.5', genIdx: 2, col: 3, row: 4, cost: 38,  prereq: ['su33'],            role: '4.5세대 함재 다목적' },
  // [★ 보스] Row 6 (bossStripHtml 별도 렌더)
  su35:      { key: 'su35',      nation: 'rus', gen: '4.5', genIdx: 2, col: 0, row: 6, cost: 0,   prereq: [], bossKey: 'su35', bossHint: '에이스 보스 Su-35S 격추 시 해금', role: '4.5++ 보스 제공기' },
  su57:      { key: 'su57',      nation: 'rus', gen: '5',   genIdx: 3, col: 1, row: 6, cost: 0,   prereq: [], bossKey: 'su57', bossHint: '에이스 보스 Su-57 격추 시 해금', role: '5세대 보스 스텔스' },

  // 🇰🇷 South Korea (8기: KF-16U 기준 국산 스텔스 라인 / F-15K 전폭 라인 2분기 · 무료 시작 1기 · 최단 5G 145 KP)
  kf5e:      { key: 'kf5e',      nation: 'rok', gen: '3',   genIdx: 0, col: 0, row: 0, cost: 0,  prereq: [],                  starter: true, role: '3세대 경량 기본기' },
  fa50:      { key: 'fa50',      nation: 'rok', gen: '4',   genIdx: 1, col: 1, row: 0, cost: 10, prereq: ['kf5e'],            role: '경공격·다목적' },
  kf16u:     { key: 'kf16u',     nation: 'rok', gen: '4.5', genIdx: 2, col: 2, row: 0, cost: 22, prereq: ['fa50'],            role: 'AESA 다목적' },
  kf21:      { key: 'kf21',      nation: 'rok', gen: '4.5', genIdx: 2, col: 3, row: 0, cost: 30, prereq: ['kf16u', 'f15k'],   prereqMode: 'ANY', role: '4.5세대 국산 제공' },
  kf21_b2:   { key: 'kf21_b2',   nation: 'rok', gen: '4.5', genIdx: 2, col: 4, row: 0, cost: 35, prereq: ['kf21'],            role: '완전 다목적' },
  kf21_b3:   { key: 'kf21_b3',   nation: 'rok', gen: '5',   genIdx: 3, col: 5, row: 0, cost: 48, prereq: ['kf21_b2'],         role: '5세대 스텔스' },
  f15k:      { key: 'f15k',      nation: 'rok', gen: '4.5', genIdx: 2, col: 3, row: 1, cost: 32, prereq: ['kf16u'],           role: '대형 전폭·제공' },
  f15k_upg:  { key: 'f15k_upg',  nation: 'rok', gen: '4.5', genIdx: 2, col: 4, row: 1, cost: 52, prereq: ['f15k'],            role: 'AESA·EPAWSS 전폭' },
  f35a_rok:  { key: 'f35a_rok',  nation: 'rok', gen: '5',   genIdx: 3, col: 5, row: 1, cost: 72, prereq: ['kf16u', 'f15k_upg'], prereqMode: 'ANY', role: '5세대 공군 스텔스' },
  kfxx:      { key: 'kfxx',      nation: 'rok', gen: '6',   genIdx: 4, col: 6, row: 0, cost: 105,prereq: ['kf21_b3', 'f15k_upg', 'f35a_rok'], prereqMode: 'ANY', role: '6세대 국산 전폭' },

  // 🇪🇺 Europe (16기: 공군전투 7 + 공군공격 3 + 해군함재 6 · 무료 시작 3기)
  // [✈ 공군 전투] Row 0~1 (Rafale C F4/F5 공군 전용 분리)
  mirage3:        { key: 'mirage3',        nation: 'eur', gen: '3',   genIdx: 0, col: 0, row: 0, cost: 0,   prereq: [],                           starter: true, role: '3세대 순수 델타' },
  m2000:          { key: 'm2000',          nation: 'eur', gen: '4',   genIdx: 1, col: 1, row: 0, cost: 20,  prereq: ['mirage3'],                  role: '4세대 FBW 델타' },
  ef2000:         { key: 'ef2000',         nation: 'eur', gen: '4.5', genIdx: 2, col: 2, row: 0, cost: 35,  prereq: ['m2000'],                    role: '슈퍼크루즈 제공' },
  f35a_eur:       { key: 'f35a_eur',       nation: 'eur', gen: '5',   genIdx: 3, col: 3, row: 0, cost: 72,  prereq: ['ef2000', 'harrier2p'],      prereqMode: 'ANY', role: '유럽 5세대 스텔스' },
  gcap:           { key: 'gcap',           nation: 'eur', gen: '6',   genIdx: 4, col: 4, row: 0, cost: 134, prereq: ['f35a_eur', 'f35b_eur', 'gripen_e'], prereqMode: 'ANY', role: '6세대 템페스트 제공' },
  rafale:         { key: 'rafale',         nation: 'eur', gen: '4.5', genIdx: 2, col: 2, row: 1, cost: 40,  prereq: ['m2000'],                    role: '공군 옴니롤' },
  rafale_f5:      { key: 'rafale_f5',      nation: 'eur', gen: '4.5', genIdx: 2, col: 3, row: 1, cost: 64,  prereq: ['rafale'],                   role: '공군 차세대 옴니롤' },
  // [✈ 공군 공격] Row 2
  jaguar:         { key: 'jaguar',         nation: 'eur', gen: '3',   genIdx: 0, col: 0, row: 2, cost: 0,   prereq: [],                           starter: true, role: '3세대 공군 공격' },
  tornado_ids:    { key: 'tornado_ids',    nation: 'eur', gen: '4',   genIdx: 1, col: 1, row: 2, cost: 20,  prereq: ['jaguar'],                   role: '4세대 가변익 전폭' },
  tornado_gr4:    { key: 'tornado_gr4',    nation: 'eur', gen: '4.5', genIdx: 2, col: 2, row: 2, cost: 36,  prereq: ['tornado_ids'],              role: '4.5세대 정밀타격' },
  tornado_ecr:    { key: 'tornado_ecr',    nation: 'eur', gen: '4.5', genIdx: 2, col: 3, row: 2, cost: 42,  prereq: ['tornado_ids', 'tornado_gr4'], prereqMode: 'ANY', baseAc: 'tornado_gr4', role: '4.5세대 전자전·SEAD' },
  // [⚓ 해군 함재] Row 3~4
  harrier_gr3:    { key: 'harrier_gr3',    nation: 'eur', gen: '3',   genIdx: 0, col: 0, row: 3, cost: 0,   prereq: [],                           starter: true, role: '3세대 함재 VIFF' },
  harrier_na:     { key: 'harrier_na',     nation: 'eur', gen: '4',   genIdx: 1, col: 1, row: 3, cost: 20,  prereq: ['harrier_gr3'],              role: '야간정밀 VIFF' },
  harrier2p:      { key: 'harrier2p',      nation: 'eur', gen: '4.5', genIdx: 2, col: 2, row: 3, cost: 32,  prereq: ['harrier_na'],               role: 'APG-65 VIFF 공격' },
  f35b_eur:       { key: 'f35b_eur',       nation: 'eur', gen: '5',   genIdx: 3, col: 3, row: 3, cost: 72,  prereq: ['harrier2p', 'rafale_m'],    prereqMode: 'ANY', role: '영·이 해군 STOVL' },
  super_etendard: { key: 'super_etendard', nation: 'eur', gen: '4',   genIdx: 1, col: 1, row: 4, cost: 20,  prereq: ['harrier_gr3'],              role: '함재 대함 공격' },
  rafale_m:       { key: 'rafale_m',       nation: 'eur', gen: '4.5', genIdx: 2, col: 2, row: 4, cost: 40,  prereq: ['super_etendard'],           role: '4.5세대 함재 옴니롤' },
  fcas:           { key: 'fcas',           nation: 'eur', gen: '6',   genIdx: 4, col: 4, row: 4, cost: 108, prereq: ['rafale_m', 'rafale_f5'],    prereqMode: 'ANY', role: '6세대 함재 옴니롤' },
  // [🇸🇪 스웨덴 사브] Row 5
  j35j:           { key: 'j35j',           nation: 'eur', gen: '3',   genIdx: 0, col: 0, row: 5, cost: 0,   prereq: [],                           starter: true, role: '3세대 이중델타 코브라' },
  ja37:           { key: 'ja37',           nation: 'eur', gen: '4',   genIdx: 1, col: 1, row: 5, cost: 20,  prereq: ['j35j'],                     role: '4세대 역추진 카나드' },
  gripen_c:       { key: 'gripen_c',       nation: 'eur', gen: '4.5', genIdx: 2, col: 2, row: 5, cost: 24,  prereq: ['ja37'],                     role: '4.5세대 도로기지 경량기' },
  gripen_e:       { key: 'gripen_e',       nation: 'eur', gen: '4.5', genIdx: 2, col: 3, row: 5, cost: 30,  prereq: ['gripen_c'],                 role: '4.5세대 광각 AESA·EW' },

  // 🇨🇳 China (15기: 공군전투 6[+J-16D] + 해군함재 3 + 공군공격·폭격 6[+H-6K/H-20] · 무료 시작 2기)
  // [✈ 공군 전투] Row 0
  j7e:       { key: 'j7e',       nation: 'chn', gen: '3',   genIdx: 0, col: 0, row: 0, cost: 0,   prereq: [],                     starter: true, role: '3세대 이중델타' },
  j10a:      { key: 'j10a',      nation: 'chn', gen: '4',   genIdx: 1, col: 1, row: 0, cost: 16,  prereq: ['j7e'],                role: '4세대 카나드 다목적' },
  j10c:      { key: 'j10c',      nation: 'chn', gen: '4.5', genIdx: 2, col: 2, row: 0, cost: 30,  prereq: ['j10a'],               role: '4.5세대 AESA 다목적' },
  j16:       { key: 'j16',       nation: 'chn', gen: '4.5', genIdx: 2, col: 2, row: 1, cost: 35,  prereq: ['j10a'],               role: '대형 쌍발 전폭' },
  j16d:      { key: 'j16d',      nation: 'chn', gen: '4.5', genIdx: 2, col: 3, row: 1, cost: 44,  prereq: ['j16'],                baseAc: 'j16', role: '4.5세대 광역 전자전기' },
  j20:       { key: 'j20',       nation: 'chn', gen: '5',   genIdx: 3, col: 4, row: 0, cost: 75,  prereq: ['j16', 'j15t', 'j16d'], prereqMode: 'ANY', role: '5세대 장거리 스텔스' },
  j50:       { key: 'j50',       nation: 'chn', gen: '6',   genIdx: 4, col: 5, row: 0, cost: 100, prereq: ['j20', 'j35'],         prereqMode: 'ANY', role: '6세대 무미익 람다익' },
  // [⚓ 해군 함재] Row 1~2 (3세대 함재기 부재 — 4세대 공군기 J-10C에서 분기 · J-15DT는 Row 2로 분리)
  j15:       { key: 'j15',       nation: 'chn', gen: '4',   genIdx: 1, col: 2, row: 2, cost: 24,  prereq: ['j10a'],               role: '4세대 함재 전투' },
  j15t:      { key: 'j15t',      nation: 'chn', gen: '4.5', genIdx: 2, col: 3, row: 2, cost: 40,  prereq: ['j15'],                role: '4.5세대 EMALS AESA' },
  j15dt:     { key: 'j15dt',     nation: 'chn', gen: '4.5', genIdx: 2, col: 3, row: 3, cost: 46,  prereq: ['j15t'],               baseAc: 'j15t', role: '4.5세대 CATOBAR 함재 전자전' },
  j35:       { key: 'j35',       nation: 'chn', gen: '5',   genIdx: 3, col: 4, row: 2, cost: 66,  prereq: ['j15t', 'j15dt'],      prereqMode: 'ANY', role: '5세대 EMALS 스텔스' },
  // [✈ 공군 공격·폭격] Row 3~4
  q5e:       { key: 'q5e',       nation: 'chn', gen: '3',   genIdx: 0, col: 0, row: 4, cost: 0,   prereq: [],                     starter: true, role: '3세대 공군 공격' },
  jh7a:      { key: 'jh7a',      nation: 'chn', gen: '4',   genIdx: 1, col: 1, row: 4, cost: 20,  prereq: ['q5e'],                role: '4세대 쌍발 전폭' },
  jh7a2:     { key: 'jh7a2',     nation: 'chn', gen: '4.5', genIdx: 2, col: 2, row: 4, cost: 36,  prereq: ['jh7a'],               role: '4.5세대 정밀전폭' },
  j36:       { key: 'j36',       nation: 'chn', gen: '6',   genIdx: 4, col: 5, row: 4, cost: 112, prereq: ['jh7a2', 'j20', 'h20'], prereqMode: 'ANY', role: '6세대 3발 대형타격' },
  h6k:       { key: 'h6k',       nation: 'chn', gen: '4',   genIdx: 1, col: 2, row: 5, cost: 38,  prereq: ['jh7a'],               role: '4세대 장거리 미사일폭격' },
  h20:       { key: 'h20',       nation: 'chn', gen: '5',   genIdx: 3, col: 4, row: 5, cost: 82,  prereq: ['h6k', 'jh7a2'],       prereqMode: 'ANY', role: '5세대 전익 스텔스폭격' },

  // 🇯🇵 Japan (9기: 방공제공 5 + 지원대함 2 + 함재·실증 2 · 무료 시작 2기)
  // [✈ 방공 제공] Row 0
  f4ej_kai:  { key: 'f4ej_kai',  nation: 'jpn', gen: '3',   genIdx: 0, col: 0, row: 0, cost: 0,   prereq: [],                     starter: true, role: '3세대 방공·대함 개량' },
  f15j:      { key: 'f15j',      nation: 'jpn', gen: '4',   genIdx: 1, col: 1, row: 0, cost: 22,  prereq: ['f4ej_kai'],           role: '4세대 방공 주력' },
  f15jsi:    { key: 'f15jsi',    nation: 'jpn', gen: '4.5', genIdx: 2, col: 2, row: 0, cost: 48,  prereq: ['f15j'],               role: '4.5세대 슈퍼 요격기' },
  f35a_jp:   { key: 'f35a_jp',   nation: 'jpn', gen: '5',   genIdx: 3, col: 3, row: 0, cost: 72,  prereq: ['f15jsi', 'f2a'],      prereqMode: 'ANY', role: '5세대 공자대 스텔스' },
  f3_jp:     { key: 'f3_jp',     nation: 'jpn', gen: '6',   genIdx: 4, col: 4, row: 0, cost: 108, prereq: ['f35a_jp', 'f35b_jp'], prereqMode: 'ANY', role: '6세대 제공·대함타격' },
  // [✈ 지원 대함] Row 1
  f1_jp:     { key: 'f1_jp',     nation: 'jpn', gen: '3',   genIdx: 0, col: 0, row: 1, cost: 0,   prereq: [],                     starter: true, role: '3세대 초음속 대함지원' },
  f2a:       { key: 'f2a',       nation: 'jpn', gen: '4.5', genIdx: 2, col: 2, row: 1, cost: 36,  prereq: ['f1_jp', 'f4ej_kai'],  prereqMode: 'ANY', role: '4.5세대 AESA 대함특화' },
  // [⚓ 함재·실증] Row 2
  x2_jp:     { key: 'x2_jp',     nation: 'jpn', gen: '4.5', genIdx: 2, col: 2, row: 2, cost: 42,  prereq: ['f1_jp', 'f15j'],      prereqMode: 'ANY', role: '4.5세대 3D TVC 실증기' },
  f35b_jp:   { key: 'f35b_jp',   nation: 'jpn', gen: '5',   genIdx: 3, col: 3, row: 2, cost: 70,  prereq: ['f2a', 'x2_jp'],       prereqMode: 'ANY', role: '5세대 이즈모 STOVL' },

  // ★ Boss & 6-Nation Combined Superplanes (6기 — X-02S는 에이스 컴뱃 설정상 "5세대"로 분류(gen 표기)하지만 센서·제원·내부 세대 처리(genIdx)는 6세대급, 멀티플레이 PT 비용만 mpCost로 5.0 · ADF-11F 자동 해금 조건 불변!)
  x40:       { key: 'x40',       nation: 'boss', gen: '6', genIdx: 4, col: 0, row: 0, cost: 0, prereq: [], bossKey: 'x40',    bossHint: '에이스 보스 X-40 Nightmare 격추 시 해금', role: '6세대 박스윙 슈퍼플레인' },
  cfa44:     { key: 'cfa44',     nation: 'boss', gen: '6', genIdx: 4, col: 1, row: 0, cost: 0, prereq: [], bossKey: 'cfa44',  bossHint: 'SP1 아스널 버드 작전 완수 시 해금', role: '6세대 ADMM / EML 슈퍼플레인' },
  pwmk1:     { key: 'pwmk1',     nation: 'boss', gen: '6', genIdx: 4, col: 2, row: 0, cost: 0, prereq: [], bossKey: 'pwmk1',  bossHint: 'SP4 샹들리에 작전 완수 시 해금', role: '6세대 코디움 레일건 실험기' },
  adfx02:    { key: 'adfx02',    nation: 'boss', gen: '6', genIdx: 4, col: 3, row: 0, cost: 0, prereq: [], bossKey: 'adfx02', bossHint: 'SP6 파이널 미션 모르간 격추 시 해금', role: '6세대 TLS / MPBM 실험기' },
  x02s:      { key: 'x02s',      nation: 'boss', gen: '5', genIdx: 4, mpCost: 5.0, col: 4, row: 0, cost: 0, combinedCost: 350, prereq: [], role: '5세대 스위치블레이드 전진익' },
  adf11f:    { key: 'adf11f',    nation: 'boss', gen: '7', genIdx: 5, col: 5, row: 0, cost: 0, prereq: [], autoUnlockReqs: ['f47', 'pakdp', 'gcap', 'j50', 'x02s'], role: '7세대 유무인 코어분리 슈퍼기' },

  // ★ 1~2세대 클래식 제트기 (무료 지급 · 멀티 0.5 PT · 기총 기수 정렬 특화 · 국가/역할군별 1기씩)
  // 🇺🇸 USA Classic (공군전투 / 공군공격 / 함재전투 / 함재공격)
  f86f:      { key: 'f86f',      nation: 'usa', gen: '1', genIdx: -1, col: 0, row: 8, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 공군 전투 (무료)' },
  f84f:      { key: 'f84f',      nation: 'usa', gen: '1', genIdx: -1, col: 1, row: 8, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 공군 공격 (무료)' },
  f9f:       { key: 'f9f',       nation: 'usa', gen: '1', genIdx: -1, col: 2, row: 8, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 함재 전투 (무료)' },
  fj4b:      { key: 'fj4b',      nation: 'usa', gen: '1', genIdx: -1, col: 3, row: 8, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 함재 공격 (무료)' },
  // 🇷🇺 RUS Classic (공군전투 / 공군공격 — 1~2G 함재 제트기 없음)
  mig17f:    { key: 'mig17f',    nation: 'rus', gen: '1', genIdx: -1, col: 0, row: 5, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 공군 전투 (무료)' },
  mig19s:    { key: 'mig19s',    nation: 'rus', gen: '2', genIdx: -1, col: 1, row: 5, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '2G 공군 공격·요격 (무료)' },
  // 🇰🇷 ROK Classic (공군전투)
  f86f_rok:  { key: 'f86f_rok',  nation: 'rok', gen: '1', genIdx: -1, col: 0, row: 2, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 공군 전투 (무료)' },
  // 🇪🇺 EUR Classic (공군전투 / 공군공격 / 해군함재 / 스웨덴 사브)
  hunter_f6: { key: 'hunter_f6', nation: 'eur', gen: '1', genIdx: -1, col: 0, row: 6, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 공군 전투 (무료)' },
  mystere4:  { key: 'mystere4',  nation: 'eur', gen: '1', genIdx: -1, col: 1, row: 6, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 공군 공격 (무료)' },
  sea_hawk:  { key: 'sea_hawk',  nation: 'eur', gen: '1', genIdx: -1, col: 2, row: 6, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 해군 함재 (무료)' },
  j29f:      { key: 'j29f',      nation: 'eur', gen: '1', genIdx: -1, col: 3, row: 6, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 스웨덴 사브 (무료)' },
  // 🇨🇳 CHN Classic (공군전투 / 공군공격 — 1~2G 함재기 없음)
  j5:        { key: 'j5',        nation: 'chn', gen: '1', genIdx: -1, col: 0, row: 6, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 공군 전투 (무료)' },
  j6:        { key: 'j6',        nation: 'chn', gen: '2', genIdx: -1, col: 1, row: 6, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '2G 공군 공격·전투 (무료)' },
  // 🇯🇵 JPN Classic (방공제공 — 1~2G 대함지원·함재기 없음)
  f86f_jp:   { key: 'f86f_jp',   nation: 'jpn', gen: '1', genIdx: -1, col: 0, row: 3, cost: 0, prereq: [], starter: true, isClassicJet: true, role: '1G 방공 제공 (무료)' },

  // ★ 멀티·싱글 전술·전략 정찰기 (RECON · 공방전 2.0 PT · 정찰 포드 다중 스캔 피해 ×2.0 / 본진 ×1.5 · 특수기 조기경보)
  sr71a:        { key: 'sr71a',        nation: 'usa', gen: '4', genIdx: 1, col: 1, row: 9, cost: 28, prereq: ['f4e'],     isRecon: true, role: '전략 초고속 정찰 (M3.2)' },
  mig25rb:      { key: 'mig25rb',      nation: 'rus', gen: '4', genIdx: 1, col: 1, row: 6, cost: 26, prereq: ['mig21'],   isRecon: true, role: '요격 겸용 초고속 정찰 (M3.0+)' },
  tornado_gr4a: { key: 'tornado_gr4a', nation: 'eur', gen: '4', genIdx: 1, col: 1, row: 7, cost: 24, prereq: ['tornado_ids'], isRecon: true, role: '초저공 TFR 전술정찰' },
  j8fr:         { key: 'j8fr',         nation: 'chn', gen: '4', genIdx: 1, col: 1, row: 7, cost: 22, prereq: ['j7e'],     isRecon: true, role: '전투 겸용 전술정찰' },

  // ★ 진영별 공격헬기 · 수송헬기 6종 (회전익 전용 물리 · 공방전 합동 전술 특화)
  uh60m:        { key: 'uh60m',        nation: 'usa', gen: '4',   genIdx: 1, col: 0, row: 10, cost: 0,  prereq: [],           starter: true, isHeli: true, role: '전술 수송·공병 헬기' },
  ch53k:        { key: 'ch53k',        nation: 'usa', gen: '4.5', genIdx: 2, col: 2, row: 10, cost: 30, prereq: ['uh60m'],    isHeli: true, role: '3발 대형 수송헬기' },
  ah64e:        { key: 'ah64e',        nation: 'usa', gen: '4.5', genIdx: 2, col: 1, row: 10, cost: 26, prereq: ['uh60m'],    isHeli: true, role: '롱보우 공격헬기' },
  mi8amtsh:     { key: 'mi8amtsh',     nation: 'rus', gen: '4',   genIdx: 1, col: 0, row: 7,  cost: 0,  prereq: [],           starter: true, isHeli: true, role: '전술 수송·공병 헬기' },
  ka52:         { key: 'ka52',         nation: 'rus', gen: '4.5', genIdx: 2, col: 1, row: 7,  cost: 26, prereq: ['mi8amtsh'], isHeli: true, role: '동축반전 공격헬기' },
  z20:          { key: 'z20',          nation: 'chn', gen: '4',   genIdx: 1, col: 0, row: 8,  cost: 0,  prereq: [],           starter: true, isHeli: true, role: '전술 수송·공병 헬기' },
  z10me:        { key: 'z10me',        nation: 'chn', gen: '4.5', genIdx: 2, col: 1, row: 8,  cost: 26, prereq: ['z20'],      isHeli: true, role: 'MMW 레이더 공격헬기' },
};

// 특수목적기(전자전기·핵타격기·극초음속 타격기 등)는 원형기(baseAc)의 세대를 자동 상속
for (const k in TECH_TREE_AIRCRAFT) {
  const n = TECH_TREE_AIRCRAFT[k];
  if (n && n.baseAc && TECH_TREE_AIRCRAFT[n.baseAc]) {
    const base = TECH_TREE_AIRCRAFT[n.baseAc];
    n.gen = base.gen;
    n.genIdx = base.genIdx;
  }
}

const TECH_TREE_WEAPONS = {
  usa: [
    { id: 'us_aim9m',    sharedKey: 'aim9m',   name: 'AIM-9M',               cat: 'AAM',  cost: 0,  starter: true, desc: '기본 단거리 열추적 미사일' },
    { id: 'us_aim7m',                          name: 'AIM-7M Sparrow',       cat: 'AAM',  cost: 0,  starter: true, desc: '기본 반능동 중거리 미사일' },
    { id: 'us_dumb',                           name: 'Mk 83 / Mk 84',        cat: 'BOMB', cost: 0,  starter: true, desc: '기본 무유도 자유낙하 폭탄' },
    { id: 'us_aim9x',    sharedKey: 'aim9x',   name: 'AIM-9X Sidewinder',    cat: 'AAM',  cost: 10, desc: 'HMD 광각 TVC 열영상 단거리 미사일' },
    { id: 'us_aim7p',                          name: 'AIM-7P Sparrow',       cat: 'AAM',  cost: 10, desc: '데이터링크 개량 반능동 중거리 미사일' },
    { id: 'us_aim120c',  sharedKey: 'aim120c', name: 'AIM-120C AMRAAM',      cat: 'AAM',  cost: 15, desc: '중거리 능동 레이더 유도(ARH) 미사일' },
    { id: 'us_aim54',                          name: 'AIM-54C Phoenix',      cat: 'AAM',  cost: 20, desc: 'F-14D 전용 155km 초장거리 함대방공 능동 레이더 미사일' },
    { id: 'us_aim120d',  sharedKey: 'aim120d', name: 'AIM-120D AMRAAM',      cat: 'AAM',  cost: 30, grants: ['us_aim120c'], desc: '장거리 양방향 데이터링크 최신형 AMRAAM' },
    { id: 'us_aim174',                         name: 'AIM-174B Gunslinger',  cat: 'AAM',  cost: 34, grants: ['us_aim120c'], desc: 'F/A-18E 전용 SM-6 공중발사 200km+ 초장거리 AESA 고고도 요격 미사일' },
    { id: 'us_aim260',                         name: 'AIM-260 JATM',         cat: 'AAM',  cost: 40, grants: ['us_aim120d', 'us_aim120c'], desc: 'F-47 차세대 이중펄스 초장거리 공대공 미사일' },
    { id: 'us_gbu27',    sharedKey: 'gbu27',   name: 'GBU-27 Paveway III',   cat: 'A2G',  cost: 12, desc: 'F-117A 내부 무장창 전용 2,000lb 레이저 유도 관통 폭탄' },
    { id: 'us_jdam',     sharedKey: 'jdam',    name: 'GBU-31 / 32 JDAM',     cat: 'A2G',  cost: 15, desc: 'GPS/INS 정밀유도폭탄 패키지' },
    { id: 'us_jsow',     sharedKey: 'jsow',    name: 'AGM-154C JSOW',        cat: 'A2G',  cost: 22, desc: '64km급 저피탐 스텔스 활공 유도탄' },
    { id: 'us_sdb',      sharedKey: 'sdb',     name: 'GBU-39 SDB',           cat: 'A2G',  cost: 25, desc: '소구경 다표적 활공폭탄(M키 좌표 지정)' },
    { id: 'us_standoff',                       name: 'AGM-65·88 / JASSM / LRASM', cat: 'A2G', cost: 25, desc: '정밀 대지·대레이더·스텔스 순항·대함 미사일' },
    { id: 'us_cluster',  sharedKey: 'cbu105',  name: 'CBU-87 / CBU-105 WCMD',cat: 'BOMB', cost: 25, desc: '저고도 집중 CBU-87 및 2단 40스키트 EFP CBU-105 WCMD' },
    { id: 'us_cbu58',    sharedKey: 'cbu58',   name: 'CBU-58B 고고도 광역 집속탄', cat: 'BOMB', cost: 22, desc: '1,550m 상공 개방 · 650발 BLU-63/B 자탄 반경 580m 융단 폭격' },
    { id: 'us_mop',                            name: 'GBU-57A/B MOP',        cat: 'SPEC', cost: 35, desc: 'B-2A 전용 30,000lb(13.6톤) 초대형 GPS 관통 벙커버스터 (최대 2발)' },
    { id: 'us_t12',                            name: 'T-12 Cloudmaker',      cat: 'BOMB', cost: 30, desc: 'XB-70A 내부 폭탄창 전용 43,600lb(19.8톤) 무유도 관통 지진탄 (반경 120m)' },
    { id: 'us_skybolt',                        name: 'GAM-87 Skybolt-C',     cat: 'SPEC', cost: 38, desc: 'XB-70A 외부 탑재 2단 공중발사 탄도미사일 · 재래식 탄두 각색 (맵 M키 좌표 지정)' },
    { id: 'us_nuke',                           name: 'B61-12 / B61-13',      cat: 'SPEC', cost: 45, desc: 'F-35C(Nuke) 전용 정밀 전술핵 활공폭탄' },
    { id: 'us_stinger',                        name: 'AIM-92 Stinger ATAS',  cat: 'AAM',  cost: 8,  desc: 'AH-64E·헬기용 2파장 IR/UV 단거리 자위 공대공 미사일' },
    { id: 'us_aim9d',                          name: 'AIM-9D',               cat: 'AAM',  cost: 0,  starter: true, desc: 'F-8E 해군형 후방 위주 열추적 미사일' },
    { id: 'us_aim9c',                          name: 'AIM-9C',               cat: 'AAM',  cost: 8,  desc: 'F-8E 전용 반능동 레이더(SARH) 사이드와인더' },
    { id: 'us_apkws',                          name: 'AGR-20 APKWS II',      cat: 'A2G',  cost: 15, desc: '70mm 로켓 레이저 유도 키트 · 소형 정밀 대전차탄' },
    { id: 'us_hellfire',                       name: 'AGM-114L/R Hellfire',  cat: 'A2G',  cost: 14, desc: 'AH-64E·UH-60M 전용 레이저/밀리미터파 정밀 대전차 미사일' },
  ],
  rus: [
    { id: 'ru_r60m',                           name: 'R-60M (아피드)',        cat: 'AAM',  cost: 0,  starter: true, desc: '기본 3세대 단거리 열추적 미사일 (MiG-21bis / Su-24M)' },
    { id: 'ru_r27er',                          name: 'R-3R / R-27ER',        cat: 'AAM',  cost: 0,  starter: true, desc: '기본 반능동 레이더 중·장거리 미사일' },
    { id: 'ru_dumb',                           name: 'FAB-1500 / KAB-500',   cat: 'BOMB', cost: 0,  starter: true, desc: '기본 고폭 폭탄 및 표준 공대지 폭장' },
    { id: 'ru_r73',                            name: 'R-73 (아처)',           cat: 'AAM',  cost: 10, desc: 'HMD 광각 TVC 단거리 열추적 미사일 (4세대+ 주력)' },
    { id: 'ru_r74m',                           name: 'R-74M',                cat: 'AAM',  cost: 15, grants: ['ru_r73'], desc: '개량형 초고기동 단거리 IR 미사일' },
    { id: 'ru_r27et',                          name: 'R-27ET',               cat: 'AAM',  cost: 15, desc: '장거리 패시브 열추적 기습 미사일' },
    { id: 'ru_r77_1',                          name: 'R-77-1 (RVV-SD)',      cat: 'AAM',  cost: 15, desc: '격자핀 중거리 능동 레이더 미사일' },
    { id: 'ru_r77m',                           name: 'R-77M',                cat: 'AAM',  cost: 30, grants: ['ru_r77_1'], desc: '이중펄스 AESA 차세대 장거리 ARH 미사일' },
    { id: 'ru_r37m',                           name: 'R-37M (RVV-BD)',       cat: 'AAM',  cost: 35, desc: '극초음속 초장거리 요격 미사일' },
    { id: 'ru_guided_ag',                      name: 'UMPK / Vikhr / Kh-29·31P·35', cat: 'A2G', cost: 20, desc: '활공폭탄·레이저 대전차·대레이더·대함 패키지' },
    { id: 'ru_kh25mr',                         name: 'Kh-25MR (GMTI)',        cat: 'A2G',  cost: 22, desc: 'GMTI 공대지 레이더 락온 필수 · 마하 2.4 전천후 라디오 커맨드 공대지 미사일' },
    { id: 'ru_cluster',                        name: 'RBK-500 / PBK-500U 드렐', cat: 'BOMB', cost: 25, desc: '저고도 집중 RBK-500 및 2단 40EFP 활공 자탄 PBK-500U 드렐' },
    { id: 'ru_rbk500ao', sharedKey: 'rbk500ao',name: 'RBK-500 AO-2.5RT 광역 집속탄', cat: 'BOMB', cost: 22, desc: '1,650m 상공 개방 · 108발 고폭파편 자탄 반경 620m 융단 폭격' },
    { id: 'ru_cruise',                         name: 'Kh-59 / Kh-69 순항',    cat: 'A2G',  cost: 30, desc: '장거리 저피탐 지형추적 공대지 순항미사일' },
    { id: 'ru_kh101',                          name: 'Kh-101 전략 스텔스 순항', cat: 'SPEC', cost: 36, desc: 'PAK DA 전용 초저피탐·초저공 장거리 전략 순항미사일 (방공 회피 최상)' },
    { id: 'ru_kinzhal',                        name: 'Kh-47M2 킨잘',          cat: 'SPEC', cost: 40, desc: 'MiG-31K / Tu-22M3 극초음속 탄도미사일' },
    { id: 'ru_igla_s',                         name: '9K338 Igla-S',          cat: 'AAM',  cost: 8,  desc: 'Ka-52·Mi-8AMTSh 전용 2파장 IR/UV 단거리 자위 미사일' },
  ],
  rok: [
    { id: 'kr_aim9m',    sharedKey: 'aim9m',   name: 'AIM-9M',               cat: 'AAM',  cost: 0,  starter: true, desc: '기본 단거리 열추적 미사일' },
    { id: 'kr_dumb',                           name: 'Mk 83 / Mk 84',        cat: 'BOMB', cost: 0,  starter: true, desc: '기본 무유도 자유낙하 폭탄' },
    { id: 'kr_aim9x',    sharedKey: 'aim9x',   name: 'AIM-9X Sidewinder',    cat: 'AAM',  cost: 10, desc: 'JHMCS 연동 광각 단거리 열영상 미사일' },
    { id: 'kr_irist',    sharedKey: 'iris_t',  name: 'IRIS-T',               cat: 'AAM',  cost: 15, desc: 'KF-21 초고기동 TVC IIR 미사일' },
    { id: 'kr_aim120c',  sharedKey: 'aim120c', name: 'AIM-120C AMRAAM',      cat: 'AAM',  cost: 15, desc: '중거리 능동 레이더 유도 미사일' },
    { id: 'kr_aim120d',  sharedKey: 'aim120d', name: 'AIM-120D AMRAAM',      cat: 'AAM',  cost: 30, grants: ['kr_aim120c'], desc: '최신 장거리 데이터링크 AMRAAM' },
    { id: 'kr_meteor',   sharedKey: 'meteor',  name: 'Meteor',               cat: 'AAM',  cost: 35, desc: '덕티드 램제트 초장거리 NEZ 공대공 미사일' },
    { id: 'kr_jdam',     sharedKey: 'jdam',    name: 'JDAM / KGGB 활공폭탄',  cat: 'A2G',  cost: 15, desc: 'GPS 유도폭탄 및 한국형 초장거리 활공폭탄' },
    { id: 'kr_jsow',     sharedKey: 'jsow',    name: 'AGM-154C JSOW',        cat: 'A2G',  cost: 22, desc: '64km급 저피탐 스텔스 활공 유도탄' },
    { id: 'kr_sdb',      sharedKey: 'sdb',     name: 'GBU-39 SDB',           cat: 'A2G',  cost: 25, desc: '내부창·다연장 소구경 정밀 활공폭탄' },
    { id: 'kr_standoff',                       name: 'SLAM-ER / TAURUS / 천룡 ALCM', cat: 'A2G', cost: 25, desc: 'F-15K 전용 SLAM-ER·타우러스, KF-21 전용 천룡 및 대지·대함 패키지' },
    { id: 'kr_cluster',  sharedKey: 'cbu105',  name: 'CBU-87 / CBU-105 WCMD',cat: 'BOMB', cost: 25, desc: '저고도 집중 CBU-87 및 BLU-108 40스키트 EFP 지능형 확산탄' },
    { id: 'kr_cbu58',    sharedKey: 'cbu58',   name: 'CBU-58B 고고도 광역 집속탄', cat: 'BOMB', cost: 22, desc: '1,550m 상공 개방 · 650발 BLU-63/B 자탄 반경 580m 융단 폭격' },
  ],
  eur: [
    { id: 'eu_magic1',                         name: 'Magic 1',              cat: 'AAM',  cost: 0,  starter: true, desc: '후방 위주 단거리 열추적 미사일 (Mirage IIIE)' },
    { id: 'eu_bk90',                           name: 'BK90 Mjölner',         cat: 'BOMB', cost: 20, desc: 'Gripen 전용 활강 자탄 살포기' },
    { id: 'eu_magic2',                         name: 'Magic 2',              cat: 'AAM',  cost: 0,  starter: true, desc: '기본 단거리 열추적 미사일 (Mirage 2000-5F)' },
    { id: 'eu_r530',                           name: 'R.530 / Super 530D',   cat: 'AAM',  cost: 0,  starter: true, desc: '기본 반능동 레이더 중거리 미사일' },
    { id: 'eu_dumb',                           name: 'Mk 83 / Mk 84',        cat: 'BOMB', cost: 0,  starter: true, desc: '기본 무유도 자유낙하 폭탄' },
    { id: 'eu_aim9x',    sharedKey: 'aim9x',   name: 'AIM-9X Sidewinder',    cat: 'AAM',  cost: 10, desc: '유럽 F-35A 통합 광각 TVC 열영상 미사일' },
    { id: 'eu_mica_ir',                        name: 'MICA IR',              cat: 'AAM',  cost: 15, desc: '중·단거리 열영상 공대공 미사일 (Rafale / Mirage 2000-5F)' },
    { id: 'eu_irist',    sharedKey: 'iris_t',  name: 'IRIS-T',               cat: 'AAM',  cost: 15, desc: 'EF2000 초고기동 광각 IIR 미사일' },
    { id: 'eu_aim120c',  sharedKey: 'aim120c', name: 'AIM-120C AMRAAM',      cat: 'AAM',  cost: 15, desc: 'EF2000·유럽 F-35A 능동 레이더 중거리 미사일' },
    { id: 'eu_mica_em',                        name: 'MICA EM',              cat: 'AAM',  cost: 20, desc: '프랑스계 능동 레이더 공대공 미사일 (Rafale / M2000)' },
    { id: 'eu_mica_ir_ng',                     name: 'MICA IR NG',           cat: 'AAM',  cost: 25, grants: ['eu_mica_ir'], desc: '이중펄스 차세대 적외선 공대공 미사일' },
    { id: 'eu_mica_em_ng',                     name: 'MICA EM NG',           cat: 'AAM',  cost: 25, grants: ['eu_mica_em'], desc: '이중펄스 차세대 능동 레이더 미사일' },
    { id: 'eu_aim120d',  sharedKey: 'aim120d', name: 'AIM-120D AMRAAM',      cat: 'AAM',  cost: 30, grants: ['eu_aim120c'], desc: '유럽 F-35A 장거리 양방향 데이터링크 AMRAAM' },
    { id: 'eu_meteor',   sharedKey: 'meteor',  name: 'Meteor',               cat: 'AAM',  cost: 35, desc: '유럽 최강 덕티드 램제트 BVR 미사일' },
    { id: 'eu_aasm',     sharedKey: 'jdam',    name: 'AASM 해머 / GBU-32',   cat: 'A2G',  cost: 20, desc: '로켓 추진 정밀유도폭탄 및 유럽 표준 GPS 폭탄' },
    { id: 'eu_sdb',      sharedKey: 'sdb',     name: 'GBU-39 SDB',           cat: 'A2G',  cost: 25, desc: '유럽 F-35A·EF2000 소구경 정밀 활공폭탄' },
    { id: 'eu_spear3',                         name: 'MBDA SPEAR 3',         cat: 'A2G',  cost: 28, desc: '터보젯 추진 85km급 소형 스탠드오프 군집 미사일' },
    { id: 'eu_scalp',                          name: 'SCALP-EG / TAURUS / Exocet', cat: 'A2G', cost: 30, desc: '장거리 스텔스 순항미사일(SCALP/TAURUS KEPD 350) 및 대함미사일' },
    { id: 'eu_cbu58',    sharedKey: 'cbu58',   name: 'BL755 / CBU-58B 집속탄', cat: 'BOMB', cost: 20, desc: '영국 저고도 집중 BL755 및 고고도 초광역 CBU-58B 집속탄' },
    { id: 'eu_mw1',                            name: 'MW-1 초저공 살포 포드',  cat: 'SPEC', cost: 28, desc: '토네이도 전용 112연장 초저공 횡방향 자탄 살포 포드 (4,536발)' },
    { id: 'eu_brimstone', sharedKey: 'brimstone', name: 'MBDA Brimstone (GMTI)', cat: 'A2G', cost: 24, desc: 'GMTI 공대지 레이더 락온 필수 · 3연장 밀리미터파(MMW) 능동 레이더 공대지 미사일' },
  ],
  chn: [
    { id: 'cn_pl5e',                           name: 'PL-5E II (벽력-5E)',   cat: 'AAM',  cost: 0,  starter: true, desc: '기본 3세대 단거리 열추적 미사일 (J-7E)' },
    { id: 'cn_dumb',                           name: 'Mk 84 / 무유도 폭탄',   cat: 'BOMB', cost: 0,  starter: true, desc: '기본 자유낙하 폭탄' },
    { id: 'cn_pl10',                           name: 'PL-10 (벽력-10)',       cat: 'AAM',  cost: 15, desc: 'TVC 광각 열영상 단거리 미사일 (J-10C / J-16 / J-20)' },
    { id: 'cn_pl11',                           name: 'PL-11 (벽력-11)',       cat: 'AAM',  cost: 0,  starter: true, desc: '기본 중거리 반능동 레이더 유도(SARH) 미사일' },
    { id: 'cn_pl12',                           name: 'PL-12 (벽력-12)',       cat: 'AAM',  cost: 15, desc: '중거리 능동 레이더 유도(ARH) 미사일' },
    { id: 'cn_pl15',                           name: 'PL-15 (벽력-15)',       cat: 'AAM',  cost: 30, grants: ['cn_pl12'], desc: '이중펄스 AESA 초장거리 공대공 미사일' },
    { id: 'cn_pl17',                           name: 'PL-17 (벽력-17)',       cat: 'AAM',  cost: 40, grants: ['cn_pl15', 'cn_pl12'], desc: '400km급 초장거리 이중펄스 AESA 공대공 미사일' },
    { id: 'cn_ls6',                            name: 'LS-6/250 뇌석 활공폭탄', cat: 'A2G',  cost: 20, desc: '내부창 대응 장거리 정밀 활공폭탄' },
    { id: 'cn_ashm',                           name: 'YJ-83K 대함 · 대레이더', cat: 'A2G',  cost: 25, desc: '장거리 대함미사일 및 대레이더 타격 패키지' },
    { id: 'cn_yj12',                           name: 'YJ-12 초음속 대함',     cat: 'A2G',  cost: 30, grants: ['cn_ashm'], desc: '마하 3.5+ 램제트 초음속 시스키밍 대함미사일' },
    { id: 'cn_yj21',                           name: 'YJ-21 극초음속 대함탄도', cat: 'SPEC', cost: 38, desc: 'H-20·H-6K 전용 마하 8+ 공중발사 극초음속 대함 탄도미사일' },
    { id: 'cn_kd88',                           name: 'KD-88 (AKD-88)',        cat: 'A2G',  cost: 28, desc: '장거리 영상유도 공대지 미사일 · 발사 후 지도 핑 재지정 + 광학 수동 락온 (AGM-84H 방식)' },
    { id: 'cn_cluster',  sharedKey: 'rbk500ao',name: 'RBK-500 / AO-2.5RT 집속탄', cat: 'BOMB', cost: 22, desc: '저고도 집중 및 1,650m 고고도 초광역 파편 집속탄' },
    { id: 'cn_ty90',                           name: 'TY-90 (천연-90)',        cat: 'AAM',  cost: 10, desc: 'Z-10ME·Z-20 헬기 공중전 전용 설계 2파장 IRCCM 단거리 AAM' },
    { id: 'cn_akd10',                          name: 'AKD-10 (청전-7)',        cat: 'A2G',  cost: 14, desc: 'Z-10ME·Z-20 전용 레이저 유도 탠덤 탄두 정밀 대전차 미사일' },
  ],
  jpn: [
    { id: 'jp_aim9m',    sharedKey: 'aim9m',   name: 'AIM-9L/M Sidewinder',  cat: 'AAM',  cost: 0,  starter: true, desc: '기본 단거리 열추적 미사일 (F-4EJ Kai / F-1)' },
    { id: 'jp_aim7m',                          name: 'AIM-7F/M Sparrow',     cat: 'AAM',  cost: 0,  starter: true, desc: '기본 반능동 레이더 중거리 미사일' },
    { id: 'jp_dumb',                           name: 'Mk 82 / Mk 83 / Mk 84',cat: 'BOMB', cost: 0,  starter: true, desc: '기본 자유낙하 폭탄 및 국산 로켓' },
    { id: 'jp_asm2',                           name: 'ASM-2 (93식 공대함)',  cat: 'A2G',  cost: 0,  starter: true, desc: '적외선 영상 시커 시스키밍 대함미사일 (F-1 / F-4EJ)' },
    { id: 'jp_aam3',                           name: 'AAM-3 (90식 공대공)',  cat: 'AAM',  cost: 10, desc: '일본 독자 2파장 IRCCM 고기동 단거리 미사일' },
    { id: 'jp_aim9x',    sharedKey: 'aim9x',   name: 'AIM-9X Sidewinder',    cat: 'AAM',  cost: 10, desc: 'F-35A/B 통합 광각 TVC 열영상 단거리 미사일' },
    { id: 'jp_aam5',                           name: 'AAM-5 (04식 공대공)',  cat: 'AAM',  cost: 15, grants: ['jp_aam3'], desc: '3D TVC·광각 IIR 시커·LOAL 5세대 단거리 미사일' },
    { id: 'jp_aim120c',  sharedKey: 'aim120c', name: 'AIM-120C AMRAAM',      cat: 'AAM',  cost: 15, desc: '중거리 능동 레이더 유도(ARH) 미사일' },
    { id: 'jp_aam4b',                          name: 'AAM-4B (99식 개 AESA)',cat: 'AAM',  cost: 35, grants: ['jp_aim120c'], desc: '세계 최초 AESA 능동 시커 탑재 장거리 공대공 미사일' },
    { id: 'jp_aim120d',  sharedKey: 'aim120d', name: 'AIM-120D AMRAAM',      cat: 'AAM',  cost: 30, grants: ['jp_aim120c'], desc: 'F-35A/B·F-15JSI용 장거리 양방향 데이터링크 AMRAAM' },
    { id: 'jp_meteor',   sharedKey: 'meteor',  name: 'JNAAM / Meteor',       cat: 'AAM',  cost: 35, desc: 'F-3 6세대용 영·일 공동 램제트 AESA 초장거리 공대공 미사일' },
    { id: 'jp_jdam',     sharedKey: 'jdam',    name: 'GBU-31 / 32 JDAM',     cat: 'A2G',  cost: 15, desc: 'GPS/INS 정밀유도폭탄 패키지' },
    { id: 'jp_sdb',      sharedKey: 'sdb',     name: 'GBU-39 SDB',           cat: 'A2G',  cost: 25, desc: 'F-35A/B·F-3 내부창 대응 소구경 활공폭탄' },
    { id: 'jp_asm3',                           name: 'ASM-3 초음속 램제트',  cat: 'A2G',  cost: 28, grants: ['jp_asm2'], desc: 'F-2A·F-3 시그니처 마하 3.0+ 초음속 시스키밍 대함미사일' },
    { id: 'jp_standoff',                       name: 'JASSM-ER / LRASM / JSM', cat: 'A2G', cost: 28, desc: 'F-15JSI·F-35A/B 스텔스 장거리 순항·대함 타격 패키지' },
    { id: 'jp_cluster',  sharedKey: 'cbu58',   name: 'CBU-87 / CBU-58B 집속탄', cat: 'BOMB', cost: 22, desc: '저고도 집중 CBU-87 및 1,550m 고고도 초광역 CBU-58B 집속탄' },
  ],
  boss: [],
};

function getSharedWeaponSiblings(wpnNodeId) {
  const found = findTechWeaponNode(wpnNodeId);
  if (!found || !found.node || !found.node.sharedKey) return [];
  const sk = found.node.sharedKey;
  const out = [];
  for (const nat in TECH_TREE_WEAPONS) {
    for (const w of TECH_TREE_WEAPONS[nat]) {
      if (w.sharedKey === sk) out.push({ nation: nat, node: w });
    }
  }
  return out;
}

function syncSharedWeaponUnlocks(stateObj) {
  const st = stateObj || TECH_TREE_STATE;
  if (!st || !st.unlockedWpn) return [];
  const syncedNations = new Set();
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const nat in TECH_TREE_WEAPONS) {
      for (const w of TECH_TREE_WEAPONS[nat]) {
        if (!st.unlockedWpn[w.id]) continue;
        if (Array.isArray(w.grants)) {
          for (const gId of w.grants) {
            if (!st.unlockedWpn[gId]) {
              st.unlockedWpn[gId] = true;
              changed = true;
            }
          }
        }
        if (w.sharedKey) {
          for (const nat2 in TECH_TREE_WEAPONS) {
            for (const w2 of TECH_TREE_WEAPONS[nat2]) {
              if (w2.sharedKey === w.sharedKey && !st.unlockedWpn[w2.id]) {
                st.unlockedWpn[w2.id] = true;
                syncedNations.add(nat2);
                changed = true;
              }
            }
          }
        }
      }
    }
    if (!changed) break;
  }
  return Array.from(syncedNations);
}

function _makeInitialTechTreeState() {
  const kp = { usa: 0, rus: 0, rok: 0, eur: 0, chn: 0, jpn: 0 };
  const totalKpEarned = { usa: 0, rus: 0, rok: 0, eur: 0, chn: 0, jpn: 0 };
  const unlockedAc = {};
  for (const k in TECH_TREE_AIRCRAFT) {
    if (TECH_TREE_AIRCRAFT[k].starter) unlockedAc[k] = true;
  }
  const unlockedWpn = {};
  for (const nat in TECH_TREE_WEAPONS) {
    for (const w of TECH_TREE_WEAPONS[nat]) {
      if (w.starter) unlockedWpn[w.id] = true;
    }
  }
  const st = {
    version: 1,
    migrated: false,
    migrationSummary: null,
    kp,
    totalKpEarned,
    unlockedAc,
    unlockedWpn,
    bossKpTarget: 'usa',
    unlockAll: false,
  };
  syncSharedWeaponUnlocks(st);
  return st;
}

let TECH_TREE_STATE = _makeInitialTechTreeState();

function getAircraftNation(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (!k) return 'usa';
  const node = TECH_TREE_AIRCRAFT[k];
  return node ? node.nation : 'usa';
}

function saveTechTree() {
  if (TECH_TREE_STATE.unlockAll) return;
  try {
    const payload = {
      version: TECH_TREE_STATE.version,
      migrated: !!TECH_TREE_STATE.migrated,
      migrationSummary: TECH_TREE_STATE.migrationSummary || null,
      kp: TECH_TREE_STATE.kp,
      totalKpEarned: TECH_TREE_STATE.totalKpEarned,
      unlockedAc: TECH_TREE_STATE.unlockedAc,
      unlockedWpn: TECH_TREE_STATE.unlockedWpn,
      bossKpTarget: TECH_TREE_STATE.bossKpTarget || 'usa',
    };
    localStorage.setItem(TECH_TREE_KEY, JSON.stringify(payload));
  } catch (e) {}
}

function resetTechTree(keepEnabled) {
  TECH_TREE_STATE = _makeInitialTechTreeState();
  TECH_TREE_STATE.migrated = true; // 명시적 초기화 후 레거시 재지급 방지
  if (keepEnabled !== undefined) TECH_TREE_CFG.enabled = !!keepEnabled;
  try { localStorage.removeItem(TECH_TREE_KEY); } catch (e) {}
}

function techTreeUnlockAll(persist) {
  for (const k in TECH_TREE_AIRCRAFT) TECH_TREE_STATE.unlockedAc[k] = true;
  for (const nat in TECH_TREE_WEAPONS) {
    for (const w of TECH_TREE_WEAPONS[nat]) TECH_TREE_STATE.unlockedWpn[w.id] = true;
  }
  if (persist) {
    TECH_TREE_STATE.unlockAll = false;
    saveTechTree();
  } else {
    TECH_TREE_STATE.unlockAll = true;
  }
}

// 개발자 테스트 코드(DEVBPMAX0030)용: 6개 국가별 미해금 기체·무장 전체 비용을 동적 합산해 +50 KP 여유분까지 보장 지급
function grantDevFullTreeKp(sparePerNation) {
  const spare = Number.isFinite(sparePerNation) ? sparePerNation : 50;
  const nations = ['usa', 'rus', 'rok', 'eur', 'chn', 'jpn'];
  const perNation = {};
  let totalAdded = 0;
  for (const nat of nations) {
    let need = 0;
    for (const k in TECH_TREE_AIRCRAFT) {
      const ac = TECH_TREE_AIRCRAFT[k];
      if (!ac || ac.nation !== nat) continue;
      if (ac.starter || ac.bpUnlock || (ac.cost || 0) <= 0) continue;
      if (!TECH_TREE_STATE.unlockedAc[k]) need += (ac.cost || 0);
    }
    const wpns = TECH_TREE_WEAPONS[nat] || [];
    for (const w of wpns) {
      if (!w || w.starter || (w.cost || 0) <= 0) continue;
      if (!TECH_TREE_STATE.unlockedWpn[w.id]) need += (w.cost || 0);
    }
    const targetKp = need + spare;
    const curKp = TECH_TREE_STATE.kp[nat] || 0;
    const added = Math.max(0, targetKp - curKp);
    if (added > 0) {
      TECH_TREE_STATE.kp[nat] = targetKp;
      TECH_TREE_STATE.totalKpEarned[nat] = (TECH_TREE_STATE.totalKpEarned[nat] || 0) + added;
      totalAdded += added;
    }
    perNation[nat] = TECH_TREE_STATE.kp[nat] || 0;
  }
  if (totalAdded > 0) saveTechTree();
  return { totalAdded, perNation };
}
if (typeof window !== 'undefined') window.grantDevFullTreeKp = grantDevFullTreeKp;

function migrateLegacyToTechTree() {
  if (TECH_TREE_STATE.migrated) return null;
  const bonus = { usa: 0, rus: 0, rok: 0, eur: 0, chn: 0, jpn: 0 };
  let totalAdded = 0;

  // 1) 기체별 누적 마스터리 킬 -> 소속 국가 KP 1:1 환산
  if (typeof AC_MASTERY_KILLS !== 'undefined') {
    for (const acKey in AC_MASTERY_KILLS) {
      const kills = Math.max(0, +AC_MASTERY_KILLS[acKey] || 0);
      if (kills <= 0) continue;
      const nat = getAircraftNation(acKey);
      if (bonus[nat] != null) {
        bonus[nat] += kills;
        totalAdded += kills;
      }
    }
  }

  // 2) 무장별 누적 마스터리 킬 -> 원산지 국가 KP 환산
  const wpnNationMap = { aim7: 'usa', aim120: 'usa', mica_ir: 'eur', mica_em: 'eur' };
  if (typeof MASTERY_KILLS !== 'undefined') {
    for (const fam in MASTERY_KILLS) {
      const kills = Math.max(0, +MASTERY_KILLS[fam] || 0);
      const nat = wpnNationMap[fam];
      if (kills > 0 && nat && bonus[nat] != null) {
        bonus[nat] += kills;
        totalAdded += kills;
      }
    }
  }

  // 3) 기존 보스 해금 기록 -> 해당 국가(또는 전 국가) 정착 보너스 KP 지급
  let bossCount = 0;
  if (typeof UNLOCKS !== 'undefined') {
    for (const uk in UNLOCKS) {
      if (!UNLOCKS[uk]) continue;
      bossCount++;
      const nat = getAircraftNation(uk);
      if (bonus[nat] != null) {
        bonus[nat] += 20;
        totalAdded += 20;
      } else {
        // 가상 슈퍼플레인 보스 해금 시 전 현실 국가에 +8 KP 보너스
        for (const n of REGULAR_NATIONS) {
          bonus[n] += 8;
          totalAdded += 8;
        }
      }
    }
  }

  // 4) 기존 미션 클리어 기록 기반 소규모 정착 보너스 (M1~M6 클리어 시 기존 플레이어 배려)
  if (typeof MISSION_CLEARS !== 'undefined') {
    const clearBonusMap = { m1: ['rus', 10], m2: ['rus', 10], m3: ['eur', 15], m4: ['usa', 15], m5: ['rok', 25], m6: ['chn', 20] };
    for (const mk in clearBonusMap) {
      if (MISSION_CLEARS[mk]) {
        const [nat, pts] = clearBonusMap[mk];
        bonus[nat] += pts;
        totalAdded += pts;
      }
    }
  }

  for (const nat in bonus) {
    if (bonus[nat] > 0) {
      TECH_TREE_STATE.kp[nat] = (TECH_TREE_STATE.kp[nat] || 0) + bonus[nat];
      TECH_TREE_STATE.totalKpEarned[nat] = (TECH_TREE_STATE.totalKpEarned[nat] || 0) + bonus[nat];
    }
  }
  TECH_TREE_STATE.migrated = true;
  TECH_TREE_STATE.migrationSummary = totalAdded > 0 ? { totalAdded, bossCount, bonus } : null;
  saveTechTree();
  return TECH_TREE_STATE.migrationSummary;
}

// 고증 수정으로 없어진 노드: Brimstone(미·한·일)은 KP 24 환급, CM-400AKG 는 KD-88 로 승계.
// 어느 나라에서 샀는지는 저장돼 있지 않아(공용 해금) 환급은 미국 KP 로 한 번만 한다.
function retireRemovedWeapons(st) {
  const w = st.unlockedWpn;
  let changed = false;
  if (w.us_brimstone || w.kr_brimstone || w.jp_brimstone) {
    delete w.us_brimstone; delete w.kr_brimstone; delete w.jp_brimstone;
    st.kp.usa = (st.kp.usa || 0) + 24;
    changed = true;
  }
  if (w.cn_cm400akg) { delete w.cn_cm400akg; w.cn_kd88 = true; changed = true; }
  return changed;
}
function loadTechTree() {
  TECH_TREE_CFG.enabled = true;
  TECH_TREE_STATE = _makeInitialTechTreeState();
  let hadSaved = false;
  try {
    const raw = localStorage.getItem(TECH_TREE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && typeof s === 'object') {
        hadSaved = true;
        TECH_TREE_STATE.migrated = !!s.migrated;
        TECH_TREE_STATE.migrationSummary = s.migrationSummary || null;
        TECH_TREE_STATE.bossKpTarget = (s.bossKpTarget && TECH_TREE_STATE.kp[s.bossKpTarget] != null) ? s.bossKpTarget : 'usa';
        if (s.kp) {
          for (const nat in TECH_TREE_STATE.kp) {
            TECH_TREE_STATE.kp[nat] = Math.max(0, Math.floor(+s.kp[nat] || 0));
          }
        }
        if (s.totalKpEarned) {
          for (const nat in TECH_TREE_STATE.totalKpEarned) {
            TECH_TREE_STATE.totalKpEarned[nat] = Math.max(0, Math.floor(+s.totalKpEarned[nat] || 0));
          }
        }
        if (s.unlockedAc) {
          for (const k in s.unlockedAc) {
            if (s.unlockedAc[k] && TECH_TREE_AIRCRAFT[k]) TECH_TREE_STATE.unlockedAc[k] = true;
          }
          // J-10A 신설 이전 저장: J-10C를 이미 해금한 계정은 선행 기체 J-10A도 해금 처리
          if (TECH_TREE_STATE.unlockedAc.j10c) TECH_TREE_STATE.unlockedAc.j10a = true;
        }
        if (s.unlockedWpn) {
          for (const id in s.unlockedWpn) {
            if (s.unlockedWpn[id]) TECH_TREE_STATE.unlockedWpn[id] = true;
          }
        }
      }
    }
  } catch (e) {}

  const retired = retireRemovedWeapons(TECH_TREE_STATE);
  // 스타터 기체·무장은 항상 보장
  for (const k in TECH_TREE_AIRCRAFT) {
    if (TECH_TREE_AIRCRAFT[k].starter) TECH_TREE_STATE.unlockedAc[k] = true;
  }
  for (const nat in TECH_TREE_WEAPONS) {
    for (const w of TECH_TREE_WEAPONS[nat]) {
      if (w.starter) TECH_TREE_STATE.unlockedWpn[w.id] = true;
    }
  }

  syncSharedWeaponUnlocks(TECH_TREE_STATE);
  checkAutoUnlockAircraft();

  if (!hadSaved || !TECH_TREE_STATE.migrated) {
    migrateLegacyToTechTree();
  }
  if (retired) saveTechTree();
  return TECH_TREE_STATE;
}

function getAutoUnlockProgress(acKey) {
  const node = TECH_TREE_AIRCRAFT[acKey];
  if (!node || !Array.isArray(node.autoUnlockReqs) || !node.autoUnlockReqs.length) return null;
  const reqs = node.autoUnlockReqs.map((rk) => ({
    key: rk,
    name: (AIRCRAFT[rk] && AIRCRAFT[rk].name) || rk,
    unlocked: isTreeAircraftUnlocked(rk),
  }));
  const ownedCount = reqs.filter((r) => r.unlocked).length;
  return {
    key: acKey,
    total: reqs.length,
    ownedCount,
    complete: ownedCount >= reqs.length,
    reqs,
  };
}

function checkAutoUnlockAircraft() {
  const newlyUnlocked = [];
  for (const k in TECH_TREE_AIRCRAFT) {
    const node = TECH_TREE_AIRCRAFT[k];
    if (!node || !Array.isArray(node.autoUnlockReqs) || !node.autoUnlockReqs.length) continue;
    const allMet = node.autoUnlockReqs.every((rk) => isTreeAircraftUnlocked(rk));
    if (allMet && !TECH_TREE_STATE.unlockedAc[k]) {
      TECH_TREE_STATE.unlockedAc[k] = true;
      newlyUnlocked.push(k);
    }
  }
  if (newlyUnlocked.length) saveTechTree();
  return newlyUnlocked;
}

function isTreeAircraftUnlocked(acKey) {
  if (!acKey) return false;
  if (acKey === 'bm335') return !!(TECH_TREE_STATE.unlockAll || (typeof UNLOCKS !== 'undefined' && UNLOCKS.bm335));
  if (TECH_TREE_STATE.unlockAll) return true;
  const node = TECH_TREE_AIRCRAFT[acKey];
  if (!node) return true;
  if (Array.isArray(node.autoUnlockReqs) && node.autoUnlockReqs.length) {
    if (TECH_TREE_STATE.unlockedAc[acKey]) return true;
    return node.autoUnlockReqs.every((rk) => isTreeAircraftUnlocked(rk));
  }
  if (node.bpTierReq > 0) {
    if (typeof bpIsAircraftUnlocked === 'function') return bpIsAircraftUnlocked(acKey);
    return typeof bpGetCurrentTier === 'function' ? bpGetCurrentTier() >= node.bpTierReq : false;
  }
  if (node.bossKey) {
    return !!(typeof UNLOCKS !== 'undefined' && UNLOCKS[node.bossKey]);
  }
  return !!(node.starter || TECH_TREE_STATE.unlockedAc[acKey]);
}

function isTreeWeaponUnlocked(wpnNodeId) {
  if (!wpnNodeId) return true;
  if (TECH_TREE_STATE.unlockAll) return true;
  if (TECH_TREE_STATE.unlockedWpn[wpnNodeId]) return true;
  const sibs = getSharedWeaponSiblings(wpnNodeId);
  for (const s of sibs) {
    if (TECH_TREE_STATE.unlockedWpn[s.node.id]) return true;
  }
  return false;
}

function findTechWeaponNode(wpnNodeId) {
  for (const nat in TECH_TREE_WEAPONS) {
    const found = TECH_TREE_WEAPONS[nat].find((w) => w.id === wpnNodeId);
    if (found) return { nation: nat, node: found };
  }
  return null;
}

const REGULAR_NATIONS = ['usa', 'rus', 'rok', 'eur', 'chn', 'jpn'];

function getTotalNationKp(stateObj) {
  const st = stateObj || TECH_TREE_STATE;
  if (!st || !st.kp) return 0;
  let sum = 0;
  for (const n of REGULAR_NATIONS) sum += Math.max(0, Math.floor(+st.kp[n] || 0));
  return sum;
}

function planCombinedKpDeduction(totalCost, stateObj) {
  const st = stateObj || TECH_TREE_STATE;
  const cost = Math.max(0, Math.floor(+totalCost || 0));
  const have = {};
  let totalHave = 0;
  for (const n of REGULAR_NATIONS) {
    have[n] = Math.max(0, Math.floor(+(st && st.kp && st.kp[n]) || 0));
    totalHave += have[n];
  }
  const plan = { usa: 0, rus: 0, rok: 0, eur: 0, chn: 0, jpn: 0 };
  if (totalHave < cost) {
    return { ok: false, totalHave, cost, shortfall: cost - totalHave, plan };
  }
  const rem = Object.assign({}, have);
  let left = cost;
  while (left > 0) {
    // 현재 잔액이 가장 많은 국가 그룹을 찾아 차등 분배
    let maxVal = 0;
    for (const n of REGULAR_NATIONS) if (rem[n] > maxVal) maxVal = rem[n];
    if (maxVal <= 0) break;
    const topNations = REGULAR_NATIONS.filter((n) => rem[n] === maxVal);
    let secondMax = 0;
    for (const n of REGULAR_NATIONS) if (rem[n] < maxVal && rem[n] > secondMax) secondMax = rem[n];
    const stepPerNation = Math.min(maxVal - secondMax, Math.ceil(left / topNations.length));
    for (const n of topNations) {
      if (left <= 0) break;
      const take = Math.min(rem[n], stepPerNation, left);
      rem[n] -= take;
      plan[n] += take;
      left -= take;
    }
  }
  return { ok: left === 0, totalHave, cost, shortfall: Math.max(0, left), plan };
}

function transferNationKillPoints(fromNation, toNation, receiveAmount) {
  if (!REGULAR_NATIONS.includes(fromNation) || !REGULAR_NATIONS.includes(toNation)) {
    return { ok: false, reason: '정규 6개 국가 간에만 전송할 수 있습니다.' };
  }
  if (fromNation === toNation) {
    return { ok: false, reason: '출발 국가와 도착 국가가 같습니다.' };
  }
  const recv = Math.floor(+receiveAmount || 0);
  if (recv <= 0) {
    return { ok: false, reason: '전송 수량은 최소 1 KP 이상이어야 합니다.' };
  }
  const cost = recv * 3;
  const have = Math.max(0, Math.floor(+TECH_TREE_STATE.kp[fromNation] || 0));
  if (have < cost) {
    return { ok: false, reason: `출발 국가 KP 부족 (${have}/${cost} KP 필요)` };
  }
  TECH_TREE_STATE.kp[fromNation] = have - cost;
  TECH_TREE_STATE.kp[toNation] = Math.max(0, Math.floor(+TECH_TREE_STATE.kp[toNation] || 0)) + recv;
  saveTechTree();
  return {
    ok: true,
    fromNation,
    toNation,
    spent: cost,
    received: recv,
    fromRemain: TECH_TREE_STATE.kp[fromNation],
    toRemain: TECH_TREE_STATE.kp[toNation],
  };
}

function canUnlockTreeAircraft(acKey) {
  const node = TECH_TREE_AIRCRAFT[acKey];
  if (!node) return { ok: false, reason: '알 수 없는 기체' };
  if (isTreeAircraftUnlocked(acKey)) return { ok: false, reason: '이미 해금됨' };
  if (Array.isArray(node.autoUnlockReqs) && node.autoUnlockReqs.length) {
    const prog = getAutoUnlockProgress(acKey);
    const missing = prog.reqs.filter((r) => !r.unlocked).map((r) => r.name).join(', ');
    return {
      ok: false,
      autoUnlock: true,
      progress: prog,
      reason: `필수 6세대 5기 전원 해금 시 자동 해금 (${prog.ownedCount}/${prog.total}) · 미보유: ${missing}`,
    };
  }
  if (node.bpTierReq > 0) {
    return {
      ok: false,
      bpLocked: true,
      bpTierReq: node.bpTierReq,
      reason: `멀티 배틀패스 시즌 01 티어 ${node.bpTierReq} 달성 시 자동 해금 (격납고 [B] 배틀패스 확인)`,
    };
  }
  if (node.bossKey) return { ok: false, reason: node.bossHint || '보스 격추 해금 전용' };
  if (node.combinedCost > 0) {
    const ded = planCombinedKpDeduction(node.combinedCost);
    if (!ded.ok) {
      return { ok: false, reason: `전 국가 합산 KP 부족 (${ded.totalHave}/${node.combinedCost} KP)`, combined: true, totalHave: ded.totalHave, cost: node.combinedCost, plan: ded.plan };
    }
    return { ok: true, combined: true, cost: node.combinedCost, totalHave: ded.totalHave, plan: ded.plan, nation: 'combined' };
  }
  const prereqs = node.prereq || [];
  if (prereqs.length) {
    if (node.prereqMode === 'ANY') {
      const anyOk = prereqs.some((pk) => isTreeAircraftUnlocked(pk));
      if (!anyOk) {
        const names = prereqs.map((pk) => (AIRCRAFT[pk] && AIRCRAFT[pk].name) || pk).join(' 또는 ');
        return { ok: false, reason: `선행 기체 중 1기 필요: ${names}` };
      }
    } else {
      const missingPrereq = prereqs.filter((pk) => !isTreeAircraftUnlocked(pk));
      if (missingPrereq.length) {
        const names = missingPrereq.map((pk) => (AIRCRAFT[pk] && AIRCRAFT[pk].name) || pk).join(', ');
        return { ok: false, reason: `선행 기체 필요: ${names}` };
      }
    }
  }
  const have = TECH_TREE_STATE.kp[node.nation] || 0;
  if (have < node.cost) {
    return { ok: false, reason: `킬 포인트 부족 (${have}/${node.cost} KP)` };
  }
  return { ok: true, cost: node.cost, nation: node.nation };
}

function unlockTreeAircraft(acKey) {
  const chk = canUnlockTreeAircraft(acKey);
  if (!chk.ok) return chk;
  if (chk.combined && chk.plan) {
    for (const n of REGULAR_NATIONS) {
      const spend = chk.plan[n] || 0;
      if (spend > 0) TECH_TREE_STATE.kp[n] = Math.max(0, (TECH_TREE_STATE.kp[n] || 0) - spend);
    }
    TECH_TREE_STATE.unlockedAc[acKey] = true;
    const autoUnlocked = checkAutoUnlockAircraft();
    saveTechTree();
    return { ok: true, key: acKey, combined: true, nation: 'combined', spent: chk.cost, deduction: chk.plan, remainTotal: getTotalNationKp(), autoUnlocked };
  }
  TECH_TREE_STATE.kp[chk.nation] = Math.max(0, (TECH_TREE_STATE.kp[chk.nation] || 0) - chk.cost);
  TECH_TREE_STATE.unlockedAc[acKey] = true;
  const autoUnlocked = checkAutoUnlockAircraft();
  saveTechTree();
  return { ok: true, key: acKey, nation: chk.nation, spent: chk.cost, remain: TECH_TREE_STATE.kp[chk.nation], autoUnlocked };
}

function canUnlockTreeWeapon(wpnNodeId) {
  const found = findTechWeaponNode(wpnNodeId);
  if (!found) return { ok: false, reason: '알 수 없는 무장' };
  const { nation, node } = found;
  if (isTreeWeaponUnlocked(wpnNodeId)) return { ok: false, reason: '이미 해금됨' };
  const missingPrereq = (node.prereq || []).filter((pid) => !isTreeWeaponUnlocked(pid));
  if (missingPrereq.length) {
    return { ok: false, reason: '선행 무장 해금 필요' };
  }
  const have = TECH_TREE_STATE.kp[nation] || 0;
  if (have < node.cost) {
    return { ok: false, reason: `킬 포인트 부족 (${have}/${node.cost} KP)` };
  }
  return { ok: true, cost: node.cost, nation, node };
}

function unlockTreeWeapon(wpnNodeId) {
  const chk = canUnlockTreeWeapon(wpnNodeId);
  if (!chk.ok) return chk;
  TECH_TREE_STATE.kp[chk.nation] = Math.max(0, (TECH_TREE_STATE.kp[chk.nation] || 0) - chk.cost);
  TECH_TREE_STATE.unlockedWpn[wpnNodeId] = true;
  if (Array.isArray(chk.node.grants)) {
    for (const gId of chk.node.grants) TECH_TREE_STATE.unlockedWpn[gId] = true;
  }
  const syncedNations = syncSharedWeaponUnlocks(TECH_TREE_STATE).filter((n) => n !== chk.nation);
  saveTechTree();
  return { ok: true, id: wpnNodeId, nation: chk.nation, spent: chk.cost, remain: TECH_TREE_STATE.kp[chk.nation], syncedNations };
}

function setBossKpTargetNation(nationId) {
  if (TECH_TREE_STATE.kp[nationId] == null) return false;
  TECH_TREE_STATE.bossKpTarget = nationId;
  saveTechTree();
  return true;
}

function awardNationKillPoints(acOrKey, pts, W) {
  if (!TECH_TREE_CFG.count) return null;
  const kpMul = (typeof getRealismKpMultiplier === 'function') ? getRealismKpMultiplier() : 1.0;
  const amount = Math.max(1, Math.round((Math.max(1, Math.floor(+pts || 1))) * kpMul));
  let nation = getAircraftNation(acOrKey);
  if (nation === 'boss' || TECH_TREE_STATE.kp[nation] == null) {
    nation = (TECH_TREE_STATE.bossKpTarget && TECH_TREE_STATE.kp[TECH_TREE_STATE.bossKpTarget] != null)
      ? TECH_TREE_STATE.bossKpTarget : 'usa';
  }
  TECH_TREE_STATE.kp[nation] = (TECH_TREE_STATE.kp[nation] || 0) + amount;
  TECH_TREE_STATE.totalKpEarned[nation] = (TECH_TREE_STATE.totalKpEarned[nation] || 0) + amount;
  saveTechTree();
  if (W) {
    W.treeKpGained = W.treeKpGained || {};
    W.treeKpGained[nation] = (W.treeKpGained[nation] || 0) + amount;
    W.treeKpNation = nation;
  }
  return { nation, amount, total: TECH_TREE_STATE.kp[nation] };
}

function resolveTreeLoadout(ac, L) {
  if (!ac || !L || !TECH_TREE_CFG.enabled || TECH_TREE_STATE.unlockAll) return L;
  const nation = getAircraftNation(ac.key);
  if (nation === 'boss' || ac.isClassicJet) return L; // 보스 전용 가상기 및 1~2세대 클래식 기체는 고유 무장(AIM-9B/R-3S 등) 그대로 운용

  const out = Object.assign({}, L);
  const notes = [];
  const hasW = (id) => isTreeWeaponUnlocked(id);
  const ensureFallbackBomb = (fallbackKey, count, label) => {
    if (ac.isHeli) return; // 회전익 헬기는 고정익 자유낙하 폭탄(Mk 84/FAB-1500) 탑재 불가
    const qty = Math.max(2, Math.min(8, count || 2));
    if (!out.bomb) {
      out.bomb = fallbackKey;
      out.bombs = qty;
      out.bombArms = Array(qty).fill(0.45);
    } else {
      out.bombs = Math.min(12, (out.bombs || 0) + Math.min(4, qty));
      out.bombArms = Array(out.bombs).fill(0.45);
    }
    if (label) notes.push(label);
  };

  // 1) 미국 무장 트리 해결
  if (nation === 'usa') {
    // IR (Slot 1)
    if ((out.aim9 || 0) > 0) {
      const req9 = out.aim9Type || 'aim9';
      if (req9 === 'stinger') {
        if (!hasW('us_stinger')) { out.aim9 = 0; delete out.aim9Type; notes.push('AIM-92 Stinger 미해금'); }
      } else if (req9 !== 'aim9m' && !hasW('us_aim9x')) {
        out.aim9Type = 'aim9m';
        notes.push('AIM-9X → AIM-9M');
      }
    }
    // ARH (Slot 2)
    if ((out.aim120 || 0) > 0) {
      if (out.aim120Type === 'aim260') {
        if (!hasW('us_aim260')) {
          if (hasW('us_aim120d')) { out.aim120Type = 'aim120d'; notes.push('AIM-260 → AIM-120D'); }
          else if (hasW('us_aim120c')) { out.aim120Type = 'aim120'; notes.push('AIM-260 → AIM-120C'); }
          else {
            out.aim7 = (out.aim7 || 0) + out.aim120;
            out.aim120 = 0; delete out.aim120Type;
            notes.push('AIM-260 → AIM-7M');
          }
        }
      } else if (out.aim120Type === 'aim54') {
        if (!hasW('us_aim54')) {
          if (hasW('us_aim120c')) { out.aim120Type = 'aim120'; notes.push('AIM-54C → AIM-120C'); }
          else {
            out.aim7 = (out.aim7 || 0) + out.aim120;
            out.aim120 = 0; delete out.aim120Type;
            notes.push('AIM-54C → AIM-7M');
          }
        }
      } else if (!out.aim120Type) {
        if (hasW('us_aim120d')) {
          out.aim120Type = 'aim120d';
        } else if (hasW('us_aim120c')) {
          out.aim120Type = 'aim120';
        } else {
          out.aim7 = (out.aim7 || 0) + out.aim120;
          out.aim120 = 0;
          notes.push('AIM-120 → AIM-7M');
        }
      }
    }
    // SARH (Slot 3)
    if ((out.aim7 || 0) > 0 && !out.aim7Type) {
      if (hasW('us_aim7p')) out.aim7Type = 'aim7p';
    }
    // Paveway III / JDAM / JSOW / SDB / Cluster / Standoff / Nuke
    if ((out.gbu27 || 0) > 0 && !hasW('us_gbu27')) {
      const c = out.gbu27; out.gbu27 = 0; ensureFallbackBomb('mk84', c, 'GBU-27 → Mk 84');
    }
    if ((out.gbu31 || 0) > 0 && !hasW('us_jdam')) {
      const c = out.gbu31; out.gbu31 = 0; ensureFallbackBomb('mk84', c, 'GBU-31 → Mk 84');
    }
    if ((out.gbu32 || 0) > 0 && !hasW('us_jdam')) {
      const c = out.gbu32; out.gbu32 = 0; ensureFallbackBomb('mk83', c, 'GBU-32 → Mk 83');
    }
    if ((out.jsow || 0) > 0 && !hasW('us_jsow')) {
      const c = out.jsow; out.jsow = 0;
      if (hasW('us_jdam')) { out.gbu32 = (out.gbu32 || 0) + c; notes.push('JSOW → GBU-32'); }
      else ensureFallbackBomb('mk84', c, 'JSOW → Mk 84');
    }
    if ((out.sdb || 0) > 0 && !hasW('us_sdb')) {
      const c = out.sdb; out.sdb = 0;
      if (hasW('us_jdam')) { out.gbu32 = (out.gbu32 || 0) + Math.max(2, Math.ceil(c / 2)); notes.push('SDB → GBU-32'); }
      else ensureFallbackBomb('mk83', Math.ceil(c / 2), 'SDB → Mk 83');
    }
    if ((out.bomb === 'cbu87' || out.bomb === 'cbu105') && !hasW('us_cluster')) {
      const prev = out.bomb === 'cbu105' ? 'CBU-105' : 'CBU-87';
      out.bomb = 'mk83';
      notes.push(`${prev} → Mk 83`);
    }
    if (out.agmKind === 'hellfire' && (out.agm || 0) > 0 && !hasW('us_hellfire')) {
      out.agm = 0; delete out.agmKind;
      out.rockets = (out.rockets || 0) + 19; out.rocketKind = out.rocketKind || 'hydra70';
      notes.push('Hellfire → Hydra-70');
    }
    if (!hasW('us_standoff')) {
      for (const f of ['agm', 'aargm', 'jassm', 'lrasm', 'ashm']) {
        if (f === 'agm' && (isGen3StarterAgm(out.agmKind) || out.agmKind === 'hellfire')) continue;
        if ((out[f] || 0) > 0) {
          const c = out[f]; out[f] = 0;
          ensureFallbackBomb('mk84', Math.min(4, c), `${f.toUpperCase()} → Mk 84`);
        }
      }
      if ((out.kh31p || 0) > 0 && !isGen3StarterArm(out.armKind)) {
        const c = out.kh31p; out.kh31p = 0;
        ensureFallbackBomb('mk84', Math.min(4, c), 'ARM → Mk 84');
      }
    }
    if ((out.nuke || 0) > 0 && !hasW('us_nuke')) {
      out.nuke = 0;
      ensureFallbackBomb('mk84', 4, 'B-61 → Mk 84');
    }
  }

  // 2) 러시아 무장 트리 해결
  else if (nation === 'rus') {
    if ((out.aim9 || 0) > 0) {
      const req9 = out.aim9Type || ((ac.ammoNames && ac.ammoNames.aim9 === 'R-74') ? 'r74' : (ac.ammoNames && ac.ammoNames.aim9 === 'R-60M') ? 'r60m' : 'r73');
      if (req9 === 'igla_s') {
        if (!hasW('ru_igla_s')) { out.aim9 = 0; delete out.aim9Type; notes.push('9K338 Igla-S 미해금'); }
      } else if (req9 === 'r60m') {
        out.aim9Type = 'r60m';
      } else if (req9 === 'r74' || req9 === 'r74m') {
        if (!hasW('ru_r74m')) {
          if (hasW('ru_r73')) { out.aim9Type = 'r73'; notes.push('R-74M → R-73'); }
          else { out.aim9Type = 'r60m'; notes.push('R-74M → R-60M'); }
        }
      } else if (req9 === 'r73' && !hasW('ru_r73')) {
        out.aim9Type = 'r60m';
        notes.push('R-73 → R-60M');
      }
    }
    if ((out.aim120 || 0) > 0) {
      if (out.aim120Type === 'r27et') {
        if (!hasW('ru_r27et')) {
          out.aim7 = (out.aim7 || 0) + out.aim120;
          out.aim7Type = 'r27er';
          out.aim120 = 0;
          delete out.aim120Type;
          notes.push('R-27ET → R-27ER');
        }
      } else {
        if (hasW('ru_r77m')) {
          out.aim120Type = 'r77m';
        } else if (hasW('ru_r77_1')) {
          out.aim120Type = 'r77_1';
        } else {
          out.aim7 = (out.aim7 || 0) + out.aim120;
          out.aim7Type = 'r27er';
          out.aim120 = 0;
          delete out.aim120Type;
          notes.push('R-77 → R-27ER');
        }
      }
    }
    if ((out.aim7 || 0) > 0 && out.aim7Type === 'r37' && !hasW('ru_r37m')) {
      out.aim7Type = 'r27er';
      notes.push('R-37M → R-27ER');
    }
    if ((out.bomb === 'rbk500' || out.bomb === 'pbk500u') && !hasW('ru_cluster')) {
      const prev = out.bomb === 'pbk500u' ? 'PBK-500U' : 'RBK-500';
      out.bomb = 'fab1500';
      notes.push(`${prev} → FAB-1500`);
    }
    if (!hasW('ru_guided_ag')) {
      for (const f of ['umpk500', 'umpk1500', 'vikhr', 'kh29', 'kh31p', 'ashm']) {
        if (f === 'kh31p' && isGen3StarterArm(out.armKind)) continue;
        if ((out[f] || 0) > 0) {
          const c = out[f]; out[f] = 0;
          if (ac.isHeli) {
            out.rockets = (out.rockets || 0) + 20; out.rocketKind = out.rocketKind || 's8kom';
            notes.push(`${f.toUpperCase()} → S-8KOM`);
          } else {
            ensureFallbackBomb('fab1500', Math.min(4, Math.ceil(c / 2)), `${f.toUpperCase()} → FAB-1500`);
          }
        }
      }
    }
    if (!hasW('ru_cruise')) {
      for (const f of ['kh59', 'kh69']) {
        if ((out[f] || 0) > 0) {
          const c = out[f]; out[f] = 0;
          ensureFallbackBomb('fab1500', Math.min(4, c), `${f.toUpperCase()} → FAB-1500`);
        }
      }
    }
    if ((out.kh47 || 0) > 0 && !hasW('ru_kinzhal')) {
      const c = out.kh47; out.kh47 = 0;
      if (hasW('ru_cruise')) { out.kh59 = (out.kh59 || 0) + c; notes.push('킨잘 → Kh-59'); }
      else ensureFallbackBomb('fab1500', c * 2, '킨잘 → FAB-1500');
    }
  }

  // 3) 대한민국 무장 트리 해결
  else if (nation === 'rok') {
    if ((out.aim9 || 0) > 0) {
      const req9 = out.aim9Type || 'aim9';
      if (req9 === 'iris_t' && !hasW('kr_irist')) {
        if (hasW('kr_aim9x')) { out.aim9Type = 'aim9'; notes.push('IRIS-T → AIM-9X'); }
        else { out.aim9Type = 'aim9m'; notes.push('IRIS-T → AIM-9M'); }
      } else if (req9 !== 'aim9m' && req9 !== 'iris_t' && !hasW('kr_aim9x')) {
        out.aim9Type = 'aim9m';
        notes.push('AIM-9X → AIM-9M');
      }
    }
    if ((out.aim120 || 0) > 0) {
      if (out.aim120Type === 'meteor') {
        if (!hasW('kr_meteor')) {
          if (hasW('kr_aim120d')) { out.aim120Type = 'aim120d'; notes.push('Meteor → AIM-120D'); }
          else if (hasW('kr_aim120c')) { out.aim120Type = 'aim120'; notes.push('Meteor → AIM-120C'); }
          else {
            out.aim7 = (out.aim7 || 0) + out.aim120;
            out.aim120 = 0; delete out.aim120Type;
            notes.push('Meteor → AIM-7M');
          }
        }
      } else {
        if (hasW('kr_aim120d')) out.aim120Type = 'aim120d';
        else if (hasW('kr_aim120c')) out.aim120Type = 'aim120';
        else {
          out.aim7 = (out.aim7 || 0) + out.aim120;
          out.aim120 = 0; delete out.aim120Type;
          notes.push('AIM-120 → AIM-7M');
        }
      }
    }
    if ((out.gbu31 || 0) > 0 && !hasW('kr_jdam')) { const c = out.gbu31; out.gbu31 = 0; ensureFallbackBomb('mk84', c, 'GBU-31 → Mk 84'); }
    if ((out.gbu32 || 0) > 0 && !hasW('kr_jdam')) { const c = out.gbu32; out.gbu32 = 0; ensureFallbackBomb('mk83', c, 'GBU-32 → Mk 83'); }
    if ((out.kggb || 0) > 0 && !hasW('kr_jdam'))  { const c = out.kggb;  out.kggb  = 0; ensureFallbackBomb('mk83', c, 'KGGB → Mk 83'); }
    if ((out.jsow || 0) > 0 && !hasW('kr_jsow')) {
      const c = out.jsow; out.jsow = 0;
      if (hasW('kr_jdam')) { out.gbu32 = (out.gbu32 || 0) + c; notes.push('JSOW → GBU-32'); }
      else ensureFallbackBomb('mk84', c, 'JSOW → Mk 84');
    }
    if ((out.sdb || 0) > 0 && !hasW('kr_sdb')) {
      const c = out.sdb; out.sdb = 0;
      if (hasW('kr_jdam')) { out.kggb = (out.kggb || 0) + Math.max(2, Math.ceil(c / 2)); notes.push('SDB → KGGB'); }
      else ensureFallbackBomb('mk83', Math.ceil(c / 2), 'SDB → Mk 83');
    }
    if ((out.bomb === 'cbu105' || out.bomb === 'cbu87') && !hasW('kr_cluster')) {
      out.bomb = 'mk83'; notes.push('CBU-105 → Mk 83');
    }
    if (!hasW('kr_standoff')) {
      for (const f of ['agm', 'aargm', 'ashm', 'cheonryong', 'taurus', 'slamer']) {
        if (f === 'agm' && isGen3StarterAgm(out.agmKind)) continue;
        if ((out[f] || 0) > 0) {
          const c = out[f]; out[f] = 0;
          const lbl = f === 'cheonryong' ? '천룡' : f === 'taurus' ? 'TAURUS' : f === 'slamer' ? 'SLAM-ER' : f.toUpperCase();
          ensureFallbackBomb('mk84', Math.min(4, c), `${lbl} → Mk 84`);
        }
      }
    }
  }

  // 4) 유럽 무장 트리 해결 (Magic 2 / R.530 스타터 · MICA/IRIS-T/AMRAAM/Meteor 공용 연동)
  else if (nation === 'eur') {
    if ((out.aim9 || 0) > 0) {
      const req9 = out.aim9Type || 'magic2';
      if (req9 === 'magic2' || req9 === 'aim9m') {
        out.aim9Type = req9;
      } else if (req9 === 'aim9') {
        if (!hasW('eu_aim9x')) {
          if (ac.key === 'harrier2p') { out.aim9Type = 'aim9m'; notes.push('AIM-9X → AIM-9M'); }
          else if (hasW('eu_irist')) { out.aim9Type = 'iris_t'; notes.push('AIM-9X → IRIS-T'); }
          else { out.aim9Type = 'magic2'; notes.push('AIM-9X → Magic 2'); }
        }
      } else if (req9 === 'iris_t') {
        if (!hasW('eu_irist')) {
          if (hasW('eu_mica_ir_ng')) { out.aim9Type = 'mica_ir_ng'; notes.push('IRIS-T → MICA IR NG'); }
          else if (hasW('eu_mica_ir')) { out.aim9Type = 'mica_ir'; notes.push('IRIS-T → MICA IR'); }
          else { out.aim9Type = 'magic2'; notes.push('IRIS-T → Magic 2'); }
        }
      } else if (req9 === 'mica_ir' || req9 === 'mica_ir_ng') {
        if (hasW('eu_mica_ir_ng')) out.aim9Type = 'mica_ir_ng';
        else if (hasW('eu_mica_ir')) out.aim9Type = 'mica_ir';
        else { out.aim9Type = 'magic2'; notes.push('MICA IR → Magic 2'); }
      }
    }
    if ((out.aim120 || 0) > 0) {
      const req120 = out.aim120Type || ((ac.key === 'f35a_eur' || ac.key === 'f35b_eur' || ac.key === 'harrier2p') ? 'aim120' : 'mica_em');
      if (req120 === 'aim120' || req120 === 'aim120d') {
        if (hasW('eu_aim120d') && ac.key !== 'harrier2p') {
          out.aim120Type = 'aim120d';
        } else if (hasW('eu_aim120c')) {
          out.aim120Type = 'aim120';
          if (req120 === 'aim120d') notes.push('AIM-120D → AIM-120C');
        } else {
          out.aim7 = (out.aim7 || 0) + out.aim120;
          out.aim7Type = 'super530d';
          out.aim120 = 0; delete out.aim120Type;
          notes.push('AIM-120 → Super 530D');
        }
      } else if (req120 === 'meteor') {
        if (!hasW('eu_meteor')) {
          if (ac.key === 'f35a_eur' || ac.key === 'f35b_eur') {
            if (hasW('eu_aim120d')) { out.aim120Type = 'aim120d'; notes.push('Meteor → AIM-120D'); }
            else if (hasW('eu_aim120c')) { out.aim120Type = 'aim120'; notes.push('Meteor → AIM-120C'); }
            else { out.aim7 = (out.aim7 || 0) + out.aim120; out.aim7Type = 'super530d'; out.aim120 = 0; delete out.aim120Type; notes.push('Meteor → Super 530D'); }
          } else if (hasW('eu_mica_em_ng')) {
            out.aim120Type = 'mica_em_ng'; notes.push('Meteor → MICA EM NG');
          } else if (hasW('eu_mica_em')) {
            out.aim120Type = 'mica_em'; notes.push('Meteor → MICA EM');
          } else if (ac.key === 'ef2000' && hasW('eu_aim120d')) {
            out.aim120Type = 'aim120d'; notes.push('Meteor → AIM-120D');
          } else if (ac.key === 'ef2000' && hasW('eu_aim120c')) {
            out.aim120Type = 'aim120'; notes.push('Meteor → AIM-120C');
          } else {
            out.aim7 = (out.aim7 || 0) + out.aim120;
            out.aim7Type = 'super530d';
            out.aim120 = 0; delete out.aim120Type;
            notes.push('Meteor → Super 530D');
          }
        }
      } else if (req120 === 'mica_em' || req120 === 'mica_em_ng') {
        if (hasW('eu_mica_em_ng')) out.aim120Type = 'mica_em_ng';
        else if (hasW('eu_mica_em')) out.aim120Type = 'mica_em';
        else {
          out.aim7 = (out.aim7 || 0) + out.aim120;
          out.aim7Type = 'super530d';
          out.aim120 = 0; delete out.aim120Type;
          notes.push('MICA EM → Super 530D');
        }
      }
    }
    if ((out.aim7 || 0) > 0 && out.aim7Type === 'meteor' && !hasW('eu_meteor')) {
      if (hasW('eu_mica_em_ng') || hasW('eu_mica_em')) {
        out.aim120 = (out.aim120 || 0) + out.aim7;
        out.aim120Type = hasW('eu_mica_em_ng') ? 'mica_em_ng' : 'mica_em';
        out.aim7 = 0; delete out.aim7Type;
        notes.push('Meteor → MICA EM');
      } else {
        out.aim7Type = 'super530d';
        notes.push('Meteor → Super 530D');
      }
    }
    if ((out.spear3 || 0) > 0 && !hasW('eu_spear3')) {
      const c = out.spear3; out.spear3 = 0;
      if (hasW('eu_sdb')) { out.sdb = (out.sdb || 0) + c; notes.push('SPEAR 3 → SDB'); }
      else if (hasW('eu_aasm')) { out.gbu32 = (out.gbu32 || 0) + Math.max(2, Math.ceil(c / 2)); notes.push('SPEAR 3 → GBU-32'); }
      else ensureFallbackBomb('mk84', Math.min(4, Math.ceil(c / 2)), 'SPEAR 3 → Mk 84');
    }
    if ((out.sdb || 0) > 0 && !hasW('eu_sdb')) {
      const c = out.sdb; out.sdb = 0;
      if (hasW('eu_aasm')) { out.gbu32 = (out.gbu32 || 0) + Math.max(2, Math.ceil(c / 2)); notes.push('SDB → GBU-32'); }
      else ensureFallbackBomb('mk84', Math.min(4, Math.ceil(c / 2)), 'SDB → Mk 84');
    }
    if (!hasW('eu_aasm')) {
      for (const f of ['aasm', 'gbu32', 'agm']) {
        if (f === 'agm' && isGen3StarterAgm(out.agmKind)) continue;
        if ((out[f] || 0) > 0) {
          const c = out[f]; out[f] = 0;
          const lbl = f === 'agm' ? 'AGM-65' : f.toUpperCase();
          ensureFallbackBomb('mk83', Math.min(4, Math.max(2, Math.ceil(c / 2))), `${lbl} → Mk 83`);
        }
      }
    }
    if (!hasW('eu_scalp')) {
      for (const f of ['scalp', 'taurus', 'ashm']) {
        if ((out[f] || 0) > 0) {
          const c = out[f]; out[f] = 0;
          ensureFallbackBomb('mk84', Math.min(4, c), `${f.toUpperCase()} → Mk 84`);
        }
      }
    }
  }

  // 5) 중국 무장 트리 해결 (PL-5E II 스타터 · PL-10/12/15/17 · YJ-12)
  else if (nation === 'chn') {
    if ((out.aim9 || 0) > 0) {
      const req9 = out.aim9Type || 'pl5e';
      if (req9 === 'ty90') {
        if (!hasW('cn_ty90')) { out.aim9 = 0; delete out.aim9Type; notes.push('TY-90 미해금'); }
      } else if (req9 === 'pl10' && !hasW('cn_pl10')) {
        out.aim9Type = 'pl5e';
        notes.push('PL-10 → PL-5E II');
      }
    }
    if (out.agmKind === 'akd10' && (out.agm || 0) > 0 && !hasW('cn_akd10')) {
      out.agm = 0; delete out.agmKind;
      out.rockets = (out.rockets || 0) + 14; out.rocketKind = out.rocketKind || 'type90';
      notes.push('AKD-10 → Type 90-1');
    }
    if ((out.aim120 || 0) > 0) {
      // PL-12/15 미해금: 다른 나라의 AIM-7M처럼 기본 반능동탄 PL-11로 대체 (중거리 슬롯 유지)
      const toPl11 = (from) => { out.aim7 = (out.aim7 || 0) + out.aim120; out.aim7Type = 'pl11'; out.aim120 = 0; delete out.aim120Type; notes.push(`${from} → PL-11`); };
      if (out.aim120Type === 'pl17' && !hasW('cn_pl17')) {
        if (hasW('cn_pl15')) { out.aim120Type = 'pl15'; notes.push('PL-17 → PL-15'); }
        else if (hasW('cn_pl12')) { out.aim120Type = 'pl12'; notes.push('PL-17 → PL-12'); }
        else toPl11('PL-17');
      } else if (out.aim120Type === 'pl15' && !hasW('cn_pl15')) {
        if (hasW('cn_pl12')) {
          out.aim120Type = 'pl12';
          notes.push('PL-15 → PL-12');
        } else toPl11('PL-15');
      } else if (out.aim120Type === 'pl12') {
        if (hasW('cn_pl15')) {
          out.aim120Type = 'pl15';
        } else if (!hasW('cn_pl12')) toPl11('PL-12');
      }
    }
    if ((out.ls6 || 0) > 0 && !hasW('cn_ls6')) {
      const c = out.ls6; out.ls6 = 0;
      ensureFallbackBomb('mk84', Math.min(4, Math.ceil(c / 2)), 'LS-6 → Mk 84');
    }
    if (!hasW('cn_ashm') && !hasW('cn_yj12')) {
      for (const f of ['ashm', 'kh31p', 'agm', 'kh59', 'kh69']) {
        if (f === 'ashm' && ac.key === 'q5e') continue;
        if ((out[f] || 0) > 0) {
          const c = out[f]; out[f] = 0;
          ensureFallbackBomb('mk84', Math.min(4, c), `${f.toUpperCase()} → Mk 84`);
        }
      }
    }
  }

  // 6) 일본 무장 트리 해결 (AIM-9M/AIM-7M/ASM-2 스타터 · AAM-3/5/4B · JNAAM/Meteor · ASM-3)
  else if (nation === 'jpn') {
    if ((out.aim9 || 0) > 0) {
      const req9 = out.aim9Type || 'aim9m';
      if (req9 === 'aam5' && !hasW('jp_aam5')) {
        out.aim9Type = hasW('jp_aam3') ? 'aam3' : 'aim9m';
        notes.push(`AAM-5 → ${out.aim9Type === 'aam3' ? 'AAM-3' : 'AIM-9M'}`);
      } else if (req9 === 'aam3' && !hasW('jp_aam3')) {
        out.aim9Type = 'aim9m';
        notes.push('AAM-3 → AIM-9M');
      } else if (req9 === 'aim9' && !hasW('jp_aim9x')) {
        out.aim9Type = hasW('jp_aam3') ? 'aam3' : 'aim9m';
        notes.push(`AIM-9X → ${out.aim9Type === 'aam3' ? 'AAM-3' : 'AIM-9M'}`);
      }
    }
    if ((out.aim120 || 0) > 0) {
      const req120 = out.aim120Type || 'aim120';
      if (req120 === 'meteor' && !hasW('jp_meteor')) {
        if (hasW('jp_aam4b')) { out.aim120Type = 'aam4b'; notes.push('JNAAM → AAM-4B'); }
        else if (hasW('jp_aim120d')) { out.aim120Type = 'aim120d'; notes.push('JNAAM → AIM-120D'); }
        else if (hasW('jp_aim120c')) { out.aim120Type = 'aim120'; notes.push('JNAAM → AIM-120C'); }
        else { out.aim7 = (out.aim7 || 0) + out.aim120; out.aim120 = 0; delete out.aim120Type; notes.push('JNAAM → AIM-7M'); }
      } else if (req120 === 'aam4b' && !hasW('jp_aam4b')) {
        if (hasW('jp_aim120d')) { out.aim120Type = 'aim120d'; notes.push('AAM-4B → AIM-120D'); }
        else if (hasW('jp_aim120c')) { out.aim120Type = 'aim120'; notes.push('AAM-4B → AIM-120C'); }
        else { out.aim7 = (out.aim7 || 0) + out.aim120; out.aim120 = 0; delete out.aim120Type; notes.push('AAM-4B → AIM-7M'); }
      } else if (req120 === 'aim120d' && !hasW('jp_aim120d')) {
        if (hasW('jp_aim120c')) { out.aim120Type = 'aim120'; notes.push('AIM-120D → AIM-120C'); }
        else { out.aim7 = (out.aim7 || 0) + out.aim120; out.aim120 = 0; delete out.aim120Type; notes.push('AIM-120D → AIM-7M'); }
      } else if (req120 === 'aim120' && !hasW('jp_aim120c')) {
        out.aim7 = (out.aim7 || 0) + out.aim120;
        out.aim120 = 0; delete out.aim120Type;
        notes.push('AIM-120C → AIM-7M');
      }
    }
    if ((out.gbu31 || 0) > 0 && !hasW('jp_jdam')) {
      const c = out.gbu31; out.gbu31 = 0; ensureFallbackBomb('mk84', c, 'GBU-31 → Mk 84');
    }
    if ((out.gbu32 || 0) > 0 && !hasW('jp_jdam')) {
      const c = out.gbu32; out.gbu32 = 0; ensureFallbackBomb('mk83', c, 'GBU-32 → Mk 83');
    }
    if ((out.sdb || 0) > 0 && !hasW('jp_sdb')) {
      const c = out.sdb; out.sdb = 0;
      if (hasW('jp_jdam')) { out.gbu32 = (out.gbu32 || 0) + Math.max(2, Math.ceil(c / 2)); notes.push('SDB → GBU-32'); }
      else ensureFallbackBomb('mk83', Math.ceil(c / 2), 'SDB → Mk 83');
    }
    if (!hasW('jp_standoff')) {
      for (const f of ['jassm', 'lrasm', 'agm', 'aargm']) {
        if ((out[f] || 0) > 0) {
          const c = out[f]; out[f] = 0;
          ensureFallbackBomb('mk84', Math.min(4, c), `${f.toUpperCase()} → Mk 84`);
        }
      }
    }
  }

  if (notes.length) out._treeSubst = notes;
  return out;
}

const _origResolveSlot2KeyTree = resolveSlot2Key;

resolveSlot2Key = function(ac, L) {
  if (typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled && L) {
    if (L.aim120Type) {
      if (L.aim120Type === 'aim120') return null; // 기본 WPN.aim120 사용
      return L.aim120Type;
    }
    if ((L.aim120 || 0) > 0) {
      const nat = getAircraftNation(ac && ac.key);
      if (nat === 'usa' && isTreeWeaponUnlocked('us_aim120d')) return 'aim120d';
      if (nat === 'rok' && isTreeWeaponUnlocked('kr_aim120d')) return 'aim120d';
      if (nat === 'jpn' && isTreeWeaponUnlocked('jp_aim120d')) return 'aim120d';
      if (nat === 'eur' && isTreeWeaponUnlocked('eu_aim120d') && ac && (ac.key === 'f35a_eur' || ac.key === 'ef2000' || ac.key === 'gripen_e')) return 'aim120d';
      if (nat === 'rus') return isTreeWeaponUnlocked('ru_r77m') ? 'r77m' : 'r77_1';
      return null;
    }
    return null;
  }
  return _origResolveSlot2KeyTree(ac, L);
};

const _origSelAcOrderTechTree = selAcOrder;

selAcOrder = function(mission) {
  if (mission === 5.5 && AIRCRAFT.f35c_nuke) return ['f35c_nuke'];
  if (mission === 5.6 && AIRCRAFT.bm335) return ['bm335'];
  if (typeof TECH_TREE_CFG === 'undefined' || !TECH_TREE_CFG.enabled) {
    const rawList = _origSelAcOrderTechTree(mission);
    if (mission === 4 && typeof isCarrierCapableAc === 'function') {
      const cOnly = rawList.filter((k) => isCarrierCapableAc(k));
      return cOnly.length ? cOnly : ['f8e'];
    }
    return rawList;
  }
  const orderedKeys = [
    // 전 국가 역할군별 3세대 무료 기본 스타터 16종을 선두 배치
    'f4e', 'a7d', 'f8e', 'a4m', 'mig21', 'su17m4', 'yak38m', 'kf5e', 'mirage3', 'jaguar', 'harrier_gr3', 'j35j', 'j7e', 'q5e', 'f4ej_kai', 'f1_jp',
    // USA 트리 (공군전투·공군공격·폭격·함재전투·함재공격)
    'f16', 'f16v', 'f35a', 'f15', 'f15e', 'f15ex', 'a10', 'ac130', 'b1b', 'b2a', 'f14d', 'f18c', 'f18', 'ea18g', 'a6e', 'f35b', 'f35c', 'f35c_nuke', 'f47', 'faxx', 'f22',
    // RUS 트리 (공군전투·공군공격·폭격·해군함재)
    'mig29smt', 'su27', 'su47', 'su30sm2', 'su75', 'pakdp', 'su25sm3', 'su24', 'su24mp', 'su34', 'tu22', 'tu160m2', 'pakda', 'mig31', 'mig31k', 'yak141', 'su33', 'mig29kr', 'su35', 'su57',
    // ROK 트리 (공군 전용)
    'fa50', 'kf16u', 'f15k', 'f15k_upg', 'f35a_rok', 'kf21', 'kf21_b2', 'kf21_b3', 'kfxx',
    // EUR 트리 (공군전투·공군공격·해군함재·스웨덴 사브)
    'm2000', 'ef2000', 'rafale', 'rafale_f5', 'tornado_ids', 'tornado_gr4', 'tornado_ecr', 'harrier_na', 'harrier2p', 'super_etendard', 'rafale_m', 'f35a_eur', 'f35b_eur', 'ja37', 'gripen_c', 'gripen_e', 'gcap', 'fcas',
    // CHN 트리 (공군전투·해군함재·공군공격·폭격)
    'j10a', 'j10c', 'j16', 'j16d', 'j15', 'j15t', 'j15dt', 'j35', 'jh7a', 'jh7a2', 'h6k', 'h20', 'j20', 'j50', 'j36',
    // JPN 트리 (방공제공·지원대함·함재실증)
    'f15j', 'f2a', 'x2_jp', 'f15jsi', 'f35a_jp', 'f35b_jp', 'f3_jp',
    // BOSS & 6개국 합산 슈퍼플레인 (6~7세대) + 테크트리 외 자동해금 특수기(BM-335) + 배틀패스 Wave 1 (S1/S2)
    'x40', 'cfa44', 'pwmk1', 'adfx02', 'x02s', 'adf11f', 'bm335', 'f15smtd', 'xfa27', 'f16xl', 'adf01',
  ];
  for (const k in TECH_TREE_AIRCRAFT) {
    if (!orderedKeys.includes(k)) orderedKeys.push(k);
  }
  const result = [];
  for (const k of orderedKeys) {
    if (!AIRCRAFT[k]) continue;
    if (!isTreeAircraftUnlocked(k)) continue;
    const node = TECH_TREE_AIRCRAFT[k];
    if (node && node.bossKey && !TECH_TREE_STATE.unlockAll && typeof ACE_PLAYABLE !== 'undefined' && ACE_PLAYABLE[k]) {
      if (mission != null && !ACE_PLAYABLE[k].includes(mission)) continue;
    }
    if (mission === 4 && typeof isCarrierCapableAc === 'function' && !isCarrierCapableAc(k)) continue;
    result.push(k);
  }
  if (mission === 4) return result.length ? result : ['f8e'];
  return result.length ? result : ['f4e'];
};

const GEN_NUM_BY_IDX = [3.0, 4.0, 4.5, 5.0, 6.0, 7.0];

const FICTIONAL_AIRCRAFT_KEYS = new Set(['x40', 'cfa44', 'pwmk1', 'adfx02', 'x02s', 'adf11f', 'xfa27', 'adf01', 'xfa27rail', 'adf01helios', 'nightmare']);

function getAircraftGenMeta(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  const node = k && TECH_TREE_AIRCRAFT[k];
  const ac = (typeof acOrKey === 'object' && acOrKey) ? acOrKey : (k && typeof AIRCRAFT !== 'undefined' ? AIRCRAFT[k] : null);
  const idx = node && typeof node.genIdx === 'number' ? node.genIdx : ((ac && ac.isClassicJet) ? -1 : 1);
  if (idx < 0) {
    const isGen2 = (node && String(node.gen) === '2') || (ac && ac.classicGen === 2);
    return isGen2
      ? { id: '2', idx: -1, label: '2세대', short: '2G', color: '#c4b49a' }
      : { id: '1', idx: -1, label: '1세대', short: '1G', color: '#a89f91' };
  }
  return GEN_TIERS[Math.max(0, Math.min(5, idx))] || GEN_TIERS[1];
}

function getAircraftGenNum(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  const node = k && TECH_TREE_AIRCRAFT[k];
  const ac = (typeof acOrKey === 'object' && acOrKey) ? acOrKey : (k && typeof AIRCRAFT !== 'undefined' ? AIRCRAFT[k] : null);
  if (node && typeof node.genIdx === 'number') {
    if (node.genIdx < 0) {
      return (String(node.gen) === '2' || (ac && ac.classicGen === 2)) ? 2.0 : 1.0;
    }
    return GEN_NUM_BY_IDX[Math.max(0, Math.min(5, node.genIdx))] || 4.0;
  }
  if (ac && ac.isClassicJet) return ac.classicGen === 2 ? 2.0 : 1.0;
  if (k && FICTIONAL_AIRCRAFT_KEYS.has(k)) return k === 'adf11f' ? 7.0 : 6.0;
  const et = k && typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[k];
  if (et) {
    if (typeof et.genNum === 'number') return et.genNum;
    if (typeof et.genIdx === 'number') {
      if (et.genIdx < 0) return 1.5;
      return GEN_NUM_BY_IDX[Math.max(0, Math.min(5, et.genIdx))] || 4.0;
    }
  }
  return 4.0;
}

function isAceOrBossTarget(target) {
  if (!target) return false;
  return !!(
    target.isAce || target.isBoss || target.ace ||
    target.isX40 || target.isAdfx02 || target.isCfa44 || target.isPwmk1 ||
    target.isAquila || target.isKhan || target.isTengri || target.isMolido ||
    target.werewolfId
  );
}

function getEnemyGenNum(target) {
  if (!target) return 4.0;
  if (target.isX40 || target.isAdfx02 || target.isCfa44 || target.isPwmk1) return 6.0;
  const aceKey = (typeof target.ace === 'string') ? target.ace : null;
  if (aceKey && FICTIONAL_AIRCRAFT_KEYS.has(aceKey)) return 6.0;
  if ((target.isBoss || target.isAce || target.ace) && (target.isFictional || FICTIONAL_AIRCRAFT_KEYS.has(target.acKey) || FICTIONAL_AIRCRAFT_KEYS.has(target.model) || FICTIONAL_AIRCRAFT_KEYS.has(target.typeKey) || FICTIONAL_AIRCRAFT_KEYS.has(target.code))) {
    return 6.0;
  }
  const k = aceKey || target.typeKey || target.code || target.acKey || target.model || (target.ac && target.ac.key);
  if (k && FICTIONAL_AIRCRAFT_KEYS.has(k)) return 6.0;
  if (isAceOrBossTarget(target)) {
    // 가상 에이스(X-40, ADFX-02, CFA-44, PW-Mk.I 등)는 전부 6세대 취급
    const nm = String(target.name || target.callsign || '');
    if (/X-?40|ADFX|MORGAN|CFA-?44|PW-?MK|CRIMSON|SOL|PIXY|NIGHTMARE|NOSFERATU/i.test(nm)) return 6.0;
    if (/F-?22|SU-?57|J-?20|F-?35|SU-?75/i.test(nm)) return 5.0;
    if (/SU-?35|RAFALE|TYPHOON|EF2000|KF-?21|F-?15EX|F-?15K/i.test(nm)) return 4.5;
  }
  if (k && typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[k]) {
    const et = ENEMY_TYPES[k];
    if (typeof et.genNum === 'number') return et.genNum;
    if (typeof et.genIdx === 'number') return GEN_NUM_BY_IDX[Math.max(0, Math.min(4, et.genIdx))] || 4.0;
  }
  if (k && TECH_TREE_AIRCRAFT[k]) return getAircraftGenNum(k);
  if (target.kind === 'bomber') return 4.0;
  if (target.stealth || (target.stealthLock && target.stealthLock > 0)) return 5.0;
  return 4.0;
}

function isAirToAirKpTarget(target) {
  if (!target) return false;
  if (target.isUav || target.isM6Uav || target.isSluav || target.isSubPart || target.isXanxusPart || target.isChandelierPart || target.isAasPart) {
    return false;
  }
  return target.kind === 'escort' || target.kind === 'bomber' || target.kind === 'fighter' || isAceOrBossTarget(target);
}

function calcTargetKpReward(target, playerAc) {
  if (!target) return { kp: 1, baseKp: 1, genDelta: 0 };

  let baseKp = 1;
  // 1) 거대 보스 파츠 / 특수 코어
  if (target.isSubPart || target.isXanxusPart || target.isChandelierPart || target.isAasPart) {
    if (target.partType === 'cannonCore' || target.partType === 'chandCore' || target.partType === 'bellyCore' || target.partType === 'reactorCore' || target.isBossCore) {
      baseKp = 6;
    } else if (target.partType === 'ballast' || target.partType === 'chandCool' || target.partType === 'mainProp' || target.partType === 'powerNode' || target.partType === 'laserTurret') {
      baseKp = 4;
    } else if (target.partType === 'chandAag' || target.partType === 'aag') {
      baseKp = 1;
    } else {
      baseKp = 2;
    }
    return { kp: baseKp, baseKp, genDelta: 0 };
  }

  // 2) 에이스·보스기 (6 KP)
  if (isAceOrBossTarget(target)) {
    baseKp = 6;
  } else if (target.isUav || target.isM6Uav || target.isSluav) {
    // 무인기 (1 KP)
    return { kp: 1, baseKp: 1, genDelta: 0 };
  } else if (target.kind === 'ship') {
    // 함선 (4 KP)
    return { kp: 4, baseKp: 4, genDelta: 0 };
  } else if (target.kind === 'aag' || target.kind === 'apc' || target.kind === 'truck' || target.subKind === 'truck' || target.subKind === 'apc') {
    // AAG, 경장갑차량/트럭 (1 KP)
    return { kp: 1, baseKp: 1, genDelta: 0 };
  } else if (target.kind === 'tank' || target.kind === 'sam' || target.kind === 'silo' || target.kind === 'bunker' || target.subKind === 'mbt' || target.subKind === 'bunker') {
    // MBT, SAM, 사일로/벙커 (2 KP)
    return { kp: 2, baseKp: 2, genDelta: 0 };
  } else if (target.isFlightLead) {
    // 각 편대 편대장 (4 KP)
    baseKp = 4;
  } else if (target.kind === 'escort' || target.kind === 'fighter' || target.kind === 'bomber') {
    const eGen = getEnemyGenNum(target);
    if (eGen >= 5.0 || target.stealth || (target.stealthLock && target.stealthLock > 0)) baseKp = 4;
    else if (eGen >= 4.0 || target.kind === 'bomber') baseKp = 2;
    else baseKp = 1;
  } else {
    baseKp = 1;
  }

  // 3) 공대공 세대차 보정 (올림 처리, 최소 1 KP 보장)
  let genDelta = 0;
  if (isAirToAirKpTarget(target) && playerAc) {
    const pGen = getAircraftGenNum(playerAc);
    const eGen = getEnemyGenNum(target);
    genDelta = Math.ceil(eGen - pGen);
  }
  const kp = Math.max(1, baseKp + genDelta);
  return { kp, baseKp, genDelta };
}

function getMissionClearKpBonus(W) {
  if (!W || W.isTraining || W.isArena || W.isTest) return 0;
  const m = Number(W.mission);
  if (!Number.isFinite(m) || m <= 0) return 0;
  if (m >= 7) return 20; // SP1~SP6
  if (m >= 4) return 14; // M4~M6, M5.5, M5.6, M6.5
  return 10;             // M1~M3
}

function getNationGenerationWindow(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key) || 'f4e';
  const node = TECH_TREE_AIRCRAFT[k];
  const nation = (node && node.nation) || 'usa';
  const playerGenIdx = (node && typeof node.genIdx === 'number')
    ? Math.max(-1, Math.min(5, node.genIdx))
    : (nation === 'boss' ? 4 : 1);
  const playerGenNum = playerGenIdx < 0 ? (node && node.gen === '2' ? 2.0 : 1.0) : (GEN_NUM_BY_IDX[playerGenIdx] || 4.0);

  let minEnemyIdx, maxEnemyIdx, rangeLabel;
  if (playerGenIdx < 0) {
    minEnemyIdx = -1; maxEnemyIdx = -1;
    rangeLabel = '1~2세대 클래식 제트기 · 2차대전 함대/고사포';
  } else if (playerGenIdx === 0) {
    minEnemyIdx = 0; maxEnemyIdx = 1;
    rangeLabel = '3세대 주력 · 4세대 일부';
  } else if (playerGenIdx === 1) {
    minEnemyIdx = 0; maxEnemyIdx = 2;
    rangeLabel = '4세대 주력 · 3/4.5세대 혼성';
  } else if (playerGenIdx === 2) {
    minEnemyIdx = 0; maxEnemyIdx = 3;
    rangeLabel = '4~4.5세대 주력 · 극소수 3G/5G 최대 1기';
  } else if (playerGenIdx === 3) {
    minEnemyIdx = 1; maxEnemyIdx = 3;
    rangeLabel = '4.5~5세대 주력 · 5세대 스텔스 최대 2기';
  } else if (playerGenIdx === 4) {
    minEnemyIdx = 2; maxEnemyIdx = 3;
    rangeLabel = '4.5~5세대 정예 · 5세대 스텔스 최대 3기';
  } else {
    minEnemyIdx = 2; maxEnemyIdx = 4;
    rangeLabel = '5세대 절반 주력 · 현실 6세대 1~2기 혼성';
  }

  const bomberTier = playerGenIdx < 0 ? 0 : (playerGenIdx >= 2 ? 2 : 1);
  return {
    nation,
    playerGenIdx,
    playerGenNum,
    maxGenIdx: Math.min(4, playerGenIdx), // 하위 호환 필드 유지
    minEnemyIdx,
    maxEnemyIdx,
    bomberTier,
    eraTier: bomberTier,
    maxGenLabel: playerGenIdx < 0 ? '1~2세대 클래식' : (GEN_TIERS[playerGenIdx] || GEN_TIERS[4]).label,
    enemyRangeLabel: rangeLabel,
    bomberLabel: ENEMY_BOMBER_TIERS[bomberTier].label,
    samLabel: ENEMY_SAM_TIERS[bomberTier].label,
    shipLabel: ENEMY_SHIP_TIERS[bomberTier].label,
  };
}

const ENEMY_GEN_POOLS = {
  '-1': { west: ['f86', 'hnt'],               east: ['m17', 'm19'] },
  0: { west: ['f4', 'f5', 'm3'],              east: ['21', 'j7'] },
  1: { west: ['16', '18', '15', 'm2'],        east: ['27', '29', '33', 'j10'] },
  2: { west: ['16v', '15x', 'ef', 'rf', 'k21', 'f2a', 'grpe'], east: ['34', 'j16', '47'] },
  3: { west: ['35', '35c', '22s', 'k21b3'],   east: ['75', 'j20', '57s'] },
  4: { west: ['f47', 'fx', 'gc', 'fc', 'kx', 'f3'], east: ['j50', 'j36', 'pd'] },
};

function _enemyFamilyOf(code) {
  const et = ENEMY_TYPES[code];
  if (et && et.family) return et.family;
  if (code === 'k21' || code === 'k21b3') return 'kf21';
  if (code === '35' || code === '35c') return 'f35';
  if (code === '16' || code === '16v') return 'f16';
  if (code === '15' || code === '15x') return 'f15';
  return code || 'unknown';
}

function _isGen6EnemyCode(code) {
  const et = ENEMY_TYPES[code];
  return !!(et && et.genIdx >= 4);
}

function _isGen5EnemyCode(code) {
  const et = ENEMY_TYPES[code];
  return !!(et && et.genIdx === 3);
}

function _isStealthEnemyCode(code) {
  const et = ENEMY_TYPES[code];
  return !!(et && (et.stealth || et.genIdx >= 3));
}

function resolveEnemyCodeForWorld(W, requestedCode, opts) {
  opts = opts || {};
  if (opts.isAce || opts.isBoss || opts.isUav || opts.fixed) return requestedCode;
  if (typeof TECH_TREE_CFG === 'undefined' || !TECH_TREE_CFG.enabled) return requestedCode;
  const win = W && W.enemyGenWindow;
  if (!win) return requestedCode;

  const baseEt = ENEMY_TYPES[requestedCode] || ENEMY_TYPES['16'];
  const bloc = (baseEt && baseEt.bloc) || 'west';
  const reqGen = (baseEt && typeof baseEt.genIdx === 'number') ? baseEt.genIdx : 1;
  const pGen = typeof win.playerGenIdx === 'number' ? win.playerGenIdx : (win.maxGenIdx || 1);

  const slotIdx = typeof opts.slotIdx === 'number'
    ? opts.slotIdx
    : (W._genPickSeq = ((W._genPickSeq || 0) + 1));

  // 세대별 웨이브 스텔스/6세대 상한 결정
  const stealth5Cap = pGen <= 1 ? 0 : (pGen === 2 ? 1 : (pGen === 3 ? 2 : (pGen === 4 ? 3 : 6)));
  const gen6Cap = pGen >= 5 ? 2 : 0;

  if (!W._waveSpawnState) W._waveSpawnState = {};
  const waveKey = opts.waveKey || 'default';
  if (!W._waveSpawnState[waveKey]) {
    const waveHash = Array.from(String(waveKey)).reduce((acc, ch) => ((acc * 31) + ch.charCodeAt(0)) | 0, 7);
    const stealthRoll = typeof opts.stealthChanceOverride === 'number'
      ? opts.stealthChanceOverride
      : (pGen === 2 ? 0.30 : (pGen === 3 ? 0.88 : (pGen >= 4 ? 1.0 : 0.0)));
    const rngVal = typeof opts.randVal === 'number' ? opts.randVal : Math.random();
    W._waveSpawnState[waveKey] = {
      stealthCount: 0,
      stealth5Count: 0,
      gen6Count: 0,
      totalPicked: 0,
      allowStealthInWave: rngVal < stealthRoll,
      typeCounts: {},
      familyCounts: {},
      seq: Math.abs(waveHash),
    };
  }
  const st = W._waveSpawnState[waveKey];
  const waveSeq = st.seq++;

  // 탑승 기체 세대별 목표 세대 결정
  let targetGen;
  const r = typeof opts.randVal === 'number' ? opts.randVal : Math.random();
  if (pGen < 0) {
    // 1~2세대 클래식 제트기 탑승: 적도 1~2세대 클래식 제트기(F-86/Hunter/MiG-17/MiG-19)로 매칭
    targetGen = -1;
  } else if (pGen === 0) {
    // 3세대 탑승: 3세대 ~70% + 4세대 ~30%
    targetGen = (slotIdx % 3 === 1) ? 1 : 0;
  } else if (pGen === 1) {
    // 4세대 탑승: 4세대 주력(~60%), 3세대(~20%), 4.5세대(~20%), 스텔스 0%
    const mod = Math.abs(slotIdx) % 5;
    targetGen = mod === 0 ? 0 : (mod === 4 ? 2 : 1);
  } else if (pGen === 2) {
    // 4.5세대 탑승 (F-15K 등): 4.5G(~50%) + 4G(~35%) + 드문 3G(~12%) + 매우 드문 5G 스텔스(웨이브당 최대 1기)
    if (st.allowStealthInWave && st.stealth5Count < stealth5Cap && (slotIdx === 0 || r < 0.28)) {
      targetGen = 3;
    } else if (r < 0.13) {
      targetGen = 0;
    } else if (r < 0.48) {
      targetGen = 1;
    } else {
      targetGen = 2;
    }
  } else if (pGen === 3) {
    // 5세대 탑승: 5G 스텔스 웨이브당 최대 2기 + 4.5G 주력 + 일부 4G
    if (st.allowStealthInWave && st.stealth5Count < stealth5Cap && (st.stealth5Count === 0 || r < 0.50)) {
      targetGen = 3;
    } else if (r < 0.22) {
      targetGen = 1;
    } else {
      targetGen = 2;
    }
  } else if (pGen === 4) {
    // 6세대 탑승: 5G 스텔스 빈도·상한 상향(최대 3기) + 4.5G 정예
    if (st.allowStealthInWave && st.stealth5Count < stealth5Cap && (st.stealth5Count === 0 || r < 0.56)) {
      targetGen = 3;
    } else {
      targetGen = 2;
    }
  } else {
    // 7세대 탑승 (ADF-11F Raven): 현실 6세대 1~2기 투입 + 5세대 스텔스 약 절반(50%) + 나머지 4.5G
    if (st.gen6Count === 0) {
      targetGen = 4;
    } else if (st.gen6Count < gen6Cap && st.totalPicked >= 3 && r < 0.55) {
      targetGen = 4;
    } else {
      const want5G = (st.stealth5Count * 2) <= st.totalPicked;
      if (st.stealth5Count < stealth5Cap && (want5G || r < 0.52)) {
        targetGen = 3;
      } else {
        targetGen = 2;
      }
    }
  }

  // 세대별 상한 최종 가드
  if (targetGen >= 4 && st.gen6Count >= gen6Cap) targetGen = 3;
  if (targetGen === 3 && st.stealth5Count >= stealth5Cap) targetGen = 2;
  targetGen = Math.max(win.minEnemyIdx, Math.min(win.maxEnemyIdx, targetGen));
  if (targetGen >= 4 && st.gen6Count >= gen6Cap) targetGen = 3;
  if (targetGen === 3 && st.stealth5Count >= stealth5Cap) targetGen = 2;

  const canPick = (code) => {
    if (!ENEMY_TYPES[code]) return false;
    if (_isGen6EnemyCode(code)) {
      return st.gen6Count < gen6Cap && (st.typeCounts[code] || 0) < 1;
    }
    if (_isGen5EnemyCode(code)) {
      if (st.stealth5Count >= stealth5Cap) return false;
      const fam = _enemyFamilyOf(code);
      const maxPerType = pGen >= 5 ? 2 : 1;
      return (st.typeCounts[code] || 0) < maxPerType && (st.familyCounts[fam] || 0) < maxPerType;
    }
    const fam = _enemyFamilyOf(code);
    return (st.typeCounts[code] || 0) < 2 && (st.familyCounts[fam] || 0) < 2;
  };

  // 진영 우선 후보 풀 + 부족 시 인접 세대/전 진영 폴백으로 캡 절대 보장
  const buildCandidates = (g) => {
    const tierPool = ENEMY_GEN_POOLS[g] || ENEMY_GEN_POOLS[1];
    const primary = (tierPool && tierPool[bloc]) ? tierPool[bloc].slice() : [];
    const otherBloc = bloc === 'west' ? 'east' : 'west';
    const secondary = (tierPool && tierPool[otherBloc]) ? tierPool[otherBloc].slice() : [];
    return { primary, secondary };
  };

  let picked = null;
  if (reqGen === targetGen && canPick(requestedCode) && targetGen < 3) {
    picked = requestedCode;
  }

  const tierOrder = targetGen === 4 ? [4, 3, 2, 1]
    : targetGen === 3 ? [3, 2, 1, 0]
    : targetGen === 2 ? [2, 1, 0]
    : targetGen === 1 ? [1, 2, 0]
    : targetGen === -1 ? [-1, 0]
    : [0, 1, 2];

  for (let ti = 0; !picked && ti < tierOrder.length; ti++) {
    const g = tierOrder[ti];
    if (g >= 4 && st.gen6Count >= gen6Cap) continue;
    if (g === 3 && st.stealth5Count >= stealth5Cap) continue;
    const { primary, secondary } = buildCandidates(g);
    const lists = [primary, secondary];
    for (const list of lists) {
      if (!list.length) continue;
      const start = Math.abs(waveSeq + slotIdx * 3) % list.length;
      for (let i = 0; i < list.length; i++) {
        const cand = list[(start + i) % list.length];
        if (canPick(cand)) {
          picked = cand;
          break;
        }
      }
      if (picked) break;
    }
  }

  if (!picked) {
    const fbTier = ENEMY_GEN_POOLS[Math.min(2, targetGen)] || ENEMY_GEN_POOLS[0];
    const fallbackPool = (fbTier && fbTier[bloc]) || ['16'];
    picked = fallbackPool[Math.abs(waveSeq) % fallbackPool.length];
  }

  // 카운터 기록
  st.totalPicked++;
  if (_isGen6EnemyCode(picked)) {
    st.gen6Count++;
    st.stealthCount++;
  } else if (_isGen5EnemyCode(picked)) {
    st.stealth5Count++;
    st.stealthCount++;
  } else if (_isStealthEnemyCode(picked)) {
    st.stealthCount++;
  }
  const fam = _enemyFamilyOf(picked);
  st.typeCounts[picked] = (st.typeCounts[picked] || 0) + 1;
  st.familyCounts[fam] = (st.familyCounts[fam] || 0) + 1;
  return picked;
}

function resolveBomberProfileForWorld(W, isFast) {
  if (typeof TECH_TREE_CFG === 'undefined' || !TECH_TREE_CFG.enabled) return null;
  const tier = (W && W.bomberTier) || (W && W.enemyGenWindow && W.enemyGenWindow.bomberTier) || 1;
  const spec = ENEMY_BOMBER_TIERS[tier] || ENEMY_BOMBER_TIERS[1];
  return isFast ? spec.fast : spec.std;
}

const DATALINK_STANDARDS = {
  NONE:   { id: 'NONE',   name: 'DL 미탑재', short: 'NO DL',  color: '#7a8c94', desc: '전술 데이터링크 미장착 (단독 레이더·육안 교전)' },
  LINK16: { id: 'LINK16', name: 'Link-16',   short: 'L16',    color: '#54f0a0', desc: '서방·NATO·한국 표준 전술 데이터링크 (미·한·유럽 상호 호환)' },
  TKS2:   { id: 'TKS2',   name: 'TKS-2',     short: 'TKS-2',  color: '#64d2ff', desc: '러시아 전술 데이터링크 TKS-2 / S-108 (러시아 기체 전용)' },
  JIDS:   { id: 'JIDS',   name: 'JIDS',      short: 'JIDS',   color: '#f2b84b', desc: '중국 PLA 전술 데이터링크 JIDS (중국 기체 전용)' },
  OMNI:   { id: 'OMNI',   name: 'OMNI-DL',   short: 'OMNI',   color: '#d088ff', desc: '가상 슈퍼플레인 범용 전술 데이터링크 (모든 DL 탑재 기체와 양방향 호환)' },
};

const AIRCRAFT_DATALINK = {
  // NONE (DL 미탑재 — 1~2세대 클래식 제트기 14종 + 3세대 아날로그·냉전기 & 공대공 DL 미지원 공격·폭격기)
  f86f: 'NONE', f84f: 'NONE', f9f: 'NONE', fj4b: 'NONE',
  mig17f: 'NONE', mig19s: 'NONE', f86f_rok: 'NONE',
  hunter_f6: 'NONE', mystere4: 'NONE', sea_hawk: 'NONE', j29f: 'NONE',
  j5: 'NONE', j6: 'NONE', f86f_jp: 'NONE',
  f4e: 'NONE', a7d: 'NONE', f8e: 'NONE', a4m: 'NONE', a6e: 'NONE', ac130: 'NONE',
  mig21: 'NONE', su17m4: 'NONE', yak38m: 'NONE', su25sm3: 'NONE', su24: 'NONE', tu22: 'NONE', tu160m2: 'TKS2', bm335: 'NONE',
  kf5e: 'NONE',
  mirage3: 'NONE', jaguar: 'NONE', harrier_gr3: 'NONE', super_etendard: 'NONE', j35j: 'NONE',
  j7e: 'NONE', q5e: 'NONE',
  f4ej_kai: 'NONE', f1_jp: 'NONE',

  // LINK16 (서방·NATO·한국·일본·스웨덴 표준 Link-16 MIDS/JTIDS — 미·한·유럽·일본 호환)
  f16: 'LINK16', f16v: 'LINK16', f15: 'LINK16', f15e: 'LINK16', f15ex: 'LINK16',
  f14d: 'LINK16', f18c: 'LINK16', f18: 'LINK16', ea18g: 'LINK16', f35b: 'LINK16', f35c: 'LINK16', f35c_nuke: 'LINK16',
  f22: 'LINK16', f47: 'LINK16', faxx: 'LINK16', a10: 'LINK16', b1b: 'LINK16',
  fa50: 'LINK16', kf16u: 'LINK16', f15k: 'LINK16', f15k_upg: 'LINK16',
  kf21: 'LINK16', kf21_b2: 'LINK16', kf21_b3: 'LINK16', kfxx: 'LINK16',
  m2000: 'LINK16', ef2000: 'LINK16', rafale: 'LINK16', rafale_f5: 'LINK16', f35a_eur: 'LINK16', gcap: 'LINK16', fcas: 'LINK16',
  tornado_ids: 'LINK16', tornado_gr4: 'LINK16', tornado_ecr: 'LINK16', harrier_na: 'LINK16', harrier2p: 'LINK16',
  ja37: 'LINK16', gripen_c: 'LINK16', gripen_e: 'LINK16',
  f15j: 'LINK16', f2a: 'LINK16', x2_jp: 'LINK16', f15jsi: 'LINK16', f35a_jp: 'LINK16', f35b_jp: 'LINK16', f3_jp: 'LINK16',

  // TKS2 (러시아 전술 데이터링크 TKS-2 / S-108)
  mig29smt: 'TKS2', mig29kr: 'TKS2', mig31: 'TKS2', mig31k: 'TKS2',
  su27: 'TKS2', su33: 'TKS2', su34: 'TKS2', su35: 'TKS2', su47: 'TKS2', su57: 'TKS2', su75: 'TKS2', pakdp: 'TKS2', pakda: 'TKS2',

  // JIDS (중국 PLA 전술 데이터링크)
  j10a: 'JIDS', j10c: 'JIDS', j16: 'JIDS', j16d: 'JIDS', j15: 'JIDS', j15t: 'JIDS', jh7a: 'JIDS', jh7a2: 'JIDS', h6k: 'JIDS', h20: 'JIDS', j20: 'JIDS', j50: 'JIDS', j36: 'JIDS',

  // OMNI (가상 슈퍼플레인 범용 전술 데이터링크)
  x40: 'OMNI', cfa44: 'OMNI', pwmk1: 'OMNI', adfx02: 'OMNI', xfa27: 'OMNI', adf01: 'OMNI', xfa27rail: 'OMNI', adf01helios: 'OMNI', x02s: 'OMNI', adf11f: 'OMNI',
  f15smtd: 'LINK16', f16xl: 'LINK16',
  // AWACS 조기경보기 3종 (진영별 데이터링크 규격 엄격 대응)
  e737: 'LINK16',
  a100: 'TKS2',
  kj2000: 'JIDS',
};

const AWACS_AIRCRAFT_DEF = {
  e737:   { key: 'e737',   name: 'E-737 Peace Eye', short: 'E-737',   dl: 'LINK16', dlName: 'Link-16 (미·한·유럽·일)', col: [110, 175, 225] },
  a100:   { key: 'a100',   name: 'A-100 Premier',   short: 'A-100',   dl: 'TKS2',   dlName: 'TKS-2 (러시아)',          col: [130, 155, 175] },
  kj2000: { key: 'kj2000', name: 'KJ-2000 Mainring',short: 'KJ-2000', dl: 'JIDS',   dlName: 'JIDS (중국)',             col: [185, 165, 120] },
};

// 시뮬레이션 리얼리즘 커스텀 수정자 4종 (난이도 독립 · KP 배율 보너스 최대 +60%)
const REALISM_MODS_KEY = 'fs_realism_mods_v1';
const REALISM_MODS_DEF = [
  { key: 'glocHardcore',   label: 'G-LOC(HC)',   kpBonus: 0.15, desc: '레드아웃 시 콕핏 실피해 · 블랙아웃 횟수 누적 피해' },
  { key: 'limitedAmmo',    label: '탄약제한',    kpBonus: 0.20, desc: 'IR 포함 전 무장 자동/현장 재보급 전면 금지' },
  { key: 'noAllyMarkers',  label: '아군마커OFF', kpBonus: 0.10, desc: '3D HUD 아군·윙맨 마커 제거 (육안/NCTR 식별)' },
  { key: 'realisticRadar', label: '레이더현실화', kpBonus: 0.15, desc: '레이더 탐지콘 축소 · 스캔 주기 현실화' },
];
const REALISM_MODS = (() => {
  const def = { glocHardcore: false, limitedAmmo: false, noAllyMarkers: false, realisticRadar: false };
  try {
    const raw = typeof localStorage !== 'undefined' && localStorage.getItem(REALISM_MODS_KEY);
    if (raw) Object.assign(def, JSON.parse(raw));
  } catch (_) {}
  return def;
})();
function isRealismModOn(key) { return !!(REALISM_MODS && REALISM_MODS[key]); }
function toggleRealismMod(key) {
  if (!(key in REALISM_MODS)) return false;
  REALISM_MODS[key] = !REALISM_MODS[key];
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(REALISM_MODS_KEY, JSON.stringify(REALISM_MODS)); } catch (_) {}
  return REALISM_MODS[key];
}
function getRealismKpMultiplier() {
  let bonus = 0;
  for (const m of REALISM_MODS_DEF) if (REALISM_MODS[m.key]) bonus += m.kpBonus;
  return 1 + bonus;
}

function _resolveAcKeyForDl(acOrKey) {
  if (!acOrKey) return 'f15';
  if (typeof acOrKey === 'string') return acOrKey;
  return acOrKey.key || acOrKey.model || 'f15';
}

function getAircraftDatalink(acOrKey) {
  const k = _resolveAcKeyForDl(acOrKey);
  const ac = (typeof acOrKey === 'object' && acOrKey && acOrKey.key) ? acOrKey : (AIRCRAFT[k] || null);
  const code = (ac && ac.isClassicJet) ? 'NONE' : (AIRCRAFT_DATALINK[k] || 'LINK16');
  const base = DATALINK_STANDARDS[code] || DATALINK_STANDARDS.LINK16;
  // 일본 F-2A 고증: J/APG-2 AESA 레이더는 보유하나 Link-16은 수신 전용(RX-only). 같은 방식의 기체는 ac.dlRxOnly로 지정 (XFV-12A)
  const rxOnly = !!(base.id !== 'NONE' && ((ac && ac.noRadar) || k === 'f2a' || (ac && ac.dlRxOnly)));
  return Object.assign({}, base, { rxOnly });
}

function playerCanUseDatalink(acOrKey) {
  return getAircraftDatalink(acOrKey).id !== 'NONE';
}

function canTransmitDatalink(acOrKey) {
  const dl = getAircraftDatalink(acOrKey);
  return dl.id !== 'NONE' && !dl.rxOnly;
}

function areDatalinksCompatible(acA, acB) {
  const a = getAircraftDatalink(acA).id;
  const b = getAircraftDatalink(acB).id;
  if (a === 'NONE' || b === 'NONE') return false;
  if (a === 'OMNI' || b === 'OMNI') return true;
  return a === b;
}

function getDatalinkCompatStatus(playerAcOrKey, wingmanAcOrKey) {
  const pDl = getAircraftDatalink(playerAcOrKey);
  const wDl = getAircraftDatalink(wingmanAcOrKey);
  if (pDl.id === 'NONE') {
    return { ok: false, code: 'NO_PLAYER_DL', label: '내 기체 DL 미탑재', color: '#7a8c94', pDl, wDl };
  }
  if (wDl.id === 'NONE') {
    return { ok: false, code: 'NO_WING_DL', label: '편대원 DL 미탑재', color: '#ff8a8a', pDl, wDl };
  }
  if (wDl.rxOnly) {
    const wKey = _resolveAcKeyForDl(wingmanAcOrKey);
    const isF2a = wKey === 'f2a' || !!(AIRCRAFT[wKey] && AIRCRAFT[wKey].dlRxOnly && !AIRCRAFT[wKey].noRadar);
    return { ok: false, code: 'WING_NO_RADAR', label: isF2a ? 'Link-16 수신 전용 (송신 불가)' : '공대공 레이더 미보유 (송신 불가)', color: '#f2b84b', pDl, wDl };
  }
  if (!areDatalinksCompatible(playerAcOrKey, wingmanAcOrKey)) {
    return { ok: false, code: 'MISMATCH', label: `규격 불일치 (${wDl.name} ≠ ${pDl.name})`, color: '#ff6e6e', pDl, wDl };
  }
  const sharedName = pDl.id === 'OMNI' ? wDl.name : (wDl.id === 'OMNI' ? pDl.name : pDl.name);
  return { ok: true, code: 'LINKED', label: `${sharedName} 연동`, color: pDl.color, pDl, wDl };
}

const WINGMAN_SLOTS_STORAGE_KEY = 'fs_wingman_slots_v1';

const WINGMAN_SLOT_COUNT = 3;

const WINGMAN_SLOTS = [null, null, null];

function isAircraftSelectableForWingman(acKey) {
  if (!acKey || !AIRCRAFT[acKey]) return false;
  if (typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled) {
    return isTreeAircraftUnlocked(acKey);
  }
  return true;
}

function getUnlockedWingmanPool() {
  const keys = Object.keys(TECH_TREE_AIRCRAFT);
  return keys.filter((k) => AIRCRAFT[k] && isAircraftSelectableForWingman(k));
}

function saveWingmanSlots() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WINGMAN_SLOTS_STORAGE_KEY, JSON.stringify(WINGMAN_SLOTS));
    }
  } catch (e) {}
}

function loadWingmanSlots() {
  for (let i = 0; i < WINGMAN_SLOT_COUNT; i++) WINGMAN_SLOTS[i] = null;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(WINGMAN_SLOTS_STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          for (let i = 0; i < WINGMAN_SLOT_COUNT; i++) {
            const k = arr[i];
            WINGMAN_SLOTS[i] = (typeof k === 'string' && isAircraftSelectableForWingman(k)) ? k : null;
          }
        }
      }
    }
  } catch (e) {}
  return WINGMAN_SLOTS.slice();
}

function getWingmanSlotAcKey(slotIdx) {
  const idx = clamp(slotIdx | 0, 0, WINGMAN_SLOT_COUNT - 1);
  const k = WINGMAN_SLOTS[idx];
  if (!k) return null;
  if (!isAircraftSelectableForWingman(k)) return null;
  return k;
}

function setWingmanSlot(slotIdx, acKey) {
  const idx = clamp(slotIdx | 0, 0, WINGMAN_SLOT_COUNT - 1);
  if (acKey == null || acKey === '' || acKey === 'AUTO') {
    WINGMAN_SLOTS[idx] = null;
    saveWingmanSlots();
    return { ok: true, slot: idx, key: null };
  }
  if (!AIRCRAFT[acKey]) return { ok: false, reason: '알 수 없는 기체입니다.' };
  if (!isAircraftSelectableForWingman(acKey)) return { ok: false, reason: '해금되지 않은 기체는 편대원으로 배정할 수 없습니다.' };
  WINGMAN_SLOTS[idx] = acKey;
  saveWingmanSlots();
  return { ok: true, slot: idx, key: acKey };
}

function resetWingmanSlots() {
  for (let i = 0; i < WINGMAN_SLOT_COUNT; i++) WINGMAN_SLOTS[i] = null;
  saveWingmanSlots();
  return WINGMAN_SLOTS.slice();
}

function autoFitWingmanSlotsForPlayer(playerAcOrKey) {
  const pDl = getAircraftDatalink(playerAcOrKey);
  if (pDl.id === 'NONE') {
    return { ok: false, reason: '현재 기체는 데이터링크(DL) 미탑재 기체입니다.', slots: WINGMAN_SLOTS.slice() };
  }
  const pool = getUnlockedWingmanPool().filter((k) => {
    const ac = AIRCRAFT[k];
    if (!ac || ac.noRadar || ac.isAc130) return false;
    return areDatalinksCompatible(playerAcOrKey, k) && canTransmitDatalink(k);
  });
  if (!pool.length) {
    return { ok: false, reason: `${pDl.name} 규격과 호환되는 해금 편대원 기체가 없습니다.`, slots: WINGMAN_SLOTS.slice() };
  }
  const pNation = getAircraftNation(_resolveAcKeyForDl(playerAcOrKey));
  // 동일 국가 우선 + 세대 높음 우선 + 추력/체력 순 정렬
  pool.sort((a, b) => {
    const na = TECH_TREE_AIRCRAFT[a] || { genIdx: 1, nation: 'usa' };
    const nb = TECH_TREE_AIRCRAFT[b] || { genIdx: 1, nation: 'usa' };
    const sameA = na.nation === pNation ? 1 : 0;
    const sameB = nb.nation === pNation ? 1 : 0;
    if (sameB !== sameA) return sameB - sameA;
    if ((nb.genIdx || 0) !== (na.genIdx || 0)) return (nb.genIdx || 0) - (na.genIdx || 0);
    return (AIRCRAFT[b].hp || 0) - (AIRCRAFT[a].hp || 0);
  });
  for (let i = 0; i < WINGMAN_SLOT_COUNT; i++) {
    WINGMAN_SLOTS[i] = pool[Math.min(i, pool.length - 1)];
  }
  saveWingmanSlots();
  return { ok: true, slots: WINGMAN_SLOTS.slice(), dlName: pDl.name };
}

AIRCRAFT.f47 = {
  key: 'f47', name: 'F-47 (NGAD)', desc: '미국 6세대 무미익 제공·타격기 / NGAP 슈퍼크루즈·LPI AESA·AIM-260 JATM',
  emptyLb: 47500, fuelLb: 28000,
  wetN: 92000 * LBF, dryN: 64000 * LBF,
  burnDry: (0.62 * 64000 / 3600) * 0.72, abMul: 2.6,
  S: 82.0, cd0: 0.0145, k: 0.088,
  clA: 0.086 * R2D, aStall: 27 * D2R, clMax: 1.85, maxAoA: 42 * D2R, fcsAoA: 36 * D2R,
  pr: 64 * D2R, rr: 165 * D2R, yr: 38 * D2R,
  fcsG: 9.5, structG: 13.0, hp: 205, gearH: 2.1,
  gun: 480, gunName: 'M61A2 20mm', gunRate: 100, gunDmg: 7, rwrDeg: 0.6,
  maxStt: 6, twsPenalty: 0.16, stealthLock: 3800,
  hasIrst: true, hasTgp: true, tgpName: 'NGAD 내장 다중스펙트럼 EOTS',
  tvc: { g: 7.5, gNeg: 3.8, gYaw: 3.2, drag: 0.055 }, supercruise: true,
  aesaJammer: { range: 26000, jamMul: 0.70, maxTargets: 4 },
  dircm: true, maws: { range: 11000 },
  ammoNames: { aim9: 'AIM-9X', aim120: 'AIM-260 JATM', aim7: 'AIM-120D' },
  loadouts: [
    { aim9: 4, aim9Type: 'aim9', aim120: 8, aim120Type: 'aim260', aim7: 0 },
    { aim9: 2, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim260', aim7: 0, sdb: 8 },
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim260', aim7: 0, jassm: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim260', aim7: 0, sdb: 8, aargm: 4 },
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim260', aim7: 0, jassm: 2, sdb: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim260', aim7: 0, lrasm: 2, sdb: 4 },
    { aim9: 2, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim260', aim7: 0, aargm: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim260', aim7: 0, sdb: 8, jassm: 2 },
  ],
};

AIRCRAFT.j50 = {
  key: 'j50', name: 'J-50 (J-XDS)', desc: '중국 6세대 무미익 람다익 제공기 / 쌍발 2D TVC·LPI AESA·PL-15',
  emptyLb: 44000, fuelLb: 26500,
  wetN: 86000 * LBF, dryN: 58000 * LBF,
  burnDry: (0.65 * 58000 / 3600) * 0.74, abMul: 2.7,
  S: 78.0, cd0: 0.0150, k: 0.090,
  clA: 0.088 * R2D, aStall: 28 * D2R, clMax: 1.88, maxAoA: 44 * D2R, fcsAoA: 37 * D2R,
  pr: 66 * D2R, rr: 162 * D2R, yr: 40 * D2R,
  fcsG: 9.5, structG: 12.8, hp: 195, gearH: 2.05,
  gun: 200, gunName: 'Type 30-2 30mm', gunRate: 28, gunDmg: 23, rwrDeg: 0.7,
  maxStt: 5, twsPenalty: 0.18, stealthLock: 4200,
  hasIrst: true, hasTgp: true, tgpName: 'EOTS-60 내장 광학표적지시',
  tvc: { g: 7.8, gNeg: 4.0, gYaw: 3.5, drag: 0.055 }, supercruise: true,
  aesaJammer: { range: 24000, jamMul: 0.72, maxTargets: 4 },
  dircm: true, maws: { range: 10500 },
  ammoNames: { aim9: 'PL-10', aim120: 'PL-15', aim7: 'PL-15' },
  loadouts: [
    { aim9: 4, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl15', aim7: 0 },
    { aim9: 2, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl15', aim7: 0, ls6: 4 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ls6: 8 },
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, kh31p: 4, ls6: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ashm: 2, kh31p: 2 },
    { aim9: 2, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl15', aim7: 0, ashm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl15', aim7: 0, ls6: 8 },
  ],
};

AIRCRAFT.pakdp = {
  key: 'pakdp', name: 'MiG-41 (PAK-DP)', desc: '러시아 6세대 초고속 스텔스 요격기 / 마하 3.4+·195km AESA·R-37M·킨잘',
  emptyLb: 52000, fuelLb: 36000,
  wetN: 108000 * LBF, dryN: 72000 * LBF,
  burnDry: (0.70 * 72000 / 3600) * 0.76, abMul: 2.9,
  S: 72.0, cd0: 0.0138, k: 0.104,
  clA: 0.078 * R2D, aStall: 23 * D2R, clMax: 1.58, maxAoA: 34 * D2R, fcsAoA: 30 * D2R,
  pr: 52 * D2R, rr: 148 * D2R, yr: 30 * D2R,
  fcsG: 8.5, structG: 11.8, hp: 215, gearH: 2.15,
  gun: 240, gunName: 'GSh-30-1M 30mm', gunRate: 28, gunDmg: 23, rwrDeg: 0.7,
  maxStt: 6, twsPenalty: 0.18, stealthLock: 6800,
  hasIrst: true, hasTgp: true, tgpName: 'OLS-41 장거리 열상추적',
  supercruise: true,
  aesaJammer: { range: 24000, jamMul: 0.74, maxTargets: 4 },
  dircm: true, maws: { range: 11000 },
  ammoNames: { aim9: 'R-74', aim120: 'R-77M', aim7: 'R-37M' },
  loadouts: [
    { aim9: 4, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 4, aim7Type: 'r37' },
    { aim9: 2, aim9Type: 'r74', aim120: 6, aim120Type: 'r77m', aim7: 2, aim7Type: 'r37' },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 2, aim7Type: 'r37', kh69: 2 },
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, kh47: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 2, aim7Type: 'r37', kh47: 2 },
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 2, aim7Type: 'r37', kh69: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 4, aim7Type: 'r37', kh69: 2 },
  ],
};

AIRCRAFT.gcap = {
  key: 'gcap', name: 'GCAP (Tempest)', desc: '유럽 6세대 대형 쌍발 스텔스기 / 대용량 내부창·ISANKE LPI AESA·Meteor·TAURUS',
  emptyLb: 46000, fuelLb: 28500,
  wetN: 90000 * LBF, dryN: 62000 * LBF,
  burnDry: (0.63 * 62000 / 3600) * 0.72, abMul: 2.6,
  S: 80.0, cd0: 0.0148, k: 0.089,
  clA: 0.087 * R2D, aStall: 27 * D2R, clMax: 1.84, maxAoA: 41 * D2R, fcsAoA: 35 * D2R,
  pr: 63 * D2R, rr: 162 * D2R, yr: 37 * D2R,
  fcsG: 9.5, structG: 13.0, hp: 205, gearH: 2.1,
  gun: 200, gunName: 'BK-27M 27mm', gunRate: 28, gunDmg: 23, rwrDeg: 0.6,
  maxStt: 6, twsPenalty: 0.16, stealthLock: 4000,
  hasIrst: true, hasTgp: true, tgpName: 'ISANKE 통합 전자광학 EOTS',
  tvc: { g: 7.2, gNeg: 3.6, gYaw: 3.0, drag: 0.058 }, supercruise: true,
  aesaJammer: { range: 26000, jamMul: 0.70, maxTargets: 4 },
  dircm: true, maws: { range: 11000 },
  ammoNames: { aim9: 'IRIS-T', aim120: 'Meteor', aim7: 'Meteor' },
  loadouts: [
    { aim9: 4, aim9Type: 'iris_t', aim120: 8, aim120Type: 'meteor', aim7: 0 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0, sdb: 8 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, taurus: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, sdb: 12 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, taurus: 2, gbu32: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, taurus: 2, scalp: 2 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0, taurus: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0, sdb: 8, taurus: 2 },
  ],
};

AIRCRAFT.faxx = {
  key: 'faxx', name: 'F/A-XX', desc: '미 해군 6세대 함재 다목적 전투·타격기 / 강화 기어·어레스팅 후크·AIM-260·LRASM',
  emptyLb: 45500, fuelLb: 26800,
  wetN: 88000 * LBF, dryN: 61000 * LBF,
  burnDry: (0.63 * 61000 / 3600) * 0.72, abMul: 2.6,
  S: 80.5, cd0: 0.0148, k: 0.087,
  clA: 0.089 * R2D, aStall: 29 * D2R, clMax: 1.94, maxAoA: 43 * D2R, fcsAoA: 37 * D2R,
  pr: 64 * D2R, rr: 162 * D2R, yr: 38 * D2R,
  fcsG: 9.2, structG: 12.8, hp: 210, gearH: 2.25,
  gun: 220, gunName: 'GAU-22/A 25mm', gunRate: 55, gunDmg: 12.5, rwrDeg: 0.6,
  maxStt: 6, twsPenalty: 0.16, stealthLock: 4100,
  hasIrst: true, hasTgp: true, tgpName: 'F/A-XX 내장 해상 다중스펙트럼 EOTS',
  tvc: { g: 7.4, gNeg: 3.7, gYaw: 3.2, drag: 0.056 }, supercruise: true,
  aesaJammer: { range: 27000, jamMul: 0.69, maxTargets: 4 },
  dircm: true, maws: { range: 11000 },
  ammoNames: { aim9: 'AIM-9X', aim120: 'AIM-260 JATM', aim7: 'AIM-120D' },
  loadouts: [
    { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim260', aim7: 0 },
    { aim9: 2, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim260', aim7: 0, sdb: 8 },
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim260', aim7: 0, lrasm: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim260', aim7: 0, sdb: 8, aargm: 4 },
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim260', aim7: 0, jassm: 2, jsow: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim260', aim7: 0, lrasm: 4 },
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim260', aim7: 0, lrasm: 2, aargm: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim260', aim7: 0, lrasm: 2, sdb: 8 },
  ],
};

AIRCRAFT.j36 = {
  key: 'j36', name: 'J-36 (CAC)', desc: '중국 6세대 3발 무미익 대형 전폭·타격기 / 3열 평면노즐·7.6m 초대형 내부창·YJ-12·PL-17',
  emptyLb: 62000, fuelLb: 42000,
  wetN: 126000 * LBF, dryN: 86000 * LBF,
  burnDry: (0.64 * 86000 / 3600) * 0.72, abMul: 2.65,
  S: 128.0, cd0: 0.0152, k: 0.086,
  clA: 0.084 * R2D, aStall: 25 * D2R, clMax: 1.76, maxAoA: 37 * D2R, fcsAoA: 32 * D2R,
  pr: 55 * D2R, rr: 138 * D2R, yr: 32 * D2R,
  fcsG: 8.5, structG: 11.8, hp: 245, gearH: 2.45,
  gun: 240, gunName: 'Type 30-2 30mm', gunRate: 28, gunDmg: 24, rwrDeg: 0.6,
  maxStt: 6, twsPenalty: 0.18, stealthLock: 3900,
  hasIrst: true, hasTgp: true, tgpName: 'J-36 광역 전자광학·SAR 통합 표적체계',
  tvc: { g: 6.4, gNeg: 3.2, gYaw: 2.8, drag: 0.062 }, supercruise: true,
  aesaJammer: { range: 28000, jamMul: 0.68, maxTargets: 5 },
  dircm: true, maws: { range: 11500 },
  ammoNames: { aim9: 'PL-10', aim120: 'PL-17', aim7: 'PL-15' },
  loadouts: [
    { aim9: 4, aim9Type: 'pl10', aim120: 8, aim120Type: 'pl17', aim7: 0 },
    { aim9: 2, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl15', aim7: 0, ls6: 8 },
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl17', aim7: 0, ashm: 4 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ls6: 12, kh31p: 4 },
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl17', aim7: 0, ls6: 16 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl17', aim7: 0, ashm: 4, kh31p: 4 },
    { aim9: 2, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl15', aim7: 0, ashm: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl17', aim7: 0, ls6: 12, kh31p: 4 },
  ],
};

AIRCRAFT.fcas = {
  key: 'fcas', name: 'FCAS NGF', desc: '유럽 6세대 함재 옴니롤 전투기 / PANG 항모 운용·전투클라우드·Meteor·SCALP·Exocet',
  emptyLb: 41500, fuelLb: 24500,
  wetN: 83000 * LBF, dryN: 57000 * LBF,
  burnDry: (0.63 * 57000 / 3600) * 0.72, abMul: 2.6,
  S: 74.0, cd0: 0.0146, k: 0.088,
  clA: 0.089 * R2D, aStall: 29 * D2R, clMax: 1.92, maxAoA: 43 * D2R, fcsAoA: 37 * D2R,
  pr: 66 * D2R, rr: 168 * D2R, yr: 39 * D2R,
  fcsG: 9.5, structG: 13.0, hp: 200, gearH: 2.15,
  gun: 180, gunName: 'GIAT 30/M791', gunRate: 42, gunDmg: 16, rwrDeg: 0.6,
  maxStt: 6, twsPenalty: 0.16, stealthLock: 4100,
  hasIrst: true, hasTgp: true, tgpName: 'OSF-NG 전투클라우드 전자광학 체계',
  tvc: { g: 7.4, gNeg: 3.7, gYaw: 3.2, drag: 0.056 }, supercruise: true,
  aesaJammer: { range: 27000, jamMul: 0.68, maxTargets: 4 },
  dircm: true, maws: { range: 11000 },
  ammoNames: { aim9: 'IRIS-T', aim120: 'Meteor', aim7: 'Meteor' },
  loadouts: [
    { aim9: 4, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0, aasm: 6 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, scalp: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, aasm: 6, spear3: 8 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, scalp: 2, gbu32: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, ashm: 4 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, scalp: 2, ashm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0, scalp: 2, sdb: 8 },
  ],
};

AIRCRAFT.pakda = {
  key: 'pakda', name: 'PAK-DA (Poslannik)', desc: '러시아 6세대 전익 스텔스 전략폭격기 / 무기관포·거대 회전무장창·킨잘·Kh-69·극은신',
  emptyLb: 118000, fuelLb: 98000,
  wetN: 152000 * LBF, dryN: 118000 * LBF,
  burnDry: (0.56 * 118000 / 3600) * 0.68, abMul: 1.9,
  S: 235.0, cd0: 0.0158, k: 0.072,
  clA: 0.082 * R2D, aStall: 21 * D2R, clMax: 1.62, maxAoA: 26 * D2R, fcsAoA: 22 * D2R,
  pr: 34 * D2R, rr: 78 * D2R, yr: 20 * D2R,
  fcsG: 5.8, structG: 7.5, hp: 310, gearH: 3.1,
  gun: 0, rwrDeg: 0.5,
  maxStt: 6, twsPenalty: 0.20, stealthLock: 3200,
  hasIrst: true, hasTgp: true, tgpName: 'PAK-DA 전략 전방위 SAR·열상 표적체계',
  supercruise: false,
  aesaJammer: { range: 32000, jamMul: 0.64, maxTargets: 6 },
  dircm: true, maws: { range: 13000 },
  ammoNames: { aim9: 'R-74', aim120: 'R-77M', aim7: 'R-37M' },
  loadouts: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 2, aim7Type: 'r37', kh69: 4 },
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, kh47: 4 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, kh69: 4, umpk500: 12 },
    { aim9: 2, aim9Type: 'r74', aim120: 2, aim120Type: 'r77m', aim7: 0, umpk1500: 4, kab500: 8 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, kh47: 4, ashm: 4 },
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, kh69: 4, kh31p: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 2, aim7Type: 'r37', kh69: 6, umpk500: 12 },
  ],
};

AIRCRAFT.kfxx = {
  key: 'kfxx', name: 'KF-XX', desc: '대한민국 6세대 무미익 스텔스 전폭·다목적기 / 2D-TVC·천룡 ALCM·TAURUS·Meteor',
  emptyLb: 42800, fuelLb: 25600,
  wetN: 84500 * LBF, dryN: 58500 * LBF,
  burnDry: (0.63 * 58500 / 3600) * 0.72, abMul: 2.62,
  S: 76.0, cd0: 0.0147, k: 0.088,
  clA: 0.088 * R2D, aStall: 28 * D2R, clMax: 1.88, maxAoA: 42 * D2R, fcsAoA: 36 * D2R,
  pr: 65 * D2R, rr: 166 * D2R, yr: 38 * D2R,
  fcsG: 9.5, structG: 13.0, hp: 205, gearH: 2.1,
  gun: 480, gunName: 'M61A2 20mm', gunRate: 100, gunDmg: 6.8, rwrDeg: 0.6,
  maxStt: 6, twsPenalty: 0.16, stealthLock: 4000,
  hasIrst: true, hasTgp: true, tgpName: 'K-EOTS-6 국산 다중스펙트럼 표적지시',
  tvc: { g: 7.5, gNeg: 3.8, gYaw: 3.2, drag: 0.056 }, supercruise: true,
  aesaJammer: { range: 26000, jamMul: 0.70, maxTargets: 4 },
  dircm: true, maws: { range: 11000 },
  ammoNames: { aim9: 'IRIS-T', aim120: 'Meteor', aim7: 'AIM-120D' },
  loadouts: [
    { aim9: 4, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0, kggb: 8 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, cheonryong: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, cheonryong: 2, sdb: 8 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, taurus: 2, kggb: 8 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, cheonryong: 4 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, cheonryong: 2, taurus: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0, cheonryong: 2, sdb: 8 },
  ],
};

AIRCRAFT.f4ej_kai = {
  key: 'f4ej_kai', name: 'F-4EJ Kai', ramRecovery: { startMach: 1.0, fullMach: 1.8, relief: 0.40, endMach: 2.4 }, /* 공개 최고 마하 2.23 (J79 고고도 램 회복) */ desc: '일본 항공자위대 3세대 개량 팬텀 / APG-66J·JM61A1 20mm·AAM-3·ASM-2',
  emptyLb: 30600, fuelLb: 13600,
  wetN: 35800 * LBF, dryN: 23800 * LBF,
  burnDry: (0.83 * 23800 / 3600) * 0.86, abMul: 2.95,
  S: 49.2, cd0: 0.0238, k: 0.128,
  clA: 0.075 * R2D, aStall: 21 * D2R, clMax: 1.44, maxAoA: 26 * D2R, fcsAoA: 21 * D2R,
  pr: 46 * D2R, rr: 145 * D2R, yr: 26 * D2R,
  fcsG: 8.5, structG: 11.2, hp: 144, gearH: 1.9,
  gun: 640, gunName: 'M61A1 20mm', gunRate: 100, gunDmg: 7, rwrDeg: 2.2,
  maxStt: 2, twsPenalty: 0.65,
  ammoNames: { aim9: 'AAM-3', aim120: 'AIM-7F', aim7: 'AIM-7F' },
  loadouts: [
    { aim9: 4, aim9Type: 'aam3', aim120: 0, aim7: 4, aim7Type: 'aim7' },
    { aim9: 4, aim9Type: 'aam3', aim120: 0, aim7: 2, aim7Type: 'aim7', ashm: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aam3', aim120: 0, aim7: 2, aim7Type: 'aim7', bomb: 'mk84', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
    { aim9: 2, aim9Type: 'aam3', aim120: 0, aim7: 0, ashm: 2, rockets: 38, rocketKind: 'hydra70' },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aam3', aim120: 0, aim7: 2, aim7Type: 'aim7', ashm: 4 },
  ],
  loadouts4: [
    { aim9: 4, aim9Type: 'aam3', aim120: 0, aim7: 4, aim7Type: 'aim7', ashm: 2 },
  ],
};

AIRCRAFT.f1_jp = {
  key: 'f1_jp', name: 'Mitsubishi F-1', desc: '일본 최초 국산 초음속 지원전투기 / 아두어 쌍발·JM61A1 20mm·ASM-2 대함 타격',
  emptyLb: 14020, fuelLb: 6850,
  wetN: 14600 * LBF, dryN: 10200 * LBF,
  burnDry: (0.78 * 10200 / 3600) * 0.80, abMul: 2.65,
  S: 21.18, cd0: 0.0226, k: 0.118,
  clA: 0.078 * R2D, aStall: 21 * D2R, clMax: 1.48, maxAoA: 26 * D2R, fcsAoA: 22 * D2R,
  pr: 49 * D2R, rr: 162 * D2R, yr: 28 * D2R,
  fcsG: 7.5, structG: 10.5, hp: 136, gearH: 1.75,
  gun: 750, gunName: 'M61A1 20mm', gunRate: 100, gunDmg: 7.5, rwrDeg: 2.6,
  maxStt: 1, twsPenalty: 0.68,
  ammoNames: { aim9: 'AIM-9M', aim120: 'ASM-2', aim7: 'ASM-2' },
  loadouts: [
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0, ashm: 2 },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70', bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, ashm: 2, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, ashm: 2, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts4: [
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0, ashm: 2 },
  ],
};

AIRCRAFT.f15j = {
  key: 'f15j', name: 'F-15J Eagle', desc: '일본 항공자위대 주력 4세대 제공기 / F100-IHI-220E·AAM-3·AAM-4B 국산 중거리 미사일',
  emptyLb: 28000, fuelLb: 13450,
  wetN: 47400 * LBF, dryN: 29200 * LBF,
  burnDry: (0.74 * 29200 / 3600) * 0.80, abMul: 2.85,
  S: 56.5, cd0: 0.0196, k: 0.106,
  clA: 0.082 * R2D, aStall: 23 * D2R, clMax: 1.62, maxAoA: 30 * D2R, fcsAoA: 26 * D2R,
  pr: 55 * D2R, rr: 162 * D2R, yr: 30 * D2R,
  fcsG: 9.0, structG: 12.2, hp: 162, gearH: 1.9,
  gun: 940, gunName: 'M61A1 20mm', gunRate: 100, gunDmg: 7, rwrDeg: 1.6,
  maxStt: 4, twsPenalty: 0.50,
  ammoNames: { aim9: 'AAM-3', aim120: 'AAM-4B', aim7: 'AIM-7F' },
  loadouts: [
    { aim9: 4, aim9Type: 'aam3', aim120: 4, aim120Type: 'aam4b', aim7: 0 },
    { aim9: 4, aim9Type: 'aam3', aim120: 0, aim7: 4, aim7Type: 'aim7' },
    { aim9: 2, aim9Type: 'aam3', aim120: 4, aim120Type: 'aam4b', aim7: 2, aim7Type: 'aim7' },
  ],
  loadouts2: [
    { aim9: 4, aim9Type: 'aam3', aim120: 4, aim120Type: 'aam4b', aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
    { aim9: 2, aim9Type: 'aam3', aim120: 4, aim120Type: 'aam4b', aim7: 0, gbu32: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aam3', aim120: 4, aim120Type: 'aam4b', aim7: 0, gbu32: 4 },
  ],
  loadouts4: [
    { aim9: 4, aim9Type: 'aam3', aim120: 4, aim120Type: 'aam4b', aim7: 0 },
  ],
};

AIRCRAFT.f2a = {
  key: 'f2a', name: 'Mitsubishi F-2A', desc: '세계 최초 실전배치 AESA 대함·다목적기 / J/APG-2·대형 복합재 주익·ASM-3 마하3 초음속 대함',
  emptyLb: 21000, fuelLb: 10200,
  wetN: 29500 * LBF, dryN: 17155 * LBF,
  burnDry: (0.74 * 17155 / 3600) * 0.78, abMul: 2.80,
  S: 34.84, cd0: 0.0195, k: 0.098,
  clA: 0.086 * R2D, aStall: 23 * D2R, clMax: 1.72, maxAoA: 30 * D2R, fcsAoA: 26 * D2R,
  pr: 60 * D2R, rr: 176 * D2R, yr: 32 * D2R,
  fcsG: 9.0, structG: 12.2, hp: 152, gearH: 1.65,
  gun: 512, gunName: 'M61A1 20mm', gunRate: 100, gunDmg: 6.2, rwrDeg: 1.2,
  maxStt: 4, twsPenalty: 0.38,
  hasTgp: true, tgpName: 'AN/AAQ-33 Sniper XR 타게팅포드',
  ammoNames: { aim9: 'AAM-5', aim120: 'AAM-4B', aim7: 'AIM-7F' },
  loadouts: [
    { aim9: 4, aim9Type: 'aam5', aim120: 4, aim120Type: 'aam4b', aim7: 0 },
    { aim9: 2, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0, ashm: 4 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0, ashm: 4, gbu32: 2 },
    { aim9: 2, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0, sdb: 8, gbu32: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0, ashm: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'aam4b', aim7: 0, ashm: 4 },
  ],
};

AIRCRAFT.x2_jp = {
  key: 'x2_jp', name: 'X-2 Shinshin', desc: '일본 국산 스텔스 기술실증기 / XF5-1 쌍발·3패들 3D-TVC 초고기동·스텔스 형상',
  emptyLb: 21400, fuelLb: 10800,
  wetN: 34000 * LBF, dryN: 23000 * LBF,
  burnDry: (0.72 * 23000 / 3600) * 0.76, abMul: 2.75,
  S: 32.5, cd0: 0.0168, k: 0.092,
  clA: 0.090 * R2D, aStall: 28 * D2R, clMax: 1.84, maxAoA: 46 * D2R, fcsAoA: 36 * D2R,
  pr: 68 * D2R, rr: 186 * D2R, yr: 40 * D2R,
  fcsG: 9.5, structG: 13.0, hp: 158, gearH: 1.7,
  gun: 360, gunName: 'M61A2 20mm', gunRate: 100, gunDmg: 6.5, rwrDeg: 1.0,
  maxStt: 4, twsPenalty: 0.36, stealthLock: 20000,
  tvc: { g: 7.4, gNeg: 3.8, gYaw: 3.4, drag: 0.058 },
  ammoNames: { aim9: 'AAM-5', aim120: 'AAM-4B', aim7: 'AIM-7F' },
  loadouts: [
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'aam4b', aim7: 0 },
    { aim9: 4, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0, sdb: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aam5', aim120: 2, aim120Type: 'aam4b', aim7: 0, ashm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'aam4b', aim7: 0, sdb: 4 },
  ],
};

AIRCRAFT.f15jsi = {
  key: 'f15jsi', name: 'F-15JSI', desc: '일본 슈퍼 인터셉터 현대화 전폭기 / APG-82 AESA·EPAWSS-J·JASSM-ER·LRASM·AAM-4B',
  emptyLb: 32800, fuelLb: 16200,
  wetN: 58000 * LBF, dryN: 36000 * LBF,
  burnDry: (0.72 * 36000 / 3600) * 0.78, abMul: 2.82,
  S: 56.5, cd0: 0.0200, k: 0.108,
  clA: 0.082 * R2D, aStall: 23 * D2R, clMax: 1.62, maxAoA: 30 * D2R, fcsAoA: 26 * D2R,
  pr: 54 * D2R, rr: 158 * D2R, yr: 30 * D2R,
  fcsG: 9.0, structG: 12.2, hp: 172, gearH: 1.95,
  gun: 940, gunName: 'M61A1 20mm', gunRate: 100, gunDmg: 7, rwrDeg: 0.9,
  maxStt: 4, twsPenalty: 0.36,
  hasTgp: true, tgpName: 'AN/AAQ-33 Sniper XR 타게팅포드',
  maws: { range: 7000 },
  ammoNames: { aim9: 'AAM-5', aim120: 'AAM-4B', aim7: 'AIM-7F' },
  loadouts: [
    { aim9: 4, aim9Type: 'aam5', aim120: 8, aim120Type: 'aam4b', aim7: 0 },
    { aim9: 2, aim9Type: 'aam5', aim120: 6, aim120Type: 'aam4b', aim7: 0, jassm: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'aam4b', aim7: 0, jassm: 2, sdb: 8 },
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'aam4b', aim7: 0, lrasm: 2, gbu32: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'aam4b', aim7: 0, lrasm: 4 },
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'aam4b', aim7: 0, jassm: 2, ashm: 2 },
  ],
  loadouts4: [
    { aim9: 4, aim9Type: 'aam5', aim120: 6, aim120Type: 'aam4b', aim7: 0, jassm: 2 },
  ],
};

AIRCRAFT.f35a_jp = {
  key: 'f35a_jp', name: 'F-35A (JASDF)', desc: '항공자위대 5세대 스텔스 다목적 전투기 / AN/APG-81·내장 25mm·JASSM-ER',
  emptyLb: 29098, fuelLb: 18250,
  wetN: 43000 * LBF, dryN: 28000 * LBF,
  burnDry: (0.69 * 28000 / 3600) * 0.76, abMul: 2.75,
  S: 42.7, cd0: 0.0176, k: 0.104,
  clA: 0.085 * R2D, aStall: 25 * D2R, clMax: 1.72, maxAoA: 34 * D2R, fcsAoA: 30 * D2R,
  pr: 58 * D2R, rr: 162 * D2R, yr: 32 * D2R,
  fcsG: 9.0, structG: 11.4, hp: 152, gearH: 1.95,
  gun: 180, gunName: 'GAU-22/A 25mm', gunRate: 55, gunDmg: 12, rwrDeg: 0.8,
  maxStt: 4, twsPenalty: 0.28, stealthLock: 5000,
  hasIrst: true, hasTgp: true, tgpName: 'AN/AAQ-40 EOTS 광학표적지시',
  maws: { range: 7000 },
  ammoNames: { aim9: 'AIM-9X', aim120: 'AIM-120C/D', aim7: 'AIM-7F' },
  loadouts: [
    { aim9: 0, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0 },
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, sdb: 8 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, gbu31: 2, sdb: 8 },
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, jassm: 2, gbu32: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2, jassm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, jassm: 2 },
  ],
};

AIRCRAFT.f35b_jp = {
  key: 'f35b_jp', name: 'F-35B (Izumo)', desc: '이즈모급 경항모 함재 5세대 STOVL 스텔스기 / 200kt 리프트팬·함재 운용·GAU-22/A 포드',
  emptyLb: 32300, fuelLb: 13500,
  wetN: 41000 * LBF, dryN: 27000 * LBF,
  burnDry: (0.71 * 27000 / 3600) * 0.78, abMul: 2.75,
  S: 42.7, cd0: 0.0184, k: 0.106,
  clA: 0.085 * R2D, aStall: 25 * D2R, clMax: 1.72, maxAoA: 34 * D2R, fcsAoA: 30 * D2R,
  pr: 56 * D2R, rr: 158 * D2R, yr: 32 * D2R,
  fcsG: 7.5, structG: 10.0, hp: 145, gearH: 1.95,
  gun: 220, gunName: 'GAU-22/A', gunRate: 55, gunDmg: 12, rwrDeg: 0.8,
  maxStt: 4, twsPenalty: 0.30, stealthLock: 5000,
  hasViff: true, viffMode: 'STOVL_ONLY', viffMaxKt: 200, viffAutoRetractKt: 205,
  viffAngles: [0, 45, 90], viffRate: 40,
  hasIrst: true, hasTgp: true, tgpName: 'AN/AAQ-40 EOTS 광학표적지시',
  maws: { range: 7000 },
  ammoNames: { aim9: 'AIM-9X', aim120: 'AIM-120C/D', aim7: 'AIM-7F' },
  loadouts: [
    { aim9: 0, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, gunPod: true },
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, sdb: 8 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, gbu32: 2, sdb: 8, gunPod: true },
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2, gbu32: 2, gunPod: true },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2, jassm: 2, gunPod: true },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, ashm: 2, gunPod: true },
  ],
};

AIRCRAFT.f3_jp = {
  key: 'f3_jp', name: 'Mitsubishi F-3', desc: '일본 차세대 6세대 무미익 대양 스텔스 제공기 / XF9-1 3D-TVC·ISANKE-JP·Meteor·ASM-3',
  emptyLb: 44600, fuelLb: 28200,
  wetN: 88000 * LBF, dryN: 61500 * LBF,
  burnDry: (0.61 * 61500 / 3600) * 0.70, abMul: 2.60,
  S: 80.5, cd0: 0.0144, k: 0.086,
  clA: 0.089 * R2D, aStall: 28 * D2R, clMax: 1.90, maxAoA: 45 * D2R, fcsAoA: 37 * D2R,
  pr: 66 * D2R, rr: 168 * D2R, yr: 40 * D2R,
  fcsG: 9.6, structG: 13.2, hp: 210, gearH: 2.15,
  gun: 500, gunName: 'M61A2 20mm', gunRate: 100, gunDmg: 6.9, rwrDeg: 0.55,
  maxStt: 6, twsPenalty: 0.16, stealthLock: 3900,
  hasIrst: true, hasTgp: true, tgpName: 'ISANKE-JP 차세대 다중스펙트럼 EOTS',
  tvc: { g: 7.8, gNeg: 4.0, gYaw: 3.5, drag: 0.054 }, supercruise: true,
  aesaJammer: { range: 28000, jamMul: 0.68, maxTargets: 4 },
  dircm: true, maws: { range: 11500 },
  ammoNames: { aim9: 'AAM-5', aim120: 'Meteor', aim7: 'AAM-4B' },
  loadouts: [
    { aim9: 4, aim9Type: 'aam5', aim120: 6, aim120Type: 'meteor', aim7: 0 },
    { aim9: 2, aim9Type: 'aam5', aim120: 6, aim120Type: 'meteor', aim7: 0, ashm: 2 },
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'meteor', aim7: 0, sdb: 8 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'meteor', aim7: 0, jassm: 2, sdb: 8 },
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'meteor', aim7: 0, ashm: 2, sdb: 8 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'meteor', aim7: 0, ashm: 4 },
    { aim9: 2, aim9Type: 'aam5', aim120: 4, aim120Type: 'meteor', aim7: 0, lrasm: 2, jassm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aam5', aim120: 6, aim120Type: 'meteor', aim7: 0, ashm: 2, sdb: 8 },
  ],
};

AIRCRAFT.j16d = {
  key: 'j16d', name: 'J-16D', desc: '중국 4.5세대 쌍발 전술 전자전·SEAD기 / 50km 광역 재밍·KG-800 포드·Kh-31P 대레이더',
  emptyLb: 40500, fuelLb: 20500,
  wetN: 60400 * LBF, dryN: 39200 * LBF,
  burnDry: (0.74 * 39200 / 3600) * 0.78, abMul: 2.76,
  S: 62.0, cd0: 0.0205, k: 0.100,
  clA: 0.086 * R2D, aStall: 25 * D2R, clMax: 1.74, maxAoA: 34 * D2R, fcsAoA: 29 * D2R,
  pr: 58 * D2R, rr: 152 * D2R, yr: 32 * D2R,
  fcsG: 8.5, structG: 11.5, hp: 192, gearH: 2.05,
  gun: 0, rwrDeg: 0.7,
  maxStt: 6, twsPenalty: 0.32,
  hasJammer: true,
  hasIrst: false, hasTgp: true, tgpName: 'K/JDC01A 타게팅포드',
  maws: { range: 9200 },
  ammoNames: { aim9: 'PL-10', aim120: 'PL-15', aim7: 'PL-12' },
  loadouts: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, kh31p: 4 },
    { aim9: 2, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl15', aim7: 0, kh31p: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl15', aim7: 0, kh31p: 6, ls6: 4 },
    { aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl15', aim7: 0, kh31p: 4, ashm: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl15', aim7: 0, kh31p: 4, ashm: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, kh31p: 4, ls6: 4 },
  ],
};

AIRCRAFT.h6k = {
  key: 'h6k', name: 'H-6K Badger', desc: '중국 4세대 장거리 순항·대함 미사일 폭격기 / D-30KP-2 쌍발·YJ-12 6발·KD-20 순항타격',
  emptyLb: 83000, fuelLb: 72000,
  wetN: 53000 * LBF, dryN: 53000 * LBF,
  burnDry: (0.52 * 53000 / 3600) * 0.60, abMul: 1.0, noAb: true,
  S: 167.5, cd0: 0.0235, k: 0.095,
  clA: 0.084 * R2D, aStall: 18 * D2R, clMax: 1.50, maxAoA: 22 * D2R, fcsAoA: 18 * D2R,
  pr: 28 * D2R, rr: 68 * D2R, yr: 18 * D2R,
  fcsG: 4.5, structG: 6.5, hp: 255, gearH: 2.8,
  gun: 0, rwrDeg: 1.8,
  maxStt: 2, twsPenalty: 0.60,
  hasTgp: true, tgpName: 'K/JDC01A 타게팅포드',
  maws: { range: 8200 },
  ammoNames: { aim9: 'YJ-12', aim120: 'KD-20', aim7: 'LS-6' },
  loadouts: [
    { aim9: 0, aim120: 0, aim7: 0, ashm: 6, kh59: 4 },
    { aim9: 0, aim120: 0, aim7: 0, ls6: 12, kh59: 4 },
  ],
  loadouts2: [
    { aim9: 0, aim120: 0, aim7: 0, kh59: 6, ls6: 12 },
    { aim9: 0, aim120: 0, aim7: 0, ashm: 4, ls6: 12, kh31p: 2 },
  ],
  loadouts3: [
    { aim9: 0, aim120: 0, aim7: 0, ashm: 6, kh59: 4 },
    { aim9: 0, aim120: 0, aim7: 0, ashm: 6, kh31p: 4 },
  ],
  loadouts4: [
    { aim9: 0, aim120: 0, aim7: 0, ashm: 6, kh59: 4, ls6: 8 },
  ],
};

AIRCRAFT.h20 = {
  key: 'h20', name: 'Xian H-20', desc: '중국 5세대 전익기 스텔스 전략폭격기 / 초저피탐 전익·회전식 내부무장창·YJ-12/YJ-21 대량 투발',
  emptyLb: 98000, fuelLb: 88000,
  wetN: 76000 * LBF, dryN: 76000 * LBF,
  burnDry: (0.48 * 76000 / 3600) * 0.56, abMul: 1.0, noAb: true,
  S: 225.0, cd0: 0.0155, k: 0.072,
  clA: 0.090 * R2D, aStall: 22 * D2R, clMax: 1.62, maxAoA: 26 * D2R, fcsAoA: 22 * D2R,
  pr: 34 * D2R, rr: 82 * D2R, yr: 22 * D2R,
  fcsG: 5.2, structG: 7.5, hp: 270, gearH: 2.9,
  gun: 0, rwrDeg: 0.65,
  maxStt: 6, twsPenalty: 0.26, stealthLock: 3300,
  hasIrst: true, hasTgp: true, tgpName: 'H-20 광역 전자광학·SAR 표적체계',
  aesaJammer: { range: 26000, jamMul: 0.70, maxTargets: 4 },
  dircm: true, maws: { range: 11200 },
  ammoNames: { aim9: 'PL-10', aim120: 'PL-15', aim7: 'PL-12' },
  loadouts: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, kh47: 4, kh69: 4 },
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, kh69: 6, ls6: 12 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, kh47: 4, ls6: 12 },
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ashm: 4, kh31p: 4, ls6: 8 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, kh47: 6, ashm: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, kh69: 6, ls6: 12 },
  ],
};

AIRCRAFT.tornado_ecr = {
  key: 'tornado_ecr', name: 'Tornado ECR', desc: '독일·이탈리아 4.5세대 가변익 전자전·SEAD기 / 50km 광역 재밍·AARGM-ER·초저공 TFR',
  emptyLb: 31200, fuelLb: 14200,
  wetN: 34400 * LBF, dryN: 19600 * LBF,
  burnDry: (0.76 * 19600 / 3600) * 0.78, abMul: 2.75,
  S: 26.6, cd0: 0.0218, k: 0.114,
  clA: 0.080 * R2D, aStall: 22 * D2R, clMax: 1.56, maxAoA: 28 * D2R, fcsAoA: 24 * D2R,
  pr: 48 * D2R, rr: 152 * D2R, yr: 26 * D2R,
  fcsG: 7.5, structG: 10.5, hp: 178, gearH: 1.9,
  gun: 0, rwrDeg: 0.75,
  maxStt: 4, twsPenalty: 0.42,
  swing: { min: 25, max: 67, rate: 8.0, presets: [25, 45, 67], cd0Max: 0.0155, clAMax: 0.053 * R2D, aStallMax: 15 * D2R, clMaxMax: 1.02, maxAoAMax: 17 * D2R, rollMul: 1.28, autoMachMin: 0.52, autoMachMax: 1.15 },
  hasThrustReverser: true,
  hasJammer: true,
  hasTgp: true, tgpName: 'AN/AAQ-28 LITENING III 타게팅포드',
  maws: { range: 8600 },
  ammoNames: { aim9: 'IRIS-T', aim120: 'AARGM-ER', aim7: 'TAURUS' },
  loadouts: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, aargm: 4, taurus: 2 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, aargm: 4, gbu32: 4 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, aargm: 4, taurus: 2 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, aargm: 4, spear3: 8 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, aargm: 4, ashm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, aargm: 4, taurus: 2 },
  ],
};

AIRCRAFT.j35j = {
  key: 'j35j', name: 'Saab J 35J Draken', desc: '스웨덴 3세대 이중델타 초음속 요격기 / 원조 코브라 기동·ADEN 30mm·마하 2 고속 요격',
  emptyLb: 16370, fuelLb: 7600,
  wetN: 17650 * LBF, dryN: 12790 * LBF,
  burnDry: (0.82 * 12790 / 3600) * 0.82, abMul: 2.85,
  S: 49.2, cd0: 0.0205, k: 0.118,
  clA: 0.080 * R2D, aStall: 25 * D2R, clMax: 1.56, maxAoA: 48 * D2R, fcsAoA: 30 * D2R,
  pr: 58 * D2R, rr: 174 * D2R, yr: 28 * D2R,
  fcsG: 8.5, structG: 11.5, hp: 128, gearH: 1.75,
  gun: 100, gunName: 'ADEN 30mm', gunRate: 22, gunDmg: 27, rwrDeg: 2.6,
  maxStt: 1, twsPenalty: 0.65,
  ammoNames: { aim9: 'AIM-9M', aim120: 'RB 24J', aim7: 'RB 24J' },
  loadouts: [
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0 },
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0, rockets: 36, rocketKind: 'sneb68' },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, rockets: 36, rocketKind: 'sneb68', bomb: 'mk83', bombs: 2, bombArms: [0.5, 0.5] },
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts3: [
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0, rockets: 36, rocketKind: 'sneb68' },
  ],
  loadouts4: [
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.5, 0.5] },
  ],
};

AIRCRAFT.ja37 = {
  key: 'ja37', name: 'Saab JA 37 Viggen', desc: '스웨덴 4세대 카나드-델타 STOL 전투기 / 착륙 역추력기·Oerlikon KCA 30mm·RBS-15F 대함',
  emptyLb: 21700, fuelLb: 11000,
  wetN: 28100 * LBF, dryN: 16200 * LBF,
  burnDry: (0.76 * 16200 / 3600) * 0.80, abMul: 2.85,
  S: 46.0, cd0: 0.0204, k: 0.106,
  clA: 0.085 * R2D, aStall: 24 * D2R, clMax: 1.66, maxAoA: 32 * D2R, fcsAoA: 26 * D2R,
  pr: 58 * D2R, rr: 168 * D2R, yr: 30 * D2R,
  fcsG: 9.0, structG: 12.0, hp: 156, gearH: 1.9,
  gun: 150, gunName: 'Oerlikon KCA 30mm', gunRate: 23, gunDmg: 30, rwrDeg: 1.6,
  maxStt: 3, twsPenalty: 0.65,
  hasThrustReverser: true,
  ammoNames: { aim9: 'RB 74', aim120: 'RB 99', aim7: 'RB 71' },
  loadouts: [
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 2, aim7Type: 'super530d' },
    { aim9: 2, aim9Type: 'aim9m', aim120: 2, aim120Type: 'aim120', aim7: 2, aim7Type: 'super530d' },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2, rockets: 36, rocketKind: 'sneb68' },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 2, aim7Type: 'super530d', bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5], ashm: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2 },
  ],
  loadouts4: [
    { aim9: 4, aim9Type: 'aim9m', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2 },
  ],
};

AIRCRAFT.gripen_c = {
  key: 'gripen_c', name: 'JAS 39C Gripen', desc: '스웨덴 4.5세대 경량 카나드-델타 다목적기 / Bas 90 고속 재보급 -35%·Meteor·RBS-15F',
  emptyLb: 15000, fuelLb: 5200,
  wetN: 18100 * LBF, dryN: 12100 * LBF,
  burnDry: (0.72 * 12100 / 3600) * 0.74, abMul: 2.70,
  S: 30.0, cd0: 0.0184, k: 0.096,
  clA: 0.088 * R2D, aStall: 25 * D2R, clMax: 1.76, maxAoA: 34 * D2R, fcsAoA: 28 * D2R,
  pr: 64 * D2R, rr: 185 * D2R, yr: 34 * D2R,
  fcsG: 9.0, structG: 12.2, hp: 146, gearH: 1.65,
  gun: 120, gunName: 'BK-27 27mm', gunRate: 28, gunDmg: 22, rwrDeg: 1.1,
  maxStt: 4, twsPenalty: 0.38,
  resupplyMul: 1.54,
  hasTgp: true, tgpName: 'AN/AAQ-28 LITENING III 타게팅포드',
  maws: { range: 8200 },
  ammoNames: { aim9: 'IRIS-T', aim120: 'Meteor', aim7: 'AIM-120C' },
  loadouts: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'aim120', aim7: 0, ashm: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 2, aim120Type: 'meteor', aim7: 0, sdb: 8, gbu32: 2 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 2, aim120Type: 'meteor', aim7: 0, ashm: 2, gbu32: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 2, aim120Type: 'meteor', aim7: 0, ashm: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, ashm: 2 },
  ],
};

AIRCRAFT.gripen_e = {
  key: 'gripen_e', name: 'JAS 39E Gripen', desc: '스웨덴 4.5세대+ 광각 AESA·전자전 다목적기 / ES-05 Raven 100°·Arexis 재밍·슈퍼크루즈·Bas 90',
  emptyLb: 17600, fuelLb: 7500,
  wetN: 22000 * LBF, dryN: 14500 * LBF,
  burnDry: (0.68 * 14500 / 3600) * 0.72, abMul: 2.66,
  S: 30.8, cd0: 0.0176, k: 0.092,
  clA: 0.090 * R2D, aStall: 26 * D2R, clMax: 1.80, maxAoA: 36 * D2R, fcsAoA: 30 * D2R,
  pr: 66 * D2R, rr: 188 * D2R, yr: 36 * D2R,
  fcsG: 9.2, structG: 12.5, hp: 162, gearH: 1.7,
  gun: 120, gunName: 'BK-27 27mm', gunRate: 28, gunDmg: 22.5, rwrDeg: 0.85,
  maxStt: 6, twsPenalty: 0.28,
  supercruise: true, resupplyMul: 1.54,
  aesaJammer: { range: 24000, jamMul: 0.72, maxTargets: 3 },
  hasIrst: true, hasTgp: true, tgpName: 'AN/AAQ-28 LITENING III 타게팅포드',
  maws: { range: 9600 },
  ammoNames: { aim9: 'IRIS-T', aim120: 'Meteor', aim7: 'AIM-120D' },
  loadouts: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, taurus: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, taurus: 2, sdb: 8 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, ashm: 4, gbu32: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 4, aim120Type: 'meteor', aim7: 0, ashm: 4, taurus: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 6, aim120Type: 'meteor', aim7: 0, taurus: 2 },
  ],
};

for (const k6 of ['f47', 'faxx', 'j50', 'j36', 'pakdp', 'pakda', 'gcap', 'fcas', 'kfxx', 'f3_jp']) {
  if (Array.isArray(STORES.internalAc) && !STORES.internalAc.includes(k6)) STORES.internalAc.push(k6);
  if (typeof SUBSYS_SPEC !== 'undefined' && Array.isArray(SUBSYS_SPEC.liftingBodyAc) && !SUBSYS_SPEC.liftingBodyAc.includes(k6)) {
    SUBSYS_SPEC.liftingBodyAc.push(k6);
  }
}

for (const kInt of ['x2_jp', 'f35a_jp', 'f35b_jp', 'h20']) {
  if (Array.isArray(STORES.internalAc) && !STORES.internalAc.includes(kInt)) STORES.internalAc.push(kInt);
}

for (const kLb of ['x2_jp', 'f35a_jp', 'f35b_jp', 'j16d', 'h20']) {
  if (typeof SUBSYS_SPEC !== 'undefined' && Array.isArray(SUBSYS_SPEC.liftingBodyAc) && !SUBSYS_SPEC.liftingBodyAc.includes(kLb)) {
    SUBSYS_SPEC.liftingBodyAc.push(kLb);
  }
}

if (typeof SPEED_AGILITY_PROFILE !== 'undefined') {
  SPEED_AGILITY_PROFILE.f47   = { band: 'HIGH', label: '6세대 무미익 초음속 에너지·선회 특화', optKt: 510, bandHalfKt: 120, peakMul: 1.28, lowFloor: 0.91, highFloor: 0.96, dragRelief: 0.22 };
  SPEED_AGILITY_PROFILE.faxx  = { band: 'MID',  label: '6세대 함재 저속고양력·초음속 타격 균형', optKt: 445, bandHalfKt: 120, peakMul: 1.28, lowFloor: 0.95, highFloor: 0.94, dragRelief: 0.21 };
  SPEED_AGILITY_PROFILE.j50   = { band: 'MID',  label: '6세대 람다익 2D-TVC 초고기동 특화',   optKt: 455, bandHalfKt: 115, peakMul: 1.29, lowFloor: 0.94, highFloor: 0.94, dragRelief: 0.21 };
  SPEED_AGILITY_PROFILE.j36   = { band: 'HIGH', label: '6세대 3발 대형 BWB 초음속 종심타격 특화', optKt: 525, bandHalfKt: 135, peakMul: 1.24, lowFloor: 0.88, highFloor: 0.97, dragRelief: 0.22 };
  SPEED_AGILITY_PROFILE.pakdp = { band: 'HIGH', label: '6세대 극초고속 성층권 요격 특화',     optKt: 620, bandHalfKt: 150, peakMul: 1.22, lowFloor: 0.78, highFloor: 0.98, dragRelief: 0.24 };
  SPEED_AGILITY_PROFILE.pakda = { band: 'LOW',  label: '6세대 전익기 장항속 스텔스 전략타격', optKt: 360, bandHalfKt: 110, peakMul: 1.14, lowFloor: 0.92, highFloor: 0.84, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.gcap  = { band: 'HIGH', label: '6세대 대형 이중델타 장거리 제공 특화', optKt: 495, bandHalfKt: 120, peakMul: 1.28, lowFloor: 0.91, highFloor: 0.96, dragRelief: 0.22 };
  SPEED_AGILITY_PROFILE.fcas  = { band: 'MID',  label: '6세대 함재 옴니롤 크랭크드 델타 특화', optKt: 465, bandHalfKt: 118, peakMul: 1.28, lowFloor: 0.94, highFloor: 0.95, dragRelief: 0.21 };
  SPEED_AGILITY_PROFILE.kfxx  = { band: 'MID',  label: '6세대 무미익 람다익 전폭·고기동 균형', optKt: 465, bandHalfKt: 118, peakMul: 1.28, lowFloor: 0.93, highFloor: 0.95, dragRelief: 0.21 };
  // 신규 17기체
  SPEED_AGILITY_PROFILE.f4ej_kai    = { band: 'HIGH', label: '개량 팬텀 고속 방공·에너지전 특화', optKt: 485, bandHalfKt: 110, peakMul: 1.19, lowFloor: 0.74, highFloor: 0.92, dragRelief: 0.14 };
  SPEED_AGILITY_PROFILE.f1_jp       = { band: 'MID',  label: '초음속 저고도 대함 지원 특화',       optKt: 410, bandHalfKt: 95,  peakMul: 1.18, lowFloor: 0.82, highFloor: 0.86, dragRelief: 0.14 };
  SPEED_AGILITY_PROFILE.f15j        = { band: 'HIGH', label: '고속 에너지·고고도 제공 특화',       optKt: 495, bandHalfKt: 110, peakMul: 1.23, lowFloor: 0.78, highFloor: 0.95, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.f2a         = { band: 'MID',  label: '대형 복합재 주익 고선회·대함 균형',  optKt: 415, bandHalfKt: 100, peakMul: 1.26, lowFloor: 0.90, highFloor: 0.89, dragRelief: 0.18 };
  SPEED_AGILITY_PROFILE.x2_jp       = { band: 'LOW',  label: '3패들 3D-TVC 초고기동 실증 특화',   optKt: 370, bandHalfKt: 95,  peakMul: 1.28, lowFloor: 0.95, highFloor: 0.88, dragRelief: 0.18 };
  SPEED_AGILITY_PROFILE.f15jsi      = { band: 'HIGH', label: '슈퍼 인터셉터 고속 에너지·스탠드오프',optKt: 500, bandHalfKt: 112, peakMul: 1.23, lowFloor: 0.79, highFloor: 0.95, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.f35a_jp     = { band: 'MID',  label: '5세대 스텔스 전속도 균형 선회',      optKt: 420, bandHalfKt: 100, peakMul: 1.25, lowFloor: 0.89, highFloor: 0.91, dragRelief: 0.18 };
  SPEED_AGILITY_PROFILE.f35b_jp     = { band: 'LOW',  label: '이즈모 함재 저속·STOVL 특화',        optKt: 350, bandHalfKt: 95,  peakMul: 1.24, lowFloor: 0.96, highFloor: 0.82, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.f3_jp       = { band: 'HIGH', label: '6세대 대양 제공·3D-TVC 초고기동',   optKt: 490, bandHalfKt: 120, peakMul: 1.29, lowFloor: 0.94, highFloor: 0.96, dragRelief: 0.22 };
  SPEED_AGILITY_PROFILE.j16d        = { band: 'LOW',  label: '대형 플랭커 전자전 고받음각 안정',   optKt: 375, bandHalfKt: 95,  peakMul: 1.21, lowFloor: 0.91, highFloor: 0.85, dragRelief: 0.14 };
  SPEED_AGILITY_PROFILE.h6k         = { band: 'LOW',  label: '장거리 아음속 순항미사일 폭격',      optKt: 320, bandHalfKt: 90,  peakMul: 1.08, lowFloor: 0.86, highFloor: 0.72, dragRelief: 0.10 };
  SPEED_AGILITY_PROFILE.h20         = { band: 'LOW',  label: '5세대 전익 스텔스 장항속 순항',      optKt: 355, bandHalfKt: 105, peakMul: 1.13, lowFloor: 0.91, highFloor: 0.82, dragRelief: 0.15 };
  SPEED_AGILITY_PROFILE.tornado_ecr = { band: 'HIGH', label: '가변익 초저공 고속 침투·전자전',     optKt: 470, bandHalfKt: 108, peakMul: 1.18, lowFloor: 0.78, highFloor: 0.92, dragRelief: 0.14 };
  SPEED_AGILITY_PROFILE.j35j        = { band: 'HIGH', label: '이중델타 고속 요격·초고받음각 코브라',optKt: 445, bandHalfKt: 105, peakMul: 1.22, lowFloor: 0.84, highFloor: 0.90, dragRelief: 0.15 };
  SPEED_AGILITY_PROFILE.ja37        = { band: 'MID',  label: '카나드-델타 고속 요격·단거리 STOL',  optKt: 435, bandHalfKt: 102, peakMul: 1.23, lowFloor: 0.88, highFloor: 0.90, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.gripen_c    = { band: 'MID',  label: '경량 카나드-델타 민첩 선회 특화',    optKt: 410, bandHalfKt: 98,  peakMul: 1.26, lowFloor: 0.92, highFloor: 0.89, dragRelief: 0.18 };
  SPEED_AGILITY_PROFILE.gripen_e    = { band: 'MID',  label: '고추력 카나드-델타 전속도 균형',     optKt: 430, bandHalfKt: 105, peakMul: 1.27, lowFloor: 0.93, highFloor: 0.93, dragRelief: 0.20 };
}

if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
  THROTTLE_AIRBRAKE_PROFILE.f47   = { thrUp: 0.78, thrDn: 0.80, sbIn: 1.65, sbOut: 2.55, desc: 'NGAP 가변사이클 쌍발 엔진(초음속 순항과 즉각적 디지털 추력 제어)' };
  THROTTLE_AIRBRAKE_PROFILE.faxx  = { thrUp: 0.80, thrDn: 0.82, sbIn: 1.70, sbOut: 2.60, desc: '미 해군 함재형 가변사이클 쌍발(착함 복행 즉각 응답과 장거리 순항)' };
  THROTTLE_AIRBRAKE_PROFILE.j50   = { thrUp: 0.76, thrDn: 0.78, sbIn: 1.60, sbOut: 2.50, desc: 'WS-15 개량 2D-TVC 평면 노즐 쌍발(무미익 디지털 추력편향 제어)' };
  THROTTLE_AIRBRAKE_PROFILE.j36   = { thrUp: 0.72, thrDn: 0.74, sbIn: 1.55, sbOut: 2.45, desc: 'WS-15 파생 3발 하이브리드 추진(2발 순항 + 3발 초음속 돌파)' };
  THROTTLE_AIRBRAKE_PROFILE.pakdp = { thrUp: 0.70, thrDn: 0.72, sbIn: 1.50, sbOut: 2.45, desc: 'Izdeliye 30 파생 초고속 램제트 하이브리드 쌍발(마하 3.4+ 가속)' };
  THROTTLE_AIRBRAKE_PROFILE.pakda = { thrUp: 0.56, thrDn: 0.60, sbIn: 1.35, sbOut: 2.15, desc: 'Izdeliye RF 저열·고효율 아음속 스텔스 쌍발 터보팬(초장거리 순항)' };
  THROTTLE_AIRBRAKE_PROFILE.gcap  = { thrUp: 0.77, thrDn: 0.79, sbIn: 1.62, sbOut: 2.52, desc: 'Rolls-Royce/IHI/Avio 차세대 가변사이클 쌍발(고전력 센서·슈퍼크루즈)' };
  THROTTLE_AIRBRAKE_PROFILE.fcas  = { thrUp: 0.79, thrDn: 0.81, sbIn: 1.66, sbOut: 2.56, desc: 'EUMET NEFE 가변사이클 쌍발(함상 저속 응답과 옴니롤 초음속 추진)' };
  THROTTLE_AIRBRAKE_PROFILE.kfxx  = { thrUp: 0.78, thrDn: 0.80, sbIn: 1.64, sbOut: 2.54, desc: '국산 차세대 2D-TVC 고추력 쌍발 터보팬(초음속 순항·초고기동 대응)' };
  // 신규 17기체
  THROTTLE_AIRBRAKE_PROFILE.f4ej_kai    = { thrUp: 0.48, thrDn: 0.52, sbIn: 1.15, sbOut: 1.95, desc: 'J79-IHI-17A 쌍발 터보젯(강력한 직진 가속과 복부 에어브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.f1_jp       = { thrUp: 0.54, thrDn: 0.58, sbIn: 1.25, sbOut: 2.05, desc: 'TF40-IHI-801A 아두어 쌍발(초저공 대함 침투용 안정 응답)' };
  THROTTLE_AIRBRAKE_PROFILE.f15j        = { thrUp: 0.56, thrDn: 0.60, sbIn: 1.25, sbOut: 2.08, desc: 'F100-IHI-220E 디지털 쌍발(빠른 추력 응답과 대형 등판 브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.f2a         = { thrUp: 0.68, thrDn: 0.70, sbIn: 1.25, sbOut: 2.10, desc: 'F110-IHI-129 단발 디지털 FADEC(높은 추중비와 정밀 감속 제어)' };
  THROTTLE_AIRBRAKE_PROFILE.x2_jp       = { thrUp: 0.76, thrDn: 0.78, sbIn: 1.58, sbOut: 2.48, desc: 'XF5-1 쌍발 3패들 3D-TVC(실증용 초고속 추력·자세 제어)' };
  THROTTLE_AIRBRAKE_PROFILE.f15jsi      = { thrUp: 0.58, thrDn: 0.62, sbIn: 1.30, sbOut: 2.15, desc: 'F110/F100 현대화 디지털 쌍발(고고도 장거리 요격 추력 유지)' };
  THROTTLE_AIRBRAKE_PROFILE.f35a_jp     = { thrUp: 0.70, thrDn: 0.74, sbIn: 1.55, sbOut: 2.45, desc: 'F135-PW-100 단발 대출력 터보팬(통합 조종면 공기 브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.f35b_jp     = { thrUp: 0.68, thrDn: 0.72, sbIn: 1.65, sbOut: 2.50, desc: 'F135-PW-600 STOVL 리프트팬(200kt 이하 함상 수직이착륙 특화)' };
  THROTTLE_AIRBRAKE_PROFILE.f3_jp       = { thrUp: 0.80, thrDn: 0.82, sbIn: 1.68, sbOut: 2.58, desc: 'IHI XF9-1 파생 차세대 3D-TVC 쌍발(초음속 순항과 초고기동)' };
  THROTTLE_AIRBRAKE_PROFILE.j16d        = { thrUp: 0.55, thrDn: 0.59, sbIn: 1.32, sbOut: 2.18, desc: 'WS-10B 쌍발 전자전기(포드 항력을 상쇄하는 대추력 응답)' };
  THROTTLE_AIRBRAKE_PROFILE.h6k         = { thrUp: 0.26, thrDn: 0.28, sbIn: 0.78, sbOut: 1.22, desc: 'D-30KP-2 대형 고바이패스 쌍발(장거리 순항용 묵직한 추력 관성)' };
  THROTTLE_AIRBRAKE_PROFILE.h20         = { thrUp: 0.52, thrDn: 0.56, sbIn: 1.28, sbOut: 2.05, desc: 'WS-10 파생 무가열 저열 4발 터보팬(스텔스 전익 장항속 순항)' };
  THROTTLE_AIRBRAKE_PROFILE.tornado_ecr = { thrUp: 0.54, thrDn: 0.58, sbIn: 1.48, sbOut: 2.35, desc: 'RB199 Mk.105 쌍발(초저공 침투 및 착륙 역추력 지원)' };
  THROTTLE_AIRBRAKE_PROFILE.j35j        = { thrUp: 0.46, thrDn: 0.50, sbIn: 1.18, sbOut: 1.92, desc: 'RM6C 아본 터보젯(단순 고출력 요격 가속과 후방 에어브레이크)' };
  THROTTLE_AIRBRAKE_PROFILE.ja37        = { thrUp: 0.58, thrDn: 0.62, sbIn: 1.55, sbOut: 2.45, desc: 'RM8B 대추력 터보팬 + 착륙 역추력기(500m 도로 활주로 급정지)' };
  THROTTLE_AIRBRAKE_PROFILE.gripen_c    = { thrUp: 0.74, thrDn: 0.76, sbIn: 1.58, sbOut: 2.45, desc: 'RM12 디지털 FADEC 단발(경량 기체 즉각 추력 응답)' };
  THROTTLE_AIRBRAKE_PROFILE.gripen_e    = { thrUp: 0.78, thrDn: 0.80, sbIn: 1.65, sbOut: 2.55, desc: 'F414G 고추력 단발 디지털 FADEC(슈퍼크루즈와 초민첩 속도 제어)' };
}

(function calibrateAllAircraftGuns() {
  const GUN_CAL = {
    // ATTACK / CAS / GUNSHIP (1100~1870 DPS)
    a10:       { gunRate: 65,  gunDmg: 20 },  // GAU-8/A 30mm (3900 RPM, 1300 DPS)
    ac130:     { gunRate: 85,  gunDmg: 22 },  // M61 HE 20mm (5100 RPM, 1870 DPS)
    su25sm3:   { gunRate: 50,  gunDmg: 22 },  // GSh-30-2 30mm (3000 RPM, 1100 DPS)
    su24:      { gunRate: 150, gunDmg: 9  },  // GSh-6-23M 23mm (9000 RPM, 1350 DPS)
    // STRIKE / HEAVY MULTIROLE (680~750 DPS)
    f4e:       { gunRate: 100, gunDmg: 7  },  // M61A1 20mm (6000 RPM, 700 DPS — 과다 1000 DPS 하향 교정)
    f15:       { gunRate: 100, gunDmg: 7  },  // M61A1 20mm (6000 RPM, 700 DPS)
    f15ex:     { gunRate: 100, gunDmg: 7  },
    f15k:      { gunRate: 100, gunDmg: 7  },
    f15k_upg:  { gunRate: 100, gunDmg: 7  },
    su34:      { gunRate: 28,  gunDmg: 25, gunDmgMul: 1 }, // GSh-30-1 (1680 RPM, 700 DPS)
    j16:       { gunRate: 28,  gunDmg: 25, gunDmgMul: 1 }, // Type 30-1/GSh-30-1 (1680 RPM, 700 DPS)
    // INTERCEPTOR / BOMBER
    mig31:     { gunRate: 150, gunDmg: 7  },  // GSh-6-23M (9000 RPM, 1050 DPS, 260발)
    mig31k:    { gunRate: 150, gunDmg: 7  },
    tu22:      { gunRate: 56,  gunDmg: 11 },  // GSh-23L 23mm (3360 RPM, 616 DPS)
    // AIR SUPERIORITY / MULTIROLE (570~660 DPS)
    f16:       { gunRate: 100, gunDmg: 6  },  // M61A1 (6000 RPM, 600 DPS)
    f16v:      { gunRate: 100, gunDmg: 6  },
    kf16u:     { gunRate: 100, gunDmg: 6  },
    f18:       { gunRate: 100, gunDmg: 6  },
    f18c:      { gunRate: 100, gunDmg: 6  },
    f22:       { gunRate: 100, gunDmg: 6.5 }, // M61A2 (6000 RPM, 650 DPS)
    kf21:      { gunRate: 100, gunDmg: 6.2 }, // M61A2
    kf21_b2:   { gunRate: 100, gunDmg: 6.2 },
    kf21_b3:   { gunRate: 100, gunDmg: 6.5 },
    fa50:      { gunRate: 50,  gunDmg: 12 },  // M197 20mm 3열 개틀링 (3000 RPM 고증, 600 DPS)
    kf5e:      { gunRate: 50,  gunDmg: 12 },  // 2x M39A2 20mm (3000 RPM 합산, 600 DPS)
    f35a_eur:  { gunRate: 55,  gunDmg: 12 },  // GAU-22/A 25mm (3300 RPM, 660 DPS — F-35B/C 통일)
    f35b:      { gunRate: 55,  gunDmg: 12 },
    f35c:      { gunRate: 55,  gunDmg: 12 },
    f35c_nuke: { gunRate: 55,  gunDmg: 12 },
    mig21:     { gunRate: 56,  gunDmg: 10.5 },// GSh-23L (3360 RPM, 588 DPS)
    mig29smt:  { gunRate: 28,  gunDmg: 22, gunDmgMul: 1 }, // GSh-30-1 (1680 RPM, 616 DPS)
    su27:      { gunRate: 28,  gunDmg: 22, gunDmgMul: 1 },
    su33:      { gunRate: 28,  gunDmg: 22, gunDmgMul: 1 },
    su35:      { gunRate: 28,  gunDmg: 22, gunDmgMul: 1 },
    su57:      { gunRate: 28,  gunDmg: 23, gunDmgMul: 1 },
    su75:      { gunRate: 28,  gunDmg: 22, gunDmgMul: 1 },
    mirage3:   { gunRate: 40,  gunDmg: 15 },  // 2x DEFA 552 30mm (2400 RPM, 600 DPS)
    m2000:     { gunRate: 60,  gunDmg: 11 },  // 2x DEFA 554 30mm (3600 RPM 고증, 660 DPS)
    ef2000:    { gunRate: 28,  gunDmg: 22 },  // Mauser BK-27 27mm (1700 RPM, 616 DPS)
    rafale:    { gunRate: 42,  gunDmg: 15 },  // GIAT 30M791 30mm (2500 RPM, 630 DPS)
    rafale_f5: { gunRate: 42,  gunDmg: 15.5 },
    j7e:       { gunRate: 15,  gunDmg: 38 },  // Type 30-1 30mm 단문 (900 RPM 고증, 570 DPS)
    j10a:      { gunRate: 55,  gunDmg: 12 },  // Type 23-3 23mm (3300 RPM 고증, 660 DPS)
    j10c:      { gunRate: 55,  gunDmg: 12 },  // Type 23-3 23mm (3300 RPM 고증, 660 DPS)
    j20:       { gunRate: 28,  gunDmg: 23, gunDmgMul: 1 },
    // 6th-gen fighters & strike aircraft
    f47:       { gunRate: 100, gunDmg: 7  },  // M61A2 (6000 RPM, 700 DPS)
    faxx:      { gunRate: 55,  gunDmg: 12.5 },// GAU-22/A 25mm (3300 RPM, 687.5 DPS)
    j50:       { gunRate: 28,  gunDmg: 23, gunDmgMul: 1 },
    j36:       { gunRate: 28,  gunDmg: 24, gunDmgMul: 1 }, // Type 30-2 30mm (672 DPS)
    pakdp:     { gunRate: 28,  gunDmg: 23, gunDmgMul: 1 },
    gcap:      { gunRate: 28,  gunDmg: 23 },  // BK-27M (1700 RPM, 644 DPS)
    fcas:      { gunRate: 42,  gunDmg: 16 },  // GIAT 30/M791 (2500 RPM, 672 DPS)
    kfxx:      { gunRate: 100, gunDmg: 6.8 }, // M61A2 (6000 RPM, 680 DPS)
    f4ej_kai:  { gunRate: 100, gunDmg: 7   }, // JM61A1 (6000 RPM, 700 DPS)
    f1_jp:     { gunRate: 100, gunDmg: 7.5 }, // JM61A1 지원공격 (750 DPS)
    f15j:      { gunRate: 100, gunDmg: 7   }, // JM61A1 (700 DPS)
    f2a:       { gunRate: 100, gunDmg: 6.2 }, // JM61A1 (620 DPS)
    x2_jp:     { gunRate: 100, gunDmg: 6.5 }, // M61A2 (650 DPS)
    f15jsi:    { gunRate: 100, gunDmg: 7   }, // JM61A1 (700 DPS)
    f35a_jp:   { gunRate: 55,  gunDmg: 12  }, // GAU-22/A 25mm (660 DPS)
    f35b_jp:   { gunRate: 55,  gunDmg: 12  }, // GAU-22/A 25mm 포드 (660 DPS)
    f3_jp:     { gunRate: 100, gunDmg: 6.9 }, // M61A2 (690 DPS)
    j35j:      { gunRate: 22,  gunDmg: 27  }, // ADEN 30mm 단문 (594 DPS)
    ja37:      { gunRate: 23,  gunDmg: 30  }, // Oerlikon KCA 30mm 고속장포신 (690 DPS)
    gripen_c:  { gunRate: 28,  gunDmg: 22  }, // BK-27 27mm (616 DPS)
    gripen_e:  { gunRate: 28,  gunDmg: 22.5}, // BK-27 27mm (630 DPS)
  };
  for (const k in GUN_CAL) {
    if (!AIRCRAFT[k]) continue;
    Object.assign(AIRCRAFT[k], GUN_CAL[k]);
  }
})();

(function enrichRadarProfiles() {
  if (typeof RADAR_PROFILE === 'undefined') return;
  const SPECS = {
    // 3세대 구형 기계식 (하방탐지 취약, TWS 미지원)
    mig21:     { gen: 'MECH', radar: 'RP-22SM Sapfir',    detRangeM: 32000,  lockRangeM: 22000,  fovDeg: 35, lookDownMul: 0.65, stealthDetMul: 0.85, lpi: false, noTws: true,  notchGateMs: 46, notchBlockT: 2.8 },
    j7e:       { gen: 'MECH', radar: 'Type 226 Ranging',  detRangeM: 26000,  lockRangeM: 18000,  fovDeg: 32, lookDownMul: 0.62, stealthDetMul: 0.80, lpi: false, noTws: true,  notchGateMs: 46, notchBlockT: 2.8 },
    kf5e:      { gen: 'MECH', radar: 'AN/APQ-159',        detRangeM: 37000,  lockRangeM: 25000,  fovDeg: 45, lookDownMul: 0.72, stealthDetMul: 0.85, lpi: false, noTws: true,  notchGateMs: 42, notchBlockT: 2.6 },
    mirage3:   { gen: 'MECH', radar: 'Cyrano IIbis',      detRangeM: 40000,  lockRangeM: 28000,  fovDeg: 48, lookDownMul: 0.70, stealthDetMul: 0.85, lpi: false, noTws: true,  notchGateMs: 45, notchBlockT: 2.7 },
    f4e:       { gen: 'MECH', radar: 'AN/APQ-120',        detRangeM: 58000,  lockRangeM: 42000,  fovDeg: 52, lookDownMul: 0.72, stealthDetMul: 0.90, lpi: false, noTws: true,  notchGateMs: 44, notchBlockT: 2.7 },
    // 4세대 공격/폭격기 및 경량 PD
    su24:      { gen: 'MECH', radar: 'Orion-A',           detRangeM: 48000,  lockRangeM: 34000,  fovDeg: 50, lookDownMul: 0.82, stealthDetMul: 0.90, lpi: false, noTws: true,  notchGateMs: 46, notchBlockT: 2.8 },
    tu22:      { gen: 'MECH', radar: 'PN-AD Leninets',    detRangeM: 75000,  lockRangeM: 52000,  fovDeg: 55, lookDownMul: 0.82, stealthDetMul: 0.92, lpi: false, noTws: true,  notchGateMs: 44, notchBlockT: 2.8 },
    bm335:     { gen: 'MECH', radar: 'Nachtigal 폭격 레이더', detRangeM: 78000, lockRangeM: 48000, fovDeg: 58, lookDownMul: 0.86, stealthDetMul: 0.90, lpi: false, noTws: true, notchGateMs: 44, notchBlockT: 2.8 },
    b1b:       { gen: 'PESA', radar: 'AN/APQ-164',        detRangeM: 85000,  lockRangeM: 60000,  fovDeg: 60, lookDownMul: 0.88, stealthDetMul: 0.95, lpi: false, noTws: false, notchGateMs: 36, notchBlockT: 2.4 },
    fa50:      { gen: 'MECH', radar: 'EL/M-2032 PD',      detRangeM: 72000,  lockRangeM: 52000,  fovDeg: 55, lookDownMul: 0.88, stealthDetMul: 0.95, lpi: false, noTws: false, notchGateMs: 32, notchBlockT: 2.2 },
    // 4세대 주력 PD 전투기
    f16:       { gen: 'MECH', radar: 'AN/APG-68(V)9',     detRangeM: 88000,  lockRangeM: 66000,  fovDeg: 60, lookDownMul: 0.90, stealthDetMul: 1.00, lpi: false, noTws: false, notchGateMs: 34, notchBlockT: 2.3 },
    f18:       { gen: 'AESA', radar: 'AN/APG-79 AESA',    detRangeM: 126000, lockRangeM: 98000,  fovDeg: 66, lookDownMul: 0.98, stealthDetMul: 1.14, lpi: false, noTws: false, notchGateMs: 16, notchBlockT: 1.5 },
    f18c:      { gen: 'MECH', radar: 'AN/APG-73',         detRangeM: 94000,  lockRangeM: 72000,  fovDeg: 62, lookDownMul: 0.92, stealthDetMul: 1.00, lpi: false, noTws: false, notchGateMs: 32, notchBlockT: 2.2 },
    f15:       { gen: 'MECH', radar: 'AN/APG-63(V)1',     detRangeM: 112000, lockRangeM: 88000,  fovDeg: 62, lookDownMul: 0.92, stealthDetMul: 1.04, lpi: false, noTws: false, notchGateMs: 31, notchBlockT: 2.2 },
    f15k:      { gen: 'MECH', radar: 'AN/APG-63(V)1',     detRangeM: 114000, lockRangeM: 90000,  fovDeg: 62, lookDownMul: 0.92, stealthDetMul: 1.05, lpi: false, noTws: false, notchGateMs: 30, notchBlockT: 2.1 },
    m2000:     { gen: 'MECH', radar: 'RDY Pulse-Doppler', detRangeM: 95000,  lockRangeM: 72000,  fovDeg: 60, lookDownMul: 0.92, stealthDetMul: 1.00, lpi: false, noTws: false, notchGateMs: 28, notchBlockT: 2.0 },
    mig29smt:  { gen: 'MECH', radar: 'Zhuk-ME',           detRangeM: 92000,  lockRangeM: 68000,  fovDeg: 60, lookDownMul: 0.90, stealthDetMul: 1.00, lpi: false, noTws: false, notchGateMs: 35, notchBlockT: 2.4 },
    su27:      { gen: 'MECH', radar: 'N001 Mech',         detRangeM: 90000,  lockRangeM: 66000,  fovDeg: 58, lookDownMul: 0.88, stealthDetMul: 1.00, lpi: false, noTws: false, notchGateMs: 40, notchBlockT: 2.6 },
    su33:      { gen: 'MECH', radar: 'N001K',             detRangeM: 92000,  lockRangeM: 68000,  fovDeg: 58, lookDownMul: 0.88, stealthDetMul: 1.00, lpi: false, noTws: false, notchGateMs: 38, notchBlockT: 2.5 },
    // 4세대+ / 4.5세대 PESA & 초기 AESA
    mig31:     { gen: 'PESA', radar: 'Zaslon-M PESA',     detRangeM: 165000, lockRangeM: 130000, fovDeg: 70, lookDownMul: 0.96, stealthDetMul: 1.15, lpi: false, noTws: false, notchGateMs: 26, notchBlockT: 1.9 },
    mig31k:    { gen: 'PESA', radar: 'Zaslon-M PESA',     detRangeM: 160000, lockRangeM: 125000, fovDeg: 70, lookDownMul: 0.96, stealthDetMul: 1.15, lpi: false, noTws: false, notchGateMs: 26, notchBlockT: 1.9 },
    su34:      { gen: 'PESA', radar: 'Sh-141 PESA',       detRangeM: 108000, lockRangeM: 84000,  fovDeg: 62, lookDownMul: 0.95, stealthDetMul: 1.05, lpi: false, noTws: false, notchGateMs: 25, notchBlockT: 1.9 },
    su35:      { gen: 'PESA', radar: 'N035 Irbis-E',      detRangeM: 155000, lockRangeM: 122000, fovDeg: 72, lookDownMul: 0.96, stealthDetMul: 1.20, lpi: false, noTws: false, notchGateMs: 22, notchBlockT: 1.8 },
    // 4.5세대 AESA
    f16v:      { gen: 'AESA', radar: 'AN/APG-83 SABR',    detRangeM: 118000, lockRangeM: 92000,  fovDeg: 64, lookDownMul: 0.98, stealthDetMul: 1.12, lpi: false, noTws: false, notchGateMs: 17, notchBlockT: 1.5 },
    kf16u:     { gen: 'AESA', radar: 'AN/APG-83 SABR',    detRangeM: 118000, lockRangeM: 92000,  fovDeg: 64, lookDownMul: 0.98, stealthDetMul: 1.12, lpi: false, noTws: false, notchGateMs: 17, notchBlockT: 1.5 },
    ea18g:     { gen: 'AESA', radar: 'AN/APG-79 AESA',    detRangeM: 126000, lockRangeM: 98000,  fovDeg: 66, lookDownMul: 0.98, stealthDetMul: 1.14, lpi: false, noTws: false, notchGateMs: 16, notchBlockT: 1.5 },
    f15ex:     { gen: 'AESA', radar: 'AN/APG-82(V)1',     detRangeM: 148000, lockRangeM: 118000, fovDeg: 68, lookDownMul: 1.00, stealthDetMul: 1.22, lpi: true,  noTws: false, notchGateMs: 13, notchBlockT: 1.3 },
    f15k_upg:  { gen: 'AESA', radar: 'AN/APG-82(V)1',     detRangeM: 148000, lockRangeM: 118000, fovDeg: 68, lookDownMul: 1.00, stealthDetMul: 1.22, lpi: true,  noTws: false, notchGateMs: 13, notchBlockT: 1.3 },
    ef2000:    { gen: 'AESA', radar: 'CAPTOR-E AESA',     detRangeM: 142000, lockRangeM: 112000, fovDeg: 78, lookDownMul: 1.00, stealthDetMul: 1.20, lpi: false, noTws: false, notchGateMs: 14, notchBlockT: 1.4 },
    rafale:    { gen: 'AESA', radar: 'RBE2-AA AESA',      detRangeM: 128000, lockRangeM: 100000, fovDeg: 68, lookDownMul: 1.00, stealthDetMul: 1.16, lpi: true,  noTws: false, notchGateMs: 15, notchBlockT: 1.4 },
    rafale_f5: { gen: 'AESA', radar: 'RBE2-XG AESA',      detRangeM: 144000, lockRangeM: 115000, fovDeg: 72, lookDownMul: 1.00, stealthDetMul: 1.24, lpi: true,  noTws: false, notchGateMs: 12, notchBlockT: 1.2 },
    j10a:      { gen: 'MECH', radar: 'Type 1473 PD',      detRangeM: 95000,  lockRangeM: 70000,  fovDeg: 60, lookDownMul: 0.86, stealthDetMul: 1.0, lpi: false, noTws: false, notchGateMs: 34, notchBlockT: 2.3 },
    j10c:      { gen: 'AESA', radar: 'KLJ-7A AESA',       detRangeM: 116000, lockRangeM: 90000,  fovDeg: 64, lookDownMul: 0.98, stealthDetMul: 1.12, lpi: false, noTws: false, notchGateMs: 16, notchBlockT: 1.5 },
    j16:       { gen: 'AESA', radar: 'Type 1475M AESA',   detRangeM: 140000, lockRangeM: 110000, fovDeg: 68, lookDownMul: 1.00, stealthDetMul: 1.18, lpi: false, noTws: false, notchGateMs: 14, notchBlockT: 1.4 },
    kf21:      { gen: 'AESA', radar: 'Hanwha AESA B1',    detRangeM: 130000, lockRangeM: 102000, fovDeg: 66, lookDownMul: 1.00, stealthDetMul: 1.18, lpi: false, noTws: false, notchGateMs: 15, notchBlockT: 1.4 },
    kf21_b2:   { gen: 'AESA', radar: 'Hanwha AESA B2',    detRangeM: 136000, lockRangeM: 108000, fovDeg: 68, lookDownMul: 1.00, stealthDetMul: 1.22, lpi: true,  noTws: false, notchGateMs: 13, notchBlockT: 1.3 },
    // 5세대 스텔스 LPI AESA
    kf21_b3:   { gen: 'AESA', radar: 'Hanwha AESA B3 LPI',detRangeM: 146000, lockRangeM: 118000, fovDeg: 70, lookDownMul: 1.00, stealthDetMul: 1.28, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.2 },
    f35b:      { gen: 'AESA', radar: 'AN/APG-81 AESA',    detRangeM: 144000, lockRangeM: 116000, fovDeg: 70, lookDownMul: 1.00, stealthDetMul: 1.30, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.1 },
    f35c:      { gen: 'AESA', radar: 'AN/APG-81 AESA',    detRangeM: 146000, lockRangeM: 118000, fovDeg: 70, lookDownMul: 1.00, stealthDetMul: 1.30, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.1 },
    f35c_nuke: { gen: 'AESA', radar: 'AN/APG-81 AESA',    detRangeM: 146000, lockRangeM: 118000, fovDeg: 70, lookDownMul: 1.00, stealthDetMul: 1.30, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.1 },
    f35a_eur:  { gen: 'AESA', radar: 'AN/APG-81 AESA',    detRangeM: 146000, lockRangeM: 118000, fovDeg: 70, lookDownMul: 1.00, stealthDetMul: 1.30, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.1 },
    f22:       { gen: 'AESA', radar: 'AN/APG-77(V)1 LPI', detRangeM: 162000, lockRangeM: 132000, fovDeg: 72, lookDownMul: 1.00, stealthDetMul: 1.35, lpi: true,  noTws: false, notchGateMs: 10, notchBlockT: 1.1 },
    su57:      { gen: 'AESA', radar: 'N036 Byelka AESA',  detRangeM: 152000, lockRangeM: 122000, fovDeg: 75, lookDownMul: 1.00, stealthDetMul: 1.32, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.1 },
    su75:      { gen: 'AESA', radar: 'N036-L AESA',       detRangeM: 138000, lockRangeM: 110000, fovDeg: 68, lookDownMul: 1.00, stealthDetMul: 1.25, lpi: true,  noTws: false, notchGateMs: 12, notchBlockT: 1.2 },
    j20:       { gen: 'AESA', radar: 'Type 1475 KLJ-5',   detRangeM: 156000, lockRangeM: 126000, fovDeg: 72, lookDownMul: 1.00, stealthDetMul: 1.32, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.1 },
    // 6세대 현실 전투·함재·타격기 (차세대 광대역 LPI AESA)
    f47:       { gen: 'AESA', radar: 'NGAD LPI-AESA',     detRangeM: 175000, lockRangeM: 145000, fovDeg: 76, lookDownMul: 1.00, stealthDetMul: 1.45, lpi: true,  noTws: false, notchGateMs: 9,  notchBlockT: 1.0 },
    faxx:      { gen: 'AESA', radar: 'AN/APG-88 Sea-LPI', detRangeM: 172000, lockRangeM: 142000, fovDeg: 76, lookDownMul: 1.00, stealthDetMul: 1.44, lpi: true,  noTws: false, notchGateMs: 9,  notchBlockT: 1.0 },
    j50:       { gen: 'AESA', radar: 'KLJ-6 LPI-AESA',    detRangeM: 165000, lockRangeM: 138000, fovDeg: 75, lookDownMul: 1.00, stealthDetMul: 1.42, lpi: true,  noTws: false, notchGateMs: 9,  notchBlockT: 1.0 },
    j36:       { gen: 'AESA', radar: 'KLJ-9 Large-LPI',   detRangeM: 185000, lockRangeM: 150000, fovDeg: 78, lookDownMul: 1.00, stealthDetMul: 1.46, lpi: true,  noTws: false, notchGateMs: 9,  notchBlockT: 1.0 },
    pakdp:     { gen: 'AESA', radar: 'Zaslon-A6 AESA',    detRangeM: 195000, lockRangeM: 158000, fovDeg: 78, lookDownMul: 1.00, stealthDetMul: 1.48, lpi: true,  noTws: false, notchGateMs: 9,  notchBlockT: 1.0 },
    pakda:     { gen: 'AESA', radar: 'Novella-6M LPI',    detRangeM: 180000, lockRangeM: 142000, fovDeg: 80, lookDownMul: 1.00, stealthDetMul: 1.42, lpi: true,  noTws: false, notchGateMs: 10, notchBlockT: 1.0 },
    tu160m2:   { gen: 'PESA', radar: 'Novella NV1.70',    detRangeM: 115000, lockRangeM: 85000,  fovDeg: 64, lookDownMul: 0.92, stealthDetMul: 1.00, lpi: false, noTws: false, notchGateMs: 28, notchBlockT: 2.0 },
    gcap:      { gen: 'AESA', radar: 'ISANKE LPI-AESA',   detRangeM: 170000, lockRangeM: 142000, fovDeg: 80, lookDownMul: 1.00, stealthDetMul: 1.45, lpi: true,  noTws: false, notchGateMs: 9,  notchBlockT: 1.0 },
    fcas:      { gen: 'AESA', radar: 'RBE3-Cloud AESA',   detRangeM: 168000, lockRangeM: 140000, fovDeg: 78, lookDownMul: 1.00, stealthDetMul: 1.44, lpi: true,  noTws: false, notchGateMs: 9,  notchBlockT: 1.0 },
    kfxx:      { gen: 'AESA', radar: 'Hanwha AESA-6 LPI', detRangeM: 168000, lockRangeM: 140000, fovDeg: 76, lookDownMul: 1.00, stealthDetMul: 1.43, lpi: true,  noTws: false, notchGateMs: 9,  notchBlockT: 1.0 },
    // 일본 항공자위대 (9)
    f4ej_kai:  { gen: 'MECH', radar: 'AN/APG-66J PD',     detRangeM: 72000,  lockRangeM: 52000,  fovDeg: 56, lookDownMul: 0.86, stealthDetMul: 0.94, lpi: false, noTws: false, notchGateMs: 36, notchBlockT: 2.4 },
    f1_jp:     { gen: 'MECH', radar: 'J/AWG-12 Sea-PD',   detRangeM: 46000,  lockRangeM: 32000,  fovDeg: 48, lookDownMul: 0.80, stealthDetMul: 0.88, lpi: false, noTws: true,  notchGateMs: 42, notchBlockT: 2.6 },
    f15j:      { gen: 'MECH', radar: 'AN/APG-63(J) PD',   detRangeM: 112000, lockRangeM: 88000,  fovDeg: 62, lookDownMul: 0.92, stealthDetMul: 1.04, lpi: false, noTws: false, notchGateMs: 31, notchBlockT: 2.2 },
    f2a:       { gen: 'AESA', radar: 'J/APG-2 AESA',      detRangeM: 128000, lockRangeM: 100000, fovDeg: 66, lookDownMul: 0.99, stealthDetMul: 1.15, lpi: false, noTws: false, notchGateMs: 16, notchBlockT: 1.4 },
    x2_jp:     { gen: 'AESA', radar: 'ATD-X GaN AESA',    detRangeM: 124000, lockRangeM: 96000,  fovDeg: 68, lookDownMul: 1.00, stealthDetMul: 1.20, lpi: true,  noTws: false, notchGateMs: 14, notchBlockT: 1.3 },
    f15jsi:    { gen: 'AESA', radar: 'AN/APG-82(V)1',     detRangeM: 148000, lockRangeM: 118000, fovDeg: 68, lookDownMul: 1.00, stealthDetMul: 1.22, lpi: true,  noTws: false, notchGateMs: 13, notchBlockT: 1.3 },
    f35a_jp:   { gen: 'AESA', radar: 'AN/APG-81 AESA',    detRangeM: 146000, lockRangeM: 118000, fovDeg: 70, lookDownMul: 1.00, stealthDetMul: 1.30, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.1 },
    f35b_jp:   { gen: 'AESA', radar: 'AN/APG-81 AESA',    detRangeM: 144000, lockRangeM: 116000, fovDeg: 70, lookDownMul: 1.00, stealthDetMul: 1.30, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.1 },
    f3_jp:     { gen: 'AESA', radar: 'ISANKE-JP GaN LPI', detRangeM: 174000, lockRangeM: 144000, fovDeg: 80, lookDownMul: 1.00, stealthDetMul: 1.45, lpi: true,  noTws: false, notchGateMs: 9,  notchBlockT: 1.0 },
    // 중국 전자전·폭격기 (3)
    j16d:      { gen: 'AESA', radar: 'Type 1475E EW-AESA',detRangeM: 142000, lockRangeM: 112000, fovDeg: 70, lookDownMul: 1.00, stealthDetMul: 1.20, lpi: true,  noTws: false, notchGateMs: 14, notchBlockT: 1.3 },
    h6k:       { gen: 'MECH', radar: 'Type 245 Sea-Search',detRangeM: 110000,lockRangeM: 76000,  fovDeg: 62, lookDownMul: 0.90, stealthDetMul: 0.96, lpi: false, noTws: true,  notchGateMs: 40, notchBlockT: 2.6 },
    h20:       { gen: 'AESA', radar: 'KLJ-H20 LPI-AESA',  detRangeM: 172000, lockRangeM: 136000, fovDeg: 78, lookDownMul: 1.00, stealthDetMul: 1.36, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.1 },
    // 유럽 전자전·스웨덴 사브 (5)
    tornado_ecr:{ gen: 'MECH',radar: 'Texas Inst. TFR/EW',detRangeM: 86000,  lockRangeM: 64000,  fovDeg: 62, lookDownMul: 0.94, stealthDetMul: 1.02, lpi: false, noTws: false, notchGateMs: 30, notchBlockT: 2.1 },
    j35j:      { gen: 'MECH', radar: 'PS-011/A Ericsson', detRangeM: 42000,  lockRangeM: 28000,  fovDeg: 46, lookDownMul: 0.72, stealthDetMul: 0.86, lpi: false, noTws: true,  notchGateMs: 44, notchBlockT: 2.7 },
    ja37:      { gen: 'MECH', radar: 'PS-46/A Pulse-Dop', detRangeM: 94000,  lockRangeM: 70000,  fovDeg: 60, lookDownMul: 0.92, stealthDetMul: 1.02, lpi: false, noTws: false, notchGateMs: 30, notchBlockT: 2.1 },
    gripen_c:  { gen: 'MECH', radar: 'PS-05/A Mk.4 PD',   detRangeM: 118000, lockRangeM: 92000,  fovDeg: 66, lookDownMul: 0.96, stealthDetMul: 1.12, lpi: false, noTws: false, notchGateMs: 20, notchBlockT: 1.6 },
    gripen_e:  { gen: 'AESA', radar: 'ES-05 Raven 100°',  detRangeM: 146000, lockRangeM: 116000, fovDeg: 100,lookDownMul: 1.00, stealthDetMul: 1.26, lpi: true,  noTws: false, notchGateMs: 12, notchBlockT: 1.2 },
    // 6세대 가상 슈퍼플레인
    x40:       { gen: 'AESA', radar: 'AN/APG-X40 Q-AESA', detRangeM: 180000, lockRangeM: 150000, fovDeg: 80, lookDownMul: 1.00, stealthDetMul: 1.50, lpi: true,  noTws: false, notchGateMs: 8,  notchBlockT: 0.9 },
    cfa44:     { gen: 'AESA', radar: 'CFA-44 Omni-AESA',  detRangeM: 180000, lockRangeM: 150000, fovDeg: 80, lookDownMul: 1.00, stealthDetMul: 1.50, lpi: true,  noTws: false, notchGateMs: 8,  notchBlockT: 0.9 },
    pwmk1:     { gen: 'AESA', radar: 'Cordium-AESA',      detRangeM: 185000, lockRangeM: 152000, fovDeg: 80, lookDownMul: 1.00, stealthDetMul: 1.50, lpi: true,  noTws: false, notchGateMs: 8,  notchBlockT: 0.9 },
    adfx02:    { gen: 'AESA', radar: 'ADFX-02 EWS-AESA',  detRangeM: 185000, lockRangeM: 152000, fovDeg: 82, lookDownMul: 1.00, stealthDetMul: 1.50, lpi: true,  noTws: false, notchGateMs: 8,  notchBlockT: 0.9 },
    // 레이더 미보유 기체 (안전 기본값)
    a10:       { gen: 'NONE', radar: 'NO RADAR',          detRangeM: 0,      lockRangeM: 0,      fovDeg: 0,  lookDownMul: 1.00, stealthDetMul: 1.00, lpi: false, noTws: true,  notchGateMs: 48, notchBlockT: 3.0 },
    ac130:     { gen: 'NONE', radar: 'NO RADAR',          detRangeM: 0,      lockRangeM: 0,      fovDeg: 0,  lookDownMul: 1.00, stealthDetMul: 1.00, lpi: false, noTws: true,  notchGateMs: 48, notchBlockT: 3.0 },
    su25sm3:   { gen: 'NONE', radar: 'NO RADAR',          detRangeM: 0,      lockRangeM: 0,      fovDeg: 0,  lookDownMul: 1.00, stealthDetMul: 1.00, lpi: false, noTws: true,  notchGateMs: 48, notchBlockT: 3.0 },
  };
  for (const k in SPECS) {
    RADAR_PROFILE[k] = Object.assign({}, RADAR_PROFILE[k] || {}, SPECS[k]);
  }
  RADAR_PROFILE['27'] = RADAR_PROFILE.su27;
  RADAR_PROFILE['16'] = RADAR_PROFILE.f16;
  RADAR_PROFILE['18'] = RADAR_PROFILE.f18;
  RADAR_PROFILE['15'] = RADAR_PROFILE.f15;
  RADAR_PROFILE['35'] = RADAR_PROFILE.f35c;
  RADAR_PROFILE['22'] = RADAR_PROFILE.f22;
  RADAR_PROFILE['57'] = RADAR_PROFILE.su57;
})();

AIRCRAFT.su47 = {
  key: 'su47', name: 'Su-47 Berkut', desc: '러시아 4.5세대 전진익 초고기동 제공기 / 내부무장창·2D-TVC·N011M Bars-M PESA',
  emptyLb: 36100, fuelLb: 22400,
  wetN: 68200 * LBF, dryN: 42200 * LBF,
  burnDry: (0.76 * 42200 / 3600) * 0.80, abMul: 2.85,
  S: 61.8, cd0: 0.0178, k: 0.094,
  clA: 0.090 * R2D, aStall: 28 * D2R, clMax: 1.84, maxAoA: 45 * D2R, fcsAoA: 37 * D2R,
  pr: 64 * D2R, rr: 168 * D2R, yr: 38 * D2R,
  fcsG: 10.5, structG: 13.8, hp: 176, gearH: 2.05,
  gun: 150, gunName: 'GSh-30-1 30mm', gunRate: 28, gunDmg: 22, rwrDeg: 1.4,
  maxStt: 4, sttPeriphery: 3.0, twsPenalty: 0.45, stealthLock: 0,
  hasIrst: true, hasTgp: true, tgpName: 'OLS-30 내장 광학·열상 추적',
  tvc: { g: 6.8, gNeg: 3.4, gYaw: 0, drag: 0.065 },
  maws: { range: 7800 },
  ammoNames: { aim9: 'R-74', aim120: 'R-77M', aim7: 'R-27ER' },
  loadouts: [
    { aim9: 4, aim9Type: 'r74', aim120: 6, aim120Type: 'r77m', aim7: 0 },
    { aim9: 2, aim9Type: 'r74', aim120: 6, aim120Type: 'r77m', aim7: 2, aim7Type: 'r27er' },
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, kh31p: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, kh31p: 2, kab500: 4 },
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, kh59: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77m', aim7: 0, ashm: 2, kh31p: 2 },
    { aim9: 2, aim9Type: 'r74', aim120: 6, aim120Type: 'r77m', aim7: 0, ashm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'r74', aim120: 6, aim120Type: 'r77m', aim7: 0, kh31p: 2, kab500: 2 },
  ],
};

if (Array.isArray(STORES.internalAc) && !STORES.internalAc.includes('su47')) STORES.internalAc.push('su47');

if (typeof SUBSYS_SPEC !== 'undefined' && Array.isArray(SUBSYS_SPEC.liftingBodyAc) && !SUBSYS_SPEC.liftingBodyAc.includes('su47')) {
  SUBSYS_SPEC.liftingBodyAc.push('su47');
}

if (typeof SPEED_AGILITY_PROFILE !== 'undefined') {
  SPEED_AGILITY_PROFILE.su47 = { band: 'LOW', label: '전진익 카나드 저속·고받음각 원서클 특화', optKt: 365, bandHalfKt: 98, peakMul: 1.29, lowFloor: 0.99, highFloor: 0.80, dragRelief: 0.16 };
}

if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
  THROTTLE_AIRBRAKE_PROFILE.su47 = { thrUp: 0.68, thrDn: 0.72, sbIn: 1.42, sbOut: 2.30, desc: 'D-30F6/AL-41F 계열 쌍발 추력편향 엔진(전진익 고받음각 기수 회복 특화)' };
}

if (typeof RADAR_PROFILE !== 'undefined') {
  RADAR_PROFILE.su47 = { gen: 'PESA', radar: 'N011M Bars-M PESA', detRangeM: 132000, lockRangeM: 102000, fovDeg: 68, lookDownMul: 0.96, stealthDetMul: 1.16, lpi: false, noTws: false, notchGateMs: 20, notchBlockT: 1.6 };
  RADAR_PROFILE['47'] = RADAR_PROFILE.su47;
}

const WING_PLANFORM_TYPES = {
  FORWARD_SWEPT: {
    id: 'FORWARD_SWEPT',
    name: '전진익',
    short: '전진익 (FSW)',
    badge: 'FSW',
    color: '#fb923c',
    pros: '고받음각 실속 지연 +5° · 저속 롤/피치 극대화 · 원서클 압도',
    cons: '마하 1.50+ 공탄성 플러터 · 초음속 조파항력 +20% · 고속 기동 둔화',
  },
  SWITCHBLADE: {
    id: 'SWITCHBLADE',
    name: '가변 전진익 (스위치블레이드)',
    short: '가변 전진익 (SWB)',
    badge: 'SWB',
    color: '#38e8ff',
    pros: '전개 시 전진익 저속 초선회(피치·롤 극대화, 실속 +12°, 유도항력 -25%) · 수납 시 조파항력 -26%·플러터 소멸',
    cons: '전개 상태 초음속 조파항력 +27%·마하 1.48+ 플러터 · 전개율은 비행제어 컴퓨터가 자동 결정(수동 조작 불가)',
  },
  TAILLESS_DELTA: {
    id: 'TAILLESS_DELTA',
    name: '무미익 델타익',
    short: '무미익 델타',
    badge: 'DELTA',
    color: '#38bdf8',
    pros: '초음속 조파항력 -16% · 즉각적 순간 선회(피치 +12% · 롤 +10%)',
    cons: '고받음각 에너지 급감(유도항력 +28%) · 저속 착륙속도 높음',
  },
  STEALTH_TAILLESS: {
    id: 'STEALTH_TAILLESS',
    name: '스텔스 무미익 델타',
    short: '6세대 무미익 델타',
    badge: 'S-DELTA',
    color: '#818cf8',
    pros: '최저 초음속 항력(-22%) · 광대역 무미익 스텔스 · 슈퍼크루즈 최적',
    cons: '순수 공력 고받음각 항력(+14%) — 디지털 FBW·TVC 의존도 높음',
  },
  STEALTH_DELTA: {
    id: 'STEALTH_DELTA',
    name: '다면체 스텔스 델타익',
    short: '스텔스 델타',
    badge: 'F-DELTA',
    color: '#64748b',
    pros: '극단적 레이더 산란(다면체 패싯 67.5°) · 아음속 저고도 안정 침투',
    cons: '마하 0.92+ 천음속 항력 급증 · 고받음각 에너지 손실 및 선회 한계',
  },
  CANARD_DELTA: {
    id: 'CANARD_DELTA',
    name: '카나드 델타익',
    short: '카나드 델타',
    badge: 'C-DELTA',
    color: '#22d3ee',
    pros: '실속각 +3.5° · 전 속도대 피치 +10% · 근접/초음속 균형',
    cons: '고받음각 지속 선회 시 유도항력 +12% · 카나드 RCS 미세 증가',
  },
  DOUBLE_DELTA: {
    id: 'DOUBLE_DELTA',
    name: '더블 델타 (크랭크드 애로우)',
    short: '더블 델타',
    badge: 'D-DELTA',
    color: '#38e8ff',
    pros: '내익 와류 실속 지연(+3.5°) · 외익 저조파항력(-15%) · 저속/초음속 양립',
    cons: '고받음각 급선회 시 피치업 경향 · 유도항력 소폭 증가',
  },
  CROPPED_DELTA: {
    id: 'CROPPED_DELTA',
    name: '크롭드 델타익',
    short: '크롭드 델타',
    badge: 'CROP-Δ',
    color: '#60a5fa',
    pros: '익단 실속 억제(+2°) · 유도항력 -8% · 빠른 롤(+8%)과 지속선회 균형',
    cons: '순수 델타 대비 극초음속 조파항력 소폭 높음',
  },
  TAPERED_SWEPT: {
    id: 'TAPERED_SWEPT',
    name: '테이퍼 후퇴익 (LERX)',
    short: '테이퍼 후퇴',
    badge: 'T-SWEPT',
    color: '#fb923c',
    pros: 'LERX 동체 와류 양력(+8%) · 실속각 +3° · 고받음각 기수 지향(+8%) 우수',
    cons: '깊은 고받음각 지속 선회 시 유도항력 증가(+12%)',
  },
  TAILED_DELTA: {
    id: 'TAILED_DELTA',
    name: '미익 델타익',
    short: '미익 델타',
    badge: 'T-DELTA',
    color: '#60a5fa',
    pros: '초음속 항력 -10% · 수평미익 안정성 · 고속 지속선회/에너지 유지 우수',
    cons: '순수 무미익 대비 기체 중량 증가 · 초저속 극한 AoA 한계 보통',
  },
  SWEPT_WING: {
    id: 'SWEPT_WING',
    name: '후퇴익',
    short: '후퇴익',
    badge: 'SWEPT',
    color: '#a3e635',
    pros: '천음속~초음속 가속 안정 · 수직/지속 에너지 기동 균형',
    cons: '고받음각 익단 실속 경향(실속각 -1°) · 극저속 양력 불리',
  },
  TRAPEZOIDAL: {
    id: 'TRAPEZOIDAL',
    name: '테이퍼/사다리꼴익',
    short: '테이퍼익',
    badge: 'TRAP',
    color: '#34d399',
    pros: '유도항력 -10% · 전 영역 균형 양항비 · 저속 안정성/롤 균일',
    cons: '마하 1.6+ 초음속 구간 조파항력 +8% (고속 한계 다소 존재)',
  },
  STRAIGHT_WING: {
    id: 'STRAIGHT_WING',
    name: '직선익',
    short: '직선익',
    badge: 'STRAIGHT',
    color: '#facc15',
    pros: '저속 양력 +22% · 실속 지연 +4° · 유도항력 -18% · 초저속 정밀 타격',
    cons: '마하 0.72+ 임계마하 항력벽(+55%) · 고속 접근/이탈 불가',
  },
  SWING_WING: {
    id: 'SWING_WING',
    name: '가변후퇴익',
    short: '가변익 (AUTO)',
    badge: 'SWING',
    color: '#f472b6',
    pros: '저속 전개 시 양력+16%/실속+3° · 고속 후퇴 시 조파항력-18%(자동 조절)',
    cons: '가변 기구 중량 · 수동 저후퇴각으로 고속 비행 시 항력폭증 및 플러터',
  },
  FLYING_WING: {
    id: 'FLYING_WING',
    name: '전익기',
    short: '전익기',
    badge: 'FLY-WING',
    color: '#38bdf8',
    pros: '유도항력 -22% · 동체 전체 양력(+14%) · 전방위 저피탐(스텔스) 순항',
    cons: '수직미익 부재로 급선회·요 응답 둔화 · 마하 0.95+ 아음속 항력벽',
  },
  BWB: {
    id: 'BWB',
    name: '블렌디드 윙바디 (BWB)',
    short: 'BWB',
    badge: 'BWB',
    color: '#a78bfa',
    pros: '동체 일체 양력(+18%) · 유도항력 -16% · 초대형 폭장·내부연료 효율',
    cons: '큰 관성으로 급격한 롤·피치 응답 둔화 · 마하 1.1+ 천음속 항력 증가',
  },
  SPECIAL_WING: {
    id: 'SPECIAL_WING',
    name: '특수 하이브리드익',
    short: '특수익 (박스/가변)',
    badge: 'HYBRID',
    color: '#c084fc',
    pros: '유도항력 -16% · 조파항력 -14% · 실속 +4° · 전 영역 하이브리드 공력',
    cons: '마하 2.2+ 초고속 대G 기동 시 미세 공탄성 진동',
  },
  ROTORCRAFT: {
    id: 'ROTORCRAFT',
    name: '회전익 (메인 로터)',
    short: '회전익 (HELI)',
    badge: 'ROTOR',
    color: '#4ade80',
    pros: '제자리 호버링·전후좌우 360° 스트레이핑·지면효과(IGE)·초저공 도플러 클러터 은폐',
    cons: '최고속도 ~300km/h 제한 · 고속 고정익 BVR 추격 불가 · 급강하 와류링(VRS) 주의',
  },
};

const AIRCRAFT_WING_TYPE = {
  // 1. 전진익 (2)
  su47: 'FORWARD_SWEPT',
  adfx02: 'FORWARD_SWEPT',
  // 2. 무미익 델타 (3)
  mirage3: 'TAILLESS_DELTA',
  m2000: 'TAILLESS_DELTA',
  a4m: 'TAILLESS_DELTA',
  // 2-B. 더블 델타 / 크랭크드 애로우 (2 + BP F-16XL)
  j35j: 'DOUBLE_DELTA',
  j7e: 'DOUBLE_DELTA',
  // 3. 스텔스 무미익 델타 (8)
  f47: 'STEALTH_TAILLESS',
  faxx: 'STEALTH_TAILLESS',
  j50: 'STEALTH_TAILLESS',
  j36: 'STEALTH_TAILLESS',
  gcap: 'STEALTH_TAILLESS',
  fcas: 'STEALTH_TAILLESS',
  kfxx: 'STEALTH_TAILLESS',
  f3_jp: 'STEALTH_TAILLESS',
  // 3-B. 전익기 (3)
  b2a: 'FLYING_WING',
  h20: 'FLYING_WING',
  pakda: 'FLYING_WING',
  // 3-C. 블렌디드 윙바디 BWB (1)
  bm335: 'BWB',
  // 4. 카나드 델타 (10)
  rafale: 'CANARD_DELTA',
  rafale_m: 'CANARD_DELTA',
  rafale_f5: 'CANARD_DELTA',
  ef2000: 'CANARD_DELTA',
  j10a: 'CANARD_DELTA',
  j10c: 'CANARD_DELTA',
  j20: 'CANARD_DELTA',
  cfa44: 'CANARD_DELTA',
  ja37: 'CANARD_DELTA',
  gripen_c: 'CANARD_DELTA',
  gripen_e: 'CANARD_DELTA',
  // 5. 미익 델타 (3) — 순수 미익 델타
  mig21: 'TAILED_DELTA',
  su57: 'TAILED_DELTA',
  su75: 'TAILED_DELTA',
  // 5-B. 크롭드 델타 (11 + BP F-15S/MTD) — F-16 / F-15 / F-2A 계열
  f16: 'CROPPED_DELTA',
  f16v: 'CROPPED_DELTA',
  kf16u: 'CROPPED_DELTA',
  f2a: 'CROPPED_DELTA',
  f15: 'CROPPED_DELTA',
  f15e: 'CROPPED_DELTA',
  f15ex: 'CROPPED_DELTA',
  f15k: 'CROPPED_DELTA',
  f15k_upg: 'CROPPED_DELTA',
  f15j: 'CROPPED_DELTA',
  f15jsi: 'CROPPED_DELTA',
  // 5-C. 테이퍼 후퇴익 · LERX (12) — 플랭커·펄크럼 계열 통합
  su27: 'TAPERED_SWEPT',
  su30sm2: 'TAPERED_SWEPT',
  su33: 'TAPERED_SWEPT',
  su34: 'TAPERED_SWEPT',
  su35: 'TAPERED_SWEPT',
  j15: 'TAPERED_SWEPT',
  j15t: 'TAPERED_SWEPT',
  j15dt: 'TAPERED_SWEPT',
  j16: 'TAPERED_SWEPT',
  j16d: 'TAPERED_SWEPT',
  mig29smt: 'TAPERED_SWEPT',
  mig29kr: 'TAPERED_SWEPT',
  // 6. 고후퇴익 (32) — 1~3세대 후퇴익 · 초고속 요격기 · 공격기
  f4e: 'SWEPT_WING',
  f4ej_kai: 'SWEPT_WING',
  f1_jp: 'SWEPT_WING',
  a7d: 'SWEPT_WING',
  f8e: 'SWEPT_WING',
  a6e: 'SWEPT_WING',
  h6k: 'SWEPT_WING',
  mig31: 'SWEPT_WING',
  mig31k: 'SWEPT_WING',
  pakdp: 'SWEPT_WING',
  harrier_gr3: 'SWEPT_WING',
  harrier_na: 'SWEPT_WING',
  harrier2p: 'SWEPT_WING',
  jaguar: 'SWEPT_WING',
  super_etendard: 'SWEPT_WING',
  q5e: 'SWEPT_WING',
  jh7a: 'SWEPT_WING',
  jh7a2: 'SWEPT_WING',
  f86f: 'SWEPT_WING',
  f84f: 'SWEPT_WING',
  f9f: 'SWEPT_WING',
  fj4b: 'SWEPT_WING',
  mig17f: 'SWEPT_WING',
  mig19s: 'SWEPT_WING',
  f86f_rok: 'SWEPT_WING',
  hunter_f6: 'SWEPT_WING',
  mystere4: 'SWEPT_WING',
  sea_hawk: 'SWEPT_WING',
  j29f: 'SWEPT_WING',
  j5: 'SWEPT_WING',
  j6: 'SWEPT_WING',
  f86f_jp: 'SWEPT_WING',
  // 7. 테이퍼/사다리꼴익 (22)
  f18: 'TRAPEZOIDAL',
  f18c: 'TRAPEZOIDAL',
  ea18g: 'TRAPEZOIDAL',
  kf5e: 'TRAPEZOIDAL',
  fa50: 'TRAPEZOIDAL',
  f22: 'TRAPEZOIDAL',
  f35a: 'TRAPEZOIDAL',
  f35a_rok: 'TRAPEZOIDAL',
  f35b: 'TRAPEZOIDAL',
  f35b_eur: 'TRAPEZOIDAL',
  f35c: 'TRAPEZOIDAL',
  f35c_nuke: 'TRAPEZOIDAL',
  f35a_eur: 'TRAPEZOIDAL',
  f35a_jp: 'TRAPEZOIDAL',
  f35b_jp: 'TRAPEZOIDAL',
  x2_jp: 'TRAPEZOIDAL',
  kf21: 'TRAPEZOIDAL',
  kf21_b2: 'TRAPEZOIDAL',
  kf21_b3: 'TRAPEZOIDAL',
  yak38m: 'TRAPEZOIDAL',
  yak141: 'TRAPEZOIDAL',
  j35: 'TRAPEZOIDAL',
  // 8. 직선익 (3)
  a10: 'STRAIGHT_WING',
  ac130: 'STRAIGHT_WING',
  su25sm3: 'STRAIGHT_WING',
  // 9. 가변후퇴익 (10 + BP XFA-27)
  b1b: 'SWING_WING',
  tu22: 'SWING_WING',
  tu160m2: 'SWING_WING',
  su24: 'SWING_WING',
  su24mp: 'SWING_WING',
  f14d: 'SWING_WING',
  su17m4: 'SWING_WING',
  tornado_ids: 'SWING_WING',
  tornado_gr4: 'SWING_WING',
  tornado_ecr: 'SWING_WING',
  // 10. 특수 하이브리드익 (4)
  x40: 'SPECIAL_WING',
  pwmk1: 'SPECIAL_WING',
  x02s: 'SWITCHBLADE',
  adf11f: 'SPECIAL_WING',
};

function getWingPlanformSpec(acKey) {
  const id = AIRCRAFT_WING_TYPE[acKey] || 'SWEPT_WING';
  return WING_PLANFORM_TYPES[id] || WING_PLANFORM_TYPES.SWEPT_WING;
}

// 가동 날개 끝(wingtipFold): XB-70A(하향 25°~65°)·FA-36 계열 공통의 얇은 리그 + 공력 보정. swing(후퇴각 12필드)·morph와는 별개 시스템이며 같이 쓰지 않는다.
//  ac.wingtipFold = { maxDeg, startMach, midMach?, midDeg?, fullMach, rate(°/s), waveDragMul(완전 접힘 시 조파항력 배율), rollMul(완전 접힘 시 롤 효율), yawStab?(완전 접힘 시 요 감쇠 배율, 데이터만) }
//  데이터가 불완전하면 null을 돌려 공력·리그 모두 적용하지 않는다 (audit가 검사).
function getWingtipFoldSpec(ac) {
  const f = ac && ac.wingtipFold;
  if (!f || typeof f !== 'object') return null;
  const ok = Number.isFinite(f.maxDeg) && f.maxDeg > 0 && f.maxDeg <= 90
    && Number.isFinite(f.startMach) && Number.isFinite(f.fullMach) && f.fullMach > f.startMach + 0.05
    && (f.midMach == null || (Number.isFinite(f.midMach) && f.midMach > f.startMach && f.midMach < f.fullMach && Number.isFinite(f.midDeg) && f.midDeg > 0 && f.midDeg < f.maxDeg))
    && Number.isFinite(f.rate) && f.rate > 0
    && Number.isFinite(f.waveDragMul) && f.waveDragMul > 0.5 && f.waveDragMul <= 1.2
    && Number.isFinite(f.rollMul) && f.rollMul > 0.5 && f.rollMul <= 1.2;
  return ok ? f : null;
}
// 마하에 따른 목표 접힘각(°): startMach 이하 0, (midMach 구간이 있으면 midDeg까지) smoothstep, fullMach 이상 maxDeg
function wingtipFoldTargetDeg(ac, mach) {
  const f = getWingtipFoldSpec(ac);
  if (!f) return 0;
  const M = Number.isFinite(mach) ? mach : 0;
  const ss = (a, b) => { const t = Math.max(0, Math.min(1, (M - a) / Math.max(0.01, b - a))); return t * t * (3 - 2 * t); };
  if (M <= f.startMach) return 0;
  if (f.midMach != null) {
    if (M <= f.midMach) return f.midDeg * ss(f.startMach, f.midMach);
    return f.midDeg + (f.maxDeg - f.midDeg) * ss(f.midMach, f.fullMach);
  }
  return f.maxDeg * ss(f.startMach, f.fullMach);
}

function evalWingPlanformAero(acKey, mach, aoaDeg, sweepDeg, acObj, shape, tipFoldDeg) {
  const out = evalWingPlanformAeroBase(acKey, mach, aoaDeg, sweepDeg, acObj, shape);
  // 가동 날개 끝 곱 보정 (wingtipFold 데이터가 있는 기체만): 접힘률에 비례해 조파항력·롤 효율을 줄인다. tipFoldDeg가 없으면 마하 기준 목표각을 쓴다.
  const tf = getWingtipFoldSpec(acObj);
  if (tf) {
    const deg = Number.isFinite(tipFoldDeg) ? tipFoldDeg : wingtipFoldTargetDeg(acObj, mach);
    const frac = Math.max(0, Math.min(1, deg / tf.maxDeg));
    out.tipFoldFrac = frac;
    out.waveDragMul *= 1 - (1 - tf.waveDragMul) * frac;
    out.rollMul *= 1 - (1 - tf.rollMul) * frac;
  }
  return out;
}

function evalWingPlanformAeroBase(acKey, mach, aoaDeg, sweepDeg, acObj, shape) {
  const spec = getWingPlanformSpec(acKey);
  const M = Math.max(0, mach || 0);
  const absAoa = Math.abs(aoaDeg || 0);
  const hiAoa = Math.max(0, Math.min(1, (absAoa - 12) / 18)); // 12~30도 구간
  const sup = Math.max(0, Math.min(1, (M - 0.90) / 0.65));    // M0.90~1.55 구간

  const out = {
    id: spec.id,
    name: spec.name,
    short: spec.short,
    badge: spec.badge,
    color: spec.color,
    liftMul: 1.0,
    stallBonusDeg: 0,
    inducedDragMul: 1.0,
    waveDragMul: 1.0,
    extraCd: 0,
    pitchMul: 1.0,
    rollMul: 1.0,
    flutter: 0, // 0..1 (공탄성 플러터/고속 항력 진동 강도)
  };

  switch (spec.id) {
    case 'FORWARD_SWEPT': {
      // 전진익: 저속·고받음각 압도적(실속 +5°, 롤 +18%, 피치 +14%), 마하 1.50+ 플러터 & 초음속 항력
      out.stallBonusDeg = 5.0;
      out.liftMul = 1.06 + hiAoa * 0.12;
      out.inducedDragMul = 0.94;
      out.waveDragMul = 1.20;
      const subBonus = 1 - Math.max(0, Math.min(1, (M - 1.15) / 0.55));
      out.pitchMul = 0.90 + subBonus * 0.24; // 저속 1.14 → 초음속 0.90
      out.rollMul = 0.88 + subBonus * 0.30;  // 저속 1.18 → 초음속 0.88
      if (M > 1.48) {
        const fl = Math.min(1, (M - 1.48) / 0.42);
        out.flutter = fl;
        out.extraCd = fl * 0.018;
      }
      break;
    }
    case 'SWITCHBLADE': {
      // 가변 전진익: shape = 전개율(1 전개 ~ 0 수납, 미지정이면 전개). 전진익 기본 공력(FORWARD_SWEPT)에 전개/수납 두 상태의 공력을 연속 보간한다.
      // 전개 = 전진익 기본 x (스트라이크 와이번 전개 계수: 피치 1.22 / 롤 1.20 / 실속 +7° / 유도항력 0.80 / 조파항력 1.06 / 플러터 65% 완화)
      // 수납 = 전진익 기본 x (피치 0.96 / 롤 1.04 / 유도항력 0.96 / 조파항력 0.62 / 플러터 완전 제거)
      const t = Number.isFinite(shape) ? Math.max(0, Math.min(1, shape)) : 1;
      const mix = (fold, ext) => fold + (ext - fold) * t;
      const subBonus = 1 - Math.max(0, Math.min(1, (M - 1.15) / 0.55));
      const fl = M > 1.48 ? Math.min(1, (M - 1.48) / 0.42) : 0;
      out.liftMul = 1.06 + hiAoa * 0.12;
      out.stallBonusDeg = mix(5.0, 12.0);
      out.inducedDragMul = mix(0.94 * 0.96, 0.94 * 0.80);
      out.waveDragMul = mix(1.20 * 0.62, 1.20 * 1.06);
      out.pitchMul = (0.90 + subBonus * 0.24) * mix(0.96, 1.22);
      out.rollMul = (0.88 + subBonus * 0.30) * mix(1.04, 1.20);
      out.flutter = fl * mix(0, 0.35);
      out.extraCd = fl * 0.018 * mix(0.35, 1 - 0.65 * 0.65);
      break;
    }
    case 'TAILLESS_DELTA': {
      // 무미익 델타: 초음속 최저항력 & 순간 선회 폭발, 고받음각 에너지 급감
      out.stallBonusDeg = 2.0;
      out.liftMul = 0.96 + hiAoa * 0.06;
      out.inducedDragMul = 1.18 + hiAoa * 0.24; // 고받음각 시 최대 1.42x 유도항력
      out.waveDragMul = 0.84;
      out.pitchMul = 1.12;
      out.rollMul = 1.10;
      break;
    }
    case 'STEALTH_TAILLESS': {
      // 6세대 스텔스 무미익 델타: 초저 초음속 항력, 공력 고받음각 항력 소폭 증가
      out.stallBonusDeg = 1.5;
      out.liftMul = 1.02;
      out.inducedDragMul = 1.06 + hiAoa * 0.12;
      out.waveDragMul = 0.78;
      out.pitchMul = 1.05;
      out.rollMul = 1.04;
      break;
    }
    case 'STEALTH_DELTA': {
      // 다면체 스텔스 델타 (F-117A): 67.5° 급후퇴 다면체, 아음속 침투 안정, 마하 0.92+ 천음속 항력벽
      out.stallBonusDeg = 0.5;
      out.liftMul = 0.94;
      out.inducedDragMul = 1.12 + hiAoa * 0.22;
      out.waveDragMul = M > 0.90 ? 1.48 : 0.98;
      if (M > 0.92) out.extraCd = Math.min(0.042, (M - 0.92) * 0.18);
      out.pitchMul = 0.88;
      out.rollMul = 0.90;
      break;
    }
    case 'CANARD_DELTA': {
      // 카나드 델타: 근접·초음속 균형, 실속 +3.5°, 피치 +10%
      out.stallBonusDeg = 3.5;
      out.liftMul = 1.07 + hiAoa * 0.06;
      out.inducedDragMul = 1.05 + hiAoa * 0.10;
      out.waveDragMul = 0.91;
      out.pitchMul = 1.10;
      out.rollMul = 1.06;
      break;
    }
    case 'DOUBLE_DELTA': {
      // 더블 델타 / 크랭크드 애로우 (J 35J, J-7E, F-16XL): 내익 고후퇴 와류(실속 +3.5°) + 외익 저조파항력(-15%)
      out.stallBonusDeg = 3.5;
      out.liftMul = 1.06 + hiAoa * 0.08;
      out.inducedDragMul = 0.94 + hiAoa * 0.14;
      out.waveDragMul = 0.85;
      out.pitchMul = 1.09;
      out.rollMul = 1.05;
      break;
    }
    case 'CROPPED_DELTA': {
      // 크롭드 델타 (F-16/F-15 계열, F-2A): 익단 실속 억제(+2°), 빠른 롤(+8%), 지속선회·초음속 균형
      out.stallBonusDeg = 2.0;
      out.liftMul = 1.04;
      out.inducedDragMul = 0.92 + hiAoa * 0.05;
      out.waveDragMul = 0.91;
      out.pitchMul = 1.05 + sup * 0.04;
      out.rollMul = 1.08;
      break;
    }
    case 'TAPERED_SWEPT': {
      // 테이퍼 후퇴익 · LERX (Su-27/30/33/34/35, J-15/16, MiG-29 계열): 동체 와류 양력(+8%), 실속 +3°, 고받음각 기수 지향 우수
      out.stallBonusDeg = 3.0;
      out.liftMul = 1.08 + hiAoa * 0.08;
      out.inducedDragMul = 0.96 + hiAoa * 0.12;
      out.waveDragMul = 0.93;
      out.pitchMul = 1.08;
      out.rollMul = 1.04;
      break;
    }
    case 'TAILED_DELTA': {
      // 미익 델타 (F-16/F-15 계열, MiG-21, Su-57/75): 초음속 항력 -10%, 에너지 유지 & 지속 선회 균형
      out.stallBonusDeg = 1.5;
      out.liftMul = 1.03;
      out.inducedDragMul = 0.96 + hiAoa * 0.06;
      out.waveDragMul = 0.90;
      out.pitchMul = 1.04 + sup * 0.04;
      out.rollMul = 1.04;
      break;
    }
    case 'SWEPT_WING': {
      // 후퇴익: 천음속/초음속 가속 안정, 극고받음각 익단 실속 소폭 불리
      out.stallBonusDeg = -1.0;
      out.liftMul = 0.99;
      out.inducedDragMul = 1.02;
      out.waveDragMul = 0.95;
      out.pitchMul = 0.99 + sup * 0.05;
      out.rollMul = 0.98 + sup * 0.04;
      break;
    }
    case 'TRAPEZOIDAL': {
      // 테이퍼/사다리꼴익: 전 영역 저유도항력·균형 양항비, 마하 1.6+ 조파항력 +8%
      out.stallBonusDeg = 2.0;
      out.liftMul = 1.05;
      out.inducedDragMul = 0.90;
      out.waveDragMul = M > 1.55 ? 1.10 : 1.04;
      out.pitchMul = 1.03;
      out.rollMul = 1.05;
      break;
    }
    case 'FLYING_WING': {
      // 전익기 (B-2A, H-20, PAK DA): 극저유도항력(-22%), 동체 전체 양력(+14%), 아음속 순항 특화, 마하 0.92+ 항력벽
      out.stallBonusDeg = 1.0;
      out.liftMul = 1.14;
      out.inducedDragMul = 0.78;
      out.waveDragMul = M > 0.92 ? 1.38 : 0.96;
      if (M > 0.94) out.extraCd = Math.min(0.032, (M - 0.94) * 0.14);
      out.pitchMul = 0.88;
      out.rollMul = 0.86;
      break;
    }
    case 'BWB': {
      // 블렌디드 윙바디 (BM-335 린드부름): 동체 일체 양력(+18%), 유도항력 -16%, 초대형 폭장 안정성, 마하 1.05+ 천음속 항력 증가
      out.stallBonusDeg = 2.0;
      out.liftMul = 1.18;
      out.inducedDragMul = 0.84;
      out.waveDragMul = M > 1.05 ? 1.25 : 0.95;
      if (M > 1.08) out.extraCd = Math.min(0.026, (M - 1.08) * 0.10);
      out.pitchMul = 0.92;
      out.rollMul = 0.88;
      break;
    }
    case 'STRAIGHT_WING': {
      // 직선익: 초저속 양력 +22%, 실속 +4°, 유도항력 -18%, 마하 0.72+ 항력벽
      out.stallBonusDeg = 4.0;
      out.liftMul = 1.22;
      out.inducedDragMul = 0.82;
      out.waveDragMul = 1.55;
      out.pitchMul = M < 0.65 ? 1.12 : 0.86;
      out.rollMul = M < 0.65 ? 1.06 : 0.85;
      if (M > 0.72) {
        const wall = Math.min(1, (M - 0.72) / 0.22);
        out.extraCd = wall * 0.048;
        out.flutter = wall * 0.75;
      }
      break;
    }
    case 'SWING_WING': {
      // 가변익: 후퇴각(sweepDeg)에 따라 저속 직선익 ↔ 고속 델타익 연속 변화
      const swCfg = (acObj && acObj.swing) || { min: 16, max: 68 };
      const swCur = (typeof sweepDeg === 'number' && !isNaN(sweepDeg)) ? sweepDeg : swCfg.min;
      const frac = Math.max(0, Math.min(1, (swCur - swCfg.min) / Math.max(1, swCfg.max - swCfg.min))); // 0=전개, 1=최대후퇴
      out.stallBonusDeg = 3.2 * (1 - frac) - 1.2 * frac;
      out.liftMul = 1.16 * (1 - frac) + 0.94 * frac;
      out.inducedDragMul = 0.86 * (1 - frac) + 1.18 * frac;
      out.waveDragMul = 1.28 * (1 - frac) + 0.82 * frac;
      out.pitchMul = 1.08 * (1 - frac) + 0.96 * frac;
      out.rollMul = 1.04 * (1 - frac) + 1.08 * frac;
      // 수동 저후퇴각 상태로 마하 0.88+ 돌파 시 고속 항력 폭증 + 플러터
      if (M > 0.86 && frac < 0.55) {
        const mis = (0.55 - frac) / 0.55;
        const spd = Math.min(1, (M - 0.86) / 0.45);
        out.extraCd = mis * spd * 0.036;
        out.flutter = mis * spd * 0.95;
      }
      break;
    }
    case 'SPECIAL_WING': {
      // 특수 하이브리드익 (X-40 박스윙 / PW-Mk.I): 전 영역 저항력·고실속
      out.stallBonusDeg = 4.0;
      out.liftMul = 1.10;
      out.inducedDragMul = 0.84;
      out.waveDragMul = 0.86;
      out.pitchMul = 1.09;
      out.rollMul = 1.09;
      if (M > 2.25 && absAoa > 14) {
        out.flutter = Math.min(0.45, ((M - 2.25) / 0.8) * 0.45);
      }
      break;
    }
  }
  return out;
}

const GEN6_TRAIT_SPEC = {
  f47: {
    name: 'NGAP 가변 사이클 엔진',
    short: 'NGAP-ACE',
    autoDesc: '마하 1.05 미만·저스로틀 시 고바이패스 순항, 마하 1.05+ 또는 애프터버너 시 저바이패스 전투 모드 자동 전환',
    modeA: {
      id: 'HI-BYPASS',
      label: 'HI-BYPASS',
      ko: '고바이패스 순항',
      color: '#34d399',
      desc: '연료소모 -28% · 열신호 -25% · 순항 지속력 극대화',
      mods: { thrustMul: 0.95, supThrustMul: 0.92, burnMul: 0.72, heatMul: 0.75, turnMul: 1.0, rollMul: 1.0, inducedCdMul: 0.96, waveCdMul: 1.0, altDecayRelief: 0.08, radarRangeMul: 1.0, stealthMul: 1.0, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0 },
    },
    modeB: {
      id: 'LO-BYPASS',
      label: 'LO-BYPASS',
      ko: '저바이패스 전투',
      color: '#fb923c',
      desc: '초음속 추력 +18% · 전체 추력 +8% · 마하 2+ 슈퍼크루즈 가속',
      mods: { thrustMul: 1.08, supThrustMul: 1.18, burnMul: 1.12, heatMul: 1.12, turnMul: 1.03, rollMul: 1.0, inducedCdMul: 1.0, waveCdMul: 0.94, altDecayRelief: 0.14, radarRangeMul: 1.0, stealthMul: 1.0, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0 },
    },
  },
  j50: {
    name: '가변 익단·2D-TVC 공력제어',
    short: 'MORPH-TIP',
    autoDesc: '받음각 11° 초과 또는 마하 0.90 미만 근접전 시 도그파이트 전개, 고속 순항 시 저피탐 정렬',
    modeA: {
      id: 'DOGFIGHT',
      label: 'DOGFIGHT',
      ko: '근접전 가변익단',
      color: '#f59e0b',
      desc: '롤 응답 +20% · 선회 +10% · 실속각 +4° (초근접 격투전)',
      mods: { thrustMul: 1.0, supThrustMul: 1.0, burnMul: 1.04, heatMul: 1.0, turnMul: 1.10, rollMul: 1.20, inducedCdMul: 0.92, waveCdMul: 1.08, altDecayRelief: 0.0, radarRangeMul: 1.0, stealthMul: 1.05, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 4.0, flutterRelief: 0 },
    },
    modeB: {
      id: 'LO-CRUISE',
      label: 'LO-CRUISE',
      ko: '저피탐 순항정렬',
      color: '#38bdf8',
      desc: '스텔스 피탐거리 -16% · 조파항력 -12% · 연료 -10%',
      mods: { thrustMul: 1.0, supThrustMul: 1.05, burnMul: 0.90, heatMul: 0.92, turnMul: 0.97, rollMul: 0.96, inducedCdMul: 1.0, waveCdMul: 0.88, altDecayRelief: 0.08, radarRangeMul: 1.0, stealthMul: 0.84, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0 },
    },
  },
  pakdp: {
    name: '터보-램제트 성층권 추진',
    short: 'TURBO-RAM',
    autoDesc: '마하 1.75 이상 또는 고도 12km 이상 성층권 진입 시 램제트 점화 자동 전환',
    modeA: {
      id: 'TURBOFAN',
      label: 'TURBOFAN',
      ko: '저속 터보팬',
      color: '#60a5fa',
      desc: '저고도·저속 안정 추력 +6% · 연료 -18% · 착륙/순항 최적화',
      mods: { thrustMul: 1.06, supThrustMul: 0.94, burnMul: 0.82, heatMul: 0.90, turnMul: 1.04, rollMul: 1.04, inducedCdMul: 0.96, waveCdMul: 1.0, altDecayRelief: 0.06, radarRangeMul: 1.0, stealthMul: 1.0, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 1.5, flutterRelief: 0 },
    },
    modeB: {
      id: 'RAMJET',
      label: 'RAMJET',
      ko: '성층권 램제트',
      color: '#f43f5e',
      desc: '고고도 추력감쇠 -42% · 초음속 추력 +26% · 마하 3.4+ 요격',
      mods: { thrustMul: 1.04, supThrustMul: 1.26, burnMul: 1.15, heatMul: 1.24, turnMul: 0.94, rollMul: 0.96, inducedCdMul: 1.04, waveCdMul: 0.86, altDecayRelief: 0.42, radarRangeMul: 1.06, stealthMul: 1.0, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0 },
    },
  },
  gcap: {
    name: 'ISANKE 가변전력·센서 그리드',
    short: 'ISANKE-PWR',
    autoDesc: '교전 표적 18km 초과 BVR 시 센서·전자전 우선, 18km 이내 근접전 시 엔진 출력 우선 자동 전환',
    modeA: {
      id: 'SENSOR-EW',
      label: 'SENSOR-EW',
      ko: '광대역 센서·EW',
      color: '#a78bfa',
      desc: '레이더 탐지·락온 +15% · AESA 재밍 +20% · 연료 -10%',
      mods: { thrustMul: 0.96, supThrustMul: 0.98, burnMul: 0.90, heatMul: 0.94, turnMul: 1.0, rollMul: 1.0, inducedCdMul: 1.0, waveCdMul: 0.98, altDecayRelief: 0.08, radarRangeMul: 1.15, stealthMul: 0.94, jamMul: 1.20, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0 },
    },
    modeB: {
      id: 'POWER-CMB',
      label: 'POWER-CMB',
      ko: '고출력 전투추진',
      color: '#fb923c',
      desc: '추력 +12% · 선회 +8% · 초음속 가속 +10% (근접·에너지전)',
      mods: { thrustMul: 1.12, supThrustMul: 1.10, burnMul: 1.10, heatMul: 1.10, turnMul: 1.08, rollMul: 1.06, inducedCdMul: 0.95, waveCdMul: 0.96, altDecayRelief: 0.12, radarRangeMul: 1.0, stealthMul: 1.0, jamMul: 0.95, recoilMul: 1.0, stallBonusDeg: 1.5, flutterRelief: 0 },
    },
  },
  faxx: {
    name: '함재 가변사이클·고양력 제어',
    short: 'NAVY-ACE',
    autoDesc: '기어·플랩 전개 또는 저속·고받음각 시 함상 고양력, 마하 1.05+ 또는 애프터버너 시 해상 초음속 돌파 자동 전환',
    modeA: {
      id: 'DECK-LIFT',
      label: 'DECK-LIFT',
      ko: '함상 고양력·저속',
      color: '#38bdf8',
      desc: '실속각 +5° · 선회 +9% · 연료 -14% · 함상 접근·원서클 최적',
      mods: { thrustMul: 1.0, supThrustMul: 0.95, burnMul: 0.86, heatMul: 0.88, turnMul: 1.09, rollMul: 1.10, inducedCdMul: 0.90, waveCdMul: 1.02, altDecayRelief: 0.06, radarRangeMul: 1.04, stealthMul: 0.96, jamMul: 1.05, recoilMul: 1.0, stallBonusDeg: 5.0, flutterRelief: 0 },
    },
    modeB: {
      id: 'STRIKE-SC',
      label: 'STRIKE-SC',
      ko: '초음속 해상돌파',
      color: '#fb923c',
      desc: '추력 +16% · 조파항력 -12% · 스텔스 피탐 -12% (대양 침투)',
      mods: { thrustMul: 1.08, supThrustMul: 1.16, burnMul: 1.08, heatMul: 1.08, turnMul: 1.02, rollMul: 1.02, inducedCdMul: 0.98, waveCdMul: 0.88, altDecayRelief: 0.14, radarRangeMul: 1.06, stealthMul: 0.88, jamMul: 1.08, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0 },
    },
  },
  j36: {
    name: '3발 하이브리드 추력 변조',
    short: 'TRIJET-PWR',
    autoDesc: '마하 1.05+ 또는 애프터버너·근접 교전 시 3발 전출력 돌파, 평시 순항 시 중앙엔진 정지 2발 장항속 자동 전환',
    modeA: {
      id: 'CENTER-OFF',
      label: 'CENTER-OFF',
      ko: '2발 장거리 순항',
      color: '#34d399',
      desc: '연료소모 -32% · 열신호 -28% · 스텔스 -14% (태평양 초장거리)',
      mods: { thrustMul: 0.88, supThrustMul: 0.90, burnMul: 0.68, heatMul: 0.72, turnMul: 0.98, rollMul: 1.0, inducedCdMul: 0.95, waveCdMul: 0.96, altDecayRelief: 0.10, radarRangeMul: 1.06, stealthMul: 0.86, jamMul: 1.06, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0 },
    },
    modeB: {
      id: 'TRI-SURGE',
      label: 'TRI-SURGE',
      ko: '3발 전출력 돌파',
      color: '#f43f5e',
      desc: '추력 +16% · 초음속 +22% · 광대역 재밍 +18% (강행 돌파)',
      mods: { thrustMul: 1.16, supThrustMul: 1.22, burnMul: 1.18, heatMul: 1.18, turnMul: 1.06, rollMul: 1.04, inducedCdMul: 0.96, waveCdMul: 0.88, altDecayRelief: 0.22, radarRangeMul: 1.08, stealthMul: 1.04, jamMul: 1.18, recoilMul: 1.0, stallBonusDeg: 1.5, flutterRelief: 0 },
    },
  },
  fcas: {
    name: '전투 클라우드·옴니롤 동기화',
    short: 'CLOUD-COMBAT',
    autoDesc: '표적 18km 초과 BVR 시 전투 클라우드 은신 정찰, 18km 이내 또는 고받음각 시 옴니롤 기동 전환',
    modeA: {
      id: 'GHOST-NET',
      label: 'GHOST-NET',
      ko: '전투 클라우드 정찰',
      color: '#a78bfa',
      desc: '스텔스 피탐 -18% · 레이더 +14% · AESA 재밍 +24% (네트워크전)',
      mods: { thrustMul: 0.97, supThrustMul: 1.0, burnMul: 0.88, heatMul: 0.90, turnMul: 1.0, rollMul: 1.0, inducedCdMul: 0.98, waveCdMul: 0.94, altDecayRelief: 0.10, radarRangeMul: 1.14, stealthMul: 0.82, jamMul: 1.24, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0 },
    },
    modeB: {
      id: 'OMNI-BURST',
      label: 'OMNI-BURST',
      ko: '옴니롤 근접기동',
      color: '#fb923c',
      desc: '선회 +11% · 롤 +14% · 추력 +9% · 실속각 +3.5° (근접 교전)',
      mods: { thrustMul: 1.09, supThrustMul: 1.08, burnMul: 1.08, heatMul: 1.08, turnMul: 1.11, rollMul: 1.14, inducedCdMul: 0.91, waveCdMul: 0.98, altDecayRelief: 0.10, radarRangeMul: 1.02, stealthMul: 1.02, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 3.5, flutterRelief: 0 },
    },
  },
  pakda: {
    name: '전익 심층은신·전략 전자방어',
    short: 'GHOST-WING',
    autoDesc: '평시 침투 시 전익 심층은신 순항, 미사일 위협 또는 20km 이내 교전 시 대형 광대역 전자전 방어 자동 전환',
    modeA: {
      id: 'DEEP-CLOAK',
      label: 'DEEP-CLOAK',
      ko: '전익 심층은신',
      color: '#22d3ee',
      desc: '스텔스 피탐 -24% · 열신호 -30% · 연료 -26% (대륙 간 은밀 침투)',
      mods: { thrustMul: 0.94, supThrustMul: 0.92, burnMul: 0.74, heatMul: 0.70, turnMul: 0.96, rollMul: 0.96, inducedCdMul: 0.94, waveCdMul: 0.96, altDecayRelief: 0.12, radarRangeMul: 1.08, stealthMul: 0.76, jamMul: 1.10, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0 },
    },
    modeB: {
      id: 'EW-BARRAGE',
      label: 'EW-BARRAGE',
      ko: '대형 광대역 재밍',
      color: '#f43f5e',
      desc: 'AESA 재밍 +32% · 추력 +12% · 선회 +10% (위협 회피·방어)',
      mods: { thrustMul: 1.12, supThrustMul: 1.08, burnMul: 1.14, heatMul: 1.14, turnMul: 1.10, rollMul: 1.08, inducedCdMul: 0.92, waveCdMul: 0.96, altDecayRelief: 0.14, radarRangeMul: 1.06, stealthMul: 0.96, jamMul: 1.32, recoilMul: 1.0, stallBonusDeg: 2.0, flutterRelief: 0 },
    },
  },
  kfxx: {
    name: 'K-MUMT 유무인·람다 2D-TVC',
    short: 'K-MUMT',
    autoDesc: '받음각 10° 초과 또는 18km 이내 근접전 시 보라매 초기동 제공전환, 중장거리 순항·타격 시 은신 종심타격 자동 전환',
    modeA: {
      id: 'STRIKE-LO',
      label: 'STRIKE-LO',
      ko: '은신 종심타격',
      color: '#34d399',
      desc: '스텔스 피탐 -16% · 연료 -20% · 레이더 +12% (킬체인 은밀타격)',
      mods: { thrustMul: 0.98, supThrustMul: 1.04, burnMul: 0.80, heatMul: 0.86, turnMul: 1.0, rollMul: 1.0, inducedCdMul: 0.96, waveCdMul: 0.90, altDecayRelief: 0.10, radarRangeMul: 1.12, stealthMul: 0.84, jamMul: 1.12, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0 },
    },
    modeB: {
      id: 'BORAMAE-DF',
      label: 'BORAMAE-DF',
      ko: '초기동 제공전환',
      color: '#f59e0b',
      desc: '선회 +12% · 롤 +14% · 추력 +10% · 실속각 +4° (제공 도그파이트)',
      mods: { thrustMul: 1.10, supThrustMul: 1.08, burnMul: 1.08, heatMul: 1.08, turnMul: 1.12, rollMul: 1.14, inducedCdMul: 0.90, waveCdMul: 0.98, altDecayRelief: 0.10, radarRangeMul: 1.02, stealthMul: 1.02, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 4.0, flutterRelief: 0 },
    },
  },
  x40: {
    name: '박스윙 능동 경계층 제어',
    short: 'BOX-BLC',
    autoDesc: '받음각 10° 초과 또는 저속 선회 시 와류 고정, 마하 1.15+ 고속 시 슬립스트림 자동 전환',
    modeA: {
      id: 'VORTEX-LOCK',
      label: 'VORTEX-LOCK',
      ko: '와류고정 선회',
      color: '#22d3ee',
      desc: '유도항력 -22% · 선회 +10% · 실속각 +4.5°',
      mods: { thrustMul: 1.0, supThrustMul: 1.0, burnMul: 1.0, heatMul: 1.0, turnMul: 1.10, rollMul: 1.08, inducedCdMul: 0.78, waveCdMul: 1.02, altDecayRelief: 0.08, radarRangeMul: 1.0, stealthMul: 1.0, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 4.5, flutterRelief: 0.40 },
    },
    modeB: {
      id: 'SLIPSTREAM',
      label: 'SLIPSTREAM',
      ko: '슬립스트림 고속',
      color: '#818cf8',
      desc: '조파항력 -18% · 초음속 추력 +12% · 연료 -14%',
      mods: { thrustMul: 1.04, supThrustMul: 1.12, burnMul: 0.86, heatMul: 0.90, turnMul: 1.0, rollMul: 1.02, inducedCdMul: 0.94, waveCdMul: 0.82, altDecayRelief: 0.16, radarRangeMul: 1.05, stealthMul: 0.92, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 0, flutterRelief: 0.70 },
    },
  },
  cfa44: {
    name: '카나드-커패시터 동기화',
    short: 'CAP-SYNC',
    autoDesc: '급기동(받음각 10°+) 시 카나드 기동 우선, 안정 비행 시 EML·기총 반동억제 축전 모드',
    modeA: {
      id: 'AGILITY',
      label: 'AGILITY',
      ko: '고속 기동 우선',
      color: '#f472b6',
      desc: '롤 +16% · 피치/선회 +12% · 유도항력 -10%',
      mods: { thrustMul: 1.05, supThrustMul: 1.04, burnMul: 1.06, heatMul: 1.05, turnMul: 1.12, rollMul: 1.16, inducedCdMul: 0.90, waveCdMul: 1.0, altDecayRelief: 0.08, radarRangeMul: 1.0, stealthMul: 1.0, jamMul: 1.0, recoilMul: 1.0, stallBonusDeg: 3.0, flutterRelief: 0.30 },
    },
    modeB: {
      id: 'CAP-CHARGE',
      label: 'CAP-CHARGE',
      ko: '사격·축전 안정',
      color: '#38bdf8',
      desc: '화기 반동 -45% · 레이더 +10% · 연료 -12%',
      mods: { thrustMul: 1.0, supThrustMul: 1.04, burnMul: 0.88, heatMul: 0.92, turnMul: 1.0, rollMul: 1.0, inducedCdMul: 0.96, waveCdMul: 0.94, altDecayRelief: 0.12, radarRangeMul: 1.10, stealthMul: 0.95, jamMul: 1.08, recoilMul: 0.55, stallBonusDeg: 0, flutterRelief: 0.40 },
    },
  },
  pwmk1: {
    name: '코르디움 출력 변조 코어',
    short: 'CORDIUM',
    autoDesc: '애프터버너 또는 마하 1.25+ 가속 시 오버드라이브, 순항 시 저열 안정 출력 자동 전환',
    modeA: {
      id: 'STABLE',
      label: 'STABLE',
      ko: '저열 안정출력',
      color: '#34d399',
      desc: '열신호 -24% · 연료 -20% · 반동 -30% · 레이더 +8%',
      mods: { thrustMul: 1.0, supThrustMul: 1.0, burnMul: 0.80, heatMul: 0.76, turnMul: 1.02, rollMul: 1.02, inducedCdMul: 0.94, waveCdMul: 0.96, altDecayRelief: 0.14, radarRangeMul: 1.08, stealthMul: 0.92, jamMul: 1.08, recoilMul: 0.70, stallBonusDeg: 2.0, flutterRelief: 0.50 },
    },
    modeB: {
      id: 'OVERDRIVE',
      label: 'OVERDRIVE',
      ko: '코르디움 과출력',
      color: '#f97316',
      desc: '추력 +16% · 초음속 +18% · 선회 +10% (열신호 +22%)',
      mods: { thrustMul: 1.16, supThrustMul: 1.18, burnMul: 1.16, heatMul: 1.22, turnMul: 1.10, rollMul: 1.10, inducedCdMul: 0.92, waveCdMul: 0.90, altDecayRelief: 0.25, radarRangeMul: 1.0, stealthMul: 1.06, jamMul: 1.0, recoilMul: 0.90, stallBonusDeg: 2.5, flutterRelief: 0.65 },
    },
  },
  adfx02: {
    name: '전진익 공탄성·IEPWS 그리드',
    short: 'AERO-IEPWS',
    autoDesc: '마하 1.35+ 초음속 돌입 시 능동 공탄성 억제, 저속 전투 시 전술 전자전·기동 우선',
    modeA: {
      id: 'TACTICAL',
      label: 'TACTICAL',
      ko: '전술 EW·고받음각',
      color: '#f43f5e',
      desc: '재밍 +22% · 레이더 +10% · 선회 +10% · 반동 -35%',
      mods: { thrustMul: 1.02, supThrustMul: 1.0, burnMul: 0.95, heatMul: 0.95, turnMul: 1.10, rollMul: 1.10, inducedCdMul: 0.90, waveCdMul: 1.0, altDecayRelief: 0.08, radarRangeMul: 1.10, stealthMul: 0.96, jamMul: 1.22, recoilMul: 0.65, stallBonusDeg: 3.0, flutterRelief: 0.55 },
    },
    modeB: {
      id: 'SUPERSONIC',
      label: 'SUPERSONIC',
      ko: '능동 공탄성 억제',
      color: '#38bdf8',
      desc: '전진익 마하 1.5+ 플러터 -85% · 조파항력 -16% · 초음속 추력 +14%',
      mods: { thrustMul: 1.06, supThrustMul: 1.14, burnMul: 1.04, heatMul: 1.06, turnMul: 1.02, rollMul: 1.04, inducedCdMul: 0.96, waveCdMul: 0.84, altDecayRelief: 0.18, radarRangeMul: 1.04, stealthMul: 0.94, jamMul: 1.0, recoilMul: 0.85, stallBonusDeg: 0, flutterRelief: 0.85 },
    },
  },
  adf11f: {
    name: 'COFFIN 광학 화력 · RAW-F 코어 가변 체계',
    short: 'RAVEN',
    autoDesc: '고속·원거리 교전 시 OPT 광학 과출력, 저속·고받음각 근접전 시 CORE 초고기동 편향 자동 전환',
    modeA: {
      id: 'OPT_OVERDRIVE',
      label: 'OPT:OVERDRIVE',
      ko: '광학 화력 과출력',
      color: '#38f2ff',
      desc: 'PLSL 연사 +25% · 피해 +18% · 사거리 +15% · 초음속 추력 +16%',
      mods: { thrustMul: 1.10, supThrustMul: 1.16, burnMul: 0.88, heatMul: 0.90, turnMul: 1.08, rollMul: 1.10, inducedCdMul: 0.90, waveCdMul: 0.72, altDecayRelief: 0.30, radarRangeMul: 1.20, stealthMul: 0.82, jamMul: 1.15, recoilMul: 0.0, stallBonusDeg: 3.0, flutterRelief: 1.0, plslRateMul: 1.25, plslDmgMul: 1.18, plslRangeMul: 1.15 },
    },
    modeB: {
      id: 'CORE_HYPER',
      label: 'CORE:HYPER',
      ko: '코어 초고기동 편향',
      color: '#ff4d94',
      desc: '선회 +26% · 롤 +24% · 실속각 +9° · 유도항력 -24%',
      mods: { thrustMul: 1.12, supThrustMul: 1.02, burnMul: 0.94, heatMul: 0.94, turnMul: 1.26, rollMul: 1.24, inducedCdMul: 0.76, waveCdMul: 0.92, altDecayRelief: 0.20, radarRangeMul: 1.12, stealthMul: 0.88, jamMul: 1.12, recoilMul: 0.0, stallBonusDeg: 9.0, flutterRelief: 1.0, plslRateMul: 1.0, plslDmgMul: 1.0, plslRangeMul: 1.0 },
    },
  },
  f3_jp: {
    name: 'ISANKE-JP 해양광역 방공 · XF9 3D 추력편향 체계',
    short: 'ISANKE-JP',
    autoDesc: '원거리 해상 방공·초음속 순항 시 SEA-INTERCEPT, 근접 고받음각 교전(표적 18km 이내·받음각 10°+) 시 DOGFIGHT-TV 자동 전환',
    modeA: {
      id: 'SEA_INTERCEPT',
      label: 'SEA-INTERCEPT',
      ko: '광역 해양 방공',
      color: '#38bdf8',
      desc: '레이더 탐지 +18% · 피탐지 -16% · 초음속 순항 추력 +10% · 연료 소모 -12%',
      mods: { thrustMul: 1.05, supThrustMul: 1.10, burnMul: 0.88, heatMul: 0.88, turnMul: 1.02, rollMul: 1.04, inducedCdMul: 0.94, waveCdMul: 0.84, altDecayRelief: 0.22, radarRangeMul: 1.18, stealthMul: 0.84, jamMul: 1.12, recoilMul: 0.86, stallBonusDeg: 1.5, flutterRelief: 0.85 },
    },
    modeB: {
      id: 'DOGFIGHT_TV',
      label: 'DOGFIGHT-TV',
      ko: 'XF9 3D-TVC 근접격투',
      color: '#f43f5e',
      desc: '선회 +18% · 롤 +16% · 실속각 +6.5° · 유도항력 -16% · 가속 추력 +10%',
      mods: { thrustMul: 1.10, supThrustMul: 1.04, burnMul: 1.02, heatMul: 1.04, turnMul: 1.18, rollMul: 1.16, inducedCdMul: 0.84, waveCdMul: 0.96, altDecayRelief: 0.14, radarRangeMul: 1.04, stealthMul: 0.94, jamMul: 1.06, recoilMul: 0.82, stallBonusDeg: 6.5, flutterRelief: 0.85 },
    },
  },
};

function getGen6TraitSpec(acKey) {
  return GEN6_TRAIT_SPEC[acKey] || null;
}

function evalGen6Trait(acKey, state) {
  const spec = GEN6_TRAIT_SPEC[acKey];
  if (!spec) return null;
  const ov = (state && state.override) || 'AUTO';
  const M = (state && state.mach) || 0;
  const altM = (state && state.altM) || 0;
  const aoaDeg = Math.abs((state && state.aoaDeg) || 0);
  const ab = !!(state && state.ab);
  const thr = (state && typeof state.thr === 'number') ? state.thr : 0.7;
  const tgtDistM = (state && typeof state.tgtDistM === 'number') ? state.tgtDistM : 999999;
  const gear = !!(state && state.gear);
  const flapDeploy = (state && typeof state.flapDeploy === 'number') ? state.flapDeploy : 0;
  const mslThreat = !!(state && state.mslThreat);

  let pick = 'A';
  if (ov === 'A') pick = 'A';
  else if (ov === 'B') pick = 'B';
  else {
    switch (acKey) {
      case 'f47':
        pick = (M >= 1.05 || ab || thr > 0.92) ? 'B' : 'A';
        break;
      case 'faxx':
        pick = (gear || flapDeploy >= 0.35 || aoaDeg >= 12 || M < 0.78) ? 'A' : ((M >= 1.05 || ab || thr > 0.92) ? 'B' : 'A');
        break;
      case 'j50':
        pick = (aoaDeg >= 11 || M < 0.90) ? 'A' : 'B';
        break;
      case 'j36':
        pick = (M >= 1.05 || ab || thr > 0.92 || tgtDistM <= 20000) ? 'B' : 'A';
        break;
      case 'pakdp':
        pick = (M >= 1.75 || altM >= 12000) ? 'B' : 'A';
        break;
      case 'pakda':
        pick = (mslThreat || tgtDistM <= 20000 || ab) ? 'B' : 'A';
        break;
      case 'gcap':
        pick = (tgtDistM <= 18000 || ab) ? 'B' : 'A';
        break;
      case 'fcas':
        pick = (tgtDistM <= 18000 || aoaDeg >= 11 || ab) ? 'B' : 'A';
        break;
      case 'kfxx':
        pick = (aoaDeg >= 10 || tgtDistM <= 18000) ? 'B' : 'A';
        break;
      case 'f3_jp':
        pick = (aoaDeg >= 10 || tgtDistM <= 18000) ? 'B' : 'A';
        break;
      case 'x40':
        pick = (aoaDeg >= 10 || M < 1.15) ? 'A' : 'B';
        break;
      case 'cfa44':
        pick = (aoaDeg >= 10 || M < 0.85) ? 'A' : 'B';
        break;
      case 'pwmk1':
        pick = (ab || M >= 1.25 || thr > 0.94) ? 'B' : 'A';
        break;
      case 'adfx02':
        pick = (M >= 1.35) ? 'B' : 'A';
        break;
      case 'adf11f':
        pick = (aoaDeg >= 12 || M < 0.88) ? 'B' : 'A';
        break;
    }
  }
  const active = pick === 'B' ? spec.modeB : spec.modeA;
  return {
    spec,
    pick,
    override: ov,
    isAuto: ov === 'AUTO',
    modeId: active.id,
    label: active.label,
    ko: active.ko,
    color: active.color,
    desc: active.desc,
    mods: active.mods,
  };
}

AIRCRAFT.harrier_gr3 = {
  key: 'harrier_gr3',
  name: 'Harrier GR.3',
  desc: '영국 3세대 수직이착륙 VIFF 공격기 / 페가수스 4노즐·ADEN 30mm 쌍발·로켓/폭탄',
  emptyLb: 13535, fuelLb: 5060,
  wetN: 21500 * LBF, dryN: 21500 * LBF,
  stovlMaxN: 21800 * LBF,
  burnDry: (0.76 * 21500 / 3600) * 0.78, abMul: 1.0, noAb: true,
  S: 18.68, cd0: 0.0245, k: 0.114,
  clA: 0.082 * R2D, aStall: 21 * D2R, clMax: 1.56, maxAoA: 28 * D2R, fcsAoA: 25 * D2R,
  pr: 55 * D2R, rr: 162 * D2R, yr: 34 * D2R,
  fcsG: 7.5, structG: 10.0, hp: 148, gearH: 1.85,
  gun: 260, gunName: 'ADEN 30mm x2', gunRate: 40, gunDmg: 22, rwrDeg: 2.2,
  noRadar: true, hasIrst: false, hasTgp: false,
  hasViff: true,
  viffMode: 'COMBAT_VIFF',
  viffMaxKt: null,
  viffBrakeAngle: 98,
  viffAngles: [0, 45, 82, 98],
  viffRate: 52,
  ammoNames: { aim9: 'AIM-9G/L' },
  loadouts: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, rockets: 36, rocketKind: 'hydra70', bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45] },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.30, 0.30] },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, rockets: 36, rocketKind: 'hydra70', bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.30, 0.30] },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.45, 0.45], rockets: 36, rocketKind: 'hydra70' },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.45, 0.45], rockets: 36, rocketKind: 'hydra70' },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.30, 0.30], rockets: 36, rocketKind: 'hydra70' },
  ],
};

AIRCRAFT.harrier_na = {
  key: 'harrier_na',
  name: 'Harrier II (NA)',
  desc: '4세대 야간정밀 VIFF 공격기 / F402-RR-408·FLIR/TGP·GAU-12 25mm·AGM-65·GBU-32',
  emptyLb: 14865, fuelLb: 7759,
  wetN: 23800 * LBF, dryN: 23800 * LBF,
  stovlMaxN: 24200 * LBF,
  burnDry: (0.74 * 23800 / 3600) * 0.78, abMul: 1.0, noAb: true,
  S: 22.61, cd0: 0.0230, k: 0.102,
  clA: 0.085 * R2D, aStall: 23 * D2R, clMax: 1.66, maxAoA: 31 * D2R, fcsAoA: 27 * D2R,
  pr: 58 * D2R, rr: 166 * D2R, yr: 36 * D2R,
  fcsG: 8.0, structG: 10.8, hp: 158, gearH: 1.90,
  gun: 300, gunName: 'GAU-12/U 25mm', gunRate: 60, gunDmg: 16, rwrDeg: 1.6,
  noRadar: true, hasIrst: true, hasTgp: true, tgpName: 'AN/AAQ-28 LITENING + 기수 FLIR',
  hasViff: true,
  viffMode: 'COMBAT_VIFF',
  viffMaxKt: null,
  viffBrakeAngle: 98,
  viffAngles: [0, 45, 82, 98],
  viffRate: 56,
  ammoNames: { aim9: 'AIM-9M' },
  loadouts: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 4, gbu32: 2 },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70', agm: 2, gbu32: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 4, gbu32: 2 },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, sdb: 8, agm: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 4, gbu32: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 4, sdb: 8 },
  ],
};

AIRCRAFT.harrier2p = {
  key: 'harrier2p',
  name: 'Harrier II Plus',
  desc: '4.5세대 레이더 VIFF 공격기 / AN/APG-65·AIM-120 AMRAAM·GAU-12 25mm·전천후 정밀타격',
  emptyLb: 15190, fuelLb: 7759,
  wetN: 23800 * LBF, dryN: 23800 * LBF,
  stovlMaxN: 24200 * LBF,
  burnDry: (0.74 * 23800 / 3600) * 0.78, abMul: 1.0, noAb: true,
  S: 22.61, cd0: 0.0235, k: 0.104,
  clA: 0.085 * R2D, aStall: 23 * D2R, clMax: 1.66, maxAoA: 31 * D2R, fcsAoA: 27 * D2R,
  pr: 58 * D2R, rr: 165 * D2R, yr: 36 * D2R,
  fcsG: 8.0, structG: 10.8, hp: 162, gearH: 1.90,
  gun: 300, gunName: 'GAU-12/U 25mm', gunRate: 60, gunDmg: 16, rwrDeg: 1.5,
  maxStt: 2, sttPeriphery: 3.6, twsPenalty: 0.55,
  hasIrst: true, hasTgp: true, tgpName: 'AN/AAQ-28 LITENING + 기수 FLIR',
  hasViff: true,
  viffMode: 'COMBAT_VIFF',
  viffMaxKt: null,
  viffBrakeAngle: 98,
  viffAngles: [0, 45, 82, 98],
  viffRate: 56,
  ammoNames: { aim9: 'AIM-9X', aim120: 'AIM-120C' },
  loadouts: [
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0 },
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, agm: 2, gbu32: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, agm: 4, gbu32: 2 },
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, sdb: 8, agm: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 2, agm: 2 },
    { aim9: 2, aim9Type: 'aim9', aim120: 2, aim120Type: 'aim120', aim7: 0, ashm: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, agm: 2, gbu32: 2 },
  ],
};

if (typeof SPEED_AGILITY_PROFILE !== 'undefined') {
  SPEED_AGILITY_PROFILE.harrier_gr3 = { band: 'LOW', label: '저속·전속도 VIFF 원서클 특화', optKt: 300, bandHalfKt: 90, peakMul: 1.24, lowFloor: 1.00, highFloor: 0.74, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.harrier_na  = { band: 'LOW', label: '복합재익·전속도 VIFF 특화', optKt: 315, bandHalfKt: 92, peakMul: 1.26, lowFloor: 1.02, highFloor: 0.76, dragRelief: 0.18 };
  SPEED_AGILITY_PROFILE.harrier2p   = { band: 'LOW', label: 'APG-65·전속도 VIFF 다목적', optKt: 320, bandHalfKt: 92, peakMul: 1.26, lowFloor: 1.02, highFloor: 0.77, dragRelief: 0.18 };
}

if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
  THROTTLE_AIRBRAKE_PROFILE.harrier_gr3 = { thrUp: 0.74, thrDn: 0.78, sbIn: 1.70, sbOut: 2.75, desc: '페가수스 Mk.103 4노즐 직결 응답(98° 전방 역추력 VIFF 급제동)' };
  THROTTLE_AIRBRAKE_PROFILE.harrier_na  = { thrUp: 0.78, thrDn: 0.82, sbIn: 1.75, sbOut: 2.85, desc: 'F402-RR-408 고추력 4노즐(98° 전방 역추력 VIFF 급제동)' };
  THROTTLE_AIRBRAKE_PROFILE.harrier2p   = { thrUp: 0.78, thrDn: 0.82, sbIn: 1.75, sbOut: 2.85, desc: 'F402-RR-408 고추력 4노즐(98° 전방 역추력 VIFF 급제동)' };
}

if (typeof RADAR_PROFILE !== 'undefined') {
  RADAR_PROFILE.harrier_gr3 = { gen: 'NONE', radar: 'NO RADAR',           detRangeM: 0,     lockRangeM: 0,     fovDeg: 0,  lookDownMul: 1.00, stealthDetMul: 1.00, lpi: false, noTws: true,  notchGateMs: 48, notchBlockT: 3.0 };
  RADAR_PROFILE.harrier_na  = { gen: 'NONE', radar: 'NO RADAR',           detRangeM: 0,     lockRangeM: 0,     fovDeg: 0,  lookDownMul: 1.00, stealthDetMul: 1.00, lpi: false, noTws: true,  notchGateMs: 48, notchBlockT: 3.0 };
  RADAR_PROFILE.harrier2p   = { gen: 'PD',   radar: 'AN/APG-65 PD',       detRangeM: 96000, lockRangeM: 72000, fovDeg: 62, lookDownMul: 0.90, stealthDetMul: 1.04, lpi: false, noTws: false, notchGateMs: 28, notchBlockT: 2.0 };
}

const SIGNATURE_MANEUVER_SPECS = {
  SIG_COBRA: {
    id: 'SIG_COBRA',
    name: '푸가초프 코브라 · 쿨비트',
    shortName: '코브라 기동',
    badge: 'COBRA / KULBIT',
    color: '#ff965a',
    theory: '받음각 제한(FCS/TVC)을 해제하고 220~320kt에서 기수를 60°~110°까지 급격히 세워 공력 에어브레이크로 초단시간 급감속, 후방 추격기를 앞질러 보내는(오버슈트) 동구권·전진익 특화 초고기동입니다.',
    controls: '[X] TVC 활성 또는 [V] FCS 해제 → 220~330kt에서 [S] 풀 피치업 → 급감속 후 [W] 수평 회복',
    aircraft: ['su27', 'su33', 'su35', 'su47', 'su57', 'j16', 'j16d', 'j15', 'j15t', 'j20', 'adfx02', 'j35j'],
    setupAlt: 2400,
    setupSpdKt: 280,
    droneMode: 'PURSUER_OVERSHOOT',
    steps: [
      {
        title: '1/3 코브라 진입 대역 정렬',
        goal: '고도 1,400~3,500m · 속도 200~340kt 유지 및 TVC(X) 또는 FCS 해제(V) 준비 (1.5초)',
        tip: '진입 속도가 너무 빠르면 구조 G 한계에 걸리고, 너무 느리면 실속합니다. 260kt 전후에서 [X] 또는 [V]를 준비하세요.',
      },
      {
        title: '2/3 고받음각 급피치업 · 공중 급제동',
        goal: '받음각 55° 이상 도달 및 진입 대비 65kt 이상 급감속 달성',
        tip: '진입 대역에서 스로틀을 줄이고 [S] 키를 강하게 당겨 기수를 수직 가까이 세우면 순식간에 감속됩니다!',
      },
      {
        title: '3/3 기수 회복 및 오버슈트 추격기 조준',
        goal: '받음각 22° 이내로 안정 회복하며 앞질러 간 표적기를 기수 전방 22° 이내 포착',
        tip: '추격기가 눈앞을 지나칠 때 [W]로 기수를 눕히고 애프터버너를 점화해 후미를 조준하세요!',
      },
    ],
  },
  SIG_JTURN: {
    id: 'SIG_JTURN',
    name: 'J-턴 (허브스트 초근접 반전)',
    shortName: 'J-턴 (허브스트)',
    badge: 'J-TURN / HERBST',
    color: '#6ef5c8',
    theory: '추력편향(TVC)을 활용해 35°+ 고받음각으로 기수를 세운 뒤, 최소 반경에서 요·롤 복합 회전으로 기수 방향을 165° 이상 단번에 뒤집고 즉시 가속 이탈하는 5~6세대 추력편향 기동입니다.',
    controls: '[X] TVC 활성 → [S] 35°+ 피치업 → [Q/E] 러더 + [A/D] 롤 동시 입력 165° 반전 → 애프터버너 가속',
    aircraft: ['f22', 'f47', 'faxx', 'j50', 'gcap', 'kfxx', 'f3_jp', 'x2_jp', 'su75', 'x40', 'cfa44', 'pwmk1'],
    setupAlt: 2600,
    setupSpdKt: 310,
    droneMode: 'HEADON_REVERSAL',
    steps: [
      {
        title: '1/3 TVC 전투 준비 및 감속 진입',
        goal: 'TVC 활성(또는 FCS 해제) 상태로 210~370kt 진입 대역 확보 (1.2초)',
        tip: '[X] 키로 추력편향(TVC)을 켜고 속도를 280~330kt에 맞추세요.',
      },
      {
        title: '2/3 고받음각 최소반경 165° 반전',
        goal: '받음각 32° 이상 유지 구간 포함 누적 기수 선회 165° 이상 달성',
        tip: '[S]로 기수를 세운 뒤 [Q/E] 러더와 [A/D] 롤을 조합해 제자리에서 기수를 180° 돌리세요!',
      },
      {
        title: '3/3 애프터버너 가속 및 표적 포착',
        goal: '속도 250kt 이상 회복하며 선회 완료 후 표적기를 기수 전방 28° 이내 포착',
        tip: '반전 직후 [Shift] 풀 애프터버너로 에너지를 회복하며 정면 표적을 잡으세요.',
      },
    ],
  },
  SIG_VIFF: {
    id: 'SIG_VIFF',
    name: 'VIFF 공중 급감속 · 추격기 반전',
    shortName: 'VIFF 급감속 반전',
    badge: 'COMBAT VIFF 98°',
    color: '#55d8ff',
    theory: '해리어 전용 페가수스 4노즐을 비행 중 82° 또는 98° 전방 역추력 각도로 꺾어, 공중에서 수 초 만에 급감속·급선회를 유도해 후방 추격기를 강제 오버슈트시키는 실전 VIFF 기동입니다.',
    controls: '240kt+ 순항 중 [X] 노즐 82°/98° 전개 → 급감속·오버슈트 유도 → [X] 0° 복귀 후 후미 포착',
    aircraft: ['harrier_gr3', 'harrier_na', 'harrier2p'],
    setupAlt: 2000,
    setupSpdKt: 310,
    droneMode: 'PURSUER_OVERSHOOT',
    steps: [
      {
        title: '1/3 고속 순항 진입 (노즐 0°)',
        goal: '노즐 0° 상태에서 속도 240kt 이상 유지 (1.2초)',
        tip: '후방에서 표적기가 접근 중입니다. 노즐 0°로 260~320kt 속도를 유지하세요.',
      },
      {
        title: '2/3 VIFF 82°/98° 전개 · 공중 역추력 급감속',
        goal: '[X] 키로 노즐 80° 이상 전개 후 80kt 이상 급감속 달성',
        tip: '[X] 키를 눌러 82° 또는 98° 전방 역추력 브레이킹을 전개하고 스로틀을 올리면 폭발적으로 감속합니다!',
      },
      {
        title: '3/3 노즐 0° 복귀 및 오버슈트 표적 추격',
        goal: '노즐을 0° 순항으로 복귀하고 앞질러 간 표적기를 기수 전방 24° 이내 포착',
        tip: '추격기가 앞을 지나치는 순간 [X]로 노즐을 0°로 돌려 가속하며 후미를 물고 늘어지세요!',
      },
    ],
  },
  SIG_PIROUETTE: {
    id: 'SIG_PIROUETTE',
    name: '고받음각 피루엣 (Pirouette)',
    shortName: '고받음각 피루엣',
    badge: 'HIGH-AOA PIROUETTE',
    color: '#a78bfa',
    theory: 'F/A-18·KF-21·F-35·MiG-29의 탁월한 저속 고받음각 제어력을 이용해 22°+ 받음각에서 러더와 롤을 동시 입력, 속도 축을 중심으로 수직면에서 145° 이상 기수를 회전시키는 근접 기동입니다.',
    controls: '285kt 이하 진입 → [S] 받음각 22°+ 유지 + [Q/E] 러더 & [A/D] 롤 동시 회전 145°+',
    aircraft: ['f18', 'ea18g', 'mig29smt', 'mig29kr', 'kf21', 'kf21_b2', 'kf21_b3', 'f35b', 'f35c', 'f35c_nuke', 'f35a_eur', 'f35a_jp', 'f35b_jp'],
    setupAlt: 2200,
    setupSpdKt: 260,
    droneMode: 'SLOW_ONE_CIRCLE',
    steps: [
      {
        title: '1/3 저속 원서클 진입 대역 확보',
        goal: '속도 175~295kt 저속 근접전 진입 대역 유지 (1.2초)',
        tip: '에어브레이크([B])로 속도를 240kt 전후까지 낮춰 고받음각 선회를 준비하세요.',
      },
      {
        title: '2/3 고받음각 22°+ 피루엣 145° 회전',
        goal: '받음각 20° 이상 유지하며 롤·러더 복합으로 기수 방위 145° 이상 회전',
        tip: '[S]로 기수를 당긴 상태에서 [A/D]와 [Q/E]를 동시에 써서 좁은 반경으로 기수를 휘두르세요!',
      },
      {
        title: '3/3 원서클 교차 표적기 기수 정렬',
        goal: '피루엣 종료 후 근접 표적기를 기수 전방 24° 이내 포착 (1.0초)',
        tip: '회전 끝자락에 기수를 표적기에 맞추고 스로틀을 열어 에너지를 유지하세요.',
      },
    ],
  },
  SIG_DELTA_SNAP: {
    id: 'SIG_DELTA_SNAP',
    name: '델타 순간선회 스냅턴 · 에너지 언로드',
    shortName: '델타 스냅턴',
    badge: 'DELTA SNAP-TURN',
    color: '#38bdf8',
    theory: '델타익·카나드 델타익의 폭발적인 순간선회율(ITR)로 7G+ 급선회를 가해 순식간에 기수를 120° 전환한 뒤, 유도항력 손실을 막기 위해 1G 언로드로 재가속하는 델타익 정석 전술입니다.',
    controls: '340kt+ 진입 → [S] 6.8G+ 급선회 120° 전환 → 기수 수평 1G 언로드(+65kt 재가속)',
    aircraft: ['mirage3', 'm2000', 'rafale', 'rafale_f5', 'fcas', 'ef2000', 'j10a', 'j10c', 'mig21', 'j7e', 'a4m', 'ja37', 'gripen_c', 'gripen_e'],
    setupAlt: 2500,
    setupSpdKt: 410,
    droneMode: 'CROSSING_SNAP',
    steps: [
      {
        title: '1/3 고속 스냅턴 진입 속도 확보',
        goal: '속도 340kt 이상 고속 진입 상태 유지 (1.2초)',
        tip: '델타익은 순간선회 시 에너지가 빠르게 빠지므로 380~440kt로 충분히 가속해 진입하세요.',
      },
      {
        title: '2/3 6.8G+ 폭발적 순간선회 120° 전환',
        goal: '순간 6.5G 이상 도달 포함 누적 선회각 120° 이상 달성',
        tip: '롤로 선회면을 잡고 [S]를 강하게 당겨 델타익 특유의 폭발적 선회율로 기수를 꺾으세요!',
      },
      {
        title: '3/3 1G 언로드 에너지 회복 및 표적 정렬',
        goal: '2G 이하로 언로드해 320kt 이상 재가속하며 표적기 전방 30° 포착',
        tip: '기수를 돌린 직후 조종간을 풀어(1G 언로드) 애프터버너로 빠르게 속도를 되찾으세요!',
      },
    ],
  },
  SIG_TWO_CIRCLE: {
    id: 'SIG_TWO_CIRCLE',
    name: '코너스피드 지속선회 (Two-Circle)',
    shortName: '지속선회 투서클',
    badge: 'MAX-RATE 2-CIRCLE',
    color: '#4ade80',
    theory: 'F-16·F-15·KF-5E·FA-50의 강점인 높은 추중비와 낮은 유도항력을 살려 340~465kt 코너스피드 대역에서 6G+ 최대 지속선회율(STR)을 유지하며 180° 선회로 적기를 압도하는 투서클 정석입니다.',
    controls: '340~465kt 코너스피드 유지 + [Shift] 풀추력 6.0G+ 180° 지속선회(속도 손실 최소화)',
    aircraft: ['f16', 'f16v', 'kf16u', 'f2a', 'f15', 'f15e', 'f15ex', 'f15k', 'f15k_upg', 'f15j', 'f15jsi', 'kf5e', 'fa50', 'f8e'],
    setupAlt: 2600,
    setupSpdKt: 400,
    droneMode: 'RATE_FIGHT_ORBIT',
    steps: [
      {
        title: '1/3 코너스피드 대역 정렬',
        goal: '속도 330~470kt 코너스피드 유지 (1.2초)',
        tip: '지속선회율이 가장 높은 380~430kt 구간에 속도를 맞추세요.',
      },
      {
        title: '2/3 에너지 보존 180° 지속선회',
        goal: '속도 290kt 이상을 유지하면서 5.8G+ 선회로 180° 회전 완수',
        tip: '너무 세게 당겨 실속시키지 말고 6~8G 사이를 유지해 속도가 300kt 아래로 떨어지지 않게 선회하세요!',
      },
      {
        title: '3/3 투서클 우위 선점 및 후미 포착',
        goal: '선회 완료 후 표적기를 기수 전방 24° 이내 포착 유지 (1.0초)',
        tip: '지속선회율 우위로 자연스럽게 표적기 후미로 파고들어 조준을 유지하세요.',
      },
    ],
  },
  SIG_ZOOM_CLIMB: {
    id: 'SIG_ZOOM_CLIMB',
    name: '성층권 줌클라임 초음속 요격',
    shortName: '성층권 줌클라임',
    badge: 'STRATO ZOOM-CLIMB',
    color: '#f43f5e',
    theory: 'MiG-31·PAK-DP·F-4E·가변익 타격/폭격기의 강력한 직진 가속력으로 저·중고도에서 마하 1.2+ 운동에너지를 축적한 뒤, 25°+ 급상승으로 단숨에 고도 2,000m 이상을 치고 올라가는 요격·이탈 기동입니다.',
    controls: '[Shift] 풀 애프터버너 M1.15+ 가속 → [S] 피치 +24° 이상 줌클라임(+1,800m 상승) → 고고도 수평 정렬',
    aircraft: ['mig31', 'mig31k', 'pakdp', 'pakda', 'j36', 'f4e', 'f4ej_kai', 'f14d', 'su17m4', 'su34', 'tu22', 'b1b', 'bm335', 'su24', 'tornado_ids', 'tornado_gr4', 'tornado_ecr', 'jh7a', 'jh7a2', 'h6k', 'h20'],
    setupAlt: 3200,
    setupSpdKt: 580,
    droneMode: 'HIGH_ALT_INTRUDER',
    steps: [
      {
        title: '1/3 초음속 운동에너지 축적',
        goal: '애프터버너 가속으로 마하 1.15 이상 도달',
        tip: '수평 비행으로 애프터버너를 전개해 마하 1.15 이상까지 가속하세요(가변익은 자동 최대 후퇴).',
      },
      {
        title: '2/3 +24° 급상승 줌클라임',
        goal: '피치각 +22° 이상 급상승으로 진입 고도 대비 +1,800m 이상 상승',
        tip: '축적한 초음속 에너지를 고도로 바꾸며 기수를 25°~40°로 세워 단숨에 성층권으로 치솟으세요!',
      },
      {
        title: '3/3 고고도 침입기 정면 요격 정렬',
        goal: '고도 4,800m 이상 유지하며 고고도 표적기를 기수 전방 24° 이내 포착',
        tip: '목표 고도에서 기수를 수평으로 눕히고 고고도 침입 표적기를 레이더/시야 정면에 포착하세요.',
      },
    ],
  },
  SIG_POPUP_GROUND: {
    id: 'SIG_POPUP_GROUND',
    name: '초저공 지면효과 침투 · 팝업 타격',
    shortName: '저고도 팝업 타격',
    badge: 'LOW-ALT POP-UP',
    color: '#facc15',
    theory: 'A-10C·Su-25SM3·AC-130J 같은 저속 직선익 공격기가 레이더 음영·지면효과 구간(120m AGL 이하)으로 은밀히 접근한 뒤, 목표 전방에서 20°+ 급상승 팝업(500m+) 후 급강하 정렬·이탈하는 실전 CAS 전술입니다.',
    controls: '120m AGL 이하 초저공 침투 → [S] +18° 팝업(고도 480m+) → 목표축 정렬·강하 이탈',
    aircraft: ['a10', 'su25sm3', 'ac130', 'a7d', 'a6e', 'yak38m', 'jaguar', 'super_etendard', 'q5e', 'f1_jp'],
    setupAlt: 130,
    setupSpdKt: 210,
    droneMode: 'LOW_CAS_MARKER',
    steps: [
      {
        title: '1/3 초저공 지면효과 침투',
        goal: '지표 고도 130m AGL 이하 유지하며 1.8초간 안정 비행',
        tip: '지형에 바짝 붙어 60~120m AGL을 유지하면 직선익 지면효과 양력 보너스가 발동합니다.',
      },
      {
        title: '2/3 팝업 급상승 (Pop-Up)',
        goal: '피치 +16° 이상 상승으로 고도 460m AGL 이상 확보',
        tip: '공격 지점 전방에서 기수를 20°~30°로 세워 표적 시야를 확보하는 팝업 기동을 수행하세요!',
      },
      {
        title: '3/3 목표축 하향 정렬 및 타격 진입',
        goal: '목표축(표적 마커)을 기수 전방 26° 이내로 포착하며 강하 정렬 완료',
        tip: '팝업 정점에서 롤·피치로 기수를 표적 방향으로 돌려 깔끔한 공대지 공격 축선을 잡으세요.',
      },
    ],
  },
};

const SIGNATURE_MANEUVER_ORDER = [
  'SIG_COBRA',
  'SIG_JTURN',
  'SIG_VIFF',
  'SIG_PIROUETTE',
  'SIG_DELTA_SNAP',
  'SIG_TWO_CIRCLE',
  'SIG_ZOOM_CLIMB',
  'SIG_POPUP_GROUND',
];

function getSignatureManeuverForAc(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (!k) return null;
  for (const id of SIGNATURE_MANEUVER_ORDER) {
    const sp = SIGNATURE_MANEUVER_SPECS[id];
    if (sp && sp.aircraft.includes(k)) return sp;
  }
  return null;
}

function buildSignatureTrainingCourse(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  const spec = getSignatureManeuverForAc(k);
  const ac = AIRCRAFT[k];
  if (!spec || !ac) return null;
  return {
    key: 'SIG_' + k,
    sigId: spec.id,
    sigSpec: spec,
    acKey: k,
    isBfmCourse: true,
    isSignatureCourse: true,
    title: `${ac.name} · ${spec.name}`,
    shortTitle: `${spec.shortName} (${ac.name})`,
    badge: spec.badge,
    color: spec.color,
    sub: spec.theory,
    controls: spec.controls,
    unlockCheck: () => true,
    steps: spec.steps.map((st, idx) => ({
      idx,
      title: st.title,
      goal: st.goal,
      tip: st.tip,
      desc: `${st.goal}${st.tip ? ' · ' + st.tip : ''}`,
    })),
  };
}

AIRCRAFT.a7d = {
  key: 'a7d',
  name: 'A-7D Corsair II',
  desc: '미국 3세대 공군 아음속 공격기 / TF41 터보팬·M61A1 20mm·대량 폭탄/매버릭',
  emptyLb: 19733, fuelLb: 10200,
  wetN: 14500 * LBF, dryN: 14500 * LBF,
  burnDry: (0.64 * 14500 / 3600) * 0.72, abMul: 1.0, noAb: true,
  S: 34.8, cd0: 0.0228, k: 0.095,
  clA: 0.084 * R2D, aStall: 21 * D2R, clMax: 1.56, maxAoA: 26 * D2R, fcsAoA: 22 * D2R,
  pr: 46 * D2R, rr: 145 * D2R, yr: 30 * D2R,
  fcsG: 7.0, structG: 9.5, hp: 162, gearH: 1.95,
  gun: 1030, gunName: 'M61A1 20mm', gunRate: 100, gunDmg: 10, rwrDeg: 2.2,
  hasIrst: false, hasTgp: false,
  ammoNames: { aim9: 'AIM-9M' },
  loadouts: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2], rockets: 38, rocketKind: 'hydra70' },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 4, bomb: 'mk84', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'cbu87', bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2], agm: 4 },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], rockets: 38, rocketKind: 'hydra70' },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 4, bomb: 'mk84', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2], agm: 4 },
  ],
};

AIRCRAFT.f15e = {
  key: 'f15e',
  name: 'F-15E Strike Eagle',
  desc: '미국 4.5세대 쌍발 전폭기 / F100-PW-229·APG-82 AESA·Sniper TGP·대량 JDAM/SDB/JASSM',
  emptyLb: 31700, fuelLb: 23000,
  wetN: 58200 * LBF, dryN: 35600 * LBF,
  burnDry: (0.76 * 35600 / 3600) * 0.78, abMul: 3.1,
  S: 56.5, cd0: 0.0196, k: 0.094,
  clA: 0.088 * R2D, aStall: 25 * D2R, clMax: 1.72, maxAoA: 33 * D2R, fcsAoA: 29 * D2R,
  pr: 58 * D2R, rr: 162 * D2R, yr: 34 * D2R,
  fcsG: 9.0, structG: 12.2, hp: 186, gearH: 2.05,
  gun: 500, gunName: 'M61A1 20mm', gunRate: 100, gunDmg: 11, rwrDeg: 1.3,
  maxStt: 4, sttPeriphery: 3.0, twsPenalty: 0.38,
  hasIrst: false, hasTgp: true, tgpName: 'AN/AAQ-33 Sniper XR 타게팅포드',
  maws: { range: 8200 },
  loadouts: [
    { aim9: 2, aim120: 4, aim7: 0, gbu32: 6, sdb: 8 },
    { aim9: 2, aim120: 4, aim7: 0, jassm: 2, aargm: 2, gbu32: 4 },
    { aim9: 2, aim120: 6, aim7: 0, sdb: 8 },
  ],
  loadouts2: [
    { aim9: 2, aim120: 4, aim7: 0, gbu31: 4, sdb: 8 },
    { aim9: 2, aim120: 4, aim7: 0, jassm: 2, bomb: 'cbu105', bombs: 4, bombArms: [0.45, 0.45, 0.25, 0.25] },
  ],
  loadouts3: [
    { aim9: 2, aim120: 4, aim7: 0, jassm: 2, aargm: 2, gbu32: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim120: 4, aim7: 0, gbu32: 6, sdb: 8, aargm: 2 },
  ],
};

AIRCRAFT.f8e = {
  key: 'f8e',
  name: 'F-8E Crusader',
  desc: '미국 3세대 함재 전투기 / J57-P-20A·Colt Mk 12 20mm 4문·"최후의 건파이터"',
  emptyLb: 17541, fuelLb: 9100,
  wetN: 18000 * LBF, dryN: 10700 * LBF,
  burnDry: (0.86 * 10700 / 3600) * 0.78, abMul: 2.9,
  S: 34.8, cd0: 0.0195, k: 0.102,
  clA: 0.086 * R2D, aStall: 22 * D2R, clMax: 1.58, maxAoA: 28 * D2R, fcsAoA: 24 * D2R,
  pr: 58 * D2R, rr: 178 * D2R, yr: 34 * D2R,
  fcsG: 7.5, structG: 10.5, hp: 146, gearH: 1.92,
  gun: 576, gunName: 'Colt Mk 12 20mm x4', gunRate: 66, gunDmg: 12, rwrDeg: 2.3,
  hasIrst: false, hasTgp: false,
  ammoNames: { aim9: 'AIM-9M' },
  loadouts: [
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0 },
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70' },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], rockets: 19, rocketKind: 'hydra70' },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.5, 0.5] },
  ],
  loadouts4: [
    { aim9: 4, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
};

AIRCRAFT.f14d = {
  key: 'f14d',
  name: 'F-14D Super Tomcat',
  desc: '미국 4세대 함재 가변익 요격기 / F110-GE-400·APG-71·AIM-54C Phoenix 155km 함대방공',
  emptyLb: 43735, fuelLb: 16200,
  wetN: 54000 * LBF, dryN: 32600 * LBF,
  burnDry: (0.74 * 32600 / 3600) * 0.78, abMul: 3.1,
  S: 52.5, cd0: 0.0186, k: 0.088,
  clA: 0.090 * R2D, aStall: 25 * D2R, clMax: 1.76, maxAoA: 34 * D2R, fcsAoA: 29 * D2R,
  pr: 58 * D2R, rr: 158 * D2R, yr: 34 * D2R,
  fcsG: 7.5, structG: 10.8, hp: 184, gearH: 2.15,
  gun: 675, gunName: 'M61A1 20mm', gunRate: 100, gunDmg: 11, rwrDeg: 1.5,
  maxStt: 6, sttPeriphery: 3.5, twsPenalty: 0.36,
  hasIrst: true, hasTgp: true, tgpName: 'AN/AAQ-14 LANTIRN 타게팅포드',
  swing: { min: 20, max: 68, rate: 8.5, presets: [20, 45, 68], cd0Max: 0.0145, clAMax: 0.056 * R2D, aStallMax: 16 * D2R, clMaxMax: 1.08, maxAoAMax: 20 * D2R, rollMul: 1.32, autoMachMin: 0.50, autoMachMax: 1.10 },
  loadouts: [
    { aim9: 2, aim120: 4, aim120Type: 'aim54', aim7: 2 },
    { aim9: 2, aim120: 6, aim120Type: 'aim54', aim7: 0 },
    { aim9: 2, aim120: 2, aim120Type: 'aim54', aim7: 2, gbu32: 4 },
  ],
  loadouts2: [
    { aim9: 2, aim120: 2, aim120Type: 'aim54', aim7: 0, gbu32: 4 },
    { aim9: 2, aim120: 2, aim120Type: 'aim54', aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.4, 0.4, 0.2, 0.2] },
  ],
  loadouts3: [
    { aim9: 2, aim120: 4, aim120Type: 'aim54', aim7: 0, gbu32: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim120: 4, aim120Type: 'aim54', aim7: 2, gbu32: 2 },
  ],
};

AIRCRAFT.a4m = {
  key: 'a4m',
  name: 'A-4M Skyhawk',
  desc: '미국 3세대 경량 함재 공격기 / J52-P-408A·무미익 델타 초고속 롤·"스쿠터"',
  emptyLb: 10800, fuelLb: 5440,
  wetN: 11200 * LBF, dryN: 11200 * LBF,
  burnDry: (0.82 * 11200 / 3600) * 0.72, abMul: 1.0, noAb: true,
  S: 24.15, cd0: 0.0218, k: 0.104,
  clA: 0.085 * R2D, aStall: 23 * D2R, clMax: 1.62, maxAoA: 29 * D2R, fcsAoA: 25 * D2R,
  pr: 58 * D2R, rr: 215 * D2R, yr: 34 * D2R,
  fcsG: 8.0, structG: 10.8, hp: 138, gearH: 1.92,
  gun: 400, gunName: 'Colt Mk 12 20mm x2', gunRate: 34, gunDmg: 12, rwrDeg: 2.3,
  noRadar: true, hasIrst: false, hasTgp: false,
  ammoNames: { aim9: 'AIM-9M' },
  loadouts: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], rockets: 38, rocketKind: 'hydra70' },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 3, bombArms: [0.45, 0.45, 0.0] },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 2, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 2, bomb: 'mk84', bombs: 2, bombArms: [0.45, 0.45] },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], agm: 2 },
  ],
};

AIRCRAFT.a6e = {
  key: 'a6e',
  name: 'A-6E Intruder',
  desc: '미국 4세대 전천후 함재 중공격기 / 무기관포 순수 폭격·TRAM FLIR·하푼/HARM/JDAM 대량 투하',
  emptyLb: 26660, fuelLb: 15940,
  wetN: 18600 * LBF, dryN: 18600 * LBF,
  burnDry: (0.78 * 18600 / 3600) * 0.72, abMul: 1.0, noAb: true,
  S: 49.1, cd0: 0.0235, k: 0.092,
  clA: 0.086 * R2D, aStall: 21 * D2R, clMax: 1.62, maxAoA: 26 * D2R, fcsAoA: 22 * D2R,
  pr: 44 * D2R, rr: 128 * D2R, yr: 28 * D2R,
  fcsG: 6.5, structG: 9.0, hp: 182, gearH: 2.05,
  gun: 0, gunName: null, gunRate: 0, gunDmg: 0, rwrDeg: 1.7,
  hasIrst: true, hasTgp: true, tgpName: 'TRAM A-6E FLIR/레이저',
  ammoNames: {},
  loadouts: [
    { aim9: 0, aim120: 0, aim7: 0, gbu32: 6, aargm: 2, agm: 4 },
    { aim9: 0, aim120: 0, aim7: 0, bomb: 'mk84', bombs: 6, bombArms: [0.6, 0.6, 0.35, 0.35, 0.0, 0.0], aargm: 2 },
  ],
  loadouts2: [
    { aim9: 0, aim120: 0, aim7: 0, gbu32: 8, bomb: 'cbu87', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
    { aim9: 0, aim120: 0, aim7: 0, agm: 4, aargm: 2, gbu32: 4 },
  ],
  loadouts3: [
    { aim9: 0, aim120: 0, aim7: 0, ashm: 4, aargm: 2 },
  ],
  loadouts4: [
    { aim9: 0, aim120: 0, aim7: 0, gbu32: 6, ashm: 2, aargm: 2 },
  ],
};

AIRCRAFT.su17m4 = {
  key: 'su17m4',
  name: 'Su-17M4 Fitter-K',
  desc: '소련 3세대 가변익 전폭기 / AL-21F-3·NR-30 30mm 쌍발·저공 고속 침투·Kh-29/로켓',
  emptyLb: 26800, fuelLb: 8310,
  wetN: 24700 * LBF, dryN: 17200 * LBF,
  burnDry: (0.82 * 17200 / 3600) * 0.78, abMul: 2.9,
  S: 38.5, cd0: 0.0205, k: 0.098,
  clA: 0.085 * R2D, aStall: 21 * D2R, clMax: 1.54, maxAoA: 26 * D2R, fcsAoA: 23 * D2R,
  pr: 50 * D2R, rr: 152 * D2R, yr: 30 * D2R,
  fcsG: 7.0, structG: 9.8, hp: 162, gearH: 1.98,
  gun: 160, gunName: 'NR-30 30mm x2', gunRate: 30, gunDmg: 26, rwrDeg: 2.2,
  noRadar: true, hasIrst: false, hasTgp: false,
  swing: { min: 30, max: 63, rate: 7.5, presets: [30, 45, 63], cd0Max: 0.0155, clAMax: 0.054 * R2D, aStallMax: 14 * D2R, clMaxMax: 1.02, maxAoAMax: 16 * D2R, rollMul: 1.28, autoMachMin: 0.55, autoMachMax: 1.12 },
  ammoNames: { aim9: 'R-60M' },
  loadouts: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, kh29: 2, rockets: 40, rocketKind: 's8kom', kab500: 4 },
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 2, bombArms: [0.4, 0.4], rockets: 40, rocketKind: 's8kom' },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, kh29: 2, kh31p: 2, bomb: 'rbk500', bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25] },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, kh31p: 2, kh29: 2, kab500: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, kh29: 2, kab500: 4, rockets: 40, rocketKind: 's8kom' },
  ],
};

AIRCRAFT.yak38m = {
  key: 'yak38m',
  name: 'Yak-38M Forger',
  desc: '소련 3세대 함재 STOVL 공격기 / R-28V-300 + 리프트젯 2기·200kt 이하 수직이착륙 인터록',
  emptyLb: 16280, fuelLb: 6060,
  wetN: 15650 * LBF, dryN: 15650 * LBF,
  stovlMaxN: 24500 * LBF,
  burnDry: (0.86 * 15650 / 3600) * 0.78, abMul: 1.0, noAb: true,
  S: 18.5, cd0: 0.0252, k: 0.118,
  clA: 0.080 * R2D, aStall: 20 * D2R, clMax: 1.48, maxAoA: 25 * D2R, fcsAoA: 22 * D2R,
  pr: 48 * D2R, rr: 148 * D2R, yr: 30 * D2R,
  fcsG: 6.8, structG: 9.2, hp: 142, gearH: 1.88,
  gun: 200, gunName: 'GSh-23L 23mm', gunRate: 56, gunDmg: 15, rwrDeg: 2.3,
  noRadar: true, hasIrst: false, hasTgp: false,
  hasViff: true,
  viffMode: 'STOVL_ONLY',
  viffMaxKt: 200,
  viffAutoRetractKt: 205,
  viffBrakeAngle: 88,
  viffAngles: [0, 45, 88],
  viffRate: 44,
  ammoNames: { aim9: 'R-60M' },
  loadouts: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, rockets: 40, rocketKind: 's8kom', kab500: 2 },
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 2, bombArms: [0.4, 0.4] },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, rockets: 40, rocketKind: 's8kom', kab500: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 2, bombArms: [0.4, 0.4] },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, rockets: 40, rocketKind: 's8kom', kab500: 2 },
  ],
};

AIRCRAFT.mig29kr = {
  key: 'mig29kr',
  name: 'MiG-29KR Fulcrum-D',
  desc: '러시아 4.5세대 함재 다목적기 / RD-33MK·Zhuk-ME 레이더·OLS-UEM·R-77-1/Kh-35 대함',
  emptyLb: 24250, fuelLb: 11550,
  wetN: 39600 * LBF, dryN: 23800 * LBF,
  burnDry: (0.76 * 23800 / 3600) * 0.78, abMul: 3.1,
  S: 43.0, cd0: 0.0185, k: 0.092,
  clA: 0.091 * R2D, aStall: 27 * D2R, clMax: 1.82, maxAoA: 37 * D2R, fcsAoA: 32 * D2R,
  pr: 64 * D2R, rr: 182 * D2R, yr: 38 * D2R,
  fcsG: 9.0, structG: 12.2, hp: 168, gearH: 2.02,
  gun: 150, gunName: 'GSh-30-1 30mm', gunRate: 28, gunDmg: 22, rwrDeg: 1.4,
  maxStt: 4, sttPeriphery: 3.0, twsPenalty: 0.44,
  hasIrst: true, hasTgp: true, tgpName: 'OLS-UEM 내장 광학·열상 추적',
  maws: { range: 7600 },
  ammoNames: { aim9: 'R-74', aim120: 'R-77-1', aim7: 'R-27ER' },
  loadouts: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77_1', aim7: 0 },
    { aim9: 2, aim9Type: 'r74', aim120: 2, aim120Type: 'r77_1', aim7: 0, kh31p: 2, umpk500: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'r74', aim120: 2, aim120Type: 'r77_1', aim7: 0, kh29: 2, umpk500: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'r74', aim120: 2, aim120Type: 'r77_1', aim7: 0, ashm: 2, kh31p: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'r74', aim120: 2, aim120Type: 'r77_1', aim7: 0, kh31p: 2, kab500: 4 },
  ],
};

AIRCRAFT.jaguar = {
  key: 'jaguar',
  name: 'SEPECAT Jaguar GR.1',
  desc: '유럽 3세대 공군 저공 공격기 / Adour 쌍발·ADEN 30mm 쌍발·오버윙 AIM-9·정밀 폭격',
  emptyLb: 15432, fuelLb: 7360,
  wetN: 14600 * LBF, dryN: 10200 * LBF,
  burnDry: (0.78 * 10200 / 3600) * 0.78, abMul: 2.8,
  S: 24.18, cd0: 0.0212, k: 0.100,
  clA: 0.083 * R2D, aStall: 21 * D2R, clMax: 1.54, maxAoA: 26 * D2R, fcsAoA: 22 * D2R,
  pr: 50 * D2R, rr: 156 * D2R, yr: 32 * D2R,
  fcsG: 7.5, structG: 10.2, hp: 154, gearH: 1.92,
  gun: 300, gunName: 'ADEN 30mm x2', gunRate: 40, gunDmg: 22, rwrDeg: 2.1,
  noRadar: true, hasIrst: false, hasTgp: false,
  ammoNames: { aim9: 'AIM-9M' },
  loadouts: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25], rockets: 36, rocketKind: 'hydra70' },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 3, bombArms: [0.45, 0.45, 0.0] },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 2, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25] },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 3, bombArms: [0.45, 0.45, 0.0] },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25], agm: 2 },
  ],
};

AIRCRAFT.tornado_ids = {
  key: 'tornado_ids',
  name: 'Panavia Tornado IDS',
  desc: '유럽 4세대 가변익 전폭기 / RB199 쌍발·TFR 초저공 지형추적·BK-27 27mm 쌍발',
  emptyLb: 30620, fuelLb: 11220,
  wetN: 34400 * LBF, dryN: 19600 * LBF,
  burnDry: (0.72 * 19600 / 3600) * 0.78, abMul: 2.9,
  S: 26.6, cd0: 0.0196, k: 0.094,
  clA: 0.086 * R2D, aStall: 22 * D2R, clMax: 1.62, maxAoA: 28 * D2R, fcsAoA: 24 * D2R,
  pr: 52 * D2R, rr: 162 * D2R, yr: 32 * D2R,
  fcsG: 7.5, structG: 10.5, hp: 174, gearH: 2.02,
  gun: 360, gunName: 'BK-27 27mm x2', gunRate: 56, gunDmg: 17, rwrDeg: 1.6,
  hasIrst: false, hasTgp: false, hasThrustReverser: true,
  swing: { min: 25, max: 67, rate: 8.0, presets: [25, 45, 67], cd0Max: 0.0148, clAMax: 0.054 * R2D, aStallMax: 15 * D2R, clMaxMax: 1.04, maxAoAMax: 17 * D2R, rollMul: 1.30, autoMachMin: 0.52, autoMachMax: 1.10 },
  ammoNames: { aim9: 'AIM-9M' },
  loadouts: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, gbu32: 4, bomb: 'mk84', bombs: 4, bombArms: [0.45, 0.45, 0.2, 0.2] },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, agm: 4, gbu32: 4 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, gbu32: 6, agm: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, ashm: 4, gbu32: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, gbu32: 6, agm: 2 },
  ],
};

AIRCRAFT.tornado_gr4 = {
  key: 'tornado_gr4',
  name: 'Tornado GR.4',
  desc: '유럽 4.5세대 정밀타격 가변익 전폭기 / TFR·LITENING III TGP·SCALP 순항미사일',
  emptyLb: 30850, fuelLb: 11220,
  wetN: 35800 * LBF, dryN: 20400 * LBF,
  burnDry: (0.71 * 20400 / 3600) * 0.78, abMul: 2.9,
  S: 26.6, cd0: 0.0192, k: 0.092,
  clA: 0.088 * R2D, aStall: 23 * D2R, clMax: 1.66, maxAoA: 29 * D2R, fcsAoA: 25 * D2R,
  pr: 54 * D2R, rr: 165 * D2R, yr: 33 * D2R,
  fcsG: 7.8, structG: 10.8, hp: 180, gearH: 2.02,
  gun: 180, gunName: 'BK-27 27mm', gunRate: 28, gunDmg: 17, rwrDeg: 1.3,
  hasIrst: true, hasTgp: true, tgpName: 'AN/AAQ-28 LITENING III 타게팅포드', hasThrustReverser: true,
  maws: { range: 8000 },
  swing: { min: 25, max: 67, rate: 8.2, presets: [25, 45, 67], cd0Max: 0.0145, clAMax: 0.055 * R2D, aStallMax: 15 * D2R, clMaxMax: 1.06, maxAoAMax: 18 * D2R, rollMul: 1.32, autoMachMin: 0.52, autoMachMax: 1.10 },
  ammoNames: { aim9: 'IRIS-T' },
  loadouts: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, taurus: 2, gbu32: 4 },
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, scalp: 2, sdb: 8 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, taurus: 2, agm: 4, sdb: 8 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, taurus: 2, ashm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'iris_t', aim120: 0, aim7: 0, scalp: 2, gbu32: 4, agm: 2 },
  ],
};

AIRCRAFT.super_etendard = {
  key: 'super_etendard',
  name: 'Super Étendard',
  desc: '프랑스 4세대 함재 대함공격기 / Atar 8K-50·Agave 해상레이더·AM39 엑조세 대함 특화',
  emptyLb: 14330, fuelLb: 7210,
  wetN: 11025 * LBF, dryN: 11025 * LBF,
  burnDry: (0.80 * 11025 / 3600) * 0.74, abMul: 1.0, noAb: true,
  S: 28.4, cd0: 0.0214, k: 0.098,
  clA: 0.085 * R2D, aStall: 22 * D2R, clMax: 1.60, maxAoA: 27 * D2R, fcsAoA: 23 * D2R,
  pr: 52 * D2R, rr: 162 * D2R, yr: 32 * D2R,
  fcsG: 7.5, structG: 10.2, hp: 148, gearH: 1.92,
  gun: 250, gunName: 'DEFA 553 30mm x2', gunRate: 42, gunDmg: 21, rwrDeg: 1.8,
  hasIrst: false, hasTgp: false,
  ammoNames: { aim9: 'Magic 2' },
  loadouts: [
    { aim9: 2, aim9Type: 'magic2', aim120: 0, aim7: 0, ashm: 2, aasm: 2 },
    { aim9: 2, aim9Type: 'magic2', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25], rockets: 36, rocketKind: 'hydra70' },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'magic2', aim120: 0, aim7: 0, aasm: 4, bomb: 'mk84', bombs: 2, bombArms: [0.45, 0.45] },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'magic2', aim120: 0, aim7: 0, ashm: 2, aasm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'magic2', aim120: 0, aim7: 0, ashm: 2, aasm: 4 },
  ],
};

AIRCRAFT.q5e = {
  key: 'q5e',
  name: 'Q-5E Fantan',
  desc: '중국 3세대 경량 초음속 공격기 / WP-6A 쌍발·Type 23-2K 23mm 쌍발·저공 고속 타격',
  emptyLb: 14050, fuelLb: 6420,
  wetN: 16500 * LBF, dryN: 11400 * LBF,
  burnDry: (0.84 * 11400 / 3600) * 0.78, abMul: 2.8,
  S: 27.95, cd0: 0.0215, k: 0.102,
  clA: 0.082 * R2D, aStall: 20 * D2R, clMax: 1.50, maxAoA: 25 * D2R, fcsAoA: 22 * D2R,
  pr: 52 * D2R, rr: 164 * D2R, yr: 31 * D2R,
  fcsG: 7.5, structG: 10.0, hp: 148, gearH: 1.88,
  gun: 200, gunName: 'Type 23-2K 23mm x2', gunRate: 46, gunDmg: 15, rwrDeg: 2.3,
  noRadar: true, hasIrst: false, hasTgp: false,
  ammoNames: { aim9: 'PL-5E' },
  loadouts: [
    { aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25], rockets: 36, rocketKind: 'hydra70' },
    { aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 3, bombArms: [0.45, 0.45, 0.0] },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 6, bombArms: [0.55, 0.55, 0.35, 0.35, 0.0, 0.0] },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 3, bombArms: [0.45, 0.45, 0.0] },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25], rockets: 36, rocketKind: 'hydra70' },
  ],
};

AIRCRAFT.jh7a = {
  key: 'jh7a',
  name: 'JH-7A Flying Leopard',
  desc: '중국 4세대 쌍발 전폭기 / WS-9 쌍발·JL-10A 레이더·YJ-83K 대함/Kh-31P/LS-6',
  emptyLb: 32000, fuelLb: 14500,
  wetN: 41000 * LBF, dryN: 24400 * LBF,
  burnDry: (0.76 * 24400 / 3600) * 0.78, abMul: 2.9,
  S: 42.2, cd0: 0.0198, k: 0.095,
  clA: 0.085 * R2D, aStall: 22 * D2R, clMax: 1.58, maxAoA: 27 * D2R, fcsAoA: 24 * D2R,
  pr: 52 * D2R, rr: 154 * D2R, yr: 31 * D2R,
  fcsG: 7.5, structG: 10.5, hp: 174, gearH: 2.02,
  gun: 300, gunName: 'Type 23-3 23mm', gunRate: 54, gunDmg: 16, rwrDeg: 1.7,
  hasIrst: false, hasTgp: false,
  ammoNames: { aim9: 'PL-5E' },
  loadouts: [
    { aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, ashm: 2, ls6: 4, kh31p: 2 },
    { aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25], ls6: 4 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, ls6: 6, kh31p: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, ashm: 4, kh31p: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl5e', aim120: 0, aim7: 0, ashm: 2, ls6: 4, kh31p: 2 },
  ],
};

AIRCRAFT.jh7a2 = {
  key: 'jh7a2',
  name: 'JH-7A2',
  desc: '중국 4.5세대 정밀전폭기 / 개량 항전·K/JDC01A TGP·YJ-83K/LS-6/정밀 스탠드오프 타격',
  emptyLb: 32200, fuelLb: 14800,
  wetN: 42200 * LBF, dryN: 25200 * LBF,
  burnDry: (0.75 * 25200 / 3600) * 0.78, abMul: 2.9,
  S: 42.2, cd0: 0.0194, k: 0.093,
  clA: 0.087 * R2D, aStall: 23 * D2R, clMax: 1.62, maxAoA: 28 * D2R, fcsAoA: 25 * D2R,
  pr: 54 * D2R, rr: 158 * D2R, yr: 32 * D2R,
  fcsG: 7.8, structG: 10.8, hp: 180, gearH: 2.02,
  gun: 300, gunName: 'Type 23-3 23mm', gunRate: 54, gunDmg: 16, rwrDeg: 1.4,
  hasIrst: true, hasTgp: true, tgpName: 'K/JDC01A 타게팅포드',
  maws: { range: 7800 },
  ammoNames: { aim9: 'PL-10' },
  loadouts: [
    { aim9: 2, aim9Type: 'pl10', aim120: 0, aim7: 0, ashm: 2, agm: 4, ls6: 4 },
    { aim9: 2, aim9Type: 'pl10', aim120: 0, aim7: 0, kh31p: 2, ls6: 6 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl10', aim120: 0, aim7: 0, agm: 4, ls6: 6 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl10', aim120: 0, aim7: 0, ashm: 4, kh31p: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl10', aim120: 0, aim7: 0, ashm: 2, agm: 4, ls6: 4 },
  ],
};

AIRCRAFT.j15 = {
  key: 'j15',
  name: 'J-15 Flying Shark',
  desc: '중국 4세대 카나드 함재 전투기 / AL-31F/WS-10H·강화 함재기체·PL-12/PL-10/YJ-83K',
  emptyLb: 38580, fuelLb: 20700,
  wetN: 56400 * LBF, dryN: 34200 * LBF,
  burnDry: (0.76 * 34200 / 3600) * 0.78, abMul: 3.1,
  S: 62.0, cd0: 0.0188, k: 0.092,
  clA: 0.092 * R2D, aStall: 27 * D2R, clMax: 1.84, maxAoA: 39 * D2R, fcsAoA: 34 * D2R,
  pr: 64 * D2R, rr: 168 * D2R, yr: 38 * D2R,
  fcsG: 8.8, structG: 12.0, hp: 180, gearH: 2.10,
  gun: 150, gunName: 'GSh-30-1 30mm', gunRate: 28, gunDmg: 22, rwrDeg: 1.5,
  maxStt: 4, sttPeriphery: 3.0, twsPenalty: 0.44,
  hasIrst: true, hasTgp: false,
  ammoNames: { aim9: 'PL-10', aim120: 'PL-12' },
  loadouts: [
    { aim9: 4, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl12', aim7: 0 },
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl12', aim7: 0, ashm: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl12', aim7: 0, ls6: 4, kh31p: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl12', aim7: 0, ashm: 2, kh31p: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl12', aim7: 0, ashm: 2, ls6: 4 },
  ],
};

AIRCRAFT.j15t = {
  key: 'j15t',
  name: 'J-15T',
  desc: '중국 4.5세대 EMALS 함재 다목적기 / WS-10B·AESA 레이더·PL-15 초장거리 함재 제공',
  emptyLb: 38800, fuelLb: 20700,
  wetN: 61200 * LBF, dryN: 37400 * LBF,
  burnDry: (0.74 * 37400 / 3600) * 0.78, abMul: 3.1,
  S: 62.0, cd0: 0.0184, k: 0.090,
  clA: 0.093 * R2D, aStall: 28 * D2R, clMax: 1.88, maxAoA: 41 * D2R, fcsAoA: 35 * D2R,
  pr: 66 * D2R, rr: 172 * D2R, yr: 39 * D2R,
  fcsG: 9.2, structG: 12.6, hp: 186, gearH: 2.10,
  gun: 150, gunName: 'GSh-30-1 30mm', gunRate: 28, gunDmg: 22, rwrDeg: 1.2,
  maxStt: 6, sttPeriphery: 3.5, twsPenalty: 0.34,
  hasIrst: true, hasTgp: true, tgpName: 'K/JDC01A 타게팅포드',
  maws: { range: 8200 },
  ammoNames: { aim9: 'PL-10', aim120: 'PL-15' },
  loadouts: [
    { aim9: 4, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl15', aim7: 0 },
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ashm: 2, kh31p: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ls6: 4, kh31p: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ashm: 2, kh31p: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ashm: 2, ls6: 4 },
  ],
};

if (typeof ATTACK_AC !== 'undefined') {
  for (const k of ['a7d', 'a4m', 'a6e', 'su17m4', 'yak38m', 'jaguar', 'tornado_ids', 'tornado_gr4', 'super_etendard', 'q5e', 'jh7a', 'jh7a2']) {
    if (!ATTACK_AC.includes(k)) ATTACK_AC.push(k);
  }
}

if (typeof CCRP_SPEC !== 'undefined' && Array.isArray(CCRP_SPEC.bomberAc)) {
  for (const k of ['f15e', 'a6e', 'tornado_ids', 'tornado_gr4', 'jh7a', 'jh7a2']) {
    if (!CCRP_SPEC.bomberAc.includes(k)) CCRP_SPEC.bomberAc.push(k);
  }
}

if (typeof RSS_PROFILE !== 'undefined') {
  RSS_PROFILE.f15e        = { div: 0.75, pitchBoost: 1.12, damp: 5.4 };
  RSS_PROFILE.mig29kr     = { div: 1.65, pitchBoost: 1.36, damp: 4.0 };
  RSS_PROFILE.tornado_gr4 = { div: 0.65, pitchBoost: 1.10, damp: 5.6 };
  RSS_PROFILE.j15         = { div: 2.28, pitchBoost: 1.50, damp: 3.3 };
  RSS_PROFILE.j15t        = { div: 2.35, pitchBoost: 1.52, damp: 3.25 };
}

if (typeof AC_GUN_MOUNT_OVERRIDE !== 'undefined') {
  AC_GUN_MOUNT_OVERRIDE.f15e = { xOff: 0.92, yOff: 0.12 };
  AC_GUN_MOUNT_OVERRIDE.f14d = { xOff: -0.58, yOff: -0.22 };
}

if (typeof SPEED_AGILITY_PROFILE !== 'undefined') {
  SPEED_AGILITY_PROFILE.a7d            = { band: 'LOW',  label: '아음속 후퇴익 저고도 안정 타격', optKt: 310, bandHalfKt: 85,  peakMul: 1.14, lowFloor: 0.88, highFloor: 0.72, dragRelief: 0.12 };
  SPEED_AGILITY_PROFILE.f15e           = { band: 'HIGH', label: '쌍발 고추력 전폭·에너지전 특화', optKt: 455, bandHalfKt: 105, peakMul: 1.24, lowFloor: 0.84, highFloor: 0.94, dragRelief: 0.18 };
  SPEED_AGILITY_PROFILE.f8e            = { band: 'MID',  label: '경량 함재 건파이터 중속 기총선회', optKt: 405, bandHalfKt: 95,  peakMul: 1.21, lowFloor: 0.82, highFloor: 0.88, dragRelief: 0.15 };
  SPEED_AGILITY_PROFILE.f14d           = { band: 'MID',  label: '가변익 함재 전속도 균형 요격·선회', optKt: 415, bandHalfKt: 108, peakMul: 1.24, lowFloor: 0.90, highFloor: 0.92, dragRelief: 0.18 };
  SPEED_AGILITY_PROFILE.a4m            = { band: 'LOW',  label: '경량 델타 초고속 롤·근접 선회', optKt: 335, bandHalfKt: 88,  peakMul: 1.22, lowFloor: 0.91, highFloor: 0.76, dragRelief: 0.14 };
  SPEED_AGILITY_PROFILE.a6e            = { band: 'LOW',  label: '전천후 중폭장 저속 안정 접근', optKt: 295, bandHalfKt: 80,  peakMul: 1.11, lowFloor: 0.88, highFloor: 0.68, dragRelief: 0.11 };
  SPEED_AGILITY_PROFILE.su17m4         = { band: 'HIGH', label: '가변익 고속 저공 침투·직진 이탈', optKt: 445, bandHalfKt: 102, peakMul: 1.16, lowFloor: 0.78, highFloor: 0.89, dragRelief: 0.15 };
  SPEED_AGILITY_PROFILE.yak38m         = { band: 'LOW',  label: '함재 STOVL 아음속 근접 타격', optKt: 315, bandHalfKt: 82,  peakMul: 1.13, lowFloor: 0.85, highFloor: 0.70, dragRelief: 0.11 };
  SPEED_AGILITY_PROFILE.mig29kr        = { band: 'LOW',  label: '함재 LERX 저속 고받음각 원서클', optKt: 385, bandHalfKt: 96,  peakMul: 1.26, lowFloor: 0.94, highFloor: 0.88, dragRelief: 0.17 };
  SPEED_AGILITY_PROFILE.jaguar         = { band: 'MID',  label: '저고도 고속 침투 안정 공격', optKt: 375, bandHalfKt: 92,  peakMul: 1.15, lowFloor: 0.82, highFloor: 0.84, dragRelief: 0.13 };
  SPEED_AGILITY_PROFILE.tornado_ids    = { band: 'HIGH', label: '가변익 초저공 고속 침투·폭격', optKt: 460, bandHalfKt: 104, peakMul: 1.17, lowFloor: 0.82, highFloor: 0.91, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.tornado_gr4    = { band: 'HIGH', label: '가변익 정밀타격·고속 TFR 침투', optKt: 465, bandHalfKt: 104, peakMul: 1.19, lowFloor: 0.84, highFloor: 0.92, dragRelief: 0.17 };
  SPEED_AGILITY_PROFILE.super_etendard = { band: 'LOW',  label: '함재 초저공 해상 침투·대함 타격', optKt: 345, bandHalfKt: 86,  peakMul: 1.16, lowFloor: 0.87, highFloor: 0.78, dragRelief: 0.13 };
  SPEED_AGILITY_PROFILE.q5e            = { band: 'MID',  label: '경량 초음속 저공 일격이탈 타격', optKt: 410, bandHalfKt: 94,  peakMul: 1.16, lowFloor: 0.80, highFloor: 0.86, dragRelief: 0.14 };
  SPEED_AGILITY_PROFILE.jh7a           = { band: 'HIGH', label: '쌍발 장거리 저공 대함·전폭 침투', optKt: 455, bandHalfKt: 102, peakMul: 1.17, lowFloor: 0.80, highFloor: 0.90, dragRelief: 0.15 };
  SPEED_AGILITY_PROFILE.jh7a2          = { band: 'HIGH', label: '현대화 쌍발 정밀 스탠드오프 침투', optKt: 460, bandHalfKt: 102, peakMul: 1.19, lowFloor: 0.82, highFloor: 0.91, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.j15            = { band: 'LOW',  label: '카나드 대형 함재 고받음각 선회', optKt: 385, bandHalfKt: 98,  peakMul: 1.26, lowFloor: 0.95, highFloor: 0.88, dragRelief: 0.17 };
  SPEED_AGILITY_PROFILE.j15t           = { band: 'MID',  label: 'EMALS AESA 함재 전속도 고기동', optKt: 400, bandHalfKt: 100, peakMul: 1.27, lowFloor: 0.95, highFloor: 0.90, dragRelief: 0.19 };
}

if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
  THROTTLE_AIRBRAKE_PROFILE.a7d            = { thrUp: 0.50, thrDn: 0.54, sbIn: 1.20, sbOut: 1.95, desc: 'Allison TF41-A-1 비애프터버너 터보팬과 대형 하부 에어브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.f15e           = { thrUp: 0.68, thrDn: 0.70, sbIn: 1.48, sbOut: 2.30, desc: 'F100-PW-229 디지털 쌍발 터보팬과 대형 등면 스피드브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.f8e            = { thrUp: 0.52, thrDn: 0.56, sbIn: 1.24, sbOut: 2.00, desc: 'J57-P-20A 단발 터보젯과 함재 착함용 하부 에어브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.f14d           = { thrUp: 0.66, thrDn: 0.68, sbIn: 1.44, sbOut: 2.25, desc: 'F110-GE-400 무제한 스로틀 쌍발 터보팬과 테일 비버테일 에어브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.a4m            = { thrUp: 0.58, thrDn: 0.62, sbIn: 1.32, sbOut: 2.10, desc: 'J52-P-408A 경량 터보젯과 동체 양측 분할 스피드브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.a6e            = { thrUp: 0.48, thrDn: 0.52, sbIn: 1.22, sbOut: 2.05, desc: 'J52-P-8B 쌍발 터보젯과 주익 끝단 분할형 데셀레론 브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.su17m4         = { thrUp: 0.54, thrDn: 0.58, sbIn: 1.26, sbOut: 2.00, desc: 'AL-21F-3 단발 터보젯과 후방 동체 4패널 에어브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.yak38m         = { thrUp: 0.56, thrDn: 0.60, sbIn: 1.24, sbOut: 1.98, desc: 'R-28V-300 주엔진과 2기 리프트젯 결합 STOVL 추진 제어' };
  THROTTLE_AIRBRAKE_PROFILE.mig29kr        = { thrUp: 0.68, thrDn: 0.72, sbIn: 1.46, sbOut: 2.28, desc: 'RD-33MK 디지털 FADEC 쌍발 터보팬과 강화 함재 제동 특성' };
  THROTTLE_AIRBRAKE_PROFILE.jaguar         = { thrUp: 0.54, thrDn: 0.58, sbIn: 1.26, sbOut: 2.02, desc: 'Adour Mk 104 쌍발 터보팬과 후방 복부 타공 에어브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.tornado_ids    = { thrUp: 0.60, thrDn: 0.64, sbIn: 1.40, sbOut: 2.35, desc: 'RB199 쌍발 터보팬과 착륙 역추력 버킷·후방 에어브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.tornado_gr4    = { thrUp: 0.62, thrDn: 0.66, sbIn: 1.44, sbOut: 2.40, desc: 'RB199 Mk 103 개량 쌍발 터보팬과 정밀 저고도 속도 제어' };
  THROTTLE_AIRBRAKE_PROFILE.super_etendard = { thrUp: 0.55, thrDn: 0.58, sbIn: 1.28, sbOut: 2.06, desc: 'Atar 8K-50 비애프터버너 터보젯과 함재 착함용 하부 브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.q5e            = { thrUp: 0.54, thrDn: 0.58, sbIn: 1.24, sbOut: 1.98, desc: 'WP-6A 쌍발 터보젯과 동체 측면 에어브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.jh7a           = { thrUp: 0.58, thrDn: 0.62, sbIn: 1.32, sbOut: 2.12, desc: 'WS-9 쌍발 터보팬과 고속 저공 장거리 순항 추력 제어' };
  THROTTLE_AIRBRAKE_PROFILE.jh7a2          = { thrUp: 0.62, thrDn: 0.66, sbIn: 1.36, sbOut: 2.18, desc: 'WS-9 개량 디지털 제어 쌍발 터보팬과 정밀 접근 제동' };
  THROTTLE_AIRBRAKE_PROFILE.j15            = { thrUp: 0.64, thrDn: 0.68, sbIn: 1.42, sbOut: 2.25, desc: 'AL-31F/WS-10H 함재 쌍발 터보팬과 대형 등면 에어브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.j15t           = { thrUp: 0.70, thrDn: 0.74, sbIn: 1.48, sbOut: 2.34, desc: 'WS-10B 디지털 FADEC EMALS 사출 대응 고추력 쌍발 터보팬' };
}

if (typeof RADAR_PROFILE !== 'undefined') {
  RADAR_PROFILE.a7d            = { gen: 'MECH', radar: 'AN/APQ-126',        detRangeM: 42000,  lockRangeM: 28000,  fovDeg: 45, lookDownMul: 0.76, stealthDetMul: 0.75, lpi: false, noTws: true,  notchGateMs: 50, notchBlockT: 3.0 };
  RADAR_PROFILE.f15e           = { gen: 'AESA', radar: 'AN/APG-82(V)1 AESA',detRangeM: 158000, lockRangeM: 124000, fovDeg: 70, lookDownMul: 0.99, stealthDetMul: 1.32, lpi: true,  noTws: false, notchGateMs: 12, notchBlockT: 1.1 };
  RADAR_PROFILE.f8e            = { gen: 'MECH', radar: 'AN/APQ-94',         detRangeM: 46000,  lockRangeM: 32000,  fovDeg: 48, lookDownMul: 0.78, stealthDetMul: 0.78, lpi: false, noTws: true,  notchGateMs: 48, notchBlockT: 2.9 };
  RADAR_PROFILE.f14d           = { gen: 'MECH', radar: 'AN/APG-71',         detRangeM: 175000, lockRangeM: 145000, fovDeg: 68, lookDownMul: 0.95, stealthDetMul: 1.14, lpi: false, noTws: false, notchGateMs: 22, notchBlockT: 1.7 };
  RADAR_PROFILE.a4m            = { gen: 'MECH', radar: '광학/ARBS 조준기',   detRangeM: 18000,  lockRangeM: 12000,  fovDeg: 35, lookDownMul: 0.65, stealthDetMul: 0.60, lpi: false, noTws: true,  notchGateMs: 55, notchBlockT: 3.2 };
  RADAR_PROFILE.a6e            = { gen: 'MECH', radar: 'AN/APQ-156',        detRangeM: 68000,  lockRangeM: 48000,  fovDeg: 55, lookDownMul: 0.88, stealthDetMul: 0.84, lpi: false, noTws: true,  notchGateMs: 44, notchBlockT: 2.6 };
  RADAR_PROFILE.su17m4         = { gen: 'MECH', radar: 'Klen-54 레이저측거', detRangeM: 22000,  lockRangeM: 15000,  fovDeg: 38, lookDownMul: 0.68, stealthDetMul: 0.65, lpi: false, noTws: true,  notchGateMs: 52, notchBlockT: 3.1 };
  RADAR_PROFILE.yak38m         = { gen: 'MECH', radar: 'ASP-PFD-21 광학조준',detRangeM: 18000,  lockRangeM: 12000,  fovDeg: 35, lookDownMul: 0.65, stealthDetMul: 0.60, lpi: false, noTws: true,  notchGateMs: 55, notchBlockT: 3.2 };
  RADAR_PROFILE.mig29kr        = { gen: 'MECH', radar: 'Zhuk-ME Slot-Array',detRangeM: 120000, lockRangeM: 94000,  fovDeg: 64, lookDownMul: 0.95, stealthDetMul: 1.12, lpi: false, noTws: false, notchGateMs: 22, notchBlockT: 1.7 };
  RADAR_PROFILE.jaguar         = { gen: 'MECH', radar: 'LRMTS 레이저측거',   detRangeM: 22000,  lockRangeM: 15000,  fovDeg: 38, lookDownMul: 0.68, stealthDetMul: 0.65, lpi: false, noTws: true,  notchGateMs: 52, notchBlockT: 3.1 };
  RADAR_PROFILE.tornado_ids    = { gen: 'MECH', radar: 'Texas Inst. TFR/MMR',detRangeM: 76000, lockRangeM: 54000,  fovDeg: 58, lookDownMul: 0.90, stealthDetMul: 0.90, lpi: false, noTws: true,  notchGateMs: 38, notchBlockT: 2.3 };
  RADAR_PROFILE.tornado_gr4    = { gen: 'MECH', radar: 'TFR/MMR + FLIR',    detRangeM: 88000,  lockRangeM: 64000,  fovDeg: 60, lookDownMul: 0.93, stealthDetMul: 0.98, lpi: false, noTws: false, notchGateMs: 30, notchBlockT: 2.0 };
  RADAR_PROFILE.super_etendard = { gen: 'MECH', radar: 'Anemone 해상레이더', detRangeM: 66000,  lockRangeM: 48000,  fovDeg: 54, lookDownMul: 0.90, stealthDetMul: 0.85, lpi: false, noTws: true,  notchGateMs: 42, notchBlockT: 2.5 };
  RADAR_PROFILE.q5e            = { gen: 'MECH', radar: 'Type 317 측거기',   detRangeM: 22000,  lockRangeM: 15000,  fovDeg: 38, lookDownMul: 0.68, stealthDetMul: 0.65, lpi: false, noTws: true,  notchGateMs: 52, notchBlockT: 3.1 };
  RADAR_PROFILE.jh7a           = { gen: 'MECH', radar: 'JL-10A Shenying',   detRangeM: 82000,  lockRangeM: 58000,  fovDeg: 58, lookDownMul: 0.90, stealthDetMul: 0.92, lpi: false, noTws: false, notchGateMs: 34, notchBlockT: 2.2 };
  RADAR_PROFILE.jh7a2          = { gen: 'PESA', radar: 'KLJ-7 계열 개량형',  detRangeM: 105000, lockRangeM: 80000,  fovDeg: 62, lookDownMul: 0.94, stealthDetMul: 1.06, lpi: false, noTws: false, notchGateMs: 24, notchBlockT: 1.8 };
  RADAR_PROFILE.j15            = { gen: 'MECH', radar: 'Type 1493 PD',      detRangeM: 122000, lockRangeM: 94000,  fovDeg: 64, lookDownMul: 0.94, stealthDetMul: 1.08, lpi: false, noTws: false, notchGateMs: 24, notchBlockT: 1.8 };
  RADAR_PROFILE.j15t           = { gen: 'AESA', radar: 'Type 1493A AESA',   detRangeM: 152000, lockRangeM: 120000, fovDeg: 68, lookDownMul: 0.98, stealthDetMul: 1.28, lpi: true,  noTws: false, notchGateMs: 13, notchBlockT: 1.2 };
}

const X02S_EML_SPEC = {
  name: 'Arclight EML',
  charges: 1,
  holdCharge: true,         // 발사 키 홀드 시 1 -> 2 -> 3 -> +1 순차 장전, 해제 시 발사
  stageTimes: [0.0, 0.50, 1.00, 1.75], // 단계별 장전 완료 시간(초)
  twinBarrels: false,
  barrelOffset: 0,
  range: 46000,
  chargeT: 0.50,
  burstCnt: 4,              // 최대 3+1점사
  burstGap: 0.20,           // 1~3발은 EMLB처럼 고속 연속 점사
  finisherGap: 0.72,        // 마지막 +1발은 0.72초 시간차 피니시 발사
  cooldownsByShots: [14.0, 19.0, 25.0, 32.0], // 장전 발수에 비례한 긴 냉각 시간
  cooldown: 32.0,
  muzzle: 5800,
  directR: 18,
  grazeR: 50,
  directDmg: 480,           // 직격 시 사실상 즉사급 화력
  finisherDmg: 560,         // 마지막 +1 시간차 피니시 직격 화력
  grazeDmg: 85,
  assistConeDeg: 32,
  assistRate: 0.18,
  warnConeR: 185,
  jamConeR: 340,
  jamStageBreakG: [0.55, 0.85, 1.08, 1.25],
  jamStageFireDelay: [0.5, 0.9, 1.4, 2.0],
  jamVisualGlitch: true,
};

AIRCRAFT.rafale_m = Object.assign({}, AIRCRAFT.rafale, {
  key: 'rafale_m',
  name: 'Rafale M F4',
  desc: '프랑스 해군 4.5세대 함재 옴니롤 / 강화 착함기어 · 점프스트럿 · RBE2 AESA · AM39 엑조세',
  emptyLb: 22928, fuelLb: 10360,
  wetN: 34000 * LBF, dryN: 22600 * LBF,
  gearH: 2.04,
  hp: 168,
  loadouts: [
    { aim9: 2, aim9Type: 'mica_ir', aim120: 4, aim120Type: 'meteor', aim7: 0 },
    { aim9: 2, aim9Type: 'mica_ir', aim120: 4, aim120Type: 'meteor', aim7: 0, ashm: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'mica_ir', aim120: 2, aim120Type: 'meteor', aim7: 0, aasm: 6, scalp: 1 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'mica_ir', aim120: 4, aim120Type: 'meteor', aim7: 0, ashm: 2, aasm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'mica_ir', aim120: 4, aim120Type: 'meteor', aim7: 0, spear3: 4, scalp: 1 },
  ],
});

AIRCRAFT.f35b_eur = Object.assign({}, AIRCRAFT.f35b, {
  key: 'f35b_eur',
  name: 'F-35B Lightning II (EUR)',
  desc: '유럽 해군 5세대 STOVL 함재 스텔스기 / 200kt 이하 수직이착륙 · Meteor · MBDA SPEAR 3',
  hasViff: true,
  viffMode: 'STOVL_ONLY',
  viffMaxKt: 200,
  viffAutoRetractKt: 205,
  viffAngles: [0, 45, 90],
  viffRate: 40,
  ammoNames: { aim9: 'ASRAAM', aim120: 'Meteor' },
  loadouts: [
    { aim9: 0, aim120: 4, aim120Type: 'meteor', aim7: 0, gunPod: false },
    { aim9: 0, aim120: 4, aim120Type: 'meteor', aim7: 0, gunPod: true },
  ],
  loadouts2: [
    { aim9: 0, aim120: 2, aim120Type: 'meteor', aim7: 0, spear3: 8, gunPod: false },
    { aim9: 0, aim120: 2, aim120Type: 'meteor', aim7: 0, gbu32: 2, gunPod: true },
  ],
  loadouts3: [
    { aim9: 0, aim120: 2, aim120Type: 'meteor', aim7: 0, spear3: 8, gunPod: false },
  ],
  loadouts4: [
    { aim9: 0, aim120: 2, aim120Type: 'meteor', aim7: 0, spear3: 8, gunPod: false },
  ],
});

AIRCRAFT.f35a = Object.assign({}, AIRCRAFT.f35c, {
  key: 'f35a',
  name: 'F-35A Lightning II',
  desc: '미 공군 5세대 스텔스 다목적기 / 내장 GAU-22/A 25mm · 9G 기동 · GBU-31/JSOW/SDB',
  emptyLb: 29098, fuelLb: 18250,
  wetN: 43000 * LBF, dryN: 28000 * LBF,
  S: 42.7, cd0: 0.0132, k: 0.094,
  clA: 0.084 * R2D, aStall: 25 * D2R, clMax: 1.72, maxAoA: 36 * D2R, fcsAoA: 32 * D2R,
  pr: 60 * D2R, rr: 168 * D2R, yr: 34 * D2R,
  fcsG: 9.0, structG: 11.4, hp: 152, gearH: 1.82,
  gun: 180, gunName: 'GAU-22/A 25mm', gunRate: 55, gunDmg: 14, rwrDeg: 1.0,
  stealthLock: 5000, maws: { range: 7800 }, maxStt: 4, sttPeriphery: 2.9, twsPenalty: 0.28,
  hasIrst: true, hasTgp: true, tgpName: 'EOTS 내장 광학·레이저',
  loadouts: [
    { aim9: 0, aim120: 4, aim7: 0 },
    { aim9: 0, aim120: 6, aim7: 0 },
  ],
  loadouts2: [
    { aim9: 0, aim120: 2, aim7: 0, jsow: 2 },
    { aim9: 0, aim120: 2, aim7: 0, gbu31: 2 },
    { aim9: 0, aim120: 2, aim7: 0, sdb: 8 },
  ],
  loadouts3: [
    { aim9: 0, aim120: 2, aim7: 0, jsow: 2 },
  ],
  loadouts4: [
    { aim9: 0, aim120: 2, aim7: 0, aargm: 2 },
    { aim9: 0, aim120: 2, aim7: 0, jsow: 2 },
  ],
});

// 🇺🇸 B-2A Spirit (5세대 전익 스텔스 전략폭격기 · F118-GE-100 4발 무후연 · GBU-57 MOP 전용)
AIRCRAFT.b2a = {
  key: 'b2a',
  name: 'B-2A Spirit',
  desc: '미국 5세대 전익 스텔스 전략폭격기 / F118-GE-100 4발 무후연 · GBU-57 MOP · JASSM-ER 16발',
  emptyLb: 158000, fuelLb: 167000,
  wetN: 69200 * LBF, dryN: 69200 * LBF,
  burnDry: (0.48 * 69200 / 3600) * 0.56, abMul: 1.0, noAb: true,
  S: 478.0, cd0: 0.0145, k: 0.068,
  clA: 0.088 * R2D, aStall: 20 * D2R, clMax: 1.56, maxAoA: 24 * D2R, fcsAoA: 20 * D2R,
  pr: 28 * D2R, rr: 68 * D2R, yr: 18 * D2R,
  fcsG: 3.0, structG: 4.8, hp: 300, gearH: 3.2,
  gun: 0, rwrDeg: 0.6,
  maxStt: 6, twsPenalty: 0.24, stealthLock: 2600,
  hasIrst: false, hasTgp: true, tgpName: 'AN/APQ-181 LPI-AESA SAR',
  dircm: true, maws: { range: 12000 }, holdBombDrop: true,
  loadouts: [
    { aim9: 0, aim120: 0, aim7: 0, bomb: 'gbu57', bombs: 2, bombArms: [0.22, 0.22] },
    { aim9: 0, aim120: 0, aim7: 0, jassm: 16 },
  ],
  loadouts2: [
    { aim9: 0, aim120: 0, aim7: 0, bomb: 'gbu57', bombs: 2, bombArms: [0.22, 0.22] },
    { aim9: 0, aim120: 0, aim7: 0, gbu31: 16 },
    { aim9: 0, aim120: 0, aim7: 0, sdb: 32 },
  ],
  loadouts3: [
    { aim9: 0, aim120: 0, aim7: 0, jassm: 16 },
    { aim9: 0, aim120: 0, aim7: 0, jsow: 16 },
  ],
  loadouts4: [
    { aim9: 0, aim120: 0, aim7: 0, bomb: 'gbu57', bombs: 2, bombArms: [0.22, 0.22] },
    { aim9: 0, aim120: 0, aim7: 0, jassm: 16 },
  ],
};

// 🇷🇺 Su-24MP Fencer-F (4세대 전용 전자전·SEAD기 · 기총 탈거 · SPS-5 광역 재밍 · 초저공 TFR)
AIRCRAFT.su24mp = Object.assign({}, AIRCRAFT.su24, {
  key: 'su24mp',
  name: 'Su-24MP Fencer-F',
  swing: JSON.parse(JSON.stringify(AIRCRAFT.su24.swing)),   // 원형기와 객체 공유 금지
  desc: '러시아 4세대 전용 전자전·SEAD기 / SPS-5 50km 광역 재밍 · Kh-31P 대레이더 · 초저공 TFR',
  emptyLb: 49600, fuelLb: 21600,
  gun: 0, gunName: null, gunRate: 0, gunDmg: 0,
  hasJammer: true,
  hasIrst: false,
  ammoNames: { aim9: 'R-60M', aim120: 'R-60M' },
  loadouts: [
    { aim9: 4, aim9Type: 'r60m', aim120: 0, aim7: 0, kh31p: 4 },
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, kh31p: 6 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, kh31p: 4, agm: 2, agmKind: 'kab500' },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, kh31p: 4 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 0, kh31p: 6 },
  ],
});

// 🇰🇷 F-35A Freedom Knight (ROKAF) (대한민국 공군 5세대 스텔스 다목적기 · 내장 GAU-22/A · EOTS · HMDS)
AIRCRAFT.f35a_rok = Object.assign({}, AIRCRAFT.f35a, {
  key: 'f35a_rok',
  name: 'F-35A (ROKAF)',
  desc: '대한민국 공군 5세대 스텔스 다목적기 / F135 단발 · 내장 GAU-22/A 25mm · GBU-31/SDB/JSOW',
  loadouts: [
    { aim9: 0, aim120: 4, aim7: 0 },
    { aim9: 0, aim120: 6, aim7: 0 },
  ],
  loadouts2: [
    { aim9: 0, aim120: 2, aim7: 0, gbu31: 2 },
    { aim9: 0, aim120: 2, aim7: 0, sdb: 8 },
    { aim9: 0, aim120: 2, aim7: 0, jsow: 2 },
  ],
  loadouts3: [
    { aim9: 0, aim120: 2, aim7: 0, jsow: 2 },
  ],
  loadouts4: [
    { aim9: 0, aim120: 2, aim7: 0, aargm: 2 },
    { aim9: 0, aim120: 2, aim7: 0, sdb: 8 },
  ],
});

// 🇨🇳 J-15DT (중국 해군 4.5세대 EMALS/CATOBAR 함재 전자전기 · 복좌 · 윙팁 고정 EW 포드 · 기총/IRST 제거)
AIRCRAFT.j15dt = {
  key: 'j15dt',
  name: 'J-15DT',
  desc: '중국 해군 4.5세대 CATOBAR 함재 전자전기 / EMALS 사출 · 50km 광역 재밍 · Kh-31P 대레이더',
  emptyLb: 40400, fuelLb: 20700,
  wetN: 61200 * LBF, dryN: 37400 * LBF,
  burnDry: (0.74 * 37400 / 3600) * 0.78, abMul: 3.1,
  S: 62.0, cd0: 0.0204, k: 0.098,
  clA: 0.090 * R2D, aStall: 26 * D2R, clMax: 1.80, maxAoA: 37 * D2R, fcsAoA: 31 * D2R,
  pr: 60 * D2R, rr: 158 * D2R, yr: 34 * D2R,
  fcsG: 8.6, structG: 11.8, hp: 192, gearH: 2.10,
  gun: 0, gunName: null, gunRate: 0, gunDmg: 0, rwrDeg: 0.75,
  maxStt: 6, sttPeriphery: 3.4, twsPenalty: 0.30,
  hasJammer: true, hasIrst: false, hasTgp: true, tgpName: 'K/JDC01A 타게팅포드',
  maws: { range: 9000 },
  ammoNames: { aim9: 'PL-10', aim120: 'PL-15', aim7: 'PL-12' },
  loadouts: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, kh31p: 4 },
    { aim9: 2, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl15', aim7: 0, kh31p: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl15', aim7: 0, kh31p: 4, ls6: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl10', aim120: 2, aim120Type: 'pl15', aim7: 0, kh31p: 4, ashm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, kh31p: 4 },
  ],
};

if (typeof AIRCRAFT_DATALINK !== 'undefined') {
  AIRCRAFT_DATALINK.b2a = 'LINK16';
  AIRCRAFT_DATALINK.su24mp = 'TKS2';
  AIRCRAFT_DATALINK.f35a_rok = 'LINK16';
  AIRCRAFT_DATALINK.j15dt = 'JIDS';
}
if (typeof SUBSYS_SPEC !== 'undefined' && Array.isArray(SUBSYS_SPEC.singleEngineAc) && !SUBSYS_SPEC.singleEngineAc.includes('f35a_rok')) {
  SUBSYS_SPEC.singleEngineAc.push('f35a_rok');
}
if (typeof ATTACK_AC !== 'undefined' && !ATTACK_AC.includes('su24mp')) ATTACK_AC.push('su24mp');
if (typeof CCRP_SPEC !== 'undefined' && Array.isArray(CCRP_SPEC.bomberAc)) {
  for (const k of ['b2a', 'su24mp']) if (!CCRP_SPEC.bomberAc.includes(k)) CCRP_SPEC.bomberAc.push(k);
}

AIRCRAFT.yak141 = {
  key: 'yak141',
  name: 'Yak-141 Freestyle',
  desc: '러시아 4세대 초음속 함재 STOVL 전투기 / R-79V-300 추력편향 · 200kt 이하 수직이착륙 · R-77',
  emptyLb: 25680, fuelLb: 9700,
  wetN: 34170 * LBF, dryN: 24200 * LBF,
  stovlMaxN: 42200 * LBF,
  burnDry: (0.76 * 24200 / 3600) * 0.78, abMul: 2.9,
  S: 31.7, cd0: 0.0188, k: 0.095,
  clA: 0.086 * R2D, aStall: 23 * D2R, clMax: 1.64, maxAoA: 30 * D2R, fcsAoA: 26 * D2R,
  pr: 58 * D2R, rr: 168 * D2R, yr: 34 * D2R,
  fcsG: 8.0, structG: 10.8, hp: 162, gearH: 1.98,
  gun: 120, gunName: 'GSh-30-1 30mm', gunRate: 28, gunDmg: 22, rwrDeg: 1.6,
  maxStt: 4, sttPeriphery: 2.8, twsPenalty: 0.42,
  hasIrst: true, hasTgp: false,
  hasViff: true,
  viffMode: 'STOVL_ONLY',
  viffMaxKt: 200,
  viffAutoRetractKt: 205,
  viffAngles: [0, 45, 90],
  viffRate: 45,
  ammoNames: { aim9: 'R-73', aim120: 'R-77', aim7: 'R-27R' },
  loadouts: [
    { aim9: 2, aim9Type: 'r73', aim120: 4, aim120Type: 'r77_1', aim7: 0 },
    { aim9: 2, aim9Type: 'r73', aim120: 2, aim120Type: 'r77_1', aim7: 0, ashm: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'r73', aim120: 2, aim120Type: 'r77_1', aim7: 0, kh31p: 2, kab500: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'r73', aim120: 2, aim120Type: 'r77_1', aim7: 0, ashm: 2, kh31p: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'r73', aim120: 2, aim120Type: 'r77_1', aim7: 0, kh31p: 2, umpk500: 2 },
  ],
};

AIRCRAFT.su30sm2 = {
  key: 'su30sm2',
  name: 'Su-30SM2',
  desc: '러시아 4.5세대 복좌 다목적 중전투기 / AL-41F-1S 3D TVC · Irbis-E · 카나드 초고기동',
  emptyLb: 41450, fuelLb: 20720,
  wetN: 63900 * LBF, dryN: 38800 * LBF,
  burnDry: (0.72 * 38800 / 3600) * 0.78, abMul: 3.0,
  S: 62.0, cd0: 0.0184, k: 0.090,
  clA: 0.094 * R2D, aStall: 29 * D2R, clMax: 1.94, maxAoA: 44 * D2R, fcsAoA: 37 * D2R,
  pr: 68 * D2R, rr: 174 * D2R, yr: 42 * D2R,
  fcsG: 9.2, structG: 12.6, hp: 186, gearH: 2.12,
  gun: 150, gunName: 'GSh-30-1 30mm', gunRate: 28, gunDmg: 22, rwrDeg: 1.2,
  maxStt: 6, sttPeriphery: 3.6, twsPenalty: 0.32,
  hasIrst: true, hasTgp: true, tgpName: 'OLS-30M 광학·열상 추적',
  maws: { range: 8200 },
  tvc: { g: 7.0, gNeg: 3.5, gYaw: 3.0, drag: 0.065 },
  ammoNames: { aim9: 'R-74', aim120: 'R-77-1', aim7: 'R-27ER' },
  loadouts: [
    { aim9: 4, aim9Type: 'r74', aim120: 6, aim120Type: 'r77_1', aim7: 0 },
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77_1', aim7: 0, r37m: 2 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77_1', aim7: 0, kh59: 2, umpk500: 4 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77_1', aim7: 0, ashm: 2, kh31p: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'r74', aim120: 4, aim120Type: 'r77_1', aim7: 0, kh31p: 4, umpk500: 4 },
  ],
};

AIRCRAFT.j35 = {
  key: 'j35',
  name: 'J-35 Gyrfalcon',
  desc: '중국 5세대 EMALS 함재 스텔스 전투기 / 쌍발 초음속 · 내부무장창 · PL-15 · AESA',
  emptyLb: 32400, fuelLb: 18400,
  wetN: 52800 * LBF, dryN: 34200 * LBF,
  burnDry: (0.72 * 34200 / 3600) * 0.78, abMul: 2.9,
  S: 48.6, cd0: 0.0135, k: 0.092,
  clA: 0.088 * R2D, aStall: 26 * D2R, clMax: 1.78, maxAoA: 37 * D2R, fcsAoA: 33 * D2R,
  pr: 62 * D2R, rr: 172 * D2R, yr: 36 * D2R,
  fcsG: 9.0, structG: 11.8, hp: 164, gearH: 1.98,
  gun: 180, gunName: 'Type 23-3 23mm', gunRate: 54, gunDmg: 16, rwrDeg: 1.1,
  stealthLock: 6800, maws: { range: 8200 }, maxStt: 6, sttPeriphery: 3.4, twsPenalty: 0.28,
  hasIrst: true, hasTgp: true, tgpName: 'EOTS-86 내장 광학·레이저',
  supercruise: true,
  ammoNames: { aim9: 'PL-10', aim120: 'PL-15' },
  loadouts: [
    { aim9: 2, aim9Type: 'pl10', aim120: 6, aim120Type: 'pl15', aim7: 0 },
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ls6: 4 },
  ],
  loadouts2: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ls6: 4, kh31p: 2 },
  ],
  loadouts3: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ashm: 2 },
  ],
  loadouts4: [
    { aim9: 2, aim9Type: 'pl10', aim120: 4, aim120Type: 'pl15', aim7: 0, ls6: 4, kh31p: 2 },
  ],
};

const X02S_LOADOUTS = [
  { aim9: 4, aim9Type: 'aim9', aim120: 8, aim120Type: 'darkfire', aim7: 0, ashm: 4, hasRailgun: true, railgunSpec: X02S_EML_SPEC },
  { aim9: 4, aim9Type: 'aim9', aim120: 8, aim120Type: 'darkfire', aim7: 0, hasRailgun: true, railgunSpec: X02S_EML_SPEC },
];

AIRCRAFT.x02s = {
  key: 'x02s',
  name: 'X-02S Strike Wyvern',
  desc: '5세대 가변 전진익 슈퍼기 / Arclight EML · Darkfire BVRAAM · Starfire ASM',
  emptyLb: 34200, fuelLb: 22400,
  wetN: 88000 * LBF, dryN: 58000 * LBF,
  burnDry: (0.64 * 58000 / 3600) * 0.72, abMul: 2.6,
  S: 54.0, cd0: 0.0118, k: 0.082,
  clA: 0.098 * R2D, aStall: 32 * D2R, clMax: 2.08, maxAoA: 52 * D2R, fcsAoA: 42 * D2R,
  pr: 76 * D2R, rr: 196 * D2R, yr: 46 * D2R,
  fcsG: 14.0, structG: 20.0, hp: 195, gearH: 1.96,
  gun: 800, gunName: 'M61A2(X-02S varient)', gunRate: 100, gunDmg: 11.5, rwrDeg: 0.6,
  stealthLock: 4500, maws: { range: 11000 }, maxStt: 6, sttPeriphery: 4.0, twsPenalty: 0.18,
  supercruise: true,
  // 가변 전진익: 순수 자동 제어(수동 조작 없음). 전개율 1=전개 ~ 0=수납. 공력은 평면형 SWITCHBLADE가, 형상은 x02s_m1~7 모델이 따른다.
  morph: { kind: 'SWITCHBLADE', rate: 0.5, machExtend: 0.80, machFold: 1.04, aoaHoldDeg: 14, stealthFoldMul: 0.88 },
  hasIrst: true, hasTgp: true, tgpName: 'Erusean 전방위 광학·레이저 사통',
  tvc: { g: 9.5, gNeg: 5.5, gYaw: 4.5, drag: 0.04 },
  hasRailgun: true,
  railgunSpec: X02S_EML_SPEC,
  ammoNames: { aim9: 'AIM-9X', aim120: 'Darkfire BVRAAM' },
  loadouts: X02S_LOADOUTS,
  loadouts2: X02S_LOADOUTS,
  loadouts3: X02S_LOADOUTS,
  loadouts4: X02S_LOADOUTS,
};

if (typeof BFM_PROFILE !== 'undefined') {
  BFM_PROFILE.rafale_m = { rateScore: 9.3, radiusScore: 9.4, energyScore: 8.8, cornerSpd: 198, style: 'BALANCED' };
  BFM_PROFILE.f35b_eur = { rateScore: 7.7, radiusScore: 8.6, energyScore: 8.0, cornerSpd: 194, style: 'ONE_CIRCLE' };
  BFM_PROFILE.f35a     = { rateScore: 8.4, radiusScore: 8.9, energyScore: 8.6, cornerSpd: 204, style: 'BALANCED' };
  BFM_PROFILE.yak141   = { rateScore: 8.0, radiusScore: 8.3, energyScore: 8.2, cornerSpd: 202, style: 'ONE_CIRCLE' };
  BFM_PROFILE.su30sm2  = { rateScore: 9.1, radiusScore: 9.6, energyScore: 9.0, cornerSpd: 198, style: 'ONE_CIRCLE' };
  BFM_PROFILE.j35      = { rateScore: 8.9, radiusScore: 9.1, energyScore: 9.0, cornerSpd: 206, style: 'BALANCED' };
  BFM_PROFILE.x02s     = { rateScore: 9.9, radiusScore: 10.0, energyScore: 9.9, cornerSpd: 218, style: 'ONE_CIRCLE' };
}

if (typeof AIRCRAFT_RWR !== 'undefined') {
  AIRCRAFT_RWR.rafale_m = { type: 'DIGITAL', model: 'SPECTRA M', short: 'SPECTRA', evasionTier: 3 };
  AIRCRAFT_RWR.f35b_eur = { type: 'DIGITAL', model: 'AN/ASQ-239 Barracuda', short: 'ASQ-239', evasionTier: 3 };
  AIRCRAFT_RWR.f35a     = { type: 'DIGITAL', model: 'AN/ASQ-239 Barracuda', short: 'ASQ-239', evasionTier: 3 };
  AIRCRAFT_RWR.yak141   = { type: 'SPO15',   model: 'SPO-15LM Beryoza', short: 'SPO-15', evasionTier: 2 };
  AIRCRAFT_RWR.su30sm2  = { type: 'DIGITAL', model: 'L150-30 Pastel', short: 'L150-30', evasionTier: 3 };
  AIRCRAFT_RWR.j35      = { type: 'DIGITAL', model: 'KG-900 ESM/RWR', short: 'KG-900', evasionTier: 3 };
  AIRCRAFT_RWR.x02s     = { type: 'DIGITAL', model: 'EASA-X02 Omnispectrum', short: 'OMNI-EW', evasionTier: 4 };
}

if (typeof AIRCRAFT_CLASS !== 'undefined') {
  if (AIRCRAFT_CLASS.rafale) AIRCRAFT_CLASS.rafale.sub = '옴니롤 공군';
  if (AIRCRAFT_CLASS.rafale_f5) AIRCRAFT_CLASS.rafale_f5.sub = '옴니롤 공군 F5';
  AIRCRAFT_CLASS.rafale_m = { cat: 'MULTIROLE', sub: '함재 옴니롤' };
  AIRCRAFT_CLASS.f35b_eur = { cat: 'MULTIROLE', sub: '함재 STOVL' };
  AIRCRAFT_CLASS.f35a     = { cat: 'MULTIROLE', sub: '공군 스텔스' };
  AIRCRAFT_CLASS.yak141   = { cat: 'FIGHTER',   sub: '함재 초음속 STOVL' };
  AIRCRAFT_CLASS.su30sm2  = { cat: 'MULTIROLE', sub: '복좌 TVC 다목적' };
  AIRCRAFT_CLASS.j35      = { cat: 'MULTIROLE', sub: '함재 EMALS 스텔스' };
  AIRCRAFT_CLASS.x02s     = { cat: 'MULTIROLE', sub: '가변 전진익 5세대' };
}

if (typeof ENERGY_FIGHT_PROFILE !== 'undefined') {
  ENERGY_FIGHT_PROFILE.rafale_m = { style: 'CANARD_AGILE', turnDragMul: 0.90, diveAccMul: 1.05, zoomClimbGravityMul: 0.95, highAlphaLiftBonus: 1.08, highAltRetention: 0.14, highAltCap: 1.12 };
  ENERGY_FIGHT_PROFILE.f35b_eur = { style: 'STEALTH_BAL',  turnDragMul: 0.95, diveAccMul: 1.03, zoomClimbGravityMul: 0.96, highAlphaLiftBonus: 1.07, highAltRetention: 0.14, highAltCap: 1.12 };
  ENERGY_FIGHT_PROFILE.f35a     = { style: 'STEALTH_BAL',  turnDragMul: 0.92, diveAccMul: 1.06, zoomClimbGravityMul: 0.94, highAlphaLiftBonus: 1.09, highAltRetention: 0.16, highAltCap: 1.14 };
  ENERGY_FIGHT_PROFILE.yak141   = { style: 'STOVL_SUP',    turnDragMul: 0.96, diveAccMul: 1.05, zoomClimbGravityMul: 0.95, highAlphaLiftBonus: 1.05, highAltRetention: 0.12, highAltCap: 1.10 };
  ENERGY_FIGHT_PROFILE.su30sm2  = { style: 'TVC_ALPHA',    turnDragMul: 0.89, diveAccMul: 1.07, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.13, highAltRetention: 0.18, highAltCap: 1.16 };
  ENERGY_FIGHT_PROFILE.j35      = { style: 'STEALTH_BAL',  turnDragMul: 0.90, diveAccMul: 1.08, zoomClimbGravityMul: 0.92, highAlphaLiftBonus: 1.10, highAltRetention: 0.20, highAltCap: 1.18 };
  ENERGY_FIGHT_PROFILE.x02s     = { style: 'EXP_TOTAL',    turnDragMul: 0.82, diveAccMul: 1.18, zoomClimbGravityMul: 0.82, highAlphaLiftBonus: 1.18, highAltRetention: 0.34, highAltCap: 1.26 };
}

if (typeof RSS_PROFILE !== 'undefined') {
  RSS_PROFILE.rafale_m = { div: 2.32, pitchBoost: 1.48, damp: 3.3 };
  RSS_PROFILE.f35b_eur = { div: 2.05, pitchBoost: 1.45, damp: 3.4 };
  RSS_PROFILE.f35a     = { div: 2.02, pitchBoost: 1.44, damp: 3.45 };
  RSS_PROFILE.yak141   = { div: 1.35, pitchBoost: 1.28, damp: 4.5 };
  RSS_PROFILE.su30sm2  = { div: 2.55, pitchBoost: 1.58, damp: 3.0 };
  RSS_PROFILE.j35      = { div: 2.25, pitchBoost: 1.48, damp: 3.3 };
  RSS_PROFILE.x02s     = { div: 2.85, pitchBoost: 1.66, damp: 2.65 };
}

if (typeof SPEED_AGILITY_PROFILE !== 'undefined') {
  SPEED_AGILITY_PROFILE.rafale_m = { band: 'MID',  label: '함재 카나드 델타 전대역 옴니롤 선회', optKt: 390, bandHalfKt: 100, peakMul: 1.27, lowFloor: 0.94, highFloor: 0.91, dragRelief: 0.19 };
  SPEED_AGILITY_PROFILE.f35b_eur = { band: 'LOW',  label: '함재 STOVL 저속 고받음각 정밀 기동', optKt: 365, bandHalfKt: 94,  peakMul: 1.22, lowFloor: 0.93, highFloor: 0.84, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.f35a     = { band: 'MID',  label: '공군 스텔스 9G 고받음각 균형 선회', optKt: 395, bandHalfKt: 100, peakMul: 1.25, lowFloor: 0.93, highFloor: 0.90, dragRelief: 0.18 };
  SPEED_AGILITY_PROFILE.yak141   = { band: 'MID',  label: '초음속 함재 STOVL 고속 가속·중속 선회', optKt: 405, bandHalfKt: 96,  peakMul: 1.21, lowFloor: 0.86, highFloor: 0.89, dragRelief: 0.16 };
  SPEED_AGILITY_PROFILE.su30sm2  = { band: 'LOW',  label: '카나드·3D TVC 초저속 고받음각 원서클', optKt: 380, bandHalfKt: 98,  peakMul: 1.29, lowFloor: 0.97, highFloor: 0.90, dragRelief: 0.20 };
  SPEED_AGILITY_PROFILE.j35      = { band: 'MID',  label: 'EMALS 함재 쌍발 스텔스 전속도 균형', optKt: 405, bandHalfKt: 102, peakMul: 1.27, lowFloor: 0.94, highFloor: 0.92, dragRelief: 0.20 };
  SPEED_AGILITY_PROFILE.x02s     = { band: 'MID',  label: '가변 전진익 저속 초선회·고속 초순항 전환', optKt: 425, bandHalfKt: 120, peakMul: 1.36, lowFloor: 0.99, highFloor: 0.98, dragRelief: 0.26 };
}

if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
  THROTTLE_AIRBRAKE_PROFILE.rafale_m = { thrUp: 0.72, thrDn: 0.74, sbIn: 1.50, sbOut: 2.36, desc: 'M88-2 디지털 FADEC 쌍발과 함재 저속 정밀 스로틀 제어' };
  THROTTLE_AIRBRAKE_PROFILE.f35b_eur = { thrUp: 0.70, thrDn: 0.72, sbIn: 1.46, sbOut: 2.30, desc: 'F135-PW-600 리프트팬 STOVL 통합 추진 제어' };
  THROTTLE_AIRBRAKE_PROFILE.f35a     = { thrUp: 0.74, thrDn: 0.76, sbIn: 1.52, sbOut: 2.38, desc: 'F135-PW-100 고추력 단발 터보팬과 디지털 추력·공력 제동' };
  THROTTLE_AIRBRAKE_PROFILE.yak141   = { thrUp: 0.62, thrDn: 0.66, sbIn: 1.36, sbOut: 2.18, desc: 'R-79V-300 애프터버너 추력편향 엔진과 전방 리프트젯 통합 제어' };
  THROTTLE_AIRBRAKE_PROFILE.su30sm2  = { thrUp: 0.72, thrDn: 0.75, sbIn: 1.50, sbOut: 2.38, desc: 'AL-41F-1S 디지털 3D TVC 쌍발 터보팬과 대형 등면 에어브레이크' };
  THROTTLE_AIRBRAKE_PROFILE.j35      = { thrUp: 0.74, thrDn: 0.76, sbIn: 1.52, sbOut: 2.40, desc: 'WS-19 계열 쌍발 고추력 터보팬과 EMALS 함재 디지털 스로틀' };
  THROTTLE_AIRBRAKE_PROFILE.x02s     = { thrUp: 0.90, thrDn: 0.92, sbIn: 1.85, sbOut: 2.95, desc: '2차원 추력편향 초순항 쌍발 엔진과 가변 전진익 공력 제동' };
}

if (typeof RADAR_PROFILE !== 'undefined') {
  RADAR_PROFILE.rafale_m = { gen: 'AESA', radar: 'Thales RBE2 AA AESA', detRangeM: 150000, lockRangeM: 118000, fovDeg: 70, lookDownMul: 0.98, stealthDetMul: 1.28, lpi: true,  noTws: false, notchGateMs: 13, notchBlockT: 1.2 };
  RADAR_PROFILE.f35b_eur = { gen: 'AESA', radar: 'AN/APG-81 AESA',      detRangeM: 162000, lockRangeM: 128000, fovDeg: 72, lookDownMul: 0.99, stealthDetMul: 1.38, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.0 };
  RADAR_PROFILE.f35a     = { gen: 'AESA', radar: 'AN/APG-81 AESA',      detRangeM: 168000, lockRangeM: 134000, fovDeg: 72, lookDownMul: 0.99, stealthDetMul: 1.40, lpi: true,  noTws: false, notchGateMs: 10, notchBlockT: 1.0 };
  RADAR_PROFILE.yak141   = { gen: 'MECH', radar: 'Zhuk Slot-Array',     detRangeM: 102000, lockRangeM: 76000,  fovDeg: 60, lookDownMul: 0.92, stealthDetMul: 1.02, lpi: false, noTws: false, notchGateMs: 28, notchBlockT: 1.9 };
  RADAR_PROFILE.su30sm2  = { gen: 'PESA', radar: 'N035 Irbis-E PESA',   detRangeM: 174000, lockRangeM: 138000, fovDeg: 74, lookDownMul: 0.97, stealthDetMul: 1.28, lpi: false, noTws: false, notchGateMs: 15, notchBlockT: 1.3 };
  RADAR_PROFILE.j35      = { gen: 'AESA', radar: 'Type 1475M AESA',     detRangeM: 168000, lockRangeM: 132000, fovDeg: 72, lookDownMul: 0.99, stealthDetMul: 1.36, lpi: true,  noTws: false, notchGateMs: 11, notchBlockT: 1.0 };
  RADAR_PROFILE.x02s     = { gen: 'AESA', radar: 'EASA-X02 6G AESA',    detRangeM: 210000, lockRangeM: 168000, fovDeg: 82, lookDownMul: 1.00, stealthDetMul: 1.55, lpi: true,  noTws: false, notchGateMs: 7,  notchBlockT: 0.7 };
}

if (typeof AIRCRAFT_DATALINK !== 'undefined') {
  AIRCRAFT_DATALINK.rafale_m = 'LINK16';
  AIRCRAFT_DATALINK.f35b_eur = 'LINK16';
  AIRCRAFT_DATALINK.f35a     = 'LINK16';
  AIRCRAFT_DATALINK.yak141   = 'TKS2';
  AIRCRAFT_DATALINK.su30sm2  = 'TKS2';
  AIRCRAFT_DATALINK.j35      = 'JIDS';
  AIRCRAFT_DATALINK.x02s     = 'OMNI';
}

if (typeof AIRCRAFT_WING_TYPE !== 'undefined') {
  AIRCRAFT_WING_TYPE.rafale_m = 'CANARD_DELTA';
  AIRCRAFT_WING_TYPE.f35b_eur = 'TRAPEZOIDAL';
  AIRCRAFT_WING_TYPE.f35a     = 'TRAPEZOIDAL';
  AIRCRAFT_WING_TYPE.yak141   = 'SWEPT_WING';
  AIRCRAFT_WING_TYPE.su30sm2  = 'CANARD_DELTA';
  AIRCRAFT_WING_TYPE.j35      = 'TRAPEZOIDAL';
  AIRCRAFT_WING_TYPE.x02s     = 'SWITCHBLADE';
}

if (typeof SUBSYS_SPEC !== 'undefined' && Array.isArray(SUBSYS_SPEC.singleEngineAc)) {
  for (const k of ['f35a', 'f35b_eur', 'yak141']) {
    if (!SUBSYS_SPEC.singleEngineAc.includes(k)) SUBSYS_SPEC.singleEngineAc.push(k);
  }
}

if (typeof TFR_SPEC !== 'undefined' && Array.isArray(TFR_SPEC.capableAc)) {
  for (const k of ['rafale_m', 'x02s']) {
    if (!TFR_SPEC.capableAc.includes(k)) TFR_SPEC.capableAc.push(k);
  }
}

if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc)) {
  for (const k of ['f35a', 'f35b_eur', 'j35', 'x02s']) {
    if (!STORES.internalAc.includes(k)) STORES.internalAc.push(k);
  }
}

if (typeof ZERO_CONTROL_LAG_AC !== 'undefined' && !ZERO_CONTROL_LAG_AC.includes('x02s')) {
  ZERO_CONTROL_LAG_AC.push('x02s');
}

if (typeof ACE_PLAYABLE !== 'undefined') {
  ACE_PLAYABLE.x02s = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
}

if (typeof UNLOCKS !== 'undefined') {
  UNLOCKS.x02s = false;
}

if (typeof SIGNATURE_MANEUVER_SPECS !== 'undefined') {
  if (SIGNATURE_MANEUVER_SPECS.SIG_COBRA && !SIGNATURE_MANEUVER_SPECS.SIG_COBRA.aircraft.includes('su30sm2')) {
    SIGNATURE_MANEUVER_SPECS.SIG_COBRA.aircraft.push('su30sm2', 'x02s');
  }
  if (SIGNATURE_MANEUVER_SPECS.SIG_JTURN && !SIGNATURE_MANEUVER_SPECS.SIG_JTURN.aircraft.includes('x02s')) {
    SIGNATURE_MANEUVER_SPECS.SIG_JTURN.aircraft.push('x02s', 'su30sm2');
  }
  if (SIGNATURE_MANEUVER_SPECS.SIG_DELTA_SNAP && !SIGNATURE_MANEUVER_SPECS.SIG_DELTA_SNAP.aircraft.includes('rafale_m')) {
    SIGNATURE_MANEUVER_SPECS.SIG_DELTA_SNAP.aircraft.push('rafale_m');
  }
  if (SIGNATURE_MANEUVER_SPECS.SIG_PIROUETTE && !SIGNATURE_MANEUVER_SPECS.SIG_PIROUETTE.aircraft.includes('f35a')) {
    SIGNATURE_MANEUVER_SPECS.SIG_PIROUETTE.aircraft.push('f35a', 'f35b_eur', 'j35', 'yak141');
  }
}

const RAVEN_PLSL_SPEC = {
  name: 'PLSL 펄스 레이저',
  speed: 2600,
  maxRange: 2800,
  dmg: 46,
  rate: 16,
  ammo: 650,
  cloudAltMin: 2600,
  cloudAltMax: 4600,
  cloudAtten: 0.45,
};

const RAVEN_UAV_SPEC = {
  name: 'PLSL Weapon UAV',
  maxCount: 2,
  hp: 65,
  fuelLb: 11000,
  burnDry: AIRCRAFT.f16.burnDry,
  abMul: 2.8,
  lb: 340,
  model: 'x40uav',
  gMax: 36,
  turnDeg: 188,
  evadeTurnDeg: 285,
  minSpd: 135,
  cornerSpd: 215,
  maxSpd: 650,
  accel: 235,
  decel: 255,
  evadeDetectR: 4600,
  evadeBreakR: 1080,
  mslGuideMul: 0.24,
  plslRange: 2600,
  plslConeDeg: 18,
  plslBurstN: 4,
  plslBurstInt: 0.08,
  plslCooldown: 1.25,
  plslDmg: 28,
  plslSpeed: 2600,
};

const RAVEN_CORE_SPEC = {
  hpRatio: 0.45,
  massMul: 0.56,
  thrustMul: 1.18,
  turnMul: 1.28,
  rollMul: 1.32,
  stealthLock: 2200,
};

const ADF11F_LOADOUTS = [
  { aim9: 2, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, uav45: 2, uavType: 'raven_plsl', hasTls: true },
  { aim9: 4, aim9Type: 'qaam', aim120: 6, aim120Type: 'darkfire', aim7: 0, hasTls: true },
  { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'darkfire', aim7: 0, uav45: 2, uavType: 'raven_plsl', sdb: 8, ashm: 2 },
];

AIRCRAFT.adf11f = {
  key: 'adf11f',
  name: 'ADF-11F Raven',
  desc: '7세대 유무인 코어분리 슈퍼기 / 고정 PLSL 펄스 레이저 · PLSL Weapon UAV · ZOI-TLS · QAAM',
  emptyLb: 41200, fuelLb: 26800,
  wetN: 108000 * LBF, dryN: 72000 * LBF,
  burnDry: (0.60 * 72000 / 3600) * 0.70, abMul: 2.55,
  S: 68.0, cd0: 0.0112, k: 0.076,
  clA: 0.102 * R2D, aStall: 34 * D2R, clMax: 2.18, maxAoA: 56 * D2R, fcsAoA: 45 * D2R,
  pr: 82 * D2R, rr: 210 * D2R, yr: 52 * D2R,
  fcsG: 16.0, structG: 24.0, hp: 230, gearH: 2.05,
  gun: 650, gunName: 'PLSL 펄스 레이저', gunRate: 16, gunDmg: 46, isPlslGun: true, rwrDeg: 0.4,
  stealthLock: 3800, maws: { range: 13500 }, maxStt: 6, sttPeriphery: 4.5, twsPenalty: 0.12,
  supercruise: true,
  hasIrst: true, hasTgp: true, tgpName: 'COFFIN 전방위 광학 사통',
  tvc: { g: 11.5, gNeg: 6.5, gYaw: 5.5, drag: 0.03 },
  hasTls: true,
  ammoNames: { aim9: 'AIM-9X', aim120: 'Darkfire BVRAAM' },
  loadouts: ADF11F_LOADOUTS,
  loadouts2: ADF11F_LOADOUTS,
  loadouts3: ADF11F_LOADOUTS,
  loadouts4: ADF11F_LOADOUTS,
};

if (typeof BFM_PROFILE !== 'undefined') {
  BFM_PROFILE.adf11f = { rateScore: 10.0, radiusScore: 10.0, energyScore: 10.0, cornerSpd: 222, style: 'ONE_CIRCLE' };
}

if (typeof AIRCRAFT_RWR !== 'undefined') {
  AIRCRAFT_RWR.adf11f = { type: 'DIGITAL', model: 'Z.O.E. COFFIN Omni-EW', short: 'COFFIN', evasionTier: 4 };
}

if (typeof AIRCRAFT_CLASS !== 'undefined') {
  AIRCRAFT_CLASS.adf11f = { cat: 'MULTIROLE', sub: '7세대 유무인 코어분리' };
}

if (typeof ENERGY_FIGHT_PROFILE !== 'undefined') {
  ENERGY_FIGHT_PROFILE.adf11f = { style: 'EXP_TOTAL', turnDragMul: 0.78, diveAccMul: 1.22, zoomClimbGravityMul: 0.78, highAlphaLiftBonus: 1.22, highAltRetention: 0.38, highAltCap: 1.30 };
}

if (typeof RSS_PROFILE !== 'undefined') {
  RSS_PROFILE.adf11f = { div: 2.95, pitchBoost: 1.72, damp: 2.55 };
}

if (typeof SPEED_AGILITY_PROFILE !== 'undefined') {
  SPEED_AGILITY_PROFILE.adf11f = { band: 'MID', label: 'RAW-F 대면적 델타 · 3D TVC 전영역 초고기동', optKt: 430, bandHalfKt: 130, peakMul: 1.40, lowFloor: 1.00, highFloor: 0.99, dragRelief: 0.28 };
}

if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
  THROTTLE_AIRBRAKE_PROFILE.adf11f = { thrUp: 0.95, thrDn: 0.96, sbIn: 1.95, sbOut: 3.10, desc: '고추력 3차원 추력편향 쌍발 엔진과 RAW-F 전영역 공력 제동' };
}

if (typeof RADAR_PROFILE !== 'undefined') {
  RADAR_PROFILE.adf11f = { gen: 'AESA', radar: 'Z.O.E. COFFIN 7G AESA', detRangeM: 235000, lockRangeM: 185000, fovDeg: 86, lookDownMul: 1.00, stealthDetMul: 1.65, lpi: true, noTws: false, notchGateMs: 6, notchBlockT: 0.6 };
}

if (typeof AIRCRAFT_DATALINK !== 'undefined') {
  AIRCRAFT_DATALINK.adf11f = 'OMNI';
}

if (typeof AIRCRAFT_WING_TYPE !== 'undefined') {
  AIRCRAFT_WING_TYPE.adf11f = 'CANARD_DELTA';
}

if (typeof TFR_SPEC !== 'undefined' && Array.isArray(TFR_SPEC.capableAc) && !TFR_SPEC.capableAc.includes('adf11f')) {
  TFR_SPEC.capableAc.push('adf11f');
}

if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc) && !STORES.internalAc.includes('adf11f')) {
  STORES.internalAc.push('adf11f');
}

if (typeof ZERO_CONTROL_LAG_AC !== 'undefined' && !ZERO_CONTROL_LAG_AC.includes('adf11f')) {
  ZERO_CONTROL_LAG_AC.push('adf11f');
}

if (typeof FLAP_SPEC !== 'undefined' && Array.isArray(FLAP_SPEC.fighterKeys) && !FLAP_SPEC.fighterKeys.includes('adf11f')) {
  FLAP_SPEC.fighterKeys.push('adf11f');
}

if (typeof ACE_PLAYABLE !== 'undefined') {
  ACE_PLAYABLE.adf11f = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
}

if (typeof SIGNATURE_MANEUVER_SPECS !== 'undefined') {
  if (SIGNATURE_MANEUVER_SPECS.SIG_COBRA && !SIGNATURE_MANEUVER_SPECS.SIG_COBRA.aircraft.includes('adf11f')) {
    SIGNATURE_MANEUVER_SPECS.SIG_COBRA.aircraft.push('adf11f');
  }
  if (SIGNATURE_MANEUVER_SPECS.SIG_JTURN && !SIGNATURE_MANEUVER_SPECS.SIG_JTURN.aircraft.includes('adf11f')) {
    SIGNATURE_MANEUVER_SPECS.SIG_JTURN.aircraft.push('adf11f');
  }
}

const BM335_TURRET_SPEC = {
  name: 'BM-335 5연장 방어 포탑',
  range: 2400,
  bulletSpeed: 1050,
  dmg: 14,
  cd: 0.10,
  coneDot: 0.45,
};

const BM335_MULTI_TURRET_SPEC = [
  { id: 'rear_upper', label: '후방 상부 포탑', offset: [0, 2.1, -9.8],   dir: [0, 0.22, -0.975],  coneCos: 0.42, range: 2400, cd: 0.11, dmg: 14, bulletSpeed: 1050 },
  { id: 'rear_tail',  label: '후방 꼬리 포탑', offset: [0, 0.4, -17.4],  dir: [0, 0.0, -1.0],     coneCos: 0.45, range: 2500, cd: 0.10, dmg: 15, bulletSpeed: 1060 },
  { id: 'ventral',    label: '하방 복부 포탑', offset: [0, -2.1, -2.8],  dir: [0, -1.0, 0.0],     coneCos: 0.42, range: 2200, cd: 0.11, dmg: 14, bulletSpeed: 1040 },
  { id: 'port',       label: '좌현 측면 포탑', offset: [-2.4, 0.2, -5.4], dir: [-1.0, 0.0, 0.0],  coneCos: 0.42, range: 2300, cd: 0.11, dmg: 14, bulletSpeed: 1040 },
  { id: 'starboard',  label: '우현 측면 포탑', offset: [2.4, 0.2, -5.4],  dir: [1.0, 0.0, 0.0],   coneCos: 0.42, range: 2300, cd: 0.11, dmg: 14, bulletSpeed: 1040 },
];

const BM335_LOADOUTS_STD = [
  { name: '전략 융단폭격 (FAB-5000 × 50)', aim9: 0, aim120: 0, aim7: 0, agm: 0, bomb: 'fab5000', bombs: 50, bombArms: Array(50).fill(0), cm: 60 },
  { name: '장거리 폭격 (FAB-5000 × 32)', aim9: 0, aim120: 0, aim7: 0, agm: 0, bomb: 'fab5000', bombs: 32, bombArms: Array(32).fill(0), cm: 64 },
];

AIRCRAFT.bm335 = {
  key: 'bm335',
  name: 'BM-335 Lindwurm',
  desc: 'ESF 대형 전략폭격기 / FAB-5000 × 50발 연속 투하 · 5연장 방어 포탑(후방×2·하방×1·좌우×2)',
  emptyLb: 151000, fuelLb: 119000,
  wetN: 76000 * LBF, dryN: 56000 * LBF,
  burnDry: (0.68 * 56000 / 3600) * 0.85, abMul: 2.6,
  S: 195.0, cd0: 0.021, k: 0.056,
  clA: 0.092 * R2D, aStall: 18 * D2R, clMax: 1.62, maxAoA: 18 * D2R, fcsAoA: 16 * D2R,
  pr: 19 * D2R, rr: 42 * D2R, yr: 11 * D2R,
  fcsG: 3.4, structG: 5.2,
  hp: 520, gearH: 3.2,
  gun: 2400, gunCd: 0.10, gunDmg: 14, gunSpeed: 1050, gunRange: 2400,
  gunName: 'BM-335 5연장 방어 포탑',
  rwrDeg: 2.4,
  radarName: 'Nachtigal 폭격 레이더',
  radarRange: 78000, radarFov: 58,
  cm: 60,
  holdBombDrop: true,
  bombSalvoInterval: 0.18,
  hasRearTurret: true,
  hasMultiTurrets: true,
  loadouts: BM335_LOADOUTS_STD,
  loadouts2: BM335_LOADOUTS_STD,
  loadouts3: BM335_LOADOUTS_STD,
};

if (typeof ACE_PLAYABLE !== 'undefined') ACE_PLAYABLE.bm335 = [1, 2, 3, 4, 5, 5.6, 6, 7, 8, 9, 10, 11, 12, 13];

if (typeof UNLOCKS !== 'undefined') UNLOCKS.bm335 = false;

if (typeof AIRCRAFT_WING_TYPE !== 'undefined') AIRCRAFT_WING_TYPE.bm335 = 'SWEPT_WING';

if (typeof AIRCRAFT_RWR !== 'undefined') AIRCRAFT_RWR.bm335 = { type: 'SPO15', model: 'SPO-15LM Beryoza', short: 'SPO-15', evasionTier: 2 };

if (typeof BFM_PROFILE !== 'undefined') BFM_PROFILE.bm335 = { rateScore: 2.6, radiusScore: 2.4, energyScore: 7.4, cornerSpd: 255, style: 'VERTICAL' };

if (typeof GUN_BALLISTICS_SPEC !== 'undefined') {
  GUN_BALLISTICS_SPEC['BM-335 5연장 방어 포탑'] = { recoilN: 12000, xOff: 0.00, yOff: 0.00, vibFreq: 48, vibPitch: 0.012, vibYaw: 0.012, desc: '12.0kN 후방 2·하방 1·좌우 2 전방위 원격 방어 기관포' };
}

if (typeof AIRCRAFT_CLASS !== 'undefined') AIRCRAFT_CLASS.bm335 = { cat: 'BOMBER', sub: '전략 융단폭격' };

if (typeof ENERGY_FIGHT_PROFILE !== 'undefined') ENERGY_FIGHT_PROFILE.bm335 = { style: 'BOMBER', turnDragMul: 1.16, diveAccMul: 1.08, zoomClimbGravityMul: 1.02, highAlphaLiftBonus: 0.88, highAltRetention: 0.14, highAltCap: 1.05 };

if (typeof SPEED_AGILITY_PROFILE !== 'undefined') SPEED_AGILITY_PROFILE.bm335 = { band: 'MID', label: '고고도 안정 순항 폭격', optKt: 420, bandHalfKt: 95, peakMul: 1.06, lowFloor: 0.72, highFloor: 0.82, dragRelief: 0.08 };

if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') THROTTLE_AIRBRAKE_PROFILE.bm335 = { thrUp: 0.30, thrDn: 0.34, brakeDragMul: 1.45, abLag: 0.75 };

if (typeof RADAR_PROFILE !== 'undefined') {
  RADAR_PROFILE.bm335 = { gen: 'MECH', radar: 'Nachtigal 폭격 레이더', detRangeM: 78000, lockRangeM: 52000, fovDeg: 58, lookDownMul: 0.80, stealthDetMul: 0.82, lpi: false, noTws: true, notchGateMs: 44, notchBlockT: 2.8 };
}

if (typeof CCRP_BOMBER_KEYS !== 'undefined') CCRP_BOMBER_KEYS.bm335 = true;

if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc) && !STORES.internalAc.includes('bm335')) STORES.internalAc.push('bm335');

const MISSION56 = {
  airportPos: [0, 0, 22000],
  spawnPos: [0, 4000, 0],
  // 고도 4,000m · 속도 215m/s 기준 탄도 낙하 거리(~5.8km)를 정확히 반영한 1회 통과 폭격 구역
  dropZoneZ0: 14200,
  dropZoneZ1: 21200,
  clearThresholdPct: 80,
  egressZ: 28200,
  // 동측 군용 구역(x > 0) + 서측 민간 국제선 구역(x < 0) 청주급 군민 겸용 국제공항 구조물 21개 + 대공포 7문
  structures: [
    // 동측 군용 비행단 구역 (MIL)
    { id: 'mil_has1', name: '군용 강화격납고 HAS-1', x: 560,  z: 21100, zone: 'MIL', shape: 'has',         hp: 36 },
    { id: 'mil_has2', name: '군용 강화격납고 HAS-2', x: 560,  z: 21450, zone: 'MIL', shape: 'has',         hp: 36 },
    { id: 'mil_has3', name: '군용 강화격납고 HAS-3', x: 560,  z: 21800, zone: 'MIL', shape: 'has',         hp: 36 },
    { id: 'mil_has4', name: '군용 강화격납고 HAS-4', x: 560,  z: 22200, zone: 'MIL', shape: 'has',         hp: 36 },
    { id: 'mil_has5', name: '군용 강화격납고 HAS-5', x: 560,  z: 22550, zone: 'MIL', shape: 'has',         hp: 36 },
    { id: 'mil_has6', name: '군용 강화격납고 HAS-6', x: 560,  z: 22900, zone: 'MIL', shape: 'has',         hp: 36 },
    { id: 'mil_fuel', name: '군용 항공유 저장창',    x: 820,  z: 21600, zone: 'MIL', shape: 'fuel',        hp: 28 },
    { id: 'mil_ammo', name: '전투비행단 탄약고',     x: 840,  z: 22400, zone: 'MIL', shape: 'has',         hp: 32 },
    { id: 'mil_rad',  name: '비행단 방공 레이더',    x: 780,  z: 20750, zone: 'MIL', shape: 'radar',       hp: 24 },
    { id: 'mil_rwy1', name: '군용 활주로 남단 교차로', x: 340, z: 21000, zone: 'MIL', shape: 'runway_node', hp: 30 },
    { id: 'mil_rwy2', name: '군용 활주로 북단 교차로', x: 340, z: 23000, zone: 'MIL', shape: 'runway_node', hp: 30 },
    // 서측 민간 국제공항 구역 (CIV)
    { id: 'civ_term', name: '국제선 여객 터미널',    x: -680, z: 22000, zone: 'CIV', shape: 'terminal',    hp: 40 },
    { id: 'civ_twr',  name: '공항 중앙 관제탑',      x: -480, z: 21950, zone: 'CIV', shape: 'tower',       hp: 26 },
    { id: 'civ_con1', name: '국제선 탑승동 북측',    x: -640, z: 22480, zone: 'CIV', shape: 'concourse',   hp: 32 },
    { id: 'civ_con2', name: '국내선 탑승동 남측',    x: -640, z: 21520, zone: 'CIV', shape: 'concourse',   hp: 32 },
    { id: 'civ_crgo', name: '국제 항공화물 터미널',  x: -820, z: 22950, zone: 'CIV', shape: 'cargo',       hp: 34 },
    { id: 'civ_fuel', name: '민간 공항 연료 탱크장', x: -840, z: 21050, zone: 'CIV', shape: 'fuel',        hp: 26 },
    { id: 'civ_jet1', name: '계류장 여객기 주기대 A', x: -500, z: 22320, zone: 'CIV', shape: 'parked_jet',  hp: 20 },
    { id: 'civ_jet2', name: '계류장 여객기 주기대 B', x: -500, z: 21680, zone: 'CIV', shape: 'parked_jet',  hp: 20 },
    { id: 'civ_rwy1', name: '국제선 활주로 남단 진입등', x: -340, z: 21000, zone: 'CIV', shape: 'runway_node', hp: 28 },
    { id: 'civ_rwy2', name: '국제선 활주로 북단 유도로', x: -340, z: 23000, zone: 'CIV', shape: 'runway_node', hp: 28 },
  ],
  // 소수의 공항 방어 대공포(AAA) 7문
  aaaSites: [
    { name: '공항 방공포대 AAA-1', x: 640,  z: 20400 },
    { name: '공항 방공포대 AAA-2', x: 920,  z: 21900 },
    { name: '공항 방공포대 AAA-3', x: 640,  z: 23500 },
    { name: '공항 방공포대 AAA-4', x: 0,    z: 20200 },
    { name: '공항 방공포대 AAA-5', x: 0,    z: 23800 },
    { name: '공항 방공포대 AAA-6', x: -640, z: 20450 },
    { name: '공항 방공포대 AAA-7', x: -640, z: 23550 },
  ],
  // 동행 ESF BM-335 전략폭격기 대부대 10기 편대 오프셋
  armadaOffsets: [
    [-260, 40, -180], [260, 40, -180],
    [-520, 80, -420], [520, 80, -420],
    [-180, -50, -680], [180, -50, -680],
    [-640, 110, -820], [640, 110, -820],
    [-380, -80, -1120], [380, -80, -1120],
  ],
  // ESF 호위기 4기 (공대공 엄호 + 잔여 지상 표적 합동 마무리)
  escortOffsets: [
    { code: 'su27',     callsign: 'ESF ESCORT-1', dx: -900, dy: 280, dz: 600 },
    { code: 'su27',     callsign: 'ESF ESCORT-2', dx:  900, dy: 280, dz: 600 },
    { code: 'mig29smt', callsign: 'ESF ESCORT-3', dx: -750, dy: 160, dz: -900 },
    { code: 'mig29smt', callsign: 'ESF ESCORT-4', dx:  750, dy: 160, dz: -900 },
  ],
  // 착륙 접근 중이던 민간 여객기 5기 -> 관제 복행(GO AROUND) 명령과 동시에 사방으로 급상승 도주
  airliners: [
    { callsign: 'KOREA-402',   pos: [-340, 520,  18800], fleeDir: [-0.88, 0.24, -0.41] },
    { callsign: 'PACIFIC-118', pos: [-380, 740,  17400], fleeDir: [-0.94, 0.22,  0.26] },
    { callsign: 'SKY-705',     pos: [-320, 920,  24900], fleeDir: [-0.72, 0.25,  0.65] },
    { callsign: 'HANEUL-219',  pos: [-1100, 1180, 21200], fleeDir: [-0.96, 0.22, -0.17] },
    { callsign: 'ASIANA-814',  pos: [120,  1360, 25600], fleeDir: [0.80,  0.26,  0.54] },
  ],
};

if (typeof SPEAKER_STYLE !== 'undefined') {
  SPEAKER_STYLE['ESF 전략폭격사령부'] = { role: 'ESF STRATEGIC BOMBER COMMAND', col: '#ff7a4a' };
  SPEAKER_STYLE['린드부름 편대장']    = { role: 'LINDWURM-1 / BM-335 편대장', col: '#ffaa5a' };
  SPEAKER_STYLE['청주 국제공항 관제탑'] = { role: 'CIVIL-MILITARY ATC (121.5MHz)', col: '#7cd8ff' };
  SPEAKER_STYLE['KOREA-402 (민간기)']  = { role: 'CIVIL AIRLINER / APPROACH', col: '#bfeaff' };
  SPEAKER_STYLE['PACIFIC-118 (민간기)'] = { role: 'CIVIL AIRLINER / APPROACH', col: '#bfeaff' };
  SPEAKER_STYLE['PTO 긴급발진 편대']   = { role: 'PTO SCRAMBLE FLIGHT (3RD-GEN)', col: '#7dff8a' };
}

if (typeof SCENARIO !== 'undefined') {
  SCENARIO[5.6] = {
    title: '미션 5.6. 잿빛 활주로 (OPERATION ASHFALL)',
    subtitle: '시각: 01:20. PTO 중부 군민 겸용 국제공항 접근 공역 (동시대 ESF 전략폭격 시점)',
    intro: [
      ['나래이션', '시각: 01:20. 정확히 같은 시각, 또 다른 하늘에서 전쟁의 방아쇠가 당겨지고 있었다.'],
      ['ESF 전략폭격사령부', '제4전략폭격사단 린드부름 대부대 전 기체, 목표 공역 진입 18km 전방.'],
      ['ESF 전략폭격사령부', '표적은 PTO 중부 전역의 핵심 군민 겸용 국제공항이다. 동측 전투비행단 격납고와 활주로, 서측 국제선 연료창과 관제 인프라까지 예외 없이 완전히 지워 버려라.'],
      ['린드부름 편대장', '린드부름 1, 내부 폭탄창 초중량 FAB-5000 50발 장전 완료. 동행 BM-335 10기와 호위 전투기 편대 정상 항로 유지 중. 5개 원격 방어 포탑 전원 자동 교전 모드 전환.'],
      ['청주 국제공항 관제탑', '[가드 채널 121.5MHz] 미확인 대형 편대! 여기는 군민 겸용 국제공항이다! 국제선 계류장과 상공에 민간 여객기 승객들이 남아 있다! 즉시 회항하라!'],
      ['ESF 전략폭격사령부', '교신 무시. 폭격 구역 진입 즉시 마우스 좌클릭을 길게 유지해 FAB-5000 50발을 연속 투하하라. 편대 폭격기와 호위 전투기까지 합동으로 잔여 표적을 완전히 지워 버린다.'],
    ],
    ingame: {
      start: [
        ['린드부름 편대장', '전 편대 고도 4,000미터 유지. 목표 군민 겸용 국제공항까지 정북 침로 직진한다.', 4.2],
        ['청주 국제공항 관제탑', '[121.5MHz] 경고한다! 여기는 민간 여객기가 이착륙하는 국제공항이다! 당장 기수를 돌려라!', 4.5],
      ],
      goAround: [
        ['청주 국제공항 관제탑', '전 착륙 접근 항공기 긴급 명령! ALL AIRCRAFT GO AROUND! GO AROUND! 적 전략폭격기 대부대 접근 중! 즉시 착륙을 포기하고 최대 출력으로 상승 이탈하라!', 5.2],
        ['KOREA-402 (민간기)', 'KOREA-402 복행(GO AROUND) 실시! 최대 출력 상승, 서쪽으로 급선회한다! 관제탑, 활주로 북쪽이 보이지 않는다!', 4.6],
        ['PACIFIC-118 (민간기)', 'PACIFIC-118 착륙 포기! 승객 전원 충격 대비 자세! 상공에 폭격기가 수십 대다, 다들 당장 공역을 벗어나라!', 4.6],
      ],
      scramble1: [
        ['PTO 긴급발진 편대', '비상 발진 F-4E·F-5E 편대 이륙 완료! 주력 4·5세대기는 북부 전선에 묶여 있다, 우리가 몸으로라도 저 폭격기들을 막아야 한다!', 4.8],
        ['린드부름 편대장', '전방 구형 요격기 긴급 발진 확인. 호위기가 정면을 막고 우리 BM-335 5연장 방어 포탑(후방·하방·좌우)이 자동 응사한다. 항로와 고도를 유지하라.', 5.0],
      ],
      dropZone: [
        ['린드부름 편대장', '탄도 투하 구역 진입! BOMB BAY OPEN! 전 BM-335 편대 일제 폭격 개시 — 마우스 좌클릭을 길게 눌러 FAB-5000을 쏟아부어라!', 4.6],
        ['청주 국제공항 관제탑', '안 돼...! 폭탄창이 열렸다! 터미널 전 인원 지하 대피소로— [통신 잡음]', 4.2],
      ],
      scramble2: [
        ['PTO 긴급발진 편대', '2차 긴급 발진대 도착! 공항이 불타고 있다! 저 괴물 폭격기들의 후방과 하부 사각을 노려라!', 4.4],
      ],
      destroyed: [
        ['린드부름 편대장', '표적 공항 전역 화염 확인. 활주로, 격납고, 여객 터미널 전부 잿더미가 되었다. 선회할 필요 없다, 전 편대 그대로 북쪽으로 이탈하라.', 4.6],
      ],
    },
    outro: [
      ['린드부름 편대장', '01:28 작전 완료. 군민 겸용 국제공항 완전 소실 확인. 검은 연기 기둥이 고도 4,000미터까지 치솟고 있다.'],
      ['ESF 전략폭격사령부', '긴급 속보 수신... 정확히 같은 시각, PTO 소속 스텔스 타격기가 아군 블랙 마운틴 전략 복합단지에 전술핵 B61-12 투하를 감행했다는 보고가 들어왔다.'],
      ['ESF 전략폭격사령부', '양측 모두 돌아올 수 없는 강을 건넜다. 이제 전면전의 막이 오른다.'],
      ['나래이션', '★ 특수 기체 자동 해금 완료: ESF 전략폭격기 BM-335 Lindwurm (격납고에서 자유 출격 가능) ★'],
    ],
  };
}


// ============================================================================
// 23. 3세대 냉전기 실존 무장 상성 + 통합 로드아웃 엔진 + 설명 최종 정화
// ============================================================================
if (typeof WEAPON_ARMOR_MATCHUP !== 'undefined') {
  WEAPON_ARMOR_MATCHUP.agm12   = { SOFT: 1.05, RADAR: 1.30, ARMOR: 1.15, FORTIFIED: 1.05, SHIP: 1.10 };
  WEAPON_ARMOR_MATCHUP.kh23    = { SOFT: 1.05, RADAR: 1.25, ARMOR: 1.15, FORTIFIED: 1.05, SHIP: 1.12 };
  WEAPON_ARMOR_MATCHUP.as30    = { SOFT: 1.05, RADAR: 1.25, ARMOR: 1.25, FORTIFIED: 1.25, SHIP: 1.28 };
  WEAPON_ARMOR_MATCHUP.walleye = { SOFT: 1.00, RADAR: 1.20, ARMOR: 1.20, FORTIFIED: 1.30, SHIP: 1.35 };
  WEAPON_ARMOR_MATCHUP.agm45   = { SOFT: 0.90, RADAR: 2.30, ARMOR: 0.65, FORTIFIED: 0.55, SHIP: 1.35 };
  WEAPON_ARMOR_MATCHUP.kh25mp  = { SOFT: 0.90, RADAR: 2.35, ARMOR: 0.70, FORTIFIED: 0.60, SHIP: 1.35 };
  WEAPON_ARMOR_MATCHUP.martel  = { SOFT: 0.95, RADAR: 2.40, ARMOR: 0.75, FORTIFIED: 0.65, SHIP: 1.40 };
  WEAPON_ARMOR_MATCHUP.bl755   = { SOFT: 1.25, RADAR: 1.15, ARMOR: 1.18, FORTIFIED: 0.65, SHIP: 0.75 };
  WEAPON_ARMOR_MATCHUP.yj8     = { SOFT: 0.95, RADAR: 1.15, ARMOR: 1.00, FORTIFIED: 1.05, SHIP: 1.45 };
  WEAPON_ARMOR_MATCHUP.zuni    = { SOFT: 1.20, RADAR: 1.15, ARMOR: 1.18, FORTIFIED: 0.95, SHIP: 1.05 };
  WEAPON_ARMOR_MATCHUP.s24b    = { SOFT: 1.15, RADAR: 1.20, ARMOR: 1.30, FORTIFIED: 1.20, SHIP: 1.15 };
  WEAPON_ARMOR_MATCHUP.sneb68  = { SOFT: 1.22, RADAR: 1.10, ARMOR: 0.95, FORTIFIED: 0.70, SHIP: 0.80 };
  WEAPON_ARMOR_MATCHUP.type90  = { SOFT: 1.20, RADAR: 1.12, ARMOR: 1.10, FORTIFIED: 0.85, SHIP: 0.95 };
}

// 통합 로드아웃 엔진 (기존 11겹 연쇄 래퍼를 단일 선언적 테이블 + 단일 함수로 통합)
const _baseLoadoutsOfM3To10 = loadoutsOf;
const UNIFIED_M3_LOADOUTS = {
  // 확장팩·KF-21·한국/중국·세대보강·6세대·해리어·역할군·Wave18·3세대 최종 확정본
  a10: [
    { aim9: 0, aim120: 0, aim7: 0, bomb: "cbu87", bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2], agm: 6 },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 38, rocketKind: "hydra70", bomb: "cbu87", bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 4 },
    { aim9: 0, aim120: 0, aim7: 0, bomb: "mk84", bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 6 },
  ],
  su25sm3: [
    { aim9: 0, aim120: 0, aim7: 0, vikhr: 12, rockets: 40, rocketKind: "s8kom", umpk500: 2 },
    { aim9: 0, aim120: 0, aim7: 0, vikhr: 16, rockets: 40, rocketKind: "s8kom" },
  ],
  b1b: [
    { aim9: 0, aim120: 0, aim7: 0, jassm: 8, gbu31: 12 },
    { aim9: 0, aim120: 0, aim7: 0, gbu31: 16 },
  ],
  mig29smt: [
    { aim9: 0, aim120: 0, aim7: 0, umpk500: 4, agm: 4, agmKind: "kab500" },
    { aim9: 0, aim120: 0, aim7: 0, kh31p: 2, umpk500: 2, agm: 4, agmKind: "kab500" },
  ],
  ef2000: [
    { aim9: 0, aim120: 0, aim7: 0, scalp: 4, gbu32: 4 },
    { aim9: 0, aim120: 0, aim7: 0, gbu32: 4, sdb: 8 },
  ],
  j20: [{ aim9: 0, aim120: 0, aim7: 0, ls6: 8 }],
  kf21_b2: [
    { aim9: 0, aim120: 0, aim7: 0, kggb: 4, cheonryong: 2 },
    { aim9: 0, aim120: 0, aim7: 0, bomb: "cbu105", bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], cheonryong: 2 },
    { aim9: 0, aim120: 0, aim7: 0, cheonryong: 4 },
  ],
  kf21_b3: [
    { aim9: 0, aim120: 0, aim7: 0, sdb: 8 },
    { aim9: 0, aim120: 0, aim7: 0, kggb: 4, cheonryong: 2, externalStrike: true },
    { aim9: 0, aim120: 0, aim7: 0, bomb: "cbu105", bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], cheonryong: 2, externalStrike: true },
  ],
  fa50: [{ aim9: 0, aim120: 0, aim7: 0, kggb: 4, agm: 4 }, { aim9: 0, aim120: 0, aim7: 0, gbu32: 4, agm: 2 }],
  kf16u: [{ aim9: 0, aim120: 0, aim7: 0, sdb: 8, aargm: 2 }, { aim9: 0, aim120: 0, aim7: 0, kggb: 4, aargm: 2 }],
  f15k: [
    { aim9: 0, aim120: 0, aim7: 0, sdb: 8, taurus: 2, slamer: 2 },
    { aim9: 0, aim120: 0, aim7: 0, bomb: "cbu105", bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35], slamer: 4 },
  ],
  f15k_upg: [
    { aim9: 0, aim120: 0, aim7: 0, taurus: 4, slamer: 4, sdb: 8 },
    { aim9: 0, aim120: 0, aim7: 0, bomb: "cbu105", bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2], taurus: 2 },
  ],
  j10a: [{ aim9: 0, aim120: 0, aim7: 0, bomb: "mk84", bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] }],
  j10c: [{ aim9: 0, aim120: 0, aim7: 0, ls6: 4, kh31p: 2 }, { aim9: 0, aim120: 0, aim7: 0, bomb: "mk84", bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] }],
  j16: [{ aim9: 0, aim120: 0, aim7: 0, ls6: 8, kh31p: 2 }, { aim9: 0, aim120: 0, aim7: 0, bomb: "mk84", bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2], kh31p: 2 }],
  su75: [{ aim9: 0, aim120: 0, aim7: 0, kh69: 2, umpk500: 4 }, { aim9: 0, aim120: 0, aim7: 0, umpk500: 6, kh31p: 2 }],
  m2000: [{ aim9: 0, aim120: 0, aim7: 0, aasm: 4, gbu32: 2 }, { aim9: 0, aim120: 0, aim7: 0, scalp: 1, aasm: 4 }],
  f35a_eur: [{ aim9: 0, aim120: 0, aim7: 0, sdb: 8, gbu32: 2 }, { aim9: 0, aim120: 0, aim7: 0, scalp: 2, sdb: 8 }],
  f47: [{ aim9: 0, aim120: 0, aim7: 0, sdb: 8, jassm: 2 }, { aim9: 0, aim120: 0, aim7: 0, sdb: 8, aargm: 4 }],
  faxx: [{ aim9: 0, aim120: 0, aim7: 0, sdb: 8, jassm: 2 }, { aim9: 0, aim120: 0, aim7: 0, lrasm: 2, aargm: 4 }],
  j50: [{ aim9: 0, aim120: 0, aim7: 0, ls6: 8, kh31p: 4 }, { aim9: 0, aim120: 0, aim7: 0, ls6: 8, ashm: 2 }],
  j36: [{ aim9: 0, aim120: 0, aim7: 0, ls6: 12, kh31p: 4 }, { aim9: 0, aim120: 0, aim7: 0, ashm: 4, ls6: 8 }],
  pakdp: [{ aim9: 0, aim120: 0, aim7: 0, kh69: 2, kh47: 2 }, { aim9: 0, aim120: 0, aim7: 0, kh69: 4 }],
  pakda: [{ aim9: 0, aim120: 0, aim7: 0, kh69: 6, umpk500: 12 }, { aim9: 0, aim120: 0, aim7: 0, kh47: 4, umpk1500: 4 }],
  gcap: [{ aim9: 0, aim120: 0, aim7: 0, sdb: 12, taurus: 2 }, { aim9: 0, aim120: 0, aim7: 0, taurus: 2, scalp: 2 }],
  fcas: [{ aim9: 0, aim120: 0, aim7: 0, aasm: 6, scalp: 2 }, { aim9: 0, aim120: 0, aim7: 0, spear3: 8, ashm: 2 }],
  kfxx: [{ aim9: 0, aim120: 0, aim7: 0, cheonryong: 4, sdb: 8 }, { aim9: 0, aim120: 0, aim7: 0, taurus: 2, kggb: 8 }],
  f3_jp: [{ aim9: 0, aim120: 0, aim7: 0, jassm: 2, sdb: 8 }, { aim9: 0, aim120: 0, aim7: 0, ashm: 4, sdb: 8 }],
  f15j: [{ aim9: 2, aim9Type: "aam3", aim120: 2, aim120Type: "aam4b", aim7: 0, gbu32: 4 }, { aim9: 2, aim9Type: "aam3", aim120: 2, aim120Type: "aam4b", aim7: 0, bomb: "mk84", bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] }],
  f2a: [{ aim9: 0, aim120: 0, aim7: 0, ashm: 4, gbu32: 4 }, { aim9: 0, aim120: 0, aim7: 0, sdb: 8, gbu32: 4 }],
  x2_jp: [{ aim9: 0, aim120: 0, aim7: 0, sdb: 8 }, { aim9: 0, aim120: 0, aim7: 0, sdb: 4, ashm: 2 }],
  f15jsi: [{ aim9: 0, aim120: 0, aim7: 0, jassm: 4, sdb: 8 }, { aim9: 0, aim120: 0, aim7: 0, lrasm: 2, gbu32: 4, sdb: 8 }],
  f35a_jp: [{ aim9: 0, aim120: 0, aim7: 0, gbu31: 2, sdb: 8 }, { aim9: 0, aim120: 0, aim7: 0, jassm: 2, gbu32: 2 }],
  f35b_jp: [{ aim9: 0, aim120: 0, aim7: 0, gbu32: 2, sdb: 8, gunPod: true }, { aim9: 0, aim120: 0, aim7: 0, ashm: 2, gbu32: 2, gunPod: true }],
  j16d: [{ aim9: 0, aim120: 0, aim7: 0, kh31p: 6, ls6: 4 }, { aim9: 0, aim120: 0, aim7: 0, kh31p: 4, ashm: 4 }],
  h6k: [{ aim9: 0, aim120: 0, aim7: 0, kh59: 6, ls6: 12 }, { aim9: 0, aim120: 0, aim7: 0, ashm: 6, ls6: 8 }],
  h20: [{ aim9: 0, aim120: 0, aim7: 0, kh69: 6, ls6: 12 }, { aim9: 0, aim120: 0, aim7: 0, ashm: 6, ls6: 8 }],
  tornado_ecr: [{ aim9: 0, aim120: 0, aim7: 0, aargm: 4, taurus: 2 }, { aim9: 0, aim120: 0, aim7: 0, aargm: 4, spear3: 8 }],
  ja37: [{ aim9: 0, aim120: 0, aim7: 0, ashm: 2, bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] }, { aim9: 0, aim120: 0, aim7: 0, ashm: 2, rockets: 36, rocketKind: "sneb68" }],
  gripen_c: [{ aim9: 0, aim120: 0, aim7: 0, sdb: 8, gbu32: 2 }, { aim9: 0, aim120: 0, aim7: 0, ashm: 2, gbu32: 2 }],
  gripen_e: [{ aim9: 0, aim120: 0, aim7: 0, taurus: 2, sdb: 8 }, { aim9: 0, aim120: 0, aim7: 0, ashm: 4, spear3: 8 }],
  su47: [{ aim9: 0, aim120: 0, aim7: 0, kh31p: 4, kh59: 2 }, { aim9: 0, aim120: 0, aim7: 0, kab500: 6, kh31p: 2 }],
  harrier_na: [{ aim9: 0, aim120: 0, aim7: 0, agm: 4, gbu32: 2 }, { aim9: 0, aim120: 0, aim7: 0, sdb: 8, agm: 2 }],
  harrier2p: [{ aim9: 0, aim120: 0, aim7: 0, agm: 4, gbu32: 2 }, { aim9: 0, aim120: 0, aim7: 0, sdb: 8, ashm: 2 }],
  f15e: [{ aim9: 0, aim120: 0, aim7: 0, gbu31: 4, sdb: 8 }, { aim9: 0, aim120: 0, aim7: 0, jassm: 2, gbu32: 6 }],
  f14d: [{ aim9: 0, aim120: 0, aim7: 0, gbu32: 4 }, { aim9: 0, aim120: 0, aim7: 0, bomb: "mk83", bombs: 4, bombArms: [0.45, 0.45, 0.2, 0.2] }],
  a6e: [{ aim9: 0, aim120: 0, aim7: 0, gbu32: 8 }, { aim9: 0, aim120: 0, aim7: 0, bomb: "mk84", bombs: 6, bombArms: [0.6, 0.6, 0.35, 0.35, 0.0, 0.0] }],
  mig29kr: [{ aim9: 0, aim120: 0, aim7: 0, umpk500: 4, kh29: 2 }, { aim9: 0, aim120: 0, aim7: 0, kab500: 4, kh31p: 2 }],
  tornado_ids: [{ aim9: 0, aim120: 0, aim7: 0, gbu32: 6 }, { aim9: 0, aim120: 0, aim7: 0, bomb: "mk84", bombs: 4, bombArms: [0.45, 0.45, 0.2, 0.2] }],
  tornado_gr4: [{ aim9: 0, aim120: 0, aim7: 0, taurus: 2, gbu32: 4 }, { aim9: 0, aim120: 0, aim7: 0, scalp: 2, sdb: 8 }],
  super_etendard: [{ aim9: 0, aim120: 0, aim7: 0, aasm: 4, bomb: "mk83", bombs: 2, bombArms: [0.4, 0.4] }, { aim9: 0, aim120: 0, aim7: 0, bomb: "mk84", bombs: 2, bombArms: [0.45, 0.45] }],
  jh7a: [{ aim9: 0, aim120: 0, aim7: 0, ls6: 6 }, { aim9: 0, aim120: 0, aim7: 0, bomb: "mk84", bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25] }],
  jh7a2: [{ aim9: 0, aim120: 0, aim7: 0, ls6: 6, agm: 4 }, { aim9: 0, aim120: 0, aim7: 0, kh31p: 2, ls6: 4 }],
  j15: [{ aim9: 0, aim120: 0, aim7: 0, ls6: 4, kh31p: 2 }, { aim9: 0, aim120: 0, aim7: 0, bomb: "mk84", bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25] }],
  j15t: [{ aim9: 0, aim120: 0, aim7: 0, ls6: 6, kh31p: 2 }, { aim9: 0, aim120: 0, aim7: 0, ashm: 2, ls6: 4 }],
  rafale_m: [{ aim9: 0, aim120: 0, aim7: 0, aasm: 6, scalp: 1 }, { aim9: 0, aim120: 0, aim7: 0, spear3: 4, aasm: 4 }],
  f35b_eur: [{ aim9: 0, aim120: 0, aim7: 0, spear3: 8 }, { aim9: 0, aim120: 0, aim7: 0, gbu32: 2 }],
  f35a: [{ aim9: 0, aim120: 0, aim7: 0, gbu31: 2 }, { aim9: 0, aim120: 0, aim7: 0, jsow: 2 }, { aim9: 0, aim120: 0, aim7: 0, sdb: 8 }],
  yak141: [{ aim9: 0, aim120: 0, aim7: 0, kab500: 4 }, { aim9: 0, aim120: 0, aim7: 0, umpk500: 4 }],
  su30sm2: [{ aim9: 0, aim120: 0, aim7: 0, kh59: 2, umpk500: 4 }, { aim9: 0, aim120: 0, aim7: 0, kab500: 6 }],
  j35: [{ aim9: 0, aim120: 0, aim7: 0, ls6: 4 }, { aim9: 0, aim120: 0, aim7: 0, ls6: 4, kh31p: 2 }],
  x02s: [{ aim9: 2, aim9Type: "aim9", aim120: 4, aim120Type: "darkfire", aim7: 0, ashm: 4, hasRailgun: true, railgunSpec: X02S_EML_SPEC }],
  // 3세대 냉전기 실존 대지 무장 (GEN3_M3 최종본)
  f4e: [
    { aim9: 0, aim120: 0, aim7: 0, agm: 4, agmKind: "agm12", kh31p: 2, armKind: "agm45", bomb: "mk83", bombs: 4, bombArms: [0.6, 0.6, 0.35, 0.35] },
    { aim9: 0, aim120: 0, aim7: 0, agm: 2, agmKind: "walleye", rockets: 16, rocketKind: "zuni", bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] },
  ],
  a7d: [
    { aim9: 0, aim120: 0, aim7: 0, agm: 4, agmKind: "agm12", rockets: 16, rocketKind: "zuni", bomb: "mk83", bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
    { aim9: 0, aim120: 0, aim7: 0, kh31p: 2, armKind: "agm45", agm: 2, agmKind: "walleye", bomb: "mk84", bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
  ],
  f8e: [
    { aim9: 0, aim120: 0, aim7: 0, agm: 2, agmKind: "agm12", rockets: 16, rocketKind: "zuni", bomb: "mk83", bombs: 2, bombArms: [0.5, 0.5] },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 16, rocketKind: "zuni", bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] },
  ],
  a4m: [
    { aim9: 0, aim120: 0, aim7: 0, agm: 2, agmKind: "agm12", rockets: 16, rocketKind: "zuni", bomb: "mk83", bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
    { aim9: 0, aim120: 0, aim7: 0, kh31p: 2, armKind: "agm45", agm: 2, agmKind: "walleye", bomb: "mk84", bombs: 2, bombArms: [0.45, 0.45] },
  ],
  kf5e: [
    { aim9: 0, aim120: 0, aim7: 0, agm: 2, agmKind: "agm12", rockets: 12, rocketKind: "zuni", bomb: "mk83", bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 16, rocketKind: "zuni", bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] },
  ],
  mig21: [
    { aim9: 0, aim120: 0, aim7: 0, agm: 2, agmKind: "kh23", rockets: 4, rocketKind: "s24b" },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 4, rocketKind: "s24b", bomb: "fab1500", bombs: 2, bombArms: [0.5, 0.5] },
  ],
  su17m4: [
    { aim9: 0, aim120: 0, aim7: 0, kh31p: 2, armKind: "kh25mp", agm: 4, agmKind: "kh23", rockets: 4, rocketKind: "s24b" },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 6, rocketKind: "s24b", bomb: "fab1500", bombs: 2, bombArms: [0.4, 0.4] },
  ],
  yak38m: [
    { aim9: 0, aim120: 0, aim7: 0, agm: 2, agmKind: "kh23", rockets: 4, rocketKind: "s24b" },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 40, rocketKind: "s8kom", bomb: "fab1500", bombs: 2, bombArms: [0.4, 0.4] },
  ],
  mirage3: [
    { aim9: 0, aim120: 0, aim7: 0, agm: 2, agmKind: "as30", rockets: 36, rocketKind: "sneb68", bomb: "mk83", bombs: 2, bombArms: [0.5, 0.5] },
    { aim9: 0, aim120: 0, aim7: 0, kh31p: 2, armKind: "martel", agm: 2, agmKind: "as30" },
  ],
  jaguar: [
    { aim9: 0, aim120: 0, aim7: 0, agm: 2, agmKind: "as30", bomb: "bl755", bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25], rockets: 36, rocketKind: "sneb68" },
    { aim9: 0, aim120: 0, aim7: 0, kh31p: 2, armKind: "martel", bomb: "bl755", bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25] },
  ],
  harrier_gr3: [
    { aim9: 0, aim120: 0, aim7: 0, bomb: "bl755", bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], rockets: 36, rocketKind: "sneb68" },
    { aim9: 0, aim120: 0, aim7: 0, bomb: "mk84", bombs: 2, bombArms: [0.45, 0.45], rockets: 36, rocketKind: "sneb68" },
  ],
  j7e: [
    { aim9: 0, aim120: 0, aim7: 0, rockets: 28, rocketKind: "type90", bomb: "mk83", bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 28, rocketKind: "type90", bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] },
  ],
  q5e: [
    { aim9: 0, aim120: 0, aim7: 0, rockets: 28, rocketKind: "type90", bomb: "mk83", bombs: 4, bombArms: [0.5, 0.5, 0.25, 0.25] },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 28, rocketKind: "type90", bomb: "mk84", bombs: 3, bombArms: [0.45, 0.45, 0.0] },
  ],
  f4ej_kai: [
    { aim9: 0, aim120: 0, aim7: 0, rockets: 38, rocketKind: "hydra70", bomb: "mk83", bombs: 6, bombArms: [0.6, 0.6, 0.35, 0.35, 0.1, 0.1] },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 38, rocketKind: "hydra70", bomb: "mk84", bombs: 4, bombArms: [0.55, 0.55, 0.2, 0.2] },
  ],
  f1_jp: [
    { aim9: 0, aim120: 0, aim7: 0, rockets: 38, rocketKind: "hydra70", bomb: "mk83", bombs: 6, bombArms: [0.55, 0.55, 0.3, 0.3, 0.0, 0.0] },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 38, rocketKind: "hydra70", bomb: "mk84", bombs: 3, bombArms: [0.45, 0.45, 0.0] },
  ],
  j35j: [
    { aim9: 0, aim120: 0, aim7: 0, rockets: 36, rocketKind: "sneb68", bomb: "mk83", bombs: 4, bombArms: [0.55, 0.55, 0.25, 0.25] },
    { aim9: 0, aim120: 0, aim7: 0, rockets: 36, rocketKind: "sneb68", bomb: "mk84", bombs: 2, bombArms: [0.45, 0.45] },
  ],
};

const UNIFIED_M4_LOADOUTS = {
  f4e: [
    { aim7: 2, aim7Type: "aim7", aim9: 2, aim9Type: "aim9m", kh31p: 2, armKind: "agm45", agm: 2, agmKind: "walleye" },
    { aim7: 2, aim7Type: "aim7", aim9: 2, aim9Type: "aim9m", agm: 4, agmKind: "agm12", bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] },
  ],
  a7d: [
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, kh31p: 2, armKind: "agm45", agm: 4, agmKind: "walleye", bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] },
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, agm: 4, agmKind: "agm12", rockets: 16, rocketKind: "zuni" },
  ],
  f8e: [
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, agm: 2, agmKind: "agm12", rockets: 16, rocketKind: "zuni" },
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, rockets: 16, rocketKind: "zuni", bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] },
  ],
  a4m: [
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, kh31p: 2, armKind: "agm45", agm: 2, agmKind: "walleye", rockets: 8, rocketKind: "zuni" },
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, agm: 2, agmKind: "agm12", rockets: 16, rocketKind: "zuni", bomb: "mk83", bombs: 2, bombArms: [0.45, 0.45] },
  ],
  kf5e: [
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, agm: 2, agmKind: "agm12", rockets: 12, rocketKind: "zuni", bomb: "mk83", bombs: 2, bombArms: [0.5, 0.5] },
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, rockets: 16, rocketKind: "zuni", bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] },
  ],
  mig21: [
    { aim9: 2, aim9Type: "r60m", aim120: 0, aim7: 0, agm: 2, agmKind: "kh23", rockets: 4, rocketKind: "s24b" },
    { aim9: 4, aim9Type: "r60m", aim120: 0, aim7: 0, rockets: 4, rocketKind: "s24b", bomb: "fab1500", bombs: 2, bombArms: [0.5, 0.5] },
  ],
  su17m4: [
    { aim9: 2, aim9Type: "r60m", aim120: 0, aim7: 0, kh31p: 2, armKind: "kh25mp", agm: 4, agmKind: "kh23", rockets: 4, rocketKind: "s24b" },
    { aim9: 2, aim9Type: "r60m", aim120: 0, aim7: 0, agm: 4, agmKind: "kh23", bomb: "fab1500", bombs: 2, bombArms: [0.4, 0.4] },
  ],
  yak38m: [
    { aim9: 2, aim9Type: "r60m", aim120: 0, aim7: 0, agm: 2, agmKind: "kh23", rockets: 4, rocketKind: "s24b" },
    { aim9: 2, aim9Type: "r60m", aim120: 0, aim7: 0, rockets: 40, rocketKind: "s8kom", bomb: "fab1500", bombs: 2, bombArms: [0.4, 0.4] },
  ],
  mirage3: [
    { aim9: 2, aim9Type: "magic2", aim120: 0, aim7: 0, kh31p: 2, armKind: "martel", agm: 2, agmKind: "as30" },
    { aim9: 2, aim9Type: "magic2", aim120: 0, aim7: 0, agm: 2, agmKind: "as30", rockets: 36, rocketKind: "sneb68" },
  ],
  jaguar: [
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, kh31p: 2, armKind: "martel", agm: 2, agmKind: "as30", bomb: "bl755", bombs: 2, bombArms: [0.45, 0.45] },
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, agm: 2, agmKind: "as30", rockets: 36, rocketKind: "sneb68" },
  ],
  harrier_gr3: [
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, bomb: "bl755", bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], rockets: 36, rocketKind: "sneb68" },
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, bomb: "mk84", bombs: 2, bombArms: [0.45, 0.45], rockets: 36, rocketKind: "sneb68" },
  ],
  j7e: [
    { aim9: 2, aim9Type: "pl5e", aim120: 0, aim7: 0, rockets: 28, rocketKind: "type90", bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] },
    { aim9: 4, aim9Type: "pl5e", aim120: 0, aim7: 0, rockets: 28, rocketKind: "type90" },
  ],
  q5e: [
    { aim9: 2, aim9Type: "pl5e", aim120: 0, aim7: 0, ashm: 2, rockets: 14, rocketKind: "type90" },
    { aim9: 2, aim9Type: "pl5e", aim120: 0, aim7: 0, rockets: 28, rocketKind: "type90", bomb: "mk84", bombs: 2, bombArms: [0.45, 0.45] },
  ],
  f4ej_kai: [
    { aim7: 4, aim7Type: "aim7", aim9: 4, aim9Type: "aam3", ashm: 2, bomb: "mk84", bombs: 2, bombArms: [0.5, 0.5] },
    { aim7: 4, aim7Type: "aim7", aim9: 4, aim9Type: "aam3", ashm: 4 },
  ],
  f1_jp: [
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, ashm: 2, rockets: 38, rocketKind: "hydra70" },
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, ashm: 4, bomb: "mk84", bombs: 1, bombArms: [0.0] },
  ],
  j35j: [
    { aim9: 2, aim9Type: "aim9m", aim120: 0, aim7: 0, rockets: 36, rocketKind: "sneb68", bomb: "mk84", bombs: 2, bombArms: [0.45, 0.45] },
    { aim9: 4, aim9Type: "aim9m", aim120: 0, aim7: 0, rockets: 36, rocketKind: "sneb68" },
  ],
};

loadoutsOf = function(ac, mission) {
  const k = ac && ac.key;
  if (k === "adf11f") {
    if (mission === 3) {
      return [
        { aim9: 2, aim9Type: "aim9", aim120: 4, aim120Type: "darkfire", aim7: 0, uav45: 2, uavType: "raven_plsl", sdb: 8, ashm: 2, hasTls: true },
        { aim9: 4, aim9Type: "qaam", aim120: 4, aim120Type: "darkfire", aim7: 0, sdb: 8, hasTls: true },
      ];
    }
    if (mission === 8) {
      return [
        { aim9: 2, aim9Type: "aim9", aim120: 4, aim120Type: "darkfire", aim7: 0, uav45: 2, uavType: "raven_plsl", ashm: 4, hasTls: true },
        { aim9: 4, aim9Type: "qaam", aim120: 4, aim120Type: "darkfire", aim7: 0, ashm: 4, hasTls: true },
      ];
    }
  }
  if (k === "f35c_nuke") {
    return (mission === 4.5 || mission === 5.5) ? B61_LOADOUT : B61_13_LOADOUT;
  }
  let rawList = null;
  if (mission === 3 && k) {
    if (k === "kf21") rawList = KF21_AA_LOADOUTS;
    else if (UNIFIED_M3_LOADOUTS[k]) rawList = UNIFIED_M3_LOADOUTS[k].map((lo) => Object.assign({}, lo));
  } else if (mission === 4 && k && UNIFIED_M4_LOADOUTS[k]) {
    rawList = UNIFIED_M4_LOADOUTS[k].map((lo) => Object.assign({}, lo));
  }
  if (!rawList) rawList = _baseLoadoutsOfM3To10(ac, mission);
  if (typeof resolveTreeLoadout === "function" && Array.isArray(rawList) && typeof TECH_TREE_CFG !== "undefined" && TECH_TREE_CFG.enabled) {
    return rawList.map((lo) => resolveTreeLoadout(ac, lo));
  }
  return rawList;
};

// ============================================================================
// ★ 1~2세대 클래식 제트기 14종 정의 (무료 지급 · 멀티 0.5 PT · 기총 기수 정렬 특화)
// ============================================================================
(function registerClassic1G2GJets() {
  const mkClassic = (cfg) => Object.assign({
    isClassicJet: true,
    noRadar: true,
    hasIrst: false,
    hasTgp: false,
    gearH: 1.75,
    rwrDeg: 3.5,
    burnDry: 0.42,
    abMul: 1.8,
    clA: 0.088 * R2D,
    aStall: 21 * D2R,
    clMax: 1.52,
    maxAoA: 26 * D2R,
    fcsAoA: 22 * D2R,
    fcsG: 7.2,
    structG: 10.2,
  }, cfg);

  // 🇺🇸 USA (4)
  AIRCRAFT.f86f = mkClassic({
    key: 'f86f', modelKey: 'f8e', classicGen: 1,
    name: 'F-86F Sabre',
    desc: '미국 1세대 공군 전투기 / J47-GE-27 · M3 12.7mm 6문 · 후방전용 AIM-9B · 광학 리드 조준경',
    emptyLb: 11125, fuelLb: 3600, wetN: 5910 * LBF, dryN: 5910 * LBF, abMul: 1.0,
    S: 29.1, cd0: 0.0175, k: 0.095, pr: 62 * D2R, rr: 190 * D2R, yr: 36 * D2R, hp: 115,
    gun: 1800, gunName: 'M3 Browning 12.7mm x6', gunRate: 115, gunDmg: 7.2,
    ammoNames: { aim9: 'AIM-9B' },
    loadouts: [
      { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0 },
      { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, rockets: 16, rocketKind: 'hydra70' },
    ],
    loadouts2: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45], rockets: 16, rocketKind: 'hydra70' }],
    loadouts3: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45] }],
    loadouts4: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45], rockets: 16, rocketKind: 'hydra70' }],
  });
  AIRCRAFT.f84f = mkClassic({
    key: 'f84f', modelKey: 'a7d', classicGen: 1,
    name: 'F-84F Thunderstreak',
    desc: '미국 1세대 공군 전폭기 / J65-W-3 · M3 12.7mm 6문 · 대량 무유도 폭탄/로켓 저공 강습',
    emptyLb: 13830, fuelLb: 4800, wetN: 7220 * LBF, dryN: 7220 * LBF, abMul: 1.0,
    S: 30.2, cd0: 0.0192, k: 0.102, pr: 54 * D2R, rr: 165 * D2R, yr: 32 * D2R, hp: 132,
    gun: 1800, gunName: 'M3 Browning 12.7mm x6', gunRate: 115, gunDmg: 7.4,
    loadouts: [
      { aim9: 0, aim120: 0, aim7: 0, rockets: 24, rocketKind: 'hydra70' },
      { aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.3, 0.3] },
    ],
    loadouts2: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.3, 0.3], rockets: 24, rocketKind: 'hydra70' }],
    loadouts3: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.45, 0.45] }],
    loadouts4: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.3, 0.3], rockets: 24, rocketKind: 'hydra70' }],
  });
  AIRCRAFT.f9f = mkClassic({
    key: 'f9f', modelKey: 'f8e', classicGen: 1, carrierCapable: true,
    name: 'F9F-8 Cougar',
    desc: '미국 1세대 함재 전투기 / J48-P-8A · 20mm AN/M3 4문 · AIM-9B x4 · 2차대전 함대 강습 특화',
    emptyLb: 11866, fuelLb: 4600, wetN: 7250 * LBF, dryN: 7250 * LBF, abMul: 1.0,
    S: 31.3, cd0: 0.0182, k: 0.096, pr: 60 * D2R, rr: 182 * D2R, yr: 35 * D2R, hp: 122,
    gun: 760, gunName: 'AN/M3 20mm x4', gunRate: 68, gunDmg: 11.5,
    ammoNames: { aim9: 'AIM-9B' },
    loadouts: [
      { aim9: 4, aim9Type: 'aim9b', aim120: 0, aim7: 0 },
      { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, rockets: 16, rocketKind: 'hydra70' },
    ],
    loadouts2: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45], rockets: 16, rocketKind: 'hydra70' }],
    loadouts3: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45] }],
    loadouts4: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], rockets: 16, rocketKind: 'hydra70' }],
  });
  AIRCRAFT.fj4b = mkClassic({
    key: 'fj4b', modelKey: 'a4m', classicGen: 1, carrierCapable: true,
    name: 'FJ-4B Fury',
    desc: '미국 1세대 함재 공격기 / J65-W-16A · Colt Mk 12 20mm 4문 · 함대 폭격/로켓 특화',
    emptyLb: 13210, fuelLb: 5200, wetN: 7700 * LBF, dryN: 7700 * LBF, abMul: 1.0,
    S: 31.5, cd0: 0.0190, k: 0.100, pr: 56 * D2R, rr: 172 * D2R, yr: 34 * D2R, hp: 134,
    gun: 576, gunName: 'Colt Mk 12 20mm x4', gunRate: 66, gunDmg: 12.0,
    ammoNames: { aim9: 'AIM-9B' },
    loadouts: [
      { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, rockets: 24, rocketKind: 'hydra70' },
      { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
    ],
    loadouts2: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], rockets: 24, rocketKind: 'hydra70' }],
    loadouts3: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.45, 0.45] }],
    loadouts4: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 6, bombArms: [0.6, 0.6, 0.4, 0.4, 0.2, 0.2] }],
  });

  // 🇷🇺 RUS (2)
  AIRCRAFT.mig17f = mkClassic({
    key: 'mig17f', modelKey: 'mig21', classicGen: 1,
    name: 'MiG-17F Fresco',
    desc: '소련 1세대 공군 전투기 / VK-1F 애프터버너 · N-37 37mm + NR-23 23mm x2 · 초근접 선회 괴물',
    emptyLb: 8640, fuelLb: 3200, wetN: 7450 * LBF, dryN: 5730 * LBF, abMul: 2.2,
    S: 22.6, cd0: 0.0172, k: 0.090, pr: 68 * D2R, rr: 195 * D2R, yr: 38 * D2R, hp: 112,
    gun: 200, gunName: 'N-37 37mm + NR-23 23mm x2', gunRate: 34, gunDmg: 22.0,
    loadouts: [
      { aim9: 0, aim120: 0, aim7: 0 },
      { aim9: 0, aim120: 0, aim7: 0, rockets: 16, rocketKind: 's8kom' },
    ],
    loadouts2: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 2, bombArms: [0.45, 0.45], rockets: 16, rocketKind: 's8kom' }],
    loadouts3: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 2, bombArms: [0.45, 0.45] }],
    loadouts4: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 2, bombArms: [0.45, 0.45], rockets: 16, rocketKind: 's8kom' }],
  });
  AIRCRAFT.mig19s = mkClassic({
    key: 'mig19s', modelKey: 'mig21', classicGen: 2,
    name: 'MiG-19P Farmer',
    desc: '소련 2세대 쌍발 초음속 전투·공격기 / RD-9B x2 · NR-30 30mm x2 · 후방전용 R-3S · 로켓/폭탄 강습',
    emptyLb: 11400, fuelLb: 4100, wetN: 14300 * LBF, dryN: 11400 * LBF, abMul: 2.4,
    S: 25.0, cd0: 0.0178, k: 0.094, pr: 63 * D2R, rr: 185 * D2R, yr: 35 * D2R, hp: 124,
    gun: 140, gunName: 'NR-30 30mm x2', gunRate: 30, gunDmg: 24.5,
    ammoNames: { aim9: 'R-3S' },
    loadouts: [
      { aim9: 2, aim9Type: 'r3s', aim120: 0, aim7: 0 },
      { aim9: 2, aim9Type: 'r3s', aim120: 0, aim7: 0, rockets: 32, rocketKind: 's8kom' },
    ],
    loadouts2: [{ aim9: 2, aim9Type: 'r3s', aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 2, bombArms: [0.45, 0.45], rockets: 32, rocketKind: 's8kom' }],
    loadouts3: [{ aim9: 2, aim9Type: 'r3s', aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 2, bombArms: [0.45, 0.45] }],
    loadouts4: [{ aim9: 2, aim9Type: 'r3s', aim120: 0, aim7: 0, bomb: 'fab1500', bombs: 2, bombArms: [0.45, 0.45], rockets: 32, rocketKind: 's8kom' }],
  });

  // 🇰🇷 ROK (1)
  AIRCRAFT.f86f_rok = mkClassic(Object.assign({}, AIRCRAFT.f86f, {
    key: 'f86f_rok',
    name: 'F-86F 세이버 (ROKAF)',
    desc: '대한민국 공군 최초의 제트 전투기 / M3 12.7mm 6문 · AIM-9B x2 · 광학 리드 조준경',
  }));

  // 🇪🇺 EUR (4)
  AIRCRAFT.hunter_f6 = mkClassic({
    key: 'hunter_f6', modelKey: 'a4m', classicGen: 1,
    name: 'Hawker Hunter F.6',
    desc: '영국 1세대 공군 전투기 / Avon 207 · ADEN 30mm 4문(1세대 최강 화력) · AIM-9B x2',
    emptyLb: 14122, fuelLb: 4300, wetN: 10150 * LBF, dryN: 10150 * LBF, abMul: 1.0,
    S: 32.4, cd0: 0.0176, k: 0.094, pr: 60 * D2R, rr: 185 * D2R, yr: 35 * D2R, hp: 126,
    gun: 600, gunName: 'ADEN 30mm x4', gunRate: 80, gunDmg: 17.5,
    ammoNames: { aim9: 'AIM-9B' },
    loadouts: [
      { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0 },
      { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, rockets: 24, rocketKind: 'sneb68' },
    ],
    loadouts2: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45], rockets: 24, rocketKind: 'sneb68' }],
    loadouts3: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45] }],
    loadouts4: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] }],
  });
  AIRCRAFT.mystere4 = mkClassic({
    key: 'mystere4', modelKey: 'mirage3', classicGen: 1,
    name: 'Dassault Mystère IV A',
    desc: '프랑스 1세대 공군 공격·전투기 / Verdon 350 · DEFA 30mm x2 · SNEB 로켓·폭탄 강습',
    emptyLb: 12950, fuelLb: 4200, wetN: 7700 * LBF, dryN: 7700 * LBF, abMul: 1.0,
    S: 32.0, cd0: 0.0184, k: 0.096, pr: 58 * D2R, rr: 178 * D2R, yr: 34 * D2R, hp: 122,
    gun: 300, gunName: 'DEFA 551 30mm x2', gunRate: 44, gunDmg: 18.0,
    loadouts: [
      { aim9: 0, aim120: 0, aim7: 0, rockets: 36, rocketKind: 'sneb68' },
      { aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45], rockets: 18, rocketKind: 'sneb68' },
    ],
    loadouts2: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.3, 0.3], rockets: 18, rocketKind: 'sneb68' }],
    loadouts3: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45] }],
    loadouts4: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.3, 0.3], rockets: 18, rocketKind: 'sneb68' }],
  });
  AIRCRAFT.sea_hawk = mkClassic({
    key: 'sea_hawk', modelKey: 'a4m', classicGen: 1, carrierCapable: true,
    name: 'Hawker Sea Hawk FGA.6',
    desc: '영국 해군 1세대 함재 전투공격기 / Nene 103 · Hispano 20mm x4 · 2차대전 함대 강습 특화',
    emptyLb: 9280, fuelLb: 3900, wetN: 5200 * LBF, dryN: 5200 * LBF, abMul: 1.0,
    S: 25.8, cd0: 0.0185, k: 0.098, pr: 60 * D2R, rr: 180 * D2R, yr: 35 * D2R, hp: 118,
    gun: 800, gunName: 'Hispano Mk V 20mm x4', gunRate: 64, gunDmg: 11.2,
    loadouts: [
      { aim9: 0, aim120: 0, aim7: 0, rockets: 20, rocketKind: 'sneb68' },
      { aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45], rockets: 10, rocketKind: 'sneb68' },
    ],
    loadouts2: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.3, 0.3] }],
    loadouts3: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45] }],
    loadouts4: [{ aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.5, 0.5, 0.3, 0.3], rockets: 20, rocketKind: 'sneb68' }],
  });
  AIRCRAFT.j29f = mkClassic({
    key: 'j29f', modelKey: 'j35j', classicGen: 1,
    name: 'Saab J 29F Tunnan',
    desc: '스웨덴 1세대 후퇴익 전투기 / RM2B 애프터버너 · Akan 20mm x4 · Rb 24(AIM-9B) x2',
    emptyLb: 10680, fuelLb: 3600, wetN: 6170 * LBF, dryN: 4750 * LBF, abMul: 2.1,
    S: 24.1, cd0: 0.0178, k: 0.094, pr: 62 * D2R, rr: 186 * D2R, yr: 36 * D2R, hp: 118,
    gun: 720, gunName: 'Akan m/47C 20mm x4', gunRate: 68, gunDmg: 11.4,
    ammoNames: { aim9: 'AIM-9B' },
    loadouts: [
      { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0 },
      { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, rockets: 24, rocketKind: 'sneb68' },
    ],
    loadouts2: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45], rockets: 24, rocketKind: 'sneb68' }],
    loadouts3: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45] }],
    loadouts4: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45], rockets: 24, rocketKind: 'sneb68' }],
  });

  // 🇨🇳 CHN (2)
  AIRCRAFT.j5 = mkClassic(Object.assign({}, AIRCRAFT.mig17f, {
    key: 'j5',
    name: 'J-5 (歼-5)',
    desc: '중국 1세대 공군 전투기 / WP-5 · 37mm + 23mm x2 · 초근접 선회전 특화',
  }));
  AIRCRAFT.j6 = mkClassic(Object.assign({}, AIRCRAFT.mig19s, {
    key: 'j6',
    name: 'J-6 (歼-6)',
    desc: '중국 2세대 초음속 전투·공격기 / WP-6 x2 · 30mm x3 · PL-2(R-3S) x2 · 로켓/폭탄 강습',
    gun: 210, gunName: 'Type 30-1 30mm x3', gunRate: 42, gunDmg: 24.0,
  }));

  // 🇯🇵 JPN (1)
  AIRCRAFT.f86f_jp = mkClassic(Object.assign({}, AIRCRAFT.f86f, {
    key: 'f86f_jp',
    name: 'F-86F-40 Kyokko (JASDF)',
    desc: '일본 항공자위대 1세대 방공 전투기 / 연장주익 · M3 12.7mm 6문 · AIM-9B x2',
  }));

  // ── ★ 정찰기 (RECON) 4종: SR-71A / MiG-25RB / Tornado GR4A / J-8FR ──
  // 1) SR-71A Blackbird (J58-P4 x2, 공허 67,500 lb, 연료 80,000 lb, 마하 3.2+, 비무장, 저속 연료 누출 고증)
  AIRCRAFT.sr71a = {
    key: 'sr71a', name: 'SR-71A Blackbird', rwrDeg: 2.5,
ramRecovery: { startMach: 1.2, fullMach: 2.8, relief: 0.25, endMach: 3.5 },   // J58 블리드 바이패스: 고마하 램 압축이 고도 추력 감소를 상쇄 (공개 순항 Mach 3.2 @ 24km)
    desc: '전략 초고속 정찰기 / J58-P4 x2 · 마하 3.2 · 비무장 · R키 정찰포드(18/20km) · 저속 JP-7 누출',
    emptyLb: 67500, fuelLb: 80000, wetN: 68000 * LBF, dryN: 46000 * LBF,
    burnDry: 11.2, abMul: 2.35, S: 167.2, cd0: 0.0085, k: 0.085,
    clA: 3.1, clMax: 0.95, aStall: 14 * D2R, maxAoA: 17 * D2R, fcsAoA: 13.5 * D2R,
    pr: 28 * D2R, rr: 68 * D2R, yr: 18 * D2R, fcsG: 3.5, structG: 4.5, hp: 175, gearH: 2.55,
    gun: 0, gunName: '비무장 (정찰 전용)', gunRate: 0, gunDmg: 0,
    supercruise: false, stealthLock: 18000, noRadar: false, a2gOnlyRadar: true,
    isRecon: true, sr71ThermalSeal: true,
    reconSpec: {
      airMaxAltM: 18000, gndMaxAltM: 20000, dlMaxAltM: 24000,
      fovDeg: 14, scanAirSec: 2.5, scanGndSec: 3.2, lowAltBonusMul: 1.0,
      spawnAltM: 16000, spawnMach: 2.10, spawnThr: 1.0,
      podPitchDeg: 34, podMaxYawDeg: 75,
    },
    loadouts: [{ aim9: 0, aim120: 0, aim7: 0 }],
    loadouts2: [{ aim9: 0, aim120: 0, aim7: 0 }],
    loadouts3: [{ aim9: 0, aim120: 0, aim7: 0 }],
    loadouts4: [{ aim9: 0, aim120: 0, aim7: 0 }],
  };
  // 2) MiG-25RB Foxbat (요격 겸용 고속 정찰기 — 폭격 불가, R-15B-300 x2, 마하 3.0 리미터 / Shift+0 해제 시 마하 3.2 돌파 & 엔진 열손상/화재)
  AIRCRAFT.mig25rb = {
    key: 'mig25rb', name: 'MiG-25RB Foxbat', rwrDeg: 2.5,
    desc: '요격 겸용 초고속 정찰기 / R-15B-300 x2 · 마하 3.0 리미트(Shift+0 해제→M3.2) · R-60M · FAB-500',
    emptyLb: 44100, fuelLb: 33000, wetN: 49400 * LBF, dryN: 33000 * LBF,
    burnDry: 9.8, abMul: 2.65, S: 61.4, cd0: 0.0115, k: 0.092,
    clA: 3.4, clMax: 1.08, aStall: 15 * D2R, maxAoA: 18 * D2R, fcsAoA: 14.5 * D2R,
    pr: 36 * D2R, rr: 96 * D2R, yr: 22 * D2R, fcsG: 5.0, structG: 6.5, hp: 185, gearH: 2.25,
    gun: 0, gunName: '기총 미탑재', gunRate: 0, gunDmg: 0,
    isRecon: true, mig25MachLimit: 3.0, mig25MaxMach: 3.22,
    reconSpec: {
      airMaxAltM: 18000, gndMaxAltM: 20000, dlMaxAltM: 24000,
      fovDeg: 13, scanAirSec: 2.6, scanGndSec: 3.4, lowAltBonusMul: 1.0,
      spawnAltM: 14000, spawnMach: 1.75, spawnThr: 0.95,
      podPitchDeg: 26, podMaxYawDeg: 70,
    },
    ammoNames: { aim9: 'R-60M', aim7: 'R-27ER' },
    loadouts: [
      { aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 2, aim7Type: 'r27er' },
      { aim9: 4, aim9Type: 'r60m', aim120: 0, aim7: 0 },
    ],
    loadouts2: [{ aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 2, aim7Type: 'r27er' }],
    loadouts3: [{ aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 2, aim7Type: 'r27er' }],
    loadouts4: [{ aim9: 2, aim9Type: 'r60m', aim120: 0, aim7: 2, aim7Type: 'r27er' }],
  };
  // 3) Panavia Tornado GR4A (초저공 TFR 고속 침투 정찰기 — 기관포 제거+TIRRS 적외선 정찰장비, 가변익, 저공 스캔 보너스)
  AIRCRAFT.tornado_gr4a = {
    key: 'tornado_gr4a', name: 'Tornado GR4A', rwrDeg: 1.3,
    desc: '초저공 TFR 전술정찰기 / 가변익 · TIRRS 광각 정찰(저공 스캔 +35%) · BOZ-107 대량 기만체 · 자위 IR x2',
    emptyLb: 30600, fuelLb: 11200, wetN: 34400 * LBF, dryN: 19600 * LBF,
    burnDry: 4.5, abMul: 2.25, S: 26.6, cd0: 0.0175, k: 0.088,
    clA: 4.1, clMax: 1.38, aStall: 17 * D2R, maxAoA: 21 * D2R, fcsAoA: 16.5 * D2R,
    pr: 52 * D2R, rr: 148 * D2R, yr: 30 * D2R, fcsG: 7.5, structG: 9.5, hp: 165, gearH: 1.92,
    gun: 0, gunName: '기관포 제거 (TIRRS 탑재)', gunRate: 0, gunDmg: 0,
    hasJammer: true, a2gOnlyRadar: true, isRecon: true, hasThrustReverser: true,
    swing: { min: 25, max: 67, rate: 8.2, presets: [25, 45, 67], cd0Max: 0.0138, clAMax: 3.1, aStallMax: 14 * D2R, clMaxMax: 1.05, maxAoAMax: 18 * D2R, rollMul: 1.18, autoMachMin: 0.52, autoMachMax: 1.10 },
    reconSpec: {
      airMaxAltM: 15000, gndMaxAltM: 16000, dlMaxAltM: 20000,
      fovDeg: 20, scanAirSec: 2.2, scanGndSec: 2.6, lowAltBonusMul: 1.35, lowAltThreshM: 1800,
      spawnAltM: 4500, spawnMach: 0.90, spawnThr: 0.85,
      podPitchDeg: 16, podMaxYawDeg: 85,
    },
    ammoNames: { aim9: 'AIM-9M' },
    loadouts: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0 }],
    loadouts2: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0 }],
    loadouts3: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0 }],
    loadouts4: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0 }],
  };
  // 4) Shenyang J-8FR (J-8F 기반 전투 겸용 정찰기 — 단거리 IR + 중거리 능동 PL-12 운용, 대신 저속·저유효고도)
  AIRCRAFT.j8fr = {
    key: 'j8fr', name: 'J-8FR Finback-B', rwrDeg: 2.4,
    desc: '전투 겸용 전술정찰기 / WP-13BII x2 · PL-5E/10 + PL-12 운용 · 정찰포드(14/16km)',
    emptyLb: 22900, fuelLb: 9200, wetN: 30900 * LBF, dryN: 21200 * LBF,
    burnDry: 4.8, abMul: 2.35, S: 42.2, cd0: 0.0168, k: 0.094,
    clA: 3.8, clMax: 1.24, aStall: 16 * D2R, maxAoA: 20 * D2R, fcsAoA: 15.5 * D2R,
    pr: 50 * D2R, rr: 142 * D2R, yr: 28 * D2R, fcsG: 7.0, structG: 9.0, hp: 150, gearH: 1.95,
    gun: 0, gunName: '기관포 제거 (정찰 베이)', gunRate: 0, gunDmg: 0,
    isRecon: true,
    reconSpec: {
      airMaxAltM: 14000, gndMaxAltM: 16000, dlMaxAltM: 20000,
      fovDeg: 15, scanAirSec: 2.5, scanGndSec: 3.2, lowAltBonusMul: 1.0,
      spawnAltM: 9500, spawnMach: 1.15, spawnThr: 0.88,
      podPitchDeg: 20, podMaxYawDeg: 75,
    },
    ammoNames: { aim9: 'PL-5E II', aim120: 'PL-12' },
    loadouts: [
      { aim9: 2, aim9Type: 'pl5e', aim120: 2, aim120Type: 'pl12', aim7: 0 },
      { aim9: 4, aim9Type: 'pl5e', aim120: 0, aim7: 0 },
    ],
    loadouts2: [{ aim9: 2, aim9Type: 'pl5e', aim120: 2, aim120Type: 'pl12', aim7: 0 }],
    loadouts3: [{ aim9: 2, aim9Type: 'pl5e', aim120: 2, aim120Type: 'pl12', aim7: 0 }],
    loadouts4: [{ aim9: 2, aim9Type: 'pl5e', aim120: 2, aim120Type: 'pl12', aim7: 0 }],
  };

  // 정찰기 4종 프로파일·익형·레이더·데이터링크·HMD·TFR 일괄 등록
  const reconMeta = {
    sr71a:        { wing: 'DOUBLE_DELTA', dl: 'LINK16', r: { gen: 'AESA', radar: 'AN/ASQ-181 SAR/EO Recon', detRangeM: 180000, lockRangeM: 120000, fovDeg: 60, lookDownMul: 0.95, stealthDetMul: 1.35, lpi: true, a2gOnly: true, gmti: true, gmtiRangeM: 165000, notchGateMs: 14, notchBlockT: 1.4 } },
    mig25rb:      { wing: 'TRAPEZOIDAL',  dl: 'TKS2',   r: { gen: 'MECH', radar: 'RP-25M Sapfir-25 + SRS-9', detRangeM: 125000, lockRangeM: 88000, fovDeg: 55, lookDownMul: 0.80, stealthDetMul: 0.90, lpi: false, gmti: true, gmtiRangeM: 110000, notchGateMs: 32, notchBlockT: 2.2 } },
    tornado_gr4a: { wing: 'SWING_WING',   dl: 'LINK16', r: { gen: 'MECH', radar: 'TFR / TIRRS Recon Suite', detRangeM: 90000, lockRangeM: 60000, fovDeg: 65, lookDownMul: 0.92, stealthDetMul: 0.95, lpi: false, a2gOnly: true, gmti: true, gmtiRangeM: 95000, notchGateMs: 30, notchBlockT: 2.1 } },
    j8fr:         { wing: 'TAILED_DELTA', dl: 'JIDS',   r: { gen: 'MECH', radar: 'Type 1492 PD + Recon Pod', detRangeM: 95000, lockRangeM: 70000, fovDeg: 55, lookDownMul: 0.84, stealthDetMul: 0.92, lpi: false, gmti: true, gmtiRangeM: 80000, notchGateMs: 28, notchBlockT: 2.0 } },
  };
  for (const [rk, rm] of Object.entries(reconMeta)) {
    if (typeof AIRCRAFT_WING_TYPE !== 'undefined') AIRCRAFT_WING_TYPE[rk] = rm.wing;
    if (typeof RADAR_PROFILE !== 'undefined') RADAR_PROFILE[rk] = rm.r;
    if (typeof AIRCRAFT_DATALINK !== 'undefined') AIRCRAFT_DATALINK[rk] = rm.dl;
    if (typeof AIRCRAFT_CLASS !== 'undefined') AIRCRAFT_CLASS[rk] = { cat: 'RECON', sub: '전술·전략 정찰기' };
    if (typeof NO_HMD_AIRCRAFT !== 'undefined') NO_HMD_AIRCRAFT.add(rk);
    if (typeof ACE_PLAYABLE !== 'undefined') ACE_PLAYABLE[rk] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  }
  if (typeof TFR_SPEC !== 'undefined' && Array.isArray(TFR_SPEC.capableAc) && !TFR_SPEC.capableAc.includes('tornado_gr4a')) {
    TFR_SPEC.capableAc.push('tornado_gr4a');
  }

  // ── ★ F-117A Nighthawk (4세대 스텔스 야간 침투 타격기 · PENETRATOR) 등록 ──
  AIRCRAFT.f117a = {
    key: 'f117a', rwrDeg: 1.5,
    name: 'F-117A Nighthawk',
    desc: '스텔스 야간 침투 타격기 / GE F404-F1D2 x2(비AB · M0.92) · 내부 무장창 GBU-27 x2 · 레이더/기총/AAM 없음 · FLIR/DLIR 광학 조준',
    emptyLb: 29500,
    fuelLb: 18000,
    wetN: 21600 * LBF,
    dryN: 21600 * LBF,
    burnDry: 3.1,
    abMul: 1.0,
    noAb: true,
    supercruise: false,
    S: 73.0,
    cd0: 0.0235,
    k: 0.115,
    clA: 3.3,
    clMax: 1.18,
    aStall: 16 * D2R,
    maxAoA: 19 * D2R,
    fcsAoA: 15.5 * D2R,
    pr: 42 * D2R,
    rr: 118 * D2R,
    yr: 22 * D2R,
    fcsG: 6.0,
    structG: 8.0,
    hp: 155,
    gearH: 1.95,
    gun: 0,
    gunName: '기총 미탑재 (스텔스 전용)',
    gunRate: 0,
    gunDmg: 0,
    stealthLock: 4200,
    noRadar: true,
    hasIrst: true,
    hasTgp: true,
    tgpName: 'FLIR/DLIR 적외선·레이저 표적 지시기',
    cm: 60,
    ammoNames: { gbu27: 'GBU-27 Paveway III', gbu31: 'GBU-31 JDAM' },
    loadouts: [
      { aim9: 0, aim120: 0, aim7: 0, gbu27: 2 },
      { aim9: 0, aim120: 0, aim7: 0, gbu31: 2 },
    ],
    loadouts2: [
      { aim9: 0, aim120: 0, aim7: 0, gbu27: 2 },
      { aim9: 0, aim120: 0, aim7: 0, gbu31: 2 },
    ],
    loadouts3: [
      { aim9: 0, aim120: 0, aim7: 0, gbu27: 2 },
      { aim9: 0, aim120: 0, aim7: 0, gbu31: 2 },
    ],
    loadouts4: [
      { aim9: 0, aim120: 0, aim7: 0, gbu27: 2 },
      { aim9: 0, aim120: 0, aim7: 0, gbu31: 2 },
    ],
  };
  if (typeof AIRCRAFT_WING_TYPE !== 'undefined') AIRCRAFT_WING_TYPE.f117a = 'STEALTH_DELTA';
  if (typeof AIRCRAFT_DATALINK !== 'undefined') AIRCRAFT_DATALINK.f117a = 'NONE';
  if (typeof AIRCRAFT_CLASS !== 'undefined') AIRCRAFT_CLASS.f117a = { cat: 'PENETRATOR', sub: '스텔스 야간 침투 타격기' };
  if (typeof NO_HMD_AIRCRAFT !== 'undefined') NO_HMD_AIRCRAFT.add('f117a');
  if (typeof ACE_PLAYABLE !== 'undefined') ACE_PLAYABLE.f117a = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

  // ── ★ 진영별 공격헬기 · 수송헬기 6종 등록 (전용 헬기 물리 엔진 isHeli: true) ──
  AIRCRAFT.ah64e = {
    key: 'ah64e', name: 'AH-64E Apache Guardian',
    desc: '미 육군 롱보우 공격헬기 / T700-701D 쌍발 · AGM-114 Hellfire · M230 30mm · 버디 레이징',
    isHeli: true, isAttackHeli: true,
    emptyLb: 11387, fuelLb: 2540,
    wetN: 29500 * LBF, dryN: 24800 * LBF,
    burnDry: 0.42, abMul: 1.0, noAb: true, supercruise: false,
    S: 42.0, cd0: 0.048, k: 0.14,
    clA: 3.4, clMax: 1.4, aStall: 22 * D2R, maxAoA: 26 * D2R, fcsAoA: 24 * D2R,
    pr: 52 * D2R, rr: 84 * D2R, yr: 95 * D2R,
    fcsG: 3.5, structG: 4.5, hp: 235, gearH: 2.15,
    gun: 1200, gunName: 'M230 30mm Chain Gun', gunRate: 10.4, gunDmg: 30,
    noRadar: false, hasGmti: true, hasIrst: true, hasTgp: true,
    tgpName: 'M-TADS/PNVS (Arrowhead)', dircm: true, cm: 90,
    rotorSpec: { maxLiftN: 132000, maxSpeedMs: 84, cruiseSpeedMs: 74, hoverThrottle: 0.50, maxPitchDeg: 44, maxRollDeg: 54, yawRateDeg: 95, coaxial: false, blades: 4, rotorRadiusM: 7.32, etlSpeedMs: 11, vrsSinkMs: -6.5, autoHoverDamp: 3.4 },
    ammoNames: { aim9: 'AIM-92 Stinger', agm: 'AGM-114L/R Hellfire' },
    loadouts:  [{ aim9: 4, aim9Type: 'stinger', aim120: 0, aim7: 0, agm: 8, agmKind: 'hellfire', rockets: 38, rocketKind: 'hydra70' }],
    loadouts2: [{ aim9: 4, aim9Type: 'stinger', aim120: 0, aim7: 0, agm: 12, agmKind: 'hellfire', rockets: 19, rocketKind: 'hydra70' }],
    loadouts3: [{ aim9: 4, aim9Type: 'stinger', aim120: 0, aim7: 0, agm: 8, agmKind: 'hellfire', rockets: 38, rocketKind: 'hydra70' }],
    loadouts4: [{ aim9: 4, aim9Type: 'stinger', aim120: 0, aim7: 0, agm: 12, agmKind: 'hellfire', rockets: 19, rocketKind: 'hydra70' }],
  };

  AIRCRAFT.uh60m = {
    key: 'uh60m', name: 'UH-60M Black Hawk',
    desc: '미 육군 전술 수송·공병 헬기 / 활주로 2.5배 긴급복구 · FARP 야전보급 · EW 비콘 전개',
    isHeli: true, isTransportHeli: true,
    emptyLb: 10624, fuelLb: 2450,
    wetN: 28000 * LBF, dryN: 24000 * LBF,
    burnDry: 0.40, abMul: 1.0, noAb: true, supercruise: false,
    S: 44.0, cd0: 0.052, k: 0.14,
    clA: 3.2, clMax: 1.35, aStall: 22 * D2R, maxAoA: 25 * D2R, fcsAoA: 22 * D2R,
    pr: 44 * D2R, rr: 68 * D2R, yr: 80 * D2R,
    fcsG: 3.0, structG: 4.0, hp: 260, gearH: 2.45,
    gun: 3000, gunName: 'M134D 7.62mm Minigun x2', gunRate: 30, gunDmg: 8,
    noRadar: true, hasIrst: false, hasTgp: false, dircm: true, cm: 120,
    rotorSpec: { maxLiftN: 126000, maxSpeedMs: 82, cruiseSpeedMs: 72, hoverThrottle: 0.50, maxPitchDeg: 38, maxRollDeg: 48, yawRateDeg: 80, coaxial: false, blades: 4, rotorRadiusM: 8.18, etlSpeedMs: 11, vrsSinkMs: -6.2, autoHoverDamp: 3.6 },
    ammoNames: { agm: 'AGM-114L/R Hellfire' },
    loadouts:  [{ aim9: 0, aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70' }],
    loadouts2: [{ aim9: 0, aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70', agm: 4, agmKind: 'hellfire' }],
    loadouts3: [{ aim9: 0, aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70' }],
    loadouts4: [{ aim9: 0, aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70', agm: 4, agmKind: 'hellfire' }],
  };

  AIRCRAFT.ka52 = {
    key: 'ka52', name: 'Ka-52 Alligator',
    desc: '러시아 동축반전 공격헬기 / VK-2500 쌍발 · 9K121 Vikhr-1 x12 · 2A42 30mm · L370 Vitebsk DIRCM',
    isHeli: true, isAttackHeli: true,
    emptyLb: 16975, fuelLb: 3280,
    wetN: 36500 * LBF, dryN: 31500 * LBF,
    burnDry: 0.48, abMul: 1.0, noAb: true, supercruise: false,
    S: 46.0, cd0: 0.046, k: 0.14,
    clA: 3.5, clMax: 1.45, aStall: 22 * D2R, maxAoA: 26 * D2R, fcsAoA: 24 * D2R,
    pr: 56 * D2R, rr: 92 * D2R, yr: 110 * D2R,
    fcsG: 3.6, structG: 4.6, hp: 255, gearH: 2.35,
    gun: 460, gunName: '2A42 30mm Autocannon', gunRate: 9.2, gunDmg: 34,
    noRadar: false, hasGmti: true, hasIrst: true, hasTgp: true,
    tgpName: 'GOES-451 광학·레이저 조준기', dircm: true, cm: 128,
    rotorSpec: { maxLiftN: 162000, maxSpeedMs: 86, cruiseSpeedMs: 75, hoverThrottle: 0.50, maxPitchDeg: 46, maxRollDeg: 58, yawRateDeg: 110, coaxial: true, blades: 3, rotorRadiusM: 7.25, etlSpeedMs: 11, vrsSinkMs: -6.8, autoHoverDamp: 3.5 },
    ammoNames: { aim9: '9K338 Igla-S', vikhr: '9K121 Vikhr-1' },
    loadouts:  [{ aim9: 4, aim9Type: 'igla_s', aim120: 0, aim7: 0, vikhr: 12, rockets: 40, rocketKind: 's8kom' }],
    loadouts2: [{ aim9: 4, aim9Type: 'igla_s', aim120: 0, aim7: 0, vikhr: 12, rockets: 40, rocketKind: 's8kom' }],
    loadouts3: [{ aim9: 4, aim9Type: 'igla_s', aim120: 0, aim7: 0, vikhr: 12, rockets: 40, rocketKind: 's8kom' }],
    loadouts4: [{ aim9: 4, aim9Type: 'igla_s', aim120: 0, aim7: 0, vikhr: 12, rockets: 40, rocketKind: 's8kom' }],
  };

  AIRCRAFT.mi8amtsh = {
    key: 'mi8amtsh', name: 'Mi-8AMTSh Terminator',
    desc: '러시아 무장 수송·공병 헬기 / 활주로 2.5배 긴급복구 · FARP 야전보급 · S-8KOM & Igla-S 자위',
    isHeli: true, isTransportHeli: true,
    emptyLb: 16200, fuelLb: 4100,
    wetN: 37500 * LBF, dryN: 32500 * LBF,
    burnDry: 0.52, abMul: 1.0, noAb: true, supercruise: false,
    S: 54.0, cd0: 0.056, k: 0.15,
    clA: 3.1, clMax: 1.32, aStall: 22 * D2R, maxAoA: 24 * D2R, fcsAoA: 22 * D2R,
    pr: 40 * D2R, rr: 62 * D2R, yr: 72 * D2R,
    fcsG: 2.8, structG: 3.8, hp: 295, gearH: 2.75,
    gun: 500, gunName: 'UPK-23-250 23mm Pod x2', gunRate: 18, gunDmg: 16,
    noRadar: true, hasIrst: false, hasTgp: false, dircm: true, cm: 128,
    rotorSpec: { maxLiftN: 168000, maxSpeedMs: 74, cruiseSpeedMs: 65, hoverThrottle: 0.50, maxPitchDeg: 34, maxRollDeg: 44, yawRateDeg: 72, coaxial: false, blades: 5, rotorRadiusM: 10.65, etlSpeedMs: 10.5, vrsSinkMs: -5.8, autoHoverDamp: 3.5 },
    ammoNames: { aim9: '9K338 Igla-S', vikhr: '9K121 Vikhr-1' },
    loadouts:  [{ aim9: 4, aim9Type: 'igla_s', aim120: 0, aim7: 0, rockets: 40, rocketKind: 's8kom' }],
    loadouts2: [{ aim9: 4, aim9Type: 'igla_s', aim120: 0, aim7: 0, rockets: 40, rocketKind: 's8kom', vikhr: 4 }],
    loadouts3: [{ aim9: 4, aim9Type: 'igla_s', aim120: 0, aim7: 0, rockets: 40, rocketKind: 's8kom' }],
    loadouts4: [{ aim9: 4, aim9Type: 'igla_s', aim120: 0, aim7: 0, rockets: 40, rocketKind: 's8kom', vikhr: 4 }],
  };

  AIRCRAFT.z10me = {
    key: 'z10me', name: 'Z-10ME',
    desc: '중국 최신 개량 공격헬기 / 마스트 MMW 레이더 · AKD-10 · TY-90 헬기 공중전 AAM · PX-10A 23mm',
    isHeli: true, isAttackHeli: true,
    emptyLb: 11240, fuelLb: 2420,
    wetN: 28500 * LBF, dryN: 24200 * LBF,
    burnDry: 0.41, abMul: 1.0, noAb: true, supercruise: false,
    S: 40.0, cd0: 0.046, k: 0.14,
    clA: 3.4, clMax: 1.42, aStall: 22 * D2R, maxAoA: 26 * D2R, fcsAoA: 24 * D2R,
    pr: 54 * D2R, rr: 88 * D2R, yr: 98 * D2R,
    fcsG: 3.5, structG: 4.5, hp: 225, gearH: 2.10,
    gun: 500, gunName: 'PX-10A 23mm Chin Cannon', gunRate: 11, gunDmg: 24,
    noRadar: false, hasGmti: true, hasIrst: true, hasTgp: true,
    tgpName: 'YH-96 광학·레이저 조준 포드', dircm: true, cm: 96,
    rotorSpec: { maxLiftN: 128000, maxSpeedMs: 85, cruiseSpeedMs: 75, hoverThrottle: 0.50, maxPitchDeg: 45, maxRollDeg: 56, yawRateDeg: 98, coaxial: false, blades: 5, rotorRadiusM: 6.50, etlSpeedMs: 11, vrsSinkMs: -6.5, autoHoverDamp: 3.5 },
    ammoNames: { aim9: 'TY-90', agm: 'AKD-10' },
    loadouts:  [{ aim9: 4, aim9Type: 'ty90', aim120: 0, aim7: 0, agm: 8, agmKind: 'akd10', rockets: 14, rocketKind: 'type90' }],
    loadouts2: [{ aim9: 4, aim9Type: 'ty90', aim120: 0, aim7: 0, agm: 8, agmKind: 'akd10', rockets: 14, rocketKind: 'type90' }],
    loadouts3: [{ aim9: 4, aim9Type: 'ty90', aim120: 0, aim7: 0, agm: 8, agmKind: 'akd10', rockets: 14, rocketKind: 'type90' }],
    loadouts4: [{ aim9: 4, aim9Type: 'ty90', aim120: 0, aim7: 0, agm: 8, agmKind: 'akd10', rockets: 14, rocketKind: 'type90' }],
  };

  AIRCRAFT.z20 = {
    key: 'z20', name: 'Z-20',
    desc: '중국 다목적 전술 수송·공병 헬기 / 5엽 로터 · 활주로 2.5배 긴급복구 · FARP 야전보급 · EW 비콘',
    isHeli: true, isTransportHeli: true,
    emptyLb: 11020, fuelLb: 2540,
    wetN: 29200 * LBF, dryN: 25000 * LBF,
    burnDry: 0.41, abMul: 1.0, noAb: true, supercruise: false,
    S: 44.0, cd0: 0.051, k: 0.14,
    clA: 3.2, clMax: 1.35, aStall: 22 * D2R, maxAoA: 25 * D2R, fcsAoA: 22 * D2R,
    pr: 45 * D2R, rr: 70 * D2R, yr: 82 * D2R,
    fcsG: 3.0, structG: 4.0, hp: 265, gearH: 2.45,
    gun: 3000, gunName: 'CS/LM12 7.62mm Gatling x2', gunRate: 28, gunDmg: 8,
    noRadar: true, hasIrst: false, hasTgp: false, dircm: true, cm: 120,
    rotorSpec: { maxLiftN: 130000, maxSpeedMs: 82, cruiseSpeedMs: 72, hoverThrottle: 0.50, maxPitchDeg: 38, maxRollDeg: 48, yawRateDeg: 82, coaxial: false, blades: 5, rotorRadiusM: 8.10, etlSpeedMs: 11, vrsSinkMs: -6.2, autoHoverDamp: 3.6 },
    ammoNames: { aim9: 'TY-90', agm: 'AKD-10' },
    loadouts:  [{ aim9: 2, aim9Type: 'ty90', aim120: 0, aim7: 0, rockets: 14, rocketKind: 'type90' }],
    loadouts2: [{ aim9: 2, aim9Type: 'ty90', aim120: 0, aim7: 0, rockets: 14, rocketKind: 'type90', agm: 4, agmKind: 'akd10' }],
    loadouts3: [{ aim9: 2, aim9Type: 'ty90', aim120: 0, aim7: 0, rockets: 14, rocketKind: 'type90' }],
    loadouts4: [{ aim9: 2, aim9Type: 'ty90', aim120: 0, aim7: 0, rockets: 14, rocketKind: 'type90', agm: 4, agmKind: 'akd10' }],
  };

  // CH-53K King Stallion: 공허중량 43,878lb · 내부연료 15,545lb · T408 7,500shp 3기 · 최대이륙 88,000lb (Wikipedia "Sikorsky CH-53K King Stallion")
  //  방어: LAIRCM(DIRCM) · 레이더 경보 수신기 · 기만체 (DOT&E 연례보고서) / 무장: GAU-21 12.7mm 도어 · 램프 총좌
  AIRCRAFT.ch53k = {
    key: 'ch53k', name: 'CH-53K King Stallion',
    desc: '미 해병대 3발 대형 수송헬기 / 고속 · 엔진 상실에 강함 · GAU-21 총좌 3문 · LAIRCM',
    isHeli: true, isTransportHeli: true,
    emptyLb: 43878, fuelLb: 15545,
    wetN: 100000 * LBF, dryN: 86000 * LBF,
    burnDry: 1.6, abMul: 1.0, noAb: true, supercruise: false,
    S: 90.0, cd0: 0.055, k: 0.14,
    clA: 3.1, clMax: 1.3, aStall: 20 * D2R, maxAoA: 23 * D2R, fcsAoA: 20 * D2R,
    pr: 30 * D2R, rr: 44 * D2R, yr: 52 * D2R,
    fcsG: 2.5, structG: 3.5, hp: 420, gearH: 2.9,
    gun: 1800, gunName: 'GAU-21 12.7mm x3', gunRate: 36, gunDmg: 16,
    noRadar: true, hasIrst: false, hasTgp: false, dircm: true, cm: 180,
    rotorSpec: { maxLiftN: 390000, maxSpeedMs: 90, cruiseSpeedMs: 87, hoverThrottle: 0.50, maxPitchDeg: 32, maxRollDeg: 36, yawRateDeg: 45, coaxial: false, blades: 7, rotorRadiusM: 12.04, etlSpeedMs: 12, vrsSinkMs: -6.0, autoHoverDamp: 3.8, respMul: 0.55 },
    ammoNames: {},
    loadouts:  [{ aim9: 0, aim120: 0, aim7: 0 }],
    loadouts2: [{ aim9: 0, aim120: 0, aim7: 0 }],
    loadouts3: [{ aim9: 0, aim120: 0, aim7: 0 }],
    loadouts4: [{ aim9: 0, aim120: 0, aim7: 0 }],
  };
  const _heliWingKeys = ['ah64e', 'uh60m', 'ka52', 'mi8amtsh', 'z10me', 'z20', 'ch53k'];
  const _heliDlMap = { ch53k: 'LINK16', ah64e: 'LINK16', uh60m: 'LINK16', ka52: 'TKS2', mi8amtsh: 'TKS2', z10me: 'JIDS', z20: 'JIDS' };
  const _heliRadarMap = {
    ah64e:    { gen: 'AESA', radar: 'AN/APG-78 Longbow MMW', detRangeM: 16000, lockRangeM: 12000, fovDeg: 90, lookDownMul: 0.98, stealthDetMul: 0.85, lpi: true,  a2gOnly: false, gmti: true, gmtiRangeM: 14000, notchGateMs: 14, notchBlockT: 1.4 },
    ka52:     { gen: 'PESA', radar: 'FH01 Arbalet-52',       detRangeM: 25000, lockRangeM: 15000, fovDeg: 60, lookDownMul: 0.92, stealthDetMul: 0.80, lpi: false, a2gOnly: false, gmti: true, gmtiRangeM: 20000, notchGateMs: 18, notchBlockT: 1.6 },
    z10me:    { gen: 'AESA', radar: 'MMW Fire-Control Radar',detRangeM: 14000, lockRangeM: 10000, fovDeg: 75, lookDownMul: 0.95, stealthDetMul: 0.80, lpi: true,  a2gOnly: false, gmti: true, gmtiRangeM: 12000, notchGateMs: 16, notchBlockT: 1.5 },
    uh60m:    { gen: 'NONE', radar: 'NONE',                  detRangeM: 0,     lockRangeM: 0,     fovDeg: 0,  lookDownMul: 0.0,  stealthDetMul: 0.0,  lpi: false, a2gOnly: false, gmti: false, gmtiRangeM: 0, notchGateMs: 45, notchBlockT: 2.8 },
    mi8amtsh: { gen: 'NONE', radar: 'NONE',                  detRangeM: 0,     lockRangeM: 0,     fovDeg: 0,  lookDownMul: 0.0,  stealthDetMul: 0.0,  lpi: false, a2gOnly: false, gmti: false, gmtiRangeM: 0, notchGateMs: 45, notchBlockT: 2.8 },
    z20:      { gen: 'NONE', radar: 'NONE',                  detRangeM: 0,     lockRangeM: 0,     fovDeg: 0,  lookDownMul: 0.0,  stealthDetMul: 0.0,  lpi: false, a2gOnly: false, gmti: false, gmtiRangeM: 0, notchGateMs: 45, notchBlockT: 2.8 },
    ch53k:    { gen: 'NONE', radar: 'NONE',                  detRangeM: 0,     lockRangeM: 0,     fovDeg: 0,  lookDownMul: 0.0,  stealthDetMul: 0.0,  lpi: false, a2gOnly: false, gmti: false, gmtiRangeM: 0, notchGateMs: 45, notchBlockT: 2.8 },
  };
  // 헬기 RWR: 기종명은 실기 근거가 확실한 것(APR-39, L-150)만 적고 나머지는 일반 명칭. rwrDeg 누락 시 RWR 방위가 NaN이 된다.
  const _heliRwrDeg = { ch53k: 2.5, ah64e: 2.0, uh60m: 2.5, ka52: 2.2, mi8amtsh: 3.0, z10me: 2.0, z20: 2.5 };
  const _heliRwrMap = {
    ah64e:    { type: 'DIGITAL', model: 'AN/APR-39A(V)4', short: 'APR-39', evasionTier: 3 },
    uh60m:    { type: 'DIGITAL', model: 'AN/APR-39A(V)1', short: 'APR-39', evasionTier: 2 },
    ka52:     { type: 'DIGITAL', model: 'L-150 Pastel', short: 'L-150', evasionTier: 3 },
    mi8amtsh: { type: 'DIGITAL', model: '헬기용 수동 경보 수신기', short: 'RWR', evasionTier: 2 },
    z10me:    { type: 'DIGITAL', model: '헬기용 수동 경보 수신기', short: 'RWR', evasionTier: 3 },
    z20:      { type: 'DIGITAL', model: '헬기용 수동 경보 수신기', short: 'RWR', evasionTier: 2 },
    ch53k:    { type: 'DIGITAL', model: '헬기용 수동 경보 수신기', short: 'RWR', evasionTier: 3 },
  };
  for (const hk of _heliWingKeys) {
    if (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[hk] && !Number.isFinite(AIRCRAFT[hk].rwrDeg)) AIRCRAFT[hk].rwrDeg = _heliRwrDeg[hk];
    if (typeof AIRCRAFT_RWR !== 'undefined' && !AIRCRAFT_RWR[hk]) AIRCRAFT_RWR[hk] = _heliRwrMap[hk];
    if (typeof AIRCRAFT_WING_TYPE !== 'undefined') AIRCRAFT_WING_TYPE[hk] = 'ROTORCRAFT';
    if (typeof AIRCRAFT_DATALINK !== 'undefined') AIRCRAFT_DATALINK[hk] = _heliDlMap[hk];
    if (typeof RADAR_PROFILE !== 'undefined' && _heliRadarMap[hk]) RADAR_PROFILE[hk] = _heliRadarMap[hk];
    if (typeof ACE_PLAYABLE !== 'undefined') ACE_PLAYABLE[hk] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  }
})();

// RWR 등록 보강: AIRCRAFT_RWR에 없으면 조용히 DIGITAL 3등급이 된다 (IMPLEMENTATION_SPEC §9.1). 변형기는 원형기 항목을 복사한다.
(function registerMissingRwr() {
  if (typeof AIRCRAFT_RWR === 'undefined') return;
  const copy = (k, from) => { if (!AIRCRAFT_RWR[k] && AIRCRAFT_RWR[from]) AIRCRAFT_RWR[k] = Object.assign({}, AIRCRAFT_RWR[from]); };
  copy('tornado_gr4a', 'tornado_gr4');
  copy('su24mp', 'su24');
  copy('f35a_rok', 'f35a');
  copy('j15dt', 'j16d');
  copy('mig25rb', 'mig21');   // SPO-10 계열 아날로그 경보기
  copy('j8fr', 'j7e');        // J-7E와 같은 아날로그 경보기
  const add = (k, spec) => { if (!AIRCRAFT_RWR[k]) AIRCRAFT_RWR[k] = spec; };
  add('b2a', { type: 'DIGITAL', model: 'AN/APR-50', short: 'APR-50', evasionTier: 4 });
  add('sr71a', { type: 'WEST_ANALOG', model: '수동 경보 수신기·ECM 스위트', short: 'RWR', noThreatId: true, coarseAzDeg: 15, evasionTier: 1 });
  add('f117a', { type: 'DIGITAL', model: '수동 경보 수신기', short: 'RWR', evasionTier: 3 });
})();
// 최종 설명 텍스트 외부 괄호 정화 (AC_FLAVOR/WPN_FLAVOR는 data/flavor.js에 최종 정화본 수록)
(function sanitizeFinalDescriptions() {
  const cleanDesc = (typeof stripOuterParentheses === "function") ? stripOuterParentheses : (s) => s;
  if (typeof AIRCRAFT !== "undefined") {
    for (const k of Object.keys(AIRCRAFT)) {
      const a = AIRCRAFT[k];
      if (!a) continue;
      if (typeof a.desc === "string") a.desc = cleanDesc(a.desc);
      if (typeof a.special === "string") a.special = cleanDesc(a.special);
    }
  }
  if (typeof THROTTLE_AIRBRAKE_PROFILE !== "undefined") {
    for (const k of Object.keys(THROTTLE_AIRBRAKE_PROFILE)) {
      const t = THROTTLE_AIRBRAKE_PROFILE[k];
      if (t && typeof t.desc === "string") t.desc = cleanDesc(t.desc);
    }
  }
  if (typeof SPEED_AGILITY_PROFILE !== "undefined") {
    for (const k of Object.keys(SPEED_AGILITY_PROFILE)) {
      const s = SPEED_AGILITY_PROFILE[k];
      if (s && typeof s.label === "string") s.label = cleanDesc(s.label);
    }
  }
})();

