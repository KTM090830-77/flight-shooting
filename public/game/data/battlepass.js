// [data/battlepass.js] 멀티플레이 웨이브 배틀패스 프레임워크 (Wave 1: S1 SKY DOMINION + S2 CRIMSON HORIZON / Wave 2: S3 PHANTOM MERIDIAN + S4 IRON TEMPEST)
//  - 동시 출시 2시즌 중 원하는 시즌을 시즌 티켓으로 먼저 해금하여 진행 (FOMO 제거)
//  - 어느 시즌이든 Tier 30 최종 기체 달성 시 '시즌 해금 티켓 +1' 자동 지급 → 다른 시즌 즉시 해금 가능!

const BP_STORAGE_KEY = 'fs_mp_battlepass_v1';

// S1 기본 정의 (하위 호환용 BP_SEASON 참조 유지)
const BP_SEASON = {
  id: 's1_sky_dominion',
  wave: 1,
  shortName: 'S1 · SKY DOMINION',
  name: 'SEASON 01 · SKY DOMINION',
  subtitle: '멀티플레이 전적과 챌린지로 전용 도장·화염·칭호 및 S1 전용 기체(F-15S/MTD · XFA-27)를 해금하세요.',
  maxTier: 30,
  xpPerTier: 1000,
  t15Key: 'f15smtd',
  t30Key: 'xfa27',
  accent: '#ffd858',
};

// 전용 도장 스킨 (싱글·멀티 전 기체 공용 장착)
const BP_SKINS = {
  default: {
    id: 'default',
    name: '제식 표준 도장',
    tier: 0,
    desc: '각 기체의 기본 실전 제식 도색을 유지합니다.',
    preview: ['#8fa2b8', '#526275', '#d0e2f2'],
    body: null,
    bodyDark: null,
    accent: null,
    canopyTint: null,
  },
  obsidian: {
    id: 'obsidian',
    name: '옵시디언 스텔스',
    tier: 3,
    desc: '무광 흑요석 저피탐 도장과 크림슨 윙팁 라인, 황금 스텔스 캐노피.',
    preview: ['#2a2e36', '#181b21', '#c83c3c'],
    body: [44, 48, 56],
    bodyDark: [25, 28, 34],
    accent: [200, 58, 58],
    canopyTint: [222, 180, 74],
  },
  arctic: {
    id: 'arctic',
    name: '북극 어그레서',
    tier: 6,
    desc: '극지 설원 위장 화이트·아이스블루 2톤 스플린터와 코발트 마킹.',
    preview: ['#d4e2ee', '#7898b4', '#3898e0'],
    body: [212, 224, 236],
    bodyDark: [118, 146, 174],
    accent: [56, 152, 226],
    canopyTint: [64, 128, 192],
  },
  desert: {
    id: 'desert',
    name: '사막 스플린터',
    tier: 10,
    desc: '중동·네바다 훈련단 사막 모래·오커 2톤 위장과 앰버 편대 마킹.',
    preview: ['#c4a87e', '#826442', '#d87a2e'],
    body: [196, 168, 126],
    bodyDark: [128, 98, 66],
    accent: [216, 122, 46],
    canopyTint: [188, 156, 78],
  },
  midnight: {
    id: 'midnight',
    name: '미드나잇 에이스',
    tier: 13,
    desc: '심해 감청색 동체에 황금 라이트닝 스트라이프가 새겨진 에이스 편대 도장.',
    preview: ['#2a426c', '#182846', '#eccb5c'],
    body: [44, 66, 108],
    bodyDark: [24, 40, 70],
    accent: [236, 204, 92],
    canopyTint: [96, 178, 236],
  },
  emerald: {
    id: 'emerald',
    name: '에메랄드 고스트',
    tier: 18,
    desc: '야간 해양 침투용 딥 틸 슬레이트 도장과 민트 야광 윙팁 포인트.',
    preview: ['#34605c', '#203c3a', '#6ef5ae'],
    body: [52, 96, 92],
    bodyDark: [32, 60, 58],
    accent: [110, 245, 174],
    canopyTint: [78, 206, 178],
  },
  prototype: {
    id: 'prototype',
    name: '프로토타입 화이트',
    tier: 22,
    desc: '실험비행단 순백 동체와 인터내셔널 오렌지 시험기 마킹.',
    preview: ['#e4e8ee', '#98a2b2', '#f55c26'],
    body: [228, 232, 238],
    bodyDark: [152, 162, 178],
    accent: [245, 92, 38],
    canopyTint: [70, 134, 196],
  },
  crimson: {
    id: 'crimson',
    name: '스카페이스 크림슨',
    tier: 26,
    desc: '차콜 건메탈 주익과 강렬한 크림슨 레드 윙팁·수직미익 에이스 도장.',
    preview: ['#363842', '#202228', '#e62a3a'],
    body: [54, 56, 66],
    bodyDark: [32, 34, 40],
    accent: [230, 42, 58],
    canopyTint: [236, 168, 66],
  },
  solargold: {
    id: 'solargold',
    name: '솔라 골드 에디션',
    tier: 29,
    seasonId: 's1_sky_dominion',
    desc: '티타늄 다크 건메탈과 순금 메탈릭 트림이 어우러진 S1 마스터 도장.',
    preview: ['#464c58', '#2a2e38', '#f5c64a'],
    body: [70, 76, 88],
    bodyDark: [42, 46, 56],
    accent: [245, 198, 74],
    canopyTint: [248, 208, 94],
  },
  // === SEASON 02 · CRIMSON HORIZON 전용 도장 ===
  xl_nasa: {
    id: 'xl_nasa',
    name: 'NASA 델타 시험기',
    tier: 3,
    seasonId: 's2_crimson_horizon',
    desc: '크랭크드-애로우 고속 시험비행단 순백·코발트·레드 스트라이프 도장.',
    preview: ['#e8eef5', '#2a569c', '#d83838'],
    body: [232, 238, 245],
    bodyDark: [42, 86, 156],
    accent: [216, 56, 56],
    canopyTint: [64, 134, 206],
  },
  delta_sunset: {
    id: 'delta_sunset',
    name: '델타 선셋 앰버',
    tier: 10,
    seasonId: 's2_crimson_horizon',
    desc: '황혼 저공 침투용 다크 슬레이트와 강렬한 오렌지-앰버 델타 라인.',
    preview: ['#3a3c48', '#22242d', '#ff7b29'],
    body: [58, 60, 72],
    bodyDark: [34, 36, 45],
    accent: [255, 123, 41],
    canopyTint: [235, 158, 62],
  },
  coffin_onyx: {
    id: 'coffin_onyx',
    name: 'COFFIN 오닉스',
    tier: 18,
    seasonId: 's2_crimson_horizon',
    desc: '광학 센서 동체 무광 카본 블랙과 딥 시안 COFFIN 인터링크 마킹.',
    preview: ['#1e222a', '#101318', '#38e6ff'],
    body: [30, 34, 42],
    bodyDark: [16, 19, 24],
    accent: [56, 230, 255],
    canopyTint: [42, 198, 235],
  },
  falken_crimson: {
    id: 'falken_crimson',
    name: '그룬더 진홍 팔켄',
    tier: 29,
    seasonId: 's2_crimson_horizon',
    desc: 'ADF-01 시제기의 상징적인 진홍색 스텔스 장갑과 다크 건메탈 액센트.',
    preview: ['#9c1e26', '#561218', '#f2b84b'],
    body: [156, 30, 38],
    bodyDark: [86, 18, 24],
    accent: [242, 184, 75],
    canopyTint: [255, 196, 82],
  },
};

// 애프터버너 화염 색상 (싱글·멀티 공용)
const BP_FLAMES = {
  default: {
    id: 'default',
    name: '기본 애프터버너',
    tier: 0,
    outer: 'rgba(255, 165, 55, 0.90)',
    inner: 'rgba(255, 240, 195, 0.96)',
    swatch: '#ffa537',
  },
  cobalt: {
    id: 'cobalt',
    name: '코발트 플라즈마',
    tier: 4,
    outer: 'rgba(72, 168, 255, 0.90)',
    inner: 'rgba(220, 246, 255, 0.96)',
    swatch: '#48a8ff',
  },
  crimson: {
    id: 'crimson',
    name: '크림슨 애프터번',
    tier: 9,
    outer: 'rgba(255, 58, 78, 0.92)',
    inner: 'rgba(255, 215, 222, 0.96)',
    swatch: '#ff3a4e',
  },
  emerald: {
    id: 'emerald',
    name: '에메랄드 이온',
    tier: 14,
    outer: 'rgba(58, 238, 152, 0.90)',
    inner: 'rgba(225, 255, 240, 0.96)',
    swatch: '#3aee98',
  },
  violet: {
    id: 'violet',
    name: '바이올렛 노바',
    tier: 20,
    outer: 'rgba(182, 92, 255, 0.90)',
    inner: 'rgba(244, 224, 255, 0.96)',
    swatch: '#b65cff',
  },
  frost: {
    id: 'frost',
    name: '프로스트 시안',
    tier: 24,
    outer: 'rgba(92, 236, 255, 0.92)',
    inner: 'rgba(245, 254, 255, 0.98)',
    swatch: '#5cecff',
  },
  gold: {
    id: 'gold',
    name: '솔라 골드 코어',
    tier: 28,
    seasonId: 's1_sky_dominion',
    outer: 'rgba(255, 206, 62, 0.92)',
    inner: 'rgba(255, 252, 224, 0.98)',
    swatch: '#ffce3e',
  },
  // === SEASON 02 · CRIMSON HORIZON 전용 화염 ===
  thermobaric: {
    id: 'thermobaric',
    name: '기화폭풍 플레어',
    tier: 6,
    seasonId: 's2_crimson_horizon',
    outer: 'rgba(255, 96, 24, 0.92)',
    inner: 'rgba(255, 232, 160, 0.98)',
    swatch: '#ff6018',
  },
  coffin_ruby: {
    id: 'coffin_ruby',
    name: '코핀 루비 레이저',
    tier: 14,
    seasonId: 's2_crimson_horizon',
    outer: 'rgba(255, 32, 92, 0.94)',
    inner: 'rgba(255, 210, 230, 0.98)',
    swatch: '#ff205c',
  },
  laser_white: {
    id: 'laser_white',
    name: 'TLS 순백 광선 코어',
    tier: 26,
    seasonId: 's2_crimson_horizon',
    outer: 'rgba(130, 225, 255, 0.94)',
    inner: 'rgba(255, 255, 255, 0.99)',
    swatch: '#9ae6ff',
  },
};

// 콜사인 칭호 (멀티 로비·스코어보드·킬피드·전술 HUD 표시)
const BP_TITLES = {
  default:        { id: 'default',        name: '칭호 없음',       tag: '',               tier: 0,  color: '#9fc4b8' },
  rookie_wing:    { id: 'rookie_wing',    name: '신예 윙맨',       tag: '[신예 윙맨]',      tier: 2,  seasonId: 's1_sky_dominion',    color: '#7dff8a' },
  sky_hunter:     { id: 'sky_hunter',     name: '창공의 사냥꾼',    tag: '[창공의 사냥꾼]',   tier: 8,  seasonId: 's1_sky_dominion',    color: '#55d8ff' },
  fleet_breaker:  { id: 'fleet_breaker',  name: '함대 격파자',     tag: '[함대 격파자]',     tier: 16, seasonId: 's1_sky_dominion',    color: '#ffbb44' },
  iron_vanguard:  { id: 'iron_vanguard',  name: '수도 선봉대',     tag: '[수도 선봉대]',     tier: 23, seasonId: 's1_sky_dominion',    color: '#ff7855' },
  sky_dominion:   { id: 'sky_dominion',   name: '창공의 패자',     tag: '[창공의 패자]',     tier: 27, seasonId: 's1_sky_dominion',    color: '#d48cff' },
  scarface_ace:   { id: 'scarface_ace',   name: '불멸의 에이스',    tag: '[불멸의 에이스]',   tier: 30, seasonId: 's1_sky_dominion',    color: '#ffd858' },
  // === SEASON 02 · CRIMSON HORIZON 전용 칭호 ===
  delta_vanguard: { id: 'delta_vanguard', name: '델타 선봉',       tag: '[델타 선봉]',      tier: 2,  seasonId: 's2_crimson_horizon', color: '#ff9a55' },
  coffin_pilot:   { id: 'coffin_pilot',   name: 'COFFIN 접속자',   tag: '[COFFIN 접속자]',  tier: 12, seasonId: 's2_crimson_horizon', color: '#55e8ff' },
  crimson_falcon: { id: 'crimson_falcon', name: '진홍의 매',       tag: '[진홍의 매]',      tier: 22, seasonId: 's2_crimson_horizon', color: '#ff5268' },
  falken_lord:    { id: 'falken_lord',    name: '지평선의 패왕',    tag: '[지평선의 패왕]',   tier: 30, seasonId: 's2_crimson_horizon', color: '#ff425e' },
};

// 30티어 보상 트랙 (KP는 상징적 소량 10 KP로 제한, 스킨/화염/칭호 및 Tier 15·30 배패 전용 기체 중심)
const BP_TIERS = [
  { tier: 1,  type: 'kp',       amount: 10,          label: '소량 보급 +10 KP' },
  { tier: 2,  type: 'title',    id: 'rookie_wing',   label: '칭호 [신예 윙맨]' },
  { tier: 3,  type: 'skin',     id: 'obsidian',      label: '도장: 옵시디언 스텔스' },
  { tier: 4,  type: 'flame',    id: 'cobalt',        label: '화염: 코발트 플라즈마' },
  { tier: 5,  type: 'kp',       amount: 10,          label: '소량 보급 +10 KP' },
  { tier: 6,  type: 'skin',     id: 'arctic',        label: '도장: 북극 어그레서' },
  { tier: 7,  type: 'kp',       amount: 10,          label: '소량 보급 +10 KP' },
  { tier: 8,  type: 'title',    id: 'sky_hunter',    label: '칭호 [창공의 사냥꾼]' },
  { tier: 9,  type: 'flame',    id: 'crimson',       label: '화염: 크림슨 애프터번' },
  { tier: 10, type: 'skin',     id: 'desert',        label: '도장: 사막 스플린터' },
  { tier: 11, type: 'kp',       amount: 10,          label: '소량 보급 +10 KP' },
  { tier: 12, type: 'kp',       amount: 10,          label: '소량 보급 +10 KP' },
  { tier: 13, type: 'skin',     id: 'midnight',      label: '도장: 미드나잇 에이스' },
  { tier: 14, type: 'flame',    id: 'emerald',       label: '화염: 에메랄드 이온' },
  { tier: 15, type: 'aircraft', id: 'f15smtd',       label: '전용 기체: F-15S/MTD', milestone: true },
  { tier: 16, type: 'title',    id: 'fleet_breaker', label: '칭호 [함대 격파자]' },
  { tier: 17, type: 'kp',       amount: 10,          label: '소량 보급 +10 KP' },
  { tier: 18, type: 'skin',     id: 'emerald',       label: '도장: 에메랄드 고스트' },
  { tier: 19, type: 'kp',       amount: 10,          label: '소량 보급 +10 KP' },
  { tier: 20, type: 'flame',    id: 'violet',        label: '화염: 바이올렛 노바' },
  { tier: 21, type: 'kp',       amount: 10,          label: '소량 보급 +10 KP' },
  { tier: 22, type: 'skin',     id: 'prototype',     label: '도장: 프로토타입 화이트' },
  { tier: 23, type: 'title',    id: 'iron_vanguard', label: '칭호 [수도 선봉대]' },
  { tier: 24, type: 'flame',    id: 'frost',         label: '화염: 프로스트 시안' },
  { tier: 25, type: 'kp',       amount: 10,          label: '소량 보급 +10 KP' },
  { tier: 26, type: 'skin',     id: 'crimson',       label: '도장: 스카페이스 크림슨' },
  { tier: 27, type: 'title',    id: 'sky_dominion',  label: '칭호 [창공의 패자]' },
  { tier: 28, type: 'flame',    id: 'gold',          label: '화염: 솔라 골드 코어' },
  { tier: 29, type: 'skin',     id: 'solargold',     label: '도장: 솔라 골드 에디션' },
  { tier: 30, type: 'aircraft', id: 'xfa27',         label: '최종 전용 기체: XFA-27 Scarface (+시즌 티켓 1)', milestone: true },
];

// SEASON 02 · CRIMSON HORIZON 30티어 보상 트랙 (F-16XL · ADF-01 FALKEN)
const BP_TIERS_S2 = [
  { tier: 1,  type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 2,  type: 'title',    id: 'delta_vanguard',   label: '칭호 [델타 선봉]' },
  { tier: 3,  type: 'skin',     id: 'xl_nasa',          label: '도장: NASA 델타 시험기' },
  { tier: 4,  type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 5,  type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 6,  type: 'flame',    id: 'thermobaric',      label: '화염: 기화폭풍 플레어' },
  { tier: 7,  type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 8,  type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 9,  type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 10, type: 'skin',     id: 'delta_sunset',     label: '도장: 델타 선셋 앰버' },
  { tier: 11, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 12, type: 'title',    id: 'coffin_pilot',     label: '칭호 [COFFIN 접속자]' },
  { tier: 13, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 14, type: 'flame',    id: 'coffin_ruby',      label: '화염: 코핀 루비 레이저' },
  { tier: 15, type: 'aircraft', id: 'f16xl',            label: '전용 기체: F-16XL Cranked-Arrow', milestone: true },
  { tier: 16, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 17, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 18, type: 'skin',     id: 'coffin_onyx',      label: '도장: COFFIN 오닉스' },
  { tier: 19, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 20, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 21, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 22, type: 'title',    id: 'crimson_falcon',   label: '칭호 [진홍의 매]' },
  { tier: 23, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 24, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 25, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 26, type: 'flame',    id: 'laser_white',      label: '화염: TLS 순백 광선 코어' },
  { tier: 27, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 28, type: 'kp',       amount: 10,             label: '소량 보급 +10 KP' },
  { tier: 29, type: 'skin',     id: 'falken_crimson',   label: '도장: 그룬더 진홍 팔켄' },
  { tier: 30, type: 'aircraft', id: 'adf01',            label: '최종 전용 기체: ADF-01 FALKEN (+시즌 티켓 1)', milestone: true },
];

// 멀티 시즌 레지스트리 (Wave 1: S1 + S2 동시 출시 · FOMO 없는 영구 선택형 + T30 완주 시 시즌 티켓 +1)
const BP_SEASONS = {
  s1_sky_dominion: {
    ...BP_SEASON,
    tiers: BP_TIERS,
    exclusives: [
      { key: 'f15smtd', tier: 15, badge: 'S1 · TIER 15 중간 마일스톤', highlights: '4.5세대 2D TVC 카나드 실험기 · 피치/롤 차등 노즐 + 역추진 · AIM-9X · SDB/JASSM' },
      { key: 'xfa27',   tier: 30, badge: 'S1 · TIER 30 최종 보상 (+시즌 티켓 1)', highlights: '6세대 가변익 카나드 스텔스 슈퍼기 · 6표적 동시 교전 · Darkfire BVRAAM · QAAM · 3D TVC' },
    ],
  },
  s2_crimson_horizon: {
    id: 's2_crimson_horizon',
    wave: 1,
    shortName: 'S2 · CRIMSON HORIZON',
    name: 'SEASON 02 · CRIMSON HORIZON',
    subtitle: '크랭크드-애로우 델타 전폭기 F-16XL과 COFFIN 전술 레이저·기화폭탄 슈퍼기 ADF-01 FALKEN을 해금하세요.',
    maxTier: 30,
    xpPerTier: 1000,
    t15Key: 'f16xl',
    t30Key: 'adf01',
    accent: '#ff5268',
    tiers: BP_TIERS_S2,
    exclusives: [
      { key: 'f16xl', tier: 15, badge: 'S2 · TIER 15 중간 마일스톤', highlights: '4.5세대 크랭크드-애로우 델타 전폭기 · 내부 연료 +82% · 반매립 AMRAAM 4발 · 저저항 고속 ASM 폭장 특화' },
      { key: 'adf01', tier: 30, badge: 'S2 · TIER 30 최종 보상 (+시즌 티켓 1)', highlights: '6세대 COFFIN 전진익 슈퍼기 · 개폐식 기수 [TLS 전술 레이저 / FAEB 기화폭탄] 택1 · 3D TVC · 초고속 선회' },
    ],
  },
};
const BP_SEASON_ORDER = [
  's1_sky_dominion', 's2_crimson_horizon', 's3_phantom_meridian', 's4_iron_tempest',
  's5_azure_trident', 's6_explosive_hammer', 's7_deception_intercept', 's8_rising_halo',
];

// ============================================================================
// Wave 2: S3 PHANTOM MERIDIAN (스텔스) / S4 IRON TEMPEST (공격기)
//  - T15: 현실 시험기·기술실증기 (S3 YF-23A Black Widow II / S4 YA-9A)
//  - T30: S1·S2 가상기의 무장·용도 변경 파생형 (S3 XFA-27 Rail / S4 ADF-01 Helios) — 비행 성능·스펙시트는 원형기와 동일
//  - 전용 기체가 AIRCRAFT에 모두 정의되기 전에는 BP_SEASONS_PENDING에 대기 (UI·해금 대상에서 제외 → 미완성 기체로 인한 오류 방지)
// ============================================================================
Object.assign(BP_SKINS, {
  // --- SEASON 03 · PHANTOM MERIDIAN 전용 도장 (스텔스) ---
  ghost_slate: {
    id: 'ghost_slate',
    name: '고스트 슬레이트',
    tier: 3,
    seasonId: 's3_phantom_meridian',
    desc: '레이더 반사를 삼키는 무광 회청색 단색 도장과 저시인성 슬레이트 블루 마킹.',
    preview: ['#4a505c', '#2e323c', '#8096be'],
    body: [74, 80, 92],
    bodyDark: [46, 50, 60],
    accent: [128, 150, 190],
    canopyTint: [120, 140, 170],
  },
  have_blue_facet: {
    id: 'have_blue_facet',
    name: '해브 블루 패싯',
    tier: 10,
    seasonId: 's3_phantom_meridian',
    desc: '스텔스 기술실증기 시절의 깊은 남색 도장과 각진 패싯 면을 강조하는 밝은 코발트 하이라이트.',
    preview: ['#26345c', '#161e3a', '#70a8ff'],
    body: [38, 52, 92],
    bodyDark: [22, 30, 58],
    accent: [112, 168, 255],
    canopyTint: [150, 190, 255],
  },
  black_widow: {
    id: 'black_widow',
    name: '블랙 위도우',
    tier: 18,
    seasonId: 's3_phantom_meridian',
    desc: '완전 무광 블랙 동체 위에 붉은 모래시계 마킹을 새긴 검은 과부 도장.',
    preview: ['#1e1e22', '#0e0e12', '#d62834'],
    body: [30, 30, 34],
    bodyDark: [14, 14, 18],
    accent: [214, 40, 52],
    canopyTint: [200, 60, 60],
  },
  dark_meridian: {
    id: 'dark_meridian',
    name: '다크 메리디안 마스터',
    tier: 29,
    seasonId: 's3_phantom_meridian',
    desc: '심야 인디고 동체를 가로지르는 은빛 자오선 라인과 샴페인 골드 캐노피의 S3 마스터 도장.',
    preview: ['#2c284e', '#18162e', '#c4c8e0'],
    body: [44, 40, 78],
    bodyDark: [24, 22, 46],
    accent: [196, 200, 224],
    canopyTint: [214, 200, 140],
  },
  // --- SEASON 04 · IRON TEMPEST 전용 도장 (공격기) ---
  ground_olive: {
    id: 'ground_olive',
    name: '그라운드 올리브',
    tier: 3,
    seasonId: 's4_iron_tempest',
    desc: '근접항공지원 전통의 올리브 드랩 동체와 황색 식별 마킹.',
    preview: ['#586240', '#38402a', '#e2be40'],
    body: [88, 98, 64],
    bodyDark: [56, 64, 42],
    accent: [226, 190, 64],
    canopyTint: [190, 170, 86],
  },
  tempest_grey: {
    id: 'tempest_grey',
    name: '템페스트 건십 그레이',
    tier: 10,
    seasonId: 's4_iron_tempest',
    desc: '저고도 침투용 중회색 2톤 동체와 경고 오렌지 스트라이프.',
    preview: ['#707882', '#464c56', '#f68024'],
    body: [112, 120, 130],
    bodyDark: [70, 76, 86],
    accent: [246, 128, 36],
    canopyTint: [96, 150, 196],
  },
  shark_mouth: {
    id: 'shark_mouth',
    name: '샤크마우스',
    tier: 18,
    seasonId: 's4_iron_tempest',
    desc: '올리브 그레이 동체의 기수에 적색 상어 이빨을 그려 넣은 공격기 전통 도장.',
    preview: ['#565c54', '#343a34', '#d63028'],
    body: [86, 92, 84],
    bodyDark: [52, 58, 52],
    accent: [214, 48, 40],
    canopyTint: [226, 160, 60],
  },
  iron_tempest_master: {
    id: 'iron_tempest_master',
    name: '아이언 템페스트 마스터',
    tier: 29,
    seasonId: 's4_iron_tempest',
    desc: '건메탈 장갑 동체에 용광로 오렌지 트림을 두른 S4 마스터 도장.',
    preview: ['#404248', '#26282e', '#ff9428'],
    body: [64, 66, 72],
    bodyDark: [38, 40, 46],
    accent: [255, 148, 40],
    canopyTint: [255, 176, 80],
  },
});

Object.assign(BP_FLAMES, {
  // --- SEASON 03 · PHANTOM MERIDIAN 전용 화염 ---
  ghost_ember: {
    id: 'ghost_ember',
    name: '고스트 엠버',
    tier: 6,
    seasonId: 's3_phantom_meridian',
    outer: 'rgba(190, 70, 60, 0.80)',
    inner: 'rgba(255, 200, 170, 0.90)',
    swatch: '#be463c',
  },
  ion_steel: {
    id: 'ion_steel',
    name: '이온 스틸',
    tier: 14,
    seasonId: 's3_phantom_meridian',
    outer: 'rgba(120, 160, 230, 0.90)',
    inner: 'rgba(235, 245, 255, 0.96)',
    swatch: '#78a0e6',
  },
  meridian_prism: {
    id: 'meridian_prism',
    name: '메리디안 프리즘',
    tier: 26,
    seasonId: 's3_phantom_meridian',
    outer: 'rgba(150, 240, 230, 0.92)',
    inner: 'rgba(245, 255, 252, 0.98)',
    swatch: '#96f0e6',
  },
  // --- SEASON 04 · IRON TEMPEST 전용 화염 ---
  thermite_spark: {
    id: 'thermite_spark',
    name: '테르밋 스파크',
    tier: 6,
    seasonId: 's4_iron_tempest',
    outer: 'rgba(255, 176, 46, 0.92)',
    inner: 'rgba(255, 246, 205, 0.98)',
    swatch: '#ffb02e',
  },
  iron_plume: {
    id: 'iron_plume',
    name: '강철 연소 플룸',
    tier: 14,
    seasonId: 's4_iron_tempest',
    outer: 'rgba(170, 190, 215, 0.90)',
    inner: 'rgba(255, 255, 255, 0.97)',
    swatch: '#aabed7',
  },
  helios_corona: {
    id: 'helios_corona',
    name: '헬리오스 코로나',
    tier: 26,
    seasonId: 's4_iron_tempest',
    outer: 'rgba(255, 170, 60, 0.94)',
    inner: 'rgba(255, 255, 235, 0.99)',
    swatch: '#ffaa3c',
  },
});

Object.assign(BP_TITLES, {
  // --- SEASON 03 · PHANTOM MERIDIAN 전용 칭호 ---
  shadow_rookie:    { id: 'shadow_rookie',    name: '그림자 신병',   tag: '[그림자 신병]',   tier: 2,  seasonId: 's3_phantom_meridian', color: '#9cb8ff' },
  radar_ghost:      { id: 'radar_ghost',      name: '레이더의 유령', tag: '[레이더의 유령]', tier: 12, seasonId: 's3_phantom_meridian', color: '#b4a8ff' },
  widow_ace:        { id: 'widow_ace',        name: '검은 과부',     tag: '[검은 과부]',     tier: 22, seasonId: 's3_phantom_meridian', color: '#ff5a68' },
  meridian_phantom: { id: 'meridian_phantom', name: '자오선의 환영', tag: '[자오선의 환영]', tier: 30, seasonId: 's3_phantom_meridian', color: '#d8e0ff' },
  // --- SEASON 04 · IRON TEMPEST 전용 칭호 ---
  close_support:    { id: 'close_support',    name: '근접지원 신병', tag: '[근접지원 신병]', tier: 2,  seasonId: 's4_iron_tempest', color: '#ffb04a' },
  tank_buster:      { id: 'tank_buster',      name: '전차 사냥꾼',   tag: '[전차 사냥꾼]',   tier: 12, seasonId: 's4_iron_tempest', color: '#ff8a3a' },
  iron_tempest_ace: { id: 'iron_tempest_ace', name: '강철 폭풍',     tag: '[강철 폭풍]',     tier: 22, seasonId: 's4_iron_tempest', color: '#ff6a3a' },
  helios_judge:     { id: 'helios_judge',     name: '태양의 심판자', tag: '[태양의 심판자]', tier: 30, seasonId: 's4_iron_tempest', color: '#ffd86a' },
});

// 30티어 보상 트랙 빌더 (S2 배치와 동일: T15·T30 전용 기체 / 칭호 4 / 도장 4 / 화염 3 / 나머지 소량 KP 10)
function _bpBuildTrack(spec) {
  const out = [];
  for (let t = 1; t <= 30; t++) {
    if (t === 15) out.push({ tier: 15, type: 'aircraft', id: spec.t15.id, label: spec.t15.label, milestone: true });
    else if (t === 30) out.push({ tier: 30, type: 'aircraft', id: spec.t30.id, label: spec.t30.label, milestone: true });
    else if (spec.title[t]) out.push({ tier: t, type: 'title', id: spec.title[t], label: `칭호 ${BP_TITLES[spec.title[t]].tag}` });
    else if (spec.skin[t]) out.push({ tier: t, type: 'skin', id: spec.skin[t], label: `도장: ${BP_SKINS[spec.skin[t]].name}` });
    else if (spec.flame[t]) out.push({ tier: t, type: 'flame', id: spec.flame[t], label: `화염: ${BP_FLAMES[spec.flame[t]].name}` });
    else out.push({ tier: t, type: 'kp', amount: 10, label: '소량 보급 +10 KP' });
  }
  return out;
}

// SEASON 03 · PHANTOM MERIDIAN 30티어 보상 트랙 (YF-23A Black Widow II · XFA-27 Rail)
const BP_TIERS_S3 = _bpBuildTrack({
  title: { 2: 'shadow_rookie', 12: 'radar_ghost', 22: 'widow_ace' },
  skin: { 3: 'ghost_slate', 10: 'have_blue_facet', 18: 'black_widow', 29: 'dark_meridian' },
  flame: { 6: 'ghost_ember', 14: 'ion_steel', 26: 'meridian_prism' },
  t15: { id: 'yf23a', label: '전용 기체: YF-23A Black Widow II' },
  t30: { id: 'xfa27rail', label: '최종 전용 기체: XFA-27 Rail (+시즌 티켓 1)' },
});
// SEASON 04 · IRON TEMPEST 30티어 보상 트랙 (YA-9A · ADF-01 Helios)
const BP_TIERS_S4 = _bpBuildTrack({
  title: { 2: 'close_support', 12: 'tank_buster', 22: 'iron_tempest_ace' },
  skin: { 3: 'ground_olive', 10: 'tempest_grey', 18: 'shark_mouth', 29: 'iron_tempest_master' },
  flame: { 6: 'thermite_spark', 14: 'iron_plume', 26: 'helios_corona' },
  t15: { id: 'ya9a', label: '전용 기체: YA-9A' },
  t30: { id: 'adf01helios', label: '최종 전용 기체: ADF-01 Helios (+시즌 티켓 1)' },
});

