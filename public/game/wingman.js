// ============================================================================
// wingman.js — 편대원 기체 편성(W1/W2/W3 개별 슬롯) 및 데이터링크 호환성 관리 모달
// ============================================================================
(function initWingmanUi() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  let overlayEl = null;
  let activeSlotIdx = 0; // 0: W1, 1: W2, 2: W3
  let filterNation = 'all';
  let compatOnly = false;
  let toastText = '';
  let toastTimer = null;

  const NATION_TABS = [
    { id: 'all', label: '전체' },
    { id: 'usa', label: '🇺🇸 미국' },
    { id: 'rus', label: '🇷🇺 러시아' },
    { id: 'rok', label: '🇰🇷 한국' },
    { id: 'eur', label: '🇪🇺 유럽' },
    { id: 'chn', label: '🇨🇳 중국' },
    { id: 'boss', label: '★ 보스/특수' },
  ];

  const SLOT_META = [
    { code: 'W1', title: '2번기 (윙맨 1)', desc: '전 미션 기본 동행 · 지상 출격 시 편대 이륙' },
    { code: 'W2', title: '3번기 (윙맨 2)', desc: '2~3기 편대 미션 동행' },
    { code: 'W3', title: '4번기 (윙맨 3)', desc: '3기 풀편대 미션 동행' },
  ];

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getCurrentPlayerAcKey() {
    if (typeof window !== 'undefined' && typeof window.getCurrentHangarAcKey === 'function') {
      const k = window.getCurrentHangarAcKey();
      if (k && typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k]) return k;
    }
    return 'f4e';
  }

  function getWeaponSummary(ac) {
    if (!ac || typeof loadoutsOf !== 'function') return '';
    const lo = loadoutsOf(ac, 1)[0];
    if (!lo) return '';
    const parts = [];
    const nameOf = (k, def) => (typeof WPN !== 'undefined' && WPN[k]) ? WPN[k].name : def;
    if ((lo.aim120 || 0) > 0) parts.push(`${nameOf(lo.aim120Type || 'aim120', 'AIM-120')} ×${lo.aim120}`);
    if ((lo.aim7 || 0) > 0) parts.push(`${nameOf(lo.aim7Type || 'aim7', 'AIM-7')} ×${lo.aim7}`);
    if ((lo.aim9 || 0) > 0) parts.push(`${nameOf(lo.aim9Type || 'aim9', 'AIM-9')} ×${lo.aim9}`);
    return parts.join(' · ') || '기관포 / 공대지';
  }

  function getNationMeta(natId) {
    if (typeof TECH_TREE_NATIONS !== 'undefined') {
      const found = TECH_TREE_NATIONS.find((n) => n.id === natId);
      if (found) return found;
    }
    return null;
  }

  function compatBadgeMeta(compat, wingDl) {
    if (!compat) return { text: '— 정보 없음', color: '#7f9b93' };
    if (compat.ok) return { text: `✓ ${wingDl ? wingDl.name : 'DL'} 연동`, color: '#54f0a0' };
    if (compat.code === 'NO_PLAYER_DL') return { text: '— 내 기체 DL 미탑재', color: '#9ab0aa' };
    if (compat.code === 'NO_WING_DL') return { text: '— DL 미탑재', color: '#8f9ea8' };
    if (compat.code === 'WING_NO_RADAR') return { text: '△ 수신 전용 (레이더 없음)', color: '#f2b84b' };
    if (compat.code === 'MISMATCH') return { text: `✕ 규격 불일치 (${wingDl ? wingDl.name : ''})`, color: '#ff7070' };
    return { text: '✕ 비호환', color: '#ff7070' };
  }

  function ensureStyles() {
    if (document.getElementById('wm-styles')) return;
    const st = document.createElement('style');
    st.id = 'wm-styles';
    st.textContent = `
      #wm-overlay {
        position: fixed; inset: 0; z-index: 46;
        background: rgba(4, 10, 14, 0.90);
        backdrop-filter: blur(6px);
        display: none; align-items: center; justify-content: center;
        font-family: Consolas, "Malgun Gothic", "Apple SD Gothic Neo", monospace;
        color: #dcebe4;
        user-select: none;
      }
      #wm-overlay.open { display: flex; }
      #wm-modal {
        width: min(1280px, 95vw);
        height: min(820px, 92vh);
        background: #071016;
        border: 1px solid rgba(84, 240, 160, 0.42);
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.80);
        display: flex; flex-direction: column;
        overflow: hidden;
      }
      .wm-header {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 12px 18px;
        background: #0c1820;
        border-bottom: 1px solid rgba(84, 240, 160, 0.24);
        flex-shrink: 0;
        flex-wrap: wrap;
      }
      .wm-title-group { display: flex; align-items: baseline; gap: 14px; min-width: 0; flex-wrap: wrap; }
      .wm-title { font-size: 16px; font-weight: 700; letter-spacing: 0.08em; color: #54f0a0; white-space: nowrap; }
      .wm-player-ref { font-size: 12px; color: #9fc4b8; font-variant-numeric: tabular-nums; }
      .wm-hdr-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .wm-btn {
        padding: 6px 12px; font-size: 12px; font-weight: 700;
        background: #10242f; color: #cfe8de;
        border: 1px solid rgba(130, 185, 170, 0.34);
        cursor: pointer; font-family: inherit; white-space: nowrap;
        transition: background 120ms, border-color 120ms, color 120ms;
      }
      .wm-btn:hover { background: #193746; border-color: #79d4b4; color: #fff; }
      .wm-btn.accent { background: #123328; color: #54f0a0; border-color: rgba(84, 240, 160, 0.55); }
      .wm-btn.accent:hover { background: #184737; color: #b8ffda; }
      .wm-btn.warn { background: #261d14; color: #f2b84b; border-color: rgba(242, 184, 75, 0.45); }
      .wm-btn.warn:hover { background: #362819; }
      .wm-toast-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 7px 18px;
        background: #09141b;
        border-bottom: 1px solid rgba(84, 240, 160, 0.14);
        font-size: 12px; color: #83a89d;
        flex-shrink: 0;
        font-variant-numeric: tabular-nums;
      }
      .wm-toast-msg { color: #54f0a0; font-weight: 700; }
      .wm-body {
        display: grid; grid-template-columns: 336px minmax(0, 1fr);
        flex: 1 1 auto; min-height: 0;
      }
      @media (max-width: 900px) {
        .wm-body { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
      }
      .wm-left {
        background: #081219;
        border-right: 1px solid rgba(84, 240, 160, 0.18);
        padding: 14px;
        display: flex; flex-direction: column; gap: 10px;
        overflow-y: auto;
      }
      .wm-sec-hdr {
        font-size: 11px; letter-spacing: 0.1em; color: #7da599;
        text-transform: uppercase; padding-bottom: 6px;
        border-bottom: 1px solid rgba(130, 180, 165, 0.18);
        display: flex; justify-content: space-between; align-items: center;
      }
      .wm-slot-card {
        background: #0d1b24;
        border: 1px solid rgba(120, 160, 165, 0.28);
        padding: 10px 12px;
        cursor: pointer;
        display: flex; flex-direction: column; gap: 5px;
        transition: border-color 120ms, background 120ms;
      }
      .wm-slot-card:hover { background: #122531; border-color: rgba(120, 200, 175, 0.55); }
      .wm-slot-card.active {
        background: #102923;
        border-color: #54f0a0;
        box-shadow: inset 3px 0 0 #54f0a0;
      }
      .wm-slot-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .wm-slot-code { font-size: 12px; font-weight: 700; color: #54f0a0; letter-spacing: 0.06em; }
      .wm-slot-clear {
        background: transparent; color: #8daaa1; border: 1px solid rgba(140, 175, 165, 0.30);
        padding: 1px 6px; font-size: 10px; cursor: pointer; font-family: inherit;
      }
      .wm-slot-clear:hover { color: #fff; border-color: #fff; }
      .wm-slot-name { font-size: 14px; font-weight: 700; color: #ebf7f1; }
      .wm-slot-meta { font-size: 11px; color: #8fb2a7; font-variant-numeric: tabular-nums; }
      .wm-slot-compat { font-size: 11px; font-weight: 700; }
      .wm-legend {
        margin-top: auto;
        padding-top: 10px;
        border-top: 1px solid rgba(130, 180, 165, 0.16);
        font-size: 11px; line-height: 1.55; color: #7fa098;
      }
      .wm-legend-row { display: flex; justify-content: space-between; gap: 8px; }
      .wm-right {
        display: flex; flex-direction: column; min-height: 0;
        background:
          linear-gradient(to right, rgba(84, 240, 160, 0.03) 1px, transparent 1px) 0 0 / 32px 32px,
          linear-gradient(to bottom, rgba(84, 240, 160, 0.03) 1px, transparent 1px) 0 0 / 32px 32px,
          #071016;
      }
      .wm-toolbar {
        padding: 10px 16px;
        background: #0a161e;
        border-bottom: 1px solid rgba(84, 240, 160, 0.16);
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        flex-wrap: wrap; flex-shrink: 0;
      }
      .wm-tabs { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
      .wm-tab {
        padding: 5px 10px; font-size: 11.5px; font-weight: 700;
        background: #0e1d26; color: #96b5ab;
        border: 1px solid rgba(130, 175, 165, 0.25);
        cursor: pointer; font-family: inherit; white-space: nowrap;
      }
      .wm-tab:hover { background: #142a36; color: #e2f5ec; }
      .wm-tab.active { background: #133128; color: #54f0a0; border-color: #54f0a0; }
      .wm-filter-toggle {
        display: inline-flex; align-items: center; gap: 6px;
        padding: 5px 10px; font-size: 11.5px; font-weight: 700;
        background: #0e1d26; color: #9ec0b5;
        border: 1px solid rgba(130, 175, 165, 0.28);
        cursor: pointer; font-family: inherit;
      }
      .wm-filter-toggle.on { background: #123328; color: #54f0a0; border-color: #54f0a0; }
      .wm-pool-scroll {
        flex: 1 1 auto; overflow-y: auto; padding: 14px 16px;
        display: flex; flex-direction: column; gap: 12px;
      }
      .wm-auto-row {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 10px 14px;
        background: #0d1b24;
        border: 1px dashed rgba(130, 185, 170, 0.38);
        cursor: pointer;
      }
      .wm-auto-row:hover { background: #142834; border-color: #54f0a0; }
      .wm-auto-row.selected { background: #122c26; border: 1px solid #54f0a0; }
      .wm-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(238px, 1fr));
        gap: 10px;
      }
      .wm-ac-card {
        background: #0d1b24;
        border: 1px solid rgba(120, 155, 160, 0.28);
        padding: 10px 12px;
        cursor: pointer;
        display: flex; flex-direction: column; gap: 5px;
        transition: border-color 110ms, background 110ms;
      }
      .wm-ac-card:hover { background: #132734; border-color: #7cc5b0; }
      .wm-ac-card.selected {
        background: #102c24;
        border-color: #54f0a0;
      }
      .wm-ac-card.incompat {
        border-color: rgba(255, 112, 112, 0.24);
      }
      .wm-ac-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
      .wm-ac-name { font-size: 13.5px; font-weight: 700; color: #ebf7f1; }
      .wm-ac-gen { font-size: 10.5px; font-weight: 700; white-space: nowrap; }
      .wm-ac-sub { font-size: 11px; color: #83a89d; font-variant-numeric: tabular-nums; }
      .wm-ac-wpn { font-size: 10.5px; color: #a7c5bc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .wm-ac-foot {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding-top: 4px; margin-top: 2px;
        border-top: 1px solid rgba(130, 180, 165, 0.14);
        font-size: 11px;
      }
      .wm-empty {
        padding: 32px 16px; text-align: center;
        color: #7fa098; font-size: 13px;
        border: 1px dashed rgba(130, 180, 165, 0.24);
      }
    `;
    document.head.appendChild(st);
  }

  function showToast(msgText) {
    toastText = msgText || '';
    if (toastTimer) clearTimeout(toastTimer);
    if (toastText) {
      toastTimer = setTimeout(() => {
        toastText = '';
        if (overlayEl && overlayEl.classList.contains('open')) render();
      }, 2800);
    }
  }

  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    ensureStyles();
    overlayEl = document.createElement('div');
    overlayEl.id = 'wm-overlay';
    overlayEl.innerHTML = '<div id="wm-modal"></div>';
    overlayEl.addEventListener('click', (e) => {
      if (e.target === overlayEl) closeWingmanModal();
    });
    document.body.appendChild(overlayEl);
    return overlayEl;
  }

  function render() {
    const ov = ensureOverlay();
    const modal = ov.querySelector('#wm-modal');
    if (!modal) return;

    const pKey = getCurrentPlayerAcKey();
    const pAc = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[pKey]) ? AIRCRAFT[pKey] : null;
    const pDl = (typeof getAircraftDatalink === 'function') ? getAircraftDatalink(pKey) : { id: 'NONE', name: 'DL 미탑재', color: '#8f9ea8' };
    const pGen = (typeof getAircraftGenMeta === 'function') ? getAircraftGenMeta(pKey) : { label: '', color: '#9ab0aa' };

    const slots = (typeof WINGMAN_SLOTS !== 'undefined') ? WINGMAN_SLOTS : [null, null, null];
    const poolKeys = (typeof getUnlockedWingmanPool === 'function') ? getUnlockedWingmanPool() : [];
    const poolAll = poolKeys
      .filter((k) => typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k])
      .map((k) => {
        const ac = AIRCRAFT[k];
        const nation = (typeof TECH_TREE_AIRCRAFT !== 'undefined' && TECH_TREE_AIRCRAFT[k]) ? TECH_TREE_AIRCRAFT[k].nation : (typeof getAircraftNation === 'function' ? getAircraftNation(k) : 'usa');
        const dl = (typeof getAircraftDatalink === 'function') ? getAircraftDatalink(k) : { id: 'NONE', name: 'DL 미탑재', color: '#8f9ea8' };
        const compat = (typeof getDatalinkCompatStatus === 'function') ? getDatalinkCompatStatus(pKey, k) : { ok: true, code: 'LINKED' };
        const genMeta = (typeof getAircraftGenMeta === 'function') ? getAircraftGenMeta(k) : { label: '', color: '#9ab0aa', idx: 0 };
        return { key: k, ac, nation, dl, compat, genMeta };
      })
      .sort((a, b) => {
        const okDiff = (b.compat && b.compat.ok ? 1 : 0) - (a.compat && a.compat.ok ? 1 : 0);
        if (okDiff !== 0) return okDiff;
        const gDiff = (b.genMeta.idx || 0) - (a.genMeta.idx || 0);
        if (gDiff !== 0) return gDiff;
        return (b.ac.hp || 0) - (a.ac.hp || 0);
      });

    // Count compatible slots against player aircraft
    let customCount = 0;
    let compatSlotCount = 0;
    const slotHtml = SLOT_META.map((sm, idx) => {
      const assignedKey = (typeof getWingmanSlotAcKey === 'function') ? getWingmanSlotAcKey(idx) : slots[idx];
      const ac = assignedKey && AIRCRAFT[assignedKey] ? AIRCRAFT[assignedKey] : null;
      if (ac) customCount++;
      const wDl = ac ? getAircraftDatalink(assignedKey) : getAircraftDatalink('f15');
      const compat = ac ? getDatalinkCompatStatus(pKey, assignedKey) : getDatalinkCompatStatus(pKey, 'f15');
      if (compat && compat.ok) compatSlotCount++;
      const badge = compatBadgeMeta(compat, wDl);
      const genMeta = ac && typeof getAircraftGenMeta === 'function' ? getAircraftGenMeta(assignedKey) : null;
      const natId = ac && typeof TECH_TREE_AIRCRAFT !== 'undefined' && TECH_TREE_AIRCRAFT[assignedKey]
        ? TECH_TREE_AIRCRAFT[assignedKey].nation
        : (ac && typeof getAircraftNation === 'function' ? getAircraftNation(assignedKey) : null);
      const nationObj = natId ? getNationMeta(natId) : null;
      const isAct = idx === activeSlotIdx;

      return `
        <div class="wm-slot-card ${isAct ? 'active' : ''}" data-slot="${idx}">
          <div class="wm-slot-top">
            <span class="wm-slot-code">${sm.code} · ${escHtml(sm.title)}</span>
            ${ac ? `<button type="button" class="wm-slot-clear" data-clear-slot="${idx}">AUTO</button>` : `<span style="font-size:10px;color:#7fa098">기본</span>`}
          </div>
          <div class="wm-slot-name">${ac ? escHtml(ac.name) : 'AUTO · 미션 기본 기체'}</div>
          <div class="wm-slot-meta">
            ${ac
              ? `${nationObj ? `${nationObj.flag} ${escHtml(nationObj.name)}` : ''} · <span style="color:${genMeta ? genMeta.color : '#9ab0aa'}">${genMeta ? escHtml(genMeta.label) : ''}</span> · <span style="color:${wDl.color}">${escHtml(wDl.name)}</span>`
              : `${escHtml(sm.desc)} (기본 F-15E/F-16/A-10C)`}
          </div>
          <div class="wm-slot-compat" style="color:${badge.color}">${escHtml(badge.text)}</div>
        </div>
      `;
    }).join('');

    // Filtered unlocked aircraft pool
    const filteredPool = poolAll.filter((item) => {
      if (filterNation !== 'all' && item.nation !== filterNation) return false;
      if (compatOnly && (!item.compat || !item.compat.ok)) return false;
      return true;
    });

    const activeAssignedKey = (typeof getWingmanSlotAcKey === 'function') ? getWingmanSlotAcKey(activeSlotIdx) : null;

    const tabsHtml = NATION_TABS.map((t) => {
      const cnt = t.id === 'all' ? poolAll.length : poolAll.filter((it) => it.nation === t.id).length;
      return `<button type="button" class="wm-tab ${filterNation === t.id ? 'active' : ''}" data-nat="${t.id}">${escHtml(t.label)} <span style="color:#7da599">${cnt}</span></button>`;
    }).join('');

    const cardsHtml = filteredPool.length
      ? filteredPool.map((item) => {
          const ac = item.ac;
          const nat = getNationMeta(item.nation);
          const badge = compatBadgeMeta(item.compat, item.dl);
          const isSelected = activeAssignedKey === item.key;
          const usedIn = [];
          for (let s = 0; s < 3; s++) {
            const sk = (typeof getWingmanSlotAcKey === 'function') ? getWingmanSlotAcKey(s) : null;
            if (sk === item.key) usedIn.push(`W${s + 1}`);
          }
          const wpnSum = getWeaponSummary(ac);
          return `
            <div class="wm-ac-card ${isSelected ? 'selected' : ''} ${item.compat && !item.compat.ok ? 'incompat' : ''}" data-pick-ac="${escHtml(item.key)}">
              <div class="wm-ac-top">
                <span class="wm-ac-name">${escHtml(ac.name)}</span>
                <span class="wm-ac-gen" style="color:${item.genMeta.color}">${escHtml(item.genMeta.label)}</span>
              </div>
              <div class="wm-ac-sub">${nat ? `${nat.flag} ${escHtml(nat.name)}` : ''} · <span style="color:${item.dl.color};font-weight:700">${escHtml(item.dl.name)}</span>${usedIn.length ? ` · <span style="color:#54f0a0">${usedIn.join(',')}</span>` : ''}</div>
              <div class="wm-ac-wpn">${escHtml(wpnSum)}</div>
              <div class="wm-ac-foot">
                <span style="color:${badge.color};font-weight:700">${escHtml(badge.text)}</span>
                <span style="color:${isSelected ? '#54f0a0' : '#7ea398'}">${isSelected ? '선택됨' : `${SLOT_META[activeSlotIdx].code} 배치`}</span>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="wm-empty">조건에 맞는 해금 기체가 없습니다.${compatOnly ? ' (DL 호환 필터를 해제하거나 국가별 트리에서 해당 규격 기체를 해금하세요)' : ''}</div>`;

    modal.innerHTML = `
      <div class="wm-header">
        <div class="wm-title-group">
          <div class="wm-title">편대원 기체 편성 · WINGMAN ROSTER</div>
          <div class="wm-player-ref">
            내 기체: <b style="color:#ebf7f1">${escHtml(pAc ? pAc.name : pKey)}</b>
            · <span style="color:${pGen.color}">${escHtml(pGen.label)}</span>
            · 데이터링크: <b style="color:${pDl.color}">${escHtml(pDl.name)}</b>
          </div>
        </div>
        <div class="wm-hdr-actions">
          <button type="button" class="wm-btn accent" data-action="autofit">호환 기체 자동 맞춤</button>
          <button type="button" class="wm-btn warn" data-action="reset">미션 기본값 복원</button>
          <button type="button" class="wm-btn" data-action="close">[ESC] 닫기</button>
        </div>
      </div>
      <div class="wm-toast-bar">
        <div>
          편집 대상: <b style="color:#54f0a0">${SLOT_META[activeSlotIdx].code} (${SLOT_META[activeSlotIdx].title})</b>
          · 개별 편성 ${customCount}/3기 · DL 연동 예상 <b style="color:${compatSlotCount > 0 ? '#54f0a0' : '#ff8a8a'}">${compatSlotCount}/3기</b>
          · 키 <b>1/2/3</b>으로 슬롯 전환
        </div>
        <div class="wm-toast-msg">${escHtml(toastText)}</div>
      </div>
      <div class="wm-body">
        <div class="wm-left">
          <div class="wm-sec-hdr">
            <span>편대 슬롯 (W1 · W2 · W3)</span>
            <span>클릭하여 기체 배정</span>
          </div>
          ${slotHtml}
          <div class="wm-legend">
            <div style="color:#9ec0b5;font-weight:700;margin-bottom:4px">데이터링크(DL) 규격 호환 안내</div>
            <div class="wm-legend-row"><span style="color:#54f0a0;font-weight:700">Link-16</span><span>미국 · 한국 · 유럽 상호 연동</span></div>
            <div class="wm-legend-row"><span style="color:#ff8f5c;font-weight:700">TKS-2</span><span>러시아 기체 전용 연동</span></div>
            <div class="wm-legend-row"><span style="color:#f5c542;font-weight:700">JIDS</span><span>중국 기체 전용 연동</span></div>
            <div class="wm-legend-row"><span style="color:#d28eff;font-weight:700">OMNI-DL</span><span>가상 보스기 (전 규격 연동)</span></div>
            <div class="wm-legend-row"><span style="color:#8f9ea8;font-weight:700">DL 미탑재</span><span>구세대기 · 송수신 불가</span></div>
          </div>
        </div>
        <div class="wm-right">
          <div class="wm-toolbar">
            <div class="wm-tabs">${tabsHtml}</div>
            <button type="button" class="wm-filter-toggle ${compatOnly ? 'on' : ''}" data-action="toggle-compat">
              ${compatOnly ? '✓' : '○'} DL 호환 기체만 보기
            </button>
          </div>
          <div class="wm-pool-scroll">
            <div class="wm-auto-row ${!activeAssignedKey ? 'selected' : ''}" data-pick-ac="__auto__">
              <div>
                <div style="font-size:13px;font-weight:700;color:#ebf7f1">AUTO · 미션 기본 기체 사용</div>
                <div style="font-size:11px;color:#83a89d">${SLOT_META[activeSlotIdx].code} 슬롯을 미션 지정 기본 편대기(F-15E / F-16 / A-10C 등)로 유지합니다</div>
              </div>
              <span style="font-size:11.5px;font-weight:700;color:${!activeAssignedKey ? '#54f0a0' : '#7ea398'}">${!activeAssignedKey ? '적용 중' : '선택'}</span>
            </div>
            <div class="wm-grid">${cardsHtml}</div>
          </div>
        </div>
      </div>
    `;

    // Bind events
    modal.querySelectorAll('[data-slot]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target && e.target.closest('[data-clear-slot]')) return;
        activeSlotIdx = Number(el.getAttribute('data-slot')) || 0;
        render();
      });
    });

    modal.querySelectorAll('[data-clear-slot]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.getAttribute('data-clear-slot')) || 0;
        if (typeof setWingmanSlot === 'function') setWingmanSlot(idx, null);
        showToast(`${SLOT_META[idx].code} 슬롯을 미션 기본 기체(AUTO)로 복원했습니다`);
        render();
      });
    });

    modal.querySelectorAll('[data-nat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterNation = btn.getAttribute('data-nat') || 'all';
        render();
      });
    });

    modal.querySelectorAll('[data-pick-ac]').forEach((card) => {
      card.addEventListener('click', () => {
        const key = card.getAttribute('data-pick-ac');
        if (key === '__auto__') {
          if (typeof setWingmanSlot === 'function') setWingmanSlot(activeSlotIdx, null);
          showToast(`${SLOT_META[activeSlotIdx].code} 슬롯: AUTO (미션 기본 기체)`);
        } else if (typeof setWingmanSlot === 'function') {
          const res = setWingmanSlot(activeSlotIdx, key);
          if (res && res.ok) {
            const ac = AIRCRAFT[key];
            const dl = getAircraftDatalink(key);
            showToast(`${SLOT_META[activeSlotIdx].code} 슬롯에 ${ac ? ac.name : key} 배치 완료 (${dl.name})`);
          } else if (res && res.reason) {
            showToast(res.reason);
          }
        }
        render();
      });
    });

    const actAutofit = modal.querySelector('[data-action="autofit"]');
    if (actAutofit) {
      actAutofit.addEventListener('click', () => {
        if (typeof autoFitWingmanSlotsForPlayer === 'function') {
          const res = autoFitWingmanSlotsForPlayer(pKey);
          if (res && res.ok) {
            const names = (res.slots || []).map((k) => (AIRCRAFT[k] ? AIRCRAFT[k].name : k));
            showToast(`전 슬롯(W1~W3) ${res.dlName || 'DL'} 호환 기체 자동 맞춤 완료 (${names[0] || ''})`);
          } else {
            showToast(res && res.reason ? res.reason : '호환 가능한 DL 기체가 없습니다');
          }
          render();
        }
      });
    }

    const actReset = modal.querySelector('[data-action="reset"]');
    if (actReset) {
      actReset.addEventListener('click', () => {
        if (typeof resetWingmanSlots === 'function') resetWingmanSlots();
        showToast('전체 편대 슬롯(W1~W3)을 미션 기본값으로 복원했습니다');
        render();
      });
    }

    const actClose = modal.querySelector('[data-action="close"]');
    if (actClose) actClose.addEventListener('click', closeWingmanModal);

    const actCompat = modal.querySelector('[data-action="toggle-compat"]');
    if (actCompat) {
      actCompat.addEventListener('click', () => {
        compatOnly = !compatOnly;
        render();
      });
    }
  }

  function onKeyDown(e) {
    if (!isWingmanModalOpen()) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeWingmanModal();
    } else if (e.code === 'Digit1') {
      e.preventDefault();
      activeSlotIdx = 0;
      render();
    } else if (e.code === 'Digit2') {
      e.preventDefault();
      activeSlotIdx = 1;
      render();
    } else if (e.code === 'Digit3') {
      e.preventDefault();
      activeSlotIdx = 2;
      render();
    }
  }

  function openWingmanModal(slotIdx) {
    if (typeof loadWingmanSlots === 'function') loadWingmanSlots();
    if (slotIdx != null && slotIdx >= 0 && slotIdx < 3) activeSlotIdx = slotIdx;
    toastText = '';
    const ov = ensureOverlay();
    ov.classList.add('open');
    render();
    window.addEventListener('keydown', onKeyDown, true);
  }

  function closeWingmanModal() {
    if (overlayEl) overlayEl.classList.remove('open');
    window.removeEventListener('keydown', onKeyDown, true);
  }

  function isWingmanModalOpen() {
    return !!(overlayEl && overlayEl.classList.contains('open'));
  }

  window.openWingmanModal = openWingmanModal;
  window.closeWingmanModal = closeWingmanModal;
  window.isWingmanModalOpen = isWingmanModalOpen;
})();
