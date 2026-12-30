// main.js - 입력/루프/경보음 (미션 1~5 + M6 자유비행·커스텀 아레나 모드 + A-10C LANTIRN 타게팅포드 완벽 지원)
if (typeof ARENA_OPTIONS === 'undefined' && typeof window.ARENA_OPTIONS === 'undefined') {
  window.ARENA_OPTIONS = {
    modes: [
      { key: 'FREE', name: '자유 비행 (FREE)' },
      { key: 'DUEL', name: '1:1 결투 (DUEL)' },
      { key: 'SQUAD', name: '편대 교전 (SQUAD)' },
      { key: 'WAVE', name: '무한 웨이브 (WAVE)' },
    ],
    enemies: [
      { key: 'NONE', name: '없음 (비행/폭격 연습)' },
      { key: '16', name: 'F-16C Fighting Falcon' },
      { key: '15', name: 'F-15E Strike Eagle' },
      { key: '18', name: 'F/A-18E Super Hornet' },
      { key: 'MIX', name: '혼성 편대 (F-16/15/18)' },
      { key: 'su35', name: 'Su-35S [ACE: DRAGONFLY 1]' },
      { key: 'f22', name: 'F-22A [ACE: COMMISSAR]' },
      { key: 'su57', name: 'Su-57 [ACE: GHOST 1]' },
      { key: 'x40', name: 'X-40 [ACE: NIGHTMARE 1]' },
      { key: 'ACES', name: '3대 보스 에이스 동시 출격!' },
      { key: 'BOMBER', name: '폭격기 + 호위기 편대' },
    ],
    counts: [1, 2, 4, 6, 8],
    starts: [
      { key: 'MERGE', name: '공중 3km (즉시 도그파이트)', dist: 3000, air: true },
      { key: 'WVR',   name: '공중 12km (단거리 교전)',    dist: 12000, air: true },
      { key: 'BVR',   name: '공중 35km (표준 BVR)',       dist: 35000, air: true },
      { key: 'LGBVR', name: '공중 65km (장거리 BVR)',     dist: 65000, air: true },
      { key: 'RWY',   name: '활주로 지상 이륙 시작',       dist: 40000, air: false },
    ],
    alts: [1500, 4000, 8000],
    terrains: [
      { key: 'RING', name: '기지·산악 (표준)' },
      { key: 'SEA',  name: '해상 평지 (바다)' },
      { key: 'CANYON', name: '협곡 지형 (M5)' },
      { key: 'BLACK', name: '블랙마운틴 (M4.5)' },
    ],
    surfaces: [
      { key: 'NONE',  name: '없음' },
      { key: 'SAM',   name: 'SAM+AAG 방공진지 3곳' },
      { key: 'FLEET', name: '적 기동함대 6척 (방공가동)' },
      { key: 'DUMMY', name: '비무장 연습 표적군' },
    ],
    wingmen: [0, 1, 2, 3],
    loMissions: [
      { m: 1, name: '공대공(M1)' },
      { m: 2, name: '공대지(M2)' },
      { m: 4, name: '대함(M4)' },
      { m: 6, name: '다목적(M6)' },
    ],
  };
}

const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
const qs = new URLSearchParams(location.search);
const view = { w: 1280, h: 720, mode: 'chase', paused: false, zoom: 1, look: false, lookYaw: 0, lookPitch: 0, map: false, mapZoom: 1, mapCenter: null };
let briefing = true;

// 인트로(작전 브리핑) 및 아웃트로(디브리핑 에필로그) 스토리 상태
const story = { active: false, kind: 'intro', lines: [], idx: 0, lineT: 0, t: 0, auto: true, hits: [] };

function startStory(kind, W) {
  if (kind !== 'sp_prologue' && kind !== 'm5_dual_epilogue' && W && W.mission === 11) { story.active = false; return false; }
  const lines = kind === 'sp_prologue'
    ? (typeof getSpPrologueLines === 'function' ? getSpPrologueLines(W) : [])
    : kind === 'm5_dual_epilogue'
      ? (typeof getM5DualEpilogueLines === 'function' ? getM5DualEpilogueLines(W) : [])
      : kind === 'm55_bridge'
        ? (typeof getMission55BridgeLines === 'function' ? getMission55BridgeLines(W) : [])
        : kind === 'outro'
          ? getMissionOutroLines(W)
          : getMissionIntroLines(W ? W.mission : sel.mission, W);
  if (!lines || !lines.length) {
    story.active = false;
    return false;
  }
  story.active = true;
  story.kind = kind;
  story.lines = lines;
  story.idx = 0;
  story.lineT = 0;
  story.t = 0;
  story.hits = [];
  beep(kind === 'outro' ? 660 : 540, 0.08, 0.03);
  return true;
}

function advanceStory() {
  if (!story.active) return;
  const cur = story.lines[story.idx];
  const isTitleCard = !!(cur && (cur.isFinalTitle || cur.speaker === '타이틀' || /^게임 타이틀/.test(cur.speaker)));
  const fullLen = cur ? cur.text.length : 0;
  const shownLen = Math.floor(story.lineT * 45);
  if (!isTitleCard && shownLen < fullLen) {
    story.lineT = fullLen / 45 + 0.1;
    return;
  }
  if (story.idx < story.lines.length - 1) {
    story.idx++;
    story.lineT = 0;
    beep(620, 0.04, 0.025);
  } else {
    finishStory();
  }
}

function finishStory() {
  const wasKind = story.kind;
  story.active = false;
  if (wasKind === 'sp_prologue') {
    if (typeof markSpIntroSeen === 'function') markSpIntroSeen();
    briefing = true;
  } else if (wasKind === 'm5_dual_epilogue') {
    briefing = true;
  } else if (wasKind === 'intro' || wasKind === 'm55_bridge') {
    briefing = false;
  } else if (wasKind === 'outro' && W) {
    W.outroDone = true;
  }
}

function toggleSpCampaignMode(forceReplayPrologue) {
  if (typeof isBaseCampaignAllCleared === 'function' && !isBaseCampaignAllCleared()) {
    beep(240, 0.08, 0.03);
    return;
  }
  sel.m5DropOpen = false;
  if (forceReplayPrologue) {
    sel.spMode = true;
    sel.mission = 7;
    sel.ai = 0; sel.lo = Array(64).fill(0); sel.hoverWpn = null;
    startStory('sp_prologue', W);
    return;
  }
  sel.spMode = !sel.spMode;
  sel.mission = sel.spMode ? 7 : 1;
  sel.ai = 0; sel.lo = Array(64).fill(0); sel.hoverWpn = null;
  beep(sel.spMode ? 740 : 560, 0.06, 0.035);
  if (sel.spMode && typeof SP_INTRO_SEEN !== 'undefined' && !SP_INTRO_SEEN) {
    startStory('sp_prologue', W);
  }
}

loadMastery(); loadUnlocks(); loadAcMastery();
if (typeof loadMissionClears === 'function') loadMissionClears();
if (typeof loadTutorialsSeen === 'function') loadTutorialsSeen();
if (typeof loadTechTree === 'function') loadTechTree();
if (typeof loadWingmanSlots === 'function') loadWingmanSlots();
if (qs.get('unlock') === 'all') {
  for (const k in UNLOCKS) UNLOCKS[k] = true;
  if (typeof MISSION_CLEARS !== 'undefined') {
    for (const k in MISSION_CLEARS) MISSION_CLEARS[k] = true;
  }
  if (typeof techTreeUnlockAll === 'function') techTreeUnlockAll(false);
}
if (qs.get('unlock') === 'all') masteryAll();
if (qs.get('unlock') === 'all') acMasteryAll();

const initM = +qs.get('mission');
const initDiff = (qs.get('diff') || 'normal').toLowerCase();
const sel = {
  ai: 0,
  lo: Array(64).fill(0),
  acUp: Array(64).fill(false),
  dropTank: Array(64).fill(false),
  pylonModal: null,
  m5DropOpen: false,
  cheatBanner: null,
  t: 0,
  hits: [],
  wpnHits: [],
  trainingMenu: false,
  trainingHits: [],
  inspect: false,
  inspectEnemy: false,
  enemyIdx: 0,
  hoverWpn: null,
  inspectYaw: null,
  inspectPitch: 0.35,
  inspectZoom: 1.0,
  demo: { mode: 'off', gear: false, brake: false, sweep: false, vtol: false, tvc: false, reverser: false, x02fold: false },
  flavorScrollY: 0,
  flavorScrollMax: 0,
  flavorBox: null,
  _flavorAcKey: null,
  wpnScrollY: 0,
  wpnScrollMax: 0,
  wpnDescBox: null,
  _wpnDescKey: null,
  draggingModel: false,
  spMode: typeof isSpMission === 'function' && isSpMission(initM) && (typeof isBaseCampaignAllCleared !== 'function' || isBaseCampaignAllCleared()),
  mission: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].includes(initM) ? initM : 1,
  diff: (typeof DIFF_ORDER !== 'undefined' ? DIFF_ORDER : ['easy', 'normal', 'hard', 'ace', 'apex', 'omega']).includes(initDiff) ? initDiff : 'normal',
  arena: {
    modeIdx: 1,
    enemyIdx: 5,
    countIdx: 0,
    startIdx: 1,
    altIdx: 1,
    terrainIdx: 0,
    surfaceIdx: 0,
    wingmenIdx: 0,
    loMission: 1,
    infAmmo: false,
    god: false,
  }
};

// ---------- 아레나 / 프리플라이트 스폰 및 웨이브 제어 ----------
function spawnArenaAce(W, aceKey, pos, fwd) {
  const A = ACES[aceKey] || ACES.su57;
  const e = mkEscort('16', pos, 0, fwd);
  e.ace = aceKey; e.code = A.code; e.callsign = A.callsign;
  e.hfwd = fwd; e.hside = [-fwd[2], 0, fwd[0]]; e.hunt = true;
  e.hp = e.hpMax = A.hp; e.gLimit = A.gLimit; e.gMax = Math.min(A.aiG, A.gLimit);
  e.radarImmune = !!A.radarImmune; e.stealthLock = A.stealthLock || 0; e.dircm = (aceKey === 'su57');
  Object.assign(e.st, ACE_STORES);
  if (aceKey === 'adfx02' && typeof MISSION13 !== 'undefined') {
    e.isAdfx02 = true;
    e.adfxPhase = 1;
    e.hp = e.hpMax = MISSION13.bossHp;
    e.tls = { state: 'IDLE', timer: 0, cd: 2.0, aimDir: fwd.slice(), sweepSeed: 0 };
    e.mpbmCd = 3.0;
    e.joustState = 'CHARGE';
    e.joustTimer = 0;
  }
  if (aceKey === 'x40' && typeof MISSION55 !== 'undefined') {
    e.isX40 = true; e.hasRailgun = true;
    e.rg = { state: 'IDLE', timer: 0, burstLeft: 0, burstT: 0, cd: 8.0, aimDir: fwd.slice() };
    e.st = { aim120: 0, aim7: 0, aim9: MISSION55.aim9Max, gun: 9999, cm: 45 };
  }
  W.escorts.push(e);
  return e;
}

function spawnArenaEntities(W, waveNum) {
  const P = W.player;
  const ar = W.arenaCfg || sel.arena;
  const mObj = ARENA_OPTIONS.modes[ar.modeIdx || 0];
  const eObj = ARENA_OPTIONS.enemies[ar.enemyIdx || 0];
  const stObj = ARENA_OPTIONS.starts[ar.startIdx || 0];
  const srfObj = ARENA_OPTIONS.surfaces[ar.surfaceIdx || 0];
  const wv = waveNum || 1;

  W.bombers = [];
  W.escorts = [];
  W.ground = [];
  W.silo = null;

  const hf = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
  const hr = [hf[2], 0, -hf[0]];
  const back = V.mul(hf, -1);
  const dist = stObj.dist || 12000;
  const baseAlt = Math.max(P.pos[1], 2000);

  let eKey = eObj.key;
  let cnt = mObj.key === 'DUEL' ? 1 : ARENA_OPTIONS.counts[ar.countIdx || 0];
  if (mObj.key === 'WAVE') {
    if (eKey === 'NONE') eKey = 'MIX';
    cnt = Math.min(8, cnt + (wv - 1));
  }

  if (eKey !== 'NONE') {
    if (eKey === 'ACES') {
      const aceList = ['su35', 'f22', 'su57'];
      aceList.forEach((ak, idx) => {
        const pos = V.madd(V.madd(P.pos, hf, dist), hr, (idx - 1) * 1400);
        pos[1] = Math.max(baseAlt + (idx - 1) * 200, terrainH(pos[0], pos[2]) + 900);
        spawnArenaAce(W, ak, pos, back);
      });
    } else if (['su35', 'f22', 'su57', 'x40', 'adfx02'].includes(eKey)) {
      for (let i = 0; i < cnt; i++) {
        const pos = V.madd(V.madd(P.pos, hf, dist + Math.floor(i / 2) * 1500), hr, (i - (cnt - 1) / 2) * 1200);
        pos[1] = Math.max(baseAlt + (i % 2) * 250, terrainH(pos[0], pos[2]) + 900);
        spawnArenaAce(W, eKey, pos, back);
      }
    } else if (eKey === 'BOMBER') {
      for (let i = 0; i < cnt; i++) {
        const pos = V.madd(V.madd(P.pos, hf, dist + (i % 2) * 600), hr, (i - (cnt - 1) / 2) * 600);
        pos[1] = Math.max(4500, terrainH(pos[0], pos[2]) + 1500);
        const b = mkBomber(pos, back, null, W);
        b.hfwd = back; b.hside = hr; b.hpMax = b.hp; b.form = { fo: 0, so: (i - (cnt - 1) / 2) * 600 };
        W.bombers.push(b);
      }
      const escCnt = Math.max(2, Math.ceil(cnt / 2));
      for (let i = 0; i < escCnt; i++) {
        const pos = V.madd(V.madd(P.pos, hf, dist - 2000), hr, (i - (escCnt - 1) / 2) * 1500);
        pos[1] = Math.max(5000, terrainH(pos[0], pos[2]) + 1800);
        const rCode = typeof resolveEnemyCodeForWorld === 'function' ? resolveEnemyCodeForWorld(W, '16', { slotIdx: i, waveKey: 'arena_bm_w' + wv }) : '16';
        const e = mkEscort(rCode, pos, i % 2 ? 1 : -1, back);
        e.hfwd = back; e.hside = hr; e.hunt = true; e.hpMax = e.hp;
        if (i === 0) { e.isFlightLead = true; e.callsign = ((ENEMY_TYPES[rCode] && ENEMY_TYPES[rCode].name) || rCode) + ' [LEAD]'; }
        W.escorts.push(e);
      }
    } else {
      const mixPool = ['16', '15', '18', '27', '34'];
      for (let i = 0; i < cnt; i++) {
        const baseCode = eKey === 'MIX' ? mixPool[i % mixPool.length] : eKey;
        const code = (eKey === 'MIX' && typeof resolveEnemyCodeForWorld === 'function')
          ? resolveEnemyCodeForWorld(W, baseCode, { slotIdx: i, waveKey: 'arena_w' + wv })
          : baseCode;
        const pos = V.madd(V.madd(P.pos, hf, dist + Math.floor(i / 4) * 2500), hr, ((i % 4) - Math.min(3, cnt - 1) / 2) * 1400);
        pos[1] = Math.max(baseAlt + rsym(300), terrainH(pos[0], pos[2]) + 800);
        const e = mkEscort(code, pos, i % 2 ? 1 : -1, back);
        e.hfwd = back; e.hside = hr; e.hunt = true; e.m3tgt = true; e.hpMax = e.hp;
        if (code !== '16' && ENEMY_TYPES[code]) e.gMax = ENEMY_TYPES[code].g;
        if (i === 0) { e.isFlightLead = true; e.callsign = ((ENEMY_TYPES[code] && ENEMY_TYPES[code].name) || code) + ' [LEAD]'; }
        W.escorts.push(e);
      }
      if (mObj.key === 'WAVE' && wv % 3 === 0) {
        const bossKey = ['su35', 'f22', 'su57'][(Math.floor(wv / 3) - 1) % 3];
        const bPos = V.madd(P.pos, hf, dist + 3000);
        bPos[1] = Math.max(baseAlt + 500, terrainH(bPos[0], bPos[2]) + 1200);
        spawnArenaAce(W, bossKey, bPos, back);
      }
    }
  }

  // 지상 / 해상 표적 스폰
  if (srfObj.key === 'SAM') {
    const sDist = Math.max(18000, dist);
    for (let k = -1; k <= 1; k++) {
      const gz = P.pos[2] + hf[2] * sDist + hr[2] * (k * 4500);
      const gx = P.pos[0] + hf[0] * sDist + hr[0] * (k * 4500);
      const sam = mkGround('sam', gx, gz, { cluster: k + 1, state: 'IDLE', lockT: 0, stock: SAM.stock * 2, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0 });
      const a1 = mkGround('aag', gx + 25, gz + 20, { cluster: k + 1, burstT: 0, pauseT: 0.4, gunAcc: 0 });
      const a2 = mkGround('aag', gx - 25, gz - 20, { cluster: k + 1, burstT: 0, pauseT: 0.8, gunAcc: 0 });
      W.ground.push(sam, a1, a2);
    }
  } else if (srfObj.key === 'FLEET') {
    const fDist = Math.max(28000, dist);
    const fc = [P.pos[0] + hf[0] * fDist, 0, P.pos[2] + hf[2] * fDist];
    W.fleetAlert = true;
    for (const s of MISSION3_FLEET.ships) {
      const spec = SHIPS[s.type];
      const korName = s.type === 'ddg' ? '캅카스급 구축함' : s.type === 'cg' ? '스푸트니크급 방공순양함' : 'ESF 기함 항공모함';
      W.ground.push({
        id: ++_id, kind: 'ship', shipType: s.type, name: korName,
        side: 1, alive: true, hp: spec.hp, hpMax: spec.hp, radius: spec.radius,
        pos: [fc[0] + s.dx, 0, fc[2] + s.dz], vel: [0, 0, 0],
        state: 'IDLE', lockT: 0, reloadT: 1.5, stock: spec.samStock,
        samBurstLeft: 0, samBurstT: 0, samBurstTgt: null,
        essmState: 'IDLE', essmLockT: 0, essmReloadT: 1.0, essmStock: spec.essmStock || 0,
        essmBurstLeft: 0, essmBurstT: 0, essmBurstTgt: null, essmTgt: null,
        ciwsMounts: spec.ciwsMounts || 1, ciwsAmmo: spec.ciwsAmmo, burstT: 0, coolT: 0, gunAcc: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0
      });
    }
  } else if (srfObj.key === 'DUMMY') {
    const dDist = Math.max(12000, Math.min(dist, 22000));
    const cx = P.pos[0] + hf[0] * dDist, cz = P.pos[2] + hf[2] * dDist;
    const silo = mkGround('silo', cx, cz, { name: '연습용 강화 사일로' });
    W.ground.push(silo); W.silo = silo;
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      const dTarget = mkGround('silo', cx + k * 80, cz, { name: `표적 #${k + 3}`, hp: 350, hpMax: 350, radius: 16 });
      W.ground.push(dTarget);
    }
  }
}

function getActiveCustomLoadoutFor(acKey, effMs) {
  if (typeof AIRCRAFT === 'undefined' || typeof getPylonSchema !== 'function' || typeof getCustomPylonState !== 'function' || typeof compilePylonLoadout !== 'function') return null;
  const ac = AIRCRAFT[acKey];
  if (!ac) return null;
  const schema = getPylonSchema(ac, effMs);
  if (!schema || schema.lockedAll) return null;
  const saved = getCustomPylonState(ac.key, effMs);
  if (!saved || !saved.active || !saved.selections) return null;
  return compilePylonLoadout(ac, saved.selections, effMs);
}

function getCurrentHangarAcAndMission() {
  const isArena = sel.mission === 11;
  const effMs = isArena ? (sel.arena.loMission || 1) : sel.mission;
  const order = selAcOrder(isArena ? 1 : sel.mission);
  const idx = clamp(sel.ai || 0, 0, Math.max(0, order.length - 1));
  const baseKey = order[idx];
  const acKey = effectiveAcKey(baseKey, baseKey === 'f35c' ? !!sel.acUp[idx] : sel.acUp[idx]);
  return { ac: AIRCRAFT[acKey] || AIRCRAFT.f16, acKey, effMs, idx };
}

function openPylonEditor() {
  if (typeof getPylonSchema !== 'function' || typeof presetToPylonConfig !== 'function') return;
  const { ac, effMs, idx } = getCurrentHangarAcAndMission();
  const schema = getPylonSchema(ac, effMs);
  if (!schema || schema.lockedAll) {
    beep(240, 0.08, 0.035);
    return;
  }
  const saved = typeof getCustomPylonState === 'function' ? getCustomPylonState(ac.key, effMs) : null;
  let selections;
  const savedValid = !!(saved && saved.selections && schema.stations.some((st) => {
    const v = saved.selections[st.id];
    return v && v !== 'empty' && st.options.some((o) => o.key === v);
  }));
  if (saved && saved.selections && savedValid) {
    selections = {};
    for (const st of schema.stations) {
      const v = saved.selections[st.id];
      selections[st.id] = (v && st.options.some((o) => o.key === v)) ? v : (st.options[0] ? st.options[0].key : 'empty');
    }
  } else {
    const list = loadoutsOf(ac, effMs);
    const curL = list[clamp(sel.lo[idx] || 0, 0, Math.max(0, list.length - 1))] || list[0];
    const dtOn = !!(sel.dropTank && sel.dropTank[idx]);
    selections = presetToPylonConfig(ac, curL, effMs, dtOn);
  }
  let capNotice = '';
  if (typeof sanitizePylonSelections === 'function') {
    const san = sanitizePylonSelections(ac, selections, effMs, schema);
    selections = san.selections;
    if (san.changed && san.clampedStations && san.clampedStations.length) {
      capNotice = `기체 상한 초과 구성을 자동 보정했습니다 (${san.clampedStations.join(', ')})`;
    }
  }
  sel.inspect = false;
  sel.trainingMenu = false;
  sel.hoverWpn = null;
  sel.pylonModal = {
    open: true,
    acKey: ac.key,
    effMs,
    stationIdx: 0,
    selections,
    capNotice,
    mutexNotice: '',
  };
  beep(740, 0.06, 0.035);
}