// ============================================================================
// Wave 3·4: S5 AZURE TRIDENT (함재기) / S6 EXPLOSIVE HAMMER (폭격기) / S7 DECEPTION INTERCEPT (요격기) / S8 RISING HALO (VTOL)
//  - 칭호 T2·T12·T22·T30 / 도장 T3·T10·T18·T29 / 화염 T6·T14·T26 (S3·S4와 같은 배치)
//  - 전용 기체가 AIRCRAFT에 모두 정의되기 전에는 BP_SEASONS_PENDING에서 대기한다
// ============================================================================
Object.assign(BP_SKINS, {
  // --- SEASON 05 · AZURE TRIDENT 전용 도장 (함재기: 해군 청색 + 데크 주황) ---
  gloss_sea_blue: {
    id: 'gloss_sea_blue',
    name: '글로시 시 블루',
    tier: 3,
    seasonId: 's5_azure_trident',
    desc: '1950년대 함재 제트기 시절의 광택 짙은 남청색 단색 도장과 흰색 해군 식별 문자.',
    preview: ['#1e3460', '#121f3c', '#e8eef8'],
    body: [30, 52, 96],
    bodyDark: [18, 31, 60],
    accent: [232, 238, 248],
    canopyTint: [140, 176, 214],
  },
  deck_orange_stripe: {
    id: 'deck_orange_stripe',
    name: '데크 오렌지 스트라이프',
    tier: 10,
    seasonId: 's5_azure_trident',
    desc: '함재기 표준 회백색 동체에 비행갑판 유도원 조끼를 닮은 주황 띠를 두른 도장.',
    preview: ['#9aa4b0', '#606a76', '#ff7a1e'],
    body: [154, 164, 176],
    bodyDark: [96, 106, 118],
    accent: [255, 122, 30],
    canopyTint: [210, 160, 90],
  },
  storm_fleet: {
    id: 'storm_fleet',
    name: '스톰 플리트',
    tier: 18,
    seasonId: 's5_azure_trident',
    desc: '폭풍우 치는 대양의 짙은 청회색 동체와 번개처럼 꺾인 주황 꼬리 마킹.',
    preview: ['#2c3a4c', '#1a2230', '#ff9030'],
    body: [44, 58, 76],
    bodyDark: [26, 34, 48],
    accent: [255, 144, 48],
    canopyTint: [120, 150, 190],
  },
  azure_trident_master: {
    id: 'azure_trident_master',
    name: '아주르 트라이던트 마스터',
    tier: 29,
    seasonId: 's5_azure_trident',
    desc: '심해의 군청색 동체에 금빛 삼지창 문장과 데크 주황 테두리를 새긴 S5 마스터 도장.',
    preview: ['#18306a', '#0c1838', '#ffb040'],
    body: [24, 48, 106],
    bodyDark: [12, 24, 56],
    accent: [255, 176, 64],
    canopyTint: [230, 196, 120],
  },
  // --- SEASON 06 · EXPLOSIVE HAMMER 전용 도장 (폭격기: 흑색 + 진홍) ---
  night_bomber: {
    id: 'night_bomber',
    name: '나이트 보머',
    tier: 3,
    seasonId: 's6_explosive_hammer',
    desc: '야간 침투 폭격대의 무광 흑색 동체와 진홍색 편대 번호.',
    preview: ['#202024', '#101014', '#c8202c'],
    body: [32, 32, 36],
    bodyDark: [16, 16, 20],
    accent: [200, 32, 44],
    canopyTint: [150, 60, 60],
  },
  antiflash_white: {
    id: 'antiflash_white',
    name: '안티플래시 화이트',
    tier: 10,
    seasonId: 's6_explosive_hammer',
    desc: '전략 폭격기 전통의 섬광 반사 백색 도장과 진홍 경고 띠.',
    preview: ['#e6e8ea', '#b4b8bc', '#d22a34'],
    body: [230, 232, 234],
    bodyDark: [180, 184, 188],
    accent: [210, 42, 52],
    canopyTint: [90, 100, 120],
  },
  crimson_hammer: {
    id: 'crimson_hammer',
    name: '크림슨 해머',
    tier: 18,
    seasonId: 's6_explosive_hammer',
    desc: '흑철색 동체 위로 기수에서 꼬리까지 진홍빛 망치 문양이 내리꽂히는 도장.',
    preview: ['#2a2426', '#161214', '#ff3040'],
    body: [42, 36, 38],
    bodyDark: [22, 18, 20],
    accent: [255, 48, 64],
    canopyTint: [220, 90, 80],
  },
  explosive_hammer_master: {
    id: 'explosive_hammer_master',
    name: '익스플로시브 해머 마스터',
    tier: 29,
    seasonId: 's6_explosive_hammer',
    desc: '흑요석 동체에 용암처럼 갈라진 진홍 균열과 백열 테두리를 두른 S6 마스터 도장.',
    preview: ['#18161a', '#0a080c', '#ff5a3a'],
    body: [24, 22, 26],
    bodyDark: [10, 8, 12],
    accent: [255, 90, 58],
    canopyTint: [255, 140, 90],
  },
  // --- SEASON 07 · DECEPTION INTERCEPT 전용 도장 (요격기: 은색 + 얼음 청색) ---
  bare_titanium: {
    id: 'bare_titanium',
    name: '베어 티타늄',
    tier: 3,
    seasonId: 's7_deception_intercept',
    desc: '도색을 생략한 고속 요격기의 무광 티타늄 은색 동체와 얼음빛 경고 문자.',
    preview: ['#a8aeb6', '#70767e', '#8fd8ff'],
    body: [168, 174, 182],
    bodyDark: [112, 118, 126],
    accent: [143, 216, 255],
    canopyTint: [150, 200, 230],
  },
  ice_interceptor: {
    id: 'ice_interceptor',
    name: '아이스 인터셉터',
    tier: 10,
    seasonId: 's7_deception_intercept',
    desc: '극지 방공대의 옅은 빙청색 2톤 위장과 은색 기수 레이돔.',
    preview: ['#b8d4e6', '#7c9cb4', '#e8f6ff'],
    body: [184, 212, 230],
    bodyDark: [124, 156, 180],
    accent: [232, 246, 255],
    canopyTint: [170, 220, 255],
  },
  jammer_static: {
    id: 'jammer_static',
    name: '재머 스태틱',
    tier: 18,
    seasonId: 's7_deception_intercept',
    desc: '전파 교란 노이즈를 형상화한 은회색 줄무늬 위에 청백색 파형 마킹을 얹은 기만 도장.',
    preview: ['#5c6270', '#363a44', '#b4ecff'],
    body: [92, 98, 112],
    bodyDark: [54, 58, 68],
    accent: [180, 236, 255],
    canopyTint: [140, 210, 240],
  },
  deception_master: {
    id: 'deception_master',
    name: '디셉션 인터셉트 마스터',
    tier: 29,
    seasonId: 's7_deception_intercept',
    desc: '거울처럼 연마한 은색 동체에 얼음 결정 문양과 청백색 섬광 테두리를 두른 S7 마스터 도장.',
    preview: ['#c8ccd4', '#8a9098', '#6ad0ff'],
    body: [200, 204, 212],
    bodyDark: [138, 144, 152],
    accent: [106, 208, 255],
    canopyTint: [190, 230, 255],
  },
  // --- SEASON 08 · RISING HALO 전용 도장 (VTOL: 녹색 + 호박색) ---
  jungle_drab: {
    id: 'jungle_drab',
    name: '정글 드랩',
    tier: 3,
    seasonId: 's8_rising_halo',
    desc: '전진 비행장과 상륙함 갑판에서 운용하는 수직이착륙기의 짙은 녹색 위장과 호박색 번호.',
    preview: ['#3c5434', '#24341e', '#f2b030'],
    body: [60, 84, 52],
    bodyDark: [36, 52, 30],
    accent: [242, 176, 48],
    canopyTint: [200, 170, 90],
  },
  amber_lift: {
    id: 'amber_lift',
    name: '앰버 리프트',
    tier: 10,
    seasonId: 's8_rising_halo',
    desc: '올리브 그린 동체 하면을 호박색 리프트 경고 패널로 칠한 시험기 도장.',
    preview: ['#56663e', '#363f26', '#ffb43c'],
    body: [86, 102, 62],
    bodyDark: [54, 63, 38],
    accent: [255, 180, 60],
    canopyTint: [230, 190, 100],
  },
  halo_camo: {
    id: 'halo_camo',
    name: '헤일로 카모',
    tier: 18,
    seasonId: 's8_rising_halo',
    desc: '삼림 녹색 분할 위장 위에 기체를 감싸는 호박색 고리 마킹을 그린 도장.',
    preview: ['#2e4a30', '#1c2e1c', '#ffc850'],
    body: [46, 74, 48],
    bodyDark: [28, 46, 28],
    accent: [255, 200, 80],
    canopyTint: [240, 200, 110],
  },
  rising_halo_master: {
    id: 'rising_halo_master',
    name: '라이징 헤일로 마스터',
    tier: 29,
    seasonId: 's8_rising_halo',
    desc: '심록색 동체 위로 떠오르는 금빛 후광 문양과 호박색 발광 테두리를 새긴 S8 마스터 도장.',
    preview: ['#1e3e2a', '#0e2216', '#ffd25a'],
    body: [30, 62, 42],
    bodyDark: [14, 34, 22],
    accent: [255, 210, 90],
    canopyTint: [255, 214, 120],
  },
});

Object.assign(BP_FLAMES, {
  // --- SEASON 05 · AZURE TRIDENT 전용 화염 ---
  catapult_steam: {
    id: 'catapult_steam',
    name: '캐터펄트 스팀',
    tier: 6,
    seasonId: 's5_azure_trident',
    outer: 'rgba(170, 200, 235, 0.82)',
    inner: 'rgba(245, 250, 255, 0.95)',
    swatch: '#aac8eb',
  },
  deck_flare: {
    id: 'deck_flare',
    name: '데크 플레어',
    tier: 14,
    seasonId: 's5_azure_trident',
    outer: 'rgba(255, 128, 36, 0.92)',
    inner: 'rgba(255, 236, 200, 0.98)',
    swatch: '#ff8024',
  },
  trident_core: {
    id: 'trident_core',
    name: '트라이던트 코어',
    tier: 26,
    seasonId: 's5_azure_trident',
    outer: 'rgba(60, 130, 255, 0.94)',
    inner: 'rgba(225, 240, 255, 0.99)',
    swatch: '#3c82ff',
  },
  // --- SEASON 06 · EXPLOSIVE HAMMER 전용 화염 ---
  cordite_red: {
    id: 'cordite_red',
    name: '코르다이트 레드',
    tier: 6,
    seasonId: 's6_explosive_hammer',
    outer: 'rgba(220, 40, 46, 0.90)',
    inner: 'rgba(255, 210, 190, 0.96)',
    swatch: '#dc282e',
  },
  shockwave_ember: {
    id: 'shockwave_ember',
    name: '충격파 엠버',
    tier: 14,
    seasonId: 's6_explosive_hammer',
    outer: 'rgba(255, 96, 40, 0.92)',
    inner: 'rgba(255, 244, 220, 0.98)',
    swatch: '#ff6028',
  },
  hammer_inferno: {
    id: 'hammer_inferno',
    name: '해머 인페르노',
    tier: 26,
    seasonId: 's6_explosive_hammer',
    outer: 'rgba(255, 50, 70, 0.95)',
    inner: 'rgba(255, 255, 230, 0.99)',
    swatch: '#ff3246',
  },
  // --- SEASON 07 · DECEPTION INTERCEPT 전용 화염 ---
  cryo_blue: {
    id: 'cryo_blue',
    name: '크라이오 블루',
    tier: 6,
    seasonId: 's7_deception_intercept',
    outer: 'rgba(120, 200, 255, 0.86)',
    inner: 'rgba(235, 250, 255, 0.96)',
    swatch: '#78c8ff',
  },
  mach_diamond: {
    id: 'mach_diamond',
    name: '마하 다이아몬드',
    tier: 14,
    seasonId: 's7_deception_intercept',
    outer: 'rgba(190, 220, 255, 0.90)',
    inner: 'rgba(255, 255, 255, 0.98)',
    swatch: '#bedcff',
  },
  static_mirage: {
    id: 'static_mirage',
    name: '스태틱 미라지',
    tier: 26,
    seasonId: 's7_deception_intercept',
    outer: 'rgba(150, 240, 255, 0.92)',
    inner: 'rgba(250, 255, 255, 0.99)',
    swatch: '#96f0ff',
  },
  // --- SEASON 08 · RISING HALO 전용 화염 ---
  lift_jet_amber: {
    id: 'lift_jet_amber',
    name: '리프트 제트 앰버',
    tier: 6,
    seasonId: 's8_rising_halo',
    outer: 'rgba(255, 176, 48, 0.88)',
    inner: 'rgba(255, 244, 210, 0.97)',
    swatch: '#ffb030',
  },
  verdant_plume: {
    id: 'verdant_plume',
    name: '버던트 플룸',
    tier: 14,
    seasonId: 's8_rising_halo',
    outer: 'rgba(120, 230, 120, 0.88)',
    inner: 'rgba(240, 255, 235, 0.97)',
    swatch: '#78e678',
  },
  halo_ring: {
    id: 'halo_ring',
    name: '헤일로 링',
    tier: 26,
    seasonId: 's8_rising_halo',
    outer: 'rgba(255, 214, 90, 0.94)',
    inner: 'rgba(255, 255, 240, 0.99)',
    swatch: '#ffd65a',
  },
});

Object.assign(BP_TITLES, {
  // --- SEASON 05 · AZURE TRIDENT 전용 칭호 ---
  deck_cadet:        { id: 'deck_cadet',        name: '갑판 신참',     tag: '[갑판 신참]',     tier: 2,  seasonId: 's5_azure_trident', color: '#6aaeff' },
  trap_master:       { id: 'trap_master',       name: '착함의 명수',   tag: '[착함의 명수]',   tier: 12, seasonId: 's5_azure_trident', color: '#ff9a3c' },
  azure_trident_ace: { id: 'azure_trident_ace', name: '푸른 삼지창',   tag: '[푸른 삼지창]',   tier: 22, seasonId: 's5_azure_trident', color: '#4a8cff' },
  sea_sovereign:     { id: 'sea_sovereign',     name: '대양의 군주',   tag: '[대양의 군주]',   tier: 30, seasonId: 's5_azure_trident', color: '#a8d4ff' },
  // --- SEASON 06 · EXPLOSIVE HAMMER 전용 칭호 ---
  payload_rookie:    { id: 'payload_rookie',    name: '폭장 신병',     tag: '[폭장 신병]',     tier: 2,  seasonId: 's6_explosive_hammer', color: '#ff7a7a' },
  bunker_breaker:    { id: 'bunker_breaker',    name: '벙커 파괴자',   tag: '[벙커 파괴자]',   tier: 12, seasonId: 's6_explosive_hammer', color: '#e85050' },
  hammer_ace:        { id: 'hammer_ace',        name: '폭렬의 망치',   tag: '[폭렬의 망치]',   tier: 22, seasonId: 's6_explosive_hammer', color: '#ff3a3a' },
  thunder_herald:    { id: 'thunder_herald',    name: '천둥의 전령',   tag: '[천둥의 전령]',   tier: 30, seasonId: 's6_explosive_hammer', color: '#ffb4a0' },
  // --- SEASON 07 · DECEPTION INTERCEPT 전용 칭호 ---
  scramble_rookie:   { id: 'scramble_rookie',   name: '긴급발진 신병', tag: '[긴급발진 신병]', tier: 2,  seasonId: 's7_deception_intercept', color: '#a8d8ff' },
  mach_chaser:       { id: 'mach_chaser',       name: '마하의 추적자', tag: '[마하의 추적자]', tier: 12, seasonId: 's7_deception_intercept', color: '#7fc8ff' },
  deception_hunter:  { id: 'deception_hunter',  name: '기만의 사냥꾼', tag: '[기만의 사냥꾼]', tier: 22, seasonId: 's7_deception_intercept', color: '#bfe6ff' },
  sky_barricade:     { id: 'sky_barricade',     name: '하늘의 방벽',   tag: '[하늘의 방벽]',   tier: 30, seasonId: 's7_deception_intercept', color: '#e0f4ff' },
  // --- SEASON 08 · RISING HALO 전용 칭호 ---
  hover_rookie:      { id: 'hover_rookie',      name: '호버링 신병',   tag: '[호버링 신병]',   tier: 2,  seasonId: 's8_rising_halo', color: '#8cf0a0' },
  vertical_leaper:   { id: 'vertical_leaper',   name: '수직의 도약자', tag: '[수직의 도약자]', tier: 12, seasonId: 's8_rising_halo', color: '#c8e85a' },
  halo_ace:          { id: 'halo_ace',          name: '떠오르는 후광', tag: '[떠오르는 후광]', tier: 22, seasonId: 's8_rising_halo', color: '#ffc84a' },
  halo_ascendant:    { id: 'halo_ascendant',    name: '빛의 고리',     tag: '[빛의 고리]',     tier: 30, seasonId: 's8_rising_halo', color: '#ffe08a' },
});

// SEASON 05 · AZURE TRIDENT 30티어 보상 트랙 (XF10F Jaguar · FA-36 Game)
const BP_TIERS_S5 = _bpBuildTrack({
  title: { 2: 'deck_cadet', 12: 'trap_master', 22: 'azure_trident_ace' },
  skin: { 3: 'gloss_sea_blue', 10: 'deck_orange_stripe', 18: 'storm_fleet', 29: 'azure_trident_master' },
  flame: { 6: 'catapult_steam', 14: 'deck_flare', 26: 'trident_core' },
  t15: { id: 'xf10f', label: '전용 기체: XF10F Jaguar' },
  t30: { id: 'fa36', label: '최종 전용 기체: FA-36 Game (+시즌 티켓 1)' },
});
// SEASON 06 · EXPLOSIVE HAMMER 30티어 보상 트랙 (XB-70A Valkyrie · XFA-33B Fenrir)
const BP_TIERS_S6 = _bpBuildTrack({
  title: { 2: 'payload_rookie', 12: 'bunker_breaker', 22: 'hammer_ace' },
  skin: { 3: 'night_bomber', 10: 'antiflash_white', 18: 'crimson_hammer', 29: 'explosive_hammer_master' },
  flame: { 6: 'cordite_red', 14: 'shockwave_ember', 26: 'hammer_inferno' },
  t15: { id: 'xb70a', label: '전용 기체: XB-70A Valkyrie' },
  t30: { id: 'xfa33b', label: '최종 전용 기체: XFA-33B Fenrir (+시즌 티켓 1)' },
});
// SEASON 07 · DECEPTION INTERCEPT 30티어 보상 트랙 (YF-12A · EA-36 Barricader)
const BP_TIERS_S7 = _bpBuildTrack({
  title: { 2: 'scramble_rookie', 12: 'mach_chaser', 22: 'deception_hunter' },
  skin: { 3: 'bare_titanium', 10: 'ice_interceptor', 18: 'jammer_static', 29: 'deception_master' },
  flame: { 6: 'cryo_blue', 14: 'mach_diamond', 26: 'static_mirage' },
  t15: { id: 'yf12a', label: '전용 기체: YF-12A' },
  t30: { id: 'ea36', label: '최종 전용 기체: EA-36 Barricader (+시즌 티켓 1)' },
});
// SEASON 08 · RISING HALO 30티어 보상 트랙 (XFV-12A · XFA-33A Fenrir)
const BP_TIERS_S8 = _bpBuildTrack({
  title: { 2: 'hover_rookie', 12: 'vertical_leaper', 22: 'halo_ace' },
  skin: { 3: 'jungle_drab', 10: 'amber_lift', 18: 'halo_camo', 29: 'rising_halo_master' },
  flame: { 6: 'lift_jet_amber', 14: 'verdant_plume', 26: 'halo_ring' },
  t15: { id: 'xfv12a', label: '전용 기체: XFV-12A' },
  t30: { id: 'xfa33a', label: '최종 전용 기체: XFA-33A Fenrir (+시즌 티켓 1)' },
});

// 대기 시즌: 전용 기체가 모두 AIRCRAFT에 정의되면 bpRegisterReadySeasons()가 BP_SEASONS에 등록한다.
const BP_SEASONS_PENDING = {
  s3_phantom_meridian: {
    id: 's3_phantom_meridian',
    wave: 2,
    shortName: 'S3 · PHANTOM MERIDIAN',
    name: 'SEASON 03 · PHANTOM MERIDIAN',
    subtitle: '스텔스 기술실증 시제기 YF-23A Black Widow II와 레일건 특화 파생형 XFA-27 Rail을 해금하세요.',
    maxTier: 30,
    xpPerTier: 1000,
    t15Key: 'yf23a',
    t30Key: 'xfa27rail',
    accent: '#9cb8ff',
    tiers: BP_TIERS_S3,
    exclusives: [
      { key: 'yf23a', tier: 15, badge: 'S3 · TIER 15 중간 마일스톤', highlights: '5세대 스텔스 시제기 · 다이아몬드형 주익과 V자 꼬리날개 · 내부 무장창 · 저피탐 AIM-120/AIM-9 운용' },
      { key: 'xfa27rail', tier: 30, badge: 'S3 · TIER 30 최종 보상 (+시즌 티켓 1)', highlights: 'XFA-27 레일건 특화 파생형 · 기총 대체 속사 레일건 · 코디움 RG / 6표적 동시 레일건 / 지상 추적 레일건 · 기체 성능은 XFA-27과 동일' },
    ],
  },
  s4_iron_tempest: {
    id: 's4_iron_tempest',
    wave: 2,
    shortName: 'S4 · IRON TEMPEST',
    name: 'SEASON 04 · IRON TEMPEST',
    subtitle: '공격기 시제기 YA-9A와 레이저 특화 파생형 ADF-01 Helios를 해금하세요.',
    maxTier: 30,
    xpPerTier: 1000,
    t15Key: 'ya9a',
    t30Key: 'adf01helios',
    accent: '#ffa23a',
    tiers: BP_TIERS_S4,
    exclusives: [
      { key: 'ya9a', tier: 15, badge: 'S4 · TIER 15 중간 마일스톤', highlights: '근접항공지원 공격기 시제기 · 장갑 조종석 · 저속 저고도 지상 타격 특화' },
      { key: 'adf01helios', tier: 30, badge: 'S4 · TIER 30 최종 보상 (+시즌 티켓 1)', highlights: 'ADF-01 레이저 특화 파생형 · 기총 대체 연속 레이저 기총 · HELIOS CORE(FAN 확산 조사 / AEGIS 미사일 요격) 고정 · ARH 미탑재, AIM-7P 운용 · 기체 성능은 ADF-01과 동일' },
    ],
  },
  s5_azure_trident: {
    id: 's5_azure_trident',
    wave: 3,
    shortName: 'S5 · AZURE TRIDENT',
    name: 'SEASON 05 · AZURE TRIDENT',
    subtitle: '미 해군 최초의 가변익 함재 시제기 XF10F Jaguar와 무미익 함재 스텔스기 FA-36 Game을 해금하세요.',
    maxTier: 30,
    xpPerTier: 1000,
    t15Key: 'xf10f',
    t30Key: 'fa36',
    accent: '#4a9cff',
    tiers: BP_TIERS_S5,
    exclusives: [
      { key: 'xf10f', tier: 15, badge: 'S5 · TIER 15 중간 마일스톤', highlights: '미 해군 최초의 가변후퇴익 함재 전투기 시제기 · 13.5°~42.5° 가변익 · T자 꼬리 · 20mm 4문 · AIM-9B·로켓·폭탄' },
      { key: 'fa36', tier: 30, badge: 'S5 · TIER 30 최종 보상 (+시즌 티켓 1)', highlights: '6세대 무미익 함재 스텔스 전투공격기 · 가동 날개 끝 · 3D TVC · HPAA 고출력 공대공 / SOD 스탠드오프 디스펜서' },
    ],
  },
  s6_explosive_hammer: {
    id: 's6_explosive_hammer',
    wave: 3,
    shortName: 'S6 · EXPLOSIVE HAMMER',
    name: 'SEASON 06 · EXPLOSIVE HAMMER',
    subtitle: '마하 3 시험 폭격기 XB-70A Valkyrie와 광학 위장 폭격기형 XFA-33B Fenrir를 해금하세요.',
    maxTier: 30,
    xpPerTier: 1000,
    t15Key: 'xb70a',
    t30Key: 'xfa33b',
    accent: '#ff3a4a',
    tiers: BP_TIERS_S6,
    exclusives: [
      { key: 'xb70a', tier: 15, badge: 'S6 · TIER 15 중간 마일스톤', highlights: '마하 3 시험 폭격기 · YJ93 6발 · 하향 접이식 날개 끝 · 재래식 GAM-87 Skybolt / T-12 Cloudmaker' },
      { key: 'xfa33b', tier: 30, badge: 'S6 · TIER 30 최종 보상 (+시즌 티켓 1)', highlights: '광학 위장 VTOL 폭격기 · 요 방향 추력편향 · LSWM 광역 충격파 미사일 · 대형 내부 폭탄창' },
    ],
  },
  s7_deception_intercept: {
    id: 's7_deception_intercept',
    wave: 4,
    shortName: 'S7 · DECEPTION INTERCEPT',
    name: 'SEASON 07 · DECEPTION INTERCEPT',
    subtitle: '마하 3 요격 시제기 YF-12A와 전자전 요격기 EA-36 Barricader를 해금하세요.',
    maxTier: 30,
    xpPerTier: 1000,
    t15Key: 'yf12a',
    t30Key: 'ea36',
    accent: '#9fe0ff',
    tiers: BP_TIERS_S7,
    exclusives: [
      { key: 'yf12a', tier: 15, badge: 'S7 · TIER 15 중간 마일스톤', highlights: '마하 3 요격기 시제기 · J58 쌍발 · AN/ASG-18 룩다운 레이더 · 내부 무장창 장거리 공대공 미사일 3발' },
      { key: 'ea36', tier: 30, badge: 'S7 · TIER 30 최종 보상 (+시즌 티켓 1)', highlights: 'FA-36 전자전 파생형 · IEWS 통합 전자전 체계 · 4AAM 4표적 동시 교전 · 기체 성능은 FA-36과 동일' },
    ],
  },
  s8_rising_halo: {
    id: 's8_rising_halo',
    wave: 4,
    shortName: 'S8 · RISING HALO',
    name: 'SEASON 08 · RISING HALO',
    subtitle: 'VTOL 시험 전투기 XFV-12A와 공중우세형 XFA-33A Fenrir를 해금하세요.',
    maxTier: 30,
    xpPerTier: 1000,
    t15Key: 'xfv12a',
    t30Key: 'xfa33a',
    accent: '#8fe36a',
    tiers: BP_TIERS_S8,
    exclusives: [
      { key: 'xfv12a', tier: 15, badge: 'S8 · TIER 15 중간 마일스톤', highlights: 'VTOL 시험 전투기 · 추력 증강 날개·카나드 · F401 단발 · 가벼운 상태에서만 수직 착륙·호버링 · AIM-7/AIM-9' },
      { key: 'xfa33a', tier: 30, badge: 'S8 · TIER 30 최종 보상 (+시즌 티켓 1)', highlights: 'XFA-33 공중우세 파생형 · 광학 위장 · HPM 마이크로파탄 · 중거리 이상 AAM 중심 · 기체 성능은 XFA-33B와 동일' },
    ],
  },
};

// 전용 기체(T15/T30)가 모두 정의된 대기 시즌만 BP_SEASONS에 등록한다 (파일 맨 끝에서 1회 호출). 등록된 시즌 ID 배열을 반환.
function bpRegisterReadySeasons() {
  const ready = [];
  for (const sid of Object.keys(BP_SEASONS_PENDING)) {
    const sd = BP_SEASONS_PENDING[sid];
    const ok = typeof AIRCRAFT !== 'undefined' && (sd.exclusives || []).every((ex) => !!AIRCRAFT[ex.key]);
    if (ok) { BP_SEASONS[sid] = sd; ready.push(sid); }
  }
  return ready;
}

// 반복형 멀티 챌린지 3종 (달성 시 자동 보상 + 목표 초기화로 상시 순환)
const BP_CHALLENGES = [
  { id: 'mp_kills',     title: '멀티 격추 임무',     desc: '멀티플레이 누적 격추 5기 달성',       goal: 5,   rewardXp: 350 },
  { id: 'mp_matches',   title: '전선 출격 완주',     desc: '멀티플레이 매치 2회 완주',           goal: 2,   rewardXp: 300 },
  { id: 'mp_objective', title: '거점·본진 타격 기여', desc: '거점/본진 점수 또는 기지피해 300 누적', goal: 300, rewardXp: 400 },
];

// 실제 유저 수에 따른 XP 배율 (AI 봇만 있을 때 50% 반감, 유저 수 증가 시 단계적 상승)
function bpGetHumanMultiplier(humanCount) {
  const n = Math.max(1, Math.floor(Number(humanCount) || 1));
  if (n <= 1) return { mul: 0.50, label: 'AI 단독 방 (×0.50 반감)', color: '#ff9a55' };
  if (n === 2) return { mul: 1.00, label: '유저 2명 매치 (×1.00)', color: '#cfe8dc' };
  if (n <= 4) return { mul: 1.25, label: `유저 ${n}명 매치 (×1.25)`, color: '#7dff8a' };
  if (n <= 6) return { mul: 1.50, label: `유저 ${n}명 매치 (×1.50)`, color: '#55d8ff' };
  if (n <= 8) return { mul: 1.75, label: `유저 ${n}명 매치 (×1.75)`, color: '#ffd24a' };
  return { mul: 2.00, label: `대규모 유저 ${n}명 (×2.00)`, color: '#ff85d8' };
}

function _makeEmptySeasonState(unlocked) {
  return { unlocked: !!unlocked, xp: 0, claimedTiers: {}, t30TicketGranted: false };
}

function _makeInitialBpState() {
  const seasons = {};
  for (const sid of BP_SEASON_ORDER) seasons[sid] = _makeEmptySeasonState(false);
  return {
    version: 2,
    activeSeasonId: null, // 최초 진입 시 기본 티켓 1장으로 S1/S2 중 원하는 시즌 선택 해금!
    tickets: 1,
    seasons,
    equippedSkin: 'default',
    equippedFlame: 'default',
    equippedTitle: 'default',
    challenges: { mp_kills: 0, mp_matches: 0, mp_objective: 0 },
    stats: { matches: 0, wins: 0, kills: 0, assists: 0, baseDmg: 0, totalXp: 0 },
    processedMatchIds: [],
  };
}

let BP_STATE = _makeInitialBpState();

function bpGetSeasonList() {
  return BP_SEASON_ORDER.map((id) => BP_SEASONS[id]).filter(Boolean);
}

function bpGetSeasonDef(seasonId) {
  return BP_SEASONS[seasonId] || BP_SEASONS[BP_STATE.activeSeasonId] || BP_SEASONS.s1_sky_dominion;
}

function bpGetActiveSeasonId() {
  if (BP_STATE.activeSeasonId && BP_SEASONS[BP_STATE.activeSeasonId] && BP_STATE.seasons[BP_STATE.activeSeasonId] && BP_STATE.seasons[BP_STATE.activeSeasonId].unlocked) {
    return BP_STATE.activeSeasonId;
  }
  const firstOpen = BP_SEASON_ORDER.find((id) => BP_SEASONS[id] && BP_STATE.seasons[id] && BP_STATE.seasons[id].unlocked);
  return firstOpen || 's1_sky_dominion';
}

function bpGetActiveSeason() {
  return bpGetSeasonDef(bpGetActiveSeasonId());
}

function bpGetSeasonState(seasonId) {
  const sid = (seasonId && BP_SEASONS[seasonId]) ? seasonId : bpGetActiveSeasonId();
  if (!BP_STATE.seasons) BP_STATE.seasons = {};
  if (!BP_STATE.seasons[sid]) BP_STATE.seasons[sid] = _makeEmptySeasonState(false);
  return BP_STATE.seasons[sid];
}

function bpIsSeasonUnlocked(seasonId) {
  const s = bpGetSeasonState(seasonId);
  return !!(s && s.unlocked);
}

function bpGetTickets() {
  return Math.max(0, Math.floor(Number(BP_STATE.tickets) || 0));
}

function bpUnlockSeasonWithTicket(seasonId) {
  if (!BP_SEASONS[seasonId]) return { ok: false, reason: '존재하지 않는 시즌입니다.' };
  const ss = bpGetSeasonState(seasonId);
  if (ss.unlocked) {
    BP_STATE.activeSeasonId = seasonId;
    bpSave();
    return { ok: true, already: true, seasonId };
  }
  if (bpGetTickets() <= 0) {
    return { ok: false, reason: '시즌 해금 티켓이 부족합니다. 현재 시즌 Tier 30 달성 시 티켓 1장을 획득합니다!' };
  }
  BP_STATE.tickets = bpGetTickets() - 1;
  ss.unlocked = true;
  BP_STATE.activeSeasonId = seasonId;
  bpSave();
  return { ok: true, seasonId, ticketsLeft: BP_STATE.tickets };
}

function bpSetActiveSeason(seasonId) {
  if (!BP_SEASONS[seasonId]) return false;
  const ss = bpGetSeasonState(seasonId);
  if (!ss.unlocked) return false;
  BP_STATE.activeSeasonId = seasonId;
  bpSave();
  return true;
}

