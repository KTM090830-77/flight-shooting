// [data/battlepass.js] 멀티플레이 배틀패스(시즌 1: SKY DOMINION) · 전용 도장/화염/칭호 · 배패 전용 기체 2종 (F-15S/MTD, XFA-27 Scarface)

const BP_STORAGE_KEY = 'fs_mp_battlepass_v1';

const BP_SEASON = {
  id: 's1_sky_dominion',
  name: 'SEASON 01 · SKY DOMINION',
  subtitle: '멀티플레이 전적과 챌린지로 전용 도장·화염·칭호 및 싱글·멀티 공용 전용 기체 2종을 해금하세요.',
  maxTier: 30,
  xpPerTier: 1000,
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
    desc: '티타늄 다크 건메탈과 순금 메탈릭 트림이 어우러진 시즌 마스터 도장.',
    preview: ['#464c58', '#2a2e38', '#f5c64a'],
    body: [70, 76, 88],
    bodyDark: [42, 46, 56],
    accent: [245, 198, 74],
    canopyTint: [248, 208, 94],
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
    outer: 'rgba(255, 206, 62, 0.92)',
    inner: 'rgba(255, 252, 224, 0.98)',
    swatch: '#ffce3e',
  },
};

// 콜사인 칭호 (멀티 로비·스코어보드·킬피드·전술 HUD 표시)
const BP_TITLES = {
  default:       { id: 'default',       name: '칭호 없음',       tag: '',              tier: 0,  color: '#9fc4b8' },
  rookie_wing:   { id: 'rookie_wing',   name: '신예 윙맨',       tag: '[신예 윙맨]',     tier: 2,  color: '#7dff8a' },
  sky_hunter:    { id: 'sky_hunter',    name: '창공의 사냥꾼',    tag: '[창공의 사냥꾼]',  tier: 8,  color: '#55d8ff' },
  fleet_breaker: { id: 'fleet_breaker', name: '함대 격파자',     tag: '[함대 격파자]',    tier: 16, color: '#ffbb44' },
  iron_vanguard: { id: 'iron_vanguard', name: '수도 선봉대',     tag: '[수도 선봉대]',    tier: 23, color: '#ff7855' },
  sky_dominion:  { id: 'sky_dominion',  name: '창공의 패자',     tag: '[창공의 패자]',    tier: 27, color: '#d48cff' },
  scarface_ace:  { id: 'scarface_ace',  name: '불멸의 에이스',    tag: '[불멸의 에이스]',  tier: 30, color: '#ffd858' },
};

