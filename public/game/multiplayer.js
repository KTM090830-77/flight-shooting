(function () {
  'use strict';

  const MODE_META = {
    CAPITAL_CONQUEST: {
      name: '공방전 (15+5+1 vs 15+5+1)',
      short: '공방전 21v21',
      desc: '전술기 15(65PT) + 육·해군 5(18PT) + AWACS 1 · 지상전 레이더 점령·보병하차 / 항모전 함대전·구축함 헬기출격',
      teamMode: true,
      maxCap: 42,
    },
    TDM:        { name: '팀 데스매치',           short: 'TDM',        desc: 'BLUE vs RED 무제한 리스폰 · 목표 킬 선점 팀 승리', teamMode: true, maxCap: 8 },
    TDM_TICKET: { name: '팀 데스매치 (티켓전)',   short: 'TICKET TDM', desc: 'BLUE vs RED 리스폰마다 티켓 -1 · 티켓 소진 후 전멸 시 패배', teamMode: true, maxCap: 8 },
    FFA:        { name: 'FFA (프리포올 / 1대1)', short: 'FFA / 1v1',  desc: '2~8인 개인 점수전 (전원 적대) · 격추 +100pt · 목표 점수 선점 승리', teamMode: false, maxCap: 8 },
    DOMINATION: { name: '공중 점령전 (A·B·C)',    short: 'DOMINATION', desc: '광역 공중 거점 점령(포인트 지급) · 우세 거점만큼 상대 티켓 감소 · 리스폰 티켓 필요', teamMode: true, maxCap: 8 },
  };

  const EMERGENCY_BOMBERS = ['b1b', 'b2a', 'tu22', 'tu160m2', 'h6k', 'h20', 'pakda'];
  const AWACS_FACTION_BOMBERS = {
    e737: ['b1b', 'b2a'],
    a100: ['tu22', 'tu160m2', 'pakda'],
    kj2000: ['h6k', 'h20'],
  };
  const LINDWURM_KEY = 'bm335';
  const NUKE_KEY = 'f35c_nuke';

  function getRoleMetaForAc(acKey) {
    if (typeof getAircraftRoleClass === 'function') {
      const r = getAircraftRoleClass(acKey);
      return r ? r.id : 'MULTIROLE';
    }
    return 'MULTIROLE';
  }

  function getBaseDmgEfficiencyLabel(acKey) {
    const k = String(acKey || '').toLowerCase();
    if (k === NUKE_KEY) return '멀티롤·전술핵 28%×2발 [정찰+ASM 루트]';
    if (k === LINDWURM_KEY) return '공중25%·지상220% [ASM]';
    const isRecon = !!(typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k] && AIRCRAFT[k].isRecon);
    if (isRecon) {
      const canDfm = (k === 'j8fr' || k === 'mig25rb');
      return canDfm ? '정찰·마킹×2.0 [RECON·DFM]' : '정찰·마킹×2.0 [RECON]';
    }
    const role = getRoleMetaForAc(k);
    if (role === 'BOMBER') return '공중50%·지상180% [ASM]';
    if (role === 'ATTACK') return '공중80%·지상125% [ASM]';
    if (role === 'PENETRATOR') return '침투·공중75%·지상130% [선제ASM≤8km]';
    if (role === 'STRIKE') return '전폭·공중95%·지상135% [고속ASM]';
    if (role === 'SEAD_EW') return '전자전·방공160%·공중90% [ASM·ECM]';
    if (role === 'INTERCEPTOR') return '요격·공중115%(특수+25%)·지상70%';
    if (role === 'FIGHTER') return '제공·공중120%·지상80% [DFM]';
    if (role === 'SPECIAL') return '특수기·공중110%·지상110% [DFM·ASM]';
    const isStealthMulti = !!(typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k] && AIRCRAFT[k].stealthLock > 0);
    return isStealthMulti ? '스텔스 다목적 100% [DFM·은밀ASM]' : '다목적 100%·100% [DFM·ASM]';
  }

  function getInviteUrlForRoom(roomId) {
    if (typeof window === 'undefined' || !window.location) return roomId;
    try {
      const u = new URL(window.location.href);
      u.searchParams.set('room', roomId);
      return u.toString();
    } catch {
      return roomId;
    }
  }

  function readInviteRoomFromUrl() {
    if (typeof window === 'undefined') return null;
    try {
      const p = new URLSearchParams(window.location.search || '');
      const r = p.get('room');
      if (r && r.trim()) return r.trim().toUpperCase().slice(0, 12);
    } catch { /* ignore */ }
    try {
      if (window.parent && window.parent !== window && window.parent.location) {
        const p2 = new URLSearchParams(window.parent.location.search || '');
        const r2 = p2.get('room');
        if (r2 && r2.trim()) return r2.trim().toUpperCase().slice(0, 12);
      }
    } catch { /* cross-origin safe */ }
    return null;
  }

  function getDesktopBridge() {
    if (typeof window === 'undefined') return null;
    if (window.desktopApp && window.desktopApp.isElectron) return window.desktopApp;
    try {
      if (window.parent && window.parent !== window && window.parent.desktopApp && window.parent.desktopApp.isElectron) {
        return window.parent.desktopApp;
      }
    } catch { /* cross-origin safe */ }
    return null;
  }

  function defaultWsUrl() {
    if (getDesktopBridge()) return 'ws://127.0.0.1:41740/ws/mp';
    if (typeof window === 'undefined' || !window.location) return 'ws://127.0.0.1:3000/ws/mp';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws/mp`;
  }

  function normalizeWsUrl(raw) {
    const s = String(raw || '').trim();
    if (!s) return defaultWsUrl();
    if (/^wss?:\/\//i.test(s)) {
      return s.includes('/ws/mp') ? s : s.replace(/\/+$/, '') + '/ws/mp';
    }
    if (/^https?:\/\//i.test(s)) {
      const ws = s.replace(/^http/i, 'ws');
      return ws.includes('/ws/mp') ? ws : ws.replace(/\/+$/, '') + '/ws/mp';
    }
    const clean = s.replace(/\/+$/, '');
    const withPort = clean.includes(':') ? clean : `${clean}:41740`;
    return `ws://${withPort}/ws/mp`;
  }

  function getAircraftGenSafe(acKey) {
    if (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[acKey] && AIRCRAFT[acKey].isClassicJet) return 0.5;
    if (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[acKey] && AIRCRAFT[acKey].isRecon) return 2.0;
    // 멀티플레이 PT 비용만 분류 세대로 낮춘 기체(X-02S)는 테크트리 노드의 mpCost를 쓴다. 서버 AIRCRAFT_GEN_MAP과 같아야 한다(audit가 대조).
    const mpNode = (typeof TECH_TREE_AIRCRAFT !== 'undefined') ? TECH_TREE_AIRCRAFT[acKey] : null;
    if (mpNode && Number.isFinite(mpNode.mpCost)) return mpNode.mpCost;
    if (typeof getAircraftGenNum === 'function') return getAircraftGenNum(acKey);
    return 4.0;
  }

  function isMpAircraftUnlocked(acKey) {
    if (!acKey) return false;
    if (typeof isTreeAircraftUnlocked === 'function') {
      return !!isTreeAircraftUnlocked(acKey);
    }
    return true;
  }

  function getFallbackUnlockedAc() {
    const starters = ['f4e', 'mig21', 'kf5e', 'mirage3', 'j7e', 'f4ej_kai'];
    for (const s of starters) {
      if (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[s] && isMpAircraftUnlocked(s)) return s;
    }
    return 'f4e';
  }

  function getPlayableAircraftList(opts) {
    if (typeof AIRCRAFT === 'undefined') return [];
    const forConquestStandard = !!(opts && opts.conquestStandard);
    const skip = new Set(['f35c_nuke', 'bm335', 'ac130']);
    if (forConquestStandard) {
      for (const bk of EMERGENCY_BOMBERS) skip.add(bk);
    }
    return Object.keys(AIRCRAFT)
      .filter((k) => !skip.has(k) && AIRCRAFT[k] && AIRCRAFT[k].name)
      .map((k) => ({
        key: k,
        name: AIRCRAFT[k].name,
        gen: getAircraftGenSafe(k),
        role: getRoleMetaForAc(k),
        baseEff: getBaseDmgEfficiencyLabel(k),
        hp: AIRCRAFT[k].hp || 160,
        hasRailgun: !!AIRCRAFT[k].hasRailgun,
        unlocked: isMpAircraftUnlocked(k),
      }))
      .sort((a, b) => (Number(b.unlocked) - Number(a.unlocked)) || (a.gen - b.gen) || a.name.localeCompare(b.name));
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function formatLoadoutSummary(acObj, lo) {
    if (!lo) return '기본 무장';
    const parts = [];
    let stores = null;
    if (typeof loadoutStores === 'function' && acObj) {
      try { stores = loadoutStores(acObj, lo); } catch { stores = null; }
    }
    const s = stores || lo;
    const nAim120 = s.aim120 || lo.aim120 || 0;
    const nAim7 = s.aim7 || lo.aim7 || 0;
    const nAim9 = s.aim9 || lo.aim9 || 0;
    const nAshm = s.ashm || lo.ashm || 0;
    const nAgm = (s.agm || lo.agm || 0) + (s.kh59 || lo.kh59 || 0) + (s.kh29 || lo.kh29 || 0) + (s.kh69 || lo.kh69 || 0) + (s.kh47 || lo.kh47 || 0) + (s.kh31p || lo.kh31p || 0);
    const nBomb = (s.bomb || lo.bombs || 0);
    const nSdb = (s.sdb || lo.sdb || 0);
    const nAdmm = (s.admm || lo.admm || 0);
    const nMpbm = (s.mpbm || lo.mpbm || 0);
    const nRkt = (s.rocket || lo.rockets || 0);
    if (nAim120 > 0) parts.push(`ARH ×${nAim120}`);
    if (nAim7 > 0) parts.push(`SARH ×${nAim7}`);
    if (nAim9 > 0) parts.push(`IR ×${nAim9}`);
    if (nAshm > 0) parts.push(`대함 AShM ×${nAshm}`);
    if (nAgm > 0) parts.push(`AGM ×${nAgm}`);
    if (nBomb > 0) parts.push(`BOMB ×${nBomb}`);
    if (nSdb > 0) parts.push(`SDB ×${nSdb}`);
    if (nAdmm > 0) parts.push(`ADMM ×${nAdmm}`);
    if (nMpbm > 0) parts.push(`MPBM ×${nMpbm}`);
    if (nRkt > 0) parts.push(`RKT ×${nRkt}`);
    if (acObj && acObj.hasRailgun) parts.push('RAILGUN');
    return parts.length ? parts.join(' · ') : '기총 / 기본 무장';
  }

  function getPresetsForAircraft(acKey, isNavalMap) {
    if (typeof AIRCRAFT === 'undefined' || !AIRCRAFT[acKey]) return [];
    const acObj = AIRCRAFT[acKey];
    const missionNum = isNavalMap ? 3 : 5;
    let list = null;
    if (typeof loadoutsOf === 'function') {
      try { list = loadoutsOf(acObj, missionNum); } catch { list = null; }
    }
    if (!Array.isArray(list) || !list.length) {
      list = isNavalMap ? (acObj.loadouts3 || acObj.loadouts4 || acObj.loadouts || []) : (acObj.loadouts4 || acObj.loadouts || []);
    }
    return list.map((lo, idx) => ({
      idx,
      name: (lo && (lo.name || lo.label || lo.title)) || (isNavalMap && lo && lo.ashm ? `대함 타격 프리셋 #${idx + 1}` : `프리셋 #${idx + 1}`),
      summary: formatLoadoutSummary(acObj, lo),
    }));
  }

  const MP_STATE = {
    open: false,
    respawnOpen: false,
    respawnRoleFilter: 'ALL',
    respawnSearch: '',
    respawnHold: false,
    lastKillMeta: null,
    ws: null,
    wsUrl: defaultWsUrl(),
    connected: false,
    connecting: false,
    peerId: null,
    sessionToken: null,
    callsign: (typeof localStorage !== 'undefined' && localStorage.getItem('ua_mp_callsign')) || 'VIPER-1',
    selectedAc: 'f4e',
    acSearch: '',
    _createMode: 'CAPITAL_CONQUEST',
    pendingInviteCode: readInviteRoomFromUrl(),
    room: null,
    roomList: [],
    onlinePlayers: 0,
    localIps: [],
    hostingLan: false,
    hostPort: 41740,
    pingMs: 0,
    pingTimer: null,
    reconnectTimer: null,
    chatLog: [],
    toast: null,
    errorText: '',
    inMatch: false,
    matchResult: null,
    scoreboardOpen: false,
    lastSendT: 0,
    remoteSnapshots: new Map(), // peerId -> { pos, vel, fwd, up, spd, ab, hp, hpMax, alive, rg, rxT }
    eventSeq: 0,
    a2aStreak: 0,
    nukeReady: false,
    lockedBaseAc: null,
    pendingRespawnAc: null,
    pendingRespawnPresetIdx: null,
    pendingRespawnCustomLoadout: null,
    pylonEditor: null,
    _lastConquestSnapSig: '',
  };

  function updateRespawnToastDom() {
    const tEl = document.getElementById('mp-redeploy-toast');
    if (!tEl) return;
    if (MP_STATE.toast && MP_STATE.toast.text) {
      tEl.style.display = 'block';
      tEl.className = 'mp-toast' + (MP_STATE.toast.isErr ? ' err' : '');
      tEl.textContent = MP_STATE.toast.text;
    } else {
      tEl.style.display = 'none';
      tEl.textContent = '';
    }
  }

  function showToast(text, isErr) {
    MP_STATE.toast = { text, isErr: !!isErr, at: Date.now() };
    if (isErr) MP_STATE.errorText = text;
    if (MP_STATE.open) renderMpOverlay();
    if (MP_STATE.respawnOpen) updateRespawnToastDom();
    setTimeout(() => {
      if (MP_STATE.toast && Date.now() - MP_STATE.toast.at >= 3600) {
        MP_STATE.toast = null;
        if (MP_STATE.open) renderMpOverlay();
        if (MP_STATE.respawnOpen) updateRespawnToastDom();
      }
    }, 3800);
  }

  function sendWs(payload) {
    if (!MP_STATE.ws || MP_STATE.ws.readyState !== WebSocket.OPEN) return false;
    try {
      MP_STATE.ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  async function refreshNetworkInfo() {
    const bridge = getDesktopBridge();
    if (bridge && typeof bridge.mpGetLocalIps === 'function') {
      try {
        const res = await bridge.mpGetLocalIps();
        if (res && Array.isArray(res.localIps)) MP_STATE.localIps = res.localIps;
        MP_STATE.hostingLan = !!res.hosting;
        MP_STATE.hostPort = res.port || 41740;
      } catch { /* ignore */ }
    } else {
      try {
        const resp = await fetch('/api/mp/info');
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data.localIps)) MP_STATE.localIps = data.localIps;
          if (Array.isArray(data.rooms)) MP_STATE.roomList = data.rooms;
          if (typeof data.onlinePlayers === 'number') MP_STATE.onlinePlayers = data.onlinePlayers;
        }
      } catch { /* offline ok */ }
    }
    renderMpOverlay();
  }

  function disconnectWs(manual) {
    if (MP_STATE.pingTimer) { clearInterval(MP_STATE.pingTimer); MP_STATE.pingTimer = null; }
    if (MP_STATE.reconnectTimer) { clearTimeout(MP_STATE.reconnectTimer); MP_STATE.reconnectTimer = null; }
    if (MP_STATE.ws) {
      const old = MP_STATE.ws;
      MP_STATE.ws = null;
      old._manualClose = !!manual;
      try { old.close(); } catch { /* noop */ }
    }
    MP_STATE.connected = false;
    MP_STATE.connecting = false;
    if (manual) {
      MP_STATE.room = null;
      MP_STATE.inMatch = false;
      MP_STATE.matchResult = null;
    }
    renderMpOverlay();
  }

  function connectWs(targetUrl, isReconnect) {
    const url = normalizeWsUrl(targetUrl || MP_STATE.wsUrl);
    MP_STATE.wsUrl = url;
    MP_STATE.errorText = '';
    if (typeof window !== 'undefined' && window.location && window.location.protocol === 'https:' && url.startsWith('ws://')) {
      showToast('HTTPS 웹페이지에서는 평문 ws:// 직접 연결이 브라우저에 의해 차단됩니다. 같은 웹 주소 방 코드를 쓰거나 로컬/Electron 앱에서 실행하세요.', true);
      return;
    }
    disconnectWs(false);
    MP_STATE.connecting = true;
    renderMpOverlay();

    let ws;
    try {
      ws = new WebSocket(url);
    } catch (err) {
      MP_STATE.connecting = false;
      showToast(`서버 연결 실패: ${err && err.message ? err.message : url}`, true);
      return;
    }
    MP_STATE.ws = ws;

    ws.addEventListener('open', () => {
      MP_STATE.connected = true;
      MP_STATE.connecting = false;
      MP_STATE.errorText = '';
      if (isReconnect && MP_STATE.peerId && MP_STATE.sessionToken && MP_STATE.room) {
        MP_STATE._resumePending = true;
        MP_STATE._freshHello = null;
        sendWs({
          type: 'session:resume',
          peerId: MP_STATE.peerId,
          sessionToken: MP_STATE.sessionToken,
          roomId: MP_STATE.room.roomId,
        });
      } else {
        sendWs({ type: 'room:list' });
        if (MP_STATE.pendingInviteCode) {
          const code = MP_STATE.pendingInviteCode;
          MP_STATE.pendingInviteCode = null;
          const acKey = MP_STATE.selectedAc || (typeof window.getCurrentHangarAcKey === 'function' ? window.getCurrentHangarAcKey() : 'f16');
          const acObj = typeof AIRCRAFT !== 'undefined' && AIRCRAFT[acKey];
          sendWs({
            type: 'room:join',
            roomId: code,
            callsign: MP_STATE.callsign,
            aircraft: acKey,
            gen: getAircraftGenSafe(acKey),
            hpMax: (acObj && acObj.hp) || 160,
          });
          showToast(`초대 코드(${code})로 자동 입장 중...`, false);
        }
      }
      MP_STATE.pingTimer = setInterval(() => {
        sendWs({ type: 'ping', clientT: Date.now(), rttMs: MP_STATE.pingMs });
      }, 2500);
      renderMpOverlay();
    });

    ws.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      handleServerMessage(msg);
    });

    ws.addEventListener('close', () => {
      if (MP_STATE.ws && MP_STATE.ws !== ws) return;
      const wasInMatch = MP_STATE.inMatch;
      MP_STATE.connected = false;
      MP_STATE.connecting = false;
      if (MP_STATE.pingTimer) { clearInterval(MP_STATE.pingTimer); MP_STATE.pingTimer = null; }
      if (!ws._manualClose && wasInMatch && MP_STATE.room) {
        showToast('서버 연결이 끊겼습니다 — 자동 재접속 시도 중...', true);
        MP_STATE.reconnectTimer = setTimeout(() => connectWs(MP_STATE.wsUrl, true), 1800);
      }
      renderMpOverlay();
    });

    ws.addEventListener('error', () => {
      if (!MP_STATE.connected) {
        MP_STATE.connecting = false;
        showToast(`WebSocket 서버(${url})에 연결할 수 없습니다. 호스트 IP/포트와 방화벽을 확인하세요.`, true);
      }
    });
  }

  function getActiveWorld() {
    return typeof window !== 'undefined' && typeof window.getActiveWorldRef === 'function'
      ? window.getActiveWorldRef()
      : null;
  }

  function makeRemoteEscortEntity(peerData) {
    const acObj = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[peerData.aircraft]) || (typeof AIRCRAFT !== 'undefined' && AIRCRAFT.f16) || { key: 'f16', name: 'F-16C', hp: 160 };
    const e = (typeof mkEscort === 'function')
      ? mkEscort('16', (peerData.pos || [0, 3000, 0]).slice(), 1, (peerData.fwd || [0, 0, -1]).slice())
      : {
          id: Math.floor(Math.random() * 1e6), kind: 'escort', side: 1, alive: true,
          pos: (peerData.pos || [0, 3000, 0]).slice(),
          vel: (peerData.vel || [0, 0, -240]).slice(),
          f: (peerData.fwd || [0, 0, -1]).slice(),
          u: [0, 1, 0], r: [1, 0, 0],
          hp: peerData.hp || 160, hpMax: peerData.hpMax || 160,
          rad: { state: 'SEARCH' }, st: { cm: 40 },
        };
    e.isRemotePlayer = true;
    e.peerId = peerData.id;
    e.team = peerData.team;
    e.skinId = peerData.skinId || 'default';
    e.flameId = peerData.flameId || 'default';
    e.titleTag = peerData.titleTag || '';
    const titlePrefix = e.titleTag ? `${e.titleTag} ` : '';
    e.callsign = `${titlePrefix}${peerData.callsign} [${acObj.name.split(' ')[0]}]`;
    e.name = e.callsign;
    e.ac = acObj;
    e.acKey = peerData.aircraft;
    e.model = peerData.aircraft;
    e.hp = peerData.hp != null ? peerData.hp : (acObj.hp || 160);
    e.hpMax = peerData.hpMax != null ? peerData.hpMax : (acObj.hp || 160);
    e.hasRailgun = !!acObj.hasRailgun;
    if (acObj.key === 'x40') e.isX40 = true;
    if (acObj.key === 'x02s') e.isX02s = true;
    if (acObj.key === 'cfa44') e.isCfa44 = true;
    if (acObj.key === 'pwmk1') e.isPwmk1 = true;
    e.alive = peerData.alive !== false;
    e.rg = peerData.rg || null;
    e.ab = !!peerData.ab;
    if (peerData.branch === 'SURFACE') {
      const awMap = (MP_STATE.room && MP_STATE.room.awacs && MP_STATE.room.awacs.awacsType) || {};
      const awType = awMap[peerData.team] || (peerData.team === 'RED' ? 'a100' : 'e737');
      const isNav = !!(MP_STATE.room && MP_STATE.room.match && MP_STATE.room.match.conquest && MP_STATE.room.match.conquest.isNaval);
      const sSpec = (typeof getSurfaceSpec === 'function') ? getSurfaceSpec(peerData.surfaceClass || 'MBT', awType, isNav) : null;
      e.isSurface = true;
      e.isNaval = isNav;
      e.surfaceClass = (sSpec && sSpec.classKey) || peerData.surfaceClass || 'MBT';
      e.awacsType = awType;
      e.surfaceSpec = sSpec;
      e.heading = Math.atan2((e.f && e.f[0]) || 0, (e.f && e.f[2]) || -1);
      e.turretYaw = peerData.turretYaw != null ? peerData.turretYaw : e.heading;
      e.turretPitch = peerData.turretPitch != null ? peerData.turretPitch : 0.05;
      e.callsign = `${titlePrefix}${peerData.callsign} [${(sSpec && sSpec.name) || e.surfaceClass}]`;
      e.name = e.callsign;
    }
    return e;
  }

  function makeRemoteWingmanEntity(peerData, idx) {
    const acObj = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[peerData.aircraft]) || (typeof AIRCRAFT !== 'undefined' && AIRCRAFT.f16) || { key: 'f16', name: 'F-16C', hp: 160 };
    const pos = (peerData.pos || [0, 3000, 0]).slice();
    const fwd = (peerData.fwd || [0, 0, -1]).slice();
    const up = [0, 1, 0];
    const right = (typeof V !== 'undefined') ? (V.norm(V.cross(up, fwd)) || [1, 0, 0]) : [1, 0, 0];
    const wEnt = {
      id: 90000 + idx,
      idx,
      kind: 'wingman',
      side: 0,
      isRemotePlayer: true,
      peerId: peerData.id,
      team: peerData.team,
      code: peerData.callsign,
      squadLabel: peerData.callsign,
      ac: acObj,
      acKey: peerData.aircraft,
      model: peerData.aircraft,
      pos,
      vel: (peerData.vel || [0, 0, -240]).slice(),
      f: fwd,
      u: up,
      r: right,
      hp: peerData.hp != null ? peerData.hp : (acObj.hp || 160),
      hpMax: peerData.hpMax != null ? peerData.hpMax : (acObj.hp || 160),
      alive: peerData.alive !== false,
      ab: !!peerData.ab,
      status: 'ENGAGE',
      st: { aim120: 4, aim9: 2, cm: 40 },
      trail: [],
      t: 0,
    };
    if (peerData.branch === 'SURFACE') {
      const awMap = (MP_STATE.room && MP_STATE.room.awacs && MP_STATE.room.awacs.awacsType) || {};
      const awType = awMap[peerData.team] || (peerData.team === 'RED' ? 'a100' : 'e737');
      const isNav = !!(MP_STATE.room && MP_STATE.room.match && MP_STATE.room.match.conquest && MP_STATE.room.match.conquest.isNaval);
      const sSpec = (typeof getSurfaceSpec === 'function') ? getSurfaceSpec(peerData.surfaceClass || 'MBT', awType, isNav) : null;
      wEnt.isSurface = true;
      wEnt.isNaval = isNav;
      wEnt.surfaceClass = (sSpec && sSpec.classKey) || peerData.surfaceClass || 'MBT';
      wEnt.awacsType = awType;
      wEnt.surfaceSpec = sSpec;
      wEnt.heading = Math.atan2(fwd[0] || 0, fwd[2] || -1);
      wEnt.turretYaw = peerData.turretYaw != null ? peerData.turretYaw : wEnt.heading;
      wEnt.turretPitch = peerData.turretPitch != null ? peerData.turretPitch : 0.05;
      wEnt.code = `${peerData.callsign} [${(sSpec && sSpec.name) || wEnt.surfaceClass}]`;
      wEnt.squadLabel = wEnt.code;
    }
    return wEnt;
  }

  function buildUrbanSkyscrapers(conquest) {
    const out = [];
    const baseZ = (conquest && conquest.baseZ) || 28000;
    const palette = [
      [82, 94, 108],
      [68, 80, 96],
      [96, 104, 114],
      [74, 88, 102],
      [108, 112, 118],
      [60, 74, 92],
    ];
    const slalomGates = [
      { dz: 14500, xOff: 0 },
      { dz: 11400, xOff: 1050 },
      { dz: 8300, xOff: -1050 },
      { dz: 5200, xOff: 900 },
      { dz: 2100, xOff: 0 },
    ];
    const getSlalomCenterX = (dzAlong, dirFromBase) => {
      if (dzAlong >= slalomGates[0].dz) return slalomGates[0].xOff * dirFromBase;
      const last = slalomGates[slalomGates.length - 1];
      if (dzAlong <= last.dz) return last.xOff * dirFromBase;
      for (let i = 0; i < slalomGates.length - 1; i++) {
        const g0 = slalomGates[i];
        const g1 = slalomGates[i + 1];
        if (dzAlong <= g0.dz && dzAlong >= g1.dz) {
          const t = (g0.dz - dzAlong) / Math.max(1, g0.dz - g1.dz);
          return (g0.xOff + (g1.xOff - g0.xOff) * t) * dirFromBase;
        }
      }
      return 0;
    };
    const isBlockedByKeepout = (x, z) => {
      // Keep BLUE/RED capital bases, faction runways/helipads & central radar site clear
      if (Math.hypot(x, z - baseZ) < 720) return true;
      if (Math.hypot(x, z + baseZ) < 720) return true;
      if (Math.hypot(x, z) < 1120) return true;
      // Faction runways (x=-1250, z=±baseZ, halfL=1100) + adjacent helipads (x=-1440)
      if (Math.abs(x - (-1280)) < 360 && (Math.abs(z - baseZ) < 1350 || Math.abs(z + baseZ) < 1350)) return true;
      // Keep both S-curve ASM slalom trenches clear (BLUE approaching -baseZ, RED approaching +baseZ)
      const dzRed = z - (-baseZ); // dirFromBase = +1
      if (dzRed >= 300 && dzRed <= 15200) {
        const cx = getSlalomCenterX(dzRed, 1);
        if (Math.abs(x - cx) < 560) return true;
      }
      const dzBlue = baseZ - z; // dirFromBase = -1
      if (dzBlue >= 300 && dzBlue <= 15200) {
        const cx = getSlalomCenterX(dzBlue, -1);
        if (Math.abs(x - cx) < 560) return true;
      }
      return false;
    };
    const tryPush = (x, z, hw, hd, h, seed) => {
      const rx = Math.round(x);
      const rz = Math.round(z);
      if (isBlockedByKeepout(rx, rz)) return false;
      out.push({
        x: rx, y: 0, z: rz,
        hw: Math.round(hw),
        hd: Math.round(hd),
        h: Math.round(h),
        col: palette[Math.abs(seed) % palette.length],
        beacon: h >= 260,
      });
      return true;
    };
    // 1) Dense global urban grid across entire battlefield (X ±14km, Z ±30km) favoring low-altitude terrain/building masking
    let cellIdx = 0;
    for (let gz = -29000; gz <= 29000; gz += 2350) {
      for (let gx = -13200; gx <= 13200; gx += 2200) {
        cellIdx++;
        const hash = (cellIdx * 2654435761) >>> 0;
        const jx = (((hash & 255) / 255) - 0.5) * 1200;
        const jz = ((((hash >>> 8) & 255) / 255) - 0.5) * 1300;
        const bx = gx + jx;
        const bz = gz + jz;
        const coreBoost = (Math.abs(bx) < 4200 || Math.abs(bz) < 4200 || Math.abs(Math.abs(bz) - baseZ) < 4500) ? 1.28 : 1.0;
        const hFrac = ((hash >>> 16) & 255) / 255;
        const wFrac = ((hash >>> 24) & 255) / 255;
        const h = Math.min(500, (115 + hFrac * 245) * coreBoost);
        const hw = 44 + wFrac * 42;
        const hd = 44 + (((wFrac + 0.41) % 1) * 42);
        tryPush(bx, bz, hw, hd, h, cellIdx);
      }
    }
    // 2) Tall urban canyon towers flanking both S-curve ASM slalom trenches for dramatic low-altitude slalom runs
    for (const dirFromBase of [1, -1]) {
      const basePosZ = dirFromBase === 1 ? -baseZ : baseZ;
      for (let step = 0; step <= 13; step++) {
        const dz = 1600 + step * 1020;
        const z = basePosZ + dirFromBase * dz;
        const cx = getSlalomCenterX(dz, dirFromBase);
        for (const side of [-1, 1]) {
          const seed = step * 17 + (side > 0 ? 5 : 11) + (dirFromBase > 0 ? 100 : 200);
          const lateral = 680 + ((seed * 37) % 240);
          const h = 290 + ((seed * 53) % 215); // 290~505m skyscrapers framing the slalom canyon
          const hw = 52 + ((seed * 19) % 34);
          const hd = 52 + ((seed * 29) % 34);
          tryPush(cx + side * lateral, z, hw, hd, h, seed);
        }
      }
    }
    // 3) Tight inner skylines around BLUE/RED HQs and Central Radar
    const pushCluster = (cx, cz, rings, seedBase) => {
      let idx = 0;
      for (const ring of rings) {
        const { r, count, minH, maxH, minW, maxW } = ring;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + (seedBase * 0.37) + ((idx % 3) * 0.08);
          const rad = r + (((idx * 173 + seedBase * 31) % 7) - 3) * 55;
          const x = cx + Math.cos(ang) * rad;
          const z = cz + Math.sin(ang) * rad;
          const hFrac = ((idx * 53 + seedBase * 19) % 100) / 100;
          const wFrac = ((idx * 29 + seedBase * 11) % 100) / 100;
          tryPush(x, z, minW + (maxW - minW) * wFrac, minW + (maxW - minW) * ((wFrac + 0.37) % 1), minH + (maxH - minH) * hFrac, idx + seedBase);
          idx++;
        }
      }
    };
    pushCluster(0, baseZ, [{ r: 1080, count: 10, minH: 210, maxH: 430, minW: 50, maxW: 82 }], 1);
    pushCluster(0, -baseZ, [{ r: 1080, count: 10, minH: 210, maxH: 430, minW: 50, maxW: 82 }], 7);
    pushCluster(0, 0, [{ r: 1450, count: 10, minH: 200, maxH: 410, minW: 48, maxW: 80 }], 13);
    return out;
  }

  function buildCapitalConquestGround(w, myTeam, conquest) {
    if (!conquest || typeof mkGround !== 'function') return;
    if (conquest.isNaval) {
      // Naval Fleet Strike: 1 Flagship Aircraft Carrier (CVN) with self-defense SAM/CIWS + 3 Escort Destroyers (DDG) per team
      for (const sideKey of ['BLUE', 'RED']) {
        const b = conquest.bases && conquest.bases[sideKey];
        if (!b) continue;
        const isFriendly = sideKey === myTeam;
        const cvn = mkGround('ship', b.pos[0], b.pos[2], {
          side: isFriendly ? 0 : 1,
          friendly: isFriendly,
          shipType: 'cvn',
          hp: b.hp || b.hpMax || 12000,
          hpMax: b.hpMax || 12000,
          radius: 135,
          mpBaseTeam: sideKey,
          mpBasePartIdx: 0,
          name: b.label || `${sideKey} 기함 항공모함 (CVN)`,
          callsign: b.label || `${sideKey} 기함 항공모함 (CVN)`,
          // Carrier self-defense air defense network (active even when all escorts are sunk)
          stock: 24,
          essmStock: 36,
          ciwsAmmo: 14000,
          ciwsMounts: 3,
          state: 'IDLE',
          lockT: 0,
          reloadT: 0,
          essmState: 'IDLE',
          essmLockT: 0,
          essmReloadT: 0,
          burstT: 0,
          coolT: 0,
          gunAcc: 0,
        });
        cvn.pos[1] = 0;
        cvn.alive = (b.hp || 0) > 0;
        w.ground.push(cvn);
      }
      syncCapitalConquestDefenses(w, conquest);
      return;
    }

    const baseOffsets = [
      { dx: 0, dz: 0, kind: 'silo', suffix: 'HQ 사령부', rad: 210 },
      { dx: -480, dz: 260, kind: 'silo', suffix: '지휘 격납고', rad: 165 },
      { dx: 480, dz: 260, kind: 'silo', suffix: '전략 연료고', rad: 165 },
      { dx: 0, dz: -460, kind: 'silo', suffix: '관제 센터', rad: 155 },
    ];
    for (const sideKey of ['BLUE', 'RED']) {
      const b = conquest.bases && conquest.bases[sideKey];
      if (!b) continue;
      const isFriendly = sideKey === myTeam;
      for (let i = 0; i < baseOffsets.length; i++) {
        const off = baseOffsets[i];
        const bx = b.pos[0] + off.dx;
        const bz = b.pos[2] + off.dz;
        const g = mkGround(off.kind, bx, bz, {
          side: isFriendly ? 0 : 1,
          friendly: isFriendly,
          hp: b.hpMax || 12000,
          hpMax: b.hpMax || 12000,
          radius: off.rad,
          mpBaseTeam: sideKey,
          mpBasePartIdx: i,
          name: `${sideKey} ${off.suffix}`,
          callsign: `${sideKey} ${off.suffix}`,
        });
        g.alive = (b.hp || 0) > 0;
        w.ground.push(g);
      }
    }
    syncCapitalConquestDefenses(w, conquest);
  }

  function syncCapitalConquestDefenses(w, conquest) {
    if (!w || !conquest || typeof mkGround !== 'function') return;

    // Naval Fleet Strike: sync 3 Escort Destroyers (DDG) per team + 60s reinforcements
    if (conquest.isNaval && conquest.escorts) {
      for (const sideKey of ['BLUE', 'RED']) {
        const list = conquest.escorts[sideKey] || [];
        const isFriendly = sideKey === w.mpTeam;
        for (const esc of list) {
          let ent = w.ground.find((g) => g.mpEscortId === esc.id);
          if (!ent) {
            ent = mkGround('ship', esc.pos[0], esc.pos[2], {
              side: isFriendly ? 0 : 1,
              friendly: isFriendly,
              shipType: esc.shipType || 'ddg',
              hp: esc.hp,
              hpMax: esc.hpMax,
              radius: 68,
              mpEscortId: esc.id,
              mpEscortTeam: sideKey,
              name: esc.label,
              callsign: esc.label,
              stock: 20,
              essmStock: 24,
              ciwsAmmo: 8000,
              ciwsMounts: 2,
              state: 'IDLE',
              lockT: 0,
              reloadT: 0,
              essmState: 'IDLE',
              essmLockT: 0,
              essmReloadT: 0,
              burstT: 0,
              coolT: 0,
              gunAcc: 0,
            });
            ent.pos[1] = 0;
            w.ground.push(ent);
          }
          const wasDead = !ent.alive;
          ent.alive = !!esc.alive;
          ent.hp = esc.hp;
          ent.hpMax = esc.hpMax;
          ent.reinforceT = esc.reinforceT || 0;
          ent.friendly = isFriendly;
          ent.side = isFriendly ? 0 : 1;
          if (wasDead && ent.alive) {
            // Restock reinforced destroyer weapons
            ent.stock = 20;
            ent.essmStock = 24;
            ent.ciwsAmmo = 8000;
            ent.state = 'IDLE';
            ent.lockT = 0;
            ent.reloadT = 0;
          }
        }
      }
    }

    // Land maps: sync central radar site SAM/AAA defenses
    if (conquest.radarSite && conquest.radarSite.enabled !== false) {
      const defs = conquest.radarSite.defenses || [];
      for (const d of defs) {
        let ent = w.ground.find((g) => g.mpDefenseId === d.id);
        const isFriendly = d.owner === w.mpTeam;
        if (!ent) {
          const kind = d.kind === 'sam' ? 'sam' : 'aag';
          const extra = kind === 'sam'
            ? { state: 'IDLE', lockT: 0, stock: 12, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0 }
            : { burstT: 0, pauseT: 0.4, gunAcc: 0 };
          ent = mkGround(kind, d.pos[0], d.pos[2], Object.assign(extra, {
            side: isFriendly ? 0 : 1,
            friendly: isFriendly,
            hp: d.hp,
            hpMax: d.hpMax,
            mpDefenseId: d.id,
            mpDefenseOwner: d.owner,
            name: d.label,
            callsign: d.label,
          }));
          w.ground.push(ent);
        }
        ent.alive = !!d.alive;
        ent.hp = d.hp;
        ent.hpMax = d.hpMax;
        ent.mpDefenseOwner = d.owner;
        ent.friendly = isFriendly;
        ent.side = isFriendly ? 0 : 1;
      }
    }

    // 폭파조 핵 장치: 설치된 장치를 표적 엔티티로 동기화(항공기·지상 무장으로 파괴 가능), 사라진 장치는 제거
    {
      const devs = conquest.nukeDevices || {};
      const liveDev = new Set();
      for (const sideKey of ['BLUE', 'RED']) {
        const d = devs[sideKey];
        if (!d || !d.alive || !Array.isArray(d.pos)) continue;
        liveDev.add(d.id);
        const isFriendlyD = d.team === w.mpTeam;
        let ent = w.ground.find((g) => g.mpDeviceId === d.id);
        if (!ent) {
          ent = mkGround('device', d.pos[0], d.pos[2], {
            side: isFriendlyD ? 0 : 1,
            friendly: isFriendlyD,
            hp: d.hp,
            hpMax: d.hpMax,
            radius: 12,
            mpDeviceId: d.id,
            isNukeDevice: true,
            name: '핵 장치',
            callsign: '핵 장치',
          });
          ent.pos[1] = d.pos[1];
          w.ground.push(ent);
        }
        ent.alive = true;
        ent.hp = d.hp;
        ent.hpMax = d.hpMax;
        ent.friendly = isFriendlyD;
        ent.side = isFriendlyD ? 0 : 1;
        ent.fuseLeftSec = d.fuseLeftSec;
      }
      for (const g of w.ground) {
        if (g.isNukeDevice && !liveDev.has(g.mpDeviceId)) g.alive = false;
      }
    }

    // Also sync base structure / carrier alive & HP readouts for target lock boxes
    for (const sideKey of ['BLUE', 'RED']) {
      const b = conquest.bases && conquest.bases[sideKey];
      if (!b) continue;
      for (const g of w.ground) {
        if (g.mpBaseTeam === sideKey) {
          g.hp = b.hp;
          g.hpMax = b.hpMax;
          g.alive = b.hp > 0;
        }
      }
    }

    // Sync BLUE/RED destructible faction runway targetable hitboxes (3 strip nodes per runway)
    if (conquest.runways && !conquest.isNaval) {
      const stripOffsets = [-620, 0, 620];
      for (const sideKey of ['BLUE', 'RED']) {
        const rw = conquest.runways[sideKey];
        if (!rw || !rw.enabled) continue;
        const isFriendly = sideKey === w.mpTeam;
        const isOperational = !(rw.disabledT > 0) && (rw.hp > 0);
        for (let idx = 0; idx < stripOffsets.length; idx++) {
          const rwId = `RW_${sideKey}_${idx}`;
          let ent = w.ground.find((g) => g.mpRunwayNodeId === rwId);
          if (!ent) {
            ent = mkGround('silo', rw.pos[0], rw.pos[2] + stripOffsets[idx], {
              side: isFriendly ? 0 : 1,
              friendly: isFriendly,
              hp: rw.hp,
              hpMax: rw.hpMax,
              radius: 135,
              mpRunwayTeam: sideKey,
              mpRunwayNodeId: rwId,
              isFactionRunwayNode: true,
              name: `${sideKey} 진영 활주로`,
              callsign: `${sideKey} RUNWAY`,
            });
            w.ground.push(ent);
          }
          ent.alive = isOperational;
          ent.hp = rw.hp;
          ent.hpMax = rw.hpMax;
          ent.friendly = isFriendly;
          ent.side = isFriendly ? 0 : 1;
        }
      }
    }

    // Sync server-authoritative Friendly & Enemy Aerial Refueling Tankers (Enemy Tanker is targetable & shootable!)
    if (conquest.tankers) {
      const myTeam = w.mpTeam || 'BLUE';
      const enemyTeam = myTeam === 'BLUE' ? 'RED' : 'BLUE';
      const myTk = conquest.tankers[myTeam];
      if (myTk && w.mpTanker) {
        w.mpTanker.alive = !!myTk.alive;
        w.mpTanker.hp = myTk.hp;
        w.mpTanker.hpMax = myTk.hpMax;
        w.mpTanker.respawnT = myTk.respawnT || 0;
        if (Array.isArray(myTk.pos)) w.mpTanker.pos = myTk.pos.slice();
        if (Array.isArray(myTk.vel)) w.mpTanker.vel = myTk.vel.slice();
        if (Array.isArray(myTk.f)) {
          w.mpTanker.f = myTk.f.slice();
          w.mpTanker.r = V.norm(V.cross([0, 1, 0], w.mpTanker.f)) || [1, 0, 0];
          w.mpTanker.u = V.cross(w.mpTanker.f, w.mpTanker.r);
        }
        w.mpTanker._serverDriven = true;
      }
      const enTk = conquest.tankers[enemyTeam];
      if (enTk && Array.isArray(w.bombers)) {
        let ent = w.bombers.find((b) => b && b.isMpEnemyTanker && b.mpTankerTeam === enemyTeam);
        if (!ent) {
          const ef = Array.isArray(enTk.f) ? enTk.f.slice() : [1, 0, 0];
          const er = V.norm(V.cross([0, 1, 0], ef)) || [0, 0, 1];
          const eu = V.cross(ef, er);
          ent = {
            id: `MP_TANKER_${enemyTeam}`,
            kind: 'bomber',
            code: 'tanker',
            name: enTk.name || `${enemyTeam} TANKER`,
            callsign: enTk.name || `${enemyTeam} TANKER`,
            pos: (enTk.pos || [0, 4400, 0]).slice(),
            vel: (enTk.vel || [195, 0, 0]).slice(),
            f: ef, r: er, u: eu,
            hp: enTk.hp,
            hpMax: enTk.hpMax || 420,
            alive: !!enTk.alive,
            radius: 44,
            heat: 2.2,
            rcs: 28,
            model: 'tu160',
            scale: [2.6, 2.0, 2.8],
            col: [188, 92, 92],
            isMpEnemyTanker: true,
            mpTankerTeam: enemyTeam,
            friendly: false,
            side: 1,
          };
          w.bombers.push(ent);
        }
        ent.alive = !!enTk.alive;
        ent.hp = enTk.hp;
        ent.hpMax = enTk.hpMax || 420;
        if (Array.isArray(enTk.pos)) ent.pos = enTk.pos.slice();
        if (Array.isArray(enTk.vel)) ent.vel = enTk.vel.slice();
        if (Array.isArray(enTk.f)) {
          ent.f = enTk.f.slice();
          ent.r = V.norm(V.cross([0, 1, 0], ent.f)) || [1, 0, 0];
          ent.u = V.cross(ent.f, ent.r);
        }
      }
    }

    // Sync Dynamic Battlefield Events (CONVOY, SAM_SITE, ACE_FLIGHT, TANKER_RAID)
    const ev = conquest.dynamicEvent || null;
    const activeEventId = ev ? ev.id : null;
    if (Array.isArray(w.ground)) {
      for (let i = w.ground.length - 1; i >= 0; i--) {
        if (w.ground[i] && w.ground[i].isMpEventUnit && w.ground[i].mpEventId !== activeEventId) {
          w.ground.splice(i, 1);
        }
      }
    }
    if (Array.isArray(w.escorts)) {
      for (let i = w.escorts.length - 1; i >= 0; i--) {
        if (w.escorts[i] && w.escorts[i].isMpEventUnit && w.escorts[i].mpEventId !== activeEventId) {
          w.escorts.splice(i, 1);
        }
      }
    }
    if (ev && Array.isArray(ev.units)) {
      for (const u of ev.units) {
        if (!u || !u.id) continue;
        if (ev.kind === 'ACE_FLIGHT') {
          let ent = (w.escorts || []).find((e) => e && e.mpEventUnitId === u.id);
          if (!ent && typeof mkEscort === 'function') {
            ent = mkEscort('57s', (u.pos || [0, 4200, 0]).slice(), 1, [0, 0, 1]);
            ent.isMpEventUnit = true;
            ent.mpEventUnitId = u.id;
            ent.mpEventId = ev.id;
            ent.isEventAce = true;
            ent.callsign = u.label || 'MERCENARY ACE';
            ent.name = ent.callsign;
            ent.hpMax = u.hpMax || 220;
            ent.hp = u.hp;
            w.escorts.push(ent);
          }
          if (ent) {
            ent.alive = !!u.alive;
            ent.hp = u.hp;
            ent.hpMax = u.hpMax || 220;
            if (Array.isArray(u.pos)) ent.pos = u.pos.slice();
          }
        } else {
          let ent = (w.ground || []).find((g) => g && g.mpEventUnitId === u.id);
          if (!ent) {
            const gKind = u.kind === 'sam' ? 'sam' : 'tank';
            const extra = gKind === 'sam'
              ? { state: 'IDLE', lockT: 0, stock: 12, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0 }
              : {};
            ent = mkGround(gKind, u.pos[0], u.pos[2], Object.assign(extra, {
              side: 1,
              friendly: false,
              hp: u.hp,
              hpMax: u.hpMax,
              radius: gKind === 'sam' ? 42 : 36,
              isMpEventUnit: true,
              mpEventUnitId: u.id,
              mpEventId: ev.id,
              name: u.label || 'EVENT TARGET',
              callsign: u.label || 'EVENT TARGET',
            }));
            w.ground.push(ent);
          }
          ent.alive = !!u.alive;
          ent.hp = u.hp;
          ent.hpMax = u.hpMax;
          if (Array.isArray(u.pos)) {
            ent.pos[0] = u.pos[0];
            ent.pos[2] = u.pos[2];
            ent.pos[1] = typeof terrainH === 'function' ? terrainH(u.pos[0], u.pos[2]) : (u.pos[1] || 0);
          }
        }
      }
    }

    // Sync AWACS Tactical Pings & Squad Directives
    const myTeamKey = w.mpTeam || 'BLUE';
    if (conquest.tacticalPings && Array.isArray(conquest.tacticalPings[myTeamKey])) {
      w.mpTacticalPings = conquest.tacticalPings[myTeamKey].slice();
    }
    if (conquest.squadDirectives && conquest.squadDirectives[myTeamKey]) {
      w.mpSquadDirectives = Object.assign({}, conquest.squadDirectives[myTeamKey]);
    }
  }

  function pickGenMatchedBotCode(w, slotIdx, preferredCode) {
    const pKey = (w && w.player && (w.player.acKey || (w.player.ac && w.player.ac.key))) || (w && w.mpBaseAircraft) || MP_STATE.selectedAc || 'f16';
    const pAc = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[pKey]) || null;
    const pGen = getAircraftGenSafe(pKey);
    const targetGenIdx = pGen < 3.75 ? 0 : pGen < 4.35 ? 1 : pGen < 4.85 ? 2 : pGen < 5.75 ? 3 : 4;
    if (preferredCode && typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[preferredCode]) {
      const prefGenIdx = ENEMY_TYPES[preferredCode].genIdx != null ? ENEMY_TYPES[preferredCode].genIdx : 1;
      if (prefGenIdx === targetGenIdx) return preferredCode;
    }
    const genPools = [
      ['f4', 'f5', '21', 'j7', 'm3'],                         // 3G
      ['16', '15', '18', '27', '29', '33', 'm2', 'j10'],      // 4G
      ['16v', '15x', 'ef', 'rf', 'j16', '47', 'k21', 'f2a'],  // 4.5G
      ['35', '35c', '22s', '75', 'j20', '57s', 'k21b3'],      // 5G
      ['f47', 'fx', 'gc', 'fc', 'kx', 'j50', 'j36', 'pd'],    // 6G+
    ];
    const pool = genPools[targetGenIdx] || genPools[1];
    return pool[Math.abs(slotIdx || 0) % pool.length];
  }

  function spawnCapitalConquestBot(w, isEnemy, idx, botSpec) {
    const myTeam = w.mpTeam || 'BLUE';
    const sideTeam = isEnemy ? (myTeam === 'BLUE' ? 'RED' : 'BLUE') : myTeam;
    const sign = sideTeam === 'BLUE' ? 1 : -1;
    const cq = w.mpMatch && w.mpMatch.conquest;
    const baseSpawnZ = (cq && cq.spawnZ) ? cq.spawnZ : ((cq && cq.isNaval) ? 51500 : 36200);
    const slotIdx = (botSpec && typeof botSpec.slot === 'number') ? botSpec.slot : idx;
    const isHeliSpec = !!(botSpec && (botSpec.isHeli || botSpec.role === 'ATTACK_HELI' || botSpec.role === 'TRANSPORT_HELI'));
    const x = ((slotIdx % 5) - 2) * 1400 + (Math.random() - 0.5) * 400;
    const y = isHeliSpec ? 22 : (2600 + (slotIdx % 4) * 280);
    const z = sign * (baseSpawnZ + (slotIdx % 2) * 1800);
    const fwd = [0, 0, -sign];
    let spawnPos = [x, y, z];
    let spawnFwd = fwd;
    if (isHeliSpec && cq && cq.runways && cq.runways[sideTeam] && cq.runways[sideTeam].helipadPos) {
      const hp = cq.runways[sideTeam].helipadPos;
      const hx = hp[0] + ((slotIdx % 3) - 1) * 85;
      const hz = hp[2] + (Math.floor(slotIdx / 3) % 3) * 85;
      const gy = typeof terrainH === 'function' ? terrainH(hx, hz) : 0;
      spawnPos = [hx, gy + 3.0, hz];
    }
    let testRole = null;
    if (isEnemy && !isHeliSpec && w && w.mpBotTestNoFire && w.player && w.player.pos) {
      const pf = w.player.f || [0, 0, -1];
      const pr = w.player.r || [1, 0, 0];
      if (slotIdx === 0) {
        testRole = 'TAIL';
        const pTail = V.madd(w.player.pos, pf, -1450);
        spawnPos = [pTail[0], Math.max(1200, pTail[1]), pTail[2]];
        spawnFwd = pf.slice();
      } else if (slotIdx === 1) {
        testRole = 'LEAD';
        const pLead = V.madd(V.madd(w.player.pos, pf, 1850), pr, 180);
        spawnPos = [pLead[0], Math.max(1200, pLead[1]), pLead[2]];
        spawnFwd = pf.slice();
      }
    }
    if (isEnemy && typeof mkEscort === 'function') {
      const code = (botSpec && botSpec.code && typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[botSpec.code])
        ? botSpec.code
        : pickGenMatchedBotCode(w, slotIdx, botSpec && botSpec.code);
      const bot = mkEscort(code, spawnPos, slotIdx % 2 ? 1 : -1, spawnFwd);
      bot.hpMax = bot.hp || 100;
      bot.hunt = true;
      const etName = (botSpec && botSpec.name) || (typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[code] && ENEMY_TYPES[code].name) || '';
      const roleTag = testRole === 'TAIL' ? ' [후미추격]' : testRole === 'LEAD' ? ' [전방표적]' : (botSpec && botSpec.role ? ` [${botSpec.role}]` : '');
      const tag = etName ? ` [${etName}]` : '';
      bot.callsign = `${sideTeam}-AI-${slotIdx + 1}${tag}${roleTag}`;
      if (botSpec && botSpec.acKey && typeof AIRCRAFT !== 'undefined' && AIRCRAFT[botSpec.acKey]) {
        bot.ac = AIRCRAFT[botSpec.acKey];
        bot.model = botSpec.acKey;
        if (botSpec.isRecon) {
          const rp = (typeof getReconSpawnProfile === 'function') ? getReconSpawnProfile(bot.ac) : { altM: 14000, spd: 360 };
          bot.isReconBot = true;
          bot.hpMax = bot.ac.hp || 165;
          bot.hp = bot.hpMax;
          bot.pos[1] = rp.altM;
          bot.vel = V.mul(spawnFwd, rp.spd);
        } else if (isHeliSpec) {
          bot.isHeliBot = true;
          bot.canDfm = false;
          bot.canAsm = false;
          bot.hpMax = bot.ac.hp || 190;
          bot.hp = bot.hpMax;
          bot.vel = [0, 0, 0];
        }
      }
      bot.isMpBot = true;
      bot.mpBotSlot = slotIdx;
      bot.mpBotRole = (botSpec && botSpec.role) || 'MULTIROLE';
      bot.mpBotTestRole = testRole;
      bot.mpBotCost = botSpec ? botSpec.cost : null;
      bot.mpBotId = `BOT_${sideTeam}_${Date.now().toString(36)}_${slotIdx}`;
      bot.mpBotTeam = sideTeam;
      bot.team = sideTeam;
      w.escorts.push(bot);
      return bot;
    }
    return null;
  }

  function spawnStandardMpBot(w, idx) {
    if (typeof mkEscort !== 'function') return null;
    const myTeam = w.mpTeam || 'BLUE';
    const oppTeam = myTeam === 'BLUE' ? 'RED' : 'BLUE';
    const sign = myTeam === 'BLUE' ? -1 : 1;
    const distZ = ((w.mpRules && w.mpRules.startDistKm) || 24) * 500;
    let bPos = [((idx % 4) - 1.5) * 1100 + (Math.random() - 0.5) * 350, 2800 + (idx % 4) * 240, sign * distZ];
    let bFwd = [0, 0, -sign];
    let testRole = null;
    if (w && w.mpBotTestNoFire && w.player && w.player.pos) {
      const pf = w.player.f || [0, 0, -1];
      const pr = w.player.r || [1, 0, 0];
      if (idx === 0) {
        testRole = 'TAIL';
        const pTail = V.madd(w.player.pos, pf, -1450);
        bPos = [pTail[0], Math.max(1200, pTail[1]), pTail[2]];
        bFwd = pf.slice();
      } else if (idx === 1) {
        testRole = 'LEAD';
        const pLead = V.madd(V.madd(w.player.pos, pf, 1850), pr, 180);
        bPos = [pLead[0], Math.max(1200, pLead[1]), pLead[2]];
        bFwd = pf.slice();
      }
    }
    const code = pickGenMatchedBotCode(w, idx, null);
    const bot = mkEscort(code, bPos, idx % 2 ? 1 : -1, bFwd);
    bot.hunt = true;
    const etName = (typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[code] && ENEMY_TYPES[code].name) || '';
    const roleTag = testRole === 'TAIL' ? ' [후미추격]' : testRole === 'LEAD' ? ' [전방표적]' : '';
    bot.callsign = `${oppTeam}-AI-${idx + 1}${etName ? ` [${etName}]` : ''}${roleTag}`;
    bot.isMpBot = true;
    bot.mpBotSlot = idx;
    bot.mpBotTestRole = testRole;
    bot.mpBotId = `BOT_${oppTeam}_${Date.now().toString(36)}_${idx}`;
    bot.mpBotTeam = oppTeam;
    bot.team = oppTeam;
    w.escorts.push(bot);
    return bot;
  }

  function applyAwacsUnarmedConfig(P, awacsType) {
    if (!P) return;
    const awKey = String(awacsType || 'e737').toLowerCase();
    const awNames = { e737: 'E-737 Peace Eye AWACS', a100: 'A-100 Premier AWACS', kj2000: 'KJ-2000 Mainring AWACS' };
    P.isAwacsPlayer = true;
    P.awacsType = awKey;
    P.hp = 450;
    P.hpMax = 450;
    if (P.ac) {
      P.ac = Object.assign({}, P.ac, {
        name: awNames[awKey] || 'AWACS',
        gun: 0, gunName: '비무장 (AWACS)', gunRate: 0, gunDmg: 0,
        hasTgp: false, hasRailgun: false, hasTls: false, hasRearTurret: false,
      });
    }
    const zeroKeys = ['aim9', 'aim120', 'aim7', 'gun', 'bombs', 'agm', 'sdb', 'ashm', 'kh29', 'kh31p', 'kh59', 'kh69', 'kh47', 'rockets', 'vikhr', 'admm', 'mpbm', 'uav45', 'torpedoes', 'asroc', 'mw1'];
    if (P.st) {
      for (const zk of zeroKeys) if (zk in P.st) P.st[zk] = 0;
      P.st.aim9 = 0; P.st.aim120 = 0; P.st.aim7 = 0; P.st.gun = 0; P.st.bombs = 0; P.st.agm = 0;
      P.st.cm = Math.max(P.st.cm || 0, 60);
      P.st.flare = Math.max(P.st.flare || 0, 30);
      P.st.chaff = Math.max(P.st.chaff || 0, 30);
    }
    if (P.stMax) {
      for (const zk of zeroKeys) if (zk in P.stMax) P.stMax[zk] = 0;
      P.stMax.aim9 = 0; P.stMax.aim120 = 0; P.stMax.aim7 = 0; P.stMax.gun = 0; P.stMax.bombs = 0; P.stMax.agm = 0;
      P.stMax.cm = Math.max(P.stMax.cm || 0, 60);
      P.stMax.flare = Math.max(P.stMax.flare || 0, 30);
      P.stMax.chaff = Math.max(P.stMax.chaff || 0, 30);
    }
    P.slot1 = null;
    P.slot2 = null;
    P.agmKind = null;
    P.pylonStores = [];
    P.variantAmmo = {};
    P.turret = null;
    P.hasSdb = false; P.hasAshm = false; P.hasKh29 = false; P.hasKh31p = false;
    P.hasKh59 = false; P.hasKh69 = false; P.hasKh47 = false; P.hasAdmm = false;
    P.hasMpbm = false; P.hasUav45 = false; P.hasTls = false; P.hasRailgun = false;
    P.hasRocket = false; P.hasVikhr = false; P.hasMw1 = false; P.hasCcrp = false;
    P.wsel = 0;
  }

  function applyMpPresetLimit(W, P) {
    if (!W || !P || !P.st) return;
    if (W.mpRules && W.mpRules.presetLimit === 'WVR') {
      // WVR 프리셋 제한: 장거리 BVR/순항/대함 무장 제거 -> 기총·단거리 IR 중심 근접전
      P.st.aim120 = 0;
      P.st.aim7 = 0;
      P.st.kh69 = 0;
      P.st.kh47 = 0;
      P.st.ashm = 0;
      if (P.variantAmmo && typeof P.variantAmmo === 'object') {
        for (const slotKey of Object.keys(P.variantAmmo)) {
          const entry = P.variantAmmo[slotKey];
          if (!entry || typeof entry !== 'object') continue;
          if (slotKey === '2' || slotKey === '3' || slotKey === '7' || slotKey === '8' || slotKey === '9') {
            for (const vk of Object.keys(entry)) entry[vk] = 0;
          } else {
            for (const vk of Object.keys(entry)) {
              if (/^(ARH|BVR|KH69|KH47|ASHM):/i.test(vk)) entry[vk] = 0;
            }
          }
        }
      }
    }
  }

  function launchMultiplayerWorld(startMsg) {
    if (typeof newWorld !== 'function' || typeof window.enterMultiplayerFlight !== 'function') {
      showToast('비행 엔진 초기화 준비가 완료되지 않았습니다.', true);
      return;
    }
    const rules = startMsg.rules || {};
    const spawns = Array.isArray(startMsg.spawns) ? startMsg.spawns : [];
    const me = spawns.find((s) => s.id === MP_STATE.peerId) || spawns[0];
    if (!me) return;

    const myAcKey = me.aircraft || MP_STATE.selectedAc || 'f16';
    const conquestMeta = (rules.mode === 'CAPITAL_CONQUEST' && startMsg.match && startMsg.match.conquest) || null;
    const isNavalConquest = !!(conquestMeta && conquestMeta.isNaval);
    const w = newWorld({
      mission: isNavalConquest ? 3 : 5,
      air: true,
      aircraft: myAcKey,
      loadout: me.presetIdx || 0,
      customLoadout: me.customLoadout || null,
      seed: startMsg.seed || 12345,
    });

    // Apply terrain mode: Capital Conquest uses server-rolled random map; other modes use lobby terrain
    if (conquestMeta) {
      const mapId = conquestMeta.mapId || 'URBAN_CAPITAL';
      if (typeof MISSION3_ACTIVE !== 'undefined') MISSION3_ACTIVE = (mapId === 'URBAN_CAPITAL' || mapId === 'NAVAL_FLEET');
      if (typeof MISSION4_ACTIVE !== 'undefined') MISSION4_ACTIVE = (mapId === 'CANYON_CORRIDOR');
      if (typeof MISSION45_ACTIVE !== 'undefined') MISSION45_ACTIVE = (mapId === 'MOUNTAIN_FORTRESS');
      if (typeof MISSION56_ACTIVE !== 'undefined') MISSION56_ACTIVE = false;
    } else {
      if (typeof MISSION3_ACTIVE !== 'undefined') MISSION3_ACTIVE = (rules.terrain === 'FLAT');
      if (typeof MISSION4_ACTIVE !== 'undefined') MISSION4_ACTIVE = (rules.terrain === 'CANYON');
      if (typeof MISSION45_ACTIVE !== 'undefined') MISSION45_ACTIVE = false;
      if (typeof MISSION56_ACTIVE !== 'undefined') MISSION56_ACTIVE = false;
    }

    w.isMultiplayer = true;
    w.mpRoomId = startMsg.roomId;
    w.mpPeerId = MP_STATE.peerId;
    w.mpTeam = me.team;
    w.mpMode = rules.mode || 'TDM';
    w.mpBaseAircraft = me.baseAircraft || myAcKey;
    const testNoFire = rules.testNoEnemyFire !== false;
    w.mpBotTestNoFire = testNoFire;
    w.testNoEnemyFire = testNoFire; // 테스트 모드: 적 AI 미사일/무장 발사 억제
    w.mpRules = Object.assign({}, rules);
    MP_STATE._curMatchId = `${startMsg.roomId || ''}_${startMsg.seed || Date.now()}`;
    applyMpPresetLimit(w, w.player);
    w.mpMatch = startMsg.match || null;
    w.mpConquest = conquestMeta;
    w.mpConquestMapId = conquestMeta ? conquestMeta.mapId : null;
    w.mpConquestIsNaval = isNavalConquest;
    w.mpSurfaceUnits = [];
    w.mpInfantrySquads = [];
    w.surfaceProjectiles = [];
    w.mpCityBuildings = (conquestMeta && conquestMeta.mapId === 'URBAN_CAPITAL') ? buildUrbanSkyscrapers(conquestMeta) : [];
    w.mpMapRevealT = conquestMeta ? 6.5 : 0;
    w.mpAsmState = { active: false, eligible: false, targetPos: null, progress: 0 };
    // JTAC ASM 루트 지정 (서버 conquest:asm_plan으로 수신) · 소비 상태 · DFM 봉쇄 회차 · JTAC 지정 패널(IFV/순양함)
    w.mpAsmPlan = null;
    w.mpAsmRun = null;
    w.mpAsmSpent = false;
    w.mpAsmWindow = null;
    w.mpAsmLockedOutEpoch = null;
    w.mpJtacUi = { open: false, ipIdx: 2, routeId: 3, pending: false, lastResult: null };
    w.mpDfmState = { active: false, tgt: null, holdT: 0, dist: 0, offDeg: 0 };
    // 멀티플레이 공중급유기 (TEXACO-1 / KC-135·Il-78): 아군 후방 공역 선회, 충돌 시 양 기체 추락 후 45초 뒤 재등장
    const mySign = (w.mpTeam || 'BLUE') === 'BLUE' ? 1 : -1;
    w.mpTanker = {
      id: 'TANKER_1',
      name: (w.mpTeam === 'RED') ? 'IL-78 MIDAS (SHELL-1)' : 'KC-135R (TEXACO-1)',
      alive: true,
      respawnT: 0,
      orbitCenter: [0, 4200, mySign * 14500],
      orbitR: 4200,
      orbitAng: 0,
      spd: 195,
      pos: [4200, 4200, mySign * 14500],
      vel: [0, 0, -195],
      f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0],
      radius: 34,
      isTanker: true,
      isFriendly: true,
    };
    w.mpRefuelState = { active: false, pct: 100, dist: 9999 };
    w.mpRunwayRearmT = 0;
    w.mpRunwayRearmDone = false;
    // 공방전 AWACS 지휘관 상태(기종 E-737/A-100/KJ-2000 선택 · 원거리 관전 궤도 -> DL 강화 시 직접 전장 진입)
    MP_STATE.isAwacs = (rules.mode === 'CAPITAL_CONQUEST') && !!(me.isAwacs || MP_STATE.isAwacs);
    w.mpIsAwacs = !!MP_STATE.isAwacs;
    w.mpAwacsType = MP_STATE.awacsType || ((w.mpTeam === 'RED') ? 'a100' : 'e737');
    w.mpAwacsCd = { hvt: 0, resupply: 0, dlBoost: 0 };
    w.mpAwacs = {
      BLUE: { deployed: false, alive: false, hp: 450, hpMax: 450, t: 0, awacsType: (w.mpTeam === 'BLUE' ? w.mpAwacsType : 'e737'), pos: [0, 8500, 38000], vel: [185, 0, 0], f: [1, 0, 0], r: [0, 0, 1], u: [0, 1, 0], orbitAng: 0 },
      RED:  { deployed: false, alive: false, hp: 450, hpMax: 450, t: 0, awacsType: (w.mpTeam === 'RED' ? w.mpAwacsType : 'a100'), pos: [0, 8500, -38000], vel: [-185, 0, 0], f: [-1, 0, 0], r: [0, 0, -1], u: [0, 1, 0], orbitAng: Math.PI },
    };
    w.mpDirectOrder = null;
    w.mpSquadrons = (startMsg.squadrons && startMsg.squadrons[w.mpTeam || 'BLUE']) || (MP_STATE.room && MP_STATE.room.squadrons && MP_STATE.room.squadrons[w.mpTeam || 'BLUE']) || [];
    w.mpSquadId = me.squadId || null;
    w.mpSquadName = me.squadName || null;
    w.mpIsSquadLeader = !!me.isSquadLeader;
    w.mpAwacsSelSquadIdx = 0;
    w.mpAwacsPingKind = 'CAP';
    w.mpSquadOrders = {}; // squadId -> { orderKey, text, t }
    w.mpSquadDirectives = {};
    w.mpTacticalPings = [];
    w.mpCmdChatLog = [];
    w.mpChatOpen = false;
    w.mpChatText = '';
    w.mpChatChannelIdx = 0;
    w.mpPings = [];       // [{ callsign, role, kind, text, pos, t }]
    w.mpPingMenuOpen = false;
    // AWACS 지휘관은 출격 시 자동으로 전술 지휘 지도 화면 활성화!
    if (w.mpIsAwacs && typeof view !== 'undefined' && view) view.map = true;
    if (w.mpIsAwacs && w.player) {
      // AWACS 지휘관으로 선출된 유저는 일반 기체 사용 불가 -> AWACS 고정 탑승(전 공격 무장·파일런·stMax 완전 제거)
      applyAwacsUnarmedConfig(w.player, w.mpAwacsType);
      w.player.pos = [0, 8500, mySign * 38000];
      w.player.vel = [185, 0, 0];
    }
    w.mpPeers = new Map();
    w.mpKillFeed = [];
    w.mpRespawnT = 0;
    w.mpCanRespawn = true;
    w.mpHoldRespawn = false;
    w.mpScoreboardOpen = false;
    w.mpA2aStreak = 0;
    w.mpNukeReady = false;
    w.mpBaseDmg = 0;
    w.phase = 'MP_COMBAT';
    w.over = null;
    // Purge single-player campaign dialogue, tutorials, startup mission banners, and retreat markers
    w.msgs = [];
    w.radioQueue = [];
    w.radioCur = null;
    w.radioDone = { start: true, airborne: true };
    w.tutorial = null;
    w.cutscene = null;
    w.callout = null;
    w.retreatPt = null;
    w.escorts = [];
    w.bombers = [];
    w.wingmen = [];
    w.ground = [];
    w.missiles = [];
    w.bullets = [];

    // Position local player at server-assigned spawn (AWACS 지휘관은 시작부터 9,200m 초고고도 스탠드오프 궤도 유지!)
    const P = w.player;
    const teamFighterSpawnPos = (me.pos || [0, 3000, mySign * 10000]).slice();
    const teamFighterFwd = V.norm(me.fwd || [0, 0, -mySign]);
    if (w.mpIsAwacs) {
      const awStartPos = [0, 9200, mySign * 34000];
      const awStartFwd = [mySign >= 0 ? 1 : -1, 0, 0];
      P.pos = awStartPos.slice();
      P.f = awStartFwd.slice();
      P.r = V.norm(V.cross([0, 1, 0], P.f)) || [0, 0, 1];
      P.u = V.cross(P.f, P.r);
      P.vel = V.mul(P.f, 190);
      P.hp = 450;
      P.hpMax = 450;
      P.thr = 0.72;
      P.alive = true;
      const myAwInit = w.mpAwacs && w.mpAwacs[w.mpTeam || 'BLUE'];
      if (myAwInit) {
        myAwInit.phase = 'STANDOFF';
        myAwInit.pos = awStartPos.slice();
        myAwInit.f = awStartFwd.slice();
        myAwInit.vel = P.vel.slice();
        myAwInit.alive = true;
      }
    } else if (me.branch === 'SURFACE' && typeof initSurfacePlayer === 'function') {
      const awMap = (MP_STATE.room && MP_STATE.room.awacs && MP_STATE.room.awacs.awacsType) || {};
      const myTeamAw = awMap[me.team] || (me.team === 'RED' ? 'a100' : 'e737');
      const surfH = Math.atan2(teamFighterFwd[0] || 0, teamFighterFwd[2] || -mySign);
      initSurfacePlayer(P, me.surfaceClass || 'MBT', myTeamAw, isNavalConquest, teamFighterSpawnPos, surfH);
      P.hp = me.hp || P.hpMax;
      P.hpMax = me.hpMax || P.hpMax;
      P.alive = true;
      w.mpIsSurface = true;
      w.mpSurfaceClass = P.surfaceClass;
    } else {
      P.pos = teamFighterSpawnPos.slice();
      P.f = teamFighterFwd.slice();
      P.r = V.norm(V.cross([0, 1, 0], P.f)) || [1, 0, 0];
      P.u = V.cross(P.f, P.r);
      if (P.ac && P.ac.isRecon) {
        const rp = (typeof getReconSpawnProfile === 'function') ? getReconSpawnProfile(P.ac) : { altM: 14000, spd: 360, thr: 0.90 };
        P.pos[1] = rp.altM;
        P.vel = V.mul(P.f, rp.spd);
        P.thr = rp.thr;
      } else if (P.ac && P.ac.isHeli) {
        // 헬기는 항상 지상(헬리패드/활주로 계류장) 또는 해상전 구축함/항모 비행갑판에서 스폰
        const onDestroyer = isNavalConquest && me.spawnDeck === 'DESTROYER';
        const deckY = onDestroyer ? 11.5 : (isNavalConquest ? 16 : (typeof terrainH === 'function' ? terrainH(P.pos[0], P.pos[2]) : 0));
        P.pos[1] = deckY + (P.ac.gearH || 2.8);
        P.vel = [0, 0, 0];
        P.onGround = true;
        P.gear = true;
        P.thr = 0.25;
        P._heliSyncBasis = true;
        if (typeof initHeliState === 'function') initHeliState(P, false);
        if (onDestroyer && typeof call === 'function') {
          call(w, `⚓ 아군 구축함 비행갑판(${me.spawnDeckLabel || 'DESTROYER'})에서 헬기 출격!`, '#4de8ff');
        }
      } else {
        P.vel = (me.vel || V.mul(P.f, 240)).slice();
        P.thr = 0.78;
      }
      P.hp = me.hp || P.hpMax;
      P.hpMax = me.hpMax || P.hpMax;
      P.alive = true;
    }

    // Register remote players (Enemies -> W.escorts, Allies -> W.wingmen)
    MP_STATE.remoteSnapshots.clear();
    let allyIdx = 0;
    for (const sp of spawns) {
      if (sp.id === MP_STATE.peerId) continue;
      const isHostile = (rules.mode === 'FFA') || (sp.team !== me.team);
      if (isHostile) {
        const ent = makeRemoteEscortEntity(sp);
        w.escorts.push(ent);
        w.mpPeers.set(sp.id, { ent, hostile: true, data: sp });
      } else {
        const ent = makeRemoteWingmanEntity(sp, allyIdx++);
        w.wingmen.push(ent);
        w.mpPeers.set(sp.id, { ent, hostile: false, data: sp });
      }
      MP_STATE.remoteSnapshots.set(sp.id, {
        pos: (sp.pos || [0, 3000, 0]).slice(),
        vel: (sp.vel || [0, 0, -240]).slice(),
        fwd: (sp.fwd || [0, 0, -1]).slice(),
        up: [0, 1, 0],
        ab: false,
        hp: sp.hp || 160,
        hpMax: sp.hpMax || 160,
        alive: true,
        rg: null,
        rxT: performance.now(),
      });
    }

    // Capital Conquest battlefield bases & central radar site SAM/AAA defenses
    if (rules.mode === 'CAPITAL_CONQUEST' && startMsg.match && startMsg.match.conquest) {
      buildCapitalConquestGround(w, me.team, startMsg.match.conquest);
    }

    // Optional AI Bot Fill for empty team slots
    // In Capital Conquest, strictly follow server-computed 50.0 PT teamBudgets bot rosters!
    if (rules.botFill && rules.mode !== 'FFA') {
      const isConquest = rules.mode === 'CAPITAL_CONQUEST';
      if (isConquest && conquestMeta && conquestMeta.teamBudgets) {
        const oppTeam = me.team === 'BLUE' ? 'RED' : 'BLUE';
        const oppBots = (conquestMeta.teamBudgets[oppTeam] && Array.isArray(conquestMeta.teamBudgets[oppTeam].bots))
          ? conquestMeta.teamBudgets[oppTeam].bots
          : [];
        const allyBots = (conquestMeta.teamBudgets[me.team] && Array.isArray(conquestMeta.teamBudgets[me.team].bots))
          ? conquestMeta.teamBudgets[me.team].bots
          : [];
        for (let i = 0; i < oppBots.length; i++) {
          spawnCapitalConquestBot(w, true, i, oppBots[i]);
        }
        const allySpawnCap = Math.min(20, allyBots.length);
        const allyBaseVel = V.mul(teamFighterFwd, 235);
        for (let i = 0; i < allySpawnCap; i++) {
          const bSpec = allyBots[i];
          const isHeliAlly = !!(bSpec && (bSpec.isHeli || bSpec.role === 'ATTACK_HELI' || bSpec.role === 'TRANSPORT_HELI'));
          if (typeof mkWingman === 'function' && typeof WINGMAN !== 'undefined') {
            const sl = WINGMAN.slots[i % WINGMAN.slots.length];
            const rowOff = Math.floor(i / 4) * 900;
            let wPos = V.add(teamFighterSpawnPos, [sl[0] + (i >= 4 ? 320 : 0), sl[2], sl[1] + mySign * rowOff]);
            let wVel = allyBaseVel.slice();
            if (isHeliAlly && conquestMeta && conquestMeta.runways && conquestMeta.runways[me.team] && conquestMeta.runways[me.team].helipadPos) {
              const hp = conquestMeta.runways[me.team].helipadPos;
              const hx = hp[0] + ((i % 3) - 1) * 75;
              const hz = hp[2] + (Math.floor(i / 3) % 3) * 75;
              const gy = typeof terrainH === 'function' ? terrainH(hx, hz) : 0;
              wPos = [hx, gy + 3.0, hz];
              wVel = [0, 0, 0];
            }
            const wm = mkWingman(i, wPos, wVel, bSpec.acKey || myAcKey);
            wm.callsign = `${me.team}-AI-${i + 1} [${bSpec.name}]`;
            wm.isMpBot = true;
            wm.mpBotTeam = me.team;
            wm.mpBotRole = bSpec.role || 'MULTIROLE';
            wm.isHeliBot = isHeliAlly;
            if (isHeliAlly) { wm.canDfm = false; wm.canAsm = false; }
            wm.botSlot = bSpec.slot != null ? bSpec.slot : i;
            if (typeof initAirSubsystems === 'function') initAirSubsystems(wm);
            w.wingmen.push(wm);
          } else if (typeof spawnWingmen === 'function') {
            spawnWingmen(w, true, 1, bSpec.acKey || myAcKey);
          }
        }
      } else {
        const maxBotsPerSide = isConquest ? Math.min(20, Math.floor((rules.maxPlayers || 42) / 2)) : Math.min(4, Math.floor((rules.maxPlayers || 8) / 2));
        const myTeamCount = spawns.filter((s) => s.team === me.team).length;
        const oppTeamCount = spawns.filter((s) => s.team !== me.team).length;
        const fillEnemies = Math.max(0, maxBotsPerSide - oppTeamCount);
        for (let i = 0; i < fillEnemies; i++) {
          if (isConquest) {
            spawnCapitalConquestBot(w, true, i);
          } else {
            spawnStandardMpBot(w, i);
          }
        }
        if (typeof spawnWingmen === 'function' && maxBotsPerSide > myTeamCount) {
          const allyBotCnt = Math.min(20, maxBotsPerSide - myTeamCount);
          if (allyBotCnt > 0) spawnWingmen(w, true, allyBotCnt, myAcKey);
        }
      }
      // 15+5+1 공방전 AI 육군/해군 유닛 스폰 (서버 시드된 conquestMeta.surfaceUnits 우선 사용)
      if (isConquest && conquestMeta && typeof getSurfaceSpec === 'function') {
        const awMap = (MP_STATE.room && MP_STATE.room.awacs && MP_STATE.room.awacs.awacsType) || {};
        const seeded = Array.isArray(conquestMeta.surfaceUnits) && conquestMeta.surfaceUnits.length
          ? conquestMeta.surfaceUnits
          : (() => {
              const out = [];
              for (const side of ['BLUE', 'RED']) {
                const sbList = (conquestMeta.teamBudgets && conquestMeta.teamBudgets[side] && conquestMeta.teamBudgets[side].surfaceBots) || [];
                const signS = side === 'BLUE' ? 1 : -1;
                sbList.forEach((sb, idx) => {
                  const spreadX = (idx - (sbList.length - 1) / 2) * (isNavalConquest ? 1800 : 420);
                  const zBase = isNavalConquest ? signS * 14500 : signS * 4200;
                  out.push({
                    id: `SURF_${side}_${sb.slot != null ? sb.slot : idx}`,
                    team: side,
                    surfaceClass: sb.surfaceClass || 'MBT',
                    slot: sb.slot != null ? sb.slot : idx,
                    pos: [spreadX, 0, zBase],
                    hp: sb.hpMax || 380,
                    hpMax: sb.hpMax || 380,
                    alive: true,
                  });
                });
              }
              return out;
            })();
        seeded.forEach((su, idx) => {
          const awT = awMap[su.team] || (su.team === 'RED' ? 'a100' : 'e737');
          const spec = getSurfaceSpec(su.surfaceClass || 'MBT', awT, isNavalConquest);
          const sx = (su.pos && su.pos[0]) || 0;
          const sz = (su.pos && su.pos[2]) || (su.team === 'BLUE' ? 4200 : -4200);
          const sy = isNavalConquest ? 0 : ((typeof terrainH === 'function' ? terrainH(sx, sz) : 0) + 0.35);
          const h0 = su.team === 'BLUE' ? Math.PI : 0;
          w.mpSurfaceUnits.push({
            id: su.id || `SURF_${su.team}_${idx}`,
            isSurface: true,
            isSurfaceUnit: true,
            isNaval: isNavalConquest,
            team: su.team,
            side: su.team === me.team ? 0 : 1,
            slotIdx: su.slot != null ? su.slot : idx,
            surfaceClass: spec.classKey,
            awacsType: awT,
            surfaceSpec: spec,
            name: `${su.team === me.team ? '아군' : '적'} ${spec.name}`,
            callsign: `${su.team}-GND-${(su.slot != null ? su.slot : idx) + 1} [${spec.name}]`,
            pos: [sx, sy, sz],
            vel: [0, 0, 0],
            heading: h0,
            turretYaw: h0,
            turretPitch: 0.05,
            surfSpd: 0,
            surfGunCd: 1.5 + (idx % 3) * 0.6,
            surfInfantryCd: 4.0,
            surfRockets: spec.rocketLauncher ? spec.rocketLauncher.maxRockets : 0,
            surfAmmoIdx: 0,
            hp: su.hp != null ? su.hp : spec.hp,
            hpMax: su.hpMax != null ? su.hpMax : spec.hp,
            alive: su.alive !== false,
            radius: isNavalConquest ? 34 : 7.5,
          });
        });
      }
    }
    // AI끼리도 4기 1편대 자동 편성 (테스트 환경·솔로 AWACS 지휘 테스트 시에도 즉시 편대 명령 가능!)
    if (!Array.isArray(w.mpSquadrons) || w.mpSquadrons.length === 0) {
      const myTeamCode = w.mpTeam || 'BLUE';
      const sqNames = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', 'ECHO'];
      const aiList = (w.wingmen || []).filter((wm) => wm && wm.alive);
      const built = [];
      for (let i = 0; i < aiList.length; i += 4) {
        const chunk = aiList.slice(i, i + 4);
        const sqIdx = built.length;
        const sqId = `${myTeamCode}_SQ_${sqIdx + 1}`;
        // AI 편대장: 최고 세대 공중우세기 우선
        const sorted = chunk.slice().sort((a, b) => {
          const rA = (a.ac && getRoleMetaForAc(a.ac.key) === 'FIGHTER') ? 1 : 0;
          const rB = (b.ac && getRoleMetaForAc(b.ac.key) === 'FIGHTER') ? 1 : 0;
          if (rA !== rB) return rB - rA;
          const gA = (typeof getAircraftGenNum === 'function' && a.ac) ? getAircraftGenNum(a.ac.key) : 4;
          const gB = (typeof getAircraftGenNum === 'function' && b.ac) ? getAircraftGenNum(b.ac.key) : 4;
          return gB - gA;
        });
        const ldr = sorted[0];
        const members = chunk.map((wm, mi) => {
          wm.squadId = sqId;
          return {
            id: `AI_${myTeamCode}_${wm.botSlot != null ? wm.botSlot : (i + mi)}`,
            callsign: wm.callsign || `${myTeamCode}-AI-${i + mi + 1}`,
            aircraft: (wm.ac && wm.ac.key) || 'f16',
            role: wm.ac ? getRoleMetaForAc(wm.ac.key) : 'MULTIROLE',
            isAi: true,
            botSlot: wm.botSlot != null ? wm.botSlot : (i + mi),
          };
        });
        const ldrMember = (ldr && members.find((m) => (ldr.botSlot != null && m.botSlot === ldr.botSlot) || m.callsign === ldr.callsign)) || members[0];
        built.push({
          id: sqId,
          name: `${sqNames[sqIdx] || ('SQ-' + (sqIdx + 1))} 편대 (AI)`,
          team: myTeamCode,
          leaderId: ldrMember ? ldrMember.id : null,
          leaderCallsign: (ldr && ldr.callsign) || `${myTeamCode}-AI-1`,
          leaderIsAi: true,
          members,
        });
      }
      w.mpSquadrons = built;
    } else if (Array.isArray(w.wingmen) && w.wingmen.length > 0) {
      // 서버 편대 목록과 로컬 아군 AI 편대원 squadId 매핑
      for (const sq of w.mpSquadrons) {
        for (const mem of (sq.members || [])) {
          if (!mem.isAi) continue;
          const wm = w.wingmen.find((b) => b && (b.botSlot === mem.botSlot || b.callsign === mem.callsign));
          if (wm) wm.squadId = sq.id;
        }
      }
    }

    MP_STATE.inMatch = true;
    MP_STATE.matchResult = null;
    MP_STATE.open = false;
    MP_STATE.respawnOpen = false;
    MP_STATE.respawnHold = false;
    MP_STATE.lastKillMeta = null;
    MP_STATE.a2aStreak = 0;
    MP_STATE.nukeReady = false;
    MP_STATE.lockedBaseAc = me.baseAircraft || myAcKey;
    MP_STATE.pendingRespawnAc = null;
    MP_STATE.pendingRespawnPresetIdx = me.presetIdx || 0;
    MP_STATE.pendingRespawnCustomLoadout = me.customLoadout || null;
    MP_STATE.pylonEditor = null;
    renderMpOverlay();
    renderRespawnOverlay();
    window.enterMultiplayerFlight(w);
    if (typeof call === 'function') {
      const cqMeta = w.mpMatch && w.mpMatch.conquest;
      const modeName = cqMeta
        ? `공방전 — ${cqMeta.mapName || cqMeta.mapId}`
        : ((MODE_META[w.mpMode] && MODE_META[w.mpMode].name) || w.mpMode);
      call(w, modeName, '#55d8ff');
    }
  }

  function handleServerMessage(msg) {
    if (!msg || !msg.type) return;
    switch (msg.type) {
      case 'hello:ack':
        if (Array.isArray(msg.localIps) && msg.localIps.length) {
          MP_STATE.localIps = msg.localIps;
        }
        if (MP_STATE._resumePending) {
          MP_STATE._freshHello = msg;
          break;
        }
        MP_STATE.peerId = msg.peerId;
        MP_STATE.sessionToken = msg.sessionToken;
        renderMpOverlay();
        break;

      case 'session:resumed':
        MP_STATE._resumePending = false;
        MP_STATE._freshHello = null;
        if (msg.peerId) MP_STATE.peerId = msg.peerId;
        showToast('서버에 재접속하여 전투를 재개했습니다.', false);
        renderMpOverlay();
        break;

      case 'pong':
        if (msg.clientT) {
          MP_STATE.pingMs = Math.max(1, Math.round(Date.now() - msg.clientT));
        }
        break;

      case 'error':
        if (msg.code === 'RESUME_FAILED') {
          MP_STATE._resumePending = false;
          if (MP_STATE._freshHello) {
            MP_STATE.peerId = MP_STATE._freshHello.peerId;
            MP_STATE.sessionToken = MP_STATE._freshHello.sessionToken;
            MP_STATE._freshHello = null;
          }
          finishMvpCutscene(true);
          const wasInMatch = !!(MP_STATE.inMatch || (getActiveWorld() && getActiveWorld().isMultiplayer));
          MP_STATE.room = null;
          MP_STATE.inMatch = false;
          MP_STATE.isAwacs = false;
          MP_STATE.matchResult = null;
          MP_STATE.respawnOpen = false;
          renderRespawnOverlay();
          if (wasInMatch && typeof window.exitMultiplayerToHangar === 'function') {
            window.exitMultiplayerToHangar();
          }
          sendWs({ type: 'room:list' });
          renderMpOverlay();
        }
        showToast(msg.message || msg.code || '오류가 발생했습니다.', true);
        break;

      case 'room:list':
        MP_STATE.roomList = Array.isArray(msg.rooms) ? msg.rooms : [];
        renderMpOverlay();
        break;

      case 'room:left': {
        const wasInMatch = !!(MP_STATE.inMatch || (getActiveWorld() && getActiveWorld().isMultiplayer));
        finishMvpCutscene(true);
        MP_STATE.room = null;
        MP_STATE.inMatch = false;
        MP_STATE.isAwacs = false;
        MP_STATE.matchResult = null;
        MP_STATE.respawnOpen = false;
        renderRespawnOverlay();
        if (wasInMatch && typeof window.exitMultiplayerToHangar === 'function') {
          window.exitMultiplayerToHangar();
        }
        sendWs({ type: 'room:list' });
        renderMpOverlay();
        break;
      }

      case 'room:state':
        MP_STATE.room = msg;
        if (msg.status === 'LOBBY' && MP_STATE.inMatch) {
          finishMvpCutscene(true);
          MP_STATE.inMatch = false;
          MP_STATE.matchResult = null;
          MP_STATE.open = true;
          if (typeof window.exitMultiplayerToHangar === 'function') {
            window.exitMultiplayerToHangar();
          }
        }
        if (!MP_STATE.mvpCutsceneActive) renderMpOverlay();
        break;

      case 'room:countdown':
        if (MP_STATE.room) {
          MP_STATE.room.status = 'COUNTDOWN';
          MP_STATE.room.countdownT = msg.countdownT;
          renderMpOverlay();
        }
        break;

      case 'match:start':
        launchMultiplayerWorld(msg);
        break;

      case 'world:snapshot': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        W.mpMatch = msg.match || W.mpMatch;
        if (W.mpMatch && W.mpMatch.conquest) W.mpConquest = W.mpMatch.conquest;
        W.mpPeerList = msg.peers || [];
        if (W.mpMode === 'CAPITAL_CONQUEST' && W.mpMatch && W.mpMatch.conquest) {
          syncCapitalConquestDefenses(W, W.mpMatch.conquest);
        }
        const now = performance.now();
        const seenRemoteIds = new Set();
        for (const p of (msg.peers || [])) {
          if (p.id === MP_STATE.peerId) {
            W.mpRespawnT = p.respawnT || 0;
            W.mpCanRespawn = (p.respawnT == null ? true : p.respawnT >= 0);
            W.mpHoldRespawn = !!p.holdRespawn;
            MP_STATE.respawnHold = !!p.holdRespawn;
            W.mpScore = p.score || 0;
            W.mpCapPts = p.capPts || 0;
            W.mpBaseDmg = p.baseDmg || 0;
            W.mpKills = p.kills || 0;
            W.mpDeaths = p.deaths || 0;
            W.mpA2aStreak = p.a2aStreak || 0;
            W.mpNukeReady = !!p.nukeReady;
            if (p.sabInfo && W.player) W.player.sabInfo = p.sabInfo;   // 폭파조 핵 장치 상태 (서버 권위)
            // 서버 권위 ASM 소비(재보급 전까지) · DFM 봉쇄 점령 회차
            W.mpAsmSpent = !!p.asmSpent;
            if (p.asmLockedOutEpoch != null) W.mpAsmLockedOutEpoch = p.asmLockedOutEpoch;
            if (p.squadId) W.mpSquadId = p.squadId;
            if (p.squadName) W.mpSquadName = p.squadName;
            if (p.isSquadLeader != null) W.mpIsSquadLeader = !!p.isSquadLeader;
            MP_STATE.a2aStreak = W.mpA2aStreak;
            MP_STATE.nukeReady = W.mpNukeReady;
            if (p.pendingAircraft) MP_STATE.pendingRespawnAc = p.pendingAircraft;
            if (p.pendingPresetIdx != null) MP_STATE.pendingRespawnPresetIdx = p.pendingPresetIdx;
            if (W.player && p.alive && typeof p.hp === 'number') {
              W.player.hp = Math.min(W.player.hpMax, p.hp);
            }
            if (MP_STATE.respawnOpen) {
              // Lightweight partial DOM update preserves search input focus, pylon editor state, and scroll position
              const c = W.mpMatch && W.mpMatch.conquest;
              const myBase = c && c.bases && c.bases[W.mpTeam || 'BLUE'];
              const mySlots = c && c.slots && c.slots[W.mpTeam || 'BLUE'];
              const cSig = c
                ? `${myBase && myBase.pct <= 20 ? 1 : 0}_${myBase && myBase.pct <= 5 ? 1 : 0}_${mySlots && mySlots.bomberPeerId || ''}_${mySlots && mySlots.lindwurmPeerId || ''}_${MP_STATE.nukeReady ? 1 : 0}`
                : '';
              if (cSig !== MP_STATE._lastConquestSnapSig && !(MP_STATE.pylonEditor && MP_STATE.pylonEditor.open)) {
                MP_STATE._lastConquestSnapSig = cSig;
                renderRespawnOverlay();
              } else {
                updateRespawnCountdownDom();
              }
            }
            continue;
          }
          if (p.hidden) continue;   // 은신 중인 적 폭파조: 위치 없음 → 아래 정리 루프가 엔티티를 제거함
          seenRemoteIds.add(p.id);
          MP_STATE.remoteSnapshots.set(p.id, {
            pos: p.pos,
            vel: p.vel,
            fwd: p.fwd,
            up: p.up || [0, 1, 0],
            spd: p.spd || 240,
            ab: !!p.ab,
            hp: p.hp,
            hpMax: p.hpMax,
            alive: !!p.alive,
            rg: p.rg || null,
            lockTargetId: p.lockTargetId || null,
            ewMode: p.ewMode || 'ESM',
            chaffSeq: p.chaffSeq || 0,
            dfmCounter: p.dfmCounter || null,
            turretYaw: p.turretYaw != null ? p.turretYaw : null,
            turretPitch: p.turretPitch != null ? p.turretPitch : null,
            ammoIdx: p.ammoIdx || 0,
            branch: p.branch || 'AIR',
            surfaceClass: p.surfaceClass || null,
            rxT: now,
          });
          let rec = W.mpPeers && W.mpPeers.get(p.id);
          if (!rec && W.mpPeers) {
            const isHostile = (W.mpMode === 'FFA') || (p.team !== W.mpTeam);
            const ent = isHostile ? makeRemoteEscortEntity(p) : makeRemoteWingmanEntity(p, W.wingmen.length);
            if (isHostile) W.escorts.push(ent); else W.wingmen.push(ent);
            rec = { ent, hostile: isHostile, data: p };
            W.mpPeers.set(p.id, rec);
          }
          if (rec && rec.ent) {
            rec.ent.hp = p.hp;
            rec.ent.hpMax = p.hpMax;
            rec.ent.alive = !!p.alive;
            rec.ent.ab = !!p.ab;
            rec.ent.radarOn = p.radarOn !== false;   // 레이더를 끈 원격 기체는 RWR · 수동 탐지에 잡히지 않는다
            if (rec.hostile && p.alive && p.lasingTargetId && p.lasingTargetId === MP_STATE.peerId && typeof receiveLaserWarning === 'function') receiveLaserWarning(W, p.pos);
            if (rec.ent.rad) rec.ent.rad.state = rec.ent.radarOn ? 'SEARCH' : 'NONE';
            rec.ent.rg = p.rg || null;
            rec.ent.asmActive = !!p.asmActive;
            rec.ent.asmGates = p.asmGates || 0;
            rec.ent.ewJamming = !!p.ewJamming;
            rec.ent.ewMode = p.ewMode || 'ESM';
            rec.ent.cloaked = !!p.camo && !!p.alive;   // 원격 광학 위장: cloakVisibility 거리 구간 규칙으로 렌더링·레이더 트랙·AI 탐지를 가린다
            rec.ent.ravenCoreDetached = !!p.ravenCoreDetached;
            rec.ent.dfmTargetId = p.dfmTargetId || null;
            if (p.branch === 'SURFACE') {
              rec.ent.isSurface = true;
              if (p.turretYaw != null) rec.ent.turretYaw = p.turretYaw;
              if (p.turretPitch != null) rec.ent.turretPitch = p.turretPitch;
            }
            if (!rec.ent.isSurface && p.aircraft && rec.ent.acKey !== p.aircraft && typeof AIRCRAFT !== 'undefined' && AIRCRAFT[p.aircraft]) {
              rec.ent.ac = AIRCRAFT[p.aircraft];
              rec.ent.acKey = p.aircraft;
              rec.ent.model = p.aircraft;
              rec.ent.callsign = `${p.callsign} [${AIRCRAFT[p.aircraft].name.split(' ')[0]}]`;
              rec.ent.name = rec.ent.callsign;
            }
          }
        }
        if (W.mpPeers) {
          for (const [oldPeerId, rec] of Array.from(W.mpPeers.entries())) {
            if (seenRemoteIds.has(oldPeerId)) continue;
            if (rec && rec.ent) {
              rec.ent.alive = false;
              if (W.player && W.player.radar && W.player.radar.tgt === rec.ent.id) {
                W.player.radar.tgt = null;
              }
              const arr = rec.hostile ? W.escorts : W.wingmen;
              if (Array.isArray(arr)) {
                const idx = arr.indexOf(rec.ent);
                if (idx >= 0) arr.splice(idx, 1);
              }
            }
            W.mpPeers.delete(oldPeerId);
            MP_STATE.remoteSnapshots.delete(oldPeerId);
          }
        }
        break;
      }

      case 'weapon:fire': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer || msg.shooterId === MP_STATE.peerId) return;
        const rec = W.mpPeers && W.mpPeers.get(msg.shooterId);
        const shooter = rec ? rec.ent : null;
        if (!shooter || !shooter.alive) return;

        if (msg.kind === 'missile' && typeof launch === 'function' && typeof WPN !== 'undefined' && WPN[msg.wpnKey]) {
          let tgt = null;
          if (msg.targetPeerId === MP_STATE.peerId) {
            tgt = W.player;
          } else if (msg.targetPeerId && W.mpPeers.has(msg.targetPeerId)) {
            tgt = W.mpPeers.get(msg.targetPeerId).ent;
          }
          if (tgt && tgt.alive) {
            const m = launch(W, shooter, msg.wpnKey, tgt);
            if (m) {
              m._fromRemote = true;
              if (msg.passive) m.psv = true;
              if (m.w && m.w.hpmAttachR && typeof hpmArmFireAndForget === 'function') hpmArmFireAndForget(m, tgt);   // XFA-33A HPM: 발사 후 망각
              if (Array.isArray(msg.origin)) m.pos = msg.origin.slice();
              if (Array.isArray(msg.vel)) m.vel = msg.vel.slice();
            }
          }
        } else if (msg.kind === 'railgun' && typeof emitRailgunFx === 'function') {
          const p0 = Array.isArray(msg.origin) ? msg.origin.slice() : shooter.pos.slice();
          const dir = Array.isArray(msg.dir) ? V.norm(msg.dir) : shooter.f.slice();
          const p1 = Array.isArray(msg.p1) ? msg.p1.slice() : V.madd(p0, dir, 46000);
          const isCordium = msg.wpnKey === 'pwmk1' || !!msg.cordiumTrail;
          const palette = isCordium ? 'cordium_orange' : (msg.wpnKey === 'cfa44' ? 'cfa_gold' : 'eml_cyan');
          emitRailgunFx(W, {
            p0, p1,
            scale: msg.isFinisher ? 1.38 : (isCordium ? 1.45 : 1.05),
            palette,
            dur: isCordium ? 8.0 : (msg.isFinisher ? 2.1 : 1.6),
            owner: shooter,
            cordiumTrail: isCordium,
            trailRadius: isCordium ? 220 : 0,
          });
          if (isCordium && Array.isArray(W.cordiumTrails)) {
            W.cordiumTrails.push({
              p0, p1, dir, len: V.dist(p0, p1),
              owner: shooter, side: shooter.side,
              name: '코디움 RG', radius: 220, dps: 22,
              t: 0, dur: 8.0,
            });
          }
        } else if (msg.kind === 'cm' && typeof dropCM === 'function') {
          dropCM(W, shooter, 2);
        } else if (msg.kind === 'sdb' || msg.kind === 'bomb') {
          const pos0 = Array.isArray(msg.origin) ? msg.origin.slice() : shooter.pos.slice();
          const vel0 = Array.isArray(msg.vel) ? msg.vel.slice() : shooter.vel.slice();
          const tgt0 = Array.isArray(msg.target) ? msg.target.slice() : null;
          const bId = msg.bombId || msg.eventId || null;
          if (msg.kind === 'sdb') {
            if (!W.sdbs) W.sdbs = [];
            const sMap = {
              b61_13: typeof B61_13 !== 'undefined' ? B61_13 : null,
              gbu27: typeof GBU27 !== 'undefined' ? GBU27 : null,
              gbu31: typeof GBU31 !== 'undefined' ? GBU31 : null,
              gbu32: typeof GBU32 !== 'undefined' ? GBU32 : null,
              aasm: typeof AASM !== 'undefined' ? AASM : null,
              umpk500: typeof UMPK500 !== 'undefined' ? UMPK500 : null,
              umpk1500: typeof UMPK1500 !== 'undefined' ? UMPK1500 : null,
              ls6: typeof LS6 !== 'undefined' ? LS6 : null,
              kggb: typeof KGGB !== 'undefined' ? KGGB : null,
              jsow: typeof JSOW !== 'undefined' ? JSOW : null,
              spear3: typeof SPEAR3 !== 'undefined' ? SPEAR3 : null,
            };
            const S = sMap[msg.wpnKey] || (typeof SDB !== 'undefined' ? SDB : { name: msg.wpnKey || 'SDB', hp: 65, hitRadius: 3.5 });
            W.sdbs.push({
              id: Date.now() + Math.random(),
              mpBombId: bId,
              _fromRemote: true,
              type: msg.wpnKey || 'sdb',
              name: S.name || msg.wpnKey || '유도폭탄',
              spec: S,
              owner: shooter,
              isNuke: !!msg.isNuke || msg.wpnKey === 'b61_13',
              isGuidedBomb: true,
              hp: S.hp || 65,
              hpMax: S.hp || 65,
              radius: msg.isNuke ? 5.2 : 3.5,
              hitRadius: S.hitRadius || 3.5,
              pos: pos0,
              vel: vel0,
              target: tgt0 || [pos0[0], 0, pos0[2]],
              wingsOpen: true,
              phase: 'GLIDE',
              t: 0,
              alive: true,
              trail: [],
            });
          } else {
            if (!W.bombs) W.bombs = [];
            const validBombKey = (typeof BOMB !== 'undefined' && msg.wpnKey && BOMB[msg.wpnKey]) ? msg.wpnKey : 'gbu31';
            const Bspec = (typeof BOMB !== 'undefined' && BOMB[validBombKey]) ? BOMB[validBombKey] : null;
            W.bombs.push({
              id: Date.now() + Math.random(),
              mpBombId: bId,
              _fromRemote: true,
              type: validBombKey,
              name: (Bspec && Bspec.name) || msg.wpnKey || '유도폭탄',
              owner: shooter,
              isNuke: !!msg.isNuke || msg.wpnKey === 'b61',
              isGuidedBomb: true,
              hp: 65,
              hpMax: 65,
              hitRadius: 3.5,
              pos: pos0,
              vel: vel0,
              target: tgt0,
              t: 0,
              alive: true,
              trail: [],
            });
          }
        }
        break;
      }

      case 'weapon:intercepted': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer || !msg.bombId) return;
        const pools = [W.sdbs, W.bombs];
        for (const pool of pools) {
          for (const b of (pool || [])) {
            if (b && b.alive && b.mpBombId === msg.bombId) {
              b.alive = false;
              if (W.fx) W.fx.push({ type: 'boom', pos: b.pos.slice(), t: 0, big: !!msg.isNuke });
              if (typeof window.msg === 'function') {
                window.msg(W, msg.isNuke
                  ? `☢ [SDI] ${msg.interceptorCallsign || '방공망'}이(가) 낙하 중인 핵폭탄(${msg.weaponName || 'B61'})을 공중 요격했습니다!`
                  : `🛡 ${msg.interceptorCallsign || '방공망'}이(가) 유도폭탄(${msg.weaponName || '유도폭탄'})을 요격했습니다!`, 3.2);
              }
            }
          }
        }
        break;
      }

      case 'hit:confirmed': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.shooterId === MP_STATE.peerId) {
          W.hitSeq = (W.hitSeq || 0) + 1;
          W.hitInfo = { t: W.t, kill: !msg.ravenDetached && msg.hpLeft <= 0, crit: !!msg.ravenDetached || msg.dmg >= 120 };
        }
        if (msg.victimId === MP_STATE.peerId && W.player && W.player.alive) {
          if (msg.ravenDetached && typeof triggerRavenCoreDetach === 'function') {
            W._mpFromServerRavenDetach = true;
            try {
              if (!W.player.ravenCoreDetached) triggerRavenCoreDetach(W, W.player, msg.weapon || 'HOSTILE');
              W.player.hp = Math.max(1, msg.hpLeft || W.player.hp);
            } finally {
              W._mpFromServerRavenDetach = false;
            }
          } else if (typeof hurt === 'function') {
            hurt(W, W.player, msg.dmg || 0, msg.weapon || 'HOSTILE', { fromServer: true, serverHpLeft: msg.hpLeft });
          } else {
            W.flash = 0.35;
            W.player.hp = Math.max(0, msg.hpLeft);
          }
          // XFA-33A HPM: 피격자 쪽 경고 없음 [확정] — 낮은 피해가 계속 들어오는 것만으로 추정해야 하므로 'HIT BY' 알림을 띄우지 않는다
          const silentHpm = typeof isHpmLabel === 'function' && isHpmLabel(msg.weapon);
          if (typeof call === 'function' && !msg.ravenDetached && !silentHpm) {
            const srcTag = msg.shooterIsAi && msg.shooterCallsign ? `${msg.shooterCallsign} ` : '';
            call(W, `HIT BY ${srcTag}${msg.weapon || 'HOSTILE'} (-${msg.dmg})`, '#ff4444');
          }
        } else if (W.mpPeers && W.mpPeers.has(msg.victimId)) {
          const rec = W.mpPeers.get(msg.victimId);
          if (rec && rec.ent) {
            rec.ent.hp = Math.max(0, msg.hpLeft);
            if (msg.ravenDetached) rec.ent.ravenCoreDetached = true;
            if (W.fx) W.fx.push({ type: 'boom', pos: rec.ent.pos.slice(), t: 0, big: !!msg.ravenDetached || msg.hpLeft <= 0 });
          }
        }
        break;
      }

      case 'raven:detached': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.peerId === MP_STATE.peerId && W.player && W.player.alive) {
          W._mpFromServerRavenDetach = true;
          try {
            if (!W.player.ravenCoreDetached && typeof triggerRavenCoreDetach === 'function') {
              triggerRavenCoreDetach(W, W.player, msg.reason || '전투 피해');
            }
            if (msg.hp != null) W.player.hp = Math.max(1, msg.hp);
          } finally {
            W._mpFromServerRavenDetach = false;
          }
        } else if (W.mpPeers && W.mpPeers.has(msg.peerId)) {
          const rec = W.mpPeers.get(msg.peerId);
          if (rec && rec.ent) {
            rec.ent.ravenCoreDetached = true;
            if (msg.hp != null) rec.ent.hp = Math.max(1, msg.hp);
            if (W.fx && rec.ent.pos) {
              W.fx.push({ type: 'boom', pos: rec.ent.pos.slice(), t: 0, big: true });
            }
          }
          if (typeof call === 'function') {
            call(W, `${msg.callsign || 'ADF-11F'} — RAW-F JETTISONED! CORE ESCAPE`, '#38f2ff');
          }
        }
        break;
      }

      case 'raven:redocked': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.peerId === MP_STATE.peerId && W.player) {
          W.player.ravenCoreDetached = false;
          if (msg.hp != null) W.player.hp = msg.hp;
        } else if (W.mpPeers && W.mpPeers.has(msg.peerId)) {
          const rec = W.mpPeers.get(msg.peerId);
          if (rec && rec.ent) {
            rec.ent.ravenCoreDetached = false;
            if (msg.hp != null) rec.ent.hp = msg.hp;
          }
        }
        break;
      }

      case 'recon:marked': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.byTeam && W.mpTeam && msg.byTeam !== W.mpTeam) return;
        const dur = msg.durationSec || 25;
        const mul = msg.dmgMul || (msg.targetKind === 'base' ? 1.5 : 2.0);
        if (msg.targetKind === 'peer' && W.mpPeers && W.mpPeers.has(msg.targetId)) {
          const rec = W.mpPeers.get(msg.targetId);
          if (rec && rec.ent) {
            rec.ent.reconMarkedUntil = W.t + dur;
            rec.ent.reconDmgMul = mul;
          }
        } else {
          for (const g of [...(W.ground || []), ...(W.escorts || [])]) {
            if (!g) continue;
            const gid = String(g.mpBaseTeam || g.mpEscortId || g.mpDefenseId || g.id || '');
            if (gid && gid === String(msg.targetId)) {
              g.reconMarkedUntil = W.t + dur;
              g.reconDmgMul = mul;
            }
          }
        }
        if (typeof call === 'function') {
          call(W, `🛰 RECON MARKED: ${msg.targetName || 'TARGET'} (DMG ×${mul.toFixed(1)})`, '#55ffff');
        }
        break;
      }

      case 'conquest:base_blocked': {
        const W = getActiveWorld();
        if (W && W.isMultiplayer) {
          const isNavalBlk = msg.reason === 'ESCORTS_REQUIRED';
          if (typeof call === 'function') {
            call(W, isNavalBlk
              ? `CARRIER SHIELDED — SINK ESCORT DDGs FIRST (${msg.aliveEscorts || 1} LEFT)`
              : 'TARGET PROTECTED — CAPTURE RADAR SITE FIRST', '#ffaa44');
          }
          if (typeof window.msg === 'function') {
            window.msg(W, msg.message || (isNavalBlk
              ? '적 호위구축함을 모두 격침해야 기함 항공모함을 타격할 수 있습니다!'
              : '중앙 레이더 사이트를 점령해야 적 본진을 공격할 수 있습니다!'), 2.8);
          }
        }
        break;
      }

      case 'conquest:escort_damaged': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.match) W.mpMatch = msg.match;
        if (W.mpMatch && W.mpMatch.conquest) syncCapitalConquestDefenses(W, W.mpMatch.conquest);
        if (msg.shooterId === MP_STATE.peerId) {
          W.hitSeq = (W.hitSeq || 0) + 1;
          W.hitInfo = { t: W.t, kill: !!msg.destroyed, crit: !!msg.destroyed };
          if (typeof call === 'function') {
            call(W, msg.destroyed
              ? `ESCORT DDG SUNK! (+120 PT · REINFORCE ${Math.round(msg.reinforceT || 60)}s)`
              : `ESCORT HIT -${msg.dmg || 0} (HP ${msg.hpLeft})`, msg.destroyed ? '#7dff8a' : '#55d8ff');
          }
        }
        break;
      }

      case 'conquest:defense_damaged': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.match) W.mpMatch = msg.match;
        if (W.mpMatch && W.mpMatch.conquest) syncCapitalConquestDefenses(W, W.mpMatch.conquest);
        if (msg.shooterId === MP_STATE.peerId) {
          W.hitSeq = (W.hitSeq || 0) + 1;
          W.hitInfo = { t: W.t, kill: !!msg.destroyed, crit: !!msg.destroyed };
          if (msg.destroyed && typeof call === 'function') {
            call(W, 'RADAR SITE DEFENSE DESTROYED (+75 PT)', '#7dff8a');
          }
        }
        break;
      }

      case 'conquest:runway_updated': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.match) W.mpMatch = msg.match;
        if (W.mpMatch && W.mpMatch.conquest) syncCapitalConquestDefenses(W, W.mpMatch.conquest);
        if (msg.shooterId === MP_STATE.peerId) {
          W.hitSeq = (W.hitSeq || 0) + 1;
          W.hitInfo = { t: W.t, kill: !!msg.justDisabled, crit: !!msg.justDisabled };
          if (typeof call === 'function') {
            if (msg.justDisabled) {
              call(W, `💥 ${msg.team} 활주로 파괴! (4분 기능 정지 +250 PT)`, '#ffea55');
            } else if (msg.dmg > 0 && msg.runway) {
              const pct = Math.round((msg.runway.hp / Math.max(1, msg.runway.hpMax)) * 100);
              call(W, `RUNWAY HIT -${msg.dmg} (${pct}%)`, '#7dff8a');
            }
          }
        } else if (msg.team === W.mpTeam && msg.dmg > 0 && !msg.justDisabled && typeof call === 'function' && msg.runway) {
          const pct = Math.round((msg.runway.hp / Math.max(1, msg.runway.hpMax)) * 100);
          call(W, `⚠ 아군 활주로 피격! 잔여 내구도 ${pct}%`, '#ff6677');
        }
        break;
      }

      case 'conquest:support_updated':
      case 'conquest:laser_updated': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.match) W.mpMatch = msg.match;
        break;
      }

      case 'awacs:ping': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.team && msg.team !== W.mpTeam) break;
        if (!Array.isArray(W.mpTacticalPings)) W.mpTacticalPings = [];
        const pingObj = msg.ping || msg;
        const idx = W.mpTacticalPings.findIndex((p) => p.kind === pingObj.kind);
        if (idx >= 0) W.mpTacticalPings[idx] = pingObj;
        else W.mpTacticalPings.push(pingObj);
        if (W.mpTacticalPings.length > 4) W.mpTacticalPings.shift();
        if (typeof beep === 'function') beep(920, 0.06, 0.04);
        if (typeof call === 'function') call(W, `📡 AWACS 전술 핑 [${pingObj.label || pingObj.kind}]`, '#58e8ff');
        if (typeof window.msg === 'function') window.msg(W, `📡 AWACS 전술 핑 [${pingObj.label || pingObj.kind}] 지정 — 해당 역할군 AI 편대 즉시 출동!`, 3.4);
        break;
      }

      case 'cmd:chat': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.team && msg.team !== W.mpTeam) break;
        if (!Array.isArray(W.mpCmdChatLog)) W.mpCmdChatLog = [];
        W.mpCmdChatLog.push({
          id: msg.id || String(Date.now()),
          senderRole: msg.senderRole || 'COMMAND',
          senderCallsign: msg.senderCallsign || 'CMD',
          scope: msg.scope || 'TEAM',
          squadId: msg.squadId || null,
          squadName: msg.squadName || '전체 아군',
          text: msg.text || '',
          intent: msg.intent || 'GENERAL',
          ts: Date.now(),
        });
        if (W.mpCmdChatLog.length > 18) W.mpCmdChatLog.shift();
        if (!W.mpSquadDirectives) W.mpSquadDirectives = {};
        const dirKey = msg.scope === 'SQUAD' && msg.squadId ? msg.squadId : 'ALL';
        if (msg.intent && msg.intent !== 'GENERAL') {
          W.mpSquadDirectives[dirKey] = {
            intent: msg.intent,
            text: msg.text || '',
            from: msg.senderCallsign || 'CMD',
            expiresAt: Date.now() + 45000,
          };
        }
        if (typeof beep === 'function') beep(840, 0.05, 0.035);
        const prefix = msg.senderRole === 'AWACS'
          ? (msg.scope === 'SQUAD' ? `[AWACS → ${msg.squadName || msg.squadId}]` : '[AWACS → 전체 아군]')
          : `[편대장 ${msg.senderCallsign} → ${msg.squadName || '내 편대'}]`;
        if (typeof call === 'function') call(W, `💬 ${prefix} ${msg.text}`, msg.senderRole === 'AWACS' ? '#58e8ff' : '#7dff8a');
        break;
      }

      case 'conquest:tanker_down': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.match) W.mpMatch = msg.match;
        if (W.mpMatch && W.mpMatch.conquest) syncCapitalConquestDefenses(W, W.mpMatch.conquest);
        if (msg.pos && W.fx) W.fx.push({ type: 'boom', pos: msg.pos.slice(), t: 2.4, big: true });
        if (msg.shooterId === MP_STATE.peerId) {
          W.hitSeq = (W.hitSeq || 0) + 1;
          W.hitInfo = { t: W.t, kill: true, crit: true };
        }
        const isEnemyDown = msg.targetTeam !== W.mpTeam;
        if (typeof call === 'function') {
          call(W, `💥 ${msg.targetTeam} 공중급유기 격추! (${msg.respawnSec || 150}초 공중급유 마비${isEnemyDown ? ' · +400 PT' : ''})`, isEnemyDown ? '#ffea55' : '#ff4b5c');
        }
        if (typeof window.msg === 'function') {
          window.msg(W, `💥 ${msg.shooterCallsign || '전투기'}가 ${msg.targetTeam} 공중급유기를 격추했습니다! (${msg.respawnSec || 150}초 급유 중단 및 활주로 복구 지연)`, 4.5);
        }
        break;
      }

      case 'conquest:event_updated': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.match) W.mpMatch = msg.match;
        if (W.mpMatch && W.mpMatch.conquest) syncCapitalConquestDefenses(W, W.mpMatch.conquest);
        if (msg.shooterId === MP_STATE.peerId) {
          W.hitSeq = (W.hitSeq || 0) + 1;
          W.hitInfo = { t: W.t, kill: !!msg.destroyed, crit: !!msg.completed };
          if (msg.completed && typeof call === 'function') {
            call(W, `🏆 돌발 전장 이벤트 완료! +${msg.rewardPts || 400} PT`, '#ffea55');
          } else if (msg.destroyed && typeof call === 'function') {
            call(W, `🎯 이벤트 목표 격파! (+120 PT)`, '#7dff8a');
          }
        }
        break;
      }

      case 'conquest:base_damaged': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.match) W.mpMatch = msg.match;
        if (W.mpMatch && W.mpMatch.conquest) syncCapitalConquestDefenses(W, W.mpMatch.conquest);
        const safeHpLeft = Number.isFinite(msg.hpLeft) ? msg.hpLeft : 0;
        const safeHpMax = Number.isFinite(msg.hpMax) && msg.hpMax > 0 ? msg.hpMax : 12000;
        const pctLeft = Math.max(0, (safeHpLeft / safeHpMax) * 100).toFixed(1);
        const isNaval = !!(W.mpMatch && W.mpMatch.conquest && W.mpMatch.conquest.isNaval);
        if (msg.shooterId === MP_STATE.peerId) {
          W.hitSeq = (W.hitSeq || 0) + 1;
          W.hitInfo = { t: W.t, kill: msg.hpLeft <= 0, crit: msg.isNukeStrike || msg.asmBonus || msg.dmg >= 400 };
          if (typeof call === 'function') {
            const baseTag = isNaval ? 'CARRIER HIT' : 'BASE HIT';
            const asmPct = msg.asmBonus ? (15 + Math.max(0, (msg.asmGates || 1) - 1) * 10) : 0;
            const tag = msg.isNukeStrike
              ? '☢ TACTICAL NUKE DIRECT HIT'
              : msg.asmBonus
                ? `⚡ ASM ${baseTag} (GATE x${msg.asmGates || 1} · +${asmPct}%)`
                : (msg.role === 'FIGHTER' ? `${baseTag} (FIGHTER 80%)` : baseTag);
            call(W, `${tag} -${msg.dmg} (${pctLeft}%)`, msg.isNukeStrike ? '#ff9e44' : (msg.asmBonus ? '#ffea55' : '#7dff8a'));
          }
        } else if (msg.targetTeam === W.mpTeam && typeof call === 'function') {
          call(W, `⚠ 아군 ${isNaval ? '기함 항공모함' : '본진'} 피격! 잔여 내구도 ${pctLeft}%`, '#ff5566');
        }
        if (msg.isNukeStrike && typeof window.msg === 'function') {
          window.msg(W, `☢ ${msg.shooterCallsign}의 F-35C NUKE 전술핵이 ${msg.targetTeam} ${isNaval ? '기함 항공모함' : '본진'}에 직격! (-${msg.dmg})`, 5.0);
        } else if (msg.isDeviceStrike) {
          W.camShake = Math.max(W.camShake || 0, 1.2); W.camShakeT = 0.8; W.camShakeDur = 0.8;
          W.flash = Math.max(W.flash || 0, 1.0);
          if (typeof window.msg === 'function') window.msg(W, `☢ ${msg.shooterCallsign}의 핵 장치 기폭! ${msg.targetTeam} 본진 최대 HP 50% 소실 (-${msg.dmg})`, 5.0);
        }
        break;
      }

      case 'dfm:countered': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.pursuerId && msg.pursuerId === MP_STATE.peerId) {
          // Our DFM target executed a Counter Maneuver — break our DFM and glance back at the overshot enemy!
          if (W.mpDfmState) {
            W.mpDfmState.active = false;
            W.mpDfmState.tgt = null;
            W.mpDfmState.redLock = false;
            W.mpDfmState.circleProg = 0;
          }
          W.mpDfmCountered = {
            t: 1.6,
            dur: 1.6,
            defenderId: msg.defenderId || null,
            callsign: msg.defenderCallsign || 'BANDIT',
            maneuverName: msg.maneuverName || 'COUNTER MANEUVER',
          };
          W.camShake = Math.max(W.camShake || 0, 0.9);
          W.camShakeT = 0.30; W.camShakeDur = 0.30;
          if (typeof beep === 'function') beep(420, 0.14, 0.045);
          if (typeof call === 'function') {
            call(W, `⚠ 적기 카운터 [${msg.maneuverName}]! 오버슈트 — 후방 주의!`, '#ff4455');
          }
        }
        break;
      }

      case 'dfm:asm_broken': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.targetId && msg.targetId === MP_STATE.peerId) {
          // Enemy engaged DFM on us during ASM: 진행 중 런 소멸 + 같은 점령 회차(captureEpoch) 동안 ASM 봉쇄 (서버 권위)
          W.mpAsmLockedOutEpoch = Number.isFinite(msg.epoch) ? msg.epoch : (Number.isFinite(msg.turnKey) ? msg.turnKey : 0);
          if (W.mpAsmRun && typeof ASM_ROUTES_LIB !== 'undefined') W.mpAsmRun = ASM_ROUTES_LIB.newRun();
          if (W.mpAsmState) {
            W.mpAsmState.active = false;
            W.mpAsmState.gatesPassed = 0;
            W.mpAsmState.passedMask = 0;
            W.mpAsmState.boostFloorSpd = 0;
            W.mpAsmState.boostKt = 0;
            W.mpAsmState.boostConsumed = true;
            W.mpAsmState.lockedOut = true;
          }
          W.camShake = Math.max(W.camShake || 0, 1.1);
          W.camShakeT = 0.35; W.camShakeDur = 0.35;
          if (typeof beep === 'function') beep(360, 0.16, 0.05);
          if (typeof call === 'function') {
            call(W, `🚫 ${msg.attackerCallsign || '적기'} DFM 피격! ASM 돌파 소멸 · 이번 점령 회차 동안 ASM 사용 불가!`, '#ff4455');
          }
        } else if (msg.attackerId && msg.attackerId === MP_STATE.peerId) {
          if (typeof beep === 'function') beep(1180, 0.12, 0.05);
          if (typeof call === 'function') {
            call(W, `⚡ ASM 강제 차단! ${msg.targetCallsign || '적기'} 돌파 소멸 · 이번 점령 회차 동안 ASM 봉쇄!`, '#7dff8a');
          }
        }
        break;
      }

      case 'saboteur:result': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (typeof beep === 'function') beep(msg.ok ? 1040 : 330, 0.09, 0.04);
        if (typeof call === 'function') call(W, `${msg.ok ? '☢ 폭파조' : '✖ 폭파조'} — ${msg.message || ''}`, msg.ok ? '#ffd24a' : '#ff8a66');
        break;
      }

      case 'conquest:asm_plan': {
        // 아군 JTAC가 지정한 ASM 루트 (팀 전용 메시지, 적에게는 IP·상태만 공개)
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.team && W.mpTeam && msg.team !== W.mpTeam) return;
        const prevId = W.mpAsmPlan ? W.mpAsmPlan.id : null;
        W.mpAsmPlan = (msg.plan && typeof msg.plan === 'object') ? Object.assign({}, msg.plan) : null;
        if (msg.reason === 'RESPAWN') W.mpAsmWindow = null;
        const nextId = W.mpAsmPlan ? W.mpAsmPlan.id : null;
        if (prevId !== nextId && typeof ASM_ROUTES_LIB !== 'undefined') W.mpAsmRun = ASM_ROUTES_LIB.newRun();
        break;
      }

      case 'conquest:jtac_result': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (!W.mpJtacUi) W.mpJtacUi = { open: false, ipIdx: 2, routeId: 3 };
        W.mpJtacUi.pending = false;
        W.mpJtacUi.lastResult = { ok: !!msg.ok, reason: msg.reason || '', text: msg.message || '', t: W.t };
        if (msg.ok && msg.plan) {
          W.mpAsmPlan = Object.assign({}, msg.plan);
          W.mpJtacUi.open = false;
        }
        if (typeof beep === 'function') beep(msg.ok ? 1040 : 330, 0.09, 0.04);
        if (typeof call === 'function') call(W, `${msg.ok ? '📡 JTAC 지정 완료' : '✖ JTAC 지정 거부'} — ${msg.message || msg.reason || ''}`, msg.ok ? '#7dff8a' : '#ff8a66');
        break;
      }

      case 'conquest:asm_progress': {
        // 서버 판정 결과: 런 종료(소비 여부)·재보급 해제
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.event === 'REARMED') {
          W.mpAsmSpent = false;
          W.mpAsmWindow = null;
          if (typeof call === 'function') call(W, '🛠 재보급 완료 — ASM 돌파 재사용 가능', '#54f0a0');
        } else if (msg.event === 'END') {
          // 런 종료 후 투하 무장 가산 창: 마지막 게이트 통과 40초 이내 + 적 본진 12km 이내 (서버가 명중 시 판정)
          if ((msg.windowLeftSec || 0) > 0 && (msg.gates || 0) > 0) {
            W.mpAsmWindow = { endT: W.t + msg.windowLeftSec, radiusM: msg.windowRadiusM || 12000, gates: msg.gates };
          }
          if (msg.consumed) {
            W.mpAsmSpent = true;
            if (typeof call === 'function') call(W, `ASM 소진 (서버 확인 게이트 ${msg.gates || 0}) — 재보급(활주로·FARP·기함) 후 다시 사용 가능`, '#ffd24a');
          }
        }
        break;
      }

      case 'conquest:alert': {
        const W = getActiveWorld();
        if (W && W.isMultiplayer) {
          if (W.mpMatch && W.mpMatch.conquest) syncCapitalConquestDefenses(W, W.mpMatch.conquest);
          // 스텔스 다목적기 Silent ASM: 정찰 마킹되지 않은 적 스텔스기의 ASM 진입은 적팀에게 경보·클로즈업 미발령
          if (msg.silent === true && msg.team && msg.team !== W.mpTeam) {
            break;
          }
          const col = msg.kind && msg.kind.includes('NUKE') ? '#ff9e44'
            : msg.kind === 'CARRIER_EXPOSED' || msg.kind === 'STRIKE_WINDOW_OPEN' || msg.kind === 'STRIKE_OPEN' || msg.kind === 'ASM_INTERCEPTED' ? '#7dff8a'
            : msg.kind && msg.kind.startsWith('ASM_PLAN_') ? (msg.team === W.mpTeam ? '#55d8ff' : '#ff8a66')
            : msg.kind === 'ESCORT_REINFORCED' ? '#55d8ff'
            : '#ffea55';
          if (typeof call === 'function') call(W, msg.text || 'CONQUEST ALERT', col);
          if (typeof window.msg === 'function') window.msg(W, msg.text || 'CONQUEST ALERT', 5.0);
          // Battlefield-wide alert closeup (enemy -> red TGT box, ally -> blue DEFEND box)
          if (msg.focusCloseup && msg.peerId && msg.peerId !== MP_STATE.peerId) {
            const isHostile = (W.mpMode === 'FFA') || (msg.team && msg.team !== W.mpTeam);
            W.mpFocusCam = {
              t: 2.3,
              dur: 2.3,
              peerId: msg.peerId,
              callsign: msg.callsign || 'BANDIT',
              aircraft: String(msg.aircraft || '').toUpperCase(),
              kind: msg.kind || 'ALERT',
              text: msg.text || '',
              isHostile,
              label: isHostile ? 'TGT' : 'DEFEND',
              col: isHostile ? '#ff3844' : '#38b6ff',
              pos: Array.isArray(msg.pos) ? msg.pos.slice() : null,
              fwd: Array.isArray(msg.fwd) ? msg.fwd.slice() : [0, 0, 1],
            };
            if (typeof beep === 'function') beep(isHostile ? 880 : 660, 0.14, 0.045);
          }
        }
        if (MP_STATE.respawnOpen) renderRespawnOverlay();
        break;
      }

      case 'player:respawn_aircraft_confirmed': {
        MP_STATE.pendingRespawnAc = msg.aircraft;
        if (msg.baseAircraft) MP_STATE.lockedBaseAc = msg.baseAircraft;
        if (msg.presetIdx != null) MP_STATE.pendingRespawnPresetIdx = msg.presetIdx;
        if (msg.match) {
          const W = getActiveWorld();
          if (W) W.mpMatch = msg.match;
        }
        renderRespawnOverlay();
        break;
      }

      case 'player:redeploy_hold_ack': {
        MP_STATE.respawnHold = !!msg.holdRespawn;
        const W = getActiveWorld();
        if (W) {
          W.mpHoldRespawn = MP_STATE.respawnHold;
          if (msg.respawnT != null) W.mpRespawnT = msg.respawnT;
        }
        updateRespawnCountdownDom();
        break;
      }

      case 'player:killed': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        W.mpMatch = msg.match || W.mpMatch;
        const line = `${msg.killerCallsign || 'TERRAIN'} ➔ ${msg.victimCallsign} [${msg.weapon || 'KILL'}]`;
        W.mpKillFeed = (W.mpKillFeed || []).concat([{ text: line, t: W.t, killerTeam: msg.killerTeam, victimTeam: msg.victimTeam }]).slice(-5);
        if (msg.victimId === MP_STATE.peerId) {
          W.player.alive = false;
          W.player.hp = 0;
          W.over = null; // Never fall into single-player Mission Failed / Hangar state
          const fallbackWait = W.mpMode === 'CAPITAL_CONQUEST' ? 20.0 : 5.0;
          W.mpRespawnT = msg.respawnT != null ? msg.respawnT : fallbackWait;
          W.mpCanRespawn = W.mpRespawnT >= 0;
          W.mpHoldRespawn = false;
          MP_STATE.respawnHold = false;
          MP_STATE.pylonEditor = null;
          if (msg.victimBaseAircraft) {
            MP_STATE.lockedBaseAc = msg.victimBaseAircraft;
            W.mpBaseAircraft = msg.victimBaseAircraft;
          }
          const isCq = W.mpMode === 'CAPITAL_CONQUEST';
          MP_STATE.pendingRespawnAc = isCq ? (MP_STATE.lockedBaseAc || W.mpBaseAircraft || null) : null;
          MP_STATE.pendingRespawnPresetIdx = (W.player && W.player.loadoutIdx != null) ? W.player.loadoutIdx : 0;
          MP_STATE.lastKillMeta = {
            killerCallsign: msg.killerCallsign || 'TERRAIN',
            killerTeam: msg.killerTeam || null,
            killerIsAi: !!msg.killerIsAi,
            weapon: msg.weapon || 'KILL',
          };
          if (W.fx) W.fx.push({ type: 'boom', pos: W.player.pos.slice(), t: 0, big: true });
          if (typeof call === 'function') {
            call(W, W.mpCanRespawn ? `SHOT DOWN — REDEPLOY IN ${W.mpRespawnT.toFixed(0)}s` : 'SHOT DOWN — NO TICKETS LEFT', '#ff3344');
          }
          // Open Unified Multiplayer Redeploy screen across ALL 5 modes
          MP_STATE.respawnOpen = true;
          renderRespawnOverlay();
        } else if (W.mpPeers && W.mpPeers.has(msg.victimId)) {
          const rec = W.mpPeers.get(msg.victimId);
          if (rec && rec.ent) {
            rec.ent.alive = false;
            rec.ent.hp = 0;
            if (W.fx) W.fx.push({ type: 'boom', pos: rec.ent.pos.slice(), t: 0, big: true });
          }
        }
        if (msg.killerId === MP_STATE.peerId) {
          W.kills = (W.kills || 0) + 1;
          const pts = (W.mpMode === 'CAPITAL_CONQUEST' && msg.isBotVictim) ? 80 : 100;
          if (typeof call === 'function') call(W, `SPLASH ${msg.victimCallsign}! (+${pts} PT)`, '#7dff8a');
          if (typeof window.mpRecordTelemetryEvent === 'function') {
            const wStr = String(msg.weapon || '');
            const recV = W.mpPeers && W.mpPeers.get(msg.victimId);
            const refP = (W.mpBaseAa && W.mpBaseAa.pos) ? W.mpBaseAa.pos : (W.player ? W.player.pos : null);
            const dKill = (recV && recV.ent && refP) ? V.dist(refP, recV.ent.pos) : 9999;
            if (wStr.includes('기지 방공')) {
              window.mpRecordTelemetryEvent('intercept', { method: 'SAM', distM: dKill, isNuke: false });
            } else if (/CIWS|Phalanx|Pantsir|H\/PJ-11/i.test(wStr)) {
              window.mpRecordTelemetryEvent('intercept', { method: 'CIWS', distM: dKill, isNuke: false });
            } else {
              window.mpRecordTelemetryEvent('targetKill', 1);
            }
          }
        }
        break;
      }

      case 'awacs:vote_state': {
        if (!MP_STATE.awacsLobby) MP_STATE.awacsLobby = { BLUE: { commanderId: null, awacsType: 'e737', tally: {} }, RED: { commanderId: null, awacsType: 'a100', tally: {} } };
        const st = MP_STATE.awacsLobby[msg.team || 'BLUE'] || (MP_STATE.awacsLobby[msg.team || 'BLUE'] = {});
        if (msg.commanderId !== undefined) st.commanderId = msg.commanderId;
        if (msg.awacsType) st.awacsType = msg.awacsType;
        if (msg.tally && Object.keys(msg.tally).length) st.tally = msg.tally;
        const myTeamL = (MP_STATE.room && MP_STATE.room.players && MP_STATE.room.players.find((p) => p.id === MP_STATE.peerId)?.team) || 'BLUE';
        if (msg.team === myTeamL) {
          MP_STATE.isAwacs = (st.commanderId === MP_STATE.peerId);
          if (st.awacsType) MP_STATE.awacsType = st.awacsType;
        }
        renderMpOverlay();
        break;
      }

      case 'awacs:role': {
        const W = getActiveWorld();
        if (msg.peerId === MP_STATE.peerId) {
          MP_STATE.isAwacs = !!msg.enabled;
          if (W) W.mpIsAwacs = !!msg.enabled;
        }
        if (W && typeof call === 'function') {
          call(W, `📡 ${msg.callsign || 'PILOT'} (${msg.team}) AWACS 지휘관 ${msg.enabled ? '취임' : '해제'}`, '#58e8ff');
        }
        break;
      }

      case 'host:world_sync': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        const isHost = !!(MP_STATE.room && MP_STATE.room.hostId === MP_STATE.peerId);
        if (isHost) return;
        // 호스트 권위 스냅샷 적용: AI 봇 · 공중급유기 · AWACS 위치/상태 정밀 동기화
        if (Array.isArray(msg.bots)) {
          for (const sb of msg.bots) {
            const bot = (W.escorts || []).find((e) => e.isMpBot && e.mpBotSlot === sb.slot && e.mpBotTeam === sb.team);
            if (bot && Array.isArray(sb.pos)) {
              bot.pos[0] += (sb.pos[0] - bot.pos[0]) * 0.45;
              bot.pos[1] += (sb.pos[1] - bot.pos[1]) * 0.45;
              bot.pos[2] += (sb.pos[2] - bot.pos[2]) * 0.45;
              if (Array.isArray(sb.vel)) bot.vel = sb.vel.slice();
              if (Array.isArray(sb.fwd)) bot.f = sb.fwd.slice();
              bot.hp = sb.hp != null ? sb.hp : bot.hp;
              bot.alive = !!sb.alive;
              bot.asmActive = !!sb.asmActive;
            }
          }
        }
        if (msg.tanker && W.mpTanker) {
          W.mpTanker.alive = !!msg.tanker.alive;
          W.mpTanker.respawnT = msg.tanker.respawnT || 0;
          if (Array.isArray(msg.tanker.pos)) W.mpTanker.pos = msg.tanker.pos.slice();
          if (Array.isArray(msg.tanker.fwd)) W.mpTanker.f = msg.tanker.fwd.slice();
        }
        if (msg.awacs && W.mpAwacs) {
          for (const side of ['BLUE', 'RED']) {
            const sa = msg.awacs[side];
            const la = W.mpAwacs[side];
            if (sa && la && !(side === W.mpTeam && W.mpIsAwacs)) {
              la.deployed = !!sa.deployed;
              la.alive = !!sa.alive;
              la.phase = sa.phase || la.phase;
              la.t = sa.t || 0;
              if (Array.isArray(sa.pos)) la.pos = sa.pos.slice();
              if (Array.isArray(sa.fwd)) la.f = sa.fwd.slice();
            }
          }
        }
        if (Array.isArray(msg.surfaceUnits) && Array.isArray(W.mpSurfaceUnits)) {
          for (const su of msg.surfaceUnits) {
            const lu = W.mpSurfaceUnits.find((u) => u && u.id === su.id);
            if (lu && Array.isArray(su.pos)) {
              lu.pos[0] += (su.pos[0] - lu.pos[0]) * 0.5;
              lu.pos[1] = su.pos[1];
              lu.pos[2] += (su.pos[2] - lu.pos[2]) * 0.5;
              if (su.heading != null) lu.heading = su.heading;
              if (su.turretYaw != null) lu.turretYaw = su.turretYaw;
              if (su.turretPitch != null) lu.turretPitch = su.turretPitch;
              if (su.hp != null) lu.hp = su.hp;
              lu.alive = !!su.alive;
            }
          }
        }
        if (Array.isArray(msg.infantrySquads)) {
          if (!Array.isArray(W.mpInfantrySquads)) W.mpInfantrySquads = [];
          for (const si of msg.infantrySquads) {
            let li = W.mpInfantrySquads.find((q) => q && q.id === si.id);
            if (!li && si.alive) {
              const rRole = si.role || si.kind || 'MANPADS';
              W.mpInfantrySquads.push({
                id: si.id,
                role: rRole,
                kind: rRole,
                team: si.team || 'BLUE',
                side: si.team === W.mpTeam ? 0 : 1,
                pos: Array.isArray(si.pos) ? si.pos.slice() : [0, 0, 0],
                hp: si.hp || 75,
                hpMax: si.hpMax || 75,
                alive: true,
                expiresT: (W.t || 0) + 150,
                fireCd: 1.5,
                ammo: 4,
                recoillessAmmo: 6,
                javelinAmmo: 3,
                rangeHeliM: 4600,
                rangeJetM: 3600,
                rangeRecoillessM: 950,
                rangeJavelinM: 2600,
              });
            } else if (li) {
              if (Array.isArray(si.pos)) li.pos = si.pos.slice();
              if (si.hp != null) li.hp = si.hp;
              li.alive = !!si.alive;
            }
          }
        }
        break;
      }

      case 'surface:infantry_deployed': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.peerId !== MP_STATE.peerId && Array.isArray(msg.squads)) {
          if (!Array.isArray(W.mpInfantrySquads)) W.mpInfantrySquads = [];
          for (const sq of msg.squads) {
            if (W.mpInfantrySquads.some((q) => q.id === sq.id)) continue;
            const gy = typeof terrainH === 'function' ? terrainH(sq.pos[0], sq.pos[2]) : 0;
            const rRole = sq.role || sq.kind || 'MANPADS';
            W.mpInfantrySquads.push({
              id: sq.id,
              role: rRole,
              kind: rRole,
              team: msg.team || 'BLUE',
              side: msg.team === W.mpTeam ? 0 : 1,
              pos: [sq.pos[0], gy + 1.2, sq.pos[2]],
              hp: sq.hp || 75,
              hpMax: sq.hpMax || 75,
              alive: true,
              expiresT: (W.t || 0) + 180,
              fireCd: 1.5,
              ammo: 4,
              recoillessAmmo: 6,
              javelinAmmo: 3,
              rangeHeliM: 4600,
              rangeJetM: 3600,
              rangeRecoillessM: 950,
              rangeJavelinM: 2600,
            });
          }
        }
        if (msg.team === W.mpTeam && typeof call === 'function') {
          call(W, `🪖 [${msg.callsign || 'APC'}] 보병 분대(MANPADS · 대전차반) 하차 완료!`, '#7dff8a');
        }
        break;
      }

      case 'surface:damaged': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer || !Array.isArray(W.mpSurfaceUnits)) return;
        const lu = W.mpSurfaceUnits.find((u) => u && u.id === msg.unitId);
        if (lu) {
          lu.hp = msg.hpLeft != null ? msg.hpLeft : (msg.hp != null ? msg.hp : lu.hp);
          lu.alive = msg.destroyed != null ? !msg.destroyed : (msg.alive !== false);
          if (!lu.alive && W.fx) {
            W.fx.push({ type: 'boom', pos: lu.pos.slice(), t: 0, dur: 1.8, r0: 4, r1: lu.isNaval ? 46 : 18 });
            if (typeof call === 'function') {
              call(W, `💥 ${lu.name || lu.surfaceClass} 격파! (${msg.attackerCallsign || 'ALLY'})`, lu.side === 1 ? '#ffd24a' : '#ff5555');
            }
          }
        }
        break;
      }

      case 'mp:ping': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (!W.mpPings) W.mpPings = [];
        W.mpPings.push({
          peerId: msg.peerId,
          callsign: msg.callsign || 'ALLY',
          role: msg.role || 'FIGHTER',
          kind: msg.kind || 'PING',
          text: msg.text || '지원 요청!',
          pos: Array.isArray(msg.pos) ? msg.pos.slice() : [0, 2000, 0],
          t: W.t + 10.0,
        });
        if (W.mpPings.length > 8) W.mpPings.shift();
        if (typeof call === 'function') call(W, `📻 [${msg.callsign}] ${msg.text}`, msg.kind === 'AWACS_WP' ? '#38f2ff' : '#ffd875');
        if (typeof beep === 'function') beep(msg.kind === 'AWACS_WP' ? 920 : 740, 0.06, 0.04);
        break;
      }

      case 'awacs:squad_order': {
        const W = getActiveWorld();
        if (W && W.isMultiplayer && msg.team === (W.mpTeam || 'BLUE')) {
          applyAwacsSquadOrderEvent(W, msg);
        }
        break;
      }

      case 'awacs:base_aa_fire': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer || msg.peerId === MP_STATE.peerId) break;
        const isFriendlyEv = msg.team === W.mpTeam;
        if (typeof call === 'function') {
          if (msg.kind === 'ABM') {
            call(W, `${isFriendlyEv ? '⚡ 아군' : '⚠ 적군'} 기지 ABM [${msg.wpnName}] 킨잘 요격 발사!`, isFriendlyEv ? '#00f0ff' : '#ff6b6b');
          } else if (!isFriendlyEv && msg.targetId === MP_STATE.peerId) {
            call(W, `⚠ 적 기지 특수 대공 [${msg.wpnName}] 락온 발사!`, '#ff5252');
          }
        }
        break;
      }

      case 'awacs:skill': {
        const W = getActiveWorld();
        if (W && W.isMultiplayer) applyAwacsSkillEvent(W, msg);
        break;
      }

      case 'player:respawn': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        W.mpMatch = msg.match || W.mpMatch;
        if (msg.peerId === MP_STATE.peerId) {
          MP_STATE.respawnOpen = false;
          MP_STATE.respawnHold = false;
          MP_STATE.pylonEditor = null;
          if (msg.baseAircraft) {
            MP_STATE.lockedBaseAc = msg.baseAircraft;
            W.mpBaseAircraft = msg.baseAircraft;
          }
          MP_STATE.pendingRespawnAc = null;
          MP_STATE.pendingRespawnPresetIdx = null;
          renderRespawnOverlay();
          const curAcKey = (W.player && W.player.ac && W.player.ac.key) || MP_STATE.selectedAc || 'f16';
          const curPresetIdx = (W.player && W.player.loadoutIdx != null) ? W.player.loadoutIdx : 0;
          const nextAcKey = msg.aircraft || curAcKey;
          const nextPresetIdx = msg.presetIdx != null ? msg.presetIdx : curPresetIdx;
          const nextCustom = msg.customLoadout || null;
          const hadCustom = !!(W.player && W.player.isCustomPylon);
          const customChanged = !!nextCustom !== hadCustom || !!nextCustom;
          const wasRavenDetached = !!(W.player && W.player.ravenCoreDetached);
          if (typeof makePlayer === 'function' && (curAcKey !== nextAcKey || curPresetIdx !== nextPresetIdx || customChanged || wasRavenDetached)) {
            const respawnMission = W.mpConquestIsNaval ? 3 : 5;
            const rebuilt = makePlayer(true, nextPresetIdx, nextAcKey, respawnMission, false, nextCustom);
            rebuilt.isCustomPylon = !!nextCustom;
            W.player = rebuilt;
            W.aircraft = nextAcKey;
            applyMpPresetLimit(W, W.player);
          }
          if (W.mpMode === 'CAPITAL_CONQUEST' && nextAcKey === (W.mpBaseAircraft || MP_STATE.lockedBaseAc)) {
            MP_STATE.pendingRespawnCustomLoadout = nextCustom;
          }
          const P = W.player;
          if (msg.branch === 'SURFACE' && typeof initSurfacePlayer === 'function') {
            const awMap = (MP_STATE.room && MP_STATE.room.awacs && MP_STATE.room.awacs.awacsType) || {};
            const myTeamAw = awMap[W.mpTeam || 'BLUE'] || (W.mpTeam === 'RED' ? 'a100' : 'e737');
            const f0 = V.norm(msg.fwd || [0, 0, -1]);
            const surfH = Math.atan2(f0[0] || 0, f0[2] || -1);
            initSurfacePlayer(P, msg.surfaceClass || W.mpSurfaceClass || 'MBT', myTeamAw, !!W.mpConquestIsNaval, msg.pos || [0, 0, 4200], surfH);
            P.hpMax = msg.hpMax || P.hpMax;
            P.hp = msg.hp || P.hpMax;
            P.alive = true;
            W.mpRespawnT = 0;
            W.mpHoldRespawn = false;
            W.over = null;
            if (typeof call === 'function') call(W, `🛡 재출격 — ${(P.surfaceSpec && P.surfaceSpec.name) || P.surfaceClass}`, '#7dff8a');
            break;
          }
          P.alive = true;
          P.ravenCoreDetached = false;
          P.ravenCoreDetachT = 0;
          P.hpMax = msg.hpMax || P.hpMax;
          P.hp = msg.hp || P.hpMax;
          P.subsys = null;
          if (typeof initSubsystems === 'function') initSubsystems(P);
          if (typeof resetPlayerEngineState === 'function') resetPlayerEngineState(P);
          P.pos = (msg.pos || [0, 3000, 10000]).slice();
          P.f = V.norm(msg.fwd || [0, 0, -1]);
          P.r = V.norm(V.cross([0, 1, 0], P.f)) || [1, 0, 0];
          P.u = V.cross(P.f, P.r);
          if (!W.mpIsAwacs && P.ac && P.ac.isRecon) {
            const rp = (typeof getReconSpawnProfile === 'function') ? getReconSpawnProfile(P.ac) : { altM: 14000, spd: 360, thr: 0.90 };
            P.pos[1] = rp.altM;
            P.vel = V.mul(P.f, rp.spd);
            P.thr = rp.thr;
          } else if (!W.mpIsAwacs && P.ac && P.ac.isHeli) {
            // 헬기는 재출격 시에도 항상 지상(헬리패드/활주로 계류장) 또는 해상전 구축함/항모 비행갑판에서 스폰
            const onDestroyer = !!W.mpConquestIsNaval && msg.spawnDeck === 'DESTROYER';
            const deckY = onDestroyer ? 11.5 : (W.mpConquestIsNaval ? 16 : (typeof terrainH === 'function' ? terrainH(P.pos[0], P.pos[2]) : 0));
            P.pos[1] = deckY + (P.ac.gearH || 2.8);
            P.vel = [0, 0, 0];
            P.onGround = true;
            P.gear = true;
            P.thr = 0.25;
            P._heliSyncBasis = true;
            if (typeof initHeliState === 'function') initHeliState(P, false);
            if (onDestroyer && typeof call === 'function') {
              call(W, `⚓ 아군 구축함 비행갑판(${msg.spawnDeckLabel || 'DESTROYER'})에서 재출격!`, '#4de8ff');
            }
          } else {
            P.vel = (msg.vel || V.mul(P.f, 240)).slice();
            P.thr = 0.78;
          }
          refillAllPlayerWeapons(W, P);
          if (W.mpIsAwacs) applyAwacsUnarmedConfig(P, W.mpAwacsType);
          W.mpRespawnT = 0;
          W.mpHoldRespawn = false;
          W.over = null;
          const acLabel = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[nextAcKey] && AIRCRAFT[nextAcKey].name) || nextAcKey.toUpperCase();
          if (typeof call === 'function') call(W, `REDEPLOYED — ${acLabel}${nextCustom ? ' [CUSTOM PYLON]' : ''}`, '#7dff8a');
        } else if (W.mpPeers && W.mpPeers.has(msg.peerId)) {
          const rec = W.mpPeers.get(msg.peerId);
          if (rec && rec.ent) {
            if (!rec.ent.isSurface && msg.aircraft && rec.ent.acKey !== msg.aircraft && typeof AIRCRAFT !== 'undefined' && AIRCRAFT[msg.aircraft]) {
              rec.ent.ac = AIRCRAFT[msg.aircraft];
              rec.ent.acKey = msg.aircraft;
              rec.ent.model = msg.aircraft;
            }
            rec.ent.alive = true;
            rec.ent.ravenCoreDetached = false;
            rec.ent.hpMax = msg.hpMax || rec.ent.hpMax;
            rec.ent.hp = msg.hp || rec.ent.hpMax;
            rec.ent.pos = (msg.pos || rec.ent.pos).slice();
            rec.ent.vel = (msg.vel || rec.ent.vel).slice();
            rec.ent.f = V.norm(msg.fwd || rec.ent.f);
            if (rec.ent.isSurface) {
              rec.ent.heading = Math.atan2(rec.ent.f[0] || 0, rec.ent.f[2] || -1);
            }
          }
        }
        break;
      }

      case 'zone:event': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        const col = msg.owner === 'BLUE' ? '#4da6ff' : msg.owner === 'RED' ? '#ff4a5a' : '#ffea55';
        if (typeof call === 'function') call(W, msg.text || `ZONE ${msg.zoneId}`, col);
        if (typeof msg === 'object' && typeof window.msg === 'function') window.msg(W, msg.text, 3.8);
        break;
      }

      case 'match:over': {
        const W = getActiveWorld();
        if (!MP_STATE.inMatch && (!W || !W.isMultiplayer)) break;
        if (W && W.isMultiplayer) {
          W.mpMatch = msg.match || W.mpMatch;
          W.over = 'MP_OVER';
          if (W.mpBaseAa) {
            W.mpBaseAa.active = false;
            W.mpBaseAa.firing = false;
          }
        }
        try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) {}
        MP_STATE.respawnOpen = false;
        renderRespawnOverlay();
        MP_STATE.matchResult = msg;
        MP_STATE.lastBpSummary = (typeof bpRecordMatchResult === 'function')
          ? bpRecordMatchResult(msg, MP_STATE.peerId, MP_STATE.room)
          : null;
        // 결과창이 뜨기 전에 풀스크린 3D 승리 편대 → 병과별 에이스 클로즈업 컷신을 먼저 재생!
        MP_STATE.open = false;
        renderMpOverlay();
        startMvpCutscene(msg);
        break;
      }

      case 'chat:msg': {
        MP_STATE.chatLog.push(msg);
        if (MP_STATE.chatLog.length > 40) MP_STATE.chatLog.shift();
        const W = getActiveWorld();
        if (W && W.isMultiplayer && typeof window.msg === 'function') {
          window.msg(W, `[${msg.callsign}] ${msg.text}`, 4.5);
        }
        renderMpOverlay();
        break;
      }
    }
  }

  // Called every frame from main.js while W.isMultiplayer is active
  function stepMultiplayerClient(W, dt) {
    if (!W || !W.isMultiplayer || !MP_STATE.connected) return;
    const now = performance.now();

    // 1) Interpolate remote aircraft at 60Hz from 20Hz snapshots + dead reckoning
    if (W.mpPeers) {
      for (const [peerId, rec] of W.mpPeers.entries()) {
        const snap = MP_STATE.remoteSnapshots.get(peerId);
        const ent = rec.ent;
        if (!snap || !ent) continue;
        ent.alive = snap.alive;
        if (!ent.alive) continue;
        const ageSec = Math.min(0.25, Math.max(0, (now - snap.rxT) / 1000));
        const predPos = [
          snap.pos[0] + snap.vel[0] * ageSec,
          snap.pos[1] + snap.vel[1] * ageSec,
          snap.pos[2] + snap.vel[2] * ageSec,
        ];
        const alpha = Math.min(1, dt * 14);
        ent.pos[0] += (predPos[0] - ent.pos[0]) * alpha;
        ent.pos[1] += (predPos[1] - ent.pos[1]) * alpha;
        ent.pos[2] += (predPos[2] - ent.pos[2]) * alpha;
        ent.vel = snap.vel.slice();
        ent.f = V.norm([
          ent.f[0] + (snap.fwd[0] - ent.f[0]) * alpha,
          ent.f[1] + (snap.fwd[1] - ent.f[1]) * alpha,
          ent.f[2] + (snap.fwd[2] - ent.f[2]) * alpha,
        ]);
        const up = snap.up || [0, 1, 0];
        ent.r = V.norm(V.cross(up, ent.f)) || ent.r || [1, 0, 0];
        ent.u = V.cross(ent.f, ent.r);
        ent.rg = snap.rg;
        ent.ab = snap.ab;
        ent.ewMode = snap.ewMode || 'ESM';
        if (ent.isSurface) {
          ent.heading = Math.atan2(ent.f[0] || 0, ent.f[2] || -1);
          if (snap.turretYaw != null) ent.turretYaw = snap.turretYaw;
          if (snap.turretPitch != null) ent.turretPitch = snap.turretPitch;
        }
        // PvP 전자전(EW) 동기화: 적 유저가 SPOT/BARRAGE 재밍 시 우리 레이더에 실제 노이즈·RPVGO 적용
        if (rec.hostile && W.player && W.player.alive && (snap.ewMode === 'SPOT' || snap.ewMode === 'BARRAGE')) {
          const relJ = V.sub(W.player.pos, ent.pos);
          const dJ = V.len(relJ);
          const maxJR = snap.ewMode === 'SPOT' ? 36000 : 16000;
          const inCone = snap.ewMode === 'BARRAGE' || V.angle(relJ, ent.f || [0, 0, 1]) < 18 * D2R;
          if (dJ > 1600 && dJ < maxJR && inCone) {
            const strJ = (snap.ewMode === 'SPOT' ? 0.88 : 0.52) * clamp(1 - dJ / maxJR, 0.15, 1.0);
            W.player._radarJamLevel = Math.min(1.0, Math.max(W.player._radarJamLevel || 0, strJ));
          }
        }
        // PvP 채프/플레어 사출 동기화 (최초 스냅샷은 기준점만 설정해 가짜 사출 방지)
        if (typeof snap.chaffSeq === 'number') {
          if (ent._lastChaffSeq == null) {
            ent._lastChaffSeq = snap.chaffSeq;
          } else if (snap.chaffSeq < ent._lastChaffSeq) {
            ent._lastChaffSeq = snap.chaffSeq;
          } else if (snap.chaffSeq > ent._lastChaffSeq) {
            ent._lastChaffSeq = snap.chaffSeq;
            if (typeof dropCM === 'function') dropCM(W, ent, 2);
          }
        }
        // PvP DFM 카운터 연출 동기화
        if (snap.dfmCounter && snap.dfmCounter.seq > (ent._lastCounterSeq || 0)) {
          ent._lastCounterSeq = snap.dfmCounter.seq;
          if (W.fx) W.fx.push({ type: 'sigVapor', pos: ent.pos.slice(), t: 0, dur: 0.9, r0: 6, r1: 32 });
        }
        // Generate contrail/trail points smoothly
        if (!Array.isArray(ent.trail)) ent.trail = [];
        ent._mpTrailT = (ent._mpTrailT || 0) + dt;
        if (ent._mpTrailT >= 0.08) {
          ent._mpTrailT = 0;
          ent.trail.push(ent.pos.slice());
          if (ent.trail.length > 28) ent.trail.shift();
        }
      }
    }

    // 2) Send local player kinematic + railgun charge state at 20Hz (50ms)
    if (now - MP_STATE.lastSendT >= 50) {
      MP_STATE.lastSendT = now;
      const P = W.player;
      if (P && P.alive) {
        let lockTargetId = null;
        if (P.radar && P.radar.tgt != null && W.escorts) {
          const tEnt = W.escorts.find((e) => e.id === P.radar.tgt && e.isRemotePlayer);
          if (tEnt) lockTargetId = tEnt.peerId;
        }
        let rgPayload = null;
        if (P.rg && (P.rg.state === 'HOLD_CHARGE' || P.rg.state === 'CHARGE' || (P.rg.state === 'BURST' && P.rg.finisherWait))) {
          rgPayload = {
            state: P.rg.state,
            stage: P.rg.finisherWait ? 4 : (P.rg.chargedShots || 1),
            finisherWait: !!P.rg.finisherWait,
            aimDir: P.rg.aimDir ? P.rg.aimDir.slice() : P.f.slice(),
          };
        }
        const dfmPeerId = (!P.isSurface && W.mpDfmState && W.mpDfmState.active && W.mpDfmState.tgt && W.mpDfmState.tgt.peerId) ? W.mpDfmState.tgt.peerId : null;
        sendWs({
          type: 'state:update',
          pos: P.pos.map((n) => +n.toFixed(1)),
          vel: P.vel.map((n) => +n.toFixed(1)),
          fwd: P.f.map((n) => +n.toFixed(4)),
          up: P.u.map((n) => +n.toFixed(4)),
          spd: Math.round(V.len(P.vel)),
          ab: !!P.ab,
          radarOn: !!(P.isSurface || (P.ac && !P.ac.noRadar && P.radar && P.radar.sensor === 'RADAR')),
          lockTargetId,
          lasingTargetId: !P.isSurface && typeof lasingPeerId === 'function' ? lasingPeerId(P) : null,
          asmActive: !P.isSurface && !!(W.mpAsmState && W.mpAsmState.active),
          asmSilent: !P.isSurface && !!(W.mpAsmState && W.mpAsmState.active && W.mpAsmState.silent),
          asmGates: (!P.isSurface && W.mpAsmState && W.mpAsmState.active) ? (W.mpAsmState.gatesPassed || 1) : 0,
          ewJamming: !!(P.jamT > 0 || P.ewMode === 'SPOT' || P.ewMode === 'BARRAGE'),
          ewMode: P.ewMode || 'ESM',
          camo: !P.isSurface && !!P.cloaked,   // 광학 위장 활성 (서버가 기체·점령 레이더 사이트 40km 조건을 다시 검증)
          chaffSeq: P._mpChaffSeq || (P.st ? (1000 - (P.st.cm || 0)) : 0),
          dfmCounter: (W.mpDfmThreat && W.mpDfmThreat.exec && W.mpDfmThreat.exec.t > 0)
            ? { seq: W.mpDfmThreat.exec.seq || 1, kind: W.mpDfmThreat.exec.kind || 'BARREL', isPsm: !!W.mpDfmThreat.exec.isPsm }
            : null,
          dfmTargetId: dfmPeerId,
          rg: rgPayload,
          turretYaw: P.isSurface ? +(P.turretYaw || 0).toFixed(3) : undefined,
          turretPitch: P.isSurface ? +(P.turretPitch || 0).toFixed(3) : undefined,
          ammoIdx: P.isSurface ? (P.surfAmmoIdx || 0) : undefined,
        });
      }
    }
    // 3) Periodically replenish AI bots in ALL botFill team modes (Conquest strictly respects server 50-PT teamBudgets)
    if (W.mpMode !== 'FFA' && W.mpRules && W.mpRules.botFill) {
      W._mpBotReplenishT = (W._mpBotReplenishT || 0) + dt;
      if (W._mpBotReplenishT >= 6.0) {
        W._mpBotReplenishT = 0;
        const isConquest = W.mpMode === 'CAPITAL_CONQUEST';
        const cqBudgets = isConquest && W.mpMatch && W.mpMatch.conquest && W.mpMatch.conquest.teamBudgets;
        if (isConquest && cqBudgets) {
          const oppTeam = (W.mpTeam || 'BLUE') === 'BLUE' ? 'RED' : 'BLUE';
          const oppBots = (cqBudgets[oppTeam] && Array.isArray(cqBudgets[oppTeam].bots)) ? cqBudgets[oppTeam].bots : [];
          const aliveSlots = new Set(
            (W.escorts || []).filter((e) => e.isMpBot && e.alive && typeof e.mpBotSlot === 'number').map((e) => e.mpBotSlot)
          );
          const missing = oppBots.find((b) => !aliveSlots.has(b.slot));
          if (missing) {
            spawnCapitalConquestBot(W, true, missing.slot, missing);
          }
        } else {
          const cap = isConquest ? Math.min(6, Math.floor((W.mpRules.maxPlayers || 20) / 2)) : Math.min(4, Math.floor((W.mpRules.maxPlayers || 8) / 2));
          const aliveEnemyBots = (W.escorts || []).filter((e) => e.isMpBot && e.alive).length;
          const oppHumans = Array.from(W.mpPeers ? W.mpPeers.values() : []).filter((r) => r.hostile).length;
          const targetBots = Math.max(0, cap - oppHumans);
          if (aliveEnemyBots < targetBots) {
            if (isConquest) spawnCapitalConquestBot(W, true, aliveEnemyBots);
            else spawnStandardMpBot(W, aliveEnemyBots);
          }
        }
      }
    }
    // 4) 멀티플레이 공중급유기 랑데부·충돌·리스폰 + 레이더 사이트 활주로 재무장/재급유 + 공방전 AWACS 스킬/전개 + 기지 대공 + 뱃지 지표 스텝
    stepMpTankerAndRunway(W, dt);
    stepMpAwacs(W, dt);
    stepMpBaseAa(W, dt);
    stepMpTelemetry(W, dt, now);
    stepAiAwacsAndBotStats(W, dt, now);
    if (Array.isArray(W.mpPings) && W.mpPings.length) {
      W.mpPings = W.mpPings.filter((pg) => pg.t > W.t);
    }
    // 5) 호스트 권위 8Hz 경량 월드 동기화 (AI 봇 · 공중급유기 · AWACS) — 서버 렉 제로
    const isHostNow = !!(MP_STATE.room && MP_STATE.room.hostId === MP_STATE.peerId);
    if (isHostNow && now - (MP_STATE._lastHostWorldSyncT || 0) >= 125) {
      MP_STATE._lastHostWorldSyncT = now;
      const bots = (W.escorts || []).filter((e) => e.isMpBot).slice(0, 40).map((b) => ({
        slot: b.mpBotSlot,
        team: b.mpBotTeam,
        pos: b.pos.map((n) => Math.round(n)),
        vel: b.vel.map((n) => Math.round(n)),
        fwd: b.f.map((n) => +n.toFixed(3)),
        hp: Math.round(b.hp || 0),
        alive: !!b.alive,
        asmActive: !!b.asmActive,
      }));
      const tk = W.mpTanker ? {
        alive: !!W.mpTanker.alive,
        respawnT: +(W.mpTanker.respawnT || 0).toFixed(1),
        pos: W.mpTanker.pos.map((n) => Math.round(n)),
        fwd: W.mpTanker.f.map((n) => +n.toFixed(3)),
      } : null;
      const awSnap = W.mpAwacs ? {
        BLUE: { deployed: !!W.mpAwacs.BLUE.deployed, alive: !!W.mpAwacs.BLUE.alive, phase: W.mpAwacs.BLUE.phase || 'STANDOFF', t: +(W.mpAwacs.BLUE.t || 0).toFixed(1), pos: W.mpAwacs.BLUE.pos.map((n) => Math.round(n)), fwd: (W.mpAwacs.BLUE.f || [1, 0, 0]).map((n) => +n.toFixed(3)) },
        RED:  { deployed: !!W.mpAwacs.RED.deployed,  alive: !!W.mpAwacs.RED.alive,  phase: W.mpAwacs.RED.phase || 'STANDOFF',  t: +(W.mpAwacs.RED.t || 0).toFixed(1),  pos: W.mpAwacs.RED.pos.map((n) => Math.round(n)),  fwd: (W.mpAwacs.RED.f || [-1, 0, 0]).map((n) => +n.toFixed(3)) },
      } : null;
      const surfUnits = Array.isArray(W.mpSurfaceUnits) ? W.mpSurfaceUnits.slice(0, 16).map((u) => ({
        id: u.id,
        team: u.team,
        surfaceClass: u.surfaceClass,
        pos: u.pos.map((n) => Math.round(n)),
        heading: +(u.heading || 0).toFixed(3),
        turretYaw: +(u.turretYaw || 0).toFixed(3),
        turretPitch: +(u.turretPitch || 0).toFixed(3),
        hp: Math.round(u.hp || 0),
        hpMax: Math.round(u.hpMax || 100),
        alive: !!u.alive,
      })) : [];
      const infSquads = Array.isArray(W.mpInfantrySquads) ? W.mpInfantrySquads.slice(0, 20).map((q) => ({
        id: q.id,
        role: q.role || q.kind || 'MANPADS',
        kind: q.role || q.kind || 'MANPADS',
        team: q.team,
        pos: q.pos.map((n) => Math.round(n)),
        hp: Math.round(q.hp || 0),
        hpMax: Math.round(q.hpMax || 75),
        alive: !!q.alive,
      })) : [];
      sendWs({ type: 'host:world_sync', bots, tanker: tk, awacs: awSnap, surfaceUnits: surfUnits, infantrySquads: infSquads });
    }
  }

  function refillAllPlayerWeapons(W, P) {
    if (!P || !P.ac) return;
    if ((W && W.mpIsAwacs) || P.isAwacsPlayer) {
      applyAwacsUnarmedConfig(P, (W && W.mpAwacsType) || P.awacsType);
      if (P.fuelMax) P.fuel = P.fuelMax;
      return;
    }
    const missionId = (W && W.mission) || ((W && W.mpConquestIsNaval) ? 3 : 5);
    const list = (typeof loadoutsOf === 'function') ? loadoutsOf(P.ac, missionId) : (P.ac.loadouts || []);
    const li = clamp(P.loadoutIdx || 0, 0, Math.max(0, list.length - 1));
    const baseL = P.customLoadout || P.loadout || (list && list[li]) || (list && list[0]);
    if (baseL && typeof loadoutStores === 'function') {
      const freshSt = loadoutStores(P.ac, baseL);
      P.st = freshSt;
      P.stMax = Object.assign({}, freshSt);
      if (Array.isArray(baseL.bombArms)) {
        P.bombArms = baseL.bombArms.slice().sort((a, b) => b - a);
      }
      const pm = baseL._pylonMeta || null;
      if (pm) {
        if (Array.isArray(pm.pylonItems)) P.pylonItems = pm.pylonItems.map((it) => Object.assign({}, it));
        if (pm.variantAmmo) P.variantAmmo = JSON.parse(JSON.stringify(pm.variantAmmo));
        const dtUnitFuel = typeof PYLON_DROP_TANK_FUEL_LB !== 'undefined' ? PYLON_DROP_TANK_FUEL_LB : 2000;
        const dtCnt = pm.dropTankCount || 0;
        P.dropTankCount = dtCnt;
        P.hasDropTank = dtCnt > 0;
        P.extFuelMax = pm.extFuelMax || (dtCnt * dtUnitFuel);
        P.extFuel = P.extFuelMax;
        P.jettisonDone = false;
        if (typeof recalcPlayerPylonState === 'function') recalcPlayerPylonState(P);
      } else if (P.hasDropTank && P.extFuelMax > 0) {
        P.extFuel = P.extFuelMax;
        P.jettisonDone = false;
      }
    } else if (P.st) {
      if (P.stMax) Object.assign(P.st, P.stMax);
      else {
        if (P.st.aim9 != null) P.st.aim9 = Math.max(P.st.aim9, 4);
        if (P.st.aim120 != null) P.st.aim120 = Math.max(P.st.aim120, 4);
        if (P.st.gun != null) P.st.gun = Math.max(P.st.gun, 500);
        if (P.st.cm != null) P.st.cm = Math.max(P.st.cm, 30);
      }
      if (P.hasDropTank && P.extFuelMax > 0) P.extFuel = P.extFuelMax;
    }
    if (typeof resetCcrpSeq === 'function') resetCcrpSeq(P);
    if (P.ac.fuelLb) {
      const capMul = (typeof getNationDoctrine === 'function') ? (getNationDoctrine(P.ac.key).fuelCapMul || 1) : 1;
      P.fuel = Math.round(P.ac.fuelLb * capMul);
      P.fuelMax = P.fuel;
    } else if (P.fuelMax) {
      P.fuel = P.fuelMax;
    }
    applyMpPresetLimit(W, P);
  }

  function stepMpTankerAndRunway(W, dt) {
    const P = W.player;
    const tk = W.mpTanker;
    const doc = (typeof getNationDoctrine === 'function' && P && P.ac) ? getNationDoctrine(P.ac.key) : null;
    const resupMul = (doc && doc.resupplySpeedMul) ? doc.resupplySpeedMul : 1.0;

    if (tk) {
      if (!tk.alive) {
        tk.respawnT = Math.max(0, (tk.respawnT || 0) - dt);
        W.mpRefuelState = { active: false, pct: 0, dist: 9999 };
        if (tk.respawnT <= 0) {
          tk.alive = true;
          tk.orbitAng = 0;
          if (typeof call === 'function') call(W, `⛽ 공중급유기 ${tk.name} 공역 복귀!`, '#54f0a0');
          if (typeof msg === 'function') msg(W, `공중급유기(${tk.name})가 아군 후방 공역(고도 4.2km)에 재진입했습니다.`, 3.5);
        }
      } else {
        if (!tk._serverDriven) {
          tk.orbitAng = (tk.orbitAng || 0) + (tk.spd / tk.orbitR) * dt;
          const c = tk.orbitCenter;
          const nx = c[0] + Math.cos(tk.orbitAng) * tk.orbitR;
          const nz = c[2] + Math.sin(tk.orbitAng) * tk.orbitR;
          const vx = -Math.sin(tk.orbitAng) * tk.spd;
          const vz = Math.cos(tk.orbitAng) * tk.spd;
          tk.pos = [nx, c[1], nz];
          tk.vel = [vx, 0, vz];
          tk.f = V.norm(tk.vel);
          tk.r = V.norm(V.cross([0, 1, 0], tk.f)) || [1, 0, 0];
          tk.u = V.cross(tk.f, tk.r);
        }

        if (P && P.alive && !P.onGround) {
          const dCore = V.dist(P.pos, tk.pos);
          const boomPt = [tk.pos[0] - tk.f[0] * 58, tk.pos[1] - 14, tk.pos[2] - tk.f[2] * 58];
          const dBoom = V.dist(P.pos, boomPt);
          const pSpd = V.len(P.vel || ZERO);
          if (dCore < 38) {
            tk.alive = false;
            tk.respawnT = 45.0;
            if (W.fx) {
              W.fx.push({ type: 'boom', pos: tk.pos.slice(), t: 2.2, big: true });
              W.fx.push({ type: 'boom', pos: P.pos.slice(), t: 1.8, big: true });
            }
            if (typeof killAc === 'function') killAc(W, P, '공중급유기 충돌 추락');
            else { P.hp = 0; P.alive = false; }
            if (typeof call === 'function') call(W, '💥 공중급유기 충돌 — 양 기체 추락!', '#ff3a3a');
            if (typeof msg === 'function') msg(W, '공중급유기와 충돌하여 양 기체 모두 추락했습니다! (급유기 45초 후 재출격)', 4.5);
          } else if (dBoom < 118 && Math.abs(pSpd - tk.spd) < 75) {
            const capMul = (doc && doc.fuelCapMul) ? doc.fuelCapMul : 1.0;
            const maxFuel = Math.round((P.ac.fuelLb || 10000) * capMul);
            const rate = 640 * resupMul * dt;
            if (P.fuel < maxFuel) {
              P.fuel = Math.min(maxFuel, P.fuel + rate);
            } else if (P.hasDropTank && P.extFuelMax > 0 && P.extFuel < P.extFuelMax) {
              P.extFuel = Math.min(P.extFuelMax, (P.extFuel || 0) + rate);
            }
            const pct = Math.round((P.fuel / Math.max(1, maxFuel)) * 100);
            W.mpRefuelState = { active: true, pct, dist: Math.round(dBoom) };
            if (pct >= 100 && !W._mpTankerFullNotified) {
              W._mpTankerFullNotified = true;
              if (typeof call === 'function') call(W, '⛽ 공중급유 완료 (FUEL 100%)', '#54f0a0');
            }
          } else {
            W.mpRefuelState = { active: false, pct: 0, dist: Math.round(dBoom) };
            if (dBoom > 220) W._mpTankerFullNotified = false;
          }
        }
      }
    }

    const cq = W.mpMatch && W.mpMatch.conquest;
    if (P && P.alive && cq && !cq.isNaval) {
      const myTeam = W.mpTeam || 'BLUE';
      const agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
      const spd = V.len(P.vel || ZERO);
      const isHeliP = !!(P.ac && P.ac.isHeli);
      const myRole = P.ac ? getRoleMetaForAc(P.ac.key) : '';
      let rearmSource = null;

      // 1) 중앙 전진 활주로 (기존)
      if (cq.radarSite && cq.radarSite.enabled !== false) {
        const rs = cq.radarSite;
        const onCenterStrip = (P.onGround || (agl < 16 && spd < 88)) && Math.abs(P.pos[0] - 550) < 95 && Math.abs(P.pos[2]) < 920;
        if (onCenterStrip && (rs.owner === myTeam || rs.owner === 'NEUTRAL')) {
          rearmSource = '전진 활주로';
        }
      }

      // 2) 아군 진영 활주로 (피격 파괴 시 4분간 고정익 기능 정지) 및 독립 헬리패드 (상시 가동)
      const myRw = cq.runways && cq.runways[myTeam];
      if (myRw && myRw.enabled) {
        const onFactionRw = (P.onGround || (agl < 16 && spd < 95))
          && Math.abs(P.pos[0] - myRw.pos[0]) < (myRw.halfW + 30)
          && Math.abs(P.pos[2] - myRw.pos[2]) < (myRw.halfL + 80);
        if (onFactionRw) {
          if (myRw.disabledT > 0 && !isHeliP) {
            if (!W._mpRwWarnT || W.t - W._mpRwWarnT > 2.2) {
              W._mpRwWarnT = W.t;
              const mm = String(Math.floor(myRw.disabledT / 60)).padStart(2, '0');
              const ss = String(Math.floor(myRw.disabledT % 60)).padStart(2, '0');
              if (typeof call === 'function') call(W, `⚠ 아군 활주로 마비 (${mm}:${ss}) — 고정익 착륙·재보급 불가!`, '#ff4b5c');
            }
          } else if (myRw.disabledT <= 0) {
            rearmSource = '진영 활주로';
          }
        }
        // 독립 헬리패드 (활주로 파괴 중에도 헬리콥터는 상시 재무장/수리 가능)
        if (isHeliP && myRw.helipadPos) {
          const dPad = Math.hypot(P.pos[0] - myRw.helipadPos[0], P.pos[2] - myRw.helipadPos[2]);
          if (dPad < 110 && (P.onGround || (agl < 14 && spd < 18))) {
            rearmSource = '진영 헬리패드';
          }
        }
        // 수송헬기 공병 신속 복구 자동 펄스 (아군 활주로 마비 중 [X] 활성화 상태에서 근접 호버/착륙 유지)
        if (myRole === 'TRANSPORT_HELI' && myRw.disabledT > 0) {
          const nearRw = Math.abs(P.pos[0] - myRw.pos[0]) < 460 && Math.abs(P.pos[2] - myRw.pos[2]) < (myRw.halfL + 360) && agl <= 55 && spd <= 22;
          if (nearRw && P.heliRepairActive) {
            W._mpHeliRepairPulseT = (W._mpHeliRepairPulseT || 0) + dt;
            if (W._mpHeliRepairPulseT >= 1.2) {
              W._mpHeliRepairPulseT = 0;
              if (window.MP_NET && typeof window.MP_NET.sendHeliRunwayRepair === 'function') {
                window.MP_NET.sendHeliRunwayRepair(P.pos);
              }
            }
          } else if (!nearRw) {
            P.heliRepairActive = false;
          }
        } else {
          P.heliRepairActive = false;
        }
      }

      // 3) 수송헬기 전방 야전 보급기지 (FARP — 반경 1.2km 저고도/헬기 야전 재보급)
      const farpList = cq.fieldSupplies || [];
      for (const fz of farpList) {
        if (fz.team !== myTeam) continue;
        const dFarp = Math.hypot(P.pos[0] - fz.pos[0], P.pos[2] - fz.pos[2]);
        if (dFarp <= (fz.radius || 1200) && (isHeliP ? agl <= 95 : (P.onGround || (agl <= 55 && spd <= 95)))) {
          rearmSource = '전방 보급기지(FARP)';
          break;
        }
      }

      if (rearmSource) {
        if (!W.mpRunwayRearmDone) {
          W.mpRunwayRearmT = (W.mpRunwayRearmT || 0) + dt * resupMul;
          if (W.mpRunwayRearmT >= 3.2) {
            W.mpRunwayRearmDone = true;
            refillAllPlayerWeapons(W, P);
            P.hp = P.hpMax || Math.round((P.ac.hp || 100) * ((doc && doc.hullMul) || 1));
            if (typeof repairAllSubsystemsFull === 'function') repairAllSubsystemsFull(P);
            else if (typeof repairAirSubsystems === 'function') repairAirSubsystems(P);
            if (typeof resetPlayerEngineState === 'function') resetPlayerEngineState(P);
            sendWs({ type: 'player:field_repair', source: rearmSource });
            if (typeof call === 'function') call(W, `🛠 ${rearmSource} 재무장 · 재급유 완료!`, '#54f0a0');
            if (typeof msg === 'function') msg(W, `${rearmSource} 보급 완료! 전 무장·연료·기체 내구도가 100% 복구되었습니다.`, 3.8);
          }
        }
      } else {
        W.mpRunwayRearmT = 0;
        if (agl > 40) W.mpRunwayRearmDone = false;
      }
    } else if (P && P.alive && cq && cq.isNaval && !P.isSurface) {
      // 해상전: 아군 기함 항모 근접 저공 통과 보급 (서버 isNearOwnRearmPoint 해상 기준: 기함 3.2km·고도 650m 이내)
      // 해상 맵에는 활주로·FARP가 없어 이 경로가 없으면 ASM을 한 번 소비한 항공기가 다시 쓸 수 없음
      const myTeamN = W.mpTeam || 'BLUE';
      const ownCv = cq.bases && cq.bases[myTeamN];
      const spdN = V.len(P.vel || ZERO);
      const isHeliN = !!(P.ac && P.ac.isHeli);
      const nearCv = !!(ownCv && Array.isArray(ownCv.pos)
        && Math.hypot(P.pos[0] - ownCv.pos[0], P.pos[2] - ownCv.pos[2]) <= 3000
        && P.pos[1] <= (isHeliN ? 140 : 600)
        && spdN <= (isHeliN ? 40 : 150));
      if (nearCv) {
        if (!W.mpRunwayRearmDone) {
          W.mpRunwayRearmT = (W.mpRunwayRearmT || 0) + dt * resupMul;
          if (W.mpRunwayRearmT >= 3.2) {
            W.mpRunwayRearmDone = true;
            refillAllPlayerWeapons(W, P);
            P.hp = P.hpMax || Math.round((P.ac.hp || 100) * ((doc && doc.hullMul) || 1));
            if (typeof repairAllSubsystemsFull === 'function') repairAllSubsystemsFull(P);
            else if (typeof repairAirSubsystems === 'function') repairAirSubsystems(P);
            if (typeof resetPlayerEngineState === 'function') resetPlayerEngineState(P);
            sendWs({ type: 'player:field_repair', source: '기함 근접 보급' });
            if (typeof call === 'function') call(W, '🛠 기함 근접 보급 완료 (무장·연료·내구도 복구)', '#54f0a0');
          }
        }
      } else {
        W.mpRunwayRearmT = 0;
        if (ownCv && Array.isArray(ownCv.pos) && Math.hypot(P.pos[0] - ownCv.pos[0], P.pos[2] - ownCv.pos[2]) > 4500) W.mpRunwayRearmDone = false;
      }
    }
  }

  function applyAwacsSkillEvent(W, ev) {
    if (!W || !ev || !ev.skill) return;
    const myTeam = W.mpTeam || 'BLUE';
    const sameTeam = ev.team === myTeam;
    const P = W.player;

    if (ev.skill === 'HVT') {
      const tgt = (W.escorts || []).find((e) => e.alive && (String(e.id) === String(ev.targetId) || (e.peerId && e.peerId === ev.targetId)));
      if (tgt && sameTeam) {
        tgt.mpHvtUntil = W.t + 30.0;
        if (typeof call === 'function') call(W, `★ AWACS 고가치 목표(HVT) 지정: ${tgt.callsign || tgt.code || 'HOSTILE'} (30초)`, '#ffeb3b');
        if (typeof msg === 'function') msg(W, 'AWACS가 고가치 목표(HVT)를 지정했습니다! 30초 내 격추 시 보너스 포인트 지급!', 3.8);
      }
    } else if (ev.skill === 'RESUPPLY') {
      if (sameTeam && W.mpIsAwacs && typeof window.mpRecordTelemetryEvent === 'function') {
        const allyCnt = 1 + (W.wingmen ? W.wingmen.filter((a) => a && a.alive).length : 0);
        window.mpRecordTelemetryEvent('awacsResupply', Math.max(8, allyCnt * 10));
      }
      if (sameTeam && P && P.alive) {
        refillAllPlayerWeapons(W, P);
        if (typeof call === 'function') call(W, '📦 AWACS 긴급 무장 재보급 — 전 아군 무장 100% 복구!', '#54f0a0');
        if (typeof msg === 'function') msg(W, 'AWACS 무장 재보급 스킬 발동! 모든 미사일·폭탄·기총·기만체가 즉시 재보급되었습니다.', 3.8);
      }
    } else if (ev.skill === 'DIRECT_ORDER') {
      if (sameTeam) {
        W.mpDirectOrder = { text: ev.orderText || '목표 지점 요격 기동!', targetName: ev.targetName || 'ALL', t: W.t + 10.0 };
        if (typeof call === 'function') call(W, `⚡ AWACS 직접 지령 [${ev.targetName || '편대'}]: ${ev.orderText || '목표 요격!'}`, '#58e8ff');
      }
    } else if (ev.skill === 'DL_BOOST') {
      if (!W.mpAwacs) return;
      const aw = W.mpAwacs[ev.team];
      if (!aw) return;
      const sign = ev.team === 'BLUE' ? 1 : -1;
      aw.deployed = true;
      aw.alive = true;
      aw.hp = aw.hpMax || 450;
      aw.t = 60.0;
      aw.phase = 'DIVE_IN';
      aw.pos = [0, 9200, sign * 32000];
      aw.f = [0, -0.34, -sign * 0.94];
      aw.vel = V.mul(aw.f, 275);
      if (sameTeam) {
        if (typeof call === 'function') call(W, '📉 아군 AWACS 전장 급강하 돌입! (PITCH -20° · 535kt · 초강력 ESM/DL)', '#38f2ff');
      } else {
        if (aw.entRef && Array.isArray(W.escorts)) {
          aw.entRef.alive = false;
          const prevIdx = W.escorts.indexOf(aw.entRef);
          if (prevIdx >= 0) W.escorts.splice(prevIdx, 1);
        }
        const enemyAwacsEnt = mkAc('bomber', aw.pos.slice(), aw.vel.slice(), {
          side: 1, hp: 450, hpMax: 450, code: 'awacs', callsign: `${ev.team} AWACS [HVT]`,
          isAwacs: true, isMpBot: true, mpAwacsTeam: ev.team, mpHvtUntil: W.t + 78.0,
          scale: [2.8, 2.2, 3.0], col: [95, 115, 140],
        });
        W.escorts.push(enemyAwacsEnt);
        aw.entRef = enemyAwacsEnt;
        if (typeof call === 'function') call(W, `★ 경보! 적 ${ev.team} AWACS 전장 급강하 진입 — 자동 고가치 표적(HVT) 지정!`, '#ffeb3b');
      }
    }
  }

  function stepAwacsKinematics(aw, sign, dt, isPlayerAwacs) {
    // 실기 대형 조기경보기(B737-700 / Il-76) 기동 한계 기반 4단계 전술 비행:
    // STANDOFF(9.2km, ±38km) -> DIVE_IN(-20° 급강하, 535kt/275m/s, 28° 뱅크) -> ORBIT_COMBAT(5.2km, ±11km) -> CLIMB_OUT(+17° 최대추력 급상승 이탈, 225m/s)
    const phase = aw.phase || (aw.deployed ? 'ORBIT_COMBAT' : 'STANDOFF');
    let goalPt, targetSpd = 195, maxPitchUp = 17 * D2R, maxPitchDn = -20 * D2R, bankDeg = 16;

    if (phase === 'DIVE_IN') {
      aw.orbitAng = (aw.orbitAng || 0) + (215 / 5200) * dt;
      goalPt = [Math.cos(aw.orbitAng) * 4200, 5200, sign * 11000];
      targetSpd = 275; // Vmo/Mmo 535kt 급강하
      bankDeg = 28;
      if (aw.pos[1] <= 5450 && Math.abs(aw.pos[2] - sign * 11000) < 4800) {
        aw.phase = 'ORBIT_COMBAT';
      }
    } else if (phase === 'ORBIT_COMBAT') {
      aw.orbitAng = (aw.orbitAng || 0) + (215 / 5200) * dt;
      goalPt = [Math.cos(aw.orbitAng) * 5200, 5200, sign * 11000 + Math.sin(aw.orbitAng) * 2600];
      targetSpd = 215;
      bankDeg = 22;
    } else if (phase === 'CLIMB_OUT') {
      goalPt = [0, 9200, sign * 38000];
      targetSpd = 225; // TOGA 최대추력 급상승 이탈
      bankDeg = 28;
      if (aw.pos[1] >= 8950 && Math.abs(aw.pos[2]) >= 34000) {
        aw.phase = 'STANDOFF';
        aw.deployed = false;
        if (!isPlayerAwacs) aw.alive = false;
      }
    } else {
      // 고고도 안전 공역(9,200m) 안정적 원형 공중선회만 수행 (급격한 기동·피치 변동 없음)
      aw.orbitAng = (aw.orbitAng || 0) + (190 / 5600) * dt;
      goalPt = [Math.cos(aw.orbitAng) * 5600, 9200, sign * 34000 + Math.sin(aw.orbitAng) * 5600];
      targetSpd = 190;
      bankDeg = 12;
      maxPitchUp = 5 * D2R;
      maxPitchDn = -5 * D2R;
    }

    const toG = V.sub(goalPt, aw.pos);
    const dG = V.len(toG);
    if (dG > 40) {
      const rawDir = V.mul(toG, 1 / dG);
      // 실기 피치 각도 제한: 급강하 최대 -20°, 급상승 최대 +17° (대형 제트기 물리 한계)
      const hLen = Math.max(0.001, Math.hypot(rawDir[0], rawDir[2]));
      const rawPitch = Math.atan2(rawDir[1], hLen);
      let clampedPitch = clamp(rawPitch, maxPitchDn, maxPitchUp);
      if (phase === 'DIVE_IN' && aw.pos[1] > 5600) clampedPitch = Math.min(clampedPitch, -18 * D2R);
      if (phase === 'CLIMB_OUT' && aw.pos[1] < 8900) clampedPitch = Math.max(clampedPitch, 15.5 * D2R);
      const cp = Math.cos(clampedPitch), sp = Math.sin(clampedPitch);
      const desiredF = [(rawDir[0] / hLen) * cp, sp, (rawDir[2] / hLen) * cp];

      const curF = aw.f || desiredF;
      const turnRate = (phase === 'DIVE_IN' || phase === 'CLIMB_OUT') ? 1.8 : 1.25;
      const blend = clamp(turnRate * dt, 0.02, 0.25);
      aw.f = V.norm(V.add(V.mul(curF, 1 - blend), V.mul(desiredF, blend)));

      // 선회 방향에 맞춘 실기 수준 뱅크 롤(15°~28°) 계산
      const crossY = curF[0] * desiredF[2] - curF[2] * desiredF[0];
      const bankRad = clamp(crossY * 4.5, -1, 1) * (bankDeg * D2R);
      const flatR = V.norm(V.cross([0, 1, 0], aw.f)) || [1, 0, 0];
      const flatU = V.cross(aw.f, flatR);
      aw.r = V.norm(V.add(V.mul(flatR, Math.cos(bankRad)), V.mul(flatU, Math.sin(bankRad))));
      aw.u = V.cross(aw.f, aw.r);

      const curSpd = aw.vel ? V.len(aw.vel) : targetSpd;
      const nextSpd = curSpd + clamp(targetSpd - curSpd, -22 * dt, 26 * dt);
      aw.vel = V.mul(aw.f, nextSpd);
      aw.pos = V.madd(aw.pos, aw.vel, dt);
    }
  }

  function stepMpAwacs(W, dt) {
    if (!W.mpAwacsCd) W.mpAwacsCd = { hvt: 0, resupply: 0, dlBoost: 0 };
    W.mpAwacsCd.hvt = Math.max(0, W.mpAwacsCd.hvt - dt);
    W.mpAwacsCd.resupply = Math.max(0, W.mpAwacsCd.resupply - dt);
    W.mpAwacsCd.dlBoost = Math.max(0, W.mpAwacsCd.dlBoost - dt);
    if (W.mpDirectOrder && W.t > W.mpDirectOrder.t) W.mpDirectOrder = null;

    const myTeam = W.mpTeam || 'BLUE';
    if (W.mpAwacs) {
      for (const side of ['BLUE', 'RED']) {
        const aw = W.mpAwacs[side];
        if (!aw || (!aw.deployed && aw.phase !== 'CLIMB_OUT') || !aw.alive) continue;
        const sign = side === 'BLUE' ? 1 : -1;
        if (aw.deployed) {
          aw.t = Math.max(0, aw.t - dt);
          if (aw.t <= 0 && aw.phase !== 'CLIMB_OUT') {
            aw.deployed = false;
            aw.phase = 'CLIMB_OUT';
            if (side === myTeam && typeof call === 'function') {
              call(W, '📈 아군 AWACS 최대추력 급상승 이탈 개시! (PITCH +17° · 안전공역 복귀)', '#9db4c0');
            }
          }
        }
        const isLocalPlayerAwacs = !!(side === myTeam && W.mpIsAwacs && W.player && W.player.alive && W.player.isAwacsPlayer);
        if (!isLocalPlayerAwacs) {
          stepAwacsKinematics(aw, sign, dt, false);
        }
        if (aw.entRef) {
          if (!aw.entRef.alive) {
            aw.alive = false;
            aw.shotDown = true;
            aw.deployed = false;
            aw.phase = 'STANDOFF';
            if (typeof call === 'function') call(W, `💥 ${side} AWACS [HVT] 격추! +500pt 보너스!`, '#ffeb3b');
            continue;
          }
          if (!aw.alive) {
            aw.entRef.alive = false;
            continue;
          }
          aw.entRef.pos = aw.pos.slice();
          aw.entRef.vel = aw.vel.slice();
          aw.entRef.f = aw.f.slice();
          aw.entRef.r = aw.r.slice();
          aw.entRef.u = aw.u.slice();
        }
      }
      const myAw = W.mpAwacs[myTeam];
      if (myAw && myAw.deployed && myAw.alive && W.player) {
        const awTypeKey = myAw.awacsType || W.mpAwacsType || 'e737';
        const compatEsm = (typeof areDatalinksCompatible !== 'function') || areDatalinksCompatible(W.player.ac, awTypeKey);
        if (compatEsm) W.player._ewTwsPenMul = Math.min(W.player._ewTwsPenMul || 1.0, 0.30);
      }
      // AWACS 지휘관 탑승 시:
      // - STANDOFF / DIVE_IN(-20°) / CLIMB_OUT(+17°): 자동 전술 기동
      // - ORBIT_COMBAT(전장 작전 60초): 플레이어가 직접 조종(피치/롤/스로틀/채프·플레어 회피)하며 DL 버블을 이동!
      if (W.mpIsAwacs && W.player && W.player.alive && W.player.isAwacsPlayer && myAw) {
        const sign = myTeam === 'BLUE' ? 1 : -1;
        const P = W.player;
        const prevPhase = myAw.phase;
        if (myAw.phase === 'ORBIT_COMBAT') {
          if (!myAw._manualNoticeDone) {
            myAw._manualNoticeDone = true;
            if (typeof call === 'function') call(W, '🎮 전장 진입 완료 — AWACS 수동 조종 활성화! (기동·채프/플레어 회피 가능)', '#54f0a0');
          }
          myAw.pos = P.pos.slice();
          myAw.vel = P.vel.slice();
          myAw.f = P.f ? P.f.slice() : myAw.f;
          myAw.r = P.r ? P.r.slice() : myAw.r;
          myAw.u = P.u ? P.u.slice() : myAw.u;
        } else {
          myAw._manualNoticeDone = false;
          stepAwacsKinematics(myAw, sign, dt, true);
          P.pos = myAw.pos.slice();
          P.vel = myAw.vel.slice();
          P.f = myAw.f.slice();
          P.r = myAw.r.slice();
          P.u = myAw.u.slice();
          P.w = [0, 0, 0];
          P.g = 1.0;
          P.aoa = 0;
          P.thr = 0.72;
          if (myAw.phase === 'DIVE_IN' || myAw.phase === 'CLIMB_OUT') {
            W.camShake = Math.max(W.camShake || 0, myAw.phase === 'DIVE_IN' ? 0.14 : 0.09);
          }
          if (prevPhase === 'DIVE_IN' && myAw.phase === 'ORBIT_COMBAT' && typeof call === 'function') {
            myAw._manualNoticeDone = true;
            call(W, '🎮 전장 진입 완료 — AWACS 수동 조종 활성화! (기동·채프/플레어 회피 가능)', '#54f0a0');
          }
        }
      }
    }
  }

  function triggerAwacsSkillLocal(skillKey) {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer || W.mpMode !== 'CAPITAL_CONQUEST') return;
    if (!W.mpIsAwacs) {
      if (typeof msg === 'function') msg(W, 'AWACS 지휘관 전용 스킬입니다.', 2.4);
      return;
    }
    const cd = W.mpAwacsCd || (W.mpAwacsCd = { hvt: 0, resupply: 0, dlBoost: 0 });
    const myTeam = W.mpTeam || 'BLUE';
    let payload = { type: 'awacs:skill', skill: skillKey, team: myTeam };

    if (skillKey === 'HVT') {
      if (cd.hvt > 0) { if (typeof msg === 'function') msg(W, `고가치 목표 설정 쿨다운: ${Math.ceil(cd.hvt)}초`, 1.8); return; }
      const P = W.player;
      const aliveEnemies = (W.escorts || []).filter((e) => e.alive);
      if (!aliveEnemies.length) { if (typeof msg === 'function') msg(W, '지정할 적기가 없습니다.', 1.8); return; }
      let pick = (P && P.radar && P.radar.tgt != null) ? aliveEnemies.find((e) => e.id === P.radar.tgt) : null;
      if (!pick) pick = aliveEnemies.sort((a, b) => V.dist(a.pos, P.pos) - V.dist(b.pos, P.pos))[0];
      cd.hvt = 45.0;
      payload.targetId = pick.peerId || pick.id;
      payload.targetName = pick.callsign || pick.code || 'HOSTILE';
    } else if (skillKey === 'RESUPPLY') {
      if (cd.resupply > 0) { if (typeof msg === 'function') msg(W, `무장 재보급 쿨다운: ${Math.ceil(cd.resupply)}초`, 1.8); return; }
      cd.resupply = 120.0;
    } else if (skillKey === 'DIRECT_ORDER') {
      const allies = [...(W.allies || [])].filter((a) => a.alive);
      W._awacsOrderIdx = ((W._awacsOrderIdx || 0) + 1) % Math.max(1, allies.length + 1);
      const targetAlly = allies[W._awacsOrderIdx - 1] || null;
      payload.targetName = targetAlly ? (targetAlly.callsign || targetAlly.code || 'ALLY') : '전 아군 편대';
      payload.orderText = '중앙 레이더 공역 장악 및 적 HVT 집중 요격!';
    } else if (skillKey === 'DL_BOOST') {
      if (cd.dlBoost > 0) { if (typeof msg === 'function') msg(W, `DL 강화 쿨다운: ${Math.ceil(cd.dlBoost)}초`, 1.8); return; }
      cd.dlBoost = 90.0;
    } else {
      return;
    }

    if (MP_STATE.connected) sendWs(payload);
    applyAwacsSkillEvent(W, payload);
  }

  function applyAwacsSquadOrderEvent(W, ev) {
    if (!W || !ev || !ev.orderKey) return;
    if (!W.mpSquadOrders) W.mpSquadOrders = {};
    const orderLabels = {
      A2A: '공대공 교전 명령 (적 전투기 최우선 요격)',
      A2G: '공대지 타격 명령 (멀티롤·공격·폭격기 본진/방공 타격)',
      CAPTURE: '중앙 레이더 점령 명령 (중앙 공역 집결)',
      ESCORT_AWACS: 'AWACS 지휘관기 밀착 호위 명령 (AWACS 전장 진입 연동)',
    };
    const sqId = ev.squadId || 'ALL';
    const sqName = ev.squadName || '전 편대';
    const desc = ev.customText || orderLabels[ev.orderKey] || ev.orderKey;
    W.mpSquadOrders[sqId] = { orderKey: ev.orderKey, squadName: sqName, text: desc, t: W.t + 45.0 };
    W.mpDirectOrder = { targetName: sqName, text: desc, orderKey: ev.orderKey, t: W.t + 12.0 };
    if (typeof call === 'function') call(W, `⚡ AWACS 지령 [${sqName}]: ${desc}`, '#58e8ff');
    if (typeof msg === 'function') msg(W, `AWACS 편대 지령 [${sqName}] → ${desc} (AI 편대원은 현재 기동 완료 후 즉시 수행)`, 3.6);
  }

  function sendAwacsSquadOrderLocal(orderKey, customText) {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer || W.mpMode !== 'CAPITAL_CONQUEST' || !W.mpIsAwacs) return;
    const squads = Array.isArray(W.mpSquadrons) ? W.mpSquadrons : [];
    const idx = clamp(W.mpAwacsSelSquadIdx || 0, 0, Math.max(0, squads.length - 1));
    const sq = squads[idx] || { id: 'ALL', name: '전 편대', leaderIsAi: true };
    const payload = {
      type: 'awacs:squad_order',
      team: W.mpTeam || 'BLUE',
      squadId: sq.id,
      squadName: sq.name,
      orderKey,
      customText: customText || '',
    };
    if (MP_STATE.connected) sendWs(payload);
    applyAwacsSquadOrderEvent(W, payload);
    // [본인 기체 호위 명령] 사용 시 자동으로 AWACS 저공/전장 진입 스킬([F4] DL 강화)을 사용한 것으로 판정!
    if (orderKey === 'ESCORT_AWACS') {
      const myTeam = W.mpTeam || 'BLUE';
      const myAw = W.mpAwacs && W.mpAwacs[myTeam];
      if (myAw && !myAw.deployed) {
        triggerAwacsSkillLocal('DL_BOOST');
      }
    }
  }

  function cycleAwacsTargetSquadLocal() {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer || W.mpMode !== 'CAPITAL_CONQUEST' || !W.mpIsAwacs) return;
    const squads = Array.isArray(W.mpSquadrons) ? W.mpSquadrons : [];
    if (!squads.length) {
      triggerAwacsSkillLocal('DIRECT_ORDER');
      return;
    }
    W.mpAwacsSelSquadIdx = ((W.mpAwacsSelSquadIdx || 0) + 1) % squads.length;
    const sq = squads[W.mpAwacsSelSquadIdx];
    const modeTag = sq.leaderIsAi ? '[AI 편대장 · 빠른명령 자동선택: 6공대공 / 7공대지 / 8점령 / 9호위]' : '[유저 편대장 · 채팅/빠른명령(6~9) 가능]';
    if (typeof call === 'function') call(W, `📡 지령 대상 편대: ${sq.name} (★${sq.leaderCallsign}) ${modeTag}`, '#58e8ff');
  }

  // 전 유저 공용 병과별 빠른 무전 핑 테이블 ([T] 키로 열기 -> [1~4] 즉시 전송)
  const MP_ROLE_PINGS = {
    FIGHTER: [
      { kind: 'COVER',   text: '적기 교전 중 — 엄호 요청!' },
      { kind: 'BVR',     text: 'BVR 락온 완료 · 요격 진입!' },
      { kind: 'REFUEL',  text: '연료 부족 — 공중급유기 귀환 중' },
      { kind: 'AWACS',   text: '적 AWACS 발견! 요격 지원 요망!' },
    ],
    MULTIROLE: [
      { kind: 'CAPTURE', text: '중앙 레이더 점령 지원 진입!' },
      { kind: 'SEAD',    text: '공대지·방공망(SEAD) 타격 돌입!' },
      { kind: 'REARM',   text: '레이더 활주로 재무장 귀환 중' },
      { kind: 'COVER',   text: '교전 중 — 편대 엄호 요청!' },
    ],
    ATTACK: [
      { kind: 'ASM',     text: '⚡ ASM 본진 고속 침투 개시! 엄호 요망!' },
      { kind: 'SAM',     text: '적 방공망(SAM) 제압 요청!' },
      { kind: 'REARM',   text: '폭탄 소진 — 활주로 재보급 귀환 중' },
      { kind: 'COVER',   text: '적 요격기 접근 — 긴급 호위 요청!' },
    ],
    SPECIAL: [
      { kind: 'EW',      text: '📡 적 레이더·방공망 재밍 전개 중!' },
      { kind: 'AWACS',   text: '적 AWACS 고속 요격 돌입!' },
      { kind: 'COVER',   text: '특수기 호위 요청!' },
      { kind: 'REFUEL',  text: '연료·무장 재보급 귀환 중' },
    ],
    AWACS: [
      { kind: 'CAPTURE', text: '전군 중앙 레이더 공역 집결!' },
      { kind: 'HVT',     text: '지정된 HVT 최우선 격추!' },
      { kind: 'ESCORT',  text: 'AWACS 전장 진입 — 즉시 호위 요망!' },
      { kind: 'ASM',     text: '본진 타격 개방 — JTAC 지정 루트로 ASM 돌파!' },
    ],
  };

  function getMyPingRoleKey(W) {
    if (W && W.mpIsAwacs) return 'AWACS';
    const k = (W && W.player && W.player.ac && W.player.ac.key) || MP_STATE.selectedAc || 'f16';
    if (['mig31', 'mig31k', 'f14d', 'pakdp', 'ea18g', 'j16d', 'tornado_ecr', 'f35c_nuke', 'ac130'].includes(k)) return 'SPECIAL';
    const r = getRoleMetaForAc(k);
    if (r === 'ATTACK' || r === 'BOMBER' || r === 'LINDWURM') return 'ATTACK';
    if (r === 'MULTIROLE') return 'MULTIROLE';
    return 'FIGHTER';
  }

  function getMyRolePingsLocal(W) {
    return MP_ROLE_PINGS[getMyPingRoleKey(W)] || MP_ROLE_PINGS.FIGHTER;
  }

  function toggleRadioPingMenuLocal() {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer) return;
    W.mpPingMenuOpen = !W.mpPingMenuOpen;
  }

  function sendRadioPingLocal(idx) {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer) return;
    const list = getMyRolePingsLocal(W);
    const item = list[clamp(idx | 0, 0, list.length - 1)];
    if (!item) return;
    W.mpPingMenuOpen = false;
    const P = W.player;
    const payload = {
      type: 'mp:ping',
      kind: item.kind,
      text: item.text,
      pos: (P && P.pos) ? P.pos.map((n) => Math.round(n)) : [0, 2000, 0],
    };
    if (MP_STATE.connected) sendWs(payload);
  }

  function sendAwacsPingLocal(kind, pos, label) {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer || !W.mpIsAwacs) return false;
    const validKind = ['CAP', 'SEAD', 'CAS', 'HELI_SUPPORT', 'RUNWAY_REPAIR', 'EVENT'].includes(kind) ? kind : 'CAP';
    const payload = {
      type: 'awacs:ping',
      kind: validKind,
      pos: Array.isArray(pos) ? pos.map((n) => Math.round(n)) : [0, 1500, 0],
      label: label || undefined,
    };
    if (MP_STATE.connected) sendWs(payload);
    return true;
  }

  function sendMapWaypointPingLocal(wx, wz) {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer || !W.mpIsAwacs) return;
    const kind = W.mpAwacsPingKind || 'CAP';
    sendAwacsPingLocal(kind, [Math.round(wx), 1500, Math.round(wz)]);
  }

  function getCmdChatChannelsLocal(W) {
    if (!W || !W.isMultiplayer) return [];
    if (W.mpIsAwacs) {
      const list = [{ scope: 'TEAM', squadId: null, squadName: '전체 아군', label: 'AWACS → 전체 아군' }];
      const squads = Array.isArray(W.mpSquadrons) ? W.mpSquadrons : [];
      for (const sq of squads) {
        list.push({ scope: 'SQUAD', squadId: sq.id, squadName: sq.name, label: `AWACS → ${sq.name} 편대` });
      }
      return list;
    }
    if (W.mpIsSquadLeader) {
      const sqName = W.mpSquadName || '내 편대';
      return [{ scope: 'SQUAD', squadId: W.mpSquadId || 'MY_SQUAD', squadName: sqName, label: `편대장 → ${sqName} 편대` }];
    }
    return [];
  }

  function submitInGameCmdChatLocal(W) {
    if (!W || !W.isMultiplayer) return false;
    const txt = String(W.mpChatText || '').trim();
    if (!txt) return false;
    const chans = getCmdChatChannelsLocal(W);
    if (!chans.length) return false;
    const ch = chans[clamp(W.mpChatChannelIdx || 0, 0, chans.length - 1)];
    if (!ch) return false;
    if (MP_STATE.connected) {
      sendWs({
        type: 'cmd:chat',
        scope: ch.scope,
        squadId: ch.squadId,
        squadName: ch.squadName,
        text: txt.slice(0, 140),
      });
    }
    return true;
  }

  // =========================================================================
  // 컨퀘스트 AWACS 기지 대공 직접 조작 체계 (진영별 CIWS + 특수 SAM + 킨잘 ABM)
  // =========================================================================
  const MP_BASE_AA_SPECS = {
    e737: {
      faction: '서방 연합 (Link-16)',
      ciws: {
        name: 'Phalanx Mk 15 Block 1B',
        short: 'PHALANX 20mm',
        caliber: '20mm 6연장',
        range: 2500,
        muzzle: 1150,
        rate: 55,
        dmg: 12,
        mslDmg: 38,
        spread: 0.011,
        heatPerSec: 28,
        coolPerSec: 26,
        overheatLockT: 4.0,
        hasShortSam: false,
      },
      sam: {
        name: 'MIM-104F PAC-3 MSE',
        short: 'PAC-3 MSE',
        desc: '히트투킬 능동 ARH · 다표적 · 킨잘 ABM 최강',
        range: 26000,
        abmRange: 22000,
        ammoMax: 6,
        reloadT: 26.0,
        fireCd: 1.4,
        vmax: 1480,
        acc: 420,
        burn: 12,
        life: 32,
        dmg: 88,
        mslDmg: 160,
        fuze: 18,
        gmax: 55,
        turn: 70,
        abmPk: 0.68,
        mslPk: 0.65,
        jamResist: 0.55,
        guidance: 'ARH',
      },
    },
    a100: {
      faction: '동구 연합 (TKS-2)',
      ciws: {
        name: 'Pantsir-S1 (2A38M ×2)',
        short: 'PANTSIR-S1 30mm',
        caliber: '30mm 쌍열 근접신관 + 57E6-E',
        range: 3500,
        muzzle: 980,
        rate: 24,
        dmg: 30,
        mslDmg: 52,
        spread: 0.015,
        heatPerSec: 36,
        coolPerSec: 18,
        overheatLockT: 9.5, // 극단적 장전/냉각 공백 (무력화 9.5초)
        hasShortSam: true,
        shortSam: {
          name: '57E6-E 단거리 SAM',
          short: '57E6-E',
          range: 12000,
          ammoMax: 4,
          reloadT: 40.0, // 4발 소진 시 40초 무력화 공백
          fireCd: 1.1,
          vmax: 1300,
          acc: 390,
          burn: 7,
          life: 18,
          dmg: 76,
          mslDmg: 130,
          fuze: 20,
          gmax: 45,
          turn: 62,
          mslPk: 0.52,
        },
      },
      sam: {
        name: 'S-400 (9M96E2 / 48N6E3)',
        short: 'S-400',
        desc: '초장거리 · TVC 급선회 · 조기 2차 ABM 가능',
        range: 36000,
        abmRange: 32000,
        ammoMax: 4,
        reloadT: 30.0,
        fireCd: 2.2,
        vmax: 1650,
        acc: 460,
        burn: 15,
        life: 40,
        dmg: 105,
        mslDmg: 170,
        fuze: 24,
        gmax: 58,
        turn: 72,
        abmPk: 0.52,
        mslPk: 0.58,
        jamResist: 0.45,
        guidance: 'SARH/DL',
      },
    },
    kj2000: {
      faction: '중국 연합 (JIDS)',
      ciws: {
        name: 'H/PJ-11 (Type 1130)',
        short: 'H/PJ-11 30mm',
        caliber: '30mm 11연장 초고속',
        range: 3000,
        muzzle: 1050,
        rate: 72,
        dmg: 16,
        mslDmg: 44,
        spread: 0.017,
        heatPerSec: 52, // 순간 탄막 최강 / 과열 매우 빠름
        coolPerSec: 22,
        overheatLockT: 6.2,
        hasShortSam: false,
      },
      sam: {
        name: 'HQ-9B (듀얼 시커)',
        short: 'HQ-9B',
        desc: '레이더+광학/IR 듀얼 시커 · 재밍 저항 최상',
        range: 30000,
        abmRange: 26000,
        ammoMax: 4,
        reloadT: 32.0,
        fireCd: 2.4,
        vmax: 1420,
        acc: 400,
        burn: 13,
        life: 35,
        dmg: 92,
        mslDmg: 155,
        fuze: 20,
        gmax: 52,
        turn: 66,
        abmPk: 0.56,
        mslPk: 0.60,
        jamResist: 0.90,
        guidance: 'DUAL-IR/ARH',
      },
    },
  };

  function getBaseAaSpecForWorld(W) {
    const myTeam = (W && W.mpTeam) || 'BLUE';
    const awKey = (W && W.mpAwacs && W.mpAwacs[myTeam] && W.mpAwacs[myTeam].awacsType)
      || (W && W.mpAwacsType)
      || (myTeam === 'RED' ? 'a100' : 'e737');
    return MP_BASE_AA_SPECS[awKey] || MP_BASE_AA_SPECS.e737;
  }

  function getFriendlyBaseAaPos(W) {
    const myTeam = (W && W.mpTeam) || 'BLUE';
    const cq = (W && W.mpMatch && W.mpMatch.conquest) || (MP_STATE.room && MP_STATE.room.match && MP_STATE.room.match.conquest);
    const b = cq && cq.bases && cq.bases[myTeam];
    if (b && Array.isArray(b.pos)) {
      const th = (typeof terrainH === 'function') ? Math.max(0, terrainH(b.pos[0], b.pos[2])) : 0;
      return [b.pos[0], th + (cq.isNaval ? 36 : 48), b.pos[2]];
    }
    const sign = myTeam === 'BLUE' ? 1 : -1;
    const z = sign * 28000;
    const th = (typeof terrainH === 'function') ? Math.max(0, terrainH(0, z)) : 0;
    return [0, th + 48, z];
  }

  function isEnemyAsmThreatActive(W) {
    const myTeam = (W && W.mpTeam) || 'BLUE';
    const cq = (W && W.mpMatch && W.mpMatch.conquest) || (MP_STATE.room && MP_STATE.room.match && MP_STATE.room.match.conquest);
    if (!cq) return false;
    if (cq.isNaval) {
      const aliveEsc = cq.aliveEscorts && cq.aliveEscorts[myTeam];
      return aliveEsc != null ? aliveEsc <= 0 : false;
    }
    const rs = cq.radarSite;
    return !!(rs && rs.owner && rs.owner !== myTeam);
  }

  function ensureMpBaseAaState(W) {
    if (!W) return null;
    const spec = getBaseAaSpecForWorld(W);
    if (!W.mpBaseAa) {
      const myTeam = W.mpTeam || 'BLUE';
      W.mpBaseAa = {
        active: false,
        mode: 'CIWS', // 'CIWS' | 'SAM'
        factionKey: (W.mpAwacsType || (myTeam === 'RED' ? 'a100' : 'e737')),
        spec,
        pos: getFriendlyBaseAaPos(W),
        yaw: myTeam === 'BLUE' ? Math.PI : 0, // 전장 중앙을 향함
        pitch: 0.16,
        flir: false,
        samZoom: false,
        firing: false,
        heat: 0,
        overheated: false,
        coolT: 0,
        ciwsAcc: 0,
        shortSamAmmo: spec.ciws.hasShortSam ? spec.ciws.shortSam.ammoMax : 0,
        shortSamReloadT: 0,
        shortSamFireCd: 0,
        samAmmo: spec.sam.ammoMax,
        samReloadT: 0,
        samFireCd: 0,
        abmCd: 0,
        hp: 420,
        hpMax: 420,
        repairT: 0,
        lockTgt: null,
        lastAbmAlertT: 0,
      };
    } else {
      W.mpBaseAa.spec = spec;
      W.mpBaseAa.pos = getFriendlyBaseAaPos(W);
    }
    return W.mpBaseAa;
  }

  function canUseAwacsBaseAa(W) {
    if (!W || !W.isMultiplayer || W.mpMode !== 'CAPITAL_CONQUEST') {
      return { ok: false, reason: '컨퀘스트(공방전) 모드에서만 사용할 수 있습니다.' };
    }
    if (!W.mpIsAwacs) {
      return { ok: false, reason: 'AWACS 지휘관만 기지 대공을 조작할 수 있습니다.' };
    }
    const myTeam = W.mpTeam || 'BLUE';
    const myAw = W.mpAwacs && W.mpAwacs[myTeam];
    const inLowAltSupport = !!(myAw && (myAw.deployed || (myAw.phase && myAw.phase !== 'STANDOFF')));
    if (inLowAltSupport) {
      return { ok: false, reason: '저공 지원(DL 강화) 중에는 기지 대공을 조작할 수 없습니다.' };
    }
    if (!isEnemyAsmThreatActive(W)) {
      const cqNavRef = (W.mpMatch && W.mpMatch.conquest) || (MP_STATE.room && MP_STATE.room.match && MP_STATE.room.match.conquest);
      const blockedByNaval = !!(cqNavRef && cqNavRef.isNaval);
      return {
        ok: false,
        reason: blockedByNaval
          ? '아군 구축함이 남아 있을 때는 기지 대공망을 가동할 수 없습니다.'
          : '레이더 사이트 점령 도중에는 기지 대공망을 가동할 수 없습니다.',
      };
    }
    const aa = ensureMpBaseAaState(W);
    if (aa && aa.repairT > 0) {
      return { ok: false, reason: `기지 대공 포대 수리 중 (${Math.ceil(aa.repairT)}초 후 복구)` };
    }
    return { ok: true, reason: '' };
  }

  function collectBaseAaTargets(W, maxRange, opts) {
    const aa = ensureMpBaseAaState(W);
    if (!aa) return [];
    const forSam = !!(opts && opts.forSam);
    const pos = aa.pos;
    const out = [];
    // 1) 적 접근 미사일 (킨잘 최우선, 대함/순항/ARM/AGM 등 — 유도폭탄은 SAM 락온 불가!)
    const mslPools = [W.kh47s, W.ashms, W.kh31ps, W.kh69s, W.agms, W.kh59s, W.kh29s];
    for (const pool of mslPools) {
      for (const m of (pool || [])) {
        if (!m || !m.alive) continue;
        if (m.owner && m.owner.team && m.owner.team === W.mpTeam) continue;
        if (m.owner === W.player) continue;
        const d = V.dist(pos, m.pos);
        if (d <= maxRange) out.push({ ent: m, d, isMsl: true, isGuidedBomb: false, isNukeBomb: false, isKinzhal: m.type === 'kh47', noSamLock: false });
      }
    }
    // 1.5) 적 유도 폭탄 (SDB/JDAM/KAB/MOP/B61 핵폭탄 등 — 대공미사일 락온 불가, 수동 조준 + 리드각 표시 전용, 무유도 폭탄 제외)
    if (!forSam) {
      const guidedPools = [W.sdbs, W.bombs];
      for (const pool of guidedPools) {
        for (const bm of (pool || [])) {
          if (!bm || !bm.alive) continue;
          if (pool === W.bombs && (typeof isGuidedBombObj !== 'function' || !isGuidedBombObj(bm))) continue;
          if (bm.owner && bm.owner.team && bm.owner.team === W.mpTeam) continue;
          if (bm.owner === W.player) continue;
          const d = V.dist(pos, bm.pos);
          if (d <= maxRange) {
            const isNuke = (typeof isNukeBombObj === 'function') ? isNukeBombObj(bm) : !!(bm.isNuke || bm.type === 'b61' || bm.type === 'b61_13');
            out.push({ ent: bm, d, isMsl: false, isGuidedBomb: true, isNukeBomb: isNuke, isKinzhal: false, noSamLock: true });
          }
        }
      }
    }
    // 2) 적 항공기 (AI 봇 + 적 유저 — 원격 적대 유저도 W.escorts에 포함)
    for (const e of (W.escorts || [])) {
      if (!e || !e.alive) continue;
      if (e.mpBotTeam && e.mpBotTeam === W.mpTeam) continue;
      const d = V.dist(pos, e.pos);
      if (d <= maxRange) out.push({ ent: e, d, isMsl: false, isGuidedBomb: false, isNukeBomb: false, isKinzhal: false, noSamLock: false });
    }
    out.sort((a, b) => {
      if (a.isNukeBomb !== b.isNukeBomb) return a.isNukeBomb ? -1 : 1;
      if (a.isKinzhal !== b.isKinzhal) return a.isKinzhal ? -1 : 1;
      if (a.isMsl !== b.isMsl) return a.isMsl ? -1 : 1;
      if (a.isGuidedBomb !== b.isGuidedBomb) return a.isGuidedBomb ? -1 : 1;
      return a.d - b.d;
    });
    return out;
  }

  function spawnBaseAaSamProjectile(W, aa, tgtEnt, samCfg, opts) {
    if (!W || !aa || !tgtEnt || !tgtEnt.alive) return false;
    const o = opts || {};
    const startPos = [aa.pos[0], aa.pos[1] + 6, aa.pos[2]];
    const dir = V.norm(V.sub(tgtEnt.pos, startPos));
    const initVel = V.mul(dir, Math.max(220, samCfg.vmax * 0.35));
    const wSpec = {
      name: samCfg.name,
      vmax: samCfg.vmax,
      acc: samCfg.acc,
      burn: samCfg.burn,
      coastDecel: 18,
      minSpd: 180,
      life: samCfg.life,
      dmg: samCfg.dmg,
      mslDmg: samCfg.mslDmg,
      fuze: samCfg.fuze,
      gmax: samCfg.gmax,
      turn: samCfg.turn,
      mslGmax: Math.max(samCfg.gmax, 62),
      mslTurn: Math.max(samCfg.turn, 82),
      fov: 55,
      mslFov: 60,
      seekerRange: 12000,
      terrainLook: 180,
      terrainMargin: 8,
      abmCpaR: 58,
    };
    if (!W.sams) W.sams = [];
    W.sams.push({
      id: Date.now() + Math.random(),
      pos: startPos,
      vel: initVel,
      tgt: tgtEnt,
      orig: tgtEnt,
      w: wSpec,
      site: null,
      sitePos: startPos.slice(),
      t: 0,
      tick: 0.05,
      supT: 0,
      zeroP: 0,
      la: 0,
      lost: false,
      active: samCfg.guidance === 'ARH' || !!o.isAbm,
      radiating: true,
      alive: true,
      friendly: true,
      isBaseSam: true,
      isAbm: !!o.isAbm,
      pkOverride: o.pkOverride != null ? o.pkOverride : (tgtEnt.type === 'kh47' ? samCfg.abmPk : samCfg.mslPk),
      trail: [],
    });
    if (MP_STATE.connected) {
      sendWs({
        type: 'awacs:base_aa_fire',
        kind: o.isAbm ? 'ABM' : (o.isShort ? 'SHORT_SAM' : 'SAM'),
        team: W.mpTeam || 'BLUE',
        wpnName: samCfg.name,
        pos: startPos.map((n) => Math.round(n)),
        targetId: tgtEnt.mpId || tgtEnt.id || null,
      });
    }
    return true;
  }

  function toggleAwacsBaseAaLocal() {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer || W.mpMode !== 'CAPITAL_CONQUEST') return;
    if (!W.mpIsAwacs) {
      // 비-AWACS 플레이어가 누른 경우 기존 안내 유지
      if (typeof msg === 'function') msg(W, 'AWACS 지휘관만 [F5]로 기지 대공 화면에 진입할 수 있습니다.', 2.2);
      return;
    }
    const aa = ensureMpBaseAaState(W);
    if (aa.active) {
      aa.active = false;
      aa.firing = false;
      if (typeof view !== 'undefined' && view) view.map = true;
      try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) {}
      if (typeof call === 'function') call(W, '📡 AWACS 관제 화면 복귀 (기지 대공 AI 자동 방어 전환)', '#58e8ff');
      return;
    }
    const chk = canUseAwacsBaseAa(W);
    if (!chk.ok) {
      if (typeof msg === 'function') msg(W, chk.reason, 2.6);
      return;
    }
    aa.active = true;
    aa.firing = false;
    aa.pos = getFriendlyBaseAaPos(W);
    aa.yaw = (W.mpTeam || 'BLUE') === 'BLUE' ? Math.PI : 0;
    aa.pitch = 0.16;
    if (typeof view !== 'undefined' && view) view.map = false;
    if (typeof call === 'function') {
      call(W, `🛡 기지 대공 사통 진입 [${aa.spec.ciws.short} / ${aa.spec.sam.short}] — [1]CIWS [2]특수SAM [F]FLIR [F5]복귀`, '#4df0c0');
    }
  }

  function setBaseAaModeLocal(mode) {
    const W = getActiveWorld();
    const aa = W && W.mpBaseAa;
    if (!aa || !aa.active) return;
    const next = mode === 'SAM' ? 'SAM' : 'CIWS';
    if (aa.mode === next) return;
    aa.mode = next;
    aa.firing = false;
    if (next === 'CIWS') aa.samZoom = false; // CIWS는 줌 기능 없음
    if (typeof call === 'function') {
      call(W, next === 'SAM'
        ? `🎯 특수 SAM 모드 [${aa.spec.sam.short}] — 킨잘 ABM 자동 요격 활성!`
        : `🔫 CIWS 모드 [${aa.spec.ciws.short}] — 사거리 내 리드 조준원 표시${aa.spec.ciws.hasShortSam ? ' · 우클릭 57E6-E 발사' : ''}`,
        next === 'SAM' ? '#ffd166' : '#4df0c0');
    }
  }

  function cycleBaseAaTargetLocal() {
    const W = getActiveWorld();
    const aa = W && W.mpBaseAa;
    if (!aa || !aa.active) return;
    const list = collectBaseAaTargets(W, aa.spec.sam.range, { forSam: true });
    if (!list.length) { aa.lockTgt = null; return; }
    const curIdx = list.findIndex((x) => x.ent === aa.lockTgt);
    aa.lockTgt = list[(curIdx + 1) % list.length].ent;
  }

  function fireBaseAaSamLocal() {
    const W = getActiveWorld();
    const aa = W && W.mpBaseAa;
    if (!aa || !aa.active || aa.mode !== 'SAM') return;
    if (aa.repairT > 0) return;
    const sam = aa.spec.sam;
    if (aa.samReloadT > 0 || aa.samAmmo <= 0) {
      if (typeof msg === 'function') msg(W, `${sam.short} 재장전 중 (${Math.ceil(aa.samReloadT)}초)`, 1.5);
      return;
    }
    if (aa.samFireCd > 0) return;
    if (!aa.lockTgt || !aa.lockTgt.alive || V.dist(aa.pos, aa.lockTgt.pos) > sam.range) {
      const list = collectBaseAaTargets(W, sam.range, { forSam: true });
      aa.lockTgt = list.length ? list[0].ent : null;
    }
    if (!aa.lockTgt) {
      if (typeof msg === 'function') msg(W, `${sam.short}: 사거리 내 락온 표적 없음`, 1.4);
      return;
    }
    if (spawnBaseAaSamProjectile(W, aa, aa.lockTgt, sam, { isAbm: aa.lockTgt.type === 'kh47' })) {
      aa.samAmmo--;
      aa.samFireCd = sam.fireCd;
      if (aa.samAmmo <= 0) aa.samReloadT = sam.reloadT;
      if (typeof call === 'function') call(W, `🚀 ${sam.short} 발사! (잔탄 ${aa.samAmmo}/${sam.ammoMax})`, '#ffd166');
    }
  }

  function firePantsirShortSamLocal() {
    const W = getActiveWorld();
    const aa = W && W.mpBaseAa;
    if (!aa || !aa.active || aa.mode !== 'CIWS') return;
    if (!aa.spec.ciws.hasShortSam) return;
    const sSam = aa.spec.ciws.shortSam;
    if (aa.shortSamReloadT > 0 || aa.shortSamAmmo <= 0) {
      if (typeof msg === 'function') msg(W, `${sSam.short} 장전 공백 (${Math.ceil(aa.shortSamReloadT)}초)`, 1.6);
      return;
    }
    if (aa.shortSamFireCd > 0) return;
    // 조준선 근처 표적 우선 선택 (유도폭탄은 대공미사일 락온 불가)
    const lookDir = [Math.sin(aa.yaw) * Math.cos(aa.pitch), Math.sin(aa.pitch), Math.cos(aa.yaw) * Math.cos(aa.pitch)];
    const list = collectBaseAaTargets(W, sSam.range, { forSam: true });
    let best = null, bestScore = 999;
    for (const item of list) {
      const toTgt = V.norm(V.sub(item.ent.pos, aa.pos));
      const ang = Math.acos(clamp(V.dot(lookDir, toTgt), -1, 1));
      if (ang < 24 * D2R && ang < bestScore) { bestScore = ang; best = item.ent; }
    }
    if (!best && list.length) best = list[0].ent;
    if (!best) {
      if (typeof msg === 'function') msg(W, `${sSam.short}: 조준 범위 내 표적 없음`, 1.4);
      return;
    }
    if (spawnBaseAaSamProjectile(W, aa, best, sSam, { isShort: true, pkOverride: sSam.mslPk })) {
      aa.shortSamAmmo--;
      aa.shortSamFireCd = sSam.fireCd;
      if (aa.shortSamAmmo <= 0) {
        aa.shortSamReloadT = sSam.reloadT;
        if (typeof call === 'function') call(W, `⚠ ${sSam.short} 전탄 소진 — 40초 재장전 공백 진입!`, '#ff6b6b');
      } else if (typeof call === 'function') {
        call(W, `🚀 판치르 ${sSam.short} 발사! (잔탄 ${aa.shortSamAmmo}/${sSam.ammoMax})`, '#ff9f43');
      }
    }
  }

  function stepMpBaseAa(W, dt) {
    if (!W || !W.isMultiplayer || W.mpMode !== 'CAPITAL_CONQUEST' || !W.mpIsAwacs) return;
    const aa = ensureMpBaseAaState(W);
    if (!aa) return;
    const spec = aa.spec;
    const ciws = spec.ciws;
    const sam = spec.sam;

    // 쿨타임 / 재장전 타이머 갱신
    if (aa.repairT > 0) {
      aa.repairT = Math.max(0, aa.repairT - dt);
      if (aa.repairT <= 0) {
        aa.hp = aa.hpMax;
        if (typeof call === 'function') call(W, '🔧 기지 대공 포대 수리 완료 — [F5] 조작 가능!', '#54f0a0');
      }
    }
    if (aa.samFireCd > 0) aa.samFireCd = Math.max(0, aa.samFireCd - dt);
    if (aa.abmCd > 0) aa.abmCd = Math.max(0, aa.abmCd - dt);
    if (aa.shortSamFireCd > 0) aa.shortSamFireCd = Math.max(0, aa.shortSamFireCd - dt);
    if (aa.samReloadT > 0) {
      aa.samReloadT = Math.max(0, aa.samReloadT - dt);
      if (aa.samReloadT <= 0) aa.samAmmo = sam.ammoMax;
    }
    if (ciws.hasShortSam && aa.shortSamReloadT > 0) {
      aa.shortSamReloadT = Math.max(0, aa.shortSamReloadT - dt);
      if (aa.shortSamReloadT <= 0) aa.shortSamAmmo = ciws.shortSam.ammoMax;
    }

    // CIWS 과열/냉각 처리
    if (aa.overheated) {
      aa.coolT = Math.max(0, aa.coolT - dt);
      aa.heat = Math.max(0, (aa.coolT / ciws.overheatLockT) * 100);
      if (aa.coolT <= 0) {
        aa.overheated = false;
        aa.heat = 0;
        if (aa.active && typeof call === 'function') call(W, `✅ ${ciws.short} 냉각/재장전 완료`, '#4df0c0');
      }
    } else if (!aa.firing || !aa.active || aa.mode !== 'CIWS') {
      aa.heat = Math.max(0, aa.heat - ciws.coolPerSec * dt);
    }

    // 대공 화면 유지 조건 체크 (저공 지원 진입 / 레이더 재탈환 / 포대 파괴 시 강제 복귀)
    if (aa.active) {
      const chk = canUseAwacsBaseAa(W);
      if (!chk.ok) {
        aa.active = false;
        aa.firing = false;
        if (typeof view !== 'undefined' && view) view.map = true;
        if (typeof call === 'function') call(W, `📡 AWACS 화면 강제 복귀: ${chk.reason}`, '#ff9f43');
        return;
      }

      // 1) CIWS 수동 사격 (mode === 'CIWS', 과열 중 불가)
      if (aa.mode === 'CIWS' && aa.firing && !aa.overheated) {
        aa.heat = Math.min(100, aa.heat + ciws.heatPerSec * dt);
        if (aa.heat >= 100) {
          aa.overheated = true;
          aa.coolT = ciws.overheatLockT;
          aa.firing = false;
          if (typeof call === 'function') {
            call(W, `🔥 ${ciws.short} 과열/장전 공백! (${ciws.overheatLockT.toFixed(1)}초 사격 불가)`, '#ff5c5c');
          }
        } else {
          const aimDir = [Math.sin(aa.yaw) * Math.cos(aa.pitch), Math.sin(aa.pitch), Math.cos(aa.yaw) * Math.cos(aa.pitch)];
          aa.ciwsAcc += ciws.rate * dt;
          while (aa.ciwsAcc >= 1) {
            aa.ciwsAcc -= 1;
            const jit = [rsym(ciws.spread), rsym(ciws.spread), rsym(ciws.spread)];
            const fireDir = V.norm(V.add(aimDir, jit));
            if (W.bullets) {
              W.bullets.push({
                pos: [aa.pos[0], aa.pos[1] + 2.5, aa.pos[2]],
                vel: V.mul(fireDir, ciws.muzzle),
                t: 0,
                life: ciws.range / ciws.muzzle + 0.35,
                side: 0,
                friendly: true,
                dmg: ciws.dmg,
                mslDmg: ciws.mslDmg,
                isCiws: true,
                isFriendlyBaseCiws: true,
                alive: true,
                src: ciws.short,
              });
            }
          }
        }
      } else {
        aa.ciwsAcc = 0;
      }

      // 2) 특수 SAM 모드일 때: 표적 유효성 유지 + 킨잘(Kh-47M2) 자동 탄도탄 요격(ABM)!
      // (CIWS 모드이거나 AWACS 관제 화면일 때는 킨잘 ABM 비작동)
      if (aa.mode === 'SAM') {
        if (aa.lockTgt && (!aa.lockTgt.alive || V.dist(aa.pos, aa.lockTgt.pos) > sam.range)) {
          aa.lockTgt = null;
        }
        if (!aa.lockTgt) {
          const list = collectBaseAaTargets(W, sam.range, { forSam: true });
          if (list.length) aa.lockTgt = list[0].ent;
        }
        // 킨잘(Kh-47M2) 자동 요격(ABM)
        if (aa.abmCd <= 0 && aa.samReloadT <= 0 && aa.samAmmo > 0 && W.kh47s && W.kh47s.length) {
          let kinzhal = null, minD = sam.abmRange;
          for (const k of W.kh47s) {
            if (!k || !k.alive) continue;
            if (k.owner && k.owner.team === W.mpTeam) continue;
            if (k.owner === W.player) continue;
            const d = V.dist(aa.pos, k.pos);
            if (d <= minD) { minD = d; kinzhal = k; }
          }
          if (kinzhal && spawnBaseAaSamProjectile(W, aa, kinzhal, sam, { isAbm: true, pkOverride: sam.abmPk })) {
            aa.samAmmo--;
            aa.abmCd = 3.8; // S-400 등 초장거리 진영은 1차 실패 시 2차 재요격 가능
            if (aa.samAmmo <= 0) aa.samReloadT = sam.reloadT;
            if (typeof call === 'function') {
              call(W, `⚡ [ABM 자동요격] ${sam.short} → 킨잘(Kh-47M2) 요격 발사! (거리 ${(minD / 1000).toFixed(1)}km)`, '#00f0ff');
            }
          }
        }
      }
    }
  }

  // =========================================================================
  // AI AWACS 무인 자동 지휘 & AI 봇 통합 스코어보드 동기화 (플레이어 동등 판정)
  // =========================================================================
  function stepAiAwacsAndBotStats(W, dt, now) {
    if (!W || !W.isMultiplayer || W.over || !MP_STATE.connected || !MP_STATE.room) return;
    const isHost = MP_STATE.room.hostId === MP_STATE.peerId;
    if (!isHost) return;

    // 1) 컨퀘스트: 인간 AWACS가 없는 팀에 AI AWACS 자동 착임 및 주기적 지휘 스킬 가동
    if (W.mpMode === 'CAPITAL_CONQUEST') {
      if (!W._aiAwacsState) W._aiAwacsState = {};
      const srvAw = (MP_STATE.room && MP_STATE.room.awacs) || {};
      const cmds = srvAw.commander || {};
      const awTypes = srvAw.awacsType || {};
      for (const tm of ['BLUE', 'RED']) {
        const hasHumanCmd = !!(cmds[tm] && (MP_STATE.room.players || []).some((p) => p.id === cmds[tm] && p.connected !== false));
        if (hasHumanCmd) continue;
        if (!W._aiAwacsState[tm]) {
          W._aiAwacsState[tm] = {
            hvtCd: 18,
            resupCd: 55,
            dlCd: 34,
            pingCd: 24,
            score: 0,
            resupplied: 0,
            esmSec: 0,
            deaths: 0,
            wasAlive: true,
          };
        }
        const st = W._aiAwacsState[tm];
        const awEnt = W.mpAwacs && W.mpAwacs[tm];
        const awAlive = !(awEnt && awEnt.shotDown);
        if (st.wasAlive && !awAlive) st.deaths++;
        st.wasAlive = awAlive;
        if (!awAlive) continue;

        st.score += 3.2 * dt;
        st.hvtCd -= dt;
        st.resupCd -= dt;
        st.dlCd -= dt;
        st.pingCd = (st.pingCd != null ? st.pingCd : 24) - dt;

        if (st.pingCd <= 0 && W.mpMatch && W.mpMatch.conquest) {
          st.pingCd = 28;
          const cqNow = W.mpMatch.conquest;
          const myRw = cqNow.runways && cqNow.runways[tm];
          let pKind = 'CAP';
          let pPos = [0, 2000, 0];
          if (myRw && myRw.disabledT > 0 && myRw.pos) {
            pKind = 'RUNWAY_REPAIR';
            pPos = myRw.pos.slice();
          } else if (cqNow.dynamicEvent && cqNow.dynamicEvent.pos) {
            pKind = 'EVENT';
            pPos = cqNow.dynamicEvent.pos.slice();
          } else if (cqNow.radarSite && cqNow.radarSite.owner !== tm && cqNow.radarSite.pos) {
            pKind = 'SEAD';
            pPos = cqNow.radarSite.pos.slice();
          }
          if (tm === (W.mpTeam || 'BLUE')) {
            if (!Array.isArray(W.mpTacticalPings)) W.mpTacticalPings = [];
            W.mpTacticalPings = W.mpTacticalPings.filter((p) => p.kind !== pKind);
            W.mpTacticalPings.push({ id: `AI_AW_${Date.now()}`, kind: pKind, pos: pPos, label: pKind, by: `${tm}-AI-AWACS`, expiresAt: Date.now() + 30000 });
          }
        }

        if (st.hvtCd <= 0) {
          st.hvtCd = 52;
          const enemies = tm === (W.mpTeam || 'BLUE') ? (W.escorts || []) : (W.wingmen || []);
          const pick = enemies.find((e) => e && e.alive);
          if (pick) {
            const payload = { type: 'awacs:skill', skill: 'HVT', team: tm, targetId: pick.peerId || pick.id, targetName: pick.callsign || pick.code || 'HOSTILE' };
            sendWs(payload);
            applyAwacsSkillEvent(W, payload);
            st.score += 45;
          }
        }
        if (st.resupCd <= 0) {
          st.resupCd = 125;
          const payload = { type: 'awacs:skill', skill: 'RESUPPLY', team: tm };
          sendWs(payload);
          applyAwacsSkillEvent(W, payload);
          st.resupplied += 24;
          st.score += 110;
        }
        if (st.dlCd <= 0) {
          st.dlCd = 95;
          const payload = { type: 'awacs:skill', skill: 'DL_BOOST', team: tm };
          sendWs(payload);
          applyAwacsSkillEvent(W, payload);
          st.esmSec += 18;
          st.score += 80;
        }
      }
    }

    // 2) AI 봇 + AI AWACS 전적을 2.5초마다 서버로 동기화 → 통합 스코어보드/MVP 판정
    if (!W._lastBotStatsSyncMs || now - W._lastBotStatsSyncMs >= 2500) {
      W._lastBotStatsSyncMs = now;
      const botsOut = [];
      const seen = new Set();
      const collectPool = (pool, fallbackTeam) => {
        for (const e of (pool || [])) {
          if (!e || e.isRemotePlayer || e.isAwacs) continue;
          const bid = String(e.mpBotId || e.id || '');
          if (!bid || seen.has(bid)) continue;
          seen.add(bid);
          if (e._mpAiScore == null) e._mpAiScore = 0;
          if (e.alive) e._mpAiScore += 14; // 교전 생존·활동 점수 누적
          const kills = e.mpKills || e.kills || 0;
          const deaths = e.mpDeaths || (!e.alive ? 1 : 0);
          const baseDmg = e.mpBaseDmg || 0;
          const totalScore = Math.round((kills * 100) + (baseDmg * 0.25) + e._mpAiScore);
          botsOut.push({
            id: `BOT_${bid}`,
            callsign: e.callsign || e.code || e.name || 'AI WINGMAN',
            team: e.mpBotTeam || fallbackTeam,
            aircraft: String((e.ac && e.ac.key) || e.acKey || e.model || 'f16').toLowerCase(),
            kills,
            deaths,
            assists: 0,
            score: totalScore,
            baseDmg: Math.round(baseDmg),
            isAwacs: false,
          });
        }
      };
      const myT = W.mpTeam || 'BLUE';
      const oppT = myT === 'BLUE' ? 'RED' : 'BLUE';
      collectPool(W.wingmen, myT);
      collectPool(W.escorts, oppT);

      if (W.mpMode === 'CAPITAL_CONQUEST' && W._aiAwacsState) {
        const awTypes = (MP_STATE.room && MP_STATE.room.awacs && MP_STATE.room.awacs.awacsType) || {};
        for (const tm of ['BLUE', 'RED']) {
          const st = W._aiAwacsState[tm];
          if (!st) continue;
          const awT = awTypes[tm] || (tm === 'RED' ? 'a100' : 'e737');
          botsOut.push({
            id: `AI_AWACS_${tm}`,
            callsign: tm === 'BLUE' ? 'AWACS SKYEYE' : 'AWACS LONGBOW',
            team: tm,
            aircraft: awT,
            kills: 0,
            deaths: st.deaths || 0,
            assists: 0,
            score: Math.round(st.score || 0),
            baseDmg: 0,
            isAwacs: true,
            telemetry: {
              awacsResupplied: st.resupplied || 0,
              awacsEsmSec: +(st.esmSec || 0).toFixed(1),
              isAwacs: true,
            },
          });
        }
      }
      if (botsOut.length) sendWs({ type: 'bot:stats_sync', bots: botsOut });
    }
  }

  // =========================================================================
  // 멀티플레이 전후 개인 전투 지표 추적 & 뱃지 산출 엔진
  // =========================================================================
  function ensureMpTelemetry(W) {
    if (!W) return null;
    if (!W.mpTelemetry) {
      W.mpTelemetry = {
        flightSec: 0,
        altSum: 0,
        avgAltM: 0,
        stallSec: 0,
        missilesEvaded: 0,
        radarCapSec: 0,
        dmgTaken: 0,
        baseDmg: 0,
        ewEnemySec: 0,
        ewFriendlySec: 0,
        ewNetSec: 0,
        seadKills: 0,
        dfmCounters: 0,
        gunDmg: 0,
        baseAaIntercepts: 0,
        minMslKillDistM: 0,
        maxMslKillDistM: 0,
        fcsBreaks: 0,
        wingBreaks: 0,
        firesCaused: 0,
        engineBreaks: 0,
        fuelLeakedLb: 0,
        shotsFired: 0,
        shotsHit: 0,
        silentFlightSec: 0,
        awacsResupplied: 0,
        awacsEsmSec: 0,
        clutch: false,
        goalkeeper: false,
        directHit: false,
        unsaturated: false,
        sdi: false,
        _killTimestamps: [],
        _prevHp: null,
        _trackedThreatMsls: new Set(),
        _lastSyncT: 0,
      };
    }
    return W.mpTelemetry;
  }

  function recordMultiKillWindow(tel, nowSec) {
    if (!tel) return;
    if (!Array.isArray(tel._killTimestamps)) tel._killTimestamps = [];
    const t = Number.isFinite(nowSec) ? nowSec : (performance.now() / 1000);
    tel._killTimestamps.push(t);
    while (tel._killTimestamps.length && tel._killTimestamps[0] < t - 10.0) {
      tel._killTimestamps.shift();
    }
    if (tel._killTimestamps.length >= 3) {
      tel.unsaturated = true;
    }
  }

  window.mpRecordTelemetryEvent = function (kind, amount) {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer) return;
    const tel = ensureMpTelemetry(W);
    if (!tel) return;
    const nowSec = (typeof W.t === 'number') ? W.t : (performance.now() / 1000);
    if (kind === 'reconMultiSpot') {
      tel.reconMultiSpot = true;
      return;
    }
    if (kind === 'intercept') {
      const info = (amount && typeof amount === 'object') ? amount : { method: 'CIWS', distM: 9999, isNuke: false };
      tel.baseAaIntercepts += 1;
      if (info.distM > 0 && info.distM <= 1000) tel.clutch = true;
      if (info.method === 'CIWS') tel.goalkeeper = true;
      else if (info.method === 'SAM') tel.directHit = true;
      if (info.isNuke) tel.sdi = true;
      recordMultiKillWindow(tel, nowSec);
      return;
    }
    if (kind === 'targetKill') {
      recordMultiKillWindow(tel, nowSec);
      return;
    }
    const v = Number(amount) || 1;
    if (kind === 'seadKill') tel.seadKills += v;
    else if (kind === 'gunDmg') tel.gunDmg += v;
    else if (kind === 'baseDmg') tel.baseDmg += v;
    else if (kind === 'baseAaIntercept') {
      tel.baseAaIntercepts += v;
      recordMultiKillWindow(tel, nowSec);
    }
    else if (kind === 'dfmCounter') tel.dfmCounters += v;
    else if (kind === 'fcsBreak') tel.fcsBreaks += v;
    else if (kind === 'wingBreak') tel.wingBreaks += v;
    else if (kind === 'engBreak') tel.engineBreaks += v;
    else if (kind === 'fireCaused') tel.firesCaused += v;
    else if (kind === 'awacsResupply') tel.awacsResupplied += v;
    else if (kind === 'mslKillDist' && v > 0) {
      if (!tel.minMslKillDistM || v < tel.minMslKillDistM) tel.minMslKillDistM = v;
      if (v > tel.maxMslKillDistM) tel.maxMslKillDistM = v;
    }
  };

  function stepMpTelemetry(W, dt, now) {
    if (!W || !W.isMultiplayer || W.over) return;
    const P = W.player;
    const tel = ensureMpTelemetry(W);
    if (!tel || !P) return;

    if (P.alive) {
      tel.flightSec += dt;
      tel.altSum += Math.max(0, P.pos[1] || 0) * dt;
      tel.avgAltM = tel.altSum / Math.max(0.1, tel.flightSec);

      // 실속(포스트 스톨) 시간 누적
      const aStall = (P.ac && P.ac.aStall) || (24 * D2R);
      if (P.stalled || Math.abs(P.aoa || 0) > aStall) {
        tel.stallSec += dt;
      }

      // 전파 침묵(EMCON / IRST / EOTS / 레이더 OFF) 비행 시간 누적
      const radarSilent = !!(
        (P.radar && (P.radar.mode === 'OFF' || P.radar.emcon)) ||
        P.emcon || P.irstMode || P.eotsMode || P.radarOff
      );
      if (radarSilent) tel.silentFlightSec += dt;

      // 자신 기체 연료 누출량(lb) 누적
      if (P.subsys && P.subsys.fuelTank && P.subsys.fuelTank.sev > 0.05 && (P.fuel || 0) > 0) {
        tel.fuelLeakedLb += P.subsys.fuelTank.sev * 22 * dt;
      }

      // 전체 무장 발사 수 / 명중 수 (W.stats 연동)
      if (W.stats) {
        const sf = W.stats.shotsFired || {};
        const ht = W.stats.hits || {};
        const sumObj = (o) => Object.values(o).reduce((acc, x) => acc + (Number(x) || 0), 0);
        tel.shotsFired = Math.max(tel.shotsFired, sumObj(sf));
        tel.shotsHit = Math.max(tel.shotsHit, sumObj(ht));
      }

      // AWACS 저고도 급강하 ESM 실질 아군 지원 시간 누적 (원격 아군 + 아군 AI 모두 W.wingmen에 포함)
      if (W.mpIsAwacs && W.mpAwacs) {
        const myAw = W.mpAwacs[W.mpTeam || 'BLUE'];
        if (myAw && myAw.deployed && myAw.alive) {
          const awPos = myAw.pos || P.pos;
          for (const al of (W.wingmen || [])) {
            if (al && al.alive && V.dist(awPos, al.pos) <= 55000) tel.awacsEsmSec += dt;
          }
        }
      }

      // 피탄 피해 누적
      if (tel._prevHp != null && P.hp < tel._prevHp) {
        tel.dmgTaken += (tel._prevHp - P.hp);
      }
      tel._prevHp = P.hp;

      // 컨퀘스트 레이더 사이트 점령 시간 누적
      const cq = (W && W.mpMatch && W.mpMatch.conquest) || (MP_STATE.room && MP_STATE.room.match && MP_STATE.room.match.conquest);
      if (cq && !cq.isNaval && cq.radarSite && Array.isArray(cq.radarSite.pos)) {
        const rs = cq.radarSite;
        const dRs = Math.hypot(P.pos[0] - rs.pos[0], P.pos[2] - rs.pos[2]);
        if (dRs <= (rs.radius || 4200)) tel.radarCapSec += dt;
      }

      // 전파 통제관 지표: (적기 재밍 교란 초 [스팟 재밍 2배 · 동시 다표적 전부 가산]) - (아군 재밍 초)
      const jamActive = !!(P.jamOn || P.aesaJamOn || (P.ewMode && P.ewMode !== 'OFF' && P.ewMode !== 'ESM' && (P.ac && (P.ac.hasJammer || P.ac.aesaJammer))));
      if (jamActive) {
        const isSpot = (P.ewMode === 'SPOT');
        const jamR = (P.ac && P.ac.aesaJammer && P.ac.aesaJammer.range) ? P.ac.aesaJammer.range : 50000;
        const enemyMul = isSpot ? 2.0 : 1.0;
        // 적기(AI + 적 유저) 다표적 가산
        for (const e of (W.escorts || [])) {
          if (!e || !e.alive) continue;
          if (e.mpBotTeam && e.mpBotTeam === W.mpTeam) continue;
          if (V.dist(P.pos, e.pos) <= jamR) tel.ewEnemySec += dt * enemyMul;
        }
        if (!isSpot) {
          for (const al of (W.wingmen || [])) {
            if (al && al.alive && V.dist(P.pos, al.pos) <= jamR) tel.ewFriendlySec += dt;
          }
        }
        tel.ewNetSec = tel.ewEnemySec - tel.ewFriendlySec;
      }

      // 미사일 회피 카운트 (나를 향하던 적 미사일이 타격 없이 소멸/유도 이탈 시 +1)
      const hostileMsls = [...(W.missiles || []), ...(W.sams || [])];
      const liveThreatIds = new Set();
      for (const m of hostileMsls) {
        if (!m || !m.alive || m.owner === P) continue;
        if (m.tgt === P || m.orig === P) {
          const mid = m.id || m;
          liveThreatIds.add(mid);
          if (!m.lost) tel._trackedThreatMsls.add(mid);
          else if (tel._trackedThreatMsls.has(mid)) {
            tel._trackedThreatMsls.delete(mid);
            tel.missilesEvaded++;
          }
        }
      }
      for (const oldId of Array.from(tel._trackedThreatMsls)) {
        if (!liveThreatIds.has(oldId)) {
          tel._trackedThreatMsls.delete(oldId);
          // 직전 프레임에 피탄되지 않았다면 회피 성공으로 인정
          if (tel._prevHp != null && P.hp >= tel._prevHp - 1) tel.missilesEvaded++;
        }
      }
    } else {
      tel._prevHp = null;
      tel._trackedThreatMsls.clear();
    }

    // 2초마다 서버로 경량 텔레메트리 동기화
    if (MP_STATE.connected && now - (tel._lastSyncT || 0) >= 2000) {
      tel._lastSyncT = now;
      sendWs({
        type: 'player:telemetry',
        flightSec: +tel.flightSec.toFixed(1),
        avgAltM: Math.round(tel.avgAltM),
        stallSec: +tel.stallSec.toFixed(1),
        missilesEvaded: tel.missilesEvaded,
        radarCapSec: +tel.radarCapSec.toFixed(1),
        dmgTaken: Math.round(tel.dmgTaken),
        baseDmg: Math.round(tel.baseDmg),
        ewNetSec: +tel.ewNetSec.toFixed(1),
        ewEnemySec: +tel.ewEnemySec.toFixed(1),
        ewFriendlySec: +tel.ewFriendlySec.toFixed(1),
        seadKills: tel.seadKills,
        dfmCounters: tel.dfmCounters,
        gunDmg: Math.round(tel.gunDmg),
        baseAaIntercepts: tel.baseAaIntercepts,
        minMslKillDistM: Math.round(tel.minMslKillDistM || 0),
        maxMslKillDistM: Math.round(tel.maxMslKillDistM || 0),
        fcsBreaks: tel.fcsBreaks,
        wingBreaks: tel.wingBreaks,
        firesCaused: tel.firesCaused,
        engineBreaks: tel.engineBreaks,
        fuelLeakedLb: Math.round(tel.fuelLeakedLb || 0),
        shotsFired: tel.shotsFired,
        shotsHit: tel.shotsHit,
        silentFlightSec: +tel.silentFlightSec.toFixed(1),
        awacsResupplied: tel.awacsResupplied,
        awacsEsmSec: +tel.awacsEsmSec.toFixed(1),
        isAwacs: !!W.mpIsAwacs,
        clutch: !!tel.clutch,
        goalkeeper: !!tel.goalkeeper,
        directHit: !!tel.directHit,
        unsaturated: !!tel.unsaturated,
        sdi: !!tel.sdi,
      });
    }
  }

  function computePostMatchBadges(mr, myPeerId, localTel) {
    const board = (mr && Array.isArray(mr.scoreboard)) ? mr.scoreboard : [];
    if (!board.length) return [];
    const rows = board.map((r) => {
      const isMe = r.id === myPeerId;
      const t = (isMe && localTel) ? Object.assign({}, r.telemetry || {}, localTel) : (r.telemetry || {});
      return {
        id: r.id,
        kills: r.kills || 0,
        deaths: r.deaths || 0,
        baseDmg: Math.max(r.baseDmg || 0, t.baseDmg || 0),
        flightSec: t.flightSec || 0,
        avgAltM: t.avgAltM || 0,
        stallSec: t.stallSec || 0,
        missilesEvaded: t.missilesEvaded || 0,
        radarCapSec: t.radarCapSec || 0,
        dmgTaken: t.dmgTaken || 0,
        ewNetSec: t.ewNetSec || 0,
        seadKills: t.seadKills || 0,
        dfmCounters: t.dfmCounters || 0,
        gunDmg: t.gunDmg || 0,
        baseAaIntercepts: t.baseAaIntercepts || 0,
        minMslKillDistM: t.minMslKillDistM || 0,
        maxMslKillDistM: t.maxMslKillDistM || 0,
        fcsBreaks: t.fcsBreaks || 0,
        wingBreaks: t.wingBreaks || 0,
        firesCaused: t.firesCaused || 0,
        engineBreaks: t.engineBreaks || 0,
        fuelLeakedLb: t.fuelLeakedLb || 0,
        shotsFired: t.shotsFired || 0,
        shotsHit: t.shotsHit || 0,
        hitRatePct: (t.shotsFired || 0) > 0 ? Math.min(100, ((t.shotsHit || 0) / t.shotsFired) * 100) : 0,
        silentFlightSec: t.silentFlightSec || 0,
        isAwacs: !!(r.isAwacs || t.isAwacs || (isMe && MP_STATE.isAwacs)),
        awacsCmdScore: ((t.awacsResupplied || 0) + (t.awacsEsmSec || 0)) / Math.max(1, r.deaths || 0),
      };
    });
    const me = rows.find((r) => r.id === myPeerId);
    if (!me) return [];

    const defs = [
      { id: 'ace',       icon: '🏆', title: '에이스',       col: '#ffd24a', desc: '가장 많은 적기를 격추했다',               mode: 'max', min: 1,  get: (r) => r.kills,            fmt: (v) => `${v}기 격추` },
      { id: 'evader',    icon: '💨', title: '미사일 회피자', col: '#38e8ff', desc: '미사일을 가장 많이 회피했다',             mode: 'max', min: 1,  get: (r) => r.missilesEvaded,   fmt: (v) => `${v}발 회피` },
      { id: 'highalt',   icon: '🌌', title: '고공 비행',    col: '#60a5fa', desc: '평균 비행고도가 가장 높았다',             mode: 'max', min: 1,  eligible: (r) => r.flightSec >= 10, get: (r) => r.avgAltM, fmt: (v) => `평균 ${Math.round(v).toLocaleString()}m` },
      { id: 'lowalt',    icon: '🌊', title: '저공 비행',    col: '#34d399', desc: '평균 비행고도가 가장 낮았다',             mode: 'min', min: 0,  eligible: (r) => r.flightSec >= 10, get: (r) => r.avgAltM, fmt: (v) => `평균 ${Math.round(v).toLocaleString()}m` },
      { id: 'poststall', icon: '🌀', title: '포스트 스톨',  col: '#c084fc', desc: '실속에 빠진 시간이 가장 길었다',           mode: 'max', min: 2,  get: (r) => r.stallSec,         fmt: (v) => `${v.toFixed(1)}초` },
      { id: 'bunker',    icon: '💥', title: '벙커버스터',   col: '#f97316', desc: '적 기지에 준 피해가 가장 높았다',          mode: 'max', min: 1,  get: (r) => r.baseDmg,          fmt: (v) => `${Math.round(v).toLocaleString()} 피해` },
      { id: 'airspace',  icon: '📡', title: '공역 통제',    col: '#a3e635', desc: '레이더 사이트 점령시간이 가장 길었다',     mode: 'max', min: 3,  get: (r) => r.radarCapSec,      fmt: (v) => `${v.toFixed(1)}초` },
      { id: 'survivor',  icon: '🛡', title: '생존왕',       col: '#4ade80', desc: '격추당한 횟수가 가장 적었다',             mode: 'min', min: 0,  eligible: (r) => r.flightSec >= 15, get: (r) => r.deaths, fmt: (v) => `${v}회 피격추` },
      { id: 'bulletspg', icon: '🎯', title: '피탄왕',       col: '#fb7185', desc: '입은 피해가 가장 높았다',                 mode: 'max', min: 10, get: (r) => r.dmgTaken,         fmt: (v) => `${Math.round(v)} 피해` },
      { id: 'ewmaster',  icon: '⚡', title: '전파 통제관',  col: '#22d3ee', desc: '순 적기 재밍(스팟×2 − 아군재밍) 1위',     mode: 'max', min: 5,  get: (r) => r.ewNetSec,         fmt: (v) => `순 +${v.toFixed(1)}초` },
      { id: 'weasel',    icon: '🦅', title: '와일드 위즐',  col: '#facc15', desc: '대레이더 무장·폭탄으로 적 방공 최다 파괴', mode: 'max', min: 1,  get: (r) => r.seadKills,        fmt: (v) => `${v}기 파괴` },
      { id: 'counter',   icon: '🔥', title: '반격의 달인',  col: '#f472b6', desc: 'DFM 반격 기동을 가장 많이 성공했다',       mode: 'max', min: 1,  get: (r) => r.dfmCounters,      fmt: (v) => `${v}회 성공` },
      { id: 'gunsling',  icon: '🔫', title: '건슬링어',     col: '#fbbf24', desc: '기총 화력으로 가장 많은 피해를 입혔다',    mode: 'max', min: 20, get: (r) => r.gunDmg,           fmt: (v) => `기총 ${Math.round(v)} 피해` },
      { id: 'shotgun',   icon: '💥', title: '산탄사수',     col: '#fb923c', desc: '매치 내 최단거리 미사일 격추',             mode: 'min', min: 1,  eligible: (r) => r.minMslKillDistM > 0, get: (r) => r.minMslKillDistM, fmt: (v) => `${Math.round(v).toLocaleString()}m` },
      { id: 'sniper',    icon: '🎯', title: '스나이퍼',     col: '#38bdf8', desc: '매치 내 최장거리 미사일 격추',             mode: 'max', min: 1,  eligible: (r) => r.maxMslKillDistM > 0, get: (r) => r.maxMslKillDistM, fmt: (v) => `${(v / 1000).toFixed(1)}km` },
      { id: 'luddite',   icon: '🖥', title: '러다이트',     col: '#a78bfa', desc: '적기의 FCS를 가장 많이 파괴했다',          mode: 'max', min: 1,  get: (r) => r.fcsBreaks,        fmt: (v) => `FCS ${v}기 파괴` },
      { id: 'wingcut',   icon: '✂',  title: '주익 절단기',  col: '#f43f5e', desc: '적기의 주익을 가장 많이 파괴했다',         mode: 'max', min: 1,  get: (r) => r.wingBreaks,       fmt: (v) => `주익 ${v}기 절단` },
      { id: 'pyro',      icon: '🔥', title: '방화광',       col: '#f97316', desc: '적기 화재를 가장 많이 유발했다',           mode: 'max', min: 1,  get: (r) => r.firesCaused,      fmt: (v) => `화재 ${v}회 유발` },
      { id: 'engkill',   icon: '⚙',  title: '엔진 파괴자',  col: '#eab308', desc: '적기의 엔진을 가장 많이 파괴했다',         mode: 'max', min: 1,  get: (r) => r.engineBreaks,     fmt: (v) => `엔진 ${v}기 파괴` },
      { id: 'fuelleak',  icon: '⛽', title: '연료 누출',    col: '#94a3b8', desc: '자신 기체에서 누출된 연료가 가장 많았다',  mode: 'max', min: 50, get: (r) => r.fuelLeakedLb,     fmt: (v) => `${Math.round(v).toLocaleString()} lb` },
      { id: 'bullseye',  icon: '🏅', title: '백발백중',     col: '#4ade80', desc: '모든 무장의 총합 명중률이 가장 높았다',    mode: 'max', min: 1,  eligible: (r) => r.shotsFired >= 5, get: (r) => r.hitRatePct, fmt: (v) => `명중률 ${v.toFixed(1)}%` },
      { id: 'spammer',   icon: '💣', title: '난사',         col: '#f59e0b', desc: '모든 무장 발사 수가 가장 높았다',          mode: 'max', min: 5,  get: (r) => r.shotsFired,       fmt: (v) => `총 ${v}발 발사` },
      { id: 'silent',    icon: '🔇', title: '전파 침묵',    col: '#818cf8', desc: 'EMCON/IRST/EOTS 비행 시간이 가장 길었다', mode: 'max', min: 10, get: (r) => r.silentFlightSec,  fmt: (v) => `${v.toFixed(1)}초` },
      { id: 'supreme',   icon: '👑', title: '최고 지휘관',  col: '#ffd24a', desc: 'AWACS 대결(재보급+저공ESM / 피격추) 1위', mode: 'max', min: 1,  eligible: (r) => r.isAwacs, get: (r) => r.awacsCmdScore, fmt: (v) => `지휘점수 ${v.toFixed(1)}` },
    ];

    const earned = [];
    // 클러치·마일스톤 13종 뱃지 (횟수 비교 없이 달성자 전원/최초·최후 달성자에게 직접 지급)
    const myBoardRow = board.find((r) => r.id === myPeerId);
    const mb = Object.assign({}, (myBoardRow && myBoardRow.badges) || {});
    if (localTel) {
      if (localTel.clutch) mb.clutch = true;
      if (localTel.goalkeeper) mb.goalkeeper = true;
      if (localTel.directHit) mb.directHit = true;
      if (localTel.unsaturated) mb.unsaturated = true;
      if (localTel.sdi) mb.sdi = true;
      if (localTel.reconMultiSpot) mb.reconMultiSpot = true;
    }
    if (mb.defcon1) {
      earned.push({ icon: '🚨', title: '데프콘 1', col: '#ff2a4b', desc: '선제 핵공격을 성공했다', stat: 'FIRST STRIKE' });
    } else if (mb.mad) {
      earned.push({ icon: '☢', title: '상호확증파괴', col: '#ff5e36', desc: '아군 기지가 선제 핵폭격을 당한 상태에서 적 기지를 최초 핵폭격했다', stat: 'M.A.D.' });
    } else if (mb.doomsday) {
      earned.push({ icon: '☢', title: '파멸의 날', col: '#ff3b3b', desc: '핵폭격을 성공했다', stat: '핵 투하 성공' });
    }
    if (mb.sdi)           earned.push({ icon: '🛰', title: '전략방위구상(SDI)', col: '#00f5ff', desc: '투하된 핵폭탄 자체를 공중에서 요격했다',                         stat: '핵탄두 직접 요격' });
    if (mb.giantSlayer)   earned.push({ icon: '🗡', title: '거조 파괴',         col: '#f59e0b', desc: 'BM-335 린드부름을 격추했다',                                     stat: 'LINDWURM 격추' });
    if (mb.grandReversal) earned.push({ icon: '🦅', title: '대역전',            col: '#ffd24a', desc: 'BM-335 린드부름 단일 소티로 적 기지 HP 60% 이상을 깎고 파괴했다', stat: 'LINDWURM 역전승' });
    if (mb.uad) {
      earned.push({ icon: '☢', title: '일방확증파괴', col: '#ff4d8d', desc: '아군 선제 핵공격(데프콘 1) 이후 날아오는 적 보복 핵폭격기를 투하 전 격추했다', stat: '보복 핵 원천 차단' });
    } else if (mb.denuke) {
      earned.push({ icon: '🕊', title: '비핵화', col: '#38f2ff', desc: '핵폭격 시도 적기를 투하 전 격추했다', stat: '핵 타격 저지' });
    }
    if (mb.unsaturated)   earned.push({ icon: '⛈', title: '불포화 공격',       col: '#a78bfa', desc: '10초 이내에 3기 이상의 목표를 격추했다',                          stat: '10초 내 3+ 격추' });
    if (mb.clutch)        earned.push({ icon: '⏱', title: '클러치',            col: '#fb7185', desc: '1km 이내로 접근한 물체를 요격했다',                               stat: '1km 이내 근접 요격' });
    if (mb.goalkeeper)    earned.push({ icon: '🧤', title: '골키퍼',            col: '#4df0c0', desc: 'CIWS를 사용해 접근 목표를 요격했다',                              stat: 'CIWS 요격 성공' });
    if (mb.directHit)     earned.push({ icon: '🎯', title: '직격',              col: '#38bdf8', desc: '대공미사일을 사용해 접근 목표를 요격했다',                        stat: 'SAM 요격 성공' });
    if (mb.firstBlood)     earned.push({ icon: '⚡', title: '선제 타격',         col: '#ffd24a', desc: '매치에서 최초로 적을 격추했다',                                   stat: 'FIRST BLOOD' });
    if (mb.lastStrike)     earned.push({ icon: '🏛', title: '최후의 일격',       col: '#ff9f43', desc: '적 기지를 마지막으로 타격하여 파괴했다',                          stat: '기지 파괴 막타' });
    if (mb.reconMultiSpot) earned.push({ icon: '🛰', title: '적 다수 포착',      col: '#38f2ff', desc: '단일 정찰 마킹으로 적 5기 이상을 동시에 포착했다',                stat: '단일 마킹 5+ 포착' });
    if (mb.blackout)       earned.push({ icon: '🌑', title: '암전 (Blackout)',   col: '#94a3b8', desc: '적 정찰기를 격추했다',                                           stat: 'BLACKOUT' });
    if (mb.reconVsRecon)   earned.push({ icon: '🎁', title: '깜짝 선물',         col: '#f472b6', desc: '정찰기로 적 정찰기를 격추했다',                                  stat: 'RECON vs RECON' });
    if (mb.reconCounter)   earned.push({ icon: '⚔', title: '반격',              col: '#ff9f43', desc: '정찰기로 적 요격기를 격추했다',                                  stat: '요격기 역격추' });

    for (const d of defs) {
      const elig = d.eligible ? rows.filter(d.eligible) : rows;
      if (!elig.includes(me)) continue;
      const myVal = d.get(me);
      if (d.mode === 'max') {
        if (myVal < d.min) continue;
        const best = Math.max(...elig.map(d.get));
        if (myVal >= best - 1e-6) earned.push({ icon: d.icon, title: d.title, col: d.col, desc: d.desc, stat: d.fmt(myVal) });
      } else {
        const best = Math.min(...elig.map(d.get));
        if (myVal <= best + 1e-6) earned.push({ icon: d.icon, title: d.title, col: d.col, desc: d.desc, stat: d.fmt(myVal) });
      }
    }
    return earned;
  }

  // =========================================================================
  // 풀스크린 3D 시네마틱 MVP 컷신 엔진 (1막 승리 편대 통과 → 2~5막 병과별 에이스 클로즈업 & 특색 액션 → 결과창)
  // =========================================================================

  // Delegated to mp/cutscene.js and mp/ui.js via window._MP
  function buildClassMvpsFromResult(mr) {
    return (window._MP && window._MP.buildClassMvpsFromResult) ? window._MP.buildClassMvpsFromResult(mr) : [];
  }
  function finishMvpCutscene(suppressOpenResult) {
    if (window._MP && window._MP.finishMvpCutscene) window._MP.finishMvpCutscene(suppressOpenResult);
  }
  function startMvpCutscene(mr) {
    if (window._MP && window._MP.startMvpCutscene) window._MP.startMvpCutscene(mr);
  }
  function renderMpOverlay() {
    if (window._MP && window._MP.renderMpOverlay) window._MP.renderMpOverlay();
  }
  function renderRespawnOverlay() {
    if (window._MP && window._MP.renderRespawnOverlay) window._MP.renderRespawnOverlay();
  }
  function updateRespawnCountdownDom() {
    if (window._MP && window._MP.updateRespawnCountdownDom) window._MP.updateRespawnCountdownDom();
  }

  function toggleAwacsRoleLocal() {
    // AWACS 지휘관은 로비 선출로만 배정되며, 전투 중 일반 파일럿의 F5 전환을 차단한다.
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer || W.mpMode !== 'CAPITAL_CONQUEST') return;
    if (!W.mpIsAwacs) return;
  }

  // Expose network combat hooks used by sim.js
  window.MP_NET = {
    isActive: () => MP_STATE.inMatch && MP_STATE.connected,
    isModalOpen: () => MP_STATE.open || MP_STATE.respawnOpen,
    isRespawnOverlayOpen: () => MP_STATE.respawnOpen,
    getState: () => MP_STATE,
    step: stepMultiplayerClient,
    toggleAwacsRole: toggleAwacsRoleLocal,
    toggleAwacsBaseAa: toggleAwacsBaseAaLocal,
    setBaseAaMode: setBaseAaModeLocal,
    cycleBaseAaTarget: cycleBaseAaTargetLocal,
    fireBaseAaSam: fireBaseAaSamLocal,
    firePantsirShortSam: firePantsirShortSamLocal,
    collectBaseAaTargets,
    canUseAwacsBaseAa,
    toggleBaseAaFlir() {
      const W = getActiveWorld();
      if (W && W.mpBaseAa && W.mpBaseAa.active) W.mpBaseAa.flir = !W.mpBaseAa.flir;
    },
    toggleBaseAaSamZoom() {
      const W = getActiveWorld();
      if (W && W.mpBaseAa && W.mpBaseAa.active && W.mpBaseAa.mode === 'SAM') {
        W.mpBaseAa.samZoom = !W.mpBaseAa.samZoom;
      }
    },
    triggerAwacsSkill: triggerAwacsSkillLocal,
    sendAwacsSquadOrder: sendAwacsSquadOrderLocal,
    cycleAwacsTargetSquad: cycleAwacsTargetSquadLocal,
    getMyRolePings: getMyRolePingsLocal,
    toggleRadioPingMenu: toggleRadioPingMenuLocal,
    sendRadioPing: sendRadioPingLocal,
    sendMapWaypointPing: sendMapWaypointPingLocal,
    designateHvtById(targetId, targetName) {
      const W = getActiveWorld();
      if (!W || !W.isMultiplayer || !W.mpIsAwacs) return;
      const cd = W.mpAwacsCd || (W.mpAwacsCd = { hvt: 0, resupply: 0, dlBoost: 0 });
      if (cd.hvt > 0) { if (typeof msg === 'function') msg(W, `HVT 쿨다운: ${Math.ceil(cd.hvt)}초`, 1.8); return; }
      cd.hvt = 45.0;
      const payload = { type: 'awacs:skill', skill: 'HVT', team: W.mpTeam || 'BLUE', targetId, targetName: targetName || 'HOSTILE' };
      if (MP_STATE.connected) sendWs(payload);
      applyAwacsSkillEvent(W, payload);
    },
    sendWeaponFire(payload) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      MP_STATE.eventSeq++;
      sendWs(Object.assign({
        type: 'weapon:fire',
        eventId: `${MP_STATE.peerId}_w_${MP_STATE.eventSeq}`,
      }, payload));
    },
    sendWeaponIntercepted(bombId, isNuke, weaponName) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      sendWs({
        type: 'weapon:intercepted',
        bombId: String(bombId || '').slice(0, 80),
        isNuke: !!isNuke,
        weaponName: String(weaponName || '유도폭탄').slice(0, 48),
      });
    },
    sendDfmCounter(pursuerId, maneuverName) {
      const W = getActiveWorld();
      if (W && W.mpTelemetry) W.mpTelemetry.dfmCounters = (W.mpTelemetry.dfmCounters || 0) + 1;
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      sendWs({
        type: 'dfm:counter',
        pursuerId: pursuerId || null,
        maneuverName: String(maneuverName || 'COUNTER MANEUVER').slice(0, 48),
      });
    },
    sendDfmEngage(targetId) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !targetId) return;
      sendWs({
        type: 'dfm:engage',
        targetId,
      });
    },
    sendHitClaim(victimId, dmg, weapon) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !victimId) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'hit:claim',
        eventId: `${MP_STATE.peerId}_h_${MP_STATE.eventSeq}`,
        victimId,
        dmg: Math.round(dmg || 0),
        weapon: String(weapon || 'MISSILE').slice(0, 40),
      });
    },
    sendBaseHit(targetTeam, dmg, weapon, isNuke, explicitEventId, asmCorridor, sodRunId) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !targetTeam) return;
      MP_STATE.eventSeq++;
      const W = getActiveWorld();
      const inAsm = asmCorridor != null ? !!asmCorridor : !!(W && W.mpAsmState && W.mpAsmState.active);
      const asmGates = inAsm && W && W.mpAsmState ? (W.mpAsmState.gatesPassed || 1) : 0;
      const payload = {
        type: 'conquest:base_hit',
        eventId: explicitEventId || `${MP_STATE.peerId}_b_${MP_STATE.eventSeq}`,
        targetTeam,
        dmg: Math.round(dmg || 0),
        weapon: String(weapon || 'ORDNANCE').slice(0, 48),
        isNuke: !!isNuke,
        asmCorridor: inAsm, // 참고용: 서버는 자체 게이트 진행 판정으로 ASM 배율을 정함
        asmGates,
      };
      // FA-36 SOD 자탄: 런 ID (서버가 피어·런별 기지 피해 합계 1,000 상한 적용)
      if (sodRunId) payload.sodRunId = String(sodRunId).slice(0, 40);
      sendWs(payload);
    },
    // JTAC(IFV/순양함) ASM 루트 지정 요청 — 서버가 구역·정차 8초·플랜 상태를 검증 후 conquest:jtac_result로 응답
    sendJtacDesignate(ipIdx, routeId) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return false;
      sendWs({ type: 'conquest:jtac_designate', ipIdx: Math.floor(ipIdx || 0), routeId: Math.floor(routeId || 0) });
      return true;
    },
    // 폭파조 [F]: 핵 장치 설치 시작/취소, 적 장치 근처에서는 해체 (서버가 구역·정차·쿨다운 검증)
    sendSaboteurPlant(action) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return false;
      sendWs({ type: 'saboteur:plant', action: String(action || 'TOGGLE') });
      return true;
    },
    sendDeviceHit(deviceId, dmg, weapon) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !deviceId) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'conquest:device_hit',
        eventId: `${MP_STATE.peerId}_dv_${MP_STATE.eventSeq}`,
        deviceId: String(deviceId),
        dmg: Math.round(dmg || 0),
        weapon: String(weapon || 'ORDNANCE').slice(0, 40),
      });
    },
    sendEscortHit(escortId, dmg, weapon) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !escortId) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'conquest:escort_hit',
        eventId: `${MP_STATE.peerId}_e_${MP_STATE.eventSeq}`,
        escortId,
        dmg: Math.round(dmg || 0),
        weapon: String(weapon || 'ASHM').slice(0, 40),
      });
    },
    sendDefenseHit(defenseId, dmg, weapon) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !defenseId) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'conquest:defense_hit',
        eventId: `${MP_STATE.peerId}_d_${MP_STATE.eventSeq}`,
        defenseId,
        dmg: Math.round(dmg || 0),
        weapon: String(weapon || 'AGM').slice(0, 40),
      });
    },
    sendRunwayHit(team, dmg, weapon) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !team) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'conquest:runway_hit',
        eventId: `${MP_STATE.peerId}_rw_${MP_STATE.eventSeq}`,
        team,
        dmg: Math.round(dmg || 0),
        weapon: String(weapon || 'ORDNANCE').slice(0, 40),
      });
    },
    sendTankerHit(targetTeam, dmg, weapon) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !targetTeam) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'mp:tanker_hit',
        eventId: `${MP_STATE.peerId}_tk_${MP_STATE.eventSeq}`,
        targetTeam,
        dmg: Math.round(dmg || 0),
        weapon: String(weapon || 'MISSILE').slice(0, 40),
      });
    },
    sendEventHit(unitId, dmg, weapon) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !unitId) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'mp:event_hit',
        eventId: `${MP_STATE.peerId}_ev_${MP_STATE.eventSeq}`,
        unitId,
        dmg: Math.round(dmg || 0),
        weapon: String(weapon || 'ORDNANCE').slice(0, 40),
      });
    },
    sendAwacsPing: sendAwacsPingLocal,
    sendCmdChat(scope, squadId, squadName, text) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !text) return;
      sendWs({
        type: 'cmd:chat',
        scope: scope || 'TEAM',
        squadId: squadId || null,
        squadName: squadName || null,
        text: String(text).slice(0, 140),
      });
    },
    getCmdChatChannels: getCmdChatChannelsLocal,
    submitInGameCmdChat: submitInGameCmdChatLocal,
    sendHeliRunwayRepair(pos) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      sendWs({ type: 'heli:runway_repair', pos: Array.isArray(pos) ? pos.slice(0, 3) : null });
    },
    sendHeliDeploySupport(kind, pos) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !kind) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'heli:deploy_support',
        kind,
        zoneId: `${kind}_${MP_STATE.peerId}_${MP_STATE.eventSeq}`,
        pos: Array.isArray(pos) ? pos.slice(0, 3) : null,
      });
    },
    sendHeliLaserMark(payload) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      sendWs(Object.assign({ type: 'heli:laser_mark' }, payload || {}));
    },
    sendDeployInfantry(pos) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      sendWs({ type: 'surface:deploy_infantry', pos: Array.isArray(pos) ? pos.slice(0, 3) : null });
    },
    sendSurfaceHit(unitId, dmg, weapon) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !unitId) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'surface:hit',
        eventId: `${MP_STATE.peerId}_sf_${MP_STATE.eventSeq}`,
        unitId: String(unitId),
        dmg: Math.round(dmg || 0),
        weapon: String(weapon || 'ORDNANCE').slice(0, 40),
      });
    },
    sendAiDamage(dmg, weapon, attackerCallsign, attackerTeam) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      const clamped = Math.round(dmg || 0);
      if (clamped <= 0) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'player:ai_damage',
        eventId: `${MP_STATE.peerId}_ai_${MP_STATE.eventSeq}`,
        dmg: clamped,
        weapon: String(weapon || 'AI MISSILE').slice(0, 40),
        attackerCallsign: String(attackerCallsign || 'AI BANDIT').slice(0, 28),
        attackerTeam: attackerTeam || null,
      });
    },
    sendRavenDetach(reason, hp) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      sendWs({
        type: 'raven:detach_req',
        reason: String(reason || 'SUBSYS CRITICAL').slice(0, 60),
        hp: Math.round(hp || 0),
      });
    },
    sendRavenRedock() {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      sendWs({ type: 'raven:redock_req' });
    },
    sendReconMark(payload) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !payload) return;
      sendWs(Object.assign({ type: 'recon:mark' }, payload));
    },
    sendBotKill(botId, botCallsign, weapon) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      MP_STATE.eventSeq++;
      sendWs({
        type: 'bot:kill',
        eventId: `${MP_STATE.peerId}_bk_${botId || MP_STATE.eventSeq}`,
        botId: String(botId || 'BOT').slice(0, 32),
        botCallsign: String(botCallsign || 'AI BANDIT').slice(0, 24),
        weapon: String(weapon || 'MISSILE').slice(0, 40),
      });
    },
    selectRespawnAircraft(acKey, presetIdx, customLoadout) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !acKey) return;
      const acObj = typeof AIRCRAFT !== 'undefined' && AIRCRAFT[acKey];
      const payload = {
        type: 'player:select_respawn_aircraft',
        aircraft: acKey,
        presetIdx: presetIdx != null ? presetIdx : 0,
        gen: getAircraftGenSafe(acKey),
        hpMax: (acObj && acObj.hp) || 180,
      };
      if (customLoadout !== undefined) {
        payload.customLoadout = customLoadout;
      }
      sendWs(payload);
    },
    setRedeployHold(hold) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      MP_STATE.respawnHold = !!hold;
      const W = getActiveWorld();
      if (W) W.mpHoldRespawn = MP_STATE.respawnHold;
      sendWs({ type: 'player:set_redeploy_hold', hold: MP_STATE.respawnHold });
      updateRespawnCountdownDom();
    },
    redeployNow() {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      sendWs({ type: 'player:redeploy_now' });
    },
    sendCrash(cause) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      sendWs({ type: 'player:crash', cause: String(cause || 'TERRAIN IMPACT').slice(0, 40) });
    },
    toggleScoreboard(on) {
      MP_STATE.scoreboardOpen = !!on;
      const W = getActiveWorld();
      if (W) W.mpScoreboardOpen = MP_STATE.scoreboardOpen;
    },
    leaveMatchToLobby() {
      MP_STATE.inMatch = false;
      MP_STATE.matchResult = null;
      MP_STATE.respawnOpen = false;
      renderRespawnOverlay();
      MP_STATE.open = true;
      if (MP_STATE.room && MP_STATE.room.hostId === MP_STATE.peerId) {
        sendWs({ type: 'room:return_lobby' });
      } else {
        sendWs({ type: 'room:leave' });
      }
      if (typeof window.exitMultiplayerToHangar === 'function') {
        window.exitMultiplayerToHangar();
      }
      renderMpOverlay();
    },
  };

  // ============================================================================
  // Tactical Military DOM Overlay (Lobby / LAN-VPN Host / ±0.5G Aircraft Filter / Match Result)
  // ============================================================================

  window._MP = Object.assign(window._MP || {}, {
    MODE_META,
    EMERGENCY_BOMBERS,
    AWACS_FACTION_BOMBERS,
    LINDWURM_KEY,
    NUKE_KEY,
    getRoleMetaForAc,
    getBaseDmgEfficiencyLabel,
    getInviteUrlForRoom,
    getDesktopBridge,
    defaultWsUrl,
    getAircraftGenSafe,
    isMpAircraftUnlocked,
    getFallbackUnlockedAc,
    getPlayableAircraftList,
    formatLoadoutSummary,
    getPresetsForAircraft,
    MP_STATE,
    showToast,
    sendWs,
    disconnectWs,
    connectWs,
    refreshNetworkInfo,
    getActiveWorld,
    computePostMatchBadges,
    applyAwacsUnarmedConfig,
  });
})();