function closePylonEditor(apply) {
  const modal = sel.pylonModal;
  if (!modal) return;
  if (apply && typeof setCustomPylonState === 'function') {
    let finalSel = modal.selections || {};
    if (typeof sanitizePylonSelections === 'function') {
      const acM = AIRCRAFT[modal.acKey] || AIRCRAFT.f16;
      finalSel = sanitizePylonSelections(acM, finalSel, modal.effMs).selections;
    }
    setCustomPylonState(modal.acKey, modal.effMs, finalSel, true);
    beep(880, 0.07, 0.04);
  } else {
    beep(460, 0.05, 0.03);
  }
  sel.pylonModal = null;
}

function deactivateCustomPylons(acKey, effMs) {
  if (typeof getCustomPylonState !== 'function' || typeof setCustomPylonState !== 'function') return;
  const saved = getCustomPylonState(acKey, effMs);
  if (saved && saved.active) {
    setCustomPylonState(acKey, effMs, saved.selections || {}, false);
  }
}

function cycleSp2Phase2Preset(acKey, dir) {
  if (typeof getMission7Loadouts !== 'function' || typeof getSp2Phase2PresetIdx !== 'function' || typeof setSp2Phase2PresetIdx !== 'function') return;
  const ac = AIRCRAFT[acKey];
  if (!ac) return;
  const list = getMission7Loadouts(ac, true);
  if (!list || !list.length) return;
  const cur = getSp2Phase2PresetIdx(ac.key);
  const next = (cur + dir + list.length) % list.length;
  setSp2Phase2PresetIdx(ac.key, next);
  beep(640, 0.04, 0.03);
}

function makeArenaWorld() {
  const ar = sel.arena;
  const effLoMission = ar.loMission || 1;
  const order = selAcOrder(1);
  const idx = clamp(sel.ai || 0, 0, order.length - 1);
  const baseKey = order[idx];
  const acKey = effectiveAcKey(baseKey, baseKey === 'f35c' ? !!sel.acUp[idx] : sel.acUp[idx]);
  const stObj = ARENA_OPTIONS.starts[ar.startIdx || 0];
  const altVal = ARENA_OPTIONS.alts[ar.altIdx || 0];
  const terObj = ARENA_OPTIONS.terrains[ar.terrainIdx || 0];
  const mObj = ARENA_OPTIONS.modes[ar.modeIdx || 0];
  const wmCnt = ARENA_OPTIONS.wingmen[ar.wingmenIdx || 0];

  const customL = getActiveCustomLoadoutFor(acKey, effLoMission);
  const w = newWorld({
    air: stObj.air,
    god: !!ar.god || qs.has('god'), test: qs.has('test'),
    aircraft: acKey,
    loadout: sel.lo[idx] || 0,
    dropTank: customL ? false : !!(sel.dropTank && sel.dropTank[idx]),
    customLoadout: customL,
    mission: effLoMission,
    difficulty: sel.diff,
  });

  MISSION3_ACTIVE = terObj.key === 'SEA';
  MISSION4_ACTIVE = terObj.key === 'CANYON';
  MISSION45_ACTIVE = terObj.key === 'BLACK';

  w.mission = 11;
  w.isArena = true;
  w.arenaCfg = JSON.parse(JSON.stringify(ar));
  w.arenaMode = mObj.key;
  w.arenaModeName = mObj.name;
  w.arenaWave = 1;
  w.arenaInfAmmo = !!ar.infAmmo;
  w.arenaLoMission = effLoMission;
  w.phase = stObj.air ? 'COMBAT' : 'TAKEOFF';
  w.over = null;
  w.allies = []; w.sams = []; w.missiles = []; w.bullets = []; w.decoys = [];

  const P = w.player;
  if (stObj.air) {
    const startZ = terObj.key === 'CANYON' ? MISSION4.entryDist : 0;
    const startX = terObj.key === 'CANYON' ? canyonCenterX(startZ) : 0;
    const gH = terrainH(startX, startZ);
    if (P.ac && P.ac.isRecon && typeof getReconSpawnProfile === 'function') {
      const rp = getReconSpawnProfile(P.ac);
      P.pos = [startX, rp.altM, startZ];
      P.vel = [0, 0, rp.spd];
      P.thr = rp.thr;
    } else {
      P.pos = [startX, gH + altVal, startZ];
      P.vel = [0, 0, P.ac.noAb ? 175 : 240];
      P.thr = 0.85;
    }
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    P.onGround = false; P.gear = false;
  } else {
    MISSION3_ACTIVE = false; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.pos = [0, P.ac.gearH, AIRPORT.rwStartZ];
    P.vel = [0, 0, 0.01]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    P.onGround = true; P.gear = true; P.thr = 0;
  }

  w.wingmen = [];
  if (wmCnt > 0) {
    spawnWingmen(w, stObj.air, wmCnt, 'f15');
    w.order = 'VIEW';
  }

  spawnArenaEntities(w, 1);
  call(w, `ARENA — ${mObj.name}`, '#5cf');
  msg(w, `아레나 출격 완료! [F7: 적 리스폰·재보급 / F8: 무한탄약(${w.arenaInfAmmo ? 'ON' : 'OFF'}) / F9: 무적(${w.god ? 'ON' : 'OFF'}) / Backspace: 격납고]`, 7);
  return w;
}

function resupplyArenaPlayer(W) {
  const P = W.player;
  if (!P || !P.alive) return;
  const effMs = W.arenaLoMission || 1;
  const list = loadoutsOf(P.ac, effMs);
  const L = P.customLoadout || list[clamp(P.loadoutIdx || 0, 0, list.length - 1)];
  P.st = loadoutStores(P.ac, L);
  P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
  if (L._pylonMeta) {
    P.pylonItems = (L._pylonMeta.pylonItems || []).map((it) => Object.assign({}, it));
    P.variantAmmo = L._pylonMeta.variantAmmo ? JSON.parse(JSON.stringify(L._pylonMeta.variantAmmo)) : null;
    P.dropTankCount = L._pylonMeta.dropTankCount || 0;
    P.hasDropTank = P.dropTankCount > 0;
    P.extFuelMax = L._pylonMeta.extFuelMax || 0;
    P.extFuel = P.extFuelMax;
    if (typeof recalcPlayerPylonState === 'function') recalcPlayerPylonState(P);
  }
  P.fuel = P.ac.fuelLb;
  P.regenT = -1; P.gunHeat = 0; P.gunOverheated = false; P.gunLockT = 0; P._fuelMsg = 0;
  P.dircmReady = null; P.jamReady = null; P.cmReady = null;
  if (P.hasRailgun && typeof refillRailgunMagazine === 'function') refillRailgunMagazine(P);
  if (P.belly) P.belly.cd = 0;
}

const _origStepMission = typeof stepMission === 'function' ? stepMission : null;
window.stepMission = stepMission = function(W, dt) {
  if (W.mission !== 11) {
    if (_origStepMission) return _origStepMission(W, dt);
    return;
  }
  const P = W.player;
  if (W.phase === 'TAKEOFF' && !P.onGround && P.pos[1] - terrainH(P.pos[0], P.pos[2]) > 80) {
    W.phase = 'COMBAT';
  }
  if (W.arenaInfAmmo && P && P.alive) {
    const effMs = W.arenaLoMission || 1;
    const list = loadoutsOf(P.ac, effMs);
    const L = P.customLoadout || list[clamp(P.loadoutIdx || 0, 0, list.length - 1)];
    const full = loadoutStores(P.ac, L);
    for (const k in full) {
      if ((P.st[k] || 0) < full[k]) P.st[k] = full[k];
    }
    if (L._pylonMeta) {
      if (L._pylonMeta.variantAmmo && P.variantAmmo) {
        for (const cat of Object.keys(L._pylonMeta.variantAmmo)) {
          P.variantAmmo[cat] = Object.assign({}, L._pylonMeta.variantAmmo[cat]);
        }
      }
      if (P.pylonItems && L._pylonMeta.pylonItems) {
        for (let pi = 0; pi < P.pylonItems.length && pi < L._pylonMeta.pylonItems.length; pi++) {
          P.pylonItems[pi].qty = L._pylonMeta.pylonItems[pi].qty;
        }
      }
    }
    if (L.bombArms && (!P.bombArms || P.bombArms.length < L.bombArms.length)) {
      P.bombArms = L.bombArms.slice().sort((a, b) => b - a);
    }
    P.fuel = P.ac.fuelLb;
    P.gunHeat = 0; P.gunOverheated = false; P.gunLockT = 0;
    if (P.cmReady) P.cmReady.fill(0);
    if (P.jamReady) P.jamReady.fill(0);
    if (P.dircmReady) P.dircmReady.fill(0);
  }

  const aliveShips = W.ground.filter((g) => g.alive && g.kind === 'ship');
  for (const s of aliveShips) {
    if (typeof stepShipDefense === 'function') stepShipDefense(W, s, dt);
  }

  const airAlive = W.bombers.filter((b) => b.alive).length + W.escorts.filter((e) => e.alive).length;
  const gndAlive = W.ground.filter((g) => g.alive).length;
  const totalTargets = W.bombers.length + W.escorts.length + W.ground.length;

  if (!W.over && totalTargets > 0 && airAlive === 0 && gndAlive === 0) {
    if (W.arenaMode === 'WAVE') {
      W.arenaWave = (W.arenaWave || 1) + 1;
      resupplyArenaPlayer(W);
      P.hp = P.ac.hp;
      spawnArenaEntities(W, W.arenaWave);
      call(W, `WAVE ${W.arenaWave} INCOMING!`, '#ff5');
      msg(W, `웨이브 클리어! 기체 수리 및 무장 재보급 완료 — WAVE ${W.arenaWave} 적 편대가 접근합니다!`, 5);
    } else if (W.arenaMode === 'DUEL' || W.arenaMode === 'SQUAD') {
      W.phase = 'CLEAR'; W.over = 'CLEAR';
      call(W, 'ARENA VICTORY!', '#7dff8a');
      msg(W, '아레나 표적 전멸! (Enter: 격납고 복귀 / F7: 즉시 다음 라운드 리스폰)', 8);
    }
  }
};

function handleArenaSettingAct(act) {
  const ar = sel.arena;
  const cyc = (idx, len, dir) => (idx + dir + len) % len;
  switch (act) {
    case 'modePrev':  ar.modeIdx = cyc(ar.modeIdx, ARENA_OPTIONS.modes.length, -1); break;
    case 'modeNext':  ar.modeIdx = cyc(ar.modeIdx, ARENA_OPTIONS.modes.length, 1); break;
    case 'enemyPrev': ar.enemyIdx = cyc(ar.enemyIdx, ARENA_OPTIONS.enemies.length, -1); break;
    case 'enemyNext': ar.enemyIdx = cyc(ar.enemyIdx, ARENA_OPTIONS.enemies.length, 1); break;
    case 'cntPrev':   ar.countIdx = cyc(ar.countIdx, ARENA_OPTIONS.counts.length, -1); break;
    case 'cntNext':   ar.countIdx = cyc(ar.countIdx, ARENA_OPTIONS.counts.length, 1); break;
    case 'startPrev': ar.startIdx = cyc(ar.startIdx, ARENA_OPTIONS.starts.length, -1); break;
    case 'startNext': ar.startIdx = cyc(ar.startIdx, ARENA_OPTIONS.starts.length, 1); break;
    case 'altPrev':   ar.altIdx = cyc(ar.altIdx, ARENA_OPTIONS.alts.length, -1); break;
    case 'altNext':   ar.altIdx = cyc(ar.altIdx, ARENA_OPTIONS.alts.length, 1); break;
    case 'terPrev':   ar.terrainIdx = cyc(ar.terrainIdx, ARENA_OPTIONS.terrains.length, -1); break;
    case 'terNext':   ar.terrainIdx = cyc(ar.terrainIdx, ARENA_OPTIONS.terrains.length, 1); break;
    case 'srfPrev':   ar.surfaceIdx = cyc(ar.surfaceIdx, ARENA_OPTIONS.surfaces.length, -1); break;
    case 'srfNext':   ar.surfaceIdx = cyc(ar.surfaceIdx, ARENA_OPTIONS.surfaces.length, 1); break;
    case 'wmPrev':    ar.wingmenIdx = cyc(ar.wingmenIdx, ARENA_OPTIONS.wingmen.length, -1); break;
    case 'wmNext':    ar.wingmenIdx = cyc(ar.wingmenIdx, ARENA_OPTIONS.wingmen.length, 1); break;
    case 'toggleInfAmmo': ar.infAmmo = !ar.infAmmo; break;
    case 'toggleGod':     ar.god = !ar.god; break;
  }
  beep(600, 0.03, 0.025);
}

// main.js의 const mk = (overrideMission) => { ... }; 블록을 아래로 교체하세요.
const mk = (overrideMission) => {
  const m = overrideMission != null ? overrideMission : sel.mission;
  if (m === 11) return makeArenaWorld();
  const isM65 = m === 6.5;
  const isClassified = m === 5.5;
  const isAshfall = m === 5.6;
  const effM = isM65 ? 6 : m;
  const orderList = selAcOrder(effM);
  const reqAc = qs.get('ac');
  // ?mission=6.5 진입 시 해금 여부와 무관하게 무조건 'f22'(F-22A)로 고정 (단, ?ac=... 파라미터로 다른 기체를 명시했을 때만 예외 허용)
  const baseKey = isM65 ? (reqAc && AIRCRAFT[reqAc] ? reqAc : 'f22') : (isClassified ? 'f35c_nuke' : (isAshfall ? 'bm335' : (reqAc && AIRCRAFT[reqAc] ? reqAc : orderList[clamp(sel.ai, 0, orderList.length - 1)])));
  const acKey = isM65 ? baseKey : (isClassified ? 'f35c_nuke' : (isAshfall ? 'bm335' : effectiveAcKey(baseKey, baseKey === 'f35c' ? !!sel.acUp[sel.ai] : sel.acUp[sel.ai])));
  const customL = (isClassified || isAshfall || isM65 || effM === 8) ? null : getActiveCustomLoadoutFor(acKey, effM);
  const w = newWorld({
    air: qs.get('start') === 'air', god: qs.has('god'), test: qs.has('test'),
    aircraft: acKey,
    loadout: (isClassified || isAshfall || isM65) ? 0 : sel.lo[sel.ai],
    dropTank: (isClassified || isAshfall || isM65 || customL) ? false : !!(sel.dropTank && sel.dropTank[sel.ai]),
    customLoadout: customL,
    sp2Phase2Idx: typeof getSp2Phase2PresetIdx === 'function' ? getSp2Phase2PresetIdx(acKey) : 0,
    mission: effM, difficulty: sel.diff,
    spawnAz: qs.has('az') ? +qs.get('az') : null, spawnRange: qs.has('range') ? +qs.get('range') : null,
  });
  if (isM65 && typeof beginMission55Transition === 'function') {
    const P = w.player;
    P.pos = [0, 2200, MISSION4.entryDist - 500];
    P.vel = [0, 0, -250];
    P.f = [0, 0, -1]; P.r = [-1, 0, 0]; P.u = [0, 1, 0];
    if (w.silo) w.silo.alive = false;
    w.ground = [];
    const aaL = loadoutsOf(P.ac, 1)[0];
    P.st = loadoutStores(P.ac, aaL);
    restorePylonStores(P, aaL);
    P.maxAim9 = aaL.aim9;
    P.bombType = null; P.bombArms = []; P.hasSdb = false; P.hasGbu27 = false; P.hasGbu31 = false; P.hasJsow = false; P.hasSpear3 = false; P.hasB61_13 = false;
    P.wsel = 2;
    beginMission55Transition(w, qs.get('ace') || 'su57');
  }
  return w;
};
let W = mk(initM === 5.5 || initM === 4.5 ? 5.5 : initM === 5.6 ? 5.6 : initM === 6.5 ? 6.5 : null);
window.W = W;
window.getWorld = () => W;
// 그래픽 품질 프리셋 (HiDPI 해상도 배율 + 3D 지형 LOD + PIP 경량 지형)
const GFX_PRESETS = {
  low: {
    key: 'low', label: '성능 (LOW · 1.0x)', shortLabel: 'LOW',
    maxDpr: 1.0, nearTerrain: false, nearStep: 75, nearRange: 1400,
    fineStep: 300, fineRange: 5000, coarseStep: 1800, coarseRange: 30000, pipLightTerrain: true,
  },
  balanced: {
    key: 'balanced', label: '균형 (BALANCED · 1.5x)', shortLabel: 'BALANCED',
    maxDpr: 1.5, nearTerrain: true, nearStep: 65, nearRange: 1700,
    fineStep: 250, fineRange: 6000, coarseStep: 1500, coarseRange: 36000, pipLightTerrain: true,
  },
  high: {
    key: 'high', label: '고화질 (HIGH · 2.0x)', shortLabel: 'HIGH',
    maxDpr: 2.0, nearTerrain: true, nearStep: 50, nearRange: 2000,
    fineStep: 250, fineRange: 6500, coarseStep: 1500, coarseRange: 38000, pipLightTerrain: true,
  },
};
window.GFX_PRESETS = GFX_PRESETS;

// 영구 사용자 환경 설정 (마스터 볼륨 · 음소거 · HUD 간소화 밀도 · 음성 경보 · 조종사 G-LOC · 그래픽 품질 · 자동 일시정지)
const USER_SETTINGS_KEY = 'unsungAce_settings_v1';
const USER_SETTINGS = (() => {
  const def = { masterVolume: 0.85, bgmVolume: 0.65, muted: false, bgmMuted: false, hudCompact: false, voiceWarnings: true, glocEnabled: true, graphicsQuality: 'balanced', autoPauseOnBlur: true };
  try {
    const raw = localStorage.getItem(USER_SETTINGS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (typeof p.masterVolume === 'number' && Number.isFinite(p.masterVolume)) def.masterVolume = clamp(p.masterVolume, 0, 1);
      if (typeof p.bgmVolume === 'number' && Number.isFinite(p.bgmVolume)) def.bgmVolume = clamp(p.bgmVolume, 0, 1);
      if (typeof p.muted === 'boolean') def.muted = p.muted;
      if (typeof p.bgmMuted === 'boolean') def.bgmMuted = p.bgmMuted;
      if (typeof p.hudCompact === 'boolean') def.hudCompact = p.hudCompact;
      if (typeof p.voiceWarnings === 'boolean') def.voiceWarnings = p.voiceWarnings;
      if (typeof p.glocEnabled === 'boolean') def.glocEnabled = p.glocEnabled;
      if (typeof p.graphicsQuality === 'string' && GFX_PRESETS[p.graphicsQuality]) def.graphicsQuality = p.graphicsQuality;
      if (typeof p.autoPauseOnBlur === 'boolean') def.autoPauseOnBlur = p.autoPauseOnBlur;
    }
  } catch (_) {}
  return def;
})();
window.USER_SETTINGS = USER_SETTINGS;

function getGfxPreset() {
  const k = (USER_SETTINGS && USER_SETTINGS.graphicsQuality && GFX_PRESETS[USER_SETTINGS.graphicsQuality]) ? USER_SETTINGS.graphicsQuality : 'balanced';
  return GFX_PRESETS[k];
}
window.getGfxPreset = getGfxPreset;

function saveUserSettings() {
  try { localStorage.setItem(USER_SETTINGS_KEY, JSON.stringify(USER_SETTINGS)); } catch (_) {}
}
function setMasterVolume(v) {
  USER_SETTINGS.masterVolume = clamp(Number(v) || 0, 0, 1);
  if (USER_SETTINGS.masterVolume > 0.01 && USER_SETTINGS.muted) USER_SETTINGS.muted = false;
  saveUserSettings();
}
function setBgmVolume(v) {
  USER_SETTINGS.bgmVolume = clamp(Number(v) || 0, 0, 1);
  if (USER_SETTINGS.bgmVolume > 0.01 && USER_SETTINGS.bgmMuted) USER_SETTINGS.bgmMuted = false;
  saveUserSettings();
  if (typeof BGM !== 'undefined' && typeof BGM.updatePreviewVolume === 'function') BGM.updatePreviewVolume();
}
function toggleMute() {
  USER_SETTINGS.muted = !USER_SETTINGS.muted;
  saveUserSettings();
  if (!USER_SETTINGS.muted) beep(660, 0.05, 0.04);
}
function toggleBgmMute() {
  USER_SETTINGS.bgmMuted = !USER_SETTINGS.bgmMuted;
  saveUserSettings();
  if (!USER_SETTINGS.muted) beep(USER_SETTINGS.bgmMuted ? 460 : 700, 0.05, 0.035);
}
window.setBgmVolume = setBgmVolume;
window.toggleBgmMute = toggleBgmMute;
function toggleHudCompact() {
  USER_SETTINGS.hudCompact = !USER_SETTINGS.hudCompact;
  saveUserSettings();
  beep(USER_SETTINGS.hudCompact ? 540 : 720, 0.05, 0.035);
}
function toggleVoiceWarnings() {
  USER_SETTINGS.voiceWarnings = !USER_SETTINGS.voiceWarnings;
  saveUserSettings();
  if (!USER_SETTINGS.voiceWarnings && typeof window !== 'undefined' && window.speechSynthesis) {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }
  beep(USER_SETTINGS.voiceWarnings ? 760 : 480, 0.05, 0.035);
}
function toggleGlocEnabled() {
  USER_SETTINGS.glocEnabled = !USER_SETTINGS.glocEnabled;
  saveUserSettings();
  if (!USER_SETTINGS.glocEnabled && typeof W !== 'undefined' && W && W.player) {
    W.player.gStrain = 0; W.player.negStrain = 0; W.player.gLocT = 0; W.player.gInputMul = 1;
  }
  beep(USER_SETTINGS.glocEnabled ? 720 : 500, 0.05, 0.035);
}
function cycleGraphicsQuality() {
  const order = ['low', 'balanced', 'high'];
  const idx = order.indexOf(USER_SETTINGS.graphicsQuality || 'balanced');
  USER_SETTINGS.graphicsQuality = order[(idx + 1) % order.length];
  saveUserSettings();
  if (typeof resize === 'function') resize();
  const pitch = USER_SETTINGS.graphicsQuality === 'high' ? 800 : USER_SETTINGS.graphicsQuality === 'balanced' ? 660 : 520;
  beep(pitch, 0.05, 0.035);
}
window.cycleGraphicsQuality = cycleGraphicsQuality;

