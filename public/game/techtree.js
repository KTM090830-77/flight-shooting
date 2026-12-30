// ============================================================================
// techtree.js — 국가별 기체·무장 테크트리(Nation Tech Tree) 전술 격납고 UI 오버레이
// ============================================================================
(function initTechTreeUi() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  let overlayEl = null;
  let activeNation = 'usa';
  let selectedItem = { type: 'ac', id: 'f4e' }; // { type: 'ac' | 'wpn', id: string }
  let toastText = '';
  let toastTimer = null;
  let migrationBannerDismissed = false;
  let kpXferOpen = false;
  let kpXferFrom = 'usa';
  let kpXferTo = 'rus';

  const NODE_W = 176;
  const NODE_H = 74;
  const COL_GAP = 38;
  const ROW_GAP = 20;
  const PAD_X = 20;
  const PAD_Y = 38;
  const LANE_W = 90;
  const LANE_GAP = 14;

  function ensureStyles() {
    if (document.getElementById('tt-styles')) return;
    const st = document.createElement('style');
    st.id = 'tt-styles';
    st.textContent = `
      #tt-overlay {
        position: fixed; inset: 0; z-index: 45;
        background: rgba(4, 10, 14, 0.90);
        backdrop-filter: blur(6px);
        display: none; align-items: center; justify-content: center;
        font-family: Consolas, "Malgun Gothic", "Apple SD Gothic Neo", monospace;
        color: #dcebe4;
        user-select: none;
      }
      #tt-overlay.open { display: flex; }
      #tt-modal {
        width: min(1360px, 96vw);
        height: min(860px, 94vh);
        background: #071016;
        border: 1px solid rgba(84, 240, 160, 0.42);
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.78);
        display: flex; flex-direction: column;
        overflow: hidden;
      }
      .tt-header {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 12px 18px;
        background: #0c1820;
        border-bottom: 1px solid rgba(84, 240, 160, 0.24);
        flex-shrink: 0;
      }
      .tt-title-wrap { display: flex; align-items: baseline; gap: 12px; min-width: 0; }
      .tt-title { font-size: 16px; font-weight: 700; letter-spacing: 0.08em; color: #54f0a0; white-space: nowrap; }
      .tt-sub { font-size: 12px; color: #83a89d; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .tt-tabs {
        display: flex; align-items: center; gap: 6px;
        overflow-x: auto; flex-shrink: 1;
      }
      .tt-tab {
        padding: 6px 12px; font-size: 12px; font-weight: 700;
        background: #0e1d26; color: #96b5ab;
        border: 1px solid rgba(130, 175, 165, 0.25);
        cursor: pointer; white-space: nowrap;
        font-family: inherit; font-variant-numeric: tabular-nums;
        transition: background 120ms, border-color 120ms, color 120ms;
      }
      .tt-tab:hover { background: #142a36; color: #e2f5ec; }
      .tt-tab.active { background: #133128; color: #54f0a0; border-color: #54f0a0; }
      .tt-tab.boss.active { background: #331418; color: #ff6e6e; border-color: #ff5a5a; }
      .tt-tab-kp { margin-left: 6px; color: #f2b84b; font-size: 11px; }
      .tt-close {
        padding: 6px 12px; font-size: 12px; font-weight: 700;
        background: #1b272e; color: #cfe2dc;
        border: 1px solid rgba(180, 210, 200, 0.35);
        cursor: pointer; font-family: inherit; white-space: nowrap;
      }
      .tt-close:hover { background: #2d3e48; color: #fff; }
      .tt-statsbar {
        display: flex; align-items: center; justify-content: space-between; gap: 16px;
        padding: 9px 18px;
        background: #09141b;
        border-bottom: 1px solid rgba(84, 240, 160, 0.16);
        font-size: 12px; font-variant-numeric: tabular-nums;
        flex-shrink: 0;
      }
      .tt-stat-group { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
      .tt-kv-lbl { color: #7fa098; margin-right: 6px; }
      .tt-kv-val { color: #e6f5ee; font-weight: 700; }
      .tt-kv-kp { color: #f2b84b; font-size: 15px; font-weight: 700; }
      .tt-toast { color: #54f0a0; font-weight: 700; font-size: 12px; }
      .tt-mig-banner {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 7px 18px;
        background: rgba(242, 184, 75, 0.11);
        border-bottom: 1px solid rgba(242, 184, 75, 0.35);
        color: #f6d38b; font-size: 12px; flex-shrink: 0;
      }
      .tt-mig-dismiss {
        background: transparent; color: #f2b84b; border: 1px solid rgba(242, 184, 75, 0.45);
        padding: 2px 8px; cursor: pointer; font-family: inherit; font-size: 11px;
      }
      .tt-xfer-toggle {
        padding: 4px 10px; font-size: 11.5px; font-weight: 700; font-family: inherit;
        background: rgba(88, 200, 255, 0.12); color: #7ad8ff;
        border: 1px solid rgba(88, 200, 255, 0.48); cursor: pointer; white-space: nowrap;
      }
      .tt-xfer-toggle:hover, .tt-xfer-toggle.open { background: rgba(88, 200, 255, 0.25); color: #ffffff; }
      .tt-xfer-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
        padding: 8px 18px;
        background: #0a1822;
        border-bottom: 1px solid rgba(88, 200, 255, 0.30);
        font-size: 12px; font-variant-numeric: tabular-nums;
        flex-shrink: 0;
      }
      .tt-xfer-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .tt-xfer-sel {
        background: #0d202b; color: #e8f5ef;
        border: 1px solid rgba(130, 180, 195, 0.45);
        padding: 4px 8px; font-size: 12px; font-family: inherit; cursor: pointer;
      }
      .tt-xfer-btn {
        padding: 4px 10px; font-size: 11.5px; font-weight: 700; font-family: inherit;
        background: rgba(242, 184, 75, 0.16); color: #f2b84b;
        border: 1px solid rgba(242, 184, 75, 0.65); cursor: pointer;
      }
      .tt-xfer-btn:hover:not(:disabled) { background: #f2b84b; color: #071016; }
      .tt-xfer-btn:disabled { opacity: 0.36; cursor: not-allowed; }
      .tt-combined-strip {
        background: linear-gradient(135deg, rgba(16, 36, 56, 0.78), rgba(24, 18, 46, 0.72));
        border: 1px solid rgba(96, 210, 255, 0.52);
        padding: 12px 14px;
        display: flex; flex-direction: column; gap: 10px;
      }
      .tt-combined-bar-wrap {
        display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
        font-size: 12px; font-variant-numeric: tabular-nums;
      }
      .tt-combined-track {
        flex: 1 1 220px; height: 10px; background: #08121a;
        border: 1px solid rgba(96, 210, 255, 0.35); overflow: hidden;
      }
      .tt-combined-fill {
        height: 100%; background: linear-gradient(90deg, #38bdf8, #a78bfa, #54f0a0);
      }
      .tt-combined-plan {
        font-size: 11px; color: #a7d4e6; line-height: 1.5;
      }
      .tt-body {
        display: grid; grid-template-columns: minmax(0, 1.72fr) minmax(320px, 1fr);
        flex: 1 1 auto; min-height: 0;
      }
      @media (max-width: 960px) {
        .tt-body { grid-template-columns: 1fr; grid-template-rows: 1.1fr 1fr; }
      }
      .tt-tree-pane {
        position: relative;
        overflow: auto;
        background:
          linear-gradient(to right, rgba(84, 240, 160, 0.04) 1px, transparent 1px) 0 0 / 32px 32px,
          linear-gradient(to bottom, rgba(84, 240, 160, 0.04) 1px, transparent 1px) 0 0 / 32px 32px,
          #071016;
        border-right: 1px solid rgba(84, 240, 160, 0.18);
        padding: 16px;
        display: flex; flex-direction: column; gap: 18px;
      }
      .tt-sec-hdr {
        display: flex; align-items: center; justify-content: space-between;
        font-size: 11px; letter-spacing: 0.1em; color: #7da599;
        text-transform: uppercase; padding-bottom: 6px;
        border-bottom: 1px solid rgba(130, 180, 165, 0.18);
      }
      .tt-graph-stage {
        position: relative;
        flex-shrink: 0;
      }
      .tt-gen-hdr {
        position: absolute; top: 4px;
        width: ${NODE_W}px; height: 22px;
        display: flex; align-items: center; justify-content: space-between;
        padding: 0 4px; box-sizing: border-box;
        font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em;
        border-bottom: 1px solid rgba(130, 180, 165, 0.24);
        pointer-events: none;
      }
      .tt-gen-guide {
        position: absolute; top: 28px; bottom: 8px;
        width: 1px;
        background: rgba(130, 180, 165, 0.11);
        pointer-events: none;
      }
      .tt-svg {
        position: absolute; top: 0; left: 0; pointer-events: none; overflow: visible;
      }
      .tt-node {
        position: absolute;
        width: ${NODE_W}px; height: ${NODE_H}px;
        box-sizing: border-box;
        padding: 7px 9px;
        background: #0d1b24;
        border: 1px solid rgba(120, 155, 160, 0.30);
        cursor: pointer;
        display: flex; flex-direction: column; justify-content: space-between; gap: 2px;
        overflow: hidden;
        transition: border-color 120ms, background 120ms, transform 100ms;
      }
      .tt-node:hover { background: #132734; border-color: #79b8a8; }
      .tt-node.unlocked {
        background: #0d221c;
        border-color: rgba(84, 240, 160, 0.62);
      }
      .tt-node.available {
        background: #1d1b12;
        border-color: rgba(242, 184, 75, 0.72);
      }
      .tt-node.boss-locked {
        background: #1a1014;
        border-color: rgba(255, 90, 90, 0.48);
      }
      .tt-node.selected {
        outline: 2px solid #ffffff;
        outline-offset: 1px;
        z-index: 3;
      }
      .tt-node-top {
        display: flex; align-items: center; justify-content: space-between; gap: 4px;
        flex-shrink: 0; min-width: 0; line-height: 1.25;
      }
      .tt-node-name {
        font-size: 12px; font-weight: 700; color: #eaf7f1;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0;
      }
      .tt-lane-band {
        position: absolute; left: 0; right: 0;
        pointer-events: none;
        border-radius: 3px;
        box-sizing: border-box;
      }
      .tt-lane-band.navy {
        background: rgba(56, 232, 255, 0.048);
        border-top: 1px dashed rgba(56, 232, 255, 0.24);
        border-bottom: 1px dashed rgba(56, 232, 255, 0.16);
      }
      .tt-lane-band.air {
        background: rgba(140, 190, 175, 0.018);
        border-top: 1px solid rgba(130, 180, 165, 0.10);
      }
      .tt-lane-hdr {
        position: absolute;
        width: ${LANE_W}px;
        box-sizing: border-box;
        padding: 6px 8px;
        background: rgba(10, 22, 30, 0.88);
        border: 1px solid rgba(130, 180, 165, 0.22);
        border-left-width: 3px;
        display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 3px;
        pointer-events: none;
        z-index: 1;
      }
      .tt-lane-icon { font-size: 13px; line-height: 1; }
      .tt-lane-lbl { font-size: 11px; font-weight: 700; line-height: 1.25; white-space: nowrap; }
      .tt-lane-sub { font-size: 9.5px; color: #7fa098; letter-spacing: 0.04em; }
      .tt-node-badges {
        display: flex; align-items: center; gap: 3px; flex-shrink: 0;
      }
      .tt-node-carrier {
        font-size: 9.5px; font-weight: 700; color: #38e8ff;
        background: rgba(14, 58, 72, 0.85); border: 1px solid rgba(56, 232, 255, 0.55);
        padding: 0 3px; line-height: 1.35; flex-shrink: 0;
      }
      .tt-node-active {
        font-size: 9.5px; font-weight: 700; color: #071016; background: #54f0a0;
        padding: 1px 4px; flex-shrink: 0; white-space: nowrap;
      }
      .tt-node-role {
        font-size: 10.5px; color: #83a89d; line-height: 1.25; flex-shrink: 0;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .tt-node-foot {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        flex-shrink: 0; min-width: 0; line-height: 1.25;
        font-size: 10px; font-weight: 700; font-variant-numeric: tabular-nums;
        white-space: nowrap; overflow: hidden;
      }
      .tt-node-status {
        flex-shrink: 0; white-space: nowrap;
      }
      .tt-node-meta {
        min-width: 0; overflow: hidden; text-overflow: ellipsis;
        white-space: nowrap; text-align: right; color: #6c8b85;
      }
      .tt-st-open { color: #54f0a0; }
      .tt-st-buy  { color: #f2b84b; }
      .tt-st-lock { color: #7a9298; }
      .tt-st-boss { color: #ff6e6e; }

      .tt-boss-strip {
        background: rgba(34, 14, 18, 0.55);
        border: 1px solid rgba(255, 90, 90, 0.30);
        padding: 12px 14px;
        display: flex; flex-direction: column; gap: 10px;
      }
      .tt-boss-row { display: flex; flex-wrap: wrap; gap: 12px; }
      .tt-boss-card {
        position: relative; width: 216px; height: 74px;
      }
      .tt-boss-target-bar {
        display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
        font-size: 12px; color: #a7c5bc;
        padding: 8px 12px; background: #0c1820; border: 1px solid rgba(130, 175, 165, 0.22);
      }
      .tt-mini-btn {
        padding: 4px 9px; font-size: 11px; font-weight: 700;
        background: #10202a; color: #9db8b0; border: 1px solid rgba(130, 175, 165, 0.28);
        cursor: pointer; font-family: inherit;
      }
      .tt-mini-btn.active { background: #15352b; color: #54f0a0; border-color: #54f0a0; }

      .tt-side-pane {
        display: flex; flex-direction: column; min-height: 0;
        background: #0a151d;
      }
      .tt-wpn-section {
        flex: 1 1 54%; min-height: 0;
        display: flex; flex-direction: column;
        border-bottom: 1px solid rgba(84, 240, 160, 0.22);
        padding: 12px 16px;
      }
      .tt-wpn-list {
        flex: 1 1 auto; overflow-y: auto; margin-top: 8px;
        display: flex; flex-direction: column; gap: 6px;
        padding-right: 4px;
      }
      .tt-wpn-row {
        display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; align-items: center; gap: 8px;
        padding: 7px 9px;
        background: #0e1c25;
        border: 1px solid rgba(120, 155, 160, 0.22);
        cursor: pointer;
        transition: border-color 120ms, background 120ms;
      }
      .tt-wpn-row:hover { background: #142733; border-color: #7cb6a5; }
      .tt-wpn-row.unlocked { background: #0d201b; border-color: rgba(84, 240, 160, 0.42); }
      .tt-wpn-row.available { border-color: rgba(242, 184, 75, 0.55); }
      .tt-wpn-row.selected { outline: 1.5px solid #ffffff; }
      .tt-wpn-cat {
        font-size: 10px; font-weight: 700; text-align: center;
        padding: 2px 4px; color: #9ec0b5;
        border: 1px solid rgba(130, 175, 165, 0.28);
        background: #09131a;
      }
      .tt-wpn-name { font-size: 12px; font-weight: 700; color: #e8f5ef; }
      .tt-wpn-desc { font-size: 10.5px; color: #7fa098; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .tt-wpn-act {
        font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap;
      }
      .tt-wpn-buy-btn {
        padding: 4px 8px; font-size: 11px; font-weight: 700; font-family: inherit;
        background: rgba(242, 184, 75, 0.16); color: #f2b84b;
        border: 1px solid #f2b84b; cursor: pointer; font-variant-numeric: tabular-nums;
      }
      .tt-wpn-buy-btn:hover { background: #f2b84b; color: #071016; }

      .tt-detail-section {
        flex: 0 0 auto;
        padding: 14px 16px;
        background: #0c1820;
        display: flex; flex-direction: column; gap: 10px;
      }
      .tt-detail-hdr { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
      .tt-detail-name { font-size: 16px; font-weight: 700; color: #ffffff; }
      .tt-detail-role { font-size: 11.5px; color: #54f0a0; }
      .tt-detail-grid {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 12px;
        font-size: 11.5px; font-variant-numeric: tabular-nums;
        padding: 8px 10px; background: #081219; border: 1px solid rgba(130, 175, 165, 0.18);
      }
      .tt-detail-desc {
        font-size: 11.5px; line-height: 1.5; color: #b5cfc6;
        max-height: 68px; overflow-y: auto;
      }
      .tt-cta-row { display: flex; gap: 8px; }
      .tt-cta {
        flex: 1 1 auto; padding: 10px 14px;
        font-size: 13px; font-weight: 700; font-family: inherit;
        cursor: pointer; border: 1px solid transparent;
        font-variant-numeric: tabular-nums;
        transition: background 120ms, color 120ms;
      }
      .tt-cta.unlock { background: #f2b84b; color: #071016; border-color: #f2b84b; }
      .tt-cta.unlock:hover { background: #ffd278; }
      .tt-cta.equip { background: #54f0a0; color: #06140e; border-color: #54f0a0; }
      .tt-cta.equip:hover { background: #84ffbe; }
      .tt-cta.disabled {
        background: #142028; color: #7a9298; border-color: rgba(120, 155, 160, 0.25);
        cursor: not-allowed;
      }
      .tt-cta.boss-lock {
        background: #281317; color: #ff8e8e; border-color: rgba(255, 90, 90, 0.45);
        cursor: not-allowed;
      }
    `;
    document.head.appendChild(st);
  }

  function showToast(msg) {
    toastText = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastText = '';
      if (isTechTreeOpen()) renderTechTreeModal();
    }, 3200);
  }

  function playCue(freq, dur) {
    try {
      if (typeof beep === 'function') beep(freq, dur || 0.06, 0.04);
    } catch (e) {}
  }

  function getCurrentHangarAcKey() {
    try {
      if (typeof window.getCurrentHangarAcKey === 'function') return window.getCurrentHangarAcKey();
    } catch (e) {}
    return null;
  }

  function selectHangarAircraft(acKey) {
    if (typeof window.selectHangarAircraftByKey === 'function') {
      const ok = window.selectHangarAircraftByKey(acKey);
      if (ok) {
        playCue(840, 0.07);
        closeTechTreeModal();
        return;
      }
    }
    showToast('현재 선택된 미션에서는 출격 제한 기체입니다.');
    renderTechTreeModal();
  }

  function handleUnlockAc(acKey) {
    const res = unlockTreeAircraft(acKey);
    if (res && res.ok) {
      playCue(920, 0.08);
      const name = (AIRCRAFT[acKey] && AIRCRAFT[acKey].name) || acKey;
      const autoNote = (res.autoUnlocked && res.autoUnlocked.length)
        ? ` · ★ 7세대 ${res.autoUnlocked.map((k) => (AIRCRAFT[k] && AIRCRAFT[k].name) || k).join(', ')} 자동 해금!`
        : '';
      const dedMap = res.deduction || res.deductions;
      if (res.combined && dedMap) {
        const parts = Object.entries(dedMap)
          .filter(([, amt]) => amt > 0)
          .map(([nid, amt]) => {
            const nm = TECH_TREE_NATIONS.find((n) => n.id === nid);
            return `${nm ? nm.flag : nid}-${amt}`;
          }).join(' ');
        showToast(`합산 해금 완료: ${name} (-${res.spent} KP · ${parts})${autoNote}`);
      } else {
        showToast(`해금 완료: ${name} (-${res.spent} KP · 잔여 ${res.remain} KP)${autoNote}`);
      }
    } else {
      playCue(240, 0.08);
      showToast((res && res.reason) || '해금할 수 없습니다.');
    }
    renderTechTreeModal();
  }

  function handleTransferKp(receiveAmt) {
    if (typeof transferNationKillPoints !== 'function') return;
    const fromKp = (TECH_TREE_STATE.kp && TECH_TREE_STATE.kp[kpXferFrom]) || 0;
    const amt = receiveAmt === 'MAX' ? Math.floor(fromKp / 3) : Number(receiveAmt);
    const res = transferNationKillPoints(kpXferFrom, kpXferTo, amt);
    if (res && res.ok) {
      playCue(860, 0.07);
      const fMeta = TECH_TREE_NATIONS.find((n) => n.id === kpXferFrom) || { flag: '', name: kpXferFrom };
      const tMeta = TECH_TREE_NATIONS.find((n) => n.id === kpXferTo) || { flag: '', name: kpXferTo };
      showToast(`KP 전송 완료: ${fMeta.flag}${fMeta.name} -${res.spent} KP → ${tMeta.flag}${tMeta.name} +${res.received} KP`);
    } else {
      playCue(240, 0.08);
      showToast((res && res.reason) || 'KP를 전송할 수 없습니다.');
    }
    renderTechTreeModal();
  }

  function handleUnlockWpn(wpnId) {
    const res = unlockTreeWeapon(wpnId);
    if (res && res.ok) {
      playCue(880, 0.08);
      const found = findTechWeaponNode(wpnId);
      const name = (found && found.node && found.node.name) || wpnId;
      let syncMsg = '';
      if (res.syncedNations && res.syncedNations.length) {
        const syncedLabels = res.syncedNations.map((nid) => {
          const nm = TECH_TREE_NATIONS.find((n) => n.id === nid);
          return nm ? `${nm.flag}${nm.name}` : nid;
        }).join('·');
        syncMsg = ` · 공용 자동 연동(${syncedLabels})`;
      }
      showToast(`무장 해금: ${name} (-${res.spent} KP · 잔여 ${res.remain} KP)${syncMsg}`);
    } else {
      playCue(240, 0.08);
      showToast((res && res.reason) || '해금할 수 없습니다.');
    }
    renderTechTreeModal();
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderAcCard(node, currentHangarKey, isBossStrip, padLeft) {
    const ac = AIRCRAFT[node.key];
    if (!ac) return '';
    const unlocked = isTreeAircraftUnlocked(node.key);
    const chk = !unlocked ? canUnlockTreeAircraft(node.key) : { ok: false };
    const isSel = selectedItem.type === 'ac' && selectedItem.id === node.key;
    const isActiveHangar = currentHangarKey === node.key;
    const isCarrier = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(node.key);
    let cls = 'tt-node';
    if (isBossStrip) cls += ' tt-boss-card';
    if (unlocked) cls += ' unlocked';
    else if (node.bossKey) cls += ' boss-locked';
    else if (chk.ok) cls += ' available';
    if (isSel) cls += ' selected';

    const leftBase = padLeft != null ? padLeft : PAD_X;
    const left = leftBase + node.col * (NODE_W + COL_GAP);
    const top = PAD_Y + node.row * (NODE_H + ROW_GAP);
    const style = isBossStrip ? '' : `style="left:${left}px;top:${top}px;"`;

    let statusHtml = '';
    const isCombined = node.combinedCost > 0;
    const isAuto7g = Array.isArray(node.autoUnlockReqs) && node.autoUnlockReqs.length > 0;
    if (unlocked) {
      statusHtml = `<span class="tt-node-status tt-st-open">${node.starter ? '기본 해금' : node.bpTierReq ? `🎖 BP T${node.bpTierReq} 해금` : isAuto7g ? '★ 7G 자동 해금' : node.bossKey ? '★ 보스 해금' : isCombined ? '★ 합산 해금' : '● 해금됨'}</span>`;
    } else if (node.bpTierReq) {
      statusHtml = `<span class="tt-node-status tt-st-lock" style="color:#facc15;">🔒 BP T${node.bpTierReq}</span>`;
    } else if (isAuto7g) {
      const prog = typeof getAutoUnlockProgress === 'function' ? getAutoUnlockProgress(node.key) : { ownedCount: 0, total: node.autoUnlockReqs.length };
      statusHtml = `<span class="tt-node-status tt-st-lock" style="color:#38f2ff;">🔒 6G ${prog.ownedCount}/${prog.total}</span>`;
    } else if (node.bossKey) {
      statusHtml = `<span class="tt-node-status tt-st-boss">★ 보스 격추</span>`;
    } else if (isCombined) {
      statusHtml = chk.ok
        ? `<span class="tt-node-status tt-st-buy">🔓 합산 ${node.combinedCost} KP</span>`
        : `<span class="tt-node-status tt-st-lock">🔒 합산 ${node.combinedCost} KP</span>`;
    } else if (chk.ok) {
      statusHtml = `<span class="tt-node-status tt-st-buy">🔓 ${node.cost} KP</span>`;
    } else {
      statusHtml = `<span class="tt-node-status tt-st-lock">🔒 ${node.cost} KP</span>`;
    }

    const genMeta = (typeof getAircraftGenMeta === 'function')
      ? getAircraftGenMeta(node.key)
      : { short: (node.gen || '4') + 'G', color: '#7ad8ff' };
    const roleCls = (typeof getAircraftRoleClass === 'function')
      ? getAircraftRoleClass(node.key)
      : null;

    const wingTag = (typeof getWingPlanformSpec === 'function') ? getWingPlanformSpec(node.key) : null;
    const rawRadarGen = (typeof RADAR_PROFILE !== 'undefined' && RADAR_PROFILE[node.key]) ? RADAR_PROFILE[node.key].gen : '';
    const footRight = (ac.stealthLock && ac.stealthLock <= 8000)
      ? 'STEALTH'
      : (rawRadarGen && rawRadarGen !== 'NONE' ? rawRadarGen : '');
    const metaHtml = wingTag
      ? `<span style="color:${wingTag.color};">${escHtml(wingTag.badge)}</span>${footRight ? ` · ${escHtml(footRight)}` : ''}`
      : escHtml(footRight);
    const tipParts = [ac.name, `${genMeta.short}${roleCls ? ' · ' + roleCls.label : ''} · ${node.role || ''}`];
    if (isCarrier) tipParts.push('⚓ 함재기 (강화기어·어레스팅·저속양력)');
    if (wingTag) tipParts.push(wingTag.name);
    if (footRight) tipParts.push(footRight);
    return `
      <div class="${cls}" ${style} data-tt-ac="${escHtml(node.key)}" title="${escHtml(tipParts.join(' | '))}">
        <div class="tt-node-top">
          <span class="tt-node-name">${escHtml(ac.name)}</span>
          <span class="tt-node-badges">
            ${isCarrier ? '<span class="tt-node-carrier" title="함재기 · 강화기어·어레스팅·저속양력">⚓</span>' : ''}
            ${isActiveHangar ? '<span class="tt-node-active">선택중</span>' : ''}
          </span>
        </div>
        <div class="tt-node-role"><span style="color:${genMeta.color};font-weight:700;">${escHtml(genMeta.short)}</span>${roleCls ? ` · <span style="color:${roleCls.col};font-weight:700;">${escHtml(roleCls.label)}</span>` : ''} · ${escHtml(node.role || '')}</div>
        <div class="tt-node-foot">
          ${statusHtml}
          <span class="tt-node-meta">${metaHtml}</span>
        </div>
      </div>
    `;
  }

  function renderTreeGraph(nationId, currentHangarKey) {
    if (nationId === 'bp') {
      // 등록 대기 중인 시즌(전용 기체 미완성)의 기체는 시즌이 등록될 때까지 표시하지 않는다
      const bpNodes = Object.values(TECH_TREE_AIRCRAFT).filter((n) => n && (n.nation === 'bp' || !!n.bpTierReq)
        && (!n.bpSeasonId || typeof BP_SEASONS === 'undefined' || !!BP_SEASONS[n.bpSeasonId]));
      const tgt = TECH_TREE_STATE.bossKpTarget || 'usa';
      const _regNatIds = (typeof REGULAR_NATIONS !== 'undefined' && Array.isArray(REGULAR_NATIONS)) ? REGULAR_NATIONS : ['usa', 'rus', 'rok', 'eur', 'chn', 'jpn'];
      const natBtns = _regNatIds.map((nid) => {
        const nm = TECH_TREE_NATIONS.find((n) => n.id === nid);
        return `<button class="tt-mini-btn ${tgt === nid ? 'active' : ''}" data-tt-boss-target="${nid}">${nm.flag} ${nm.name}</button>`;
      }).join('');

      // 시즌별 자동 그룹화 (향후 시즌 추가 시에도 자동 반영)
      const bySeason = new Map();
      for (const n of bpNodes) {
        const sid = n.bpSeasonId || 'other';
        if (!bySeason.has(sid)) bySeason.set(sid, []);
        bySeason.get(sid).push(n);
      }
      const seasonStrips = [];
      for (const [sid, list] of bySeason.entries()) {
        list.sort((a, b) => (a.bpTierReq || 0) - (b.bpTierReq || 0));
        const sMeta = (typeof BP_SEASONS !== 'undefined' && BP_SEASONS[sid]) ? BP_SEASONS[sid] : null;
        const sTitle = sMeta
          ? `🎖 ${sMeta.code || ''} · ${sMeta.name || sid}${sMeta.subtitle ? ` (${sMeta.subtitle})` : ''}`
          : `🎖 배틀패스 (${sid})`;
        const curTier = (typeof bpGetSeasonTier === 'function') ? bpGetSeasonTier(sid) : 0;
        const maxTier = (sMeta && sMeta.maxTier) || 30;
        const openCnt = list.filter((n) => isTreeAircraftUnlocked(n.key)).length;
        seasonStrips.push(`
          <div class="tt-boss-strip" style="border-color:rgba(250,204,21,0.38); background:linear-gradient(135deg,rgba(32,26,10,0.58),rgba(14,22,30,0.68));">
            <div class="tt-sec-hdr">
              <span style="color:#facc15;">${escHtml(sTitle)} · 현재 TIER ${curTier}/${maxTier}</span>
              <span style="color:${openCnt === list.length ? '#54f0a0' : '#facc15'};">${openCnt} / ${list.length} UNLOCKED</span>
            </div>
            <div class="tt-boss-row">${list.map((n) => renderAcCard(n, currentHangarKey, true)).join('')}</div>
          </div>
        `);
      }

      return `
        <div class="tt-boss-target-bar">
          <span>🎖 배틀패스 기체 출격 시 획득 KP 적립 대상 국가:</span>
          ${natBtns}
        </div>
        ${seasonStrips.join('')}
      `;
    }

    if (nationId === 'boss') {
      const adf11fNode = TECH_TREE_AIRCRAFT.adf11f;
      const x02sNode = TECH_TREE_AIRCRAFT.x02s;
      const fictional = ['x40', 'cfa44', 'pwmk1', 'adfx02'].map((k) => TECH_TREE_AIRCRAFT[k]).filter(Boolean);
      const realBosses = ['f22', 'su35', 'su57'].map((k) => TECH_TREE_AIRCRAFT[k]).filter(Boolean);
      const tgt = TECH_TREE_STATE.bossKpTarget || 'usa';
      const _regNatIds = (typeof REGULAR_NATIONS !== 'undefined' && Array.isArray(REGULAR_NATIONS)) ? REGULAR_NATIONS : ['usa', 'rus', 'rok', 'eur', 'chn', 'jpn'];
      const natBtns = _regNatIds.map((nid) => {
        const nm = TECH_TREE_NATIONS.find((n) => n.id === nid);
        return `<button class="tt-mini-btn ${tgt === nid ? 'active' : ''}" data-tt-boss-target="${nid}">${nm.flag} ${nm.name}</button>`;
      }).join('');

      let adf11fStripHtml = '';
      if (adf11fNode && typeof getAutoUnlockProgress === 'function') {
        const aOpen = isTreeAircraftUnlocked('adf11f');
        const prog = getAutoUnlockProgress('adf11f');
        const pct = Math.min(100, Math.round((prog.ownedCount / Math.max(1, prog.total)) * 100));
        const reqChips = prog.reqs.map((r) => (
          `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 7px;font-size:11px;font-weight:700;border:1px solid ${r.unlocked ? 'rgba(84,240,160,0.65)' : 'rgba(130,180,190,0.3)'};background:${r.unlocked ? 'rgba(20,56,42,0.85)' : 'rgba(12,24,34,0.85)'};color:${r.unlocked ? '#54f0a0' : '#8aa7b3'};">${r.unlocked ? '✓' : '○'} ${escHtml(r.name)}</span>`
        )).join(' ');
        adf11fStripHtml = `
          <div class="tt-combined-strip" style="border-color:rgba(56,242,255,0.45);background:linear-gradient(135deg,rgba(12,38,52,0.78),rgba(28,16,44,0.68));">
            <div class="tt-sec-hdr">
              <span style="color:#38f2ff;">★ 7세대 궁극 자동 해금 슈퍼기 (ADF-11F Raven · 0 KP)</span>
              <span style="color:${aOpen ? '#54f0a0' : '#38f2ff'};">${aOpen ? 'UNLOCKED' : `필수 6세대 ${prog.ownedCount} / ${prog.total} (${pct}%)`}</span>
            </div>
            <div class="tt-boss-row" style="align-items:center;">
              ${renderAcCard(adf11fNode, currentHangarKey, true)}
              <div style="flex:1 1 280px;display:flex;flex-direction:column;gap:8px;">
                <div class="tt-combined-bar-wrap">
                  <span style="color:#bfefff;">6세대 달성도</span>
                  <div class="tt-combined-track"><div class="tt-combined-fill" style="width:${aOpen ? 100 : pct}%;background:linear-gradient(90deg,#38f2ff,#c084fc);"></div></div>
                  <strong style="color:#38f2ff;">${prog.ownedCount} / ${prog.total}</strong>
                  ${aOpen ? `<button class="tt-mini-btn active" data-tt-equip="adf11f">▶ ADF-11F 출격 선택</button>` : ''}
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;">${reqChips}</div>
                <div class="tt-combined-plan">${aOpen ? '✓ 자동 해금 완료 · 고정 PLSL 펄스 레이저 · PLSL Weapon UAV / ZOI-TLS / QAAM · RAW-F 코어 분리' : '현실 6세대 4종(F-47·PAK-DP·GCAP·J-50)과 X-02S Strike Wyvern 전원 해금 시 0 KP 자동 해금됩니다.'}</div>
              </div>
            </div>
          </div>
        `;
      }

      let x02sStripHtml = '';
      if (x02sNode) {
        const xOpen = isTreeAircraftUnlocked('x02s');
        const totalKp = typeof getTotalNationKp === 'function' ? getTotalNationKp() : 0;
        const needKp = x02sNode.combinedCost || 350;
        const pct = Math.min(100, Math.round((totalKp / Math.max(1, needKp)) * 100));
        const plan = typeof planCombinedKpDeduction === 'function' ? planCombinedKpDeduction(needKp) : { ok: false, plan: {} };
        const dedObj = plan.plan || plan.deductions || {};
        const planParts = _regNatIds
          .map((nid) => {
            const nm = TECH_TREE_NATIONS.find((n) => n.id === nid);
            const cur = (TECH_TREE_STATE.kp && TECH_TREE_STATE.kp[nid]) || 0;
            const ded = dedObj[nid] || 0;
            return `${nm.flag}${nm.name} ${cur}${ded > 0 ? `(-${ded})` : ''}`;
          }).join(' · ');
        x02sStripHtml = `
          <div class="tt-combined-strip">
            <div class="tt-sec-hdr">
              <span style="color:#7ad8ff;">★ 전 국가 통합 킬 포인트 해금 6세대 슈퍼기 (X-02S Strike Wyvern)</span>
              <span style="color:${xOpen ? '#54f0a0' : totalKp >= needKp ? '#f2b84b' : '#7ad8ff'};">${xOpen ? 'UNLOCKED' : `${totalKp} / ${needKp} KP (${pct}%)`}</span>
            </div>
            <div class="tt-boss-row" style="align-items:center;">
              ${renderAcCard(x02sNode, currentHangarKey, true)}
              <div style="flex:1 1 280px;display:flex;flex-direction:column;gap:8px;">
                <div class="tt-combined-bar-wrap">
                  <span>전 국가 보유 KP 합산</span>
                  <div class="tt-combined-track"><div class="tt-combined-fill" style="width:${xOpen ? 100 : pct}%;"></div></div>
                  <strong style="color:#f2b84b;">${totalKp} / ${needKp} KP</strong>
                  ${!xOpen ? `<button class="tt-xfer-btn" data-tt-action-buy-ac="x02s" ${plan.ok ? '' : 'disabled'}>🔓 합산 ${needKp} KP 해금</button>` : `<button class="tt-mini-btn active" data-tt-equip="x02s">▶ X-02S 출격 선택</button>`}
                </div>
                <div class="tt-combined-plan">${xOpen ? '✓ 해금 완료 · Arclight EML / Darkfire BVRAAM / Starfire ASM · 스위치블레이드 전진익' : `차감 예정(최다 보유국 우선 균등): ${escHtml(planParts)}`}</div>
              </div>
            </div>
          </div>
        `;
      }

      return `
        <div class="tt-boss-target-bar">
          <span>★ 보스·특수 6·7세대기 출격 시 획득 KP 적립 대상 국가:</span>
          ${natBtns}
        </div>
        ${adf11fStripHtml}
        ${x02sStripHtml}
        <div class="tt-boss-strip">
          <div class="tt-sec-hdr"><span style="color:#ff8a8a;">★ 가상 슈퍼플레인 (SP / 에이스 보스 격추 영구 해금)</span><span>${fictional.filter((n) => isTreeAircraftUnlocked(n.key)).length} / ${fictional.length}</span></div>
          <div class="tt-boss-row">${fictional.map((n) => renderAcCard(n, currentHangarKey, true)).join('')}</div>
        </div>
        <div class="tt-boss-strip" style="border-color:rgba(242,184,75,0.34); background:rgba(26,22,12,0.45);">
          <div class="tt-sec-hdr"><span style="color:#f2b84b;">★ 대표 현실 에이스 보스기 (소속 국가 트리 연동 · 보스 격추 해금)</span><span>${realBosses.filter((n) => isTreeAircraftUnlocked(n.key)).length} / ${realBosses.length}</span></div>
          <div class="tt-boss-row">${realBosses.map((n) => renderAcCard(n, currentHangarKey, true)).join('')}</div>
        </div>
      `;
    }

    const allNodes = Object.values(TECH_TREE_AIRCRAFT).filter((n) => n.nation === nationId);
    const treeNodes = allNodes.filter((n) => !n.bossKey);
    const bossNodes = allNodes.filter((n) => !!n.bossKey);

    let maxCol = 0, maxRow = 0;
    for (const n of treeNodes) {
      if (n.col > maxCol) maxCol = n.col;
      if (n.row > maxRow) maxRow = n.row;
    }
    const rawLanes = (typeof TECH_TREE_SWIMLANES !== 'undefined' && Array.isArray(TECH_TREE_SWIMLANES[nationId]))
      ? TECH_TREE_SWIMLANES[nationId].filter((ln) => ln.service !== 'BOSS' && ln.rowStart <= maxRow)
      : [];
    const padLeft = rawLanes.length ? (PAD_X + LANE_W + LANE_GAP) : PAD_X;
    const stageW = padLeft + PAD_X + (maxCol + 1) * NODE_W + maxCol * COL_GAP;
    const stageH = PAD_Y * 2 + (maxRow + 1) * NODE_H + maxRow * ROW_GAP;

    // 역할군·함재기 스윔레인 행 배경 및 좌측 헤더 생성
    const laneHtmls = [];
    for (const lane of rawLanes) {
      const r0 = lane.rowStart;
      const r1 = Math.min(lane.rowEnd, maxRow);
      const top = PAD_Y + r0 * (NODE_H + ROW_GAP) - 7;
      const h = (r1 - r0 + 1) * NODE_H + (r1 - r0) * ROW_GAP + 14;
      const isNavy = lane.service === 'NAVY';
      laneHtmls.push(`<div class="tt-lane-band ${isNavy ? 'navy' : 'air'}" style="top:${top}px;height:${h}px;"></div>`);
      laneHtmls.push(`
        <div class="tt-lane-hdr" style="left:${PAD_X - 6}px;top:${top + 2}px;height:${Math.max(48, h - 4)}px;border-left-color:${lane.color};">
          <div class="tt-lane-lbl" style="color:${lane.color};"><span class="tt-lane-icon">${escHtml(lane.icon || '')}</span> ${escHtml(lane.label)}</div>
          <div class="tt-lane-sub">${isNavy ? 'CARRIER · 해군' : 'LAND · 공군'}</div>
        </div>
      `);
    }

    // SVG orthogonal connector paths
    const paths = [];
    for (const child of treeNodes) {
      for (let pi = 0; pi < (child.prereq || []).length; pi++) {
        const pk = child.prereq[pi];
        const parent = TECH_TREE_AIRCRAFT[pk];
        if (!parent || parent.nation !== nationId) continue;
        const x1 = padLeft + parent.col * (NODE_W + COL_GAP) + NODE_W;
        const y1 = PAD_Y + parent.row * (NODE_H + ROW_GAP) + NODE_H / 2;
        const x2 = padLeft + child.col * (NODE_W + COL_GAP);
        const y2 = PAD_Y + child.row * (NODE_H + ROW_GAP) + NODE_H / 2 + (child.prereqMode === 'ANY' && child.prereq.length > 1 ? (pi === 0 ? -8 : 8) : 0);
        const midX = x1 + Math.floor(COL_GAP * (child.prereqMode === 'ANY' && pi > 0 ? 0.62 : 0.45));
        const bothOpen = isTreeAircraftUnlocked(parent.key) && isTreeAircraftUnlocked(child.key);
        const parentOpen = isTreeAircraftUnlocked(parent.key);
        const stroke = bothOpen ? '#54f0a0' : parentOpen ? 'rgba(242, 184, 75, 0.80)' : 'rgba(120, 155, 165, 0.34)';
        const sw = bothOpen ? 2.2 : 1.5;
        const dash = (child.prereqMode === 'ANY' && !bothOpen) ? ' stroke-dasharray="5 3"' : '';
        paths.push(`<path d="M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash} />`);
        paths.push(`<circle cx="${x2 - 2}" cy="${y2}" r="3" fill="${stroke}" />`);
      }
    }

    // 세대별 열 헤더 및 수직 가이드라인 생성
    const colGenMap = {};
    for (const n of treeNodes) {
      if (!colGenMap[n.col]) colGenMap[n.col] = new Set();
      colGenMap[n.col].add(typeof n.genIdx === 'number' ? n.genIdx : 1);
    }
    const colHeaders = [];
    for (let c = 0; c <= maxCol; c++) {
      const gens = Array.from(colGenMap[c] || []).sort((a, b) => a - b);
      if (!gens.length) continue;
      const hiIdx = gens[gens.length - 1];
      const tierMeta = (typeof GEN_TIERS !== 'undefined' && GEN_TIERS[hiIdx]) || { label: '4세대', short: '4G', color: '#7ad8ff' };
      const label = gens.length === 1
        ? tierMeta.label
        : gens.map((g) => (typeof GEN_TIERS !== 'undefined' && GEN_TIERS[g] ? GEN_TIERS[g].short : g)).join(' / ');
      const left = padLeft + c * (NODE_W + COL_GAP);
      colHeaders.push(`<div class="tt-gen-hdr" style="left:${left}px;color:${tierMeta.color};border-bottom-color:${tierMeta.color}44;"><span>${escHtml(label)}</span><span style="opacity:0.65;">TIER ${c + 1}</span></div>`);
      if (c > 0) {
        const gx = left - Math.floor(COL_GAP * 0.5);
        colHeaders.push(`<div class="tt-gen-guide" style="left:${gx}px;"></div>`);
      }
    }

    const bossStripHtml = bossNodes.length ? `
      <div class="tt-boss-strip">
        <div class="tt-sec-hdr"><span style="color:#ff8a8a;">★ 에이스 보스 격추 전용 해금 기체 (KP 소모 불가)</span><span>${bossNodes.filter((n) => isTreeAircraftUnlocked(n.key)).length} / ${bossNodes.length}</span></div>
        <div class="tt-boss-row">${bossNodes.map((n) => renderAcCard(n, currentHangarKey, true)).join('')}</div>
      </div>
    ` : '';

    return `
      <div>
        <div class="tt-sec-hdr">
          <span>AIRCRAFT DEVELOPMENT TREE (3세대 → 4세대 → 4.5세대 → 5세대 → 6세대 · ✈ 공군 / ⚓ 해군 함재기 라인 분리)</span>
          <span>${treeNodes.filter((n) => isTreeAircraftUnlocked(n.key)).length} / ${treeNodes.length} UNLOCKED</span>
        </div>
        <div class="tt-graph-stage" style="width:${stageW}px;height:${stageH}px;">
          ${laneHtmls.join('')}
          ${colHeaders.join('')}
          <svg class="tt-svg" width="${stageW}" height="${stageH}">${paths.join('')}</svg>
          ${treeNodes.map((n) => renderAcCard(n, currentHangarKey, false, padLeft)).join('')}
        </div>
      </div>
      ${bossStripHtml}
    `;
  }

  function renderWeaponList(nationId) {
    if (nationId === 'bp') {
      return `<div style="padding:18px 4px; color:#d8d0a8; font-size:12px; line-height:1.6;">
        배틀패스(BP) 전용 기체는 각 시즌 목표 티어 달성 시 영구 해금되며, 국가별 정규 테크트리와 분리되어 관리됩니다.<br><br>
        현실 실험기(F-15S/MTD, F-16XL 등)는 실기 탑재 무장을, 가상 슈퍼플레인(XFA-27, ADF-01 등)은 해금 즉시 전용 무장(QAAM, Darkfire BVRAAM, ZOI-TLS, FAEB 등)을 제한 없이 운용할 수 있습니다.
      </div>`;
    }
    const list = TECH_TREE_WEAPONS[nationId] || [];
    if (!list.length) {
      return `<div style="padding:18px 4px; color:#7fa098; font-size:12px; line-height:1.6;">
        보스·특수 슈퍼플레인(X-02S, X-40, CFA-44, PW-Mk.I, ADFX-02)은 기체 해금 즉시 고유 특수 무장(Arclight EML, Darkfire BVRAAM, Starfire ASM, TLS, ADMM, MPBM 등)을 제한 없이 운용합니다.<br><br>
        현실 국가 보스기(F-22A, Su-35S, Su-57)는 소속 국가(미국·러시아)의 무장 트리를 공유합니다.
      </div>`;
    }
    return list.map((w) => {
      const open = isTreeWeaponUnlocked(w.id);
      const chk = !open ? canUnlockTreeWeapon(w.id) : { ok: false };
      const isSel = selectedItem.type === 'wpn' && selectedItem.id === w.id;
      let cls = 'tt-wpn-row';
      if (open) cls += ' unlocked';
      else if (chk.ok) cls += ' available';
      if (isSel) cls += ' selected';

      const sibs = (typeof getSharedWeaponSiblings === 'function' && w.sharedKey)
        ? getSharedWeaponSiblings(w.id).filter((s) => s.nation !== nationId)
        : [];
      const sharedTag = sibs.length
        ? `<span style="margin-left:6px;font-size:10px;font-weight:700;color:#58c8ff;">공용</span>`
        : '';

      let rightHtml = '';
      if (open) {
        rightHtml = `<span class="tt-wpn-act tt-st-open">${w.starter ? '기본' : (sibs.length ? '공용 연동' : '해금됨')}</span>`;
      } else if (chk.ok) {
        rightHtml = `<button class="tt-wpn-buy-btn" data-tt-buy-wpn="${escHtml(w.id)}">${w.cost} KP 해금</button>`;
      } else {
        rightHtml = `<span class="tt-wpn-act tt-st-lock">🔒 ${w.cost} KP</span>`;
      }

      return `
        <div class="${cls}" data-tt-wpn="${escHtml(w.id)}">
          <span class="tt-wpn-cat">${escHtml(w.cat)}</span>
          <div style="min-width:0;">
            <div class="tt-wpn-name">${escHtml(w.name)}${sharedTag}</div>
            <div class="tt-wpn-desc">${escHtml(w.desc)}</div>
          </div>
          ${rightHtml}
        </div>
      `;
    }).join('');
  }

  function renderDetailPanel() {
    if (selectedItem.type === 'wpn') {
      const found = findTechWeaponNode(selectedItem.id);
      if (!found) return '';
      const { nation, node } = found;
      const natMeta = TECH_TREE_NATIONS.find((n) => n.id === nation) || { flag: '', name: nation };
      const open = isTreeWeaponUnlocked(node.id);
      const chk = !open ? canUnlockTreeWeapon(node.id) : { ok: false };
      const sibs = (typeof getSharedWeaponSiblings === 'function' && node.sharedKey)
        ? getSharedWeaponSiblings(node.id)
        : [];
      const sharedLineHtml = sibs.length > 1
        ? `<div style="grid-column:1 / -1;"><span class="tt-kv-lbl">공용 연동</span><span class="tt-kv-val" style="color:#58c8ff;">${sibs.map((s) => {
            const nm = TECH_TREE_NATIONS.find((n) => n.id === s.nation);
            return escHtml(nm ? `${nm.flag} ${nm.name}` : s.nation);
          }).join(' · ')}</span> <span style="color:#7fa098;font-size:10.5px;">· 한 국가 해금 시 중복 KP 없이 자동 공유</span></div>`
        : '';
      let ctaHtml = '';
      if (open) {
        const doneLbl = sibs.length > 1
          ? '✓ 해금 완료 (공용 연동 · 전 호환 국가 기체에 자동 적용)'
          : `✓ 해금 완료 (${natMeta.name} 호환 기체에 자동 적용)`;
        ctaHtml = `<button class="tt-cta disabled" disabled>${escHtml(doneLbl)}</button>`;
      } else if (chk.ok) {
        ctaHtml = `<button class="tt-cta unlock" data-tt-action-buy-wpn="${escHtml(node.id)}">🔓 ${node.cost} KP로 무장 해금</button>`;
      } else {
        ctaHtml = `<button class="tt-cta disabled" disabled>${escHtml(chk.reason || '해금 불가')}</button>`;
      }
      return `
        <div class="tt-detail-hdr">
          <span class="tt-detail-name">${escHtml(node.name)}</span>
          <span class="tt-detail-role">${escHtml(natMeta.flag + ' ' + natMeta.name + ' · ' + node.cat)}</span>
        </div>
        <div class="tt-detail-grid">
          <div><span class="tt-kv-lbl">해금 비용</span><span class="tt-kv-val">${node.starter ? '기본 제공' : node.cost + ' KP'}</span></div>
          <div><span class="tt-kv-lbl">보유 포인트</span><span class="tt-kv-val" style="color:#f2b84b;">${TECH_TREE_STATE.kp[nation] || 0} KP</span></div>
          ${sharedLineHtml}
        </div>
        <div class="tt-detail-desc">${escHtml(node.desc)} — 해금 즉시 호환되는 모든 기체 로드아웃과 커스텀 파일런에 자동 적용됩니다.</div>
        <div class="tt-cta-row">${ctaHtml}</div>
      `;
    }

    const node = TECH_TREE_AIRCRAFT[selectedItem.id] || TECH_TREE_AIRCRAFT.f4e || TECH_TREE_AIRCRAFT.f16;
    const ac = AIRCRAFT[node.key];
    if (!ac) return '';
    const open = isTreeAircraftUnlocked(node.key);
    const chk = !open ? canUnlockTreeAircraft(node.key) : { ok: false };
    const radar = (typeof RADAR_PROFILE !== 'undefined' && RADAR_PROFILE[node.key]) || { gen: 'MECH', radar: 'STD' };
    const genMeta = (typeof getAircraftGenMeta === 'function')
      ? getAircraftGenMeta(node.key)
      : { label: (node.gen || '4') + '세대', color: '#7ad8ff' };
    const thrustK = Math.round((ac.wetN || 0) / LBF / 100) / 10;
    const flavorArr = (typeof AC_FLAVOR !== 'undefined' && AC_FLAVOR[node.key]) || [];
    const descText = flavorArr.length ? flavorArr[0] : (ac.desc || '');

    let ctaHtml = '';
    if (open) {
      ctaHtml = `<button class="tt-cta equip" data-tt-equip="${escHtml(node.key)}">▶ 출격 기체로 선택 (SELECT)</button>`;
    } else if (Array.isArray(node.autoUnlockReqs) && node.autoUnlockReqs.length) {
      ctaHtml = `<button class="tt-cta disabled" disabled style="color:#38f2ff;border-color:rgba(56,242,255,0.4);">★ ${escHtml(chk.reason || '필수 6세대 5기 전원 해금 시 자동 해금')}</button>`;
    } else if (node.bossKey) {
      ctaHtml = `<button class="tt-cta boss-lock" disabled>★ ${escHtml(node.bossHint || '보스 격추 시 해금')}</button>`;
    } else if (node.combinedCost > 0) {
      if (chk.ok) {
        ctaHtml = `<button class="tt-cta unlock" data-tt-action-buy-ac="${escHtml(node.key)}">🔓 전 국가 합산 ${node.combinedCost} KP로 해금</button>`;
      } else {
        ctaHtml = `<button class="tt-cta disabled" disabled>${escHtml(chk.reason || `전 국가 합산 ${node.combinedCost} KP 필요`)}</button>`;
      }
    } else if (chk.ok) {
      ctaHtml = `<button class="tt-cta unlock" data-tt-action-buy-ac="${escHtml(node.key)}">🔓 ${node.cost} KP로 기체 해금</button>`;
    } else {
      ctaHtml = `<button class="tt-cta disabled" disabled>${escHtml(chk.reason || '해금 불가')}</button>`;
    }

    const dl = (typeof getAircraftDatalink === 'function')
      ? getAircraftDatalink(node.key)
      : { id: 'LINK16', name: 'Link-16', color: '#54f0a0', desc: '' };
    const dlSub = (dl.id !== 'NONE' && ac.noRadar) ? ' (수신 전용)' : '';
    const rwrSpec = (typeof getAircraftRwrSpec === 'function')
      ? getAircraftRwrSpec(node.key)
      : { type: 'DIGITAL', model: 'DIGITAL RWR' };
    const rwrColor = (rwrSpec.type === 'NONE' || rwrSpec.noRwr) ? '#f28b78' : rwrSpec.type === 'DIGITAL' ? '#7ad8ff' : rwrSpec.type === 'WEST_ANALOG' ? '#9be88a' : '#f2b84b';
    const rwrTag = (rwrSpec.type === 'NONE' || rwrSpec.noRwr) ? '미탑재' : rwrSpec.type === 'DIGITAL' ? '디지털' : rwrSpec.type === 'WEST_ANALOG' ? '서방 구형 CRT (±15°·미식별)' : (rwrSpec.permanentAnalog ? '구형 아날로그 고정' : '아날로그 (마스터리 개량 가능)');
    const roleCls = (typeof getAircraftRoleClass === 'function')
      ? getAircraftRoleClass(node.key)
      : { label: '다목적기', col: '#7ad8ff' };
    const isCarrier = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(node.key);
    const traitParts = [];
    if (isCarrier) traitParts.push('⚓ 함재기 (강화기어·어레스팅·저속양력)');
    if (typeof getFlapTierLabel === 'function') traitParts.push(getFlapTierLabel(ac));
    if (typeof hasTfrSystem === 'function' && hasTfrSystem(ac)) traitParts.push('TFR 지형추적(지도 경로 자동 비행)');
    if (typeof isCcrpBomberAc === 'function' && isCcrpBomberAc(ac)) traitParts.push('CCRP 자동폭격');
    if (ac.hasTgp) traitParts.push((ac.tgpName || 'TGP') + ' 포드');
    if (typeof isAttackAc === 'function' && isAttackAc(ac)) traitParts.push('공격기 장갑·지면효과');
    if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc) && STORES.internalAc.includes(node.key)) traitParts.push('내부무장창');
    if (typeof ENERGY_FIGHT_PROFILE !== 'undefined' && ENERGY_FIGHT_PROFILE[node.key]) traitParts.push(ENERGY_FIGHT_PROFILE[node.key].label);

    if (ac.hasViff) {
      traitParts.push(ac.viffMode === 'COMBAT_VIFF' ? '전속도 실전 VIFF(98° 역추력)' : `STOVL 수직이착륙(${ac.viffMaxKt || 200}kt 이하 제한)`);
    }
    if (ac.hasThrustReverser) traitParts.push('역추력 착륙 제동(2.6×·후진 택싱)');
    if ((ac.resupplyMul || 1) > 1.05) traitParts.push(`Bas 90 고속 보급(-${Math.round((1 - 1 / ac.resupplyMul) * 100)}%)`);
    const sigSpec = (typeof getSignatureManeuverForAc === 'function') ? getSignatureManeuverForAc(node.key) : null;
    if (sigSpec) traitParts.push(`고유 기동: ${sigSpec.shortName}`);
    const orPrereqHtml = (node.prereqMode === 'ANY' && Array.isArray(node.prereq) && node.prereq.length > 1)
      ? `<div style="grid-column:1 / -1;"><span class="tt-kv-lbl">선행 해금 (OR)</span><span class="tt-kv-val" style="color:#54f0a0;">${escHtml(node.prereq.map((pk) => (AIRCRAFT[pk] && AIRCRAFT[pk].name) || pk).join(' 또는 '))}</span> <span style="color:#7fa098;font-size:10.5px;">· 중 1기만 해금 시 해금 가능</span></div>`
      : '';

    const radarSpec = (typeof getRadarProfile === 'function') ? getRadarProfile(ac) : radar;
    const radarTraits = [];
    if (radarSpec && radarSpec.detRangeM) radarTraits.push(`탐지 ${Math.round(radarSpec.detRangeM / 1000)}km`);
    if (radarSpec && radarSpec.lockRangeM) radarTraits.push(`락온 ${Math.round(radarSpec.lockRangeM / 1000)}km`);
    if (radarSpec && radarSpec.fovDeg) radarTraits.push(`±${radarSpec.fovDeg}°`);
    if (radarSpec && radarSpec.lpi) radarTraits.push('LPI 저피탐');
    if (radarSpec && radarSpec.noTws) radarTraits.push('TWS 미지원');
    if (radarSpec && (radarSpec.lookDownMul || 1) < 0.85) radarTraits.push(`룩다운 ${Math.round(radarSpec.lookDownMul * 100)}%`);
    if (radarSpec && (radarSpec.stealthDetMul || 1) > 1.08) radarTraits.push(`대스텔스 ×${radarSpec.stealthDetMul.toFixed(2)}`);

    const wingSpec = (typeof getWingPlanformSpec === 'function') ? getWingPlanformSpec(node.key) : null;
    const g6Spec = (typeof getGen6TraitSpec === 'function') ? getGen6TraitSpec(node.key) : null;

    return `
      <div class="tt-detail-hdr">
        <span class="tt-detail-name">${escHtml(ac.name)}${isCarrier ? ' <span style="color:#38e8ff;font-size:12px;font-weight:700;">⚓ 함재기</span>' : ''}</span>
        <span class="tt-detail-role"><span style="color:${genMeta.color};">${escHtml(genMeta.label)}</span> · <span style="color:${roleCls.col};font-weight:700;">${escHtml(roleCls.label)}</span> · ${escHtml(node.role || '')}</span>
      </div>
      <div class="tt-detail-grid">
        <div><span class="tt-kv-lbl">최대 추력</span><span class="tt-kv-val">${thrustK.toFixed(1)}k lbf</span></div>
        <div><span class="tt-kv-lbl">레이더</span><span class="tt-kv-val">${escHtml(radar.radar)} (${escHtml(radar.gen)})</span></div>
        <div><span class="tt-kv-lbl">FCS G한계 / HP</span><span class="tt-kv-val">${ac.fcsG}G / ${ac.hp}</span></div>
        <div><span class="tt-kv-lbl">내장 기관포</span><span class="tt-kv-val">${ac.gun > 0 ? escHtml((ac.gunName || '20mm') + ' ' + (ac.isLaserGun ? '(무제한)' : ac.gun)) : '없음'}</span></div>
        ${orPrereqHtml}
        ${wingSpec ? `<div style="grid-column:1 / -1;"><span class="tt-kv-lbl">익형 공력</span><span class="tt-kv-val" style="color:${wingSpec.color};font-weight:700;">${escHtml(wingSpec.name)}</span> <span style="color:#b7dfd5;font-size:10.5px;">· + ${escHtml(wingSpec.pros)}</span><div style="color:#e6a3a3;font-size:10.5px;margin-top:2px;">− ${escHtml(wingSpec.cons)}</div></div>` : ''}
        ${g6Spec ? `<div style="grid-column:1 / -1;border:1px solid rgba(192,132,252,0.35);background:rgba(36,22,52,0.45);padding:5px 7px;border-radius:4px;"><div style="color:#d8b4fe;font-weight:700;font-size:11px;">★ 6세대 고유 특성: ${escHtml(g6Spec.name)} <span style="color:#94a3b8;font-weight:400;">(자동 적응 기본 · [N]키 수동 전환)</span></div><div style="font-size:10.5px;margin-top:2px;"><span style="color:${g6Spec.modeA.color};font-weight:700;">${escHtml(g6Spec.modeA.label)}</span>: <span style="color:#d4ede7;">${escHtml(g6Spec.modeA.desc)}</span></div><div style="font-size:10.5px;margin-top:1px;"><span style="color:${g6Spec.modeB.color};font-weight:700;">${escHtml(g6Spec.modeB.label)}</span>: <span style="color:#d4ede7;">${escHtml(g6Spec.modeB.desc)}</span></div></div>` : ''}
        ${radarTraits.length ? `<div style="grid-column:1 / -1;"><span class="tt-kv-lbl">레이더 성능</span><span class="tt-kv-val" style="color:#9ad8ff;">${escHtml(radarTraits.join(' · '))}</span></div>` : ''}
        <div style="grid-column:1 / -1;"><span class="tt-kv-lbl">기체 특성</span><span class="tt-kv-val" style="color:#cfeae4;">${escHtml(traitParts.join(' · '))}</span></div>
        <div style="grid-column:1 / -1;"><span class="tt-kv-lbl">RWR</span><span class="tt-kv-val" style="color:${rwrColor};">${escHtml(rwrSpec.model)}</span> <span style="color:#7fa098;font-size:10.5px;">· ${escHtml(rwrTag)}</span></div>
        <div style="grid-column:1 / -1;"><span class="tt-kv-lbl">데이터링크</span><span class="tt-kv-val" style="color:${dl.color};">${escHtml(dl.name + dlSub)}</span> <span style="color:#7fa098;font-size:10.5px;">· ${escHtml(dl.desc || '')}</span></div>
      </div>
      <div class="tt-detail-desc">${escHtml(descText)}</div>
      <div class="tt-cta-row">${ctaHtml}</div>
    `;
  }

  function renderTechTreeModal() {
    if (!overlayEl) return;
    const currentHangarKey = getCurrentHangarAcKey();
    const natMeta = TECH_TREE_NATIONS.find((n) => n.id === activeNation) || TECH_TREE_NATIONS[0];
    const isBossTab = activeNation === 'boss';
    const natKp = isBossTab ? null : (TECH_TREE_STATE.kp[activeNation] || 0);
    const natAcList = Object.values(TECH_TREE_AIRCRAFT).filter((n) => n.nation === activeNation);
    const natAcOpen = natAcList.filter((n) => isTreeAircraftUnlocked(n.key)).length;
    const natWpnList = TECH_TREE_WEAPONS[activeNation] || [];
    const natWpnOpen = natWpnList.filter((w) => isTreeWeaponUnlocked(w.id)).length;

    const tabsHtml = TECH_TREE_NATIONS.map((n) => {
      const isAct = n.id === activeNation;
      const kpTag = n.id !== 'boss' ? `<span class="tt-tab-kp">${TECH_TREE_STATE.kp[n.id] || 0}</span>` : '';
      return `<button class="tt-tab ${n.id === 'boss' ? 'boss' : ''} ${isAct ? 'active' : ''}" data-tt-tab="${n.id}">${n.flag} ${n.name}${kpTag}</button>`;
    }).join('');

    let migHtml = '';
    const ms = TECH_TREE_STATE.migrationSummary;
    const regNations = (typeof REGULAR_NATIONS !== 'undefined' && Array.isArray(REGULAR_NATIONS)) ? REGULAR_NATIONS : ['usa', 'rus', 'rok', 'eur', 'chn', 'jpn'];
    if (ms && ms.totalAdded > 0 && !migrationBannerDismissed) {
      const parts = regNations
        .filter((k) => (ms.bonus && ms.bonus[k] > 0))
        .map((k) => {
          const m = TECH_TREE_NATIONS.find((n) => n.id === k);
          return `${m.flag}${m.name} +${ms.bonus[k]}KP`;
        }).join(' · ');
      migHtml = `
        <div class="tt-mig-banner">
          <span>★ 기존 마스터리·해금 기록이 초기 킬 포인트로 환산 지급되었습니다: ${escHtml(parts)}</span>
          <button class="tt-mig-dismiss" data-tt-dismiss-mig="1">확인</button>
        </div>
      `;
    }

    const selAcNode = (selectedItem.type === 'ac' && TECH_TREE_AIRCRAFT[selectedItem.id]) ? TECH_TREE_AIRCRAFT[selectedItem.id] : null;
    const sampleAcKey = (selAcNode && (isBossTab || selAcNode.nation === activeNation))
      ? selAcNode.key
      : (currentHangarKey && TECH_TREE_AIRCRAFT[currentHangarKey] && TECH_TREE_AIRCRAFT[currentHangarKey].nation === activeNation)
        ? currentHangarKey
        : (isBossTab ? 'x40' : (natMeta.starter || (natAcList[0] && natAcList[0].key) || 'f4e'));
    const genWin = typeof getNationGenerationWindow === 'function' ? getNationGenerationWindow(sampleAcKey) : null;
    const genTierColor = (genWin && typeof GEN_TIERS !== 'undefined' && GEN_TIERS[genWin.playerGenIdx != null ? genWin.playerGenIdx : genWin.maxGenIdx])
      ? GEN_TIERS[genWin.playerGenIdx != null ? genWin.playerGenIdx : genWin.maxGenIdx].color : '#7ad8ff';

    if (kpXferFrom === kpXferTo) {
      kpXferTo = regNations.find((id) => id !== kpXferFrom) || 'rus';
    }
    const fromKpNow = (TECH_TREE_STATE.kp && TECH_TREE_STATE.kp[kpXferFrom]) || 0;
    const maxRecv = Math.floor(fromKpNow / 3);
    const natOptsFrom = regNations.map((nid) => {
      const nm = TECH_TREE_NATIONS.find((n) => n.id === nid);
      const kpV = (TECH_TREE_STATE.kp && TECH_TREE_STATE.kp[nid]) || 0;
      return `<option value="${nid}" ${kpXferFrom === nid ? 'selected' : ''}>${nm.flag} ${nm.name} (${kpV} KP)</option>`;
    }).join('');
    const natOptsTo = regNations.map((nid) => {
      const nm = TECH_TREE_NATIONS.find((n) => n.id === nid);
      const kpV = (TECH_TREE_STATE.kp && TECH_TREE_STATE.kp[nid]) || 0;
      return `<option value="${nid}" ${kpXferTo === nid ? 'selected' : ''}>${nm.flag} ${nm.name} (${kpV} KP)</option>`;
    }).join('');
    const xferBarHtml = kpXferOpen ? `
      <div class="tt-xfer-bar">
        <div class="tt-xfer-group">
          <span style="color:#7ad8ff;font-weight:700;">⇄ 국가 간 KP 전송 (3:1 환율)</span>
          <select class="tt-xfer-sel" data-tt-xfer-from="1">${natOptsFrom}</select>
          <span style="color:#f2b84b;font-weight:700;">→</span>
          <select class="tt-xfer-sel" data-tt-xfer-to="1">${natOptsTo}</select>
          <span style="color:#8db0a6;font-size:11px;">전환 가능 최대 +${maxRecv} KP (소모 ${maxRecv * 3} KP)</span>
        </div>
        <div class="tt-xfer-group">
          <button class="tt-xfer-btn" data-tt-xfer-amt="1" ${maxRecv >= 1 ? '' : 'disabled'}>+1 KP (-3)</button>
          <button class="tt-xfer-btn" data-tt-xfer-amt="5" ${maxRecv >= 5 ? '' : 'disabled'}>+5 KP (-15)</button>
          <button class="tt-xfer-btn" data-tt-xfer-amt="10" ${maxRecv >= 10 ? '' : 'disabled'}>+10 KP (-30)</button>
          <button class="tt-xfer-btn" data-tt-xfer-amt="MAX" ${maxRecv >= 1 ? '' : 'disabled'}>MAX (+${maxRecv})</button>
        </div>
      </div>
    ` : '';

    overlayEl.innerHTML = `
      <div id="tt-modal">
        <div class="tt-header">
          <div class="tt-title-wrap">
            <span class="tt-title">NATION TECH TREE</span>
            <span class="tt-sub">탑승 기체 세대 매칭 · 스텔스 최대 1기 · 동일기종 최대 2기 · 목표/세대차 차등 KP</span>
          </div>
          <div class="tt-tabs">${tabsHtml}</div>
          <button class="tt-close" data-tt-close="1">[ESC] 닫기</button>
        </div>
        ${migHtml}
        <div class="tt-statsbar">
          <div class="tt-stat-group">
            <div>
              <span class="tt-kv-lbl">${escHtml(natMeta.flag + ' ' + natMeta.name)}</span>
              ${isBossTab
                ? `<span class="tt-kv-val" style="color:#ff8a8a;">에이스·SP 보스 격추 &amp; X-02S 전 국가 합산 KP</span>`
                : `<span class="tt-kv-lbl">보유 킬 포인트</span><span class="tt-kv-kp">${natKp} KP</span>`
              }
            </div>
            <button class="tt-xfer-toggle ${kpXferOpen ? 'open' : ''}" data-tt-xfer-toggle="1">⇄ KP 전송 3:1</button>
            <div><span class="tt-kv-lbl">기체</span><span class="tt-kv-val">${natAcOpen}/${natAcList.length}</span></div>
            ${!isBossTab ? `<div><span class="tt-kv-lbl">무장</span><span class="tt-kv-val">${natWpnOpen}/${natWpnList.length}</span></div>` : ''}
            ${genWin ? `
              <div><span class="tt-kv-lbl">기준 기체</span><span class="tt-kv-val" style="color:${genTierColor};">${escHtml((AIRCRAFT[sampleAcKey] && AIRCRAFT[sampleAcKey].name) || sampleAcKey)} (${escHtml(genWin.maxGenLabel)})</span></div>
              <div><span class="tt-kv-lbl">편대 적기 매칭</span><span class="tt-kv-val">${escHtml(genWin.enemyRangeLabel)}</span><span class="tt-kv-lbl" style="margin-left:4px;">(스텔스 ≤1·동일 ≤2)</span></div>
              <div><span class="tt-kv-lbl">M1 폭격기</span><span class="tt-kv-val" style="color:${genWin.bomberTier === 2 ? '#ff9d66' : '#8fd8b8'};">${escHtml(genWin.bomberLabel)}</span></div>
              <div><span class="tt-kv-lbl">방공·함대</span><span class="tt-kv-val" style="color:${genWin.bomberTier === 2 ? '#ff9d66' : '#8fd8b8'};">${genWin.bomberTier === 2 ? '현대화 (S-300·이지스)' : '구세대 (SA-6·초기 구축함)'}</span></div>
            ` : ''}
            ${(typeof getNationDoctrine === 'function') ? (() => {
              const doc = getNationDoctrine(activeNation);
              return `<div style="border-left:1px solid rgba(120,180,220,.25);padding-left:8px;"><span class="tt-kv-lbl">국가 패시브</span><span class="tt-kv-val" style="color:#ffd875;">${escHtml(doc.name)}</span><span class="tt-kv-lbl" style="margin-left:4px;">(${escHtml(doc.summary)})</span></div>`;
            })() : ''}
          </div>
          <div class="tt-toast">${escHtml(toastText)}</div>
        </div>
        ${xferBarHtml}
        <div class="tt-body">
          <div class="tt-tree-pane">${renderTreeGraph(activeNation, currentHangarKey)}</div>
          <div class="tt-side-pane">
            <div class="tt-wpn-section">
              <div class="tt-sec-hdr">
                <span>${isBossTab ? 'SPECIAL ARMAMENTS' : escHtml(natMeta.short + ' WEAPONS TREE (동일 KP 소모)')}</span>
                <span>${!isBossTab ? `${natWpnOpen}/${natWpnList.length}` : 'UNRESTRICTED'}</span>
              </div>
              <div class="tt-wpn-list">${renderWeaponList(activeNation)}</div>
            </div>
            <div class="tt-detail-section">${renderDetailPanel()}</div>
          </div>
        </div>
      </div>
    `;
  }

  function ensureOverlay() {
    ensureStyles();
    if (overlayEl) return overlayEl;
    overlayEl = document.createElement('div');
    overlayEl.id = 'tt-overlay';
    overlayEl.addEventListener('click', (e) => {
      if (e.target === overlayEl) {
        closeTechTreeModal();
        return;
      }
      const btn = e.target.closest('[data-tt-close],[data-tt-tab],[data-tt-ac],[data-tt-wpn],[data-tt-buy-wpn],[data-tt-action-buy-ac],[data-tt-action-buy-wpn],[data-tt-equip],[data-tt-boss-target],[data-tt-dismiss-mig],[data-tt-xfer-toggle],[data-tt-xfer-amt]');
      if (!btn) return;
      if (btn.hasAttribute('data-tt-close')) {
        closeTechTreeModal();
        return;
      }
      if (btn.hasAttribute('data-tt-xfer-toggle')) {
        kpXferOpen = !kpXferOpen;
        const _rn = (typeof REGULAR_NATIONS !== 'undefined' && Array.isArray(REGULAR_NATIONS)) ? REGULAR_NATIONS : ['usa', 'rus', 'rok', 'eur', 'chn', 'jpn'];
        if (kpXferOpen && _rn.includes(activeNation)) {
          kpXferTo = activeNation;
          if (kpXferFrom === kpXferTo) {
            kpXferFrom = _rn.find((id) => id !== kpXferTo) || 'usa';
          }
        }
        playCue(640, 0.04);
        renderTechTreeModal();
        return;
      }
      if (btn.hasAttribute('data-tt-xfer-amt')) {
        handleTransferKp(btn.getAttribute('data-tt-xfer-amt'));
        return;
      }
      if (btn.hasAttribute('data-tt-dismiss-mig')) {
        migrationBannerDismissed = true;
        renderTechTreeModal();
        return;
      }
      if (btn.hasAttribute('data-tt-boss-target')) {
        const nid = btn.getAttribute('data-tt-boss-target');
        setBossKpTargetNation(nid);
        playCue(680, 0.05);
        showToast('보스기 출격 KP 적립 국가가 변경되었습니다.');
        renderTechTreeModal();
        return;
      }
      if (btn.hasAttribute('data-tt-tab')) {
        activeNation = btn.getAttribute('data-tt-tab');
        const firstAc = Object.values(TECH_TREE_AIRCRAFT).find((n) => n.nation === activeNation);
        if (firstAc) selectedItem = { type: 'ac', id: firstAc.key };
        playCue(620, 0.04);
        renderTechTreeModal();
        return;
      }
      if (btn.hasAttribute('data-tt-buy-wpn')) {
        e.stopPropagation();
        const wid = btn.getAttribute('data-tt-buy-wpn');
        selectedItem = { type: 'wpn', id: wid };
        handleUnlockWpn(wid);
        return;
      }
      if (btn.hasAttribute('data-tt-action-buy-ac')) {
        handleUnlockAc(btn.getAttribute('data-tt-action-buy-ac'));
        return;
      }
      if (btn.hasAttribute('data-tt-action-buy-wpn')) {
        handleUnlockWpn(btn.getAttribute('data-tt-action-buy-wpn'));
        return;
      }
      if (btn.hasAttribute('data-tt-equip')) {
        selectHangarAircraft(btn.getAttribute('data-tt-equip'));
        return;
      }
      if (btn.hasAttribute('data-tt-ac')) {
        selectedItem = { type: 'ac', id: btn.getAttribute('data-tt-ac') };
        playCue(540, 0.03);
        renderTechTreeModal();
        return;
      }
      if (btn.hasAttribute('data-tt-wpn')) {
        selectedItem = { type: 'wpn', id: btn.getAttribute('data-tt-wpn') };
        playCue(540, 0.03);
        renderTechTreeModal();
      }
    });
    overlayEl.addEventListener('change', (e) => {
      const sel = e.target;
      if (!sel) return;
      if (sel.hasAttribute('data-tt-xfer-from')) {
        kpXferFrom = sel.value;
        if (kpXferTo === kpXferFrom) {
          const _rn = (typeof REGULAR_NATIONS !== 'undefined' && Array.isArray(REGULAR_NATIONS)) ? REGULAR_NATIONS : ['usa', 'rus', 'rok', 'eur', 'chn', 'jpn'];
          kpXferTo = _rn.find((id) => id !== kpXferFrom) || 'rus';
        }
        renderTechTreeModal();
      } else if (sel.hasAttribute('data-tt-xfer-to')) {
        kpXferTo = sel.value;
        if (kpXferFrom === kpXferTo) {
          const _rn = (typeof REGULAR_NATIONS !== 'undefined' && Array.isArray(REGULAR_NATIONS)) ? REGULAR_NATIONS : ['usa', 'rus', 'rok', 'eur', 'chn', 'jpn'];
          kpXferFrom = _rn.find((id) => id !== kpXferTo) || 'usa';
        }
        renderTechTreeModal();
      }
    });
    document.body.appendChild(overlayEl);
    return overlayEl;
  }

  function openTechTreeModal(initialNation) {
    ensureOverlay();
    if (initialNation && TECH_TREE_NATIONS.some((n) => n.id === initialNation)) {
      activeNation = initialNation;
    } else {
      const curAc = getCurrentHangarAcKey();
      if (curAc && TECH_TREE_AIRCRAFT[curAc]) {
        activeNation = TECH_TREE_AIRCRAFT[curAc].nation;
        selectedItem = { type: 'ac', id: curAc };
      }
    }
    const selNode = selectedItem.type === 'ac' ? TECH_TREE_AIRCRAFT[selectedItem.id] : null;
    if (!selNode || (activeNation !== 'boss' && selNode.nation !== activeNation)) {
      const firstAc = Object.values(TECH_TREE_AIRCRAFT).find((n) => n.nation === activeNation);
      if (firstAc) selectedItem = { type: 'ac', id: firstAc.key };
    }
    overlayEl.classList.add('open');
    renderTechTreeModal();
    playCue(720, 0.05);
  }

  function closeTechTreeModal() {
    if (!overlayEl) return;
    overlayEl.classList.remove('open');
    playCue(460, 0.04);
  }

  function isTechTreeOpen() {
    return !!(overlayEl && overlayEl.classList.contains('open'));
  }

  window.addEventListener('keydown', (e) => {
    if (!isTechTreeOpen()) return;
    if (e.key === 'Escape' || e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      e.stopPropagation();
      closeTechTreeModal();
      return;
    }
    const tabIdx = parseInt(e.key, 10);
    if (tabIdx >= 1 && tabIdx <= TECH_TREE_NATIONS.length) {
      e.preventDefault();
      e.stopPropagation();
      activeNation = TECH_TREE_NATIONS[tabIdx - 1].id;
      const firstAc = Object.values(TECH_TREE_AIRCRAFT).find((n) => n.nation === activeNation);
      if (firstAc) selectedItem = { type: 'ac', id: firstAc.key };
      renderTechTreeModal();
    }
  }, true);

  window.openTechTreeModal = openTechTreeModal;
  window.closeTechTreeModal = closeTechTreeModal;
  window.isTechTreeOpen = isTechTreeOpen;
  window.renderTechTreeModal = renderTechTreeModal;
})();
