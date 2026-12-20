(function () {
  'use strict';
  const _MP = window._MP || (window._MP = {});
  const {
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
  } = _MP;
  function buildClassMvpsFromResult(mr) {
    return _MP.buildClassMvpsFromResult ? _MP.buildClassMvpsFromResult(mr) : [];
  }
  function startMvpCutscene(mr) {
    if (_MP.startMvpCutscene) _MP.startMvpCutscene(mr);
  }
  function finishMvpCutscene(suppressOpenResult) {
    if (_MP.finishMvpCutscene) _MP.finishMvpCutscene(suppressOpenResult);
  }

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
      if (isConquest && W.player && W.player.isSurface) {
        const sCls = W.player.surfaceClass || 'MBT';
        const sSpec = W.player.surfaceSpec || (typeof getSurfaceSpec === 'function' ? getSurfaceSpec(sCls, W.player.awacsType || 'e737', !!W.mpConquestIsNaval) : null);
        const sName = (sSpec && (sSpec.name || sSpec.displayName)) || '지상/해상 유닛';
        const sSpdTxt = sSpec ? (sSpec.isNaval ? `${sSpec.maxKt || 32}kt` : `${sSpec.maxKmh || 60}km/h`) : '60km/h';
        const sWpnBase = (sSpec && ((sSpec.mainGun && sSpec.mainGun.name) || (sSpec.rocketLauncher && sSpec.rocketLauncher.name) || sSpec.mainWeaponName)) || '주포';
        const sWpnTxt = sWpnBase
          + (sSpec && sSpec.secondary ? ` · 부포 ${sSpec.secondary.name}` : '')
          + (sSpec && sSpec.asm ? ` · ${sSpec.asm.name} ×${sSpec.asm.count}` : '')
          + (sSpec && sSpec.traitLabel ? ` · 진영 특성 ${sSpec.traitLabel}` : '');
        leftPanelHtml = `
          <div class="mp-locked-card">
            <div class="mp-row" style="justify-content:space-between;">
              <span style="font-size:13px;font-weight:700;color:#ffbe44;">${W.mpConquestIsNaval ? '⚓ 해상전 함정 재출격' : '🛡 지상전 기갑차량 재출격'}</span>
              <span style="font-size:11.5px;font-weight:700;color:#ffea55;padding:2px 7px;border:1px solid rgba(255,234,85,0.45);">${sSpec ? sSpec.cost.toFixed(1) : '3.5'} PT</span>
            </div>
            <div style="font-size:18px;font-weight:700;color:#e6f6ef;">${escHtml(sName)}</div>
            <div class="mp-sub">
              최대속력 ${escHtml(sSpdTxt)} · 내구도 ${sSpec ? sSpec.hp : 300} HP · 주무장 ${escHtml(sWpnTxt)}
            </div>
            <div class="mp-bal-box" style="margin:0;">
              <b>조작 요약:</b> [W/S] 전·후진 · [A/D] 선회 · [마우스] 포탑 조준 · [좌클릭] 주포/로켓 발사 · [우클릭] 광학 줌 · [Space] 동축/차체 기관총 · [1/2/3] 탄종 전환 · [R/T] 표적 락온${sCls === 'APC' && !W.mpConquestIsNaval ? ' · [G] 보병분대 하차(MANPADS/대전차반)' : ''}${sCls === 'MLRS' ? ' · [M] 전술맵 클릭으로 정밀유도탄(PGM) 좌표 지정' : ''}
            </div>
          </div>`;
      } else if (isConquest) {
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
              ${tB ? ` · 아군 공군 예산 ${Number(tB.totalCost || 0).toFixed(1)} / ${Number(tB.budgetCap || 65).toFixed(1)} PT (유저 ${Number(tB.humanCost || 0).toFixed(1)} + AI ${Number(tB.botCost || 0).toFixed(1)})` : ''}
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
          if (f === 'STRIKE' && !['STRIKE', 'PENETRATOR', 'ATTACK', 'BOMBER', 'SEAD_EW'].includes(a.role)) return false;
          if (f === 'MULTIROLE' && a.role !== 'MULTIROLE') return false;
          if (f === 'FIGHTER' && !['FIGHTER', 'INTERCEPTOR', 'RECON', 'SPECIAL'].includes(a.role)) return false;
          if (f === 'HELI' && !['ATTACK_HELI', 'TRANSPORT_HELI'].includes(a.role)) return false;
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
                ['HELI', '헬리콥터'],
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
              <b style="color:#55d8ff;">공방전 (15+5+1 vs 15+5+1 제병협동) 핵심 규칙</b><br>
              <b>공군 15기(65 PT)</b> + <b>육·해군 5인(별도 18 PT · 전차/IFV/APC/자주대공포/MLRS · 해상전 시 전함/순양함/구축함/대공전투함/미사일고속함 자동 전환)</b> + <b>AWACS 1인</b> · 빈 슬롯 AI 자동 투입 · 최초 출격 기체 고정 · 리스폰 20초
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
        const isSurfP = isConquest && p.branch === 'SURFACE' && !p.isAwacs;
        const surfShort = { MBT: 'MBT/전함', IFV: 'IFV/순양함', APC: 'APC/구축함', SPAAG: '대공포/이지스', MLRS: 'MLRS/고속함', SABOTEUR: '폭파조/고속함' }[p.surfaceClass || 'MBT'] || '기갑/함정';
        const unitLabel = p.isAwacs
          ? '📡 AWACS 지휘관'
          : isSurfP
            ? `🛡 ${surfShort} · ${pCost.toFixed(1)} PT`
            : `${p.aircraft.toUpperCase()} · ${isCostMode ? `${pCost.toFixed(1)} PT` : `${Number(p.gen).toFixed(1)}G`}${isConquest ? ` · ${getBaseDmgEfficiencyLabel(p.aircraft)}` : ''}`;
        return `
        <div class="mp-slot ${violSet.has(p.id) ? 'viol' : ''}">
          <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            <b>${p.id === room.hostId ? '★ ' : ''}${escHtml(p.callsign)}</b>
            <span style="color:${p.isAwacs ? '#38f2ff' : isSurfP ? '#ffbe44' : '#55d8ff'};margin-left:6px;font-size:11px;">${escHtml(unitLabel)}</span>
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
        const cap = Number(t.budgetCap || 65);
        const hPct = Math.min(100, (t.humanCost / cap) * 100);
        const bPct = Math.min(Math.max(0, 100 - hPct), (t.botCost / cap) * 100);
        const sCap = Number(t.surfaceBudgetCap || 18);
        const sHumanCost = Number(t.surfaceHumanCost || 0);
        const sBotCost = Number(t.surfaceBotCost || 0);
        const sTotalCost = Number(t.surfaceTotalCost || 0);
        const shPct = Math.min(100, (sHumanCost / Math.max(1, sCap)) * 100);
        const sbPct = Math.min(Math.max(0, 100 - shPct), (sBotCost / Math.max(1, sCap)) * 100);
        const botPreview = (t.bots && t.bots.length)
          ? `공군 AI ${t.botCount}기 (${t.botCost.toFixed(1)}PT): ${t.bots.slice(0, 6).map((b) => `${b.name}(${b.cost})`).join(', ')}${t.bots.length > 6 ? '…' : ''}`
          : (rules.botFill ? (t.overBudget ? '공군 예산 초과로 AI 미배정' : 'AI 0기') : 'AI 보충 꺼짐');
        const surfBotPreview = (t.surfaceBots && t.surfaceBots.length)
          ? `육·해군 AI ${t.surfaceBotCount}대: ${t.surfaceBots.map((b) => b.surfaceClass).join('/')}`
          : (rules.botFill ? '육·해군 전원 유저 편성' : 'AI 보충 꺼짐');
        return `
          <div class="mp-cost-card ${(t.overBudget || t.surfaceOverBudget) ? 'over' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
              <b style="color:${color};">${side} 공군 (${(t.airHumanCount || 0)}/${t.airSlotCap || 15})</b>
              <span style="font-variant-numeric:tabular-nums;font-weight:700;color:${t.overBudget ? '#ff5c6c' : '#7dff8a'};">
                ${t.totalCost.toFixed(1)} / ${cap.toFixed(1)} PT${t.overBudget ? ` (+${t.overBy.toFixed(1)} 초과!)` : ''}
              </span>
            </div>
            <div class="mp-cost-bar">
              <div class="mp-cost-seg-human" style="width:${hPct.toFixed(1)}%;background:${t.overBudget ? '#ff4d63' : color};"></div>
              <div class="mp-cost-seg-bot" style="width:${bPct.toFixed(1)}%;background:#ffea55;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;margin-top:3px;">
              <b style="color:#ffbe44;">🛡 ${side} 육·해군 (${t.surfaceHumanCount || 0}/${t.surfaceSlotCap || 5})</b>
              <span style="font-variant-numeric:tabular-nums;font-weight:700;color:${t.surfaceOverBudget ? '#ff5c6c' : '#ffbe44'};">
                ${sTotalCost.toFixed(1)} / ${sCap.toFixed(1)} PT${t.surfaceOverBudget ? ' (초과!)' : ''}
              </span>
            </div>
            <div class="mp-cost-bar">
              <div class="mp-cost-seg-human" style="width:${shPct.toFixed(1)}%;background:${t.surfaceOverBudget ? '#ff4d63' : '#ffbe44'};"></div>
              <div class="mp-cost-seg-bot" style="width:${sbPct.toFixed(1)}%;background:#7dff8a;"></div>
            </div>
            <div class="mp-sub" style="font-size:10px;color:#8cb8b0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escHtml(botPreview)}">${escHtml(botPreview)}</div>
            <div class="mp-sub" style="font-size:10px;color:#d6b87c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escHtml(surfBotPreview)}">${escHtml(surfBotPreview)}</div>
          </div>`;
      };

      const budgetCapNow = Number(bal.budgetCap || (bal.teams && bal.teams.BLUE && bal.teams.BLUE.budgetCap) || (rules.maxPlayers >= 34 ? 65 : rules.maxPlayers >= 24 ? 50 : 36));
      const surfBudgetCapNow = Number(bal.surfaceBudgetCap || (bal.teams && bal.teams.BLUE && bal.teams.BLUE.surfaceBudgetCap) || (rules.maxPlayers >= 34 ? 18 : rules.maxPlayers >= 24 ? 14.5 : 11));
      const balBannerHtml = isCostMode
        ? `
          <div class="mp-cost-grid">
            ${renderTeamBudgetCard('BLUE', '#4da6ff')}
            ${renderTeamBudgetCard('RED', '#ff5c6c')}
          </div>
          ${!bal.ok ? `<div class="mp-bal-box err">공방전 팀 예산 초과! 공군(${budgetCapNow.toFixed(1)} PT) 또는 육·해군(${surfBudgetCapNow.toFixed(1)} PT) 예산을 맞춰야 출격할 수 있습니다.</div>` : ''}
        `
        : `<div class="mp-bal-box ${bal.ok ? '' : 'err'}">${escHtml(
            bal.ok
              ? `세대 밸런스 충족 · 허용 범위 ${myRange[0].toFixed(1)}G ~ ${myRange[1].toFixed(1)}G` + (isFfa ? '' : ` · BLUE 최대 ${bal.blueMaxGen ? bal.blueMaxGen.toFixed(1) + 'G' : '-'} / RED 최대 ${bal.redMaxGen ? bal.redMaxGen.toFixed(1) + 'G' : '-'}`)
              : `세대 밸런스 위반 (±0.5G 초과): ${(bal.violations || []).map((v) => `${v.callsign}(${v.gen.toFixed(1)}G → 허용 ${v.allowedMin.toFixed(1)}~${v.allowedMax.toFixed(1)}G)`).join(', ')}`
          )}</div>`;

      const maxOpts = isConquest ? [22, 32, 42] : [2, 4, 6, 8];
      if (isConquest && rules.maxPlayers && !maxOpts.includes(rules.maxPlayers)) maxOpts.unshift(rules.maxPlayers);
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
              const myR = MP_STATE.isAwacs ? 'AWACS' : (me && me.branch === 'SURFACE' ? 'SURFACE' : getRoleMetaForAc(MP_STATE.selectedAc));
              const guides = {
                SURFACE: [
                  '1) [W/S] 전·후진 · [A/D] 선회 · [마우스] 포탑 조준 · [좌클릭] 주포/로켓 · [Space] 동축기관총 · [R/T] 락온',
                  '2) 지상전: 레이더 사이트 주변 스폰 → 빠른 점령(APC 2배) & [G] 보병분대 하차(MANPADS 헬기 우선 요격 / 무반동포·재블린)',
                  '3) 해상전(항모전): 전함/순양함/구축함(아군 헬기 이동 스폰장!)/대공전투함/유도탄고속함으로 자동 전환! (진영별 함정 성향이 다릅니다)',
                ],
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
                INTERCEPTOR: [
                  '1) 공중 피해 115% · 특수기(AWACS·정찰기·전략폭격기·핵탑재기·린드부름) 대상 +25% 추가 피해!',
                  '2) 레이더 락온 사거리 +20% 보너스로 고고도 장거리 BVR 선제 요격 담당',
                  '3) DFM 추격 시 반격으로 애프터버너 긴급 이탈 후 재교전 각도 확보',
                ],
                SEAD_EW: [
                  '1) 방공망(SAM·레이더·AAA·본진 포대) 피해 160% · ARM 명중 시 방공망 재구축 시간 +50% 연장!',
                  '2) [J] 전자전 재밍으로 아군 ASM 돌입기 피탄 피해 -25% 엄호',
                  '3) DFM 위기 시 반격으로 4초 ECM 펄스 방출 — 추격자 락온 교란 후 이탈',
                ],
                PENETRATOR: [
                  '1) 레이더 점령/호위함 격파 전에도 적 본진 8km 이내 접근 시 단독 선제 본진 타격 & ASM 가능!',
                  '2) 지상 피해 130% · 초저공 150m 멀티패스 또는 스텔스(F-117A)로 적 방공망 우회 침투',
                  '3) 무장창 개방 시 5초간 RCS 급증(+12km) — 투하 직후 저공 채프 이탈 권장',
                ],
                STRIKE: [
                  '1) 지상 피해 135% · 중앙 레이더 점령 시 고속 S자 ASM 돌파로 대량 폭장 투하',
                  '2) 150m 이하 저공 멀티패스 + 채프 시너지(×1.85)로 방공망과 장거리 BVR 회피',
                  '3) DFM 추격 시 반격 채프·플레어 연발 이탈 후 아군 엄호 구역으로 복귀',
                ],
                MULTIROLE: [
                  '1) 공중·지상 100% · DFM/ASM 양용 — 스텔스 기체는 정찰 마킹 없을 때 은밀 ASM(경보 생략)!',
                  '2) 중앙 레이더 사이트 옆 보급 활주로 착륙 시 3.5초 만에 전 무장·연료 복구',
                  '3) [T] 병과 빠른 무전 핑으로 AWACS·편대원과 점령/SEAD 타격 호흡 맞추기',
                ],
                RECON: [
                  '1) 고고도 광역 정찰 스캔으로 적기 마킹(피해 ×2.0) 및 본진 마킹(피해 ×1.5) 지원',
                  '2) 스텔스 적기는 정찰 마킹 시 스텔스 은밀 ASM 경보 생략이 즉시 무력화됩니다!',
                  '3) 적 요격기(INTERCEPTOR)의 고고도 장거리 요격에 주의하며 후방 고공 유지',
                ],
                ATTACK: [
                  '1) 지상 피해 125~220% · 레이더(해상: 중앙 해역) 점령은 적이 중립화할 때까지 유지 — 그동안 본진 타격 개방!',
                  '2) 아군 JTAC(IFV·순양함)가 지정한 IP 링에서 진입해 게이트 순서대로 통과 → 루트별 배율, 1회 소비 후 재보급 필요',
                  '3) DFM 반격 성공 시 공격기 30초 DFM 면역 · 폭격기 6초 긴급 이탈 부스트 발동',
                ],
                ATTACK_HELI: [
                  '1) 방공망(SAM·AAA) 피해 145% · 지상 피해 130% · 초저공(≤120m)·저속 비행 시 도플러 클러터 은폐(-55%)!',
                  '2) [X] 버디 레이징으로 적 방공·본진을 조사하면 아군 스텔스기/침투기 유도폭탄 피해 +20%!',
                  '3) [V] 자동 호버(SAS)/수동 기동 전환 · 아군 활주로 파괴 시에도 헬리패드에서 상시 재보급 가능',
                ],
                TRANSPORT_HELI: [
                  '1) 아군 진영 활주로 피격 마비(4분) 시 근접 호버 후 [X] 공병 신속 복구 투입 → 복구 속도 ×2.5!',
                  '2) [X] 저공 전방 보급기지(FARP) 투하(90초 · 반경 1.2km 재보급 · 중앙 레이더 점령 속도 +80%)',
                  '3) [Shift+X] 이동식 EW 재밍 비콘 전개(60초 · 반경 3.5km 적 방공망 락온 +40% 지연)로 침투기 엄호!',
                ],
              };
              const gLines = guides[myR] || guides[(myR === 'BOMBER' || myR === 'LINDWURM') ? 'ATTACK' : (myR === 'SPECIAL' ? 'MULTIROLE' : 'FIGHTER')];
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
                  ${maxOpts.map((n) => {
                    const lbl = isConquest
                      ? (n === 42 ? '42명 (15+5+1v15+5+1 · 공65/지18PT)' : n === 32 ? '32명 (11+4+1v11+4+1 · 공50/지14.5PT)' : n === 22 ? '22명 (7+3+1v7+3+1 · 공36/지11PT)' : `최대 ${n}명 (${Math.floor(n / 2)}v${Math.floor(n / 2)})`)
                      : `최대 ${n}명 (${n / 2}v${n / 2})`;
                    return `<option value="${n}" ${rules.maxPlayers === n ? 'selected' : ''}>${lbl}</option>`;
                  }).join('')}
                </select>
                ${isConquest ? `
                  <select id="mp-rule-basehp" class="mp-select">
                    ${[18000, 26000, 36000].map((h) => `<option value="${h}" ${(rules.baseMaxHp || 26000) === h ? 'selected' : ''}>본진 내구도 ${h.toLocaleString()}</option>`).join('')}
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
                  <span class="mp-badge" style="color:#ffea55;border-color:rgba(255,234,85,0.45);background:rgba(255,234,85,0.08);">전장 4종 · 15공+5지/해+1AWACS · 기체 고정</span>` : `
                  <select id="mp-rule-terrain" class="mp-select">
                    <option value="FLAT" ${rules.terrain === 'FLAT' ? 'selected' : ''}>평지·해상</option>
                    <option value="MOUNTAIN" ${rules.terrain === 'MOUNTAIN' ? 'selected' : ''}>산악</option>
                    <option value="CANYON" ${rules.terrain === 'CANYON' ? 'selected' : ''}>협곡</option>
                  </select>`}
                <select id="mp-rule-timemode" class="mp-select">
                  <option value="CYCLE" ${(rules.timeMode || 'CYCLE') === 'CYCLE' ? 'selected' : ''}>시간대: 주야간 순환</option>
                  <option value="DAY" ${rules.timeMode === 'DAY' ? 'selected' : ''}>시간대: 주간 고정</option>
                  <option value="DUSK" ${rules.timeMode === 'DUSK' ? 'selected' : ''}>시간대: 노을 고정</option>
                  <option value="NIGHT" ${rules.timeMode === 'NIGHT' ? 'selected' : ''}>시간대: 야간 고정</option>
                </select>
                <select id="mp-rule-weathermode" class="mp-select">
                  <option value="DYNAMIC" ${(rules.weatherMode || 'DYNAMIC') === 'DYNAMIC' ? 'selected' : ''}>기상: 동적 변화</option>
                  <option value="CLEAR" ${rules.weatherMode === 'CLEAR' ? 'selected' : ''}>기상: 맑음</option>
                  <option value="CLOUDY" ${rules.weatherMode === 'CLOUDY' ? 'selected' : ''}>기상: 흐림</option>
                  <option value="STORM" ${rules.weatherMode === 'STORM' ? 'selected' : ''}>기상: 폭풍우(낙뢰·돌풍)</option>
                </select>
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
                  <input id="mp-rule-bot" type="checkbox" ${rules.botFill ? 'checked' : ''} /> ${isConquest ? `빈 슬롯 AI 보충 (${budgetCapNow.toFixed(0)}PT·역할균형)` : '빈 슬롯 AI 보충'}
                </label>
                <label style="font-size:11.5px;display:flex;align-items:center;gap:4px;color:#ffd24a;">
                  <input id="mp-rule-nofire" type="checkbox" ${rules.testNoEnemyFire !== false ? 'checked' : ''} /> 테스트: 적·SAM·대공포 비무장 (배패 미적립)
                </label>
              </div>` : `
              <div class="mp-sub">규칙: ${escHtml((MODE_META[rules.mode] || {}).desc || '')} · 정원 ${rules.maxPlayers}명 · 시간 ${escHtml(rules.timeMode || 'CYCLE')} · 기상 ${escHtml(rules.weatherMode || 'DYNAMIC')} · 세대 ${escHtml(rules.genLimit || 'ALL')}${rules.testNoEnemyFire !== false ? ' · [테스트: 적 AI 비무장]' : ''}</div>`}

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
            ${(() => {
              const myBranch = (me && me.branch) || 'AIR';
              const mySurfCls = (me && me.surfaceClass) || MP_STATE.selectedSurfaceClass || 'MBT';
              const myT = (me && me.team) || 'BLUE';
              const srvAw = (room && room.awacs) || {};
              const awTypeCur = (srvAw.awacsType && srvAw.awacsType[myT]) || (myT === 'RED' ? 'a100' : 'e737');
              const myTeamBal = (bal.teams && bal.teams[myT]) || {};
              const surfUsed = myTeamBal.surfaceHumanCount || 0;
              const surfCap = myTeamBal.surfaceSlotCap || 5;
              const airUsed = myTeamBal.airHumanCount || 0;
              const airCap = myTeamBal.airSlotCap || 15;
              const branchBar = isConquest ? `
                <div class="mp-row" style="justify-content:space-between;padding-bottom:6px;border-bottom:1px solid rgba(110,175,165,0.22);">
                  <div class="mp-row" style="gap:6px;">
                    <button class="mp-btn ${myBranch !== 'SURFACE' ? 'primary' : ''}" data-set-branch="AIR">✈ 공군 전술기 (${airUsed}/${airCap} · ${budgetCapNow.toFixed(0)}PT)</button>
                    <button class="mp-btn ${myBranch === 'SURFACE' ? 'primary' : ''}" style="${myBranch === 'SURFACE' ? 'border-color:#ffbe44;color:#ffbe44;background:#2d220a;' : ''}" data-set-branch="SURFACE">🛡 육·해군 기갑/함정 (${surfUsed}/${surfCap} · ${surfBudgetCapNow.toFixed(0)}PT)</button>
                  </div>
                  <span style="font-size:10.5px;color:#9fd8cb;">${myBranch === 'SURFACE' ? '멀티 전용 · AWACS 국가 자동 배정' : '최초 출격 기체 고정'}</span>
                </div>` : '';

              if (isConquest && myBranch === 'SURFACE') {
                const roster = (typeof SURFACE_FACTION_ROSTER !== 'undefined' && (SURFACE_FACTION_ROSTER[awTypeCur] || SURFACE_FACTION_ROSTER.e737)) || null;
                const classOrder = (typeof SURFACE_CLASS_ORDER !== 'undefined' && SURFACE_CLASS_ORDER) || ['MBT', 'IFV', 'APC', 'SPAAG', 'MLRS', 'SABOTEUR'];
                const sClasses = (typeof SURFACE_CLASSES !== 'undefined' && SURFACE_CLASSES) || {};
                const facLbl = roster ? roster.factionName : (awTypeCur === 'a100' ? '러시아/CIS' : awTypeCur === 'kj2000' ? '중국/PLA' : 'NATO/서방');
                return `
                  ${branchBar}
                  <div class="mp-card-title" style="color:#ffbe44;">육·해군 병종 선택 (6종 · 멀티 전용) · 현재 진영: ${escHtml(facLbl)} (${awTypeCur.toUpperCase()})</div>
                  <div class="mp-sub">지상전에서는 기갑차량으로 중앙 레이더 주변 스폰, <b>해상 항모전(NAVAL_FLEET)</b>에서는 대응 함정(전함/순양함/구축함/대공전투함/유도탄고속함)으로 자동 전환됩니다!</div>
                  <div class="mp-ac-grid" style="grid-template-columns:repeat(auto-fill, minmax(260px, 1fr));max-height:430px;">
                    ${classOrder.map((cls) => {
                      const def = sClasses[cls] || {};
                      const landInfo = roster && roster.land && roster.land[cls];
                      const navInfo = roster && roster.naval && roster.naval[cls];
                      const cost = Number(def.cost || 3.5);
                      const isSel = cls === mySurfCls;
                      const landName = (landInfo && landInfo.name) || (def.land && def.land.roleName) || cls;
                      const navName = (navInfo && navInfo.name) || (def.naval && def.naval.roleName) || cls;
                      const landDesc = (def.land && def.land.desc) || '';
                      const navDesc = (def.naval && def.naval.desc) || '';
                      const speedKmh = (typeof getSurfaceSpec === 'function') ? getSurfaceSpec(cls, awTypeCur, false).maxKmh : ((def.land && def.land.maxKmh) || 60);
                      const hpVal = (def.land && def.land.hp) || 300;
                      const armorLbl = (def.land && def.land.armorLabel) || '보통';
                      const wpnLbl = (def.land && def.land.mainWeaponName) || '';
                      const traits = [];
                      if (cls === 'APC') traits.push('2×고속점령·[G]보병하차(MANPADS/재블린) · 해상: 아군 헬기 스폰함!');
                      if (cls === 'SPAAG') traits.push('76mm 대공/대지 겸용 · 항공기 리드선 제공');
                      if (cls === 'MLRS') traits.push('12발 로켓(HE/HEAT/PGM 정밀유도) · 차체기관총');
                      if (cls === 'MBT') traits.push('120mm 활강포 · 중장갑 전선 돌파');
                      if (cls === 'IFV') traits.push('40mm 기관포 연사 · 기동 화력지원 · [J] JTAC ASM 루트 지정');
                      if (cls === 'SABOTEUR') traits.push('팀당 1대 · 은신 침투 · [F] 핵 장치(적 본진 1.2km, 신관 30초, 본진 최대 HP 50%) · 건물·급경사 충돌 피해 · 해상 맵은 유도탄고속함');
                      return `
                        <div class="mp-ac-item ${isSel ? 'sel' : ''}" data-surface-cls="${cls}" style="${isSel ? 'border-color:#ffbe44;background:#261e0c;' : ''}">
                          <div class="mp-ac-item-top">
                            <span class="mp-ac-item-name" style="color:${isSel ? '#ffe28a' : '#e6f6ef'};">${escHtml((def.land && def.land.roleName) || cls)} · ${escHtml(landName)}</span>
                            <span style="color:#ffbe44;font-weight:700;font-size:11.5px;white-space:nowrap;">${cost.toFixed(1)} PT</span>
                          </div>
                          <div class="mp-ac-item-sub" style="color:#7ae4ff;white-space:normal;">⚓ 항모전 전환: <b>${escHtml((def.naval && def.naval.roleName) || '')} (${escHtml(navName)})</b></div>
                          <div class="mp-ac-item-sub" style="white-space:normal;color:#b8d8cc;">최고 ${speedKmh}km/h · 장갑 ${escHtml(armorLbl)}(${hpVal}HP) · ${escHtml(wpnLbl)}</div>
                          <div class="mp-ac-item-sub" style="white-space:normal;color:#9df5b4;">★ ${escHtml(traits.join(' · ') || landDesc || navDesc)}</div>
                        </div>`;
                    }).join('')}
                  </div>
                `;
              }

              return `
                ${branchBar}
                <div class="mp-card-title">${isCostMode
                  ? `기체 선택 · 공군 ${budgetCapNow.toFixed(0)}점 코스트제 (내 최대 ${myMaxCost.toFixed(1)} PT)`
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
                          ? (rangeOk ? `선택 가능 (${a.gen.toFixed(1)} PT)` : `선택 시 아군 공군 코스트 초과 (최대 ${myMaxCost.toFixed(1)} PT)`)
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
              `;
            })()}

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

    modal.querySelectorAll('[data-set-branch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const branch = btn.getAttribute('data-set-branch') === 'SURFACE' ? 'SURFACE' : 'AIR';
        MP_STATE.selectedBranch = branch;
        sendWs({
          type: 'room:set_branch',
          branch,
          surfaceClass: MP_STATE.selectedSurfaceClass || 'MBT',
        });
      });
    });

    modal.querySelectorAll('[data-surface-cls]').forEach((item) => {
      item.addEventListener('click', () => {
        const cls = item.getAttribute('data-surface-cls') || 'MBT';
        MP_STATE.selectedBranch = 'SURFACE';
        MP_STATE.selectedSurfaceClass = cls;
        sendWs({
          type: 'room:set_branch',
          branch: 'SURFACE',
          surfaceClass: cls,
        });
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
      const tmEl = document.getElementById('mp-rule-timemode');
      const wmEl = document.getElementById('mp-rule-weathermode');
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
        timeMode: tmEl ? tmEl.value : undefined,
        weatherMode: wmEl ? wmEl.value : undefined,
      });
    };
    ['mp-rule-mode', 'mp-rule-max', 'mp-rule-basehp', 'mp-rule-kills', 'mp-rule-tickets', 'mp-rule-dist', 'mp-rule-terrain', 'mp-rule-bot', 'mp-rule-nofire', 'mp-rule-genlimit', 'mp-rule-presetlimit', 'mp-rule-timemode', 'mp-rule-weathermode'].forEach((id) => {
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
          const curW = typeof window.getActiveWorldRef === 'function' ? window.getActiveWorldRef() : null;
          const wasInMatch = !!(MP_STATE.inMatch || (curW && curW.isMultiplayer));
          if (typeof finishMvpCutscene === 'function') finishMvpCutscene(true);
          sendWs({ type: 'room:leave' });
          MP_STATE.room = null;
          MP_STATE.matchResult = null;
          MP_STATE.inMatch = false;
          MP_STATE.isAwacs = false;
          MP_STATE.respawnOpen = false;
          if (wasInMatch && typeof window.exitMultiplayerToHangar === 'function') {
            window.exitMultiplayerToHangar();
          }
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

  _MP.renderMpOverlay = renderMpOverlay;
  _MP.renderRespawnOverlay = renderRespawnOverlay;
  _MP.updateRespawnCountdownDom = updateRespawnCountdownDom;
})();
