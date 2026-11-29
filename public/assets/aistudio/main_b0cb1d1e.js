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
  if (kind !== 'sp_prologue' && W && W.mission === 11) { story.active = false; return false; }
  const lines = kind === 'sp_prologue'
    ? (typeof getSpPrologueLines === 'function' ? getSpPrologueLines(W) : [])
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
  if (forceReplayPrologue) {
    sel.spMode = true;
    sel.mission = 7;
    sel.ai = 0; sel.lo = Array(16).fill(0); sel.hoverWpn = null;
    startStory('sp_prologue', W);
    return;
  }
  sel.spMode = !sel.spMode;
  sel.mission = sel.spMode ? 7 : 1;
  sel.ai = 0; sel.lo = Array(16).fill(0); sel.hoverWpn = null;
  beep(sel.spMode ? 740 : 560, 0.06, 0.035);
  if (sel.spMode && typeof SP_INTRO_SEEN !== 'undefined' && !SP_INTRO_SEEN) {
    startStory('sp_prologue', W);
  }
}

loadMastery(); loadUnlocks(); loadAcMastery();
if (typeof loadMissionClears === 'function') loadMissionClears();
if (typeof loadTutorialsSeen === 'function') loadTutorialsSeen();
if (qs.get('unlock') === 'all') {
  for (const k in UNLOCKS) UNLOCKS[k] = true;
  if (typeof MISSION_CLEARS !== 'undefined') {
    for (const k in MISSION_CLEARS) MISSION_CLEARS[k] = true;
  }
}
if (qs.get('unlock') === 'all') masteryAll();
if (qs.get('unlock') === 'all') acMasteryAll();