let _desktopFullscreenState = false;
let _lastPostedInFlight = null;

function getDesktopBridge() {
  if (typeof window === 'undefined') return null;
  try {
    if (window.desktopApp && window.desktopApp.isElectron) return window.desktopApp;
    if (window.parent && window.parent !== window && window.parent.desktopApp && window.parent.desktopApp.isElectron) {
      return window.parent.desktopApp;
    }
  } catch (_) {}
  return null;
}

function isAppFullscreen() {
  const bridge = getDesktopBridge();
  if (bridge) return _desktopFullscreenState;
  try {
    if (document.fullscreenElement) return true;
    if (window.parent && window.parent !== window && window.parent.document && window.parent.document.fullscreenElement) {
      return true;
    }
  } catch (_) {}
  return false;
}

function toggleAppFullscreen() {
  const bridge = getDesktopBridge();
  if (bridge && typeof bridge.toggleFullscreen === 'function') {
    bridge.toggleFullscreen().then((res) => {
      _desktopFullscreenState = !!(res && res.isFullscreen);
    }).catch(() => {});
    beep(720, 0.045, 0.035);
    return;
  }
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'unsungAce:toggleFullscreen' }, window.location.origin);
      beep(720, 0.045, 0.035);
      return;
    }
  } catch (_) {}
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  } catch (_) {}
  beep(720, 0.045, 0.035);
}

function quitDesktopApp() {
  const bridge = getDesktopBridge();
  if (bridge && typeof bridge.quit === 'function') {
    bridge.quit();
  }
}

function syncParentUiState() {
  if (typeof window === 'undefined' || !window.parent || window.parent === window) return;
  const replayActive = !!(typeof REPLAY_UI !== 'undefined' && (REPLAY_UI.active || REPLAY_UI.archiveOpen));
  const bgmOpen = typeof isBgmManagerOpen === 'function' && isBgmManagerOpen();
  const ttOpen = typeof isTechTreeOpen === 'function' && isTechTreeOpen();
  const wmOpen = typeof isWingmanModalOpen === 'function' && isWingmanModalOpen();
  const mpOpen = typeof isMultiplayerModalOpen === 'function' && isMultiplayerModalOpen();
  const bpOpen = typeof isBattlePassModalOpen === 'function' && isBattlePassModalOpen();
  const inFlight = !briefing && !view.paused && !(W && W.over) && !story.active && !replayActive && !bgmOpen && !ttOpen && !wmOpen && !mpOpen && !bpOpen;
  if (inFlight !== _lastPostedInFlight) {
    _lastPostedInFlight = inFlight;
    try {
      window.parent.postMessage({ type: 'unsungAce:uiState', inFlight }, window.location.origin);
    } catch (_) {}
  }
}

{
  const bridge = getDesktopBridge();
  if (bridge) {
    if (typeof bridge.getInfo === 'function') {
      bridge.getInfo().then((info) => {
        _desktopFullscreenState = !!(info && info.isFullscreen);
      }).catch(() => {});
    }
    if (typeof bridge.onFullscreenChange === 'function') {
      bridge.onFullscreenChange((fs) => {
        _desktopFullscreenState = !!fs;
      });
    }
  }
}

window.getDesktopBridge = getDesktopBridge;
window.isAppFullscreen = isAppFullscreen;
window.toggleAppFullscreen = toggleAppFullscreen;
window.quitDesktopApp = quitDesktopApp;

const PAUSE_UI = { hits: [], volRect: null, draggingVol: false, bgmVolRect: null, draggingBgmVol: false };
window.PAUSE_UI = PAUSE_UI;

const RWR_AUDIO = {
  timer: 0,
  lastRank: 0,
  newContactCd: 0,
  prevContactKeys: new Set(),
};

const COCKPIT_VCS = {
  lastSpoken: {},
  globalCd: 0,
  breathCd: 0,
  prevDamageLvl: 0,
  prevGloc: false,
  prevCmLow: false,
};

function resetRwrAudio() {
  RWR_AUDIO.timer = 0;
  RWR_AUDIO.lastRank = 0;
  RWR_AUDIO.newContactCd = 0;
  RWR_AUDIO.prevContactKeys.clear();
  COCKPIT_VCS.lastSpoken = {};
  COCKPIT_VCS.globalCd = 0;
  COCKPIT_VCS.breathCd = 0;
  COCKPIT_VCS.prevDamageLvl = 0;
  COCKPIT_VCS.prevGloc = false;
  COCKPIT_VCS.prevCmLow = false;
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }
}

function setWorld(nextW) {
  W = nextW;
  window.W = nextW;
  resetRwrAudio();
  return W;
}
const keys = {}, inp = { pitch: 0, roll: 0, yaw: 0, thr: 0, brake: false, gun: false };
let lastHit = 0, thr = W.player.thr, acc = 0, last = performance.now(), audio = null, beepT = 0;

function resize() {
  const preset = getGfxPreset();
  const rawDpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
  const dpr = clamp(rawDpr, 1, preset.maxDpr || 1.5);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  view.dpr = dpr;
  canvas.width = Math.max(1, Math.round(view.w * dpr));
  canvas.height = Math.max(1, Math.round(view.h * dpr));
  canvas.style.width = view.w + 'px';
  canvas.style.height = view.h + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();
if (initM === 5.5 || initM === 4.5 || initM === 5.6) { briefing = false; startStory('intro', W); }
else if (initM === 6.5) { briefing = false; W.pendingM55Story = false; startStory('m55_bridge', W); }

function getAudioCtx() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    return audio;
  } catch (_) {
    return null;
  }
}

function effectiveAudioGain(baseVol) {
  if (USER_SETTINGS.muted || USER_SETTINGS.masterVolume <= 0.001) return 0;
  return (baseVol || 0.04) * USER_SETTINGS.masterVolume;
}

function beep(f, d, v) {
  const vol = effectiveAudioGain(v || 0.04);
  if (vol <= 0.0002) return;
  try {
    const ctxA = getAudioCtx();
    if (!ctxA) return;
    const now = ctxA.currentTime;
    const dur = Math.max(0.02, d || 0.06);
    const o = ctxA.createOscillator(), g = ctxA.createGain();
    o.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(ctxA.destination);
    o.start(now); o.stop(now + dur + 0.008);
  } catch (e) { /* 오디오 불가 시 무시 */ }
}

// F/A-18E/F AN/ALR-67(V)3 디지털 RWR 및 동구권 SPO-15LM "베료자" 아날로그 RWR 이중 모드 합성음 엔진
function playRwrCue(kind, forceMode) {
  const master = effectiveAudioGain(1.0);
  if (master <= 0.001) return;
  const ctxA = getAudioCtx();
  if (!ctxA) return;
  const t0 = ctxA.currentTime;
  const spo15 = forceMode
    ? (forceMode === 'spo15')
    : (typeof W !== 'undefined' && W && W.player && W.player.ac && typeof isSpo15Active === 'function' && isSpo15Active(W.player.ac));

  const schedTone = (startOff, dur, freqStart, freqEnd, type, peakVol, filterFreq, filterType, filterQ) => {
    const o = ctxA.createOscillator();
    const g = ctxA.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freqStart, t0 + startOff);
    if (freqEnd && freqEnd !== freqStart) {
      o.frequency.exponentialRampToValueAtTime(freqEnd, t0 + startOff + dur);
    }
    const peak = Math.max(0.0002, peakVol * master);
    const att = Math.min(0.006, dur * 0.2);
    g.gain.setValueAtTime(0.0001, t0 + startOff);
    g.gain.linearRampToValueAtTime(peak, t0 + startOff + att);
    g.gain.setValueAtTime(peak, t0 + startOff + Math.max(att, dur - 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + startOff + dur);

    if (filterFreq) {
      const flt = ctxA.createBiquadFilter();
      flt.type = filterType || 'bandpass';
      flt.frequency.setValueAtTime(filterFreq, t0 + startOff);
      flt.Q.setValueAtTime(filterQ || 2.2, t0 + startOff);
      o.connect(flt);
      flt.connect(g);
    } else {
      o.connect(g);
    }
    g.connect(ctxA.destination);
    o.start(t0 + startOff);
    o.stop(t0 + startOff + dur + 0.012);
  };

  try {
    if (spo15) {
      // [동구권 SPO-15LM "베료자" 아날로그 RWR] 거친 단음 부저·고음 단속 비프
      if (kind === 'new_contact') {
        // 탐색 레이더 접촉: 둔탁한 소련제 아날로그 단발 칙-비프 (740Hz + 370Hz 하모닉)
        schedTone(0.00, 0.068, 740, 725, 'square', 0.048, 920, 'bandpass', 2.8);
        schedTone(0.00, 0.068, 370, 365, 'sawtooth', 0.026, 600, 'lowpass', 1.4);
      } else if (kind === 'air_stt') {
        // 전투기 STT 록온: 베료자 특유의 귀에 박히는 단조 고음 거친 연속 부저 (1720Hz + 1734Hz 디튠 맥놀이)
        schedTone(0.00, 0.165, 1720, 1720, 'square', 0.046, 1850, 'bandpass', 2.6);
        schedTone(0.00, 0.165, 1734, 1734, 'sawtooth', 0.026, 1750, 'bandpass', 2.0);
      } else if (kind === 'sam_stt') {
        // 지상/함정 SAM 록온: 낮고 거친 소련 방공경보 아날로그 버즈 (920Hz + 460Hz)
        schedTone(0.00, 0.165, 920, 920, 'sawtooth', 0.052, 1080, 'bandpass', 2.2);
        schedTone(0.00, 0.165, 460, 460, 'square', 0.032, 680, 'lowpass', 1.6);
      } else if (kind === 'msl_radar') {
        // 미사일 발사 경보 (적색 G 점멸 동기): 날카로운 베료자 고속 단음 비프-비프 (2420Hz 단음 연타)
        schedTone(0.000, 0.046, 2420, 2420, 'square', 0.064, 2500, 'bandpass', 2.4);
        schedTone(0.000, 0.046, 2436, 2436, 'triangle', 0.038, 0, null, 1);
        schedTone(0.072, 0.046, 2420, 2420, 'square', 0.064, 2500, 'bandpass', 2.4);
        schedTone(0.072, 0.046, 2436, 2436, 'triangle', 0.038, 0, null, 1);
      } else if (kind === 'msl_ir') {
        schedTone(0.000, 0.036, 2120, 2120, 'square', 0.056, 2250, 'bandpass', 2.4);
        schedTone(0.054, 0.036, 2120, 2120, 'square', 0.056, 2250, 'bandpass', 2.4);
      } else if (kind === 'boss_sweep') {
        schedTone(0.00, 0.145, 760, 2150, 'sawtooth', 0.068, 1600, 'bandpass', 2.0);
        schedTone(0.00, 0.145, 380, 1075, 'square', 0.032, 850, 'lowpass', 1.4);
      } else if (kind === 'ir_lock') {
        // R-73 IR 시커 락온 톤 (동구권 시커 톤)
        schedTone(0.00, 0.062, 1520, 1520, 'sawtooth', 0.036, 1650, 'bandpass', 3.4);
      }
      return;
    }

    // [현대화 디지털 RWR — AN/ALR-67(V)3 / L-150 파스텔]
    if (kind === 'new_contact') {
      // ALR-67 / L-150 신규 발신원 포착: 짧고 단정한 2음 디지털 치프 (455Hz -> 630Hz)
      schedTone(0.00, 0.044, 455, 455, 'triangle', 0.060, 1400, 'lowpass', 1.2);
      schedTone(0.00, 0.044, 455, 455, 'square', 0.022, 1100, 'bandpass', 2.4);
      schedTone(0.05, 0.056, 630, 630, 'triangle', 0.065, 1600, 'lowpass', 1.2);
      schedTone(0.05, 0.056, 630, 630, 'square', 0.024, 1300, 'bandpass', 2.4);
    } else if (kind === 'air_stt') {
      // 적 전투기 STT 락온: 날카롭고 단호한 중고음 듀얼 하모닉 펄스 (860Hz + 1290Hz)
      schedTone(0.00, 0.072, 860, 860, 'square', 0.052, 1350, 'bandpass', 2.6);
      schedTone(0.00, 0.072, 1290, 1290, 'sine', 0.042, 0, null, 1);
    } else if (kind === 'sam_stt') {
      // 지상/함정 SAM STT 락온: 낮고 묵직한 사각파 버즈 펄스 (500Hz + 750Hz)
      schedTone(0.00, 0.092, 500, 500, 'sawtooth', 0.058, 920, 'bandpass', 2.2);
      schedTone(0.00, 0.092, 750, 750, 'square', 0.028, 950, 'bandpass', 2.5);
    } else if (kind === 'msl_radar') {
      // F/A-18E/F / L-150 상징 미사일 발사/액티브 호밍: 고속 교대 2음 "디들-디들(Deedle-Deedle)" 워블
      schedTone(0.000, 0.046, 1180, 1180, 'square', 0.065, 1650, 'bandpass', 2.1);
      schedTone(0.000, 0.046, 1180, 1180, 'triangle', 0.050, 0, null, 1);
      schedTone(0.048, 0.046, 1580, 1580, 'square', 0.070, 1950, 'bandpass', 2.1);
      schedTone(0.048, 0.046, 1580, 1580, 'triangle', 0.052, 0, null, 1);
      schedTone(0.096, 0.040, 1180, 1180, 'square', 0.058, 1650, 'bandpass', 2.1);
    } else if (kind === 'msl_ir') {
      // MAWS 적외선(IR) 미사일 경보: 고음 3연속 급박 스타카토 핑 (플레어 즉각 대응 유도)
      schedTone(0.000, 0.030, 1980, 1980, 'sine', 0.062, 0, null, 1);
      schedTone(0.036, 0.030, 2380, 2380, 'sine', 0.068, 0, null, 1);
      schedTone(0.072, 0.030, 1980, 1980, 'sine', 0.062, 0, null, 1);
    } else if (kind === 'boss_sweep') {
      // 레일건 / TLS 특수 병기 조준: 급상승 FM 스위프 사이렌 (즉각 수직 회피 신호)
      schedTone(0.00, 0.135, 900, 2400, 'sawtooth', 0.072, 1850, 'bandpass', 1.8);
      schedTone(0.00, 0.135, 1350, 3000, 'triangle', 0.036, 0, null, 1);
    } else if (kind === 'ir_lock') {
      // 아군 IR 시커 락온 (AIM-9 / R-73): 적 위협음과 구분되는 날카로운 시커 락 톤
      schedTone(0.00, 0.058, 1620, 1620, 'sawtooth', 0.036, 1750, 'bandpass', 3.4);
    }
  } catch (_) { /* 오디오 불가 시 무시 */ }
}
window.playRwrCue = playRwrCue;

function stepRwrAudio(W, dt) {
  if (!W || !W.player || !W.player.alive || W.over) return;
  RWR_AUDIO.timer = Math.max(0, RWR_AUDIO.timer - dt);
  RWR_AUDIO.newContactCd = Math.max(0, RWR_AUDIO.newContactCd - dt);
  const hasRwr = !(W.player.ac && typeof hasAircraftRwr === 'function' && !hasAircraftRwr(W.player.ac));
  const spo15 = !!(hasRwr && W.player.ac && typeof isSpo15Active === 'function' && isSpo15Active(W.player.ac));

  const rwr = hasRwr ? (W.rwr || []) : [];
  // 신규 레이더 발신원 포착 판정 (RWS/STT 접촉 집합 증가 시 1회성 치프)
  const curKeys = new Set();
  for (let i = 0; i < rwr.length; i++) {
    const r = rwr[i];
    if (r.missile) continue;
    curKeys.add(`${r.code || '?'}_${Math.round((r.brg || 0) * 2)}_${r.mode || 'RWS'}`);
  }
  let hasNewContact = false;
  if (curKeys.size > RWR_AUDIO.prevContactKeys.size) {
    for (const k of curKeys) {
      if (!RWR_AUDIO.prevContactKeys.has(k)) { hasNewContact = true; break; }
    }
  }
  RWR_AUDIO.prevContactKeys = curKeys;

  // 위협 우선순위 1~7 판정
  let rank = 0;
  let cue = null;
  let period = 0.4;

  const radarMissiles = rwr.filter((r) => r.missile && !r.irMissile);
  const irMissiles = rwr.filter((r) => r.missile && r.irMissile);
  const airStt = rwr.some((r) => !r.missile && r.mode === 'STT' && r.code !== 'S');
  const samStt = rwr.some((r) => !r.missile && r.mode === 'STT' && r.code === 'S');

  if (W.railgunWarn || W.tlsWarn || W.subRailWarn) {
    rank = 7; cue = 'boss_sweep'; period = 0.21;
  } else if (radarMissiles.length > 0) {
    rank = 6; cue = 'msl_radar';
    const minD = Math.min(...radarMissiles.map((m) => (typeof m.d === 'number' ? m.d : 15000)));
    // 접근 거리에 연동된 경보 가속 (SPO-15LM은 고속 단속 비프, 디지털은 디들 워블)
    const prox = clamp((18000 - minD) / 14000, 0, 1);
    period = spo15 ? (0.24 - prox * 0.09) : (0.30 - prox * 0.15);
  } else if (irMissiles.length > 0) {
    rank = 5; cue = 'msl_ir'; period = 0.22;
  } else if (airStt) {
    rank = 4; cue = 'air_stt'; period = spo15 ? 0.18 : 0.38;
  } else if (samStt) {
    rank = 3; cue = 'sam_stt'; period = spo15 ? 0.18 : 0.34;
  } else if (hasNewContact && RWR_AUDIO.newContactCd <= 0) {
    rank = 2; cue = 'new_contact'; period = 0.28;
    RWR_AUDIO.newContactCd = 1.6;
  } else if (W.irLock) {
    rank = 1; cue = 'ir_lock'; period = 0.26;
  } else if (W.mission === 8 && W.sub && !W.sub.detected && W.player.madActive && W.player.madValidEnv && W.player.madSignal > 0.12) {
    rank = 1;
    const sig = W.player.madSignal;
    if (RWR_AUDIO.timer <= 0) {
      beep(640 + sig * 880, 0.06, 0.038);
      RWR_AUDIO.timer = Math.max(0.14, 0.85 - sig * 0.72);
    }
    RWR_AUDIO.lastRank = rank;
    return;
  }

  // 상위 위협으로 격상 시 지연 없이 즉시 경보 선점!
  if (rank > RWR_AUDIO.lastRank && rank >= 2) {
    RWR_AUDIO.timer = 0;
  }
  RWR_AUDIO.lastRank = rank;

  if (cue && RWR_AUDIO.timer <= 0) {
    playRwrCue(cue, spo15 ? 'spo15' : 'digital');
    RWR_AUDIO.timer = period;
  }
}