function bpLoad() {
  try {
    const raw = localStorage.getItem(BP_STORAGE_KEY);
    if (!raw) {
      BP_STATE = _makeInitialBpState();
      return BP_STATE;
    }
    const parsed = JSON.parse(raw);
    const base = _makeInitialBpState();
    if (parsed && typeof parsed === 'object') {
      // v1 -> v2 자동 마이그레이션: 기존 S1 XP가 있으면 S1 자동 해금 유지 (+ 이미 T30이면 티켓 +1 자동 지급!)
      if (parsed.version === 2 && parsed.seasons && typeof parsed.seasons === 'object') {
        base.tickets = Math.max(0, Math.floor(Number(parsed.tickets) || 0));
        for (const sid of BP_SEASON_ORDER) {
          const ps = parsed.seasons[sid];
          if (ps && typeof ps === 'object') {
            base.seasons[sid] = {
              unlocked: !!ps.unlocked,
              xp: Math.min(100000, Math.max(0, Math.floor(Number(ps.xp) || 0))),
              claimedTiers: (ps.claimedTiers && typeof ps.claimedTiers === 'object') ? ps.claimedTiers : {},
              t30TicketGranted: !!ps.t30TicketGranted,
            };
          }
        }
        base.activeSeasonId = (parsed.activeSeasonId && base.seasons[parsed.activeSeasonId] && base.seasons[parsed.activeSeasonId].unlocked)
          ? parsed.activeSeasonId
          : (BP_SEASON_ORDER.find((id) => base.seasons[id].unlocked) || null);
      } else {
        const oldXp = Math.min(100000, Math.max(0, Math.floor(Number(parsed.xp) || 0)));
        if (oldXp > 0 || (parsed.claimedTiers && Object.keys(parsed.claimedTiers).length > 0)) {
          base.seasons.s1_sky_dominion = {
            unlocked: true,
            xp: oldXp,
            claimedTiers: (parsed.claimedTiers && typeof parsed.claimedTiers === 'object') ? parsed.claimedTiers : {},
            t30TicketGranted: false,
          };
          base.activeSeasonId = 's1_sky_dominion';
          base.tickets = 0; // S1 해금에 기본 티켓 1장 사용 처리
          if (oldXp >= BP_SEASON.maxTier * BP_SEASON.xpPerTier) {
            base.seasons.s1_sky_dominion.t30TicketGranted = true;
            base.tickets = 1; // 이미 S1 T30 달성 유저는 S2 해금용 티켓 1장 즉시 지급!
          }
        }
      }
      base.equippedSkin = BP_SKINS[parsed.equippedSkin] ? parsed.equippedSkin : 'default';
      base.equippedFlame = BP_FLAMES[parsed.equippedFlame] ? parsed.equippedFlame : 'default';
      base.equippedTitle = BP_TITLES[parsed.equippedTitle] ? parsed.equippedTitle : 'default';
      if (parsed.challenges && typeof parsed.challenges === 'object') {
        base.challenges.mp_kills = Number(parsed.challenges.mp_kills) || 0;
        base.challenges.mp_matches = Number(parsed.challenges.mp_matches) || 0;
        base.challenges.mp_objective = Number(parsed.challenges.mp_objective) || 0;
      }
      if (parsed.stats && typeof parsed.stats === 'object') {
        Object.assign(base.stats, parsed.stats);
      }
      if (Array.isArray(parsed.processedMatchIds)) {
        base.processedMatchIds = parsed.processedMatchIds.slice(-30);
      }
      if (parsed.devBoosted) base.devBoosted = true;
    }
    BP_STATE = base;
  } catch {
    BP_STATE = _makeInitialBpState();
  }
  return BP_STATE;
}

function bpSave() {
  try {
    localStorage.setItem(BP_STORAGE_KEY, JSON.stringify(BP_STATE));
  } catch {}
}

function bpGetState() {
  return BP_STATE;
}

function bpGetSeasonTier(seasonId) {
  // 대기(미등록) 시즌: 다른 시즌의 티어로 대체 계산되지 않도록 0 (도장·화염·칭호·전용 기체 모두 잠금)
  if (seasonId && !BP_SEASONS[seasonId]) return 0;
  const def = bpGetSeasonDef(seasonId);
  const ss = bpGetSeasonState(def.id);
  if (!ss.unlocked) return 0;
  return Math.min(def.maxTier, Math.floor((ss.xp || 0) / def.xpPerTier));
}

function bpGetCurrentTier() {
  return bpGetSeasonTier(bpGetActiveSeasonId());
}

function bpGetSeasonProgress(seasonId) {
  const def = bpGetSeasonDef(seasonId);
  const ss = bpGetSeasonState(def.id);
  const tier = bpGetSeasonTier(def.id);
  if (tier >= def.maxTier) {
    return { seasonId: def.id, unlocked: ss.unlocked, tier, curXp: def.xpPerTier, needXp: def.xpPerTier, pct: 1, maxed: true, totalXp: ss.xp || 0 };
  }
  const curXp = (ss.xp || 0) % def.xpPerTier;
  return {
    seasonId: def.id,
    unlocked: ss.unlocked,
    tier,
    curXp,
    needXp: def.xpPerTier,
    pct: ss.unlocked ? (curXp / def.xpPerTier) : 0,
    maxed: false,
    totalXp: ss.xp || 0,
  };
}

function bpGetTierProgress() {
  return bpGetSeasonProgress(bpGetActiveSeasonId());
}

function bpIsSkinUnlocked(skinId) {
  const s = BP_SKINS[skinId];
  if (!s) return false;
  if (s.tier <= 0) return true;
  return bpGetSeasonTier(s.seasonId || 's1_sky_dominion') >= s.tier;
}

function bpIsFlameUnlocked(flameId) {
  const f = BP_FLAMES[flameId];
  if (!f) return false;
  if (f.tier <= 0) return true;
  return bpGetSeasonTier(f.seasonId || 's1_sky_dominion') >= f.tier;
}

function bpIsTitleUnlocked(titleId) {
  const t = BP_TITLES[titleId];
  if (!t) return false;
  if (t.tier <= 0) return true;
  return bpGetSeasonTier(t.seasonId || 's1_sky_dominion') >= t.tier;
}

function bpIsAircraftUnlocked(acKey) {
  const node = (typeof TECH_TREE_AIRCRAFT !== 'undefined') ? TECH_TREE_AIRCRAFT[acKey] : null;
  if (!node || !node.bpTierReq) return true;
  const sid = node.bpSeasonId || 's1_sky_dominion';
  return bpGetSeasonTier(sid) >= node.bpTierReq;
}

function bpGetEquipped() {
  const skinId = bpIsSkinUnlocked(BP_STATE.equippedSkin) ? BP_STATE.equippedSkin : 'default';
  const flameId = bpIsFlameUnlocked(BP_STATE.equippedFlame) ? BP_STATE.equippedFlame : 'default';
  const titleId = bpIsTitleUnlocked(BP_STATE.equippedTitle) ? BP_STATE.equippedTitle : 'default';
  return {
    skinId,
    flameId,
    titleId,
    titleTag: (BP_TITLES[titleId] && BP_TITLES[titleId].tag) || '',
  };
}

function bpGetEquippedSkin(skinIdOverride) {
  const id = skinIdOverride || bpGetEquipped().skinId;
  return BP_SKINS[id] || BP_SKINS.default;
}

function bpGetEquippedFlame(flameIdOverride) {
  const id = flameIdOverride || bpGetEquipped().flameId;
  return BP_FLAMES[id] || BP_FLAMES.default;
}

function bpEquipSkin(skinId) {
  if (!bpIsSkinUnlocked(skinId)) return false;
  BP_STATE.equippedSkin = skinId;
  bpSave();
  return true;
}

function bpEquipFlame(flameId) {
  if (!bpIsFlameUnlocked(flameId)) return false;
  BP_STATE.equippedFlame = flameId;
  bpSave();
  return true;
}

function bpEquipTitle(titleId) {
  if (!bpIsTitleUnlocked(titleId)) return false;
  BP_STATE.equippedTitle = titleId;
  bpSave();
  return true;
}

function _bpAwardSmallKp(amount, activeAcKey) {
  const amt = Math.max(0, Math.round(Number(amount) || 0));
  if (!amt || typeof TECH_TREE_STATE === 'undefined') return 0;
  if (!TECH_TREE_STATE.kp) TECH_TREE_STATE.kp = {};
  if (!TECH_TREE_STATE.totalKpEarned) TECH_TREE_STATE.totalKpEarned = {};
  let nation = 'usa';
  if (typeof getAircraftNation === 'function' && activeAcKey) {
    const n = getAircraftNation(activeAcKey);
    if (n && n !== 'boss' && TECH_TREE_STATE.kp[n] != null) {
      nation = n;
    } else if (TECH_TREE_STATE.bossKpTarget && TECH_TREE_STATE.kp[TECH_TREE_STATE.bossKpTarget] != null) {
      nation = TECH_TREE_STATE.bossKpTarget;
    } else if (n && n !== 'boss') {
      nation = n;
    }
  }
  TECH_TREE_STATE.kp[nation] = (TECH_TREE_STATE.kp[nation] || 0) + amt;
  TECH_TREE_STATE.totalKpEarned[nation] = (TECH_TREE_STATE.totalKpEarned[nation] || 0) + amt;
  if (typeof saveTechTree === 'function') saveTechTree();
  return amt;
}

// 멀티 매치 종료 시 현재 활성 시즌 배틀패스 XP 정산 (T30 달성 시 시즌 해금 티켓 +1 자동 지급!)
function bpRecordMatchResult(matchOverMsg, myPlayerId, roomSnapshot) {
  if (!matchOverMsg || !Array.isArray(matchOverMsg.scoreboard)) return null;
  const isTestNoFire = !!(
    (matchOverMsg && matchOverMsg.testNoEnemyFire) ||
    (roomSnapshot && roomSnapshot.rules && roomSnapshot.rules.testNoEnemyFire) ||
    (typeof window !== 'undefined' && window.W && (window.W.testNoEnemyFire || window.W.mpBotTestNoFire))
  );
  if (isTestNoFire) {
    const previewSeason = bpGetActiveSeason();
    return {
      skippedTestMode: true,
      seasonName: previewSeason.shortName,
      humanCount: 1,
      mul: 0,
      mulLabel: '테스트 모드 (적립 불가)',
      mulColor: '#ff9a55',
      rawMatchXp: 0,
      matchXp: 0,
      challengeBonusXp: 0,
      totalGainXp: 0,
      completedChallenges: [],
      prevTier: bpGetSeasonTier(previewSeason.id),
      newTier: bpGetSeasonTier(previewSeason.id),
      tierUps: 0,
      newlyUnlocked: [],
      ticketEarned: false,
      totalKpGained: 0,
      won: false,
      isMvp: false,
      progress: bpGetSeasonProgress(previewSeason.id),
    };
  }
  // 아직 어떤 시즌도 안 연 신규 유저가 실전 매치를 끝냈다면 기본 티켓으로 S1 자동 활성화(유저가 나중에 S2부터 열었으면 S2 유지)
  if (!BP_SEASON_ORDER.some((id) => bpIsSeasonUnlocked(id)) && bpGetTickets() > 0) {
    bpUnlockSeasonWithTicket('s1_sky_dominion');
  }
  const activeSeason = bpGetActiveSeason();
  const ss = bpGetSeasonState(activeSeason.id);
  const matchKey = `${matchOverMsg.roomId || 'r'}_${(matchOverMsg.match && matchOverMsg.match.startedAt) || ''}_${matchOverMsg.winReason || ''}_${matchOverMsg.scoreboard.map(r => r.score).join(',')}`;
  if (BP_STATE.processedMatchIds.includes(matchKey)) return null;

  const me = matchOverMsg.scoreboard.find((r) => r.id === myPlayerId);
  if (!me) return null;

  let humanCount = Number(matchOverMsg.humanCount);
  if (!Number.isFinite(humanCount) || humanCount < 1) {
    if (roomSnapshot && Array.isArray(roomSnapshot.players)) {
      humanCount = roomSnapshot.players.filter((p) => !p.isBot && p.connected !== false).length;
    } else {
      humanCount = matchOverMsg.scoreboard.filter((r) => !r.isBot).length;
    }
  }
  humanCount = Math.max(1, Math.floor(humanCount));

  const multInfo = bpGetHumanMultiplier(humanCount);
  const won = (matchOverMsg.winner === me.team) || (matchOverMsg.winner === me.id);
  const isMvp = matchOverMsg.scoreboard[0] && matchOverMsg.scoreboard[0].id === me.id && (me.score || 0) > 0;

  const completeXp = 140;
  const killXp = (me.kills || 0) * 65;
  const assistXp = (me.assists || 0) * 30;
  const objXp = Math.min(360, Math.round((me.capPts || 0) * 1.4 + (me.baseDmg || 0) * 0.28));
  const winXp = won ? 120 : 0;
  const mvpXp = isMvp ? 60 : 0;
  const rawMatchXp = completeXp + killXp + assistXp + objXp + winXp + mvpXp;
  const matchXp = Math.max(25, Math.round(rawMatchXp * multInfo.mul));

  const progScale = humanCount <= 1 ? 0.5 : 1.0;
  const completedChallenges = [];
  let challengeBonusXp = 0;

  const deltas = {
    mp_kills: (me.kills || 0) * progScale,
    mp_matches: 1 * progScale,
    mp_objective: ((me.capPts || 0) + Math.round((me.baseDmg || 0) * 0.35)) * progScale,
  };
  for (const ch of BP_CHALLENGES) {
    const cur = (BP_STATE.challenges[ch.id] || 0) + (deltas[ch.id] || 0);
    if (cur >= ch.goal) {
      const times = Math.floor(cur / ch.goal);
      BP_STATE.challenges[ch.id] = +(cur - times * ch.goal).toFixed(2);
      const gain = Math.round(ch.rewardXp * times * (humanCount <= 1 ? 0.5 : 1.0));
      challengeBonusXp += gain;
      completedChallenges.push({ id: ch.id, title: ch.title, xp: gain });
    } else {
      BP_STATE.challenges[ch.id] = +cur.toFixed(2);
    }
  }

  const prevTier = bpGetSeasonTier(activeSeason.id);
  const totalGainXp = matchXp + challengeBonusXp;
  ss.xp = Math.min(100000, Math.max(0, Math.floor((ss.xp || 0) + totalGainXp)));
  const newTier = bpGetSeasonTier(activeSeason.id);

  let totalKpGained = 0;
  let ticketEarned = false;
  const newlyUnlocked = [];
  for (const rw of (activeSeason.tiers || [])) {
    if (rw.tier <= newTier && !ss.claimedTiers[rw.tier]) {
      ss.claimedTiers[rw.tier] = true;
      if (rw.type === 'kp') {
        totalKpGained += _bpAwardSmallKp(rw.amount, me.aircraft);
      }
      newlyUnlocked.push(rw);
    }
  }
  // Tier 30 최종 기체 최초 달성 시 '시즌 해금 티켓 +1' 자동 지급!
  if (newTier >= activeSeason.maxTier && !ss.t30TicketGranted) {
    ss.t30TicketGranted = true;
    BP_STATE.tickets = bpGetTickets() + 1;
    ticketEarned = true;
  }

  BP_STATE.stats.matches = (BP_STATE.stats.matches || 0) + 1;
  if (won) BP_STATE.stats.wins = (BP_STATE.stats.wins || 0) + 1;
  BP_STATE.stats.kills = (BP_STATE.stats.kills || 0) + (me.kills || 0);
  BP_STATE.stats.assists = (BP_STATE.stats.assists || 0) + (me.assists || 0);
  BP_STATE.stats.baseDmg = (BP_STATE.stats.baseDmg || 0) + (me.baseDmg || 0);
  BP_STATE.stats.totalXp = (BP_STATE.stats.totalXp || 0) + totalGainXp;
  BP_STATE.processedMatchIds.push(matchKey);
  if (BP_STATE.processedMatchIds.length > 30) BP_STATE.processedMatchIds.shift();
  bpSave();

  return {
    seasonName: activeSeason.shortName,
    humanCount,
    mul: multInfo.mul,
    mulLabel: multInfo.label,
    mulColor: multInfo.color,
    rawMatchXp,
    matchXp,
    challengeBonusXp,
    totalGainXp,
    completedChallenges,
    prevTier,
    newTier,
    tierUps: Math.max(0, newTier - prevTier),
    newlyUnlocked,
    ticketEarned,
    totalKpGained,
    won,
    isMvp,
    progress: bpGetSeasonProgress(activeSeason.id),
  };
}

function bpResetProgress() {
  BP_STATE = _makeInitialBpState();
  bpSave();
}

// 개발자 테스트용 숨겨진 12자리 코드 검증 및 현재 보고 있는(또는 활성) 시즌 즉시 Tier 30 달성 + T30 티켓 지급!
function _bpHashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// 개발자 테스트용 전 시즌 공용 고정 코드 검증 (기존 S1 코드 + 신규 전 시즌 고정 코드 모두 지원)
const _BP_DEV_HASHES = new Set([3544812238, 3751736507]);

function bpRedeemHiddenCode(rawCode, targetSeasonId) {
  const norm = String(rawCode || '').trim().toUpperCase().replace(/[\s-]/g, '');
  if (norm.length !== 12 || !_BP_DEV_HASHES.has(_bpHashCode(norm))) {
    return { ok: false, reason: '유효하지 않은 코드입니다.' };
  }
  const sid = (targetSeasonId && BP_SEASONS[targetSeasonId]) ? targetSeasonId : bpGetActiveSeasonId();
  const def = bpGetSeasonDef(sid);
  const ss = bpGetSeasonState(sid);
  ss.unlocked = true;
  BP_STATE.activeSeasonId = sid;
  const maxXp = def.maxTier * def.xpPerTier;
  const prevTier = bpGetSeasonTier(sid);
  ss.xp = Math.max(ss.xp || 0, maxXp);
  const newTier = bpGetSeasonTier(sid);
  for (const rw of (def.tiers || [])) {
    if (rw.tier <= newTier) ss.claimedTiers[rw.tier] = true;
  }
  let ticketEarned = false;
  if (newTier >= def.maxTier && !ss.t30TicketGranted) {
    ss.t30TicketGranted = true;
    BP_STATE.tickets = bpGetTickets() + 1;
    ticketEarned = true;
  }
  BP_STATE.devBoosted = true;
  bpSave();
  let kpRes = null;
  if (typeof grantDevFullTreeKp === 'function') {
    kpRes = grantDevFullTreeKp(50);
  }
  return { ok: true, seasonId: sid, prevTier, newTier, ticketEarned, kpGranted: !!(kpRes && kpRes.totalAdded >= 0), kpAdded: kpRes ? kpRes.totalAdded : 0 };
}
if (typeof window !== 'undefined') window.bpRedeemHiddenCode = bpRedeemHiddenCode;

bpLoad();

// ============================================================================
// 배틀패스 전용 기체 2종 등록 (싱글·멀티 공용)
//   1) Tier 15: F-15S/MTD (4.5세대 2D 추력편향 카나드 실험기)
//   2) Tier 30: XFA-27 Scarface  (6세대 가변익 카나드 스텔스 슈퍼기)
// ============================================================================
(function registerBattlePassAircraft() {
  if (typeof AIRCRAFT === 'undefined') return;

  // 1) F-15S/MTD (Tier 15)
  AIRCRAFT.f15smtd = {
    key: 'f15smtd',
    name: 'F-15S/MTD',
    desc: '배틀패스 티어 15 전용 · 전방 카나드와 2D 사각 추력편향 노즐을 결합한 초고기동 실험기',
    emptyLb: 32500,
    fuelLb: 14200,
    wetN: 47540 * LBF, // 실기 1988 F-15S/MTD 고증: F100-PW-220 x2 (23,770 lbf x2)
    dryN: 29180 * LBF, // 실기 F100-PW-220 x2 밀리터리 추력 (14,590 lbf x2)
    burnDry: (0.76 * 29180 / 3600) * 0.8,
    abMul: 2.9,
    S: 58.2,
    cd0: 0.0175,       // 전방 카나드 + 2D 사각 추력편향/역추진 노즐 항력 반영
    k: 0.092,
    clA: 5.35,
    aStall: 0.44,
    clMax: 1.88,
    maxAoA: 0.72,
    fcsAoA: 0.60,
    pr: 1.18,
    rr: 2.95,
    yr: 0.68,
    fcsG: 11.5,
    structG: 15.0,
    hp: 175,
    gearH: 1.9,
    gun: 620,
    gunName: 'M61A1 20mm',
    gunRate: 100,
    gunDmg: 8,
    rwrDeg: 0.8,
    maws: { range: 8500 },
    maxStt: 4,
    twsSalvoMax: 4,
    supercruise: false, // 실기 F-15S/MTD 고증: 슈퍼크루즈 미지원
    hasIrst: true,
    hasTgp: true,
    tgpName: 'AN/AAQ-33 Sniper XR 타게팅포드',
    hasThrustReverser: true,
    tvc: { g: 7.5, gNeg: 4.5, gYaw: 0, drag: 0.045 }, // 실기 2D 사각형 노즐: 피치(±20°)·롤 차등·역추진만 가능, 요(Yaw) 추력편향 불가
    ammoNames: { aim9: 'AIM-9X', aim120: 'AIM-120D' },
    loadouts: [
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim120', aim7: 0 },
      { aim9: 4, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0 },
    ],
    loadouts2: [
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, sdb: 8, aargm: 2 },
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, jassm: 2, gbu32: 4 },
    ],
    loadouts3: [
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, ashm: 4 },
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, lrasm: 2, aargm: 2 },
    ],
    loadouts4: [
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim120', aim7: 0, sdb: 8 },
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim120', aim7: 0 },
    ],
  };

  // 2) XFA-27 Scarface (Tier 30)
  AIRCRAFT.xfa27 = {
    key: 'xfa27',
    name: 'XFA-27 Scarface',
    desc: '배틀패스 티어 30 최종 전용 · 가변익 카나드 스텔스 슈퍼기 · 4연발 고속 동시교전 특화',
    emptyLb: 32600,
    fuelLb: 21000,
    wetN: 382000,
    dryN: 248000,
    burnDry: 7.1,
    abMul: 2.55,
    S: 53.5,
    cd0: 0.0116,
    k: 0.080,
    clA: 5.70,
    aStall: 0.56,
    clMax: 2.10,
    maxAoA: 0.92,
    fcsAoA: 0.74,
    pr: 1.38,
    rr: 3.55,
    yr: 0.82,
    fcsG: 14.5,
    structG: 20.0,
    hp: 195,
    gearH: 1.92,
    gun: 840,
    gunName: 'M61A2(XFA-27 varient)',
    gunRate: 110,
    gunDmg: 10,
    rwrDeg: 0.5,
    stealthLock: 4200,
    maws: { range: 11500 },
    maxStt: 6,
    sttPeriphery: 4,
    twsSalvoMax: 6,
    twsPenalty: 0.14,
    supercruise: true,
    hasIrst: true,
    hasTgp: true,
    tgpName: 'AN/AAQ-40 EOTS 광학표적지시',
    swing: { min: 20, max: 66, rate: 16, presets: [20, 42, 66], cd0Max: 0.0096, clAMax: 0.068 * R2D, aStallMax: 24 * D2R, clMaxMax: 1.58, maxAoAMax: 42 * D2R, rollMul: 1.24, autoMachMin: 0.65, autoMachMax: 1.28 },
    tvc: { g: 9.8, gNeg: 5.8, gYaw: 4.8, drag: 0.038 },
    ammoNames: { aim9: 'AIM-9X Sidewinder', aim120: 'Darkfire BVRAAM' },
    loadouts: [
      { aim9: 4, aim9Type: 'qaam', aim120: 8, aim120Type: 'darkfire', aim7: 0 },
      { aim9: 6, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0 },
    ],
    loadouts2: [
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, sdb: 8, jassm: 2 },
      { aim9: 4, aim9Type: 'qaam', aim120: 6, aim120Type: 'darkfire', aim7: 0, aargm: 4 },
    ],
    loadouts3: [
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, ashm: 4 },
      { aim9: 4, aim9Type: 'qaam', aim120: 6, aim120Type: 'darkfire', aim7: 0, lrasm: 4 },
    ],
    loadouts4: [
      { aim9: 4, aim9Type: 'qaam', aim120: 8, aim120Type: 'darkfire', aim7: 0, sdb: 8 },
      { aim9: 4, aim9Type: 'aim9', aim120: 8, aim120Type: 'darkfire', aim7: 0, ashm: 4 },
    ],
  };

  // 3) F-16XL Cranked-Arrow (S2 Tier 15 · 4.5세대 크랭크드-애로우 델타 전폭 실증기)
  AIRCRAFT.f16xl = {
    key: 'f16xl',
    name: 'F-16XL Cranked-Arrow',
    desc: '배틀패스 S2 티어 15 전용 · 크랭크드-애로우 델타익으로 내부 연료 +82% · 저저항 고속 폭장에 특화된 전폭 실증기',
    S: 60.0,
    emptyLb: 22000,
    fuelLb: 12750,
    wetN: 29500 * LBF,  // 실기 F-16XL-2 고증: F110-GE-129 단발 애프터버너 추력 (29,500 lbf)
    dryN: 17155 * LBF,  // 실기 F110-GE-129 밀리터리 추력 (17,155 lbf)
    burnDry: (0.76 * 17155 / 3600) * 0.78,
    abMul: 2.95,
    cd0: 0.0168,
    k: 0.088,
    clA: 0.068 * R2D,
    clMax: 1.48,
    aStall: 25 * D2R,
    fcsAoA: 24 * D2R,
    maxAoA: 36 * D2R,
    pr: 62 * D2R,
    rr: 195 * D2R,
    yr: 36 * D2R,
    fcsG: 9.0,
    structG: 13.0,
    radarRange: 76000,
    radarCone: 60 * D2R,
    radarTrackMax: 6,
    rcsRange: 30000,
    irRange: 26000,
    cm: 45,
    hp: 165,
    gearH: 1.75,
    gun: 511,
    gunName: 'M61A1 20mm',
    gunRate: 100,
    gunDmg: 8,
    rwrDeg: 1.0,
    maws: { range: 7000 },
    maxStt: 4,
    twsSalvoMax: 4,
    supercruise: false, // 실기 F-16XL 고증: 실전 슈퍼크루즈 미지원
    hasTgp: true,
    tgpName: 'AN/AAQ-33 Sniper XR 타게팅포드',
    ammoNames: { aim9: 'AIM-9X', aim120: 'AIM-120C' },
    loadouts: [
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0 },
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, sdb: 8, gbu32: 4 },
    ],
    loadouts2: [
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, sdb: 8, jassm: 2 },
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, gbu32: 4, aargm: 2 },
    ],
    loadouts3: [
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, ashm: 2, sdb: 8 },
    ],
    loadouts4: [
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, sdb: 12 },
    ],
  };

  // 4) ADF-01 FALKEN (S2 Tier 30 · 6세대 COFFIN 전진익 슈퍼기 — TLS 전술 레이저 / FAEB 기화폭탄 택1)
  AIRCRAFT.adf01 = {
    key: 'adf01',
    name: 'ADF-01 FALKEN',
    desc: '배틀패스 S2 티어 30 최종 보상 · 전방 개폐식 COFFIN 기수에 TLS 전술 레이저 또는 FAEB 기화폭탄을 택1 탑재하는 6세대 슈퍼기',
    S: 54.0,
    emptyLb: 38360,
    fuelLb: 17800,
    wetN: 82700 * LBF,
    dryN: 54400 * LBF,
    burnDry: (0.64 * 54400 / 3600) * 0.72,
    abMul: 2.60,
    cd0: 0.0116,
    k: 0.072,
    clA: 0.075 * R2D,
    clMax: 1.72,
    aStall: 30 * D2R,
    fcsAoA: 29 * D2R,
    maxAoA: 52 * D2R,
    pr: 88 * D2R,
    rr: 235 * D2R,
    yr: 46 * D2R,
    fcsG: 11.5,
    structG: 16.5,
    radarRange: 105000,
    radarCone: 75 * D2R,
    radarTrackMax: 8,
    rcsRange: 18500,
    irRange: 24000,
    cm: 60,
    hp: 215,
    gearH: 1.9,
    gun: 900,
    gunName: '25mm COFFIN 고속기관포',
    gunRate: 110,
    gunDmg: 9.5,
    rwrDeg: 0.4,
    maws: { range: 11500 },
    maxStt: 6,
    twsSalvoMax: 6,
    supercruise: true,
    hasIrst: true,
    hasTgp: true,
    tgpName: 'COFFIN 360° 전방위 광학센서',
    tvc: { g: 9.5, gNeg: 5.5, gYaw: 4.6, drag: 0.036 },
    ammoNames: { aim9: 'AIM-9X Sidewinder', aim120: 'Darkfire BVRAAM' },
    loadouts: [
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, hasTls: true },
      { aim9: 4, aim9Type: 'qaam', aim120: 6, aim120Type: 'darkfire', aim7: 0, bombs: 4, bomb: 'faeb' },
    ],
    loadouts2: [
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, bombs: 4, bomb: 'faeb' },
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, hasTls: true, sdb: 8 },
    ],
    loadouts3: [
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, hasTls: true, ashm: 2 },
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, bombs: 4, bomb: 'faeb' },
    ],
    loadouts4: [
      { aim9: 4, aim9Type: 'qaam', aim120: 6, aim120Type: 'darkfire', aim7: 0, hasTls: true },
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, bombs: 4, bomb: 'faeb' },
    ],
  };

  if (typeof AIRCRAFT_CLASS !== 'undefined') {
    AIRCRAFT_CLASS.f15smtd = { cat: 'FIGHTER', sub: '2D TVC 실험 제공기' };
    AIRCRAFT_CLASS.xfa27   = { cat: 'SPECIAL', sub: '가변익 함재 슈퍼플레인' };
    AIRCRAFT_CLASS.f16xl   = { cat: 'STRIKE',  sub: '크랭크드 애로우 고속 전폭' };
    AIRCRAFT_CLASS.adf01   = { cat: 'SPECIAL', sub: 'COFFIN 6세대 슈퍼플레인' };
  }
  if (typeof AIRCRAFT_WING_TYPE !== 'undefined') {
    AIRCRAFT_WING_TYPE.f15smtd = 'CROPPED_DELTA';
    AIRCRAFT_WING_TYPE.xfa27 = 'SWING_WING';
    AIRCRAFT_WING_TYPE.f16xl = 'DOUBLE_DELTA';
    AIRCRAFT_WING_TYPE.adf01 = 'FORWARD_SWEPT';
  }
  if (typeof AIRCRAFT_DATALINK !== 'undefined') {
    if (!AIRCRAFT_DATALINK.f15smtd) AIRCRAFT_DATALINK.f15smtd = 'LINK16';
    if (!AIRCRAFT_DATALINK.xfa27) AIRCRAFT_DATALINK.xfa27 = 'OMNI';
    if (!AIRCRAFT_DATALINK.f16xl) AIRCRAFT_DATALINK.f16xl = 'LINK16';
    if (!AIRCRAFT_DATALINK.adf01) AIRCRAFT_DATALINK.adf01 = 'OMNI';
  }
  if (typeof AIRCRAFT_RWR !== 'undefined') {
    AIRCRAFT_RWR.f15smtd = AIRCRAFT_RWR.f15ex || AIRCRAFT_RWR.f15;
    AIRCRAFT_RWR.xfa27 = AIRCRAFT_RWR.x02s || AIRCRAFT_RWR.f22;
    AIRCRAFT_RWR.f16xl = AIRCRAFT_RWR.f16v || AIRCRAFT_RWR.f16;
    AIRCRAFT_RWR.adf01 = AIRCRAFT_RWR.adfx02 || AIRCRAFT_RWR.x02s;
  }
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    TECH_TREE_AIRCRAFT.f15smtd = {
      key: 'f15smtd',
      nation: 'bp',
      gen: '4.5',
      genIdx: 2,
      col: 0,
      row: 0,
      cost: 0,
      prereq: [],
      bpSeasonId: 's1_sky_dominion',
      bpTierReq: 15,
      role: 'S1 T15 · 2D TVC 실험기',
    };
    TECH_TREE_AIRCRAFT.xfa27 = {
      key: 'xfa27',
      nation: 'bp',
      gen: '6',
      genIdx: 4,
      col: 1,
      row: 0,
      cost: 0,
      prereq: [],
      bpSeasonId: 's1_sky_dominion',
      bpTierReq: 30,
      role: 'S1 T30 · 가변익 슈퍼기',
    };
    TECH_TREE_AIRCRAFT.f16xl = {
      key: 'f16xl',
      nation: 'bp',
      gen: '4.5',
      genIdx: 2,
      col: 0,
      row: 1,
      cost: 0,
      prereq: [],
      bpSeasonId: 's2_crimson_horizon',
      bpTierReq: 15,
      role: 'S2 T15 · 크랭크드 델타 전폭기',
    };
    TECH_TREE_AIRCRAFT.adf01 = {
      key: 'adf01',
      nation: 'bp',
      gen: '6',
      genIdx: 4,
      col: 1,
      row: 1,
      cost: 0,
      prereq: [],
      bpSeasonId: 's2_crimson_horizon',
      bpTierReq: 30,
      role: 'S2 T30 · COFFIN TLS/FAEB',
    };
  }
  if (typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined') {
    PYLON_AIRFRAME_CAP_OVERRIDES.f15smtd = { maxPayloadLb: 15000, maxArh: 8, maxIr: 4, maxAamTotal: 10, maxCruise: 2, maxAshm: 4 };
    PYLON_AIRFRAME_CAP_OVERRIDES.xfa27 = { maxPayloadLb: 15500, maxArh: 10, maxIr: 6, maxAamTotal: 14, maxCruise: 2, maxAshm: 4 };
    PYLON_AIRFRAME_CAP_OVERRIDES.f16xl = { maxPayloadLb: 18000, maxArh: 6, maxIr: 2, maxAamTotal: 6, maxCruise: 2, maxAshm: 2 };
    PYLON_AIRFRAME_CAP_OVERRIDES.adf01 = { maxPayloadLb: 16500, maxArh: 8, maxIr: 4, maxAamTotal: 12, maxCruise: 2, maxAshm: 2 };
  }
  if (typeof UNIFIED_M3_LOADOUTS !== 'undefined') {
    UNIFIED_M3_LOADOUTS.f15smtd = [
      { aim9: 0, aim120: 0, aim7: 0, sdb: 8, jassm: 2 },
      { aim9: 0, aim120: 0, aim7: 0, gbu32: 6, aargm: 2 },
    ];
    UNIFIED_M3_LOADOUTS.xfa27 = [
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'darkfire', aim7: 0, sdb: 8, jassm: 2 },
      { aim9: 2, aim9Type: 'qaam', aim120: 4, aim120Type: 'darkfire', aim7: 0, ashm: 4, sdb: 8 },
    ];
    UNIFIED_M3_LOADOUTS.f16xl = [
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, sdb: 8, jassm: 2 },
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, gbu32: 4, aargm: 2 },
    ];
    UNIFIED_M3_LOADOUTS.adf01 = [
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, bombs: 4, bomb: 'faeb' },
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'darkfire', aim7: 0, hasTls: true },
    ];
  }
  if (typeof AC_GUN_MOUNT_OVERRIDE !== 'undefined') {
    AC_GUN_MOUNT_OVERRIDE.f15smtd = { xOff: 1.05, yOff: 0.14 };
    AC_GUN_MOUNT_OVERRIDE.xfa27 = { xOff: 0.82, yOff: 0.10 };
    AC_GUN_MOUNT_OVERRIDE.f16xl = { xOff: -0.78, yOff: 0.22 };
    AC_GUN_MOUNT_OVERRIDE.adf01 = { xOff: 0.90, yOff: 0.08 };
  }
  if (typeof AC_WEAPON_MOUNT_PROFILE !== 'undefined') {
    AC_WEAPON_MOUNT_PROFILE.f15smtd = AC_WEAPON_MOUNT_PROFILE.f15ex || AC_WEAPON_MOUNT_PROFILE.f15;
    AC_WEAPON_MOUNT_PROFILE.xfa27 = AC_WEAPON_MOUNT_PROFILE.x02s || AC_WEAPON_MOUNT_PROFILE.f22;
    AC_WEAPON_MOUNT_PROFILE.f16xl = AC_WEAPON_MOUNT_PROFILE.f16v || AC_WEAPON_MOUNT_PROFILE.f16;
    AC_WEAPON_MOUNT_PROFILE.adf01 = AC_WEAPON_MOUNT_PROFILE.adfx02 || AC_WEAPON_MOUNT_PROFILE.x02s;
  }
  if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc)) {
    for (const kInt of ['xfa27', 'adf01']) {
      if (!STORES.internalAc.includes(kInt)) STORES.internalAc.push(kInt);
    }
  }
  if (typeof AC_FLAVOR !== 'undefined') {
    if (!AC_FLAVOR.f15smtd) AC_FLAVOR.f15smtd = [
      '단거리 이착륙(STOL)과 초고기동 실증을 위해 F-15B 동체에 대형 전방 카나드와 2차원 추력편향 노즐을 결합한 기술 실증 전투기.',
      '디지털 비행·추진 통합 제어 체계가 전방 카나드와 추력편향 노즐을 실시간으로 협조시켜 저속 고받음각 영역에서도 기수를 예리하게 제어한다.',
      '노즐의 역추력 제동 기능으로 짧은 활주로에서도 단거리 착륙이 가능하며, 강력한 쌍발 추중비를 바탕으로 근접 선회전에서 압도적인 에너지 회복력을 발휘한다.',
      '후기 개량 시험을 통해 다축 추력편향과 능동 비행 제어 기술까지 입증하며 차세대 초고기동 전투기 설계의 토대를 마련했다.',
      '개발 목적을 그대로 담아 「S/MTD(단거리 이착륙 및 조종기술 시험기)」라는 애칭으로 불린다.',
    ];
    if (!AC_FLAVOR.xfa27) AC_FLAVOR.xfa27 = [
      '스카페이스 편대의 결전 운용을 목표로 가변후퇴익과 전방 카나드, 저피탐 차인 동체를 결합해 극비리에 개발한 6세대 함재 슈퍼플레인.',
      '고속 침투 시에는 가변 주익을 날렵하게 후퇴시켜 공기저항을 줄이고, 근접 선회전에서는 주익을 전방으로 펼쳐 경이로운 선회율과 저속 기동성을 발휘한다.',
      '동체 내부 무장창에 통합된 4연장 고속 발사 미사일 체계와 다표적 동시 교전 레이더가 공중 우세와 함대 타격을 모두 단숨에 제압한다.',
      '전방향 추력편향 노즐과 초고강도 복합재 기골이 맞물려 극한의 고기동과 항공모함 이착함 작전을 동시에 소화한다.',
      '전설적인 편대의 문장과 불사조의 상징을 이어받아 「스카페이스(상처 난 불사조)」라는 애칭으로 불린다.',
    ];
    if (!AC_FLAVOR.f16xl) AC_FLAVOR.f16xl = [
      '기존 F-16의 동체를 연장하고 주익 면적이 두 배에 달하는 크랭크드-애로우(이중 후퇴) 델타익을 결합해 개발한 미 공군 차기 전술폭격 실증기.',
      '거대한 복합재 델타익 내부에 기존 F-16 대비 82% 증가한 대용량 연료를 수용해, 외부 연료탱크 없이도 장거리 고속 침투와 막대한 폭장 운반을 동시에 실현한다.',
      '동체 하부에 반매립되는 공대공 미사일 4발과 주익 하부 다중 저저항 파일런에 정밀유도폭탄과 순항미사일을 촘촘히 탑재해 다목적 타격 능력을 극대화했다.',
      'F-15E 스트라이크 이글과의 경합 끝에 양산은 무산되었으나, 이후 NASA 초음속 층류 제어 시험기로 활약하며 고속 델타익 공력 설계의 이정표를 남겼다.',
      '이중 후퇴 화살 날개의 독창적인 실루엣에서 따온 「크랭크드-애로우(화살익 팔콘)」라는 애칭으로 불린다.',
    ];
    if (!AC_FLAVOR.adf01) AC_FLAVOR.adf01 = [
      '그룬더 인더스트리가 차세대 유·무인 통합 전투 개념을 극대화해 외부 캐노피를 완전히 폐지하고 전진익과 COFFIN 체계를 결합한 6세대 실험 슈퍼플레인.',
      '장갑화된 밀폐 조종석과 기체 전면에 분산된 360도 광학·열영상 센서 어레이가 사각지대 없는 시야와 극한 전자전 환경에서의 압도적 상황 인식 능력을 제공한다.',
      '개폐식 기수 특수 무장창에 고출력 전술 레이저 시스템(TLS) 또는 광역 기화폭탄(FAEB)을 임무에 맞춰 탑재할 수 있으며, 내부 무장창의 다표적 유도 무장이 전장을 단숨에 제압한다.',
      '대형 전방 카나드와 전진익, 쌍발 3차원 추력편향 노즐이 맞물려 기존 물리 법칙을 비웃는 초고기동 선회력과 고속 돌파 능력을 동시에 발휘한다.',
      '붉은 기체로 하늘을 호령하는 전설적인 전투 병기의 상징을 담아 「팔켄(매)」이라는 애칭으로 불린다.',
    ];
  }

  // ---- 전 기체 레이더 프로파일 보완 · 기계식 STT / 현실 전자식 DTT(2) / 가상기 MTT(3+) · GMTI/A2G-Only 정규화 ----
  const A2G_ONLY_RADAR_KEYS = new Set([
    'b2a', 'b1b', 'su24', 'su24mp', 'tu22', 'tu160m2', 'h6k', 'h20', 'pakda',
    'tornado', 'a7d', 'ac130', 'super_etendard', 'bm335',
  ]);
  const A2A_ONLY_NO_GMTI_KEYS = new Set([
    'f15', 'f15j', 'f14d', 'mig31', 'mig31k', 'su27', 'su33', 'mig29', 'mig21',
    'f4e', 'f4ej_kai', 'f8e', 'mirage3', 'j35j', 'j7e', 'q5e', 'kf5e', 'f5e',
    'f86f', 'f86f_rok', 'f84f', 'f9f', 'fj4b', 'mig17f', 'mig19', 'j6', 'mystere4', 'j29f', 'j32b',
    'a10', 'su25', 'su25sm3', 'a4m', 'harrier_gr3', 'harrier_na', 'yak38m', 'su17m4', 'f22',
  ]);
  if (typeof RADAR_PROFILE !== 'undefined') {
    if (!RADAR_PROFILE.b2a) RADAR_PROFILE.b2a = { gen: 'AESA', radar: 'AN/APQ-181 AESA (A2G/GMTI)', detRangeM: 185000, lockRangeM: 140000, fovDeg: 70, lookDownMul: 1.0, stealthDetMul: 1.0, lpi: true, a2gOnly: true, gmti: true, gmtiRangeM: 160000, notchGateMs: 12, notchBlockT: 1.3 };
    if (!RADAR_PROFILE.f35a_rok && RADAR_PROFILE.f35a) RADAR_PROFILE.f35a_rok = Object.assign({}, RADAR_PROFILE.f35a);
    if (!RADAR_PROFILE.j15dt) RADAR_PROFILE.j15dt = { gen: 'AESA', radar: 'KLJ-7A / Type 1475 AESA', detRangeM: 205000, lockRangeM: 165000, fovDeg: 75, lookDownMul: 0.96, stealthDetMul: 1.25, lpi: true, gmti: true, gmtiRangeM: 135000, notchGateMs: 12, notchBlockT: 1.3 };
    if (!RADAR_PROFILE.f15smtd) RADAR_PROFILE.f15smtd = { gen: 'MECH', radar: 'AN/APG-70', detRangeM: 155000, lockRangeM: 120000, fovDeg: 60, lookDownMul: 0.88, stealthDetMul: 0.92, lpi: false, gmti: true, gmtiRangeM: 95000, notchGateMs: 22, notchBlockT: 1.8 };
    if (!RADAR_PROFILE.f16xl) RADAR_PROFILE.f16xl = { gen: 'MECH', radar: 'AN/APG-66/68', detRangeM: 115000, lockRangeM: 88000, fovDeg: 60, lookDownMul: 0.86, stealthDetMul: 0.90, lpi: false, gmti: true, gmtiRangeM: 80000, notchGateMs: 24, notchBlockT: 1.9 };
    if (!RADAR_PROFILE.xfa27) RADAR_PROFILE.xfa27 = { gen: 'AESA', radar: 'XFA-27 Multi-Target AESA', detRangeM: 220000, lockRangeM: 175000, fovDeg: 82, lookDownMul: 1.0, stealthDetMul: 1.50, lpi: true, gmti: true, gmtiRangeM: 155000, notchGateMs: 9, notchBlockT: 1.0 };
    if (!RADAR_PROFILE.adf01) RADAR_PROFILE.adf01 = { gen: 'AESA', radar: 'COFFIN Omni-AESA', detRangeM: 225000, lockRangeM: 180000, fovDeg: 84, lookDownMul: 1.0, stealthDetMul: 1.55, lpi: true, gmti: true, gmtiRangeM: 160000, notchGateMs: 9, notchBlockT: 1.0 };
    if (!RADAR_PROFILE.ac130) RADAR_PROFILE.ac130 = { gen: 'MECH', radar: 'AN/APQ-180 SAR/GMTI', detRangeM: 85000, lockRangeM: 65000, fovDeg: 65, lookDownMul: 0.92, stealthDetMul: 0.90, lpi: false, a2gOnly: true, gmti: true, gmtiRangeM: 75000, notchGateMs: 36, notchBlockT: 2.4 };
    if (!RADAR_PROFILE.bm335) RADAR_PROFILE.bm335 = { gen: 'AESA', radar: 'ESF Wide-Area SAR/GMTI', detRangeM: 180000, lockRangeM: 140000, fovDeg: 75, lookDownMul: 1.0, stealthDetMul: 1.0, lpi: true, a2gOnly: true, gmti: true, gmtiRangeM: 165000, notchGateMs: 14, notchBlockT: 1.4 };
  }
  if (typeof AIRCRAFT !== 'undefined') {
    const ficSet = (typeof FICTIONAL_AIRCRAFT_KEYS !== 'undefined') ? FICTIONAL_AIRCRAFT_KEYS : new Set();
    for (const [k, ac] of Object.entries(AIRCRAFT)) {
      if (!ac) continue;
      const rp = (typeof RADAR_PROFILE !== 'undefined' && RADAR_PROFILE[k]) || null;
      const isA2gOnly = A2G_ONLY_RADAR_KEYS.has(k);
      if (rp) {
        if (isA2gOnly) rp.a2gOnly = true;
        const canGmti = !ac.noRadar && (isA2gOnly || !A2A_ONLY_NO_GMTI_KEYS.has(k));
        if (rp.gmti === undefined) rp.gmti = canGmti;
        if (rp.gmti && !rp.gmtiRangeM) {
          rp.gmtiRangeM = isA2gOnly ? 120000 : (rp.gen === 'AESA' ? 130000 : rp.gen === 'PESA' ? 105000 : 80000);
        }
      }
      if (isA2gOnly) {
        ac.a2gOnlyRadar = true;
        ac.maxStt = 1;
      } else if (ac.noRadar) {
        ac.maxStt = 1;
      } else {
        const gen = rp && rp.gen ? rp.gen : 'MECH';
        if (gen === 'MECH' || gen === 'PD') {
          ac.maxStt = 1;
        } else if (!ficSet.has(k)) {
          // 현실 PESA/AESA: Duty Cycle 고증상 최대 DTT(2표적)까지
          ac.maxStt = Math.min(Math.max(1, ac.maxStt || 2), 2);
        }
        // 가상 슈퍼플레인(ficSet)은 MTT(3표적 이상) 유지
      }
    }
  }
})();

