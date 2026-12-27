// [render/aircraft_rig.js] 실시간 3D 기체 가동 파츠(VTOL/STOVL · TVC 가변 노즐/화염 · 가변후퇴익 · 에어브레이크 · 랜딩기어 · 역추력) 관절 합성 엔진
(function () {
  const DEG = Math.PI / 180;
  const _clamp = (v, lo, hi) => (v < lo ? lo : (v > hi ? hi : v));

  function _cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
  }
  function _norm(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function _makeBasis(dir) {
    const ez = _norm(dir);
    const upRef = Math.abs(ez[1]) > 0.94 ? [0, 0, -1] : [0, 1, 0];
    const ex = _norm(_cross(upRef, ez));
    const ey = _norm(_cross(ez, ex));
    return { ex, ey, ez };
  }
  function _pt(origin, basis, u, v, w) {
    return [
      origin[0] + basis.ex[0] * u + basis.ey[0] * v + basis.ez[0] * w,
      origin[1] + basis.ex[1] * u + basis.ey[1] * v + basis.ez[1] * w,
      origin[2] + basis.ex[2] * u + basis.ey[2] * v + basis.ez[2] * w,
    ];
  }

  // 1) 방향 벡터 기반 입체 회전 노즐 폴리곤 생성 (round / tvc2d / paddles3 / pegasus)
  function pushOrientedNozzle(parts, pivot, dir, r, len, style, isHot) {
    const b = _makeBasis(dir);
    const w0 = 0;
    const w1 = len;
    if (style === 'tvc2d') {
      const hw0 = r * 1.24, hh0 = r * 0.68;
      const hw1 = r * 1.08, hh1 = r * 0.50;
      const p = (u, v, w) => _pt(pivot, b, u, v, w);
      // 상·하 가변 패들 + 좌·우 측판 + 어두운 내부 배기구
      parts.push([[p(-hw0, hh0, w0), p(hw0, hh0, w0), p(hw1, hh1, w1), p(-hw1, hh1, w1)], 0.90, 'nozzle']);
      parts.push([[p(-hw0, -hh0, w0), p(-hw1, -hh1, w1), p(hw1, -hh1, w1), p(hw0, -hh0, w0)], 0.62, 'nozzle']);
      parts.push([[p(hw0, hh0, w0), p(hw0, -hh0, w0), p(hw1, -hh1, w1), p(hw1, hh1, w1)], 0.78, 'nozzle']);
      parts.push([[p(-hw0, -hh0, w0), p(-hw0, hh0, w0), p(-hw1, hh1, w1), p(-hw1, -hh1, w1)], 0.78, 'nozzle']);
      parts.push([[p(-hw1 * 0.9, hh1 * 0.85, w1), p(hw1 * 0.9, hh1 * 0.85, w1), p(hw1 * 0.9, -hh1 * 0.85, w1), p(-hw1 * 0.9, -hh1 * 0.85, w1)], isHot ? 0.52 : 0.34, 'intake']);
      return;
    }

    const segs = style === 'pegasus' ? 6 : 6;
    const r0 = r * (style === 'pegasus' ? 1.12 : 1.08);
    const r1 = r * (style === 'pegasus' ? 0.92 : 0.84);
    const backPts = [];
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      parts.push([
        [
          _pt(pivot, b, c0 * r0, s0 * r0, w0),
          _pt(pivot, b, c1 * r0, s1 * r0, w0),
          _pt(pivot, b, c1 * r1, s1 * r1, w1),
          _pt(pivot, b, c0 * r1, s0 * r1, w1),
        ],
        0.78 + 0.14 * s0,
        style === 'pegasus' ? 'bodyDark' : 'nozzle',
      ]);
      backPts.push(_pt(pivot, b, c0 * r1 * 0.88, s0 * r1 * 0.88, w1));
    }
    parts.push([backPts, isHot ? 0.48 : 0.32, 'intake']);

    // X-2 신신 고유 3엽 외장 탄소복합재 추력편향 패들
    if (style === 'paddles3') {
      const pLen = len * 0.62;
      for (let i = 0; i < 3; i++) {
        const ang = (i * 120 + 30) * DEG;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const tx = -sa, ty = ca;
        const hw = r * 0.34;
        const rBase = r1 * 1.04;
        const rTip = r1 * 0.88;
        parts.push([
          [
            _pt(pivot, b, ca * rBase - tx * hw, sa * rBase - ty * hw, w1 * 0.82),
            _pt(pivot, b, ca * rBase + tx * hw, sa * rBase + ty * hw, w1 * 0.82),
            _pt(pivot, b, ca * rTip + tx * hw * 0.78, sa * rTip + ty * hw * 0.78, w1 + pLen),
            _pt(pivot, b, ca * rTip - tx * hw * 0.78, sa * rTip - ty * hw * 0.78, w1 + pLen),
          ],
          0.86,
          'nozzle',
        ]);
      }
    }

    // 페가수스 노즐 특유의 후방 배기 유도 베인(Cascade Louver)
    if (style === 'pegasus') {
      parts.push([
        [
          _pt(pivot, b, -r1 * 0.86, 0.04, w1 * 0.94),
          _pt(pivot, b, r1 * 0.86, 0.04, w1 * 0.94),
          _pt(pivot, b, r1 * 0.82, -0.05, w1 * 1.08),
          _pt(pivot, b, -r1 * 0.82, -0.05, w1 * 1.08),
        ],
        0.74,
        'nozzle',
      ]);
    }
  }

  // 2) 후방 경첩 등면 리프트팬 / 리프트제트 도어 + 내부 흡입 덕트 (F-35B · Yak-38M · Yak-141)
  function pushRearHingedLiftDoor(parts, door, openFrac, isLiftFan) {
    const w = door.w, y = door.y, zF = door.zF, zR = door.zR;
    const L = zF - zR;
    const ang = _clamp(openFrac, 0, 1) * 54 * DEG;
    const ca = Math.cos(ang), sa = Math.sin(ang);

    // 개방 시 내부 암부 리프트팬/리프트제트 베이 및 팬 로터 허브 노출
    if (openFrac > 0.03) {
      const inset = 0.88;
      parts.push([
        [[-w * inset, y - 0.03, zF - 0.10], [w * inset, y - 0.03, zF - 0.10], [w * inset, y - 0.03, zR + 0.10], [-w * inset, y - 0.03, zR + 0.10]],
        0.30,
        'intake',
      ]);
      if (isLiftFan) {
        const zC = (zF + zR) * 0.5;
        const fr = w * 0.72;
        parts.push([
          [[-fr * 0.22, y + 0.01, zC + fr], [fr * 0.22, y + 0.01, zC + fr], [fr * 0.22, y + 0.01, zC - fr], [-fr * 0.22, y + 0.01, zC - fr]],
          0.74,
          'nozzle',
        ]);
        parts.push([
          [[-fr, y + 0.01, zC + fr * 0.22], [fr, y + 0.01, zC + fr * 0.22], [fr, y + 0.01, zC - fr * 0.22], [-fr, y + 0.01, zC - fr * 0.22]],
          0.74,
          'nozzle',
        ]);
      } else {
        // 야크 듀얼 리프트제트 원형 흡기구 링 2개
        for (const fz of [zR + L * 0.30, zR + L * 0.72]) {
          const rr = w * 0.58;
          parts.push([
            [[-rr, y + 0.01, fz + rr], [rr, y + 0.01, fz + rr], [rr, y + 0.01, fz - rr], [-rr, y + 0.01, fz - rr]],
            0.66,
            'nozzle',
          ]);
        }
      }
    }

    // 경첩 회전 도어 패널 (후방 zR 기준 경첩 -> 전방 zF가 위로 들림)
    const frontY = y + L * sa;
    const frontZ = zR + L * ca;
    const th = 0.07;
    parts.push([
      [[-w, frontY + th, frontZ], [w, frontY + th, frontZ], [w * 0.96, y + th, zR], [-w * 0.96, y + th, zR]],
      0.92,
      'body',
    ]);
    parts.push([
      [[-w, frontY, frontZ], [-w * 0.96, y, zR], [w * 0.96, y, zR], [w, frontY, frontZ]],
      0.66,
      'bodyDark',
    ]);
    // 개방 시 도어 양옆 유압 링크
    if (openFrac > 0.10) {
      const mZ = zR + L * 0.55 * ca;
      const mY = y + L * 0.55 * sa;
      for (const sgn of [-1, 1]) {
        const sx = sgn * w * 0.78;
        parts.push([
          [[sx - 0.04, y, zR + L * 0.50], [sx + 0.04, y, zR + L * 0.50], [sx + 0.04, mY, mZ], [sx - 0.04, mY, mZ]],
          0.72,
          'nozzle',
        ]);
      }
    }
  }

  // 3) VTOL / STOVL 기종별 고유 추진 구조 합성
  function buildVtolRig(parts, plumes, a, M, vtol) {
    const viffDeg = _clamp(a.viffAngle || 0, 0, vtol.maxDeg || 95);
    const viffRad = viffDeg * DEG;
    const thr = a.thr != null ? a.thr : (a.ab ? 1.0 : 0.65);
    const isHot = !!(a.ab || thr > 0.65 || viffDeg > 8);
    const openFrac = _clamp(viffDeg / 28, 0, 1);

    if (vtol.type === 'harrier') {
      // 해리어: 동체 중앙 하단 좌우 4개 페가수스 회전 노즐 (전방 냉기 팬 2 + 후방 고온 배기 2)
      const dy = -Math.sin(viffRad);
      const dz = -Math.cos(viffRad);
      const emitPlume = !!(a.ab || thr > 0.42 || viffDeg > 6);
      const pScale = 0.65 + 0.55 * _clamp(thr, 0.3, 1.0) + (a.ab ? 0.25 : 0);

      for (const sgn of [-1, 1]) {
        // 전방 저온 팬 노즐 (살짝 외측 경사)
        const dirF = _norm([sgn * 0.14, dy, dz]);
        const pivF = [sgn * vtol.front.x, vtol.front.y, vtol.front.z];
        pushOrientedNozzle(parts, pivF, dirF, vtol.front.r, 0.96, 'pegasus', false);
        if (emitPlume) {
          const origF = [pivF[0] + dirF[0] * 0.92, pivF[1] + dirF[1] * 0.92, pivF[2] + dirF[2] * 0.92];
          plumes.push({ origin: origF, dir: dirF, r: vtol.front.r * 0.78, len: (2.6 + viffDeg * 0.024) * pScale, kind: 'jetCold' });
        }

        // 후방 고온 배기 노즐
        const dirR = _norm([sgn * 0.10, dy, dz]);
        const pivR = [sgn * vtol.rear.x, vtol.rear.y, vtol.rear.z];
        pushOrientedNozzle(parts, pivR, dirR, vtol.rear.r, 0.98, 'pegasus', isHot);
        if (emitPlume) {
          const origR = [pivR[0] + dirR[0] * 0.94, pivR[1] + dirR[1] * 0.94, pivR[2] + dirR[2] * 0.94];
          plumes.push({ origin: origR, dir: dirR, r: vtol.rear.r * 0.84, len: (3.4 + viffDeg * 0.028) * pScale, kind: 'jetHot' });
        }
      }
      return true;
    }

    if (vtol.type === 'f35b') {
      // F-35B: 등면 리프트팬 도어 개방 + 복부 리프트팬 수직 냉기 기둥 + 양익 롤포스트 + 후방 3BSD 가변 주노즐
      pushRearHingedLiftDoor(parts, vtol.door, openFrac, true);
      const botY = -(M.dims ? M.dims.botH : 0.62);

      // 복부 리프트팬 하부 도어 및 수직 추력 기둥
      if (openFrac > 0.10) {
        const bw = 0.64;
        const fz = vtol.fanZ;
        parts.push([[[-bw, botY - 0.02, fz + 0.9], [bw, botY - 0.02, fz + 0.9], [bw, botY - 0.02, fz - 0.9], [-bw, botY - 0.02, fz - 0.9]], 0.30, 'intake']);
        for (const sgn of [-1, 1]) {
          const dAng = openFrac * 78 * DEG;
          parts.push([
            [
              [sgn * bw, botY, fz + 0.9],
              [sgn * (bw + 0.56 * Math.cos(dAng)), botY - 0.56 * Math.sin(dAng), fz + 0.9],
              [sgn * (bw + 0.56 * Math.cos(dAng)), botY - 0.56 * Math.sin(dAng), fz - 0.9],
              [sgn * bw, botY, fz - 0.9],
            ],
            0.68,
            'bodyDark',
          ]);
        }
        if (thr > 0.25 || a.ab || viffDeg > 12) {
          plumes.push({
            origin: [0, botY - 0.05, fz],
            dir: [0, -1, -0.05 * (1 - openFrac)],
            r: 0.64 * (0.65 + 0.35 * openFrac),
            len: (3.8 + 2.8 * openFrac) * (0.7 + 0.35 * thr),
            kind: 'jetCold',
          });
          // 좌우 주익 하부 롤 포스트(Roll-Post) 균형 제어 노즐 분사
          if (openFrac > 0.25) {
            const rp = vtol.rollPost;
            for (const sgn of [-1, 1]) {
              plumes.push({
                origin: [sgn * rp.x, rp.y, rp.z],
                dir: [0, -1, 0],
                r: 0.22,
                len: (2.2 + 1.5 * openFrac) * (0.65 + 0.35 * thr),
                kind: 'jetCold',
              });
            }
          }
        }
      }

      // 후방 3베어링 회전 덕트(3BSD) 2단 굴절 주노즐
      const nz = vtol.nozzle;
      const halfDir = [0, -Math.sin(viffRad * 0.5), -Math.cos(viffRad * 0.5)];
      const fullDir = [0, -Math.sin(viffRad), -Math.cos(viffRad)];
      const p0 = [nz.x, nz.y, nz.z + 0.55];
      pushOrientedNozzle(parts, p0, halfDir, nz.r * 1.04, 0.72, 'round', false);
      const p1 = [p0[0] + halfDir[0] * 0.64, p0[1] + halfDir[1] * 0.64, p0[2] + halfDir[2] * 0.64];
      pushOrientedNozzle(parts, p1, fullDir, nz.r * 0.96, 0.92, 'round', isHot);

      const exitP = [p1[0] + fullDir[0] * 0.88, p1[1] + fullDir[1] * 0.88, p1[2] + fullDir[2] * 0.88];
      if (a.ab) {
        plumes.push({ origin: exitP, dir: fullDir, r: nz.r * 0.94, len: (a.sigSupercruise ? 10.2 : 6.4), kind: a.sigSupercruise ? 'super' : 'ab' });
      } else if (viffDeg > 8 && thr > 0.35) {
        plumes.push({ origin: exitP, dir: fullDir, r: nz.r * 0.82, len: 3.6 + 2.4 * thr, kind: 'jetHot' });
      }
      return true;
    }

    if (vtol.type === 'yak38' || vtol.type === 'yak141') {
      // 야크-38M / 야크-141: 조종석 뒤 리프트제트 등면 도어 개방 + 2기 하방 리프트제트 화염 + 후방 회전 주노즐
      pushRearHingedLiftDoor(parts, vtol.door, openFrac, false);
      const botY = -(M.dims ? M.dims.botH : 0.60);

      if (openFrac > 0.12 && (thr > 0.25 || a.ab || viffDeg > 12)) {
        for (const lz of vtol.liftZ) {
          parts.push([[[-0.36, botY - 0.02, lz + 0.36], [0.36, botY - 0.02, lz + 0.36], [0.36, botY - 0.02, lz - 0.36], [-0.36, botY - 0.02, lz - 0.36]], 0.32, 'intake']);
          plumes.push({
            origin: [0, botY - 0.05, lz],
            dir: [0, -0.99, -0.14],
            r: 0.34 * (0.7 + 0.3 * openFrac),
            len: (3.2 + 2.4 * openFrac) * (0.7 + 0.35 * thr),
            kind: 'liftJet',
          });
        }
      }

      const fullDir = [0, -Math.sin(viffRad), -Math.cos(viffRad)];
      if (vtol.type === 'yak38') {
        const nz = vtol.nozzle;
        for (const nx of nz.xs) {
          const piv = [nx, nz.y, nz.z];
          const sideDir = _norm([Math.sign(nx) * 0.08, fullDir[1], fullDir[2]]);
          pushOrientedNozzle(parts, piv, sideDir, nz.r, 0.94, 'pegasus', isHot);
          if (a.ab || thr > 0.42 || viffDeg > 8) {
            const ex = [piv[0] + sideDir[0] * 0.90, piv[1] + sideDir[1] * 0.90, piv[2] + sideDir[2] * 0.90];
            plumes.push({ origin: ex, dir: sideDir, r: nz.r * 0.86, len: (3.4 + (a.ab ? 1.8 : 0)) * (0.7 + 0.35 * thr), kind: 'jetHot' });
          }
        }
      } else {
        // Yak-141: 쌍동 테일붐 사이 중앙 3차원 회전 주노즐 (애프터버너 지원)
        const nz = vtol.nozzle;
        const p0 = [nz.x, nz.y, nz.z + 0.48];
        const halfDir = [0, -Math.sin(viffRad * 0.5), -Math.cos(viffRad * 0.5)];
        pushOrientedNozzle(parts, p0, halfDir, nz.r * 1.04, 0.62, 'round', false);
        const p1 = [p0[0] + halfDir[0] * 0.55, p0[1] + halfDir[1] * 0.55, p0[2] + halfDir[2] * 0.55];
        pushOrientedNozzle(parts, p1, fullDir, nz.r * 0.96, 0.90, 'round', isHot);
        const ex = [p1[0] + fullDir[0] * 0.86, p1[1] + fullDir[1] * 0.86, p1[2] + fullDir[2] * 0.86];
        if (a.ab) {
          plumes.push({ origin: ex, dir: fullDir, r: nz.r * 0.94, len: 6.4, kind: 'ab' });
        } else if (viffDeg > 8 && thr > 0.35) {
          plumes.push({ origin: ex, dir: fullDir, r: nz.r * 0.82, len: 3.5 + 2.0 * thr, kind: 'jetHot' });
        }
      }
      return true;
    }

    if (vtol.type === 'augmentor') {
      // XFV-12A 추력 증강 날개: 노즐 전환 각도만큼 주익·카나드 후연 이젝터 덧문이 아래로 열리고, 덧문 틈새로 증강 배기(주변 공기 혼합 저온류)가 분사된다.
      // 전환이 진행될수록 엔진 배기가 덕트로 돌아가 후방 주노즐 화염은 줄어든다 (전환 중 애프터버너 화염 없음)
      const thrN = _clamp(thr, 0.3, 1.0);
      const dA = openFrac * 70 * DEG;
      const jetDir = _norm([0, -1, -0.28 * (1 - openFrac) - 0.08]);
      for (const sl of [vtol.wing, vtol.canard]) {
        if (!sl) continue;
        const ch = sl.chord || 0.6;
        const dy = ch * Math.sin(dA), dz = ch * Math.cos(dA);
        for (const sgn of [-1, 1]) {
          const x0 = sgn * sl.xIn, x1 = sgn * sl.xOut;
          parts.push([[[x0, sl.y, sl.z], [x1, sl.y, sl.z], [x1, sl.y - dy, sl.z - dz], [x0, sl.y - dy, sl.z - dz]], 0.70, 'bodyDark']);
          if (openFrac > 0.15 && (thr > 0.25 || viffDeg > 12)) {
            for (let i = 0; i < 3; i++) {
              const fx = x0 + (x1 - x0) * (i + 0.5) / 3;
              plumes.push({ origin: [fx, sl.y - dy * 0.6, sl.z - dz * 0.4], dir: jetDir, r: 0.20, len: (1.8 + 2.2 * openFrac) * (0.7 + 0.35 * thrN), kind: 'jetCold' });
            }
          }
        }
      }
      const nz = vtol.nozzle;
      const rearFrac = 1 - openFrac;
      pushOrientedNozzle(parts, [nz.x, nz.y, nz.z + 0.5], [0, 0, -1], nz.r, 0.90, 'round', isHot && rearFrac > 0.5);
      const ex = [nz.x, nz.y, nz.z - 0.4];
      if (rearFrac > 0.3) {
        if (a.ab) plumes.push({ origin: ex, dir: [0, 0, -1], r: nz.r * 0.94, len: 6.2 * rearFrac, kind: 'ab' });
        else if (thr > 0.35) plumes.push({ origin: ex, dir: [0, 0, -1], r: nz.r * 0.82, len: (3.0 + 2.0 * thr) * rearFrac, kind: 'jetHot' });
      }
      return true;
    }

    if (vtol.type === 'fenrir') {
      // XFA-33 Fenrir: 동체 중앙 제3 동력장치(리프트 엔진)가 노즐 각도만큼 후방(0°)에서 하방(90°)으로 선회 + 등면 흡기 도어 개방
      //  주엔진 2기는 좌우 요 방향만 편향(visTvcYaw, 피치 편향 없음) · 애프터버너 화염은 주엔진에서만
      if (vtol.door) pushRearHingedLiftDoor(parts, vtol.door, openFrac, false);
      const lf = vtol.lift;
      if (lf) {
        const liftDir = [0, -Math.sin(viffRad), -Math.cos(viffRad)];
        const piv = [lf.x || 0, lf.y, lf.z];
        // 선회 링 마운트 (고정 칼라) + 회전 노즐
        pushOrientedNozzle(parts, [piv[0], piv[1], piv[2] + 0.45], [0, 0, -1], lf.r * 1.10, 0.40, 'round', false);
        pushOrientedNozzle(parts, piv, liftDir, lf.r, lf.len || 1.3, 'round', viffDeg > 8 && thr > 0.3);
        if (viffDeg > 8 && (thr > 0.25 || a.ab)) {
          const ex = [piv[0] + liftDir[0] * (lf.len || 1.3), piv[1] + liftDir[1] * (lf.len || 1.3), piv[2] + liftDir[2] * (lf.len || 1.3)];
          plumes.push({ origin: ex, dir: liftDir, r: lf.r * 0.86, len: (3.4 + 3.2 * openFrac) * (0.7 + 0.35 * _clamp(thr, 0.3, 1.0)), kind: 'liftJet' });
        }
      }
      const mn = vtol.main;
      if (mn) {
        const yawDeg = _clamp(a.visTvcYaw || 0, -1, 1) * (mn.maxYawDeg || 14);
        const yRad = yawDeg * DEG;
        const sys = a.subsys || null;
        for (const nx of mn.xs) {
          const engDead = !!(sys && ((nx < 0 && sys.engL && sys.engL.dead) || (nx > 0 && sys.engR && sys.engR.dead)));
          const dir = [Math.sin(yRad), 0, -Math.cos(yRad)];
          const piv = [nx, mn.y, mn.z + 0.5];
          pushOrientedNozzle(parts, piv, dir, mn.r, 1.0, 'round', isHot && !engDead);
          if (engDead) continue;
          const ex = [piv[0] + dir[0] * 1.0, piv[1], piv[2] + dir[2] * 1.0];
          if (a.ab) plumes.push({ origin: ex, dir, r: mn.r * 0.94, len: 7.2, kind: a.sigSupercruise ? 'super' : 'ab' });
          else if (thr > 0.35) plumes.push({ origin: ex, dir, r: mn.r * 0.80, len: 3.2 + 2.2 * thr, kind: 'jetHot' });
        }
      }
      return true;
    }

    return false;
  }

  // 4) TVC 가변 노즐 + 애프터버너 화염 실시간 연동 합성 (전 21개 TVC 기종)
  function buildTvcRig(parts, plumes, a, M, tvc) {
    const sys = (a && a.subsys) ? a.subsys : null;
    const hasSideAb = (a.abL != null || a.abR != null);
    const vP = _clamp(a.visTvcPitch || 0, -1, 1);
    const vY = _clamp(a.visTvcYaw || 0, -1, 1);
    const vR = _clamp(a.visTvcRoll || 0, -1, 1);
    const rev = _clamp(a.visReverser || 0, 0, 1);
    const isSuper = !!a.sigSupercruise;
    const len = tvc.style === 'tvc2d' ? 1.24 : 1.12;
    const cy = tvc.flameY || 0;
    const r = tvc.nozzleR || 0.48;
    const zPivot = tvc.tailZ + len * 0.42;

    for (let i = 0; i < tvc.flames.length; i++) {
      const fEntry = tvc.flames[i];
      const isVec = Array.isArray(fEntry);
      const fx = isVec ? (Number(fEntry[0]) || 0) : (Number(fEntry) || 0);
      const fy = isVec && fEntry[1] != null ? (Number(fEntry[1]) || 0) : cy;
      const fz = isVec && fEntry[2] != null ? ((Number(fEntry[2]) || tvc.tailZ) + len * 0.42) : zPivot;
      const engDead = !!(sys && ((fx < -0.1 && sys.engL && sys.engL.dead) || (fx > 0.1 && sys.engR && sys.engR.dead) || (fx === 0 && sys.engL && sys.engL.dead)));
      const sideAbOn = !a.ab ? false : (hasSideAb ? !((fx < -0.1 && !a.abL) || (fx > 0.1 && !a.abR) || (fx === 0 && !a.abL)) : !engDead);

      const sgn = fx > 0.05 ? 1 : (fx < -0.05 ? -1 : 0);
      const pitchDeg = vP * (tvc.maxPitchDeg || 20) + sgn * vR * (tvc.diffRollDeg || 0);
      const yawDeg = tvc.mode === '3d' ? vY * (tvc.maxYawDeg || 18) : 0;
      const pRad = _clamp(pitchDeg, -24, 24) * DEG;
      const yRad = _clamp(yawDeg, -22, 22) * DEG;

      // 배기 벡터: 기수 상승(pitch>0) 시 노즐/화염이 상방(+Y) 편향, 우회전(yaw>0) 시 우방(+X) 편향!
      const dir = [
        Math.sin(yRad) * Math.cos(pRad),
        Math.sin(pRad),
        -Math.cos(yRad) * Math.cos(pRad),
      ];
      const pivot = [fx, fy, fz];
      pushOrientedNozzle(parts, pivot, dir, r, len, tvc.style, sideAbOn);

      // F-15S/MTD 2D 사각 노즐 역추력 베인(상·하 전방 분사 전환 도어)
      if (tvc.reverser && rev > 0.05) {
        const hw = r * 1.18;
        const zR0 = fz - len * 0.45;
        const dAng = rev * 52 * DEG;
        const dLen = r * 1.35;
        for (const s2 of [-1, 1]) {
          const by = fy + s2 * r * 0.66;
          const ty = by + s2 * dLen * Math.sin(dAng);
          const tz = zR0 + dLen * Math.cos(dAng);
          parts.push([[[fx - hw, by, zR0], [fx + hw, by, zR0], [fx + hw * 0.92, ty, tz], [fx - hw * 0.92, ty, tz]], 0.86, 'accent']);
        }
        if (rev > 0.35 && !engDead) {
          plumes.push({ origin: [fx, fy + r * 0.72, zR0], dir: _norm([0, 0.76, 0.65]), r: r * 0.56, len: 2.2 * rev, kind: 'jetHot' });
          plumes.push({ origin: [fx, fy - r * 0.72, zR0], dir: _norm([0, -0.76, 0.65]), r: r * 0.56, len: 2.2 * rev, kind: 'jetHot' });
        }
      }

      if (sideAbOn && rev < 0.45) {
        const exitOrigin = [
          pivot[0] + dir[0] * (len * 0.92),
          pivot[1] + dir[1] * (len * 0.92),
          pivot[2] + dir[2] * (len * 0.92),
        ];
        plumes.push({
          origin: exitOrigin,
          dir,
          r: r * (isSuper ? 1.15 : 0.96),
          len: isSuper ? 10.5 : 6.4,
          kind: isSuper ? 'super' : 'ab',
        });
      }
    }
    return true;
  }

  // 5) 비-TVC 역추력 클램셸 버킷 (JA 37 비겐 · 토네이도 계열)
  function buildThrustReverserBuckets(parts, plumes, a, M) {
    const rev = _clamp(a.visReverser || 0, 0, 1);
    if (rev <= 0.04) return;
    const flames = M.flames || [0];
    const cy = M.flameY || 0;
    const r = M.nozzleR || 0.46;
    const z0 = M.tailZ - 0.42;
    const isViggen = M.modelKey === 'ja37';

    for (const fEntry of flames) {
      const fx = Array.isArray(fEntry) ? (Number(fEntry[0]) || 0) : (Number(fEntry) || 0);
      if (isViggen) {
        // 비겐 3엽 삼각 역추력 페탈 (배기구를 뒤에서 덮으며 전방 3방향으로 역분사)
        for (let i = 0; i < 3; i++) {
          const ang = (i * 120 + 90) * DEG;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const tx = -sa, ty = ca;
          const hw = r * 0.68;
          const rOut = r * (1.05 + 0.15 * rev);
          const rIn = r * (1.05 - 0.86 * rev);
          const zTip = z0 - r * (0.45 + 0.65 * rev);
          parts.push([
            [
              [fx + ca * rOut - tx * hw, cy + sa * rOut - ty * hw, z0 + 0.25],
              [fx + ca * rOut + tx * hw, cy + sa * rOut + ty * hw, z0 + 0.25],
              [fx + ca * rIn + tx * hw * 0.42, cy + sa * rIn + ty * hw * 0.42, zTip],
              [fx + ca * rIn - tx * hw * 0.42, cy + sa * rIn - ty * hw * 0.42, zTip],
            ],
            0.84,
            'nozzle',
          ]);
        }
        if (rev > 0.4) {
          for (const sgn of [-1, 1]) {
            plumes.push({ origin: [fx + sgn * r * 0.9, cy, z0 + 0.1], dir: _norm([sgn * 0.72, 0.22, 0.66]), r: r * 0.48, len: 2.1 * rev, kind: 'jetHot' });
          }
        }
      } else {
        // 토네이도 상·하 클램셸 역추력 버킷
        const hw = r * 1.10;
        const bLen = r * 1.45;
        for (const sgn of [-1, 1]) {
          const yBase = cy + sgn * r * 0.98;
          const yTip = cy + sgn * r * (1.02 - 0.92 * rev);
          const zTip = z0 - bLen * (0.25 + 0.72 * rev);
          parts.push([
            [[fx - hw, yBase, z0 + 0.25], [fx + hw, yBase, z0 + 0.25], [fx + hw * 0.90, yTip, zTip], [fx - hw * 0.90, yTip, zTip]],
            0.82,
            'nozzle',
          ]);
        }
      }
    }
  }

  // 6) 실시간 가변후퇴익 (F-14D, Su-24M, Tu-22M3, B-1B, Tornado 3종, Su-17M4, XFA-27)
  function buildSwingWings(parts, a, M, sw) {
    const sys = (a && a.subsys) ? a.subsys : null;
    const rawSweep = (a && typeof a.sweep === 'number') ? a.sweep : sw.defaultDeg;
    const deg = _clamp(rawSweep, sw.minDeg, sw.maxDeg);
    const rad = deg * DEG;
    const c = Math.cos(rad), s = Math.sin(rad);
    const [px, py, pz] = sw.pivot;
    const th = sw.thick || 0.15;

    const rLE = [px - 0.12, py, pz + sw.rootLead];
    const rTE = [px - 0.12, py, pz - sw.rootTrail];
    const tLE = [px + sw.spanLen * c, py + (sw.tipDy || 0), pz + sw.rootLead - sw.spanLen * s];
    const tTE = [tLE[0] - sw.chordTip * Math.sin(rad * 0.42), py + (sw.tipDy || 0), tLE[2] - sw.chordTip * Math.cos(rad * 0.42)];

    for (const sgn of [-1, 1]) {
      if (sys && ((sgn < 0 && sys.wingL && sys.wingL.dead) || (sgn > 0 && sys.wingR && sys.wingR.dead))) continue;
      const sx = (p) => [sgn * p[0], p[1], p[2]];
      const up = [
        sx([rLE[0], rLE[1] + th * 0.55, rLE[2]]),
        sx([tLE[0], tLE[1] + th * 0.24, tLE[2]]),
        sx([tTE[0], tTE[1] + th * 0.20, tTE[2]]),
        sx([rTE[0], rTE[1] + th * 0.45, rTE[2]]),
      ];
      const dn = [
        sx([rLE[0], rLE[1] - th * 0.45, rLE[2]]),
        sx([rTE[0], rTE[1] - th * 0.35, rTE[2]]),
        sx([tTE[0], tTE[1] - th * 0.18, tTE[2]]),
        sx([tLE[0], tLE[1] - th * 0.20, tLE[2]]),
      ];
      parts.push([up, 0.93, 'body']);
      parts.push([dn, 0.62, 'bodyDark']);

      if (sw.accentTip) {
        const f = 0.78;
        const mix = (p, q) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
        const iLE = mix(up[0], up[1]);
        const iTE = mix(up[3], up[2]);
        parts.push([[[iLE[0], iLE[1] + 0.03, iLE[2]], [up[1][0], up[1][1] + 0.03, up[1][2]], [up[2][0], up[2][1] + 0.03, up[2][2]], [iTE[0], iTE[1] + 0.03, iTE[2]]], 0.96, 'accent']);
      }
    }
  }

  // 6-b) 가동 날개 끝 (XB-70A · FA-36 계열): 힌지 x=pivotX(동체 축과 평행)를 축으로 외익 패널을 좌우 대칭으로 회전.
  //  각도(°, 양수 = 아래로 접힘): 개체의 tipFold 상태 → 없으면(AI·원격·미리보기) 현재 마하의 목표각 → 그것도 없으면 0
  function resolveTipFoldDeg(a, M) {
    if (a && Number.isFinite(a.tipFold)) return a.tipFold;
    const ac = (a && a.ac) || ((typeof AIRCRAFT !== 'undefined' && M && M.modelKey) ? AIRCRAFT[M.modelKey] : null);
    if (ac && a && Array.isArray(a.vel) && Array.isArray(a.pos) && typeof wingtipFoldTargetDeg === 'function' && typeof soundSpd === 'function') {
      const spd = Math.hypot(a.vel[0], a.vel[1], a.vel[2]);
      return wingtipFoldTargetDeg(ac, spd / soundSpd(a.pos[1]));
    }
    return 0;
  }
  function buildWingtipFold(parts, a, M, tf) {
    const sys = (a && a.subsys) ? a.subsys : null;
    const deg = _clamp(resolveTipFoldDeg(a, M), -90, 90);
    const rad = deg * DEG;
    const c = Math.cos(rad), s = Math.sin(rad);
    const px = tf.pivotX, py = tf.y;
    const th = tf.thick || 0.15;
    // 힌지 기준 외측 거리 d만큼 떨어진 점을 접힘각만큼 회전 (x: 바깥, y: 아래)
    const rot = (d, z, dy) => [px + d * c, py - d * s + dy, z];
    const dTip = tf.span - px;
    const rLE = rot(0, tf.rLE, 0), rTE = rot(0, tf.rTE, 0);
    const tLE = rot(dTip, tf.tLE, 0), tTE = rot(dTip, tf.tTE, 0);
    // 두께 방향(회전된 법선): 위쪽 법선 = (sin, cos)
    const nUp = (p, k) => [p[0] + s * th * k, p[1] + c * th * k, p[2]];
    for (const sgn of [-1, 1]) {
      if (sys && ((sgn < 0 && sys.wingL && sys.wingL.dead) || (sgn > 0 && sys.wingR && sys.wingR.dead))) continue;
      const sx = (p) => [sgn * p[0], p[1], p[2]];
      const up = [nUp(rLE, 0.55), nUp(tLE, 0.24), nUp(tTE, 0.20), nUp(rTE, 0.45)].map(sx);
      const dn = [nUp(rLE, -0.45), nUp(rTE, -0.35), nUp(tTE, -0.18), nUp(tLE, -0.20)].map(sx);
      parts.push([up, 0.93, 'body']);
      parts.push([dn, 0.62, 'bodyDark']);
      if (tf.accentTip) {
        const f = 0.78;
        const mix = (p, q) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
        const iLE = mix(up[0], up[1]);
        const iTE = mix(up[3], up[2]);
        parts.push([[iLE, up[1], up[2], iTE], 0.96, 'accent']);
      }
      // 날개 끝 상시 포드 (EA-36 ECM 포드): 외익 끝(d = dTip)에 시위 방향 다이아몬드 단면 · 접힘각과 함께 회전
      if (tf.tipPod) {
        const tp = tf.tipPod, r = tp.r || 0.16;
        // 회전 좌표: d = 외익 바깥 방향(c, -s), n = 외익 법선(s, c)
        const q = (dd, nn, z) => sx([px + dd * c + nn * s, py - dd * s + nn * c, z]);
        const zF = tp.zF, zR = tp.zR, zN = tp.zF + (tp.noseLen || 0.6);
        const ring = (z) => [q(dTip, r, z), q(dTip + r, 0, z), q(dTip, -r, z), q(dTip - r, 0, z)];
        const a = ring(zF), b = ring(zR), tip = q(dTip, 0, zN), tail = q(dTip, 0, zR - 0.25);
        const shade = [0.86, 0.70, 0.52, 0.66];
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          parts.push([[a[i], a[j], b[j], b[i]], shade[i], 'bodyDark']);
          parts.push([[a[i], tip, a[j]], shade[i] * 0.95, 'radome']);
          parts.push([[b[j], tail, b[i]], shade[i] * 0.85, 'bodyDark']);
        }
      }
    }
  }

  // 7) 전 기종(113종) 실기 고증 에어브레이크 & 조종면 공력제동(FBW) 실시간 3D 구동 엔진
  const AIRBRAKE_META = {
    dorsal:           { label: '등면 대형 척추형 브레이크', isCtrl: false },
    interEngineSplit: { label: '엔진 간 비버테일 상·하 클램셸', isCtrl: false },
    ventralTwin:      { label: '복부 전·중앙 쌍문 브레이크', isCtrl: false },
    ventralGearDoor:  { label: '복부 메인기어 도어 일체형', isCtrl: false },
    underwingTwin:    { label: '주익 내측 하면 쌍문 브레이크', isCtrl: false },
    ventralSingle:    { label: '복부 중앙 대형 하향 브레이크', isCtrl: false },
    ventralAft:       { label: '후방 복부 단일 하향 브레이크', isCtrl: false },
    ventralTriple:    { label: '복부 3엽 (전방 쌍문+후방 중앙)', isCtrl: false },
    tailClamshell4:   { label: '노즐 좌우 4엽 분할 클램셸', isCtrl: false },
    rearPetal4:       { label: '후방 동체 사방 4엽 페탈', isCtrl: false },
    dorsalTwinTail:   { label: '수직미익 양옆 후방 상단 쌍문', isCtrl: false },
    wingBox4:         { label: '델타익 내측 상·하 4매 브레이크', isCtrl: false },
    fuselageSide:     { label: '후방 동체 측면 쌍문 브레이크', isCtrl: false },
    gripenSplit:      { label: '후방 측면 쌍문 + 카나드 제동', isCtrl: false },
    ventralRearTwin:  { label: '후방 동체 하측면 쌍문', isCtrl: false },
    wingtipSplit:     { label: '익단 상·하 분할 디셀러론', isCtrl: false },
    wingSpoiler:      { label: '주익 상면 다중 스포일러', isCtrl: false },
    ctrl_rudderIn:    { label: '공력 제동 · 쌍발 러더 내측+플래퍼론', isCtrl: true },
    ctrl_rudderOut:   { label: '공력 제동 · 쌍발 러더 외측+플래퍼론', isCtrl: true },
    ctrl_canard:      { label: '공력 제동 · 카나드+엘레본/러더', isCtrl: true },
    ctrl_elevon:      { label: '공력 제동 · 주익 엘레본/플랩', isCtrl: true },
  };

  // 전 113종 계열별 에어브레이크 실기 고증 매핑 테이블 (Single Source of Truth)
  const AIRBRAKE_MAP = {
    // 1. 등면 대형 단일 척추형 (dorsal)
    // - F-15 계열: 조종석 직후방 등면 중앙 대형 단일 유압 패널
    f15: 'dorsal', f15e: 'dorsal', f15ex: 'dorsal', f15j: 'dorsal',
    f15jsi: 'dorsal', f15k: 'dorsal', f15k_upg: 'dorsal', f15smtd: 'dorsal',
    // - Su-27 / 플랭커 계열(Su-35S 제외): 조종석 뒤 등면 대형 단일 패널
    su27: 'dorsal', su30sm2: 'dorsal', su33: 'dorsal', su34: 'dorsal',
    j15: 'dorsal', j15t: 'dorsal', j16: 'dorsal', j16d: 'dorsal',
    // - MiG-29KR (9-41R 신형 함재기): 구형 엔진 간 하부 판을 제거하고 등면 대형 단일 패널로 변경
    mig29kr: 'dorsal',
    // - 유로파이터 타이푼: 조종석 직후방 등면 중앙 대형 단일 패널
    ef2000: 'dorsal',
    // - ADFX-02 모르간: 대형 등면 에어브레이크
    adfx02: 'dorsal',

    // 2. 쌍발 엔진 간 비버테일 상·하 클램셸 (interEngineSplit)
    // - F-14D 톰캣: 쌍발 엔진 나셀 사이 비버테일 상판 1매 + 하판 2분할 클램셸
    f14d: 'interEngineSplit',
    // - MiG-29SMT (9-19/9-13 계보): 쌍발 배기구 사이 후방 상판+하판 클램셸 (기어 전개 시 하판 개도 제한)
    mig29smt: 'interEngineSplit',

    // 3. 전·중앙 복부 쌍문 (ventralTwin)
    // - KF-5E (F-5E Tiger II): 동체 전·중앙 하단(메인기어 베이 직전) 좌우 2매 복부 에어브레이크
    kf5e: 'ventralTwin',

    // 4. 메인 랜딩기어 도어 일체형 복부 쌍문 (ventralGearDoor)
    // - MiG-31 / MiG-31K: 메인기어 전방 도어가 에어브레이크를 겸해 감속·기어 전개 시 모두 복부 하향 개방
    mig31: 'ventralGearDoor', mig31k: 'ventralGearDoor',
    // - Su-24M 펜서: 메인기어 베이 인접 동체 하측면 대형 쌍문 (기어 전개 연동)
    su24: 'ventralGearDoor',

    // 5. 주익 내측 하면 쌍문 (underwingTwin)
    // - F-4E / F-4EJ Kai 팬텀 II: 양 주익 내측 하면(메인기어 외측) 유압 사각 패널 2매
    f4e: 'underwingTwin', f4ej_kai: 'underwingTwin',

    // 6. 복부 중앙 단일 대형 하향판 (ventralSingle)
    // - F-8E 크루세이더 · A-7D 코르세어 II: 동체 복부 중앙 대형 단일 "다림판" 하향 에어브레이크
    f8e: 'ventralSingle', a7d: 'ventralSingle',

    // 7. 후방 복부 단일 하향판 (ventralAft)
    // - 해리어 3종: 중앙 자전거형 메인기어 베이 직후방 복부 단일 하향 패널
    harrier_gr3: 'ventralAft', harrier_na: 'ventralAft', harrier2p: 'ventralAft',

    // 8. 복부 3엽 (ventralTriple)
    // - MiG-21 / J-7E: 전방 복부 좌우 2매 + 후방 복부 중앙 1매의 3엽 복부 구조
    mig21: 'ventralTriple', j7e: 'ventralTriple',

    // 9. 노즐 좌우 4엽 분할 클램셸 (tailClamshell4)
    // - F-16 계열 · F-2A · FA-50: 배기 노즐 좌우 상·하 각 2매 총 4엽 클램셸 (기어 전개 시 하부 개도 제한)
    f16: 'tailClamshell4', f16v: 'tailClamshell4', kf16u: 'tailClamshell4',
    f2a: 'tailClamshell4', fa50: 'tailClamshell4',

    // 10. 후방 동체 사방 4엽 페탈 (rearPetal4)
    // - Su-17M4(후방 사방 4엽), J-10C(수직미익 양측 상부 2 + 하부 2 총 4엽)
    su17m4: 'rearPetal4', j10a: 'rearPetal4', j10c: 'rearPetal4',

    // 11. 수직미익 기저부 상단 쌍문 (dorsalTwinTail)
    // - 토네이도 3종: 수직미익 기저부 양옆 후방 동체 상단 좌우 2매
    tornado_ids: 'dorsalTwinTail', tornado_gr4: 'dorsalTwinTail', tornado_ecr: 'dorsalTwinTail',

    // 12. 델타 주익 내측 상·하 4매 사각판 (wingBox4)
    // - 미라주 III / 미라주 2000: 주익 내측 전연 부근 상면 2 + 하면 2 총 4매 수직 기립판
    mirage3: 'wingBox4', m2000: 'wingBox4',

    // 13. 후방 동체 좌우 측면 쌍문 (fuselageSide / gripenSplit)
    // - A-4M 스카이호크 · JH-7A/A2 · H-6K: 후방 동체 좌우 측면 대형 유압 도어 2매
    a4m: 'fuselageSide', jh7a: 'fuselageSide', jh7a2: 'fuselageSide', h6k: 'fuselageSide',
    // - 그리펜 C/E: 후방 동체 좌우 측면 쌍문 + 전방 카나드 하향 제동 연동
    gripen_c: 'gripenSplit', gripen_e: 'gripenSplit',

    // 14. 후방 동체 하측면 쌍문 (ventralRearTwin)
    // - 재규어 · 미쓰비시 F-1 · 쉬페르 에탕다르 · Q-5E: 후방 동체 하측면 타공 쌍문 2매
    jaguar: 'ventralRearTwin', f1_jp: 'ventralRearTwin', super_etendard: 'ventralRearTwin', q5e: 'ventralRearTwin',

    // 15. 익단 상·하 분할 디셀러론 / 스플릿 드래그 러더 (wingtipSplit)
    // - A-10C · A-6E · Su-25SM3: 주익 양단 상·하 분할 클램셸
    a10: 'wingtipSplit', ya9a: 'wingtipSplit', a6e: 'wingtipSplit', su25sm3: 'wingtipSplit',
    // - 전익기·무미익 스텔스기: 외측 주익 후연 스플릿 드래그 러더 대칭 개방
    pakda: 'wingtipSplit', h20: 'wingtipSplit', bm335: 'wingtipSplit',
    f47: 'wingtipSplit', j50: 'wingtipSplit', j36: 'wingtipSplit', mq101: 'wingtipSplit',

    // 16. 주익 상면 다중 스포일러 (wingSpoiler)
    // - B-1B · Tu-22M3 (가변익 후퇴각 실시간 연동) · AC-130J · 민항기
    b1b: 'wingSpoiler', tu160m2: 'wingSpoiler', tu22: 'wingSpoiler', ac130: 'wingSpoiler', airliner: 'wingSpoiler',

    // 17. 조종면 공력제동: 쌍발 러더 내측 편향(Toe-in) + 플래퍼론 (ctrl_rudderIn)
    // - F/A-18E/F · EA-18G (레거시 등면 브레이크 삭제), Su-35S (Su-27 등면 삭제), Su-57 (전가동 경사 미익)
    f18: 'ctrl_rudderIn', ea18g: 'ctrl_rudderIn', su35: 'ctrl_rudderIn', su57: 'ctrl_rudderIn',

    // 18. 조종면 공력제동: 쌍발 V자 러더 외측 편향(Toe-out) + 플래퍼론 (ctrl_rudderOut)
    // - F-22A · F-35 전 계열 · J-35 · Su-75 · KF-21 3종 · X-2 · Su-47 · 6세대/슈퍼기
    f22: 'ctrl_rudderOut', yf23a: 'ctrl_rudderOut',
    f35a: 'ctrl_rudderOut', f35b: 'ctrl_rudderOut', f35c: 'ctrl_rudderOut', f35c_nuke: 'ctrl_rudderOut',
    f35a_eur: 'ctrl_rudderOut', f35b_eur: 'ctrl_rudderOut', f35a_jp: 'ctrl_rudderOut', f35b_jp: 'ctrl_rudderOut',
    j35: 'ctrl_rudderOut', su75: 'ctrl_rudderOut',
    kf21: 'ctrl_rudderOut', kf21_b2: 'ctrl_rudderOut', kf21_b3: 'ctrl_rudderOut',
    x2_jp: 'ctrl_rudderOut', su47: 'ctrl_rudderOut',
    pakdp: 'ctrl_rudderOut', gcap: 'ctrl_rudderOut', faxx: 'ctrl_rudderOut',
    fcas: 'ctrl_rudderOut', kfxx: 'ctrl_rudderOut', f3_jp: 'ctrl_rudderOut',
    xfa27: 'ctrl_rudderOut', xfa27rail: 'ctrl_rudderOut', x40: 'ctrl_rudderOut', x40uav: 'ctrl_rudderOut',
    cfa44: 'ctrl_rudderOut', pwmk1: 'ctrl_rudderOut',
    x02s: 'ctrl_rudderOut', x02s_folded: 'ctrl_rudderOut',
    x02s_m1: 'ctrl_rudderOut', x02s_m2: 'ctrl_rudderOut', x02s_m3: 'ctrl_rudderOut', x02s_m4: 'ctrl_rudderOut',
    x02s_m5: 'ctrl_rudderOut', x02s_m6: 'ctrl_rudderOut', x02s_m7: 'ctrl_rudderOut',
    adf11f: 'ctrl_rudderOut', adf11_core: 'ctrl_rudderOut',

    // 19. 조종면 공력제동: 전방 카나드 하향 + 델타 엘레본/러더 (ctrl_canard)
    // - 라팔 3종 (카나드+엘레본 협조), J-20 (카나드 하향 + 쌍발 경사 러더 외측 + 플래퍼론)
    rafale: 'ctrl_canard', rafale_f5: 'ctrl_canard', rafale_m: 'ctrl_canard', j20: 'ctrl_canard',

    // 20. 조종면 공력제동: 델타 엘레본 / 플랩 · 역추력/VTOL 연계 (ctrl_elevon)
    // - JA 37 비겐 (역추력+엘레본), J 35J 드라켄 (더블델타 엘레본), Yak-38M/141 (전용 브레이크 없음)
    ja37: 'ctrl_elevon', j35j: 'ctrl_elevon', yak38m: 'ctrl_elevon', yak141: 'ctrl_elevon',
  };

  function _lerp(a, b, t) { return a + (b - a) * t; }

  // 주익 기하 앵커에서 스팬 비율(u: 0=루트..1=익단)과 시위 비율(v: 0=전연..1=후연)의 3D 점 보간 (우측 기준 x>0)
  function _wingPt(wg, u, v, innerOnly) {
    const x0 = wg.rx;
    const x1 = innerOnly ? wg.inSpan : wg.span;
    const y0 = wg.ry;
    const y1 = innerOnly ? wg.inTy : wg.ty;
    const zLE = _lerp(wg.rLE, innerOnly ? wg.inTLE : wg.tLE, u);
    const zTE = _lerp(wg.rTE, innerOnly ? wg.inTTE : wg.tTE, u);
    return [_lerp(x0, x1, u), _lerp(y0, y1, u), _lerp(zLE, zTE, v)];
  }

  // 양면(외면+내면) 브레이크 패널 생성 헬퍼
  function _pushDoubleQuad(parts, p0, p1, p2, p3, shadeA, matA, shadeB, matB) {
    parts.push([[p0, p1, p2, p3], shadeA, matA]);
    parts.push([[p0, p3, p2, p1], shadeB, matB]);
  }

  // 전방 카나드 하향 제동 편향 (라팔 · J-20 · 그리펜 · 카나드 스텔스기)
  function _pushCanardBrake(parts, cn, sb, maxDeg) {
    if (!cn || sb <= 0.02) return;
    const ang = sb * (maxDeg || 38) * DEG;
    const c = Math.cos(ang), s = Math.sin(ang);
    const zH = (cn.zF + cn.zR) * 0.5;
    const zTipH = (cn.tipZF + cn.tipZR) * 0.5;
    const rotZ = (yBase, zBase, zRef) => {
      const dz = zBase - zRef;
      return [yBase + dz * s, zRef + dz * c];
    };
    const [rFY, rFZ] = rotZ(cn.y, cn.zF, zH);
    const [rRY, rRZ] = rotZ(cn.y, cn.zR, zH);
    const tipY = cn.y + cn.dih;
    const [tFY, tFZ] = rotZ(tipY, cn.tipZF, zTipH);
    const [tRY, tRZ] = rotZ(tipY, cn.tipZR, zTipH);
    for (const sgn of [-1, 1]) {
      _pushDoubleQuad(
        parts,
        [sgn * cn.rx, rFY + 0.04, rFZ],
        [sgn * cn.span, tFY + 0.04, tFZ],
        [sgn * cn.span * 0.94, tRY + 0.04, tRZ],
        [sgn * cn.rx * 1.04, rRY + 0.04, rRZ],
        0.94, 'accent', 0.68, 'bodyDark'
      );
    }
  }

  // 쌍발 수직미익 러더 대칭 내측(toeDir=-1) / 외측(toeDir=+1) 공력제동 편향
  function _pushTwinRudderBrake(parts, tg, sb, toeDir) {
    if (!tg || tg.type === 'single' || tg.type === 'tailless' || sb <= 0.02) return;
    const ang = sb * 34 * DEG;
    const s = Math.sin(ang), c = Math.cos(ang);
    // 수직미익 면의 법선 방향 (우측 핀 기준 외측 법선 = [nx, ny, 0])
    const tx = tg.tipX - tg.bx;
    const ty = tg.finY - tg.baseY;
    const tl = Math.hypot(tx, ty) || 1;
    // 우측 핀의 바깥쪽(+X, 약간 -Y) 법선
    const outNx = ty / tl;
    const outNy = -tx / tl;
    const dir = toeDir; // +1 = 외측(Toe-out), -1 = 내측(Toe-in)

    // 러더 구간: 수직미익 높이 10%~90%, 후연 38% 폭
    const h0 = 0.10, h1 = 0.90;
    const x0 = _lerp(tg.bx, tg.tipX, h0), y0 = _lerp(tg.baseY, tg.finY, h0);
    const x1 = _lerp(tg.bx, tg.tipX, h1), y1 = _lerp(tg.baseY, tg.finY, h1);
    const zF0 = _lerp(tg.zF, tg.tipZF, h0), zR0 = _lerp(tg.zR, tg.tipZR, h0);
    const zF1 = _lerp(tg.zF, tg.tipZF, h1), zR1 = _lerp(tg.zR, tg.tipZR, h1);
    const zH0 = _lerp(zF0, zR0, 0.58), zH1 = _lerp(zF1, zR1, 0.58);
    const ch0 = Math.max(0.55, zH0 - zR0);
    const ch1 = Math.max(0.45, zH1 - zR1);

    const dx0 = dir * outNx * ch0 * s, dy0 = dir * outNy * ch0 * s;
    const dx1 = dir * outNx * ch1 * s, dy1 = dir * outNy * ch1 * s;
    const zTip0 = zH0 - ch0 * c;
    const zTip1 = zH1 - ch1 * c;

    for (const sgn of [-1, 1]) {
      _pushDoubleQuad(
        parts,
        [sgn * x0, y0, zH0],
        [sgn * x1, y1, zH1],
        [sgn * (x1 + dx1), y1 + dy1, zTip1],
        [sgn * (x0 + dx0), y0 + dy0, zTip0],
        0.92, 'accent', 0.68, 'bodyDark'
      );
    }
  }

  // 주익 후연 플래퍼론·엘레본 차동(crow) / 대칭 공력제동 편향
  function _pushWingControlBrakes(parts, wg, sw, a, sb, crowMode) {
    if (sb <= 0.02) return;
    if (sw) {
      // 가변익 보유 스텔스기(XFA-27 등): 현재 후퇴각에 맞춘 주익 후연 플래퍼론 편향
      const rawSweep = (a && typeof a.sweep === 'number') ? a.sweep : sw.defaultDeg;
      const deg = _clamp(rawSweep, sw.minDeg, sw.maxDeg);
      const rad = deg * DEG;
      const cs = Math.cos(rad), sn = Math.sin(rad);
      const [px, py, pz] = sw.pivot;
      const rTE = [px - 0.12, py, pz - sw.rootTrail];
      const tLE = [px + sw.spanLen * cs, py + (sw.tipDy || 0), pz + sw.rootLead - sw.spanLen * sn];
      const tTE = [tLE[0] - sw.chordTip * Math.sin(rad * 0.42), py + (sw.tipDy || 0), tLE[2] - sw.chordTip * Math.cos(rad * 0.42)];
      const segs = crowMode ? [[0.14, 0.54, -1], [0.58, 0.90, 1]] : [[0.18, 0.84, -1]];
      for (const [u0, u1, dirY] of segs) {
        const ang = sb * 34 * DEG;
        const cLen = 0.72;
        const dy = dirY * cLen * Math.sin(ang);
        const dz = -cLen * Math.cos(ang);
        const a0 = [_lerp(rTE[0], tTE[0], u0), _lerp(rTE[1], tTE[1], u0), _lerp(rTE[2], tTE[2], u0)];
        const a1 = [_lerp(rTE[0], tTE[0], u1), _lerp(rTE[1], tTE[1], u1), _lerp(rTE[2], tTE[2], u1)];
        for (const sgn of [-1, 1]) {
          _pushDoubleQuad(
            parts,
            [sgn * a0[0], a0[1], a0[2] + 0.18],
            [sgn * a1[0], a1[1], a1[2] + 0.18],
            [sgn * a1[0], a1[1] + dy, a1[2] + 0.18 + dz],
            [sgn * a0[0], a0[1] + dy, a0[2] + 0.18 + dz],
            0.90, 'accent', 0.66, 'bodyDark'
          );
        }
      }
      return;
    }
    if (!wg) return;
    // 고정익 주익 후연: 내측 플래퍼론 하향(-32°) + 외측 에일러론 상향(+28°) 차동(Crow) 제동
    const segs = crowMode ? [[0.14, 0.54, -1], [0.58, 0.90, 1]] : [[0.18, 0.86, -1]];
    for (const [u0, u1, dirY] of segs) {
      const p0 = _wingPt(wg, u0, 0.84, false);
      const p1 = _wingPt(wg, u1, 0.84, false);
      const te0 = _wingPt(wg, u0, 1.0, false);
      const te1 = _wingPt(wg, u1, 1.0, false);
      const c0 = Math.max(0.55, Math.abs(p0[2] - te0[2]) * 1.35);
      const c1 = Math.max(0.42, Math.abs(p1[2] - te1[2]) * 1.35);
      const ang = sb * (dirY < 0 ? 34 : 28) * DEG;
      const sa = Math.sin(ang), ca = Math.cos(ang);
      for (const sgn of [-1, 1]) {
        _pushDoubleQuad(
          parts,
          [sgn * p0[0], p0[1], p0[2]],
          [sgn * p1[0], p1[1], p1[2]],
          [sgn * p1[0], p1[1] + dirY * c1 * sa, p1[2] - c1 * ca],
          [sgn * p0[0], p0[1] + dirY * c0 * sa, p0[2] - c0 * ca],
          0.90, 'accent', 0.64, 'bodyDark'
        );
      }
    }
  }

  function buildAirbrakes(parts, a, M, rig) {
    const sb = _clamp(a.sb || 0, 0, 1);
    const gearVal = _clamp(a.visGear != null ? a.visGear : (a.gear ? 1 : 0), 0, 1);
    const type = rig.airbrakeType || 'fuselageSide';
    // MiG-31·Su-24M 메인기어 도어 일체형은 에어브레이크가 0이어도 랜딩기어 전개 시 함께 개방!
    if (sb <= 0.02 && !(type === 'ventralGearDoor' && gearVal > 0.02)) return;

    const d = M.dims || { noseZ: 10, tailZ: -9, bodyW: 1.5, topH: 0.75, botH: 0.58, wingSpan: 6 };
    const anc = M.anchors || {};
    const wg = anc.wing || null;
    const tg = anc.tail || null;
    const cn = anc.canard || null;
    const bodyLen = d.noseZ - d.tailZ;

    // 1) 등면 대형 단일 척추형 (F-15 계열, Su-27/30/33/34/J-15/J-16, MiG-29KR, 유로파이터, ADFX-02)
    if (type === 'dorsal') {
      const w = Math.min(0.96, d.bodyW * 0.44);
      const zF = d.noseZ * 0.14;
      const L = Math.min(3.5, bodyLen * 0.16);
      const y0 = d.topH * 1.02;
      const ang = sb * 54 * DEG;
      const yTip = y0 + L * Math.sin(ang);
      const zTip = zF - L * Math.cos(ang);
      parts.push([[[-w * 0.86, y0 - 0.02, zF - 0.08], [w * 0.86, y0 - 0.02, zF - 0.08], [w * 0.72, y0 - 0.02, zF - L], [-w * 0.72, y0 - 0.02, zF - L]], 0.30, 'intake']);
      parts.push([[[-0.08, y0, zF - L * 0.64], [0.08, y0, zF - L * 0.64], [0.08, y0 + L * 0.58 * Math.sin(ang), zF - L * 0.58 * Math.cos(ang)], [-0.08, y0 + L * 0.58 * Math.sin(ang), zF - L * 0.58 * Math.cos(ang)]], 0.82, 'nozzle']);
      _pushDoubleQuad(
        parts,
        [-w, y0 + 0.04, zF], [w, y0 + 0.04, zF], [w * 0.76, yTip + 0.04, zTip], [-w * 0.76, yTip + 0.04, zTip],
        0.94, 'body', 0.80, 'accent'
      );
      return;
    }

    // 2) 쌍발 엔진 간 비버테일 상·하 클램셸 (F-14D: 상판 1 + 하판 2분할 / MiG-29SMT: 상판 1 + 하판 1)
    if (type === 'interEngineSplit') {
      const f0 = M.flames && M.flames.length >= 2 ? (Array.isArray(M.flames[0]) ? M.flames[0][0] : M.flames[0]) : null;
      const fl = f0 != null ? Math.abs(f0) : d.bodyW * 0.68;
      const halfW = _clamp(fl - (M.nozzleR || 0.52) - 0.12, 0.34, 0.96);
      const L = Math.min(2.45, bodyLen * 0.115);
      const zF = d.tailZ + L + 0.25;
      const yTop = d.topH * 0.64;
      const yBot = -d.botH * 0.56;
      const upAng = sb * 56 * DEG;
      const isF14 = M.modelKey === 'f14d';
      // MiG-29SMT는 랜딩기어 전개 시 하부 패널 지상 접촉 방지를 위해 각도 제한
      const loAng = sb * (isF14 ? 54 : 52 * (1 - 0.68 * gearVal)) * DEG;

      // 상부 비버테일 에어브레이크 1매 + 암부 베이
      parts.push([[[-halfW * 0.9, yTop - 0.02, zF], [halfW * 0.9, yTop - 0.02, zF], [halfW * 0.72, yTop - 0.02, zF - L], [-halfW * 0.72, yTop - 0.02, zF - L]], 0.30, 'intake']);
      _pushDoubleQuad(
        parts,
        [-halfW, yTop + 0.03, zF], [halfW, yTop + 0.03, zF],
        [halfW * 0.76, yTop + L * Math.sin(upAng), zF - L * Math.cos(upAng)],
        [-halfW * 0.76, yTop + L * Math.sin(upAng), zF - L * Math.cos(upAng)],
        0.93, 'body', 0.82, 'accent'
      );

      // 하부 에어브레이크: F-14D는 좌우 2분할, MiG-29SMT는 단일 하판
      if (isF14) {
        for (const sgn of [-1, 1]) {
          const xIn = sgn * 0.07;
          const xOut = sgn * halfW;
          const xOutTip = sgn * halfW * 0.78;
          _pushDoubleQuad(
            parts,
            [xIn, yBot, zF], [xOut, yBot, zF],
            [xOutTip, yBot - L * Math.sin(loAng), zF - L * Math.cos(loAng)],
            [xIn, yBot - L * Math.sin(loAng), zF - L * Math.cos(loAng)],
            0.78, 'accent', 0.62, 'bodyDark'
          );
        }
      } else if (loAng > 0.04) {
        _pushDoubleQuad(
          parts,
          [-halfW * 0.88, yBot, zF], [halfW * 0.88, yBot, zF],
          [halfW * 0.70, yBot - L * Math.sin(loAng), zF - L * Math.cos(loAng)],
          [-halfW * 0.70, yBot - L * Math.sin(loAng), zF - L * Math.cos(loAng)],
          0.78, 'accent', 0.62, 'bodyDark'
        );
      }
      return;
    }

    // 3) 전·중앙 복부 쌍문 (KF-5E / F-5E: 동체 전·중앙 하단 메인기어 직전 좌우 2매)
    if (type === 'ventralTwin') {
      const zF = d.noseZ * 0.22;
      const L = Math.min(2.05, bodyLen * 0.115);
      const y0 = -d.botH * 0.96;
      const ang = sb * 54 * DEG;
      const yTip = y0 - L * Math.sin(ang);
      const zTip = zF - L * Math.cos(ang);
      const xIn = 0.08;
      const xOut = Math.max(0.42, d.bodyW * 0.74);
      for (const sgn of [-1, 1]) {
        parts.push([[[sgn * xIn, y0 + 0.02, zF], [sgn * xOut, y0 + 0.02, zF], [sgn * xOut * 0.9, y0 + 0.02, zF - L], [sgn * xIn, y0 + 0.02, zF - L]], 0.30, 'intake']);
        _pushDoubleQuad(
          parts,
          [sgn * xIn, y0, zF], [sgn * xOut, y0, zF],
          [sgn * xOut * 0.90, yTip, zTip], [sgn * xIn, yTip, zTip],
          0.80, 'accent', 0.64, 'bodyDark'
        );
      }
      return;
    }

    // 4) 메인 랜딩기어 베이 도어 일체형 복부 쌍문 (MiG-31, MiG-31K, Su-24M)
    if (type === 'ventralGearDoor') {
      const eff = Math.max(sb, gearVal * 0.88);
      const zF = d.noseZ * 0.22;
      const L = Math.min(3.35, bodyLen * 0.145);
      const y0 = -d.botH * 0.96;
      const ang = eff * 56 * DEG;
      const yTip = y0 - L * Math.sin(ang);
      const zTip = zF - L * Math.cos(ang);
      const xIn = d.bodyW * 0.18;
      const xOut = d.bodyW * 0.84;
      for (const sgn of [-1, 1]) {
        // 복부 메인기어 전방 베이 암부 + 유압 실린더 + 대형 하향 브레이크 도어
        parts.push([[[sgn * xIn, y0 + 0.02, zF], [sgn * xOut, y0 + 0.02, zF], [sgn * xOut * 0.94, y0 + 0.02, zF - L], [sgn * xIn, y0 + 0.02, zF - L]], 0.28, 'intake']);
        const midX = sgn * (xIn + xOut) * 0.5;
        parts.push([[[midX - 0.06, y0, zF - L * 0.58], [midX + 0.06, y0, zF - L * 0.58], [midX + 0.06, y0 - L * 0.54 * Math.sin(ang), zF - L * 0.54 * Math.cos(ang)], [midX - 0.06, y0 - L * 0.54 * Math.sin(ang), zF - L * 0.54 * Math.cos(ang)]], 0.80, 'nozzle']);
        _pushDoubleQuad(
          parts,
          [sgn * xIn, y0, zF], [sgn * xOut, y0, zF],
          [sgn * (xOut * 0.94 + 0.12 * eff), yTip, zTip], [sgn * (xIn + 0.06 * eff), yTip, zTip],
          0.82, 'accent', 0.66, 'bodyDark'
        );
      }
      return;
    }

    // 5) 주익 내측 하면 쌍문 (F-4E, F-4EJ Kai)
    if (type === 'underwingTwin') {
      const ang = sb * 54 * DEG;
      const L = 1.65;
      const dy = -L * Math.sin(ang);
      const dz = -L * Math.cos(ang);
      for (const sgn of [-1, 1]) {
        let pIn, pOut;
        if (wg) {
          pIn = _wingPt(wg, 0.26, 0.66, true);
          pOut = _wingPt(wg, 0.62, 0.66, true);
        } else {
          pIn = [d.bodyW * 1.1, 0.05, -2.0];
          pOut = [d.bodyW * 2.1, 0.05, -2.6];
        }
        const yIn = pIn[1] - 0.10, yOut = pOut[1] - 0.10;
        _pushDoubleQuad(
          parts,
          [sgn * pIn[0], yIn, pIn[2]], [sgn * pOut[0], yOut, pOut[2]],
          [sgn * pOut[0], yOut + dy, pOut[2] + dz], [sgn * pIn[0], yIn + dy, pIn[2] + dz],
          0.82, 'accent', 0.64, 'bodyDark'
        );
      }
      return;
    }

    // 6) 복부 중앙 단일 대형 하향판 (F-8E, A-7D — 일명 "다림판")
    if (type === 'ventralSingle') {
      const w = Math.min(0.76, d.bodyW * 0.64);
      const zF = d.noseZ * 0.12;
      const L = Math.min(2.75, bodyLen * 0.145);
      const y0 = -d.botH * 0.96;
      const ang = sb * 56 * DEG;
      const yTip = y0 - L * Math.sin(ang);
      const zTip = zF - L * Math.cos(ang);
      parts.push([[[-w * 0.88, y0 + 0.02, zF], [w * 0.88, y0 + 0.02, zF], [w * 0.80, y0 + 0.02, zF - L], [-w * 0.80, y0 + 0.02, zF - L]], 0.28, 'intake']);
      _pushDoubleQuad(
        parts,
        [-w, y0, zF], [w, y0, zF], [w * 0.88, yTip, zTip], [-w * 0.88, yTip, zTip],
        0.82, 'accent', 0.64, 'bodyDark'
      );
      return;
    }

    // 7) 후방 복부 단일 하향판 (해리어 3종 — 중앙 메인기어 뒤)
    if (type === 'ventralAft') {
      const w = Math.min(0.62, d.bodyW * 0.48);
      const zF = d.tailZ * 0.36;
      const L = Math.min(2.15, bodyLen * 0.115);
      const y0 = -d.botH * 0.94;
      const ang = sb * 54 * DEG;
      const yTip = y0 - L * Math.sin(ang);
      const zTip = zF - L * Math.cos(ang);
      parts.push([[[-w * 0.86, y0 + 0.02, zF], [w * 0.86, y0 + 0.02, zF], [w * 0.78, y0 + 0.02, zF - L], [-w * 0.78, y0 + 0.02, zF - L]], 0.28, 'intake']);
      _pushDoubleQuad(
        parts,
        [-w, y0, zF], [w, y0, zF], [w * 0.82, yTip, zTip], [-w * 0.82, yTip, zTip],
        0.80, 'accent', 0.64, 'bodyDark'
      );
      return;
    }

    // 8) 복부 3엽 (MiG-21, J-7E: 전방 복부 좌우 2매 + 후방 복부 중앙 1매)
    if (type === 'ventralTriple') {
      const y0 = -d.botH * 0.92;
      const angF = sb * 50 * DEG;
      const angR = sb * 48 * DEG;
      // 전방 좌우 하측면 2매
      const zFF = d.noseZ * 0.26;
      const LF = 1.65;
      for (const sgn of [-1, 1]) {
        const bx = sgn * d.bodyW * 0.56;
        const tx = bx + sgn * LF * 0.35 * Math.sin(angF);
        const ty = y0 - LF * 0.88 * Math.sin(angF);
        const tz = zFF - LF * Math.cos(angF);
        _pushDoubleQuad(
          parts,
          [sgn * 0.14, y0, zFF], [bx, y0 + 0.10, zFF],
          [tx, ty + 0.08, tz], [sgn * 0.14, ty, tz],
          0.80, 'accent', 0.62, 'bodyDark'
        );
      }
      // 후방 중앙 복부 1매
      const zFR = d.tailZ * 0.42;
      const LR = 1.55;
      const wR = d.bodyW * 0.48;
      _pushDoubleQuad(
        parts,
        [-wR, y0, zFR], [wR, y0, zFR],
        [wR * 0.84, y0 - LR * Math.sin(angR), zFR - LR * Math.cos(angR)],
        [-wR * 0.84, y0 - LR * Math.sin(angR), zFR - LR * Math.cos(angR)],
        0.80, 'accent', 0.62, 'bodyDark'
      );
      return;
    }

    // 9) 노즐 좌우 4엽 분할 클램셸 (F-16 계열, F-2A, FA-50: 좌우 각 상·하 2매 총 4매, 기어 전개 시 하부 각도 제한)
    if (type === 'tailClamshell4') {
      const zF = d.tailZ + 1.55;
      const L = 1.38;
      const xIn = (M.nozzleR || 0.48) + 0.10;
      const xOut = Math.max(xIn + 0.52, d.bodyW * 0.94);
      const yC = 0.02;
      const upAng = sb * 54 * DEG;
      const loAng = sb * 54 * (1 - 0.58 * gearVal) * DEG;
      for (const sgn of [-1, 1]) {
        // 상부 페탈 (상·외측으로 개방)
        const uY = yC + 0.06 + L * Math.sin(upAng);
        const uZ = zF - L * Math.cos(upAng);
        const uX = sgn * (xOut + L * 0.22 * Math.sin(upAng));
        _pushDoubleQuad(
          parts,
          [sgn * xIn, yC + 0.08, zF], [sgn * xOut, yC + 0.06, zF],
          [uX, uY, uZ], [sgn * xIn, uY * 0.95, uZ],
          0.90, 'accent', 0.68, 'bodyDark'
        );
        // 하부 페탈 (하·외측으로 개방, 기어 전개 시 지상 접촉 방지 개도 제한)
        const lY = yC - 0.06 - L * Math.sin(loAng);
        const lZ = zF - L * Math.cos(loAng);
        const lX = sgn * (xOut + L * 0.22 * Math.sin(loAng));
        _pushDoubleQuad(
          parts,
          [sgn * xIn, yC - 0.08, zF], [sgn * xOut, yC - 0.06, zF],
          [lX, lY, lZ], [sgn * xIn, lY * 0.95, lZ],
          0.78, 'accent', 0.60, 'bodyDark'
        );
      }
      return;
    }

    // 10) 후방 동체 사방 4엽 페탈 (Su-17M4, J-10C)
    if (type === 'rearPetal4') {
      const zF = d.tailZ + 2.15;
      const L = 1.55;
      const ang = sb * 48 * DEG;
      const rx = d.bodyW * 0.78;
      const ry = d.topH * 0.66;
      const angles = [42 * DEG, 138 * DEG, 222 * DEG, 318 * DEG];
      const hw = 0.34;
      for (const a0 of angles) {
        const ca = Math.cos(a0), sa = Math.sin(a0);
        const tx = -sa, ty = ca;
        const bx = ca * rx, by = sa * ry;
        const tipX = bx + ca * L * Math.sin(ang);
        const tipY = by + sa * L * Math.sin(ang);
        const tipZ = zF - L * Math.cos(ang);
        _pushDoubleQuad(
          parts,
          [bx - tx * hw, by - ty * hw, zF], [bx + tx * hw, by + ty * hw, zF],
          [tipX + tx * hw * 0.8, tipY + ty * hw * 0.8, tipZ], [tipX - tx * hw * 0.8, tipY - ty * hw * 0.8, tipZ],
          0.86, 'accent', 0.64, 'bodyDark'
        );
      }
      return;
    }

    // 11) 수직미익 기저부 양옆 후방 상단 쌍문 (토네이도 3종)
    if (type === 'dorsalTwinTail') {
      const zF = d.tailZ + 4.4;
      const L = 2.15;
      const y0 = d.topH * 0.96;
      const ang = sb * 52 * DEG;
      const xIn = 0.24;
      const xOut = d.bodyW * 0.78;
      for (const sgn of [-1, 1]) {
        const yTip = y0 + L * Math.sin(ang) * 0.88;
        const xTip = sgn * (xOut + L * Math.sin(ang) * 0.38);
        const zTip = zF - L * Math.cos(ang);
        parts.push([[[sgn * xIn, y0 - 0.02, zF], [sgn * xOut, y0 - 0.02, zF], [sgn * xOut * 0.86, y0 - 0.02, zF - L], [sgn * xIn, y0 - 0.02, zF - L]], 0.30, 'intake']);
        _pushDoubleQuad(
          parts,
          [sgn * xIn, y0 + 0.04, zF], [sgn * xOut, y0 + 0.04, zF],
          [xTip, yTip, zTip], [sgn * (xIn + 0.14), yTip, zTip],
          0.92, 'body', 0.80, 'accent'
        );
      }
      return;
    }

    // 12) 델타 주익 내측 상·하 4매 사각판 (미라주 III, 미라주 2000)
    if (type === 'wingBox4') {
      const ang = sb * 74 * DEG;
      const h = 0.72;
      const wSpan = 0.78;
      for (const sgn of [-1, 1]) {
        const p0 = wg ? _wingPt(wg, 0.20, 0.30, true) : [d.bodyW * 1.15, 0.12, -1.0];
        const p1 = wg ? _wingPt(wg, 0.38, 0.30, true) : [d.bodyW * 1.15 + wSpan, 0.12, -1.6];
        const dy = h * Math.sin(ang);
        const dz = -h * Math.cos(ang);
        // 상면 사각 에어브레이크
        _pushDoubleQuad(
          parts,
          [sgn * p0[0], p0[1] + 0.08, p0[2]], [sgn * p1[0], p1[1] + 0.08, p1[2]],
          [sgn * p1[0], p1[1] + 0.08 + dy, p1[2] + dz], [sgn * p0[0], p0[1] + 0.08 + dy, p0[2] + dz],
          0.92, 'accent', 0.68, 'bodyDark'
        );
        // 하면 사각 에어브레이크
        _pushDoubleQuad(
          parts,
          [sgn * p0[0], p0[1] - 0.08, p0[2]], [sgn * p1[0], p1[1] - 0.08, p1[2]],
          [sgn * p1[0], p1[1] - 0.08 - dy, p1[2] + dz], [sgn * p0[0], p0[1] - 0.08 - dy, p0[2] + dz],
          0.80, 'accent', 0.62, 'bodyDark'
        );
      }
      return;
    }

    // 13) 익단 상·하 분할 디셀러론 / 전익기 스플릿 드래그 러더 (A-10C, A-6E, Su-25SM3, PAK DA, H-20, BM-335, F-47, J-50, J-36, MQ-101)
    if (type === 'wingtipSplit') {
      const ang = sb * 54 * DEG;
      const sa = Math.sin(ang), ca = Math.cos(ang);
      for (const sgn of [-1, 1]) {
        let pIn, pOut, cLen;
        if (wg) {
          pIn = _wingPt(wg, 0.74, 0.88, false);
          pOut = _wingPt(wg, 0.98, 0.88, false);
          const teOut = _wingPt(wg, 0.98, 1.0, false);
          cLen = _clamp(Math.abs(pOut[2] - teOut[2]) * 2.4, 0.95, 2.25);
        } else {
          pIn = [d.wingSpan * 0.78, d.wingY || 0.1, -1.5];
          pOut = [d.wingSpan * 0.98, d.wingY || 0.1, -1.5];
          cLen = 1.15;
        }
        const dy = cLen * sa;
        const dz = -cLen * ca;
        // 상부 조(Jaw)
        _pushDoubleQuad(
          parts,
          [sgn * pIn[0], pIn[1] + 0.05, pIn[2]], [sgn * pOut[0], pOut[1] + 0.05, pOut[2]],
          [sgn * pOut[0], pOut[1] + 0.05 + dy, pOut[2] + dz], [sgn * pIn[0], pIn[1] + 0.05 + dy, pIn[2] + dz],
          0.92, 'accent', 0.72, 'bodyDark'
        );
        // 하부 조(Jaw)
        _pushDoubleQuad(
          parts,
          [sgn * pIn[0], pIn[1] - 0.05, pIn[2]], [sgn * pOut[0], pOut[1] - 0.05, pOut[2]],
          [sgn * pOut[0], pOut[1] - 0.05 - dy, pOut[2] + dz], [sgn * pIn[0], pIn[1] - 0.05 - dy, pIn[2] + dz],
          0.76, 'accent', 0.60, 'bodyDark'
        );
      }
      return;
    }

    // 14) 주익 상면 다중 스포일러 (B-1B, Tu-22M3 가변익 연동 / AC-130J, 민항기 고정익)
    if (type === 'wingSpoiler') {
      const ang = sb * 48 * DEG;
      const sa = Math.sin(ang), ca = Math.cos(ang);
      const sw = rig.swingWing || null;
      const segs = [[0.18, 0.36], [0.40, 0.58], [0.62, 0.78]];
      if (sw) {
        const rawSweep = (a && typeof a.sweep === 'number') ? a.sweep : sw.defaultDeg;
        const deg = _clamp(rawSweep, sw.minDeg, sw.maxDeg);
        const rad = deg * DEG;
        const cs = Math.cos(rad), sn = Math.sin(rad);
        const [px, py, pz] = sw.pivot;
        const rLE = [px - 0.12, py, pz + sw.rootLead];
        const rTE = [px - 0.12, py, pz - sw.rootTrail];
        const tLE = [px + sw.spanLen * cs, py + (sw.tipDy || 0), pz + sw.rootLead - sw.spanLen * sn];
        const tTE = [tLE[0] - sw.chordTip * Math.sin(rad * 0.42), py + (sw.tipDy || 0), tLE[2] - sw.chordTip * Math.cos(rad * 0.42)];
        const spPt = (u, v) => [
          _lerp(_lerp(rLE[0], tLE[0], u), _lerp(rTE[0], tTE[0], u), v),
          _lerp(rLE[1], tLE[1], u) + (sw.thick || 0.2) * 0.55,
          _lerp(_lerp(rLE[2], tLE[2], u), _lerp(rTE[2], tTE[2], u), v),
        ];
        for (const [u0, u1] of segs) {
          const p0 = spPt(u0, 0.56), p1 = spPt(u1, 0.56);
          const q0 = spPt(u0, 0.82), q1 = spPt(u1, 0.82);
          const c0 = Math.max(0.55, Math.hypot(q0[0] - p0[0], q0[2] - p0[2]));
          const c1 = Math.max(0.45, Math.hypot(q1[0] - p1[0], q1[2] - p1[2]));
          for (const sgn of [-1, 1]) {
            _pushDoubleQuad(
              parts,
              [sgn * p0[0], p0[1], p0[2]], [sgn * p1[0], p1[1], p1[2]],
              [sgn * p1[0], p1[1] + c1 * sa, p1[2] - c1 * ca], [sgn * p0[0], p0[1] + c0 * sa, p0[2] - c0 * ca],
              0.92, 'accent', 0.70, 'bodyDark'
            );
          }
        }
      } else if (wg) {
        for (const [u0, u1] of segs) {
          const p0 = _wingPt(wg, u0, 0.56, false);
          const p1 = _wingPt(wg, u1, 0.56, false);
          const q0 = _wingPt(wg, u0, 0.82, false);
          const q1 = _wingPt(wg, u1, 0.82, false);
          const c0 = Math.max(0.65, Math.abs(p0[2] - q0[2]));
          const c1 = Math.max(0.50, Math.abs(p1[2] - q1[2]));
          const yOff = (wg.thick || 0.22) * 0.55 + 0.04;
          for (const sgn of [-1, 1]) {
            _pushDoubleQuad(
              parts,
              [sgn * p0[0], p0[1] + yOff, p0[2]], [sgn * p1[0], p1[1] + yOff, p1[2]],
              [sgn * p1[0], p1[1] + yOff + c1 * sa, p1[2] - c1 * ca], [sgn * p0[0], p0[1] + yOff + c0 * sa, p0[2] - c0 * ca],
              0.92, 'accent', 0.70, 'bodyDark'
            );
          }
        }
      }
      return;
    }

    // 15) 후방 동체 하측면 쌍문 (재규어, 미쓰비시 F-1, 쉬페르 에탕다르, Q-5E)
    if (type === 'ventralRearTwin') {
      const zF = d.tailZ + 3.2;
      const L = 1.65;
      const xBase = d.bodyW * 0.76;
      const yBase = -d.botH * 0.68;
      const ang = sb * 50 * DEG;
      for (const sgn of [-1, 1]) {
        const xTip = sgn * (xBase + L * 0.58 * Math.sin(ang));
        const yTip = yBase - L * 0.82 * Math.sin(ang);
        const zTip = zF - L * Math.cos(ang);
        _pushDoubleQuad(
          parts,
          [sgn * (xBase * 0.52), yBase - 0.14, zF], [sgn * xBase, yBase + 0.18, zF],
          [xTip, yTip + 0.14, zTip], [sgn * (xBase * 0.52 + L * 0.35 * Math.sin(ang)), yTip - 0.12, zTip],
          0.82, 'accent', 0.64, 'bodyDark'
        );
      }
      return;
    }

    // 16) 조종면 공력제동 (FBW: ctrl_rudderIn / ctrl_rudderOut / ctrl_canard / ctrl_elevon)
    if (type === 'ctrl_rudderIn') {
      _pushTwinRudderBrake(parts, tg, sb, -1); // 쌍발 러더 내측(Toe-in)
      _pushWingControlBrakes(parts, wg, rig.swingWing, a, sb, true);
      return;
    }
    if (type === 'ctrl_rudderOut') {
      _pushTwinRudderBrake(parts, tg, sb, 1); // 쌍발 V자 러더 외측(Toe-out)
      _pushWingControlBrakes(parts, wg, rig.swingWing, a, sb, true);
      if (cn) _pushCanardBrake(parts, cn, sb, 34);
      return;
    }
    if (type === 'ctrl_canard') {
      _pushCanardBrake(parts, cn, sb, 42);
      if (tg && tg.type !== 'single' && tg.type !== 'tailless') {
        _pushTwinRudderBrake(parts, tg, sb, 1); // J-20 쌍발 경사 러더 외측 병행
      }
      _pushWingControlBrakes(parts, wg, rig.swingWing, a, sb, true);
      return;
    }
    if (type === 'ctrl_elevon') {
      _pushWingControlBrakes(parts, wg, rig.swingWing, a, sb, false);
      if (cn) _pushCanardBrake(parts, cn, sb, 28);
      return;
    }

    // 17) 후방 동체 좌우 측면 쌍문 (fuselageSide: A-4M, JH-7A/A2, H-6K / gripenSplit: 그리펜 C/E + 카나드 연동)
    const zF = d.tailZ + Math.min(3.4, bodyLen * 0.18);
    const L = Math.min(1.95, bodyLen * 0.10);
    const xBase = d.bodyW * 0.86;
    const yC = 0.04;
    const hh = Math.min(0.46, d.topH * 0.54);
    const ang = sb * 48 * DEG;
    for (const sgn of [-1, 1]) {
      const xTip = sgn * (xBase + L * Math.sin(ang));
      const zTip = zF - L * Math.cos(ang);
      _pushDoubleQuad(
        parts,
        [sgn * xBase, yC + hh, zF], [xTip, yC + hh * 0.84, zTip],
        [xTip, yC - hh * 0.84, zTip], [sgn * xBase, yC - hh, zF],
        0.86, 'accent', 0.64, 'bodyDark'
      );
    }
    if (type === 'gripenSplit' && cn) {
      _pushCanardBrake(parts, cn, sb, 40);
    }
  }

  // 8) 랜딩기어 실시간 전개/수납 (standard 삼륜 / harrier 자전거+아웃리거 / heavy 4륜 보기)
  function pushWheelUnit(parts, wx, wy, wz, rad, width) {
    // 6각형 입체 타이어 (측면 + 트레드 링)
    const segs = 6;
    const sideL = [], sideR = [];
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const cy0 = Math.sin(a0) * rad, cz0 = Math.cos(a0) * rad;
      const cy1 = Math.sin(a1) * rad, cz1 = Math.cos(a1) * rad;
      sideL.push([wx - width * 0.5, wy + cy0, wz + cz0]);
      sideR.push([wx + width * 0.5, wy + cy0, wz + cz0]);
      parts.push([
        [
          [wx - width * 0.5, wy + cy0, wz + cz0],
          [wx + width * 0.5, wy + cy0, wz + cz0],
          [wx + width * 0.5, wy + cy1, wz + cz1],
          [wx - width * 0.5, wy + cy1, wz + cz1],
        ],
        0.34,
        'intake',
      ]);
    }
    parts.push([sideL, 0.42, 'nozzle']);
    parts.push([sideR, 0.42, 'nozzle']);
  }

  function pushStrutAndDoor(parts, bx, by, bz, tx, ty, tz, strutW, doorSide, doorOpen) {
    // 유압 주지주 (전·후 2면 교차로 전방위 시인성 확보)
    parts.push([[[bx - strutW, by, bz], [bx + strutW, by, bz], [tx + strutW * 0.85, ty, tz], [tx - strutW * 0.85, ty, tz]], 0.86, 'body']);
    parts.push([[[bx, by, bz - strutW], [bx, by, bz + strutW], [tx, ty, tz + strutW * 0.85], [tx, ty, tz - strutW * 0.85]], 0.78, 'nozzle']);
    // 기어 베이 도어 개방
    if (doorOpen > 0.05) {
      const dW = strutW * 4.2;
      const dL = strutW * 9.5;
      const dAng = doorOpen * 82 * DEG;
      const dx = doorSide * (dW * Math.cos(dAng));
      const dy = -dW * Math.sin(dAng);
      const hx = bx + doorSide * strutW * 1.4;
      parts.push([
        [[hx, by, bz + dL * 0.5], [hx + dx, by + dy, bz + dL * 0.5], [hx + dx, by + dy, bz - dL * 0.5], [hx, by, bz - dL * 0.5]],
        0.68,
        'bodyDark',
      ]);
    }
  }

  function buildLandingGear(parts, a, M, rig) {
    const g = _clamp(a.visGear != null ? a.visGear : (a.gear ? 1 : 0), 0, 1);
    if (g <= 0.02) return;
    const d = M.dims || { noseZ: 10, tailZ: -9, bodyW: 1.5, topH: 0.75, botH: 0.58, wingSpan: 6 };
    const ext = 1 - Math.pow(1 - g, 3); // easeOutCubic
    const doorOpen = _clamp(g * 2.2, 0, 1);
    const scale = _clamp(d.noseZ / 10.2, 0.72, 1.85);
    const drop = 1.42 * scale * ext;
    const botY = -d.botH * 0.92;
    const gType = rig.gearType || 'standard';

    // 1) 전방 노즈 기어 (모든 기종 공통)
    const nZ = d.noseZ * 0.56;
    const swingZ = (1 - ext) * 1.2 * scale;
    const nTipY = botY - drop;
    const nTipZ = nZ - swingZ;
    pushStrutAndDoor(parts, 0, botY, nZ, 0, nTipY, nTipZ, 0.09 * scale, 1, doorOpen);
    if (ext > 0.25) {
      const nRad = 0.26 * scale;
      if (gType === 'heavy') {
        pushWheelUnit(parts, -0.18 * scale, nTipY - nRad * 0.65, nTipZ, nRad, 0.16 * scale);
        pushWheelUnit(parts, 0.18 * scale, nTipY - nRad * 0.65, nTipZ, nRad, 0.16 * scale);
      } else {
        pushWheelUnit(parts, 0, nTipY - nRad * 0.65, nTipZ, nRad, 0.18 * scale);
      }
    }

    if (gType === 'harrier') {
      // 해리어 고유 자전거형(Bicycle) 중앙 후방 메인기어 + 좌우 주익 외측 아웃리거 휠!
      const mZ = -1.6;
      const mTipY = botY - drop * 1.04;
      pushStrutAndDoor(parts, 0, botY, mZ, 0, mTipY, mZ + (1 - ext) * 0.9, 0.11 * scale, -1, doorOpen);
      if (ext > 0.25) {
        const mRad = 0.34 * scale;
        pushWheelUnit(parts, -0.22 * scale, mTipY - mRad * 0.6, mZ + (1 - ext) * 0.9, mRad, 0.20 * scale);
        pushWheelUnit(parts, 0.22 * scale, mTipY - mRad * 0.6, mZ + (1 - ext) * 0.9, mRad, 0.20 * scale);
      }
      // 좌우 주익 아웃리거 보조 바퀴
      const outX = (d.wingSpan || 5.8) * 0.74;
      const outZ = -2.4;
      const outBaseY = 0.06;
      const outDrop = (outBaseY - (mTipY - 0.18)) * ext;
      for (const sgn of [-1, 1]) {
        const tx = sgn * outX;
        const ty = outBaseY - outDrop;
        pushStrutAndDoor(parts, tx, outBaseY, outZ, tx, ty, outZ - (1 - ext) * 0.7, 0.06 * scale, sgn, doorOpen * 0.5);
        if (ext > 0.30) {
          pushWheelUnit(parts, tx, ty - 0.18 * scale, outZ - (1 - ext) * 0.7, 0.20 * scale, 0.12 * scale);
        }
      }
      return;
    }

    // 2) 좌우 메인 랜딩기어 (표준 삼륜 / 대형 폭격기 4륜 보기)
    const mBaseX = _clamp(d.bodyW * 0.82, 0.85, 3.2);
    const mTipX = _clamp(d.bodyW * 1.18, 1.32, 4.1);
    const mZ = d.tailZ * 0.12 - 0.4;
    const mTipY = botY - drop * 1.04;
    const mRad = (gType === 'heavy' ? 0.42 : 0.36) * scale;

    for (const sgn of [-1, 1]) {
      const bx = sgn * mBaseX;
      const tx = sgn * (mBaseX + (mTipX - mBaseX) * ext);
      const tz = mZ - (1 - ext) * 0.8 * scale;
      pushStrutAndDoor(parts, bx, botY, mZ, tx, mTipY, tz, 0.10 * scale, sgn, doorOpen);
      if (ext > 0.25) {
        if (gType === 'heavy') {
          // 대형 폭격기/여객기 4륜 탠덤 보기 트럭
          const wOffX = 0.24 * scale;
          const wOffZ = 0.42 * scale;
          pushWheelUnit(parts, tx - wOffX, mTipY - mRad * 0.55, tz + wOffZ, mRad, 0.20 * scale);
          pushWheelUnit(parts, tx + wOffX, mTipY - mRad * 0.55, tz + wOffZ, mRad, 0.20 * scale);
          pushWheelUnit(parts, tx - wOffX, mTipY - mRad * 0.55, tz - wOffZ, mRad, 0.20 * scale);
          pushWheelUnit(parts, tx + wOffX, mTipY - mRad * 0.55, tz - wOffZ, mRad, 0.20 * scale);
        } else {
          pushWheelUnit(parts, tx + sgn * 0.12 * scale, mTipY - mRad * 0.58, tz, mRad, 0.22 * scale);
        }
      }
    }
  }

  // 9) 모델별 자동 Rig 초기화 (113종 전 기체 고증 에어브레이크 연결 + TVC 정적 노즐 중복 제거)
  const HEAVY_GEAR_KEYS = new Set(['b1b', 'b2a', 'tu160m2', 'tu22', 'h6k', 'ac130', 'pakda', 'h20', 'bm335', 'airliner']);
  const REVERSER_KEYS = new Set(['ja37', 'tornado_ids', 'tornado_gr4', 'tornado_ecr', 'f15smtd']);

  function initAircraftRigs() {
    if (typeof MODELS === 'undefined') return;
    const acMap = typeof AIRCRAFT !== 'undefined' ? AIRCRAFT : {};
    for (const key of Object.keys(MODELS)) {
      const M = MODELS[key];
      if (!M || typeof M !== 'object') continue;
      M.modelKey = key;
      if (!M.rig) M.rig = {};
      const rig = M.rig;

      // 전 113종 고증 에어브레이크 단일 매핑 테이블 적용
      rig.airbrakeType = AIRBRAKE_MAP[key] || rig.airbrakeType || 'fuselageSide';
      const abMeta = AIRBRAKE_META[rig.airbrakeType];
      rig.airbrakeLabel = abMeta ? abMeta.label : '에어브레이크';
      rig.airbrakeIsCtrl = !!(abMeta && abMeta.isCtrl);

      // 랜딩기어 타입 자동 지정
      if (!rig.gearType) {
        rig.gearType = HEAVY_GEAR_KEYS.has(key) ? 'heavy' : 'standard';
      }

      // 역추력 장치 태그
      if (REVERSER_KEYS.has(key)) rig.reverser = true;

      // TVC 자동 설정 (VTOL 기종 제외, 정적 tailNozzle 제거해 이중 렌더링 방지)
      const ac = acMap[key] || (/^x02s_(folded|m[1-7])$/.test(key) ? acMap.x02s : (key === 'adf11_core' ? acMap.adf11f : null));
      if (!rig.vtol && ac && ac.tvc && M.flames && M.flames.length) {
        if (Array.isArray(M.parts)) {
          M.parts = M.parts.filter((p) => p[3] !== 'tailNozzle');
        }
        const is3d = (ac.tvc.gYaw || 0) > 0;
        rig.tvc = {
          mode: is3d ? '3d' : '2d',
          style: key === 'x2_jp' ? 'paddles3' : (M.nozzleStyle === 'tvc2d' ? 'tvc2d' : 'round'),
          flames: M.flames.slice(),
          tailZ: M.tailZ,
          flameY: M.flameY || 0,
          nozzleR: M.nozzleR || 0.48,
          maxPitchDeg: 20,
          maxYawDeg: is3d ? 18 : 0,
          diffRollDeg: M.flames.length > 1 ? 10 : 0,
          reverser: key === 'f15smtd',
        };
      }
    }
  }

  // 10) 매 프레임 관절 합성 엔트리포인트 (drawAc에서 호출)
  function buildArticulatedAircraftRig(a, M, dist) {
    const out = { parts: [], plumes: [], skipDefaultFlames: false };
    if (!M || !a) return out;
    const rig = M.rig;
    if (!rig) return out;
    const farLod = (dist || 0) > 4200;

    // 가변후퇴익 (항상 렌더해야 원거리에서도 날개가 보임!)
    if (rig.swingWing) {
      buildSwingWings(out.parts, a, M, rig.swingWing);
    }
    // 가동 날개 끝 (외익 패널도 항상 렌더)
    if (rig.wingtipFold) {
      buildWingtipFold(out.parts, a, M, rig.wingtipFold);
    }

    // VTOL / STOVL 추진 구조
    if (rig.vtol) {
      if (buildVtolRig(out.parts, out.plumes, a, M, rig.vtol)) {
        out.skipDefaultFlames = true;
      }
    } else if (rig.tvc) {
      // TVC 가변 노즐 + 애프터버너 화염 연동
      if (buildTvcRig(out.parts, out.plumes, a, M, rig.tvc)) {
        out.skipDefaultFlames = true;
      }
    } else if (rig.reverser && !farLod) {
      buildThrustReverserBuckets(out.parts, out.plumes, a, M);
    }

    // 근·중거리 디테일 파츠: 에어브레이크 & 랜딩기어
    if (!farLod) {
      buildAirbrakes(out.parts, a, M, rig);
      buildLandingGear(out.parts, a, M, rig);
    }

    return out;
  }

  // 11) 격납고 / 기체 상세 3D 뷰어용 기체 보유 가동 기능 판별 & 시연 상태 생성기
  function getAircraftRigCapabilities(ac, model) {
    const M = model || (ac && typeof MODELS !== 'undefined' ? MODELS[ac.key] : null);
    const rig = (M && M.rig) ? M.rig : {};
    return {
      hasGear: true,
      hasBrake: true,
      airbrakeLabel: rig.airbrakeLabel || '에어브레이크',
      airbrakeIsCtrl: !!rig.airbrakeIsCtrl,
      hasSwing: !!(rig.swingWing || (ac && ac.swing)),
      hasVtol: !!(rig.vtol || (ac && ac.hasViff)),
      hasTvc: !!(rig.tvc || (ac && ac.tvc)),
      hasReverser: !!(rig.reverser || (ac && ac.hasThrustReverser)),
      hasX02Fold: !!(ac && ac.morph),
      hasTipFold: !!(rig.wingtipFold && ac && ac.wingtipFold),
    };
  }

  function applyPreviewDemoState(fake, ac, model, sel) {
    const caps = getAircraftRigCapabilities(ac, model);
    const demo = (sel && sel.demo) ? sel.demo : { mode: 'off' };
    const t = (sel && typeof sel.t === 'number') ? sel.t : 0;

    // 기본 순항 자세값
    fake.thr = 0.72;
    fake.ab = true;
    fake.gear = false;
    fake.visGear = 0;
    fake.sb = 0;
    fake.viffAngle = 0;
    fake.visTvcPitch = 0;
    fake.visTvcYaw = 0;
    fake.visTvcRoll = 0;
    fake.visReverser = 0;
    if (caps.hasSwing) {
      const sw = (model && model.rig && model.rig.swingWing) || (ac && ac.swing);
      fake.sweep = sw ? (sw.defaultDeg != null ? sw.defaultDeg : (sw.min + sw.max) * 0.35) : 34;
    }
    if (caps.hasTipFold) fake.tipFold = 0;

    if (demo.mode === 'off') return { activeLabel: '' };

    if (demo.mode === 'auto') {
      // 기체가 보유한 고유 기능을 2.8초 주기로 순차 시연
      const stages = [];
      if (caps.hasVtol) stages.push('vtol');
      if (caps.hasTvc) stages.push('tvc');
      if (caps.hasSwing) stages.push('swing');
      if (caps.hasX02Fold) stages.push('x02fold');
      if (caps.hasTipFold) stages.push('tipfold');
      if (caps.hasReverser) stages.push('reverser');
      stages.push('brake');
      stages.push('gear');

      const stageDur = 2.8;
      const idx = Math.floor(t / stageDur) % stages.length;
      const localT = (t % stageDur) / stageDur; // 0..1
      const wave = Math.sin(localT * Math.PI); // 0 -> 1 -> 0 부드러운 펄스
      const st = stages[idx];

      if (st === 'vtol') {
        const maxD = (model && model.rig && model.rig.vtol && model.rig.vtol.maxDeg) || 95;
        fake.viffAngle = maxD * _clamp(wave * 1.15, 0, 1);
        fake.thr = 0.92;
        fake.ab = !(ac && ac.key && (ac.key.startsWith('harrier') || ac.key === 'yak38m'));
        return { activeLabel: `VTOL 노즐 ${Math.round(fake.viffAngle)}°` };
      }
      if (st === 'tvc') {
        fake.tvcOn = true;
        fake.ab = true;
        fake.visTvcPitch = Math.sin(localT * Math.PI * 2);
        fake.visTvcYaw = (ac && ac.tvc && (ac.tvc.gYaw || 0) > 0) ? Math.cos(localT * Math.PI * 2) * 0.9 : 0;
        fake.visTvcRoll = Math.sin(localT * Math.PI * 4) * 0.55;
        return { activeLabel: 'TVC 노즐 · AB 화염 편향' };
      }
      if (st === 'swing') {
        const sw = (model && model.rig && model.rig.swingWing) || (ac && ac.swing);
        const lo = sw ? (sw.minDeg != null ? sw.minDeg : sw.min) : 20;
        const hi = sw ? (sw.maxDeg != null ? sw.maxDeg : sw.max) : 68;
        fake.sweep = lo + (hi - lo) * wave;
        return { activeLabel: `가변후퇴익 ${Math.round(fake.sweep)}°` };
      }
      if (st === 'x02fold') {
        fake.morph = 1 - wave;
        return { activeLabel: `가변 전진익 전개율 ${Math.round(fake.morph * 100)}%` };
      }
      if (st === 'tipfold') {
        const tfMax = (ac && ac.wingtipFold && ac.wingtipFold.maxDeg) || 65;
        fake.tipFold = tfMax * wave;
        return { activeLabel: `접이식 날개 끝 ${Math.round(fake.tipFold)}°` };
      }
      if (st === 'reverser') {
        fake.visReverser = _clamp(wave * 1.25, 0, 1);
        fake.ab = false;
        fake.sb = _clamp(wave * 1.1, 0, 1);
        return { activeLabel: '역추력 버킷 · 제동 전개' };
      }
      if (st === 'brake') {
        fake.sb = _clamp(wave * 1.2, 0, 1);
        fake.ab = false;
        return { activeLabel: caps.airbrakeIsCtrl ? caps.airbrakeLabel : `에어브레이크 · ${caps.airbrakeLabel}` };
      }
      if (st === 'gear') {
        fake.visGear = _clamp(wave * 1.25, 0, 1);
        fake.gear = fake.visGear > 0.5;
        fake.ab = false;
        return { activeLabel: '랜딩기어 전개' };
      }
    }

    // 수동 개별 토글 모드
    const labels = [];
    if (demo.gear) { fake.visGear = 1; fake.gear = true; labels.push('기어'); }
    if (demo.brake) { fake.sb = 1; fake.ab = false; labels.push(caps.airbrakeLabel); }
    if (demo.reverser && caps.hasReverser) { fake.visReverser = 1; fake.ab = false; labels.push('역추력'); }
    if (demo.sweep && caps.hasSwing) {
      const sw = (model && model.rig && model.rig.swingWing) || (ac && ac.swing);
      const lo = sw ? (sw.minDeg != null ? sw.minDeg : sw.min) : 20;
      const hi = sw ? (sw.maxDeg != null ? sw.maxDeg : sw.max) : 68;
      const f = 0.5 - 0.5 * Math.cos(t * 1.8);
      fake.sweep = lo + (hi - lo) * f;
      labels.push(`가변익 ${Math.round(fake.sweep)}°`);
    }
    if (demo.vtol && caps.hasVtol) {
      const maxD = (model && model.rig && model.rig.vtol && model.rig.vtol.maxDeg) || 95;
      const f = 0.5 - 0.5 * Math.cos(t * 1.6);
      fake.viffAngle = maxD * f;
      fake.thr = 0.95;
      fake.ab = !(ac && ac.key && (ac.key.startsWith('harrier') || ac.key === 'yak38m'));
      labels.push(`VTOL ${Math.round(fake.viffAngle)}°`);
    }
    if (demo.tvc && caps.hasTvc) {
      fake.tvcOn = true;
      fake.ab = true;
      fake.visTvcPitch = Math.sin(t * 2.4);
      fake.visTvcYaw = (ac && ac.tvc && (ac.tvc.gYaw || 0) > 0) ? Math.cos(t * 2.1) * 0.9 : 0;
      fake.visTvcRoll = Math.sin(t * 3.6) * 0.5;
      labels.push('TVC·AB');
    }
    if (demo.x02fold && caps.hasX02Fold) {
      fake.morph = 0;
      labels.push('고속수납');
    }
    return { activeLabel: labels.join(' + ') };
  }

  initAircraftRigs();

  window.initAircraftRigs = initAircraftRigs;
  window.buildArticulatedAircraftRig = buildArticulatedAircraftRig;
  window.getAircraftRigCapabilities = getAircraftRigCapabilities;
  window.applyPreviewDemoState = applyPreviewDemoState;
  window._rigMakeBasis = _makeBasis;
  window._rigPt = _pt;
})();