// 진영별 조종석 마스터 코션 차임(서방 Betty / 동구권 Rita RI-65) & G-슈트 호흡 압박음
function playMasterCaution(isRu) {
  const master = effectiveAudioGain(1.0);
  if (master <= 0.001) return;
  const ctxA = getAudioCtx();
  if (!ctxA) return;
  const t0 = ctxA.currentTime;
  const tone = (off, dur, f, type, vol, fltFreq) => {
    const o = ctxA.createOscillator(), g = ctxA.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(f, t0 + off);
    const pk = Math.max(0.0002, vol * master);
    g.gain.setValueAtTime(0.0001, t0 + off);
    g.gain.linearRampToValueAtTime(pk, t0 + off + 0.006);
    g.gain.setValueAtTime(pk, t0 + off + Math.max(0.008, dur - 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + dur);
    if (fltFreq) {
      const flt = ctxA.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(fltFreq, t0 + off);
      flt.Q.setValueAtTime(2.0, t0 + off);
      o.connect(flt); flt.connect(g);
    } else {
      o.connect(g);
    }
    g.connect(ctxA.destination);
    o.start(t0 + off); o.stop(t0 + off + dur + 0.014);
  };
  try {
    if (isRu) {
      // 동구권 RI-65 "리타" 마스터 코션 아날로그 2음 차임
      tone(0.00, 0.095, 520, 'sawtooth', 0.048, 760);
      tone(0.00, 0.095, 780, 'square', 0.024, 960);
      tone(0.115, 0.115, 640, 'sawtooth', 0.052, 880);
      tone(0.115, 0.115, 320, 'triangle', 0.026, 0);
    } else {
      // 서방 F/A-18·F-16 "베티" 2음 Deedle 마스터 코션
      tone(0.00, 0.085, 880, 'sine', 0.054, 0);
      tone(0.00, 0.085, 880, 'triangle', 0.024, 0);
      tone(0.095, 0.120, 660, 'sine', 0.058, 0);
      tone(0.095, 0.120, 660, 'triangle', 0.026, 0);
    }
  } catch (_) {}
}
window.playMasterCaution = playMasterCaution;

function playGlocBreath(strain) {
  const master = effectiveAudioGain(1.0);
  if (master <= 0.001) return;
  const ctxA = getAudioCtx();
  if (!ctxA) return;
  try {
    const dur = 0.24;
    const len = Math.floor(ctxA.sampleRate * dur);
    const buf = ctxA.createBuffer(1, len, ctxA.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1);
    const src = ctxA.createBufferSource();
    src.buffer = buf;
    const flt = ctxA.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(520 + clamp(strain, 0, 1) * 280, ctxA.currentTime);
    flt.Q.setValueAtTime(2.6, ctxA.currentTime);
    const g = ctxA.createGain();
    const pk = Math.max(0.0002, (0.018 + clamp(strain, 0, 1) * 0.028) * master);
    const t0 = ctxA.currentTime;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(pk, t0 + 0.045);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(ctxA.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  } catch (_) {}
}

const VCS_CATALOG = {
  pull_up:      { cd: 4.2, prio: 10, badge: 'PULL UP',      en: 'Pull up, pull up',         ru: 'Опасная высота',           ruFb: 'Pull up, altitude' },
  gloc:         { cd: 5.0, prio: 9,  badge: 'G-LOC',        en: 'G-LOC',                    ru: 'Предельная перегрузка',    ruFb: 'Over G, G-LOC' },
  over_g:       { cd: 4.8, prio: 8,  badge: 'OVER-G',       en: 'Over G, over G',           ru: 'Предельная перегрузка',    ruFb: 'Limit G' },
  stall:        { cd: 5.2, prio: 7,  badge: 'STALL',        en: 'Stall, stall',             ru: 'Предельный угол атаки',    ruFb: 'Angle of attack limit' },
  damage:       { cd: 8.0, prio: 6,  badge: 'DAMAGE',       en: 'Caution, systems damage',  ru: 'Повреждение систем',       ruFb: 'Caution, damage' },
  bingo:        { cd: 14.0, prio: 5, badge: 'BINGO FUEL',   en: 'Bingo fuel',               ru: 'Остаток топлива',          ruFb: 'Bingo fuel' },
  cm_low:       { cd: 12.0, prio: 4, badge: 'CM LOW',       en: 'Countermeasures low',      ru: 'Мало ловушек',             ruFb: 'Countermeasures low' },
  caution_test: { cd: 0.0, prio: 10, badge: 'MASTER CAUTION', en: 'Master caution, Betty online', ru: 'Проверка системы Ри-65', ruFb: 'Rita caution system online' },
};

function speakCockpitWarning(W, kind, forceIsRu, bypassCooldown) {
  const spec = VCS_CATALOG[kind];
  if (!spec) return;
  const nowSec = performance.now() / 1000;
  if (!bypassCooldown) {
    const prev = COCKPIT_VCS.lastSpoken[kind] || 0;
    if (nowSec - prev < spec.cd) return;
    if (COCKPIT_VCS.globalCd > 0 && spec.prio < 9) return;
  }
  COCKPIT_VCS.lastSpoken[kind] = nowSec;
  COCKPIT_VCS.globalCd = spec.prio >= 9 ? 1.1 : 1.7;

  const isRu = typeof forceIsRu === 'boolean'
    ? forceIsRu
    : !!(W && W.player && W.player.ac && typeof isRuAc === 'function' && isRuAc(W.player.ac.key));

  if (W) {
    W._masterCautionT = 2.6;
    W._masterCautionLabel = `${isRu ? 'RITA' : 'BETTY'} · ${spec.badge}`;
    W._masterCautionRu = isRu;
  }

  playMasterCaution(isRu);

  if (!USER_SETTINGS.voiceWarnings || USER_SETTINGS.muted || USER_SETTINGS.masterVolume <= 0.01) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    const voices = synth.getVoices ? synth.getVoices() : [];
    const u = new SpeechSynthesisUtterance();
    if (isRu) {
      const ruVoice = voices.find((v) => /^ru/i.test(v.lang || ''));
      if (ruVoice) {
        u.voice = ruVoice;
        u.lang = ruVoice.lang || 'ru-RU';
        u.text = spec.ru;
        u.rate = 1.10;
        u.pitch = 1.04;
      } else {
        const enVoice = voices.find((v) => /^en/i.test(v.lang || ''));
        if (enVoice) u.voice = enVoice;
        u.lang = 'en-US';
        u.text = spec.ruFb;
        u.rate = 1.06;
        u.pitch = 0.90;
      }
    } else {
      const femVoice = voices.find((v) => /^en/i.test(v.lang || '') && /(female|samantha|victoria|zira|aria|jenny|karen|google us english)/i.test(v.name || ''))
        || voices.find((v) => /^en/i.test(v.lang || ''));
      if (femVoice) u.voice = femVoice;
      u.lang = 'en-US';
      u.text = spec.en;
      u.rate = 1.12;
      u.pitch = 1.06;
    }
    u.volume = clamp(USER_SETTINGS.masterVolume * 0.92, 0.05, 1);
    if (spec.prio >= 8 || bypassCooldown) synth.cancel();
    synth.speak(u);
  } catch (_) {}
}
window.speakCockpitWarning = speakCockpitWarning;

function stepCockpitWarnings(W, dt) {
  if (!W) return;
  W._masterCautionT = Math.max(0, (W._masterCautionT || 0) - dt);
  COCKPIT_VCS.globalCd = Math.max(0, COCKPIT_VCS.globalCd - dt);
  COCKPIT_VCS.breathCd = Math.max(0, COCKPIT_VCS.breathCd - dt);
  const P = W.player;
  if (!P || !P.alive || W.over || W.cutscene) return;

  // G-슈트 압박 호흡음 (시야 암전 1~2단계)
  if ((P.gStrain || 0) > 0.35 && (P.gLocT || 0) <= 0 && COCKPIT_VCS.breathCd <= 0) {
    playGlocBreath(P.gStrain);
    COCKPIT_VCS.breathCd = 1.35 - clamp(P.gStrain, 0, 1) * 0.35;
  }

  const alt = P.pos[1];
  const spd = V.len(P.vel);
  const isHeliP = !!(P.ac && P.ac.isHeli);
  const pullUp = !isHeliP && !P.onGround && terrainH(P.pos[0] + P.vel[0] * 5, P.pos[2] + P.vel[2] * 5) > alt - 80
    && (alt - terrainH(P.pos[0], P.pos[2])) < 1500 && P.vel[1] < 20;
  const inGloc = (P.gLocT || 0) > 0.1;
  const overG = !P.onGround && (Math.abs(P.G || 0) > (P.ac ? P.ac.fcsG : 9) * 0.96 || (P.gStrain || 0) > 0.78);
  const stall = !isHeliP && !P.onGround && spd > 35 && typeof swingAero === 'function' && Math.abs(P.aoa) > swingAero(P).aStall;
  const bingo = !P.onGround && P.ac && P.ac.fuelLb > 0 && (P.fuel / P.ac.fuelLb) < 0.15;

  let dmgLvl = 0;
  if (P.subsys) {
    for (const k of ['computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR', 'cockpit']) {
      const s = P.subsys[k];
      if (s && s.sev >= 2) dmgLvl++;
    }
  }
  const newDamage = dmgLvl > COCKPIT_VCS.prevDamageLvl;
  COCKPIT_VCS.prevDamageLvl = dmgLvl;

  const flr = P.st && typeof P.st.flare === 'number' ? P.st.flare : (P.st ? P.st.cm : 10);
  const chf = P.st && typeof P.st.chaff === 'number' ? P.st.chaff : (P.st ? P.st.cm : 10);
  const cmLowNow = !P.onGround && Math.min(flr, chf) <= 3;
  const cmLowEdge = cmLowNow && !COCKPIT_VCS.prevCmLow;
  COCKPIT_VCS.prevCmLow = cmLowNow;

  const glocEdge = inGloc && !COCKPIT_VCS.prevGloc;
  COCKPIT_VCS.prevGloc = inGloc;

  if (pullUp) speakCockpitWarning(W, 'pull_up');
  else if (glocEdge) speakCockpitWarning(W, 'gloc');
  else if (overG) speakCockpitWarning(W, 'over_g');
  else if (stall) speakCockpitWarning(W, 'stall');
  else if (newDamage) speakCockpitWarning(W, 'damage');
  else if (bingo) speakCockpitWarning(W, 'bingo');
  else if (cmLowEdge) speakCockpitWarning(W, 'cm_low');
}

function togglePauseMenu(forceState) {
  if (briefing || story.active || (W && (W.over || W.cutscene || W.isMultiplayer))) return;
  const next = typeof forceState === 'boolean' ? forceState : !view.paused;
  view.paused = next;
  PAUSE_UI.draggingVol = false;
  PAUSE_UI.draggingBgmVol = false;
  if (next) {
    for (const k in keys) keys[k] = false;
    mouseDown = false;
    beep(540, 0.04, 0.03);
  } else {
    beep(720, 0.04, 0.03);
  }
}

function restartCurrentSortie() {
  view.paused = false;
  PAUSE_UI.draggingVol = false;
  PAUSE_UI.draggingBgmVol = false;
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  story.active = false;
  if (typeof BGM !== 'undefined') BGM.stop(0.35);
  const curMs = W ? W.mission : (sel.mission || 1);
  if (W && W.isTraining && W.trainingCourseKey) {
    launchTrainingCourse(W.trainingCourseKey);
    return;
  }
  if (curMs === 5.5) { launchMission45(); return; }
  if (curMs === 5.6) { launchMission56(); return; }
  if (curMs === 6.5) {
    setWorld(mk(6.5)); thr = W.player.thr; CAM.init = false;
    briefing = false; W.pendingM55Story = false;
    return;
  }
  setWorld(mk(curMs));
  thr = W.player.thr;
  CAM.init = false;
  briefing = false;
  beep(660, 0.06, 0.035);
}

function handlePauseClick(mx, my) {
  if (!view.paused || briefing || (W && W.over)) return false;
  for (const h of (PAUSE_UI.hits || [])) {
    if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
      if (h.act === 'resume') togglePauseMenu(false);
      else if (h.act === 'toggleMute') toggleMute();
      else if (h.act === 'toggleBgmMute') toggleBgmMute();
      else if (h.act === 'volSlider' && PAUSE_UI.volRect) {
        PAUSE_UI.draggingVol = true;
        const vr = PAUSE_UI.volRect;
        setMasterVolume((mx - vr.x) / Math.max(1, vr.w));
        beep(640, 0.035, 0.035);
      } else if (h.act === 'bgmVolSlider' && PAUSE_UI.bgmVolRect) {
        PAUSE_UI.draggingBgmVol = true;
        const vr = PAUSE_UI.bgmVolRect;
        setBgmVolume((mx - vr.x) / Math.max(1, vr.w));
        beep(680, 0.03, 0.03);
      } else if (h.act === 'testRwr' && h.cue) {
        if (USER_SETTINGS.muted) { USER_SETTINGS.muted = false; saveUserSettings(); }
        playRwrCue(h.cue);
      } else if (h.act === 'testCaution') {
        if (USER_SETTINGS.muted) { USER_SETTINGS.muted = false; saveUserSettings(); }
        speakCockpitWarning(W, 'caution_test', undefined, true);
      } else if (h.act === 'toggleVoiceWarnings') {
        toggleVoiceWarnings();
      } else if (h.act === 'toggleGlocEnabled') {
        toggleGlocEnabled();
      } else if (h.act === 'cycleGraphicsQuality') {
        cycleGraphicsQuality();
      } else if (h.act === 'toggleFullscreen') {
        toggleAppFullscreen();
      } else if (h.act === 'quitDesktopApp') {
        quitDesktopApp();
      } else if (h.act === 'toggleHudCompact') {
        toggleHudCompact();
      } else if (h.act === 'toggleHelp') {
        document.getElementById('help').classList.toggle('hide');
        beep(600, 0.04, 0.03);
      } else if (h.act === 'checkpoint') {
        view.paused = false;
        PAUSE_UI.draggingVol = false;
        PAUSE_UI.draggingBgmVol = false;
        retryFromCheckpoint();
      } else if (h.act === 'restartSortie') {
        restartCurrentSortie();
      } else if (h.act === 'returnHangar') {
        view.paused = false;
        PAUSE_UI.draggingVol = false;
        PAUSE_UI.draggingBgmVol = false;
        restart();
      }
      return true;
    }
  }
  return true;
}

function handlePauseMouseMove(mx, _my) {
  if (!view.paused) return false;
  if (PAUSE_UI.draggingVol && PAUSE_UI.volRect) {
    const vr = PAUSE_UI.volRect;
    setMasterVolume((mx - vr.x) / Math.max(1, vr.w));
    return true;
  }
  if (PAUSE_UI.draggingBgmVol && PAUSE_UI.bgmVolRect) {
    const vr = PAUSE_UI.bgmVolRect;
    setBgmVolume((mx - vr.x) / Math.max(1, vr.w));
    return true;
  }
  return false;
}

function handlePauseMouseUp() {
  if (PAUSE_UI.draggingVol || PAUSE_UI.draggingBgmVol) {
    PAUSE_UI.draggingVol = false;
    PAUSE_UI.draggingBgmVol = false;
    if (!USER_SETTINGS.muted) beep(640, 0.04, 0.035);
    return true;
  }
  return false;
}

function launchMission45() {
  view.paused = false;
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  sel.inspect = false; sel.hoverWpn = null;
  setWorld(mk(5.5));
  thr = W.player.thr; CAM.init = false;
  briefing = false;
  startStory('intro', W);
}

function launchMission56() {
  view.paused = false;
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  sel.inspect = false; sel.hoverWpn = null;
  setWorld(mk(5.6));
  thr = W.player.thr; CAM.init = false;
  briefing = false;
  startStory('intro', W);
}

function retryMission5FromBranch() {
  if (W && W.checkpoint && W.checkpoint.saved) {
    retryFromCheckpoint();
  } else {
    restartCurrentSortie();
  }
}

function launchTrainingCourse(courseKey) {
  if (typeof buildTrainingWorld !== 'function') return;
  view.paused = false;
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  story.active = false; sel.inspect = false; sel.trainingMenu = false; sel.hoverWpn = null;
  briefing = false;
  let curAcKey = null;
  try {
    const order = selAcOrder(sel.mission === 11 ? 1 : sel.mission);
    const bk = order[sel.ai];
    if (bk) curAcKey = effectiveAcKey(bk, sel.acUp && sel.acUp[sel.ai]);
  } catch (_) { /* 기본 기체 폴백 */ }
  setWorld(buildTrainingWorld(courseKey, curAcKey));
  thr = W.player.thr; CAM.init = false;
}