// 30티어 보상 트랙 (KP는 소량 보조, 중간 티어 스킨/화염/칭호, Tier 15·30 배패 전용 기체)
const BP_TIERS = [
  { tier: 1,  type: 'kp',       amount: 40,          label: '소량 보급 +40 KP' },
  { tier: 2,  type: 'title',    id: 'rookie_wing',   label: '칭호 [신예 윙맨]' },
  { tier: 3,  type: 'skin',     id: 'obsidian',      label: '도장: 옵시디언 스텔스' },
  { tier: 4,  type: 'flame',    id: 'cobalt',        label: '화염: 코발트 플라즈마' },
  { tier: 5,  type: 'kp',       amount: 50,          label: '소량 보급 +50 KP' },
  { tier: 6,  type: 'skin',     id: 'arctic',        label: '도장: 북극 어그레서' },
  { tier: 7,  type: 'kp',       amount: 50,          label: '소량 보급 +50 KP' },
  { tier: 8,  type: 'title',    id: 'sky_hunter',    label: '칭호 [창공의 사냥꾼]' },
  { tier: 9,  type: 'flame',    id: 'crimson',       label: '화염: 크림슨 애프터번' },
  { tier: 10, type: 'skin',     id: 'desert',        label: '도장: 사막 스플린터' },
  { tier: 11, type: 'kp',       amount: 60,          label: '소량 보급 +60 KP' },
  { tier: 12, type: 'kp',       amount: 60,          label: '소량 보급 +60 KP' },
  { tier: 13, type: 'skin',     id: 'midnight',      label: '도장: 미드나잇 에이스' },
  { tier: 14, type: 'flame',    id: 'emerald',       label: '화염: 에메랄드 이온' },
  { tier: 15, type: 'aircraft', id: 'f15smtd',       label: '전용 기체: F-15S/MTD', milestone: true },
  { tier: 16, type: 'title',    id: 'fleet_breaker', label: '칭호 [함대 격파자]' },
  { tier: 17, type: 'kp',       amount: 70,          label: '소량 보급 +70 KP' },
  { tier: 18, type: 'skin',     id: 'emerald',       label: '도장: 에메랄드 고스트' },
  { tier: 19, type: 'kp',       amount: 70,          label: '소량 보급 +70 KP' },
  { tier: 20, type: 'flame',    id: 'violet',        label: '화염: 바이올렛 노바' },
  { tier: 21, type: 'kp',       amount: 80,          label: '소량 보급 +80 KP' },
  { tier: 22, type: 'skin',     id: 'prototype',     label: '도장: 프로토타입 화이트' },
  { tier: 23, type: 'title',    id: 'iron_vanguard', label: '칭호 [수도 선봉대]' },
  { tier: 24, type: 'flame',    id: 'frost',         label: '화염: 프로스트 시안' },
  { tier: 25, type: 'kp',       amount: 80,          label: '소량 보급 +80 KP' },
  { tier: 26, type: 'skin',     id: 'crimson',       label: '도장: 스카페이스 크림슨' },
  { tier: 27, type: 'title',    id: 'sky_dominion',  label: '칭호 [창공의 패자]' },
  { tier: 28, type: 'flame',    id: 'gold',          label: '화염: 솔라 골드 코어' },
  { tier: 29, type: 'skin',     id: 'solargold',     label: '도장: 솔라 골드 에디션' },
  { tier: 30, type: 'aircraft', id: 'xfa27',         label: '최종 전용 기체: XFA-27 Scarface', milestone: true },
];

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

function _makeInitialBpState() {
  return {
    seasonId: BP_SEASON.id,
    xp: 0,
    claimedTiers: {},
    equippedSkin: 'default',
    equippedFlame: 'default',
    equippedTitle: 'default',
    challenges: { mp_kills: 0, mp_matches: 0, mp_objective: 0 },
    stats: { matches: 0, wins: 0, kills: 0, assists: 0, baseDmg: 0, totalXp: 0 },
    processedMatchIds: [],
  };
}

let BP_STATE = _makeInitialBpState();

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
      base.xp = Math.max(0, Math.floor(Number(parsed.xp) || 0));
      base.claimedTiers = (parsed.claimedTiers && typeof parsed.claimedTiers === 'object') ? parsed.claimedTiers : {};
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

function bpGetCurrentTier() {
  return Math.min(BP_SEASON.maxTier, Math.floor((BP_STATE.xp || 0) / BP_SEASON.xpPerTier));
}

function bpGetTierProgress() {
  const tier = bpGetCurrentTier();
  if (tier >= BP_SEASON.maxTier) {
    return { tier, curXp: BP_SEASON.xpPerTier, needXp: BP_SEASON.xpPerTier, pct: 1, maxed: true, totalXp: BP_STATE.xp };
  }
  const curXp = (BP_STATE.xp || 0) % BP_SEASON.xpPerTier;
  return {
    tier,
    curXp,
    needXp: BP_SEASON.xpPerTier,
    pct: curXp / BP_SEASON.xpPerTier,
    maxed: false,
    totalXp: BP_STATE.xp,
  };
}

function bpIsSkinUnlocked(skinId) {
  const s = BP_SKINS[skinId];
  if (!s) return false;
  if (s.tier <= 0) return true;
  return bpGetCurrentTier() >= s.tier;
}

function bpIsFlameUnlocked(flameId) {
  const f = BP_FLAMES[flameId];
  if (!f) return false;
  if (f.tier <= 0) return true;
  return bpGetCurrentTier() >= f.tier;
}

function bpIsTitleUnlocked(titleId) {
  const t = BP_TITLES[titleId];
  if (!t) return false;
  if (t.tier <= 0) return true;
  return bpGetCurrentTier() >= t.tier;
}