function isA2gOnlyRadarAc(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (!k) return false;
  if (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k] && AIRCRAFT[k].a2gOnlyRadar) return true;
  return !!(typeof RADAR_PROFILE !== 'undefined' && RADAR_PROFILE[k] && RADAR_PROFILE[k].a2gOnly);
}

function hasGmtiRadarAc(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (!k) return false;
  const ac = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k]) || (typeof acOrKey === 'object' ? acOrKey : null);
  if (ac && ac.noRadar && !ac.a2gOnlyRadar) return false;
  return !!(typeof RADAR_PROFILE !== 'undefined' && RADAR_PROFILE[k] && RADAR_PROFILE[k].gmti);
}

function getGmtiRadarRangeM(acOrKey) {
  const k = typeof acOrKey === 'string' ? acOrKey : (acOrKey && acOrKey.key);
  if (!k || typeof RADAR_PROFILE === 'undefined' || !RADAR_PROFILE[k]) return 85000;
  return RADAR_PROFILE[k].gmtiRangeM || 85000;
}

function getSttModeLabel(sttCount) {
  const n = sttCount || 0;
  if (n >= 3) return 'MTT';
  if (n === 2) return 'DTT';
  return 'STT';
}

// ============================================================================
// Wave 2 파생형 기체 공용: 원본 기체 복제 + 기체 키 기반 보조 테이블 복사
// ============================================================================
function _bpCopyAircraftTables(srcKey, newKey) {
  const tbls = [
    typeof AIRCRAFT_CLASS !== 'undefined' ? AIRCRAFT_CLASS : null,
    typeof AIRCRAFT_WING_TYPE !== 'undefined' ? AIRCRAFT_WING_TYPE : null,
    typeof AIRCRAFT_DATALINK !== 'undefined' ? AIRCRAFT_DATALINK : null,
    typeof AIRCRAFT_RWR !== 'undefined' ? AIRCRAFT_RWR : null,
    typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined' ? PYLON_AIRFRAME_CAP_OVERRIDES : null,
    typeof UNIFIED_M3_LOADOUTS !== 'undefined' ? UNIFIED_M3_LOADOUTS : null,
    typeof AC_GUN_MOUNT_OVERRIDE !== 'undefined' ? AC_GUN_MOUNT_OVERRIDE : null,
    typeof AC_WEAPON_MOUNT_PROFILE !== 'undefined' ? AC_WEAPON_MOUNT_PROFILE : null,
    typeof AC_GUN_MUZZLES !== 'undefined' ? AC_GUN_MUZZLES : null,
  ];
  for (const t of tbls) {
    if (t && t[srcKey] !== undefined && t[newKey] === undefined) t[newKey] = t[srcKey];
  }
  if (typeof RADAR_PROFILE !== 'undefined' && RADAR_PROFILE[srcKey] && !RADAR_PROFILE[newKey]) RADAR_PROFILE[newKey] = Object.assign({}, RADAR_PROFILE[srcKey]);
  if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc) && STORES.internalAc.includes(srcKey) && !STORES.internalAc.includes(newKey)) STORES.internalAc.push(newKey);
  // 기동·스로틀·에어브레이크 프로파일 (기체 키 기반 객체 테이블: 원본 값을 얕은 복사)
  const profTbls = [
    typeof BFM_PROFILE !== 'undefined' ? BFM_PROFILE : null,
    typeof RSS_PROFILE !== 'undefined' ? RSS_PROFILE : null,
    typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined' ? THROTTLE_AIRBRAKE_PROFILE : null,
    typeof ENERGY_FIGHT_PROFILE !== 'undefined' ? ENERGY_FIGHT_PROFILE : null,
    typeof SPEED_AGILITY_PROFILE !== 'undefined' ? SPEED_AGILITY_PROFILE : null,
  ];
  for (const t of profTbls) {
    if (t && t[srcKey] !== undefined && t[newKey] === undefined) t[newKey] = Object.assign({}, t[srcKey]);
  }
  // 기체 키 목록(배열/Set): 원본이 속해 있으면 파생형도 포함
  const keyLists = [
    typeof ATTACK_AC !== 'undefined' ? ATTACK_AC : null,
    (typeof FLAP_SPEC !== 'undefined' && Array.isArray(FLAP_SPEC.fighterKeys)) ? FLAP_SPEC.fighterKeys : null,
    (typeof SUBSYS_SPEC !== 'undefined' && Array.isArray(SUBSYS_SPEC.liftingBodyAc)) ? SUBSYS_SPEC.liftingBodyAc : null,
    typeof NO_HMD_AIRCRAFT !== 'undefined' ? NO_HMD_AIRCRAFT : null,
  ];
  for (const l of keyLists) {
    if (!l) continue;
    if (Array.isArray(l)) { if (l.includes(srcKey) && !l.includes(newKey)) l.push(newKey); }
    else if (typeof l.has === 'function' && l.has(srcKey)) l.add(newKey);
  }
  if (typeof FICTIONAL_AIRCRAFT_KEYS !== 'undefined' && FICTIONAL_AIRCRAFT_KEYS.has(srcKey)) FICTIONAL_AIRCRAFT_KEYS.add(newKey);
}

// ============================================================================
// S3 T30 · XFA-27 Rail  (XFA-27 Scarface 파생형: 비행 성능·스펙시트 동일)
// 모티브: 에이스 컴뱃 7 모드 "CFA-44 Full Railgun (EML) Loadout" — 기총·미사일·특수무장을 모두 전자기 가속 병기로 교체
//  - 4번 기총: 속사 레일건 (즉발, 2.4초에 걸쳐 200 → 800RPM 가속)
//  - 1번: 측면창 표준 EML 2문 (IR 미사일 대체) · 2번: 미탑재 (Darkfire 제거)
//  - 0번: 중앙 특수 레일건 1종을 출격 전 선택 (6락 EML / 산탄 EML / 헬리오스 EML)
//  - 0번 길게: 복부 EML (무한탄, 폭탄 투하 가능 자세에서만)
// ============================================================================
// 기총 대체 속사 레일건 탄체: 무중력·무항력 초고속 슬러그 (PLSL과 동일한 직선 리드 풀이)
const RAIL_GUN_SPEC = { speed: 3400, maxRange: 6500, sightRange: 4200 };

// 1번 슬롯 표준 EML: 측면창 2문 좌우 교대 즉발 (STT 표적 리드 조준)
const XFA_STD_EML_SPEC = {
  name: '표준 EML',
  ammo: 20,
  shotCd: 0.5,
  barrelX: 1.3,
  range: 30000,
  muzzle: 5200,
  directR: 14,
  grazeR: 40,
  directDmg: 160,
  grazeDmg: 30,
  exactLead: true,
  palette: 'eml_cyan',
};

// 특수 레일건 #1: 6락 EML — 전방 ±15° 전용 다중 락온(ADMM/BML-U 방식 스마트 배분, 같은 표적 중복 락온 가능) · 6발 동시 발사
// 홀드 차징 규칙 적용(탭 30% → chargeT 1.4초 100%)
const XFA_LOCK6_SPEC = {
  name: '6락 EML',
  pylonOpt: 'rail_lock6',
  range: 24000,
  chargeT: 1.4,
  burstCnt: 1,
  burstGap: 0,
  multi: true,
  multiMax: 6,
  salvo: true,
  lockMode: 'smart',
  lockConeDeg: 15,
  cooldown: 12.0,
  cooldownBase: 12.0,       // 발사 후 재장전 12초 (발사 수와 무관)
  cooldownPerShot: 0,
  muzzle: 5200,
  directR: 16,
  grazeR: 40,
  directDmg: 115,
  grazeDmg: 22,
  exactLead: true,
  assistConeDeg: 0,
  palette: 'eml_cyan',
};

// 특수 레일건 #2: 산탄 EML — 누르는 동안 연사(초당 3회), 한 번에 8발 ±1.2° 산탄 · 탄창 8회 × 총 6탄창 · 탄창 교체 2.5초 · 고정 피해
const XFA_SHOTGUN_SPEC = {
  name: '산탄 EML',
  pylonOpt: 'rail_shotgun',
  range: 8000,
  chargeT: 0.05,
  burstCnt: 1,
  burstGap: 0.1,
  autoFire: true,
  noPCharge: true,
  pellets: 8,
  spreadDeg: 1.2,
  magSize: 8,
  magCount: 6,
  magReloadT: 2.5,
  shotCd: 0.33,
  cooldown: 0.33,
  muzzle: 4800,
  directR: 5,
  grazeR: 0,
  directDmg: 40,
  grazeDmg: 0,
  exactLead: true,
  assistConeDeg: 0,
  palette: 'cfa_gold',
};

// 특수 레일건 #3: 헬리오스 EML — 쌍열 탄 2발이 락온 없이 20km / 락온 시 표적 거리(최대 30km)에서 교차하면
// FAB-5000(반경 260m)보다 넓은 반경 300m에 Mk84급(1,050) 폭발. 중간에 끼어든 물체에 한 발이라도 막히면 폭발 없음 · 고정 피해
const XFA_HELIOS_SPEC = {
  name: '헬리오스 EML',
  pylonOpt: 'rail_helios',
  helios: true,
  noPCharge: true,
  range: 30000,
  meetFreeM: 20000,
  meetMaxM: 30000,
  shellSpeed: 6000,
  barrelHalf: 2.2,
  blastR: 300,
  blastDmg: 1050,
  shellDirectDmg: 160,
  cooldown: 60.0,
  chargeT: 0,
  muzzle: 6000,
  directR: 14,
  grazeR: 0,
  directDmg: 1050,          // 표시용 (실제 피해는 교차 폭발)
  grazeDmg: 0,
  assistConeDeg: 0,
};

// 0번 길게: 복부 EML — 코디움 RG 방식(차징 후 단발 직격 + 소형 광역), 잔류 궤적 없음 · 무한탄 · 재장전 15초 · 고정 피해
const XFA_BELLY_EML_SPEC = {
  name: '복부 EML',
  holdT: 0.4,               // 0번을 0.4초 이상 누르면 발사
  chargeT: 0.85,
  cooldown: 15.0,
  range: 30000,
  muzzle: 5200,
  directR: 18,
  grazeR: 50,
  directDmg: 145,
  grazeDmg: 55,
  aoeRadius: 60,
  aoeDmg: 100,
  exactLead: true,
  bankMaxDeg: 45,           // 폭탄 투하 가능 자세: 뱅크 ±45° 이내 · 피치 -60° ~ +30° · 배면 불가
  pitchMinDeg: -60,
  pitchMaxDeg: 30,
  palette: 'eml_cyan',
};

const XFA_RAIL_SPECIALS = {
  rail_lock6: XFA_LOCK6_SPEC,
  rail_shotgun: XFA_SHOTGUN_SPEC,
  rail_helios: XFA_HELIOS_SPEC,
};

(function registerXfa27Rail() {
  const src = AIRCRAFT.xfa27;
  if (!src || AIRCRAFT.xfa27rail) return;
  const RAIL_LIST = [XFA_LOCK6_SPEC, XFA_SHOTGUN_SPEC, XFA_HELIOS_SPEC];
  // 출격 프리셋: 임무 구성별로 특수 레일건 3종을 하나씩 들고 가는 프리셋 3개 (미사일 없음)
  const mkLoadouts = (base) => RAIL_LIST.map((spec) => Object.assign({ aim9: 0, aim120: 0, aim7: 0, hasRailgun: true, railgunSpec: spec }, base));
  AIRCRAFT.xfa27rail = Object.assign({}, src, {
    key: 'xfa27rail',
    name: 'XFA-27 Rail',
    swing: JSON.parse(JSON.stringify(src.swing)),   // 원형기와 객체 공유 금지
    tvc: Object.assign({}, src.tvc),
    desc: '배틀패스 S3 티어 30 최종 보상 · XFA-27 Scarface와 동일한 기체 성능 · 기총·미사일·특수무장을 전부 전자기 가속 병기로 교체한 레일건 특화형',
    gun: 400,
    gunName: 'XFA-27 속사 레일건',
    gunRate: 800 / 60,        // 최대 800RPM
    gunRateMin: 200 / 60,     // 사격 시작 200RPM
    gunSpoolT: 2.4,           // 2.4초에 걸쳐 최대 연사 도달
    gunSpoolDecayT: 1.2,      // 사격 중지 후 1.2초에 걸쳐 감속
    gunDmg: 48,
    isRailGun: true,
    hasRailgun: false,        // 특수 레일건은 프리셋/파일런 선택으로 장착
    railgunSpec: null,
    stdEml: XFA_STD_EML_SPEC,
    bellyEml: XFA_BELLY_EML_SPEC,
    ammoNames: {},
    loadouts: mkLoadouts({}),
    loadouts2: mkLoadouts({ sdb: 8, jassm: 2 }),
    loadouts3: mkLoadouts({ ashm: 4 }),
    loadouts4: mkLoadouts({ sdb: 8, aargm: 2 }),
  });
  _bpCopyAircraftTables('xfa27', 'xfa27rail');
  if (typeof UNIFIED_M3_LOADOUTS !== 'undefined') UNIFIED_M3_LOADOUTS.xfa27rail = mkLoadouts({ ashm: 4, sdb: 8 });
  if (typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined') PYLON_AIRFRAME_CAP_OVERRIDES.xfa27rail = { maxPayloadLb: 15500, maxArh: 0, maxIr: 0, maxAamTotal: 0, maxCruise: 2, maxAshm: 4 };
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    TECH_TREE_AIRCRAFT.xfa27rail = {
      key: 'xfa27rail',
      nation: 'bp',
      gen: '6',
      genIdx: 4,
      col: 1,
      row: 2,
      cost: 0,
      prereq: [],
      bpSeasonId: 's3_phantom_meridian',
      bpTierReq: 30,
      role: 'S3 T30 · 풀 레일건 슈퍼기',
    };
  }
  if (typeof AC_FLAVOR !== 'undefined' && !AC_FLAVOR.xfa27rail) AC_FLAVOR.xfa27rail = [
    '스카페이스 편대의 결전기 XFA-27의 기골을 그대로 물려받아 기총과 미사일, 특수 무장을 모두 전자기 가속 병기로 교체한 6세대 함재 레일건 특화 슈퍼플레인.',
    '가변후퇴익과 전방 카나드, 3차원 추력편향 노즐은 원형과 완전히 동일해 조종 감각이 그대로 이어지며, 측면 무장창은 미사일 대신 상시 개방된 소형 레일건 두 문이 차지하고, 동체 하부에는 복부 레일건이 고정되어 있다.',
    '기수에는 사격을 이어 갈수록 연사가 빨라지는 속사 레일건이 들어앉았고, 중앙 특수 무장 구획에는 임무에 맞춰 전방 다중 락온 레일건, 근접 산탄 레일건, 두 탄을 한 점에서 교차시켜 거대한 폭발을 일으키는 헬리오스 레일건 중 하나를 출격 전에 골라 싣는다. 유도 미사일은 한 발도 싣지 않는다.',
    '복부 레일건은 폭탄을 투하할 수 있는 자세에서만 사격할 수 있지만 탄약 제한이 없어, 공대지 임무에서 지상 목표를 차례로 꿰뚫는 주력으로 쓰인다.',
    '방아쇠를 당긴 뒤 전자기 코일이 울음소리를 내며 차오르는 모습에서 따온 「레일(궤도의 사수)」이라는 애칭으로 불린다.',
  ];
  if (typeof WPN_FLAVOR !== 'undefined') {
    WPN_FLAVOR['XFA-27 속사 레일건'] = {
      title: 'XFA-27 Rapid Railgun',
      sub: '기총 대체 · 연사 가속식 소구경 전자기 가속포',
      lines: [
        '20mm 개틀링을 대신해 기수에 내장된 소구경 속사 레일건으로, 탄체를 화약 없이 전자기력만으로 초속 3.4km까지 가속한다.',
        '방아쇠를 당기면 곧바로 첫 발이 나가며, 축전 코일이 달아오르는 2.4초 동안 연사 속도가 분당 200발에서 800발까지 빨라진다. 방아쇠를 놓으면 1.2초에 걸쳐 다시 느려진다.',
        '탄도가 거의 직선이어서 리드 조준의 오차가 작고 한 발당 피해가 크다. 장탄수는 400발이다.',
        '짧게 끊어 쏘는 첫 사격은 느리지만, 표적을 물고 늘어질수록 화력이 불어난다.',
        '전자기 코일이 차오르는 소리에서 「레일(궤도의 사수)」이라는 별칭이 붙었다.',
      ],
    };
    WPN_FLAVOR[XFA_STD_EML_SPEC.name] = {
      title: 'Standard EML',
      sub: 'XFA-27 Rail · 측면창 상시 개방 표준 레일건 2문',
      lines: [
        '측면 무장창에 미사일 대신 상시 개방 상태로 장착된 표준형 레일건 두 문으로, 좌우가 번갈아 발사된다.',
        '레이더로 락온한 표적에는 예측 위치를 계산해 즉시 쏘며, 충전 시간 없이 바로 발사된다.',
        '탄수는 20발이며, 단거리 열추적 미사일 자리를 대신하는 기본 공대공 무장이다.',
        '유도 기능이 없으므로 표적의 움직임이 큰 근접전에서는 조준 실력이 그대로 명중률이 된다.',
        '가장 기본이 되는 사양이라는 뜻에서 「표준 EML」이라고 불린다.',
      ],
    };
    WPN_FLAVOR[XFA_LOCK6_SPEC.name] = {
      title: '6-Lock EML',
      sub: 'XFA-27 Rail · 전방 다중 락온 동시 사격 레일건',
      lines: [
        '중앙 특수 무장 구획에 탑재되는 다중 락온 레일건으로, 기수 전방의 좁은 각도 안에 들어온 표적을 빠르게 포착한다.',
        '표적의 남은 내구도에 맞춰 여섯 발을 나누어 배정하며, 남는 탄은 같은 표적에 거듭 배정해 여섯 발 전탄을 한꺼번에 쏟아붓는다.',
        '방아쇠를 누르고 있는 동안 충전되어 위력이 오르고, 놓는 순간 여섯 발이 동시에 발사된다.',
        '발사 후 재장전에는 12초가 걸린다.',
        '여섯 개의 표적을 한 번에 겨눈다는 의미에서 「6락 EML」이라고 불린다.',
      ],
    };
    WPN_FLAVOR[XFA_SHOTGUN_SPEC.name] = {
      title: 'Shotgun EML',
      sub: 'XFA-27 Rail · 연사식 산탄 레일건',
      lines: [
        '여러 발의 소형 탄체를 한 번에 흩뿌리는 산탄형 레일건으로, 방아쇠를 누르고 있는 동안 연속으로 사격한다.',
        '한 번에 여덟 발의 탄체가 좁은 원뿔 모양으로 퍼져 나가 근거리에서 표적을 덮어 버린다.',
        '탄창 하나로 여덟 번 사격할 수 있고 교체에는 2.5초가 걸리며, 출격 한 번에 탄창 여섯 개를 싣는다.',
        '사거리가 짧고 퍼짐이 있어 표적에 바짝 붙어 쏠 때 가장 위력적이다.',
        '산탄총처럼 쏟아붓는다는 의미에서 「산탄 EML」이라고 불린다.',
      ],
    };
    WPN_FLAVOR[XFA_HELIOS_SPEC.name] = {
      title: 'Helios EML',
      sub: 'XFA-27 Rail · 쌍탄 교차 공중 폭발 레일건',
      lines: [
        '좌우 두 포신에서 동시에 쏜 탄체가 한 점에서 만나는 순간 거대한 폭발을 일으키는 쌍열 레일건이다.',
        '락온하지 않으면 20km 앞에서, 레이더로 락온한 표적이 있으면 그 표적의 예측 위치(최대 30km)에서 두 탄이 교차한다.',
        '폭발은 반경 300m에 걸쳐 대형 항공폭탄급 피해를 주지만, 날아가는 도중 어느 한 탄이라도 무언가에 가로막히면 두 탄이 만나지 못해 폭발이 일어나지 않는다.',
        '한 번 쏘고 나면 재장전에 60초가 걸리는 결전 병기이다.',
        '폭발성 특수 미사일을 가리키던 이름을 이어받아 「헬리오스 EML」이라고 불린다.',
      ],
    };
    WPN_FLAVOR[XFA_BELLY_EML_SPEC.name] = {
      title: 'Belly EML',
      sub: 'XFA-27 Rail · 동체 하부 고정 레일건',
      lines: [
        '동체 하부에 고정된 레일건으로, 무장 선택 키를 길게 눌러 발사한다.',
        '짧은 충전 뒤 단발로 발사되어 표적을 직격하고, 탄착점 주변에 작은 범위의 폭발을 일으킨다.',
        '탄약 제한이 없는 대신 발사 후 재장전에 15초가 걸리며, 폭탄을 투하할 수 있는 자세(뱅크 45° 이내, 피치 -60°~+30°, 배면 불가)에서만 쏠 수 있다.',
        '레이더 락온 표적이 있으면 그 표적을, 없으면 지정된 지상 목표나 기수 전방의 지상 목표를 노린다.',
        '배 밑에 달린 사수라는 의미에서 「복부 EML」이라고 불린다.',
      ],
    };
  }
})();