function restart() {
  view.paused = false;
  PAUSE_UI.draggingVol = false;
  if (W && W.mission === 5 && W.over === 'BRANCH_ESF') {
    launchMission56();
    return;
  }
  if (W && W.mission === 5 && W.over === 'CLEAR') {
    launchMission45();
    return;
  }
  if (W && W.mission === 5.5) {
    if (W.over === 'CLEAR') {
      sel.mission = 6; sel.ai = 0;
    } else {
      launchMission45();
      return;
    }
  }
  if (W && W.mission === 5.6) {
    if (W.over === 'CLEAR') {
      sel.mission = 6; sel.ai = 0;
    } else {
      launchMission56();
      return;
    }
  }
  if (W && W.mission === 6.5 && W.over !== 'CLEAR' && initM === 6.5) {
    view.map = false; view.mapZoom = 1; view.mapCenter = null;
    setWorld(mk(6.5)); thr = W.player.thr; CAM.init = false;
    briefing = false; W.pendingM55Story = false;
    startStory('m55_bridge', W);
    return;
  }
  while (sel.lo.length < 32) sel.lo.push(0);
  while (sel.acUp.length < 32) sel.acUp.push(false);
  while (sel.dropTank.length < 32) sel.dropTank.push(false);
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  story.active = false; sel.inspect = false; sel.trainingMenu = false; sel.hoverWpn = null;
  setWorld(mk()); thr = W.player.thr; CAM.init = false; briefing = true;
}
function retryFromCheckpoint() {
  if (!W || !W.checkpoint || !W.checkpoint.saved) return false;
  view.paused = false;
  PAUSE_UI.draggingVol = false;
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  story.active = false;
  if (typeof loadCheckpoint === 'function' && loadCheckpoint(W)) {
    thr = W.player.thr;
    CAM.init = false;
    briefing = false;
    beep(740, 0.06, 0.04);
    return true;
  }
  return false;
}
function resumePersistedCheckpoint() {
  if (typeof loadPersistedCheckpoint !== 'function') return false;
  const cp = loadPersistedCheckpoint();
  if (!cp || !cp.snapshot || !cp.bootMeta) return false;
  const bm = cp.bootMeta;
  const effM = bm.mission === 6.5 ? 6 : bm.mission;
  if (bm.diffKey && typeof DIFFICULTIES !== 'undefined' && DIFFICULTIES[bm.diffKey]) {
    sel.diff = bm.diffKey;
    if (typeof setDifficulty === 'function') setDifficulty(bm.diffKey);
  }
  sel.spMode = !!bm.spMode;
  if (bm.mission !== 5.5 && bm.mission !== 6.5) sel.mission = bm.mission;
  const acKey = (bm.acKey && typeof AIRCRAFT !== 'undefined' && AIRCRAFT[bm.acKey]) ? bm.acKey : 'f15';
  const baseW = newWorld({
    air: true,
    god: qs.has('god'),
    test: qs.has('test'),
    aircraft: acKey,
    loadout: bm.loadoutIdx || 0,
    dropTank: !!bm.dropTank,
    customLoadout: bm.customLoadout || null,
    sp2Phase2Idx: bm.sp2Phase2Idx != null ? bm.sp2Phase2Idx : 0,
    mission: effM,
    difficulty: sel.diff,
  });
  baseW.checkpoint = {
    saved: true,
    label: cp.label,
    resupplyMode: cp.resupplyMode || cp.snapshot.resupplyMode || 'full',
    persistent: true,
    snapshot: cp.snapshot,
  };
  setWorld(baseW);
  view.paused = false;
  PAUSE_UI.draggingVol = false;
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  story.active = false; sel.inspect = false; sel.trainingMenu = false; sel.hoverWpn = null;
  if (typeof loadCheckpoint === 'function' && loadCheckpoint(W)) {
    thr = W.player.thr;
    CAM.init = false;
    briefing = false;
    beep(780, 0.06, 0.04);
    return true;
  }
  return false;
}
function discardPersistedCheckpoint() {
  if (typeof clearPersistedCheckpoint === 'function') clearPersistedCheckpoint();
  beep(320, 0.06, 0.03);
}
window.retryFromCheckpoint = retryFromCheckpoint;
window.resumePersistedCheckpoint = resumePersistedCheckpoint;
window.discardPersistedCheckpoint = discardPersistedCheckpoint;
const DEBUG_CHEAT_CODE = 'cheatcodefordebug';
let _debugCheatIdx = 0;
function checkDebugCheatKey(e) {
  const inHangarApexM1 = briefing && sel.mission === 1 && sel.diff === 'apex' && !sel.resetModal && !sel.trainingMenu;
  const inFlightApexM1 = !briefing && W && W.mission === 1 && (typeof DIFF !== 'undefined' && DIFF && DIFF.key === 'apex') && !(W.player && W.player.pal && W.player.pal.active);
  if (!inHangarApexM1 && !inFlightApexM1) {
    _debugCheatIdx = 0;
    return false;
  }
  const k = (e.key || '').toLowerCase();
  if (k.length !== 1 || k < 'a' || k > 'z') {
    if (!['shift', 'control', 'alt', 'meta'].includes(k)) _debugCheatIdx = 0;
    return false;
  }
  if (k === DEBUG_CHEAT_CODE[_debugCheatIdx]) {
    _debugCheatIdx++;
    if (_debugCheatIdx >= DEBUG_CHEAT_CODE.length) {
      _debugCheatIdx = 0;
      if (typeof unlockAllForDebugCheat === 'function') unlockAllForDebugCheat();
      while (sel.lo.length < 32) sel.lo.push(0);
      while (sel.acUp.length < 32) sel.acUp.push(false);
      while (sel.dropTank.length < 32) sel.dropTank.push(false);
      sel.cheatBanner = { text: '★ DEBUG UNLOCK: 모든 기체 · 마스터리 · 본편/SP 미션 전체 해금 완료!', t: 6.0 };
      if (!briefing && W && typeof msg === 'function') {
        msg(W, '★ DEBUG UNLOCK: 모든 기체·마스터리·미션 전체 해금 완료!', 5);
      }
      beep(880, 0.08, 0.05);
      setTimeout(() => beep(1320, 0.14, 0.06), 90);
      return true;
    }
    // 첫 글자 'c' 이후 'ch...' 진행 중에는 격납고/비행 단축키 간섭 방지
    if (_debugCheatIdx >= 2 || (inHangarApexM1 && _debugCheatIdx === 1)) return true;
    return false;
  }
  _debugCheatIdx = (k === DEBUG_CHEAT_CODE[0]) ? 1 : 0;
  if (inHangarApexM1 && _debugCheatIdx === 1) return true;
  return false;
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'F11' || (e.altKey && e.code === 'Enter')) {
    e.preventDefault();
    if (!e.repeat) toggleAppFullscreen();
    return;
  }
  if (e.code === 'F5' || ((e.ctrlKey || e.metaKey) && ['KeyW', 'KeyR', 'KeyN', 'KeyT', 'KeyS', 'KeyP', 'KeyF'].includes(e.code))) {
    e.preventDefault();
  }
  if (typeof isBgmManagerOpen === 'function' && isBgmManagerOpen()) return;
  if (typeof isTechTreeOpen === 'function' && isTechTreeOpen()) return;
  if (typeof isWingmanModalOpen === 'function' && isWingmanModalOpen()) return;
  if (typeof isMultiplayerModalOpen === 'function' && isMultiplayerModalOpen()) return;
  if (typeof isBattlePassModalOpen === 'function' && isBattlePassModalOpen()) return;
  if (typeof BGM !== 'undefined') BGM.unlockFromUserGesture();
  if (e.code === 'KeyR' && (e.ctrlKey || e.metaKey || e.shiftKey)) e.preventDefault();
  // 멀티플레이 인게임 Enter/Tab 자연어 전술 지령 채팅 (AWACS: 전체/각 편대, 편대장: 내 편대 전용)
  if (W && W.isMultiplayer && !briefing && typeof window.MP_NET !== 'undefined') {
    if (W.mpChatOpen) {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        W.mpChatOpen = false;
        W.mpChatText = '';
        return;
      }
      if (e.code === 'Tab') {
        const chans = (typeof window.MP_NET.getCmdChatChannels === 'function') ? window.MP_NET.getCmdChatChannels(W) : [];
        if (chans.length > 0) W.mpChatChannelIdx = ((W.mpChatChannelIdx || 0) + 1) % chans.length;
        return;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (typeof window.MP_NET.submitInGameCmdChat === 'function') {
          window.MP_NET.submitInGameCmdChat(W);
        }
        W.mpChatOpen = false;
        W.mpChatText = '';
        return;
      }
      if (e.code === 'Backspace') {
        W.mpChatText = String(W.mpChatText || '').slice(0, -1);
        return;
      }
      if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const cur = String(W.mpChatText || '');
        if (cur.length < 140) W.mpChatText = cur + e.key;
      }
      return;
    }
    if (!e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter') && !e.altKey) {
      e.preventDefault();
      if (W.mpIsAwacs || W.mpIsSquadLeader) {
        W.mpChatOpen = true;
        W.mpChatText = '';
        if (typeof W.mpChatChannelIdx !== 'number') W.mpChatChannelIdx = 0;
        for (const k in keys) keys[k] = false;
      } else if (typeof msg === 'function') {
        msg(W, '전술 지령 채팅(Enter/Tab)은 AWACS 또는 편대장만 사용할 수 있습니다.', 2.2);
      }
      return;
    }
  }
  if (e.code === 'AltLeft' || e.code === 'AltRight' || ['Space', 'Tab', 'CapsLock', 'ControlLeft', 'ControlRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F7', 'F8', 'F9'].includes(e.code)) e.preventDefault();
  if (e.code === 'Tab' && W && W.isMultiplayer && !briefing && typeof window.MP_NET !== 'undefined') {
    window.MP_NET.toggleScoreboard(true);
  }
  // 전 유저 공용 병과별 빠른 무전 핑 ([T] 토글 -> [1~4] 즉시 전송)
  if (!e.repeat && W && W.isMultiplayer && !briefing && typeof window.MP_NET !== 'undefined') {
    if (e.code === 'KeyT' && typeof window.MP_NET.toggleRadioPingMenu === 'function') {
      e.preventDefault(); window.MP_NET.toggleRadioPingMenu(); return;
    }
    if (W.mpPingMenuOpen && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code) && typeof window.MP_NET.sendRadioPing === 'function') {
      e.preventDefault();
      window.MP_NET.sendRadioPing(parseInt(e.code.slice(-1), 10) - 1);
      return;
    }
  }
  // 공방전 AWACS 기지 대공([F5]), 4대 지휘 스킬([F1]~[F4]), 편대 빠른명령([6]공대공/[7]공대지/[8]점령/[9]호위)
  if (!e.repeat && W && W.isMultiplayer && W.mpMode === 'CAPITAL_CONQUEST' && !briefing && typeof window.MP_NET !== 'undefined') {
    if (e.code === 'F5') {
      e.preventDefault();
      if (W.mpIsAwacs && typeof window.MP_NET.toggleAwacsBaseAa === 'function') {
        window.MP_NET.toggleAwacsBaseAa();
      }
      return;
    }
    if (W.mpBaseAa && W.mpBaseAa.active) {
      if (e.code === 'Digit1') { e.preventDefault(); window.MP_NET.setBaseAaMode('CIWS'); return; }
      if (e.code === 'Digit2') { e.preventDefault(); window.MP_NET.setBaseAaMode('SAM'); return; }
      if (e.code === 'KeyT' || e.code === 'Tab') { e.preventDefault(); window.MP_NET.cycleBaseAaTarget(); return; }
      if (e.code === 'KeyF') { e.preventDefault(); window.MP_NET.toggleBaseAaFlir(); return; }
      if (e.code === 'Space') { e.preventDefault(); window.MP_NET.fireBaseAaSam(); return; }
      if (e.code === 'Escape') { e.preventDefault(); window.MP_NET.toggleAwacsBaseAa(); return; }
    }
    if (e.code === 'F3' && typeof window.MP_NET.cycleAwacsTargetSquad === 'function') {
      e.preventDefault(); window.MP_NET.cycleAwacsTargetSquad(); return;
    }
    if (['F1', 'F2', 'F4'].includes(e.code) && typeof window.MP_NET.triggerAwacsSkill === 'function') {
      e.preventDefault();
      const map = { F1: 'HVT', F2: 'RESUPPLY', F4: 'DL_BOOST' };
      window.MP_NET.triggerAwacsSkill(map[e.code]);
      return;
    }
    if (W.mpIsAwacs && ['Digit6', 'Digit7', 'Digit8', 'Digit9'].includes(e.code) && typeof window.MP_NET.sendAwacsSquadOrder === 'function') {
      e.preventDefault();
      const oMap = { Digit6: 'A2A', Digit7: 'A2G', Digit8: 'CAPTURE', Digit9: 'ESCORT_AWACS' };
      window.MP_NET.sendAwacsSquadOrder(oMap[e.code]);
      return;
    }
  }
  if (e.repeat) return;
  keys[e.code] = true;

  // 멀티플레이 육·해군(기갑/함정) 전용 조작 단축키 (1~3 탄종, R 표적 락온, G APC 보병하차, V 조준경)
  if (!briefing && !story.active && W && W.player && W.player.isSurface && W.player.alive) {
    const SP = W.player;
    const spec = SP.surfaceSpec;
    // JTAC(IFV / 해상 순양함) ASM 루트 지정 패널: [J] 열기·닫기 · [Q]/[E] IP · [Z]/[X] 루트 · [Enter] 지정 요청 · [Esc] 닫기
    if (W.isMultiplayer && W.mpMode === 'CAPITAL_CONQUEST' && SP.surfaceClass === 'IFV') {
      const ui = W.mpJtacUi || (W.mpJtacUi = { open: false, ipIdx: 2, routeId: 3, pending: false, lastResult: null });
      const nIp = (typeof ASM_ROUTES_LIB !== 'undefined') ? ASM_ROUTES_LIB.IP_BEARINGS_DEG.length : 5;
      const nRt = (typeof ASM_ROUTES_LIB !== 'undefined') ? ASM_ROUTES_LIB.ROUTES.length : 10;
      if (e.code === 'KeyJ') {
        e.preventDefault();
        ui.open = !ui.open;
        if (typeof beep === 'function') beep(ui.open ? 920 : 520, 0.05, 0.03);
        return;
      }
      if (ui.open) {
        if (e.code === 'KeyQ') { ui.ipIdx = (ui.ipIdx + nIp - 1) % nIp; return; }
        if (e.code === 'KeyE') { ui.ipIdx = (ui.ipIdx + 1) % nIp; return; }
        if (e.code === 'KeyZ') { ui.routeId = ((ui.routeId - 2 + nRt) % nRt) + 1; return; }
        if (e.code === 'KeyX') { ui.routeId = (ui.routeId % nRt) + 1; return; }
        if (e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          const canSend = !ui.pending || (W.t - (ui.pendingT || 0)) > 2.0;
          if (canSend && window.MP_NET && typeof window.MP_NET.sendJtacDesignate === 'function' && window.MP_NET.sendJtacDesignate(ui.ipIdx, ui.routeId)) {
            ui.pending = true;
            ui.pendingT = W.t;
          }
          return;
        }
        if (e.code === 'Escape') { e.preventDefault(); ui.open = false; return; }
      }
    }
    if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4') {
      const idx = parseInt(e.code.slice(-1), 10) - 1;
      const types = (spec && spec.rocketLauncher && spec.rocketLauncher.ammoTypes)
        || (spec && spec.ammoModes)
        || null;
      if (types && types[idx]) {
        SP.surfAmmoIdx = idx;
        if (typeof call === 'function') call(W, `탄종 전환: [${idx + 1}] ${types[idx].label || types[idx].id}`, '#ffd24a');
        if (typeof beep === 'function') beep(780, 0.04, 0.03);
      }
      return;
    }
    if (e.code === 'KeyR') {
      if (typeof acquireSurfaceTarget === 'function') acquireSurfaceTarget(W, SP, true);
      if (typeof beep === 'function') beep(880, 0.05, 0.03);
      return;
    }
    // 폭파조: [F] 핵 장치 설치 시작/취소 · 적 장치 60m 안에서는 해체 (비행 중 F 기만체와 별개: 지상 유닛 전용 분기)
    if (e.code === 'KeyF' && !SP.isNaval && SP.surfaceClass === 'SABOTEUR') {
      if (window.MP_NET && typeof window.MP_NET.sendSaboteurPlant === 'function') window.MP_NET.sendSaboteurPlant('TOGGLE');
      return;
    }
    if (e.code === 'KeyG') {
      if (!SP.isNaval && SP.surfaceClass === 'APC' && typeof deployApcInfantrySquad === 'function') {
        deployApcInfantrySquad(W, SP);
      }
      return;
    }
    if (e.code === 'KeyV') {
      SP.surfZoom = !SP.surfZoom;
      return;
    }
  }

  if (typeof REPLAY_UI !== 'undefined' && (REPLAY_UI.active || REPLAY_UI.archiveOpen)) {
    if (typeof handleReplayStudioKey === 'function' && handleReplayStudioKey(e.code)) return;
  }

  if (story.active) {
    if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'KeyD') advanceStory();
    else if (e.code === 'Enter' || e.code === 'Escape') finishStory();
    else if (e.code === 'KeyA') story.auto = !story.auto;
    return;
  }

  if (checkDebugCheatKey(e)) return;

  if (e.code === 'AltLeft' || e.code === 'AltRight') { view.look = true; view.lookYaw = 0; view.lookPitch = 0; try { canvas.requestPointerLock(); } catch (_) { /* 무시 */ } }
  const P = W.player;
  if (briefing) {
    // [EAM 'D-E-L-E-T-E' 데이터 전체 초기화 모달 입력 처리: 순서에 맞지 않는 키를 누르면 즉시 취소!]
    if (sel.resetModal) {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'AltLeft' || e.code === 'AltRight') return;
      const targetCode = 'DELETE';
      const expected = targetCode[sel.resetTyped || 0];
      const pressed = (e.key || '').toUpperCase();
      if (pressed === expected) {
        sel.resetTyped = (sel.resetTyped || 0) + 1;
        beep(880 + sel.resetTyped * 60, 0.04, 0.035);
        if (sel.resetTyped >= targetCode.length) {
          sel.resetModal = false;
          sel.resetTyped = 0;
          if (typeof resetAllSaveData === 'function') resetAllSaveData();
          if (typeof clearCustomPylonsStore === 'function') clearCustomPylonsStore();
          sel.pylonModal = null;
          sel.spMode = false;
          sel.mission = 1;
          sel.ai = 0;
          sel.lo = Array(64).fill(0);
          sel.acUp = Array(64).fill(false);
          sel.dropTank = Array(64).fill(false);
          sel.hoverWpn = null;
          setWorld(mk());
          beep(1320, 0.18, 0.06);
        }
      } else {
        // 순서에 맞지 않는 키 입력 시 즉시 삭제 취소!
        sel.resetModal = false;
        sel.resetTyped = 0;
        beep(240, 0.10, 0.04);
      }
      return;
    }
    if (sel.pylonModal && sel.pylonModal.open) {
      const pm = sel.pylonModal;
      const acM = AIRCRAFT[pm.acKey] || AIRCRAFT.f16;
      const schemaM = typeof getPylonSchema === 'function' ? getPylonSchema(acM, pm.effMs) : null;
      const stations = (schemaM && schemaM.stations) || [];
      const curSt = stations[clamp(pm.stationIdx || 0, 0, Math.max(0, stations.length - 1))];
      if (e.code === 'Escape') {
        closePylonEditor(false);
      } else if (e.code === 'Enter') {
        closePylonEditor(true);
      } else if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && stations.length > 0) {
        pm.stationIdx = (pm.stationIdx + stations.length - 1) % stations.length;
        beep(580, 0.03, 0.025);
      } else if ((e.code === 'ArrowRight' || e.code === 'KeyD') && stations.length > 0) {
        pm.stationIdx = (pm.stationIdx + 1) % stations.length;
        beep(580, 0.03, 0.025);
      } else if ((e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowDown' || e.code === 'KeyS') && curSt && !curSt.locked) {
        const opts = curSt.options || [];
        const curO = typeof resolvePylonOptIdx === 'function'
          ? resolvePylonOptIdx(curSt, pm.selections[curSt.id])
          : clamp(typeof pm.selections[curSt.id] === 'number' ? pm.selections[curSt.id] : (curSt.defaultIdx || 0), 0, opts.length - 1);
        const dir = (e.code === 'ArrowUp' || e.code === 'KeyW') ? -1 : 1;
        let applied = false;
        let blockedMsg = '';
        for (let step = 1; step <= opts.length; step++) {
          const nextIdx = (curO + dir * step + opts.length * 2) % opts.length;
          const nextOpt = opts[nextIdx];
          if (!nextOpt) continue;
          let candSel = Object.assign({}, pm.selections, { [curSt.id]: nextOpt.key });
          let mxRes = null;
          if (typeof enforcePylonMutualExclusion === 'function') {
            mxRes = enforcePylonMutualExclusion(acM, candSel, curSt.id, pm.effMs);
            candSel = mxRes.selections;
          }
          const val = typeof validatePylonSelection === 'function'
            ? validatePylonSelection(acM, candSel, pm.effMs, schemaM)
            : { ok: true, violations: [] };
          if (val.ok) {
            pm.selections = candSel;
            pm.capNotice = '';
            pm.mutexNotice = (mxRes && mxRes.cleared && mxRes.cleared.length && mxRes.rule) ? mxRes.rule.reason : '';
            applied = true;
            break;
          } else if (!blockedMsg && val.violations && val.violations.length) {
            blockedMsg = val.violations[0].label;
          }
        }
        if (applied) {
          beep(660, 0.03, 0.025);
        } else {
          pm.capNotice = blockedMsg || '기체 무장 상한에 도달했습니다';
          beep(220, 0.08, 0.035);
        }
      } else if ((e.code === 'Delete' || e.code === 'Backspace') && curSt && !curSt.locked && !curSt.requiredChoice) {
        const empOpt = (curSt.options || []).find((o) => o.wpnId === 'empty' || o.qty <= 0);
        if (empOpt) { pm.selections[curSt.id] = empOpt.key; pm.capNotice = ''; beep(440, 0.04, 0.025); }
      }
      return;
    }
    if (sel.trainingMenu) {
      if (e.code === 'Escape' || e.code === 'KeyT') {
        sel.trainingMenu = false;
        beep(520, 0.05, 0.03);
      } else if (e.code === 'Digit0') {
        let curAcKey = null;
        try {
          const order = selAcOrder(sel.mission === 11 ? 1 : sel.mission);
          const bk = order[sel.ai];
          if (bk) curAcKey = effectiveAcKey(bk, sel.acUp && sel.acUp[sel.ai]);
        } catch (_) { /* 기본 폴백 */ }
        if (curAcKey && typeof getSignatureManeuverForAc === 'function' && getSignatureManeuverForAc(curAcKey)) {
          launchTrainingCourse('SIG_' + curAcKey);
          beep(820, 0.06, 0.04);
        }
      } else if (e.code === 'Digit1') {
        launchTrainingCourse('T0_BFM_ENERGY');
        beep(760, 0.06, 0.035);
      } else if (e.code === 'Digit2') {
        launchTrainingCourse('T0_BFM_OFFENSE');
        beep(760, 0.06, 0.035);
      } else if (e.code === 'Digit3') {
        launchTrainingCourse('T0_BFM_DEFENSE');
        beep(760, 0.06, 0.035);
      }
      return;
    }
    const isArena = sel.mission === 11;
    const effMs = isArena ? (sel.arena.loMission || 1) : sel.mission;
    const order = selAcOrder(isArena ? 1 : sel.mission), n = order.length;
    const acCur = AIRCRAFT[effectiveAcKey(order[sel.ai], sel.acUp[sel.ai])];
    const nl = loadoutsOf(acCur, effMs).length;
    if (e.code === 'KeyI') {
      sel.inspect = !sel.inspect;
      sel.inspectEnemy = false;
      sel.hoverWpn = null;
      sel.inspectYaw = null;
      sel.inspectPitch = 0.35;
      sel.inspectZoom = 1.0;
      beep(sel.inspect ? 680 : 520, 0.06, 0.03);
    }
    else if (e.code === 'KeyE' && sel.inspect) {
      if (typeof hasAnyUnlockedEnemy === 'function' && hasAnyUnlockedEnemy(sel.mission)) {
        sel.inspectEnemy = !sel.inspectEnemy;
        sel.enemyIdx = 0;
        sel.inspectYaw = null;
        sel.inspectPitch = 0.35;
        sel.inspectZoom = 1.0;
        beep(sel.inspectEnemy ? 740 : 580, 0.06, 0.03);
      } else {
        beep(240, 0.08, 0.03);
      }
    }
    else if (e.code === 'KeyE' && !sel.inspect) {
      openPylonEditor();
    }
    else if (e.code === 'KeyM' && !sel.trainingMenu && !sel.pylonModal) {
      if (!sel.demo) sel.demo = { mode: 'off' };
      sel.demo.mode = sel.demo.mode === 'auto' ? 'off' : 'auto';
      beep(sel.demo.mode === 'auto' ? 760 : 520, 0.05, 0.03);
    }
    else if (e.code === 'Escape' && sel.m5DropOpen) {
      sel.m5DropOpen = false;
      beep(520, 0.04, 0.025);
    }
    else if (e.code === 'Escape' && sel.inspect) {
      if (sel.inspectEnemy) {
        sel.inspectEnemy = false;
        beep(580, 0.05, 0.03);
      } else {
        sel.inspect = false;
        sel.hoverWpn = null;
        beep(520, 0.06, 0.03);
      }
    }
    else if (e.code === 'KeyG') {
      toggleSpCampaignMode(false);
    }
    else if (e.code === 'KeyP' && sel.spMode) {
      toggleSpCampaignMode(true);
    }
    else if (e.code === 'KeyM' || e.code === 'Tab') {
      sel.m5DropOpen = false;
      const mOrder = sel.spMode ? [7, 8, 9, 10, 12, 13, 11] : [1, 2, 3, 4, 5, 6, 11];
      const curBase = (sel.mission === 5.5 || sel.mission === 5.6) ? 5 : sel.mission;
      sel.mission = mOrder[(mOrder.indexOf(curBase) + 1) % mOrder.length];
      sel.ai = 0; sel.lo = Array(64).fill(0);
      sel.hoverWpn = null;
    }
    else if (e.code === 'KeyL' && isArena) {
      const mList = [1, 2, 4, 6];
      sel.arena.loMission = mList[(mList.indexOf(sel.arena.loMission || 1) + 1) % mList.length];
      sel.lo[sel.ai] = 0;
      sel.hoverWpn = null;
      beep(620, 0.04, 0.03);
    }
    else if (e.code === 'KeyQ') {
      if (typeof canEquipDropTank === 'function' && canEquipDropTank(acCur, sel.mission)) {
        if (!sel.dropTank) sel.dropTank = Array(64).fill(false);
        sel.dropTank[sel.ai] = !sel.dropTank[sel.ai];
        beep(sel.dropTank[sel.ai] ? 740 : 520, 0.05, 0.03);
      }
    }
    else if (e.code === 'KeyF') {
      const idx = DIFF_ORDER.indexOf(sel.diff || 'normal');
      sel.diff = DIFF_ORDER[(idx + 1) % DIFF_ORDER.length];
      setDifficulty(sel.diff);
    }
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      if (sel.inspect && sel.inspectEnemy && typeof getEnemyInspectList === 'function') {
        const elist = getEnemyInspectList(sel.mission);
        const uIndices = elist.map((it, idx) => (MISSION_CLEARS[it.clearKey] ? idx : -1)).filter((idx) => idx >= 0);
        if (uIndices.length > 0) {
          const curPos = Math.max(0, uIndices.indexOf(sel.enemyIdx));
          sel.enemyIdx = uIndices[(curPos + uIndices.length - 1) % uIndices.length];
          beep(620, 0.04, 0.025);
        }
      } else {
        sel.ai = (sel.ai + n - 1) % n; sel.hoverWpn = null;
      }
    }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      if (sel.inspect && sel.inspectEnemy && typeof getEnemyInspectList === 'function') {
        const elist = getEnemyInspectList(sel.mission);
        const uIndices = elist.map((it, idx) => (MISSION_CLEARS[it.clearKey] ? idx : -1)).filter((idx) => idx >= 0);
        if (uIndices.length > 0) {
          const curPos = Math.max(0, uIndices.indexOf(sel.enemyIdx));
          sel.enemyIdx = uIndices[(curPos + 1) % uIndices.length];
          beep(620, 0.04, 0.025);
        }
      } else {
        sel.ai = (sel.ai + 1) % n; sel.hoverWpn = null;
      }
    }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { deactivateCustomPylons(acCur.key, effMs); sel.lo[sel.ai] = (sel.lo[sel.ai] + nl - 1) % nl; sel.hoverWpn = null; }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { deactivateCustomPylons(acCur.key, effMs); sel.lo[sel.ai] = (sel.lo[sel.ai] + 1) % nl; sel.hoverWpn = null; }
    else if (/^Digit[1-9]$/.test(e.code) && +e.code.slice(5) <= nl) { deactivateCustomPylons(acCur.key, effMs); sel.lo[sel.ai] = +e.code.slice(5) - 1; sel.hoverWpn = null; }
    else if (e.code === 'KeyN' && typeof openTechTreeModal === 'function') {
      sel.inspect = false;
      sel.hoverWpn = null;
      openTechTreeModal();
    }
    else if (e.code === 'KeyV' && typeof openWingmanModal === 'function') {
      sel.inspect = false;
      sel.hoverWpn = null;
      openWingmanModal();
    }
    else if (e.code === 'KeyL' && typeof openMultiplayerModal === 'function') {
      sel.inspect = false;
      sel.hoverWpn = null;
      openMultiplayerModal();
    }
    else if (e.code === 'KeyB' && typeof openBattlePassModal === 'function') {
      sel.inspect = false;
      sel.hoverWpn = null;
      openBattlePassModal();
    }
    else if (e.code === 'KeyT' && typeof TRAINING_COURSES !== 'undefined') {
      sel.trainingMenu = true;
      sel.inspect = false;
      sel.hoverWpn = null;
      beep(680, 0.05, 0.03);
    }
    else if (e.code === 'KeyC' && typeof loadPersistedCheckpoint === 'function' && loadPersistedCheckpoint()) {
      try {
        resumePersistedCheckpoint();
      } catch (err) {
        console.error('[Checkpoint] Failed to resume corrupted checkpoint:', err);
        if (typeof clearPersistedCheckpoint === 'function') clearPersistedCheckpoint();
      }
    }
    else if (e.code === 'Enter') {
      sel.inspect = false;
      sel.trainingMenu = false;
      sel.m5DropOpen = false;
      view.map = false; view.mapZoom = 1; view.mapCenter = null;
      setWorld(mk()); thr = W.player.thr; CAM.init = false;
      if (!startStory('intro', W)) briefing = false;
    }
    return;
  }
  if (W.cutscene) {
    if (W.cutscene.skippable && (e.code === 'Space' || e.code === 'Escape')) {
      e.preventDefault();
      if (typeof skipActiveCutscene === 'function' && skipActiveCutscene(W)) {
        beep(740, 0.05, 0.04);
      }
    }
    return;
  }
  if (W.tutorial) {
    if (e.code === 'Space' || e.code === 'Enter') {
      if (typeof advanceTutorial === 'function') advanceTutorial(W);
      beep(720, 0.04, 0.03);
      return;
    }
    if (e.code === 'Escape') {
      if (typeof skipTutorial === 'function') skipTutorial(W);
      beep(520, 0.04, 0.03);
      return;
    }
  }
  if (W.eject && W.eject.choosing && !view.paused && /^(Digit|Numpad)[12]$/.test(e.code)) {
    e.preventDefault();
    if (chooseRescueHeli(W, Number(e.code.slice(-1)) - 1)) beep(880, 0.06, 0.04);
    return;
  }
  if (e.code === 'Escape' && !W.over && !W.cutscene) {
    e.preventDefault();
    if (W.isMultiplayer) {
      if (view.map) view.map = false;
      return;
    }
    togglePauseMenu();
    return;
  }
  if (view.paused && !W.over) {
    if (e.code === 'KeyP') { e.preventDefault(); togglePauseMenu(false); }
    else if (e.code === 'KeyH') document.getElementById('help').classList.toggle('hide');
    return;
  }
  if (e.code === 'Tab' && !W.over && W.radioCur) { W.radioCur = null; return; }
  if (W.isTraining && e.code === 'Backspace') { e.preventDefault(); restart(); return; }
  if (W.isTraining && W.trainingCourse && W.trainingCourse.isBfmCourse && !W.over && e.code === 'F7') {
    e.preventDefault();
    if (typeof resetCurrentBfmStep === 'function') resetCurrentBfmStep(W);
    beep(660, 0.06, 0.035);
    return;
  }
  if (W.over === 'CLEAR' && !W.isTraining && e.code === 'KeyT') {
    const tr = typeof getUnlockedTrainingAfterMission === 'function' ? getUnlockedTrainingAfterMission(W) : null;
    if (tr) { launchTrainingCourse(tr.key); return; }
  }

  // [아레나 / 프리플라이트 인게임 전용 단축키]
  if (W.mission === 11) {
    if (e.code === 'F7') {
      W.over = null; W.phase = 'COMBAT'; P.alive = true; P.hp = P.ac.hp;
      resupplyArenaPlayer(W);
      spawnArenaEntities(W, W.arenaWave || 1);
      call(W, 'ARENA RESPAWN & RESUPPLY', '#7dff8a');
      msg(W, '적기·표적 재배치 및 내 기체 무장·체력 완전 복구 완료!', 3.5);
      beep(780, 0.07, 0.04);
      return;
    }
    if (e.code === 'F8') {
      W.arenaInfAmmo = !W.arenaInfAmmo;
      sel.arena.infAmmo = W.arenaInfAmmo;
      if (W.arenaInfAmmo) resupplyArenaPlayer(W);
      call(W, `INFINITE AMMO & FUEL: ${W.arenaInfAmmo ? 'ON' : 'OFF'}`, W.arenaInfAmmo ? '#7dff8a' : '#fa4');
      return;
    }
    if (e.code === 'F9') {
      W.god = !W.god;
      sel.arena.god = W.god;
      call(W, `GOD MODE: ${W.god ? 'ON' : 'OFF'}`, W.god ? '#ffd24a' : '#fa4');
      return;
    }
    if (e.code === 'Backspace') {
      e.preventDefault();
      restart();
      return;
    }
  }

  // [미션 4.5 전용] B61-12 35자리 EAM 신관 해제 코드 입력 처리
  if (!W.over && !view.map && P && P.hasB61 && P.pal && P.pal.active && !P.pal.armed && !P.pal.lockedOut && P.wsel === 5) {
    const pal = P.pal;
    let expect = pal.code[pal.typedLen];
    const pressed = (e.key || '').toUpperCase();
    const isMinus = e.code === 'Minus' || e.code === 'NumpadSubtract' || pressed === '-';
    if (pal.isNeutral && expect) {
      const nextAfterHyphen = (expect === '-' && pal.code[pal.typedLen + 1]) ? pal.code[pal.typedLen + 1].toUpperCase() : null;
      if ((expect === '-' && isMinus) || pressed === expect.toUpperCase() || (nextAfterHyphen && pressed === nextAfterHyphen)) {
        if (nextAfterHyphen && pressed === nextAfterHyphen && !isMinus) pal.typedLen += 2;
        else pal.typedLen += 1;
        if (pal.code[pal.typedLen] === '-') pal.typedLen++;
        beep(920, 0.03, 0.03);
        if (pal.typedLen >= pal.code.length) {
          pal.active = false;
          pal.armed = true;
          pal.dropTimer = MISSION45.palDropWindow;
          beep(1320, 0.15, 0.06);
          call(W, 'B61-12 ARMED — DROP WITHIN 35s!', '#ff3a3a');
          msg(W, `35자리 EAM 신관 인증 완료! ${MISSION45.palDropWindow}초 이내에 목표 복합단지에 투하하십시오!`, 5);
          if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'palArmed', true);
        }
        e.preventDefault();
        return;
      }
    }
  }
  if (e.code === 'KeyL' && W.mission === 8 && W.sub && !W.sub.detected && typeof toggleMad === 'function') {
    toggleMad(W);
    return;
  }
  if (e.code === 'ShiftRight' || (e.key === 'Shift' && e.location === 2) || (e.key === 'Enter' && !W.over) || (e.code === 'KeyL')) {
    if (P.ac && P.ac.hasTgp && !(W.kh29Guide && W.kh29Guide.alive)) { lockTgpArea(W); return; }
    lockKh29(W);
    return;
  }
  // 엔진 화재 대응 단축키: Shift+F (엔진 소화기 - 즉시 소화·엔진 포기), Shift+1~6 (개별 엔진 연료 차단/재시동)
  if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && P && P.alive) {
    if (e.code === 'KeyO' && typeof toggleLaserRanger === 'function') {
      e.preventDefault();
      if (toggleLaserRanger(W)) beep(P.lrfOn ? 990 : 500, 0.05, 0.035);
      return;
    }
    if (e.code === 'KeyF' && typeof triggerPlayerEngineExtinguisher === 'function') {
      e.preventDefault();
      if (triggerPlayerEngineExtinguisher(W, P)) beep(880, 0.08, 0.04);
      return;
    }
    if (/^Digit[1-6]$/.test(e.code) && typeof togglePlayerEngineFuelCut === 'function') {
      const slotNum = parseInt(e.code.slice(5), 10);
      const maxEng = (typeof getPlayerEngineCount === 'function') ? getPlayerEngineCount(P) : 2;
      if (slotNum <= maxEng) {
        e.preventDefault();
        if (togglePlayerEngineFuelCut(W, P, slotNum)) beep(540, 0.05, 0.035);
        return;
      }
    }
  }
  switch (e.code) {
    case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit5': selectWeapon(W, +e.code.slice(5)); break;
    case 'Digit4':
      if (P && P.ac && P.ac.hasRearTurret && typeof toggleRearTurretAuto === 'function') toggleRearTurretAuto(W);
      else selectWeapon(W, 4);
      break;
    case 'Equal': case 'NumpadAdd':
      if (typeof toggleRearTurretManual === 'function') toggleRearTurretManual(W, view);
      break;
    case 'Backquote':
      if (typeof toggleTwsSalvo === 'function') toggleTwsSalvo(W);
      break;
    case 'KeyU':
      if (P && P.ac && P.ac.hasRearTurret && typeof reloadRearTurretEarly === 'function') reloadRearTurretEarly(W);
      else if (P && P.isAc130 && typeof toggleAc130ShellMode === 'function') toggleAc130ShellMode(W, P);
      else if (typeof toggleTwsSalvo === 'function') toggleTwsSalvo(W);
      break;
    case 'Digit0':
      if (e.shiftKey && P && P.ac && P.ac.mig25MachLimit) {
        P.mig25LimiterOff = !P.mig25LimiterOff;
        if (P.mig25LimiterOff) {
          call(W, '⚠ MACH 3.0 LIMITER OVERRIDE (MAX M3.2 · ENGINE OVERHEAT RISK)', '#ff5533');
          msg(W, 'MiG-25RB 마하 3.0 속도 리미터 해제! 마하 3.2까지 가속 가능하지만 초과 시 엔진 손상 및 화재 위험!', 3.2);
        } else {
          call(W, 'MACH 3.0 LIMITER ENGAGED', '#7dff8a');
          msg(W, 'MiG-25RB 마하 3.0 자동 속도 리미터 재가동', 2.0);
        }
      } else if (P && P.ac && P.ac.bellyEml) {
        // XFA-27 Rail: 0번 짧게 = 특수 레일건 선택(키를 뗄 때), 0번 길게 = 복부 EML 발사 (stepRailExtras에서 판정)
        if (!e.repeat && P.d0Down == null) { P.d0Down = W.t; P.d0Fired = false; }
      } else {
        selectWeapon(W, 0);
      }
      break;
    case 'Digit6': selectWeapon(W, 6); break;
    case 'Digit7': selectWeapon(W, 7); break;
    case 'Digit8': selectWeapon(W, 8); break;
    case 'Digit9': selectWeapon(W, 9); break;
    case 'F1': e.preventDefault(); if (!W.isMultiplayer) wingCommand(W, 1); break;
    case 'F2': e.preventDefault(); if (!W.isMultiplayer) wingCommand(W, 2); break;
    case 'F3': e.preventDefault(); if (!W.isMultiplayer) wingCommand(W, 3); break;
    case 'F4': e.preventDefault(); if (!W.isMultiplayer) wingCommand(W, 4); break;
    case 'F6': e.preventDefault(); if (!W.isMultiplayer) wingCommand(W, 5); break;
    case 'F7': case 'Minus': case 'NumpadSubtract':
      e.preventDefault();
      if (typeof toggleCcrpArm === 'function') {
        toggleCcrpArm(W);
        if (P && P.hasCcrp) beep(P.ccrp && P.ccrp.armed ? 880 : 520, 0.05, 0.035);
      }
      break;
    case 'F8': case 'PageUp': case 'Numpad7':
      e.preventDefault();
      if (P && P.hasCcrp && typeof cycleCcrpQty === 'function') {
        cycleCcrpQty(W);
        beep(740, 0.035, 0.03);
      }
      break;
    case 'Home': case 'Numpad9':
      // 광학 위장 켜기/끄기 (XFA-33 계열, sim/optical_camo.js)
      e.preventDefault();
      if (typeof toggleOpticalCamo === 'function') toggleOpticalCamo(W);
      break;
    case 'F9': case 'PageDown': case 'Numpad8':
      e.preventDefault();
      if (P && P.hasCcrp && typeof cycleCcrpSpacing === 'function') {
        cycleCcrpSpacing(W);
        beep(660, 0.035, 0.03);
      }
      break;
    case 'Numpad1': case 'Numpad2': case 'Numpad3': case 'Numpad4': case 'Numpad5':
      if (!W.isMultiplayer) wingCommand(W, +e.code.slice(6));
      break;
    case 'Numpad6':
      if (!W.isMultiplayer && typeof cycleWingmanEmcon === 'function' && cycleWingmanEmcon(W)) beep(700, 0.05, 0.035);
      break;
    case 'Quote': case 'Slash': case 'NumpadDecimal':
      e.preventDefault();
      if (!W.isMultiplayer && typeof cycleWingmanSelect === 'function') cycleWingmanSelect(W);
      break;
    case 'KeyN':
      if (P && P.ac && P.ac.swing) cycleSweep(W);
      else if (typeof cycleGen6TraitMode === 'function' && cycleGen6TraitMode(W)) beep(740, 0.04, 0.035);
      break;
    case 'Backslash': case 'Numpad0': case 'Semicolon':
      if (P && P.hasTfr && typeof toggleTfrMode === 'function') toggleTfrMode(W);
      else if (P && !P.hasTfr) msg(W, 'TFR 미탑재 기체입니다 (Su-24M / Su-34 / B-1B / X-40 / CFA-44 / PW-Mk.I 전용)', 1.5);
      break;
    case 'KeyK': case 'BracketRight': if (typeof cycleFlap === 'function') cycleFlap(W, 1); break;
    case 'BracketLeft': if (typeof cycleFlap === 'function') cycleFlap(W, -1); break;
    case 'KeyF': if (P.alive) (typeof triggerPlayerCM === 'function' ? triggerPlayerCM(W, P) : dropCM(W, P)); break;
    case 'Comma': if (P.alive && typeof cycleCmMode === 'function') { cycleCmMode(W); beep(680, 0.035, 0.03); } break;
    case 'Period': if (P.alive && typeof toggleCmProg === 'function') { toggleCmProg(W); beep(P.cmProg === 'BURST' ? 820 : 540, 0.04, 0.03); } break;
    case 'KeyT': cycleTarget(W); break;
    case 'KeyE':
      if (W.over && !W.isTraining && !W.isMultiplayer && typeof openReplayStudio === 'function') {
        const rec = W.lastReplayRecord || (typeof finalizeAndSaveSortieReplay === 'function' ? finalizeAndSaveSortieReplay(W) : null);
        if (rec) openReplayStudio(rec, false);
        break;
      }
      break;
    case 'KeyR':
      e.preventDefault();
      if (!W.isMultiplayer && W.over === 'BRANCH_ESF') { retryMission5FromBranch(); break; }
      if (!W.isMultiplayer && W.over && W.over !== 'CLEAR') { restart(); break; }
      if (P && P.ac && P.ac.isRecon && !e.ctrlKey && !e.metaKey && !e.shiftKey && typeof toggleReconPod === 'function') {
        toggleReconPod(W);
      } else if (e.ctrlKey || e.metaKey || e.shiftKey) {
        lockAllStt(W);
      } else {
        pressR(W);
      }
      break;
    case 'KeyY': dropTws(W); break;
    case 'KeyI': toggleRadarSensor(W); break;
    case 'KeyO': { // IR 무장(케이지드 제외) 선택 중: IR 시커 모드 순환(MAN→HOLD→SCAN), 그 외에는 I와 같은 레이더 센서 토글
      const irKeyRes = (typeof handleIrModeKey === 'function') ? handleIrModeKey(W) : (toggleRadarSensor(W), 'RADAR');
      if (irKeyRes === 'SWEEP') beep(P.radar.sweep ? 880 : 620, 0.04, 0.03);
      if (irKeyRes === 'IR') beep(P.irMode === 'MAN' ? 520 : P.irMode === 'HOLD' ? 760 : 940, 0.04, 0.03);
      break;
    }
    case 'KeyV':
      if (!W.isMultiplayer && W.over === 'CLEAR') startStory('outro', W);
      else if (P && P.ac && P.ac.isHeli && typeof toggleHeliAutoHover === 'function') toggleHeliAutoHover(W);
      else toggleFcs(W);
      break;
    case 'KeyX':
      if (P && P.ac && P.ac.isHeli && typeof triggerHeliTacticalAction === 'function') triggerHeliTacticalAction(W, e.shiftKey);
      else toggleTvc(W);
      break;
    case 'KeyZ': case 'CapsLock': toggleAb(W); break;
    case 'KeyG':
      if (e.shiftKey && typeof toggleAutoLand === 'function') toggleAutoLand(W);
      else toggleGear(W);
      break;
    case 'KeyM':
      view.map = !view.map;
      if (!view.map) { view.mapZoom = 1; view.mapCenter = null; }
      break;
    case 'KeyJ':
      if (P && !hasJettisonableStores(P) && P.ac) {
        if (P.ac.hasJammer) toggleJam(W);
        else if (P.ac.towedDecoy && typeof toggleTowedDecoy === 'function') toggleTowedDecoy(W);
      }
      break;
    case 'KeyC':
      if (view.map) {
        P.sdbPts = [];
        P.kh29Pt = null;
        P.tfrRoute = null; P.tfrAutoLine = null;
        P.tfrDestReached = false;
        P.tfrDestDist = null;
        P.tfrDestBrg = null;
        msg(W, P.hasSdb ? (sdbSpec(P).name + ' 다중 타겟 핀 및 전술 핑 초기화 완료') : (P.hasTfr ? '전술 핑 / TFR 최종 목적지 초기화 완료' : '전술 핑 초기화 완료'), 2);
      } else if (!W.isMultiplayer && W.over && W.over !== 'CLEAR' && W.checkpoint && W.checkpoint.saved) retryFromCheckpoint();
      else if (e.shiftKey) {
        view.padlock = !view.padlock;
        msg(W, view.padlock ? '표적 추적 시점 ON — 지정 표적(없으면 근처 적기)을 계속 주시합니다' : '표적 추적 시점 OFF', 2);
      } else view.mode = view.mode === 'chase' ? 'cockpit' : 'chase';
      break;
    case 'KeyP': togglePauseMenu(); break;
    case 'KeyH': document.getElementById('help').classList.toggle('hide'); break;
    case 'Backspace':   // End 가 없거나 조합키인 키보드용
    case 'End':
      e.preventDefault();
      if (!e.repeat && typeof handleEjectKey === 'function') handleEjectKey(W);
      break;
    case 'Enter':
      if (W.over && !W.isMultiplayer) {
        if (W.over === 'BRANCH_ESF') launchMission56();
        else if (W.over !== 'CLEAR' && W.checkpoint && W.checkpoint.saved) retryFromCheckpoint();
        else restart();
      }
      break;
  }
});
let mouseDown = false;
function toggleMapZoom(mx, my) {
  if (!view.mapZoom || view.mapZoom === 1) {
    view.mapCenter = mapToWorld(W, view, mx, my);
    view.mapZoom = 10;
  } else {
    view.mapZoom = 1;
    view.mapCenter = null;
  }
}
const mapPointer = (e) => {
  const rect = canvas.getBoundingClientRect();
  return [(e.clientX - rect.left) * view.w / rect.width, (e.clientY - rect.top) * view.h / rect.height];
};
// 커서가 지나간 자리를 그대로 경로로 모은다
window.addEventListener('mousemove', (e) => {
  const d = view.routeDrag;
  if (!d || !view.map) return;
  const [mx, my] = mapPointer(e);
  if (Math.hypot(mx - d.lx, my - d.ly) < 4) return;
  d.lx = mx; d.ly = my;
  d.moved = Math.max(d.moved, Math.hypot(mx - d.x, my - d.y));
  d.pts.push(mapToWorld(W, view, mx, my));
});
window.addEventListener('mouseup', (e) => {
  const d = view.routeDrag;
  if (!d || e.button !== 2) return;
  view.routeDrag = null;
  if (!view.map || !W || !W.player) return;
  const [mx, my] = mapPointer(e);
  if (Math.max(d.moved, Math.hypot(mx - d.x, my - d.y)) < 10) { toggleMapZoom(d.x, d.y); return; }
  d.pts.push(mapToWorld(W, view, mx, my));
  const P = W.player, route = makeTfrRoute(d.pts);
  if (!route) { msg(W, 'TFR 경로가 너무 짧습니다 (500m 이상)', 2); return; }
  P.tfrRoute = route;
  P.tfrOffset = 0; P.tfrOffsetWant = 0; P.tfrDestReached = false;
  msg(W, `TFR 경로 설정 — ${(route.len / 1000).toFixed(1)}km (C키 해제)${P.tfrOn ? '' : ' · \\ 키로 TFR 가동'}`, 3.2);
});
canvas.addEventListener('mousemove', (e) => {
  if (typeof REPLAY_UI !== 'undefined' && REPLAY_UI.active) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    if (typeof handleReplayStudioMouseMove === 'function') handleReplayStudioMouseMove(mx, my);
    return;
  }
  if (story.active) return;
  if (view.paused && !briefing && !(W && W.over)) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    if (handlePauseMouseMove(mx, my)) return;
  }
  if (briefing && sel.inspect) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    if (sel.draggingModel) {
      const baseYaw = sel.inspectYaw != null ? sel.inspectYaw : sel.t * 0.55;
      sel.inspectYaw = baseYaw + e.movementX * 0.012;
      sel.inspectPitch = clamp((sel.inspectPitch || 0.35) + e.movementY * 0.008, -0.45, 1.15);
      return;
    }
    for (const h of (sel.wpnHits || [])) {
      if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
        sel.hoverWpn = h.key;
        break;
      }
    }
    return;
  }
  if (W && W.isMultiplayer && W.mpBaseAa && W.mpBaseAa.active) {
    const aa = W.mpBaseAa;
    const sens = (aa.mode === 'SAM' && aa.samZoom) ? 0.0014 : 0.0028;
    if (Math.abs(e.movementX) > 0 || Math.abs(e.movementY) > 0) {
      aa.yaw += e.movementX * sens;
      aa.pitch = clamp(aa.pitch - e.movementY * sens, -0.05, 1.38);
    }
    return;
  }
  if (W && W.player && W.player.isSurface && W.player.alive && !view.map) {
    const sens = W.player.surfZoom ? 0.0012 : 0.0026;
    if (Math.abs(e.movementX) > 0 || Math.abs(e.movementY) > 0) {
      inp.turretYawDelta = (inp.turretYawDelta || 0) + e.movementX * sens;
      inp.turretPitchDelta = (inp.turretPitchDelta || 0) - e.movementY * sens;
    }
    return;
  }
  if (W && W.player && W.player.alive && ((W.player.turret && W.player.turret.mode === 'MANUAL') || (typeof isAc130GunnerMode === 'function' && isAc130GunnerMode(W.player)))) {
    const isAc130G = typeof isAc130GunnerMode === 'function' && isAc130GunnerMode(W.player);
    const tr = isAc130G ? (typeof initAc130Turret === 'function' ? initAc130Turret(W.player) : W.player.ac130Turret) : W.player.turret;
    const S = isAc130G ? (typeof AC130_WEAPONS_SPEC !== 'undefined' ? AC130_WEAPONS_SPEC : { halfArcDeg: 45 }) : ((W.player.ac && W.player.ac.turretSpec) || (typeof TU22_TURRET_SPEC !== 'undefined' ? TU22_TURRET_SPEC : { halfArcDeg: 30 }));
    const maxRad = (S.halfArcDeg || 30) * D2R;
    if (Math.abs(e.movementX) > 0 || Math.abs(e.movementY) > 0) {
      tr.cmdYaw = clamp(tr.cmdYaw + e.movementX * 0.11 * D2R, -maxRad, maxRad);
      tr.cmdPitch = clamp(tr.cmdPitch - e.movementY * 0.11 * D2R, -maxRad, maxRad);
    } else {
      const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
      const nx = (mx - view.w * 0.5) / (view.h * 0.42), ny = (view.h * 0.5 - my) / (view.h * 0.42);
      tr.cmdYaw = clamp(nx * maxRad, -maxRad, maxRad);
      tr.cmdPitch = clamp(ny * maxRad, -maxRad, maxRad);
    }
    const hyp = Math.hypot(tr.cmdYaw, tr.cmdPitch);
    if (hyp > maxRad) { tr.cmdYaw *= maxRad / hyp; tr.cmdPitch *= maxRad / hyp; }
    return;
  }
  if (view.look) {
    const agmActive = W.player.wsel === 6 && (typeof isAgmActiveOnSlot6 === 'function' ? isAgmActiveOnSlot6(W.player) : W.player.hasAgm);
    const sens = 0.15 * (agmActive ? AGM.lookSensMul : 1);
    view.lookYaw = clamp(view.lookYaw + e.movementX * sens * D2R, -2.8, 2.8); view.lookPitch = clamp(view.lookPitch - e.movementY * sens * D2R, -1.3, 1.3); return;
  }
  pickTrack(W, e.offsetX * view.w / canvas.clientWidth, e.offsetY * view.h / canvas.clientHeight);
});
canvas.addEventListener('wheel', (e) => {
  if (typeof REPLAY_UI !== 'undefined' && REPLAY_UI.active) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    if (typeof handleReplayStudioWheel === 'function' && handleReplayStudioWheel(mx, my, e.deltaY)) {
      e.preventDefault();
      return;
    }
  }
  if (briefing && sel.inspect) {
    e.preventDefault();
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    const fb = !sel.inspectEnemy && sel.flavorBox;
    const wb = !sel.inspectEnemy && sel.wpnDescBox;
    if (fb && (sel.flavorScrollMax || 0) > 0 && mx >= fb.x && mx <= fb.x + fb.w && my >= fb.y && my <= fb.y + fb.h) {
      sel.flavorScrollY = clamp((sel.flavorScrollY || 0) + Math.sign(e.deltaY) * 44, 0, sel.flavorScrollMax);
    } else if (wb && (sel.wpnScrollMax || 0) > 0 && mx >= wb.x && mx <= wb.x + wb.w && my >= wb.y && my <= wb.y + wb.h) {
      sel.wpnScrollY = clamp((sel.wpnScrollY || 0) + Math.sign(e.deltaY) * 44, 0, sel.wpnScrollMax);
    } else {
      sel.inspectZoom = clamp((sel.inspectZoom || 1.0) * (e.deltaY < 0 ? 1.12 : 0.89), 0.55, 2.2);
    }
  }
}, { passive: false });
window.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (typeof isBgmManagerOpen === 'function' && isBgmManagerOpen()) return;
  if (typeof isTechTreeOpen === 'function' && isTechTreeOpen()) return;
  if (typeof isWingmanModalOpen === 'function' && isWingmanModalOpen()) return;
  if (typeof isMultiplayerModalOpen === 'function' && isMultiplayerModalOpen()) return;
  if (typeof isBattlePassModalOpen === 'function' && isBattlePassModalOpen()) return;
  if (typeof BGM !== 'undefined') BGM.unlockFromUserGesture();
  if (typeof REPLAY_UI !== 'undefined' && (REPLAY_UI.active || REPLAY_UI.archiveOpen)) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    if (typeof handleReplayStudioClick === 'function' && handleReplayStudioClick(mx, my)) return;
  }
  if (story.active) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    for (const h of (story.hits || [])) {
      if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
        if (h.act === 'skip') finishStory();
        else advanceStory();
        return;
      }
    }
    if (e.button === 0) advanceStory();
    return;
  }
  if (briefing) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    if (sel.resetModal) {
      sel.resetModal = false;
      sel.resetTyped = 0;
      beep(240, 0.08, 0.03);
      return;
    }
    if (sel.trainingMenu) {
      let handled = false;
      for (const h of (sel.trainingHits || [])) {
        if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
          handled = true;
          if (h.act === 'closeTrainingMenu') {
            sel.trainingMenu = false;
            beep(520, 0.05, 0.03);
          } else if (h.act === 'startTraining' && h.courseKey) {
            launchTrainingCourse(h.courseKey);
            beep(760, 0.06, 0.035);
          }
          break;
        }
      }
      if (!handled) {
        const mw = Math.min(980, view.w - 44), mh = Math.min(710, view.h - 28);
        const bx = (view.w - mw) / 2, by = (view.h - mh) / 2;
        if (mx < bx || mx > bx + mw || my < by || my > by + mh) {
          sel.trainingMenu = false;
          beep(520, 0.05, 0.03);
        }
      }
      return;
    }
    const handleDemoAct = (h) => {
      if (!sel.demo) sel.demo = { mode: 'off', gear: false, brake: false, sweep: false, vtol: false, tvc: false, reverser: false, x02fold: false };
      if (h.act === 'demoSetOff') {
        sel.demo.mode = 'off';
        sel.demo.gear = sel.demo.brake = sel.demo.sweep = sel.demo.vtol = sel.demo.tvc = sel.demo.reverser = sel.demo.x02fold = false;
        beep(480, 0.04, 0.025);
        return true;
      }
      if (h.act === 'demoToggleAuto') {
        sel.demo.mode = sel.demo.mode === 'auto' ? 'off' : 'auto';
        beep(sel.demo.mode === 'auto' ? 760 : 520, 0.05, 0.03);
        return true;
      }
      if (h.act === 'demoToggle' && h.demoKey) {
        if (sel.demo.mode !== 'manual') {
          sel.demo.mode = 'manual';
          sel.demo.gear = sel.demo.brake = sel.demo.sweep = sel.demo.vtol = sel.demo.tvc = sel.demo.reverser = sel.demo.x02fold = false;
        }
        sel.demo[h.demoKey] = !sel.demo[h.demoKey];
        const anyOn = sel.demo.gear || sel.demo.brake || sel.demo.sweep || sel.demo.vtol || sel.demo.tvc || sel.demo.reverser || sel.demo.x02fold;
        if (!anyOn) sel.demo.mode = 'off';
        beep(sel.demo[h.demoKey] ? 680 : 500, 0.04, 0.025);
        return true;
      }
      return false;
    };
    if (sel.inspect) {
      let hitWpnBtn = false;
      for (const h of (sel.wpnHits || [])) {
        if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
          hitWpnBtn = true;
          if (handleDemoAct(h)) {
            // handled
          } else if (h.act === 'closeInspect') {
            sel.inspect = false; sel.inspectEnemy = false; sel.hoverWpn = null; beep(520, 0.06, 0.03);
          } else if (h.act === 'toggleEnemyInspect') {
            sel.inspectEnemy = !sel.inspectEnemy;
            sel.enemyIdx = 0;
            sel.inspectYaw = null;
            beep(sel.inspectEnemy ? 740 : 580, 0.06, 0.03);
          } else if (h.act === 'selectEnemyIdx') {
            sel.enemyIdx = h.enemyIdx;
            sel.inspectYaw = null;
            beep(640, 0.04, 0.025);
          } else if (h.key) {
            sel.hoverWpn = h.key;
          }
          break;
        }
      }
      if (!hitWpnBtn && mx >= 32 && mx <= 32 + Math.floor(view.w * 0.43) && my >= 86 && my <= view.h - 52) {
        if (sel.inspectYaw == null) sel.inspectYaw = sel.t * 0.55;
        sel.draggingModel = true;
      }
      return;
    }
    let hitMatched = false;
    for (let i = sel.hits.length - 1; i >= 0; i--) {
      const h = sel.hits[i];
      if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
        hitMatched = true;
        if (handleDemoAct(h)) break;
        if (h.act === 'm5DropPick') {
          if (!h.unlocked) {
            beep(240, 0.08, 0.03);
          } else {
            sel.m5DropOpen = false;
            if (sel.mission !== h.msVal) {
              sel.mission = h.msVal; sel.ai = 0; sel.lo = Array(64).fill(0); sel.hoverWpn = null;
            }
            beep(680, 0.05, 0.03);
          }
          break;
        }
        if (h.act === 'm5DualEpilogue') {
          sel.m5DropOpen = false;
          startStory('m5_dual_epilogue', W);
          break;
        }
        if (!(h.ms === 5 && !sel.spMode)) sel.m5DropOpen = false;
        if (h.arenaAct) {
          handleArenaSettingAct(h.arenaAct);
        } else if (h.arenaLoM) {
          sel.arena.loMission = h.arenaLoM;
          sel.lo[sel.ai] = 0;
          sel.hoverWpn = null;
          beep(620, 0.04, 0.03);
        } else if (h.act === 'inspect') {
          sel.inspect = true; sel.hoverWpn = null; sel.inspectYaw = null; sel.inspectPitch = 0.35; sel.inspectZoom = 1.0;
          beep(680, 0.06, 0.03);
        } else if (h.act === 'openPylonEditor') {
          openPylonEditor();
        } else if (h.act === 'usePresetMode') {
          const curInfo = getCurrentHangarAcAndMission();
          deactivateCustomPylons(curInfo.acKey, curInfo.effMs);
          beep(520, 0.04, 0.03);
        } else if (h.act === 'sp2P2Prev') {
          const curInfo = getCurrentHangarAcAndMission();
          cycleSp2Phase2Preset(curInfo.acKey, -1);
        } else if (h.act === 'sp2P2Next') {
          const curInfo = getCurrentHangarAcAndMission();
          cycleSp2Phase2Preset(curInfo.acKey, 1);
        } else if (h.act === 'pylonSelectStation' && sel.pylonModal) {
          sel.pylonModal.stationIdx = h.stationIdx;
          beep(580, 0.03, 0.025);
        } else if (h.act === 'pylonPickOpt' && sel.pylonModal) {
          const pm = sel.pylonModal;
          const acM = AIRCRAFT[pm.acKey] || AIRCRAFT.f16;
          const schemaM = typeof getPylonSchema === 'function' ? getPylonSchema(acM, pm.effMs) : null;
          const curSt = schemaM && schemaM.stations && schemaM.stations[pm.stationIdx || 0];
          const pickedOpt = curSt && curSt.options && curSt.options[h.optIdx];
          if (curSt && !curSt.locked && pickedOpt) {
            let candSel = Object.assign({}, pm.selections, { [curSt.id]: pickedOpt.key });
            let mxRes = null;
            if (typeof enforcePylonMutualExclusion === 'function') {
              mxRes = enforcePylonMutualExclusion(acM, candSel, curSt.id, pm.effMs);
              candSel = mxRes.selections;
            }
            const val = typeof validatePylonSelection === 'function'
              ? validatePylonSelection(acM, candSel, pm.effMs, schemaM)
              : { ok: true, violations: [] };
            if (!val.ok && pickedOpt.wpnId !== 'empty' && pickedOpt.qty > 0) {
              pm.capNotice = (val.violations && val.violations[0] && val.violations[0].label) || '기체 무장 상한을 초과했습니다';
              beep(220, 0.08, 0.035);
            } else {
              pm.selections = candSel;
              pm.capNotice = '';
              pm.mutexNotice = (mxRes && mxRes.cleared && mxRes.cleared.length && mxRes.rule) ? mxRes.rule.reason : '';
              beep(700, 0.035, 0.03);
            }
          }
        } else if (h.act === 'pylonImportPreset' && sel.pylonModal) {
          const pm = sel.pylonModal;
          const acM = AIRCRAFT[pm.acKey] || AIRCRAFT.f16;
          const pList = loadoutsOf(acM, pm.effMs);
          const pL = pList[clamp(h.presetIdx || 0, 0, pList.length - 1)];
          if (pL && typeof presetToPylonConfig === 'function') {
            pm.selections = presetToPylonConfig(acM, pL, pm.effMs, false);
            pm.capNotice = '';
            pm.mutexNotice = '';
            beep(720, 0.05, 0.03);
          }
        } else if (h.act === 'pylonClearAll' && sel.pylonModal) {
          const pm = sel.pylonModal;
          const acM = AIRCRAFT[pm.acKey] || AIRCRAFT.f16;
          const schemaM = typeof getPylonSchema === 'function' ? getPylonSchema(acM, pm.effMs) : null;
          if (schemaM && schemaM.stations) {
            for (const st of schemaM.stations) {
              if (st.locked || st.requiredChoice) continue;
              const empOpt = (st.options || []).find((o) => o.wpnId === 'empty' || o.qty <= 0);
              if (empOpt) pm.selections[st.id] = empOpt.key;
            }
            pm.capNotice = '';
            pm.mutexNotice = '';
            beep(420, 0.05, 0.03);
          }
        } else if (h.act === 'pylonResetDefault' && sel.pylonModal) {
          const pm = sel.pylonModal;
          const acM = AIRCRAFT[pm.acKey] || AIRCRAFT.f16;
          const pList = loadoutsOf(acM, pm.effMs);
          if (pList && pList[0] && typeof presetToPylonConfig === 'function') {
            pm.selections = presetToPylonConfig(acM, pList[0], pm.effMs, false);
            pm.capNotice = '';
            pm.mutexNotice = '';
            beep(620, 0.05, 0.03);
          }
        } else if (h.act === 'pylonApply') {
          closePylonEditor(true);
        } else if (h.act === 'pylonClose') {
          closePylonEditor(false);
        } else if (h.act === 'selectGunBelt' && h.beltKey) {
          const targetAcKey = h.acKey || (getCurrentHangarAcAndMission && getCurrentHangarAcAndMission().acKey);
          if (targetAcKey && typeof setSavedGunBeltKey === 'function') {
            setSavedGunBeltKey(targetAcKey, h.beltKey);
            beep(720, 0.04, 0.03);
          }
        } else if (h.act === 'toggleDropTank') {
          if (!sel.dropTank) sel.dropTank = Array(64).fill(false);
          sel.dropTank[sel.ai] = !sel.dropTank[sel.ai];
          beep(sel.dropTank[sel.ai] ? 740 : 520, 0.05, 0.03);
        } else if (h.act === 'openTechTree') {
          if (typeof openTechTreeModal === 'function') openTechTreeModal();
        } else if (h.act === 'openWingmanConfig') {
          if (typeof openWingmanModal === 'function') openWingmanModal();
        } else if (h.act === 'openMultiplayer') {
          if (typeof openMultiplayerModal === 'function') openMultiplayerModal();
        } else if (h.act === 'openBattlePass') {
          if (typeof openBattlePassModal === 'function') openBattlePassModal();
        } else if (h.act === 'openTrainingMenu') {
          sel.trainingMenu = true; sel.inspect = false; sel.hoverWpn = null;
          beep(680, 0.05, 0.03);
        } else if (h.act === 'startTraining' && h.courseKey) {
          launchTrainingCourse(h.courseKey);
        } else if (h.act === 'toggleSpMode') {
          toggleSpCampaignMode(false);
        } else if (h.act === 'toggleMute') {
          toggleMute();
        } else if (h.act === 'openWw2') {
          window.location.href = 'ww2/index.html';
        } else if (h.act === 'openBgmManager') {
          if (typeof openBgmManager === 'function') openBgmManager();
          beep(720, 0.05, 0.03);
        } else if (h.act === 'openReplayArchive') {
          if (typeof listSortieReplays === 'function') listSortieReplays().catch(() => {});
          if (typeof REPLAY_UI !== 'undefined') REPLAY_UI.archiveOpen = true;
          beep(680, 0.05, 0.03);
        } else if (h.act === 'openResetModal') {
          sel.resetModal = true;
          sel.resetTyped = 0;
          beep(520, 0.06, 0.035);
        } else if (h.act === 'cancelResetModal') {
          sel.resetModal = false;
          sel.resetTyped = 0;
          beep(240, 0.08, 0.03);
        } else if (h.act === 'resumeSavedCp') {
          resumePersistedCheckpoint();
        } else if (h.act === 'discardSavedCp') {
          discardPersistedCheckpoint();
        } else if (h.act === 'launch') {
          sel.inspect = false; view.map = false; view.mapZoom = 1; view.mapCenter = null;
          setWorld(mk()); thr = W.player.thr; CAM.init = false;
          if (!startStory('intro', W)) briefing = false;
        } else if (h.diff) {
          sel.diff = h.diff; setDifficulty(sel.diff);
        } else if (h.realismMod && typeof toggleRealismMod === 'function') {
          const on = toggleRealismMod(h.realismMod);
          beep(on ? 780 : 480, 0.05, 0.03);
        } else if (h.fuelPct && typeof setSelectedFuelPct === 'function') {
          setSelectedFuelPct(h.fuelPct);
          beep(640 + h.fuelPct * 2, 0.04, 0.03);
        } else if (h.ms) {
          if (h.ms === 5 && !sel.spMode) {
            sel.m5DropOpen = !sel.m5DropOpen;
            beep(sel.m5DropOpen ? 680 : 520, 0.04, 0.025);
          } else if (sel.mission !== h.ms) {
            sel.mission = h.ms; sel.ai = 0; sel.lo = Array(64).fill(0); sel.hoverWpn = null;
          }
        } else {
          sel.ai = h.ai;
          if (h.lj != null) {
            const curInfo = getCurrentHangarAcAndMission();
            deactivateCustomPylons(curInfo.acKey, curInfo.effMs);
            sel.lo[h.ai] = h.lj;
          }
          sel.hoverWpn = null;
        }
        break;
      }
    }
    if (!hitMatched && sel.m5DropOpen) {
      sel.m5DropOpen = false;
      beep(460, 0.03, 0.02);
    }
    return;
  }
  if (W.cutscene) return;
  if (W.tutorial && e.button === 0) {
    if (typeof advanceTutorial === 'function') advanceTutorial(W);
    beep(720, 0.04, 0.03);
    return;
  }
  if (view.paused && !W.over) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    handlePauseClick(mx, my);
    return;
  }
  if (!W.isMultiplayer && W.over && W.debriefHits && W.debriefHits.length) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    for (const h of W.debriefHits) {
      if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
        if (h.act === 'checkpoint') retryFromCheckpoint();
        else if (h.act === 'launchM56') launchMission56();
        else if (h.act === 'retryM5') retryMission5FromBranch();
        else if (h.act === 'startTraining' && h.courseKey) launchTrainingCourse(h.courseKey);
        else if (h.act === 'replayOutro') startStory('outro', W);
        else if (h.act === 'openFullReplay' && typeof openReplayStudio === 'function') {
          const rec = W.lastReplayRecord || (typeof finalizeAndSaveSortieReplay === 'function' ? finalizeAndSaveSortieReplay(W) : null);
          if (rec) openReplayStudio(rec, false);
        }
        else if (h.act === 'restart') restart();
        return;
      }
    }
  }
  if (view.map) { 
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * view.w / rect.width;
    const my = (e.clientY - rect.top) * view.h / rect.height;
    
    if (e.button === 0) {
      const pt = mapToWorld(W, view, mx, my);
      const P = W.player;
      // AWACS 전술 지휘관 맵 좌클릭: 좌측 편대/명령 카드 클릭 또는 맵 위 적기 직접 클릭으로 HVT 지정!
      if (W.isMultiplayer && W.mpIsAwacs && typeof window.MP_NET !== 'undefined') {
        const hits = Array.isArray(W._awacsMapHits) ? W._awacsMapHits : [];
        for (const h of hits) {
          if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
            if (h.act === 'selSquad') { W.mpAwacsSelSquadIdx = h.idx; beep(760, 0.04, 0.03); }
            else if (h.act === 'pingKind') { W.mpAwacsPingKind = h.pingKind || 'CAP'; beep(790, 0.04, 0.03); }
            else if (h.act === 'order') { window.MP_NET.sendAwacsSquadOrder(h.orderKey); beep(860, 0.05, 0.04); }
            else if (h.act === 'skill') { window.MP_NET.triggerAwacsSkill(h.skillKey); beep(820, 0.05, 0.04); }
            else if (h.act === 'baseAa' && typeof window.MP_NET.toggleAwacsBaseAa === 'function') { window.MP_NET.toggleAwacsBaseAa(); beep(920, 0.06, 0.05); }
            return;
          }
        }
        let nearE = null, bestD = 3200 / (view.mapZoom || 1);
        for (const en of (W.escorts || [])) {
          if (!en.alive) continue;
          const de = Math.hypot(en.pos[0] - pt[0], en.pos[2] - pt[2]);
          if (de < bestD) { bestD = de; nearE = en; }
        }
        if (nearE && typeof window.MP_NET.designateHvtById === 'function') {
          window.MP_NET.designateHvtById(nearE.peerId || nearE.id, nearE.callsign || nearE.code || 'HOSTILE');
          return;
        }
      }
      // MLRS / 유도탄고속함 전술 맵 좌클릭: 정밀유도탄(PGM) 좌표 지정
      if (P && P.isSurface && P.surfaceClass === 'MLRS') {
        const gy = typeof terrainH === 'function' ? terrainH(pt[0], pt[2]) : 0;
        P.surfPgmPos = [pt[0], P.isNaval ? 0 : gy, pt[2]];
        const rlTypes = (P.surfaceSpec && P.surfaceSpec.rocketLauncher && P.surfaceSpec.rocketLauncher.ammoTypes) || [];
        const curRl = rlTypes[P.surfAmmoIdx || 0];
        const keepAtacms = !!(curRl && curRl.id === 'ATACMS');
        if (!keepAtacms) P.surfAmmoIdx = 2; // 정밀유도탄(PGM) 자동 선택 (ATACMS 선택 중이면 유지)
        const dk = (Math.hypot(pt[0] - P.pos[0], pt[2] - P.pos[2]) / 1000).toFixed(1);
        const tgtLbl = keepAtacms ? '전술탄도탄(ATACMS)' : '정밀유도탄(PGM)';
        if (typeof call === 'function') call(W, `🎯 MLRS ${tgtLbl} 목표 좌표 지정 (${dk}km)`, '#4de8ff');
        if (typeof msg === 'function') msg(W, `${tgtLbl} 탄착 좌표 지정 완료 (${dk}km) · [M] 지도를 닫고 좌클릭으로 발사하세요.`, 3.0);
        if (typeof beep === 'function') beep(880, 0.06, 0.04);
        return;
      }
      if (P.hasSdb && (typeof isSlotWeaponActive === 'function' ? isSlotWeaponActive(P, 5, 'SDB') : P.wsel === 5)) {
        if (!P.sdbPts) P.sdbPts = [];
        const zoom = view.mapZoom || 1;
        const scale = Math.min(view.w, view.h) * 0.4 / (MAP_RANGE / zoom);
        const hitIdx = P.sdbPts.findIndex((p) => Math.hypot(p[0] - pt[0], p[2] - pt[2]) * scale <= 14);
        if (hitIdx >= 0) {
          P.sdbPts.splice(hitIdx, 1);
        } else {
          const pinCap = typeof getSdbPinCap === 'function' ? getSdbPinCap(P) : (P.hasB61_13 ? 2 : (P.hasJsow || P.hasAasm) ? 4 : P.hasSpear3 ? 8 : (P.hasGbu27 || P.hasGbu31) ? 2 : 8);
          const maxPins = Math.min(pinCap, Math.max(1, P.st.sdb || pinCap));
          if (P.sdbPts.length >= maxPins) P.sdbPts.shift();
          P.sdbPts.push(pt);
        }
        P.kh29Pt = P.sdbPts.length ? P.sdbPts[P.sdbPts.length - 1].slice() : null;
        P.tfrDestReached = false;
      } else {
        P.kh29Pt = pt;
        P.tfrDestReached = false;
        const slamRetargeted = (typeof retargetInFlightSlamEr === 'function') ? retargetInFlightSlamEr(W, pt) : false;
        const dk = (Math.hypot(pt[0] - P.pos[0], pt[2] - P.pos[2]) / 1000).toFixed(1);
        let ccrpNotified = slamRetargeted;
        if (P.hasCcrp) {
          if (typeof resetCcrpSeq === 'function') resetCcrpSeq(P);
          if (!slamRetargeted && P.bombType && P.bombType !== 'b61' && (P.st.bomb || 0) > 0 && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 5, 'BOMB'))) {
            const armKey = W.mission === 11 ? '-' : 'F7/-';
            msg(W, `CCRP 목표${P.hasTfr ? ' · TFR 목적지' : ''} 지정 완료 · 거리 ${dk}km · ${armKey} 키로 자동 연발 무장 · 현재 ${P.ccrp ? P.ccrp.qty : 4}발 / ${P.ccrp ? P.ccrp.spacing : 120}m`, 2.6);
            ccrpNotified = true;
          }
        }
        if (!ccrpNotified) {
          if (P.hasTfr) {
            msg(W, `TFR 최종 목적지(PING) 지정 · 거리 ${dk}km · TFR 가동 시 목적지로 자동 유도 (C키 해제)`, 2.4);
          } else {
            msg(W, `전술 핑(PING) 지정 · 거리 ${dk}km · 3D HUD 목표 위치 표시 (C키 해제)`, 2.0);
          }
        }
      }
    } else if (e.button === 2) {
      if (W.isMultiplayer && W.mpIsAwacs && typeof window.MP_NET !== 'undefined' && typeof window.MP_NET.sendMapWaypointPing === 'function') {
        const wp = mapToWorld(W, view, mx, my);
        window.MP_NET.sendMapWaypointPing(wp[0], wp[2]);
        return;
      }
      const P = W.player;
      if (P && P.hasTfr && !P.isSurface && !(W.isMultiplayer && W.mpIsAwacs)) {
        // TFR 기체: 우클릭 드래그는 경로 긋기, 끌지 않고 떼면 확대 (mouseup 에서 가른다)
        view.routeDrag = { x: mx, y: my, lx: mx, ly: my, moved: 0, pts: [mapToWorld(W, view, mx, my)] };
      } else toggleMapZoom(mx, my);
    }
    return;
  }
  if (W && W.isMultiplayer && W.mpBaseAa && W.mpBaseAa.active && typeof window.MP_NET !== 'undefined') {
    const aa = W.mpBaseAa;
    if (e.button === 0) {
      if (aa.mode === 'CIWS') {
        aa.firing = true;
        try { if (!document.pointerLockElement && canvas.requestPointerLock) canvas.requestPointerLock(); } catch (_) {}
      } else {
        window.MP_NET.fireBaseAaSam();
      }
      return;
    }
    if (e.button === 2) {
      // CIWS 모드: 줌 기능 없음! 동구 판치르-S1일 때만 우클릭으로 57E6-E 단거리 SAM 발사
      if (aa.mode === 'CIWS') {
        if (aa.spec && aa.spec.ciws && aa.spec.ciws.hasShortSam) {
          window.MP_NET.firePantsirShortSam();
        }
      } else {
        window.MP_NET.toggleBaseAaSamZoom();
      }
      return;
    }
  }
  if (W && W.player && W.player.isSurface && W.player.alive && !view.paused) {
    if (e.button === 2) {
      W.player.surfZoom = !W.player.surfZoom;
      return;
    }
    if (e.button === 0) {
      mouseDown = true;
      try { if (!document.pointerLockElement && canvas.requestPointerLock) canvas.requestPointerLock(); } catch (_) {}
      if (typeof fireSurfaceMainWeapon === 'function') fireSurfaceMainWeapon(W, W.player);
      return;
    }
  }
  if (e.button === 2) { view.zoom = 2.5; return; }
  if (e.button === 0) { mouseDown = true; if (!(W.player.turret && W.player.turret.mode === 'MANUAL') && W.player.wsel !== 4 && !view.paused) fire(W); }
});
window.addEventListener('mouseup', (e) => { sel.draggingModel = false; handlePauseMouseUp(); if (typeof handleReplayStudioMouseUp === 'function') handleReplayStudioMouseUp(); if (W && W.mpBaseAa) W.mpBaseAa.firing = false; if (e.button === 2) { if (!view.map) view.zoom = 1; } else mouseDown = false; });
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Digit0' && W && W.player && W.player.d0Down != null) {
    const P0 = W.player;
    if (!P0.d0Fired && typeof selectWeapon === 'function') selectWeapon(W, 0);
    P0.d0Down = null;
    P0.d0Fired = false;
  }
  if (e.code === 'AltLeft' || e.code === 'AltRight') { e.preventDefault(); view.look = false; view.lookYaw = 0; view.lookPitch = 0; if (document.exitPointerLock) document.exitPointerLock(); }
});

