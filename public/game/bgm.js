// =====================================================================
// bgm.js — 미션·보스 전용 11트랙 BGM 엔진 & 격납고 BGM 매니저 (IndexedDB + 정적 폴더 하이브리드)
// =====================================================================

// ---------------------------------------------------------------------
// 1. 난이도별 BGM 분기 경계 설정 (배열만 수정하면 M6.5 / SP6 모두 즉시 반영)
// ---------------------------------------------------------------------
const BGM_DIFF_CONFIG = {
  tier1: ['easy', 'normal', 'hard'],   // 1번 곡 구간 (기본: EASY ~ HARD)
  tier2: ['ace', 'apex', 'omega'],     // 2번 곡 구간 (기본: ACE ~ OMEGA)
};

function getBgmDifficultyTier(diffKey) {
  let k = diffKey;
  if (!k) {
    if (typeof DIFF_KEY !== 'undefined' && DIFF_KEY) k = DIFF_KEY;
    else if (typeof DIFF !== 'undefined' && DIFF && DIFF.key) k = DIFF.key;
    else if (typeof DIFF !== 'undefined' && DIFF && DIFF.name) k = DIFF.name;
    else k = 'normal';
  }
  const norm = String(k).toLowerCase();
  if (BGM_DIFF_CONFIG.tier2.includes(norm)) return 2;
  return 1;
}

// ---------------------------------------------------------------------
// 2. 11개 전용 트랙 카탈로그
// ---------------------------------------------------------------------
const BGM_TRACKS = [
  {
    id: 'lux_lunae',
    group: 'campaign',
    missionCode: 'M4',
    missionName: '해상 함대 돌파',
    title: 'Lux Lunae',
    sourceTitle: 'Ace Combat 8: Wings of Theve',
    triggerDesc: '첫 무전 종료 직후 재생 · 텐그리 1 격추 또는 임무 종료 시 정지',
    defaultFile: './bgm/lux_lunae.mp3',
    fallbackFiles: ['./lux_lunae.mp3'],
    matchKeywords: ['lux', 'lunae', '럭스', 'tengri', '텐그리'],
    loop: true,
  },
  {
    id: 'werewolf',
    group: 'campaign',
    missionCode: 'M6',
    missionName: '협곡 침투',
    title: 'Werewolf',
    sourceTitle: 'Ace Combat 7: Skies Unknown',
    triggerDesc: '협곡 침투 임무 출격 시 자동 재생',
    defaultFile: './bgm/werewolf.mp3',
    fallbackFiles: [],
    matchKeywords: ['werewolf', '웨어울프', 'canyon'],
    loop: true,
  },
  {
    id: 'everflow',
    group: 'campaign',
    missionCode: 'M6.5',
    missionName: '달 11 (X-40)',
    tierBadge: 'EASY~HARD',
    title: 'Everflow',
    sourceTitle: 'Ace Combat 8: Wings of Theve',
    triggerDesc: 'X-40 나이트메어 교전 돌입 시 재생 (1티어 난이도)',
    defaultFile: './bgm/everflow.mp3',
    fallbackFiles: [],
    matchKeywords: ['everflow', '에버플로우'],
    loop: true,
  },
  {
    id: 'hortus_regis_alti',
    group: 'campaign',
    missionCode: 'M6.5',
    missionName: '달 11 (X-40)',
    tierBadge: 'ACE~OMEGA',
    title: 'Hortus Regis Alti',
    sourceTitle: 'Ace Combat 8: Wings of Theve',
    triggerDesc: 'X-40 나이트메어 교전 돌입 시 재생 (2티어 고난이도)',
    defaultFile: './bgm/hortus_regis_alti.mp3',
    fallbackFiles: [],
    matchKeywords: ['hortus', 'regis', 'alti', '호르투스'],
    loop: true,
  },
  {
    id: 'daredevil',
    group: 'sp',
    missionCode: 'SP1',
    missionName: '아스널 버드 (AAS)',
    title: 'Daredevil',
    sourceTitle: 'Ace Combat 7: Skies Unknown',
    triggerDesc: 'SP1 출격 및 체크포인트 재개 시 재생',
    defaultFile: './bgm/daredevil.mp3',
    fallbackFiles: [],
    matchKeywords: ['daredevil', '데어데블', 'arsenal', 'aas'],
    loop: true,
  },
  {
    id: 'hero_of_comberth_harbor',
    group: 'sp',
    missionCode: 'SP2',
    missionName: '알리콘 잠수항공모함',
    tierBadge: '합창 싱크',
    title: 'Hero of the Comberth Harbor',
    sourceTitle: 'Ace Combat 7: Skies Unknown',
    triggerDesc: '1·2페이즈 무음 · 주포 상승 시 시작 → 번역 가사 시 합창 지점 동기화',
    defaultFile: './bgm/hero_of_comberth_harbor.mp3',
    fallbackFiles: [],
    matchKeywords: ['comberth', 'harbor', 'hero', 'alicorn', '알리콘'],
    loop: true,
    hasChorusSync: true,
    defaultChorusOffsetSec: 68.0,
  },
  {
    id: 'first_land_battleship',
    group: 'sp',
    missionCode: 'SP3',
    missionName: '잔크서스 (Xanxus)',
    title: 'The 1st Land Battleship',
    sourceTitle: 'SP3 Boss Theme',
    triggerDesc: 'SP3 출격 및 체크포인트 재개 시 재생',
    defaultFile: './bgm/first_land_battleship.mp3',
    fallbackFiles: [],
    matchKeywords: ['battleship', 'land', 'xanxus', '잔크서스', '잔자스', '1st'],
    loop: true,
  },
  {
    id: 'chandelier',
    group: 'sp',
    missionCode: 'SP4',
    missionName: '샹들리에 (Chandelier)',
    title: 'Chandelier',
    sourceTitle: 'Ace Combat 6: Fires of Liberation',
    triggerDesc: 'SP4 출격 및 체크포인트 재개 시 재생',
    defaultFile: './bgm/chandelier.mp3',
    fallbackFiles: [],
    matchKeywords: ['chandelier', '샹들리에'],
    loop: true,
  },
  {
    id: 'stonehenge_defensive',
    group: 'sp',
    missionCode: 'SP5',
    missionName: '스톤헨지 (Stonehenge)',
    title: 'Stonehenge Defensive',
    sourceTitle: 'Ace Combat 7: Skies Unknown',
    triggerDesc: 'SP5 출격 및 체크포인트 재개 시 재생',
    defaultFile: './bgm/stonehenge_defensive.mp3',
    fallbackFiles: [],
    matchKeywords: ['stonehenge', 'defensive', '스톤헨지'],
    loop: true,
  },
  {
    id: 'song_of_wings_rise_above',
    group: 'sp',
    missionCode: 'SP6',
    missionName: 'Pixy (ADFX-02)',
    tierBadge: 'EASY~HARD',
    title: 'Song of Wings -Rise above-',
    sourceTitle: 'SP6 Pixy Theme (Tier 1)',
    triggerDesc: 'SP6 출격 시 재생 (1티어 난이도)',
    defaultFile: './bgm/song_of_wings_rise_above.mp3',
    fallbackFiles: [],
    matchKeywords: ['wings', 'rise', 'above', 'song'],
    loop: true,
  },
  {
    id: 'zero',
    group: 'sp',
    missionCode: 'SP6',
    missionName: 'Pixy (ADFX-02)',
    tierBadge: 'ACE~OMEGA',
    title: 'Zero',
    sourceTitle: 'Ace Combat Zero: The Belkan War',
    triggerDesc: 'SP6 출격 시 재생 (2티어 고난이도)',
    defaultFile: './bgm/zero.mp3',
    fallbackFiles: [],
    matchKeywords: ['zero', 'pixy', '제로'],
    loop: true,
  },
];

