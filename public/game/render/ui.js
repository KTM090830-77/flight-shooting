// [render/ui.js] 격납고/무장/도감 UI · 무전/브리핑 · 보스 3D 렌더러 · 튜토리얼/터렛/실루엣/IFLOLS/TFR/기상

function drawActuationDemoBar(ctx, x, y, w, h, ac, model, sel, hitArr) {
  if (typeof getAircraftRigCapabilities !== 'function') return;
  const caps = getAircraftRigCapabilities(ac, model);
  const d = (sel && sel.demo) ? sel.demo : { mode: 'off' };
  const isManual = d.mode === 'manual';
  const chips = [
    { label: '기본', act: 'demoSetOff', on: d.mode === 'off', col: '#7dff8a' },
    { label: '[M] 자동시연', act: 'demoToggleAuto', on: d.mode === 'auto', col: '#ffd24a' },
    { label: '기어', act: 'demoToggle', demoKey: 'gear', on: isManual && !!d.gear, col: '#5be3ff' },
    { label: '브레이크', act: 'demoToggle', demoKey: 'brake', on: isManual && !!d.brake, col: '#5be3ff' },
  ];
  if (caps.hasSwing) chips.push({ label: '가변익', act: 'demoToggle', demoKey: 'sweep', on: isManual && !!d.sweep, col: '#7df9b8' });
  if (caps.hasVtol) chips.push({ label: 'VTOL', act: 'demoToggle', demoKey: 'vtol', on: isManual && !!d.vtol, col: '#ffae52' });
  if (caps.hasTvc) chips.push({ label: 'TVC·AB', act: 'demoToggle', demoKey: 'tvc', on: isManual && !!d.tvc, col: '#ff8e47' });
  if (caps.hasReverser) chips.push({ label: '역추력', act: 'demoToggle', demoKey: 'reverser', on: isManual && !!d.reverser, col: '#ffb86c' });
  if (caps.hasX02Fold) chips.push({ label: '고속수납', act: 'demoToggle', demoKey: 'x02fold', on: isManual && !!d.x02fold, col: '#9fe4ff' });

  const gap = 4;
  const totalGap = gap * Math.max(0, chips.length - 1);
  const chipW = Math.min(82, Math.floor((w - totalGap) / chips.length));
  const rowW = chipW * chips.length + totalGap;
  let cx = x + Math.floor((w - rowW) / 2);

  for (let i = 0; i < chips.length; i++) {
    const ch = chips[i];
    const bg = ch.on ? 'rgba(26, 62, 74, 0.94)' : 'rgba(8, 18, 22, 0.84)';
    const bd = ch.on ? ch.col : 'rgba(95, 165, 145, 0.36)';
    const tc = ch.on ? ch.col : '#a4c4bc';
    drawChamferBox(ctx, cx, y, chipW, h, bg, bd, 4, ch.on ? 1.6 : 1.0);
    txtFit(ctx, ch.label, cx + chipW / 2, y + h * 0.67, chipW - 8, tc, 'center', 10.5, 8);
    if (hitArr) {
      hitArr.push({ x: cx, y, w: chipW, h, act: ch.act, demoKey: ch.demoKey || null });
    }
    cx += chipW + gap;
  }
}

function loadoutLabel(L, ac) {
  const parts = [];
  if (L.ac130) {
    parts.push(`105mm M102 x${L.c105 || 50}`);
    parts.push(`40mm L/60 x${L.c40 || 1200}`);
    parts.push(`20mm M61 HE x${L.gun || 2500}`);
  }
  if (L.torpedo) parts.push(torpedoName(ac) + ' x' + L.torpedo);
  if (L.asroc) parts.push(ASROC_SPEC.name + ' x' + L.asroc);
  if (L.bombs) parts.push(BOMB[L.bomb].name + ' x' + L.bombs);
  if (L.sdb) parts.push(SDB.name + ' x' + L.sdb);
  if (L.gbu27) parts.push((typeof GBU27 !== 'undefined' ? GBU27.name : 'GBU-27 Paveway III') + ' x' + L.gbu27);
  if (L.gbu31) parts.push(GBU31.name + ' x' + L.gbu31);
  if (L.gbu32) parts.push(GBU32.name + ' x' + L.gbu32);
  if (L.aasm) parts.push('AASM Hammer x' + L.aasm);
  if (L.umpk500) parts.push((typeof UMPK500 !== 'undefined' ? UMPK500.name : 'UMPK-500') + ' x' + L.umpk500);
  if (L.umpk1500) parts.push((typeof UMPK1500 !== 'undefined' ? UMPK1500.name : 'UMPK-1500') + ' x' + L.umpk1500);
  if (L.ls6) parts.push((typeof LS6 !== 'undefined' ? LS6.name : 'LS-6/250') + ' x' + L.ls6);
  if (L.kggb) parts.push((typeof KGGB !== 'undefined' ? KGGB.name : 'KGGB') + ' x' + L.kggb);
  if (L.jsow) parts.push((typeof JSOW !== 'undefined' ? JSOW.name : 'AGM-154 JSOW') + ' x' + L.jsow);
  if (L.spear3) parts.push((typeof SPEAR3 !== 'undefined' ? SPEAR3.name : 'SPEAR 3') + ' x' + L.spear3);
  if (L.b61_13) parts.push((typeof B61_13 !== 'undefined' ? B61_13.name : 'B61-13 전술핵') + ' x' + L.b61_13);
  if (L.rockets) {
    const rk = L.rocketKind === 'zuni' ? 'LAU-10 Zuni'
      : L.rocketKind === 's24b' ? 'S-24B'
      : L.rocketKind === 'sneb68' ? 'SNEB 68mm'
      : L.rocketKind === 'type90' ? 'Type 90-1'
      : String(L.rocketKind || '').startsWith('s8') ? 'S-8KOM' : 'Hydra-70';
    parts.push(rk + ' x' + L.rockets);
  }
  if (L.vikhr) parts.push((typeof VIKHR !== 'undefined' ? VIKHR.name : '9K121 Vikhr-1') + ' x' + L.vikhr);
  if (L.agm) {
    const agmLbl = L.agmKind === 'kab500' ? KAB.name
      : (L.agmKind === 'agm12' && typeof AGM12 !== 'undefined') ? AGM12.name
      : (L.agmKind === 'kh23' && typeof KH23 !== 'undefined') ? KH23.name
      : (L.agmKind === 'as30' && typeof AS30 !== 'undefined') ? AS30.name
      : (L.agmKind === 'walleye' && typeof WALLEYE !== 'undefined') ? WALLEYE.name
      : AGM.name;
    parts.push(agmLbl + ' x' + L.agm);
  }
  if (L.kh59) parts.push(KH59.name + ' x' + L.kh59);
  if (L.kh69) parts.push(KH69.name + ' x' + L.kh69);
  if (L.jassm) parts.push((typeof JASSM !== 'undefined' ? JASSM.name : 'AGM-158B JASSM-ER') + ' x' + L.jassm);
  if (L.lrasm) parts.push((typeof LRASM !== 'undefined' ? LRASM.name : 'AGM-158C LRASM') + ' x' + L.lrasm);
  if (L.cheonryong) parts.push((typeof CHEONRYONG !== 'undefined' ? CHEONRYONG.name : '천룡 ALCM') + ' x' + L.cheonryong);
  if (L.scalp) parts.push((typeof SCALP !== 'undefined' ? SCALP.name : 'SCALP-EG') + ' x' + L.scalp);
  if (L.kh29) parts.push(KH29.name + ' x' + L.kh29);
  if (L.kh31p) {
    const armLbl = (L.armKind === 'agm45' && typeof AGM45 !== 'undefined') ? AGM45.name
      : (L.armKind === 'kh25mp' && typeof KH25MP !== 'undefined') ? KH25MP.name
      : (L.armKind === 'martel' && typeof AS37_MARTEL !== 'undefined') ? AS37_MARTEL.name
      : KH31P.name;
    parts.push(armLbl + ' x' + L.kh31p);
  }
  if (L.aargm) parts.push(AARGM.name + ' x' + L.aargm);
  if (L.hasTls) parts.push('ZOI-TLS');
  if (L.mpbm) parts.push('MPBM x' + L.mpbm);
  if (L.hasIepws === true) parts.push('IEPWS');
  else if (L.hasIepws === false && ac && ac.key === 'adfx02') parts.push('표준 고출력 레이더');
  if (L.hasRailgun) {
    const rSp = L.railgunSpec;
    parts.push(rSp ? `${rSp.name}${rSp.charges > 1 ? ' x' + rSp.charges : ''}` : 'EML 레일건');
  }
  if (L.admm) parts.push('ADMM x' + L.admm);
  if (L.bmlu) parts.push('BML-U x' + L.bmlu);
  if (L.uav45) parts.push((L.uavType === 'raven_plsl' ? 'PLSL UAV x' : L.uavType === 'x40tls' ? 'X-40 TLS UAV x' : 'UAV-45 x') + L.uav45);
  if (L.kh47) parts.push(KH47.name + ' x' + L.kh47);
  if (L.ashm) parts.push(ashmName(ac) + ' x' + L.ashm);
  if (L.aim120) {
    const t120 = L.aim120Type;
    const nm120 = t120
      ? (t120 === 'mica_em' && !(typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled) && micaEmNgUnlocked()
          ? WPN.mica_em_ng.name
          : (WPN[t120] ? WPN[t120].name : t120.toUpperCase()))
      : ((ac && ac.ammoNames && ac.ammoNames.aim120) || (aim120dUnlocked() ? 'AIM-120D' : 'AIM-120C'));
    parts.push(nm120 + ' x' + L.aim120);
  }
  if (L.aim7) parts.push(((L.aim7Type && WPN[L.aim7Type]) ? WPN[L.aim7Type].name : aim7pUnlocked() ? 'AIM-7P' : 'AIM-7M') + ' x' + L.aim7);
  if (L.aim9) {
    const t9 = L.aim9Type;
    const nm9 = t9
      ? (t9 === 'mica_ir' && !(typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled) && micaIrNgUnlocked()
          ? WPN.mica_ir_ng.name
          : (WPN[t9] ? WPN[t9].name : t9.toUpperCase()))
      : ((ac && ac.ammoNames && ac.ammoNames.aim9) || 'AIM-9X');
    parts.push(nm9 + ' x' + L.aim9);
  }
  if (L.gunPod === true) parts.push('GAU-22/A 건포드');
  else if (L.gunPod === false && (!ac || !(ac.gun > 0))) parts.push('기총 미장착');
  if (L.externalStrike) parts.push('[외장·RCS↑]');
  if (Array.isArray(L._treeSubst) && L._treeSubst.length) parts.push(`[미해금 대체: ${L._treeSubst[0]}]`);
  return parts.join(' + ');
}

const SEL_COL = { a10: [112, 122, 114], ac130: [96, 104, 110], f117a: [28, 30, 36], ah64e: [74, 84, 68], uh60m: [68, 76, 66], ka52: [66, 74, 78], mi8amtsh: [84, 94, 72], z10me: [52, 58, 62], z20: [56, 64, 68], rafale: [132, 144, 158], rafale_m: [112, 126, 146], rafale_f5: [118, 134, 154], f4e: [142, 148, 152], f4ej_kai: [144, 152, 162], f1_jp: [116, 134, 108], f15j: [142, 154, 170], f2a: [58, 92, 136], x2_jp: [226, 228, 234], f15jsi: [128, 142, 160], f35a_jp: [106, 116, 132], f35b_jp: [114, 124, 140], f3_jp: [82, 102, 132], f16: [150, 160, 178], f16v: [165, 180, 200], f15: [140, 150, 170], f15e: [96, 106, 118], f15ex: [155, 165, 185], f15smtd: [218, 224, 236], f18c: [142, 158, 178], f18: [150, 165, 185], ea18g: [110, 130, 140], a7d: [122, 132, 118], f8e: [158, 166, 174], f14d: [146, 158, 174], a4m: [148, 156, 162], a6e: [126, 136, 144], mig21: [148, 158, 148], su17m4: [124, 134, 114], su24: [120, 135, 115], su34: [130, 140, 125], tu22: [110, 120, 130], mig31: [138, 146, 158], mig31k: [118, 126, 140], su27: [142, 162, 182], su30sm2: [110, 128, 148], su33: [115, 138, 165], yak38m: [88, 106, 126], yak141: [104, 120, 138], mig29kr: [118, 132, 148], su35: [165, 165, 150], su47: [46, 50, 58], su75: [88, 98, 114], f22: [100, 108, 124], su57: [135, 146, 152], f35a: [108, 118, 134], f35c: [115, 124, 138], f35b: [122, 132, 146], f35b_eur: [114, 126, 142], f35c_nuke: [92, 98, 110], f35a_eur: [106, 118, 134], mirage3: [162, 170, 178], m2000: [132, 148, 166], jaguar: [118, 128, 112], tornado_ids: [114, 122, 118], tornado_gr4: [122, 130, 138], tornado_ecr: [110, 122, 128], j35j: [136, 148, 154], ja37: [104, 122, 106], gripen_c: [148, 156, 166], gripen_e: [132, 144, 158], super_etendard: [114, 128, 144], harrier_gr3: [92, 108, 92], harrier_na: [108, 118, 126], harrier2p: [118, 130, 144], x40: [222, 224, 228], xfa27: [68, 76, 92], cfa44: [78, 84, 102], pwmk1: [58, 62, 74], adfx02: [215, 220, 228], x02s: [208, 216, 228], adf11f: [36, 40, 50], mig29smt: [134, 148, 156], su25sm3: [104, 116, 108], ef2000: [148, 158, 170], b1b: [86, 92, 102], bm335: [92, 98, 108], j7e: [152, 160, 154], q5e: [128, 138, 124], jh7a: [138, 148, 156], jh7a2: [124, 136, 148], j15: [136, 148, 162], j15t: [118, 132, 148], j35: [102, 114, 130], j20: [94, 104, 116], j16d: [114, 126, 142], h6k: [128, 136, 144], h20: [62, 68, 78], kf21: [146, 156, 168], kf21_b2: [134, 145, 160], kf21_b3: [88, 96, 110], kf5e: [156, 166, 174], fa50: [142, 156, 172], kf16u: [128, 140, 156], f15k: [96, 106, 118], f15k_upg: [82, 96, 112], j10c: [148, 156, 166], j16: [124, 134, 148], f47: [84, 92, 108], faxx: [94, 108, 126], j50: [78, 88, 104], j36: [68, 74, 84], pakdp: [92, 100, 114], pakda: [52, 58, 68], gcap: [98, 110, 126], fcas: [112, 124, 140], kfxx: [86, 98, 114], b2a: [44, 48, 56], tu160m2: [232, 236, 240], su24mp: [112, 128, 120], f35a_rok: [104, 116, 134], j15dt: [110, 126, 146], f86f: [188, 194, 202], f84f: [176, 182, 188], f9f: [62, 84, 124], fj4b: [164, 170, 178], mig17f: [172, 178, 174], mig19s: [166, 174, 172], f86f_rok: [184, 192, 202], hunter_f6: [132, 142, 126], mystere4: [172, 178, 184], sea_hawk: [108, 122, 134], j29f: [164, 172, 166], j5: [168, 174, 166], j6: [162, 170, 164], f86f_jp: [182, 188, 196], sr71a: [34, 38, 44], mig25rb: [142, 152, 162], tornado_gr4a: [116, 126, 130], j8fr: [184, 192, 200] };

const MISSION_NAMES = { 1: '요격', 2: '대공망 제압', 3: '강철의 폭풍', 4: '해상 함대 돌파', 5: '비상 탈출', 5.5: '[CLASSIFIED]', 5.6: '잿빛 활주로', 6: '협곡 침투', 7: '정의와 자유', 8: '100만의 생명', 9: '육상 전함 저지선', 10: '샹들리에', 12: '풍차 습격', 13: '무한히 푸른 하늘', 11: '아레나·자유비행' };

const ARENA_OPTIONS = {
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
    { key: '27', name: 'Su-27SM Flanker (R-73)' },
    { key: '33', name: 'Su-33 Flanker-D (R-27ER/R-73)' },
    { key: 'MIX', name: '동·서방 혼성 편대 (F-16/15/18 + Su-27/34)' },
    { key: 'su35', name: 'Su-35S [ACE: DRAGONFLY 1]' },
    { key: 'f22', name: 'F-22A [ACE: COMMISSAR]' },
    { key: 'su57', name: 'Su-57 [ACE: GHOST 1]' },
    { key: 'x40', name: 'X-40 [ACE: NIGHTMARE 1]' },
    { key: 'adfx02', name: 'ADFX-02 [ACE: MORGAN]' },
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
    { key: 'CANYON', name: '협곡 지형 (M6)' },
    { key: 'BLACK', name: '블랙마운틴 (M5.5)' },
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

if (typeof window !== 'undefined') window.ARENA_OPTIONS = ARENA_OPTIONS;

function drawChamferBox(ctx, x, y, w, h, fill, stroke, cut, lineW) {
  const c = cut != null ? cut : 10;
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + c);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineW || 1.5; ctx.stroke(); }
}

function drawStatBar(ctx, label, valText, frac, x, y, w, col) {
  const valNeedW = Math.ceil(measureTxtW(ctx, valText, 12));
  const valMaxW = Math.min(valNeedW + 4, Math.max(70, Math.floor(w * 0.58)));
  const lblMaxW = Math.max(60, w - valMaxW - 10);
  txtFit(ctx, label, x, y, lblMaxW, '#9bc', 'left', 12, 8.5);
  txtFit(ctx, valText, x + w, y, valMaxW, '#fff', 'right', 12, 8.5);
  const by = y + 6, bh = 7, f = clamp(frac, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x, by, w, bh);
  if (f > 0) {
    ctx.fillStyle = col || '#7dff8a';
    ctx.fillRect(x, by, w * f, bh);
  }
  ctx.strokeStyle = 'rgba(125,255,138,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, by, w, bh);
}

function drawSelect(ctx, sel) {
  sel.hits = [];
  const ms = sel.mission || 1;
  const isArena = ms === 11;
  const effMs = isArena ? ((sel.arena && sel.arena.loMission) || 1) : ms;
  const order = selAcOrder(isArena ? 1 : ms);
  const n = order.length;
  sel.ai = clamp(sel.ai || 0, 0, n - 1);

  const curIdx = sel.ai;
  const baseKey = order[curIdx];
  const toggleM = AC_MASTERY[baseKey];
  const toggleable = !!(toggleM && !toggleM.swap && !toggleM.inspectOnlyToggle && acMasteryOn(baseKey));
  const ac = AIRCRAFT[effectiveAcKey(baseKey, baseKey === 'f35c' ? !!(sel.acUp && sel.acUp[curIdx]) : (sel.acUp && sel.acUp[curIdx]))];
  const list = loadoutsOf(ac, effMs);
  const curLoIdx = clamp(sel.lo[curIdx] || 0, 0, list.length - 1);
  const curL = list[curLoIdx];

  // 1) 배경 전술 격자 그리드
  ctx.fillStyle = '#050b0e';
  ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(70, 180, 120, 0.08)';
  ctx.lineWidth = 1;
  const gStep = 44, gOff = (sel.t * 8) % gStep;
  for (let x = -gOff; x < VW; x += gStep) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
  for (let y = -gOff; y < VH; y += gStep) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

  const padX = Math.max(24, Math.floor((VW - 1360) / 2));
  const usableW = VW - padX * 2;

  // 2) 최상단 헤더 바: 1단(타이틀 + 6단계 난이도 + 요약) / 2단(전용 기능·모드 툴바 8개) / 3단(미션 탭 7개 전체 폭 균등 배치)
  const topY = 14, topH = 128;
  drawChamferBox(ctx, padX, topY, usableW, topH, 'rgba(8, 20, 16, 0.92)', 'rgba(125, 255, 138, 0.45)', 12, 1.8);

  const spUnlocked = typeof isBaseCampaignAllCleared === 'function' && isBaseCampaignAllCleared();
  if (!spUnlocked && sel.spMode) sel.spMode = false;

  // [1단 좌측] 타이틀 & 캠페인 모드 표시 / [1단 우측] 6단계 난이도 선택 버튼 (우상단 전체화면 셸 버튼과 비겹침 여백 확보)
  const campTitle = sel.spMode
    ? 'TACTICAL HANGAR — THE UNSUNG ACES: bird of War [SP CAMPAIGN]'
    : 'TACTICAL HANGAR — SORTIE PREPARATION [MAIN CAMPAIGN]';
  const curDiff = sel.diff || 'normal';
  const curDiffObj = DIFFICULTIES[curDiff] || DIFFICULTIES.normal;
  const diffCols = { easy: '#6cf', normal: '#7dff8a', hard: '#fa4', ace: '#ff5a5a', apex: '#e066ff', omega: '#ff3399' };
  const dOrder = typeof DIFF_ORDER !== 'undefined' ? DIFF_ORDER : ['easy', 'normal', 'hard', 'ace', 'apex', 'omega'];
  const compactHdr = usableW < 1140;
  const dw = compactHdr ? 46 : 56, dgap = 4;
  const dTotalW = dw * dOrder.length + dgap * (dOrder.length - 1);
  // 1440px 미만 뷰포트에서 우상단 고정 전체화면(DesktopHudShell) 버튼과 겹치지 않도록 1단 우측 안전 여백 확보
  const shellSafeR = Math.max(0, 122 - padX);
  const diffStartX = padX + usableW - dTotalW - 14 - shellSafeR;
  let dx = diffStartX;
  const dy = topY + 8, dh = 22;

  // [출격 연료 적재량 선택] 난이도 버튼 좌측에 비겹침 배치 (30% / 50% / 75% / 100%)
  const showFuelBar = typeof getSelectedFuelPct === 'function';
  const fOpts = [30, 50, 75, 100];
  const fw = compactHdr ? 30 : 34, fh = dh, fgap = 3;
  const fLabelW = compactHdr ? 38 : 42;
  const totalFw = showFuelBar ? (fLabelW + fOpts.length * (fw + fgap) - fgap) : 0;
  const fuelStartX = showFuelBar ? (diffStartX - totalFw - 10) : diffStartX;

  const maxHeaderLeftW = Math.max(160, fuelStartX - (padX + 18) - 12);
  const showHeaderMast = usableW >= 940;
  const maxDiffDescW = showHeaderMast ? Math.max(240, Math.floor(usableW * 0.46)) : (usableW - 40);
  txtFit(ctx, campTitle, padX + 18, topY + 25, maxHeaderLeftW, sel.spMode ? '#ffd24a' : '#7dff8a', 'left', 18, 11);
  const diffDescLine = ((curDiff === 'apex' || curDiff === 'omega') && typeof getAiProfileSummary === 'function')
    ? `난이도 [${curDiffObj.name}]: ${getAiProfileSummary(curDiff)} (F키 변경)`
    : `난이도 [${curDiffObj.name}]: ${curDiffObj.desc} (F키 변경)`;
  txtFit(ctx, diffDescLine, padX + 18, topY + 48, maxDiffDescW, diffCols[curDiff] || '#7dff8a', 'left', 12, 8.5);

  if (showFuelBar) {
    const curF = getSelectedFuelPct();
    let fx = fuelStartX;
    const fy = dy;
    txt(ctx, '⛽연료', fx, fy + 15, '#8de4ff', 'left', compactHdr ? 8.5 : 9.5);
    fx += fLabelW;
    for (const fp of fOpts) {
      const on = curF === fp;
      drawChamferBox(ctx, fx, fy, fw, fh, on ? 'rgba(20, 72, 92, 0.94)' : 'rgba(14, 22, 26, 0.78)', on ? '#58e8ff' : '#355', 4, on ? 1.6 : 1);
      txt(ctx, `${fp}%`, fx + fw / 2, fy + 15, on ? '#aef4ff' : '#7a9aa8', 'center', compactHdr ? 8.5 : 9.5);
      sel.hits.push({ x: fx, y: fy, w: fw, h: fh, fuelPct: fp });
      fx += fw + fgap;
    }
  }

  for (const dk of dOrder) {
    const dObj = DIFFICULTIES[dk], on = curDiff === dk, dc = diffCols[dk] || '#ff5';
    const onBg = dk === 'omega' ? 'rgba(85, 18, 52, 0.94)' : 'rgba(55, 45, 70, 0.90)';
    drawChamferBox(ctx, dx, dy, dw, dh, on ? onBg : 'rgba(18, 24, 24, 0.75)', on ? dc : '#355', 5, on ? 2 : 1);
    txtFit(ctx, dObj.name, dx + dw / 2, dy + 15, dw - 6, on ? dc : '#89a', 'center', 11, 8);
    sel.hits.push({ x: dx, y: dy, w: dw, h: dh, diff: dk });
    dx += dw + dgap;
  }
  // [리얼리즘 커스텀 수정자 4종 토글 바] 난이도 우측에 컴팩트하게 배치 (+KP 배율 표시)
  if (typeof REALISM_MODS_DEF !== 'undefined' && typeof isRealismModOn === 'function') {
    let rx = dx + 6;
    const rw = Math.min(72, Math.max(54, Math.floor((usableW - (rx - padX) - 18) / 4.6)));
    for (const rm of REALISM_MODS_DEF) {
      if (rx + rw > padX + usableW - 14) break;
      const on = isRealismModOn(rm.key);
      drawChamferBox(ctx, rx, dy, rw, dh, on ? 'rgba(62, 24, 24, 0.92)' : 'rgba(14, 22, 26, 0.72)', on ? '#ff8b4a' : '#334852', 4, on ? 1.8 : 1);
      txtFit(ctx, rm.label, rx + rw / 2, dy + 15, rw - 6, on ? '#ffd280' : '#7a94a0', 'center', 9.5, 7);
      sel.hits.push({ x: rx, y: dy, w: rw, h: dh, realismMod: rm.key });
      rx += rw + 4;
    }
    const kpMul = typeof getRealismKpMultiplier === 'function' ? getRealismKpMultiplier() : 1;
    if (kpMul > 1.001 && rx + 46 <= padX + usableW - 10) {
      txt(ctx, `+${Math.round((kpMul - 1) * 100)}%KP`, rx + 2, dy + 15, '#ffd24a', 'left', 9.5);
    }
  }

  // [1단 하단 우측] 국가별 킬 포인트(KP) 요약 (테크트리 활성 시) 또는 기존 마스터리 현황
  if (showHeaderMast) {
    const mastMaxW = Math.max(240, usableW - maxDiffDescW - 56);
    if (typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled && typeof TECH_TREE_STATE !== 'undefined') {
      const _regNatList = (typeof REGULAR_NATIONS !== 'undefined' && Array.isArray(REGULAR_NATIONS)) ? REGULAR_NATIONS : ['usa', 'rus', 'rok', 'eur', 'chn', 'jpn'];
      const kpSummary = _regNatList.map((id) => {
        const meta = TECH_TREE_NATIONS.find((n) => n.id === id);
        return `${meta ? meta.flag : ''}${meta ? meta.short : id} ${TECH_TREE_STATE.kp[id] || 0}KP`;
      }).join(' · ');
      const curNatId = typeof getAircraftNation === 'function' ? getAircraftNation(ac.key) : 'usa';
      const curNatMeta = TECH_TREE_NATIONS.find((n) => n.id === curNatId);
      const natAcTotal = Object.values(TECH_TREE_AIRCRAFT).filter((a) => a.nation === curNatId).length;
      const natAcOpen = Object.values(TECH_TREE_AIRCRAFT).filter((a) => a.nation === curNatId && isTreeAircraftUnlocked(a.key)).length;
      const genWin = typeof getNationGenerationWindow === 'function' ? getNationGenerationWindow(ac) : null;
      const genInfo = genWin
        ? `최고 ${genWin.maxGenLabel} · 적기 ${genWin.enemyRangeLabel} · M1 폭격기 ${genWin.bomberLabel}`
        : `${natAcOpen}/${natAcTotal} 해금`;
      txtFit(ctx, `국가 킬 포인트: ${kpSummary}`, padX + usableW - 18, topY + 42, mastMaxW, '#f2b84b', 'right', 10.5, 8);
      txtFit(ctx, `${curNatMeta ? curNatMeta.flag + ' ' + curNatMeta.name : curNatId} (${natAcOpen}/${natAcTotal}) · ${genInfo} · [N] 트리`, padX + usableW - 18, topY + 54, mastMaxW, '#8fd8b8', 'right', 10, 8);
    } else {
      const wpnMastStr = ['aim7', 'aim120', 'mica_ir', 'mica_em'].map((k) => masteryOn(k) ? `${MASTERY[k].name}★` : `${MASTERY[k].label} ${MASTERY_KILLS[k]}/${MASTERY[k].need}`).join(' · ');
      const acShortName = (k) => (k === 'f35c' ? 'F-35B/C(6AAM)' : k === 'su27' ? 'Su-27/33(L-150)' : k === 'tu22' ? 'Tu-22M3(L-150)' : AC_MASTERY[k].name);
      const acMastStr = Object.keys(AC_MASTERY).filter((k) => (AC_MASTERY[k].need > 0 || AC_MASTERY[k].masterNeed > 0)).map((k) => {
        const target = AC_MASTERY[k].masterNeed || AC_MASTERY[k].need;
        const done = (AC_MASTERY_KILLS[k] || 0) >= target;
        return done ? `${acShortName(k)}★` : `${k === 'su27' ? 'Su-27/33' : AC_MASTERY[k].label} ${AC_MASTERY_KILLS[k] || 0}/${target}`;
      }).join(' · ');
      txtFit(ctx, `무장: ${wpnMastStr}`, padX + usableW - 18, topY + 42, mastMaxW, '#8ab', 'right', 10, 8);
      txtFit(ctx, `기체: ${acMastStr}`, padX + usableW - 18, topY + 54, mastMaxW, '#8ab', 'right', 10, 8);
    }
  }

  // 1단-2단 구분 헤어라인
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX + 14, topY + 60);
  ctx.lineTo(padX + usableW - 14, topY + 60);
  ctx.stroke();

  // [2단 전용 기능·모드 툴바] 전체 폭 균등 비례 배치 (멀티플레이·편대원·트리·BGM·SFX·리플레이·초기화·SP캠페인)
  const mpConn = !!(typeof window !== 'undefined' && window.MP_NET && window.MP_NET.getState && window.MP_NET.getState().connected);
  let wmCustomCnt = 0;
  if (typeof getWingmanSlotAcKey === 'function') {
    for (let wi = 0; wi < 3; wi++) if (getWingmanSlotAcKey(wi)) wmCustomCnt++;
  }
  const bgmReadyCnt = typeof BGM !== 'undefined' && typeof BGM.getReadyCount === 'function' ? BGM.getReadyCount() : 0;
  const isMuted = !!(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.muted);
  const repCount = typeof getCachedReplayList === 'function' ? getCachedReplayList().length : 0;
  const spBtnLabel = !spUnlocked
    ? '🔒 SP 캠페인 (M1~M6 클리어)'
    : sel.spMode
      ? '◀ [G] 본편 캠페인 복귀'
      : '★ [G] SP 캠페인: bird of War';

  const bpTierNow = (typeof bpGetCurrentTier === 'function') ? bpGetCurrentTier() : 0;
  const utilBtns = [
    {
      wWeight: 1.08, act: 'openMultiplayer', enabled: true,
      fill: mpConn ? 'rgba(14, 52, 68, 0.95)' : 'rgba(12, 34, 48, 0.92)',
      stroke: mpConn ? '#55eeff' : '#4ab8e8', lw: 1.7,
      label: mpConn ? '🌐 [L] 멀티(ON)' : '🌐 [L] 멀티플레이', col: '#c8f6ff',
    },
    {
      wWeight: 1.12, act: 'openBattlePass', enabled: true,
      fill: 'rgba(54, 40, 14, 0.94)',
      stroke: '#ffd24a', lw: 1.7,
      label: `★ [B] 배틀패스 T${bpTierNow}`, col: '#ffe89c',
    },
    {
      wWeight: 1.08, act: 'openWingmanConfig', enabled: true,
      fill: wmCustomCnt > 0 ? 'rgba(18, 52, 66, 0.94)' : 'rgba(14, 34, 46, 0.92)',
      stroke: wmCustomCnt > 0 ? '#6ce4ff' : '#52b8d8', lw: 1.6,
      label: wmCustomCnt > 0 ? `✈ [V] 편대원(${wmCustomCnt}/3)` : '✈ [V] 편대원 편성', col: '#c2f2ff',
    },
    {
      wWeight: 1.18, act: 'openTechTree', enabled: true,
      fill: 'rgba(18, 56, 40, 0.94)', stroke: '#54f0a0', lw: 1.8,
      label: '🌲 [N] 국가별 트리', col: '#a6ffd2',
    },
    {
      wWeight: 0.85, act: 'openBgmManager', enabled: true,
      fill: 'rgba(16, 42, 58, 0.90)', stroke: '#58d8ff', lw: 1.4,
      label: bgmReadyCnt > 0 ? `🎵 BGM ${bgmReadyCnt}/11` : '🎵 BGM', col: '#b8f0ff',
    },
    {
      wWeight: 0.72, act: 'toggleMute', enabled: true,
      fill: isMuted ? 'rgba(85, 24, 28, 0.90)' : 'rgba(18, 48, 36, 0.88)',
      stroke: isMuted ? '#ff6a6a' : '#7dff8a', lw: 1.4,
      label: isMuted ? '🔇 MUTE' : '🔊 SFX', col: isMuted ? '#ffb0b0' : '#c8ffd8',
    },
    {
      wWeight: 0.95, act: 'openReplayArchive', enabled: true,
      fill: 'rgba(38, 22, 58, 0.90)', stroke: '#e066ff', lw: 1.4,
      label: `📼 리플레이${repCount > 0 ? '(' + repCount + ')' : ''}`, col: '#f0c0ff',
    },
    {
      wWeight: 1.05, act: 'openResetModal', enabled: true,
      fill: 'rgba(65, 18, 22, 0.88)', stroke: '#ff5a5a', lw: 1.5,
      label: '☢ 데이터 초기화', col: '#ffb0b0',
    },
    {
      wWeight: 1.65, act: 'toggleSpMode', enabled: spUnlocked,
      fill: !spUnlocked ? 'rgba(20, 24, 26, 0.72)' : sel.spMode ? 'rgba(95, 65, 20, 0.92)' : 'rgba(22, 58, 72, 0.90)',
      stroke: !spUnlocked ? '#455' : sel.spMode ? '#ffd24a' : '#5cf', lw: spUnlocked ? 1.8 : 1,
      label: spBtnLabel, col: !spUnlocked ? '#788' : sel.spMode ? '#ffd24a' : '#8de4ff',
    },
  ];
  const ubGap = 6;
  const availBarW = usableW - 36;
  const netBarW = availBarW - ubGap * (utilBtns.length - 1);
  const sumW = utilBtns.reduce((acc, b) => acc + b.wWeight, 0);
  let ubx = padX + 18;
  const uby = topY + 65, ubh = 24;
  for (let i = 0; i < utilBtns.length; i++) {
    const b = utilBtns[i];
    const isLast = i === utilBtns.length - 1;
    const ubw = isLast ? Math.max(80, (padX + usableW - 18) - ubx) : Math.floor((netBarW * b.wWeight) / sumW);
    drawChamferBox(ctx, ubx, uby, ubw, ubh, b.fill, b.stroke, 5, b.lw);
    txtFit(ctx, b.label, ubx + ubw / 2, uby + 16, ubw - 10, b.col, 'center', 11, 8);
    if (b.enabled) {
      sel.hits.push({ x: ubx, y: uby, w: ubw, h: ubh, act: b.act });
    }
    ubx += ubw + ubGap;
  }

  // [3단 전체 폭] 모드별로 분리된 미션 탭 (본편: M1~M6 + 아레나 / SP 모드: SP1~SP6 + 아레나)
  const tabs = sel.spMode ? [7, 8, 9, 10, 12, 13, 11] : [1, 2, 3, 4, 5, 6, 11];
  const tgap = 8;
  const availTabW = usableW - 36;
  const tw = Math.floor((availTabW - tgap * (tabs.length - 1)) / tabs.length);
  let tx = padX + 18;
  const ty = topY + 95, th = 26;
  let m5TabRect = null;
  for (const m of tabs) {
    const isM5Tab = m === 5;
    const on = isM5Tab ? (ms === 5 || ms === 5.5 || ms === 5.6) : (ms === m);
    const isArTab = m === 11;
    const isSpTab = typeof isSpMission === 'function' && isSpMission(m);
    const fillCol = on
      ? (isArTab ? 'rgba(35, 85, 115, 0.92)' : isSpTab ? 'rgba(95, 65, 30, 0.92)' : (isM5Tab && (ms === 5.5 || ms === 5.6)) ? 'rgba(105, 52, 32, 0.92)' : 'rgba(50, 95, 55, 0.88)')
      : (isArTab ? 'rgba(15, 32, 42, 0.80)' : isSpTab ? 'rgba(32, 24, 15, 0.80)' : 'rgba(18, 28, 24, 0.75)');
    const strokeCol = on
      ? (isArTab ? '#5cf' : isSpTab ? '#ffd24a' : (isM5Tab && (ms === 5.5 || ms === 5.6)) ? '#ff8b52' : '#ff5')
      : (isArTab ? '#379' : isSpTab ? '#863' : '#365');
    drawChamferBox(ctx, tx, ty, tw, th, fillCol, strokeCol, 6, on ? 2 : 1);

    const _mShort = typeof getMissionShortCode === 'function' ? getMissionShortCode(m) : `M${m}`;
    const spEraSuffix = (isSpTab && typeof SP_MISSION_META !== 'undefined' && SP_MISSION_META[m] && SP_MISSION_META[m].eraTag)
      ? (SP_MISSION_META[m].eraTag === 'SIDE STORY' ? ' [외전]' : SP_MISSION_META[m].eraTag === 'FINAL' ? ' [최종]' : ' [전후]')
      : '';
    const labelStr = isArTab
      ? `★ ${MISSION_NAMES[m]}`
      : isM5Tab
        ? `${ms === 5.5 ? 'M5.5 [CLASSIFIED]' : ms === 5.6 ? 'M5.6 잿빛 활주로' : `${_mShort} ${MISSION_NAMES[m]}`} ▾`
        : `${_mShort} ${MISSION_NAMES[m]}${spEraSuffix}`;
    ctx.save();
    ctx.beginPath(); ctx.rect(tx + 2, ty + 1, tw - 4, th - 2); ctx.clip();
    txtFit(ctx, labelStr, tx + tw / 2, ty + 18, tw - 10, on ? (isArTab ? '#8de4ff' : (isM5Tab && (ms === 5.5 || ms === 5.6)) ? '#ffd27a' : '#ff5') : (isArTab ? '#7bc' : '#9ab'), 'center', 12, 8);
    ctx.restore();

    if (isM5Tab) m5TabRect = { x: tx, y: ty, w: tw, h: th };
    sel.hits.push({ x: tx, y: ty, w: tw, h: th, ms: m });
    tx += tw + tgap;
  }

  // 3) 메인 3단 레이아웃 영역 (좌: 기체 로스터 리스트 / 중: 대형 3D 쇼케이스 / 우: 제원 게이지 & 무장 선택)
  const mainY = topY + topH + 10;
  const mainH = VH - mainY - 48;

  const leftW = Math.max(240, Math.floor(usableW * 0.23));
  const rightW = Math.max(320, Math.floor(usableW * 0.31));
  const centerW = usableW - leftW - rightW - 28;
  const leftX = padX;
  const centerX = leftX + leftW + 14;
  const rightX = centerX + centerW + 14;

  // --- [좌측 패널] 기체 로스터 리스트 (21기 이상 해금 시에도 잘림 없는 자동 슬라이딩 윈도우 스크롤) ---
  drawChamferBox(ctx, leftX, mainY, leftW, mainH, 'rgba(8, 20, 16, 0.90)', 'rgba(90, 180, 130, 0.45)', 12, 1.5);
  txtFit(ctx, `AIRCRAFT ROSTER (${n})`, leftX + 16, mainY + 26, leftW - 108, '#7dff8a', 'left', 14, 10);
  txtFit(ctx, '←/→ 또는 클릭', leftX + leftW - 14, mainY + 25, 86, '#687', 'right', 11, 8.5);
  ctx.beginPath(); ctx.moveTo(leftX + 12, mainY + 36); ctx.lineTo(leftX + leftW - 12, mainY + 36);
  ctx.strokeStyle = 'rgba(125,255,138,0.25)'; ctx.lineWidth = 1; ctx.stroke();

  const lockedList = (typeof getLockedMissionAircraft === 'function') ? getLockedMissionAircraft() : [];
  const lockFooterH = lockedList.length > 0 ? 22 : 0;
  const listTop = mainY + 44;
  const availListH = mainH - 54 - lockFooterH;
  const slotGap = 5;
  const minSlotH = 34;
  const maxVis = Math.max(6, Math.floor((availListH + slotGap) / (minSlotH + slotGap)));
  const visCount = Math.min(n, maxVis);
  const slotH = Math.min(52, Math.floor((availListH - slotGap * (visCount - 1)) / visCount));
  let startIdx = 0;
  if (n > visCount) {
    startIdx = clamp(curIdx - Math.floor(visCount / 2), 0, n - visCount);
  }
  const endIdx = Math.min(n, startIdx + visCount);

  for (let vi = 0; vi < (endIdx - startIdx); vi++) {
    const i = startIdx + vi;
    const bk = order[i], tm = AC_MASTERY[bk];
    const canToggle = !!(tm && !tm.swap && !tm.inspectOnlyToggle && acMasteryOn(bk));
    const itemAc = AIRCRAFT[effectiveAcKey(bk, bk === 'f35c' ? !!(sel.acUp && sel.acUp[i]) : (sel.acUp && sel.acUp[i]))];
    const on = curIdx === i;
    const sy = listTop + vi * (slotH + slotGap);
    const cardX = leftX + 12, cardW = leftW - 24;

    drawChamferBox(
      ctx, cardX, sy, cardW, slotH,
      on ? 'rgba(45, 95, 60, 0.82)' : 'rgba(16, 28, 24, 0.72)',
      on ? '#ff5' : 'rgba(80, 140, 110, 0.4)',
      7, on ? 2.2 : 1
    );

    ctx.save();
    ctx.beginPath();
    ctx.rect(cardX + 2, sy + 1, cardW - 4, slotH - 2);
    ctx.clip();

    // 좌측 선택 인디케이터 바
    if (on) {
      ctx.fillStyle = '#ff5';
      ctx.fillRect(cardX, sy + 6, 4, slotH - 12);
    }

    const badgeW = 64, badgeH = 18;
    const nameMaxW = canToggle ? Math.max(80, cardW - 20 - badgeW - 8) : (cardW - 22);
    txtFit(ctx, itemAc.name, leftX + 24, sy + Math.min(20, slotH * 0.48), nameMaxW, on ? '#ff5' : '#fff', 'left', slotH < 40 ? 13 : 16, 10);
    if (slotH >= 38) {
      txtFit(ctx, itemAc.desc, leftX + 24, sy + slotH - 7, cardW - 20, on ? '#bfe8d0' : '#798', 'left', 11, 8.5);
    }

    if (canToggle) {
      const bx = cardX + cardW - 6 - badgeW, by = sy + Math.max(3, Math.floor((slotH - badgeH) / 2));
      ctx.fillStyle = on ? 'rgba(90, 80, 20, 0.85)' : 'rgba(35, 45, 40, 0.85)';
      ctx.fillRect(bx, by, badgeW, badgeH);
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, badgeW, badgeH);
      txtFit(ctx, 'U:파생형', bx + badgeW / 2, by + 13, badgeW - 6, '#ffd24a', 'center', 10, 8.5);
    }
    ctx.restore();

    sel.hits.push({ x: cardX, y: sy, w: cardW, h: slotH, ai: i, lj: null });
  }
  if (n > visCount) {
    const scrollHint = `${startIdx > 0 ? '▲ ' : ''}${startIdx + 1}-${endIdx} / ${n}${endIdx < n ? ' ▼' : ''}`;
    txt(ctx, scrollHint, leftX + leftW - 14, mainY + mainH - lockFooterH - 6, '#7dff8a', 'right', 10);
  }
  if (lockedList.length > 0) {
    const nextLk = lockedList[0];
    const acNm = (AIRCRAFT[nextLk.key] && AIRCRAFT[nextLk.key].name) || nextLk.key;
    const lkStr = `🔒 미해금 ${lockedList.length}기 — 다음: ${acNm} (${nextLk.missionLabel} 클리어)`;
    txtFit(ctx, lkStr, leftX + 14, mainY + mainH - 8, leftW - 28, '#9ab', 'left', 10.5, 8);
  }

  // --- [중앙 패널] 대형 3D 기체 홀로그램 쇼케이스 ---
  drawChamferBox(ctx, centerX, mainY, centerW, mainH, 'rgba(8, 22, 18, 0.88)', 'rgba(90, 200, 145, 0.5)', 14, 1.8);

  // 상단 기체 타이틀 & 역할 설명 + 파생형 전환 버튼
  let tBtnW = 0;
  let tBtnLabel = '';
  if (toggleable) {
    tBtnLabel = `[U] 파생형 전환 (${ac.name})`;
    tBtnW = Math.min(Math.floor(centerW * 0.44), Math.max(176, Math.ceil(measureTxtW(ctx, tBtnLabel, 11.5)) + 20));
  }
  const titleMaxW = toggleable ? Math.max(120, centerW - tBtnW - 56) : (centerW - 48);
  txtFit(ctx, ac.name, centerX + 24, mainY + 38, titleMaxW, '#fff', 'left', 32, 15);
  txtFit(ctx, ac.desc, centerX + 24, mainY + 62, centerW - 48, '#8de4ff', 'left', 14, 9.5);

  if (toggleable) {
    const tBtnH = 26, tbx = centerX + centerW - tBtnW - 20, tby = mainY + 18;
    drawChamferBox(ctx, tbx, tby, tBtnW, tBtnH, 'rgba(70, 60, 15, 0.85)', '#ffd24a', 5, 1.5);
    txtFit(ctx, tBtnLabel, tbx + tBtnW / 2, tby + 17, tBtnW - 12, '#ffd24a', 'center', 11.5, 8.5);
    sel.hits.push({ x: tbx, y: tby, w: tBtnW, h: tBtnH, act: 'toggleMastery' });
  }

  // 기체 특수 시스템 태그 배지들 (실측 텍스트 폭 기반)
  const tags = [];
  if (typeof getAircraftRoleClass === 'function') {
    const rc = getAircraftRoleClass(ac);
    tags.push([`[${rc.label}]`, rc.col]);
  }
  if (typeof hasCombatFlaps === 'function' && hasCombatFlaps(ac) && typeof getFlapTierLabel === 'function') {
    const isAutoF = typeof hasAutoFlaps === 'function' && hasAutoFlaps(ac);
    tags.push([getFlapTierLabel(ac), isAutoF ? '#7ad8ff' : '#ffd24a']);
  }
  if (typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(ac)) {
    tags.push(['⚓ 함재기 · 강화기어·어레스팅·저속양력', '#38e8ff']);
  }
  if (typeof isAttackAc === 'function' && isAttackAc(ac)) {
    tags.push(['공격기 장갑 · 총탄/파편 -30% · 지면효과', '#ffb86c']);
  }
  if (typeof isCcrpBomberAc === 'function' && isCcrpBomberAc(ac)) {
    tags.push(['CCRP 전술지도 자동폭격', '#a5f08a']);
  }
  if (ac.supercruise) tags.push(['SUPERCRUISE', '#5cf']);
  if (ac.tvc) tags.push(['TVC 추력편향', '#ff5']);
  if (ac.hasViff) {
    if (ac.viffMode === 'COMBAT_VIFF') {
      tags.push(['PEGASUS VIFF · 전속력 X키 0°→45°→82°→98° 역추진 제동', '#ff9a4a']);
    } else {
      tags.push([`3BSM STOVL · ≤${ac.viffMaxKt || 200}kt X키 0°→45°→90° 수직이착륙`, '#55d8ff']);
    }
  }
  if (ac.stealthLock) {
    const effSt = ac.stealthLock + (curL && curL.gunPod ? GAU22_POD.stealthPenalty : 0);
    tags.push([`STEALTH · ${(effSt / 1000).toFixed(0)}km`, curL && curL.gunPod ? '#ffd24a' : '#7dff8a']);
  }
  if (ac.isRecon && ac.reconSpec) {
    tags.push([`RECON 포드 [R] · 공중${Math.round(ac.reconSpec.airMaxAltM / 1000)}km/지상${Math.round(ac.reconSpec.gndMaxAltM / 1000)}km · 피해×2(본진×1.5)`, '#55ffff']);
  }
  if (ac.sr71ThermalSeal) tags.push(['JP-7 열팽창 밀봉 (저속 누출 / M1.8+ 밀봉)', '#ffd24a']);
  if (ac.mig25MachLimit) tags.push([`마하 ${ac.mig25MachLimit.toFixed(1)} 리미터 (Shift+0 해제→M3.2)`, '#ff9a4a']);
  const isA2gOnlyTag = (typeof isA2gOnlyRadarAc === 'function') && isA2gOnlyRadarAc(ac);
  const hasGmtiTag = (typeof hasGmtiRadarAc === 'function') && hasGmtiRadarAc(ac);
  if (isA2gOnlyTag) {
    tags.push(['A2G GMTI/SAR 레이더', '#ffd24a']);
  } else {
    if (ac.maxStt && ac.maxStt >= 3) tags.push([`MTT x${ac.maxStt}`, '#c084fc']);
    else if (ac.maxStt === 2) tags.push(['DTT x2', '#8de4ff']);
    if (hasGmtiTag) tags.push(['GMTI 지상 레이더', '#7dff8a']);
  }
  if (ac.aesaSpotJam) tags.push(['AESA 스팟 재밍 · 주 STT 1기 · 6~35km', '#55ffff']);
  if (ac.hasRailgun) tags.push([ac.railgunSpec ? `${ac.railgunSpec.name} · DMG ${ac.railgunSpec.directDmg}` : 'EML 레일건 · 30km', '#ff5a5a']);
  else if (curL && curL.hasRailgun && curL.railgunSpec) tags.push([`${curL.railgunSpec.name}${curL.railgunSpec.charges > 1 ? ' x' + curL.railgunSpec.charges : ''} · DMG ${curL.railgunSpec.directDmg}`, '#ff5a5a']);
  if (ac.key === 'x40') tags.push(['X-40 TLS UAV x4 · 무제한 저출력 TLS', '#ff6a8a']);
  if (ac.hasAoaLimiter) tags.push(['AOA 리미터 · 40G·미사일-50%', '#ff9a3c']);
  if (ac.key === 'pwmk1') { tags.push(['추중비 2.8 · 코디움 엔진', '#ffd24a']); tags.push(['BML-U 46발 일제 살보', '#ff9a3c']); tags.push(['Dual HGP · 550발·34 DMG', '#ff7a7a']); }
  if (ac.key === 'adfx02') { tags.push(['ZOI-TLS 연속 레이저', '#ff3a5a']); tags.push(['MPBM 광역 유도산탄', '#ff9a3c']); tags.push(['IEPWS 후방 ECM+DIRCM·기총-85%', '#55d8ff']); }
  if (ac.key === 'cfa44') { tags.push(['ADMM / Purgatorio EML 선택', '#ff4a6a']); tags.push(['UAV-45 말레볼제 x2', '#6cf']); }
  if (ac.key === 'x02s') { tags.push(['Arclight EML (3+1 가변 축전)', '#55d8ff']); tags.push(['Darkfire · Starfire 자동 보충', '#ffd24a']); tags.push(['자동 가변 전진익(스위치블레이드)', '#7dff8a']); }
  if (ac.key === 'adf11f') { tags.push(['고정 PLSL 펄스 레이저', '#55ffff']); tags.push(['Darkfire · Starfire 자동 보충', '#ffd24a']); tags.push(['RAW-F 분리 코어 2페이즈 생존', '#7dff8a']); }
  if (ac.counterStealth) tags.push(['COUNTER-STEALTH · x2.0', '#7dff8a']);
  if (ac.hasIrst) tags.push([ac.eotsRange ? '진화형 EOTS · 거리측정' : (ac.key === 'f35a' || ac.key === 'f35c' || ac.key === 'f35b' || ac.key === 'f35b_eur' || ac.key === 'f35a_eur' || ac.key === 'j35') ? 'EOTS 광학표적지시' : 'IRST 열상추적', '#fa5']);
  if (ac.dircm) tags.push([ac.dircmSpec && ac.dircmSpec.name ? `${ac.dircmSpec.name} · 전방위` : ac.dircm360 ? '360° 전방위 DIRCM' : 'DIRCM 레이저방어', '#ff5a5a']);
  const twsTagMax = (typeof getTwsSalvoMax === 'function') ? getTwsSalvoMax(ac) : (ac.twsSalvoMax || 0);
  if (twsTagMax >= 2) tags.push([`TWS 다표적 자동추종 x${twsTagMax} [U]`, '#55ffff']);
  if (ac.towedDecoy) tags.push([`${ac.towedDecoy.name} 예인디코이 x${ac.towedDecoy.charges || 2} [J]`, '#ffd24a']);
  if (ac.maws) tags.push([`MAWS 미사일경보 · ${(ac.maws.range / 1000).toFixed(0)}km`, '#ffd24a']);
  if (ac.isAc130) { tags.push(['사격 시 AI 자동회피·노칭', '#7dff8a']); tags.push(['CM 150발 · 쿨타임 2.0s', '#5cf']); }
  if (typeof hasTfrSystem === 'function' && hasTfrSystem(ac)) tags.push(['TFR 지형추적 · AGL 100m·지도 핑 유도', '#7dff8a']);
  if (ac.swing) tags.push(['SWING-WING 가변익', '#5cf']);
  if (ac.hasTgp) tags.push([ac.tgpName ? `${ac.tgpName} 타게팅포드` : 'LANTIRN 타게팅포드', '#7dff8a']);
  if (ac.alq131) tags.push(['AN/ALQ-131 상시재머', '#8f8']);
  if (ac.hasJammer) tags.push(['ECM 광역재머', '#8f8']);
  if (ac.noRadar) tags.push(['NO RADAR · 육안', '#f86']);
  if (typeof hasAircraftRwr === 'function' && !hasAircraftRwr(ac)) {
    tags.push(['NO RWR · 경보기 미탑재', '#f86']);
  } else if (typeof getSpo15Info === 'function') {
    const spoInfo = getSpo15Info(ac);
    if (spoInfo) {
      if (!spoInfo.upgraded) tags.push([`SPO-15LM 아날로그 RWR · ${spoInfo.kills}/${spoInfo.need}킬 시 L-150 교체`, '#ffd24a']);
      else tags.push(['L-150 파스텔 디지털 RWR ★ · 현대화 완료', '#5cf']);
    } else if (typeof isRussianDigitalRwr === 'function' && isRussianDigitalRwr(ac)) {
      tags.push(['L-150 파스텔 디지털 RWR', '#7ad8ff']);
    }
  }

  let tagX = centerX + 24, tagY = mainY + 74;
  const maxTagW = Math.max(100, centerW - 48);
  for (const [tName, tCol] of tags) {
    const tw2 = Math.min(maxTagW, Math.ceil(measureTxtW(ctx, tName, 11)) + 18);
    if (tagX > centerX + 24 && tagX + tw2 > centerX + centerW - 20) { tagX = centerX + 24; tagY += 24; }
    ctx.fillStyle = 'rgba(15, 38, 30, 0.85)';
    ctx.fillRect(tagX, tagY, tw2, 20);
    ctx.strokeStyle = tCol; ctx.lineWidth = 1.2;
    ctx.strokeRect(tagX, tagY, tw2, 20);
    txtFit(ctx, tName, tagX + tw2 / 2, tagY + 14, tw2 - 10, tCol, 'center', 11, 8.5);
    tagX += tw2 + 8;
  }

  // 하단 스택(기체 요약 설명 -> [T] 실습 훈련장 버튼 -> [I] 상세 도감 버튼) 위치 사전 계산 (겹침 원천 차단)
  const inspLabel = '🔍 [I] 기체 · 무장 상세 도감 & 3D 뷰어 열기';
  const inspBtnH = 30;
  const inspBtnW = Math.min(centerW - 32, Math.max(300, Math.ceil(measureTxtW(ctx, inspLabel, 13)) + 32));
  const inspBtnX = centerX + (centerW - inspBtnW) / 2;
  const inspBtnY = mainY + mainH - inspBtnH - 10;

  const trForMs = (typeof TRAINING_COURSES !== 'undefined')
    ? TRAINING_COURSES.find((c) => !c.isBfmCourse && ((c.targetMission === ms && c.unlockCheck()) || (c.isStealthCourse && (ac.key === 'f22' || ac.key === 'su57' || ac.key === 'f35c' || ac.key === 'f35b') && c.unlockCheck())))
    : null;
  const isFreeFlightTab = isArena && sel.arena && typeof ARENA_OPTIONS !== 'undefined'
    && ARENA_OPTIONS.modes[sel.arena.modeIdx || 0]
    && ARENA_OPTIONS.modes[sel.arena.modeIdx || 0].key === 'FREE';
  const sigManeuverSpec = (typeof getSignatureManeuverForAc === 'function') ? getSignatureManeuverForAc(ac.key) : null;
  const showSigAtTrSlot = !!(isFreeFlightTab && sigManeuverSpec);
  const trBtnH = 27;
  const trBtnY = inspBtnY - trBtnH - 8;
  const trLabel = showSigAtTrSlot
    ? `⚡ [T] 기체 고유 기동 실습: ${sigManeuverSpec.name} (${sigManeuverSpec.badge})`
    : (trForMs
      ? `🎯 [T] 실습 훈련장 (BFM 3종 개방 · ${trForMs.title})`
      : '🎯 [T] BFM · 전술 실습 훈련장 (BFM 3코스 상시 개방)');
  const trBtnCol = showSigAtTrSlot ? (sigManeuverSpec.color || '#ffd24a') : '#ffd24a';
  const trBtnBg = showSigAtTrSlot ? 'rgba(42, 34, 16, 0.96)' : 'rgba(28, 78, 62, 0.94)';
  const trBtnW = Math.min(centerW - 24, Math.max(340, Math.ceil(measureTxtW(ctx, trLabel, 11.5)) + 28));
  const trBtnX = centerX + (centerW - trBtnW) / 2;

  const savedCp = typeof loadPersistedCheckpoint === 'function' ? loadPersistedCheckpoint() : null;
  const cpCardH = savedCp ? 36 : 0;
  const cpCardW = Math.min(centerW - 24, Math.max(360, centerW - 32));
  const cpCardX = centerX + (centerW - cpCardW) / 2;
  const cpCardY = savedCp ? (trBtnY - cpCardH - 8) : trBtnY;

  const flavorShort = (typeof AC_FLAVOR !== 'undefined' && AC_FLAVOR[ac.key]) ? AC_FLAVOR[ac.key][0] : ac.desc;
  const shortLines = wrapTextLines(ctx, flavorShort, centerW - 44, '12.5px Consolas, monospace').slice(0, 2);
  const topBtnY = savedCp ? cpCardY : trBtnY;
  const descLineH = 17;
  const descBottomBaseline = topBtnY - 12;
  const descStartBaseline = descBottomBaseline - Math.max(0, shortLines.length - 1) * descLineH;
  const descTopBound = descStartBaseline - 14;

  // 중앙 대형 3D 회전 모델 렌더링 + 하단 가동 파츠 시연 컨트롤 바
  const demoBarH = 24;
  const clipTop = Math.max(mainY + 96, (tags.length ? tagY + 24 : mainY + 76));
  const clipBot = Math.max(clipTop + 60, descTopBound - demoBarH - 10);
  const mCx = centerX + centerW / 2, mCy = (clipTop + clipBot) / 2;
  const ang = sel.t * 0.55 + 2.4;
  const fDir = [Math.sin(ang), 0, Math.cos(ang)];
  const fake = { pos: [0, 0, 0], f: fDir, r: V.norm(V.cross([0, 1, 0], fDir)), u: [0, 1, 0], ab: true, ac, isPlayerPreview: true };
  const demoInfo = (typeof applyPreviewDemoState === 'function')
    ? applyPreviewDemoState(fake, ac, MODELS[ac.key], sel)
    : { activeLabel: '' };
  const oldF = FOCAL, oc = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f };
  FOCAL = Math.min(centerW, clipBot - clipTop + 90) * 1.05;
  CAM.pos = [0, 19, -31]; CAM.f = V.norm([0, -19, 31]); CAM.r = [1, 0, 0]; CAM.u = V.cross(CAM.f, CAM.r);

  ctx.save();
  ctx.beginPath(); ctx.rect(centerX + 4, clipTop, centerW - 8, clipBot - clipTop); ctx.clip();
  ctx.translate(mCx - VW / 2, mCy - VH / 2);

  // 홀로그램 턴테이블 링 2겹
  for (const [rad, alpha] of [[11.5, 0.28], [7.5, 0.16]]) {
    ctx.strokeStyle = `rgba(110, 235, 170, ${alpha})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = 0; k <= 48; k++) {
      const a2 = (k / 48) * Math.PI * 2;
      const p = proj([Math.cos(a2) * rad, -2.2, Math.sin(a2) * rad]);
      if (p) { k === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
    }
    ctx.stroke();
  }

  drawAc(ctx, fake, SEL_COL[ac.key] || [140, 155, 170], null, 0, MODELS[ac.key]);
  ctx.restore();
  FOCAL = oldF; CAM.pos = oc.pos; CAM.r = oc.r; CAM.u = oc.u; CAM.f = oc.f;

  // 실시간 파츠 작동 시연 상태 표시 + 토글 바
  if (demoInfo.activeLabel) {
    txtFit(ctx, `⚙ 작동 시연: ${demoInfo.activeLabel}`, centerX + centerW / 2, clipBot - 4, centerW - 24, '#ffd24a', 'center', 11, 8.5);
  }
  drawActuationDemoBar(ctx, centerX + 12, clipBot + 3, centerW - 24, demoBarH, ac, MODELS[ac.key], sel, sel.hits);

  // 중앙 패널 하단 렌더링: 기체 요약(최상) -> [C] 저장된 체크포인트 이어하기(존재 시) -> [T] 실습 훈련장 -> [I] 상세 도감(최하)
  shortLines.forEach((ln, idx) => {
    txtFit(ctx, ln, centerX + centerW / 2, descStartBaseline + idx * descLineH, centerW - 36, '#bfe8d0', 'center', 12.5, 9.5);
  });

  if (savedCp) {
    const delW = 34;
    const resW = cpCardW - delW - 6;
    const mShort = typeof getMissionShortCode === 'function' ? getMissionShortCode(savedCp.mission) : `M${savedCp.mission}`;
    const dObj = (typeof DIFFICULTIES !== 'undefined' && DIFFICULTIES[savedCp.diffKey]) ? DIFFICULTIES[savedCp.diffKey] : null;
    const dStr = dObj ? dObj.name : (savedCp.diffKey || 'NORMAL').toUpperCase();
    const resupplyTag = savedCp.resupplyMode === 'full' ? ' · 100% 보급' : '';
    const lineMain = `▶ [C] 이어하기 [${mShort}] ${savedCp.label}`;
    const lineSub = `${savedCp.acName || savedCp.acKey} · ${dStr}${resupplyTag}`;
    drawChamferBox(ctx, cpCardX, cpCardY, resW, cpCardH, 'rgba(20, 74, 108, 0.94)', '#6cf', 6, 1.9);
    txtFit(ctx, lineMain, cpCardX + resW / 2, cpCardY + 15, resW - 16, '#ffffff', 'center', 11.5, 8.5);
    txtFit(ctx, lineSub, cpCardX + resW / 2, cpCardY + 29, resW - 16, '#9be8ff', 'center', 10, 8);
    sel.hits.push({ x: cpCardX, y: cpCardY, w: resW, h: cpCardH, act: 'resumeSavedCp' });

    const delX = cpCardX + resW + 6;
    drawChamferBox(ctx, delX, cpCardY, delW, cpCardH, 'rgba(72, 24, 28, 0.90)', '#ff6a6a', 5, 1.4);
    txtFit(ctx, '✕', delX + delW / 2, cpCardY + 23, delW - 6, '#ffb0b0', 'center', 13, 10);
    sel.hits.push({ x: delX, y: cpCardY, w: delW, h: cpCardH, act: 'discardSavedCp' });
  }

  drawChamferBox(ctx, trBtnX, trBtnY, trBtnW, trBtnH, trBtnBg, trBtnCol, 6, showSigAtTrSlot ? 2.1 : 1.7);
  txtFit(ctx, trLabel, trBtnX + trBtnW / 2, trBtnY + 18, trBtnW - 18, trBtnCol, 'center', 11.5, 8.5);
  sel.hits.push({ x: trBtnX, y: trBtnY, w: trBtnW, h: trBtnH, act: 'openTrainingMenu' });

  drawChamferBox(ctx, inspBtnX, inspBtnY, inspBtnW, inspBtnH, 'rgba(25, 65, 85, 0.88)', '#5cf', 7, 1.8);
  txtFit(ctx, inspLabel, inspBtnX + inspBtnW / 2, inspBtnY + 20, inspBtnW - 18, '#fff', 'center', 13, 9.5);
  sel.hits.push({ x: inspBtnX, y: inspBtnY, w: inspBtnW, h: inspBtnH, act: 'inspect' });

  // --- [우측 패널] 기체 제원 게이지 바 & 무장(Loadout) 선택 + 출격 버튼 ---
  drawChamferBox(ctx, rightX, mainY, rightW, mainH, 'rgba(8, 20, 16, 0.90)', 'rgba(90, 180, 130, 0.45)', 12, 1.5);

  const barW = rightW - 36, bx = rightX + 18;
  let ry = mainY + 24;

  if (isArena && sel.arena) {
    const ar = sel.arena;
    txtFit(ctx, 'CUSTOM ARENA & FREE FLIGHT SETUP', rightX + 18, ry, barW, '#5cf', 'left', 14, 10);
    ry += 8;
    ctx.beginPath(); ctx.moveTo(rightX + 14, ry); ctx.lineTo(rightX + rightW - 14, ry);
    ctx.strokeStyle = 'rgba(90, 200, 255, 0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ry += 10;

    const drawArenaRow = (label, valStr, actPrev, actNext, valCol) => {
      const rh = 24;
      drawChamferBox(ctx, bx, ry, barW, rh, 'rgba(14, 28, 34, 0.82)', 'rgba(80, 160, 200, 0.35)', 4, 1);
      const btnW = 24, valRight = bx + barW - 6;
      const pX = bx + Math.floor(barW * 0.38);
      txtFit(ctx, label, bx + 10, ry + 16, Math.max(40, pX - bx - 14), '#9cd', 'left', 11, 8.5);
      // ◀ 버튼
      ctx.fillStyle = 'rgba(40, 80, 100, 0.75)'; ctx.fillRect(pX, ry + 3, btnW, rh - 6);
      txt(ctx, '◀', pX + btnW / 2, ry + 16, '#fff', 'center', 11);
      sel.hits.push({ x: pX, y: ry, w: btnW, h: rh, arenaAct: actPrev });
      // ▶ 버튼
      const nX = valRight - btnW;
      ctx.fillStyle = 'rgba(40, 80, 100, 0.75)'; ctx.fillRect(nX, ry + 3, btnW, rh - 6);
      txt(ctx, '▶', nX + btnW / 2, ry + 16, '#fff', 'center', 11);
      sel.hits.push({ x: nX, y: ry, w: btnW, h: rh, arenaAct: actNext });
      // 중앙 값 텍스트 (클릭 시에도 다음 항목으로 순환)
      const midX = (pX + btnW + nX) / 2;
      const midW = Math.max(40, nX - (pX + btnW) - 8);
      txtFit(ctx, valStr, midX, ry + 16, midW, valCol || '#ff5', 'center', 12, 8.5);
      sel.hits.push({ x: pX + btnW, y: ry, w: nX - (pX + btnW), h: rh, arenaAct: actNext });
      ry += rh + 5;
    };

    const mObj = ARENA_OPTIONS.modes[ar.modeIdx || 0];
    const eObj = ARENA_OPTIONS.enemies[ar.enemyIdx || 0];
    const cntVal = ARENA_OPTIONS.counts[ar.countIdx || 0];
    const stObj = ARENA_OPTIONS.starts[ar.startIdx || 0];
    const altVal = ARENA_OPTIONS.alts[ar.altIdx || 0];
    const terObj = ARENA_OPTIONS.terrains[ar.terrainIdx || 0];
    const srfObj = ARENA_OPTIONS.surfaces[ar.surfaceIdx || 0];
    const wmVal = ARENA_OPTIONS.wingmen[ar.wingmenIdx || 0];

    drawArenaRow('전투 모드', mObj.name, 'modePrev', 'modeNext', '#7dff8a');
    drawArenaRow('적기 기종', eObj.name, 'enemyPrev', 'enemyNext', eObj.key === 'NONE' ? '#9ab' : '#ff9a6a');
    drawArenaRow('적기 수량', eObj.key === 'NONE' ? '0기 (비행 연습)' : (eObj.key === 'ACES' ? '3기 (보스 전원)' : `${cntVal}기 편대`), 'cntPrev', 'cntNext', '#ffd24a');
    drawArenaRow('시작 거리', stObj.name, 'startPrev', 'startNext', '#8de4ff');
    drawArenaRow('시작 고도', stObj.air ? `AGL ${altVal.toLocaleString()}m` : '활주로 지상(0m)', 'altPrev', 'altNext', '#8de4ff');
    drawArenaRow('전장 지형', terObj.name, 'terPrev', 'terNext', '#bfe8d0');
    drawArenaRow('지상/함대', srfObj.name, 'srfPrev', 'srfNext', srfObj.key === 'NONE' ? '#9ab' : '#fa4');
    const defWmName = (AIRCRAFT.f15 && AIRCRAFT.f15.name) ? AIRCRAFT.f15.name : 'F-15C Eagle';
    const arenaWmNames = [];
    if (wmVal > 0 && typeof getWingmanSlotAcKey === 'function') {
      for (let wi = 0; wi < wmVal; wi++) {
        const sk = getWingmanSlotAcKey(wi);
        arenaWmNames.push(sk && AIRCRAFT[sk] ? AIRCRAFT[sk].name : defWmName);
      }
    }
    const arenaWmTxt = wmVal === 0
      ? '없음 (단독 출격)'
      : (arenaWmNames.length && arenaWmNames.some((n) => n !== defWmName)
        ? `${arenaWmNames.join(' · ')} ([V] 편성)`
        : `${defWmName} x${wmVal}기 지원 ([V] 편성)`);
    drawArenaRow('아군 윙맨', arenaWmTxt, 'wmPrev', 'wmNext', '#6cf');

    // 무한 탄약·연료 & 무적 토글 버튼 2개 나란히 배치
    const halfW = Math.floor((barW - 8) / 2), th2 = 26;
    drawChamferBox(ctx, bx, ry, halfW, th2, ar.infAmmo ? 'rgba(35, 95, 65, 0.90)' : 'rgba(20, 30, 30, 0.75)', ar.infAmmo ? '#7dff8a' : '#466', 5, 1.5);
    txtFit(ctx, `무한 탄약·연료: ${ar.infAmmo ? 'ON' : 'OFF'}`, bx + halfW / 2, ry + 17, halfW - 12, ar.infAmmo ? '#7dff8a' : '#89a', 'center', 11, 8.5);
    sel.hits.push({ x: bx, y: ry, w: halfW, h: th2, arenaAct: 'toggleInfAmmo' });

    drawChamferBox(ctx, bx + halfW + 8, ry, halfW, th2, ar.god ? 'rgba(95, 75, 25, 0.90)' : 'rgba(20, 30, 30, 0.75)', ar.god ? '#ffd24a' : '#466', 5, 1.5);
    txtFit(ctx, `무적(GOD): ${ar.god ? 'ON' : 'OFF'}`, bx + halfW + 8 + halfW / 2, ry + 17, halfW - 12, ar.god ? '#ffd24a' : '#89a', 'center', 11, 8.5);
    sel.hits.push({ x: bx + halfW + 8, y: ry, w: halfW, h: th2, arenaAct: 'toggleGod' });
    ry += th2 + 10;

    // 아레나용 임무별 무장 프리셋 탭 (공대공 / 공대지 / 대함 / 다목적)
    txtFit(ctx, 'LOADOUT PRESET (L키 전환 / W·S 선택)', rightX + 18, ry, barW, '#7dff8a', 'left', 13, 9.5);
    ry += 6;
    const loTabs = ARENA_OPTIONS.loMissions;
    const ltw = Math.floor((barW - 12) / 4);
    for (let k = 0; k < loTabs.length; k++) {
      const lt = loTabs[k], lon = effMs === lt.m;
      const lx = bx + k * (ltw + 4);
      drawChamferBox(ctx, lx, ry, ltw, 22, lon ? 'rgba(45, 95, 65, 0.90)' : 'rgba(16, 26, 24, 0.75)', lon ? '#ff5' : '#365', 4, lon ? 1.8 : 1);
      txtFit(ctx, lt.name, lx + ltw / 2, ry + 15, ltw - 8, lon ? '#ff5' : '#8ab', 'center', 11, 8.5);
      sel.hits.push({ x: lx, y: ry, w: ltw, h: 22, arenaLoM: lt.m });
    }
    ry += 28;
  } else {
    txtFit(ctx, 'PERFORMANCE SPECS', rightX + 18, ry, barW, '#7dff8a', 'left', 14, 10.5);
    ry += 10;
    ctx.beginPath(); ctx.moveTo(rightX + 14, ry); ctx.lineTo(rightX + rightW - 14, ry);
    ctx.strokeStyle = 'rgba(125,255,138,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    ry += 20;

    const wetLbf = Math.round(ac.wetN / LBF), dryLbf = Math.round(ac.dryN / LBF);
    const tbSpec = (typeof getThrottleAirbrakeSpec === 'function') ? getThrottleAirbrakeSpec(ac) : { thrUp: 0.5, sbIn: 1.0 };
    drawStatBar(ctx, '내구도 (HP)', `${ac.hp}`, ac.hp / 220, bx, ry, barW, '#7dff8a'); ry += 25;
    drawStatBar(ctx, '추력 (DRY / AB)', `${dryLbf.toLocaleString()} / ${wetLbf.toLocaleString()} lbf`, wetLbf / 75000, bx, ry, barW, '#fa4'); ry += 25;
    drawStatBar(ctx, '기동 한계 (FCS / 구조)', `${ac.fcsG}G / ${ac.structG}G`, ac.fcsG / 12, bx, ry, barW, '#5cf'); ry += 25;
    if (typeof getSpeedAgilitySpec === 'function') {
      const saSpec = getSpeedAgilitySpec(ac);
      const saCol = saSpec.band === 'LOW' ? '#7dff8a' : saSpec.band === 'HIGH' ? '#ffd24a' : '#4dc3ff';
      drawStatBar(ctx, `최적 선회속도 (${saSpec.label})`, `${saSpec.optKt} kt (선회 x${saSpec.peakMul.toFixed(2)})`, saSpec.optKt / 620, bx, ry, barW, saCol); ry += 25;
    }
    drawStatBar(ctx, '추력 응답 / 에어브레이크', `스풀업 ${(1 / tbSpec.thrUp).toFixed(1)}s  ·  브레이크 ${(1 / tbSpec.sbIn).toFixed(2)}s`, (tbSpec.thrUp * 0.5 + tbSpec.sbIn * 0.25) / 1.0, bx, ry, barW, '#8de4ff'); ry += 25;
    drawStatBar(ctx, '내부 연료량', `${ac.fuelLb.toLocaleString()} lb (AB x${ac.abMul})`, ac.fuelLb / 36000, bx, ry, barW, '#ffd24a'); ry += 25;
    const curGunCnt = (curL && curL.gunPod) ? GAU22_POD.gun : ac.gun;
    const gunLabel = curGunCnt > 0 ? `${curL && curL.gunPod ? '외장 건포드' : '내장 기관포'} (${ac.gunName || 'M61'})` : '내장 기관포 (없음)';
    drawStatBar(ctx, gunLabel, curGunCnt > 0 ? `${curGunCnt}발` : '없음', curGunCnt / 900, bx, ry, barW, curGunCnt > 0 ? '#c8f0d8' : '#778899'); ry += 25;
    if (typeof getAircraftDatalink === 'function') {
      const acDl = getAircraftDatalink(ac);
      let linkedSlots = 0;
      for (let wi = 0; wi < 3; wi++) {
        const wKey = (typeof getWingmanSlotAcKey === 'function' && getWingmanSlotAcKey(wi)) || 'f15';
        const st = typeof getDatalinkCompatStatus === 'function' ? getDatalinkCompatStatus(ac, wKey) : { ok: true };
        if (st && st.ok) linkedSlots++;
      }
      const dlText = acDl.id === 'NONE'
        ? '미탑재 (단독 운용)'
        : `${acDl.name}${ac.noRadar ? ' 수신전용' : ''} · 편대 연동 ${linkedSlots}/3`;
      drawStatBar(ctx, '데이터링크 (DL · [V] 편대원)', dlText, acDl.id === 'NONE' ? 0 : (linkedSlots / 3), bx, ry, barW, acDl.color); ry += 28;
    } else {
      ry += 4;
    }

    // 무장 구성 선택 섹션
    txtFit(ctx, 'WEAPON LOADOUT (W/S 또는 클릭)', rightX + 18, ry, barW, '#7dff8a', 'left', 14, 10.5);
    ry += 10;
    ctx.beginPath(); ctx.moveTo(rightX + 14, ry); ctx.lineTo(rightX + rightW - 14, ry);
    ctx.strokeStyle = 'rgba(125,255,138,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    ry += 14;
  }

  // 커스텀 파일런 스키마 및 저장 상태 조회
  const pylonSchema = (typeof getPylonSchema === 'function') ? getPylonSchema(ac, effMs) : null;
  const canEditPylons = !!(pylonSchema && !pylonSchema.lockedAll);
  const savedCustom = (canEditPylons && typeof getCustomPylonState === 'function') ? getCustomPylonState(ac.key, effMs) : null;
  const customActive = !!(savedCustom && savedCustom.active && savedCustom.selections && typeof compilePylonLoadout === 'function');
  const customL = customActive ? compilePylonLoadout(ac, savedCustom.selections, effMs) : null;
  const isSp2 = (ms === 8 && typeof getMission7Loadouts === 'function');

  // 우측 하단 버튼 위치 사전 계산 (무장 카드가 하단 버튼을 침범하지 않도록 경계 확인)
  const canTank = typeof canEquipDropTank === 'function' && canEquipDropTank(ac, ms) && !customActive;
  const activeGunPod = !!(customActive && customL ? customL.gunPod : (curL && curL.gunPod));
  const beltSpecHangar = (typeof getGunBeltSpec === 'function') ? getGunBeltSpec(ac, null, activeGunPod) : null;
  const hasBeltUi = !!beltSpecHangar;
  const launchH = 42, launchY = mainY + mainH - launchH - 14;
  const sp2BoxH = isSp2 ? 48 : 0;
  const sp2BoxY = launchY - (isSp2 ? sp2BoxH + 8 : 0);
  const pyBtnH = canEditPylons ? 28 : 0;
  const pyBtnY = (isSp2 ? sp2BoxY : launchY) - (canEditPylons ? pyBtnH + 7 : 0);
  const dtH = canTank ? 28 : 0;
  const dtY = (canEditPylons ? pyBtnY : (isSp2 ? sp2BoxY : launchY)) - (canTank ? dtH + 7 : 0);
  const beltH = hasBeltUi ? 44 : 0;
  const beltY = (canTank ? dtY : (canEditPylons ? pyBtnY : (isSp2 ? sp2BoxY : launchY))) - (hasBeltUi ? beltH + 7 : 0);
  const loadoutMaxY = (hasBeltUi ? beltY : (canTank ? dtY : (canEditPylons ? pyBtnY : (isSp2 ? sp2BoxY : launchY)))) - 6;

  // 커스텀 파일런 활성 상태 배너 카드
  if (customActive && customL) {
    const pm = customL._pylonMeta || {};
    const cSum = typeof customPylonSummary === 'function' ? customPylonSummary(ac, customL) : loadoutLabel(customL, ac);
    const cLines = wrapTextLines(ctx, cSum, barW - 24, '12px Consolas, monospace').slice(0, 2);
    const cCardH = 56 + cLines.length * 15;
    if (ry + cCardH <= loadoutMaxY + 2) {
      drawChamferBox(ctx, bx, ry, barW, cCardH, 'rgba(18, 56, 72, 0.90)', '#5cf', 7, 2.0);
      txtFit(ctx, '★ CUSTOM PYLONS ACTIVE (파일런 커스텀 적용 중)', bx + 12, ry + 16, barW - 106, '#5cf', 'left', 11.5, 8.5);
      // 프리셋 복귀 작은 버튼
      const rstW = 86, rstH = 18, rstX = bx + barW - rstW - 8, rstY = ry + 5;
      drawChamferBox(ctx, rstX, rstY, rstW, rstH, 'rgba(38, 52, 58, 0.92)', '#9bc', 4, 1.1);
      txtFit(ctx, '프리셋 복귀', rstX + rstW / 2, rstY + 13, rstW - 8, '#dff', 'center', 10, 8);
      sel.hits.push({ x: rstX, y: rstY, w: rstW, h: rstH, act: 'usePresetMode' });

      cLines.forEach((ln, li) => {
        txtFit(ctx, ln, bx + 12, ry + 32 + li * 15, barW - 24, '#fff', 'left', 12, 8.5);
      });
      const mom = pm.netMomentLb || 0;
      const balStr = Math.abs(mom) < 80 ? '균형' : (mom < 0 ? `좌편향` : `우편향`);
      const rcsStr = ac.stealthLock > 0
        ? (pm.externalStoreCount > 0 ? `BEAST ${(pm.dynStealthLock / 1000).toFixed(1)}km` : `CLEAN ${(pm.dynStealthLock / 1000).toFixed(1)}km`)
        : '';
      const infoLine = `+${Math.round(pm.totalLb || 0).toLocaleString()}lb · ${balStr}${pm.dropTankCount ? ` · ⛽x${pm.dropTankCount}` : ''}${rcsStr ? ` · ${rcsStr}` : ''}`;
      txtFit(ctx, infoLine, bx + 12, ry + cCardH - 8, barW - 24, Math.abs(mom) >= 80 || (ac.stealthLock > 0 && pm.externalStoreCount > 0) ? '#ffd24a' : '#7dff8a', 'left', 10.5, 8);
      sel.hits.push({ x: bx, y: ry + 24, w: barW, h: cCardH - 24, act: 'openPylonEditor' });
      ry += cCardH + 6;
    }
  }

  if (ac.slider && list.length > 1) {
    // F-15EX 슬라이더형 무장 UI
    const steps = list.length - 1;
    drawChamferBox(ctx, bx, ry, barW, 84, customActive ? 'rgba(16, 28, 24, 0.72)' : 'rgba(20, 42, 32, 0.80)', customActive ? 'rgba(80, 140, 110, 0.45)' : '#ff5', 8, customActive ? 1.2 : 1.8);
    txtFit(ctx, loadoutLabel(curL, ac), bx + 14, ry + 22, barW - 28, customActive ? '#9ab' : '#ff5', 'left', 13.5, 9.5);
    txtFit(ctx, `프리셋 적재 단계: ${curLoIdx + 1} / ${list.length} (↑/↓ 키 또는 바 클릭)`, bx + 14, ry + 41, barW - 28, '#bfe8d0', 'left', 11.5, 8.5);

    const sBarX = bx + 14, sBarW = barW - 28, sBarY = ry + 53, sBarH = 12, segW = sBarW / list.length;
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(sBarX, sBarY, sBarW, sBarH);
    ctx.fillStyle = customActive ? '#688' : '#ff5'; ctx.fillRect(sBarX, sBarY, (curLoIdx / steps) * sBarW, sBarH);
    ctx.strokeStyle = '#7dff8a'; ctx.strokeRect(sBarX, sBarY, sBarW, sBarH);
    for (let k = 0; k < list.length; k++) {
      sel.hits.push({ x: sBarX + k * segW, y: sBarY - 8, w: segW, h: sBarH + 16, ai: curIdx, lj: k });
    }
    ry += 92;
    {
      const previewP = {
        ac, st: loadoutStores(ac, curL), bombType: curL.bomb || null, bombArms: curL.bombArms || [],
        agmKind: curL.agmKind || null, armKind: curL.armKind || null, rocketKind: curL.rocketKind || null,
        slot1: curL.aim9Type ? (curL.aim9Type === 'mica_ir' && micaIrNgUnlocked() ? 'mica_ir_ng' : curL.aim9Type) : null,
        slot2: typeof resolveSlot2Key === 'function' ? resolveSlot2Key(ac, curL) : (curL.aim120Type ? (curL.aim120Type === 'mica_em' && micaEmNgUnlocked() ? 'mica_em_ng' : curL.aim120Type) : (curL.aim120 > 0 && aim120dUnlocked() ? 'aim120d' : null)),
        slot3: curL.aim7Type || (curL.aim7 > 0 && aim7pUnlocked() ? 'aim7p' : null)
      };
      const ag = storesAgility(previewP, curDiff);
      if ((ag.totalLb > 0 || ag.roll < 0.995) && ry + 14 <= loadoutMaxY) {
        txtFit(ctx, `⚠ 무장 +${Math.round(ag.totalLb).toLocaleString()}lb 기동성: 롤 ${(ag.roll * 100).toFixed(0)}% · 피치 ${(ag.pitch * 100).toFixed(0)}% (발사 시 회복)`, bx, ry + 10, barW, '#fa4', 'left', 12, 8.5);
      }
    }
  } else {
    // 일반 카드형 무장 리스트
    const cardMetas = list.map((L) => {
      const lbl = loadoutLabel(L, ac);
      const wrapped = wrapTextLines(ctx, lbl, barW - 28, '13px Consolas, monospace');
      const previewP = {
        ac, st: loadoutStores(ac, L), bombType: L.bomb || null, bombArms: L.bombArms || [],
        agmKind: L.agmKind || null, armKind: L.armKind || null, rocketKind: L.rocketKind || null,
        slot1: L.aim9Type ? (L.aim9Type === 'mica_ir' && micaIrNgUnlocked() ? 'mica_ir_ng' : L.aim9Type) : null,
        slot2: typeof resolveSlot2Key === 'function' ? resolveSlot2Key(ac, L) : (L.aim120Type ? (L.aim120Type === 'mica_em' && micaEmNgUnlocked() ? 'mica_em_ng' : L.aim120Type) : (L.aim120 > 0 && aim120dUnlocked() ? 'aim120d' : null)),
        slot3: L.aim7Type || (L.aim7 > 0 && aim7pUnlocked() ? 'aim7p' : null)
      };
      const ag = storesAgility(previewP, curDiff);
      const showPen = ag.totalLb > 0 && (ag.hardMode || !!L.bombs);
      return { L, wrapped, ag, showPen };
    });
    const estH = cardMetas.reduce((acc, m) => acc + (22 + m.wrapped.length * 18 + (m.showPen ? 20 : 6) + 8), 0);
    const compactCards = (ry + estH > loadoutMaxY);
    const lStep = compactCards ? 14 : 18;
    const cGap = compactCards ? 4 : 7;

    cardMetas.forEach((m, j) => {
      const { L, wrapped, ag, showPen } = m;
      const chosen = !customActive && curLoIdx === j;
      const cardH = (compactCards ? 18 : 22) + wrapped.length * lStep + (showPen ? (compactCards ? 15 : 20) : 5);
      if (ry + cardH > loadoutMaxY + 2) return;

      drawChamferBox(
        ctx, bx, ry, barW, cardH,
        chosen ? 'rgba(40, 88, 55, 0.85)' : 'rgba(16, 28, 24, 0.72)',
        chosen ? '#ff5' : 'rgba(80, 140, 110, 0.4)',
        7, chosen ? 2 : 1
      );
      txtFit(ctx, `${chosen ? '▶' : '•'} SET ${j + 1}`, bx + 12, ry + (compactCards ? 14 : 18), barW - 24, chosen ? '#ff5' : '#8ab', 'left', compactCards ? 11 : 12, 9);
      wrapped.forEach((ln, lIdx) => {
        txtFit(ctx, ln, bx + 14, ry + (compactCards ? 28 : 36) + lIdx * lStep, barW - 28, chosen ? '#fff' : '#bcd', 'left', compactCards ? 11.5 : 13, 8.5);
      });
      if (showPen) {
        const tag = ag.hardMode ? `총 무장 중량 +${Math.round(ag.totalLb).toLocaleString()}lb` : `폭탄 중량 +${(BOMB[L.bomb].lb * L.bombs).toLocaleString()}lb`;
        txtFit(ctx, `${tag} (롤 ${(ag.roll * 100).toFixed(0)}% / 피치 ${(ag.pitch * 100).toFixed(0)}%)`, bx + 14, ry + cardH - 6, barW - 28, '#fa4', 'left', 10.5, 8);
      }
      sel.hits.push({ x: bx, y: ry, w: barW, h: cardH, ai: curIdx, lj: j });
      ry += cardH + cGap;
    });
  }

  // 우측 패널 하단: 기총 3종 탄띠 선택 + [Q] 외부 보조 연료탱크 + [E] 파일런 커스텀 편집 + SP2 2페이즈 보급 프리셋 + [Enter] 작전 출격
  if (hasBeltUi && beltSpecHangar) {
    drawChamferBox(ctx, bx, beltY, barW, beltH, 'rgba(14, 24, 30, 0.88)', 'rgba(120, 180, 175, 0.55)', 6, 1.2);
    const lblW = 68;
    txtFit(ctx, '기총 탄띠', bx + 10, beltY + 17, lblW - 6, '#9cd', 'left', 11, 8.5);
    const bKeys = ['AIR', 'UNI', 'GND'];
    const btnGap = 5;
    const btnAreaX = bx + lblW + 6;
    const btnAreaW = barW - lblW - 14;
    const btnW = (btnAreaW - btnGap * 2) / 3;
    const btnY = beltY + 4, btnH = 20;
    bKeys.forEach((bk, bi) => {
      const bm = (typeof GUN_BELT_LABELS !== 'undefined' && GUN_BELT_LABELS[bk]) || { name: bk, short: bk, color: '#fff' };
      const isSel = beltSpecHangar.beltKey === bk;
      const bxx = btnAreaX + bi * (btnW + btnGap);
      drawChamferBox(ctx, bxx, btnY, btnW, btnH, isSel ? 'rgba(32, 74, 82, 0.96)' : 'rgba(20, 30, 36, 0.85)', isSel ? bm.color : 'rgba(90, 120, 130, 0.45)', 4, isSel ? 1.7 : 1.0);
      txtFit(ctx, `${bm.name.replace(' 탄띠', '')} ${bk}`, bxx + btnW / 2, btnY + 14, btnW - 6, isSel ? bm.color : '#8fa', 'center', 10.5, 8);
      sel.hits.push({ x: bxx, y: btnY, w: btnW, h: btnH, act: 'selectGunBelt', beltKey: bk, acKey: ac.key });
    });
    const sumLine = `${beltSpecHangar.summary || ''} · 예광 ${Math.round((beltSpecHangar.tracerRatio || 0) * 100)}%`;
    txtFit(ctx, sumLine, bx + 10, beltY + 37, barW - 20, '#ffd88a', 'left', 10, 7.5);
  }
  if (canTank) {
    const dtOn = !!(sel.dropTank && sel.dropTank[curIdx]);
    drawChamferBox(ctx, bx, dtY, barW, dtH, dtOn ? 'rgba(25, 78, 105, 0.90)' : 'rgba(16, 26, 28, 0.78)', dtOn ? '#5cf' : '#467', 6, dtOn ? 1.8 : 1.2);
    txtFit(ctx, `⛽ [Q] 외부 보조 연료탱크 (+4,000 lb · J홀드 투하): ${dtOn ? '장착 (ON)' : '미장착 (OFF)'}`, bx + barW / 2, dtY + 18, barW - 16, dtOn ? '#8de4ff' : '#8ab', 'center', 11.5, 8.5);
    sel.hits.push({ x: bx, y: dtY, w: barW, h: dtH, act: 'toggleDropTank' });
  }
  if (canEditPylons) {
    const pyFill = customActive ? 'rgba(26, 78, 96, 0.94)' : 'rgba(18, 38, 44, 0.86)';
    const pyStroke = customActive ? '#5cf' : '#7ac8b8';
    drawChamferBox(ctx, bx, pyBtnY, barW, pyBtnH, pyFill, pyStroke, 6, customActive ? 1.9 : 1.3);
    txtFit(ctx, customActive ? '⚙ [E] 파일런 커스텀 편집 (적용 중 · 수정)' : '⚙ [E] 파일런 커스텀 무장 편집 (자유 배치)', bx + barW / 2, pyBtnY + 18, barW - 16, customActive ? '#aef4ff' : '#c8f0e4', 'center', 12, 8.5);
    sel.hits.push({ x: bx, y: pyBtnY, w: barW, h: pyBtnH, act: 'openPylonEditor' });
  }
  if (isSp2) {
    const p2List = getMission7Loadouts(ac, true);
    const p2Idx = clamp(typeof getSp2Phase2PresetIdx === 'function' ? getSp2Phase2PresetIdx(ac.key) : 0, 0, Math.max(0, p2List.length - 1));
    const p2L = p2List[p2Idx] || p2List[0];
    drawChamferBox(ctx, bx, sp2BoxY, barW, sp2BoxH, 'rgba(24, 40, 56, 0.90)', '#5cf', 6, 1.5);
    txtFit(ctx, `⚓ 2페이즈 부상 후 보급 프리셋 (1페이즈 대잠 고정)`, bx + 10, sp2BoxY + 15, barW - 20, '#8de4ff', 'left', 10.5, 8);
    const arrowW = 28, arrowH = 22, arrowY = sp2BoxY + 21;
    drawChamferBox(ctx, bx + 8, arrowY, arrowW, arrowH, 'rgba(32, 64, 80, 0.9)', '#5cf', 4, 1.1);
    txt(ctx, '◀', bx + 8 + arrowW / 2, arrowY + 15, '#fff', 'center', 11);
    sel.hits.push({ x: bx + 8, y: arrowY, w: arrowW, h: arrowH, act: 'sp2P2Prev' });

    drawChamferBox(ctx, bx + barW - arrowW - 8, arrowY, arrowW, arrowH, 'rgba(32, 64, 80, 0.9)', '#5cf', 4, 1.1);
    txt(ctx, '▶', bx + barW - arrowW / 2 - 8, arrowY + 15, '#fff', 'center', 11);
    sel.hits.push({ x: bx + barW - arrowW - 8, y: arrowY, w: arrowW, h: arrowH, act: 'sp2P2Next' });

    const p2Text = p2L ? `SET ${p2Idx + 1}/${p2List.length}: ${loadoutLabel(p2L, ac)}` : 'SET 1';
    txtFit(ctx, p2Text, bx + barW / 2, arrowY + 15, barW - arrowW * 2 - 28, '#ffea80', 'center', 11, 8);
    sel.hits.push({ x: bx + arrowW + 10, y: arrowY, w: barW - arrowW * 2 - 20, h: arrowH, act: 'sp2P2Next' });
  }
  drawChamferBox(ctx, bx, launchY, barW, launchH, 'rgba(45, 115, 65, 0.92)', '#7dff8a', 8, 2.2);
  txtFit(ctx, '▶ [Enter] SORTIE LAUNCH (작전 출격)', bx + barW / 2, launchY + 26, barW - 18, '#fff', 'center', 16, 10.5);
  sel.hits.push({ x: bx, y: launchY, w: barW, h: launchH, act: 'launch' });

  // 4) 하단 조작 키 가이드 바
  const cpHint = savedCp ? '   |   C: 이어하기' : '';
  const pyHint = canEditPylons ? '   |   E: 파일런 커스텀' : '';
  txtFit(ctx, `←/→(A/D): 기체   |   ↑/↓(W/S): 무장${pyHint}   |   I: 도감   |   M: 미션   |   F: 난이도   |   U: 파생형${cpHint}   |   Enter: 출격`, VW / 2, VH - 16, VW - 32, '#bfe8d0', 'center', 12.5, 8.5);

  // 4.5) 파일런 커스텀 무장 편집 모달 (CAD 블루프린트 오버레이)
  // 4.5) M5 비상 탈출 탭 드롭다운 메뉴 (M5 / M5.5 [CLASSIFIED] / M5.6 잿빛 활주로 + 통합 에필로그)
  if (sel.m5DropOpen && !sel.spMode && m5TabRect) {
    const mc = typeof MISSION_CLEARS !== 'undefined' ? MISSION_CLEARS : {};
    const unlockAll = typeof TECH_TREE_STATE !== 'undefined' && !!TECH_TREE_STATE.unlockAll;
    const branchOpen = !!(mc.m5 || mc.m55 || mc.m56 || unlockAll);
    const dualCleared = typeof hasM5DualCleared === 'function' ? hasM5DualCleared() : !!(mc.m55 && mc.m56);
    const items = [
      { act: 'm5DropPick', msVal: 5,   title: 'M5 비상 탈출', sub: '본편 분기 기점 · 착륙 완수 → M5.5 / 미달 → M5.6', unlocked: true, cleared: !!mc.m5, col: '#7dff8a' },
      { act: 'm5DropPick', msVal: 5.5, title: 'M5.5 [CLASSIFIED] — 블랙 마운틴', sub: '01:20 PTO 스텔스 전술핵 침투 (F-35C)', unlocked: branchOpen, cleared: !!mc.m55, col: '#ffd24a' },
      { act: 'm5DropPick', msVal: 5.6, title: 'M5.6 잿빛 활주로 — ASHFALL', sub: '01:20 ESF 국제공항 전략폭격 (BM-335)', unlocked: branchOpen, cleared: !!mc.m56, col: '#ff8b52' },
    ];
    if (dualCleared) {
      items.push({ act: 'm5DualEpilogue', msVal: null, title: '★ 01:20 통합 에필로그 다시 보기', sub: 'PTO·ESF 양면 시점 합류 기록 열람', unlocked: true, cleared: true, col: '#7ce8ff' });
    }
    const dw = Math.max(m5TabRect.w + 130, 310);
    const dx = Math.min(m5TabRect.x, VW - padX - dw - 8);
    const dy = m5TabRect.y + m5TabRect.h + 4;
    const itemH = 44, dPad = 8;
    const dh = dPad * 2 + items.length * itemH + (items.length - 1) * 5;
    drawChamferBox(ctx, dx, dy, dw, dh, 'rgba(10, 18, 22, 0.97)', '#ffcf66', 8, 1.8);
    const dropHits = [];
    items.forEach((it, idx) => {
      const iy = dy + dPad + idx * (itemH + 5);
      const isCur = it.msVal != null && ms === it.msVal;
      const fill = !it.unlocked ? 'rgba(22, 22, 26, 0.85)'
        : isCur ? 'rgba(48, 86, 62, 0.92)'
        : it.act === 'm5DualEpilogue' ? 'rgba(18, 52, 70, 0.92)'
        : 'rgba(18, 30, 34, 0.88)';
      const stroke = !it.unlocked ? 'rgba(110, 110, 120, 0.45)' : isCur ? '#ff5' : it.col;
      drawChamferBox(ctx, dx + 8, iy, dw - 16, itemH, fill, stroke, 5, isCur ? 1.8 : 1.1);
      const badge = !it.unlocked ? '🔒 잠김' : it.cleared ? '✓ 완료' : '▶ 출격';
      txtFit(ctx, it.title, dx + 18, iy + 18, dw - 92, it.unlocked ? (isCur ? '#ff5' : it.col) : '#778', 'left', 12.5, 9);
      txtFit(ctx, badge, dx + dw - 18, iy + 18, 62, !it.unlocked ? '#889' : it.cleared ? '#7dff8a' : '#ffcf66', 'right', 11, 8.5);
      txtFit(ctx, it.unlocked ? it.sub : 'M5 비상 탈출을 클리어하면 해금됩니다', dx + 18, iy + 35, dw - 36, it.unlocked ? '#a8c2c8' : '#667', 'left', 10.5, 8);
      dropHits.push({ x: dx + 8, y: iy, w: dw - 16, h: itemH, act: it.act, msVal: it.msVal, unlocked: it.unlocked });
    });
    // 드롭다운 히트박스를 마지막에 배치(main.js 역순 탐색에서 최우선 매칭)
    sel.hits.push(...dropHits);
  }

  if (sel.pylonModal && sel.pylonModal.open && pylonSchema && !pylonSchema.lockedAll) {
    drawPylonEditorModal(ctx, sel, ac, effMs, pylonSchema, curDiff);
  }

  // 5) 해금 데이터 전체 삭제용 EAM 'D-E-L-E-T-E' 보안 인증 모달 창
  if (sel.resetModal) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 10, 0.84)';
    ctx.fillRect(0, 0, VW, VH);

    const mw = Math.min(560, VW - 40), mh = 230;
    const mx = (VW - mw) / 2, my = (VH - mh) / 2;
    drawChamferBox(ctx, mx, my, mw, mh, 'rgba(20, 10, 12, 0.96)', '#ff3a3a', 12, 2.5);

    txtFit(ctx, '☢ EAM SECURITY AUTHENTICATION — FULL DATA WIPE', mx + mw / 2, my + 34, mw - 32, '#ff4a4a', 'center', 16, 10.5);
    txtFit(ctx, '지금까지 해금된 모든 기체, 기체·무장 마스터리, 미션 클리어 기록을 영구 삭제합니다.', mx + mw / 2, my + 60, mw - 32, '#ffd8d0', 'center', 12, 9);
    txtFit(ctx, '초기화하려면 키보드로 [ D - E - L - E - T - E ] 를 순서대로 입력하십시오.', mx + mw / 2, my + 82, mw - 32, '#ffea55', 'center', 13, 9.5);

    const targetCode = 'DELETE';
    const typed = sel.resetTyped || 0;
    const boxSize = 46, gap = 16;
    const totalCodeW = targetCode.length * boxSize + (targetCode.length - 1) * gap;
    let cx = mx + (mw - totalCodeW) / 2;
    const cy = my + 104;

    for (let i = 0; i < targetCode.length; i++) {
      const ch = targetCode[i];
      const isDone = i < typed;
      const isCur = i === typed;
      const fill = isDone ? 'rgba(35, 95, 55, 0.92)' : isCur ? 'rgba(95, 70, 20, 0.92)' : 'rgba(28, 18, 20, 0.85)';
      const stroke = isDone ? '#7dff8a' : isCur ? '#ffea4a' : 'rgba(255, 90, 90, 0.45)';
      drawChamferBox(ctx, cx, cy, boxSize, boxSize, fill, stroke, 6, isCur ? 2.4 : 1.5);
      txt(ctx, ch, cx + boxSize / 2, cy + 30, isDone ? '#7dff8a' : isCur ? '#ffea4a' : 'rgba(220, 180, 180, 0.38)', 'center', 22);
      cx += boxSize + gap;
    }

    txtFit(ctx, '⚠ 순서에 맞지 않는 다른 키를 누르거나 바깥을 클릭하면 즉시 삭제가 취소됩니다.', mx + mw / 2, my + 178, mw - 32, '#ff9a8a', 'center', 12, 9);

    const cBtnW = 160, cBtnH = 28, cBtnX = mx + (mw - cBtnW) / 2, cBtnY = my + mh - 38;
    drawChamferBox(ctx, cBtnX, cBtnY, cBtnW, cBtnH, 'rgba(45, 55, 60, 0.9)', '#8ab', 5, 1.4);
    txtFit(ctx, '취소 (ESC / 클릭)', cBtnX + cBtnW / 2, cBtnY + 18, cBtnW - 14, '#fff', 'center', 12, 9);
    sel.hits.push({ x: cBtnX, y: cBtnY, w: cBtnW, h: cBtnH, act: 'cancelResetModal' });
    ctx.restore();
  }
}

function computePylonCardLayout(stations, bpX, bodyY, bpW, bodyH) {
  const n = (stations || []).length;
  const innerPadX = 14;
  const padTop = 34;
  const padBot = 36;
  const usableW = Math.max(260, bpW - innerPadX * 2);
  const usableH = Math.max(180, bodyH - padTop - padBot);

  let nodeW = Math.max(70, Math.min(96, Math.floor(usableW / Math.max(6.2, Math.min(9.5, n * 0.85)))));
  let nodeH = n >= 10 ? 34 : 36;
  const gapX = 7;
  const gapY = 6;

  // 내부창 밀집 기체(F-47 8창, H-20/PAK-DA 10창 등)는 내부창 수평 폭을 넓게 시딩해 좌우 대칭과 가독성을 보존
  const intIndices = [];
  for (let i = 0; i < n; i++) {
    if (stations[i].zone === 'internal') intIndices.push(i);
  }
  let maxIntAbsBx = 0;
  for (const idx of intIndices) {
    maxIntAbsBx = Math.max(maxIntAbsBx, Math.abs(stations[idx].bx || 0));
  }
  const expandIntX = (intIndices.length >= 5 && maxIntAbsBx > 0.05 && maxIntAbsBx < 0.72)
    ? Math.min(1.65, 0.84 / maxIntAbsBx)
    : 1.0;

  const minCx = bpX + innerPadX + nodeW / 2;
  const maxCx = bpX + bpW - innerPadX - nodeW / 2;
  const minCy = bodyY + padTop + nodeH / 2;
  const maxCy = bodyY + bodyH - padBot - nodeH / 2;

  const cards = stations.map((st, idx) => {
    const rawBx = st.bx != null ? st.bx : 0;
    const rawBy = st.by != null ? st.by : 0;
    const effBx = st.zone === 'internal' ? clamp(rawBx * expandIntX, -0.92, 0.92) : rawBx;
    const normX = clamp(0.5 + effBx * 0.47, 0.04, 0.96);
    const normY = clamp(0.42 + rawBy * 0.56, 0.10, 0.90);
    return {
      idx,
      sx: clamp(bpX + innerPadX + normX * usableW, minCx, maxCx),
      sy: clamp(bodyY + padTop + normY * usableH, minCy, maxCy),
      rawBx,
      rawBy,
      zone: st.zone,
    };
  });

  // 반복적 2D AABB 반발 패스 (최소 침투축 분리 + 텐덤 창 수직 질서 유지)
  const hasAnyOverlap = (list, w, h, gx, gy) => {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (Math.abs(list[i].sx - list[j].sx) < (w + gx - 0.5) && Math.abs(list[i].sy - list[j].sy) < (h + gy - 0.5)) {
          return true;
        }
      }
    }
    return false;
  };

  for (let iter = 0; iter < 90; iter++) {
    let moved = false;
    for (let i = 0; i < cards.length; i++) {
      for (let j = i + 1; j < cards.length; j++) {
        const a = cards[i], b = cards[j];
        const dx = b.sx - a.sx;
        const dy = b.sy - a.sy;
        const ovX = (nodeW + gapX) - Math.abs(dx);
        const ovY = (nodeH + gapY) - Math.abs(dy);
        if (ovX > 0.2 && ovY > 0.2) {
          moved = true;
          const sameCol = Math.abs(a.rawBx - b.rawBx) < 0.07 && Math.abs(a.rawBy - b.rawBy) >= 0.08;
          const sameRow = Math.abs(a.rawBy - b.rawBy) < 0.07 && Math.abs(a.rawBx - b.rawBx) >= 0.05;
          const pushY = sameCol || (!sameRow && ovY <= ovX * 0.9);
          if (pushY) {
            const dir = dy === 0 ? ((a.rawBy <= b.rawBy) ? 1 : -1) : Math.sign(dy);
            const step = ovY * 0.54;
            a.sy = clamp(a.sy - dir * step, minCy, maxCy);
            b.sy = clamp(b.sy + dir * step, minCy, maxCy);
          } else {
            const dir = dx === 0 ? ((a.rawBx <= b.rawBx) ? 1 : -1) : Math.sign(dx);
            const step = ovX * 0.54;
            a.sx = clamp(a.sx - dir * step, minCx, maxCx);
            b.sx = clamp(b.sx + dir * step, minCx, maxCx);
          }
        }
      }
    }
    if (!moved) break;
  }

  // 협소 해상도에서 여전히 겹침이 남는 경우: 결정론적 비충돌 그리드 행렬 폴백 (겹침 0건 보장)
  if (hasAnyOverlap(cards, nodeW, nodeH, 2, 2) && n > 0) {
    const extCards = cards.filter((c) => c.zone !== 'internal').sort((a, b) => (a.rawBy - b.rawBy) || (a.rawBx - b.rawBx));
    const intCards = cards.filter((c) => c.zone === 'internal').sort((a, b) => (a.rawBy - b.rawBy) || (a.rawBx - b.rawBx));
    const groups = [];
    if (extCards.length) groups.push(extCards);
    if (intCards.length) groups.push(intCards);

    const maxCols = Math.max(2, Math.floor((usableW + gapX) / (nodeW + gapX)));
    const rows = [];
    for (const grp of groups) {
      const nRows = Math.max(1, Math.ceil(grp.length / maxCols));
      const perRow = Math.ceil(grp.length / nRows);
      for (let r = 0; r < grp.length; r += perRow) {
        rows.push(grp.slice(r, r + perRow).sort((a, b) => a.rawBx - b.rawBx));
      }
    }
    const maxRowLen = Math.max(...rows.map((r) => r.length));
    nodeW = Math.min(nodeW, Math.max(60, Math.floor((usableW - gapX * (maxRowLen - 1)) / maxRowLen)));
    nodeH = Math.min(nodeH, Math.max(26, Math.floor((usableH - gapY * (rows.length - 1)) / rows.length)));
    const totalGridH = rows.length * nodeH + Math.max(0, rows.length - 1) * gapY;
    const startY = bodyY + padTop + Math.max(0, (usableH - totalGridH) * 0.5) + nodeH / 2;
    rows.forEach((row, rIdx) => {
      const rowW = row.length * nodeW + Math.max(0, row.length - 1) * gapX;
      const startX = bpX + innerPadX + (usableW - rowW) * 0.5 + nodeW / 2;
      row.forEach((c, cIdx) => {
        c.sx = startX + cIdx * (nodeW + gapX);
        c.sy = startY + rIdx * (nodeH + gapY);
      });
    });
  }

  return { nodeW, nodeH, coords: cards.map((c) => ({ sx: Math.round(c.sx), sy: Math.round(c.sy) })) };
}

function drawPylonEditorModal(ctx, sel, ac, effMs, schema, diffKey) {
  const modal = sel.pylonModal;
  if (!modal || !modal.open || !schema) return;
  // 모달이 열려 있을 때는 배경 격납고 클릭을 차단하고 모달 히트박스만 활성화
  sel.hits = [];

  const stations = schema.stations || [];
  const curStIdx = clamp(modal.stationIdx || 0, 0, Math.max(0, stations.length - 1));
  modal.stationIdx = curStIdx;
  const curSt = stations[curStIdx] || null;

  const liveL = typeof compilePylonLoadout === 'function' ? compilePylonLoadout(ac, modal.selections || {}, effMs) : null;
  const pm = (liveL && liveL._pylonMeta) ? liveL._pylonMeta : { totalLb: 0, netMomentLb: 0, dropTankCount: 0, extFuelMax: 0, externalStoreCount: 0, dynStealthLock: ac.stealthLock || 0, pylonItems: [] };
  const capVal = typeof validatePylonSelection === 'function'
    ? validatePylonSelection(ac, modal.selections || {}, effMs, schema)
    : { ok: true, usage: { totalLb: pm.totalLb || 0, arh: 0, ir: 0, aamTotal: 0, cruise: 0, ashm: 0, hyp: 0 }, limits: { maxPayloadLb: 20000, maxArh: 10, maxIr: 4, maxAamTotal: 12, maxCruise: 4, maxAshm: 4, maxHyp: 2 }, violations: [] };
  const capUsage = capVal.usage;
  const capLimits = capVal.limits;

  // 미리보기 기동성 계산
  const previewP = liveL ? {
    ac, st: loadoutStores(ac, liveL), bombType: liveL.bomb || null, bombArms: liveL.bombArms || [],
    pylonItems: pm.pylonItems || [],
    dropTankCount: pm.dropTankCount || 0,
    hasDropTank: (pm.dropTankCount || 0) > 0,
    extFuel: pm.extFuelMax || 0,
    extFuelMax: pm.extFuelMax || 0,
  } : null;
  const ag = (previewP && typeof storesAgility === 'function') ? storesAgility(previewP, diffKey) : { roll: 1, pitch: 1, totalLb: 0, stDrag: 0 };

  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 14, 0.90)';
  ctx.fillRect(0, 0, VW, VH);

  const mx = Math.max(18, Math.floor(VW * 0.03));
  const my = Math.max(16, Math.floor(VH * 0.03));
  const mw = VW - mx * 2;
  const mh = VH - my * 2;
  drawChamferBox(ctx, mx, my, mw, mh, 'rgba(8, 16, 22, 0.98)', '#5cf', 12, 2.2);

  // 1) 상단 헤더 바
  const headH = 54;
  ctx.fillStyle = 'rgba(14, 30, 40, 0.85)';
  ctx.fillRect(mx + 2, my + 2, mw - 4, headH);
  ctx.strokeStyle = 'rgba(92, 204, 255, 0.35)';
  ctx.beginPath(); ctx.moveTo(mx, my + headH); ctx.lineTo(mx + mw, my + headH); ctx.stroke();

  txtFit(ctx, `⚙ PYLON LOADOUT CONFIGURATOR — ${ac.name}`, mx + 18, my + 24, mw * 0.42, '#7dff8a', 'left', 16, 11);
  txtFit(ctx, '기체별 고증 중량·수량 상한제 적용 · 내부무장창/외부 파일런/습식 탱크 분리', mx + 18, my + 43, mw * 0.45, '#8ab', 'left', 11, 8.5);

  // 스텔스기 동적 RCS 상태 배지
  if (ac.stealthLock > 0) {
    const isBeast = (pm.externalStoreCount || 0) > 0;
    const badgeW = 210, badgeH = 30;
    const badgeX = mx + Math.floor(mw * 0.44);
    const badgeY = my + 12;
    drawChamferBox(ctx, badgeX, badgeY, badgeW, badgeH, isBeast ? 'rgba(110, 42, 16, 0.92)' : 'rgba(16, 68, 72, 0.92)', isBeast ? '#ff8a3c' : '#5cf', 6, 1.6);
    const rcsTxt = isBeast
      ? `⚠ BEAST MODE · 피탐 ${(pm.dynStealthLock / 1000).toFixed(1)}km`
      : `✦ CLEAN STEALTH · 피탐 ${(pm.dynStealthLock / 1000).toFixed(1)}km`;
    txtFit(ctx, rcsTxt, badgeX + badgeW / 2, badgeY + 19, badgeW - 12, isBeast ? '#ffd280' : '#aef4ff', 'center', 11.5, 8.5);
  }

  // 상단 우측 액션 버튼들 (프리셋 불러오기 + 비우기 + 기본 + 적용 + 닫기)
  const presets = loadoutsOf(ac, effMs);
  let rx = mx + mw - 14;
  const btnY = my + 11, btnH = 32;
  const pushRightBtn = (w, label, fill, stroke, col, hitObj) => {
    rx -= w;
    drawChamferBox(ctx, rx, btnY, w, btnH, fill, stroke, 5, 1.5);
    txtFit(ctx, label, rx + w / 2, btnY + 20, w - 10, col, 'center', 11.5, 8.5);
    sel.hits.push(Object.assign({ x: rx, y: btnY, w, h: btnH }, hitObj));
    rx -= 7;
  };
  pushRightBtn(72, 'ESC 닫기', 'rgba(46, 36, 40, 0.92)', '#a78', '#ecc', { act: 'pylonClose' });
  pushRightBtn(116, 'Enter 적용·저장', 'rgba(34, 108, 62, 0.95)', '#7dff8a', '#fff', { act: 'pylonApply' });
  pushRightBtn(74, '기본값', 'rgba(24, 48, 56, 0.90)', '#6ab', '#cde', { act: 'pylonResetDefault' });
  pushRightBtn(72, '비우기', 'rgba(64, 34, 28, 0.90)', '#e86', '#fca', { act: 'pylonClearAll' });
  const maxPre = Math.min(3, presets.length);
  for (let pi = maxPre - 1; pi >= 0; pi--) {
    pushRightBtn(56, `SET ${pi + 1}`, 'rgba(20, 38, 46, 0.90)', '#59a', '#9df', { act: 'pylonImportPreset', presetIdx: pi });
  }

  // 2) 본문 좌측: 블루프린트 캔버스 / 본문 우측: 파일런 인스펙터
  const footH = 74;
  const bodyY = my + headH + 10;
  const bodyH = mh - headH - footH - 20;
  const bpX = mx + 14;
  const bpW = Math.floor((mw - 42) * 0.60);
  const inspX = bpX + bpW + 14;
  const inspW = mw - 42 - bpW;

  // 블루프린트 배경 & CAD 그리드
  drawChamferBox(ctx, bpX, bodyY, bpW, bodyH, 'rgba(6, 15, 22, 0.96)', 'rgba(92, 204, 255, 0.35)', 8, 1.4);
  ctx.save();
  ctx.beginPath(); ctx.rect(bpX + 2, bodyY + 2, bpW - 4, bodyH - 4); ctx.clip();
  ctx.strokeStyle = 'rgba(72, 180, 170, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = bpX + 28; gx < bpX + bpW; gx += 32) {
    ctx.beginPath(); ctx.moveTo(gx, bodyY); ctx.lineTo(gx, bodyY + bodyH); ctx.stroke();
  }
  for (let gy = bodyY + 28; gy < bodyY + bodyH; gy += 32) {
    ctx.beginPath(); ctx.moveTo(bpX, gy); ctx.lineTo(bpX + bpW, gy); ctx.stroke();
  }
  // 중심축선
  const cxMid = bpX + bpW * 0.5;
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.22)';
  ctx.setLineDash([5, 5]);
  ctx.beginPath(); ctx.moveTo(cxMid, bodyY + 18); ctx.lineTo(cxMid, bodyY + bodyH - 26); ctx.stroke();
  ctx.setLineDash([]);
  txt(ctx, '◄ LEFT WING · 좌익', bpX + 16, bodyY + 18, 'rgba(140, 220, 200, 0.6)', 'left', 10.5);
  txt(ctx, 'CENTERLINE', cxMid, bodyY + 18, 'rgba(125, 255, 138, 0.65)', 'center', 10.5);
  txt(ctx, '우익 · RIGHT WING ►', bpX + bpW - 16, bodyY + 18, 'rgba(140, 220, 200, 0.6)', 'right', 10.5);

  // 기체 탑뷰 실루엣 드로잉 (기종 특성에 맞춘 깔끔한 CAD 벡터 윤곽)
  const scX = bpW * 0.42, scY = bodyH * 0.36;
  const acCy = bodyY + bodyH * 0.47;
  const isBomber = (ac.key === 'b1b' || ac.key === 'b2a' || ac.key === 'tu22' || ac.key === 'tu160m2' || ac.key === 'bm335' || ac.key === 'h6k' || ac.key === 'h20' || ac.key === 'pakda');
  const isDelta = (ac.key === 'rafale' || ac.key === 'rafale_f5' || ac.key === 'ef2000' || ac.key === 'j20' || ac.key === 'adfx02' || ac.key === 'x40' || ac.key === 'f47' || ac.key === 'faxx' || ac.key === 'j50' || ac.key === 'j36' || ac.key === 'pakdp' || ac.key === 'pakda' || ac.key === 'gcap' || ac.key === 'fcas' || ac.key === 'kfxx' || ac.key === 'f3_jp' || ac.key === 'h20' || ac.key === 'j35j' || ac.key === 'ja37' || ac.key === 'gripen_c' || ac.key === 'gripen_e');
  const isStealth = !!(ac.stealthLock > 0);
  ctx.fillStyle = isStealth ? 'rgba(32, 86, 110, 0.26)' : 'rgba(42, 92, 74, 0.24)';
  ctx.strokeStyle = isStealth ? 'rgba(92, 214, 255, 0.58)' : 'rgba(125, 255, 138, 0.52)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (isBomber) {
    ctx.moveTo(cxMid, acCy - scY * 0.95);
    ctx.lineTo(cxMid + scX * 0.14, acCy - scY * 0.35);
    ctx.lineTo(cxMid + scX * 0.96, acCy + scY * 0.12);
    ctx.lineTo(cxMid + scX * 0.92, acCy + scY * 0.28);
    ctx.lineTo(cxMid + scX * 0.16, acCy + scY * 0.20);
    ctx.lineTo(cxMid + scX * 0.14, acCy + scY * 0.72);
    ctx.lineTo(cxMid + scX * 0.42, acCy + scY * 0.90);
    ctx.lineTo(cxMid, acCy + scY * 0.80);
    ctx.lineTo(cxMid - scX * 0.42, acCy + scY * 0.90);
    ctx.lineTo(cxMid - scX * 0.14, acCy + scY * 0.72);
    ctx.lineTo(cxMid - scX * 0.16, acCy + scY * 0.20);
    ctx.lineTo(cxMid - scX * 0.92, acCy + scY * 0.28);
    ctx.lineTo(cxMid - scX * 0.96, acCy + scY * 0.12);
    ctx.lineTo(cxMid - scX * 0.14, acCy - scY * 0.35);
  } else if (isDelta) {
    ctx.moveTo(cxMid, acCy - scY * 0.92);
    ctx.lineTo(cxMid + scX * 0.13, acCy - scY * 0.42);
    ctx.lineTo(cxMid + scX * 0.30, acCy - scY * 0.30);
    ctx.lineTo(cxMid + scX * 0.15, acCy - scY * 0.18);
    ctx.lineTo(cxMid + scX * 0.94, acCy + scY * 0.56);
    ctx.lineTo(cxMid + scX * 0.86, acCy + scY * 0.68);
    ctx.lineTo(cxMid + scX * 0.18, acCy + scY * 0.64);
    ctx.lineTo(cxMid + scX * 0.14, acCy + scY * 0.84);
    ctx.lineTo(cxMid - scX * 0.14, acCy + scY * 0.84);
    ctx.lineTo(cxMid - scX * 0.18, acCy + scY * 0.64);
    ctx.lineTo(cxMid - scX * 0.86, acCy + scY * 0.68);
    ctx.lineTo(cxMid - scX * 0.94, acCy + scY * 0.56);
    ctx.lineTo(cxMid - scX * 0.15, acCy - scY * 0.18);
    ctx.lineTo(cxMid - scX * 0.30, acCy - scY * 0.30);
    ctx.lineTo(cxMid - scX * 0.13, acCy - scY * 0.42);
  } else {
    ctx.moveTo(cxMid, acCy - scY * 0.94);
    ctx.lineTo(cxMid + scX * 0.14, acCy - scY * 0.34);
    ctx.lineTo(cxMid + scX * 0.94, acCy + scY * 0.22);
    ctx.lineTo(cxMid + scX * 0.94, acCy + scY * 0.40);
    ctx.lineTo(cxMid + scX * 0.22, acCy + scY * 0.38);
    ctx.lineTo(cxMid + scX * 0.20, acCy + scY * 0.58);
    ctx.lineTo(cxMid + scX * 0.46, acCy + scY * 0.78);
    ctx.lineTo(cxMid + scX * 0.18, acCy + scY * 0.86);
    ctx.lineTo(cxMid - scX * 0.18, acCy + scY * 0.86);
    ctx.lineTo(cxMid - scX * 0.46, acCy + scY * 0.78);
    ctx.lineTo(cxMid - scX * 0.20, acCy + scY * 0.58);
    ctx.lineTo(cxMid - scX * 0.22, acCy + scY * 0.38);
    ctx.lineTo(cxMid - scX * 0.94, acCy + scY * 0.40);
    ctx.lineTo(cxMid - scX * 0.94, acCy + scY * 0.22);
    ctx.lineTo(cxMid - scX * 0.14, acCy - scY * 0.34);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2D 비충돌 스테이션 노드 좌표 계산
  const layout = computePylonCardLayout(stations, bpX, bodyY, bpW, bodyH);
  const nodeW = layout.nodeW;
  const nodeH = layout.nodeH;
  const stCoords = layout.coords;

  // 내부무장창 영역 시각 구분선 (비충돌 배치된 내부창 카드들을 깔끔하게 감쌈)
  if (schema.hasInternalBay) {
    let minIx = Infinity, maxIx = -Infinity, minIy = Infinity, maxIy = -Infinity;
    for (let i = 0; i < stations.length; i++) {
      if (stations[i].zone !== 'internal') continue;
      minIx = Math.min(minIx, stCoords[i].sx - nodeW / 2);
      maxIx = Math.max(maxIx, stCoords[i].sx + nodeW / 2);
      minIy = Math.min(minIy, stCoords[i].sy - nodeH / 2);
      maxIy = Math.max(maxIy, stCoords[i].sy + nodeH / 2);
    }
    if (Number.isFinite(minIx)) {
      const bayX = Math.max(bpX + 6, minIx - 8);
      const bayY = Math.max(bodyY + 26, minIy - 14);
      const bayW = Math.min(bpX + bpW - 6 - bayX, (maxIx - minIx) + 16);
      const bayH = Math.min(bodyY + bodyH - 22 - bayY, (maxIy - minIy) + 22);
      ctx.fillStyle = 'rgba(12, 52, 68, 0.22)';
      ctx.fillRect(bayX, bayY, bayW, bayH);
      ctx.strokeStyle = 'rgba(92, 224, 255, 0.58)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(bayX, bayY, bayW, bayH);
      ctx.setLineDash([]);
      txt(ctx, 'INTERNAL WEAPONS BAY · 내부무장창 · RCS 0', bayX + bayW / 2, bayY - 4, '#5cf', 'center', 9.5);
    }
  }

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const { sx, sy } = stCoords[i];
    const optIdx = typeof resolvePylonOptIdx === 'function'
      ? resolvePylonOptIdx(st, modal.selections ? modal.selections[st.id] : undefined)
      : clamp((modal.selections && typeof modal.selections[st.id] === 'number') ? modal.selections[st.id] : (st.defaultIdx || 0), 0, st.options.length - 1);
    const opt = st.options[optIdx] || st.options[0];
    const meta = typeof getPylonOptMeta === 'function' ? getPylonOptMeta(ac, opt.wpnId, opt.qty) : { name: opt.wpnId, shortName: opt.wpnId, cat: 'empty' };
    const isSel = i === curStIdx;
    const isEmpty = !opt || opt.wpnId === 'empty' || opt.qty <= 0;

    // 앵커선 연결 + 실제 기체 장착점 도트
    const attachX = cxMid + (st.arm || 0) * scX * 0.85;
    const attachY = acCy + (st.zone === 'internal' ? 0 : scY * 0.22);
    ctx.strokeStyle = isSel ? 'rgba(255, 238, 85, 0.78)' : (st.zone === 'internal' ? 'rgba(92, 214, 255, 0.26)' : 'rgba(125, 255, 138, 0.22)');
    ctx.lineWidth = isSel ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(attachX, attachY);
    ctx.stroke();
    ctx.fillStyle = isSel ? '#ff5' : (st.zone === 'internal' ? 'rgba(92, 214, 255, 0.65)' : 'rgba(125, 255, 138, 0.55)');
    ctx.beginPath(); ctx.arc(attachX, attachY, isSel ? 3 : 2, 0, Math.PI * 2); ctx.fill();

    const nx = Math.round(sx - nodeW / 2);
    const ny = Math.round(sy - nodeH / 2);
    let fill = isEmpty ? 'rgba(14, 22, 28, 0.90)' : (st.zone === 'internal' ? 'rgba(16, 62, 78, 0.95)' : (st.requiredChoice ? 'rgba(72, 54, 16, 0.94)' : 'rgba(22, 58, 42, 0.93)'));
    let stroke = isSel ? '#ff5' : st.locked ? '#ff6060' : st.requiredChoice ? '#ffd24a' : (st.zone === 'internal' ? '#5cf' : (!isEmpty ? '#7dff8a' : 'rgba(110, 145, 155, 0.45)'));
    if (isSel) fill = 'rgba(42, 76, 52, 0.97)';

    drawChamferBox(ctx, nx, ny, nodeW, nodeH, fill, stroke, 5, isSel ? 2.4 : 1.3);

    // 스테이션 ID + 뱃지
    const tag = st.locked ? '🔒' : st.requiredChoice ? '★필수' : (st.wet ? '⛽' : (st.zone === 'internal' ? 'INT' : 'EXT'));
    txtFit(ctx, st.id, nx + 5, ny + 12, nodeW - 28, isSel ? '#ff5' : '#9bc', 'left', 9, 7);
    txtFit(ctx, tag, nx + nodeW - 4, ny + 12, 26, st.locked ? '#ff7777' : st.requiredChoice ? '#ffd24a' : st.wet ? '#6cf' : (st.zone === 'internal' ? '#5cf' : '#7a9'), 'right', 8.5, 6.8);

    // 장착 무장 약칭 (meta.shortName에 이미 수량 포함)
    const wShort = isEmpty
      ? '— 비어있음 —'
      : (meta.cat === 'droptank' ? '⛽ 드롭탱크' : (meta.shortName || meta.name || opt.wpnId));
    txtFit(ctx, wShort, nx + nodeW / 2, ny + nodeH - 7, nodeW - 8, isEmpty ? '#678' : '#fff', 'center', 9.5, 7);

    sel.hits.push({ x: nx, y: ny, w: nodeW, h: nodeH, act: 'pylonSelectStation', stationIdx: i });
  }

  // 하단 범례
  txtFit(ctx, '[시안 INT] 내부무장창 · RCS·항력 0   [녹색 EXT] 외부 파일런   [⛽] 습식 파일런 · 드롭탱크   [★필수] 택1 특수무장   [←/→] 스테이션   [↑/↓] 무장 선택', bpX + bpW / 2, bodyY + bodyH - 10, bpW - 16, '#8ab', 'center', 10, 7.5);
  ctx.restore();

  // 3) 본문 우측: 선택된 파일런 상세 인스펙터
  drawChamferBox(ctx, inspX, bodyY, inspW, bodyH, 'rgba(10, 20, 26, 0.96)', 'rgba(125, 255, 138, 0.35)', 8, 1.4);
  if (curSt) {
    let iy = bodyY + 14;
    const ix = inspX + 14, iw = inspW - 28;
    const zoneLabel = curSt.zone === 'internal' ? '내부무장창 · ZERO DRAG · STEALTH' : curSt.zone === 'special' ? '특수 무장 하드포인트' : '외부 파일런 · EXTERNAL';
    const sideLabel = curSt.arm < -0.05 ? `좌측 · ARM ${curSt.arm.toFixed(2)}` : curSt.arm > 0.05 ? `우측 · ARM +${curSt.arm.toFixed(2)}` : '동체 중앙 · CENTER';
    txtFit(ctx, `[${curSt.id}] ${curSt.label || curSt.name}`, ix, iy + 12, iw, '#ff5', 'left', 14.5, 10); iy += 20;
    txtFit(ctx, `${zoneLabel}  ·  ${sideLabel}`, ix, iy + 10, iw, curSt.zone === 'internal' ? '#5cf' : '#9bc', 'left', 11, 8.5); iy += 17;

    // 기체 실시간 탄종 상한 요약 스트립
    const capParts = [];
    if (capLimits.maxArh > 0) capParts.push(`ARH ${capUsage.arh}/${capLimits.maxArh}`);
    if (capLimits.maxIr > 0) capParts.push(`IR ${capUsage.ir}/${capLimits.maxIr}`);
    if (capLimits.maxAamTotal > 0) capParts.push(`AAM ${capUsage.aamTotal}/${capLimits.maxAamTotal}`);
    if (capUsage.cruise > 0 || capLimits.maxCruise > 0) capParts.push(`순항 ${capUsage.cruise}/${capLimits.maxCruise}`);
    if (capUsage.ashm > 0 || capLimits.maxAshm > 0) capParts.push(`대함 ${capUsage.ashm}/${capLimits.maxAshm}`);
    const capStripCol = !capVal.ok ? '#ff7777' : (capUsage.arh >= capLimits.maxArh && capLimits.maxArh > 0 ? '#ffd24a' : '#8fd3ff');
    txtFit(ctx, `기체 상한 · ${capParts.join(' · ')}`, ix, iy + 10, iw, capStripCol, 'left', 10.5, 8); iy += 16;

    if (curSt.wet) {
      txtFit(ctx, '⛽ 습식 WET 파일런: 외부 보조 연료탱크 +2,000 lb 장착 가능', ix, iy + 10, iw, '#6cf', 'left', 10.5, 8); iy += 15;
    }
    if (curSt.locked) {
      txtFit(ctx, '🔒 고정 무장 스테이션 — 임무/기체 규정상 변경 불가', ix, iy + 10, iw, '#ff7777', 'left', 11, 8.5); iy += 17;
    } else if (curSt.requiredChoice) {
      txtFit(ctx, '★ 택 1 필수 스테이션 — 특수 무장 중 하나를 반드시 선택해야 합니다', ix, iy + 10, iw, '#ffd24a', 'left', 11, 8.5); iy += 17;
    }
    if (schema.mutexRules && schema.mutexRules.length) {
      txtFit(ctx, '⚡ 상호 배타 규칙: PLSL Weapon UAV와 QAAM은 동시 탑재 불가', ix, iy + 10, iw, '#ffaa55', 'left', 10.5, 8); iy += 15;
    }
    if (modal.capNotice) {
      txtFit(ctx, `⛔ ${modal.capNotice}`, ix, iy + 10, iw, '#ff7b7b', 'left', 10.5, 8); iy += 16;
    } else if (modal.mutexNotice) {
      txtFit(ctx, `⚠ ${modal.mutexNotice}`, ix, iy + 10, iw, '#ff9955', 'left', 10.5, 8); iy += 16;
    }

    ctx.strokeStyle = 'rgba(125, 255, 138, 0.22)';
    ctx.beginPath(); ctx.moveTo(ix, iy + 4); ctx.lineTo(ix + iw, iy + 4); ctx.stroke();
    iy += 12;

    const curOptIdx = typeof resolvePylonOptIdx === 'function'
      ? resolvePylonOptIdx(curSt, modal.selections ? modal.selections[curSt.id] : undefined)
      : clamp((modal.selections && typeof modal.selections[curSt.id] === 'number') ? modal.selections[curSt.id] : (curSt.defaultIdx || 0), 0, curSt.options.length - 1);
    const opts = curSt.options || [];
    const availH = (bodyY + bodyH - 12) - iy;
    const rowGap = 5;
    const rowH = Math.max(23, Math.min(36, Math.floor((availH - Math.max(0, opts.length - 1) * rowGap) / Math.max(1, opts.length))));

    for (let j = 0; j < opts.length; j++) {
      const o = opts[j];
      const meta = typeof getPylonOptMeta === 'function' ? getPylonOptMeta(ac, o.wpnId, o.qty) : { name: o.wpnId, totalLb: 0, cat: 'empty', rcsPen: 0 };
      const picked = j === curOptIdx;
      const isEmptyOpt = o.wpnId === 'empty' || o.qty <= 0;

      // 이 옵션을 선택했을 때의 가상 상한 초과 여부 실시간 판별
      let blockedReason = null;
      if (!picked && !curSt.locked && !isEmptyOpt && typeof validatePylonSelection === 'function') {
        const candSel = Object.assign({}, modal.selections || {}, { [curSt.id]: o.key });
        const mxCand = typeof enforcePylonMutualExclusion === 'function'
          ? enforcePylonMutualExclusion(ac, candSel, curSt.id, effMs).selections
          : candSel;
        const optVal = validatePylonSelection(ac, mxCand, effMs, schema);
        if (!optVal.ok && optVal.violations.length) {
          blockedReason = optVal.violations[0];
        }
      }

      const oFill = picked
        ? 'rgba(34, 88, 62, 0.94)'
        : (blockedReason ? 'rgba(46, 16, 20, 0.72)' : 'rgba(16, 28, 34, 0.85)');
      const oStroke = picked
        ? '#7dff8a'
        : (blockedReason ? 'rgba(248, 113, 113, 0.55)' : 'rgba(90, 135, 145, 0.38)');
      if (iy + rowH > bodyY + bodyH - 6) break;

      drawChamferBox(ctx, ix, iy, iw, rowH, oFill, oStroke, 5, picked ? 2.0 : 1.1);
      const lbl = isEmptyOpt
        ? '— 비어있음 · 장착 해제 및 경량화 —'
        : (meta.name || o.wpnId);
      const prefix = picked ? '●' : (blockedReason ? '✕' : '○');
      txtFit(ctx, `${prefix} ${lbl}`, ix + 10, iy + Math.round(rowH * 0.62), iw - 122, picked ? '#fff' : (blockedReason ? '#c99' : (isEmptyOpt ? '#89a' : '#cde')), 'left', rowH < 28 ? 11 : 12, 8.5);

      // 우측 중량/RCS/상한초과 태그
      const wtStr = isEmptyOpt ? '0 lb' : `${Math.round(meta.totalLb).toLocaleString()} lb`;
      const warnRcs = !isEmptyOpt && ac.stealthLock > 0 && curSt.zone === 'external';
      const rightTag = blockedReason
        ? `⛔ ${blockedReason.shortTag}`
        : (warnRcs ? `+RCS · ${wtStr}` : (meta.cat === 'droptank' ? `⛽+2k · ${wtStr}` : wtStr));
      const rightCol = blockedReason ? '#ff7b7b' : (warnRcs ? '#ffaa55' : (meta.cat === 'droptank' ? '#6cf' : '#9bc'));
      txtFit(ctx, rightTag, ix + iw - 10, iy + Math.round(rowH * 0.62), 112, rightCol, 'right', rowH < 28 ? 9.5 : 10.5, 7.5);

      if (!curSt.locked) {
        sel.hits.push({ x: ix, y: iy, w: iw, h: rowH, act: 'pylonPickOpt', optIdx: j });
      }
      iy += rowH + rowGap;
    }
  }

  // 4) 하단 실시간 텔레메트리 스트립 (중량 상한 바 · 좌우 균형 게이지 · 기동성 · 기총 탄띠)
  const footY = my + mh - footH - 8;
  drawChamferBox(ctx, mx + 14, footY, mw - 28, footH, 'rgba(12, 24, 30, 0.96)', 'rgba(92, 204, 255, 0.42)', 8, 1.4);

  const fx = mx + 28, fw = mw - 56;
  const colW = Math.floor(fw / 4);

  // [Col 1] 총 무장 중량 / 기체 최대 허용 중량 게이지 & 외부 연료
  const curLb = Math.round(capUsage.totalLb || pm.totalLb || 0);
  const maxLb = Math.max(1000, capLimits.maxPayloadLb || 16000);
  const lbRatio = clamp(curLb / maxLb, 0, 1);
  const lbCol = curLb > maxLb ? '#ff6b6b' : (lbRatio >= 0.85 ? '#f59e0b' : '#38bdf8');
  txtFit(ctx, `PAYLOAD / MAX CAP · ⛽ +${Math.round(pm.extFuelMax || 0).toLocaleString()} lb`, fx, footY + 16, colW - 14, '#8ab', 'left', 9.5, 7.5);
  txtFit(ctx, `${curLb.toLocaleString()} / ${maxLb.toLocaleString()} lb (${Math.round(lbRatio * 100)}%)`, fx, footY + 34, colW - 14, lbCol, 'left', 12, 8.5);
  const pBarW = colW - 18, pBarY = footY + 41, pBarH = 8;
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(fx, pBarY, pBarW, pBarH);
  ctx.fillStyle = lbCol; ctx.fillRect(fx, pBarY, Math.round(pBarW * lbRatio), pBarH);
  ctx.strokeStyle = 'rgba(140, 210, 235, 0.35)'; ctx.strokeRect(fx, pBarY, pBarW, pBarH);

  // [Col 2] L/R 비대칭 균형 게이지
  const gX = fx + colW, gW = colW - 18;
  const mom = pm.netMomentLb || 0;
  const momNorm = clamp(mom / Math.max(3000, ac.emptyLb * 0.16), -1, 1);
  const balCol = Math.abs(mom) < 80 ? '#7dff8a' : (Math.abs(momNorm) > 0.45 ? '#ff7755' : '#ffd24a');
  const balTxt = Math.abs(mom) < 80 ? '✓ 좌우 균형' : (mom < 0 ? `⚠ 좌측 편향 ${Math.round(mom)} lb·arm` : `⚠ 우측 편향 +${Math.round(mom)} lb·arm`);
  txtFit(ctx, `L/R BALANCE: ${balTxt}`, gX, footY + 18, gW, balCol, 'left', 10, 8);
  const barY = footY + 28, barH = 12;
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(gX, barY, gW, barH);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.strokeRect(gX, barY, gW, barH);
  const midX = gX + gW / 2;
  ctx.strokeStyle = '#7dff8a'; ctx.beginPath(); ctx.moveTo(midX, barY - 2); ctx.lineTo(midX, barY + barH + 2); ctx.stroke();
  const indX = midX + momNorm * (gW * 0.46);
  ctx.fillStyle = balCol; ctx.fillRect(Math.min(midX, indX), barY + 2, Math.max(4, Math.abs(indX - midX)), barH - 4);
  ctx.beginPath(); ctx.arc(indX, barY + barH / 2, 5, 0, Math.PI * 2); ctx.fill();

  // [Col 3] 기동성 & 스텔스 피탐
  const c3X = fx + colW * 2;
  txtFit(ctx, 'AGILITY · ROLL / PITCH · STEALTH', c3X, footY + 18, colW - 12, '#8ab', 'left', 10, 8);
  const agTxt = `롤 ${(ag.roll * 100).toFixed(0)}% · 피치 ${(ag.pitch * 100).toFixed(0)}%${ac.stealthLock > 0 ? ` · RCS ${(pm.dynStealthLock / 1000).toFixed(1)}km` : ''}`;
  txtFit(ctx, agTxt, c3X, footY + 38, colW - 12, ag.roll < 0.78 ? '#ff9955' : '#7dff8a', 'left', 12.5, 8.5);

  // [Col 4] 탑재 무장 요약 + 기총 3종 탄띠 빠른 전환
  const c4X = fx + colW * 3;
  const modBeltSpec = (typeof getGunBeltSpec === 'function') ? getGunBeltSpec(ac, null, !!(liveL && liveL.gunPod)) : null;
  if (modBeltSpec) {
    txtFit(ctx, 'GUN BELT (기총 탄띠)', c4X, footY + 16, colW - 4, '#8ab', 'left', 9.5, 8);
    const mKeys = ['AIR', 'UNI', 'GND'];
    const mGap = 4, mBtnW = Math.min(72, (colW - 12 - mGap * 2) / 3);
    mKeys.forEach((bk, bi) => {
      const bm = (typeof GUN_BELT_LABELS !== 'undefined' && GUN_BELT_LABELS[bk]) || { name: bk, color: '#fff' };
      const isSel = modBeltSpec.beltKey === bk;
      const bxx = c4X + bi * (mBtnW + mGap);
      drawChamferBox(ctx, bxx, footY + 21, mBtnW, 18, isSel ? 'rgba(32, 74, 82, 0.96)' : 'rgba(20, 30, 36, 0.85)', isSel ? bm.color : '#467', 3, isSel ? 1.5 : 1.0);
      txtFit(ctx, `${bm.name.replace(' 탄띠', '')}`, bxx + mBtnW / 2, footY + 34, mBtnW - 4, isSel ? bm.color : '#9bc', 'center', 9.5, 7.5);
      sel.hits.push({ x: bxx, y: footY + 21, w: mBtnW, h: 18, act: 'selectGunBelt', beltKey: bk, acKey: ac.key });
    });
    txtFit(ctx, modBeltSpec.summary || '', c4X, footY + 51, colW - 4, '#ffd88a', 'left', 9.5, 7.5);
  } else {
    txtFit(ctx, 'COMPILED LOADOUT SUMMARY', c4X, footY + 18, colW - 4, '#8ab', 'left', 10, 8);
    const sumStr = typeof customPylonSummary === 'function' ? customPylonSummary(ac, liveL) : '';
    txtFit(ctx, sumStr, c4X, footY + 38, colW - 4, '#dff', 'left', 11.5, 8);
  }

  // 하단 전체 한 줄 요약
  txtFit(ctx, `선택 적용 시 '${ac.name}' 기체의 현재 임무 커스텀 파일런으로 영구 저장됩니다 · 프리셋 SET 1~N은 언제든 격납고에서 다시 선택할 수 있습니다`, mx + mw / 2, footY + footH - 7, mw - 40, '#89a', 'center', 10, 8);

  ctx.restore();
}

function getLoadoutWeaponsForInspect(ac, L) {
  const items = [];
  const gunCnt = L.gunPod ? GAU22_POD.gun : ac.gun;
  if (gunCnt > 0 || ac.key === 'f35c' || ac.key === 'f35b') {
    const gName = ac.gunName || 'M61';
    const gDisp = gName.replace(/\(.*?\)/g, '').trim();
    const gLabel = (ac.key === 'f35c' || ac.key === 'f35b')
      ? (L.gunPod ? `${gDisp} 건포드 x${gunCnt}발` : `${gDisp} 건포드 미장착`)
      : ac.isLaserGun
        ? `${gDisp} (탄약 무제한 · 열 관리)`
      : ac.isPlslGun
        ? `${gDisp} x${gunCnt}발`
        : `${gDisp} 기관포 x${gunCnt}발`;
    items.push({ key: gName, label: gLabel, slot: ac.isPlslGun ? 'SLOT 4 [PLSL]' : (ac.isLaserGun ? 'SLOT 4 [LASER]' : (ac.isRailGun ? 'SLOT 4 [RAIL]' : 'SLOT 4 [GUN]')) });
  }
  if (L.aim9 > 0) {
    const k9 = L.aim9Type ? (L.aim9Type === 'mica_ir' && micaIrNgUnlocked() ? 'mica_ir_ng' : L.aim9Type) : ((ac.ammoNames && ac.ammoNames.aim9) || 'aim9');
    const disp9 = WPN[k9] ? WPN[k9].name : k9;
    items.push({ key: k9, label: `${disp9} x${L.aim9}`, slot: 'SLOT 1 [IR AAM]' });
  }
  if (L.aim120 > 0) {
    const k120 = (typeof resolveSlot2Key === 'function' && resolveSlot2Key(ac, L)) || (L.aim120Type ? (L.aim120Type === 'mica_em' && micaEmNgUnlocked() ? 'mica_em_ng' : L.aim120Type) : ((ac.ammoNames && ac.ammoNames.aim120) || (aim120dUnlocked() ? 'aim120d' : 'aim120')));
    const disp120 = WPN[k120] ? WPN[k120].name : k120;
    items.push({ key: k120, label: `${disp120} x${L.aim120}`, slot: 'SLOT 2 [ARH AAM]' });
  }
  if (L.aim7 > 0) {
    const k7 = L.aim7Type ? L.aim7Type : (aim7pUnlocked() ? 'aim7p' : 'aim7');
    const disp7 = WPN[k7] ? WPN[k7].name : k7;
    items.push({ key: k7, label: `${disp7} x${L.aim7}`, slot: 'SLOT 3 [BVR AAM]' });
  }
  if (L.torpedo > 0) {
    items.push({ key: 'Mk.54 경어뢰', label: `${torpedoName(ac)} x${L.torpedo}`, slot: 'SLOT 5 [TORPEDO]' });
  }
  if (L.asroc > 0) {
    items.push({ key: 'VL-ASROC 유도장비', label: `AN/ASQ-233 VL-ASROC x${L.asroc}`, slot: 'SLOT 6 [VL-ASROC]' });
  }
  if (L.bombs > 0 && L.bomb) {
    const bSlot = L.bomb === 'cbu105' ? 'SLOT 5 [WCMD SFW]'
      : L.bomb === 'pbk500u' ? 'SLOT 5 [GLIDE SFW]'
      : (L.bomb === 'cbu87' || L.bomb === 'rbk500' || L.bomb === 'bl755') ? 'SLOT 5 [CLUSTER]'
      : 'SLOT 5 [BOMB]';
    items.push({ key: L.bomb, label: `${BOMB[L.bomb].name} x${L.bombs}`, slot: bSlot });
  }
  if (L.sdb > 0) {
    items.push({ key: 'GBU-39', label: `${SDB.name} x${L.sdb}`, slot: 'SLOT 5 [SDB GLIDE]' });
  }
  if (L.ac130) {
    items.unshift(
      { key: '105mm M102', label: `105mm M102 곡사포 x${L.c105 || 50}`, slot: 'SLOT 2 [105MM HOWITZER]' },
      { key: '40mm L/60', label: `40mm L/60 보포스 x${L.c40 || 1200}`, slot: 'SLOT 3 [40MM BOFORS]' }
    );
    const gIt = items.find((it) => it.key === '20mm M61 HE');
    if (gIt) gIt.slot = 'SLOT 5 [20MM M61 HE]';
  }
  if (L.gbu27 > 0) {
    items.push({ key: 'GBU-27', label: `${(typeof GBU27 !== 'undefined' ? GBU27.name : 'GBU-27 Paveway III')} x${L.gbu27}`, slot: 'SLOT 5 [LGB BUNKER]' });
  }
  if (L.gbu31 > 0) {
    items.push({ key: 'GBU-31', label: `${GBU31.name} x${L.gbu31}`, slot: 'SLOT 5 [JDAM]' });
  }
  if (L.gbu32 > 0) {
    items.push({ key: 'GBU-32', label: `${GBU32.name} x${L.gbu32}`, slot: 'SLOT 5 [1000LB JDAM]' });
  }
  if (L.aasm > 0) {
    items.push({ key: 'AASM', label: `AASM Hammer x${L.aasm}`, slot: 'SLOT 5 [AASM]' });
  }
  if (L.umpk500 > 0) {
    items.push({ key: 'UMPK-500', label: `UMPK-500 x${L.umpk500}`, slot: 'SLOT 5 [UMPK GLIDE]' });
  }
  if (L.umpk1500 > 0) {
    items.push({ key: 'UMPK-1500', label: `UMPK-1500 x${L.umpk1500}`, slot: 'SLOT 5 [HEAVY GLIDE]' });
  }
  if (L.ls6 > 0) {
    items.push({ key: 'LS-6/250', label: `LS-6/250 x${L.ls6}`, slot: 'SLOT 5 [GLIDE BOMB]' });
  }
  if (L.kggb > 0) {
    items.push({ key: 'KGGB', label: `KGGB x${L.kggb}`, slot: 'SLOT 5 [GLIDE BOMB]' });
  }
  if (L.rockets > 0) {
    const rk = L.rocketKind === 'zuni' ? 'LAU-10 Zuni'
      : L.rocketKind === 's24b' ? 'S-24B'
      : L.rocketKind === 'sneb68' ? 'SNEB 68mm'
      : L.rocketKind === 'type90' ? 'Type 90-1'
      : String(L.rocketKind || '').startsWith('s8') ? 'S-8KOM' : 'Hydra-70';
    items.push({ key: rk, label: `${rk} x${L.rockets}`, slot: 'SLOT 5 [ROCKET POD]' });
  }
  if (L.vikhr > 0) {
    items.push({ key: '9K121 Vikhr-1', label: `9K121 Vikhr-1 x${L.vikhr}`, slot: 'SLOT 6 [SOLT-25 LASE]' });
  }
  if (L.scalp > 0) {
    items.push({ key: 'SCALP-EG', label: `${typeof SCALP !== 'undefined' ? SCALP.name : 'SCALP-EG'} x${L.scalp}`, slot: 'SLOT 7 [ALCM]' });
  }
  if (L.cheonryong > 0) {
    items.push({ key: '천룡 ALCM', label: `${typeof CHEONRYONG !== 'undefined' ? CHEONRYONG.name : '천룡 ALCM'} x${L.cheonryong}`, slot: 'SLOT 7 [LO ALCM]' });
  }
  if (L.jassm > 0) {
    items.push({ key: 'AGM-158B JASSM-ER', label: `AGM-158B JASSM-ER x${L.jassm}`, slot: 'SLOT 7 [LO ALCM]' });
  }
  if (L.lrasm > 0) {
    items.push({ key: 'AGM-158C LRASM', label: `AGM-158C LRASM x${L.lrasm}`, slot: 'SLOT 7 [LO ASHM]' });
  }
  if (L.agm > 0) {
    const kAgm = L.agmKind === 'kab500' ? 'kab500'
      : L.agmKind === 'agm12' ? 'agm12'
      : L.agmKind === 'kh23' ? 'kh23'
      : L.agmKind === 'as30' ? 'as30'
      : L.agmKind === 'walleye' ? 'walleye'
      : 'AGM-65';
    const dispAgm = L.agmKind === 'kab500' ? KAB.name
      : (L.agmKind === 'agm12' && typeof AGM12 !== 'undefined') ? AGM12.name
      : (L.agmKind === 'kh23' && typeof KH23 !== 'undefined') ? KH23.name
      : (L.agmKind === 'as30' && typeof AS30 !== 'undefined') ? AS30.name
      : (L.agmKind === 'walleye' && typeof WALLEYE !== 'undefined') ? WALLEYE.name
      : AGM.name;
    items.push({ key: kAgm, label: `${dispAgm} x${L.agm}`, slot: L.agmKind === 'walleye' ? 'SLOT 6 [TV GLIDE]' : 'SLOT 6 [PGM]' });
  }
  if (L.kh29 > 0) items.push({ key: 'Kh-29TE', label: `${KH29.name} x${L.kh29}`, slot: 'SLOT 6 [ASM]' });
  if (L.kh31p > 0) {
    const kArm = L.armKind === 'agm45' ? 'agm45' : L.armKind === 'kh25mp' ? 'kh25mp' : L.armKind === 'martel' ? 'martel' : 'Kh-31P';
    const dispArm = (L.armKind === 'agm45' && typeof AGM45 !== 'undefined') ? AGM45.name
      : (L.armKind === 'kh25mp' && typeof KH25MP !== 'undefined') ? KH25MP.name
      : (L.armKind === 'martel' && typeof AS37_MARTEL !== 'undefined') ? AS37_MARTEL.name
      : KH31P.name;
    items.push({ key: kArm, label: `${dispArm} x${L.kh31p}`, slot: 'SLOT 6 [ARM]' });
  }
  if (L.aargm > 0) items.push({ key: 'AGM-88G', label: `${AARGM.name} x${L.aargm}`, slot: 'SLOT 6 [AARGM-ER]' });
  if (L.hasTls || ac.hasTls) items.push({ key: 'ZOI-TLS 레이저', label: 'ZOI-TLS', slot: 'SLOT 0 [TLS]' });
  if (L.mpbm > 0) items.push({ key: 'MPBM (Hypersthene)', label: `MPBM x${L.mpbm}`, slot: 'SLOT 6 [MPBM]' });
  if (L.hasIepws) items.push({ key: 'IEPWS (ECM+DIRCM)', label: 'IEPWS', slot: 'MODULE [X키]' });
  if (L.admm > 0) items.push({ key: 'ADMM', label: `ADMM x${L.admm}`, slot: 'SLOT 6 [ADMM]' });
  if (L.bmlu > 0) items.push({ key: 'BML-U', label: `BML-U x${L.bmlu}`, slot: 'SLOT 6 [BML-U]' });
  if (L.uav45 > 0) {
    if (L.uavType === 'raven_plsl') items.push({ key: 'Weapon UAV', label: `PLSL Weapon UAV x${L.uav45}`, slot: 'SLOT 7 [PLSL UAV]' });
    else if (L.uavType === 'x40tls') items.push({ key: 'X-40 TLS UAV', label: `X-40 TLS UAV x${L.uav45}`, slot: 'SLOT 7 [TLS UAV]' });
    else items.push({ key: 'UAV-45', label: `UAV-45 말레볼제 x${L.uav45}`, slot: 'SLOT 7 [UAV]' });
  }
  if (L.kh59 > 0) items.push({ key: 'Kh-59ME', label: `${KH59.name} x${L.kh59}`, slot: 'SLOT 7 [CRUISE]' });
  if (L.kh69 > 0) items.push({ key: 'Kh-69', label: `${KH69.name} x${L.kh69}`, slot: 'SLOT 7 [ALCM]' });
  if (L.kh47 > 0) items.push({ key: 'Kh-47M2', label: `${KH47.name} x${L.kh47}`, slot: 'SLOT 8 [ALBM]' });
  if (L.ashm > 0) {
    const kAshm = ashmName(ac);
    items.push({ key: kAshm, label: `${kAshm} x${L.ashm}`, slot: 'SLOT 9 [ASHM]' });
  }
  if (ac.dircm) {
    const dSp = ac.dircmSpec || DIRCM;
    const dKey = (dSp && dSp.name && dSp.name.includes('Vitebsk')) ? 'Vitebsk-25' : 'DIRCM';
    items.push({ key: dKey, label: `${dSp.name || '101KS-O DIRCM'} x${dSp.charges}회`, slot: 'AUTO [DIRCM]' });
  }
  if (ac.towedDecoy) {
    items.push({ key: ac.towedDecoy.name, label: `${ac.towedDecoy.name} x${ac.towedDecoy.charges || 2}기`, slot: 'SLOT J [DECOY]' });
  }
  if (ac.hasTgp) {
    const tgpDisp = ac.tgpName || 'AN/AAQ-14 LANTIRN';
    const tgpKey = (typeof WPN_FLAVOR !== 'undefined' && WPN_FLAVOR[tgpDisp]) ? tgpDisp : 'LANTIRN';
    items.push({ key: tgpKey, label: tgpDisp, slot: 'POD [TGP]' });
  }
  if (typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(ac)) {
    items.push({ key: '함재기 어레스팅 & 강화기어', label: '⚓ 함재기 패키지 · 강화기어·어레스팅·저속양력', slot: 'NAVY [CARRIER]' });
  }
  if (typeof hasTfrSystem === 'function' && hasTfrSystem(ac)) {
    items.push({ key: 'TFR', label: 'TFR 지형추적 · 지도 핑 유도', slot: 'SYS [TFR]' });
  }
  if (ac.alq131) {
    items.push({ key: 'ALQ-131', label: 'AN/ALQ-131', slot: 'POD [AUTO ECM]' });
  }
  if (ac.hasRailgun || L.hasRailgun) {
    const rSp = L.railgunSpec || ac.railgunSpec;
    if (rSp) items.push({ key: rSp.name, label: `${rSp.name}${rSp.charges > 1 ? ' x' + rSp.charges : ''}`, slot: 'SLOT 0 [EML]' });
    else items.push({ key: 'EML 레일건', label: 'EML', slot: 'SLOT 0 [EML]' });
  }
  if (ac.hasViff) {
    const vLbl = ac.viffMode === 'COMBAT_VIFF'
      ? 'Pegasus VIFF 노즐 4기 (0°→45°→82°→98° 역추진)'
      : `3BSM & 리프트 팬 (≤${ac.viffMaxKt || 200}kt STOVL · 0°→45°→90°)`;
    items.push({ key: 'STOVL / VIFF', label: vLbl, slot: 'MODULE [X키]' });
  }
  if (ac.hasAoaLimiter) {
    items.push({ key: 'AOA 리미터', label: 'AOA 리미터', slot: 'MODULE [X키]' });
  }
  if (ac.hasJammer) {
    items.push({ key: 'ALQ-99', label: `AN/ALQ-99 x${JAM.charges}`, slot: 'SLOT J [ECM]' });
  }
  return items;
}

function getEnemyInspectList(ms) {
  if (typeof ENEMY_ENCYCLOPEDIA === 'undefined') return [];
  if (ms === 11) {
    let all = [];
    for (const k of [1, 2, 3, 4, 5, 5.5, 6, 7, 8, 9, 10, 12, 13]) {
      if (ENEMY_ENCYCLOPEDIA[k]) all = all.concat(ENEMY_ENCYCLOPEDIA[k]);
    }
    return all;
  }
  if (ms === 5 && ENEMY_ENCYCLOPEDIA[5.5] && MISSION_CLEARS.m55) {
    return (ENEMY_ENCYCLOPEDIA[5] || []).concat(ENEMY_ENCYCLOPEDIA[5.5]);
  }
  return ENEMY_ENCYCLOPEDIA[ms] || [];
}

function hasAnyUnlockedEnemy(ms) {
  const list = getEnemyInspectList(ms);
  return list.some((it) => typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS[it.clearKey]);
}

function drawEnemyInspect(ctx, sel) {
  sel.wpnHits = [];
  const ms = sel.mission || 1;
  const list = getEnemyInspectList(ms);
  const unlockedList = list.filter((it) => typeof MISSION_CLEARS !== 'undefined' && MISSION_CLEARS[it.clearKey]);
  if (!unlockedList.length) {
    sel.inspectEnemy = false;
    drawInspect(ctx, sel);
    return;
  }

  sel.enemyIdx = clamp(sel.enemyIdx || 0, 0, list.length - 1);
  if (!MISSION_CLEARS[list[sel.enemyIdx].clearKey]) {
    const firstUnlocked = list.findIndex((it) => MISSION_CLEARS[it.clearKey]);
    if (firstUnlocked >= 0) sel.enemyIdx = firstUnlocked;
  }
  const cur = list[sel.enemyIdx];

  // 배경 전술 격자 그리드 (적성 도감 테마: 붉은빛 다크 콘솔)
  ctx.fillStyle = '#090608';
  ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(210, 80, 80, 0.10)';
  ctx.lineWidth = 1;
  const step = 44, off = (sel.t * 10) % step;
  for (let x = -off; x < VW; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
  for (let y = -off; y < VH; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

  // 상단 헤더
  drawChamferBox(ctx, 32, 16, VW - 64, 58, 'rgba(26, 10, 14, 0.94)', '#ff6a5a', 10, 1.8);
  const maxEnTitleW = Math.max(280, VW - 520);
  txtFit(ctx, `HOSTILE INTELLIGENCE ARCHIVE — ${cur.name}`, 52, 42, maxEnTitleW, '#ff7a6a', 'left', 22, 13);
  const _msShortE = typeof getMissionShortCode === 'function' ? getMissionShortCode(ms) : `M${ms}`;
  txtFit(ctx, `${cur.unit}   |   미션 ${_msShortE} ${MISSION_NAMES[ms]} 적성 전력 기록`, 52, 62, maxEnTitleW, '#ffb8a8', 'left', 13, 9.5);

  const backBtnW = 190, backBtnH = 34, backBtnX = VW - 48 - backBtnW, backBtnY = 28;
  drawChamferBox(ctx, backBtnX, backBtnY, backBtnW, backBtnH, 'rgba(75, 35, 40, 0.90)', '#ff7a6a', 6, 1.5);
  txtFit(ctx, '◀ [I / Esc] 격납고 복귀', backBtnX + backBtnW / 2, backBtnY + 22, backBtnW - 14, '#fff', 'center', 13, 9.5);
  sel.wpnHits.push({ x: backBtnX, y: backBtnY, w: backBtnW, h: backBtnH, act: 'closeInspect' });

  const allyBtnW = 200, allyBtnX = backBtnX - allyBtnW - 12;
  drawChamferBox(ctx, allyBtnX, backBtnY, allyBtnW, backBtnH, 'rgba(25, 65, 55, 0.90)', '#7dff8a', 6, 1.5);
  txtFit(ctx, '🔄 [E] 아군 기체 도감으로', allyBtnX + allyBtnW / 2, backBtnY + 22, allyBtnW - 14, '#7dff8a', 'center', 13, 9.5);
  sel.wpnHits.push({ x: allyBtnX, y: backBtnY, w: allyBtnW, h: backBtnH, act: 'toggleEnemyInspect' });

  // 다중 항목/루트 탭 바 (미션 5 에이스 루트별 개별 해금 상태 표시 및 전환)
  let vpY = 86;
  if (list.length > 1) {
    const tabY = 82, tabH = 28;
    const gap = 8;
    const tabW = Math.min(230, Math.floor((VW - 64 - gap * (list.length - 1)) / list.length));
    list.forEach((it, idx) => {
      const unlocked = !!MISSION_CLEARS[it.clearKey];
      const on = idx === sel.enemyIdx;
      const tx = 32 + idx * (tabW + gap);
      const fill = on ? 'rgba(110, 35, 42, 0.92)' : unlocked ? 'rgba(36, 16, 20, 0.82)' : 'rgba(18, 14, 16, 0.72)';
      const stroke = on ? '#ffea55' : unlocked ? '#ff6a5a' : '#544';
      drawChamferBox(ctx, tx, tabY, tabW, tabH, fill, stroke, 5, on ? 2 : 1);
      const label = unlocked ? it.name.split('—')[0].trim() : '🔒 미해금 에이스 루트';
      txtFit(ctx, label, tx + tabW / 2, tabY + 19, tabW - 12, on ? '#ffea55' : unlocked ? '#ffd0c8' : '#766', 'center', 12, 8.5);
      if (unlocked) {
        sel.wpnHits.push({ x: tx, y: tabY, w: tabW, h: tabH, act: 'selectEnemyIdx', enemyIdx: idx });
      }
    });
    vpY = 118;
  }

  // 좌측 3D 모델링 뷰포트 박스
  const vpX = 32, vpW = Math.floor(VW * 0.43), vpH = VH - vpY - 52;
  drawChamferBox(ctx, vpX, vpY, vpW, vpH, 'rgba(22, 10, 14, 0.88)', '#c44', 12, 2);

  const cx = vpX + vpW / 2, cy = vpY + vpH * 0.44;
  const yaw = (sel.inspectYaw != null ? sel.inspectYaw : sel.t * 0.55);
  const pitch = (sel.inspectPitch != null ? sel.inspectPitch : 0.35);
  const zoom = sel.inspectZoom || 1.0;

  const f = [Math.sin(yaw), 0, Math.cos(yaw)];
  const fake = { pos: [0, 0, 0], f, r: V.norm(V.cross([0, 1, 0], f)), u: [0, 1, 0], ab: true };
  const oldF = FOCAL, oc = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f };
  const camDist = 34 / zoom;
  const camY = Math.sin(pitch) * camDist, camZ = -Math.cos(pitch) * camDist;
  FOCAL = Math.min(vpW, vpH) * 1.15;
  CAM.pos = [0, camY, camZ];
  CAM.f = V.norm([0, -camY, -camZ]);
  CAM.r = [1, 0, 0];
  CAM.u = V.cross(CAM.f, CAM.r);

  ctx.save();
  ctx.beginPath(); ctx.rect(vpX + 2, vpY + 2, vpW - 4, vpH - 4); ctx.clip();
  ctx.translate(cx - VW / 2, cy - VH / 2);

  ctx.strokeStyle = 'rgba(235, 90, 90, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let k = 0; k <= 48; k++) {
    const ang = (k / 48) * Math.PI * 2;
    const p = proj([Math.cos(ang) * 12, -2.2, Math.sin(ang) * 12]);
    if (p) { k === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
  }
  ctx.stroke();

  drawAc(ctx, fake, cur.col || [175, 85, 70], cur.scale || [1, 1, 1], 0, MODELS[cur.modelKey] || MODELS.f16);
  ctx.restore();
  FOCAL = oldF; CAM.pos = oc.pos; CAM.r = oc.r; CAM.u = oc.u; CAM.f = oc.f;

  // 좌측 뷰포트 하단: 적 핵심 제원 요약
  const specY = vpY + vpH - 86;
  drawChamferBox(ctx, vpX + 12, specY, vpW - 24, 74, 'rgba(14, 6, 8, 0.88)', 'rgba(210, 90, 90, 0.4)', 8, 1);
  txtFit(ctx, `• 소속: ${cur.unit}`, vpX + 24, specY + 26, vpW - 48, '#ffd8d0', 'left', 13, 9);
  txtFit(ctx, `• 제원: ${cur.specs}`, vpX + 24, specY + 52, vpW - 48, '#ff9a8a', 'left', 13, 9);
  txtFit(ctx, '마우스 드래그: 3D 모델 회전  |  휠: 줌', vpX + vpW - 14, vpY + 22, vpW - 28, '#a77', 'right', 12, 9);

  // 우측 상단 패널: 적 상세 해설
  const rpX = vpX + vpW + 20, rpW = VW - rpX - 32;
  const flBoxY = vpY, flBoxH = Math.floor(vpH * 0.48);
  drawChamferBox(ctx, rpX, flBoxY, rpW, flBoxH, 'rgba(22, 10, 14, 0.92)', '#ff6a5a', 12, 1.8);

  if (list.length > 1) {
    const enHint = '←/→ 키 또는 상단 탭 클릭으로 루트 전환';
    const enHintW = Math.min(Math.floor(rpW * 0.44), Math.ceil(measureTxtW(ctx, enHint, 12)) + 6);
    txtFit(ctx, `■ 적성 전력 상세 기록 — ${cur.name}`, rpX + 20, flBoxY + 28, Math.max(140, rpW - enHintW - 48), '#ffd24a', 'left', 17, 11);
    txtFit(ctx, enHint, rpX + rpW - 20, flBoxY + 28, enHintW, '#ff9a8a', 'right', 12, 8.5);
  } else {
    txtFit(ctx, `■ 적성 전력 상세 기록 — ${cur.name}`, rpX + 20, flBoxY + 28, rpW - 40, '#ffd24a', 'left', 17, 11);
  }
  ctx.beginPath(); ctx.moveTo(rpX + 16, flBoxY + 40); ctx.lineTo(rpX + rpW - 16, flBoxY + 40);
  ctx.strokeStyle = 'rgba(255, 105, 90, 0.3)'; ctx.lineWidth = 1; ctx.stroke();

  let fy = flBoxY + 62;
  for (const para of (cur.lines || [])) {
    const wrapped = wrapTextLines(ctx, para, rpW - 40, '13px Consolas, monospace');
    for (const ln of wrapped) {
      if (fy < flBoxY + flBoxH - 10) {
        txtFit(ctx, ln, rpX + 20, fy, rpW - 40, '#f6e8e8', 'left', 13, 9.5);
        fy += 19;
      }
    }
    fy += 5;
  }

  // 우측 하단 패널: 적 주요 무장 및 전술 특징
  const wpBoxY = flBoxY + flBoxH + 14, wpBoxH = vpY + vpH - wpBoxY;
  drawChamferBox(ctx, rpX, wpBoxY, rpW, wpBoxH, 'rgba(22, 10, 14, 0.92)', '#ff9a4a', 12, 1.8);

  txtFit(ctx, '■ 적 주요 무장 및 전술 체계', rpX + 20, wpBoxY + 26, rpW - 40, '#ff9a4a', 'left', 15, 10.5);
  ctx.beginPath(); ctx.moveTo(rpX + 16, wpBoxY + 38); ctx.lineTo(rpX + rpW - 16, wpBoxY + 38);
  ctx.strokeStyle = 'rgba(255, 155, 75, 0.3)'; ctx.lineWidth = 1; ctx.stroke();

  const wpnItems = cur.weapons || [];
  const w0 = wpnItems[0];
  if (w0) {
    txtFit(ctx, w0.title, rpX + 20, wpBoxY + 64, rpW - 40, '#ffd24a', 'left', 16, 10.5);
    txtFit(ctx, w0.sub, rpX + 20, wpBoxY + 84, rpW - 40, '#ff9a8a', 'left', 13, 9);
    let dy2 = wpBoxY + 110;
    for (const para of (w0.lines || [])) {
      const wrapped = wrapTextLines(ctx, para, rpW - 40, '13px Consolas, monospace');
      for (const ln of wrapped) {
        if (dy2 < wpBoxY + wpBoxH - 12) {
          txtFit(ctx, ln, rpX + 20, dy2, rpW - 40, '#f4e6e6', 'left', 13, 9.5);
          dy2 += 19;
        }
      }
      dy2 += 5;
    }
  }

  txtFit(ctx, 'E: 아군 기체 도감으로 복귀   |   I / Esc: 격납고 선택 화면으로 복귀   |   ←/→: 적 도감 항목 전환', VW / 2, VH - 16, VW - 32, '#ffd0c8', 'center', 13, 9);
}

function drawInspect(ctx, sel) {
  if (sel.inspectEnemy) {
    drawEnemyInspect(ctx, sel);
    return;
  }
  sel.wpnHits = [];
  const ms = sel.mission || 1, effMs = ms === 11 ? ((sel.arena && sel.arena.loMission) || 1) : ms;
  const order = selAcOrder(ms === 11 ? 1 : ms), n = order.length;
  const i = clamp(sel.ai || 0, 0, n - 1);
  const baseKey = order[i], toggleM = AC_MASTERY[baseKey], toggleable = baseKey === 'f35c' ? true : !!(toggleM && !toggleM.swap && acMasteryOn(baseKey));
  const ac = AIRCRAFT[effectiveAcKey(baseKey, sel.acUp && sel.acUp[i])];
  const list = loadoutsOf(ac, effMs), li = clamp(sel.lo[i] || 0, 0, list.length - 1), L = list[li];

  // 배경 그리드
  ctx.fillStyle = '#050b0e';
  ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(80, 190, 130, 0.10)';
  ctx.lineWidth = 1;
  const step = 44, off = (sel.t * 10) % step;
  for (let x = -off; x < VW; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
  for (let y = -off; y < VH; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

  // 상단 헤더
  drawChamferBox(ctx, 32, 16, VW - 64, 58, 'rgba(8, 22, 18, 0.92)', '#7dff8a', 10, 1.8);
  const maxInspTitleW = Math.max(280, VW - 520);
  txtFit(ctx, `AIRCRAFT & WEAPONRY ENCYCLOPEDIA — ${ac.name}`, 52, 42, maxInspTitleW, '#7dff8a', 'left', 22, 13);
  const _msShortA = typeof getMissionShortCode === 'function' ? getMissionShortCode(ms) : `M${ms}`;
  txtFit(ctx, `${ac.desc}   |   미션 ${_msShortA} ${MISSION_NAMES[ms]} 무장 세트 [${li + 1}/${list.length}]`, 52, 62, maxInspTitleW, '#9cf', 'left', 13, 9.5);

  const backBtnW = 190, backBtnH = 34, backBtnX = VW - 48 - backBtnW, backBtnY = 28;
  drawChamferBox(ctx, backBtnX, backBtnY, backBtnW, backBtnH, 'rgba(40, 75, 60, 0.90)', '#7dff8a', 6, 1.5);
  txtFit(ctx, '◀ [I / Esc] 격납고 복귀', backBtnX + backBtnW / 2, backBtnY + 22, backBtnW - 14, '#fff', 'center', 13, 9.5);
  sel.wpnHits.push({ x: backBtnX, y: backBtnY, w: backBtnW, h: backBtnH, act: 'closeInspect' });

  const enemyUnlocked = hasAnyUnlockedEnemy(ms);
  const enBtnW = 210, enBtnX = backBtnX - enBtnW - 12;
  drawChamferBox(ctx, enBtnX, backBtnY, enBtnW, backBtnH, enemyUnlocked ? 'rgba(85, 28, 34, 0.92)' : 'rgba(24, 28, 28, 0.75)', enemyUnlocked ? '#ff6a5a' : '#566', 6, 1.5);
  txtFit(ctx, enemyUnlocked ? '🎯 [E] 미션 적성 전력 도감' : '🔒 [E] 적 도감: 클리어 필요', enBtnX + enBtnW / 2, backBtnY + 22, enBtnW - 14, enemyUnlocked ? '#ffd0c8' : '#788', 'center', 12, 9);
  if (enemyUnlocked) {
    sel.wpnHits.push({ x: enBtnX, y: backBtnY, w: enBtnW, h: backBtnH, act: 'toggleEnemyInspect' });
  }

  // 좌측 3D 모델링 뷰포트 박스
  const vpX = 32, vpY = 86, vpW = Math.floor(VW * 0.43), vpH = VH - 138;
  drawChamferBox(ctx, vpX, vpY, vpW, vpH, 'rgba(10, 22, 18, 0.88)', '#3a8', 12, 2);

  const cx = vpX + vpW / 2, cy = vpY + vpH * 0.44;
  const yaw = (sel.inspectYaw != null ? sel.inspectYaw : sel.t * 0.55);
  const pitch = (sel.inspectPitch != null ? sel.inspectPitch : 0.35);
  const zoom = sel.inspectZoom || 1.0;

  const f = [Math.sin(yaw), 0, Math.cos(yaw)];
  const fake = { pos: [0, 0, 0], f, r: V.norm(V.cross([0, 1, 0], f)), u: [0, 1, 0], ab: true, ac, isPlayerPreview: true };
  const demoInfo = (typeof applyPreviewDemoState === 'function')
    ? applyPreviewDemoState(fake, ac, MODELS[ac.key], sel)
    : { activeLabel: '' };
  const oldF = FOCAL, oc = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f };
  const camDist = 34 / zoom;
  const camY = Math.sin(pitch) * camDist, camZ = -Math.cos(pitch) * camDist;
  FOCAL = Math.min(vpW, vpH) * 1.15;
  CAM.pos = [0, camY, camZ];
  CAM.f = V.norm([0, -camY, -camZ]);
  CAM.r = [1, 0, 0];
  CAM.u = V.cross(CAM.f, CAM.r);

  ctx.save();
  ctx.beginPath(); ctx.rect(vpX + 2, vpY + 2, vpW - 4, vpH - 4); ctx.clip();
  ctx.translate(cx - VW / 2, cy - VH / 2);

  ctx.strokeStyle = 'rgba(90, 220, 160, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let k = 0; k <= 48; k++) {
    const ang = (k / 48) * Math.PI * 2;
    const p = proj([Math.cos(ang) * 12, -2.2, Math.sin(ang) * 12]);
    if (p) { k === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
  }
  ctx.stroke();

  drawAc(ctx, fake, SEL_COL[ac.key] || [140, 155, 170], null, 0, MODELS[ac.key]);
  ctx.restore();
  FOCAL = oldF; CAM.pos = oc.pos; CAM.r = oc.r; CAM.u = oc.u; CAM.f = oc.f;

  // 좌측 뷰포트 하단: 파츠 작동 시연 바 + 기체 핵심 제원 요약
  const specY = vpY + vpH - 96;
  const demoY = specY - 30;
  if (demoInfo.activeLabel) {
    txtFit(ctx, `⚙ 작동 시연: ${demoInfo.activeLabel}`, vpX + vpW / 2, demoY - 6, vpW - 28, '#ffd24a', 'center', 11.5, 8.5);
  }
  drawActuationDemoBar(ctx, vpX + 12, demoY, vpW - 24, 24, ac, MODELS[ac.key], sel, sel.wpnHits);
  drawChamferBox(ctx, vpX + 12, specY, vpW - 24, 84, 'rgba(6, 14, 12, 0.88)', 'rgba(90, 180, 130, 0.4)', 8, 1);

  const _isA2gOnly = (typeof isA2gOnlyRadarAc === 'function') && isA2gOnlyRadarAc(ac);
  const _hasGmti = (typeof hasGmtiRadarAc === 'function') && hasGmtiRadarAc(ac);
  const _sttLbl = (ac.maxStt || 1) >= 3 ? `MTT ${ac.maxStt}기` : (ac.maxStt || 1) === 2 ? 'DTT 2기' : '단일 STT';
  const sensorTxt = _isA2gOnly
    ? `공대지 GMTI/SAR 전용${ac.hasIrst ? ' + IRST' : ''}`
    : ac.noRadar
      ? '레이더 없음 · 육안 교전'
      : `RADAR ${_sttLbl}${_hasGmti ? ' · GMTI' : ''}${ac.hasIrst ? ' + IRST' : ''}`;
  const specialTxt = [
    ac.supercruise ? '슈퍼크루징' : null,
    ac.tvc ? 'TVC 추력편향' : null,
    ac.stealthLock ? `스텔스 ${(ac.stealthLock / 1000).toFixed(0)}km` : null,
    ac.dircm ? 'DIRCM 레이저방어' : null,
    ac.swing ? ('가변익 ' + Math.round(ac.swing.min) + '°~' + Math.round(ac.swing.max) + '°') : null,
    ac.hasJammer ? '광역 전자전 재머' : null,
  ].filter(Boolean).join(' · ') || '표준 전술기';

  const _rwrSp = (typeof getAircraftRwrSpec === 'function') ? getAircraftRwrSpec(ac) : null;
  const rwrSpecTxt = (_rwrSp && (_rwrSp.type === 'NONE' || _rwrSp.noRwr))
    ? '미탑재 (NO RWR)'
    : (typeof getSpo15Info === 'function' && getSpo15Info(ac))
      ? (isSpo15Active(ac) ? `SPO-15LM 아날로그 · ${getSpo15Info(ac).kills}/${getSpo15Info(ac).need}킬→L-150` : 'L-150 파스텔 디지털★')
      : (typeof isRussianDigitalRwr === 'function' && isRussianDigitalRwr(ac))
        ? 'L-150 파스텔 디지털'
        : ((_rwrSp && _rwrSp.model) || '디지털 RWR');
  txtFit(ctx, `• 내구도: ${ac.hp} HP   |   기동 한계: FCS ${ac.fcsG}G / 구조 ${ac.structG}G   |   내부 연료: ${ac.fuelLb.toLocaleString()} lb`, vpX + 24, specY + 24, vpW - 48, '#d8f0e2', 'left', 13, 8.5);
  txtFit(ctx, `• 엔진 추력: 드라이 ${Math.round(ac.dryN / LBF).toLocaleString()} lbf / 애프터버너 ${Math.round(ac.wetN / LBF).toLocaleString()} lbf · 연비 배율 x${ac.abMul}`, vpX + 24, specY + 46, vpW - 48, '#d8f0e2', 'left', 13, 8.5);
  txtFit(ctx, `• 센서: ${sensorTxt}   |   RWR: ${rwrSpecTxt}   |   특수: ${specialTxt}`, vpX + 24, specY + 68, vpW - 48, '#8de4ff', 'left', 13, 8.5);
  txtFit(ctx, '마우스 드래그: 3D 모델 회전  |  휠: 줌', vpX + vpW - 14, vpY + 22, vpW - 28, '#789', 'right', 12, 9);

  // 우측 상단 패널: 기체 플레이버 텍스트 (해설)
  const rpX = vpX + vpW + 20, rpW = VW - rpX - 32;
  const flBoxY = vpY, flBoxH = Math.floor(vpH * 0.45);
  drawChamferBox(ctx, rpX, flBoxY, rpW, flBoxH, 'rgba(10, 22, 18, 0.92)', '#7dff8a', 12, 1.8);

  if (toggleable) {
    const tLabel = baseKey === 'f35c' ? '[U키: F-35C ↔ F-35B ↔ F-35C(Nuke) 전환]' : `[U키: ${toggleM.label} ↔ ${toggleM.name} 전환]`;
    const tHintW = Math.min(Math.floor(rpW * 0.48), Math.ceil(measureTxtW(ctx, tLabel, 12)) + 6);
    txtFit(ctx, `■ 기체 상세 해설 — ${ac.name}`, rpX + 20, flBoxY + 28, Math.max(140, rpW - tHintW - 48), '#ffd24a', 'left', 17, 11);
    txtFit(ctx, tLabel, rpX + rpW - 20, flBoxY + 28, tHintW, '#ff5', 'right', 12, 8.5);
  } else {
    txtFit(ctx, `■ 기체 상세 해설 — ${ac.name}`, rpX + 20, flBoxY + 28, rpW - 40, '#ffd24a', 'left', 17, 11);
  }
  ctx.beginPath(); ctx.moveTo(rpX + 16, flBoxY + 40); ctx.lineTo(rpX + rpW - 16, flBoxY + 40);
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.3)'; ctx.lineWidth = 1; ctx.stroke();

  const flavorParagraphs = (typeof AC_FLAVOR !== 'undefined' && AC_FLAVOR[ac.key]) || [ac.desc];
  if (sel._flavorAcKey !== ac.key) {
    sel._flavorAcKey = ac.key;
    sel.flavorScrollY = 0;
  }
  sel.flavorBox = { x: rpX, y: flBoxY, w: rpW, h: flBoxH };
  let fy = flBoxY + 60;
  const wingSpec = (typeof getWingPlanformSpec === 'function') ? getWingPlanformSpec(ac.key) : null;
  if (wingSpec && fy < flBoxY + flBoxH - 14) {
    txtFit(ctx, `▶ 익형: ${wingSpec.name}  |  장점: ${wingSpec.pros}`, rpX + 20, fy, rpW - 40, wingSpec.color || '#7dd3fc', 'left', 12, 8.5);
    fy += 17;
    if (fy < flBoxY + flBoxH - 14) {
      txtFit(ctx, `   약점: ${wingSpec.cons}`, rpX + 20, fy, rpW - 40, '#fca5a5', 'left', 11.5, 8.5);
      fy += 18;
    }
  }
  const g6Spec = (typeof getGen6TraitSpec === 'function') ? getGen6TraitSpec(ac.key) : null;
  if (g6Spec && fy < flBoxY + flBoxH - 14) {
    txtFit(ctx, `★ 6세대 특성 [N키 수동 전환]: ${g6Spec.name} (${g6Spec.modeA.label} ↔ ${g6Spec.modeB.label})`, rpX + 20, fy, rpW - 40, '#c084fc', 'left', 12, 8.5);
    fy += 18;
  }

  const lineH = 19, paraGap = 5;
  const clipTop = fy - 13;
  const baseClipBottom = flBoxY + flBoxH - 10;
  const wrapW = rpW - 48;
  const wrappedEntries = [];
  let totalTextH = 0;
  for (let pi = 0; pi < flavorParagraphs.length; pi++) {
    const wrapped = wrapTextLines(ctx, flavorParagraphs[pi], wrapW, '13px Consolas, monospace');
    for (const ln of wrapped) {
      wrappedEntries.push({ text: ln, yOff: totalTextH });
      totalTextH += lineH;
    }
    if (pi < flavorParagraphs.length - 1) totalTextH += paraGap;
  }

  const needsScroll = totalTextH > Math.max(20, baseClipBottom - clipTop);
  const clipBottom = needsScroll ? flBoxY + flBoxH - 22 : baseClipBottom;
  const viewH = Math.max(20, clipBottom - clipTop);
  sel.flavorScrollMax = Math.max(0, totalTextH - viewH);
  sel.flavorScrollY = clamp(sel.flavorScrollY || 0, 0, sel.flavorScrollMax);

  ctx.save();
  ctx.beginPath();
  ctx.rect(rpX + 12, clipTop, rpW - 28, viewH);
  ctx.clip();
  for (const entry of wrappedEntries) {
    const drawY = fy + entry.yOff - sel.flavorScrollY;
    if (drawY >= clipTop - lineH && drawY <= clipBottom + lineH) {
      txtFit(ctx, entry.text, rpX + 20, drawY, wrapW, '#e8f4ec', 'left', 13, 9.5);
    }
  }
  ctx.restore();

  if (sel.flavorScrollMax > 0) {
    const trackX = rpX + rpW - 14;
    const trackY = clipTop + 2;
    const trackH = Math.max(24, viewH - 4);
    const thumbH = Math.max(24, Math.round(trackH * (viewH / totalTextH)));
    const ratio = sel.flavorScrollY / sel.flavorScrollMax;
    const thumbY = trackY + Math.round((trackH - thumbH) * ratio);
    ctx.fillStyle = 'rgba(125, 255, 138, 0.14)';
    ctx.fillRect(trackX, trackY, 5, trackH);
    ctx.fillStyle = 'rgba(125, 255, 138, 0.78)';
    ctx.fillRect(trackX, thumbY, 5, thumbH);
    const hintTxt = sel.flavorScrollY < sel.flavorScrollMax - 2 ? '▼ 마우스 휠로 해설 스크롤' : '▲ 스크롤 하단 도달 (위로 휠)';
    txtFit(ctx, hintTxt, rpX + rpW - 22, flBoxY + flBoxH - 7, rpW - 44, 'rgba(125, 255, 138, 0.82)', 'right', 11, 8.5);
  }

  // 우측 하단 패널: 무장 목록 + 커서 오버 시 무장 상세 플레이버 텍스트
  const wpBoxY = flBoxY + flBoxH + 14, wpBoxH = vpY + vpH - wpBoxY;
  drawChamferBox(ctx, rpX, wpBoxY, rpW, wpBoxH, 'rgba(10, 22, 18, 0.92)', '#5cf', 12, 1.8);

  txtFit(ctx, '■ 탑재 무장 제원 및 해설 · 무장에 마우스 커서를 올리면 상세 설명이 표시됩니다', rpX + 20, wpBoxY + 26, rpW - 40, '#5cf', 'left', 15, 10);
  ctx.beginPath(); ctx.moveTo(rpX + 16, wpBoxY + 38); ctx.lineTo(rpX + rpW - 16, wpBoxY + 38);
  ctx.strokeStyle = 'rgba(90, 200, 255, 0.3)'; ctx.lineWidth = 1; ctx.stroke();

  const wpnItems = getLoadoutWeaponsForInspect(ac, L);
  const listW = Math.floor(rpW * 0.36);
  let wy = wpBoxY + 48;
  const itemH = Math.min(34, Math.floor((wpBoxH - 60) / Math.max(1, wpnItems.length)) - 4);

  wpnItems.forEach((it, idx) => {
    const isHover = sel.hoverWpn === it.key || (!sel.hoverWpn && idx === 0);
    const bx = rpX + 16, by = wy, bw = listW - 20;
    drawChamferBox(ctx, bx, by, bw, itemH, isHover ? 'rgba(60, 120, 150, 0.58)' : 'rgba(20, 32, 32, 0.75)', isHover ? '#ff5' : '#356', 5, isHover ? 1.8 : 1);

    txtFit(ctx, it.slot, bx + 10, by + 12, bw - 16, isHover ? '#9cf' : '#689', 'left', 10, 8);
    txtFit(ctx, it.label, bx + 10, by + itemH - 6, bw - 16, isHover ? '#ff5' : '#d8e8e0', 'left', 12, 8.5);

    sel.wpnHits.push({ x: bx, y: by, w: bw, h: itemH, key: it.key });
    wy += itemH + 5;
  });

  // 선택/호버된 무장의 상세 플레이버 텍스트 출력 영역
  const activeWpnKey = sel.hoverWpn || (wpnItems[0] && wpnItems[0].key);
  const wf = (typeof WPN_FLAVOR !== 'undefined' && activeWpnKey) ? WPN_FLAVOR[activeWpnKey] : null;
  const descX = rpX + listW + 6, descW = rpW - listW - 22, descY = wpBoxY + 48, descH = wpBoxH - 60;
  const wpnDescId = `${ac.key}:${activeWpnKey || ''}`;
  if (sel._wpnDescKey !== wpnDescId) {
    sel._wpnDescKey = wpnDescId;
    sel.wpnScrollY = 0;
  }
  sel.wpnDescBox = { x: descX, y: descY, w: descW, h: descH };

  drawChamferBox(ctx, descX, descY, descW, descH, 'rgba(6, 14, 18, 0.88)', 'rgba(90, 200, 255, 0.35)', 8, 1);

  if (wf) {
    txtFit(ctx, wf.title, descX + 16, descY + 24, descW - 32, '#ffd24a', 'left', 16.5, 10.5);
    txtFit(ctx, wf.sub, descX + 16, descY + 43, descW - 32, '#8de4ff', 'left', 12.5, 9);
    const wLineH = 18.5, wParaGap = 5;
    const wStartY = descY + 65;
    const wClipTop = wStartY - 13;
    const wBaseClipBottom = descY + descH - 10;
    const wWrapW = descW - 44;
    const wEntries = [];
    let wTotalH = 0;
    const wLines = Array.isArray(wf.lines) ? wf.lines : [];
    for (let pi = 0; pi < wLines.length; pi++) {
      const wrapped = wrapTextLines(ctx, wLines[pi], wWrapW, '13px Consolas, monospace');
      for (const ln of wrapped) {
        wEntries.push({ text: ln, yOff: wTotalH });
        wTotalH += wLineH;
      }
      if (pi < wLines.length - 1) wTotalH += wParaGap;
    }

    const wNeedsScroll = wTotalH > Math.max(20, wBaseClipBottom - wClipTop);
    const wClipBottom = wNeedsScroll ? descY + descH - 22 : wBaseClipBottom;
    const wViewH = Math.max(20, wClipBottom - wClipTop);
    sel.wpnScrollMax = Math.max(0, wTotalH - wViewH);
    sel.wpnScrollY = clamp(sel.wpnScrollY || 0, 0, sel.wpnScrollMax);

    ctx.save();
    ctx.beginPath();
    ctx.rect(descX + 10, wClipTop, descW - 26, wViewH);
    ctx.clip();
    for (const entry of wEntries) {
      const drawY = wStartY + entry.yOff - sel.wpnScrollY;
      if (drawY >= wClipTop - wLineH && drawY <= wClipBottom + wLineH) {
        txtFit(ctx, entry.text, descX + 16, drawY, wWrapW, '#e6f2ea', 'left', 13, 9.5);
      }
    }
    ctx.restore();

    if (sel.wpnScrollMax > 0) {
      const trackX = descX + descW - 12;
      const trackY = wClipTop + 2;
      const trackH = Math.max(24, wViewH - 4);
      const thumbH = Math.max(22, Math.round(trackH * (wViewH / wTotalH)));
      const ratio = sel.wpnScrollY / sel.wpnScrollMax;
      const thumbY = trackY + Math.round((trackH - thumbH) * ratio);
      ctx.fillStyle = 'rgba(90, 200, 255, 0.15)';
      ctx.fillRect(trackX, trackY, 5, trackH);
      ctx.fillStyle = 'rgba(90, 200, 255, 0.82)';
      ctx.fillRect(trackX, thumbY, 5, thumbH);
      const wHint = sel.wpnScrollY < sel.wpnScrollMax - 2 ? '▼ 마우스 휠로 무장 해설 스크롤' : '▲ 스크롤 하단 도달 (위로 휠)';
      txtFit(ctx, wHint, descX + descW - 20, descY + descH - 7, descW - 36, 'rgba(90, 200, 255, 0.85)', 'right', 11, 8.5);
    }
  } else {
    sel.wpnScrollMax = 0;
    sel.wpnScrollY = 0;
    txtFit(ctx, '표시할 무장 정보가 없습니다.', descX + 16, descY + 36, descW - 32, '#889', 'left', 14, 10);
  }

  txtFit(ctx, 'I / Esc: 격납고 선택 화면으로 복귀   |   ←/→(A/D): 기체 변경   |   ↑/↓(W/S): 무장 세트 변경   |   Enter: 즉시 출격', VW / 2, VH - 16, VW - 32, '#bfe8d0', 'center', 13, 9);
}

function drawTrainingSelectorModal(ctx, sel) {
  if (!sel || !sel.trainingMenu || typeof TRAINING_COURSES === 'undefined') return;
  ctx.fillStyle = 'rgba(2, 8, 12, 0.84)';
  ctx.fillRect(0, 0, VW, VH);

  // 현재 격납고 선택 기체의 고유 시그니처 기동 조회
  let curAcKey = null;
  try {
    const order = selAcOrder(sel.mission === 11 ? 1 : sel.mission);
    const bk = order[sel.ai];
    if (bk) curAcKey = effectiveAcKey(bk, sel.acUp && sel.acUp[sel.ai]);
  } catch (_) { /* 기본 폴백 */ }
  const sigAc = (curAcKey && typeof AIRCRAFT !== 'undefined') ? AIRCRAFT[curAcKey] : null;
  const sigSpec = (curAcKey && typeof getSignatureManeuverForAc === 'function') ? getSignatureManeuverForAc(curAcKey) : null;
  const hasSig = !!(sigAc && sigSpec);

  const mw = Math.min(980, VW - 44), mh = Math.min(hasSig ? 710 : 620, VH - 28);
  const mx = (VW - mw) / 2, my = (VH - mh) / 2;
  drawChamferBox(ctx, mx, my, mw, mh, 'rgba(8, 22, 20, 0.97)', '#7dff8a', 12, 2.2);

  // 헤더
  txtFit(ctx, '🎯 TACTICAL FLIGHT TRAINING ACADEMY // 기체 고유 기동 · 실습형 BFM · 전술 훈련장', mx + 24, my + 30, mw - 140, '#ffd24a', 'left', 16.5, 11);
  const closeW = 92, closeH = 26, closeX = mx + mw - closeW - 18, closeY = my + 12;
  drawChamferBox(ctx, closeX, closeY, closeW, closeH, 'rgba(65, 28, 28, 0.92)', '#ff7766', 5, 1.4);
  txtFit(ctx, '✕ 닫기 [ESC]', closeX + closeW / 2, closeY + 17, closeW - 10, '#fff', 'center', 11, 8.5);
  sel.trainingHits = [{ x: closeX, y: closeY, w: closeW, h: closeH, act: 'closeTrainingMenu' }];

  ctx.beginPath(); ctx.moveTo(mx + 18, my + 44); ctx.lineTo(mx + mw - 18, my + 44);
  ctx.strokeStyle = 'rgba(125,255,138,0.28)'; ctx.lineWidth = 1; ctx.stroke();

  let curY = my + 58;

  // 섹션 0: 현재 선택 기체 고유 시그니처 기동 특화 실습 배너 (단축키 [0])
  if (hasSig) {
    const sigCourseKey = 'SIG_' + curAcKey;
    const sigCol = sigSpec.color || '#ffd24a';
    const sigCleared = typeof isTrainingCourseCleared === 'function' && isTrainingCourseCleared(sigCourseKey);
    const sigH = 104;
    const sigX = mx + 24, sigW = mw - 48;
    drawChamferBox(ctx, sigX, curY, sigW, sigH, 'rgba(26, 30, 18, 0.96)', sigCol, 8, 2.0);
    const btnW = 228, btnH = 34;
    const btnX = sigX + sigW - btnW - 14, btnY = curY + sigH - btnH - 12;
    const textMaxW = sigW - btnW - 42;

    txtFit(ctx, `[0] ⚡ 기체 고유 시그니처 기동 — ${sigAc.name} · ${sigSpec.name}  [${sigSpec.badge}]`, sigX + 14, curY + 22, sigW - 110, sigCol, 'left', 13.5, 9.5);
    if (sigCleared) {
      drawChamferBox(ctx, sigX + sigW - 84, curY + 8, 70, 20, 'rgba(28, 95, 52, 0.92)', '#7dff8a', 4, 1.2);
      txtFit(ctx, '✓ CLEAR', sigX + sigW - 49, curY + 22, 62, '#7dff8a', 'center', 10, 8);
    }
    txtFit(ctx, `교리: ${sigSpec.theory}`, sigX + 14, curY + 43, textMaxW, '#eef8f2', 'left', 11.5, 8.5);
    txtFit(ctx, `조작: ${sigSpec.controls}`, sigX + 14, curY + 62, textMaxW, '#8de4ff', 'left', 11, 8.5);
    const stepPreview = sigSpec.steps.map((s) => s.title).join('  →  ');
    txtFit(ctx, `실습 3단계: ${stepPreview}`, sigX + 14, curY + 82, textMaxW, '#ffd89a', 'left', 10.5, 8);

    drawChamferBox(ctx, btnX, btnY, btnW, btnH, 'rgba(54, 46, 18, 0.96)', sigCol, 5, 1.6);
    txtFit(ctx, `▶ 고유 기동 실전 연습 [0]`, btnX + btnW / 2, btnY + 21, btnW - 14, '#fff', 'center', 12, 9);
    sel.trainingHits.push({ x: sigX, y: curY, w: sigW, h: sigH, act: 'startTraining', courseKey: sigCourseKey });
    curY += sigH + 18;
  }

  // 섹션 1: 상시 개방 BFM 3개 코스 (가로 3열 카드)
  const bfmCourses = TRAINING_COURSES.filter((c) => c.isBfmCourse);
  const sec1Y = curY;
  txtFit(ctx, '[상시 개방] 기본 공중전 기동 · Wikipedia BFM 12종 — 실제 비행 조건 충족 시 단계 통과 · 단축키 [1/2/3]', mx + 24, sec1Y, mw - 48, '#6ef5c8', 'left', 12.5, 9);

  const cardGap = 14;
  const cardW = Math.floor((mw - 48 - cardGap * 2) / 3);
  const cardH = hasSig ? 196 : 236;
  const cardY = sec1Y + 12;
  const catCols = { ENERGY: '#6ef5c8', OFFENSE: '#ffbe55', DEFENSE: '#55d8ff' };

  bfmCourses.forEach((c, idx) => {
    const cx = mx + 24 + idx * (cardW + cardGap);
    const col = catCols[c.bfmCategory] || '#7dff8a';
    const cleared = typeof isTrainingCourseCleared === 'function' && isTrainingCourseCleared(c.key);
    drawChamferBox(ctx, cx, cardY, cardW, cardH, 'rgba(12, 32, 28, 0.92)', col, 8, 1.8);
    txtFit(ctx, `[${idx + 1}] ${c.code} · ${c.bfmCategory}`, cx + 14, cardY + 22, cardW - 90, col, 'left', 12.5, 9);
    if (cleared) {
      drawChamferBox(ctx, cx + cardW - 72, cardY + 7, 60, 19, 'rgba(28, 95, 52, 0.92)', '#7dff8a', 4, 1.2);
      txtFit(ctx, '✓ CLEAR', cx + cardW - 42, cardY + 20, 52, '#7dff8a', 'center', 9.5, 8);
    }
    txtFit(ctx, c.title.replace(/^BFM \w+\.\s*/, ''), cx + 14, cardY + 42, cardW - 28, '#fff', 'left', 13, 9);
    ctx.beginPath(); ctx.moveTo(cx + 12, cardY + 51); ctx.lineTo(cx + cardW - 12, cardY + 51);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1; ctx.stroke();

    // 4개 기동 리스트
    const stepGap = hasSig ? 23 : 28;
    c.steps.forEach((st, sIdx) => {
      const sy = cardY + (hasSig ? 68 : 76) + sIdx * stepGap;
      const shortT = st.title.replace(/^\[\d+\/\d+\]\s*/, '');
      txtFit(ctx, `• ${shortT}`, cx + 14, sy, cardW - 28, '#d4efe2', 'left', 11, 8.5);
    });

    // 출격 버튼
    const btnH = hasSig ? 25 : 28;
    const btnY = cardY + cardH - btnH - 9;
    drawChamferBox(ctx, cx + 12, btnY, cardW - 24, btnH, 'rgba(25, 72, 56, 0.94)', col, 5, 1.4);
    txtFit(ctx, `▶ ${c.code} 실습 시작 (클릭 / ${idx + 1})`, cx + cardW / 2, btnY + btnH * 0.65, cardW - 36, '#fff', 'center', 11.5, 8.5);
    sel.trainingHits.push({ x: cx, y: cardY, w: cardW, h: cardH, act: 'startTraining', courseKey: c.key });
  });

  // 섹션 2: 미션별 전술 / 스텔스 훈련 코스
  const otherCourses = TRAINING_COURSES.filter((c) => !c.isBfmCourse);
  const sec2Y = cardY + cardH + 22;
  txtFit(ctx, '[캠페인 연동] 전술 무장 · 특수 작전 실습 훈련장', mx + 24, sec2Y, mw - 48, '#ffd24a', 'left', 12.5, 9);

  const rowY0 = sec2Y + 12;
  const rowGap = 5;
  const rowH = Math.max(24, Math.min(34, Math.floor((my + mh - 30 - rowY0) / Math.max(1, otherCourses.length)) - rowGap));
  otherCourses.forEach((c, idx) => {
    const ry = rowY0 + idx * (rowH + rowGap);
    const unlocked = !!c.unlockCheck();
    const cleared = typeof isTrainingCourseCleared === 'function' && isTrainingCourseCleared(c.key);
    drawChamferBox(
      ctx, mx + 24, ry, mw - 48, rowH,
      unlocked ? 'rgba(18, 38, 34, 0.90)' : 'rgba(16, 20, 22, 0.72)',
      unlocked ? (cleared ? '#7dff8a' : '#ffd24a') : '#445',
      6, unlocked ? 1.4 : 1
    );
    txtFit(ctx, unlocked ? `▶ ${c.title}` : `🔒 ${c.title}`, mx + 38, ry + rowH * 0.64, mw * 0.56, unlocked ? '#fff' : '#667', 'left', 11.5, 8.5);
    txtFit(ctx, cleared ? '✓ 수료 완료' : c.sub, mx + mw - 38, ry + rowH * 0.64, mw * 0.34, cleared ? '#7dff8a' : (unlocked ? '#bfe8d0' : '#556'), 'right', 10.5, 8);
    if (unlocked) {
      sel.trainingHits.push({ x: mx + 24, y: ry, w: mw - 48, h: rowH, act: 'startTraining', courseKey: c.key });
    }
  });

  txtFit(ctx, '※ [0] 기체 고유 기동은 현재 선택한 기체 그대로 실습하며, BFM [1/2/3]은 비전투기 선택 시 F-16C가 배정됩니다.', mx + mw / 2, my + mh - 10, mw - 40, '#9fc8b4', 'center', 10.5, 8.5);
}

function renderSelect(ctx, sel, view) {
  VW = view.w; VH = view.h;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH);
  if (sel.inspect) drawInspect(ctx, sel);
  else drawSelect(ctx, sel);
  if (sel.trainingMenu) drawTrainingSelectorModal(ctx, sel);
  if (typeof drawReplayArchiveModal === 'function') drawReplayArchiveModal(ctx, sel, view);
  if (sel.cheatBanner && sel.cheatBanner.t > 0) {
    const bw = Math.min(VW - 48, 620), bh = 38;
    const bx = (VW - bw) / 2, by = 18;
    drawChamferBox(ctx, bx, by, bw, bh, 'rgba(35, 14, 52, 0.94)', '#e066ff', 8, 2.2);
    txtFit(ctx, sel.cheatBanner.text, VW / 2, by + 24, bw - 24, '#ffd24a', 'center', 14, 10);
  }
}

function drawKh47MissileObj(ctx, a) {
  if (a.trail.length > 1) { ctx.strokeStyle = 'rgba(255,140,50,0.65)'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of [...a.trail, a.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const s = proj(a.pos), s2 = proj(V.madd(a.pos, V.norm(a.vel), -12));
  if (s && s2) { ctx.strokeStyle = '#ff6a2a'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
}

function wrapTextLines(ctx, text, maxWidth, font) {
  if (font) ctx.font = font;
  const limit = Math.max(40, maxWidth || 300);
  const words = String(text || '').split(' ');
  const lines = [];
  let cur = '';
  const pushBroken = (token) => {
    let seg = '';
    for (let i = 0; i < token.length; i++) {
      const ch = token[i];
      if (seg && ctx.measureText(seg + ch).width > limit) {
        lines.push(seg);
        seg = ch;
      } else {
        seg += ch;
      }
    }
    return seg;
  };
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > limit) {
      if (cur) lines.push(cur);
      cur = ctx.measureText(w).width > limit ? pushBroken(w) : w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

function drawRadioComms(ctx, W) {
  if (!W || W.isMultiplayer) return;
  const r = W.radioCur;
  if (!r || W.over) return;
  const hudCompact = !!(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.hudCompact);
  // 좌측 기체 패널(끝 x=496)과 우측 무장 랙(시작 x=VW-436) 사이 안전 가용 폭 계산
  const leftEnd = 504, rightStart = VW - 444;
  const centerGap = rightStart - leftEnd;
  let boxW, bx;
  if (centerGap >= 340) {
    boxW = Math.min(680, centerGap);
    bx = leftEnd + (centerGap - boxW) / 2;
  } else {
    boxW = Math.min(640, Math.max(300, VW - 80));
    bx = (VW - boxW) / 2;
  }
  const lines = wrapTextLines(ctx, r.text, boxW - 40, '15px Consolas, monospace');
  const boxH = 44 + lines.length * 22;
  const by = centerGap >= 340
    ? Math.min(VH - 148, VH - boxH - 18)
    : (VH - (hudCompact ? 156 : 188) - boxH);

  ctx.save();
  ctx.fillStyle = 'rgba(6, 16, 12, 0.84)';
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.strokeStyle = r.col || '#7dff8a';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, boxW, boxH);

  // 좌측 송신자 컬러 바 및 주파수 파형 애니메이션
  ctx.fillStyle = r.col || '#7dff8a';
  ctx.fillRect(bx, by, 6, boxH);

  for (let i = 0; i < 5; i++) {
    const bh = 4 + Math.abs(Math.sin(W.t * 11 + i * 1.3)) * 10;
    ctx.fillRect(bx + 16 + i * 5, by + 18 - bh / 2, 3, bh);
  }

  const hasQueue = !!(W.radioQueue && W.radioQueue.length > 0);
  const qStr = hasQueue ? `NEXT +${W.radioQueue.length}  (배속/스킵: Tab)` : '';
  const qW = hasQueue ? Math.min(185, Math.ceil(measureTxtW(ctx, qStr, 11)) + 10) : 0;
  const headAvailW = Math.max(120, boxW - 64 - qW);
  const spkStr = `<< ${r.speaker} >>`;
  const spkW = Math.min(headAvailW * 0.62, Math.ceil(measureTxtW(ctx, spkStr, 15)));
  txtFit(ctx, spkStr, bx + 48, by + 23, spkW, r.col || '#7dff8a', 'left', 15, 10.5);
  if (r.role) {
    const roleW = Math.max(40, headAvailW - spkW - 12);
    txtFit(ctx, `[${r.role}]`, bx + 58 + spkW, by + 22, roleW, '#9ab8a8', 'left', 12, 9);
  }
  if (hasQueue) {
    txtFit(ctx, qStr, bx + boxW - 14, by + 22, qW, '#789', 'right', 11, 8.5);
  }

  lines.forEach((ln, idx) => {
    txtFit(ctx, ln, bx + 20, by + 46 + idx * 21, boxW - 40, '#f2f7f4', 'left', 15, 11);
  });
  ctx.restore();
}

function renderStoryScene(ctx, story, W, view) {
  VW = view.w; VH = view.h;
  story.hits = [];
  const ms = (W && W.mission) || 1;
  const S = (typeof SCENARIO !== 'undefined' && SCENARIO[ms]) ? SCENARIO[ms] : { title: `MISSION ${ms}`, subtitle: '' };
  const isOutro = story.kind === 'outro';
  const list = story.lines || [];
  const curIdx = clamp(story.idx || 0, 0, Math.max(0, list.length - 1));
  const cur = list[curIdx] || { speaker: 'SYSTEM', role: '', col: '#7dff8a', text: '' };

  // 마지막 타이틀("The Unsung Aces, The End.") 및 SP 캠페인 오프닝 타이틀 카드(Studio ACT&FINDER present 등)를 검은 화면 중앙에 순서대로 표시
  if (cur.isFinalTitle || cur.speaker === '타이틀' || /^게임 타이틀/.test(cur.speaker)) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, VW, VH);
    const alpha = clamp((story.lineT || 0) / 0.85, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    const isMainTitle = cur.speaker === '게임 타이틀 3' || cur.speaker === '타이틀';
    const tCol = isMainTitle ? '#ffd24a' : '#d8ecff';
    const fontSize = Math.round(Math.min(VW, VH) * (isMainTitle ? 0.056 : 0.038));
    const cardRows = String(cur.text || '').split('\n');
    if (cardRows.length > 1) {
      // 엔딩 크레딧 카드: 여러 줄 중앙 정렬 (첫 줄이 '·' 없는 소제목이면 금색)
      const rowFs = Math.round(Math.min(VW, VH) * 0.034);
      const rowLh = Math.round(rowFs * 1.62);
      const y0 = VH / 2 - ((cardRows.length - 1) * rowLh) / 2;
      cardRows.forEach((row, ri) => {
        const isHead = ri === 0 && row.indexOf('·') < 0;
        txtFit(ctx, row, VW / 2, y0 + ri * rowLh, VW * 0.86, isHead ? '#ffd24a' : tCol, 'center', rowFs, 10);
      });
    } else {
      txt(ctx, cur.text, VW / 2, VH / 2, tCol, 'center', fontSize);
    }
    if (story.kind === 'sp_prologue') {
      txt(ctx, '[Space / 클릭] 다음 ▶   |   [Enter] 프롤로그 스킵', VW / 2, VH - 36, 'rgba(180, 210, 230, 0.45)', 'center', 13);
    }
    ctx.restore();
    story.hits.push({ x: 0, y: 0, w: VW, h: VH, act: 'next' });
    return;
  }

  // 배경 전술 콘솔 그리드
  ctx.fillStyle = isOutro ? '#050b10' : '#050d08';
  ctx.fillRect(0, 0, VW, VH);

  ctx.strokeStyle = isOutro ? 'rgba(70, 150, 210, 0.12)' : 'rgba(80, 200, 120, 0.12)';
  ctx.lineWidth = 1;
  const step = 48, off = (story.t * 12) % step;
  for (let x = -off; x < VW; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
  for (let y = -off; y < VH; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

  // 메인 브리핑/디브리핑 프레임
  const padX = Math.max(40, (VW - 920) / 2), padY = Math.max(32, (VH - 600) / 2);
  const fw = VW - padX * 2, fh = VH - padY * 2;

  ctx.fillStyle = 'rgba(10, 20, 16, 0.94)';
  ctx.fillRect(padX, padY, fw, fh);
  ctx.strokeStyle = isOutro ? '#6cf' : '#7dff8a';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(padX, padY, fw, fh);

  // 상단 헤더: 작전명 & 서브타이틀
  const headCol = isOutro ? '#6cf' : '#7dff8a';
  const hasAcTag = !!(W && W.player && W.player.ac);
  const rightTagW = hasAcTag ? Math.min(310, Math.floor(fw * 0.36)) : 0;
  const titleMaxW = Math.max(220, fw - 64 - rightTagW);
  txtFit(ctx, isOutro ? `MISSION ${ms} DEBRIEFING & EPILOGUE` : `TACTICAL BRIEFING — ${S.title}`, padX + 28, padY + 38, titleMaxW, headCol, 'left', 22, 13);
  txtFit(ctx, S.subtitle || '', padX + 28, padY + 62, fw - 56, '#9bc', 'left', 14, 10);
  if (hasAcTag) {
    txtFit(ctx, `배정 기체: ${W.player.ac.name}  |  콜사인: 와스프 2 (STRAY)`, padX + fw - 28, padY + 38, rightTagW, '#ffd24a', 'right', 14, 9.5);
  }
  ctx.beginPath(); ctx.moveTo(padX + 20, padY + 76); ctx.lineTo(padX + fw - 20, padY + 76);
  ctx.strokeStyle = 'rgba(120, 200, 150, 0.35)'; ctx.lineWidth = 1; ctx.stroke();

  // 이전 대사 로그 영역 (최근 5줄 표시)
  const curBoxY = padY + fh - 215, curBoxH = 140;
  const logStart = Math.max(0, curIdx - 4);
  let ly = padY + 106;
  for (let i = logStart; i < curIdx; i++) {
    const it = list[i];
    if (ly > curBoxY - 22) break;
    ctx.globalAlpha = 0.42 + 0.12 * (i - logStart);
    txtFit(ctx, `[${it.speaker}]`, padX + 32, ly, 126, it.col || '#8ab', 'left', 13, 9);
    const wrapped = wrapTextLines(ctx, it.text, fw - 196, '13px Consolas, monospace');
    wrapped.forEach((ln, k) => {
      if (ly + k * 18 < curBoxY - 10) {
        txtFit(ctx, ln, padX + 165, ly + k * 18, fw - 196, '#c8d8d0', 'left', 13, 10);
      }
    });
    ly += wrapped.length * 18 + 12;
  }
  ctx.globalAlpha = 1;

  // 현재 대사 메인 창 (하단 고정)
  ctx.fillStyle = 'rgba(16, 34, 26, 0.96)';
  ctx.fillRect(padX + 24, curBoxY, fw - 48, curBoxH);
  ctx.strokeStyle = cur.col || headCol;
  ctx.lineWidth = 2;
  ctx.strokeRect(padX + 24, curBoxY, fw - 48, curBoxH);

  ctx.fillStyle = cur.col || headCol;
  ctx.fillRect(padX + 24, curBoxY, 8, curBoxH);

  // 화자 이름 & 직책 배지
  const pageStr = `${curIdx + 1} / ${list.length}`;
  const pageW = Math.ceil(measureTxtW(ctx, pageStr, 14)) + 16;
  const spkLabel = `■ ${cur.speaker}`;
  const spkMaxW = Math.max(120, fw - 110 - pageW);
  const spkUsedW = Math.min(spkMaxW * 0.65, Math.ceil(measureTxtW(ctx, spkLabel, 20)));
  txtFit(ctx, spkLabel, padX + 46, curBoxY + 34, spkUsedW, cur.col || '#fff', 'left', 20, 12);
  if (cur.role) {
    const roleMaxW = Math.max(50, spkMaxW - spkUsedW - 14);
    txtFit(ctx, `— ${cur.role}`, padX + 58 + spkUsedW, curBoxY + 33, roleMaxW, '#9ab8a8', 'left', 14, 9.5);
  }
  txt(ctx, pageStr, padX + fw - 44, curBoxY + 32, '#8ab', 'right', 14);

  // 타이핑 효과 (초당 42자)
  const chars = Math.floor((story.lineT || 0) * 45);
  const shownText = cur.text.slice(0, chars);
  const curLines = wrapTextLines(ctx, shownText, fw - 104, '17px Consolas, monospace');
  curLines.slice(0, 3).forEach((ln, idx) => {
    txtFit(ctx, ln, padX + 48, curBoxY + 70 + idx * 24, fw - 104, '#ffffff', 'left', 17, 12);
  });

  // 하단 조작 버튼 바
  const btnY = padY + fh - 56, btnH = 38;
  const b1W = Math.min(240, Math.floor((fw - 240) / 2)), b2W = b1W, gap = 14;
  const b2X = padX + fw - 24 - b2W, b1X = b2X - gap - b1W;

  txtFit(ctx, story.auto ? 'AUTO PLAY: ON (A키 토글)' : 'AUTO PLAY: OFF (A키 토글)', padX + 28, btnY + 24, Math.max(120, b1X - padX - 36), story.auto ? '#7dff8a' : '#889', 'left', 13, 9.5);

  ctx.fillStyle = 'rgba(40, 85, 60, 0.88)'; ctx.fillRect(b1X, btnY, b1W, btnH);
  ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 1.8; ctx.strokeRect(b1X, btnY, b1W, btnH);
  const isLast = curIdx >= list.length - 1 && chars >= cur.text.length;
  txtFit(ctx, isLast ? (isOutro ? '[Space/클릭] 디브리핑 통계 보기 ▶' : '[Space/클릭] 작전 출격 ▶') : '[Space/클릭] 다음 대사 ▶', b1X + b1W / 2, btnY + 24, b1W - 14, '#fff', 'center', 13, 9.5);
  story.hits.push({ x: b1X, y: btnY, w: b1W, h: btnH, act: 'next' });

  ctx.fillStyle = 'rgba(70, 50, 45, 0.85)'; ctx.fillRect(b2X, btnY, b2W, btnH);
  ctx.strokeStyle = '#ff9a6a'; ctx.lineWidth = 1.8; ctx.strokeRect(b2X, btnY, b2W, btnH);
  txtFit(ctx, isOutro ? '[Enter] 스킵 → 결과 화면' : '[Enter] 브리핑 스킵 → 즉시 출격', b2X + b2W / 2, btnY + 24, b2W - 14, '#ffd2a8', 'center', 13, 9.5);
  story.hits.push({ x: b2X, y: btnY, w: b2W, h: btnH, act: 'skip' });
}

function drawMission45Hud(ctx, W) {
  if (W.mission !== 5.5) return;
  const P = W.player, pal = P.pal, C = MISSION45;
  if (!P.alive) return;

  // 상단 보조 거리 안내
  if (W.b61Dropped && !W.b61Detonated) {
    const dBlast = V.dist(P.pos, W.b61ImpactPos || C.targetPos) / 1000;
    const safe = dBlast >= C.lethalRadius / 1000;
    txt(ctx, `☢ DETONATION T-${Math.max(0, W.b61DetonationT).toFixed(1)}s  |  폭심지 이격거리: ${dBlast.toFixed(2)}km / 안전반경 ${(C.lethalRadius / 1000).toFixed(1)}km ${safe ? '[SAFE]' : '[DANGER — TURN SOUTH & AB!]'}`, VW / 2, 148, safe ? '#7dff8a' : '#ff3a3a', 'center', 20);
  } else if (W.phase === 'RTB' || W.phase === 'ABORT_RTB') {
    const dCar = V.dist(P.pos, C.carrierPos) / 1000;
    txt(ctx, `귀환 목표: 남쪽 PTOS 엔터프라이즈 (${dCar.toFixed(1)}km) — 고도·속도를 줄이고 기어(G)를 내려 갑판에 착함하십시오`, 20, 46, '#7dff8a', 'left', 13);
  } else if (W.silo) {
    const dTgt = V.dist(P.pos, W.silo.pos) / 1000;
    txt(ctx, `표적 거리: ${dTgt.toFixed(1)}km (38km 이내 EAM 수신)  |  근접 레이더 스캔 반경: 17.5km (M키 전술지도 확인)`, 20, 46, '#9cf', 'left', 13);
  }

  // 35자리 EAM 신관 활성화 패널 (중앙 상단/하단 시인성 좋은 전술 콘솔)
  if (!pal || W.b61Dropped) return;
  if (!pal.active && !pal.armed && !pal.lockedOut) return;

  const boxW = Math.min(670, VW - 32), boxH = 112;
  const bx = (VW - boxW) / 2, by = VH - 258;
  const borderCol = pal.lockedOut ? '#ff3a3a' : pal.armed ? '#ff4a4a' : pal.isNeutral ? '#7dff8a' : '#ffaa44';

  ctx.save();
  drawChamferBox(ctx, bx, by, boxW, boxH, 'rgba(6, 18, 14, 0.92)', borderCol, 10, 2.2);

  if (pal.lockedOut) {
    txtFit(ctx, '■ B61-12 PAL SYSTEM — PERMANENT LOCKOUT (3/3 FAILED)', bx + 20, by + 30, boxW - 40, '#ff3a3a', 'left', 16, 11);
    txtFit(ctx, '신관이 영구 잠금되어 핵 투하가 불가능합니다. 즉시 남쪽 PTOS 엔터프라이즈로 복귀하여 착함하십시오.', bx + 20, by + 64, boxW - 40, '#ffd2a8', 'left', 13, 9.5);
  } else if (pal.armed) {
    txtFit(ctx, `■ B61-12 THERMONUCLEAR WEAPON ARMED — DROP WINDOW: ${pal.dropTimer.toFixed(1)}s`, bx + 20, by + 30, boxW - 40, '#ff3a3a', 'left', 17, 11);
    txtFit(ctx, '신관 활성화 완료! 목표 복합단지 9.5km 이내에서 좌클릭으로 즉시 투하하십시오! (시간 초과 시 신관 재잠금)', bx + 20, by + 60, boxW - 40, '#fff', 'left', 13, 9.5);
    const barW = boxW - 40, frac = clamp(pal.dropTimer / C.palDropWindow, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(bx + 20, by + 76, barW, 12);
    ctx.fillStyle = '#ff3a3a'; ctx.fillRect(bx + 20, by + 76, barW * frac, 12);
  } else {
    txtFit(ctx, `■ EAM 35-CHARACTER PAL AUTHENTICATION [실패 ${pal.failCount}/3]`, bx + 20, by + 26, boxW * 0.58, '#ffd24a', 'left', 14, 10);
    txtFit(ctx, `입력 시간제한 없음 (활성화 후 ${C.palDropWindow}s 내 투하)`, bx + boxW - 20, by + 26, boxW * 0.36, '#8de4ff', 'right', 12, 9);

    // 35자리 코드 표시 (패널 폭에 맞춰 문자 간격 자동 스케일)
    const code = pal.code;
    const idx = pal.typedLen;
    const stepX = Math.min(17.5, (boxW - 44) / Math.max(1, code.length));
    let cx = bx + 22;
    const cy = by + 58;
    ctx.font = `bold ${Math.max(12, Math.min(17, Math.floor(stepX)))}px Consolas, monospace`;
    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      if (i < idx) {
        ctx.fillStyle = '#7dff8a';
      } else if (i === idx) {
        ctx.fillStyle = 'rgba(255, 220, 60, 0.28)';
        ctx.fillRect(cx - 2, cy - 16, Math.max(10, stepX - 4), 22);
        ctx.fillStyle = '#ffea4a';
      } else {
        ctx.fillStyle = 'rgba(200, 220, 210, 0.32)';
      }
      ctx.textAlign = 'left';
      ctx.fillText(ch, cx, cy);
      cx += stepX;
    }

    const statusStr = P.wsel !== 5
      ? '⚠ 5번 키를 눌러 B61-12 무장을 먼저 선택하십시오!'
      : pal.isNeutral
        ? `✓ 조작 중립 유지 중 — 다음 입력 키: [ ${code[idx] === '-' ? '- (또는 자동 건너뜀)' : code[idx]} ] (${idx}/35)`
        : '⚠ 조작 중립 필요! 조종간(W/A/S/D/화살표)에서 손을 떼고 수평 비행을 유지해야 코드가 입력됩니다!';
    txtFit(ctx, statusStr, bx + 20, by + 92, boxW - 40, pal.isNeutral ? '#7dff8a' : '#ffaa44', 'left', 12, 9);
  }
  ctx.restore();
}

function drawAasObj(ctx, W, aas) {
  if (!aas || !aas.alive) return;
  const dCam = V.dist(CAM.pos, aas.pos), fog = Math.min(0.68, dCam / 110000);
  const toW = (q) => aasToWorld(aas, q);
  const hullCol = [226, 233, 242], bellyCol = [160, 172, 186], accentCol = [68, 122, 184];

  // 고증 1.1km 전폭 전익기(Flying Wing, x: -550m ~ +550m, 앞뒤 코드 길이 ~210m) 상면 및 하면 폴리곤
  const wingPanels = [
    [[0, 14, 115], [-140, 16, 25], [-140, 10, -82], [0, 13, -68]],
    [[0, 14, 115], [140, 16, 25],  [140, 10, -82],  [0, 13, -68]],
    [[-140, 16, 25], [-340, 8, -8], [-340, 5, -70], [-140, 10, -82]],
    [[140, 16, 25],  [340, 8, -8],  [340, 5, -70],  [140, 10, -82]],
    [[-340, 8, -8],  [-550, 2, -28], [-530, 0, -56], [-340, 5, -70]],
    [[340, 8, -8],   [550, 2, -28],  [530, 0, -56],  [340, 5, -70]],
  ];
  for (const pts of wingPanels) {
    poly(ctx, pts.map(toW), rgb(hullCol, 0.96, fog), 'rgba(60,75,90,0.45)');
    poly(ctx, pts.map((p) => toW([p[0], -p[1] - 8, p[2]])), rgb(bellyCol, 0.65, fog), 'rgba(40,50,60,0.4)');
  }
  // 중앙 동체 하부 코어 하우징 & 기수 TLS 레이저 유닛
  poly(ctx, [[0, -4, 118], [-36, -18, 52], [36, -18, 52]].map(toW), rgb(accentCol, 0.9, fog));
  poly(ctx, [[-45, -14, 24], [45, -14, 24], [40, -34, -48], [-40, -34, -48]].map(toW), rgb([120, 132, 148], 0.75, fog));

  // 주익 하부 MQ-101 무인기 사출 도킹 베이 8개소 (무인기 사출 직후 오렌지색 발광)
  if (typeof AAS_SPEC !== 'undefined' && AAS_SPEC.uav && AAS_SPEC.uav.bayOffsets) {
    const bayActive = (aas.bayGlowT || 0) > 0;
    for (const bOff of AAS_SPEC.uav.bayOffsets) {
      const bPos = toW(bOff);
      const bs = proj(bPos);
      if (bs) {
        ctx.fillStyle = bayActive ? 'rgba(255, 120, 30, 0.92)' : 'rgba(55, 70, 88, 0.85)';
        ctx.fillRect(bs[0] - 4, bs[1] - 2, 8, 4);
      }
    }
  }

  // 주 프로펠러 2기(반경 34m) & 보조 프로펠러 6기(반경 22m) 회전 블레이드 및 동체 하부 코어 렌더링
  for (const part of aas.parts) {
    const pPos = part.pos;
    if (part.partType === 'bellyCore') {
      if (part.alive) {
        const s = proj(pPos);
        if (s) {
          const g = ctx.createRadialGradient(s[0], s[1], 3, s[0], s[1], 32);
          g.addColorStop(0, 'rgba(255, 245, 190, 1)');
          g.addColorStop(0.5, 'rgba(255, 60, 30, 0.88)');
          g.addColorStop(1, 'rgba(255, 0, 0, 0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s[0], s[1], 32, 0, 7); ctx.fill();
        }
      }
      continue;
    }
    const rad = part.partType === 'mainProp' ? 34 : 22;
    if (part.alive) {
      const ang0 = aas.t * (part.partType === 'mainProp' ? 10 : 14) + part.id;
      for (let b = 0; b < 4; b++) {
        const a = ang0 + (b * Math.PI) / 2;
        const tip = V.add(pPos, V.add(V.mul(aas.r, Math.cos(a) * rad), V.mul(aas.u, Math.sin(a) * rad)));
        const s0 = proj(pPos), s1 = proj(tip);
        if (s0 && s1) {
          ctx.strokeStyle = part.partType === 'mainProp' ? 'rgba(220,245,255,0.88)' : 'rgba(200,225,240,0.78)';
          ctx.lineWidth = part.partType === 'mainProp' ? 3.5 : 2.2;
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        }
      }
    } else {
      const s0 = proj(pPos);
      if (s0) {
        ctx.fillStyle = part.regenTimer > 0 ? 'rgba(255,140,30,0.78)' : 'rgba(45,45,45,0.8)';
        ctx.beginPath(); ctx.arc(s0[0], s0[1], 11, 0, 7); ctx.fill();
      }
    }
  }

  // 전방 60° TLS 조준선(CHARGE) 및 고출력 레이저 빔(FIRE) 렌더링
  const tls = aas.tls;
  if (tls && (tls.state === 'CHARGE' || tls.state === 'FIRE')) {
    const p0 = aasToWorld(aas, AAS_SPEC.tls.relPos);
    const p1 = V.madd(p0, tls.aimDir, AAS_SPEC.tls.range);
    const cp = clipBeam2D(p0, p1);
    if (cp) {
      const s0 = cp[0], s1 = cp[1];
      ctx.save();
      if (tls.state === 'CHARGE') {
        ctx.strokeStyle = 'rgba(255, 30, 80, 0.72)'; ctx.lineWidth = 3.5;
        ctx.setLineDash([14, 8]);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(255, 20, 90, 0.45)'; ctx.lineWidth = 26;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 110, 160, 0.88)'; ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function drawTorpedoObj(ctx, t) {
  if (t.trail && t.trail.length > 1) {
    ctx.strokeStyle = t.state === 'WATER' ? 'rgba(160, 240, 255, 0.82)' : 'rgba(220, 230, 240, 0.55)';
    ctx.lineWidth = t.state === 'WATER' ? 3.2 : 1.8;
    ctx.beginPath();
    let first = true;
    for (const p of [...t.trail, t.pos]) {
      const q = proj([p[0], t.state === 'WATER' ? 0.5 : p[1], p[2]]);
      if (!q) { first = true; continue; }
      first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]);
      first = false;
    }
    ctx.stroke();
  }
  const drawPos = [t.pos[0], t.state === 'WATER' ? 0.8 : t.pos[1], t.pos[2]];
  const s = proj(drawPos);
  if (!s) return;
  if (t.chute && t.state === 'AIR') {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(s[0], s[1] - 10, 7, Math.PI, 0); ctx.stroke();
  }
  ctx.fillStyle = t.locked ? '#3f3' : '#5cf';
  ctx.beginPath(); ctx.arc(s[0], s[1], 4, 0, 7); ctx.fill();
  txt(ctx, `${t.name}${t.state === 'WATER' ? (t.locked ? ' [HOMING]' : ' [SEARCH]') : ''}`, s[0], s[1] - 10, t.locked ? '#7dff8a' : '#8de4ff', 'center', 10);
}

function drawSubmarineObj(ctx, W, sub) {
  if (!sub || !sub.alive) return;
  const toW = (rel) => subToWorld(sub, rel);
  const dCam = V.dist(CAM.pos, sub.pos), fog = Math.min(0.68, dCam / 100000);

  if (sub.submerged && sub.previewPos) {
    const pp = sub.previewPos;
    const ps = proj([pp[0], 2, pp[2]]);
    if (ps) {
      const pulseR = 22 + Math.sin(W.t * 10) * 8;
      ctx.save();
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(ps[0], ps[1], pulseR, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ps[0] - 32, ps[1]); ctx.lineTo(ps[0] + 32, ps[1]); ctx.moveTo(ps[0], ps[1] - 32); ctx.lineTo(ps[0], ps[1] + 32); ctx.stroke();
      txt(ctx, `★ ALICORN SURFACING POINT (${Math.ceil(sub.cycleTimer)}s)`, ps[0], ps[1] - pulseR - 10, '#ffd24a', 'center', 13);
      ctx.restore();
    }
  }

  if (sub.submerged) {
    // 아직 위치가 최종 확정되지 않은 1페이즈 탐색 단계에서는 알리콘의 실제 위치 대신 해수면 위의 광역 탐색 원만 표시!
    if (!sub.detected) {
      const sc = sub.searchCenter || sub.pos;
      const sr = sub.searchR || 16000;
      ctx.save();
      ctx.strokeStyle = 'rgba(95, 235, 255, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([16, 10]);
      ctx.beginPath();
      let pen = false;
      for (let k = 0; k <= 64; k++) {
        const ang = (k / 64) * Math.PI * 2;
        const wp = [sc[0] + Math.cos(ang) * sr, 2.0, sc[2] + Math.sin(ang) * sr];
        const sp = proj(wp);
        if (!sp) { pen = false; continue; }
        pen ? ctx.lineTo(sp[0], sp[1]) : ctx.moveTo(sp[0], sp[1]);
        pen = true;
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const cs = proj([sc[0], 25, sc[2]]);
      if (cs) {
        const dk = (V.dist(sc, W.player.pos) / 1000).toFixed(1);
        ctx.strokeStyle = '#6ef2b8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cs[0], cs[1], 14, 0, 7); ctx.stroke();
        txt(ctx, `[ASW SEARCH ZONE] 중심 거리 ${dk}km · 반경 ${(sr / 1000).toFixed(1)}km`, cs[0], cs[1] - 22, '#6ef2b8', 'center', 13);
        txt(ctx, sr > (MISSION7.searchCenteredR || 3800) ? '초계기 호위로 범위를 좁히고 저속·저공 자기탐색장치로 위치를 확정하라' : '포위망 수렴 완료! 원 중심부에서 저속·저공 비행으로 위치를 확정하라!', cs[0], cs[1] + 28, '#ffd24a', 'center', 12);
      }
      ctx.restore();
      return;
    }

    const surfPos = [sub.pos[0], 1, sub.pos[2]];
    const s = proj(surfPos);
    if (s) {
      const r1 = 16 + ((W.t * 28) % 36);
      ctx.save();
      ctx.strokeStyle = 'rgba(90, 225, 255, 0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s[0], s[1], r1, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(s[0], s[1], 8, 0, 7); ctx.stroke();
      const dk = (V.dist(surfPos, W.player.pos) / 1000).toFixed(1);
      const hpStr = sub.phase === 1 ? `HULL ${Math.ceil(sub.submergedHp)}/${sub.submergedHpMax}HP` : `SURFACING IN ${Math.ceil(sub.cycleTimer)}s`;
      txt(ctx, `[SONAR CONTACT: ALICORN] ${dk}km · ${hpStr}`, s[0], s[1] - 26, '#5cf', 'center', 12);
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(80, 230, 255, 0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    let first = true;
    for (let k = 0; k <= 36; k++) {
      const ang = (k / 36) * Math.PI * 2;
      const wp = [sub.pos[0] + Math.cos(ang) * TORPEDO_SPEC.acqRadius, 1.5, sub.pos[2] + Math.sin(ang) * TORPEDO_SPEC.acqRadius];
      const sp = proj(wp);
      if (!sp) { first = true; continue; }
      first ? ctx.moveTo(sp[0], sp[1]) : ctx.lineTo(sp[0], sp[1]);
      first = false;
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  const hullCol = [54, 62, 74], deckCol = [42, 48, 56], trimCol = [85, 102, 122];

  const hullPolys = [
    [[0, 2, 245], [-26, 2, 160], [-32, 2, -160], [-18, 2, -245], [18, 2, -245], [32, 2, -160], [26, 2, 160]],
    [[0, 12, 235], [-22, 12, 155], [-26, 12, -155], [-14, 12, -235], [14, 12, -235], [26, 12, -155], [22, 12, 155]],
  ];
  poly(ctx, hullPolys[0].map(toW), rgb(hullCol, 0.75, fog), 'rgba(30,40,50,0.6)');
  poly(ctx, hullPolys[1].map(toW), rgb(deckCol, 0.92, fog), 'rgba(90,110,130,0.5)');

  poly(ctx, [[-12, 12.3, 185], [12, 12.3, 185], [12, 12.3, -195], [-12, 12.3, -195]].map(toW), rgb(trimCol, 0.85, fog));

  poly(ctx, [[14, 12, 55], [23, 12, 55], [21, 28, 10], [15, 28, 10]].map(toW), rgb([68, 78, 92], 0.95, fog));
  poly(ctx, [[14, 12, 55], [15, 28, 10], [15, 28, -45], [14, 12, -55]].map(toW), rgb([62, 72, 86], 0.9, fog));

  for (const part of sub.parts) {
    if (part.partType === 'ballast') {
      const bCol = part.alive ? [235, 125, 40] : [35, 35, 38];
      const r0 = part.relPos;
      const box = [
        [r0[0] - 6, r0[1], r0[2] + 24],
        [r0[0] + 6, r0[1], r0[2] + 24],
        [r0[0] + 6, r0[1] + 6, r0[2] - 24],
        [r0[0] - 6, r0[1] + 6, r0[2] - 24],
      ].map(toW);
      poly(ctx, box, rgb(bCol, 0.95, fog));
    }
  }

  if ((sub.cannonPitch || 0) > 0.5 || sub.phase === 3) {
    const pitchRad = (sub.cannonPitch || 38) * D2R;
    const baseRel = [0, 14, -35];
    const bLen = 135;
    const tipRel = [0, 14 + Math.sin(pitchRad) * bLen, -35 + Math.cos(pitchRad) * bLen];

    poly(ctx, [[-14, 12, 5], [14, 12, 5], [12, 26, -70], [-12, 26, -70]].map(toW), rgb([95, 45, 55], 0.95, fog));

    const pBase = toW(baseRel), pTip = toW(tipRel);
    const s0 = proj(pBase), s1 = proj(pTip);
    if (s0 && s1) {
      ctx.save();
      ctx.strokeStyle = 'rgb(140, 155, 175)'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      ctx.strokeStyle = '#ff3a5a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      ctx.restore();
    }
  }

  const RGSPEC = MISSION7.aaRailgun;
  for (const rg of sub.parts) {
    if (rg.wpnKind === 'railgun' && rg.alive && rg.rgState === 'CHARGE' && rg.rgAimDir) {
      const p0 = [rg.pos[0], rg.pos[1] + 3, rg.pos[2]];
      const p1 = V.madd(p0, rg.rgAimDir, RGSPEC.range);
      const cp = clipBeam2D(p0, p1);
      if (cp) {
        const s0 = cp[0], s1 = cp[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 35, 70, 0.82)';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([12, 7]);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }
}

function drawMission7MadHud(ctx, W) {
  if (W.mission !== 8 || !W.sub || !W.sub.alive || W.sub.detected || W.sub.phase !== 1) return;
  const P = W.player, C = MISSION7;
  if (!P || !P.alive || P.onGround) return;

  const spdKt = V.len(P.vel) * 1.944;
  const altM = P.pos[1];
  const altOk = altM <= (C.madMaxAlt || 450);
  const spdOk = spdKt <= (C.madMaxSpdKt || 340);
  const envOk = altOk && spdOk;
  const sig = P.madSignal || 0;
  const holdFrac = clamp((P.madHoldT || 0) / (C.madConfirmHoldT || 2.2), 0, 1);

  const boxW = Math.min(480, VW - 32), boxH = 88;
  const bx = (VW - boxW) / 2, by = VH - 252;
  const bCol = !P.madActive ? '#788' : !envOk ? '#ffaa44' : sig > 0.65 ? '#ff3a5a' : sig > 0.15 ? '#ffd24a' : '#6ef2b8';

  ctx.save();
  drawChamferBox(ctx, bx, by, boxW, boxH, 'rgba(6, 18, 22, 0.88)', bCol, 8, 1.8);
  txtFit(ctx, `■ MAD 자기탐색장치 [${P.madActive ? 'ONLINE' : 'STANDBY'} — L키]`, bx + 14, by + 20, boxW * 0.56, bCol, 'left', 13, 9);
  txtFit(ctx, `고도 ${altM.toFixed(0)}/${C.madMaxAlt || 450}m · 속도 ${spdKt.toFixed(0)}/${C.madMaxSpdKt || 340}kt`, bx + boxW - 14, by + 20, boxW * 0.38, envOk ? '#7dff8a' : '#ff8a6a', 'right', 12, 8.5);

  if (!P.madActive) {
    txtFit(ctx, '자기탐색장치가 대기 상태입니다. L키를 눌러 센서를 가동하십시오.', bx + boxW / 2, by + 54, boxW - 28, '#9ab', 'center', 13, 9.5);
  } else if (!envOk) {
    const why = !altOk && !spdOk ? '고도와 속도를 모두 낮추십시오' : !altOk ? '해수면 위 450m 이하로 고도를 낮추십시오' : '340kt 이하로 속도를 줄이십시오';
    txtFit(ctx, `⚠ 자기장 측정 불가 — ${why}`, bx + boxW / 2, by + 54, boxW - 28, '#ffaa44', 'center', 13, 9.5);
  } else {
    // 오실로스코프 자기장 파형 그래프 렌더링
    const gx = bx + 16, gy = by + 48, gw = Math.min(260, Math.floor(boxW * 0.55)), gh = 26;
    ctx.fillStyle = 'rgba(0, 12, 16, 0.75)';
    ctx.fillRect(gx, gy - gh / 2, gw, gh);
    ctx.strokeStyle = 'rgba(110, 240, 185, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(gx, gy - gh / 2, gw, gh);

    ctx.strokeStyle = sig > 0.65 ? '#ff3a5a' : sig > 0.2 ? '#ffd24a' : '#7dff8a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    const freq = 0.08 + sig * 0.28;
    const amp = 2.0 + sig * (gh * 0.45);
    for (let x = 0; x <= gw; x += 3) {
      const env = Math.sin((x / gw) * Math.PI);
      const y = gy + Math.sin(x * freq - W.t * (8 + sig * 28)) * amp * env;
      x === 0 ? ctx.moveTo(gx + x, y) : ctx.lineTo(gx + x, y);
    }
    ctx.stroke();

    const pct = Math.round(sig * 100);
    const pbX = gx + gw + 14, pbY = gy + 5, pbW = boxW - (gx - bx) - gw - 28, pbH = 8;
    txtFit(ctx, `자기 이상 감도: ${pct}%`, pbX, gy - 3, pbW, bCol, 'left', 12, 9);
    // 최종 확정 게이지 바
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(pbX, pbY, pbW, pbH);
    ctx.fillStyle = '#ff3a5a'; ctx.fillRect(pbX, pbY, pbW * holdFrac, pbH);
  }
  ctx.restore();
}

function projectWithOffscreenArrow(worldPos) {
  const c = toCam(worldPos);
  if (c[2] >= 1) {
    const s = toScr(c);
    if (s[0] >= 48 && s[0] <= VW - 48 && s[1] >= 48 && s[1] <= VH - 48) {
      return { x: s[0], y: s[1], onScreen: true };
    }
  }
  // 화면 밖이거나 카메라 뒤쪽일 때 화면 가장자리 방향 지시 좌표 계산
  const dx = c[0], dy = -c[1];
  const ang = Math.atan2(dy, dx);
  const margin = 72;
  const hw = VW / 2 - margin, hh = VH / 2 - margin;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const scale = Math.min(
    Math.abs(ca) > 1e-4 ? hw / Math.abs(ca) : 1e9,
    Math.abs(sa) > 1e-4 ? hh / Math.abs(sa) : 1e9
  );
  return {
    x: VW / 2 + ca * scale,
    y: VH / 2 + sa * scale,
    onScreen: false,
    ang,
  };
}

function measureAndWrapTutorialLines(ctx, text, maxW, font) {
  if (!text) return { lines: [], maxLineW: 0 };
  const lines = wrapTextLines(ctx, text, maxW, font);
  ctx.font = font;
  let maxLineW = 0;
  for (const ln of lines) {
    const w = ctx.measureText(ln).width;
    if (w > maxLineW) maxLineW = w;
  }
  return { lines, maxLineW };
}

function drawTutorialPointerRing(ctx, tx, ty, r, col, label, subLabel, cardX, cardY, offScreenAng) {
  ctx.save();
  if (offScreenAng != null) {
    // 화면 밖 표적: 가장자리 방향 지시 화살표 + 경고 링
    ctx.translate(tx, ty);
    ctx.rotate(offScreenAng);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(tx, ty, 22, 0, 7); ctx.stroke();
  } else {
    // 화면 내 표적: 회전/맥동하는 전술 포인터 링 + 코너 브래킷
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(tx, ty, r, 0, 7); ctx.stroke();
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(tx, ty, r + 9, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }

  // 튜토리얼 카드에서 포인터로 이어지는 지시선(Leader Line)
  if (cardX != null && cardY != null) {
    const dx = tx - cardX, dy = ty - cardY;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > r + 24) {
      const ex = tx - (dx / dist) * (r + 10);
      const ey = ty - (dy / dist) * (r + 10);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.moveTo(cardX, cardY);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(ex, ey, 4, 0, 7); ctx.fill();
    }
  }

  if (label) {
    const maxBoxW = Math.min(500, VW - 32);
    const mainM = measureAndWrapTutorialLines(ctx, label, maxBoxW - 28, '13px Consolas, monospace');
    const subM = measureAndWrapTutorialLines(ctx, subLabel, maxBoxW - 28, '11px Consolas, monospace');
    const bw = Math.min(maxBoxW, Math.max(160, Math.ceil(Math.max(mainM.maxLineW, subM.maxLineW)) + 28));
    const bh = 12 + mainM.lines.length * 17 + (subM.lines.length ? subM.lines.length * 15 + 4 : 0);

    const preferAbove = ty - r - 12 - bh >= 16;
    const rawBoxY = preferAbove ? (ty - r - 12 - bh) : (ty + r + 14);
    const boxY = clamp(rawBoxY, 14, VH - bh - 14);
    const lx = clamp(tx, bw / 2 + 14, VW - bw / 2 - 14);

    drawChamferBox(ctx, lx - bw / 2, boxY, bw, bh, 'rgba(6, 16, 20, 0.92)', col, 5, 1.6);
    let curY = boxY + 16;
    for (const ln of mainM.lines) {
      txt(ctx, ln, lx, curY, col, 'center', 13);
      curY += 17;
    }
    for (const sln of subM.lines) {
      txt(ctx, sln, lx, curY, '#fff', 'center', 11);
      curY += 15;
    }
  }
  ctx.restore();
}

function drawTutorialBoxHighlight(ctx, x, y, w, h, col, label, cardX, cardY, labelPos) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.8;
  ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
  ctx.setLineDash([8, 5]);
  ctx.strokeRect(x - 10, y - 10, w + 20, h + 20);
  ctx.setLineDash([]);

  const tx = x + w / 2, ty = y;
  if (cardX != null && cardY != null) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(cardX, cardY);
    ctx.lineTo(tx, ty - 10);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (label) {
    const maxBoxW = Math.min(480, VW - 32);
    const mainM = measureAndWrapTutorialLines(ctx, label, maxBoxW - 28, '13px Consolas, monospace');
    const bw = Math.min(maxBoxW, Math.max(160, Math.ceil(mainM.maxLineW) + 28));
    const bh = 8 + mainM.lines.length * 17;

    const lx = clamp(tx, bw / 2 + 14, VW - bw / 2 - 14);
    let rawBoxY;
    if (labelPos === 'bottom') rawBoxY = y + h + 12;
    else if (labelPos === 'top') rawBoxY = y - bh - 12;
    else rawBoxY = (y - bh - 12 < 16) ? (y + h + 12) : (y - bh - 12);
    const boxY = clamp(rawBoxY, 14, VH - bh - 14);

    drawChamferBox(ctx, lx - bw / 2, boxY, bw, bh, 'rgba(6, 16, 20, 0.94)', col, 5, 1.6);
    let curY = boxY + 16;
    for (const ln of mainM.lines) {
      txt(ctx, ln, lx, curY, col, 'center', 13);
      curY += 17;
    }
  }
  ctx.restore();
}

function drawSituationalTutorial(ctx, W) {
  if (!W || W.isMultiplayer) return;
  const tut = W.tutorial;
  if (!tut || W.over || W.cutscene) return;
  const P = W.player;
  if (!P || !P.alive) return;

  tut.hits = [];
  const step = tut.steps[tut.stepIdx] || tut.steps[0];
  const col = tut.col || '#ffea55';
  const pulse = 0.5 + 0.5 * Math.sin((tut.totalT || 0) * 7.5);

  ctx.save();
  // 슬로모션 비네트 테두리 및 상단 상태 배너
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.35 + 0.25 * pulse;
  ctx.strokeRect(6, 6, VW - 12, VH - 12);
  ctx.globalAlpha = 1;

  // 메인 튜토리얼 카드 줄바꿈 및 동적 높이 계산 (텍스트가 칸 밖으로 절대 넘어가지 않도록)
  const cardW = Math.min(680, VW - 40);
  const lines = wrapTextLines(ctx, step.text, cardW - 52, 'bold 17px Consolas, monospace');
  const cardH = Math.max(128, 92 + lines.length * 25);
  const cardX = (VW - cardW) / 2;
  const rawCardY = step.focus === 'HUD_MAD_PANEL' ? Math.max(90, VH - 270 - cardH) : Math.max(110, Math.floor(VH * 0.18));
  const cardY = clamp(rawCardY, 16, VH - cardH - 16);
  const anchorX = cardX + cardW / 2, anchorY = cardY + cardH;

  // --- 단계별 타겟 포인터 및 하이라이트 렌더링 ---
  const ref = tut.refObj;
  const rJump = 20 + pulse * 7;

  if (step.focus === 'MISSILE_BODY' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow(ref.pos);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump, col,
      pr.onScreen ? `접근 미사일 포착 (${dk}km)` : `화면 밖 미사일 접근 방향 (${dk}km)`,
      '미사일의 위치와 접근 방향을 확인하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'MISSILE_TRAIL' && ref) {
    const tr = (ref.trail && ref.trail.length) ? ref.trail : (ref.pos ? [ref.pos] : []);
    if (tr.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#ffea55';
      ctx.lineWidth = 5 + pulse * 2;
      ctx.beginPath();
      let first = true;
      for (const p of [...tr, ref.pos]) {
        const s = proj(p);
        if (!s) { first = true; continue; }
        first ? ctx.moveTo(s[0], s[1]) : ctx.lineTo(s[0], s[1]);
        first = false;
      }
      ctx.stroke();
      ctx.restore();
    }
    const midPt = tr.length ? tr[Math.floor(tr.length * 0.5)] : (ref.pos || P.pos);
    const pr = projectWithOffscreenArrow(midPt);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 6, '#ffea55',
      '미사일 배기연 궤적 (SMOKE TRAIL)',
      '하늘에 남는 흰 연기 줄기로 미사일의 날아오는 방향을 파악합니다',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'NOTCH_90' && ref && ref.pos) {
    const mDir = V.norm(ref.vel && V.len(ref.vel) > 1 ? ref.vel : V.sub(P.pos, ref.pos));
    let perp = V.cross(mDir, [0, 1, 0]);
    if (V.len(perp) < 0.05) perp = [1, 0, 0];
    perp = V.norm(perp);
    if (V.dot(perp, P.f) < 0) perp = V.mul(perp, -1);
    const notchPt = V.madd(P.pos, perp, 2500);
    const pr = projectWithOffscreenArrow(notchPt);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 4, '#7dff8a',
      '90° 직각 회피 기동 방향 (NOTCH / BEAM)',
      '미사일 배기연과 90도를 이루는 이 방향으로 기수를 돌리십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'HUD_RWR') {
    const rcx = VW - 105, rcy = VH - 102, rr = 84;
    drawTutorialPointerRing(
      ctx, rcx, rcy, rr + pulse * 5, col,
      'RWR 레이더 경보 수신기',
      '내 기체 주변의 레이더 전파와 접근 미사일 방위를 표시합니다',
      anchorX, anchorY, null
    );
  } else if (step.focus === 'HUD_RWR_3_9') {
    const rcx = VW - 105, rcy = VH - 102, rr = 74;
    // RWR 3시-9시 수평 노칭 가이드 라인 강조
    ctx.save();
    ctx.strokeStyle = '#7dff8a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(rcx - rr - 14, rcy);
    ctx.lineTo(rcx + rr + 14, rcy);
    ctx.stroke();
    ctx.fillStyle = '#7dff8a';
    ctx.beginPath(); ctx.arc(rcx - rr, rcy, 7, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(rcx + rr, rcy, 7, 0, 7); ctx.fill();
    txt(ctx, '9시(90°)', rcx - rr - 16, rcy + 4, '#7dff8a', 'right', 12);
    txt(ctx, '3시(90°)', rcx + rr + 16, rcy + 4, '#7dff8a', 'left', 12);
    ctx.restore();
    drawTutorialPointerRing(
      ctx, rcx, rcy, rr + 10, '#7dff8a',
      'M 마커를 3시 또는 9시 선상에 정렬 + [F] 기만체',
      '미사일과 직각(90°)을 유지하며 F키로 채프/플레어를 사출하십시오',
      anchorX, anchorY, null
    );
    // 좌하단 CM 기만체 슬롯도 함께 하이라이트
    drawTutorialBoxHighlight(ctx, 258, VH - 72, 230, 22, '#ffea55', '[F] 기만체(CM) 슬롯', null, null, 'bottom');
  } else if (step.focus === 'PLAYER_HEAT') {
    const tailPos = V.madd(P.pos, P.f, -9);
    const pr = projectWithOffscreenArrow(tailPos);
    if (pr.onScreen) {
      drawTutorialPointerRing(
        ctx, pr.x, pr.y, rJump + 6, '#ff9a3c',
        '기체 엔진 배기열 (IR 열원)',
        '애프터버너 가동 시 열 신호가 급증해 적외선 미사일에 쉽게 추적당합니다',
        anchorX, anchorY, null
      );
    }
    drawTutorialBoxHighlight(ctx, 258, VH - 122, 230, 24, '#ff9a3c', '스로틀 & 애프터버너(Z키)', anchorX, anchorY, 'top');
  } else if (step.focus === 'HUD_THR_CM') {
    drawTutorialBoxHighlight(ctx, 258, VH - 122, 230, 24, '#5cf', '[Z / Ctrl] 애프터버너 OFF & 감속', anchorX, anchorY, 'top');
    drawTutorialBoxHighlight(ctx, 258, VH - 72, 230, 22, '#ffea55', '[F] 플레어 기만체 사출', anchorX, anchorY, 'bottom');
  } else if (step.focus === 'HUD_STALL_RECOVERY') {
    // 실속 회복 전용 포커스: 스로틀/애프터버너 바와 전방 하단(기수 숙이기 방향)만 가리키며 기만체(F키)는 표시하지 않음!
    drawTutorialBoxHighlight(ctx, 258, VH - 122, 230, 24, '#ffaa33', '[Space / Z] 스로틀 상승 및 추력 확보', anchorX, anchorY, 'top');
    const hf = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
    const noseDownPt = V.add(P.pos, [hf[0] * 1800, -260, hf[2] * 1800]);
    const pr = projectWithOffscreenArrow(noseDownPt);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 6, '#7dff8a',
      '실속 회복 방향 (기수 수평 아래로 하강)',
      'W키(또는 마우스 아래)로 기수를 숙여 받음각을 줄이고 속도를 회복하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'ENEMY_AC' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow(ref.pos);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(2);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 4, '#5cf',
      `근접 교전 적기 (${dk}km)`,
      '선회율을 조절해 적기의 후방(6시)을 점유하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'SIG_ACE' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow(ref.pos);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(2);
    const etName = (typeof ENEMY_TYPES !== 'undefined' && ref.code && ENEMY_TYPES[ref.code]) ? ENEMY_TYPES[ref.code].name : null;
    const nameLbl = ref.callsign || ref.name || etName || ref.code || 'HOSTILE';
    const roleLbl = (ref.sig && ref.sig.isBfm)
      ? (ref.sig.role === 'DEFENSE' ? '공용 BFM · 방어' : ref.sig.role === 'OFFENSE' ? '공용 BFM · 공격' : '공용 BFM · 에너지')
      : (ref.sig && ref.sig.role === 'DEFENSE') ? '방어 기동'
      : (ref.sig && ref.sig.role === 'OFFENSE') ? '공격 기동'
      : '시그니처 기동';
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 6, tut.col || '#ffaa44',
      `${nameLbl} [${roleLbl}] (${dk}km)`,
      '3D 기동 자세와 베이퍼·기만체 궤적을 확인하고 대응 기동으로 파훼하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'HUD_SPD_TAPE') {
    const tapeW = 68, tapeH = 290, cy = VH / 2 - 10;
    const lx = Math.max(44, Math.floor(VW * 0.19));
    drawTutorialBoxHighlight(ctx, lx - 6, cy - 115, tapeW + 20, tapeH, '#5cf', '속도(SPD) · 하중(G) · 받음각(AoA)', anchorX, anchorY);
  } else if (step.focus === 'SAM_SITE' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow(ref.pos);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 4, '#ff6a4a',
      `적 방공 레이더 발신원 (${dk}km)`,
      '지형 차폐 또는 초저공 비행으로 레이더 시선을 끊으십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'HUD_ALT_TAPE') {
    const tapeW = 68, tapeH = 275, cy = VH / 2 - 10;
    const rx = Math.min(VW - 44 - tapeW, Math.floor(VW * 0.81) - tapeW);
    drawTutorialBoxHighlight(ctx, rx - 12, cy - 115, tapeW + 20, tapeH, '#7dff8a', '고도(ALT) 및 지면고도(AGL) 계기', anchorX, anchorY);
  } else if (step.focus === 'BEAM_LINE' && ref) {
    const bPos = ref.pos || (ref.unit && ref.unit.pos) || P.pos;
    const pr = projectWithOffscreenArrow(bPos);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 8, '#ff2255',
      '고출력 직사 조준 병기 (레일건 / 레이저)',
      '붉은 조준선 바깥으로 즉시 횡기동하여 사선을 벗어나십시오!',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'SEARCH_ZONE' && W.sub) {
    const sc = W.sub.searchCenter || W.sub.pos;
    const pr = projectWithOffscreenArrow([sc[0], 15, sc[2]]);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 12, '#6ef2b8',
      `예상 잠항 탐색 구역 (반경 ${(W.sub.searchR / 1000).toFixed(1)}km)`,
      '원이 줄어들기 전까지는 알리콘이 원 중심에서 벗어난 곳에 있을 수 있습니다',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'PATROL_AC') {
    const pat = (W.patrols || []).find((p) => p.alive);
    if (pat) {
      const pr = projectWithOffscreenArrow(pat.pos);
      drawTutorialPointerRing(
        ctx, pr.x, pr.y, rJump + 4, '#6ef2b8',
        `아군 대잠초계기 [${pat.callsign}]`,
        '수중에서 사출되는 적 무인기로부터 초계기를 호위하면 탐색 원이 빠르게 축소됩니다',
        anchorX, anchorY, pr.onScreen ? null : pr.ang
      );
    }
  } else if (step.focus === 'HUD_MAD_PANEL') {
    const boxW = 460, boxH = 88;
    const bx = (VW - boxW) / 2, by = VH - 252;
    drawTutorialBoxHighlight(ctx, bx, by, boxW, boxH, '#6ef2b8', 'MAD 자기탐색장치 파형 계기판 (고도 450m · 속도 340kt 이하)', anchorX, anchorY);
  } else if (step.focus === 'CANYON_FLOOR') {
    const fz = Math.min(MISSION4.totalDist, P.pos[2] + 1400);
    const fx = typeof canyonCenterX === 'function' ? canyonCenterX(fz) : P.pos[0];
    const pr = projectWithOffscreenArrow([fx, MISSION4.floorH + 160, fz]);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 10, '#7dff8a',
      '협곡 내부 안전 고도 구역 (AGL 700m 이하)',
      '이 높이 아래로 즉시 급강하하여 협곡 벽 뒤로 숨으십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'RADAR_CONE_SITE' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow([ref.pos[0], ref.pos[1] + 220, ref.pos[2]]);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 10, '#7dff8a',
      `조기경보 레이더 역원뿔 조사 구역 (${dk}km)`,
      '산 능선 위로 올라가 녹색 원뿔에 닿으면 적 요격기가 긴급 출격합니다',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'HUD_MINI_RADAR') {
    drawTutorialBoxHighlight(ctx, 16, VH - 175, 224, 155, '#7dff8a', '근접 레이더망 스코프 (붉은 탐지 원 우회 & M키 전체 지도)', anchorX, anchorY, 'top');
  } else if (step.focus === 'SURFACED_SUB' && W.sub) {
    const pr = projectWithOffscreenArrow([W.sub.pos[0], 18, W.sub.pos[2]]);
    const dk = (V.dist(W.sub.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 10, '#ffd24a',
      `부상한 잠수항공모함 알리콘 (${dk}km)`,
      '선체 양현의 밸러스트 탱크 4기를 모두 파괴해야 재잠항을 막을 수 있습니다',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'HUD_WPN_RACK') {
    drawTutorialBoxHighlight(ctx, VW - 436, VH - 205, 226, 180, '#ffd24a', '현재 무장 랙 (기지/항모 착륙 시 대함·공대지 폭장으로 교체)', anchorX, anchorY, 'top');
  } else if (step.focus === 'RESUPPLY_BASE') {
    const canC = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(P.ac);
    const bPos = (canC && W.carrier && W.carrier.alive) ? W.carrier.pos : MISSION7.airbasePos;
    const bName = (canC && W.carrier && W.carrier.alive) ? '아군 항모 PTOS 엔터프라이즈' : '남서쪽 전진 지상기지 활주로';
    const pr = projectWithOffscreenArrow([bPos[0], 20, bPos[2]]);
    const dk = (V.dist(bPos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 8, '#7dff8a',
      `${bName} (${dk}km)`,
      '기어(G)를 내리고 착륙하면 부상 타격용 폭장으로 즉시 재보급됩니다',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'CIWS_SHIP' && ref && ref.pos) {
    const pr = projectWithOffscreenArrow(ref.pos);
    const dk = (V.dist(ref.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 6, '#ff8844',
      `근접방어기관포(CIWS) 탄막 사격함 (${dk}km)`,
      '3.5km 이내 정면 돌입을 피하고 원거리 미사일이나 폭탄을 활용하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'ALLY_ASSET_TGT' && ref && ref.asset && ref.asset.pos) {
    const ast = ref.asset;
    const pr = projectWithOffscreenArrow(ast.pos);
    const dk = (V.dist(ast.pos, P.pos) / 1000).toFixed(1);
    const pct = Math.max(1, Math.round((ast.hp / (ast.hpMax || 100)) * 100));
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 8, '#6cf',
      `호위 대상: ${ast.callsign || ast.name} (${dk}km · HP ${pct}%)`,
      '아군 지원 자산이 격추·격침되지 않도록 주변 적기를 소탕하십시오',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  } else if (step.focus === 'ALLY_ASSET_ATTACKER' && ref && ref.attacker && ref.attacker.pos) {
    const atk = ref.attacker;
    const pr = projectWithOffscreenArrow(atk.pos);
    const dk = (V.dist(atk.pos, P.pos) / 1000).toFixed(1);
    drawTutorialPointerRing(
      ctx, pr.x, pr.y, rJump + 6, '#ff4a4a',
      `최우선 요격 표적: ${atk.callsign || '적 공격기'} (${dk}km)`,
      '아군 자산을 공격 중인 이 적기를 먼저 격추하십시오!',
      anchorX, anchorY, pr.onScreen ? null : pr.ang
    );
  }

  // --- 중앙 슬로모션 튜토리얼 카드 렌더링 ---
  drawChamferBox(ctx, cardX, cardY, cardW, cardH, 'rgba(6, 16, 22, 0.94)', col, 10, 2.4);
  ctx.fillStyle = col;
  ctx.fillRect(cardX, cardY, 7, cardH);

  const stepTag = `SLOW-MOTION  |  STEP ${tut.stepIdx + 1} / ${tut.steps.length}`;
  const stepTagW = Math.min(200, Math.ceil(measureTxtW(ctx, stepTag, 12)) + 10);
  txtFit(ctx, `⚡ ${tut.title}`, cardX + 22, cardY + 26, Math.max(120, cardW - 48 - stepTagW), col, 'left', 14, 10);
  txtFit(ctx, stepTag, cardX + cardW - 18, cardY + 26, stepTagW, '#8de4ff', 'right', 12, 9);

  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cardX + 18, cardY + 36); ctx.lineTo(cardX + cardW - 18, cardY + 36); ctx.stroke();

  lines.forEach((ln, idx) => {
    txtFit(ctx, ln, cardX + cardW / 2, cardY + 62 + idx * 25, cardW - 44, '#ffffff', 'center', 17, 12);
  });

  // 하단 다음 단계 / 슬로모션 해제 버튼
  const isLast = tut.stepIdx >= tut.steps.length - 1;
  const btnTxt = isLast ? '▶ [Space / Enter / 클릭] 슬로모션 해제 및 교전 재개' : `▶ [Space / Enter / 클릭] 다음 안내 (${tut.stepIdx + 1}/${tut.steps.length})`;
  txtFit(ctx, btnTxt, cardX + cardW / 2, cardY + cardH - 14, cardW - 36, ((tut.totalT * 3) | 0) % 2 === 0 ? col : '#fff', 'center', 13, 9.5);

  tut.hits.push({ x: 0, y: 0, w: VW, h: VH, act: 'next' });
  ctx.restore();
}

function drawAc130Hud(ctx, W, P) {
  if (!P || !P.alive || !P.isAc130) return;
  const tr = typeof initAc130Turret === 'function' ? initAc130Turret(P) : P.ac130Turret;
  const S = typeof AC130_WEAPONS_SPEC !== 'undefined' ? AC130_WEAPONS_SPEC : { halfArcDeg: 45, slewRateDeg: 90, maxRange: 14000 };

  // 1번 슬롯(직접 조종 모드): 전방 비행 시점 안내만 하단에 표시
  if (!(typeof isAc130GunnerMode === 'function' && isAc130GunnerMode(P))) {
    txt(ctx, '✈ AC-130J PILOT FLIGHT MODE [1번: 직접 조종]  |  좌현 포수 시점 & AI 자동회피 전환 → [2] 105mm 곡사포  ·  [3] 40mm 보포스  ·  [5] 20mm 고폭기관포', VW / 2, VH - 30, '#7dff8a', 'center', 13);
    return;
  }
  if (!tr) return;

  const turretPos = typeof getAc130MuzzlePos === 'function' ? getAc130MuzzlePos(P, 0) : P.pos;
  const bF = typeof getAc130MountBasis === 'function' ? getAc130MountBasis(P).bF : V.mul(P.r, -1); // 좌현 하향(-22°) 포가 중심축

  // 1) 좌현 90° 사각(반각 45°) 회전 한계 원 표시 (Tu-22M3 터릿 스타일)
  const centerScr = proj(V.madd(CAM.pos, bF, 1000));
  if (centerScr && typeof ac130AnglesToDir === 'function') {
    const edgeDir = ac130AnglesToDir(P, S.halfArcDeg * D2R, 0);
    const edgeScr = proj(V.madd(CAM.pos, edgeDir, 1000));
    const coneR = edgeScr ? Math.hypot(edgeScr[0] - centerScr[0], edgeScr[1] - centerScr[1]) : VH * 0.44;
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 255, 138, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(centerScr[0], centerScr[1], coneR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    txt(ctx, `PORT-SIDE 90° GUNSHIP ARC LIMIT (SLEW ${S.slewRateDeg}°/s · SOFT AIM-ASSIST)`, centerScr[0], Math.max(135, centerScr[1] - coneR - 8), 'rgba(125,255,138,0.85)', 'center', 11);
    ctx.restore();
  }

  // 2) 사각 내 모든 공중/지상/함선 표적의 탄도 리드선(Lead Line) 및 예측 피퍼 표시
  for (const sol of (tr.leadSolutions || [])) {
    const sE = proj(sol.e.pos);
    const sL = proj(sol.leadWorld);
    if (!sE || !sL) continue;
    const isAssisted = tr.assistTgt === sol.e;
    const col = isAssisted ? '#3f3' : sol.isAir ? '#ffea55' : '#ff9a3c';
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = isAssisted ? 2.4 : 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(sE[0], sE[1]);
    ctx.lineTo(sL[0], sL[1]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeRect(sE[0] - 11, sE[1] - 11, 22, 22);
    ctx.beginPath();
    ctx.arc(sL[0], sL[1], isAssisted ? 12 : 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sL[0], sL[1], 2.5, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();

    const tName = sol.e.callsign || sol.e.name || sol.e.code || (sol.e.kind ? sol.e.kind.toUpperCase() : 'TGT');
    let affHint = '';
    if (P.wsel === 2 && typeof calc105mmArmorAffinity === 'function') {
      const aff = calc105mmArmorAffinity(sol.e, P.c105Mode || 'HE');
      if (aff.mul > 1) affHint = ` [★${P.c105Mode || 'HE'} +${Math.round((aff.mul - 1) * 100)}%]`;
      else if (aff.mul < 1) affHint = ` [▼${P.c105Mode || 'HE'} -${Math.round((1 - aff.mul) * 100)}%]`;
    }
    txt(ctx, `${tName} ${(sol.d / 1000).toFixed(2)}km${affHint}${isAssisted ? ' [ASSIST]' : ''}`, sE[0] + 15, sE[1] - 6, col, 'left', 11);
    ctx.restore();
  }

  // 3) 지면 탄착점(Ground HE/HEAT Impact Pipper) 및 폭발 반경 표시
  const c105Key = P.c105Mode || 'HE';
  const isHeat105 = P.wsel === 2 && c105Key === 'HEAT';
  const gPt = typeof agmPoint === 'function' ? agmPoint(turretPos, tr.aimDir, S.maxRange) : null;
  if (gPt) {
    const sg = proj(gPt);
    if (sg) {
      const splashR = P.wsel === 2 ? (isHeat105 ? 22 : 98) : P.wsel === 3 ? 34 : 20;
      const impCol = isHeat105 ? '#55ffff' : 'rgba(255, 180, 70, 0.88)';
      ctx.strokeStyle = impCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(sg[0], sg[1], P.wsel === 2 ? (isHeat105 ? 7 : 18) : P.wsel === 3 ? 10 : 7, 0, Math.PI * 2);
      ctx.stroke();
      txt(ctx, `${P.wsel === 2 ? c105Key : 'HE'} IMPACT ${(V.dist(gPt, turretPos) / 1000).toFixed(2)}km (R=${splashR}m)`, sg[0] + 20, sg[1] + 4, isHeat105 ? '#55ffff' : '#ffb446', 'left', 11);
    }
  }

  // 4) 조준 명령 사각형(Command Reticle) vs 실제 포신 조준원(Actual Barrel — 95°/s 회전속도 반영)
  const cmdDir = ac130AnglesToDir(P, tr.cmdYaw, tr.cmdPitch);
  const sCmd = proj(V.madd(CAM.pos, cmdDir, 1000));
  const sAct = proj(V.madd(CAM.pos, tr.aimDir, 1000));
  if (sCmd) {
    ctx.strokeStyle = tr.assistTgt ? '#3f3' : 'rgba(255, 234, 85, 0.88)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(sCmd[0] - 12, sCmd[1] - 12, 24, 24);
  }
  if (sAct) {
    const isReloading = (P.wsel === 2 && P.c105ReloadT > 0) || (P.wsel === 3 && P.c40ReloadT > 0);
    const fireCol = isReloading ? '#ff5555' : tr.firing ? '#ff9a3c' : (tr.assistTgt ? '#3f3' : (isHeat105 ? '#55ffff' : '#7dff8a'));
    const rSz = P.wsel === 2 ? (isHeat105 ? 15 : 24) : P.wsel === 3 ? 16 : 12;
    ctx.strokeStyle = fireCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(sAct[0], sAct[1], rSz, 0, Math.PI * 2);
    ctx.moveTo(sAct[0] - rSz - 10, sAct[1]); ctx.lineTo(sAct[0] - rSz + 4, sAct[1]);
    ctx.moveTo(sAct[0] + rSz - 4, sAct[1]);  ctx.lineTo(sAct[0] + rSz + 10, sAct[1]);
    ctx.moveTo(sAct[0], sAct[1] - rSz - 10); ctx.lineTo(sAct[0], sAct[1] - rSz + 4);
    ctx.moveTo(sAct[0], sAct[1] + rSz - 4);  ctx.lineTo(sAct[0], sAct[1] + rSz + 10);
    ctx.stroke();

    const wStatus = P.wsel === 2
      ? (P.c105ReloadT > 0
          ? `105MM [${c105Key}] RELOADING ${P.c105ReloadT.toFixed(1)}s`
          : `105MM M102 [${c105Key} · ${isHeat105 ? '중장갑+35%/직격960' : '경장갑+40%/반경98m'}] (${P.st.c105}/50)`)
      : P.wsel === 3
      ? (P.c40ReloadT > 0 ? `40MM CLIP RELOAD ${P.c40ReloadT.toFixed(1)}s` : `40MM BOFORS [${P.c40Clip}/5 | ${P.st.c40}]`)
      : `20MM M61 HE FULL-AUTO [${P.st.gun}/2500]`;
    txt(ctx, wStatus, sAct[0], sAct[1] + rSz + 20, fireCol, 'center', 12);
  }

  // 5) 상단 좌현 포수 & AI 자동 조종·노칭·DIRCM 상태 배너
  const isThreat = P.ac130AutoMode && (P.ac130AutoMode.includes('NOTCH') || P.ac130AutoMode.includes('DIRCM'));
  const bCol = isThreat ? '#ff9a3c' : (isHeat105 ? '#55ffff' : '#ffd24a');
  const wTitle = P.wsel === 2 ? `[2번] 105mm M102 [${c105Key}] (2번/U: 탄종 전환)` : P.wsel === 3 ? '[3번] 40mm L/60 보포스 (5발 클립·5s 장전)' : '[5번] 20mm M61 고폭기관포 (풀연사)';
  const ac130L1 = `PORT-SIDE GUNNER: ${wTitle}  |  🤖 ${P.ac130AutoMode || 'AI AUTO-PILOT'}`;
  const ac130L2 = '마우스/WASD/화살표: 포신 조준 · 좌클릭: 사격 · [2재입력/U]: 105mm HE↔HEAT 전환 · [T/L]: TGP 선회타겟 지정 · [1]: 직접조종';
  const ac130W = Math.min(VW - 40, Math.max(620, Math.ceil(Math.max(measureTxtW(ctx, ac130L1, 13), measureTxtW(ctx, ac130L2, 11))) + 34));
  drawChamferBox(ctx, VW / 2 - ac130W / 2, 74, ac130W, 44, 'rgba(8, 22, 16, 0.90)', bCol, 8, 1.6);
  txtFit(ctx, ac130L1, VW / 2, 92, ac130W - 24, bCol, 'center', 13, 9.5);
  txtFit(ctx, ac130L2, VW / 2, 110, ac130W - 24, '#d6f5e0', 'center', 11, 8.5);
}

function drawRearTurretHud(ctx, W, P) {
  if (P && P.isAc130) drawAc130Hud(ctx, W, P);
  const tr = P && P.turret;
  if (!tr || !P.alive) return;
  const S = P.ac.turretSpec || TU22_TURRET_SPEC;
  const turretPos = V.madd(P.pos, P.f, S.tailOffset || -13.5);

  if (tr.mode !== 'MANUAL') {
    // 전방 비행 시점에서도 후방 터렛이 자동 교전 중이거나 재장전 중일 때 상단/하단에 상태 알림 표시
    if (tr.reloadT > 0) {
      txt(ctx, `↻ REAR TURRET [GSh-23] RELOADING... ${tr.reloadT.toFixed(1)}s  ([+]:수동시점)`, VW / 2, VH - 32, '#fa4', 'center', 13);
    } else if (tr.mode === 'AUTO' && tr.autoTgt && tr.autoTgt.alive) {
      const d = V.dist(tr.autoTgt.pos, turretPos);
      const col = tr.firing ? '#ff9a3c' : '#7dff8a';
      txt(ctx, `◀ REAR GSh-23 ${tr.firing ? 'FIRING' : 'TRACKING'}: ${tr.autoTgt.callsign || tr.autoTgt.code || 'BANDIT'} (${(d / 1000).toFixed(2)}km) | AMMO ${tr.ammo}/${tr.ammoMax} ([+]:수동조작 / [U]:조기장전) ▶`, VW / 2, VH - 32, col, 'center', 13);
    }
    return;
  }

  // [수동 조작(MANUAL) 후방 사수 전용 전체화면 HUD]
  const bF = V.mul(P.f, -1);
  const centerScr = proj(V.madd(CAM.pos, bF, 1000));
  if (centerScr) {
    const edgeDir = turretAnglesToDir(P, S.halfArcDeg * D2R, 0);
    const edgeScr = proj(V.madd(CAM.pos, edgeDir, 1000));
    const coneR = edgeScr ? Math.hypot(edgeScr[0] - centerScr[0], edgeScr[1] - centerScr[1]) : VH * 0.42;
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 255, 138, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(centerScr[0], centerScr[1], coneR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    txt(ctx, `REAR 60° TURRET ARC LIMIT (SLEW ${S.slewRateDeg}°/s · SOFT AIM-ASSIST)`, centerScr[0], Math.max(130, centerScr[1] - coneR - 8), 'rgba(125,255,138,0.82)', 'center', 11);
    ctx.restore();
  }

  // 사각 내 모든 적기의 실시간 리드선(Lead Line) 및 탄도 예측 피퍼 표시
  for (const sol of (tr.leadSolutions || [])) {
    const sE = proj(sol.e.pos);
    const sL = proj(sol.leadWorld);
    if (!sE || !sL) continue;
    const isAssisted = tr.assistTgt === sol.e;
    const col = isAssisted ? '#3f3' : sol.inRange ? (sol.isClose ? '#ff4a4a' : '#ffea55') : 'rgba(130, 210, 255, 0.65)';
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = isAssisted ? 2.4 : 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(sE[0], sE[1]);
    ctx.lineTo(sL[0], sL[1]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeRect(sE[0] - 11, sE[1] - 11, 22, 22);
    ctx.beginPath();
    ctx.arc(sL[0], sL[1], isAssisted ? 12 : 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sL[0], sL[1], 2.5, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();

    const tag = `${sol.e.callsign || sol.e.code || 'TGT'} ${(sol.d / 1000).toFixed(2)}km${isAssisted ? ' [ASSIST]' : ''}`;
    txt(ctx, tag, sE[0] + 15, sE[1] - 6, col, 'left', 11);
    ctx.restore();
  }

  // 지상 소사(Strafe)용 지면 탄착점(Ground Impact Pipper) 표시
  const gPt = typeof agmPoint === 'function' ? agmPoint(turretPos, tr.aimDir, S.maxRange) : null;
  if (gPt) {
    const sg = proj(gPt);
    if (sg) {
      ctx.strokeStyle = 'rgba(255, 180, 70, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sg[0], sg[1], 7, 0, Math.PI * 2);
      ctx.stroke();
      txt(ctx, `GND ${(V.dist(gPt, turretPos) / 1000).toFixed(2)}km`, sg[0] + 11, sg[1] + 4, '#ffb446', 'left', 11);
    }
  }

  // 조준 명령 사각형(Command Reticle) vs 실제 포신 조준원(Actual Barrel — 85°/s 회전속도 제한 표시)
  const cmdDir = turretAnglesToDir(P, tr.cmdYaw, tr.cmdPitch);
  const sCmd = proj(V.madd(CAM.pos, cmdDir, 1000));
  const sAct = proj(V.madd(CAM.pos, tr.aimDir, 1000));
  if (sCmd) {
    ctx.strokeStyle = tr.assistTgt ? '#3f3' : 'rgba(255, 234, 85, 0.88)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(sCmd[0] - 11, sCmd[1] - 11, 22, 22);
  }
  if (sAct) {
    const fireCol = tr.reloadT > 0 ? '#ff5555' : tr.firing ? '#ff9a3c' : (tr.assistTgt ? '#3f3' : '#7dff8a');
    ctx.strokeStyle = fireCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(sAct[0], sAct[1], 15, 0, Math.PI * 2);
    ctx.moveTo(sAct[0] - 23, sAct[1]); ctx.lineTo(sAct[0] - 8, sAct[1]);
    ctx.moveTo(sAct[0] + 8, sAct[1]);  ctx.lineTo(sAct[0] + 23, sAct[1]);
    ctx.moveTo(sAct[0], sAct[1] - 23); ctx.lineTo(sAct[0], sAct[1] - 8);
    ctx.moveTo(sAct[0], sAct[1] + 8);  ctx.lineTo(sAct[0], sAct[1] + 23);
    ctx.stroke();
  }

  // 상단 수동 사수 상태 배너
  const stText = tr.reloadT > 0
    ? `RELOADING... ${tr.reloadT.toFixed(1)}s`
    : `AMMO ${tr.ammo} / ${tr.ammoMax}  (${tr.ammo < tr.ammoMax ? '[U] 조기 재장전(35s)' : 'FULL'})`;
  const rtL1 = 'REAR TAIL GUNNER [GSh-23 23mm · 85°/s] — AUTO-LEVEL FLIGHT';
  const rtL2 = `${stText}   |   마우스/WASD/화살표: 조준 · 좌클릭: 사격 · [+]: 전방 복귀 · [4]: AUTO/OFF`;
  const rtW = Math.min(VW - 40, Math.max(540, Math.ceil(Math.max(measureTxtW(ctx, rtL1, 13), measureTxtW(ctx, rtL2, 11))) + 34));
  drawChamferBox(ctx, VW / 2 - rtW / 2, 74, rtW, 44, 'rgba(8, 22, 16, 0.90)', '#ffd24a', 8, 1.6);
  txtFit(ctx, rtL1, VW / 2, 92, rtW - 24, '#ffd24a', 'center', 13, 9.5);
  txtFit(ctx, rtL2, VW / 2, 110, rtW - 24, '#d6f5e0', 'center', 11, 8.5);
}

function subsysColor(pt) {
  // 동축반전 테일로터 면역 등 구조적 면역 부위는 시안색 표시
  if (pt && pt.immune) return { fill: 'rgba(36, 185, 220, 0.52)', stroke: '#38f2ff', dead: false };
  // 완파(100% 손상) 시 검정색으로 바꾸거나(또는 주익은 아예 렌더링을 생략) 처리
  if (!pt || pt.dead || pt.ratio >= 1 - 1e-4) return { fill: 'rgba(12, 14, 16, 0.96)', stroke: '#441818', dead: true };
  const r = pt.ratio || 0;
  // 0 ~ 30% 미만은 성능 저하 없음 -> 정상 녹색 표시
  if (r < 0.30) return { fill: 'rgba(40, 175, 95, 0.72)', stroke: '#7dff8a', dead: false };
  // 30% ~ 99% 구간: 노란색 -> 주황색 -> 붉은색으로 점진적 변화
  const s = clamp((r - 0.30) / 0.70, 0, 1);
  const red = 255;
  const grn = Math.round(225 * (1 - s * 0.86));
  const blu = Math.round(45 * (1 - s));
  return { fill: `rgba(${red},${grn},${blu},0.82)`, stroke: `rgb(${red},${grn},${blu})`, dead: false };
}

function getSubsysStatusSummary(P) {
  const sys = (typeof initSubsystems === 'function') ? initSubsystems(P) : (P && P.subsys);
  if (!sys) return { text: 'ALL SYSTEMS NOMINAL', col: '#7dff8a' };
  const alerts = [];
  const fireParts = (typeof getActiveFireParts === 'function') ? getActiveFireParts(P) : [];
  if (fireParts.length) {
    const fNames = fireParts.map((k) => (typeof SUBSYS_LABELS !== 'undefined' && SUBSYS_LABELS[k]) ? SUBSYS_LABELS[k].replace(/\s*\(.*?\)/g, '') : k);
    alerts.push([`🔥 FIRE: ${fNames.join('·')}`, '#ff3318']);
  }
  if (P.engExploded && (P.engExploded.L || P.engExploded.R)) {
    const xTag = (P.engExploded.L && P.engExploded.R) ? 'ENG EXPLODED' : P.engExploded.L ? 'ENG L EXPLODED' : 'ENG R EXPLODED';
    alerts.push([xTag, '#ff2211']);
  }
  if (P.engFuelCut && (P.engFuelCut.L || P.engFuelCut.R)) {
    const singleEng = !!(P.ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(P.ac, P));
    const cutSides = singleEng ? (P.engFuelCut.L ? ['L'] : []) : ['L', 'R'].filter((s) => P.engFuelCut[s] && !(P.engExploded && P.engExploded[s]) && !(P.engExtinguished && P.engExtinguished[s]));
    if (cutSides.length) {
      const rank = { NONE: 0, LOW: 1, MED: 2, HIGH: 3, CRITICAL: 4 };
      let worst = { tier: 'NONE', col: '#ffbb44' };
      if (typeof getPlayerEngineRestartRisk === 'function') {
        for (const s of cutSides) {
          const r = getPlayerEngineRestartRisk(P, s);
          if ((rank[r.tier] || 0) > (rank[worst.tier] || 0)) worst = r;
        }
      }
      const cTag = singleEng ? 'ENG CUT' : (cutSides.length === 2 ? 'ENG L/R CUT' : (cutSides[0] === 'L' ? 'ENG L CUT' : 'ENG R CUT'));
      const rTag = worst.tier !== 'NONE' ? `${cTag} [RISK:${worst.tier}]` : cTag;
      alerts.push([rTag, worst.tier !== 'NONE' ? worst.col : '#ffbb44']);
    }
  }
  if (P.engExtinguished && (P.engExtinguished.L || P.engExtinguished.R)) {
    const eTag = (P.engExtinguished.L && P.engExtinguished.R) ? 'ENG EXTINGUISHED' : P.engExtinguished.L ? 'ENG L EXT' : 'ENG R EXT';
    alerts.push([eTag, '#55d8ff']);
  }
  if (P.engThermalDmg && (P.engThermalDmg.L || P.engThermalDmg.R)) {
    const singleEng = !!(P.ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(P.ac, P));
    const degL = !!(P.engThermalDmg.L && !(P.engExploded && P.engExploded.L) && !(P.engExtinguished && P.engExtinguished.L));
    const degR = !singleEng && !!(P.engThermalDmg.R && !(P.engExploded && P.engExploded.R) && !(P.engExtinguished && P.engExtinguished.R));
    if (degL || degR) {
      const dTag = singleEng ? 'ENG DEGRADED' : (degL && degR ? 'ENG L/R DEGRADED' : degL ? 'ENG L DEGRADED' : 'ENG R DEGRADED');
      alerts.push([dTag, '#ffaa44']);
    }
  }
  if (P && P.ac && P.ac.isHeli) {
    // 회전익 전용 부위 손상 요약 (고정익 WING/RADOME 판정 대신 메인·테일로터/엔진/항전/장갑동체 표시)
    if (sys.mainRotor) {
      if (sys.mainRotor.dead) alerts.push(['M-RTR LOST', '#ff2a3c']);
      else if (sys.mainRotor.sev > 0) alerts.push([`M-RTR -${Math.round((sys.mainRotor.ratio || 0) * 100)}%`, '#ff8a3c']);
    }
    if (sys.tailRotor && !sys.tailRotor.immune) {
      if (sys.tailRotor.dead) alerts.push(['T-RTR LOST', '#ff2a3c']);
      else if (sys.tailRotor.sev > 0) alerts.push([`T-RTR -${Math.round((sys.tailRotor.ratio || 0) * 100)}%`, '#ffaa44']);
    }
    if (sys.engL.dead && sys.engR.dead) alerts.push(['ENG L/R OUT', '#ff2a3c']);
    else if (sys.engL.dead || sys.engR.dead) alerts.push([sys.engL.dead ? 'ENG L OUT' : 'ENG R OUT', '#ff4433']);
    else if (sys.engL.sev > 0 || sys.engR.sev > 0) alerts.push([`ENG -${Math.round(Math.max(sys.engL.ratio, sys.engR.ratio) * 100)}%`, '#ffaa44']);
    if (sys.avionics) {
      if (sys.avionics.dead) alerts.push(['AVIONICS FAIL', '#ff3355']);
      else if (sys.avionics.sev > 0) alerts.push([`AVN -${Math.round((sys.avionics.ratio || 0) * 100)}%`, '#ffea55']);
    }
    if (sys.fuselage && sys.fuselage.sev > 0) alerts.push([`HULL -${Math.round((sys.fuselage.ratio || 0) * 100)}%`, '#ffaa44']);
    if (sys.cockpit && sys.cockpit.sev > 0) alerts.push(['PILOT INJURY', '#ff5577']);
    if (!alerts.length) return { text: 'SYS: ROTOR NOMINAL (<30%)', col: '#7dff8a' };
    return { text: alerts.slice(0, 2).map((a) => a[0]).join(' · '), col: alerts[0][1] };
  }
  if (sys.wingL.dead || sys.wingR.dead) alerts.push(['WING SEVERED', '#ff3333']);
  else if (sys.wingL.sev > 0 || sys.wingR.sev > 0) alerts.push([`WING -${Math.round(Math.max(sys.wingL.ratio, sys.wingR.ratio) * 100)}%`, '#ffaa44']);
  if (sys.engL.dead || sys.engR.dead) alerts.push(['ENG OUT', '#ff3333']);
  else if (sys.engL.sev > 0 || sys.engR.sev > 0) alerts.push([`ENG -${Math.round(Math.max(sys.engL.ratio, sys.engR.ratio) * 100)}%`, '#ffaa44']);
  if (sys.radome.dead) alerts.push(['RADAR FAIL', '#ff4444']);
  else if (sys.radome.sev > 0) alerts.push(['RADAR DEG', '#ffea55']);
  if (sys.computer.dead) alerts.push(['FCS FAIL', '#ff3355']);
  else if (sys.computer.sev > 0) alerts.push(['FCS ERR', '#ffea55']);
  if (sys.cockpit.sev > 0) {
    if (P && P.ac && P.ac.key === 'adf11f') alerts.push(['CORE OPTICS DMG', '#ffaa44']);
    else alerts.push(['PILOT INJURY', '#ff5577']);
  }
  if (!alerts.length) return { text: 'SYS: ALL NOMINAL (<30%)', col: '#7dff8a' };
  return { text: alerts.slice(0, 2).map((a) => a[0]).join(' · '), col: alerts[0][1] };
}

function drawTopDownDamageDoll(ctx, P, cx, cy, scale) {
  const sys = (typeof initSubsystems === 'function') ? initSubsystems(P) : (P && P.subsys);
  if (!sys) return;
  const S = scale || 1.2;
  ctx.save();

  // 배경 원형 스코프 링
  ctx.fillStyle = 'rgba(4, 12, 10, 0.85)';
  ctx.beginPath(); ctx.arc(cx, cy, 33 * S, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, 33 * S, 0, Math.PI * 2); ctx.stroke();

  const drawPart = (pts, cObj, hideOnDead) => {
    // 완파된 주익은 아예 렌더링을 지워버리거나 검정색으로 표시
    if (cObj.dead && hideOnDead) return;
    ctx.beginPath();
    pts.forEach(([dx, dy], i) => {
      const x = cx + dx * S, y = cy + dy * S;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = cObj.fill;
    ctx.fill();
    ctx.strokeStyle = cObj.stroke;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  };

  const acKey = (P && P.ac && P.ac.key) || '';
  const engCount = (typeof getEngineCountAc === 'function')
    ? getEngineCountAc(P.ac, P)
    : ((typeof isSingleEngineAc === 'function' && isSingleEngineAc(P.ac, P)) ? 1 : 2);
  const cEngL = subsysColor(sys.engL);
  const engSlotColor = (idx1) => {
    const slotK = engCount >= 3 ? String(idx1) : (idx1 === 1 ? 'L' : 'R');
    const pk = engCount >= 3 ? ('eng' + idx1) : (idx1 === 1 ? 'engL' : 'engR');
    const pt = sys[pk] || (idx1 <= Math.ceil(engCount / 2) ? sys.engL : sys.engR);
    if (P.engFuelCut && P.engFuelCut[slotK] && !(pt && pt.dead)) {
      return { fill: 'rgba(85, 130, 155, 0.45)', stroke: '#7cc4e0', dead: false };
    }
    return subsysColor(pt);
  };
  const cEngR = engSlotColor(2);
  const cEngMid = engCount >= 3 ? engSlotColor(2) : (((sys.engL && sys.engL.ratio || 0) >= (sys.engR && sys.engR.ratio || 0)) ? cEngL : cEngR);

  const isHeliDoll = !!(P && P.ac && P.ac.isHeli);
  if (isHeliDoll) {
    // [회전익 전용 상면 피해 페이퍼돌 — 고정익 실루엣 완전 대체]
    const isCoax = !!(P.ac.rotorSpec && P.ac.rotorSpec.coaxial);
    const isTransport = (acKey === 'uh60m' || acKey === 'mi8amtsh' || acKey === 'z20');
    const cHull = subsysColor(sys.fuselage);
    const cMainR = subsysColor(sys.mainRotor || sys.fuselage);
    const cTailR = subsysColor(sys.tailRotor || sys.fuselage);
    const cAvn = subsysColor(sys.avionics || sys.computer);
    const cCock = subsysColor(sys.cockpit);

    // 1) 테일붐 + 수평안정판 (장갑 동체 연동)
    drawPart([[-2.0, 8], [2.0, 8], [1.2, 24.5], [-1.2, 24.5]], cHull, false);
    if (isCoax) {
      // 동축반전(Ka-52): 수평안정판 + 양끝 이중 수직미익 (테일로터 피격 면역 시안 톤)
      drawPart([[-9.5, 21.5], [9.5, 21.5], [8.8, 24.5], [-8.8, 24.5]], cTailR, false);
      drawPart([[-10.2, 19.5], [-8.4, 19.5], [-8.4, 26.2], [-10.2, 26.2]], cTailR, false);
      drawPart([[ 8.4, 19.5], [ 10.2, 19.5], [ 10.2, 26.2], [ 8.4, 26.2]], cTailR, false);
    } else {
      // 일반 테일로터: 수평안정판 + 후방 테일로터 블레이드 어셈블리
      drawPart([[-7.2, 19.8], [7.2, 19.8], [6.4, 22.0], [-6.4, 22.0]], cHull, false);
      drawPart([[-8.2, 24.0], [8.2, 24.0], [8.2, 26.2], [-8.2, 26.2]], cTailR, false);
    }

    // 2) 공격헬기 스터브윙 / 수송헬기 무장 파일런 + 장갑 동체 (ARMOR HULL)
    if (isTransport) {
      drawPart([[-5.2, -3.5], [-12.5, -1.5], [-12.0, 2.2], [-5.2, 2.2]], cHull, false);
      drawPart([[ 5.2, -3.5], [ 12.5, -1.5], [ 12.0, 2.2], [ 5.2, 2.2]], cHull, false);
      drawPart([[-5.6, -13], [5.6, -13], [6.0, 5.5], [3.6, 10.5], [-3.6, 10.5], [-6.0, 5.5]], cHull, false);
    } else {
      drawPart([[-4.4, -3.5], [-14.2, -0.5], [-13.4, 3.6], [-4.4, 3.2]], cHull, false);
      drawPart([[ 4.4, -3.5], [ 14.2, -0.5], [ 13.4, 3.6], [ 4.4, 3.2]], cHull, false);
      drawPart([[-3.8, -15], [3.8, -15], [4.8, -4], [4.6, 5.5], [2.4, 10.2], [-2.4, 10.2], [-4.6, 5.5], [-4.8, -4]], cHull, false);
    }

    // 3) 좌·우 터보샤프트 엔진 나셀 (ENG L / ENG R)
    const exIn = isTransport ? 3.8 : 3.2;
    const exOut = isTransport ? 7.6 : 6.6;
    drawPart([[-exOut, -6.5], [-exIn, -6.5], [-exIn, 4.2], [-exOut + 0.6, 4.2]], cEngL, false);
    drawPart([[ exIn, -6.5], [ exOut, -6.5], [ exOut - 0.6, 4.2], [ exIn, 4.2]], cEngR, false);

    // 4) 기수 광학·항전 터렛 (AVIONICS) + 장갑 조종석 (COCKPIT)
    drawPart([[0, -24.5], [-3.4, -15.5], [3.4, -15.5]], cAvn, false);
    drawPart([[0, -14.8], [-2.5, -9.2], [0, -4.6], [2.5, -9.2]], cCock, false);

    // 5) 메인 로터 블레이드 (M-ROTOR: 4엽 X 교차, 동축반전 Ka-52는 상·하부 이중 교차)
    const hubY = -2.2;
    const drawRotorBlade = (angRad, len, halfW, colObj) => {
      const ca = Math.cos(angRad), sa = Math.sin(angRad);
      const nx = -sa * halfW, ny = ca * halfW;
      drawPart([
        [nx, hubY + ny],
        [-nx, hubY - ny],
        [ca * len - nx * 0.72, hubY + sa * len - ny * 0.72],
        [ca * len + nx * 0.72, hubY + sa * len + ny * 0.72],
      ], colObj, false);
    };
    const rLen = cMainR.dead ? 9.5 : 23.8;
    const diagAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    for (let i = 0; i < diagAngles.length; i++) {
      drawRotorBlade(diagAngles[i], rLen, 1.35, cMainR);
    }
    if (isCoax && !cMainR.dead) {
      const coaxAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
      for (let i = 0; i < coaxAngles.length; i++) {
        drawRotorBlade(coaxAngles[i], rLen * 0.80, 1.05, cMainR);
      }
    }
    // 중앙 로터 마스트 허브 캡
    ctx.beginPath();
    ctx.arc(cx, cy + hubY * S, 3.0 * S, 0, Math.PI * 2);
    ctx.fillStyle = cMainR.fill;
    ctx.fill();
    ctx.strokeStyle = cMainR.stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (isCoax) {
      ctx.fillStyle = 'rgba(56, 242, 255, 0.90)';
      ctx.font = `700 ${Math.round(7.2 * S)}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('COAX', cx, cy + 30.8 * S);
    }

    // 6) 회전익 화재 점멸 마커
    const activeHeliFires = (typeof getActiveFireParts === 'function') ? getActiveFireParts(P) : [];
    if (activeHeliFires.length) {
      const hDollPos = {
        mainRotor: [0, hubY],
        tailRotor: [0, 24.5],
        avionics: [0, -18.5],
        cockpit: [0, -9.8],
        fuselage: [0, 2.5],
        engL: [-(exIn + exOut) * 0.5, -1.2],
        engR: [ (exIn + exOut) * 0.5, -1.2],
      };
      const pulse = 0.65 + 0.35 * Math.sin(Date.now() * 0.015);
      for (const fk of activeHeliFires) {
        const pt = hDollPos[fk];
        if (!pt) continue;
        const fx = cx + pt[0] * S, fy = cy + pt[1] * S, fr = (5.0 + 2.0 * pulse) * S;
        const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
        g.addColorStop(0, `rgba(255,250,180,${(0.95 * pulse).toFixed(2)})`);
        g.addColorStop(0.5, `rgba(255,90,20,${(0.85 * pulse).toFixed(2)})`);
        g.addColorStop(1, 'rgba(255,20,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.restore();
    return;
  }

  if (engCount === 6) {
    // [6발 초대형 전략폭격기: BM-335 린드부름 전용 실루엣 — 좌 3발(1·2·3) + 우 3발(4·5·6) 독립 엔진 나셀]
    drawPart([[-5.2, -7], [-29, 3], [-28, 9], [-5.2, 6]], subsysColor(sys.wingL), true);
    drawPart([[ 5.2, -7], [ 29, 3], [ 28, 9], [ 5.2, 6]], subsysColor(sys.wingR), true);
    drawPart([[-4.0, 15], [-16, 20], [-15, 24], [-4.0, 21]], subsysColor(sys.wingL), true);
    drawPart([[ 4.0, 15], [ 16, 20], [ 15, 24], [ 4.0, 21]], subsysColor(sys.wingR), true);
    drawPart([[-5.2, -14], [5.2, -14], [5.2, 22], [-5.2, 22]], subsysColor(sys.fuselage), false);
    drawPart([[0, -26], [-5.0, -14], [5.0, -14]], subsysColor(sys.radome), false);
    const pods6 = [[-23.2, 3.0], [-17.0, 0.5], [-10.5, -2], [10.5, -2], [17.0, 0.5], [23.2, 3.0]];
    for (let i = 0; i < 6; i++) {
      const [ex, ey] = pods6[i];
      drawPart([[ex - 1.6, ey - 3.6], [ex + 1.6, ey - 3.6], [ex + 1.3, ey + 4.4], [ex - 1.3, ey + 4.4]], engSlotColor(i + 1), false);
    }
  } else if (engCount === 4 && acKey === 'ac130') {
    // [4발 터보프롭 건쉽: AC-130 전용 실루엣 — 직선 고익 + 좌 2발(1·2) / 우 2발(3·4) 독립 나셀]
    drawPart([[-5.5, -6], [-29, -3], [-29, 3], [-5.5, 4]], subsysColor(sys.wingL), true);
    drawPart([[ 5.5, -6], [ 29, -3], [ 29, 3], [ 5.5, 4]], subsysColor(sys.wingR), true);
    drawPart([[-4.2, 16], [-15, 18], [-15, 22], [-4.2, 21]], subsysColor(sys.wingL), true);
    drawPart([[ 4.2, 16], [ 15, 18], [ 15, 22], [ 4.2, 21]], subsysColor(sys.wingR), true);
    drawPart([[-5.5, -14], [5.5, -14], [5.2, 22], [-5.2, 22]], subsysColor(sys.fuselage), false);
    drawPart([[0, -25], [-5.2, -14], [5.2, -14]], subsysColor(sys.radome), false);
    const podsAc = [[-20.5, -4.5], [-11.8, -5.5], [11.8, -5.5], [20.5, -4.5]];
    for (let i = 0; i < 4; i++) {
      const [ex, ey] = podsAc[i];
      drawPart([[ex - 2.0, ey - 4.2], [ex + 2.0, ey - 4.2], [ex + 1.6, ey + 4.0], [ex - 1.6, ey + 4.0]], engSlotColor(i + 1), false);
    }
  } else if (engCount === 4 && (acKey === 'h20' || acKey === 'b2a')) {
    // [4발 전익 스텔스 폭격기: B-2A / H-20 전용 실루엣 — 전익기 + 4배기구(1·2·3·4) 독립]
    drawPart([[0, -20], [-28, 8], [-18, 16], [-6, 10], [0, 14]], subsysColor(sys.wingL), true);
    drawPart([[0, -20], [ 28, 8], [ 18, 16], [ 6, 10], [0, 14]], subsysColor(sys.wingR), true);
    drawPart([[0, -20], [-7, -4], [-5, 12], [5, 12], [7, -4]], subsysColor(sys.fuselage), false);
    drawPart([[0, -22], [-4.6, -12], [4.6, -12]], subsysColor(sys.radome), false);
    const xsFw = [-9.5, -5.0, 5.0, 9.5];
    for (let i = 0; i < 4; i++) {
      const ex = xsFw[i];
      drawPart([[ex - 1.6, 5], [ex + 1.6, 5], [ex + 1.3, 13], [ex - 1.3, 13]], engSlotColor(i + 1), false);
    }
  } else if (engCount === 4) {
    // [4발 초음속 전략폭격기: B-1B / Tu-160M2 전용 실루엣 — 가변후퇴익 + 1·2·3·4번 독립 나셀]
    drawPart([[-4.8, -5], [-28, 6], [-26, 12], [-4.8, 7]], subsysColor(sys.wingL), true);
    drawPart([[ 4.8, -5], [ 28, 6], [ 26, 12], [ 4.8, 7]], subsysColor(sys.wingR), true);
    drawPart([[-3.8, 16], [-15, 21], [-14, 24], [-3.8, 21]], subsysColor(sys.wingL), true);
    drawPart([[ 3.8, 16], [ 15, 21], [ 14, 24], [ 3.8, 21]], subsysColor(sys.wingR), true);
    drawPart([[-4.6, -12], [4.6, -12], [4.8, 21], [-4.8, 21]], subsysColor(sys.fuselage), false);
    drawPart([[0, -26], [-4.2, -12], [4.2, -12]], subsysColor(sys.radome), false);
    const xs4 = [-9.6, -6.2, 6.2, 9.6];
    for (let i = 0; i < 4; i++) {
      const ex = xs4[i];
      drawPart([[ex - 1.4, 7], [ex + 1.4, 7], [ex + 1.1, 17], [ex - 1.1, 17]], engSlotColor(i + 1), false);
    }
  } else if (engCount === 3) {
    // [3발 6세대 무미익 대형 타격기: J-36 전용 실루엣 — 다이아몬드 델타익 + 1·2·3번 독립 노즐!]
    drawPart([[-5.5, -10], [-27, 10], [-18, 17], [-5.5, 13]], subsysColor(sys.wingL), true);
    drawPart([[ 5.5, -10], [ 27, 10], [ 18, 17], [ 5.5, 13]], subsysColor(sys.wingR), true);
    drawPart([[-6.5, -10], [6.5, -10], [7.2, 14], [-7.2, 14]], subsysColor(sys.fuselage), false);
    drawPart([[0, -25], [-5.2, -10], [5.2, -10]], subsysColor(sys.radome), false);
    drawPart([[-6.8, 14], [-2.8, 14], [-3.2, 23], [-6.2, 23]], engSlotColor(1), false);
    drawPart([[-2.0, 14], [ 2.0, 14], [ 1.7, 24], [-1.7, 24]], engSlotColor(2), false);
    drawPart([[ 2.8, 14], [ 6.8, 14], [ 6.2, 23], [ 3.2, 23]], engSlotColor(3), false);
  } else {
    // [일반 단발(1) / 쌍발(2) 전투기 실루엣]
    // 1) 좌·우 주익 및 미익 (완파 시 아예 렌더링에서 지워 날개가 날아간 형상으로 표시!)
    drawPart([[-5.5, -4], [-26, 7], [-24, 13], [-5.5, 9]], subsysColor(sys.wingL), true);
    drawPart([[ 5.5, -4], [ 26, 7], [ 24, 13], [ 5.5, 9]], subsysColor(sys.wingR), true);
    drawPart([[-4.5, 14], [-15, 21], [-14, 24], [-4.5, 20]], subsysColor(sys.wingL), true);
    drawPart([[ 4.5, 14], [ 15, 21], [ 14, 24], [ 4.5, 20]], subsysColor(sys.wingR), true);

    // 2) 중앙 동체 (Fuselage — 완파 시 검정색)
    drawPart([[-5.5, -10], [5.5, -10], [6.2, 13], [-6.2, 13]], subsysColor(sys.fuselage), false);

    // 3) 기수 레이돔 (Radome — 완파 시 검정색)
    drawPart([[0, -25], [-4.8, -10], [4.8, -10]], subsysColor(sys.radome), false);

    // 4) 좌·우 엔진 노즐 (Engines — 완파 시 검정색)
    if (engCount === 1) {
      drawPart([[-4.2, 13], [4.2, 13], [3.4, 24], [-3.4, 24]], cEngL, false);
    } else {
      drawPart([[-5.8, 13], [-0.8, 13], [-1.2, 24], [-5.0, 24]], cEngL, false);
      drawPart([[ 0.8, 13], [ 5.8, 13], [ 5.0, 24], [ 1.2, 24]], cEngR, false);
    }
  }

  // 다발기(3/4/6발) 엔진 수 소형 태그
  if (engCount >= 3) {
    ctx.fillStyle = 'rgba(140, 225, 255, 0.85)';
    ctx.font = `700 ${Math.round(7.5 * S)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(`${engCount}x ENG`, cx, cy + 30.5 * S);
  }

  // 5) 조종석 캐노피 (Cockpit — 수리 불가, 전방 상단 캡슐)
  drawPart([[0, -14], [-2.8, -6.5], [0, -1.5], [2.8, -6.5]], subsysColor(sys.cockpit), false);

  // 6) 비행·무장 컴퓨터 코어 (Computer/FCS — 동체 중앙 다이아몬드)
  drawPart([[0, 1.5], [-3.2, 6.0], [0, 10.5], [3.2, 6.0]], subsysColor(sys.computer), false);

  // 7) 화재 발생 부위 점멸 화염 마커
  const activeFires = (typeof getActiveFireParts === 'function') ? getActiveFireParts(P) : [];
  if (activeFires.length) {
    const singleEng = engCount === 1;
    const engFirePosL = engCount === 6 ? [-17.0, 0.5] : (engCount === 4 ? (acKey === 'ac130' ? [-16.0, -5.0] : [-7.8, 12.0]) : (singleEng ? [0, 18.5] : [-3.4, 18.5]));
    const engFirePosR = engCount === 6 ? [ 17.0, 0.5] : (engCount === 4 ? (acKey === 'ac130' ? [ 16.0, -5.0] : [ 7.8, 12.0]) : [3.4, 18.5]);
    const engDollPts = engCount === 6
      ? [[-23.2, 3.0], [-17.0, 0.5], [-10.5, -2.0], [10.5, -2.0], [17.0, 0.5], [23.2, 3.0]]
      : (engCount === 4
        ? (acKey === 'ac130'
          ? [[-20.5, -4.5], [-11.8, -5.5], [11.8, -5.5], [20.5, -4.5]]
          : ((acKey === 'h20' || acKey === 'b2a')
            ? [[-9.5, 9.0], [-5.0, 9.0], [5.0, 9.0], [9.5, 9.0]]
            : [[-9.6, 12.0], [-6.2, 12.0], [6.2, 12.0], [9.6, 12.0]]))
        : (engCount === 3 ? [[-4.8, 18.5], [0, 19.0], [4.8, 18.5]] : []));
    const dollPos = {
      radome: [0, -16],
      cockpit: [0, -8],
      fuselage: [0, 1],
      wingL: [-15, 5],
      wingR: [15, 5],
      engL: engFirePosL,
      engR: engFirePosR,
    };
    for (let i = 0; i < engDollPts.length; i++) dollPos['eng' + (i + 1)] = engDollPts[i];
    const pulse = 0.65 + 0.35 * Math.sin((Date.now() * 0.015));
    for (const fk of activeFires) {
      const pt = dollPos[fk];
      if (!pt) continue;
      const fx = cx + pt[0] * S, fy = cy + pt[1] * S, fr = (5.2 + 2.2 * pulse) * S;
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
      g.addColorStop(0, `rgba(255,250,180,${(0.95 * pulse).toFixed(2)})`);
      g.addColorStop(0.5, `rgba(255,90,20,${(0.85 * pulse).toFixed(2)})`);
      g.addColorStop(1, 'rgba(255,20,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.restore();
}

function drawCockpitInjuryOverlay(ctx, W, P) {
  const sys = P && P.subsys;
  if (!sys || !P.alive) return;
  const isRavenAc = !!(P.ac && P.ac.key === 'adf11f');
  const cSev = isRavenAc ? 0 : (sys.cockpit.sev || 0);
  const compSev = sys.computer.sev || 0;

  if (cSev > 0) {
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(W.t * (3.5 + cSev * 5.0));
    const alpha = clamp(cSev * (0.26 + 0.18 * pulse), 0.05, 0.52);
    const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * (0.45 - 0.18 * cSev), VW / 2, VH / 2, Math.max(VW, VH) * 0.72);
    g.addColorStop(0, 'rgba(180, 0, 20, 0)');
    g.addColorStop(1, `rgba(190, 12, 24, ${alpha.toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);

    // 파일럿 부상으로 인한 시야 왜곡(굴절 스캔라인 & 캐노피 크랙/블러 효과)
    const warpX = Math.sin(W.t * 4.2) * 14 * cSev;
    const warpY = Math.cos(W.t * 3.1) * 9 * cSev;
    ctx.strokeStyle = `rgba(255, 90, 110, ${(0.18 * cSev).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18 + warpX, 18 + warpY, VW - 36, VH - 36);
    if (cSev > 0.35) {
      txt(ctx, `⚠ PILOT INJURY (${Math.round(sys.cockpit.ratio * 100)}% — NON-REPAIRABLE)`, VW / 2 + warpX * 0.5, 138 + warpY * 0.5, '#ff6677', 'center', 12);
    }
    ctx.restore();
  }

  if (compSev > 0 && ((W.t * 18) | 0) % Math.max(2, Math.round(9 - compSev * 7)) === 0) {
    ctx.save();
    ctx.fillStyle = `rgba(125, 255, 180, ${(0.07 * compSev).toFixed(3)})`;
    const gy = ((W.t * 370) % VH) | 0;
    ctx.fillRect(0, gy, VW, 3 + compSev * 8);
    ctx.restore();
  }

  // 부위별 화재 Master Fire Warning 배너 + 엔진 소화기/연료 차단 조작 안내
  const fireParts = (typeof getActiveFireParts === 'function') ? getActiveFireParts(P) : [];
  if (fireParts.length) {
    ctx.save();
    const blink = 0.55 + 0.45 * Math.sin(W.t * 11.0);
    const hasEngFire = fireParts.some((k) => k === 'engL' || k === 'engR' || /^eng[1-6]$/.test(k));
    const engCntF = (typeof getPlayerEngineCount === 'function') ? getPlayerEngineCount(P) : ((typeof isSingleEngineAc === 'function' && isSingleEngineAc(P.ac, P)) ? 1 : 2);
    const singleEng = engCntF <= 1;
    const partNames = fireParts.map((k) => {
      if (singleEng && k === 'engL') return '엔진';
      return (typeof SUBSYS_LABELS !== 'undefined' && SUBSYS_LABELS[k]) ? SUBSYS_LABELS[k].replace(/\s*\(.*?\)/g, '') : k;
    });
    const bw = hasEngFire ? 470 : 340;
    const bh = hasEngFire ? 50 : 34;
    const bx = VW / 2 - bw / 2, by = 92;
    ctx.fillStyle = `rgba(120, 16, 8, ${(0.65 + 0.25 * blink).toFixed(2)})`;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = `rgba(255, 95, 40, ${(0.7 + 0.3 * blink).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    const fuelTxt = (P.fireFuelBurnLbPerSec || 0) > 1 ? ` · 연료 급속연소 -${Math.round(P.fireFuelBurnLbPerSec)}lb/s` : '';
    txtFit(ctx, `🔥 MASTER FIRE WARNING: ${partNames.join(' · ')}${fuelTxt}`, VW / 2, by + 20, bw - 18, '#fff2b0', 'center', 13, 9.5);
    if (hasEngFire) {
      const cutGuide = singleEng
        ? '[Shift+1] 연료차단(저확률 소화)'
        : (engCntF === 2 ? '[Shift+1/2] 좌·우 연료차단(저확률 소화)' : `[Shift+1~${engCntF}] 개별 엔진 연료차단(저확률 소화)`);
      txtFit(ctx, `[Shift+F] 엔진 소화기(즉시 소화·엔진 포기)  |  ${cutGuide}`, VW / 2, by + 40, bw - 18, '#ffd27a', 'center', 11, 8.5);
    }
    ctx.restore();
  } else if (P.engFuelCut && typeof getPlayerEngineRestartRisk === 'function') {
    // 엔진 화재 소화 완료 후 연료 차단 상태: 공중 재시동 결정 전 개별 엔진별 위험 등급(LOW/MED/HIGH/CRITICAL) 안내
    const engSlotsUi = (typeof getEngineSlotKeys === 'function') ? getEngineSlotKeys(P) : ['L', 'R'];
    const singleEng = engSlotsUi.length <= 1;
    const cutSides = engSlotsUi.filter((s) => P.engFuelCut[s] && !(P.engExploded && P.engExploded[s]) && !(P.engExtinguished && P.engExtinguished[s]));
    const risky = cutSides
      .map((s) => ({ s, risk: getPlayerEngineRestartRisk(P, s) }))
      .filter((it) => it.risk && it.risk.tier !== 'NONE');
    if (risky.length) {
      ctx.save();
      const hasCrit = risky.some((it) => it.risk.tier === 'CRITICAL');
      const pulse = hasCrit ? (0.55 + 0.45 * Math.sin(W.t * 10)) : 0.85;
      const topCol = risky.reduce((best, it) => {
        const order = { LOW: 1, MED: 2, HIGH: 3, CRITICAL: 4 };
        return (order[it.risk.tier] || 0) > (order[best.tier] || 0) ? it.risk : best;
      }, risky[0].risk).col;
      const bw = 440, bh = 36, bx = VW / 2 - bw / 2, by = 92;
      ctx.fillStyle = `rgba(22, 16, 10, ${(0.76 * pulse).toFixed(2)})`;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = topCol;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx, by, bw, bh);
      const tags = risky.map((it) => {
        const lbl = singleEng
          ? 'ENG[Shift+1]'
          : (it.s === 'L' ? 'ENG L[Shift+1]' : (it.s === 'R' ? 'ENG R[Shift+2]' : `ENG ${it.s}[Shift+${it.s}]`));
        return `${lbl} RESTART RISK: ${it.risk.tier}`;
      }).join('  |  ');
      txtFit(ctx, tags, VW / 2, by + 22, bw - 18, topCol, 'center', 12, 9);
      ctx.restore();
    }
  }
}

function drawCarrierArrestingWires3D(ctx, W, cp) {
  const dCam = V.dist(CAM.pos, cp), fog = Math.min(0.68, dCam / 90000);
  // 1) 항모 하부 선체 외벽(측면/함미/함수만 8분할 렌더링 — 상면을 덮어쓰지 않고 근접 클리핑 소실 방지)
  const deckY = 16.08;
  const segLen = 115;
  const hullL = rgb([74, 84, 96], 0.62, fog);
  const hullR = rgb([74, 84, 96], 0.72, fog);
  const hullEnd = rgb([74, 84, 96], 0.78, fog);
  for (let z0 = -460; z0 < 460; z0 += segLen) {
    const z1 = Math.min(460, z0 + segLen);
    if (CAM.pos[0] < cp[0] - 20) {
      poly(ctx, [[cp[0] - 34, 0, cp[2] + z0], [cp[0] - 34, 0, cp[2] + z1], [cp[0] - 34, deckY, cp[2] + z1], [cp[0] - 34, deckY, cp[2] + z0]], hullL);
    }
    if (CAM.pos[0] > cp[0] + 20) {
      poly(ctx, [[cp[0] + 34, 0, cp[2] + z0], [cp[0] + 34, 0, cp[2] + z1], [cp[0] + 34, deckY, cp[2] + z1], [cp[0] + 34, deckY, cp[2] + z0]], hullR);
    }
  }
  poly(ctx, [[cp[0] - 34, 0, cp[2] - 460], [cp[0] + 34, 0, cp[2] - 460], [cp[0] + 34, deckY, cp[2] - 460], [cp[0] - 34, deckY, cp[2] - 460]], hullEnd);
  poly(ctx, [[cp[0] - 34, 0, cp[2] + 460], [cp[0] + 34, 0, cp[2] + 460], [cp[0] + 34, deckY, cp[2] + 460], [cp[0] - 34, deckY, cp[2] + 460]], hullEnd);

  // 2) 비행갑판 아스팔트 상면 (y = 16.08m): 긴 단일 폴리곤의 클리핑 왜곡/소실을 막기 위해 8개 구간으로 분할 렌더링
  for (let z0 = -460; z0 < 460; z0 += segLen) {
    const z1 = Math.min(460, z0 + segLen);
    poly(ctx, [
      [cp[0] - 33.5, deckY, cp[2] + z0],
      [cp[0] + 33.5, deckY, cp[2] + z0],
      [cp[0] + 33.5, deckY, cp[2] + z1],
      [cp[0] - 33.5, deckY, cp[2] + z1],
    ], rgb([46, 50, 56], 1.0, fog), 'rgba(30,34,40,0.45)');
  }

  // 2-B) 우현 아일랜드 함교(Island Superstructure) — 원거리/근접 착함 정렬 시 항모 시인성 대폭 향상
  if (typeof drawBlock === 'function') {
    drawBlock(ctx, [cp[0] + 27, deckY, cp[2] + 40], 5.5, 22, 34, 0, [96, 106, 118], fog);
    drawBlock(ctx, [cp[0] + 27, deckY + 22, cp[2] + 46], 3.2, 12, 10, 0, [112, 122, 134], fog);
  }

  // 3) 활주로 좌·우 백색 안전 경계선 (x = ±28m) 및 함미 램프(Ramp) 적백 경고 임계선
  const markY = 16.16;
  for (const sx of [-28, 20]) {
    poly(ctx, [
      [cp[0] + sx - 0.7, markY, cp[2] - 445],
      [cp[0] + sx + 0.7, markY, cp[2] - 445],
      [cp[0] + sx + 0.7, markY, cp[2] + 445],
      [cp[0] + sx - 0.7, markY, cp[2] + 445],
    ], 'rgba(225, 232, 240, 0.75)');
  }
  // 함미/함수 착함 진입단 램프 경고 줄무늬
  for (const zEnd of [-454, 446]) {
    for (let bx = -24; bx <= 16; bx += 8) {
      poly(ctx, [
        [cp[0] + bx, markY, cp[2] + zEnd],
        [cp[0] + bx + 5, markY, cp[2] + zEnd],
        [cp[0] + bx + 5, markY, cp[2] + zEnd + 8],
        [cp[0] + bx, markY, cp[2] + zEnd + 8],
      ], 'rgba(235, 185, 65, 0.85)');
    }
  }

  // 4) 활주로 중앙 황색 점선 (x = -4m: 우현 아일랜드 함교와 간섭 없는 착함 중심선)
  const clX = cp[0] - 3.5;
  for (let z = cp[2] - 420; z < cp[2] + 410; z += 75) {
    poly(ctx, [
      [clX - 1.2, markY, z],
      [clX + 1.2, markY, z],
      [clX + 1.2, markY, z + 38],
      [clX - 1.2, markY, z + 38],
    ], 'rgb(240, 215, 95)');
  }

  // 5) 1~5번 어레스팅 와이어 (3D 갑판 밴드 + 양단 앵커 플레이트 + 2D 고대비 케이블 실선 + 와이어 번호 마커)
  const C = typeof CARRIER_LANDING_SPEC !== 'undefined' ? CARRIER_LANDING_SPEC : null;
  const wires = (C && C.wires) || [];
  const P = W.player;
  const appSign = (P && P.pos[2] > cp[2] + 300 && P.vel[2] < 0) ? -1 : 1;
  const wireY = 16.24;

  // #3 타겟 와이어 주변 터치다운 존(Touchdown Box) 하이라이트 테두리
  const w3Spec = wires.find((w) => w.num === 3);
  const w3Rel = (w3Spec && w3Spec.relDist != null) ? w3Spec.relDist : -150;
  const w3Z = cp[2] + w3Rel * appSign;
  poly(ctx, [
    [cp[0] - 26, markY, w3Z - 24],
    [cp[0] + 18, markY, w3Z - 24],
    [cp[0] + 18, markY, w3Z + 24],
    [cp[0] - 26, markY, w3Z + 24],
  ], 'rgba(255, 215, 60, 0.14)', 'rgba(255, 220, 70, 0.55)');

  for (const w of wires) {
    const wz = cp[2] + w.relDist * appSign;
    const isTarget = w.num === 3;
    const isFirst = w.num === 1;
    const col3d = isTarget ? 'rgba(255, 230, 65, 0.96)' : isFirst ? 'rgba(255, 145, 65, 0.88)' : 'rgba(130, 235, 255, 0.85)';
    const halfThick = isTarget ? 2.2 : 1.3;

    // (a) 3D 갑판 위 와이어 띠
    poly(ctx, [
      [cp[0] - 27, wireY, wz - halfThick],
      [cp[0] + 19, wireY, wz - halfThick],
      [cp[0] + 19, wireY, wz + halfThick],
      [cp[0] - 27, wireY, wz + halfThick],
    ], col3d);

    // (b) 와이어 좌·우 끝단 도르래(Sheave) 앵커 마커 박스 (낮은 시점에서도 와이어 위치가 한눈에 보이도록)
    for (const ax of [cp[0] - 29.5, cp[0] + 20.5]) {
      poly(ctx, [
        [ax - 1.8, wireY + 0.05, wz - 3.2],
        [ax + 1.8, wireY + 0.05, wz - 3.2],
        [ax + 1.8, wireY + 0.05, wz + 3.2],
        [ax - 1.8, wireY + 0.05, wz + 3.2],
      ], isTarget ? '#ffea4a' : isFirst ? '#ff9a4a' : '#7dff8a');
    }

    // (c) 2D 전용 선분 클리핑 투영 실선(clipBeam2D): 근접/저고도 시점에서도 와이어가 절대 사라지거나 깨지지 않도록 보정
    const seg2d = (typeof clipBeam2D === 'function')
      ? clipBeam2D([cp[0] - 28, wireY + 0.12, wz], [cp[0] + 20, wireY + 0.12, wz])
      : null;
    if (seg2d && seg2d.length >= 2) {
      const s0 = seg2d[0], s1 = seg2d[1];
      ctx.save();
      ctx.strokeStyle = 'rgba(10, 15, 20, 0.85)';
      ctx.lineWidth = isTarget ? 5.5 : 4.0;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      ctx.strokeStyle = isTarget ? '#ffea4a' : isFirst ? '#ff9a4a' : '#7dff8a';
      ctx.lineWidth = isTarget ? 3.2 : 2.2;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      if (dCam < 3400) {
        const lbl = isTarget ? '★#3 TARGET' : `#${w.num}`;
        txt(ctx, lbl, s0[0] - 8, s0[1] + 4, isTarget ? '#ffea4a' : isFirst ? '#ffaa55' : '#8de4ff', 'right', isTarget ? 12 : 11);
      }
      ctx.restore();
    }
  }
}

function drawCarrierIflolsHud(ctx, W, P) {
  if (!P || !P.alive) return;
  const cp = typeof getActiveCarrierPos === 'function' ? getActiveCarrierPos(W) : null;
  if (!cp) return;
  if (W.mission === 8 && !(typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(P.ac))) return;

  const C = typeof CARRIER_LANDING_SPEC !== 'undefined' ? CARRIER_LANDING_SPEC : { iflolsRange: 9500, targetGlideDeg: 3.5, maxBallDeg: 1.8, deckY: 16.2 };
  const dHoriz = Math.hypot(P.pos[0] - cp[0], P.pos[2] - cp[2]);
  if (dHoriz > (C.iflolsRange || 9500)) return;

  // 기어를 내렸거나 귀환 페이즈이거나 항모 3.8km 이내일 때 IFLOLS 표시
  const showIflols = P.gear || W.phase === 'RTB' || W.phase === 'ABORT_RTB' || dHoriz <= 3800 || P.onGround;
  if (!showIflols) return;

  // 진입 방향 기준 #3 타겟 와이어의 월드 좌표
  const appSign = (P.pos[2] > cp[2] + 300 && P.vel[2] < 0) ? -1 : 1;
  const w3Ifl = (C && C.wires && C.wires.find((w) => w.num === 3));
  const w3RelIfl = (w3Ifl && w3Ifl.relDist != null) ? w3Ifl.relDist : -150;
  const wire3Pos = [cp[0], C.deckY + (P.ac.gearH || 1.8), cp[2] + w3RelIfl * appSign];
  const distToWire3 = Math.max(1, Math.hypot(P.pos[0] - wire3Pos[0], P.pos[2] - wire3Pos[2]));
  const altAboveDeck = P.pos[1] - wire3Pos[1];
  const curGlideDeg = Math.atan2(altAboveDeck, distToWire3) * R2D;
  const glideErrDeg = curGlideDeg - (C.targetGlideDeg || 3.5); // +면 HIGH(높음), -면 LOW(낮음/램프 충돌 위험)
  const lineUpErrM = P.pos[0] - cp[0]; // 좌우 중심선 오차(m)

  const bx = Math.max(16, Math.floor(VW * 0.19) - 118);
  const by = VH / 2 - 110, bw = 96, bh = 210;
  ctx.save();
  drawChamferBox(ctx, bx, by, bw, bh, 'rgba(6, 18, 16, 0.88)', 'rgba(125, 255, 138, 0.55)', 7, 1.5);
  txt(ctx, 'IFLOLS // LSO', bx + bw / 2, by + 16, '#7dff8a', 'center', 11);
  txt(ctx, `${(distToWire3 / 1000).toFixed(2)}km`, bx + bw / 2, by + 30, '#8de4ff', 'center', 11);

  // 수직 글라이드슬로프 렌즈 트랙 & 좌우 녹색 기준등(Datum Lights)
  const trackX = bx + bw / 2, trackTop = by + 44, trackBot = by + 154, trackMid = (trackTop + trackBot) / 2, trackHalfH = (trackBot - trackTop) / 2;
  ctx.fillStyle = 'rgba(12, 28, 22, 0.95)';
  ctx.fillRect(trackX - 10, trackTop, 20, trackBot - trackTop);
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.4)';
  ctx.strokeRect(trackX - 10, trackTop, 20, trackBot - trackTop);

  // 좌우 녹색 기준선 (Datum Bars — 이 선에 미트볼을 맞추면 정확히 #3 와이어에 걸림!)
  ctx.strokeStyle = '#3f3';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(trackX - 28, trackMid); ctx.lineTo(trackX - 11, trackMid);
  ctx.moveTo(trackX + 11, trackMid); ctx.lineTo(trackX + 28, trackMid);
  ctx.stroke();
  for (let k = -2; k <= 2; k++) {
    if (k === 0) continue;
    const dgX1 = trackX - 24, dgX2 = trackX + 24;
    ctx.fillStyle = '#3f3';
    ctx.fillRect(dgX1 + k * 3, trackMid - 1.5, 2, 3);
    ctx.fillRect(dgX2 + k * 3, trackMid - 1.5, 2, 3);
  }

  // 미트볼(Meatball) 위치: 높으면(glideErrDeg > 0) 위쪽, 낮으면(glideErrDeg < 0) 아래쪽(붉은색 경고)
  const normBall = clamp(glideErrDeg / (C.maxBallDeg || 1.8), -1, 1);
  const ballY = trackMid - normBall * (trackHalfH - 8);
  const isLow = glideErrDeg < -0.45, isHigh = glideErrDeg > 0.45;
  const ballCol = isLow ? '#ff3333' : isHigh ? '#ffaa33' : '#ffea44';

  ctx.fillStyle = ballCol;
  ctx.beginPath(); ctx.arc(trackX, ballY, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(trackX, ballY, 7, 0, Math.PI * 2); ctx.stroke();

  // 하단 좌우 정렬(Line-up) 표시바 및 LSO 콜아웃
  const luX = clamp(trackX + (lineUpErrM / 32) * 32, bx + 12, bx + bw - 12);
  ctx.strokeStyle = Math.abs(lineUpErrM) < 8 ? '#7dff8a' : '#ffaa44';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(luX, trackBot + 6); ctx.lineTo(luX, trackBot + 16); ctx.stroke();

  let lsoCall = 'ON GLIDE (#3)';
  let lsoCol = '#7dff8a';
  if (P.onGround && P.carrierBolter) { lsoCall = 'BOLTER! GO!'; lsoCol = '#ff3333'; }
  else if (P.onGround && P.carrierWire) { lsoCall = `TRAP #${P.carrierWire.num} WIRE`; lsoCol = P.carrierWire.col || '#ffd24a'; }
  else if (!P.gear) { lsoCall = 'DROP GEAR [G]'; lsoCol = '#ff4444'; }
  else if (isLow) { lsoCall = 'LOW! POWER!'; lsoCol = '#ff3333'; }
  else if (isHigh) { lsoCall = 'HIGH (LONG)'; lsoCol = '#ffaa33'; }

  txt(ctx, lsoCall, bx + bw / 2, by + bh - 20, lsoCol, 'center', 10);
  txt(ctx, `GS ${curGlideDeg.toFixed(1)}° / 3.5°`, bx + bw / 2, by + bh - 6, '#9bc', 'center', 10);
  ctx.restore();
}

function drawTfrRibbon3D(ctx, W, P) {
  const rib = P && P.tfrRibbon;
  if (!rib || rib.length < 2) return;
  ctx.save();

  // 뒤에서 앞으로(원거리 -> 근거리) 그리며 기체 폭만큼의 3D 반투명 초록/하늘색 띠와 양측 엣지 레일을 렌더링
  for (let i = rib.length - 1; i >= 1; i--) {
    const cur = rib[i - 1], nxt = rib[i];
    const quad = [cur.left, cur.right, nxt.right, nxt.left];
    const turnMag = Math.min(1, Math.abs(nxt.bankDeg || 0) / 38);
    const alpha = clamp(0.32 * (1 - i / (rib.length + 2)), 0.06, 0.30);

    // 롤(선회)해야 하는 커브 구간에서는 띠 색상이 에메랄드/시안에서 골드/옐로우로 변하며 시각적으로 회전 구간임을 강조!
    const rCol = Math.round(45 + 210 * turnMag);
    const gCol = Math.round(245 - 25 * turnMag);
    const bCol = Math.round(145 * (1 - turnMag));
    const fillCol = `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha.toFixed(3)})`;
    const strokeCol = `rgba(${rCol}, ${gCol}, ${bCol}, ${(alpha * 2.4).toFixed(3)})`;

    poly(ctx, quad, fillCol, strokeCol);

    // 3마디마다 진행 방향 셰브론(Chevron, >>>) 화살표를 띠 내부에 그려 속도감과 최적 진입 각도를 표시
    if (i % 2 === 1) {
      const sL = proj(cur.left), sR = proj(cur.right), sC = proj(nxt.center);
      if (sL && sR && sC) {
        ctx.strokeStyle = `rgba(220, 255, 235, ${(alpha * 2.5).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sL[0], sL[1]);
        ctx.lineTo(sC[0], sC[1]);
        ctx.lineTo(sR[0], sR[1]);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawJettisonAndTfrHud(ctx, W, P) {
  if (!P || !P.alive) return;

  // 0) 전술 지도 핑(P.kh29Pt) 3D HUD 웨이포인트 마커 (모든 기체 공용 목표 확인 + TFR 최종 목적지 표시)
  if (P.kh29Pt) {
    const isTfrGuided = !!(P.hasTfr && P.tfrOn);
    const wpAlt = terrainH(P.kh29Pt[0], P.kh29Pt[2]) + (isTfrGuided ? 100 : 18);
    const wp = [P.kh29Pt[0], wpAlt, P.kh29Pt[2]];
    const dPing = Math.hypot(P.kh29Pt[0] - P.pos[0], P.kh29Pt[2] - P.pos[2]);
    const dkStr = (dPing / 1000).toFixed(1) + 'km';
    const pCol = isTfrGuided ? '#4cffb8' : (P.hasTfr ? '#5cf' : '#ffd24a');
    const lbl = isTfrGuided
      ? (P.tfrDestReached ? '★ TFR DEST REACHED' : `TFR DEST · ${dkStr}`)
      : (P.hasTfr ? `TFR PING · ${dkStr}` : `PING · ${dkStr}`);
    const s = proj(wp);
    const onScreen = s && s[0] >= 28 && s[0] <= VW - 28 && s[1] >= 28 && s[1] <= VH - 28;
    ctx.save();
    if (onScreen) {
      ctx.strokeStyle = pCol;
      ctx.lineWidth = isTfrGuided ? 2 : 1.6;
      const r = isTfrGuided ? 10 : 8;
      ctx.beginPath();
      ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]);
      ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(s[0], s[1], 2.2, 0, Math.PI * 2); ctx.fillStyle = pCol; ctx.fill();
      txt(ctx, lbl, s[0], s[1] - r - 6, pCol, 'center', 11);
    } else if (typeof CAM !== 'undefined' && CAM && CAM.pos) {
      // 화면 밖일 때 가장자리 방향 화살표로 핑/TFR 목적지 방향 안내
      const rel = V.sub(wp, CAM.pos);
      const rx = V.dot(rel, CAM.r), ry = V.dot(rel, CAM.u), rz = V.dot(rel, CAM.f);
      let dx = rx, dy = -ry;
      if (rz < 0 && Math.hypot(dx, dy) < 1e-3) dx = 1;
      const ang = Math.atan2(dy, dx);
      const pad = 44;
      const ex = clamp(VW / 2 + Math.cos(ang) * (VW * 0.44), pad, VW - pad);
      const ey = clamp(VH / 2 + Math.sin(ang) * (VH * 0.40), pad, VH - pad);
      ctx.translate(ex, ey);
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = pCol;
      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      txt(ctx, lbl, 0, -12, pCol, 'center', 10.5);
    }
    ctx.restore();
  }

  // 1) TFR 가동 중 HUD 상단/중앙 최적 진입 각도(권장 롤 뱅크 각도) 및 AGL 100m 고정 표시
  if (P.hasTfr && P.tfrOn) {
    const aglNow = Math.max(0, P.pos[1] - terrainH(P.pos[0], P.pos[2]));
    const recBank = P.tfrRecBankDeg || 0;
    const curBank = Math.asin(clamp(P.r[1], -1, 1)) * R2D;
    const bankErr = recBank - curBank;
    const wallWarn = P.tfrWallWarn || 0;
    const needTurn = Math.abs(recBank) >= 6;
    const col = wallWarn !== 0 ? '#ff5a4a' : (needTurn ? '#ffd24a' : '#7dff8a');
    const destInfo = P.kh29Pt
      ? (P.tfrDestReached
        ? ' · ★ DEST REACHED'
        : ` · DEST ${(((P.tfrDestDist != null ? P.tfrDestDist : Math.hypot(P.kh29Pt[0] - P.pos[0], P.kh29Pt[2] - P.pos[2])) / 1000)).toFixed(1)}km / ${String(Math.round(P.tfrDestBrg || 0)).padStart(3, '0')}°`)
      : ' · [M: 목적지 핑]';

    const tfrL1 = `TFR AUTO-PITCH [AGL ${aglNow.toFixed(0)}m / 100m]${destInfo} · AoA/TURN BOOST`;
    const turnGuide = wallWarn !== 0
      ? (wallWarn > 0
        ? `⚠ CANYON WALL — ◀ ROLL LEFT NOW! (협곡 벽 근접 · 즉시 좌선회 롤)`
        : `⚠ CANYON WALL — ROLL RIGHT NOW! ▶ (협곡 벽 근접 · 즉시 우선회 롤)`)
      : Math.abs(bankErr) < 6
        ? `★ CORRIDOR ALIGNED (권장 뱅크 ${recBank >= 0 ? '+' : ''}${recBank.toFixed(0)}°)`
        : bankErr > 0
          ? `◀ ROLL LEFT (${Math.abs(bankErr).toFixed(0)}° 좌선회 롤하여 휘어진 진입 띠를 따라가십시오)`
          : `ROLL RIGHT ▶ (${Math.abs(bankErr).toFixed(0)}° 우선회 롤하여 휘어진 진입 띠를 따라가십시오)`;
    const bw = Math.min(VW - 40, Math.max(420, Math.ceil(Math.max(measureTxtW(ctx, tfrL1, 11), measureTxtW(ctx, turnGuide, 11))) + 32));
    const bx = VW / 2 - bw / 2, by = VH - 72, bh = 36;
    drawChamferBox(ctx, bx, by, bw, bh, wallWarn !== 0 ? 'rgba(42, 12, 10, 0.90)' : 'rgba(5, 20, 16, 0.86)', col, 6, wallWarn !== 0 ? 2 : 1.5);
    txtFit(ctx, tfrL1, VW / 2, by + 14, bw - 22, wallWarn !== 0 ? '#ffaa88' : '#7dff8a', 'center', 11, 8.5);
    txtFit(ctx, turnGuide, VW / 2, by + 29, bw - 22, col, 'center', 11, 8.5);
  }

  // 2) J키 길게 누르기(비상 무장 투하 — Emergency Jettison) 홀드 프로그레스 게이지
  if ((P.jettisonHoldT || 0) > 0.04) {
    const reqT = (typeof JETTISON_SPEC !== 'undefined' && JETTISON_SPEC.holdTime) || 0.65;
    const frac = clamp(P.jettisonHoldT / reqT, 0, 1);
    const jetL1 = `⚠ EMERGENCY JETTISON [HOLD J] — ${(frac * 100).toFixed(0)}%`;
    const jetL2 = '공대공 및 가상기 특수 무장을 제외한 모든 외부 탑재물·보조연료탱크를 분리합니다';
    const bw = Math.min(VW - 40, Math.max(380, Math.ceil(Math.max(measureTxtW(ctx, jetL1, 13), measureTxtW(ctx, jetL2, 10))) + 32));
    const bx = VW / 2 - bw / 2, by = VH * 0.30, bh = 44;
    drawChamferBox(ctx, bx, by, bw, bh, 'rgba(36, 12, 10, 0.92)', '#ffaa33', 7, 2);
    txtFit(ctx, jetL1, VW / 2, by + 17, bw - 22, '#ffd24a', 'center', 13, 9.5);
    txtFit(ctx, jetL2, VW / 2, by + 31, bw - 22, '#ffd8c0', 'center', 10, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(bx + 14, by + 35, bw - 28, 5);
    ctx.fillStyle = '#ff5533';
    ctx.fillRect(bx + 14, by + 35, (bw - 28) * frac, 5);
  }
}

function drawXanxusObj(ctx, W, xb) {
  if (!xb) return;
  const dCam = V.dist(CAM.pos, xb.pos), fog = Math.min(0.68, dCam / 100000);
  const toW = (rel) => xanxusToWorld(xb, rel);

  const darkHull   = xb.alive ? [54, 60, 70]  : [28, 30, 32];
  const midHull    = xb.alive ? [76, 84, 96]  : [36, 38, 40];
  const lightHull  = xb.alive ? [96, 105, 118]: [44, 46, 50];
  const deckCol    = xb.alive ? [66, 73, 84]  : [32, 34, 36];
  const skirtCol   = xb.alive ? [84, 92, 106] : [38, 40, 44];
  const seamCol    = xb.alive ? [32, 36, 44]  : [20, 20, 22];
  const turretCol  = xb.alive ? [62, 70, 82]  : [30, 32, 35];

  // -----------------------------------------------------------------
  // 1) 하부 주 선체 및 다면체 스텔스 현측 (전장 468m: z = -234 ~ +234, 전폭 80m: x = -40 ~ +40, 갑판 높이 24m)
  // -----------------------------------------------------------------
  // (a) 중앙 메인 장갑 차체 (z: -115 ~ +105, 반폭 34m, 높이 24m)
  drawBlock(ctx, xb.pos, 34, 24, 112, 0, midHull, fog);

  // (b) 전방 예리한 테이퍼 함수 (z: +105 ~ +234, 끝단 폭이 좁아지는 스텔스 함수 폴리곤)
  const bowTop = [
    [-32, 24, 105], [32, 24, 105], [17, 24, 185], [2.5, 25, 234], [-2.5, 25, 234], [-17, 24, 185]
  ].map(toW);
  const bowPort = [
    [-32, 24, 105], [-17, 24, 185], [-2.5, 25, 234], [-1.5, 2, 224], [-14, 2, 180], [-30, 2, 105]
  ].map(toW);
  const bowStbd = [
    [32, 24, 105], [30, 2, 105], [14, 2, 180], [1.5, 2, 224], [2.5, 25, 234], [17, 24, 185]
  ].map(toW);
  poly(ctx, bowPort, rgb(midHull, 0.72, fog), 'rgba(20,25,32,0.5)');
  poly(ctx, bowStbd, rgb(lightHull, 0.88, fog), 'rgba(20,25,32,0.5)');
  poly(ctx, bowTop,  rgb(deckCol, 0.95, fog), 'rgba(30,38,48,0.5)');
  // 함수 측면 어두운 센서/앵커 슬릿 디테일
  poly(ctx, [[-21, 16, 155], [-12, 16, 195], [-12, 12, 193], [-21, 12, 153]].map(toW), rgb(seamCol, 0.8, fog));
  poly(ctx, [[21, 16, 155], [21, 12, 153], [12, 12, 193], [12, 16, 195]].map(toW), rgb(seamCol, 0.8, fog));

  // (c) 후방 선미 쿼터데크 & 헬리데크 선체 (z: -234 ~ -112, 높이 22m, 후방 테이퍼 반폭 28m -> 22m)
  const aftTop = [
    [-30, 22, -112], [30, 22, -112], [23, 22, -234], [-23, 22, -234]
  ].map(toW);
  const aftPort = [
    [-30, 22, -112], [-23, 22, -234], [-20, 2, -226], [-28, 2, -112]
  ].map(toW);
  const aftStbd = [
    [30, 22, -112], [28, 2, -112], [20, 2, -226], [23, 22, -234]
  ].map(toW);
  const aftStern = [
    [-23, 22, -234], [23, 22, -234], [20, 2, -226], [-20, 2, -226]
  ].map(toW);
  poly(ctx, aftPort,  rgb(midHull, 0.68, fog), 'rgba(20,25,32,0.5)');
  poly(ctx, aftStbd,  rgb(lightHull, 0.84, fog), 'rgba(20,25,32,0.5)');
  poly(ctx, aftStern, rgb(darkHull, 0.60, fog), 'rgba(20,25,32,0.5)');
  poly(ctx, aftTop,   rgb(deckCol, 0.92, fog), 'rgba(35,42,52,0.5)');

  // 후방 헬리데크 착륙장 마킹ライン (z: -165 ~ -225)
  poly(ctx, [[-17, 22.3, -168], [17, 22.3, -168], [15, 22.3, -224], [-15, 22.3, -224]].map(toW), 'rgba(210, 220, 230, 0.22)', 'rgba(220, 230, 240, 0.55)');

  // -----------------------------------------------------------------
  // 2) 중앙 상부 구조물 (전고 65m): 계단식 장갑 시타델 + 피라미드 첨탑 마스트(65m) + 원뿔형 후방 레이더 타워(54m)
  // -----------------------------------------------------------------
  // 1단 베이스 시타델 케이싱 (y: 24 ~ 34m, z: -90 ~ +88, 반폭 24m)
  drawBlock(ctx, [xb.pos[0], xb.pos[1] + 24, xb.pos[2] - 2], 24, 10, 88, 0, midHull, fog);
  // 2단 경사 장갑 함교 블록 (y: 34 ~ 45m, z: -42 ~ +48, 반폭 17m)
  drawBlock(ctx, [xb.pos[0], xb.pos[1] + 34, xb.pos[2] + 6], 17, 11, 44, 0, lightHull, fog);
  // 3단 상부 전투지휘소 브릿지 (y: 45 ~ 51m, z: -22 ~ +32, 반폭 11m)
  drawBlock(ctx, [xb.pos[0], xb.pos[1] + 45, xb.pos[2] + 6], 11, 6, 26, 0, midHull, fog);
  // 전방·후방 브릿지 장갑창 슬릿
  poly(ctx, [[-8, 49, 32.3], [8, 49, 32.3], [8, 47, 32.3], [-8, 47, 32.3]].map(toW), 'rgba(180, 235, 255, 0.75)');

  // 중앙 메인 피라미드 마스트 & 통합 센서 첨탑 (y: 51m ~ 65m, 총 높이 65m 달성!)
  const spireBaseY = 51, spireMidY = 58, spireTopY = 65, spireZ = 6;
  const pyrFaces = [
    [[0, spireMidY, spireZ], [-6, spireBaseY, spireZ + 6], [6, spireBaseY, spireZ + 6]],
    [[0, spireMidY, spireZ], [6, spireBaseY, spireZ + 6],  [6, spireBaseY, spireZ - 6]],
    [[0, spireMidY, spireZ], [6, spireBaseY, spireZ - 6],  [-6, spireBaseY, spireZ - 6]],
    [[0, spireMidY, spireZ], [-6, spireBaseY, spireZ - 6], [-6, spireBaseY, spireZ + 6]],
  ];
  for (const pf of pyrFaces) poly(ctx, pf.map(toW), rgb(lightHull, 0.92, fog), 'rgba(25,30,38,0.5)');
  // 첨탑 안테나 마스트 (58m ~ 65m)
  drawBlock(ctx, toW([0, 58, spireZ]), 1.1, 7, 1.1, 0, [130, 140, 155], fog);

  // 후방 독립 원뿔형 레이더 마스트 타워 + 상단 디스크 레이돔 (사진 중앙 후방의 상징적인 둥근 레이돔 타워, z: -56, y: 34 ~ 55m)
  drawBlock(ctx, toW([0, 34, -56]), 4.2, 11, 4.2, 0, darkHull, fog);
  drawBlock(ctx, toW([0, 45, -56]), 2.6, 7, 2.6, 0, midHull, fog);
  drawBlock(ctx, toW([0, 52, -56]), 6.8, 2.6, 6.8, 0, lightHull, fog);

  // -----------------------------------------------------------------
  // 3) 주포탑 (사진과 동일한 전방 배면 배치 A·B 포탑 + 후방 X 포탑, 장포신 3연장 스텔스 레일건)
  // -----------------------------------------------------------------
  const drawStealthTurret = (turretCenterRel, dirSign, isCharging, aimDir) => {
    const tc = toW(turretCenterRel);
    // 각진 스텔스 포탑 하우징
    drawBlock(ctx, [tc[0], tc[1] - 3, tc[2]], 10.5, 6.5, 14, 0, turretCol, fog);
    drawBlock(ctx, [tc[0], tc[1] + 3.5, tc[2] - dirSign * 2], 7.5, 2.5, 9, 0, lightHull, fog);
    // 3연장 장포신 레일건 배럴
    for (const bx of [-3.2, 0, 3.2]) {
      const b0 = toW([turretCenterRel[0] + bx - 0.55, turretCenterRel[1] + 1.2, turretCenterRel[2] + dirSign * 12]);
      const b1 = toW([turretCenterRel[0] + bx + 0.55, turretCenterRel[1] + 1.2, turretCenterRel[2] + dirSign * 12]);
      const b2 = toW([turretCenterRel[0] + bx + 0.45, turretCenterRel[1] + 2.2, turretCenterRel[2] + dirSign * 38]);
      const b3 = toW([turretCenterRel[0] + bx - 0.45, turretCenterRel[1] + 2.2, turretCenterRel[2] + dirSign * 38]);
      poly(ctx, [b0, b1, b2, b3], rgb([42, 48, 56], 0.95, fog), 'rgba(15,18,22,0.7)');
    }
    if (isCharging && aimDir) {
      const p0 = [tc[0], tc[1] + 4, tc[2]];
      const p1 = V.madd(p0, aimDir, MISSION8.mainRailgun.range);
      const cp = clipBeam2D(p0, p1);
      if (cp) {
        const s0 = cp[0], s1 = cp[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 45, 70, 0.88)'; ctx.lineWidth = 3.5; ctx.setLineDash([14, 8]);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  };

  // 전방 A 포탑(보조 데코 포탑, z: +172)은 1번 주포탑과 연동되어 함께 위용을 뽐냄
  const rg1 = xb.parts.find((p) => p.key === 'X_RG1');
  if (!rg1 || rg1.alive) {
    drawStealthTurret([0, 26, 174], 1, false, null);
  }

  // -----------------------------------------------------------------
  // 4) 파괴 가능 부위별 렌더링 (4분할 장갑 사이드 스커트 · 보조 무한궤도 8개 · 주포탑 · 후방 스러스터 화염)
  // -----------------------------------------------------------------
  for (const p of xb.parts) {
    if (p.partType === 'sideSkirt' && p.alive) {
      // 사진 속 중앙 현측을 감싸는 사다리꼴 분할 장갑 스커트 블록 (전폭 80m = 좌우 ±40m 형성!)
      const sx = p.relPos[0] < 0 ? -37.5 : 37.5;
      const sz = p.relPos[2];
      // 검은색 장갑 분할 이음새(Seam) 배경 블록 먼저 렌더링 후 사다리꼴 장갑판 오버레이
      drawBlock(ctx, toW([sx, 1.5, sz]), 3.0, 21.5, 51, 0, seamCol, fog);
      drawBlock(ctx, toW([sx + (sx < 0 ? -0.6 : 0.6), 3.0, sz - 24]), 2.6, 18.5, 22, 0, skirtCol, fog);
      drawBlock(ctx, toW([sx + (sx < 0 ? -0.6 : 0.6), 3.0, sz + 24]), 2.6, 18.5, 22, 0, skirtCol, fog);
    } else if (p.partType === 'auxTrack' && p.alive) {
      // 스커트 파괴 시 드러나는 내부 고하중 보조 무한궤도 모듈
      drawBlock(ctx, [p.pos[0], xb.pos[1] + 1.5, p.pos[2]], 4.2, 9.5, 22, 0, [215, 125, 40], fog);
      drawBlock(ctx, [p.pos[0], xb.pos[1] + 3.0, p.pos[2]], 4.6, 5.0, 18, 0, [50, 52, 55], fog);
    } else if (p.partType === 'thruster' && xb.phase === 3 && p.alive) {
      drawBlock(ctx, [p.pos[0], p.pos[1] - 4, p.pos[2]], 5.5, 9, 22, 0, [225, 90, 40], fog);
      const s = proj([p.pos[0], p.pos[1], p.pos[2] - 20]);
      if (s) {
        const g = ctx.createRadialGradient(s[0], s[1], 3, s[0], s[1], 42);
        g.addColorStop(0, 'rgba(255, 250, 200, 1)');
        g.addColorStop(0.45, 'rgba(255, 110, 30, 0.92)');
        g.addColorStop(1, 'rgba(255, 30, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s[0], s[1], 42, 0, 7); ctx.fill();
      }
    } else if (p.wpnKind === 'railgun' && p.alive) {
      const dirSign = p.relPos[2] >= 0 ? 1 : -1;
      drawStealthTurret(p.relPos, dirSign, p.rgState === 'CHARGE', p.rgAimDir);
    } else if (p.partType === 'primaryPower' && xb.phase >= 2 && p.alive) {
      // Phase 2에서 상부 시타델 양측에 노출되는 1차 동력원 & 유압 완충기 코일 블록
      drawBlock(ctx, [p.pos[0], p.pos[1] - 4, p.pos[2]], 5.5, 9.5, 18, 0, [235, 165, 45], fog);
      const s = proj([p.pos[0], p.pos[1] + 3, p.pos[2]]);
      if (s) {
        const g = ctx.createRadialGradient(s[0], s[1], 2, s[0], s[1], 28);
        g.addColorStop(0, 'rgba(255, 245, 180, 0.95)');
        g.addColorStop(0.5, 'rgba(255, 160, 30, 0.75)');
        g.addColorStop(1, 'rgba(255, 80, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s[0], s[1], 28, 0, 7); ctx.fill();
      }
    } else if ((p.wpnKind === 'ciws' || p.wpnKind === 'aag') && p.alive) {
      // 현측 스폰손(Sponson) 방공포좌
      drawBlock(ctx, [p.pos[0], p.pos[1] - 3, p.pos[2]], 4.5, 4.5, 6.5, 0, lightHull, fog);
    }
  }
}

function drawStrut3D(ctx, p0, p1, halfThick, col, fog) {
  const cTop = rgb(col, 0.92, fog), cSide = rgb(col, 0.65, fog);
  const w = halfThick || 6;
  poly(ctx, [
    [p0[0] - w, p0[1], p0[2] - w], [p0[0] + w, p0[1], p0[2] - w],
    [p1[0] + w, p1[1], p1[2] - w], [p1[0] - w, p1[1], p1[2] - w]
  ], cTop, 'rgba(18,22,28,0.45)');
  poly(ctx, [
    [p0[0] - w, p0[1], p0[2] - w], [p0[0] - w, p0[1], p0[2] + w],
    [p1[0] - w, p1[1], p1[2] + w], [p1[0] - w, p1[1], p1[2] - w]
  ], cSide, 'rgba(18,22,28,0.45)');
  poly(ctx, [
    [p0[0] + w, p0[1], p0[2] - w], [p0[0] + w, p0[1], p0[2] + w],
    [p1[0] + w, p1[1], p1[2] + w], [p1[0] + w, p1[1], p1[2] - w]
  ], cSide, 'rgba(18,22,28,0.45)');
}

function drawChandelierObj(ctx, W, ch) {
  if (!ch || !ch.alive) return;
  const dCam = V.dist(CAM.pos, ch.pos), fog = Math.min(0.66, dCam / 120000);
  const cx = ch.pos[0], cy = ch.pos[1], cz = ch.pos[2];
  const snowCol   = [166, 178, 190];
  const iceCol    = [126, 142, 158];
  const deckCol   = [58, 67, 78];
  const baseCol   = [78, 88, 102];
  const outerCol  = [66, 76, 90];
  const wallCol   = [50, 58, 70];
  const barrelCol = [86, 98, 114];
  const darkCol   = [36, 43, 52];
  const mastCol   = [104, 116, 132];
  const strutCol  = [76, 86, 100];
  const coverCol  = [136, 149, 165];

  const b = (typeof getChandBarrelBasis === 'function')
    ? getChandBarrelBasis(ch)
    : { origin: [cx, cy + 165, cz + 1250], axis: [0, Math.sin(13 * D2R), -Math.cos(13 * D2R)], up: [0, Math.cos(13 * D2R), Math.sin(13 * D2R)], len: 3800, halfW: 68, halfH: 46, wallT: 22 };
  const bPt = (xOff, yOff, s) => (typeof chandBarrelToWorld === 'function')
    ? chandBarrelToWorld(ch, xOff, yOff, s)
    : [b.origin[0] + xOff, b.origin[1] + b.axis[1] * s + b.up[1] * yOff, b.origin[2] + b.axis[2] * s + b.up[2] * yOff];

  // -----------------------------------------------------------------
  // 0) 초대형 4.3km 설원 빙하 바지선 좌대 (참고 이미지: 눈 덮인 광대한 빙하 갑판 + 2단 전방 쐐기 선수)
  // -----------------------------------------------------------------
  // 최외곽 설원 빙하 에이프런 (눈 덮인 빙산 가장자리)
  poly(ctx, [
    [cx - 940, cy + 2, cz - 1550], [cx + 940, cy + 2, cz - 1550],
    [cx + 890, cy + 2, cz + 1960], [cx - 890, cy + 2, cz + 1960]
  ], rgb(iceCol, 0.92, fog), 'rgba(205,220,235,0.35)');
  poly(ctx, [
    [cx - 940, cy + 2, cz - 1550], [cx + 940, cy + 2, cz - 1550],
    [cx + 620, cy + 2, cz - 2100], [cx - 620, cy + 2, cz - 2100]
  ], rgb(iceCol, 0.92, fog));
  poly(ctx, [
    [cx - 620, cy + 2, cz - 2100], [cx + 620, cy + 2, cz - 2100],
    [cx + 340, cy + 2, cz - 2520], [cx - 340, cy + 2, cz - 2520]
  ], rgb(iceCol, 0.90, fog));

  // 주 좌대 블록 (AABB와 1:1 일치: x=±780, z=cz-1550..cz+1850, y=0..16m)
  drawBlock(ctx, [cx, cy, cz + 150], 780, 16, 1700, 0, deckCol, fog);
  // 설원 눈이 덮인 상판 표면 오버레이
  poly(ctx, [
    [cx - 770, cy + 16.3, cz - 1540], [cx + 770, cy + 16.3, cz - 1540],
    [cx + 770, cy + 16.3, cz + 1840], [cx - 770, cy + 16.3, cz + 1840]
  ], rgb(snowCol, 0.88, fog), 'rgba(80,95,112,0.32)');
  // 전방 2단 쐐기 선수 플랫폼 (cz-1550 -> cz-2050 -> cz-2450)
  poly(ctx, [
    [cx - 780, cy + 16.2, cz - 1550], [cx + 780, cy + 16.2, cz - 1550],
    [cx + 540, cy + 16.2, cz - 2050], [cx - 540, cy + 16.2, cz - 2050]
  ], rgb(snowCol, 0.92, fog), 'rgba(40,48,58,0.45)');
  poly(ctx, [
    [cx - 540, cy + 16.2, cz - 2050], [cx + 540, cy + 16.2, cz - 2050],
    [cx + 310, cy + 16.2, cz - 2450], [cx - 310, cy + 16.2, cz - 2450]
  ], rgb(snowCol, 0.94, fog), 'rgba(40,48,58,0.45)');
  // 전방 쐐기 측면 빙하 절벽
  poly(ctx, [
    [cx - 780, cy + 16, cz - 1550], [cx - 540, cy + 16, cz - 2050],
    [cx - 540, cy,      cz - 2050], [cx - 780, cy,      cz - 1550]
  ], rgb(deckCol, 0.72, fog));
  poly(ctx, [
    [cx + 780, cy + 16, cz - 1550], [cx + 780, cy,      cz - 1550],
    [cx + 540, cy,      cz - 2050], [cx + 540, cy + 16, cz - 2050]
  ], rgb(deckCol, 0.82, fog));

  // 좌·우 쌍둥이 대형 활주로 스트립 (참고 이미지: 양쪽 눈 덮인 데크 위의 어두운 직선 활주로, x = ±340m)
  for (const sgn of [-1, 1]) {
    const rx = cx + sgn * 340;
    poly(ctx, [
      [rx - 68, cy + 16.6, cz - 1420], [rx + 68, cy + 16.6, cz - 1420],
      [rx + 68, cy + 16.6, cz + 1500], [rx - 68, cy + 16.6, cz + 1500]
    ], 'rgba(34, 41, 50, 0.92)', 'rgba(185, 200, 215, 0.45)');
    for (let zOff = -1320; zOff <= 1400; zOff += 220) {
      poly(ctx, [
        [rx - 2.2, cy + 16.9, cz + zOff - 48], [rx + 2.2, cy + 16.9, cz + zOff - 48],
        [rx + 2.2, cy + 16.9, cz + zOff + 48], [rx - 2.2, cy + 16.9, cz + zOff + 48]
      ], 'rgba(225, 236, 248, 0.62)');
    }
  }

  // -----------------------------------------------------------------
  // 1) 좌·우 외곽 V-윙 중장갑 콘크리트 방파 성벽(3단 테이퍼) & 7쌍 외벽 버트레스·빙하 아웃리거
  // -----------------------------------------------------------------
  // 전방부 (z: -1550..-650, x: ±495..±640, h=58)
  drawBlock(ctx, [cx - 567.5, cy + 16, cz - 1100], 72.5, 58, 450, 0, outerCol, fog);
  drawBlock(ctx, [cx + 567.5, cy + 16, cz - 1100], 72.5, 58, 450, 0, outerCol, fog);
  // 중앙부 (z: -650..+450, x: ±465..±615, h=64)
  drawBlock(ctx, [cx - 540,   cy + 16, cz - 100],  75,   64, 550, 0, outerCol, fog);
  drawBlock(ctx, [cx + 540,   cy + 16, cz - 100],  75,   64, 550, 0, outerCol, fog);
  // 후방부 (z: +450..+1720, x: ±440..±590, h=72)
  drawBlock(ctx, [cx - 515,   cy + 16, cz + 1085], 75,   72, 635, 0, baseCol,  fog);
  drawBlock(ctx, [cx + 515,   cy + 16, cz + 1085], 75,   72, 635, 0, baseCol,  fog);
  // 외곽 성벽 전방 경사 램프
  for (const sgn of [-1, 1]) {
    const wx = cx + sgn * 567.5;
    poly(ctx, [
      [wx - 72.5, cy + 74, cz - 1550], [wx + 72.5, cy + 74, cz - 1550],
      [wx + 58,   cy + 16, cz - 1780], [wx - 58,   cy + 16, cz - 1780]
    ], rgb(outerCol, 0.86, fog), 'rgba(25,30,38,0.5)');
  }

  const ribZList = (typeof CHAND_RIB_Z !== 'undefined') ? CHAND_RIB_Z : [-1350, -900, -450, 0, 450, 900, 1350];
  for (const rz of ribZList) {
    const outerX = rz < -650 ? 640 : rz < 450 ? 615 : 590;
    drawBlock(ctx, [cx - outerX - 37.5,  cy + 16, cz + rz], 37.5, 46, 52, 0, outerCol, fog);
    drawBlock(ctx, [cx + outerX + 37.5,  cy + 16, cz + rz], 37.5, 46, 52, 0, outerCol, fog);
    drawBlock(ctx, [cx - outerX - 142.5, cy,      cz + rz], 67.5, 24, 32, 0, [58, 68, 80], fog);
    drawBlock(ctx, [cx + outerX + 142.5, cy,      cz + rz], 67.5, 24, 32, 0, [58, 68, 80], fog);
  }

  // -----------------------------------------------------------------
  // 2) 중앙 하부 탄두 운반 통로(x: ±60m, y: 16..88m, z: cz-1300..cz+1300) & 내측 냉각 둑 & 10열 크로스빔
  // -----------------------------------------------------------------
  drawBlock(ctx, [cx - 72,  cy + 16, cz], 12, 72, 1300, 0, baseCol, fog);
  drawBlock(ctx, [cx + 72,  cy + 16, cz], 12, 72, 1300, 0, baseCol, fog);
  drawBlock(ctx, [cx - 147, cy + 16, cz], 63, 18, 1250, 0, [48, 56, 66], fog);
  drawBlock(ctx, [cx + 147, cy + 16, cz], 63, 18, 1250, 0, [48, 56, 66], fog);

  for (const tz of [-1140, -740, -300, 140, 620, 1080]) {
    drawBlock(ctx, [cx - 147, cy + 34, cz + tz], 63, 48, 28, 0, baseCol, fog);
    drawBlock(ctx, [cx + 147, cy + 34, cz + tz], 63, 48, 28, 0, baseCol, fog);
  }
  for (const tz of [-740, -300, 140, 620]) {
    drawBlock(ctx, [cx - 189, cy + 82, cz + tz], 17, 83, 22, 0, mastCol, fog);
    drawBlock(ctx, [cx + 189, cy + 82, cz + tz], 17, 83, 22, 0, mastCol, fog);
  }

  const cbZList = (typeof CHAND_CROSSBEAM_Z !== 'undefined') ? CHAND_CROSSBEAM_Z : [-1140, -880, -620, -360, -100, 160, 420, 680, 940, 1180];
  for (const bz of cbZList) {
    drawBlock(ctx, [cx, cy + 88, cz + bz], 84, 10, 18, 0, wallCol, fog);
  }

  // 하부 통로 바닥 탄두 컨베이어 레일 & 진입 유도 라이트
  const trenchHot = ch.phase === 2 || (W.cutscene && W.cutscene.mode === 'm9_w2_trench');
  const trCol = trenchHot ? 'rgba(255, 115, 42, 0.92)' : 'rgba(90, 200, 255, 0.44)';
  poly(ctx, [
    [cx - 24, cy + 16.6, cz - 1300], [cx + 24, cy + 16.6, cz - 1300],
    [cx + 24, cy + 16.6, cz + 1300], [cx - 24, cy + 16.6, cz + 1300]
  ], 'rgba(26, 32, 40, 0.95)', 'rgba(115, 136, 158, 0.45)');
  for (let zOff = -1200; zOff <= 1200; zOff += 180) {
    poly(ctx, [
      [cx - 52, cy + 16.9, cz + zOff - 38], [cx - 45, cy + 16.9, cz + zOff - 38],
      [cx - 45, cy + 16.9, cz + zOff + 38], [cx - 52, cy + 16.9, cz + zOff + 38]
    ], trCol);
    poly(ctx, [
      [cx + 45, cy + 16.9, cz + zOff - 38], [cx + 52, cy + 16.9, cz + zOff - 38],
      [cx + 52, cy + 16.9, cz + zOff + 38], [cx + 45, cy + 16.9, cz + zOff + 38]
    ], trCol);
  }

  // -----------------------------------------------------------------
  // 3) 후방 거대 포미·장전 요새 블록 (하부 통로 x:-60~+60, y:16..88m 100% 개방 유지)
  // -----------------------------------------------------------------
  drawBlock(ctx, [cx - 222, cy + 34,  cz + 1250], 138, 142, 430, 0, wallCol, fog);
  drawBlock(ctx, [cx + 222, cy + 34,  cz + 1250], 138, 142, 430, 0, wallCol, fog);
  drawBlock(ctx, [cx,       cy + 238, cz + 1290], 220, 48,  370, 0, baseCol, fog);

  // -----------------------------------------------------------------
  // 4) 샹들리에 상징 구조물: 포신 아래로 부채꼴처럼 뻗어 내리는 12쌍(24개) 방사형 사선 지지 철골 (참고 이미지 핵심 실루엣!)
  // -----------------------------------------------------------------
  const strutPairs = (typeof getChandStrutPairs === 'function') ? getChandStrutPairs(ch) : [];
  for (const pr of strutPairs) {
    drawStrut3D(ctx, pr.topL, pr.botL, 11, strutCol, fog);
    drawStrut3D(ctx, pr.topR, pr.botR, 11, strutCol, fog);
    // 빙하 데크 접지 콘크리트 앵커 푸팅
    drawBlock(ctx, [pr.botL[0], cy + 16, pr.botL[2]], 18, 12, 18, 0, baseCol, fog);
    drawBlock(ctx, [pr.botR[0], cy + 16, pr.botR[2]], 18, 12, 18, 0, baseCol, fog);
  }

  // -----------------------------------------------------------------
  // 5) 3,800m 초대형 13° 상향 경사 육각 레일건 주포신 배럴 (참고 이미지의 하늘로 길게 솟은 거대 포신!)
  //    단일 좌표계(bPt)로 10분할 세그먼트 렌더링 — 원거리 외관과 Phase 3 포신 내부 진입(Barrel Run) 모두 완벽 지원
  // -----------------------------------------------------------------
  const outW = b.halfW + b.wallT;   // 90m
  const outH = b.halfH + b.wallT;   // 68m
  const midW = outW + 14;           // 104m (육각형 중앙 돌출 베벨)
  const inW = b.halfW;              // 68m
  const inH = b.halfH;              // 46m
  const chargeGlow = Math.max(
    (W.cutscene && W.cutscene.chargeFrac) ? W.cutscene.chargeFrac : 0,
    ch.muzzleFlashT > 0 ? Math.min(1, ch.muzzleFlashT / 1.8) : 0
  );
  const segCount = 10;
  const segStep = b.len / segCount;

  // 카메라가 포신 내부에 있는지 체크 (내부 진입 시 내부 터널 면 우선 가시화)
  const camLoc = (typeof worldToChandBarrelLocal === 'function') ? worldToChandBarrelLocal(ch, CAM.pos) : null;
  const camInBarrel = !!(camLoc && Math.abs(camLoc.x) < outW + 20 && Math.abs(camLoc.y) < outH + 20 && camLoc.s > -150 && camLoc.s < b.len + 350);

  for (let i = 0; i < segCount; i++) {
    const s0 = i * segStep, s1 = (i + 1) * segStep;
    // 외곽 육각 포신 장갑판
    const tL0 = bPt(-outW, outH, s0), tR0 = bPt(outW, outH, s0);
    const tL1 = bPt(-outW, outH, s1), tR1 = bPt(outW, outH, s1);
    const mL0 = bPt(-midW, 0, s0),    mR0 = bPt(midW, 0, s0);
    const mL1 = bPt(-midW, 0, s1),    mR1 = bPt(midW, 0, s1);
    const bL0 = bPt(-outW, -outH, s0), bR0 = bPt(outW, -outH, s0);
    const bL1 = bPt(-outW, -outH, s1), bR1 = bPt(outW, -outH, s1);

    // 하부 킬 장갑
    poly(ctx, [bL0, bR0, bR1, bL1], rgb(wallCol, 0.72, fog), 'rgba(18,22,28,0.45)');
    // 좌·우 하부 경사 측면
    poly(ctx, [bL0, mL0, mL1, bL1], rgb(barrelCol, 0.74, fog), 'rgba(20,24,30,0.45)');
    poly(ctx, [bR0, bR1, mR1, mR0], rgb(barrelCol, 0.80, fog), 'rgba(20,24,30,0.45)');
    // 좌·우 상부 경사 측면
    poly(ctx, [mL0, tL0, tL1, mL1], rgb(barrelCol, 0.90, fog), 'rgba(22,26,34,0.52)');
    poly(ctx, [mR0, mR1, tR1, tR0], rgb(barrelCol, 0.96, fog), 'rgba(22,26,34,0.52)');
    // 상부 데크 (좌·우 분할 + 중앙 전자기 레일 슬롯)
    const rL0 = bPt(-14, outH + 0.8, s0), rR0 = bPt(14, outH + 0.8, s0);
    const rL1 = bPt(-14, outH + 0.8, s1), rR1 = bPt(14, outH + 0.8, s1);
    poly(ctx, [tL0, tR0, tR1, tL1], rgb(baseCol, 0.96, fog), 'rgba(25,30,38,0.55)');
    const railAlpha = 0.35 + chargeGlow * 0.65;
    const railFill = chargeGlow > 0.05
      ? `rgba(${Math.round(135 + 120 * chargeGlow)}, ${Math.round(225 + 30 * chargeGlow)}, 255, ${railAlpha.toFixed(2)})`
      : 'rgba(32, 42, 54, 0.92)';
    poly(ctx, [rL0, rR0, rR1, rL1], railFill, chargeGlow > 0.1 ? 'rgba(255,240,185,0.65)' : 'rgba(95,125,155,0.38)');

    // 포신 내부 터널 바닥·벽면·천장 (포구 근접 또는 내부 비행 시 표시)
    if (camInBarrel || dCam < 9500) {
      const iBL0 = bPt(-inW, -inH, s0), iBR0 = bPt(inW, -inH, s0);
      const iBL1 = bPt(-inW, -inH, s1), iBR1 = bPt(inW, -inH, s1);
      const iTL0 = bPt(-inW,  inH, s0), iTR0 = bPt(inW,  inH, s0);
      const iTL1 = bPt(-inW,  inH, s1), iTR1 = bPt(inW,  inH, s1);
      poly(ctx, [iBL0, iBR0, iBR1, iBL1], rgb(darkCol, 0.85, fog));
      poly(ctx, [iBL0, iTL0, iTL1, iBL1], rgb(wallCol, 0.78, fog), 'rgba(15,18,24,0.45)');
      poly(ctx, [iBR0, iBR1, iTR1, iTR0], rgb(wallCol, 0.84, fog), 'rgba(15,18,24,0.45)');
      poly(ctx, [iTL0, iTR0, iTR1, iTL1], rgb(darkCol, 0.72, fog));
    }
  }

  // 포신 내부 천장 구조 리브 (Phase 3 포신 내부 진입 시 속도감·공간감 부여)
  if (camInBarrel || dCam < 7500) {
    for (let sRib = 320; sRib < b.len - 160; sRib += 260) {
      poly(ctx, [
        bPt(-inW + 2, inH - 1.5, sRib - 8), bPt(inW - 2, inH - 1.5, sRib - 8),
        bPt(inW - 2,  inH - 1.5, sRib + 8), bPt(-inW + 2, inH - 1.5, sRib + 8)
      ], 'rgba(42, 52, 64, 0.88)');
      // 포신 바닥 유도 레일
      poly(ctx, [
        bPt(-12, -inH + 1.2, sRib - 45), bPt(12, -inH + 1.2, sRib - 45),
        bPt(12,  -inH + 1.2, sRib + 45), bPt(-12, -inH + 1.2, sRib + 45)
      ], ch.phase === 3 ? 'rgba(255, 95, 65, 0.78)' : 'rgba(95, 190, 245, 0.45)');
    }
  }

  // 후방 약실 마감 장갑판 (s = 0)
  poly(ctx, [
    bPt(-outW, outH, 0), bPt(outW, outH, 0),
    bPt(outW, -outH, 0), bPt(-outW, -outH, 0)
  ], rgb(wallCol, 0.78, fog), 'rgba(20,25,30,0.65)');

  // 고공 포구(s = b.len, 고도 ~1,020m) 육각형 머즐 베젤 및 방열 셔터 게이트
  const sMuz = b.len;
  // 좌측 육각 베젤
  poly(ctx, [
    bPt(-outW, outH, sMuz), bPt(-midW - 6, 0, sMuz), bPt(-outW, -outH, sMuz),
    bPt(-inW, -inH, sMuz),  bPt(-inW - 6, 0, sMuz),  bPt(-inW,  inH, sMuz)
  ], rgb(barrelCol, 0.92, fog), 'rgba(20,25,30,0.8)');
  // 우측 육각 베젤
  poly(ctx, [
    bPt(outW, outH, sMuz), bPt(midW + 6, 0, sMuz), bPt(outW, -outH, sMuz),
    bPt(inW, -inH, sMuz),  bPt(inW + 6, 0, sMuz),  bPt(inW,  inH, sMuz)
  ], rgb(barrelCol, 0.92, fog), 'rgba(20,25,30,0.8)');
  // 상·하 베젤 림
  poly(ctx, [
    bPt(-outW, outH, sMuz), bPt(outW, outH, sMuz),
    bPt(inW, inH, sMuz),    bPt(-inW, inH, sMuz)
  ], rgb(baseCol, 0.95, fog), 'rgba(20,25,30,0.75)');
  poly(ctx, [
    bPt(-outW, -outH, sMuz), bPt(outW, -outH, sMuz),
    bPt(inW, -inH, sMuz),    bPt(-inW, -inH, sMuz)
  ], rgb(wallCol, 0.82, fog), 'rgba(20,25,30,0.75)');

  // 방열 셔터 게이트 (barrelOpenFrac: 0 = 밀폐, 1 = 완전 개방)
  const openShift = (ch.barrelOpenFrac || 0) * (inW - 2);
  if (openShift < inW - 4) {
    const sGate = sMuz - 20;
    const edgeIn = Math.max(0, inW - openShift);
    const gateCol = rgb([148, 66, 56], 0.92, fog);
    // 좌측 셔터 문
    poly(ctx, [
      bPt(-inW, inH, sGate), bPt(-inW + edgeIn, inH, sGate),
      bPt(-inW + edgeIn, -inH, sGate), bPt(-inW, -inH, sGate)
    ], gateCol, 'rgba(35,16,14,0.75)');
    // 우측 셔터 문
    poly(ctx, [
      bPt(inW - edgeIn, inH, sGate), bPt(inW, inH, sGate),
      bPt(inW, -inH, sGate), bPt(inW - edgeIn, -inH, sGate)
    ], gateCol, 'rgba(35,16,14,0.75)');
  }

  // 스타우로스 발사 포구 섬광 (고공 경사 포구 끝단)
  if ((ch.muzzleFlashT || 0) > 0) {
    const muzScreen = proj(bPt(0, 0, sMuz + 25));
    if (muzScreen) {
      const rF = 115 * clamp(ch.muzzleFlashT / 2.4, 0.25, 1.3);
      const g = ctx.createRadialGradient(muzScreen[0], muzScreen[1], 6, muzScreen[0], muzScreen[1], Math.max(24, rF));
      g.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
      g.addColorStop(0.35, 'rgba(185, 238, 255, 0.88)');
      g.addColorStop(0.68, 'rgba(255, 165, 60, 0.78)');
      g.addColorStop(1, 'rgba(255, 60, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(muzScreen[0], muzScreen[1], Math.max(24, rF), 0, 7); ctx.fill();
    }
  }

  // -----------------------------------------------------------------
  // 6) 파괴 가능 부위(냉각장치 10 · SHIELDING 6 · BACK-UP C.UNIT · BARREL CORE · AA/FLAK 24문) & [ENTRY] 마커
  // -----------------------------------------------------------------
  const revealBackupInCs = !!(W.cutscene && W.cutscene.mode === 'm9_w2_trench' && W.cutscene.backupRevealed);
  for (const p of ch.parts) {
    if (!p.alive && !(revealBackupInCs && p.partType === 'backupCooling')) continue;
    if (p.partType === 'coolingUnit') {
      drawBlock(ctx, [p.pos[0], p.pos[1] - 14, p.pos[2]], 18, 28, 34, 0, [45, 190, 240], fog);
      drawBlock(ctx, [p.pos[0], p.pos[1] + 14, p.pos[2]], 14, 5,  26, 0, [165, 242, 255], fog);
    } else if (p.partType === 'coolingCover') {
      drawBlock(ctx, [p.pos[0], p.pos[1] - 6, p.pos[2]], 34, 13, 48, 0, coverCol, fog);
    } else if (p.partType === 'backupCooling') {
      drawBlock(ctx, [p.pos[0], p.pos[1] - 16, p.pos[2]], 22, 32, 36, 0, [255, 145, 40], fog);
      const sB = proj(p.pos);
      if (sB && revealBackupInCs) {
        ctx.save();
        ctx.strokeStyle = '#ffaa38'; ctx.lineWidth = 2.4;
        ctx.strokeRect(sB[0] - 24, sB[1] - 24, 48, 48);
        txt(ctx, 'TGT // BACK-UP C.UNIT', sB[0], sB[1] - 32, '#ffd24a', 'center', 13);
        ctx.restore();
      }
    } else if (p.partType === 'barrelCore') {
      drawBlock(ctx, [p.pos[0], p.pos[1] - 22, p.pos[2]], 28, 44, 44, 0, [255, 45, 85], fog);
      const s = proj(p.pos);
      if (s) {
        const g = ctx.createRadialGradient(s[0], s[1], 5, s[0], s[1], 52);
        g.addColorStop(0, 'rgba(255, 255, 225, 1)');
        g.addColorStop(0.5, 'rgba(255, 45, 85, 0.88)');
        g.addColorStop(1, 'rgba(255, 0, 0, 0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s[0], s[1], 52, 0, 7); ctx.fill();
      }
    } else if (p.partType === 'chandAag') {
      drawBlock(ctx, [p.pos[0], p.pos[1] - 3, p.pos[2]], 6, 7, 7, 0, [108, 118, 130], fog);
    }
  }

  // Phase 2 하부 통로 입구 & Phase 3 고공 경사 포구 입구 [ENTRY] 가이드 박스
  if (W.player && W.player.alive && (!W.cutscene || (W.cutscene.mode === 'm9_w2_trench' && W.cutscene.t >= 24.5))) {
    if (ch.phase === 2 || (W.cutscene && W.cutscene.mode === 'm9_w2_trench' && W.cutscene.t >= 24.5)) {
      const entryPos = [cx, cy + 50, MISSION9.trench.zStart];
      const sE = proj(entryPos);
      if (sE) {
        const dE = (V.dist(entryPos, W.player.pos) / 1000).toFixed(1);
        ctx.save();
        ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2.4;
        ctx.strokeRect(sE[0] - 18, sE[1] - 18, 36, 36);
        txt(ctx, `ENTRY [LOWER TRENCH] ${dE}km`, sE[0], sE[1] - 24, '#7dff8a', 'center', 12);
        ctx.restore();
      }
    } else if (ch.phase === 3) {
      const entryPos = bPt(0, 0, b.len);
      const sE = proj(entryPos);
      if (sE) {
        const dE = (V.dist(entryPos, W.player.pos) / 1000).toFixed(1);
        ctx.save();
        ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2.6;
        ctx.strokeRect(sE[0] - 20, sE[1] - 20, 40, 40);
        txt(ctx, `ENTRY [SLOPED BARREL MUZZLE · -13°] ${dE}km`, sE[0], sE[1] - 26, '#7dff8a', 'center', 12);
        ctx.restore();
      }
    }
  }
}

function drawTrainingHud(ctx, W) {
  if (!W || !W.isTraining || !W.trainingCourse) return;
  const course = W.trainingCourse;
  const stepIdx = clamp(W.trainingStep || 0, 0, course.steps.length - 1);
  const stepObj = course.steps[stepIdx];
  const isBfm = !!course.isBfmCourse && !!W.bfmDrill;
  const boxW = Math.min(isBfm ? 740 : 680, VW - 40);
  const metrics = isBfm ? (W.bfmDrill.metrics || []) : [];
  const boxH = isBfm ? (108 + metrics.length * 24 + 26) : 88;
  const bx = (VW - boxW) / 2, by = 12;

  drawChamferBox(ctx, bx, by, boxW, boxH, 'rgba(6, 20, 18, 0.90)', isBfm ? '#6ef5c8' : '#7dff8a', 8, 2);
  const hdrHint = isBfm
    ? `🎯 ${course.title}  [F7: 단계 리셋 · Backspace: 격납고]`
    : `🎯 ${course.title}  [무적 · 탄약 자동보충 · Backspace: 격납고 복귀]`;
  txtFit(ctx, hdrHint, bx + 16, by + 21, boxW - 32, '#ffd24a', 'left', 12.5, 9);
  txtFit(ctx, stepObj.title, bx + 16, by + 43, boxW - 140, '#7dff8a', 'left', 15, 10.5);

  if (isBfm) {
    const D = W.bfmDrill;
    // 우측 상단 단계 상태 배지
    const badgeCol = D.cleared ? '#7dff8a' : (D.overshot ? '#ff6a5a' : '#6ef5c8');
    txtFit(ctx, D.cleared ? '✓ VERIFIED!' : (D.phaseLabel || ''), bx + boxW - 16, by + 42, 190, badgeCol, 'right', 12, 9);
  }

  const lines = wrapTextLines(ctx, stepObj.desc || stepObj.goal || '', boxW - 32, '11.5px Consolas, monospace');
  lines.slice(0, 2).forEach((ln, idx) => txtFit(ctx, ln, bx + 16, by + 61 + idx * 14, boxW - 32, '#e8f6ee', 'left', 11.5, 8.5));

  // BFM 실습 전용: 실시간 조건 게이지 바 + 코칭 힌트 + 3D 방향 가이드 쉐브론
  if (isBfm) {
    const D = W.bfmDrill;
    let my = by + 96;
    for (const m of metrics) {
      const barX = bx + 16, barW = boxW - 32, barH = 18;
      ctx.fillStyle = 'rgba(14, 34, 30, 0.88)';
      ctx.fillRect(barX, my, barW, barH);
      const fillCol = m.ok ? 'rgba(65, 220, 130, 0.72)' : 'rgba(255, 190, 75, 0.52)';
      ctx.fillStyle = fillCol;
      ctx.fillRect(barX, my, Math.round(barW * clamp(m.pct || 0, 0, 1)), barH);
      ctx.strokeStyle = m.ok ? '#7dff8a' : 'rgba(120, 210, 185, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(barX, my, barW, barH);
      txtFit(ctx, `${m.ok ? '✓' : '▸'} ${m.label}`, barX + 8, my + 13, barW * 0.56, m.ok ? '#fff' : '#d8f4ea', 'left', 11, 8.5);
      txtFit(ctx, `${m.curText}  /  목표 ${m.targetText}`, barX + barW - 8, my + 13, barW * 0.40, m.ok ? '#7dff8a' : '#ffd24a', 'right', 11, 8.5);
      my += 24;
    }

    // 하단 실시간 조종 가이드 힌트 바
    const hintCol = D.cleared ? '#7dff8a' : (D.overshot ? '#ff6a5a' : '#8de4ff');
    txtFit(ctx, `▶ 가이드: ${D.cleared ? '기동 조건 달성 확인! 잠시 후 다음 BFM 단계로 자동 이동합니다.' : (D.guideHint || '')}`, bx + 16, my + 16, boxW - 32, hintCol, 'left', 12, 9);

    // 3D 방향 가이드 쉐브론 (권장 기동 방향 투영)
    if (D.guidePos && !D.cleared) {
      const pr = projectWithOffscreenArrow(D.guidePos);
      ctx.save();
      ctx.strokeStyle = '#6ef5c8';
      ctx.fillStyle = 'rgba(110, 245, 200, 0.22)';
      ctx.lineWidth = 2.2;
      if (pr.onScreen) {
        const pulse = 18 + Math.sin(W.t * 6) * 4;
        ctx.beginPath();
        ctx.moveTo(pr.x, pr.y - pulse);
        ctx.lineTo(pr.x + pulse, pr.y);
        ctx.lineTo(pr.x, pr.y + pulse);
        ctx.lineTo(pr.x - pulse, pr.y);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        txt(ctx, 'GUIDE VECTOR', pr.x, pr.y - pulse - 8, '#6ef5c8', 'center', 11);
      } else {
        ctx.translate(pr.x, pr.y);
        ctx.rotate(pr.ang);
        ctx.beginPath();
        ctx.moveTo(16, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.rotate(-pr.ang);
        txt(ctx, 'GUIDE', 0, -16, '#6ef5c8', 'center', 10.5);
      }
      ctx.restore();
    }

    // 비무장 훈련 표적 드론 마커 (친화적 시안 다이아몬드 + 거리)
    const drone = (W.escorts || []).find((e) => e.alive && e.isBfmDrone);
    if (drone) {
      const dp = projectWithOffscreenArrow(drone.pos);
      const dk = Math.round(V.dist(W.player.pos, drone.pos));
      ctx.save();
      ctx.strokeStyle = '#55d8ff';
      ctx.lineWidth = 1.8;
      if (dp.onScreen) {
        ctx.strokeRect(dp.x - 12, dp.y - 12, 24, 24);
        txt(ctx, `BFM DRONE ${dk}m`, dp.x, dp.y - 18, '#55d8ff', 'center', 11);
      }
      ctx.restore();
    }
  }

  if (W.ashmCamActive) {
    const aliveCnt = (W.ashms || []).filter((x) => x.alive).length;
    const camStr = `📹 MISSILE TRACKING CAM (비행 중: ${aliveCnt}발) — 플레이어 기체는 고도 10,000m 안전 순항 중`;
    const camW = Math.min(VW - 40, Math.max(520, Math.ceil(measureTxtW(ctx, camStr, 13)) + 34));
    drawChamferBox(ctx, VW / 2 - camW / 2, VH - 96, camW, 38, 'rgba(20, 45, 65, 0.92)', '#5cf', 6, 2);
    txtFit(ctx, camStr, VW / 2, VH - 72, camW - 24, '#8de4ff', 'center', 13, 9.5);
  }
}

function drawStonehengeShockwaveObj(ctx, sw) {
  const f = clamp(sw.t / sw.dur, 0, 1);
  const alpha = (1 - f) * 0.85;
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.strokeStyle = sw.col || 'rgba(130, 225, 255, 0.85)';
  ctx.globalAlpha = alpha;
  ctx.lineWidth = Math.max(1.5, 4.5 * (1 - f));
  ctx.beginPath();
  let pen = false;
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const p = proj([sw.pos[0] + Math.cos(a) * sw.r, sw.pos[1], sw.pos[2] + Math.sin(a) * sw.r]);
    if (!p) { pen = false; continue; }
    pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    pen = true;
  }
  ctx.stroke();
  ctx.restore();
}

function drawStonehengeShellObj(ctx, shl) {
  if (shl.trail && shl.trail.length > 1) {
    ctx.strokeStyle = 'rgba(150, 235, 255, 0.82)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    let first = true;
    for (const p of [...shl.trail, shl.pos]) {
      const q = proj(p);
      if (!q) { first = true; continue; }
      first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]);
      first = false;
    }
    ctx.stroke();
  }
  const s = proj(shl.pos);
  if (s) {
    const g = ctx.createRadialGradient(s[0], s[1], 2, s[0], s[1], 22);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.45, 'rgba(100, 220, 255, 0.92)');
    g.addColorStop(1, 'rgba(40, 140, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], 22, 0, 7); ctx.fill();
  }
}

function drawStonehengeObj(ctx, W, sh) {
  if (!sh || !sh.alive) return;
  const cx = MISSION12.centerPos[0], cz = MISSION12.centerPos[2];
  const dCam = V.dist(CAM.pos, [cx, 0, cz]), fog = Math.min(0.68, dCam / 110000);

  // 중앙 지하 데이터링크 허브 및 8방위 방사형 전력 케이블 둑
  drawBlock(ctx, [cx, terrainH(cx, cz), cz], 55, 14, 55, 0, [75, 82, 92], fog);

  for (const t of sh.turrets) {
    const tx = t.pos[0], ty = t.pos[1], tz = t.pos[2];
    const isDead = !t.operational || t.destroyed;
    const isDisabled = !isDead && (t.disabledTimer || 0) > 0;
    const baseCol = isDead ? [42, 44, 48] : isDisabled ? [62, 74, 88] : [96, 104, 114];
    const ringCol = isDead ? [34, 36, 40] : isDisabled ? [52, 66, 80] : [118, 126, 138];

    // 포대 원형 기단 & 턴테이블 선회링
    drawBlock(ctx, [tx, ty, tz], 30, 10, 30, 0, baseCol, fog);
    drawBlock(ctx, [tx, ty + 10, tz], 22, 12, 22, t.yaw || 0, ringCol, fog);

    // 좌측 붉은색 전원부(Power Unit) & 우측 파란색 냉각부(Cooling Unit)
    if (t.operational && !t.destroyed) {
      if (!t.powerUsed) {
        drawBlock(ctx, [tx - 32, ty + 2, tz], 7.5, 16, 11, 0, [225, 55, 55], fog);
      } else {
        drawBlock(ctx, [tx - 32, ty + 2, tz], 7.5, 5, 11, 0, [38, 34, 34], fog);
      }
      if (!t.coolingUsed) {
        drawBlock(ctx, [tx + 32, ty + 2, tz], 7.5, 16, 11, 0, [55, 185, 245], fog);
      } else {
        drawBlock(ctx, [tx + 32, ty + 2, tz], 7.5, 5, 11, 0, [34, 38, 42], fog);
      }
    }

    // 초대형 1200mm 장포신 레일건 배럴 (78m 길이, 비가동 1기와 파괴된 포대는 아래로 주저앉음)
    const muz = stonehengeTurretMuzzle(t);
    const s0 = proj(muz.base), s1 = proj(muz.tip);
    if (s0 && s1) {
      ctx.save();
      ctx.strokeStyle = isDead ? 'rgb(48, 50, 54)' : isDisabled ? 'rgb(70, 95, 120)' : 'rgb(138, 148, 162)';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      ctx.strokeStyle = isDead ? 'rgb(30, 32, 34)' : isDisabled ? '#5cf' : '#ff9a3c';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      ctx.restore();
    }

    // 차징 중 붉은 예고 조준 레이저
    if (!isDead && !isDisabled && t.state === 'CHARGE') {
      const p1 = V.madd(muz.tip, muz.dir, MISSION12.gun.range);
      const cp = clipBeam2D(muz.tip, p1);
      if (cp) {
        const ls0 = cp[0], ls1 = cp[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 35, 35, 0.78)';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([14, 8]);
        ctx.beginPath(); ctx.moveTo(ls0[0], ls0[1]); ctx.lineTo(ls1[0], ls1[1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 발사 포구 섬광
    if ((t.muzzleFlashT || 0) > 0 && s1) {
      const rF = 56 * (t.muzzleFlashT / 2.2);
      const g = ctx.createRadialGradient(s1[0], s1[1], 4, s1[0], s1[1], Math.max(14, rF));
      g.addColorStop(0, 'rgba(255, 255, 240, 1)');
      g.addColorStop(0.45, 'rgba(110, 220, 255, 0.88)');
      g.addColorStop(1, 'rgba(40, 140, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s1[0], s1[1], Math.max(14, rF), 0, 7); ctx.fill();
    }

    // 일시 무력화 남은 시간 표시
    if (isDisabled && s0) {
      txt(ctx, `[DISABLED ${Math.ceil(t.disabledTimer)}s]`, s0[0], s0[1] - 24, '#5cf', 'center', 12);
    }
  }
}

function computeSkyPalette(W) {
  const env = (W && W.env) || { clockMin: 14 * 60 + 30, weather: 'CLEAR' };
  const h = (((env.clockMin % 1440) + 1440) % 1440) / 60;

  // 시간대별 키프레임: [시각(h), 상단 하늘 RGB, 지평선 RGB, 안개(SKY) RGB, 지형 조도 배율]
  const kf = [
    [0.0,  [8, 12, 24],    [18, 26, 44],   [22, 30, 48],   0.34], // 심야 (M5.5 핵투발)
    [4.5,  [12, 18, 36],   [32, 42, 68],   [38, 48, 72],   0.40], // 새벽 시작 (M5 공대공 시작)
    [5.6,  [38, 52, 92],   [175, 95, 70],  [155, 105, 90], 0.64], // 여명/일출 직전
    [6.5,  [65, 105, 165], [240, 155, 95], [210, 165, 135],0.84], // 일출 (M3 지상공격)
    [8.5,  [75, 125, 195], [175, 208, 238],[198, 220, 240],0.96], // 오전 (M2 SEAD)
    [13.5, [68, 120, 192], [170, 205, 235],[205, 224, 242],1.00], // 한낮 (M1 요격 / M4 함대)
    [17.2, [58, 88, 155],  [235, 140, 82], [205, 145, 115],0.84], // 일몰 직전 (M6 협곡 돌파)
    [18.3, [26, 36, 74],   [165, 78, 68],  [120, 74, 82],  0.58], // 일몰 직후 (M6.5 X-40 시작)
    [19.6, [10, 15, 30],   [22, 32, 52],   [26, 34, 54],   0.36], // 야간
    [24.0, [8, 12, 24],    [18, 26, 44],   [22, 30, 48],   0.34],
  ];

  let k0 = kf[0], k1 = kf[kf.length - 1];
  for (let i = 0; i < kf.length - 1; i++) {
    if (h >= kf[i][0] && h <= kf[i + 1][0]) { k0 = kf[i]; k1 = kf[i + 1]; break; }
  }
  const t = clamp((h - k0[0]) / Math.max(0.001, k1[0] - k0[0]), 0, 1);
  const lerp3 = (a, b, f) => [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];

  let top = lerp3(k0[1], k1[1], t);
  let hor = lerp3(k0[2], k1[2], t);
  let fog = lerp3(k0[3], k1[3], t);
  let lightMul = k0[4] + (k1[4] - k0[4]) * t;

  // 흐림 / 협곡 상부 다우운 / 악천후 시 채도를 낮추고 구름·안개 톤으로 블렌딩
  const overcast = env.weather === 'STORM' ? 0.72 : (env.weather === 'CLOUDY' || env.weather === 'CANYON_OVERCAST') ? 0.50 : env.weather === 'SCATTERED' ? 0.20 : 0;
  if (overcast > 0) {
    const grayBase = Math.round(95 * lightMul + 22);
    const stormTint = env.weather === 'STORM' ? [grayBase - 12, grayBase - 6, grayBase + 4] : [grayBase, grayBase + 4, grayBase + 10];
    top = lerp3(top, stormTint, overcast * 0.85);
    hor = lerp3(hor, stormTint, overcast * 0.90);
    fog = lerp3(fog, stormTint, overcast * 0.92);
    lightMul *= (1 - overcast * 0.22);
  }

  // 악천후 번개 섬광 발생 시 순간 조도 상승
  if (env.lightningFlash > 0.05) {
    const lf = clamp(env.lightningFlash, 0, 1) * 0.65;
    top = lerp3(top, [230, 240, 255], lf);
    hor = lerp3(hor, [240, 245, 255], lf);
    fog = lerp3(fog, [225, 235, 250], lf);
  }

  SKY[0] = fog[0]; SKY[1] = fog[1]; SKY[2] = fog[2];
  if (W && W.env) W.env._lightMul = lightMul;
  return { top, hor, fog, lightMul };
}

function drawWeatherClouds3D(ctx, W, pal) {
  if (!W || !W.env || !W.env.clouds) return;
  const env = W.env;
  const wt = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[env.weather]) || { cloudAlpha: 0.3 };
  const lm = pal ? pal.lightMul : 1.0;
  const baseC = env.weather === 'STORM'
    ? [Math.round(68 * lm + 18), Math.round(74 * lm + 20), Math.round(84 * lm + 24)]
    : [Math.round(215 * lm + 25), Math.round(220 * lm + 25), Math.round(228 * lm + 25)];

  ctx.save();
  for (const c of env.clouds) {
    const dist = Math.hypot(c.x - CAM.pos[0], c.z - CAM.pos[2]);
    if (dist > 34000) continue;
    const cp = toCam([c.x, c.y, c.z]);
    if (cp[2] < 40) continue;
    const s = toScr(cp);
    if (s[0] < -300 || s[0] > VW + 300 || s[1] < -200 || s[1] > VH + 200) continue;

    const rPx = clamp((c.r * FOCAL) / cp[2], 18, VW * 0.65);
    const hPx = clamp((c.thick * FOCAL) / cp[2], 8, VH * 0.28);
    const fade = clamp(1 - dist / 34000, 0.15, 1) * (wt.cloudAlpha || 0.45);
    const g = ctx.createRadialGradient(s[0], s[1], rPx * 0.1, s[0], s[1], rPx);
    g.addColorStop(0, `rgba(${baseC[0]}, ${baseC[1]}, ${baseC[2]}, ${(fade * 0.85).toFixed(3)})`);
    g.addColorStop(0.6, `rgba(${Math.max(0, baseC[0] - 15)}, ${Math.max(0, baseC[1] - 15)}, ${Math.max(0, baseC[2] - 10)}, ${(fade * 0.45).toFixed(3)})`);
    g.addColorStop(1, `rgba(${baseC[0]}, ${baseC[1]}, ${baseC[2]}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(s[0], s[1], rPx, hPx, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWeatherScreenEffects(ctx, W, pal) {
  if (!W || !W.env) return;
  const env = W.env;
  const wt = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[env.weather]) || {};

  // 1) 구름 내부 통과 시 캐노피 안개(Cloud Mist) 오버레이
  if (env.inCloud > 0.03) {
    const lm = pal ? pal.lightMul : 1.0;
    const mc = Math.round(185 * lm + 35);
    ctx.save();
    ctx.fillStyle = `rgba(${mc}, ${mc + 5}, ${mc + 12}, ${(env.inCloud * 0.58).toFixed(3)})`;
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }

  // 2) 악천후(STORM) 빗줄기(Rain Streaks) & 번개 플래시
  if (wt.rain) {
    ctx.save();
    ctx.strokeStyle = 'rgba(200, 220, 245, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const t = W.t * 48;
    for (let i = 0; i < 65; i++) {
      const rx = ((i * 197 + t * 14) % (VW + 120)) - 60;
      const ry = ((i * 313 + t * 55) % (VH + 120)) - 60;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 14, ry + 42);
    }
    ctx.stroke();
    ctx.restore();
  }
  if (env.lightningFlash > 0.05) {
    ctx.save();
    ctx.fillStyle = `rgba(235, 245, 255, ${(env.lightningFlash * 0.35).toFixed(3)})`;
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }
}