// ============================================================================
// S4 T30 · ADF-01 Helios  (ADF-01 FALKEN 파생형: 비행 성능·스펙시트 동일, 기총 → 연속 레이저, 기수 → HELIOS CORE 고정, ARH 미탑재)
// ============================================================================
const HELIOS_GUN_SPEC = {
  name: 'HELIOS 연속 레이저 기총',
  speed: 300000,            // 사실상 즉착 (리드 계산용)
  range: 6000,              // 사거리 6km
  dpsMin: 55,               // 조사 시작 직후 초당 피해
  dpsMax: 190,              // 4초 이상 동일 표적 지속 조사 시 초당 피해
  rampT: 4.0,
  loseT: 0.3,               // 표적을 놓친 지 0.3초가 넘으면 조사 누적 초기화
  beamR: 3.0,
  tick: 0.1,                // 0.1초 단위로 피해 적용
  cloudMul: 0.40,           // 구름 속: -60%
  wetMul: 0.60,             // 폭풍·비: -40%
  highAltM: 8000,           // 고도 8km 이상 +15%
  highAltMul: 1.15,
  coreCarry: 0.33,          // 기총 ↔ HELIOS CORE 열 게이지 부분 공유 (상대 열의 1/3 이월)
  assistConeDeg: 10,        // 기수 지향 보정: STT 락온 표적이 기수 기준 10° 이내일 때 (트리거 홀드 중)
  assistRate: 0.06,         // 보정 각속도 (rad/s)
};
const HELIOS_CORE_SPEC = {
  name: 'HELIOS CORE',
  coolPerSec: 0.10,
  modes: {
    // FAN: 좌클릭을 누르는 동안 조사(재장전 없음) · 코어 열 = heatPerBeam × 동시 조사 빔 수 (초당) · 100% 도달 시 lockT초 과열 정지
    fan: { key: 'fan', name: 'HELIOS CORE · FAN', range: 12000, coneDeg: 20, maxTargets: 4, dps: 70, heatPerBeam: 0.06, lockT: 6.0 },
    aegis: { key: 'aegis', name: 'HELIOS CORE · AEGIS', range: 6000, durT: 6.0, interval: 0.5, cooldown: 25.0, heat: 0.75 },
  },
};
const HELIOS_MODES = [
  { key: 'fan', id: 'HELIOS:fan', name: HELIOS_CORE_SPEC.modes.fan.name },
  { key: 'aegis', id: 'HELIOS:aegis', name: HELIOS_CORE_SPEC.modes.aegis.name },
];

(function registerAdf01Helios() {
  const src = AIRCRAFT.adf01;
  if (!src || AIRCRAFT.adf01helios) return;
  const a7 = { aim120: 0, aim7: 6, aim7Type: 'aim7p' };
  AIRCRAFT.adf01helios = Object.assign({}, src, {
    key: 'adf01helios',
    name: 'ADF-01 Helios',
    tvc: Object.assign({}, src.tvc),   // 원형기와 객체 공유 금지
    desc: '배틀패스 S4 티어 30 최종 보상 · ADF-01 FALKEN과 동일한 기체 성능 · 기총을 연속 레이저로 교체하고 기수에 HELIOS CORE(FAN / AEGIS) 고정 · ARH 미탑재(SARH AIM-7P)',
    gun: 9999,
    gunName: 'HELIOS 연속 레이저 기총',
    gunRate: 0,
    gunDmg: 0,
    isLaserGun: true,
    gunOverheat: { fillT: 10, coolT: 6, dmg: 0 },
    heliosCore: true,
    ammoNames: { aim9: 'AIM-9X Sidewinder', aim7: 'AIM-7P Sparrow' },
    loadouts: [
      Object.assign({ aim9: 4, aim9Type: 'aim9' }, a7),
      Object.assign({ aim9: 4, aim9Type: 'qaam' }, a7),
    ],
    loadouts2: [
      { aim9: 4, aim9Type: 'aim9', aim120: 0, aim7: 3, aim7Type: 'aim7p', sdb: 4 },
      { aim9: 4, aim9Type: 'qaam', aim120: 0, aim7: 3, aim7Type: 'aim7p', sdb: 4 },
    ],
    loadouts3: [
      { aim9: 4, aim9Type: 'aim9', aim120: 0, aim7: 3, aim7Type: 'aim7p', ashm: 1 },
      { aim9: 4, aim9Type: 'aim9', aim120: 0, aim7: 3, aim7Type: 'aim7p', aargm: 1 },
    ],
    loadouts4: [
      Object.assign({ aim9: 4, aim9Type: 'qaam' }, a7),
      Object.assign({ aim9: 4, aim9Type: 'aim9' }, a7),
    ],
  });
  _bpCopyAircraftTables('adf01', 'adf01helios');
  if (typeof UNIFIED_M3_LOADOUTS !== 'undefined') {
    UNIFIED_M3_LOADOUTS.adf01helios = [
      { aim9: 4, aim9Type: 'aim9', aim120: 0, aim7: 3, aim7Type: 'aim7p', sdb: 4 },
      { aim9: 4, aim9Type: 'aim9', aim120: 0, aim7: 6, aim7Type: 'aim7p' },
    ];
  }
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    TECH_TREE_AIRCRAFT.adf01helios = {
      key: 'adf01helios',
      nation: 'bp',
      gen: '6',
      genIdx: 4,
      col: 1,
      row: 3,
      cost: 0,
      prereq: [],
      bpSeasonId: 's4_iron_tempest',
      bpTierReq: 30,
      role: 'S4 T30 · HELIOS 레이저 슈퍼기',
    };
  }
  if (typeof AC_FLAVOR !== 'undefined' && !AC_FLAVOR.adf01helios) AC_FLAVOR.adf01helios = [
    '그룬더 인더스트리의 COFFIN 전진익 슈퍼플레인 ADF-01의 기골에 태양 광학 계열 연속 레이저 병기를 이식해, 화약 무장과 장거리 능동 유도 무장을 걷어낸 6세대 레이저 특화 슈퍼플레인.',
    '외부 캐노피가 없는 장갑 조종석과 전진익, 대형 카나드, 쌍발 3차원 추력편향 노즐은 원형과 완전히 같아 기동 특성에는 변화가 없다.',
    '기수 기총 자리에는 연속 레이저 조사기가 들어앉아 같은 표적을 오래 물수록 출력이 치솟고, 기수 개폐식 무장창에는 광학 코어가 고정되어 전방 부채꼴로 여러 표적을 동시에 태우거나 접근하는 미사일을 차례로 격추하는 방어막을 펼친다.',
    '레이저는 구름과 악천후에 약하고 고고도의 맑은 공기에서 강해지며, 기총과 코어는 하나의 냉각 계통을 나누어 쓰기 때문에 열 관리가 곧 전투 지속력이 된다. 능동 유도 미사일은 탑재하지 않고 반능동 유도 방식의 스패로를 내부 무장창에 싣는다.',
    '한낮의 태양을 꿰뚫듯 하늘을 가르는 모습에서 따온 「헬리오스(태양의 마부)」라는 애칭으로 불린다.',
  ];
  if (typeof WPN_FLAVOR !== 'undefined') {
    WPN_FLAVOR[HELIOS_GUN_SPEC.name] = {
      title: 'HELIOS Continuous Laser Cannon',
      sub: 'ADF-01 Helios · 기총 대체 연속 조사 레이저',
      lines: [
        'ADF-01의 기수 기총 자리에 설치된 연속 발진식 고출력 레이저 조사기로, 탄약 없이 전력과 냉각 용량만으로 작동한다.',
        '빔은 즉시 표적에 도달하며, 같은 표적을 끊김 없이 물고 있을수록 출력이 서서히 상승해 4초 후에는 초기 출력의 세 배를 넘는다. 표적을 놓친 뒤 0.3초가 지나면 누적된 조사 시간이 사라진다.',
        '구름 속에서는 빔이 심하게 산란되어 출력이 크게 떨어지고, 폭풍과 비 속에서도 손실이 크다. 반대로 고도 8km 이상의 희박하고 맑은 대기에서는 출력이 오른다.',
        '열이 한계에 이르면 조사기가 강제로 정지하므로 사격 시간을 직접 조절해야 한다.',
        '하늘을 가르는 태양빛에서 「헬리오스 건」이라고 불린다.',
      ],
    };
    WPN_FLAVOR[HELIOS_CORE_SPEC.modes.fan.name] = {
      title: 'HELIOS CORE · FAN',
      sub: 'ADF-01 Helios · 전방 부채꼴 다표적 레이저 조사',
      lines: [
        '기수 개폐식 무장창에 고정된 HELIOS 광학 코어가 전방 부채꼴 안의 표적 여러 개에 레이저를 동시에 조사하는 운용 방식이다.',
        '전방 ±20° 안, 12km 이내의 표적 가운데 가까운 순서로 최대 4개를 골라, 방아쇠를 누르고 있는 동안 각각 지속 조사한다.',
        '개별 출력은 기총의 정점보다 낮으나 편대를 한꺼번에 흔들어 놓는 데 알맞으며, 대기 영향은 기총과 동일하게 받는다.',
        '재충전 시간은 없지만 동시에 내뿜는 빔이 많을수록 코어가 그만큼 빨리 달아오르며, 한계에 이르면 6초간 강제로 정지한다. 기총과 열 계통을 일부 공유한다.',
        '부채꼴로 퍼지는 빛줄기에서 「팬」이라는 이름이 붙었다.',
      ],
    };
    WPN_FLAVOR[HELIOS_CORE_SPEC.modes.aegis.name] = {
      title: 'HELIOS CORE · AEGIS',
      sub: 'ADF-01 Helios · 접근 미사일 자동 요격 레이저',
      lines: [
        'HELIOS 광학 코어를 방어 전용으로 돌려 기체 주변으로 접근하는 미사일을 자동 포착해 하나씩 격추하는 근접 방어 운용 방식이다.',
        '6km 안으로 들어온 적 미사일을 0.5초에 한 기씩 요격하며, 가동 시간은 6초이다.',
        '이 모드에서는 항공기나 지상 표적에 대한 공격이 불가능하다.',
        '사용 후 25초간 재충전이 필요하고 열 소모가 크기 때문에 기총을 오래 쏜 직후에는 가동할 수 없다.',
        '신화 속 방패에 비유해 「이지스」라는 이름이 붙었다.',
      ],
    };
  }
})();

// ============================================================================
// Wave 2 T15 현실 시험기: S3 YF-23A Black Widow II (ATF 시제 스텔스 전투기) / S4 YA-9A (A-X 시제 공격기)
// ============================================================================
(function registerWave2Prototypes() {
  // ---- S3 T15 · YF-23A Black Widow II ----
  // 실기 고증: 전장 20.55m · 전폭 13.28m · 날개면적 88m² · 공허(엔진 제외) 29,000lb · 이륙 64,000lb · YF120/YF119 각 건식 23,500lbf · AB 35,000lbf 급 쌍발
  // 다이아몬드 주익 + V자 꼬리(수평미익 없음) · 고정 2D 노즐(추력편향 없음) · 슈퍼크루즈 시연(PAV-2) · 시험기 기총 미장착(M61A2 장착 여지만 확보) · 최고 시험 G +7.1
  if (!AIRCRAFT.yf23a) {
    AIRCRAFT.yf23a = {
      key: 'yf23a',
      name: 'YF-23A Black Widow II',
      desc: '배틀패스 S3 티어 15 전용 · 노스럽/맥도넬 더글러스 ATF 시제 스텔스 전투기 · 다이아몬드 주익·V자 꼬리·슈퍼크루즈',
      emptyLb: 36800,          // 엔진 제외 공허중량 29,000lb + 쌍발 엔진 약 7,800lb
      fuelLb: 24000,
      wetN: 70000 * LBF,       // 2 × 35,000lbf (AB)
      dryN: 47000 * LBF,       // 2 × 23,500lbf (밀리터리)
      burnDry: (0.70 * 47000 / 3600) * 0.8,
      abMul: 3,
      S: 88.0,
      cd0: 0.0150,
      k: 0.115,
      clA: 0.075 * R2D,
      aStall: 20 * D2R,
      clMax: 1.42,
      maxAoA: 28 * D2R,
      fcsAoA: 26 * D2R,
      pr: 44 * D2R,
      rr: 120 * D2R,
      yr: 24 * D2R,
      fcsG: 8.5,
      structG: 11.5,
      hp: 150,
      gearH: 1.9,
      gun: 480,
      gunName: 'M61A2',
      rwrDeg: 1.0,
      stealthLock: 2800,
      maws: { range: 7000 },
      maxStt: 2,
      sttPeriphery: 2.4,
      twsPenalty: 0.25,
      supercruise: true,       // PAV-2 시험 비행에서 슈퍼크루즈 실증
      loadouts: [{ aim120: 4, aim7: 0, aim9: 2 }],
      loadouts2: [{ aim120: 2, aim7: 0, aim9: 2, sdb: 4 }],
      loadouts3: [{ aim120: 2, aim7: 0, aim9: 2, sdb: 4 }],
      loadouts4: [{ aim120: 2, aim7: 0, aim9: 2, sdb: 4 }],
    };
  }
  // ---- S4 T15 · YA-9A ----
  // 실기 고증: 전장 16.31m · 전폭 17.68m · 날개면적 54m² · 총중량 25,000lb · 최대 이륙 41,000lb · Lycoming YF102 터보팬 7,200lbf × 2 (애프터버너 없음)
  // 어깨형 고익 + 십자형 꼬리 · 날개 하부 파일런 10개(16,000lb) · 레이더 없음 · M61 20mm (GAU-8 미완성 대체) · 분할 에일러론 에어브레이크 + 횡력 제어
  if (!AIRCRAFT.ya9a) {
    AIRCRAFT.ya9a = {
      key: 'ya9a',
      name: 'YA-9A',
      desc: '배틀패스 S4 티어 15 전용 · 노스럽 A-X 근접항공지원 시제 공격기 · 어깨형 고익·장갑 조종석·횡력 제어',
      emptyLb: 17500,
      fuelLb: 8000,
      wetN: 14400 * LBF,       // 2 × 7,200lbf (YF102, 애프터버너 없음)
      dryN: 14400 * LBF,
      noAb: true,
      burnDry: (0.38 * 14400 / 3600) * 0.8,
      abMul: 1,
      S: 54.0,
      cd0: 0.0300,
      k: 0.085,
      clA: 0.094 * R2D,
      aStall: 22 * D2R,
      clMax: 1.80,
      maxAoA: 26 * D2R,
      fcsAoA: 24 * D2R,
      pr: 50 * D2R,
      rr: 150 * D2R,
      yr: 28 * D2R,
      fcsG: 7.3,
      structG: 9.0,
      hp: 240,
      gearH: 1.8,
      gun: 1000,
      gunName: 'M61A1 20mm',
      gunRate: 100,
      gunDmg: 8,
      rwrDeg: 1.5,
      noRadar: true,
      loadouts: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], agm: 2 }],
      loadouts2: [
        { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 4 },
        { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'cbu87', bombs: 3, bombArms: [0.6, 0.6, 0.2], agm: 4 },
      ],
      loadouts3: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70', agm: 4 }],
      loadouts4: [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 4 }],
    };
  }

  // ---- 보조 테이블 (기체 키 기반) ----
  _bpCopyAircraftTables('f22', 'yf23a');
  _bpCopyAircraftTables('a10', 'ya9a');
  if (typeof AIRCRAFT_CLASS !== 'undefined') {
    AIRCRAFT_CLASS.yf23a = { cat: 'FIGHTER', sub: '스텔스 제공 시제기' };
    AIRCRAFT_CLASS.ya9a = { cat: 'ATTACK', sub: '중장갑 CAS 시제기' };
  }
  if (typeof AIRCRAFT_WING_TYPE !== 'undefined') {
    AIRCRAFT_WING_TYPE.yf23a = 'TRAPEZOIDAL';
    AIRCRAFT_WING_TYPE.ya9a = 'STRAIGHT_WING';
  }
  if (typeof AIRCRAFT_DATALINK !== 'undefined') {
    AIRCRAFT_DATALINK.yf23a = 'LINK16';
    AIRCRAFT_DATALINK.ya9a = 'LINK16';
  }
  if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
    THROTTLE_AIRBRAKE_PROFILE.yf23a = { thrUp: 0.62, thrDn: 0.70, sbIn: 1.60, sbOut: 2.50, desc: 'ATF 시제 쌍발(YF120/YF119) 가변 사이클 추력 응답 및 동체 측면 스피드브레이크' };
    THROTTLE_AIRBRAKE_PROFILE.ya9a = { thrUp: 0.30, thrDn: 0.38, sbIn: 2.40, sbOut: 3.00, desc: '기어드 터보팬(YF102) 완만한 추력 변환 / 분할 에일러론 에어브레이크 및 횡력 제어' };
  }
  if (typeof BFM_PROFILE !== 'undefined') {
    BFM_PROFILE.yf23a = { rateScore: 8.2, radiusScore: 8.0, energyScore: 9.7, cornerSpd: 215, style: 'TWO_CIRCLE' };
    BFM_PROFILE.ya9a = { rateScore: 7.2, radiusScore: 8.6, energyScore: 4.8, cornerSpd: 150, style: 'ONE_CIRCLE' };
  }
  if (typeof ENERGY_FIGHT_PROFILE !== 'undefined') {
    ENERGY_FIGHT_PROFILE.yf23a = { style: 'VERTICAL', turnDragMul: 0.90, diveAccMul: 1.14, zoomClimbGravityMul: 0.86, highAlphaLiftBonus: 1.02, highAltRetention: 0.34, highAltCap: 1.24 };
    ENERGY_FIGHT_PROFILE.ya9a = { style: 'LOW_BRUISER', turnDragMul: 0.91, diveAccMul: 0.98, zoomClimbGravityMul: 0.98, highAlphaLiftBonus: 1.06, highAltRetention: 0.06, highAltCap: 1.05 };
  }
  if (typeof SPEED_AGILITY_PROFILE !== 'undefined') {
    SPEED_AGILITY_PROFILE.yf23a = { band: 'HIGH', label: '고속·슈퍼크루즈 가속 특화', optKt: 470, bandHalfKt: 115, peakMul: 1.20, lowFloor: 0.80, highFloor: 0.96, dragRelief: 0.18 };
    SPEED_AGILITY_PROFILE.ya9a = { band: 'LOW', label: '저속 선회 특화', optKt: 270, bandHalfKt: 75, peakMul: 1.22, lowFloor: 0.96, highFloor: 0.68, dragRelief: 0.16 };
  }
  if (typeof AIRCRAFT_RWR !== 'undefined') {
    AIRCRAFT_RWR.yf23a = AIRCRAFT_RWR.f22;
    AIRCRAFT_RWR.ya9a = AIRCRAFT_RWR.a10;
  }
  if (typeof AC_GUN_MOUNT_OVERRIDE !== 'undefined') {
    AC_GUN_MOUNT_OVERRIDE.yf23a = { xOff: 0.95, yOff: 0.12 };   // 우측 상부 동체 내장 M61A2 장착 여지
    AC_GUN_MOUNT_OVERRIDE.ya9a = { xOff: 0.0, yOff: -0.50 };    // 동체 중심선 하부(전륜은 좌측으로 30cm 오프셋)
  }
  if (typeof AC_GUN_MUZZLES !== 'undefined') {
    AC_GUN_MUZZLES.yf23a = { convergenceM: 800, barrels: [[0.95, 0.12, 4.4]] };
    AC_GUN_MUZZLES.ya9a = { convergenceM: 800, barrels: [[0.0, -0.50, 6.2]] };
  }
  if (typeof AC_WEAPON_MOUNT_PROFILE !== 'undefined') {
    if (AC_WEAPON_MOUNT_PROFILE.f22) AC_WEAPON_MOUNT_PROFILE.yf23a = Object.assign({}, AC_WEAPON_MOUNT_PROFILE.f22, { halfSpan: 6.64, wingTipZ: -5.0, sweepZ: 3.2 });
    if (AC_WEAPON_MOUNT_PROFILE.a10) AC_WEAPON_MOUNT_PROFILE.ya9a = Object.assign({}, AC_WEAPON_MOUNT_PROFILE.a10, { halfSpan: 8.84 });
  }
  if (typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined') {
    PYLON_AIRFRAME_CAP_OVERRIDES.yf23a = { maxPayloadLb: 8000, maxArh: 4, maxIr: 2, maxAamTotal: 6, maxCruise: 0, maxAshm: 0 };
    PYLON_AIRFRAME_CAP_OVERRIDES.ya9a = { maxPayloadLb: 16000, maxArh: 0, maxIr: 2, maxAamTotal: 2, maxCruise: 0, maxAshm: 0 };
  }
  if (typeof UNIFIED_M3_LOADOUTS !== 'undefined') {
    UNIFIED_M3_LOADOUTS.yf23a = [{ aim9: 2, aim120: 2, aim7: 0, sdb: 4 }, { aim9: 2, aim120: 4, aim7: 0 }];
    UNIFIED_M3_LOADOUTS.ya9a = [{ aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 4, bombArms: [0.6, 0.6, 0.2, 0.2], agm: 4 }];
  }
  if (typeof RADAR_PROFILE !== 'undefined') {
    if (RADAR_PROFILE.f22) RADAR_PROFILE.yf23a = Object.assign({}, RADAR_PROFILE.f22, { radar: 'AN/APG-77형 AESA (ATF 공통 레이더 시제)' });
    if (RADAR_PROFILE.a10) RADAR_PROFILE.ya9a = Object.assign({}, RADAR_PROFILE.a10);
  }
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    TECH_TREE_AIRCRAFT.yf23a = {
      key: 'yf23a', nation: 'bp', gen: '5', genIdx: 3, col: 0, row: 2, cost: 0, prereq: [],
      bpSeasonId: 's3_phantom_meridian', bpTierReq: 15, role: 'S3 T15 · ATF 시제 스텔스기',
    };
    TECH_TREE_AIRCRAFT.ya9a = {
      key: 'ya9a', nation: 'bp', gen: '4', genIdx: 1, col: 0, row: 3, cost: 0, prereq: [],
      bpSeasonId: 's4_iron_tempest', bpTierReq: 15, role: 'S4 T15 · A-X 시제 공격기',
    };
  }
  if (typeof NO_HMD_AIRCRAFT !== 'undefined') {
    NO_HMD_AIRCRAFT.add('yf23a');   // 시제 ATF: HMD 미탑재
    NO_HMD_AIRCRAFT.add('ya9a');    // 1970년대 시제 공격기: HMD 미탑재
  }
  if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc) && !STORES.internalAc.includes('yf23a')) STORES.internalAc.push('yf23a');
  if (typeof FLAP_SPEC !== 'undefined' && Array.isArray(FLAP_SPEC.fighterKeys) && !FLAP_SPEC.fighterKeys.includes('yf23a')) FLAP_SPEC.fighterKeys.push('yf23a');
  if (typeof SUBSYS_SPEC !== 'undefined' && Array.isArray(SUBSYS_SPEC.liftingBodyAc) && !SUBSYS_SPEC.liftingBodyAc.includes('yf23a')) SUBSYS_SPEC.liftingBodyAc.push('yf23a');
  if (typeof ATTACK_AC !== 'undefined' && Array.isArray(ATTACK_AC) && !ATTACK_AC.includes('ya9a')) ATTACK_AC.push('ya9a');

  if (typeof AC_FLAVOR !== 'undefined') {
    if (!AC_FLAVOR.yf23a) AC_FLAVOR.yf23a = [
      '미 공군 차세대 전술전투기(ATF) 경쟁을 위해 노스럽과 맥도넬 더글러스가 공동 제작한 스텔스 전투기 시제기.',
      '마름모꼴 다이아몬드 주익과 수평미익이 없는 V자 꼬리날개, 동체 후방으로 길게 뻗은 쌍발 엔진 페어링이 레이더와 적외선 신호를 극단적으로 낮추며, 고정식 2차원 배기구는 추력편향 없이 열기를 납작하게 퍼뜨린다.',
      '동체 하부의 회전식 주무장창에는 중거리 공대공 미사일 4발이, 좌우 측면 무장창에는 단거리 열추적 미사일이 각각 들어가고, 시험기에는 장착되지 않았던 20mm 기관포를 위한 공간도 확보되어 있다. 이 기체는 그 설계 의도를 따라 전투 능력을 갖춘 형태로 운용된다.',
      '두 대의 시제기는 각각 프랫 앤 휘트니 엔진과 제너럴 일렉트릭 엔진을 장착해 1990년 가을부터 시험 비행에 나섰고, 후자는 마하 1.4를 넘는 슈퍼크루즈 속도에서도 안정된 비행을 보였다. 1991년 4월 경쟁기에 밀려 양산에는 이르지 못했으나 스텔스와 속도에서는 오히려 앞선다는 평가를 받았다.',
      '검은 동체와 날렵한 실루엣에서 따온 「블랙 위도우 II(검은 과부거미)」라는 애칭으로 불린다.',
    ];
    if (!AC_FLAVOR.ya9a) AC_FLAVOR.ya9a = [
      '미 공군 A-X 근접항공지원기 계획에 맞춰 노스럽이 제작한 시제 공격기.',
      '날개 중간이 아닌 동체 위쪽에 어깨형으로 올린 직선 고익과 십자형 꼬리날개가 낮고 느린 비행에서의 안정성을 높이고, 주익 뿌리 아래 나셀에 들어간 쌍발 기어드 터보팬 엔진은 지상 사격에 의한 피해를 줄이도록 배치되었다. 조종석은 알루미늄 장갑 욕조로 감싸져 있다.',
      '날개 하부 파일런 10개에는 폭탄과 공대지 미사일, 로켓 포드를 최대 16,000파운드까지 실을 수 있으며, 동체 중심선 하부에는 개발 중이던 30mm 대형 기관포 대신 20mm 개틀링이 임시로 장착되었다. 레이더는 없고 조종사의 눈과 광학 조준기가 표적 탐지를 맡는다.',
      '1972년 5월 첫 비행을 한 뒤 경쟁기와의 비교 시험에서 요건을 충족했으나, 검증된 엔진을 쓴 경쟁기가 1973년 1월 채택되어 양산이 무산되었다. 두 대의 시제기는 이후 NASA 시험에 쓰였고, 맞춤 제작된 엔진은 단거리 이착륙 연구기에 재사용되었다.',
      '에일러론을 분할해 좌우로 밀어내는 횡력 제어에서 따온 「사이드 스테퍼(옆걸음의 사수)」라는 애칭으로 불린다.',
    ];
  }

})();