const BGM_TRACK_MAP = {};
for (const tr of BGM_TRACKS) BGM_TRACK_MAP[tr.id] = tr;

// 알리콘 번역 가사 합창 구간 인식 키워드 (data.js SCENARIO[8].ingame.cannonCutscene)
const ALICORN_CHORUS_START_MARKER = '공포의 구원, 그것이 구제이고';
const ALICORN_CHORUS_LINES_MARKERS = [
  '공포의 구원, 그것이 구제이고',
  '공포의 구원, 그것이 심판이니',
  '일어나거라, 구원의 양이여',
  '양떼의 너머를 향하여',
  '공포의 구원, 그것은 회복이니',
  '영광스러운 해결책이니, 지옥에서부터 영원까지',
];

function matchTrackByFilename(fileName) {
  if (!fileName) return null;
  const lower = String(fileName).toLowerCase().replace(/[_\-\.\s]+/g, ' ');
  // 1) 슬롯 ID 정확 일치 우선
  for (const tr of BGM_TRACKS) {
    const idNorm = tr.id.replace(/_/g, ' ');
    if (lower.includes(idNorm) || lower.includes(tr.id)) return tr.id;
  }
  // 2) 키워드 점수 기반 매칭 (더 긴 키워드 우선)
  let bestId = null;
  let bestScore = 0;
  for (const tr of BGM_TRACKS) {
    let score = 0;
    for (const kw of (tr.matchKeywords || [])) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.length * 10;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = tr.id;
    }
  }
  return bestId;
}

// ---------------------------------------------------------------------
// 3. 순수 함수: 현재 월드 상태 -> 재생해야 할 BGM 트랙 ID 결정
// ---------------------------------------------------------------------
function resolveMissionBgm(W, diffKey) {
  if (!W || W.isTraining || W.over || W.mission === 11) return null;
  const m = W.mission;
  if (m === 4) {
    if (!W.tengriMusicStarted || W.khanKilledBgmStopped) return null;
    if (W.radioDone && W.radioDone.khanKilled) return null;
    return 'lux_lunae';
  }
  if (m === 6) {
    return 'werewolf';
  }
  if (m === 6.5) {
    const inX40Battle = W.phase === 'M55_BOSS' || !!(W.cutscene && W.cutscene.key === 'x40');
    if (!inX40Battle) return null;
    return getBgmDifficultyTier(diffKey) === 2 ? 'hortus_regis_alti' : 'everflow';
  }
  if (m === 7) return 'daredevil';
  if (m === 8) {
    const inCannonPhase = !!(
      (W.cutscene && W.cutscene.key === 'sub_cannon') ||
      W.phase === 'SUB_CANNON' ||
      (W.sub && W.sub.phase >= 3)
    );
    return inCannonPhase ? 'hero_of_comberth_harbor' : null;
  }
  if (m === 9) return 'first_land_battleship';
  if (m === 10) return 'chandelier';
  if (m === 12) return 'stonehenge_defensive';
  if (m === 13) {
    return getBgmDifficultyTier(diffKey) === 2 ? 'zero' : 'song_of_wings_rise_above';
  }
  return null;
}

// ---------------------------------------------------------------------
// 4. IndexedDB 영구 음원 스토리지 + 오프셋 설정 저장
// ---------------------------------------------------------------------
const BGM_DB_NAME = 'unsungAce_bgm_db';
const BGM_DB_STORE = 'tracks';
const BGM_OFFSETS_KEY = 'unsungAce_bgm_offsets_v1';

