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
      const fx = tvc.flames[i];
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
      const pivot = [fx, cy, zPivot];
      pushOrientedNozzle(parts, pivot, dir, r, len, tvc.style, sideAbOn);

      // F-15S/MTD 2D 사각 노즐 역추력 베인(상·하 전방 분사 전환 도어)
      if (tvc.reverser && rev > 0.05) {
        const hw = r * 1.18;
        const zR0 = zPivot - len * 0.45;
        const dAng = rev * 52 * DEG;
        const dLen = r * 1.35;
        for (const s2 of [-1, 1]) {
          const by = cy + s2 * r * 0.66;
          const ty = by + s2 * dLen * Math.sin(dAng);
          const tz = zR0 + dLen * Math.cos(dAng);
          parts.push([[[fx - hw, by, zR0], [fx + hw, by, zR0], [fx + hw * 0.92, ty, tz], [fx - hw * 0.92, ty, tz]], 0.86, 'accent']);
        }
        if (rev > 0.35 && !engDead) {
          plumes.push({ origin: [fx, cy + r * 0.72, zR0], dir: _norm([0, 0.76, 0.65]), r: r * 0.56, len: 2.2 * rev, kind: 'jetHot' });
          plumes.push({ origin: [fx, cy - r * 0.72, zR0], dir: _norm([0, -0.76, 0.65]), r: r * 0.56, len: 2.2 * rev, kind: 'jetHot' });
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

    for (const fx of flames) {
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

  // 7) 에어브레이크 실시간 구동 (dorsal / tailSplit / ventral / deceleron)
  function buildAirbrakes(parts, a, M, rig) {
    const sb = _clamp(a.sb || 0, 0, 1);
    if (sb <= 0.02) return;
    const d = M.dims || { noseZ: 10, tailZ: -9, bodyW: 1.5, topH: 0.75, botH: 0.58, wingSpan: 6 };
    const type = rig.airbrakeType || 'tailSplit';

    if (type === 'deceleron') {
      // A-10C 익단 분할 디셀러론 (상·하 양방향 동시 전개)
      const x1 = rig.deceleronX || 8.55;
      const x0 = x1 - 1.55;
      const y = rig.deceleronY != null ? rig.deceleronY : 0.15;
      const zH = rig.deceleronZ != null ? rig.deceleronZ : -1.45;
      const cLen = 1.15;
      const ang = sb * 52 * DEG;
      const dz = -cLen * Math.cos(ang);
      const dy = cLen * Math.sin(ang);
      for (const sgn of [-1, 1]) {
        parts.push([[[sgn * x0, y + 0.04, zH], [sgn * x1, y + 0.04, zH], [sgn * x1, y + 0.04 + dy, zH + dz], [sgn * x0, y + 0.04 + dy, zH + dz]], 0.92, 'accent']);
        parts.push([[[sgn * x0, y - 0.04, zH], [sgn * x1, y - 0.04, zH], [sgn * x1, y - 0.04 - dy, zH + dz], [sgn * x0, y - 0.04 - dy, zH + dz]], 0.74, 'bodyDark']);
      }
      return;
    }

    if (type === 'dorsal') {
      // F-15 / 플랭커 / Su-57 / F-14 등면 대형 척추형 에어브레이크 (전방 경첩 -> 후방 상향 전개)
      const w = Math.min(0.95, d.bodyW * 0.42);
      const zF = d.noseZ * 0.08;
      const L = Math.min(3.4, (d.noseZ - d.tailZ) * 0.15);
      const y0 = d.topH * 1.02;
      const ang = sb * 54 * DEG;
      const yTip = y0 + L * Math.sin(ang);
      const zTip = zF - L * Math.cos(ang);
      // 암부 작동 베이 + 유압 실린더
      parts.push([[[-w * 0.85, y0 - 0.02, zF - 0.08], [w * 0.85, y0 - 0.02, zF - 0.08], [w * 0.72, y0 - 0.02, zF - L], [-w * 0.72, y0 - 0.02, zF - L]], 0.30, 'intake']);
      parts.push([[[-0.08, y0, zF - L * 0.65], [0.08, y0, zF - L * 0.65], [0.08, y0 + L * 0.58 * Math.sin(ang), zF - L * 0.58 * Math.cos(ang)], [-0.08, y0 + L * 0.58 * Math.sin(ang), zF - L * 0.58 * Math.cos(ang)]], 0.82, 'nozzle']);
      // 대형 브레이크 패들 (외면 body + 내면 accent)
      parts.push([[[-w, y0 + 0.05, zF], [w, y0 + 0.05, zF], [w * 0.76, yTip + 0.04, zTip], [-w * 0.76, yTip + 0.04, zTip]], 0.94, 'body']);
      parts.push([[[-w, y0, zF], [-w * 0.76, yTip, zTip], [w * 0.76, yTip, zTip], [w, y0, zF]], 0.80, 'accent']);
      return;
    }

    if (type === 'ventral') {
      // 해리어 / A-4 / F-4 복부 하향 에어브레이크
      const w = Math.min(0.62, d.bodyW * 0.44);
      const zF = d.tailZ * 0.46;
      const L = Math.min(2.2, (d.noseZ - d.tailZ) * 0.11);
      const y0 = -d.botH * 0.96;
      const ang = sb * 52 * DEG;
      const yTip = y0 - L * Math.sin(ang);
      const zTip = zF - L * Math.cos(ang);
      parts.push([[[-w, y0, zF], [w, y0, zF], [w * 0.82, yTip, zTip], [-w * 0.82, yTip, zTip]], 0.72, 'accent']);
      return;
    }

    // 기본 tailSplit: F-16 / F-35 / 라팔 / 토네이도 / 그리펜 후방 동체 좌우 분할 스플릿 페탈
    const zF = d.tailZ + 2.4;
    const L = 1.65;
    const xBase = d.bodyW * 0.86;
    const yC = 0.04;
    const hh = Math.min(0.46, d.topH * 0.54);
    const ang = sb * 46 * DEG;
    for (const sgn of [-1, 1]) {
      const xTip = sgn * (xBase + L * Math.sin(ang));
      const zTip = zF - L * Math.cos(ang);
      parts.push([
        [[sgn * xBase, yC + hh, zF], [xTip, yC + hh * 0.82, zTip], [xTip, yC - hh * 0.82, zTip], [sgn * xBase, yC - hh, zF]],
        0.84,
        'accent',
      ]);
      parts.push([
        [[sgn * xBase, yC - hh, zF], [xTip, yC - hh * 0.82, zTip], [xTip, yC + hh * 0.82, zTip], [sgn * xBase, yC + hh, zF]],
        0.64,
        'bodyDark',
      ]);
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

  // 9) 모델별 자동 Rig 초기화 (113종 전 기체 자동 연결 + TVC 정적 노즐 중복 제거)
  const DORSAL_BRAKE_PREFIXES = ['f15', 'su27', 'su30', 'su33', 'su34', 'su35', 'su47', 'su57', 'mig29', 'f18', 'ea18g', 'f14', 'f22', 'j20', 'j35', 'kf21', 'pakdp', 'x02s', 'xfa27', 'cfa44', 'adfx02', 'tu22', 'b1b'];
  const VENTRAL_BRAKE_KEYS = new Set(['a4m', 'f4e', 'f4ej_kai', 'f8e', 'a7d', 'mig21', 'harrier_gr3', 'harrier_na', 'harrier2p']);
  const HEAVY_GEAR_KEYS = new Set(['b1b', 'tu22', 'h6k', 'ac130', 'pakda', 'h20', 'bm335', 'airliner']);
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

      // 에어브레이크 타입 자동 지정
      if (!rig.airbrakeType) {
        if (VENTRAL_BRAKE_KEYS.has(key)) rig.airbrakeType = 'ventral';
        else if (DORSAL_BRAKE_PREFIXES.some((p) => key.startsWith(p))) rig.airbrakeType = 'dorsal';
        else rig.airbrakeType = 'tailSplit';
      }

      // 랜딩기어 타입 자동 지정
      if (!rig.gearType) {
        rig.gearType = HEAVY_GEAR_KEYS.has(key) ? 'heavy' : 'standard';
      }

      // 역추력 장치 태그
      if (REVERSER_KEYS.has(key)) rig.reverser = true;

      // TVC 자동 설정 (VTOL 기종 제외, 정적 tailNozzle 제거해 이중 렌더링 방지)
      const ac = acMap[key] || (key === 'x02s_folded' ? acMap.x02s : (key === 'adf11_core' ? acMap.adf11f : null));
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
      hasSwing: !!(rig.swingWing || (ac && ac.swing)),
      hasVtol: !!(rig.vtol || (ac && ac.hasViff)),
      hasTvc: !!(rig.tvc || (ac && ac.tvc)),
      hasReverser: !!(rig.reverser || (ac && ac.hasThrustReverser)),
      hasX02Fold: !!(ac && ac.key === 'x02s'),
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

    if (demo.mode === 'off') return { activeLabel: '' };

    if (demo.mode === 'auto') {
      // 기체가 보유한 고유 기능을 2.6초 주기로 순차 시연
      const stages = [];
      if (caps.hasVtol) stages.push('vtol');
      if (caps.hasTvc) stages.push('tvc');
      if (caps.hasSwing) stages.push('swing');
      if (caps.hasX02Fold) stages.push('x02fold');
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
        fake.gen6Trait = { pick: wave > 0.45 ? 'B' : 'A' };
        return { activeLabel: wave > 0.45 ? '스위치블레이드 초음속 수납' : '스위치블레이드 전진익 전개' };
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
        return { activeLabel: '에어브레이크 전개' };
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
    if (demo.brake) { fake.sb = 1; fake.ab = false; labels.push('브레이크'); }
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
      fake.gen6Trait = { pick: 'B' };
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