// ============================================================================
// Wave 3·4 T15 현실 시험기: S5 XF10F Jaguar (가변익 함재 시제기) / S7 YF-12A (마하 3 요격 시제기) / S8 XFV-12A (VTOL 시험 전투기)
//  - T30 기체(FA-36 / EA-36 / XFA-33A)가 정의되기 전까지 해당 시즌은 BP_SEASONS_PENDING에서 대기한다
// ============================================================================
(function registerWave34Prototypes() {
  if (typeof AIRCRAFT === 'undefined') return;

  // ---- S5 T15 · Grumman XF10F-1 Jaguar ----
  // 실기 고증(Wikipedia/FAS): 전장 17.0m · 전폭 15.44m(13.5° 전개)/11.18m(42.5° 후퇴) · 날개면적 43.38m² · 공허 20,425lb · 최대 이륙 35,450lb
  // 엔진: 계획 엔진 Westinghouse XJ40-WE-8 단발 (군용 약 7,400 / 애프터버너 약 10,900lbf — 비행 시제기는 J40-WE-6 6,800lbf) · 최고 710mph
  // 연료 12,000lb는 공개 자료가 없어 최대 이륙 중량에서 역산한 추정값 · 시제기 무장 없음(양산형 20mm 4문 + 폭탄·로켓 파일런 계획) · 레이더 없음
  if (!AIRCRAFT.xf10f) {
    AIRCRAFT.xf10f = {
      key: 'xf10f',
      name: 'XF10F Jaguar',
      desc: '배틀패스 S5 티어 15 전용 · 그러먼 미 해군 최초의 가변후퇴익 함재 전투기 시제기 · T자 꼬리 · J40 애프터버너 단발',
      isClassicJet: true,
      classicGen: 1,
      carrierCapable: true,
      noRadar: true,
      hasIrst: false,
      hasTgp: false,
      emptyLb: 20425,
      fuelLb: 12000,
      wetN: 10900 * LBF,       // XJ40-WE-8 애프터버너 (계획 정격)
      dryN: 7400 * LBF,        // XJ40-WE-8 군용 추력
      burnDry: (0.95 * 7400 / 3600) * 0.8,
      abMul: 2.6,
      S: 43.4,
      cd0: 0.0205,             // 13.5° 전개 상태 (직선익 + 대형 측면 흡입구)
      k: 0.082,
      clA: 0.090 * R2D,
      aStall: 18 * D2R,
      clMax: 1.50,
      maxAoA: 22 * D2R,
      fcsAoA: 20 * D2R,
      pr: 40 * D2R,            // 시험 비행에서 지적된 T자 꼬리 피치 조종 불량 반영
      rr: 115 * D2R,
      yr: 22 * D2R,
      fcsG: 7.0,
      structG: 10.0,
      hp: 140,
      gearH: 2.05,
      gun: 600,
      gunName: 'AN/M3 20mm x4',
      gunRate: 68,
      gunDmg: 11.5,
      rwrDeg: 3.5,
      supercruise: false,
      swing: { min: 13.5, max: 42.5, rate: 6.5, presets: [13.5, 28, 42.5], cd0Max: 0.0172, clAMax: 0.072 * R2D, aStallMax: 15 * D2R, clMaxMax: 1.24, maxAoAMax: 19 * D2R, rollMul: 1.12, autoMachMin: 0.55, autoMachMax: 0.86 },
      ammoNames: { aim9: 'AIM-9B' },
      loadouts: [
        { aim9: 4, aim9Type: 'aim9b', aim120: 0, aim7: 0 },
        { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, rockets: 38, rocketKind: 'hydra70' },
      ],
      loadouts2: [
        { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] },
        { aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 2, bombArms: [0.45, 0.45], rockets: 16, rocketKind: 'zuni' },
      ],
      loadouts3: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk84', bombs: 2, bombArms: [0.45, 0.45] }],
      loadouts4: [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3], rockets: 19, rocketKind: 'hydra70' }],
    };
  }

  // ---- S7 T15 · Lockheed YF-12A ----
  // 실기 고증(Wikipedia/FAS): 전장 30.97m · 전폭 16.95m · 날개면적 167m² · 공허 60,730lb · 총 124,000lb · J58(JTD11D-20A) 2기 각 건식 20,500 / AB 31,500lbf
  // 1965-05-01 기록 비행 3,331km/h · 휴즈 AN/ASG-18 펄스 도플러 룩다운 레이더 · 동체 내부 무장창 3개 AIM-47A (게임은 같은 계열 AIM-54로 대체) · 기총 없음
  // 연료 60,000lb는 총중량 - 공허 - 무장·승무원으로 잡은 추정값
  if (!AIRCRAFT.yf12a) {
    AIRCRAFT.yf12a = {
      key: 'yf12a',
      name: 'YF-12A',
      desc: '배틀패스 S7 티어 15 전용 · 록히드 마하 3 요격기 시제기 · J58 쌍발 · AN/ASG-18 룩다운 레이더 · 내부 무장창 장거리 미사일 3발',
      rwrDeg: 2.5,
      // J58 블리드 바이패스: 고마하 램 압축이 고고도 추력 감소를 상쇄 (SR-71A와 같은 계열 · 공개 기록 Mach 3.1대 / 위키 제원 최대 Mach 3.35)
      ramRecovery: { startMach: 1.2, fullMach: 2.8, relief: 0.25, endMach: 3.5 },
      emptyLb: 60730,
      fuelLb: 60000,
      wetN: 63000 * LBF,       // 2 × 31,500lbf (AB)
      dryN: 41000 * LBF,       // 2 × 20,500lbf (군용)
      burnDry: 10.0,
      abMul: 2.35,
      S: 167.0,
      cd0: 0.0088,
      k: 0.085,
      clA: 3.1,
      clMax: 0.95,
      aStall: 14 * D2R,
      maxAoA: 17 * D2R,
      fcsAoA: 13.5 * D2R,
      pr: 30 * D2R,
      rr: 72 * D2R,
      yr: 18 * D2R,
      fcsG: 3.5,
      structG: 4.5,
      hp: 175,
      gearH: 2.55,
      gun: 0,
      gunName: '기총 미탑재',
      gunRate: 0,
      gunDmg: 0,
      hasIrst: true,           // 잘라 낸 기수 차인 앞 모서리의 적외선 탐지기
      sr71ThermalSeal: true,   // A-12 계열 티타늄 기체: 저속 JP-7 누출 / 고마하 열팽창 밀봉
      supercruise: false,
      maxStt: 1,
      sttPeriphery: 1.4,
      twsPenalty: 0.55,
      ammoNames: { aim120: 'AIM-54 Phoenix' },
      loadouts: [
        { aim120: 3, aim120Type: 'aim54', aim7: 0, aim9: 0 },
        { aim120: 2, aim120Type: 'aim54', aim7: 0, aim9: 0 },
      ],
      loadouts2: [{ aim120: 3, aim120Type: 'aim54', aim7: 0, aim9: 0 }],
      loadouts3: [{ aim120: 3, aim120Type: 'aim54', aim7: 0, aim9: 0 }],
      loadouts4: [{ aim120: 3, aim120Type: 'aim54', aim7: 0, aim9: 0 }],
    };
  }

  // ---- S8 T15 · Rockwell XFV-12A ----
  // 실기 고증(Wikipedia, Jane's 1979-80): 전장 13.39m · 전폭 8.69m · 날개 27.2m² (+캐나드 약 50%) · 공허 13,800lb · 만재 19,500lb · F401-PW-400 군용 16,489 / AB 28,089lbf
  // 덕트 손실로 수직 추력이 기체 중량의 약 75%에 그쳐 수직 이륙을 증명하지 못함 → stovlMaxN = 만재 19,500lb의 75%, 전환 중에는 애프터버너 추력으로 대체되지 않음(stovlThrustCap)
  // [가정] pr/rr/yr 50.5/170/26°/s · fcsG 8.25는 공개 시험 기록이 없어 추중비 1.5·날개+캐나드 날개 하중으로 정한 가정값이다 (PLAN_BATTLEPASS_S5_S8 §5-4 B·C안 평균)
  // [가정] 시험기에는 레이더가 없었으나 AIM-7 운용을 위해 F-4E와 같은 기계식 레이더를 부여 · Link-16 수신 전용
  if (!AIRCRAFT.xfv12a) {
    AIRCRAFT.xfv12a = {
      key: 'xfv12a',
      name: 'XFV-12A',
      desc: '배틀패스 S8 티어 15 전용 · 록웰 추력 증강 날개 VTOL 시험 전투기 · F401 단발 · 경량 상태에서만 수직 착륙',
      emptyLb: 13800,
      fuelLb: 4900,            // 2,763L (동체 블래더 2 + 날개 일체형 2) · 만재 - 공허에서 역산
      wetN: 28089 * LBF,
      dryN: 16489 * LBF,
      burnDry: (0.62 * 16489 / 3600) * 0.8,
      abMul: 3.2,
      S: 40.8,                 // 주익 27.2m² + 캐나드 (탠덤 날개)
      cd0: 0.0185,             // 최고속도 M2.0(11km)을 항력으로 맞춘 값 (파형 항력은 F-16 군, pylons.js WAVE_DRAG_FAMILY)
      k: 0.115,
      clA: 0.076 * R2D,
      aStall: 22 * D2R,
      clMax: 1.42,
      maxAoA: 26 * D2R,
      fcsAoA: 24 * D2R,
      pr: 50.5 * D2R,          // [가정] 시험 기록 아님
      rr: 170 * D2R,           // [가정] 시험 기록 아님
      yr: 26 * D2R,            // [가정] 시험 기록 아님
      fcsG: 8.25,              // [가정] 시험 기록 아님
      structG: 11.0,
      hp: 135,
      gearH: 1.8,
      gun: 639,
      gunName: 'M61A1 20mm',
      gunRate: 100,
      gunDmg: 8,
      rwrDeg: 1.8,
      maxStt: 1,
      sttPeriphery: 1.5,
      twsPenalty: 0.55,
      supercruise: false,
      dlRxOnly: true,          // Link-16 수신 전용 (F-2A 방식)
      stovlMaxN: 14600 * LBF,  // 만재 19,500lb × 75%
      stovlThrustCap: true,
      hasViff: true,
      viffMode: 'STOVL_ONLY',
      viffMaxKt: 200,
      viffAutoRetractKt: 205,
      viffAngles: [0, 45, 90],
      viffRate: 30,            // 날개·카나드 덧문 개폐 (F-35B 40°/s보다 느림)
      loadouts: [
        { aim120: 0, aim7: 2, aim7Type: 'aim7', aim9: 2, aim9Type: 'aim9m' },
        { aim120: 0, aim7: 4, aim7Type: 'aim7', aim9: 0 },
      ],
      loadouts2: [{ aim120: 0, aim7: 2, aim7Type: 'aim7', aim9: 2, aim9Type: 'aim9m' }],
      loadouts3: [{ aim120: 0, aim7: 2, aim7Type: 'aim7', aim9: 2, aim9Type: 'aim9m' }],
      loadouts4: [{ aim120: 0, aim7: 2, aim7Type: 'aim7', aim9: 2, aim9Type: 'aim9m' }],
    };
  }

  const NEW_KEYS = ['xf10f', 'yf12a', 'xfv12a'];
  // 기동·스로틀 프로파일: 같은 계열 실기 값을 바탕으로 복사 (원본 객체 공유 금지)
  const PROF_SRC = { xf10f: ['f9f', 'f8e'], yf12a: ['sr71a', 'mig31'], xfv12a: ['f4e', 'f16'] };
  for (const tbl of [
    typeof BFM_PROFILE !== 'undefined' ? BFM_PROFILE : null,
    typeof ENERGY_FIGHT_PROFILE !== 'undefined' ? ENERGY_FIGHT_PROFILE : null,
    typeof SPEED_AGILITY_PROFILE !== 'undefined' ? SPEED_AGILITY_PROFILE : null,
    typeof RSS_PROFILE !== 'undefined' ? RSS_PROFILE : null,
  ]) {
    if (!tbl) continue;
    for (const k of NEW_KEYS) {
      if (tbl[k]) continue;
      const src = PROF_SRC[k].find((s) => tbl[s]);
      if (src) tbl[k] = Object.assign({}, tbl[src]);
    }
  }
  if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
    THROTTLE_AIRBRAKE_PROFILE.xf10f = { thrUp: 0.30, thrDn: 0.36, sbIn: 2.00, sbOut: 2.60, desc: '초기형 J40 애프터버너 터보제트(느린 추력 응답)와 동체 측면 스피드브레이크' };
    THROTTLE_AIRBRAKE_PROFILE.yf12a = { thrUp: 0.34, thrDn: 0.40, sbIn: 2.20, sbOut: 2.80, desc: 'J58 블리드 바이패스 쌍발(완만한 추력 응답)과 고속 안정 우선 감속' };
    THROTTLE_AIRBRAKE_PROFILE.xfv12a = { thrUp: 0.60, thrDn: 0.64, sbIn: 1.40, sbOut: 2.20, desc: 'F401 단발 터보팬(빠른 추력 응답)과 날개·카나드 덧문 겸용 감속' };
  }
  if (typeof AIRCRAFT_CLASS !== 'undefined') {
    AIRCRAFT_CLASS.xf10f = { cat: 'FIGHTER', sub: '가변익 함재 전투기 시제기' };
    AIRCRAFT_CLASS.yf12a = { cat: 'INTERCEPTOR', sub: '마하 3 요격기 시제기' };
    AIRCRAFT_CLASS.xfv12a = { cat: 'FIGHTER', sub: 'VTOL 시험 전투기' };
  }
  if (typeof AIRCRAFT_WING_TYPE !== 'undefined') {
    AIRCRAFT_WING_TYPE.xf10f = 'SWING_WING';
    AIRCRAFT_WING_TYPE.yf12a = 'DOUBLE_DELTA';
    AIRCRAFT_WING_TYPE.xfv12a = 'CANARD_DELTA';
  }
  if (typeof AIRCRAFT_DATALINK !== 'undefined') {
    AIRCRAFT_DATALINK.xf10f = 'NONE';    // 1950년대 시제기
    AIRCRAFT_DATALINK.yf12a = 'NONE';    // 1960년대 시제기 (지상 요격 관제 음성 유도)
    AIRCRAFT_DATALINK.xfv12a = 'LINK16'; // 수신 전용 (dlRxOnly)
  }
  if (typeof AIRCRAFT_RWR !== 'undefined') {
    AIRCRAFT_RWR.xf10f = { type: 'NONE', model: '미탑재 (NO RWR)', short: 'NO RWR', noRwr: true, evasionTier: 0 };
    AIRCRAFT_RWR.yf12a = { type: 'WEST_ANALOG', model: 'AN/APR-25 계열 (아날로그 CRT)', short: 'APR-25', noThreatId: true, coarseAzDeg: 18, evasionTier: 1 };
    AIRCRAFT_RWR.xfv12a = { type: 'WEST_ANALOG', model: 'AN/ALR-45 (아날로그)', short: 'ALR-45', noThreatId: true, coarseAzDeg: 15, evasionTier: 1 };
  }
  if (typeof RADAR_PROFILE !== 'undefined') {
    // AN/ASG-18: 미국 최초의 룩다운 펄스 도플러 사격통제 레이더 (대폭격기 탐지 약 100mi) · 기계식 단일 STT · 1960년대 노치 게이트
    RADAR_PROFILE.yf12a = { gen: 'MECH', radar: 'Hughes AN/ASG-18 펄스 도플러', detRangeM: 160000, lockRangeM: 120000, fovDeg: 55, lookDownMul: 0.86, stealthDetMul: 0.95, lpi: false, noTws: true, gmti: false, notchGateMs: 38, notchBlockT: 2.5 };
    // F-4E AN/APQ-120과 같은 기계식 레이더 (가정)
    RADAR_PROFILE.xfv12a = Object.assign({}, RADAR_PROFILE.f4e || { gen: 'MECH', detRangeM: 58000, lockRangeM: 42000, fovDeg: 52, lookDownMul: 0.72, stealthDetMul: 0.90, lpi: false, noTws: true, notchGateMs: 44, notchBlockT: 2.7 }, { radar: 'AN/APQ-120 (F-4E 동형, 가정)', gmti: false });
  }
  if (typeof AIRCRAFT_TOP_MACH !== 'undefined') {
    AIRCRAFT_TOP_MACH.xf10f = 0.95;   // [공개] 최고 710mph (해수면 약 M0.93)
    AIRCRAFT_TOP_MACH.yf12a = 3.2;    // [공개] 1965 기록 3,331km/h (M3.1대) · 위키 제원 최대 M3.35
    AIRCRAFT_TOP_MACH.xfv12a = 2.05;  // [설정] 공식 설계 M2.2~2.4 → 게임은 M2.0을 항력으로 맞추고 거버너는 그 위에 둔다
  }
  if (typeof SUBSYS_SPEC !== 'undefined' && Array.isArray(SUBSYS_SPEC.singleEngineAc)) {
    for (const k of ['xf10f', 'xfv12a']) if (!SUBSYS_SPEC.singleEngineAc.includes(k)) SUBSYS_SPEC.singleEngineAc.push(k);
  }
  if (typeof NO_HMD_AIRCRAFT !== 'undefined') {
    for (const k of NEW_KEYS) NO_HMD_AIRCRAFT.add(k);   // 1950~70년대 시제기: HMD 미탑재
  }
  if (typeof CARRIER_CAPABLE_AC !== 'undefined' && Array.isArray(CARRIER_CAPABLE_AC)) {
    // XF10F: 함재 전투기 시제기 / XFV-12A: 제해함(Sea Control Ship)용 수직이착함 전투기 계획
    for (const k of ['xf10f', 'xfv12a']) if (!CARRIER_CAPABLE_AC.includes(k)) CARRIER_CAPABLE_AC.push(k);
  }
  if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc) && !STORES.internalAc.includes('yf12a')) STORES.internalAc.push('yf12a');
  // 요격기 역할 판정(초음속 발사 사거리 보정 등): 서버 INTERCEPTOR_AIRCRAFT와 같은 목록
  if (typeof INTERCEPTOR_AC !== 'undefined' && Array.isArray(INTERCEPTOR_AC) && !INTERCEPTOR_AC.includes('yf12a')) INTERCEPTOR_AC.push('yf12a');
  if (typeof AC_GUN_MOUNT_OVERRIDE !== 'undefined') {
    AC_GUN_MOUNT_OVERRIDE.xf10f = { xOff: 0.0, yOff: -0.42 };   // 기수 하부 4문
    AC_GUN_MOUNT_OVERRIDE.xfv12a = { xOff: 0.0, yOff: -0.52 };  // 동체 하부 M61
  }
  if (typeof AC_GUN_MUZZLES !== 'undefined') {
    AC_GUN_MUZZLES.xf10f = { convergenceM: 650, barrels: [[-0.46, -0.30, 6.4], [-0.30, -0.48, 6.2], [0.46, -0.30, 6.4], [0.30, -0.48, 6.2]] };
    AC_GUN_MUZZLES.xfv12a = { convergenceM: 800, barrels: [[0.0, -0.52, 4.6]] };
  }
  if (typeof AC_WEAPON_MOUNT_PROFILE !== 'undefined') {
    const wm = (src, over) => (AC_WEAPON_MOUNT_PROFILE[src] ? Object.assign({}, AC_WEAPON_MOUNT_PROFILE[src], over) : null);
    const m1 = wm(AC_WEAPON_MOUNT_PROFILE.f9f ? 'f9f' : 'f8e', { halfSpan: 7.72 });
    const m2 = wm(AC_WEAPON_MOUNT_PROFILE.sr71a ? 'sr71a' : 'mig31', { halfSpan: 8.47 });
    const m3 = wm(AC_WEAPON_MOUNT_PROFILE.f4e ? 'f4e' : 'f16', { halfSpan: 4.35 });
    if (m1) AC_WEAPON_MOUNT_PROFILE.xf10f = m1;
    if (m2) AC_WEAPON_MOUNT_PROFILE.yf12a = m2;
    if (m3) AC_WEAPON_MOUNT_PROFILE.xfv12a = m3;
  }
  if (typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined') {
    PYLON_AIRFRAME_CAP_OVERRIDES.xf10f = { maxPayloadLb: 4500, maxArh: 0, maxIr: 4, maxAamTotal: 4, maxCruise: 0, maxAshm: 0 };
    PYLON_AIRFRAME_CAP_OVERRIDES.yf12a = { maxPayloadLb: 6000, maxArh: 3, maxIr: 0, maxAamTotal: 3, maxCruise: 0, maxAshm: 0 };
    PYLON_AIRFRAME_CAP_OVERRIDES.xfv12a = { maxPayloadLb: 2500, maxArh: 0, maxIr: 2, maxAamTotal: 4, maxCruise: 0, maxAshm: 0 };
  }
  if (typeof UNIFIED_M3_LOADOUTS !== 'undefined') {
    UNIFIED_M3_LOADOUTS.xf10f = [{ aim9: 2, aim9Type: 'aim9b', aim120: 0, aim7: 0, bomb: 'mk83', bombs: 4, bombArms: [0.55, 0.55, 0.3, 0.3] }];
    UNIFIED_M3_LOADOUTS.yf12a = [{ aim120: 3, aim120Type: 'aim54', aim7: 0, aim9: 0 }];
    UNIFIED_M3_LOADOUTS.xfv12a = [{ aim120: 0, aim7: 2, aim7Type: 'aim7', aim9: 2, aim9Type: 'aim9m' }];
  }
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    TECH_TREE_AIRCRAFT.xf10f = {
      key: 'xf10f', nation: 'bp', gen: '1', genIdx: -1, col: 0, row: 4, cost: 0, prereq: [],
      bpSeasonId: 's5_azure_trident', bpTierReq: 15, role: 'S5 T15 · 가변익 함재 시제기',
    };
    TECH_TREE_AIRCRAFT.yf12a = {
      key: 'yf12a', nation: 'bp', gen: '3', genIdx: 0, col: 0, row: 6, cost: 0, prereq: [],
      bpSeasonId: 's7_deception_intercept', bpTierReq: 15, role: 'S7 T15 · 마하 3 요격 시제기',
    };
    TECH_TREE_AIRCRAFT.xfv12a = {
      key: 'xfv12a', nation: 'bp', gen: '4', genIdx: 1, col: 0, row: 7, cost: 0, prereq: [],
      bpSeasonId: 's8_rising_halo', bpTierReq: 15, role: 'S8 T15 · VTOL 시험 전투기',
    };
  }

  if (typeof AC_FLAVOR !== 'undefined') {
    if (!AC_FLAVOR.xf10f) AC_FLAVOR.xf10f = [
      '한국전쟁 이후 항공모함의 짧은 갑판에서 느린 착함과 빠른 요격을 함께 해내기 위해 그러먼이 비행 중 주익 후퇴각을 바꾸도록 설계한 미 해군 최초의 가변후퇴익 함재 전투기 시제기.',
      '어깨 높이에 단 주익은 이착함 때 13.5도로 펼쳐 양력을 얻고 고속 비행 때 42.5도까지 접어 항력을 줄이며, 날개 뿌리가 동체를 따라 앞뒤로 미끄러지는 이동식 피벗이 무게중심 변화를 보정한다. 수직미익 꼭대기의 탄두형 페어링에 얹은 T자형 수평미익은 그 앞의 작은 삼각 보조 날개가 각도를 움직이는 독특한 방식이었고, 동체 안에는 애프터버너를 단 웨스팅하우스 J40 터보제트 1기가 들어갔다.',
      '기수 아래 20mm 기관포 4문과 날개·동체 하부 파일런의 폭탄과 로켓을 계획했다. 레이더 없이 조종사의 눈과 광학 조준기에 의지하는 주간 전투기이며, 이 기체는 그 양산 계획을 따라 기관포와 초기형 열추적 미사일, 무유도 로켓과 폭탄으로 무장한다.',
      '계획 출력에 못 미친 엔진과 다루기 어려운 꼬리날개 조종 특성이 끝내 발목을 잡아 계획이 취소되었다. 그러나 비행 중 날개 후퇴각을 바꾼다는 착상은 훗날 F-111과 F-14 톰캣으로 이어지는 가변익 전투기 계보의 출발점이 되었다.',
      '그러먼 함재기의 고양잇과 이름 전통을 이어받아 「재규어(아메리카표범)」라는 애칭으로 불린다.',
    ];
    if (!AC_FLAVOR.yf12a) AC_FLAVOR.yf12a = [
      '취소된 XF-108 레이피어의 레이더와 장거리 미사일을 이어받아, 정찰기 A-12의 마하 3 기체에 기수 레이돔과 내부 미사일 창을 넣어 만든 미 공군의 고고도 고속 요격기 시제기.',
      '티타늄 합금 기체와 동체를 감싼 차인, 주익 중간의 J58 엔진 두 기는 SR-71과 같은 계열이지만, 지름 1m에 이르는 레이돔을 넣기 위해 기수 차인을 뒤로 잘라 냈고 그 앞 모서리에 적외선 탐지기를 달았다. 잘린 차인으로 줄어든 방향 안정성은 엔진 나셀 아래와 동체 중앙 하부의 접이식 벤트럴 핀이 보완하며, 뒷좌석에는 화력 통제 장교가 탑승한다.',
      '휴즈 AN/ASG-18 펄스 도플러 레이더는 미국 최초의 룩다운 사격통제 레이더로 낮게 나는 폭격기까지 먼 거리에서 잡아내며, 동체 하부 내부 무장창 3개에는 원래 AIM-47 팰컨 장거리 미사일이 실렸다. 이 기체는 그 자리에 같은 계열에서 발전한 장거리 능동 레이더 미사일을 넣어 운용하고, 기관포는 탑재하지 않는다.',
      '시험 발사에서 마하 3이 넘는 속도와 2만 m가 넘는 고도에서 저공의 표적 무인기를 격추해 룩다운·슛다운 능력을 증명했고, 1965년 5월 1일에는 시속 3,331km의 절대 속도 기록과 고도 기록을 세웠다. 양산형 F-12B는 예산 문제로 끝내 취소되었지만, 남은 기체는 NASA의 고속 비행 연구에 쓰이며 초음속 여객기와 고온 구조 연구에 귀중한 자료를 남겼다.',
      '개발 계획명을 따 「케드록(KEDLOCK, AF-12 요격기 계획명)」이라는 애칭으로 불린다.',
    ];
    if (!AC_FLAVOR.xfv12a) AC_FLAVOR.xfv12a = [
      '미 해군의 소형 항공모함 계획인 제해함에서 수직으로 이착함하며 함대를 지키기 위해 록웰이 추력 증강 날개와 카나드로 설계한 초음속 VTOL 시험 전투기.',
      '주익과 그 절반 넓이의 대형 카나드가 앞뒤로 나란히 놓인 탠덤 날개 구조이며, 수직 비행 때는 F401 터보팬 엔진의 배기를 날개와 카나드 안의 덕트로 돌려 덧문처럼 열리는 플랩 틈새로 분사하고 주변 공기를 함께 끌어들여 추력을 키우는 방식이다. 개발비를 줄이려고 기수는 A-4 스카이호크, 흡입구는 F-4 팬텀의 부품을 가져다 썼다.',
      '무장은 동체 하부의 AIM-7 스패로 2발과 컨포멀 마운트의 AIM-9 사이드와인더 2발, 동체 내장 M61 20mm 기관포로 계획되었다. 시험기에는 레이더가 실리지 않았으나 이 기체는 스패로 운용을 위해 F-4E와 같은 기계식 레이더를 갖춘 것으로 가정하며, 데이터링크는 수신만 가능하다.',
      '덕트 손실로 실제 추력 증강 효과가 실험실 값에 크게 못 미쳐 엔진이 기체 무게의 약 75%만 들어 올릴 수 있었고, 계류 호버링 시험에서도 끝내 수직 이륙에 성공하지 못한 채 1981년 계획이 종료되었다. 이 기체에서도 연료와 무장을 거의 비운 상태에서만 수직 착륙과 호버링이 가능하며, 기동 성능은 공개된 시험 기록이 없어 추중비와 날개 하중을 바탕으로 가정한 값이다.',
      '추력을 키우는 날개 구조에서 따온 「오그멘터 윙(추력 증강 날개)」이라는 애칭으로 불린다.',
    ];
  }
})();

// ============================================================================
// Wave 3 S6 T15 현실 시험기: North American XB-70A Valkyrie (마하 3 시험 폭격기)
//  - "B-70이 정식 채택되었다면" 기준 각색 무장: 외부 GAM-87 Skybolt-C(비핵 재래식) 2발 + 내부 T-12 Cloudmaker 1발 · 핵무기·기총·공대공 미사일 없음
//  - S6 T30(XFA-33B)이 정의되기 전까지 시즌은 BP_SEASONS_PENDING에서 대기한다
// ============================================================================
(function registerWave3Xb70a() {
  if (typeof AIRCRAFT === 'undefined') return;

  // 실기 고증(Wikipedia XB-70 / FAS / NASA): 전장 56.4m · 전폭 32m · 날개면적 6,297ft²(585m²) · 공허 253,600lb · 총중량 534,700lb · 최대 이륙 542,000lb
  // 엔진: GE YJ93-GE-3 6기, 각 건식 19,900 / AB 28,000lbf (합계 119,400 / 168,000lbf) · 최대 M3.1 · 순항 M3.0 · 상승한도 약 77,000ft
  // 연료 280,000lb: 공개 연료 용량(약 300,000lb)과 총중량이 맞지 않아 총중량 - 공허 중량으로 잡은 값 (§9.2)
  // 날개 끝: 마하에 따라 0° → 25°(M1.5 부근) → 65°(M2.5 이상) 하향 접힘 (압축 양력·방향 안정) — 공통 wingtipFold 리그
  // hp 380: 서버 BOMBER 상한(B-1B·Tu-160M2와 같은 380)과 일치시켜 멀티플레이에서 깎이지 않게 했다 (§9.2 제안 460에서 조정)
  if (!AIRCRAFT.xb70a) {
    AIRCRAFT.xb70a = {
      key: 'xb70a',
      name: 'XB-70A Valkyrie',
      desc: '배틀패스 S6 티어 15 전용 · 노스아메리칸 마하 3 시험 폭격기 · YJ93 6발 · 하향 접이식 날개 끝 · 재래식 Skybolt-C 2발 / T-12 Cloudmaker',
      rwrDeg: 2.0,
      // YJ93 고마하 램 압축: 고고도 추력 감소를 상쇄해 20~21km 순항 M3.0 유지 (SR-71A와 같은 방식, 공개 최고 M3.1)
      ramRecovery: { startMach: 1.2, fullMach: 2.8, relief: 0.38, endMach: 3.4 },
      emptyLb: 253600,
      fuelLb: 280000,
      wetN: 168000 * LBF,      // 6 × 28,000lbf (AB)
      dryN: 119400 * LBF,      // 6 × 19,900lbf (군용)
      burnDry: (0.75 * 119400 / 3600) * 0.8,
      abMul: 2.4,
      S: 585.0,
      cd0: 0.0080,
      k: 0.100,
      clA: 3.0,
      clMax: 1.00,
      aStall: 15 * D2R,
      maxAoA: 18 * D2R,
      fcsAoA: 14 * D2R,
      pr: 20 * D2R,
      rr: 46 * D2R,
      yr: 9 * D2R,
      fcsG: 3.0,
      structG: 4.8,
      hp: 380,
      gearH: 3.4,
      gun: 0,
      gunName: '기총 미탑재',
      gunRate: 0,
      gunDmg: 0,
      supercruise: false,
      noRadar: false,
      a2gOnlyRadar: true,      // AN/ASQ-28 폭격·항법 레이더(계획): 지상 표적 탐색 전용, 공중 표적 탐지·락온 불가
      hasIrst: false,
      hasTgp: false,
      cmMax: 96,               // 방어 체계 운용사(DSO)의 채프·플레어 (3세대 폭격기 기준 48 × 2)
      internalBombBay: true,   // 폭탄은 엔진 덕트 사이 내부 폭탄창 → 외부 항력 없음 (Skybolt는 외부)
      wingtipFold: { maxDeg: 65, midDeg: 25, startMach: 0.95, midMach: 1.5, fullMach: 2.5, rate: 5, waveDragMul: 0.94, rollMul: 0.90, yawStab: 1.06 },
      loadouts: [
        { aim9: 0, aim120: 0, aim7: 0, kh47: 2, bomb: 't12', bombs: 1, bombArms: [0.0] },
        { aim9: 0, aim120: 0, aim7: 0, kh47: 2, bomb: 'mk84', bombs: 8, bombArms: Array(8).fill(0.1) },
        { aim9: 0, aim120: 0, aim7: 0, bomb: 't12', bombs: 1, bombArms: [0.0] },
      ],
      loadouts2: [
        { aim9: 0, aim120: 0, aim7: 0, kh47: 2, bomb: 't12', bombs: 1, bombArms: [0.0] },
        { aim9: 0, aim120: 0, aim7: 0, bomb: 'mk83', bombs: 12, bombArms: Array(12).fill(0.1) },
      ],
      loadouts3: [{ aim9: 0, aim120: 0, aim7: 0, kh47: 2, bomb: 't12', bombs: 1, bombArms: [0.0] }],
      loadouts4: [{ aim9: 0, aim120: 0, aim7: 0, kh47: 2, bomb: 'mk84', bombs: 8, bombArms: Array(8).fill(0.1) }],
    };
  }

  const k = 'xb70a';
  // 기동·에너지 프로파일: 같은 계열 초음속 폭격기 값을 복사 (원본 객체 공유 금지)
  for (const tbl of [
    typeof BFM_PROFILE !== 'undefined' ? BFM_PROFILE : null,
    typeof ENERGY_FIGHT_PROFILE !== 'undefined' ? ENERGY_FIGHT_PROFILE : null,
    typeof SPEED_AGILITY_PROFILE !== 'undefined' ? SPEED_AGILITY_PROFILE : null,
    typeof RSS_PROFILE !== 'undefined' ? RSS_PROFILE : null,
  ]) {
    if (!tbl || tbl[k]) continue;
    const src = ['tu160m2', 'b1b', 'tu22'].find((s) => tbl[s]);
    if (src) tbl[k] = Object.assign({}, tbl[src]);
  }
  if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
    THROTTLE_AIRBRAKE_PROFILE.xb70a = { thrUp: 0.28, thrDn: 0.34, sbIn: 2.40, sbOut: 3.00, desc: 'YJ93 6발 터보제트(느린 추력 응답)와 대형 기체의 완만한 감속' };
  }
  if (typeof AIRCRAFT_CLASS !== 'undefined') AIRCRAFT_CLASS.xb70a = { cat: 'BOMBER', sub: '마하 3 시험 폭격기' };
  if (typeof AIRCRAFT_WING_TYPE !== 'undefined') AIRCRAFT_WING_TYPE.xb70a = 'CANARD_DELTA';
  if (typeof AIRCRAFT_DATALINK !== 'undefined') AIRCRAFT_DATALINK.xb70a = 'NONE';   // 1960년대 시험기
  if (typeof AIRCRAFT_RWR !== 'undefined') {
    AIRCRAFT_RWR.xb70a = { type: 'WEST_ANALOG', model: '방어 체계 경보부 (아날로그, B-70 계획)', short: 'B-70 DEF', noThreatId: true, coarseAzDeg: 18, evasionTier: 1 };
  }
  if (typeof RADAR_PROFILE !== 'undefined') {
    // IBM AN/ASQ-28 폭격·항법 체계(계획)의 지상 탐색 레이더: 공중 표적은 탐지하지 않는다 (a2gOnly) · GMTI 없음
    RADAR_PROFILE.xb70a = { gen: 'MECH', radar: 'AN/ASQ-28 폭격·항법 레이더 (계획)', detRangeM: 90000, lockRangeM: 60000, fovDeg: 60, lookDownMul: 0.85, stealthDetMul: 0.90, lpi: false, noTws: true, a2gOnly: true, gmti: false, notchGateMs: 44, notchBlockT: 2.8 };
  }
  if (typeof AIRCRAFT_TOP_MACH !== 'undefined') AIRCRAFT_TOP_MACH.xb70a = 3.1;   // [공개] 최대 M3.1 (1965-10-14 M3.02 도달)
  if (typeof SUBSYS_SPEC !== 'undefined' && SUBSYS_SPEC.multiEngineCount) SUBSYS_SPEC.multiEngineCount.xb70a = 6;   // 모델 flames 6
  if (typeof NO_HMD_AIRCRAFT !== 'undefined') NO_HMD_AIRCRAFT.add('xb70a');
  if (typeof AC_WEAPON_MOUNT_PROFILE !== 'undefined' && AC_WEAPON_MOUNT_PROFILE.b1b) {
    AC_WEAPON_MOUNT_PROFILE.xb70a = Object.assign({}, AC_WEAPON_MOUNT_PROFILE.b1b, { halfSpan: 12.5 });
  }
  if (typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined') {
    // Skybolt-C 2 × 11,000lb + T-12 43,600lb = 65,600lb
    PYLON_AIRFRAME_CAP_OVERRIDES.xb70a = { maxPayloadLb: 66000, maxArh: 0, maxIr: 0, maxAamTotal: 0, maxCruise: 0, maxAshm: 0, maxHyp: 2 };
  }
  if (typeof UNIFIED_M3_LOADOUTS !== 'undefined') {
    UNIFIED_M3_LOADOUTS.xb70a = [{ aim9: 0, aim120: 0, aim7: 0, kh47: 2, bomb: 't12', bombs: 1, bombArms: [0.0] }];
  }
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    TECH_TREE_AIRCRAFT.xb70a = {
      key: 'xb70a', nation: 'bp', gen: '3', genIdx: 0, col: 0, row: 5, cost: 0, prereq: [],
      bpSeasonId: 's6_explosive_hammer', bpTierReq: 15, role: 'S6 T15 · 마하 3 시험 폭격기',
    };
  }

  if (typeof AC_FLAVOR !== 'undefined' && !AC_FLAVOR.xb70a) {
    AC_FLAVOR.xb70a = [
      '요격기가 따라잡을 수 없는 마하 3의 속도와 2만 m가 넘는 고도로 적 방공망을 돌파하기 위해 노스아메리칸이 미 공군 WS-110A 계획에 맞춰 개발한 6발 엔진 카나드 델타익 전략 폭격기 시험기.',
      '길이 56m의 기체는 가늘고 긴 목처럼 뻗은 앞동체 끝에 각도가 바뀌는 윈드실드와 조종석을, 그 뒤에 플랩 달린 카나드를 두었고, 면적 585m²의 거대한 델타 주익 아래 상자형 덕트에는 2차원 가변 흡입구를 거친 공기를 받는 제너럴 일렉트릭 YJ93 터보제트 6기가 나란히 들어갔다. 마하 속도에 따라 25°에서 65°까지 아래로 꺾이는 날개 끝은 흡입구가 만든 충격파를 날개 밑에 가두는 압축 양력을 키우고 방향 안정성을 보태며, 기체 표면 대부분은 고온을 견디는 스테인리스강 허니콤 패널로 덮였다.',
      '시험기 두 대에는 무장이 실리지 않았으나, 양산형 B-70은 엔진 덕트 사이 동체 내부 폭탄창에 폭탄을 싣고 1959년 목업 심사 뒤에는 공대지 미사일 운용 준비까지 요구받았다. 이 기체는 그 계획 단계의 후보 무장을 바탕으로, 원래 열핵탄두를 쓰도록 설계된 GAM-87 스카이볼트 공중발사 탄도미사일을 재래식 탄두로 바꿔 주익 아래에 2발, B-36용으로 만들어진 무유도 지진탄 T-12 클라우드메이커를 내부 폭탄창에 1발 싣는다. 기총과 공대공 미사일은 계획에 없었으므로 방어는 방어 체계 운용사가 다루는 전자전 장비와 채프·플레어에 맡기며, 폭격·항법 레이더는 지상 표적 탐색 전용이다.',
      '1964년 9월 첫 비행 뒤 1965년 10월 마하 3.02로 설계 속도에 도달했지만, 지대공 미사일의 발전과 대륙간 탄도미사일 시대의 도래로 폭격기 계획은 이미 시험기 2대로 축소된 뒤였다. 1966년 6월 사진 촬영을 위한 편대 비행 중 2호기가 F-104와 공중 충돌해 추락했고, 남은 1호기는 NASA의 초음속 수송기 연구에 쓰이다가 1969년 미 공군 박물관으로 마지막 비행을 했다. 마하 3 대형기의 공력 가열과 소닉붐, 구조 진동에 관한 자료는 이후 초음속 여객기와 B-1 개발의 밑거름이 되었다.',
      '공모로 정한 북유럽 신화 속 전장의 여신 이름을 따 「발키리(전사자를 고르는 자)」라는 애칭으로 불린다.',
    ];
  }

  if (typeof WPN_FLAVOR !== 'undefined') {
    const sbFl = {
      title: 'GAM-87 Skybolt-C',
      sub: '미국 더글러스 · XB-70A 외부 탑재 2단 공중발사 탄도미사일 (비핵 재래식 각색)',
      lines: [
        '미 공군이 폭격기를 적 방공망 바깥에서 발사하는 움직이는 전략 미사일 기지로 쓰기 위해 1959년부터 더글러스에 개발을 맡긴 2단 고체 연료 공중발사 탄도미사일.',
        '길이 11.66m, 직경 0.89m, 무게 약 5톤의 동체를 폭격기 날개 아래에 매달아 운반하며, 발사 직전 모기의 항법 장치가 위치를 넘겨주고 발사 뒤에는 별 추적 관성 유도로 약 1,850km 밖의 목표를 노리도록 설계되었다.',
        '원래 탄두는 1.2메가톤급 W59 열핵탄두였고 B-52H와 영국 벌컨 B.2가 주 탑재기로 정해졌으며 B-70 계획이 진행되었다면 해당 기체에 탑재할 예정이었다.',
        '성층권까지 탄도 상승한 뒤 극초음속으로 내리꽂히는 비행은 당대 방공망이 막기 어려웠지만, 시험 발사 실패가 이어지고 잠수함 발사 탄도미사일이 자리를 잡으면서 1962년 말 계획이 취소되어 영국과의 외교 갈등(스카이볼트 위기)으로까지 번졌다.',
        '하늘 높이 쏘아 올리는 화살이라는 뜻의 「스카이볼트(하늘의 화살)」로 불린다.',
      ],
    };
    WPN_FLAVOR.skybolt = sbFl;
    if (typeof SKYBOLT !== 'undefined') WPN_FLAVOR[SKYBOLT.name] = sbFl;
    const t12Fl = {
      title: 'T-12 Cloudmaker',
      sub: '미국 · 43,600lb(19.8톤) 무유도 관통 지진탄 (XB-70A 내부 폭탄창 각색)',
      lines: [
        '제2차 세계대전 영국의 그랜드 슬램 지진탄 개념을 미국이 더 크게 발전시켜, 땅속 깊이 파고든 뒤 폭발해 주변 지반째 강화 구조물을 무너뜨리도록 만든 초대형 무유도 관통 폭탄.',
        '총중량 43,600파운드 가운데 약 17,600파운드가 트리토날 고폭약이며, 두꺼운 강철 탄체와 꼬리 날개 덕분에 고고도에서 떨어지는 동안 음속에 가까운 속도를 얻어 콘크리트와 암반을 뚫는다.',
        '중량은 B-70의 중량에 겨우 들어가 상당한 기동성 감소를 유발한다.',
        '유도 장치가 없어 고도 20km, 마하 3에서 떨어뜨리면 1분 넘게 낙하하므로 수십 km 앞에서 미리 투하해야 하지만, 명중하면 넓은 반경의 지진 충격으로 지상 시설을 통째로 무너뜨린다.',
        '폭발과 함께 하늘 높이 치솟는 거대한 흙먼지 구름에서 따온 「클라우드메이커(구름을 만드는 자)」로 불린다.',
      ],
    };
    WPN_FLAVOR.t12 = t12Fl;
    if (typeof BOMB !== 'undefined' && BOMB.t12) WPN_FLAVOR[BOMB.t12.name] = t12Fl;
  }
})();

