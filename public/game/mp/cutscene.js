(function () {
  'use strict';
  const _MP = window._MP || (window._MP = {});
  const MP_STATE = _MP.MP_STATE;
  function renderMpOverlay() {
    if (_MP.renderMpOverlay) _MP.renderMpOverlay();
  }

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
    const reconAcSet = new Set(['sr71a', 'mig25rb', 'tornado_gr4a', 'j8fr']);
    const specialAcSet = new Set(['mig31', 'mig31k', 'f14d', 'f15jsi', 'pakdp', 'ea18g', 'j16d', 'j15dt', 'su24mp', 'tornado_ecr', 'f35c_nuke', 'ac130', 'x40', 'cfa44', 'pwmk1', 'adfx02', 'x02s', 'adf11f', 'xfa27', 'adf01', 'sr71a', 'mig25rb', 'tornado_gr4a', 'j8fr']);
    const getCat = (r) => {
      const k = String(r.aircraft || '').toLowerCase();
      if (typeof AIRCRAFT_CLASS !== 'undefined' && AIRCRAFT_CLASS[k] && AIRCRAFT_CLASS[k].cat) return AIRCRAFT_CLASS[k].cat;
      if (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[k] && AIRCRAFT[k].role) return AIRCRAFT[k].role;
      return r.role || 'FIGHTER';
    };
    const mvpBuckets = [
      { key: 'FIGHTER', title: '공중우세 MVP', col: '#38e8ff', test: (r) => !specialAcSet.has(String(r.aircraft || '').toLowerCase()) && getCat(r) === 'FIGHTER' },
      { key: 'MULTI',   title: '멀티롤·전폭 MVP', col: '#a78bfa', test: (r) => !specialAcSet.has(String(r.aircraft || '').toLowerCase()) && (getCat(r) === 'MULTIROLE' || getCat(r) === 'STRIKE') },
      { key: 'ATTACK',  title: '침투·공격·폭격 MVP', col: '#f59e0b', test: (r) => !specialAcSet.has(String(r.aircraft || '').toLowerCase()) && (getCat(r) === 'PENETRATOR' || getCat(r) === 'ATTACK' || getCat(r) === 'ATTACK_HELI' || getCat(r) === 'BOMBER' || String(r.aircraft || '').toLowerCase() === 'bm335') },
      { key: 'SPECIAL', title: '요격·전자전·지원 MVP', col: '#ff70d8', test: (r) => specialAcSet.has(String(r.aircraft || '').toLowerCase()) || ['SPECIAL', 'INTERCEPTOR', 'SEAD_EW', 'RECON', 'TRANSPORT_HELI'].includes(getCat(r)) },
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
          if (reconAcSet.has(k)) {
            actionKind = 'RECON_STRATO_ZOOM';
            actionName = '성층권 초고속 정찰 패스 · 전장 감시';
            actionDesc = '시야가 성층권 상공으로 올라가며 줌인 · 고고도 초고속 비행 중인 정찰기 포착';
          } else if (beamAcSet.has(k)) {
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
      // 정찰기 MVP는 저고도 편대비행에서 제외 (마지막 특수기 차례에서 성층권 줌인으로 단독 등장!)
      const escortLineup = fourClassOnly.filter((e) => !reconAcSet.has(String((e.player && e.player.aircraft) || '').toLowerCase())).slice(0, 4);
      const fallbackPilots = poolForMvp.filter((r) => r.id !== winAwPlayer.id && !r.isAwacs && !reconAcSet.has(String(r.aircraft || '').toLowerCase()));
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
      if (kind === 'RECON_STRATO_ZOOM') {
        // [정찰기 MVP 전용 막] 저고도 하늘에서 성층권 상공으로 시야가 올라가며 줌인 → 고고도 초고속 비행 정찰기 클로즈업!
        const acK = String(act.player.aircraft || 'sr71a').toLowerCase();
        const panU = Math.min(1, u / 0.48);
        const easeU = panU * panU * (3 - 2 * panU);
        // 성층권 어두운 남색~우주 경계 하늘 오버레이 + 고고도 별빛
        ctx.save();
        const stratoSky = ctx.createLinearGradient(0, 0, 0, Hc);
        stratoSky.addColorStop(0, `rgba(2, 5, 16, ${(0.25 + easeU * 0.72).toFixed(3)})`);
        stratoSky.addColorStop(0.55, `rgba(6, 18, 44, ${(0.18 + easeU * 0.65).toFixed(3)})`);
        stratoSky.addColorStop(1, `rgba(18, 46, 82, ${(0.12 + easeU * 0.45).toFixed(3)})`);
        ctx.fillStyle = stratoSky;
        ctx.fillRect(0, 0, Wc, Hc);
        if (easeU > 0.25) {
          ctx.fillStyle = `rgba(210,235,255,${((easeU - 0.25) * 0.75).toFixed(3)})`;
          for (let si = 0; si < 38; si++) {
            const sx = ((si * 173) % 997) / 997 * Wc;
            const sy = ((si * 311) % 613) / 613 * Hc * 0.52;
            ctx.fillRect(sx, sy, 1.8 * dpr, 1.8 * dpr);
          }
        }
        ctx.restore();

        // 카메라가 아래에서 위로 시야를 치켜올리며 망원 줌인(focal 증가)
        const zoomFocal = focal * (0.72 + easeU * 0.85);
        const heroPos = [-12 + u * 26, 22 - easeU * 4, 8 - u * 16];
        const lookY = 2 + easeU * (heroPos[1] - 2);
        const camDist = 62 - easeU * 34;
        const cam = buildCam(
          [heroPos[0] - 10 + u * 14, heroPos[1] - 18 + easeU * 14, heroPos[2] + camDist],
          [heroPos[0], lookY, heroPos[2]]
        );
        drawModel3D(acK, heroPos, 0.08, 0.02, Math.sin(u * Math.PI) * 0.14, 1.05, cam.camP, cam.camF, cam.camR, cam.camU, zoomFocal, true);

        // 마하 3+ 초고속 기류 스트릭 & 하방 정찰 SAR 스캔 빔
        const hp2d = projW(cam, heroPos);
        if (hp2d && easeU > 0.3) {
          ctx.save();
          // 하방 정찰 스캔 펄스 콘
          const beamG = ctx.createLinearGradient(hp2d[0], hp2d[1], hp2d[0], Hc);
          beamG.addColorStop(0, 'rgba(56,242,255,0.28)');
          beamG.addColorStop(1, 'rgba(56,242,255,0)');
          ctx.fillStyle = beamG;
          ctx.beginPath();
          ctx.moveTo(hp2d[0], hp2d[1] + 6 * dpr);
          ctx.lineTo(hp2d[0] - 85 * dpr, Hc);
          ctx.lineTo(hp2d[0] + 85 * dpr, Hc);
          ctx.closePath();
          ctx.fill();
          // 초고속 성층권 콘트레일 스트릭
          ctx.strokeStyle = 'rgba(200,235,255,0.42)';
          ctx.lineWidth = 2.2 * dpr;
          for (const side of [-1, 1]) {
            const tp0 = projW(cam, [heroPos[0] + side * 4.2, heroPos[1], heroPos[2] - 8]);
            const tp1 = projW(cam, [heroPos[0] + side * 4.2, heroPos[1], heroPos[2] - 75]);
            if (tp0 && tp1) {
              ctx.beginPath(); ctx.moveTo(tp0[0], tp0[1]); ctx.lineTo(tp1[0], tp1[1]); ctx.stroke();
            }
          }
          ctx.restore();
        }
      } else if (kind === 'AWACS_ESCORT') {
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


  _MP.buildClassMvpsFromResult = buildClassMvpsFromResult;
  _MP.finishMvpCutscene = finishMvpCutscene;
  _MP.startMvpCutscene = startMvpCutscene;
})();
