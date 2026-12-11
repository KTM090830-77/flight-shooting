(function () {
  'use strict';

  const MODE_META = {
    TDM:        { name: '팀 데스매치',           short: 'TDM',        desc: 'BLUE vs RED 무제한 리스폰 · 목표 킬 선점 팀 승리', teamMode: true },
    TDM_TICKET: { name: '팀 데스매치 (티켓전)',   short: 'TICKET TDM', desc: 'BLUE vs RED 리스폰마다 티켓 -1 · 티켓 소진 후 전멸 시 패배', teamMode: true },
    FFA:        { name: 'FFA (프리포올 / 1대1)', short: 'FFA / 1v1',  desc: '2~8인 개인 점수전 (전원 적대) · 격추 +100pt · 목표 점수 선점 승리', teamMode: false },
    DOMINATION: { name: '공중 점령전 (A·B·C)',    short: 'DOMINATION', desc: '광역 공중 거점 점령(포인트 지급) · 우세 거점만큼 상대 티켓 감소 · 리스폰 티켓 필요', teamMode: true },
  };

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
    if (typeof getAircraftGenNum === 'function') return getAircraftGenNum(acKey);
    return 4.0;
  }

  function getPlayableAircraftList() {
    if (typeof AIRCRAFT === 'undefined') return [];
    const skip = new Set(['f35c_nuke', 'bm335', 'ac130']);
    return Object.keys(AIRCRAFT)
      .filter((k) => !skip.has(k) && AIRCRAFT[k] && AIRCRAFT[k].name)
      .map((k) => ({
        key: k,
        name: AIRCRAFT[k].name,
        gen: getAircraftGenSafe(k),
        hp: AIRCRAFT[k].hp || 160,
        hasRailgun: !!AIRCRAFT[k].hasRailgun,
      }))
      .sort((a, b) => a.gen - b.gen || a.name.localeCompare(b.name));
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  const MP_STATE = {
    open: false,
    ws: null,
    wsUrl: defaultWsUrl(),
    connected: false,
    connecting: false,
    peerId: null,
    sessionToken: null,
    callsign: (typeof localStorage !== 'undefined' && localStorage.getItem('ua_mp_callsign')) || 'VIPER-1',
    selectedAc: 'f16',
    acSearch: '',
    room: null,
    roomList: [],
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
  };

  function showToast(text, isErr) {
    MP_STATE.toast = { text, isErr: !!isErr, at: Date.now() };
    if (isErr) MP_STATE.errorText = text;
    renderMpOverlay();
    setTimeout(() => {
      if (MP_STATE.toast && Date.now() - MP_STATE.toast.at >= 3600) {
        MP_STATE.toast = null;
        renderMpOverlay();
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
    e.callsign = `${peerData.callsign} [${acObj.name.split(' ')[0]}]`;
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
    const w = newWorld({
      mission: 5,
      air: true,
      aircraft: myAcKey,
      loadout: me.presetIdx || 0,
      customLoadout: me.customLoadout || null,
      seed: startMsg.seed || 12345,
    });

    // Apply requested terrain mode
    if (typeof MISSION3_ACTIVE !== 'undefined') MISSION3_ACTIVE = (rules.terrain === 'FLAT');
    if (typeof MISSION4_ACTIVE !== 'undefined') MISSION4_ACTIVE = (rules.terrain === 'CANYON');
    if (typeof MISSION45_ACTIVE !== 'undefined') MISSION45_ACTIVE = false;

    w.isMultiplayer = true;
    w.mpRoomId = startMsg.roomId;
    w.mpPeerId = MP_STATE.peerId;
    w.mpTeam = me.team;
    w.mpMode = rules.mode || 'TDM';
    w.mpRules = Object.assign({}, rules);
    w.mpMatch = startMsg.match || null;
    w.mpPeers = new Map();
    w.mpKillFeed = [];
    w.mpRespawnT = 0;
    w.mpCanRespawn = true;
    w.mpScoreboardOpen = false;
    w.phase = 'MP_COMBAT';
    w.over = null;
    w.escorts = [];
    w.bombers = [];
    w.wingmen = [];
    w.ground = [];
    w.missiles = [];
    w.bullets = [];

    // Position local player at server-assigned spawn
    const P = w.player;
    P.pos = (me.pos || [0, 3000, 10000]).slice();
    P.f = V.norm(me.fwd || [0, 0, -1]);
    P.r = V.norm(V.cross([0, 1, 0], P.f)) || [1, 0, 0];
    P.u = V.cross(P.f, P.r);
    P.vel = (me.vel || V.mul(P.f, 240)).slice();
    P.hp = me.hp || P.hpMax;
    P.hpMax = me.hpMax || P.hpMax;
    P.thr = 0.78;
    P.alive = true;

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

    // Optional AI Bot Fill for empty team slots
    if (rules.botFill && rules.mode !== 'FFA') {
      const targetPerTeam = Math.max(1, Math.min(4, Math.floor((rules.maxPlayers || 8) / 2)));
      const myTeamCount = spawns.filter((s) => s.team === me.team).length;
      const oppTeamCount = spawns.filter((s) => s.team !== me.team).length;
      const fillEnemies = Math.max(0, targetPerTeam - oppTeamCount);
      for (let i = 0; i < fillEnemies; i++) {
        const sign = me.team === 'BLUE' ? -1 : 1;
        const bPos = [(i - 1.5) * 1100, 3000 + i * 160, sign * ((rules.startDistKm || 24) * 500)];
        const bFwd = [0, 0, -sign];
        const bot = mkEscort('16', bPos, i % 2 ? 1 : -1, bFwd);
        bot.hunt = true;
        bot.callsign = `BOT-${i + 1}`;
        bot.isMpBot = true;
        w.escorts.push(bot);
      }
      if (typeof spawnWingmen === 'function' && targetPerTeam > myTeamCount) {
        spawnWingmen(w, true, targetPerTeam - myTeamCount, myAcKey);
      }
    }

    MP_STATE.inMatch = true;
    MP_STATE.matchResult = null;
    MP_STATE.open = false;
    renderMpOverlay();
    window.enterMultiplayerFlight(w);
    if (typeof call === 'function') {
      const modeName = (MODE_META[w.mpMode] && MODE_META[w.mpMode].name) || w.mpMode;
      call(w, `MULTIPLAYER — ${modeName}`, '#55d8ff');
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
          MP_STATE.inMatch = false;
          MP_STATE.matchResult = null;
          MP_STATE.open = true;
          if (typeof window.exitMultiplayerToHangar === 'function') {
            window.exitMultiplayerToHangar();
          }
        }
        renderMpOverlay();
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
        const now = performance.now();
        for (const p of (msg.peers || [])) {
          if (p.id === MP_STATE.peerId) {
            W.mpRespawnT = p.respawnT || 0;
            W.mpScore = p.score || 0;
            W.mpCapPts = p.capPts || 0;
            W.mpKills = p.kills || 0;
            W.mpDeaths = p.deaths || 0;
            if (W.player && p.alive && typeof p.hp === 'number') {
              W.player.hp = Math.min(W.player.hpMax, p.hp);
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
        }
        break;
      }

      case 'hit:confirmed': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        if (msg.shooterId === MP_STATE.peerId) {
          W.hitSeq = (W.hitSeq || 0) + 1;
          W.hitInfo = { t: W.t, kill: msg.hpLeft <= 0, crit: msg.dmg >= 120 };
        }
        if (msg.victimId === MP_STATE.peerId && W.player && W.player.alive) {
          W.flash = 0.28;
          W.player.hp = Math.max(0, msg.hpLeft);
          if (typeof call === 'function') {
            call(W, `HIT BY ${msg.weapon || 'HOSTILE'} (-${msg.dmg})`, '#ff4444');
          }
        } else if (W.mpPeers && W.mpPeers.has(msg.victimId)) {
          const rec = W.mpPeers.get(msg.victimId);
          if (rec && rec.ent) {
            rec.ent.hp = Math.max(0, msg.hpLeft);
            if (W.fx) W.fx.push({ type: 'boom', pos: rec.ent.pos.slice(), t: 0, big: msg.hpLeft <= 0 });
          }
        }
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
          W.mpRespawnT = msg.respawnT != null ? msg.respawnT : 5.0;
          W.mpCanRespawn = W.mpRespawnT >= 0;
          if (W.fx) W.fx.push({ type: 'boom', pos: W.player.pos.slice(), t: 0, big: true });
          if (typeof call === 'function') {
            call(W, W.mpCanRespawn ? `SHOT DOWN — RESPAWN IN ${W.mpRespawnT.toFixed(0)}s` : 'SHOT DOWN — NO TICKETS LEFT', '#ff3344');
          }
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
          if (typeof call === 'function') call(W, `SPLASH ${msg.victimCallsign}! (+100 PT)`, '#7dff8a');
        }
        break;
      }

      case 'player:respawn': {
        const W = getActiveWorld();
        if (!W || !W.isMultiplayer) return;
        W.mpMatch = msg.match || W.mpMatch;
        if (msg.peerId === MP_STATE.peerId) {
          const P = W.player;
          P.alive = true;
          P.hp = msg.hp || P.hpMax;
          P.pos = (msg.pos || [0, 3000, 10000]).slice();
          P.f = V.norm(msg.fwd || [0, 0, -1]);
          P.r = V.norm(V.cross([0, 1, 0], P.f)) || [1, 0, 0];
          P.u = V.cross(P.f, P.r);
          P.vel = (msg.vel || V.mul(P.f, 240)).slice();
          P.thr = 0.78;
          P.fuel = P.fuelMax || P.fuel;
          if (P.st && P.stMax) Object.assign(P.st, P.stMax);
          W.mpRespawnT = 0;
          W.over = null;
          if (typeof call === 'function') call(W, 'RESPAWNED — BACK IN ACTION', '#7dff8a');
        } else if (W.mpPeers && W.mpPeers.has(msg.peerId)) {
          const rec = W.mpPeers.get(msg.peerId);
          if (rec && rec.ent) {
            rec.ent.alive = true;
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
        if (typeof msg === 'object' && typeof window.msg === 'function') window.msg(W, msg.text, 3.0);
        break;
      }

      case 'match:over': {
        const W = getActiveWorld();
        if (W && W.isMultiplayer) {
          W.mpMatch = msg.match || W.mpMatch;
          W.over = 'MP_OVER';
        }
        MP_STATE.matchResult = msg;
        MP_STATE.open = true;
        renderMpOverlay();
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
        sendWs({
          type: 'state:update',
          pos: P.pos.map((n) => +n.toFixed(1)),
          vel: P.vel.map((n) => +n.toFixed(1)),
          fwd: P.f.map((n) => +n.toFixed(4)),
          up: P.u.map((n) => +n.toFixed(4)),
          spd: Math.round(V.len(P.vel)),
          ab: !!P.ab,
          lockTargetId,
          rg: rgPayload,
        });
      }
    }
  }

  // Expose network combat hooks used by sim.js
  window.MP_NET = {
    isActive: () => MP_STATE.inMatch && MP_STATE.connected,
    isModalOpen: () => MP_STATE.open,
    getState: () => MP_STATE,
    step: stepMultiplayerClient,
    sendWeaponFire(payload) {
      if (!MP_STATE.inMatch || !MP_STATE.connected) return;
      MP_STATE.eventSeq++;
      sendWs(Object.assign({
        type: 'weapon:fire',
        eventId: `${MP_STATE.peerId}_w_${MP_STATE.eventSeq}`,
      }, payload));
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
        width: min(1240px, 95vw);
        height: min(820px, 92vh);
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
      .mp-body { flex: 1; display: grid; grid-template-columns: 1.15fr 1fr; gap: 14px; padding: 14px 18px; overflow: auto; }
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
      .mp-ac-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; max-height: 210px; overflow-y: auto; padding-right: 4px; }
      .mp-ac-item {
        padding: 6px 8px; background: #081816; border: 1px solid rgba(110, 180, 165, 0.28);
        font-size: 11px; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 4px;
      }
      .mp-ac-item.sel { border-color: #7dff8a; background: #103326; color: #b8ffda; }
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
      const rows = (mr.scoreboard || []).map((r, i) => `
        <div class="mp-slot">
          <span>#${i + 1} <b style="color:${r.team === 'BLUE' ? '#4da6ff' : r.team === 'RED' ? '#ff5c6c' : '#ffea55'}">${escHtml(r.callsign)}</b> (${escHtml(r.aircraft.toUpperCase())})</span>
          <span>K:${r.kills} / D:${r.deaths} / A:${r.assists} · CAP:${r.capPts} · <b style="color:#7dff8a">${r.score} PT</b></span>
        </div>`).join('');
      bodyHtml = `
        <div class="mp-body" style="grid-template-columns:1fr;">
          <div class="mp-card">
            <div class="mp-card-title">MATCH COMPLETE // ${escHtml((MODE_META[mr.match && mr.match.mode] || {}).name || 'MULTIPLAYER')}</div>
            <div style="font-size:20px;font-weight:700;color:#7dff8a;padding:6px 0;">
              승리: ${escHtml(mr.winner)} — ${escHtml(mr.winReason)}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">${rows}</div>
            <div class="mp-row" style="margin-top:10px;">
              ${isHost ? '<button class="mp-btn primary" data-act="returnLobby">로비로 복귀 (재경기)</button>' : '<span class="mp-sub">호스트가 로비로 복귀하면 재경기할 수 있습니다.</span>'}
              <button class="mp-btn danger" data-act="leaveRoom">방 나가기</button>
            </div>
          </div>
        </div>`;
    } else if (!room) {
      // Connection + Room Browser / Create Room screen
      const ipChips = (MP_STATE.localIps || []).map((item) => {
        const port = (isElectron || MP_STATE.hostingLan) ? (MP_STATE.hostPort || 41740) : (window.location.port || 3000);
        const addr = `${item.ip}:${port}`;
        return `<span class="mp-chip" data-copy="${escHtml(addr)}" title="클릭하여 주소 복사">[${escHtml(item.kind)}] ${escHtml(addr)} 📋</span>`;
      }).join('');

      const roomItems = (MP_STATE.roomList || []).length
        ? MP_STATE.roomList.map((r) => `
            <div class="mp-slot">
              <div>
                <b style="color:#55d8ff">[${escHtml(r.roomId)}]</b> ${escHtml(r.name)}
                <span class="mp-badge" style="color:#7dff8a;margin-left:6px;">${escHtml((MODE_META[r.mode] || {}).short || r.mode)}</span>
                <div class="mp-sub">호스트: ${escHtml(r.hostCallsign)} · 인원 ${r.playerCount}/${r.maxPlayers}</div>
              </div>
              <button class="mp-btn cyan" data-join="${escHtml(r.roomId)}">참가</button>
            </div>`).join('')
        : '<div class="mp-sub" style="padding:10px 0;">현재 열린 방이 없습니다. 새 방을 만들거나 호스트 방 코드를 입력하세요.</div>';

      bodyHtml = `
        <div class="mp-body">
          <div class="mp-card">
            <div class="mp-card-title">1. 네트워크 연결 (LAN · VPN · 웹)</div>
            <div class="mp-row">
              <label style="font-size:12px;color:#9fc4b8;">콜사인</label>
              <input id="mp-callsign" class="mp-input" style="width:150px;" value="${escHtml(MP_STATE.callsign)}" maxlength="18" />
              <span class="mp-badge" style="color:${MP_STATE.connected ? '#7dff8a' : '#ffaa44'};">
                ${MP_STATE.connected ? `연결됨 (${MP_STATE.pingMs}ms)` : (MP_STATE.connecting ? '연결 중...' : '미연결')}
              </span>
            </div>
            <div class="mp-row">
              <label style="font-size:12px;color:#9fc4b8;">서버 주소</label>
              <input id="mp-ws-url" class="mp-input" style="flex:1;min-width:220px;" value="${escHtml(MP_STATE.wsUrl)}" placeholder="예: 26.x.x.x:41740 또는 현재 서버" />
              <button class="mp-btn cyan" data-act="connect">연결</button>
              <button class="mp-btn" data-act="useDefaultUrl">기본 서버</button>
            </div>
            ${isElectron ? `
              <div class="mp-row" style="padding-top:4px;border-top:1px solid rgba(85,216,255,0.18);">
                <button class="mp-btn ${MP_STATE.hostingLan ? 'danger' : 'primary'}" data-act="toggleLanHost">
                  ${MP_STATE.hostingLan ? `LAN/VPN 호스트 중지 (:${MP_STATE.hostPort})` : 'LAN/VPN 호스트 서버 열기 (:41740)'}
                </button>
                <span class="mp-sub">${MP_STATE.hostingLan ? '같은 Wi-Fi·Radmin·Tailscale·Hamachi 친구에게 아래 IP를 공유하세요' : '방장은 먼저 호스트 서버를 열고, 참가자는 방장의 IP:41740을 입력해 연결하세요'}</span>
              </div>` : `
              <div class="mp-sub">같은 Wi-Fi/VPN에서 로컬 서버(<b>http://호스트IP:3000</b>)로 열거나, 같은 웹 주소에서 방 코드로 즉시 합류할 수 있습니다.</div>`}
            ${ipChips ? `<div class="mp-row">${ipChips}</div>` : ''}

            <div class="mp-card-title" style="margin-top:8px;">2. 방 만들기 (4개 공식 모드)</div>
            <div class="mp-mode-grid">
              ${Object.entries(MODE_META).map(([k, m]) => `
                <button class="mp-mode-card ${k === (MP_STATE._createMode || 'TDM') ? 'active' : ''}" data-create-mode="${k}">
                  <div style="font-weight:700;color:#7dff8a;font-size:12px;">${escHtml(m.name)}</div>
                  <div style="font-size:10.5px;color:#9ec2b8;margin-top:3px;">${escHtml(m.desc)}</div>
                </button>`).join('')}
            </div>
            <div class="mp-row">
              <button class="mp-btn primary" data-act="createRoom" ${MP_STATE.connected ? '' : 'disabled'}>새 방 만들기 (방 코드 생성)</button>
            </div>
          </div>

          <div class="mp-card">
            <div class="mp-card-title">3. 방 참가 (방 코드 / 열린 방 목록)</div>
            <div class="mp-row">
              <input id="mp-join-code" class="mp-input" style="width:140px;text-transform:uppercase;" placeholder="4자리 방 코드" maxlength="6" />
              <button class="mp-btn cyan" data-act="joinCode" ${MP_STATE.connected ? '' : 'disabled'}>코드로 입장</button>
              <button class="mp-btn" data-act="refreshRooms" ${MP_STATE.connected ? '' : 'disabled'}>새로고침</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;flex:1;overflow-y:auto;">
              ${roomItems}
            </div>
            <div class="mp-bal-box">
              <b style="color:#55d8ff;">±0.5세대 자동 밸런스 규칙</b><br>
              상대 팀(또는 FFA 타 참가자)의 <b>최대 세대 ±0.5세대</b> 이내 기체만 출격 가능합니다.<br>
              예: 상대 최대 4.5G → 4.0G~5.0G 허용 · 5.0G vs 6.0G 차단
            </div>
          </div>
        </div>`;
    } else {
      // Inside Room Lobby
      const rules = room.rules || {};
      const bal = room.balance || { ok: true, allowedRangeByPeer: {}, violations: [] };
      const myRange = (bal.allowedRangeByPeer && bal.allowedRangeByPeer[MP_STATE.peerId]) || [3.0, 7.0];
      const violSet = new Set((bal.violations || []).map((v) => v.peerId));
      const isFfa = rules.mode === 'FFA';
      const blueList = (room.players || []).filter((p) => p.team === 'BLUE');
      const redList = (room.players || []).filter((p) => p.team === 'RED');
      const allList = room.players || [];

      const renderSlot = (p) => `
        <div class="mp-slot ${violSet.has(p.id) ? 'viol' : ''}">
          <div>
            <b>${p.id === room.hostId ? '★ ' : ''}${escHtml(p.callsign)}</b>
            <span class="mp-badge" style="color:#55d8ff;margin-left:4px;">${escHtml(p.aircraft.toUpperCase())} · ${Number(p.gen).toFixed(1)}G</span>
            ${violSet.has(p.id) ? '<span class="mp-badge" style="color:#ff5566;margin-left:4px;">세대 초과/미달</span>' : ''}
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:10.5px;color:${p.pingMs < 60 ? '#7dff8a' : p.pingMs < 140 ? '#ffd24a' : '#ff6666'};">${p.pingMs || 0}ms</span>
            <span class="mp-badge" style="color:${p.ready || p.id === room.hostId ? '#7dff8a' : '#889'};">${p.id === room.hostId ? 'HOST' : (p.ready ? 'READY' : 'WAIT')}</span>
          </div>
        </div>`;

      const acList = getPlayableAircraftList().filter((a) => {
        if (!MP_STATE.acSearch) return true;
        const q = MP_STATE.acSearch.toLowerCase();
        return a.name.toLowerCase().includes(q) || a.key.toLowerCase().includes(q) || `${a.gen}g`.includes(q);
      });

      const balText = bal.ok
        ? `✓ 세대 밸런스 충족 (내 허용 범위: ${myRange[0].toFixed(1)}G ~ ${myRange[1].toFixed(1)}G` + (isFfa ? ')' : ` · BLUE 최대 ${bal.blueMaxGen ? bal.blueMaxGen.toFixed(1) + 'G' : '-'} / RED 최대 ${bal.redMaxGen ? bal.redMaxGen.toFixed(1) + 'G' : '-'})`)
        : `⚠ 세대 밸런스 위반 (±0.5G 초과): ${(bal.violations || []).map((v) => `${v.callsign}(${v.gen.toFixed(1)}G → 허용 ${v.allowedMin.toFixed(1)}~${v.allowedMax.toFixed(1)}G)`).join(', ')}`;

      bodyHtml = `
        <div class="mp-body">
          <div class="mp-card">
            <div class="mp-card-title" style="display:flex;justify-content:space-between;align-items:center;">
              <span>방 코드: <b style="color:#55d8ff;font-size:15px;">${escHtml(room.roomId)}</b> · ${escHtml((MODE_META[rules.mode] || {}).name || rules.mode)}</span>
              <button class="mp-btn" data-copy="${escHtml(room.roomId)}">코드 복사 📋</button>
            </div>

            ${room.status === 'COUNTDOWN' ? `<div class="mp-toast">출격 카운트다운: ${(room.countdownT || 0).toFixed(1)}초...</div>` : ''}
            <div class="mp-bal-box ${bal.ok ? '' : 'err'}">${escHtml(balText)}</div>

            ${isHost ? `
              <div class="mp-row">
                <select id="mp-rule-mode" class="mp-select">
                  ${Object.entries(MODE_META).map(([k, m]) => `<option value="${k}" ${rules.mode === k ? 'selected' : ''}>${escHtml(m.name)}</option>`).join('')}
                </select>
                <select id="mp-rule-max" class="mp-select">
                  ${[2, 4, 6, 8].map((n) => `<option value="${n}" ${rules.maxPlayers === n ? 'selected' : ''}>최대 ${n}명 (${n / 2}v${n / 2})</option>`).join('')}
                </select>
                ${(rules.mode === 'TDM' || rules.mode === 'FFA') ? `
                  <select id="mp-rule-kills" class="mp-select">
                    ${[5, 10, 15, 25].map((k) => `<option value="${k}" ${rules.targetKills === k ? 'selected' : ''}>목표 ${k}킬</option>`).join('')}
                  </select>` : `
                  <select id="mp-rule-tickets" class="mp-select">
                    ${[10, 16, 24, 36].map((t) => `<option value="${t}" ${rules.startTickets === t ? 'selected' : ''}>티켓 ${t}장</option>`).join('')}
                  </select>`}
                <select id="mp-rule-dist" class="mp-select">
                  <option value="8" ${rules.startDistKm === 8 ? 'selected' : ''}>WVR 8km</option>
                  <option value="24" ${rules.startDistKm === 24 ? 'selected' : ''}>BVR 24km</option>
                  <option value="50" ${rules.startDistKm === 50 ? 'selected' : ''}>장거리 50km</option>
                </select>
                <select id="mp-rule-terrain" class="mp-select">
                  <option value="FLAT" ${rules.terrain === 'FLAT' ? 'selected' : ''}>평지·해상</option>
                  <option value="MOUNTAIN" ${rules.terrain === 'MOUNTAIN' ? 'selected' : ''}>산악</option>
                  <option value="CANYON" ${rules.terrain === 'CANYON' ? 'selected' : ''}>협곡</option>
                </select>
                <label style="font-size:11.5px;display:flex;align-items:center;gap:4px;">
                  <input id="mp-rule-bot" type="checkbox" ${rules.botFill ? 'checked' : ''} /> 빈 슬롯 AI 보충
                </label>
              </div>` : `
              <div class="mp-sub">규칙: ${escHtml((MODE_META[rules.mode] || {}).desc || '')} · 거리 ${rules.startDistKm}km · 지형 ${rules.terrain}</div>`}

            ${isFfa ? `
              <div style="display:flex;flex-direction:column;gap:6px;">
                <div class="mp-sub" style="color:#ffea55;">FFA 참가자 (${allList.length}/${rules.maxPlayers})</div>
                ${allList.map(renderSlot).join('')}
              </div>` : `
              <div class="mp-team-grid">
                <div style="display:flex;flex-direction:column;gap:6px;">
                  <div class="mp-row" style="justify-content:space-between;">
                    <b style="color:#4da6ff;">BLUE SQUADRON (${blueList.length})</b>
                    <button class="mp-btn blue" data-team="BLUE">BLUE 이동</button>
                  </div>
                  ${blueList.map(renderSlot).join('') || '<div class="mp-sub">대기 중...</div>'}
                </div>
                <div style="display:flex;flex-direction:column;gap:6px;">
                  <div class="mp-row" style="justify-content:space-between;">
                    <b style="color:#ff5c6c;">RED SQUADRON (${redList.length})</b>
                    <button class="mp-btn red" data-team="RED">RED 이동</button>
                  </div>
                  ${redList.map(renderSlot).join('') || '<div class="mp-sub">대기 중...</div>'}
                </div>
              </div>`}

            <div class="mp-row" style="margin-top:auto;padding-top:8px;border-top:1px solid rgba(110,175,165,0.2);">
              ${isHost
                ? `<button class="mp-btn primary" data-act="launch" ${bal.ok ? '' : 'disabled'}>출격 (LAUNCH)</button>`
                : `<button class="mp-btn ${me && me.ready ? 'danger' : 'primary'}" data-act="toggleReady" ${bal.ok || (me && me.ready) ? '' : 'disabled'}>${me && me.ready ? '준비 취소' : '출격 준비 (READY)'}</button>`}
              <button class="mp-btn danger" data-act="leaveRoom">방 나가기</button>
            </div>
          </div>

          <div class="mp-card">
            <div class="mp-card-title">기체 선택 (허용 세대: ${myRange[0].toFixed(1)}G ~ ${myRange[1].toFixed(1)}G)</div>
            <div class="mp-row">
              <input id="mp-ac-search" class="mp-input" style="flex:1;" placeholder="기체 검색 (예: F-22, X-02S, 4.5g)..." value="${escHtml(MP_STATE.acSearch)}" />
              <button class="mp-btn cyan" data-act="syncHangarAc">격납고 기체 가져오기</button>
            </div>
            <div class="mp-ac-grid">
              ${acList.map((a) => {
                const ok = a.gen >= myRange[0] - 0.001 && a.gen <= myRange[1] + 0.001;
                const selCls = a.key === MP_STATE.selectedAc ? 'sel' : '';
                return `<div class="mp-ac-item ${selCls} ${ok ? '' : 'blocked'}" data-ac="${escHtml(a.key)}" title="${ok ? '출격 가능' : '상대 최대 세대 ±0.5G 범위 외'}">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(a.name)}</span>
                  <span style="color:${ok ? '#55d8ff' : '#ff6677'};font-weight:700;">${a.gen.toFixed(1)}G</span>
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
          <div class="mp-title">THE UNSUNG ACE // LAN · VPN MULTIPLAYER (1v1 ~ 4v4)</div>
          <div class="mp-sub">TDM · 티켓전 · FFA/1v1 · 공중 점령전(A·B·C) · 상대 최대 세대 ±0.5세대 자동 밸런스</div>
        </div>
        <div class="mp-row">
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
        sendWs({
          type: 'room:join',
          roomId: code,
          callsign: MP_STATE.callsign,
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

    modal.querySelectorAll('[data-ac]').forEach((item) => {
      item.addEventListener('click', () => {
        const key = item.getAttribute('data-ac');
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
      const kEl = document.getElementById('mp-rule-kills');
      const tEl = document.getElementById('mp-rule-tickets');
      const dEl = document.getElementById('mp-rule-dist');
      const terEl = document.getElementById('mp-rule-terrain');
      const botEl = document.getElementById('mp-rule-bot');
      sendWs({
        type: 'room:update_rules',
        mode: mEl ? mEl.value : undefined,
        maxPlayers: maxEl ? Number(maxEl.value) : undefined,
        targetKills: kEl ? Number(kEl.value) : undefined,
        startTickets: tEl ? Number(tEl.value) : undefined,
        startDistKm: dEl ? Number(dEl.value) : undefined,
        terrain: terEl ? terEl.value : undefined,
        botFill: botEl ? !!botEl.checked : undefined,
      });
    };
    ['mp-rule-mode', 'mp-rule-max', 'mp-rule-kills', 'mp-rule-tickets', 'mp-rule-dist', 'mp-rule-terrain', 'mp-rule-bot'].forEach((id) => {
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
          sendWs({
            type: 'room:create',
            callsign: MP_STATE.callsign,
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
          sendWs({
            type: 'room:join',
            roomId: code,
            callsign: MP_STATE.callsign,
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
        } else if (act === 'sendChat') {
          const cIn = document.getElementById('mp-chat-in');
          if (cIn && cIn.value.trim()) {
            sendWs({ type: 'chat:send', text: cIn.value.trim() });
            cIn.value = '';
          }
        }
      });
    });
  }

  window.openMultiplayerModal = function () {
    if (typeof window.getCurrentHangarAcKey === 'function') {
      MP_STATE.selectedAc = window.getCurrentHangarAcKey() || MP_STATE.selectedAc;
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
    return !!MP_STATE.open;
  };

  window.addEventListener('keydown', (e) => {
    if (MP_STATE.open && e.key === 'Escape') {
      MP_STATE.open = false;
      renderMpOverlay();
      e.stopPropagation();
    }
  });
})();