// ============================================================================
// Wave 3 S5 T30 가상기: FA-36 Game (엔소 오더 · 무미익 람다 날개 + 카나드 + 가동 날개 끝 · 6세대 함재 스텔스 전투공격기)
//  - 원작 근거: PLAN_BATTLEPASS_S5_S8 §3-1 (acecombat.wiki.gg/wiki/FA-36_Game) · 제원은 §9.4 승인값 (6세대 기준 기체 범위)
//  - 특수 무장(0번 슬롯 순환, 둘 다 상시 장착): HPAA 고출력 공대공 미사일(1발씩 발사 · 2발 소진 후 20초 재장전) / SOD 스탠드오프 디스펜서(원거리 발사 순항형 · 표적 상공 통과 자탄 10발 살포 · GMTI 락온 · 30초 재장전) — §9.12
// ============================================================================
// HPAA: 1회 조작에 1발(IR 락온 표적) · 격납부 2발을 모두 쏘면 20초 뒤 2발이 한꺼번에 재장전
const FA36_HPAA_SPEC = { key: 'hpaa', name: 'HPAA', mag: 2, reloadT: 20 };
// SOD (스탠드오프 디스펜서): 먼 거리에서 발사하는 순항형 살포 미사일. GMTI 락온 표적을 향해 지형을 따라 저고도로 날아가
//  표적 상공을 직선으로 통과하며 자탄 10발을 40m 간격(표적 중심 ±180m)으로 뿌린다. 발사 후에는 미사일이 스스로 비행 · 재장전 30초(발사 시점부터)
//  자탄은 드로그 감속(수평 속도가 빠르게 줄어 거의 수직 낙하)이라 미사일이 표적 위를 지나는 동안 자탄이 표적 주변에 떨어진다 · 서버는 런(미사일 1발)당 기지 피해 합계 1,000으로 제한
const FA36_SOD_SPEC = {
  name: 'SOD', subType: 'sod_sub', count: 10, spacingM: 40, reloadT: 30,
  // 스탠드오프 사거리(수평): 4km 이상 ~ 70km 이하 (GMTI 락온 필수)
  minRangeM: 4000, maxRangeM: 70000,
  // 미사일 비행: JASSM급 아음속 순항(320m/s) · 지형 추종 순항 고도(지형 +110m, 해상 30m) · 표적 3.5km 이내에서 살포 고도(표적 지면 +60m)로 강하
  speed: 320, accel: 90, turn: 32, cruiseMarginM: 110, seaSkimM: 30, climbRate: 150, descendRate: 100, terminalM: 3500, dispAglM: 60, life: 420,
  hp: 70, hitRadius: 1.8, radius: 5, ciwsInterceptMul: 0.55, samDetectMul: 0.5, lb: 1300,
  markerR: 40, simDt: 1 / 20,
};
(function registerWave3Fa36() {
  if (typeof AIRCRAFT === 'undefined') return;

  // HPAA (에이스 컴뱃 출신 가상 무장 → 지속추진 규칙 §9.12): 마하 2.0 순항 거버너 · 비행거리 18km 자폭 · TVC/급선회는 부스트 3초만
  //  선회: 부스트 TVC 35G(AIM-9M과 같은 상한) · 이후 공력 28G / 36°/s (AIM-9M 35G / 44°/s 이하) · 피해 x2(dmgMul) · IRCCM 없음(플레어에 약함)
  if (typeof WPN !== 'undefined' && !WPN.hpaa) {
    WPN.hpaa = {
      name: 'HPAA', seek: 'IR', guid: 'APN', massKg: 150, dryMassKg: 150, propMassKg: 0, lengthM: 3.3, diaM: 0.17,
      thrustN: 4600 * LBF, burn: 8.5, gmax: 35, aeroGmax: 28, turn: 40, aeroTurn: 36, tvc: true, life: 60, minMach: 0.55,
      cdSub: 0.28, cdTrans: 0.55, cdSup: 0.32, turnLoss: 0.004, fov: 42, gimbal: 42, hmdConeDeg: 45, turnL: 44, boostT: 3.0, lb: 330,
      sustain: { cruiseMach: 2.0, tau: 1.5, maxPathM: 18000, relookT: 1.2 },
      noIir: true,
      reattackMax: 999, reattackMinSpeed: 185,   // 빗나가도 비행거리(maxPathM) 한도까지 180° 재선회 재추적 (QAAM과 같은 지속추진 규칙, 선회는 부스트가 끝나면 공력 28G)
      dmgMul: 2.0,          // 공중 표적 피해 배율 (aa_missiles.js missileHitDmgVsAir · 이 미사일에만 적용)
      slot0Special: true,   // 0번 특수 격납부 발사: 일반 IR 파일런 재고를 소모하지 않는다
      irccm: { type: 'NONE', flareMul: 1.5, preFlareConeDeg: 3.6 },
    };
  }
  // SOD 자탄: Mk 83(1000lb · 반경 35 · 피해 750)의 약 55% 피해 · 74% 반경 · 소형 110kg
  //  dragHoriz: 분리 직후 드로그 감속 — 수평 속도가 초당 e^-1.6 비율로 줄어 미사일 속도(320m/s)에서도 약 200m 앞에 거의 수직 낙하 · termSpd: 종말 낙하 속도 상한
  if (typeof BOMB !== 'undefined' && !BOMB.sod_sub) {
    BOMB.sod_sub = { name: 'SOD 자탄', lb: 240, massKg: 110, cdA: 0.012, radius: 26, dmg: 420, sodSub: true, dragHoriz: 1.6, termSpd: 95 };
  }
  if (typeof WEAPON_ARMOR_MATCHUP !== 'undefined' && !WEAPON_ARMOR_MATCHUP.sod_sub) {
    WEAPON_ARMOR_MATCHUP.sod_sub = { SOFT: 1.15, RADAR: 1.10, ARMOR: 1.05, FORTIFIED: 0.80, SHIP: 0.70 };
  }

  if (!AIRCRAFT.fa36) {
    AIRCRAFT.fa36 = {
      key: 'fa36',
      name: 'FA-36 Game',
      desc: '배틀패스 S5 티어 30 최종 보상 · 무미익 람다 날개·카나드·가동 날개 끝의 6세대 함재 스텔스 전투공격기 · 3D TVC · HPAA / SOD',
      carrierCapable: true,
      emptyLb: 36000,
      fuelLb: 17000,
      wetN: 80000 * LBF,       // 쌍발 합계 (기당 40,000lbf)
      dryN: 52000 * LBF,
      burnDry: (0.64 * 52000 / 3600) * 0.72,
      abMul: 3.0,
      S: 68.0,
      cd0: 0.0125,
      k: 0.095,
      clA: 0.082 * R2D,
      aStall: 26 * D2R,
      clMax: 1.80,
      maxAoA: 38 * D2R,
      fcsAoA: 34 * D2R,
      pr: 64 * D2R,
      rr: 172 * D2R,
      yr: 36 * D2R,
      fcsG: 11,
      structG: 14.5,
      hp: 150,
      gearH: 2.0,
      gun: 400,
      gunName: 'GAU-22/A 25mm',   // 좌측 흡입구 위 블리스터 25mm 4총열 기관포
      gunRate: 55,
      gunDmg: 12.5,
      rwrDeg: 0.5,
      stealthLock: 4500,
      maws: { range: 11000 },
      maxStt: 4,
      sttPeriphery: 3.5,
      twsSalvoMax: 4,
      twsPenalty: 0.18,
      supercruise: true,
      hasIrst: true,
      hasTgp: true,
      tgpName: 'AN/AAQ-40 EOTS 광학표적지시',
      tvc: { g: 9.0, gNeg: 5.0, gYaw: 4.0, drag: 0.05 },   // 엔진별 3패들 3D 노즐 (수직미익 대체 요 제어)
      // 가동 날개 끝: 아음속 0° → M0.95~1.2 smoothstep으로 40° 하향 · 접히면 조파항력 x0.92 · 롤 x0.96 (초음속에서만 적용, 아음속 변화 없음)
      wingtipFold: { maxDeg: 40, startMach: 0.95, fullMach: 1.2, rate: 30, waveDragMul: 0.92, rollMul: 0.96, yawStab: 1.05 },
      fa36Specials: true,
      ammoNames: { aim9: 'AIM-9X', aim120: 'AIM-120C' },
      loadouts: [
        { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim120', aim7: 0 },
        { aim9: 4, aim9Type: 'aim9', aim120: 0, aim7: 2, aim7Type: 'aim174' },
      ],
      loadouts2: [
        { aim9: 4, aim9Type: 'aim9', aim120: 0, aim7: 0, sdb: 8 },
        { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim120', aim7: 0 },
      ],
      loadouts3: [
        { aim9: 4, aim9Type: 'aim9', aim120: 0, aim7: 0, sdb: 8 },
        { aim9: 4, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0 },
      ],
      loadouts4: [
        { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim120', aim7: 0 },
        { aim9: 4, aim9Type: 'aim9', aim120: 0, aim7: 0, sdb: 8 },
      ],
    };
  }

  const k = 'fa36';
  // 기동·에너지 프로파일: 같은 계열 6세대 무미익/카나드 가상기 값을 복사 (원본 객체 공유 금지)
  for (const tbl of [
    typeof BFM_PROFILE !== 'undefined' ? BFM_PROFILE : null,
    typeof ENERGY_FIGHT_PROFILE !== 'undefined' ? ENERGY_FIGHT_PROFILE : null,
    typeof SPEED_AGILITY_PROFILE !== 'undefined' ? SPEED_AGILITY_PROFILE : null,
    typeof RSS_PROFILE !== 'undefined' ? RSS_PROFILE : null,
  ]) {
    if (!tbl || tbl[k]) continue;
    const src = ['cfa44', 'adf01', 'x02s'].find((s) => tbl[s]);
    if (src) tbl[k] = Object.assign({}, tbl[src]);
  }
  if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
    THROTTLE_AIRBRAKE_PROFILE.fa36 = { thrUp: 0.62, thrDn: 0.68, sbIn: 1.30, sbOut: 2.00, desc: '6세대 적응형 쌍발 엔진(빠른 추력 응답)과 엘레본·카나드 공력 제동' };
  }
  if (typeof AIRCRAFT_CLASS !== 'undefined') AIRCRAFT_CLASS.fa36 = { cat: 'SPECIAL', sub: '무미익 함재 스텔스 전투공격기' };
  if (typeof AIRCRAFT_WING_TYPE !== 'undefined') AIRCRAFT_WING_TYPE.fa36 = 'STEALTH_TAILLESS';
  if (typeof AIRCRAFT_DATALINK !== 'undefined') AIRCRAFT_DATALINK.fa36 = 'OMNI';   // 에이스 컴뱃 가상기 공통
  if (typeof FICTIONAL_AIRCRAFT_KEYS !== 'undefined') FICTIONAL_AIRCRAFT_KEYS.add(k);
  if (typeof AIRCRAFT_RWR !== 'undefined') {
    AIRCRAFT_RWR.fa36 = { type: 'DIGITAL', model: '엔소 오더 통합 광대역 ESM', short: 'ENSO-EW', evasionTier: 4 };
  }
  if (typeof RADAR_PROFILE !== 'undefined') {
    // 6세대 AESA (GMTI/SAR 지상 이동 표적 모드 포함 → SOD 락온) · XFA-27/ADF-01보다 한 단계 아래
    RADAR_PROFILE.fa36 = { gen: 'AESA', radar: '엔소 오더 다기능 AESA (GMTI/SAR)', detRangeM: 205000, lockRangeM: 165000, fovDeg: 78, lookDownMul: 1.0, stealthDetMul: 1.40, lpi: true, gmti: true, gmtiRangeM: 150000, notchGateMs: 10, notchBlockT: 1.1 };
  }
  if (typeof AIRCRAFT_TOP_MACH !== 'undefined') AIRCRAFT_TOP_MACH.fa36 = 3.0;   // [설정] 6세대 가상기 공통
  if (typeof CARRIER_CAPABLE_AC !== 'undefined' && Array.isArray(CARRIER_CAPABLE_AC) && !CARRIER_CAPABLE_AC.includes(k)) CARRIER_CAPABLE_AC.push(k);
  if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc) && !STORES.internalAc.includes(k)) STORES.internalAc.push(k);
  if (typeof AC_GUN_MOUNT_OVERRIDE !== 'undefined') AC_GUN_MOUNT_OVERRIDE.fa36 = { xOff: -1.02, yOff: 0.54 };   // 좌측 흡입구 위 블리스터
  if (typeof AC_GUN_MUZZLES !== 'undefined') AC_GUN_MUZZLES.fa36 = { convergenceM: 820, barrels: [[-1.02, 0.54, 6.25]] };
  if (typeof AC_WEAPON_MOUNT_PROFILE !== 'undefined') {
    const wmSrc = AC_WEAPON_MOUNT_PROFILE.adf01 || AC_WEAPON_MOUNT_PROFILE.x02s;
    if (wmSrc) AC_WEAPON_MOUNT_PROFILE.fa36 = Object.assign({}, wmSrc, { halfSpan: 6.4 });
  }
  if (typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined') {
    PYLON_AIRFRAME_CAP_OVERRIDES.fa36 = { maxPayloadLb: 17000, maxArh: 8, maxIr: 4, maxAamTotal: 12, maxCruise: 0, maxAshm: 0 };
  }
  if (typeof UNIFIED_M3_LOADOUTS !== 'undefined') {
    UNIFIED_M3_LOADOUTS.fa36 = [
      { aim9: 4, aim9Type: 'aim9', aim120: 0, aim7: 0, sdb: 8 },
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim120', aim7: 0 },
    ];
  }
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    TECH_TREE_AIRCRAFT.fa36 = {
      key: 'fa36', nation: 'bp', gen: '6', genIdx: 4, col: 1, row: 4, cost: 0, prereq: [],
      bpSeasonId: 's5_azure_trident', bpTierReq: 30, role: 'S5 T30 · 무미익 함재 스텔스 전투공격기',
    };
  }

  if (typeof AC_FLAVOR !== 'undefined' && !AC_FLAVOR.fa36) {
    AC_FLAVOR.fa36 = [
      '엔소 오더가 제너럴 리소스의 시제기 XFA-36A의 설계를 이어받아 무미익 람다 날개와 전방 카나드, 가동 날개 끝을 하나로 묶고 항공모함 운용까지 고려해 완성한 쌍발 단좌 6세대 함재 스텔스 전투공격기.',
      '수직미익을 없앤 무미익 날개는 레이더 반사를 크게 줄이는 대신 방향 안정성을 잃기 쉬워, 엔진마다 세 장의 패들로 배기를 위아래·좌우로 꺾는 3차원 추력편향 노즐이 꼬리날개의 역할을 대신한다. 날개 끝은 아음속에서는 평평하게 펴져 양력을 보태고 음속을 넘으면 아래로 꺾여 고속 비행의 안정성을 지키며 충격파 항력을 덜어 준다. 동체 양옆에는 분리판이 없는 DSI 흡입구가, 기수 아래에는 전자광학 표적 포드가 자리하며, 조종사는 투명한 일반 캐노피 아래 글래스 콕핏에서 기체를 다룬다.',
      '무장은 모두 동체 안에 감춘다. 작은 측면 무장창 2개에는 열추적 미사일을, 큰 복부 무장창에는 중거리 공대공 미사일이나 소형 정밀 활공폭탄을 싣고, 좌측 흡입구 위 블리스터에는 25mm 기관포를 넣었다. 특수 격납부에는 일반 미사일의 약 두 배 위력을 내는 고출력 공대공 미사일 HPAA 2발과, 지상 이동 표적 탐지 레이더로 붙잡은 먼 목표를 향해 낮게 날아가 그 상공을 지나며 소형 자탄 10발을 일정한 간격으로 흩뿌리는 순항형 스탠드오프 디스펜서 SOD를 함께 갖춰 공중전과 지상 타격을 한 번의 출격에서 모두 해낸다.',
      '소토아 공군에 배치된 뒤 함대 방공과 지상 타격을 오가는 임무에서 전투공격기라는 이름값을 해냈으며, 꼬리날개 없이도 일반 전투기에 뒤지지 않는 기동성을 보여 준 무미익 실증기 X-36의 설계 사상을 실전 기체로 옮긴 사례로 평가받는다. 고속에서 날개 끝을 접어 내리는 독특한 실루엣은 같은 계열에서 갈라져 나온 전자전형 기체에도 그대로 이어졌다.',
      '싸움을 위해 길러진 닭에서 이름을 따 「게임(투계)」라는 애칭으로 불린다.',
    ];
  }

  if (typeof WPN_FLAVOR !== 'undefined') {
    const hpaaFl = {
      title: 'HPAA',
      sub: '엔소 오더 · FA-36 Game 특수 격납부 고출력 공대공 미사일 (2발 탑재)',
      lines: [
        '대형 고폭 탄두를 넣어 일반 단거리 공대공 미사일의 약 두 배 위력을 내도록 만든 고출력 공대공 미사일이다.',
        '순항 속도를 마하 2로 유지하는 지속 추진 모터를 쓰고 정해진 비행 거리에 이르면 스스로 폭발하며, 추력편향 급선회는 발사 직후 짧은 부스트 구간에만 가능하다.',
        '적외선 시커에 플레어 대응 회로가 없어 기만에 쉽게 끌려가지만 곧 진짜 표적을 다시 찾고, 빗나가도 방향을 돌려 끝까지 재추적한다.',
        '한 번 조작에 한 발씩 쏘며, 격납부의 2발을 모두 쓰고 나면 재장전에 긴 시간이 걸린다.',
        '고출력이라는 설계 목표를 그대로 이름에 담아 「HPAA(고출력 공대공 미사일)」로 불린다.',
      ],
    };
    WPN_FLAVOR.hpaa = hpaaFl;
    WPN_FLAVOR.HPAA = hpaaFl;
    const sodFl = {
      title: 'SOD',
      sub: '엔소 오더 · FA-36 Game 특수 격납부 스탠드오프 디스펜서 (순항형 살포 미사일 · 소형 자탄 10발)',
      lines: [
        '특수 격납부에서 멀리 쏘아 보내는 순항형 살포 미사일로, 목표 상공을 지나가며 소형 자탄 10발을 일정한 간격으로 흩뿌린다.',
        '지상 이동 표적 탐지 레이더로 목표를 붙잡은 뒤 발사하면 미사일이 스스로 지형을 따라 낮게 날아가고, 목표 가까이에서는 살포 고도까지 내려와 목표를 가운데 두고 앞뒤 180m에 걸쳐 40m 간격의 직선 탄착선을 만든다. 목표가 움직이면 미사일도 그 위치를 따라간다.',
        '자탄은 분리되면 곧바로 감속되어 거의 수직으로 떨어지므로 미사일이 목표 위를 지나는 동안 자탄이 목표 둘레에 연달아 떨어진다. 적 방공망 바깥에서 쏠 수 있지만 도중에 요격되면 자탄을 뿌리지 못한다.',
        '자탄 한 발의 위력은 1,000파운드급 일반 폭탄보다 작지만 폭발 반경이 서로 이어진 띠를 만들어 차량 행렬이나 진지를 한 번에 휩쓴다. 발사 뒤 30초가 지나면 다음 한 발이 장전된다.',
        '적 방공망 바깥에서 쓰는 살포기라는 뜻을 담아 「SOD(스탠드오프 디스펜서)」로 불린다.',
      ],
    };
    WPN_FLAVOR.SOD = sodFl;
    WPN_FLAVOR.sod_sub = sodFl;
    if (typeof BOMB !== 'undefined' && BOMB.sod_sub) WPN_FLAVOR[BOMB.sod_sub.name] = sodFl;
  }
})();

