(function () {
  'use strict';

  const MODE_META = {
    CAPITAL_CONQUEST: {
      name: '공방전 (10 vs 10)',
      short: '공방전 10v10',
      desc: '팀당 50점 세대 코스트제(AI 봇 포함) · 최초 기체 고정(폭격기·린드부름·F-35C NUKE 예외) · 리스폰 20초 & 파일런 재무장',
      teamMode: true,
      maxCap: 20,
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
    if (k === NUKE_KEY) return '멀티롤·전술핵 40% [ASM]';
    if (k === LINDWURM_KEY) return '공중25%·지상220% [ASM]';
    const role = getRoleMetaForAc(k);
    if (role === 'BOMBER') return '공중50%·지상180% [ASM]';
    if (role === 'ATTACK') return '공중80%·지상120% [ASM]';
    if (role === 'FIGHTER') return '공중120%·지상80% [DFM]';
    return '공중100%·지상100% [DFM·ASM]';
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
    return e;
  }

  function makeRemoteWingmanEntity(peerData, idx) {
    const acObj = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[peerData.aircraft]) || (typeof AIRCRAFT !== 'undefined' && AIRCRAFT.f16) || { key: 'f16', name: 'F-16C', hp: 160 };
    const pos = (peerData.pos || [0, 3000, 0]).slice();
    const fwd = (peerData.fwd || [0, 0, -1]).slice();
    const up = [0, 1, 0];
    const right = (typeof V !== 'undefined') ? (V.norm(V.cross(up, fwd)) || [1, 0, 0]) : [1, 0, 0];
    return {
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
      // Keep BLUE/RED capital bases & central radar site clear
      if (Math.hypot(x, z - baseZ) < 720) return true;
      if (Math.hypot(x, z + baseZ) < 720) return true;
      if (Math.hypot(x, z) < 1120) return true;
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
  }

  function pickGenMatchedBotCode(w, slotIdx, preferredCode) {
    const pKey = (w && w.player && (w.player.acKey || (w.player.ac && w.player.ac.key))) || (w && w.mpBaseAircraft) || MP_STATE.selectedAc || 'f16';
    const pAc = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[pKey]) || null;
    const pGen = (typeof getAircraftGen === 'function')
      ? getAircraftGen(pKey)
      : (pAc && typeof pAc.gen === 'number' ? pAc.gen : 4.0);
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
    const baseSpawnZ = (cq && cq.isNaval) ? 36000 : 22500;
    const slotIdx = (botSpec && typeof botSpec.slot === 'number') ? botSpec.slot : idx;
    const x = ((slotIdx % 5) - 2) * 1200 + (Math.random() - 0.5) * 400;
    const y = 2600 + (slotIdx % 4) * 280;
    const z = sign * (baseSpawnZ + (slotIdx % 2) * 1800);
    const fwd = [0, 0, -sign];
    let spawnPos = [x, y, z];
    let spawnFwd = fwd;
    let testRole = null;
    if (isEnemy && w && w.mpBotTestNoFire && w.player && w.player.pos) {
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
      const code = pickGenMatchedBotCode(w, slotIdx, botSpec && botSpec.code);
      const bot = mkEscort(code, spawnPos, slotIdx % 2 ? 1 : -1, spawnFwd);
      bot.hpMax = bot.hp || 100;
      bot.hunt = true;
      const etName = (typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[code] && ENEMY_TYPES[code].name) || (botSpec && botSpec.name) || '';
      const roleTag = testRole === 'TAIL' ? ' [후미추격]' : testRole === 'LEAD' ? ' [전방표적]' : '';
      const tag = etName ? ` [${etName}]` : '';
      bot.callsign = `${sideTeam}-AI-${slotIdx + 1}${tag}${roleTag}`;
      bot.isMpBot = true;
      bot.mpBotSlot = slotIdx;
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
    if (rules.presetLimit === 'WVR' && w.player && w.player.st) {
      // WVR 프리셋 제한: 장거리 BVR/순항/폭탄 제거 -> 기총·단거리 IR 중심 근접전
      w.player.st.aim120 = 0; w.player.st.aim7 = 0; w.player.st.kh69 = 0; w.player.st.kh47 = 0; w.player.st.ashm = 0;
    }
    w.mpRules = Object.assign({}, rules);
    w.mpMatch = startMsg.match || null;
    w.mpConquestMapId = conquestMeta ? conquestMeta.mapId : null;
    w.mpConquestIsNaval = isNavalConquest;
    w.mpCityBuildings = (conquestMeta && conquestMeta.mapId === 'URBAN_CAPITAL') ? buildUrbanSkyscrapers(conquestMeta) : [];
    w.mpMapRevealT = conquestMeta ? 6.5 : 0;
    w.mpAsmState = { active: false, eligible: false, targetPos: null, progress: 0 };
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
    w.mpIsAwacs = !!MP_STATE.isAwacs;
    w.mpAwacsType = MP_STATE.awacsType || ((w.mpTeam === 'RED') ? 'a100' : 'e737');
    w.mpAwacsCd = { hvt: 0, resupply: 0, dlBoost: 0 };
    w.mpAwacs = {
      BLUE: { deployed: false, alive: false, hp: 450, hpMax: 450, t: 0, awacsType: (w.mpTeam === 'BLUE' ? w.mpAwacsType : 'e737'), pos: [0, 8500, 38000], vel: [185, 0, 0], f: [1, 0, 0], r: [0, 0, 1], u: [0, 1, 0], orbitAng: 0 },
      RED:  { deployed: false, alive: false, hp: 450, hpMax: 450, t: 0, awacsType: (w.mpTeam === 'RED' ? w.mpAwacsType : 'a100'), pos: [0, 8500, -38000], vel: [-185, 0, 0], f: [-1, 0, 0], r: [0, 0, -1], u: [0, 1, 0], orbitAng: Math.PI },
    };
    w.mpDirectOrder = null;
    w.mpSquadrons = (MP_STATE.room && MP_STATE.room.squadrons && MP_STATE.room.squadrons[w.mpTeam || 'BLUE']) || [];
    w.mpAwacsSelSquadIdx = 0;
    w.mpSquadOrders = {}; // squadId -> { orderKey, text, t }
    w.mpPings = [];       // [{ callsign, role, kind, text, pos, t }]
    w.mpPingMenuOpen = false;
    // AWACS 지휘관은 출격 시 자동으로 전술 지휘 지도 화면 활성화!
    if (w.mpIsAwacs && typeof view !== 'undefined' && view) view.map = true;
    if (w.mpIsAwacs && w.player) {
      // AWACS 지휘관으로 선출된 유저는 일반 기체 사용 불가 -> AWACS 고정 탑승(후방 원거리 관전 궤도 스폰, 공격 무장 비활성)
      w.player.isAwacsPlayer = true;
      w.player.awacsType = w.mpAwacsType;
      w.player.hp = 450; w.player.hpMax = 450;
      if (w.player.st) {
        w.player.st.aim9 = 0; w.player.st.aim120 = 0; w.player.st.aim7 = 0; w.player.st.gun = 0;
        w.player.st.bombs = 0; w.player.st.agm = 0; w.player.st.cm = Math.max(w.player.st.cm || 0, 60);
      }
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
    } else {
      P.pos = teamFighterSpawnPos.slice();
      P.f = teamFighterFwd.slice();
      P.r = V.norm(V.cross([0, 1, 0], P.f)) || [1, 0, 0];
      P.u = V.cross(P.f, P.r);
      P.vel = (me.vel || V.mul(P.f, 240)).slice();
      P.hp = me.hp || P.hpMax;
      P.hpMax = me.hpMax || P.hpMax;
      P.thr = 0.78;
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
        const allySpawnCap = Math.min(8, allyBots.length);
        const allyBaseVel = V.mul(teamFighterFwd, 235);
        for (let i = 0; i < allySpawnCap; i++) {
          const bSpec = allyBots[i];
          if (typeof mkWingman === 'function' && typeof WINGMAN !== 'undefined') {
            const sl = WINGMAN.slots[i % WINGMAN.slots.length];
            const rowOff = Math.floor(i / 4) * 900;
            const wPos = V.add(teamFighterSpawnPos, [sl[0] + (i >= 4 ? 320 : 0), sl[2], sl[1] + mySign * rowOff]);
            const wm = mkWingman(i, wPos, allyBaseVel.slice(), bSpec.acKey || myAcKey);
            wm.callsign = `${me.team}-AI-${i + 1} [${bSpec.name}]`;
            wm.isMpBot = true;
            wm.botSlot = bSpec.slot != null ? bSpec.slot : i;
            if (typeof initAirSubsystems === 'function') initAirSubsystems(wm);
            w.wingmen.push(wm);
          } else if (typeof spawnWingmen === 'function') {
            spawnWingmen(w, true, 1, bSpec.acKey || myAcKey);
          }
        }
      } else {
        const maxBotsPerSide = isConquest ? Math.min(8, Math.floor((rules.maxPlayers || 20) / 2)) : Math.min(4, Math.floor((rules.maxPlayers || 8) / 2));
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
          const allyBotCnt = Math.min(8, maxBotsPerSide - myTeamCount);
          if (allyBotCnt > 0) spawnWingmen(w, true, allyBotCnt, myAcKey);
        }
      }
    }
    // AI끼리도 4기 1편대 자동 편성 (테스트 환경·솔로 AWACS 지휘 테스트 시에도 즉시 편대 명령 가능!)
    if (!Array.isArray(w.mpSquadrons) || w.mpSquadrons.length === 0) {
      const myTeamCode = w.mpTeam || 'BLUE';
      const sqNames = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA'];
      const aiList = (w.wingmen || []).filter((wm) => wm && wm.alive);
      const built = [];
      for (let i = 0; i < aiList.length; i += 4) {
        const chunk = aiList.slice(i, i + 4);
        const sqIdx = built.length;
        const sqId = `${myTeamCode}_SQ_${sqIdx + 1}`;
        // AI 편대장: 최고 세대 공중우세기 우선
        const sorted = chunk.slice().sort((a, b) => {
          const rA = (typeof getMpClassRole === 'function' && a.ac) ? (getMpClassRole(a.ac.key) === 'FIGHTER' ? 1 : 0) : 0;
          const rB = (typeof getMpClassRole === 'function' && b.ac) ? (getMpClassRole(b.ac.key) === 'FIGHTER' ? 1 : 0) : 0;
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
            role: (typeof getMpClassRole === 'function' && wm.ac) ? getMpClassRole(wm.ac.key) : 'MULTIROLE',
            isAi: true,
            botSlot: wm.botSlot != null ? wm.botSlot : (i + mi),
          };
        });
        built.push({
          id: sqId,
          name: `${sqNames[sqIdx] || ('SQ-' + (sqIdx + 1))} 편대 (AI)`,
          team: myTeamCode,
          leaderId: members[0] ? members[0].id : null,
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
        MP_STATE.peerId = msg.peerId;
        MP_STATE.sessionToken = msg.sessionToken;
        if (Array.isArray(msg.localIps) && msg.localIps.length) {
          MP_STATE.localIps = msg.localIps;
        }
        renderMpOverlay();
        break;

      case 'pong':
        if (msg.clientT) {
          MP_STATE.pingMs = Math.max(1, Math.round(Date.now() - msg.clientT));
        }
        break;

      case 'error':
        showToast(msg.message || msg.code || '오류가 발생했습니다.', true);
        break;

      case 'room:list':
        MP_STATE.roomList = Array.isArray(msg.rooms) ? msg.rooms : [];
        renderMpOverlay();
        break;

      case 'room:left':
        MP_STATE.room = null;
        MP_STATE.inMatch = false;
        MP_STATE.matchResult = null;
        sendWs({ type: 'room:list' });
        renderMpOverlay();
        break;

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
        W.mpPeerList = msg.peers || [];
        if (W.mpMode === 'CAPITAL_CONQUEST' && W.mpMatch && W.mpMatch.conquest) {
          syncCapitalConquestDefenses(W, W.mpMatch.conquest);
        }
        const now = performance.now();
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
            rec.ent.rg = p.rg || null;
            rec.ent.asmActive = !!p.asmActive;
            rec.ent.asmGates = p.asmGates || 0;
            rec.ent.ewJamming = !!p.ewJamming;
            rec.ent.ravenCoreDetached = !!p.ravenCoreDetached;
            rec.ent.dfmTargetId = p.dfmTargetId || null;
            if (p.aircraft && rec.ent.acKey !== p.aircraft && typeof AIRCRAFT !== 'undefined' && AIRCRAFT[p.aircraft]) {
              rec.ent.ac = AIRCRAFT[p.aircraft];
              rec.ent.acKey = p.aircraft;
              rec.ent.model = p.aircraft;
              rec.ent.callsign = `${p.callsign} [${AIRCRAFT[p.aircraft].name.split(' ')[0]}]`;
              rec.ent.name = rec.ent.callsign;
            }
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
            const Bspec = (typeof BOMB !== 'undefined' && BOMB[msg.wpnKey]) ? BOMB[msg.wpnKey] : null;
            W.bombs.push({
              id: Date.now() + Math.random(),
              mpBombId: bId,
              _fromRemote: true,
              type: msg.wpnKey || 'gbu31',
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
          if (typeof call === 'function' && !msg.ravenDetached) {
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
          // Enemy engaged DFM on us during ASM: wipe all ASM stacks/boost and lock out ASM for the rest of this turn!
          W.mpAsmLockedOutTurn = W.mpAsmTurnSeq || 1;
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
            call(W, `🚫 ${msg.attackerCallsign || '적기'} DFM 피격! ASM 중첩 소멸 · 이번 턴 ASM 사용 불가!`, '#ff4455');
          }
        } else if (msg.attackerId && msg.attackerId === MP_STATE.peerId) {
          if (typeof beep === 'function') beep(1180, 0.12, 0.05);
          if (typeof call === 'function') {
            call(W, `⚡ ASM 강제 차단! ${msg.targetCallsign || '적기'} 중첩 소멸 · 이번 턴 ASM 봉쇄!`, '#7dff8a');
          }
        }
        break;
      }

      case 'conquest:alert': {
        const W = getActiveWorld();
        if (W && W.isMultiplayer) {
          if (W.mpMatch && W.mpMatch.conquest) syncCapitalConquestDefenses(W, W.mpMatch.conquest);
          const col = msg.kind && msg.kind.includes('NUKE') ? '#ff9e44'
            : msg.kind === 'CARRIER_EXPOSED' || msg.kind === 'STRIKE_WINDOW_OPEN' || msg.kind === 'ASM_INTERCEPTED' ? '#7dff8a'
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
          }
          if (W.mpMode === 'CAPITAL_CONQUEST' && nextAcKey === (W.mpBaseAircraft || MP_STATE.lockedBaseAc)) {
            MP_STATE.pendingRespawnCustomLoadout = nextCustom;
          }
          const P = W.player;
          P.alive = true;
          P.ravenCoreDetached = false;
          P.ravenCoreDetachT = 0;
          P.hpMax = msg.hpMax || P.hpMax;
          P.hp = msg.hp || P.hpMax;
          P.subsys = null;
          if (typeof initSubsystems === 'function') initSubsystems(P);
          P.pos = (msg.pos || [0, 3000, 10000]).slice();
          P.f = V.norm(msg.fwd || [0, 0, -1]);
          P.r = V.norm(V.cross([0, 1, 0], P.f)) || [1, 0, 0];
          P.u = V.cross(P.f, P.r);
          P.vel = (msg.vel || V.mul(P.f, 240)).slice();
          P.thr = 0.78;
          P.fuel = P.fuelMax || P.fuel;
          if (P.st && P.stMax) Object.assign(P.st, P.stMax);
          W.mpRespawnT = 0;
          W.mpHoldRespawn = false;
          W.over = null;
          const acLabel = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[nextAcKey] && AIRCRAFT[nextAcKey].name) || nextAcKey.toUpperCase();
          if (typeof call === 'function') call(W, `REDEPLOYED — ${acLabel}${nextCustom ? ' [CUSTOM PYLON]' : ''}`, '#7dff8a');
        } else if (W.mpPeers && W.mpPeers.has(msg.peerId)) {
          const rec = W.mpPeers.get(msg.peerId);
          if (rec && rec.ent) {
            if (msg.aircraft && rec.ent.acKey !== msg.aircraft && typeof AIRCRAFT !== 'undefined' && AIRCRAFT[msg.aircraft]) {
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
        // PvP 채프/플레어 사출 동기화
        if (snap.chaffSeq && snap.chaffSeq > (ent._lastChaffSeq || 0)) {
          ent._lastChaffSeq = snap.chaffSeq;
          if (typeof dropCM === 'function') dropCM(W, ent, 2);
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
        const dfmPeerId = (W.mpDfmState && W.mpDfmState.active && W.mpDfmState.tgt && W.mpDfmState.tgt.peerId) ? W.mpDfmState.tgt.peerId : null;
        sendWs({
          type: 'state:update',
          pos: P.pos.map((n) => +n.toFixed(1)),
          vel: P.vel.map((n) => +n.toFixed(1)),
          fwd: P.f.map((n) => +n.toFixed(4)),
          up: P.u.map((n) => +n.toFixed(4)),
          spd: Math.round(V.len(P.vel)),
          ab: !!P.ab,
          lockTargetId,
          asmActive: !!(W.mpAsmState && W.mpAsmState.active),
          asmGates: (W.mpAsmState && W.mpAsmState.active) ? (W.mpAsmState.gatesPassed || 1) : 0,
          ewJamming: !!(P.jamT > 0 || P.ewMode === 'SPOT' || P.ewMode === 'BARRAGE'),
          ewMode: P.ewMode || 'ESM',
          chaffSeq: P._mpChaffSeq || (P.st ? (1000 - (P.st.cm || 0)) : 0),
          dfmCounter: (W.mpDfmThreat && W.mpDfmThreat.exec && W.mpDfmThreat.exec.t > 0)
            ? { seq: W.mpDfmThreat.exec.seq || 1, kind: W.mpDfmThreat.exec.kind || 'BARREL', isPsm: !!W.mpDfmThreat.exec.isPsm }
            : null,
          dfmTargetId: dfmPeerId,
          rg: rgPayload,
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
      const bots = (W.escorts || []).filter((e) => e.isMpBot).slice(0, 16).map((b) => ({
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
      sendWs({ type: 'host:world_sync', bots, tanker: tk, awacs: awSnap });
    }
  }

  function refillAllPlayerWeapons(W, P) {
    if (!P || !P.ac) return;
    const baseL = (P.loadout) || (P.ac.loadouts && P.ac.loadouts[P.loadoutIdx || 0]) || (P.ac.loadouts && P.ac.loadouts[0]);
    if (baseL && typeof loadoutStores === 'function') {
      P.st = loadoutStores(P.ac, baseL);
    } else if (P.st) {
      if (P.st.aim9 != null) P.st.aim9 = Math.max(P.st.aim9, 4);
      if (P.st.aim120 != null) P.st.aim120 = Math.max(P.st.aim120, 4);
      if (P.st.gun != null) P.st.gun = Math.max(P.st.gun, 500);
      if (P.st.cm != null) P.st.cm = Math.max(P.st.cm, 30);
    }
    if (P.ac.fuelLb) {
      const capMul = (typeof getNationDoctrine === 'function') ? (getNationDoctrine(P.ac.key).fuelCapMul || 1) : 1;
      P.fuel = Math.round(P.ac.fuelLb * capMul);
    }
    if (P.hasDropTank && P.extFuelMax > 0) P.extFuel = P.extFuelMax;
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
            P.hp = 0;
            P.alive = false;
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
    if (P && P.alive && cq && !cq.isNaval && cq.radarSite && cq.radarSite.enabled !== false) {
      const rs = cq.radarSite;
      const myTeam = W.mpTeam || 'BLUE';
      const agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
      const spd = V.len(P.vel || ZERO);
      const onStrip = (P.onGround || (agl < 16 && spd < 88)) && Math.abs(P.pos[0] - 550) < 95 && Math.abs(P.pos[2]) < 920;
      if (onStrip && (rs.owner === myTeam || rs.owner === 'NEUTRAL')) {
        if (!W.mpRunwayRearmDone) {
          W.mpRunwayRearmT = (W.mpRunwayRearmT || 0) + dt * resupMul;
          if (W.mpRunwayRearmT >= 3.5) {
            W.mpRunwayRearmDone = true;
            refillAllPlayerWeapons(W, P);
            P.hp = Math.round((P.ac.hp || 100) * ((doc && doc.hullMul) || 1));
            if (typeof resetAirSubsystems === 'function') resetAirSubsystems(P);
            if (typeof call === 'function') call(W, '🛠 레이더 사이트 활주로 재무장 · 재급유 완료!', '#54f0a0');
            if (typeof msg === 'function') msg(W, '전진 활주로 보급 완료! 전 무장·연료·기체 내구도가 100% 복구되었습니다.', 3.8);
          }
        }
      } else {
        W.mpRunwayRearmT = 0;
        if (agl > 40) W.mpRunwayRearmDone = false;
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
        const allyCnt = 1 + (W.allies ? W.allies.filter((a) => a && a.alive).length : 0) + (W.mpPeers ? Array.from(W.mpPeers.values()).filter((r) => r && r.alive && !r.hostile).length : 0);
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
      if (typeof msg === 'function') msg(W, 'AWACS 지휘관 전용 스킬입니다 ([F5]로 AWACS 지휘관 전환 가능).', 2.4);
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
      { kind: 'ASM',     text: '스트라이크 윈도우 개방 — 본진 총공격(ASM)!' },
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

  function sendMapWaypointPingLocal(wx, wz) {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer) return;
    const payload = {
      type: 'mp:ping',
      kind: 'AWACS_WP',
      text: `📍 AWACS 지정 웨이포인트 (${Math.round(wx / 1000)}km, ${Math.round(wz / 1000)}km)`,
      pos: [Math.round(wx), 2500, Math.round(wz)],
    };
    if (MP_STATE.connected) sendWs(payload);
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
    const cq = MP_STATE.room && MP_STATE.room.conquest;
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
    const cq = MP_STATE.room && MP_STATE.room.conquest;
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
      return { ok: false, reason: '적이 레이더 사이트를 점령했을 때만 기지 대공을 조작할 수 있습니다.' };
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
    // 2) 적 항공기 (AI 봇 + 적 유저)
    for (const e of (W.escorts || [])) {
      if (!e || !e.alive) continue;
      if (e.mpBotTeam && e.mpBotTeam === W.mpTeam) continue;
      const d = V.dist(pos, e.pos);
      if (d <= maxRange) out.push({ ent: e, d, isMsl: false, isGuidedBomb: false, isNukeBomb: false, isKinzhal: false, noSamLock: false });
    }
    if (W.mpPeers) {
      for (const r of W.mpPeers.values()) {
        if (!r || !r.alive || !r.hostile) continue;
        const d = V.dist(pos, r.pos);
        if (d <= maxRange) out.push({ ent: r, d, isMsl: false, isGuidedBomb: false, isNukeBomb: false, isKinzhal: false, noSamLock: false });
      }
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
            score: 0,
            resupplied: 0,
            esmSec: 0,
            deaths: 0,
            wasAlive: true,
          };
        }
        const st = W._aiAwacsState[tm];
        const awEnt = W.mpAwacs && W.mpAwacs[tm];
        const awAlive = !awEnt || awEnt.alive !== false;
        if (st.wasAlive && !awAlive) st.deaths++;
        st.wasAlive = awAlive;
        if (!awAlive) continue;

        st.score += 3.2 * dt;
        st.hvtCd -= dt;
        st.resupCd -= dt;
        st.dlCd -= dt;

        if (st.hvtCd <= 0) {
          st.hvtCd = 52;
          const enemies = tm === (W.mpTeam || 'BLUE') ? (W.escorts || []) : (W.allies || []);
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
          if (!e || e.isRemotePeer) continue;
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
      collectPool(W.allies, myT);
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

      // AWACS 저고도 급강하 ESM 실질 아군 지원 시간 누적
      if (W.mpIsAwacs && W.mpAwacs) {
        const myAw = W.mpAwacs[W.mpTeam || 'BLUE'];
        if (myAw && myAw.deployed && myAw.alive) {
          const awPos = myAw.pos || P.pos;
          for (const al of (W.allies || [])) {
            if (al && al.alive && V.dist(awPos, al.pos) <= 55000) tel.awacsEsmSec += dt;
          }
          if (W.mpPeers) {
            for (const r of W.mpPeers.values()) {
              if (r && r.alive && !r.hostile && V.dist(awPos, r.pos) <= 55000) tel.awacsEsmSec += dt;
            }
          }
        }
      }

      // 피탄 피해 누적
      if (tel._prevHp != null && P.hp < tel._prevHp) {
        tel.dmgTaken += (tel._prevHp - P.hp);
      }
      tel._prevHp = P.hp;

      // 컨퀘스트 레이더 사이트 점령 시간 누적
      const cq = MP_STATE.room && MP_STATE.room.conquest;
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
        if (W.mpPeers) {
          for (const r of W.mpPeers.values()) {
            if (!r || !r.alive) continue;
            if (V.dist(P.pos, r.pos) > jamR) continue;
            if (r.hostile) tel.ewEnemySec += dt * enemyMul;
            else if (!isSpot) tel.ewFriendlySec += dt; // 광역 재밍 시 아군 재밍 페널티 차감
          }
        }
        if (!isSpot) {
          for (const al of (W.allies || [])) {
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
    if (mb.firstBlood)    earned.push({ icon: '⚡', title: '선제 타격',         col: '#ffd24a', desc: '매치에서 최초로 적을 격추했다',                                   stat: 'FIRST BLOOD' });
    if (mb.lastStrike)    earned.push({ icon: '🏛', title: '최후의 일격',       col: '#ff9f43', desc: '적 기지를 마지막으로 타격하여 파괴했다',                          stat: '기지 파괴 막타' });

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
  function buildClassMvpsFromResult(mr) {
    if (!mr) return [];
    const resolveRealManeuver = (acKey) => {
      const k = String(acKey || '').toLowerCase();
      const ac = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k]) || null;
      if (ac && ac.hasViff) return { kind: 'VIFF', name: 'VIFF 노즐 추력편향 호버 반전', desc: '페가수스 노즐 편향 급제동 선회' };
      if (ac && ac.tvc) {
        const sig = (typeof getSignatureManeuverForAc === 'function') ? getSignatureManeuverForAc(ac) : null;
        return { kind: 'PSM', name: (sig && (sig.name || sig.title)) || '푸가초프 코브라 · 쿨비트 PSM', desc: '추력편향 노즐 고받음각 초저속 기수 반전' };
      }
      if (ac && ac.swing) return { kind: 'SWING', name: '가변익 최대 후퇴 초저공 고속 패스', desc: '주익 최대 후퇴 초음속 저공 돌파 & 줌 클라임' };
      const cls = (typeof AIRCRAFT_CLASS !== 'undefined' && AIRCRAFT_CLASS[k] && AIRCRAFT_CLASS[k].cat) || (ac && ac.role) || 'FIGHTER';
      if (cls === 'ATTACK' || cls === 'BOMBER' || k === 'bm335') {
        return { kind: 'STRIKE', name: '저공 침투 폭격·로켓 소사 & 플레어 이탈', desc: '대지 타격 완료 후 고각 브레이크어웨이 & 플레어 전개' };
      }
      return { kind: 'ROLL', name: '하이-G 빅토리 배럴 롤 & 줌 클라임', desc: '최대 애프터버너 연속 배럴 롤 축하 비행' };
    };
    const specialAcSet = new Set(['mig31', 'mig31k', 'f14d', 'pakdp', 'ea18g', 'j16d', 'j15dt', 'su24mp', 'tornado_ecr', 'f35c_nuke', 'ac130', 'x40', 'cfa44', 'pwmk1', 'adfx02', 'x02s', 'adf11f', 'xfa27', 'adf01']);
    const getCat = (r) => {
      const k = String(r.aircraft || '').toLowerCase();
      if (typeof AIRCRAFT_CLASS !== 'undefined' && AIRCRAFT_CLASS[k] && AIRCRAFT_CLASS[k].cat) return AIRCRAFT_CLASS[k].cat;
      if (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k] && AIRCRAFT[k].role) return AIRCRAFT[k].role;
      return r.role || 'FIGHTER';
    };
    const mvpBuckets = [
      { key: 'FIGHTER', title: '공중우세 MVP', col: '#38e8ff', test: (r) => !specialAcSet.has(String(r.aircraft || '').toLowerCase()) && getCat(r) === 'FIGHTER' },
      { key: 'MULTI',   title: '멀티롤 MVP',   col: '#a78bfa', test: (r) => !specialAcSet.has(String(r.aircraft || '').toLowerCase()) && (getCat(r) === 'MULTIROLE' || getCat(r) === 'STRIKE') },
      { key: 'ATTACK',  title: '공격·폭격 MVP', col: '#f59e0b', test: (r) => !specialAcSet.has(String(r.aircraft || '').toLowerCase()) && (getCat(r) === 'ATTACK' || getCat(r) === 'BOMBER' || String(r.aircraft || '').toLowerCase() === 'bm335') },
      { key: 'SPECIAL', title: '요격·특수 MVP', col: '#ff70d8', test: (r) => specialAcSet.has(String(r.aircraft || '').toLowerCase()) || getCat(r) === 'SPECIAL' },
    ];
    const classMvps = [];
    const fourClassOnly = [];
    const winTeam = (mr.winner === 'BLUE' || mr.winner === 'RED') ? mr.winner : null;
    const allBoard = Array.isArray(mr.scoreboard) ? mr.scoreboard : [];
    const poolForMvp = winTeam
      ? (allBoard.filter((r) => r.team === winTeam).length ? allBoard.filter((r) => r.team === winTeam) : allBoard)
      : allBoard;

    const beamAcSet = new Set(['x02s', 'cfa44', 'pwmk1', 'adfx02', 'adf11f', 'adf01']);
    const ewAcSet = new Set(['ea18g', 'j16d', 'j15dt', 'su24mp', 'tornado_ecr']);
    const bomberAcSet = new Set(['b1b', 'b2a', 'tu22', 'tu160m2', 'h6k', 'h20', 'pakda', 'bm335']);

    for (const bk of mvpBuckets) {
      const cands = poolForMvp.filter((r) => !r.isAwacs && bk.test(r)).sort((a, b) => (b.score || 0) - (a.score || 0) || (b.kills || 0) - (a.kills || 0));
      if (cands.length) {
        const top = cands[0];
        const k = String(top.aircraft || '').toLowerCase();
        const realM = resolveRealManeuver(k);
        let actionKind = 'FIGHTER_BVR';
        let actionName = `${realM.name} → 전방 적기 BVR 격추`;
        let actionDesc = '고받음각 기동 직후 중·장거리 미사일 2연발 사출 · 전방 적기 공중 폭파';
        if (bk.key === 'MULTI') {
          actionKind = 'MULTI_AGM';
          actionName = '하부 파일런 공대지 순항미사일 원거리 타격';
          actionDesc = '저공 고속 접근 중 장거리 공대지 미사일 2발 사출 · 지상 핵심 표적 직격';
        } else if (bk.key === 'ATTACK') {
          if (bomberAcSet.has(k)) {
            actionKind = 'ATTACK_BOMB';
            actionName = '초저공 침투 융단 폭격 & 플레어 이탈';
            actionDesc = '대형 폭탄 4연발 투하 · 연쇄 충격파 폭발 후 플레어 전개 이탈';
          } else {
            actionKind = 'ATTACK_ROCKET';
            actionName = '저공 강하 기관포 · 로켓 연속 소사';
            actionDesc = '전방 지상 표적을 향해 기관포·로켓 포드 집중 화력 소사 · 연쇄 폭발';
          }
        } else if (bk.key === 'SPECIAL') {
          if (beamAcSet.has(k)) {
            actionKind = 'SPECIAL_BEAM';
            actionName = (k === 'adfx02' || k === 'adf01' || k === 'adf11f') ? '전술 레이저(TLS) 직격 조사 · 적기 관통' : '초고속 레일건(EML) 일격 관통 격추';
            actionDesc = '전방 적기를 향해 고에너지 빔/레일건 직격 발사 · 공중 폭파';
          } else if (ewAcSet.has(k)) {
            actionKind = 'SPECIAL_EW';
            actionName = '광역 전자전 재밍 펄스 & 대레이더 정밀 사격';
            actionDesc = '전자전 재밍 파동 전개 직후 전방 적기·방공망 무력화';
          } else {
            actionKind = 'SPECIAL_ZOOM';
            actionName = '초고속 급상승 · 전방 적기 기관포/장거리 요격';
            actionDesc = '고속 줌클라임 상승 후 전방 표적 집중 사격 · 공중 폭파';
          }
        }
        const entry = {
          ...bk,
          player: top,
          realManeuverKind: realM.kind,
          maneuver: { kind: actionKind, name: actionName, desc: actionDesc },
        };
        classMvps.push(entry);
        fourClassOnly.push(entry);
      }
    }

    // 1막: 승리 팀 AWACS(인간 또는 AI 지휘관) + 4대 병과 MVP 편대 통과!
    if (winTeam) {
      const srvAw = (MP_STATE.room && MP_STATE.room.awacs) || {};
      const winAwLobby = MP_STATE.awacsLobby && MP_STATE.awacsLobby[winTeam];
      const winAwCmdId = (srvAw.commander && srvAw.commander[winTeam]) || (winAwLobby && winAwLobby.commanderId);
      const winAwType = ((srvAw.awacsType && srvAw.awacsType[winTeam]) || (winAwLobby && winAwLobby.awacsType) || (winTeam === 'RED' ? 'a100' : 'e737')).toLowerCase();
      const winAwPlayer = allBoard.find((r) => r.team === winTeam && (r.isAwacs || (winAwCmdId && r.id === winAwCmdId)))
        || { id: `AI_AWACS_${winTeam}`, callsign: winTeam === 'BLUE' ? 'AWACS SKYEYE' : 'AWACS LONGBOW', team: winTeam, aircraft: winAwType, score: 0, isBot: true, isAwacs: true };
      const escortLineup = fourClassOnly.slice(0, 4);
      const fallbackPilots = poolForMvp.filter((r) => r.id !== winAwPlayer.id && !r.isAwacs);
      for (let fi = 0; escortLineup.length < 4 && fi < fallbackPilots.length; fi++) {
        const fp = fallbackPilots[fi];
        if (!escortLineup.some((e) => e.player.id === fp.id)) {
          const bk = mvpBuckets[escortLineup.length] || mvpBuckets[0];
          escortLineup.push({ ...bk, player: fp, maneuver: resolveRealManeuver(fp.aircraft) });
        }
      }
      classMvps.unshift({
        key: 'AWACS_CMD',
        title: winAwPlayer.isBot ? '📡 승리 팀 AI AWACS 지휘관' : '📡 승리 팀 AWACS 지휘관 MVP',
        col: '#38f2ff',
        player: Object.assign({}, winAwPlayer, { aircraft: winAwType }),
        escorts: escortLineup,
        maneuver: {
          kind: 'AWACS_ESCORT',
          name: '승리 편대 통과 · 지휘관기 채프/플레어 축하 살보',
          desc: `${winTeam} 지휘관(${winAwType.toUpperCase()}) & 4대 병과 에이스 편대 비행`,
        },
      });
      // 본인 AWACS 전적 로컬 1회 기록
      if (MP_STATE.isAwacs && MP_STATE._lastAwacsStatMatchId !== (mr.matchId || mr.winReason)) {
        MP_STATE._lastAwacsStatMatchId = mr.matchId || mr.winReason || String(Date.now());
        try {
          const st = JSON.parse(localStorage.getItem('fs_awacs_stats_v1') || '{"wins":0,"matches":0}');
          st.matches = (st.matches || 0) + 1;
          const myTeamRes = allBoard.find((r) => r.id === MP_STATE.peerId)?.team;
          if (myTeamRes && myTeamRes === winTeam) st.wins = (st.wins || 0) + 1;
          localStorage.setItem('fs_awacs_stats_v1', JSON.stringify(st));
        } catch (_) {}
      }
    }
    if (!classMvps.length && allBoard.length) {
      const top = allBoard[0];
      classMvps.push({ key: 'OVERALL', title: '종합 에이스 MVP', col: '#ffd24a', player: top, maneuver: { kind: 'FIGHTER_BVR', name: '빅토리 패스 · 전방 적기 BVR 격추', desc: '승리 에이스 단독 클로즈업' } });
    }
    return classMvps;
  }

  function finishMvpCutscene(suppressOpenResult) {
    if (MP_STATE._cinemaRaf) { cancelAnimationFrame(MP_STATE._cinemaRaf); MP_STATE._cinemaRaf = null; }
    if (MP_STATE._cinemaKeyHandler) {
      window.removeEventListener('keydown', MP_STATE._cinemaKeyHandler, true);
      MP_STATE._cinemaKeyHandler = null;
    }
    const oldEl = document.getElementById('mp-mvp-cinema-wrap');
    if (oldEl && oldEl.parentNode) oldEl.parentNode.removeChild(oldEl);
    MP_STATE.mvpCutsceneActive = false;
    if (!suppressOpenResult && MP_STATE.matchResult) {
      MP_STATE.open = true;
      renderMpOverlay();
    }
  }

  function startMvpCutscene(mr) {
    finishMvpCutscene(true);
    const acts = buildClassMvpsFromResult(mr);
    MP_STATE._classMvps = acts;
    if (!acts.length) {
      MP_STATE.open = true;
      renderMpOverlay();
      return;
    }
    MP_STATE.mvpCutsceneActive = true;

    const wrap = document.createElement('div');
    wrap.id = 'mp-mvp-cinema-wrap';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9950;background:#040a12;overflow:hidden;user-select:none;font-family:inherit;';
    wrap.innerHTML = `
      <canvas id="mp-mvp-cinema" style="position:absolute;inset:0;width:100%;height:100%;display:block;"></canvas>
      <button id="mp-mvp-skip-btn" style="position:absolute;right:24px;bottom:22px;z-index:10;padding:8px 16px;border-radius:6px;border:1px solid rgba(120,220,255,0.65);background:rgba(6,18,28,0.82);color:#d8f6ff;font-size:12.5px;font-weight:700;cursor:pointer;letter-spacing:0.5px;">⏭ 컷신 건너뛰기 [SPACE]</button>
    `;
    document.body.appendChild(wrap);

    const canvas = document.getElementById('mp-mvp-cinema');
    const skipBtn = document.getElementById('mp-mvp-skip-btn');
    if (skipBtn) skipBtn.addEventListener('click', () => finishMvpCutscene(false));
    const onKey = (ev) => {
      if (ev.code === 'Space' || ev.code === 'Escape' || ev.code === 'Enter') {
        ev.preventDefault();
        ev.stopPropagation();
        finishMvpCutscene(false);
      }
    };
    MP_STATE._cinemaKeyHandler = onKey;
    window.addEventListener('keydown', onKey, true);

    const ctx = canvas.getContext('2d');
    const actDurs = acts.map((a, idx) => (idx === 0 && a.maneuver.kind === 'AWACS_ESCORT' ? 4.8 : 3.9));
    const totalDur = actDurs.reduce((s, d) => s + d, 0);
    const startMs = performance.now();

    // 3D 모델 투영 헬퍼 (MODELS 실기 3D 폴리곤 사용!)
    const drawModel3D = (acKey, pos, yaw, pitch, roll, scale, camPos, camF, camR, camU, focal, abOn, customTint) => {
      const k = String(acKey || 'f16').toLowerCase();
      const M = (typeof MODELS !== 'undefined' && (MODELS[k] || MODELS.f16)) || null;
      if (!M || !Array.isArray(M.polys)) return;
      const baseRgb = customTint || ((typeof SEL_COL !== 'undefined' && SEL_COL[k]) ? SEL_COL[k] : [140, 156, 174]);
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const cr = Math.cos(roll), sr = Math.sin(roll);
      // Forward, Right, Up basis for aircraft
      const af = [sy * cp, sp, cy * cp];
      const ar0 = [cy, 0, -sy];
      const au0 = [-sy * sp, cp, -cy * sp];
      const ar = [ar0[0] * cr + au0[0] * sr, ar0[1] * cr + au0[1] * sr, ar0[2] * cr + au0[2] * sr];
      const au = [-ar0[0] * sr + au0[0] * cr, -ar0[1] * sr + au0[1] * cr, -ar0[2] * sr + au0[2] * cr];

      const toW = (v) => [
        pos[0] + (ar[0] * v[0] + au[0] * v[1] + af[0] * v[2]) * scale,
        pos[1] + (ar[1] * v[0] + au[1] * v[1] + af[1] * v[2]) * scale,
        pos[2] + (ar[2] * v[0] + au[2] * v[1] + af[2] * v[2]) * scale,
      ];
      const projPt = (wp) => {
        const dx = wp[0] - camPos[0], dy = wp[1] - camPos[1], dz = wp[2] - camPos[2];
        const cz = dx * camF[0] + dy * camF[1] + dz * camF[2];
        if (cz < 1.2) return null;
        const cx = dx * camR[0] + dy * camR[1] + dz * camR[2];
        const cy2 = dx * camU[0] + dy * camU[1] + dz * camU[2];
        return [canvas.width * 0.5 + (cx / cz) * focal, canvas.height * 0.5 - (cy2 / cz) * focal, cz];
      };

      const drawList = [];
      const sun = [0.45, 0.72, -0.52];
      for (const poly of M.polys) {
        const pts = poly[0];
        if (!pts || pts.length < 3) continue;
        const wpts = pts.map(toW);
        const spts = wpts.map(projPt);
        if (spts.some((p) => !p)) continue;
        const zAvg = spts.reduce((s, p) => s + p[2], 0) / spts.length;
        const e1 = [wpts[1][0] - wpts[0][0], wpts[1][1] - wpts[0][1], wpts[1][2] - wpts[0][2]];
        const e2 = [wpts[2][0] - wpts[0][0], wpts[2][1] - wpts[0][1], wpts[2][2] - wpts[0][2]];
        const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const nl = Math.hypot(nx, ny, nz) || 1;
        const ndl = Math.abs((nx * sun[0] + ny * sun[1] + nz * sun[2]) / nl);
        const shade = (poly[1] || 0.8) * (0.52 + 0.62 * ndl);
        const role = poly[2];
        let r = baseRgb[0] * shade, g = baseRgb[1] * shade, b = baseRgb[2] * shade;
        if (role === 'canopy') { r = 42 * shade + 28; g = 88 * shade + 44; b = 124 * shade + 58; }
        else if (role === 'intake' || role === 'nozzle') { r = 28 * shade; g = 34 * shade; b = 42 * shade; }
        else if (role === 'bodyDark') { r *= 0.72; g *= 0.72; b *= 0.75; }
        else if (role === 'accent') { r = 215 * shade; g = 65 * shade; b = 55 * shade; }
        drawList.push({
          z: zAvg,
          spts,
          col: `rgb(${Math.min(255, Math.max(0, r | 0))},${Math.min(255, Math.max(0, g | 0))},${Math.min(255, Math.max(0, b | 0))})`,
        });
      }
      if (abOn && Array.isArray(M.flames)) {
        const fY = M.flameY || 0, nR = (M.nozzleR || 0.45) * 0.95;
        const tZ = M.tailZ || -8;
        for (const fItem of M.flames) {
          const isV = Array.isArray(fItem);
          const fx = isV ? fItem[0] : fItem, fy = isV ? fItem[1] : fY, fz = isV ? fItem[2] : tZ;
          const flen = 5.5 + Math.random() * 2.4;
          const pA = projPt(toW([fx - nR, fy, fz]));
          const pB = projPt(toW([fx + nR, fy, fz]));
          const pC = projPt(toW([fx, fy, fz - flen]));
          if (pA && pB && pC) {
            drawList.push({ z: (pA[2] + pB[2] + pC[2]) / 3, spts: [pA, pB, pC], col: 'rgba(255,155,48,0.88)' });
          }
        }
      }
      drawList.sort((a, b) => b.z - a.z);
      for (const item of drawList) {
        ctx.fillStyle = item.col;
        ctx.beginPath();
        ctx.moveTo(item.spts[0][0], item.spts[0][1]);
        for (let i = 1; i < item.spts.length; i++) ctx.lineTo(item.spts[i][0], item.spts[i][1]);
        ctx.closePath();
        ctx.fill();
      }
      return projPt(pos);
    };

    const drawExplosion = (sx, sy, rad, alpha) => {
      if (rad <= 1 || alpha <= 0.01) return;
      const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
      gr.addColorStop(0, `rgba(255,255,220,${alpha.toFixed(2)})`);
      gr.addColorStop(0.35, `rgba(255,150,35,${(alpha * 0.9).toFixed(2)})`);
      gr.addColorStop(0.75, `rgba(220,45,15,${(alpha * 0.55).toFixed(2)})`);
      gr.addColorStop(1, 'rgba(60,10,5,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
    };

    const renderFrame = (nowMs) => {
      if (!MP_STATE.mvpCutsceneActive || !document.body.contains(canvas)) {
        MP_STATE._cinemaRaf = null;
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(640, Math.round(window.innerWidth * dpr));
      const ch = Math.max(360, Math.round(window.innerHeight * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }

      const elapsed = (nowMs - startMs) / 1000;
      if (elapsed >= totalDur) {
        finishMvpCutscene(false);
        return;
      }
      let acc = 0, actIdx = 0;
      for (let i = 0; i < actDurs.length; i++) {
        if (elapsed < acc + actDurs[i]) { actIdx = i; break; }
        acc += actDurs[i];
      }
      const act = acts[actIdx];
      const u = clamp((elapsed - acc) / actDurs[actIdx], 0, 1);
      const Wc = canvas.width, Hc = canvas.height;
      const focal = Hc * 1.18;

      // 1) 시네마틱 고공 하늘 + 석양/청공 그라데이션 + 구름층
      const isFlyby = act.maneuver.kind === 'AWACS_ESCORT';
      const sky = ctx.createLinearGradient(0, 0, 0, Hc);
      if (isFlyby) {
        sky.addColorStop(0, '#07162a');
        sky.addColorStop(0.48, '#17406b');
        sky.addColorStop(0.76, '#487aa0');
        sky.addColorStop(1, '#c98e5b');
      } else {
        sky.addColorStop(0, '#06111f');
        sky.addColorStop(0.55, '#13314d');
        sky.addColorStop(0.84, '#294c66');
        sky.addColorStop(1, '#12202c');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, Wc, Hc);

      // 태양 광채 & 흐르는 구름 밴드
      const sunX = Wc * (isFlyby ? 0.78 : 0.22), sunY = Hc * 0.24;
      const sunG = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, Hc * 0.34);
      sunG.addColorStop(0, 'rgba(255,246,210,0.65)');
      sunG.addColorStop(0.25, 'rgba(255,205,135,0.22)');
      sunG.addColorStop(1, 'rgba(255,180,100,0)');
      ctx.fillStyle = sunG;
      ctx.fillRect(0, 0, Wc, Hc);
      ctx.fillStyle = 'rgba(220,238,255,0.09)';
      for (let ci = 0; ci < 10; ci++) {
        const cx = ((ci * 0.17 + elapsed * (0.04 + (ci % 3) * 0.015)) % 1.3 - 0.15) * Wc;
        const cy = Hc * (0.58 + (ci % 4) * 0.08);
        ctx.beginPath(); ctx.ellipse(cx, cy, Wc * (0.12 + (ci % 3) * 0.05), Hc * 0.024, 0, 0, Math.PI * 2); ctx.fill();
      }

      // 3D 카메라 구축 헬퍼
      const buildCam = (camP, lookP) => {
        const fx = lookP[0] - camP[0], fy = lookP[1] - camP[1], fz = lookP[2] - camP[2];
        const fl = Math.hypot(fx, fy, fz) || 1;
        const camF = [fx / fl, fy / fl, fz / fl];
        let rx = camF[2], ry = 0, rz = -camF[0];
        const rl = Math.hypot(rx, rz) || 1;
        const camR = [rx / rl, 0, rz / rl];
        const camU = [
          camR[1] * camF[2] - camR[2] * camF[1],
          camR[2] * camF[0] - camR[0] * camF[2],
          camR[0] * camF[1] - camR[1] * camF[0],
        ];
        return { camP, camF, camR, camU };
      };
      const projW = (cam, wp) => {
        const dx = wp[0] - cam.camP[0], dy = wp[1] - cam.camP[1], dz = wp[2] - cam.camP[2];
        const cz = dx * cam.camF[0] + dy * cam.camF[1] + dz * cam.camF[2];
        if (cz < 1.0) return null;
        const cx = dx * cam.camR[0] + dy * cam.camR[1] + dz * cam.camR[2];
        const cy = dx * cam.camU[0] + dy * cam.camU[1] + dz * cam.camU[2];
        return [Wc * 0.5 + (cx / cz) * focal, Hc * 0.5 - (cy / cz) * focal, cz];
      };

      // 2) 막별 3D 기체 연출
      const kind = act.maneuver.kind;
      if (kind === 'AWACS_ESCORT') {
        // [1막] 승리 편대 풀스크린 통과 (AWACS 중앙 + 4대 병과 MVP V자 편대 + 축하 플레어/채프 살보!)
        const zLead = -110 + u * 235;
        const cam = buildCam([28 - u * 18, 12 + Math.sin(u * Math.PI) * 5, 42 - u * 26], [0, 2, zLead + 6]);
        const escorts = act.escorts || [];
        const slots = [
          [-26, -3.5, -18, 0.08],
          [ 26, -3.5, -18, -0.08],
          [-50, -7.5, -38, 0.14],
          [ 50, -7.5, -38, -0.14],
        ];
        // 편대기들 + AWACS를 거리순으로 렌더링
        const units = [{ key: act.player.aircraft || 'e737', pos: [0, 3, zLead], roll: Math.sin(u * 3) * 0.05, scale: 1.05, ab: false, isAw: true }];
        for (let i = 0; i < Math.min(4, escorts.length); i++) {
          const sl = slots[i];
          units.push({ key: escorts[i].player.aircraft || 'f16', pos: [sl[0], sl[1], zLead + sl[2]], roll: sl[3] + Math.sin(u * 4 + i) * 0.08, scale: 1.0, ab: true });
        }
        units.sort((a, b) => Math.hypot(b.pos[0] - cam.camP[0], b.pos[2] - cam.camP[2]) - Math.hypot(a.pos[0] - cam.camP[0], a.pos[2] - cam.camP[2]));
        for (const un of units) {
          const sp = drawModel3D(un.key, un.pos, 0, 0.03, un.roll, un.scale, cam.camP, cam.camF, cam.camR, cam.camU, focal, un.ab);
          // 축하 플레어 살보 (AWACS & 편대기 후방)
          if (u > 0.16 && sp) {
            const cnt = un.isAw ? 14 : 6;
            for (let fi = 0; fi < cnt; fi++) {
              const fAge = (u - 0.16) * 3.5 - fi * 0.12;
              if (fAge <= 0 || fAge > 1.8) continue;
              const side = (fi % 2 === 0 ? -1 : 1);
              const fp = [un.pos[0] + side * (4 + fAge * 14), un.pos[1] - fAge * 9 - fAge * fAge * 4, un.pos[2] - 8 - fAge * 26];
              const fsp = projW(cam, fp);
              if (fsp) {
                const aF = Math.max(0, 1 - fAge / 1.8);
                drawExplosion(fsp[0], fsp[1], (un.isAw ? 11 : 7) * (1 + fAge * 0.3) * dpr, aF);
              }
            }
          }
        }
      } else {
        // [2~5막] 각 병과 에이스 개별 3D 클로즈업 + 병과 특색 전투 액션!
        const acK = String(act.player.aircraft || 'f16').toLowerCase();
        const heroPos = [Math.sin(u * Math.PI) * 5, Math.sin(u * Math.PI * 1.4) * 3, 0];
        const heroPitch = kind === 'SPECIAL_ZOOM' ? (0.14 + u * 0.24) : (kind === 'ATTACK_ROCKET' ? (-0.16 + Math.max(0, u - 0.62) * 0.85) : Math.sin(u * Math.PI) * 0.14);
        const heroRoll = kind === 'FIGHTER_BVR' ? Math.sin(u * Math.PI * 1.6) * 0.58 : (kind === 'ATTACK_BOMB' ? (u > 0.65 ? (u - 0.65) * 1.6 : 0.12) : Math.sin(u * Math.PI) * 0.28);
        // 저각도 역동적 클로즈업 추적 카메라 (좌전방/우전방에서 기체를 근접 포착하며 살짝 선회)
        const camAng = -0.58 + u * 0.42;
        const camDist = 28 - Math.sin(u * Math.PI) * 4;
        const cam = buildCam(
          [heroPos[0] + Math.sin(camAng) * camDist, heroPos[1] - 3.5 + u * 5.0, heroPos[2] + Math.cos(camAng) * camDist],
          [heroPos[0], heroPos[1] + 0.5, heroPos[2] + 6]
        );

        // 병과별 전방 3D 표적 및 무기 발사 이펙트!
        if (kind === 'FIGHTER_BVR' || kind === 'SPECIAL_BEAM' || kind === 'SPECIAL_ZOOM' || kind === 'SPECIAL_EW') {
          const tgtPos = [14 - u * 8, 6 + Math.sin(u * 3) * 2, 135 - u * 25];
          const hitT = kind === 'SPECIAL_BEAM' ? 0.52 : 0.68;
          if (u < hitT + 0.08) {
            const tgtAc = (kind === 'SPECIAL_ZOOM') ? 'a100' : ((act.player.team === 'RED') ? 'f15' : 'su27');
            drawModel3D(tgtAc, tgtPos, Math.PI * 0.88, -0.05, 0.22, 1.0, cam.camP, cam.camF, cam.camR, cam.camU, focal, true, [185, 80, 75]);
          }
          // 1) 에이스 기체 본체 3D 렌더
          drawModel3D(acK, heroPos, 0, heroPitch, heroRoll, 1.05, cam.camP, cam.camF, cam.camR, cam.camU, focal, true);

          // 2) 병과별 사격 연출
          if (kind === 'FIGHTER_BVR' && u >= 0.22 && u <= hitT) {
            const mu = (u - 0.22) / (hitT - 0.22);
            for (const sgn of [-1, 1]) {
              const mPos = [
                heroPos[0] + sgn * 3.5 * (1 - mu) + (tgtPos[0] - heroPos[0]) * mu,
                heroPos[1] - 1.2 * (1 - mu) + (tgtPos[1] - heroPos[1]) * mu,
                heroPos[2] + 4 + (tgtPos[2] - heroPos[2] - 4) * mu,
              ];
              const mTail = [
                heroPos[0] + sgn * 3.5 * (1 - Math.max(0, mu - 0.18)) + (tgtPos[0] - heroPos[0]) * Math.max(0, mu - 0.18),
                heroPos[1] - 1.2 * (1 - Math.max(0, mu - 0.18)) + (tgtPos[1] - heroPos[1]) * Math.max(0, mu - 0.18),
                heroPos[2] + 4 + (tgtPos[2] - heroPos[2] - 4) * Math.max(0, mu - 0.18),
              ];
              const p1 = projW(cam, mPos), p0 = projW(cam, mTail);
              if (p1 && p0) {
                ctx.strokeStyle = 'rgba(235,245,255,0.85)'; ctx.lineWidth = 3 * dpr;
                ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
                drawExplosion(p1[0], p1[1], 8 * dpr, 0.95);
              }
            }
          } else if (kind === 'SPECIAL_BEAM' && u >= 0.30 && u <= hitT + 0.14) {
            const pStart = projW(cam, [heroPos[0], heroPos[1], heroPos[2] + 6]);
            const pEnd = projW(cam, tgtPos);
            if (pStart && pEnd) {
              const bCol = acK === 'pwmk1' ? '#ff7a22' : ((acK === 'adfx02' || acK === 'adf01') ? '#ff2a4b' : '#38f2ff');
              ctx.save();
              ctx.strokeStyle = bCol; ctx.lineWidth = 10 * dpr; ctx.globalAlpha = 0.55;
              ctx.beginPath(); ctx.moveTo(pStart[0], pStart[1]); ctx.lineTo(pEnd[0], pEnd[1]); ctx.stroke();
              ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5 * dpr; ctx.globalAlpha = 0.96;
              ctx.beginPath(); ctx.moveTo(pStart[0], pStart[1]); ctx.lineTo(pEnd[0], pEnd[1]); ctx.stroke();
              ctx.restore();
            }
          } else if ((kind === 'SPECIAL_ZOOM' || kind === 'SPECIAL_EW') && u >= 0.24 && u <= hitT) {
            if (kind === 'SPECIAL_EW') {
              const hc = projW(cam, heroPos);
              if (hc) {
                for (let ri = 0; ri < 3; ri++) {
                  const rr = (((u * 2.4 + ri * 0.33) % 1) * 180 + 20) * dpr;
                  ctx.strokeStyle = `rgba(56,242,255,${(0.75 * (1 - rr / (200 * dpr))).toFixed(2)})`;
                  ctx.lineWidth = 2.2 * dpr;
                  ctx.beginPath(); ctx.arc(hc[0], hc[1], rr, 0, Math.PI * 2); ctx.stroke();
                }
              }
            }
            // 고속 기관포 예광탄 연사 스트림!
            for (let bi = 0; bi < 8; bi++) {
              const bu = ((u - 0.24) * 3.8 + bi * 0.12) % 1;
              const bp1 = [heroPos[0] + (tgtPos[0] - heroPos[0]) * bu, heroPos[1] + (tgtPos[1] - heroPos[1]) * bu, heroPos[2] + 5 + (tgtPos[2] - heroPos[2] - 5) * bu];
              const bp0 = [heroPos[0] + (tgtPos[0] - heroPos[0]) * Math.max(0, bu - 0.09), heroPos[1] + (tgtPos[1] - heroPos[1]) * Math.max(0, bu - 0.09), heroPos[2] + 5 + (tgtPos[2] - heroPos[2] - 5) * Math.max(0, bu - 0.09)];
              const sp1 = projW(cam, bp1), sp0 = projW(cam, bp0);
              if (sp1 && sp0) {
                ctx.strokeStyle = '#ffdf66'; ctx.lineWidth = 2.6 * dpr;
                ctx.beginPath(); ctx.moveTo(sp0[0], sp0[1]); ctx.lineTo(sp1[0], sp1[1]); ctx.stroke();
              }
            }
          }
          // 3) 적기 공중 폭파!
          if (u >= hitT) {
            const eu = (u - hitT) / (1 - hitT);
            const ep = projW(cam, tgtPos);
            if (ep) {
              drawExplosion(ep[0], ep[1], (34 + eu * 95) * dpr, Math.max(0, 1 - eu * 0.85));
              ctx.strokeStyle = `rgba(255,215,120,${Math.max(0, 0.7 - eu).toFixed(2)})`;
              ctx.lineWidth = 2.5 * dpr;
              ctx.beginPath(); ctx.arc(ep[0], ep[1], (25 + eu * 130) * dpr, 0, Math.PI * 2); ctx.stroke();
            }
          }
        } else {
          // MULTI_AGM / ATTACK_ROCKET / ATTACK_BOMB: 대지 타격 시그니처 액션!
          drawModel3D(acK, heroPos, 0, heroPitch, heroRoll, 1.05, cam.camP, cam.camF, cam.camR, cam.camU, focal, true);
          const gndTgt = [6, -34, 115];
          if (kind === 'MULTI_AGM') {
            const hitT = 0.66;
            if (u >= 0.20 && u <= hitT) {
              const mu = (u - 0.20) / (hitT - 0.20);
              for (const sgn of [-1, 1]) {
                const mp = [heroPos[0] + sgn * 4.5 * (1 - mu) + (gndTgt[0] - heroPos[0]) * mu, heroPos[1] - 2.0 + (gndTgt[1] - heroPos[1] + 2.0) * (mu * mu), heroPos[2] + 3 + (gndTgt[2] - heroPos[2] - 3) * mu];
                const mt = [heroPos[0] + sgn * 4.5 * (1 - Math.max(0, mu - 0.16)) + (gndTgt[0] - heroPos[0]) * Math.max(0, mu - 0.16), heroPos[1] - 2.0 + (gndTgt[1] - heroPos[1] + 2.0) * Math.pow(Math.max(0, mu - 0.16), 2), heroPos[2] + 3 + (gndTgt[2] - heroPos[2] - 3) * Math.max(0, mu - 0.16)];
                const p1 = projW(cam, mp), p0 = projW(cam, mt);
                if (p1 && p0) {
                  ctx.strokeStyle = 'rgba(255,235,175,0.9)'; ctx.lineWidth = 3.2 * dpr;
                  ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
                  drawExplosion(p1[0], p1[1], 7 * dpr, 0.95);
                }
              }
            }
            if (u >= hitT) {
              const eu = (u - hitT) / (1 - hitT);
              const ep = projW(cam, gndTgt);
              if (ep) drawExplosion(ep[0], ep[1], (38 + eu * 110) * dpr, Math.max(0, 1 - eu * 0.85));
            }
          } else if (kind === 'ATTACK_ROCKET') {
            // 로켓 + 기관포 집중 소사!
            if (u >= 0.15 && u <= 0.78) {
              for (let ri = 0; ri < 12; ri++) {
                const ru = ((u - 0.15) * 3.2 + ri * 0.083) % 1;
                const sgn = ri % 2 === 0 ? -1 : 1;
                const rp1 = [heroPos[0] + sgn * 3.2 * (1 - ru) + (gndTgt[0] + sgn * 6 - heroPos[0]) * ru, heroPos[1] - 1.2 + (gndTgt[1] - heroPos[1] + 1.2) * ru, heroPos[2] + 4 + (gndTgt[2] - heroPos[2] - 4) * ru];
                const rp0 = [heroPos[0] + sgn * 3.2 * (1 - Math.max(0, ru - 0.10)) + (gndTgt[0] + sgn * 6 - heroPos[0]) * Math.max(0, ru - 0.10), heroPos[1] - 1.2 + (gndTgt[1] - heroPos[1] + 1.2) * Math.max(0, ru - 0.10), heroPos[2] + 4 + (gndTgt[2] - heroPos[2] - 4) * Math.max(0, ru - 0.10)];
                const sp1 = projW(cam, rp1), sp0 = projW(cam, rp0);
                if (sp1 && sp0) {
                  ctx.strokeStyle = ri % 3 === 0 ? '#ff9933' : '#ffeb66'; ctx.lineWidth = 2.8 * dpr;
                  ctx.beginPath(); ctx.moveTo(sp0[0], sp0[1]); ctx.lineTo(sp1[0], sp1[1]); ctx.stroke();
                }
              }
            }
            if (u >= 0.42) {
              for (let ei = 0; ei < 4; ei++) {
                const eu = clamp((u - 0.42 - ei * 0.09) / 0.42, 0, 1);
                if (eu <= 0) continue;
                const ep = projW(cam, [gndTgt[0] + (ei - 1.5) * 9, gndTgt[1], gndTgt[2] + ei * 6]);
                if (ep) drawExplosion(ep[0], ep[1], (24 + eu * 68) * dpr, Math.max(0, 1 - eu * 0.9));
              }
            }
          } else {
            // ATTACK_BOMB: 4발 폭탄 연속 투하 + 연쇄 폭발 + 플레어 이탈!
            for (let bi = 0; bi < 4; bi++) {
              const bt0 = 0.16 + bi * 0.10;
              const bu = clamp((u - bt0) / 0.34, 0, 1);
              if (u >= bt0 && bu < 1) {
                const bp = [heroPos[0] + (bi - 1.5) * 2.2, heroPos[1] - 2.5 - bu * bu * 32, heroPos[2] + bu * 78];
                const sp = projW(cam, bp);
                if (sp) {
                  ctx.fillStyle = '#d4e2ec';
                  ctx.beginPath(); ctx.ellipse(sp[0], sp[1], 4.5 * dpr, 2.2 * dpr, 0.3, 0, Math.PI * 2); ctx.fill();
                }
              } else if (bu >= 1) {
                const eu = clamp((u - bt0 - 0.34) / 0.45, 0, 1);
                const ep = projW(cam, [heroPos[0] + (bi - 1.5) * 7, -34, 78 + bi * 9]);
                if (ep) drawExplosion(ep[0], ep[1], (34 + eu * 90) * dpr, Math.max(0, 1 - eu * 0.88));
              }
            }
          }
        }
      }

      // 3) 막 전환 시네마틱 페이드/플래시 + 상하 레터박스 + 에이스 네임플레이트 HUD
      const barH = Math.round(Hc * 0.125);
      ctx.fillStyle = 'rgba(3, 8, 14, 0.92)';
      ctx.fillRect(0, 0, Wc, barH);
      ctx.fillRect(0, Hc - barH, Wc, barH);
      ctx.fillStyle = act.col || '#38f2ff';
      ctx.fillRect(0, barH - 2 * dpr, Wc, 2 * dpr);
      ctx.fillRect(0, Hc - barH, Wc, 2 * dpr);

      // 상단 레터박스: 승리 진영 & 씬 번호
      ctx.fillStyle = '#e6f9ff';
      ctx.font = `800 ${Math.round(16 * dpr)}px sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(`★ VICTORY: ${mr.winner || 'MATCH COMPLETE'} — ${mr.winReason || ''}`, 28 * dpr, barH * 0.60);
      ctx.fillStyle = '#8cc8e0';
      ctx.font = `700 ${Math.round(12 * dpr)}px monospace`;
      ctx.textAlign = 'right';
      ctx.fillText(`ACT ${actIdx + 1} / ${acts.length}`, Wc - 28 * dpr, barH * 0.60);

      // 하단 레터박스: 에이스 네임플레이트 + 특색 기동 설명
      const pInfo = act.player || {};
      const aiBadge = pInfo.isBot ? ' [AI]' : '';
      const acDisp = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[String(pInfo.aircraft || '').toLowerCase()])
        ? AIRCRAFT[String(pInfo.aircraft || '').toLowerCase()].name
        : String(pInfo.aircraft || '').toUpperCase();
      ctx.textAlign = 'left';
      ctx.fillStyle = act.col || '#38f2ff';
      ctx.font = `800 ${Math.round(13.5 * dpr)}px sans-serif`;
      ctx.fillText(`${act.title}`, 28 * dpr, Hc - barH + barH * 0.34);

      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(21 * dpr)}px sans-serif`;
      ctx.fillText(`${pInfo.callsign || 'ACE'}${aiBadge}  ·  ${acDisp}`, 28 * dpr, Hc - barH + barH * 0.72);

      ctx.fillStyle = '#ffd24a';
      ctx.font = `700 ${Math.round(13.5 * dpr)}px monospace`;
      const statLine = pInfo.isAwacs
        ? `COMMAND SCORE ${pInfo.score || 0} PT`
        : `SCORE ${pInfo.score || 0} PT  ·  ${pInfo.kills || 0} KILLS  ·  ${pInfo.deaths || 0} DEATHS${(pInfo.baseDmg || 0) > 0 ? `  ·  BASE DMG ${pInfo.baseDmg}` : ''}`;
      ctx.fillText(`✈ ${act.maneuver.name}   |   ${statLine}`, 28 * dpr, Hc - barH + barH * 0.94);

      // 진행 바
      const pctAll = clamp(elapsed / Math.max(0.1, totalDur), 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(0, Hc - 4 * dpr, Wc, 4 * dpr);
      ctx.fillStyle = act.col || '#38f2ff';
      ctx.fillRect(0, Hc - 4 * dpr, Wc * pctAll, 4 * dpr);

      // 컷 전환 플래시
      if (u < 0.08) {
        ctx.fillStyle = `rgba(255,255,255,${((0.08 - u) / 0.08 * 0.45).toFixed(2)})`;
        ctx.fillRect(0, 0, Wc, Hc);
      }

      MP_STATE._cinemaRaf = requestAnimationFrame(renderFrame);
    };

    MP_STATE._cinemaRaf = requestAnimationFrame(renderFrame);
  }

  function toggleAwacsRoleLocal() {
    const W = getActiveWorld();
    if (!W || !W.isMultiplayer || W.mpMode !== 'CAPITAL_CONQUEST') return;
    const next = !W.mpIsAwacs;
    W.mpIsAwacs = next;
    MP_STATE.isAwacs = next;
    if (MP_STATE.connected) sendWs({ type: 'awacs:role', enabled: next });
    if (typeof call === 'function') call(W, next ? '📡 AWACS 지휘관 모드 활성! [F1]HVT [F2]재보급 [F3]직접명령 [F4]DL강화' : '✈ 일반 전투기 파일럿 모드 복귀', '#58e8ff');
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
    sendBaseHit(targetTeam, dmg, weapon, isNuke, explicitEventId, asmCorridor) {
      if (!MP_STATE.inMatch || !MP_STATE.connected || !targetTeam) return;
      MP_STATE.eventSeq++;
      const W = getActiveWorld();
      const inAsm = asmCorridor != null ? !!asmCorridor : !!(W && W.mpAsmState && W.mpAsmState.active);
      const asmGates = inAsm && W && W.mpAsmState ? (W.mpAsmState.gatesPassed || 1) : 0;
      sendWs({
        type: 'conquest:base_hit',
        eventId: explicitEventId || `${MP_STATE.peerId}_b_${MP_STATE.eventSeq}`,
        targetTeam,
        dmg: Math.round(dmg || 0),
        weapon: String(weapon || 'ORDNANCE').slice(0, 48),
        isNuke: !!isNuke,
        asmCorridor: inAsm,
        asmGates,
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
  function ensureStyles() {
    if (document.getElementById('mp-styles')) return;
    const st = document.createElement('style');
    st.id = 'mp-styles';
    st.textContent = `
      #mp-overlay {
        position: fixed; inset: 0; z-index: 48;
        background: rgba(4, 12, 16, 0.92);
        backdrop-filter: blur(6px);
        display: none; align-items: center; justify-content: center;
        font-family: Consolas, "Malgun Gothic", "Apple SD Gothic Neo", monospace;
        color: #dcebe4;
      }
      #mp-overlay.open { display: flex; }
      #mp-modal {
        width: min(1480px, 97vw);
        height: min(900px, 94vh);
        background: #06120e;
        border: 1px solid rgba(85, 216, 255, 0.45);
        box-shadow: 0 24px 72px rgba(0, 0, 0, 0.85);
        display: flex; flex-direction: column; overflow: hidden;
      }
      .mp-hdr {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 12px 18px; background: #0a1b17;
        border-bottom: 1px solid rgba(85, 216, 255, 0.26); flex-wrap: wrap;
      }
      .mp-title { font-size: 16px; font-weight: 700; letter-spacing: 0.08em; color: #55d8ff; }
      .mp-sub { font-size: 12px; color: #8cb7a8; }
      .mp-body { flex: 1; display: grid; grid-template-columns: 0.92fr 1.35fr; gap: 14px; padding: 14px 18px; overflow: auto; }
      .mp-card {
        background: rgba(10, 24, 22, 0.88); border: 1px solid rgba(110, 175, 165, 0.25);
        padding: 12px 14px; display: flex; flex-direction: column; gap: 10px;
      }
      .mp-card-title { font-size: 13px; font-weight: 700; color: #7dff8a; letter-spacing: 0.06em; border-bottom: 1px solid rgba(125,255,138,0.18); padding-bottom: 6px; }
      .mp-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .mp-input, .mp-select {
        background: #081512; color: #e6fff5; border: 1px solid rgba(90, 180, 160, 0.4);
        padding: 6px 10px; font-family: inherit; font-size: 12px; outline: none;
      }
      .mp-input:focus, .mp-select:focus { border-color: #55d8ff; }
      .mp-btn {
        padding: 6px 12px; font-size: 12px; font-weight: 700; font-family: inherit;
        background: #0f2724; color: #d6f5ea; border: 1px solid rgba(110, 190, 175, 0.42);
        cursor: pointer; white-space: nowrap;
      }
      .mp-btn:hover:not(:disabled) { background: #193e39; border-color: #55d8ff; color: #fff; }
      .mp-btn:disabled { opacity: 0.42; cursor: not-allowed; }
      .mp-btn.primary { background: #103828; color: #7dff8a; border-color: rgba(125, 255, 138, 0.6); }
      .mp-btn.primary:hover:not(:disabled) { background: #18523b; }
      .mp-btn.cyan { background: #0e3040; color: #7ae4ff; border-color: rgba(85, 216, 255, 0.6); }
      .mp-btn.danger { background: #3a1218; color: #ff8c96; border-color: rgba(255, 74, 90, 0.55); }
      .mp-btn.blue { background: #102846; color: #78baff; border-color: rgba(77, 166, 255, 0.6); }
      .mp-btn.red { background: #42141c; color: #ff808e; border-color: rgba(255, 58, 74, 0.6); }
      .mp-chip {
        display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px;
        background: #0d2229; border: 1px solid rgba(85, 216, 255, 0.35);
        font-size: 11px; color: #bfefff; cursor: pointer;
      }
      .mp-chip:hover { border-color: #7dff8a; color: #fff; }
      .mp-badge { display: inline-block; padding: 2px 6px; font-size: 10.5px; font-weight: 700; border: 1px solid currentColor; }
      .mp-mode-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
      .mp-mode-card {
        padding: 8px 10px; background: #091a18; border: 1px solid rgba(110, 175, 165, 0.28);
        cursor: pointer; text-align: left;
      }
      .mp-mode-card.active { border-color: #55d8ff; background: #0d2934; }
      .mp-team-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      .mp-slot {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        padding: 6px 8px; background: #081515; border: 1px solid rgba(120, 170, 165, 0.22); font-size: 11.5px;
      }
      .mp-slot.viol { border-color: #ff4455; background: rgba(68, 14, 20, 0.55); }
      .mp-ac-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(225px, 1fr)); gap: 8px; max-height: 410px; overflow-y: auto; padding-right: 6px; }
      .mp-ac-item {
        padding: 8px 10px; background: #081816; border: 1px solid rgba(110, 180, 165, 0.28);
        font-size: 12px; cursor: pointer; display: flex; flex-direction: column; align-items: stretch; gap: 4px;
      }
      .mp-ac-item-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
      .mp-ac-item-name { font-size: 12.5px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .mp-ac-item-sub { font-size: 10.5px; color: #8cb7a8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .mp-ac-item.sel { border-color: #7dff8a; background: #103326; color: #b8ffda; }
      .mp-ac-item.sel .mp-ac-item-sub { color: #9cf5c4; }
      .mp-ac-item.blocked { opacity: 0.42; border-color: rgba(255, 74, 90, 0.35); }
      .mp-toast {
        padding: 7px 14px; font-size: 12px; font-weight: 700;
        background: #103326; color: #7dff8a; border-bottom: 1px solid rgba(125,255,138,0.35);
      }
      .mp-toast.err { background: #3e1218; color: #ff9aa4; border-bottom-color: rgba(255,74,90,0.5); }
      .mp-chat { max-height: 110px; overflow-y: auto; background: #06100f; border: 1px solid rgba(110,175,165,0.2); padding: 6px 8px; font-size: 11px; }
      .mp-bal-box {
        padding: 8px 10px; font-size: 11.5px; border: 1px solid rgba(85,216,255,0.4); background: rgba(12, 36, 46, 0.72);
      }
      .mp-bal-box.err { border-color: #ff4a5a; background: rgba(65, 16, 22, 0.8); color: #ffb4bc; }
      .mp-team-scroll { display: flex; flex-direction: column; gap: 5px; max-height: 250px; overflow-y: auto; padding-right: 3px; }
      .mp-adv { border-top: 1px solid rgba(110,175,165,0.2); padding-top: 8px; margin-top: 4px; font-size: 11.5px; color: #8cb7a8; }
      .mp-adv summary { cursor: pointer; color: #89c9dc; font-weight: 700; user-select: none; }
      #mp-respawn-overlay {
        position: fixed; inset: 0; z-index: 46;
        background: rgba(4, 10, 14, 0.84);
        backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center;
        font-family: Consolas, "Malgun Gothic", "Apple SD Gothic Neo", monospace;
        color: #dcebe4;
      }
      #mp-respawn-overlay.open { display: flex; }
      .mp-respawn-modal {
        width: min(1320px, 96vw);
        max-height: 92vh;
        background: #071310;
        border: 1px solid rgba(85, 216, 255, 0.52);
        box-shadow: 0 24px 68px rgba(0, 0, 0, 0.88);
        display: flex; flex-direction: column; overflow: hidden;
      }
      .mp-redeploy-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
        padding: 13px 18px; background: #0a1b17;
        border-bottom: 1px solid rgba(85, 216, 255, 0.28);
      }
      .mp-redeploy-timer {
        font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums;
        color: #55d8ff; min-width: 96px; text-align: right;
      }
      .mp-redeploy-timer.hold { color: #ffbe44; }
      .mp-redeploy-timer.locked { color: #ff5c6c; font-size: 15px; }
      .mp-redeploy-grid {
        display: grid; grid-template-columns: 1.45fr 1fr; gap: 14px;
      }
      @media (max-width: 820px) {
        .mp-redeploy-grid { grid-template-columns: 1fr; }
      }
      .mp-preset-list { display: flex; flex-direction: column; gap: 7px; max-height: 270px; overflow-y: auto; padding-right: 3px; }
      .mp-preset-item {
        padding: 9px 11px; background: #081816; border: 1px solid rgba(110, 180, 165, 0.28);
        cursor: pointer; text-align: left; display: flex; flex-direction: column; gap: 3px;
      }
      .mp-preset-item:hover { border-color: #55d8ff; background: #0d252b; }
      .mp-preset-item.sel { border-color: #7dff8a; background: #103326; }
      .mp-hold-toggle {
        display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px;
        background: #0b1f1c; border: 1px solid rgba(110, 180, 165, 0.36);
        font-size: 12px; color: #cdeae0; cursor: pointer; user-select: none; white-space: nowrap;
      }
      .mp-hold-toggle.active { border-color: #ffbe44; background: rgba(68, 44, 10, 0.72); color: #ffe094; }
      .mp-special-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
      .mp-special-card {
        background: rgba(10, 26, 24, 0.92);
        border: 1px solid rgba(110, 175, 165, 0.3);
        padding: 10px 12px; display: flex; flex-direction: column; gap: 6px;
      }
      .mp-special-card.ready { border-color: #ffaa33; background: rgba(48, 28, 8, 0.72); }
      .mp-special-card.selected { border-color: #7dff8a; background: rgba(14, 52, 34, 0.85); }
      .mp-cost-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      @media (max-width: 780px) { .mp-cost-grid { grid-template-columns: 1fr; } }
      .mp-cost-card {
        padding: 9px 11px; background: #081816; border: 1px solid rgba(110, 175, 165, 0.32);
        display: flex; flex-direction: column; gap: 6px;
      }
      .mp-cost-card.over { border-color: rgba(255, 76, 98, 0.72); background: rgba(48, 12, 18, 0.72); }
      .mp-cost-bar {
        height: 8px; background: rgba(255, 255, 255, 0.1); display: flex; overflow: hidden;
      }
      .mp-cost-seg-human { height: 100%; transition: width 0.2s ease; }
      .mp-cost-seg-bot { height: 100%; opacity: 0.58; transition: width 0.2s ease; }
      .mp-locked-card {
        padding: 13px 14px; background: rgba(9, 25, 22, 0.94);
        border: 1px solid rgba(125, 255, 138, 0.42);
        display: flex; flex-direction: column; gap: 10px;
      }
      .mp-pylon-wrap {
        display: flex; flex-direction: column; gap: 10px;
      }
      .mp-pylon-grid {
        display: grid; grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
        gap: 8px; max-height: 360px; overflow-y: auto; padding-right: 4px;
      }
      .mp-pylon-st {
        padding: 8px 10px; background: #091a17; border: 1px solid rgba(110, 180, 165, 0.3);
        display: flex; flex-direction: column; gap: 5px;
      }
      .mp-pylon-st.locked { opacity: 0.65; border-color: rgba(255, 190, 68, 0.38); }
      .mp-pylon-metrics {
        display: flex; flex-wrap: wrap; gap: 10px; padding: 8px 11px;
        background: #0a1e1a; border: 1px solid rgba(85, 216, 255, 0.32);
        font-size: 11.5px; font-variant-numeric: tabular-nums;
      }
    `;
    document.head.appendChild(st);
  }

  function ensureOverlayEl() {
    ensureStyles();
    let el = document.getElementById('mp-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mp-overlay';
      el.innerHTML = '<div id="mp-modal"></div>';
      document.body.appendChild(el);
    }
    return el;
  }

  function ensureRespawnOverlayEl() {
    ensureStyles();
    let el = document.getElementById('mp-respawn-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mp-respawn-overlay';
      el.innerHTML = '<div class="mp-respawn-modal" id="mp-respawn-modal"></div>';
      document.body.appendChild(el);
    }
    return el;
  }

  function formatLiveMatchSummary(W) {
    const m = W && W.mpMatch;
    if (!m) return '';
    if (W.mpMode === 'CAPITAL_CONQUEST' && m.conquest) {
      const bPct = Number(m.conquest.bases.BLUE.pct || 0).toFixed(1);
      const rPct = Number(m.conquest.bases.RED.pct || 0).toFixed(1);
      return `BLUE 본진 ${bPct}%  ·  RED 본진 ${rPct}%  ·  공대공 연속킬 ${MP_STATE.a2aStreak}/8`;
    }
    if (W.mpMode === 'TDM_TICKET' || W.mpMode === 'DOMINATION') {
      return `BLUE 티켓 ${Math.round(m.tickets.BLUE || 0)}  ·  RED 티켓 ${Math.round(m.tickets.RED || 0)}  ·  킬 ${m.scores.BLUE || 0} : ${m.scores.RED || 0}`;
    }
    if (W.mpMode === 'FFA') {
      return `내 점수 ${Math.round(W.mpScore || 0)} PT  ·  킬 ${W.mpKills || 0} / 데스 ${W.mpDeaths || 0}`;
    }
    return `BLUE ${m.scores.BLUE || 0}  :  RED ${m.scores.RED || 0}  ·  내 기록 ${W.mpKills || 0}K / ${W.mpDeaths || 0}D`;
  }

  function updateRespawnCountdownDom() {
    const W = getActiveWorld();
    if (!MP_STATE.respawnOpen || !W || !W.isMultiplayer) return;
    const timerEl = document.getElementById('mp-redeploy-timer');
    const nowBtn = document.getElementById('mp-redeploy-now-btn');
    const holdLbl = document.getElementById('mp-redeploy-hold-lbl');
    const holdChk = document.getElementById('mp-redeploy-hold-chk');
    const scoreEl = document.getElementById('mp-redeploy-scoreline');
    const canRespawn = W.mpCanRespawn !== false && (W.mpRespawnT == null || W.mpRespawnT >= 0);
    const t = Math.max(0, Number(W.mpRespawnT || 0));
    const held = !!MP_STATE.respawnHold;

    if (scoreEl) scoreEl.textContent = formatLiveMatchSummary(W);
    if (timerEl) {
      timerEl.classList.remove('hold', 'locked');
      if (!canRespawn) {
        timerEl.textContent = '티켓 소진';
        timerEl.classList.add('locked');
      } else if (held && t <= 0.05) {
        timerEl.textContent = '출격 대기';
        timerEl.classList.add('hold');
      } else {
        timerEl.textContent = `${t.toFixed(1)}s`;
        if (held) timerEl.classList.add('hold');
      }
    }
    if (holdChk) holdChk.checked = held;
    if (holdLbl) holdLbl.classList.toggle('active', held);
    if (nowBtn) {
      const readyNow = canRespawn && t <= 0.1;
      nowBtn.disabled = !readyNow;
      nowBtn.textContent = !canRespawn ? '재출격 불가' : readyNow ? '지금 재출격' : `재출격 대기 (${t.toFixed(1)}s)`;
    }
  }

  function getPylonOptionDisplayLabel(ac, opt) {
    if (!opt || opt.wpnId === 'empty' || !opt.qty) return '비어 있음 (장착 안 함)';
    if (typeof getPylonOptMeta === 'function') {
      const meta = getPylonOptMeta(ac, opt.wpnId, opt.qty);
      if (meta) {
        const lbTxt = meta.totalLb > 0 ? ` · ${Math.round(meta.totalLb).toLocaleString()}lb` : '';
        return `${meta.shortName || meta.name}${lbTxt}`;
      }
    }
    return `${opt.wpnId.toUpperCase()} ×${opt.qty}`;
  }

  function openMpPylonEditor(acKey, presetIdx, isNaval) {
    if (typeof AIRCRAFT === 'undefined' || typeof getPylonSchema !== 'function' || typeof presetToPylonConfig !== 'function') {
      showToast('파일런 편집 모듈을 불러올 수 없습니다.', true);
      return;
    }
    const ac = AIRCRAFT[acKey];
    if (!ac) return;
    const missionNum = isNaval ? 3 : 5;
    const schema = getPylonSchema(ac, missionNum);
    if (!schema || schema.lockedAll || !Array.isArray(schema.stations) || !schema.stations.length) {
      showToast('이 기체는 고정 무장 구성으로 파일런 편집이 지원되지 않습니다.', true);
      return;
    }
    let selections = null;
    if (typeof getCustomPylonState === 'function') {
      const saved = getCustomPylonState(ac.key, missionNum);
      if (saved && saved.selections) {
        const hasAny = schema.stations.some((st) => {
          const v = saved.selections[st.id];
          return v && v !== 'empty' && st.options.some((o) => o.key === v);
        });
        if (hasAny) {
          selections = {};
          for (const st of schema.stations) {
            const v = saved.selections[st.id];
            selections[st.id] = (v && st.options.some((o) => o.key === v)) ? v : (st.options[0] ? st.options[0].key : 'empty');
          }
        }
      }
    }
    if (!selections) {
      const list = (typeof loadoutsOf === 'function' ? loadoutsOf(ac, missionNum) : null) || ac.loadouts || [];
      const curL = list[Math.max(0, Math.min(presetIdx || 0, Math.max(0, list.length - 1)))] || list[0];
      selections = presetToPylonConfig(ac, curL, missionNum, false);
    }
    let capNotice = '';
    if (typeof sanitizePylonSelections === 'function') {
      const san = sanitizePylonSelections(ac, selections, missionNum, schema);
      selections = san.selections;
      if (san.changed && san.clampedStations && san.clampedStations.length) {
        capNotice = `상한 초과 스테이션 자동 보정: ${san.clampedStations.join(', ')}`;
      }
    }
    const autoHeld = !MP_STATE.respawnHold;
    if (autoHeld && window.MP_NET) {
      window.MP_NET.setRedeployHold(true);
    }
    MP_STATE.pylonEditor = {
      open: true,
      acKey: ac.key,
      missionNum,
      presetIdx: presetIdx || 0,
      selections,
      capNotice,
      mutexNotice: '',
      autoHeld,
    };
    renderRespawnOverlay();
  }

  function closeMpPylonEditor(apply) {
    const ed = MP_STATE.pylonEditor;
    if (!ed) return;
    const ac = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[ed.acKey]) || null;
    if (apply && ac && typeof compilePylonLoadout === 'function') {
      let finalSel = Object.assign({}, ed.selections || {});
      if (typeof sanitizePylonSelections === 'function') {
        finalSel = sanitizePylonSelections(ac, finalSel, ed.missionNum).selections;
      }
      if (typeof setCustomPylonState === 'function') {
        setCustomPylonState(ac.key, ed.missionNum, finalSel, true);
      }
      const compiled = compilePylonLoadout(ac, finalSel, ed.missionNum);
      MP_STATE.pendingRespawnCustomLoadout = compiled;
      MP_STATE.pendingRespawnAc = ac.key;
      if (window.MP_NET) {
        window.MP_NET.selectRespawnAircraft(ac.key, ed.presetIdx || 0, compiled);
      }
      showToast(`파일런 커스텀 무장 적용 완료 (${(typeof customPylonSummary === 'function' && customPylonSummary(ac, compiled)) || formatLoadoutSummary(ac, compiled)})`, false);
    }
    MP_STATE.pylonEditor = null;
    renderRespawnOverlay();
  }

  function renderMpPylonEditorBody(ed) {
    const ac = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[ed.acKey]) || null;
    if (!ac || typeof getPylonSchema !== 'function') return '';
    const schema = getPylonSchema(ac, ed.missionNum);
    const val = (typeof validatePylonSelection === 'function')
      ? validatePylonSelection(ac, ed.selections, ed.missionNum, schema)
      : { ok: true, usage: { totalLb: 0, arh: 0, ir: 0, aamTotal: 0, cruise: 0, ashm: 0, hyp: 0 }, limits: { maxPayloadLb: 18000, maxArh: 8, maxIr: 6, maxAamTotal: 12 }, violations: [] };
    const u = val.usage;
    const lim = val.limits;
    const compiledPreview = (typeof compilePylonLoadout === 'function') ? compilePylonLoadout(ac, ed.selections, ed.missionNum) : null;
    const summaryLine = compiledPreview
      ? ((typeof customPylonSummary === 'function' && customPylonSummary(ac, compiledPreview)) || formatLoadoutSummary(ac, compiledPreview))
      : '';

    const zoneLabel = (z) => ({
      internal: '내부창',
      wingtip: '익단',
      wing: '주익',
      fuselage: '동체',
      center: '중앙',
      special: '특수',
    }[z] || z || '파일런');

    const stationCards = (schema.stations || []).map((st) => {
      const optIdx = (typeof resolvePylonOptIdx === 'function') ? resolvePylonOptIdx(st, ed.selections[st.id]) : 0;
      const curOpt = (st.options && st.options[optIdx]) || (st.options && st.options[0]);
      const curKey = curOpt ? curOpt.key : 'empty';
      return `
        <div class="mp-pylon-st ${st.locked ? 'locked' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span style="font-size:11.5px;font-weight:700;color:#dcebe4;">${escHtml(st.name || st.id)}</span>
            <span style="font-size:10px;color:#7ae4ff;padding:1px 5px;border:1px solid rgba(85,216,255,0.3);">${escHtml(zoneLabel(st.zone))}</span>
          </div>
          ${st.locked
            ? `<div class="mp-sub" style="color:#ffd24a;">고정: ${escHtml(getPylonOptionDisplayLabel(ac, curOpt))}${st.lockReason ? ` (${escHtml(st.lockReason)})` : ''}</div>`
            : `<select class="mp-select" style="width:100%;" data-pylon-st="${escHtml(st.id)}">
                ${(st.options || []).map((o) => `<option value="${escHtml(o.key)}" ${o.key === curKey ? 'selected' : ''}>${escHtml(getPylonOptionDisplayLabel(ac, o))}</option>`).join('')}
              </select>`}
        </div>`;
    }).join('');

    return `
      <div class="mp-pylon-wrap">
        <div class="mp-row" style="justify-content:space-between;">
          <div>
            <div style="font-size:14px;font-weight:700;color:#7dff8a;">파일런 수정 (커스텀 무장) · ${escHtml(ac.name)}</div>
            <div class="mp-sub">고정 기체의 스테이션별 무장을 재편성합니다. 편집 중에는 자동 출격 대기(HOLD)가 유지됩니다.</div>
          </div>
          <div class="mp-row">
            <button type="button" class="mp-btn" data-pylon-act="resetPreset">프리셋 기준 초기화</button>
            ${!val.ok ? '<button type="button" class="mp-btn cyan" data-pylon-act="autoFix">상한 자동 보정</button>' : ''}
            <button type="button" class="mp-btn danger" data-pylon-act="cancel">취소</button>
            <button type="button" class="mp-btn primary" data-pylon-act="apply" ${val.ok ? '' : 'disabled'}>무장 적용 및 저장</button>
          </div>
        </div>

        <div class="mp-pylon-metrics">
          <span>중량: <b style="color:${u.totalLb > lim.maxPayloadLb ? '#ff5c6c' : '#7dff8a'}">${Math.round(u.totalLb).toLocaleString()} / ${Math.round(lim.maxPayloadLb).toLocaleString()} lb</b></span>
          <span>ARH: <b style="color:${u.arh > lim.maxArh ? '#ff5c6c' : '#55d8ff'}">${u.arh}/${lim.maxArh}</b></span>
          <span>IR: <b style="color:${u.ir > lim.maxIr ? '#ff5c6c' : '#55d8ff'}">${u.ir}/${lim.maxIr}</b></span>
          <span>총 AAM: <b style="color:${u.aamTotal > lim.maxAamTotal ? '#ff5c6c' : '#55d8ff'}">${u.aamTotal}/${lim.maxAamTotal}</b></span>
          ${lim.maxAshm > 0 ? `<span>대함: <b style="color:${u.ashm > lim.maxAshm ? '#ff5c6c' : '#ffea55'}">${u.ashm}/${lim.maxAshm}</b></span>` : ''}
          ${lim.maxCruise > 0 ? `<span>순항: <b style="color:${u.cruise > lim.maxCruise ? '#ff5c6c' : '#ffea55'}">${u.cruise}/${lim.maxCruise}</b></span>` : ''}
          ${summaryLine ? `<span style="color:#cfe8dc;">구성: <b>${escHtml(summaryLine)}</b></span>` : ''}
        </div>

        ${ed.capNotice ? `<div class="mp-bal-box" style="border-color:rgba(255,210,74,0.45);color:#ffd858;">${escHtml(ed.capNotice)}</div>` : ''}
        ${ed.mutexNotice ? `<div class="mp-bal-box" style="border-color:rgba(85,216,255,0.45);color:#7ae4ff;">${escHtml(ed.mutexNotice)}</div>` : ''}
        ${!val.ok ? `<div class="mp-bal-box err">${val.violations.map((v) => escHtml(v.label)).join(' · ')}</div>` : ''}

        ${typeof drawPylonEditorModal === 'function'
          ? `<canvas id="mp-pylon-canvas" width="1180" height="580" style="width:100%;height:auto;max-height:66vh;display:block;border-radius:6px;border:1px solid rgba(85,216,255,0.48);cursor:pointer;background:#050e12;"></canvas>`
          : `<div class="mp-pylon-grid">${stationCards}</div>`}
      </div>
    `;
  }

  function renderRespawnOverlay() {
    const el = ensureRespawnOverlayEl();
    const W = getActiveWorld();
    if (!MP_STATE.respawnOpen || !W || !W.isMultiplayer || W.over === 'MP_OVER') {
      el.classList.remove('open');
      return;
    }
    el.classList.add('open');
    const modal = document.getElementById('mp-respawn-modal');
    if (!modal) return;

    const isConquest = W.mpMode === 'CAPITAL_CONQUEST';
    const modeInfo = MODE_META[W.mpMode] || { name: W.mpMode || '멀티플레이' };
    const myTeam = W.mpTeam || 'BLUE';
    const canRespawn = W.mpCanRespawn !== false && (W.mpRespawnT == null || W.mpRespawnT >= 0);
    const lockedBaseAc = MP_STATE.lockedBaseAc || W.mpBaseAircraft || (W.player && W.player.ac && W.player.ac.key) || MP_STATE.selectedAc || 'f16';
    const curSel = MP_STATE.pendingRespawnAc || (isConquest ? lockedBaseAc : ((W.player && W.player.ac && W.player.ac.key) || MP_STATE.selectedAc || 'f16'));
    const curPresetIdx = MP_STATE.pendingRespawnPresetIdx != null
      ? MP_STATE.pendingRespawnPresetIdx
      : ((W.player && W.player.loadoutIdx != null) ? W.player.loadoutIdx : 0);
    const respawnT = Math.max(0, Number(W.mpRespawnT || 0));
    const held = !!MP_STATE.respawnHold;
    const km = MP_STATE.lastKillMeta;
    const killLine = km
      ? `격추: ${escHtml(km.killerCallsign)}${km.killerIsAi ? ' (AI)' : ''} · 무장: ${escHtml(km.weapon)}`
      : '기체 격추됨 — 재출격 대기 중';

    const peers = Array.isArray(W.mpPeerList) ? W.mpPeerList : [];
    const isNavalNow = !!(W && W.mpConquestIsNaval);
    const isEditingPylons = !!(canRespawn && MP_STATE.pylonEditor && MP_STATE.pylonEditor.open);

    let bodyHtml = '';

    if (!canRespawn) {
      bodyHtml = `
        <div class="mp-card" style="gap:10px;">
          <div class="mp-card-title">아군 리스폰 티켓 소진 — 관전 모드</div>
          <div class="mp-sub">남은 아군 파일럿이 전투를 마칠 때까지 관전하거나 방을 나갈 수 있습니다.</div>
          <div style="display:flex;flex-direction:column;gap:5px;max-height:260px;overflow-y:auto;">
            ${peers.slice().sort((a, b) => (b.score || 0) - (a.score || 0)).map((p, idx) => `
              <div class="mp-slot">
                <span>#${idx + 1} <b style="color:${p.team === 'BLUE' ? '#4da6ff' : p.team === 'RED' ? '#ff5c6c' : '#ffea55'}">${escHtml(p.callsign)}</b> · ${escHtml((p.aircraft || '').toUpperCase())} ${p.alive ? '· 비행 중' : '· 격추'}</span>
                <span style="font-variant-numeric:tabular-nums;">K:${p.kills || 0} / D:${p.deaths || 0} · <b style="color:#7dff8a">${Math.round(p.score || 0)} PT</b></span>
              </div>`).join('')}
          </div>
          <div class="mp-row">
            <button class="mp-btn cyan" data-redeploy-act="spectate">관전 화면으로 돌아가기</button>
            <button class="mp-btn danger" data-redeploy-act="leaveToHangar">방 나가기 (격납고)</button>
          </div>
        </div>`;
    } else if (isEditingPylons) {
      bodyHtml = renderMpPylonEditorBody(MP_STATE.pylonEditor);
    } else {
      let conquestSpecialHtml = '';
      if (isConquest) {
        const c = W.mpMatch && W.mpMatch.conquest;
        const myBase = c && c.bases && c.bases[myTeam];
        const mySlots = c && c.slots && c.slots[myTeam];
        const basePct = myBase ? Number(myBase.pct || 0) : 100;
        const bomberUnlocked = basePct <= 20.0;
        const lindwurmUnlocked = basePct <= 5.0;
        const bomberTakenByOther = !!(mySlots && mySlots.bomberPeerId && mySlots.bomberPeerId !== MP_STATE.peerId);
        const lindwurmTakenByOther = !!(mySlots && mySlots.lindwurmPeerId && mySlots.lindwurmPeerId !== MP_STATE.peerId);

        const myAwType = (MP_STATE.room && MP_STATE.room.awacs && MP_STATE.room.awacs.awacsType && MP_STATE.room.awacs.awacsType[myTeam])
          || MP_STATE.awacsType
          || (myTeam === 'RED' ? 'a100' : 'e737');
        const factionBombers = AWACS_FACTION_BOMBERS[myAwType] || AWACS_FACTION_BOMBERS.e737;
        const awFactionLbl = myAwType === 'a100' ? 'A-100 러시아' : (myAwType === 'kj2000' ? 'KJ-2000 중국' : 'E-737 서방');

        const bomberBtns = factionBombers.map((bk) => {
          const acObj = typeof AIRCRAFT !== 'undefined' && AIRCRAFT[bk];
          if (!acObj) return '';
          const disabled = !bomberUnlocked || bomberTakenByOther;
          const isSel = curSel === bk;
          return `<button class="mp-btn ${isSel ? 'primary' : 'cyan'}" data-respawn-ac="${escHtml(bk)}" ${disabled ? 'disabled' : ''}>${escHtml(acObj.name.split(' ')[0])}</button>`;
        }).join('');

        conquestSpecialHtml = `
          <div class="mp-special-grid">
            <div class="mp-special-card ${bomberUnlocked && !bomberTakenByOther ? 'ready' : ''} ${EMERGENCY_BOMBERS.includes(curSel) ? 'selected' : ''}">
              <div style="font-size:12.5px;font-weight:700;color:#7ae4ff;">긴급 전략폭격기 (${awFactionLbl} · 기지 20% 이하)</div>
              <div class="mp-sub">
                ${!bomberUnlocked
                  ? `잠금 — 아군 본진 20% 이하 시 해금 (현재 ${basePct.toFixed(1)}%)`
                  : bomberTakenByOther
                    ? `팀 슬롯 점유 중: ${escHtml(mySlots.bomberCallsign || '아군')} (1/1)`
                    : '출격 가능 (팀당 1대 · 50점 코스트·기체 고정 예외 · 기지 피해 180%)'}
              </div>
              <div class="mp-row">${bomberBtns}</div>
            </div>

            <div class="mp-special-card ${lindwurmUnlocked && !lindwurmTakenByOther ? 'ready' : ''} ${curSel === LINDWURM_KEY ? 'selected' : ''}">
              <div style="font-size:12.5px;font-weight:700;color:#ff9e44;">BM-335 린드부름 (기지 5% 이하 · 예외)</div>
              <div class="mp-sub">
                ${!lindwurmUnlocked
                  ? `잠금 — 아군 본진 5% 이하 극한 상황 해금 (현재 ${basePct.toFixed(1)}%)`
                  : lindwurmTakenByOther
                    ? `팀 슬롯 점유 중: ${escHtml(mySlots.lindwurmCallsign || '아군')} (1/1)`
                    : '출격 가능 (팀당 1대 · 50점 코스트·기체 고정 예외 · 기지 피해 260%)'}
              </div>
              <div class="mp-row">
                <button class="mp-btn ${curSel === LINDWURM_KEY ? 'primary' : 'danger'}" data-respawn-ac="${LINDWURM_KEY}" ${(!lindwurmUnlocked || lindwurmTakenByOther) ? 'disabled' : ''}>BM-335 린드부름 탑승</button>
              </div>
            </div>

            <div class="mp-special-card ${MP_STATE.nukeReady ? 'ready' : ''} ${curSel === NUKE_KEY ? 'selected' : ''}">
              <div style="font-size:12.5px;font-weight:700;color:#ffea55;">F-35C NUKE 킬스트릭 (무사망 8연킬 · 예외)</div>
              <div class="mp-sub">
                ${MP_STATE.nukeReady
                  ? '활성화 완료 — 50점 코스트·기체 고정 예외 · B61-13 전술핵 본진 치명타'
                  : `현재 연속 공대공 킬 ${MP_STATE.a2aStreak} / 8 (격추 없이 8킬 달성 시 해금)`}
              </div>
              <div class="mp-row">
                <button class="mp-btn ${curSel === NUKE_KEY ? 'primary' : 'cyan'}" data-respawn-ac="${NUKE_KEY}" ${MP_STATE.nukeReady ? '' : 'disabled'}>F-35C NUKE 전술핵 출격</button>
              </div>
            </div>
          </div>
        `;
      }

      const curAcObj = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[curSel]) || null;
      const curAcName = (curAcObj && curAcObj.name) || curSel.toUpperCase();
      const presets = getPresetsForAircraft(curSel, isNavalNow);
      const activePresetIdx = Math.min(Math.max(0, curPresetIdx), Math.max(0, presets.length - 1));
      const isSpecialSel = EMERGENCY_BOMBERS.includes(curSel) || curSel === LINDWURM_KEY || curSel === NUKE_KEY;
      const customL = !isSpecialSel ? MP_STATE.pendingRespawnCustomLoadout : null;
      const pylonMissionNum = isNavalNow ? 3 : 5;
      const pylonSchema = (curAcObj && typeof getPylonSchema === 'function') ? getPylonSchema(curAcObj, pylonMissionNum) : null;
      const canEditPylon = !!(pylonSchema && !pylonSchema.lockedAll && Array.isArray(pylonSchema.stations) && pylonSchema.stations.length);

      let leftPanelHtml = '';
      if (isConquest) {
        const baseObj = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[lockedBaseAc]) || null;
        const baseName = (baseObj && baseObj.name) || lockedBaseAc.toUpperCase();
        const baseCost = getAircraftGenSafe(lockedBaseAc);
        const baseEff = getBaseDmgEfficiencyLabel(lockedBaseAc);
        const c = W.mpMatch && W.mpMatch.conquest;
        const tB = c && c.teamBudgets && c.teamBudgets[myTeam];
        leftPanelHtml = `
          <div class="mp-locked-card">
            <div class="mp-row" style="justify-content:space-between;">
              <span style="font-size:13px;font-weight:700;color:#7dff8a;">최초 출격 기체 고정 (공방전 규칙)</span>
              <span style="font-size:11.5px;font-weight:700;color:#ffea55;padding:2px 7px;border:1px solid rgba(255,234,85,0.45);">${baseCost.toFixed(1)} PT</span>
            </div>
            <div style="font-size:18px;font-weight:700;color:#e6f6ef;">${escHtml(baseName)}</div>
            <div class="mp-sub">
              세대 코스트 ${baseCost.toFixed(1)}점 · 내구도 ${(baseObj && baseObj.hp) || 160} HP · ${escHtml(baseEff)}
              ${tB ? ` · 아군 팀 예산 ${Number(tB.totalCost || 0).toFixed(1)} / 50.0 PT (유저 ${Number(tB.humanCost || 0).toFixed(1)} + AI ${Number(tB.botCost || 0).toFixed(1)})` : ''}
            </div>
            <div class="mp-bal-box" style="margin:0;">
              공방전에서는 한 번 출격한 기체를 다른 일반 기체로 교체할 수 없습니다.<br>
              20초 리스폰 대기 중 <b>파일런 수정(커스텀 무장)</b>으로 무장을 재편성하거나, 조건 충족 시 상단의 <b>긴급 폭격기 · 린드부름 · F-35C NUKE</b> 예외 출격을 선택할 수 있습니다.
            </div>
            <div class="mp-row">
              ${isSpecialSel
                ? `<button type="button" class="mp-btn primary" data-respawn-ac="${escHtml(lockedBaseAc)}">고정 기체(${escHtml(baseName)})로 복귀</button>`
                : `<button type="button" class="mp-btn primary" data-redeploy-act="openPylon" ${canEditPylon ? '' : 'disabled'}>파일런 수정 (커스텀 무장)</button>`}
              ${customL
                ? `<span style="font-size:11.5px;color:#7dff8a;font-weight:700;">★ 커스텀 파일런 무장 적용 중</span>`
                : `<span class="mp-sub">현재 프리셋 #${activePresetIdx + 1} 사용 중</span>`}
            </div>
          </div>`;
      } else {
        // Non-Conquest modes keep ±0.5G standard aircraft switching
        let allowRangeText = '±0.5G 세대 밸런스 적용';
        let allowMin = -Infinity;
        let allowMax = Infinity;
        const oppGens = peers
          .filter((p) => p.id !== MP_STATE.peerId && (W.mpMode === 'FFA' || p.team !== myTeam) && p.aircraft)
          .map((p) => getAircraftGenSafe(p.aircraft));
        if (oppGens.length) {
          const oppMaxG = Math.max(...oppGens);
          allowMin = Math.max(1.0, oppMaxG - 0.5);
          allowMax = oppMaxG + 0.5;
          allowRangeText = `허용 세대: ${allowMin.toFixed(1)}G ~ ${allowMax.toFixed(1)}G`;
        }
        const searchQ = (MP_STATE.respawnSearch || '').trim().toLowerCase();
        const stdList = getPlayableAircraftList({ conquestStandard: false }).filter((a) => {
          const f = MP_STATE.respawnRoleFilter || 'ALL';
          if (f === 'STRIKE' && !(a.role === 'STRIKE' || a.role === 'ATTACK' || a.role === 'BOMBER')) return false;
          if (f === 'MULTIROLE' && a.role !== 'MULTIROLE') return false;
          if (f === 'FIGHTER' && !(a.role === 'FIGHTER' || a.role === 'SPECIAL')) return false;
          if (searchQ && !a.name.toLowerCase().includes(searchQ) && !a.key.toLowerCase().includes(searchQ)) return false;
          return true;
        });
        leftPanelHtml = `
          <div class="mp-card" style="gap:8px;">
            <div class="mp-row" style="justify-content:space-between;">
              <span style="font-size:12.5px;font-weight:700;color:#7dff8a;">기체 선택 · ${escHtml(allowRangeText)}</span>
              <input id="mp-respawn-search" class="mp-input" style="width:155px;padding:4px 8px;" placeholder="기체 검색..." value="${escHtml(MP_STATE.respawnSearch || '')}" />
            </div>
            <div class="mp-row">
              ${[
                ['ALL', '전체'],
                ['FIGHTER', '제공·특수'],
                ['MULTIROLE', '다목적'],
                ['STRIKE', '공격·전폭'],
              ].map(([k, lbl]) => `<button class="mp-btn ${MP_STATE.respawnRoleFilter === k ? 'cyan' : ''}" data-respawn-filter="${k}">${lbl}</button>`).join('')}
            </div>
            <div class="mp-ac-grid" style="max-height:400px;">
              ${stdList.map((a) => {
                const locked = !a.unlocked;
                const outOfRange = a.gen < allowMin - 0.01 || a.gen > allowMax + 0.01;
                const blocked = locked || outOfRange;
                const tip = locked ? '싱글 테크트리/보스/배틀패스에서 먼저 해금 필요' : (outOfRange ? '세대 허용 범위 외' : '선택 가능');
                return `
                  <div class="mp-ac-item ${a.key === curSel ? 'sel' : ''} ${blocked ? 'blocked' : ''}" data-respawn-ac="${escHtml(a.key)}" title="${escHtml(tip)}">
                    <div class="mp-ac-item-top">
                      <span class="mp-ac-item-name">${locked ? '🔒 ' : ''}${escHtml(a.name)}</span>
                      <span style="color:${locked ? '#ff6677' : '#8cc8d8'};font-size:11px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums;">${locked ? '미해금' : `${a.gen.toFixed(1)}G`}</span>
                    </div>
                    <div class="mp-ac-item-sub">${escHtml(a.baseEff || '')}</div>
                  </div>`;
              }).join('')}
            </div>
          </div>`;
      }

      bodyHtml = `
        ${conquestSpecialHtml}
        <div class="mp-redeploy-grid">
          ${leftPanelHtml}
          <div class="mp-card" style="gap:8px;">
            <div class="mp-row" style="justify-content:space-between;">
              <div class="mp-card-title" style="margin:0;">무장 구성 · ${escHtml(curAcName)}</div>
              ${canEditPylon ? '<button type="button" class="mp-btn cyan" data-redeploy-act="openPylon">파일런 수정</button>' : ''}
            </div>
            <div class="mp-sub">선택 기체 HP ${(curAcObj && curAcObj.hp) || 160} · ${getAircraftGenSafe(curSel).toFixed(1)}G · 재출격 시 선택한 무장으로 탄약 완충</div>
            ${customL ? `
              <div class="mp-preset-item sel" style="cursor:default;">
                <div style="font-size:12px;font-weight:700;color:#7dff8a;">★ 커스텀 파일런 무장 (적용됨)</div>
                <div style="font-size:11px;color:#cfe8dc;">${escHtml((typeof customPylonSummary === 'function' && customPylonSummary(curAcObj, customL)) || formatLoadoutSummary(curAcObj, customL))}</div>
              </div>` : ''}
            <div class="mp-preset-list">
              ${presets.length ? presets.map((pr) => `
                <button type="button" class="mp-preset-item ${!customL && pr.idx === activePresetIdx ? 'sel' : ''}" data-respawn-preset="${pr.idx}">
                  <div style="font-size:12px;font-weight:700;color:${!customL && pr.idx === activePresetIdx ? '#7dff8a' : '#dcebe4'};">${escHtml(pr.name)}</div>
                  <div style="font-size:11px;color:#8cc8d8;">${escHtml(pr.summary)}</div>
                </button>`).join('')
                : '<div class="mp-sub">기본 표준 무장 프리셋으로 출격합니다.</div>'}
            </div>
          </div>
        </div>
      `;
    }

    modal.innerHTML = `
      <div class="mp-redeploy-bar">
        <div>
          <div class="mp-title">재출격 편성 · ${escHtml(modeInfo.name)}</div>
          <div class="mp-sub" style="color:#ff9aa4;margin-top:2px;">${killLine}</div>
          <div class="mp-sub" id="mp-redeploy-scoreline" style="margin-top:2px;font-variant-numeric:tabular-nums;">${escHtml(formatLiveMatchSummary(W))}</div>
        </div>
        <div class="mp-row" style="align-items:center;">
          <div id="mp-redeploy-timer" class="mp-redeploy-timer ${!canRespawn ? 'locked' : held ? 'hold' : ''}">
            ${!canRespawn ? '티켓 소진' : (held && respawnT <= 0.05 ? '출격 대기' : `${respawnT.toFixed(1)}s`)}
          </div>
          ${canRespawn ? `
            <label id="mp-redeploy-hold-lbl" class="mp-hold-toggle ${held ? 'active' : ''}" title="켜두면 카운트다운 종료 후에도 자동 출격하지 않고 무장·파일런 선택을 마칠 때까지 대기합니다.">
              <input id="mp-redeploy-hold-chk" type="checkbox" ${held ? 'checked' : ''} style="margin:0;accent-color:#ffbe44;" />
              <span>출격 대기</span>
            </label>
            <button id="mp-redeploy-now-btn" class="mp-btn primary" ${respawnT > 0.1 ? 'disabled' : ''}>
              ${respawnT <= 0.1 ? '지금 재출격' : `재출격 대기 (${respawnT.toFixed(1)}s)`}
            </button>
          ` : ''}
          <button class="mp-btn danger" data-redeploy-act="leaveToHangar">방 나가기 (격납고)</button>
        </div>
      </div>
      <div id="mp-redeploy-toast" class="mp-toast ${MP_STATE.toast && MP_STATE.toast.isErr ? 'err' : ''}" style="display:${MP_STATE.toast && MP_STATE.toast.text ? 'block' : 'none'};">${MP_STATE.toast && MP_STATE.toast.text ? escHtml(MP_STATE.toast.text) : ''}</div>
      <div style="padding:14px 18px;display:flex;flex-direction:column;gap:12px;overflow:auto;">
        ${bodyHtml}
      </div>
    `;

    const searchIn = document.getElementById('mp-respawn-search');
    if (searchIn) {
      searchIn.addEventListener('input', (e) => {
        MP_STATE.respawnSearch = e.target.value;
        const pos = e.target.selectionStart;
        renderRespawnOverlay();
        const nextIn = document.getElementById('mp-respawn-search');
        if (nextIn) { nextIn.focus(); try { nextIn.setSelectionRange(pos, pos); } catch {} }
      });
    }
    const holdChk = document.getElementById('mp-redeploy-hold-chk');
    if (holdChk) {
      holdChk.addEventListener('change', (e) => {
        window.MP_NET.setRedeployHold(!!e.target.checked);
      });
    }
    const nowBtn = document.getElementById('mp-redeploy-now-btn');
    if (nowBtn) {
      nowBtn.addEventListener('click', () => {
        if (!nowBtn.disabled) window.MP_NET.redeployNow();
      });
    }
    modal.querySelectorAll('[data-respawn-ac]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const acKey = btn.getAttribute('data-respawn-ac');
        if (acKey) {
          const isSpecialAsset = EMERGENCY_BOMBERS.includes(acKey) || acKey === LINDWURM_KEY || acKey === NUKE_KEY;
          if (!isSpecialAsset && !isMpAircraftUnlocked(acKey)) {
            showToast('🔒 싱글(테크트리/보스/배틀패스)에서 먼저 해금한 기체만 멀티플레이에서 사용할 수 있습니다.', true);
            return;
          }
          const isBackToBase = isConquest && acKey === lockedBaseAc;
          MP_STATE.pendingRespawnPresetIdx = isBackToBase ? (MP_STATE.pendingRespawnPresetIdx || 0) : 0;
          const sendCustom = isBackToBase ? (MP_STATE.pendingRespawnCustomLoadout || null) : null;
          window.MP_NET.selectRespawnAircraft(acKey, MP_STATE.pendingRespawnPresetIdx, sendCustom);
        }
      });
    });
    modal.querySelectorAll('[data-respawn-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-respawn-preset') || '0', 10) || 0;
        MP_STATE.pendingRespawnPresetIdx = idx;
        MP_STATE.pendingRespawnCustomLoadout = null;
        window.MP_NET.selectRespawnAircraft(curSel, idx, null);
      });
    });
    modal.querySelectorAll('[data-respawn-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        MP_STATE.respawnRoleFilter = btn.getAttribute('data-respawn-filter') || 'ALL';
        renderRespawnOverlay();
      });
    });
    modal.querySelectorAll('[data-redeploy-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-redeploy-act');
        if (act === 'leaveToHangar') {
          window.MP_NET.leaveMatchToLobby();
        } else if (act === 'spectate') {
          MP_STATE.respawnOpen = false;
          renderRespawnOverlay();
        } else if (act === 'openPylon') {
          openMpPylonEditor(curSel, curPresetIdx, isNavalNow);
        }
      });
    });

    // Bind in-respawn Pylon Editor controls (싱글플레이와 동일한 인터랙티브 기체 도면 파일런 편집기 캔버스 연결!)
    if (isEditingPylons && MP_STATE.pylonEditor) {
      const ed = MP_STATE.pylonEditor;
      const ac = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[ed.acKey]) || null;
      const pCanvas = document.getElementById('mp-pylon-canvas');
      if (pCanvas && ac && typeof drawPylonEditorModal === 'function' && typeof getPylonSchema === 'function') {
        const schema = getPylonSchema(ac, ed.missionNum);
        const pCtx = pCanvas.getContext('2d');
        const fakeSel = {
          pylonModal: {
            open: true,
            stationIdx: ed.stationIdx || 0,
            selections: ed.selections,
            mutexNotice: ed.mutexNotice || '',
            capNotice: ed.capNotice || '',
          },
          hits: [],
        };
        const renderCanvas = () => {
          fakeSel.hits = [];
          fakeSel.pylonModal.stationIdx = ed.stationIdx || 0;
          fakeSel.pylonModal.selections = ed.selections;
          fakeSel.pylonModal.mutexNotice = ed.mutexNotice || '';
          fakeSel.pylonModal.capNotice = ed.capNotice || '';
          const prevVW = typeof VW !== 'undefined' ? VW : 1180;
          const prevVH = typeof VH !== 'undefined' ? VH : 580;
          try {
            if (typeof VW !== 'undefined') VW = pCanvas.width;
            if (typeof VH !== 'undefined') VH = pCanvas.height;
            pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
            drawPylonEditorModal(pCtx, fakeSel, ac, ed.missionNum, schema, 'normal');
          } finally {
            if (typeof VW !== 'undefined') VW = prevVW;
            if (typeof VH !== 'undefined') VH = prevVH;
          }
        };
        renderCanvas();
        pCanvas.addEventListener('click', (ev) => {
          const rect = pCanvas.getBoundingClientRect();
          const cx = (ev.clientX - rect.left) * (pCanvas.width / Math.max(1, rect.width));
          const cy = (ev.clientY - rect.top) * (pCanvas.height / Math.max(1, rect.height));
          for (let i = fakeSel.hits.length - 1; i >= 0; i--) {
            const h = fakeSel.hits[i];
            if (cx >= h.x && cx <= h.x + h.w && cy >= h.y && cy <= h.y + h.h) {
              if (h.act === 'pylonSelectStation') {
                ed.stationIdx = h.stationIdx;
                if (typeof beep === 'function') beep(660, 0.04, 0.025);
                renderCanvas();
                return;
              } else if (h.act === 'pylonPickOpt') {
                const st = (schema.stations || [])[ed.stationIdx || 0];
                if (st && !st.locked) {
                  const opt = (st.options || [])[h.optIdx];
                  const nextVal = opt ? (opt.key != null ? opt.key : h.optIdx) : h.optIdx;
                  const next = Object.assign({}, ed.selections, { [st.id]: nextVal });
                  if (typeof enforcePylonMutualExclusion === 'function') {
                    const mx = enforcePylonMutualExclusion(ac, next, st.id, ed.missionNum);
                    ed.selections = mx.selections;
                    ed.mutexNotice = (mx.cleared && mx.cleared.length)
                      ? `상호 배타 무장 규칙으로 일부 스테이션이 비워졌습니다 (${mx.cleared.join(', ')})`
                      : '';
                  } else {
                    ed.selections = next;
                  }
                  ed.capNotice = '';
                  if (typeof beep === 'function') beep(740, 0.04, 0.03);
                  renderRespawnOverlay();
                }
                return;
              } else if (h.act === 'pylonApply' || h.act === 'pylonSave') {
                closeMpPylonEditor(true);
                return;
              } else if (h.act === 'pylonCancel' || h.act === 'pylonClose') {
                closeMpPylonEditor(false);
                return;
              } else if (h.act === 'pylonReset' && typeof presetToPylonConfig === 'function') {
                const list = (typeof loadoutsOf === 'function' ? loadoutsOf(ac, ed.missionNum) : null) || ac.loadouts || [];
                const curL = list[Math.max(0, Math.min(ed.presetIdx || 0, Math.max(0, list.length - 1)))] || list[0];
                ed.selections = presetToPylonConfig(ac, curL, ed.missionNum, false);
                ed.capNotice = '선택 프리셋 기준으로 파일런을 초기화했습니다.';
                ed.mutexNotice = '';
                renderRespawnOverlay();
                return;
              } else if (h.act === 'pylonAutoFix' && typeof sanitizePylonSelections === 'function') {
                const san = sanitizePylonSelections(ac, ed.selections, ed.missionNum);
                ed.selections = san.selections;
                ed.capNotice = san.changed ? `자동 보정 완료 (${(san.clampedStations || []).join(', ')})` : '이미 제한 범위 내입니다.';
                renderRespawnOverlay();
                return;
              }
            }
          }
        });
      }
      modal.querySelectorAll('[data-pylon-st]').forEach((selEl) => {
        selEl.addEventListener('change', () => {
          const stId = selEl.getAttribute('data-pylon-st');
          if (!stId || !ac) return;
          const next = Object.assign({}, ed.selections, { [stId]: selEl.value });
          if (typeof enforcePylonMutualExclusion === 'function') {
            const mx = enforcePylonMutualExclusion(ac, next, stId, ed.missionNum);
            ed.selections = mx.selections;
            ed.mutexNotice = (mx.cleared && mx.cleared.length)
              ? `상호 배타 무장 규칙으로 일부 스테이션이 비워졌습니다 (${mx.cleared.join(', ')})`
              : '';
          } else {
            ed.selections = next;
          }
          ed.capNotice = '';
          renderRespawnOverlay();
        });
      });
      modal.querySelectorAll('[data-pylon-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-pylon-act');
          if (act === 'apply') {
            closeMpPylonEditor(true);
          } else if (act === 'cancel') {
            closeMpPylonEditor(false);
          } else if (act === 'autoFix' && ac && typeof sanitizePylonSelections === 'function') {
            const san = sanitizePylonSelections(ac, ed.selections, ed.missionNum);
            ed.selections = san.selections;
            ed.capNotice = san.changed ? `자동 보정 완료 (${(san.clampedStations || []).join(', ')})` : '이미 제한 범위 내입니다.';
            renderRespawnOverlay();
          } else if (act === 'resetPreset' && ac && typeof presetToPylonConfig === 'function') {
            const list = (typeof loadoutsOf === 'function' ? loadoutsOf(ac, ed.missionNum) : null) || ac.loadouts || [];
            const curL = list[Math.max(0, Math.min(ed.presetIdx || 0, Math.max(0, list.length - 1)))] || list[0];
            ed.selections = presetToPylonConfig(ac, curL, ed.missionNum, false);
            ed.capNotice = '선택 프리셋 기준으로 파일런을 초기화했습니다.';
            ed.mutexNotice = '';
            renderRespawnOverlay();
          }
        });
      });
    }
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderMpOverlay() {
    const el = ensureOverlayEl();
    if (!MP_STATE.open) {
      el.classList.remove('open');
      return;
    }
    el.classList.add('open');
    const modal = document.getElementById('mp-modal');
    if (!modal) return;

    const bridge = getDesktopBridge();
    const isElectron = !!bridge;
    const room = MP_STATE.room;
    const isHost = !!(room && room.hostId === MP_STATE.peerId);
    const me = room && room.players ? room.players.find((p) => p.id === MP_STATE.peerId) : null;
    if (me && me.aircraft) MP_STATE.selectedAc = me.aircraft;

    let bodyHtml = '';

    if (MP_STATE.matchResult) {
      const mr = MP_STATE.matchResult;
      const isConquestRes = !!(mr.match && mr.match.mode === 'CAPITAL_CONQUEST');
      const rows = (mr.scoreboard || []).map((r, i) => `
        <div class="mp-slot">
          <span>#${i + 1} ${r.isBot ? `<span style="padding:1px 5px;border-radius:3px;font-size:10px;font-weight:700;background:rgba(85,216,255,0.18);color:#58e8ff;border:1px solid rgba(85,216,255,0.45);margin-right:4px;">AI</span>` : ''}${r.isAwacs ? `<span style="padding:1px 5px;border-radius:3px;font-size:10px;font-weight:700;background:rgba(56,242,255,0.18);color:#38f2ff;margin-right:4px;">AWACS</span>` : ''}${r.titleTag && !r.isBot ? `<span style="color:#ffd858;font-size:11px;margin-right:4px;">${escHtml(r.titleTag)}</span>` : ''}<b style="color:${r.team === 'BLUE' ? '#4da6ff' : r.team === 'RED' ? '#ff5c6c' : '#ffea55'}">${escHtml(r.callsign)}</b> · ${escHtml(String(r.aircraft || '').toUpperCase())}</span>
          <span>K:${r.kills} / D:${r.deaths} / A:${r.assists}${isConquestRes ? ` · 기지피해 ${r.baseDmg || 0}` : ''} · 점령 ${r.capPts || 0} · <b style="color:#7dff8a">${r.score} PT</b></span>
        </div>`).join('');
      const classMvps = buildClassMvpsFromResult(mr);
      MP_STATE._classMvps = classMvps;
      const mvpShowcaseHtml = classMvps.length ? `
        <div style="margin-top:10px;padding:12px 14px;border:1px solid rgba(85,216,255,0.42);border-radius:8px;background:rgba(8,20,28,0.82);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap;">
            <b style="color:#55d8ff;font-size:13.5px;">🏆 승리 편대 & 병과별 MVP (AI 포함)</b>
            <button class="mp-btn cyan" data-act="replayMvpCutscene" style="padding:4px 10px;font-size:11.5px;">🎬 3D MVP 컷신 다시 보기</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;">
            ${classMvps.map((m) => `
              <div style="padding:7px 10px;border-radius:6px;border:1px solid ${m.col}55;background:rgba(12,24,30,0.78);">
                <div style="display:flex;justify-content:space-between;font-size:11.5px;">
                  <b style="color:${m.col};">${m.title}</b>
                  <span style="color:#ffd24a;font-weight:700;">${m.player.score || 0} PT</span>
                </div>
                <div style="font-size:12.5px;color:#ffffff;font-weight:700;margin-top:2px;">${m.player.isBot ? '<span style="color:#58e8ff;font-size:10.5px;">[AI]</span> ' : ''}${escHtml(m.player.callsign)} · ${escHtml(String(m.player.aircraft || '').toUpperCase())}</div>
                <div style="font-size:11px;color:#8ee8ff;margin-top:2px;">✈ ${escHtml(m.maneuver.name)}</div>
              </div>`).join('')}
          </div>
        </div>` : '';
      const Wnow = getActiveWorld();
      const myBadges = computePostMatchBadges(mr, MP_STATE.peerId, Wnow && Wnow.mpTelemetry);
      const badgesHtml = `
        <div style="margin-top:10px;padding:12px 14px;border:1px solid rgba(255,210,74,0.38);border-radius:8px;background:rgba(10,18,26,0.84);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <b style="color:#ffd24a;font-size:13.5px;">🎖 내 전투 뱃지 (${myBadges.length}개 획득)</b>
            <span style="font-size:11px;color:#9fc4b8;">매치 전체 1위 기록 · 중복 전부 표시</span>
          </div>
          ${myBadges.length ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;max-height:165px;overflow-y:auto;padding-right:4px;">
              ${myBadges.map((bg) => `
                <div style="padding:8px 10px;border-radius:6px;border:1px solid ${bg.col}66;background:rgba(14,24,34,0.82);display:flex;flex-direction:column;gap:3px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <b style="color:${bg.col};font-size:12.5px;">${bg.icon} ${escHtml(bg.title)}</b>
                    <span style="font-size:11px;color:#e6f9ff;font-weight:700;">${escHtml(bg.stat)}</span>
                  </div>
                  <div style="font-size:11px;color:#9fb8c6;">${escHtml(bg.desc)}</div>
                </div>`).join('')}
            </div>` : `<div style="font-size:12px;color:#8fa6b5;padding:4px 0;">이번 매치에서 달성한 전체 1위 뱃지가 없습니다.</div>`}
        </div>`;
      const bps = MP_STATE.lastBpSummary;
      const bpCardHtml = bps ? (bps.skippedTestMode ? `
        <div style="margin-top:10px;padding:12px 14px;border:1px solid rgba(255,154,85,0.45);border-radius:8px;background:rgba(36,24,14,0.75);">
          <b style="color:#ff9a55;font-size:13px;">⚠ 테스트 모드(적 AI 비무장) — 배틀패스 XP 및 챌린지가 적립되지 않습니다.</b>
          <div style="margin-top:4px;font-size:11.5px;color:#d6c2a8;">현재 배틀패스 티어: TIER ${bps.newTier}/${typeof BP_SEASON !== 'undefined' ? BP_SEASON.maxTier : 30} (정상 매치에서만 XP 적립)</div>
        </div>` : `
        <div style="margin-top:10px;padding:12px 14px;border:1px solid rgba(255,210,74,0.45);border-radius:8px;background:rgba(28,36,24,0.75);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <b style="color:#ffd24a;font-size:14px;">★ 배틀패스 ${escHtml(bps.seasonName || 'S1')} 정산 · TIER ${bps.newTier}/${typeof BP_SEASON !== 'undefined' ? BP_SEASON.maxTier : 30}${bps.tierUps > 0 ? ` <span style="color:#7dff8a;">(+${bps.tierUps} UP!)</span>` : ''}${bps.ticketEarned ? ` <span style="color:#58e8ff;">[🎫 시즌 해금 티켓 +1!]</span>` : ''}</b>
            <span style="padding:3px 8px;border-radius:4px;font-size:11px;font-weight:700;background:rgba(0,0,0,0.45);color:${escHtml(bps.mulColor)};border:1px solid ${escHtml(bps.mulColor)};">${escHtml(bps.mulLabel)}</span>
          </div>
          <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:#cfe8dc;">
            <span>매치 XP: <b style="color:#7dff8a;">+${bps.matchXp}</b> (기본 ${bps.rawMatchXp} × ${bps.mul.toFixed(2)})</span>
            ${bps.challengeBonusXp > 0 ? `<span>챌린지 보너스: <b style="color:#55d8ff;">+${bps.challengeBonusXp} XP</b></span>` : ''}
            <span>총 획득: <b style="color:#ffd24a;">+${bps.totalGainXp} XP</b></span>
            ${bps.totalKpGained > 0 ? `<span>소량 KP 보급: <b style="color:#ffbb55;">+${bps.totalKpGained} KP</b></span>` : ''}
          </div>
          <div style="margin-top:8px;height:8px;background:rgba(255,255,255,0.12);border-radius:4px;overflow:hidden;">
            <div style="height:100%;width:${Math.round((bps.progress ? bps.progress.pct : 0) * 100)}%;background:linear-gradient(90deg,#ffd24a,#7dff8a);"></div>
          </div>
          <div style="margin-top:4px;font-size:11px;color:#9fc4b8;display:flex;justify-content:space-between;">
            <span>${bps.progress && bps.progress.maxed ? '최고 티어 달성 완료' : `다음 티어까지 ${bps.progress ? (bps.progress.needXp - bps.progress.curXp) : 0} XP`}</span>
            <span>${bps.completedChallenges && bps.completedChallenges.length ? `달성 챌린지: ${bps.completedChallenges.map(c => c.title).join(', ')}` : ''}</span>
          </div>
          ${bps.newlyUnlocked && bps.newlyUnlocked.length ? `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,210,74,0.25);font-size:12px;color:#ffd858;">신규 해금 보상: ${bps.newlyUnlocked.map(u => `[T${u.tier}] ${escHtml(u.label)}`).join(' · ')}</div>` : ''}
        </div>`) : '';
      bodyHtml = `
        <div class="mp-body" style="grid-template-columns:1fr;">
          <div class="mp-card">
            <div class="mp-card-title">전투 결과 · ${escHtml((MODE_META[mr.match && mr.match.mode] || {}).name || '멀티플레이')}</div>
            <div style="font-size:19px;font-weight:700;color:#7dff8a;padding:6px 0;">
              승리: ${escHtml(mr.winner)} — ${escHtml(mr.winReason)}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;">${rows}</div>
            ${mvpShowcaseHtml}
            ${badgesHtml}
            ${bpCardHtml}
            <div class="mp-row" style="margin-top:10px;">
              ${isHost ? '<button class="mp-btn primary" data-act="returnLobby">로비로 복귀 (재경기)</button>' : '<span class="mp-sub">호스트가 로비로 복귀하면 재경기할 수 있습니다.</span>'}
              <button class="mp-btn cyan" data-act="openBattlePass">배틀패스 / 도장 확인</button>
              <button class="mp-btn danger" data-act="leaveRoom">방 나가기</button>
            </div>
          </div>
        </div>`;
    } else if (!room) {
      // Cloud-first Connection + Public Room Browser / Create Room screen
      const ipChips = (MP_STATE.localIps || []).map((item) => {
        const port = (isElectron || MP_STATE.hostingLan) ? (MP_STATE.hostPort || 41740) : (window.location.port || 3000);
        const addr = `${item.ip}:${port}`;
        return `<span class="mp-chip" data-copy="${escHtml(addr)}" title="클릭하여 주소 복사">[${escHtml(item.kind)}] ${escHtml(addr)}</span>`;
      }).join('');

      const roomItems = (MP_STATE.roomList || []).length
        ? MP_STATE.roomList.map((r) => `
            <div class="mp-slot">
              <div>
                <b style="color:#55d8ff">${escHtml(r.roomId)}</b> · ${escHtml(r.name)}
                <div class="mp-sub">
                  ${escHtml((MODE_META[r.mode] || {}).short || r.mode)} · 호스트 ${escHtml(r.hostCallsign)} · ${r.playerCount}/${r.maxPlayers}명${r.status === 'PLAYING' ? ' · 교전 중(난입 가능)' : ' · 대기 중'}${r.botFill ? ' · AI 보충' : ''}
                </div>
              </div>
              <button class="mp-btn cyan" data-join="${escHtml(r.roomId)}">${r.status === 'PLAYING' ? '난입 참가' : '참가'}</button>
            </div>`).join('')
        : '<div class="mp-sub" style="padding:10px 0;">현재 열린 공개 방이 없습니다. 왼쪽에서 새 방을 만들고 초대 링크를 공유하세요.</div>';

      bodyHtml = `
        <div class="mp-body">
          <div class="mp-card">
            <div class="mp-card-title">1. 파일럿 프로필 및 클라우드 서버</div>
            <div class="mp-row" style="justify-content:space-between;">
              <div class="mp-row">
                <label style="font-size:12px;color:#9fc4b8;">콜사인</label>
                <input id="mp-callsign" class="mp-input" style="width:155px;" value="${escHtml(MP_STATE.callsign)}" maxlength="18" />
              </div>
              <div class="mp-sub" style="color:${MP_STATE.connected ? '#7dff8a' : '#ffaa44'};font-weight:700;">
                ${MP_STATE.connected ? `클라우드 서버 연결됨 · ${MP_STATE.pingMs}ms · 접속 ${MP_STATE.onlinePlayers}명` : (MP_STATE.connecting ? '클라우드 서버 연결 중...' : '서버 미연결')}
              </div>
            </div>
            <div class="mp-sub">VPN·Radmin·동일 Wi-Fi 없이 현재 웹 서버에서 전 세계 누구나 방 코드나 초대 링크로 즉시 합류할 수 있습니다.</div>

            <div class="mp-card-title" style="margin-top:6px;">2. 방 만들기 (5개 공식 모드 · 공방전 최대 10v10)</div>
            <div class="mp-mode-grid">
              ${Object.entries(MODE_META).map(([k, m]) => `
                <button class="mp-mode-card ${k === (MP_STATE._createMode || 'CAPITAL_CONQUEST') ? 'active' : ''}" data-create-mode="${k}" style="${k === 'CAPITAL_CONQUEST' ? 'grid-column:1 / -1;' : ''}">
                  <div style="font-weight:700;color:${k === 'CAPITAL_CONQUEST' ? '#ffea55' : '#7dff8a'};font-size:12.5px;">${escHtml(m.name)}</div>
                  <div style="font-size:10.5px;color:#9ec2b8;margin-top:3px;">${escHtml(m.desc)}</div>
                </button>`).join('')}
            </div>
            <div class="mp-row">
              <button class="mp-btn primary" data-act="createRoom" ${MP_STATE.connected ? '' : 'disabled'}>새 방 만들기</button>
              ${!MP_STATE.connected ? '<button class="mp-btn cyan" data-act="useDefaultUrl">클라우드 서버 재연결</button>' : ''}
            </div>

            <details class="mp-adv">
              <summary>고급 네트워크 설정 (커스텀 서버 주소 / 로컬 LAN 호스트)</summary>
              <div class="mp-row" style="margin-top:8px;">
                <input id="mp-ws-url" class="mp-input" style="flex:1;min-width:200px;" value="${escHtml(MP_STATE.wsUrl)}" placeholder="wss://your-server.onrender.com/ws/mp" />
                <button class="mp-btn cyan" data-act="connect">연결</button>
                <button class="mp-btn" data-act="useDefaultUrl">기본 서버</button>
              </div>
              ${isElectron ? `
                <div class="mp-row" style="margin-top:6px;">
                  <button class="mp-btn ${MP_STATE.hostingLan ? 'danger' : 'primary'}" data-act="toggleLanHost">
                    ${MP_STATE.hostingLan ? `LAN 호스트 중지 (:${MP_STATE.hostPort})` : 'LAN 호스트 서버 열기 (:41740)'}
                  </button>
                </div>
                ${ipChips ? `<div class="mp-row" style="margin-top:6px;">${ipChips}</div>` : ''}` : ''}
            </details>
          </div>

          <div class="mp-card">
            <div class="mp-card-title">3. 공개 방 브라우저 및 코드 입장</div>
            <div class="mp-row">
              <input id="mp-join-code" class="mp-input" style="width:150px;text-transform:uppercase;" placeholder="방 코드 입력" maxlength="8" />
              <button class="mp-btn cyan" data-act="joinCode" ${MP_STATE.connected ? '' : 'disabled'}>코드로 입장</button>
              <button class="mp-btn" data-act="refreshRooms" ${MP_STATE.connected ? '' : 'disabled'}>새로고침</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;flex:1;overflow-y:auto;">
              ${roomItems}
            </div>
            <div class="mp-bal-box">
              <b style="color:#55d8ff;">공방전(10v10) 핵심 규칙 요약</b><br>
              양 팀 각각 <b>50점 세대 코스트제</b>(세대=점수 · AI 봇 포함 총합 50점 내 자동 편성 · ±0.5세대 제한 해제) · <b>최초 출격 기체 고정</b> · 리스폰 <b>20초</b> &amp; <b>파일런 수정</b> 지원 · 아군 기지 20%↓ 전략폭격기(팀 1대), 5%↓ 린드부름(팀 1대), 무사망 8연킬 F-35C NUKE 예외 출격
            </div>
          </div>
        </div>`;
    } else {
      // Inside Room Lobby
      const rules = room.rules || {};
      const isConquest = rules.mode === 'CAPITAL_CONQUEST';
      const bal = room.balance || { ok: true, allowedRangeByPeer: {}, violations: [] };
      const isCostMode = isConquest || bal.ruleType === 'COST_BUDGET';
      const myRange = (bal.allowedRangeByPeer && bal.allowedRangeByPeer[MP_STATE.peerId]) || [0.5, 7.0];
      const violSet = new Set((bal.violations || []).map((v) => v.peerId));
      const isFfa = rules.mode === 'FFA';
      const blueList = (room.players || []).filter((p) => p.team === 'BLUE');
      const redList = (room.players || []).filter((p) => p.team === 'RED');
      const allList = room.players || [];
      const inviteUrl = getInviteUrlForRoom(room.roomId);

      const renderSlot = (p) => {
        const pCost = Number(p.cost != null ? p.cost : p.gen);
        return `
        <div class="mp-slot ${violSet.has(p.id) ? 'viol' : ''}">
          <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            <b>${p.id === room.hostId ? '★ ' : ''}${escHtml(p.callsign)}</b>
            <span style="color:#55d8ff;margin-left:6px;font-size:11px;">${escHtml(p.aircraft.toUpperCase())} · ${isCostMode ? `${pCost.toFixed(1)} PT` : `${Number(p.gen).toFixed(1)}G`}${isConquest ? ` · ${escHtml(getBaseDmgEfficiencyLabel(p.aircraft))}` : ''}</span>
            ${violSet.has(p.id) ? `<span style="color:#ff5566;margin-left:6px;font-size:10.5px;">${isCostMode ? '팀 예산 초과' : '세대 초과'}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <span style="font-size:10.5px;color:${p.pingMs < 60 ? '#7dff8a' : p.pingMs < 140 ? '#ffd24a' : '#ff6666'};">${p.pingMs || 0}ms</span>
            <span style="font-size:10.5px;font-weight:700;color:${p.ready || p.id === room.hostId ? '#7dff8a' : '#889'};">${p.id === room.hostId ? 'HOST' : (p.ready ? 'READY' : 'WAIT')}</span>
          </div>
        </div>`;
      };

      const acList = getPlayableAircraftList({ conquestStandard: isConquest }).filter((a) => {
        if (!MP_STATE.acSearch) return true;
        const q = MP_STATE.acSearch.toLowerCase();
        return a.name.toLowerCase().includes(q) || a.key.toLowerCase().includes(q) || `${a.gen}g`.includes(q) || `${a.gen}pt`.includes(q) || a.role.toLowerCase().includes(q);
      });

      const renderTeamBudgetCard = (side, color) => {
        const t = bal.teams && bal.teams[side];
        if (!t) return '';
        const cap = Number(t.budgetCap || 50);
        const hPct = Math.min(100, (t.humanCost / cap) * 100);
        const bPct = Math.min(Math.max(0, 100 - hPct), (t.botCost / cap) * 100);
        const botPreview = (t.bots && t.bots.length)
          ? `AI ${t.botCount}기 (${t.botCost.toFixed(1)}PT): ${t.bots.map((b) => `${b.name}(${b.cost})`).join(', ')}`
          : (rules.botFill ? (t.overBudget ? '예산 초과로 AI 미배정' : '잔여 예산/슬롯 부족 (AI 0기)') : 'AI 보충 꺼짐');
        return `
          <div class="mp-cost-card ${t.overBudget ? 'over' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
              <b style="color:${color};">${side} 팀 코스트</b>
              <span style="font-variant-numeric:tabular-nums;font-weight:700;color:${t.overBudget ? '#ff5c6c' : '#7dff8a'};">
                ${t.totalCost.toFixed(1)} / ${cap.toFixed(1)} PT${t.overBudget ? ` (+${t.overBy.toFixed(1)} 초과!)` : ''}
              </span>
            </div>
            <div class="mp-cost-bar">
              <div class="mp-cost-seg-human" style="width:${hPct.toFixed(1)}%;background:${t.overBudget ? '#ff4d63' : color};"></div>
              <div class="mp-cost-seg-bot" style="width:${bPct.toFixed(1)}%;background:#ffea55;"></div>
            </div>
            <div class="mp-sub" style="font-size:10.5px;">유저 ${t.humanCount}명 ${t.humanCost.toFixed(1)} PT + AI ${t.botCount}기 ${t.botCost.toFixed(1)} PT (유저 잔여 ${Math.max(0, t.remainingForHumans).toFixed(1)} PT)</div>
            <div class="mp-sub" style="font-size:10px;color:#8cb8b0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escHtml(botPreview)}">${escHtml(botPreview)}</div>
          </div>`;
      };

      const balBannerHtml = isCostMode
        ? `
          <div class="mp-cost-grid">
            ${renderTeamBudgetCard('BLUE', '#4da6ff')}
            ${renderTeamBudgetCard('RED', '#ff5c6c')}
          </div>
          ${!bal.ok ? `<div class="mp-bal-box err">공방전 50.0 PT 팀 예산 초과! 초과 팀의 파일럿들이 기체 세대를 조정해 50.0 PT 이하로 맞춰야 출격할 수 있습니다.</div>` : ''}
        `
        : `<div class="mp-bal-box ${bal.ok ? '' : 'err'}">${escHtml(
            bal.ok
              ? `세대 밸런스 충족 · 허용 범위 ${myRange[0].toFixed(1)}G ~ ${myRange[1].toFixed(1)}G` + (isFfa ? '' : ` · BLUE 최대 ${bal.blueMaxGen ? bal.blueMaxGen.toFixed(1) + 'G' : '-'} / RED 최대 ${bal.redMaxGen ? bal.redMaxGen.toFixed(1) + 'G' : '-'}`)
              : `세대 밸런스 위반 (±0.5G 초과): ${(bal.violations || []).map((v) => `${v.callsign}(${v.gen.toFixed(1)}G → 허용 ${v.allowedMin.toFixed(1)}~${v.allowedMax.toFixed(1)}G)`).join(', ')}`
          )}</div>`;

      const maxOpts = isConquest ? [4, 8, 12, 16, 20] : [2, 4, 6, 8];
      const myMaxCost = Number(myRange[1] != null ? myRange[1] : 7.0);

      bodyHtml = `
        <div class="mp-body">
          <div class="mp-card">
            <div class="mp-card-title" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <span>방 코드 <b style="color:#55d8ff;font-size:15px;">${escHtml(room.roomId)}</b> · ${escHtml((MODE_META[rules.mode] || {}).name || rules.mode)}</span>
              <div class="mp-row">
                <button class="mp-btn cyan" data-copy="${escHtml(inviteUrl)}">초대 링크 복사</button>
                <button class="mp-btn" data-copy="${escHtml(room.roomId)}">코드 복사</button>
              </div>
            </div>

            ${room.status === 'COUNTDOWN' ? (() => {
              const myR = MP_STATE.isAwacs ? 'AWACS' : getRoleMetaForAc(MP_STATE.selectedAc);
              const guides = {
                AWACS: [
                  '1) 출격 시 상시 전술 지휘 지도 활성 — 맵 적기 좌클릭(HVT) · 우클릭(웨이포인트 핑)',
                  '2) [F3] 편대 선택 → [6]공대공 · [7]공대지 · [8]점령 · [9]AWACS호위(자동 급강하 진입)',
                  '3) [F4] DL 강화 시 직접 급강하 돌입 후 60초간 수동 조종 가능 (아군 DL 규격 확인!)',
                ],
                FIGHTER: [
                  '1) 공중 피해 120% · [DFM] 근접 추격 및 반격(강제 CRA)으로 적 제공기·요격기 제압',
                  '2) EW 3모드(ESM/Barrage/Spot) 전환 및 아군 DL-CEC 정밀 BVR 사격 적극 활용',
                  '3) AB 연료 페널티 주의 — 후방 공중급유기 랑데부(충돌 주의) · [T] 무전 핑 활용',
                ],
                MULTIROLE: [
                  '1) 공중·지상 100% · DFM/ASM 양용 — 중앙 레이더 점령 후 본진 S자 ASM 침투',
                  '2) 중앙 레이더 사이트 옆 보급 활주로 착륙 시 3.5초 만에 전 무장·연료 복구',
                  '3) [T] 병과 빠른 무전 핑으로 AWACS·편대원과 점령/SEAD 타격 호흡 맞추기',
                ],
                ATTACK: [
                  '1) 지상 피해 120~220% · 중앙 레이더 점령 시 150초 스트라이크 윈도우 개방!',
                  '2) 초저공 S자 ASM 게이트 통과마다 강제 증속 — 채프+55m 멀티패스로 방공망 돌파',
                  '3) [T] 무전 핑으로 아군 전투기에게 ASM 엄호 요청 및 폭탄 소진 시 활주로 재무장',
                ],
              };
              const gLines = guides[myR] || guides[(myR === 'BOMBER' || myR === 'LINDWURM') ? 'ATTACK' : 'FIGHTER'];
              return `
                <div class="mp-toast" style="display:flex;flex-direction:column;gap:5px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <span>⏱ ${isConquest ? '내부 전략 수립 카운트다운' : '출격 카운트다운'}: <b>${(room.countdownT || 0).toFixed(1)}초</b> — 편대장·AWACS 작전 협의 후 자동 출격!</span>
                    ${isHost && isConquest ? '<button class="mp-btn primary" data-act="skipStrategy" style="padding:3px 9px;font-size:11px;">즉시 출격</button>' : ''}
                  </div>
                  <div style="font-size:10.5px;color:#bfefff;background:rgba(8,22,34,0.75);padding:5px 8px;border-radius:4px;border-left:2px solid #38f2ff;line-height:1.45;">
                    <b style="color:#ffd875;">📋 내 역할(${myR}) 3줄 핵심 가이드:</b><br/>
                    ${gLines.map((ln) => escHtml(ln)).join('<br/>')}
                  </div>
                </div>`;
            })() : ''}
            ${balBannerHtml}

            ${isHost ? `
              <div class="mp-row">
                <select id="mp-rule-mode" class="mp-select">
                  ${Object.entries(MODE_META).map(([k, m]) => `<option value="${k}" ${rules.mode === k ? 'selected' : ''}>${escHtml(m.name)}</option>`).join('')}
                </select>
                <select id="mp-rule-max" class="mp-select">
                  ${maxOpts.map((n) => `<option value="${n}" ${rules.maxPlayers === n ? 'selected' : ''}>최대 ${n}명 (${n / 2}v${n / 2})</option>`).join('')}
                </select>
                ${isConquest ? `
                  <select id="mp-rule-basehp" class="mp-select">
                    ${[8000, 12000, 18000].map((h) => `<option value="${h}" ${(rules.baseMaxHp || 12000) === h ? 'selected' : ''}>본진 내구도 ${h.toLocaleString()}</option>`).join('')}
                  </select>` : (rules.mode === 'TDM' || rules.mode === 'FFA') ? `
                  <select id="mp-rule-kills" class="mp-select">
                    ${[5, 10, 15, 25].map((k) => `<option value="${k}" ${rules.targetKills === k ? 'selected' : ''}>목표 ${k}킬</option>`).join('')}
                  </select>` : `
                  <select id="mp-rule-tickets" class="mp-select">
                    ${[10, 16, 24, 36].map((t) => `<option value="${t}" ${rules.startTickets === t ? 'selected' : ''}>티켓 ${t}장</option>`).join('')}
                  </select>`}
                ${!isConquest ? `
                  <select id="mp-rule-dist" class="mp-select">
                    <option value="8" ${rules.startDistKm === 8 ? 'selected' : ''}>WVR 8km</option>
                    <option value="24" ${rules.startDistKm === 24 ? 'selected' : ''}>BVR 24km</option>
                    <option value="50" ${rules.startDistKm === 50 ? 'selected' : ''}>장거리 50km</option>
                  </select>` : ''}
                ${isConquest ? `
                  <span class="mp-badge" style="color:#ffea55;border-color:rgba(255,234,85,0.45);background:rgba(255,234,85,0.08);">전장 4종 랜덤 · 리스폰 20초 · 기체 고정</span>` : `
                  <select id="mp-rule-terrain" class="mp-select">
                    <option value="FLAT" ${rules.terrain === 'FLAT' ? 'selected' : ''}>평지·해상</option>
                    <option value="MOUNTAIN" ${rules.terrain === 'MOUNTAIN' ? 'selected' : ''}>산악</option>
                    <option value="CANYON" ${rules.terrain === 'CANYON' ? 'selected' : ''}>협곡</option>
                  </select>`}
                <select id="mp-rule-genlimit" class="mp-select">
                  <option value="ALL" ${(rules.genLimit || 'ALL') === 'ALL' ? 'selected' : ''}>세대: 무제한</option>
                  <option value="3G" ${rules.genLimit === '3G' ? 'selected' : ''}>세대: 3세대 한정</option>
                  <option value="4G" ${rules.genLimit === '4G' ? 'selected' : ''}>세대: 4세대 이하</option>
                  <option value="4.5G" ${rules.genLimit === '4.5G' ? 'selected' : ''}>세대: 4.5세대 이하</option>
                  <option value="5G" ${rules.genLimit === '5G' ? 'selected' : ''}>세대: 5세대 이하</option>
                </select>
                <select id="mp-rule-presetlimit" class="mp-select">
                  <option value="ALL" ${(rules.presetLimit || 'ALL') === 'ALL' ? 'selected' : ''}>프리셋: 무제한</option>
                  <option value="WVR" ${rules.presetLimit === 'WVR' ? 'selected' : ''}>프리셋: WVR(기총·IR)</option>
                  <option value="BVR" ${rules.presetLimit === 'BVR' ? 'selected' : ''}>프리셋: BVR 표준</option>
                  <option value="CONQUEST" ${rules.presetLimit === 'CONQUEST' ? 'selected' : ''}>프리셋: 공방전 풀무장</option>
                </select>
                <label style="font-size:11.5px;display:flex;align-items:center;gap:4px;">
                  <input id="mp-rule-bot" type="checkbox" ${rules.botFill ? 'checked' : ''} /> ${isConquest ? '빈 슬롯 AI 보충 (50점 내)' : '빈 슬롯 AI 보충'}
                </label>
                <label style="font-size:11.5px;display:flex;align-items:center;gap:4px;color:#ffd24a;">
                  <input id="mp-rule-nofire" type="checkbox" ${rules.testNoEnemyFire !== false ? 'checked' : ''} /> 테스트: 적·SAM·대공포 비무장 (배패 미적립)
                </label>
              </div>` : `
              <div class="mp-sub">규칙: ${escHtml((MODE_META[rules.mode] || {}).desc || '')} · 정원 ${rules.maxPlayers}명 · 세대 ${escHtml(rules.genLimit || 'ALL')} · 프리셋 ${escHtml(rules.presetLimit || 'ALL')}${rules.testNoEnemyFire !== false ? ' · [테스트: 적 AI 비무장]' : ''}</div>`}

            ${isFfa ? `
              <div class="mp-team-scroll">
                <div class="mp-sub" style="color:#ffea55;">FFA 참가자 (${allList.length}/${rules.maxPlayers})</div>
                ${allList.map(renderSlot).join('')}
              </div>` : `
              <div class="mp-team-grid">
                <div class="mp-team-scroll">
                  <div class="mp-row" style="justify-content:space-between;">
                    <b style="color:#4da6ff;">BLUE 편대 (${blueList.length}/${Math.ceil(rules.maxPlayers / 2)})</b>
                    <button class="mp-btn blue" data-team="BLUE">BLUE 이동</button>
                  </div>
                  ${blueList.map(renderSlot).join('') || '<div class="mp-sub">대기 중...</div>'}
                </div>
                <div class="mp-team-scroll">
                  <div class="mp-row" style="justify-content:space-between;">
                    <b style="color:#ff5c6c;">RED 편대 (${redList.length}/${Math.ceil(rules.maxPlayers / 2)})</b>
                    <button class="mp-btn red" data-team="RED">RED 이동</button>
                  </div>
                  ${redList.map(renderSlot).join('') || '<div class="mp-sub">대기 중...</div>'}
                </div>
              </div>`}

            ${isConquest ? (() => {
              const myT = (me && me.team) || 'BLUE';
              const teamMates = myT === 'BLUE' ? blueList : redList;
              const srvAw = (room && room.awacs) || {};
              const cands = (srvAw.candidates && srvAw.candidates[myT]) || [];
              const cmdId = (srvAw.commander && srvAw.commander[myT]) || null;
              const awTypeCur = (srvAw.awacsType && srvAw.awacsType[myT]) || (myT === 'RED' ? 'a100' : 'e737');
              const votesMap = (srvAw.votes && srvAw.votes[myT]) || {};
              const tally = {};
              for (const cid of Object.values(votesMap)) tally[cid] = (tally[cid] || 0) + 1;
              const amCand = cands.includes(MP_STATE.peerId);
              if (room && room.awacs) {
                MP_STATE.isAwacs = (cmdId === MP_STATE.peerId);
                MP_STATE.awacsType = awTypeCur;
              }
              const awStats = (() => { try { return JSON.parse(localStorage.getItem('fs_awacs_stats_v1') || '{"wins":0,"matches":0}'); } catch (_) { return { wins: 0, matches: 0 }; } })();
              const awTypes = [
                { k: 'e737', label: 'E-737 (Link-16)' },
                { k: 'a100', label: 'A-100 (TKS-2)' },
                { k: 'kj2000', label: 'KJ-2000 (JIDS)' },
              ];
              const mySquads = (room && room.squadrons && room.squadrons[myT]) || [];
              return `
                <div style="margin-top:8px;padding:8px 10px;border:1px solid rgba(56,242,255,0.35);border-radius:6px;background:rgba(8,24,36,0.75);">
                  <div class="mp-row" style="justify-content:space-between;margin-bottom:5px;flex-wrap:wrap;gap:4px;">
                    <b style="color:#58e8ff;font-size:11.5px;">📡 ${myT} AWACS 지휘관 선정 (플레이어 전용 · 선착순 5명 후보 · 후보자 투표 불가)</b>
                    <span style="font-size:10.5px;color:#ffd24a;">내 AWACS: ${awStats.wins || 0}승/${awStats.matches || 0}전</span>
                  </div>
                  <div class="mp-row" style="flex-wrap:wrap;gap:5px;margin-bottom:6px;align-items:center;">
                    <button class="mp-btn ${amCand ? 'danger' : 'cyan'}" data-awacs-nominate="1" style="font-size:10.5px;padding:3px 8px;">${amCand ? '후보 등록 취소' : `✋ 지휘관 후보 등록 (${cands.length}/5)`}</button>
                    ${cands.length === 1 ? '<span style="font-size:10.5px;color:#7dff8a;">★ 단일 후보 자동 선정!</span>' : ''}
                    ${cands.map((cid) => {
                      const pl = teamMates.find((x) => x.id === cid) || { id: cid, callsign: 'PILOT' };
                      const votes = tally[cid] || 0;
                      const elected = cmdId === cid;
                      const canVote = !amCand && cands.length >= 2;
                      return `<button class="mp-btn ${elected ? 'primary' : ''}" data-awacs-vote="${escHtml(cid)}" ${canVote ? '' : 'disabled'} style="font-size:10.5px;padding:3px 7px;">${elected ? '★ ' : ''}${escHtml(pl.callsign)} (${votes}표)</button>`;
                    }).join('') || '<span class="mp-sub">후보 없음 (AI는 AWACS 탑승 불가)</span>'}
                  </div>
                  <div class="mp-row" style="gap:5px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">
                    <span style="font-size:10.5px;color:#9cc;">AWACS 기종 (아군 DL 규격):</span>
                    ${awTypes.map((at) => `<button class="mp-btn ${awTypeCur === at.k ? 'primary' : ''}" data-awacs-type="${at.k}" style="font-size:10.5px;padding:3px 7px;">${at.label}</button>`).join('')}
                  </div>
                  ${mySquads.length ? `
                    <div style="border-top:1px solid rgba(88,232,255,0.2);padding-top:5px;margin-top:4px;">
                      <div style="font-size:10.5px;color:#9ee8d8;margin-bottom:3px;">✈ ${myT} 4기 1편대 자동 편성 (유저 최고전적 / AI 최고 공중우세기 편대장)</div>
                      <div style="display:flex;flex-wrap:wrap;gap:5px;">
                        ${mySquads.map((sq) => `
                          <div style="font-size:10px;padding:3px 6px;border-radius:4px;background:rgba(16,32,44,0.8);border:1px solid rgba(110,190,210,0.3);">
                            <b style="color:#ffd24a;">${escHtml(sq.name)}</b> (★${escHtml(sq.leaderCallsign)}${sq.leaderIsAi ? ' AI' : ''}): ${sq.members.map((m) => escHtml(String(m.aircraft || '').toUpperCase())).join(', ')}
                          </div>`).join('')}
                      </div>
                    </div>` : ''}
                </div>
              `;
            })() : ''}

            <div class="mp-row" style="margin-top:auto;padding-top:8px;border-top:1px solid rgba(110,175,165,0.2);">
              ${isHost
                ? `<button class="mp-btn primary" data-act="launch" ${bal.ok ? '' : 'disabled'}>출격 시작</button>`
                : `<button class="mp-btn ${me && me.ready ? 'danger' : 'primary'}" data-act="toggleReady" ${bal.ok || (me && me.ready) ? '' : 'disabled'}>${me && me.ready ? '준비 취소' : '출격 준비'}</button>`}
              <button class="mp-btn danger" data-act="leaveRoom">방 나가기</button>
            </div>
          </div>

          <div class="mp-card">
            <div class="mp-card-title">${isCostMode
              ? `기체 선택 · 팀 50점 코스트제 (내 최대 ${myMaxCost.toFixed(1)} PT)`
              : `기체 선택 · 허용 ${myRange[0].toFixed(1)}G ~ ${myRange[1].toFixed(1)}G`}</div>
            ${isConquest ? '<div class="mp-sub">출격 후 최초 기체로 고정되며(재출격 시 파일런 수정 가능), 폭격기(20%↓)·린드부름(5%↓)·F-35C NUKE(8연킬)만 예외 출격합니다.</div>' : ''}
            <div class="mp-row">
              <input id="mp-ac-search" class="mp-input" style="flex:1;" placeholder="기체·역할 검색 (예: F-15E, A-10, STRIKE, 4.5g)..." value="${escHtml(MP_STATE.acSearch)}" />
              <button class="mp-btn cyan" data-act="syncHangarAc">격납고 기체 가져오기</button>
              <span style="font-size:11px;color:#8de4ff;margin-left:4px;">⛽연료:</span>
              ${[30, 50, 75, 100].map((fp) => {
                const curFp = typeof getSelectedFuelPct === 'function' ? getSelectedFuelPct() : 100;
                return `<button class="mp-btn ${curFp === fp ? 'primary' : ''}" data-fuel-pct="${fp}" style="padding:3px 7px;font-size:10.5px;">${fp}%</button>`;
              }).join('')}
            </div>
            <div class="mp-ac-grid">
              ${acList.map((a) => {
                const locked = !a.unlocked;
                const roomGenCap = rules.genLimit === '3G' ? 3.0 : rules.genLimit === '4G' ? 4.0 : rules.genLimit === '4.5G' ? 4.5 : rules.genLimit === '5G' ? 5.0 : 99;
                const genLimitOk = a.gen <= roomGenCap + 0.001;
                const rangeOk = genLimitOk && (isCostMode
                  ? (a.gen <= myMaxCost + 0.001)
                  : (a.gen >= myRange[0] - 0.001 && a.gen <= myRange[1] + 0.001));
                const ok = !locked && rangeOk;
                const selCls = a.key === MP_STATE.selectedAc ? 'sel' : '';
                const tip = locked
                  ? '🔒 싱글 테크트리(또는 보스/배틀패스)에서 먼저 해금해야 멀티플레이에서 사용할 수 있습니다.'
                  : !genLimitOk
                    ? `방 세대 제한(${rules.genLimit}) 초과`
                    : isCostMode
                      ? (rangeOk ? `선택 가능 (${a.gen.toFixed(1)} PT)` : `선택 시 아군 50점 코스트 초과 (최대 ${myMaxCost.toFixed(1)} PT)`)
                      : (rangeOk ? '출격 가능' : '상대 최대 세대 ±0.5G 범위 외');
                return `<div class="mp-ac-item ${selCls} ${ok ? '' : 'blocked'}" data-ac="${escHtml(a.key)}" title="${escHtml(tip)}">
                  <div class="mp-ac-item-top">
                    <span class="mp-ac-item-name">${locked ? '🔒 ' : ''}${escHtml(a.name)}</span>
                    <span style="color:${ok ? '#55d8ff' : '#ff6677'};font-weight:700;font-size:11.5px;white-space:nowrap;">${locked ? '미해금' : (isCostMode ? `${a.gen.toFixed(1)} PT` : `${a.gen.toFixed(1)}G`)}</span>
                  </div>
                  ${isConquest ? `<div class="mp-ac-item-sub">${escHtml(a.baseEff)}</div>` : ''}
                </div>`;
              }).join('')}
            </div>

            <div class="mp-card-title" style="margin-top:6px;">전술 무전 / 로비 채팅</div>
            <div class="mp-chat" id="mp-chat-box">
              ${MP_STATE.chatLog.map((c) => `<div><b style="color:${c.team === 'BLUE' ? '#4da6ff' : c.team === 'RED' ? '#ff5c6c' : '#7dff8a'}">[${escHtml(c.callsign)}]</b> ${escHtml(c.text)}</div>`).join('') || '<div class="mp-sub">메시지를 입력해 팀원과 작전을 조율하세요.</div>'}
            </div>
            <div class="mp-row">
              <input id="mp-chat-in" class="mp-input" style="flex:1;" placeholder="채팅 입력 후 Enter..." maxlength="140" />
              <button class="mp-btn" data-act="sendChat">전송</button>
            </div>
          </div>
        </div>`;
    }

    modal.innerHTML = `
      <div class="mp-hdr">
        <div>
          <div class="mp-title">THE UNSUNG ACE 온라인 멀티플레이</div>
          <div class="mp-sub">공방전 (최대 10v10) · TDM · 티켓전 · FFA · 공중 점령전 · 클라우드 실시간 서버</div>
        </div>
        <div class="mp-row">
          <button class="mp-btn" style="border-color:#ffd24a;color:#ffd24a;background:rgba(255,210,74,0.12);" data-act="openBattlePass">★ 배틀패스 · 외형 (T${typeof bpGetCurrentTier === 'function' ? bpGetCurrentTier() : 0})</button>
          ${MP_STATE.connected ? '<button class="mp-btn" data-act="disconnect">연결 해제</button>' : ''}
          <button class="mp-btn danger" data-act="close">닫기 [ESC]</button>
        </div>
      </div>
      ${MP_STATE.toast ? `<div class="mp-toast ${MP_STATE.toast.isErr ? 'err' : ''}">${escHtml(MP_STATE.toast.text)}</div>` : ''}
      ${bodyHtml}
    `;

    bindOverlayEvents(modal);
  }

  function bindOverlayEvents(modal) {
    modal.querySelectorAll('[data-copy]').forEach((el) => {
      el.addEventListener('click', () => {
        const val = el.getAttribute('data-copy') || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).then(() => showToast(`복사됨: ${val}`, false)).catch(() => {});
        } else {
          showToast(`주소: ${val}`, false);
        }
      });
    });

    modal.querySelectorAll('[data-create-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        MP_STATE._createMode = btn.getAttribute('data-create-mode');
        renderMpOverlay();
      });
    });

    modal.querySelectorAll('[data-join]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.getAttribute('data-join');
        const csEl = document.getElementById('mp-callsign');
        if (csEl && csEl.value.trim()) {
          MP_STATE.callsign = csEl.value.trim();
          try { localStorage.setItem('ua_mp_callsign', MP_STATE.callsign); } catch { /* noop */ }
        }
        const acKey = MP_STATE.selectedAc || (typeof window.getCurrentHangarAcKey === 'function' ? window.getCurrentHangarAcKey() : 'f16');
        const acObj = typeof AIRCRAFT !== 'undefined' && AIRCRAFT[acKey];
        const cos = (typeof bpGetEquipped === 'function') ? bpGetEquipped() : { skinId: 'default', flameId: 'default', titleTag: '' };
        sendWs({
          type: 'room:join',
          roomId: code,
          callsign: MP_STATE.callsign,
          skinId: cos.skinId,
          flameId: cos.flameId,
          titleTag: cos.titleTag,
          aircraft: acKey,
          gen: getAircraftGenSafe(acKey),
          hpMax: (acObj && acObj.hp) || 160,
        });
      });
    });

    modal.querySelectorAll('[data-team]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sendWs({ type: 'room:set_team', team: btn.getAttribute('data-team') });
      });
    });

    modal.querySelectorAll('[data-fuel-pct]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fp = parseInt(btn.getAttribute('data-fuel-pct') || '100', 10);
        if (typeof setSelectedFuelPct === 'function') setSelectedFuelPct(fp);
        renderMpOverlay();
      });
    });

    modal.querySelectorAll('[data-awacs-nominate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sendWs({ type: 'awacs:nominate' });
      });
    });

    modal.querySelectorAll('[data-awacs-vote]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.getAttribute('data-awacs-vote');
        sendWs({ type: 'awacs:vote', candidateId: cid });
      });
    });

    modal.querySelectorAll('[data-awacs-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const awType = btn.getAttribute('data-awacs-type');
        MP_STATE.awacsType = awType;
        sendWs({ type: 'awacs:select_type', awacsType: awType });
      });
    });

    modal.querySelectorAll('[data-ac]').forEach((item) => {
      item.addEventListener('click', () => {
        if (MP_STATE.isAwacs && MP_STATE.room && MP_STATE.room.rules && MP_STATE.room.rules.mode === 'CAPITAL_CONQUEST') {
          showToast('📡 AWACS 지휘관으로 선출되어 일반 전투기를 선택할 수 없습니다 (AWACS 고정).', true);
          return;
        }
        const key = item.getAttribute('data-ac');
        if (!isMpAircraftUnlocked(key)) {
          showToast('🔒 싱글(테크트리/보스/배틀패스)에서 먼저 해금한 기체만 멀티플레이에서 사용할 수 있습니다.', true);
          return;
        }
        MP_STATE.selectedAc = key;
        const acObj = typeof AIRCRAFT !== 'undefined' && AIRCRAFT[key];
        sendWs({
          type: 'room:set_loadout',
          aircraft: key,
          gen: getAircraftGenSafe(key),
          hpMax: (acObj && acObj.hp) || 160,
        });
      });
    });

    const acSearch = document.getElementById('mp-ac-search');
    if (acSearch) {
      acSearch.addEventListener('input', () => {
        MP_STATE.acSearch = acSearch.value;
        renderMpOverlay();
        const nextIn = document.getElementById('mp-ac-search');
        if (nextIn) { nextIn.focus(); nextIn.setSelectionRange(nextIn.value.length, nextIn.value.length); }
      });
    }

    const pushRules = () => {
      const mEl = document.getElementById('mp-rule-mode');
      const maxEl = document.getElementById('mp-rule-max');
      const bHpEl = document.getElementById('mp-rule-basehp');
      const kEl = document.getElementById('mp-rule-kills');
      const tEl = document.getElementById('mp-rule-tickets');
      const dEl = document.getElementById('mp-rule-dist');
      const terEl = document.getElementById('mp-rule-terrain');
      const botEl = document.getElementById('mp-rule-bot');
      const noFireEl = document.getElementById('mp-rule-nofire');
      const genLimEl = document.getElementById('mp-rule-genlimit');
      const preLimEl = document.getElementById('mp-rule-presetlimit');
      sendWs({
        type: 'room:update_rules',
        mode: mEl ? mEl.value : undefined,
        maxPlayers: maxEl ? Number(maxEl.value) : undefined,
        baseMaxHp: bHpEl ? Number(bHpEl.value) : undefined,
        targetKills: kEl ? Number(kEl.value) : undefined,
        startTickets: tEl ? Number(tEl.value) : undefined,
        startDistKm: dEl ? Number(dEl.value) : undefined,
        terrain: terEl ? terEl.value : undefined,
        botFill: botEl ? !!botEl.checked : undefined,
        testNoEnemyFire: noFireEl ? !!noFireEl.checked : undefined,
        genLimit: genLimEl ? genLimEl.value : undefined,
        presetLimit: preLimEl ? preLimEl.value : undefined,
      });
    };
    ['mp-rule-mode', 'mp-rule-max', 'mp-rule-basehp', 'mp-rule-kills', 'mp-rule-tickets', 'mp-rule-dist', 'mp-rule-terrain', 'mp-rule-bot', 'mp-rule-nofire', 'mp-rule-genlimit', 'mp-rule-presetlimit'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', pushRules);
    });

    const chatIn = document.getElementById('mp-chat-in');
    if (chatIn) {
      chatIn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && chatIn.value.trim()) {
          sendWs({ type: 'chat:send', text: chatIn.value.trim() });
          chatIn.value = '';
        }
      });
    }

    modal.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const act = btn.getAttribute('data-act');
        if (act === 'close') {
          MP_STATE.open = false;
          renderMpOverlay();
        } else if (act === 'disconnect') {
          disconnectWs(true);
        } else if (act === 'useDefaultUrl') {
          MP_STATE.wsUrl = defaultWsUrl();
          connectWs(MP_STATE.wsUrl, false);
        } else if (act === 'connect') {
          const csEl = document.getElementById('mp-callsign');
          if (csEl && csEl.value.trim()) {
            MP_STATE.callsign = csEl.value.trim();
            try { localStorage.setItem('ua_mp_callsign', MP_STATE.callsign); } catch { /* noop */ }
          }
          const urlEl = document.getElementById('mp-ws-url');
          connectWs(urlEl ? urlEl.value : MP_STATE.wsUrl, false);
        } else if (act === 'toggleLanHost') {
          const bridge = getDesktopBridge();
          if (!bridge) return;
          if (MP_STATE.hostingLan) {
            await bridge.mpHostStop();
            MP_STATE.hostingLan = false;
            disconnectWs(true);
            showToast('LAN/VPN 호스트 서버를 중지했습니다.', false);
          } else {
            const res = await bridge.mpHostStart(41740);
            if (res && res.ok) {
              MP_STATE.hostingLan = true;
              MP_STATE.hostPort = res.port || 41740;
              MP_STATE.localIps = res.localIps || [];
              MP_STATE.wsUrl = `ws://127.0.0.1:${MP_STATE.hostPort}/ws/mp`;
              connectWs(MP_STATE.wsUrl, false);
              showToast(`LAN/VPN 호스트 서버 열림 (포트 ${MP_STATE.hostPort})`, false);
            } else {
              showToast((res && res.error) || 'LAN 호스트 서버 시작 실패', true);
            }
          }
        } else if (act === 'createRoom') {
          const csEl = document.getElementById('mp-callsign');
          if (csEl && csEl.value.trim()) {
            MP_STATE.callsign = csEl.value.trim();
            try { localStorage.setItem('ua_mp_callsign', MP_STATE.callsign); } catch { /* noop */ }
          }
          const acKey = MP_STATE.selectedAc || (typeof window.getCurrentHangarAcKey === 'function' ? window.getCurrentHangarAcKey() : 'f16');
          const acObj = typeof AIRCRAFT !== 'undefined' && AIRCRAFT[acKey];
          const cos = (typeof bpGetEquipped === 'function') ? bpGetEquipped() : { skinId: 'default', flameId: 'default', titleTag: '' };
          sendWs({
            type: 'room:create',
            callsign: MP_STATE.callsign,
            skinId: cos.skinId,
            flameId: cos.flameId,
            titleTag: cos.titleTag,
            mode: MP_STATE._createMode || 'TDM',
            aircraft: acKey,
            gen: getAircraftGenSafe(acKey),
            hpMax: (acObj && acObj.hp) || 160,
          });
        } else if (act === 'joinCode') {
          const codeEl = document.getElementById('mp-join-code');
          const code = codeEl ? codeEl.value.trim().toUpperCase() : '';
          if (!code) { showToast('4자리 방 코드를 입력하세요.', true); return; }
          const csEl = document.getElementById('mp-callsign');
          if (csEl && csEl.value.trim()) MP_STATE.callsign = csEl.value.trim();
          const acKey = MP_STATE.selectedAc || (typeof window.getCurrentHangarAcKey === 'function' ? window.getCurrentHangarAcKey() : 'f16');
          const acObj = typeof AIRCRAFT !== 'undefined' && AIRCRAFT[acKey];
          const cos = (typeof bpGetEquipped === 'function') ? bpGetEquipped() : { skinId: 'default', flameId: 'default', titleTag: '' };
          sendWs({
            type: 'room:join',
            roomId: code,
            callsign: MP_STATE.callsign,
            skinId: cos.skinId,
            flameId: cos.flameId,
            titleTag: cos.titleTag,
            aircraft: acKey,
            gen: getAircraftGenSafe(acKey),
            hpMax: (acObj && acObj.hp) || 160,
          });
        } else if (act === 'refreshRooms') {
          sendWs({ type: 'room:list' });
        } else if (act === 'toggleReady') {
          const meNow = MP_STATE.room && MP_STATE.room.players.find((p) => p.id === MP_STATE.peerId);
          sendWs({ type: 'room:ready', ready: !(meNow && meNow.ready) });
        } else if (act === 'launch') {
          sendWs({ type: 'room:launch' });
        } else if (act === 'skipStrategy') {
          sendWs({ type: 'room:skip_strategy' });
        } else if (act === 'leaveRoom') {
          sendWs({ type: 'room:leave' });
          MP_STATE.room = null;
          MP_STATE.matchResult = null;
          renderMpOverlay();
        } else if (act === 'returnLobby') {
          MP_STATE.matchResult = null;
          sendWs({ type: 'room:return_lobby' });
        } else if (act === 'syncHangarAc') {
          if (typeof window.getCurrentHangarAcKey === 'function') {
            const hk = window.getCurrentHangarAcKey();
            if (!isMpAircraftUnlocked(hk)) {
              showToast('🔒 현재 격납고 기체는 싱글에서 미해금 상태라 멀티에 적용할 수 없습니다.', true);
              return;
            }
            MP_STATE.selectedAc = hk;
            const acObj = typeof AIRCRAFT !== 'undefined' && AIRCRAFT[hk];
            sendWs({
              type: 'room:set_loadout',
              aircraft: hk,
              gen: getAircraftGenSafe(hk),
              hpMax: (acObj && acObj.hp) || 160,
            });
            showToast(`격납고 기체 적용: ${(acObj && acObj.name) || hk}`, false);
          }
        } else if (act === 'openBattlePass') {
          if (typeof window.openBattlePassModal === 'function') window.openBattlePassModal();
        } else if (act === 'replayMvpCutscene') {
          if (MP_STATE.matchResult) {
            MP_STATE.open = false;
            renderMpOverlay();
            startMvpCutscene(MP_STATE.matchResult);
          }
        } else if (act === 'sendChat') {
          const cIn = document.getElementById('mp-chat-in');
          if (cIn && cIn.value.trim()) {
            sendWs({ type: 'chat:send', text: cIn.value.trim() });
            cIn.value = '';
          }
        }
      });
    });

    // 병과별 MVP 실기 시그니처 기동 캔버스 애니메이션 (4.5초마다 병과별 MVP 순환)
    const mvpCanvas = document.getElementById('mp-mvp-canvas');
    if (MP_STATE._mvpRaf) { cancelAnimationFrame(MP_STATE._mvpRaf); MP_STATE._mvpRaf = null; }
    if (mvpCanvas && Array.isArray(MP_STATE._classMvps) && MP_STATE._classMvps.length) {
      const mCtx = mvpCanvas.getContext('2d');
      const mvps = MP_STATE._classMvps;
      const startMs = performance.now();
      const drawMvpFrame = (nowMs) => {
        if (!document.body.contains(mvpCanvas) || !MP_STATE.open || !MP_STATE.matchResult) {
          MP_STATE._mvpRaf = null;
          return;
        }
        const elapsed = (nowMs - startMs) / 1000;
        const idx = Math.floor(elapsed / 4.5) % mvps.length;
        const t = (elapsed % 4.5) / 4.5; // 0..1
        const cur = mvps[idx];
        const Wc = mvpCanvas.width, Hc = mvpCanvas.height;
        mCtx.clearRect(0, 0, Wc, Hc);
        // Subtle horizon & tactical grid
        mCtx.strokeStyle = 'rgba(85,216,255,0.12)';
        mCtx.lineWidth = 1;
        for (let y = 34; y < Hc; y += 34) { mCtx.beginPath(); mCtx.moveTo(0, y); mCtx.lineTo(Wc, y); mCtx.stroke(); }
        for (let x = 52; x < Wc; x += 52) { mCtx.beginPath(); mCtx.moveTo(x, 0); mCtx.lineTo(x, Hc); mCtx.stroke(); }

        const kind = cur.maneuver.kind;
        const samplePt = (u) => {
          const px = 45 + u * (Wc - 90);
          let py = Hc * 0.56, ang = 0;
          if (kind === 'PSM') {
            // Pugachev Cobra / Kulbit high-AoA pitch loop
            const loop = u > 0.32 && u < 0.72 ? Math.sin(((u - 0.32) / 0.40) * Math.PI) : 0;
            py = Hc * 0.62 - loop * 58 - u * 18;
            ang = u > 0.32 && u < 0.68 ? -((u - 0.32) / 0.36) * Math.PI * 1.15 : -0.06;
          } else if (kind === 'VIFF') {
            // Harrier VIFF hover stop & nose-up pivot
            const hover = Math.sin(u * Math.PI);
            py = Hc * 0.64 - hover * 42;
            ang = -hover * 0.72;
          } else if (kind === 'STRIKE') {
            // Low-altitude pass then sharp break-away climb
            py = u < 0.55 ? (Hc * 0.74 - u * 8) : (Hc * 0.70 - Math.pow((u - 0.55) / 0.45, 1.5) * 90);
            ang = u < 0.55 ? -0.04 : -0.68 * ((u - 0.55) / 0.45);
          } else {
            // Victory high-G barrel roll & zoom climb
            py = Hc * 0.62 - Math.sin(u * Math.PI * 2.5) * 26 - u * 30;
            ang = -0.18 - Math.cos(u * Math.PI * 2.5) * 0.32;
          }
          return { x: px, y: py, ang };
        };

        // Draw ribbon trail
        mCtx.save();
        mCtx.strokeStyle = cur.col || '#55d8ff';
        mCtx.lineWidth = 2.4;
        mCtx.beginPath();
        for (let s = 0; s <= 40; s++) {
          const u = (s / 40) * t;
          const pt = samplePt(u);
          if (s === 0) mCtx.moveTo(pt.x, pt.y); else mCtx.lineTo(pt.x, pt.y);
        }
        mCtx.stroke();
        // Flare salvo particles for STRIKE / PSM
        if (kind === 'STRIKE' || kind === 'PSM') {
          for (let f = 1; f <= 6; f++) {
            const fu = Math.max(0, t - f * 0.065);
            if (fu <= 0.05) continue;
            const fp = samplePt(fu);
            const drop = f * 7.5;
            mCtx.fillStyle = `rgba(255,214,88,${Math.max(0.15, 1 - f * 0.14).toFixed(2)})`;
            mCtx.beginPath(); mCtx.arc(fp.x - f * 3, fp.y + drop, 2.6, 0, Math.PI * 2); mCtx.fill();
          }
        }
        // Draw MVP aircraft vector silhouette
        if (kind === 'AWACS_ESCORT') {
          // [1막] 5기 전체 편대 비행 + 중앙 승리 지휘관기(AWACS) 채프/플레어 대량 사출
          const cx = 110 + t * (Wc - 190);
          const cy = Hc * 0.50 + Math.sin(elapsed * 2.0) * 5;
          const escSlots = [
            { dx: -48, dy: -34 }, { dx: -48, dy: 34 },
            { dx: -94, dy: -54 }, { dx: -94, dy: 54 },
          ];
          const lineup = Array.isArray(cur.escorts) ? cur.escorts : [];
          // 대량 채프 & 플레어 다중 아크 사출
          for (let i = 0; i < 34; i++) {
            const age = ((elapsed * 2.6 + i * 0.11) % 1.55);
            const side = (i % 2 === 0) ? -1 : 1;
            const isFlare = (i % 3 !== 0);
            const fx = cx - 20 - age * 86;
            const fy = cy + side * (10 + age * 28 + Math.sin(i * 1.9) * 8) + age * age * 14;
            const alpha = Math.max(0, 1 - age / 1.55);
            if (isFlare) {
              mCtx.fillStyle = `rgba(255, ${190 + (i % 50)}, 70, ${alpha.toFixed(2)})`;
              mCtx.beginPath(); mCtx.arc(fx, fy, 2.4 + (1 - alpha) * 2.2, 0, Math.PI * 2); mCtx.fill();
              mCtx.fillStyle = `rgba(255, 245, 210, ${(alpha * 0.6).toFixed(2)})`;
              mCtx.beginPath(); mCtx.arc(fx - 4, fy - 1, 1.6, 0, Math.PI * 2); mCtx.fill();
            } else {
              mCtx.fillStyle = `rgba(175, 240, 255, ${(alpha * 0.88).toFixed(2)})`;
              mCtx.fillRect(fx - 2.5, fy - 1, 5, 2);
            }
          }
          // 4대 병과 MVP 호위기 편대
          for (let ei = 0; ei < 4; ei++) {
            const ef = escSlots[ei];
            const escMvp = lineup[ei] || null;
            const colE = (escMvp && escMvp.col) || '#38f2ff';
            const ex = cx + ef.dx, ey = cy + ef.dy + Math.sin(elapsed * 3.0 + ef.dy) * 2.0;
            mCtx.strokeStyle = 'rgba(120, 225, 255, 0.25)'; mCtx.lineWidth = 1.2;
            mCtx.beginPath(); mCtx.moveTo(ex - 52, ey); mCtx.lineTo(ex - 8, ey); mCtx.stroke();
            mCtx.save(); mCtx.translate(ex, ey);
            mCtx.fillStyle = '#dff6ff'; mCtx.strokeStyle = colE; mCtx.lineWidth = 1.3;
            mCtx.beginPath();
            mCtx.moveTo(12, 0); mCtx.lineTo(-5, -9); mCtx.lineTo(-9, -7); mCtx.lineTo(-5, 0); mCtx.lineTo(-9, 7); mCtx.lineTo(-5, 9); mCtx.closePath();
            mCtx.fill(); mCtx.stroke();
            if (escMvp) { mCtx.fillStyle = colE; mCtx.font = 'bold 8.5px monospace'; mCtx.fillText(escMvp.player.callsign, -18, ef.dy < 0 ? -12 : 18); }
            mCtx.restore();
          }
          // 중앙 AWACS + 회전 레이돔
          mCtx.save(); mCtx.translate(cx, cy);
          mCtx.fillStyle = '#e8f6ff'; mCtx.strokeStyle = '#38f2ff'; mCtx.lineWidth = 1.6;
          mCtx.beginPath();
          mCtx.moveTo(28, 0); mCtx.lineTo(8, -5); mCtx.lineTo(-4, -24); mCtx.lineTo(-12, -22); mCtx.lineTo(-6, -5);
          mCtx.lineTo(-22, -4); mCtx.lineTo(-27, -12); mCtx.lineTo(-30, -10); mCtx.lineTo(-26, 0);
          mCtx.lineTo(-30, 10); mCtx.lineTo(-27, 12); mCtx.lineTo(-22, 4); mCtx.lineTo(-6, 5);
          mCtx.lineTo(-12, 22); mCtx.lineTo(-4, 24); mCtx.lineTo(8, 5); mCtx.closePath();
          mCtx.fill(); mCtx.stroke();
          mCtx.fillStyle = '#1b354a'; mCtx.strokeStyle = '#ffeb3b'; mCtx.lineWidth = 1.5;
          mCtx.beginPath(); mCtx.arc(-8, 0, 8.5, 0, Math.PI * 2); mCtx.fill(); mCtx.stroke();
          const rAng = elapsed * 4.8;
          mCtx.strokeStyle = '#54f0a0'; mCtx.lineWidth = 2;
          mCtx.beginPath(); mCtx.moveTo(-8 - Math.cos(rAng) * 7, -Math.sin(rAng) * 7); mCtx.lineTo(-8 + Math.cos(rAng) * 7, Math.sin(rAng) * 7); mCtx.stroke();
          mCtx.restore();
          mCtx.restore();
        } else if (kind === 'FIGHTER_EXTREME_BVR') {
          // [2막] 공중우세 MVP: 최극단 기동(코브라/쿨비트/VIFF/하이-G) -> 중/장거리 미사일 발사 -> 적기 격추!
          const fx = 65 + Math.min(t, 0.52) * 260 + Math.max(0, t - 0.52) * 120;
          const isPsm = cur.realManeuverKind === 'PSM' || cur.realManeuverKind === 'VIFF';
          const manU = clamp(t / 0.48, 0, 1);
          const fy = Hc * 0.56 - Math.sin(manU * Math.PI) * (isPsm ? 42 : 34);
          const fAng = isPsm ? (-Math.sin(manU * Math.PI) * 1.65) : (manU < 1 ? manU * Math.PI * 2 : 0);
          // 기동 증기 궤적
          mCtx.strokeStyle = 'rgba(56,232,255,0.45)'; mCtx.lineWidth = 2;
          mCtx.beginPath(); mCtx.moveTo(35, Hc * 0.56); mCtx.quadraticCurveTo(fx - 30, fy - 24, fx, fy); mCtx.stroke();
          // 공중우세기 실루엣
          mCtx.save(); mCtx.translate(fx, fy); mCtx.rotate(fAng);
          mCtx.fillStyle = '#ff9e44'; mCtx.beginPath(); mCtx.moveTo(-12, -3); mCtx.lineTo(-24, 0); mCtx.lineTo(-12, 3); mCtx.closePath(); mCtx.fill();
          mCtx.fillStyle = '#e8f7ff'; mCtx.strokeStyle = '#38e8ff'; mCtx.lineWidth = 1.5;
          mCtx.beginPath(); mCtx.moveTo(18, 0); mCtx.lineTo(-7, -13); mCtx.lineTo(-12, -10); mCtx.lineTo(-8, 0); mCtx.lineTo(-12, 10); mCtx.lineTo(-7, 13); mCtx.closePath();
          mCtx.fill(); mCtx.stroke(); mCtx.restore();
          // 우측 표적 적기 & BVR 미사일 발사 -> 격추 폭발!
          const ex = Wc - 85 + t * 28, ey = Hc * 0.42;
          if (t < 0.78) {
            mCtx.save(); mCtx.translate(ex, ey);
            mCtx.fillStyle = '#ff6b6b'; mCtx.strokeStyle = '#ff2a3a'; mCtx.lineWidth = 1.3;
            mCtx.beginPath(); mCtx.moveTo(13, 0); mCtx.lineTo(-6, -9); mCtx.lineTo(-9, 0); mCtx.lineTo(-6, 9); mCtx.closePath(); mCtx.fill(); mCtx.stroke();
            mCtx.restore();
          }
          if (t >= 0.45 && t < 0.78) {
            const mu = (t - 0.45) / 0.33;
            const mx = fx + (ex - fx) * mu, my = fy + (ey - fy) * mu - Math.sin(mu * Math.PI) * 18;
            mCtx.strokeStyle = 'rgba(255,245,200,0.85)'; mCtx.lineWidth = 2.2;
            mCtx.beginPath(); mCtx.moveTo(fx, fy); mCtx.lineTo(mx, my); mCtx.stroke();
            mCtx.fillStyle = '#ffea55'; mCtx.beginPath(); mCtx.arc(mx, my, 3.5, 0, Math.PI * 2); mCtx.fill();
          } else if (t >= 0.78) {
            const bu = (t - 0.78) / 0.22;
            mCtx.fillStyle = `rgba(255, 145, 45, ${(1 - bu * 0.85).toFixed(2)})`;
            mCtx.beginPath(); mCtx.arc(ex, ey, 10 + bu * 34, 0, Math.PI * 2); mCtx.fill();
            mCtx.fillStyle = '#fff5b0'; mCtx.font = 'bold 11px monospace'; mCtx.fillText('★ SPLASH ONE!', ex - 44, ey - 18);
          }
          mCtx.restore();
        } else if (kind === 'MULTI_STANDOFF_AGM') {
          // [3막] 멀티롤 MVP: 하부 장거리 공대지 미사일 발사 -> 저공 순항 -> 적 방공/기지 타격!
          const fx = 60 + t * 230, fy = Hc * 0.32;
          mCtx.save(); mCtx.translate(fx, fy);
          mCtx.fillStyle = '#ff9e44'; mCtx.beginPath(); mCtx.moveTo(-12, -2.5); mCtx.lineTo(-22, 0); mCtx.lineTo(-12, 2.5); mCtx.closePath(); mCtx.fill();
          mCtx.fillStyle = '#f0e8ff'; mCtx.strokeStyle = '#a78bfa'; mCtx.lineWidth = 1.5;
          mCtx.beginPath(); mCtx.moveTo(18, 0); mCtx.lineTo(-7, -12); mCtx.lineTo(-12, -9); mCtx.lineTo(-8, 0); mCtx.lineTo(-12, 9); mCtx.lineTo(-7, 12); mCtx.closePath();
          mCtx.fill(); mCtx.stroke(); mCtx.restore();
          // 지면 & 원거리 적 레이더/방공 표적
          const tx = Wc - 72, ty = Hc - 26;
          mCtx.strokeStyle = 'rgba(130,190,160,0.35)'; mCtx.beginPath(); mCtx.moveTo(0, Hc - 22); mCtx.lineTo(Wc, Hc - 22); mCtx.stroke();
          mCtx.fillStyle = '#c44'; mCtx.fillRect(tx - 16, ty - 14, 32, 14);
          if (t >= 0.22 && t < 0.78) {
            const mu = (t - 0.22) / 0.56;
            const launchX = 60 + 0.22 * 230;
            const mx = launchX + (tx - launchX) * mu;
            const my = (mu < 0.25) ? (fy + 8 + (mu / 0.25) * 44) : (fy + 52 + ((mu - 0.25) / 0.75) * (ty - (fy + 52)));
            mCtx.strokeStyle = 'rgba(210,180,255,0.85)'; mCtx.lineWidth = 2;
            mCtx.beginPath(); mCtx.moveTo(mx - 28, my - 4); mCtx.lineTo(mx, my); mCtx.stroke();
            mCtx.fillStyle = '#ffd24a'; mCtx.fillRect(mx - 4, my - 2, 8, 4);
          } else if (t >= 0.78) {
            const bu = (t - 0.78) / 0.22;
            mCtx.fillStyle = `rgba(255, 120, 45, ${(1 - bu * 0.8).toFixed(2)})`;
            mCtx.beginPath(); mCtx.arc(tx, ty - 8, 12 + bu * 36, 0, Math.PI * 2); mCtx.fill();
            mCtx.fillStyle = '#ffd858'; mCtx.font = 'bold 11px monospace'; mCtx.fillText('⚡ DIRECT HIT!', tx - 48, ty - 34);
          }
          mCtx.restore();
        } else if (kind === 'ATTACK_HQ_BOMBING') {
          // [4막] 공격·폭격 MVP: 초저공 침투 -> 적 지휘부(HQ) 직접 폭격 4연발 -> 고각 풀업 이탈!
          const hqx = Wc * 0.64, hqy = Hc - 24;
          mCtx.strokeStyle = 'rgba(150,180,140,0.4)'; mCtx.beginPath(); mCtx.moveTo(0, hqy); mCtx.lineTo(Wc, hqy); mCtx.stroke();
          // 적 지휘부(HQ) 건물
          mCtx.fillStyle = t >= 0.62 ? '#422' : '#733'; mCtx.strokeStyle = '#ff6b6b'; mCtx.lineWidth = 1.2;
          mCtx.fillRect(hqx - 24, hqy - 24, 48, 24); mCtx.strokeRect(hqx - 24, hqy - 24, 48, 24);
          // 공격기 초저공 통과 -> 0.55 이후 급상승 풀업
          const fx = 42 + t * (Wc - 85);
          const pullU = Math.max(0, (t - 0.56) / 0.44);
          const fy = (hqy - 46) - pullU * pullU * 90;
          const fAng = -pullU * 0.65;
          mCtx.save(); mCtx.translate(fx, fy); mCtx.rotate(fAng);
          mCtx.fillStyle = '#ff9e44'; mCtx.beginPath(); mCtx.moveTo(-12, -2.5); mCtx.lineTo(-22, 0); mCtx.lineTo(-12, 2.5); mCtx.closePath(); mCtx.fill();
          mCtx.fillStyle = '#fff0d8'; mCtx.strokeStyle = '#f59e0b'; mCtx.lineWidth = 1.5;
          mCtx.beginPath(); mCtx.moveTo(18, 0); mCtx.lineTo(-6, -13); mCtx.lineTo(-12, -11); mCtx.lineTo(-8, 0); mCtx.lineTo(-12, 11); mCtx.lineTo(-6, 13); mCtx.closePath();
          mCtx.fill(); mCtx.stroke(); mCtx.restore();
          // 4연발 폭탄 투하 -> 지휘부 연쇄 폭발!
          for (let bi = 0; bi < 4; bi++) {
            const dropT = 0.42 + bi * 0.045;
            if (t >= dropT && t < dropT + 0.16) {
              const bu = (t - dropT) / 0.16;
              const bx = (42 + dropT * (Wc - 85)) + bu * 36;
              const by = (hqy - 44) + bu * bu * 44;
              mCtx.fillStyle = '#ffd24a'; mCtx.beginPath(); mCtx.arc(bx, by, 2.8, 0, Math.PI * 2); mCtx.fill();
            } else if (t >= dropT + 0.16) {
              const exU = clamp((t - (dropT + 0.16)) / 0.35, 0, 1);
              const bx = hqx - 18 + bi * 12;
              mCtx.fillStyle = `rgba(255, ${130 + bi * 20}, 35, ${(1 - exU * 0.85).toFixed(2)})`;
              mCtx.beginPath(); mCtx.arc(bx, hqy - 12 - exU * 14, 10 + exU * 26, 0, Math.PI * 2); mCtx.fill();
            }
          }
          if (t >= 0.64) { mCtx.fillStyle = '#ffeb3b'; mCtx.font = 'bold 11px monospace'; mCtx.fillText('💥 HQ DESTROYED!', hqx - 46, hqy - 44); }
          mCtx.restore();
        } else if (kind === 'SPECIAL_AWACS_GUNKILL') {
          // [5막] 요격·특수 MVP: 초고속 급상승(+35°) -> 적 AWACS 기총 소사 -> 공중 폭발 격추!
          const ax = Wc * 0.68 + t * 40, ay = Hc * 0.34;
          const fx = 55 + t * (Wc * 0.62);
          const fy = Hc - 22 - t * (Hc - 52);
          const fAng = -0.56;
          // 적 AWACS 본체 (우측 상공)
          if (t < 0.78) {
            mCtx.save(); mCtx.translate(ax, ay);
            mCtx.fillStyle = '#a8b8c8'; mCtx.strokeStyle = '#ff5c6c'; mCtx.lineWidth = 1.5;
            mCtx.beginPath();
            mCtx.moveTo(24, 0); mCtx.lineTo(6, -5); mCtx.lineTo(-4, -20); mCtx.lineTo(-10, -18); mCtx.lineTo(-6, -4);
            mCtx.lineTo(-22, -4); mCtx.lineTo(-25, 0); mCtx.lineTo(-22, 4); mCtx.lineTo(-6, 4);
            mCtx.lineTo(-10, 18); mCtx.lineTo(-4, 20); mCtx.lineTo(6, 5); mCtx.closePath();
            mCtx.fill(); mCtx.stroke();
            mCtx.fillStyle = '#3a2028'; mCtx.strokeStyle = '#ff5c6c'; mCtx.beginPath(); mCtx.arc(-6, 0, 7, 0, Math.PI * 2); mCtx.fill(); mCtx.stroke();
            mCtx.restore();
          }
          // 고속 급상승 요격/특수기
          mCtx.save(); mCtx.translate(fx, fy); mCtx.rotate(fAng);
          mCtx.fillStyle = '#ff70d8'; mCtx.beginPath(); mCtx.moveTo(-12, -3); mCtx.lineTo(-28, 0); mCtx.lineTo(-12, 3); mCtx.closePath(); mCtx.fill();
          mCtx.fillStyle = '#ffe8fa'; mCtx.strokeStyle = '#ff70d8'; mCtx.lineWidth = 1.5;
          mCtx.beginPath(); mCtx.moveTo(19, 0); mCtx.lineTo(-7, -11); mCtx.lineTo(-13, -9); mCtx.lineTo(-9, 0); mCtx.lineTo(-13, 9); mCtx.lineTo(-7, 11); mCtx.closePath();
          mCtx.fill(); mCtx.stroke(); mCtx.restore();
          // 기총 예광탄 연사 스트림 -> 적 AWACS 폭파!
          if (t >= 0.34 && t < 0.78) {
            for (let gi = 0; gi < 9; gi++) {
              const gu = ((t * 5.5 + gi * 0.12) % 1);
              const gx = fx + (ax - fx) * gu, gy = fy + (ay - fy) * gu;
              mCtx.strokeStyle = '#ffeb55'; mCtx.lineWidth = 2;
              mCtx.beginPath(); mCtx.moveTo(gx - 8, gy + 5); mCtx.lineTo(gx + 4, gy - 2); mCtx.stroke();
            }
          } else if (t >= 0.78) {
            const bu = (t - 0.78) / 0.22;
            mCtx.fillStyle = `rgba(255, 110, 45, ${(1 - bu * 0.8).toFixed(2)})`;
            mCtx.beginPath(); mCtx.arc(ax, ay, 14 + bu * 42, 0, Math.PI * 2); mCtx.fill();
            mCtx.fillStyle = '#ffeb3b'; mCtx.font = 'bold 11px monospace'; mCtx.fillText('★ ENEMY AWACS DOWN!', ax - 64, ay - 22);
          }
          mCtx.restore();
        } else {
        const curPt = samplePt(t);
        mCtx.translate(curPt.x, curPt.y);
        mCtx.rotate(curPt.ang);
        // Afterburner flame
        mCtx.fillStyle = '#ff9e44';
        mCtx.beginPath(); mCtx.moveTo(-14, -3); mCtx.lineTo(-27 - Math.sin(elapsed * 40) * 5, 0); mCtx.lineTo(-14, 3); mCtx.closePath(); mCtx.fill();
        // Swept jet silhouette
        mCtx.fillStyle = '#e8f7ff';
        mCtx.strokeStyle = cur.col || '#55d8ff';
        mCtx.lineWidth = 1.4;
        mCtx.beginPath();
        mCtx.moveTo(20, 0);
        mCtx.lineTo(3, -5);
        mCtx.lineTo(-8, -14);
        mCtx.lineTo(-13, -12);
        mCtx.lineTo(-9, -4);
        mCtx.lineTo(-16, -6);
        mCtx.lineTo(-16, 6);
        mCtx.lineTo(-9, 4);
        mCtx.lineTo(-13, 12);
        mCtx.lineTo(-8, 14);
        mCtx.lineTo(3, 5);
        mCtx.closePath();
        mCtx.fill(); mCtx.stroke();
        mCtx.restore();
        }

        // Overlay caption
        mCtx.fillStyle = cur.col || '#55d8ff';
        mCtx.font = 'bold 12px monospace';
        mCtx.fillText(`${cur.title}: ${cur.player.callsign} (${cur.player.aircraft.toUpperCase()})`, 12, 20);
        mCtx.fillStyle = '#ffd858';
        mCtx.font = '11px monospace';
        mCtx.fillText(`✈ ${cur.maneuver.name} — ${cur.maneuver.desc}`, 12, Hc - 10);

        MP_STATE._mvpRaf = requestAnimationFrame(drawMvpFrame);
      };
      MP_STATE._mvpRaf = requestAnimationFrame(drawMvpFrame);
    }
  }

  window.openMultiplayerModal = function () {
    if (typeof window.getCurrentHangarAcKey === 'function') {
      const hk = window.getCurrentHangarAcKey();
      if (hk && isMpAircraftUnlocked(hk)) MP_STATE.selectedAc = hk;
    }
    if (!isMpAircraftUnlocked(MP_STATE.selectedAc)) {
      MP_STATE.selectedAc = getFallbackUnlockedAc();
    }
    const isDesktop = !!getDesktopBridge();
    if (isDesktop && /127\.0\.0\.1:41739/.test(MP_STATE.wsUrl || '')) {
      MP_STATE.wsUrl = `ws://127.0.0.1:${MP_STATE.hostPort || 41740}/ws/mp`;
    }
    MP_STATE.open = true;
    renderMpOverlay();
    refreshNetworkInfo().then(() => {
      if (!MP_STATE.open || MP_STATE.connected || MP_STATE.connecting) return;
      if (isDesktop) {
        if (MP_STATE.hostingLan) {
          MP_STATE.wsUrl = `ws://127.0.0.1:${MP_STATE.hostPort || 41740}/ws/mp`;
          connectWs(MP_STATE.wsUrl, false);
        }
      } else {
        connectWs(MP_STATE.wsUrl, false);
      }
    });
  };

  window.closeMultiplayerModal = function () {
    MP_STATE.open = false;
    renderMpOverlay();
  };

  window.isMultiplayerModalOpen = function () {
    return !!(MP_STATE.open || MP_STATE.respawnOpen);
  };

  window.syncMpCosmetics = function () {
    if (!MP_STATE.connected || !MP_STATE.room || typeof bpGetEquipped !== 'function') return;
    const cos = bpGetEquipped();
    sendWs({
      type: 'room:set_loadout',
      skinId: cos.skinId,
      flameId: cos.flameId,
      titleTag: cos.titleTag,
    });
  };

  window.addEventListener('keydown', (e) => {
    if (typeof window.isBattlePassModalOpen === 'function' && window.isBattlePassModalOpen()) return;
    if (MP_STATE.open && e.key === 'Escape') {
      MP_STATE.open = false;
      renderMpOverlay();
      e.stopPropagation();
    }
  });

  // Auto-open cloud multiplayer modal if the page was opened via a shareable ?room=XXXXX invite link
  if (MP_STATE.pendingInviteCode && typeof window !== 'undefined') {
    window.addEventListener('load', () => {
      setTimeout(() => {
        if (MP_STATE.pendingInviteCode && !MP_STATE.inMatch) {
          window.openMultiplayerModal();
        }
      }, 350);
    });
  }
})();
