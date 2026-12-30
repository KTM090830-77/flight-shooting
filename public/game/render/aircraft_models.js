// [render/aircraft_models.js] 전 기체 108종 + 특수 변형/비플레이어블 5종 입체 3D 다면체 기체 모델 빌더 & 레지스트리
// 재질 태그: 'body' | 'bodyDark' | 'canopy' | 'radome' | 'intake' | 'nozzle' | 'accent'

(function () {
  // buildRealisticAirframe 옵션 허용값. 모르는 intake는 흡입구가 그려지지 않고, 모르는 tailType은 쌍미익 분기로 떨어진다.
  window.AIRFRAME_OPTION_VALUES = {
    intake: ['chin', 'sideBox', 'dsi', 'underTwin', 'sideRound', 'dorsal', 'none'],
    tailType: ['single', 'twin', 'canted', 'vtail', 'htail', 'tailless'],
    canopy: ['bubble', 'tandem', 'sideBySide', 'bomber', 'stealth', 'coffin', 'none'],
    nozzleStyle: ['round', 'tvc2d'],
  };
  const _sym = (parts) => {
    const out = parts.slice();
    for (let i = 0; i < parts.length; i++) {
      const it = parts[i];
      out.push([it[0].map((p) => [-p[0], p[1], p[2]]), it[1], it[2]]);
    }
    return out;
  };

  // 단면 로프트 동체 빌더: stations = [[z, halfW, topY, botY, chineY, deckW], ...] (기수 -> 미부 순)
  function addLoftFuselage(parts, stations, opts) {
    const o = opts || {};
    const radomeFromIdx = o.radomeIdx != null ? o.radomeIdx : 1; // 0..radomeFromIdx 구간은 레이돔 재질
    for (let i = 0; i < stations.length - 1; i++) {
      const a = stations[i], b = stations[i + 1];
      const isNose = i < radomeFromIdx;
      const topMat = isNose ? 'radome' : 'body';
      const sideMat = isNose ? 'radome' : 'body';
      const lowMat = isNose ? 'radome' : 'bodyDark';
      const botMat = isNose ? 'radome' : 'bodyDark';

      const [za, wa, tya, bya, cya, dwa] = a;
      const [zb, wb, tyb, byb, cyb, dwb] = b;
      const dA = dwa != null ? dwa : wa * 0.55;
      const dB = dwb != null ? dwb : wb * 0.55;
      const cA = cya != null ? cya : (tya + bya) * 0.45;
      const cB = cyb != null ? cyb : (tyb + byb) * 0.45;

      if (wa < 0.06 && dA < 0.06) {
        // 뾰족한 기수 4면체 원뿔 (상·하·좌·우)
        const tip = [0, cA, za];
        parts.push([[tip, [-dB, tyb, zb], [dB, tyb, zb]], 1.0, topMat]);
        parts.push([[tip, [dB, tyb, zb], [wb, cB, zb]], 0.92, sideMat]);
        parts.push([[tip, [-wb, cB, zb], [-dB, tyb, zb]], 0.92, sideMat]);
        parts.push([[tip, [wb, cB, zb], [dB, byb, zb]], 0.68, lowMat]);
        parts.push([[tip, [-dB, byb, zb], [-wb, cB, zb]], 0.68, lowMat]);
        parts.push([[tip, [dB, byb, zb], [-dB, byb, zb]], 0.58, botMat]);
      } else {
        // 상면 데크
        parts.push([[[-dA, tya, za], [dA, tya, za], [dB, tyb, zb], [-dB, tyb, zb]], 1.0, topMat]);
        // 좌/우 상부 차인(견부) 면
        parts.push([[[dA, tya, za], [wa, cA, za], [wb, cB, zb], [dB, tyb, zb]], 0.90, sideMat]);
        parts.push([[[-wa, cA, za], [-dA, tya, za], [-dB, tyb, zb], [-wb, cB, zb]], 0.90, sideMat]);
        // 좌/우 하부 복부 경사면
        parts.push([[[wa, cA, za], [dA * 0.92, bya, za], [dB * 0.92, byb, zb], [wb, cB, zb]], 0.72, lowMat]);
        parts.push([[[-dA * 0.92, bya, za], [-wa, cA, za], [-wb, cB, zb], [-dB * 0.92, byb, zb]], 0.72, lowMat]);
        // 하면 복부
        parts.push([[[-dA * 0.92, bya, za], [-dB * 0.92, byb, zb], [dB * 0.92, byb, zb], [dA * 0.92, bya, za]], 0.58, botMat]);
      }
    }
    // 후미 단면 마감판
    const last = stations[stations.length - 1];
    if (last[1] > 0.25) {
      const [zl, wl, tyl, byl, cyl] = last;
      const cl = cyl != null ? cyl : (tyl + byl) * 0.45;
      parts.push([[[-wl * 0.7, tyl, zl], [wl * 0.7, tyl, zl], [wl, cl, zl], [wl * 0.7, byl, zl], [-wl * 0.7, byl, zl], [-wl, cl, zl]], 0.52, 'bodyDark']);
    }
  }

  // 5면 입체 글래스 캐노피 (버블 / 복좌 탠덤 / 병렬 복좌 / 스텔스 / 폭격기 / 무인 COFFIN)
  function addCanopy(parts, cfg) {
    if (!cfg || cfg.type === 'none') return;
    const zF = cfg.zF, zM = cfg.zM, zR = cfg.zR;
    const baseY = cfg.baseY, topY = cfg.topY;
    const wF = cfg.wF || cfg.w * 0.62, wM = cfg.w, wR = cfg.wR || cfg.w * 0.70;
    const crownW = cfg.crownW != null ? cfg.crownW : wM * 0.48;
    const mat = cfg.type === 'coffin' ? 'bodyDark' : 'canopy';
    const k = cfg.type === 'stealth' ? 1.05 : 1.0;

    // 전방 윈드실드
    parts.push([[[-wF * 0.55, baseY + 0.04, zF], [wF * 0.55, baseY + 0.04, zF], [crownW, topY, zM], [-crownW, topY, zM]], k, mat]);
    // 상면 크라운 글래스
    const zM2 = zM + (zR - zM) * 0.58;
    const topY2 = topY - (topY - baseY) * 0.14;
    parts.push([[[-crownW, topY, zM], [crownW, topY, zM], [crownW * 0.85, topY2, zM2], [-crownW * 0.85, topY2, zM2]], k * 1.04, mat]);
    // 후방 캐노피 데크
    parts.push([[[-crownW * 0.85, topY2, zM2], [crownW * 0.85, topY2, zM2], [wR * 0.55, baseY + 0.06, zR], [-wR * 0.55, baseY + 0.06, zR]], k * 0.88, cfg.rearSolid ? 'body' : mat]);
    // 좌/우 전측면 및 주측면 글래스
    const sidePolys = [
      [[[wF * 0.55, baseY + 0.04, zF], [wM, baseY, zM], [crownW, topY, zM]], k * 0.94, mat],
      [[[wM, baseY, zM], [wM * 0.94, baseY, zM2], [crownW * 0.85, topY2, zM2], [crownW, topY, zM]], k * 0.96, mat],
      [[[wM * 0.94, baseY, zM2], [wR * 0.55, baseY + 0.06, zR], [crownW * 0.85, topY2, zM2]], k * 0.86, cfg.rearSolid ? 'body' : mat],
    ];
    for (const p of _sym(sidePolys)) parts.push(p);
  }

  // 3D 공기흡입구 빌더
  function addIntakes(parts, spec) {
    const t = spec.intake || 'sideBox';
    const w = spec.bodyW || 1.6;
    const y0 = spec.intakeY != null ? spec.intakeY : -0.15;
    const zF = spec.intakeZF != null ? spec.intakeZF : (spec.noseZ * 0.34);
    const zR = spec.intakeZR != null ? spec.intakeZR : (spec.tailZ * 0.72);

    if (t === 'chin') {
      // 턱밑 단일 대형 흡입구 (F-16, F-2A, J-10C, A-7D, F-8E, Su-75)
      const iw = spec.intakeW || w * 0.62;
      const topY = -spec.botH * 0.55;
      const botY = -spec.botH * 1.48;
      parts.push([[[-iw, topY, zF], [iw, topY, zF], [iw * 0.85, botY, zF - 0.5], [-iw * 0.85, botY, zF - 0.5]], 0.5, 'intake']);
      parts.push([[[-iw * 0.85, botY, zF - 0.5], [iw * 0.85, botY, zF - 0.5], [iw * 0.72, botY * 0.78, zR], [-iw * 0.72, botY * 0.78, zR]], 0.65, 'bodyDark']);
      for (const p of _sym([
        [[[iw, topY, zF], [iw * 0.85, botY, zF - 0.5], [iw * 0.72, botY * 0.78, zR], [iw * 0.82, topY, zR]], 0.78, 'bodyDark'],
      ])) parts.push(p);
    } else if (t === 'sideBox' || t === 'dsi') {
      // 측면 사각/경사 스텔스 흡입구 (F-15, F-22, F-35, KF-21, J-20, MiG-31, F-4E, Tornado)
      const inX = spec.intakeX != null ? spec.intakeX : w * 0.82;
      const outX = inX + (spec.intakeW || 0.72);
      const topY = y0 + (spec.intakeH || 0.62);
      const botY = y0 - (spec.intakeH || 0.54);
      const skew = t === 'dsi' ? 0.85 : 0.45;
      for (const p of _sym([
        // 어두운 흡입구 개구부
        [[[inX, topY, zF], [outX, topY - 0.08, zF - skew], [outX * 0.98, botY, zF - skew - 0.25], [inX, botY, zF - 0.2]], 0.45, 'intake'],
        // 흡입구 외벽
        [[[outX, topY - 0.08, zF - skew], [outX * 0.96, topY - 0.14, zR], [outX * 0.92, botY * 0.92, zR], [outX * 0.98, botY, zF - skew - 0.25]], 0.84, 'body'],
        // 흡입구 상부 램프
        [[[inX, topY, zF], [outX, topY - 0.08, zF - skew], [outX * 0.96, topY - 0.14, zR], [inX, topY - 0.08, zR]], 0.94, 'body'],
        // 흡입구 하부 커버
        [[[inX, botY, zF - 0.2], [inX, botY * 0.92, zR], [outX * 0.92, botY * 0.92, zR], [outX * 0.98, botY, zF - skew - 0.25]], 0.60, 'bodyDark'],
      ])) parts.push(p);
    } else if (t === 'underTwin') {
      // 주익/LERX 하부 쌍발 흡입구 (Su-27/30/33/34/35, MiG-29, F-14D, F/A-18, Rafale, EF-2000)
      const inX = spec.intakeX != null ? spec.intakeX : w * 0.34;
      const outX = inX + (spec.intakeW || 0.92);
      const topY = -spec.botH * 0.22;
      const botY = -spec.botH * 1.42;
      for (const p of _sym([
        [[[inX, topY, zF], [outX, topY, zF - 0.55], [outX * 0.96, botY, zF - 0.85], [inX, botY, zF - 0.35]], 0.45, 'intake'],
        [[[outX, topY, zF - 0.55], [outX * 0.94, topY, zR], [outX * 0.90, botY * 0.88, zR], [outX * 0.96, botY, zF - 0.85]], 0.76, 'bodyDark'],
        [[[inX, botY, zF - 0.35], [outX * 0.96, botY, zF - 0.85], [outX * 0.90, botY * 0.88, zR], [inX, botY * 0.88, zR]], 0.58, 'bodyDark'],
      ])) parts.push(p);
    } else if (t === 'sideRound') {
      // 원형/반원 측면 흡입구 (Harrier, Mirage, A-4M, Su-25, Gripen)
      const inX = spec.intakeX != null ? spec.intakeX : w * 0.78;
      const outX = inX + (spec.intakeW || 0.56);
      const topY = y0 + 0.48;
      const botY = y0 - 0.42;
      for (const p of _sym([
        [[[inX, topY, zF], [outX, y0 + 0.16, zF - 0.3], [outX * 0.96, botY, zF - 0.35], [inX, botY, zF - 0.1]], 0.46, 'intake'],
        [[[inX, topY, zF], [outX, y0 + 0.16, zF - 0.3], [outX * 0.88, y0 + 0.10, zR], [inX, topY - 0.1, zR]], 0.88, 'body'],
        [[[outX, y0 + 0.16, zF - 0.3], [outX * 0.96, botY, zF - 0.35], [outX * 0.86, botY * 0.85, zR], [outX * 0.88, y0 + 0.10, zR]], 0.72, 'bodyDark'],
      ])) parts.push(p);
    } else if (t === 'dorsal') {
      // 등면 매립 스텔스 흡입구 (전익기, MQ-101, J-36 중앙 3번 엔진)
      const inX = spec.intakeX != null ? spec.intakeX : 1.4;
      const outX = inX + (spec.intakeW || 1.5);
      const topY = (spec.topH || 1.1) + 0.42;
      const baseY = (spec.topH || 1.1) * 0.75;
      for (const p of _sym([
        [[[inX, baseY, zF], [outX, baseY, zF - 0.8], [outX * 0.92, topY, zF - 1.2], [inX * 1.05, topY, zF - 0.6]], 0.42, 'intake'],
        [[[inX * 1.05, topY, zF - 0.6], [outX * 0.92, topY, zF - 1.2], [outX * 0.86, baseY + 0.12, zR], [inX, baseY + 0.12, zR]], 0.86, 'bodyDark'],
      ])) parts.push(p);
    }
  }

  // 3D 엔진 배기 노즐 (원형/다각형 6면 배기구 또는 2D 직사각 TVC 노즐)
  function addNozzles(parts, flames, tailZ, r, style, yOff) {
    const len = style === 'tvc2d' ? 1.15 : 1.05;
    for (let i = 0; i < flames.length; i++) {
      const fItem = flames[i];
      const isVec = Array.isArray(fItem);
      const fx = isVec ? fItem[0] : fItem;
      const cy = isVec ? fItem[1] : (yOff || 0);
      const fz = isVec ? fItem[2] : tailZ;
      const z0 = fz + len * 0.45;
      const z1 = fz - len * 0.55;
      if (style === 'tvc2d') {
        const hw = r * 1.25, hh = r * 0.66;
        parts.push([[[fx - hw, cy + hh, z0], [fx + hw, cy + hh, z0], [fx + hw * 0.9, cy + hh * 0.72, z1], [fx - hw * 0.9, cy + hh * 0.72, z1]], 0.88, 'nozzle', 'tailNozzle']);
        parts.push([[[fx - hw, cy - hh, z0], [fx - hw * 0.9, cy - hh * 0.72, z1], [fx + hw * 0.9, cy - hh * 0.72, z1], [fx + hw, cy - hh, z0]], 0.62, 'nozzle', 'tailNozzle']);
        parts.push([[[fx + hw, cy + hh, z0], [fx + hw, cy - hh, z0], [fx + hw * 0.9, cy - hh * 0.72, z1], [fx + hw * 0.9, cy + hh * 0.72, z1]], 0.78, 'nozzle', 'tailNozzle']);
        parts.push([[[fx - hw, cy - hh, z0], [fx - hw, cy + hh, z0], [fx - hw * 0.9, cy + hh * 0.72, z1], [fx - hw * 0.9, cy - hh * 0.72, z1]], 0.78, 'nozzle', 'tailNozzle']);
        parts.push([[[fx - hw * 0.85, cy + hh * 0.65, z1], [fx + hw * 0.85, cy + hh * 0.65, z1], [fx + hw * 0.85, cy - hh * 0.65, z1], [fx - hw * 0.85, cy - hh * 0.65, z1]], 0.35, 'intake', 'tailNozzle']);
      } else {
        const segs = 6;
        const r0 = r * 1.08, r1 = r * 0.84;
        const backPts = [];
        for (let s = 0; s < segs; s++) {
          const a0 = (s / segs) * Math.PI * 2;
          const a1 = ((s + 1) / segs) * Math.PI * 2;
          const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
          parts.push([
            [
              [fx + c0 * r0, cy + s0 * r0, z0],
              [fx + c1 * r0, cy + s1 * r0, z0],
              [fx + c1 * r1, cy + s1 * r1, z1],
              [fx + c0 * r1, cy + s0 * r1, z1],
            ],
            0.78 + 0.14 * s0,
            'nozzle',
            'tailNozzle',
          ]);
          backPts.push([fx + c0 * r1 * 0.88, cy + s0 * r1 * 0.88, z1]);
        }
        parts.push([backPts, 0.34, 'intake', 'tailNozzle']);
      }
    }
  }

  // 입체 날개 1쌍 추가 (상면 body + 하면 bodyDark + 선택적 윙팁 악센트 스트라이프)
  function addWingPair(parts, rootLE, tipLE, tipTE, rootTE, opts) {
    const o = opts || {};
    const thick = o.thick != null ? o.thick : 0.14;
    const matTop = o.matTop || 'body';
    const matBot = o.matBot || 'bodyDark';
    const up = [
      [rootLE[0], rootLE[1] + thick * 0.55, rootLE[2]],
      [tipLE[0], tipLE[1] + thick * 0.25, tipLE[2]],
      [tipTE[0], tipTE[1] + thick * 0.20, tipTE[2]],
      [rootTE[0], rootTE[1] + thick * 0.45, rootTE[2]],
    ];
    const dn = [
      [rootLE[0], rootLE[1] - thick * 0.45, rootLE[2]],
      [rootTE[0], rootTE[1] - thick * 0.35, rootTE[2]],
      [tipTE[0], tipTE[1] - thick * 0.18, tipTE[2]],
      [tipLE[0], tipLE[1] - thick * 0.20, tipLE[2]],
    ];
    const oneSide = [[up, o.kTop || 0.92, matTop], [dn, o.kBot || 0.62, matBot]];
    // 윙팁 악센트 컬러 밴드 (스킨/편대 식별선 시각화)
    if (o.accentTip) {
      const f = o.accentFrac != null ? o.accentFrac : 0.78;
      const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
      const iLE = mix(up[0], up[1], f);
      const iTE = mix(up[3], up[2], f);
      oneSide.push([[[iLE[0], iLE[1] + 0.03, iLE[2]], [up[1][0], up[1][1] + 0.03, up[1][2]], [up[2][0], up[2][1] + 0.03, up[2][2]], [iTE[0], iTE[1] + 0.03, iTE[2]]], 0.96, 'accent']);
    }
    for (const p of _sym(oneSide)) parts.push(p);
  }

  // 수직미익 빌더 (single / twin / canted / vtail / htail / tailless)
  function addTails(parts, spec) {
    const t = spec.tailType || 'single';
    if (t === 'tailless') return;
    const h = spec.tailH || 3.8;
    const zF = spec.tailZF != null ? spec.tailZF : spec.tailZ + 5.2;
    const zR = spec.tailZR != null ? spec.tailZR : spec.tailZ - 0.3;
    const tipZF = spec.tailTipZF != null ? spec.tailTipZF : spec.tailZ + 0.7;
    const tipZR = spec.tailTipZR != null ? spec.tailTipZR : spec.tailZ - 0.8;
    const baseY = spec.tailBaseY != null ? spec.tailBaseY : (spec.topH || 0.72) * 0.92;
    const bx = spec.tailX != null ? spec.tailX : (spec.bodyW || 1.6) * 0.76;

    if (t === 'single') {
      const th = 0.14;
      // 좌/우 양면 두께 표현 + 상단 악센트 핀 플래시
      parts.push([[[th, baseY, zF], [th * 0.4, baseY + h, tipZF], [th * 0.4, baseY + h, tipZR], [th, baseY, zR]], 0.84, 'body']);
      parts.push([[[-th, baseY, zR], [-th * 0.4, baseY + h, tipZR], [-th * 0.4, baseY + h, tipZF], [-th, baseY, zF]], 0.84, 'body']);
      // 핀 상부 악센트 띠
      const ay0 = baseY + h * 0.74, ay1 = baseY + h * 0.96;
      const azF0 = zF + (tipZF - zF) * 0.74, azF1 = zF + (tipZF - zF) * 0.96;
      const azR0 = zR + (tipZR - zR) * 0.74, azR1 = zR + (tipZR - zR) * 0.96;
      parts.push([[[th + 0.02, ay0, azF0], [th * 0.45 + 0.02, ay1, azF1], [th * 0.45 + 0.02, ay1, azR1], [th + 0.02, ay0, azR0]], 0.94, 'accent']);
      parts.push([[[-th - 0.02, ay0, azR0], [-th * 0.45 - 0.02, ay1, azR1], [-th * 0.45 - 0.02, ay1, azF1], [-th - 0.02, ay0, azF0]], 0.94, 'accent']);
    } else {
      const cant = t === 'vtail' ? (spec.tailCant != null ? spec.tailCant : h * 0.86)
        : t === 'canted' ? (spec.tailCant != null ? spec.tailCant : h * 0.48)
        : t === 'htail' ? 0.12
        : (spec.tailCant != null ? spec.tailCant : 0.45);
      const tipX = bx + cant;
      const finY = t === 'vtail' ? baseY + h * 0.76 : baseY + h;
      const one = [
        [[[bx, baseY, zF], [tipX, finY, tipZF], [tipX, finY, tipZR], [bx + 0.1, baseY, zR]], 0.84, 'body'],
        [[[bx - 0.14, baseY, zR], [tipX - 0.08, finY, tipZR], [tipX - 0.08, finY, tipZF], [bx - 0.14, baseY, zF]], 0.76, 'bodyDark'],
      ];
      // 외측면 악센트 스트라이프
      const f0 = 0.72, f1 = 0.95;
      const ax0 = bx + (tipX - bx) * f0 + 0.03, ax1 = bx + (tipX - bx) * f1 + 0.03;
      const ay0 = baseY + (finY - baseY) * f0, ay1 = baseY + (finY - baseY) * f1;
      const azF0 = zF + (tipZF - zF) * f0, azF1 = zF + (tipZF - zF) * f1;
      const azR0 = zR + (tipZR - zR) * f0, azR1 = zR + (tipZR - zR) * f1;
      one.push([[[ax0, ay0, azF0], [ax1, ay1, azF1], [ax1, ay1, azR1], [ax0, ay0, azR0]], 0.94, 'accent']);
      for (const p of _sym(one)) parts.push(p);
    }
  }

  // 범용 사실적 입체 3D 기체 빌더
  function buildRealisticAirframe(spec) {
    const parts = [];
    const nZ = spec.noseZ || 10.0;
    const tZ = spec.tailZ || -9.0;
    const bw = spec.bodyW || 1.6;
    const th = spec.topH || 0.75;
    const bh = spec.botH || 0.58;
    const noseDrop = spec.noseDrop != null ? spec.noseDrop : 0.02;

    // 1) 6단 단면 로프트 3D 동체 (레이돔 + 기수 + 조종석 구간 + 중앙 동체 + 엔진 페어링 + 테일)
    const stations = spec.stations || [
      [nZ, 0.0, noseDrop, noseDrop, noseDrop, 0.0],
      [nZ * 0.72, bw * 0.42, th * 0.52, -bh * 0.46, noseDrop * 0.5, bw * 0.24],
      [nZ * 0.42, bw * 0.78, th * 0.92, -bh * 0.88, 0.06, bw * 0.48],
      [nZ * 0.06, bw * 1.00, th * 1.02, -bh * 0.98, 0.08, bw * 0.64],
      [tZ * 0.62, bw * 0.98, th * 0.96, -bh * 0.92, 0.06, bw * 0.62],
      [tZ, bw * (spec.tailTaper || 0.84), th * 0.76, -bh * 0.72, 0.04, bw * 0.54],
    ];
    addLoftFuselage(parts, stations, { radomeIdx: spec.radomeIdx != null ? spec.radomeIdx : 1 });

    // 등면 스파인 / 연료 험프 (MiG-29SMT, MiG-21, A-4M, Su-17 등)
    if (spec.spine) {
      const sp = spec.spine;
      parts.push([[[-sp.w, th * 0.92, sp.zF], [sp.w, th * 0.92, sp.zF], [sp.w * 0.7, sp.h, sp.zF - 0.8], [-sp.w * 0.7, sp.h, sp.zF - 0.8]], 0.92, 'body']);
      parts.push([[[-sp.w * 0.7, sp.h, sp.zF - 0.8], [sp.w * 0.7, sp.h, sp.zF - 0.8], [sp.w * 0.5, th * 0.88, sp.zR], [-sp.w * 0.5, th * 0.88, sp.zR]], 0.94, 'body']);
      for (const p of _sym([
        [[[sp.w, th * 0.92, sp.zF], [sp.w * 0.92, th * 0.85, sp.zR], [sp.w * 0.5, th * 0.88, sp.zR], [sp.w * 0.7, sp.h, sp.zF - 0.8]], 0.80, 'bodyDark'],
      ])) parts.push(p);
    }

    // 컨포멀 연료탱크(CFT)
    if (spec.cft) {
      const cx0 = bw * 0.88, cx1 = bw * 1.18;
      for (const p of _sym([
        [[[cx0, th * 0.64, nZ * 0.25], [cx1, th * 0.44, nZ * 0.14], [cx1, th * 0.42, tZ * 0.68], [cx0, th * 0.60, tZ * 0.74]], 0.86, 'bodyDark'],
        [[[cx1, th * 0.44, nZ * 0.14], [cx1, -bh * 0.40, nZ * 0.14], [cx1, -bh * 0.36, tZ * 0.68], [cx1, th * 0.42, tZ * 0.68]], 0.74, 'bodyDark'],
      ])) parts.push(p);
    }

    // 플랭커계 테일 스팅어
    if (spec.stinger) {
      const sLen = spec.stinger === 'asym' ? 3.2 : (typeof spec.stinger === 'number' ? spec.stinger : 2.8);
      if (spec.stinger === 'asym') {
        parts.push([[[-1.65, 0.34, tZ + 0.5], [-1.15, 0.34, tZ + 0.5], [-1.40, 0.24, tZ - sLen]], 0.80, 'bodyDark']);
        parts.push([[[1.15, 0.34, tZ + 0.5], [1.65, 0.34, tZ + 0.5], [1.40, 0.24, tZ - sLen * 0.65]], 0.80, 'bodyDark']);
      } else {
        parts.push([[[-0.36, 0.36, tZ + 0.9], [0.36, 0.36, tZ + 0.9], [0, 0.22, tZ - sLen]], 0.82, 'bodyDark']);
        parts.push([[[-0.36, -0.18, tZ + 0.9], [0, 0.22, tZ - sLen], [0.36, -0.18, tZ + 0.9]], 0.60, 'bodyDark']);
      }
    }

    // 2) 3D 5면 캐노피
    const cType = spec.canopy || 'bubble';
    if (cType !== 'none') {
      const cZF = spec.canopyZF != null ? spec.canopyZF : nZ * 0.62;
      const cZR = spec.canopyZR != null ? spec.canopyZR : (cType === 'tandem' ? nZ * 0.12 : nZ * 0.24);
      const cZM = cZF + (cZR - cZF) * 0.40;
      const cW = spec.canopyW != null ? spec.canopyW : (cType === 'sideBySide' ? bw * 0.74 : cType === 'bomber' ? bw * 0.76 : bw * 0.44);
      const cH = spec.canopyH != null ? spec.canopyH : (cType === 'stealth' ? 0.68 : cType === 'tandem' ? 0.82 : 0.74);
      addCanopy(parts, {
        type: cType,
        zF: cZF, zM: cZM, zR: cZR,
        baseY: th * 0.86,
        topY: th * 0.86 + cH,
        w: cW,
        crownW: cType === 'sideBySide' || cType === 'bomber' ? cW * 0.72 : cW * 0.46,
        rearSolid: cType === 'bomber',
      });
    }

    // 3) 3D 공기흡입구
    addIntakes(parts, spec);

    // 4) LERX / LEX 스트레이크
    if (spec.lex) {
      const lx = spec.lex;
      addWingPair(parts,
        [lx.rx || bw * 0.72, lx.y || 0.14, lx.zF],
        [lx.tx || bw * 1.48, (lx.y || 0.14) - 0.02, lx.zM],
        [lx.tx || bw * 1.48, (lx.y || 0.14) - 0.02, lx.zR],
        [lx.rx2 || bw * 0.96, lx.y || 0.14, lx.zR],
        { thick: 0.10 }
      );
    }

    // 5) 전방 카나드
    if (spec.canard) {
      const cn = spec.canard;
      addWingPair(parts,
        [cn.rx || bw * 0.78, cn.y || 0.24, cn.zF],
        [cn.span, (cn.y || 0.24) + (cn.dih || 0.06), cn.tipZF],
        [cn.span * 0.94, (cn.y || 0.24) + (cn.dih || 0.06), cn.tipZR],
        [cn.rx2 || bw * 0.92, cn.y || 0.24, cn.zR],
        { thick: 0.09, accentTip: !!cn.accent }
      );
    }

    // 6) 주익 (단일 주익 / 이중 델타 / 상반각 외익 / 스위치블레이드 / W자 전익)
    if (spec.wing) {
      const wg = spec.wing;
      addWingPair(parts,
        [wg.rx != null ? wg.rx : bw * 0.92, wg.ry != null ? wg.ry : 0.12, wg.rLE],
        [wg.span, wg.ty != null ? wg.ty : 0.06, wg.tLE],
        [wg.spanTE != null ? wg.spanTE : wg.span * 0.96, wg.ty != null ? wg.ty : 0.06, wg.tTE],
        [wg.rx2 != null ? wg.rx2 : bw * 0.92, wg.ry != null ? wg.ry : 0.12, wg.rTE],
        { thick: wg.thick != null ? wg.thick : 0.15, accentTip: wg.accent !== false }
      );
      if (wg.outer) {
        const ow = wg.outer;
        addWingPair(parts,
          [ow.rx, ow.ry, ow.rLE],
          [ow.span, ow.ty, ow.tLE],
          [ow.spanTE != null ? ow.spanTE : ow.span * 0.96, ow.ty, ow.tTE],
          [ow.rx2 != null ? ow.rx2 : ow.rx, ow.ry, ow.rTE],
          { thick: 0.12, accentTip: true }
        );
      }
      if (wg.winglet) {
        const wl = wg.winglet;
        const bx = wg.outer ? wg.outer.span : wg.span;
        const by = wg.outer ? wg.outer.ty : (wg.ty || 0.06);
        const bzF = wg.outer ? wg.outer.tLE : wg.tLE;
        const bzR = wg.outer ? wg.outer.tTE : wg.tTE;
        for (const p of _sym([
          [[[bx - 0.1, by, bzF], [bx + (wl.out || 0.65), by + (wl.h || 1.05), bzF + (wl.sweep || -0.9)], [bx + (wl.out || 0.65) * 0.85, by + (wl.h || 1.05), bzR + (wl.sweep || -0.9) * 0.6], [bx - 0.15, by, bzR]], 0.92, 'accent'],
        ])) parts.push(p);
      }
      if (wg.tipPod) {
        const bx = wg.span;
        const by = wg.ty || 0.06;
        const pzF = wg.tLE + (wg.tipPod === 'ew' ? 1.1 : 0.55);
        const pzR = wg.tTE - (wg.tipPod === 'ew' ? 0.9 : 0.25);
        const pw = wg.tipPod === 'ew' ? 0.28 : 0.12;
        for (const p of _sym([
          [[[bx - pw * 0.3, by + pw, pzF], [bx + pw, by + pw, pzF], [bx + pw, by + pw, pzR], [bx - pw * 0.3, by + pw, pzR]], 0.86, 'bodyDark'],
          [[[bx + pw, by + pw, pzF], [bx + pw, by - pw, pzF], [bx + pw, by - pw, pzR], [bx + pw, by + pw, pzR]], 0.74, 'bodyDark'],
        ])) parts.push(p);
      }
    }

    // 7) 수평미익 (무미익/순수 델타 제외)
    if (spec.hstab) {
      const hs = spec.hstab;
      addWingPair(parts,
        [hs.rx != null ? hs.rx : bw * 0.84, hs.ry != null ? hs.ry : 0.06, hs.rLE],
        [hs.span, hs.ty != null ? hs.ty : (hs.ry || 0.06), hs.tLE],
        [hs.span * 0.94, hs.ty != null ? hs.ty : (hs.ry || 0.06), hs.tTE],
        [hs.rx != null ? hs.rx : bw * 0.84, hs.ry != null ? hs.ry : 0.06, hs.rTE],
        { thick: 0.10, accentTip: false }
      );
    }

    // 8) 수직미익
    addTails(parts, spec);

    // 9) 하부 벤트럴 핀
    if (spec.ventral) {
      const vf = spec.ventral;
      for (const p of _sym([
        [[[vf.x, -bh * 0.82, vf.zF], [vf.x + (vf.cant || 0.32), -bh * 0.82 - (vf.h || 1.05), vf.zR + 0.5], [vf.x + (vf.cant || 0.26), -bh * 0.82 - (vf.h || 1.05), vf.zR - 0.3], [vf.x, -bh * 0.82, vf.zR]], 0.64, 'bodyDark'],
      ])) parts.push(p);
    }

    // 10) 기수 하단/복부 특수 포드 (EOTS, 발칸, 레일건, TLS, 리프트팬 도어 등)
    if (spec.extraParts) {
      if (typeof spec.extraParts[1] === 'number') {
        parts.push(spec.extraParts);
      } else {
        for (let i = 0; i < spec.extraParts.length; i++) parts.push(spec.extraParts[i]);
      }
    }

    // 11) 3D 엔진 배기 노즐
    const flames = spec.flames || [0];
    const nozR = spec.nozzleR || (flames.length === 1 ? 0.56 : 0.48);
    if (!spec.noNozzle) {
      addNozzles(parts, flames, tZ, nozR, spec.nozzleStyle || 'round', spec.flameY || 0);
    }

    const wingSpan = spec.wing ? (spec.wing.outer ? spec.wing.outer.span : spec.wing.span) : (bw * 3.5);
    const wingY = spec.wing ? (spec.wing.ry != null ? spec.wing.ry : 0.12) : 0.1;
    const wingZ = spec.wing ? ((spec.wing.rLE + spec.wing.rTE) * 0.5) : -1.5;

    // 가동 파츠(에어브레이크·조종면 공력제동·스포일러·익단 분할) 정밀 밀착용 3D 기하 앵커 산출
    let wingGeom = null;
    if (spec.wing) {
      const wg = spec.wing;
      const ow = wg.outer || null;
      wingGeom = {
        rx: wg.rx != null ? wg.rx : bw * 0.92,
        ry: wg.ry != null ? wg.ry : 0.12,
        rLE: wg.rLE,
        rTE: wg.rTE,
        inSpan: wg.span,
        inTy: wg.ty != null ? wg.ty : 0.06,
        inTLE: wg.tLE,
        inTTE: wg.tTE,
        span: ow ? ow.span : wg.span,
        ty: ow ? ow.ty : (wg.ty != null ? wg.ty : 0.06),
        tLE: ow ? ow.tLE : wg.tLE,
        tTE: ow ? ow.tTE : wg.tTE,
        thick: wg.thick != null ? wg.thick : 0.15,
      };
    }
    const tType = spec.tailType || 'single';
    let tailGeom = null;
    if (tType !== 'tailless') {
      const tH = spec.tailH || 3.8;
      const tZF = spec.tailZF != null ? spec.tailZF : tZ + 5.2;
      const tZR = spec.tailZR != null ? spec.tailZR : tZ - 0.3;
      const tTipZF = spec.tailTipZF != null ? spec.tailTipZF : tZ + 0.7;
      const tTipZR = spec.tailTipZR != null ? spec.tailTipZR : tZ - 0.8;
      const tBaseY = spec.tailBaseY != null ? spec.tailBaseY : th * 0.92;
      const tBx = spec.tailX != null ? spec.tailX : bw * 0.76;
      const tCant = tType === 'vtail' ? (spec.tailCant != null ? spec.tailCant : tH * 0.86)
        : tType === 'canted' ? (spec.tailCant != null ? spec.tailCant : tH * 0.48)
        : tType === 'htail' ? 0.12
        : tType === 'single' ? 0
        : (spec.tailCant != null ? spec.tailCant : 0.45);
      const tFinY = tType === 'vtail' ? tBaseY + tH * 0.76 : tBaseY + tH;
      tailGeom = {
        type: tType,
        bx: tType === 'single' ? 0 : tBx,
        tipX: tType === 'single' ? 0 : (tBx + tCant),
        baseY: tBaseY,
        finY: tFinY,
        zF: tZF,
        zR: tZR,
        tipZF: tTipZF,
        tipZR: tTipZR,
      };
    }
    let canardGeom = null;
    if (spec.canard) {
      const cn = spec.canard;
      canardGeom = {
        rx: cn.rx || bw * 0.78,
        y: cn.y || 0.24,
        span: cn.span,
        dih: cn.dih || 0.06,
        zF: cn.zF,
        zR: cn.zR,
        tipZF: cn.tipZF,
        tipZR: cn.tipZR,
      };
    }

    return {
      tailZ: tZ,
      flames,
      flameY: spec.flameY || 0,
      nozzleR: nozR,
      nozzleStyle: spec.nozzleStyle || 'round',
      props: spec.props || null,
      propR: spec.propR || 1.45,
      canopyTint: spec.canopyTint || null,
      radomeCol: spec.radomeCol || null,
      accent: spec.accent || null,
      dims: { noseZ: nZ, tailZ: tZ, bodyW: bw, topH: th, botH: bh, wingSpan, wingY, wingZ, tailType: tType },
      anchors: { wing: wingGeom, tail: tailGeom, canard: canardGeom },
      rig: spec.rig ? Object.assign({}, spec.rig) : null,
      buildSpec: { intake: spec.intake || 'sideBox', tailType: tType, canopy: spec.canopy || 'bubble', nozzleStyle: spec.nozzleStyle || 'round' },
      parts,
    };
  }

  // ===== 1. 미국·NATO 표준 4~4.5세대 전투기 & 공격기 =====
  MODELS.f16 = buildRealisticAirframe({
    noseZ: 9.6, tailZ: -8.6, bodyW: 1.18, topH: 0.64, botH: 0.50,
    canopy: 'bubble', canopyZF: 6.4, canopyZR: 2.0, canopyW: 0.62, canopyH: 0.84, canopyTint: [188, 162, 84],
    intake: 'chin', intakeZF: 3.4, intakeZR: -4.2, intakeW: 0.72,
    lex: { rx: 0.82, tx: 1.72, zF: 4.6, zM: 1.4, zR: 0.6 },
    wing: { span: 5.55, rLE: 1.6, tLE: -3.2, tTE: -4.6, rTE: -4.8, tipPod: 'rail' },
    hstab: { span: 3.45, rLE: -5.6, tLE: -8.0, tTE: -8.9, rTE: -8.3 },
    tailType: 'single', tailH: 3.65, tailZF: -3.2, tailZR: -8.6, tailTipZF: -7.5, tailTipZR: -8.9,
    ventral: { x: 0.52, zF: -5.2, zR: -8.2, h: 0.82, cant: 0.28 },
    flames: [0], nozzleR: 0.54,
  });
  MODELS.f16v = buildRealisticAirframe({
    noseZ: 9.7, tailZ: -8.6, bodyW: 1.20, topH: 0.66, botH: 0.50,
    spine: { w: 0.42, h: 0.96, zF: 2.1, zR: -6.2 },
    canopy: 'bubble', canopyZF: 6.4, canopyZR: 2.0, canopyW: 0.62, canopyH: 0.84, canopyTint: [198, 170, 88],
    intake: 'chin', intakeZF: 3.4, intakeZR: -4.2, intakeW: 0.74,
    lex: { rx: 0.84, tx: 1.75, zF: 4.6, zM: 1.4, zR: 0.6 },
    wing: { span: 5.55, rLE: 1.6, tLE: -3.2, tTE: -4.6, rTE: -4.8, tipPod: 'rail' },
    hstab: { span: 3.45, rLE: -5.6, tLE: -8.0, tTE: -8.9, rTE: -8.3 },
    tailType: 'single', tailH: 3.70, tailZF: -3.2, tailZR: -8.6, tailTipZF: -7.5, tailTipZR: -8.9,
    ventral: { x: 0.52, zF: -5.2, zR: -8.2, h: 0.82, cant: 0.28 },
    flames: [0], nozzleR: 0.54,
  });
  MODELS.kf16u = buildRealisticAirframe({
    noseZ: 9.75, tailZ: -8.75, bodyW: 1.20, topH: 0.65, botH: 0.49,
    spine: { w: 0.36, h: 0.86, zF: 2.0, zR: -6.4 },
    canopy: 'bubble', canopyZF: 6.4, canopyZR: 2.0, canopyW: 0.61, canopyH: 0.83, canopyTint: [188, 162, 92],
    intake: 'chin', intakeZF: 3.4, intakeZR: -4.2, intakeW: 0.74,
    lex: { rx: 0.83, tx: 1.74, zF: 4.6, zM: 1.4, zR: 0.6 },
    wing: { span: 5.55, rLE: 1.6, tLE: -3.2, tTE: -4.6, rTE: -4.8, tipPod: 'rail' },
    hstab: { span: 3.45, rLE: -5.6, tLE: -8.0, tTE: -8.9, rTE: -8.3 },
    tailType: 'single', tailH: 3.72, tailZF: -3.2, tailZR: -8.75, tailTipZF: -7.5, tailTipZR: -9.0,
    ventral: { x: 0.52, zF: -5.2, zR: -8.2, h: 0.82, cant: 0.28 },
    flames: [0], nozzleR: 0.54,
  });

  // F-15 계열 (F-15C, F-15E, F-15EX, F-15J, F-15JSI, F-15K, F-15K_UPG)
  function mkF15(opts) {
    const o = opts || {};
    return buildRealisticAirframe({
      noseZ: 10.8, tailZ: -9.6, bodyW: 2.12, topH: 0.84, botH: 0.64,
      cft: !!o.cft,
      canopy: o.tandem ? 'tandem' : 'bubble', canopyZF: 7.2, canopyZR: o.tandem ? 1.8 : 2.8, canopyW: 0.76, canopyH: 0.92,
      canopyTint: o.canopyTint || [74, 134, 184],
      intake: 'sideBox', intakeX: 1.25, intakeW: 0.92, intakeH: 0.66, intakeZF: 4.4, intakeZR: -7.8,
      canard: o.canard ? { rx: 1.42, span: 4.15, zF: 5.2, tipZF: 2.8, tipZR: 1.7, zR: 2.7, y: 0.34, dih: 0.24, accent: true } : null,
      wing: { rx: 2.02, span: 7.15, rLE: 3.2, tLE: -3.2, tTE: -5.3, rTE: -6.4, thick: 0.16 },
      hstab: { rx: 1.98, span: 5.25, rLE: -6.5, tLE: -9.1, tTE: -10.3, rTE: -9.5 },
      tailType: 'twin', tailX: 1.72, tailCant: 0.35, tailH: 4.25, tailZF: -3.8, tailZR: -9.6, tailTipZF: -8.6, tailTipZR: -10.1,
      flames: [-1.05, 1.05], nozzleR: 0.52, nozzleStyle: o.tvc2d ? 'tvc2d' : 'round',
      accent: o.accent || null,
    });
  }
  MODELS.f15 = mkF15({});
  MODELS.f15e = mkF15({ tandem: true, cft: true });
  MODELS.f15ex = mkF15({ tandem: true, cft: true, canopyTint: [175, 152, 82] });
  MODELS.f15j = mkF15({ accent: [204, 52, 58] });
  MODELS.f15jsi = mkF15({ cft: true, accent: [195, 58, 62] });
  MODELS.f15k = mkF15({ tandem: true, cft: true });
  MODELS.f15k_upg = mkF15({ tandem: true, cft: true, canopyTint: [182, 158, 86] });

  // 배틀패스 티어 15 전용 기체: F-15S/MTD (상향 카나드 + 2D 직사각 TVC + NASA 테스트 화이트·블루·레드 악센트)
  MODELS.f15smtd = mkF15({
    tandem: true, canard: true, tvc2d: true,
    canopyTint: [76, 156, 212],
    accent: [224, 58, 48],
  });

  // F/A-18E Super Hornet & EA-18G Growler
  function mkF18(isGrowler) {
    return buildRealisticAirframe({
      noseZ: 9.8, tailZ: -8.9, bodyW: 1.76, topH: 0.78, botH: 0.58,
      canopy: isGrowler ? 'tandem' : 'bubble', canopyZF: 6.6, canopyZR: isGrowler ? 1.8 : 2.8, canopyW: 0.68, canopyH: 0.84,
      intake: 'underTwin', intakeX: 0.82, intakeW: 0.86, intakeZF: 3.4, intakeZR: -7.2,
      lex: { rx: 0.92, tx: 2.15, zF: 7.4, zM: 2.0, zR: 1.0 },
      wing: { rx: 1.72, span: 6.95, rLE: 1.8, tLE: -3.2, tTE: -5.1, rTE: -6.2, tipPod: isGrowler ? 'ew' : 'rail' },
      hstab: { rx: 1.62, span: 4.75, rLE: -6.2, tLE: -8.7, tTE: -9.8, rTE: -8.9 },
      tailType: 'canted', tailX: 1.28, tailCant: 1.48, tailH: 3.75, tailZF: -4.4, tailZR: -8.9, tailTipZF: -8.0, tailTipZR: -9.2,
      flames: [-0.82, 0.82], nozzleR: 0.46,
    });
  }
  MODELS.f18 = mkF18(false);
  MODELS.ea18g = mkF18(true);

  // F/A-18C Hornet (레거시 호넷: 슈퍼 호넷 대비 약 15% 소형·날렵한 동체, 둥근 반원형 측면 흡입구, 곡선형 LEX, 외경사 쌍수직미익)
  MODELS.f18c = buildRealisticAirframe({
    noseZ: 8.9, tailZ: -8.1, bodyW: 1.54, topH: 0.72, botH: 0.52,
    canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.5, canopyW: 0.62, canopyH: 0.78,
    intake: 'underTwin', intakeX: 0.74, intakeW: 0.68, intakeZF: 2.9, intakeZR: -6.5,
    lex: { rx: 0.82, tx: 1.82, zF: 6.4, zM: 1.7, zR: 0.8 },
    wing: { rx: 1.50, span: 5.85, rLE: 1.5, tLE: -2.6, tTE: -4.4, rTE: -5.4, tipPod: 'rail' },
    hstab: { rx: 1.44, span: 4.15, rLE: -5.6, tLE: -7.9, tTE: -8.9, rTE: -8.1 },
    tailType: 'canted', tailX: 1.12, tailCant: 1.32, tailH: 3.35, tailZF: -4.0, tailZR: -8.1, tailTipZF: -7.2, tailTipZR: -8.4,
    flames: [-0.70, 0.70], nozzleR: 0.40,
  });

  // F-14D Super Tomcat (팬케이크 광폭 동체 + 고정 글러브 + 실시간 가변후퇴 주익 + 쌍수직미익 + 하부 벤트럴 핀)
  MODELS.f14d = buildRealisticAirframe({
    noseZ: 11.4, tailZ: -10.4, bodyW: 2.52, topH: 0.82, botH: 0.62,
    canopy: 'tandem', canopyZF: 7.6, canopyZR: 2.4, canopyW: 0.78, canopyH: 0.88,
    intake: 'underTwin', intakeX: 1.15, intakeW: 1.25, intakeZF: 4.8, intakeZR: -8.8,
    lex: { rx: 1.45, tx: 3.35, zF: 5.0, zM: 1.2, zR: -2.2 },
    wing: { rx: 2.45, ry: 0.18, span: 3.45, ty: 0.16, rLE: 2.2, tLE: 0.8, tTE: -3.2, rTE: -4.4, thick: 0.18, accent: false },
    hstab: { rx: 2.38, span: 5.85, rLE: -6.8, tLE: -9.8, tTE: -10.9, rTE: -10.1 },
    tailType: 'twin', tailX: 1.98, tailCant: 0.68, tailH: 4.05, tailZF: -5.0, tailZR: -10.4, tailTipZF: -9.4, tailTipZR: -10.7,
    ventral: { x: 1.78, zF: -7.0, zR: -10.2, h: 1.02, cant: 0.24 },
    flames: [-1.62, 1.62], nozzleR: 0.56,
    rig: {
      swingWing: { pivot: [3.15, 0.16, -0.3], minDeg: 20, maxDeg: 68, defaultDeg: 32, spanLen: 6.45, rootLead: 1.15, rootTrail: 1.95, chordTip: 1.25, tipDy: -0.06, thick: 0.16, accentTip: true },
    },
  });

  // F-4E Phantom II & F-4EJ Kai (상반각 외익 + 강한 하반각 수평미익 + 기수 하단 발칸)
  function mkF4(accent) {
    return buildRealisticAirframe({
      noseZ: 10.6, tailZ: -9.4, bodyW: 1.56, topH: 0.78, botH: 0.62,
      canopy: 'tandem', canopyZF: 6.8, canopyZR: 1.8, canopyW: 0.68, canopyH: 0.82,
      intake: 'sideBox', intakeX: 1.05, intakeW: 0.68, intakeH: 0.58, intakeZF: 4.4, intakeZR: -6.6,
      wing: {
        rx: 1.48, span: 4.65, rLE: 2.2, tLE: -3.3, tTE: -5.1, rTE: -5.7, accent: false,
        outer: { rx: 4.55, ry: 0.06, rLE: -3.3, rTE: -5.1, span: 6.65, ty: 0.96, tLE: -5.2, tTE: -6.3 },
      },
      hstab: { rx: 1.28, ry: 0.14, span: 4.25, ty: -0.96, rLE: -6.6, tLE: -9.0, tTE: -10.0, rTE: -9.2 },
      tailType: 'single', tailH: 3.95, tailZF: -3.6, tailZR: -9.4, tailTipZF: -8.4, tailTipZR: -9.8,
      extraParts: [
        [[[-0.24, -0.44, 10.1], [0.24, -0.44, 10.1], [0.30, -0.68, 7.0], [-0.30, -0.68, 7.0]], 0.62, 'bodyDark'],
      ],
      flames: [-0.78, 0.78], nozzleR: 0.44, accent: accent || null,
    });
  }
  MODELS.f4e = mkF4();
  MODELS.f4ej_kai = mkF4([204, 52, 58]);

  // 냉전 미 해군/공군 공격기·전투기 (A-4M, A-6E, A-7D, F-8E)
  MODELS.a4m = buildRealisticAirframe({
    noseZ: 8.4, tailZ: -7.6, bodyW: 0.94, topH: 0.64, botH: 0.50,
    spine: { w: 0.36, h: 1.12, zF: 2.0, zR: -4.4 },
    canopy: 'bubble', canopyZF: 5.2, canopyZR: 2.0, canopyW: 0.48, canopyH: 0.72,
    intake: 'sideRound', intakeX: 0.76, intakeW: 0.44, intakeZF: 3.2, intakeZR: -3.8,
    wing: { rx: 0.88, ry: -0.10, span: 4.65, ty: -0.08, rLE: 1.4, tLE: -3.2, tTE: -4.8, rTE: -4.5 },
    hstab: { rx: 0.82, ry: 0.14, span: 2.80, rLE: -5.4, tLE: -7.2, tTE: -8.0, rTE: -7.6 },
    tailType: 'single', tailH: 3.35, tailZF: -2.6, tailZR: -7.6, tailTipZF: -6.8, tailTipZR: -8.0,
    flames: [0], nozzleR: 0.42,
  });
  MODELS.a6e = buildRealisticAirframe({
    noseZ: 9.6, tailZ: -9.4, bodyW: 1.56, topH: 0.86, botH: 0.68, tailTaper: 0.56,
    canopy: 'sideBySide', canopyZF: 6.4, canopyZR: 2.0, canopyW: 1.16, canopyH: 0.78,
    intake: 'sideRound', intakeX: 1.16, intakeW: 0.54, intakeZF: 3.6, intakeZR: -4.6,
    wing: { rx: 1.42, ry: 0.16, span: 7.65, ty: 0.10, rLE: 2.8, tLE: -1.8, tTE: -3.8, rTE: -3.4, thick: 0.18 },
    hstab: { rx: 0.86, ry: 0.14, span: 3.85, rLE: -6.8, tLE: -9.0, tTE: -9.9, rTE: -9.4 },
    tailType: 'single', tailH: 3.95, tailZF: -4.0, tailZR: -9.4, tailTipZF: -8.6, tailTipZR: -9.8,
    flames: [-0.76, 0.76], nozzleR: 0.40,
  });
  MODELS.a7d = buildRealisticAirframe({
    noseZ: 9.2, tailZ: -8.6, bodyW: 1.16, topH: 0.78, botH: 0.68,
    canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.6, canopyW: 0.56, canopyH: 0.78,
    intake: 'chin', intakeZF: 8.4, intakeZR: -2.2, intakeW: 0.74,
    wing: { rx: 1.06, ry: 0.62, span: 6.15, ty: 0.36, rLE: 2.4, tLE: -2.4, tTE: -4.2, rTE: -3.2 },
    hstab: { rx: 0.96, ry: -0.04, span: 3.55, ty: -0.28, rLE: -6.0, tLE: -8.2, tTE: -9.2, rTE: -8.4 },
    tailType: 'single', tailH: 3.65, tailZF: -3.2, tailZR: -8.6, tailTipZF: -7.7, tailTipZR: -9.0,
    flames: [0], nozzleR: 0.48,
  });
  MODELS.f8e = buildRealisticAirframe({
    noseZ: 10.4, tailZ: -9.4, bodyW: 1.06, topH: 0.72, botH: 0.62,
    canopy: 'bubble', canopyZF: 6.6, canopyZR: 2.8, canopyW: 0.52, canopyH: 0.76,
    intake: 'chin', intakeZF: 9.2, intakeZR: -2.4, intakeW: 0.64,
    wing: { rx: 0.98, ry: 0.62, span: 5.65, ty: 0.36, rLE: 2.2, tLE: -3.4, tTE: -4.8, rTE: -3.6 },
    hstab: { rx: 0.92, ry: -0.06, span: 3.45, ty: -0.14, rLE: -6.6, tLE: -9.0, tTE: -9.9, rTE: -9.2 },
    tailType: 'single', tailH: 3.70, tailZF: -3.4, tailZR: -9.4, tailTipZF: -8.5, tailTipZR: -9.8,
    ventral: { x: 0.48, zF: -6.2, zR: -9.0, h: 0.68, cant: 0.24 },
    flames: [0], nozzleR: 0.46,
  });

  // A-10C Thunderbolt II (광폭 직선 저익 + 상부 쌍발 터보팬 나셀 + H자형 쌍수직미익 + GAU-8 30mm 포신)
  MODELS.a10 = buildRealisticAirframe({
    noseZ: 9.8, tailZ: -9.6, bodyW: 1.18, topH: 0.78, botH: 0.68,
    canopy: 'bubble', canopyZF: 6.8, canopyZR: 3.2, canopyW: 0.64, canopyH: 0.84,
    intake: 'none',
    wing: { rx: 1.10, ry: -0.14, span: 8.85, ty: 0.16, rLE: 2.8, tLE: 1.6, tTE: -1.6, rTE: -2.0, thick: 0.22 },
    hstab: { rx: 1.00, ry: 0.34, span: 4.75, ty: 0.34, rLE: -7.6, tLE: -8.0, tTE: -9.7, rTE: -9.6 },
    tailType: 'htail', tailX: 4.58, tailBaseY: 0.34, tailH: 3.25, tailZF: -7.6, tailZR: -9.7, tailTipZF: -8.2, tailTipZR: -9.8,
    extraParts: [
      // 기수 GAU-8 30mm 어벤저 포신
      [[[-0.28, -0.52, 11.2], [0.10, -0.52, 11.2], [0.14, -0.68, 8.6], [-0.32, -0.68, 8.6]], 0.45, 'nozzle'],
      ..._sym([
        // 후방 상단 쌍발 TF34 터보팬 나셀 (상/외/하 + 전면 흡기구)
        [[[1.05, 1.56, -2.4], [2.12, 1.56, -2.4], [2.05, 1.48, -6.2], [1.05, 1.48, -6.2]], 0.90, 'body'],
        [[[2.12, 1.56, -2.4], [2.12, 0.76, -2.4], [2.05, 0.82, -6.2], [2.05, 1.48, -6.2]], 0.78, 'bodyDark'],
        [[[1.05, 0.76, -2.4], [1.05, 0.82, -6.2], [2.05, 0.82, -6.2], [2.12, 0.76, -2.4]], 0.58, 'bodyDark'],
        [[[1.12, 1.50, -2.38], [2.04, 1.50, -2.38], [2.04, 0.82, -2.38], [1.12, 0.82, -2.38]], 0.40, 'intake'],
      ]),
    ],
    flames: [-1.55, 1.55], flameY: 1.15, nozzleR: 0.42,
  });

  // ===== 2. 러시아 / 소련 전투기·공격기·폭격기 =====
  MODELS.mig21 = buildRealisticAirframe({
    noseZ: 9.6, tailZ: -8.6, bodyW: 0.86, topH: 0.64, botH: 0.56,
    radomeIdx: 1, radomeCol: [58, 108, 66],
    spine: { w: 0.34, h: 1.08, zF: 2.0, zR: -6.8 },
    canopy: 'bubble', canopyZF: 5.4, canopyZR: 1.8, canopyW: 0.48, canopyH: 0.70,
    intake: 'none',
    wing: { rx: 0.82, ry: 0.04, span: 4.55, rLE: 1.5, tLE: -4.5, tTE: -5.6, rTE: -5.2 },
    hstab: { rx: 0.78, span: 2.70, rLE: -6.2, tLE: -8.2, tTE: -9.0, rTE: -8.4 },
    tailType: 'single', tailH: 3.45, tailZF: -3.0, tailZR: -8.6, tailTipZF: -7.7, tailTipZR: -8.9,
    ventral: { x: 0.0, zF: -5.8, zR: -8.4, h: 0.76, cant: 0.0 },
    flames: [0], nozzleR: 0.46,
  });
  MODELS.j7e = buildRealisticAirframe({
    noseZ: 9.6, tailZ: -8.6, bodyW: 0.86, topH: 0.64, botH: 0.56,
    radomeCol: [58, 104, 68],
    spine: { w: 0.34, h: 1.06, zF: 2.0, zR: -6.8 },
    canopy: 'bubble', canopyZF: 5.4, canopyZR: 1.8, canopyW: 0.48, canopyH: 0.70,
    intake: 'none',
    wing: {
      rx: 0.82, span: 2.80, rLE: 1.8, tLE: -2.0, tTE: -4.8, rTE: -5.0, accent: false,
      outer: { rx: 2.75, ry: 0.05, rLE: -2.0, rTE: -4.8, span: 5.15, ty: 0.02, tLE: -4.4, tTE: -5.6 },
    },
    hstab: { rx: 0.78, span: 2.78, rLE: -6.2, tLE: -8.2, tTE: -9.0, rTE: -8.4 },
    tailType: 'single', tailH: 3.45, tailZF: -3.0, tailZR: -8.6, tailTipZF: -7.7, tailTipZR: -8.9,
    flames: [0], nozzleR: 0.46,
  });

  // MiG-29SMT & MiG-29KR
  function mkMig29(isNaval) {
    return buildRealisticAirframe({
      noseZ: 10.6, tailZ: -9.4, bodyW: 1.88, topH: 0.82, botH: 0.58,
      spine: isNaval ? null : { w: 0.58, h: 1.34, zF: 2.8, zR: -4.6 },
      canopy: 'bubble', canopyZF: 6.4, canopyZR: 2.6, canopyW: 0.68, canopyH: 0.82,
      intake: 'underTwin', intakeX: 0.68, intakeW: 0.92, intakeZF: 3.8, intakeZR: -7.8,
      lex: { rx: 0.98, tx: 2.38, zF: 6.8, zM: 1.6, zR: 0.6 },
      wing: { rx: 1.84, span: isNaval ? 7.05 : 6.65, rLE: 2.0, tLE: -3.4, tTE: -5.4, rTE: -6.3 },
      hstab: { rx: 1.78, span: 4.72, rLE: -6.2, tLE: -8.8, tTE: -9.8, rTE: -9.0 },
      tailType: 'canted', tailX: 1.42, tailCant: 0.78, tailH: 3.65, tailZF: -4.2, tailZR: -9.4, tailTipZF: -8.4, tailTipZR: -9.6,
      flames: [-1.05, 1.05], nozzleR: 0.48,
    });
  }
  MODELS.mig29smt = mkMig29(false);
  MODELS.mig29kr = mkMig29(true);

  // MiG-31BM & MiG-31K (초장신 쌍발 요격기 + 대형 각진 측면 박스 흡입구 + 쌍수직미익)
  MODELS.mig31 = buildRealisticAirframe({
    noseZ: 12.2, tailZ: -11.4, bodyW: 2.22, topH: 0.86, botH: 0.72,
    canopy: 'tandem', canopyZF: 8.2, canopyZR: 3.8, canopyW: 0.78, canopyH: 0.84,
    intake: 'sideBox', intakeX: 1.24, intakeW: 1.05, intakeH: 0.72, intakeZF: 4.2, intakeZR: -9.4,
    wing: { rx: 2.15, ry: 0.42, span: 7.25, ty: 0.22, rLE: 2.2, tLE: -4.5, tTE: -6.5, rTE: -7.8 },
    hstab: { rx: 2.10, span: 5.45, rLE: -7.8, tLE: -10.8, tTE: -11.9, rTE: -11.2 },
    tailType: 'canted', tailX: 1.66, tailCant: 0.92, tailH: 4.35, tailZF: -4.8, tailZR: -11.4, tailTipZF: -10.2, tailTipZR: -11.6,
    flames: [-1.12, 1.12], nozzleR: 0.56,
  });
  MODELS.mig31k = buildRealisticAirframe({
    noseZ: 12.2, tailZ: -11.4, bodyW: 2.22, topH: 0.86, botH: 0.72,
    canopy: 'tandem', canopyZF: 8.2, canopyZR: 3.8, canopyW: 0.78, canopyH: 0.84,
    intake: 'sideBox', intakeX: 1.24, intakeW: 1.05, intakeH: 0.72, intakeZF: 4.2, intakeZR: -9.4,
    wing: { rx: 2.15, ry: 0.42, span: 7.25, ty: 0.22, rLE: 2.2, tLE: -4.5, tTE: -6.5, rTE: -7.8 },
    hstab: { rx: 2.10, span: 5.45, rLE: -7.8, tLE: -10.8, tTE: -11.9, rTE: -11.2 },
    tailType: 'canted', tailX: 1.66, tailCant: 0.92, tailH: 4.35, tailZF: -4.8, tailZR: -11.4, tailTipZF: -10.2, tailTipZR: -11.6,
    // 복부 중앙 킨잘 극초음속 미사일 형상 페어링
    extraParts: [
      [[[0, -1.08, 4.2], [-0.42, -0.96, 1.6], [-0.42, -0.96, -5.8], [0.42, -0.96, -5.8], [0.42, -0.96, 1.6]], 0.88, 'accent'],
    ],
    flames: [-1.12, 1.12], nozzleR: 0.56,
  });

  // 플랭커 패밀리 (Su-27, Su-35, Su-33, Su-30SM2, J-15, J-15T, J-16, J-16D)
  function mkFlanker(opts) {
    const o = opts || {};
    return buildRealisticAirframe({
      noseZ: 11.8, tailZ: -10.4, bodyW: 2.08, topH: 0.82, botH: 0.62,
      stinger: o.shortStinger ? 2.1 : 2.9,
      canopy: o.tandem ? 'tandem' : 'bubble', canopyZF: 7.4, canopyZR: o.tandem ? 2.4 : 3.4, canopyW: 0.74, canopyH: 0.88,
      intake: 'underTwin', intakeX: 0.76, intakeW: 1.08, intakeZF: 4.0, intakeZR: -8.6,
      lex: { rx: 1.05, tx: 2.48, zF: 7.4, zM: 1.6, zR: 0.4 },
      canard: o.canard ? { rx: 1.72, span: 4.22, zF: 5.2, tipZF: 2.9, tipZR: 2.0, zR: 3.0, y: 0.26, dih: 0.08 } : null,
      wing: { rx: 2.02, span: 7.95, rLE: 2.2, tLE: -4.0, tTE: -6.0, rTE: -7.2, tipPod: o.ewPod ? 'ew' : 'rail' },
      hstab: { rx: 2.02, span: 5.45, rLE: -7.0, tLE: -9.8, tTE: -10.8, rTE: -10.0 },
      tailType: 'twin', tailX: 1.56, tailCant: 0.42, tailH: 4.45, tailZF: -4.6, tailZR: -10.4, tailTipZF: -9.4, tailTipZR: -10.7,
      flames: [-1.32, 1.32], nozzleR: 0.54, accent: o.accent || null,
    });
  }
  MODELS.su27 = mkFlanker({});
  MODELS.su35 = mkFlanker({ accent: [108, 172, 212] });
  MODELS.su33 = mkFlanker({ canard: true, shortStinger: true, accent: [84, 152, 206] });
  MODELS.su30sm2 = mkFlanker({ tandem: true, canard: true });
  MODELS.j15 = mkFlanker({ canard: true, shortStinger: true });
  MODELS.j15t = mkFlanker({ canard: true, shortStinger: true, accent: [192, 68, 56] });
  MODELS.j16 = mkFlanker({ tandem: true });
  MODELS.j16d = mkFlanker({ tandem: true, ewPod: true });

  // Su-34 Fullback (독자적인 납작한 오리주둥이 레이돔 + 병렬 복좌 캐노피 + 전방 카나드 + 거대 후방 테일 스팅어!)
  MODELS.su34 = buildRealisticAirframe({
    noseZ: 12.2, tailZ: -10.4, bodyW: 2.26, topH: 0.88, botH: 0.64,
    radomeCol: [215, 220, 226],
    stations: [
      [12.2, 0.24, 0.08, -0.06, 0.02, 0.14], // 오리주둥이 납작 기수 끝
      [9.4, 1.24, 0.44, -0.34, 0.06, 0.82],
      [6.4, 1.78, 0.88, -0.60, 0.10, 1.28],
      [1.2, 2.24, 0.90, -0.66, 0.10, 1.52],
      [-6.2, 2.18, 0.82, -0.62, 0.08, 1.44],
      [-10.4, 1.98, 0.68, -0.52, 0.04, 1.26],
    ],
    stinger: 4.1, // Su-34 특유의 거대한 후방 레이더/보조동력 스팅어!
    canopy: 'sideBySide', canopyZF: 7.4, canopyZR: 3.0, canopyW: 1.42, canopyH: 0.80,
    intake: 'underTwin', intakeX: 0.84, intakeW: 1.12, intakeZF: 4.0, intakeZR: -8.6,
    canard: { rx: 1.78, span: 4.35, zF: 5.2, tipZF: 2.9, tipZR: 2.0, zR: 3.0, y: 0.26, dih: 0.08 },
    wing: { rx: 2.18, span: 7.85, rLE: 2.0, tLE: -4.0, tTE: -6.0, rTE: -7.0, tipPod: 'ew' },
    hstab: { rx: 2.02, span: 5.45, rLE: -7.0, tLE: -9.8, tTE: -10.8, rTE: -10.0 },
    tailType: 'twin', tailX: 1.60, tailCant: 0.35, tailH: 4.35, tailZF: -4.6, tailZR: -10.4, tailTipZF: -9.4, tailTipZR: -10.7,
    flames: [-1.32, 1.32], nozzleR: 0.54,
  });

  // Su-24M Fencer (병렬 복좌 + 박스형 측면 흡입구 + 고익 고정 글러브 + 실시간 가변후퇴 주익 + 단일 대형 수직미익)
  MODELS.su24 = buildRealisticAirframe({
    noseZ: 10.6, tailZ: -9.4, bodyW: 1.92, topH: 0.84, botH: 0.64,
    canopy: 'sideBySide', canopyZF: 6.4, canopyZR: 2.2, canopyW: 1.26, canopyH: 0.72,
    intake: 'sideBox', intakeX: 1.18, intakeW: 0.84, intakeH: 0.64, intakeZF: 3.6, intakeZR: -7.4,
    wing: { rx: 1.85, ry: 0.36, span: 2.95, ty: 0.34, rLE: 2.2, tLE: 0.6, tTE: -3.2, rTE: -4.6, thick: 0.16, accent: false },
    hstab: { rx: 1.75, span: 4.65, rLE: -6.4, tLE: -8.9, tTE: -9.9, rTE: -9.2 },
    tailType: 'single', tailH: 4.25, tailZF: -3.2, tailZR: -9.4, tailTipZF: -8.2, tailTipZR: -9.8,
    flames: [-1.05, 1.05], nozzleR: 0.48,
    rig: {
      swingWing: { pivot: [2.72, 0.34, -0.5], minDeg: 16, maxDeg: 69, defaultDeg: 35, spanLen: 5.15, rootLead: 1.05, rootTrail: 1.75, chordTip: 1.15, tipDy: -0.14, thick: 0.14, accentTip: true },
    },
  });

  // Tu-22M3 Backfire (초장신 전략 폭격기 + 대형 쐐기형 측면 흡입구 + 고정 글러브 + 대형 실시간 가변후퇴 주익)
  MODELS.tu22 = buildRealisticAirframe({
    noseZ: 16.4, tailZ: -14.8, bodyW: 2.35, topH: 1.12, botH: 0.88,
    canopy: 'bomber', canopyZF: 12.2, canopyZR: 7.8, canopyW: 1.38, canopyH: 0.78,
    intake: 'sideBox', intakeX: 1.36, intakeW: 1.35, intakeH: 0.92, intakeZF: 6.2, intakeZR: -12.8,
    wing: { rx: 2.30, ry: 0.22, span: 5.45, ty: 0.18, rLE: 3.4, tLE: -0.6, tTE: -5.4, rTE: -6.2, thick: 0.26, accent: false },
    hstab: { rx: 2.10, ry: 0.16, span: 6.6, rLE: -10.8, tLE: -14.2, tTE: -15.6, rTE: -14.6 },
    tailType: 'single', tailH: 6.45, tailZF: -7.2, tailZR: -14.8, tailTipZF: -13.6, tailTipZR: -15.8,
    flames: [-1.25, 1.25], nozzleR: 0.78,
    rig: {
      gearType: 'heavy',
      swingWing: { pivot: [5.15, 0.18, -2.0], minDeg: 20, maxDeg: 65, defaultDeg: 35, spanLen: 9.6, rootLead: 1.5, rootTrail: 2.6, chordTip: 1.85, tipDy: -0.14, thick: 0.22, accentTip: true },
    },
  });

  // Su-17M4 (고정 내익 + 외익 부분 가변후퇴익 고증!), Su-25SM3, Yak-38M, Yak-141, Su-47
  MODELS.su17m4 = buildRealisticAirframe({
    noseZ: 10.6, tailZ: -9.8, bodyW: 1.04, topH: 0.72, botH: 0.62,
    spine: { w: 0.40, h: 1.14, zF: 2.4, zR: -7.2 },
    canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.4, canopyW: 0.54, canopyH: 0.74,
    intake: 'none',
    wing: { rx: 1.00, span: 3.35, rLE: 2.2, tLE: -1.8, tTE: -4.4, rTE: -4.6, accent: false },
    hstab: { rx: 0.96, span: 3.75, rLE: -6.8, tLE: -9.2, tTE: -10.2, rTE: -9.6 },
    tailType: 'single', tailH: 3.85, tailZF: -3.8, tailZR: -9.8, tailTipZF: -8.8, tailTipZR: -10.2,
    flames: [0], nozzleR: 0.52,
    rig: {
      swingWing: { pivot: [3.22, 0.06, -2.4], minDeg: 30, maxDeg: 63, defaultDeg: 40, spanLen: 4.15, rootLead: 0.9, rootTrail: 1.45, chordTip: 1.10, tipDy: -0.04, thick: 0.12, accentTip: true },
    },
  });
  MODELS.su25sm3 = buildRealisticAirframe({
    // Su-25TM: Shkval 광학창을 넣은 길고 뭉툭한 기수
    extraParts: [[[[-0.30, -0.16, 9.98], [0.30, -0.16, 9.98], [0.26, 0.22, 9.82], [-0.26, 0.22, 9.82]], 0.35, 'bodyDark']],
    noseZ: 10.0, tailZ: -9.2, bodyW: 1.28, topH: 0.84, botH: 0.68,
    canopy: 'bubble', canopyZF: 6.2, canopyZR: 2.8, canopyW: 0.62, canopyH: 0.76,
    intake: 'sideRound', intakeX: 1.05, intakeW: 0.64, intakeY: -0.10, intakeZF: 2.2, intakeZR: -6.0,
    wing: { rx: 1.20, ry: 0.46, span: 7.35, ty: 0.04, rLE: 2.2, tLE: -1.6, tTE: -3.6, rTE: -3.2, thick: 0.18 },
    hstab: { rx: 0.98, ry: 0.26, span: 3.95, rLE: -7.2, tLE: -8.6, tTE: -9.8, rTE: -9.4 },
    tailType: 'single', tailH: 3.85, tailZF: -4.2, tailZR: -9.2, tailTipZF: -8.3, tailTipZR: -9.6,
    flames: [-0.92, 0.92], nozzleR: 0.40,
  });
  MODELS.yak38m = buildRealisticAirframe({
    noseZ: 9.4, tailZ: -8.6, bodyW: 1.02, topH: 0.70, botH: 0.58, tailTaper: 0.46,
    canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.6, canopyW: 0.50, canopyH: 0.70,
    intake: 'sideRound', intakeX: 0.82, intakeW: 0.44, intakeZF: 3.6, intakeZR: -2.4,
    wing: { rx: 0.96, ry: 0.22, span: 4.18, ty: -0.18, rLE: 1.0, tLE: -3.2, tTE: -4.6, rTE: -4.0 },
    hstab: { rx: 0.88, ry: 0.12, span: 2.78, ty: -0.10, rLE: -6.2, tLE: -8.2, tTE: -9.0, rTE: -8.4 },
    tailType: 'single', tailH: 3.35, tailZF: -3.4, tailZR: -8.6, tailTipZF: -7.7, tailTipZR: -8.9,
    noNozzle: true, flames: [], nozzleR: 0.36,
    rig: {
      vtol: {
        type: 'yak38',
        door: { w: 0.50, y: 0.73, zF: 2.4, zR: -0.8 },
        liftZ: [1.55, 0.05],
        nozzle: { xs: [-0.76, 0.76], y: -0.12, z: -4.85, r: 0.35 },
        maxDeg: 90,
      },
    },
  });
  MODELS.yak141 = buildRealisticAirframe({
    noseZ: 10.2, tailZ: -6.6, bodyW: 1.56, topH: 0.80, botH: 0.64,
    canopy: 'bubble', canopyZF: 6.4, canopyZR: 2.8, canopyW: 0.60, canopyH: 0.76,
    intake: 'sideBox', intakeX: 1.02, intakeW: 0.66, intakeH: 0.56, intakeZF: 3.8, intakeZR: -4.6,
    wing: { rx: 1.50, ry: 0.22, span: 5.88, ty: 0.12, rLE: 1.8, tLE: -2.6, tTE: -4.4, rTE: -4.2 },
    hstab: { rx: 1.58, ry: 0.18, span: 4.18, rLE: -7.2, tLE: -9.4, tTE: -10.4, rTE: -10.0 },
    tailType: 'twin', tailX: 1.44, tailCant: 0.24, tailH: 3.75, tailZF: -6.0, tailZR: -10.0, tailTipZF: -9.2, tailTipZR: -10.4,
    extraParts: _sym([
      // 쌍동 테일붐 (중앙 회전 주노즐을 양옆에서 감싸는 Yak-141 고유 구조)
      [[[1.10, 0.54, -4.6], [1.68, 0.54, -4.6], [1.64, 0.44, -10.2], [1.16, 0.44, -10.2]], 0.88, 'body'],
      [[[1.68, 0.54, -4.6], [1.68, -0.22, -4.6], [1.64, -0.18, -10.2], [1.64, 0.44, -10.2]], 0.72, 'bodyDark'],
    ]),
    noNozzle: true, flames: [0], nozzleR: 0.56,
    rig: {
      vtol: {
        type: 'yak141',
        door: { w: 0.62, y: 0.83, zF: 2.6, zR: -1.2 },
        liftZ: [1.65, 0.05],
        nozzle: { x: 0, y: 0.02, z: -6.65, r: 0.56 },
        maxDeg: 95,
      },
    },
  });
  MODELS.su47 = buildRealisticAirframe({
    noseZ: 12.2, tailZ: -11.0, bodyW: 2.02, topH: 0.82, botH: 0.62,
    stinger: 'asym',
    canopy: 'bubble', canopyZF: 7.4, canopyZR: 3.4, canopyW: 0.74, canopyH: 0.84, canopyTint: [204, 166, 76],
    intake: 'underTwin', intakeX: 0.76, intakeW: 1.02, intakeZF: 4.2, intakeZR: -8.6,
    canard: { rx: 1.32, span: 4.25, zF: 6.0, tipZF: 3.4, tipZR: 2.3, zR: 3.4, y: 0.28, dih: 0.08 },
    // 전진익 (Forward-Swept Wing)
    wing: { rx: 1.95, ry: 0.14, span: 8.65, ty: 0.24, rLE: -1.2, tLE: 2.8, tTE: 0.5, rTE: -6.6 },
    hstab: { rx: 1.90, span: 4.78, rLE: -7.2, tLE: -9.8, tTE: -10.8, rTE: -10.2 },
    tailType: 'canted', tailX: 1.52, tailCant: 1.32, tailH: 4.05, tailZF: -5.2, tailZR: -10.6, tailTipZF: -9.6, tailTipZR: -10.8,
    flames: [-1.26, 1.26], nozzleR: 0.52, accent: [208, 46, 52],
  });

  // ===== 3. 유럽 전투기·공격기 (Rafale, EF-2000, Mirage, Tornado, Saab, Harrier, Jaguar, Super Etendard) =====
  function mkRafale(isNaval) {
    return buildRealisticAirframe({
      noseZ: 9.8, tailZ: -8.6, bodyW: 1.46, topH: 0.78, botH: 0.60,
      canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.2, canopyW: 0.64, canopyH: 0.82, canopyTint: [192, 164, 86],
      intake: 'sideRound', intakeX: 0.92, intakeW: 0.62, intakeY: -0.14, intakeZF: 3.6, intakeZR: -5.8,
      canard: { rx: 1.08, span: 3.35, zF: 4.5, tipZF: 2.4, tipZR: 1.5, zR: 2.4, y: 0.32, dih: 0.06 },
      wing: { rx: 1.36, span: 6.45, rLE: 2.0, tLE: -6.2, tTE: -7.6, rTE: -8.0, tipPod: 'rail' },
      tailType: 'single', tailH: 3.95, tailZF: -2.6, tailZR: -8.6, tailTipZF: -7.8, tailTipZR: -9.0,
      extraParts: isNaval ? [[[-0.30, -0.66, 6.2], [0.30, -0.66, 6.2], [0.30, -0.88, 4.4], [-0.30, -0.88, 4.4]], 0.76, 'bodyDark'] : null,
      flames: [-0.70, 0.70], nozzleR: 0.42,
    });
  }
  MODELS.rafale = mkRafale(false);
  MODELS.rafale_f5 = mkRafale(false);
  MODELS.rafale_m = mkRafale(true);

  MODELS.ef2000 = buildRealisticAirframe({
    noseZ: 10.2, tailZ: -8.9, bodyW: 1.42, topH: 0.78, botH: 0.62,
    canopy: 'bubble', canopyZF: 6.4, canopyZR: 2.6, canopyW: 0.62, canopyH: 0.82,
    intake: 'chin', intakeZF: 3.8, intakeZR: -5.4, intakeW: 0.92,
    canard: { rx: 0.96, span: 3.25, zF: 6.4, tipZF: 4.5, tipZR: 3.6, zR: 4.5, y: 0.22 },
    wing: { rx: 1.35, span: 6.45, rLE: 1.4, tLE: -5.8, tTE: -7.4, rTE: -8.0, tipPod: 'ew' },
    tailType: 'single', tailH: 4.15, tailZF: -2.8, tailZR: -8.9, tailTipZF: -8.2, tailTipZR: -9.4,
    flames: [-0.66, 0.66], nozzleR: 0.44,
  });

  MODELS.mirage3 = buildRealisticAirframe({
    noseZ: 9.8, tailZ: -8.4, bodyW: 1.02, topH: 0.66, botH: 0.54,
    canopy: 'bubble', canopyZF: 5.6, canopyZR: 2.2, canopyW: 0.50, canopyH: 0.72,
    intake: 'sideRound', intakeX: 0.82, intakeW: 0.42, intakeZF: 3.6, intakeZR: -4.2,
    wing: { rx: 0.96, span: 5.20, rLE: 1.6, tLE: -6.2, tTE: -7.4, rTE: -7.8 },
    tailType: 'single', tailH: 3.75, tailZF: -2.2, tailZR: -8.4, tailTipZF: -7.6, tailTipZR: -8.8,
    flames: [0], nozzleR: 0.46,
  });
  MODELS.m2000 = buildRealisticAirframe({
    noseZ: 9.6, tailZ: -8.6, bodyW: 1.14, topH: 0.70, botH: 0.56,
    canopy: 'bubble', canopyZF: 5.8, canopyZR: 2.2, canopyW: 0.56, canopyH: 0.78,
    intake: 'sideRound', intakeX: 0.90, intakeW: 0.46, intakeZF: 3.8, intakeZR: -4.6,
    lex: { rx: 0.92, tx: 1.48, zF: 3.8, zM: 1.6, zR: 1.2 },
    wing: { rx: 1.08, span: 5.78, rLE: 1.8, tLE: -6.0, tTE: -7.6, rTE: -8.0 },
    tailType: 'single', tailH: 4.10, tailZF: -2.0, tailZR: -8.6, tailTipZF: -7.8, tailTipZR: -9.0,
    flames: [0], nozzleR: 0.48,
  });

  function mkTornado(extraPod) {
    return buildRealisticAirframe({
      noseZ: 10.4, tailZ: -9.6, bodyW: 1.56, topH: 0.82, botH: 0.64,
      canopy: 'tandem', canopyZF: 6.4, canopyZR: 1.8, canopyW: 0.66, canopyH: 0.80,
      intake: 'sideBox', intakeX: 1.02, intakeW: 0.70, intakeH: 0.60, intakeZF: 3.8, intakeZR: -7.2,
      wing: { rx: 1.50, ry: 0.30, span: 2.48, ty: 0.28, rLE: 2.2, tLE: 0.5, tTE: -3.2, rTE: -4.2, thick: 0.16, accent: false },
      hstab: { rx: 1.48, span: 4.45, rLE: -6.6, tLE: -9.2, tTE: -10.2, rTE: -9.4 },
      tailType: 'single', tailH: 4.65, tailZF: -2.6, tailZR: -9.6, tailTipZF: -8.7, tailTipZR: -10.2,
      extraParts: extraPod ? [[[-0.32, -0.64, 7.6], [0.32, -0.64, 7.6], [0.34, -0.90, 5.8], [-0.34, -0.90, 5.8]], 0.72, 'bodyDark'] : null,
      flames: [-0.76, 0.76], nozzleR: 0.44,
      rig: {
        reverser: true,
        swingWing: { pivot: [2.25, 0.28, -0.5], minDeg: 25, maxDeg: 67, defaultDeg: 38, spanLen: 5.25, rootLead: 0.95, rootTrail: 1.65, chordTip: 1.15, tipDy: -0.08, thick: 0.14, accentTip: true },
      },
    });
  }
  MODELS.tornado_ids = mkTornado(false);
  MODELS.tornado_gr4 = mkTornado(true);
  MODELS.tornado_ecr = mkTornado(true);

  MODELS.j35j = buildRealisticAirframe({
    noseZ: 10.0, tailZ: -8.6, bodyW: 1.10, topH: 0.64, botH: 0.52,
    canopy: 'bubble', canopyZF: 5.6, canopyZR: 2.2, canopyW: 0.50, canopyH: 0.70,
    intake: 'sideRound', intakeX: 0.90, intakeW: 0.54, intakeZF: 4.2, intakeZR: -4.0,
    wing: {
      rx: 0.92, span: 2.70, rLE: 4.4, tLE: -2.0, tTE: -7.8, rTE: -8.2, accent: false,
      outer: { rx: 2.65, ry: 0.06, rLE: -2.0, rTE: -7.8, span: 5.50, ty: 0.04, tLE: -5.8, tTE: -7.6 },
    },
    tailType: 'single', tailH: 3.65, tailZF: -2.4, tailZR: -8.6, tailTipZF: -7.8, tailTipZR: -8.9,
    flames: [0], nozzleR: 0.46,
  });
  MODELS.ja37 = buildRealisticAirframe({
    noseZ: 10.2, tailZ: -9.0, bodyW: 1.32, topH: 0.76, botH: 0.62,
    canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.4, canopyW: 0.58, canopyH: 0.76,
    intake: 'sideRound', intakeX: 1.02, intakeW: 0.52, intakeZF: 4.4, intakeZR: -4.8,
    canard: { rx: 1.08, span: 3.70, zF: 4.6, tipZF: 1.8, tipZR: 0.8, zR: 1.8, y: 0.40, dih: 0.08 },
    wing: { rx: 1.26, span: 6.28, rLE: 0.8, tLE: -6.2, tTE: -8.0, rTE: -8.4 },
    tailType: 'single', tailH: 4.35, tailZF: -2.2, tailZR: -9.0, tailTipZF: -8.2, tailTipZR: -9.4,
    flames: [0], nozzleR: 0.52,
  });
  MODELS.gripen_c = buildRealisticAirframe({
    noseZ: 9.0, tailZ: -8.2, bodyW: 1.10, topH: 0.66, botH: 0.52,
    canopy: 'bubble', canopyZF: 5.4, canopyZR: 2.0, canopyW: 0.52, canopyH: 0.74,
    intake: 'sideBox', intakeX: 0.86, intakeW: 0.48, intakeH: 0.48, intakeZF: 3.4, intakeZR: -4.6,
    canard: { rx: 0.90, span: 3.00, zF: 4.4, tipZF: 2.4, tipZR: 1.5, zR: 2.4, y: 0.28 },
    wing: { rx: 1.06, span: 5.20, rLE: 1.4, tLE: -5.6, tTE: -7.0, rTE: -7.6, tipPod: 'rail' },
    tailType: 'single', tailH: 3.65, tailZF: -2.4, tailZR: -8.2, tailTipZF: -7.4, tailTipZR: -8.6,
    flames: [0], nozzleR: 0.44,
  });
  MODELS.gripen_e = buildRealisticAirframe({
    noseZ: 9.5, tailZ: -8.6, bodyW: 1.22, topH: 0.70, botH: 0.56,
    canopy: 'bubble', canopyZF: 5.7, canopyZR: 2.2, canopyW: 0.56, canopyH: 0.78,
    intake: 'sideBox', intakeX: 0.94, intakeW: 0.54, intakeH: 0.52, intakeZF: 3.8, intakeZR: -5.2,
    canard: { rx: 0.96, span: 3.24, zF: 4.8, tipZF: 2.6, tipZR: 1.6, zR: 2.6, y: 0.30 },
    wing: { rx: 1.18, span: 5.60, rLE: 1.6, tLE: -5.8, tTE: -7.4, rTE: -8.0, tipPod: 'rail' },
    tailType: 'single', tailH: 3.85, tailZF: -2.6, tailZR: -8.6, tailTipZF: -7.8, tailTipZR: -9.0,
    flames: [0], nozzleR: 0.48,
  });

  // Harrier 3종 (고증 반영: 후방 테일 노즐 없음! 동체 중앙 하단 좌우 4개 페가수스 회전 노즐 + 가느다란 RCS 테일콘 + 강한 하반각 고익 + 자전거형/익단 아웃리거 기어)
  function mkHarrier(noseLen, span, lexZF) {
    return buildRealisticAirframe({
      noseZ: noseLen, tailZ: -8.6, bodyW: 1.24, topH: 0.80, botH: 0.62, tailTaper: 0.34,
      canopy: 'bubble', canopyZF: 5.8, canopyZR: 2.2, canopyW: 0.56, canopyH: 0.82,
      intake: 'sideRound', intakeX: 0.98, intakeW: 0.74, intakeZF: 3.6, intakeZR: -2.4,
      lex: lexZF ? { rx: 1.12, tx: 2.28, y: 0.46, zF: lexZF, zM: 1.4, zR: 0.8 } : null,
      wing: { rx: 1.16, ry: 0.72, span: span, ty: -0.18, rLE: 1.8, tLE: -2.4, tTE: -4.2, rTE: -3.4 },
      hstab: { rx: 0.72, ry: 0.18, span: 3.35, ty: -0.28, rLE: -5.8, tLE: -8.0, tTE: -9.0, rTE: -8.4 },
      tailType: 'single', tailH: 3.65, tailZF: -3.4, tailZR: -8.6, tailTipZF: -7.7, tailTipZR: -9.1,
      extraParts: [
        // 가느다란 후방 RCS 테일콘 붐
        [[[-0.22, 0.24, -8.2], [0.22, 0.24, -8.2], [0.08, 0.14, -9.8], [-0.08, 0.14, -9.8]], 0.82, 'bodyDark'],
        // 동체 측면 페가수스 4노즐 배기 페어링 및 내열 차폐판
        ..._sym([
          [[[1.14, 0.08, 2.3], [1.34, -0.04, 1.9], [1.32, -0.44, -2.5], [1.14, -0.44, -2.7]], 0.76, 'bodyDark'],
          [[[1.16, -0.08, -1.8], [1.26, -0.14, -1.8], [1.10, -0.42, -4.6], [1.02, -0.42, -4.6]], 0.62, 'nozzle'],
        ]),
      ],
      noNozzle: true, flames: [], nozzleR: 0.38,
      rig: {
        gearType: 'harrier',
        vtol: {
          type: 'harrier',
          front: { x: 1.24, y: -0.22, z: 1.48, r: 0.38 },
          rear: { x: 1.18, y: -0.26, z: -1.32, r: 0.35 },
          maxDeg: 98,
        },
      },
    });
  }
  MODELS.harrier_gr3 = mkHarrier(9.2, 5.20, 0);
  MODELS.harrier_na = mkHarrier(9.4, 6.08, 3.8);
  MODELS.harrier2p = mkHarrier(10.1, 6.18, 4.4);

  MODELS.jaguar = buildRealisticAirframe({
    noseZ: 10.0, tailZ: -9.2, bodyW: 1.20, topH: 0.74, botH: 0.60,
    canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.4, canopyW: 0.54, canopyH: 0.72,
    intake: 'sideBox', intakeX: 0.92, intakeW: 0.48, intakeH: 0.50, intakeZF: 3.6, intakeZR: -5.4,
    wing: { rx: 1.12, ry: 0.56, span: 5.08, ty: 0.26, rLE: 1.8, tLE: -3.2, tTE: -4.8, rTE: -4.6 },
    hstab: { rx: 1.06, ry: -0.04, span: 3.60, ty: -0.45, rLE: -6.4, tLE: -8.8, tTE: -9.8, rTE: -9.0 },
    tailType: 'single', tailH: 3.70, tailZF: -3.4, tailZR: -9.2, tailTipZF: -8.4, tailTipZR: -9.6,
    flames: [-0.60, 0.60], nozzleR: 0.38,
  });
  MODELS.super_etendard = buildRealisticAirframe({
    noseZ: 9.2, tailZ: -8.4, bodyW: 1.02, topH: 0.68, botH: 0.56,
    canopy: 'bubble', canopyZF: 5.6, canopyZR: 2.2, canopyW: 0.50, canopyH: 0.72,
    intake: 'sideRound', intakeX: 0.80, intakeW: 0.42, intakeZF: 3.4, intakeZR: -4.2,
    wing: { rx: 0.96, ry: 0.14, span: 5.28, ty: 0.04, rLE: 1.8, tLE: -3.6, tTE: -5.0, rTE: -4.4 },
    hstab: { rx: 0.42, ry: 1.48, span: 3.28, ty: 1.40, rLE: -6.2, tLE: -8.4, tTE: -9.2, rTE: -8.6 },
    tailType: 'single', tailH: 3.55, tailZF: -3.2, tailZR: -8.4, tailTipZF: -7.7, tailTipZR: -8.8,
    flames: [0], nozzleR: 0.44,
  });

  // ===== 4. 한국·일본·중국 3~4.5세대 전투기·공격기 =====
  MODELS.kf5e = buildRealisticAirframe({
    noseZ: 9.6, tailZ: -8.6, bodyW: 0.94, topH: 0.60, botH: 0.48,
    canopy: 'bubble', canopyZF: 5.4, canopyZR: 2.2, canopyW: 0.46, canopyH: 0.66,
    intake: 'sideBox', intakeX: 0.72, intakeW: 0.38, intakeH: 0.42, intakeZF: 3.2, intakeZR: -4.6,
    lex: { rx: 0.82, tx: 1.34, zF: 3.8, zM: 1.2, zR: 0.8 },
    wing: { rx: 0.90, span: 4.70, rLE: 1.2, tLE: -1.8, tTE: -3.2, rTE: -3.6, tipPod: 'rail' },
    hstab: { rx: 0.88, span: 2.98, rLE: -6.0, tLE: -8.2, tTE: -9.0, rTE: -8.4 },
    tailType: 'single', tailH: 3.25, tailZF: -3.6, tailZR: -8.6, tailTipZF: -7.9, tailTipZR: -9.0,
    flames: [-0.46, 0.46], nozzleR: 0.34,
  });
  MODELS.fa50 = buildRealisticAirframe({
    noseZ: 8.8, tailZ: -8.2, bodyW: 1.12, topH: 0.66, botH: 0.54,
    canopy: 'tandem', canopyZF: 5.6, canopyZR: 1.4, canopyW: 0.56, canopyH: 0.76,
    intake: 'sideBox', intakeX: 0.86, intakeW: 0.48, intakeH: 0.48, intakeZF: 3.2, intakeZR: -4.4,
    lex: { rx: 0.88, tx: 1.62, zF: 4.6, zM: 1.0, zR: 0.4 },
    wing: { rx: 1.08, span: 5.18, rLE: 1.2, tLE: -3.6, tTE: -4.8, rTE: -5.0, tipPod: 'rail' },
    hstab: { rx: 1.04, span: 3.28, rLE: -5.6, tLE: -7.8, tTE: -8.6, rTE: -8.0 },
    tailType: 'single', tailH: 3.35, tailZF: -3.4, tailZR: -8.2, tailTipZF: -7.5, tailTipZR: -8.6,
    flames: [0], nozzleR: 0.46,
  });
  MODELS.f1_jp = buildRealisticAirframe({
    noseZ: 10.2, tailZ: -9.0, bodyW: 1.20, topH: 0.74, botH: 0.60,
    canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.4, canopyW: 0.54, canopyH: 0.72,
    intake: 'sideBox', intakeX: 0.92, intakeW: 0.48, intakeH: 0.50, intakeZF: 3.6, intakeZR: -5.4,
    wing: { rx: 1.12, ry: 0.54, span: 4.98, ty: 0.28, rLE: 1.8, tLE: -3.2, tTE: -4.8, rTE: -4.6 },
    hstab: { rx: 1.06, ry: -0.05, span: 3.55, ty: -0.42, rLE: -6.2, tLE: -8.6, tTE: -9.6, rTE: -8.8 },
    tailType: 'single', tailH: 3.65, tailZF: -3.6, tailZR: -9.0, tailTipZF: -8.2, tailTipZR: -9.4,
    flames: [-0.58, 0.58], nozzleR: 0.38, accent: [204, 52, 58],
  });
  MODELS.f2a = buildRealisticAirframe({
    noseZ: 9.7, tailZ: -8.8, bodyW: 1.24, topH: 0.64, botH: 0.52,
    canopy: 'bubble', canopyZF: 6.2, canopyZR: 2.0, canopyW: 0.64, canopyH: 0.84, canopyTint: [192, 168, 86],
    intake: 'chin', intakeZF: 3.6, intakeZR: -4.4, intakeW: 0.78,
    lex: { rx: 0.96, tx: 1.88, zF: 4.8, zM: 1.4, zR: 0.6 },
    wing: { rx: 1.16, span: 6.50, rLE: 1.8, tLE: -4.5, tTE: -5.8, rTE: -5.6, tipPod: 'rail' },
    hstab: { rx: 1.02, span: 3.98, rLE: -6.0, tLE: -8.6, tTE: -9.6, rTE: -8.8 },
    tailType: 'single', tailH: 3.65, tailZF: -3.2, tailZR: -8.8, tailTipZF: -8.2, tailTipZR: -9.3,
    ventral: { x: 0.54, zF: -5.4, zR: -8.4, h: 0.82, cant: 0.28 },
    flames: [0], nozzleR: 0.54, accent: [204, 52, 58],
  });
  // J-10A: J-10C와 같은 카나드-델타 평면형, 흡입구는 DSI가 아닌 사각 흡입구 + 경계층 분리판과 지지대
  MODELS.j10a = buildRealisticAirframe({
    noseZ: 9.6, tailZ: -8.8, bodyW: 1.24, topH: 0.74, botH: 0.64,
    canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.4, canopyW: 0.58, canopyH: 0.80,
    intake: 'chin', intakeZF: 3.6, intakeZR: -4.6, intakeW: 0.94,
    canard: { rx: 0.94, span: 3.30, zF: 5.0, tipZF: 2.8, tipZR: 1.8, zR: 2.8, y: 0.24 },
    wing: { rx: 1.20, span: 6.00, rLE: 1.4, tLE: -5.6, tTE: -7.2, rTE: -8.0 },
    tailType: 'single', tailH: 4.05, tailZF: -2.6, tailZR: -8.8, tailTipZF: -8.0, tailTipZR: -9.2,
    ventral: { x: 0.72, zF: -5.4, zR: -8.4, h: 1.05, cant: 0.36 },
    extraParts: [
      [[[-0.52, -0.60, 4.3], [0.52, -0.60, 4.3], [0.52, -0.70, 3.2], [-0.52, -0.70, 3.2]], 0.70, 'bodyDark'],
      [[[-0.32, -0.60, 3.9], [-0.27, -0.60, 3.9], [-0.27, -0.90, 3.6], [-0.32, -0.90, 3.6]], 0.60, 'bodyDark'],
      [[[0.27, -0.60, 3.9], [0.32, -0.60, 3.9], [0.32, -0.90, 3.6], [0.27, -0.90, 3.6]], 0.60, 'bodyDark'],
    ],
    flames: [0], nozzleR: 0.52,
  });
  MODELS.j10c = buildRealisticAirframe({
    noseZ: 9.8, tailZ: -8.8, bodyW: 1.24, topH: 0.74, botH: 0.64,
    canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.4, canopyW: 0.58, canopyH: 0.80,
    intake: 'chin', intakeZF: 3.6, intakeZR: -4.6, intakeW: 0.88,
    canard: { rx: 0.94, span: 3.30, zF: 5.0, tipZF: 2.8, tipZR: 1.8, zR: 2.8, y: 0.24 },
    wing: { rx: 1.20, span: 6.00, rLE: 1.4, tLE: -5.6, tTE: -7.2, rTE: -8.0 },
    tailType: 'single', tailH: 4.05, tailZF: -2.6, tailZR: -8.8, tailTipZF: -8.0, tailTipZR: -9.2,
    ventral: { x: 0.72, zF: -5.4, zR: -8.4, h: 1.05, cant: 0.36 },
    flames: [0], nozzleR: 0.52,
  });
  MODELS.q5e = buildRealisticAirframe({
    noseZ: 9.8, tailZ: -8.8, bodyW: 1.04, topH: 0.66, botH: 0.56,
    canopy: 'bubble', canopyZF: 6.0, canopyZR: 2.6, canopyW: 0.50, canopyH: 0.70,
    intake: 'sideRound', intakeX: 0.82, intakeW: 0.42, intakeZF: 4.2, intakeZR: -4.2,
    wing: { rx: 1.00, span: 5.28, rLE: 1.8, tLE: -4.2, tTE: -5.6, rTE: -4.4 },
    hstab: { rx: 0.94, span: 3.38, rLE: -6.2, tLE: -8.4, tTE: -9.2, rTE: -8.6 },
    tailType: 'single', tailH: 3.55, tailZF: -3.4, tailZR: -8.8, tailTipZF: -8.0, tailTipZR: -9.2,
    flames: [-0.50, 0.50], nozzleR: 0.36,
  });
  function mkJh7(pod) {
    return buildRealisticAirframe({
      noseZ: 11.8, tailZ: -10.8, bodyW: 1.54, topH: 0.84, botH: 0.66,
      canopy: 'tandem', canopyZF: 7.4, canopyZR: 2.4, canopyW: 0.64, canopyH: 0.78,
      intake: 'sideBox', intakeX: 1.02, intakeW: 0.68, intakeH: 0.58, intakeZF: 4.4, intakeZR: -7.2,
      wing: { rx: 1.48, ry: 0.50, span: 6.70, ty: 0.24, rLE: 2.4, tLE: -4.4, tTE: -6.2, rTE: -5.4 },
      hstab: { rx: 1.40, ry: -0.02, span: 4.58, ty: -0.42, rLE: -7.4, tLE: -10.2, tTE: -11.2, rTE: -10.4 },
      tailType: 'single', tailH: 4.25, tailZF: -4.2, tailZR: -10.8, tailTipZF: -9.9, tailTipZR: -11.4,
      extraParts: pod ? [[[-0.32, -0.68, 6.2], [0.32, -0.68, 6.2], [0.32, -0.92, 3.6], [-0.32, -0.92, 3.6]], 0.72, 'bodyDark'] : null,
      flames: [-0.86, 0.86], nozzleR: 0.44,
    });
  }
  MODELS.jh7a = mkJh7(false);
  MODELS.jh7a2 = mkJh7(true);

  // ===== 5. 5세대 스텔스 전투기 (F-22, F-35, Su-57, Su-75, J-20, J-35, KF-21, X-2) =====
  MODELS.f22 = buildRealisticAirframe({
    noseZ: 10.8, tailZ: -9.6, bodyW: 2.18, topH: 0.76, botH: 0.56,
    canopy: 'stealth', canopyZF: 6.4, canopyZR: 2.4, canopyW: 0.84, canopyH: 0.78, canopyTint: [216, 178, 76],
    intake: 'dsi', intakeX: 1.24, intakeW: 0.96, intakeH: 0.56, intakeZF: 4.2, intakeZR: -7.4,
    wing: { rx: 2.02, span: 7.35, rLE: 3.2, tLE: -3.0, tTE: -5.6, rTE: -6.2 },
    hstab: { rx: 2.02, span: 5.15, rLE: -6.4, tLE: -9.0, tTE: -10.2, rTE: -9.4 },
    tailType: 'canted', tailX: 1.48, tailCant: 1.98, tailH: 3.65, tailZF: -4.6, tailZR: -9.6, tailTipZF: -8.8, tailTipZR: -9.8,
    flames: [-0.94, 0.94], nozzleR: 0.52, nozzleStyle: 'tvc2d',
  });

  function mkF35(variant, accent) {
    const isC = variant === 'c';
    const isB = variant === 'b';
    const extra = [];
    // 턱밑 EOTS 다이아몬드 프리즘
    extra.push([[[-0.22, -0.52, 7.2], [0.22, -0.52, 7.2], [0, -0.84, 6.2]], 0.82, 'canopy']);
    return buildRealisticAirframe({
      noseZ: 9.4, tailZ: -8.9, bodyW: 1.84, topH: 0.78, botH: 0.62,
      canopy: 'stealth', canopyZF: 5.8, canopyZR: 2.0, canopyW: 0.78, canopyH: 0.76, canopyTint: [204, 168, 78],
      intake: 'dsi', intakeX: 1.12, intakeW: 0.76, intakeH: 0.56, intakeZF: 3.8, intakeZR: -6.2,
      wing: { rx: 1.76, span: isC ? 7.45 : 6.28, rLE: 2.2, tLE: -2.8, tTE: isC ? -5.1 : -4.8, rTE: -5.7 },
      hstab: { rx: 1.74, span: isC ? 4.55 : 4.35, rLE: -6.0, tLE: -8.5, tTE: -9.5, rTE: -8.8 },
      tailType: 'canted', tailX: 1.18, tailCant: 1.65, tailH: 3.25, tailZF: -4.6, tailZR: -8.9, tailTipZF: -8.3, tailTipZR: -9.3,
      extraParts: extra,
      noNozzle: isB,
      flames: [0], nozzleR: 0.62, accent: accent || null,
      rig: isB ? {
        vtol: {
          type: 'f35b',
          door: { w: 0.86, y: 0.80, zF: 2.0, zR: -1.6 },
          fanZ: 0.25,
          rollPost: { x: 4.10, y: -0.04, z: -1.9 },
          nozzle: { x: 0, y: 0, z: -8.9, r: 0.62 },
          maxDeg: 95,
        },
      } : null,
    });
  }
  MODELS.f35a = mkF35('a');
  MODELS.f35b = mkF35('b');
  MODELS.f35c = mkF35('c');
  MODELS.f35c_nuke = mkF35('c', [218, 178, 62]);
  MODELS.f35a_eur = mkF35('a');
  MODELS.f35b_eur = mkF35('b');
  MODELS.f35a_jp = mkF35('a', [204, 52, 58]);
  MODELS.f35b_jp = mkF35('b', [204, 52, 58]);

  MODELS.su57 = buildRealisticAirframe({
    noseZ: 11.6, tailZ: -10.2, bodyW: 2.46, topH: 0.68, botH: 0.52,
    canopy: 'stealth', canopyZF: 7.0, canopyZR: 2.8, canopyW: 0.84, canopyH: 0.72, canopyTint: [188, 166, 98],
    intake: 'underTwin', intakeX: 0.92, intakeW: 1.24, intakeZF: 4.4, intakeZR: -8.6,
    lex: { rx: 1.38, tx: 3.24, zF: 6.6, zM: 1.8, zR: 0.8 },
    wing: { rx: 2.36, span: 7.95, rLE: 2.4, tLE: -3.4, tTE: -5.8, rTE: -7.2 },
    hstab: { rx: 2.16, span: 5.25, rLE: -7.2, tLE: -9.8, tTE: -10.8, rTE: -10.0 },
    tailType: 'canted', tailX: 1.62, tailCant: 2.08, tailH: 2.75, tailZF: -5.6, tailZR: -9.8, tailTipZF: -9.2, tailTipZR: -10.2,
    flames: [-1.42, 1.42], nozzleR: 0.54,
  });
  MODELS.su75 = buildRealisticAirframe({
    noseZ: 10.6, tailZ: -9.2, bodyW: 1.68, topH: 0.72, botH: 0.62,
    canopy: 'stealth', canopyZF: 6.4, canopyZR: 2.6, canopyW: 0.70, canopyH: 0.72, canopyTint: [188, 164, 92],
    intake: 'chin', intakeZF: 4.6, intakeZR: -5.2, intakeW: 1.05,
    wing: { rx: 1.56, span: 6.70, rLE: 2.4, tLE: -4.8, tTE: -7.2, rTE: -7.8 },
    tailType: 'vtail', tailX: 1.15, tailCant: 2.38, tailH: 3.55, tailZF: -5.0, tailZR: -9.2, tailTipZF: -8.8, tailTipZR: -9.8,
    flames: [0], nozzleR: 0.58,
  });
  MODELS.j20 = buildRealisticAirframe({
    noseZ: 12.4, tailZ: -11.0, bodyW: 1.92, topH: 0.76, botH: 0.58,
    canopy: 'stealth', canopyZF: 7.8, canopyZR: 3.4, canopyW: 0.76, canopyH: 0.74, canopyTint: [204, 172, 82],
    intake: 'dsi', intakeX: 1.14, intakeW: 0.84, intakeH: 0.54, intakeZF: 4.8, intakeZR: -8.2,
    canard: { rx: 1.24, span: 4.02, zF: 6.0, tipZF: 3.5, tipZR: 2.4, zR: 3.6, y: 0.26, dih: 0.08 },
    lex: { rx: 1.68, tx: 2.45, zF: 2.4, zM: 0.6, zR: 0.0 },
    wing: { rx: 1.86, span: 7.28, rLE: 0.8, tLE: -5.8, tTE: -8.2, rTE: -8.6 },
    tailType: 'canted', tailX: 1.44, tailCant: 2.12, tailH: 2.95, tailZF: -6.2, tailZR: -10.8, tailTipZF: -10.0, tailTipZR: -11.1,
    ventral: { x: 1.28, zF: -7.2, zR: -10.4, h: 1.22, cant: 0.62 },
    flames: [-0.94, 0.94], nozzleR: 0.48,
  });
  MODELS.j35 = buildRealisticAirframe({
    noseZ: 10.6, tailZ: -9.6, bodyW: 1.98, topH: 0.74, botH: 0.58,
    canopy: 'stealth', canopyZF: 6.2, canopyZR: 2.4, canopyW: 0.78, canopyH: 0.74, canopyTint: [206, 174, 86],
    intake: 'dsi', intakeX: 1.18, intakeW: 0.82, intakeH: 0.54, intakeZF: 4.2, intakeZR: -7.4,
    wing: { rx: 1.86, span: 7.20, rLE: 2.8, tLE: -2.8, tTE: -5.2, rTE: -5.8 },
    hstab: { rx: 1.88, span: 4.88, rLE: -6.0, tLE: -8.8, tTE: -9.9, rTE: -9.2 },
    tailType: 'canted', tailX: 1.38, tailCant: 1.92, tailH: 3.35, tailZF: -4.8, tailZR: -9.4, tailTipZF: -8.8, tailTipZR: -9.8,
    extraParts: [[[-0.24, -0.52, 7.6], [0.24, -0.52, 7.6], [0, -0.84, 6.4]], 0.82, 'canopy'],
    flames: [-0.90, 0.90], nozzleR: 0.48,
  });

  function mkKf21(isEx) {
    return buildRealisticAirframe({
      noseZ: isEx ? 10.4 : 10.2, tailZ: isEx ? -9.4 : -9.2, bodyW: isEx ? 2.02 : 1.94, topH: 0.74, botH: 0.58,
      canopy: 'stealth', canopyZF: 6.0, canopyZR: 2.2, canopyW: 0.78, canopyH: 0.76, canopyTint: [194, 166, 86],
      intake: 'dsi', intakeX: 1.15, intakeW: 0.82, intakeH: 0.54, intakeZF: 4.0, intakeZR: -7.2,
      wing: { rx: 1.82, span: isEx ? 6.80 : 6.55, rLE: 2.9, tLE: -2.9, tTE: -5.3, rTE: -5.9 },
      hstab: { rx: 1.84, span: isEx ? 4.82 : 4.65, rLE: -6.0, tLE: -8.7, tTE: -9.8, rTE: -9.1 },
      tailType: 'canted', tailX: 1.36, tailCant: 1.82, tailH: 3.40, tailZF: -4.6, tailZR: -9.2, tailTipZF: -8.5, tailTipZR: -9.5,
      extraParts: isEx
        ? [[[-0.24, -0.54, 7.6], [0.24, -0.54, 7.6], [0, -0.88, 6.4]], 0.84, 'canopy']
        : [[[-0.62, -0.60, 2.2], [0.62, -0.60, 2.2], [0.62, -0.66, -4.8], [-0.62, -0.66, -4.8]], 0.64, 'bodyDark'],
      flames: [-0.86, 0.86], nozzleR: 0.46,
    });
  }
  MODELS.kf21 = mkKf21(false);
  MODELS.kf21_b2 = mkKf21(false);
  MODELS.kf21_b3 = mkKf21(true);

  MODELS.x2_jp = buildRealisticAirframe({
    noseZ: 9.4, tailZ: -8.4, bodyW: 1.66, topH: 0.66, botH: 0.52,
    canopy: 'stealth', canopyZF: 5.4, canopyZR: 2.0, canopyW: 0.68, canopyH: 0.72, canopyTint: [188, 160, 84],
    intake: 'dsi', intakeX: 1.00, intakeW: 0.68, intakeH: 0.48, intakeZF: 3.6, intakeZR: -6.2,
    wing: { rx: 1.54, span: 5.50, rLE: 2.4, tLE: -2.6, tTE: -4.8, rTE: -5.2 },
    hstab: { rx: 1.56, span: 3.98, rLE: -5.4, tLE: -7.8, tTE: -8.8, rTE: -8.2 },
    tailType: 'canted', tailX: 1.18, tailCant: 1.56, tailH: 3.15, tailZF: -4.2, tailZR: -8.2, tailTipZF: -7.6, tailTipZR: -8.6,
    flames: [-0.68, 0.68], nozzleR: 0.42, nozzleStyle: 'tvc2d', accent: [218, 46, 52],
  });

  // ===== 6. 6세대 차세대 스텔스기 10종 (F-47, F/A-XX, J-50, J-36, PAK DP, GCAP, FCAS, KF-XX, F-3) =====
  MODELS.f47 = buildRealisticAirframe({
    noseZ: 12.4, tailZ: -10.8, bodyW: 2.68, topH: 0.68, botH: 0.52,
    canopy: 'stealth', canopyZF: 7.4, canopyZR: 3.2, canopyW: 0.88, canopyH: 0.68, canopyTint: [224, 184, 78],
    intake: 'dsi', intakeX: 1.56, intakeW: 1.10, intakeH: 0.48, intakeZF: 5.0, intakeZR: -8.8,
    lex: { rx: 1.72, tx: 4.25, zF: 5.6, zM: 1.4, zR: 0.6 },
    wing: { rx: 2.50, span: 8.75, rLE: 1.8, tLE: -4.2, tTE: -7.8, rTE: -9.6 },
    tailType: 'tailless',
    flames: [-1.14, 1.14], nozzleR: 0.54, nozzleStyle: 'tvc2d',
  });
  MODELS.j50 = buildRealisticAirframe({
    noseZ: 12.2, tailZ: -10.6, bodyW: 2.55, topH: 0.66, botH: 0.50,
    canopy: 'stealth', canopyZF: 7.2, canopyZR: 3.0, canopyW: 0.84, canopyH: 0.68, canopyTint: [216, 178, 82],
    intake: 'dsi', intakeX: 1.48, intakeW: 1.05, intakeH: 0.48, intakeZF: 5.0, intakeZR: -8.6,
    wing: { rx: 2.30, span: 8.85, rLE: 2.8, tLE: -4.6, tTE: -7.6, rTE: -8.4, winglet: { out: 0.85, h: 0.92, sweep: -1.2 } },
    tailType: 'tailless',
    flames: [-1.08, 1.08], nozzleR: 0.52, nozzleStyle: 'tvc2d',
  });
  MODELS.j36 = buildRealisticAirframe({
    noseZ: 14.2, tailZ: -12.6, bodyW: 3.28, topH: 0.88, botH: 0.68,
    spine: { w: 0.72, h: 1.38, zF: 2.4, zR: -11.6 },
    canopy: 'sideBySide', canopyZF: 8.4, canopyZR: 3.6, canopyW: 1.48, canopyH: 0.72, canopyTint: [212, 176, 82],
    intake: 'dsi', intakeX: 1.98, intakeW: 1.24, intakeH: 0.60, intakeZF: 5.6, intakeZR: -10.4,
    lex: { rx: 2.20, tx: 5.45, zF: 6.4, zM: 0.8, zR: -0.4 },
    wing: { rx: 3.18, span: 10.55, rLE: 1.2, tLE: -6.2, tTE: -10.8, rTE: -11.8, thick: 0.22 },
    tailType: 'tailless',
    flames: [-1.45, 0, 1.45], nozzleR: 0.56, nozzleStyle: 'tvc2d',
  });
  MODELS.pakdp = buildRealisticAirframe({
    noseZ: 13.8, tailZ: -12.2, bodyW: 2.30, topH: 0.80, botH: 0.66,
    canopy: 'stealth', canopyZF: 8.8, canopyZR: 4.4, canopyW: 0.84, canopyH: 0.76, canopyTint: [204, 172, 86],
    intake: 'sideBox', intakeX: 1.36, intakeW: 1.02, intakeH: 0.66, intakeZF: 5.0, intakeZR: -10.0,
    wing: { rx: 2.15, ry: 0.24, span: 7.50, ty: 0.14, rLE: 3.6, tLE: -5.8, tTE: -8.2, rTE: -9.2 },
    hstab: { rx: 2.10, span: 5.20, rLE: -9.0, tLE: -11.6, tTE: -12.6, rTE: -12.0 },
    tailType: 'canted', tailX: 1.64, tailCant: 1.98, tailH: 3.85, tailZF: -6.2, tailZR: -11.8, tailTipZF: -11.0, tailTipZR: -12.2,
    flames: [-1.24, 1.24], nozzleR: 0.56, nozzleStyle: 'tvc2d',
  });
  MODELS.gcap = buildRealisticAirframe({
    noseZ: 11.8, tailZ: -10.4, bodyW: 2.24, topH: 0.74, botH: 0.58,
    canopy: 'stealth', canopyZF: 7.0, canopyZR: 2.8, canopyW: 0.84, canopyH: 0.74, canopyTint: [212, 176, 82],
    intake: 'dsi', intakeX: 1.32, intakeW: 0.94, intakeH: 0.54, intakeZF: 4.6, intakeZR: -8.2,
    wing: { rx: 2.12, span: 8.20, rLE: 2.8, tLE: -5.0, tTE: -8.2, rTE: -9.4 },
    tailType: 'vtail', tailX: 1.50, tailCant: 2.65, tailH: 3.55, tailZF: -5.4, tailZR: -10.0, tailTipZF: -9.4, tailTipZR: -10.5,
    flames: [-1.04, 1.04], nozzleR: 0.50, nozzleStyle: 'tvc2d',
  });
  MODELS.faxx = buildRealisticAirframe({
    noseZ: 11.4, tailZ: -10.2, bodyW: 2.28, topH: 0.72, botH: 0.56,
    canopy: 'stealth', canopyZF: 6.6, canopyZR: 2.6, canopyW: 0.84, canopyH: 0.72, canopyTint: [218, 180, 82],
    intake: 'dsi', intakeX: 1.36, intakeW: 0.94, intakeH: 0.52, intakeZF: 4.4, intakeZR: -8.0,
    canard: { rx: 1.48, span: 4.15, zF: 5.4, tipZF: 3.0, tipZR: 1.8, zR: 3.0, y: 0.24 },
    wing: { rx: 2.18, span: 8.60, rLE: 1.8, tLE: -4.4, tTE: -7.2, rTE: -8.8 },
    tailType: 'vtail', tailX: 1.54, tailCant: 2.35, tailH: 2.85, tailZF: -5.8, tailZR: -9.8, tailTipZF: -9.4, tailTipZR: -10.3,
    flames: [-1.04, 1.04], nozzleR: 0.50, nozzleStyle: 'tvc2d',
  });
  MODELS.fcas = buildRealisticAirframe({
    noseZ: 11.4, tailZ: -10.0, bodyW: 2.12, topH: 0.72, botH: 0.56,
    canopy: 'stealth', canopyZF: 6.8, canopyZR: 2.6, canopyW: 0.80, canopyH: 0.74, canopyTint: [204, 174, 88],
    intake: 'dsi', intakeX: 1.24, intakeW: 0.88, intakeH: 0.50, intakeZF: 4.4, intakeZR: -7.8,
    lex: { rx: 1.52, tx: 2.85, zF: 4.6, zM: 1.4, zR: 1.0 },
    wing: { rx: 2.02, span: 7.90, rLE: 2.0, tLE: -5.2, tTE: -8.0, rTE: -9.0 },
    tailType: 'vtail', tailX: 1.42, tailCant: 2.52, tailH: 3.25, tailZF: -5.2, tailZR: -9.6, tailTipZF: -9.2, tailTipZR: -10.2,
    flames: [-0.94, 0.94], nozzleR: 0.48, nozzleStyle: 'tvc2d',
  });
  MODELS.kfxx = buildRealisticAirframe({
    noseZ: 11.8, tailZ: -10.4, bodyW: 2.40, topH: 0.70, botH: 0.54,
    canopy: 'stealth', canopyZF: 7.0, canopyZR: 2.8, canopyW: 0.84, canopyH: 0.72, canopyTint: [218, 182, 82],
    intake: 'dsi', intakeX: 1.44, intakeW: 0.96, intakeH: 0.50, intakeZF: 4.8, intakeZR: -8.4,
    lex: { rx: 1.62, tx: 3.65, zF: 5.4, zM: 1.4, zR: 0.8 },
    wing: { rx: 2.30, span: 8.30, rLE: 2.0, tLE: -4.6, tTE: -7.8, rTE: -9.2 },
    tailType: 'tailless',
    flames: [-1.02, 1.02], nozzleR: 0.50, nozzleStyle: 'tvc2d',
  });
  MODELS.f3_jp = buildRealisticAirframe({
    noseZ: 12.2, tailZ: -10.8, bodyW: 2.36, topH: 0.74, botH: 0.58,
    canopy: 'stealth', canopyZF: 7.2, canopyZR: 3.0, canopyW: 0.86, canopyH: 0.74, canopyTint: [216, 180, 84],
    intake: 'dsi', intakeX: 1.40, intakeW: 0.96, intakeH: 0.54, intakeZF: 4.8, intakeZR: -8.6,
    lex: { rx: 1.60, tx: 3.60, zF: 5.4, zM: 1.6, zR: 1.0 },
    wing: { rx: 2.26, span: 8.60, rLE: 2.4, tLE: -4.8, tTE: -8.2, rTE: -9.4 },
    tailType: 'vtail', tailX: 1.52, tailCant: 2.62, tailH: 3.55, tailZF: -5.6, tailZR: -10.4, tailTipZF: -9.8, tailTipZR: -10.9,
    flames: [-1.10, 1.10], nozzleR: 0.52, nozzleStyle: 'tvc2d', accent: [208, 52, 58],
  });

  // ===== 7. 대형 전략폭격기 · 건쉽 · 전익기 · 여객기 =====
  MODELS.b1b = buildRealisticAirframe({
    noseZ: 18.2, tailZ: -15.8, bodyW: 1.92, topH: 1.15, botH: 0.92,
    canopy: 'bomber', canopyZF: 14.0, canopyZR: 9.6, canopyW: 1.24, canopyH: 0.68,
    intake: 'none',
    canard: { rx: 1.05, span: 2.45, zF: 14.6, tipZF: 13.4, tipZR: 12.6, zR: 13.0, y: -0.10 },
    wing: { rx: 1.85, ry: 0.25, span: 4.35, ty: 0.22, rLE: 3.2, tLE: -0.2, tTE: -5.0, rTE: -6.0, thick: 0.26, accent: false },
    hstab: { rx: 0.42, ry: 3.25, span: 6.65, ty: 3.15, rLE: -12.6, tLE: -16.2, tTE: -17.6, rTE: -15.8 },
    tailType: 'single', tailH: 6.65, tailZF: -8.8, tailZR: -15.8, tailTipZF: -15.2, tailTipZR: -17.0,
    extraParts: _sym([
      // 주익 하부 쌍동 4발 엔진 나셀
      [[[1.70, -0.35, -1.8], [3.25, -0.35, -1.8], [3.20, -0.35, -9.8], [1.70, -0.35, -9.8]], 0.78, 'bodyDark'],
      [[[3.25, -0.35, -1.8], [3.25, -1.10, -1.8], [3.20, -1.05, -9.8], [3.20, -0.35, -9.8]], 0.68, 'bodyDark'],
      [[[1.75, -0.40, -1.78], [3.20, -0.40, -1.78], [3.20, -1.06, -1.78], [1.75, -1.06, -1.78]], 0.40, 'intake'],
    ]),
    flames: [[-2.85, -0.72, -9.8], [-1.95, -0.72, -9.8], [1.95, -0.72, -9.8], [2.85, -0.72, -9.8]], flameY: -0.72, nozzleR: 0.44,
    rig: {
      gearType: 'heavy',
      swingWing: { pivot: [4.05, 0.22, -1.4], minDeg: 15, maxDeg: 67.5, defaultDeg: 32, spanLen: 10.6, rootLead: 1.5, rootTrail: 2.4, chordTip: 1.65, tipDy: -0.14, thick: 0.22, accentTip: true },
    },
  });

  // Tu-160M2 Blackjack ("백조 / White Swan": B-1B 대비 대형 블렌디드 글러브, 장신 기수, 주익 하부 2+2 대형 NK-32-02 나셀, 십자형 중위 수평미익, 가변후퇴익 20~65°)
  MODELS.tu160m2 = buildRealisticAirframe({
    noseZ: 21.4, tailZ: -17.8, bodyW: 2.25, topH: 1.28, botH: 1.02,
    canopy: 'bomber', canopyZF: 16.4, canopyZR: 11.4, canopyW: 1.38, canopyH: 0.72,
    intake: 'none',
    lex: { rx: 1.45, tx: 4.95, zF: 8.6, zM: 2.2, zR: -4.2 },
    wing: { rx: 2.15, ry: 0.28, span: 5.10, ty: 0.24, rLE: 3.8, tLE: 0.0, tTE: -5.6, rTE: -6.8, thick: 0.30, accent: false },
    hstab: { rx: 0.48, ry: 4.15, span: 7.40, ty: 4.05, rLE: -14.2, tLE: -18.2, tTE: -19.8, rTE: -17.6 },
    tailType: 'single', tailH: 7.80, tailZF: -9.8, tailZR: -17.8, tailTipZF: -16.8, tailTipZR: -19.2,
    extraParts: _sym([
      // 주익 글러브 하부 2+2 대형 NK-32-02 각진 쌍발 나셀
      [[[1.85, -0.38, -2.0], [3.85, -0.38, -2.0], [3.78, -0.38, -11.2], [1.85, -0.38, -11.2]], 0.80, 'bodyDark'],
      [[[3.85, -0.38, -2.0], [3.85, -1.26, -2.0], [3.78, -1.20, -11.2], [3.78, -0.38, -11.2]], 0.70, 'bodyDark'],
      [[[1.90, -0.44, -1.98], [3.80, -0.44, -1.98], [3.80, -1.22, -1.98], [1.90, -1.22, -1.98]], 0.38, 'intake'],
    ]),
    flames: [[-3.35, -0.82, -11.2], [-2.20, -0.82, -11.2], [2.20, -0.82, -11.2], [3.35, -0.82, -11.2]], flameY: -0.82, nozzleR: 0.50,
    accent: [204, 48, 44],
    rig: {
      gearType: 'heavy',
      swingWing: { pivot: [4.80, 0.24, -1.6], minDeg: 20, maxDeg: 65, defaultDeg: 35, spanLen: 12.6, rootLead: 1.7, rootTrail: 2.7, chordTip: 1.85, tipDy: -0.16, thick: 0.25, accentTip: false },
    },
  });

  MODELS.h6k = buildRealisticAirframe({
    noseZ: 16.8, tailZ: -15.4, bodyW: 1.66, topH: 1.32, botH: 1.06,
    canopy: 'bomber', canopyZF: 14.2, canopyZR: 10.0, canopyW: 1.24, canopyH: 0.66,
    intake: 'none',
    wing: { rx: 2.95, ry: 0.30, span: 15.8, ty: 0.10, rLE: 3.6, tLE: -5.6, tTE: -8.4, rTE: -4.4, thick: 0.26 },
    hstab: { rx: 1.16, ry: 0.82, span: 6.85, ty: 0.76, rLE: -11.4, tLE: -14.8, tTE: -16.4, rTE: -15.2 },
    tailType: 'single', tailH: 6.20, tailZF: -8.8, tailZR: -15.4, tailTipZF: -14.6, tailTipZR: -16.6,
    extraParts: _sym([
      [[[1.56, 0.85, 5.2], [3.22, 0.75, 4.8], [3.12, 0.72, -5.8], [1.56, 0.80, -6.2]], 0.84, 'body'],
      [[[3.22, 0.75, 4.8], [3.22, -0.30, 4.8], [3.12, -0.25, -5.8], [3.12, 0.72, -5.8]], 0.70, 'bodyDark'],
      [[[1.64, 0.78, 5.18], [3.16, 0.68, 4.82], [3.16, -0.26, 4.82], [1.64, -0.26, 5.18]], 0.40, 'intake'],
    ]),
    flames: [[-2.35, 0.22, -6.0], [2.35, 0.22, -6.0]], flameY: 0.22, nozzleR: 0.64,
  });

  MODELS.ac130 = buildRealisticAirframe({
    noseZ: 12.4, tailZ: -12.6, bodyW: 2.08, topH: 1.82, botH: 1.38,
    canopy: 'bomber', canopyZF: 10.2, canopyZR: 7.2, canopyW: 1.56, canopyH: 0.66,
    intake: 'none',
    wing: { rx: 1.88, ry: 1.44, span: 11.9, ty: 1.22, rLE: 4.2, tLE: 2.4, tTE: -1.0, rTE: -1.6, thick: 0.28 },
    hstab: { rx: 1.05, ry: 1.24, span: 5.85, ty: 1.24, rLE: -9.6, tLE: -11.0, tTE: -12.6, rTE: -12.6 },
    tailType: 'single', tailH: 5.95, tailZF: -7.2, tailZR: -12.6, tailTipZF: -11.4, tailTipZR: -13.0,
    extraParts: [
      // 좌측면 105mm/30mm 화포 포신 페어링
      [[[-2.08, -0.25, 2.4], [-3.25, -0.45, 2.0], [-3.25, -0.45, -3.4], [-2.05, -0.25, -3.8]], 0.54, 'nozzle'],
      ..._sym([
        // 4발 터보프롭 엔진 나셀 2쌍
        [[[2.45, 1.15, 5.2], [3.35, 1.15, 5.2], [3.35, 1.15, 1.2], [2.45, 1.15, 1.2]], 0.84, 'bodyDark'],
        [[[2.45, 1.15, 5.2], [2.45, 0.45, 5.2], [3.35, 0.45, 5.2], [3.35, 1.15, 5.2]], 0.44, 'nozzle'],
        [[[5.05, 1.10, 4.8], [5.95, 1.10, 4.8], [5.95, 1.10, 1.0], [5.05, 1.10, 1.0]], 0.84, 'bodyDark'],
        [[[5.05, 1.10, 4.8], [5.05, 0.40, 4.8], [5.95, 0.40, 4.8], [5.95, 1.10, 4.8]], 0.44, 'nozzle'],
      ]),
    ],
    noNozzle: true,
    flames: [],
    props: [[-5.5, 0.75, 4.92], [-2.9, 0.80, 5.32], [2.9, 0.80, 5.32], [5.5, 0.75, 4.92]],
    propR: 1.55,
  });

  // 스텔스 전익 전략폭격기 (PAK DA, H-20)
  function mkFlyingWing(span, noseZ, tailZ, accent) {
    return buildRealisticAirframe({
      noseZ, tailZ, bodyW: 5.4, topH: 1.48, botH: 1.02, radomeIdx: 1,
      stations: [
        [noseZ, 0.0, 0.25, 0.25, 0.25, 0.0],
        [noseZ * 0.56, 3.6, 1.34, -0.92, 0.28, 2.2],
        [0.4, 5.5, 1.48, -1.02, 0.30, 3.2],
        [tailZ * 0.86, 4.3, 1.06, -0.78, 0.22, 2.4],
        [tailZ, 0.2, 0.68, -0.46, 0.14, 0.1],
      ],
      canopy: 'bomber', canopyZF: noseZ * 0.72, canopyZR: noseZ * 0.36, canopyW: 2.25, canopyH: 0.68, canopyTint: [198, 170, 86],
      intake: 'dorsal', intakeX: 1.85, intakeW: 2.8, intakeZF: 2.4, intakeZR: -9.8,
      wing: { rx: 4.8, ry: 0.36, span: span, ty: 0.12, rLE: 3.6, tLE: -7.6, tTE: -11.4, rTE: -10.4, thick: 0.36 },
      tailType: 'tailless',
      flames: [-4.2, -2.0, 2.0, 4.2], flameY: 0.55, nozzleR: 0.54, nozzleStyle: 'tvc2d', accent: accent || null,
    });
  }
  MODELS.pakda = mkFlyingWing(19.8, 13.8, -11.8);
  MODELS.h20 = mkFlyingWing(19.4, 13.6, -11.6);

  // ESF BM-335 Lindwurm (초대형 6발 주익 하부 나셀 전략폭격기 — 좌익 3발 + 우익 3발!)
  MODELS.bm335 = buildRealisticAirframe({
    noseZ: 19.8, tailZ: -17.5, bodyW: 4.8, topH: 2.05, botH: 1.42,
    spine: { w: 1.15, h: 2.52, zF: 8.8, zR: -12.0 },
    canopy: 'bomber', canopyZF: 14.2, canopyZR: 8.8, canopyW: 2.32, canopyH: 0.74, canopyTint: [196, 168, 86],
    intake: 'none',
    lex: { rx: 3.0, tx: 7.8, y: 0.62, zF: 12.2, zM: 4.6, zR: 2.8 },
    wing: {
      rx: 4.5, ry: 0.45, span: 14.6, ty: 0.25, rLE: 5.2, tLE: -3.2, tTE: -12.6, rTE: -13.2, thick: 0.42, accent: false,
      outer: { rx: 14.2, ry: 0.25, rLE: -3.0, rTE: -12.4, span: 22.4, ty: 0.55, tLE: -10.8, tTE: -14.6 },
      winglet: { out: 1.2, h: 2.6, sweep: -2.2 },
    },
    tailType: 'canted', tailX: 3.6, tailCant: 3.1, tailH: 5.8, tailZF: -8.4, tailZR: -16.2, tailTipZF: -15.4, tailTipZR: -17.4,
    extraParts: _sym([
      // 주익 하부 3연장 터보팬 나셀 (내측 x=6.4 / 중측 x=9.8 / 외측 x=13.2 — 좌우 총 6발!)
      [[[5.6, 0.20, 3.6], [7.2, 0.20, 3.6], [7.1, 0.20, -4.4], [5.7, 0.20, -4.4]], 0.84, 'body'],
      [[[7.2, 0.20, 3.6], [7.2, -1.05, 3.6], [7.1, -1.00, -4.4], [7.1, 0.20, -4.4]], 0.70, 'bodyDark'],
      [[[5.7, 0.12, 3.62], [7.1, 0.12, 3.62], [7.1, -0.98, 3.62], [5.7, -0.98, 3.62]], 0.36, 'intake'],
      [[[9.0, 0.10, 1.4], [10.6, 0.10, 1.4], [10.5, 0.10, -6.2], [9.1, 0.10, -6.2]], 0.84, 'body'],
      [[[10.6, 0.10, 1.4], [10.6, -1.12, 1.4], [10.5, -1.08, -6.2], [10.5, 0.10, -6.2]], 0.70, 'bodyDark'],
      [[[9.1, 0.02, 1.42], [10.5, 0.02, 1.42], [10.5, -1.05, 1.42], [9.1, -1.05, 1.42]], 0.36, 'intake'],
      [[[12.4, 0.00, -0.8], [13.9, 0.00, -0.8], [13.8, 0.00, -8.2], [12.5, 0.00, -8.2]], 0.84, 'body'],
      [[[13.9, 0.00, -0.8], [13.9, -1.18, -0.8], [13.8, -1.14, -8.2], [13.8, 0.00, -8.2]], 0.70, 'bodyDark'],
      [[[12.5, -0.08, -0.78], [13.8, -0.08, -0.78], [13.8, -1.12, -0.78], [12.5, -1.12, -0.78]], 0.36, 'intake'],
    ]),
    flames: [
      [-13.15, -0.58, -8.2], [-9.80, -0.50, -6.2], [-6.40, -0.42, -4.4],
      [  6.40, -0.42, -4.4], [  9.80, -0.50, -6.2], [ 13.15, -0.58, -8.2],
    ],
    flameY: -0.50, nozzleR: 0.56,
  });

  // ===== 8. 가상기·슈퍼기체 & 배틀패스 티어 30 최종 보상 XFA-27 Scarface =====
  // 배틀패스 티어 30 전용 기체: XFA-27 Scarface (초고속 스텔스 가변익 + 전방 카나드 + 외향 경사 쌍수직미익 + 스카페이스 크림슨 악센트!)
  MODELS.xfa27 = buildRealisticAirframe({
    noseZ: 12.4, tailZ: -10.6, bodyW: 2.04, topH: 0.74, botH: 0.58,
    canopy: 'stealth', canopyZF: 7.8, canopyZR: 3.0, canopyW: 0.78, canopyH: 0.74, canopyTint: [232, 174, 72],
    intake: 'dsi', intakeX: 1.20, intakeW: 0.88, intakeH: 0.54, intakeZF: 4.8, intakeZR: -8.2,
    canard: { rx: 1.24, span: 4.28, zF: 6.4, tipZF: 3.8, tipZR: 2.6, zR: 3.8, y: 0.28, dih: 0.10, accent: true },
    wing: { rx: 1.94, ry: 0.14, span: 4.15, ty: 0.12, rLE: 2.2, tLE: -0.8, tTE: -5.0, rTE: -6.4, accent: false },
    hstab: { rx: 1.88, span: 4.95, rLE: -6.8, tLE: -9.6, tTE: -10.7, rTE: -10.0 },
    tailType: 'canted', tailX: 1.46, tailCant: 2.25, tailH: 3.55, tailZF: -5.4, tailZR: -10.4, tailTipZF: -9.5, tailTipZR: -10.8,
    ventral: { x: 1.24, zF: -6.8, zR: -10.0, h: 0.92, cant: 0.56 },
    flames: [-1.02, 1.02], nozzleR: 0.50, nozzleStyle: 'tvc2d', accent: [228, 44, 56],
    rig: {
      swingWing: { pivot: [3.95, 0.12, -1.8], minDeg: 20, maxDeg: 66, defaultDeg: 32, spanLen: 5.45, rootLead: 1.15, rootTrail: 1.95, chordTip: 1.35, tipDy: -0.05, thick: 0.13, accentTip: true },
    },
  });

  // S3 T30 XFA-27 Rail: XFA-27 Scarface와 동일 기체(동일 제원·동일 기골) — 모델 공유
  MODELS.xfa27rail = JSON.parse(JSON.stringify(MODELS.xfa27));   // 별칭 금지: 같은 형상의 별개 객체
  // X-40 Nightmare (전장 26.887m · 전폭 22.171m · 무미익 기수분리형 결합익 · 중간 접합부 수직핀 · 대형 쌍발 나셀)
  MODELS.x40 = buildRealisticAirframe({
    noseZ: 14.2, tailZ: -11.2, bodyW: 2.20, topH: 0.78, botH: 0.56,
    stations: [
      [14.2, 0.0,  0.04,  0.04, 0.04, 0.0],
      [10.2, 1.08, 0.42, -0.34, 0.06, 0.54],
      [6.4,  2.05, 0.72, -0.50, 0.08, 1.02],
      [2.6,  2.30, 0.78, -0.56, 0.06, 1.12],
      [-0.8, 1.80, 0.52, -0.50, 0.04, 0.96],
      [-6.6, 2.25, 0.48, -0.52, 0.04, 1.24],
      [-11.2, 1.90, 0.40, -0.42, 0.02, 1.02],
    ],
    canopy: 'stealth', canopyZF: 9.2, canopyZR: 4.4, canopyW: 0.72, canopyH: 0.68, canopyTint: [218, 158, 48],
    intake: 'none',
    // 후방 대형 후퇴 주익 (엔진 나셀 외측 x=3.05에서 시작해 전폭 22.2m까지 후퇴)
    wing: { rx: 3.05, ry: 0.14, span: 11.10, ty: 0.24, rLE: -2.2, tLE: -9.6, tTE: -12.1, rTE: -6.4, thick: 0.22 },
    tailType: 'tailless',
    extraParts: [
      // 전방 분리형 기수 코어 후미 도살 스파인 (후방 추진부 중앙 오목부 결합부)
      [[[-0.68, 0.76, 4.4], [0.68, 0.76, 4.4], [0.46, 0.88, 1.6], [-0.46, 0.88, 1.6]], 0.96, 'body'],
      [[[-0.46, 0.88, 1.6], [0.46, 0.88, 1.6], [0.0, 0.54, -2.0]], 0.90, 'body'],
      // 동체 하부 고정 EMLB 3점사 레일건 페어링
      [[[-0.34, -0.46, 10.8], [0.34, -0.46, 10.8], [0.44, -0.72, 1.0], [-0.44, -0.72, 1.0]], 0.64, 'bodyDark'],
      ..._sym([
        // 1) 전방 분리형 코어 주익 (후퇴 결합익 상/하면 — 후방 주익과 만나며 내측에 개방형 다각형 공간 형성)
        [[[1.55, 0.22, 6.4], [5.15, 0.20, -1.0], [5.05, 0.18, -3.1], [1.65, 0.18, 2.5]], 0.98, 'body'],
        [[[1.65, 0.04, 2.5], [5.05, 0.06, -3.1], [5.15, 0.08, -1.0], [1.55, 0.06, 6.4]], 0.64, 'bodyDark'],
        // 전방익 전연 짙은 스텔스 패널 포인트
        [[[1.55, 0.24, 6.4], [5.15, 0.22, -1.0], [4.65, 0.22, -1.3], [1.60, 0.24, 5.2]], 0.82, 'bodyDark'],
        // 2) 전·후방익 중간 접합부 상단 수직 안정판 (사진 1·2의 특징적인 중간 핀)
        [[[5.05, 0.20, -0.4], [4.95, 1.72, -2.5], [4.95, 1.62, -3.4], [5.08, 0.18, -3.2]], 0.88, 'body'],
        [[[4.92, 0.20, -3.2], [4.84, 1.62, -3.4], [4.84, 1.72, -2.5], [4.94, 0.20, -0.4]], 0.76, 'bodyDark'],
        // 3) 전방 코어 후방 보조 흡입구 슬릿
        [[[1.15, 0.56, 2.2], [1.72, 0.36, 1.6], [1.68, 0.14, 1.4], [1.12, 0.34, 2.0]], 0.42, 'intake'],
        // 4) 후방 대형 쌍발 엔진 나셀 (상부 볼록한 스텔스 험프 + 전방 흡입구)
        [[[1.18, 0.56, 0.2], [2.98, 0.54, -0.2], [2.88, 1.26, -3.6], [1.26, 1.26, -3.6]], 0.94, 'body'],
        [[[1.26, 1.26, -3.6], [2.88, 1.26, -3.6], [2.78, 1.04, -9.8], [1.34, 1.04, -9.8]], 0.98, 'body'],
        [[[2.98, 0.54, -0.2], [3.20, 0.14, -2.2], [3.10, 0.14, -10.2], [2.78, 1.04, -9.8], [2.88, 1.26, -3.6]], 0.82, 'body'],
        [[[1.18, 0.56, 0.2], [1.26, 1.26, -3.6], [1.34, 1.04, -9.8], [1.05, 0.42, -10.2], [1.02, 0.38, -1.2]], 0.76, 'bodyDark'],
        // 나셀 전방 어두운 흡입구 개구부
        [[[1.48, 0.92, -0.4], [2.58, 0.88, -0.8], [2.48, 0.54, -0.6], [1.54, 0.56, -0.2]], 0.36, 'intake'],
        // 5) 후미 암회색 톱니형(Chevron) 저피탐 노즐 쉬라우드 & 양측 테일 붐 페어링
        [[[1.36, 1.02, -9.8], [2.76, 1.02, -9.8], [2.62, 0.72, -11.8], [1.50, 0.72, -11.8]], 0.50, 'nozzle'],
        [[[1.50, -0.34, -11.8], [2.62, -0.34, -11.8], [2.76, -0.44, -9.8], [1.36, -0.44, -9.8]], 0.44, 'nozzle'],
        [[[2.76, 0.64, -9.6], [3.22, 0.24, -10.4], [2.98, 0.18, -12.6], [2.62, 0.44, -11.8]], 0.84, 'body'],
        [[[1.36, 0.64, -9.6], [1.50, 0.44, -11.8], [1.18, 0.18, -12.5], [1.04, 0.34, -10.2]], 0.80, 'bodyDark'],
        // 6) 후방 주익 하부 외측 무장 포드/파일런 2기 (사진 1·4 디테일)
        [[[6.55, 0.08, -5.2], [6.95, 0.08, -5.2], [6.88, -0.58, -7.8], [6.62, -0.58, -7.8]], 0.46, 'bodyDark'],
        [[[8.45, 0.10, -7.2], [8.85, 0.10, -7.2], [8.78, -0.52, -9.6], [8.52, -0.52, -9.6]], 0.46, 'bodyDark'],
      ]),
    ],
    flames: [[-2.06, 0.20, -11.7], [2.06, 0.20, -11.7]], nozzleR: 0.60, nozzleStyle: 'tvc2d', accent: [178, 174, 162],
  });

  MODELS.cfa44 = buildRealisticAirframe({
    noseZ: 12.2, tailZ: -10.8, bodyW: 2.12, topH: 0.84, botH: 0.66,
    spine: { w: 1.12, h: 1.24, zF: 1.0, zR: -5.8 },
    canopy: 'stealth', canopyZF: 7.4, canopyZR: 3.0, canopyW: 0.78, canopyH: 0.74, canopyTint: [216, 168, 72],
    intake: 'dsi', intakeX: 1.26, intakeW: 0.88, intakeH: 0.56, intakeZF: 4.6, intakeZR: -8.2,
    canard: { rx: 1.32, span: 4.18, zF: 5.8, tipZF: 3.1, tipZR: 2.0, zR: 3.2, y: 0.30, dih: 0.08 },
    wing: { rx: 2.02, span: 8.58, rLE: 1.6, tLE: -5.0, tTE: -7.2, rTE: -7.4 },
    hstab: { rx: 2.00, span: 4.98, rLE: -7.2, tLE: -9.8, tTE: -10.8, rTE: -10.2 },
    tailType: 'canted', tailX: 1.54, tailCant: 2.40, tailH: 3.65, tailZF: -5.6, tailZR: -10.4, tailTipZF: -9.6, tailTipZR: -10.7,
    flames: [-1.14, 1.14], nozzleR: 0.52, nozzleStyle: 'tvc2d', accent: [208, 52, 62],
  });

  MODELS.pwmk1 = buildRealisticAirframe({
    noseZ: 13.0, tailZ: -11.4, bodyW: 2.42, topH: 0.90, botH: 0.70,
    canopy: 'stealth', canopyZF: 7.8, canopyZR: 3.2, canopyW: 0.86, canopyH: 0.76, canopyTint: [236, 110, 56],
    intake: 'dsi', intakeX: 1.48, intakeW: 0.98, intakeH: 0.60, intakeZF: 5.2, intakeZR: -9.0,
    canard: { rx: 1.48, span: 4.88, zF: 6.6, tipZF: 3.6, tipZR: 2.2, zR: 3.6, y: 0.34, dih: 0.10, accent: true },
    wing: { rx: 2.32, span: 9.45, rLE: 2.2, tLE: -4.4, tTE: -7.2, rTE: -7.8, winglet: { out: 0.55, h: 1.32, sweep: -1.4 } },
    hstab: { rx: 2.18, span: 5.48, rLE: -7.6, tLE: -10.2, tTE: -11.4, rTE: -10.8 },
    tailType: 'canted', tailX: 1.75, tailCant: 2.68, tailH: 3.85, tailZF: -5.8, tailZR: -10.8, tailTipZF: -10.0, tailTipZR: -11.2,
    extraParts: [[[-0.38, -0.52, 11.4], [0.38, -0.52, 11.4], [0.54, -0.78, -2.5], [-0.54, -0.78, -2.5]], 0.66, 'bodyDark'],
    flames: [-1.42, 0, 1.42], nozzleR: 0.52, nozzleStyle: 'tvc2d', accent: [232, 54, 42],
  });

  MODELS.adfx02 = buildRealisticAirframe({
    noseZ: 12.8, tailZ: -11.0, bodyW: 2.08, topH: 0.80, botH: 0.64,
    canopy: 'tandem', canopyZF: 7.8, canopyZR: 3.0, canopyW: 0.78, canopyH: 0.74, canopyTint: [82, 152, 212],
    intake: 'underTwin', intakeX: 0.80, intakeW: 1.06, intakeZF: 4.8, intakeZR: -8.6,
    canard: { rx: 1.34, span: 4.58, zF: 6.2, tipZF: 3.4, tipZR: 2.2, zR: 3.5, y: 0.32, dih: 0.08 },
    wing: { rx: 2.00, ry: 0.16, span: 8.85, ty: 0.24, rLE: -1.4, tLE: 2.4, tTE: -0.2, rTE: -6.8 },
    hstab: { rx: 1.92, span: 5.28, rLE: -7.2, tLE: -10.0, tTE: -11.1, rTE: -10.6 },
    tailType: 'canted', tailX: 1.50, tailCant: 2.34, tailH: 3.85, tailZF: -5.6, tailZR: -10.6, tailTipZF: -9.8, tailTipZR: -11.0,
    extraParts: [
      // 상부 TLS 레이저 포드 + 하부 MPBM 베이
      [[[-0.50, 0.90, 1.8], [0.50, 0.90, 1.8], [0.64, 1.72, -1.8], [-0.64, 1.72, -1.8]], 0.92, 'accent'],
      [[[-0.64, 1.72, -1.8], [0.64, 1.72, -1.8], [0.56, 1.54, -6.8], [-0.56, 1.54, -6.8]], 0.82, 'bodyDark'],
      [[[-0.52, -0.62, 3.0], [0.52, -0.62, 3.0], [0.60, -0.88, -4.8], [-0.60, -0.88, -4.8]], 0.62, 'bodyDark'],
    ],
    flames: [-1.18, 1.18], nozzleR: 0.52, accent: [218, 38, 46],
  });

  // X-02S Strike Wyvern: 가변 전진익. 전개(t=1)와 수납(t=0) 사이를 매개변수로 보간한 형상을 9단계
  // (x02s = 전개, x02s_m1~m7, x02s_folded = 수납)로 로드 시점에 미리 만든다.
  //  - 런타임 생성 모델은 initAircraftRigs() 이후라 rig 기본값(modelKey·에어브레이크)을 받지 못한다.
  //  - 단계마다 별개 객체를 만든다 (별칭 금지: initAircraftRigs가 modelKey를 마지막 키로 덮어쓴다).
  function mkX02sMorph(t) {
    const L = (fold, ext) => (t >= 1 ? ext : (t <= 0 ? fold : fold + (ext - fold) * t));
    const s = Math.max(0, Math.min(1, (t - 0.15) / 0.85));   // 외익 패널 전개 비율 (t <= 0.15에서는 완전 수납)
    const wing = { rx: 1.80, ry: 0.12, span: L(5.45, 4.65), ty: L(0.08, 0.10), rLE: 1.4, tLE: L(-4.8, -2.4), tTE: L(-8.4, -5.6), rTE: L(-7.2, -6.2) };
    wing.accent = false;   // 전 단계 동일 (단계 사이에서 강조 파트가 갑자기 생기거나 사라지지 않도록)
    if (s > 0.08) {
      wing.outer = { rx: 4.55, ry: 0.12, rLE: -2.2, rTE: -5.4, span: 4.55 + (9.45 - 4.55) * s, ty: 0.12 + (0.26 - 0.12) * s, tLE: -2.2 + 4.0 * s, tTE: -5.4 + 5.0 * s };
    }
    return buildRealisticAirframe({
      noseZ: 12.6, tailZ: -10.8, bodyW: 1.86, topH: 0.72, botH: 0.58,
      canopy: 'tandem', canopyZF: 7.8, canopyZR: 2.6, canopyW: 0.74, canopyH: 0.74, canopyTint: [206, 174, 86],
      intake: 'dsi', intakeX: 1.10, intakeW: 0.78, intakeH: 0.50, intakeZF: 4.6, intakeZR: -8.2,
      canard: { rx: 1.20, span: L(3.65, 3.98), zF: 6.4, tipZF: L(4.0, 3.8), tipZR: L(2.9, 2.6), zR: 3.8, y: 0.24, dih: L(0.06, 0.08) },
      wing,
      hstab: { rx: 1.66, span: L(4.95, 5.18), rLE: -6.8, tLE: -9.8, tTE: -10.9, rTE: -10.2 },
      tailType: 'vtail', tailX: 1.36, tailCant: L(3.78, 2.98), tailH: L(1.55, 3.15), tailZF: -5.6, tailZR: -10.4, tailTipZF: -9.8, tailTipZR: -10.9,
      extraParts: [[[-0.34, -0.54, 7.8], [0.34, -0.54, 7.8], [0.42, -0.78, -5.6], [-0.42, -0.78, -5.6]], 0.64, 'bodyDark'],
      flames: [-0.92, 0.92], nozzleR: 0.48, nozzleStyle: 'tvc2d', accent: [204, 108, 42],
    });
  }
  MODELS.x02s = mkX02sMorph(1);
  MODELS.x02s_folded = mkX02sMorph(0);
  for (let i = 1; i <= 7; i++) MODELS['x02s_m' + i] = mkX02sMorph(i / 8);
  // ADF-11F Raven & 분리 코어 adf11_core
  MODELS.adf11f = buildRealisticAirframe({
    noseZ: 13.6, tailZ: -11.4, bodyW: 1.45, topH: 0.64, botH: 0.50,
    canopy: 'coffin', canopyZF: 10.6, canopyZR: 4.4, canopyW: 0.56, canopyH: 0.52,
    intake: 'dsi', intakeX: 1.08, intakeW: 1.02, intakeH: 0.44, intakeZF: 4.8, intakeZR: -10.6,
    canard: { rx: 0.86, span: 3.58, zF: 8.0, tipZF: 5.2, tipZR: 4.0, zR: 5.6, y: 0.22 },
    wing: { rx: 1.50, ry: 0.14, span: 8.85, ty: 0.04, rLE: 2.6, tLE: -3.6, tTE: -6.2, rTE: -7.2, winglet: { out: 0.65, h: 0.62, sweep: -1.6 } },
    hstab: { rx: 1.26, span: 4.28, rLE: -7.4, tLE: -10.2, tTE: -11.2, rTE: -10.8 },
    tailType: 'canted', tailX: 1.48, tailCant: 1.40, tailH: 2.35, tailZF: -6.0, tailZR: -11.0, tailTipZF: -10.2, tailTipZR: -11.1,
    extraParts: [
      [[[-0.22, -0.28, 9.4], [0.22, -0.28, 9.4], [0.28, -0.56, 1.2], [-0.28, -0.56, 1.2]], 0.40, 'nozzle'],
      ..._sym([
        [[[2.45, -0.14, 0.8], [4.10, -0.26, -2.6], [3.80, -0.28, -5.0], [2.25, -0.16, -4.4]], 0.76, 'bodyDark'],
      ]),
    ],
    flames: [-1.60, 1.60], nozzleR: 0.50, nozzleStyle: 'tvc2d', accent: [212, 42, 48],
  });
  MODELS.adf11_core = buildRealisticAirframe({
    noseZ: 7.6, tailZ: -6.2, bodyW: 0.82, topH: 0.48, botH: 0.38,
    canopy: 'coffin', canopyZF: 5.4, canopyZR: 0.8, canopyW: 0.42, canopyH: 0.46,
    intake: 'none',
    canard: { rx: 0.54, span: 1.98, zF: 3.6, tipZF: 1.8, tipZR: 1.0, zR: 2.2, y: 0.18 },
    wing: { rx: 0.72, span: 3.68, rLE: 0.8, tLE: -3.2, tTE: -4.8, rTE: -4.6 },
    tailType: 'canted', tailX: 0.62, tailCant: 1.02, tailH: 1.45, tailZF: -2.8, tailZR: -5.8, tailTipZF: -5.2, tailTipZR: -5.9,
    flames: [0], nozzleR: 0.36, nozzleStyle: 'tvc2d', accent: [212, 42, 48],
  });

  // ===== 9. 비플레이어블 NPC 모델 (MQ-101 UCAV, X-40 UAV, 민간 여객기 Airliner) =====
  MODELS.mq101 = buildRealisticAirframe({
    noseZ: 5.2, tailZ: -4.2, bodyW: 1.65, topH: 0.46, botH: 0.32,
    canopy: 'coffin', canopyZF: 3.4, canopyZR: 1.0, canopyW: 0.65, canopyH: 0.34,
    intake: 'dorsal', intakeX: 0.42, intakeW: 0.58, intakeZF: 2.6, intakeZR: -3.2,
    wing: { rx: 1.48, span: 6.85, rLE: 1.4, tLE: -2.9, tTE: -4.1, rTE: -3.9, thick: 0.12 },
    tailType: 'tailless',
    flames: [0], nozzleR: 0.36, nozzleStyle: 'tvc2d',
  });
  MODELS.x40uav = buildRealisticAirframe({
    noseZ: 7.6, tailZ: -6.4, bodyW: 1.12, topH: 0.46, botH: 0.38,
    canopy: 'coffin', canopyZF: 4.8, canopyZR: 2.0, canopyW: 0.46, canopyH: 0.38,
    intake: 'none',
    canard: { rx: 0.80, span: 2.58, zF: 3.8, tipZF: 2.0, tipZR: 1.3, zR: 2.2, y: 0.18 },
    wing: { rx: 1.08, span: 5.18, rLE: -0.8, tLE: 1.6, tTE: 0.2, rTE: -4.0, thick: 0.10 },
    tailType: 'vtail', tailX: 0.94, tailCant: 1.40, tailH: 2.15, tailZF: -3.5, tailZR: -6.2, tailTipZF: -5.8, tailTipZR: -6.5,
    flames: [0], nozzleR: 0.36,
  });
  MODELS.airliner = buildRealisticAirframe({
    noseZ: 17.5, tailZ: -16.0, bodyW: 1.85, topH: 1.92, botH: 1.48, radomeIdx: 1, radomeCol: [224, 228, 234],
    canopy: 'bomber', canopyZF: 15.6, canopyZR: 12.6, canopyW: 1.36, canopyH: 0.54, canopyTint: [34, 54, 78],
    intake: 'none',
    wing: { rx: 1.75, ry: -0.20, span: 15.8, ty: 0.72, rLE: 3.8, tLE: -5.2, tTE: -7.8, rTE: -3.0, thick: 0.28, winglet: { out: 0.7, h: 1.85, sweep: -1.4 } },
    hstab: { rx: 1.05, ry: 0.72, span: 6.45, ty: 0.92, rLE: -12.6, tLE: -15.4, tTE: -17.0, rTE: -15.8 },
    tailType: 'single', tailH: 6.50, tailZF: -9.8, tailZR: -16.0, tailTipZF: -15.0, tailTipZR: -17.0,
    extraParts: _sym([
      // 주익 하부 고바이패스 터보팬 쌍발 포드
      [[[4.2, -0.7, 2.4], [5.5, -0.7, 2.4], [5.5, -0.7, -2.0], [4.2, -0.7, -2.0]], 0.88, 'body'],
      [[[5.5, -0.7, 2.4], [5.5, -1.7, 2.4], [5.5, -1.7, -2.0], [5.5, -0.7, -2.0]], 0.76, 'bodyDark'],
      [[[4.2, -1.7, 2.4], [4.2, -1.7, -2.0], [5.5, -1.7, -2.0], [5.5, -1.7, 2.4]], 0.62, 'bodyDark'],
      [[[4.3, -0.76, 2.42], [5.4, -0.76, 2.42], [5.4, -1.64, 2.42], [4.3, -1.64, 2.42]], 0.38, 'intake'],
    ]),
    flames: [-4.85, 4.85], flameY: -1.20, nozzleR: 0.44, accent: [46, 118, 206],
  });

  // ===== 전용 조기경보통제기(AWACS) 3D 모델 3종 (E-737 / A-100 / KJ-2000) =====
  // 1) E-737 Peace Eye: Boeing 737-700ER 쌍발 동체 + 등부 MESA "Top Hat" T자형 위상배열 레이더 + 하부 안정핀
  MODELS.awacs_e737 = buildRealisticAirframe({
    noseZ: 17.2, tailZ: -16.2, bodyW: 1.88, topH: 1.95, botH: 1.50, radomeIdx: 1, radomeCol: [196, 206, 218],
    canopy: 'bomber', canopyZF: 15.2, canopyZR: 12.2, canopyW: 1.38, canopyH: 0.56, canopyTint: [26, 48, 72],
    intake: 'none',
    wing: { rx: 1.78, ry: -0.22, span: 17.0, ty: 0.80, rLE: 3.6, tLE: -5.6, tTE: -8.2, rTE: -3.2, thick: 0.30, winglet: { out: 0.75, h: 1.95, sweep: -1.5 } },
    hstab: { rx: 1.08, ry: 0.74, span: 6.6, ty: 0.94, rLE: -12.8, tLE: -15.6, tTE: -17.2, rTE: -16.0 },
    tailType: 'single', tailH: 6.6, tailZF: -10.0, tailZR: -16.2, tailTipZF: -15.2, tailTipZR: -17.2,
    extraParts: [
      ..._sym([
        // 쌍발 주익 하부 터보팬
        [[[4.3, -0.7, 2.3], [5.7, -0.7, 2.3], [5.7, -0.7, -2.1], [4.3, -0.7, -2.1]], 0.88, 'body'],
        [[[5.7, -0.7, 2.3], [5.7, -1.75, 2.3], [5.7, -1.75, -2.1], [5.7, -0.7, -2.1]], 0.76, 'bodyDark'],
        [[[4.3, -1.75, 2.3], [4.3, -1.75, -2.1], [5.7, -1.75, -2.1], [5.7, -1.75, 2.3]], 0.62, 'bodyDark'],
        [[[4.4, -0.78, 2.32], [5.6, -0.78, 2.32], [5.6, -1.68, 2.32], [4.4, -1.68, 2.32]], 0.38, 'intake'],
        // 후방 하부 벤추럴 안정핀(E-737 특징)
        [[[1.15, -1.15, -10.2], [1.75, -2.35, -13.2], [1.75, -2.35, -15.0], [1.15, -1.15, -14.2]], 0.72, 'bodyDark'],
        // MESA 레이더 수직 핀 좌/우 면
        [[[0.42, 1.88, 1.6], [0.42, 4.35, 0.8], [0.42, 4.35, -8.8], [0.42, 1.88, -7.8]], 0.92, 'accent'],
      ]),
      // MESA 상단 "Top Hat" T자형 수평 위상배열 어레이 바
      [[[-1.55, 4.42, 1.1], [1.55, 4.42, 1.1], [1.55, 4.42, -9.0], [-1.55, 4.42, -9.0]], 0.98, 'radome'],
      [[[-1.55, 4.02, 1.1], [-1.55, 4.42, 1.1], [-1.55, 4.42, -9.0], [-1.55, 4.02, -9.0]], 0.80, 'bodyDark'],
      [[[1.55, 4.02, 1.1], [1.55, 4.42, 1.1], [1.55, 4.42, -9.0], [1.55, 4.02, -9.0]], 0.80, 'bodyDark'],
    ],
    flames: [[-5.0, -1.22, -2.1], [5.0, -1.22, -2.1]], flameY: -1.22, nozzleR: 0.45, accent: [72, 152, 224],
  });

  // 원형 대형 등부 로토돔(A-100 / KJ-2000 공용 생성기)
  function _buildRotodomeParts(radius, yBot, yTop, zCenter, withTriArray) {
    const out = [];
    const segs = 12;
    const topPoly = [], botPoly = [];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const x0 = Math.cos(a0) * radius, z0 = zCenter + Math.sin(a0) * radius;
      const x1 = Math.cos(a1) * radius, z1 = zCenter + Math.sin(a1) * radius;
      topPoly.push([x0, yTop, z0]);
      botPoly.unshift([x0, yBot, z0]);
      out.push([[[x0, yBot, z0], [x1, yBot, z1], [x1, yTop, z1], [x0, yTop, z0]], 0.82, 'bodyDark']);
    }
    out.push([topPoly, 0.96, 'radome']);
    out.push([botPoly, 0.64, 'bodyDark']);
    // 로토돔 지지 쌍발 스트럿
    out.push(..._sym([
      [[[1.35, 2.05, zCenter + 1.4], [2.25, yBot + 0.05, zCenter + 0.9], [2.25, yBot + 0.05, zCenter - 1.5], [1.35, 2.05, zCenter - 2.0]], 0.78, 'bodyDark'],
    ]));
    if (withTriArray) {
      // KJ-2000 특유의 삼각형 3면 고정식 위상배열 레이더 마킹
      const tr = radius * 0.78;
      out.push([[[0, yTop + 0.06, zCenter + tr], [tr * 0.866, yTop + 0.06, zCenter - tr * 0.5], [-tr * 0.866, yTop + 0.06, zCenter - tr * 0.5]], 0.95, 'accent']);
    } else {
      // A-100 회전식 레이더 빔 스트라이프
      out.push([[[-radius * 0.92, yTop + 0.06, zCenter + 0.75], [radius * 0.92, yTop + 0.06, zCenter + 0.75], [radius * 0.92, yTop + 0.06, zCenter - 0.75], [-radius * 0.92, yTop + 0.06, zCenter - 0.75]], 0.95, 'accent']);
    }
    return out;
  }

  // 2) A-100 Premier: Il-76MD-90A 고익 4발 + T자 미익 + 등부 대형 회전 로토돔
  MODELS.awacs_a100 = buildRealisticAirframe({
    noseZ: 21.5, tailZ: -20.5, bodyW: 2.35, topH: 2.45, botH: 1.95, radomeIdx: 1, radomeCol: [172, 186, 198],
    canopy: 'bomber', canopyZF: 19.2, canopyZR: 15.8, canopyW: 1.72, canopyH: 0.68, canopyTint: [30, 52, 72],
    intake: 'none',
    wing: { rx: 2.1, ry: 1.65, span: 23.0, ty: 0.85, rLE: 5.5, tLE: -4.5, tTE: -8.2, rTE: -3.2, thick: 0.36 },
    hstab: { rx: 0.4, ry: 8.6, span: 8.2, ty: 8.6, rLE: -17.5, tLE: -20.5, tTE: -22.2, rTE: -20.8 },
    tailType: 'single', tailH: 8.8, tailZF: -12.5, tailZR: -20.5, tailTipZF: -18.2, tailTipZR: -21.2,
    extraParts: [
      ..._sym([
        // 4발 주익 하부 PS-90A 터보팬 (내측 + 외측)
        [[[5.6, 0.8, 3.6], [7.0, 0.8, 3.6], [7.0, 0.8, -1.2], [5.6, 0.8, -1.2]], 0.86, 'body'],
        [[[7.0, 0.8, 3.6], [7.0, -0.45, 3.6], [7.0, -0.45, -1.2], [7.0, 0.8, -1.2]], 0.74, 'bodyDark'],
        [[[5.7, 0.72, 3.62], [6.9, 0.72, 3.62], [6.9, -0.38, 3.62], [5.7, -0.38, 3.62]], 0.38, 'intake'],
        [[[11.0, 0.4, 1.0], [12.3, 0.4, 1.0], [12.3, 0.4, -3.6], [11.0, 0.4, -3.6]], 0.86, 'body'],
        [[[12.3, 0.4, 1.0], [12.3, -0.8, 1.0], [12.3, -0.8, -3.6], [12.3, 0.4, -3.6]], 0.74, 'bodyDark'],
        [[[11.1, 0.32, 1.02], [12.2, 0.32, 1.02], [12.2, -0.72, 1.02], [11.1, -0.72, 1.02]], 0.38, 'intake'],
      ]),
      ..._buildRotodomeParts(5.1, 4.9, 5.85, -3.8, false),
    ],
    flames: [[-11.65, -0.20, -3.6], [-6.3, 0.18, -1.2], [6.3, 0.18, -1.2], [11.65, -0.20, -3.6]], flameY: 0.15, nozzleR: 0.48, accent: [120, 165, 200],
  });

  // 3) KJ-2000 Mainring: Il-76 고익 4발 + T자 미익 + 등부 대형 삼각 위상배열 원형 레이돔
  MODELS.awacs_kj2000 = buildRealisticAirframe({
    noseZ: 21.5, tailZ: -20.5, bodyW: 2.35, topH: 2.45, botH: 1.95, radomeIdx: 1, radomeCol: [212, 204, 182],
    canopy: 'bomber', canopyZF: 19.2, canopyZR: 15.8, canopyW: 1.72, canopyH: 0.68, canopyTint: [34, 48, 66],
    intake: 'none',
    wing: { rx: 2.1, ry: 1.65, span: 23.0, ty: 0.85, rLE: 5.5, tLE: -4.5, tTE: -8.2, rTE: -3.2, thick: 0.36 },
    hstab: { rx: 0.4, ry: 8.6, span: 8.2, ty: 8.6, rLE: -17.5, tLE: -20.5, tTE: -22.2, rTE: -20.8 },
    tailType: 'single', tailH: 8.8, tailZF: -12.5, tailZR: -20.5, tailTipZF: -18.2, tailTipZR: -21.2,
    extraParts: [
      ..._sym([
        [[[5.6, 0.8, 3.6], [7.0, 0.8, 3.6], [7.0, 0.8, -1.2], [5.6, 0.8, -1.2]], 0.86, 'body'],
        [[[7.0, 0.8, 3.6], [7.0, -0.45, 3.6], [7.0, -0.45, -1.2], [7.0, 0.8, -1.2]], 0.74, 'bodyDark'],
        [[[5.7, 0.72, 3.62], [6.9, 0.72, 3.62], [6.9, -0.38, 3.62], [5.7, -0.38, 3.62]], 0.38, 'intake'],
        [[[11.0, 0.4, 1.0], [12.3, 0.4, 1.0], [12.3, 0.4, -3.6], [11.0, 0.4, -3.6]], 0.86, 'body'],
        [[[12.3, 0.4, 1.0], [12.3, -0.8, 1.0], [12.3, -0.8, -3.6], [12.3, 0.4, -3.6]], 0.74, 'bodyDark'],
        [[[11.1, 0.32, 1.02], [12.2, 0.32, 1.02], [12.2, -0.72, 1.02], [11.1, -0.72, 1.02]], 0.38, 'intake'],
      ]),
      ..._buildRotodomeParts(5.6, 4.9, 5.95, -3.8, true),
    ],
    flames: [[-11.65, -0.20, -3.6], [-6.3, 0.18, -1.2], [6.3, 0.18, -1.2], [11.65, -0.20, -3.6]], flameY: 0.15, nozzleR: 0.48, accent: [204, 178, 112],
  });

  // ===== 배틀패스 Wave 1 Season 2 전용 3D 모델 (F-16XL Cranked-Arrow / ADF-01 FALKEN) =====
  // 1) F-16XL Cranked-Arrow: 연장된 F-16 동체 + 대형 크랭크드-애로우 2단 후퇴 델타익 + 복부 흡입구 + 단발 수직미익
  MODELS.f16xl = buildRealisticAirframe({
    noseZ: 9.8, tailZ: -7.8, bodyW: 0.88, topH: 0.84, botH: 0.68, radomeIdx: 1, radomeCol: [66, 72, 82],
    canopy: 'bubble', canopyZF: 6.4, canopyZR: 2.2, canopyW: 0.56, canopyH: 0.58, canopyTint: [215, 175, 78],
    intake: 'chin', intakeW: 0.62, intakeH: 0.48, intakeZ: 3.4,
    wing: { rx: 0.86, ry: -0.08, span: 5.25, ty: -0.06, rLE: 4.8, tLE: -5.4, tTE: -7.2, rTE: -6.8, thick: 0.14 },
    tailType: 'single', tailH: 3.35, tailZF: -3.2, tailZR: -7.6, tailTipZF: -6.8, tailTipZR: -8.0,
    extraParts: _sym([
      // 크랭크드-애로우 외측 완만 후퇴 익단 확장부 (F-16XL 시그니처 실루엣)
      [[[3.65, -0.02, -3.2], [5.45, -0.04, -5.0], [5.45, -0.04, -6.6], [3.65, -0.02, -6.8]], 0.90, 'body'],
      [[[3.65, -0.14, -3.2], [3.65, -0.14, -6.8], [5.45, -0.10, -6.6], [5.45, -0.10, -5.0]], 0.64, 'bodyDark'],
      // 복부 안정핀(벤추럴 핀)
      [[[0.48, -0.58, -5.2], [0.76, -1.25, -6.4], [0.76, -1.25, -7.4], [0.48, -0.58, -7.2]], 0.72, 'bodyDark'],
    ]),
    flames: [0], flameY: -0.04, nozzleR: 0.56, accent: [216, 62, 52],
  });

  // 2) ADF-01 FALKEN: COFFIN 무캐노피 개폐식 분할 기수 + 전진익 + 대형 전방 카나드 + 쌍발 3D TVC + 쌍 벤추럴 핀
  MODELS.adf01 = buildRealisticAirframe({
    noseZ: 13.6, tailZ: -9.4, bodyW: 1.42, topH: 0.86, botH: 0.68, radomeIdx: 1, radomeCol: [148, 28, 36],
    canopy: 'stealth', canopyZF: 8.8, canopyZR: 4.0, canopyW: 0.76, canopyH: 0.34, canopyTint: [42, 198, 238],
    intake: 'underTwin', intakeW: 0.68, intakeH: 0.50, intakeZF: 3.6,
    canard: { rx: 1.24, y: 0.08, span: 3.45, zF: 6.2, tipZF: 4.4, tipZR: 3.2, zR: 4.0 },
    wing: { rx: 1.38, ry: -0.04, span: 7.4, ty: 0.14, rLE: -1.4, tLE: 1.8, tTE: -0.2, rTE: -6.8, thick: 0.14 },
    hstab: { rx: 1.32, ry: -0.02, span: 3.8, ty: -0.04, rLE: -6.8, tLE: -8.6, tTE: -9.6, rTE: -8.8 },
    tailType: 'twin', tailX: 1.48, tailCant: 0.55, tailH: 2.35, tailZF: -5.4, tailZR: -9.2, tailTipZF: -8.2, tailTipZR: -9.6,
    extraParts: [
      // 개폐식 COFFIN 기수 TLS 발사구 상·하 슬릿 마킹
      [[[-0.36, 0.42, 13.2], [0.36, 0.42, 13.2], [0.46, 0.62, 9.2], [-0.46, 0.62, 9.2]], 0.96, 'accent'],
      ..._sym([
        // COFFIN 측면 광학 센서 페어링 + 후방 대형 벤추럴 핀
        [[[0.64, 0.32, 9.4], [0.88, 0.18, 8.6], [0.88, 0.18, 4.4], [0.64, 0.32, 4.2]], 0.82, 'canopy'],
        [[[1.18, -0.58, -5.4], [1.62, -1.65, -7.8], [1.62, -1.65, -9.2], [1.18, -0.58, -8.8]], 0.72, 'bodyDark'],
      ]),
    ],
    flames: [-0.88, 0.88], flameY: -0.06, nozzleR: 0.50, accent: [192, 34, 46],
  });

  // S3 T15 YF-23A Black Widow II (전장 20.55m · 전폭 13.28m · 마름모 다이아몬드 주익 · 수평미익 없는 V자 꼬리 · 동체 후방 쌍발 엔진 페어링)
  MODELS.yf23a = buildRealisticAirframe({
    noseZ: 10.3, tailZ: -10.25, bodyW: 2.02, topH: 0.72, botH: 0.56,
    canopy: 'stealth', canopyZF: 6.6, canopyZR: 2.8, canopyW: 0.78, canopyH: 0.74, canopyTint: [210, 176, 80],
    intake: 'underTwin', intakeX: 0.62, intakeW: 0.92, intakeZF: 3.4, intakeZR: -7.4,
    wing: { rx: 1.86, ry: 0.10, span: 6.64, ty: 0.12, rLE: 3.9, tLE: -2.6, tTE: -6.2, rTE: -8.9, thick: 0.18, accent: false },
    tailType: 'vtail', tailX: 1.28, tailBaseY: 0.55, tailH: 3.1, tailCant: 1.55, tailZF: -5.8, tailZR: -9.8, tailTipZF: -8.6, tailTipZR: -10.4,
    extraParts: _sym([
      // 후방 엔진 페어링 (등면 쌍발 험프 + 동체 후미 비버테일)
      [[[0.32, 0.72, -1.8], [1.52, 0.60, -2.0], [1.50, 0.58, -9.6], [0.30, 0.70, -9.4]], 0.90, 'body'],
      [[[1.52, 0.60, -2.0], [1.62, -0.10, -2.6], [1.58, -0.12, -9.6], [1.50, 0.58, -9.6]], 0.76, 'bodyDark'],
    ]),
    flames: [-1.02, 1.02], flameY: 0.18, nozzleR: 0.54, nozzleStyle: 'tvc2d',
  });
  // S4 T15 YA-9A (전장 16.31m · 전폭 17.68m · 어깨형 고익 · 십자형 꼬리 · 날개 뿌리 하부 쌍발 나셀 · 기수 버블 캐노피)
  MODELS.ya9a = buildRealisticAirframe({
    noseZ: 8.2, tailZ: -8.1, bodyW: 1.12, topH: 0.80, botH: 0.70,
    canopy: 'bubble', canopyZF: 5.8, canopyZR: 2.6, canopyW: 0.62, canopyH: 0.86,
    intake: 'none',
    wing: { rx: 1.0, ry: 0.66, span: 8.84, ty: 0.78, rLE: 1.6, tLE: 0.9, tTE: -1.7, rTE: -2.3, thick: 0.24 },
    hstab: { rx: 0.5, ry: 1.30, span: 3.7, ty: 1.30, rLE: -6.4, tLE: -7.1, tTE: -8.1, rTE: -7.8 },
    tailType: 'single', tailBaseY: 0.62, tailH: 3.4, tailZF: -5.6, tailZR: -8.1, tailTipZF: -7.3, tailTipZR: -8.3,
    extraParts: _sym([
      // 날개 뿌리 하부 쌍발 YF102 나셀 (전면 흡기구 + 후방 배기)
      [[[0.86, 0.34, 2.6], [1.86, 0.34, 2.6], [1.78, 0.30, -4.4], [0.86, 0.30, -4.4]], 0.90, 'body'],
      [[[1.86, 0.34, 2.6], [1.86, -0.52, 2.6], [1.78, -0.44, -4.4], [1.78, 0.30, -4.4]], 0.78, 'bodyDark'],
      [[[0.86, -0.52, 2.6], [0.86, -0.44, -4.4], [1.78, -0.44, -4.4], [1.86, -0.52, 2.6]], 0.58, 'bodyDark'],
      [[[0.92, 0.28, 2.58], [1.80, 0.28, 2.58], [1.80, -0.46, 2.58], [0.92, -0.46, 2.58]], 0.40, 'intake'],
    ]),
    flames: [[-1.32, -0.06, -4.2], [1.32, -0.06, -4.2]], nozzleR: 0.40,
  });
  // S4 T30 ADF-01 Helios: ADF-01 FALKEN과 동일 기체(동일 제원·동일 기골) — 모델 공유
  MODELS.adf01helios = JSON.parse(JSON.stringify(MODELS.adf01));   // 별칭 금지: 같은 형상의 별개 객체

  // S5 T15 XF10F Jaguar (전장 17.0m · 전폭 15.44m 전개 / 11.18m 후퇴 · 어깨형 가변후퇴익 13.5°~42.5° · 측면 흡입구 · T자 꼬리 + 탄두형 페어링 삼각 보조익 · J40 단발)
  MODELS.xf10f = buildRealisticAirframe({
    noseZ: 8.5, tailZ: -8.5, bodyW: 1.02, topH: 0.86, botH: 0.74, radomeIdx: 0, radomeCol: [40, 46, 56],
    canopy: 'bubble', canopyZF: 5.6, canopyZR: 2.6, canopyW: 0.50, canopyH: 0.66, canopyTint: [150, 190, 222],
    intake: 'sideRound', intakeX: 0.92, intakeW: 0.42, intakeZF: 3.9, intakeZR: -0.8,
    // 고정 날개 뿌리(피벗 페어링) — 외익은 rig.swingWing이 후퇴각에 맞춰 그린다
    wing: { rx: 0.96, ry: 0.56, span: 1.45, ty: 0.56, rLE: 1.6, tLE: 1.0, tTE: -2.1, rTE: -2.6, thick: 0.22, accent: false },
    // T자형 수평미익 (수직미익 꼭대기)
    hstab: { rx: 0.10, ry: 3.70, span: 2.95, ty: 3.66, rLE: -6.7, tLE: -7.8, tTE: -8.6, rTE: -8.5 },
    tailType: 'single', tailH: 2.95, tailZF: -3.4, tailZR: -8.4, tailTipZF: -6.8, tailTipZR: -8.7,
    extraParts: [
      // 수직미익 꼭대기 탄두형 페어링 + 수평미익 각도를 움직이는 작은 삼각 보조익
      [[[-0.16, 3.78, -5.4], [0.16, 3.78, -5.4], [0.20, 3.70, -8.7], [-0.20, 3.70, -8.7]], 0.90, 'body'],
      [[[-0.16, 3.62, -5.4], [-0.20, 3.62, -8.7], [0.20, 3.62, -8.7], [0.16, 3.62, -5.4]], 0.62, 'bodyDark'],
      ..._sym([[[[0.14, 3.70, -5.5], [0.95, 3.70, -6.3], [0.95, 3.70, -6.55], [0.14, 3.70, -6.5]], 0.92, 'accent']]),
      // 기수 하부 20mm 4문 포구 페어링
      ..._sym([[[[0.30, -0.30, 6.5], [0.52, -0.24, 6.2], [0.50, -0.52, 5.4], [0.28, -0.56, 5.6]], 0.70, 'bodyDark']]),
    ],
    flames: [0], flameY: 0.04, nozzleR: 0.50, accent: [232, 120, 40],
    rig: {
      swingWing: { pivot: [1.02, 0.56, -0.7], minDeg: 13.5, maxDeg: 42.5, defaultDeg: 13.5, spanLen: 6.70, rootLead: 1.45, rootTrail: 2.15, chordTip: 1.55, tipDy: -0.04, thick: 0.18, accentTip: true },
    },
  });

  // S7 T15 YF-12A (전장 30.97m · 전폭 16.95m · SR-71과 별개 형상: 기수 차인을 뒤로 잘라 낸 대형 레이돔 + 차인 앞 모서리 IR 탐지기 + 나셀 하부·동체 중앙 접이식 벤트럴 핀)
  MODELS.yf12a = buildRealisticAirframe({
    noseZ: 15.2, tailZ: -9.8, bodyW: 1.08, topH: 0.64, botH: 0.48, radomeIdx: 1, radomeCol: [52, 56, 62],
    canopy: 'tandem', canopyZF: 9.8, canopyZR: 6.0, canopyW: 0.62, canopyH: 0.46, canopyTint: [46, 62, 78],
    intake: 'none',
    wing: { rx: 1.08, ry: -0.05, span: 8.47, ty: -0.10, rLE: 3.4, tLE: -5.2, tTE: -9.4, rTE: -9.6, thick: 0.14 },
    hstab: null,
    tailType: 'twin', tailX: 4.15, tailH: 2.75, tailCant: -14 * D2R, tailZF: -4.3, tailZR: -9.4, tailTipZF: -6.9, tailTipZR: -9.5,
    // 엔진 나셀 하부 접이식 벤트럴 핀 (좌우)
    ventral: { x: 4.05, zF: -6.4, zR: -9.2, h: 0.95, cant: 0.06 },
    extraParts: [
      ..._sym([
        // 잘라 낸 전방 차인 (SR-71보다 짧게, 조종석 앞에서 시작)
        [[[1.02, 0.00, 10.2], [1.40, -0.04, 7.6], [1.72, -0.06, 3.4], [1.08, -0.05, 3.4]], 0.78, 'body'],
        // 차인 앞 모서리 적외선 탐지기 창
        [[[1.00, 0.02, 10.25], [1.16, 0.02, 9.6], [1.16, -0.06, 9.6], [1.00, -0.06, 10.25]], 0.40, 'canopy'],
        // 주익 중간 J58 나셀 + 전방 쇼크콘
        [[[3.55, 0.56, 0.6], [4.75, 0.56, 0.6], [4.75, 0.56, -9.6], [3.55, 0.56, -9.6]], 0.72, 'bodyDark'],
        [[[3.55, -0.56, -9.6], [4.75, -0.56, -9.6], [4.75, -0.56, 0.6], [3.55, -0.56, 0.6]], 0.48, 'bodyDark'],
        [[[4.15, 0.00, 2.2], [3.62, 0.48, 0.6], [4.68, 0.48, 0.6]], 0.85, 'accent'],
        // 동체 하부 내부 무장창 도어 라인
        [[[0.30, -0.47, 5.4], [0.92, -0.46, 5.4], [0.92, -0.46, 0.2], [0.30, -0.47, 0.2]], 0.52, 'bodyDark'],
      ]),
      // 동체 중앙 하부 대형 접이식 벤트럴 핀
      [[[0.0, -0.46, -5.2], [0.0, -1.55, -7.4], [0.0, -1.55, -8.6], [0.0, -0.46, -9.0]], 0.60, 'bodyDark'],
      // 지름 1m 기수 레이돔 (차인 없는 원뿔)
      [[[-0.52, 0.30, 12.6], [0.52, 0.30, 12.6], [0.0, 0.02, 15.2]], 0.88, 'radome'],
      [[[-0.52, -0.30, 12.6], [0.0, 0.02, 15.2], [0.52, -0.30, 12.6]], 0.66, 'radome'],
    ],
    flames: [[-4.15, 0.0, -9.7], [4.15, 0.0, -9.7]], nozzleR: 0.62, accent: [96, 168, 220],
  });

  // S8 T15 XFV-12A (전장 13.39m · 전폭 8.69m · 대형 카나드 + 후방 주익 탠덤 구조 · F-4 흡입구 · A-4 기수 · 주익 중간 쌍수직미익 · 날개·카나드 추력 증강 이젝터 덧문)
  MODELS.xfv12a = buildRealisticAirframe({
    noseZ: 7.0, tailZ: -6.4, bodyW: 0.98, topH: 0.72, botH: 0.62,
    canopy: 'bubble', canopyZF: 4.6, canopyZR: 2.0, canopyW: 0.50, canopyH: 0.70, canopyTint: [190, 170, 96],
    intake: 'sideBox', intakeX: 0.92, intakeW: 0.52, intakeH: 0.52, intakeZF: 2.4, intakeZR: -3.6,
    canard: { rx: 0.96, span: 3.05, zF: 3.4, tipZF: 1.6, tipZR: 0.7, zR: 1.2, y: 0.30, dih: 0.04, accent: true },
    wing: { rx: 1.00, ry: 0.10, span: 4.35, ty: 0.04, rLE: -0.6, tLE: -3.9, tTE: -5.3, rTE: -5.9, thick: 0.16 },
    hstab: null,
    tailType: 'twin', tailX: 2.45, tailCant: 0.10, tailH: 2.05, tailBaseY: 0.10, tailZF: -2.8, tailZR: -5.4, tailTipZF: -4.8, tailTipZR: -5.9,
    extraParts: _sym([
      // 주익 상면 이젝터 덧문 라인 (후연 앞)
      [[[1.20, 0.13, -4.3], [3.70, 0.08, -4.9], [3.70, 0.08, -5.15], [1.20, 0.13, -4.6]], 0.50, 'bodyDark'],
      // 카나드 상면 이젝터 덧문 라인
      [[[1.00, 0.33, 1.6], [2.60, 0.34, 0.95], [2.60, 0.34, 0.80], [1.00, 0.33, 1.35]], 0.50, 'bodyDark'],
      // 동체 하부 컨포멀 미사일 마운트
      [[[0.70, -0.58, 1.4], [0.92, -0.50, 1.4], [0.92, -0.50, -3.0], [0.70, -0.58, -3.0]], 0.62, 'bodyDark'],
    ]),
    noNozzle: true, flames: [0], nozzleR: 0.50,
    rig: {
      vtol: {
        type: 'augmentor',
        wing: { xIn: 1.20, xOut: 3.70, y: 0.08, z: -5.2, chord: 0.62 },
        canard: { xIn: 1.00, xOut: 2.60, y: 0.32, z: 0.75, chord: 0.42 },
        nozzle: { x: 0, y: 0.0, z: -6.4, r: 0.50 },
        maxDeg: 90,
      },
    },
  });

  // S6 T15 XB-70A Valkyrie (실기 전장 56.4m · 전폭 32m를 대형 폭격기 모델 축척 약 0.78로 축소: 전장 44m · 전폭 25m)
  //  가늘고 긴 목(앞동체) + 조종석 + 플랩 카나드, 65.6° 후퇴 대형 델타 주익, 주익 하부 상자형 엔진 박스(2차원 가변 흡입구 + 중앙 스플리터),
  //  YJ93 6발 노즐 일렬 배치, 주익 상면 쌍수직미익, 외익은 rig.wingtipFold가 마하에 따라 0~65° 하향 접어 그린다
  MODELS.xb70a = buildRealisticAirframe({
    noseZ: 24.0, tailZ: -20.0, bodyW: 1.15, topH: 0.95, botH: 0.85, radomeIdx: 0, accent: [214, 40, 52],
    stations: [
      [24.0, 0.00, 0.10, 0.10, 0.10, 0.00],
      [21.0, 0.48, 0.42, -0.40, 0.04, 0.26],
      [16.5, 0.86, 0.80, -0.70, 0.05, 0.50],
      [10.0, 1.06, 0.92, -0.82, 0.05, 0.60],
      [2.0, 1.15, 0.95, -0.85, 0.05, 0.64],
      [-9.0, 1.10, 0.88, -0.78, 0.04, 0.60],
      [-17.0, 0.62, 0.55, -0.48, 0.02, 0.36],
    ],
    canopy: 'bomber', canopyZF: 18.6, canopyZR: 14.8, canopyW: 0.78, canopyH: 0.46, canopyTint: [70, 92, 112],
    intake: 'none',
    canard: { rx: 0.90, span: 3.45, zF: 12.6, tipZF: 10.7, tipZR: 9.7, zR: 9.4, y: 0.38, dih: 0.0 },
    // 내익 델타 (날개 끝 힌지 x=7.6까지 · 외익은 리그가 그림)
    wing: { rx: 1.15, ry: -0.45, span: 7.6, spanTE: 7.6, ty: -0.45, rLE: 6.0, tLE: -8.0, tTE: -20.0, rTE: -20.0, thick: 0.26, accent: false },
    hstab: null,
    tailType: 'twin', tailX: 2.55, tailCant: 0.05, tailH: 4.2, tailBaseY: -0.30, tailZF: -12.2, tailZR: -19.6, tailTipZF: -16.4, tailTipZR: -20.0,
    extraParts: [
      ..._sym([
        // 엔진 박스 외측면
        [[[3.40, -0.55, 1.2], [3.40, -2.45, 0.4], [3.40, -2.35, -20.2], [3.40, -0.55, -20.2]], 0.70, 'bodyDark'],
        // 2차원 가변 램프 흡입구 개구부 (좌·우 덕트)
        [[[0.16, -0.55, 2.2], [3.40, -0.55, 1.2], [3.40, -2.45, 0.4], [0.16, -2.45, 1.2]], 0.38, 'intake'],
        // 흡입구 상부 램프
        [[[0.16, -0.52, 6.0], [3.20, -0.52, 4.4], [3.40, -0.55, 1.2], [0.16, -0.55, 2.2]], 0.62, 'bodyDark'],
        // 노즐 후방 마감판 (노즐 사이)
        [[[0.0, -0.55, -20.2], [3.40, -0.55, -20.2], [3.40, -2.35, -20.2], [0.0, -2.35, -20.2]], 0.30, 'bodyDark'],
        // 내부 폭탄창 도어 라인 (엔진 박스 하면 중앙)
        [[[0.10, -2.47, -2.0], [0.95, -2.47, -2.0], [0.95, -2.43, -10.5], [0.10, -2.43, -10.5]], 0.46, 'bodyDark'],
      ]),
      // 엔진 박스 하면
      [[[-3.40, -2.45, 0.4], [-3.40, -2.35, -20.2], [3.40, -2.35, -20.2], [3.40, -2.45, 0.4]], 0.55, 'bodyDark'],
      // 중앙 흡입구 스플리터 (수직 판)
      [[[0.0, -0.45, 7.0], [0.0, -0.55, 2.2], [0.0, -2.45, 1.2], [0.0, -1.20, 4.6]], 0.82, 'body'],
      // 기수 시험 계측 프로브
      [[[-0.04, 0.10, 24.0], [0.04, 0.10, 24.0], [0.0, 0.10, 26.0]], 0.90, 'accent'],
    ],
    flames: [[-2.80, -1.48, -20.4], [-1.68, -1.48, -20.4], [-0.56, -1.48, -20.4], [0.56, -1.48, -20.4], [1.68, -1.48, -20.4], [2.80, -1.48, -20.4]],
    flameY: -1.48, nozzleR: 0.50,
    rig: {
      gearType: 'heavy',
      // 접이식 날개 끝: 힌지(x=pivotX)를 축으로 외익 패널을 아래로 회전 (좌우 대칭) · 각도는 기체 tipFold(°) 또는 마하 목표각
      wingtipFold: { pivotX: 7.6, y: -0.45, rLE: -8.0, rTE: -20.0, span: 12.5, tLE: -17.4, tTE: -20.2, thick: 0.18, accentTip: true },
    },
  });
  // S5 T30 FA-36 Game (공개 치수 없음: 날개 면적 68m²에 맞춘 설정 치수 · 전장 약 19.4m · 전폭 약 12.8m(날개 끝 펼침))
  //  무미익 람다 날개(앞전 후퇴 + 외측 뒷전 전진 꺾임) + 전방 카나드 + 가동 날개 끝(rig.wingtipFold, 마하 1 초과 시 하향 40°) · 수직미익 없음
  //  DSI 흡입구 · 기수 하부 EOTS 페어링 · 좌측 흡입구 위 25mm 기관포 블리스터 · 쌍발 3패들 3D 추력편향 노즐 · 측면 무장창 2 + 복부 대형창 1
  const _fa36Spec = {
    noseZ: 10.4, tailZ: -9.0, bodyW: 1.58, topH: 0.70, botH: 0.56, radomeIdx: 1, radomeCol: [64, 70, 82], accent: [236, 132, 46],
    canopy: 'stealth', canopyZF: 7.0, canopyZR: 3.2, canopyW: 0.62, canopyH: 0.62, canopyTint: [120, 170, 210],
    intake: 'dsi', intakeX: 1.30, intakeW: 0.86, intakeH: 0.50, intakeZF: 4.8, intakeZR: -7.0,
    canard: { rx: 1.30, span: 3.20, zF: 5.6, tipZF: 3.9, tipZR: 3.1, zR: 3.5, y: 0.28, dih: 0.04, accent: true },
    // 내익 람다 날개 (힌지 x=4.6까지 · 외측 날개 끝은 리그가 그림): 앞전은 뒤로, 뒷전은 바깥으로 갈수록 앞으로 꺾인다
    wing: { rx: 1.55, ry: 0.02, span: 4.6, spanTE: 4.6, ty: 0.04, rLE: 1.5, tLE: -4.6, tTE: -6.0, rTE: -8.6, thick: 0.16, accent: false },
    hstab: null,
    tailType: 'tailless',
    extraParts: [
      // 기수 하부 EOTS 전자광학 표적 포드 (다면 유리창 + 후방 페어링)
      [[[-0.24, -0.50, 7.1], [0.24, -0.50, 7.1], [0.20, -0.78, 6.3], [-0.20, -0.78, 6.3]], 0.50, 'canopy'],
      [[[-0.20, -0.78, 6.3], [0.20, -0.78, 6.3], [0.22, -0.54, 5.2], [-0.22, -0.54, 5.2]], 0.60, 'bodyDark'],
      // 좌측 흡입구 위 25mm 기관포 블리스터 + 포구
      [[[-1.06, 0.50, 6.2], [-0.80, 0.62, 5.4], [-0.82, 0.60, 2.8], [-1.12, 0.48, 3.0]], 0.88, 'body'],
      [[[-1.12, 0.48, 3.0], [-1.06, 0.50, 6.2], [-1.16, 0.36, 6.0], [-1.22, 0.36, 3.0]], 0.70, 'bodyDark'],
      [[[-1.08, 0.54, 6.25], [-0.96, 0.58, 6.25], [-1.00, 0.46, 6.25]], 0.30, 'bodyDark'],
      ..._sym([
        // 측면 무장창 도어 라인 (흡입구 뒤 동체 측면 하부)
        [[[1.18, -0.36, 2.2], [1.30, -0.40, 2.2], [1.30, -0.40, -1.8], [1.18, -0.36, -1.8]], 0.48, 'bodyDark'],
        // 복부 대형 무장창 도어 (좌·우 분할)
        [[[0.08, -0.57, 1.6], [0.86, -0.55, 1.6], [0.86, -0.55, -4.6], [0.08, -0.57, -4.6]], 0.50, 'bodyDark'],
        // 3패들 추력편향 노즐 패들 (상부 1 + 하부 좌우 2)
        [[[0.74, 0.50, -8.9], [1.16, 0.50, -8.9], [1.12, 0.44, -9.9], [0.78, 0.44, -9.9]], 0.62, 'bodyDark'],
        [[[0.44, -0.24, -8.9], [0.66, -0.50, -8.9], [0.68, -0.44, -9.9], [0.50, -0.22, -9.9]], 0.58, 'bodyDark'],
        [[[1.24, -0.50, -8.9], [1.46, -0.24, -8.9], [1.40, -0.22, -9.9], [1.22, -0.44, -9.9]], 0.58, 'bodyDark'],
      ]),
    ],
    flames: [-0.95, 0.95], flameY: 0.0, nozzleR: 0.48, nozzleStyle: 'round',
    rig: {
      // 가동 날개 끝: 힌지(x=4.6, 동체 축과 평행)를 축으로 외측 패널을 아래로 회전 · 각도는 기체 tipFold(°) 또는 마하 목표각
      wingtipFold: { pivotX: 4.6, y: 0.04, rLE: -4.6, rTE: -6.0, span: 6.4, tLE: -5.9, tTE: -6.7, thick: 0.12, accentTip: true },
    },
  };
  // 파생형(EA-36)용 원형 제원 사본: 빌더 호출 전에 깊은 복사 (빌더가 spec을 건드려도 파생형 제원은 원형 그대로 시작)
  const _ea36Spec = JSON.parse(JSON.stringify(_fa36Spec));
  MODELS.fa36 = buildRealisticAirframe(_fa36Spec);
  // S7 T30 EA-36 Barricader (FA-36 Game 전자전 파생형 · 기체 치수·날개·노즐은 FA-36과 동일, 전용 모델 객체)
  //  외형 차이(원작): 조종석 뒤 등면 확대 + 블레이드 안테나 2개 · 가동 날개 끝 상시 ECM 포드(rig.wingtipFold.tipPod, 날개 끝과 함께 접힘) · 기수·꼬리 원뿔 흑색
  _ea36Spec.radomeCol = [18, 18, 22];      // 흑색 기수 원뿔 (전파 흡수 재질)
  _ea36Spec.accent = [70, 190, 235];       // 전자전형 식별 색
  _ea36Spec.extraParts = (_ea36Spec.extraParts || []).concat([
    // 조종석 뒤 확대 등면(전자전 처리 장치 하우징): 앞 경사 · 상면 · 좌우 측면 · 뒤 경사
    [[[-0.30, 0.70, 3.4], [0.30, 0.70, 3.4], [0.42, 1.00, 2.6], [-0.42, 1.00, 2.6]], 0.84, 'body'],
    [[[-0.42, 1.00, 2.6], [0.42, 1.00, 2.6], [0.36, 0.97, -5.2], [-0.36, 0.97, -5.2]], 0.94, 'body'],
    ..._sym([
      [[[0.42, 1.00, 2.6], [0.66, 0.68, 2.6], [0.60, 0.68, -5.2], [0.36, 0.97, -5.2]], 0.78, 'body'],
    ]),
    [[[-0.36, 0.97, -5.2], [0.36, 0.97, -5.2], [0.20, 0.68, -6.8], [-0.20, 0.68, -6.8]], 0.72, 'body'],
    // 등면 블레이드 안테나 2개 (전방 · 후방)
    [[[0.0, 1.00, 1.4], [0.0, 1.00, 0.6], [0.0, 1.58, 0.30], [0.0, 1.58, 0.78]], 0.55, 'bodyDark'],
    [[[0.0, 0.98, -2.6], [0.0, 0.98, -3.4], [0.0, 1.52, -3.70], [0.0, 1.52, -3.22]], 0.55, 'bodyDark'],
    // 흑색 꼬리 원뿔 (두 노즐 사이 후방 동체 끝)
    [[[-0.30, 0.30, -8.4], [0.30, 0.30, -8.4], [0.0, 0.04, -10.3]], 0.70, 'radome'],
    [[[0.30, 0.30, -8.4], [0.30, -0.22, -8.4], [0.0, 0.04, -10.3]], 0.60, 'radome'],
    [[[0.30, -0.22, -8.4], [-0.30, -0.22, -8.4], [0.0, 0.04, -10.3]], 0.50, 'radome'],
    [[[-0.30, -0.22, -8.4], [-0.30, 0.30, -8.4], [0.0, 0.04, -10.3]], 0.60, 'radome'],
  ]);
  // 날개 끝 ECM 포드: 날개 끝(힌지에서 바깥 끝)에 시위 방향으로 놓인 다이아몬드 단면 포드 · 외익과 함께 접힘
  _ea36Spec.rig.wingtipFold.tipPod = { r: 0.17, zF: -4.4, zR: -7.6, noseLen: 0.7 };
  MODELS.ea36 = buildRealisticAirframe(_ea36Spec);
  // S6 T30 XFA-33B Fenrir (공개 치수 없음: 날개 면적 약 180m²에 맞춘 설정 치수 · 전장 약 30m · 전폭 약 24m)
  //  다면체(각진 단면) 동체 + 크롭드 델타 주익 + 아래로 꺾인 윙렛 + V미익 + 카나드 + 동체 좌우 이중 흡입구 · 코핀(캐노피 없는) 조종석
  //  조종석 아래 입 모양 전륜 포드 · 주엔진 2기(요 방향 편향) + 동체 중앙 선회 리프트 엔진(rig.vtol 'fenrir', 0°→90° 하방 선회)
  const _xfa33bSpec = {
    noseZ: 15.0, tailZ: -15.0, bodyW: 2.10, topH: 1.10, botH: 0.95, radomeIdx: 1, radomeCol: [46, 48, 54], accent: [196, 38, 48],
    stations: [
      [15.0, 0.00, 0.10, -0.06, 0.02, 0.00],
      [12.6, 0.82, 0.58, -0.52, -0.02, 0.30],
      [9.0, 1.42, 0.98, -0.86, -0.06, 0.62],
      [5.0, 1.86, 1.12, -0.96, -0.08, 0.88],
      [0.0, 2.10, 1.12, -1.00, -0.08, 1.02],
      [-6.0, 2.10, 1.02, -0.96, -0.08, 0.96],
      [-11.0, 1.82, 0.86, -0.80, -0.06, 0.82],
      [-15.0, 1.42, 0.60, -0.60, -0.04, 0.60],
    ],
    canopy: 'coffin', canopyZF: 11.6, canopyZR: 7.8, canopyW: 0.78, canopyH: 0.40,
    intake: 'sideBox', intakeX: 2.15, intakeW: 1.10, intakeH: 0.92, intakeZF: 6.6, intakeZR: -9.0,
    canard: { rx: 1.70, span: 5.20, zF: 10.4, tipZF: 8.4, tipZR: 7.4, zR: 7.8, y: 0.42, dih: 0.0, accent: true },
    // 크롭드 델타: 앞전 후퇴 · 날개 끝을 잘라 낸 짧은 끝 시위
    wing: { rx: 2.05, ry: -0.10, span: 11.2, spanTE: 11.2, ty: -0.24, rLE: 6.2, tLE: -8.6, tTE: -11.8, rTE: -13.6, thick: 0.30, accent: false },
    hstab: null,
    tailType: 'vtail', tailX: 1.60, tailCant: 2.40, tailH: 4.40, tailBaseY: 0.62, tailZF: -8.0, tailZR: -13.8, tailTipZF: -12.6, tailTipZR: -14.6,
    extraParts: [
      ..._sym([
        // 아래로 꺾인 날개 끝 윙렛
        [[[11.2, -0.24, -8.6], [11.2, -0.24, -11.8], [12.1, -2.10, -12.5], [12.1, -2.10, -10.1]], 0.82, 'body'],
        [[[11.2, -0.30, -8.7], [12.1, -2.16, -10.2], [12.1, -2.16, -12.4], [11.2, -0.30, -11.7]], 0.60, 'bodyDark'],
        // 다면체 동체 상부 각진 패싯 (등면 꺾임선)
        [[[0.90, 1.14, 6.0], [2.12, 0.70, 4.0], [2.12, 0.66, -8.0], [0.90, 1.06, -8.0]], 0.92, 'body'],
        // 측면 AAM 베이 도어 (흡입구 뒤 동체 측면 하부)
        [[[2.08, -0.55, -1.0], [2.12, -0.70, -1.0], [2.12, -0.70, -5.6], [2.08, -0.55, -5.6]], 0.46, 'bodyDark'],
        // 대형 내부 폭탄창 도어 2개 (전방 IB-1 / 후방 IB-2)
        [[[0.08, -1.01, 3.4], [1.30, -0.99, 3.4], [1.30, -0.99, -2.4], [0.08, -1.01, -2.4]], 0.50, 'bodyDark'],
        [[[0.08, -1.00, -3.0], [1.30, -0.98, -3.0], [1.30, -0.98, -8.6], [0.08, -1.00, -8.6]], 0.50, 'bodyDark'],
        // 주엔진 나셀 후방 페어링
        [[[0.55, 0.40, -11.0], [1.80, 0.40, -11.0], [1.86, 0.36, -14.6], [0.50, 0.36, -14.6]], 0.70, 'bodyDark'],
      ]),
      // 조종석 아래 입 모양 전륜 포드 (앞쪽이 벌어진 각진 하악 형상)
      [[[-0.62, -0.70, 11.6], [0.62, -0.70, 11.6], [0.52, -1.42, 10.4], [-0.52, -1.42, 10.4]], 0.62, 'bodyDark'],
      [[[-0.52, -1.42, 10.4], [0.52, -1.42, 10.4], [0.60, -1.10, 7.6], [-0.60, -1.10, 7.6]], 0.70, 'body'],
      [[[-0.62, -0.70, 11.6], [-0.52, -1.42, 10.4], [-0.60, -1.10, 7.6], [-0.70, -0.86, 7.6]], 0.56, 'bodyDark'],
      [[[0.62, -0.70, 11.6], [0.70, -0.86, 7.6], [0.60, -1.10, 7.6], [0.52, -1.42, 10.4]], 0.56, 'bodyDark'],
      [[[-0.44, -0.78, 11.5], [0.44, -0.78, 11.5], [0.38, -1.22, 10.6], [-0.38, -1.22, 10.6]], 0.26, 'intake'],
      // 기수 우측 하부 20mm 포구 덮개
      [[[0.86, -0.56, 11.4], [1.04, -0.58, 11.4], [1.02, -0.70, 10.2], [0.88, -0.68, 10.2]], 0.32, 'bodyDark'],
      // 중앙 리프트 엔진 배기구 주변 하면 덮개 (노즐은 리그가 그림)
      [[[-0.80, -0.62, -11.2], [0.80, -0.62, -11.2], [0.80, -0.60, -14.0], [-0.80, -0.60, -14.0]], 0.40, 'bodyDark'],
    ],
    flames: [[-1.15, 0.05, -15.0], [1.15, 0.05, -15.0]], flameY: 0.05, nozzleR: 0.78, nozzleStyle: 'round',
    rig: {
      gearType: 'heavy',
      // 주엔진 2기(요 방향만 편향) + 중앙 선회 리프트 엔진 + 등면 흡기 도어
      vtol: {
        type: 'fenrir',
        main: { xs: [-1.15, 1.15], y: 0.05, z: -15.0, r: 0.78, maxYawDeg: 14 },
        lift: { x: 0, y: -0.32, z: -12.8, r: 0.70, len: 1.3 },
        door: { w: 0.78, y: 1.05, zF: -3.2, zR: -6.6 },
        maxDeg: 90,
      },
    },
  };
  const _xfa33aSpec = JSON.parse(JSON.stringify(_xfa33bSpec));
  MODELS.xfa33b = buildRealisticAirframe(_xfa33bSpec);
  // S8 T30 XFA-33A Fenrir (XFA-33B 공중우세 파생형 · 기체 치수·주익·미익·엔진·'fenrir' VTOL 리그는 XFA-33B와 동일, 전용 모델 객체)
  //  외형 차이: 공중우세형 청색 식별 색 · 폭탄창 도어 대신 길이를 줄인 AAM 창 도어 구분선 (HPM은 내부 격납 마이크로파탄이라 등면 장비 패널 없음)
  _xfa33aSpec.accent = [62, 150, 226];
  _xfa33aSpec.radomeCol = [36, 40, 50];
  _xfa33aSpec.extraParts = (_xfa33aSpec.extraParts || []).concat([
    ..._sym([
      // 공대공 무장창 구분선 (내부창 앞·뒤 각 2분할)
      [[[1.30, -0.99, 0.6], [1.34, -0.97, 0.6], [1.34, -0.97, -0.2], [1.30, -0.99, -0.2]], 0.40, 'bodyDark'],
      [[[1.30, -0.98, -5.6], [1.34, -0.96, -5.6], [1.34, -0.96, -6.4], [1.30, -0.98, -6.4]], 0.40, 'bodyDark'],
    ]),
  ]);
  MODELS.xfa33a = buildRealisticAirframe(_xfa33aSpec);
  // ===== 1~2세대 클래식 제트기 14종 전용 3D 모델 (기종별 실루엣·흡입구·주익·미익 완전 분리) =====
  // 1) F-86F Sabre (USA / ROK / JASDF 연장주익): 기수 원형 흡입구 + 35° 후퇴익 + 버블 캐노피 + 전가동 수평미익
  const _mkSabreModel = (spanExt, accentCol, wingBand) => buildRealisticAirframe({
    noseZ: 6.4, tailZ: -6.0, bodyW: 0.78, topH: 0.76, botH: 0.64, radomeIdx: 0, radomeCol: [34, 38, 44],
    canopy: 'bubble', canopyZF: 2.8, canopyZR: -0.6, canopyW: 0.48, canopyH: 0.56, canopyTint: [158, 198, 224],
    intake: 'none',
    wing: { rx: 0.74, ry: -0.22, span: 5.7 + spanExt, ty: -0.06, rLE: 1.6, tLE: -2.0, tTE: -3.2, rTE: -1.4, thick: 0.13 },
    hstab: { rx: 0.46, ry: 0.16, span: 2.35, ty: 0.12, rLE: -4.2, tLE: -5.6, tTE: -6.4, rTE: -5.8 },
    tailType: 'single', tailH: 2.85, tailZF: -2.8, tailZR: -5.8, tailTipZF: -5.0, tailTipZR: -6.1,
    extraParts: [
      // 기수 원형 흡입구 립 + 상단 검은 레이더 립
      [[[-0.52, 0.36, 6.42], [0.52, 0.36, 6.42], [0.52, -0.44, 6.42], [-0.52, -0.44, 6.42]], 0.28, 'intake'],
      [[[-0.46, 0.62, 6.38], [0.46, 0.62, 6.38], [0.56, 0.40, 5.4], [-0.56, 0.40, 5.4]], 0.78, 'radome'],
      // 동체 노란/국가 식별 띠
      ..._sym([[[[0.79, 0.48, -1.8], [0.79, 0.48, -3.1], [0.79, -0.42, -3.1], [0.79, -0.42, -1.8]], 0.96, 'accent']]),
      ...(wingBand ? _sym([[[[2.4, -0.08, -0.2], [3.6, -0.06, -1.0], [3.6, -0.06, -2.0], [2.4, -0.08, -1.6]], 0.94, 'accent']]) : []),
    ],
    flames: [0], flameY: -0.02, nozzleR: 0.46, accent: accentCol,
  });
  MODELS.f86f     = _mkSabreModel(0.0, [238, 198, 42], true);   // USAF 한국전 노란 식별대
  MODELS.f86f_rok = _mkSabreModel(0.0, [52, 178, 232], false);  // ROKAF 공군 블루 식별대
  MODELS.f86f_jp  = _mkSabreModel(0.65, [218, 48, 56], true);   // JASDF F-86F-40 연장주익 + 히노마루 레드

  // 2) F-84F Thunderstreak: 날렵한 장동체 + 기수 분할 흡입구 + 40° 강후퇴 중익 + 높은 등쪽 스파인
  MODELS.f84f = buildRealisticAirframe({
    noseZ: 7.4, tailZ: -6.4, bodyW: 0.80, topH: 0.80, botH: 0.66, radomeIdx: 0, radomeCol: [42, 46, 52],
    canopy: 'bubble', canopyZF: 3.4, canopyZR: 0.2, canopyW: 0.48, canopyH: 0.50, canopyTint: [148, 186, 212],
    intake: 'none',
    wing: { rx: 0.76, ry: -0.10, span: 5.2, ty: -0.28, rLE: 1.8, tLE: -2.4, tTE: -3.7, rTE: -1.6, thick: 0.14 },
    hstab: { rx: 0.48, ry: 0.05, span: 2.4, ty: -0.08, rLE: -4.4, tLE: -5.9, tTE: -6.7, rTE: -6.1 },
    tailType: 'single', tailH: 2.95, tailZF: -2.8, tailZR: -6.2, tailTipZF: -5.3, tailTipZR: -6.5,
    extraParts: [
      [[[-0.50, 0.34, 7.42], [0.50, 0.34, 7.42], [0.50, -0.44, 7.42], [-0.50, -0.44, 7.42]], 0.26, 'intake'],
      [[[-0.08, 0.36, 7.44], [0.08, 0.36, 7.44], [0.08, -0.46, 7.44], [-0.08, -0.46, 7.44]], 0.88, 'body'],
      // 등쪽 도살 스파인
      [[[-0.24, 0.80, 0.2], [0.24, 0.80, 0.2], [0.18, 0.74, -4.4], [-0.18, 0.74, -4.4]], 0.86, 'bodyDark'],
    ],
    flames: [0], flameY: 0.0, nozzleR: 0.48, accent: [224, 96, 44],
  });

  // 3) F9F-8 Cougar: 미 해군 함재기 — 뾰족한 기수 + 주익 근부 삼각 흡입구 + 후퇴익 + 넓은 꼬리날개
  MODELS.f9f = buildRealisticAirframe({
    noseZ: 7.2, tailZ: -6.0, bodyW: 0.82, topH: 0.74, botH: 0.64, radomeIdx: 1, radomeCol: [32, 46, 72],
    canopy: 'bubble', canopyZF: 3.0, canopyZR: -0.4, canopyW: 0.48, canopyH: 0.54, canopyTint: [152, 194, 224],
    intake: 'sideRound', intakeW: 0.36, intakeZF: 2.6, intakeZR: -0.6,
    wing: { rx: 0.78, ry: -0.14, span: 5.4, ty: -0.02, rLE: 2.0, tLE: -1.6, tTE: -3.0, rTE: -1.4, thick: 0.14 },
    hstab: { rx: 0.38, ry: 0.68, span: 2.45, ty: 0.68, rLE: -4.2, tLE: -5.4, tTE: -6.2, rTE: -5.7 },
    tailType: 'single', tailH: 2.75, tailZF: -2.6, tailZR: -5.8, tailTipZF: -4.8, tailTipZR: -6.0,
    extraParts: _sym([
      // 주익 근부 함재기 삼각 흡입구 페어링
      [[[0.78, 0.22, 2.2], [1.45, 0.08, 1.4], [1.45, -0.22, 1.4], [0.78, -0.26, 2.2]], 0.34, 'intake'],
    ]),
    flames: [0], flameY: 0.0, nozzleR: 0.46, accent: [54, 118, 198],
  });

  // 4) FJ-4B Fury: 두툼한 등쪽 연료동체(레이저백) + 기수 흡입구 + 넓은 함재 후퇴익 + 대면적 미익
  MODELS.fj4b = buildRealisticAirframe({
    noseZ: 6.5, tailZ: -5.8, bodyW: 0.86, topH: 0.92, botH: 0.68, radomeIdx: 0, radomeCol: [38, 42, 48],
    canopy: 'bubble', canopyZF: 3.1, canopyZR: 0.0, canopyW: 0.50, canopyH: 0.54, canopyTint: [154, 196, 220],
    intake: 'none',
    wing: { rx: 0.82, ry: -0.26, span: 6.0, ty: -0.10, rLE: 1.8, tLE: -1.9, tTE: -3.4, rTE: -1.6, thick: 0.15 },
    hstab: { rx: 0.50, ry: 0.14, span: 2.55, ty: 0.10, rLE: -4.0, tLE: -5.4, tTE: -6.3, rTE: -5.6 },
    tailType: 'single', tailH: 3.15, tailZF: -2.4, tailZR: -5.6, tailTipZF: -4.6, tailTipZR: -5.9,
    extraParts: [
      [[[-0.56, 0.36, 6.52], [0.56, 0.36, 6.52], [0.56, -0.46, 6.52], [-0.56, -0.46, 6.52]], 0.26, 'intake'],
      // FJ-4B 특유의 높게 솟은 등쪽 레이저백 페어링
      [[[-0.42, 0.92, 0.0], [0.42, 0.92, 0.0], [0.22, 0.88, -4.2], [-0.22, 0.88, -4.2]], 0.92, 'body'],
    ],
    flames: [0], flameY: -0.04, nozzleR: 0.50, accent: [236, 128, 48],
  });

  // 5) MiG-17F Fresco / J-5: 짧고 통통한 동체 + 기수 흡입구 + 45° 강후퇴 주익 + 높은 T형 수평미익!
  const _mkMig17Model = (accentCol) => buildRealisticAirframe({
    noseZ: 5.5, tailZ: -5.6, bodyW: 0.78, topH: 0.78, botH: 0.68, radomeIdx: 0, radomeCol: [36, 40, 44],
    canopy: 'bubble', canopyZF: 2.6, canopyZR: -0.2, canopyW: 0.46, canopyH: 0.50, canopyTint: [144, 186, 178],
    intake: 'none',
    wing: { rx: 0.74, ry: -0.06, span: 4.9, ty: -0.24, rLE: 1.9, tLE: -2.2, tTE: -3.5, rTE: -1.1, thick: 0.14 },
    hstab: { rx: 0.26, ry: 2.25, span: 2.1, ty: 2.25, rLE: -4.1, tLE: -5.4, tTE: -6.1, rTE: -5.4 },
    tailType: 'single', tailH: 3.25, tailZF: -2.1, tailZR: -5.4, tailTipZF: -4.7, tailTipZR: -5.9,
    extraParts: [
      [[[-0.50, 0.36, 5.52], [0.50, 0.36, 5.52], [0.50, -0.44, 5.52], [-0.50, -0.44, 5.52]], 0.24, 'intake'],
      // 주익 상면 3열 윙 펜스 (MiG-17 시그니처)
      ..._sym([
        [[[2.2, 0.14, 0.1], [2.2, 0.14, -1.6], [2.2, -0.08, -1.6], [2.2, -0.08, 0.1]], 0.78, 'bodyDark'],
        [[[3.5, 0.06, -1.0], [3.5, 0.06, -2.5], [3.5, -0.14, -2.5], [3.5, -0.14, -1.0]], 0.78, 'bodyDark'],
      ]),
    ],
    flames: [0], flameY: 0.0, nozzleR: 0.48, accent: accentCol,
  });
  MODELS.mig17f = _mkMig17Model([206, 46, 46]); // 소련 적성 레드
  MODELS.j5     = _mkMig17Model([228, 174, 42]); // 중국 공군 골드·레드

  // 6) MiG-19P / J-6: 가늘고 긴 쌍발 초음속 동체 + 55° 초강후퇴 주익 + 쌍발 노즐 + 저배치 수평미익
  const _mkMig19Model = (accentCol) => buildRealisticAirframe({
    noseZ: 7.4, tailZ: -6.4, bodyW: 0.84, topH: 0.78, botH: 0.66, radomeIdx: 0, radomeCol: [40, 44, 48],
    canopy: 'bubble', canopyZF: 3.2, canopyZR: 0.2, canopyW: 0.46, canopyH: 0.48, canopyTint: [148, 190, 184],
    intake: 'none',
    wing: { rx: 0.78, ry: -0.04, span: 4.65, ty: -0.26, rLE: 2.2, tLE: -2.9, tTE: -4.1, rTE: -1.4, thick: 0.13 },
    hstab: { rx: 0.54, ry: -0.04, span: 2.3, ty: -0.12, rLE: -4.4, tLE: -6.0, tTE: -6.8, rTE: -6.0 },
    tailType: 'single', tailH: 3.15, tailZF: -2.6, tailZR: -6.2, tailTipZF: -5.4, tailTipZR: -6.6,
    extraParts: [
      [[[-0.52, 0.34, 7.42], [0.52, 0.34, 7.42], [0.52, -0.44, 7.42], [-0.52, -0.44, 7.42]], 0.24, 'intake'],
      // 복부 안정판(벤트럴 핀)
      [[[-0.05, -0.64, -3.4], [0.05, -0.64, -3.4], [0.05, -1.12, -5.8], [-0.05, -1.12, -5.8]], 0.76, 'bodyDark'],
    ],
    flames: [-0.36, 0.36], flameY: -0.02, nozzleR: 0.34, accent: accentCol,
  });
  MODELS.mig19s = _mkMig19Model([210, 48, 48]);
  MODELS.j6     = _mkMig19Model([232, 178, 44]);

  // 7) Hawker Hunter F.6: 유려한 영국식 뾰족한 기수 + 주익 근부 타원 흡입구 + 우아한 후퇴익 + 중상단 수평미익
  MODELS.hunter_f6 = buildRealisticAirframe({
    noseZ: 7.4, tailZ: -6.6, bodyW: 0.76, topH: 0.74, botH: 0.62, radomeIdx: 1, radomeCol: [88, 96, 84],
    canopy: 'bubble', canopyZF: 3.4, canopyZR: 0.4, canopyW: 0.44, canopyH: 0.48, canopyTint: [152, 192, 212],
    intake: 'sideRound', intakeW: 0.38, intakeZF: 2.4, intakeZR: -0.8,
    wing: { rx: 0.74, ry: -0.08, span: 5.3, ty: -0.14, rLE: 2.1, tLE: -1.9, tTE: -3.2, rTE: -1.5, thick: 0.13 },
    hstab: { rx: 0.36, ry: 0.72, span: 2.35, ty: 0.72, rLE: -4.4, tLE: -5.8, tTE: -6.6, rTE: -6.0 },
    tailType: 'single', tailH: 2.90, tailZF: -2.8, tailZR: -6.4, tailTipZF: -5.2, tailTipZR: -6.6,
    extraParts: _sym([
      // 하부 ADEN 30mm 4문 포신 벌지(Sabrinas)
      [[[0.44, -0.58, 3.8], [0.66, -0.64, 3.2], [0.66, -0.64, 0.4], [0.44, -0.58, 0.2]], 0.76, 'bodyDark'],
    ]),
    flames: [0], flameY: 0.0, nozzleR: 0.46, accent: [74, 128, 86],
  });

  // 8) Dassault Mystère IV A: 프랑스식 타원 기수 흡입구 + 넓은 38° 후퇴 저익 + 둥근 수직미익
  MODELS.mystere4 = buildRealisticAirframe({
    noseZ: 6.4, tailZ: -6.0, bodyW: 0.82, topH: 0.78, botH: 0.66, radomeIdx: 0, radomeCol: [56, 60, 68],
    canopy: 'bubble', canopyZF: 2.8, canopyZR: -0.2, canopyW: 0.48, canopyH: 0.50, canopyTint: [158, 192, 218],
    intake: 'none',
    wing: { rx: 0.78, ry: -0.20, span: 5.6, ty: -0.26, rLE: 2.0, tLE: -2.0, tTE: -3.5, rTE: -1.7, thick: 0.14 },
    hstab: { rx: 0.44, ry: 0.36, span: 2.35, ty: 0.36, rLE: -4.2, tLE: -5.6, tTE: -6.4, rTE: -5.8 },
    tailType: 'single', tailH: 2.95, tailZF: -2.4, tailZR: -5.8, tailTipZF: -4.6, tailTipZR: -6.0,
    extraParts: [
      [[[-0.54, 0.34, 6.42], [0.54, 0.34, 6.42], [0.54, -0.44, 6.42], [-0.54, -0.44, 6.42]], 0.26, 'intake'],
    ],
    flames: [0], flameY: 0.0, nozzleR: 0.46, accent: [64, 118, 212],
  });

  // 9) Hawker Sea Hawk FGA.6: 영국 해군 직선익(Straight Wing!) + 쌍발 측면 배기구 + 고배치 수평미익!
  MODELS.sea_hawk = buildRealisticAirframe({
    noseZ: 6.4, tailZ: -6.0, bodyW: 0.80, topH: 0.74, botH: 0.64, radomeIdx: 1, radomeCol: [62, 74, 86],
    canopy: 'bubble', canopyZF: 3.4, canopyZR: 0.6, canopyW: 0.46, canopyH: 0.50, canopyTint: [158, 196, 218],
    intake: 'sideRound', intakeW: 0.42, intakeZF: 2.1, intakeZR: -1.1,
    wing: { rx: 0.78, ry: -0.06, span: 5.95, ty: 0.02, rLE: 1.4, tLE: 0.6, tTE: -1.0, rTE: -1.5, thick: 0.14 },
    hstab: { rx: 0.30, ry: 1.15, span: 2.45, ty: 1.15, rLE: -4.6, tLE: -5.0, tTE: -6.0, rTE: -6.0 },
    tailType: 'single', tailH: 2.65, tailZF: -3.0, tailZR: -5.9, tailTipZF: -4.6, tailTipZR: -6.0,
    extraParts: _sym([
      // Sea Hawk 특유의 주익 후연 양측 분할 제트 배기 페어링
      [[[0.78, 0.16, -1.2], [1.18, 0.08, -1.6], [1.18, -0.18, -1.6], [0.78, -0.20, -1.2]], 0.32, 'intake'],
    ]),
    flames: [[-0.98, -0.04, -1.6], [0.98, -0.04, -1.6]], flameY: -0.04, nozzleR: 0.28, accent: [68, 142, 186],
  });

  // 10) Saab J 29F Tunnan ("날아다니는 술통"): 통통하고 짧은 술통 동체 + 얇은 후퇴 중익 + 높은 붐 꼬리날개!
  MODELS.j29f = buildRealisticAirframe({
    noseZ: 5.2, tailZ: -5.4, bodyW: 1.06, topH: 0.98, botH: 0.86, radomeIdx: 0, radomeCol: [42, 46, 52],
    canopy: 'bubble', canopyZF: 2.6, canopyZR: -0.2, canopyW: 0.54, canopyH: 0.56, canopyTint: [154, 196, 224],
    intake: 'none',
    wing: { rx: 1.02, ry: 0.12, span: 5.4, ty: 0.06, rLE: 1.2, tLE: -1.4, tTE: -2.6, rTE: -1.1, thick: 0.13 },
    hstab: { rx: 0.28, ry: 1.45, span: 2.25, ty: 1.45, rLE: -3.8, tLE: -4.8, tTE: -5.5, rTE: -5.1 },
    tailType: 'single', tailH: 2.95, tailZF: -2.2, tailZR: -5.2, tailTipZF: -4.3, tailTipZR: -5.5,
    extraParts: [
      // Tunnan 특유의 거대한 정면 원형 흡입구
      [[[-0.64, 0.44, 5.22], [0.64, 0.44, 5.22], [0.64, -0.52, 5.22], [-0.64, -0.52, 5.22]], 0.24, 'intake'],
    ],
    flames: [0], flameY: -0.18, nozzleR: 0.48, accent: [232, 198, 52],
  });
  // =========================================================================
  // 신규 4기체 전용 3D 모델 (B-2A Spirit / Su-24MP / F-35A ROKAF / J-15DT)
  // =========================================================================
  // 1) Northrop Grumman B-2A Spirit: 52.4m급 W-톱니 후연 무미익 전익 스텔스 폭격기 + 상부 4발 매립형 S덕트 엔진
  MODELS.b2a = buildRealisticAirframe({
    noseZ: 10.6, tailZ: -10.2, bodyW: 3.4, topH: 1.48, botH: 0.72, radomeIdx: 1, radomeCol: [42, 46, 52],
    stations: [
      [10.6, 0.0,  0.10,  0.10, 0.10, 0.0],
      [7.4,  3.2,  1.28, -0.52, 0.12, 1.8],
      [2.8,  5.6,  1.52, -0.74, 0.12, 3.0],
      [-3.4, 4.8,  1.10, -0.68, 0.08, 2.4],
      [-10.2, 0.0, 0.14,  0.04, 0.08, 0.0],
    ],
    canopy: 'bomber', canopyZF: 8.2, canopyZR: 5.2, canopyW: 1.42, canopyH: 0.52, canopyTint: [34, 44, 58],
    intake: 'none',
    // 대형 33° 후퇴 전익 + 톱니형 후연
    wing: { rx: 3.2, ry: 0.12, span: 24.5, ty: 0.06, rLE: 6.4, tLE: -7.8, tTE: -11.4, rTE: -5.8, thick: 0.42 },
    tailType: 'tailless',
    extraParts: _sym([
      // 상부 매립형 쌍열 S-덕트 엔진 나셀 (좌 2발 · 우 2발)
      [[[2.2, 1.12, 4.2], [5.4, 0.92, 2.4], [5.2, 0.82, -5.8], [2.1, 0.96, -5.8]], 0.88, 'body'],
      [[[2.5, 1.08, 4.1], [4.9, 0.92, 2.7], [4.8, 0.44, 2.7], [2.6, 0.46, 4.1]], 0.24, 'intake'],
      // 등면 매립 배기구 트로프 (저적외선 차폐)
      [[[2.3, 0.92, -5.2], [4.9, 0.84, -5.2], [4.7, 0.62, -7.8], [2.4, 0.66, -7.8]], 0.36, 'nozzle'],
      // B-2A 특유의 W자 톱니형 후연 돌출 삼각 쐐기
      [[[5.6, 0.18, -5.8], [10.6, 0.14, -7.6], [8.2, 0.16, -10.8]], 0.84, 'body'],
      [[[10.6, 0.14, -7.6], [16.2, 0.10, -9.2], [13.6, 0.12, -11.8]], 0.82, 'body'],
    ]),
    noNozzle: true,
    flames: [[-4.1, 0.62, -6.2], [-2.8, 0.62, -6.2], [2.8, 0.62, -6.2], [4.1, 0.62, -6.2]],
    nozzleR: 0.34, accent: [62, 68, 76],
  });

  // 2) Sukhoi Su-24MP Fencer-F: 병렬 복좌 가변익 + 기수 하부 하키스틱 EW 안테나 + 동체 중앙 SPS-5 대형 재밍 포드
  MODELS.su24mp = buildRealisticAirframe({
    noseZ: 11.4, tailZ: -10.8, bodyW: 1.56, topH: 0.82, botH: 0.68, radomeIdx: 1, radomeCol: [210, 214, 218],
    canopy: 'sideBySide', canopyZF: 7.4, canopyZR: 3.6, canopyW: 1.06, canopyH: 0.62, canopyTint: [68, 118, 146],
    intake: 'sideBox', intakeX: 1.18, intakeW: 0.68, intakeH: 0.62, intakeZF: 4.4, intakeZR: -8.6,
    wing: { rx: 1.72, ry: 0.34, span: 2.95, ty: 0.34, rLE: 3.0, tLE: 1.2, tTE: -2.8, rTE: -4.4, thick: 0.16, accent: false },
    hstab: { rx: 1.25, ry: -0.10, span: 4.15, ty: -0.18, rLE: -6.8, tLE: -9.6, tTE: -11.0, rTE: -10.2 },
    tailType: 'single', tailH: 4.05, tailZF: -4.4, tailZR: -10.6, tailTipZF: -9.2, tailTipZR: -11.0,
    extraParts: [
      // 기수 하부 하키스틱형 전자전 블레이드 안테나 (Su-24MP 식별 포인트)
      [[[-0.08, -0.52, 8.6], [0.08, -0.52, 8.6], [0.06, -1.26, 7.6], [-0.06, -1.26, 7.6]], 0.54, 'bodyDark'],
      // 동체 중앙 대형 SPS-5 Fasol 재밍 포드
      [[[-0.36, -0.68, 3.2], [0.36, -0.68, 3.2], [0.42, -1.22, -4.6], [-0.42, -1.22, -4.6]], 0.60, 'bodyDark'],
      ..._sym([
        [[[2.95, -0.02, 0.2], [3.35, -0.02, 0.2], [3.30, -0.44, -2.8], [2.98, -0.44, -2.8]], 0.56, 'bodyDark'],
      ]),
    ],
    flames: [-0.72, 0.72], nozzleR: 0.46, accent: [122, 138, 152],
    rig: {
      swingWing: { pivot: [2.64, 0.34, -0.3], minDeg: 16, maxDeg: 69, defaultDeg: 35, spanLen: 5.15, rootLead: 1.05, rootTrail: 1.75, chordTip: 1.15, tipDy: -0.14, thick: 0.14, accentTip: true },
    },
  });

  // 3) F-35A Freedom Knight (ROKAF): 한국 공군 5세대 스텔스 단발 다목적기 (로우비지 회청 포인트)
  MODELS.f35a_rok = mkF35('a');
  if (MODELS.f35a_rok) MODELS.f35a_rok.accent = [88, 128, 178];

  // 4) Shenyang J-15DT: 중국 해군 4.5세대 CATOBAR 함재 전자전기 (카나드 + 복좌 + 양측 윙팁 고정 대형 EW 포드 + 복부 재밍 포드)
  MODELS.j15dt = mkFlanker({ canard: true, tandem: true, shortStinger: true, accent: [148, 168, 186] });
  if (MODELS.j15dt && Array.isArray(MODELS.j15dt.parts)) {
    const ewPods = [
      // 동체 중앙 하부 대형 광대역 전자전 포드
      [[[-0.34, -0.64, 3.4], [0.34, -0.64, 3.4], [0.38, -1.16, -3.2], [-0.38, -1.16, -3.2]], 0.56, 'bodyDark'],
      ..._sym([
        // 양측 주익 끝단 고정형 대형 원통 EW 포드 (J-15D/DT 핵심 식별점)
        [[[7.35, 0.16, -1.8], [7.88, 0.16, -1.8], [7.88, 0.16, -6.2], [7.35, 0.16, -6.2]], 0.82, 'bodyDark'],
        [[[7.35, -0.22, -6.2], [7.88, -0.22, -6.2], [7.88, -0.22, -1.8], [7.35, -0.22, -1.8]], 0.52, 'bodyDark'],
        [[[7.88, 0.16, -1.8], [7.88, -0.22, -1.8], [7.88, -0.22, -6.2], [7.88, 0.16, -6.2]], 0.68, 'accent'],
      ]),
    ];
    for (const ep of ewPods) MODELS.j15dt.parts.push(ep);
  }

  // ── ★ 정찰기 (RECON) 4종 전용 3D 모델 ──
  // 1) SR-71A Blackbird: 초장형 블렌디드 차인 동체 + 주익 중간 대형 J58 나셀(쇼크콘) + 내측 경사 쌍수직미익
  MODELS.sr71a = buildRealisticAirframe({
    noseZ: 15.8, tailZ: -9.8, bodyW: 1.05, topH: 0.62, botH: 0.44, radomeIdx: 1, radomeCol: [32, 36, 42],
    canopy: 'tandem', canopyZF: 9.2, canopyZR: 5.4, canopyW: 0.62, canopyH: 0.44, canopyTint: [46, 62, 78],
    intake: 'none',
    wing: { rx: 1.05, ry: -0.05, span: 8.6, ty: -0.10, rLE: 3.5, tLE: -5.2, tTE: -9.4, rTE: -9.6, thick: 0.14 },
    hstab: null,
    tailType: 'twin', tailX: 4.15, tailH: 2.85, tailCant: -14 * D2R, tailZF: -4.2, tailZR: -9.4, tailTipZF: -6.8, tailTipZR: -9.5,
    extraParts: [
      ..._sym([
        // 전방 동체 블렌디드 차인(Chine) 스트레이크
        [[[0.62, 0.00, 15.8], [1.45, -0.04, 10.5], [1.72, -0.06, 3.5], [1.05, -0.05, 3.5]], 0.78, 'body'],
        // 주익 중간 대형 원통형 J58-P4 터보램제트 나셀 + 전방 쇼크콘
        [[[3.55, 0.56, 0.6], [4.75, 0.56, 0.6], [4.75, 0.56, -9.6], [3.55, 0.56, -9.6]], 0.72, 'bodyDark'],
        [[[3.55, -0.56, -9.6], [4.75, -0.56, -9.6], [4.75, -0.56, 0.6], [3.55, -0.56, 0.6]], 0.48, 'bodyDark'],
        [[[4.15, 0.00, 2.2], [3.62, 0.48, 0.6], [4.68, 0.48, 0.6]], 0.85, 'accent'],
      ]),
    ],
    flames: [[-4.15, 0.0, -9.7], [4.15, 0.0, -9.7]], nozzleR: 0.62, accent: [175, 42, 42],
  });

  // 2) MiG-25RB Foxbat: 대형 사각 측면 흡입구 + 고익 사다리꼴 주익 + 외측 경사 쌍수직미익 + 정찰 기수
  MODELS.mig25rb = buildRealisticAirframe({
    noseZ: 12.2, tailZ: -7.4, bodyW: 1.55, topH: 0.78, botH: 0.62, radomeIdx: 1, radomeCol: [188, 194, 200],
    canopy: 'bubble', canopyZF: 8.0, canopyZR: 5.0, canopyW: 0.64, canopyH: 0.54, canopyTint: [78, 128, 156],
    intake: 'sideBox', intakeX: 1.48, intakeW: 0.88, intakeH: 0.92, intakeZF: 4.8, intakeZR: -7.2,
    wing: { rx: 1.75, ry: 0.36, span: 7.1, ty: 0.14, rLE: 2.2, tLE: -2.0, tTE: -4.6, rTE: -4.2, thick: 0.16 },
    hstab: { rx: 1.42, ry: -0.08, span: 4.35, ty: -0.14, rLE: -4.8, tLE: -6.9, tTE: -8.0, rTE: -7.2 },
    tailType: 'twin', tailX: 1.42, tailH: 3.15, tailCant: 11 * D2R, tailZF: -3.2, tailZR: -7.2, tailTipZF: -5.6, tailTipZR: -7.4,
    extraParts: [
      // 기수 하부 정찰 카메라 윈도우 페어링
      [[[-0.36, -0.58, 10.2], [0.36, -0.58, 10.2], [0.42, -0.86, 6.2], [-0.42, -0.86, 6.2]], 0.58, 'bodyDark'],
    ],
    flames: [-0.82, 0.82], nozzleR: 0.56, accent: [142, 154, 166],
  });

  // 3) Panavia Tornado GR4A: 가변후퇴익 + 대형 단일 수직미익 + 복부 TIRRS 적외선 정찰 블리스터
  MODELS.tornado_gr4a = buildRealisticAirframe({
    noseZ: 9.4, tailZ: -6.0, bodyW: 1.12, topH: 0.68, botH: 0.58, radomeIdx: 1, radomeCol: [64, 68, 74],
    canopy: 'tandem', canopyZF: 5.8, canopyZR: 2.4, canopyW: 0.68, canopyH: 0.52, canopyTint: [74, 118, 142],
    intake: 'sideBox', intakeX: 1.05, intakeW: 0.58, intakeH: 0.62, intakeZF: 2.8, intakeZR: -5.4,
    wing: { rx: 1.25, ry: 0.28, span: 2.1, ty: 0.28, rLE: 1.8, tLE: 0.3, tTE: -2.6, rTE: -3.4, thick: 0.15, accent: false },
    hstab: { rx: 1.02, ry: -0.06, span: 3.45, ty: -0.10, rLE: -3.8, tLE: -5.4, tTE: -6.2, rTE: -5.7 },
    tailType: 'single', tailH: 3.35, tailZF: -2.0, tailZR: -5.8, tailTipZF: -4.8, tailTipZR: -6.0,
    extraParts: [
      // 동체 하부 TIRRS 적외선 정찰 센서 블리스터
      [[[-0.32, -0.68, 4.4], [0.32, -0.68, 4.4], [0.36, -1.04, 1.4], [-0.36, -1.04, 1.4]], 0.62, 'bodyDark'],
    ],
    flames: [-0.52, 0.52], nozzleR: 0.40, accent: [118, 128, 134],
    rig: {
      swingWing: { pivot: [1.95, 0.28, -0.4], minDeg: 25, maxDeg: 67, defaultDeg: 38, spanLen: 4.4, rootLead: 0.8, rootTrail: 1.4, chordTip: 0.95, tipDy: -0.08, thick: 0.12, accentTip: true },
    },
  });

  // 4) Shenyang J-8FR Finback-B: 초장형 바늘 기수 + 측면 흡입구 + 크롭드 델타 주익 + 대형 단일 미익 + 복부 핀
  MODELS.j8fr = buildRealisticAirframe({
    noseZ: 11.2, tailZ: -6.8, bodyW: 0.96, topH: 0.66, botH: 0.54, radomeIdx: 1, radomeCol: [58, 66, 72],
    canopy: 'bubble', canopyZF: 6.8, canopyZR: 4.2, canopyW: 0.56, canopyH: 0.48, canopyTint: [82, 132, 158],
    intake: 'sideBox', intakeX: 0.96, intakeW: 0.52, intakeH: 0.60, intakeZF: 4.0, intakeZR: -6.2,
    wing: { rx: 1.08, ry: 0.02, span: 5.2, ty: -0.06, rLE: 2.6, tLE: -2.6, tTE: -4.2, rTE: -4.0, thick: 0.14 },
    hstab: { rx: 0.96, ry: -0.04, span: 3.1, ty: -0.10, rLE: -4.6, tLE: -6.0, tTE: -6.8, rTE: -6.4 },
    tailType: 'single', tailH: 2.95, tailZF: -2.8, tailZR: -6.6, tailTipZF: -5.4, tailTipZR: -6.8,
    extraParts: [
      // 복부 대형 안정 핀 + 정찰 카메라 베이
      [[[-0.06, -0.66, -3.2], [0.06, -0.66, -3.2], [0.06, -1.45, -5.8], [-0.06, -1.45, -5.8]], 0.58, 'bodyDark'],
      [[[-0.32, -0.62, 6.2], [0.32, -0.62, 6.2], [0.34, -0.92, 3.0], [-0.34, -0.92, 3.0]], 0.60, 'bodyDark'],
    ],
    flames: [-0.46, 0.46], nozzleR: 0.38, accent: [182, 190, 198],
  });

  // ── ★ F-117A Nighthawk 전용 3D 모델 (다면체 흑색 스텔스 쐐기 동체 + 67.5° 스텔스 델타익 + V-테일 + 플라티푸스 슬릿 배기구) ──
  MODELS.f117a = (() => {
    const parts = [];
    // 1) 다면체 피라미드/쐐기형 중앙 동체 (상부 패싯 + 하부 평탄 복부)
    const nose = [0, -0.08, 10.2];
    const ridgeF = [0, 1.08, 4.6];
    const ridgeM = [0, 1.18, 0.8];
    const ridgeR = [0, 0.72, -4.8];
    const tailC = [0, 0.08, -7.2];
    const chineF = [1.55, -0.10, 4.8];
    const chineM = [2.45, -0.14, 0.4];
    const chineR = [2.15, -0.12, -5.6];
    const bellyF = [0.95, -0.58, 4.6];
    const bellyM = [1.65, -0.62, 0.4];
    const bellyR = [1.35, -0.44, -5.4];

    const halfFacets = [
      // 상부 전면 경사 패싯 (기수 -> 조종석 앞)
      [[nose, ridgeF, chineF], 0.90, 'body'],
      // 상부 조종석 측면 패싯
      [[ridgeF, ridgeM, chineM, chineF], 0.82, 'body'],
      // 상부 후방 경사 패싯
      [[ridgeM, ridgeR, chineR, chineM], 0.74, 'body'],
      // 후방 데크 패싯
      [[ridgeR, tailC, [1.35, 0.02, -6.8], chineR], 0.68, 'bodyDark'],
      // 하부 평탄 복부 (레이더 산란 억제)
      [[nose, chineF, bellyF], 0.42, 'bodyDark'],
      [[chineF, chineM, bellyM, bellyF], 0.40, 'bodyDark'],
      [[chineM, chineR, bellyR, bellyM], 0.38, 'bodyDark'],
      [[bellyF, bellyM, [0, -0.62, 0.4], [0, -0.58, 4.6]], 0.34, 'bodyDark'],
      [[bellyM, bellyR, [0, -0.44, -5.4], [0, -0.62, 0.4]], 0.34, 'bodyDark'],
      // 각진 다면체 유리 캐노피 (금박 코팅 반사)
      [[[0, 1.12, 4.5], [0.58, 0.64, 3.6], [0.64, 0.72, 1.8], [0, 1.22, 1.9]], 0.96, 'canopy'],
      [[[0, 1.12, 4.5], [0, 1.04, 5.9], [0.58, 0.64, 3.6]], 0.98, 'canopy'],
      // 격자(RAM 그리드) 측면 흡입구 포드
      [[[1.15, 0.42, 3.1], [2.05, 0.12, 2.7], [2.15, 0.18, 0.4], [1.22, 0.56, 0.6]], 0.58, 'bodyDark'],
      [[[1.15, 0.42, 3.1], [2.05, 0.12, 2.7], [1.98, -0.08, 2.7], [1.12, 0.14, 3.1]], 0.46, 'accent'],
      // 67.5° 급후퇴 다면체 스텔스 델타 주익 (상/하 패싯)
      [[[1.55, -0.06, 4.6], [6.60, -0.18, -4.4], [6.25, -0.20, -5.6], [2.15, -0.08, -5.5]], 0.78, 'body'],
      [[[2.15, -0.18, -5.5], [6.25, -0.24, -5.6], [6.60, -0.22, -4.4], [1.55, -0.18, 4.6]], 0.42, 'bodyDark'],
      // 전방 주익 상면 패싯 능선
      [[[1.55, -0.06, 4.6], [4.15, 0.06, -0.2], [6.60, -0.18, -4.4]], 0.86, 'body'],
      // 외측 경사 V-테일(Butterfly) 미익
      [[[1.15, 0.24, -4.3], [2.95, 2.08, -6.9], [2.65, 2.04, -7.7], [1.08, 0.14, -6.5]], 0.80, 'body'],
      [[[1.08, 0.14, -6.5], [2.65, 2.04, -7.7], [2.95, 2.08, -6.9], [1.15, 0.24, -4.3]], 0.62, 'bodyDark'],
      // 후방 플라티푸스(오리너구리) 평면 슬릿 배기구
      [[[0.45, 0.16, -6.4], [1.65, 0.12, -6.6], [1.65, -0.06, -6.9], [0.45, -0.04, -6.7]], 0.36, 'accent'],
    ];
    for (const f of _sym(halfFacets)) parts.push(f);
    // 기수 하부 DLIR/FLIR 광학 터렛 창
    parts.push([[[ -0.24, -0.44, 6.2 ], [ 0.24, -0.44, 6.2 ], [ 0.28, -0.58, 4.9 ], [ -0.28, -0.58, 4.9 ]], 0.82, 'canopy']);
    return {
      parts,
      flames: [[-1.05, 0.04, -6.85], [1.05, 0.04, -6.85]],
      nozzleR: 0.26,
      accent: [52, 56, 66],
      noAbFlame: true,
    };
  })();

  // 헬기 다면체 박스 헬퍼 (중심 cx,cy,cz, 반폭 hx,hy,hz)
  const _hBox = (cx, cy, cz, hx, hy, hz, tag) => {
    const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy, z0 = cz - hz, z1 = cz + hz;
    return [
      [[[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 0.94, tag || 'body'],
      [[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0.54, 'bodyDark'],
      [[[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]], 0.78, tag || 'body'],
      [[[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], 0.72, tag || 'body'],
      [[[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]], 0.86, tag || 'body'],
      [[[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]], 0.60, 'bodyDark'],
    ];
  };
  const _hSym = (arr) => {
    const out = [];
    for (const [pts, sh, tag] of arr) {
      out.push([pts, sh, tag]);
      out.push([pts.map(([x, y, z]) => [-x, y, z]).reverse(), sh * 0.94, tag]);
    }
    return out;
  };

  // ── 1) AH-64E Apache Guardian (협폭 직렬 복좌 · 롱보우 마스트 레이더 · M230 체인건 · 4엽 로터) ──
  MODELS.ah64e = (() => {
    const parts = [
      ..._hBox(0, 0.05, 0.5, 0.68, 0.62, 2.55, 'body'),       // 중앙 동체
      ..._hBox(0, 0.12, -4.4, 0.24, 0.30, 2.85, 'body'),      // 테일 붐
      ..._hBox(0, -0.35, 3.65, 0.42, 0.32, 0.95, 'bodyDark'), // 기수 TADS/PNVS 센서부
      ..._hBox(0, -0.82, 2.75, 0.14, 0.14, 0.85, 'accent'),   // 기수 하단 M230 30mm 체인건
      ..._hBox(0, 0.95, 0.15, 0.24, 0.50, 0.24, 'accent'),    // 로터 마스트
      ..._hBox(0, 1.88, 0.15, 0.56, 0.26, 0.56, 'accent'),    // 마스트 상단 AN/APG-78 롱보우 레이더 돔
      ..._hBox(0, 0.92, -7.05, 0.12, 1.05, 0.52, 'body'),     // 수직 테일 핀
      ..._hBox(0, 0.28, -6.95, 1.45, 0.08, 0.36, 'body'),     // 수평 안정판
    ];
    // 직렬 복좌 각진 캐노피
    parts.push(
      [[[-0.52, 0.66, 2.8], [0.52, 0.66, 2.8], [0.58, 1.08, 1.5], [-0.58, 1.08, 1.5]], 0.90, 'canopy'],
      [[[-0.58, 1.08, 1.5], [0.58, 1.08, 1.5], [0.54, 0.72, -0.2], [-0.54, 0.72, -0.2]], 0.82, 'canopy'],
    );
    const half = [
      ..._hBox(0.95, 0.38, -0.4, 0.36, 0.34, 1.55, 'bodyDark'), // 좌/우 T700 엔진 나셀
      ..._hBox(0.92, -0.22, 1.45, 0.32, 0.26, 1.30, 'body'),    // 측면 에이비오닉스 스폰슨
      // 스텁 윙 + 익단 Stinger 레일
      [[[0.68, 0.06, 0.85], [2.75, -0.18, 0.45], [2.75, -0.22, -0.45], [0.68, -0.02, -0.65]], 0.86, 'body'],
      [[[0.68, -0.02, -0.65], [2.75, -0.22, -0.45], [2.75, -0.18, 0.45], [0.68, 0.06, 0.85]], 0.58, 'bodyDark'],
      ..._hBox(1.55, -0.34, 0.05, 0.14, 0.18, 0.65, 'accent'),  // 내측 파일런
      ..._hBox(2.28, -0.38, 0.02, 0.14, 0.18, 0.65, 'accent'),  // 외측 파일런
      ..._hBox(1.05, -0.78, 1.30, 0.16, 0.24, 0.32, 'accent'),  // 메인 랜딩기어 차륜
    ];
    for (const f of _hSym(half)) parts.push(f);
    return {
      parts, flames: [], noNozzle: true, noAbFlame: true,
      accent: [56, 62, 52],
      mainRotors: [{ pos: [0, 1.52, 0.15], radius: 6.4, blades: 4, dir: 1 }],
      tailRotors: [{ pos: [-0.34, 1.45, -7.15], radius: 1.32, blades: 4, dir: 1 }],
    };
  })();

  // ── 2) UH-60M Black Hawk (저피탐 각진 수송 동체 · ESSS 스텁윙 · 경사 테일로터 · 4엽 로터) ──
  MODELS.uh60m = (() => {
    const parts = [
      ..._hBox(0, 0.08, 0.45, 1.05, 0.78, 3.05, 'body'),      // 메인 수송 동체
      ..._hBox(0, -0.12, 4.05, 0.78, 0.46, 0.82, 'body'),     // 각진 기수부
      ..._hBox(0, 0.18, -4.85, 0.30, 0.34, 2.75, 'body'),     // 테일 붐
      ..._hBox(0, 1.06, 0.25, 0.28, 0.42, 0.28, 'accent'),    // 메인 로터 마스트
      ..._hBox(0, 1.05, -7.35, 0.14, 1.15, 0.56, 'body'),     // 후방 수직 핀
      ..._hBox(0, 0.24, -7.25, 1.95, 0.09, 0.42, 'body'),     // 대형 저익 스태빌레이터
    ];
    parts.push(
      [[[-0.86, 0.34, 4.15], [0.86, 0.34, 4.15], [0.95, 0.86, 2.85], [-0.95, 0.86, 2.85]], 0.88, 'canopy'],
    );
    const half = [
      ..._hBox(0.76, 0.86, -0.45, 0.38, 0.32, 1.55, 'bodyDark'), // 상단 T700 엔진 페어링
      ..._hBox(1.55, 0.18, 0.35, 0.62, 0.10, 0.45, 'body'),      // ESSS 스텁 윙
      ..._hBox(1.78, -0.08, 0.35, 0.16, 0.20, 0.68, 'accent'),   // ESSS 무장 파일런
      ..._hBox(1.18, -0.78, 1.55, 0.18, 0.26, 0.34, 'accent'),   // 전방 랜딩기어
    ];
    for (const f of _hSym(half)) parts.push(f);
    return {
      parts, flames: [], noNozzle: true, noAbFlame: true,
      accent: [52, 58, 56],
      mainRotors: [{ pos: [0, 1.54, 0.25], radius: 7.0, blades: 4, dir: 1 }],
      tailRotors: [{ pos: [0.36, 1.58, -7.45], radius: 1.50, blades: 4, dir: 1, tiltDeg: 18 }],
    };
  })();

  // ── CH-53K King Stallion (넓은 화물 동체 · 3발 엔진 · 7엽 로터 · 스폰슨 · 후방 램프 · 급유 프로브) ──
  MODELS.ch53k = (() => {
    const parts = [
      ..._hBox(0, 0.10, 0.20, 1.45, 1.10, 4.60, 'body'),       // 대형 화물 동체
      ..._hBox(0, -0.05, 5.45, 1.12, 0.78, 0.85, 'body'),      // 넓은 기수
      ..._hBox(0, -0.35, -4.95, 1.05, 0.34, 0.95, 'bodyDark'), // 후방 적재 램프
      ..._hBox(0, 0.72, -7.10, 0.42, 0.42, 2.70, 'body'),      // 위로 꺾인 테일 붐
      ..._hBox(0, 1.95, -9.55, 0.16, 1.45, 0.66, 'body'),      // 테일 파일런
      ..._hBox(-0.95, 2.45, -9.60, 0.95, 0.08, 0.38, 'body'),  // 수평 안정판
      ..._hBox(0, 1.62, 0.30, 0.55, 0.62, 0.55, 'accent'),     // 로터 마스트
      ..._hBox(0, 1.55, -1.85, 0.52, 0.42, 1.55, 'bodyDark'),  // 중앙 3번 T408 엔진
      ..._hBox(1.35, 0.55, 6.55, 0.08, 0.08, 1.55, 'accent'),  // 우현 공중급유 프로브
    ];
    parts.push(
      [[[-1.02, 0.42, 6.15], [1.02, 0.42, 6.15], [1.24, 1.20, 4.55], [-1.24, 1.20, 4.55]], 0.88, 'canopy'],
    );
    const half = [
      ..._hBox(1.35, 1.32, -0.15, 0.46, 0.46, 1.75, 'bodyDark'), // 좌 · 우 T408 엔진 나셀
      ..._hBox(2.05, -0.55, -0.60, 0.55, 0.52, 2.20, 'body'),    // 연료 스폰슨
      ..._hBox(2.05, -1.35, -0.90, 0.24, 0.34, 0.40, 'accent'),  // 주 랜딩기어
      ..._hBox(1.55, 0.25, 3.10, 0.20, 0.14, 0.30, 'accent'),    // 도어 총좌 GAU-21
    ];
    for (const f of _hSym(half)) parts.push(f);
    return {
      parts, flames: [], noNozzle: true, noAbFlame: true,
      accent: [74, 80, 86],
      mainRotors: [{ pos: [0, 2.35, 0.30], radius: 10.3, blades: 7, dir: 1 }],
      tailRotors: [{ pos: [0.52, 2.35, -9.75], radius: 2.45, blades: 4, dir: 1, tiltDeg: 20 }],
    };
  })();
  // ── 3) Ka-52 Alligator (병렬 복좌 악어 기수 · 동축반전 상하 3엽 로터 · 테일로터 없음 · 6스테이션 스텁윙) ──
  MODELS.ka52 = (() => {
    const parts = [
      ..._hBox(0, 0.08, 0.65, 0.96, 0.66, 2.45, 'body'),      // 병렬 복좌 동체
      ..._hBox(0, -0.10, 3.65, 0.72, 0.44, 0.85, 'bodyDark'), // 아르발레트-52 기수 레이돔
      ..._hBox(0, -0.58, 3.45, 0.26, 0.22, 0.26, 'canopy'),   // 하부 GOES-451 광학 볼
      ..._hBox(0, 0.18, -3.75, 0.32, 0.38, 2.35, 'body'),     // 짧은 후방 테일 붐
      ..._hBox(0, 1.25, 0.25, 0.22, 0.85, 0.22, 'accent'),    // 높은 동축반전 이중 마스트
      ..._hBox(0, 1.05, -5.85, 0.12, 1.18, 0.68, 'body'),     // 후퇴 수직 미익
      ..._hBox(0, 0.45, -5.25, 1.55, 0.08, 0.38, 'body'),     // 수평 안정판
      ..._hBox(0.88, -0.32, 1.65, 0.14, 0.14, 1.15, 'accent'),// 우현 2A42 30mm 기관포
    ];
    parts.push(
      [[[-0.84, 0.38, 3.15], [0.84, 0.38, 3.15], [0.90, 0.94, 1.55], [-0.90, 0.94, 1.55]], 0.90, 'canopy'],
      [[[-0.90, 0.94, 1.55], [0.90, 0.94, 1.55], [0.82, 0.76, 0.25], [-0.82, 0.76, 0.25]], 0.82, 'canopy'],
    );
    const half = [
      ..._hBox(1.06, 0.44, -0.35, 0.36, 0.34, 1.50, 'bodyDark'), // VK-2500 측면 나셀
      [[[0.92, 0.16, 0.65], [3.35, -0.22, 0.20], [3.35, -0.26, -0.65], [0.92, 0.08, -0.85]], 0.86, 'body'],
      [[[0.92, 0.08, -0.85], [3.35, -0.26, -0.65], [3.35, -0.22, 0.20], [0.92, 0.16, 0.65]], 0.58, 'bodyDark'],
      ..._hBox(1.55, -0.26, -0.15, 0.14, 0.16, 0.62, 'accent'),
      ..._hBox(2.45, -0.36, -0.20, 0.14, 0.16, 0.62, 'accent'),
      ..._hBox(1.55, 0.45, -5.25, 0.06, 0.42, 0.34, 'body'),     // 수평미익 익단 수직판
    ];
    for (const f of _hSym(half)) parts.push(f);
    return {
      parts, flames: [], noNozzle: true, noAbFlame: true,
      accent: [44, 52, 54],
      mainRotors: [
        { pos: [0, 1.52, 0.25], radius: 6.3, blades: 3, dir: 1 },
        { pos: [0, 2.26, 0.25], radius: 6.3, blades: 3, dir: -1 },
      ],
      tailRotors: [],
    };
  })();

  // ── 4) Mi-8AMTSh Terminator (대형 5엽 로터 · 넓은 수송 동체 · 양측 아우트리거 · 3엽 테일로터) ──
  MODELS.mi8amtsh = (() => {
    const parts = [
      ..._hBox(0, 0.14, 0.55, 1.25, 1.02, 3.65, 'body'),      // 대형 화물·병력 수송 동체
      ..._hBox(0, -0.05, 4.65, 0.96, 0.68, 0.78, 'body'),     // 돌고래형 전면 기수
      ..._hBox(0, 0.48, -5.45, 0.32, 0.36, 2.95, 'body'),     // 긴 원통 테일 붐
      ..._hBox(0, 1.24, 1.15, 0.78, 0.42, 1.65, 'bodyDark'),  // 상부 쌍발 VK-2500 엔진 하우징
      ..._hBox(0, 1.64, 0.35, 0.28, 0.38, 0.28, 'accent'),    // 메인 로터 마스트
      ..._hBox(0, 1.38, -8.15, 0.14, 1.18, 0.55, 'body'),     // 테일 파일런
      ..._hBox(0, 0.58, -6.95, 1.35, 0.08, 0.32, 'body'),     // 테일 붐 수평 안정판
      ..._hBox(0, -1.05, 3.65, 0.20, 0.28, 0.34, 'accent'),   // 전방 복륜 랜딩기어
    ];
    parts.push(
      [[[-0.95, 0.32, 5.10], [0.95, 0.32, 5.10], [1.12, 1.05, 3.65], [-1.12, 1.05, 3.65]], 0.88, 'canopy'],
    );
    const half = [
      ..._hBox(1.88, -0.18, 0.55, 0.78, 0.08, 0.30, 'accent'), // 측면 무장 아우트리거 트러스
      ..._hBox(1.62, -0.44, 0.55, 0.16, 0.20, 0.72, 'accent'), // 내측 로켓/포드 파일런
      ..._hBox(2.38, -0.44, 0.55, 0.16, 0.20, 0.72, 'accent'), // 외측 파일런
      ..._hBox(1.38, -0.82, 0.95, 0.22, 0.30, 0.44, 'bodyDark'), // 측면 외부 연료탱크/메인기어
    ];
    for (const f of _hSym(half)) parts.push(f);
    return {
      parts, flames: [], noNozzle: true, noAbFlame: true,
      accent: [62, 68, 56],
      mainRotors: [{ pos: [0, 2.02, 0.35], radius: 8.2, blades: 5, dir: 1 }],
      tailRotors: [{ pos: [-0.36, 1.98, -8.25], radius: 1.72, blades: 3, dir: 1 }],
    };
  })();

  // ── 5) Z-10ME (다면체 협폭 스텔스 직렬 동체 · 마스트 MMW 레이더 · 5엽 메인 로터 · PX-10A 23mm) ──
  MODELS.z10me = (() => {
    const parts = [
      ..._hBox(0, 0.06, 0.55, 0.62, 0.58, 2.55, 'body'),      // 날렵한 협폭 직렬 동체
      ..._hBox(0, -0.18, 3.65, 0.40, 0.34, 0.85, 'bodyDark'), // 기수 YH-96 광학·레이저 포드
      ..._hBox(0, -0.74, 3.05, 0.12, 0.12, 0.82, 'accent'),   // 기수 하단 PX-10A 23mm 기관포
      ..._hBox(0, 0.16, -4.25, 0.22, 0.28, 2.70, 'body'),     // 다면체 테일 붐
      ..._hBox(0, 0.98, 0.20, 0.22, 0.48, 0.22, 'accent'),    // 메인 로터 마스트
      ..._hBox(0, 1.84, 0.20, 0.44, 0.24, 0.44, 'accent'),    // 마스트 상단 MMW 레이더 돔
      ..._hBox(0, 0.90, -6.75, 0.11, 1.02, 0.50, 'body'),     // 수직 테일 핀
      ..._hBox(0, 0.28, -5.65, 1.38, 0.07, 0.34, 'body'),     // 수평 안정판
    ];
    parts.push(
      [[[-0.48, 0.60, 2.85], [0.48, 0.60, 2.85], [0.54, 1.04, 1.45], [-0.54, 1.04, 1.45]], 0.90, 'canopy'],
      [[[-0.54, 1.04, 1.45], [0.54, 1.04, 1.45], [0.50, 0.72, -0.15], [-0.50, 0.72, -0.15]], 0.82, 'canopy'],
    );
    const half = [
      ..._hBox(0.84, 0.38, -0.45, 0.30, 0.30, 1.45, 'bodyDark'), // 상향 IR 억제 WZ-9G 엔진 나셀
      [[[0.62, 0.08, 0.72], [2.58, -0.14, 0.35], [2.58, -0.18, -0.45], [0.62, 0.00, -0.62]], 0.86, 'body'],
      [[[0.62, 0.00, -0.62], [2.58, -0.18, -0.45], [2.58, -0.14, 0.35], [0.62, 0.08, 0.72]], 0.58, 'bodyDark'],
      ..._hBox(1.42, -0.30, -0.05, 0.13, 0.16, 0.62, 'accent'),
      ..._hBox(2.15, -0.34, -0.08, 0.13, 0.16, 0.62, 'accent'),
      ..._hBox(0.95, -0.72, 1.35, 0.15, 0.22, 0.30, 'accent'),
    ];
    for (const f of _hSym(half)) parts.push(f);
    return {
      parts, flames: [], noNozzle: true, noAbFlame: true,
      accent: [44, 48, 52],
      mainRotors: [{ pos: [0, 1.50, 0.20], radius: 6.1, blades: 5, dir: 1 }],
      tailRotors: [{ pos: [-0.30, 1.38, -6.85], radius: 1.28, blades: 4, dir: 1 }],
    };
  })();

  // ── 6) Z-20 (5엽 복합재 로터 · 각진 유틸리티 동체 · 탈부착 스텁윙 · 경사 테일로터) ──
  MODELS.z20 = (() => {
    const parts = [
      ..._hBox(0, 0.08, 0.45, 1.04, 0.78, 3.00, 'body'),      // 유틸리티 수송 동체
      ..._hBox(0, -0.10, 4.00, 0.76, 0.46, 0.80, 'body'),     // 매끄러운 경사 기수부
      ..._hBox(0, 0.18, -4.80, 0.28, 0.34, 2.70, 'body'),     // 테일 붐
      ..._hBox(0, 1.06, 0.25, 0.26, 0.42, 0.26, 'accent'),    // 메인 로터 마스트
      ..._hBox(0, 1.05, -7.28, 0.14, 1.12, 0.54, 'body'),     // 수직 테일 핀
      ..._hBox(0, 0.26, -7.18, 1.88, 0.09, 0.40, 'body'),     // 수평 안정판
    ];
    parts.push(
      [[[-0.84, 0.34, 4.10], [0.84, 0.34, 4.10], [0.94, 0.86, 2.80], [-0.94, 0.86, 2.80]], 0.88, 'canopy'],
    );
    const half = [
      ..._hBox(0.75, 0.88, -0.40, 0.36, 0.32, 1.52, 'bodyDark'), // 상단 WZ-10 쌍발 엔진 하우징
      ..._hBox(1.62, 0.16, 0.35, 0.68, 0.09, 0.44, 'body'),      // 탈부착 스텁 윙
      ..._hBox(1.55, -0.10, 0.35, 0.15, 0.18, 0.64, 'accent'),   // 내측 무장 파일런
      ..._hBox(2.15, -0.10, 0.35, 0.13, 0.16, 0.56, 'accent'),   // 외측 자위 레일
      ..._hBox(1.16, -0.78, 1.55, 0.18, 0.26, 0.34, 'accent'),   // 메인 랜딩기어
    ];
    for (const f of _hSym(half)) parts.push(f);
    return {
      parts, flames: [], noNozzle: true, noAbFlame: true,
      accent: [42, 48, 52],
      mainRotors: [{ pos: [0, 1.54, 0.25], radius: 6.9, blades: 5, dir: 1 }],
      tailRotors: [{ pos: [0.34, 1.55, -7.38], radius: 1.48, blades: 4, dir: 1, tiltDeg: 18 }],
    };
  })();
})();