// 브라우저 수식어 키(Ctrl/Shift/Alt) keyup 누락으로 인한 스로틀 고착 방지
function syncModifierKeys(e) {
  if (e && typeof e.ctrlKey === 'boolean' && !e.ctrlKey) {
    keys.ControlLeft = false;
    keys.ControlRight = false;
  }
  if (e && typeof e.shiftKey === 'boolean' && !e.shiftKey) {
    keys.ShiftLeft = false;
    keys.ShiftRight = false;
  }
}
window.addEventListener('keydown', syncModifierKeys, true);
window.addEventListener('keyup', syncModifierKeys, true);
window.addEventListener('mousemove', syncModifierKeys, true);
function autoPauseOnFocusLoss() {
  for (const k in keys) keys[k] = false;
  mouseDown = false;
  PAUSE_UI.draggingVol = false;
  PAUSE_UI.draggingBgmVol = false;
  const replayActive = !!(typeof REPLAY_UI !== 'undefined' && REPLAY_UI.active);
  if (USER_SETTINGS.autoPauseOnBlur !== false && !briefing && !story.active && !replayActive && W && !W.over && !W.cutscene && !W.isMultiplayer && !view.paused) {
    view.paused = true;
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }
}
window.addEventListener('blur', autoPauseOnFocusLoss);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) autoPauseOnFocusLoss();
});