const BGM = (() => {
  let dbPromise = null;
  const folderTracks = {}; // id -> { url, fileName, size } (Electron linked local folder)
  const customTracks = {}; // id -> { url, fileName, size, updatedAt }
  const staticStatus = {}; // id -> 'unknown' | 'available' | 'missing'
  let linkedFolderInfo = { folderPath: null, totalFiles: 0, matchedCount: 0, error: null };
  let syncOffsets = {};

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

  function isDesktopAvailable() {
    return !!getDesktopBridge();
  }

  function applyDesktopFolderScan(res) {
    for (const k of Object.keys(folderTracks)) delete folderTracks[k];
    if (!res || !res.folderPath) {
      linkedFolderInfo = { folderPath: null, totalFiles: 0, matchedCount: 0, error: (res && res.error) || null };
      return { ...linkedFolderInfo };
    }
    const files = Array.isArray(res.files) ? res.files : [];
    let matchedCount = 0;
    for (const f of files) {
      if (!f || !f.name || !f.url) continue;
      const id = matchTrackByFilename(f.name);
      if (id && !folderTracks[id]) {
        folderTracks[id] = { url: f.url, fileName: f.name, size: Number(f.size) || 0 };
        matchedCount++;
      }
    }
    linkedFolderInfo = {
      folderPath: res.folderPath,
      totalFiles: files.length,
      matchedCount,
      error: res.error || null,
    };
    return { ...linkedFolderInfo };
  }

  async function scanDesktopFolder() {
    const bridge = getDesktopBridge();
    if (!bridge || typeof bridge.scanBgmFolder !== 'function') return { ...linkedFolderInfo };
    try {
      const res = await bridge.scanBgmFolder();
      return applyDesktopFolderScan(res);
    } catch (_) {
      return { ...linkedFolderInfo };
    }
  }

  async function selectDesktopFolder() {
    const bridge = getDesktopBridge();
    if (!bridge || typeof bridge.selectBgmFolder !== 'function') return { canceled: true, ...linkedFolderInfo };
    try {
      const res = await bridge.selectBgmFolder();
      if (res && res.canceled) return { canceled: true, ...linkedFolderInfo };
      return { canceled: false, ...applyDesktopFolderScan(res) };
    } catch (_) {
      return { canceled: true, ...linkedFolderInfo };
    }
  }

  async function clearDesktopFolder() {
    const bridge = getDesktopBridge();
    if (bridge && typeof bridge.clearBgmFolder === 'function') {
      try { await bridge.clearBgmFolder(); } catch (_) {}
    }
    return applyDesktopFolderScan({ folderPath: null, files: [] });
  }

  async function openDesktopFolder() {
    const bridge = getDesktopBridge();
    if (!bridge || typeof bridge.openBgmFolder !== 'function') return false;
    try {
      const res = await bridge.openBgmFolder();
      return !!(res && res.ok);
    } catch (_) {
      return false;
    }
  }

  function getDesktopFolderInfo() {
    return { ...linkedFolderInfo };
  }

  function loadOffsets() {
    syncOffsets = {};
    for (const tr of BGM_TRACKS) {
      if (typeof tr.defaultChorusOffsetSec === 'number') {
        syncOffsets[tr.id] = tr.defaultChorusOffsetSec;
      }
    }
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(BGM_OFFSETS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          for (const k of Object.keys(parsed)) {
            const v = Number(parsed[k]);
            if (Number.isFinite(v) && v >= 0 && v <= 900) syncOffsets[k] = Math.round(v * 10) / 10;
          }
        }
      }
    } catch (_) {}
  }

  function saveOffsets() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(BGM_OFFSETS_KEY, JSON.stringify(syncOffsets));
    } catch (_) {}
  }

  function getChorusOffset(id) {
    const tr = BGM_TRACK_MAP[id];
    const v = syncOffsets[id];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    return (tr && typeof tr.defaultChorusOffsetSec === 'number') ? tr.defaultChorusOffsetSec : 0;
  }

  function setChorusOffset(id, sec) {
    const clamped = Math.round(Math.max(0, Math.min(900, Number(sec) || 0)) * 10) / 10;
    syncOffsets[id] = clamped;
    saveOffsets();
    return clamped;
  }

  loadOffsets();

  function openDb() {
    if (dbPromise) return dbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(BGM_DB_NAME, 1);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(BGM_DB_STORE)) {
            db.createObjectStore(BGM_DB_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function initStorage() {
    const db = await openDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(BGM_DB_STORE, 'readonly');
        const store = tx.objectStore(BGM_DB_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
          const rows = req.result || [];
          for (const row of rows) {
            if (row && row.id && row.blob && typeof URL !== 'undefined') {
              if (customTracks[row.id] && customTracks[row.id].url) {
                try { URL.revokeObjectURL(customTracks[row.id].url); } catch (_) {}
              }
              customTracks[row.id] = {
                url: URL.createObjectURL(row.blob),
                fileName: row.fileName || (row.id + '.mp3'),
                size: row.size || row.blob.size || 0,
                updatedAt: row.updatedAt || Date.now(),
              };
            }
          }
          resolve();
        };
        req.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  async function saveCustomTrack(id, file) {
    if (!BGM_TRACK_MAP[id] || !file) return false;
    const blob = file instanceof Blob ? file : null;
    if (!blob) return false;
    const record = {
      id,
      blob,
      fileName: file.name || (id + '.mp3'),
      size: file.size || blob.size || 0,
      updatedAt: Date.now(),
    };
    if (typeof URL !== 'undefined') {
      if (customTracks[id] && customTracks[id].url) {
        try { URL.revokeObjectURL(customTracks[id].url); } catch (_) {}
      }
      customTracks[id] = {
        url: URL.createObjectURL(blob),
        fileName: record.fileName,
        size: record.size,
        updatedAt: record.updatedAt,
      };
    }
    const db = await openDb();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(BGM_DB_STORE, 'readwrite');
          tx.objectStore(BGM_DB_STORE).put(record);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (_) {
          resolve();
        }
      });
    }
    return true;
  }

  async function removeCustomTrack(id) {
    if (customTracks[id] && customTracks[id].url && typeof URL !== 'undefined') {
      try { URL.revokeObjectURL(customTracks[id].url); } catch (_) {}
    }
    delete customTracks[id];
    const db = await openDb();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(BGM_DB_STORE, 'readwrite');
          tx.objectStore(BGM_DB_STORE).delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (_) {
          resolve();
        }
      });
    }
    if (state.previewId === id) stopPreview();
    return true;
  }

  async function clearAllCustomTracks() {
    stopPreview();
    for (const id of Object.keys(customTracks)) {
      if (customTracks[id] && customTracks[id].url && typeof URL !== 'undefined') {
        try { URL.revokeObjectURL(customTracks[id].url); } catch (_) {}
      }
      delete customTracks[id];
    }
    const db = await openDb();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(BGM_DB_STORE, 'readwrite');
          tx.objectStore(BGM_DB_STORE).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (_) {
          resolve();
        }
      });
    }
    return true;
  }

  async function probeStaticFiles() {
    if (typeof fetch !== 'function') return;
    await Promise.all(BGM_TRACKS.map(async (tr) => {
      const candidates = [tr.defaultFile, ...(tr.fallbackFiles || [])];
      for (const url of candidates) {
        try {
          const resp = await fetch(url, { method: 'HEAD' });
          if (resp.ok) {
            const ct = (resp.headers.get('content-type') || '').toLowerCase();
            // Vite SPA fallback이 text/html을 돌려주는 경우 오탐 방지
            if (!ct.includes('text/html')) {
              staticStatus[tr.id] = 'available';
              return;
            }
          }
        } catch (_) {}
      }
      staticStatus[tr.id] = 'missing';
    }));
  }

  function getTrackSources(id) {
    const tr = BGM_TRACK_MAP[id];
    if (!tr) return [];
    const list = [];
    if (folderTracks[id] && folderTracks[id].url) list.push(folderTracks[id].url);
    if (customTracks[id] && customTracks[id].url) list.push(customTracks[id].url);
    if (tr.defaultFile) list.push(tr.defaultFile);
    if (tr.fallbackFiles && tr.fallbackFiles.length) {
      for (const f of tr.fallbackFiles) list.push(f);
    }
    return list;
  }

  function getTrackStatus(id) {
    if (folderTracks[id]) return { kind: 'folder', fileName: folderTracks[id].fileName, size: folderTracks[id].size };
    if (customTracks[id]) return { kind: 'custom', fileName: customTracks[id].fileName, size: customTracks[id].size };
    if (staticStatus[id] === 'available') return { kind: 'static', fileName: BGM_TRACK_MAP[id]?.defaultFile || '' };
    return { kind: 'missing', fileName: '' };
  }

  // -------------------------------------------------------------------
  // 5. 재생 엔진 (페이드 인/아웃, 무전 덕킹, 일시정지, 알리콘 합창 점프)
  // -------------------------------------------------------------------
  const state = {
    currentId: null,
    audio: null,
    srcCandidates: [],
    srcIdx: 0,
    fadeGain: 0,         // 0..1 현재 페이드 게인
    fadeTarget: 0,       // 0..1 목표 페이드 게인
    fadeSpeed: 1.5,      // 초당 변화율
    duckGain: 1,         // 0.42..1 무전 덕킹 현재 계수
    duckTarget: 1,       // 무전 덕킹 목표 계수
    stopping: false,
    pausedByGame: false,
    pendingPlay: false,  // 자동재생 차단 시 첫 사용자 제스처에서 재시도
    pendingSeekSec: null,
    chorusSyncDip: 0,    // 합창 점프 시 0.25초 부드러운 크로스 딥
    alicornChorusSynced: false,
    // 격납고 BGM 매니저 미리듣기 상태
    previewAudio: null,
    previewId: null,
    previewMode: 'start',
  };

  function getTargetUserVolume() {
    const u = typeof window !== 'undefined' ? window.USER_SETTINGS : null;
    if (!u) return 0.65;
    if (u.muted || u.bgmMuted) return 0;
    const bv = typeof u.bgmVolume === 'number' && Number.isFinite(u.bgmVolume) ? u.bgmVolume : 0.65;
    return Math.max(0, Math.min(1, bv));
  }

  function applyAudioVolume() {
    if (!state.audio) return;
    const base = getTargetUserVolume();
    const dipMul = state.chorusSyncDip > 0 ? Math.max(0.18, 1 - state.chorusSyncDip * 2.8) : 1;
    const v = Math.max(0, Math.min(1, base * state.fadeGain * state.duckGain * dipMul));
    try { state.audio.volume = v; } catch (_) {}
  }

  function destroyActiveAudio() {
    if (state.audio) {
      try {
        state.audio.pause();
        state.audio.removeAttribute('src');
        state.audio.load();
      } catch (_) {}
      state.audio = null;
    }
    state.currentId = null;
    state.fadeGain = 0;
    state.fadeTarget = 0;
    state.stopping = false;
    state.pausedByGame = false;
    state.pendingPlay = false;
    state.pendingSeekSec = null;
    state.chorusSyncDip = 0;
    state.alicornChorusSynced = false;
  }

  function seekAudioSafe(audioEl, sec) {
    if (!audioEl || !Number.isFinite(sec) || sec < 0) return;
    const doSeek = () => {
      try {
        const dur = audioEl.duration;
        const clamped = (Number.isFinite(dur) && dur > 1) ? Math.min(sec, Math.max(0, dur - 0.5)) : sec;
        audioEl.currentTime = clamped;
      } catch (_) {}
    };
    if (audioEl.readyState >= 1) {
      doSeek();
    } else {
      state.pendingSeekSec = sec;
      const onMeta = () => {
        audioEl.removeEventListener('loadedmetadata', onMeta);
        if (state.audio === audioEl && state.pendingSeekSec != null) {
          const s = state.pendingSeekSec;
          state.pendingSeekSec = null;
          seekAudioSafe(audioEl, s);
        }
      };
      audioEl.addEventListener('loadedmetadata', onMeta);
    }
  }

  function tryLoadCandidate(audioEl, trackId) {
    if (state.audio !== audioEl || state.currentId !== trackId) return;
    if (state.srcIdx >= state.srcCandidates.length) {
      // 모든 소스 실패 시 조용히 정리 (콘솔 스팸 없음)
      state.pendingPlay = false;
      return;
    }
    const url = state.srcCandidates[state.srcIdx++];
    audioEl.src = url;
    audioEl.load();
    if (state.pendingSeekSec != null && state.pendingSeekSec > 0) {
      seekAudioSafe(audioEl, state.pendingSeekSec);
    }
    const p = audioEl.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        state.pendingPlay = false;
      }).catch((err) => {
        if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) {
          state.pendingPlay = true;
        }
      });
    }
  }

  function playTrack(id, opts) {
    opts = opts || {};
    const tr = BGM_TRACK_MAP[id];
    if (!tr) return false;
    stopPreview();

    const startTime = typeof opts.startTime === 'number' && Number.isFinite(opts.startTime) ? Math.max(0, opts.startTime) : 0;
    const fadeIn = typeof opts.fadeIn === 'number' ? Math.max(0.05, opts.fadeIn) : 0.85;

    // 이미 같은 트랙이 재생 중이고 강제 재시작이 아니면 페이드 인 유지
    if (state.currentId === id && state.audio && !opts.restart) {
      state.stopping = false;
      state.fadeTarget = 1;
      state.fadeSpeed = 1 / fadeIn;
      if (state.audio.paused && !state.pausedByGame) {
        state.audio.play().catch(() => { state.pendingPlay = true; });
      }
      return true;
    }

    destroyActiveAudio();
    const sources = getTrackSources(id);
    if (!sources.length || typeof Audio === 'undefined') {
      state.currentId = id;
      state.fadeGain = 1;
      state.fadeTarget = 1;
      return true;
    }

    const el = new Audio();
    el.loop = tr.loop !== false;
    el.preload = 'auto';
    el.volume = 0;

    state.currentId = id;
    state.audio = el;
    state.srcCandidates = sources;
    state.srcIdx = 0;
    state.fadeGain = 0;
    state.fadeTarget = 1;
    state.fadeSpeed = 1 / fadeIn;
    state.stopping = false;
    state.pausedByGame = false;
    state.pendingSeekSec = startTime > 0 ? startTime : null;
    state.alicornChorusSynced = !!opts.alreadySynced;

    el.addEventListener('error', () => {
      if (state.audio === el && state.currentId === id) {
        tryLoadCandidate(el, id);
      }
    });

    tryLoadCandidate(el, id);
    applyAudioVolume();
    return true;
  }

  function stop(fadeOutSec) {
    if (!state.currentId && !state.audio) return;
    const dur = typeof fadeOutSec === 'number' ? fadeOutSec : 0.65;
    if (dur <= 0.02 || !state.audio) {
      destroyActiveAudio();
      return;
    }
    state.stopping = true;
    state.fadeTarget = 0;
    state.fadeSpeed = 1 / Math.max(0.05, dur);
  }

  function syncToChorus(id) {
    const trackId = id || 'hero_of_comberth_harbor';
    const offset = getChorusOffset(trackId);
    if (state.currentId !== trackId || !state.audio) {
      playTrack(trackId, { startTime: offset, fadeIn: 0.45, restart: true, alreadySynced: true });
      return true;
    }
    state.alicornChorusSynced = true;
    const curT = Number.isFinite(state.audio.currentTime) ? state.audio.currentTime : 0;
    // 이미 목표 합창 지점 ±1.5초 이내면 끊김 없이 그대로 진행!
    if (Math.abs(curT - offset) <= 1.5 && !state.audio.paused) {
      return true;
    }
    state.chorusSyncDip = 0.28;
    seekAudioSafe(state.audio, offset);
    if (state.audio.paused && !state.pausedByGame) {
      state.audio.play().catch(() => { state.pendingPlay = true; });
    }
    applyAudioVolume();
    return true;
  }

  function onRadioLine(W, line) {
    if (!W || !line || !line.text) return;
    if (W.mission === 8) {
      const txt = String(line.text);
      if (txt.includes(ALICORN_CHORUS_START_MARKER)) {
        W._alicornChorusActive = true;
        syncToChorus('hero_of_comberth_harbor');
      } else if (ALICORN_CHORUS_LINES_MARKERS.some((m) => txt.includes(m))) {
        W._alicornChorusActive = true;
      } else if (W._alicornChorusActive) {
        W._alicornChorusActive = false;
      }
    }
  }

  function setPaused(isPaused) {
    if (!state.audio) return;
    if (isPaused) {
      if (!state.pausedByGame) {
        state.pausedByGame = true;
        try { state.audio.pause(); } catch (_) {}
      }
    } else if (state.pausedByGame) {
      state.pausedByGame = false;
      if (!state.stopping && state.currentId) {
        state.audio.play().catch(() => { state.pendingPlay = true; });
      }
    }
  }

  function unlockFromUserGesture() {
    if (state.pendingPlay && state.audio && !state.pausedByGame && !state.stopping) {
      state.pendingPlay = false;
      state.audio.play().catch(() => { state.pendingPlay = true; });
    }
  }

  function syncWorld(W, ctxFlags) {
    ctxFlags = ctxFlags || {};
    const dt = typeof ctxFlags.dt === 'number' ? Math.min(0.1, Math.max(0, ctxFlags.dt)) : 1 / 60;
    const inHangarOrModal = !!(ctxFlags.briefing || ctxFlags.storyActive || ctxFlags.replayActive);

    if (inHangarOrModal || !W || W.isTraining || W.over) {
      if (state.currentId && !state.stopping) stop(0.6);
      stepGain(dt, false, false);
      return;
    }

    setPaused(!!ctxFlags.paused);

    const desiredId = resolveMissionBgm(W, ctxFlags.diffKey);
    if (desiredId && state.currentId !== desiredId) {
      // SP2 알리콘 Phase 3 체크포인트 복원 등 이미 3페이즈 전투 중이면 합창 지점부터 바로 진입
      const isAlicornPhase3Resume = (
        desiredId === 'hero_of_comberth_harbor' &&
        W.sub && W.sub.phase >= 3 && !W.cutscene
      );
      playTrack(desiredId, {
        startTime: isAlicornPhase3Resume ? getChorusOffset(desiredId) : 0,
        fadeIn: 0.9,
        alreadySynced: isAlicornPhase3Resume,
      });
    } else if (!desiredId && state.currentId && !state.stopping) {
      stop(0.75);
    }

    const radioActive = !!(W.radioCur && W.radioCur.text);
    const gentleChorusDuck = !!(
      W.mission === 8 &&
      radioActive &&
      (W._alicornChorusActive || ALICORN_CHORUS_LINES_MARKERS.some((m) => String(W.radioCur.text).includes(m)))
    );
    stepGain(dt, radioActive, gentleChorusDuck);
  }

  function stepGain(dt, radioActive, gentleChorusDuck) {
    // 1) 페이드 게인 램프
    if (state.fadeGain < state.fadeTarget) {
      state.fadeGain = Math.min(state.fadeTarget, state.fadeGain + state.fadeSpeed * dt);
    } else if (state.fadeGain > state.fadeTarget) {
      state.fadeGain = Math.max(state.fadeTarget, state.fadeGain - state.fadeSpeed * dt);
    }
    if (state.stopping && state.fadeGain <= 0.001) {
      destroyActiveAudio();
      return;
    }

    // 2) 무전 덕킹 램프 (일반 무전 42%, 알리콘 합창 번역 대사는 75%로 웅장함 유지)
    state.duckTarget = radioActive ? (gentleChorusDuck ? 0.75 : 0.42) : 1.0;
    const duckRate = radioActive ? 3.2 : 1.6;
    if (state.duckGain < state.duckTarget) {
      state.duckGain = Math.min(state.duckTarget, state.duckGain + duckRate * dt);
    } else if (state.duckGain > state.duckTarget) {
      state.duckGain = Math.max(state.duckTarget, state.duckGain - duckRate * dt);
    }

    // 3) 합창 점프 딥 복구
    if (state.chorusSyncDip > 0) {
      state.chorusSyncDip = Math.max(0, state.chorusSyncDip - dt);
    }

    applyAudioVolume();
  }

  // -------------------------------------------------------------------
  // 6. 격납고 BGM 매니저 미리듣기
  // -------------------------------------------------------------------
  function stopPreview() {
    if (state.previewAudio) {
      try {
        state.previewAudio.pause();
        state.previewAudio.removeAttribute('src');
        state.previewAudio.load();
      } catch (_) {}
      state.previewAudio = null;
    }
    state.previewId = null;
    state.previewMode = 'start';
  }

  function playPreview(id, fromChorus) {
    const mode = fromChorus ? 'chorus' : 'start';
    if (state.previewId === id && state.previewMode === mode && state.previewAudio && !state.previewAudio.paused) {
      stopPreview();
      return false;
    }
    stopPreview();
    const sources = getTrackSources(id);
    if (!sources.length || typeof Audio === 'undefined') return false;

    const el = new Audio();
    let idx = 0;
    const startSec = fromChorus ? getChorusOffset(id) : 0;
    el.volume = Math.max(0.15, getTargetUserVolume() || 0.65);

    const tryNext = () => {
      if (state.previewAudio !== el) return;
      if (idx >= sources.length) {
        stopPreview();
        if (typeof window !== 'undefined' && typeof window._refreshBgmManagerUi === 'function') {
          window._refreshBgmManagerUi('해당 슬롯에 재생 가능한 음원 파일이 없습니다. 파일을 먼저 등록해 주세요.', '#ff8a7a');
        }
        return;
      }
      el.src = sources[idx++];
      el.load();
      if (startSec > 0) {
        const onMeta = () => {
          el.removeEventListener('loadedmetadata', onMeta);
          try {
            const dur = el.duration;
            el.currentTime = (Number.isFinite(dur) && dur > 1) ? Math.min(startSec, Math.max(0, dur - 0.5)) : startSec;
          } catch (_) {}
        };
        el.addEventListener('loadedmetadata', onMeta);
      }
      el.play().catch(() => {});
    };

    el.addEventListener('error', tryNext);
    el.addEventListener('ended', () => {
      if (state.previewAudio === el) {
        stopPreview();
        if (typeof window !== 'undefined' && typeof window._refreshBgmManagerUi === 'function') {
          window._refreshBgmManagerUi();
        }
      }
    });

    state.previewAudio = el;
    state.previewId = id;
    state.previewMode = mode;
    tryNext();
    return true;
  }

  function updatePreviewVolume() {
    if (state.previewAudio) {
      try { state.previewAudio.volume = getTargetUserVolume(); } catch (_) {}
    }
  }

  function getNowPlayingInfo() {
    if (!state.currentId || state.stopping) return null;
    const tr = BGM_TRACK_MAP[state.currentId];
    return tr ? { id: tr.id, title: tr.title, missionCode: tr.missionCode } : null;
  }

  function getReadyCount() {
    let n = 0;
    for (const tr of BGM_TRACKS) {
      const st = getTrackStatus(tr.id);
      if (st.kind === 'folder' || st.kind === 'custom' || st.kind === 'static') n++;
    }
    return n;
  }

  // 초기화 (브라우저 환경에서만)
  if (typeof window !== 'undefined') {
    initStorage().then(() => {
      Promise.all([scanDesktopFolder(), probeStaticFiles()]).then(() => {
        if (typeof window._refreshBgmManagerUi === 'function') window._refreshBgmManagerUi();
      });
    });
  }

  return {
    TRACKS: BGM_TRACKS,
    TRACK_MAP: BGM_TRACK_MAP,
    DIFF_CONFIG: BGM_DIFF_CONFIG,
    getDifficultyTier: getBgmDifficultyTier,
    resolveMissionBgm,
    matchTrackByFilename,
    initStorage,
    probeStaticFiles,
    isDesktopAvailable,
    applyDesktopFolderScan,
    scanDesktopFolder,
    selectDesktopFolder,
    clearDesktopFolder,
    openDesktopFolder,
    getDesktopFolderInfo,
    saveCustomTrack,
    removeCustomTrack,
    clearAllCustomTracks,
    getTrackSources,
    getTrackStatus,
    getReadyCount,
    getChorusOffset,
    setChorusOffset,
    playTrack,
    stop,
    syncToChorus,
    onRadioLine,
    setPaused,
    syncWorld,
    unlockFromUserGesture,
    playPreview,
    stopPreview,
    updatePreviewVolume,
    getNowPlayingInfo,
    getState: () => ({
      currentId: state.currentId,
      fadeGain: state.fadeGain,
      duckGain: state.duckGain,
      stopping: state.stopping,
      pausedByGame: state.pausedByGame,
      previewId: state.previewId,
      previewMode: state.previewMode,
      alicornChorusSynced: state.alicornChorusSynced,
    }),
  };
})();