function bpIsAircraftUnlocked(acKey) {
  const node = (typeof TECH_TREE_AIRCRAFT !== 'undefined') ? TECH_TREE_AIRCRAFT[acKey] : null;
  if (!node || !node.bpTierReq) return true;
  return bpGetCurrentTier() >= node.bpTierReq;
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
  let nation = 'usa';
  if (typeof getAircraftNation === 'function' && activeAcKey) {
    const n = getAircraftNation(activeAcKey);
    if (n && n !== 'boss') nation = n;
  }
  if (!TECH_TREE_STATE.nationKp) TECH_TREE_STATE.nationKp = {};
  TECH_TREE_STATE.nationKp[nation] = (TECH_TREE_STATE.nationKp[nation] || 0) + amt;
  if (typeof saveTechTree === 'function') saveTechTree();
  return amt;
}

// 멀티 매치 종료 시 배틀패스 XP 정산 (중복 처리 방지 · 유저 수 배율 · AI 단독 50% 반감 · 테스트 모드 적립 차단)
function bpRecordMatchResult(matchOverMsg, myPlayerId, roomSnapshot) {
  if (!matchOverMsg || !Array.isArray(matchOverMsg.scoreboard)) return null;
  const isTestNoFire = !!(
    (matchOverMsg && matchOverMsg.testNoEnemyFire) ||
    (roomSnapshot && roomSnapshot.rules && roomSnapshot.rules.testNoEnemyFire) ||
    (typeof window !== 'undefined' && window.W && (window.W.testNoEnemyFire || window.W.mpBotTestNoFire))
  );
  if (isTestNoFire) {
    return {
      skippedTestMode: true,
      humanCount: 1,
      mul: 0,
      mulLabel: '테스트 모드 (적립 불가)',
      mulColor: '#ff9a55',
      rawMatchXp: 0,
      matchXp: 0,
      challengeBonusXp: 0,
      totalGainXp: 0,
      completedChallenges: [],
      prevTier: bpGetCurrentTier(),
      newTier: bpGetCurrentTier(),
      tierUps: 0,
      newlyUnlocked: [],
      totalKpGained: 0,
      won: false,
      isMvp: false,
      progress: bpGetTierProgress(),
    };
  }
  const matchKey = `${matchOverMsg.roomId || 'r'}_${(matchOverMsg.match && matchOverMsg.match.startedAt) || ''}_${matchOverMsg.winReason || ''}_${matchOverMsg.scoreboard.map(r => r.score).join(',')}`;
  if (BP_STATE.processedMatchIds.includes(matchKey)) return null;

  const me = matchOverMsg.scoreboard.find((r) => r.id === myPlayerId);
  if (!me) return null;

  // 실제 유저 수 계산 (서버 제공 humanCount 최우선, 미제공 시 roomSnapshot 폴백)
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

  // 기본 XP 계산
  const completeXp = 140;
  const killXp = (me.kills || 0) * 65;
  const assistXp = (me.assists || 0) * 30;
  const objXp = Math.min(360, Math.round((me.capPts || 0) * 1.4 + (me.baseDmg || 0) * 0.28));
  const winXp = won ? 120 : 0;
  const mvpXp = isMvp ? 60 : 0;
  const rawMatchXp = completeXp + killXp + assistXp + objXp + winXp + mvpXp;
  const matchXp = Math.max(25, Math.round(rawMatchXp * multInfo.mul));

  // 챌린지 진행 (AI 단독 방이면 50% 진행률 적용)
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

  const prevTier = bpGetCurrentTier();
  const totalGainXp = matchXp + challengeBonusXp;
  BP_STATE.xp = Math.min(BP_SEASON.maxTier * BP_SEASON.xpPerTier + 999999, (BP_STATE.xp || 0) + totalGainXp);
  const newTier = bpGetCurrentTier();

  // 매치 소량 참여 KP 보너스 (유저 배율 반영, 소량 8~25 KP)
  const matchSmallKp = Math.max(5, Math.round((won ? 16 : 10) * multInfo.mul));
  let totalKpGained = _bpAwardSmallKp(matchSmallKp, me.aircraft);

  // 새로 도달한 티어 보상 자동 수령
  const newlyUnlocked = [];
  for (const rw of BP_TIERS) {
    if (rw.tier <= newTier && !BP_STATE.claimedTiers[rw.tier]) {
      BP_STATE.claimedTiers[rw.tier] = true;
      if (rw.type === 'kp') {
        totalKpGained += _bpAwardSmallKp(rw.amount, me.aircraft);
      }
      newlyUnlocked.push(rw);
    }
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
    totalKpGained,
    won,
    isMvp,
    progress: bpGetTierProgress(),
  };
}