function readInput(dt) {
  const ax = (neg, pos) => ((keys[pos] ? 1 : 0) - (keys[neg] ? 1 : 0));
  const guiding = !!(W.guidedMissile && W.guidedMissile.alive), kh29pip = !!(W.kh29Guide && W.kh29Guide.alive);
  const manualTurret = !!(W && W.player && W.player.alive && ((W.player.turret && W.player.turret.mode === 'MANUAL') || (typeof isAc130GunnerMode === 'function' && isAc130GunnerMode(W.player))));
  W.missileArrow = { pitch: ax('ArrowUp', 'ArrowDown'), yaw: ax('ArrowLeft', 'ArrowRight') };
  if (manualTurret) {
    inp.turretYaw = clamp(ax('KeyA', 'KeyD') + ax('ArrowLeft', 'ArrowRight'), -1, 1);
    inp.turretPitch = clamp(ax('KeyS', 'KeyW') + ax('ArrowDown', 'ArrowUp'), -1, 1);
    inp.turretFire = mouseDown;
  } else {
    inp.turretYaw = 0;
    inp.turretPitch = 0;
    inp.turretFire = false;
  }
  if (W && W.player && W.player.isSurface) {
    inp.surfDrive = clamp(ax('KeyS', 'KeyW') + ax('ArrowDown', 'ArrowUp'), -1, 1);
    inp.surfSteer = clamp(ax('KeyA', 'KeyD') + ax('ArrowLeft', 'ArrowRight'), -1, 1);
    inp.surfMainFire = mouseDown && !view.map;
    inp.surfCoaxFire = !!keys.Space && !view.map;
    inp.pitch = 0; inp.roll = 0; inp.yaw = 0; inp.gun = false; inp.bombHold = false; inp.dfmTrigger = false;
    return;
  }
  inp.surfDrive = 0; inp.surfSteer = 0; inp.surfMainFire = false; inp.surfCoaxFire = false;
  const tp = manualTurret ? 0 : (ax('KeyW', 'KeyS') + ((guiding || kh29pip) ? 0 : ax('ArrowUp', 'ArrowDown')));
  const tr = manualTurret ? 0 : (ax('KeyA', 'KeyD') + ((guiding || kh29pip) ? 0 : ax('ArrowLeft', 'ArrowRight')));
  const ty = manualTurret ? 0 : ax('KeyQ', 'KeyE');
  const zeroLag = !!(W && W.player && W.player.ac && typeof hasZeroControlLag === 'function' && hasZeroControlLag(W.player.ac));
  const sm = (cur, tgt) => zeroLag ? tgt : (cur + (tgt - cur) * Math.min(1, (tgt === 0 ? 10 : 5) * dt));
  inp.pitch = sm(inp.pitch, clamp(tp, -1, 1)); inp.roll = sm(inp.roll, clamp(tr, -1, 1)); inp.yaw = sm(inp.yaw, ty);
  const tbSpec = (typeof getThrottleAirbrakeSpec === 'function' && W && W.player && W.player.ac) ? getThrottleAirbrakeSpec(W.player.ac) : { thrUp: 0.5, thrDn: 0.5 };
  const wantThrUp = !!keys.Space;
  const wantThrDn = !wantThrUp && !!(keys.ControlLeft || keys.ControlRight || keys.ShiftLeft);
  const hasRevAc = !!(W && W.player && W.player.ac && (W.player.ac.hasThrustReverser || W.player.ac.key === 'f15smtd' || (W.player.ac.key && W.player.ac.key.startsWith('tornado'))));
  const minThrLim = hasRevAc ? -0.20 : 0;
  if (W && W.player && W.player._syncThr != null) { thr = W.player._syncThr; W.player._syncThr = null; }
  thr = clamp(thr + (wantThrUp ? tbSpec.thrUp : 0) * dt - (wantThrDn ? tbSpec.thrDn : 0) * dt, minThrLim, 1);
  inp.thr = thr; inp.collUp = wantThrUp; inp.collDn = wantThrDn; inp.brake = !!keys.KeyB; inp.gun = mouseDown; inp.bombHold = mouseDown;
  const dfmComboHeld = !!(keys.Space && (keys.KeyB || keys.ShiftLeft || keys.ShiftRight));
  inp.dfmTrigger = dfmComboHeld && !inp._dfmComboPrev;
  inp._dfmComboPrev = dfmComboHeld;
  if (W && W.player && W.player.alive && typeof stepJettisonHold === 'function') {
    stepJettisonHold(W, W.player, !!keys.KeyJ, dt);
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const curDpr = view.dpr || 1;
  ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0);
  syncParentUiState();

  if (typeof BGM !== 'undefined') {
    BGM.syncWorld(W, {
      dt,
      paused: view.paused,
      briefing,
      storyActive: story.active,
      replayActive: !!(typeof REPLAY_UI !== 'undefined' && REPLAY_UI.active),
      diffKey: sel.diff,
    });
  }

  if (typeof REPLAY_UI !== 'undefined' && REPLAY_UI.active) {
    if (typeof stepReplayStudio === 'function') stepReplayStudio(dt);
    document.getElementById('help').style.visibility = 'hidden';
    if (typeof renderReplayStudio === 'function') renderReplayStudio(ctx, view);
    requestAnimationFrame(frame);
    return;
  }

  if (story.active) {
    story.t += dt;
    story.lineT += dt;
    const cur = story.lines[story.idx];
    const autoWait = cur ? Math.max(3.6, cur.text.length / 45 + 2.4) : 4.0;
    if (story.auto && story.lineT >= autoWait) {
      if (story.idx < story.lines.length - 1) {
        story.idx++;
        story.lineT = 0;
      } else {
        finishStory();
      }
    }
    document.getElementById('help').style.visibility = 'hidden';
    if (story.active) {
      if (typeof window.SFX !== 'undefined' && window.SFX.silenceLoops) window.SFX.silenceLoops();
      renderStoryScene(ctx, story, W, view);
      requestAnimationFrame(frame);
      return;
    }
  }

  if (W && W.isMultiplayer && view.paused) view.paused = false;
  if (view.paused || briefing) {
    if (typeof window.SFX !== 'undefined' && window.SFX.silenceLoops) window.SFX.silenceLoops();
  }
  if (!view.paused && !briefing) {
    if (W.isMultiplayer && W.tutorial) W.tutorial = null;
    if (!W.isMultiplayer && W.tutorial && typeof stepTutorialRealTime === 'function') {
      stepTutorialRealTime(W, dt);
    }
    const simDt = (!W.isMultiplayer && W.tutorial) ? dt * (W.tutorial.timeScale || 0.08) : dt;
    readInput(simDt); acc += simDt;
    W.player.seekDir = view.look ? CAM.f.slice() : null;
    const MAX_SIM_STEPS = 3;
    let simSteps = 0;
    while (acc >= DT && simSteps < MAX_SIM_STEPS) {
      stepWorld(W, inp);
      acc -= DT;
      simSteps++;
    }
    if (acc >= DT) acc = 0;
    if (typeof window.SFX !== 'undefined' && window.SFX.updateFlight) {
      window.SFX.updateFlight(W, W.player, view.mode, dt);
    }
    if (W && W.isMultiplayer && typeof window.MP_NET !== 'undefined' && typeof window.MP_NET.step === 'function') {
      window.MP_NET.step(W, dt);
    }
    if (W.pendingM55Story) {
      W.pendingM55Story = false;
      if (startStory('m55_bridge', W)) {
        renderStoryScene(ctx, story, W, view);
        requestAnimationFrame(frame);
        return;
      }
    }
    if (W.over === 'CLEAR' && !W.outroDone && !W.isTraining) {
      W.outroDone = true;
      if (typeof clearPersistedCheckpoint === 'function') {
        clearPersistedCheckpoint(W.mission);
        if (W.mission === 6.5) clearPersistedCheckpoint(6);
      }
      if (startStory('outro', W)) {
        renderStoryScene(ctx, story, W, view);
        requestAnimationFrame(frame);
        return;
      }
    }
    if (W.hitSeq !== lastHit) {
      lastHit = W.hitSeq;
      if (W.hitInfo && W.hitInfo.kill) {
        beep(520, 0.12, 0.07);
      } else if (W.hitInfo && W.hitInfo.crit) {
        beep(640, 0.075, 0.065);
        setTimeout(() => beep(880, 0.085, 0.06), 55);
      } else {
        beep(760, 0.10, 0.055);
      }
    }
    stepRwrAudio(W, dt);
    stepCockpitWarnings(W, dt);
  }
  document.getElementById('help').style.visibility = briefing ? 'hidden' : '';
  if (briefing) {
    sel.t += dt;
    if (sel.cheatBanner && sel.cheatBanner.t > 0) {
      sel.cheatBanner.t = Math.max(0, sel.cheatBanner.t - dt);
      if (sel.cheatBanner.t <= 0) sel.cheatBanner = null;
    }
    renderSelect(ctx, sel, view);
  }
  else renderFrame(ctx, W, view, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.getCurrentHangarAcKey = function () {
  const effM = sel.mission === 11 ? 1 : sel.mission;
  const order = selAcOrder(effM);
  if (!order || !order.length) return 'f16';
  const idx = clamp(sel.ai || 0, 0, order.length - 1);
  return effectiveAcKey(order[idx], sel.acUp[idx]);
};

window.selectHangarAircraftByKey = function (acKey) {
  const effM = sel.mission === 11 ? 1 : sel.mission;
  const order = selAcOrder(effM);
  if (!order || !order.length) return false;
  const idx = order.indexOf(acKey);
  if (idx < 0) return false;
  sel.ai = idx;
  sel.acUp[idx] = false;
  sel.lo[idx] = 0;
  sel.hoverWpn = null;
  return true;
};

window.getActiveWorldRef = function () {
  return W;
};

window.enterMultiplayerFlight = function (mpWorld) {
  sel.inspect = false;
  sel.trainingMenu = false;
  sel.m5DropOpen = false;
  story.active = false;
  view.paused = false;
  view.map = !!(mpWorld && mpWorld.mpIsAwacs);
  setWorld(mpWorld);
  thr = W.player.thr;
  CAM.init = false;
  briefing = false;
};

window.exitMultiplayerToHangar = function () {
  view.paused = false;
  view.map = false;
  setWorld(mk());
  thr = W.player.thr;
  CAM.init = false;
  briefing = true;
};

window.addEventListener('keyup', (e) => {
  if (e.code === 'Tab' && typeof window.MP_NET !== 'undefined') {
    window.MP_NET.toggleScoreboard(false);
  }
});