if (typeof window !== 'undefined') {
  window.BGM = BGM;
}

// ---------------------------------------------------------------------
// 7. 격납고 BGM 매니저 전술 모달 UI (DOM 오버레이 — 파일 업로드·일괄 매칭·알리콘 합창 미세조정)
// ---------------------------------------------------------------------
(function initBgmManagerModal() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  let overlay = null;
  let statusBannerText = '';
  let statusBannerCol = '#7dff8a';
  let confirmClearAll = false;

  function ensureStyles() {
    if (document.getElementById('bgm-mgr-style')) return;
    const style = document.createElement('style');
    style.id = 'bgm-mgr-style';
    style.textContent = `
      #bgm-mgr-overlay {
        position: fixed; inset: 0; z-index: 60;
        background: rgba(3, 9, 12, 0.84);
        display: none; align-items: center; justify-content: center;
        font-family: Consolas, 'Malgun Gothic', monospace;
        color: #dcf7e6;
      }
      #bgm-mgr-overlay.open { display: flex; }
      #bgm-mgr-panel {
        width: min(1060px, calc(100vw - 36px));
        max-height: calc(100vh - 36px);
        background: rgba(7, 17, 20, 0.97);
        border: 2px solid #58d8ff;
        box-shadow: 0 0 28px rgba(0, 0, 0, 0.78);
        display: flex; flex-direction: column;
        overflow: hidden;
      }
      .bgm-hdr {
        display: flex; align-items: center; justify-content: space-between;
        padding: 12px 18px;
        border-bottom: 1px solid rgba(88, 216, 255, 0.35);
        background: rgba(10, 26, 30, 0.95);
        gap: 12px;
      }
      .bgm-hdr-title { font-size: 16px; font-weight: 700; color: #7dff8a; letter-spacing: 0.4px; }
      .bgm-hdr-sub { font-size: 11.5px; color: #90b8b0; margin-top: 2px; }
      .bgm-hdr-ctrl { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .bgm-btn {
        background: rgba(16, 42, 46, 0.92); color: #d8fff0;
        border: 1px solid rgba(125, 255, 138, 0.55);
        padding: 5px 10px; font-family: inherit; font-size: 11.5px;
        cursor: pointer; transition: background 0.12s;
      }
      .bgm-btn:hover { background: rgba(28, 72, 66, 0.96); }
      .bgm-btn.cyan { border-color: #58d8ff; color: #a8ecff; background: rgba(14, 38, 54, 0.92); }
      .bgm-btn.cyan:hover { background: rgba(24, 62, 86, 0.96); }
      .bgm-btn.gold { border-color: #ffd24a; color: #ffe58f; background: rgba(54, 42, 14, 0.92); }
      .bgm-btn.gold:hover { background: rgba(78, 60, 18, 0.96); }
      .bgm-btn.danger { border-color: #ff6a6a; color: #ffb8b8; background: rgba(68, 18, 22, 0.92); }
      .bgm-btn.danger:hover { background: rgba(98, 26, 32, 0.96); }
      .bgm-btn.active { background: rgba(34, 96, 62, 0.96); border-color: #7dff8a; color: #fff; }
      .bgm-vol-wrap {
        display: flex; align-items: center; gap: 6px;
        padding: 4px 10px; background: rgba(8, 22, 24, 0.9);
        border: 1px solid rgba(125, 255, 138, 0.35); font-size: 11.5px;
      }
      .bgm-vol-wrap input[type="range"] { width: 92px; accent-color: #7dff8a; cursor: pointer; }
      .bgm-dropzone {
        margin: 10px 18px 6px; padding: 10px 14px;
        border: 1.5px dashed rgba(88, 216, 255, 0.6);
        background: rgba(10, 28, 36, 0.72);
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        font-size: 12px; color: #b8e8f8;
      }
      .bgm-dropzone.dragover {
        border-color: #7dff8a; background: rgba(18, 54, 42, 0.85); color: #fff;
      }
      .bgm-status {
        margin: 0 18px 6px; font-size: 11.5px; min-height: 16px;
      }
      .bgm-body {
        overflow-y: auto; padding: 6px 18px 16px; flex: 1;
      }
      .bgm-group-hdr {
        font-size: 12px; font-weight: 700; color: #58d8ff;
        margin: 10px 0 6px; padding-bottom: 4px;
        border-bottom: 1px solid rgba(88, 216, 255, 0.25);
        letter-spacing: 0.5px;
      }
      .bgm-row {
        background: rgba(10, 22, 24, 0.88);
        border: 1px solid rgba(90, 180, 145, 0.28);
        padding: 8px 12px; margin-bottom: 6px;
        display: flex; flex-direction: column; gap: 6px;
      }
      .bgm-row.ready { border-color: rgba(125, 255, 138, 0.5); }
      .bgm-row-main {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
      }
      .bgm-row-left { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
      .bgm-code {
        min-width: 48px; text-align: center; padding: 3px 6px;
        font-size: 11px; font-weight: 700;
        background: rgba(18, 48, 40, 0.9); border: 1px solid #7dff8a; color: #7dff8a;
      }
      .bgm-code.sp { background: rgba(46, 34, 14, 0.9); border-color: #ffd24a; color: #ffd24a; }
      .bgm-info { min-width: 0; flex: 1; }
      .bgm-title-line { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
      .bgm-track-title { font-size: 13px; font-weight: 700; color: #f2fff6; }
      .bgm-mission-sub { font-size: 11.5px; color: #8ab4a6; }
      .bgm-tier {
        font-size: 10px; padding: 1px 5px;
        border: 1px solid #ffd24a; color: #ffd24a; background: rgba(58, 44, 12, 0.85);
      }
      .bgm-meta-line {
        font-size: 11px; color: #7e9e96; margin-top: 2px;
        display: flex; gap: 10px; flex-wrap: wrap;
      }
      .bgm-st-custom { color: #7dff8a; font-weight: 700; }
      .bgm-st-folder { color: #ffd24a; font-weight: 700; }
      .bgm-st-static { color: #58d8ff; font-weight: 700; }
      .bgm-st-missing { color: #7a8d8a; }
      .bgm-desktop-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
        margin: 10px 18px 0; padding: 9px 14px;
        background: rgba(14, 34, 24, 0.88);
        border: 1px solid rgba(125, 255, 138, 0.45);
        font-size: 12px; color: #d8ffe2;
      }
      .bgm-desktop-path { color: #ffd24a; word-break: break-all; font-size: 11.5px; }
      .bgm-row-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
      .bgm-sync-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        padding: 6px 10px;
        background: rgba(34, 24, 12, 0.72);
        border: 1px solid rgba(255, 210, 74, 0.42);
        font-size: 11.5px; color: #ffe699;
      }
      .bgm-sync-ctrls { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
      .bgm-sync-input {
        width: 64px; padding: 3px 5px;
        background: #061014; color: #ffd24a;
        border: 1px solid rgba(255, 210, 74, 0.6);
        font-family: inherit; font-size: 12px; text-align: right;
      }
    `;
    document.head.appendChild(style);
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderModal() {
    if (!overlay) return;
    const u = window.USER_SETTINGS || { bgmVolume: 0.65, bgmMuted: false };
    const bgmVolPct = Math.round((typeof u.bgmVolume === 'number' ? u.bgmVolume : 0.65) * 100);
    const bgmMuted = !!u.bgmMuted;
    const readyCount = BGM.getReadyCount();
    const stNow = BGM.getState();

    const isDesktop = BGM.isDesktopAvailable();
    const folderInfo = BGM.getDesktopFolderInfo();

    const buildRows = (group) => BGM_TRACKS.filter((t) => t.group === group).map((tr) => {
      const st = BGM.getTrackStatus(tr.id);
      const isPlayingStart = stNow.previewId === tr.id && stNow.previewMode === 'start';
      const isPlayingChorus = stNow.previewId === tr.id && stNow.previewMode === 'chorus';
      const statusHtml = st.kind === 'folder'
        ? `<span class="bgm-st-folder">✓ 데스크톱 폴더 연동: ${escapeHtml(st.fileName)}</span>`
        : st.kind === 'custom'
          ? `<span class="bgm-st-custom">✓ 로컬 저장됨: ${escapeHtml(st.fileName)}</span>`
          : st.kind === 'static'
            ? `<span class="bgm-st-static">✓ 폴더 파일 감지 (${escapeHtml(tr.defaultFile.replace('./', ''))})</span>`
            : `<span class="bgm-st-missing">미등록 (예상 경로: public/game/${escapeHtml(tr.defaultFile.replace('./', ''))})</span>`;

      const chorusHtml = tr.hasChorusSync ? `
        <div class="bgm-sync-bar">
          <span>♪ 알리콘 번역 가사("…공포의 구원") 합창 점프 타임스탬프 (주포 상승 시 0:00 시작 → 번역 대사 시 점프)</span>
          <div class="bgm-sync-ctrls">
            <button class="bgm-btn gold" data-act="nudge" data-id="${tr.id}" data-delta="-1">-1.0s</button>
            <button class="bgm-btn gold" data-act="nudge" data-id="${tr.id}" data-delta="-0.5">-0.5s</button>
            <input class="bgm-sync-input" type="number" step="0.5" min="0" max="900" data-act="offsetInput" data-id="${tr.id}" value="${BGM.getChorusOffset(tr.id).toFixed(1)}" />
            <span>초</span>
            <button class="bgm-btn gold" data-act="nudge" data-id="${tr.id}" data-delta="0.5">+0.5s</button>
            <button class="bgm-btn gold" data-act="nudge" data-id="${tr.id}" data-delta="1">+1.0s</button>
            <button class="bgm-btn ${isPlayingChorus ? 'active' : 'gold'}" data-act="previewChorus" data-id="${tr.id}">${isPlayingChorus ? '■ 정지' : '▶ 합창 미리듣기'}</button>
          </div>
        </div>
      ` : '';

      return `
        <div class="bgm-row ${st.kind !== 'missing' ? 'ready' : ''}">
          <div class="bgm-row-main">
            <div class="bgm-row-left">
              <div class="bgm-code ${tr.group === 'sp' ? 'sp' : ''}">${escapeHtml(tr.missionCode)}</div>
              <div class="bgm-info">
                <div class="bgm-title-line">
                  <span class="bgm-track-title">${escapeHtml(tr.title)}</span>
                  <span class="bgm-mission-sub">${escapeHtml(tr.missionName)} · ${escapeHtml(tr.sourceTitle)}</span>
                  ${tr.tierBadge ? `<span class="bgm-tier">${escapeHtml(tr.tierBadge)}</span>` : ''}
                </div>
                <div class="bgm-meta-line">
                  <span>${escapeHtml(tr.triggerDesc)}</span>
                  <span>|</span>
                  ${statusHtml}
                </div>
              </div>
            </div>
            <div class="bgm-row-actions">
              <button class="bgm-btn cyan" data-act="uploadOne" data-id="${tr.id}">📁 파일 등록</button>
              <button class="bgm-btn ${isPlayingStart ? 'active' : ''}" data-act="preview" data-id="${tr.id}">${isPlayingStart ? '■ 정지' : '▶ 미리듣기'}</button>
              ${st.kind === 'custom' ? `<button class="bgm-btn danger" data-act="removeOne" data-id="${tr.id}" title="로컬 저장 음원 해제">✕</button>` : ''}
            </div>
          </div>
          ${chorusHtml}
        </div>
      `;
    }).join('');

    const desktopBarHtml = isDesktop ? `
      <div class="bgm-desktop-bar">
        <div>
          <div>🖥 <strong>데스크톱 로컬 BGM 폴더 연동</strong> ${folderInfo.folderPath ? `(${folderInfo.matchedCount}곡 자동 매칭 / 폴더 내 오디오 ${folderInfo.totalFiles}개)` : '(미연결)'}</div>
          <div class="bgm-desktop-path">${folderInfo.folderPath ? escapeHtml(folderInfo.folderPath) : 'PC의 음악 폴더를 연결하면 파일 복사 없이 실시간 스캔하여 재생합니다.'}</div>
        </div>
        <div class="bgm-row-actions">
          <button class="bgm-btn" data-act="desktopLinkFolder">📂 BGM 폴더 연결</button>
          ${folderInfo.folderPath ? `
            <button class="bgm-btn cyan" data-act="desktopRescan">↻ 다시 스캔</button>
            <button class="bgm-btn gold" data-act="desktopOpenFolder">폴더 열기</button>
            <button class="bgm-btn danger" data-act="desktopClearFolder">연결 해제</button>
          ` : ''}
        </div>
      </div>
    ` : '';

    overlay.innerHTML = `
      <div id="bgm-mgr-panel">
        <div class="bgm-hdr">
          <div>
            <div class="bgm-hdr-title">🎵 TACTICAL BGM MANAGER // 미션·보스 전용 사운드트랙 (${readyCount} / ${BGM_TRACKS.length} 준비됨)</div>
            <div class="bgm-hdr-sub">${isDesktop ? 'PC BGM 폴더를 직접 연결하거나, 개별 슬롯에 음원을 등록해 오프라인으로 즉시 재생할 수 있습니다.' : '로컬 음원 등록 시 브라우저(IndexedDB)에 영구 저장되며, 폴더 일괄 불러오기 및 public/game/bgm/ 자동 탐색을 지원합니다.'}</div>
          </div>
          <div class="bgm-hdr-ctrl">
            <div class="bgm-vol-wrap">
              <span>BGM</span>
              <input id="bgm-mgr-vol" type="range" min="0" max="100" value="${bgmVolPct}" />
              <span id="bgm-mgr-vol-lbl">${bgmVolPct}%</span>
            </div>
            <button class="bgm-btn ${bgmMuted ? 'danger' : ''}" data-act="toggleBgmMute">${bgmMuted ? '🔇 BGM 꺼짐' : '🔊 BGM 켜짐'}</button>
            <button class="bgm-btn danger" data-act="clearAll">${confirmClearAll ? '⚠ 정말 전부 삭제?' : '전체 초기화'}</button>
            <button class="bgm-btn cyan" data-act="close">[ESC] 닫기</button>
          </div>
        </div>
        ${desktopBarHtml}
        <div id="bgm-dropzone" class="bgm-dropzone">
          <span>📂 여러 MP3/OGG/WAV 파일을 드래그하거나 폴더를 선택하면 파일명 키워드로 11개 슬롯에 자동 배치됩니다.</span>
          <div class="bgm-row-actions">
            <button class="bgm-btn" data-act="uploadDir">📂 폴더 일괄 불러오기</button>
            <button class="bgm-btn cyan" data-act="uploadMulti">다중 파일 선택</button>
          </div>
        </div>
        <div class="bgm-status" style="color:${statusBannerCol}">${escapeHtml(statusBannerText)}</div>
        <div class="bgm-body">
          <div class="bgm-group-hdr">■ CAMPAIGN TRACKS (M4 해상 함대 · M6 협곡 침투 · M6.5 달 11 X-40)</div>
          ${buildRows('campaign')}
          <div class="bgm-group-hdr">■ SPECIAL MISSION BOSS TRACKS (SP1 ~ SP6)</div>
          ${buildRows('sp')}
        </div>
        <input id="bgm-file-single" type="file" accept="audio/*,.mp3,.ogg,.wav,.m4a,.flac" style="display:none" />
        <input id="bgm-file-multi" type="file" accept="audio/*,.mp3,.ogg,.wav,.m4a,.flac" multiple style="display:none" />
        <input id="bgm-file-dir" type="file" webkitdirectory directory multiple style="display:none" />
      </div>
    `;

    bindEvents();
  }

  let pendingUploadId = null;

  async function handleMultiFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    let matched = 0;
    const unmatched = [];
    for (const f of files) {
      const id = matchTrackByFilename(f.name);
      if (id) {
        await BGM.saveCustomTrack(id, f);
        matched++;
      } else {
        unmatched.push(f.name);
      }
    }
    if (matched > 0 && unmatched.length === 0) {
      statusBannerText = `✓ ${matched}개 음원 파일 자동 매칭 및 브라우저 영구 저장 완료!`;
      statusBannerCol = '#7dff8a';
    } else if (matched > 0) {
      statusBannerText = `✓ ${matched}개 자동 매칭 완료 / 미매칭 ${unmatched.length}개 (${unmatched.slice(0, 2).join(', ')}) — 개별 슬롯에서 등록해 주세요.`;
      statusBannerCol = '#ffd24a';
    } else {
      statusBannerText = `파일명으로 슬롯을 자동 판별하지 못했습니다. 각 슬롯의 [📁 파일 등록] 버튼으로 지정해 주세요.`;
      statusBannerCol = '#ff8a7a';
    }
    confirmClearAll = false;
    renderModal();
  }

  function bindEvents() {
    if (!overlay) return;
    const panel = overlay.querySelector('#bgm-mgr-panel');
    const singleInp = overlay.querySelector('#bgm-file-single');
    const multiInp = overlay.querySelector('#bgm-file-multi');
    const dirInp = overlay.querySelector('#bgm-file-dir');
    const volInp = overlay.querySelector('#bgm-mgr-vol');
    const volLbl = overlay.querySelector('#bgm-mgr-vol-lbl');
    const dz = overlay.querySelector('#bgm-dropzone');

    if (volInp) {
      volInp.addEventListener('input', () => {
        const v = Number(volInp.value) / 100;
        if (typeof window.setBgmVolume === 'function') window.setBgmVolume(v);
        else if (window.USER_SETTINGS) window.USER_SETTINGS.bgmVolume = v;
        if (volLbl) volLbl.textContent = `${Math.round(v * 100)}%`;
        BGM.updatePreviewVolume();
      });
    }

    if (singleInp) {
      singleInp.addEventListener('change', async () => {
        const file = singleInp.files && singleInp.files[0];
        if (file && pendingUploadId) {
          await BGM.saveCustomTrack(pendingUploadId, file);
          const tr = BGM_TRACK_MAP[pendingUploadId];
          statusBannerText = `✓ [${tr ? tr.missionCode : pendingUploadId}] ${tr ? tr.title : ''} ← "${file.name}" 등록 완료!`;
          statusBannerCol = '#7dff8a';
          confirmClearAll = false;
          renderModal();
        }
        pendingUploadId = null;
      });
    }

    if (multiInp) {
      multiInp.addEventListener('change', () => {
        handleMultiFiles(multiInp.files);
      });
    }

    if (dirInp) {
      dirInp.addEventListener('change', () => {
        const audioFiles = Array.from(dirInp.files || []).filter((f) => /\.(mp3|ogg|wav|m4a|flac)$/i.test(f.name || ''));
        handleMultiFiles(audioFiles);
      });
    }

    if (dz) {
      dz.addEventListener('dragover', (ev) => { ev.preventDefault(); dz.classList.add('dragover'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
      dz.addEventListener('drop', (ev) => {
        ev.preventDefault();
        dz.classList.remove('dragover');
        if (ev.dataTransfer && ev.dataTransfer.files) handleMultiFiles(ev.dataTransfer.files);
      });
    }

    overlay.querySelectorAll('input[data-act="offsetInput"]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const id = inp.getAttribute('data-id');
        const next = BGM.setChorusOffset(id, Number(inp.value));
        inp.value = next.toFixed(1);
        statusBannerText = `✓ 알리콘 합창 점프 지점이 ${next.toFixed(1)}초로 저장되었습니다.`;
        statusBannerCol = '#ffd24a';
        const stEl = overlay.querySelector('.bgm-status');
        if (stEl) { stEl.textContent = statusBannerText; stEl.style.color = statusBannerCol; }
      });
    });

    if (panel) {
      panel.addEventListener('click', async (ev) => {
        const btn = ev.target.closest('button[data-act]');
        if (!btn) return;
        const act = btn.getAttribute('data-act');
        const id = btn.getAttribute('data-id');
        if (act === 'close') {
          closeBgmManager();
        } else if (act === 'toggleBgmMute') {
          if (typeof window.toggleBgmMute === 'function') window.toggleBgmMute();
          BGM.updatePreviewVolume();
          renderModal();
        } else if (act === 'uploadMulti') {
          if (multiInp) multiInp.click();
        } else if (act === 'uploadDir') {
          if (dirInp) dirInp.click();
        } else if (act === 'desktopLinkFolder') {
          const res = await BGM.selectDesktopFolder();
          if (!res.canceled) {
            statusBannerText = res.matchedCount > 0
              ? `✓ 로컬 BGM 폴더 연결 완료: ${res.matchedCount}곡 자동 매칭 (전체 오디오 ${res.totalFiles}개)`
              : `폴더가 연결되었지만 키워드가 일치하는 오디오를 찾지 못했습니다 (오디오 ${res.totalFiles}개).`;
            statusBannerCol = res.matchedCount > 0 ? '#7dff8a' : '#ffd24a';
            renderModal();
          }
        } else if (act === 'desktopRescan') {
          const res = await BGM.scanDesktopFolder();
          statusBannerText = res.error === 'FOLDER_NOT_FOUND'
            ? '⚠ 연결된 폴더를 찾을 수 없습니다. 폴더를 다시 연결해 주세요.'
            : `✓ 폴더 재스캔 완료: ${res.matchedCount}곡 자동 매칭 (전체 오디오 ${res.totalFiles}개)`;
          statusBannerCol = res.error ? '#ff8a7a' : '#7dff8a';
          renderModal();
        } else if (act === 'desktopOpenFolder') {
          await BGM.openDesktopFolder();
        } else if (act === 'desktopClearFolder') {
          await BGM.clearDesktopFolder();
          statusBannerText = '데스크톱 로컬 BGM 폴더 연결을 해제했습니다.';
          statusBannerCol = '#a8ecff';
          renderModal();
        } else if (act === 'uploadOne' && id) {
          pendingUploadId = id;
          if (singleInp) singleInp.click();
        } else if (act === 'preview' && id) {
          BGM.playPreview(id, false);
          renderModal();
        } else if (act === 'previewChorus' && id) {
          BGM.playPreview(id, true);
          renderModal();
        } else if (act === 'removeOne' && id) {
          await BGM.removeCustomTrack(id);
          statusBannerText = `로컬 등록 음원을 해제했습니다 (폴더 파일이 있으면 자동 사용됩니다).`;
          statusBannerCol = '#a8ecff';
          renderModal();
        } else if (act === 'nudge' && id) {
          const delta = Number(btn.getAttribute('data-delta')) || 0;
          const next = BGM.setChorusOffset(id, BGM.getChorusOffset(id) + delta);
          statusBannerText = `✓ 알리콘 합창 점프 지점: ${next.toFixed(1)}초`;
          statusBannerCol = '#ffd24a';
          renderModal();
        } else if (act === 'clearAll') {
          if (!confirmClearAll) {
            confirmClearAll = true;
            statusBannerText = '⚠ 한 번 더 클릭하면 브라우저에 등록된 모든 로컬 BGM이 삭제됩니다.';
            statusBannerCol = '#ff8a7a';
            renderModal();
          } else {
            confirmClearAll = false;
            await BGM.clearAllCustomTracks();
            statusBannerText = '브라우저에 등록된 모든 로컬 BGM을 초기화했습니다.';
            statusBannerCol = '#a8ecff';
            renderModal();
          }
        }
      });
    }
  }

  function openBgmManager() {
    ensureStyles();
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'bgm-mgr-overlay';
      overlay.addEventListener('click', (ev) => {
        if (ev.target === overlay) closeBgmManager();
      });
      document.body.appendChild(overlay);
    }
    confirmClearAll = false;
    statusBannerText = '';
    overlay.classList.add('open');
    renderModal();
    Promise.all([BGM.scanDesktopFolder(), BGM.probeStaticFiles()]).then(() => {
      if (isBgmManagerOpen()) renderModal();
    });
  }

  function closeBgmManager() {
    BGM.stopPreview();
    confirmClearAll = false;
    if (overlay) overlay.classList.remove('open');
  }

  function isBgmManagerOpen() {
    return !!(overlay && overlay.classList.contains('open'));
  }

  window.addEventListener('keydown', (ev) => {
    if (!isBgmManagerOpen()) return;
    if (ev.code === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      closeBgmManager();
    }
  }, true);

  window.openBgmManager = openBgmManager;
  window.closeBgmManager = closeBgmManager;
  window.isBgmManagerOpen = isBgmManagerOpen;
  window._refreshBgmManagerUi = (msgText, msgCol) => {
    if (msgText) {
      statusBannerText = msgText;
      statusBannerCol = msgCol || '#7dff8a';
    }
    if (isBgmManagerOpen()) renderModal();
  };
})();