function bpResetProgress() {
  BP_STATE = _makeInitialBpState();
  bpSave();
}

// 개발자 테스트용 숨겨진 12자리 코드 검증 및 즉시 티어 30(최대) 달성 (사용자 로컬 저장소 영구 반영)
function _bpHashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function bpRedeemHiddenCode(rawCode) {
  const norm = String(rawCode || '').trim().toUpperCase().replace(/[\s-]/g, '');
  if (norm.length !== 12 || _bpHashCode(norm) !== 3544812238) {
    return { ok: false, reason: '유효하지 않은 코드입니다.' };
  }
  const maxXp = BP_SEASON.maxTier * BP_SEASON.xpPerTier;
  const prevTier = bpGetCurrentTier();
  BP_STATE.xp = Math.max(BP_STATE.xp || 0, maxXp);
  const newTier = bpGetCurrentTier();
  for (const rw of BP_TIERS) {
    if (rw.tier <= newTier) BP_STATE.claimedTiers[rw.tier] = true;
  }
  BP_STATE.devBoosted = true;
  bpSave();
  return { ok: true, prevTier, newTier };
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
    emptyLb: 31200,
    fuelLb: 14200,
    wetN: 274000,
    dryN: 168000,
    burnDry: 6.1,
    abMul: 2.85,
    S: 58.2,
    cd0: 0.0142,
    k: 0.088,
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
    supercruise: true,
    hasIrst: true,
    hasTgp: true,
    tgpName: 'AN/AAQ-33 Sniper XR 타게팅포드',
    hasThrustReverser: true,
    tvc: { g: 7.5, gNeg: 4.5, gYaw: 3.4, drag: 0.045 },
    ammoNames: { aim9: 'AIM-9X', aim120: 'AIM-120D' },
    loadouts: [
      { aim9: 4, aim9Type: 'aim9', aim120: 6, aim120Type: 'aim120', aim7: 0 },
      { aim9: 4, aim9Type: 'qaam', aim120: 4, aim120Type: 'aim120', aim7: 0 },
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
      { aim9: 4, aim9Type: 'qaam', aim120: 6, aim120Type: 'aim120', aim7: 0 },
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
    gunName: 'M61A2 20mm',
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
    ammoNames: { aim9: 'QAAM', aim120: 'Darkfire BVRAAM' },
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

  if (typeof AIRCRAFT_CLASS !== 'undefined') {
    AIRCRAFT_CLASS.f15smtd = 'multirole';
    AIRCRAFT_CLASS.xfa27 = 'multirole';
  }
  if (typeof AIRCRAFT_WING_TYPE !== 'undefined') {
    AIRCRAFT_WING_TYPE.f15smtd = 'canard_delta';
    AIRCRAFT_WING_TYPE.xfa27 = 'variable_sweep';
  }
  if (typeof AIRCRAFT_DATALINK !== 'undefined') {
    AIRCRAFT_DATALINK.f15smtd = { family: 'LINK16', name: 'Link 16 / S/MTD IFPC', tx: true, rx: true, rangeKm: 180 };
    AIRCRAFT_DATALINK.xfa27 = { family: 'MADL', name: 'SCARFACE Tactical Net', tx: true, rx: true, rangeKm: 240 };
  }
  if (typeof AIRCRAFT_RWR !== 'undefined') {
    AIRCRAFT_RWR.f15smtd = AIRCRAFT_RWR.f15ex || AIRCRAFT_RWR.f15;
    AIRCRAFT_RWR.xfa27 = AIRCRAFT_RWR.x02s || AIRCRAFT_RWR.f22;
  }
  if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
    TECH_TREE_AIRCRAFT.f15smtd = {
      key: 'f15smtd',
      nation: 'usa',
      gen: '4.5',
      genIdx: 2,
      col: 2,
      row: 4,
      cost: 0,
      prereq: [],
      bpTierReq: 15,
      role: '배틀패스 T15 · 2D TVC 실험기',
    };
    TECH_TREE_AIRCRAFT.xfa27 = {
      key: 'xfa27',
      nation: 'boss',
      gen: '6',
      genIdx: 4,
      col: 4,
      row: 4,
      cost: 0,
      prereq: [],
      bpTierReq: 30,
      role: '배틀패스 T30 · 가변익 슈퍼기',
    };
  }
  if (typeof PYLON_AIRFRAME_CAP_OVERRIDES !== 'undefined') {
    PYLON_AIRFRAME_CAP_OVERRIDES.f15smtd = { maxPayloadLb: 15000, maxArh: 8, maxIr: 4, maxAamTotal: 10, maxCruise: 2, maxAshm: 4 };
    PYLON_AIRFRAME_CAP_OVERRIDES.xfa27 = { maxPayloadLb: 15500, maxArh: 10, maxIr: 6, maxAamTotal: 14, maxCruise: 2, maxAshm: 4 };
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
  }
  if (typeof GUN_MUZZLE_MOUNTS !== 'undefined') {
    GUN_MUZZLE_MOUNTS.f15smtd = { xOff: 1.05, yOff: 0.14 };
    GUN_MUZZLE_MOUNTS.xfa27 = { xOff: 0.82, yOff: 0.10 };
  }
  if (typeof WEAPON_MOUNT_PROFILES !== 'undefined') {
    WEAPON_MOUNT_PROFILES.f15smtd = WEAPON_MOUNT_PROFILES.f15ex || WEAPON_MOUNT_PROFILES.f15;
    WEAPON_MOUNT_PROFILES.xfa27 = WEAPON_MOUNT_PROFILES.x02s || WEAPON_MOUNT_PROFILES.f22;
  }
  if (typeof AC_FLAVOR !== 'undefined') {
    AC_FLAVOR.f15smtd = [
      '단거리 이착륙(STOL)과 초고기동 실증을 위해 F-15B 동체에 대형 전방 카나드와 2차원 추력편향 노즐을 결합한 기술 실증 전투기.',
      '디지털 비행·추진 통합 제어 체계가 전방 카나드와 추력편향 노즐을 실시간으로 협조시켜 저속 고받음각 영역에서도 기수를 예리하게 제어한다.',
      '노즐의 역추력 제동 기능으로 짧은 활주로에서도 단거리 착륙이 가능하며, 강력한 쌍발 추중비를 바탕으로 근접 선회전에서 압도적인 에너지 회복력을 발휘한다.',
      '후기 개량 시험을 통해 다축 추력편향과 능동 비행 제어 기술까지 입증하며 차세대 초고기동 전투기 설계의 토대를 마련했다.',
      '개발 목적을 그대로 담아 「S/MTD(단거리 이착륙 및 조종기술 시험기)」라는 애칭으로 불린다.',
    ];
    AC_FLAVOR.xfa27 = [
      '스카페이스 편대의 결전 운용을 목표로 가변후퇴익과 전방 카나드, 저피탐 차인 동체를 결합해 극비리에 개발한 6세대 함재 슈퍼플레인.',
      '고속 침투 시에는 가변 주익을 날렵하게 후퇴시켜 공기저항을 줄이고, 근접 선회전에서는 주익을 전방으로 펼쳐 경이로운 선회율과 저속 기동성을 발휘한다.',
      '동체 내부 무장창에 통합된 4연장 고속 발사 미사일 체계와 다표적 동시 교전 레이더가 공중 우세와 함대 타격을 모두 단숨에 제압한다.',
      '전방향 추력편향 노즐과 초고강도 복합재 기골이 맞물려 극한의 고기동과 항공모함 이착함 작전을 동시에 소화한다.',
      '전설적인 편대의 문장과 불사조의 상징을 이어받아 「스카페이스(상처 난 불사조)」라는 애칭으로 불린다.',
    ];
  }
})();

