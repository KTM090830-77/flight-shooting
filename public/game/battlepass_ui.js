// [battlepass_ui.js] 멀티플레이 배틀패스(시즌 1) 및 도장·화염·칭호 커스터마이즈 오버레이 UI (싱글 격납고 · 멀티 로비 공용)
(function initBattlePassUiModule() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const BP_UI = {
    open: false,
    tab: 'pass', // 'pass' | 'cosmetics' | 'aircraft'
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function ensureBpStyle() {
    if (document.getElementById('bp-overlay-style')) return;
    const style = document.createElement('style');
    style.id = 'bp-overlay-style';
    style.textContent = `
      #bp-overlay {
        position: fixed; inset: 0; z-index: 9500;
        background: rgba(3, 10, 14, 0.88);
        backdrop-filter: blur(6px);
        display: none; align-items: center; justify-content: center;
        font-family: Consolas, "Malgun Gothic", monospace; color: #dcf6ea;
      }
      #bp-overlay.open { display: flex; }
      #bp-modal {
        width: min(1080px, 95vw); max-height: 91vh; overflow: hidden;
        display: flex; flex-direction: column;
        background: linear-gradient(180deg, rgba(9, 24, 28, 0.98), rgba(5, 14, 18, 0.99));
        border: 1px solid rgba(255, 210, 74, 0.52);
        border-radius: 10px;
        box-shadow: 0 22px 64px rgba(0, 0, 0, 0.78), 0 0 28px rgba(255, 210, 74, 0.12);
      }
      .bp-hdr {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 14px 18px; border-bottom: 1px solid rgba(255, 210, 74, 0.25);
        background: linear-gradient(90deg, rgba(255, 210, 74, 0.12), rgba(20, 62, 68, 0.25));
      }
      .bp-title { font-size: 18px; font-weight: 700; color: #ffd858; letter-spacing: 0.6px; }
      .bp-sub { font-size: 12px; color: #9fc8ba; margin-top: 2px; }
      .bp-tabs {
        display: flex; gap: 8px; padding: 10px 18px;
        border-bottom: 1px solid rgba(125, 255, 138, 0.18);
        background: rgba(6, 18, 22, 0.7);
      }
      .bp-tab {
        padding: 7px 14px; border-radius: 6px; cursor: pointer; font-size: 12.5px; font-weight: 700;
        border: 1px solid rgba(125, 255, 138, 0.25); background: rgba(12, 32, 36, 0.75); color: #a8d4c4;
      }
      .bp-tab.active {
        border-color: #ffd858; color: #16180a;
        background: linear-gradient(90deg, #ffd858, #9dff90);
      }
      .bp-body { padding: 14px 18px 18px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 14px; }
      .bp-hero {
        padding: 12px 14px; border-radius: 8px;
        border: 1px solid rgba(255, 210, 74, 0.32); background: rgba(16, 30, 32, 0.78);
      }
      .bp-bar { height: 10px; border-radius: 5px; background: rgba(255,255,255,0.1); overflow: hidden; margin: 8px 0 6px; }
      .bp-bar-fill { height: 100%; background: linear-gradient(90deg, #ffd24a, #7dff8a); transition: width 0.25s ease; }
      .bp-mult-strip { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; font-size: 11px; }
      .bp-pill {
        padding: 3px 8px; border-radius: 4px; background: rgba(0,0,0,0.4);
        border: 1px solid rgba(125, 255, 138, 0.24); color: #bce6d4;
      }
      .bp-ch-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
      .bp-ch-card {
        padding: 10px 12px; border-radius: 7px;
        border: 1px solid rgba(85, 216, 255, 0.28); background: rgba(10, 26, 34, 0.72);
      }
      .bp-tier-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); gap: 9px; }
      .bp-tier-card {
        padding: 10px; border-radius: 7px; position: relative;
        border: 1px solid rgba(125, 255, 138, 0.2); background: rgba(10, 24, 28, 0.72);
        display: flex; flex-direction: column; gap: 5px;
      }
      .bp-tier-card.unlocked { border-color: rgba(125, 255, 138, 0.65); background: rgba(16, 42, 34, 0.78); }
      .bp-tier-card.milestone { border-color: rgba(255, 210, 74, 0.85); background: linear-gradient(180deg, rgba(48, 38, 12, 0.82), rgba(20, 22, 16, 0.88)); }
      .bp-cos-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px; }
      .bp-cos-card {
        padding: 10px 12px; border-radius: 7px; cursor: pointer;
        border: 1px solid rgba(125, 255, 138, 0.22); background: rgba(10, 24, 28, 0.75);
        display: flex; flex-direction: column; gap: 6px; transition: border-color 0.15s;
      }
      .bp-cos-card.equipped { border-color: #ffd858; box-shadow: 0 0 12px rgba(255, 216, 88, 0.28); }
      .bp-cos-card.locked { opacity: 0.56; cursor: not-allowed; }
      .bp-swatch-row { display: flex; gap: 4px; height: 10px; border-radius: 4px; overflow: hidden; }
      .bp-btn {
        padding: 6px 12px; border-radius: 5px; font-size: 12px; font-weight: 700; cursor: pointer;
        border: 1px solid rgba(125, 255, 138, 0.45); background: rgba(18, 48, 42, 0.85); color: #dcf6ea;
      }
      .bp-btn.gold { border-color: #ffd858; color: #ffd858; background: rgba(255, 216, 88, 0.14); }
      .bp-btn.danger { border-color: #ff6b7a; color: #ffb3bc; background: rgba(90, 22, 32, 0.75); }
      .bp-sec-title { font-size: 13px; font-weight: 700; color: #7dff8a; letter-spacing: 0.5px; margin-bottom: 4px; }
    `;
    document.head.appendChild(style);
  }

  function ensureOverlayEl() {
    ensureBpStyle();
    let el = document.getElementById('bp-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'bp-overlay';
      el.innerHTML = '<div id="bp-modal"></div>';
      el.addEventListener('click', (e) => {
        if (e.target === el) {
          BP_UI.open = false;
          renderBpModal();
        }
      });
      document.body.appendChild(el);
    }
    return el;
  }

  function renderBpModal() {
    const el = ensureOverlayEl();
    if (!BP_UI.open) {
      el.classList.remove('open');
      return;
    }
    el.classList.add('open');
    const modal = document.getElementById('bp-modal');
    if (!modal || typeof bpGetTierProgress !== 'function') return;

    const prog = bpGetTierProgress();
    const st = bpGetState();
    const eq = bpGetEquipped();
    const skinObj = BP_SKINS[eq.skinId] || BP_SKINS.default;
    const flameObj = BP_FLAMES[eq.flameId] || BP_FLAMES.default;
    const titleObj = BP_TITLES[eq.titleId] || BP_TITLES.default;

    let bodyHtml = '';

    if (BP_UI.tab === 'pass') {
      const chHtml = BP_CHALLENGES.map((ch) => {
        const cur = Math.min(ch.goal, Number((st.challenges && st.challenges[ch.id]) || 0));
        const pct = Math.min(100, Math.round((cur / ch.goal) * 100));
        return `
          <div class="bp-ch-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b style="color:#55d8ff;font-size:12.5px;">${esc(ch.title)}</b>
              <span style="color:#ffd858;font-size:11.5px;font-weight:700;">+${ch.rewardXp} XP</span>
            </div>
            <div style="font-size:11px;color:#9bc4d0;margin-top:3px;">${esc(ch.desc)}</div>
            <div class="bp-bar" style="height:6px;margin:6px 0 3px;"><div class="bp-bar-fill" style="width:${pct}%;"></div></div>
            <div style="font-size:11px;color:#cfe8dc;text-align:right;">${cur.toFixed(cur % 1 === 0 ? 0 : 1)} / ${ch.goal}</div>
          </div>`;
      }).join('');

      const tierHtml = BP_TIERS.map((rw) => {
        const unlocked = prog.tier >= rw.tier;
        const typeColor = rw.type === 'aircraft' ? '#ffd858' : rw.type === 'skin' ? '#7dff8a' : rw.type === 'flame' ? '#55d8ff' : rw.type === 'title' ? '#d48cff' : '#ffbb55';
        const typeTag = rw.type === 'aircraft' ? '전용 기체' : rw.type === 'skin' ? '도장 스킨' : rw.type === 'flame' ? '화염 색상' : rw.type === 'title' ? '콜사인 칭호' : '소량 KP';
        let swatchHtml = '';
        if (rw.type === 'skin' && BP_SKINS[rw.id]) {
          swatchHtml = `<div class="bp-swatch-row">${BP_SKINS[rw.id].preview.map(c => `<div style="flex:1;background:${c};"></div>`).join('')}</div>`;
        } else if (rw.type === 'flame' && BP_FLAMES[rw.id]) {
          swatchHtml = `<div class="bp-swatch-row"><div style="flex:1;background:linear-gradient(90deg,${BP_FLAMES[rw.id].swatch},#ffffff);"></div></div>`;
        }
        let actionHtml = unlocked
          ? `<span style="font-size:11px;color:#7dff8a;font-weight:700;">✓ 해금 완료</span>`
          : `<span style="font-size:11px;color:#7d9b94;">🔒 티어 ${rw.tier} 필요</span>`;
        if (unlocked && (rw.type === 'skin' || rw.type === 'flame' || rw.type === 'title')) {
          const isEq = (rw.type === 'skin' && eq.skinId === rw.id) || (rw.type === 'flame' && eq.flameId === rw.id) || (rw.type === 'title' && eq.titleId === rw.id);
          actionHtml = isEq
            ? `<span style="font-size:11px;color:#ffd858;font-weight:700;">★ 장착 중</span>`
            : `<button class="bp-btn" style="padding:3px 8px;font-size:11px;" data-bp-equip="${rw.type}:${esc(rw.id)}">즉시 장착</button>`;
        }
        return `
          <div class="bp-tier-card ${unlocked ? 'unlocked' : ''} ${rw.milestone ? 'milestone' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b style="font-size:12px;color:${rw.milestone ? '#ffd858' : '#dcf6ea'};">TIER ${rw.tier}</b>
              <span style="font-size:10.5px;color:${typeColor};font-weight:700;">${typeTag}</span>
            </div>
            <div style="font-size:12px;font-weight:700;color:#ffffff;min-height:30px;">${esc(rw.label)}</div>
            ${swatchHtml}
            <div style="margin-top:auto;padding-top:4px;display:flex;justify-content:space-between;align-items:center;">${actionHtml}</div>
          </div>`;
      }).join('');

      bodyHtml = `
        <div class="bp-hero">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <b style="font-size:16px;color:#ffd858;">TIER ${prog.tier} / ${BP_SEASON.maxTier}</b>
              <span style="font-size:12px;color:#a8d4c4;margin-left:10px;">누적 ${prog.totalXp.toLocaleString()} XP · 멀티 ${st.stats.matches || 0}판 (${st.stats.wins || 0}승 · ${st.stats.kills || 0}킬)</span>
            </div>
            <div style="font-size:12px;color:#7dff8a;">장착 중: ${esc(skinObj.name)} · ${esc(flameObj.name)}${titleObj.tag ? ` · ${esc(titleObj.tag)}` : ''}</div>
          </div>
          <div class="bp-bar"><div class="bp-bar-fill" style="width:${Math.round(prog.pct * 100)}%;"></div></div>
          <div style="display:flex;justify-content:space-between;font-size:11.5px;color:#9fc8ba;">
            <span>${prog.maxed ? '시즌 1 전 티어 달성 완료! 모든 전용 기체·도장 해금됨' : `현재 티어 진행도: ${prog.curXp} / ${prog.needXp} XP (다음 티어까지 ${prog.needXp - prog.curXp} XP)`}</span>
            <span>Tier 15: F-15S/MTD · Tier 30: XFA-27</span>
          </div>
          <div class="bp-mult-strip">
            <span class="bp-pill" style="border-color:#ff9a55;color:#ff9a55;">AI 단독 방 ×0.50 (50% 반감)</span>
            <span class="bp-pill">유저 2명 ×1.00</span>
            <span class="bp-pill" style="color:#7dff8a;">유저 3~4명 ×1.25</span>
            <span class="bp-pill" style="color:#55d8ff;">유저 5~6명 ×1.50</span>
            <span class="bp-pill" style="color:#ffd24a;">유저 7~8명 ×1.75</span>
            <span class="bp-pill" style="color:#ff85d8;">유저 9명+ ×2.00</span>
          </div>
        </div>
        <div>
          <div class="bp-sec-title">반복 멀티 챌린지 (달성 시 자동 보상 · AI 단독 방 50% 효율)</div>
          <div class="bp-ch-grid">${chHtml}</div>
        </div>
        <div>
          <div class="bp-sec-title">시즌 1 보상 트랙 (싱글플레이 · 멀티플레이 100% 공용)</div>
          <div class="bp-tier-grid">${tierHtml}</div>
        </div>`;
    } else if (BP_UI.tab === 'cosmetics') {
      const skinCards = Object.values(BP_SKINS).map((s) => {
        const unlocked = bpIsSkinUnlocked(s.id);
        const equipped = eq.skinId === s.id;
        return `
          <div class="bp-cos-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" ${unlocked ? `data-bp-equip="skin:${esc(s.id)}"` : ''}>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b style="font-size:13px;color:${equipped ? '#ffd858' : '#ffffff'};">${esc(s.name)}</b>
              <span style="font-size:11px;color:${unlocked ? (equipped ? '#ffd858' : '#7dff8a') : '#8aa29c'};">${equipped ? '★ 장착 중' : (unlocked ? '클릭 장착' : `🔒 T${s.tier}`)}</span>
            </div>
            <div class="bp-swatch-row">${s.preview.map(c => `<div style="flex:1;background:${c};"></div>`).join('')}</div>
            <div style="font-size:11px;color:#9fc8ba;">${esc(s.desc)}</div>
          </div>`;
      }).join('');

      const flameCards = Object.values(BP_FLAMES).map((f) => {
        const unlocked = bpIsFlameUnlocked(f.id);
        const equipped = eq.flameId === f.id;
        return `
          <div class="bp-cos-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" ${unlocked ? `data-bp-equip="flame:${esc(f.id)}"` : ''}>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b style="font-size:13px;color:${equipped ? '#ffd858' : '#ffffff'};">${esc(f.name)}</b>
              <span style="font-size:11px;color:${unlocked ? (equipped ? '#ffd858' : '#7dff8a') : '#8aa29c'};">${equipped ? '★ 장착 중' : (unlocked ? '클릭 장착' : `🔒 T${f.tier}`)}</span>
            </div>
            <div class="bp-swatch-row"><div style="flex:1;background:linear-gradient(90deg,${f.swatch},#ffffff);"></div></div>
          </div>`;
      }).join('');

      const titleCards = Object.values(BP_TITLES).map((t) => {
        const unlocked = bpIsTitleUnlocked(t.id);
        const equipped = eq.titleId === t.id;
        return `
          <div class="bp-cos-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" ${unlocked ? `data-bp-equip="title:${esc(t.id)}"` : ''}>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b style="font-size:13px;color:${esc(t.color)};">${esc(t.tag || t.name)}</b>
              <span style="font-size:11px;color:${unlocked ? (equipped ? '#ffd858' : '#7dff8a') : '#8aa29c'};">${equipped ? '★ 장착 중' : (unlocked ? '클릭 장착' : `🔒 T${t.tier}`)}</span>
            </div>
          </div>`;
      }).join('');

      bodyHtml = `
        <div>
          <div class="bp-sec-title">전용 도장 스킨 (싱글 격납고 · 멀티플레이 전 기체 실시간 적용)</div>
          <div class="bp-cos-grid">${skinCards}</div>
        </div>
        <div>
          <div class="bp-sec-title">애프터버너 화염 색상</div>
          <div class="bp-cos-grid">${flameCards}</div>
        </div>
        <div>
          <div class="bp-sec-title">콜사인 칭호 배지 (멀티 로비 · 스코어보드 · 교전 네임태그 표시)</div>
          <div class="bp-cos-grid">${titleCards}</div>
        </div>`;
    } else {
      const exclusives = [
        {
          key: 'f15smtd',
          tier: 15,
          badge: 'TIER 15 중간 마일스톤',
          highlights: '4.5세대 초고기동 TVC 실험기 · 전방 카나드 + 2D 사각 추력편향 노즐 · AIM-9X/QAAM · SDB/JASSM/LRASM',
        },
        {
          key: 'xfa27',
          tier: 30,
          badge: 'TIER 30 시즌 최종 보상',
          highlights: '6세대 가변익 카나드 스텔스 슈퍼기 · 6표적 동시 교전 · Darkfire BVRAAM · QAAM · 스텔스/슈퍼크루즈/TVC',
        },
      ];
      bodyHtml = exclusives.map((ex) => {
        const ac = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[ex.key]) || { name: ex.key, desc: '' };
        const flavor = (typeof AC_FLAVOR !== 'undefined' && Array.isArray(AC_FLAVOR[ex.key])) ? AC_FLAVOR[ex.key] : [];
        const unlocked = bpGetCurrentTier() >= ex.tier;
        return `
          <div class="bp-hero" style="border-color:${unlocked ? '#7dff8a' : 'rgba(255,210,74,0.55)'};">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
              <div>
                <span style="font-size:11px;font-weight:700;color:#ffd858;">${esc(ex.badge)}</span>
                <div style="font-size:18px;font-weight:700;color:#ffffff;margin-top:2px;">${esc(ac.name)}</div>
              </div>
              <span style="padding:5px 12px;border-radius:5px;font-size:12px;font-weight:700;background:${unlocked ? 'rgba(60,180,100,0.25)' : 'rgba(255,210,74,0.12)'};border:1px solid ${unlocked ? '#7dff8a' : '#ffd858'};color:${unlocked ? '#7dff8a' : '#ffd858'};">
                ${unlocked ? '✓ 해금 완료 · 싱글/멀티 격납고 출격 가능' : `🔒 배틀패스 티어 ${ex.tier} 달성 시 자동 해금 (현재 T${prog.tier})`}
              </span>
            </div>
            <div style="font-size:12px;color:#55d8ff;margin-top:8px;">${esc(ex.highlights)}</div>
            <div style="margin-top:8px;font-size:12px;line-height:1.55;color:#cfe8dc;">${flavor.map(p => `<p style="margin:4px 0;">${esc(p)}</p>`).join('')}</div>
          </div>`;
      }).join('');
    }

    modal.innerHTML = `
      <div class="bp-hdr">
        <div>
          <div class="bp-title" id="bp-secret-title" style="cursor:default;user-select:none;">★ ${esc(BP_SEASON.name)}</div>
          <div class="bp-sub">${esc(BP_SEASON.subtitle)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          ${BP_UI.devBoxOpen ? `
            <div style="display:flex;align-items:center;gap:6px;padding:4px 8px;border:1px solid rgba(255,216,88,0.45);border-radius:6px;background:rgba(12,24,18,0.88);">
              <input id="bp-dev-code-in" type="text" maxlength="14" placeholder="12자리 코드" style="width:128px;padding:4px 7px;border:1px solid rgba(110,190,155,0.45);border-radius:4px;background:rgba(6,12,10,0.92);color:#ffd858;font-family:monospace;font-size:12px;text-transform:uppercase;" />
              <button class="bp-btn" id="bp-dev-code-btn" style="padding:4px 10px;font-size:11.5px;">적용</button>
              ${BP_UI.devMsg ? `<span style="font-size:11px;color:${BP_UI.devErr ? '#ff6b7a' : '#7dff8a'};">${esc(BP_UI.devMsg)}</span>` : ''}
            </div>` : ''}
          <button class="bp-btn danger" data-bp-act="close">닫기 [ESC]</button>
        </div>
      </div>
      <div class="bp-tabs">
        <button class="bp-tab ${BP_UI.tab === 'pass' ? 'active' : ''}" data-bp-tab="pass">시즌 패스 (30 티어)</button>
        <button class="bp-tab ${BP_UI.tab === 'cosmetics' ? 'active' : ''}" data-bp-tab="cosmetics">도장 · 화염 · 칭호 장착</button>
        <button class="bp-tab ${BP_UI.tab === 'aircraft' ? 'active' : ''}" data-bp-tab="aircraft">배패 전용 기체 (2종)</button>
      </div>
      <div class="bp-body">${bodyHtml}</div>
    `;

    const secretTitle = modal.querySelector('#bp-secret-title');
    if (secretTitle) {
      secretTitle.addEventListener('click', () => {
        BP_UI.secretClicks = (BP_UI.secretClicks || 0) + 1;
        if (BP_UI.secretClicks >= 5) {
          BP_UI.secretClicks = 0;
          BP_UI.devBoxOpen = !BP_UI.devBoxOpen;
          BP_UI.devMsg = '';
          renderBpModal();
        }
      });
    }
    const devBtn = modal.querySelector('#bp-dev-code-btn');
    const devIn = modal.querySelector('#bp-dev-code-in');
    const submitDevCode = () => {
      if (!devIn || typeof bpRedeemHiddenCode !== 'function') return;
      const res = bpRedeemHiddenCode(devIn.value);
      if (res && res.ok) {
        BP_UI.devErr = false;
        BP_UI.devMsg = `TIER ${res.newTier} 달성!`;
        if (typeof window.syncMpCosmetics === 'function') window.syncMpCosmetics();
      } else {
        BP_UI.devErr = true;
        BP_UI.devMsg = (res && res.reason) || '코드 오류';
      }
      renderBpModal();
    };
    if (devBtn) devBtn.addEventListener('click', submitDevCode);
    if (devIn) {
      devIn.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); submitDevCode(); }
      });
    }

    modal.querySelectorAll('[data-bp-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        BP_UI.tab = b.getAttribute('data-bp-tab') || 'pass';
        renderBpModal();
      });
    });
    modal.querySelectorAll('[data-bp-act="close"]').forEach((b) => {
      b.addEventListener('click', () => {
        BP_UI.open = false;
        renderBpModal();
      });
    });
    modal.querySelectorAll('[data-bp-equip]').forEach((card) => {
      card.addEventListener('click', () => {
        const val = card.getAttribute('data-bp-equip') || '';
        const [kind, id] = val.split(':');
        let ok = false;
        if (kind === 'skin') ok = bpEquipSkin(id);
        else if (kind === 'flame') ok = bpEquipFlame(id);
        else if (kind === 'title') ok = bpEquipTitle(id);
        if (ok) {
          if (typeof window.syncMpCosmetics === 'function') window.syncMpCosmetics();
          renderBpModal();
        }
      });
    });
  }

  window.openBattlePassModal = function (initialTab) {
    if (initialTab) BP_UI.tab = initialTab;
    BP_UI.open = true;
    renderBpModal();
  };

  window.closeBattlePassModal = function () {
    BP_UI.open = false;
    renderBpModal();
  };

  window.isBattlePassModalOpen = function () {
    return !!BP_UI.open;
  };

  window.addEventListener('keydown', (e) => {
    if (BP_UI.open && e.key === 'Escape') {
      BP_UI.open = false;
      renderBpModal();
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);
})();