// ============================================================================
// Wave 3 S6 T30 가상기: XFA-33B Fenrir (레서스 · 다면체 크롭드 델타 + 하향 윙렛 + V미익 + 카나드 · 요 방향 TVC 주엔진 2기 + 중앙 선회 리프트 엔진 VTOL)
//  - 원작 근거: PLAN_BATTLEPASS_S5_S8 §4 (acecombat.wiki.gg/wiki/XFA-33_Fenrir) · 제원은 §9.3 승인값 · 폭장은 §9.13 (폭격기로 출시)
//  - 특수 장비: 광학 위장(OPTICAL_CAMO_SPEC, sim/optical_camo.js · Home/Numpad9) + 0번 슬롯 LSWM(LSWM_SPEC, §9.7) · HPM 없음
// ============================================================================
// 광학 위장 (§5.1 · §9.9 · §9.11 확정): 송신기 40km 이내에서만 · 활성 중 마하 1.5 · 무장 발사 3초 / 피탄 15초 해제 · 피탄 해제 중 받는 피해 +50%
//  은신 거리 구간(관측자까지 3D 거리): 8km 초과 = 육안·레이더 모두 안 보임 / 6~8km = 육안만 보임 / 6km 이내 = 모두 보임
//  싱글 AWACS 가상 기준점: 플레이어 수평 진행 방향 반대 20km · 고도 12km (매 프레임 갱신)
const OPTICAL_CAMO_SPEC = {
  name: '광학 위장 (OPTICAL CAMO)',
  rangeM: 40000,
  machCap: 1.5, machCapBand: [0.05, 0.03], machHard: 1.55, overspeedDecel: 40,
  fireBreakT: 3.0, hitBreakT: 15.0, hitDmgMul: 1.5,
  hideAllM: 8000, eyeOnlyM: 6000,
  awacsBackM: 20000, awacsAltM: 12000,
};
// LSWM (§9.7 확정): MPBM보다 넓고 강하고 적고 느린 재장전 · 에이스 컴뱃 출신 가상 무장 지속추진 규칙 → 900m/s 속도 거버너 · 비행거리 62km에서 기폭(life 48초는 보조 한도)
//  라벨에 'swbm'을 넣어 서버 공중 피격 상한 280(mpbm/swbm 묶음)을 그대로 쓴다 · 기지 피격은 기본 상한 950 (핵 판정 문자열 없음)
const LSWM_SPEC = {
  key: 'lswm', name: 'LSWM (SWBM 축소형)',
  stock: 2, reloadT: 75.0,
  speed: 900, accel: 260, holdSpeed: true,
  turn: 20, gmax: 18,
  range: 62000, maxPathM: 62000,
  proxFuzeR: 130, blastRadius: 520, blastDur: 4.4,
  directDmgPlayer: 780, splashDpsPlayer: 160, directDmgBoss: 0, splashDpsBoss: 0,
  life: 48, lb: 1350,
  hitLabel: 'LSWM (SWBM 축소형) 광역 충격파',
  blastLabel: 'LSWM (SWBM 축소형) 잔류 충격파 구름',
};
(function registerWave3Xfa33b() {
  if (typeof AIRCRAFT === 'undefined') return;

  // 공개 수치 없음 → 게임 기준 기체(H-20 · B-1B · Tu-160M2)에서 내삽한 §9.3 승인값
  //  추중비(AB, 절반 연료 59t) 약 0.72 · 날개하중 약 328kg/m² · 호버링 가능 중량 약 52t(stovlMaxN 510kN) → 절반 연료에서는 STOVL 단거리 활주 이륙
  //  주엔진 TVC는 요 방향만(g 0 / gNeg 0): X키는 중앙 리프트 엔진 노즐(0/45/90°) 전환에 쓰이므로 요 TVC는 공중에서 항상 작동(tvcAlwaysOn)
  if (!AIRCRAFT.xfa33b) {
    AIRCRAFT.xfa33b = {
      key: 'xfa33b',
      name: 'XFA-33B Fenrir',
      desc: '배틀패스 S6 티어 30 최종 보상 · 레서스 다면체 크롭드 델타 VTOL 전투폭격기 · 광학 위장 · 요 방향 TVC · LSWM 장거리 충격미사일 · 대형 내부 폭탄창',
      emptyLb: 100000,
      fuelLb: 60000,
      wetN: 94000 * LBF,       // 주엔진 2기 합계 (기당 47,000lbf)
      dryN: 62000 * LBF,
      burnDry: (0.70 * 62000 / 3600) * 0.75,
      abMul: 3.0,
      S: 180.0,
      cd0: 0.0150,
      k: 0.060,
      clA: 0.092 * R2D,
      aStall: 20 * D2R,
      clMax: 1.55,
      maxAoA: 25 * D2R,
      fcsAoA: 21 * D2R,
      pr: 30 * D2R,
      rr: 72 * D2R,
      yr: 18 * D2R,
      fcsG: 4.5,
      structG: 6.5,
      hp: 330,                 // 서버 BOMBER 상한 380 이내
      gearH: 3.0,
      gun: 300,
      gunName: 'M61A2(XFA-33 varient)',
      gunRate: 100,
      gunDmg: 8,
      rwrDeg: 1.0,
      maws: { range: 10000 },
      cmMax: 120,
      maxStt: 2,
      sttPeriphery: 2.0,
      twsPenalty: 0.30,
      supercruise: false,
      hasIrst: false,
      hasTgp: false,
      internalBombBay: true,   // 대형 내부 폭탄창 2개 + 측면 AAM 베이 → 외부 항력 없음
      tvc: { g: 0, gNeg: 0, gYaw: 3.0, drag: 0.03 },
      tvcAlwaysOn: true,
      stovlMaxN: 510000,       // 중앙 리프트 엔진 + 주엔진 하향 성분 합산 STOVL 추력 (약 114,700lbf · 해수면 약 52t 호버링)
      stovlThrustCap: true,    // 노즐 전환 중 추력은 stovlMaxN이 상한 (애프터버너 추력으로 대체되지 않음)
      hasViff: true,
      viffMode: 'STOVL_ONLY',
      viffMaxKt: 180,
      viffAutoRetractKt: 185,
      viffAngles: [0, 45, 90],
      viffRate: 25,            // 대형 리프트 엔진 선회 (F-35B 40°/s보다 느림)
      opticalCamo: true,
      xfa33Lswm: true,
      ammoNames: { aim9: 'AIM-9X', aim120: 'AIM-120C' },
      loadouts: [
        { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, gbu31: 12 },
        { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, jassm: 8 },
        { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, bomb: 'mk84', bombs: 12, bombArms: Array(12).fill(0.1) },
      ],
      loadouts2: [
        { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, gbu31: 12 },
        { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, bomb: 'fab1500', bombs: 8, bombArms: Array(8).fill(0.1) },
      ],
      loadouts3: [
        { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, jassm: 8 },
        { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, gbu31: 12 },
      ],
      loadouts4: [
        { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, gbu31: 12 },
        { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, jassm: 8 },
      ],
    };
  }

  const k = 'xfa33b';
  // 기동·에너지 프로파일: 같은 계열 대형 폭격기 값을 복사 (원본 객체 공유 금지)
  for (const tbl of [
    typeof BFM_PROFILE !== 'undefined' ? BFM_PROFILE : null,
    typeof ENERGY_FIGHT_PROFILE !== 'undefined' ? ENERGY_FIGHT_PROFILE : null,
    typeof SPEED_AGILITY_PROFILE !== 'undefined' ? SPEED_AGILITY_PROFILE : null,
    typeof RSS_PROFILE !== 'undefined' ? RSS_PROFILE : null,
  ]) {
    if (!tbl || tbl[k]) continue;
    const src = ['h20', 'b1b', 'tu160m2'].find((s) => tbl[s]);
    if (src) tbl[k] = Object.assign({}, tbl[src]);
  }
  if (typeof THROTTLE_AIRBRAKE_PROFILE !== 'undefined') {
    THROTTLE_AIRBRAKE_PROFILE.xfa33b = { thrUp: 0.46, thrDn: 0.52, sbIn: 1.80, sbOut: 2.40, desc: '대형 쌍발 주엔진(중간 추력 응답)과 다면체 동체 스피드브레이크' };
  }
  if (typeof AIRCRAFT_CLASS !== 'undefined') AIRCRAFT_CLASS.xfa33b = { cat: 'BOMBER', sub: 'VTOL 전투폭격' };
  if (typeof AIRCRAFT_WING_TYPE !== 'undefined') AIRCRAFT_WING_TYPE.xfa33b = 'CROPPED_DELTA';
  if (typeof AIRCRAFT_DATALINK !== 'undefined') AIRCRAFT_DATALINK.xfa33b = 'OMNI';   // 에이스 컴뱃 가상기 공통
  if (typeof FICTIONAL_AIRCRAFT_KEYS !== 'undefined') FICTIONAL_AIRCRAFT_KEYS.add(k);
  if (typeof AIRCRAFT_RWR !== 'undefined') {
    AIRCRAFT_RWR.xfa33b = { type: 'DIGITAL', model: '레서스 통합 광대역 ESM', short: 'LSS-EW', evasionTier: 3 };
  }
  if (typeof RADAR_PROFILE !== 'undefined') {
    // 일반 다기능 AESA (공중·지상 겸용, 지상 전용 아님) · GMTI/SAR 지상 이동 표적 모드 포함
    RADAR_PROFILE.xfa33b = { gen: 'AESA', radar: '레서스 다기능 AESA (공중·GMTI 겸용)', detRangeM: 180000, lockRangeM: 140000, fovDeg: 70, lookDownMul: 0.98, stealthDetMul: 1.25, lpi: true, gmti: true, gmtiRangeM: 120000, notchGateMs: 14, notchBlockT: 1.4 };
  }
  if (typeof AIRCRAFT_TOP_MACH !== 'undefined') AIRCRAFT_TOP_MACH.xfa33b = 2.2;   // [설정] 폭격기급 (§9.3)
  if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc) && !STORES.internalAc.includes(k)) STORES.internalAc.push(k);
  if (typeof AC_GUN_MOUNT_OVERRIDE !== 'undefined') AC_GUN_MOUNT_OVERRIDE.xfa33b = { xOff: 0.95, yOff: -0.62 };   // 기수 우측 하부 (전륜 포드 옆)
  if (typeof AC_GUN_MUZZLES !== 'undefined') AC_GUN_MUZZLES.xfa33b = { convergenceM: 800, barrels: [[0.95, -0.62, 11.2]] };
  if (typeof AC_WEAPON_MOUNT_PROFILE !== 'undefined') {
    const wmSrc = AC_WEAPON_MOUNT_PROFILE.b1b || AC_WEAPON_MOUNT_PROFILE.h20;
    if (wmSrc) AC_WEAPON_MOUNT_PROFILE.xfa33b = Object.assign({}, wmSrc, { halfSpan: 10.5 });
  }
  if (typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined') {
    PYLON_AIRFRAME_CAP_OVERRIDES.xfa33b = { maxPayloadLb: 36000, maxArh: 4, maxIr: 2, maxAamTotal: 6, maxCruise: 8, maxAshm: 0 };
  }
  if (typeof UNIFIED_M3_LOADOUTS !== 'undefined') {
    UNIFIED_M3_LOADOUTS.xfa33b = [
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, gbu31: 12 },
      { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0, jassm: 8 },
    ];
  }
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    // 센서·세대 처리는 5세대(genIdx 3) · 멀티 PT 비용 5.0 (§7-9 승인 · 서버 AIRCRAFT_GEN_MAP과 일치)
    TECH_TREE_AIRCRAFT.xfa33b = {
      key: 'xfa33b', nation: 'bp', gen: '5', genIdx: 3, mpCost: 5.0, col: 1, row: 5, cost: 0, prereq: [],
      bpSeasonId: 's6_explosive_hammer', bpTierReq: 30, role: 'S6 T30 · 광학 위장 VTOL 전투폭격기',
    };
  }

  if (typeof AC_FLAVOR !== 'undefined' && !AC_FLAVOR.xfa33b) {
    AC_FLAVOR.xfa33b = [
      '레서스 공군 신무기 연구소가 오렐리아 침공전의 결전 병기로 개발한 실험 전투공격기를 바탕으로, 다면체 크롭드 델타 날개와 광학 위장, 아래로 선회하는 중앙 리프트 엔진을 그대로 살린 채 대형 동체를 폭격 임무에 맞게 다듬은 VTOL 전투폭격기.',
      '레이더 반사를 흩어 놓는 다면체 동체에 끝을 잘라 낸 크롭드 델타 주익을 달고, 날개 끝에는 아래로 꺾인 윙렛을, 꼬리에는 V자 미익을, 기수 옆에는 카나드를 두었다. 동체 좌우의 이중 흡입구가 주엔진 2기에 공기를 보내며, 주엔진 노즐은 좌우로만 꺾이는 추력편향으로 큰 기체의 방향을 잡는다. 동체 가운데의 제3 동력장치는 아래로 선회해 수직 추력을 내므로 가벼운 상태에서는 제자리에서 떠오르고, 무장과 연료를 가득 실으면 짧은 활주로 이륙한다. 조종석은 캐노피 없이 외부 영상을 조종사에게 직접 보여 주는 코핀(COFFIN) 체계로 덮였고, 전륜은 조종석 아래 입 모양 포드에 접혀 들어간다.',
      '동체 안의 대형 폭탄창 2개에는 GPS 유도 폭탄이나 일반 폭탄, 순항미사일을 나눠 싣고, 좌우 측면 무장창에는 자위용 중거리·단거리 공대공 미사일을, 기수 아래에는 20mm 기관포를 갖췄다. 특수 격납부에는 넓은 범위를 충격파로 휩쓰는 장거리 충격미사일 LSWM 2발이 들어가며, 다기능 AESA 레이더는 공중 표적과 지상 이동 표적을 함께 추적한다. 가장 큰 특징인 광학 위장은 지상 송신기에서 받은 신호로 기체 표면에 주변 풍경을 덧입혀 먼 거리의 눈과 레이더에서 모습을 지우지만, 송신기에서 멀어지면 작동하지 않고 무장을 쏘거나 피탄되면 잠시 풀린다.',
      '전쟁 말기 레서스의 거대 비행 요새 글레이푸닐과 함께 최후의 결전 병기로 꼽혔으며, 송신기 망 안에서 모습을 감추었다 드러내기를 반복하며 기습하는 전법으로 오렐리아 공군에게 큰 위협이 되었다. 전쟁이 끝난 뒤 오렐리아가 재생산한 기체는 광학 위장과 수직 이착륙 장치를 덜어 낸 경량형이었으므로, 원형의 대형 동체와 특수 장비를 고스란히 간직한 이 폭격형은 레서스가 꿈꾼 궁극의 무기에 가장 가까운 모습으로 남았다.',
      '북유럽 신화에서 신들조차 두려워해 마법의 끈 글레이푸닐로 묶어 두었던 거대한 늑대의 이름을 따 「펜리어」라는 애칭으로 불린다.',
    ];
  }

  if (typeof WPN_FLAVOR !== 'undefined') {
    const lswmFl = {
      title: 'LSWM',
      sub: '레서스 · XFA-33B Fenrir 특수 격납부 장거리 충격미사일 (SWBM 축소형)',
      lines: [
        '광역 충격파 탄도 미사일 SWBM을 전투기급 특수 격납부에 들어가도록 줄여 만든 장거리 충격미사일이다.',
        '지속 추진 모터가 비행 내내 초속 900m 안팎의 순항 속도를 유지하고, 약 62km를 날면 스스로 기폭한다. 선회는 둔하지만 빠른 속도로 먼 표적까지 단숨에 닿는다.',
        '표적 130m 이내를 지나거나 지면에 닿으면 반경 520m의 충격파를 일으키고, 4초 넘게 남는 고열 구름이 그 안의 편대와 지상 시설을 계속 태운다.',
        '격납부에는 2발만 들어가며, 모두 쏘고 나면 다시 채우는 데 오랜 시간이 걸려 결정적인 순간을 골라 써야 한다.',
        '원형 무장보다 작아진 크기와 넓은 파괴 범위를 함께 담아 「LSWM(장거리 충격미사일)」로 불린다.',
      ],
    };
    WPN_FLAVOR.lswm = lswmFl;
    WPN_FLAVOR.LSWM = lswmFl;
    WPN_FLAVOR[LSWM_SPEC.name] = lswmFl;
    const camoFl = {
      title: '광학 위장',
      sub: '레서스 · XFA-33 Fenrir 기체 표면 광학 위장 체계 (지상 송신기 연동)',
      lines: [
        '기체 표면 전체에 주변 하늘과 지형의 모습을 덧입혀 기체를 사람의 눈과 센서에서 감추는 능동형 위장 체계다.',
        '위장 영상과 제어 신호를 레이더 사이트나 기지 같은 지상 송신기에서 받아야 하므로, 송신기에서 40km 넘게 멀어지거나 송신기를 잃으면 곧바로 꺼진다.',
        '8km 밖에서는 눈과 레이더 모두에 잡히지 않고, 6~8km에서는 눈에만 보이며, 6km 안으로 들어오면 원래 모습이 드러난다.',
        '무장을 쏘면 3초, 피탄되면 15초 동안 위장이 풀리고, 피탄 뒤 15초 동안은 표면 장치가 손상된 상태라 받는 피해가 50% 커진다. 작동 중에는 위장 표면을 지키기 위해 속도가 마하 1.5로 제한된다.',
        '빛을 다루어 모습을 지우는 기술이라는 뜻에서 「광학 위장(옵티컬 카모)」으로 불린다.',
      ],
    };
    WPN_FLAVOR.optical_camo = camoFl;
    WPN_FLAVOR[OPTICAL_CAMO_SPEC.name] = camoFl;
    WPN_FLAVOR['광학 위장'] = camoFl;
    WPN_FLAVOR['M61A2(XFA-33 varient)'] = {
      title: 'M61A2 20mm (XFA-33)',
      sub: '레서스 개량 · XFA-33 Fenrir 기수 하부 매립 20mm 개틀링 (300발)',
      lines: [
        'XFA-33의 대형 기수 아래 전륜 포드 옆에 매립된 20mm 6연장 회전식 기관포로, 폭격 임무 중 자위와 근접 마무리를 맡는다.',
        '광학 위장 표면을 해치지 않도록 포구를 평소에는 덮개 안에 숨기고, 사격하는 순간에만 덮개를 연다.',
        '탄창은 300발로 전투기보다 적지만, 초당 100발의 연사 속도로 짧은 사격 기회에 탄을 집중한다.',
        '사격하면 포구 섬광 때문에 위장이 잠시 풀리므로, 은신 중에는 쏘는 시점을 신중하게 골라야 한다.',
        '거대한 늑대의 이빨에 빗대 「펜리어의 송곳니(기수 20mm 발칸)」로 통한다.',
      ],
    };
  }
})();

// ============================================================================
// Wave 4 파생형 공용: 원형 기체 객체를 복제하되 중첩 객체(tvc · wingtipFold · maws · viffAngles · loadouts 등)는 모두 깊은 복사한다
//  (§2.2 [확정] 파생형 규칙: 비행 제원·스펙시트는 원형과 동일, 기총·무장·특수 장비만 다름 → audit이 비행 필드 동일성과 객체 비공유를 검사)
// ============================================================================
function _bpCloneAircraftDeep(src, over) {
  const out = {};
  for (const kk of Object.keys(src)) {
    const v = src[kk];
    out[kk] = (v && typeof v === 'object') ? JSON.parse(JSON.stringify(v)) : v;
  }
  return Object.assign(out, over || {});
}

// ============================================================================
// Wave 4 S7 T30 파생기: EA-36 Barricader (FA-36 Game 전자전 파생형 · 비행 제원 FA-36과 동일 §4.3 · §9.4)
//  - 원작 "선회 제한"은 구현하지 않고 탑재량 감소로만 반영: 측면창 AIM-9 각 1발 · 복부창 4AAM(AIM-120D 4발) 전용 · 기총 280발(FA-36의 70%)
//  - 0번 슬롯 순환: IEWS(통합 전자전 체계) / 4AAM(4표적 동시 교전) · HPAA·SOD·XSDB 없음
// ============================================================================
// IEWS (§5.4 확정): ECM + ESM 동시 전개 90초 · 반경 50km · 3회 · 회당 재사용 60초(가동 종료 후부터)
//  가동 중에는 플레이어가 반경 50km 전방위 재머(findActiveJammerSource 'IEWS': 적 락온·레이더 미사일 유도 저하, JAM.allyMul 아군 미사일 유도 이득)이자
//  ESM 원천(updatePlayerEwRadarEffects: 레이더 탐지거리 +22% · TWS 패널티 50% 완화)이 된다. J키와 0번 슬롯 발사가 모두 IEWS를 가동한다.
const IEWS_SPEC = {
  name: 'IEWS (통합 전자전 체계)',
  duration: 90, range: 50000, charges: 3, cooldown: 60,
  burnThrough: 3200, falloffPow: 1.25, hojDetectBase: 0.30,
};
// 4AAM (§9.8 확정): AIM-120D 재활용 · 레이더 추적 표적 최대 4기에 1발씩(중복 락 불허) · 표적이 모자라면 있는 표적에만 쏘고 나머지는 보존
//  복부창 4발 · 재충전 19.0초/발(다크파이어 regenT 14.0 + 5.0, 한 발씩 순차) · 0.22초 간격 순차 발사 · 마스터리 해금과 무관하게 항상 aim120d
const EA36_AAM4_SPEC = { name: '4AAM', key: 'aim120d', mag: 4, maxTargets: 4, regenT: 19.0, salvoGap: 0.22, stationId: 'IB-C' };
(function registerWave4Ea36() {
  if (typeof AIRCRAFT === 'undefined') return;
  const src = AIRCRAFT.fa36;
  if (!src || AIRCRAFT.ea36) return;
  const k = 'ea36';
  const ldo = () => [
    { aim9: 2, aim9Type: 'aim9', aim120: 0, aim7: 0 },
    { aim9: 2, aim9Type: 'aim9m', aim120: 0, aim7: 0 },
  ];
  AIRCRAFT.ea36 = _bpCloneAircraftDeep(src, {
    key: k,
    name: 'EA-36 Barricader',
    desc: '배틀패스 S7 티어 30 최종 보상 · FA-36 Game과 동일한 기체 성능 · 전자전 파생형 · IEWS 통합 전자전 체계 / 4AAM 4표적 동시 교전 · 탑재량 감소(측면창 AIM-9 각 1발 · 복부창 4AAM 전용)',
    gun: 280,                 // FA-36 400발의 70%
    fa36Specials: false,      // HPAA · SOD 없음
    ea36Specials: true,       // 0번 슬롯 IEWS / 4AAM
    iews: true,
    hasJammer: true,          // 서버 EW_JAM_AIRCRAFT 등록 대상 (J키 = IEWS 가동)
    ammoNames: { aim9: 'AIM-9X', aim120d: 'AIM-120D' },
    loadouts: ldo(),
    loadouts2: ldo(),
    loadouts3: ldo(),
    loadouts4: ldo(),
  });
  _bpCopyAircraftTables('fa36', k);
  if (typeof AIRCRAFT_CLASS !== 'undefined') AIRCRAFT_CLASS.ea36 = { cat: 'SPECIAL', sub: '무미익 함재 스텔스 전자전 요격기' };   // 원형과 같은 역할(SPECIAL)
  if (typeof AIRCRAFT_RWR !== 'undefined' && AIRCRAFT_RWR.fa36) {
    AIRCRAFT_RWR.ea36 = Object.assign({}, AIRCRAFT_RWR.fa36, { model: '엔소 오더 통합 광대역 ESM (IEWS 연동)', short: 'ENSO-IEWS' });
  }
  if (typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined') {
    PYLON_AIRFRAME_CAP_OVERRIDES.ea36 = { maxPayloadLb: 9000, maxArh: 4, maxIr: 2, maxAamTotal: 6, maxCruise: 0, maxAshm: 0 };
  }
  if (typeof UNIFIED_M3_LOADOUTS !== 'undefined') UNIFIED_M3_LOADOUTS.ea36 = ldo();
  if (typeof AIRCRAFT_TOP_MACH !== 'undefined') AIRCRAFT_TOP_MACH.ea36 = AIRCRAFT_TOP_MACH.fa36 || 3.0;
  if (typeof CARRIER_CAPABLE_AC !== 'undefined' && Array.isArray(CARRIER_CAPABLE_AC) && !CARRIER_CAPABLE_AC.includes(k)) CARRIER_CAPABLE_AC.push(k);
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    TECH_TREE_AIRCRAFT.ea36 = {
      key: k, nation: 'bp', gen: '6', genIdx: 4, col: 1, row: 6, cost: 0, prereq: [],
      bpSeasonId: 's7_deception_intercept', bpTierReq: 30, role: 'S7 T30 · 무미익 함재 전자전 요격기',
    };
  }

  if (typeof AC_FLAVOR !== 'undefined' && !AC_FLAVOR.ea36) {
    AC_FLAVOR.ea36 = [
      '엔소 오더가 FA-36 Game의 무미익 람다 날개와 3차원 추력편향 기체를 그대로 물려받고, 조종석 뒤 등면과 날개 끝에 전자전 장비를 더해 적의 탐지를 막아 낸 채 요격하도록 다듬은 6세대 함재 전자전 요격기.',
      '비행 성능과 기골은 원형과 같아 전방 카나드와 가동 날개 끝, 엔진마다 세 장의 패들로 배기를 꺾는 추력편향 노즐이 그대로 남았다. 겉으로 드러나는 차이는 전자전 장비다. 조종석 뒤 등면이 크게 부풀어 올라 전자전 처리 장치와 안테나 2개를 품었고, 가동 날개 끝에는 떼어 내지 않는 ECM 포드가 상시 달려 날개 끝과 함께 접혔다 펴진다. 기수와 꼬리의 원뿔 덮개는 전파를 흡수하는 재질로 바뀌어 검게 칠해졌으며, 기수 레이더와 후방 동체에도 전자전 장비가 더해졌다.',
      '늘어난 전자전 장비에 자리를 내준 만큼 무장은 줄었다. 작은 측면 무장창에는 열추적 미사일을 한 발씩만 싣고, 큰 복부 무장창은 중거리 공대공 미사일 4발을 네 표적에 한 발씩 나눠 쏘는 4AAM 전용이 되었으며, 쏘고 난 미사일은 시간이 지나면 한 발씩 다시 채워진다. 핵심 장비인 통합 전자전 체계 IEWS는 전자 공격과 전자 지원을 동시에 펼쳐 반경 50km 안 적의 락온과 미사일 유도를 흐트러뜨리고, 자신과 아군의 레이더 탐지와 미사일 유도는 끌어올린다. 좌측 흡입구 위의 25mm 기관포는 탄약을 줄여 남겨 두었다.',
      '적이 아군을 보지 못하도록 가려 놓은 채 먼저 찾아내 먼저 쏜다는 개념을 실현한 기체로, 원형의 기동성에 편대 전체를 지키는 전자전 능력을 더해 함대 방공의 마지막 방벽을 맡았다. 탑재량을 덜어 낸 대가로 얻은 전자전 우위는 적 편대가 미사일을 제대로 겨누기도 전에 교전을 끝내게 해 주었다.',
      '적의 창끝을 가로막는 방벽이라는 뜻에서 「바리케이더(막아내는 자)」라는 애칭으로 불린다.',
    ];
  }

  if (typeof WPN_FLAVOR !== 'undefined') {
    const iewsFl = {
      title: 'IEWS',
      sub: '엔소 오더 · EA-36 Barricader 통합 전자전 체계 (ECM + ESM 동시 전개)',
      lines: [
        '전자 공격(ECM)과 전자 지원(ESM)을 하나의 장비로 묶어 동시에 펼치는 EA-36 전용 통합 전자전 체계다.',
        '가동하면 90초 동안 반경 50km 안 적기와 지상 방공의 레이더를 교란해 락온을 늦추고, 날아오는 레이더 유도 미사일의 유도를 흐트러뜨린다. 거리가 멀어질수록 교란 효과는 약해지며, 아주 가까운 거리에서는 적 레이더가 교란을 뚫고 들어온다.',
        '같은 시간 동안 수집한 적 전파 정보를 아군 체계에 나눠 자신의 레이더 탐지거리를 늘리고, 범위 안 아군과 자신이 쏜 레이더 유도 미사일의 유도 성능을 끌어올린다.',
        '출격 한 번에 세 번까지 가동할 수 있고, 가동이 끝난 장비가 다시 준비되기까지 60초가 걸린다. 강한 전파를 내뿜는 동안에는 재밍원 역추적 미사일의 표적이 될 수도 있다.',
        '전자전 장비를 하나로 통합했다는 뜻에서 「IEWS(통합 전자전 체계)」로 불린다.',
      ],
    };
    WPN_FLAVOR.iews = iewsFl;
    WPN_FLAVOR.IEWS = iewsFl;
    WPN_FLAVOR[IEWS_SPEC.name] = iewsFl;
    const aam4Fl = {
      title: '4AAM',
      sub: '엔소 오더 · EA-36 Barricader 복부 무장창 4표적 동시 교전 체계 (AIM-120D 4발)',
      lines: [
        '복부 대형 무장창의 중거리 능동 레이더 유도 미사일 AIM-120D 4발을 레이더가 추적 중인 서로 다른 표적 4기에 한 발씩 나눠 쏘는 다표적 동시 교전 체계다.',
        '한 번 조작으로 표적마다 미사일을 하나씩 배정하고 짧은 간격으로 연달아 발사하며, 같은 표적에 두 발을 겹쳐 배정하지 않는다. 추적 중인 표적이 4기보다 적으면 있는 표적에만 쏘고 남은 미사일은 다음 교전을 위해 아껴 둔다.',
        '미사일 자체는 양방향 데이터링크로 중간 유도를 받는 개량형 AIM-120D 그대로이며, 사거리와 위력도 같다.',
        '쏜 미사일은 무장창의 자동 장전 장치가 19초마다 한 발씩 다시 채운다.',
        '네 표적을 한꺼번에 노린다는 뜻에서 「4AAM(4표적 공대공 미사일)」로 불린다.',
      ],
    };
    WPN_FLAVOR['4aam'] = aam4Fl;
    WPN_FLAVOR['4AAM'] = aam4Fl;
  }
})();

// ============================================================================
// Wave 4 S8 T30 파생기: XFA-33A Fenrir (XFA-33B 공중우세형 · 비행 제원 XFA-33B와 동일 §4.4 · §9.3)
//  - 광학 위장 O · LSWM X · HPM O · 폭장 축소 · 중거리 이상 AAM 중심 (§9.13: 내부창 창당 AIM-120 4 / AIM-174 2 / GBU-31 2 · 측면 AIM-120 2 + AIM-9 1)
//  - 분류: 기체·HP가 같은 폭격기급이므로 BOMBER 유지(서버 HP 상한 380 · 역할 일치), 하위 분류만 'VTOL 공중우세'
// ============================================================================
// HPM 마이크로파탄 (§9.6 개정 · 오너 승인 설계 C): 0번 슬롯 유도탄 · 탄창 2발(1회 조작에 1발) · 두 발을 모두 쓰면 40초 뒤 2발 재장전
//  레이더 표적(STT 락 > 선택 트랙)의 적 항공기 1기를 향해 일반 ARH 미사일 파이프라인으로 발사한다(WPN.hpm · launch → stepMissile) · 최대 발사 거리 25km
//  송신기 규칙은 광학 위장과 같다(40km · getCamoTransmitterStatus) · 훈련·아레나 사용 불가 · 피격자 쪽에 HPM 전용 경고 없음 [확정]
//  근접신관(WPN.hpm.proxFuzeR 300m, 표적 최근접 통과 시 기폭) → hpmBurst: 반경 800m 구 안의 적 항공기(AI · 원격 플레이어 · 윙맨·미사일·지상 제외)
//   · 엔진 정지: 구 안이면 이진 적용 10초 → 3.5초 스풀업 재시동(애프터버너 봉인) · 화상: 부위 최대 내구의 12%(중심) → 4%(가장자리) 선형 감쇠(엔진·동체·주익·레이돔)
//   · 발화(tryIgnitePart): 엔진 35% · 동체 25% · 주익 20%(중심 최종 확률, 거리 감쇠 x1 → x0.3) · 엔진 열손상(engThermalDmg: 추력 x0.85 · AB 봉인)
//  라벨: 서버 resolveMaxWeaponDamage의 기총 정규식·핵 정규식에 걸리지 않는 문자열 → 공중 기본 상한 220 (원격 플레이어에게는 직접 피해만 hit claim으로 전달)
const HPM_SPEC = {
  key: 'hpm',
  name: 'HPM 마이크로파탄',
  hitLabel: 'HPM 마이크로파 화상',
  mag: 2, reloadT: 40.0, range: 25000,
  burstR: 800, fuzeR: 300,
  flameoutT: 10.0, spoolT: 3.5,
  burnMaxFrac: 0.12, burnMinFrac: 0.04,
  ignite: { engine: 0.35, fuselage: 0.25, wing: 0.20 }, igniteEdgeMul: 0.30,
  engThrustMul: 0.85, engAbLock: true,
};
(function registerWave4Xfa33a() {
  if (typeof AIRCRAFT === 'undefined') return;
  const src = AIRCRAFT.xfa33b;
  if (!src || AIRCRAFT.xfa33a) return;
  const k = 'xfa33a';
  const L = (o) => Object.assign({ aim9: 2, aim9Type: 'aim9', aim120Type: 'aim120' }, o);
  // HPM 마이크로파탄 (에이스 컴뱃 출신 가상 무장 → 지속추진 규칙 §9.12): 능동 레이더(ARH) 유도 · 마하 2.0 순항 거버너 · 비행거리 25km 자폭 · TVC/급선회는 부스트 3초만
  //  탄두 피해 없음: stepMissile이 hpmBurst 미사일에 한해 근접신관(proxFuzeR)으로 최근접 통과 시 sp_weapons.js hpmBurst를 호출한다 · 채프·노치·재밍은 AIM-120과 같은 ARH 규칙
  //  재추적(reattackMax)은 IR 시커 분기에서만 동작하므로 ARH인 이 미사일에는 두지 않는다 (빗나가면 유도 상실)
  if (typeof WPN !== 'undefined' && !WPN.hpm) {
    WPN.hpm = {
      name: 'HPM', seek: 'ARH', guid: 'APN', massKg: 130, dryMassKg: 130, propMassKg: 0, lengthM: 3.4, diaM: 0.18,
      thrustN: 4000 * LBF, burn: 8.5, gmax: 30, aeroGmax: 24, turn: 34, aeroTurn: 30, tvc: true, life: 90, minMach: 0.55,
      cdSub: 0.26, cdTrans: 0.54, cdSup: 0.29, turnLoss: 0.004, fov: 25, gimbal: 33, pit: 7000, turnL: 40, boostT: 3.0, lb: 320, chaffMul: 0.55,
      sustain: { cruiseMach: 2.0, tau: 1.5, maxPathM: 25000, relookT: 1.2 },
      slot0Special: true,   // 0번 특수 격납부 발사: 일반 ARH 파일런 재고를 소모하지 않는다
      hpmBurst: true, proxFuzeR: 300,
    };
  }
  AIRCRAFT.xfa33a = _bpCloneAircraftDeep(src, {
    key: k,
    name: 'XFA-33A Fenrir',
    desc: '배틀패스 S8 티어 30 최종 보상 · XFA-33B와 동일한 기체 성능 · 공중우세 파생형 · 광학 위장 · HPM 마이크로파탄(엔진 정지 + 화상) · 중거리 이상 AAM 중심(내부창 AIM-120 8 / AIM-174 4) · 폭장 축소',
    xfa33Lswm: false,         // LSWM 없음
    xfa33Hpm: true,           // 0번 슬롯 HPM
    loadouts: [
      L({ aim120: 12, aim7: 0 }),
      L({ aim120: 4, aim7: 4, aim7Type: 'aim174' }),
    ],
    loadouts2: [
      L({ aim120: 4, aim7: 0, gbu31: 4 }),
      L({ aim120: 8, aim7: 0, gbu31: 2 }),
    ],
    loadouts3: [
      L({ aim120: 12, aim7: 0 }),
      L({ aim120: 4, aim7: 0, gbu31: 4 }),
    ],
    loadouts4: [
      L({ aim120: 12, aim7: 0 }),
      L({ aim120: 4, aim7: 4, aim7Type: 'aim174' }),
    ],
  });
  _bpCopyAircraftTables('xfa33b', k);
  if (typeof AIRCRAFT_CLASS !== 'undefined') AIRCRAFT_CLASS.xfa33a = { cat: 'BOMBER', sub: 'VTOL 공중우세' };
  if (typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined') {
    PYLON_AIRFRAME_CAP_OVERRIDES.xfa33a = { maxPayloadLb: 12000, maxArh: 12, maxIr: 2, maxAamTotal: 14, maxCruise: 0, maxAshm: 0 };
  }
  if (typeof UNIFIED_M3_LOADOUTS !== 'undefined') {
    UNIFIED_M3_LOADOUTS.xfa33a = [L({ aim120: 4, aim7: 0, gbu31: 4 }), L({ aim120: 12, aim7: 0 })];
  }
  if (typeof AIRCRAFT_TOP_MACH !== 'undefined') AIRCRAFT_TOP_MACH.xfa33a = AIRCRAFT_TOP_MACH.xfa33b || 2.2;
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    TECH_TREE_AIRCRAFT.xfa33a = {
      key: k, nation: 'bp', gen: '5', genIdx: 3, mpCost: 5.0, col: 1, row: 7, cost: 0, prereq: [],
      bpSeasonId: 's8_rising_halo', bpTierReq: 30, role: 'S8 T30 · 광학 위장 VTOL 공중우세기',
    };
  }

  if (typeof AC_FLAVOR !== 'undefined' && !AC_FLAVOR.xfa33a) {
    AC_FLAVOR.xfa33a = [
      '레서스 공군 신무기 연구소의 실험 전투공격기 XFA-33을 공중전 중심으로 다시 꾸민 기체로, 폭격형과 같은 다면체 크롭드 델타 기골과 광학 위장, 수직 이착륙 장치를 그대로 둔 채 폭탄창을 공대공 무장창으로 돌린 VTOL 공중우세기.',
      '비행 성능과 기골은 폭격형과 같다. 레이더 반사를 흩어 놓는 다면체 동체와 끝을 잘라 낸 크롭드 델타 주익, 아래로 꺾인 윙렛, V자 미익과 카나드가 그대로 남았고, 주엔진 2기의 노즐은 좌우로만 꺾여 큰 기체의 방향을 잡으며, 동체 가운데의 리프트 엔진은 아래로 선회해 가벼운 상태에서 제자리 이착륙을 돕는다. 조종석은 캐노피 없이 외부 영상을 조종사에게 직접 보여 주는 코핀(COFFIN) 체계로 덮였다.',
      '대형 내부창 2개에는 중거리 공대공 미사일을 창당 4발씩, 또는 장거리 공대공 미사일을 2발씩 싣고, 필요하면 창당 GPS 유도 폭탄 2발로 바꿔 지상 표적도 노린다. 좌우 측면 무장창에는 중거리·단거리 공대공 미사일을 더 싣고, 기수 아래에는 20mm 기관포를 갖췄다. 특수 장비 HPM은 레이더로 잡은 적기를 향해 쏘는 마이크로파탄 2발로, 표적 가까이에서 터져 반경 800m 안의 엔진을 10초 동안 멈추고 기체를 그을린다. 광학 위장과 마찬가지로 송신기에서 40km 안에서만 쓸 수 있다.',
      '레서스가 근접전과 선회전, 장거리 미사일 운용을 위해 따로 다듬은 특별 사양을 바탕으로 한 형태로, 송신기 망 안에서 모습을 감춘 채 다가가 보이지 않는 마이크로파로 적기를 불태우는 전법은 상대가 무엇에 당했는지조차 알기 어렵게 만들었다. 전쟁 뒤 오렐리아가 재생산한 경량형과 달리 광학 위장과 특수 장비를 모두 간직한 채 공중전에 특화된 이 형태는, 거대 비행 요새 글레이푸닐을 호위하던 레서스 결전 병기의 또 다른 얼굴로 남았다.',
      '죄인을 쉼 없이 뒤쫓는 복수의 여신에서 따온 특별 사양명을 이어받아 「알렉토(쉬지 않는 자)」라는 애칭으로 불린다.',
    ];
  }

  if (typeof WPN_FLAVOR !== 'undefined') {
    const hpmFl = {
      title: 'HPM',
      sub: '레서스 · XFA-33A Fenrir 특수 장비 마이크로파탄 (2발 탑재 · 지상 송신기 연동)',
      lines: [
        '레이더로 잡은 적 항공기를 쫓아가 근처에서 터지며 고출력 마이크로파를 뿜는 유도탄이다.',
        '마하 2로 최대 25km를 날고 탄두는 파편 대신 마이크로파를 쓰므로, 맞혀도 기체가 부서지지는 않는다.',
        '터지면 반경 800m 안의 적기는 엔진이 10초 동안 멈췄다가 다시 시동되고, 몇 군데가 그을려 불이 붙기도 한다.',
        '송신기에서 40km 안에서만 쓸 수 있고, 한 번에 한 발씩 쏘며 두 발을 다 쓰면 40초 뒤 다시 채워진다.',
        '고출력 마이크로파를 뜻하는 약칭 그대로 「HPM(고출력 마이크로파)」으로 불린다.',
      ],
    };
    WPN_FLAVOR.hpm = hpmFl;
    WPN_FLAVOR.HPM = hpmFl;
    WPN_FLAVOR[HPM_SPEC.name] = hpmFl;
  }
})();

// Wave 2~4 시즌 등록: 전용 기체가 모두 정의된 시즌만 UI·티켓 해금 대상에 노출된다 (AIRCRAFT 정의 이후 실행되어야 함)
bpRegisterReadySeasons();