const initM = +qs.get('mission');
const initDiff = (qs.get('diff') || 'normal').toLowerCase();
const sel = {
  ai: 0,
  lo: Array(16).fill(0),
  acUp: Array(16).fill(false),
  dropTank: Array(16).fill(false),
  t: 0,
  hits: [],
  wpnHits: [],
  inspect: false,
  inspectEnemy: false,
  enemyIdx: 0,
  hoverWpn: null,
  inspectYaw: null,
  inspectPitch: 0.35,
  inspectZoom: 1.0,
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
        const b = mkBomber(pos, back);
        b.hfwd = back; b.hside = hr; b.hpMax = b.hp; b.form = { fo: 0, so: (i - (cnt - 1) / 2) * 600 };
        W.bombers.push(b);
      }
      const escCnt = Math.max(2, Math.ceil(cnt / 2));
      for (let i = 0; i < escCnt; i++) {
        const pos = V.madd(V.madd(P.pos, hf, dist - 2000), hr, (i - (escCnt - 1) / 2) * 1500);
        pos[1] = Math.max(5000, terrainH(pos[0], pos[2]) + 1800);
        const e = mkEscort('16', pos, i % 2 ? 1 : -1, back);
        e.hfwd = back; e.hside = hr; e.hunt = true; e.hpMax = e.hp;
        W.escorts.push(e);
      }
    } else {
      const mixPool = ['16', '15', '18', '27', '34'];
      for (let i = 0; i < cnt; i++) {
        const code = eKey === 'MIX' ? mixPool[i % 3] : eKey;
        const pos = V.madd(V.madd(P.pos, hf, dist + Math.floor(i / 4) * 2500), hr, ((i % 4) - Math.min(3, cnt - 1) / 2) * 1400);
        pos[1] = Math.max(baseAlt + rsym(300), terrainH(pos[0], pos[2]) + 800);
        const e = mkEscort(code, pos, i % 2 ? 1 : -1, back);
        e.hfwd = back; e.hside = hr; e.hunt = true; e.m3tgt = true; e.hpMax = e.hp;
        if (code !== '16' && ENEMY_TYPES[code]) e.gMax = ENEMY_TYPES[code].g;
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

  const w = newWorld({
    air: stObj.air,
    god: !!ar.god || qs.has('god'), test: qs.has('test'),
    aircraft: acKey,
    loadout: sel.lo[idx] || 0,
    dropTank: !!(sel.dropTank && sel.dropTank[idx]),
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
    P.pos = [startX, gH + altVal, startZ];
    P.vel = [0, 0, P.ac.noAb ? 175 : 240]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    P.onGround = false; P.gear = false; P.thr = 0.85;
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
  const L = list[clamp(P.loadoutIdx || 0, 0, list.length - 1)];
  P.st = loadoutStores(P.ac, L);
  P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
  P.fuel = P.ac.fuelLb;
  P.regenT = -1; P.gunHeat = 0; P.gunOverheated = false; P.gunLockT = 0; P._fuelMsg = 0;
  P.dircmReady = null; P.jamReady = null; P.cmReady = null;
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
    const L = list[clamp(P.loadoutIdx || 0, 0, list.length - 1)];
    const full = loadoutStores(P.ac, L);
    for (const k in full) {
      if ((P.st[k] || 0) < full[k]) P.st[k] = full[k];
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
  const effM = isM65 ? 6 : m;
  const orderList = selAcOrder(effM);
  const reqAc = qs.get('ac');
  // ?mission=6.5 진입 시 해금 여부와 무관하게 무조건 'f22'(F-22A)로 고정 (단, ?ac=... 파라미터로 다른 기체를 명시했을 때만 예외 허용)
  const baseKey = isM65 ? (reqAc && AIRCRAFT[reqAc] ? reqAc : 'f22') : (isClassified ? 'f35c_nuke' : (reqAc && AIRCRAFT[reqAc] ? reqAc : orderList[clamp(sel.ai, 0, orderList.length - 1)]));
  const acKey = isM65 ? baseKey : (isClassified ? 'f35c_nuke' : effectiveAcKey(baseKey, baseKey === 'f35c' ? !!sel.acUp[sel.ai] : sel.acUp[sel.ai]));
  const w = newWorld({
    air: qs.get('start') === 'air', god: qs.has('god'), test: qs.has('test'),
    aircraft: acKey,
    loadout: (isClassified || isM65) ? 0 : sel.lo[sel.ai],
    dropTank: (isClassified || isM65) ? false : !!(sel.dropTank && sel.dropTank[sel.ai]),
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
    P.maxAim9 = aaL.aim9;
    P.bombType = null; P.bombArms = []; P.hasSdb = false; P.hasGbu31 = false;
    P.wsel = 2;
    beginMission55Transition(w, qs.get('ace') || 'su57');
  }
  return w;
};
let W = mk(initM === 5.5 || initM === 4.5 ? 5.5 : initM === 6.5 ? 6.5 : null);
window.W = W;
window.getWorld = () => W;
function setWorld(nextW) { W = nextW; window.W = nextW; return W; }
const keys = {}, inp = { pitch: 0, roll: 0, yaw: 0, thr: 0, brake: false, gun: false };
let lastHit = 0, thr = W.player.thr, acc = 0, last = performance.now(), audio = null, beepT = 0;

function resize() { canvas.width = view.w = window.innerWidth; canvas.height = view.h = window.innerHeight; }
window.addEventListener('resize', resize); resize();
if (initM === 5.5 || initM === 4.5) { briefing = false; startStory('intro', W); }
else if (initM === 6.5) { briefing = false; W.pendingM55Story = false; startStory('m55_bridge', W); }

function beep(f, d, v) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.value = v || 0.04;
    o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + d);
  } catch (e) { /* 오디오 불가 시 무시 */ }
}
function launchMission45() {
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  sel.inspect = false; sel.hoverWpn = null;
  setWorld(mk(5.5));
  thr = W.player.thr; CAM.init = false;
  briefing = false;
  startStory('intro', W);
}

function launchTrainingCourse(courseKey) {
  if (typeof buildTrainingWorld !== 'function') return;
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  story.active = false; sel.inspect = false; sel.hoverWpn = null;
  briefing = false;
  setWorld(buildTrainingWorld(courseKey));
  thr = W.player.thr; CAM.init = false;
}

function restart() {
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
  if (W && W.mission === 6.5 && W.over !== 'CLEAR' && initM === 6.5) {
    view.map = false; view.mapZoom = 1; view.mapCenter = null;
    setWorld(mk(6.5)); thr = W.player.thr; CAM.init = false;
    briefing = false; W.pendingM55Story = false;
    startStory('m55_bridge', W);
    return;
  }
  while (sel.lo.length < 16) sel.lo.push(0);
  while (sel.acUp.length < 16) sel.acUp.push(false);
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  story.active = false; sel.inspect = false; sel.hoverWpn = null;
  setWorld(mk()); thr = W.player.thr; CAM.init = false; briefing = true;
}
function retryFromCheckpoint() {
  if (!W || !W.checkpoint || !W.checkpoint.saved) return false;
  view.map = false; view.mapZoom = 1; view.mapCenter = null;
  story.active = false;
  if (typeof loadCheckpoint === 'function' && loadCheckpoint(W)) {
    thr = W.player.thr;
    CAM.init = false;
    briefing = false;
    return true;
  }
  return false;
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR' && (e.ctrlKey || e.metaKey || e.shiftKey)) e.preventDefault();
  if (e.code === 'AltLeft' || ['Space', 'Tab', 'CapsLock', 'ControlLeft', 'ControlRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F7', 'F8', 'F9'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;

  if (typeof REPLAY_UI !== 'undefined' && (REPLAY_UI.active || REPLAY_UI.archiveOpen)) {
    if (typeof handleReplayStudioKey === 'function' && handleReplayStudioKey(e.code)) return;
  }

  if (story.active) {
    if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'KeyD') advanceStory();
    else if (e.code === 'Enter' || e.code === 'Escape') finishStory();
    else if (e.code === 'KeyA') story.auto = !story.auto;
    return;
  }

  if (e.code === 'AltLeft') { view.look = true; view.lookYaw = 0; view.lookPitch = 0; try { canvas.requestPointerLock(); } catch (_) { /* 무시 */ } }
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
          sel.spMode = false;
          sel.mission = 1;
          sel.ai = 0;
          sel.lo = Array(16).fill(0);
          sel.acUp = Array(16).fill(false);
          sel.dropTank = Array(16).fill(false);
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
      const mOrder = sel.spMode ? [7, 8, 9, 10, 12, 13, 11] : [1, 2, 3, 4, 5, 6, 11];
      sel.mission = mOrder[(mOrder.indexOf(sel.mission) + 1) % mOrder.length];
      sel.ai = 0; sel.lo = Array(16).fill(0);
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
        if (!sel.dropTank) sel.dropTank = Array(16).fill(false);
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
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { sel.lo[sel.ai] = (sel.lo[sel.ai] + nl - 1) % nl; sel.hoverWpn = null; }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { sel.lo[sel.ai] = (sel.lo[sel.ai] + 1) % nl; sel.hoverWpn = null; }
    else if (/^Digit[1-9]$/.test(e.code) && +e.code.slice(5) <= nl) { sel.lo[sel.ai] = +e.code.slice(5) - 1; sel.hoverWpn = null; }
    else if (e.code === 'KeyU') { 
      const bk = order[sel.ai], M = AC_MASTERY[bk]; 
      if (bk === 'f35c' && sel.inspect) {
        // 도감(I창)에서는 F-35C(0) -> F-35B(1) -> F-35C Nuke(2) 3단계 순환 열람
        const curStep = typeof sel.acUp[sel.ai] === 'number' ? sel.acUp[sel.ai] : (sel.acUp[sel.ai] ? 1 : 0);
        sel.acUp[sel.ai] = (curStep + 1) % 3;
        sel.hoverWpn = null;
        beep(640, 0.05, 0.03);
      } else if (M && !M.swap && !M.inspectOnlyToggle && acMasteryOn(bk)) {
        if (bk === 'su24') {
          sel.acUp[sel.ai] = ((sel.acUp[sel.ai] || 0) + 1) % 3;
        } else {
          sel.acUp[sel.ai] = !sel.acUp[sel.ai]; 
        }
        const nextAc = AIRCRAFT[effectiveAcKey(bk, sel.acUp[sel.ai])];
        const nextNl = loadoutsOf(nextAc, effMs).length;
        if ((sel.lo[sel.ai] || 0) >= nextNl) sel.lo[sel.ai] = 0;
        sel.hoverWpn = null;
        beep(640, 0.05, 0.03);
      } 
    }
    else if (e.code === 'KeyT' && typeof TRAINING_COURSES !== 'undefined') {
      const trForMs = TRAINING_COURSES.find((c) => (c.targetMission === sel.mission && c.unlockCheck()) || (c.isStealthCourse && (acCur.key === 'f22' || acCur.key === 'su57' || acCur.key === 'f35c') && c.unlockCheck()));
      if (trForMs) launchTrainingCourse(trForMs.key);
    }
    else if (e.code === 'Enter') {
      sel.inspect = false;
      view.map = false; view.mapZoom = 1; view.mapCenter = null;
      setWorld(mk()); thr = W.player.thr; CAM.init = false;
      if (!startStory('intro', W)) briefing = false;
    }
    return;
  }
  if (W.cutscene) return;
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
  if (e.code === 'Tab' && !W.over && W.radioCur) { W.radioCur = null; return; }
  if (W.isTraining && e.code === 'Backspace') { e.preventDefault(); restart(); return; }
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
  switch (e.code) {
    case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit5': selectWeapon(W, +e.code.slice(5)); break;
    case 'Digit4':
      if (P && P.ac && P.ac.hasRearTurret && typeof toggleRearTurretAuto === 'function') toggleRearTurretAuto(W);
      else selectWeapon(W, 4);
      break;
    case 'Equal': case 'NumpadAdd':
      if (typeof toggleRearTurretManual === 'function') toggleRearTurretManual(W, view);
      break;
    case 'KeyU':
      if (P && P.ac && P.ac.hasRearTurret && typeof reloadRearTurretEarly === 'function') reloadRearTurretEarly(W);
      else if (P && P.isAc130 && typeof toggleAc130ShellMode === 'function') toggleAc130ShellMode(W, P);
      break;
    case 'Digit0': if (P.hasRailgun || (P.ac && (P.ac.hasRailgun || P.ac.hasTls)) || P.hasTls) selectWeapon(W, 0); else if (P.hasKh31p) selectWeapon(W, 6); else msg(W, '0번 특수무장(EML 레일건 / ZOI-TLS) 없음', 1.5); break;
    case 'Digit6': if (P.hasAgm || P.hasKh29 || P.hasKh31p || P.hasAdmm || P.hasAsroc || P.hasMpbm) selectWeapon(W, 6); else msg(W, '6번 무장(AGM-65/KAB-500/Kh-29TE/Kh-31P/AARGM-ER/ADMM/MPBM) 없음', 1.5); break;
    case 'Digit7': if (P.hasKh59 || P.hasKh69 || P.hasUav45) selectWeapon(W, 7); else msg(W, '7번 무장(Kh-59ME / Kh-69 / SCALP-EG 순항미사일) 없음', 1.5); break;
    case 'Digit8': if (P.hasKh47) selectWeapon(W, 8); else msg(W, 'Kh-47M2 없음 (Tu-22M3 / MiG-31K 전용)', 1.5); break;
    case 'Digit9': if (P.hasAshm || (P.hasAsroc && P.hasAdmm)) selectWeapon(W, 9); else msg(W, ashmName(P.ac) + ' 대함 미사일 없음', 1.5); break;
    case 'Numpad1': case 'Numpad2': case 'Numpad3': case 'Numpad4': wingCommand(W, +e.code.slice(6)); break;
    case 'KeyN':
      if (P && P.ac && P.ac.swing) cycleSweep(W);
      break;
    case 'Backslash': case 'Numpad0': case 'Semicolon':
      if (P && P.hasTfr && typeof toggleTfrMode === 'function') toggleTfrMode(W);
      else if (P && !P.hasTfr) msg(W, 'TFR 미탑재 기체입니다 (Su-24M / Su-34 / X-40 / CFA-44 / PW-Mk.I 전용)', 1.5);
      break;
    case 'KeyK': case 'BracketRight': if (typeof cycleFlap === 'function') cycleFlap(W, 1); break;
    case 'BracketLeft': if (typeof cycleFlap === 'function') cycleFlap(W, -1); break;
    case 'KeyF': if (P.alive) dropCM(W, P); break;
    case 'KeyT': cycleTarget(W); break;
    case 'KeyE':
      if (W.over && !W.isTraining && typeof openReplayStudio === 'function') {
        const rec = W.lastReplayRecord || (typeof finalizeAndSaveSortieReplay === 'function' ? finalizeAndSaveSortieReplay(W) : null);
        if (rec) openReplayStudio(rec, false);
        break;
      }
      break;
    case 'KeyR':
      e.preventDefault();
      if (W.over && W.aar) { W.aar.viewTab = W.aar.viewTab === 'STATS' ? 'AAR' : 'STATS'; break; }
      if (e.ctrlKey || e.metaKey || e.shiftKey) lockAllStt(W); else pressR(W);
      break;
    case 'KeyY': dropTws(W); break;
    case 'KeyI': case 'KeyO': toggleRadarSensor(W); break;
    case 'KeyV':
      if (W.over === 'CLEAR') startStory('outro', W);
      else toggleFcs(W);
      break;
    case 'KeyX': toggleTvc(W); break;
    case 'KeyZ': case 'CapsLock': toggleAb(W); break;
    case 'KeyG': toggleGear(W); break;
    case 'KeyM':
      if (P.hasKh29 || P.hasKh47 || P.hasAshm || P.hasKh69 || P.hasSdb || P.hasB61 || P.hasMpbm || W.mission === 3 || W.mission === 4 || W.mission === 5.5 || W.mission === 7 || W.mission === 8 || W.mission === 9 || W.mission === 10 || W.mission === 11 || W.mission === 12 || W.mission === 13) {
        view.map = !view.map;
        if (!view.map) { view.mapZoom = 1; view.mapCenter = null; }
      }
      break;
    case 'KeyJ': if (P && !hasJettisonableStores(P) && P.ac && P.ac.hasJammer) toggleJam(W); break;
    case 'KeyC':
      if (view.map && P.hasSdb) {
        P.sdbPts = []; P.kh29Pt = null;
        msg(W, sdbSpec(P).name + ' 다중 타겟 핀 전체 초기화 완료', 2);
      } else if (W.over && W.over !== 'CLEAR' && W.checkpoint && W.checkpoint.saved) retryFromCheckpoint();
      else view.mode = view.mode === 'chase' ? 'cockpit' : 'chase';
      break;
    case 'KeyP': view.paused = !view.paused; break;
    case 'KeyH': document.getElementById('help').classList.toggle('hide'); break;
    case 'Enter': if (W.over) restart(); break;
  }
});
let mouseDown = false;
canvas.addEventListener('mousemove', (e) => {
  if (typeof REPLAY_UI !== 'undefined' && REPLAY_UI.active) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    if (typeof handleReplayStudioMouseMove === 'function') handleReplayStudioMouseMove(mx, my);
    return;
  }
  if (story.active) return;
  if (W && W.over && W.aar && W.aar.ui && W.aar.ui.dragging) {
    W.aar.ui.yaw += e.movementX * 0.012;
    W.aar.ui.pitch = clamp(W.aar.ui.pitch + e.movementY * 0.009, 0.20, 1.53);
    return;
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
    const sens = 0.15 * (W.player.wsel === 6 ? AGM.lookSensMul : 1);
    view.lookYaw = clamp(view.lookYaw + e.movementX * sens * D2R, -2.8, 2.8); view.lookPitch = clamp(view.lookPitch - e.movementY * sens * D2R, -1.3, 1.3); return;
  }
  pickTrack(W, e.offsetX * view.w / canvas.clientWidth, e.offsetY * view.h / canvas.clientHeight);
});
canvas.addEventListener('wheel', (e) => {
  if (typeof REPLAY_UI !== 'undefined' && REPLAY_UI.active) {
    e.preventDefault();
    if (typeof handleReplayStudioWheel === 'function') handleReplayStudioWheel(e.deltaY);
    return;
  }
  if (briefing && sel.inspect) {
    e.preventDefault();
    sel.inspectZoom = clamp((sel.inspectZoom || 1.0) * (e.deltaY < 0 ? 1.12 : 0.89), 0.55, 2.2);
  } else if (W && W.over && W.aar && W.aar.ui && W.aar.viewTab !== 'STATS') {
    e.preventDefault();
    W.aar.ui.zoom = clamp((W.aar.ui.zoom || 1.0) * (e.deltaY < 0 ? 1.15 : 0.87), 0.45, 3.5);
  }
}, { passive: false });
window.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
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
    if (sel.inspect) {
      if (mx >= 32 && mx <= 32 + Math.floor(view.w * 0.43) && my >= 86 && my <= view.h - 52) {
        if (sel.inspectYaw == null) sel.inspectYaw = sel.t * 0.55;
        sel.draggingModel = true;
      }
      for (const h of (sel.wpnHits || [])) {
        if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
          if (h.act === 'closeInspect') {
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
      return;
    }
    for (let i = sel.hits.length - 1; i >= 0; i--) {
      const h = sel.hits[i];
      if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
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
        } else if (h.act === 'toggleDropTank') {
          if (!sel.dropTank) sel.dropTank = Array(16).fill(false);
          sel.dropTank[sel.ai] = !sel.dropTank[sel.ai];
          beep(sel.dropTank[sel.ai] ? 740 : 520, 0.05, 0.03);
        } else if (h.act === 'startTraining' && h.courseKey) {
          launchTrainingCourse(h.courseKey);
        } else if (h.act === 'toggleSpMode') {
          toggleSpCampaignMode(false);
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
        } else if (h.act === 'launch') {
          sel.inspect = false; view.map = false; view.mapZoom = 1; view.mapCenter = null;
          setWorld(mk()); thr = W.player.thr; CAM.init = false;
          if (!startStory('intro', W)) briefing = false;
        } else if (h.act === 'toggleMastery') {
          const order = selAcOrder(sel.mission === 11 ? 1 : sel.mission);
          const bk = order[sel.ai], M = AC_MASTERY[bk];
          if (M && !M.swap && !M.inspectOnlyToggle && acMasteryOn(bk)) {
            sel.acUp[sel.ai] = bk === 'su24' ? ((sel.acUp[sel.ai] || 0) + 1) % 3 : !sel.acUp[sel.ai];
            const effMs = sel.mission === 11 ? (sel.arena.loMission || 1) : sel.mission;
            const nextAc = AIRCRAFT[effectiveAcKey(bk, sel.acUp[sel.ai])];
            if ((sel.lo[sel.ai] || 0) >= loadoutsOf(nextAc, effMs).length) sel.lo[sel.ai] = 0;
            sel.hoverWpn = null;
          }
        } else if (h.diff) {
          sel.diff = h.diff; setDifficulty(sel.diff);
        } else if (h.ms) {
          if (sel.mission !== h.ms) { sel.mission = h.ms; sel.ai = 0; sel.lo = Array(16).fill(0); sel.hoverWpn = null; }
        } else {
          sel.ai = h.ai;
          if (h.lj != null) sel.lo[h.ai] = h.lj;
          sel.hoverWpn = null;
        }
        break;
      }
    }
    return;
  }
  if (W.cutscene) return;
  if (W.tutorial && e.button === 0) {
    if (typeof advanceTutorial === 'function') advanceTutorial(W);
    beep(720, 0.04, 0.03);
    return;
  }
  if (W.over && W.debriefHits && W.debriefHits.length) {
    const mx = e.offsetX * view.w / canvas.clientWidth, my = e.offsetY * view.h / canvas.clientHeight;
    for (const h of W.debriefHits) {
      if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
        if (h.act === 'checkpoint') retryFromCheckpoint();
        else if (h.act === 'startTraining' && h.courseKey) launchTrainingCourse(h.courseKey);
        else if (h.act === 'replayOutro') startStory('outro', W);
        else if (h.act === 'toggleAarTab' && W.aar) W.aar.viewTab = W.aar.viewTab === 'STATS' ? 'AAR' : 'STATS';
        else if (h.act === 'aarTopView' && W.aar && W.aar.ui) {
          // 클릭할 때마다 62° 상공 부감 시점 ↔ 85° 수직 탑뷰 시점으로 전환
          const isVertical = W.aar.ui.pitch > 1.32;
          W.aar.ui.pitch = isVertical ? 1.08 : 1.48;
          W.aar.ui.yaw = isVertical ? -0.32 : 0;
        }
        else if (h.act === 'aarPause' && W.aar && W.aar.ui) W.aar.ui.paused = !W.aar.ui.paused;
        else if (h.act === 'aarSpeed' && W.aar && W.aar.ui) {
          const spds = [0.5, 1.0, 2.0];
          W.aar.ui.speed = spds[(spds.indexOf(W.aar.ui.speed) + 1) % spds.length];
        }
        else if (h.act === 'aarFocus' && W.aar && W.aar.ui) W.aar.ui.focusKiller = !W.aar.ui.focusKiller;
        else if (h.act === 'aarSelectEntity' && W.aar && W.aar.ui) {
          W.aar.ui.selectedId = (W.aar.ui.selectedId === h.entId) ? null : h.entId;
        }
        else if (h.act === 'aarScrub' && W.aar && W.aar.ui) {
          W.aar.ui.paused = true;
          W.aar.ui.playT = clamp((mx - h.barX) / h.barW, 0, 1) * (W.aar.duration || 10);
        }
        else if (h.act === 'openFullReplay' && typeof openReplayStudio === 'function') {
          const rec = W.lastReplayRecord || (typeof finalizeAndSaveSortieReplay === 'function' ? finalizeAndSaveSortieReplay(W) : null);
          if (rec) openReplayStudio(rec, false);
        }
        else if (h.act === 'restart') restart();
        return;
      }
    }
    if (W.aar && W.aar.ui && W.aar.viewTab !== 'STATS') {
      const r = W.aar.ui.rect;
      if (r && mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        W.aar.ui.dragging = true;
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
      if (P.hasSdb && P.wsel === 5) {
        if (!P.sdbPts) P.sdbPts = [];
        const zoom = view.mapZoom || 1;
        const scale = Math.min(view.w, view.h) * 0.4 / (MAP_RANGE / zoom);
        const hitIdx = P.sdbPts.findIndex((p) => Math.hypot(p[0] - pt[0], p[2] - pt[2]) * scale <= 14);
        if (hitIdx >= 0) {
          P.sdbPts.splice(hitIdx, 1);
        } else {
          const pinCap = P.hasAasm ? 4 : P.hasGbu31 ? 2 : 8;
          const maxPins = Math.min(pinCap, Math.max(1, P.st.sdb || pinCap));
          if (P.sdbPts.length >= maxPins) P.sdbPts.shift();
          P.sdbPts.push(pt);
        }
        P.kh29Pt = P.sdbPts.length ? P.sdbPts[P.sdbPts.length - 1].slice() : null;
      } else {
        P.kh29Pt = pt;
      }
    } else if (e.button === 2) {
      if (!view.mapZoom || view.mapZoom === 1) {
        view.mapCenter = mapToWorld(W, view, mx, my);
        view.mapZoom = 10;
      } else {
        view.mapZoom = 1;
        view.mapCenter = null;
      }
    }
    return;
  }
  if (e.button === 2) { view.zoom = 2.5; return; }
  if (e.button === 0) { mouseDown = true; if (!(W.player.turret && W.player.turret.mode === 'MANUAL') && W.player.wsel !== 4 && !view.paused) fire(W); }
});
window.addEventListener('mouseup', (e) => { sel.draggingModel = false; if (typeof handleReplayStudioMouseUp === 'function') handleReplayStudioMouseUp(); if (W && W.aar && W.aar.ui) W.aar.ui.dragging = false; if (e.button === 2) { if (!view.map) view.zoom = 1; } else mouseDown = false; });
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'AltLeft') { e.preventDefault(); view.look = false; view.lookYaw = 0; view.lookPitch = 0; if (document.exitPointerLock) document.exitPointerLock(); }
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
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  mouseDown = false;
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
  const tp = manualTurret ? 0 : (ax('KeyW', 'KeyS') + ((guiding || kh29pip) ? 0 : ax('ArrowUp', 'ArrowDown')));
  const tr = manualTurret ? 0 : (ax('KeyA', 'KeyD') + ((guiding || kh29pip) ? 0 : ax('ArrowLeft', 'ArrowRight')));
  const ty = manualTurret ? 0 : ax('KeyQ', 'KeyE');
  const zeroLag = !!(W && W.player && W.player.ac && typeof hasZeroControlLag === 'function' && hasZeroControlLag(W.player.ac));
  const sm = (cur, tgt) => zeroLag ? tgt : (cur + (tgt - cur) * Math.min(1, (tgt === 0 ? 10 : 5) * dt));
  inp.pitch = sm(inp.pitch, clamp(tp, -1, 1)); inp.roll = sm(inp.roll, clamp(tr, -1, 1)); inp.yaw = sm(inp.yaw, ty);
  const tbSpec = (typeof getThrottleAirbrakeSpec === 'function' && W && W.player && W.player.ac) ? getThrottleAirbrakeSpec(W.player.ac) : { thrUp: 0.5, thrDn: 0.5 };
  const wantThrUp = !!keys.Space;
  const wantThrDn = !wantThrUp && !!(keys.ControlLeft || keys.ControlRight || keys.ShiftLeft);
  thr = clamp(thr + (wantThrUp ? tbSpec.thrUp : 0) * dt - (wantThrDn ? tbSpec.thrDn : 0) * dt, 0, 1);
  inp.thr = thr; inp.brake = !!keys.KeyB; inp.gun = mouseDown;
  if (W && W.player && W.player.alive && typeof stepJettisonHold === 'function') {
    stepJettisonHold(W, W.player, !!keys.KeyJ, dt);
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;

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
      renderStoryScene(ctx, story, W, view);
      requestAnimationFrame(frame);
      return;
    }
  }

  if (!view.paused && !briefing) {
    if (W.tutorial && typeof stepTutorialRealTime === 'function') {
      stepTutorialRealTime(W, dt);
    }
    const simDt = W.tutorial ? dt * (W.tutorial.timeScale || 0.08) : dt;
    readInput(simDt); acc += simDt;
    W.player.seekDir = view.look ? CAM.f.slice() : null;
    while (acc >= DT) { stepWorld(W, inp); acc -= DT; }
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
      if (startStory('outro', W)) {
        renderStoryScene(ctx, story, W, view);
        requestAnimationFrame(frame);
        return;
      }
    }
    if (W.hitSeq !== lastHit) { lastHit = W.hitSeq; beep(W.hitInfo && W.hitInfo.kill ? 520 : 760, 0.12, 0.07); }
    beepT -= dt;
    if (beepT <= 0 && W.player.alive && !W.over) {
      if (W.railgunWarn || W.tlsWarn || W.subRailWarn) { beep(1850, 0.09, 0.07); beepT = 0.18; }
      else if (W.rwr.some((r) => r.missile)) { beep(1500, 0.08, 0.06); beepT = 0.25; }
      else if (W.rwr.some((r) => r.mode === 'STT')) { beep(900, 0.06); beepT = 0.5; }
      else if (W.irLock) { beep(2200, 0.05, 0.03); beepT = 0.3; }
      else if (W.mission === 8 && W.sub && !W.sub.detected && W.player.madActive && W.player.madValidEnv && W.player.madSignal > 0.12) {
        const sig = W.player.madSignal;
        beep(640 + sig * 880, 0.06, 0.035);
        beepT = Math.max(0.14, 0.85 - sig * 0.72);
      }
    }
  }
  document.getElementById('help').style.visibility = briefing ? 'hidden' : '';
  if (briefing) { sel.t += dt; renderSelect(ctx, sel, view); }
  else renderFrame(ctx, W, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

